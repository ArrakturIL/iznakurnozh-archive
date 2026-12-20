-- Explicitly verified alternate profile URLs; display names never imply identity.
CREATE TABLE archive_author_aliases (
  facebook_url TEXT PRIMARY KEY NOT NULL CHECK(length(facebook_url) BETWEEN 26 AND 200),
  author_id TEXT NOT NULL REFERENCES authors(id),
  -- Optional, explicit consolidation. This archive row remains as a rollback anchor.
  retired_author_id TEXT UNIQUE REFERENCES authors(id),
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
  SELECT RAISE(ABORT,'Archive alias or redirect already exists')
    WHERE EXISTS(SELECT 1 FROM archive_author_aliases WHERE facebook_url=NEW.facebook_url
      OR (NEW.previous_slug IS NOT NULL AND previous_slug=NEW.previous_slug)
      OR (NEW.retired_author_id IS NOT NULL AND retired_author_id=NEW.retired_author_id));
  SELECT RAISE(ABORT,'Alias conflicts with a primary profile')
    WHERE EXISTS(SELECT 1 FROM authors WHERE facebook_url=NEW.facebook_url
      AND (NEW.retired_author_id IS NULL OR id<>NEW.retired_author_id));
  SELECT RAISE(ABORT,'Retirement requires a distinct unlinked card with the alternate profile and an old slug')
    WHERE NEW.retired_author_id IS NOT NULL AND (NEW.retired_author_id=NEW.author_id
      OR NEW.previous_slug IS NULL OR NOT EXISTS(SELECT 1 FROM authors
        WHERE id=NEW.retired_author_id AND linked_user_id IS NULL AND facebook_url=NEW.facebook_url));
  SELECT RAISE(ABORT,'Retired archive author has other aliases')
    WHERE NEW.retired_author_id IS NOT NULL AND EXISTS(
      SELECT 1 FROM archive_author_aliases WHERE author_id=NEW.retired_author_id);
  SELECT RAISE(ABORT,'Consolidation has a saved profile link')
    WHERE NEW.retired_author_id IS NOT NULL AND EXISTS(
      SELECT 1 FROM facebook_links f WHERE f.facebook_url=NEW.facebook_url
      OR f.facebook_url=(SELECT facebook_url FROM authors WHERE id=NEW.author_id)
      OR EXISTS(SELECT 1 FROM archive_author_aliases alias
        WHERE alias.author_id=NEW.author_id AND alias.facebook_url=f.facebook_url));
  SELECT RAISE(ABORT,'Consolidation has existing author claims')
    WHERE NEW.retired_author_id IS NOT NULL AND (
      EXISTS(SELECT 1 FROM author_claims c WHERE c.card_id IN(NEW.author_id,NEW.retired_author_id))
      OR EXISTS(SELECT 1 FROM articles a JOIN author_claims c ON c.article_id=a.id
        WHERE a.author_id IN(NEW.author_id,NEW.retired_author_id)));
END;

-- Trigger effects are part of the same SQLite statement; any ABORT rolls them all back.
CREATE TRIGGER archive_author_aliases_consolidate
AFTER INSERT ON archive_author_aliases
WHEN NEW.retired_author_id IS NOT NULL
BEGIN
  UPDATE authors SET facebook_url=NULL WHERE id=NEW.retired_author_id AND facebook_url=NEW.facebook_url;
  SELECT RAISE(ABORT,'Retired archive profile changed') WHERE changes()<>1;
  UPDATE articles SET author_id=NEW.author_id WHERE author_id=NEW.retired_author_id;
  SELECT RAISE(ABORT,'Retired archive author has no publications to move') WHERE changes()<1;
END;

CREATE TRIGGER archive_author_aliases_consolidation_immutable
BEFORE UPDATE ON archive_author_aliases
WHEN OLD.retired_author_id IS NOT NULL OR NEW.retired_author_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT,'Archive consolidation aliases are immutable');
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
