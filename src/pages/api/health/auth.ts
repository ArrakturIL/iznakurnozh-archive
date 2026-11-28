import type { APIRoute } from 'astro';
import { isIP } from 'node:net';
import { database } from '../../../server/db';

// Temporary, read-only production troubleshooting endpoint. No credentials,
// IP values or database records leave the server. Remove after diagnosis.
export const prerender = false;
export const GET: APIRoute = async ({ clientAddress }) => {
  let db: 'ok' | 'unavailable' = 'unavailable';
  let errorCode: string | null = null;
  try {
    await database().execute('SELECT 1');
    db = 'ok';
  } catch (error) {
    // Only a stable error code, never an error message (which may contain URLs).
    const code = (error as { code?: unknown })?.code;
    errorCode = typeof code === 'string' && /^[A-Z0-9_]{2,60}$/.test(code)
      ? code : 'DB_CONNECTION_FAILURE';
  }
  const payload = {
    db,
    errorCode,
    clientAddressValid: typeof clientAddress === 'string' && isIP(clientAddress.trim()) !== 0,
    rateSecretValid: (process.env.ABUSE_HASH_KEY?.length ?? 0) >= 32,
  };
  return new Response(JSON.stringify(payload), {
    status: db === 'ok' && payload.clientAddressValid && payload.rateSecretValid ? 200 : 503,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
};
