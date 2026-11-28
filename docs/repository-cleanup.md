# Repository cleanup — 2026-11-29

Owner-requested tidy-up by Claude. Method: for each branch, files changed since its merge-base with `main` were compared with `main` (`git diff main <branch> -- <files>`). "In main" = every changed file identical in `main`, or `main` contains strictly more (later) work on the same files.

## Done
- Closed PRs #15, #16, #17, #18, #19, #20, #21 with a comment: all content already in `main` via release PR #22 (`859a3aa`). Closing is reversible.
- Not done: archive tags and branch deletion — the agent's GitHub proxy forbids ref writes (HTTP 403 / push refused). Owner deletes in GitHub UI.

## Branch inventory (snapshot 2026-11-29)
| Branch | Status | Recommendation |
|---|---|---|
| `release/production-author-profile-20261128` | merged (#22) | delete |
| `feat/backend-schema-foundation` | merged (#10) | delete |
| `fix/auth-registration-runtime-diagnostics` | merged (#14) | delete |
| `docs/production-auth-incident-handoff-20261128` | closed #15, files identical to main | delete |
| `fix/register-validation-before-rate-limit` | closed #16, identical | delete |
| `chore/remove-auth-health-enable-main-ci` | closed #17, main is newer | delete |
| `chore/retire-inactive-demo-site` | closed #18, main is newer | delete |
| `feat/author-profile` | closed #19, main is newer | delete |
| `feat/author-profile-ui` | closed #20, main is newer | delete |
| `fix/header-layout-consistency` | closed #21, identical | delete |
| `feat/cabinet-redesign`, `feat/cabinet-staff-redesign`, `feat/article-appeals-and-restoration` | pre-#10 work, superseded by #10 (main newer on all differing files) | delete |
| `feat/backend-auth-primitives`, `docs/create-backlog-media-posts`, `docs/turso-backend-roadmap-20261123` | 2026-11-23 work, consolidated into #10 | delete |
| `chore/turso-connection-check`, `chore/turso-initial-provision` | historical Turso provisioning; `turso-check.yml` exists in main | delete (history stays in closed runs) |

How to delete: GitHub → repository → Branches → trash icon next to each branch (for closed PRs also the «Delete branch» button on the PR page; GitHub lets you restore those). Keep `main`.

## Preventing the mess again
- One feature = one branch = one PR; release via a single PR, not several parallel ones with the same files.
- Every push to any branch triggers a Vercel preview deploy; Hobby has a daily deployment cap. `vercel.json` `ignoreCommand` skips builds when only `*.md`, `docs/`, `design/` changed. Batch commits; avoid push-per-edit.
- Delete a branch right after its PR is merged or closed.
