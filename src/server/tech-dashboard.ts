/** Owner-only, aggregate, read-only technical snapshot. */
import type { Client, Row } from '@libsql/client';
import { MEDIA_TOTAL_CAP } from '../lib/media.ts';
import { readServerErrors } from './error-log.ts';
import { readVisitReport } from './visit-counter.ts';

const TABLES = [
  'article_appeals','article_edit_media','article_edits','article_revisions','articles','audit_events',
  'authors','media_files','profiles','provenance','rate_limit_buckets','removal_appeals','removal_claims',
  'removal_requests','reviews','rubrics','schema_migrations','server_errors','sessions','site_page_revisions','site_pages',
  'slug_redirects','users',
] as const;
const countsQuery = TABLES.map(table => `SELECT '${table}' AS table_name, COUNT(*) AS n FROM ${table}`).join(' UNION ALL ');
type Reader = Pick<Client,'execute'>;
type Env = Record<string, string | undefined>;
type VercelEnvironment = 'preview'|'production'|'development';

export class TechDashboardDenied extends Error {
  constructor() { super('Доступ к технической панели закрыт.'); this.name='TechDashboardDenied'; }
}

function size(value: unknown): number | null {
  const n = typeof value === 'number' || typeof value === 'bigint' ? Number(value) : NaN;
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

type ProviderFailure = { kind: 'http'; status: number } | { kind: 'timeout' | 'network' | 'payload' };

type ProviderUnavailable = { state: 'unavailable'; failure: ProviderFailure };

type TursoUsage =
  | { state: 'not_configured' }
  | ProviderUnavailable
  | { state: 'available'; from: string; to: string; rowsRead: number | null;
      rowsWritten: number | null; storageBytes: number | null };


const unavailable = (failure: ProviderFailure): ProviderUnavailable => ({state:'unavailable',failure});
const transportFailure = (error: unknown): ProviderUnavailable => unavailable({
  kind: error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError') ? 'timeout' : 'network',
});
const invalidPayload = () => unavailable({kind:'payload'});
const providerOptions = (token: string, signal: AbortSignal): RequestInit => ({
  headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  cache: 'no-store',
  redirect: 'error',
  signal,
});

type UsageTotals = { rowsRead: number | null; rowsWritten: number | null; storageBytes: number | null };
const asRecord = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
function usageOf(value: unknown): UsageTotals | null {
  const usage = asRecord(value);
  if (!usage) return null;
  const totals = { rowsRead: size(usage.rows_read), rowsWritten: size(usage.rows_written), storageBytes: size(usage.storage_bytes) };
  return totals.rowsRead === null && totals.rowsWritten === null && totals.storageBytes === null ? null : totals;
}
/** Documented shape is `database.total`; also accept `database.usage`, top-level totals, or per-instance usage summed. */
export function tursoTotals(payload: unknown): UsageTotals | null {
  const root = asRecord(payload);
  const database = asRecord(root?.database);
  const direct = usageOf(database?.total) ?? usageOf(database?.usage) ?? usageOf(root?.total) ?? usageOf(root?.usage);
  if (direct) return direct;
  const instances = Array.isArray(database?.instances) ? database.instances : null;
  if (!instances?.length) return null;
  const parts = instances.map(instance => usageOf(asRecord(instance)?.usage));
  if (parts.some(part => part === null)) return null;
  const sum = (key: keyof UsageTotals) => parts.every(part => part![key] !== null) ? parts.reduce((total, part) => total + part![key]!, 0) : null;
  return { rowsRead: sum('rowsRead'), rowsWritten: sum('rowsWritten'), storageBytes: sum('storageBytes') };
}
function payloadShape(value: unknown, depth = 0): unknown {
  if (Array.isArray(value)) return depth > 2 ? 'array' : [value.length ? payloadShape(value[0], depth + 1) : 'empty'];
  const record = asRecord(value);
  if (!record) return value === null ? 'null' : typeof value;
  if (depth > 2) return 'object';
  return Object.fromEntries(Object.keys(record).slice(0, 20).map(key => [key, payloadShape(record[key], depth + 1)]));
}

async function readTursoUsage(env: Env, now: Date, fetchUsage: typeof fetch): Promise<TursoUsage> {
  const token = env.TURSO_USAGE_API_TOKEN?.trim();
  if (env.VERCEL_ENV !== 'production' || !token) return { state: 'not_configured' };
  // Fixed destination: neither request data nor the SQL connection sets the token's audience.
  const url = new URL('https://api.turso.tech/v1/organizations/arrakturil/databases/iznakurnozh-archive/usage');
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const to = now.toISOString();
  url.searchParams.set('from', from);
  url.searchParams.set('to', to);
  try {
    const response = await fetchUsage(url, providerOptions(token, AbortSignal.timeout(5000)));
    if (!response.ok) return unavailable({kind:'http',status:response.status});
    const payload = await response.json().catch(error => {
      if (error instanceof SyntaxError) return null;
      throw error;
    }) as unknown;
    const totals = tursoTotals(payload);
    if (!totals) {
      // Field names only, never values: enough to adapt the parser if Turso changes the shape.
      console.warn('[tech-dashboard] Turso usage payload shape:', payloadShape(payload));
      return invalidPayload();
    }
    const { rowsRead, rowsWritten, storageBytes } = totals;
    return { state: 'available', from, to, rowsRead, rowsWritten, storageBytes };
  } catch (error) {
    return transportFailure(error);
  }
}

type VercelDeployments =
  | { state: 'not_configured' }
  | ProviderUnavailable
  | { state: 'available'; from: string; to: string; deployments: number };

async function readVercelDeployments(env: Env, now: Date, fetchUsage: typeof fetch): Promise<VercelDeployments> {
  const token = env.VERCEL_DEPLOYMENTS_READ_TOKEN?.trim();
  if (env.VERCEL_ENV !== 'production' || !token) return {state:'not_configured'};
  const since = +now - 86_400_000;
  let until = +now;
  const ids = new Set<string>();
  const options = providerOptions(token, AbortSignal.timeout(5000));
  try {
    for (let page = 0; page < 5; page++) {
      const url = new URL('https://api.vercel.com/v7/deployments');
      url.search = new URLSearchParams({
        teamId:'team_ynFSiFSGcSfYPrZV4khg4JK8', since:String(since), until:String(until), limit:'100',
      }).toString();
      const response = await fetchUsage(url, options);
      if (!response.ok) return unavailable({kind:'http',status:response.status});
      const payload = await response.json().catch(error => {
        if (error instanceof SyntaxError) return null;
        throw error;
      }) as {deployments?: unknown;pagination?:{next?:unknown}} | null;
      if (!Array.isArray(payload?.deployments)) return invalidPayload();
      for (const item of payload.deployments) {
        if (typeof item?.uid !== 'string' || !item.uid || !Number.isSafeInteger(item.createdAt)) return invalidPayload();
        if (item.createdAt >= since && item.createdAt <= +now) ids.add(item.uid);
      }
      const next = payload.pagination?.next;
      if (next === null) return {state:'available',deployments:ids.size,from:new Date(since).toISOString(),to:now.toISOString()};
      if (typeof next !== 'number' || !Number.isSafeInteger(next) || next >= until) return invalidPayload();
      if (next < since) return {state:'available',deployments:ids.size,from:new Date(since).toISOString(),to:now.toISOString()};
      until = next;
    }
    return invalidPayload(); // No partial counts if the API did not finish within the bounded request budget.
  } catch (error) {
    return transportFailure(error);
  }
}

async function readRows(db: Reader, sql: string): Promise<Row[] | null> {
  try { return (await db.execute(sql)).rows; }
  catch { return null; }
}

export async function loadTechDashboard(db: Reader, actorId: string, env: Env, now = new Date(), fetchUsage = fetch) {
  const actor = await db.execute({
    sql:"SELECT id FROM users WHERE id = ? AND role = 'superuser' AND status = 'active' LIMIT 1",
    args:[actorId],
  });
  if (!actor.rows[0]) throw new TechDashboardDenied();
  // Independent read-only statements let a temporarily unavailable section remain unknown.
  const [storage, migration, mediaRows, countRows, turso, vercel, errors, visits] = await Promise.all([
    readRows(db, `SELECT (SELECT page_size FROM pragma_page_size()) *
      (SELECT page_count FROM pragma_page_count()) AS logical_bytes,
      (SELECT page_size FROM pragma_page_size()) *
      (SELECT freelist_count FROM pragma_freelist_count()) AS reusable_bytes`),
    readRows(db, 'SELECT version, applied_at FROM schema_migrations ORDER BY version DESC LIMIT 1'),
    readRows(db, `SELECT COUNT(*) FILTER (WHERE deleted_at IS NULL) AS active_files,
      COUNT(*) FILTER (WHERE deleted_at IS NOT NULL) AS removed_files,
      COALESCE(SUM(bytes) FILTER (WHERE deleted_at IS NULL),0) AS active_bytes,
      COALESCE(SUM(bytes) FILTER (WHERE deleted_at IS NOT NULL),0) AS removed_bytes FROM media_files`),
    readRows(db, countsQuery),
    readTursoUsage(env, now, fetchUsage),
    readVercelDeployments(env, now, fetchUsage),
    readServerErrors(db, now),
    readVisitReport(db, now),
  ]);
  const rawMigration = migration?.[0], rawMedia = mediaRows?.[0];
  const environment = env.VERCEL_ENV;
  const selectedEnvironment: VercelEnvironment | null = environment==='preview'||environment==='production'||environment==='development' ? environment : null;
  return {
    checkedAt:now.toISOString(),
    turso,
    vercel,
    errors,
    visits,
    release:{
      environment:selectedEnvironment,
      sha:/^[a-f0-9]{40}$/i.test(env.VERCEL_GIT_COMMIT_SHA ?? '') ? env.VERCEL_GIT_COMMIT_SHA!.toLowerCase() : null,
    },
    database:{logicalBytes:size(storage?.[0]?.logical_bytes), reusableBytes:size(storage?.[0]?.reusable_bytes)},
    migration:rawMigration ? {version:String(rawMigration.version),appliedAt:String(rawMigration.applied_at)} : null,
    media:rawMedia ? {activeBytes:size(rawMedia.active_bytes),activeFiles:size(rawMedia.active_files),
      removedBytes:size(rawMedia.removed_bytes),removedFiles:size(rawMedia.removed_files),limitBytes:MEDIA_TOTAL_CAP} : null,
    tableCounts:countRows?.map(r=>({table:String(r.table_name),count:size(r.n)})) ?? null,
  };
}
