import type { APIRoute } from 'astro';
import { serializeSessionCookie } from '../../../server/auth';
import { signIn, SESSION_LIFETIME_SECONDS } from '../../../server/account-service';
import { authEnabled, database } from '../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../server/http';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!authEnabled()) return jsonResult(503, { error: 'Вход пока недоступен.' });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const body = await readJsonObject(request);
  if (!body || typeof body.username !== 'string' || typeof body.password !== 'string')
    return jsonResult(400, { error: 'Неверный формат запроса.' });
  try {
    const result = await signIn(database(), body.username, body.password);
    if (!result) return jsonResult(401, { error: 'Неверный логин или пароль.' });
    return jsonResult(200, { account: result.account }, [
      serializeSessionCookie(result.token, SESSION_LIFETIME_SECONDS),
    ]);
  } catch {
    return jsonResult(503, { error: 'Вход временно недоступен.' });
  }
};
