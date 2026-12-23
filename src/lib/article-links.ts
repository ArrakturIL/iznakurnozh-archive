type ArticleInline =
  | {kind:'text'; text:string}
  | {kind:'link'; href:string; label:string; archived?:string};
/** The archive's own copy of the page behind an address, when there is one. */
export type ArchivedCopy=(address:string)=>{id:string;title:string}|null;

const closingPairs = {')':'(', ']':'[', '}':'{'} as const;

function urlEnd(candidate:string):number {
  const balance:Record<string,number>={'(':0,'[':0,'{':0};
  // «(https://example.org/a/)и так далее»: a bracket opened before the address closes it, even with no space after.
  let depth=0;
  for(let i=0;i<candidate.length;i++){
    if(candidate[i]==='(')depth++;
    else if(candidate[i]===')'&&--depth<0){candidate=candidate.slice(0,i);break;}
  }
  for(const char of candidate){
    if(char in balance)balance[char]++;
    else if(char in closingPairs)balance[closingPairs[char as keyof typeof closingPairs]]--;
  }
  let end=candidate.length;
  while(end){
    const char=candidate[end-1];
    if(/[.,!?;:…]/u.test(char)){end--;continue;}
    const opening=closingPairs[char as keyof typeof closingPairs];
    if(!opening||balance[opening]>=0)break;
    balance[opening]++;
    end--;
  }
  return end;
}

function friendlySiteName(hostname:string):string{
  if(hostname==='wikipedia.org'||hostname.endsWith('.wikipedia.org'))return 'Wikipedia';
  if(hostname==='facebook.com'||hostname.endsWith('.facebook.com'))return 'Facebook';
  if(hostname==='youtu.be'||hostname==='youtube.com'||hostname.endsWith('.youtube.com'))return 'YouTube';
  const host=hostname.replace(/^www\./i,'');
  return host.length<=40?host:host.slice(0,20)+'…'+host.slice(-18);
}

// Fold a standalone “Источник:” / “Оригинал:” into the anchor. If those
// words are part of prose or precede an opening bracket, keep them visible.
const standaloneSource=/(^|[\n.!?…;][ \t]*)([ \t]*)(?:источник|оригинал)[ \t]*:[ \t]*$/iu;
const writtenSource=/(?<![\p{L}\p{N}_])(?:источник|оригинал)[ \t]*(?::[ \t]*[«„“("'\[]?|[«„“("'\[])[ \t]*$/iu;

// Imported posts are plain text. Tokenize only standalone web URLs; keep the
// original href and surrounding prose, and let Astro escape every token.
export function articleInlineParts(text:string,archivedCopy?:ArchivedCopy):ArticleInline[]{
  const parts:ArticleInline[]=[];
  let cursor=0;
  for(const match of text.matchAll(/(?<![\p{L}\p{N}_@/:])https?:\/\/[^\s<>"'«»„“”‘’\\]+/giu)){
    const href=match[0].slice(0,urlEnd(match[0]));
    // Reject an empty authority instead of letting URL repair it as a hostname.
    if(!/^https?:\/\/[^/?#]/i.test(href))continue;
    let target:URL;
    try{target=new URL(href);}catch{continue;}
    if(!['http:','https:'].includes(target.protocol)||target.username||target.password)continue;
    const start=match.index;
    const before=text.slice(cursor,start);
    const copy=archivedCopy?.(href);
    const prefix=copy?null:standaloneSource.exec(before);
    const preceding=prefix?before.slice(0,prefix.index)+prefix[1]+prefix[2]:before;
    if(preceding)parts.push({kind:'text',text:preceding});
    const site=friendlySiteName(target.hostname);
    const label=prefix?'Источник · '+site:writtenSource.test(before)?site:'Открыть ссылку · '+site;
    parts.push(copy?{kind:'link',href:'/archive/p/'+copy.id,label:'Открыть в архиве',archived:copy.title}:{kind:'link',href,label});
    cursor=start+href.length;
  }
  if(cursor<text.length)parts.push({kind:'text',text:text.slice(cursor)});
  return parts;
}
/** Every address the text links to, as written. */
export const addressesIn=(text:string):string[]=>articleInlineParts(text).flatMap(part=>part.kind==='link'?[part.href]:[]);
