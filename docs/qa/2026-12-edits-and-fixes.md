# Evidence — edits and fixes (C → B → A)

## C — migration marker 0005

Read-only preflight on preview `iznakurnozh-preview-test` and production `iznakurnozh-archive`:
```sql
SELECT version FROM schema_migrations ORDER BY version;
SELECT json_extract(avatar_json,'$.color') c,count(*) FROM profiles GROUP BY c;
```
Before: both returned 0001_initial, 0002_article_appeals, 0003_removal_appeals, 0004_author_profiles, 0006_rubrics, 0007_media, 0008_site_pages, 0009_media_seq. Preview color rows []; production [["violet",1]]. Legacy color count 0 in each.
`INSERT OR IGNORE INTO schema_migrations(version) VALUES ('0005_stamp_inks')` affected one row in each database.
Applied timestamps: preview 2026-11-30T18:33:58.570Z; production 2026-11-30T18:34:03.761Z.
After: both returned 0001_initial, 0002_article_appeals, 0003_removal_appeals, 0004_author_profiles, 0005_stamp_inks, 0006_rubrics, 0007_media, 0008_site_pages, 0009_media_seq. Color rows unchanged: preview []; production [["violet",1]].

## B — Russian agreement

[PR #34](https://github.com/ArrakturIL/iznakurnozh-archive/pull/34), [CI #742](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46491116577), squash `65a36942b89925410fa05bd9cabd04de26b8e3c7`, production READY `dpl_3YLEumYhRJ4RkWBS5C1C7D6uPk3G`.
Audit before/after in PR body; authors (index and dossier), moderation queue indicator, homepage funds and author counts, image upload copy, empty removal reason separator. Browser cases 1/3/5 and profile/dossier three publications. CI passed; production /, /authors, /archive HTTP 200; /authors contains «3 публикации». Guest /cabinet/profile redirected to login (HTTP 200 after redirect). Independent authenticated production smoke unavailable.

## A — edits of published and submitted articles

Additive 0010 migration, transactional separate edits and per-edit media changes, public content remains unchanged until approval. Existing publication URL/date preserved. On attribution name change the old explicit author link is detached rather than silently assigning a different person's identity. Stale-base edits cannot overwrite an intervening staff decision. No dependency changes.

[PR #35](https://github.com/ArrakturIL/iznakurnozh-archive/pull/35).
 
### Preview migration 0010 (2026-11-30)
 
```sql
SELECT (SELECT count(*) FROM articles) articles,
 (SELECT count(*) FROM articles WHERE status='published') published,
 (SELECT count(*) FROM article_revisions) revisions,
 (SELECT count(*) FROM media_files) media,
 (SELECT count(*) FROM profiles) profiles,
 (SELECT count(*) FROM users) users;
```
Before and after: `[3,3,3,3,0,2]`. Before: no edit tables or new columns; marker absent. After: article_edits 0, article_edit_media 0; marker 1. New columns articles.edited_at, article_revisions.edit_snapshot, media_files.pending_edit_id all TEXT. Schema includes partial unique index:
```sql
CREATE UNIQUE INDEX idx_article_edits_open ON article_edits(article_id)
WHERE status IN ('draft','submitted','under_review','changes_requested');
```
Both edit tables and queue/staging indexes verified. `PRAGMA foreign_key_check` returned no rows.
Production preflight (read-only): `[3,3,0,0,1,3]`; marker absent and neither edit table present. Production not migrated.
 
Preview smoke on `b9fe7c2` READY `dpl_3uUTAZSKGUvy4BoMnfFgENA2B6j9`: /, /authors, /archive, /archive/p/017c3b31-4afb-4f99-82ba-73575ab867c2, guest /cabinet/new and /cabinet/moderation HTTP 200. Existing public article has no edited label. Authenticated live QA not independently available.
 
### Design details
 
- Limit: active staged media entries exclude removal intents and include new uploads; approval rechecks actual active count after applying intents in the same transaction. Pending uploads have a separate marker for defense in depth; public-serving still requires a reference in the published body.
- Discard uses terminal `discarded` status and clears staged media entries; edit no longer open; audit and closed edit metadata retained. This is logical discard, not physical deletion of the entire historical edit record.
- Staff can inspect frozen edit details in the article case. Public article fields and media are read in the same read transaction.
- Existing tag purge invoked on approval. Local test verifies origin 404, not real Vercel CDN purge.
 
Pending: final CI and screenshots, Preview acceptance, production migration/release/smoke, actual CDN invalidation. No claim of authenticated live QA.
