-- Anonymous removal claim ownership and one independent appeal per rejected request.
CREATE TABLE IF NOT EXISTS removal_claims (
  request_id TEXT PRIMARY KEY REFERENCES removal_requests(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS removal_appeals (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE REFERENCES removal_requests(id) ON DELETE CASCADE,
  explanation TEXT NOT NULL CHECK(length(trim(explanation)) BETWEEN 10 AND 2000),
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','upheld','denied')),
  reviewer_id TEXT REFERENCES users(id),
  response TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_removal_appeals_status ON removal_appeals(status,created_at);
INSERT OR IGNORE INTO schema_migrations(version) VALUES ('0003_removal_appeals');
