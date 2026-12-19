import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const website = fileURLToPath(new URL('../../', import.meta.url));
const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const { reviews } = read('../../data/legacy-reviews.json');

function reviewsFor(id) {
  const records = reviews.filter(review => review.productId === id).map(review => ({
    id: review.id, product_id: id, attribution: review.user, body: review.text,
    rating: review.rating, helpful_count: review.helpfulVotes, verified_purchase: true,
    created_at: review.date + 'T00:00:00Z',
  }));
  return {
    reviews: records,
    total: records.length,
    average: records.length ? records.reduce((sum, review) => sum + review.rating, 0) / records.length : null,
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  envDir: false,
  publicDir: website + 'public',
  cacheDir: website + 'node_modules/.vite-product-page',
  server: { host: '127.0.0.1', port: 4336, strictPort: true, fs: { allow: [website] } },
  esbuild: { jsx: 'automatic' },
  optimizeDeps: { exclude: ['@jsquash/webp', '@audio/encode-mp3'] },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': 'window.location.origin',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('local-preview'),
  },
  plugins: [{
    name: 'local-product-preview',
    configureServer(server) {
      // Serve only public review reads. There is no remote API.
      server.middlewares.use('/functions/v1/foreverlink-api', async (request, response) => {
        let input = '';
        for await (const chunk of request) input += chunk;
        response.setHeader('Content-Type', 'application/json');
        const { action, payload } = JSON.parse(input || '{}');
        if (action === 'reviews.list') return response.end(JSON.stringify({ data: reviewsFor(payload.product_id) }));
        response.statusCode = 403;
        response.end(JSON.stringify({ error: { message: 'This action is unavailable in the design preview.' } }));
      });
    },
  }],
});
