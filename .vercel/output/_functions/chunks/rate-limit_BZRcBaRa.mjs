import { createHmac, randomInt } from 'node:crypto';
import { isIP } from 'node:net';

const RATE_POLICIES = {
  "auth-register": { limit: 5, windowSeconds: 3600 },
  "auth-login": { limit: 20, windowSeconds: 900 },
  "removal-intake": { limit: 3, windowSeconds: 3600 },
  "removal-lookup": { limit: 20, windowSeconds: 3600 },
  "removal-appeal": { limit: 3, windowSeconds: 3600 },
  "profile-update": { limit: 30, windowSeconds: 3600 },
  "profile-email": { limit: 20, windowSeconds: 3600 },
  "media-upload": { limit: 30, windowSeconds: 3600 },
  // Bulk photo upload from an import: superuser only, one request per photo.
  "import-media": { limit: 400, windowSeconds: 3600 },
  "author-claim": { limit: 300, windowSeconds: 3600 },
  "contact-intake": { limit: 5, windowSeconds: 3600 }
};
class RateLimitConfigurationError extends Error {
  constructor() {
    super("Rate limiting is not configured or trusted client address is missing.");
  }
}
function validClientAddress(address) {
  if (typeof address !== "string" || !isIP(address.trim())) throw new RateLimitConfigurationError();
  return address.trim().toLowerCase();
}
function hashedRateSubject(secret, subject) {
  if (!secret || secret.length < 32) throw new RateLimitConfigurationError();
  return createHmac("sha256", secret).update(subject, "utf8").digest("hex");
}
async function consumeRateLimit(db, scope, subjectHash, now = /* @__PURE__ */ new Date(), policy = RATE_POLICIES[scope]) {
  if (!/^[0-9a-f]{64}$/.test(subjectHash) || !Number.isSafeInteger(policy.limit) || policy.limit < 1 || !Number.isSafeInteger(policy.windowSeconds) || policy.windowSeconds < 1 || !Number.isFinite(now.getTime())) throw new RateLimitConfigurationError();
  const instant = Math.floor(now.getTime() / 1e3);
  const windowStart = Math.floor(instant / policy.windowSeconds) * policy.windowSeconds;
  const resetAt = windowStart + policy.windowSeconds;
  const bucket = scope + ":" + windowStart + ":" + subjectHash;
  const result = await db.execute({
    sql: `INSERT INTO rate_limit_buckets(bucket_key,hits,expires_at) VALUES(?,1,?)
      ON CONFLICT(bucket_key) DO UPDATE SET hits=hits+1
      RETURNING hits`,
    args: [bucket, resetAt]
  });
  const hits = Number(result.rows[0]?.hits);
  if (!Number.isSafeInteger(hits) || hits < 1) throw new RateLimitConfigurationError();
  return {
    allowed: hits <= policy.limit,
    retryAfter: hits <= policy.limit ? 0 : Math.max(1, resetAt - instant),
    remaining: Math.max(0, policy.limit - hits)
  };
}
async function cleanupExpiredRateLimits(db, now = /* @__PURE__ */ new Date(), batchSize = 100) {
  if (!Number.isFinite(now.getTime()) || !Number.isSafeInteger(batchSize) || batchSize < 1 || batchSize > 500) throw new RateLimitConfigurationError();
  const result = await db.execute({
    sql: `DELETE FROM rate_limit_buckets WHERE bucket_key IN (
      SELECT bucket_key FROM rate_limit_buckets WHERE expires_at <= ?
      ORDER BY expires_at ASC LIMIT ?
    )`,
    args: [Math.floor(now.getTime() / 1e3), batchSize]
  });
  return result.rowsAffected;
}
async function guardPublicWrite(db, scope, clientAddress, secret = process.env.ABUSE_HASH_KEY, now = /* @__PURE__ */ new Date()) {
  const ip = validClientAddress(clientAddress);
  const result = await consumeRateLimit(db, scope, hashedRateSubject(secret, ip), now);
  if (randomInt(64) === 0) await cleanupExpiredRateLimits(db, now).catch(() => {
  });
  return result;
}
function throttledResponse(retryAfter) {
  const response = new Response(JSON.stringify({ error: "Слишком много запросов. Повтори попытку позже." }), {
    status: 429,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Retry-After": String(Math.max(1, Math.ceil(retryAfter))),
      "Vary": "Cookie"
    }
  });
  return response;
}

export { consumeRateLimit as c, guardPublicWrite as g, hashedRateSubject as h, throttledResponse as t };
