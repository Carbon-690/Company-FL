import { expect, test } from '@playwright/test';
import { featured, openReviews } from './helpers/featured-reviews';

test('desktop reviews travel edge to edge and one scroll reveals a counter-moving row', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The marquee requires a desktop pointer.');
  await page.setViewportSize({ width: 1440, height: 900 });
  const section = await openReviews(page);
  const upper = section.locator('[data-review-row="0"]');
  const lower = section.locator('[data-review-row="1"]');
  const reveal = section.locator('[data-reviews-revealed]');
  const title = section.getByRole('heading', { name: 'Some words stay with us.' });
  const store = page.locator('#store');
  await expect(title).toBeInViewport();
  expect(await section.evaluate(el => {
    const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    return follows(document.getElementById('discover')!, el) && follows(el, document.getElementById('store')!);
  })).toBe(true);
  await expect(upper.getByRole('article')).toHaveCount(4);
  await expect(lower.getByRole('article')).toHaveCount(0);
  await expect(section.getByRole('button', { name: 'Next review' })).toBeHidden();
  const first = upper.getByRole('article').first();
  await expect(first.getByRole('link', { name: /Melody Secret/ })).toHaveAttribute('href', '/gifts/melody-secret');
  const topNote = upper.getByRole('article').nth(1);
  const topX = (await topNote.boundingBox())!.x;
  const scroll = await page.evaluate(() => scrollY);
  await expect.poll(async () => (await topNote.boundingBox())!.x).toBeLessThan(topX - 8);
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  expect(await upper.evaluate(element => {
    const { left, right } = element.getBoundingClientRect();
    return [left, right];
  })).toEqual([0, 1440]);

  await page.mouse.move(30, 140);
  const storeStart = await store.evaluate(element => element.getBoundingClientRect().top + scrollY);
  await page.mouse.wheel(0, 80);
  await expect(reveal).toHaveAttribute('data-reviews-revealed', 'true');
  await expect(reveal).toHaveCSS('opacity', '1');
  await expect(lower.getByRole('article')).toHaveCount(4);
  expect((await lower.boundingBox())!.y).toBeGreaterThan((await upper.boundingBox())!.y);
  const bottomNote = lower.getByRole('article').nth(1);
  const bottomX = (await bottomNote.boundingBox())!.x;
  await expect.poll(async () => (await bottomNote.boundingBox())!.x).toBeGreaterThan(bottomX + 8);
  expect(await store.evaluate(element => element.getBoundingClientRect().top + scrollY)).toBeCloseTo(storeStart, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);

  // The following wheel input moves on to the storefront entrance.
  const storeY = (await store.boundingBox())!.y;
  await page.mouse.wheel(0, 460);
  await expect.poll(async () => (await store.boundingBox())!.y).toBeLessThan(storeY - 350);
  await expect(store).toBeInViewport();
  await page.mouse.wheel(0, -540);
  await expect(reveal).toHaveAttribute('data-reviews-revealed', 'false');
  await expect(reveal).toBeHidden();
  await expect(title).toBeInViewport();
});

test('the desktop scroll cue reveals readable keyboard focus and continues to the store', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The marquee requires a desktop pointer.');
  const section = await openReviews(page);
  const down = section.getByRole('button', { name: 'Scroll down' });
  const lower = section.locator('[data-review-row="1"]');
  await down.press('Enter');
  const first = lower.getByRole('article').first();
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport({ ratio: .98 });
  await page.keyboard.press('Tab');
  await expect(first.getByRole('link', { name: 'Melody Secret' })).toBeFocused();
  await section.getByRole('button', { name: 'Browse gifts' }).press('Enter');
  const title = section.getByRole('heading');
  await expect(title).not.toBeInViewport();
  await expect(page.locator('#store-heading')).toBeInViewport();
  await expect(page.locator('#store-heading')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Search gifts' })).toBeFocused();
});

test('both rows and their controls fit on a short desktop with multiline reviews', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The marquee requires a desktop pointer.');
  await page.setViewportSize({ width: 1024, height: 620 });
  const section = await openReviews(page, () => featured.map((review, index) => ({
    ...review, body: index < 4
      ? 'I added our song and a handful of photos. Hearing the first few notes was her favourite part of the surprise.'
      : 'The photos look lovely together. I liked being able to add a note alongside each memory and then send the whole thing in one link.',
  })));
  await expect(section.getByRole('button', { name: 'Scroll down' })).toBeInViewport({ ratio: 1 });
  await page.mouse.wheel(0, 65);
  await expect(section.getByRole('button', { name: 'Browse gifts' })).toBeInViewport({ ratio: 1 });
  await expect(section.getByRole('button', { name: 'Pause reviews' })).toBeInViewport({ ratio: 1 });
  const lower = section.locator('[data-review-row="1"]');
  await expect(lower.getByRole('article').nth(1).getByRole('link')).toBeInViewport({ ratio: 1 });
});

test('reduced motion keeps the notes in reading order and Scroll down jumps to the next row', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const section = await openReviews(page);
  const notes = section.getByRole('article');
  await expect(notes).toHaveCount(featured.length);
  await section.getByRole('button', { name: 'Scroll down' }).press('Enter');
  await expect(notes.nth(3)).toBeInViewport();
  await expect(notes.nth(3)).toBeFocused();
  await expect(notes.nth(3)).toContainText(featured[3].attribution);
  await expect(section).not.toHaveAttribute('data-scroll-notes');
});

test('three notes need no scroll cue or extra scroll distance', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const section = await openReviews(page, () => featured.slice(0, 3));
  await expect(section.getByRole('article')).toHaveCount(3);
  await expect(section.getByRole('button', { name: 'Scroll down' })).toHaveCount(0);
  await expect(section).not.toHaveAttribute('data-scroll-notes');
});

test('portrait postcards wrap in both directions and pair each review with its gift', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const section = await openReviews(page);
  const card = section.locator('[data-review-card]:visible');
  await expect(section.getByRole('heading', { name: 'Your side of the story.' })).toBeInViewport();
  await expect(card).toHaveCount(1);
  await expect(section.getByText(/^Review \d+ of \d+$/)).toHaveCount(0);
  await expect(card.locator('[data-avatar="11"]')).toBeVisible();
  await expect(card.getByRole('blockquote')).toContainText(featured[0].body);
  await expect(card.getByLabel(/4 out of 5/)).toBeVisible();
  await expect(card.getByRole('link', { name: /Melody Secret/ })).toHaveAttribute('href', '/gifts/melody-secret');
  const stamp = card.locator('[data-gift-drawing]');
  await expect(stamp).toHaveAttribute('data-gift-drawing', 'melody-secret');
  await expect(stamp).toBeVisible();
  await section.getByRole('button', { name: 'Previous review' }).click();
  await expect(card).toContainText(featured[7].attribution);
  await expect(card.locator('[data-avatar="18"]')).toBeVisible();
  await expect(card.getByRole('link', { name: /Valentine Edition/ })).toHaveAttribute('href', '/gifts/valentine-edition');
  await expect(stamp).toHaveAttribute('data-gift-drawing', 'valentine-edition');
  await section.getByRole('button', { name: 'Next review' }).click();
  await expect(stamp).toHaveAttribute('data-gift-drawing', 'melody-secret');
  await expect(card.getByRole('blockquote')).toContainText(featured[0].body);
});

test('Back from a gift restores the selected postcard or position in the row', async ({ page, isMobile }) => {
  const section = await openReviews(page);
  const cards = section.locator('[data-review-card]');
  let gift;
  if (isMobile) {
    await section.getByRole('button', { name: 'Next review' }).click();
    gift = cards.first().getByRole('link', { name: /Valentine Edition/ });
  } else {
    await section.getByRole('button', { name: 'Scroll down' }).press('Enter');
    gift = section.locator('[data-review-row="1"]').getByRole('article').nth(1).getByRole('link', { name: /Valentine Edition/ });
  }
  if (isMobile) await gift.tap();
  else await gift.press('Enter');
  await expect(page).toHaveURL(/\/gifts\/valentine-edition$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/#reviews$/);
  if (isMobile) await expect(cards.getByRole('blockquote')).toContainText(featured[1].body);
  else await expect(section.locator('[data-reviews-revealed]')).toHaveAttribute('data-reviews-revealed', 'true');
  await expect(gift).toBeInViewport();
});

test('using the arrows on a short screen reveals the next quote below the fixed header', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const section = await openReviews(page, () => featured.map(review => ({
    ...review, body: review.body + ' I wanted to send a surprise and this was the perfect choice for us.',
  })));
  const next = section.getByRole('button', { name: 'Next review' });
  await next.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await next.click();
  const quote = section.getByRole('blockquote');
  await expect(quote).toContainText(featured[1].body);
  await expect.poll(() => quote.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThan(60);
  await expect(next).toBeInViewport();
});

test('long reviews can be opened in full and collapsed in either layout', async ({ page }) => {
  const body = 'I wanted to share our story. '.repeat(12) + 'The last memory was my favourite.';
  const section = await openReviews(page, () => [{ ...featured[0], body }]);
  const quote = section.getByRole('blockquote');
  await expect(quote).not.toContainText('last memory');
  await section.getByRole('button', { name: 'Read more' }).click();
  await expect(quote).toHaveText(`“${body}”`);
  await section.getByRole('button', { name: 'Show less' }).click();
  await expect(quote).not.toContainText('last memory');
});

test('tapping the postcard advances once and wraps without intercepting Read more', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Uses touch input.');
  const body = 'A favourite memory. '.repeat(14);
  const section = await openReviews(page, () => [featured[0], { ...featured[1], body }]);
  const card = section.locator('[data-postcard]');
  const quote = card.getByRole('blockquote');
  await quote.tap();
  await card.getByRole('button', { name: 'Read more' }).tap();
  await expect(quote).toHaveText(`“${body}”`);
  await card.getByRole('button', { name: 'Show less' }).tap();
  await expect(quote).toContainText('A favourite memory');
  await card.tap({ position: { x: 20, y: 20 } });
  await expect(quote).toContainText(featured[0].body);
});

test('a swipe changes the postcard while vertical gestures keep scrolling the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Uses touch input.');
  const section = await openReviews(page);
  const postcard = section.locator('[data-postcard]');
  await postcard.scrollIntoViewIfNeeded();
  const box = (await postcard.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const session = await page.context().newCDPSession(page);
  const swipe = async (dx: number, dy: number) => {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 8, y: y + dy * i / 8 }] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const quote = postcard.getByRole('blockquote');
  await swipe(-120, 4);
  await expect(quote).toContainText(featured[1].body);
  await swipe(120, 4);
  await expect(quote).toContainText(featured[0].body);
  const before = await page.evaluate(() => window.scrollY);
  await swipe(5, -160);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 60);
  await expect(quote).toContainText(featured[0].body);
  await session.detach();
});

test('an empty featured response offers no invented reviews or controls', async ({ page }) => {
  const section = await openReviews(page, () => []);
  await expect(section.getByText('Words are on their way.')).toBeVisible();
  await expect(section.locator('[data-review-card]')).toHaveCount(0);
  await expect(section.getByRole('button')).toHaveCount(0);
});

test('retry restores a single custom gift review without a product link or extra controls', async ({ page }) => {
  let unavailable = true;
  const review = { ...featured[0], product_id: null, product_title: 'Custom order' };
  const section = await openReviews(page, () => unavailable ? null : [review]);
  const retry = section.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  unavailable = false;
  await retry.click();
  const card = section.locator('[data-review-card]:visible');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(featured[0].body);
  await expect(card.getByRole('link')).toHaveCount(0);
  await expect(section.getByRole('button')).toHaveCount(0);
});
