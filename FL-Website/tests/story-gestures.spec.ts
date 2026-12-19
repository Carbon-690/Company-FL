import { expect, test, type Page } from '@playwright/test';

async function fastSwipe(page: Page, direction: number) {
  const session = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize()!;
  const point = (step: number) => ({
    x: width * .35,
    y: height * (.5 + direction * (.36 - step * .12)),
  });
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
    for (let i = 1; i <= 6; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(i)] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}

async function openStory(page: Page) {
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const stage = page.locator('[data-story-stage]');
  const { first, stride } = await stage.evaluate(async element => {
    await document.fonts.ready;
    const track = element.parentElement!;
    const start = track.querySelector<HTMLElement>('[data-story-start]')!;
    if (start.offsetHeight) return { first: start.getBoundingClientRect().top + scrollY, stride: innerHeight };
    return {
      first: track.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(element).top),
      stride: (track.offsetHeight - element.clientHeight) / (track.querySelectorAll('[data-story-scene]').length - 1),
    };
  });
  expect(stride).toBeGreaterThan(0);
  async function expectScene(scene: number) {
    const target = first + (scene - 1) * stride;
    await expect.poll(() => page.evaluate(y => Math.abs(scrollY - y), target)).toBeLessThan(1);
    await expect(stage).toHaveAttribute('data-scene', String(scene));
    await expect(stage.getByRole('heading')).toBeInViewport();
  }
  return { first, stride, expectScene };
}

test('fast scrolling lands on the first scene and moves just one scene per gesture', async ({ page, isMobile }) => {
  const { first, stride, expectScene } = await openStory(page);
  await page.mouse.move(150, 200);
  for (const [direction, scene] of [[1, 1], [1, 2], [1, 3], [-1, 2], [1, 3], [1, 4]]) {
    if (isMobile) await fastSwipe(page, direction);
    else {
      for (const delta of [3800, 1900, 950, 480, 240, 120, 60, 30, 15, 8]) {
        await page.mouse.wheel(0, direction * delta);
        // Extend the final flick beyond the animation, into the normal scroll area.
        if (scene === 4) await page.waitForTimeout(55);
      }
    }
    await expectScene(scene);
    // Check the resting position too, so merely passing through a scene cannot pass.
    await page.waitForTimeout(300);
    expect(Math.abs(await page.evaluate(() => scrollY) - (first + (scene - 1) * stride))).toBeLessThan(1);
  }
  if (isMobile) await fastSwipe(page, 1);
  else await page.mouse.wheel(0, 280);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(first + 3 * stride + 100);
});

test('page keys move one scene and Space still activates a focused control', async ({ page }) => {
  const { expectScene } = await openStory(page);
  await page.keyboard.press('PageDown');
  await expectScene(1);
  await page.keyboard.press('Space');
  await expectScene(2);
  await page.keyboard.press('PageDown');
  await expectScene(3);
  await page.keyboard.press('Shift+Space');
  await expectScene(2);
  await page.getByRole('button', { name: 'Previous scene' }).press('Space');
  await expectScene(1);
  await page.keyboard.press('PageUp');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
