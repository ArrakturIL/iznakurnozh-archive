-- Optional public member dossiers. Profile identity is the user; archive attribution stays separate.
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '' CHECK(length(display_name) <= 60),
  slug TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(slug) BETWEEN 3 AND 40 AND slug NOT GLOB '*[^a-z0-9-]*'),
  position TEXT NOT NULL DEFAULT '' CHECK(length(position) <= 80),
  occupation TEXT NOT NULL DEFAULT '' CHECK(length(occupation) <= 80),
  location TEXT NOT NULL DEFAULT '' CHECK(length(location) <= 60),
  bio TEXT NOT NULL DEFAULT '' CHECK(length(bio) <= 1500),
  links_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(links_json) AND json_type(links_json) = 'array' AND json_array_length(links_json) <= 3),
  avatar_json TEXT NOT NULL DEFAULT '{"initials":"","color":"stamp","emblem":"none"}' CHECK(json_valid(avatar_json) AND json_type(avatar_json) = 'object'),
  show_email INTEGER NOT NULL DEFAULT 0 CHECK(show_email IN (0,1)),
  slug_changed_at TEXT,
  hidden_by_staff_at TEXT,
  hidden_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  hidden_reason TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS slug_redirects (
  old_slug TEXT PRIMARY KEY COLLATE NOCASE CHECK(length(old_slug) BETWEEN 3 AND 40),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_slug_redirects_user ON slug_redirects(user_id);
INSERT OR IGNORE INTO schema_migrations(version) VALUES ('0004_author_profiles');
