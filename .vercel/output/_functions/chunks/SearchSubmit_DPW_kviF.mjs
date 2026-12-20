import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { t as tokenId, f as mediaUrl } from './media_Bn9DihUT.mjs';
import { c as countLabel } from './plural.ru_SjcEox72.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';

function excerptText(body, max = 240) {
  const text = body.split(/\r?\n/u).filter((line) => tokenId(line.trim()) === null).map((line) => line.replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d{1,3}[.)]\s+)/u, "")).join(" ").replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/gu, "$1").replace(/(^|[^\p{L}\p{N}*_~`])(\*\*|__|~~|\*|`)(?=\S)(.*?\S)\2(?![\p{L}\p{N}*_~`])/gu, "$1$3").replace(/\s+/gu, " ").trim();
  if (text.length <= max) return text;
  const head = text.slice(0, max + 1), space = head.lastIndexOf(" ");
  return (space > max * 0.6 ? head.slice(0, space) : text.slice(0, max)).replace(/[\s,.;:—–-]+$/u, "") + "…";
}

const $$ArchiveCard = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$ArchiveCard;
  const { article, placement, href } = Astro2.props;
  const Heading = placement === "home" ? "h3" : "h2";
  const date = placement === "archive" ? article.sourcePublishedAt ?? article.publishedAt : article.publishedAt;
  return renderTemplate`${maybeRenderHead()}<a class="post-card"${addAttribute(href ?? `/archive/p/${encodeURIComponent(article.id)}`, "href")}> <div class="post-card__head"> <span>${article.author}</span> <time${addAttribute(date, "datetime")}>${placement === "archive" ? article.sourcePublishedAt ? "Источник: " : "В архиве с " : ""}${formatRuDate(date)}</time> </div> <small>${article.rubricLabel}</small> ${renderComponent($$result, "Heading", Heading, { "class": "post-card__title" }, { "default": ($$result2) => renderTemplate`${article.title}` })} ${article.cover && renderTemplate`<figure class="post-card__photo"><img${addAttribute(mediaUrl(article.cover.sha), "src")}${addAttribute(article.cover.alt, "alt")}${addAttribute(article.cover.width, "width")}${addAttribute(article.cover.height, "height")} loading="lazy" decoding="async">${(article.photoCount ?? 0) > 1 && renderTemplate`<figcaption class="post-card__photos">${countLabel(article.photoCount, ["фото", "фото", "фото"])}</figcaption>`}</figure>`} <p class="post-card__excerpt">${excerptText(article.body)}</p> </a>`;
}, "/home/claude/repo/src/components/ArchiveCard/ArchiveCard.astro", void 0);

const $$SearchSubmit = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$SearchSubmit;
  const { terminal = false } = Astro2.props;
  return renderTemplate`${renderComponent($$result, "Button", $$Button, { "type": "submit", "variant": "primary", "class": terminal ? "ui-search-submit ui-search-submit--terminal terminal__btn" : "ui-search-submit" }, { "default": ($$result2) => renderTemplate`Искать` })}`;
}, "/home/claude/repo/src/components/SearchSubmit/SearchSubmit.astro", void 0);

export { $$SearchSubmit as $, $$ArchiveCard as a };
