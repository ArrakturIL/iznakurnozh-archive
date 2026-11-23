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

### Блокеры до закрытия PR A

1. Контраст: `--term-dim: #8C7A4E` / `--term-bg: #121614` = **4.35:1** вместо AA **4.5:1** для обычного текста. 17 других пар прошли. Цвета не менялись: требуется решение владельца.
2. Vercel Preview недоступен: Vercel Connector возвращает 403 для команды, требуется повторное разрешение доступа к ней.
3. PR A оставлен Draft; **CI намеренно красный на несоответствии контраста**. Ложный «зелёный» статус не выставлялся.

### Позже

- PR B: главная, каталог, публикации и реальные маршруты на демонстрационных данных.
- PR C: авторы, о проекте, 404, поиск.
- Merge в `main`, production deploy, новые сервисы, секреты — только после отдельного «ок» владельца.
