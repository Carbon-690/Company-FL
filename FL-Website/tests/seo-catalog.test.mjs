import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeCatalog } from '../scripts/build-pages.mjs';
import { coverSources } from '../app/lib/cover-sources.ts';

const capabilities = { payments_enabled: true, guest_checkout_enabled: true, free_claims_enabled: true, artifacts_enabled: true, private_service_secret: 'excluded' };
const product = { id: 'public-product', slug: 'thoughtful-gift', title: 'Thoughtful Gift', kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: 'public-template', image_url: '/assets/store/gift-1.webp' };

test('snapshot includes only published products and explicit public fields', () => {
  const catalog = sanitizeCatalog({ products: [{ ...product, customer_email: 'private@example.test', share_token: 'excluded', feature_badges: [{ label: 'Photos', icon: 'Photos', private_note: 'excluded' }], detail_steps: [{ title: 'Personalize', description: 'Add your words.', order_id: 'excluded' }] }, { ...product, id: 'private', slug: 'draft', published: false }], capabilities, orders: [{ id: 'excluded' }] });
  assert.equal(catalog.products.length, 1);
  assert.equal(catalog.products[0].slug, product.slug);
  assert.equal(catalog.products[0].customer_email, undefined);
  assert.equal(catalog.products[0].share_token, undefined);
  assert.deepEqual(catalog.products[0].feature_badges, [{ label: 'Photos', icon: 'Photos' }]);
  assert.deepEqual(catalog.products[0].detail_steps, [{ title: 'Personalize', description: 'Add your words.' }]);
  assert.equal(catalog.capabilities.private_service_secret, undefined);
  assert.equal(catalog.orders, undefined);
});

test('snapshot rejects duplicate or malformed published URL slugs', () => {
  assert.throws(() => sanitizeCatalog({ products: [product, { ...product, id: 'second' }], capabilities }), /unique/);
  for (const slug of ['../account', 'draft?gift=private', 'Mixed-Case', 'a/b', '', 123, '-gift', 'gift-']) {
    assert.throws(() => sanitizeCatalog({ products: [{ ...product, slug }], capabilities }), /slugs/);
  }
});

test('an explicitly empty valid public catalogue stays empty', () => {
  assert.deepEqual(sanitizeCatalog({ products: [], capabilities }).products, []);
  assert.deepEqual(sanitizeCatalog({ products: [{ ...product, published: false }], capabilities }).products, []);
  assert.throws(() => sanitizeCatalog({ capabilities }), /invalid/);
});

test('unknown prices cannot turn into free offers and nested cover data stays public', () => {
  const catalog = sanitizeCatalog({ products: [{ ...product, price_minor: -1, currency: 'unknown', cover_image: { id: 'cover', url: product.image_url, alt: 'Gift cover', private_path: 'excluded' } }], capabilities });
  assert.equal(catalog.products[0].price_minor, null);
  assert.equal(catalog.products[0].currency, null);
  assert.deepEqual(catalog.products[0].cover_image, { id: 'cover', url: product.image_url, alt: 'Gift cover' });
});

test('the public snapshot retains only valid responsive cover metadata', () => {
  const cover = { id: 'cover', url: product.image_url, alt: 'Gift cover', width: 960 };
  const thumbnail = { url: '/assets/store/gift-1-thumb.webp', width: 480 };
  const snapshot = thumb => sanitizeCatalog({ products: [{ ...product, cover_image: { ...cover, thumbnail: thumb } }], capabilities }).products[0].cover_image;
  assert.deepEqual(snapshot({ ...thumbnail, private_path: 'excluded' }), { ...cover, thumbnail });
  assert.deepEqual(snapshot({ ...thumbnail, width: 961 }), cover);
  assert.deepEqual(snapshot({ ...thumbnail, url: 'https://other.example/test.webp' }), cover);
});

test('the known catalogue PNG can load a small public WebP without changing the published URL', () => {
  const original = 'https://catalogue.supabase.co/storage/v1/object/public/foreverlink-catalog/products/gift/823ba014-81c5-44d5-8cd0-d6a3eb633683.png';
  assert.deepEqual(coverSources(original, null, '88px'), {
    src: '/assets/store/legacy-covers/hold-me-close-480.webp',
    srcSet: '/assets/store/legacy-covers/hold-me-close-480.webp 478w, /assets/store/legacy-covers/hold-me-close-960.webp 956w',
    sizes: '88px',
  });
});

test('new artwork uses its own thumbnail and unknown legacy artwork keeps its URL', () => {
  const src = 'https://catalogue.supabase.co/new-cover.webp';
  const thumbnail = { url: 'https://catalogue.supabase.co/new-cover-thumb.webp', width: 480 };
  assert.deepEqual(coverSources(src, { id: 'new', url: src, alt: 'New cover', width: 960, thumbnail }, '50vw'), {
    src: thumbnail.url, srcSet: `${thumbnail.url} 480w, ${src} 960w`, sizes: '50vw',
  });
  assert.deepEqual(coverSources('/different-cover.png', null, '50vw'), { src: '/different-cover.png' });
});
