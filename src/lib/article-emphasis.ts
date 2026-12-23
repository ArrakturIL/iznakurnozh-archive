import {articleInlineParts,type ArchivedCopy} from './article-links.ts';
/**
 * Imported posts mark bold and italics with asterisks. The stored text keeps them; readers get the emphasis.
 * Anything that is not clearly a pair on one line («10**38», «* пункт», «*kʷ, *g», «х*й») stays as written.
 */
export type EmphasisRun={text:string;strong:boolean;em:boolean};

// An asterisk followed by more of the same address belongs to the address. The stand-in keeps the length.
const maskAddresses=(line:string)=>line.replace(/https?:\/\/[^\s<>"'«»„“”‘’\\]+/giu,url=>url.replace(/\*(?=.*[\p{L}\p{N}/])/gu,'\u0000'));

// Older exports leave the space inside the marks («**Phase II: **дальнейшее»), so on a line where every mark
// has a pair they are matched in order. A stray mark would shift that order: then a pair must hug its words.
const MARK=/(?<!\*)(?<!\d(?=\*\*\d))\*{2,3}(?!\*)/gu;
const LOOSE=/(?<!\*)(?<!\d(?=\*\*\d))(\*{2,3})(?!\*)((?:[^*]|(?<!\*)\*(?!\*))*?[^\s*](?:[^*]|(?<!\*)\*(?!\*))*?)(?<!\*)\1(?!\*)/gu;
const TIGHT=/(?<![\p{L}\p{N}*])(\*{2,3})(?![\s*])((?:[^*]|(?<!\*)\*(?!\*))*?)(?<![\s*])\1(?![\p{L}\p{N}*])/gu;
const ITALIC=/(?<![\p{L}\p{N}*])(\*)(?![\s*])([^*]+)(?<!\s)\1(?![\p{L}\p{N}*])/gu;

/** Splits [from,to) of the masked line into matched and unmatched stretches; the marks themselves are dropped. */
function split(masked:string,from:number,to:number,pattern:RegExp,emit:(from:number,to:number,matched:boolean)=>void){
  const piece=masked.slice(from,to);let cursor=0;
  for(const match of piece.matchAll(pattern)){
    const start=match.index+match[1].length;
    if(match.index>cursor)emit(from+cursor,from+match.index,false);
    emit(from+start,from+start+match[2].length,true);
    cursor=match.index+match[0].length;
  }
  if(cursor<piece.length)emit(from+cursor,to,false);
}
export function emphasisRuns(text:string):EmphasisRun[]{
  const runs:EmphasisRun[]=[];
  const push=(value:string,strong:boolean,em:boolean)=>{
    const last=runs[runs.length-1];
    if(last&&last.strong===strong&&last.em===em)last.text+=value;else runs.push({text:value,strong,em});
  };
  text.split('\n').forEach((line,i)=>{
    if(i)push('\n',false,false);
    const masked=maskAddresses(line),marks=masked.match(MARK)?.length??0;
    split(masked,0,line.length,marks%2?TIGHT:LOOSE,(from,to,strong)=>
      split(masked,from,to,ITALIC,(a,b,em)=>push(line.slice(a,b),strong,em)));
  });
  return runs;
}
// «[address](address)» is how the exports write a bare link; the second one is where it leads. The first may hold
// a space that the second spells %20; any other words in the brackets are the author's and stay.
const addressLink=/\[(https?:\/\/[^\]\n]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/giu;
const bareLinks=(text:string)=>text.replace(addressLink,(whole,label:string,address:string)=>
  !/\s/u.test(label)||label.replace(/\s/gu,'%20')===address?address:whole);
export const articleRichParts=(text:string,archivedCopy?:ArchivedCopy)=>emphasisRuns(bareLinks(text)).map(({text,strong,em})=>({strong,em,parts:articleInlineParts(text,archivedCopy)}));
export const withoutEmphasis=(text:string)=>emphasisRuns(text).map(run=>run.text).join('');
