export type PagerItem = number | 'gap';
/**
 * Page numbers to show around the current page: first, last, the current one with its neighbours,
 * and a gap mark where pages are skipped. A gap never hides a single page.
 */
export function pagerItems(current: number, pages: number): PagerItem[] {
  if (pages <= 1) return [];
  const shown = new Set([1, pages, current - 1, current, current + 1].filter(n => n >= 1 && n <= pages));
  const sorted = [...shown].sort((a, b) => a - b);
  const items: PagerItem[] = [];
  for (const n of sorted) {
    const previous = items.at(-1);
    if (typeof previous === 'number' && n - previous === 2) items.push(previous + 1);
    else if (typeof previous === 'number' && n - previous > 2) items.push('gap');
    items.push(n);
  }
  return items;
}
/** `?page=` value: a positive whole number, otherwise the first page. */
export function pageParam(value: string | null): number {
  return value && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
}
