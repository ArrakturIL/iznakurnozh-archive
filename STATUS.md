# Изнакурнож архив — статус

## PR B — главный экран, архив, дела (2026-11-23)

- [PR A #1](https://github.com/ArrakturIL/iznakurnozh-archive/pull/1): Astro shell, эталонные дизайн-артефакты, темы, шрифты.
- [PR B #2](https://github.com/ArrakturIL/iznakurnozh-archive/pull/2): draft из ветки `feat/site-pr-b-pages` поверх `feat/site-pr-a-foundation`. `main` не изменялся.
- Источник внешнего вида: `design/mockup-v1/`. Оригинальные 15 файлов не менялись.
- Созданы главная `/`, каталог `/archive`, статические маршруты `/archive/0001`–`/archive/0003` в Astro.
- Компонент `PostCard`, локальные демонстрационные данные `demo-posts.ts`, работающие поиск/фильтры/случайное дело/соседние дела.
- Демонстрационные записи **не** являются публикациями Facebook, внешние URL не выдуманы.
- Стили страниц основаны на оригинальных artboard CSS; поправлен контраст подписей годов ночной темы, CSS-токены `Алдан` наследуют исправление из PR A.
- CI: https://github.com/ArrakturIL/iznakurnozh-archive/actions/runs/45092637787 — **успешно**, в том числе 7/7 Playwright, axe, static build, TypeScript, lint и contrast.
- Vercel: существующая команда Nemo на Hobby, проект `prj_PzHQsegyf1HMnC5fq2ctGFiRFVX7`. Отправлен Preview deployment `dpl_EnXs6nKmq6W2HpkiZeopC4tkE7kw`, URL https://iznakurnozh-archive-a3jtde0y0-nemo-3e05.vercel.app, **READY / Preview**, подтверждено Vercel; код из коммита `ad484e34d3a53eef7291f19136b608e5d9bbfc0e`.
- **Важно:** Vercel Git-интеграция не видит приватный репозиторий (`repo_not_found`), поэтому Preview собран через Vercel API из 25 актуальных файлов ветки, автоматические Preview по пушу не работают. Нужно разрешить Vercel GitHub App доступ к этому репозиторию отдельно.
- Страницы /about, /authors и их маршруты относятся к PR C.
- Остаются визуальное сравнение полных страниц и проверка пользователя; не merge и не production до отдельного конкретного разрешения.
