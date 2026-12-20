import { p as purgeArticleMediaCache } from './media-cache_1O_LzShy.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { A as AppealValidation, a as AppealConflict, b as AppealDenied } from './appeal-service_zCqnOEZ8.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { f as facebookAuthorsReady } from './facebook-authors_Dkxba069.mjs';

async function permanentlyDeleteArticle(db, actorId, articleId, expectedVersion, confirmation, reason) {
  if (confirmation !== "УДАЛИТЬ") throw new AppealValidation("Для удаления введи УДАЛИТЬ.");
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) throw new AppealConflict();
  if (typeof reason !== "string" || reason.trim().length < 10 || reason.length > 2e3 || reason.includes("\0"))
    throw new AppealValidation("Напиши причину удаления (от 10 до 2000 символов).");
  const tx = await db.transaction("write");
  try {
    const actor = await tx.execute({ sql: "SELECT role,status FROM users WHERE id=?", args: [actorId] });
    if (actor.rows[0]?.status !== "active" || actor.rows[0]?.role !== "superuser") throw new AppealDenied();
    const a = await tx.execute({ sql: "SELECT id,version FROM articles WHERE id=?", args: [articleId] });
    if (!a.rows[0] || Number(a.rows[0].version) !== expectedVersion) throw new AppealConflict();
    await tx.execute({ sql: "DELETE FROM media_files WHERE article_id=?", args: [articleId] });
    await tx.execute({ sql: "DELETE FROM article_appeals WHERE article_id=?", args: [articleId] });
    await tx.execute({ sql: "DELETE FROM article_revisions WHERE article_id=?", args: [articleId] });
    await tx.execute({ sql: "DELETE FROM reviews WHERE article_id=?", args: [articleId] });
    await tx.execute({ sql: "DELETE FROM provenance WHERE article_id=?", args: [articleId] });
    if (await facebookAuthorsReady(tx)) await tx.execute({ sql: "DELETE FROM author_claims WHERE article_id=?", args: [articleId] });
    await tx.execute({ sql: "UPDATE removal_requests SET article_id=NULL WHERE article_id=?", args: [articleId] });
    await tx.execute({
      sql: "UPDATE audit_events SET target_id=?,description=NULL WHERE target_id=? AND target_type='article'",
      args: [createHash("sha256").update(articleId).digest("hex").slice(0, 16), articleId]
    });
    const deleted = await tx.execute({ sql: "DELETE FROM articles WHERE id=? AND version=?", args: [articleId, expectedVersion] });
    if (deleted.rowsAffected !== 1) throw new AppealConflict();
    await tx.execute({
      sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args: [
        randomUUID(),
        actorId,
        "article.purged",
        "article_deleted",
        createHash("sha256").update(articleId).digest("hex").slice(0, 16),
        reason.trim()
      ]
    });
    await tx.commit();
  } catch (err) {
    await tx.rollback().catch(() => {
    });
    throw err;
  }
}

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[-a-f0-9]{36}$/i.test(params.id)) return jsonResult(404, { error: "Объект не найден." });
  const data = await readJsonObject(request, 8192);
  if (!data) return jsonResult(400, { error: "Неверный формат запроса." });
  if (typeof data.version !== "number") return jsonResult(400, { error: "Неверная версия материала." });
  try {
    await permanentlyDeleteArticle(database(), account.id, params.id, data.version, data.confirmation, data.reason);
    await purgeArticleMediaCache(params.id);
    return jsonResult(200, { ok: true });
  } catch (err) {
    if (err instanceof AppealDenied) return jsonResult(403, { error: err.message });
    if (err instanceof AppealConflict) return jsonResult(409, { error: err.message });
    if (err instanceof AppealValidation) return jsonResult(400, { error: err.message });
    return jsonResult(503, { error: "Не удалось сохранить решение." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
