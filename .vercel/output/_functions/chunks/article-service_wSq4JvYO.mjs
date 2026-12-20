import { randomUUID, createHash } from 'node:crypto';
import { b as MEDIA_MAX_BYTES, r as referencedMedia, a as resolveMediaRef, M as MEDIA_MAX_ACTIVE, c as MEDIA_TOTAL_CAP } from './media_Bn9DihUT.mjs';
import { p as publicPredicate } from './public-articles_CqyE0w3I.mjs';
import { i as isRole, c as can } from './roles_azbgTM0X.mjs';

class MediaError extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = "MediaError";
  }
}
const invalid = () => new MediaError(400, "Допустимо только корректное изображение WebP.");
function inspectWebP(bytes) {
  if (bytes.byteLength > MEDIA_MAX_BYTES) throw new MediaError(413, "Изображение превышает 1,5 МБ.");
  const b = Buffer.from(bytes);
  if (b.length < 20 || b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP" || b.readUInt32LE(4) !== b.length - 8) throw invalid();
  let frame = null, canvas = null;
  let offset = 12, alpha = false, icc = false, flags = 0;
  while (offset < b.length) {
    if (offset + 8 > b.length) throw invalid();
    const kind = b.toString("ascii", offset, offset + 4), n = b.readUInt32LE(offset + 4), start = offset + 8, end = start + n;
    if (end + (n & 1) > b.length) throw invalid();
    if (kind === "VP8X") {
      if (canvas || offset !== 12 || n !== 10 || (b[start] & -49) !== 0 || b[start + 1] || b[start + 2] || b[start + 3]) throw invalid();
      flags = b[start];
      canvas = { width: 1 + b.readUIntLE(start + 4, 3), height: 1 + b.readUIntLE(start + 7, 3) };
    } else if (kind === "ICCP") {
      if (!canvas || !(flags & 32) || icc || frame || alpha || n < 128 || b.readUInt32BE(start) !== n || b.toString("ascii", start + 36, start + 40) !== "acsp") throw invalid();
      icc = true;
    } else if (kind === "VP8 ") {
      if (frame || n < 10 || (b[start] & 1) !== 0 || b[start + 3] !== 157 || b[start + 4] !== 1 || b[start + 5] !== 42) throw invalid();
      frame = { width: b.readUInt16LE(start + 6) & 16383, height: b.readUInt16LE(start + 8) & 16383 };
    } else if (kind === "VP8L") {
      if (frame || n < 5 || b[start] !== 47) throw invalid();
      const bits = b.readUInt32LE(start + 1);
      if (bits >>> 29 !== 0) throw invalid();
      frame = { width: (bits & 16383) + 1, height: (bits >>> 14 & 16383) + 1 };
    } else if (kind === "ALPH" && canvas && !frame && !alpha && n > 0) {
      alpha = true;
    } else throw invalid();
    offset = end + (n & 1);
  }
  if (Boolean(flags & 32) !== icc) throw invalid();
  if (!frame || !frame.width || !frame.height || canvas && (canvas.width !== frame.width || canvas.height !== frame.height)) throw invalid();
  if (frame.width > 2e3 || frame.height > 2e3) throw new MediaError(400, "Сторона изображения не должна превышать 2000 пикселей.");
  return frame;
}
async function readMediaBody(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "image/webp") throw invalid();
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MEDIA_MAX_BYTES)) throw new MediaError(413, "Изображение превышает 1,5 МБ.");
  if (!request.body) throw invalid();
  const reader = request.body.getReader(), chunks = [];
  let total = 0;
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MEDIA_MAX_BYTES) throw new MediaError(413, "Изображение превышает 1,5 МБ.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

class ReviewDenied extends Error {
  constructor() {
    super("Недостаточно прав для модерации.");
    this.name = "ReviewDenied";
  }
}
class ReviewConflict extends Error {
  constructor() {
    super("Статья изменилась или переход состояния запрещён.");
    this.name = "ReviewConflict";
  }
}
class ReviewValidationError extends Error {
  constructor(message = "Укажи причину решения (от 5 до 2000 символов).") {
    super(message);
    this.name = "ReviewValidationError";
  }
}
function moderationPermission(action) {
  return action === "approved" ? "article:publish" : action === "hidden" ? "article:hide" : "article:review";
}
function canModerate(role, action) {
  return can(role, moderationPermission(action));
}
async function listReviewQueue(db, actor) {
  if (!can(actor.role, "article:review")) throw new ReviewDenied();
  const result = await db.execute({
    sql: `SELECT id, title, body, source_url, attributed_author_name, status, version, rights_status, submitted_at
          FROM articles WHERE status IN ('submitted','under_review') AND (? = 'superuser' OR submitter_id != ?)
          ORDER BY submitted_at ASC, id ASC LIMIT 100`,
    args: [actor.role, actor.id]
  });
  return result.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    body: String(row.body),
    sourceUrl: row.source_url === null ? null : String(row.source_url),
    attributedAuthor: String(row.attributed_author_name),
    status: String(row.status),
    version: Number(row.version),
    rightsStatus: String(row.rights_status),
    submittedAt: row.submitted_at === null ? null : String(row.submitted_at)
  }));
}
const transitions = {
  take: ["submitted"],
  changes_requested: ["submitted", "under_review"],
  rejected: ["submitted", "under_review"],
  approved: ["submitted", "under_review"],
  hidden: ["published"]
};
const toStatus = {
  take: "under_review",
  changes_requested: "changes_requested",
  rejected: "rejected",
  approved: "approved",
  hidden: "hidden"
};
async function reviewArticle(db, actorId, articleId, expectedVersion, action, reason, rightsConfirmed = false) {
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 || !Object.hasOwn(transitions, action) || typeof reason !== "string" || reason.length > 2e3 || action !== "take" && reason.trim().length < 5) {
    throw new ReviewValidationError();
  }
  const tx = await db.transaction("write");
  try {
    const actor = await tx.execute({
      sql: "SELECT role FROM users WHERE id = ? AND status = 'active' LIMIT 1",
      args: [actorId]
    });
    const role = actor.rows[0]?.role;
    if (!isRole(role) || !canModerate(role, action)) throw new ReviewDenied();
    const previous = await tx.execute({
      sql: "SELECT status, version, submitter_id, rights_status FROM articles WHERE id = ? LIMIT 1",
      args: [articleId]
    });
    const previousStatus = previous.rows[0]?.status;
    if (previous.rows[0]?.submitter_id === actorId && role !== "superuser") throw new ReviewDenied();
    if (typeof previousStatus !== "string" || !transitions[action].includes(previousStatus) || Number(previous.rows[0]?.version) !== expectedVersion) throw new ReviewConflict();
    if (action === "approved" && (!rightsConfirmed || !["own", "permission"].includes(String(previous.rows[0]?.rights_status)))) {
      throw new ReviewValidationError("Для публикации нужно подтвердить авторство или разрешение автора. Если прав пока нет, верни текст на доработку.");
    }
    const next = action === "approved" ? "published" : toStatus[action];
    const update = await tx.execute({
      sql: `UPDATE articles SET status = ?, version = version + 1,
        published_at = CASE WHEN ? = 'approved' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE published_at END,
        rights_verified_at = CASE WHEN ? = 'approved' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE rights_verified_at END,
        rights_verified_by = CASE WHEN ? = 'approved' THEN ? ELSE rights_verified_by END,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = ? AND version = ? AND status = ?`,
      args: [next, action, action, action, actorId, articleId, expectedVersion, previousStatus]
    });
    if (update.rowsAffected !== 1) throw new ReviewConflict();
    if (action !== "take") {
      await tx.execute({
        sql: "INSERT INTO reviews(id,article_id,moderator_id,decision,reason) VALUES (?,?,?,?,?)",
        args: [randomUUID(), articleId, actorId, action, reason.trim()]
      });
    }
    await tx.execute({
      sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES (?,?,?,?,?,?)",
      args: [randomUUID(), actorId, "article." + action, "article", articleId, reason.trim()]
    });
    await tx.commit();
    return { status: next, version: expectedVersion + 1 };
  } catch (error) {
    await tx.rollback().catch(() => {
    });
    throw error;
  }
}

const openStatuses = "('draft','submitted','under_review','changes_requested')";
const clock = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
class EditConflict extends Error {
  constructor(message = "Правка недоступна или устарела версия.") {
    super(message);
    this.name = "EditConflict";
  }
}
const project$1 = (r) => ({
  id: String(r.article_id),
  editId: String(r.id),
  submitterId: String(r.created_by),
  baseVersion: Number(r.base_version),
  title: String(r.title),
  attributedAuthor: String(r.attributed_author_name),
  body: String(r.body),
  rubricSlug: r.rubric_slug == null ? null : String(r.rubric_slug),
  sourceUrl: r.source_url == null ? null : String(r.source_url),
  publishedAtSource: r.source_published_at == null ? null : String(r.source_published_at),
  rightsStatus: r.rights_status,
  status: String(r.status),
  version: Number(r.version),
  submittedAt: r.submitted_at == null ? null : String(r.submitted_at),
  publishedAt: r.published_at == null ? null : String(r.published_at),
  updatedAt: String(r.updated_at),
  reason: r.reason == null ? null : String(r.reason),
  changeRequestComment: r.reason == null ? null : String(r.reason),
  originalStatus: String(r.original_status),
  originalVersion: Number(r.original_version)
});
const select = "SELECT e.*,a.status original_status,a.version original_version,a.published_at FROM article_edits e JOIN articles a ON a.id=e.article_id ";
async function getOpenEdit(db, articleId) {
  const r = (await db.execute({ sql: select + "WHERE e.article_id=? AND e.status IN " + openStatuses, args: [articleId] })).rows[0];
  return r ? project$1(r) : null;
}
async function getLatestEdit(db, articleId) {
  const open = await getOpenEdit(db, articleId);
  if (open) return open;
  const r = (await db.execute({ sql: select + "WHERE e.article_id=? ORDER BY e.created_at DESC,e.id DESC LIMIT 1", args: [articleId] })).rows[0];
  return r ? project$1(r) : null;
}
async function getEditById(db, id) {
  const r = (await db.execute({ sql: select + "WHERE e.id=?", args: [id] })).rows[0];
  return r ? project$1(r) : null;
}
async function owner(db, userId, articleId) {
  const r = (await db.execute({ sql: "SELECT a.* FROM articles a JOIN users u ON u.id=a.submitter_id AND u.status='active' WHERE a.id=? AND a.submitter_id=?", args: [articleId, userId] })).rows[0];
  if (!r) throw new EditConflict("Материал недоступен.");
  return r;
}
async function audit$1(db, actor, article, event, reason = null) {
  await db.execute({ sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,'article',?,?)", args: [randomUUID(), actor, event, article, reason] });
}
async function withdrawArticle(db, userId, articleId, version) {
  const tx = await db.transaction("write");
  try {
    const a = await owner(tx, userId, articleId);
    if (a.status === "under_review") throw new EditConflict("Материал уже на проверке.");
    if (a.status !== "submitted" || Number(a.version) !== version) throw new EditConflict();
    await tx.execute({ sql: "UPDATE articles SET status='draft',submitted_at=NULL,version=version+1,updated_at=" + clock + " WHERE id=?", args: [articleId] });
    await audit$1(tx, userId, articleId, "article.withdrawn");
    await tx.commit();
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
async function openEdit(db, userId, articleId) {
  const tx = await db.transaction("write");
  try {
    const a = await owner(tx, userId, articleId);
    if (a.status !== "published") throw new EditConflict("Править можно только опубликованный материал.");
    let e = await getOpenEdit(tx, articleId);
    if (!e) {
      const id = randomUUID();
      await tx.execute({ sql: "INSERT INTO article_edits(id,article_id,created_by,base_version,title,attributed_author_name,body,rubric_slug,source_url,source_published_at,rights_status) VALUES(?,?,?,?,?,?,?,?,?,?,?)", args: [id, articleId, userId, a.version, a.title, a.attributed_author_name, a.body, a.rubric_slug, a.source_url, a.source_published_at, a.rights_status] });
      await tx.execute({ sql: "INSERT INTO article_edit_media(edit_id,media_id,alt,caption) SELECT ?,id,alt,caption FROM media_files WHERE article_id=? AND deleted_at IS NULL AND pending_edit_id IS NULL", args: [id, articleId] });
      await audit$1(tx, userId, articleId, "article.edit.opened");
      e = await getEditById(tx, id);
    }
    if (!e) throw new EditConflict();
    await tx.commit();
    return e;
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
async function requireOwnEdit(db, userId, articleId, editable = true) {
  const a = await owner(db, userId, articleId), e = await getOpenEdit(db, articleId);
  if (!e || a.status !== "published" || e.submitterId !== userId) throw new EditConflict("Правка недоступна или заморожена.");
  if (editable && e.originalVersion !== e.baseVersion) throw new EditConflict("Исходный материал изменился. Отмени правку и создай новую.");
  if (editable && !["draft", "changes_requested"].includes(e.status)) throw new EditConflict(e.status === "under_review" ? "Материал уже на проверке." : void 0);
  return e;
}
async function listEditMedia(db, editId) {
  const r = await db.execute({ sql: "SELECT m.id,m.seq,m.sha256,m.width,m.height,m.bytes,em.alt,em.caption FROM article_edit_media em JOIN media_files m ON m.id=em.media_id WHERE em.edit_id=? AND em.removed=0 AND m.deleted_at IS NULL ORDER BY m.seq", args: [editId] });
  return r.rows.map((x) => ({ id: String(x.id), seq: Number(x.seq), sha256: String(x.sha256), width: Number(x.width), height: Number(x.height), bytes: Number(x.bytes), alt: String(x.alt), caption: String(x.caption) }));
}
function validateMedia(body, items) {
  if (items.length > MEDIA_MAX_ACTIVE) throw new ArticleValidationError("Не более 20 иллюстраций.");
  for (const ref of referencedMedia(body)) if (!resolveMediaRef(ref, items)) throw new ArticleValidationError("В тексте есть ссылка на недоступную иллюстрацию.");
}
async function saveEdit(db, userId, articleId, version, input, editId) {
  const data = validateDraft(input), tx = await db.transaction("write");
  try {
    const e = await requireOwnEdit(tx, userId, articleId);
    if (e.version !== version || e.editId !== editId) throw new EditConflict();
    const rubric = await validateRubric(tx, input.rubricSlug);
    await tx.execute({ sql: "UPDATE article_edits SET title=?,attributed_author_name=?,body=?,rubric_slug=?,source_url=?,source_published_at=?,rights_status=?,version=version+1,updated_at=" + clock + " WHERE id=?", args: [data.title, data.author, data.body, rubric, data.sourceUrl, data.publishedAt, data.rightsStatus, e.editId] });
    const updated = await getEditById(tx, e.editId);
    if (!updated) throw new EditConflict();
    await tx.commit();
    return updated;
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
async function discardMedia(db, id) {
  await db.execute({ sql: "UPDATE media_files SET deleted_at=" + clock + ",pending_edit_id=NULL WHERE id IN (SELECT media_id FROM article_edit_media WHERE edit_id=? AND new_upload=1)", args: [id] });
  await db.execute({ sql: "DELETE FROM article_edit_media WHERE edit_id=?", args: [id] });
}
async function changeEditStatus(db, userId, articleId, version, action, editId) {
  const tx = await db.transaction("write");
  try {
    const e = await requireOwnEdit(tx, userId, articleId, false);
    if (e.version !== version || e.editId !== editId) throw new EditConflict();
    if (e.status === "under_review") throw new EditConflict("Материал уже на проверке.");
    if (action === "submit" && !["draft", "changes_requested"].includes(e.status) || action === "withdraw" && e.status !== "submitted" || action === "discard" && !["draft", "changes_requested", "submitted"].includes(e.status)) throw new EditConflict();
    if (action === "submit") {
      if (e.originalVersion !== e.baseVersion) throw new EditConflict("Исходный материал изменился. Отмени правку и создай новую.");
      await validateRubric(tx, e.rubricSlug, true);
      validateMedia(e.body, await listEditMedia(tx, e.editId));
    }
    if (action === "discard") await discardMedia(tx, e.editId);
    const status = action === "submit" ? "submitted" : action === "withdraw" ? "draft" : "discarded";
    await tx.execute({ sql: "UPDATE article_edits SET status=?,submitted_at=" + (action === "submit" ? clock : "NULL") + ",version=version+1,updated_at=" + clock + " WHERE id=?", args: [status, e.editId] });
    await audit$1(tx, userId, articleId, "article.edit." + action);
    const updated = await getEditById(tx, e.editId);
    if (!updated) throw new EditConflict();
    await tx.commit();
    return updated;
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
async function listEditQueue(db, actorId, role) {
  const current = (await db.execute({ sql: "SELECT role FROM users WHERE id=? AND status='active'", args: [actorId] })).rows[0]?.role;
  if (!isRole(current) || current !== role || !canModerate(current, "take")) throw new ReviewDenied();
  const r = await db.execute({ sql: select + "WHERE e.status IN ('submitted','under_review') AND (?='superuser' OR e.created_by<>?) ORDER BY e.submitted_at,e.id LIMIT 100", args: [role, actorId] });
  return r.rows.map(project$1);
}
async function reviewEdit(db, actorId, editId, version, action, reason, rightsConfirmed = false) {
  if (!["take", "approved", "rejected", "changes_requested"].includes(action) || typeof reason !== "string" || reason.length > 2e3 || action !== "take" && reason.trim().length < 5) throw new ReviewValidationError();
  const tx = await db.transaction("write");
  try {
    const role = (await tx.execute({ sql: "SELECT role FROM users WHERE id=? AND status='active'", args: [actorId] })).rows[0]?.role;
    if (!isRole(role) || !canModerate(role, action)) throw new ReviewDenied();
    const e = await getEditById(tx, editId);
    if (!e) throw new ReviewConflict();
    if (e.submitterId === actorId && role !== "superuser") throw new ReviewDenied();
    if (e.originalStatus !== "published" || e.version !== version || !["submitted", "under_review"].includes(e.status) || action === "take" && e.status !== "submitted") throw new ReviewConflict();
    if (action === "take" && e.originalVersion !== e.baseVersion) throw new ReviewConflict();
    if (action === "approved") {
      if (!rightsConfirmed || !["own", "permission"].includes(e.rightsStatus)) throw new ReviewValidationError("Подтверди права на публикацию.");
      await validateRubric(tx, e.rubricSlug, true);
      const items = await listEditMedia(tx, editId);
      validateMedia(e.body, items);
      const current = (await tx.execute({ sql: "SELECT * FROM articles WHERE id=?", args: [e.id] })).rows[0];
      if (Number(current?.version) !== e.baseVersion) throw new ReviewConflict();
      const used = new Set(referencedMedia(e.body).map((ref) => resolveMediaRef(ref, items)?.id));
      const rows = (await tx.execute({ sql: "SELECT * FROM article_edit_media WHERE edit_id=?", args: [editId] })).rows;
      for (const row of rows) {
        if (Number(row.removed) === 1) {
          if (used.has(String(row.media_id))) throw new ReviewValidationError("Удалённая иллюстрация осталась в тексте.");
          await tx.execute({ sql: "UPDATE media_files SET deleted_at=" + clock + ",pending_edit_id=NULL WHERE id=?", args: [row.media_id] });
        } else await tx.execute({ sql: "UPDATE media_files SET alt=?,caption=?,pending_edit_id=NULL WHERE id=?", args: [row.alt, row.caption, row.media_id] });
      }
      const count = Number((await tx.execute({ sql: "SELECT count(*) n FROM media_files WHERE article_id=? AND deleted_at IS NULL", args: [e.id] })).rows[0].n);
      if (count > MEDIA_MAX_ACTIVE) throw new ReviewValidationError("Не более 20 иллюстраций.");
      await tx.execute({ sql: "UPDATE articles SET title=?,author_id=CASE WHEN attributed_author_name=? THEN author_id ELSE NULL END,attributed_author_name=?,body=?,rubric_slug=?,source_url=?,source_published_at=?,rights_status=?,rights_verified_at=" + clock + ",rights_verified_by=?,version=version+1,edited_at=" + clock + ",updated_at=" + clock + " WHERE id=?", args: [e.title, e.attributedAuthor, e.attributedAuthor, e.body, e.rubricSlug, e.sourceUrl, e.publishedAtSource, e.rightsStatus, actorId, e.id] });
      await tx.execute({ sql: "INSERT INTO article_revisions(id,article_id,version,editor_id,title,body,rubric_slug,edit_snapshot) VALUES(?,?,?,?,?,?,?,?)", args: [randomUUID(), e.id, e.baseVersion + 1, actorId, e.title, e.body, e.rubricSlug, JSON.stringify({ before: current, after: e, media: rows })] });
    }
    if (action === "rejected") await discardMedia(tx, editId);
    const status = action === "take" ? "under_review" : action;
    await tx.execute({ sql: "UPDATE article_edits SET status=?,reason=?,version=version+1,updated_at=" + clock + ",decided_at=" + (action === "take" ? "NULL" : clock) + ",decided_by=? WHERE id=?", args: [status, reason.trim() || null, actorId, editId] });
    await audit$1(tx, actorId, e.id, "article.edit." + action, reason.trim() || null);
    await tx.commit();
    return { status, version: version + 1, articleId: e.id };
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}

const FIELDS$1 = "id,seq,sha256,width,height,bytes,alt,caption";
function project(row) {
  return { id: String(row.id), seq: Number(row.seq), sha256: String(row.sha256), width: Number(row.width), height: Number(row.height), bytes: Number(row.bytes), alt: String(row.alt), caption: String(row.caption) };
}
async function listArticleMedia(db, articleId) {
  const result = await db.execute({ sql: "SELECT " + FIELDS$1 + " FROM media_files WHERE article_id=? AND deleted_at IS NULL ORDER BY created_at,id", args: [articleId] });
  return result.rows.map(project);
}
async function listPublishedMedia(db, articleId) {
  const result = await db.execute({ sql: "SELECT " + FIELDS$1 + " FROM media_files WHERE article_id=? AND deleted_at IS NULL AND pending_edit_id IS NULL ORDER BY created_at,id", args: [articleId] });
  return result.rows.map(project);
}
async function mediaUsage(db) {
  return Number((await db.execute("SELECT coalesce(sum(bytes),0) AS n FROM media_files WHERE deleted_at IS NULL")).rows[0].n);
}
async function requireEditableMedia(db, actorId, articleId, editId) {
  if (editId) {
    try {
      const edit = await requireOwnEdit(db, actorId, articleId);
      if (edit.editId !== editId) throw new EditConflict();
      return;
    } catch (e) {
      if (e instanceof EditConflict) throw new MediaError(409, e.message);
      throw e;
    }
  }
  const r = await db.execute({ sql: "SELECT a.status FROM articles a JOIN users u ON u.id=a.submitter_id AND u.status='active' WHERE a.id=? AND a.submitter_id=?", args: [articleId, actorId] });
  if (!r.rows[0]) throw new MediaError(404, "Материал не найден.");
  if (!["draft", "changes_requested"].includes(String(r.rows[0].status))) throw new MediaError(409, "Материал сейчас нельзя редактировать.");
}
async function audit(db, actorId, articleId, event, mediaId) {
  await db.execute({ sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,'article',?,?)", args: [randomUUID(), actorId, event, articleId, mediaId] });
}
async function uploadMedia(db, actorId, articleId, bytes, editId) {
  const dims = inspectWebP(bytes), sha = createHash("sha256").update(bytes).digest("hex"), tx = await db.transaction("write");
  try {
    await requireEditableMedia(tx, actorId, articleId, editId);
    const existing = (await tx.execute({ sql: "SELECT " + FIELDS$1 + ",deleted_at FROM media_files WHERE article_id=? AND sha256=?", args: [articleId, sha] })).rows[0];
    if (editId) {
      const old = existing ? (await tx.execute({ sql: "SELECT * FROM article_edit_media WHERE edit_id=? AND media_id=?", args: [editId, existing.id] })).rows[0] : null;
      if (old && Number(old.removed) === 0 && existing?.deleted_at === null) {
        const item = (await listEditMedia(tx, editId)).find((x) => x.id === String(existing.id));
        if (!item) throw new MediaError(409, "Иллюстрация недоступна.");
        await tx.commit();
        return { item, duplicate: true };
      }
      if ((await listEditMedia(tx, editId)).length >= MEDIA_MAX_ACTIVE) throw new MediaError(409, "В одном материале можно хранить не более 20 иллюстраций.");
      if (old && existing?.deleted_at === null) {
        await tx.execute({ sql: "UPDATE article_edit_media SET removed=0 WHERE edit_id=? AND media_id=?", args: [editId, existing.id] });
        const item = (await listEditMedia(tx, editId)).find((x) => x.id === String(existing.id));
        if (!item) throw new MediaError(409, "Иллюстрация недоступна.");
        await tx.commit();
        return { item, duplicate: true };
      }
    } else if (existing && existing.deleted_at === null) {
      await tx.commit();
      return { item: project(existing), duplicate: true };
    }
    const count = Number((await tx.execute({ sql: "SELECT count(*) n FROM media_files WHERE article_id=? AND deleted_at IS NULL", args: [articleId] })).rows[0].n);
    if (!editId && count >= MEDIA_MAX_ACTIVE) throw new MediaError(409, "В одном материале можно хранить не более 20 иллюстраций.");
    if (await mediaUsage(tx) + bytes.length > MEDIA_TOTAL_CAP) throw new MediaError(409, "Хранилище иллюстраций заполнено. Обратись в редакцию.");
    const id = existing ? String(existing.id) : randomUUID();
    if (existing) await tx.execute({ sql: "UPDATE media_files SET deleted_at=NULL WHERE id=?", args: [id] });
    else {
      const seq = Number((await tx.execute({ sql: "SELECT coalesce(max(seq),0)+1 n FROM media_files WHERE article_id=?", args: [articleId] })).rows[0].n);
      await tx.execute({ sql: "INSERT INTO media_files(id,seq,sha256,article_id,uploader_id,mime,width,height,bytes,data) VALUES(?,?,?,?,?,'image/webp',?,?,?,?)", args: [id, seq, sha, articleId, actorId, dims.width, dims.height, bytes.length, Buffer.from(bytes)] });
    }
    if (editId) {
      await tx.execute({ sql: "UPDATE media_files SET pending_edit_id=? WHERE id=?", args: [editId, id] });
      await tx.execute({ sql: "INSERT INTO article_edit_media(edit_id,media_id,alt,caption,new_upload) SELECT ?,id,alt,caption,1 FROM media_files WHERE id=? ON CONFLICT(edit_id,media_id) DO UPDATE SET removed=0", args: [editId, id] });
    }
    await audit(tx, actorId, articleId, "media.uploaded", id);
    const row = (await tx.execute({ sql: "SELECT " + FIELDS$1 + " FROM media_files WHERE id=?", args: [id] })).rows[0];
    await tx.commit();
    return { item: project(row), duplicate: !!existing };
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
function text(value, max) {
  if (typeof value !== "string" || value.length > max || value.includes("\0")) throw new MediaError(400, "Описание и подпись: не более 300 символов.");
  return value.normalize("NFC").trim();
}
async function updateMedia(db, actorId, articleId, id, alt, caption, editId) {
  const a = text(alt, 300), c = text(caption, 300), tx = await db.transaction("write");
  try {
    await requireEditableMedia(tx, actorId, articleId, editId);
    if (editId) {
      const result = await tx.execute({ sql: "UPDATE article_edit_media SET alt=?,caption=? WHERE edit_id=? AND media_id=? AND removed=0", args: [a, c, editId, id] });
      if (result.rowsAffected !== 1) throw new MediaError(404, "Иллюстрация не найдена.");
      const item = (await listEditMedia(tx, editId)).find((x) => x.id === id);
      if (!item) throw new MediaError(404, "Иллюстрация не найдена.");
      await audit(tx, actorId, articleId, "media.updated", id);
      await tx.commit();
      return item;
    }
    const r = await tx.execute({ sql: "UPDATE media_files SET alt=?,caption=? WHERE article_id=? AND id=? AND deleted_at IS NULL", args: [a, c, articleId, id] });
    if (r.rowsAffected !== 1) throw new MediaError(404, "Иллюстрация не найдена.");
    await audit(tx, actorId, articleId, "media.updated", id);
    const row = (await tx.execute({ sql: "SELECT " + FIELDS$1 + " FROM media_files WHERE id=?", args: [id] })).rows[0];
    await tx.commit();
    return project(row);
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
async function deleteMedia(db, actorId, articleId, id, editId) {
  const tx = await db.transaction("write");
  try {
    await requireEditableMedia(tx, actorId, articleId, editId);
    if (editId) {
      const r2 = await tx.execute({ sql: "UPDATE article_edit_media SET removed=1 WHERE edit_id=? AND media_id=? AND removed=0", args: [editId, id] });
      if (r2.rowsAffected !== 1) throw new MediaError(404, "Иллюстрация не найдена.");
      await audit(tx, actorId, articleId, "media.removed", id);
      await tx.commit();
      return;
    }
    const r = await tx.execute({ sql: "UPDATE media_files SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE article_id=? AND id=? AND deleted_at IS NULL", args: [articleId, id] });
    if (r.rowsAffected !== 1) throw new MediaError(404, "Иллюстрация не найдена.");
    await audit(tx, actorId, articleId, "media.removed", id);
    await tx.commit();
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
async function validateMediaReferences(db, articleId, body) {
  const refs = new Set(referencedMedia(body));
  if (!refs.size) return null;
  const items = await listArticleMedia(db, articleId);
  for (const ref of refs) {
    const item = resolveMediaRef(ref, items);
    if (!item) return "В тексте есть ссылка на недоступную иллюстрацию.";
  }
  return null;
}
async function serveMedia(db, sha, viewerId, publicEnabled) {
  const base = { "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'", "Cache-Control": "private, no-store" };
  const missing = () => new Response(null, { status: 404, headers: base });
  if (!/^[0-9a-f]{64}$/.test(sha)) return missing();
  const r = await db.execute({ sql: `WITH candidates AS (
      SELECT m.id,m.article_id,a.submitter_id,CASE WHEN ?=1 AND m.pending_edit_id IS NULL AND ${publicPredicate}
        AND (instr(char(10)||replace(a.body,char(13)||char(10),char(10))||char(10),char(10)||'[[рис:'||m.id||']]'||char(10))>0
          OR instr(char(10)||replace(a.body,char(13)||char(10),char(10))||char(10),char(10)||'[[рис. '||m.seq||']]'||char(10))>0
          OR instr(char(10)||replace(a.body,char(13)||char(10),char(10))||char(10),char(10)||'[[рис.'||m.seq||']]'||char(10))>0)
        THEN 1 ELSE 0 END AS is_public
      FROM media_files m JOIN articles a ON a.id=m.article_id WHERE m.sha256=? AND m.deleted_at IS NULL
    ), eligible AS (
      SELECT c.id,c.article_id,c.is_public FROM candidates c
      WHERE c.is_public=1 OR EXISTS(SELECT 1 FROM users u WHERE u.id=? AND u.status='active'
        AND (u.id=c.submitter_id OR u.role IN ('moderator','admin','superuser')))
    )
    SELECT m.data,e.is_public,(SELECT group_concat(article_id) FROM eligible WHERE is_public=1) AS public_articles
    FROM eligible e JOIN media_files m ON m.id=e.id ORDER BY e.is_public DESC,e.id LIMIT 1`, args: [publicEnabled ? 1 : 0, sha, viewerId] });
  const row = r.rows[0];
  if (!row) return missing();
  const data = row.data;
  if (!(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) throw new Error("Invalid stored BLOB");
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const headers = new Headers({ ...base, "Content-Type": "image/webp", "ETag": '"' + sha + '"', "Content-Length": String(bytes.byteLength) });
  if (Number(row.is_public) === 1) {
    const tags = [...new Set(String(row.public_articles).split(",").map((id) => "article-" + id))];
    headers.set("Cache-Control", "public, max-age=3600");
    headers.set("Vercel-CDN-Cache-Control", "public, s-maxage=86400");
    headers.set("Vercel-Cache-Tag", tags.length > 128 ? [...tags.slice(0, 127), "media-overflow"].join(",") : tags.join(","));
  }
  return new Response(new Uint8Array(bytes), { status: 200, headers });
}

class ArticleValidationError extends Error {
  constructor(message = "Проверь поля публикации.") {
    super(message);
    this.name = "ArticleValidationError";
  }
}
class DraftNotEditableError extends Error {
  constructor() {
    super("Черновик недоступен для изменения или устарела версия.");
    this.name = "DraftNotEditableError";
  }
}
function boundedText(value, min, max) {
  if (typeof value !== "string") throw new ArticleValidationError();
  const text = value.trim().normalize("NFC");
  if (text.length < min || text.length > max || text.includes("\0")) throw new ArticleValidationError();
  return text;
}
function validateOptionalDate(value) {
  if (value === void 0 || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ArticleValidationError("Неверная дата публикации.");
  const parsed = /* @__PURE__ */ new Date(value + "T00:00:00Z");
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new ArticleValidationError("Неверная дата публикации.");
  return value;
}
function validateOptionalUrl(value) {
  if (value === void 0 || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 2048) throw new ArticleValidationError("Неверная ссылка.");
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error("Invalid URL");
    return url.toString();
  } catch {
    throw new ArticleValidationError("Ссылка должна использовать HTTPS.");
  }
}
function validateDraft(input) {
  if (!input || typeof input !== "object") throw new ArticleValidationError();
  if (!["own", "permission", "review"].includes(input.rightsStatus)) throw new ArticleValidationError("Укажи основание для публикации.");
  return {
    title: boundedText(input.title, 1, 250),
    author: boundedText(input.author, 1, 150),
    body: boundedText(input.body, 1, 2e5),
    sourceUrl: validateOptionalUrl(input.sourceUrl),
    publishedAt: validateOptionalDate(input.publishedAt),
    rightsStatus: input.rightsStatus
  };
}
async function validateRubric(db, value, required = false) {
  if (!required && (value === void 0 || value === null || value === "")) return null;
  if (typeof value !== "string" || !(await db.execute({
    sql: "SELECT 1 FROM rubrics WHERE slug = ?",
    args: [value]
  })).rows.length) throw new ArticleValidationError("Выберите рубрику.");
  return value;
}
function mapArticle(row) {
  return {
    id: String(row.id),
    rubricSlug: row.rubric_slug == null ? null : String(row.rubric_slug),
    submitterId: String(row.submitter_id),
    title: String(row.title),
    attributedAuthor: String(row.attributed_author_name),
    body: String(row.body),
    sourceUrl: row.source_url === null ? null : String(row.source_url),
    publishedAtSource: row.source_published_at === null ? null : String(row.source_published_at),
    rightsStatus: row.rights_status,
    status: String(row.status),
    version: Number(row.version),
    submittedAt: row.submitted_at === null ? null : String(row.submitted_at),
    publishedAt: row.published_at === null ? null : String(row.published_at),
    updatedAt: String(row.updated_at),
    changeRequestComment: row.status === "changes_requested" && row.change_request_comment !== null ? String(row.change_request_comment) : null
  };
}
const FIELDS = `rubric_slug, id, submitter_id, title, attributed_author_name, body, source_url,
                source_published_at, rights_status, status, version, submitted_at, published_at, updated_at,
                (SELECT reason FROM reviews WHERE article_id = articles.id
                  AND decision = 'changes_requested' ORDER BY created_at DESC, id DESC LIMIT 1) AS change_request_comment`;
async function createDraft(db, userId, input) {
  const data = validateDraft(input);
  const rubric = await validateRubric(db, input.rubricSlug);
  const id = randomUUID();
  await db.execute({
    sql: `INSERT INTO articles(id, submitter_id, title, attributed_author_name,
         body, source_url, source_published_at, rights_status, rubric_slug)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      userId,
      data.title,
      data.author,
      data.body,
      data.sourceUrl,
      data.publishedAt,
      data.rightsStatus,
      rubric
    ]
  });
  const result = await getOwnArticle(db, userId, id);
  if (!result) throw new Error("Created draft not found");
  return result;
}
async function getOwnArticle(db, userId, id) {
  const result = await db.execute({
    sql: `SELECT ${FIELDS} FROM articles WHERE id = ? AND submitter_id = ? LIMIT 1`,
    args: [id, userId]
  });
  return result.rows[0] ? mapArticle(result.rows[0]) : null;
}
const IMPORTED_ARTICLE = "id IN (SELECT target_id FROM audit_events WHERE event_type='article.imported' AND target_type='article')";
async function listOwnArticles(db, userId, origin = "own", limit = 100) {
  const filter = origin === "own" ? " AND NOT " + IMPORTED_ARTICLE : origin === "imported" ? " AND " + IMPORTED_ARTICLE : "";
  const result = await db.execute({
    sql: `SELECT ${FIELDS} FROM articles WHERE submitter_id = ?${filter}
      ORDER BY updated_at DESC, id DESC LIMIT ${Math.min(Math.max(Math.trunc(limit), 1), 500)}`,
    args: [userId]
  });
  return result.rows.map(mapArticle);
}
async function updateDraft(db, userId, id, version, input) {
  if (!Number.isSafeInteger(version) || version < 1) throw new DraftNotEditableError();
  const data = validateDraft(input);
  const tx = await db.transaction("write");
  try {
    const rubric = await validateRubric(tx, input.rubricSlug);
    const result = await tx.execute({
      sql: `UPDATE articles SET title = ?, attributed_author_name = ?, body = ?,
        source_url = ?, source_published_at = ?, rights_status = ?, rubric_slug = ?, version = version + 1,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = ? AND submitter_id = ? AND version = ?
        AND status IN ('draft','changes_requested')`,
      args: [
        data.title,
        data.author,
        data.body,
        data.sourceUrl,
        data.publishedAt,
        data.rightsStatus,
        rubric,
        id,
        userId,
        version
      ]
    });
    if (result.rowsAffected !== 1) throw new DraftNotEditableError();
    await tx.execute({
      sql: `INSERT INTO article_revisions(id, article_id, version, editor_id, title, body, rubric_slug)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [randomUUID(), id, version + 1, userId, data.title, data.body, rubric]
    });
    await tx.commit();
  } catch (error) {
    await tx.rollback().catch(() => {
    });
    throw error;
  }
  const updated = await getOwnArticle(db, userId, id);
  if (!updated) throw new Error("Updated draft not found");
  return updated;
}
async function submitArticle(db, userId, id, version) {
  if (!Number.isSafeInteger(version) || version < 1) throw new DraftNotEditableError();
  const tx = await db.transaction("write");
  try {
    const own = await getOwnArticle(tx, userId, id);
    if (!own || own.version !== version || !["draft", "changes_requested"].includes(own.status)) throw new DraftNotEditableError();
    await validateRubric(tx, own.rubricSlug, true);
    const problem = await validateMediaReferences(tx, id, own.body);
    if (problem) throw new ArticleValidationError(problem);
    const result = await tx.execute({ sql: `UPDATE articles SET status='submitted',submitted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
      updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),version=version+1
      WHERE id=? AND submitter_id=? AND version=? AND status IN ('draft','changes_requested')`, args: [id, userId, version] });
    if (result.rowsAffected !== 1) throw new DraftNotEditableError();
    await tx.commit();
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
  const submitted = await getOwnArticle(db, userId, id);
  if (!submitted) throw new Error("Submitted article not found");
  return submitted;
}
async function readArticleCase(db, actorId, articleId) {
  const actor = await db.execute({ sql: "SELECT role,status FROM users WHERE id=? LIMIT 1", args: [actorId] });
  if (actor.rows[0]?.status !== "active") return null;
  const staff = ["moderator", "admin", "superuser"].includes(String(actor.rows[0]?.role));
  const result = await db.execute({
    sql: `SELECT ${FIELDS} FROM articles WHERE id=? AND (submitter_id=? OR ?=1) LIMIT 1`,
    args: [articleId, actorId, staff ? 1 : 0]
  });
  return result.rows[0] ? mapArticle(result.rows[0]) : null;
}

export { ArticleValidationError as A, listReviewQueue as B, listEditQueue as C, DraftNotEditableError as D, EditConflict as E, getLatestEdit as F, canModerate as G, getOpenEdit as H, IMPORTED_ARTICLE as I, serveMedia as J, MediaError as M, ReviewDenied as R, readArticleCase as a, requireOwnEdit as b, changeEditStatus as c, deleteMedia as d, listPublishedMedia as e, listArticleMedia as f, requireEditableMedia as g, uploadMedia as h, submitArticle as i, getOwnArticle as j, updateDraft as k, listEditMedia as l, listOwnArticles as m, createDraft as n, openEdit as o, validateMediaReferences as p, validateDraft as q, readMediaBody as r, saveEdit as s, reviewEdit as t, updateMedia as u, validateRubric as v, withdrawArticle as w, reviewArticle as x, ReviewConflict as y, ReviewValidationError as z };
