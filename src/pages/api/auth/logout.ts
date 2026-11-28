import type { APIRoute } from 'astro';
import { clearSessionCookie } from '../../../server/auth';
import { revokeSession } from '../../../server/account-service';
import { authEnabled, database } from '../../../server/db';
import { jsonResult, sessionCookieValue, validWriteOrigin } from '../../../server/http';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  if (!authEnabled()) return jsonResult(503, { error: 'Аккаунты пока недоступны.' });
  try {
    await revokeSession(database(), sessionCookieValue(request));
    return jsonResult(200, { signedOut: true }, [clearSessionCookie()]);
  } catch {
    return jsonResult(503, { error: 'Не удалось завершить сеанс.' });
  }
};
