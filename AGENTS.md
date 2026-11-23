# Agent instructions — Изнакурнож Archive

## First read

1. Read `STATUS.md` (canonical **current** status), `README.md` and the original project task/design decisions before making changes.
2. Reconcile any status claims against GitHub branch/PR/CI records, deployed Vercel commit and actual site files. If they disagree, **artifacts win**; explicitly correct stale docs.
3. Work only within the owner's task. Report unrelated issues separately; do not silently expand scope.

## Current phase

The owner has approved the visual design, account-frontend release and their merges. Astro static site is live at https://iznakurnozh-archive.vercel.app, with **three invented demo records only**. Account pages for login, registration, cabinet and manual entry are now shipped as **frontend-only**; no login, password handling, persistence or posting exists. Real Facebook ingestion, content authorization, backend, Pagefind and takedown handling are **not implemented**. The owner chose Turso Free and approved creation of one empty libSQL database `iznakurnozh-archive` on 2026-11-23. No schema, application database token, user data or Astro integration exists. See `docs/turso.md`. The parked GitHub-JSON proposal is historical, not the current backend choice. Do not represent the demo as a populated archive or an operational login.

Preserve the approved visual source `design/mockup-v1/`. UI modifications require an owner request or a reported defect. Respect Russian UI copy and the established theme and terminal behavior. Work in feature branches; create draft PRs with evidence.

## Owner approval boundary — per action, not permanent

Never do any of the following without a **new explicit owner's “ок” for the specific action**:

- Merge or push directly to `main`.
- Deploy to production or promote/assign a production deployment.
- Write to production storage/data, or delete data.
- Modify secrets/credentials, configure schedules, enable paid quotas, or add external services.

A previously approved merge/release does **not** authorize a later one. Branch commits, draft PRs, CI and preview inspection are the normal safe path.

## Data/Meta rules

- **No automated access to Facebook**: do not scrape its HTML, GraphQL/Graph endpoints, mobile pages or CDN; no browser automation, session cookies, token sharing, CAPTCHA or rate-limit circumvention. Group administrator support is not Meta's authorization to scrape.
- The original proposed capture flow uses **human-operated ArchiveWeb.page** recordings to produce WACZ, then a separately approved offline ingest pipeline. Do not implement it until asked. Never upload the owner's raw WACZ, personal data or account credentials to a public build.
- Publish no real posts without appropriate rights/consent and a functional removal path. Prioritize posts, not commenters. Do not store commenter identifiers by default.
- Communications on behalf of the owner: use the **specific approved message and recipient(s)**. Verify the role of any contact channel; do not confuse research-only access programmes with general platform support. Sending is an external side effect.

## Engineering and QA

- Stack: Astro 6, TypeScript, scoped component CSS, self-hosted Fontsource fonts, Vercel Hobby, GitHub Actions; no paid/new services without consent.
- Inspect the latest source, logs and screenshots before changing behavior. Avoid hardcoded demo-specific assumptions in new data-processing features.
- Run `npm run check`, `npm run lint`, `npm run build`, `npm run test:e2e`, `npm run check:contrast` for code changes. Playwright requires built `dist/`. Report genuine run URLs/results instead of assuming green.
- Browser test matrix: 7 routes × 3 screen widths × 2 themes, screenshots as Actions artifact. Treat visual approval as owner-provided, not proof of pixel-level diff.
- Current `site-ci.yml` covers `feat/**` and PRs, not a standalone push to `main`; do not claim main was separately CI-tested without evidence.
- Update `STATUS.md` at the end of substantial changes: completed, verification links, known gaps, next action, approval boundaries. Keep it under 8 KB and in Russian; keep engineering/agent documentation in English.
