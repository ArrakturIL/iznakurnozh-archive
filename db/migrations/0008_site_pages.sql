CREATE TABLE IF NOT EXISTS site_pages (
 slug TEXT PRIMARY KEY NOT NULL,
 title TEXT NOT NULL,
 body TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_by TEXT REFERENCES users(id),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>=1)
);
CREATE TABLE IF NOT EXISTS site_page_revisions (
 id TEXT PRIMARY KEY NOT NULL,
 slug TEXT NOT NULL REFERENCES site_pages(slug),
 version INTEGER NOT NULL CHECK(version>=1),
 title TEXT NOT NULL,
 body TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 created_by TEXT REFERENCES users(id),
 UNIQUE(slug,version)
);
INSERT OR IGNORE INTO site_pages(slug,title,body) VALUES('about','О проекте','## Что это

Независимый архив общедоступных публикаций группы «Изнакурнож». Главное здесь — авторские статьи и посты: чтобы их можно было найти, перечитать и показать другим, даже если в самой группе они потеряются.

## Откуда тексты

Архив развивается. Первые три опубликованных текста — вымышленные образцы оформления, не реальные материалы Facebook. Настоящие публикации добавляются только после проверки оснований и прав на размещение.

## Что не публикуем

Имена и профили комментаторов, личные данные, закрытые материалы. Комментарии к постам пока не показываются вовсе.

## Почему «Изнакурнож»

Так называется группа, а название взято из «Понедельник начинается в субботу» братьев Стругацких — табличка на избушке на курьих ножках. Отсюда и НИИЧАВО, и картотека, и штампы.');
INSERT OR IGNORE INTO site_page_revisions(id,slug,version,title,body,created_at,created_by)
 SELECT 'seed-about-1',slug,version,title,body,updated_at,updated_by FROM site_pages WHERE slug='about' AND version=1;
INSERT OR IGNORE INTO schema_migrations(version) VALUES('0008_site_pages');
