-- Additive: optional line under the title, set in the editor or by the import. Existing texts keep none.
ALTER TABLE articles ADD COLUMN subtitle TEXT CHECK(subtitle IS NULL OR length(trim(subtitle)) BETWEEN 1 AND 250);
ALTER TABLE article_edits ADD COLUMN subtitle TEXT CHECK(subtitle IS NULL OR length(trim(subtitle)) BETWEEN 1 AND 250);
ALTER TABLE article_revisions ADD COLUMN subtitle TEXT;
INSERT INTO schema_migrations(version) VALUES ('0020_article_subtitle');
