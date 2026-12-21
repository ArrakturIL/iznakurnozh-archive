import {database} from './db.ts';
import {listRubrics,publicArchiveEnabled,searchPublishedArchivePage,withCovers,type PublishedArticle} from './public-articles.ts';
import {pageParam} from '../lib/pager.ts';

export async function loadArchive(url: URL, canonicalSlug?: string) {
  const enabled = publicArchiveEnabled();
  let articles: PublishedArticle[] = [];
  let total = 0, page = 1, pages = 1;
  // An unconfigured environment renders an empty public archive, never fiction.

  const selected = canonicalSlug ?? url.searchParams.get('rubric') ?? '';
  let rubrics: Awaited<ReturnType<typeof listRubrics>> = [];
  const query = url.searchParams.get('q')?.trim() ?? '';
  const rawYear = url.searchParams.get('year') ?? '';
  const year = /^\d{4}$/.test(rawYear) ? rawYear : '';
  const invalidYear = Boolean(rawYear && !year);
  const filtered = Boolean(selected || query || year);
  let unavailable = false;
  if (enabled) {
    try {
      rubrics = await listRubrics(database());
      if (!invalidYear && (!selected || rubrics.some(r => r.slug === selected))) {
        const found = await searchPublishedArchivePage(database(), {
          rubric: selected,
          query,
          year,
          dateBy: url.searchParams.get('date') === 'original' ? 'original' : 'intake',
          order: url.searchParams.get('sort') === 'old' ? 'old' : 'new',
          page: pageParam(url.searchParams.get('page')),
        });
        ({total, page, pages} = found);
        articles = await withCovers(database(), found.articles);
      }
    } catch { unavailable = true; }
  }
  const current = rubrics.find(r => r.slug === selected);
  const missing = !!canonicalSlug && !current;
  const invalidRubric = enabled && !unavailable && !canonicalSlug && Boolean(selected) && !current;
  return {canonicalSlug,current,missing,invalidRubric,invalidYear,selected,filtered,articles,total,page,pages,rubrics,unavailable,status:unavailable ? 503 : missing ? 404 : 200};
}
