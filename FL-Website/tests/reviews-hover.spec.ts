import { expect, test } from '@playwright/test';

test('hover highlights one review without stopping the drift', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Hover is a mouse interaction.');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#reviews');
  const section = page.locator('[data-reviews]');
  const viewport = section.getByRole('group', { name: /Review cards/ });
  await viewport.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const card = viewport.locator('[data-review-card]:not([inert])').nth(2);
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(400);
  const track = viewport.locator('ol');
  const offset = () => track.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);
  const before = await offset();
  await page.waitForTimeout(600);
  expect(before - await offset()).toBeGreaterThan(5);
  const appearance = await viewport.evaluate(element => {
    const hovered = element.querySelector<HTMLElement>('[data-review-card]:hover');
    const other = Array.from(element.querySelectorAll<HTMLElement>('[data-review-card]:not([inert])')).find(card => card !== hovered);
    return hovered && other && {
      lift: new DOMMatrixReadOnly(getComputedStyle(hovered).transform).m42,
      hoveredFilter: getComputedStyle(hovered).filter,
      otherFilter: getComputedStyle(other).filter,
    };
  });
  expect(appearance).not.toBeNull();
  expect(appearance!.lift).toBeLessThan(-2);
  expect(appearance!.hoveredFilter).toBe('none');
  expect(appearance!.otherFilter).toContain('blur(');
});

test('keyboard focus and reduced motion still stop automatic drift', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#reviews');
  const viewport = page.getByRole('group', { name: /Review cards/ });
  await viewport.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const track = viewport.locator('ol');
  const offset = () => track.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41);
  await viewport.focus();
  const focused = await offset();
  await page.waitForTimeout(500);
  expect(await offset()).toBeCloseTo(focused, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await viewport.evaluate(element => (element as HTMLElement).blur());
  await page.waitForTimeout(200);
  const reduced = await offset();
  await page.waitForTimeout(500);
  expect(await offset()).toBeCloseTo(reduced, 0);
});
