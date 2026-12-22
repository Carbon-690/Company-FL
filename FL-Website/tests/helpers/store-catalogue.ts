import type { Page } from '@playwright/test';
import { gifts, giftSlug } from '../../app/data/gifts';

export async function mockStoreCatalogue(page: Page, { demos = true, items = gifts } = {}) {
  await page.route('**/functions/v1/foreverlink-api', async route => {
    if (route.request().method() !== 'POST' || route.request().postDataJSON().action !== 'catalog.list') return route.continue();
    await route.fulfill({ json: { data: {
      products: items.map(gift => ({
        id: gift.id, title: gift.title, slug: giftSlug(gift), published: true,
        kind: gift.price === 'Free' ? 'free' : 'paid', price_minor: gift.price === 'Free' ? 0 : 6900,
        currency: 'INR', template_key: giftSlug(gift), template_version: 2, tagline: gift.description, search_keywords: gift.search,
        demo_url: demos ? gift.preview : null,
        catalog_label: gift.catalogLabel,
        image_url: gift.image, categories: gift.categories,
        cover_image: { id: gift.id === 'xxx2' ? 'f1156c35-b380-46e0-8fb8-250d28c62a7c' : gift.id + '-cover', url: gift.image, alt: gift.title },
        feature_badges: gift.features.map(label => ({ label, icon: label })),
      })),
      capabilities: { payments_enabled: false, guest_checkout_enabled: false, free_claims_enabled: false, artifacts_enabled: false },
    } } });
  });
}
