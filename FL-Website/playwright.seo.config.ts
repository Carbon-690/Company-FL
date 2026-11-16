import { defineConfig, devices } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The production suite intentionally never starts the SSR development server.
// Start `wrangler pages dev <packaged-directory> --port 8788` first, then run
// `npx playwright test --config playwright.seo.config.ts`.
export default defineConfig({
  testDir: './tests',
  testMatch: 'seo-pages.spec.ts',
  outputDir: join(tmpdir(), 'foreverlink-seo-playwright-results'),
  workers: 1,
  timeout: 35_000,
  use: {
    baseURL: process.env.SEO_BASE_URL || 'http://127.0.0.1:8788',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium' },
  },
  projects: [
    { name: 'seo-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'seo-mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
});
