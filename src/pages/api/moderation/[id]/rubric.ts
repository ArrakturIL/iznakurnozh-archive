import type {APIRoute} from 'astro';
import {changeArticleRubric} from '../../../../server/rubric-review';
import {ArticleValidationError} from '../../../../server/article-service';
import {ReviewDenied,ReviewConflict} from '../../../../server/moderation-service';
import {database} from '../../../../server/db';
import {requireAccount} from '../../../../server/require-account';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../server/http';

export const prerender = false;
export const POST: APIRoute = async ({request,params}) => {
  if (!validWriteOrigin(request)) return jsonResult(403,{error:'Запрос отклонён.'});
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request,1024);
  if (!params.id || typeof input?.version !== 'number' || !Number.isSafeInteger(input.version))
    return jsonResult(400,{error:'Проверь версию карточки.'});
  try {
    await changeArticleRubric(database(),account.id,params.id,input.version,input.rubricSlug);
    return jsonResult(200,{ok:true});
  } catch (error) {
    if (error instanceof ReviewDenied) return jsonResult(403,{error:error.message});
    if (error instanceof ReviewConflict) return jsonResult(409,{error:error.message});
    if (error instanceof ArticleValidationError) return jsonResult(400,{error:error.message});
    return jsonResult(503,{error:'Не удалось изменить рубрику.'});
  }
};
