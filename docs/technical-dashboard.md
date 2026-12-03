# Technical dashboard: data sources and access

The technical dashboard is a server-rendered page at `/cabinet/tech`, accessible
only to the active owner (the `superuser` role). It refreshes on demand with
private/no-store responses and no background traffic, writes or
extra services. It does not expose an API, raw logs, database rows or secrets.

## Verified production checkpoint (04 Dec 2026, Israel)

- PR #45 released the owner-only dashboard; [PR #46](https://github.com/ArrakturIL/iznakurnozh-archive/pull/46) released production diagnostics and the Vercel counter code. Full Site CI passed for #46. Production runs `c2e72a3`; home responds 200, guest to `/cabinet/tech` responds 403.
- Turso: an authenticated production visit produced the safe category `payload`. This means a successful HTTP response could not be parsed as JSON with at least one recognized non-negative integer metric under `database.total`. The result does not distinguish non-JSON, absent/null fields or an unexpected shape/type. Diagnose the real response via an authorized read-only path, retaining only field names/types and status. Do not log the response body, reissue a key, widen access or report that Turso is fixed.
- Vercel: no read-only installation or deployment-counter credential is configured. A private integration form with Deployments: Read was inspected, not saved. Its support contact is marked public, and registration also requires agreement and an OAuth installation flow. Do not publish a contact or substitute a broad personal token. Transfer and function errors currently link out.
- Reference design: [Regional Watch collectors](https://github.com/ArrakturIL/regional-osint-feeds/blob/main/docs/architecture/collectors.md) collect Cloudflare metrics separately via an authorized job and retain timestamped aggregates in private D1. Its dashboard reads the snapshot and shows limits, history and freshness. Take the snapshot/display pattern, not Cloudflare-specific APIs or credentials. For the archive, confirm each supported provider source and label its scope and window; a missing figure is never zero. A collector or schedule would be a separate owner decision.

## Available without more credentials

| Item            | Measurement                                                                                                                                                                                                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Running release | Vercel environment and commit SHA from [system variables](https://vercel.com/docs/environment-variables/system-environment-variables#vercel_git_commit_sha), not the branch's latest commit. Missing local values are reported as unknown.                                              |
| Database        | SQLite page count × page size, reusable pages, latest recorded migration and counts in the archive's 22 known tables. Logical database size is not billed storage. Read queries only; the page-count query was checked against the isolated Preview Turso database.                     |
| Illustrations   | Active bytes and files vs. the application's 4 GB upload cap (same filter as uploads). Deleted rows' retained payload is shown separately, not counted against the application cap.                                                                                                     |
| GitHub Actions  | Direct link to the project's checks. [Standard runners are free for public repositories](https://docs.github.com/en/actions/concepts/billing-and-usage). This is not a live GitHub billing counter and does not apply if the repository becomes private or starts using billed runners. |

## Turso database usage

The owner-only server page reads [Database Usage](https://docs.turso.tech/api-reference/databases/usage.md)
for the production archive database, from the start of the current UTC calendar
month to the snapshot time. It shows the API totals for storage and rows read and
written, not organization allowance or its billing cycle. A true zero is shown as
zero; unavailable values stay unknown. Failures do not affect the local metrics. The owner-only panel shows a safe
failure category (HTTP status, timeout, connection or malformed response);
it never shows the response body, exception text, or token. The same category
and, if relevant, HTTP status appear in the private Vercel runtime log.

Configure `TURSO_USAGE_API_TOKEN` as a sensitive server variable in Vercel
**Production only**, using a permanent Turso Platform API token scoped to the
archive group with `read` only. Do not reuse or modify `TURSO_AUTH_TOKEN`.
Preview and local development do not call the provider, even if this variable
is accidentally present. No background job or new dependencies. The first
approved production release with the variable should compare the metrics with
Turso for the same database and date range; tests use example responses.

## Vercel deployments: server-side, read-only

Configure `VERCEL_DEPLOYMENTS_READ_TOKEN` as a sensitive Production-only variable
**after separate owner approval**. Use an installation token from a Vercel
integration with [Deployment: Read](https://vercel.com/docs/integrations/install-an-integration/manage-integrations-reference),
not a personal access token. Verify that its installation covers all projects
in the archive team's account before interpreting the number as team-wide.
Without that validation the panel labels the result as deployments visible to
the integration, not the team's remaining quota.

Each owner refresh reads a rolling 24-hour window via
[List Deployments](https://vercel.com/docs/rest-api/deployments/list-deployments),
without a project or target filter. Pagination is bounded to five requests
and a shared five-second deadline; failures never become zero or partial counts.
Preview never sends a provider request. Before sign-off compare the live
snapshot with the Vercel team's deployment list for the same window.

## Other provider metrics

| Widget                                   | Data and credential needed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel runtime errors                    | [Deployment runtime logs endpoint](https://vercel.com/docs/rest-api/logs/get-logs-for-a-deployment) with project/deployment log read access. Read-only integration access to runtime logs (not build logs) has not yet been verified. [Hobby retains one hour and up to 4,000 rows](https://vercel.com/docs/logs/runtime). A short historical count must not be presented as a daily total. A longer local history would need a separately approved capped aggregate of sanitized error categories, not raw logs. |
| Vercel transfer / plan spend             | The [Hobby included allowance](https://vercel.com/docs/limits) is not actual usage. No documented Hobby project endpoint for a full account-level usage meter was verified. Use the linked provider dashboard until an appropriate supported read route is confirmed; do not scrape private UI.                                                                                                                                                                                                                   |
| Turso allowance and billing-cycle totals | [Organization Usage](https://docs.turso.tech/api-reference/organizations/usage.md) needs an organization-level read scope, wider than a group-scoped credential. Do not give the archive the broader scope by default: it extends beyond usage. Follow the returned billing cycle, do not assume calendar-month reset. [Turso scope guidance](https://docs.turso.tech/cli/auth/api-tokens/mint).                                                                                                                  |

Do not widen token scopes or change plans. Before
adding any Vercel credential, verify a read-only integration scope instead of
putting a broad personal access token in the app. For further metrics, display the source, time window, sample time and unavailable/stale state. Return totals only. Do not substitute an unavailable metric with
zero or imply that partial log retention is complete history.
