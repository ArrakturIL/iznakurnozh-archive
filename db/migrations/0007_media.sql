CREATE TABLE IF NOT EXISTS media_files (
  id TEXT PRIMARY KEY NOT NULL,
  sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  article_id TEXT NOT NULL REFERENCES articles(id),
  uploader_id TEXT NOT NULL REFERENCES users(id),
  mime TEXT NOT NULL CHECK(mime='image/webp'),
  width INTEGER NOT NULL CHECK(width BETWEEN 1 AND 2000),
  height INTEGER NOT NULL CHECK(height BETWEEN 1 AND 2000),
  bytes INTEGER NOT NULL CHECK(bytes BETWEEN 1 AND 1500000),
  alt TEXT NOT NULL DEFAULT '' CHECK(length(alt)<=300),
  caption TEXT NOT NULL DEFAULT '' CHECK(length(caption)<=300),
  data BLOB NOT NULL CHECK(length(data)=bytes),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  UNIQUE(article_id,sha256)
);
CREATE INDEX IF NOT EXISTS idx_media_article_active ON media_files(article_id,deleted_at);
CREATE INDEX IF NOT EXISTS idx_media_hash_active ON media_files(sha256,deleted_at);
INSERT OR IGNORE INTO schema_migrations(version) VALUES ('0007_media');
