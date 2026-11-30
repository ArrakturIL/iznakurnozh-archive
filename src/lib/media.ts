export const MEDIA_MAX_BYTES=1_500_000;
export const MEDIA_MAX_ACTIVE=20;
export const MEDIA_TOTAL_CAP=4_000_000_000;
export interface MediaItem {id:string;sha256:string;width:number;height:number;bytes:number;alt:string;caption:string}
export const mediaUrl=(sha:string)=>'/media/'+sha+'.webp';
export const mediaToken=(id:string)=>'[[рис:'+id+']]';
export function tokenId(line:string):string|null {
  const match=/^\[\[рис:([^\]\r\n]*)\]\]$/u.exec(line);
  return match?match[1]:null;
}
export function referencedMedia(body:string):string[]{
  return body.split(/\r?\n/u).map(tokenId).filter((id):id is string=>id!==null);
}
export type BodyPart={kind:'text';text:string}|{kind:'image';item:MediaItem;number:number}|{kind:'missing'};
export function articleBodyParts(body:string,items:readonly MediaItem[]):BodyPart[]{
  const lookup=new Map(items.map(item=>[item.id,item]));
  const parts:BodyPart[]=[];
  let lines:string[]=[],number=0;
  function flush(){if(lines.length){parts.push({kind:'text',text:lines.join('\n')});lines=[];}}
  for(const line of body.split(/\r?\n/u)){
    const id=tokenId(line);
    if(id===null){lines.push(line);continue;}
    flush();
    const item=lookup.get(id);
    if(item)parts.push({kind:'image',item,number:++number});
    else parts.push({kind:'missing'});
  }
  flush();return parts;
}
/** Alt text is optional for authors: fall back to the caption, then to a neutral numbered description. */
export function figureAlt(item:Pick<MediaItem,'alt'|'caption'>,number:number,title?:string):string{
  const own=item.alt.trim()||item.caption.trim();
  if(own)return own;
  return 'Иллюстрация '+number+(title?.trim()?' к статье «'+title.trim()+'»':'');
}
