/** Public article queries; author signatures follow explicitly linked profiles only. */
import type { Client } from '@libsql/client';
import { referencedMedia, resolveMediaRef } from '../lib/media.ts';

export interface PublishedArticle {
  rubricSlug: string | null;
  rubricLabel: string;
  id: string;
  title: string;
  subtitle: string | null;
  author: string;
  body: string;
  sourceUrl: string | null;
  sourcePublishedAt: string | null;
  publishedAt: string;
  /** Lists only: the first photo the text shows, and how many photos it shows. */
  cover?: ArticleCover | null;
  photoCount?: number;
}
export interface ArticleCover { sha: string; width: number; height: number; alt: string }
const authorName = "CASE WHEN au.linked_user_id IS NOT NULL AND u.status='active' " +
  "AND p.hidden_by_staff_at IS NULL THEN coalesce(nullif(p.display_name,''),u.login) " +
  "ELSE a.attributed_author_name END";
const columns = 'a.rubric_slug, r.label AS rubric_label, a.id AS id,a.title AS title,a.subtitle AS subtitle,' + authorName + ' AS attributed_author_name,' +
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
    subtitle: row.subtitle == null ? null : String(row.subtitle),
    author: String(row.attributed_author_name), body: String(row.body),
    sourceUrl: row.source_url === null ? null : String(row.source_url),
    sourcePublishedAt: row.source_published_at === null ? null : String(row.source_published_at),
    publishedAt: String(row.published_at),
  };
}
/**
 * Cover = the first photo the published text actually shows (same rule as public media serving:
 * live, not part of a pending edit, referenced by a mark). Pictures never become visible by being listed.
 */
export async function withCovers(db: Pick<Client,'execute'>, articles: PublishedArticle[]): Promise<PublishedArticle[]> {
  if (!articles.length) return articles;
  const res = await db.execute({
    sql: `SELECT id,article_id,seq,sha256,width,height,alt FROM media_files
      WHERE deleted_at IS NULL AND pending_edit_id IS NULL AND article_id IN (${articles.map(() => '?').join(',')})`,
    args: articles.map(a => a.id),
  });
  const byArticle = new Map<string, {id:string;seq:number;sha:string;width:number;height:number;alt:string}[]>();
  for (const row of res.rows) {
    const list = byArticle.get(String(row.article_id)) ?? [];
    list.push({id:String(row.id),seq:Number(row.seq),sha:String(row.sha256),width:Number(row.width),height:Number(row.height),alt:String(row.alt ?? '')});
    byArticle.set(String(row.article_id), list);
  }
  return articles.map(article => {
    const items = byArticle.get(article.id) ?? [];
    const shown: typeof items = [];
    for (const ref of referencedMedia(article.body)) {
      const item = resolveMediaRef(ref, items);
      if (item && !shown.includes(item)) shown.push(item);
    }
    const first = shown[0];
    return {...article, photoCount: shown.length, cover: first ? {sha:first.sha,width:first.width,height:first.height,alt:first.alt} : null};
  });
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
type SearchOptions = {rubric?: string; query?: string; year?: string; order?: 'new' | 'old'; dateBy?: 'original' | 'intake'};
function searchWhere(options: SearchOptions): {where: string; args: string[]} {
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
    where += ' AND (a.title GLOB ? OR a.subtitle GLOB ? OR a.body GLOB ? OR (' + authorName + ') GLOB ?)';
    args.push(pattern,pattern,pattern,pattern);
  }
  if (year) {
    where += ' AND substr(coalesce(a.source_published_at,a.published_at),1,4)=?';
    args.push(year);
  }
  return {where, args};
}
async function searchRows(db: Pick<Client,'execute'>, options: SearchOptions, limit: number, offset: number) {
  const {where, args} = searchWhere(options);
  const order = options.order === 'old' ? 'ASC' : 'DESC';
  const date = options.dateBy === 'original'
    ? 'coalesce(a.source_published_at,a.published_at)'
    : 'a.published_at';
  const res = await db.execute({
    sql: 'SELECT ' + columns + source + ' WHERE ' + where +
      ' ORDER BY ' + date + ' ' + order + ', a.id ' + order + ' LIMIT ? OFFSET ?',
    args: [...args, limit, offset],
  });
  return res.rows.map(project);
}
export async function searchPublishedArticles(
  db: Pick<Client,'execute'>,
  options: SearchOptions,
): Promise<PublishedArticle[]> {
  return searchRows(db, options, 100, 0);
}

/** Cards per catalogue page: divides evenly into the 1-, 2-, 3- and 4-column grids. */
export const ARCHIVE_PAGE_SIZE = 24;
export interface ArchivePage { articles: PublishedArticle[]; total: number; page: number; pages: number }
/**
 * One catalogue page of the filtered public archive. Every matching article is reachable:
 * the total is counted, not capped. A page past the end shows the last page.
 */
export async function searchPublishedArchivePage(
  db: Pick<Client,'execute'>,
  options: SearchOptions & {page?: number},
  perPage = ARCHIVE_PAGE_SIZE,
): Promise<ArchivePage> {
  const {where, args} = searchWhere(options);
  const counted = await db.execute({sql: 'SELECT COUNT(*) AS total' + source + ' WHERE ' + where, args});
  const total = Number(counted.rows[0]?.total ?? 0);
  const pages = Math.max(1, Math.ceil(total / perPage));
  const requested = Number.isSafeInteger(options.page) && options.page! > 0 ? options.page! : 1;
  const page = Math.min(requested, pages);
  const articles = total ? await searchRows(db, options, perPage, (page - 1) * perPage) : [];
  return {articles, total, page, pages};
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
