# Изнакурнож архив — актуальный статус

**Сверено 20.12.2026.** Задачи — в [BACKLOG.md](BACKLOG.md), правила агентов — в [AGENTS.md](AGENTS.md). Статус релиза, проверки живого сайта и результаты локальных тестов учитываются отдельно.

## Production

- [Рабочий сайт](https://iznakurnozh-archive.vercel.app): `main` = `73542a8` ([PR #67](https://github.com/ArrakturIL/iznakurnozh-archive/pull/67)); импорт одним потоком ([PR #63](https://github.com/ArrakturIL/iznakurnozh-archive/pull/63)) в production (деплой READY 20.12).
- Turso: раздельные Production (`iznakurnozh-archive`) и Preview (`iznakurnozh-preview-test`). В обеих последняя — `0015_contact_messages` (20.12, workflow «Turso migration», [Production](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50610253215)). `/archive/r/sociology` отдаёт 200.
- Production-база: 20.12 тестовый импорт удалён по просьбе владельца ([запуск](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50564174936)); потом владелец импортировал 9 постов заново (черновики; на проверку — кнопкой на странице импорта, PR #63). Автоматического доступа к Facebook нет.
- Работают каталог с девятью рубриками, авторские досье, статьи, регистрация и кабинет. Иллюстрации, правка «О проекте», правки и отзыв статей выпущены ранее. Детали миграций и приёмки: [рубрики, иллюстрации и страницы](docs/qa/2026-12-rubrics-media-pages.md), [редактор и показ иллюстраций](docs/qa/2026-12-article-view-polish.md), [редактирование материалов](docs/qa/2026-12-edits-and-fixes.md).
- [QA #42](https://github.com/ArrakturIL/iznakurnozh-archive/pull/42): даты, пустая выдача, доступность, гостевой вход и иллюстрации. [Экономия CI и Vercel #23](docs/qa/2026-12-ci-economy.md) и [финальный этап прежнего дизайн-аудита #44](https://github.com/ArrakturIL/iznakurnozh-archive/pull/44) в production. Аудит 30.11: [доказательства](docs/qa/2026-12-design-qa.md).

## Кабинет и техническая панель

- [Активность #43](docs/user-presence.md) (миграция 0011 в обеих БД) и закрытая [техпанель #45–#49](docs/technical-dashboard.md) для суперадмина; трафик Vercel на Hobby по API недоступен, в панели — ссылка на Usage.

## 20.12: короткая главная и страницы каталога (PR, не в `main`)

- Главная: 6 последних карточек и кнопка «Весь архив: N документов». Каталог `/archive` (и рубрики): по 24 карточки, `?page=N`, кнопки «← Назад / номера / Дальше →». Раньше каталог молча обрезался на 100. Возврат из статьи помнит страницу. Тесты: `tests/backend/archive-pages.test.mjs`, `tests/fixtures/archive-pages.e2e.ts`. Merge — с «да» владельца.

## 16.12: главная и CI

- [PR #54](https://github.com/ArrakturIL/iznakurnozh-archive/pull/54): блок «О проекте» на главной правится из «Страниц». [PR #53](https://github.com/ArrakturIL/iznakurnozh-archive/pull/53): CI на `main` зелёный (фокус форм изъятия в WebKit).

## 20.12: «Страницы», превью, «Связь с нами»

- [PR #64](https://github.com/ArrakturIL/iznakurnozh-archive/pull/64) в `main`: «Управление → Страницы» — карточки с «где на сайте» и кнопкой, на телефоне без поломки.
- [PR #65](https://github.com/ArrakturIL/iznakurnozh-archive/pull/65): обложка карточки — первое показанное фото, «N фото», отрывки без `[[рис. N]]`.
- «Связь с нами» ([PR #66](https://github.com/ArrakturIL/iznakurnozh-archive/pull/66)): форма `/contact` (ссылка в подвале), сообщения в базе, читают admin и superuser в «Управление → Сообщения», удаление насовсем. Миграция `0015_contact_messages` применена на Preview и Production 20.12 (с «да» владельца); форма на рабочем сайте включена. [docs/contact.md](docs/contact.md).

## 20.12: импорт материалов (production)

- Страница «Импорт» в «Управлении» ([PR #56](https://github.com/ArrakturIL/iznakurnozh-archive/pull/56), переделка — PR «импорт одним потоком»): выгрузка и ZIP одной зоной → проверка с миниатюрами фото → записи сразу публикуются (с 20.12, PR #67; при «нужно уточнить права» — в очередь редакции). Рубрика — слагом или по-русски. Повторы и изъятые тексты пропускаются, хэштеги группы снимаются. Описание: [docs/import.md](docs/import.md).
- Открыт PR: повторный импорт обновляет ранее импортированные посты. Нужен для 17 заголовков «белого тезиса» (на сайте сейчас первые фразы).
- Выгрузка из 9 постов Ольги Палий и ZIP с 24 фото проверены локально: 9 к созданию, все фото сопоставились с 5 постами. 20.12 владелец импортировал их на production, потом попросил удалить (см. выше).
- Рубрика «Социология» (`0013`) применена на Preview и Production через Actions: запуски [проверка](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561617359) и [применение](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561721781) на Production. Миграции дальше — тем же workflow ([AGENTS.md](AGENTS.md)).

## Production: посты из группы → авторы ([PR #61](https://github.com/ArrakturIL/iznakurnozh-archive/pull/61), 20.12)

- Импорт по `author_url` заводит карточку автора, в кабинете «Посты из группы» со ссылкой на профиль Facebook и «Моё / Не моё» ([docs/import.md](docs/import.md)). `0014_facebook_authors` [применена](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50566199134) на Preview и Production. Вживую владельцем не принято.

## QA 04.12

- [PR #50](https://github.com/ArrakturIL/iznakurnozh-archive/pull/50) в production, [матрица](docs/qa/2026-12-04-ux-fixes.md). Живые сценарии с записью на production не прогонялись.

## Открытые ограничения

- Регистрация открыта без подтверждения почты; восстановление пароля и транзакционная почта не реализованы. EU.org/Resend не подтверждены как активные. Реальные материалы требуют отдельного согласования прав, источников и порядка изъятия.
- Независимый полный E2E всех ролей и обжалований на production, а также фактическая инвалидация CDN для удалённых иллюстраций не подтверждены. Локальные тесты SQLite не доказывают живую работу этих сценариев.
- Разрешения на merge, выпуск и действия с production, секретами, расписанием, расходами и удалением ограничены конкретным поручением. [Правила](AGENTS.md). [История инцидента регистрации](docs/production-auth-incident-2026-11-28.md).
