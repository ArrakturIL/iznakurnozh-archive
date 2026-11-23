/** Role administration: exclusive owner role is never assignable via HTTP. */
import { randomUUID } from 'node:crypto';
import type { Client } from '@libsql/client';
import type { PublicAccount } from './account-service.ts';
import { canAssignRole, isRole, type Role } from './roles.ts';

export class RoleChangeDenied extends Error {
  constructor() { super('Недостаточно прав или назначение роли запрещено.'); this.name = 'RoleChangeDenied'; }
}
export class RoleChangeConflict extends Error {
  constructor() { super('Учётная запись или её роль изменилась.'); this.name = 'RoleChangeConflict'; }
}

function allowedCurrentTarget(actorRole: Role, currentRole: Role): boolean {
  return currentRole !== 'superuser' && (currentRole === 'admin'
    ? actorRole === 'superuser'
    : currentRole === 'moderator' || currentRole === 'user');
}

export async function listManageableUsers(
  db: Pick<Client, 'execute'>, actor: PublicAccount,
): Promise<{ id: string; username: string; role: Role; status: string }[]> {
  if (actor.role !== 'admin' && actor.role !== 'superuser') throw new RoleChangeDenied();
  const result = await db.execute({
    sql: `SELECT id, login, role, status FROM users
      WHERE role IN (${actor.role === 'superuser' ? "'user','moderator','admin'" : "'user','moderator'"})
      ORDER BY login COLLATE NOCASE LIMIT 100`,
  });
  return result.rows.map(row => ({
    id: String(row.id), username: String(row.login), role: row.role as Role, status: String(row.status),
  }));
}

/** Revalidate the session actor's actual role inside the write transaction. */
export async function changeUserRole(
  db: Pick<Client, 'transaction'>, actorId: string, targetId: string,
  expectedRole: Role, nextRole: Role,
): Promise<Role> {
  if (!isRole(expectedRole) || !isRole(nextRole) ||
      nextRole === 'superuser' || expectedRole === 'superuser' ||
      actorId === targetId) throw new RoleChangeDenied();
  const tx = await db.transaction('write');
  try {
    const actor = await tx.execute({
      sql: "SELECT role FROM users WHERE id = ? AND status = 'active' LIMIT 1",
      args: [actorId],
    });
    const actorRole = actor.rows[0]?.role;
    if (!isRole(actorRole) || !canAssignRole(actorRole, nextRole) ||
        !allowedCurrentTarget(actorRole, expectedRole)) throw new RoleChangeDenied();
    const update = await tx.execute({
      sql: `UPDATE users SET role = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = ? AND role = ? AND status = 'active' AND role != 'superuser'`,
      args: [nextRole, targetId, expectedRole],
    });
    if (update.rowsAffected !== 1) throw new RoleChangeConflict();
    await tx.execute({
      sql: 'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES (?,?,?,?,?,?)',
      args: [randomUUID(), actorId, 'role.changed', 'user', targetId, expectedRole + ' -> ' + nextRole],
    });
    await tx.commit();
    return nextRole;
  } catch (error) {
    await tx.rollback().catch(() => {});
    throw error;
  }
}
