type ArticleInline =
  | {kind:'text'; text:string}
  | {kind:'link'; href:string; label:string};

const closingPairs = {')':'(', ']':'[', '}':'{'} as const;

function urlEnd(candidate:string):number {
  const balance:Record<string,number>={'(':0,'[':0,'{':0};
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
export function articleInlineParts(text:string):ArticleInline[]{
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
    const prefix=standaloneSource.exec(before);
    const preceding=prefix?before.slice(0,prefix.index)+prefix[1]+prefix[2]:before;
    if(preceding)parts.push({kind:'text',text:preceding});
    const site=friendlySiteName(target.hostname);
    const label=prefix?'Источник · '+site:writtenSource.test(before)?site:'Открыть ссылку · '+site;
    parts.push({kind:'link',href,label});
    cursor=start+href.length;
  }
  if(cursor<text.length)parts.push({kind:'text',text:text.slice(cursor)});
  return parts;
}

export type ArticleTextPart = ArticleInline & {strong:boolean};

// Imported posts keep Facebook's Markdown: «**слово**», often with a stray space inside the marks,
// and «[адрес](тот же адрес)». Marks count only when a line has an even number of them;
// «2**N», lone «***» separators and unpaired marks stay as written.
const strongMark=/(?<!\*)\*{2,3}(?!\*)/gu;
const insideWord=/[\p{L}\p{N}]/u;
const linkOfItself=/\[(https?:\/\/[^\s\]]+)\]\(\1\)/giu;

export function articleTextParts(text:string):ArticleTextPart[]{
  const source=text.replace(linkOfItself,'$1');
  const parts:ArticleTextPart[]=[];
  let plain='';
  const flush=()=>{for(const part of articleInlineParts(plain))parts.push({...part,strong:false});plain='';};
  for(const line of source.split(/(?<=\n)/u)){
    const marks=[...line.matchAll(strongMark)].filter(mark=>
      !(insideWord.test(line[mark.index-1]??'')&&insideWord.test(line[mark.index+mark[0].length]??'')));
    if(!marks.length||marks.length%2||/^[\s*]*$/u.test(line)){plain+=line;continue;}
    let cursor=0;
    for(let i=0;i<marks.length;i+=2){
      const [open,close]=[marks[i],marks[i+1]];
      const inner=line.slice(open.index+open[0].length,close.index);
      plain+=line.slice(cursor,open.index);
      if(inner.trim()){flush();for(const part of articleInlineParts(inner))parts.push({...part,strong:true});}
      else plain+=inner;
      cursor=close.index+close[0].length;
    }
    plain+=line.slice(cursor);
  }
  flush();
  return parts;
}
