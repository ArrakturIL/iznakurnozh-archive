# Technical dashboard: data sources and access

The technical dashboard is a server-rendered page at `/cabinet/tech`, accessible
only to the active owner (the `superuser` role). It refreshes on demand with
private/no-store responses and no background traffic, writes or
extra services. It does not expose an API, raw logs, database rows or secrets.

## Available without more credentials

| Item | Measurement |
|---|---|
| Running release | Vercel environment and commit SHA from [system variables](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_git_commit_sha), not the branch's latest commit. Missing local values are reported as unknown. |
| Database | SQLite page count × page size, reusable pages, latest recorded migration and counts in the archive's 22 known tables. Logical database size is not billed storage. Read queries only; the page-count query was checked against the isolated Preview Turso database. |
| Illustrations | Active bytes and files vs. the application's 4 GB upload cap (same filter as uploads). Deleted rows' retained payload is shown separately, not counted against the application cap. |
| GitHub Actions | Direct link to the project's checks. [Standard runners are free for public repositories](https://docs.github.com/en/actions/concepts/billing-and-usage). This is not a live GitHub billing counter and does not apply if the repository becomes private or starts using billed runners. |

## Turso database usage

The owner-only server page reads [Database Usage](https://docs.turso.tech/api-reference/databases/usage.md)
for the production archive database, from the start of the current UTC calendar
month to the snapshot time. It shows the API totals for storage and rows read and
written, not organization allowance or its billing cycle. A true zero is shown as
zero; unavailable values stay unknown. Failures do not affect the local metrics.

Configure `TURSO_USAGE_API_TOKEN` as a sensitive server variable in Vercel
**Production only**, using a permanent Turso Platform API token scoped to the
archive group with `read` only. Do not reuse or modify `TURSO_AUTH_TOKEN`.
Preview and local development do not call the provider, even if this variable
is accidentally present. No background job or new dependencies. The first
approved production release with the variable should compare the metrics with
Turso for the same database and date range; tests use example responses.

## Remaining provider integration, not yet configured

| Widget | Data and credential needed |
|---|---|
| Vercel deployments / rolling day | [List Deployments](https://vercel.com/docs/rest-api/deployments/list-deployments), authenticated with a credential that can read the team's deployments. Vercel documents [Deployment read](https://vercel.com/docs/integrations/install-an-integration/manage-integrations-reference) for integrations; choose read-only access and verify team coverage before storing a credential. Use a team-wide, paginated rolling 86,400-second window to compare to the [Hobby cap](https://vercel.com/docs/limits), not only this project's releases. Project-only access gives a project count, not remaining team quota. |
| Vercel runtime errors | [Deployment runtime logs endpoint](https://vercel.com/docs/rest-api/logs/get-logs-for-a-deployment) with project/deployment log read access. Read-only integration access to runtime logs (not build logs) has not yet been verified. [Hobby retains one hour and up to 4,000 rows](https://vercel.com/docs/logs/runtime). A short historical count must not be presented as a daily total. A longer local history would need a separately approved capped aggregate of sanitized error categories, not raw logs. |
| Vercel transfer / plan spend | The [Hobby included allowance](https://vercel.com/docs/limits) is not actual usage. No documented Hobby project endpoint for a full account-level usage meter was verified. Use the provider dashboard until an appropriate supported read route is confirmed; do not scrape private UI. |
| Turso allowance and billing-cycle totals | [Organization Usage](https://docs.turso.tech/api-reference/organizations/usage.md) needs an organization-level read scope, wider than a group-scoped credential. Do not give the archive the broader scope by default: it extends beyond usage. Follow the returned billing cycle, do not assume calendar-month reset. [Turso scope guidance](https://docs.turso.tech/cli/auth/api-tokens/mint). |

Do not widen token scopes or change plans. Before
adding any Vercel credential, verify a read-only integration scope instead of
putting a broad personal access token in the app. In a later approved phase,
display the source, time window, sample time and unavailable/stale state for each
provider metric. Return totals only. Do not substitute an unavailable metric with
zero or imply that partial log retention is complete history.
