# Изнакурнож архив — актуальный статус

**Сверка: 28.11.2026. КРИТИЧЕСКИ: регистрация production НЕ работает.** Главная точка передачи задачи Claude: [разбор инцидента и подтверждённые факты](docs/production-auth-incident-2026-11-28.md).

## Ветки, PR, выпуск

- `main`: PR [#10](https://github.com/ArrakturIL/iznakurnozh-archive/pull/10) слит squash, commit `cfd180fb2ea391576d5e13e969ff1337ef103786`, реализован backend + кабинет + публичный сайт. PR [#14](https://github.com/ArrakturIL/iznakurnozh-archive/pull/14) слит squash, commit **`90145b5b62012de5c118d0b1ab9c7501cd0e8e96`**, добавлены безопасные auth-логи и **временный публичный диагностический endpoint** `/api/health/auth`. CI PR #14 [#46171728891](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46171728891) = **success** (не проверяет облачную базу).
- Production [iznakurnozh-archive.vercel.app](https://iznakurnozh-archive.vercel.app) на коммите `90145b5`, Vercel **READY**. Главная/каталог работают с тремя вымышленными демоматериалами, `/cabinet` для гостя перенаправляет на `/login`.
- Публичный сайт **не является функционально завершённым**. Формы регистрации и входа отображаются активными, но пользователь получил **«Защита от частых запросов временно недоступна.»** при регистрации: HTTP 503 из `guardPublicWrite`. Успешная реальная регистрация на production не подтверждена.
- Старые PR #11/#12/#13 и #9 закрыты без merge. Пользователь сообщил, что **сам** позже почистит оставшиеся ветки; не удалять их автоматически. Текущая документальная ветка: `docs/production-auth-incident-handoff-20261128`; изменения не слиты в main.

## Реальные окружения

| | Production | Preview |
|---|---|---|
| Turso database | `iznakurnozh-archive` | `iznakurnozh-preview-test` |
| Схема | `0001_initial`, `0002_article_appeals`, `0003_removal_appeals`, всего 14 таблиц | Те же миграции |
| Данные | По последней проверке 0 users, 0 articles, 0 rate buckets | Существуют тестовые аккаунты/статьи, не копировались |
| Приложение | Развёрнуто, но **нет успешного SELECT 1 с его credentials** | В прежнем Preview работали аккаунты/публикации |
| Vercel AUTH_ENABLED | `true` | `true` на исторических feature-ветках |
| Vercel PUBLIC_ARCHIVE_ENABLED / TAKEDOWN_ENABLED | оба `false` | оба `true` на feature-ветках |

В Vercel production присутствуют `TURSO_DATABASE_URL` (encrypted), `ABUSE_HASH_KEY` (sensitive); **единственный `TURSO_AUTH_TOKEN` — shared Sensitive env var на targets `[production, preview]`**, без привязки к ветке. Отдельный тестовый токен не создавать/не заменять предположениями, не выводить секреты. Production Turso и Preview Turso находятся в группе `default`, но это само по себе не подтверждает database token scope.

## Диагностика сбоя (подтверждено)

На production `GET /api/health/auth` после PR #14 ответил **503**:
```json
{"db":"unavailable","errorCode":"SERVER_ERROR","clientAddressValid":true,"rateSecretValid":true}
```

Это доказало: конкретный production runtime корректно получает clientAddress, секрет для лимитов выглядит корректным, но `database().execute('SELECT 1')` **завершился ошибкой**. `SERVER_ERROR` не устанавливает её точную причину. Подключённый Turso MCP независимо видит таблицы и версии миграций, но использует собственный доступ, а не токен runtime Vercel. **Гипотезу о неверных правах токена НЕ считать доказанной.**

Код для ревью: `src/server/db.ts`, `src/server/rate-limit.ts`, `src/pages/api/auth/register.ts`, `src/pages/api/auth/login.ts`, `src/pages/api/health/auth.ts`. Подробные ссылки, история и следующая проверка: [docs/production-auth-incident-2026-11-28.md](docs/production-auth-incident-2026-11-28.md). Временный endpoint нужно удалить/защитить после диагностики.

## Правила и границы

- Владелец принимает ограниченную браузерную QA-матрицу как завершённую на данном этапе. Это не отменяет необходимость исправить фактический сбой backend.
- Не делать новую регистрацию/тестовые записи в production без ясной цели и согласия владельца. Никакого автоматического импорта FB, платных квот и новых сервисов. Почта и домен остаются отложенными и **не являются объяснением текущей ошибки подключения**.
- На данный момент поручено **только обновить документацию для независимого ревью Claude**. Без нового конкретного разрешения не делать merge/push в main, production deploy, изменение секретов или production data.
- Канон: `AGENTS.md` (процесс), `STATUS.md` (операционный статус) и этот [отчёт об инциденте](docs/production-auth-incident-2026-11-28.md). Свежие GitHub, Vercel и Turso артефакты всегда приоритетнее документов.
