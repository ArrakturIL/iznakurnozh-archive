/** Only import this module in Astro server routes. No credentials enter the bundle. */
import { createClient, type Client } from '@libsql/client';

let client: Client | undefined;

export function database(): Client {
  if (client) return client;
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) throw new Error('Database is not configured');
  const parsed = new URL(url.replace(/^libsql:/, 'https:'));
  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.turso.io') ||
      parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Invalid Turso database endpoint');
  }
  client = createClient({ url, authToken });
  return client;
}

/** Explicit opt-in; no public authentication until owner approves the rollout. */
export function authEnabled(): boolean {
  return process.env.AUTH_ENABLED === 'true';
}
