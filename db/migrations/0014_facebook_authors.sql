-- Imported posts keep an archive author card keyed by the author's Facebook profile.
-- A member who gives the same profile link sees those posts and answers «Моё» / «Не моё» per post.
-- Additive; the link is private (used only for matching) and goes with the account when it is deleted.
ALTER TABLE authors ADD COLUMN facebook_url TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_authors_facebook_url ON authors(facebook_url) WHERE facebook_url IS NOT NULL;
CREATE TABLE IF NOT EXISTS facebook_links (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  facebook_url TEXT NOT NULL UNIQUE CHECK(length(facebook_url) BETWEEN 26 AND 200),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- One answer per member and post. card_id remembers the archive card the post came from, so «Не моё» can return it.
CREATE TABLE IF NOT EXISTS author_claims (
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL REFERENCES authors(id),
  decision TEXT NOT NULL CHECK(decision IN ('mine','not_mine')),
  decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(article_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_author_claims_user ON author_claims(user_id,decision);
INSERT INTO schema_migrations(version) VALUES ('0014_facebook_authors');
