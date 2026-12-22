import type { APIRoute } from 'astro';
import { DRAFT_JSON_BYTES, getOwnArticle, updateDraft, ArticleValidationError, DraftNotEditableError, type DraftInput } from '../../../server/article-service';
import { database } from '../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../server/http';
import { requireAccount } from '../../../server/require-account';

export const prerender = false;
const isId = (id: string | undefined): id is string =>
  typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id);

export const GET: APIRoute = async ({ request, params }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!isId(params.id)) return jsonResult(404, { error: 'Публикация не найдена.' });
  try {
    const article = await getOwnArticle(database(), account.id, params.id);
    return article ? jsonResult(200, { article }) : jsonResult(404, { error: 'Публикация не найдена.' });
  } catch { return jsonResult(503, { error: 'Публикация временно недоступна.' }); }
};

export const PATCH: APIRoute = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!isId(params.id)) return jsonResult(404, { error: 'Публикация не найдена.' });
  const input = await readJsonObject(request, DRAFT_JSON_BYTES);
  if (!input) return jsonResult(400, { error: 'Неверный формат черновика.' });
  try {
    const article = await updateDraft(database(), account.id, params.id, input.version as number, input as unknown as DraftInput);
    return jsonResult(200, { article });
  } catch (error) {
    if (error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    if (error instanceof DraftNotEditableError) return jsonResult(409, { error: error.message });
    return jsonResult(503, { error: 'Не удалось изменить черновик.' });
  }
};
