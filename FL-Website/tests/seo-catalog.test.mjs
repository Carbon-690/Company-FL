import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeCatalog, sitemapPaths } from '../scripts/build-pages.mjs';
import { coverSources } from '../app/lib/cover-sources.ts';
import { giftFaqs } from '../app/data/gift-faqs.ts';
import { relatedGifts } from '../app/data/related-gifts.ts';
import { valentineGifts, valentinePath } from '../app/data/valentine-gifts.ts';
import { anniversaryGifts, anniversaryPath } from '../app/data/anniversary-gifts.ts';
import { longDistanceGifts, longDistancePath } from '../app/data/long-distance-gifts.ts';
import { birthdayPath, collectionLinks } from '../app/data/occasion-collections.ts';
import demos from '../app/data/store-demos.json' with { type: 'json' };

const capabilities = { payments_enabled: true, guest_checkout_enabled: true, free_claims_enabled: true, artifacts_enabled: true, private_service_secret: 'excluded' };
const product = { id: 'public-product', slug: 'thoughtful-gift', title: 'Thoughtful Gift', kind: 'paid', price_minor: 6900, currency: 'INR', published: true, template_key: 'public-template', image_url: '/assets/store/gift-1.webp' };

const products = Object.keys(demos).map(key => ({
  ...product, id: key, template_key: key, template_version: 2, slug: key === 'night-sky-love' ? 'constellation-love' : key,
}));

test('every current gift has three original questions and answers tied to its published edition', () => {
  const questions = new Set(), answers = new Set();
  for (const item of products) {
    const faqs = giftFaqs(item);
    assert.equal(faqs.length, 3, item.slug);
    for (const { question, answer } of faqs) {
      assert.match(question, /\S.+\?$/, item.slug);
      assert.ok(answer.trim(), item.slug);
      assert.ok(!questions.has(question) && !answers.has(answer), item.slug);
      questions.add(question);
      answers.add(answer);
    }
    for (const change of [{ published: false }, { template_version: 3 }, { template_key: 'other' }, { slug: 'other' }]) {
      assert.deepEqual(giftFaqs({ ...item, ...change }), [], item.slug);
    }
  }
  assert.deepEqual(giftFaqs({ ...product, template_version: 2, template_key: product.slug }), []);
});

test('every current gift suggests two distinct alternatives and is linked from another gift', () => {
  const incoming = new Set();
  for (const item of products) {
    const suggestions = relatedGifts(item, products);
    assert.equal(new Set(suggestions.map(({ gift }) => gift.slug)).size, 2, item.slug);
    for (const { gift, reason } of suggestions) {
      assert.notEqual(gift.slug, item.slug);
      assert.ok(reason.trim(), gift.slug);
      incoming.add(gift.slug);
    }
  }
  assert.deepEqual(incoming, new Set(products.map(item => item.slug)));
});

test('a missing product, different edition or reused slug cannot inherit a recommendation', () => {
  const book = { ...product, template_version: 2, slug: 'birthday-book', template_key: 'birthday-book' };
  const picnic = { ...book, id: 'picnic', slug: 'birthday-picnic', template_key: 'birthday-picnic' };
  assert.deepEqual(relatedGifts(book, [book]), []);
  assert.equal(relatedGifts(book, [book, picnic])[0].gift, picnic);
  for (const change of [{ published: false }, { template_version: 3 }, { template_key: 'other' }]) {
    assert.deepEqual(relatedGifts(book, [{ ...picnic, ...change }]), []);
    assert.deepEqual(relatedGifts({ ...book, ...change }, [picnic]), []);
  }
});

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

test('the birthday collection only joins the sitemap when a birthday gift is published', () => {
  const paths = ['/', '/occasions/birthday', '/gifts'];
  const birthday = { ...product, categories: ['birthday'] };
  const listed = products => sitemapPaths({ paths, catalog: sanitizeCatalog({ products, capabilities }) });
  assert.deepEqual(listed([{ ...birthday, published: false }]), ['/', '/gifts']);
  assert.deepEqual(listed([product]), ['/', '/gifts']);
  assert.deepEqual(listed([birthday]), paths);
});

test('Valentine’s Day selects only the published editions with matching guidance and omits an empty collection', () => {
  const paths = ['/', valentinePath, '/gifts'];
  const listed = products => sitemapPaths({ paths, catalog: sanitizeCatalog({ products, capabilities }) });
  const selection = valentineGifts([...products].reverse());
  assert.deepEqual(selection.map(choice => choice.slug), ['valentine-edition', 'melody-secret', 'the-rose-i-kept', 'warm-of-kiss']);
  const unrelated = { ...product, categories: ['love'] };
  assert.deepEqual(listed([unrelated]), ['/', '/gifts']);
  for (const { product: gift } of selection) {
    assert.deepEqual(listed([gift]), paths);
    for (const change of [{ published: false }, { template_version: 3 }, { template_key: 'other' }, { slug: 'other' }]) {
      const changed = { ...gift, ...change };
      assert.deepEqual(valentineGifts([changed]), []);
      assert.deepEqual(listed([changed, unrelated]), ['/', '/gifts']);
    }
  }
});

test('the anniversary comparison respects the Store category, curated order and published editions', () => {
  const tagged = products.map(item => ({ ...item, categories: ['anniversary'] })).reverse();
  const chosen = anniversaryGifts(tagged);
  assert.deepEqual(chosen.map(choice => choice.slug), ['a-year-together', 'all-our-sundays', 'miles-apart', 'promises-i-made']);
  const paths = ['/', anniversaryPath, valentinePath];
  const listed = products => sitemapPaths({ paths, catalog: sanitizeCatalog({ products, capabilities }) });
  const valentine = tagged.find(item => item.slug === 'valentine-edition');
  assert.deepEqual(listed([valentine]), ['/', valentinePath]);
  for (const { product: gift } of chosen) {
    assert.deepEqual(listed([gift]), ['/', anniversaryPath]);
    for (const change of [{ categories: ['love'] }, { published: false }, { template_version: 3 }, { template_key: 'other' }, { slug: 'other' }]) {
      const changed = { ...gift, ...change };
      assert.deepEqual(anniversaryGifts([changed]), []);
      assert.deepEqual(listed([changed]), ['/']);
    }
  }
});

test('long-distance gifts span categories and share Miles Apart with the anniversary comparison', () => {
  const choices = longDistanceGifts([...products].reverse());
  assert.deepEqual(choices.map(choice => choice.slug), ['miles-apart', 'missing-you-oclock', 'for-those-days', 'hold-me-close']);
  const apart = { ...choices[0].product, categories: ['love', 'anniversary'] };
  const items = [apart, ...choices.slice(1).map(choice => choice.product)];
  assert.deepEqual(collectionLinks(items, apart).map(link => link.path), [anniversaryPath, longDistancePath]);
  const paths = ['/', longDistancePath, '/gifts'];
  const listed = products => sitemapPaths({ paths, catalog: sanitizeCatalog({ products, capabilities }) });
  const other = { ...product, categories: ['love', 'care'] };
  for (const gift of items) {
    assert.deepEqual(listed([gift]), paths);
    for (const change of [{ published: false }, { template_version: 3 }, { template_key: 'other' }, { slug: 'other' }]) {
      const changed = { ...gift, ...change };
      assert.deepEqual(longDistanceGifts([changed, other]), []);
      assert.deepEqual(listed([changed, other]), ['/', '/gifts']);
    }
  }
});

test('collection links match real membership, even when categories overlap or listings change', () => {
  const album = { ...product, id: 'album', slug: 'all-our-sundays', template_key: 'all-our-sundays', template_version: 2, categories: ['anniversary'] };
  const rose = { ...album, id: 'rose', slug: 'the-rose-i-kept', template_key: 'the-rose-i-kept' };
  const birthday = { ...product, categories: ['birthday', 'love'] };
  const paths = (items, current) => collectionLinks(items, current).map(link => link.path);
  const items = [birthday, rose, album];
  assert.deepEqual(paths(items), [birthdayPath, valentinePath, anniversaryPath]);
  assert.deepEqual(paths(items, album), [anniversaryPath]);
  assert.deepEqual(paths(items, rose), [valentinePath]);
  assert.deepEqual(paths(items, birthday), [birthdayPath]);
  assert.deepEqual(paths([rose, album], birthday), []);
  assert.deepEqual(paths([{ ...album, categories: ['love'] }, { ...rose, template_version: 3 }, { ...birthday, published: false }]), []);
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
