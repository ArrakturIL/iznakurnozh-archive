/** Centralized server-side role policy. Never trust a role from browser input. */
export const ROLES = ['user', 'moderator', 'admin', 'superuser'] as const;
export type Role = (typeof ROLES)[number];
export type Permission =
  | 'article:submit-own'
  | 'article:review'
  | 'article:publish'
  | 'article:hide'
  | 'user:manage'
  | 'role:assign-moderator'
  | 'role:assign-admin'
  | 'system:configure'
  | 'owner:manage'
  | 'pages:edit'
  | 'article:import'
  | 'contact:read';

const grants: Record<Role, readonly Permission[]> = {
  user: ['article:submit-own'],
  moderator: ['article:submit-own', 'article:review', 'article:hide'],
  admin: [
    'article:submit-own', 'article:review', 'article:publish', 'article:hide',
    'user:manage', 'role:assign-moderator', 'pages:edit', 'contact:read',
  ],
  superuser: [
    'article:submit-own', 'article:review', 'article:publish', 'article:hide',
    'user:manage', 'role:assign-moderator', 'role:assign-admin',
    'system:configure', 'owner:manage', 'pages:edit', 'article:import', 'contact:read',
  ],
};

/** The owner role cannot be issued or transferred by any public API. */
export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function can(role: Role, permission: Permission): boolean {
  return grants[role].includes(permission);
}

/** Everyone else needs a second pair of eyes: only the owner may decide on, and publish, own work. */
export function canPublishOwn(role: Role): boolean {
  return role === 'superuser' && can(role, 'article:publish');
}

export function canAssignRole(actor: Role, target: Role): boolean {
  return target !== 'superuser' && (target === 'moderator'
    ? can(actor, 'role:assign-moderator')
    : target === 'admin' ? can(actor, 'role:assign-admin') : can(actor, 'user:manage'));
}

export const ROLE_LABELS: Record<Role, string> = {
  user: 'пользователь',
  moderator: 'модератор',
  admin: 'администратор',
  superuser: 'суперпользователь',
};
