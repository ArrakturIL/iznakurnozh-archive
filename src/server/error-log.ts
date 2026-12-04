/** Server failure log: aggregated, bounded, never throws into the request path. */
import type { Client } from '@libsql/client';

type Writer = Pick<Client, 'execute'>;
export type ServerErrorEntry = { route: string; kind: string; message: string };

/** A repeat of the same error on one instance is written at most once per minute; the counts are summed. */
export const FLUSH_INTERVAL_MS = 60_000;
/** Distinct rows per UTC day; anything beyond goes into one overflow row. */
export const DAILY_DISTINCT_LIMIT = 50;
export const RETENTION_DAYS = 30;
export const OVERFLOW: ServerErrorEntry = { route: '*', kind: 'Прочие ошибки', message: '' };
const MAX_TRACKED = 500;

const clip = (value: string, max: number) => value.length > max ? value.slice(0, max - 1) + '…' : value;

/** Strips anything request-specific so one failure collapses into one row instead of thousands. */
export function normalizeMessage(raw: string): string {
  const line = raw.split('\n').find(part => part.trim())?.trim() ?? '';
  return clip(line
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>')
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<id>')
    .replace(/\b[0-9a-f]{16,}\b/gi, '<hex>')
    .replace(/(["'«])[^"'»]{1,200}(["'»])/g, '$1…$2')
    .replace(/\d+/g, 'N')
    .replace(/\s+/g, ' '), 200);
}

export function describeFailure(route: string, failure: unknown): ServerErrorEntry {
  const safeRoute = clip(route || '/', 120);
  if (typeof failure === 'number') return { route: safeRoute, kind: `HTTP ${failure}`, message: '' };
  const error = failure instanceof Error ? failure : null;
  const kind = clip((error?.name || 'Error').replace(/[^\w.$-]/g, '') || 'Error', 60);
  return { route: safeRoute, kind, message: normalizeMessage(error ? error.message : String(failure)) };
}

type Tracked = { unflushed: number; flushedAt: number };
export type ErrorLogState = { tracked: Map<string, Tracked>; prunedDay: string | null };
export const createErrorLogState = (): ErrorLogState => ({ tracked: new Map(), prunedDay: null });
const instanceState = createErrorLogState();

const upsert = `INSERT INTO server_errors(day,route,kind,message,count,first_at,last_at)
  SELECT ?1,?2,?3,?4,?5,?6,?6 WHERE EXISTS (
    SELECT 1 FROM server_errors WHERE day=?1 AND route=?2 AND kind=?3 AND message=?4
  ) OR (SELECT COUNT(*) FROM server_errors WHERE day=?1) < ?7
  ON CONFLICT(day,route,kind,message) DO UPDATE SET count=count+excluded.count, last_at=excluded.last_at`;

/**
 * Returns true when a row was written. Repeats inside the flush window only bump an in-memory counter,
 * so a failing hot route costs at most one row write per minute per instance.
 */
export async function recordServerError(
  db: Writer, entry: ServerErrorEntry, now = new Date(), state = instanceState,
): Promise<boolean> {
  const key = [entry.route, entry.kind, entry.message].join('\u0000');
  const at = +now;
  const seen = state.tracked.get(key);
  if (seen && at - seen.flushedAt < FLUSH_INTERVAL_MS) { seen.unflushed++; return false; }
  const count = (seen?.unflushed ?? 0) + 1;
  if (!seen && state.tracked.size >= MAX_TRACKED) state.tracked.clear();
  state.tracked.set(key, { unflushed: 0, flushedAt: at });
  const iso = now.toISOString();
  const day = iso.slice(0, 10);
  try {
    const result = await db.execute({
      sql: upsert, args: [day, entry.route, entry.kind, entry.message, count, iso, DAILY_DISTINCT_LIMIT],
    });
    if (!result.rowsAffected) {
      await db.execute({
        sql: upsert, args: [day, OVERFLOW.route, OVERFLOW.kind, OVERFLOW.message, count, iso, DAILY_DISTINCT_LIMIT + 1],
      });
    }
    if (state.prunedDay !== day) {
      state.prunedDay = day;
      const cutoff = new Date(at - RETENTION_DAYS * 86_400_000).toISOString().slice(0, 10);
      await db.execute({ sql: 'DELETE FROM server_errors WHERE day < ?', args: [cutoff] });
    }
    return true;
  } catch {
    // Missing table or unavailable database must not turn one failure into two. Keep the count for the
    // next attempt; retries stay throttled by the same window.
    const tracked = state.tracked.get(key);
    if (tracked) tracked.unflushed += count;
    return false;
  }
}

export type ServerErrorSummary = {
  today: number; week: number;
  recent: { route: string; kind: string; message: string; count: number; lastAt: string }[];
};

export async function readServerErrors(db: Writer, now = new Date()): Promise<ServerErrorSummary | null> {
  const today = now.toISOString().slice(0, 10);
  const weekStart = new Date(+now - 6 * 86_400_000).toISOString().slice(0, 10);
  try {
    const [totals, recent] = await Promise.all([
      db.execute({ sql: `SELECT COALESCE(SUM(count) FILTER (WHERE day = ?1),0) AS today,
        COALESCE(SUM(count),0) AS week FROM server_errors WHERE day >= ?2`, args: [today, weekStart] }),
      db.execute({ sql: `SELECT route, kind, message, SUM(count) AS count, MAX(last_at) AS last_at
        FROM server_errors WHERE day >= ? GROUP BY route, kind, message ORDER BY last_at DESC LIMIT 5`, args: [weekStart] }),
    ]);
    return {
      today: Number(totals.rows[0]?.today ?? 0),
      week: Number(totals.rows[0]?.week ?? 0),
      recent: recent.rows.map(row => ({
        route: String(row.route), kind: String(row.kind), message: String(row.message),
        count: Number(row.count), lastAt: String(row.last_at),
      })),
    };
  } catch {
    return null;
  }
}
