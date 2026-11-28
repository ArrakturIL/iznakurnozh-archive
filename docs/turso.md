# Turso: evaluation and access setup

> **Обновление 28.11.2026:** ниже сохранён исторический план и устаревшие утверждения о том, что production не изменён. Фактически backend из PR #10 уже слит в main, production Turso имеет миграции 0001–0003, а регистрация на публичном сайте сейчас завершается 503 из-за неустановленной причины ошибки соединения приложения с Turso. См. [актуальный STATUS](../STATUS.md) и [передачу инцидента Claude](production-auth-incident-2026-11-28.md). Не считать отсутствие email-подтверждения причиной текущего отказа. Секреты не раскрывать.


Status: **Turso selected and initial database provisioned; backend integration not yet implemented**.
Last reviewed: **2026-11-23**.
The owner explicitly approved first database creation and documentation synchronization on 2026-11-23. Future SQL schema migrations, production data writes, app credentials, schedules or paid services still need specific approval.

## What Turso is

[Turso](https://turso.tech/what-is-turso) provides SQLite-compatible databases, including a managed cloud service. It is a candidate for storing normalized article text and metadata if the GitHub JSON-file approach eventually becomes difficult to maintain. It is **not yet** part of the public site's data path.

The [Free plan](https://turso.tech/pricing), checked on 2026-11-23, advertises:

| Resource | Free plan |
| --- | --- |
| Databases | 100 |
| Storage | 5 GB |
| Rows read | 500 million/month |
| Rows written | 10 million/month |
| Sync | 3 GB/month |

These are provider terms, not guaranteed permanent allowances. Recheck before a migration. Storage space is not a substitute for an archive-media/object store: large WACZ captures, images, and videos need a separate capacity plan. Never assume an ongoing free plan can absorb an unbounded archive.

## Project decision and boundaries

The original design used GitHub JSON as the content datastore. On 2026-11-23 the owner chose **Turso as the database for the next backend phase** and approved its creation. The website is still static with fictional demo records; no data adapter, auth provider, schema or imports have been implemented. The old capture limitations remain unchanged.

- The first empty database was explicitly authorized and created. Do not create additional databases, tables, import records, run migrations, or edit production data without a fresh specific approval.
- Do not merge to `main`, deploy to production, create/change secrets, or set scheduled workflows without specific approval.
- No automated Facebook collection is authorized. Connecting a database does not change the capture restrictions in the project specification.
- The database name and hostname are known (below). No application token, schema, query layer, SSR deployment or object-storage solution has been configured.

## Access channel A: direct ChatGPT MCP

The owner connected the official hosted Turso MCP service to ChatGPT:

```text
https://mcp.turso.ai/mcp
```

This is a separate OAuth-based connection: it does **not** read the GitHub Actions secret. Before provisioning, MCP returned `{"databases":[]}`. After provisioning, a fresh MCP list/get confirmed the new `iznakurnozh-archive` database. Do not confuse a Turso **Platform API token** (organization management) with a **database access token** (application SQL).

The official [Turso MCP integration](https://github.com/tursodatabase/turso-mcp/blob/main/codex/README.md) explains its remote MCP and OAuth model. Availability of MCP tools may vary by ChatGPT client or conversation. A working MCP connection alone does not imply approval to modify resources.

## Access channel B: GitHub Actions

Repository: `ArrakturIL/iznakurnozh-archive`

Workflow: [`.github/workflows/turso-check.yml`](../.github/workflows/turso-check.yml)

Setup performed on 2026-11-23:

1. Owner created a Turso **Platform API token** in Turso and stored it as the GitHub repository Actions secret `TURSO_API_TOKEN`. **Never copy the token to issues, commits, docs, logs, or chats.**
2. A manual/push-triggered read-only check was added on branch `chore/turso-connection-check`, initially commit `cb6fbf01b13e0cc143a76e1b2f55d217f7d8c8c3`.
3. First run failed because the JSON check expected `{"organizations":[...]}`, whereas the API returned an array; error: `jq: Cannot index array with string "organizations"`.
4. Commit `62becf8f775d0ca37fe2c81a5692c19f2a66b7db` fixed the parser to validate that the response is a JSON array.
5. GitHub Actions run [#45213388403](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45213388403) was independently checked: read-only Turso API access **success**.

The workflow:

- uses `workflow_dispatch` and an additional `push` trigger limited to the **`chore/turso-connection-check`** branch and its workflow file;
- runs with GitHub `contents: read` permission and a three-minute job timeout;
- reads `TURSO_API_TOKEN` from GitHub Actions secrets at runtime;
- issues an authenticated, read-only `GET https://api.turso.tech/v1/organizations`;
- validates the result with `jq -e 'type == "array"'`;
- prints only `Turso API connection: OK` on success, not the token or response body.

This verifies platform API authentication and the read endpoint. **It does not test a connection to a specific database, SQL execution, or database permissions**. None is needed for this check.

### Running and troubleshooting

Open [Turso Connection Check](https://github.com/ArrakturIL/iznakurnozh-archive/actions/workflows/turso-check.yml) in GitHub Actions. Select a run and inspect the `check` job. If manually dispatching, select a branch on which GitHub exposes that workflow. Interpret outcomes:

- `Turso API connection: OK`: the API token worked for the organizations listing.
- `TURSO_API_TOKEN is not configured`: secret is missing or unavailable in the run context.
- HTTP 401/403: verify the Turso Platform API token and its permissions, without exposing its value.
- `jq` parsing error: inspect the **shape/status** of the response safely; do not dump credentials.

GitHub Actions is an **indirect** access path: future operations require an explicitly designed workflow. It is not an unrestricted SQL console for the assistant. The MCP and Actions channels use different authentication and may fail independently.

### Security and maintenance

- `TURSO_API_TOKEN` is a **platform-level credential**, potentially broader than a single-database token. Restrict its scope where supported and rotate/revoke it in Turso if compromised.
- Do not enable write operations through the connection-check workflow. Use separately reviewed workflows and least-privilege credentials for any later database actions.
- The current push trigger is intentionally branch-specific. Do not infer that it will execute on `main` after merge without changing and approving the trigger.
- If the token is rotated, the GitHub repository secret must also be updated by an authorized person.
- GitHub secret configuration is not included in the repository; a new clone alone cannot recreate it.

## Initial database provisioned (2026-11-23)

The owner explicitly authorized the initial empty database on the free plan. The direct MCP database-create tool initially failed because Turso requires a **group**; even explicit group `default` failed because the account had no group yet. Provisioning therefore used the existing GitHub Actions `TURSO_API_TOKEN` to create the first organization group and the database through the official Turso Platform API. No new secret was created or exposed.

- **Database:** `iznakurnozh-archive`
- **Engine:** libSQL / SQLite-compatible
- **Group:** `default`
- **Primary region:** `aws-eu-west-1` (Ireland)
- **Hostname:** `iznakurnozh-archive-arrakturil.aws-eu-west-1.turso.io`
- **Turso plan:** `starter`, `overages=false` (Free plan; confirmed from the API and Turso's published plan docs)
- **Evidence:** [one-time provisioning workflow success #45218443465](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45218443465), plus Turso MCP `list_databases` and `get_database` succeeding after creation.
- **Security:** the one-time workflow file was removed from its isolated branch after success; the pre-existing read-only connection check is retained as a diagnostic. The `TURSO_API_TOKEN` secret is **platform-scoped** and must not be placed in Vercel application env or client-side JS.
- **Data status:** empty database; no tables, no user accounts, no production article data, no DB application token, no Astro server endpoints.

The provider/service is now chosen for backend planning; its concrete application integration, auth, role model, permissions, migrations, backups and deployment configuration are separate future changes.

## What remains undecided

Before enabling production writes, define and review schema, secure authentication/session handling, role permissions, rate limits, file/media storage, ingestion/backup strategy, author-removal process, indexing/search, free-tier usage budget, and migration/rollback path. The presence of an empty database is **not** proof of a working backend.

## Primary references

- [Turso: What is Turso?](https://turso.tech/what-is-turso)
- [Turso pricing](https://turso.tech/pricing)
- [Official Turso hosted MCP repository / OAuth notes](https://github.com/tursodatabase/turso-mcp/blob/main/codex/README.md)
- [GitHub Actions secrets documentation](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)
- [Current repository workflow](../.github/workflows/turso-check.yml)
