# Изнакурнож архив — актуальный статус

**Сверено 20.12.2026 после выпуска #94.** Задачи: [BACKLOG.md](BACKLOG.md). Правила: [AGENTS.md](AGENTS.md).

## Production

- [Рабочий сайт](https://iznakurnozh-archive.vercel.app): коммит `f2e3292` READY. [#81](https://github.com/ArrakturIL/iznakurnozh-archive/pull/81) — кликабельные подписи ссылок, [#82](https://github.com/ArrakturIL/iznakurnozh-archive/pull/82) — фильтр списков хэштегов и точная подсказка про ZIP, [#83](https://github.com/ArrakturIL/iznakurnozh-archive/pull/83) — карточка связи на «О проекте».
- [#92](https://github.com/ArrakturIL/iznakurnozh-archive/pull/92): «Наверх» появляется после прокрутки. Проверено на рабочем `/archive`: клик возвращает в начало без смены адреса. [CI](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50643870153).
- [#94](https://github.com/ArrakturIL/iznakurnozh-archive/pull/94): исходные закладки рубрик, ровный нахлёст и матовая фактура. CI зелёный, Vercel Production READY.
- [#91](https://github.com/ArrakturIL/iznakurnozh-archive/pull/91): отступы карточки владельца, список авторов и ссылка на автора в статье.
- Turso: раздельные Production (`iznakurnozh-archive`) и Preview (`iznakurnozh-preview-test`). В обеих базах подтверждены `0016_visit_counter` и `0017_archive_author_aliases` ([Preview](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50637726721) · [Production](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50638550827)).
- В рабочем архиве есть опубликованные материалы. Автоматического доступа к Facebook нет.
- Каталог (девять рубрик), авторы, статьи, регистрация и кабинет работают. Приёмка: [рубрики и страницы](docs/qa/2026-12-rubrics-media-pages.md), [иллюстрации](docs/qa/2026-12-article-view-polish.md), [правки](docs/qa/2026-12-edits-and-fixes.md).

- [#85](https://github.com/ArrakturIL/iznakurnozh-archive/pull/85) и [#86](https://github.com/ArrakturIL/iznakurnozh-archive/pull/86): исправлены отступы и переносы в кабинете и публичной части. [#88](https://github.com/ArrakturIL/iznakurnozh-archive/pull/88): восстановлена чистая установка зависимостей в CI.

## Кабинет и техническая панель

- [Активность #43](docs/user-presence.md) (миграция 0011 в обеих БД) и закрытая [техпанель #45–#49](docs/technical-dashboard.md) для суперадмина; трафик Vercel на Hobby по API недоступен, в панели — ссылка на Usage.

## 20.12: «Страницы», превью, «Связь с нами»

- [#64](https://github.com/ArrakturIL/iznakurnozh-archive/pull/64): «Управление → Страницы» показывает, где на сайте виден материал.
- [PR #65](https://github.com/ArrakturIL/iznakurnozh-archive/pull/65): обложка карточки — первое показанное фото, «N фото», отрывки без `[[рис. N]]`.
- [#66](https://github.com/ArrakturIL/iznakurnozh-archive/pull/66): форма `/contact`, ссылка в подвале и карточка на «О проекте». Сообщения принимает редакция.

## 20.12: счётчик посетителей ([PR #70](https://github.com/ArrakturIL/iznakurnozh-archive/pull/70))

- Подвал: «Учёт посетителей: сегодня N · всего M», в «Технике» — 14 суток. Без cookie и сторонних сервисов ([docs/visit-counter.md](docs/visit-counter.md)). `0016_visit_counter` подтверждена в обеих базах.

## 20.12: импорт материалов (production)

- «Управление → Импорт»: выгрузка и ZIP одной зоной, проверка с миниатюрами. После подтверждения прав посты публикуются; если права нужно уточнить, идут на проверку. [Формат и правила импорта](docs/import.md).
- Повтор по той же ссылке обновляет ранее импортированный материал. [#76](https://github.com/ArrakturIL/iznakurnozh-archive/pull/76): полный набор заменяет галерею, при недостающих или битых фото прежняя галерея сохраняется. [CI](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50628430937).
- Рубрика «Социология» (`0013`) применена на Preview и Production через Actions: запуски [проверка](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561617359) и [применение](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561721781) на Production. Миграции дальше — тем же workflow ([AGENTS.md](AGENTS.md)).

- [Визуальный QA 20.12](docs/qa/2026-12-20-visual-audit.md): 29 шаблонов; [#79](https://github.com/ArrakturIL/iznakurnozh-archive/pull/79) и [#80](https://github.com/ArrakturIL/iznakurnozh-archive/pull/80) опубликованы. Связку #81–83 проверили 11 браузерными сценариями на изолированной БД.

## Production: посты из группы → авторы ([PR #61](https://github.com/ArrakturIL/iznakurnozh-archive/pull/61), 20.12)

- Импорт по `author_url` заводит карточку автора, в кабинете «Посты из группы» со ссылкой на профиль Facebook и «Моё / Не моё» ([docs/import.md](docs/import.md)). `0014_facebook_authors` [применена](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50566199134) на Preview и Production. Вживую владельцем не принято.

## Открытые ограничения

- Регистрация открыта без подтверждения почты; восстановление пароля и транзакционная почта не реализованы. EU.org/Resend не подтверждены как активные. Реальные материалы требуют отдельного согласования прав, источников и порядка изъятия.
- Независимый полный E2E всех ролей и обжалований на production, а также фактическая инвалидация CDN для удалённых иллюстраций не подтверждены. Локальные тесты SQLite не доказывают живую работу этих сценариев.
- Разрешения на выпуск, изменения базы, секреты, расписание и расходы действуют только для конкретного поручения. [Правила](AGENTS.md).

- [#87](https://github.com/ArrakturIL/iznakurnozh-archive/pull/87) в Production: импорт распознаёт явно подтверждённые альтернативные ссылки, не объединяет авторов по имени. Две карточки одного автора объединены: все девять статей сохранились, старый адрес отвечает перенаправлением 302. [Проверки 0017](docs/qa/archive-author-aliases.md).
