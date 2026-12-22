import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonicalUrl, organizationWebsiteData, productStructuredData, seoMeta } from '../app/lib/seo.ts';
import type { BackendProduct } from '../app/lib/backend.ts';

const product: BackendProduct = {
  id: 'public-test-product', title: 'A Personal Memory', slug: 'a-personal-memory',
  kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: 'memory',
  sub_description: 'A thoughtful interactive gift made from your words and shared memories.',
  image_url: 'https://foreverlink.online/assets/store/gift-1.webp',
};

test('canonical URLs strip tracking, fragments and slashes without inheriting a preview host', () => {
  for (const path of ['/gifts/?utm_source=example#store', 'https://preview.example/gifts/?sort=price']) {
    assert.equal(canonicalUrl(path), 'https://foreverlink.online/gifts');
  }
  assert.equal(canonicalUrl('/?utm_campaign=example'), 'https://foreverlink.online/');
});

test('product offers use actual minor-unit prices, including free gifts, without invented claims', () => {
  const paid = productStructuredData(product)[0];
  assert.deepEqual(paid.offers, { '@type': 'Offer', url: 'https://foreverlink.online/gifts/a-personal-memory', priceCurrency: 'INR', price: '69.00' });
  assert.equal(paid.aggregateRating, undefined);
  assert.equal(paid.review, undefined);
  const free = productStructuredData({ ...product, kind: 'free', price_minor: 0 })[0];
  assert.equal((free.offers as { price: string }).price, '0.00');
  for (const invalid of [{ price_minor: null }, { price_minor: -1 }, { currency: null }, { price_minor: 12.5 }, { published: false }]) {
    assert.equal(productStructuredData({ ...product, ...invalid })[0].offers, undefined);
  }
});

test('the default share card and organization mark leave product artwork intact', () => {
  const page = { title: 'Forever Link', description: 'Digital gifts', path: '/' };
  const tags = seoMeta(page);
  assert.equal(organizationWebsiteData()[0].logo, 'https://foreverlink.online/android-chrome-512x512.png');
  assert.ok(tags.some(tag => 'property' in tag && tag.property === 'og:image' && tag.content === 'https://foreverlink.online/images/forever-link-share.jpg'));
  assert.ok(tags.some(tag => 'property' in tag && tag.property === 'og:image:width' && tag.content === '1200'));
  const detail = seoMeta({ ...page, path: '/gifts/' + product.slug, image: product.image_url!, imageAlt: product.title });
  assert.ok(detail.some(tag => 'property' in tag && tag.property === 'og:image' && tag.content === product.image_url));
  assert.ok(!detail.some(tag => 'property' in tag && tag.property === 'og:image:width'));
});

test('private metadata emits no public canonical or structured data', () => {
  const tags = seoMeta({ title: 'Private | Forever Link', description: 'Your private account.', path: '/account?order=private', noindex: true, structuredData: productStructuredData(product) });
  assert.ok(tags.some(tag => 'name' in tag && tag.name === 'robots' && /noindex/.test(tag.content || '')));
  assert.ok(!tags.some(tag => 'rel' in tag && tag.rel === 'canonical'));
  assert.ok(!tags.some(tag => 'script:ld+json' in tag));
});
