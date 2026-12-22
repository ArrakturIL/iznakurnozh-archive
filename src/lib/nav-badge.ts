/** Cabinet navigation counters: one wording and one way to refresh them for the server and the browser. */
const LABELS={
  contact:'Новых сообщений',
  claims:'Постов из группы ждут ответа',
  decisions:'Материалов с новым решением редакции',
  review:'Материалов ждут проверки',
  removals:'Заявлений об изъятии ждут решения',
  appeals:'Обжалований ждут решения',
  /** A folder tab on the phone: the sum of the badges inside. */
  tab:'Ждут внимания',
} as const;
export type BadgeKind=keyof typeof LABELS;
export const badgeText=(count:number)=>count>99?'99+':String(count);
export const badgeLabel=(kind:BadgeKind,count:number)=>LABELS[kind]+': '+count;

const countOf=(badge:HTMLElement)=>Number(badge.dataset.count??0);
function show(badge:HTMLElement,kind:BadgeKind,count:number){
  badge.hidden=count===0;
  badge.dataset.count=String(count);
  badge.textContent=badgeText(count);
  badge.setAttribute('aria-label',badgeLabel(kind,count));
}
/** Browser only: every copy of one badge shows the same number, and the folder tabs follow. */
export function setNavBadge(kind:Exclude<BadgeKind,'tab'>,count:number):void{
  document.querySelectorAll<HTMLElement>(`[data-nav-badge="${kind}"]`).forEach(badge=>show(badge,kind,count));
  document.querySelectorAll<HTMLElement>('[data-folder-tab]').forEach(tab=>{
    const badge=tab.querySelector<HTMLElement>('[data-nav-badge="tab"]');
    const sheet=document.querySelector(`[data-folder-sheet="${tab.dataset.folderTab}"]`);
    if(badge&&sheet)show(badge,'tab',[...sheet.querySelectorAll<HTMLElement>('[data-nav-badge]')].reduce((sum,item)=>sum+countOf(item),0));
  });
}
export function navBadgeCount(kind:BadgeKind):number{
  const badge=document.querySelector<HTMLElement>(`[data-nav-badge="${kind}"]`);
  return badge?countOf(badge):0;
}
