import { guardPublicWrite, throttledResponse } from '../../../server/rate-limit';
import type { APIRoute } from 'astro';
import { serializeSessionCookie } from '../../../server/auth';
import { signIn, SESSION_LIFETIME_SECONDS } from '../../../server/account-service';
import { authEnabled, database } from '../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../server/http';

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!authEnabled()) return jsonResult(503, { error: 'Вход пока недоступен.' });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const body = await readJsonObject(request);
  if (!body || typeof body.username !== 'string' || typeof body.password !== 'string')
    return jsonResult(400, { error: 'Неверный формат запроса.' });
  // Distributed rate limit: no local-memory counters and no untrusted forwarding headers.
  try {
    const rate = await guardPublicWrite(database(),'auth-login',clientAddress);
    if(!rate.allowed) return throttledResponse(rate.retryAfter);
  }catch (error) {
    // Log only a safe error class/code, never request data, IP, token or SQL text.
    const code=(error as {code?:unknown})?.code;
    console.error('[auth-rate-limit]', {
      errorType: error instanceof Error ? error.name : 'UnknownError',
      code: typeof code === 'string' && /^[A-Z0-9_]{2,60}$/.test(code) ? code : undefined,
      clientAddressValid: typeof clientAddress === 'string',
    });
    return jsonResult(503,{error:'Защита от частых запросов временно недоступна.'});
  }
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
