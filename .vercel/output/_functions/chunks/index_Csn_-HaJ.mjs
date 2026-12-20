import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { l as listRemovalRequests, R as RemovalDeniedError } from './removal-service_B2t8TF3Z.mjs';
import { j as jsonResult } from './http_CjqZM27R.mjs';

const prerender = false;
const GET = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    return jsonResult(200, { requests: await listRemovalRequests(database(), account.id) });
  } catch (error) {
    return error instanceof RemovalDeniedError ? jsonResult(403, { error: error.message }) : jsonResult(503, { error: "Реестр заявлений недоступен." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
