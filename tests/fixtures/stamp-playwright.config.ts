import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'.',
  testMatch:'stamp-inks.e2e.ts',
  workers:1,
  use:{baseURL:'http://localhost:4322',browserName:'chromium',trace:'retain-on-failure'},
  webServer:{
    command:'npm run dev -- --host localhost --port 4322 --config tests/fixtures/stamp-astro.config.mjs',
    url:'http://localhost:4322',
    reuseExistingServer:false,
    timeout:60000,
  },
});

