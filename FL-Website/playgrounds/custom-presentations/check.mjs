import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4326/';
const offline = new URL('./dist/Forever-Link-Layouts.html', import.meta.url).href;
const selected = new URL('./dist/Forever-Link-Side-by-Side.html', import.meta.url).href;
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
    [chromium.executablePath(), '/usr/bin/chromium'].find(file => existsSync(file)),
});
const errors = [];
const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const screenshot = (p, name) => process.env.SCREENSHOTS ?
  p.screenshot({ path: process.env.SCREENSHOTS + '/' + name + '.png', animations: 'disabled' }) : undefined;

async function open(width, height, url) {
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: width < 860, isMobile: width < 860,
    reducedMotion: width < 350 ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(4500);
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 175)); });
  await page.route('**/*', route => {
    const target = route.request().url();
    if (target.startsWith(url.startsWith('file:') ? url : base)) return route.continue();
    errors.push('Unexpected request ' + target.slice(0, 80));
    return route.abort();
  });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function compare(url) {
  const page = await open(1366, 768, url);
  const frame = page.frameLocator('iframe');
  await expect(frame.locator('.live .Phone_play')).toBeVisible();
  await button(frame, 'The review').click();
  await button(page, 'Phone size').click();
  await expect(frame.locator('.Phone_status')).toBeHidden();
  await expect(button(frame, 'The review')).toHaveAttribute('aria-current', 'step');
  await button(frame, 'Payment').click();
  await button(page, 'Fit window').click();
  await expect(frame.locator('.Phone_status')).toBeVisible();
  await expect(button(frame.locator('.live'), 'Payment')).toHaveAttribute('aria-current', 'step');
  await button(page, 'Phone size').click();
  await button(page, /B ·/).click();
  await button(frame, 'Play Anniversary chat').click();
  await expect(frame.locator('dialog.theatre[open] .Phone_play')).toHaveText('Pause');
  await expect(frame.locator('.Phone_options')).toContainText('Anniversary');
  await screenshot(page, url === base ? 'frame' : 'portable');
  await button(frame, 'Back to studio').click();
  await expect(frame.locator('dialog.theatre')).toBeHidden();
  await button(page, /C ·/).click();
  await button(page, 'Fit window').click();
  await button(frame, 'Open the door').click();
  await expect(frame.locator('.drawing[data-note="true"] img')).toBeVisible();
  await frame.locator('.drawing img').evaluate(img => img.decode());
  await page.close();
  console.log('OK comparison, viewport, playback and gift', url.split('/').pop() || 'local');
}

async function mobileSample(width, height, url = base + '?layout=a') {
  const page = await open(width, height, url);
  const sample = page.locator('.live');
  const story = button(sample, /Change story and language/);
  const play = button(sample, 'Play chat');
  const picker = page.locator('.CustomChat_choices');
  await expect(sample.locator('.Phone_status')).toBeHidden();
  await expect(sample.locator('.Phone_phone')).toHaveCSS('padding', '0px');
  await expect(sample.locator('.Phone_phone')).toHaveCSS('border-width', '0px');
  await expect(sample.locator('.Phone_profile')).toContainText('Forever Link');
  await expect(sample.getByRole('img', { name: 'WhatsApp' })).toBeVisible();
  await expect(sample.locator('.Phone_segments button')).toHaveCount(7);
  await expect(sample.locator('.Phone_date')).toContainText('Sample chat · Monday');
  assert.equal(await sample.locator('.Phone_player').evaluate(el => getComputedStyle(el, '::after').display), 'none');
  assert.equal(await sample.locator('.Phone_phone').evaluate(el => getComputedStyle(el, '::before').display), 'none');
  assert.equal(await sample.locator('.Phone_inbox').evaluate(el => getComputedStyle(el, '::before').backgroundImage !== 'none'), true);
  await sample.scrollIntoViewIfNeeded();
  for (const lang of ['English', 'Hinglish']) {
    for (const occasion of ['Birthday', 'Anniversary', 'Just because']) {
      await story.tap();
      await button(picker, occasion).tap();
      await button(picker, lang).tap();
      await button(picker, 'Done').tap();
      await expect(story).toContainText(occasion + ' · ' + lang);
      const thread = sample.locator('.Phone_thread');
      await expect(thread).toHaveAttribute('lang', lang === 'English' ? 'en' : 'hi-Latn');
      await expect(thread).toContainText('Ticket no: FL-custom');
      await expect(thread).toContainText('Username: @');
      await expect(thread.locator('.Phone_exchange')).toHaveCount(3);
      await thread.locator('.Phone_memory img').evaluate(img => img.decode());
      await expect(thread.locator('.Phone_memory')).toBeInViewport({ ratio: .99 });
      await expect(play).toBeInViewport({ ratio: 1 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      if (lang === 'Hinglish') await screenshot(page, width + '-hi-' + occasion.replace(' ', '-'));
    }
  }
  await play.tap();
  await expect(button(sample, 'Pause')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(sample.locator('.Phone_thread')).toContainText('FL-custom526');
  await button(sample, 'Skip to gift').click();
  await expect(page.locator('#gift-title')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(button(sample, 'Skip to gift')).toBeFocused();
  await expect(play).toBeVisible();
  if (url === selected) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator('.live .Phone_play')).toBeVisible();
    await expect(page.locator('.toolbar')).toHaveCount(0);
    await page.locator('.live .Phone_options').click();
    await expect(button(picker, 'Hinglish')).toHaveAttribute('aria-pressed', 'true');
  }
  await page.close();
  console.log('OK frameless sample in all stories and languages, focus return', width, height);
}

async function journey(width, height, layout) {
  const page = await open(width, height, base + '?layout=' + layout);
  const modal = page.locator('.theatre[open]');
  const inline = layout === 'a';
  const desktop = width >= 861 && height >= 610;
  const player = inline ? page.locator('.live') : modal;
  const start = layout === 'b' ? button(page, 'Play Anniversary chat') :
    layout === 'c' ? page.locator('.behind') : desktop ? page.locator('.invitation') : button(player, 'Play chat');
  await expect(start).toBeVisible();
  if (inline && height < 667) await player.scrollIntoViewIfNeeded();
  const box = await start.boundingBox();
  assert(box.y + box.height <= height + 1, 'First chat action outside viewport at ' + width + ' ' + layout);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.locator('.CustomOrder_intro .CustomOrder_primary').click();
  await expect(page.locator('.previewNotice')).toContainText('won’t create a ticket');
  await page.keyboard.press('Escape');
  await expect(page.locator('.previewNotice')).toBeHidden();
  if (layout === 'c') {
    await button(page, 'Next sample gift').click();
    await button(page, 'Open the suitcase').click();
    await expect(page.locator('.drawing[data-note="true"]')).toBeVisible();
    await page.locator('.drawing img').evaluate(img => img.decode());
    await screenshot(page, width + '-note');
    await button(page, 'Next sample gift').click();
    await button(page, 'Pick a note').click();
  }
  if (width < 860) await start.tap();
  else await start.press('Enter');
  await expect(player.locator('.Phone_play')).toHaveText('Pause');
  if (inline) await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(player.locator('.Phone_thread')).toContainText('Ticket no: FL-');
  await screenshot(page, width + '-' + layout + '-play');
  if (layout === 'a' && height > 600) {
    await expect(player.locator('.Phone_thread .Phone_exchange').nth(3)).toBeVisible({timeout: 8400});
    await button(player, 'Pause').click();
  }
  await button(player, /Change story and language/).click();
  const picker = page.locator('.CustomChat_choices');
  await button(picker, 'Hinglish').click();
  await screenshot(page, width + '-picker');
  await button(picker, 'Done').click();
  await expect(player.locator('.Phone_thread')).toContainText('Mujhe ek custom gift');
  for (const chapter of ['The idea', 'The quote', 'Payment', 'In the making', 'The review', 'Gift sent']) {
    const control = button(player, chapter);
    await control.click();
    await expect(control).toHaveAttribute('aria-current', 'step');
  }
  await expect(player.locator('.Phone_receipt')).toHaveCount(1);
  await expect(player.locator('.Phone_photos')).toHaveCount(1);
  await expect(player.locator('.Phone_draft')).toHaveCount(2);
  await screenshot(page, width + '-delivery');
  await player.locator('.Phone_play').click();
  await expect(page.locator('#gift-title')).toBeVisible();
  await page.locator('dialog[aria-labelledby="gift-title"] button').last().click();
  await screenshot(page, width + '-gift');
  await page.keyboard.press('Escape');
  await expect(page.locator('#gift-title')).toHaveCount(0);
  await expect(player.locator('.Phone_play')).toHaveText('Gift kholo');
  await button(player, 'Replay chat').click();
  await expect(player.locator('.Phone_exchange')).toHaveCount(1);
  await button(player, 'In the making').click();
  if (!inline) {
    await button(player, 'Back to studio').click();
    await expect(modal).toHaveCount(0);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    const resume = page.locator('.stage button').filter({hasText: 'Resume'}).first();
    await resume.click();
    await expect(button(modal, 'In the making')).toHaveAttribute('aria-current', 'step');
    await page.goBack();
    await expect(modal).toHaveCount(0);
  }
  await page.getByText('See how it works').click();
  await expect(page.locator('#custom-process')).toBeInViewport();
  await page.getByRole('link', { name: /Browse ready/ }).click();
  await expect(page.locator('.previewNotice')).toBeVisible();
  assert.equal(new URL(page.url()).pathname, '/');
  await page.close();
  console.log('OK order isolation, chat, language, seven chapters, gift, replay and back', width, height, layout);
}

try {
  for (const batch of [
    [() => compare(offline), () => compare(base)],
    [() => mobileSample(320, 568), () => mobileSample(390, 844), () => mobileSample(768, 1024, selected)],
    [() => journey(1366, 768, 'a'), () => journey(390, 844, 'a')],
    [() => journey(320, 568, 'a'), () => journey(390, 844, 'b'), () => journey(390, 844, 'c')],
    [() => journey(844, 390, 'a'), () => journey(1440, 900, 'b'), () => journey(1440, 900, 'c')],
  ]) {
    const results = await Promise.allSettled(batch.map(fn => fn()));
    for (const result of results) if (result.status === 'rejected') errors.push(result.reason.stack);
  }
  assert.equal(errors.length, 0, errors.join('\n'));
} finally {
  await browser.close();
}
