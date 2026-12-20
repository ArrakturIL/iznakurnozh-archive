import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:4321',
    trace: 'retain-on-failure',
    // The welcome cat comes out after a day away; a visit dated in the future keeps it in for every spec but tests/cat-intro.spec.ts.
    storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4321', localStorage: [{ name: 'iznakurnozh-cat-seen', value: '9999-01-01T00:00:00.000Z' }] }] },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1',
    url: 'http://127.0.0.1:4321',
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
