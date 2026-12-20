import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:4321',
    trace: 'retain-on-failure',
    // The welcome cat plays once per browser; only tests/cat-intro.spec.ts sees it.
    storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4321', localStorage: [{ name: 'iznakurnozh-cat-seen', value: 'test' }] }] },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1',
    url: 'http://127.0.0.1:4321',
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
