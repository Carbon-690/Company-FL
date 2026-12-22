import { lstat, readdir, readFile, mkdir, writeFile, copyFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import stories from './story-artifacts.json' with { type: 'json' };

// Usage: npm run package:website -- [OUTPUT_DIRECTORY] [--skip-build]
// Only the generated public client is copied. Source, server code, local-gifts,
// environment files, symlinks and source maps cannot enter the upload archive.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const client = join(root, 'build/client');
const args = process.argv.slice(2);
const skipBuild = args.includes('--skip-build');
const positional = args.filter(value => value !== '--skip-build');
if (positional.length > 1 || positional.some(value => value.startsWith('--'))) throw new Error('Usage: npm run package:website -- [OUTPUT_DIRECTORY] [--skip-build]');
const output = resolve(positional[0] || '/tmp/foreverlink-website-pages');
const zip = `${output}.zip`, manifest = `${output}.manifest.json`;
const publicExtensions = new Set(['.webmanifest', '.data', '.xml', '.html', '.js', '.css', '.json', '.svg', '.ico', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.woff', '.woff2', '.ttf', '.otf', '.txt', '.mp3', '.m4a', '.mp4', '.webm', '.wasm']);
const publicFilesWithProtectedNames = new Set(['assets/store/email-covers/melody-secret.jpg', 'assets/store/tickets/melody-secret.webp']);
// These public scene adapters are shared by the editor and the sample preview.
for (const [key, story] of Object.entries(stories)) {
  if (!story.entrypoints.includes('story-config.js')) continue;
  for (const directory of ['gift-editors', 'gift-previews']) {
    publicFilesWithProtectedNames.add(`${directory}/${key}/story-config.js`);
  }
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const run = (command, argv, options = {}) => new Promise((resolveRun, reject) => {
  const child = spawn(command, argv, { cwd: root, stdio: 'inherit', ...options });
  child.on('error', reject);
  child.on('exit', code => code === 0 ? resolveRun() : reject(new Error(`${command} exited with ${code}`)));
});

async function unused(path) {
  try { await lstat(path); } catch (error) { if (error.code === 'ENOENT') return; throw error; }
  throw new Error(`Output already exists: ${path}`);
}

async function collect(directory, prefix = '') {
  if (!(await lstat(directory)).isDirectory()) throw new Error('Expected generated client directory.');
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (path === 'loading-preview.html') continue;
    if (entry.isSymbolicLink() || entry.name.startsWith('.') || /^(?:server|local-gifts|supabase|node_modules|app|scripts)$/i.test(entry.name)) throw new Error(`Non-public client entry: ${path}`);
    if (entry.isDirectory()) files.push(...await collect(join(directory, entry.name), `${path}/`));
    else if (!entry.isFile() || (!publicExtensions.has(extname(entry.name).toLowerCase()) && !['LICENSE', '_headers', '_redirects'].includes(entry.name)) || (/(?:^|[._-])(?:config|secret|credentials)(?:[._-]|$)/i.test(entry.name) && !publicFilesWithProtectedNames.has(path))) throw new Error(`Unexpected public file: ${path}`);
    else files.push(path);
  }
  return files.sort();
}

const location = relative(client, output);
if (!location || (!location.startsWith(`..${sep}`) && location !== '..')) throw new Error('Output must be outside build/client.');
await Promise.all([unused(output), unused(zip), unused(manifest)]);
const env = loadEnv('production', root, 'VITE_');
const allowed = new Set(['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_WHATSAPP_BUSINESS_NUMBER']);
if (Object.entries(env).some(([name, value]) => value && !allowed.has(name))) throw new Error('Unexpected VITE_ build setting; use only approved public production configuration.');
let backend;
try { backend = new URL(env.VITE_SUPABASE_URL); } catch { throw new Error('Configure the public production Supabase URL before packaging.'); }
if (backend.protocol !== 'https:' || backend.username || backend.password || ['localhost', '127.0.0.1', '[::1]'].includes(backend.hostname) || !env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) throw new Error('Packaging requires a hosted HTTPS Supabase URL and public publishable key.');
if (!skipBuild) await run(process.execPath, [join(root, 'scripts/build-pages.mjs')]);
// Real catalogue names such as Melody Secret may contain a protected filename
// word. Permit only generated HTML/data for exact published sitemap products.
const sitemap = await readFile(join(client, 'sitemap.xml'), 'utf8');
for (const match of sitemap.matchAll(/<loc>https:\/\/foreverlink\.online\/gifts\/([a-z0-9]+(?:-[a-z0-9]+)*)<\/loc>/g)) {
  for (const extension of ['html', 'data']) publicFilesWithProtectedNames.add(`gifts/${match[1]}.${extension}`);
}
const files = await collect(client);
const index = await readFile(join(client, 'index.html'), 'utf8');
if (!index.includes('\"ssr\":false') || !/<h1[\s>]/.test(index) || files.includes('_worker.js')) throw new Error('Expected a prerendered Pages build with public content and no server.');
for (const path of ['sitemap.xml', 'robots.txt', '_headers', '_redirects', '404.html', '__spa-fallback.html', 'gifts.html', 'catalog-cover-ids.json']) if (!files.includes(path)) throw new Error(`Missing required Pages resource: ${path}`);
const redirects = await readFile(join(client, '_redirects'), 'utf8');
if (/^\/\*\s/m.test(redirects)) throw new Error('A global SPA rewrite would override prerendered public pages.');
const hashes = {};
await mkdir(output, { recursive: false });
try {
  for (const path of files) {
    const target = join(output, path);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(join(client, path), target);
    hashes[path] = hash(await readFile(target));
  }
  const names = Object.keys(hashes).sort();
  const ordered = Object.fromEntries(names.map(path => [path, hashes[path]]));
  await writeFile(manifest, `${JSON.stringify({ files: ordered, release_identity: hash(JSON.stringify(ordered)) }, null, 2)}\n`, { flag: 'wx' });
  const python = `import json,pathlib,sys,zipfile
root=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2], 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
 for name in json.loads(sys.argv[3]):
  info=zipfile.ZipInfo(name, (1980,1,1,0,0,0))
  info.compress_type=zipfile.ZIP_DEFLATED
  info.create_system=3
  info.external_attr=0o100644 << 16
  archive.writestr(info, (root/name).read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
`;
  await run('python3', ['-c', python, output, zip, JSON.stringify(names)]);
  console.log(JSON.stringify({ output, zip, manifest, files: names.length, release_identity: hash(JSON.stringify(ordered)) }));
} catch (error) {
  await Promise.all([rm(output, { recursive: true, force: true }), rm(zip, { force: true }), rm(manifest, { force: true })]);
  throw error;
}
