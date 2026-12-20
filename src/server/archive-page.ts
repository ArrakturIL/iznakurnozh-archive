import {database} from './db.ts';
import {listRubrics,publicArchiveEnabled,searchPublishedArticles,withCovers} from './public-articles.ts';

export async function loadArchive(url: URL, canonicalSlug?: string) {
  const enabled = publicArchiveEnabled();
  let articles = [] as Awaited<ReturnType<typeof searchPublishedArticles>>;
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
      if (!invalidYear && (!selected || rubrics.some(r => r.slug === selected))) articles = await searchPublishedArticles(database(), {
        rubric: selected,
        query,
        year,
        order: url.searchParams.get('sort') === 'old' ? 'old' : 'new',
      }).then(list => withCovers(database(), list));
    } catch { unavailable = true; }
  }
  const current = rubrics.find(r => r.slug === selected);
  const missing = !!canonicalSlug && !current;
  const invalidRubric = enabled && !unavailable && !canonicalSlug && Boolean(selected) && !current;
  return {canonicalSlug,current,missing,invalidRubric,invalidYear,selected,filtered,articles,rubrics,unavailable,status:unavailable ? 503 : missing ? 404 : 200};
}
