import { defineMiddleware } from 'astro:middleware';
import { getActiveAccount } from './server/account-service';
import { authEnabled, database } from './server/db';
import { sessionCookieValue } from './server/http';
import { describeFailure, recordServerError } from './server/error-log';
import { isCountedPage, readVisitTotals, visitTotalsFor } from './server/visit-counter';

// These pages don't resolve a session themselves. Routes that already do so
// record activity in that lookup; assets, health, bots and guests need no lookup.
const publicReadingPage = /^\/(?:archive(?:\/r\/[^/]+)?|authors|removal(?:\/appeal)?)?\/?$/;
export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url, isPrerendered, routePattern, locals } = context;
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
  // Counting runs alongside rendering; the footer awaits it, so the number includes this view.
  let visits: ReturnType<typeof visitTotalsFor> | undefined;
  try {
    const db = database();
    if (request.method === 'GET' && isCountedPage(url.pathname)) {
      visits = visitTotalsFor(db, request, url.pathname, () => context.clientAddress);
      locals.visits = () => visits!;
    } else {
      let read: ReturnType<typeof readVisitTotals> | undefined;
      locals.visits = () => (read ??= readVisitTotals(db));
    }
  } catch { /* No database configured: the footer shows no counter. */ }
  let response: Response;
  try { response = await next(); }
  catch (error) { await record(error); throw error; }
  if (response.status >= 500) await record(response.status);
  // A page that streamed without its footer must still finish the write before the function ends.
  await visits;
  return response;
});
