import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const server = await preview({
  root, configFile: false, envFile: false, appType: 'mpa',
  preview: { host: '127.0.0.1', port: 4381 },
});
const base = server.resolvedUrls.local[0];
const errors = [];
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  [chromium.executablePath(), '/usr/bin/chromium'].find(path => existsSync(path));
const browser = await chromium.launch({ executablePath });

async function visit(width, height, reduced = true, url = base) {
  const mobile = width <= 760;
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block',
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
  await page.route('**/*', route => {
    const request = route.request();
    if (request.method() === 'GET' && (request.url().startsWith(base) || request.url() === url)) return route.continue();
    errors.push('Unexpected request ' + request.url().slice(0, 90));
    return route.abort();
  });
  await page.goto(url);
  await page.locator('.play').waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const chapter = page => page.locator('.segments [aria-current]').getAttribute('aria-label');

async function selectOptions(page, activate, ...names) {
  await activate(page.locator('.options'));
  for (const name of names) {
    const choice = button(page, name);
    await activate(choice);
    assert.equal(await choice.getAttribute('aria-pressed'), 'true');
  }
  await activate(button(page, 'Done'));
  assert.ok(await page.locator('.choices').isHidden());
  const selection = await page.locator('.options').innerText();
  for (const name of names) assert.ok(selection.includes(name));
}

async function layout() {
  for (const [width, height] of [[320, 678], [360, 740], [390, 844], [412, 839], [760, 864],
    [761, 864], [812, 375], [667, 375], [568, 320], [1280, 720], [1440, 900], [1907, 876]]) {
    const p = await visit(width, height);
    const frame = await p.locator('.phone').boundingBox();
    assert.ok(Math.abs(frame.x * 2 + frame.width - width) < 1 && Math.abs(frame.y * 2 + frame.height - height) < 1, 'Centered phone ' + width);
    assert.ok(frame.y > 0 && frame.x > 0);
    assert.equal(await p.locator('.desk > :visible:not(.phone)').count(), 0);
    if (width === 1907) assert.deepEqual([frame.width, frame.height], [395, 780]);
    const play = await p.locator('.play').boundingBox();
    assert.ok(play.y + play.height < height, 'Playback at ' + width);
    if (width === 1440) {
      await button(p, 'The quote').hover();
      assert.match(await p.locator('.chapter > span').innerText(), /The quote/);
      assert.equal(await chapter(p), 'Free request');
      await p.locator('.play').hover();
      assert.match(await p.locator('.chapter > span').innerText(), /Free request/);
      assert.equal(await p.locator('.play').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(104, 18, 42)');
    }
    for (const language of ['English', 'Hinglish']) {
      await selectOptions(p, node => node.click(), language);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
      assert.ok(await p.locator('.thread').evaluate(el => el.scrollWidth === el.clientWidth));
      assert.match(await p.locator('.bubble').first().innerText(), language === 'English' ? /Hi Forever Link/ : /Mujhe ek custom gift/);
      assert.ok(await p.locator('.thread').evaluate(el => el.scrollTop < 28), 'Opening at ' + width);
    }
    await p.locator('.options').click();
    assert.ok(await p.locator('.choices').evaluate(el => {
      const r = el.getBoundingClientRect();
      const screen = document.querySelector('.screen').getBoundingClientRect();
      return el.clientHeight === el.scrollHeight && r.x > screen.x && r.right < screen.right && r.top > screen.top && r.bottom < screen.bottom;
    }), 'Menu inside the screen ' + width);
    await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    assert.ok(await p.locator('.choices').evaluate(el => el.scrollWidth === el.clientWidth));
    assert.ok(await p.locator('.language button').evaluateAll(nodes => nodes.every(node => {
      const r = node.getBoundingClientRect();
      return r.x >= 0 && r.right <= innerWidth;
    })), 'Language reflow ' + width);
    await p.close();
  }
  console.log('Centered phone and enlarged language controls passed at 12 sizes');
}

async function journeys() {
  const scenarios = [
    ['Birthday', '₹899', 'Didi', 'book', 'kitaab'],
    ['Anniversary', '₹749', 'Kabir', 'sunrise', 'sunrise'],
    ['Just because', '₹599', 'jodi', 'socks', 'socks'],
  ];
  for (const [width, height] of [[1366, 768], [360, 740]]) {
    const p = await visit(width, height);
    const activate = node => width < 761 ? node.tap() : node.click();
    for (const [occasion, amount, edit, ending, translated] of scenarios) {
      for (const language of ['Hinglish', 'English']) {
        const hi = language === 'Hinglish';
        await selectOptions(p, activate, occasion, language);
        await activate(button(p, 'Free request'));
        assert.match(await p.locator('.bubble').first().innerText(), /Ticket no: FL-custom\d+\s+Username: @/);
        assert.equal(await p.locator('.exchange').count(), 3);
        for (let count = 4; count <= 21; count++) {
          await activate(button(p, 'Next message'));
          assert.equal(await p.locator('.exchange').count(), count);
          if (count === 9) {
            assert.ok((await p.locator('.bubble .quote').innerText()).includes(amount));
            assert.match(await p.locator('.bubble .quote').innerText(), /Friday.*1 revision/);
          }
          if (count < 12) assert.equal(await p.locator('.receipt').count(), 0);
          if (count === 12) assert.ok((await p.locator('.receipt').innerText()).includes(amount));
          if (count === 14) assert.equal(await p.locator('.photos img').count(), 2);
          if (count === 19) {
            const [first, last] = await p.locator('.draft').allTextContents();
            assert.notEqual(first, last);
            assert.ok(last.includes(hi || occasion !== 'Just because' ? edit : 'odd days'));
            assert.equal(await p.locator('.gift-link').count(), 0);
          }
        }
        assert.equal(await chapter(p), 'Gift sent');
        assert.equal(await p.locator('img').evaluateAll(els => els.filter(el => !el.naturalWidth).length), 0);
        await activate(p.locator('.gift-link'));
        await activate(p.locator('.unwrap'));
        assert.ok((await p.locator('.note').innerText()).includes(hi ? translated : ending));
        if (occasion === 'Just because') {
          await activate(p.locator('.unwrap'));
          assert.match(await p.locator('.note').innerText(), /Sunday/);
        }
        await activate(p.locator('.unwrap'));
        assert.equal(await p.locator('.note').count(), 0);
        await p.keyboard.press('Escape');
        await p.locator('dialog.gift').waitFor({ state: 'detached' });
        assert.equal(await chapter(p), 'Gift sent');
        await activate(button(p, 'Replay chat'));
        assert.equal(await p.locator('.bubble').count(), 1);
        await activate(button(p, 'Pause'));
      }
    }
    await p.close();
  }
  console.log('12 complete story, language and device combinations passed');
}

async function controls() {
  const p = await visit(390, 844, false);
  const press = name => button(p, name).press('Enter');
  await button(p, 'Skip to gift').focus();
  await press('Skip to gift');
  await p.locator('dialog.gift').waitFor();
  await p.goBack();
  await p.locator('dialog.gift').waitFor({ state: 'detached' });
  assert.equal(await button(p, 'Skip to gift').evaluate(el => document.activeElement === el), true);
  await p.goForward();
  await p.locator('dialog.gift').waitFor();
  await press('Back to chat');
  await p.locator('dialog.gift').waitFor({ state: 'detached' });
  await press('Play chat');
  await p.locator('.dots').waitFor();
  const key = node => node.press('Enter');
  await selectOptions(p, key, 'Anniversary');
  assert.ok(await p.locator('.options').evaluate(el => el === document.activeElement));
  await p.locator('.options').press('Enter');
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('.choices').isHidden());
  assert.ok(await p.locator('.options').evaluate(el => el === document.activeElement));
  assert.equal(await p.locator('.dots').count(), 0);
  await p.waitForTimeout(1300);
  assert.equal(await chapter(p), 'Free request');
  await press('The quote');
  await press('Previous message');
  assert.equal(await p.locator('.exchange').count(), 8);
  await press('Resume');
  await p.locator('.thread').press('Home');
  await p.waitForTimeout(450);
  assert.equal(await p.locator('.play').innerText(), 'Resume');
  await selectOptions(p, key, 'Hinglish');
  assert.equal(await p.locator('.thread').evaluate(el => el.scrollTop), 0);
  await press('Jump to latest message');
  await p.waitForTimeout(600);
  assert.ok(await p.locator('.thread').evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop < 2));
  await press('Payment');
  await selectOptions(p, key, 'English');
  assert.equal(await chapter(p), 'Payment');
  assert.ok(await p.locator('.thread').evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop < 2));
  await p.close();
  console.log('Keyboard, focus return, Back, Forward, interrupt, seek and reading position passed');
}

async function reflow() {
  const p = await visit(390, 844);
  await selectOptions(p, node => node.tap(), 'Anniversary', 'Hinglish');
  const thread = p.locator('.thread');
  assert.ok(await thread.evaluate(el => el.scrollHeight === el.clientHeight), 'Hinglish greeting and first photo fit together');
  await button(p, 'Gift sent').tap();
  for (const [width, height] of [[844, 390], [390, 844], [320, 568]]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
    assert.ok(await thread.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight < 3), 'Latest message after rotating to ' + width);
  }
  await selectOptions(p, node => node.tap(), 'Just because');
  await button(p, 'Gift sent').tap();
  assert.ok(await p.locator('.gift-link').evaluate(el =>
    el.getBoundingClientRect().top >= el.closest('.thread').getBoundingClientRect().top));
  await p.locator('.play').tap();
  await p.locator('.unwrap').tap();
  const dialog = p.locator('dialog.gift');
  assert.ok(await dialog.evaluate(el => el.scrollHeight === el.clientHeight), 'Reduced-motion jar at 320 × 568');
  await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await dialog.evaluate(el => { el.scrollTop = el.scrollHeight; });
  assert.ok(await dialog.evaluate(el => el.scrollWidth === el.clientWidth), 'Enlarged gift fits the width');
  assert.ok(await p.locator('.close').evaluate(el => el.getBoundingClientRect().y > 0), 'Close remains reachable');
  await p.locator('.close').tap();
  await dialog.waitFor({state: 'detached'});
  await p.close();
  console.log('Rotation, compact gift card, reduced motion and zoomed gift passed');
}

async function compact() {
  const p = await visit(320, 568);
  const fits = node => node.evaluate(el => {
    const box = el.getBoundingClientRect();
    const clip = el.closest('.thread').getBoundingClientRect();
    return box.y >= clip.y - 1 && box.bottom <= clip.bottom + 1;
  });
  for (const language of ['English', 'Hinglish']) {
    await selectOptions(p, node => node.tap(), language);
    assert.match(await p.locator('.date').first().innerText(), /Sample chat/);
    assert.ok(await fits(p.locator('.memory').first()), 'Opening photo in ' + language);
    assert.ok(await fits(p.locator('.bubble').first()), 'Ticket in ' + language);
  }
  await p.close();
  const wide = await visit(568, 320);
  for (const language of ['English', 'Hinglish']) {
    await selectOptions(wide, node => node.tap(), language);
    await button(wide, 'The quote').tap();
    assert.ok(await fits(wide.locator('.bubble .quote')), 'Quote in ' + language);
    await button(wide, 'Next message').tap();
    assert.match(await wide.locator('.bubble').last().innerText(), /₹899/);
    await button(wide, 'Payment').tap();
    const instruction = wide.locator('.bubble').last();
    assert.match(await instruction.innerText(), /Forever Link/);
    assert.ok(await fits(instruction), 'Payment instructions in ' + language);
    await button(wide, 'Next message').tap();
    await button(wide, 'Next message').tap();
    assert.ok(await fits(wide.locator('.receipt')), 'Receipt in ' + language);
  }
  await wide.close();
  console.log('Small portrait opening and landscape quote, agreement, instructions and receipt passed');
}

async function playback() {
  const page = await visit(390, 844, false);
  await button(page, 'Play chat').tap();
  await page.locator('.dots').waitFor();
  await page.locator('.exchange').nth(20).waitFor({ timeout: 100000 });
  assert.equal(await chapter(page), 'Gift sent');
  assert.equal(await page.locator('.play').innerText(), 'Open gift');
  assert.ok(await page.locator('.thread').evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop < 2));
  await page.locator('.play').tap();
  await page.locator('.unwrap').tap();
  await page.waitForTimeout(950);
  assert.ok(await page.locator('.note').isVisible());
  await page.close();
  console.log('Real-time playback through the birthday reveal passed');
}

async function standalone() {
  const url = new URL('dist/Forever-Link-Chat.html', import.meta.url).href;
  const p = await visit(390, 844, true, url);
  await p.context().setOffline(true);
  await selectOptions(p, node => node.tap(), 'Anniversary', 'Hinglish');
  await button(p, 'Gift sent').tap();
  await p.locator('.play').tap();
  await p.locator('.unwrap').tap();
  assert.match(await p.locator('.note').innerText(), /sunrise/);
  await button(p, 'Back to chat').tap();
  await p.locator('dialog.gift').waitFor({ state: 'detached' });
  assert.ok(await p.evaluate(() => [...document.images].every(img => img.src.startsWith('data:') && img.naturalWidth > 0)));
  await p.close();
  console.log('Standalone file opened with local fonts and images, gift works offline');
}

try {
  if (process.argv.includes('--play')) await playback();
  else {
    await standalone();
    await controls();
    await reflow();
    await compact();
    await layout();
    await journeys();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
