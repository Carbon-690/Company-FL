import { storeDemos } from './scripts/store-demos.mjs';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [storeDemos(), reactRouter()],
  // The image and music workers load their WebAssembly encoders on demand.
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@jsquash/webp', '@audio/encode-mp3'] },
});
