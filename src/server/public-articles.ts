/** Public article queries; author signatures follow explicitly linked profiles only. */
import type { Client } from '@libsql/client';

export interface PublishedArticle {
  rubricSlug: string | null;
  rubricLabel: string;
  id: string;
  title: string;
  author: string;
  body: string;
  sourceUrl: string | null;
  sourcePublishedAt: string | null;
  publishedAt: string;
}
const authorName = "CASE WHEN au.linked_user_id IS NOT NULL AND u.status='active' " +
  "AND p.hidden_by_staff_at IS NULL THEN coalesce(nullif(p.display_name,''),u.login) " +
  "ELSE a.attributed_author_name END";
const columns = 'a.rubric_slug, r.label AS rubric_label, a.id AS id,a.title AS title,' + authorName + ' AS attributed_author_name,' +
  'a.body AS body,a.source_url AS source_url,a.source_published_at AS source_published_at,a.published_at AS published_at';
const source = ' FROM articles a LEFT JOIN rubrics r ON r.slug=a.rubric_slug LEFT JOIN authors au ON au.id=a.author_id ' +
  'LEFT JOIN users u ON u.id=au.linked_user_id ' +
  'LEFT JOIN profiles p ON p.user_id=u.id ';
export const publicPredicate = "a.status = 'published' AND a.rights_verified_at IS NOT NULL " +
  'AND a.rights_verified_by IS NOT NULL AND a.published_at IS NOT NULL';

function project(row: Record<string, unknown>): PublishedArticle {
  return {
    rubricSlug: row.rubric_slug == null ? null : String(row.rubric_slug),
    rubricLabel: String(row.rubric_label ?? 'Без рубрики'),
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
  options: {rubric?: string; query?: string; year?: string; order?: 'new' | 'old'},
): Promise<PublishedArticle[]> {
  const query = options.query?.trim().slice(0,100) ?? '';
  const year = options.year && /^\d{4}$/.test(options.year) ? options.year : '';
  const args: string[] = [];
  let where = publicPredicate;
  if (options.rubric) { where += ' AND a.rubric_slug=?'; args.push(options.rubric); }
  if (query) {
    // SQLite LIKE only folds ASCII; parameterized GLOB classes match both
    // simple Unicode cases (including Ё) without a migration or client-side scan.
    const pattern = '*' + [...query].map(character => {
      const lower = character.toLocaleLowerCase('ru');
      const upper = character.toLocaleUpperCase('ru');
      if (lower !== upper && [...lower].length === 1 && [...upper].length === 1) {
        return '[' + lower + upper + ']';
      }
      return character === '*' || character === '?' || character === '[' ? '[' + character + ']' : character;
    }).join('') + '*';
    where += ' AND (a.title GLOB ? OR a.body GLOB ? OR (' + authorName + ') GLOB ?)';
    args.push(pattern,pattern,pattern);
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

export async function listRubrics(db: Pick<Client,'execute'>) {
  const result = await db.execute(`SELECT r.slug,r.label,count(a.id) AS total
    FROM rubrics r LEFT JOIN articles a ON a.rubric_slug=r.slug AND ${publicPredicate}
    GROUP BY r.slug,r.label,r.sort_order ORDER BY r.sort_order,r.slug`);
  return result.rows.map(row => ({slug: String(row.slug), label: String(row.label), count: Number(row.total)}));
}

export async function countPublishedArchive(db: Pick<Client,'execute'>) {
  const result = await db.execute(`SELECT COUNT(*) AS documents,
    COUNT(DISTINCT CASE
      WHEN au.linked_user_id IS NOT NULL THEN 'user:' || au.linked_user_id
      WHEN a.author_id IS NOT NULL THEN 'author:' || a.author_id
      ELSE 'signature:' || trim(a.attributed_author_name)
    END) AS authors FROM articles a LEFT JOIN authors au ON au.id = a.author_id
    WHERE ${publicPredicate}`);
  const row = result.rows[0];
  return { documents: Number(row?.documents ?? 0), authors: Number(row?.authors ?? 0) };
}
