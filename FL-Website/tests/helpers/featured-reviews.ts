import type { Page } from '@playwright/test';
import type { PublicReview } from '../../app/lib/community';
import { setupBackendBoundary } from './backend-fixtures';

export const featured: PublicReview[] = Array.from({ length: 8 }, (_, i) => ({
  avatar_id: 11 + i,
  id: `fixture-${i + 1}`, attribution: `Test reader ${i + 1}`, body: `Private review number ${i + 1}.`,
  product_id: i % 2 ? 'xxx1' : 'xxx2', product_title: i % 2 ? 'Valentine Edition' : 'Melody Secret',
  rating: i % 2 ? 5 : 4, created_at: '2026-05-01T00:00:00Z', is_featured: true,
}));

// Keep the actual homepage, shared catalogue and review request path under test.
export async function openReviews(page: Page, getReviews: () => PublicReview[] | null = () => featured) {
  await setupBackendBoundary(page);
  await page.route('**/functions/v1/foreverlink-api', route => {
    const request = route.request();
    if (request.method() !== 'POST' || request.postDataJSON().action !== 'reviews.featured') return route.fallback();
    const headers = { 'access-control-allow-origin': '*' };
    const reviews = getReviews();
    if (!reviews) {
      return route.fulfill({ status: 503, headers, json: { error: { message: 'Test outage' } } });
    }
    return route.fulfill({ headers, json: { data: { reviews } } });
  });
  await page.goto('/#reviews');
  return page.locator('[data-reviews]');
}
