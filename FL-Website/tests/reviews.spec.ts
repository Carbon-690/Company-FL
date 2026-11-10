import { expect, test } from '@playwright/test';

test('reviews sit between the story and store and manual navigation wraps both ways', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#reviews');
  const section = page.locator('[data-reviews]');
  await expect(section.getByRole('heading', { name: 'Some words stay with us.' })).toBeVisible();
  await expect(section.getByRole('heading')).toBeInViewport();
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator('[data-review-card]:not([aria-hidden="true"])')).toHaveCount(5);
  const order = await page.evaluate(() => {
    const story = document.getElementById('discover')!;
    const reviews = document.querySelector('[data-reviews]')!;
    const store = document.querySelector('#store')!;
    return { afterStory: !!(story.compareDocumentPosition(reviews) & Node.DOCUMENT_POSITION_FOLLOWING),
      beforeStore: !!(reviews.compareDocumentPosition(store) & Node.DOCUMENT_POSITION_FOLLOWING) };
  });
  expect(order).toEqual({ afterStory: true, beforeStore: true });
  await expect(section.locator('[data-review-position]')).toHaveText('01 / 08');
  await section.getByRole('button', { name: 'Previous review', exact: true }).click();
  await expect(section.locator('[data-review-position]')).toHaveText('08 / 08');
  await page.waitForTimeout(700);
  for (let index = 0; index < 17; index++) {
    await section.getByRole('button', { name: 'Next review', exact: true }).click();
    await page.waitForTimeout(650);
  }
  await expect(section.locator('[data-review-position]')).toHaveText('01 / 08');
  await expect(section.locator('img[alt*="customer"]')).toHaveCount(0);
});

test('reviews drift continuously left and pause for reading, visibility and playback choices', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const section = page.locator('[data-reviews]');
  const track = section.locator('ol');
  const x = () => track.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);
  await expect(section.locator('[data-review-position]')).toHaveText('01 / 08');
  await expect.poll(x).toBeLessThan(-1_000);
  const offscreen = await x();
  await page.clock.fastForward(12_000);
  expect(await x()).toBeCloseTo(offscreen, 0);
  await section.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(100);
  const before = await x();
  await page.clock.runFor(1_000);
  const first = await x();
  expect(before - first).toBeGreaterThan(12);
  expect(before - first).toBeLessThan(24);
  await page.clock.runFor(500);
  expect(first - await x()).toBeGreaterThan(5);
  const cards = section.getByRole('group', { name: /Review cards/ });
  await cards.hover();
  const hovered = await x();
  await page.clock.fastForward(20_000);
  expect(await x()).toBeCloseTo(hovered, 0);
  await page.mouse.move(0, 0);
  await cards.focus();
  const focused = await x();
  await page.clock.fastForward(20_000);
  expect(await x()).toBeCloseTo(focused, 0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    (document.activeElement as HTMLElement)?.blur();
  });
  const hidden = await x();
  await page.clock.fastForward(20_000);
  expect(await x()).toBeCloseTo(hidden, 0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await section.getByRole('button', { name: 'Pause automatic reviews' }).click();
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await page.mouse.move(0, 0);
  const paused = await x();
  await page.clock.fastForward(20_000);
  expect(await x()).toBeCloseTo(paused, 0);
  await section.getByRole('button', { name: 'Resume automatic reviews' }).click();
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await page.mouse.move(0, 0);
  await page.clock.runFor(500);
  expect(paused - await x()).toBeGreaterThan(5);
});

test('reduced motion keeps manual navigation and disables automatic movement', async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const section = page.locator('[data-reviews]');
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole('button', { name: /disabled for reduced motion/ })).toBeDisabled();
  await page.clock.fastForward(20_000);
  await expect(section.locator('[data-review-position]')).toHaveText('01 / 08');
  await section.getByRole('button', { name: 'Next review', exact: true }).click();
  await expect(section.locator('[data-review-position]')).toHaveText('02 / 08');
  expect(await section.locator('ol').evaluate(element => parseFloat(getComputedStyle(element).transitionDuration))).toBeLessThan(.001);
});

test('phone swipes move horizontally while vertical gestures keep the page native', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Finger gestures are covered in the native touch project.');
  await page.goto('/');
  const section = page.locator('[data-reviews]');
  await section.locator('[role="group"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  const box = (await section.locator('[role="group"]').boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const swipe = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }] });
      await page.waitForTimeout(20);
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const y = Math.min(500, Math.max(100, box.y + 140));
  await swipe({ x: 300, y }, { x: 80, y: y + 4 });
  await expect(section.locator('[data-review-position]')).toHaveText('02 / 08');
  await page.waitForTimeout(700);
  await swipe({ x: 80, y }, { x: 300, y: y + 4 });
  await expect(section.locator('[data-review-position]')).toHaveText('01 / 08');
  await page.waitForTimeout(700);
  const before = await page.evaluate(() => window.scrollY);
  await swipe({ x: 190, y: 500 }, { x: 195, y: 250 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 80);
  await expect(section.locator('[data-review-position]')).toHaveText('01 / 08');
  await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'none');
  await session.detach();
});

test('empty and low-count datasets stay honest and use a readable nonmoving layout', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-reviews]')).toBeAttached();
  const urls = await page.evaluate(() => performance.getEntriesByType('resource').map(item => item.name));
  const react = urls.find(url => /\/react\.js\?/.test(url))!;
  const dom = urls.find(url => /\/react-dom_client\.js\?/.test(url))!;
  const component = urls.find(url => /\/UserReviews\.tsx/.test(url))!;
  expect([react, dom, component].every(Boolean)).toBe(true);
  const mounted = await page.evaluateHandle(async ({ react, dom, component }) => {
    const [reactModule, domModule, { UserReviews }] = await Promise.all([import(react), import(dom), import(component)]);
    const createElement = reactModule.createElement ?? reactModule.default.createElement;
    const createRoot = domModule.createRoot ?? domModule.default.createRoot;
    const container = document.createElement('div');
    container.id = 'review-fixture';
    document.body.append(container);
    return { root: createRoot(container), createElement, UserReviews };
  }, { react, dom, component });
  const fixture = page.locator('#review-fixture');
  await mounted.evaluate(m => m.root.render(m.createElement(m.UserReviews, { reviews: [] })));
  await expect(fixture.getByText('Words are on their way.')).toBeVisible();
  await expect(fixture.locator('[data-review-position]')).toHaveCount(0);
  const record = { id: 'approved-test-record', body: 'A thoughtful experience, shared with permission.', attribution: 'Private customer', initials: 'PC', rating: 4.5 };
  await mounted.evaluate((m, record) => m.root.render(m.createElement(m.UserReviews, { reviews: [record] })), record);
  await expect(fixture.locator('[data-review-position]')).toHaveText('01 / 01');
  await expect(fixture.locator('[data-review-card]')).toHaveCount(1);
  await expect(fixture.getByRole('button', { name: 'Next review', exact: true })).toBeDisabled();
  await expect(fixture.getByLabel('4.5 out of 5 stars')).toBeVisible();
  await expect(fixture.getByRole('button', { name: /automatic reviews/ })).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const few = [0, 1, 2].map(index => ({ ...record, id: `approved-test-${index}`, attribution: `Private customer ${index + 1}` }));
  await mounted.evaluate((m, records) => m.root.render(m.createElement(m.UserReviews, { reviews: records })), few);
  await expect(fixture.locator('[data-review-position]')).toHaveText('01 / 03');
  await expect(fixture.locator('[data-review-card]')).toHaveCount(3);
  await expect(fixture.getByRole('button', { name: 'Next review', exact: true })).toBeDisabled();
  await mounted.evaluate(m => m.root.unmount());
  await mounted.dispose();
});
