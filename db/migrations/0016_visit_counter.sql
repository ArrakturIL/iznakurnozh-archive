-- Visitor counter. No cookies, no raw IP or user agent: a visitor is an HMAC of (day, IP, user agent)
-- under ABUSE_HASH_KEY, kept only for the current UTC day so repeat views are not counted twice.
-- `visit_counts` keeps one row per UTC day plus one running row with period 'total'.
CREATE TABLE IF NOT EXISTS visit_counts (
  period TEXT PRIMARY KEY NOT NULL CHECK(period='total' OR period GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  visitors INTEGER NOT NULL DEFAULT 0 CHECK(visitors>=0),
  views INTEGER NOT NULL DEFAULT 0 CHECK(views>=0)
);
CREATE TABLE IF NOT EXISTS visit_seen (
  day TEXT NOT NULL,
  subject TEXT NOT NULL CHECK(length(subject)=64),
  PRIMARY KEY(day,subject)
) WITHOUT ROWID;
INSERT INTO schema_migrations(version) VALUES ('0016_visit_counter');
