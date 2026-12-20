# Изнакурнож архив — актуальный статус

**Сверено 21.12.2026: production #97, сортировка проверяется отдельно.** Задачи — в [BACKLOG.md](BACKLOG.md), правила агентов — в [AGENTS.md](AGENTS.md).

## Production

- [Рабочий сайт](https://iznakurnozh-archive.vercel.app): коммит `24a4eca` READY ([#97](https://github.com/ArrakturIL/iznakurnozh-archive/pull/97), автоматические превью веток отключены). [#81](https://github.com/ArrakturIL/iznakurnozh-archive/pull/81) — кликабельные подписи ссылок, [#82](https://github.com/ArrakturIL/iznakurnozh-archive/pull/82) — фильтр списков хэштегов и точная подсказка про ZIP, [#83](https://github.com/ArrakturIL/iznakurnozh-archive/pull/83) — карточка связи на «О проекте».
- Turso: раздельные Production (`iznakurnozh-archive`) и Preview (`iznakurnozh-preview-test`). В обеих базах подтверждены `0016_visit_counter` и `0017_archive_author_aliases` ([Preview](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50637726721) · [Production](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50638550827)).
- В рабочем архиве есть опубликованные материалы. Автоматического доступа к Facebook нет.
- Каталог, досье, статьи и кабинет работают. Проверки: [рубрики и иллюстрации](docs/qa/2026-12-rubrics-media-pages.md), [просмотр иллюстраций](docs/qa/2026-12-article-view-polish.md), [редактор](docs/qa/2026-12-edits-and-fixes.md).
- Ранние проверки: [оптимизация CI и Vercel](docs/qa/2026-12-ci-economy.md), [дизайн-аудит](docs/qa/2026-12-design-qa.md).

- [#85](https://github.com/ArrakturIL/iznakurnozh-archive/pull/85) и [#86](https://github.com/ArrakturIL/iznakurnozh-archive/pull/86): исправлены отступы и переносы в кабинете и публичной части. [#88](https://github.com/ArrakturIL/iznakurnozh-archive/pull/88): восстановлена чистая установка зависимостей в CI.

## Кабинет и техническая панель

- [Активность #43](docs/user-presence.md) (миграция 0011 в обеих БД) и закрытая [техпанель #45–#49](docs/technical-dashboard.md) для суперадмина; трафик Vercel на Hobby по API недоступен, в панели — ссылка на Usage.

## 20.12: «Страницы», превью, «Связь с нами»

- [PR #64](https://github.com/ArrakturIL/iznakurnozh-archive/pull/64) в `main`: «Управление → Страницы» — карточки с «где на сайте» и кнопкой, на телефоне без поломки.
- [PR #65](https://github.com/ArrakturIL/iznakurnozh-archive/pull/65): обложка карточки — первое показанное фото, «N фото», отрывки без `[[рис. N]]`.
- «Связь с нами» ([PR #66](https://github.com/ArrakturIL/iznakurnozh-archive/pull/66)): форма `/contact` (ссылка в подвале и карточка на «О проекте»), сообщения в базе, читают admin и superuser в «Управление → Сообщения», удаление насовсем. Миграция `0015_contact_messages` применена на Preview и Production 20.12 (с «да» владельца); форма на рабочем сайте включена. [docs/contact.md](docs/contact.md).

## 20.12: счётчик посетителей ([PR #70](https://github.com/ArrakturIL/iznakurnozh-archive/pull/70))

- Подвал: «Учёт посетителей: сегодня N · всего M», в «Технике» — 14 суток. Без cookie и сторонних сервисов ([docs/visit-counter.md](docs/visit-counter.md)). `0016_visit_counter` подтверждена в обеих базах.

## 20.12: импорт материалов (production)

- [Импорт](docs/import.md): JSON/ZIP → проверка → публикация, спорные права в очередь редакции. Повторы и изъятые тексты пропускаются, теги группы снимаются.
- Повторный импорт обновляет текст по исходной ссылке. [#76](https://github.com/ArrakturIL/iznakurnozh-archive/pull/76) заменяет галерею только при полном, исправном наборе. [Браузерный CI](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50628430937); реальный ZIP после выпуска не проверен.
- Рубрика «Социология» (`0013`) применяется через Actions, [Production подтверждён](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50561721781).

- [Визуальный QA 20.12](docs/qa/2026-12-20-visual-audit.md): 29 шаблонов; [#79](https://github.com/ArrakturIL/iznakurnozh-archive/pull/79) и [#80](https://github.com/ArrakturIL/iznakurnozh-archive/pull/80) опубликованы. Связку #81–83 проверили 11 браузерными сценариями на изолированной БД.

## Production: посты из группы → авторы ([PR #61](https://github.com/ArrakturIL/iznakurnozh-archive/pull/61), 20.12)

- Импорт по `author_url` заводит карточку автора, в кабинете «Посты из группы» со ссылкой на профиль Facebook и «Моё / Не моё» ([docs/import.md](docs/import.md)). `0014_facebook_authors` [применена](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/50566199134) на Preview и Production. Вживую владельцем не принято.

## Открытые ограничения

- Сортировка каталога готовится отдельно от пакета на 13:00: по дате оригинала или поступления, в обе стороны. Без даты оригинала используется дата поступления. На production ещё не выпущена.

- Регистрация открыта без подтверждения почты; восстановление пароля и транзакционная почта не реализованы. EU.org/Resend не подтверждены как активные. Реальные материалы требуют отдельного согласования прав, источников и порядка изъятия.
- Полный E2E ролей и обжалований на production и инвалидация CDN удалённых иллюстраций не подтверждены.
- [Правила разрешений](AGENTS.md) · [Инцидент регистрации](docs/production-auth-incident-2026-11-28.md).

- [#87](https://github.com/ArrakturIL/iznakurnozh-archive/pull/87) в Production: импорт распознаёт явно подтверждённые альтернативные ссылки, не объединяет авторов по имени. Две карточки одного автора объединены: все девять статей сохранились, старый адрес отвечает перенаправлением 302. [Проверки 0017](docs/qa/archive-author-aliases.md).
