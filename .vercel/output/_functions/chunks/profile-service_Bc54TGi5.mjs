import { randomUUID } from 'node:crypto';
import { i as isRole, c as can } from './roles_azbgTM0X.mjs';

const STAMP_INKS = ["violet", "blue", "red", "black"];
const DEFAULT_STAMP_COLOR = "violet";
function isStampColor(value) {
  return typeof value === "string" && STAMP_INKS.includes(value);
}

class ProfileValidationError extends Error {
  field;
  constructor(message, field) {
    super(message);
    this.field = field;
    this.name = "ProfileValidationError";
  }
}
const forbidden = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/u;
const controls = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/gu;
function safeString(value, field, max, multiline = false) {
  if (typeof value !== "string" || forbidden.test(value)) throw new ProfileValidationError("Недопустимые символы.", field);
  let text = value.normalize("NFC").replace(controls, "");
  if (multiline) text = text.replace(/\r\n?/g, "\n").replace(/\n[\t ]*\n(?:[\t ]*\n)+/g, "\n\n").trim();
  else text = text.replace(/[\r\n\t]/g, " ").trim();
  if (text.length > max) throw new ProfileValidationError("Превышена допустимая длина.", field);
  return text;
}
function validateSlug(value) {
  if (typeof value !== "string" || !/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(value) || value.includes("--")) throw new ProfileValidationError("Адрес: 3–40 латинских букв, цифр и дефисов.", "slug");
  return value;
}
const cyr = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya"
};
function defaultProfileSlug(login) {
  let slug = [...login.normalize("NFKC").toLowerCase()].map((ch) => cyr[ch] ?? ch).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-+/g, "-");
  if (slug.length < 3) slug = "user-" + slug;
  return slug.slice(0, 40).replace(/-+$/, "");
}
function validateProfile(input) {
  if (!input || typeof input !== "object") throw new ProfileValidationError("Неверный формат профиля.", "profile");
  const x = input;
  if (!Number.isSafeInteger(x.version) || x.version < 0) throw new ProfileValidationError("Обнови страницу и попробуй снова.", "version");
  const links = x.links;
  if (!Array.isArray(links) || links.length > 3) throw new ProfileValidationError("Можно добавить до трёх ссылок.", "links");
  const checkedLinks = links.map((link) => {
    if (!link || typeof link !== "object") throw new ProfileValidationError("Неверная ссылка.", "links");
    const item = link;
    const label = safeString(item.label, "links", 30);
    const raw = safeString(item.url, "links", 300);
    if (!label || !raw) throw new ProfileValidationError("У каждой ссылки должны быть подпись и адрес.", "links");
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.href.length > 300) throw new Error("unsafe");
      return { label, url: url.href };
    } catch {
      throw new ProfileValidationError("Разрешены только HTTPS-ссылки.", "links");
    }
  });
  const avatar = x.avatar;
  if (!avatar || typeof avatar !== "object") throw new ProfileValidationError("Неверный штамп.", "avatar");
  const a = avatar;
  const initials = safeString(a.initials, "avatar", 2).toUpperCase();
  if (initials && !/^[\p{L}\p{N}]{1,2}$/u.test(initials)) throw new ProfileValidationError("Штамп: одна или две буквы.", "avatar");
  const emblems = ["none", "feather", "lamp", "key", "book", "owl", "hut"];
  if (!isStampColor(a.color) || !emblems.includes(a.emblem))
    throw new ProfileValidationError("Недопустимый цвет или знак штампа.", "avatar");
  if (typeof x.showEmail !== "boolean") throw new ProfileValidationError("Неверная настройка почты.", "showEmail");
  return {
    displayName: safeString(x.displayName, "displayName", 60),
    slug: validateSlug(x.slug),
    position: safeString(x.position, "position", 80),
    occupation: safeString(x.occupation, "occupation", 80),
    location: safeString(x.location, "location", 60),
    bio: safeString(x.bio, "bio", 1500, true),
    links: checkedLinks,
    avatar: { initials, color: a.color, emblem: a.emblem },
    showEmail: x.showEmail,
    version: x.version
  };
}

class ProfileConflict extends Error {
  constructor(message = "Профиль изменён в другом окне. Обнови страницу.") {
    super(message);
    this.name = "ProfileConflict";
  }
}
class ProfileDenied extends Error {
  constructor(message = "Недостаточно прав.") {
    super(message);
    this.name = "ProfileDenied";
  }
}
const avatarDefault = { initials: "", color: DEFAULT_STAMP_COLOR, emblem: "none" };
function decodeLinks(value) {
  try {
    const v = JSON.parse(String(value));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function decodeAvatar(value) {
  try {
    const v = JSON.parse(String(value));
    if (!v || typeof v !== "object" || Array.isArray(v)) return avatarDefault;
    const a = v;
    return {
      initials: typeof a.initials === "string" ? a.initials : avatarDefault.initials,
      color: isStampColor(a.color) ? a.color : DEFAULT_STAMP_COLOR,
      emblem: a.emblem ?? avatarDefault.emblem
    };
  } catch {
    return avatarDefault;
  }
}
async function slugTaken(db, slug, userId) {
  const res = await db.execute({
    sql: "SELECT 1 AS found FROM profiles WHERE slug = ? COLLATE NOCASE AND user_id != ? UNION ALL SELECT 1 FROM slug_redirects WHERE old_slug = ? COLLATE NOCASE LIMIT 1",
    args: [slug, userId, slug]
  });
  return res.rows.length !== 0;
}
async function suggestProfileSlug(db, login, userId) {
  const base = defaultProfileSlug(login);
  if (!await slugTaken(db, base, userId)) return base;
  for (let n = 2; n < 1e4; n++) {
    const suffix = "-" + n;
    const slug = base.slice(0, 40 - suffix.length).replace(/-+$/, "") + suffix;
    if (!await slugTaken(db, slug, userId)) return slug;
  }
  throw new ProfileConflict("Свободный адрес профиля не найден.");
}
async function getOwnProfile(db, userId) {
  const res = await db.execute({
    sql: "SELECT u.login,u.role,u.created_at AS joined_at,p.* FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=? AND u.status='active' LIMIT 1",
    args: [userId]
  });
  const row = res.rows[0];
  if (!row || !isRole(row.role)) return null;
  const version = row.user_id === null ? 0 : Number(row.version);
  return {
    login: String(row.login),
    role: row.role,
    joinedAt: String(row.joined_at),
    displayName: row.display_name === null ? "" : String(row.display_name),
    slug: row.slug === null ? await suggestProfileSlug(db, String(row.login), userId) : String(row.slug),
    position: row.position === null ? "" : String(row.position),
    occupation: row.occupation === null ? "" : String(row.occupation),
    location: row.location === null ? "" : String(row.location),
    bio: row.bio === null ? "" : String(row.bio),
    links: row.links_json === null ? [] : decodeLinks(row.links_json),
    avatar: row.avatar_json === null ? avatarDefault : decodeAvatar(row.avatar_json),
    showEmail: Number(row.show_email) === 1,
    version,
    slugChangedAt: row.slug_changed_at === null ? null : String(row.slug_changed_at),
    hiddenReason: row.hidden_reason === null ? null : String(row.hidden_reason),
    hidden: row.hidden_by_staff_at !== null,
    updatedAt: row.updated_at === null ? null : String(row.updated_at)
  };
}
async function saveProfile(db, actorId, untrusted, now = /* @__PURE__ */ new Date()) {
  const input = validateProfile(untrusted);
  const tx = await db.transaction("write");
  try {
    const user = await tx.execute({ sql: "SELECT login FROM users WHERE id=? AND status='active' LIMIT 1", args: [actorId] });
    if (!user.rows[0]) throw new ProfileDenied();
    const oldResult = await tx.execute({ sql: "SELECT slug,version,slug_changed_at FROM profiles WHERE user_id=? LIMIT 1", args: [actorId] });
    const old = oldResult.rows[0];
    if (input.version !== (old ? Number(old.version) : 0)) throw new ProfileConflict();
    if (await slugTaken(tx, input.slug, actorId)) throw new ProfileConflict("Адрес профиля уже занят.");
    const changed = !!old && String(old.slug) !== input.slug;
    if (changed && old.slug_changed_at && now.getTime() - new Date(String(old.slug_changed_at)).getTime() < 30 * 864e5)
      throw new ProfileConflict("Адрес профиля можно менять один раз в 30 дней.");
    const values = [
      input.displayName,
      input.slug,
      input.position,
      input.occupation,
      input.location,
      input.bio,
      JSON.stringify(input.links),
      JSON.stringify(input.avatar),
      input.showEmail ? 1 : 0
    ];
    const iso = now.toISOString();
    if (old) {
      const result2 = await tx.execute({
        sql: "UPDATE profiles SET display_name=?,slug=?,position=?,occupation=?,location=?,bio=?,links_json=?,avatar_json=?,show_email=?,slug_changed_at=CASE WHEN ?=1 THEN ? ELSE slug_changed_at END,version=version+1,updated_at=? WHERE user_id=? AND version=?",
        args: [...values, changed ? 1 : 0, iso, iso, actorId, input.version]
      });
      if (result2.rowsAffected !== 1) throw new ProfileConflict();
      if (changed) await tx.execute({
        sql: "INSERT INTO slug_redirects(old_slug,user_id) VALUES(?,?)",
        args: [String(old.slug), actorId]
      });
    } else {
      await tx.execute({
        sql: "INSERT INTO profiles(user_id,display_name,slug,position,occupation,location,bio,links_json,avatar_json,show_email,version) VALUES(?,?,?,?,?,?,?,?,?,?,1)",
        args: [actorId, ...values]
      });
    }
    await tx.execute({
      sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args: [randomUUID(), actorId, "profile.updated", "user", actorId, null]
    });
    if (changed) await tx.execute({
      sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args: [randomUUID(), actorId, "profile.slug_changed", "user", actorId, null]
    });
    await tx.commit();
  } catch (error) {
    await tx.rollback().catch(() => {
    });
    throw error;
  }
  const result = await getOwnProfile(db, actorId);
  if (!result) throw new ProfileConflict("Профиль временно недоступен.");
  return result;
}
function articleVisiblePredicate(alias = "a") {
  return alias + ".status='published' AND " + alias + ".rights_verified_at IS NOT NULL AND " + alias + ".rights_verified_by IS NOT NULL AND " + alias + ".published_at IS NOT NULL";
}
async function publicDossierForUser(db, userId) {
  const user = await db.execute({
    sql: "SELECT u.id,u.login,u.role,u.created_at,p.slug,p.display_name,p.position,p.occupation,p.location,p.bio,p.links_json,p.avatar_json,p.hidden_by_staff_at,p.show_email FROM users u JOIN authors au ON au.linked_user_id=u.id LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=? AND u.status='active' LIMIT 1",
    args: [userId]
  });
  const row = user.rows[0];
  if (!row || !isRole(row.role)) return null;
  const articles = await db.execute({
    sql: "SELECT a.id,a.title,(SELECT label FROM rubrics WHERE slug=a.rubric_slug) AS rubric_label,a.published_at,coalesce(a.source_published_at,a.published_at) AS dated FROM articles a JOIN authors au ON au.id=a.author_id WHERE au.linked_user_id=? AND " + articleVisiblePredicate("a") + " ORDER BY a.published_at DESC,a.id DESC LIMIT 100",
    args: [userId]
  });
  const hidden = row.hidden_by_staff_at !== null;
  const name = !hidden && row.display_name ? String(row.display_name) : String(row.login);
  const items = articles.rows.map((a) => ({ id: String(a.id), title: String(a.title), rubricLabel: String(a.rubric_label ?? "Без рубрики"), publishedAt: String(a.published_at) }));
  const years = [...new Set(articles.rows.map((a) => String(a.dated).slice(0, 4)))].sort();
  const dates = articles.rows.map((a) => String(a.dated)).sort();
  return {
    userId,
    slug: row.slug ? String(row.slug) : defaultProfileSlug(String(row.login)),
    name,
    role: row.role,
    joinedAt: String(row.created_at),
    hidden,
    showEmail: !hidden && Number(row.show_email) === 1,
    position: hidden ? "" : String(row.position ?? ""),
    occupation: hidden ? "" : String(row.occupation ?? ""),
    location: hidden ? "" : String(row.location ?? ""),
    bio: hidden ? "" : String(row.bio ?? ""),
    links: hidden ? [] : decodeLinks(row.links_json ?? "[]"),
    avatar: hidden ? avatarDefault : decodeAvatar(row.avatar_json ?? "{}"),
    count: hidden ? 0 : items.length,
    years: hidden ? [] : years,
    firstPublication: hidden ? null : dates[0] ?? null,
    articles: hidden ? [] : items
  };
}
async function getPublicDossier(db, slug) {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const matched = await db.execute({
    sql: "SELECT user_id,slug FROM profiles WHERE slug=? COLLATE NOCASE LIMIT 1",
    args: [slug]
  });
  if (matched.rows[0]) {
    const profile = await publicDossierForUser(db, String(matched.rows[0].user_id));
    return profile ? { profile, redirect: profile.slug === slug ? null : profile.slug } : null;
  }
  const previous = await db.execute({
    sql: "SELECT user_id FROM slug_redirects WHERE old_slug=? COLLATE NOCASE LIMIT 1",
    args: [slug]
  });
  if (previous.rows[0]) {
    const profile = await publicDossierForUser(db, String(previous.rows[0].user_id));
    return profile ? { profile, redirect: profile.slug } : null;
  }
  const fallback = await db.execute({
    sql: "SELECT DISTINCT u.id,u.login FROM users u JOIN authors a ON a.linked_user_id=u.id LEFT JOIN profiles p ON p.user_id=u.id WHERE u.status='active' AND p.user_id IS NULL LIMIT 200"
  });
  for (const row of fallback.rows) if (defaultProfileSlug(String(row.login)) === slug) {
    const profile = await publicDossierForUser(db, String(row.id));
    return profile ? { profile, redirect: null } : null;
  }
  return null;
}
async function authorForPublishedArticle(db, articleId) {
  const result = await db.execute({
    sql: "SELECT au.linked_user_id FROM articles a JOIN authors au ON au.id=a.author_id WHERE a.id=? AND " + articleVisiblePredicate("a") + " AND au.linked_user_id IS NOT NULL LIMIT 1",
    args: [articleId]
  });
  if (!result.rows[0]) return null;
  const profile = await publicDossierForUser(db, String(result.rows[0].linked_user_id));
  return profile && !profile.hidden ? profile : null;
}
function archiveAuthorSlug(name, id) {
  const suffix = id.replace(/[^a-z0-9]/gi, "").slice(-6).toLowerCase() || "archive";
  return "archive-" + defaultProfileSlug(name).slice(0, 26).replace(/-+$/, "") + "-" + suffix;
}
async function getArchiveOnlyDossier(db, slug) {
  if (!/^[a-z0-9-]{3,65}$/.test(slug) || !slug.startsWith("archive-")) return null;
  const authors = await db.execute({
    sql: "SELECT id,display_name FROM authors WHERE linked_user_id IS NULL LIMIT 200"
  });
  for (const row of authors.rows) {
    const id = String(row.id), name = String(row.display_name);
    if (archiveAuthorSlug(name, id) !== slug) continue;
    const articles = await db.execute({
      sql: "SELECT a.id,a.title,(SELECT label FROM rubrics WHERE slug=a.rubric_slug) AS rubric_label,a.published_at FROM articles a WHERE a.author_id=? AND " + articleVisiblePredicate("a") + " ORDER BY a.published_at DESC LIMIT 100",
      args: [id]
    });
    if (!articles.rows.length) return null;
    return { name, slug, articles: articles.rows.map((a) => ({
      id: String(a.id),
      title: String(a.title),
      rubricLabel: String(a.rubric_label ?? "Без рубрики"),
      publishedAt: String(a.published_at)
    })) };
  }
  return null;
}
async function listPublicAuthorCards(db) {
  const res = await db.execute({
    sql: "SELECT a.attributed_author_name AS archive_name,au.id AS archive_author_id,au.display_name AS archive_display_name,au.linked_user_id,u.login,u.status AS user_status,p.slug,p.display_name,p.position,p.avatar_json,p.hidden_by_staff_at,COUNT(*) AS n FROM articles a LEFT JOIN authors au ON au.id=a.author_id LEFT JOIN users u ON u.id=au.linked_user_id LEFT JOIN profiles p ON p.user_id=u.id WHERE " + articleVisiblePredicate("a") + " GROUP BY a.attributed_author_name,au.id,au.display_name,au.linked_user_id,u.login,p.slug,p.display_name,p.position,p.avatar_json,p.hidden_by_staff_at LIMIT 100"
  });
  return res.rows.map((row) => {
    const linked = !!row.linked_user_id && row.user_status === "active";
    const hidden = !!row.hidden_by_staff_at;
    const name = linked && !hidden ? row.display_name ? String(row.display_name) : String(row.login) : String(row.archive_name);
    const slug = linked ? row.slug ? String(row.slug) : defaultProfileSlug(String(row.login)) : row.archive_author_id ? archiveAuthorSlug(String(row.archive_display_name), String(row.archive_author_id)) : null;
    const avatar = linked && !hidden ? decodeAvatar(row.avatar_json ?? "{}") : avatarDefault;
    return {
      name,
      slug,
      position: linked && !hidden ? String(row.position ?? "") : "",
      initials: avatar.initials || name.split(/\s+/u).map((p) => p[0] ?? "").slice(0, 2).join("").toUpperCase(),
      color: avatar.color,
      emblem: avatar.emblem,
      count: Number(row.n),
      linked,
      hidden
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "ru"));
}
async function revealPublicEmail(db, slug) {
  const dossier = await getPublicDossier(db, slug);
  if (!dossier || dossier.redirect || dossier.profile.hidden) return null;
  const res = await db.execute({
    sql: "SELECT u.email FROM users u JOIN authors au ON au.linked_user_id=u.id JOIN profiles p ON p.user_id=u.id WHERE u.id=? AND u.status='active' AND p.show_email=1 LIMIT 1",
    args: [dossier.profile.userId]
  });
  return res.rows[0] ? String(res.rows[0].email) : null;
}
async function moderateProfile(db, actorId, targetId, action, reason) {
  if (typeof targetId !== "string" || targetId.length === 0 || targetId.length > 64 || typeof reason !== "string" || action === "hide" && (reason.trim().length < 5 || reason.length > 1e3) || reason.length > 1e3)
    throw new ProfileValidationError("Укажи причину (5–1000 символов).", "reason");
  const tx = await db.transaction("write");
  try {
    const a = await tx.execute({ sql: "SELECT role FROM users WHERE id=? AND status='active' LIMIT 1", args: [actorId] });
    const actor = a.rows[0]?.role;
    const t = await tx.execute({
      sql: "SELECT u.role,p.hidden_by_staff_at FROM users u JOIN profiles p ON p.user_id=u.id WHERE u.id=? LIMIT 1",
      args: [targetId]
    });
    if (!isRole(actor) || !can(actor, "article:review") || !t.rows[0] || t.rows[0].role === "superuser" && actor !== "superuser" || actorId === targetId)
      throw new ProfileDenied();
    const hidden = t.rows[0].hidden_by_staff_at !== null;
    if (hidden === (action === "hide")) throw new ProfileConflict("Состояние профиля уже изменилось.");
    if (action === "hide") await tx.execute({
      sql: "UPDATE profiles SET hidden_by_staff_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),hidden_by=?,hidden_reason=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=?",
      args: [actorId, reason.trim(), targetId]
    });
    else await tx.execute({
      sql: "UPDATE profiles SET hidden_by_staff_at=NULL,hidden_by=NULL,hidden_reason=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=?",
      args: [targetId]
    });
    await tx.execute({
      sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args: [randomUUID(), actorId, action === "hide" ? "profile.hidden" : "profile.restored", "user", targetId, reason.trim() || null]
    });
    await tx.commit();
  } catch (error) {
    await tx.rollback().catch(() => {
    });
    throw error;
  }
}

export { DEFAULT_STAMP_COLOR as D, ProfileValidationError as P, STAMP_INKS as S, ProfileDenied as a, ProfileConflict as b, authorForPublishedArticle as c, getPublicDossier as d, getArchiveOnlyDossier as e, getOwnProfile as g, isStampColor as i, listPublicAuthorCards as l, moderateProfile as m, publicDossierForUser as p, revealPublicEmail as r, saveProfile as s, validateProfile as v };
