import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { p as previewImport, c as commitImport, I as ImportError, a as IMPORT_MAX_BYTES } from './article-import_Wv8N5s3D.mjs';

const prerender = false;
const POST = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!can(account.role, "article:import")) return jsonResult(403, { error: "Недостаточно прав." });
  const data = await readJsonObject(request, IMPORT_MAX_BYTES + 16384);
  if (!data) return jsonResult(413, { error: "Данные не прочитаны или их слишком много (до 2 МБ за раз)." });
  try {
    const db = database();
    if (data.mode === "preview") return jsonResult(200, { preview: await previewImport(db, account.id, data.text) });
    if (data.mode === "commit") {
      const { created, updated, preview } = await commitImport(db, account.id, { text: data.text, rightsStatus: data.rightsStatus, expectedCreate: data.expectedCreate, expectedUpdate: data.expectedUpdate });
      return jsonResult(200, { created, updated, preview });
    }
    return jsonResult(400, { error: "Неверный режим." });
  } catch (e) {
    return e instanceof ImportError ? jsonResult(e.status, { error: e.message }) : jsonResult(503, { error: "Импорт не выполнен, ничего не записано. Повтори позже." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
