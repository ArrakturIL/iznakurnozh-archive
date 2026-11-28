/** Public article queries; author signatures follow explicitly linked profiles only. */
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
const authorName = "CASE WHEN au.linked_user_id IS NOT NULL AND u.status='active' " +
  "THEN coalesce(nullif(CASE WHEN p.hidden_by_staff_at IS NULL THEN p.display_name END,''),u.login) ELSE a.attributed_author_name END";
const columns = 'a.id AS id,a.title AS title,' + authorName + ' AS attributed_author_name,' +
  'a.body AS body,a.source_url AS source_url,a.source_published_at AS source_published_at,a.published_at AS published_at';
const source = ' FROM articles a LEFT JOIN authors au ON au.id=a.author_id ' +
  'LEFT JOIN users u ON u.id=au.linked_user_id ' +
  'LEFT JOIN profiles p ON p.user_id=u.id ';
const publicPredicate = "a.status = 'published' AND a.rights_verified_at IS NOT NULL " +
  'AND a.rights_verified_by IS NOT NULL AND a.published_at IS NOT NULL';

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
    sql: 'SELECT ' + columns + source + ' WHERE ' + publicPredicate +
      ' ORDER BY a.published_at DESC, a.id DESC LIMIT ?',
    args: [count],
  });
  return res.rows.map(project);
}
export async function getPublishedArticle(
  db: Pick<Client,'execute'>, id: string,
): Promise<PublishedArticle | null> {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;
  const res = await db.execute({
    sql: 'SELECT ' + columns + source + ' WHERE a.id=? AND ' + publicPredicate + ' LIMIT 1',
    args: [id],
  });
  return res.rows[0] ? project(res.rows[0]) : null;
}
export async function searchPublishedArticles(
  db: Pick<Client,'execute'>,
  options: {query?: string; year?: string; order?: 'new' | 'old'},
): Promise<PublishedArticle[]> {
  const query = options.query?.trim().slice(0,100) ?? '';
  const year = options.year && /^\d{4}$/.test(options.year) ? options.year : '';
  const args: string[] = [];
  let where = publicPredicate;
  if (query) {
    const escapeLike = (text: string) => text.replaceAll('\\','\\\\')
      .replaceAll('%','\\%').replaceAll('_','\\_');
    const raw = '%' + escapeLike(query) + '%';
    const lower = '%' + escapeLike(query.toLocaleLowerCase('ru')) + '%';
    // libSQL lower() only folds ASCII; preserve exact-case Unicode matches too.
    where += " AND ((lower(a.title) LIKE ? ESCAPE '\\' OR a.title LIKE ? ESCAPE '\\') OR " +
      "(lower(a.body) LIKE ? ESCAPE '\\' OR a.body LIKE ? ESCAPE '\\') OR " +
      "(lower(" + authorName + ") LIKE ? ESCAPE '\\' OR (" + authorName + ") LIKE ? ESCAPE '\\'))";
    args.push(lower,raw,lower,raw,lower,raw);
  }
  if (year) {
    where += ' AND substr(coalesce(a.source_published_at,a.published_at),1,4)=?';
    args.push(year);
  }
  const order = options.order === 'old' ? 'ASC' : 'DESC';
  const res = await db.execute({
    sql: 'SELECT ' + columns + source + ' WHERE ' + where +
      ' ORDER BY a.published_at ' + order + ', a.id ' + order + ' LIMIT 100',
    args,
  });
  return res.rows.map(project);
}
export function publicArchiveEnabled(): boolean {
  return process.env.PUBLIC_ARCHIVE_ENABLED === 'true' &&
    process.env.TAKEDOWN_ENABLED === 'true' &&
    process.env.AUTH_ENABLED === 'true';
}
