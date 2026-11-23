# Изнакурнож архив — статус

**Проверено:** 2026-11-23, GitHub `main` и `feat/backend-schema-foundation`, CI, сообщения владельца о EU.org. Подробная история в Git. Статус чернового PR не равен состоянию production.

## Production: без изменений

- https://iznakurnozh-archive.vercel.app, Vercel READY, коммит `657fd08`, деплой `dpl_Byjt1FHVuW1C8yAYzBQHydu2bVix`.
- В `main` только Astro-фронтенд и **три вымышленные записи**; аккаунты, публикация и заявления не действуют.
- Turso Free `iznakurnozh-archive`, регион `aws-eu-west-1`: по последней read-only проверке 0 таблиц. Секрета приложения и соединения с сайтом нет.
- Бюджет: бесплатные GitHub, Vercel Hobby, Turso Free, без перерасхода.

## Основная разработка: draft PR #10

[PR #10](https://github.com/ArrakturIL/iznakurnozh-archive/pull/10), ветка `feat/backend-schema-foundation`. **Не слит в `main`**: серверные файлы отсутствуют в `main`. Новый PR #11 поверх этой работы пока не создан.

- Неприменённая схема SQLite/Turso; Astro SSR; отключённый по умолчанию вход (`AUTH_ENABLED=false`), пароли и сессии с техническими cookie, черновики, редактор и отправка статьи.
- Роли: `user`, `moderator`, `admin`, один `superuser`. Владельческий аккаунт не создавался. Модерация, роли, приостановка аккаунтов и отзыв сессий, журнал аудита.
- **Автопубликация**: окончательное согласие `admin/superuser` с проверкой прав атомарно публикует статью и записывает аудит. Публичные маршруты читают проверенные опубликованные статьи, но остальные демо-маршруты и индексация требуют доработки. `PUBLIC_ARCHIVE_ENABLED=false` по умолчанию.
- **Изъятие текста**: `/removal` и `/api/removal`, очередь `/cabinet/removals`, скрытие по решению сотрудника, не по анонимной жалобе. `TAKEDOWN_ENABLED=false` по умолчанию. Личные данные заявителя не отображаются публично.
- Админка: `/cabinet/admin` (сводка статей, жалоб, пользователей), `/cabinet/users`, `/cabinet/moderation`, `/cabinet/audit`, `/cabinet/removals`.
- **Новый этап: ограничения API** на `POST /api/auth/register` (5/час/IP), `POST /api/auth/login` (20/15 минут/IP) и `POST /api/removal` (3/час/IP). Атомарные SQLite-счётчики, HMAC-ключи вместо открытых IP, HTTP 429/`Retry-After`, отказ при отсутствии надёжного IP, `ABUSE_HASH_KEY` или базы. Таблица `rate_limit_buckets` добавлена **только в проект миграции**. Подробности: [docs/abuse-protection.md](docs/abuse-protection.md). До выпуска нужны безопасная очистка старых счётчиков, проверка нагрузки и отдельные решения о секретах/миграции.
- Успешные проверки до этого этапа: [CI #45245828739](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45245828739), [CI #45246295086](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45246295086). Проверки новой защиты прошли: [Site CI #45253614508](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45253614508), success: SQLite, типы, lint, build, Playwright, контраст.

## Домен, письма и cookie

- Владелец вручную создал DNS-зону `iznakurnozh.eu.org` в deSEC; NS: `ns1.desec.io`, `ns2.desec.org`. EU.org прошёл проверки SOA/NS и принял запрос `20261123204433-arf-7192`. **Одобрения и делегирования ещё нет.** [Хендофф](docs/domain-eu-org.md).
- Никаких покупок домена. Vercel остаётся хостингом. Владелец предпочёл Resend Free, **но сервис и письма не подключены**. Подтверждение email, восстановление пароля и исходящая очередь остаются блокерами для публичной регистрации. [План](docs/admin-and-email-plan.md).
- Только технически необходимые cookie для авторизации/безопасности, без трекеров. До запуска подготовить публичное объяснение назначения и срока хранения.

## Ожидающие решения и границы

- До реального запуска: почта и подтверждение адресов, проверенные права на тексты, эксплуатационная процедура изъятий, защита от спама и злоупотреблений, безопасные индексы/кеш, SQL-миграция, секреты и назначение владельца. Медиа BL-001 отложено.
- Facebook автоматически **не скрейпить**. Ручные ArchiveWeb.page/WACZ и отдельно согласованный офлайн-импорт. Не собирать комментарии и идентификаторы комментаторов по умолчанию.
- **Только по новому предметному «ок» владельца:** merge в `main`, production deploy, запись или удаление production-данных, миграции, секреты, расписания, новые сервисы, платные квоты, удаление веток. Старые ветки сохранить.
- Документы: [AGENTS.md](AGENTS.md), [README.md](README.md), [BACKLOG.md](BACKLOG.md), [docs/roles.md](docs/roles.md), [docs/turso.md](docs/turso.md), [docs/backend-plan-parked.md](docs/backend-plan-parked.md).
