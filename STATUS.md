# Изнакурнож архив — актуальный статус

**Сверено 20.12.2026 после выпуска PR #76.** Задачи — в [BACKLOG.md](BACKLOG.md), правила агентов — в [AGENTS.md](AGENTS.md).

## Production

- [Рабочий сайт](https://iznakurnozh-archive.vercel.app): деплой от `main` на `c9c84c0` READY; [PR #76](https://github.com/ArrakturIL/iznakurnozh-archive/pull/76) с заменой фотографий уже опубликован.
- Turso: раздельные Production (`iznakurnozh-archive`) и Preview (`iznakurnozh-preview-test`). В обеих базах запрос к `schema_migrations` подтвердил `0016_visit_counter`.
- В рабочем архиве есть опубликованные материалы. Автоматического доступа к Facebook нет.
- Работают каталог с девятью рубриками, авторские досье, статьи, регистрация и кабинет. Иллюстрации, правка «О проекте», правки и отзыв статей выпущены ранее. Детали миграций и приёмки: [рубрики, иллюстрации и страницы](docs/qa/2026-12-rubrics-media-pages.md), [редактор и показ иллюстраций](docs/qa/2026-12-article-view-polish.md), [редактирование материалов](docs/qa/2026-12-edits-and-fixes.md).
- [QA #42](https://github.com/ArrakturIL/iznakurnozh-archive/pull/42): даты, пустая выдача, доступность, гостевой вход и иллюстрации. [Экономия CI и Vercel #23](docs/qa/2026-12-ci-economy.md) и [финальный этап прежнего дизайн-аудита #44](https://github.com/ArrakturIL/iznakurnozh-archive/pull/44) в production. Аудит 30.11: [доказательства](docs/qa/2026-12-design-qa.md).

## Кабинет и техническая панель

- [Активность #43](docs/user-presence.md) (миграция 0011 в обеих БД) и закрытая [техпанель #45–#49](docs/technical-dashboard.md) для суперадмина; трафик Vercel на Hobby по API недоступен, в панели — ссылка на Usage.

## Главная и CI

- 20.12, PR не в `main`: главная — 6 карточек + «Весь архив»; каталог по 24 (`?page=N`), а не до 100.

## 20.12: «Страницы», превью, «Связь с нами»

- [PR #64](https://github.com/ArrakturIL/iznakurnozh-archive/pull/64) в `main`: «Управление → Страницы» — карточки с «где на сайте» и кнопкой, на телефоне без поломки.
- [PR #65](https://github.com/ArrakturIL/iznakurnozh-archive/pull/65): обложка карточки — первое показанное фото, «N фото», отрывки без `[[рис. N]]`.
- «Связь с нами» ([PR #66](https://github.com/ArrakturIL/iznakurnozh-archive/pull/66)): форма `/contact` (ссылка в подвале), сообщения в базе, читают admin и superuser в «Управление → Сообщения», удаление насовсем. Миграция `0015_contact_messages` применена на Preview и Production 20.12 (с «да» владельца); форма на рабочем сайте включена. [docs/contact.md](docs/contact.md).

## 20.12: счётчик посетителей ([PR #70](https://github.com/ArrakturIL/iznakurnozh-archive/pull/70))

- Подвал: «Учёт посетителей: сегодня N · всего M», в «Технике» — 14 суток. Без cookie и сторонних сервисов ([docs/visit-counter.md](docs/visit-counter.md)). `0016_visit_counter` подтверждена в обеих базах.

## 20.12: импорт материалов (production)

- Страница «Импорт» в «Управлении» ([PR #56](https://github.com/ArrakturIL/iznakurnozh-archive/pull/56), переделка — PR «импорт одним потоком»): выгрузка и ZIP одной зоной → проверка с миниатюрами фото → записи сразу публикуются (с 20.12, PR #67; при «нужно уточнить права» — в очередь редакции). Рубрика — слагом или по-русски. Повторы и изъятые тексты пропускаются, хэштеги группы снимаются. Описание: [docs/import.md](docs/import.md).
- Повторный импорт по той же ссылке может обновлять ранее импортированный текст. [PR #76](https://github.com/ArrakturIL/iznakurnozh-archive/pull/76) также заменяет галерею ранее импортированной публикации: новый набор без дубля; при неполном или битом наборе прежние фото остаются. [CI с браузерным сценарием](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50628430937) зелёный. Импорт реального ZIP после выпуска не запускался.
- Рубрика «Социология» (`0013`) применена на Preview и Production через Actions: запуски [проверка](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561617359) и [применение](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561721781) на Production. Миграции дальше — тем же workflow ([AGENTS.md](AGENTS.md)).

## Production: посты из группы → авторы ([PR #61](https://github.com/ArrakturIL/iznakurnozh-archive/pull/61), 20.12)

- Импорт по `author_url` заводит карточку автора, в кабинете «Посты из группы» со ссылкой на профиль Facebook и «Моё / Не моё» ([docs/import.md](docs/import.md)). `0014_facebook_authors` [применена](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50566199134) на Preview и Production. Вживую владельцем не принято.

## Открытые ограничения

- Регистрация открыта без подтверждения почты; восстановление пароля и транзакционная почта не реализованы. EU.org/Resend не подтверждены как активные. Реальные материалы требуют отдельного согласования прав, источников и порядка изъятия.
- Независимый полный E2E всех ролей и обжалований на production, а также фактическая инвалидация CDN для удалённых иллюстраций не подтверждены. Локальные тесты SQLite не доказывают живую работу этих сценариев.
- Разрешения на merge, выпуск и действия с production, секретами, расписанием, расходами и удалением ограничены конкретным поручением. [Правила](AGENTS.md). [История инцидента регистрации](docs/production-auth-incident-2026-11-28.md).
