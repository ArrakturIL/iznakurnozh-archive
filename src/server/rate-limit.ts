/** Durable, atomic fixed-window throttling shared by all Vercel instances.
 * Never store raw client addresses or emails in the rate-limit table.
 */
import { createHmac, randomInt } from 'node:crypto';
import { isIP } from 'node:net';
import type { Client } from '@libsql/client';

type RateStore = Pick<Client, 'execute'>;
export type RateScope = 'auth-register' | 'auth-login' | 'removal-intake' | 'removal-lookup' | 'removal-appeal' | 'profile-update' | 'profile-email' | 'media-upload' | 'import-media' | 'author-claim' | 'facebook-profile-share' | 'contact-intake';
export interface RatePolicy { limit: number; windowSeconds: number; }
export interface RateDecision { allowed: boolean; retryAfter: number; remaining: number; }
export const RATE_POLICIES: Record<RateScope, RatePolicy> = {
  'auth-register': { limit: 5, windowSeconds: 3600 },
  'auth-login': { limit: 20, windowSeconds: 900 },
  'removal-intake': { limit: 3, windowSeconds: 3600 },
  'removal-lookup': { limit: 20, windowSeconds: 3600 },
  'removal-appeal': { limit: 3, windowSeconds: 3600 },
  'profile-update': { limit: 30, windowSeconds: 3600 },
  'profile-email': { limit: 20, windowSeconds: 3600 },
  'media-upload': {limit:30,windowSeconds:3600},
  // Bulk photo upload from an import: superuser only, one request per photo.
  'import-media': {limit:400,windowSeconds:3600},
  'author-claim': {limit:300,windowSeconds:3600},
  'facebook-profile-share': {limit:6,windowSeconds:3600},
  'contact-intake': {limit:5,windowSeconds:3600},
};

export class RateLimitConfigurationError extends Error {
  constructor() { super('Rate limiting is not configured or trusted client address is missing.'); }
}

/** Use adapter-provided clientAddress, NOT a request's arbitrary X-Forwarded-For. */
export function validClientAddress(address: unknown): string {
  if (typeof address !== 'string' || !isIP(address.trim())) throw new RateLimitConfigurationError();
  return address.trim().toLowerCase();
}

/** Must be a secret independent from cookie/session signing; never log or persist it. */
export function hashedRateSubject(secret: string | undefined, subject: string): string {
  if (!secret || secret.length < 32) throw new RateLimitConfigurationError();
  return createHmac('sha256', secret).update(subject, 'utf8').digest('hex');
}

/** A single SQL UPSERT is atomic even when multiple serverless instances race. */
export async function consumeRateLimit(
  db: RateStore, scope: RateScope, subjectHash: string, now = new Date(),
  policy: RatePolicy = RATE_POLICIES[scope],
  cost = 1,
): Promise<RateDecision> {
  if (!/^[0-9a-f]{64}$/.test(subjectHash) || !Number.isSafeInteger(policy.limit) ||
      policy.limit < 1 || !Number.isSafeInteger(policy.windowSeconds) ||
      policy.windowSeconds < 1 || !Number.isSafeInteger(cost) || cost < 1 || cost > policy.limit || !Number.isFinite(now.getTime())) throw new RateLimitConfigurationError();
  const instant = Math.floor(now.getTime() / 1000);
  const windowStart = Math.floor(instant / policy.windowSeconds) * policy.windowSeconds;
  const resetAt = windowStart + policy.windowSeconds;
  const bucket = scope + ':' + windowStart + ':' + subjectHash;
  const result = await db.execute({
    sql: `INSERT INTO rate_limit_buckets(bucket_key,hits,expires_at) VALUES(?,?,?)
      ON CONFLICT(bucket_key) DO UPDATE SET hits=hits+excluded.hits
      RETURNING hits`,
    args: [bucket, cost, resetAt],
  });
  const hits = Number(result.rows[0]?.hits);
  if (!Number.isSafeInteger(hits) || hits < 1) throw new RateLimitConfigurationError();
  return {
    allowed: hits <= policy.limit,
    retryAfter: hits <= policy.limit ? 0 : Math.max(1, resetAt-instant),
    remaining: Math.max(0, policy.limit-hits),
  };
}

/** Bounded opportunistic expiry sweep, without cron or an unbounded table scan.
 * Does not touch non-expired buckets; a failed sweep never turns an allowed
 * user request into a second write. The next sampled request retries it.
 */
export async function cleanupExpiredRateLimits(
  db: RateStore, now = new Date(), batchSize = 100,
): Promise<number> {
  if (!Number.isFinite(now.getTime()) || !Number.isSafeInteger(batchSize) ||
      batchSize < 1 || batchSize > 500) throw new RateLimitConfigurationError();
  const result = await db.execute({
    sql: `DELETE FROM rate_limit_buckets WHERE bucket_key IN (
      SELECT bucket_key FROM rate_limit_buckets WHERE expires_at <= ?
      ORDER BY expires_at ASC LIMIT ?
    )`,
    args: [Math.floor(now.getTime()/1000), batchSize],
  });
  return result.rowsAffected;
}

/** One identity bucket per IP + endpoint. Fail closed before a costly action. */
export async function guardPublicWrite(
  db: RateStore, scope: RateScope, clientAddress: unknown,
  secret = process.env.ABUSE_HASH_KEY,
  now = new Date(),
): Promise<RateDecision> {
  const ip = validClientAddress(clientAddress);
  const result = await consumeRateLimit(db,scope,hashedRateSubject(secret,ip),now);
  // At most one bounded cleanup attempt in 64 requests; no scheduled jobs.
  if (randomInt(64) === 0) await cleanupExpiredRateLimits(db,now).catch(()=>{});
  return result;
}

export function throttledResponse(retryAfter: number): Response {
  const response = new Response(JSON.stringify({error:'Слишком много запросов. Повтори попытку позже.'}), {
    status:429,
    headers:{
      'Content-Type':'application/json; charset=utf-8',
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',
      'Retry-After':String(Math.max(1,Math.ceil(retryAfter))),
      'Vary':'Cookie',
    },
  });
  return response;
}
