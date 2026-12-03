import { defineMiddleware } from 'astro:middleware';
import { getActiveAccount } from './server/account-service';
import { authEnabled, database } from './server/db';
import { sessionCookieValue } from './server/http';

// These pages don't resolve a session themselves. Routes that already do so
// record activity in that lookup; assets, health, bots and guests need no lookup.
const publicReadingPage = /^\/(?:archive(?:\/r\/[^/]+)?|authors|removal(?:\/appeal)?)?\/?$/;
export const onRequest = defineMiddleware(async ({ request, url, isPrerendered }, next) => {
  if (!isPrerendered && request.method === 'GET' && publicReadingPage.test(url.pathname) && authEnabled() &&
      !/prefetch/i.test((request.headers.get('sec-purpose') ?? '') + ' ' + (request.headers.get('purpose') ?? ''))) {
    const token = sessionCookieValue(request);
    if (token) {
      try { await getActiveAccount(database(), token); }
      catch { /* Reading the public archive must not depend on activity recording. */ }
    }
  }
  return next();
});
