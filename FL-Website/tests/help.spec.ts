import { expect, test } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';
import { questions, searchHelp } from '../app/data/help';
import { signInReturn } from '../app/auth/sign-in-return';

test('search places the most relevant help first', () => {
  const searches = {
    'paid but no gift': 'missing',
    'my order hasn’t arrived': 'missing',
    'paid order not delivered': 'missing',
    'I paid but my gift never arrived': 'missing',
    'my gift isn’t working': 'page-error',
    'gift link won’t open': 'page-error',
    'contact support': 'contact',
    'OTP not received': 'login',
    'payment failed': 'pending',
    'I want to request a refund': 'refund',
    'cannot login': 'login',
  };
  for (const [query, id] of Object.entries(searches)) expect(searchHelp(query)[0]?.id, query).toBe(id);
  expect(searchHelp('unrelated123')).toEqual([]);
});

test('sign-in only restores the two help forms without search parameters', () => {
  expect(signInReturn('/help?ref=example#issue')).toBe('/help#issue');
  expect(signInReturn('/help#contact')).toBe('/help#contact');
  expect(signInReturn('/help#unknown')).toBeNull();
  expect(signInReturn('https://example.com/help#contact')).toBeNull();
});

test('a missing gift search leads to an answer and human support without signing in', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.goto('/help');
  const search = page.getByRole('searchbox');
  await search.fill('paid but no gift');
  await search.press('Enter');
  const results = page.getByRole('region', { name: 'Search results' });
  await expect(results).toBeFocused();
  await expect(results).toContainText('receipt and gift link arrive separately');
  await results.getByRole('link', { name: 'Contact support' }).click();
  await expect(page).toHaveURL(/\/help#contact-support$/);
  const desk = page.locator('#contact-support');
  await expect(desk.getByRole('button', { name: 'Write to us' })).toBeInViewport();
  await expect(desk.getByRole('link', { name: /WhatsApp|@/ })).toHaveAttribute('href', /^(https:\/\/wa\.me\/|mailto:)/);
  await page.goBack();
  await expect(search).toHaveValue('paid but no gift');
  await expect(page.locator('#answer-missing')).toBeVisible();
});

test('no result recovery, topic switching and all answers work with the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setupBackendBoundary(page);
  await page.goto('/help');
  const search = page.getByRole('searchbox');
  await search.fill('unrelated123');
  await search.press('Enter');
  await page.getByRole('button', { name: 'Try another search' }).press('Enter');
  await expect(search).toBeFocused();
  await search.fill('refund');
  await search.press('Enter');
  await expect(page.locator('#question-refund')).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'Show all FAQs' }).press('Enter');
  await expect(page.locator('#help-results article')).toHaveCount(questions.length);
  await expect(search).toHaveValue('');
  const topic = page.getByRole('button', { name: /^Technical/ });
  await topic.press('Space');
  await expect(topic).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#question-refund')).toHaveCount(0);
  const first = page.locator('#question-page-error');
  await first.press('Enter');
  await expect(page.locator('#answer-page-error')).toBeVisible();
  await page.locator('#question-report').press('Enter');
  await expect(page.locator('#answer-page-error')).toBeHidden();
  await expect(page.locator('#answer-report')).toBeVisible();
});

test('tracking explains guest recovery and restores the trigger on Escape and Back', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.goto('/help');
  const track = page.getByRole('button', { name: 'Track my order', exact: true });
  await track.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('browser you used at checkout');
  await expect(dialog.getByRole('link', { name: 'Open my orders' })).toHaveAttribute('href', '/account#orders');
  await page.keyboard.press('Escape');
  await expect(track).toBeFocused();
  await track.press('Enter');
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(track).toBeFocused();
  await track.press('Enter');
  await dialog.getByRole('link', { name: 'Contact support' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Write to us' })).toBeInViewport();
});
