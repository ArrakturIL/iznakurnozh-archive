import {tokenId} from './media.ts';
import {withoutEmphasis} from './article-emphasis.ts';
// A bare address with its «Источник:», which would point at nothing.
const ADDRESS=/(?:(?<![\p{L}\p{N}])(?:источник|оригинал)\s*:\s*)?(https?:\/\/(?:[^\s<>"'«»„“”‘’()[\]]|\([^\s()]*\))+)/giu;
const lettersOf=(value:string)=>value.normalize('NFC').toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,'');
/** Imported posts often open with their own title or subtitle; under the heading that line would only repeat it. */
export function withoutRepeatedTitle(title:string,body:string,subtitle:string|null=null):string{
  const shown=[title,subtitle??''].map(lettersOf).filter(Boolean);
  let rest=body;
  while(shown.length){
    const first=/^\s*([^\r\n]*)(?:\r?\n|$)\s*/u.exec(rest);
    const at=first?shown.indexOf(lettersOf(withoutEmphasis(first[1]))):-1;
    if(!first||at<0)break;
    shown.splice(at,1);
    rest=rest.slice(first[0].length);
  }
  return rest||body;
}
/**
 * Plain text for a card: photo marks dropped, Markdown reduced to its words, cut on a word with «…».
 * The card never shows `[[рис. 1]]`, `**`, `#` or link addresses.
 */
export function excerptText(body:string,max=240):string{
  const text=body.split(/\r?\n/u)
    .filter(line=>tokenId(line.trim())===null)
    .map(line=>line.replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d{1,3}[.)]\s+)/u,''))
    .map(withoutEmphasis)
    .join(' ')
    .replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/gu,'$1')
    .replace(/(^|[^\p{L}\p{N}*_~`])(\*\*|__|~~|\*|`)(?=\S)(.*?\S)\2(?![\p{L}\p{N}*_~`])/gu,'$1$3')
    .replace(ADDRESS,(_,address:string)=>'\u0000'+(/[.,!?;:…]+$/u.exec(address)?.[0]??''))
    // Punctuation is tidied only where an address stood; the author's own «:)» stays.
    .replace(/\s*[([]\s*\u0000\s*[)\]]/gu,'').replace(/\s*:?\s*\u0000\s*(?=[.,!?;:…)])/gu,'').replaceAll('\u0000',' ')
    .replace(/\s+/gu,' ').trim();
  if(text.length<=max)return text;
  const head=text.slice(0,max+1),space=head.lastIndexOf(' ');
  return (space>max*0.6?head.slice(0,space):text.slice(0,max)).replace(/[\s,.;:—–-]+$/u,'')+'…';
}
