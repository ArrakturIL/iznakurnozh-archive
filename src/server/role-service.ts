/** Role administration: exclusive owner role is never assignable via HTTP. */
import { randomUUID } from 'node:crypto';
import type { Client } from '@libsql/client';
import { isMissingActivityColumn, type PublicAccount } from './account-service.ts';
import { presenceCutoff } from '../lib/user-presence.ts';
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
  db: Pick<Client, 'execute'>, actor: PublicAccount, includeActivity = false,
): Promise<{ id: string; username: string; role: Role; status: string; createdAt: string; lastSeenAt?: string | null }[]> {
  if (actor.role !== 'admin' && actor.role !== 'superuser') throw new RoleChangeDenied();
  const owner = actor.role === 'superuser';
  const list = (withActivity: boolean) => db.execute({
    sql: `SELECT id, login, role, status, created_at${withActivity ? ', last_seen_at' : ''} FROM users
      WHERE role IN (${owner ? "'user','moderator','admin','superuser'" : "'user','moderator'"})
      ORDER BY CASE WHEN role = 'superuser' THEN 0 ELSE 1 END, login COLLATE NOCASE LIMIT 100`,
  });
  const showActivity = owner && includeActivity;
  const result = await list(showActivity).catch(error => {
    if (!showActivity || !isMissingActivityColumn(error)) throw error;
    return list(false);
  });
  return result.rows.map(row => ({
    id: String(row.id), username: String(row.login), role: row.role as Role, status: String(row.status), createdAt: String(row.created_at),
    ...(showActivity ? { lastSeenAt: typeof row.last_seen_at === 'string' ? row.last_seen_at : null } : {}),
  }));
}

export async function countRecentlyActiveUsers(
  db: Pick<Client, 'execute'>, actor: PublicAccount, now: Date,
): Promise<number | null> {
  if (actor.role !== 'superuser') throw new RoleChangeDenied();
  try {
    const result = await db.execute({
      sql: "SELECT COUNT(*) AS count FROM users WHERE status = 'active' AND last_seen_at > ? AND last_seen_at <= ?",
      args: [presenceCutoff(now), now.toISOString()],
    });
    return Number(result.rows[0]?.count ?? 0);
  } catch (error) {
    if (isMissingActivityColumn(error)) return null;
    throw error;
  }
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

export type ManagedStatus = 'active' | 'suspended';

/** Suspend/reactivate only lower-ranked accounts, revoking sessions atomically. */
export async function changeUserStatus(
  db: Pick<Client,'transaction'>, actorId:string, targetId:string,
  expectedStatus:ManagedStatus, nextStatus:ManagedStatus,
):Promise<ManagedStatus>{
  if(!['active','suspended'].includes(expectedStatus) ||
     !['active','suspended'].includes(nextStatus) ||
     nextStatus===expectedStatus || actorId===targetId) throw new RoleChangeDenied();
  const tx=await db.transaction('write');
  try {
    const actor=await tx.execute({
      sql:"SELECT role FROM users WHERE id=? AND status='active' LIMIT 1",
      args:[actorId],
    });
    const role=actor.rows[0]?.role;
    if(!isRole(role) || !['admin','superuser'].includes(role))throw new RoleChangeDenied();
    const target=await tx.execute({
      sql:"SELECT role,status FROM users WHERE id=? LIMIT 1",
      args:[targetId],
    });
    const current=target.rows[0];
    if(!current || !isRole(current.role) ||
       !allowedCurrentTarget(role,current.role))throw new RoleChangeDenied();
    if(current.status!==expectedStatus)throw new RoleChangeConflict();
    const update=await tx.execute({
      sql:`UPDATE users SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id=? AND role=? AND status=? AND role != 'superuser'`,
      args:[nextStatus,targetId,current.role,expectedStatus],
    });
    if(update.rowsAffected!==1)throw new RoleChangeConflict();
    if(nextStatus==='suspended'){
      await tx.execute({
        sql:"UPDATE sessions SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND revoked_at IS NULL",
        args:[targetId],
      });
    }
    await tx.execute({
      sql:'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)',
      args:[randomUUID(),actorId,'user.status_changed','user',targetId,expectedStatus+' -> '+nextStatus],
    });
    await tx.commit();
    return nextStatus;
  }catch(error){await tx.rollback().catch(()=>{});throw error;}
}
