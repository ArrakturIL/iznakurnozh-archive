-- Stable per-article figure numbers: the text refers to images as «[[рис. N]]».
-- Numbers follow upload order, are never reused inside an article (deleted images keep theirs).
ALTER TABLE media_files ADD COLUMN seq INTEGER CHECK(seq IS NULL OR seq>=1);
UPDATE media_files SET seq=(
  SELECT count(*) FROM media_files m2
  WHERE m2.article_id=media_files.article_id
    AND (m2.created_at<media_files.created_at OR (m2.created_at=media_files.created_at AND m2.id<=media_files.id))
) WHERE seq IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_media_article_seq ON media_files(article_id,seq);
INSERT OR IGNORE INTO schema_migrations(version) VALUES ('0009_media_seq');
