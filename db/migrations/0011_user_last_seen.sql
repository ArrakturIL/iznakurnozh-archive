-- One optional presence timestamp; no backfill, IP or browsing history.
ALTER TABLE users ADD COLUMN last_seen_at TEXT;
INSERT INTO schema_migrations(version) VALUES ('0011_user_last_seen');
