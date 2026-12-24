export const AUTHOR_QUERY_MAX=100;
export const authorForms=['участник','участника','участников'] as const;

export function authorQuery(value:string):string{
  return value.trim().replace(/\s+/gu,' ').slice(0,AUTHOR_QUERY_MAX);
}
const folded=(text:string)=>text.normalize('NFC').toLowerCase().replace(/ё/g,'е');

/**
 * People sign as «Имя Фамилия», so the surname is the last word. Notes in brackets, numbers and initials
 * («Иванов И. П.») are passed over; a one-word name stands for itself.
 */
export function authorSurname(name:string):string{
  const full=name.normalize('NFC').trim();
  const words=full.replace(/\([^)]*\)/gu,' ').split(/\s+/u).filter(word=>/\p{L}/u.test(word));
  return (words.filter(word=>!/^(?:\p{L}\.)+$/u.test(word)).pop()??words[0]??full).replace(/^[^\p{L}]+/u,'')||full;
}
export function compareAuthors(a:string,b:string):number{
  return authorSurname(a).localeCompare(authorSurname(b),'ru')||a.localeCompare(b,'ru');
}

/** The surname's first letter; Cyrillic (including Ё), Latin and other scripts stay as written. */
export function authorInitial(name:string):string{
  const first=Array.from(authorSurname(name))[0]?.toUpperCase()??'';
  return /^\p{L}$/u.test(first)?first:'#';
}

const alphabets=[
  {mark:'Рус',name:'Русские буквы',script:/^\p{Script=Cyrillic}$/u},
  {mark:'Eng',name:'Английские буквы',script:/^\p{Script=Latin}$/u},
  {mark:'',name:'Другие знаки',script:/^/u},
];
/** Letters for the side index, one group per alphabet: А, В, С and A, B, C are drawn alike, so each group carries its mark. */
export function authorLetterGroups(letters:readonly string[]):{mark:string;name:string;letters:string[]}[]{
  const groups=alphabets.map(({mark,name})=>({mark,name,letters:[] as string[]}));
  for(const letter of [...new Set(letters)].sort((a,b)=>Number(a==='#')-Number(b==='#')||a.localeCompare(b,'ru')))
    groups[alphabets.findIndex(({script})=>script.test(letter))].letters.push(letter);
  return groups.filter(group=>group.letters.length);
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
