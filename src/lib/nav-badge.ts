/** Cabinet navigation counters: one wording and one way to refresh them for the server and the browser. */
const LABELS={contact:'Новых сообщений',claims:'Постов из группы ждут ответа'} as const;
export type BadgeKind=keyof typeof LABELS;
export const badgeText=(count:number)=>count>99?'99+':String(count);
export const badgeLabel=(kind:BadgeKind,count:number)=>LABELS[kind]+': '+count;

/** Browser only: every copy of one badge (folder tab, mobile link, sidebar link) shows the same number. */
export function setNavBadge(kind:BadgeKind,count:number):void{
  document.querySelectorAll<HTMLElement>(`[data-nav-badge="${kind}"]`).forEach(badge=>{
    badge.hidden=count===0;
    badge.dataset.count=String(count);
    badge.textContent=badgeText(count);
    badge.setAttribute('aria-label',badgeLabel(kind,count));
  });
}
export function navBadgeCount(kind:BadgeKind):number{
  return Number(document.querySelector<HTMLElement>(`[data-nav-badge="${kind}"]`)?.dataset.count??0);
}
