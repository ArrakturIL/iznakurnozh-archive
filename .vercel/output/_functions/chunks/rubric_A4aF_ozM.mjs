import { randomUUID } from 'node:crypto';
import { R as ReviewDenied, y as ReviewConflict, v as validateRubric, A as ArticleValidationError } from './article-service_wSq4JvYO.mjs';
import { i as isRole, c as can } from './roles_azbgTM0X.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';

async function changeArticleRubric(db, actorId, id, version, value) {
  const tx = await db.transaction("write");
  try {
    const actor = await tx.execute({ sql: "SELECT role FROM users WHERE id=? AND status='active'", args: [actorId] });
    const role = actor.rows[0]?.role;
    if (!isRole(role) || !can(role, "article:review")) throw new ReviewDenied();
    const result = await tx.execute({
      sql: `SELECT title,body,submitter_id,rubric_slug FROM articles WHERE id=? AND version=?
        AND status IN ('submitted','under_review','published')`,
      args: [id, version]
    });
    const article = result.rows[0];
    if (!article) throw new ReviewConflict();
    if (role !== "superuser" && article.submitter_id === actorId) throw new ReviewDenied();
    const slug = await validateRubric(tx, value, true);
    if (slug !== article.rubric_slug) {
      await tx.execute({ sql: "UPDATE articles SET rubric_slug=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?", args: [slug, id] });
      await tx.execute({
        sql: "INSERT INTO article_revisions(id,article_id,version,editor_id,title,body,rubric_slug) VALUES(?,?,?,?,?,?,?)",
        args: [randomUUID(), id, version + 1, actorId, article.title, article.body, slug]
      });
      await tx.execute({
        sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.rubric_changed','article',?,?)",
        args: [randomUUID(), actorId, id, `${article.rubric_slug ?? "Без рубрики"} → ${slug}`]
      });
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback().catch(() => {
    });
    throw error;
  }
}

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request, 1024);
  if (!params.id || typeof input?.version !== "number" || !Number.isSafeInteger(input.version))
    return jsonResult(400, { error: "Проверь версию карточки." });
  try {
    await changeArticleRubric(database(), account.id, params.id, input.version, input.rubricSlug);
    return jsonResult(200, { ok: true });
  } catch (error) {
    if (error instanceof ReviewDenied) return jsonResult(403, { error: error.message });
    if (error instanceof ReviewConflict) return jsonResult(409, { error: error.message });
    if (error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    return jsonResult(503, { error: "Не удалось изменить рубрику." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
