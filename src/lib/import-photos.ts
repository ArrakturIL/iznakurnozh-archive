/** Photo file names in an import (`<post id>_<order>.<ext>`) and their match to the checked records. Browser-safe. */
export const IMAGE_NAME=/^([A-Za-z0-9]+)_([0-9]{1,3})\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;
export const IMPORT_GALLERY_MAX_BYTES=3_800_000;
const EDITABLE=new Set(['draft','changes_requested']);

/** Post id inside a canonical Facebook link; null when the link carries none (share links, profiles). */
export function postIdFromUrl(url:string|null):string|null{
  if(!url)return null;
  return /\/(?:posts|permalink)\/([A-Za-z0-9]+)/.exec(url)?.[1]??/[?&](?:story_fbid|fbid)=([A-Za-z0-9]+)/.exec(url)?.[1]??null;
}
export function imageKey(name:string):{postId:string;order:number}|null{
  const base=name.split(/[\\/]/).pop()??'';const m=IMAGE_NAME.exec(base);
  return m?{postId:m[1],order:Number(m[2])}:null;
}
export const photoStem=(name:string)=>(name.split(/[\\/]/).pop()??'').replace(/\.[^.]+$/,'').toLowerCase();

export interface PhotoRow{line:number;action:'create'|'update'|'skip'|'error';sourceUrl:string|null;photoReplaceVersion?:number;images:{file:string|null;caption:string|null}[];duplicate:{id:string|null;title:string;status:string}|null}
export interface GalleryFingerprint{sha:string;caption:string}
export const galleryCaption=(value:string)=>value.normalize('NFC').replace(/\s+/g,' ').trim();
export interface MatchedPhoto{name:string;order:number;caption:string}
/** Where a record's photos go: `create` = the draft this import creates, `existing` = an earlier draft of the same post. */
export interface RowPhotos{line:number;target:'create'|'existing'|'replace'|null;existingId:string|null;existingTitle:string|null;photos:MatchedPhoto[];missing:string[];problem:string|null;unchanged?:boolean}
export interface PhotoMatch{rows:Map<number,RowPhotos>;unmatched:{name:string;reason:string}[];uploads:number}

/**
 * Assigns each photo to one record of the checked export: by the post number in the file name and the record's
 * link, or by the file being listed in the record's `images`. Never guesses: anything else is reported.
 */
export function matchPhotos(records:PhotoRow[],names:string[]):PhotoMatch{
  const incomplete=new Set(records.filter(r=>r.images.some(i=>!i.file)).map(r=>r.line));
  const rows=new Map<number,RowPhotos>(),byPost=new Map<string,PhotoRow>(),byListed=new Map<string,PhotoRow>(),captions=new Map<string,string>();
  for(const r of records){
    if(r.action==='error')continue;
    const id=postIdFromUrl(r.sourceUrl);
    if(id&&!byPost.has(id)&&!(r.action==='skip'&&!r.duplicate?.id))byPost.set(id,r);
    for(const i of r.images)if(i.file){const s=photoStem(i.file);if(!byListed.has(s))byListed.set(s,r);if(i.caption&&!captions.has(s))captions.set(s,i.caption);}
  }
  const row=(r:PhotoRow):RowPhotos=>{
    let entry=rows.get(r.line);
    if(!entry){
      const existing=(r.action==='skip'||r.action==='update')&&r.duplicate?.id?r.duplicate:null;
      const replace=existing?.status==='published'&&r.photoReplaceVersion!==undefined&&!!r.sourceUrl;
      const problem=existing&&!replace&&!EDITABLE.has(existing.status)?'Материал уже отправлен или опубликован — фото добавляй через правку.':null;
      entry={line:r.line,target:r.action==='create'?'create':replace?'replace':existing&&!problem?'existing':null,existingId:existing?.id??null,existingTitle:existing?.title??null,photos:[],missing:[],problem};
      rows.set(r.line,entry);
    }
    return entry;
  };
  const unmatched:PhotoMatch['unmatched']=[],seen=new Set<string>();
  for(const name of names){
    const key=imageKey(name),stem=photoStem(name);
    if(!key){unmatched.push({name,reason:'имя не по образцу <номер поста>_<порядок>.jpg'});continue;}
    if(seen.has(stem)){unmatched.push({name,reason:'второй файл с тем же номером и порядком'});continue;}
    seen.add(stem);
    const owner=byPost.get(key.postId)??byListed.get(stem);
    if(!owner){unmatched.push({name,reason:'в выгрузке нет поста с таким номером'});continue;}
    row(owner).photos.push({name,order:key.order,caption:captions.get(stem)??''});
  }
  if(names.length)for(const r of records){
    if(r.action==='error')continue;
    const missing=r.images.filter(i=>i.file&&!seen.has(photoStem(i.file))).map(i=>i.file!);
    if(missing.length)row(r).missing=missing;
  }
  let uploads=0;
  for(const e of rows.values()){
    e.photos.sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
    if(e.target==='replace'&&(e.missing.length||incomplete.has(e.line))){e.target=null;e.problem='В наборе не хватает файлов. Старая галерея останется на месте.';}
    if(e.target)uploads+=e.photos.length;
  }
  return {rows,unmatched,uploads};
}

/** Mark identical ordered galleries before import: the publication retains its photos and version. */
export function markUnchangedGallery(match:PhotoMatch,line:number,current:readonly GalleryFingerprint[],incoming:readonly GalleryFingerprint[]):boolean{
 const row=match.rows.get(line);
 if(row?.target!=='replace'||!incoming.length)return false;
 const unique=new Map<string,string>();
 for(const p of incoming)if(!unique.has(p.sha))unique.set(p.sha,galleryCaption(p.caption));
 if(unique.size!==current.length||![...unique].every(([sha,caption],i)=>sha===current[i].sha&&caption===current[i].caption))return false;
 row.target=null;row.unchanged=true;match.uploads-=row.photos.length;
 return true;
}
