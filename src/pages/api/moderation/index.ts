import type { APIRoute } from 'astro';
import {listEditQueue} from '../../../server/article-edits';
import { listReviewQueue, ReviewDenied } from '../../../server/moderation-service';
import { requireAccount } from '../../../server/require-account';
import { database } from '../../../server/db';
import { jsonResult } from '../../../server/http';

export const prerender = false;
export const GET: APIRoute = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const articles = await listReviewQueue(database(), account);
    const edits=await listEditQueue(database(),account.id,account.role);
    return jsonResult(200, { articles,edits });
  } catch (error) {
    if (error instanceof ReviewDenied) return jsonResult(403, { error: error.message });
    return jsonResult(503, { error: 'Очередь модерации недоступна.' });
  }
};
