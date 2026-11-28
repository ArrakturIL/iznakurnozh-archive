import type { PublicAccount } from './account-service.ts';
import { getCurrentAccount } from './account-service.ts';
import { database, authEnabled } from './db.ts';
import { jsonResult, sessionCookieValue } from './http.ts';

/** Resolve session on every request; no client-supplied owner IDs or roles. */
export async function requireAccount(request: Request): Promise<PublicAccount | Response> {
  if (!authEnabled()) return jsonResult(503, { error: 'Система аккаунтов пока недоступна.' });
  try {
    const account = await getCurrentAccount(database(), sessionCookieValue(request));
    return account ?? jsonResult(401, { error: 'Необходимо войти.' });
  } catch {
    return jsonResult(503, { error: 'База данных временно недоступна.' });
  }
}
