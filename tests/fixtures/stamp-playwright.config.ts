import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'.',
  testMatch:process.env.DESIGN_POLISH_BEFORE==="1"?["design-polish.e2e.ts"]:process.env.DESIGN_FOUNDATION_ONLY==='1'?['design-foundation.e2e.ts']:process.env.STAMP_BASELINE==='1' ? ['stamp-inks.e2e.ts','about-baseline.e2e.ts'] : ['stamp-inks.e2e.ts','rubrics.e2e.ts','media.e2e.ts','site-pages.e2e.ts','article-view-polish.e2e.ts','plurals.e2e.ts','article-edits.e2e.ts','presence.e2e.ts','design-polish.e2e.ts','tech-dashboard.e2e.ts','public-form-readiness.e2e.ts','import.e2e.ts','group-posts.e2e.ts','contact.e2e.ts','visit-counter.e2e.ts','archive-pages.e2e.ts','cabinet-layout.e2e.ts','cabinet-spacing.e2e.ts','profile-moderation-dialog.e2e.ts','audit-filters.e2e.ts','readability.e2e.ts','notices.e2e.ts','share-preview.e2e.ts','public-details.e2e.ts','article-series.e2e.ts','edit-actions.e2e.ts','review-flow.e2e.ts','buttons.e2e.ts','subtitle.e2e.ts'],
  workers:1,
  use:{baseURL:'https://localhost:4322',ignoreHTTPSErrors:true,deviceScaleFactor:3,trace:'retain-on-failure',reducedMotion:'reduce',storageState:{cookies:[],origins:[{origin:'https://localhost:4322',localStorage:[{name:'iznakurnozh-cat-seen',value:'9999-01-01T00:00:00.000Z'}]}]}},
  projects:((process.env.STAMP_BASELINE==='1'||process.env.DESIGN_FOUNDATION_ONLY==='1'||process.env.STAMP_CHROMIUM_ONLY==='1')?['chromium']:['chromium','firefox','webkit']).map(browserName=>({
    name:browserName,use:{browserName:browserName as 'chromium'|'firefox'|'webkit'},
  })),
  webServer:{
    command:'npm run dev -- --host localhost --port 4322 --config tests/fixtures/stamp-astro.config.mjs',
    url:'https://localhost:4322',
    ignoreHTTPSErrors:true,
    reuseExistingServer:false,
    timeout:60000,
  },
});

