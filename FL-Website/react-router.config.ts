import type { Config } from '@react-router/dev/config';
import { readFile } from 'node:fs/promises';

const pagesBuild = process.env.FL_PAGES_BUILD === '1';

export default {
  // Public HTML and data stay static on Pages; private routes retain SPA behavior.
  ssr: !pagesBuild,
  ...(pagesBuild ? { prerender: async () => {
    const snapshot = JSON.parse(await readFile(new URL('./.cache/seo-catalog.json', import.meta.url), 'utf8'));
    if (!process.env.FL_SEO_CATALOG_FETCHED_AT || snapshot.fetchedAt !== process.env.FL_SEO_CATALOG_FETCHED_AT || Date.now() - Date.parse(snapshot.fetchedAt) > 10 * 60_000 || !Array.isArray(snapshot.paths)) throw new Error('Use npm run build:pages to prepare a fresh published catalogue before prerendering.');
    return snapshot.paths as string[];
  } } : {}),
} satisfies Config;
