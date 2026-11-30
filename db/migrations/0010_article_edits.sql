-- Additive: existing published content and media are not rewritten.
ALTER TABLE articles ADD COLUMN edited_at TEXT;
ALTER TABLE article_revisions ADD COLUMN edit_snapshot TEXT;
CREATE TABLE article_edits (
 id TEXT PRIMARY KEY NOT NULL,
 article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
 created_by TEXT NOT NULL REFERENCES users(id),
 base_version INTEGER NOT NULL,
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>=1),
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 250),
 attributed_author_name TEXT NOT NULL CHECK(length(trim(attributed_author_name)) BETWEEN 1 AND 150),
 body TEXT NOT NULL CHECK(length(trim(body))>=1),
 rubric_slug TEXT REFERENCES rubrics(slug),
 source_url TEXT,
 source_published_at TEXT,
 rights_status TEXT NOT NULL CHECK(rights_status IN ('own','permission','review')),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','under_review','changes_requested','approved','rejected','discarded')),
 reason TEXT,
 submitted_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 decided_at TEXT,
 decided_by TEXT REFERENCES users(id)
);
CREATE UNIQUE INDEX idx_article_edits_open ON article_edits(article_id) WHERE status IN ('draft','submitted','under_review','changes_requested');
CREATE INDEX idx_article_edits_queue ON article_edits(status,submitted_at);
CREATE TABLE article_edit_media (
 edit_id TEXT NOT NULL REFERENCES article_edits(id) ON DELETE CASCADE,
 media_id TEXT NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
 alt TEXT NOT NULL DEFAULT '' CHECK(length(alt)<=300),
 caption TEXT NOT NULL DEFAULT '' CHECK(length(caption)<=300),
 removed INTEGER NOT NULL DEFAULT 0 CHECK(removed IN (0,1)),
 new_upload INTEGER NOT NULL DEFAULT 0 CHECK(new_upload IN (0,1)),
 PRIMARY KEY(edit_id,media_id)
);
ALTER TABLE media_files ADD COLUMN pending_edit_id TEXT REFERENCES article_edits(id) ON DELETE SET NULL;
CREATE INDEX idx_media_pending_edit ON media_files(pending_edit_id);
INSERT INTO schema_migrations(version) VALUES ('0010_article_edits');
