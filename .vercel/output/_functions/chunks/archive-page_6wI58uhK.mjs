import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$BaseLayout, r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$SearchSubmit, a as $$ArchiveCard } from './SearchSubmit_DPW_kviF.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$SegmentedControl } from './SegmentedControl_C3lKedrL.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$FolderSheet, a as $$FolderTab } from './FolderSheet_CsAC6pt8.mjs';
import { a as archiveReturnPath } from './archive-navigation_8fb_rNsi.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { a as publicArchiveEnabled, l as listRubrics, s as searchPublishedArticles, w as withCovers } from './public-articles_CqyE0w3I.mjs';

const $$ArchiveCatalogue = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$ArchiveCatalogue;
  const { canonicalSlug, current, missing, invalidRubric, invalidYear, selected, filtered, articles, rubrics, unavailable } = Astro2.props;
  const returnPath = archiveReturnPath(Astro2.url.pathname + Astro2.url.search);
  const emptyRubric = !!current && current.count === 0;
  function articleHref(id) {
    return "/archive/p/" + encodeURIComponent(id) + (returnPath ? "?from=" + encodeURIComponent(returnPath) : "");
  }
  function filterUrl(slug) {
    const params = new URLSearchParams(Astro2.url.searchParams);
    if (slug) params.set("rubric", slug);
    else params.delete("rubric");
    return "/archive" + (params.size ? "?" + params : "") + "#archive-results";
  }
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "canonicalPath": current ? "/archive/r/" + current.slug : void 0, "title": canonicalSlug ? (current?.label ?? "Рубрика не найдена") + " — Изнакурнож" : "Изнакурнож — архив" }, { "default": ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs"><a href="/">Главная</a> / Архив</div> <div class="kicker" style="margin-top:18px">Генеральный каталог · все фонды</div> <h1 class="page-title">${canonicalSlug ? current?.label ?? "Рубрика не найдена" : "Архив"}</h1> ${unavailable ? renderTemplate`<p role="status">Каталог временно недоступен.</p>` : missing ? renderTemplate`${renderComponent($$result2, "EmptyState", $$EmptyState, { "title": "Такой рубрики нет.", "description": "Вернись в каталог, чтобы выбрать другую рубрику." }, { "default": ($$result3) => renderTemplate` ${renderComponent($$result3, "Button", $$Button, { "href": "/archive", "variant": "secondary" }, { "default": ($$result4) => renderTemplate`Весь архив` })} ` })}` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": ($$result3) => renderTemplate`${canonicalSlug && renderTemplate`<p>Материалов в рубрике: ${current?.count}</p>`}${renderComponent($$result3, "FolderSheet", $$FolderSheet, { "label": "Рубрики архива", "class": "archive-folder", "tabsClass": "rubric-tabs" }, { "default": ($$result4) => renderTemplate`  <form method="get" action="/archive#archive-results" class="filter-bar archive-search" aria-label="Поиск опубликованных статей"> ${selected && renderTemplate`<input type="hidden" name="rubric"${addAttribute(selected, "value")}>`} <div class="archive-search__query">${renderComponent($$result4, "Field", $$Field, { "id": "live-query", "label": "Поиск", "name": "q", "type": "search", "maxlength": 100, "value": Astro2.url.searchParams.get("q") ?? "", "placeholder": "Заголовок, текст или автор" })}</div> <details class="archive-search__extra" data-archive-extra${addAttribute(!!Astro2.url.searchParams.get("year") || Astro2.url.searchParams.get("sort") === "old" ? "true" : "false", "data-active")} open> <summary>Ещё: год оригинала и порядок</summary> <div class="archive-search__filters"> ${renderComponent($$result4, "Field", $$Field, { "id": "live-year", "label": "Год оригинала", "hint": "Четыре цифры. Если дата оригинала неизвестна, используется год поступления в архив.", "name": "year", "type": "text", "inputmode": "numeric", "value": Astro2.url.searchParams.get("year") ?? "", "error": invalidYear ? "Укажи год четырьмя цифрами." : void 0, "placeholder": "2026" })} ${renderComponent($$result4, "SegmentedControl", $$SegmentedControl, { "id": "live-sort", "label": "Порядок поступления в архив", "name": "sort", "value": Astro2.url.searchParams.get("sort") === "old" ? "old" : "new", "options": [{ value: "new", label: "Сначала новые" }, { value: "old", label: "Сначала старые" }] })} </div> </details> ${renderComponent($$result4, "SearchSubmit", $$SearchSubmit, {})} </form> <section id="archive-results" tabindex="-1" aria-label="Результаты поиска" aria-describedby="archive-results-summary"> ${invalidYear ? renderTemplate`<p id="archive-results-summary" role="status" class="result-line">Исправь год, чтобы показать результаты.</p>` : renderTemplate`${renderComponent($$result4, "Fragment", Fragment, {}, { "default": ($$result5) => renderTemplate` <p id="archive-results-summary" class="result-line" role="status">Публикаций найдено: ${articles.length}${articles.length === 100 ? " (первые 100)" : ""}</p> <div class="archive-card-grid"> ${articles.map((article) => renderTemplate`${renderComponent($$result5, "ArchiveCard", $$ArchiveCard, { "article": article, "placement": "archive", "href": articleHref(article.id) })}`)} </div> ${!articles.length && (filtered ? renderTemplate`${renderComponent($$result5, "EmptyState", $$EmptyState, { "title": invalidRubric ? "Рубрика не найдена." : emptyRubric ? "В этой рубрике пока нет материалов." : "Ничего не найдено.", "description": emptyRubric ? "Выбери другую рубрику или вернись ко всему архиву." : invalidRubric ? "Выбери рубрику из списка или сбрось фильтры." : "Попробуй изменить условия поиска или вернись ко всему архиву." }, { "default": ($$result6) => renderTemplate` ${renderComponent($$result6, "Button", $$Button, { "href": "/archive", "variant": "secondary" }, { "default": ($$result7) => renderTemplate`${emptyRubric ? "Весь архив" : "Сбросить фильтры"}` })} ` })}` : renderTemplate`${renderComponent($$result5, "EmptyState", $$EmptyState, { "title": "Пока нет опубликованных материалов.", "description": "Здесь появятся материалы, опубликованные редакцией." })}`)}` })}`} </section> `, "tabs": ($$result4) => renderTemplate`<details class="archive-rubrics" data-archive-rubrics open> <summary>${current ? "Рубрики: " + current.label : "Все рубрики"}</summary> <div class="archive-rubrics__tabs"> ${[{ slug: "", label: "Все рубрики" }, ...rubrics].map((r) => renderTemplate`${renderComponent($$result4, "FolderTab", $$FolderTab, { "href": filterUrl(r.slug), "active": selected === r.slug }, { "default": ($$result5) => renderTemplate`${r.label}` })}`)} </div> </details>` })} ` })}`}` })} ${renderScript($$result, "/home/claude/repo/src/components/ArchiveCatalogue.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/ArchiveCatalogue.astro", void 0);

async function loadArchive(url, canonicalSlug) {
  const enabled = publicArchiveEnabled();
  let articles = [];
  const selected = canonicalSlug ?? url.searchParams.get("rubric") ?? "";
  let rubrics = [];
  const query = url.searchParams.get("q")?.trim() ?? "";
  const rawYear = url.searchParams.get("year") ?? "";
  const year = /^\d{4}$/.test(rawYear) ? rawYear : "";
  const invalidYear = Boolean(rawYear && !year);
  const filtered = Boolean(selected || query || year);
  let unavailable = false;
  if (enabled) {
    try {
      rubrics = await listRubrics(database());
      if (!invalidYear && (!selected || rubrics.some((r) => r.slug === selected))) articles = await searchPublishedArticles(database(), {
        rubric: selected,
        query,
        year,
        order: url.searchParams.get("sort") === "old" ? "old" : "new"
      }).then((list) => withCovers(database(), list));
    } catch {
      unavailable = true;
    }
  }
  const current = rubrics.find((r) => r.slug === selected);
  const missing = !!canonicalSlug && !current;
  const invalidRubric = enabled && !unavailable && !canonicalSlug && Boolean(selected) && !current;
  return { canonicalSlug, current, missing, invalidRubric, invalidYear, selected, filtered, articles, rubrics, unavailable, status: unavailable ? 503 : missing ? 404 : 200 };
}

export { $$ArchiveCatalogue as $, loadArchive as l };
