/** Visitor counter: no cookies, no raw IP or user agent stored, never throws into the request path. */
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { Client } from '@libsql/client';

type Store = Pick<Client, 'execute' | 'batch'>;
export type VisitTotals = { today: { visitors: number; views: number }; total: { visitors: number; views: number } };
export type VisitDay = { day: string; visitors: number; views: number };
export type VisitReport = VisitTotals & { days: VisitDay[] };

/** Public reading pages only: the cabinet, API, media, dev and service routes are not visits. */
const COUNTED = /^\/(?:archive(?:\/(?:r|p)\/[^/]+)?|authors(?:\/[^/]+)?|about|contact|removal)?\/?$/;
/** Crawlers, link previews, monitors and scripted clients. A missing user agent is not a person either. */
const AUTOMATED = /bot|crawl|spider|slurp|archiver|facebookexternalhit|facebot|embedly|preview|whatsapp|telegram|vkshare|headless|lighthouse|pagespeed|pingdom|uptime|monitor|curl|wget|python|httpclient|okhttp|go-http|java\/|node-fetch|axios|undici|scrapy|feed/i;

export function isCountedPage(pathname: string): boolean { return COUNTED.test(pathname); }
export function isAutomated(userAgent: string | null): boolean { return !userAgent?.trim() || AUTOMATED.test(userAgent); }
const isPrefetch = (headers: Headers) =>
  /prefetch|prerender/i.test((headers.get('sec-purpose') ?? '') + ' ' + (headers.get('purpose') ?? ''));

/** A person opening a public page for real: GET, not a prefetch, not a bot. */
export function isCountedRequest(request: Request, pathname: string): boolean {
  return request.method === 'GET' && isCountedPage(pathname) && !isPrefetch(request.headers) &&
    !isAutomated(request.headers.get('user-agent'));
}

/** Same person, same UTC day → same subject; the day is part of the input, so subjects never link across days. */
export function visitorSubject(secret: string | undefined, day: string, ip: unknown, userAgent: string): string | null {
  if (!secret || secret.length < 32 || typeof ip !== 'string' || !isIP(ip.trim())) return null;
  return createHmac('sha256', secret).update(['visit', day, ip.trim().toLowerCase(), userAgent].join('\u0000'), 'utf8').digest('hex');
}

const num = (value: unknown) => { const n = Number(value ?? 0); return Number.isSafeInteger(n) && n >= 0 ? n : 0; };
function totalsOf(rows: { period?: unknown; visitors?: unknown; views?: unknown }[], day: string): VisitTotals {
  const pick = (period: string) => {
    const row = rows.find(r => r.period === period);
    return { visitors: num(row?.visitors), views: num(row?.views) };
  };
  return { today: pick(day), total: pick('total') };
}

export type CounterState = { prunedDay: string | null };
export const createCounterState = (): CounterState => ({ prunedDay: null });
const instanceState = createCounterState();

/**
 * Counts one view (and a visitor, if this subject is new today) in a single round trip and returns the
 * counters including it. `subject === null` (no key or no trusted address) only reads.
 * Returns null when the table is missing or the database is unavailable.
 */
export async function countVisit(
  db: Store, subject: string | null, now = new Date(), state = instanceState,
): Promise<VisitTotals | null> {
  const day = now.toISOString().slice(0, 10);
  try {
    if (subject === null || !/^[0-9a-f]{64}$/.test(subject)) return await readVisitTotals(db, now);
    // One transaction, one round trip. `changes()` is 1 only when the subject is new today (the first
    // statement inserted it) and 0 on a repeat view, so the visitor count grows once per person per day.
    const [, counts] = await db.batch([
      { sql: 'INSERT INTO visit_seen(day,subject) VALUES(?,?) ON CONFLICT DO NOTHING', args: [day, subject] },
      { sql: `INSERT INTO visit_counts(period,visitors,views) VALUES(?1,changes(),1),('total',changes(),1)
          ON CONFLICT(period) DO UPDATE SET visitors=visitors+excluded.visitors, views=views+1
          RETURNING period, visitors, views`, args: [day] },
    ], 'write');
    const rows = counts.rows as unknown as { period: unknown; visitors: unknown; views: unknown }[];
    if (state.prunedDay !== day) {
      state.prunedDay = day;
      // Yesterday's subjects are useless and the only per-person data here: drop them once a day per instance.
      await db.execute({ sql: 'DELETE FROM visit_seen WHERE day < ?', args: [day] }).catch(() => { state.prunedDay = null; });
    }
    return totalsOf(rows, day);
  } catch {
    return null;
  }
}

export async function readVisitTotals(db: Pick<Client, 'execute'>, now = new Date()): Promise<VisitTotals | null> {
  const day = now.toISOString().slice(0, 10);
  try {
    const result = await db.execute({
      sql: `SELECT period, visitors, views FROM visit_counts WHERE period IN (?,'total')`, args: [day],
    });
    return totalsOf(result.rows as unknown as { period: unknown; visitors: unknown; views: unknown }[], day);
  } catch {
    return null;
  }
}

/** Owner's view: today, all time and the last `days` UTC days (zero days included). */
export async function readVisitReport(db: Pick<Client, 'execute'>, now = new Date(), days = 14): Promise<VisitReport | null> {
  const totals = await readVisitTotals(db, now);
  if (!totals) return null;
  const list = Array.from({ length: days }, (_, i) => new Date(+now - i * 86_400_000).toISOString().slice(0, 10));
  try {
    const result = await db.execute({
      sql: `SELECT period, visitors, views FROM visit_counts WHERE period >= ? AND period <> 'total'`,
      args: [list[list.length - 1]],
    });
    const byDay = new Map(result.rows.map(row => [String(row.period), row]));
    return {
      ...totals,
      days: list.map(day => ({ day, visitors: num(byDay.get(day)?.visitors), views: num(byDay.get(day)?.views) })),
    };
  } catch {
    return null;
  }
}

/** Middleware entry: counts a real person's view of a public page, otherwise only reads the counters. */
export function visitTotalsFor(
  db: Store, request: Request, pathname: string, clientAddress: () => unknown,
  secret = process.env.ABUSE_HASH_KEY, now = new Date(), state = instanceState,
): Promise<VisitTotals | null> {
  let subject: string | null = null;
  if (isCountedRequest(request, pathname)) {
    let ip: unknown = null;
    try { ip = clientAddress(); } catch { /* No trusted address from the adapter: read only. */ }
    subject = visitorSubject(secret, now.toISOString().slice(0, 10), ip, request.headers.get('user-agent') ?? '');
  }
  return countVisit(db, subject, now, state);
}
