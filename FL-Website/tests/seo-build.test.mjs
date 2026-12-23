import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { test } from 'node:test';
import { giftFaqs } from '../app/data/gift-faqs.ts';
import { relatedGifts } from '../app/data/related-gifts.ts';
import { valentineGifts, valentinePath } from '../app/data/valentine-gifts.ts';
import { anniversaryGifts, anniversaryPath } from '../app/data/anniversary-gifts.ts';
import { longDistanceGifts, longDistancePath } from '../app/data/long-distance-gifts.ts';
import { giftSeo } from '../app/lib/gift-seo.ts';

// Run after `npm run build:pages`; point SEO_PACKAGE_DIR at the directory
// produced by `package:website` to verify the exact upload payload as well.
const build = resolve(process.env.SEO_BUILD_DIR || 'build/client');
const origin = 'https://foreverlink.online';
const staticPaths = ['/', '/gifts', '/custom', '/about', '/help', '/privacy-policy.html', '/terms-and-conditions.html', '/refund-policy.html'];
const birthdayPath = '/occasions/birthday';
const curatedGifts = new Map([
  [valentinePath, valentineGifts], [anniversaryPath, anniversaryGifts], [longDistancePath, longDistanceGifts],
]);
const collectionPaths = [birthdayPath, ...curatedGifts.keys()];
const privatePaths = ['/account', '/admin', '/auth/callback', '/personalise/melody-secret'];
const read = (path, directory = build) => readFile(join(directory, path), 'utf8');
const decode = value => value.replace(/&#(x[\da-f]+|\d+);/gi, (_, code) => String.fromCodePoint(code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : Number(code)))
  .replace(/&quot;/g, '"').replace(/&#x27;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
const text = html => decode(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(match => [match[1].toLowerCase(), decode(match[2] ?? match[3])]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(match => attrs(match[0]));
const meta = (html, key) => tags(html, 'meta').filter(tag => tag.name === key || tag.property === key).map(tag => tag.content);
const canonical = html => tags(html, 'link').filter(tag => tag.rel === 'canonical').map(tag => tag.href);

async function htmlFor(path, directory = build) {
  if (path === '/') return read('index.html', directory);
  // React Router emits directories; the Pages build can flatten those to HTML
  // files so Cloudflare's clean-URL behavior serves the canonical no-slash URL.
  const names = [`${path.slice(1)}/index.html`, `${path.slice(1)}.html`, path.slice(1)];
  if (path.endsWith('.html')) names.push(`_seo-policies/${path.slice(1)}`);
  for (const name of names) {
    try { return await read(name, directory); }
    catch (error) { if (!['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) throw error; }
  }
  throw new Error(`Missing prerendered HTML for ${path} in ${directory}`);
}

async function sitemapPaths(directory = build) {
  const xml = await read('sitemap.xml', directory);
  assert.match(xml, /<urlset\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  const urls = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map(match => decode(match[1].trim()));
  assert.ok(urls.length >= staticPaths.length, 'sitemap should include the public marketing pages');
  assert.equal(new Set(urls).size, urls.length, 'sitemap URLs must be unique');
  return urls.map(value => {
    const url = new URL(value);
    assert.equal(url.origin, origin);
    assert.equal(url.search, '');
    assert.equal(url.hash, '');
    assert.ok(url.pathname === '/' || !url.pathname.endsWith('/'), `noncanonical trailing slash: ${value}`);
    return url.pathname;
  });
}

function jsonLd(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].flatMap(match => {
    if (attrs(match[1]).type !== 'application/ld+json') return [];
    const parsed = JSON.parse(match[2]);
    assert.ok(!match[2].includes('<'), 'JSON-LD must escape HTML-significant characters');
    const values = Array.isArray(parsed) ? parsed : parsed['@graph'] || [parsed];
    assert.ok(values.length, 'empty JSON-LD');
    return values;
  });
}

test('sitemap and robots expose only canonical public routes', async () => {
  const paths = await sitemapPaths();
  for (const path of staticPaths) assert.ok(paths.includes(path), `missing sitemap route: ${path}`);
  assert.ok(paths.some(path => /^\/gifts\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)), 'published product URLs must be included');
  for (const path of paths) assert.ok(staticPaths.includes(path) || collectionPaths.includes(path) || /^\/gifts\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path), `unexpected indexable route: ${path}`);
  assert.ok(!paths.includes('/how-it-works'), 'redirect aliases must not be in the sitemap');
  const robots = await read('robots.txt');
  assert.match(robots, /^User-agent:\s*\*\s*$/im);
  assert.match(robots, /^Sitemap:\s*https:\/\/foreverlink\.online\/sitemap\.xml\s*$/im);
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/im, 'public crawling must remain allowed');
});

for (const path of collectionPaths) test(`${path} links, prices and structured list match the catalogue without JavaScript`, async () => {
  const html = await htmlFor(path);
  const { catalog } = JSON.parse(await readFile('.cache/seo-catalog.json', 'utf8'));
  const gifts = path === birthdayPath ? catalog.products.filter(item => item.categories.includes('birthday'))
    : curatedGifts.get(path)(catalog.products).map(choice => choice.product);
  const cards = [...html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(match => match[0]);
  assert.equal(cards.length, gifts.length);
  assert.equal((await sitemapPaths()).includes(path), gifts.length > 0);
  if (!gifts.length) {
    assert.match(meta(html, 'robots')[0], /noindex/);
    assert.equal(jsonLd(html).some(item => item['@type'] === 'ItemList'), false);
    return;
  }
  const crumbs = jsonLd(html).find(item => item['@type'] === 'BreadcrumbList');
  assert.deepEqual(crumbs.itemListElement.map(crumb => crumb.item), [origin + '/', origin + '/gifts', origin + path]);
  const list = jsonLd(html).find(item => item['@type'] === 'ItemList');
  assert.equal(list.itemListElement.length, gifts.length);
  assert.doesNotMatch(html, /<iframe\b/i);
  for (const source of ['/gifts', ...gifts.map(gift => '/gifts/' + gift.slug)]) {
    assert.ok(tags(await htmlFor(source), 'a').some(tag => tag.href === path), source);
  }
  for (const gift of gifts) {
    const link = '/gifts/' + gift.slug;
    const i = cards.findIndex(card => tags(card, 'a').some(tag => tag.href === link));
    assert.ok(i >= 0, link);
    if (path !== birthdayPath) {
      assert.equal(i, gifts.indexOf(gift));
      if (gift.kind === 'free' && catalog.capabilities.free_claims_enabled && catalog.capabilities.artifacts_enabled && catalog.capabilities.delivery_channels?.email) {
        assert.match(text(cards[i]), /Free.*Sign in to claim.*24 hours from release/i);
      }
    }
    assert.deepEqual(list.itemListElement[i], { '@type': 'ListItem', position: i + 1, name: gift.title, url: origin + link });
    assert.ok(text(cards[i]).includes(gift.title));
    if (gift.price_minor && gift.currency === 'INR') {
      assert.ok(text(cards[i]).includes('₹' + (gift.price_minor / 100).toLocaleString('en-IN', { minimumFractionDigits: gift.price_minor % 100 ? 2 : 0 })));
    }
  }
});

test('Store and product content link directly to the collections featuring those gifts', async () => {
  const paths = await sitemapPaths();
  const listed = collectionPaths.filter(path => paths.includes(path));
  const members = new Map();
  for (const path of listed) {
    const html = await htmlFor(path);
    const list = jsonLd(html).find(item => item['@type'] === 'ItemList');
    members.set(path, list.itemListElement.map(item => new URL(item.url).pathname));
  }
  const names = new Map([
    [birthdayPath, 'Birthday gifts'], [valentinePath, 'Valentine’s Day gifts'],
    [anniversaryPath, 'Anniversary gifts'], [longDistancePath, 'Long-distance gifts'],
  ]);
  for (const source of ['/gifts', ...paths.filter(path => path.startsWith('/gifts/'))]) {
    // A footer-only link cannot pass this check.
    const main = (await htmlFor(source)).match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    assert.ok(main, source);
    const links = [...main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
      .map(([, tag, label]) => ({ ...attrs(tag), label: text(label) }))
      .filter(link => link.href?.startsWith('/occasions/'));
    const expected = listed.filter(path => source === '/gifts' || members.get(path).includes(source));
    assert.deepEqual(links.map(link => link.href), expected, source);
    for (const link of links) {
      assert.doesNotMatch(link.rel || '', /nofollow/i);
      assert.ok(link.label.toLowerCase().includes(names.get(link.href).toLowerCase()), source);
    }
  }
});

test('the live cover manifest is non-cacheable and describes prerendered covers', async () => {
  const manifest = JSON.parse(await read('catalog-cover-ids.json'));
  assert.ok(Number.isFinite(Date.parse(manifest.snapshot_at)));
  assert.ok(Array.isArray(manifest.cover_ids));
  const rendered = await htmlFor('/gifts');
  for (const id of manifest.cover_ids) assert.ok(rendered.includes(id), 'the manifest refers to the same catalogue snapshot as the storefront');
  assert.match(await read('_headers'), /^\/catalog-cover-ids\.json\n  X-Robots-Tag: noindex\n  Cache-Control: no-store$/m);
});

test('legacy bundled cover URLs serve their WebP replacements', async () => {
  const redirects = (await read('_redirects')).split(/\r?\n/);
  for (const number of [1, 2, 3, 4, 5]) {
    const path = `assets/store/playground/illustration${number}`;
    assert.ok(redirects.includes(`/${path}.jpeg /${path}.webp 200`), `missing Pages rewrite for /${path}.jpeg`);
    const image = await readFile(join(build, `${path}.webp`));
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  }
});

test('public production HTML contains unique metadata and primary content without JavaScript', async () => {
  const paths = await sitemapPaths();
  const titles = new Set(), descriptions = new Set();
  for (const path of paths) {
    const html = await htmlFor(path);
    const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
    assert.match(html, /<html\b[^>]*lang="en"/i, path);
    const titleTags = [...head.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
    assert.equal(titleTags.length, 1, `${path}: exactly one title`);
    const title = text(titleTags[0][1]);
    assert.ok(title.length > 10 && /Forever Link/.test(title), `${path}: descriptive branded title`);
    assert.ok(!titles.has(title), `${path}: duplicate title ${title}`);
    titles.add(title);
    const description = meta(head, 'description');
    assert.equal(description.length, 1, `${path}: exactly one description`);
    assert.ok(description[0].length >= 40, `${path}: useful description`);
    assert.ok(!descriptions.has(description[0]), `${path}: duplicate description`);
    descriptions.add(description[0]);
    assert.deepEqual(canonical(head), [`${origin}${path}`], `${path}: canonical URL`);
    assert.deepEqual(meta(head, 'og:url'), [`${origin}${path}`]);
    assert.deepEqual(meta(head, 'og:title'), [title]);
    assert.deepEqual(meta(head, 'og:description'), description);
    assert.equal(meta(head, 'og:type').length, 1, `${path}: OG type`);
    assert.deepEqual(meta(head, 'og:site_name'), ['Forever Link']);
    assert.equal(meta(head, 'og:image').length, 1, `${path}: social image`);
    const socialImage = new URL(meta(head, 'og:image')[0]);
    assert.equal(socialImage.protocol, 'https:');
    assert.deepEqual(meta(head, 'twitter:card'), ['summary_large_image']);
    assert.deepEqual(meta(head, 'twitter:title'), [title]);
    assert.deepEqual(meta(head, 'twitter:description'), description);
    assert.deepEqual(meta(head, 'twitter:image'), meta(head, 'og:image'));
    assert.equal(meta(head, 'robots').length, 1, `${path}: explicit indexing policy`);
    assert.doesNotMatch(meta(head, 'robots')[0], /noindex/i, path);
    const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(match => text(match[1]));
    assert.equal(headings.length, 1, `${path}: one primary H1 in initial HTML`);
    assert.ok(headings[0].length >= 5, `${path}: meaningful H1`);
    assert.ok(text(html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] || '').length > 200, `${path}: initial page content`);
    assert.doesNotMatch(html, /class="loading-page"/, `${path}: prerender must not stop at the loading shell`);
  }
});

test('each published gift shows delivery details and omits separate personalization copy beside the buying controls', async () => {
  const snapshot = JSON.parse(await readFile('.cache/seo-catalog.json', 'utf8'));
  for (const item of snapshot.catalog.products) {
    const path = `/gifts/${item.slug}`;
    const html = await htmlFor(path);
    const summary = html.slice(html.indexOf('</h1>'), html.indexOf('</section>', html.indexOf('</h1>')));
    const offer = text(summary.replace(/<details\b[^>]*>[\s\S]*?<\/details>/gi, ''));
    const personalization = item.personalization_description?.trim();
    if (personalization) {
      assert.ok(!offer.includes(personalization), `${path}: no separate personalization paragraph near price and preview`);
      assert.ok(text(summary).includes(personalization), `${path}: personalization guidance available on request`);
      assert.doesNotMatch(summary, /<details\b[^>]*\bopen\b/i, path);
    }
    assert.doesNotMatch(text(html), /A small link\. A big feeling\.|A little glimpse of their next favourite feeling/i, path);
    const { artifacts_enabled, delivery_channels } = snapshot.catalog.capabilities;
    if (artifacts_enabled && (delivery_channels?.email || delivery_channels?.whatsapp)) {
      assert.match(offer, /gift link( and QR code)? via/i, path);
      assert.match(text(html), /share the gift link/i, path);
      if (item.kind === 'paid') assert.match(offer, /usually ready within 15 minutes of confirmed payment/i, path);
    } else {
      assert.match(offer, /delivery is temporarily unavailable/i, path);
    }
    const schema = jsonLd(html).find(entry => entry['@type'] === 'Product');
    const search = giftSeo(item);
    assert.equal(text(html.match(/<title>(.*?)<\/title>/i)?.[1] || ''), search.title, path);
    assert.deepEqual(meta(html, 'description'), [search.description], path);
    if (item.sub_description?.trim()) assert.equal(schema.description, item.sub_description.trim(), path);
    if (item.template_key === 'our-evening' && item.template_version === 2 && item.slug === 'our-evening') {
      assert.deepEqual(meta(html, 'og:image'), [origin + '/assets/store/social/our-evening.png']);
      assert.deepEqual(schema.image, [new URL(item.image_url, origin).href]);
      assert.match(offer, /3 photos of your own/);
      assert.ok((await readFile(join(build, 'assets/store/social/our-evening.png'))).length > 0);
    }
    for (const source of ['/', '/gifts']) {
      const links = tags(await htmlFor(source), 'a');
      assert.ok(links.some(a => a.href === path && !(a.rel || '').split(/\s+/).includes('nofollow')), `${source} to ${path}`);
    }
  }
});

test('initial gift HTML includes the matching answers and retains the shared order questions', async () => {
  const { catalog } = JSON.parse(await readFile('.cache/seo-catalog.json', 'utf8'));
  for (const item of catalog.products) {
    const html = await htmlFor('/gifts/' + item.slug);
    const section = html.match(/<section\b[^>]*aria-labelledby="gift-faq-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(section, item.slug);
    const rows = [...section.matchAll(/<details\b[^>]*><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)]
      .map(([, question, answer]) => ({ question: text(question), answer: text(answer) }));
    assert.deepEqual(rows.slice(0, -3), giftFaqs(item), item.slug);
    assert.deepEqual(rows.slice(-3).map(row => row.question), [
      'How will I receive my gift?', 'How long does the gift stay available?', 'Can I edit my gift after ordering?',
    ], item.slug);
  }
});

test('related gifts are descriptive, crawlable links to other published products in the initial HTML', async () => {
  const { catalog } = JSON.parse(await readFile('.cache/seo-catalog.json', 'utf8'));
  const paths = await sitemapPaths();
  for (const item of catalog.products) {
    const html = await htmlFor('/gifts/' + item.slug);
    const nav = html.match(/<nav\b[^>]*aria-labelledby="related-gifts"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    const expected = relatedGifts(item, catalog.products);
    assert.equal(Boolean(nav), expected.length > 0, item.slug);
    const links = [...(nav || '').matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];
    assert.equal(links.length, expected.length, item.slug);
    for (const [i, { gift, reason }] of expected.entries()) {
      const [, attributes, label] = links[i];
      const { href, rel } = attrs(attributes);
      assert.equal(href, '/gifts/' + gift.slug);
      assert.ok(paths.includes(href) && item.slug !== gift.slug, href);
      assert.doesNotMatch(rel || '', /nofollow/i);
      assert.equal(text(label), gift.title + ' ' + reason, href);
    }
  }
});

test('structured data describes the real public products and visible prices', async () => {
  const paths = await sitemapPaths();
  const { catalog } = JSON.parse(await readFile('.cache/seo-catalog.json', 'utf8'));
  const identifiers = new Set();
  const home = jsonLd(await htmlFor('/'));
  const organization = home.find(value => value['@type'] === 'Organization');
  assert.ok(organization);
  assert.ok(home.some(value => value['@type'] === 'WebSite'));
  for (const path of paths) {
    const html = await htmlFor(path);
    const values = jsonLd(html);
    if (path !== '/') assert.ok(values.some(value => value['@type'] === 'BreadcrumbList'), `${path}: breadcrumbs`);
    if (!path.startsWith('/gifts/')) continue;
    const products = values.filter(value => value['@type'] === 'Product');
    assert.equal(products.length, 1, `${path}: single Product`);
    const product = products[0];
    const item = catalog.products.find(entry => path === '/gifts/' + entry.slug);
    assert.ok(item, path);
    assert.equal(product['@id'], origin + path + '#product');
    assert.equal(product.mainEntityOfPage, canonical(html)[0]);
    assert.equal(product.url, origin + path);
    assert.deepEqual(product.brand, { '@type': 'Brand', name: organization.name });
    assert.equal(product.category, 'Digital Gifts');
    assert.equal(product.sku, item.id);
    assert.ok(!identifiers.has(product.sku), path);
    identifiers.add(product.sku);
    const hosting = product.additionalProperty;
    assert.equal(hosting['@type'], 'PropertyValue');
    assert.equal(hosting.name, 'Hosting included');
    assert.ok(text(html).includes(hosting.value + ' of hosting included'), path);
    assert.ok(product.name && product.description && product.image, `${path}: real product details`);
    const h1 = text(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
    assert.equal(h1, product.name, `${path}: schema title matches visible product`);
    assert.ok(text(html).includes(text(product.description)), `${path}: schema description must be visible`);
    assert.ok(!product.aggregateRating && !product.review, `${path}: no unverified rating claims`);
    const cover = tags(html, 'img').find(tag => tag.fetchpriority === 'high');
    const full = cover.srcset?.split(',').at(-1).trim().split(/\s+/)[0] || cover.src;
    assert.deepEqual(product.image, [new URL(full, origin).href], path);
    const image = new URL(product.image[0]);
    assert.equal(image.protocol, 'https:');
    if (image.origin === origin) assert.ok((await readFile(join(build, image.pathname))).length, path);
    if (item.price_minor != null && item.currency) assert.ok(product.offers, path);
    if (!product.offers) continue; // A missing/undetermined price must not become a false offer.
    for (const offer of [product.offers].flat()) {
      assert.equal(offer['@type'], 'Offer');
      assert.equal(offer['@id'], origin + path + '#offer');
      assert.equal(offer.seller['@id'], organization['@id']);
      assert.equal(offer.seller.name, organization.name);
      const { artifacts_enabled, payments_enabled, payments_mode, free_claims_enabled, delivery_channels } = catalog.capabilities;
      const available = artifacts_enabled && (item.kind === 'free'
        ? free_claims_enabled && delivery_channels?.email
        : payments_enabled && payments_mode === 'live' && (delivery_channels?.email || delivery_channels?.whatsapp));
      assert.equal(offer.availability, available ? 'https://schema.org/OnlineOnly' : undefined, path);
      assert.equal(offer.shippingDetails, undefined, path);
      assert.equal(offer.price, (item.price_minor / 100).toFixed(2), path);
      assert.equal(offer.priceCurrency, item.currency);
      assert.equal(offer.url, `${origin}${path}`);
      assert.match(offer.priceCurrency, /^[A-Z]{3}$/);
      assert.ok(Number.isFinite(Number(offer.price)) && Number(offer.price) >= 0, `${path}: valid nonnegative price`);
      const formatted = Number(offer.price) === 0 ? 'Free' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: offer.priceCurrency, maximumFractionDigits: Number(offer.price) % 1 ? 2 : 0 }).format(Number(offer.price));
      assert.ok(text(html).includes(formatted), `${path}: schema price ${formatted} must match visible price`);
      assert.ok(!('priceValidUntil' in offer), `${path}: no invented price expiry`);
    }
    assert.ok(tags(html, 'a').some(tag => tag.href === '/gifts'), `${path}: crawlable catalogue navigation`);
  }
});

test('private fallback and unknown-page artifacts prevent indexing without replacing public pages', async () => {
  for (const filename of ['__spa-fallback.html', '404.html']) {
    const html = await read(filename);
    assert.ok(meta(html, 'robots').some(value => /noindex/i.test(value)), `${filename}: noindex metadata`);
    assert.equal(canonical(html).length, 0, `${filename}: no public canonical claim`);
    assert.equal(jsonLd(html).length, 0, `${filename}: no product/customer structured data`);
  }
  const notFound = await read('404.html');
  assert.match(text(notFound), /Page not found\./);
  assert.doesNotMatch(notFound, /<script\b/i, 'error recovery works without hydration');
  for (const path of ['/', '/gifts', '/help']) {
    assert.ok(tags(notFound, 'a').some(tag => tag.href === path), `missing 404 recovery link to ${path}`);
  }
  const headers = await read('_headers');
  const rules = headers.split(/\r?\n/).reduce((groups, line) => {
    if (line && !/^\s|#/.test(line)) groups.push({ path: line.trim(), values: [] });
    else if (line.trim() && groups.length) groups.at(-1).values.push(line.trim());
    return groups;
  }, []);
  for (const path of ['/view-gift', '/account', '/admin', '/auth/callback', '/personalise/*']) {
    assert.ok(rules.some(rule => rule.path === path && rule.values.some(value => /^X-Robots-Tag:.*noindex/i.test(value))), `${path}: private response header`);
  }
  const redirects = (await read('_redirects')).split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#')).map(line => line.split(/\s+/));
  assert.ok(!redirects.some(([from]) => from === '/*' || from === '/gifts/*'), 'catch-all rewrites must not hide static HTML or unknown product 404s');
  for (const path of ['/view-gift', '/account', '/admin', '/auth/callback', '/personalise/*']) {
    assert.ok(redirects.some(([from, to, status]) => from === path && to === '/__spa-fallback' && status === '200'), `${path}: scoped application fallback without an external clean-URL redirect`);
  }
  assert.ok(redirects.some(([from, to, status]) => from === '/how-it-works' && to === '/#discover' && ['301', '302', '308'].includes(status)), 'preserve the existing journey redirect');
});

test('website upload package retains all public SEO HTML, data, routing, and resources', { skip: !process.env.SEO_PACKAGE_DIR && 'Set SEO_PACKAGE_DIR to the package:website output directory.' }, async () => {
  const directory = resolve(process.env.SEO_PACKAGE_DIR);
  const paths = await sitemapPaths(directory);
  assert.deepEqual(paths, await sitemapPaths());
  for (const path of paths) assert.equal(await htmlFor(path, directory), await htmlFor(path), `${path}: packaged HTML`);
  for (const path of ['sitemap.xml', 'robots.txt', '__spa-fallback.html', '404.html', '_headers', '_redirects', 'catalog-cover-ids.json']) assert.equal(await read(path, directory), await read(path), `${path}: packaged resource`);
  const walk = async root => (await Promise.all((await readdir(root, { withFileTypes: true })).map(async entry => entry.isDirectory() ? (await walk(join(root, entry.name))).map(path => `${entry.name}/${path}`) : [entry.name]))).flat();
  const packagedFiles = await walk(directory);
  const dataFiles = (await walk(build)).filter(path => path.endsWith('.data'));
  assert.ok(dataFiles.length, 'route loader data is required for native prerender navigation');
  for (const path of dataFiles) assert.equal(await read(path, directory), await read(path), `${path}: packaged route data`);
  for (const path of packagedFiles) assert.doesNotMatch(path, /(^|\/)(?:\.env[^/]*|\.git|server|supabase|node_modules|app|scripts)(?:\/|$)|\.map$/, `non-public package file: ${path}`);
});

test('Pages HTTP responses serve public HTML, scoped private routes, and genuine unknown-product 404s', { skip: !process.env.SEO_BASE_URL && 'Set SEO_BASE_URL to a local Pages preview of the packaged build.' }, async () => {
  const base = process.env.SEO_BASE_URL;
  const paths = await sitemapPaths();
  for (const path of [...paths.filter(path => !path.startsWith('/gifts/')), ...paths.filter(path => path.startsWith('/gifts/')).slice(0, 1)]) {
    const response = await fetch(new URL(path, base), { redirect: 'manual' });
    assert.equal(response.status, 200, path);
    assert.equal(new URL(response.url).pathname, path, `${path}: internal rewrite must preserve the requested URL`);
    assert.deepEqual(canonical(await response.text()), [`${origin}${path}`], path);
  }
  for (const path of privatePaths) {
    const response = await fetch(new URL(path, base), { redirect: 'manual' });
    assert.equal(response.status, 200, path);
    assert.equal(new URL(response.url).pathname, path, `${path}: private application route must preserve its URL`);
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/i, path);
    assert.ok(meta(await response.text(), 'robots').some(value => /noindex/.test(value)), path);
  }
  const callback = await fetch(new URL('/auth/callback?code=seo-read-only-check&next=%2Faccount', base), { redirect: 'manual' });
  assert.equal(callback.status, 200, 'OAuth callback query must not redirect to the fallback asset');
  assert.equal(new URL(callback.url).pathname, '/auth/callback');
  assert.equal(new URL(callback.url).searchParams.get('code'), 'seo-read-only-check');
  assert.ok(meta(await callback.text(), 'robots').some(value => /noindex/.test(value)));
  for (const path of ['/gifts/seo-regression-does-not-exist', '/seo-regression-does-not-exist']) {
    const response = await fetch(new URL(path, base));
    assert.equal(response.status, 404, path);
    assert.ok(meta(await response.text(), 'robots').some(value => /noindex/.test(value)), path);
  }
  const redirect = await fetch(new URL('/how-it-works', base), { redirect: 'manual' });
  assert.ok([301, 302, 308].includes(redirect.status));
  assert.equal(new URL(redirect.headers.get('location'), base).pathname, '/');
});

test('legacy Valentine edge rule scopes its permanent redirect to exact source URLs', async () => {
  const rule = JSON.parse(await readFile(new URL('../docs/operations/legacy-valentine-redirect.json', import.meta.url), 'utf8'));
  const sources = rule.expression.match(/^http\.request\.full_uri in \{((?:"[^"]+"\s*)+)\}$/);
  assert.ok(sources, 'use exact full-URI membership only');
  const matches = new Set([...sources[1].matchAll(/"([^"]+)"/g)].map(match => match[1]));
  assert.deepEqual(matches, new Set(['/product', '/product.html'].map(path => origin + path + '?id=003_valentineday')));
  for (const path of ['/product', '/product?id=xxx1', '/product?id=003_valentineday&id=other', '/gifts/valentine-edition']) {
    assert.equal(matches.has(origin + path), false, path);
  }
  assert.equal(rule.action, 'redirect');
  assert.deepEqual(rule.action_parameters.from_value, {
    status_code: 301, target_url: { value: origin + '/gifts/valentine-edition' }, preserve_query_string: false,
  });
});

test('website icons, share image and manifest ship together', async () => {
  const html = await htmlFor('/');
  const links = tags(html, 'link');
  const manifest = JSON.parse(await read('site.webmanifest'));
  assert.equal(manifest.name, 'Forever Link');
  assert.equal(links.find(link => link.rel === 'manifest')?.href, '/site.webmanifest');
  const icons = links.filter(link => ['icon', 'apple-touch-icon'].includes(link.rel)).map(link => link.href);
  assert.deepEqual(icons.sort(), ['/apple-touch-icon.png', '/favicon-16x16.png', '/favicon-32x32.png', '/favicon.ico']);
  assert.deepEqual(meta(html, 'og:image'), [origin + '/images/forever-link-share.jpg']);
  for (const file of [...icons, ...manifest.icons.map(icon => icon.src), '/images/forever-link-share.jpg']) {
    const contents = await readFile(join(build, file));
    assert.ok(contents.length > 0);
    if (process.env.SEO_PACKAGE_DIR) assert.deepEqual(await readFile(join(process.env.SEO_PACKAGE_DIR, file)), contents);
  }
});

test('private draft playback does not reuse a public or recipient loader', async () => {
  const loader = await readFile(new URL('../scripts/draft-preview-loader.js', import.meta.url), 'utf8');
  for (const key of ['hold-me-close', 'melody-secret', 'night-sky-love', 'valentine-edition', 'promises-i-made', 'warm-of-kiss']) {
    const dir = 'gift-editors/' + key;
    assert.equal(await read(dir + '/gift-loader.js'), loader);
    assert.doesNotMatch(await read(dir + '/index.html'), /pin-form|access-screen|gift-pin|<link[^>]*https:\/\//);
    assert.ok(!(await readdir(join(build, dir))).includes('runtime-config.js'));
  }
});

test('Store demo bundles contain only sample entry screens and no recipient loader', async () => {
  const demos = JSON.parse(await readFile(new URL('../app/data/store-demos.json', import.meta.url), 'utf8'));
  const headers = await read('_headers');
  assert.match(headers, /^\/gift-previews\/\*\n  X-Robots-Tag: noindex, nofollow/m);
  assert.match(headers, /frame-ancestors 'self'/);
  const loader = await readFile(new URL('../scripts/store-demo-loader.js', import.meta.url), 'utf8');
  for (const key of Object.keys(demos)) {
    const dir = 'gift-previews/' + key;
    const html = await read(dir + '/index.html');
    assert.match(html, /id="demo-label"/);
    assert.doesNotMatch(html, /pin-form|access-screen|gift-pin/);
    assert.equal(await read(dir + '/gift-loader.js'), loader);
    assert.ok(!(await readdir(join(build, dir))).includes('runtime-config.js'));
  }
});
