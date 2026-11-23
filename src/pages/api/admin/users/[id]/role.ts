import type { APIRoute } from 'astro';
import { changeUserRole, RoleChangeDenied, RoleChangeConflict } from '../../../../../server/role-service';
import { isRole } from '../../../../../server/roles';
import { requireAccount } from '../../../../../server/require-account';
import { database } from '../../../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../../../server/http';

export const prerender = false;
export const PATCH: APIRoute = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[a-f0-9-]{36}$/i.test(params.id)) return jsonResult(404, { error: 'Пользователь не найден.' });
  const body = await readJsonObject(request, 1024);
  if (!body || !isRole(body.expectedRole) || !isRole(body.nextRole))
    return jsonResult(400, { error: 'Неверные параметры роли.' });
  try {
    const role = await changeUserRole(database(), account.id, params.id, body.expectedRole, body.nextRole);
    return jsonResult(200, { id: params.id, role });
  } catch (error) {
    if (error instanceof RoleChangeDenied) return jsonResult(403, { error: error.message });
    if (error instanceof RoleChangeConflict) return jsonResult(409, { error: error.message });
    return jsonResult(503, { error: 'Изменение роли недоступно.' });
  }
};
