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

Pending: CI, Preview migration and acceptance, production migration/release/smoke, screenshot evidence links, actual Vercel CDN invalidation. Local test confirms origin access, not real CDN purge. Existing tag purge invoked on approval.
