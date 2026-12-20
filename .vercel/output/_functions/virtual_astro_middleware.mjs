import { d as defineMiddleware, s as sequence } from './chunks/sequence_DKaz5dyz.mjs';
import 'piccolore';
import 'clsx';
import { g as getActiveAccount } from './chunks/account-service_DBtEK4io.mjs';
import { a as authEnabled, d as database } from './chunks/db_Cz0qkRGU.mjs';
import { s as sessionCookieValue } from './chunks/http_CjqZM27R.mjs';
import { r as recordServerError, d as describeFailure } from './chunks/error-log_7fAcnxrh.mjs';

const publicReadingPage = /^\/(?:archive(?:\/r\/[^/]+)?|authors|removal(?:\/appeal)?)?\/?$/;
const onRequest$1 = defineMiddleware(async ({ request, url, isPrerendered, routePattern }, next) => {
  if (!isPrerendered && request.method === "GET" && publicReadingPage.test(url.pathname) && authEnabled() && !/prefetch/i.test((request.headers.get("sec-purpose") ?? "") + " " + (request.headers.get("purpose") ?? ""))) {
    const token = sessionCookieValue(request);
    if (token) {
      try {
        await getActiveAccount(database(), token);
      } catch {
      }
    }
  }
  if (isPrerendered) return next();
  const record = (failure) => {
    try {
      return recordServerError(database(), describeFailure(routePattern, failure));
    } catch {
      return void 0;
    }
  };
  let response;
  try {
    response = await next();
  } catch (error) {
    await record(error);
    throw error;
  }
  if (response.status >= 500) await record(response.status);
  return response;
});

const onRequest = sequence(
	
	onRequest$1
	
);

export { onRequest };
