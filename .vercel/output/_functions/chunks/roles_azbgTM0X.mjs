const ROLES = ["user", "moderator", "admin", "superuser"];
const grants = {
  user: ["article:submit-own"],
  moderator: ["article:submit-own", "article:review", "article:hide"],
  admin: [
    "article:submit-own",
    "article:review",
    "article:publish",
    "article:hide",
    "user:manage",
    "role:assign-moderator",
    "pages:edit",
    "contact:read"
  ],
  superuser: [
    "article:submit-own",
    "article:review",
    "article:publish",
    "article:hide",
    "user:manage",
    "role:assign-moderator",
    "role:assign-admin",
    "system:configure",
    "owner:manage",
    "pages:edit",
    "article:import",
    "contact:read"
  ]
};
function isRole(value) {
  return typeof value === "string" && ROLES.includes(value);
}
function can(role, permission) {
  return grants[role].includes(permission);
}
function canAssignRole(actor, target) {
  return target !== "superuser" && (target === "moderator" ? can(actor, "role:assign-moderator") : target === "admin" ? can(actor, "role:assign-admin") : can(actor, "user:manage"));
}

export { canAssignRole as a, can as c, isRole as i };
