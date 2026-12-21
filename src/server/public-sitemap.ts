/** URL inventory for server sitemap. Uses the same verified-public predicate as all readers. */
import type { Client } from '@libsql/client';
import { publicPredicate } from './public-articles.ts';

/** Every published article, newest first: a capped list would silently hide the older ones from search engines. */
export async function publishedArticlePaths(db: Pick<Client,'execute'>): Promise<string[]> {
  const result=await db.execute('SELECT a.id AS id FROM articles a WHERE '+publicPredicate+' ORDER BY a.published_at DESC,a.id DESC');
  return result.rows.map(row=>'/archive/p/'+encodeURIComponent(String(row.id)));
}
