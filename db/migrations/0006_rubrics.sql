CREATE TABLE rubrics (
  slug TEXT PRIMARY KEY NOT NULL CHECK(length(slug) BETWEEN 1 AND 64 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug GLOB '[a-z]*' AND substr(slug,-1) != '-'),
  label TEXT NOT NULL,
  hashtag TEXT,
  sort_order INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO rubrics(slug,label,sort_order) VALUES
  ('biomed','Биомед',1), ('astronomy','Астрономия',2),
  ('mathematics','Математика',3), ('history','История',4),
  ('physics','Физика',5), ('chemistry','Химия',6),
  ('linguistics','Лингвистика',7), ('psychology','Психология',8);
ALTER TABLE articles ADD COLUMN rubric_slug TEXT REFERENCES rubrics(slug);
ALTER TABLE article_revisions ADD COLUMN rubric_slug TEXT REFERENCES rubrics(slug);
CREATE INDEX idx_articles_rubric_status_date ON articles(rubric_slug,status,published_at);
INSERT INTO schema_migrations(version) VALUES ('0006_rubrics');
