-- Appeals and reversible administrative decisions. Apply only to authorized test/production environments.
CREATE TABLE IF NOT EXISTS article_appeals (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  appellant_id TEXT NOT NULL REFERENCES users(id),
  article_version INTEGER NOT NULL,
  original_actor_id TEXT REFERENCES users(id),
  explanation TEXT NOT NULL CHECK(length(trim(explanation)) BETWEEN 10 AND 2000),
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','upheld','denied')),
  reviewer_id TEXT REFERENCES users(id),
  response TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_appeals_one_pending ON article_appeals(article_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS idx_appeals_owner ON article_appeals(appellant_id,created_at);
CREATE INDEX IF NOT EXISTS idx_appeals_queue ON article_appeals(status,created_at);
INSERT OR IGNORE INTO schema_migrations(version) VALUES ('0002_article_appeals');
