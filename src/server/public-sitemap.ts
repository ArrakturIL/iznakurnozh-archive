/** URL inventory for server sitemap. Uses the same verified-public predicate as all readers. */
import type { Client } from '@libsql/client';
import { listPublishedArticles } from './public-articles.ts';

export async function publishedArticlePaths(db: Pick<Client,'execute'>): Promise<string[]> {
  const articles=await listPublishedArticles(db,100);
  return articles.map(article=>'/archive/p/'+encodeURIComponent(article.id));
}
