import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const load = () => import(new URL('../scripts/package-product-artifact.mjs', import.meta.url).href);
const definitions = [
  ['promises-i-made', 'Promises I made', 'styles.css', 'asset'],
  ['warm-of-kiss', 'Warm of Kiss', 'style.css', 'assets'],
  ['melody-secret', 'Melody Secret', 'style.css', 'asset'],
  ['valentine-edition', 'Valentine Edition', 'style.css', 'asset'],
] as const;
const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');

async function fixture(key = 'melody-secret') {
  const root = await mkdtemp(join(tmpdir(), 'fl-artifact-package-'));
  const definition = definitions.find(([value]) => value === key)!;
  const source = join(root, 'sources', definition[1]);
  const assets = join(source, definition[3]);
  await mkdir(assets, { recursive: true });
  const files: Record<string, string> = {
    'index.html': '<!doctype html><head><title>A public template</title></head>',
    [definition[2]]: 'body { color: pink; }',
    'config.js': 'export const templateOnly = true;',
    'script.js': 'export const initialize = () => {};',
    'gift-loader.js': 'export const load = () => {};',
    'runtime-config.js': 'export const apiBase = "https://api.example.invalid/gift";',
    '_headers': '/*\n  Referrer-Policy: no-referrer\n',
    [`${definition[3]}/public image.jpg`]: 'public photo fixture',
    [`${definition[3]}/track.mp3`]: 'public audio fixture',
  };
  if (key === 'warm-of-kiss') files['gsap.min.js'] = '/* public vendor fixture */';
  if (key === 'valentine-edition') files['confetti.browser.min.js'] = '/* public vendor fixture */';
  for (const [file, content] of Object.entries(files)) await writeFile(join(source, file), content);
  await writeFile(join(source, '.env'), 'DO_NOT_PACKAGE_PRIVATE_CONFIGURATION');
  await writeFile(join(source, 'README.md'), 'DO_NOT_PACKAGE_INTERNAL_DOCUMENTS');
  await writeFile(join(assets, '.env'), 'DO_NOT_PACKAGE_PRIVATE_CONFIGURATION');
  await writeFile(join(assets, 'private.json'), 'DO_NOT_PACKAGE_PRIVATE_CONFIGURATION');
  await writeFile(join(assets, 'source.js'), 'DO_NOT_PACKAGE_SOURCE_METADATA');
  return { root, source, assets, files, sourceRoot: join(root, 'sources'), output: join(root, 'bundle') };
}

for (const [key, , style, assetDirectory] of definitions) {
  test(`${key}: packages only public files with identical root/v2 content and deterministic identities`, async t => {
    const f = await fixture(key);
    t.after(() => rm(f.root, { recursive: true, force: true }));
    const { packageProductArtifact } = await load();
    const result = await packageProductArtifact({ templateKey: key, sourceRoot: f.sourceRoot, output: f.output });
    const manifest = JSON.parse(await readFile(`${f.output}.manifest.json`, 'utf8'));
    assert.equal(manifest.template_key, key);
    assert.equal(manifest.template_version, 2);
    assert.equal(result.release_identity, manifest.release_identity);
    assert.match(manifest.release_identity, /^[a-f0-9]{64}$/);
    assert.match(manifest.source_release_identity, /^[a-f0-9]{64}$/);
    assert.deepEqual(Object.keys(manifest.files), [...Object.keys(manifest.files)].sort());
    assert.equal(manifest.files._headers, hash(f.files._headers));
    assert.equal(manifest.files[`v2/${style}`], hash(f.files[style]));
    assert.equal(manifest.files[`v2/${assetDirectory}/public image.jpg`], hash('public photo fixture'));
    assert.equal(manifest.files['v2/_headers'], undefined);
    for (const [file, expected] of Object.entries(f.files)) {
      assert.equal(await readFile(join(f.output, file), 'utf8'), expected);
      if (file !== '_headers') assert.equal(await readFile(join(f.output, 'v2', file), 'utf8'), expected);
    }
    for (const file of Object.keys(manifest.files)) {
      assert.equal(hash(await readFile(join(f.output, file))), manifest.files[file]);
      assert.doesNotMatch(file, /env|README|private|source\.js|manifest/);
    }
    assert.ok(!(await readdir(f.output)).some(name => name.includes('manifest')));
    const second = await packageProductArtifact({ templateKey: key, sourceRoot: f.sourceRoot, output: `${f.output}-again` });
    assert.equal(second.release_identity, result.release_identity);
    await writeFile(join(f.source, 'script.js'), 'export const changed = true;');
    const changed = await packageProductArtifact({ templateKey: key, sourceRoot: f.sourceRoot, output: `${f.output}-changed` });
    assert.notEqual(changed.release_identity, result.release_identity);
    assert.notEqual(changed.source_release_identity, result.source_release_identity);
  });
}

test('link preview packaging keeps the verified renderer and its identity intact', async t => {
  const f = await fixture();
  t.after(() => rm(f.root, { recursive: true, force: true }));
  const { packageProductArtifact } = await load();
  const original = await packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: f.output });
  const preview = join(f.root, 'preview');
  const script = new URL('../scripts/package-gift-link-preview.mjs', import.meta.url);
  const args = [script.pathname, f.output, preview, 'https://melody-secret.foreverlink.online/'];
  await execute(process.execPath, args);
  const manifest = JSON.parse(await readFile(`${preview}.preview-manifest.json`, 'utf8'));
  const routes = JSON.parse(await readFile(join(preview, '_routes.json'), 'utf8'));
  assert.equal(manifest.renderer_release_identity, original.release_identity);
  assert.equal(manifest.canonical_url, 'https://melody-secret.foreverlink.online/');
  assert.deepEqual(routes.include, ['/', '/index.html', '/v2', '/v2/', '/v2/index.html']);
  for (const [name, digest] of Object.entries(manifest.renderer_files)) {
    assert.equal(hash(await readFile(join(preview, name))), digest, name);
  }
  for (const [name, digest] of Object.entries(manifest.preview_files)) {
    assert.equal(hash(await readFile(join(preview, name))), digest, name);
  }
  await writeFile(join(f.output, 'v2/index.html'), 'unverified deployment content');
  const badOutput = join(f.root, 'bad');
  await assert.rejects(execute(process.execPath, [args[0], f.output, badOutput, args[3]]), /Renderer file hash differs/);
  assert.ok(!(await readdir(f.root)).includes('bad'));
});

test('unknown templates, unsafe public filenames and selected symlinks fail before creating output', async t => {
  const f = await fixture();
  t.after(() => rm(f.root, { recursive: true, force: true }));
  const { packageProductArtifact } = await load();
  await assert.rejects(packageProductArtifact({ templateKey: '../../private', sourceRoot: f.sourceRoot, output: f.output }), /Unknown template/);
  await writeFile(join(f.assets, 'unsafe?.jpg'), 'not a deployable public filename');
  await assert.rejects(packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: f.output }), /Unsafe public asset/);
  await rm(join(f.assets, 'unsafe?.jpg'));
  await symlink(join(f.source, '.env'), join(f.assets, 'linked.jpg'));
  await assert.rejects(packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: f.output }), /Symbolic link/);
  await rm(join(f.assets, 'linked.jpg'));
  await rm(join(f.source, 'index.html'));
  await symlink(join(f.source, '.env'), join(f.source, 'index.html'));
  await assert.rejects(packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: f.output }), /Symbolic link/);
  assert.ok(!(await readdir(f.root)).includes('bundle'));
});

test('refuses an existing output or an output inside the source without changing files', async t => {
  const f = await fixture();
  t.after(() => rm(f.root, { recursive: true, force: true }));
  const { packageProductArtifact } = await load();
  await mkdir(f.output);
  await writeFile(join(f.output, 'keep.txt'), 'keep existing work');
  await assert.rejects(packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: f.output }), /already exists/);
  await assert.rejects(packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: join(f.source, 'deploy') }), /outside the source/);
  assert.equal(await readFile(join(f.output, 'keep.txt'), 'utf8'), 'keep existing work');
});

test('optional ZIP is reproducible and contains exactly the checked deployment manifest files', async t => {
  const f = await fixture();
  t.after(() => rm(f.root, { recursive: true, force: true }));
  const { packageProductArtifact } = await load();
  const first = await packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: f.output, zip: true });
  const second = await packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: `${f.output}-again`, zip: true });
  assert.deepEqual(await readFile(first.zip), await readFile(second.zip));
  const inspected = await execute('python3', ['-c', 'import zipfile,sys,json,hashlib; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps({i.filename:hashlib.sha256(z.read(i)).hexdigest() for i in z.infolist()}))', first.zip]);
  const manifest = JSON.parse(await readFile(first.manifest, 'utf8'));
  assert.deepEqual(JSON.parse(inspected.stdout), { ...manifest.files, ...manifest.preview_files });
});

test('Our evening ships its static recipient scene separately from the website editor', async () => {
  const { readProductFiles, packageProductArtifact } = await load();
  const { files } = await readProductFiles('our-evening');
  for (const path of ['index.html', 'favicon.ico', 'recipient-entry.js', 'scene.html', 'sample.js', 'gift-loader.js', 'assets/Pichola.mp3']) assert.ok(files.has(path));
  assert.equal([...files.keys()].some(path => /editor|personalise|portable|\.md$/i.test(path)), false);
  assert.match(files.get('index.html').toString(), /rel="icon" href="favicon.ico"/);
  const { eveningEditorFiles, storeDemoFiles } = await import(new URL('../scripts/store-demos.mjs', import.meta.url).href);
  const demo = new Map<string, string>();
  for await (const [path, data] of storeDemoFiles()) {
    if (path.startsWith('our-evening/')) demo.set(path.slice('our-evening/'.length), data.toString());
  }
  assert.match(demo.get('index.html')!, /id="demo-label"/);
  assert.doesNotMatch(demo.get('index.html')!, /pin-form|access-screen|recipient-entry|iframe/);
  assert.ok(demo.get('lake.js')!.includes(files.get('sample.js').toString()));
  assert.equal([...demo.keys()].some(path => /runtime-config|recipient-entry|editor/.test(path)), false);
  const editor = new Map<string, string>();
  for await (const [path, data] of eveningEditorFiles()) editor.set(path, data.toString());
  assert.equal(editor.get('our-evening/scene.html'), files.get('scene.html').toString());
  assert.match(editor.get('our-evening/index.html')!, /Continue to delivery/);
  assert.equal([...editor.keys()].some(path => /runtime-config|gift-loader|recipient-entry/.test(path)), false);
  const root = await mkdtemp(join(tmpdir(), 'our-evening-release-'));
  try {
    const { eveningArtworkUrl } = await import('../supabase/functions/foreverlink-api/gift-qr/evening-artwork.ts');
    const blank = new URL(eveningArtworkUrl).pathname.slice(1);
    const release = await packageProductArtifact({ templateKey: 'our-evening', output: join(root, 'public') });
    const manifest = JSON.parse(await readFile(release.manifest, 'utf8'));
    const digest = hash(await readFile(join(release.output, blank)));
    assert.equal(manifest.files[blank], digest);
    assert.equal(blank, 'delivery/qr-' + digest.slice(0, 16) + '.bin');
    assert.equal(manifest.files['v2/' + blank], undefined);
    assert.ok(!demo.has(blank) && !editor.has('our-evening/' + blank));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a gift cannot ship with a missing head, conflicting social tags or unreviewed artwork', async t => {
  const { checkArtwork, checkHead, previewSpec } = await import(new URL('../scripts/gift-link-preview.mjs', import.meta.url).href);
  const { art, properties } = previewSpec('our-evening');
  assert.throws(() => previewSpec('unregistered'), /Register a public gift root/);
  assert.throws(() => checkArtwork(Buffer.from('not an image'), art), /unapproved/);
  assert.throws(() => checkHead('<head><title>Our evening</title></head>', properties), /og:image/);
  const f = await fixture();
  t.after(() => rm(f.root, { recursive: true, force: true }));
  const { packageProductArtifact } = await load();
  for (const html of ['<title>No head</title>', '<head><meta property="og:image" content="stale"></head>',
    '<head><meta name="twitter:image" content="/gift/media/private"></head>']) {
    await writeFile(join(f.source, 'index.html'), html);
    await assert.rejects(packageProductArtifact({ templateKey: 'melody-secret', sourceRoot: f.sourceRoot, output: f.output, zip: true }),
      /HTML head|og:image|Unreviewed social metadata/);
    assert.deepEqual(await readdir(f.root), ['sources']);
  }
});

test('every gift packager ships the preview on both paths without changing renderer hashes', async t => {
  const { packageProductArtifact } = await load();
  const { default: demos } = await import('../app/data/store-demos.json', { with: { type: 'json' } });
  const root = await mkdtemp(join(tmpdir(), 'gift-launch-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const [key, url] of Object.entries(demos)) {
    const output = join(root, key);
    if (key === 'hold-me-close') {
      await execute(process.execPath, [new URL('../scripts/package-hold-artifact.mjs', import.meta.url).pathname,
        new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Hold Me close/', import.meta.url).pathname.replaceAll('%20', ' '), output]);
    } else {
      await packageProductArtifact({ templateKey: key, output });
    }
    const manifest = JSON.parse(await readFile(output + '.manifest.json', 'utf8'));
    assert.equal(hash(JSON.stringify(manifest.files)), manifest.release_identity);
    for (const [file, digest] of Object.entries(manifest.preview_files)) {
      assert.equal(hash(await readFile(join(output, file))), digest);
    }
    const routes = JSON.parse(await readFile(join(output, '_routes.json'), 'utf8'));
    for (const path of ['/', '/v2/']) assert.ok(routes.include.includes(path));
    const worker = await readFile(join(output, '_worker.js'), 'utf8');
    const dedicated = ['our-evening', 'miles-apart', 'missing-you-oclock', 'make-some-wishes', 'birthday-book', 'birthday-airmail', 'birthday-picnic', 'a-year-together', 'girlfriend-board-exam', 'boyfriend-board-exam', 'all-our-sundays', 'for-those-days', 'the-rose-i-kept', 'im-sorry-for-her', 'im-sorry-for-him'].includes(key);
    const image = dedicated ? url + 'delivery/whatsapp-v1.jpg' : 'https://foreverlink.online/assets/gift-delivery/whatsapp-preview-v1.png';
    assert.ok(worker.includes(image));
    assert.ok(worker.includes('og:image') && worker.includes(url));
    assert.doesNotMatch(worker, /#gift=|session=/);
    if (dedicated) assert.equal(manifest.preview_files['delivery/whatsapp-v1.jpg'], hash(await readFile(join(output, 'delivery/whatsapp-v1.jpg'))));
  }
});

test('story recipients ship their access code, scene scripts and local fonts, separate from public demos', async () => {
  const { readProductFiles } = await load();
  const { storeDemoFiles } = await import(new URL('../scripts/store-demos.mjs', import.meta.url).href);
  const samples = new Set<string>();
  for await (const [path, source] of storeDemoFiles()) {
    samples.add(path);
    // Birthday Book prints the document title on the actual cover.
    if (path === 'birthday-book/index.html') assert.match(source.toString(), /<title>Birthday book<\/title>/);
  }
  for (const key of ['birthday-book', 'make-some-wishes', 'missing-you-oclock', 'birthday-airmail', 'birthday-picnic', 'a-year-together', 'girlfriend-board-exam', 'boyfriend-board-exam', 'all-our-sundays', 'for-those-days', 'the-rose-i-kept', 'im-sorry-for-her', 'im-sorry-for-him']) {
    const { files } = await readProductFiles(key);
    for (const file of ['scene.html', 'index.html', 'gift-loader.js', 'recipient-entry.js', 'access.css', 'style.css']) {
      assert.ok(files.has(file), key + '/' + file);
      const refs = /(?:src=|href=|url\(|from )["'](?:\.\/)?([^"']+\.(?:js|css|ico|woff2))["']/g;
      for (const match of files.get(file).toString().matchAll(refs)) assert.ok(files.has(match[1]), key + '/' + match[1]);
    }
    assert.ok(samples.has(key + '/sample.js'));
    for (const file of ['runtime-config.js', 'recipient-entry.js', 'scene.html', 'access.css'])
      assert.ok(!samples.has(key + '/' + file));
  }
});
