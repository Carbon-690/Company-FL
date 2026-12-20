import stories from '../scripts/story-artifacts.json' with { type: 'json' };
import { spawn, spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, readdir, chmod, access } from 'node:fs/promises';
import listings from '../app/data/story-gifts.json' with { type: 'json' };
import miles from '../app/data/miles-apart.json' with { type: 'json' };
import evening from '../app/data/our-evening.json' with { type: 'json' };
import demos from '../app/data/store-demos.json' with { type: 'json' };
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateLocalSettings } from './gateway.mjs';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const local = resolve(project, 'local-gifts');
const state = resolve(local, '.runtime');
const cli = resolve(project, 'node_modules/.bin/supabase');
const database = 'supabase_db_foreverlink-gifts-local';
const excluded = 'realtime,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor';
const exists = path => access(path).then(() => true, () => false);

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: project, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...options });
  if (result.status !== 0) throw new Error(`${command} ${args.slice(0, 2).join(' ')} failed. ${result.stderr || result.error || ''}`);
  return result.stdout;
}
function sql(source, variables = []) {
  return run('docker', ['exec', '-i', database, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', ...variables], { input: source });
}
async function initialize() {
  await mkdir(state, { recursive: true, mode: 0o700 });
  await chmod(state, 0o700);
  // Copies are generated and ignored. Disable the hardcoded hosted cron target
  // before any migration can start a scheduler in this separate database.
  const migrations = resolve(local, 'supabase/migrations');
  await mkdir(migrations, { recursive: true });
  for (const name of (await readdir(resolve(project, 'supabase/migrations'))).filter(name => name.endsWith('.sql'))) {
    let source = await readFile(resolve(project, 'supabase/migrations', name), 'utf8');
    if (name === '20261109063102_production_operations.sql') source = source.replaceAll('https://wbmymigalgpaictdhxhq.supabase.co', 'http://127.0.0.1:1');
    await writeFile(resolve(migrations, name), source);
  }
  if (await exists(resolve(local, 'supabase/.temp/project-ref'))) throw new Error('The isolated local directory must never be linked to a hosted project.');
  console.log('Starting the isolated local Supabase services…');
  const started = spawnSync(cli, ['start', '--workdir', local, '--exclude', excluded], { cwd: project, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  // CLI success output contains local credentials. Keep it private, never echo it.
  await writeFile(resolve(state, 'stack-start.log'), `${started.stdout ?? ''}\n${started.stderr ?? ''}`, { mode: 0o600 });
  if (started.status !== 0) throw new Error('Local stack startup failed; see local-gifts/.runtime/stack-start.log.');
  run(cli, ['migration', 'up', '--local', '--workdir', local]);
  const settings = JSON.parse(run(cli, ['status', '--workdir', local, '--output', 'json']));
  validateLocalSettings(settings);
  const guard = "SET foreverlink.local_development='isolated-local-only';\n";
  sql(guard + await readFile(resolve(local, 'seed.sql'), 'utf8') + await readFile(resolve(local, 'capture.sql'), 'utf8'),
    ['-v', 'stories=' + JSON.stringify(Object.entries(listings).map(([key, listing]) => ({
       ...listing, demo_url: demos[key], cover_id: stories[key].coverId, alt: stories[key].coverAlt,
     }))),
     '-v', 'miles=' + JSON.stringify({ ...miles, demo_url: demos['miles-apart'] }),
     '-v', 'evening=' + JSON.stringify({ ...evening, demo_url: demos['our-evening'] })]);
  let saved = {};
  if (await exists(resolve(state, 'settings.json'))) saved = JSON.parse(await readFile(resolve(state, 'settings.json'), 'utf8'));
  const config = {
    ...settings, buyerEmail: 'local.buyer@example.test', buyerPassword: saved.buyerPassword ?? randomBytes(24).toString('hex'),
    workerSecret: saved.workerSecret ?? randomBytes(32).toString('hex'),
    resendSecret: saved.resendSecret ?? `whsec_${randomBytes(32).toString('base64')}`,
    whatsappSecret: saved.whatsappSecret ?? randomBytes(32).toString('hex'),
  };
  const headers = { apikey: config.SERVICE_ROLE_KEY, authorization: `Bearer ${config.SERVICE_ROLE_KEY}`, 'content-type': 'application/json' };
  const usersResponse = await fetch(`${config.API_URL}/auth/v1/admin/users?page=1&per_page=1000`, { headers });
  if (!usersResponse.ok) throw new Error('Local Auth is unavailable.');
  const users = await usersResponse.json();
  let buyer = users.users?.find(user => user.email === config.buyerEmail);
  if (!buyer) {
    const response = await fetch(`${config.API_URL}/auth/v1/admin/users`, { method: 'POST', headers, body: JSON.stringify({ email: config.buyerEmail, password: config.buyerPassword, email_confirm: true }) });
    if (!response.ok) throw new Error('The local buyer could not be created.');
    buyer = await response.json();
  }
  if (!/^[a-f0-9-]{36}$/.test(buyer.id)) throw new Error('Invalid local buyer identity.');
  config.buyerId = buyer.id;
  sql(`insert into foreverlink_private.admin_users(user_id,enabled) values('${buyer.id}',true) on conflict(user_id) do update set enabled=true;`);
  await writeFile(resolve(state, 'settings.json'), JSON.stringify(config), { mode: 0o600 });
  await chmod(resolve(state, 'settings.json'), 0o600);
  if (!await exists(resolve(state, 'cert.pem'))) {
    run('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', resolve(state, 'key.pem'), '-out', resolve(state, 'cert.pem'), '-days', '365', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost']);
    await chmod(resolve(state, 'key.pem'), 0o600);
  }
  await writeFile(resolve(state, 'Caddyfile'), '{\n  admin off\n  auto_https disable_redirects\n}\nhttps://localhost {\n  bind 127.0.0.1\n  tls /local/cert.pem /local/key.pem\n  reverse_proxy 127.0.0.1:55400\n}\n');
  const containerExists = spawnSync('docker', ['inspect', 'foreverlink-gifts-https'], { stdio: 'ignore' }).status === 0;
  if (containerExists) run('docker', ['start', 'foreverlink-gifts-https']);
  else run('docker', ['run', '-d', '--name', 'foreverlink-gifts-https', '--network', 'host', '--restart', 'unless-stopped', '-v', `${state}:/local:ro`, 'caddy:2.10.2-alpine', 'caddy', 'run', '--config', '/local/Caddyfile']);
  return config;
}

const command = process.argv[2] ?? 'up';
if (command === 'up' && await exists(resolve(state, 'processes.json'))) {
  const pids = JSON.parse(await readFile(resolve(state, 'processes.json'), 'utf8'));
  const active = [];
  for (const [kind, pid] of Object.entries(pids)) {
    if (!Number.isInteger(pid)) continue;
    const cmdline = await readFile(`/proc/${pid}/cmdline`, 'utf8').catch(() => '');
    if ((kind === 'runtime' && cmdline.includes(resolve(local, 'runtime.mjs'))) || (kind === 'website' && cmdline.includes('@react-router/dev/bin.js') && cmdline.includes('5175'))) active.push(kind);
  }
  if (active.length === 2) {
    console.log('Local gift services are already running. Website: http://127.0.0.1:5175 • Workbench: http://127.0.0.1:55400 • Inbox: http://127.0.0.1:55324');
    process.exit(0);
  }
  if (active.length) throw new Error('A partial local session is running. Use npm run gifts:local:down before restarting.');
}
if (command === 'down') {
  if (await exists(resolve(state, 'processes.json'))) {
    const pids = JSON.parse(await readFile(resolve(state, 'processes.json'), 'utf8'));
    for (const [kind, pid] of Object.entries(pids)) {
      if (!Number.isInteger(pid)) continue;
      // Avoid killing a reused PID after an old local session has exited.
      const cmdline = await readFile(`/proc/${pid}/cmdline`, 'utf8').catch(() => '');
      if ((kind === 'runtime' && cmdline.includes('local-gifts/runtime.mjs')) || (kind === 'website' && cmdline.includes('react-router') && cmdline.includes('5175'))) {
        try { process.kill(pid, 'SIGTERM'); } catch { /* already stopped */ }
      }
    }
  }
  spawnSync('docker', ['stop', 'foreverlink-gifts-https'], { stdio: 'ignore' });
  run(cli, ['stop', '--workdir', local]);
  console.log('Local gift services stopped. Database, inbox and outbox are preserved.');
} else if (command === 'setup' || command === 'up') {
  const config = await initialize();
  console.log('Local gift database and HTTPS proxy are ready.');
  if (command === 'up') {
    const runtime = spawn(process.execPath, [resolve(local, 'runtime.mjs')], { cwd: project, stdio: 'inherit' });
    const website = spawn(process.execPath, [resolve(project, 'node_modules/@react-router/dev/bin.js'), 'dev', '--host', '127.0.0.1', '--port', '5175', '--strictPort'], {
      cwd: project, stdio: 'inherit', env: { ...process.env, VITE_SUPABASE_URL: 'http://127.0.0.1:55400', VITE_SUPABASE_PUBLISHABLE_KEY: config.PUBLISHABLE_KEY, VITE_FL_LOCAL_GIFTS: '1' },
    });
    await writeFile(resolve(state, 'processes.json'), JSON.stringify({ runtime: runtime.pid, website: website.pid }), { mode: 0o600 });
    console.log('Website: http://127.0.0.1:5175 • Workbench: http://127.0.0.1:55400 • Inbox: http://127.0.0.1:55324');
    console.log('Gift links use https://localhost. Accept this local certificate once in your development browser.');
    let stopping = false;
    const stop = () => { if (stopping) return; stopping = true; runtime.kill(); website.kill(); };
    process.on('SIGINT', stop); process.on('SIGTERM', stop);
    for (const child of [runtime, website]) child.on('exit', () => { if (!stopping) stop(); });
    await Promise.all([runtime, website].map(child => new Promise(done => child.on('exit', done))));
  }
} else throw new Error('Use up, setup or down.');
