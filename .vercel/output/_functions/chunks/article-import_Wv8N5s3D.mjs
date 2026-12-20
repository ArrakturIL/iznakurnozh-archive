import { randomUUID } from 'node:crypto';
import { i as isRole, c as can } from './roles_azbgTM0X.mjs';
import { M as MediaError, h as uploadMedia, I as IMPORTED_ARTICLE, v as validateRubric, p as validateMediaReferences, A as ArticleValidationError, q as validateDraft } from './article-service_wSq4JvYO.mjs';
import { f as facebookAuthorsReady, a as archiveCardForProfile, c as canonicalFacebookProfile } from './facebook-authors_Dkxba069.mjs';
import { r as referencedMedia, t as tokenId, m as mediaToken, M as MEDIA_MAX_ACTIVE } from './media_Bn9DihUT.mjs';

const IMAGE_NAME = /^([A-Za-z0-9]+)_([0-9]{1,3})\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;
function postIdFromUrl(url) {
  if (!url) return null;
  return /\/(?:posts|permalink)\/([A-Za-z0-9]+)/.exec(url)?.[1] ?? /[?&](?:story_fbid|fbid)=([A-Za-z0-9]+)/.exec(url)?.[1] ?? null;
}
function imageKey(name) {
  const base = name.split(/[\\/]/).pop() ?? "";
  const m = IMAGE_NAME.exec(base);
  return m ? { postId: m[1], order: Number(m[2]) } : null;
}

const IMPORT_MAX_BYTES = 2e6;
const IMPORT_MAX_ITEMS = 200;
const IMPORT_TITLE_FROM_BODY_MAX = 120;
const IMPORT_NOTE_MAX = 500;
const KNOWN_FIELDS = /* @__PURE__ */ new Set(["n", "title", "title_generated", "author", "author_url", "body", "source_url", "source_published_at", "rubric_slug", "media", "complete", "note", "images"]);
const RIGHTS = /* @__PURE__ */ new Set(["own", "permission", "review"]);
const MEDIA_LINE = /^\[\[рис[.:]/u;
const IMPORT_IMAGES_MAX_NAMES = 500;
const IMAGE_CAPTION_MAX = 300;
class ImportError extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.name = "ImportError";
    this.status = status;
  }
}
function parseImportText(text) {
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const items = [];
  const ignored = [];
  let line = 1, i = 0, loose = "", looseLine = 1;
  const flushLoose = () => {
    for (const [offset, part] of loose.split("\n").entries()) {
      const t = part.trim().replace(/^[\[\],]+|[\[\],]+$/g, "").trim();
      if (t && !/^```/.test(t)) ignored.push({ line: looseLine + offset, text: t.slice(0, 160) });
    }
    loose = "";
  };
  while (i < source.length) {
    const ch = source[i];
    if (ch !== "{") {
      if (!loose) looseLine = line;
      loose += ch;
      if (ch === "\n") line++;
      i++;
      continue;
    }
    flushLoose();
    const start = line;
    let depth = 0, inString = false, escaped = false, out = "", closed = false;
    for (; i < source.length; i++) {
      const c = source[i];
      if (c === "\n") line++;
      if (inString) {
        if (escaped) {
          escaped = false;
          out += c;
          continue;
        }
        if (c === "\\") {
          escaped = true;
          out += c;
          continue;
        }
        if (c === '"') {
          inString = false;
          out += c;
          continue;
        }
        if (c === "\n") {
          out += "\\n";
          continue;
        }
        if (c === "	") {
          out += "\\t";
          continue;
        }
        if (c < " ") continue;
        out += c;
        continue;
      }
      out += c;
      if (c === '"') inString = true;
      else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          closed = true;
          i++;
          break;
        }
      }
    }
    if (!closed) {
      items.push({ line: start, error: "Запись оборвана: объект не закрыт. Похоже, ответ обрезался — попроси повторить эту порцию." });
      break;
    }
    try {
      items.push({ line: start, value: JSON.parse(out) });
    } catch {
      items.push({ line: start, error: "Запись не читается как JSON. Проверь кавычки и запятые." });
    }
  }
  flushLoose();
  return { items, ignored };
}
const FACEBOOK_HOST = /^(?:www\.|m\.|web\.|mbasic\.|touch\.)?facebook\.com$/i;
function canonicalSourceUrl(value) {
  const url = new URL(value);
  url.hash = "";
  if (FACEBOOK_HOST.test(url.hostname)) {
    url.hostname = "www.facebook.com";
    const keep = new URLSearchParams();
    for (const key of ["story_fbid", "id", "fbid"]) if (url.searchParams.has(key)) keep.set(key, url.searchParams.get(key));
    url.search = keep.toString();
    url.pathname = url.pathname.replace(/\/groups\/([^/]+)\/permalink\//i, "/groups/$1/posts/").replace(/\/+$/, "") || "/";
  }
  return url.toString();
}
function sameUrlKey(value) {
  if (typeof value !== "string" || !value) return null;
  try {
    return canonicalSourceUrl(value);
  } catch {
    return null;
  }
}
const GIVEN = /* @__PURE__ */ new WeakMap();
function str(v) {
  return typeof v === "string" ? v.normalize("NFC") : null;
}
function cleanBody(v) {
  return v.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim();
}
const HASHTAG_LINE = /^(?:#[\p{L}\p{N}_]+[.,;:!]*\s*)+$/u;
function stripHashtagLines(body) {
  const tags = [];
  const kept = body.split("\n").filter((line) => {
    const t = line.trim();
    if (t && HASHTAG_LINE.test(t)) {
      tags.push(...t.match(/#[\p{L}\p{N}_]+/gu) ?? []);
      return false;
    }
    return true;
  });
  return { body: kept.join("\n").replace(/\n{3,}/g, "\n\n").trim(), tags };
}
function rubricFromTags(tags, rubrics) {
  for (const tag of tags) {
    const word = tag.slice(1).toLowerCase().replace(/^изнакурнож_/u, "");
    for (const [slug, label] of rubrics) if (label.toLowerCase() === word) return slug;
  }
  return null;
}
function titleFromBody(body) {
  const first = body.split("\n").map((s) => s.trim()).find(Boolean) ?? "";
  const sentence = (/^(.+?[.!?…])(?:\s|$)/u.exec(first)?.[1] ?? first).replace(/[.:;,]+$/u, "").trim();
  if (sentence.length <= IMPORT_TITLE_FROM_BODY_MAX) return sentence;
  const cut = sentence.slice(0, IMPORT_TITLE_FROM_BODY_MAX - 1);
  return (cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut).replace(/[\s,;:—-]+$/u, "") + "…";
}
function parseDate(v, warnings) {
  if (v === void 0 || v === null || v === "") return null;
  if (typeof v !== "string") {
    warnings.push("Дата не строка — не сохранена.");
    return null;
  }
  const t = v.trim();
  const ru = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  const iso = ru ? `${ru[3]}-${ru[2].padStart(2, "0")}-${ru[1].padStart(2, "0")}` : t;
  const d = /* @__PURE__ */ new Date(iso + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) {
    warnings.push(`Дата «${t.slice(0, 40)}» не распознана — не сохранена.`);
    return null;
  }
  if (iso < "2004-01-01" || d.getTime() > Date.now() + 864e5) {
    warnings.push(`Дата ${iso} невозможна для поста — не сохранена.`);
    return null;
  }
  return iso;
}
function checkRecord(value, line, rubrics) {
  const errors = [], warnings = [];
  const row = { line, n: null, title: "", titleGenerated: false, author: "", authorUrl: null, body: "", sourceUrl: null, publishedAt: null, rubricSlug: null, rubricLabel: null, media: null, complete: null, note: null, images: [], errors, warnings, duplicate: null, changes: [], action: "error" };
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    errors.push("Запись должна быть объектом { … }.");
    return row;
  }
  const r = value;
  let tags = [];
  const unknown = Object.keys(r).filter((k) => !KNOWN_FIELDS.has(k));
  if (unknown.length) warnings.push("Неизвестные поля пропущены: " + unknown.slice(0, 6).join(", ") + ".");
  if (typeof r.n === "number" && Number.isSafeInteger(r.n)) row.n = r.n;
  const body = str(r.body);
  if (body === null || !cleanBody(body)) {
    errors.push(unknown.some((k) => /text|content|текст/i.test(k)) ? "Нет поля body (текст лежит в другом поле — исправь название)." : "Нет текста (поле body).");
  } else {
    const stripped = stripHashtagLines(cleanBody(body));
    row.body = stripped.body;
    tags = stripped.tags;
    if (!row.body) errors.push("Кроме хэштегов, текста нет.");
    else if (tags.length) warnings.push("Сняты хэштеги: " + [...new Set(tags)].slice(0, 8).join(" ") + ".");
  }
  const author = str(r.author)?.trim() ?? "";
  if (!author) errors.push("Не указан автор (поле author).");
  else row.author = author;
  if (r.author_url === void 0 || r.author_url === null || r.author_url === "") warnings.push("Нет ссылки на профиль автора (author_url): пост не привяжется к участнику сайта.");
  else {
    row.authorUrl = typeof r.author_url === "string" ? canonicalFacebookProfile(r.author_url) : null;
    if (!row.authorUrl) warnings.push("Ссылка на профиль автора не распознана (нужен личный профиль Facebook) — не сохранена.");
  }
  const title = str(r.title)?.replace(/\s+/g, " ").trim() ?? "";
  row.titleGenerated = r.title_generated === true;
  GIVEN.set(row, { title: !!title, rubric: false });
  if (title) row.title = title;
  else if (row.body) {
    row.title = titleFromBody(row.body);
    row.titleGenerated = true;
  }
  if (row.titleGenerated) warnings.push("Заголовок взят из первой фразы — придумай настоящий.");
  if (r.source_url === void 0 || r.source_url === null || r.source_url === "") {
    warnings.push("Нет ссылки на оригинал: сверить и поймать повтор будет нечем.");
  } else {
    const raw = str(r.source_url)?.trim() ?? "";
    try {
      const u = new URL(raw);
      if (u.protocol !== "https:" || u.username || u.password) throw new Error("scheme");
      row.sourceUrl = canonicalSourceUrl(raw);
      if (!FACEBOOK_HOST.test(u.hostname)) warnings.push("Ссылка ведёт не на Facebook.");
      else if (/^\/share\//.test(u.pathname)) warnings.push("Короткая ссылка share: повтор по ней ловится ненадёжно, лучше прямая ссылка на пост.");
      else if (!/\/groups\/[^/]+\/(posts|permalink)\/|story_fbid=/.test(u.pathname + u.search)) warnings.push("Ссылка не похожа на пост в группе.");
    } catch {
      errors.push("Ссылка на оригинал должна быть полной https-ссылкой.");
    }
  }
  row.publishedAt = parseDate(r.source_published_at, warnings);
  if (!row.publishedAt && (r.source_published_at == null || r.source_published_at === "")) warnings.push("Нет даты публикации.");
  const rubric = str(r.rubric_slug)?.trim() ?? "";
  const byLabel = rubric ? [...rubrics].find(([, label]) => label.toLowerCase() === rubric.toLowerCase())?.[0] : void 0;
  if (rubric && (rubrics.has(rubric.toLowerCase()) || byLabel)) {
    row.rubricSlug = rubrics.has(rubric.toLowerCase()) ? rubric.toLowerCase() : byLabel;
    row.rubricLabel = rubrics.get(row.rubricSlug);
    GIVEN.get(row).rubric = true;
  } else if (rubric) warnings.push(`Рубрики «${rubric.slice(0, 40)}» нет — выберешь при отправке.`);
  if (!row.rubricSlug) {
    const guess = rubricFromTags(tags, rubrics);
    if (guess) {
      row.rubricSlug = guess;
      row.rubricLabel = rubrics.get(guess);
      warnings.push(`Рубрика «${row.rubricLabel}» — по хэштегу, проверь.`);
    }
  }
  const media = str(r.media)?.trim() ?? "";
  if (media && !/^(нет|no|none|-)$/i.test(media)) row.media = media.slice(0, 200);
  if (r.images !== void 0 && r.images !== null) {
    if (!Array.isArray(r.images)) warnings.push("Поле images должно быть списком — фото не учтены.");
    else {
      const postId = postIdFromUrl(row.sourceUrl);
      for (const [i, img] of r.images.entries()) {
        const o = img && typeof img === "object" ? img : {};
        const file = str(o.file)?.trim() || null, caption = str(o.caption)?.replace(/\s+/g, " ").trim().slice(0, IMAGE_CAPTION_MAX) || null;
        if (!file) {
          warnings.push(`Фото ${i + 1} не скачалось — добавь его вручную по оригиналу.`);
          row.images.push({ file: null, caption });
          continue;
        }
        const key = imageKey(file);
        if (!key) warnings.push(`Имя файла «${file.slice(0, 60)}» не по образцу <номер поста>_<порядок>.jpg — такой файл не привяжется.`);
        else if (postId && key.postId !== postId) warnings.push(`Файл ${file.slice(0, 60)} назван по другому посту (${key.postId}) — привяжется к нему, а не к этому.`);
        row.images.push({ file, caption });
      }
      if (row.images.filter((x) => x.file).length > MEDIA_MAX_ACTIVE) warnings.push(`Фото больше ${MEDIA_MAX_ACTIVE} — в материал поместятся только первые ${MEDIA_MAX_ACTIVE}.`);
    }
  }
  const expected = row.images.filter((x) => x.file).length;
  if (expected) warnings.push(`Фото: ${expected}. Приложи ZIP с ними — они встанут в конец текста${row.images.some((x) => x.caption) ? " с подписями" : ""}.`);
  else if (row.media) warnings.push("В оригинале есть вложения (" + row.media + "). Приложи их ZIP-архивом или добавь вручную.");
  if (expected && !postIdFromUrl(row.sourceUrl)) warnings.push("По ссылке не определить номер поста — фото к этому черновику не привяжутся автоматически.");
  if (r.complete === false) {
    row.complete = false;
    warnings.push("Текст неполный или обрезан — допиши по оригиналу.");
  } else if (r.complete === true) row.complete = true;
  const note = str(r.note)?.trim() ?? "";
  if (note) {
    row.note = note.slice(0, IMPORT_NOTE_MAX);
    warnings.push("Пометка: " + row.note);
  }
  if (row.body && row.title) {
    const norm = (v) => v.toLowerCase().replace(/[\s.!?…:;,«»"]+/gu, " ").trim();
    const first = row.body.split("\n").map((l) => l.trim()).find((l) => l && !/^#\S+$/u.test(l)) ?? "";
    if (first && norm(first) === norm(row.title)) warnings.push("Заголовок повторяется первой строкой текста — убери её в черновике.");
  }
  if (row.body && row.body.split("\n").some((l) => MEDIA_LINE.test(l.trim()))) warnings.push("В тексте есть строка вида [[рис…]] — сайт примет её за иллюстрацию; поправь в черновике.");
  if (!errors.length) {
    try {
      validateDraft({ title: row.title, author: row.author, body: row.body, sourceUrl: row.sourceUrl, publishedAt: row.publishedAt, rightsStatus: "review" });
    } catch (e) {
      errors.push(e instanceof ArticleValidationError && e.message !== "Проверь поля публикации." ? e.message : row.title.length > 250 ? "Заголовок длиннее 250 знаков." : row.author.length > 150 ? "Имя автора длиннее 150 знаков." : row.body.length > 2e5 ? "Текст длиннее 200 000 знаков." : "Поля не прошли проверку.");
    }
  }
  row.action = errors.length ? "error" : "create";
  return row;
}
async function requireImporter(db, actorId) {
  const r = await db.execute({ sql: "SELECT role FROM users WHERE id=? AND status='active'", args: [actorId] });
  const role = r.rows[0]?.role;
  if (!isRole(role) || !can(role, "article:import")) throw new ImportError(403, "Недостаточно прав.");
}
const OPEN_EDIT = "('draft','submitted','under_review','changes_requested')";
async function existingPost(db, id) {
  const a = (await db.execute({ sql: `SELECT id,title,status,body,attributed_author_name,source_published_at,rubric_slug,version,
    ${IMPORTED_ARTICLE} AS imported,
    (EXISTS(SELECT 1 FROM article_revisions r WHERE r.article_id=articles.id AND r.editor_id<>articles.submitter_id)
     OR EXISTS(SELECT 1 FROM article_edits e WHERE e.article_id=articles.id AND e.status IN ${OPEN_EDIT})) AS edited
    FROM articles WHERE id=?`, args: [id] })).rows[0];
  return a ? {
    id: String(a.id),
    title: String(a.title),
    status: String(a.status),
    body: String(a.body),
    author: String(a.attributed_author_name),
    publishedAt: a.source_published_at == null ? null : String(a.source_published_at),
    rubricSlug: a.rubric_slug == null ? null : String(a.rubric_slug),
    version: Number(a.version),
    imported: Number(a.imported) === 1,
    editedOnSite: Number(a.edited) === 1
  } : null;
}
const clip = (v) => v.length > 80 ? v.slice(0, 79) + "…" : v;
function bodyKeepingPhotos(old, next) {
  const lines = old.split("\n"), marks = lines.filter((l) => tokenId(l.trim()));
  const text = lines.filter((l) => !tokenId(l.trim())).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { text, body: marks.length && !referencedMedia(next).length ? next + "\n\n" + marks.map((l) => l.trim()).join("\n") : next };
}
function plannedChanges(row, a) {
  const given = GIVEN.get(row) ?? { title: false, rubric: false };
  const changes = [];
  const title = given.title && row.title !== a.title ? row.title : a.title;
  if (title !== a.title) changes.push(`заголовок: «${clip(a.title)}» → «${clip(title)}»`);
  const kept = bodyKeepingPhotos(a.body, row.body);
  const body = kept.text === row.body ? a.body : kept.body;
  if (body !== a.body) changes.push(`текст: было ${a.body.length.toLocaleString("ru-RU")} знаков, станет ${body.length.toLocaleString("ru-RU")}`);
  if (row.author !== a.author) changes.push(`автор: «${clip(a.author)}» → «${clip(row.author)}»`);
  const publishedAt = row.publishedAt ?? a.publishedAt;
  if (publishedAt !== a.publishedAt) changes.push(`дата: ${a.publishedAt ?? "не было"} → ${publishedAt}`);
  const rubricSlug = given.rubric && row.rubricSlug ? row.rubricSlug : a.rubricSlug;
  if (rubricSlug !== a.rubricSlug) changes.push(`рубрика: ${a.rubricSlug ?? "без рубрики"} → ${row.rubricLabel ?? rubricSlug}`);
  return { changes, set: { title, body, author: row.author, publishedAt, rubricSlug } };
}
async function markDuplicates(db, rows) {
  const existing = await db.execute("SELECT id,title,status,source_url FROM articles WHERE source_url IS NOT NULL");
  const byUrl = /* @__PURE__ */ new Map();
  for (const a of existing.rows) {
    const k = sameUrlKey(a.source_url);
    if (k && !byUrl.has(k)) byUrl.set(k, { id: String(a.id), title: String(a.title), status: String(a.status) });
  }
  const removals = await db.execute("SELECT source_url FROM removal_requests WHERE source_url IS NOT NULL AND status IN ('pending','reviewing','fulfilled')");
  const removed = new Set(removals.rows.map((x) => sameUrlKey(x.source_url)).filter((x) => !!x));
  const seenUrl = /* @__PURE__ */ new Map(), seenBody = /* @__PURE__ */ new Map();
  for (const row of rows) {
    if (row.action !== "create") continue;
    const bodyKey = row.body.replace(/\s+/g, " ").toLowerCase();
    if (row.sourceUrl && removed.has(row.sourceUrl)) {
      row.duplicate = { id: null, title: "", status: "removal", reason: "По этой ссылке есть заявление об изъятии — импорт запрещён." };
    } else if (row.sourceUrl && seenUrl.has(row.sourceUrl)) {
      row.duplicate = { id: null, title: "", status: "batch", reason: `Повтор записи со строки ${seenUrl.get(row.sourceUrl)}.` };
    } else if (row.sourceUrl && byUrl.has(row.sourceUrl)) {
      const a = byUrl.get(row.sourceUrl);
      if (a.status === "removed") row.duplicate = { ...a, reason: "Материал по этой ссылке удалён по заявлению — повторно не импортируется." };
      else {
        const post = await existingPost(db, a.id);
        if (!post?.imported) row.duplicate = { ...a, reason: "Этот пост уже есть в архиве." };
        else if (post.status === "hidden") row.duplicate = { ...a, reason: "Этот пост скрыт — импорт его не меняет." };
        else if (post.editedOnSite) row.duplicate = { ...a, reason: "Этот пост правили на сайте — импорт не перезапишет правки, исправь вручную." };
        else {
          const plan = plannedChanges(row, post);
          if (plan.changes.length) {
            row.changes = plan.changes;
            row.action = "update";
            row.duplicate = { ...a, reason: "Этот пост уже есть — он обновится." };
          } else row.duplicate = { ...a, reason: "Этот пост уже есть в архиве, без изменений." };
        }
      }
    } else if (seenBody.has(bodyKey)) {
      row.duplicate = { id: null, title: "", status: "batch", reason: `Тот же текст, что в записи со строки ${seenBody.get(bodyKey)}.` };
    } else {
      const same = await db.execute({ sql: "SELECT id,title,status FROM articles WHERE body=? LIMIT 1", args: [row.body] });
      const a = same.rows[0];
      if (a) row.duplicate = { id: String(a.id), title: String(a.title), status: String(a.status), reason: String(a.status) === "removed" ? "Такой текст удалён по заявлению — повторно не импортируется." : "Такой текст уже есть в архиве." };
    }
    if (row.duplicate && row.action === "create") row.action = "skip";
    if (row.action !== "skip") {
      if (row.sourceUrl) seenUrl.set(row.sourceUrl, row.line);
      seenBody.set(bodyKey, row.line);
    }
  }
}
async function previewImport(db, actorId, text) {
  await requireImporter(db, actorId);
  if (typeof text !== "string" || !text.trim()) throw new ImportError(400, "Вставь текст с записями.");
  if (new TextEncoder().encode(text).byteLength > IMPORT_MAX_BYTES) throw new ImportError(413, "Слишком большой объём. Раздели на части до 2 МБ.");
  const parsed = parseImportText(text);
  if (!parsed.items.length) throw new ImportError(400, "Не нашёл ни одной записи { … }. Нужен формат JSON Lines.");
  if (parsed.items.length > IMPORT_MAX_ITEMS) throw new ImportError(413, `За раз можно не больше ${IMPORT_MAX_ITEMS} записей, а здесь ${parsed.items.length}.`);
  const rubrics = new Map((await db.execute("SELECT slug,label FROM rubrics")).rows.map((r) => [String(r.slug), String(r.label)]));
  const rows = parsed.items.map((item) => {
    if (item.error) {
      const row = checkRecord(null, item.line, rubrics);
      row.errors.splice(0, row.errors.length, item.error);
      return row;
    }
    return checkRecord(item.value, item.line, rubrics);
  });
  await markDuplicates(db, rows);
  if (rows.some((r) => r.authorUrl) && !await facebookAuthorsReady(db)) {
    for (const r of rows) if (r.authorUrl) {
      r.authorUrl = null;
      r.warnings.push("Привязка к профилю автора включится после миграции 0014 — пока ссылка на профиль не сохранится.");
    }
  }
  const counts = { create: 0, update: 0, skip: 0, error: 0 };
  for (const r of rows) counts[r.action]++;
  return { rows, ignored: parsed.ignored, counts };
}
function importDescription(row) {
  const parts = ["Импорт из выгрузки, сверить с оригиналом."];
  if (row.titleGenerated) parts.push("Заголовок взят из первой фразы.");
  if (row.complete === false) parts.push("Текст неполный.");
  if (row.media) parts.push("Вложения в оригинале: " + row.media + ".");
  if (row.images.length) parts.push(`Фото по выгрузке: ${row.images.length}, не скачано: ${row.images.filter((x) => !x.file).length}.`);
  if (!row.sourceUrl) parts.push("Нет ссылки на оригинал.");
  if (row.note) parts.push("Пометка: " + row.note);
  return parts.join(" ").slice(0, 1e3);
}
async function commitImport(db, actorId, input) {
  const rights = typeof input.rightsStatus === "string" && RIGHTS.has(input.rightsStatus) ? input.rightsStatus : null;
  if (!rights && input.expectedCreate !== 0) throw new ImportError(400, "Выбери основание для публикации.");
  const tx = await db.transaction("write");
  try {
    const preview = await previewImport(tx, actorId, input.text);
    if (preview.counts.create !== input.expectedCreate || preview.counts.update !== (input.expectedUpdate ?? 0)) throw new ImportError(409, "Состав изменился с момента проверки. Проверь записи ещё раз.");
    if (!preview.counts.create && !preview.counts.update) throw new ImportError(400, "Нечего импортировать: все записи с ошибками или уже есть без изменений.");
    const created = [], updated = [];
    for (const row of preview.rows) {
      if (row.action !== "update" || !row.duplicate?.id) continue;
      const post = await existingPost(tx, row.duplicate.id);
      if (!post) throw new ImportError(409, "Состав изменился с момента проверки. Проверь записи ещё раз.");
      const { set } = plannedChanges(row, post);
      const r = await tx.execute({
        sql: `UPDATE articles SET title=?,body=?,attributed_author_name=?,source_published_at=?,rubric_slug=?,version=version+1,
        edited_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=?`,
        args: [set.title, set.body, set.author, set.publishedAt, set.rubricSlug, post.id, post.version]
      });
      if (r.rowsAffected !== 1) throw new ImportError(409, "Пост изменился во время импорта. Проверь записи ещё раз.");
      await tx.execute({ sql: "INSERT INTO article_revisions(id,article_id,version,editor_id,title,body,rubric_slug) VALUES(?,?,?,?,?,?,?)", args: [randomUUID(), post.id, post.version + 1, actorId, set.title, set.body, set.rubricSlug] });
      await tx.execute({
        sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.import_updated','article',?,?)",
        args: [randomUUID(), actorId, post.id, ("По исправленной выгрузке: " + row.changes.join("; ") + ".").slice(0, 1e3)]
      });
      updated.push({ id: post.id, title: set.title });
    }
    for (const row of preview.rows) {
      if (row.action !== "create") continue;
      if (!rights) throw new ImportError(400, "Выбери основание для публикации.");
      const id = randomUUID();
      const authorId = row.authorUrl ? await archiveCardForProfile(tx, row.authorUrl, row.author) : null;
      await tx.execute({ sql: `INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,source_url,source_published_at,rights_status,rubric_slug)
        VALUES(?,?,?,?,?,?,?,?,?,?)`, args: [id, actorId, authorId, row.title, row.author, row.body, row.sourceUrl, row.publishedAt, rights, row.rubricSlug] });
      await tx.execute({
        sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.imported','article',?,?)",
        args: [randomUUID(), actorId, id, importDescription(row)]
      });
      created.push({ id, title: row.title, postId: postIdFromUrl(row.sourceUrl) });
    }
    await tx.execute({
      sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'import.batch','import',?,?)",
      args: [randomUUID(), actorId, randomUUID(), `Создано черновиков: ${created.length}, обновлено: ${updated.length}, пропущено: ${preview.counts.skip}, с ошибками: ${preview.counts.error}.`]
    });
    await tx.commit();
    return { created, updated, preview };
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
async function planImportImages(db, actorId, names) {
  await requireImporter(db, actorId);
  if (!Array.isArray(names) || !names.length) throw new ImportError(400, "Не выбраны файлы.");
  if (names.length > IMPORT_IMAGES_MAX_NAMES) throw new ImportError(413, `За раз не больше ${IMPORT_IMAGES_MAX_NAMES} файлов.`);
  const mine = await db.execute({ sql: "SELECT id,title,status,source_url FROM articles WHERE submitter_id=? AND source_url IS NOT NULL", args: [actorId] });
  const byPost = /* @__PURE__ */ new Map();
  for (const a of mine.rows) {
    const id = postIdFromUrl(sameUrlKey(a.source_url));
    if (!id) continue;
    const list = byPost.get(id) ?? [];
    list.push({ id: String(a.id), title: String(a.title), status: String(a.status) });
    byPost.set(id, list);
  }
  const seen = /* @__PURE__ */ new Set();
  return names.map((raw) => {
    const name = typeof raw === "string" ? raw.slice(0, 200) : "";
    const key = imageKey(name);
    const file = { name, articleId: null, title: null, postId: key?.postId ?? null, order: key?.order ?? 0, problem: null };
    if (!key) {
      file.problem = "Имя не по образцу <номер поста>_<порядок>.jpg.";
      return file;
    }
    const stem = (key.postId + "_" + key.order).toLowerCase();
    if (seen.has(stem)) {
      file.problem = "Второй файл с тем же номером поста и порядком — пропущен.";
      return file;
    }
    seen.add(stem);
    const list = byPost.get(key.postId) ?? [];
    const editable = list.filter((a) => ["draft", "changes_requested"].includes(a.status));
    if (!list.length) file.problem = "Нет твоего материала с таким номером поста в ссылке.";
    else if (editable.length > 1) file.problem = "Номер поста есть в нескольких черновиках — добавь вручную.";
    else if (!editable.length) {
      file.problem = "Материал уже отправлен или опубликован — фото добавляй через правку.";
      file.title = list[0].title;
    } else {
      file.articleId = editable[0].id;
      file.title = editable[0].title;
    }
    return file;
  }).sort((a, b) => Number(!a.postId) - Number(!b.postId) || (a.postId ?? "").localeCompare(b.postId ?? "") || a.order - b.order || a.name.localeCompare(b.name));
}
async function attachImportImage(db, actorId, articleId, bytes, caption) {
  await requireImporter(db, actorId);
  const text = typeof caption === "string" ? caption.normalize("NFC").replace(/\s+/g, " ").trim() : "";
  if (text.length > IMAGE_CAPTION_MAX || text.includes("\0")) throw new MediaError(400, "Подпись: не более 300 символов.");
  const { item, duplicate } = await uploadMedia(db, actorId, articleId, bytes);
  const tx = await db.transaction("write");
  try {
    if (text && !item.caption) await tx.execute({ sql: "UPDATE media_files SET caption=? WHERE id=? AND article_id=?", args: [text, item.id, articleId] });
    const a = (await tx.execute({ sql: "SELECT body,version,title,rubric_slug FROM articles WHERE id=? AND submitter_id=? AND status IN ('draft','changes_requested')", args: [articleId, actorId] })).rows[0];
    if (!a) throw new MediaError(409, "Материал сейчас нельзя редактировать.");
    const body = String(a.body), refs = referencedMedia(body);
    let markAdded = false;
    if (!refs.includes("#" + item.seq) && !refs.includes(item.id)) {
      const last = body.split("\n").pop() ?? "";
      const next = body + (tokenId(last.trim()) ? "\n" : "\n\n") + mediaToken(item.seq);
      const version = Number(a.version);
      const r = await tx.execute({ sql: "UPDATE articles SET body=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=?", args: [next, articleId, version] });
      if (r.rowsAffected !== 1) throw new MediaError(409, "Материал изменился. Повтори загрузку.");
      await tx.execute({ sql: "INSERT INTO article_revisions(id,article_id,version,editor_id,title,body,rubric_slug) VALUES(?,?,?,?,?,?,?)", args: [randomUUID(), articleId, version + 1, actorId, a.title, next, a.rubric_slug] });
      markAdded = true;
    }
    await tx.commit();
    return { seq: item.seq, duplicate, markAdded };
  } catch (e) {
    await tx.rollback().catch(() => {
    });
    throw e;
  }
}
const PUBLISH_NOTE = "Опубликовано при импорте.";
async function publishImported(db, actorId, ids) {
  await requireImporter(db, actorId);
  if (!Array.isArray(ids) || !ids.length || ids.length > IMPORT_MAX_ITEMS || !ids.every((x) => typeof x === "string" && /^[a-f0-9-]{36}$/i.test(x))) throw new ImportError(400, "Неверный список материалов.");
  const out = [];
  for (const id of new Set(ids)) {
    const tx = await db.transaction("write");
    try {
      const a = (await tx.execute({ sql: `SELECT title,body,status,version,rubric_slug,rights_status FROM articles WHERE id=? AND submitter_id=? AND ${IMPORTED_ARTICLE}`, args: [id, actorId] })).rows[0];
      if (!a) throw new ImportError(404, "Нет среди твоих импортированных материалов.");
      if (!["draft", "changes_requested"].includes(String(a.status))) throw new ImportError(409, "Уже опубликован или на проверке.");
      await validateRubric(tx, a.rubric_slug);
      const problem = await validateMediaReferences(tx, id, String(a.body));
      if (problem) throw new ArticleValidationError(problem);
      const publish = ["own", "permission"].includes(String(a.rights_status));
      const r = await tx.execute({
        sql: publish ? `UPDATE articles SET status='published',submitted_at=coalesce(submitted_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),published_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
          rights_verified_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),rights_verified_by=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),version=version+1
          WHERE id=? AND submitter_id=? AND version=? AND status IN ('draft','changes_requested')` : `UPDATE articles SET status='submitted',submitted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),version=version+1
          WHERE id=? AND submitter_id=? AND version=? AND status IN ('draft','changes_requested')`,
        args: publish ? [actorId, id, actorId, Number(a.version)] : [id, actorId, Number(a.version)]
      });
      if (r.rowsAffected !== 1) throw new ImportError(409, "Материал изменился. Повтори.");
      if (publish) {
        await tx.execute({ sql: "INSERT INTO reviews(id,article_id,moderator_id,decision,reason) VALUES(?,?,?,'approved',?)", args: [randomUUID(), id, actorId, PUBLISH_NOTE] });
        await tx.execute({ sql: "INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.approved','article',?,?)", args: [randomUUID(), actorId, id, PUBLISH_NOTE] });
      }
      await tx.commit();
      out.push({ id, title: String(a.title), ok: true, status: publish ? "published" : "submitted", error: null });
    } catch (e) {
      await tx.rollback().catch(() => {
      });
      const title = String((await db.execute({ sql: `SELECT title FROM articles WHERE id=? AND submitter_id=? AND ${IMPORTED_ARTICLE}`, args: [id, actorId] })).rows[0]?.title ?? "");
      out.push({ id, title, ok: false, status: null, error: e instanceof ImportError || e instanceof ArticleValidationError ? e.message : "Не удалось опубликовать." });
    }
  }
  return out;
}

export { ImportError as I, IMPORT_MAX_BYTES as a, attachImportImage as b, commitImport as c, planImportImages as d, publishImported as e, IMPORT_MAX_ITEMS as f, previewImport as p };
