import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import { offlineCopy } from './offline.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const publicDir = join(root, '.cache/public');
const assets = [
  'favicon.svg',
  'assets/story/mesh-grain.svg',
  'assets/fonts/caveat/medium-latin.woff2',
  'assets/fonts/dm-sans/variable-latin.woff2',
  'assets/fonts/dm-serif-display/regular.woff2',
  'assets/fonts/dm-serif-display/italic.woff2',
  'assets/fonts/eb-garamond/regular-latin.woff2',
  ...['caveat', 'dm-sans', 'dm-serif-display', 'eb-garamond'].map(font => `assets/fonts/${font}/OFL.txt`),
  ...['memories', 'gifts', 'surprises'].map(sheet => `assets/custom/sketchbook-${sheet}.webp`),
];
for (const file of assets) {
  const target = join(publicDir, file);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(join(root, '../../public', file), target);
}

const config = {
  root, publicDir, configFile: false, envFile: false, appType: 'mpa',
  esbuild: { jsx: 'automatic' },
  css: { modules: { generateScopedName: (name, file) => file.includes('/components/custom-chat/') ? name : 'shared_' + name } },
  preview: { host: '127.0.0.1', port: 4317, strictPort: true },
};
const bundle = await build(config);
await offlineCopy(join(root, 'dist'), assets, bundle.output);
if (!process.argv.includes('--build')) {
  const server = await preview(config);
  server.printUrls();
}
