import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { i as isPageSlug } from './site-pages_3TC76hyJ.mjs';
import { c as changeSitePage, a as pageHistory, P as PageError } from './site-page-service_GDq4X9NO.mjs';

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!can(account.role, "pages:edit")) return jsonResult(403, { error: "Недостаточно прав." });
  if (!isPageSlug(params.slug)) return jsonResult(404, { error: "Страница не найдена." });
  const data = await readJsonObject(request, 18e4);
  if (!data) return jsonResult(400, { error: "Неверные данные." });
  try {
    const db = database();
    const page = await changeSitePage(db, account.id, params.slug, data.version, Object.hasOwn(data, "revertTo") ? { revertTo: data.revertTo } : { title: data.title, body: data.body });
    return jsonResult(200, { page, history: await pageHistory(db, account.id, params.slug) });
  } catch (e) {
    return e instanceof PageError ? jsonResult(e.status, { error: e.message }) : jsonResult(503, { error: "Не удалось сохранить страницу. Обновите её перед повторной попыткой." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
