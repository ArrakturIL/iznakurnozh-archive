import type { APIRoute } from 'astro';
import { DRAFT_JSON_BYTES, createDraft, listOwnArticles, ArticleValidationError, type DraftInput } from '../../../server/article-service';
import { database } from '../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../server/http';
import { requireAccount } from '../../../server/require-account';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const articles = await listOwnArticles(database(), account.id);
    return jsonResult(200, { articles });
  } catch {
    return jsonResult(503, { error: 'Черновики временно недоступны.' });
  }
};

export const POST: APIRoute = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: 'Запрос отклонён.' });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request, DRAFT_JSON_BYTES);
  if (!input) return jsonResult(400, { error: 'Неверный формат черновика.' });
  try {
    const article = await createDraft(database(), account.id, input as unknown as DraftInput);
    return jsonResult(201, { article });
  } catch (error) {
    if (error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    return jsonResult(503, { error: 'Не удалось сохранить черновик.' });
  }
};
