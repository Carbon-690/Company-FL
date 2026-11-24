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
    'index.html': '<!doctype html><title>A public template</title>',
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
  const args = [script.pathname, f.output, preview, 'https://melody-secret.foreverlink.online/v2/'];
  await execute(process.execPath, args);
  const manifest = JSON.parse(await readFile(`${preview}.preview-manifest.json`, 'utf8'));
  const routes = JSON.parse(await readFile(join(preview, '_routes.json'), 'utf8'));
  assert.equal(manifest.renderer_release_identity, original.release_identity);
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
  assert.deepEqual(JSON.parse(inspected.stdout), manifest.files);
});
