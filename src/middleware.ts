import { defineMiddleware } from 'astro:middleware';
import { getActiveAccount } from './server/account-service';
import { authEnabled, database } from './server/db';
import { sessionCookieValue } from './server/http';
import { describeFailure, recordServerError } from './server/error-log';

// These pages don't resolve a session themselves. Routes that already do so
// record activity in that lookup; assets, health, bots and guests need no lookup.
const publicReadingPage = /^\/(?:archive(?:\/r\/[^/]+)?|authors|removal(?:\/appeal)?)?\/?$/;
export const onRequest = defineMiddleware(async ({ request, url, isPrerendered, routePattern }, next) => {
  if (!isPrerendered && request.method === 'GET' && publicReadingPage.test(url.pathname) && authEnabled() &&
      !/prefetch/i.test((request.headers.get('sec-purpose') ?? '') + ' ' + (request.headers.get('purpose') ?? ''))) {
    const token = sessionCookieValue(request);
    if (token) {
      try { await getActiveAccount(database(), token); }
      catch { /* Reading the public archive must not depend on activity recording. */ }
    }
  }
  if (isPrerendered) return next();
  // Route pattern, not the URL: `/archive/p/[id]` stays one row whatever ids bots try.
  const record = (failure: unknown) => {
    try { return recordServerError(database(), describeFailure(routePattern, failure)); }
    catch { return undefined; } // No database configured: nothing to record into.
  };
  let response: Response;
  try { response = await next(); }
  catch (error) { await record(error); throw error; }
  if (response.status >= 500) await record(response.status);
  return response;
});
