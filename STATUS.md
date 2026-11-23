# Изнакурнож архив — статус

## PR A — базовая оболочка в ветке

Ветка: `feat/site-pr-a-foundation`. `main` не менялся.

### Импорт источника дизайна

- `design/mockup-v1/`: десять HTML-макетов + canvas.json + README.md + три файла _runtime, без изменений.
- Git SHA-1 всех 15 файлов сверены с загруженными владельцем экземплярами.

### Код в работе

- Astro 6, TypeScript strict, ClientRouter, базовая страница для проверки оболочки (не готовая главная).
- Токены утверждённого дизайна, CSS reset, Fontsource (Ruslan Display, Oswald, PT Serif, PT Mono).
- SiteHeader, HutMark (оба SVG из Main), ThemeToggle, SiteFooter с отдельными CSS.
- Дневная/ночная темы: предпочтение ОС, localStorage (try/catch), переключатель лампы, предотвращение вспышки неверной темы.
- CI, статическая проверка WCAG contrast, smoke e2e Playwright + axe (подлежат запуску).

### Известная проблема макета

Цвет `--term-dim: #8C7A4E` на тёмном фоне `#121614` даёт 4.35:1, ниже WCAG AA 4.5:1 для обычного текста.
Не изменяем цвета без решения владельца. CI намеренно помечает это несоответствие.

### Не завершено

- Сборка, ESLint, Playwright, axe, Vercel Preview не подтверждены.
- Основные страницы и контент относятся к PR B/C.
- Не выполнять merge/deploy production без отдельного согласия.
