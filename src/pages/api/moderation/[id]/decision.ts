import {reviewEdit} from '../../../../server/article-edits';
import {ArticleValidationError} from '../../../../server/article-service';
import {purgeArticleMediaCache} from '../../../../server/media-cache';
import type { APIRoute } from 'astro';
import { reviewArticle, ReviewDenied, ReviewConflict, ReviewValidationError, type ReviewAction } from '../../../../server/moderation-service';
import { requireAccount } from '../../../../server/require-account';
import { database } from '../../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../../server/http';

export const prerender = false;
const actions = ['take','changes_requested','rejected','approved','hidden'] as const;
export const POST: APIRoute = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[a-f0-9-]{36}$/i.test(params.id)) return jsonResult(404, { error: 'Статья не найдена.' });
  const body = await readJsonObject(request, 4096);
  if (!body || typeof body.action !== 'string' || !actions.includes(body.action as ReviewAction) ||
      typeof body.version !== 'number' || typeof body.reason !== 'string')
    return jsonResult(400, { error: 'Неверные параметры решения.' });
  try {
    if(body.edit===true){const result=await reviewEdit(database(),account.id,params.id,body.version,body.action as ReviewAction,body.reason,body.rightsConfirmed===true);if(body.action==='approved')await purgeArticleMediaCache(result.articleId);return jsonResult(200,{article:result});}
    const result = await reviewArticle(database(), account.id, params.id, body.version, body.action as ReviewAction, body.reason, body.rightsConfirmed === true);
    if(body.action==='hidden')await purgeArticleMediaCache(params.id);
    return jsonResult(200, { article: result });
  } catch (error) {
    if (error instanceof ReviewDenied) return jsonResult(403, { error: error.message });
    if (error instanceof ReviewConflict) return jsonResult(409, { error: error.message });
    if (error instanceof ReviewValidationError || error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    return jsonResult(503, { error: 'Решение временно недоступно.' });
  }
};
