import type { APIRoute } from 'astro';
import { listManageableUsers, RoleChangeDenied } from '../../../../server/role-service';
import { requireAccount } from '../../../../server/require-account';
import { database } from '../../../../server/db';
import { jsonResult } from '../../../../server/http';

export const prerender = false;
export const GET: APIRoute = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const users = await listManageableUsers(database(), account);
    return jsonResult(200, { users });
  } catch (error) {
    if (error instanceof RoleChangeDenied) return jsonResult(403, { error: error.message });
    return jsonResult(503, { error: 'Список пользователей недоступен.' });
  }
};
