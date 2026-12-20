import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { d as planImportImages, I as ImportError } from './article-import_Wv8N5s3D.mjs';

const prerender = false;
const POST = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!can(account.role, "article:import")) return jsonResult(403, { error: "Недостаточно прав." });
  const data = await readJsonObject(request, 2e5);
  if (!data) return jsonResult(400, { error: "Неверные данные." });
  try {
    return jsonResult(200, { files: await planImportImages(database(), account.id, data.names) });
  } catch (e) {
    return e instanceof ImportError ? jsonResult(e.status, { error: e.message }) : jsonResult(503, { error: "Не удалось сопоставить файлы. Повтори позже." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	POST,
	prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
