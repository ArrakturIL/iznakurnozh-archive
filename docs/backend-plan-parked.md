# Backend plan — parked proposal (2026-11-23)

**Status: HISTORICAL PROPOSAL, SUPERSEDED FOR STORAGE.** The owner chose Turso Free on 2026-11-23 and approved creation of the empty `iznakurnozh-archive` libSQL database. This document remains for architecture comparison. See [Turso infrastructure](turso.md); do not implement the GitHub-as-database proposal.

## Goal

Publish a searchable, noncommercial archive of the public Facebook group's original posts. Keep attribution, provenance, revisions, privacy safeguards and a working takedown process. The visual Astro site already exists, but currently uses fictional data.

## Previous proposal (for comparison, not a commitment)

- **Candidate:** versioned JSON records in the existing private GitHub repository.
- **Import/processing:** Python pipeline, initially accepting human-supplied text/JSON and permitted WACZ. Normalize metadata, deduplicate by stable Facebook post ID or content hash, track revisions and capture provenance, filter PII. Never scrape Facebook automatically without Meta permission.
- **Publication:** GitHub Actions quality gates, Astro static pages, Pagefind full-text search, Vercel Hobby preview/production.
- **Editorial control:** staged → review → publish/hidden/removed, per-author consent/rights checks, removal ledger and restoration trail.
- **Frontend data contract:** posts, authors, dates, media, full text, canonical source links, filters and aggregate counts. Replace all demo-specific dependencies with shared data adapters.
- **Performance/QA:** schema validation, safe sanitization, idempotence, ingest fixtures, denied/removed posts excluded from both pages and search index, mobile/desktop/a11y and regression tests, backup/export and rollback.

### Why that storage proposal is not final

GitHub is a Git repository, **not** a transactional database. Frequent edits, large media/WACZ, concurrent accounts, user registrations, saved drafts and real-time writes create complexity and scaling/permission constraints. The site's newly requested **registration, login, personal cabinet and manual article submission** make an authentication-capable backend and transactional storage a more likely fit. Check alternatives and free tiers before deciding. Never store passwords, authentication tokens, private user records or article submissions in publicly committed site files or client storage.

## Workstreams to reassess after database decision

1. Database and authentication: Turso Free is selected and empty database provisioned; still design SQL schema, migrations, backups, transaction support, secure auth/session handling, export, application credentials and overage protection. No further infrastructure change without approval.
2. Domain entities and relationships: accounts, roles, profiles, authors, submissions/drafts, articles, images/attachments, review decisions, source/provenance, consent, removal requests, revisions and audit entries.
3. Authorization: guest / registered submitter / moderator / administrator; authentication methods and email verification; rate limits and abuse protection. Final policy decided by owner.
4. Public site integration: render/paginate articles, full-text search and filtering, author dossiers, counters, random post and content state handling.
5. Editorial workflow: manual editor, safe server-side submission, draft/autosave, uploads, review queue, publish controls and takedowns.
6. Import pipeline (independent of acquisition): validation, deduplication, provenance, synthetic fixtures, WACZ parser only after recorded sample is validated.
7. Operational quality: CI, preview, tests, backups, audit, observability and recovery, controlled production rollout.

## Current priority instead

**Frontend completed (PR #5, merged 2026-11-23):** routes for registration, sign-in, personal cabinet and manual article submission now exist in the approved visual style. Registration uses a public login/display name and a separate private contact email; authentication is by login/password, not email. Submit controls remain disabled. Keep URLs and data inputs adaptable to the eventual chosen backend. Backend/database selection remains pending.

## Owner approval boundaries

No merge to main, production deploy, new services/provider accounts, database provisioning, production writes, secrets, scheduled workflows, paid quotas or data deletion without explicit **action-specific** owner approval. PR #4 (documentation) and PR #5 (frontend) were expressly approved and merged on 2026-11-23. Their approval is not reusable for future changes.

## Sources and cross-references

- [Current project status](../STATUS.md)
- [Agent rules](../AGENTS.md)
- Original owner-provided foundation specification: `gpt-task-iznakurnozh-base.md` (project attachment, outside this repository; not the README)
- [Astro documentation](https://docs.astro.build/)
- [GitHub Actions limits](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [Meta Automated Data Collection Terms](https://developers.facebook.com/docs/development/terms-and-policies/automated-data-collection/)
