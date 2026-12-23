import assert from 'node:assert/strict';
import { test } from 'node:test';
import { giftSeo } from '../app/lib/gift-seo.ts';
import { canonicalUrl, organizationWebsiteData, productStructuredData, seoMeta } from '../app/lib/seo.ts';
import type { BackendProduct, Catalog } from '../app/lib/backend.ts';

const product: BackendProduct = {
  id: 'public-test-product', title: 'A Personal Memory', slug: 'a-personal-memory',
  kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: 'memory',
  sub_description: 'A thoughtful interactive gift made from your words and shared memories.',
  image_url: 'https://foreverlink.online/assets/store/gift-1.webp',
};

const live: Catalog['capabilities'] = {
  payments_enabled: true, payments_mode: 'live', free_claims_enabled: true, guest_checkout_enabled: true,
  artifacts_enabled: true, delivery_channels: { email: true, whatsapp: true },
};

test('canonical URLs strip tracking, fragments and slashes without inheriting a preview host', () => {
  for (const path of ['/gifts/?utm_source=example#store', 'https://preview.example/gifts/?sort=price']) {
    assert.equal(canonicalUrl(path), 'https://foreverlink.online/gifts');
  }
  assert.equal(canonicalUrl('/?utm_campaign=example'), 'https://foreverlink.online/');
});

test('gift search copy describes the experience while Product data keeps the visible catalogue story', () => {
  const wishes = { ...product, slug: 'make-some-wishes', template_key: 'make-some-wishes', template_version: 2, title: 'Make Some Wishes' };
  const search = giftSeo(wishes);
  assert.equal(search.title, 'Make Some Wishes – Interactive Birthday Gift | Forever Link');
  assert.match(search.description, /birthday cake.*photos.*letter/);
  assert.equal(productStructuredData(wishes)[0].description, wishes.sub_description);
  const sky = { ...wishes, slug: 'constellation-love', template_key: 'night-sky-love', title: 'Constellation Love' };
  assert.match(giftSeo(sky).description, /interactive night sky/);
  assert.match(giftSeo({ ...sky, title: 'Our Stars' }).title, /^Our Stars – /);
});

test('unknown gifts, reused slugs and other editions keep catalogue metadata', () => {
  const current = { ...product, slug: 'birthday-book', template_key: 'birthday-book', template_version: 2 };
  for (const item of [product, { ...current, slug: 'another-book' }, { ...current, template_key: 'memory' }, { ...current, template_version: 3 }]) {
    assert.deepEqual(giftSeo(item), {
      title: `${item.title} Personalized Digital Gift | Forever Link`,
      description: item.sub_description,
    });
  }
});

test('Free in a gift title follows both the current product kind and price', () => {
  const hug: BackendProduct = {
    ...product, title: 'Hold Me Close', slug: 'hold-me-close', template_key: 'hold-me-close', template_version: 2, kind: 'free', price_minor: 0,
  };
  assert.match(giftSeo(hug).title, /Free Virtual Hug/);
  for (const change of [{ kind: 'paid' as const }, { price_minor: 4900 }, { price_minor: null }]) {
    assert.doesNotMatch(giftSeo({ ...hug, ...change }).title, /Free/);
  }
});

test('product offers use actual minor-unit prices, including free gifts, without invented claims', () => {
  const paid = productStructuredData(product, live)[0];
  const url = 'https://foreverlink.online/gifts/a-personal-memory';
  assert.deepEqual(paid.offers, {
    '@type': 'Offer', '@id': url + '#offer', url, priceCurrency: 'INR', price: '69.00',
    seller: { '@type': 'Organization', '@id': organizationWebsiteData()[0]['@id'], name: 'Forever Link', url: 'https://foreverlink.online/' },
    availability: 'https://schema.org/OnlineOnly',
  });
  assert.equal(paid.aggregateRating, undefined);
  assert.equal(paid.review, undefined);
  const free = productStructuredData({ ...product, kind: 'free', price_minor: 0 }, live)[0];
  assert.equal((free.offers as { price: string }).price, '0.00');
  for (const invalid of [{ price_minor: null }, { price_minor: -1 }, { currency: null }, { price_minor: 12.5 },
    { published: false }, { price_minor: 0 }, { kind: 'free' as const }]) {
    assert.equal(productStructuredData({ ...product, ...invalid }, live)[0].offers, undefined);
  }
});

test('online availability requires working delivery and a live purchase or free claim', () => {
  const free: BackendProduct = { ...product, kind: 'free', price_minor: 0 };
  const availability = (item: BackendProduct, capabilities?: Catalog['capabilities']) =>
    (productStructuredData(item, capabilities)[0].offers as { availability?: string }).availability;
  for (const item of [free, product]) {
    assert.equal(availability(item), undefined);
    assert.equal(availability(item, { ...live, artifacts_enabled: false }), undefined);
    assert.equal(availability(item, { ...live, delivery_channels: undefined }), undefined);
    assert.equal(availability(item, { ...live, delivery_channels: { email: false, whatsapp: false } }), undefined);
  }
  const whatsappOnly = { ...live, delivery_channels: { email: false, whatsapp: true } };
  assert.equal(availability(free, whatsappOnly), undefined);
  assert.equal(availability(product, whatsappOnly), 'https://schema.org/OnlineOnly');
  assert.equal(availability(product, { ...live, payments_mode: 'test' }), undefined);
  assert.equal(availability(product, { ...live, payments_enabled: false }), undefined);
  assert.equal(availability(free, { ...live, payments_enabled: false }), 'https://schema.org/OnlineOnly');
  assert.equal(availability(free, { ...live, free_claims_enabled: false }), undefined);
});

test('product images use the full cover and omit unsupported identifiers and missing images', () => {
  const cover = {
    id: 'test', url: '/cover.webp', width: 960, alt: 'Cover', thumbnail: { url: '/cover-thumb.webp', width: 480 },
  };
  const [item] = productStructuredData({ ...product, cover_image: cover, image_url: '', hosting_months: 1 }, live);
  assert.deepEqual(item.image, ['https://foreverlink.online/cover.webp']);
  assert.deepEqual(item.additionalProperty, { '@type': 'PropertyValue', name: 'Hosting included', value: '1 month' });
  const [missing] = productStructuredData({ ...product, image_url: undefined, id: 'not a sku' }, live);
  assert.equal(missing.image, undefined);
  assert.equal(missing.sku, undefined);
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
