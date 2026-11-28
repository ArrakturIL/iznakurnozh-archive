# Repository cleanup audit — 2026-11-23

Read-only comparison with `main` before any deletion. There were 14 branches total (including `main`). This report records only GitHub diff metadata; being "behind" means the branch has not received later `main` commits.

## Open PRs and documentation reconciliation

- [PR #10](https://github.com/ArrakturIL/iznakurnozh-archive/pull/10): the sole remaining open draft PR after cleanup. It holds the backend implementation and consolidated documentation.
- [PR #8](https://github.com/ArrakturIL/iznakurnozh-archive/pull/8): **closed unmerged** after `BACKLOG.md` and the Turso backend plan were copied and updated in PR #10. Original branch remains.
- [PR #9](https://github.com/ArrakturIL/iznakurnozh-archive/pull/9): previously closed unmerged. Its media backlog entry is now present in PR #10.
- No changes to `main` or production; closing a PR is not a merge.

## Branch inventory relative to main

| Branch | Ahead | Behind | Proposed treatment |
| --- | ---: | ---: | --- |
| `docs/post-release-handoff-2026-11-23` | 0 | 9 | Delete after explicit owner approval; history already in `main` |
| `docs/status-sync-2026-11-23` | 0 | 35 | Delete after approval; already in `main` |
| `docs/turso-adoption-and-database-2026-11-23` | 0 | 1 | Delete after approval; already in `main` |
| `feat/account-submission-frontend` | 0 | 22 | Delete after approval; already in `main` |
| `feat/site-pr-a-foundation` | 0 | 91 | Delete after approval; already in `main` |
| `feat/site-pr-b-pages` | 0 | 73 | Delete after approval; already in `main` |
| `feat/site-pr-c-completion` | 0 | 44 | Delete after approval; already in `main` |
| `docs/create-backlog-media-posts` | 1 | 0 | Entry copied to PR #10; delete only after owner approval and confirming PR #10 is preserved |
| `docs/turso-backend-roadmap-20261123` | 2 | 0 | Documents consolidated into PR #10; delete only after owner approval |
| `feat/backend-auth-primitives` | 7 | 0 | Separate implementation branch; changes integrated into PR #10, but check uniqueness before deletion and wait for owner approval |
| `chore/turso-initial-provision` | 4 | 8 | Historical DB provisioning branch; file comparison empty, but history diverges. **Keep pending workflow/audit review and explicit approval.** |
| `chore/turso-connection-check` | 3 | 41 | Historical workflow/documentation branch; compare shows differences in `.github/workflows/turso-check.yml` and `docs/turso.md`. **Keep pending deliberate review.** |
| `feat/backend-schema-foundation` | 79 | 0 | **Keep:** active PR #10 implementation, must not delete until review/merge |

Ahead/behind counts refer to the snapshot before the documentation consolidation and subsequent branch commits; the active PR changes continuously.

## Release and database verification

- Vercel latest production deployment: `dpl_Byjt1FHVuW1C8yAYzBQHydu2bVix`, status `READY`, `main` SHA `657fd08b3f2bc7d751cea04acbb08f3715e6d1ee` (PR #7 merge). Project domain `iznakurnozh-archive.vercel.app` verified.
- Turso `iznakurnozh-archive` exists in `aws-eu-west-1`. Fresh read-only `sqlite_master` query returned **0 tables/views**.
- Development PR #10: [last fully verified full CI #45237212017](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45237212017) before this documentation cleanup. New documentation commits require their own CI confirmation.

## Owner-gated operations

No `main` merge, production deploy, branch deletion, production Turso writes, secrets, or data deletion were performed as part of this audit. Project rules require explicit **action-specific "ок"** for every such operation. In particular, merging PR #10 into `main` will also trigger a Vercel production deployment via Git integration; this is not a documentation-only release.
