import stories from './story-artifacts.json' with { type: 'json' };
import { previewAssets } from './gift-link-preview.mjs';
import { readdir, readFile, mkdir, writeFile, lstat, open, rm } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join, dirname, relative, isAbsolute, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

// Explicit public entrypoints prevent docs, configuration secrets and source
// metadata from silently entering a recipient deployment.
const products = {
  ...stories,
  'miles-apart': { folder: 'Miles Apart', entrypoints: [
    'index.html', 'favicon.ico', 'access.css', 'recipient-entry.js', 'gift-loader.js', 'runtime-config.js',
    'scene.html', 'style.css', 'sample.js', 'art.js', 'music.js', 'story.js',
    'assets/fonts/dm-serif-OFL.txt', 'assets/fonts/dm-sans-OFL.txt', 'assets/fonts/caveat-OFL.txt',
    'assets/fonts/dm-serif.woff2', 'assets/fonts/dm-sans.woff2', 'assets/fonts/caveat.woff2',
    'assets/couple.jpg', 'assets/hug.webp', 'assets/memories.webp', 'assets/stationery.webp',
  ] },
  'our-evening': { folder: 'Our evening', entrypoints: [
    'index.html', 'favicon.ico', 'access.css', 'recipient-entry.js', 'gift-loader.js', 'runtime-config.js',
    'scene.html', 'style.css', 'sample.js', 'lake.js', 'script.js',
    'assets/portrait.webp', 'assets/together.jpeg', 'assets/embrace.webp', 'assets/goodnight.webp',
    'assets/memory-0.webp', 'assets/memory-1.webp', 'assets/memory-2.webp', 'assets/Pichola.mp3',
    'assets/fonts/cormorant.woff2', 'assets/fonts/cormorant-italic.woff2', 'assets/fonts/dm-sans.woff2',
    'assets/fonts/cormorant-garamond-OFL.txt', 'assets/fonts/dm-sans-OFL.txt',
  ] },
  'promises-i-made': { folder: 'Promises I made', style: 'styles.css', assets: 'asset' },
  'night-sky-love': { folder: 'NightSkyLove Template', entrypoints: [
    'index.html', 'style.css', 'constellation.css', 'cosmic-gesture.css', 'envelope.css',
    'star1.css', 'star2.css', 'star3.css', 'star4.css', 'finale.css',
    'recipient-entry.js', 'gift-loader.js', 'runtime-config.js', 'scene-settings.js', 'scene-lifecycle.js',
    'gift.js', 'constellation-core.js', 'cosmic-gesture.js', 'envelope.js', 'star1-story.js',
    'story-paragraphs.js', 'star2-keepsakes.js', 'star3-memory-orbit.js', 'star4-dates.js', 'finale.js',
    'assets/cosmic-hand.png',
    'assets/demo/demo_img-1.webp', 'assets/demo/demo_img-2.webp',
    'assets/demo/demo_img-3.webp', 'assets/demo/demo_img-4.webp',
    'assets/demo/demo_img-5.webp', 'assets/demo/demo_img-6.webp',
    'assets/demo/demo_img-7.webp', 'assets/demo/demo_img-8.webp',
    'assets/sounds/background.mp3', 'assets/sounds/charge-start.mp3',
  ] },
  'warm-of-kiss': { folder: 'Warm of Kiss', style: 'style.css', assets: 'assets', vendor: 'gsap.min.js' },
  'melody-secret': { folder: 'Melody Secret', style: 'style.css', assets: 'asset' },
  'valentine-edition': { folder: 'Valentine Edition', style: 'style.css', assets: 'asset', vendor: 'confetti.browser.min.js' },
};
const artifactsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../../Digital-Artifacts');
const defaultSources = join(artifactsDirectory, 'Dynamic-Hydrated-Artifacts');
const publicExtensions = new Set(['.gif', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.ico', '.mp3', '.m4a', '.ogg', '.wav', '.aac', '.flac', '.mp4', '.webm', '.mov', '.woff', '.woff2', '.ttf', '.otf']);
const publicName = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sortedObject = entries => Object.fromEntries([...entries].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));

async function newPath(path) {
  try { await lstat(path); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  throw new Error(`Output already exists: ${path}`);
}

async function regularFile(path) {
  const info = await lstat(path);
  if (info.isSymbolicLink()) throw new Error(`Symbolic link is not a public template file: ${path}`);
  if (!info.isFile()) throw new Error(`Expected a regular public template file: ${path}`);
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try { return await file.readFile(); } finally { await file.close(); }
}

async function collectAssets(source, directory, files) {
  const info = await lstat(join(source, directory));
  if (info.isSymbolicLink()) throw new Error(`Symbolic link is not a public asset directory: ${directory}`);
  if (!info.isDirectory()) throw new Error(`Expected public asset directory: ${directory}`);
  for (const item of await readdir(join(source, directory), { withFileTypes: true })) {
    // Hidden metadata is never read. Other symlinks fail closed even when their
    // names claim to be a public photo, font, audio or video file.
    if (item.name.startsWith('.')) continue;
    if (item.isSymbolicLink()) throw new Error(`Symbolic link is not a public asset: ${directory}/${item.name}`);
    const path = `${directory}/${item.name}`;
    if (item.isDirectory()) {
      if (!publicName.test(item.name)) throw new Error(`Unsafe public asset directory: ${path}`);
      await collectAssets(source, path, files);
    } else if (publicExtensions.has(extname(item.name).toLowerCase())) {
      if (!publicName.test(item.name)) throw new Error(`Unsafe public asset filename: ${path}`);
      files.set(path, await regularFile(join(source, path)));
    }
  }
}

async function writeZip(output, zipPath, paths) {
  // Python's standard-library ZIP writer supplies portable, fixed timestamps
  // and modes. No shell or package installation is involved. File order and
  // compression parameters are fixed, making repeated archives byte-identical.
  const script = `import json,sys,zipfile,os
root,target=sys.argv[1:]
paths=json.load(sys.stdin)
with zipfile.ZipFile(target,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
 for path in paths:
  entry=zipfile.ZipInfo(path,date_time=(1980,1,1,0,0,0))
  entry.create_system=3
  entry.external_attr=0o100644 << 16
  entry.compress_type=zipfile.ZIP_DEFLATED
  with open(os.path.join(root,path),'rb') as source:
   archive.writestr(entry,source.read(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
`;
  await new Promise((done, reject) => {
    const child = spawn('python3', ['-c', script, output, zipPath], { stdio: ['pipe', 'ignore', 'pipe'] });
    let detail = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { detail += chunk; });
    child.on('error', reject);
    child.on('close', code => code === 0 ? done() : reject(new Error(`ZIP creation failed: ${detail.trim() || code}`)));
    child.stdin.on('error', reject);
    child.stdin.end(JSON.stringify(paths));
  });
}

export async function readProductFiles(templateKey, sourceRoot = defaultSources) {
  const product = templateKey === 'hold-me-close'
    ? { folder: 'Hold Me close', assets: 'assets', entrypoints: ['index.html', 'style.css', 'runtime-config.js', 'gift-loader.js', 'editMe.js', 'script.js'] }
    : Object.hasOwn(products, templateKey) && products[templateKey];
  if (!product) throw new Error(`Unknown template: ${templateKey}`);
  const source = resolve(sourceRoot, product.folder);
  const sourceInfo = await lstat(source);
  if (sourceInfo.isSymbolicLink()) throw new Error('Symbolic link is not a template source directory');
  if (!sourceInfo.isDirectory()) throw new Error('Expected template source directory');
  const files = new Map();
  const entrypoints = product.entrypoints ?? ['index.html', product.style, 'config.js', 'script.js', 'gift-loader.js', 'runtime-config.js', ...(product.vendor ? [product.vendor] : [])];
  for (const file of [...entrypoints, '_headers']) files.set(file, await regularFile(join(source, file)));
  if (product.assets) await collectAssets(source, product.assets, files);
  return { source, files };
}

export async function packageProductArtifact({ templateKey, sourceRoot = defaultSources, output, zip = false }) {
  if (!Object.hasOwn(products, templateKey)) throw new Error(`Unknown template: ${templateKey}`);
  const { source, files } = await readProductFiles(templateKey, sourceRoot);
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  output = resolve(output || join(artifactsDirectory, 'releases', `${templateKey}-v2-${date}`));
  const withinSource = relative(source, output);
  if (!withinSource || (!isAbsolute(withinSource) && !withinSource.startsWith('..'))) throw new Error('Output must be outside the source directory');
  const manifestPath = `${output}.manifest.json`;
  const zipPath = zip ? `${output}.zip` : undefined;
  await newPath(output);
  await newPath(manifestPath);
  if (zipPath) await newPath(zipPath);

  const sourceHashes = sortedObject([...files].map(([path, bytes]) => [path, hash(bytes)]));
  const deployFiles = new Map(files);
  for (const [path, bytes] of files) if (path !== '_headers') deployFiles.set(`v2/${path}`, bytes);
  // This immutable, unpersonalised QR blank is used only by the delivery worker.
  // It is never bundled into the storefront editor or loaded by the recipient.
  if (Object.hasOwn(stories, templateKey)) {
    const { qrHash } = stories[templateKey];
    const name = 'delivery/qr-' + qrHash.slice(0, 16) + '.bin';
    const blank = await regularFile(join(source, name));
    if (hash(blank) !== qrHash) throw new Error('Unexpected gift QR artwork.');
    deployFiles.set(name, blank);
  }
  if (templateKey === 'miles-apart') {
    const name = 'delivery/qr-663b6626aaf24df6.bin';
    const blank = await regularFile(join(source, name));
    if (hash(blank) !== '663b6626aaf24df6f59d4089559caa5ddaaebda214da82e31ef204f3cf74d7de') throw new Error('Unexpected Miles Apart QR artwork.');
    deployFiles.set(name, blank);
  }
  if (templateKey === 'our-evening') {
    const name = 'delivery/qr-e06c7c44098e8600.bin';
    const blank = await regularFile(join(source, name));
    if (hash(blank) !== 'e06c7c44098e86000b6df6698d5232f6d67c1071cceae9a9799ac1c0e3383042') throw new Error('Unexpected Our evening QR artwork.');
    deployFiles.set(name, blank);
  }
  const deploymentHashes = sortedObject([...deployFiles].map(([path, bytes]) => [path, hash(bytes)]));
  const sourceIdentity = hash(JSON.stringify(sourceHashes));
  const identity = hash(JSON.stringify(deploymentHashes));
  // Keep preview files separate from the immutable renderer identity, but
  // always ship them in the actual deployment directory and ZIP.
  const preview = await previewAssets(templateKey, files.get('_headers'), [deployFiles.get('index.html'), deployFiles.get('v2/index.html')]);
  const previewHashes = {};
  for (const [path, bytes] of Object.entries(preview)) {
    if (deployFiles.has(path)) throw new Error('Duplicate preview file: ' + path);
    deployFiles.set(path, bytes);
    previewHashes[path] = hash(bytes);
  }
  const uploadHashes = { ...deploymentHashes, ...previewHashes };
  const manifest = { preview_files: previewHashes, template_key: templateKey, template_version: 2, release_identity: identity, source_release_identity: sourceIdentity, files: deploymentHashes };

  await mkdir(dirname(output), { recursive: true });
  await mkdir(output);
  let manifestWritten = false;
  try {
    for (const path of Object.keys(uploadHashes)) {
      await mkdir(dirname(join(output, path)), { recursive: true });
      await writeFile(join(output, path), deployFiles.get(path), { flag: 'wx', mode: 0o644 });
      if (hash(await readFile(join(output, path))) !== uploadHashes[path]) throw new Error(`Packaged file failed verification: ${path}`);
    }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx', mode: 0o644 });
    manifestWritten = true;
    if (zipPath) await writeZip(output, zipPath, Object.keys(uploadHashes));
  } catch (error) {
    // Only this call's newly created outputs are removed; existing work was
    // rejected above and is never overwritten or cleared.
    await rm(output, { recursive: true, force: true });
    if (manifestWritten) await rm(manifestPath, { force: true });
    if (zipPath) await rm(zipPath, { force: true });
    throw error;
  }
  return { template_key: templateKey, template_version: 2, source, output, files: Object.keys(uploadHashes).length, release_identity: identity, source_release_identity: sourceIdentity, manifest: manifestPath, ...(zipPath ? { zip: zipPath } : {}) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [templateKey, ...args] = process.argv.slice(2);
  const output = args[0] && !args[0].startsWith('--') ? args.shift() : undefined;
  if (args.some(arg => arg !== '--zip') || args.length > 1) {
    console.error('Usage: node scripts/package-product-artifact.mjs TEMPLATE_KEY [OUTPUT_DIRECTORY] [--zip]');
    process.exitCode = 1;
  } else {
    try { console.log(JSON.stringify(await packageProductArtifact({ templateKey, output, zip: args.includes('--zip') }))); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
