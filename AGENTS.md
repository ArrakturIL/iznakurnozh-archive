# Agent rules — Изнакурнож Archive

Read first. English, telegraphic. Owner-facing docs are Russian. History before 04.12.2026: `docs/history/`.

## Docs map
- `STATUS.md` — canonical current state, Russian, ≤8 KB, no history/logs. Update after every verified change.
- `BACKLOG.md` — the only backlog. Owner-named items only.
- `docs/qa/*` — evidence per release. `docs/history/*` — archived notes; never act on their status claims.
- Before work: reconcile docs with artifacts (git log, PRs, CI, Vercel deployment, live site). Artifacts win; fix the doc.

## Project
- Archive of public author posts from FB group «Изнакурнож». Theme: Strugatsky, «Понедельник начинается в субботу» (НИИЧАВО).
- Stack: Astro 6 SSR, TypeScript, scoped CSS, Vercel Hobby, Turso/libSQL, GitHub Actions (repo public since 01.12.2026). Free tiers only.
- Production: https://iznakurnozh-archive.vercel.app. Vercel team `nemo-3e05` (`team_ynFSiFSGcSfYPrZV4khg4JK8`), project `prj_PzHQsegyf1HMnC5fq2ctGFiRFVX7`.
- Turso: Production `iznakurnozh-archive`, Preview `iznakurnozh-preview-test`. Separate tokens per environment. All secrets live in Vercel env only.
- Production holds published archive content. Do not treat it as an empty or disposable test database.

## Approval boundary (per action, per chat, never permanent)
Need a fresh explicit owner OK for the specific action:
- merge to `main` / production deploy / promote;
- any Production DB write, migration or deletion;
- secrets/env changes, schedules, paid quotas, new external services;
- deleting branches or data, rewriting history.
An OK given in one chat or to one agent does not carry over. Branches, PRs, CI, local runs and Preview inspection are always fine.

## Hard rules
- No automated Facebook collection or access to content (HTML, Graph, mobile, CDN, browser automation, cookies). Sole exception approved 20.12: when an authenticated member explicitly pastes a profile share URL in «Посты из группы», one anonymous, rate-limited HTTPS GET to the fixed Facebook share endpoint may read the Location header. Do not follow it, read HTML, use sessions, retry in the background, or enable this in imports. Collection path is undecided (see BACKLOG).
- Never print, store or request secret values; never decrypt env values.
- Minimize personal data. Raw exports with personal data never go into this public repo.
- `design/mockup-v1/` is frozen.
- Design rules: no underlined links (global `a{text-decoration:none}` + `tests/no-underline.spec.ts`); same action looks the same everywhere (shared Button/ButtonRow/TextLink/FolderTab/SegmentedControl/Field); no horizontal scroll strips; no dropdowns where not needed; no horizontal page overflow at 375px.
- Buttons (owner, 23.12): reuse `Button` and `ButtonRow`; pages never style, size or lay out buttons themselves. Held by `tests/backend/button-layout.test.mjs` (source) and `tests/fixtures/buttons.e2e.ts` (every page × role × state × width). New page or new state with buttons → add it to that list in the same PR.
- Role keys `user|moderator|admin|superuser` stay. Owner will propose new role labels himself; do not rename. Known debt for that change: `src/server/media-service.ts` `serveMedia` hardcodes staff roles in SQL instead of permission `article:review`.

## Workflow
- Branch → PR → CI green → owner OK → squash-merge. New tests go into CI (`.github/workflows/site-ci.yml`) in the same PR.
- Production releases ship ONLY in batches (owner rule, 2026-12-21, Vercel limits): never deploy a single change on its own. Collect at least a couple of ready changes, combine them (including other agents' ready PRs) into one batch PR, squash-merge once = one production deployment. At least 30 minutes between deployments. A lone ready change waits for the next batch. Each release still requires a fresh explicit owner OK.
- Bugs: evidence → failing test → fix. Fix the whole class, not one instance.
- Tests are behavioural through real entry points; storage is real SQLite (file or in-memory libSQL), never mocked SQL strings.
- Full implementations, no placeholders or hardcoded special cases. Do not invent APIs/flags; verify in docs or by probe.
- "code exists" ≠ "CI green" ≠ "merged" ≠ "in production" ≠ "accepted live". Report only what was verified.
- Checks for code changes: `npm run check`, `npm run lint`, `npm run build`, backend `node --experimental-strip-types --test tests/backend/*.test.mjs`, Playwright (`npm run test:e2e`, stamp fixture `node tests/fixtures/run-stamp-e2e.mjs`), `npm run check:contrast`.
- Do not commit local dev hacks (e.g. `file:` DB URL patch in `src/server/db.ts`), `__pycache__`, screenshots or evidence binaries.

## Migrations
- Files `db/migrations/NNNN_name.sql`, additive, each ends with `INSERT INTO schema_migrations(version)`.
- Test on a fresh DB and on a seeded copy. Add the migration to the e2e fixture list in `tests/fixtures/run-stamp-e2e.mjs`.
- Apply Preview → Production only with owner OK. Code must tolerate the table missing until the migration is applied.
- Apply via GitHub Actions workflow «Turso migration» (`.github/workflows/turso-migrate.yml`, manual dispatch: migration, target preview|production, mode check|apply). It mints a 10-minute DB token from the `TURSO_API_TOKEN` Actions secret, prints before/after markers, table/article counts and rubrics; refuses unknown files; re-runs are no-ops. Order: check preview → apply preview → apply production, each only with the owner's OK for that migration. Claude never sees DB credentials and never extracts them from Vercel or elsewhere. 0011/0012 were applied by GPT by hand.
- Same workflow, task `purge-test-account`: removes one disposable account whose login starts with `proverka-`, with everything it created. `check` rolls back and shows exact counts. Refuses if the account published, claimed or reviewed anything outside its own data. Owner OK per use.
- Same workflow, task `purge-articles`: permanently deletes named articles (`<article id>=<Facebook post number>`, both must match) through the site's own `permanentlyDeleteArticle`. Owner OK per use.

## Backup
- `.github/workflows/backup.yml` + `scripts/backup/`, owner doc `docs/backup.md`. Nightly production copy to the owner's Google Drive; `restore` writes only to a new database. The dump holds personal data: never upload it as an artifact, cache or commit, never print rows (logs are public).
- A new table is copied automatically. A table with only short-lived technical rows → add it to `TRANSIENT` in `copy-database.mjs`.

## Quotas
- Vercel Hobby: 100 deployments / rolling 24 h, team-wide. Automatic Vercel deployments run only for `main`; branch previews are disabled. Verify UI locally or with CI e2e tests. Batch commits. Docs-only changes skip builds via `vercel.json` `ignoreCommand` (`scripts/check-change-scope.mjs`).
- Vercel Hobby gives no API for bandwidth/function metrics (Observability query → 402). Runtime logs live 1 h; the site keeps its own capped error log (`server_errors`, migration 0012).
- Turso Free: watch storage and rows read/written in «Управление → Техника». Media cap 4 GB in `media_files`.
- GitHub Actions: free while public. Before making the repo private: CI must stay lean (concurrency cancel, docs paths ignored, Chromium on PR pushes).

## GPT
- Does research, QA, maintenance. Does not write or merge production code unless the owner assigns it.
- Tasks must be self-contained: goal, boundaries, sources/access, done criteria, report format (итог / доказательства / неизвестно / предложение / вне задачи).
- Its findings are re-verified before acting.

## Session end
Short STATUS update (what is live, what is open, next step) + handoff in the PR body.
