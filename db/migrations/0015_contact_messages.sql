-- «Связь с нами»: messages to the archive's administrators. No IP or user agent is stored; the sender's
-- contact is optional and only what they typed. An administrator can delete a message entirely.
CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL DEFAULT '' CHECK(length(name)<=100),
  contact TEXT NOT NULL DEFAULT '' CHECK(length(contact)<=254),
  body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 5000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  read_at TEXT,
  read_by TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages(created_at);
INSERT INTO schema_migrations(version) VALUES ('0015_contact_messages');
