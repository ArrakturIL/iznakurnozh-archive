-- Explicitly verified alternate profile URLs; display names never imply identity.
CREATE TABLE archive_author_aliases (
  facebook_url TEXT PRIMARY KEY NOT NULL CHECK(length(facebook_url) BETWEEN 26 AND 200),
  author_id TEXT NOT NULL REFERENCES authors(id),
  previous_slug TEXT UNIQUE CHECK(previous_slug IS NULL OR (
    length(previous_slug) BETWEEN 10 AND 65 AND substr(previous_slug,1,8)='archive-'
    AND previous_slug NOT GLOB '*[^a-z0-9-]*'
  ))
) WITHOUT ROWID;
CREATE INDEX idx_archive_author_aliases_author ON archive_author_aliases(author_id);

CREATE TRIGGER archive_author_aliases_validate_insert
BEFORE INSERT ON archive_author_aliases
BEGIN
  SELECT RAISE(ABORT,'Alias must target an archive author with a primary profile')
    WHERE NOT EXISTS(SELECT 1 FROM authors WHERE id=NEW.author_id AND linked_user_id IS NULL AND facebook_url IS NOT NULL);
  SELECT RAISE(ABORT,'Alias conflicts with a primary profile')
    WHERE EXISTS(SELECT 1 FROM authors WHERE facebook_url=NEW.facebook_url);
END;

CREATE TRIGGER archive_author_aliases_validate_update
BEFORE UPDATE OF facebook_url,author_id ON archive_author_aliases
BEGIN
  SELECT RAISE(ABORT,'Alias must target an archive author with a primary profile')
    WHERE NOT EXISTS(SELECT 1 FROM authors WHERE id=NEW.author_id AND linked_user_id IS NULL AND facebook_url IS NOT NULL);
  SELECT RAISE(ABORT,'Alias conflicts with a primary profile')
    WHERE EXISTS(SELECT 1 FROM authors WHERE facebook_url=NEW.facebook_url);
END;

CREATE TRIGGER authors_disjoint_profile_insert
BEFORE INSERT ON authors
WHEN NEW.facebook_url IS NOT NULL AND EXISTS(SELECT 1 FROM archive_author_aliases WHERE facebook_url=NEW.facebook_url)
BEGIN
  SELECT RAISE(ABORT,'Primary profile conflicts with an archive alias');
END;

CREATE TRIGGER authors_disjoint_profile_update
BEFORE UPDATE OF facebook_url,linked_user_id ON authors
BEGIN
  SELECT RAISE(ABORT,'Primary profile conflicts with an archive alias')
    WHERE NEW.facebook_url IS NOT NULL AND EXISTS(SELECT 1 FROM archive_author_aliases WHERE facebook_url=NEW.facebook_url);
  SELECT RAISE(ABORT,'An aliased archive author must retain a primary profile')
    WHERE (NEW.facebook_url IS NULL OR NEW.linked_user_id IS NOT NULL)
    AND EXISTS(SELECT 1 FROM archive_author_aliases WHERE author_id=NEW.id);
END;

INSERT INTO schema_migrations(version) VALUES ('0017_archive_author_aliases');
