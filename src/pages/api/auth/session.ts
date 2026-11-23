import type { APIRoute } from 'astro';
import { getCurrentAccount } from '../../../server/account-service';
import { authEnabled, database } from '../../../server/db';
import { jsonResult, sessionCookieValue } from '../../../server/http';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  if (!authEnabled()) return jsonResult(503, { error: 'Аккаунты пока недоступны.' });
  try {
    const account = await getCurrentAccount(database(), sessionCookieValue(request));
    if (!account) return jsonResult(401, { error: 'Необходимо войти.' });
    return jsonResult(200, { account });
  } catch {
    return jsonResult(503, { error: 'Проверка сессии временно недоступна.' });
  }
};
