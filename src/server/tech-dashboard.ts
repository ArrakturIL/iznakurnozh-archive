/** Owner-only, aggregate, read-only technical snapshot. No provider calls here. */
import type { Client, Row } from '@libsql/client';
import { MEDIA_TOTAL_CAP } from '../lib/media.ts';

const TABLES = [
  'article_appeals','article_edit_media','article_edits','article_revisions','articles','audit_events',
  'authors','media_files','profiles','provenance','rate_limit_buckets','removal_appeals','removal_claims',
  'removal_requests','reviews','rubrics','schema_migrations','sessions','site_page_revisions','site_pages',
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

async function readRows(db: Reader, sql: string): Promise<Row[] | null> {
  try { return (await db.execute(sql)).rows; }
  catch { return null; }
}

export async function loadTechDashboard(db: Reader, actorId: string, env: Env, now = new Date()) {
  const actor = await db.execute({
    sql:"SELECT id FROM users WHERE id = ? AND role = 'superuser' AND status = 'active' LIMIT 1",
    args:[actorId],
  });
  if (!actor.rows[0]) throw new TechDashboardDenied();
  // Independent read-only statements let a temporarily unavailable section remain unknown.
  const [storage, migration, mediaRows, countRows] = await Promise.all([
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
  ]);
  const rawMigration = migration?.[0], rawMedia = mediaRows?.[0];
  const environment = env.VERCEL_ENV;
  const selectedEnvironment: VercelEnvironment | null = environment==='preview'||environment==='production'||environment==='development' ? environment : null;
  return {
    checkedAt:now.toISOString(),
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
