# Изнакурнож архив

A free, non-commercial, reading-first archive **site** for public writing from the Facebook group [«Изнакурнож»](https://www.facebook.com/groups/iznakurnozh).

**Public demo:** https://iznakurnozh-archive.vercel.app  
**Current project status:** [STATUS.md](STATUS.md)  
**Agent/contributor rules:** [AGENTS.md](AGENTS.md)

## What is live

The approved visual site, built with Astro 6, TypeScript and CSS. It includes a homepage, archive catalogue, article pages, author directory and dossiers, project information and 404 page, responsive layout, light/dark themes, and working demo search and filters. The account frontend also includes sign-in, registration, a personal cabinet and manual article entry.

**All three posts and authors are fictional demonstration data.** The site does not currently publish real Facebook material or collect it automatically. **Sign-in, registration and article submission are frontend-only:** their submit buttons are disabled and no credentials, email addresses or articles are saved. Do not mistake the visual demo for a functioning ingestion or authentication pipeline.

## Running locally

Requires Node.js 22.12+.

```bash
npm install --no-audit --no-fund
npm run dev
```

Build and quality checks:

```bash
npm run check
npm run lint
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
npm run check:contrast
```

Playwright starts an Astro **preview of the built `dist/`**. Run `npm run build` before `npm run test:e2e`. The visual suite saves route screenshots to `test-results/visual/` (7 routes × 3 widths × 2 themes). GitHub Actions also uploads screenshots as run artifacts.

The CI workflow currently triggers on `feat/**` pushes and pull requests. It does **not** independently run on pushes to `main`; see [STATUS.md](STATUS.md).

## Repository map

- `src/pages/` — static site routes, including `archive/[inv].astro` and `authors/[slug].astro`.
- `src/components/`, `src/styles/`, `src/tokens/` — approved UI implementation.
- `src/pages/login.astro`, `register.astro`, `cabinet/` — guest-safe account and manual entry interfaces; no functioning backend yet.
- `src/lib/demo-posts.ts` — three fictional sample records, **not Facebook data**.
- `src/lib/site.config.ts` — reserved contact settings; removal-request handling is **not yet operational**.
- `design/mockup-v1/` — original design export, retained unchanged.
- `tests/` — browser, accessibility, behavior and visual smoke tests.
- `.github/workflows/site-ci.yml` — site CI.

## Scope and safeguards

The owner approved the existing public visual site and the subsequent account/frontend release. The owner has selected **Turso Free** and approved creation of the initial empty libSQL database. Backend/API integration is not yet implemented. See [Turso runbook](docs/turso.md). Importing WACZ, processing real posts, author-consent handling, Pagefind indexing and any working backend remain future work. See [the parked backend plan](docs/backend-plan-parked.md) and [skill/rule index](docs/skills-index.md).

Automated browsing or scraping of Facebook is **out of scope and prohibited** without Meta authorization. An eventual capture process must comply with the project's original architecture and the owner's approval.

The site runs on the existing free GitHub + Vercel Hobby stack. Changes to `main`, production deploys, production data, secrets, schedules, paid quotas, service additions and deletions require **fresh, action-specific owner approval**. Past release approval is not blanket permission. Work in a feature branch and PR by default.

See [STATUS.md](STATUS.md) for the current deployment and data state, and [docs/turso.md](docs/turso.md) for database infrastructure and security boundaries.
