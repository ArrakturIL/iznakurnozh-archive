import {database} from './db.ts';
import {listRubrics,publicArchiveEnabled,searchPublishedArticles} from './public-articles.ts';

export async function loadArchive(url: URL, canonicalSlug?: string) {
  const enabled = publicArchiveEnabled();
  let articles = [] as Awaited<ReturnType<typeof searchPublishedArticles>>;
  // An unconfigured environment renders an empty public archive, never fiction.

  const selected = canonicalSlug ?? url.searchParams.get('rubric') ?? '';
  let rubrics: Awaited<ReturnType<typeof listRubrics>> = [];
  let unavailable = false;
  if (enabled) {
    try {
      rubrics = await listRubrics(database());
      articles = await searchPublishedArticles(database(), {
        rubric: selected,
        query: url.searchParams.get('q') ?? '',
        year: url.searchParams.get('year') ?? '',
        order: url.searchParams.get('sort') === 'old' ? 'old' : 'new',
      });
    } catch { unavailable = true; }
  }
  const current = rubrics.find(r => r.slug === selected);
  const missing = !!canonicalSlug && !current;
  return {canonicalSlug,current,missing,selected,articles,rubrics,unavailable,status:unavailable ? 503 : missing ? 404 : 200};
}
