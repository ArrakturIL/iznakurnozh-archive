import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, I as renderTemplate, F as Fragment } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { c as countLabel, p as publicationForms } from './plural.ru_SjcEox72.mjs';
import { $ as $$StampAvatar } from './profile_CbuQP4uS.mjs';

const $$AuthorDossier = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$AuthorDossier;
  const { profile, preview = false } = Astro2.props;
  const chunks = (profile.bio ?? "").split(/(https:\/\/[^\s<>]+)/gu).filter(Boolean).map((part) => {
    try {
      const link = new URL(part);
      return link.protocol === "https:" ? { text: part, href: link.href } : { text: part, href: null };
    } catch {
      return { text: part, href: null };
    }
  });
  return renderTemplate`${maybeRenderHead()}<section class="profile-dossier"${addAttribute(preview ? "true" : void 0, "data-profile-preview")} aria-label="Личное дело автора"> <div class="profile-dossier__masthead"> ${renderComponent($$result, "StampAvatar", $$StampAvatar, { "name": profile.name, "identity": profile.slug, "initials": profile.avatar.initials, "color": profile.avatar.color, "emblem": profile.avatar.emblem, "size": 96 })} <div class="profile-dossier__identity"> <div class="kicker">Личное дело · НИИЧАВО</div> <h1 class="profile-dossier__name" data-profile-name>${profile.name}</h1> ${profile.hidden ? renderTemplate`<p role="status">Профиль скрыт редакцией.</p>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": async ($$result2) => renderTemplate` <p class="profile-dossier__position" data-profile-position${addAttribute(!profile.position, "hidden")}>${profile.position}</p> <p class="profile-dossier__occupation" data-profile-occupation${addAttribute(!profile.occupation, "hidden")}>${profile.occupation}</p> <p class="profile-dossier__location" data-profile-location${addAttribute(!profile.location, "hidden")}>${profile.location}</p> ${["moderator", "admin", "superuser"].includes(profile.role) && renderTemplate`<span class="cabinet-chip">Сотрудник редакции</span>`}` })}`} </div> </div> ${!profile.hidden && renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": async ($$result2) => renderTemplate` <p class="profile-dossier__bio" data-profile-bio${addAttribute(!profile.bio, "hidden")}>${chunks.map((part) => part.href ? renderTemplate`<a${addAttribute(part.href, "href")} rel="nofollow ugc noopener" target="_blank">${part.text}</a>` : part.text)}</p> <ul class="profile-dossier__links" data-profile-links${addAttribute(!profile.links.length, "hidden")}> ${profile.links.map((link) => renderTemplate`<li><a${addAttribute(link.url, "href")} rel="nofollow ugc noopener" target="_blank">${link.label}</a> <span>${new URL(link.url).hostname}</span></li>`)} </ul> ${renderComponent($$result2, "Button", $$Button, { "variant": "ghost", "class": "profile-dossier__email", "type": "button", "data-reveal-email": true, "data-slug": profile.slug, "disabled": preview, "hidden": !profile.showEmail }, { "default": async ($$result3) => renderTemplate`Показать почту` })} <p class="profile-dossier__email-result" data-email-result role="status" aria-live="polite"></p> <dl class="profile-dossier__stats"> <div><dt>В фондах</dt><dd>${countLabel(profile.count, publicationForms)}</dd></div> <div><dt>Годы</dt><dd>${profile.years.join(", ") || "—"}</dd></div> <div><dt>Первая публикация</dt><dd>${(profile.firstPublication ? formatRuDate(profile.firstPublication) : void 0) ?? "—"}</dd></div> <div><dt>В отделе с</dt><dd>${formatRuDate(profile.joinedAt)}</dd></div> </dl> ` })}`} </section> ${renderScript($$result, "/home/claude/repo/src/components/AuthorDossier.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/AuthorDossier.astro", void 0);

export { $$AuthorDossier as $ };
