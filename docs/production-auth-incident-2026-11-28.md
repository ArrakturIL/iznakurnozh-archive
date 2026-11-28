# Передача ревьюеру: отказ регистрации в production (28.11.2026)

**Состояние: неисправность НЕ устранена.** Владелец просил зафиксировать факты для независимого ревью Claude. Этот файл описывает уже совершённые операции и доказательства, а не инструкции автоматически менять production.

## Симптом и воспроизведение

- Сайт: https://iznakurnozh-archive.vercel.app
- После попытки реальной регистрации владелец получил: **«Защита от частых запросов временно недоступна.»**
- Это сообщение возвращает `POST /api/auth/register` с HTTP 503 из блока `catch` вокруг `guardPublicWrite(database(),'auth-register',clientAddress)` в `src/pages/api/auth/register.ts`. Аналогичный блок есть в `src/pages/api/auth/login.ts`.
- `src/server/rate-limit.ts`: `guardPublicWrite` валидирует доверенный `clientAddress`, проверяет `ABUSE_HASH_KEY`, затем выполняет `INSERT ... ON CONFLICT ... RETURNING hits` в `rate_limit_buckets` через Turso. Любая ошибка обёрнута одним 503, поэтому исходное сообщение **не определяет причину**.

## Проверенные артефакты и текущее состояние

1. **GitHub:** backend/UI из PR #10 слит squash в `main`, коммит `cfd180fb2ea391576d5e13e969ff1337ef103786`. Исправление диагностики PR #14 также слито squash в `main`, коммит `90145b5b62012de5c118d0b1ab9c7501cd0e8e96`. CI PR #14: [workflow 46171728891](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46171728891), **success**. Эти тесты проходили на локальной SQLite; не подтверждают production Turso.
2. **Vercel:** production deployment для `90145b5` — **READY**, alias `iznakurnozh-archive.vercel.app`. В Production `AUTH_ENABLED=true`, `PUBLIC_ARCHIVE_ENABLED=false`, `TAKEDOWN_ENABLED=false`, `TURSO_DATABASE_URL` (encrypted) и `ABUSE_HASH_KEY` (sensitive) существуют. `TURSO_AUTH_TOKEN` в Vercel **одна общая Sensitive-переменная с targets [production, preview]**, без gitBranch. Кроме неё сохранились branch-scoped Preview URL/HMAC. **Ни наличие, ни target переменной не доказывают доступность рабочей базы.** Значения секретов не раскрывались.
3. **Turso:** базы две, в одной группе `default`: production `iznakurnozh-archive` (`libsql://iznakurnozh-archive-arrakturil.aws-eu-west-1.turso.io`) и тестовая `iznakurnozh-preview-test` (отдельная). По явному разрешению владельца в production созданы 14 таблиц и применены SQL-миграции `0001_initial`, `0002_article_appeals`, `0003_removal_appeals`. Read-only запросы подключённого Turso MCP подтверждают версии и таблицы. На последней проверке `users=0`, `articles=0`, `rate_limit_buckets=0`. **Это проверяет доступ MCP, а не токена из Vercel.** Тестовые пользователи и статьи не копировались.
4. **Production диагностический endpoint:** `GET https://iznakurnozh-archive.vercel.app/api/health/auth` (добавлен PR #14) на коммите `90145b5` вернул **HTTP 503** и:
   ```json
   {"db":"unavailable","errorCode":"SERVER_ERROR","clientAddressValid":true,"rateSecretValid":true}
   ```
   Код endpoint делает только `SELECT 1` через `database()` и проверяет форму IP/наличие HMAC-ключа. **IP и длина HMAC исключены для этого конкретного запроса; соединение приложения с рабочей Turso не удалось.** `SERVER_ERROR` слишком общий: невозможно утверждать, что это именно токен, сетевой доступ, URL, транспорт libSQL или иной сбой.
5. **Preview:** ранее регистрация, сессии, кабинет и тестовые публикации действительно работали с тестовой Turso. Однако Preview диагностического PR #14 (другая ветка) вернул `db: unavailable`, `clientAddressValid: true`, `rateSecretValid: false`; на этой ветке не было branch-scoped секретов, поэтому результат **не эквивалентен production**.
6. **Ошибки Vercel:** существующие `catch` в авторизации прятали исходные исключения. PR #14 добавил безопасную запись класса ошибки/кода на auth rate-limit (без токенов, SQL, IP) и временный read-only endpoint, но точная внутренняя ошибка до сих пор не установлена. Запросы к runtime logs в предыдущей сессии не дали полезных записей; часть запросов превышала retention Hobby.
7. **Публичный интерфейс:** после включения `AUTH_ENABLED=true` и новой сборки форма входа/регистрации стала активной; это **не равно успешно созданному пользователю**. Владелец получил реальную 503 при регистрации.

## Где проверять в первую очередь

- `src/server/db.ts`: валидирует `TURSO_DATABASE_URL`, создаёт `createClient({url,authToken})`. Проверить, **на каком именно шаге** падает production `SELECT 1`: конструкция клиента, HTTP/libSQL транспорт, авторизация Turso или URL. Не выводить токен или полный error.message в публичные ответы.
- Vercel Production env: `TURSO_DATABASE_URL` должен указывать на `iznakurnozh-archive`, `TURSO_AUTH_TOKEN` должен иметь необходимые права на эту базу. **Один общий token для Production+Preview сейчас факт; не перезаписывать его вслепую, иначе можно сломать Preview.** Не считать платформенные API tokens Turso (видны в Turso Dashboard API Tokens) эквивалентом database-access token.
- Провести **неразрушающую** проверку `SELECT 1` из production runtime прежде любых попыток записи/регистрации; затем проверить `guardPublicWrite` и реальную регистрацию. Права существующего токена пока НЕ подтверждены и НЕ опровергнуты.
- Убрать или закрыть публичный `/api/health/auth` после диагностики (выводит только ограниченные статусы, но оставлять в production постоянно не следует).
- После успешного подключения проверить реальную регистрацию/вход без публикации личных данных и не переносить тестовую БД. Восстановить правильные env-scope и секреты без вывода их значений.
- `AGENTS.md`: merge в main, новый production deploy, изменение секретов и production data требуют нового явного согласия владельца на конкретное действие. **Текущее поручение владельца — обновить документацию для Claude, а не продолжать производство.**

## Ссылки

- PR #10: https://github.com/ArrakturIL/iznakurnozh-archive/pull/10
- PR #14: https://github.com/ArrakturIL/iznakurnozh-archive/pull/14
- Production commit: https://github.com/ArrakturIL/iznakurnozh-archive/commit/90145b5b62012de5c118d0b1ab9c7501cd0e8e96
- `src/pages/api/health/auth.ts`: проверочный маршрут (временный)
- `src/pages/api/auth/register.ts`, `src/server/rate-limit.ts`, `src/server/db.ts`: путь отказа.
