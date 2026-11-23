# Backend implementation plan — Turso and account workflows

**Status: ACTIVE DEVELOPMENT ROADMAP, but not authorization for production changes.**
Updated: 2026-11-23. This document replaces the *implementation direction* in the earlier parked GitHub-JSON proposal, preserving its archive, provenance, editorial, and safety requirements. It is not a claim that the backend is operational.

## 1. Baseline: confirmed vs not implemented

**Approved / existing**
- The public Astro 6 site, its visual design, and routes `/login`, `/register`, `/cabinet`, `/cabinet/new` exist; those routes are frontend-only in production; a draft PR #10 implements opt-in server endpoints and private forms, disabled by default.
- The owner selected Turso Free as the backend datastore and authorized creation of one empty libSQL database `iznakurnozh-archive`, in group `default`, region `aws-eu-west-1`. See [Turso runbook](turso.md).
- Direct Turso MCP listing and a read-only `sqlite_master` query on 2026-11-23 found the database and **zero tables/views**. This is a point-in-time check.
- Three fictional demo posts remain the only site content. No real Facebook materials have been imported.
- Existing GitHub/Vercel site and CI remain the delivery platform.

**Not implemented or not approved**
- No production database schema, application SQL credential, production Astro backend connection, email delivery, real user records, article persistence, live search, working takedown process, WACZ import or media store. **Draft PR #10** implements proposed migration, server sessions, drafts, role administration and moderation against local SQLite; none has been deployed or applied to Turso.
- A successful Turso Platform API test is not an application SQL connection test. Platform API credentials must not be reused as application DB credentials.
- This plan does not authorize adding services, changing secrets, running DDL, creating user accounts, writing data, merging or deploying.

## 2. Product scope and decisions

**Intended product:** a free, noncommercial, reading-first archive of public author posts from «Изнакурнож», with provenance, safe moderation and removal. Comments remain secondary; do not store commenter names/IDs by default.

**Already decided:** login is the public display name; contact email is private; sign-in uses login + password, not email. An authenticated user should be able to maintain a profile and manually draft/submit an article. Only approved content appears publicly.

**Proposed, requiring owner approval before implementation:** account lifecycle and moderation policy below, the exact schema, whether email verification and password-reset email are available without a new provider, whether public users can publish directly (default recommendation: no), attachment limits and storage choice, how authorship is verified, and when static pages become server-rendered.

## 3. Proposed architecture

```text
Browser (Astro existing routes)
   -> same-origin server endpoints / Astro server runtime on Vercel
      -> authentication + server-side authorization + validation
         -> libSQL/Turso (accounts, sessions, articles, reviews, provenance)
   -> public read adapter -> approved articles only -> catalogue/author pages
Manual upload / permitted offline WACZ
   -> independently reviewed import process -> validation/dedup/editorial review
   -> published records -> public search index
```

Keep API/database tokens server-side only. Astro's existing static site must not silently be assumed to support runtime endpoints; separately plan and verify its SSR/hybrid adapter, Vercel Hobby compatibility, deployment behavior and cost limits before enabling it. Existing demo routes should preserve URLs and visual behavior while replacing disabled submissions only after backend verification.

Turso holds structured application records and text, **not** unbounded raw WACZ or media binaries. Propose a capacity and private/public asset strategy using currently approved infrastructure first; a new object-storage provider needs separate approval. Never expose raw captures, draft text, private email, session material or takedown evidence in a public build.

## 4. Proposed domain model (schema design, not DDL)

| Entity | Essential data / relations | Security and retention notes |
| --- | --- | --- |
| `users` | id; unique normalized login; display name; private email (unique where needed); password hash; verification/status; created/updated timestamps | password hash only, never plaintext; no private email in public author endpoints |
| `sessions` | random opaque session identifier stored as a hash, user id, expiry, revocation, rotation metadata | Secure/HttpOnly/SameSite cookie; invalidate on logout and sensitive events |
| `profiles` | user id, optional public bio, public author link subject to verification | separate private account identity from source-author identity |
| `authors` | source-author id, public display name, consent/rights state, source references | a registered user does not automatically own an archival author profile |
| `articles` | id, author/source relations, title/text, source URL, source publication date, state, version, created/updated/published timestamps | public visibility enforced server-side; no direct public writes |
| `article_revisions` | article id, version, previous/new text checksum or snapshot, actor, timestamp | preserve edit history; no silent replacement of imported originals |
| `submissions` | article id, submitter id, submitted timestamp, current review state | editorial queue; draft owner allowed to edit only their own submissions |
| `reviews` | submission id, moderator id, decision, reason, timestamp | audit decision and prevent self-approval by default |
| `provenance` | article id, capture method, captured timestamp, source link, raw capture reference/checksum | distinguish human WACZ, user submission, public archive and Meta-authorized capture |
| `media` | article id, checksum, MIME, safe stored location, alt text and rights state | actual binary storage requires separate approved design |
| `consents` | author id, scope, evidence location, status and dates | absence of permission must not be interpreted as grant |
| `removal_requests` | target article/author/link, request metadata, state, action timestamps | avoid publishing private requester information; prioritize quick hiding |
| `audit_events` | actor, operation, target, timestamp, minimal metadata | redact credentials/PII; define retention and access controls |

Use explicit schema migrations, foreign keys, indexes for login, ownership, article status/date and moderation queue, and a reproducible development fixture dataset. Exact SQL, constraints and retention periods are a review gate, not decided by this list.

## 5. Account and editorial behavior

1. **Register:** validate login, private email, password and confirmation on server; enforce uniqueness and password policy, abuse throttling, generic responses where needed. Hash passwords with a well-maintained adaptive password-hashing implementation. If email verification cannot be delivered using approved infrastructure, do not pretend it exists; choose a documented alternative with owner approval.
2. **Sign in / out:** authenticate by login + password; issue rotating, bounded, server-managed sessions with Secure/HttpOnly/SameSite cookies; handle expiry and revocation. Protect state-changing requests against CSRF and brute force. No client-side credential persistence.
3. **Personal cabinet:** view/update allowed profile data; view own drafts/submissions and review status; never reveal other users' private records.
4. **Write article:** server-validated draft creation/update, explicit submit-for-review, version checks to prevent overwriting concurrent edits, draft recovery/autosave only if designed and tested. Do not equate a user submission with a verified historical source post.
5. **Moderation and release:** draft PR #10 implements `draft -> submitted -> under_review -> approved`, with requests for changes, rejection and hiding; staff permissions are server-enforced and audited. **Product decision:** final admin/superuser approval, *after verified rights checks*, must trigger publication without another manual approval. The public-release transition, publication adapter, cache/search update and removal propagation are not yet implemented. Once activated, the system must make publication safe, idempotent, observable and revocable; physical deletion/retention still requires separate decision.
6. **Public archive:** expose only rights-cleared, published records. Rebuild or update search results after publish/hide/removal; ensure hidden/removed content cannot leak via old static pages, previews, sitemaps or cached indexes. Author listing and counts derive from the same publishable dataset.

**Defined roles (PR #10):** guest (read published), `user` (own drafts), `moderator` (review and emergency hide), `admin` (final approval and role management), `superuser` (single owner, admin appointment and system powers). Default registration grants only `user`; the owner bootstrap is separate and not deployed. See [roles](roles.md).

## 6. Offline acquisition and import remains separate

The original approved-direction candidate was human-operated ArchiveWeb.page recording to WACZ, followed by offline ingestion. **Do not automate browsing or scraping Facebook without Meta authorization.** Never collect cookies, API tokens, private group material or commenter identifiers by default.

An import implementation requires a real owner-supplied WACZ validation gate: text completeness, IDs/permalinks, dates, authors, images and RU/HE encoding must be measured before selecting extraction rules. Then implement deterministic normalization, provenance, idempotent deduplication, revision tracking, PII filtering, author rights/consent checks, an editorial queue and synthetic regression fixtures. No automatic publication of newly imported data.

## 7. Delivery sequence and acceptance gates

### Phase 0 — approve the backend specification (this document)
- Confirm account lifecycle, roles, email/verification/recovery mechanism, author ownership and publication policy, media scope, search strategy and free-plan constraints.
- Produce reviewed SQL schema, endpoint/data contract, threat model and reversibility plan. **No production mutation.**

### Phase 1 — offline backend foundation on a feature branch
- Validate Astro/Vercel server runtime and Turso SDK choice against official docs; build a database adapter with isolated config, no secrets committed.
- Implement migration files and tests against a separate local SQLite/libSQL fixture; do not run DDL on the provisioned Turso database.
- Add server-side validation, authentication/session tests, role/ownership tests, rate-limit strategy and error-handling tests.
- Gate: lint, typecheck, unit/integration tests and build green in PR; real remote DB connection remains unproven until separately authorized.

### Phase 2 — account routes and private workflows
- Connect registration, sign-in/out, session checks and cabinet to server endpoints; test uniqueness, invalid input, session expiry, access control, CSRF and password handling.
- Add draft storage and submission flow; test unauthorized reads/writes, concurrent version conflicts and recovery from failed requests.
- Gate: complete browser E2E on approved test environment with no production credentials or real personal data.

### Phase 3 — public publication, search and removal (moderation API/UI is already prototyped in PR #10)
- Extend already implemented role-gated review/audit to automatic publishing after final admin/superuser approval and verified rights; implement publication state, retry and rollback without a second manual gate.
- Public read adapter replaces demo data; ensure publish-only filtering throughout pages, search, sitemap, metadata and cached output.
- Gate: removal/denial regression tests prove no unintended public exposure and restoration procedures are reviewed.

### Phase 4 — ingestion, media, search and operations
- Validate WACZ samples with the owner, then implement permitted offline ingestion and dedup/revision tests. Media handling only after approved capacity/privacy design.
- Evaluate Pagefind for RU/HE, RTL, reindex timing and dynamic-vs-static publishing behavior; do not silently promise instant search consistency for a static index.
- Add backup/export/restore rehearsal, monitoring within approved free limits, privacy controls, accessibility/performance/SEO verification and rollback runbook.
- Gate: owner accepts QA evidence and author-rights/removal procedures before publishing real posts.

### Phase 5 — controlled activation
- Separate authorization for Turso application credential, any migration to the existing database, Vercel environment changes, production deployment and enabling public account registration. Each gate requires scoped consent.
- Run migration with backups and rollback procedure; verify real SQL read/write in authorized nonproduction setting first.
- Promote only with fresh owner approval and evidence; verify routes, sessions, authorization, indexing, removal and free-tier consumption.

## 8. Open decisions (owner-facing)

1. Is registration open to everyone, invite-only or moderator-approved?
2. How is account email verified, and how is password recovery handled without introducing an unapproved external mail service?
3. Are manually submitted articles always moderated, and who can become moderator/admin?
4. What distinguishes archival author attribution from ownership of a registered profile, and what proof/consent is needed?
5. May submissions contain images/files now, or start with text + provenance only?
6. Final approval triggers public release automatically, without another editorial click. What maximum propagation delay is acceptable for page/search updates, and should we use SSR reads or an automatic rebuild?
7. What are the retention and removal rules for drafts, revisions, source captures and audit logs?
8. Which development database and credential flow is authorized for integration tests, without risking the empty provisioned database?

## 9. Hard authorization boundaries and references

Do not merge to `main`, deploy production, create/modify secrets, schedules, paid quotas, extra services, or write/delete production data without a new explicit **action-specific** owner OK. Draft planning and branch PR review are not permission to run migrations.

- [Current status](../STATUS.md)
- [Repository agent rules](../AGENTS.md)
- [Turso access and provisioning](turso.md)
- [Original foundation specification](../README.md) — repository README summarizes the separate owner-provided `gpt-task-iznakurnozh-base.md`; original capture requirements still apply
- [Meta automated collection policy](https://developers.facebook.com/docs/development/terms-and-policies/automated-data-collection/)
- [Astro documentation](https://docs.astro.build/)
- [Turso documentation](https://docs.turso.tech/)
