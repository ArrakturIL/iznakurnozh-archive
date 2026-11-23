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

## Исправление по аннотации браузера: поле поиска «Алдан» (2026-11-23)

- Удалён псевдокурсор `.terminal__cursor` на главной и странице 404, а также его CSS-анимация. Используется native browser caret с `caret-color: var(--term-ink)`, который действительно следует за текстом и не перекрывает встроенный крестик очистки `type=search`.
- Playwright добавлен сценарий заполнения и нажатия по нативной кнопке очистки.
- CI: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45094407032 — **успешно: 11/11 browser tests**, Astro build, typecheck, lint, WCAG contrast.
- Новый Preview **READY**: https://iznakurnozh-archive-kqz3lr5ss-nemo-3e05.vercel.app; deployment `dpl_65h4thi4pSQCwo69mmV5FkTWnc6F`; commit `1206937de43c336515b1bb5d50c2b1c71ab10e25`; target=preview.
- Vercel GitHub App ещё не имеет доступа к приватному репозиторию; владелец должен разрешить именно `ArrakturIL/iznakurnozh-archive` в https://github.com/settings/installations → Vercel → Configure → Repository access, затем подключить существующий Vercel-проект в Settings → Git. До этого автоматические Preview не работают. GitHub main и production не затрагивались.

## Текущие исправления и интеграция (2026-11-23)

- Исправлено замечание к поиску «Алдан»: **стилизованный янтарный курсор возвращён**, следует за фактической позицией ввода, выделением и прокруткой; родной курсор скрывается только при работающем JS; при отключённом JS остаётся стандартный. Кнопка «×» очищает поле и возвращает фокус. Изменения применены к главной и 404 через `TerminalSearchField`.
- CI: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45095449025 — все проверки успешны, включая **12/12 Playwright**.
- GitHub App Vercel теперь имеет доступ: `get_git_deployment_context` показывает существующий `iznakurnozh-archive` как **linked** с `ArrakturIL/iznakurnozh-archive`; Preview автоматически создаются при коммитах в feature-ветку.
- Vercel Preview для исправленного коммита `bdf45f234ee11c0090b98bcbefb29187e8270f15`: https://iznakurnozh-archive-2z2ucro8s-nemo-3e05.vercel.app, READY.
- Все PR остаются черновиками; `main` и production не тронуты.

## Визуальное согласование и матрица проверок (2026-11-23)

- Владелец просмотрел Preview и сообщил, что внешний вид устраивает. Это **одобрение визуального направления**, а не разрешение на merge в main или production.
- Финальный автоматизированный визуальный прогон добавлен в `tests/visual.spec.ts`: семь страниц × 375/768/1280 px × light/dark = 42 полноразмерных скриншота; проверяются наличие заголовков, загрузка изображений и отсутствие горизонтального переполнения. Снимки сохраняются как артефакт GitHub Actions.
- Успешная проверка: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45096468518, артефакт `approved-design-visual-matrix` (42 скриншота). Сравнение пиксель-в-пиксель с исходными макетами **не выполнялось**, но ручной просмотр владельца положительный.
- Дальнейшая разработка систем сбора Facebook, реальных данных и формы обработки обращений **отложена**, поскольку владелец указал работать пока только над визуальным сайтом.
- PR A/B/C остаются Draft и не слиты, production не затронут.
