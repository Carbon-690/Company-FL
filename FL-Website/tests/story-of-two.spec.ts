import { expect, test } from '@playwright/test';

test('the original four scenes combine thinking of her and picking a gift', async ({ page }) => {
  await page.goto('/?compare=1#discover');
  const story = page.getByRole('region', { name: 'How it works', exact: true });
  await expect(page.getByRole('group', { name: 'Compare designs' })).toHaveCount(0);
  await expect(page.getByText(/Open Love Letter|Red Thread|Experience the Gift/)).toHaveCount(0);
  const previous = story.getByRole('button', { name: 'Previous scene' });
  const next = story.getByRole('button', { name: 'Next scene' });
  const active = story.locator('[data-story-scene][data-active=true]');
  const hisImage = active.locator('figure').first().getByRole('img');
  const herImage = active.locator('figure').last().getByRole('img');
  await expect(story.getByText('How it works', { exact: true })).toHaveCount(0);
  await expect(previous).toBeDisabled();
  await expect(active.getByRole('heading')).toHaveText('He thinks of her.');
  await expect(hisImage).toHaveAttribute('src', '/assets/story/couple-story.webp');
  await expect(hisImage).toHaveAccessibleName(/thought of her/);
  await expect(herImage).toHaveAccessibleName(/reads a book/);

  await expect(active.locator('p')).toHaveText('It’s just another day, until he decides to surprise her with a digital gift.');
  await expect(story.locator('button[aria-pressed]')).toHaveCount(4);
  await expect(story.getByRole('button', { name: 'He chooses a gift.' })).toHaveCount(0);
  await next.click();
  await expect(active.getByRole('heading')).toHaveText('He makes it personal.');
  await expect(hisImage).toHaveAccessibleName(/writes a note/);
  await expect(story.getByRole('button', { name: 'He makes it personal.' })).toHaveAttribute('aria-pressed', 'true');
  await next.click();
  await expect(active.getByRole('heading')).toHaveText('The link comes to him.');
  await previous.click();
  await expect(active.getByRole('heading')).toHaveText('He makes it personal.');
  await story.getByRole('button', { name: 'He shares it. She smiles.' }).click();
  await expect(hisImage).toHaveAccessibleName(/sends her the gift link/);
  await expect(herImage).toHaveAccessibleName(/opens his gift/);
  await expect(next).toBeDisabled();
  await story.getByRole('link', { name: 'Create a gift' }).click();
  await expect(page).toHaveURL(/\/gifts$/);
});

test('touch scrolling advances from the thought to the note and back again', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Desktop uses the native chapter stops.');
  await page.goto('/#discover');
  const track = page.locator('[data-story-track]');
  await expect(track).toHaveAttribute('data-scroll', 'true');
  const stage = track.locator('[data-story-stage]');
  await expect.poll(() => stage.evaluate(el => Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top)))).toBeLessThan(1);
  const distance = await track.evaluate(el => (el.clientHeight - el.querySelector('[data-story-stage]')!.clientHeight) / 3);
  expect(distance).toBeGreaterThan(0);
  await page.evaluate(top => window.scrollBy({ top, behavior: 'instant' }), distance);
  await expect(stage.getByRole('heading')).toHaveText('He makes it personal.');
  await page.evaluate(top => window.scrollBy({ top, behavior: 'instant' }), -distance);
  await expect(stage.getByRole('heading')).toHaveText('He thinks of her.');
});

test('phone scenes use the available height and keep the controls within reach', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Portrait phone layout only.');
  await page.setViewportSize({ width: 412, height: 738 });
  await page.goto('/#discover');
  const stage = page.locator('[data-story-stage]');
  await page.evaluate(() => document.fonts.ready);
  const controls = stage.getByRole('group', { name: 'Story scenes' });
  for (const [width, height] of [[412, 738], [412, 820], [320, 568], [430, 932]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('[data-story-track]')).toHaveAttribute('data-scroll', 'true');
    await expect.poll(() => stage.evaluate(el =>
      Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top)),
    )).toBeLessThan(1);
    await expect(stage.getByRole('link', { name: 'Create a gift' })).toBeInViewport({ ratio: 1 });
    const initialTop = await controls.evaluate(el => el.getBoundingClientRect().top);
    for (const i of [1, 2, 3, 0]) {
      await controls.locator('button[aria-pressed]').nth(i).tap();
      await expect(stage).toHaveAttribute('data-scene', String(i + 1));
      const layout = await stage.evaluate(el => {
        const active = el.querySelector('[data-active=true]')!;
        const nav = el.querySelector('[role=group]')!.getBoundingClientRect();
        const link = el.querySelector('a')!.getBoundingClientRect();
        return {
          top: active.querySelector('header')!.getBoundingClientRect().top - el.getBoundingClientRect().top,
          bottom: innerHeight - link.bottom,
          drawingWidth: active.querySelector('figure')!.getBoundingClientRect().width,
          navTop: nav.top,
          gap: link.top - nav.bottom,
        };
      });
      expect(layout.top).toBeLessThan(height * .11);
      expect(layout.bottom).toBeGreaterThan(10);
      expect(layout.bottom).toBeLessThan(height * .11);
      expect(layout.drawingWidth).toBeGreaterThan(width * .4);
      expect(Math.abs(layout.navTop - initialTop)).toBeLessThan(2);
      expect(layout.gap).toBeGreaterThan(8);
    }
  }
});

test('the former gift choice link opens the first scene with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#chapter-discovery');
  const story = page.locator('#discover');
  await expect(story.getByRole('heading')).toHaveText('He thinks of her.');
  await expect(story.getByRole('heading')).toBeInViewport();
  await story.getByRole('button', { name: 'Next scene' }).press('Space');
  await expect(story.getByRole('heading')).toHaveText('He makes it personal.');
  await story.getByRole('button', { name: 'Previous scene' }).press('Enter');
  await expect(story.getByRole('heading')).toHaveText('He thinks of her.');
});
