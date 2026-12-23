/** Finds the other parts of a multi-part post by the part number written in the titles. */
export interface PartMark{word:'Часть'|'Выпуск';number:number;base:string}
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

function partNumber(value:string):number|null{
  if(/^\d+$/.test(value))return Number(value)||null;
  const roman=ROMAN.indexOf(value);
  if(roman>=0)return roman+1;
  const ordinal=ORDINALS.findIndex(stem=>value.startsWith(stem));
  return ordinal<0?null:ordinal+1;
}
const words=(value:string)=>value.match(/[\p{L}\p{N}]+/gu)??[];

export function partMark(title:string):PartMark|null{
  const text=title.normalize('NFC').toLocaleLowerCase('ru').replaceAll('ё','е');
  let match=WORD_FIRST.exec(text),word=match?.[1],value=match?.[2];
  if(!match){match=NUMBER_FIRST.exec(text);value=match?.[1];word=match?.[2];}
  if(!match){match=TRAILING.exec(text);value=match?.[1];}
  const number=value?partNumber(value):null;
  if(!match||!number)return null;
  // A subtitle after the number belongs to that part only, unless the title starts with the number.
  const before=words(text.slice(0,match.index)),after=words(text.slice(match.index+match[0].length));
  const base=(before.length?before:after).join(' ');
  return base?{word:word?.startsWith('вып')?'Выпуск':'Часть',number,base}:null;
}

const COMMON=new Set(['без','был','была','были','было','где','для','его','или','как','кем','кто','над','нас','она','они','оно','под','при','про','так','что','это','эта','этот']);
const telling=(base:string)=>new Set(base.split(' ').filter(word=>word.length>2&&!COMMON.has(word)));
/** Authors reword the name between parts, so equal wording is not required: at least two telling words and half of the longer name. */
function sameName(a:string,b:string):boolean{
  if(a===b)return true;
  const left=telling(a),right=telling(b),shared=[...left].filter(word=>right.has(word)).length;
  return shared>=2&&shared*2>=Math.max(left.size,right.size);
}

/** `others` must be the same author's public posts. A number claimed by two equally suitable posts is left out, never guessed. */
export function seriesNeighbours(current:SeriesEntry,others:readonly SeriesEntry[]):SeriesNeighbours{
  const own=partMark(current.title);
  if(!own)return {previous:null,next:null};
  const left=others.flatMap(entry=>{const mark=entry.id===current.id?null:partMark(entry.title);return mark?[{entry,mark}]:[];});
  const family:typeof left=[],names=[own.base];
  // Part 2 may resemble part 1 only through part 3, so every found name is searched in turn.
  for(const name of names){
    for(let i=left.length-1;i>=0;i--)if(sameName(name,left[i].mark.base)){
      const [found]=left.splice(i,1);family.push(found);
      if(!names.includes(found.mark.base))names.push(found.mark.base);
    }
  }
  const only=(number:number)=>{
    const same=family.filter(part=>part.mark.number===number),exact=same.filter(part=>part.mark.base===own.base);
    const pick=exact.length?exact:same;
    return pick.length===1?pick[0]:null;
  };
  const numbers=[...new Set(family.map(part=>part.mark.number))].filter(only).sort((a,b)=>a-b);
  const part=(number:number|undefined):SeriesPart|null=>{
    const found=number===undefined?null:only(number);
    return found?{...found.entry,label:found.mark.word+' '+found.mark.number}:null;
  };
  return {previous:part(numbers.filter(n=>n<own.number).pop()),next:part(numbers.find(n=>n>own.number))};
}
