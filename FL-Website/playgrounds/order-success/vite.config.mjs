import { defineConfig } from 'vite';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  cacheDir: '.vite-cache',
  server: { host: '127.0.0.1', port: 4324, strictPort: true },
});
