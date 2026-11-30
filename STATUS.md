# Изнакурнож архив — актуальный статус

**Сверено 30.11.2026 с GitHub, Vercel и Turso.** Предыдущая сводка от 28.11 устарела; историческое состояние сохранено в Git и документах инцидента.

## Production

- Рабочий сайт: https://iznakurnozh-archive.vercel.app, Vercel READY, deployment `dpl_Cjfc2uHY7K5bPnD1AxvkwcvFsPFb`, release `1e65c9624e57b24fc18cdac1db9d20c70a31c4fe` (PR #29). До рубрик на production был `a584109` (штампы, PR #26).
- Turso `iznakurnozh-archive`: версии 0001–0004, 0006–0009; маркер 0005 восстановлен 30.11.2026 в обеих БД после проверки отсутствия старых ключей цвета. До/после 0006: 2 пользователя, 1 профиль, 3 опубликованные статьи, 0 редакций; добавлено 8 рубрик, старые материалы без рубрики.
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


- Следующая отдельная задача по запросу владельца: редактирование опубликованных статей с сохранением текущей публичной версии до одобрения новой редакции. Не включено в PR #33; требуется отдельное проектирование жизненного цикла и проверка схемы.
