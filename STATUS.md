# Изнакурнож архив — актуальный статус

**Сверено 30.11.2026 с GitHub, Vercel и Turso.** Предыдущая сводка от 28.11 устарела; историческое состояние сохранено в Git и документах инцидента.

## Production

- Рабочий сайт: https://iznakurnozh-archive.vercel.app, Production READY, PR #34 `65a36942b89925410fa05bd9cabd04de26b8e3c7`, deployment `dpl_3YLEumYhRJ4RkWBS5C1C7D6uPk3G`; CI #742 success; /, /archive, /authors — 200, «3 публикации».
- Turso `iznakurnozh-archive`: версии 0001–0010; маркер 0005 восстановлен 30.11.2026 в обеих БД после проверки отсутствия старых ключей цвета. До/после 0006: 2 пользователя, 1 профиль, 3 опубликованные статьи, 0 редакций; добавлено 8 рубрик, старые материалы без рубрики.
- Три демонстрационных текста, не настоящие публикации Facebook, были записаны по поручению владельца на аккаунт немо: «Записка про трамвай номер семь», «Как мы чинили радиоприёмник», «О пользе длинных вечеров». Автоматического сбора Facebook нет.
- A. Рубрики: [PR #27](https://github.com/ArrakturIL/iznakurnozh-archive/pull/27), [CI success](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46444635712), Preview принят владельцем; 0006 на обеих БД. Production smoke: /archive, /archive?rubric=history, /archive/r/history, /sitemap.xml — 200, неизвестная рубрика — 404.
- B. Иллюстрации: [PR #28](https://github.com/ArrakturIL/iznakurnozh-archive/pull/28), CI #721 success, 0007 на обеих БД, Preview принят владельцем, Production READY, smoke /, /archive, /about 200, случайный media hash 404.
- C. Редактируемые страницы: [PR #29](https://github.com/ArrakturIL/iznakurnozh-archive/pull/29), [CI #724 success](https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/46460320474), 0008 на обеих БД, разрешение владельца на релиз, Production READY. /about 200 (4 исходных раздела, форма 7-И), гостевые /cabinet/pages и /cabinet/pages/about 403. В production одна страница и одна начальная редакция; существующие данные не изменены.


- Редактор Claude: PR #32, CI #733 success, миграция 0009 обе базы, Production READY `7667642`, повторный backfill 0 строк. Доработка отображения статей в ветке gpt/article-view-polish, приёмка ожидается.

## Инфраструктура и открытые ограничения

- GitHub + Vercel Hobby + Turso Free, отдельные Production и Preview DB/токены. Никаких новых внешних сервисов или секретов по текущему ТЗ.
- Регистрация работает, почтовое подтверждение/восстановление не реализованы. EU.org/Resend ранее не подтверждены как активные.
- Независимая авторизованная проверка живого Preview/Production и реальное CDN-инвалидирование иллюстраций не подтверждены; автоматические браузерные сценарии выполнены на локальной SQLite. Production smoke выполнен HTTP-коннектором.
- Полный production E2E всех ролей и обжалований не подтверждён. Старые тестовые материалы не настоящие посты, импорт реального архива требует отдельного решения о правах/источниках.
- Доказательства A/B/C: [docs/qa/2026-12-rubrics-media-pages.md](docs/qa/2026-12-rubrics-media-pages.md). Исторический инцидент: [docs/production-auth-incident-2026-11-28.md](docs/production-auth-incident-2026-11-28.md).
- Правила `AGENTS.md`: явное разрешение на merge/deploy/записи в production, секреты, расписания, расходы, удаление данных. В текущем ТЗ A/B/C предварительно разрешены только в установленной последовательности после CI и Preview QA; не распространяется на другие действия.


- ТЗ C → B → A: C (0005) выполнен; B (склонения) выпущен PR #34; A выпущен PR #35 `5fb6a76`, 0010 обе БД, CI #747 success.


- Дизайн, этап 1: подготовлены общие компоненты и токены, исправлены контраст заявления/ярлыка и шапка; выпущен PR #37, CI #758 success, merge `3f71aa85bcd8344705808f570d5dc199e6db2b99`, Production READY `dpl_3JRnV6DBrQMQ2jvXXB6B58f6mHq4`; основные маршруты 200, showcase 404.
- Дизайн, этап 2: PR #38 `7f6b6b7`, CI #764 success, Production READY `dpl_71FKVuWP3pFUv7boUuUCvxeRYDsX`; 5 находок частично (E04, F03, G03, G04, G05 — остатки старых стилей). Проверено Claude 01.12 на живом сайте при 375px: без горизонтального скролла, шапка 133px.
- Даты в карточках архива, на главной, в досье автора и в изъятиях — «28 ноября 2026» вместо ISO (PR Claude, 01.12).
