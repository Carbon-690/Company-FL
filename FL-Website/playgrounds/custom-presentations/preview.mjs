import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import { offlineCopy } from '../custom-chat/offline.mjs';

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
  ...['caveat', 'dm-sans', 'dm-serif-display', 'eb-garamond'].map(font => 'assets/fonts/' + font + '/OFL.txt'),
  ...['memories', 'gifts', 'surprises'].map(sheet => 'assets/custom/sketchbook-' + sheet + '.webp'),
];
for (const file of assets) {
  const target = join(publicDir, file);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(join(root, '../../public', file), target);
}

// Only this build swaps the sample presentation and isolates the ticket dialog.
const config = {
  root, publicDir, configFile: false, envFile: false, appType: 'mpa',
  esbuild: { jsx: 'automatic' },
  resolve: { alias: [
    { find: /^\.\/custom-chat\/CustomChat$/, replacement: join(root, 'Stage.tsx') },
    { find: /^\.\/CustomRequestDialog$/, replacement: join(root, 'PreviewDialog.tsx') },
  ] },
  css: { modules: { generateScopedName: (name, file) => file.split('/').pop().split('.')[0] + '_' + name } },
  preview: { host: '127.0.0.1', port: 4326, strictPort: true },
};
const bundle = await build(config);
const dir = join(root, 'dist');
await offlineCopy(dir, assets, bundle.output);
await rename(join(dir, 'Forever-Link-Chat.html'), join(dir, 'Forever-Link-Layouts.html'));
const comparison = await readFile(join(dir, 'Forever-Link-Layouts.html'), 'utf8');
await writeFile(join(dir, 'Forever-Link-Side-by-Side.html'), comparison.replace('<body ', '<body data-layout="a" '));
if (!process.argv.includes('--build')) {
  const server = await preview(config);
  server.printUrls();
}
