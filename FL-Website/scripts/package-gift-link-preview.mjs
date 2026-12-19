import { digest, previewAssets, previewSpec } from './gift-link-preview.mjs';
import { mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const safePath = path => path.split('/').every(part => /^[A-Za-z0-9_][A-Za-z0-9_. -]*$/.test(part));

async function packagePreview(rendererInput, outputInput, canonicalInput) {
  const renderer = await realpath(rendererInput);
  const output = resolve(outputInput);
  const relativeOutput = relative(renderer, output);
  if (!isAbsolute(relativeOutput) && relativeOutput !== '..' && !relativeOutput.startsWith(`..${sep}`)) {
    throw new Error('Output must be outside the verified renderer directory');
  }
  const manifest = JSON.parse(await readFile(`${renderer}.manifest.json`, 'utf8'));
  const { root } = previewSpec(manifest.template_key);
  if (![root, root + 'v2/'].includes(canonicalInput)) throw new Error('Use the registered gift address');
  const files = manifest.files;
  if (!files?.['index.html'] || !files['v2/index.html'] || !files._headers
    || manifest.release_identity !== digest(JSON.stringify(files))) throw new Error('Invalid verified renderer manifest');
  const entries = Object.entries(files);
  for (const [file, hash] of entries) {
    if (!safePath(file) || ['_worker.js', '_routes.json'].includes(file) || typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
      throw new Error('Invalid renderer file in manifest');
    }
  }

  const previewManifestPath = `${output}.preview-manifest.json`;
  await mkdir(output);
  try {
    let headers;
    const html = [];
    for (const [file, hash] of entries) {
      const source = join(renderer, file);
      if (await realpath(source) !== source) throw new Error(`Renderer file is a symbolic link: ${file}`);
      const bytes = await readFile(source);
      if (digest(bytes) !== hash) throw new Error(`Renderer file hash differs: ${file}`);
      if (file === '_headers') headers = bytes;
      if (file === 'index.html' || file === 'v2/index.html') html.push(bytes);
      const destination = join(output, file);
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(destination, bytes, { flag: 'wx' });
    }
    const previewFiles = await previewAssets(manifest.template_key, headers, html);
    for (const [file, bytes] of Object.entries(previewFiles)) {
      const destination = join(output, file);
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(destination, bytes, { flag: 'wx' });
    }
    await writeFile(previewManifestPath, `${JSON.stringify({
      template_key: manifest.template_key,
      template_version: manifest.template_version,
      renderer_release_identity: manifest.release_identity,
      canonical_url: root,
      renderer_files: files,
      preview_files: Object.fromEntries(Object.entries(previewFiles).map(([file, bytes]) => [file, digest(bytes)])),
    }, null, 2)}\n`, { flag: 'wx' });
  } catch (error) {
    await rm(output, { recursive: true, force: true });
    throw error;
  }
  console.log(JSON.stringify({ output, previewManifestPath, renderer_release_identity: manifest.release_identity }));
}

const [renderer, output, canonical, ...extra] = process.argv.slice(2);
if (!renderer || !output || !canonical || extra.length) {
  console.error('Usage: node scripts/package-gift-link-preview.mjs RENDERER_DIR OUTPUT_DIR CANONICAL_GIFT_URL');
  process.exitCode = 2;
} else {
  try { await packagePreview(renderer, output, canonical); }
  catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
