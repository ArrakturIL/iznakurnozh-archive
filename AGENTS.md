# Agent instructions — Изнакурнож Archive

## First read

1. Read `STATUS.md` (canonical **current** status), `README.md` and the original project task/design decisions before making changes.
2. Reconcile any status claims against GitHub branch/PR/CI records, deployed Vercel commit and actual site files. If they disagree, **artifacts win**; explicitly correct stale docs.
3. Work only within the owner's task. Report unrelated issues separately; do not silently expand scope.

## Current phase (verified 2026-11-28)

- Public production `https://iznakurnozh-archive.vercel.app` remains the original demo-only Astro 6 site with three invented posts. Never confuse it with authenticated Preview.
- The **only active development PR is draft #10** (`feat/backend-schema-foundation`). Earlier development PRs #11, #12, #13 and documentation PR #9 are **closed without merge**; their accepted code/docs are consolidated into PR #10. The `main` branch is not merged with #10.
- An **isolated free Preview Turso** database `iznakurnozh-preview-test` has schema migrations `0001–0003`, synthetic/owner test records, and branch-scoped Vercel environment variables `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `ABUSE_HASH_KEY`, plus test flags. Functional auth and article operations have been confirmed there. Secrets must never be copied to chat, source, logs, or production.
- Preview has role-aware author/edit/moderation/staff pages, audit, article and removal appeals, independent appeal review, explicit restoration, and **superuser-only** safeguarded permanent purge. Live purge was **not performed**. Publishing requires verified rights and is atomic; public reads show only eligible published records.
- Mobile cabinet navigation uses a compact labeled section selector under 1024 px, not an enormous expandable menu. Guest `/cabinet` redirects to `/login`, with a registration link on the sign-in page. Astro ClientRouter preserves the user-chosen light/dark scheme. The prior test expectation for guest `/cabinet` was fixed after CI failure; see latest CI and `STATUS.md`. **Role-specific visual acceptance and full live appeal E2E are still outstanding.**
- Never auto-enable public registration or takedown intake in production. Email delivery, verified domain, privacy retention/deletion policy, public index, and rights-review operations remain release blockers. No new service without fresh owner consent.
- Keep `design/mockup-v1/` unchanged. Do not broaden UI changes beyond owner requests. The canonical `STATUS.md` is the operational source of truth, but repository, CI and Preview artifacts override stale prose.
- **Repository hygiene:** compare all branch-only commits and open PR associations before cleanup. Closing superseded PRs does not authorize deleting their branches. Obtain the owner's **fresh explicit «ок» for a precise list of branch names** before deletion. Never delete `main`, the active `feat/backend-schema-foundation`, or a branch with unreviewed unique work.

## Public API abuse throttling (draft PR #10)

The owner resumed backend work and asked for endpoint rate limiting as the first security task. A durable SQLite/Turso HMAC-hashed-IP limiter is implemented for registration (5/hour), login (20/15 min) and takedown intake (3/hour). It uses Astro adapter-provided `clientAddress`, never trusts arbitrary forwarded headers, and fails closed when the trusted client IP, `ABUSE_HASH_KEY` or database is missing. It returns HTTP 429 with Retry-After when exceeded. See `docs/abuse-protection.md`, its CI coverage, and the `rate_limit_buckets` table in `0001_initial.sql` (applied in Preview only). No production writes, new secret modifications, migrations or releases are authorized. Keep all implementation in PR #10 unless the owner requests a new branch.

## Public visibility and bounded counter cleanup (2026-11-23)

The owner approved the follow-up work covering expired throttle-counter cleanup, offline load checks and preventing hidden/removed content from appearing publicly. The limiter now opportunistically deletes up to 100 **expired** counters with 1/64 sampling, without cron or production DB writes. Tests cover >200 expired buckets and a 400-request offline SQLite burst; neither is a production infrastructure load test. `ABUSE_HASH_KEY` is configured for isolated Preview only; production configuration needs fresh explicit approval. See `docs/abuse-protection.md`.

Public SSR routes `/`, `/archive`, `/archive/p/[id]`, `/authors` and `/sitemap.xml` now derive live content from the common verified-published query; the old static demo article/author detail routes are SSR, 404/noindex in live mode. No-store headers prevent serving cached content from the app, but external search-engine copies remain outside its control. `tests/backend/public-visibility.test.mjs` covers published/hidden/removed/unverified read and sitemap behavior. Live author dossiers and pagination past 100 remain incomplete; isolated Preview testing has been carried out, but the full role and security matrix is outstanding. See `docs/public-visibility.md`. `main`, Turso production and Vercel production stay untouched.

## Domain and transactional email handoff (2026-11-23)

The owner manually created a DNS zone on **deSEC** for `iznakurnozh.eu.org` using `ns1.desec.io` and `ns2.desec.org`, then submitted the EU.org application. EU.org's nameserver validation reported valid SOA and NS responses and stored request ID **`20261123204433-arf-7192`**. **The domain is NOT yet approved or delegated**, so do not add it as an active site/email domain or infer availability. The original Vercel project and URL remain unchanged. Next action is to await the owner's EU.org approval notification and independently verify delegation before any DNS, Vercel or Resend configuration. See `docs/domain-eu-org.md`.

The owner insists on **no paid domain** and prefers **Resend Free** for transactional registration verification, reset and editorial notifications after domain approval. Resend `setup.md` was reviewed but no mail service, domain verification, secret or send operation has been configured. Treat all such changes as separately approval-gated. The owner also confirmed **essential authentication/security cookies only**, no tracking or marketing cookies. Document cookie purpose and retention before production release.

## Owner approval boundary — per action, not permanent

Never do any of the following without a **new explicit owner's “ок” for the specific action**:

- Merge or push directly to `main`; delete repository branches or rewrite history.
- Deploy to production or promote/assign a production deployment.
- Write to production storage/data, or delete data.
- Modify secrets/credentials, configure schedules, enable paid quotas, or add external services.

A previously approved merge/release does **not** authorize a later one. Branch commits, draft PRs, CI and preview inspection are the normal safe path.

## Data/Meta rules

- **No automated access to Facebook**: do not scrape its HTML, GraphQL/Graph endpoints, mobile pages or CDN; no browser automation, session cookies, token sharing, CAPTCHA or rate-limit circumvention. Group administrator support is not Meta's authorization to scrape.
- The original proposed capture flow uses **human-operated ArchiveWeb.page** recordings to produce WACZ, then a separately approved offline ingest pipeline. Do not implement it until asked. Never upload the owner's raw WACZ, personal data or account credentials to a public build.
- Publish no real posts without appropriate rights/consent and a functional removal path. Prioritize posts, not commenters. Do not store commenter identifiers by default.
- Communications on behalf of the owner: use the **specific approved message and recipient(s)**. Verify the role of any contact channel; do not confuse research-only access programmes with general platform support. Sending is an external side effect.

## Vercel Hobby deployment budget: mandatory workflow (2026-11-23)

**Hard free-tier limit: 100 deployments per rolling 86,400 seconds (24 hours), account/team scoped.** This covers deployments created by Git pushes and manual redeploys; do not assume a midnight reset or that an individual PR has its own budget. Official limits: https://vercel.com/docs/limits. The failed preview deployment on 2026-11-23 returned HTTP 402 `api-deployments-free-per-day` and `Retry-After: 86400`. Exact unlocking time was not supplied; retry **no earlier than 2026-11-24 evening (Asia/Jerusalem)**, confirming that the quota is actually available. Some community reports document delayed/inaccurate reset signals. Never upgrade or pay to bypass this without a new owner approval.

**Do not create one deployment per commit.** Prefer focused batches of code/doc changes, then local/CI tests; create or redeploy a Preview **only at a deliberate milestone** after checks pass. Minimize even docs-only pushes to linked branches because Git integration can automatically deploy every push. Check the team deployment count/quota before triggering a build and avoid repetitive retries. If possible, aggregate related file changes into a single Git commit/push. Do not silently alter Vercel build/deploy settings to suppress deployments: such a change requires separate review.

Current continuation: check GitHub CI for the latest PR #10 SHA, then perform authenticated mobile/role QA and author/removal appeal E2E in the isolated Preview. Do not repeat setup already verified. Do not trigger redeploys for routine documentation commits. Production and `main` remain untouched.

## Engineering and QA

- Stack: Astro 6, TypeScript, scoped component CSS, self-hosted Fontsource fonts, Vercel Hobby, GitHub Actions; no paid/new services without consent.
- Inspect the latest source, logs and screenshots before changing behavior. Avoid hardcoded demo-specific assumptions in new data-processing features.
- Run `npm run check`, `npm run lint`, `npm run build`, `npm run test:e2e`, `npm run check:contrast` for code changes. The Vercel adapter in draft PR #10 does not support `astro preview`: Playwright starts `astro dev`; the production build is checked separately. Report genuine run URLs/results instead of assuming green.
- Browser test matrix: 7 routes × 3 screen widths × 2 themes, screenshots as Actions artifact. Treat visual approval as owner-provided, not proof of pixel-level diff.
- Current `site-ci.yml` covers `feat/**` and PRs, not a standalone push to `main`; do not claim main was separately CI-tested without evidence.
- Update `STATUS.md` at the end of substantial changes: completed, verification links, known gaps, next action, approval boundaries. Keep it under 8 KB and in Russian; keep engineering/agent documentation in English.
