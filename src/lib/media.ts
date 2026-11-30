export const MEDIA_MAX_BYTES=1_500_000;
export const MEDIA_MAX_ACTIVE=20;
export const MEDIA_TOTAL_CAP=4_000_000_000;
export interface MediaItem {id:string;seq:number;sha256:string;width:number;height:number;bytes:number;alt:string;caption:string}
export const mediaUrl=(sha:string)=>'/media/'+sha+'.webp';
/** The mark an author sees and moves in the text: the image's permanent number inside the article. */
export const mediaToken=(seq:number,description='')=>'[[рис. '+seq+(description.trim()?' — '+description.trim().replace(/[\r\n\[\]]/gu,' ').replace(/\s+/gu,' ').trim():'')+']]';
/**
 * A text line that refers to an image, or null. Returns a reference key:
 * '#N' for «[[рис. N]]» (also «[[рис.N]]»), or the full id for the older «[[рис:<uuid>]]» form.
 */
export function tokenId(line:string):string|null {
  const numbered=/^\[\[рис\. ?([1-9][0-9]{0,3})(?: — [^\r\n\[\]]*)?\]\]$/u.exec(line);
  if(numbered)return '#'+Number(numbered[1]);
  const legacy=/^\[\[рис:([^\]\r\n]*)\]\]$/u.exec(line);
  return legacy?legacy[1]:null;
}
export function referencedMedia(body:string):string[]{
  return body.split(/\r?\n/u).map(tokenId).filter((id):id is string=>id!==null);
}
export function resolveMediaRef<T extends {id:string;seq:number}>(ref:string,items:readonly T[]):T|undefined{
  return ref.startsWith('#')?items.find(item=>item.seq===Number(ref.slice(1))):items.find(item=>item.id===ref);
}
export function referencedItemIds(body:string,items:readonly {id:string;seq:number}[]):Set<string>{
  const ids=new Set<string>();
  for(const ref of referencedMedia(body)){const item=resolveMediaRef(ref,items);if(item)ids.add(item.id);}
  return ids;
}
export type FigurePart={item:MediaItem;number:number};
export type BodyPart={kind:'text';text:string}|{kind:'image';item:MediaItem;number:number}|{kind:'missing'}|{kind:'gallery';images:FigurePart[]};
export function articleBodyParts(body:string,items:readonly MediaItem[]):BodyPart[]{
  const parts:BodyPart[]=[];
  let lines:string[]=[],number=0;
  function flush(){if(lines.length){parts.push({kind:'text',text:lines.join('\n')});lines=[];}}
  for(const line of body.split(/\r?\n/u)){
    const id=tokenId(line);
    if(id===null){lines.push(line);continue;}
    flush();
    const item=resolveMediaRef(id,items);
    if(item)parts.push({kind:'image',item,number:++number});
    else parts.push({kind:'missing'});
  }
  flush();
  const grouped:BodyPart[]=[];
  let run:FigurePart[]=[], blanks:BodyPart[]=[];
  function finish(){
    if(run.length===1)grouped.push({kind:'image',...run[0]});
    else if(run.length>1)grouped.push({kind:'gallery',images:run});
    grouped.push(...blanks);run=[];blanks=[];
  }
  for(const part of parts){
    if(part.kind==='image'){run.push({item:part.item,number:part.number});blanks=[];}
    else if(part.kind==='text'&&!part.text.trim()&&run.length)blanks.push(part);
    else{finish();grouped.push(part);}
  }
  finish();return grouped;
}
/** Alt text is optional for authors: fall back to the caption, then to a neutral numbered description. */
export function figureAlt(item:Pick<MediaItem,'alt'|'caption'>,number:number,title?:string):string{
  const own=item.alt.trim()||item.caption.trim();
  if(own)return own;
  return 'Иллюстрация '+number+(title?.trim()?' к статье «'+title.trim()+'»':'');
}

/** Strip display-only descriptions before persistence; legacy references are unchanged. */
export function canonicalMediaBody(body:string):string{
 return body.split('\n').map(line=>{
  const ref=tokenId(line.replace(/\r$/u,''));
  return ref?.startsWith('#')?mediaToken(Number(ref.slice(1)))+ (line.endsWith('\r')?'\r':''):line;
 }).join('\n');
}
