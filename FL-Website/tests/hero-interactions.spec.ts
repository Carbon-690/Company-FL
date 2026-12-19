import { expect, test, type Page } from '@playwright/test';

const noteText = "You don't need a special day to make someone feel special. Maybe today is a good day to surprise them.";
// Chromium can round a fully visible, rotated note's intersection ratio just below 1.
const fullyVisible = { ratio: 0.9999 };

test('the pen travels from the underline to the heart, then yields to the note', async ({ page, isMobile }) => {
  await page.goto('/');
  const hero = page.locator('[data-aura-section="hero"]');
  const pen = hero.locator(':scope > svg path').first();
  const trigger = hero.locator('summary');
  const note = hero.getByRole('complementary', { name: 'A note for you' });
  await expect(pen).toHaveAttribute('d', /^M.+C/);
  await expect(trigger).toHaveText(/Open note/);
  if (isMobile) await trigger.tap();
  else await trigger.press('Enter');
  await expect(note).toBeInViewport(fullyVisible);
  await expect(note.locator('p')).toHaveText(noteText, { useInnerText: true });
  expect(await pen.evaluate(el => el.getAnimations().length)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await note.getByRole('button', { name: 'Dismiss note' }).click();
  await expect(trigger).toBeFocused();
  await expect(note).toBeHidden();
  await trigger.click();
  await hero.getByRole('heading').click();
  await expect(note).toBeHidden();
});

test('the mobile thread waits for a visible page and survives a startup resize', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile opening animation');
  // Simulate a link opened in a background tab, then the browser bars settling.
  await page.addInitScript(() => Object.defineProperty(document, 'hidden', { configurable: true, value: true }));
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const hero = page.locator('[data-aura-section="hero"]');
  const pen = hero.locator(':scope > svg path').first();
  await expect(pen).not.toHaveAttribute('d', /.+/);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(pen).toHaveAttribute('d', /^M.+C/);
  const path = await pen.getAttribute('d');
  await page.setViewportSize({ width: 390, height: 784 });
  await expect(pen).not.toHaveAttribute('d', path!);
  await expect.poll(() => pen.evaluate(line => {
    const remaining = parseFloat(getComputedStyle(line).strokeDashoffset);
    return line.getAnimations()[0]?.playState === 'running' && remaining > 0 && remaining < 90
      && getComputedStyle(line.parentElement!).opacity === '1';
  }), { intervals: [100] }).toBe(true);
  await hero.locator('summary').tap();
  await expect(hero.getByRole('complementary', { name: 'A note for you' })).toBeInViewport(fullyVisible);
  expect(await pen.evaluate(line => line.getAnimations().length)).toBe(0);
});

test('a short screen reveals the entire note and only restores automatic scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const art = page.locator('[data-hero-art]');
  const trigger = art.locator('summary');
  await trigger.click();
  await expect(art.locator('aside')).toBeInViewport(fullyVisible);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await trigger.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await trigger.click();
  await expect(art.locator('aside')).toBeInViewport(fullyVisible);
  await page.evaluate(() => window.scrollTo({ top: 48, behavior: 'instant' }));
  await page.keyboard.press('Escape');
  await expect(art.locator('aside')).toBeHidden();
  expect(await page.evaluate(() => window.scrollY)).toBe(48);
});

test('hero retains its original artwork movement and dissolve while scrolling', async ({ page, isMobile }) => {
  test.skip(isMobile, 'This animation is a desktop enhancement.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-motion', 'cinematic');
  const art = page.locator('[data-hero-art]');
  const hero = page.locator('[data-hero-layer]');
  const initialTransform = await art.evaluate(el => getComputedStyle(el).transform);
  await expect(hero).toHaveCSS('opacity', '1');
  await page.evaluate(() => { document.documentElement.style.scrollSnapType = 'none'; window.scrollTo(0, innerHeight * .5); });
  await expect(art).not.toHaveCSS('transform', initialTransform);
  await expect.poll(() => hero.evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
});

test('the mobile portrait and first scene follow the swipe in both directions', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Desktop uses the pinned hero.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const portrait = page.locator('[data-hero-art] img');
  const thread = page.locator('[data-intro-track] > div > svg');
  const first = page.locator('#chapter-feeling');
  const distance = await page.locator('[data-story-stage]').evaluate(async stage => {
    await document.fonts.ready;
    return stage.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top);
  });
  const move = (progress: number) => page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), distance * progress);
  const opacity = () => portrait.evaluate(img => Number(getComputedStyle(img).opacity));
  await expect(portrait).toHaveCSS('opacity', '1');
  await move(.5);
  await expect(thread.locator('path')).toHaveCSS('opacity', '1');
  await expect(first.getByRole('heading')).toBeInViewport();
  await expect.poll(opacity).toBeLessThan(1);
  const halfway = await opacity();
  await move(.7);
  await expect.poll(opacity).toBeLessThan(halfway);
  await move(1);
  await expect(first.locator('figure').last()).toHaveCSS('opacity', '1');
  await expect(thread.locator('path')).toHaveCSS('opacity', '0');
  await move(.5);
  await expect.poll(opacity).toBeCloseTo(halfway);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(thread).toBeHidden();
  await expect(portrait).toHaveCSS('opacity', '1');
  await expect(first.locator('figure').first()).toHaveCSS('transform', 'none');
});

test('the first mobile scene stays readable if its entrance animation stalls on first scroll', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile scroll transition.');
  await page.setViewportSize({ width: 407, height: 904 });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const first = page.locator('#chapter-feeling');
  const parts = first.locator('header, figure');
  // Simulate a scroll timeline that never advances past the hero's first frame.
  const paused = await parts.evaluateAll(elements => {
    const animations = elements.flatMap(element => element.getAnimations());
    animations.forEach(animation => animation.pause());
    return animations.length;
  });
  expect(paused).toBe(3);
  await page.locator('#discover').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await expect(first).toHaveAttribute('data-active', 'true');
  await expect(first.getByRole('heading')).toBeInViewport();
  for (const part of await parts.all()) {
    await expect(part).toHaveCSS('opacity', '1');
    await expect(part).toHaveCSS('transform', 'none');
  }
  for (const image of await first.getByRole('img').all()) {
    await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});

test('tapping How it works on mobile scrolls through the transition to scene one', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch navigation only.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-cinematic-ready', 'true');
  const stage = page.locator('[data-story-stage]');
  await page.evaluate(() => {
    window.addEventListener('scroll', () => performance.mark('story-scroll'), { passive: true });
  });
  await page.locator('[data-hero-copy]').getByRole('link', { name: 'How it works' }).tap();
  await expect.poll(() => stage.evaluate(el =>
    Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top))
  )).toBeLessThan(1);
  expect(await page.evaluate(() => performance.getEntriesByName('story-scroll').length)).toBeGreaterThan(1);
  await expect(stage).toHaveAttribute('data-scene', '1');
});

async function expectStaticHero(page: Page) {
  const hero = page.getByRole('region', { name: /make a moment last forever/i });
  await expect(hero.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(hero.locator('[data-hero-copy]')).toHaveCSS('opacity', '1');
  await expect(hero.getByRole('link', { name: 'Create a gift', exact: true })).toHaveAttribute('href', '/gifts');
  await expect(hero.getByRole('link', { name: 'How it works', exact: true })).toHaveAttribute('href', '/#discover');
  await expect(hero.locator('[data-hero-art] img')).toBeVisible();
}

test('hero motion is enhanced without hiding content when scripting or motion is disabled', async ({ browser, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expectStaticHero(page);
  expect(await page.locator('[data-hero-art]').evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const noScript = await context.newPage();
    await noScript.setViewportSize({ width: 1366, height: 768 });
    await noScript.goto('/');
    await expectStaticHero(noScript);
    await expect(noScript.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Gift Store' })).toBeVisible();
    await noScript.setViewportSize({ width: 390, height: 844 });
    await expectStaticHero(noScript);
    await noScript.locator('[data-hero-art] summary').click();
    await expect(noScript.locator('[data-hero-art] aside p')).toHaveText(noteText, { useInnerText: true });
    expect(await noScript.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally {
    await context.close();
  }
});

test('How it works can reopen the story after scrolling back to the hero', async ({ page, isMobile }) => {
  await page.goto('/');
  const discover = page.locator('[data-hero-copy]').getByRole('link', { name: 'How it works' });
  await page.locator('[data-hero-art] summary').click();
  await expect(page.locator('[data-hero-art] aside')).toBeVisible();
  for (let visit = 0; visit < 2; visit++) {
    if (visit) await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await discover.click();
    await expect(page.locator('[data-hero-art] details')).not.toHaveAttribute('open');
    await expect(page).toHaveURL(/\/#discover$/);
    if (isMobile) await expect(page.locator('[data-hero-copy]')).not.toBeInViewport();
    else await expect(page.locator('[data-hero-layer]')).toHaveCSS('opacity', '0');
    await expect(page.locator('[data-story-scene] h2').first()).toBeInViewport();
  }
});

test('primary CTA responds to a hover without changing its destination', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'Hover feedback applies to hover-capable devices');
  await page.goto('/');
  const primary = page.locator('[data-hero-copy]').getByRole('link', { name: 'Create a gift', exact: true });
  await primary.hover();
  await expect.poll(() => primary.evaluate(el => getComputedStyle(el).transform)).not.toBe('none');
  await expect(primary).toHaveAttribute('href', '/gifts');
});
