import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(new URL('../reference/messaging/brand-share/index.html', import.meta.url).href);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.querySelector('img').decode();
    if ([...document.fonts].some(font => font.status !== 'loaded')) throw Error('Missing brand fonts');
  });
  await page.screenshot({ path: fileURLToPath(new URL('../public/images/forever-link-share.jpg', import.meta.url)), quality: 92 });
} finally { await browser.close(); }
