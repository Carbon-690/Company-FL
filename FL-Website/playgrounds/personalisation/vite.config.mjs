import { defineConfig } from 'vite';
export default defineConfig({ base: './', cacheDir: './.vite-cache', server: { host: '127.0.0.1', port: 4317, strictPort: true } });
