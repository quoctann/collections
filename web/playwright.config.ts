import { defineConfig, devices } from '@playwright/test';

/** Runs against a server that is already up: `make dev` or the built binary. */
export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    // E2E_CHANNEL=chrome uses the installed Chrome instead of the browser Playwright downloads
    channel: process.env.E2E_CHANNEL,
    locale: 'vi-VN',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
});
