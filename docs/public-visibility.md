# Public visibility and takedown safety

**Status:** draft PR #10 only. Public archive flags are disabled; no production changes. This document describes the live-mode safeguards and what is not yet implemented.

## Unified visibility condition

Every public database reader is backed by the same `publicPredicate` in `src/server/public-articles.ts`:

- `articles.status = 'published'`
- `rights_verified_at IS NOT NULL`
- `rights_verified_by IS NOT NULL`
- `published_at IS NOT NULL`

A hidden, removed, draft, unverified or rejected record is not returned even if it has an earlier publication timestamp. The server filters **before** sending HTML. Read paths include:

- `/` live homepage (latest published records only).
- `/archive` catalogue, search and year filters.
- `/archive/p/[id]` detail view (404 and `X-Robots-Tag: noindex` when hidden/unavailable).
- `/authors` live list, generated only from published records; author links go to the public catalogue search.
- `/sitemap.xml` article URLs via the exact same verified-published reader.

Existing demonstration-only routes `/archive/[inv]` and `/authors/[slug]` are changed from static prerendered HTML to request-time SSR. Once the live archive flag is on, these old example paths return **404** with `noindex`, not the preview/demo content. No stale static copy of old demo pages should remain in the new build. All SSR public entry points above use `Cache-Control: no-store` to avoid application/CDN caching of soon-to-be-hidden articles.

The public mode gate still requires all `PUBLIC_ARCHIVE_ENABLED`, `TAKEDOWN_ENABLED` and `AUTH_ENABLED` flags explicitly true and a working database. No live data or existing storage was touched.

## Verification

- `tests/backend/public-visibility.test.mjs`: mix of published/hidden/removed/draft/under-review; article detail, search, catalogue and sitemap all exclude nonpublic records.
- The test changes an already-published record to hidden, then removed, checks absence immediately, and checks that clearing the rights verification also prevents public reappearance.
- Existing `tests/backend/publishing.test.mjs` covers the transactional takedown decision and post-hide catalogue absence.
- CI also runs TypeScript, build, lint, Playwright demo snapshots and contrast checks. Test data is fictional and stored in a temporary local SQLite file only.

## Known release blockers

1. **Sitemap/catalogue pagination:** currently at most the 100 newest published records are enumerated. This is an incompleteness limitation, not a hidden-record leak. Add pagination/sitemap partitioning before a large public dataset.
2. **Live author dossier:** old demo author detail URLs return 404 in live mode; full database-driven author dossiers remain unimplemented. Live author directory links to filtered published catalogue instead.
3. **External caches and search engines:** `no-store` and current sitemap omission prevent new exposure from our application, but cannot revoke material previously cached by search engines or external copies. Define search-engine removal procedures and test after deploying.
4. **Full live HTTP test:** isolated DB integration tests exercise the actual query logic, but a staging run with working libSQL and real Astro HTTP routes must be approved separately. No production indexing or Turso writes were performed.

See [STATUS](../STATUS.md), [BACKLOG](../BACKLOG.md), and [abuse protection](abuse-protection.md).

## Article illustration cache (0007)
Media is returned publicly only for an active, referenced image of an article satisfying the existing visibility predicate. Public responses use browser max-age 3600 and Vercel CDN s-maxage 86400; private images use no-store. Vercel tag invalidation is available on Hobby without extra secrets ([announcement](https://vercel.com/changelog/tag-based-cache-invalidation-now-available-for-all-responses), [Function API](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package)). The adapter already depends on @vercel/functions ([manifest](https://app.unpkg.com/%40astrojs/vercel%4010.0.8/files/package.json)). On hide, fulfilled removal and permanent purge, the handler invokes dangerouslyDeleteByTag after the transaction commits; stale revalidation is not appropriate for takedown. If the purge fails, the origin still refuses guest requests, but CDN copies may last up to 24h and browser copies up to one hour; external copies are outside our control. Active-byte cap excludes soft-deleted rows per task; physical DB usage can be larger, so monitor actual storage separately.
