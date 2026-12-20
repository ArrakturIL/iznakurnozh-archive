import { randomUUID } from 'node:crypto';
import { p as publicPredicate } from './public-articles_CqyE0w3I.mjs';

const FACEBOOK_AUTHORS_MIGRATION = "0014_facebook_authors";
const clock = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
class ClaimError extends Error {
  status;
  field;
  constructor(status, message, field = null) {
    super(message);
    this.name = "ClaimError";
    this.status = status;
    this.field = field;
  }
}
const HOST = /^(?:www\.|m\.|mobile\.|web\.|mbasic\.|touch\.|business\.)?(?:facebook\.com|fb\.com)$/i;
const RESERVED = /* @__PURE__ */ new Set([
  "groups",
  "pages",
  "events",
  "watch",
  "marketplace",
  "share",
  "sharer",
  "sharer.php",
  "story.php",
  "permalink.php",
  "photo.php",
  "photo",
  "photos",
  "video.php",
  "videos",
  "login",
  "login.php",
  "help",
  "policies",
  "privacy",
  "settings",
  "notifications",
  "messages",
  "friends",
  "gaming",
  "reel",
  "reels",
  "stories",
  "hashtag",
  "search",
  "home.php",
  "profile.php",
  "people",
  "public",
  "l.php",
  "plugins",
  "dialog",
  "media",
  "posts",
  "bookmarks",
  "saved",
  "feeds",
  "business",
  "ads"
]);
function canonicalFacebookProfile(value) {
  const raw = value.trim();
  if (!raw || raw.length > 300 || /\s/.test(raw)) return null;
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || !HOST.test(url.hostname)) return null;
  const parts = url.pathname.split("/").filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  const numeric = (id) => id && /^[0-9]{5,20}$/.test(id) ? "https://www.facebook.com/profile.php?id=" + id : null;
  const first = parts[0]?.toLowerCase();
  if (first === "profile.php") return parts.length === 1 ? numeric(url.searchParams.get("id")) : null;
  if (first === "people") return parts.length >= 3 ? numeric(parts[2]) : null;
  if (first === "groups") return parts[2]?.toLowerCase() === "user" ? numeric(parts[3]) : null;
  if (parts.length !== 1 || !first) return null;
  if (/^[0-9]+$/.test(first)) return numeric(first);
  if (RESERVED.has(first) || !/^[a-z0-9.]+$/.test(first)) return null;
  const name = first.replace(/\./g, "");
  return name.length >= 5 && name.length <= 50 ? "https://www.facebook.com/" + name : null;
}
async function facebookAuthorsReady(db) {
  try {
    return (await db.execute({ sql: "SELECT 1 AS ok FROM schema_migrations WHERE version=? LIMIT 1", args: [FACEBOOK_AUTHORS_MIGRATION] })).rows.length > 0;
  } catch {
    return false;
  }
}
async function archiveCardForProfile(db, facebookUrl, name) {
  const found = await db.execute({ sql: "SELECT id FROM authors WHERE facebook_url=? LIMIT 1", args: [facebookUrl] });
  if (found.rows[0]) return String(found.rows[0].id);
  const id = randomUUID();
  await db.execute({ sql: "INSERT INTO authors(id,display_name,source_reference,facebook_url) VALUES(?,?,?,?)", args: [id, name.slice(0, 150), facebookUrl, facebookUrl] });
  return id;
}
const fields = "a.id,a.title,a.attributed_author_name,a.published_at,a.source_published_at,a.source_url,(SELECT label FROM rubrics WHERE slug=a.rubric_slug) AS rubric_label";
const order = " ORDER BY coalesce(a.source_published_at,a.published_at) DESC,a.id DESC LIMIT 200";
const matching = "FROM facebook_links f JOIN authors au ON au.facebook_url=f.facebook_url AND au.linked_user_id IS NULL JOIN articles a ON a.author_id=au.id WHERE f.user_id=? AND " + publicPredicate;
function project(r) {
  return {
    id: String(r.id),
    title: String(r.title),
    signature: String(r.attributed_author_name),
    rubricLabel: String(r.rubric_label ?? "Без рубрики"),
    publishedAt: String(r.published_at),
    sourceDate: r.source_published_at == null ? null : String(r.source_published_at),
    sourceUrl: r.source_url == null ? null : String(r.source_url)
  };
}
async function getClaimsOverview(db, userId) {
  if (!await facebookAuthorsReady(db)) return { ready: false, facebookUrl: null, pending: [], mine: [], notMine: [] };
  const link = await db.execute({ sql: "SELECT facebook_url FROM facebook_links WHERE user_id=? LIMIT 1", args: [userId] });
  const answered = (decision) => " AND EXISTS(SELECT 1 FROM author_claims c WHERE c.article_id=a.id AND c.user_id=f.user_id AND c.decision=" + decision + ")";
  const pending = await db.execute({ sql: "SELECT " + fields + " " + matching + " AND NOT EXISTS(SELECT 1 FROM author_claims c WHERE c.article_id=a.id AND c.user_id=f.user_id)" + order, args: [userId] });
  const notMine = await db.execute({ sql: "SELECT " + fields + " " + matching + answered("'not_mine'") + order, args: [userId] });
  const mine = await db.execute({ sql: "SELECT " + fields + " FROM author_claims c JOIN articles a ON a.id=c.article_id JOIN authors au ON au.id=a.author_id WHERE c.user_id=? AND c.decision='mine' AND au.linked_user_id=c.user_id AND " + publicPredicate + order, args: [userId] });
  return {
    ready: true,
    facebookUrl: link.rows[0] ? String(link.rows[0].facebook_url) : null,
    pending: pending.rows.map(project),
    mine: mine.rows.map(project),
    notMine: notMine.rows.map(project)
  };
}
async function countPendingClaims(db, userId) {
  if (!await facebookAuthorsReady(db)) return 0;
  const r = await db.execute({ sql: "SELECT count(*) AS n " + matching + " AND NOT EXISTS(SELECT 1 FROM author_claims c WHERE c.article_id=a.id AND c.user_id=f.user_id)", args: [userId] });
  return Number(r.rows[0]?.n ?? 0);
}
async function audit(db, actorId, type, targetType, targetId, description) {
  await db.execute({
    sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
    args: [randomUUID(), actorId, type, targetType, targetId, description]
  });
}
async function activeLogin(db, userId) {
  const r = await db.execute({ sql: "SELECT login FROM users WHERE id=? AND status='active' LIMIT 1", args: [userId] });
  if (!r.rows[0]) throw new ClaimError(403, "Недостаточно прав.");
  return String(r.rows[0].login);
}
async function setFacebookLink(db, userId, value) {
  if (typeof value !== "string" || value.length > 300) throw new ClaimError(400, "Вставь ссылку на свой профиль в Facebook.", "facebook_url");
  const tx = await db.transaction("write");
  try {
    if (!await facebookAuthorsReady(tx)) throw new ClaimError(503, "Привязка постов из группы пока не включена.");
    await activeLogin(tx, userId);
    if (!value.trim()) {
      const r = await tx.execute({ sql: "DELETE FROM facebook_links WHERE user_id=?", args: [userId] });
      if (r.rowsAffected) await audit(tx, userId, "facebook_link.removed", "user", userId, null);
    } else {
      const url = canonicalFacebookProfile(value);
      if (!url) throw new ClaimError(400, "Это не ссылка на личный профиль. Нужна ссылка вида facebook.com/имя или facebook.com/profile.php?id=…", "facebook_url");
      const taken = await tx.execute({ sql: "SELECT 1 AS t FROM facebook_links WHERE facebook_url=? AND user_id<>? LIMIT 1", args: [url, userId] });
      if (taken.rows.length) throw new ClaimError(409, "Эту ссылку уже указал другой участник. Если это твой профиль, напиши редакции.", "facebook_url");
      const old = await tx.execute({ sql: "SELECT facebook_url FROM facebook_links WHERE user_id=? LIMIT 1", args: [userId] });
      if (old.rows[0]?.facebook_url !== url) {
        await tx.execute({ sql: "INSERT INTO facebook_links(user_id,facebook_url) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET facebook_url=excluded.facebook_url,updated_at=" + clock, args: [userId, url] });
        await audit(tx, userId, "facebook_link.updated", "user", userId, null);
      }
    }
    await tx.commit();
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
  return getClaimsOverview(db, userId);
}
async function ownCard(db, userId, login) {
  const r = await db.execute({ sql: "SELECT id FROM authors WHERE linked_user_id=? AND facebook_url IS NULL ORDER BY created_at,id LIMIT 1", args: [userId] });
  if (r.rows[0]) return String(r.rows[0].id);
  const id = randomUUID();
  await db.execute({ sql: "INSERT INTO authors(id,display_name,linked_user_id) VALUES(?,?,?)", args: [id, login, userId] });
  return id;
}
async function decideClaim(db, userId, articleId, decision) {
  if (typeof articleId !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(articleId)) throw new ClaimError(400, "Неверный материал.");
  if (decision !== "mine" && decision !== "not_mine") throw new ClaimError(400, "Неверный ответ.");
  const tx = await db.transaction("write");
  try {
    if (!await facebookAuthorsReady(tx)) throw new ClaimError(503, "Привязка постов из группы пока не включена.");
    const login = await activeLogin(tx, userId);
    const matched = (await tx.execute({ sql: "SELECT au.id AS card_id " + matching + " AND a.id=? LIMIT 1", args: [userId, articleId] })).rows[0];
    const upsert = (card, value) => tx.execute({ sql: "INSERT INTO author_claims(article_id,user_id,card_id,decision) VALUES(?,?,?,?) ON CONFLICT(article_id,user_id) DO UPDATE SET card_id=excluded.card_id,decision=excluded.decision,decided_at=" + clock, args: [articleId, userId, card, value] });
    if (matched) {
      const card = String(matched.card_id);
      if (decision === "mine") {
        const own = await ownCard(tx, userId, login);
        const moved = await tx.execute({ sql: "UPDATE articles SET author_id=?,updated_at=" + clock + " WHERE id=? AND author_id=?", args: [own, articleId, card] });
        if (moved.rowsAffected !== 1) throw new ClaimError(409, "Пост изменился. Обнови страницу.");
        await upsert(card, "mine");
        await audit(tx, userId, "author_claim.confirmed", "article", articleId, null);
      } else {
        await upsert(card, "not_mine");
        await audit(tx, userId, "author_claim.rejected", "article", articleId, "Участник указал ссылку на этот профиль Facebook, но ответил, что пост не его. Проверь, к тому ли автору он привязан.");
      }
    } else {
      const confirmed = (await tx.execute({ sql: "SELECT c.card_id,a.author_id FROM author_claims c JOIN articles a ON a.id=c.article_id JOIN authors au ON au.id=a.author_id WHERE c.article_id=? AND c.user_id=? AND c.decision='mine' AND au.linked_user_id=c.user_id LIMIT 1", args: [articleId, userId] })).rows[0];
      if (!confirmed || decision === "mine") throw new ClaimError(409, "Этот пост уже не ждёт ответа. Обнови страницу.");
      const back = await tx.execute({ sql: "UPDATE articles SET author_id=?,updated_at=" + clock + " WHERE id=? AND author_id=?", args: [String(confirmed.card_id), articleId, String(confirmed.author_id)] });
      if (back.rowsAffected !== 1) throw new ClaimError(409, "Пост изменился. Обнови страницу.");
      await upsert(String(confirmed.card_id), "not_mine");
      await audit(tx, userId, "author_claim.released", "article", articleId, "Участник снял своё «Моё»: пост вернулся к архивному автору.");
    }
    await tx.commit();
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
  return getClaimsOverview(db, userId);
}

export { ClaimError as C, archiveCardForProfile as a, countPendingClaims as b, canonicalFacebookProfile as c, decideClaim as d, facebookAuthorsReady as f, getClaimsOverview as g, setFacebookLink as s };
