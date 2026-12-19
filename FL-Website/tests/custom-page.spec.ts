import { test, expect } from '@playwright/test';
import { setupBackendBoundary } from './helpers/backend-fixtures';

test('custom page explains the free request, quote and process before payment', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await setupBackendBoundary(page);
  await page.goto('/custom');
  await expect(page).toHaveTitle('Custom Personalized Digital Gifts | Forever Link');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Custom gift studio');
  const start = page.getByRole('button', { name: 'Start a custom order' }).first();
  if (isMobile) await start.scrollIntoViewIfNeeded();
  await expect(start).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Free to request')).toBeInViewport();
  await expect(page.getByText('Gifts from ₹199')).toBeInViewport();
  await page.getByRole('link', { name: 'See how it works' }).click();
  await expect(page).toHaveURL(/#custom-process$/);
  await expect(page.getByRole('heading', { name: 'Agree the details' })).toBeInViewport();
  const process = page.getByRole('region', { name: 'Working with a designer' });
  await expect(process).toContainText('scope, price, timing and revisions');
  await expect(process).toContainText('link or QR code');
  const question = page.getByText('How much does a custom gift cost?', { exact: true });
  await question.click();
  await expect(page.getByText(/Every idea is quoted individually/)).toBeVisible();
  await question.click();
  await expect(page.getByText(/Every idea is quoted individually/)).toBeHidden();
  await page.getByText('Can I cancel my custom order?', { exact: true }).click();
  await expect(page.getByText(/entitled to a 100% refund/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('the sample can be played, translated and explored without starting an order', async ({ page }) => {
  const { commands } = await setupBackendBoundary(page);
  await page.goto('/custom');
  const sample = page.getByRole('region', { name: 'Try a sample gift' });
  const thread = sample.getByRole('region', { name: 'Sample conversation' });
  const action = (name: string) => sample.getByRole('button', { name, exact: true });
  const options = sample.getByRole('button', { name: /Change story and language/ });
  await expect(thread).toContainText('Sample chat');
  await expect(thread).toContainText('Ticket no: FL-custom334');
  await expect(thread).toContainText('Username: @rudrp');
  await action('Play chat').click();
  await expect(action('Pause')).toBeInViewport();
  await options.click();
  const menu = page.getByRole('dialog', { name: 'Sample chat' });
  await expect(menu.getByRole('button', { name: 'Birthday' })).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: 'Hinglish' }).click();
  await menu.getByRole('button', { name: 'Done' }).click();
  await expect(options).toBeFocused();
  await expect(thread).toHaveAttribute('lang', 'hi-Latn');
  await expect(thread).toContainText('Mujhe ek custom gift banwana hai.');
  await expect(action('Play chat')).toBeVisible();

  await action('The idea').click();
  await action('The quote').click();
  await expect(thread).toContainText('Friday tak · 1 revision');
  await expect(thread).toContainText('₹899');
  await options.click();
  await menu.getByRole('button', { name: 'English' }).click();
  await page.keyboard.press('Escape');
  await expect(action('The quote')).toHaveAttribute('aria-current', 'step');
  await expect(thread).toContainText('By Friday · 1 revision');
  await action('Payment').click();
  await expect(thread).toContainText('Payment verified');
  await action('In the making').click();
  await expect(thread.getByRole('img', { name: /Two reference photos/ })).toBeVisible();
  await action('The review').click();
  await action('Previous message').click();
  await expect(thread).not.toContainText('I approve this version');
  await action('Next message').click();
  await expect(thread).toContainText('I approve this version');
  await action('Gift sent').click();
  await expect(thread).toContainText('link or QR code');
  await expect(action('Next message')).toBeDisabled();
  await action('Open gift').press('Enter');
  const gift = page.getByRole('dialog', { name: 'A house full of memories' });
  await expect(page).toHaveURL(/\/custom#gift$/);
  await gift.getByRole('button', { name: 'Open the door' }).press('Space');
  await expect(gift.getByRole('status')).toContainText('Happy birthday, Didi!');
  await gift.getByRole('button', { name: 'See it again' }).click();
  await expect(gift.getByRole('button', { name: 'Open the door' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(action('Open gift')).toBeFocused();
  await expect(action('Gift sent')).toHaveAttribute('aria-current', 'step');
  await action('Replay chat').click();
  await expect(action('Free request')).toHaveAttribute('aria-current', 'step');
  await expect(action('Previous message')).toBeDisabled();

  const start = page.getByRole('button', { name: 'Start a custom order' }).first();
  await start.click();
  const dialog = page.getByRole('dialog', { name: 'Start a custom order' });
  await expect(dialog.getByRole('button', { name: 'Continue with email' })).toBeVisible();
  await expect(dialog).not.toContainText('FL-custom334');
  await page.keyboard.press('Escape');
  await expect(start).toBeFocused();
  await expect(action('Play chat')).toBeVisible();
  expect(commands.filter(call => call.action === 'custom.create')).toEqual([]);
});

test('the desktop handset keeps its proportions when the window limits either dimension', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.goto('/custom');
  const sample = page.getByRole('region', { name: 'Try a sample gift' });
  const handset = sample.locator(':scope > div');
  const drawing = sample.getByRole('img', { name: /Two sisters/ }).locator('..');
  await expect(sample.getByRole('button', { name: 'Play chat' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  // The first two viewports reproduce the same browser window at different zoom levels.
  const windows = [[1920, 1012], [1536, 810], [1280, 720], [910, 950], [861, 610]];
  if (await page.evaluate(() => matchMedia('(pointer: fine)').matches)) windows.push([1024, 540]);
  for (const [width, height] of windows) {
    await page.setViewportSize({ width, height });
    await handset.scrollIntoViewIfNeeded();
    await expect(handset).toBeInViewport({ ratio: 1 });
    await expect(sample.getByRole('img', { name: 'WhatsApp' })).toBeVisible();
    await expect(drawing).toBeInViewport({ ratio: 1 });
    const frame = (await handset.boundingBox())!;
    expect(frame.width / frame.height, `${width} × ${height}`).toBeCloseTo(390 / 766, 3);
    // A thumbnail beside the text would be much narrower than the original drawing.
    expect((await drawing.boundingBox())!.width).toBeGreaterThan(frame.width / 3);
  }
});

test('the desktop invitation and phone control the same sample beside the order button', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/custom');
  const sample = page.getByRole('region', { name: 'Try a sample gift' });
  const thread = sample.getByRole('region', { name: 'Sample conversation' });
  const action = (name: string) => sample.getByRole('button', { name, exact: true });
  const start = page.getByRole('button', { name: 'Start a custom order' }).first();
  await expect(start).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[861, 655], [1280, 720], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(action('Play a sample chat')).toBeInViewport({ ratio: 1 });
    await expect(action('Play chat')).toBeInViewport({ ratio: 1 });
    await expect(thread.getByRole('img', { name: /Two sisters/ }).locator('..')).toBeInViewport({ ratio: 1 });
    const order = await start.boundingBox();
    const chat = await thread.boundingBox();
    expect(order!.x + order!.width).toBeLessThan(chat!.x);
    expect(order!.y).toBeLessThan(chat!.y + chat!.height);
  }

  await action('Play a sample chat').press('Enter');
  await expect(action('Pause')).toBeVisible();
  await expect(thread).toContainText('What made that room yours?');
  await action('Pause the chat').click();
  await expect(action('Resume')).toBeVisible();
  await action('Resume').click();
  await expect(action('Pause the chat')).toBeVisible();
  await action('Gift sent').click();
  await action('Replay the chat').click();
  await expect(action('Previous message')).toBeDisabled();
  await expect(action('Pause')).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await action('Pause').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(action('Play a sample chat')).toBeHidden();
  await expect(action('Play chat')).toBeVisible();
});

test('phone and order controls fit narrow, landscape and wide screens', async ({ page, isMobile }) => {
  await setupBackendBoundary(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/custom');
  await page.evaluate(() => document.fonts.ready);
  const sample = page.getByRole('region', { name: 'Try a sample gift' });
  const options = sample.getByRole('button', { name: /Change story and language/ });
  const start = page.getByRole('button', { name: 'Start a custom order' }).first();
  const price = page.locator('#request-price');
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [812, 375], [760, 900], [761, 900], [1024, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (width <= 760 || (width === 812 && isMobile)) {
      const phone = (await sample.locator(':scope > div').boundingBox())!;
      expect(phone.width).toBeLessThanOrEqual(340);
      expect(phone.height).toBeLessThanOrEqual(624);
      for (const item of [start, price]) {
        expect((await item.boundingBox())!.y).toBeGreaterThan(phone.y + phone.height);
      }
      if (height < 760) await start.scrollIntoViewIfNeeded();
    }
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(price).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px width`).toBe(width);
    const phrase = await page.locator('h1 em').boundingBox();
    expect(phrase!.x).toBeGreaterThanOrEqual(0);
    expect(phrase!.x + phrase!.width).toBeLessThanOrEqual(width);
    await options.click();
    const menu = page.getByRole('dialog', { name: 'Sample chat' });
    await expect(menu).toBeInViewport({ ratio: 1 });
    await expect(menu.getByRole('button', { name: 'Hinglish' })).toBeInViewport({ ratio: 1 });
    await menu.getByRole('button', { name: 'Done' }).click();
    await expect(options).toBeInViewport({ ratio: 1 });
    await expect(sample.getByRole('button', { name: 'Play chat' })).toBeInViewport({ ratio: 1 });
    if (width === 320) {
      // The parent crops the full illustration sheet to the two sisters.
      const drawing = sample.getByRole('img', { name: /Two sisters/ }).locator('..');
      await expect(drawing).toBeInViewport({ ratio: 1 });
    }
    const targets = await sample.getByRole('button').evaluateAll(nodes => nodes.map(node => {
      const { x, width, height } = node.getBoundingClientRect();
      return { x, width, height };
    }));
    for (const target of targets) {
      expect(target.height).toBeGreaterThanOrEqual(24);
      expect(target.width).toBeGreaterThanOrEqual(24);
      expect(target.x).toBeGreaterThan(0);
      expect(target.x + target.width).toBeLessThan(width);
    }
    await expect.poll(() => sample.locator('img').evaluateAll(images =>
      images.every(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
  }
  await expect(sample.getByRole('img', { name: /Two sisters/ })).toBeVisible();
});

test('the sample keeps the latest message in view across rotation and pauses off screen', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/custom');
  const sample = page.getByRole('region', { name: 'Try a sample gift' });
  const thread = sample.getByRole('region', { name: 'Sample conversation' });
  await sample.getByRole('button', { name: 'Play chat' }).click();
  await page.locator('#custom-process').scrollIntoViewIfNeeded();
  await expect(sample.getByRole('button', { name: 'Pause' })).toHaveCount(0);
  await sample.getByRole('button', { name: 'Gift sent' }).click();
  await expect(thread).toContainText('bedtime story');
  for (const [width, height] of [[844, 390], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => thread.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(3);
  }
});

test('enlarged text keeps both the examples and request controls reachable', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.goto('/custom');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 761, 1280, 1920]) {
    await page.setViewportSize({ width, height: 830 });
    await expect(page.getByRole('button', { name: 'Play a sample chat' })).toBeHidden();
    await page.getByRole('button', { name: /Change story and language/ }).click();
    const menu = page.getByRole('dialog', { name: 'Sample chat' });
    for (const occasion of ['Birthday', 'Anniversary', 'Just because']) {
      const choice = menu.getByRole('button', { name: occasion, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
      const bounds = (await choice.boundingBox())!;
      expect(bounds.x, occasion).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width, occasion).toBeLessThanOrEqual(width);
    }
    await menu.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Skip to gift' }).click();
    const gift = page.getByRole('dialog');
    await gift.getByRole('button', { name: 'Pick a note' }).click();
    await expect(gift.getByRole('status')).toContainText('mismatched socks');
    await gift.getByRole('button', { name: 'Pick another note' }).click();
    await expect(gift.getByRole('status')).toContainText('Sunday ride');
    await gift.getByRole('button', { name: 'Back to chat' }).click();
    await expect(gift).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const start = page.getByRole('button', { name: 'Start a custom order', exact: true }).first();
    await start.click();
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(start).toBeFocused();
  }
});

test('leaving a reveal mid-animation cancels the previous memory and restores the chat', async ({ page }) => {
  await setupBackendBoundary(page);
  await page.goto('/custom?source=store');
  const skip = page.getByRole('button', { name: 'Skip to gift' });
  await skip.click();
  await page.getByRole('button', { name: 'Open the door' }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/custom\?source=store$/);
  await expect(skip).toBeFocused();
  await page.getByRole('button', { name: /Change story and language/ }).click();
  await page.getByRole('button', { name: 'Anniversary', exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('region', { name: 'Sample conversation' })).toContainText('FL-custom417');
  await skip.click();
  const gift = page.getByRole('dialog', { name: 'Our first trip, unpacked' });
  await gift.getByRole('button', { name: 'Open the suitcase' }).click();
  await gift.evaluate(region => Promise.all(region.getAnimations({ subtree: true }).map(animation => animation.finished)));
  await expect(gift.getByRole('status')).toContainText('sunrise');
  await expect(gift).not.toContainText('Didi');
  const revealed = gift.getByRole('button', { name: 'See it again' });
  await expect.poll(() => revealed.locator('img').evaluateAll(images =>
    images.every(image => image instanceof HTMLImageElement && image.naturalWidth > 0))).toBe(true);
  await revealed.click();
  await expect(gift.getByRole('button', { name: 'Open the suitcase' })).toBeVisible();
});
