import type { APIRoute } from 'astro';
import { submitArticle, ArticleValidationError, DraftNotEditableError } from '../../../../server/article-service';
import { database } from '../../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../../server/http';
import { requireAccount } from '../../../../server/require-account';

export const prerender = false;

export const POST: APIRoute = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[a-f0-9-]{36}$/i.test(params.id))
    return jsonResult(404, { error: 'Публикация не найдена.' });
  const input = await readJsonObject(request, 1024);
  if (!input) return jsonResult(400, { error: 'Неверный формат запроса.' });
  try {
    const article = await submitArticle(database(), account.id, params.id, input.version as number);
    return jsonResult(200, { article });
  } catch (error) {
    if (error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    if (error instanceof DraftNotEditableError) return jsonResult(409, { error: error.message });
    return jsonResult(503, { error: 'Не удалось отправить статью.' });
  }
};
