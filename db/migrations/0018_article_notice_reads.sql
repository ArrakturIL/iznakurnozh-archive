-- Author notices: which editors' decisions on their own texts a member has already opened.
-- The decisions themselves stay in audit_events; only the «seen up to» moment is stored here.
-- Decisions made before this migration count as seen (its applied_at is the baseline).
CREATE TABLE IF NOT EXISTS article_notice_reads (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  seen_at TEXT NOT NULL,
  PRIMARY KEY(user_id,article_id)
);
CREATE INDEX IF NOT EXISTS idx_article_notice_reads_article ON article_notice_reads(article_id);
INSERT INTO schema_migrations(version) VALUES ('0018_article_notice_reads');
