export const AUTHOR_QUERY_MAX=100;
export const authorForms=['участник','участника','участников'] as const;

export function authorQuery(value:string):string{
  return value.trim().replace(/\s+/gu,' ').slice(0,AUTHOR_QUERY_MAX);
}
const folded=(text:string)=>text.normalize('NFC').toLowerCase().replace(/ё/g,'е');

/** Cyrillic (including Ё), Latin and other scripts use their first displayed letter. */
export function authorInitial(name:string):string{
  const first=Array.from(name.trim().normalize('NFC'))[0]?.toUpperCase()??'';
  return /^\p{L}$/u.test(first)?first:'#';
}

export function authorMatches(name:string,query:string,letter:string):boolean{
  if(letter&&authorInitial(name)!==letter)return false;
  const key=folded(name);
  return folded(authorQuery(query)).split(' ').every(part=>key.includes(part));
}

export const registerGroups=[
  {value:'all',label:'Все'},
  {value:'author',label:'Авторы'},
  {value:'member',label:'Пользователи'},
  {value:'staff',label:'Администрация'},
] as const;
export type RegisterGroup=(typeof registerGroups)[number]['value'];
export function registerGroup(value:string|null):RegisterGroup{
  return registerGroups.find(group=>group.value===value)?.value??'all';
}

export function authorDirectoryHref(query:string,letter:string,group:RegisterGroup='all'):string{
  const params=new URLSearchParams();
  const q=authorQuery(query);
  if(q)params.set('q',q);
  if(letter)params.set('letter',letter);
  if(group!=='all')params.set('group',group);
  return '/authors'+(params.size?'?'+params:'');
}
