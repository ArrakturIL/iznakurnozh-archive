/** Public-only article reads. Never select private author contact, drafts or review notes. */
import type { Client } from '@libsql/client';

export interface PublishedArticle {
  id: string;
  title: string;
  author: string;
  body: string;
  sourceUrl: string | null;
  sourcePublishedAt: string | null;
  publishedAt: string;
}

const columns = 'id, title, attributed_author_name, body, source_url, source_published_at, published_at';
const publicPredicate = "status = 'published' AND rights_verified_at IS NOT NULL AND rights_verified_by IS NOT NULL AND published_at IS NOT NULL";

function project(row: Record<string, unknown>): PublishedArticle {
  return {
    id: String(row.id), title: String(row.title),
    author: String(row.attributed_author_name), body: String(row.body),
    sourceUrl: row.source_url === null ? null : String(row.source_url),
    sourcePublishedAt: row.source_published_at === null ? null : String(row.source_published_at),
    publishedAt: String(row.published_at),
  };
}

export async function listPublishedArticles(
  db: Pick<Client,'execute'>, limit = 100,
): Promise<PublishedArticle[]> {
  const count = Number.isSafeInteger(limit) ? Math.min(Math.max(limit,1),100) : 100;
  const res = await db.execute({
    sql: `SELECT ${columns} FROM articles WHERE ${publicPredicate} ORDER BY published_at DESC, id DESC LIMIT ?`,
    args: [count],
  });
  return res.rows.map(project);
}

export async function getPublishedArticle(
  db: Pick<Client,'execute'>, id: string,
): Promise<PublishedArticle | null> {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;
  const res = await db.execute({
    sql: `SELECT ${columns} FROM articles WHERE id = ? AND ${publicPredicate} LIMIT 1`,
    args: [id],
  });
  return res.rows[0] ? project(res.rows[0]) : null;
}

export function publicArchiveEnabled(): boolean {
  return process.env.PUBLIC_ARCHIVE_ENABLED === 'true';
}
