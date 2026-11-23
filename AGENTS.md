# Agent instructions — Изнакурнож Archive

## First read

1. Read `STATUS.md` (canonical **current** status), `README.md` and the original project task/design decisions before making changes.
2. Reconcile any status claims against GitHub branch/PR/CI records, deployed Vercel commit and actual site files. If they disagree, **artifacts win**; explicitly correct stale docs.
3. Work only within the owner's task. Report unrelated issues separately; do not silently expand scope.

## Current phase

The approved Astro 6 frontend is public at https://iznakurnozh-archive.vercel.app. Production has **three invented demo records** only; account pages remain nonfunctional and disabled. The owner chose Turso Free and provisioned an empty database. This production description must not be confused with draft backend work.

**Draft PR #10** on `feat/backend-schema-foundation` contains an unapplied SQL schema, Astro/Vercel server adapter, disabled-by-default auth/session endpoints, private article drafts, role administration and review/moderation. Four roles are `user`, `moderator`, `admin` and one `superuser` reserved for the verified owner. The owner account has not been bootstrapped. No real Turso writes, SQL app credential, production integration or live Facebook records have been authorized.

The draft now also has a staff dashboard (`/cabinet/admin`) with DB-based queue counters, an admin-only audit history (`/cabinet/audit`), and audited lower-tier user suspension/reactivation with session revocation. All privileged reads require active sessions and server-side role checks; no personal email/password/token fields enter staff dashboard responses. See `docs/admin-and-email-plan.md`. Email notifications are **not implemented or sent**: do not enable a new provider, API credentials, DNS, recurring jobs or SMTP service without a fresh owner-specific OK. Takedown claims remain stored in the private editorial queue independently of mail delivery.

**Publishing product requirement:** once an administrator/superuser gives final approval *and rights are verified*, the article must become publicly available without another editorial approval step. On draft PR #10, final approval with an explicit rights check now atomically sets `published` and writes staff verification and audit data. Published-only server reads and `/archive/p/[id]`, server-side catalogue search, public `/removal` request intake and staff takedown handling are implemented behind **separately disabled** flags `PUBLIC_ARCHIVE_ENABLED` and `TAKEDOWN_ENABLED`. Production still shows only demo data, and real rights verification, abuse throttling, search index/sitemap coverage and operational takedown policy remain release blockers. Do not represent draft code as enabled production functionality. See `BACKLOG.md` BL-002 and `docs/backend-plan-parked.md`.

Legacy documentation plan PR #8 is being consolidated into PR #10 to reduce open PRs. Inspect the branch and the actual repo before assuming it is merged. Repository branch deletion and merges to main require a fresh explicit owner OK.

Preserve the approved design source `design/mockup-v1/`. UI modifications require an owner request or a reported defect. Respect Russian UI copy and the established theme and terminal behavior. Work in feature branches; use draft PRs and CI evidence.

## Public API abuse throttling (draft PR #10)

The owner resumed backend work and asked for endpoint rate limiting as the first security task. A durable SQLite/Turso HMAC-hashed-IP limiter is implemented for registration (5/hour), login (20/15 min) and takedown intake (3/hour). It uses Astro adapter-provided `clientAddress`, never trusts arbitrary forwarded headers, and fails closed when the trusted client IP, `ABUSE_HASH_KEY` or database is missing. It returns HTTP 429 with Retry-After when exceeded. See `docs/abuse-protection.md`, its CI coverage, and the **unapplied** `rate_limit_buckets` table in `0001_initial.sql`. No production writes, secrets, migrations or releases are authorized. New PR #11 is **not** needed until PR #10 is actually merged; verify `main` artifacts before asserting that a PR was merged.

## Public visibility and bounded counter cleanup (2026-11-23)

The owner approved the follow-up work covering expired throttle-counter cleanup, offline load checks and preventing hidden/removed content from appearing publicly. The limiter now opportunistically deletes up to 100 **expired** counters with 1/64 sampling, without cron or production DB writes. Tests cover >200 expired buckets and a 400-request offline SQLite burst; neither is a production infrastructure load test. `ABUSE_HASH_KEY` remains unconfigured and requires a fresh explicit approval before deployment. See `docs/abuse-protection.md`.

Public SSR routes `/`, `/archive`, `/archive/p/[id]`, `/authors` and `/sitemap.xml` now derive live content from the common verified-published query; the old static demo article/author detail routes are SSR, 404/noindex in live mode. No-store headers prevent serving cached content from the app, but external search-engine copies remain outside its control. `tests/backend/public-visibility.test.mjs` covers published/hidden/removed/unverified read and sitemap behavior. Live author dossiers and pagination past 100 are still missing, and isolated live HTTP/database testing still needs permission. See `docs/public-visibility.md`. `main`, Turso production and Vercel production stay untouched.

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

Next session: after quota is confirmed available, trigger one branch-only Preview on `feat/backend-schema-foundation`; verify `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `ABUSE_HASH_KEY` are branch-scoped and test connection to isolated `iznakurnozh-preview-test`. Flags remain disabled by default, do not enable public registration until mail flows exist. No production deployment, `main` merge or production Turso modification without fresh approval. See `docs/preview-infrastructure.md` and `STATUS.md`.

## Engineering and QA

- Stack: Astro 6, TypeScript, scoped component CSS, self-hosted Fontsource fonts, Vercel Hobby, GitHub Actions; no paid/new services without consent.
- Inspect the latest source, logs and screenshots before changing behavior. Avoid hardcoded demo-specific assumptions in new data-processing features.
- Run `npm run check`, `npm run lint`, `npm run build`, `npm run test:e2e`, `npm run check:contrast` for code changes. The Vercel adapter in draft PR #10 does not support `astro preview`: Playwright starts `astro dev`; the production build is checked separately. Report genuine run URLs/results instead of assuming green.
- Browser test matrix: 7 routes × 3 screen widths × 2 themes, screenshots as Actions artifact. Treat visual approval as owner-provided, not proof of pixel-level diff.
- Current `site-ci.yml` covers `feat/**` and PRs, not a standalone push to `main`; do not claim main was separately CI-tested without evidence.
- Update `STATUS.md` at the end of substantial changes: completed, verification links, known gaps, next action, approval boundaries. Keep it under 8 KB and in Russian; keep engineering/agent documentation in English.
