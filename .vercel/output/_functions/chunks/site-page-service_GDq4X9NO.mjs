import { randomUUID } from 'node:crypto';
import { i as isRole, c as can } from './roles_azbgTM0X.mjs';
import { i as isPageSlug, P as PAGE_CONFLICT, a as PAGE_TITLE_MAX, b as PAGE_BODY_MAX, E as EDITABLE_PAGES } from './site-pages_3TC76hyJ.mjs';

class PageError extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = "PageError";
  }
}
const nullable = (v) => v == null ? null : String(v);
const project = (slug, r) => ({ slug, title: String(r.title), body: String(r.body), version: Number(r.version), updatedAt: nullable(r.updated_at), updatedBy: nullable(r.updated_by) });
async function readSitePage(db, slug) {
  const r = await db.execute({ sql: "SELECT title,body,version,updated_at,updated_by FROM site_pages WHERE slug=?", args: [slug] });
  return r.rows[0] ? project(slug, r.rows[0]) : null;
}
async function publicSitePage(db, slug) {
  try {
    if (db) {
      const page = await readSitePage(db, slug);
      if (page) return page;
    }
  } catch {
  }
  const { title, body } = EDITABLE_PAGES[slug];
  return { slug, title, body, version: 1, updatedAt: null, updatedBy: null };
}
async function requireEditor(db, id) {
  const r = await db.execute({ sql: "SELECT role FROM users WHERE id=? AND status='active'", args: [id] });
  const role = r.rows[0]?.role;
  if (!isRole(role) || !can(role, "pages:edit")) throw new PageError(403, "Недостаточно прав.");
}
async function editableSitePage(db, slug) {
  const page = await readSitePage(db, slug);
  if (page) return page;
  const { title, body } = EDITABLE_PAGES[slug];
  return { slug, title, body, version: 1, updatedAt: null, updatedBy: null };
}
async function pageHistory(db, actorId, slug) {
  await requireEditor(db, actorId);
  const r = await db.execute({ sql: "SELECT r.version,r.title,r.body,r.created_at,u.login AS author FROM site_page_revisions r LEFT JOIN users u ON u.id=r.created_by WHERE r.slug=? ORDER BY r.version DESC", args: [slug] });
  if (!r.rows.length) {
    const { title, body } = EDITABLE_PAGES[slug];
    return [{ version: 1, title, body, createdAt: null, author: null }];
  }
  return r.rows.map((x) => ({ version: Number(x.version), title: String(x.title), body: String(x.body), createdAt: String(x.created_at), author: nullable(x.author) }));
}
async function materializeDefault(tx, slug) {
  const { title, body } = EDITABLE_PAGES[slug];
  await tx.execute({ sql: "INSERT OR IGNORE INTO site_pages(slug,title,body) VALUES(?,?,?)", args: [slug, title, body] });
  await tx.execute({ sql: "INSERT OR IGNORE INTO site_page_revisions(id,slug,version,title,body,created_at,created_by) SELECT 'seed-'||slug||'-1',slug,version,title,body,updated_at,updated_by FROM site_pages WHERE slug=? AND version=1", args: [slug] });
}
async function changeSitePage(db, actorId, slug, expected, change) {
  if (!isPageSlug(slug)) throw new PageError(404, "Страница не найдена.");
  if (typeof expected !== "number" || !Number.isSafeInteger(expected) || expected < 1) throw new PageError(400, "Неверная версия.");
  const tx = await db.transaction("write");
  try {
    await requireEditor(tx, actorId);
    await materializeDefault(tx, slug);
    const current = await readSitePage(tx, slug);
    if (!current) throw new PageError(404, "Страница не найдена.");
    if (current.version !== expected) throw new PageError(409, PAGE_CONFLICT);
    let title, body, event = "page.updated", description = "Версия " + (expected + 1);
    if ("revertTo" in change) {
      if (typeof change.revertTo !== "number" || !Number.isSafeInteger(change.revertTo) || change.revertTo < 1) throw new PageError(400, "Неверная редакция.");
      const r2 = await tx.execute({ sql: "SELECT title,body FROM site_page_revisions WHERE slug=? AND version=?", args: [slug, change.revertTo] });
      if (!r2.rows[0]) throw new PageError(404, "Редакция не найдена.");
      ({ title, body } = r2.rows[0]);
      event = "page.reverted";
      description = "Версия " + change.revertTo + " → " + (expected + 1);
    } else ({ title, body } = change);
    if (typeof title !== "string" || typeof body !== "string" || !title.trim() || !body.trim() || title.length > PAGE_TITLE_MAX || body.length > PAGE_BODY_MAX || title.includes("\0") || body.includes("\0")) throw new PageError(400, "Заполните заголовок (до 150 символов) и текст (до 20 000 символов).");
    const version = expected + 1, now = (/* @__PURE__ */ new Date()).toISOString();
    const r = await tx.execute({ sql: "UPDATE site_pages SET title=?,body=?,version=?,updated_at=?,updated_by=? WHERE slug=? AND version=?", args: [title.trim(), body, version, now, actorId, slug, expected] });
    if (r.rowsAffected !== 1) throw new PageError(409, PAGE_CONFLICT);
    await tx.execute({ sql: "INSERT INTO site_page_revisions(id,slug,version,title,body,created_at,created_by) VALUES(?,?,?,?,?,?,?)", args: [randomUUID(), slug, version, title.trim(), body, now, actorId] });
    await tx.execute({ sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,'site_page',?,?)", args: [randomUUID(), actorId, event, slug, description] });
    await tx.commit();
    return { slug, title: title.trim(), body, version, updatedAt: now, updatedBy: actorId };
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}

export { PageError as P, pageHistory as a, changeSitePage as c, editableSitePage as e, publicSitePage as p };
