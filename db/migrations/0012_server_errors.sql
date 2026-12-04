-- Aggregated server failures: one row per distinct error per UTC day, a repeat only bumps the count.
-- No request bodies, IPs, cookies or user ids. The writer caps distinct rows per day and prunes after 30 days.
CREATE TABLE server_errors (
 day TEXT NOT NULL CHECK(length(day)=10),
 route TEXT NOT NULL CHECK(length(route) BETWEEN 1 AND 120),
 kind TEXT NOT NULL CHECK(length(kind) BETWEEN 1 AND 60),
 message TEXT NOT NULL CHECK(length(message)<=200),
 count INTEGER NOT NULL CHECK(count>=1),
 first_at TEXT NOT NULL,
 last_at TEXT NOT NULL,
 PRIMARY KEY(day,route,kind,message)
) WITHOUT ROWID;
INSERT INTO schema_migrations(version) VALUES ('0012_server_errors');
