import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { d as getCurrentAccount } from './account-service_DBtEK4io.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as MEDIA_TOTAL_CAP } from './media_Bn9DihUT.mjs';
import { a as readServerErrors } from './error-log_7fAcnxrh.mjs';

const TABLES = [
  "article_appeals",
  "article_edit_media",
  "article_edits",
  "article_revisions",
  "articles",
  "audit_events",
  "authors",
  "media_files",
  "profiles",
  "provenance",
  "rate_limit_buckets",
  "removal_appeals",
  "removal_claims",
  "removal_requests",
  "reviews",
  "rubrics",
  "schema_migrations",
  "server_errors",
  "sessions",
  "site_page_revisions",
  "site_pages",
  "slug_redirects",
  "users"
];
const countsQuery = TABLES.map((table) => `SELECT '${table}' AS table_name, COUNT(*) AS n FROM ${table}`).join(" UNION ALL ");
class TechDashboardDenied extends Error {
  constructor() {
    super("Доступ к технической панели закрыт.");
    this.name = "TechDashboardDenied";
  }
}
function size(value) {
  const n = typeof value === "number" || typeof value === "bigint" ? Number(value) : NaN;
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}
const unavailable = (failure) => ({ state: "unavailable", failure });
const transportFailure = (error) => unavailable({
  kind: error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") ? "timeout" : "network"
});
const invalidPayload = () => unavailable({ kind: "payload" });
const providerOptions = (token, signal) => ({
  headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  cache: "no-store",
  redirect: "error",
  signal
});
const asRecord = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : null;
function usageOf(value) {
  const usage = asRecord(value);
  if (!usage) return null;
  const totals = { rowsRead: size(usage.rows_read), rowsWritten: size(usage.rows_written), storageBytes: size(usage.storage_bytes) };
  return totals.rowsRead === null && totals.rowsWritten === null && totals.storageBytes === null ? null : totals;
}
function tursoTotals(payload) {
  const root = asRecord(payload);
  const database = asRecord(root?.database);
  const direct = usageOf(database?.total) ?? usageOf(database?.usage) ?? usageOf(root?.total) ?? usageOf(root?.usage);
  if (direct) return direct;
  const instances = Array.isArray(database?.instances) ? database.instances : null;
  if (!instances?.length) return null;
  const parts = instances.map((instance) => usageOf(asRecord(instance)?.usage));
  if (parts.some((part) => part === null)) return null;
  const sum = (key) => parts.every((part) => part[key] !== null) ? parts.reduce((total, part) => total + part[key], 0) : null;
  return { rowsRead: sum("rowsRead"), rowsWritten: sum("rowsWritten"), storageBytes: sum("storageBytes") };
}
function payloadShape(value, depth = 0) {
  if (Array.isArray(value)) return depth > 2 ? "array" : [value.length ? payloadShape(value[0], depth + 1) : "empty"];
  const record = asRecord(value);
  if (!record) return value === null ? "null" : typeof value;
  if (depth > 2) return "object";
  return Object.fromEntries(Object.keys(record).slice(0, 20).map((key) => [key, payloadShape(record[key], depth + 1)]));
}
async function readTursoUsage(env, now, fetchUsage) {
  const token = env.TURSO_USAGE_API_TOKEN?.trim();
  if (env.VERCEL_ENV !== "production" || !token) return { state: "not_configured" };
  const url = new URL("https://api.turso.tech/v1/organizations/arrakturil/databases/iznakurnozh-archive/usage");
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const to = now.toISOString();
  url.searchParams.set("from", from);
  url.searchParams.set("to", to);
  try {
    const response = await fetchUsage(url, providerOptions(token, AbortSignal.timeout(5e3)));
    if (!response.ok) return unavailable({ kind: "http", status: response.status });
    const payload = await response.json().catch((error) => {
      if (error instanceof SyntaxError) return null;
      throw error;
    });
    const totals = tursoTotals(payload);
    if (!totals) {
      console.warn("[tech-dashboard] Turso usage payload shape:", payloadShape(payload));
      return invalidPayload();
    }
    const { rowsRead, rowsWritten, storageBytes } = totals;
    return { state: "available", from, to, rowsRead, rowsWritten, storageBytes };
  } catch (error) {
    return transportFailure(error);
  }
}
async function readVercelDeployments(env, now, fetchUsage) {
  const token = env.VERCEL_DEPLOYMENTS_READ_TOKEN?.trim();
  if (env.VERCEL_ENV !== "production" || !token) return { state: "not_configured" };
  const since = +now - 864e5;
  let until = +now;
  const ids = /* @__PURE__ */ new Set();
  const options = providerOptions(token, AbortSignal.timeout(5e3));
  try {
    for (let page = 0; page < 5; page++) {
      const url = new URL("https://api.vercel.com/v7/deployments");
      url.search = new URLSearchParams({
        teamId: "team_ynFSiFSGcSfYPrZV4khg4JK8",
        since: String(since),
        until: String(until),
        limit: "100"
      }).toString();
      const response = await fetchUsage(url, options);
      if (!response.ok) return unavailable({ kind: "http", status: response.status });
      const payload = await response.json().catch((error) => {
        if (error instanceof SyntaxError) return null;
        throw error;
      });
      if (!Array.isArray(payload?.deployments)) return invalidPayload();
      for (const item of payload.deployments) {
        if (typeof item?.uid !== "string" || !item.uid || !Number.isSafeInteger(item.createdAt)) return invalidPayload();
        if (item.createdAt >= since && item.createdAt <= +now) ids.add(item.uid);
      }
      const next = payload.pagination?.next;
      if (next === null) return { state: "available", deployments: ids.size, from: new Date(since).toISOString(), to: now.toISOString() };
      if (typeof next !== "number" || !Number.isSafeInteger(next) || next >= until) return invalidPayload();
      if (next < since) return { state: "available", deployments: ids.size, from: new Date(since).toISOString(), to: now.toISOString() };
      until = next;
    }
    return invalidPayload();
  } catch (error) {
    return transportFailure(error);
  }
}
async function readRows(db, sql) {
  try {
    return (await db.execute(sql)).rows;
  } catch {
    return null;
  }
}
async function loadTechDashboard(db, actorId, env, now = /* @__PURE__ */ new Date(), fetchUsage = fetch) {
  const actor = await db.execute({
    sql: "SELECT id FROM users WHERE id = ? AND role = 'superuser' AND status = 'active' LIMIT 1",
    args: [actorId]
  });
  if (!actor.rows[0]) throw new TechDashboardDenied();
  const [storage, migration, mediaRows, countRows, turso, vercel, errors] = await Promise.all([
    readRows(db, `SELECT (SELECT page_size FROM pragma_page_size()) *
      (SELECT page_count FROM pragma_page_count()) AS logical_bytes,
      (SELECT page_size FROM pragma_page_size()) *
      (SELECT freelist_count FROM pragma_freelist_count()) AS reusable_bytes`),
    readRows(db, "SELECT version, applied_at FROM schema_migrations ORDER BY version DESC LIMIT 1"),
    readRows(db, `SELECT COUNT(*) FILTER (WHERE deleted_at IS NULL) AS active_files,
      COUNT(*) FILTER (WHERE deleted_at IS NOT NULL) AS removed_files,
      COALESCE(SUM(bytes) FILTER (WHERE deleted_at IS NULL),0) AS active_bytes,
      COALESCE(SUM(bytes) FILTER (WHERE deleted_at IS NOT NULL),0) AS removed_bytes FROM media_files`),
    readRows(db, countsQuery),
    readTursoUsage(env, now, fetchUsage),
    readVercelDeployments(env, now, fetchUsage),
    readServerErrors(db, now)
  ]);
  const rawMigration = migration?.[0], rawMedia = mediaRows?.[0];
  const environment = env.VERCEL_ENV;
  const selectedEnvironment = environment === "preview" || environment === "production" || environment === "development" ? environment : null;
  return {
    checkedAt: now.toISOString(),
    turso,
    vercel,
    errors,
    release: {
      environment: selectedEnvironment,
      sha: /^[a-f0-9]{40}$/i.test(env.VERCEL_GIT_COMMIT_SHA ?? "") ? env.VERCEL_GIT_COMMIT_SHA.toLowerCase() : null
    },
    database: { logicalBytes: size(storage?.[0]?.logical_bytes), reusableBytes: size(storage?.[0]?.reusable_bytes) },
    migration: rawMigration ? { version: String(rawMigration.version), appliedAt: String(rawMigration.applied_at) } : null,
    media: rawMedia ? {
      activeBytes: size(rawMedia.active_bytes),
      activeFiles: size(rawMedia.active_files),
      removedBytes: size(rawMedia.removed_bytes),
      removedFiles: size(rawMedia.removed_files),
      limitBytes: MEDIA_TOTAL_CAP
    } : null,
    tableCounts: countRows?.map((r) => ({ table: String(r.table_name), count: size(r.n) })) ?? null
  };
}

const prerender = false;
const $$Tech = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Tech;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  Astro2.response.headers.set("Vary", "Cookie");
  let account = null;
  let snapshot = null;
  let unavailable = false;
  const token = sessionCookieValue(Astro2.request);
  if (authEnabled() && token) {
    try {
      const db = database();
      account = await getCurrentAccount(db, token);
      if (account?.role === "superuser") snapshot = await loadTechDashboard(db, account.id, process.env);
    } catch (error) {
      unavailable = !(error instanceof TechDashboardDenied);
      if (error instanceof TechDashboardDenied) account = null;
    }
  }
  if (!snapshot) Astro2.response.status = unavailable ? 503 : 403;
  const fmt = new Intl.NumberFormat("ru-RU");
  const missing = "Нет данных";
  const num = (value) => value == null ? missing : fmt.format(value);
  const bytes = (value) => {
    if (value == null) return missing;
    if (value < 1e3) return fmt.format(value) + " Б";
    const steps = [[1e9, "ГБ"], [1e6, "МБ"], [1e3, "КБ"]];
    const [divisor, unit] = steps.find(([n]) => value >= n) ?? steps[2];
    return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(value / divisor) + " " + unit;
  };
  const displayTime = (value) => {
    const date = new Date(value);
    if (!Number.isFinite(+date)) return missing;
    return new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: "UTC"
    }).format(date) + " UTC";
  };
  const envNames = { production: "Рабочий сайт", preview: "Тестовый сайт", development: "Локальная разработка" };
  const vercelTeam = "https://vercel.com/nemo-3e05";
  const vercel = vercelTeam + "/iznakurnozh-archive";
  const vercelUsage = "https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fusage&title=Usage";
  const github = "https://github.com/ArrakturIL/iznakurnozh-archive";
  const turso = snapshot?.turso;
  const deployments = snapshot?.vercel;
  const errors = snapshot?.errors;
  if (turso?.state === "unavailable") {
    const failure = turso.failure;
    console.warn("[tech-dashboard] Turso usage:", failure.kind, failure.kind === "http" ? failure.status : "");
  }
  const providerStatus = (metric) => {
    if (metric?.state !== "unavailable") return "Доступ на чтение не настроен";
    switch (metric.failure.kind) {
      case "http":
        return `Сервис вернул ошибку HTTP ${metric.failure.status}`;
      case "timeout":
        return "Сервис не ответил за 5 секунд";
      case "network":
        return "Не удалось соединиться с сервисом";
      case "payload":
        return "Не удалось прочитать ответ сервиса";
    }
  };
  const imageBytes = snapshot?.media?.activeBytes ?? null;
  const imageLimit = snapshot?.media?.limitBytes ?? null;
  const percent = imageBytes !== null && imageLimit ? imageBytes / imageLimit * 100 : null;
  const pct = percent === null ? null : percent > 0 && percent < 0.01 ? "< 0,01%" : new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(percent) + "%";
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Техника | Изнакурнож", "description": "Закрытая техническая сводка архива.", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell" data-astro-cid-4pjoj3bo> <div class="account-crumbs" data-astro-cid-4pjoj3bo><a href="/cabinet" data-astro-cid-4pjoj3bo>Кабинет</a> / Техника</div> <header class="account-head" data-astro-cid-4pjoj3bo> <h1 class="account-title" data-astro-cid-4pjoj3bo>Техника</h1> <p class="account-intro" data-astro-cid-4pjoj3bo>Версия сайта, состояние базы, иллюстрации и лимиты сервисов.</p> </header> ${!snapshot ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "type": unavailable ? "unavailable" : "restricted", "title": unavailable ? "Сводка недоступна" : "Доступ ограничен", "description": unavailable ? "Не удалось получить технические данные. Попробуй обновить страницу." : "Техническая сводка доступна только владельцу архива.", "data-astro-cid-4pjoj3bo": true })}` : renderTemplate`<div class="tech-grid" data-tech-snapshot data-astro-cid-4pjoj3bo> <p class="tech-refresh" data-astro-cid-4pjoj3bo><span data-astro-cid-4pjoj3bo>Снимок: <time${addAttribute(snapshot.checkedAt, "datetime")} data-astro-cid-4pjoj3bo>${displayTime(snapshot.checkedAt)}</time></span> <a class="ui-text-link" href="/cabinet/tech" data-astro-reload data-astro-cid-4pjoj3bo>Обновить сводку</a></p> <section class="tech-panel tech-overview" aria-labelledby="tech-overview" data-astro-cid-4pjoj3bo> <h2 id="tech-overview" data-astro-cid-4pjoj3bo>Коротко</h2> <dl class="tech-overview__values" data-astro-cid-4pjoj3bo> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo><a class="ui-text-link" href="#tech-errors" data-astro-cid-4pjoj3bo>Ошибки сегодня (UTC)</a></dt><dd data-astro-cid-4pjoj3bo>${num(errors?.today)}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo><a class="ui-text-link" href="#tech-media" data-astro-cid-4pjoj3bo>Иллюстрации</a></dt><dd data-astro-cid-4pjoj3bo>${pct ?? missing}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo><a class="ui-text-link" href="#tech-vercel" data-astro-cid-4pjoj3bo>Деплои за 24 часа</a></dt><dd data-astro-cid-4pjoj3bo>${deployments?.state === "available" ? num(deployments.deployments) : missing}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo><a class="ui-text-link" href="#tech-turso" data-astro-cid-4pjoj3bo>Размер по Turso</a></dt><dd data-astro-cid-4pjoj3bo>${turso?.state === "available" ? bytes(turso.storageBytes) : missing}</dd></div> </dl> </section> <section class="tech-panel" aria-labelledby="tech-release" data-astro-cid-4pjoj3bo> <h2 id="tech-release" data-astro-cid-4pjoj3bo>Версия сайта</h2> <dl class="tech-values" data-astro-cid-4pjoj3bo> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Среда</dt><dd data-astro-cid-4pjoj3bo>${snapshot.release.environment ? envNames[snapshot.release.environment] : missing}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Коммит</dt><dd data-astro-cid-4pjoj3bo>${snapshot.release.sha ? renderTemplate`${renderComponent($$result2, "TextLink", $$TextLink, { "href": github + "/commit/" + snapshot.release.sha, "title": snapshot.release.sha, "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`<code data-astro-cid-4pjoj3bo>${snapshot.release.sha}</code>` })}` : missing}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Проверки GitHub</dt><dd data-astro-cid-4pjoj3bo>${renderComponent($$result2, "TextLink", $$TextLink, { "href": github + "/actions", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`История запусков` })}</dd></div> </dl> </section> <section class="tech-panel" aria-labelledby="tech-db" data-astro-cid-4pjoj3bo> <h2 id="tech-db" data-astro-cid-4pjoj3bo>База данных</h2> <dl class="tech-values" data-astro-cid-4pjoj3bo> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Размер страниц базы</dt><dd data-astro-cid-4pjoj3bo>${bytes(snapshot.database.logicalBytes)}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Можно переиспользовать</dt><dd data-astro-cid-4pjoj3bo>${bytes(snapshot.database.reusableBytes)}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Последняя миграция</dt><dd data-astro-cid-4pjoj3bo>${snapshot.migration ? renderTemplate`<code data-astro-cid-4pjoj3bo>${snapshot.migration.version}</code>` : missing}</dd></div> ${snapshot.migration && renderTemplate`<div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Дата миграции</dt><dd data-astro-cid-4pjoj3bo><time${addAttribute(snapshot.migration.appliedAt, "datetime")} data-astro-cid-4pjoj3bo>${displayTime(snapshot.migration.appliedAt)}</time></dd></div>`} </dl> <p class="tech-note" data-astro-cid-4pjoj3bo>Размер страниц SQLite. Это не цифра, по которой Turso считает квоту.</p> </section> <section class="tech-panel" aria-labelledby="tech-media" data-astro-cid-4pjoj3bo> <h2 id="tech-media" data-astro-cid-4pjoj3bo>Иллюстрации</h2> <dl class="tech-values" data-astro-cid-4pjoj3bo> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Активные файлы</dt><dd data-astro-cid-4pjoj3bo>${num(snapshot.media?.activeFiles)}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Использовано</dt><dd data-astro-cid-4pjoj3bo>${imageBytes === null || imageLimit === null ? missing : bytes(imageBytes) + " из " + bytes(imageLimit)}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Удалённые, ещё в базе</dt><dd data-astro-cid-4pjoj3bo>${snapshot.media ? num(snapshot.media.removedFiles) + " · " + bytes(snapshot.media.removedBytes) : missing}</dd></div> </dl> ${imageBytes !== null && imageLimit !== null && renderTemplate`<label class="tech-meter" data-astro-cid-4pjoj3bo>Лимит загрузок архива: ${pct}<meter min="0"${addAttribute(imageLimit, "max")}${addAttribute(Math.min(imageBytes, imageLimit), "value")} data-astro-cid-4pjoj3bo>${pct}</meter></label>`} <p class="tech-note" data-astro-cid-4pjoj3bo>Лимит загрузок в самом архиве, не общий лимит базы.</p> </section> <section class="tech-panel" aria-labelledby="tech-vercel" data-astro-cid-4pjoj3bo> <h2 id="tech-vercel" data-astro-cid-4pjoj3bo>Vercel</h2> <dl class="tech-values" data-astro-cid-4pjoj3bo> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Деплои за последние 24 часа</dt><dd data-astro-cid-4pjoj3bo>${deployments?.state === "available" ? num(deployments.deployments) : providerStatus(deployments)}</dd></div> </dl> <p class="tech-note" data-astro-cid-4pjoj3bo>Деплои за сутки при лимите Hobby — 100. Передачу данных и вызовы функций Vercel на Hobby по API не отдаёт: только в разделе «Usage».</p> <div class="tech-links" data-astro-cid-4pjoj3bo>${renderComponent($$result2, "TextLink", $$TextLink, { "href": vercel + "/deployments", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`Деплои архива` })}${renderComponent($$result2, "TextLink", $$TextLink, { "href": vercelUsage, "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`Расход в Vercel` })}${renderComponent($$result2, "TextLink", $$TextLink, { "href": "https://vercel.com/docs/limits", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`Лимиты Vercel` })}</div> </section> <section class="tech-panel" aria-labelledby="tech-errors" data-astro-cid-4pjoj3bo> <h2 id="tech-errors" data-astro-cid-4pjoj3bo>Ошибки сайта</h2> ${errors ? renderTemplate`<dl class="tech-values" data-astro-cid-4pjoj3bo> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Сегодня (UTC)</dt><dd data-astro-cid-4pjoj3bo>${num(errors.today)}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>За 7 дней</dt><dd data-astro-cid-4pjoj3bo>${num(errors.week)}</dd></div> </dl>` : renderTemplate`<p class="tech-note" data-astro-cid-4pjoj3bo>Журнал ошибок недоступен: таблица ещё не создана или база не ответила.</p>`} ${errors && errors.recent.length > 0 && renderTemplate`<ul class="tech-errors" data-astro-cid-4pjoj3bo>${errors.recent.map((row) => renderTemplate`<li data-astro-cid-4pjoj3bo> <div class="tech-errors__head" data-astro-cid-4pjoj3bo><code data-astro-cid-4pjoj3bo>${row.route === "*" ? "разные адреса" : row.route}</code><span data-astro-cid-4pjoj3bo>${num(row.count)} × · <time${addAttribute(row.lastAt, "datetime")} data-astro-cid-4pjoj3bo>${displayTime(row.lastAt)}</time></span></div> <div class="tech-errors__what" data-astro-cid-4pjoj3bo>${row.kind}${row.message && ": " + row.message}</div> </li>`)}</ul>`} <p class="tech-note" data-astro-cid-4pjoj3bo>Сайт сам записывает сбои: адрес, тип и текст без личных данных. Повторы одной ошибки складываются в один счётчик, за сутки — не больше 50 разных строк, хранятся 30 дней. Число может быть чуть меньше реального: последние повторы за минуту иногда не успевают записаться.</p> ${renderComponent($$result2, "TextLink", $$TextLink, { "href": vercel + "/logs", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`Журнал Vercel за последний час` })} </section> <section class="tech-panel" aria-labelledby="tech-turso" data-astro-cid-4pjoj3bo> <h2 id="tech-turso" data-astro-cid-4pjoj3bo>Turso: расход базы архива</h2> <dl class="tech-values" data-astro-cid-4pjoj3bo> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Хранилище по расчёту Turso</dt><dd data-astro-cid-4pjoj3bo>${turso?.state === "available" ? bytes(turso.storageBytes) : missing}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Прочитано строк за период</dt><dd data-astro-cid-4pjoj3bo>${turso?.state === "available" ? num(turso.rowsRead) : missing}</dd></div> <div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo>Записано строк за период</dt><dd data-astro-cid-4pjoj3bo>${turso?.state === "available" ? num(turso.rowsWritten) : missing}</dd></div> </dl> ${turso?.state !== "available" && renderTemplate`<p class="tech-note" data-astro-cid-4pjoj3bo>${providerStatus(turso)}.</p>`} ${turso?.state === "available" && renderTemplate`<p class="tech-note" data-astro-cid-4pjoj3bo>API Turso, с начала календарного месяца (UTC):
<time${addAttribute(turso.from, "datetime")} data-astro-cid-4pjoj3bo>${displayTime(turso.from)}</time> –
<time${addAttribute(turso.to, "datetime")} data-astro-cid-4pjoj3bo>${displayTime(turso.to)}</time>. Только рабочая база архива, не квота всей организации.</p>`} ${renderComponent($$result2, "TextLink", $$TextLink, { "href": "https://app.turso.tech/", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`Открыть Turso` })} </section> <section class="tech-panel" aria-labelledby="tech-ci" data-astro-cid-4pjoj3bo> <h2 id="tech-ci" data-astro-cid-4pjoj3bo>Минуты GitHub Actions</h2> <p data-astro-cid-4pjoj3bo>Стандартные запуски в публичном репозитории не списывают минуты приватного плана.</p> <p class="tech-note" data-astro-cid-4pjoj3bo>Если репозиторий снова сделают приватным, смотри расход в настройках GitHub.</p> <div class="tech-links" data-astro-cid-4pjoj3bo>${renderComponent($$result2, "TextLink", $$TextLink, { "href": github + "/actions", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`Проверки проекта` })}${renderComponent($$result2, "TextLink", $$TextLink, { "href": "https://docs.github.com/en/actions/concepts/billing-and-usage", "data-astro-cid-4pjoj3bo": true }, { "default": async ($$result3) => renderTemplate`Правила учёта` })}</div> </section> <details class="tech-panel tech-counts" data-astro-cid-4pjoj3bo> <summary data-astro-cid-4pjoj3bo>Строки в таблицах базы</summary> ${snapshot.tableCounts ? renderTemplate`<dl class="tech-values tech-table-list" data-astro-cid-4pjoj3bo>${snapshot.tableCounts.map((row) => renderTemplate`<div data-astro-cid-4pjoj3bo><dt data-astro-cid-4pjoj3bo><code data-astro-cid-4pjoj3bo>${row.table}</code></dt><dd data-astro-cid-4pjoj3bo>${num(row.count)}</dd></div>`)}</dl>` : renderTemplate`<p data-astro-cid-4pjoj3bo>${missing}. Остальные разделы проверяются отдельно.</p>`} </details> </div>`} </div> ` })}`;
}, "/home/claude/repo/src/pages/cabinet/tech.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/tech.astro";
const $$url = "/cabinet/tech";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Tech,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
