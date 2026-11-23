-- Proposed Turso/libSQL schema. OFFLINE ONLY until owner authorizes deployment.
PRAGMA foreign_keys = ON;
BEGIN TRANSACTION;

CREATE TABLE schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  login TEXT NOT NULL COLLATE NOCASE UNIQUE,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user'
    CHECK (role IN ('user','moderator','admin','superuser')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','suspended','disabled')),
  email_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (length(trim(login)) BETWEEN 1 AND 64),
  CHECK (length(trim(email)) BETWEEN 3 AND 254),
  CHECK (length(password_hash)>0)
);

-- Only one owner superuser. Assignment is a privileged, separately approved bootstrap.
CREATE UNIQUE INDEX idx_users_single_superuser ON users(role) WHERE role = 'superuser';

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (length(token_hash)>0)
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expiry ON sessions(expires_at);

-- Archive attribution does not grant account ownership.
CREATE TABLE authors (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  source_reference TEXT,
  rights_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (rights_status IN ('unverified','allowed','denied','withdrawn')),
  linked_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_authors_linked_user ON authors(linked_user_id);

CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  submitter_id TEXT NOT NULL REFERENCES users(id),
  author_id TEXT REFERENCES authors(id),
  title TEXT NOT NULL,
  attributed_author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  source_url TEXT,
  source_published_at TEXT,
  rights_status TEXT NOT NULL CHECK (rights_status IN ('own','permission','review')),
  rights_verified_at TEXT,
  rights_verified_by TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','submitted','under_review','changes_requested','rejected','approved','published','hidden','removed')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  submitted_at TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (length(trim(title)) BETWEEN 1 AND 250),
  CHECK (length(trim(attributed_author_name)) BETWEEN 1 AND 150),
  CHECK (length(trim(body)) >= 1)
);
CREATE INDEX idx_articles_owner_status ON articles(submitter_id,status,updated_at);
CREATE INDEX idx_articles_public ON articles(status,published_at);
CREATE INDEX idx_articles_author ON articles(author_id);

CREATE TABLE article_revisions (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES articles(id),
  version INTEGER NOT NULL CHECK (version >= 1),
  editor_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(article_id,version)
);

CREATE TABLE reviews (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES articles(id),
  moderator_id TEXT NOT NULL REFERENCES users(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected','changes_requested','hidden','removed')),
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_reviews_article ON reviews(article_id,created_at);

CREATE TABLE provenance (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES articles(id),
  method TEXT NOT NULL
    CHECK (method IN ('manual_wacz','author_submission','public_web_archive','meta_authorized')),
  source_url TEXT,
  capture_hash TEXT,
  captured_at TEXT,
  recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_provenance_article ON provenance(article_id);

CREATE TABLE removal_requests (
  id TEXT PRIMARY KEY,
  article_id TEXT REFERENCES articles(id),
  source_url TEXT,
  reason TEXT NOT NULL,
  requester_contact TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','reviewing','fulfilled','rejected')),
  resolved_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT,
  CHECK (article_id IS NOT NULL OR source_url IS NOT NULL)
);
CREATE INDEX idx_removal_status ON removal_requests(status,created_at);

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id),
  event_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_audit_target ON audit_events(target_type,target_id,created_at);

-- Atomic fixed-window abuse counters. No raw IP or login is stored.
CREATE TABLE rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL CHECK (hits >= 1),
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_rate_limit_expiry ON rate_limit_buckets(expires_at);

INSERT INTO schema_migrations(version) VALUES ('0001_initial');
COMMIT;
