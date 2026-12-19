import { expect, test } from '@playwright/test';
import { loadEnv } from 'vite';
import { getWhatsAppSupportUrl } from '../app/config/support';

const heading = 'A little clarity, before you begin.';

test('FAQ follows Final Invitation and precedes Footer, with the first answer open', async ({ page }) => {
  await page.goto('/');
  const faq = page.getByRole('region', { name: heading });
  await expect(faq).toBeVisible();
  const ending = page.locator('main > [data-invitation-boundary]:last-child');
  expect(await ending.locator('section').evaluateAll(sections => sections.map(section => section.id)))
    .toEqual(['final-invitation', 'custom-invitation', 'faq-help']);
  await expect(page.locator('main + footer')).toHaveCount(1);
  const questions = faq.getByRole('button', { expanded: true });
  await expect(questions).toHaveCount(1);
  await expect(questions).toHaveText('Do I need an account to create a gift?');
  await expect(faq.getByRole('button', { expanded: false })).toHaveCount(4);
  await expect(faq.getByText(/Not for a regular digital gift\./)).toBeVisible();
});

test('FAQ allows one answer at a time and closing the selected answer', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const faq = page.getByRole('region', { name: heading });
  const questions = faq.locator('button[aria-controls]');
  for (let index = 0; index < 5; index++) {
    const question = questions.nth(index);
    if (index === 0) await question.click();
    await question.click();
    await expect(question).toHaveAttribute('aria-expanded', 'true');
    await expect(faq.locator('button[aria-expanded="true"]')).toHaveCount(1);
    const panel = page.locator(`[id="${await question.getAttribute('aria-controls')}"]`);
    await expect(panel).toBeVisible();
    if (index === 4) await expect(panel).toContainText('For paid gifts, you can check the status using your order-tracking link.');
  }
  await questions.last().click();
  await expect(faq.locator('button[aria-expanded="true"]')).toHaveCount(0);
  await expect(faq.getByRole('region')).toHaveCount(0);
});

test('FAQ supports Enter, Space, Tab and visible keyboard focus with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const faq = page.getByRole('region', { name: heading });
  const first = faq.locator('button[aria-controls]').first();
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Space');
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  const second = faq.locator('button[aria-controls]').nth(1);
  await expect(second).toBeFocused();
  await expect(second).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  expect(await second.locator('[aria-hidden]').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
});

test('WhatsApp support uses the configured destination or stays disabled when unavailable', async ({ page }) => {
  await page.goto('/');
  const faq = page.getByRole('region', { name: heading });
  const number = loadEnv('development', process.cwd(), 'VITE_WHATSAPP_BUSINESS_NUMBER').VITE_WHATSAPP_BUSINESS_NUMBER;
  const url = getWhatsAppSupportUrl(number);
  if (url) {
    const link = faq.getByRole('link', { name: 'Chat on WhatsApp' });
    await expect(link).toHaveAttribute('href', url);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    return;
  }
  const support = faq.getByRole('button', { name: 'Chat on WhatsApp' });
  await expect(support).toBeDisabled();
  await expect(support).not.toHaveAttribute('href');
  await expect(faq.getByRole('link', { name: 'Chat on WhatsApp' })).toHaveCount(0);
  await expect(faq.getByRole('status')).toHaveCount(0);
  await expect(faq.getByText(/Connect ForeverLink/)).toHaveCount(0);
});

test('FAQ fits requested widths with support after the mobile accordion', async ({ page }) => {
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const faq = page.getByRole('region', { name: heading });
    await expect(faq).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await faq.locator('button[aria-controls]').last().click();
    const geometry = await faq.evaluate(el => {
      const heading = el.querySelector('h2')!.getBoundingClientRect();
      const support = el.querySelector('[data-faq-support]')!.getBoundingClientRect();
      const first = el.querySelector('button[aria-controls]')!.getBoundingClientRect();
      const lastQuestion = el.querySelectorAll('button[aria-controls]')[4];
      const lastItem = lastQuestion.closest('h3')!.parentElement!.getBoundingClientRect();
      const headingLineHeight = parseFloat(getComputedStyle(el.querySelector('h2')!).lineHeight);
      const bounds = Array.from(el.querySelectorAll('h2, p, button')).map(node => node.getBoundingClientRect());
      return {
        overflow: bounds.some(rect => rect.left < 0 || rect.right > window.innerWidth + 1),
        stacked: support.top >= lastItem.bottom,
        supportFollowsQuestions: Boolean(lastQuestion.compareDocumentPosition(el.querySelector('[data-faq-support]')!) & Node.DOCUMENT_POSITION_FOLLOWING),
        columns: first.left > heading.right,
        headingLines: Math.round(heading.height / headingLineHeight),
        touchTargets: Array.from(el.querySelectorAll('button[aria-controls]')).every(node => node.getBoundingClientRect().height >= 44),
      };
    });
    expect(geometry.overflow, `overflow at ${width}`).toBe(false);
    expect(geometry.touchTargets).toBe(true);
    expect(geometry.supportFollowsQuestions).toBe(true);
    expect(width <= 900 ? geometry.stacked : geometry.columns).toBe(true);
    if (width === 375 || width === 1440) expect(geometry.headingLines).toBe(2);
  }
});
