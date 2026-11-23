/** Durable, atomic fixed-window throttling shared by all Vercel instances.
 * Never store raw client addresses or emails in the rate-limit table.
 */
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { Client } from '@libsql/client';

type RateStore = Pick<Client, 'execute'>;
export type RateScope = 'auth-register' | 'auth-login' | 'removal-intake';
export interface RatePolicy { limit: number; windowSeconds: number; }
export interface RateDecision { allowed: boolean; retryAfter: number; remaining: number; }
export const RATE_POLICIES: Record<RateScope, RatePolicy> = {
  'auth-register': { limit: 5, windowSeconds: 3600 },
  'auth-login': { limit: 20, windowSeconds: 900 },
  'removal-intake': { limit: 3, windowSeconds: 3600 },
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
): Promise<RateDecision> {
  if (!/^[0-9a-f]{64}$/.test(subjectHash) || !Number.isSafeInteger(policy.limit) ||
      policy.limit < 1 || !Number.isSafeInteger(policy.windowSeconds) ||
      policy.windowSeconds < 1 || !Number.isFinite(now.getTime())) throw new RateLimitConfigurationError();
  const instant = Math.floor(now.getTime() / 1000);
  const windowStart = Math.floor(instant / policy.windowSeconds) * policy.windowSeconds;
  const resetAt = windowStart + policy.windowSeconds;
  const bucket = scope + ':' + windowStart + ':' + subjectHash;
  const result = await db.execute({
    sql: `INSERT INTO rate_limit_buckets(bucket_key,hits,expires_at) VALUES(?,1,?)
      ON CONFLICT(bucket_key) DO UPDATE SET hits=hits+1
      RETURNING hits`,
    args: [bucket, resetAt],
  });
  const hits = Number(result.rows[0]?.hits);
  if (!Number.isSafeInteger(hits) || hits < 1) throw new RateLimitConfigurationError();
  return {
    allowed: hits <= policy.limit,
    retryAfter: hits <= policy.limit ? 0 : Math.max(1, resetAt-instant),
    remaining: Math.max(0, policy.limit-hits),
  };
}

/** One identity bucket per IP + endpoint. Fail closed before a costly action. */
export async function guardPublicWrite(
  db: RateStore, scope: RateScope, clientAddress: unknown,
  secret = process.env.ABUSE_HASH_KEY,
  now = new Date(),
): Promise<RateDecision> {
  const ip = validClientAddress(clientAddress);
  return consumeRateLimit(db,scope,hashedRateSubject(secret,ip),now);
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
