import { expect, test } from '@playwright/test';

test('touch scrolling morphs the store into place behind the depth tiles, then releases normally', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'This checks the lightweight touch transition.');
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await expect(page.locator('#store article').first()).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  const transition = page.locator('[data-spatial-transition]');
  const geometry = await transition.evaluate(el => ({
    top: el.getBoundingClientRect().top + scrollY,
    height: (el as HTMLElement).offsetHeight,
    viewport: innerHeight,
  }));
  const move = async (fraction: number) => {
    const target = geometry.top - geometry.viewport + fraction * geometry.height;
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), target);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(target, 0);
  };
  const appearance = () => transition.locator('[data-spatial-item]').evaluateAll(items => items.map(el => {
    const style = getComputedStyle(el);
    return { z: new DOMMatrixReadOnly(style.transform).m43, opacity: Number(style.opacity) };
  }));

  await move(.5);
  await expect.poll(async () => (await appearance()).some(item => item.opacity > .3 && Math.abs(item.z) > 1)).toBe(true);
  const approaching = await appearance();
  const store = page.locator('#store');
  const arrival = page.locator('[data-spatial-arrival]');
  expect(await arrival.evaluate(el => Number(getComputedStyle(el).opacity))).toBe(0);
  await move(.62);
  await expect.poll(() => arrival.evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0);
  await expect(page.locator('#store-heading')).toBeInViewport();
  const faded = await arrival.evaluate(el => Number(getComputedStyle(el).opacity));
  expect(faded).toBeGreaterThan(0);
  expect(faded).toBeLessThan(.8);
  const approachingWidth = await store.evaluate(el => el.getBoundingClientRect().width);
  expect(approachingWidth).toBeLessThan(page.viewportSize()!.width * .9);
  await move(.7);
  await expect.poll(appearance).not.toEqual(approaching);
  expect(await arrival.evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(faded);
  expect(await store.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(approachingWidth);
  await move(.5);
  await expect.poll(appearance).toEqual(approaching);
  await expect(arrival).toHaveCSS('opacity', '0');

  const storeTop = await page.locator('[data-spatial-sequence]').evaluate(el =>
    Math.ceil(el.getBoundingClientRect().top + scrollY + (el.querySelector('[data-spatial-spacer]') as HTMLElement).offsetHeight));
  await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), storeTop);
  await expect(page.locator('#store-heading')).toBeInViewport();
  await expect(arrival).toHaveCSS('opacity', '1');
  expect(await arrival.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).isIdentity)).toBe(true);
  await expect(arrival).toHaveCSS('filter', 'none');
  await page.evaluate(() => scrollBy({ top: 100, behavior: 'instant' }));
  await expect.poll(() => store.evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(-100, 0);
  await page.getByRole('searchbox', { name: 'Search gifts' }).fill('melody');
  await expect(page.locator('#store article')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('the real store approaches and clears focus during the zoom, then scrolls without a jump', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const transition = page.locator('[data-spatial-transition]');
  const store = page.locator('#store');
  const geometry = await transition.evaluate(el => ({
    top: el.getBoundingClientRect().top + scrollY,
    height: (el as HTMLElement).offsetHeight,
    viewport: innerHeight,
  }));
  const move = async (fraction: number) => {
    const target = geometry.top - geometry.viewport + fraction * geometry.height;
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), target);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(target, 0);
  };
  const appearance = () => store.evaluate(el => {
    const layer = el.closest('[data-spatial-arrival]') ?? el;
    const style = getComputedStyle(layer);
    const heading = el.querySelector('h2')!.getBoundingClientRect();
    return {
      blur: Number(style.filter.match(/blur\(([\d.]+)px\)/)?.[1] ?? 0),
      opacity: Number(style.opacity),
      width: el.getBoundingClientRect().width,
      headingTop: heading.top,
    };
  });

  // A sequential reveal leaves this real heading below the viewport here.
  await move(.62);
  await expect.poll(async () => (await appearance()).headingTop).toBeLessThan(geometry.viewport * .65);
  await expect.poll(async () => (await appearance()).opacity).toBeGreaterThan(.15);
  const approaching = await appearance();
  expect(approaching.headingTop).toBeGreaterThan(0);
  if (isMobile) expect(approaching.blur).toBe(0);
  else expect(approaching.blur).toBeGreaterThan(2);
  expect(approaching.opacity).toBeGreaterThan(.15);
  expect(approaching.width).toBeLessThan(page.viewportSize()!.width * .9);
  expect(await transition.locator('[data-spatial-item]').evaluateAll(items => items.some(el => Number(getComputedStyle(el).opacity) > .1))).toBe(true);

  await move(.85);
  if (!isMobile) await expect.poll(async () => (await appearance()).blur).toBeLessThan(approaching.blur);
  await expect.poll(async () => (await appearance()).width).toBeGreaterThan(approaching.width);
  await move(1);
  await expect.poll(async () => (await appearance()).blur).toBe(0);
  await expect.poll(async () => (await appearance()).opacity).toBe(1);
  expect((await appearance()).width).toBeCloseTo(page.viewportSize()!.width, 0);
  // The heading has its own approved dissolve/translate effect after arrival.
  // Measure the section to verify that document scrolling releases normally.
  const arrivedTop = await store.evaluate(el => el.getBoundingClientRect().top);
  await page.evaluate(() => window.scrollBy({ top: 100, behavior: 'instant' }));
  await expect.poll(() => store.evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(arrivedTop - 100, 0);
  await move(.62);
  await expect.poll(async () => (await appearance()).blur).toBeCloseTo(approaching.blur, 1);
  expect((await appearance()).width).toBeCloseTo(approaching.width, 0);
});

test('a decorative 3D transition moves with scrolling between reviews and the store', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The touch depth transition has its own scroll check.');
  await page.goto('/');
  const transition = page.locator('[data-spatial-transition]');
  await expect(transition).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const order = await transition.evaluate(el => ({
    afterReviews: Boolean(document.querySelector('[data-reviews]')!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    beforeStore: Boolean(el.compareDocumentPosition(document.querySelector('#store')!) & Node.DOCUMENT_POSITION_FOLLOWING),
  }));
  expect(order).toEqual({ afterReviews: true, beforeStore: true });
  const boxes = await transition.locator('[data-spatial-item]').count();
  expect(boxes).toBeGreaterThan(5);
  const geometry = await transition.evaluate(el => ({ top: el.getBoundingClientRect().top + scrollY, height: (el as HTMLElement).offsetHeight, viewport: innerHeight }));
  const move = async (fraction: number) => {
    const target = geometry.top - geometry.viewport + fraction * (geometry.height + geometry.viewport);
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), target);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(target, 0);
  };
  const appearance = () => transition.locator('[data-spatial-item]').evaluateAll(items => items.map(el => [getComputedStyle(el).transform, Number(getComputedStyle(el).opacity)]));
  await move(.4);
  await expect.poll(async () => (await appearance()).some(([, opacity]) => Number(opacity) > .3)).toBe(true);
  const first = await appearance();
  await move(.65);
  await expect.poll(appearance).not.toEqual(first);
  await move(.4);
  await expect.poll(appearance).toEqual(first);
  await page.locator('#store').scrollIntoViewIfNeeded();
  const search = page.getByRole('searchbox', { name: 'Search gifts' });
  await search.fill('melody');
  await expect(page.locator('#store').getByText('Melody Secret')).toBeVisible();
});

test('reduced motion removes the decorative transition and keeps the store reachable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-spatial-transition]')).toBeHidden();
  await page.locator('#store').scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { name: 'Gifts for every feeling.' })).toBeVisible();
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('transform', 'none');
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('filter', 'none');
});

test('switching to reduced motion during the zoom removes the extra scroll area', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  const transition = page.locator('[data-spatial-transition]');
  await transition.scrollIntoViewIfNeeded();
  await expect(transition).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(transition).toBeHidden();
  await page.locator('#store').scrollIntoViewIfNeeded();
  await expect(page.getByRole('searchbox', { name: 'Search gifts' })).toBeVisible();
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('transform', 'none');
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('filter', 'none');
});

test('a direct store link lands on clear content and survives returning from a gift', async ({ page, isMobile }) => {
  await page.goto('/#store');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  const arrival = page.locator('[data-spatial-arrival]');
  await expect(page.locator('[data-spatial-sequence]')).toHaveAttribute('data-spatial-motion', 'animated');
  await expect(arrival).toHaveCSS('opacity', '1');
  await expect(arrival).toHaveCSS('filter', isMobile ? 'none' : 'blur(0px)');
  await expect(page.locator('#store-heading')).toBeInViewport();
  const savedScroll = await page.evaluate(() => scrollY);
  await page.getByRole('link', { name: 'View Melody Secret' }).click();
  await expect(page).toHaveURL(/\/gifts\/melody-secret$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/#store$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(savedScroll, 0);
  // Browser Back restores the card's scroll position, which can be below
  // the heading on a small screen.
  await expect(page.getByRole('link', { name: 'View Melody Secret' })).toBeInViewport();
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('opacity', '1');
  await page.getByRole('searchbox', { name: 'Search gifts' }).fill('melody');
  await expect(page.locator('#store article')).toHaveCount(1);
});

test('resizing during the approach preserves the clear arrival and normal scroll release', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  await expect(page.locator('[data-spatial-sequence]')).toHaveAttribute('data-spatial-motion', 'animated');
  await page.locator('[data-spatial-transition]').evaluate(el => window.scrollTo({
    top: el.getBoundingClientRect().top + scrollY - innerHeight + (el as HTMLElement).offsetHeight * .62,
    behavior: 'instant',
  }));
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.width, height: viewport.height + 100 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const end = await page.locator('[data-spatial-transition]').evaluate(el => el.getBoundingClientRect().bottom + scrollY - innerHeight);
  await page.evaluate(top => window.scrollTo({ top: Math.ceil(top), behavior: 'instant' }), end);
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('filter', isMobile ? 'none' : 'blur(0px)');
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('opacity', '1');
  await expect(page.locator('#store-heading')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('without JavaScript the real store remains clear in normal document flow', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('http://127.0.0.1:5173/');
  await expect(page.locator('[data-spatial-transition]')).toBeHidden();
  await expect(page.locator('[data-spatial-arrival]')).toHaveCSS('transform', 'none');
  await page.locator('#store-heading').scrollIntoViewIfNeeded();
  await expect(page.locator('#store-heading')).toBeInViewport();
  await expect(page.locator('#store article')).toHaveCount(5);
  await page.close();
});

test('a shorter small viewport does not finish focus before the sticky store releases', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    const install = () => {
      if (!document.head) return false;
      const style = document.createElement('style');
      // Reproduce mobile browser chrome: the small viewport is shorter than
      // the layout viewport GSAP uses for its "bottom" positions.
      style.textContent = '[data-spatial-stage] { height: calc(100svh - 60px) !important; } [data-spatial-transition] { height: calc(var(--spatial-travel) + 100svh - 60px) !important; }';
      document.head.append(style);
      return true;
    };
    if (!install()) {
      const observer = new MutationObserver(() => { if (install()) observer.disconnect(); });
      observer.observe(document, { childList: true, subtree: true });
    }
  });
  await page.goto('/');
  await expect(page.locator('[data-cinematic-experience]')).toHaveAttribute('data-snap-ready', 'true');
  await expect(page.locator('[data-spatial-sequence]')).toHaveAttribute('data-spatial-motion', 'animated');
  await expect(page.getByText('Loading customer stories…')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const release = await page.locator('[data-spatial-sequence]').evaluate(el => {
    const pin = el.querySelector('[data-spatial-arrival]')!.parentElement!;
    return el.getBoundingClientRect().bottom + scrollY - pin.getBoundingClientRect().height;
  });
  await page.evaluate(top => window.scrollTo({ top: Math.ceil(top) - 30, behavior: 'instant' }), release);
  const arrival = page.locator('[data-spatial-arrival]');
  await expect.poll(() => arrival.evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(.9);
  expect(await arrival.evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
  await page.evaluate(top => window.scrollTo({ top: Math.ceil(top), behavior: 'instant' }), release);
  await expect(arrival).toHaveCSS('filter', isMobile ? 'none' : 'blur(0px)');
  const top = await page.locator('#store').evaluate(el => el.getBoundingClientRect().top);
  await page.evaluate(() => window.scrollBy({ top: 30, behavior: 'instant' }));
  await expect.poll(() => page.locator('#store').evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(top - 30, 0);
});
