import { fileURLToPath } from 'node:url';
import { storeDemos } from '../../scripts/store-demos.mjs';
import { defineConfig } from 'vite';

const path = relative => fileURLToPath(new URL(relative, import.meta.url));
export default defineConfig({
  root: path('.'),
  publicDir: path('../../public'),
  envDir: false,
  cacheDir: path('../../node_modules/.vite-store-preview'),
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 4347, strictPort: true, fs: { allow: [path('../../')] } },
  plugins: [storeDemos()],
});
