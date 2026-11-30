# Evidence: rubrics, illustrations, editable pages

## A. Rubrics — production

Historical PR record and continuation evidence: [PR #27](https://github.com/ArrakturIL/iznakurnozh-archive/pull/27). The earlier pending statements in the record below are superseded by the later acceptance and production entries.

## Рубрики архива

Восемь рубрик из БД, выбор при подаче, версии и журнал изменений, фильтр каталога, страницы рубрик и sitemap. Миграция 0006 независима от 0005.

## Доказательства на текущем этапе

- База и рабочий деплой на старте: `a584109fe876f28d21b432f2fbd00759e3429bd7`, [Vercel READY](https://vercel.com/nemo-3e05/iznakurnozh-archive/8iM1pQQoFQC1oz6cVTSjLAH6Thos).
- Head: `ab369d9c8943f83eccd1218d6d2d33f089796882`. [Site CI, verify](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46444635712). [Preview deployment](https://vercel.com/nemo-3e05/iznakurnozh-archive/EHXihRyxeEPHWu4PeqaEpn8Tw9zr), READY.
- Локально: `node --test tests/backend/*.test.mjs` — 70/70. `python3 -m unittest discover -s tests/backend -p 'test_*.py'` — 9/9. Astro check — 0 ошибок, lint, build и контраст прошли. Chromium на локальном HTTPS прошёл сценарий через реальные API и страницы: отказ при подаче без рубрики, сохранение с history и подача, 404/noindex, вкладки и сочетание фильтров на 375/1280 в обеих темах. Скриншоты этого теста относятся только к локальному стенду.
- Проверки миграции: реальная SQLite в памяти, 0001→0006, вторая копия с пользователями, профилем и тремя опубликованными записями перед 0006. Старые записи остались с NULL.
- 30.11.2026 около 15:00 UTC. Обе Turso сообщили версии 0001–0004. Preview перед изменениями: users=1, profiles=0, articles=1, revisions=0, published=1.
- Развёрнутый Preview: `GET /api/articles → 503 {"error":"Система аккаунтов пока недоступна."}`; `POST /api/auth/register → 503 «Регистрация пока недоступна.»`; `GET /cabinet/new → 200 «Редактор сейчас отключён.»`; `GET /archive/r/history → 404`.
- Причина подтверждена метаданными Vercel: существующие Preview-настройки AUTH_ENABLED, PUBLIC_ARCHIVE_ENABLED, TAKEDOWN_ENABLED и TURSO_DATABASE_URL ограничены прежними ветками feat/*; для ABUSE_HASH_KEY также есть ограничение по ветке. Preview TURSO_AUTH_TOKEN уже общий. Значения секретов не запрашивались. Применение настроек к gpt/rubrics требует решения владельца по границам ТЗ.
- Миграции Preview/Production, merge, production smoke и авторизованный Preview QA ожидают. Следующие функции B/C ожидают завершения A.
## Continuation evidence — 2026-11-30, 15:26 UTC (read-only reconciliation)

- Head remains `ab369d9c8943f83eccd1218d6d2d33f089796882`; main/production still `a584109fe876f28d21b432f2fbd00759e3429bd7`. [CI verify #46444635712](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46444635712) independently confirmed **success**; both fresh/seeded migration subtests passed. [Local rubric screenshots artifact](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46444635712/artifacts/15389734856) (ZIP 235120 bytes). This artifact is local SQLite, NOT authenticated deployed Preview QA.
- Latest [Preview READY](https://vercel.com/nemo-3e05/iznakurnozh-archive/8e6nkGTSjuKT3jkPSDTAxMj2YoHE), deployment `dpl_8e6nkGTSjuKT3jkPSDTAxMj2YoHE`, same head. Preview-wide env entries now exist for AUTH_ENABLED, PUBLIC_ARCHIVE_ENABLED, TAKEDOWN_ENABLED, TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, ABUSE_HASH_KEY; no secret values read and no changes made in this continuation.
- Turso read-only query `SELECT * FROM schema_migrations WHERE version='0006_rubrics'` on `iznakurnozh-preview-test` → 0006_rubrics applied_at **2026-11-30T15:06:39.974Z**. Prior pre-migration counts from original PR report: users=1, profiles=0, articles=1, revisions=0, published=1. Exact previous DDL invocation and before schema output not available in this session; do not reconstruct them as execution logs.
- After, read-only SQL: `SELECT name,sql FROM sqlite_master WHERE name IN ('rubrics','articles','article_revisions','idx_articles_rubric_status_date')` confirms rubrics table, `articles.rubric_slug TEXT REFERENCES rubrics(slug)`, `article_revisions.rubric_slug TEXT REFERENCES rubrics(slug)`, `CREATE INDEX idx_articles_rubric_status_date ON articles(rubric_slug,status,published_at)`. Table: `rubrics(slug TEXT PRIMARY KEY NOT NULL CHECK(...),label TEXT NOT NULL,hashtag TEXT,sort_order INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`. Eight seeds in required order, all hashtag NULL.
- Current Preview counts: users=2 (one user, one superuser), profiles=0, articles=2, published=1, revisions=1, rubrics=8, assigned=1. One old published article still NULL, one newly submitted user article history (created 15:08:37.157Z, submitted 15:08:54.408Z). No article.rubric_changed audit event yet; last audit is 2026-11-28. DB state supports author submit, not staff QA or screenshots.
- Guest HTTP GET via Vercel connector (not curl): /archive 200, /archive?rubric=history&year=2026&sort=old 200, /archive/r/history 200 (heading История, count 0), /archive/r/unknown 404, /cabinet/new 200 (guest sign-in required, editor not globally disabled), /sitemap.xml 200. Header noindex on live unknown route not independently retrieved; covered by local CI.
- Production read-only: versions 0001–0004, no rubrics table; users=2, profiles=1, articles=3, published=3. 0006 not applied in production. Existing missing 0005 marker is outside this task.
- **Remaining gate:** authenticated deployed Preview QA as author and staff, including screenshots at 375/1280, both themes, and staff rubric change/audit. Connected browser unavailable in this chat (originating browser context required); shell DNS fails for GitHub and Vercel; Vercel GET connector cannot perform login/POST and private API returned 401. Do not claim this gate passed or merge ahead of it. No production writes, merges, deploys, secret/env changes, or B/C work in this continuation.


## Owner acceptance and Production migration
- Owner manually accepted the deployed Preview in chat on 2026-11-30. This is owner acceptance, not independent authenticated staff screenshots. Local rubric screenshots remain linked above.
- Production migration executed BEFORE merge against `iznakurnozh-archive`, using the six exact statements of `db/migrations/0006_rubrics.sql` at head `ab369d9` via Turso schema/write connector (six individual calls, not one atomic transaction). DDL 0 affected, rubric seed INSERT 8 affected, version INSERT 1 affected. Timestamp from schema_migrations: 2026-11-30T15:35:21.713Z.
- Before: sqlite_master excerpt: articles and article_revisions existed without rubric_slug; rubrics and idx_articles_rubric_status_date absent. Counts: users=2, profiles=1, articles=3, revisions=0, published=3.
- After: [2,1,3,0,3,8,0,0] (users, profiles, articles, revisions, published, rubrics, assigned, non-null hashtags). sqlite_master: article_revisions: added rubric_slug TEXT REFERENCES rubrics(slug); articles: added rubric_slug TEXT REFERENCES rubrics(slug); idx_articles_rubric_status_date: CREATE INDEX idx_articles_rubric_status_date ON articles(rubric_slug,status,published_at); rubrics: CREATE TABLE rubrics (
  slug TEXT PRIMARY KEY NOT NULL CHECK(length(slug) BETWEEN 1 AND 64 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug GLOB '[a-z]*' AND substr(slug,-1) != '-'),
  label TEXT NOT NULL,
  hashtag TEXT,
  sort_order INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
).
- Existing 3 publications retained, none assigned a rubric. No 0005 change. Owner authorized squash merge and automatic production deploy under the task.

## A production smoke
- Squash merge `618576c747291e7dd8d26915e9f0a6a4b113b0a8`, Vercel READY [dpl_98Favzu8weGZMGP3L726pV8v5u6F](https://vercel.com/nemo-3e05/iznakurnozh-archive/98Favzu8weGZMGP3L726pV8v5u6F). Public origin https://iznakurnozh-archive.vercel.app.
- Guest HTTP via Vercel fetch (not shell curl): [{"path":"/archive","status":200,"heading":"Архив","rubrics":true,"withoutRubric":3},{"path":"/archive?rubric=history","status":200,"heading":"Архив","rubrics":true,"withoutRubric":0,"canonical":"https://iznakurnozh-archive.vercel.app/archive/r/history"},{"path":"/archive/r/history","status":200,"heading":"История","rubrics":true,"count":"Материалов в рубрике: 0","withoutRubric":0,"canonical":"https://iznakurnozh-archive.vercel.app/archive/r/history"},{"path":"/archive/r/unknown","status":404,"heading":"Рубрика не найдена","rubrics":false,"withoutRubric":0},{"path":"/sitemap.xml","status":200,"rubrics":false,"withoutRubric":0}]
- No existing records were edited or deleted.

## B. BLOB probe — before implementation

Preview Turso only, 2026-11-30 around 15:38 UTC. [Build and logs](https://vercel.com/nemo-3e05/iznakurnozh-archive/HqGpFfezp4v1FFNccDYi4CbMQsBv), commit `b4c0b2556888548f0bdbe877962f6d39c19d5457`. Command: `node scripts/probe-media-preview.mjs` during the dedicated Preview build; same installed @libsql/client over HTTPS, guarded by Preview branch and exact DB hostname. Random bytes bound as BLOB, full BLOB read back, SHA-256 and byte count compared. Each successful probe explicitly deleted its own row, then rolled back the isolated table. Independent read-only sqlite_master query returned 0 matching tables. No app data touched. Build hook removed before feature implementation.

| Bytes | Result | Insert + read round trip (ms) |
|---:|---|---:|
| 500000 | OK | 1005 |
| 1500000 | OK | 585 |
| 3000000 | OK | 732 |

MEDIA_MAX_BYTES = 1500000, capped per task. Cache decision: Vercel [all-plan tag invalidation](https://vercel.com/changelog/tag-based-cache-invalidation-now-available-for-all-responses); [Function API](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package), use deletion by article tag, no new secret. Actual live purge QA remains outstanding.

B implementation/CI, Preview migration and verification, merge, production migration/deploy/smoke: pending. C: pending.

Known A deviation: owner manually accepted deployed Preview; automated screenshots are local SQLite only; original exact Preview pre-migration command and schema output unavailable. HTTP status proof via Vercel GET connector instead of shell curl.


CI #720 (32f5149): 37 normal E2E passed, all backend/type/lint/build checks passed; 2 new media browser scenarios failed on first real WebP upload (400). Reproduced with local Chromium canvas: 558-byte RIFF, VP8X flag 0x20, ICCP 456 bytes, VP8 64 bytes. Fix: permit structurally valid ICC colour profile while still refusing EXIF/XMP/animation. Actual browser-produced bytes added as regression fixture.

## B final release record (supersedes earlier pending notes)

## B. Иллюстрации

- Preview-only проба @libsql/client HTTPS: 500000 bytes OK 1005ms, 1500000 OK 585ms, 3000000 OK 732ms; SHA-256 совпал, пробные строки удалены, таблица отсутствует. [Логи](https://vercel.com/nemo-3e05/iznakurnozh-archive/HqGpFfezp4v1FFNccDYi4CbMQsBv). Временный build hook удалён; MEDIA_MAX_BYTES=1500000.
- 0007: хранилище BLOB, метаданные, мягкое удаление; лимиты, хеш, проверка RIFF/VP8/VP8L/VP8X, приватность, транзакционная проверка ссылок и alt при подаче. Повторная загрузка того же мягко удалённого файла восстанавливает тот же ID. Аудит.
- Клиент: JPEG/PNG/WebP/GIF → WebP, размер ≤1600px, панель, подписи, вставка токенов и публичные/редакционные figure. CDN tags + dangerouslyDeleteByTag через уже установленную зависимость Vercel adapter, [документация](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package); реальная проверка CDN ещё не проведена.
- Backend и реальные браузерные/API тесты, скриншоты ≤300КБ. Evidence `docs/qa/2026-12-rubrics-media-pages.md` включает A и пробу B.

CI и Preview QA ожидают. 0007 ещё не применялась в Preview/Production; B не слит, C не начат.

## Evidence before Preview 0007
- Current Preview `dpl_2qSSPy3iQajSQkFW2akcvtAfjZA4`, [READY](https://vercel.com/nemo-3e05/iznakurnozh-archive/2qSSPy3iQajSQkFW2akcvtAfjZA4), head `32f5149`.
- [CI #720](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46454894141), backend tests, schema, astro check, lint, build passed; browser checks in progress.
- Preview before 0007 read-only: users=2, profiles=0, articles=2, revisions=2, published=2, versions 0001–0004 and 0006. sqlite_master: no media_files/idx_media_article_active/idx_media_hash_active, articles has rubric_slug. Await green CI before applying 0007.
- A independent audit confirmed on Preview after owner approval: article.rubric_changed `Без рубрики → physics` at 15:32:03.205Z; article.approved `Принято` at 15:33:43.988Z; published history=1, physics=1. Include in final evidence.

## CI #720 failure and fix
- #720 completed red: both media Chromium tests failed on first WebP upload; 37 ordinary E2E passed, 13 specialized passed, 6 skipped.
- Reproduced in actual local Chromium canvas: VP8X flag 0x20 and ICCP 456 bytes (ordinary sRGB profile). Original parser rejected ICCP. Fix `1662964`: accept structurally valid ICCP, still reject EXIF/XMP/animation, add regression using actual Chromium-generated bytes. Added HTTP response diagnostics and local failed-test artifact retention.
- Current [CI #721](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46456570289) is in progress; do not apply 0007 until green.

## B release acceptance
CI #721 success; [media screenshots](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46456570289/artifacts/15397361946). Owner accepted Preview manually in chat. Independent read-only Preview check: migration 0007 present, active media count 0; no independent authenticated live upload or CDN purge proof. Production 0007 applied before merge using four exact SQL statements from accepted head (separate calls). Counts before users/profiles/articles/revisions/published=2/1/3/0/3, after unchanged, media=0. Both indexes and table verified. Migration timestamp 2026-11-30T16:11:15.947Z. No existing content changed.

Production B: squash `f6cfa6106d50ca346c492c86a283211f8c344094`; [READY deployment](https://vercel.com/nemo-3e05/iznakurnozh-archive/3ExTE6Dj9hHsEqF6PdskVYJYMPd3). Guest smoke (Vercel HTTP connector, not curl): [{"path":"/","status":200},{"path":"/archive","status":200},{"path":"/about","status":200},{"path":"/media/eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee.webp","status":404}]. No real publication uploaded to production.

## C implementation

Baseline production `/about` on f6cfa61 returned 200 with original four clauses. Seed generated directly from the original Astro source, no wording changes. The fallback and seed share text verified by test. Migration 0008, preview/production QA and deployment pending. No new dependencies.


## C final release record (supersedes earlier pending notes)

## C. Редактируемые страницы
Миграция 0008 с точным исходным текстом «О проекте», безопасный markdown-рендерер без зависимостей, права admin/superuser, сохранение по version, история и восстановление с аудитом. Блок 7-И неизменяемый. Публичный fallback при отсутствии записи или БД. Тесты API/SQLite/браузер, до/после и редактор/история в артефактах. Доказательства A и B дополнены в docs/qa/2026-12-rubrics-media-pages.md.
CI и Preview QA ещё не подтверждены; миграция не применена.

CI #723 failed TypeScript nullability in nested async callback, fixed in `eff1168`. CI #724 success: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46460320474 ; screenshots https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46460320474/artifacts/15399410695 . Preview READY on same SHA. Migration 0008 applied via five separate SQL statements (not atomic); before users/articles/media=2/2/0, after [[2,2,0,1,1,1]], migration [["0008_site_pages","2026-11-30T16:27:01.700Z"]]. Guest smoke [{"path":"/about","status":200,"clauses":4,"removal":true,"editor":false},{"path":"/cabinet/pages","status":403,"clauses":0,"removal":false,"editor":false},{"path":"/cabinet/pages/about","status":403,"clauses":1,"removal":false,"editor":true}]. Awaiting authenticated owner acceptance; production unchanged.

Owner gave green light in chat. Production 0008 applied before merge via five exact SQL statements (separate calls). Existing counts unchanged: users/profiles/articles/revisions/media=2/1/3/0/0. One page and one matching initial revision verified. Migration [["0008_site_pages","2026-11-30T16:29:19.373Z"]]. Authenticated deployed Preview acceptance by owner; no independent authenticated browser access.

Production READY: `1e65c9624e57b24fc18cdac1db9d20c70a31c4fe`, https://vercel.com/nemo-3e05/iznakurnozh-archive/Cjfc2uHY7K5bPnD1AxvkwcvFsPFb . Guest smoke: [{"path":"/","status":200},{"path":"/archive","status":200},{"path":"/archive/r/history","status":200},{"path":"/about","status":200,"clauses":4,"removal":true,"editLink":false},{"path":"/cabinet/pages","status":403},{"path":"/cabinet/pages/about","status":403},{"path":"/media/eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee.webp","status":404},{"path":"/sitemap.xml","status":200}]. No production editor writes performed.
