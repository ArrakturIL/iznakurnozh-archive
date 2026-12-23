/** Finds the other parts of a multi-part post by what the titles say: a part number, «начало», «продолжение», «окончание». */
/** `exact`: the mark is weak («продолжение», a bare number inside the title), so only the very same name joins. */
export interface PartMark{label:string;number:number;base:string;exact:boolean}
export interface SeriesEntry{id:string;title:string}
export interface SeriesPart extends SeriesEntry{label:string}
export interface SeriesNeighbours{previous:SeriesPart|null;next:SeriesPart|null}

const ORDINALS=['перв','втор','трет','четверт','пят','шест','седьм','восьм','девят','десят'];
const ROMAN=['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii','xiii','xiv','xv','xvi','xvii','xviii','xix','xx'];
const WORD='част[ьи]|выпуск|ч\\.|вып\\.';
const ORDINAL='(?:'+ORDINALS.join('|')+')(?:ая|ый|ой|ий|ья)';
const START='(?<![\\p{L}\\p{N}])',END='(?![\\p{L}\\p{N}])';
const WORD_FIRST=new RegExp(`${START}(${WORD})\\s*(?:№\\s*)?(\\d{1,3}|[ivx]+|${ORDINAL})${END}`,'u');
const NUMBER_FIRST=new RegExp(`${START}(\\d{1,3}|${ORDINAL})(?:\\s*-\\s*(?:а?я|ый|ой|й))?\\s+(часть|выпуск)${END}`,'u');
// «КАРТА МЕДВЫ - 4». The space before the dash keeps «Covid-19» a name.
const TRAILING=/(?:\s[-–—]\s*|[№#]\s*)(\d{1,2})\s*$/u;
// «Парусная Терминология 2 - романтика», «Про чтение геномов – 2, как это делают».
const INSIDE=/\s(?:[-–—]\s*)?([2-9])(?=\s*(?:$|[:,.(]|[-–—]\s))/u;
// «Fuck - окончание.», «…с чем ее едят. (Оптимистичное продолжение)»: only as the closing words after a separator.
const WORDED=/(?:[:.,(?!]|\s[-–—])[\s(]*(?:\p{L}+\s+)?(начало|продолжение|окончание)[\s).!…]*$/u;
const STAGES:Record<string,number>={'начало':1,'продолжение':2,'окончание':Infinity};
const capital=(word:string)=>word[0].toLocaleUpperCase('ru')+word.slice(1);
const plain=(title:string)=>title.normalize('NFC').toLocaleLowerCase('ru').replaceAll('ё','е');

function partNumber(value:string):number|null{
  if(/^\d+$/.test(value))return Number(value)||null;
  const roman=ROMAN.indexOf(value);
  if(roman>=0)return roman+1;
  const ordinal=ORDINALS.findIndex(stem=>value.startsWith(stem));
  return ordinal<0?null:ordinal+1;
}
const words=(value:string)=>value.match(/[\p{L}\p{N}]+/gu)??[];

export function partMark(title:string):PartMark|null{
  const text=plain(title);
  let match=WORD_FIRST.exec(text),word=match?.[1],value=match?.[2];
  if(!match){match=NUMBER_FIRST.exec(text);value=match?.[1];word=match?.[2];}
  if(!match){match=TRAILING.exec(text);value=match?.[1];}
  const number=value?partNumber(value):null;
  if(!match||!number)return weakMark(text);
  // A subtitle after the number belongs to that part only, unless the title starts with the number.
  const before=words(text.slice(0,match.index)),after=words(text.slice(match.index+match[0].length));
  const base=(before.length?before:after).join(' ');
  return base?{label:(word?.startsWith('вып')?'Выпуск ':'Часть ')+number,number,base,exact:false}:null;
}
function weakMark(text:string):PartMark|null{
  const worded=WORDED.exec(text),match=worded??INSIDE.exec(text);
  if(!match)return null;
  const base=words(text.slice(0,match.index)).join(' ');
  if(!base)return null;
  return worded?{label:capital(match[1]),number:STAGES[match[1]],base,exact:true}:{label:'Часть '+match[1],number:Number(match[1]),base,exact:true};
}
/** Names a title without any mark may stand for: all of it, or what comes before the subtitle. */
const openerNames=(title:string)=>{
  const text=plain(title);
  return new Set([text,text.split(/[:.(]|\s[-–—]\s/u)[0]].map(value=>words(value).join(' ')).filter(Boolean));
};

const COMMON=new Set(['без','был','была','были','было','где','для','его','или','как','кем','кто','над','нас','она','они','оно','под','при','про','так','что','это','эта','этот']);
const telling=(base:string)=>new Set(base.split(' ').filter(word=>word.length>2&&!COMMON.has(word)));
/** Authors reword the name between parts, so equal wording is not required: at least two telling words and half of the longer name. */
function sameName(a:string,b:string):boolean{
  if(a===b)return true;
  const left=telling(a),right=telling(b),shared=[...left].filter(word=>right.has(word)).length;
  return shared>=2&&shared*2>=Math.max(left.size,right.size);
}

interface Member{entry:SeriesEntry;mark:PartMark}
const joins=(a:PartMark,b:PartMark)=>a.base===b.base||(!a.exact&&!b.exact&&sameName(a.base,b.base));
/** Part 2 may resemble part 1 only through part 3, so every found name is searched in turn. */
function familyOf(own:PartMark,marked:readonly Member[]):Member[]{
  const left=[...marked],family:Member[]=[],names=[own];
  for(const name of names)for(let i=left.length-1;i>=0;i--)if(joins(name,left[i].mark)){
    const [found]=left.splice(i,1);family.push(found);names.push(found.mark);
  }
  return family;
}
const opening=(base:string):PartMark=>({label:'Начало',number:1,base,exact:true});

/** `others` must be the same author's public posts. A number claimed by two equally suitable posts is left out, never guessed. */
export function seriesNeighbours(current:SeriesEntry,others:readonly SeriesEntry[]):SeriesNeighbours{
  const none:SeriesNeighbours={previous:null,next:null};
  const all=[current,...others.filter(entry=>entry.id!==current.id)].map(entry=>({entry,mark:partMark(entry.title)}));
  const marked=all.filter((item):item is Member=>item.mark!==null);
  // «Название» next to «Название. Часть 2» is its beginning, unless part 1 is there or several titles fit.
  const unmarked=all.filter(item=>!item.mark).map(item=>({entry:item.entry,names:openerNames(item.entry.title)}));
  const openerOf=(base:string)=>{
    if(familyOf(opening(base),marked).some(part=>part.mark.number===1))return null;
    const fits=unmarked.filter(item=>item.names.has(base));
    return fits.length===1?fits[0].entry:null;
  };
  const own=all[0].mark??[...new Set(marked.map(part=>part.mark.base))].filter(base=>openerOf(base)?.id===current.id).map(opening)[0];
  if(!own)return none;
  const family=familyOf(own,marked.filter(part=>part.entry.id!==current.id));
  if(own.number!==1&&!family.some(part=>part.mark.number===1)){
    const opener=openerOf(own.base);
    if(opener)family.push({entry:opener,mark:opening(own.base)});
  }
  const only=(number:number)=>{
    const same=family.filter(part=>part.mark.number===number),exact=same.filter(part=>part.mark.base===own.base);
    const pick=exact.length?exact:same;
    return pick.length===1?pick[0]:null;
  };
  const numbers=[...new Set(family.map(part=>part.mark.number))].filter(only).sort((a,b)=>a<b?-1:1);
  const part=(number:number|undefined):SeriesPart|null=>{
    const found=number===undefined?null:only(number);
    return found?{...found.entry,label:found.mark.label}:null;
  };
  return {previous:part(numbers.filter(n=>n<own.number).pop()),next:part(numbers.find(n=>n>own.number))};
}
