# Изнакурнож архив — статус

## PR C: завершение страниц дизайна (2026-11-23)

- PR A: https://github.com/ArrakturIL/iznakurnozh-archive/pull/1, базовая оболочка Astro.
- PR B: https://github.com/ArrakturIL/iznakurnozh-archive/pull/2, главная, каталог, публикации.
- PR C: https://github.com/ArrakturIL/iznakurnozh-archive/pull/3, авторы, личное дело, о проекте, 404.
- PR вложены последовательно (C → B → A), **все Draft**. `main` не изменён.
- `design/mockup-v1/` и оригинальные 15 файлов экспорта остались нетронутыми.
- Из замечания владельца к Preview: печать «ХРАНИТЬ ВЕЧНО» накладывалась на лапу SVG. В PR B `src/styles/home.css` добавлены `background:var(--bg);z-index:1` к `.hero__stamp`, оригинальная геометрия рисунка и цвет печати сохранены.
- PR C: `/authors`, `/authors/[slug]`, `/about`, `/404`, рабочий переход поиска к `/archive?q=`, фильтрация списка авторов.
- Форма изъятия **отключена**, пока нет утверждённых контактных данных и процесса обработки. Никакой ложной отправки или хранения.
- CI: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45093430285, **10/10 Playwright**, Astro, TypeScript, ESLint, Stylelint, WCAG контраст — всё прошло.
- Vercel Hobby: `prj_PzHQsegyf1HMnC5fq2ctGFiRFVX7`. Запущено отдельное Preview `dpl_H2Yqk7pz9s8m78QDRGtghw7o2hcy` на коде `8a446e725e4858ac199977b71a0f33da563d8655` — **READY, target=preview**, URL: https://iznakurnozh-archive-k82innvnu-nemo-3e05.vercel.app.
- Связь Vercel GitHub App с приватным репозиторием отсутствует (`repo_not_found`); файлы Preview переданы напрямую через API. Автодеплой Git-веток не настроен.
- Реальные записи Facebook не использованы, только тестовые.
- Осталось: визуально сверить новые страницы и адаптивность с эталонными макетами, получить владельческое подтверждение слияния и отдельное разрешение для production.
