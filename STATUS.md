# Изнакурнож архив — статус

## PR A — черновик для проверки

- PR: https://github.com/ArrakturIL/iznakurnozh-archive/pull/1
- Ветка: `feat/site-pr-a-foundation`; `main` не изменён.
- Источник: `design/mockup-v1/` — 10 HTML-макетов, `canvas.json`, `README.md`, три файла `_runtime/`; побайтовое совпадение всех 15 файлов подтверждено Git blob SHA.

### Реализовано

- Astro 6, TypeScript strict, ClientRouter, статическая сборка.
- Fontsource: Ruslan Display, Oswald, PT Serif, PT Mono (локальная раздача шрифтов).
- Базовые BEM-компоненты SiteHeader, HutMark (SVG из Main), ThemeToggle, SiteFooter; CSS-токены обеих тем из Tokens.
- Ранняя установка темы из localStorage / prefers-color-scheme, переключатель лампы, поддержка reduced-motion.
- Техническая страница `/` для теста оболочки. Это не окончательная главная (она в PR B).
- GitHub Actions: TypeScript / ESLint / Stylelint / Astro build / Playwright / axe / контраст.

### Проверено

- GitHub Actions run: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45089884474
- `npm install`, `astro check`, `eslint + stylelint`, `astro build` — успешно.
- Playwright: **4 из 4** пройдены, включая axe serious/critical = 0, без-JS, отсутствие горизонтального переполнения и reduced-motion.
- 6 скриншотов оболочки (375, 768, 1280; дневная/ночная) сохранены в артефакте `pr-a-shell-screenshots` указанного запуска.

### Проверено после исправления контраста

- GitHub Actions: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45090449560
- **Все проверки успешны**, включая `astro check`, ESLint, Stylelint, Astro build, Playwright 4/4 и аудит контраста.
- Цвет приглушённого текста «Алдана» изменён в рабочем CSS с `#8C7A4E` на `#907E51` (контраст на `#121614` вырос с 4.35:1 до 4.60:1). Скрипт аудита обновлён. Оригинальные HTML-макеты не изменялись.
- Vercel: проверка подключения выявила `403` для команды `nemo-3e05` / `team_ynFSiFSGcSfYPrZV4khg4JK8`; для просмотра проекта и Preview требуется однократное подтверждение доступа пользователем. Новый проект и deploy не выполнялись.
- PR оставлен Draft до завершения проверки Preview и отдельного решения владельца. `main` не изменён.

### Позже

- PR B: главная, каталог, публикации и реальные маршруты на демонстрационных данных.
- PR C: авторы, о проекте, 404, поиск.
- Merge в `main`, production deploy, новые сервисы, секреты — только после отдельного «ок» владельца.

### Vercel Preview (2026-11-23)

- Команда Nemo (Hobby), проект `iznakurnozh-archive` (`prj_PzHQsegyf1HMnC5fq2ctGFiRFVX7`).
- Preview **READY**: https://iznakurnozh-archive-km64ge12y-nemo-3e05.vercel.app
- Deployment: `dpl_Hv7459iyEu6zqZAv74hd2w3QccSh`, commit `e3c0a310d913ca399e28185574585b9379646a58`, ветка `feat/site-pr-a-foundation`.
- Развёрнут из 18 исходных файлов ветки напрямую через Vercel API; **GitHub-интеграция Vercel не видит приватный репозиторий** (`repo_not_found`). Автоматические Preview по push/PR пока не настроены. Нужно настроить доступ приложения Vercel к GitHub репозиторию.
- Первая попытка была неверно определена API как production и немедленно отменена (`dpl_5a2pxtQZXfwJmx4mJHxHP1NzQtSx`, CANCELED). Рабочий deployment подтверждён с `target=preview`.
- Полная главная и остальные страницы не реализованы; этот адрес показывает только базовую оболочку PR A.
