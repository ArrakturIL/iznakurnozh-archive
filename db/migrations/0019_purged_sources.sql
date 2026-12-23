-- Posts the owner deleted for good: the import skips them until the owner asks for one back.
-- Only a SHA-256 of the canonical source link is kept, so the table alone does not name the post.
CREATE TABLE IF NOT EXISTS purged_sources (
  source_hash TEXT PRIMARY KEY NOT NULL CHECK(length(source_hash)=64),
  purged_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  reason TEXT NOT NULL
) WITHOUT ROWID;
-- Four posts deleted on 22.12.2026, before the site kept this list.
INSERT OR IGNORE INTO purged_sources(source_hash,purged_at,reason) VALUES
  ('8eb11a80d49ba1c6596e1cb9a7905ae3467e94813aeb8b1a9e52aedd5342527b','2026-12-22T22:41:00.000Z','Не научная статья.'),
  ('21cf9f52820748587db991e10e8d847180d19f0e461f1a1412b53b31e818189c','2026-12-22T22:41:00.000Z','Не научная статья.'),
  ('20043f599e67870d9d6f06db9d7c61359457a29d6a47abdb4e75ff34d2e42b55','2026-12-22T22:41:00.000Z','Не научная статья.'),
  ('3579dba8cb55d98e95427002a35e99128b90ddaebe735df4cc59bf52a2ea6322','2026-12-22T22:41:00.000Z','Не научная статья.');
INSERT INTO schema_migrations(version) VALUES ('0019_purged_sources');
