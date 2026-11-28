import { guardPublicWrite, throttledResponse } from '../../../server/rate-limit';
import type { APIRoute } from 'astro';
import { RegistrationValidationError, validateRegistration, serializeSessionCookie } from '../../../server/auth';
import { registerAccount, DuplicateAccountError, SESSION_LIFETIME_SECONDS } from '../../../server/account-service';
import { authEnabled, database } from '../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../server/http';

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!authEnabled()) return jsonResult(503, { error: 'Регистрация пока недоступна.' });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const body = await readJsonObject(request);
  if (!body) return jsonResult(400, { error: 'Неверный формат запроса.' });
  // Invalid form input is not an account-creation attempt and must not exhaust
  // the per-IP quota. Duplicate (valid-shaped) identities still consume it.
  let input: ReturnType<typeof validateRegistration>;
  try {
    input = validateRegistration({
      username: body.username as string,
      email: body.email as string,
      password: body.password as string,
      passwordConfirm: body.passwordConfirm as string,
    });
  } catch (error) {
    if (error instanceof RegistrationValidationError)
      return jsonResult(400, { error: error.message, field: error.field });
    return jsonResult(503, { error: 'Регистрация временно недоступна.' });
  }
  // Distributed rate limit: no local-memory counters and no untrusted forwarding headers.
  try {
    const rate = await guardPublicWrite(database(),'auth-register',clientAddress);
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
    const result = await registerAccount(database(), { ...input, passwordConfirm: input.password });
    return jsonResult(201, { account: result.account }, [
      serializeSessionCookie(result.token, SESSION_LIFETIME_SECONDS),
    ]);
  } catch (error) {
    if (error instanceof RegistrationValidationError)
      return jsonResult(400, { error: error.message, field: error.field });
    if (error instanceof DuplicateAccountError)
      return jsonResult(409, { error: 'Логин или адрес почты уже используется.' });
    return jsonResult(503, { error: 'Регистрация временно недоступна.' });
  }
};
