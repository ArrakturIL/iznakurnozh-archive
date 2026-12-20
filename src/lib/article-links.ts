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
    if(start>cursor)parts.push({kind:'text',text:text.slice(cursor,start)});
    const host=target.hostname.replace(/^www\./i,'');
    const label=host.length<=40?host:host.slice(0,20)+'…'+host.slice(-18);
    parts.push({kind:'link',href,label});
    cursor=start+href.length;
  }
  if(cursor<text.length)parts.push({kind:'text',text:text.slice(cursor)});
  return parts;
}
