import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, bi as unescapeHTML, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';
import { S as STAMP_INKS, D as DEFAULT_STAMP_COLOR, i as isStampColor } from './profile-service_Bc54TGi5.mjs';

const inkLabels = {
  violet: "Фиолетовая",
  blue: "Синяя",
  red: "Красная",
  black: "Чёрная"
};
const STAMP_COLORS = STAMP_INKS.map((value) => ({ value, label: inkLabels[value] }));
const STAMP_EMBLEMS = [
  { value: "feather", label: "Перо", svg: '<path d="M4 20c3-8 8-14 16-16-1 8-7 14-16 16Zm0 0 9-9"/>' },
  { value: "lamp", label: "Лампа", svg: '<path d="M8 14a5 5 0 1 1 8 0l-1 2H9l-1-2Zm1 5h6m-5 2h4"/>' },
  { value: "key", label: "Ключ", svg: '<circle cx="8" cy="9" r="4"/><path d="m11 12 9 9m-3-3 3-3"/>' },
  { value: "book", label: "Книга", svg: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>' },
  { value: "owl", label: "Сова", svg: '<path d="M5 9V4l4 3a8 8 0 0 1 6 0l4-3v5a8 8 0 0 1-14 7Z"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="m11 15 1 2 1-2"/>' },
  { value: "hut", label: "Избушка", svg: '<path d="m2 12 10-9 10 9M5 10v11h14V10M10 21v-7h4v7M6 5l2-3 2 3M4 23h16"/>' }
];

const $$StampAvatar = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$StampAvatar;
  const { name, identity = name, initials = "", color = DEFAULT_STAMP_COLOR, emblem = "none", size = 96 } = Astro2.props;
  let hash = 2166136261;
  for (const char of identity) {
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0;
  }
  const rotation = hash % 121 / 10 - 8;
  const pressure = (hash >>> 8) % 360;
  const noiseX = (hash >>> 16) % 64;
  const noiseY = (hash >>> 24) % 64;
  const letters = initials || name.trim().split(/\s+/u).map((part) => part[0] ?? "").slice(0, 2).join("").toUpperCase();
  return renderTemplate`${maybeRenderHead()}<span${addAttribute(["profile-stamp", "profile-stamp--" + (isStampColor(color) ? color : DEFAULT_STAMP_COLOR)], "class:list")}${addAttribute(size, "data-stamp-size")}${addAttribute(`--profile-stamp-size:${size}px;--stamp-angle:${rotation.toFixed(1)}deg;--stamp-pressure-angle:${pressure}deg;--stamp-noise-x:${noiseX}px;--stamp-noise-y:${noiseY}px`, "style")} role="img"${addAttribute(`Штамп автора ${name}`, "aria-label")} data-profile-stamp> <span class="profile-stamp__ink" aria-hidden="true"> <span class="profile-stamp__ring"></span> <span class="profile-stamp__letters" data-profile-stamp-letters>${letters}</span> <svg class="profile-stamp__emblem" data-profile-stamp-emblem viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${addAttribute(emblem === "none" ? "display:none" : void 0, "style")}> ${STAMP_EMBLEMS.map((item) => renderTemplate`<g${addAttribute(item.value, "data-emblem")}${addAttribute(emblem === item.value ? void 0 : "display:none", "style")}>${unescapeHTML(item.svg)}</g>`)} </svg> </span> </span>`;
}, "/home/claude/repo/src/components/StampAvatar.astro", void 0);

export { $$StampAvatar as $, STAMP_COLORS as S, STAMP_EMBLEMS as a };
