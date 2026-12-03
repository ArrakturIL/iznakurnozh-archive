# Archive CI and build economy

## Gates

- PR #23 is refreshed against the published #42 baseline. The old draft status and branch-deletion recommendations were not reapplied.
- A normal application PR run uses Chromium. The existing Firefox and WebKit fixture matrix also runs on main application pushes, a PR becoming ready, or a PR carrying the full-e2e label. The base-commit stamp screenshot run is reserved for full PR runs. Drafts still get the ordinary application checks. Adding a different label does not cancel a running check.
- GitHub still starts a cheap, named workflow for docs-only changes. It skips the expensive verify job without making a required check wait for a workflow that never started. An unknown diff, ambiguous merge-base, empty diff, or explicit request for the full PR matrix does not skip application checks.
- Vercel compares the current commit with VERCEL_GIT_PREVIOUS_SHA, the last successfully deployed commit for that branch. A first build, manual replay of the same commit, missing history, or divergent history builds normally. A mixed push is never skipped merely because its last commit touches docs. Skipping a build is not proof that it costs no deployment quota.
- npm tarballs and Playwright downloads are cached by platform and relevant version/tier; Playwright system dependencies are still installed. Compare real cold/warm timings before keeping any slower cache.

## Timing and evidence

Baseline: [#42 Site CI](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/47063121428), 3m22s elapsed (not billed minutes), before these changes. A normal, cold code PR removes two browser targets and the base stamp comparison; a docs-only PR avoids package install, build and browser checks entirely. Measure observed PR, full and docs-only runs separately when available. Do not report an estimated saving as observed.

The release-scope tests use disposable Git histories and verify docs-only, mixed multi-commit, missing/divergent base, PR merge-base and source-to-docs renames. No data, secrets, GitHub settings or Vercel project settings are changed by this patch. Production deployment and merge are separate gates.

References: [GitHub job conditions](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-jobs-with-conditions), [Vercel ignored build step](https://vercel.com/kb/guide/how-do-i-use-the-ignored-build-step-field-on-vercel), [Vercel deployed SHA](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_git_previous_sha), [Playwright CI](https://playwright.dev/docs/ci).
