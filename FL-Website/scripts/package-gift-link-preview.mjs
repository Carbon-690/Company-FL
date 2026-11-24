import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const entryPaths = ['/', '/index.html', '/v2', '/v2/', '/v2/index.html'];
const digest = value => createHash('sha256').update(value).digest('hex');
const safePath = path => path.split('/').every(part => /^[A-Za-z0-9_][A-Za-z0-9_. -]*$/.test(part));

function entryHeaders(source) {
  const rules = new Map();
  let path;
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      path = line.trim();
      continue;
    }
    if (path !== '/*' && !entryPaths.includes(path)) continue;
    const match = /^\s+([A-Za-z0-9-]+):\s*(.+)$/.exec(line);
    if (!match) throw new Error('Unsupported renderer entry header directive');
    if (!rules.has(path)) rules.set(path, {});
    rules.get(path)[match[1].toLowerCase()] = match[2].trim();
  }
  return Object.fromEntries(entryPaths.map(path => [path, {
    ...rules.get('/*'),
    ...rules.get(path === '/v2' ? '/v2/' : path),
  }]));
}

async function packagePreview(rendererInput, outputInput, canonicalInput) {
  const renderer = await realpath(rendererInput);
  const output = resolve(outputInput);
  const relativeOutput = relative(renderer, output);
  if (!isAbsolute(relativeOutput) && relativeOutput !== '..' && !relativeOutput.startsWith(`..${sep}`)) {
    throw new Error('Output must be outside the verified renderer directory');
  }
  const canonical = new URL(canonicalInput);
  if (canonical.protocol !== 'https:' || canonical.username || canonical.password || canonical.search || canonical.hash
    || !['/', '/v2/'].includes(canonical.pathname)) throw new Error('Use the approved HTTPS gift entry URL');

  const manifest = JSON.parse(await readFile(`${renderer}.manifest.json`, 'utf8'));
  const files = manifest.files;
  if (!files?.['index.html'] || !files['v2/index.html'] || !files._headers
    || manifest.release_identity !== digest(JSON.stringify(files))) throw new Error('Invalid verified renderer manifest');
  const entries = Object.entries(files);
  for (const [file, hash] of entries) {
    if (!safePath(file) || ['_worker.js', '_routes.json'].includes(file) || typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
      throw new Error('Invalid renderer file in manifest');
    }
  }

  const worker = await readFile(new URL('./gift-link-preview-worker.js', import.meta.url), 'utf8');
  const previewManifestPath = `${output}.preview-manifest.json`;
  await mkdir(output);
  try {
    let headers;
    for (const [file, hash] of entries) {
      const source = join(renderer, file);
      if (await realpath(source) !== source) throw new Error(`Renderer file is a symbolic link: ${file}`);
      const bytes = await readFile(source);
      if (digest(bytes) !== hash) throw new Error(`Renderer file hash differs: ${file}`);
      if (file === '_headers') headers = entryHeaders(bytes.toString('utf8'));
      const destination = join(output, file);
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(destination, bytes, { flag: 'wx' });
    }
    const config = { canonicalUrl: canonical.href, headersByPath: headers };
    const previewFiles = {
      '_worker.js': `${worker}\nexport default giftLinkPreview(${JSON.stringify(config)});\n`,
      '_routes.json': `${JSON.stringify({ version: 1, include: entryPaths, exclude: [] }, null, 2)}\n`,
    };
    for (const [file, bytes] of Object.entries(previewFiles)) await writeFile(join(output, file), bytes, { flag: 'wx' });
    await writeFile(previewManifestPath, `${JSON.stringify({
      template_key: manifest.template_key,
      template_version: manifest.template_version,
      renderer_release_identity: manifest.release_identity,
      canonical_url: canonical.href,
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
