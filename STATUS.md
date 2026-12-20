# Изнакурнож архив — актуальный статус

**Сверено 20.12.2026.** Задачи — в [BACKLOG.md](BACKLOG.md), правила агентов — в [AGENTS.md](AGENTS.md). Статус релиза, проверки живого сайта и результаты локальных тестов учитываются отдельно.

## Production

- [Рабочий сайт](https://iznakurnozh-archive.vercel.app): `main` = `efc34c7` ([PR #58](https://github.com/ArrakturIL/iznakurnozh-archive/pull/58)), импорт из [PR #56](https://github.com/ArrakturIL/iznakurnozh-archive/pull/56) в production (деплой READY 20.12, `/cabinet/import` гостю отдаёт 403).
- Turso: раздельные Production (`iznakurnozh-archive`) и Preview (`iznakurnozh-preview-test`). В обеих последняя — `0013_rubric_sociology` (20.12, через workflow «Turso migration»): 9 рубрик. `/archive/r/sociology` отдаёт 200.
- Production-база пуста: 20.12 перед чисткой в ней было 9 статей, все из импорта (демо-текстов уже не было); по просьбе владельца они удалены вместе с 24 фото ([запуск](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50564174936)). Автоматического доступа к Facebook нет.
- Работают каталог с девятью рубриками, авторские досье, статьи, регистрация и кабинет. Иллюстрации, правка «О проекте», правки и отзыв статей выпущены ранее. Детали миграций и приёмки: [рубрики, иллюстрации и страницы](docs/qa/2026-12-rubrics-media-pages.md), [редактор и показ иллюстраций](docs/qa/2026-12-article-view-polish.md), [редактирование материалов](docs/qa/2026-12-edits-and-fixes.md).
- [QA #42](https://github.com/ArrakturIL/iznakurnozh-archive/pull/42): даты, пустая выдача, доступность, гостевой вход и иллюстрации. [Экономия CI и Vercel #23](docs/qa/2026-12-ci-economy.md) и [финальный этап прежнего дизайн-аудита #44](https://github.com/ArrakturIL/iznakurnozh-archive/pull/44) в production. Аудит 30.11: [доказательства](docs/qa/2026-12-design-qa.md).

## Кабинет и техническая панель

- [Активность #43](docs/user-presence.md): суперадмин видит последнее действие в списке пользователей, без истории страниц, IP и фонового опроса. Миграция 0011 есть в обеих БД.
- Закрытая панель [#45–#49](docs/technical-dashboard.md), только суперадмин. Владелец видел вживую 04.12. Трафик Vercel на Hobby по API недоступен (Observability → 402), в панели — ссылка на Usage.
- [#49](https://github.com/ArrakturIL/iznakurnozh-archive/pull/49): ограниченный журнал серверных сбоев сайта (не полный журнал Vercel), ссылка на расход Vercel. Таблица и миграция проверены чтением; преднамеренные ошибки на production не вызывались.

## 16.12: главная и CI

- [PR #54](https://github.com/ArrakturIL/iznakurnozh-archive/pull/54): блок «О проекте» внизу главной правится из кабинета («Страницы»), с историей и откатом. Шапка главной — в коде, по решению владельца. Без миграции: до первого сохранения показывается встроенный текст. Живое сохранение на production не проверялось.
- [PR #53](https://github.com/ArrakturIL/iznakurnozh-archive/pull/53): CI на `main` снова зелёный. Причина красного после #52 — формы изъятия в WebKit не возвращали фокус (WebKit держит скрытую кнопку в `activeElement`). Полная матрица Chromium/Firefox/WebKit прошла.

## 20.12: импорт материалов (production)

- Страница «Импорт» в разделе «Управление» кабинета суперпользователя ([PR #56](https://github.com/ArrakturIL/iznakurnozh-archive/pull/56)): выгрузка JSON Lines → проверка → черновики импортёра, без публикации. Повторы и изъятые по заявлению тексты пропускаются, хэштеги группы снимаются, фото из ZIP привязываются по номеру поста. Описание: [docs/import.md](docs/import.md).
- Выгрузка из 9 постов Ольги Палий и ZIP с 24 фото проверены локально: 9 к созданию, все фото сопоставились с 5 постами. 20.12 владелец импортировал их на production, потом попросил удалить (см. выше).
- Рубрика «Социология» (`0013`) применена на Preview и Production через Actions: запуски [проверка](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561617359) и [применение](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561721781) на Production. Миграции дальше — тем же workflow ([AGENTS.md](AGENTS.md)).

## Production: посты из группы → авторы ([PR #61](https://github.com/ArrakturIL/iznakurnozh-archive/pull/61), 20.12)

- Импорт по `author_url` заводит карточку автора, в кабинете «Посты из группы» со ссылкой на профиль Facebook и «Моё / Не моё» ([docs/import.md](docs/import.md)). `0014_facebook_authors` [применена](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50566199134) на Preview и Production. Вживую владельцем не принято.

## QA 04.12: исправления

- [PR #50](https://github.com/ArrakturIL/iznakurnozh-archive/pull/50) в production: сохранность текста, формы без данных в URL, поиск, фильтры, навигация, мобильный кабинет. [Матрица приёмки](docs/qa/2026-12-04-ux-fixes.md). Живые сценарии с записью на production не прогонялись.

## Открытые ограничения

- Регистрация открыта без подтверждения почты; восстановление пароля и транзакционная почта не реализованы. EU.org/Resend не подтверждены как активные. Реальные материалы требуют отдельного согласования прав, источников и порядка изъятия.
- Независимый полный E2E всех ролей и обжалований на production, а также фактическая инвалидация CDN для удалённых иллюстраций не подтверждены. Локальные тесты SQLite не доказывают живую работу этих сценариев.
- Разрешения на merge, выпуск и действия с production, секретами, расписанием, расходами и удалением ограничены конкретным поручением. [Правила](AGENTS.md). [История инцидента регистрации](docs/production-auth-incident-2026-11-28.md).
