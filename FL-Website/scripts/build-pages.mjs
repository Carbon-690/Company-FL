import { copyFile, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, runnerImport } from 'vite';
import { demoHeaders, editorHeaders } from './store-demos.mjs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { coverMaxEdge, coverThumbnailEdge } from '../supabase/functions/_shared/webp.ts';
import { occasionCollections } from '../app/data/occasion-collections.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://foreverlink.online';
const publicPages = ['/', '/gifts', ...occasionCollections.map(collection => collection.path), '/custom', '/about', '/help', '/privacy-policy.html', '/terms-and-conditions.html', '/refund-policy.html'];
const policies = publicPages.filter(path => path.endsWith('.html'));
const privatePages = ['/view-gift', '/account', '/admin', '/auth/callback'];
const textFields = ['tagline', 'head_description', 'sub_description', 'personalization_description', 'image_url', 'image_alt', 'demo_url', 'search_keywords'];
const labels = new Set(['Trending', 'Most popular', 'New', 'Featured', 'Free']);

/** Only the existing public catalogue projection can reach prerendered HTML. */
export function sanitizeCatalog(value) {
  if (!value || !Array.isArray(value.products) || !value.capabilities || typeof value.capabilities !== 'object') throw new Error('The public catalogue response is invalid.');
  const slugs = new Set();
  const products = value.products.filter(product => product?.published === true).map(product => {
    if (typeof product.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug) || slugs.has(product.slug)) throw new Error('Published catalogue slugs must be unique, lowercase URL segments.');
    if (typeof product.id !== 'string' || !product.id || typeof product.title !== 'string' || !product.title.trim() || !['free', 'paid'].includes(product.kind) || typeof product.template_key !== 'string') throw new Error('A published catalogue product is invalid.');
    slugs.add(product.slug);
    const result = {
      id: product.id, slug: product.slug, title: product.title, kind: product.kind,
      price_minor: Number.isSafeInteger(product.price_minor) && product.price_minor >= 0 ? product.price_minor : null,
      currency: /^[A-Z]{3}$/.test(product.currency || '') ? product.currency : null,
      published: true, template_key: product.template_key,
    };
    for (const field of textFields) if (typeof product[field] === 'string') result[field] = product[field];
    result.feature_badges = Array.isArray(product.feature_badges) ? product.feature_badges.filter(item => item && typeof item.label === 'string' && typeof item.icon === 'string').map(({ label, icon }) => ({ label, icon })) : [];
    result.detail_steps = Array.isArray(product.detail_steps) ? product.detail_steps.filter(item => item && typeof item.title === 'string' && typeof item.description === 'string').map(({ title, description }) => ({ title, description })) : [];
    result.categories = Array.isArray(product.categories) ? product.categories.filter(item => typeof item === 'string') : [];
    result.catalog_label = labels.has(product.catalog_label) ? product.catalog_label : null;
    for (const field of ['hosting_months', 'template_version']) if (Number.isSafeInteger(product[field]) && product[field] > 0) result[field] = product[field];
    const cover = product.cover_image;
    result.cover_image = cover && ['id', 'url', 'alt'].every(field => typeof cover[field] === 'string') ? { id: cover.id, url: cover.url, alt: cover.alt } : null;
    if (result.cover_image && Number.isSafeInteger(cover.width) && cover.width > 0 && cover.width <= coverMaxEdge) {
      result.cover_image.width = cover.width;
      const thumbnail = cover.thumbnail;
      if (thumbnail && cover.url.endsWith('.webp') && thumbnail.url === cover.url.slice(0, -5) + '-thumb.webp'
          && Number.isSafeInteger(thumbnail.width) && thumbnail.width > 0 && thumbnail.width <= coverThumbnailEdge && thumbnail.width < cover.width) {
        result.cover_image.thumbnail = { url: thumbnail.url, width: thumbnail.width };
      }
    }
    return result;
  });
  const input = value.capabilities;
  const capabilities = Object.fromEntries(['payments_enabled', 'guest_checkout_enabled', 'free_claims_enabled', 'artifacts_enabled'].map(field => [field, input[field] === true]));
  if (['test', 'live'].includes(input.payments_mode)) capabilities.payments_mode = input.payments_mode;
  if (input.delivery_channels && typeof input.delivery_channels === 'object') capabilities.delivery_channels = { email: input.delivery_channels.email === true, whatsapp: input.delivery_channels.whatsapp === true };
  return { products, capabilities };
}

export async function prepareCatalog() {
  const env = loadEnv('production', root, 'VITE_');
  let backend;
  try { backend = new URL(env.VITE_SUPABASE_URL); } catch { throw new Error('Configure the public production Supabase URL before building Pages.'); }
  if (backend.protocol !== 'https:' || backend.username || backend.password || ['localhost', '127.0.0.1', '[::1]'].includes(backend.hostname) || !env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) throw new Error('Pages builds require a hosted HTTPS Supabase URL and public publishable key.');
  const url = new URL('/functions/v1/foreverlink-api?action=catalog.list', backend.origin);
  const startedAt = new Date().toISOString();
  let response;
  try {
    response = await fetch(url, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY }, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(20_000) });
  } catch { throw new Error('The published catalogue could not be fetched. No Pages release was built; retry when the service is available.'); }
  if (!response.ok) throw new Error(`The published catalogue returned HTTP ${response.status}. No Pages release was built.`);
  const body = await response.text();
  if (body.length > 2_000_000) throw new Error('The public catalogue response is unexpectedly large.');
  let envelope;
  try { envelope = JSON.parse(body); } catch { throw new Error('The public catalogue response is not JSON.'); }
  if (envelope.error) throw new Error('The published catalogue returned an error. No Pages release was built.');
  const catalog = sanitizeCatalog(envelope.data);
  const snapshot = { catalog, startedAt, fetchedAt: new Date().toISOString(), source: backend.origin, paths: [...publicPages, ...catalog.products.map(product => `/gifts/${product.slug}`)] };
  await mkdir(join(root, '.cache'), { recursive: true });
  await writeFile(join(root, '.cache/seo-catalog.json'), `${JSON.stringify(snapshot)}\n`);
  return snapshot;
}

async function flattenPrerenderedDocuments(snapshot) {
  const client = join(root, 'build/client');
  // Pages gives *.html files clean URLs; folder indexes would force a trailing
  // slash. Keep the router's .data files where it generated them for navigation.
  for (const path of snapshot.paths.filter(path => path !== '/')) {
    const source = join(client, path.slice(1), 'index.html');
    const target = policies.includes(path) ? join(client, '_seo-policies', path.slice(1)) : join(client, `${path.slice(1)}.html`);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(source, target);
    await rm(source);
    await rmdir(dirname(source)).catch(error => { if (!['ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error; });
  }
}

// Direct visits to unknown URLs never reach React Router on Pages. Render the
// same recovery links with inline styles so the 404 works even without JS.
export async function renderNotFound() {
  const { module: { PageError } } = await runnerImport(join(root, 'app/components/PageError.tsx'), { configFile: false });
  const styles = await Promise.all(['tokens', 'global', 'hero-foundation', 'page-error'].map(name =>
    readFile(join(root, 'app/styles', `${name}.css`), 'utf8')));
  const screen = renderToStaticMarkup(createElement(PageError, { kind: 'page' }));
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Page not found | Forever Link</title>
  <meta name="description" content="This Forever Link page is unavailable. Discover personalized digital gifts in our gift store.">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  <style>${styles.join('\n')}</style>
</head>
<body><main id="main-content">${screen}</main></body>
</html>\n`;
}

export function sitemapPaths(snapshot) {
  // Keep the empty collection reachable, but respect its noindex metadata.
  return snapshot.paths.filter(path => {
    const collection = occasionCollections.find(item => item.path === path);
    return !collection || collection.select(snapshot.catalog.products).length > 0;
  });
}

export async function writeSeoResources(snapshot) {
  const client = join(root, 'build/client');
  const escapeXml = value => value.replace(/[<>&"']/g, character => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character]);
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPaths(snapshot).map(path => `  <url><loc>${escapeXml(`${origin}${path}`)}</loc></url>`).join('\n')}\n</urlset>\n`;
  await writeFile(join(client, 'sitemap.xml'), sitemap);
  await writeFile(join(client, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /storefront-playground\nDisallow: /playgrounds/\nDisallow: /loading-preview\n\nSitemap: ${origin}/sitemap.xml\n`);
  // Retirement can be confirmed only against the catalogue served by a newer release.
  const coverIds = snapshot.catalog.products.flatMap(product => product.cover_image ? [product.cover_image.id] : []);
  await writeFile(join(client, 'catalog-cover-ids.json'), `${JSON.stringify({ snapshot_at: snapshot.startedAt, cover_ids: coverIds })}\n`);
  const redirects = [
    '/how-it-works /#discover 301',
    '/how-it-works/ /#discover 301',
    // Older catalogue rows still reference these bundled JPEG covers.
    ...[1, 2, 3, 4, 5].map(number => {
      const cover = `/assets/store/playground/illustration${number}`;
      return `${cover}.jpeg ${cover}.webp 200`;
    }),
    ...snapshot.paths.filter(path => path !== '/').map(path => `${path}/ ${path} 301`),
    // Rewrite to clean asset URLs: .html destinations trigger an external
    // Pages clean-URL redirect and would change authentication/policy URLs.
    ...policies.map(path => `${path} /_seo-policies${path.replace(/\.html$/, '')} 200`),
    ...privatePages.flatMap(path => [`${path} /__spa-fallback 200`, `${path}/ /__spa-fallback 200`]),
    '/personalise/* /__spa-fallback 200',
  ];
  await writeFile(join(client, '_redirects'), `${redirects.join('\n')}\n`);
  const privateHeaders = [...privatePages, ...privatePages.map(path => `${path}/`), '/personalise/*', '/__spa-fallback', '/__spa-fallback.html', '/404', '/404.html', '/loading-preview', '/loading-preview.html', '/storefront-playground', '/playgrounds/*', '/*.data'].map(path => `${path}\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store`);
  privateHeaders.push(['/gift-editors/*', ...Object.entries(editorHeaders).map(([name, value]) => `  ${name}: ${value}`)].join('\n'));
  privateHeaders.push(['/gift-previews/*', ...Object.entries(demoHeaders).map(([name, value]) => `  ${name}: ${value}`)].join('\n'));
  await writeFile(join(client, '_headers'), `${privateHeaders.join('\n\n')}\n\n/catalog-cover-ids.json\n  X-Robots-Tag: noindex\n  Cache-Control: no-store\n`);
  await writeFile(join(client, '404.html'), await renderNotFound());
  // The root fallback must never expose public home metadata on private paths.
  const fallback = await readFile(join(client, '__spa-fallback.html'), 'utf8');
  if (!/noindex/.test(fallback)) throw new Error('The private application fallback must contain noindex metadata.');
}

async function buildPages() {
  const snapshot = await prepareCatalog();
  console.log(`Prerendering ${snapshot.paths.length} public URLs from ${snapshot.catalog.products.length} published products.`);
  await new Promise((resolveBuild, reject) => {
    const child = spawn(process.execPath, [join(root, 'node_modules/@react-router/dev/bin.js'), 'build'], { cwd: root, stdio: 'inherit', env: { ...process.env, FL_PAGES_BUILD: '1', FL_SEO_CATALOG_FETCHED_AT: snapshot.fetchedAt } });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolveBuild() : reject(new Error(`React Router Pages build exited with ${code}.`)));
  });
  await flattenPrerenderedDocuments(snapshot);
  await writeSeoResources(snapshot);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildPages();
