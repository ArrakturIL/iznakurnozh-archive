import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, s as sessionCookieValue } from './http_CjqZM27R.mjs';

async function requireAccount(request) {
  if (!authEnabled()) return jsonResult(503, { error: "Система аккаунтов пока недоступна." });
  try {
    const account = await getActiveAccount(database(), sessionCookieValue(request));
    return account ?? jsonResult(401, { error: "Необходимо войти." });
  } catch {
    return jsonResult(503, { error: "База данных временно недоступна." });
  }
}

export { requireAccount as r };
