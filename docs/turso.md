# Turso: evaluation and access setup

Status: **connected for evaluation, not adopted as the archive datastore**.
Last reviewed: **2026-11-23**.
Owner approval is required before creating a database, changing the archive architecture, writing production data, adding schedules, or enabling paid services.

## What Turso is

[Turso](https://turso.tech/what-is-turso) provides SQLite-compatible databases, including a managed cloud service. It is a candidate for storing normalized article text and metadata if the GitHub JSON-file approach eventually becomes difficult to maintain. It is **not** currently part of the public site's data path.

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

The approved starting design remains human-collected WACZ -> GitHub -> normalized JSON/media -> static Astro/Vercel site. GitHub remains the working implementation; **no migration to Turso has been approved**. Turso was connected as a potential future option and as an integration experiment.

- Do not create databases or tables, import records, run migrations, or edit production data without the owner's specific approval.
- Do not merge to `main`, deploy to production, create/change secrets, or set scheduled workflows without specific approval.
- No automated Facebook collection is authorized. Connecting a database does not change the capture restrictions in the project specification.
- No database endpoint, database name, schema, application query layer, or object-storage solution has been selected.

## Access channel A: direct ChatGPT MCP

The owner connected the official hosted Turso MCP service to ChatGPT:

```text
https://mcp.turso.ai/mcp
```

This is a separate OAuth-based connection: it does **not** read the GitHub Actions secret. The assistant successfully called the Turso tool to list databases during setup; at that moment the result was `{"databases":[]}`. That observation is a point-in-time result, not an assertion about future account contents.

The official [Turso MCP integration](https://github.com/tursodatabase/turso-mcp/blob/main/codex/README.md) explains its remote MCP and OAuth model. Availability of MCP tools may vary by ChatGPT client or conversation. A working MCP connection alone does not imply approval to modify resources.

## Access channel B: GitHub Actions

Repository: `ArrakturIL/iznakurnozh-archive`

Workflow: [`.github/workflows/turso-check.yml`](../.github/workflows/turso-check.yml)

Setup performed on 2026-11-23:

1. Owner created a Turso **Platform API token** in Turso and stored it as the GitHub repository Actions secret `TURSO_API_TOKEN`. **Never copy the token to issues, commits, docs, logs, or chats.**
2. A manual/push-triggered read-only check was added on branch `chore/turso-connection-check`, initially commit `cb6fbf01b13e0cc143a76e1b2f55d217f7d8c8c3`.
3. First run failed because the JSON check expected `{"organizations":[...]}`, whereas the API returned an array; error: `jq: Cannot index array with string "organizations"`.
4. Commit `62becf8f775d0ca37fe2c81a5692c19f2a66b7db` fixed the parser to validate that the response is a JSON array.
5. Owner reported the subsequent GitHub Actions run **working**. The assistant did not independently retrieve the successful job log, so record the success as owner-confirmed, not an independently audited CI result.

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

## What remains undecided

Before adopting Turso for archive content, compare realistic dataset sizes, WACZ/media storage, ingestion/backup strategy, author-removal process, schema, search needs, zero-cost limits, and a migration/rollback path. A healthy API test is **not** an architecture decision.

## Primary references

- [Turso: What is Turso?](https://turso.tech/what-is-turso)
- [Turso pricing](https://turso.tech/pricing)
- [Official Turso hosted MCP repository / OAuth notes](https://github.com/tursodatabase/turso-mcp/blob/main/codex/README.md)
- [GitHub Actions secrets documentation](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)
- [Current repository workflow](../.github/workflows/turso-check.yml)
