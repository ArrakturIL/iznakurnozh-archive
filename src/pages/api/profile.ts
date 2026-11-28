import type { APIRoute } from 'astro';
import { requireAccount } from '../../server/require-account';
import { database } from '../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../server/http';
import { getOwnProfile, saveProfile, ProfileConflict, ProfileDenied } from '../../server/profile-service';
import { ProfileValidationError } from '../../server/profile-validation';
import { consumeRateLimit, hashedRateSubject, throttledResponse } from '../../server/rate-limit';

export const prerender = false;
export const GET: APIRoute = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const profile = await getOwnProfile(database(), account.id);
    return profile ? jsonResult(200,{profile}) : jsonResult(404,{error:'Аккаунт не найден.'});
  } catch { return jsonResult(503,{error:'Профиль временно недоступен.'}); }
};
export const PUT: APIRoute = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403,{error:'Запрос отклонён.'});
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request,8192);
  if (!input) return jsonResult(400,{error:'Неверный формат профиля.'});
  try {
    const {validateProfile} = await import('../../server/profile-validation');
    const parsed = validateProfile(input);
    const secret = process.env.ABUSE_HASH_KEY;
    const rate = await consumeRateLimit(database(),'profile-update',hashedRateSubject(secret,'user:'+account.id));
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    const profile = await saveProfile(database(),account.id,parsed);
    return jsonResult(200,{profile});
  } catch (error) {
    if (error instanceof ProfileValidationError) return jsonResult(400,{error:error.message,field:error.field});
    if (error instanceof ProfileConflict) return jsonResult(409,{error:error.message});
    if (error instanceof ProfileDenied) return jsonResult(403,{error:error.message});
    return jsonResult(503,{error:'Не удалось сохранить профиль.'});
  }
};
