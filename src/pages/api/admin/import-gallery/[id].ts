import type {APIRoute} from 'astro';
import {IMPORT_GALLERY_MAX_BYTES} from '../../../../lib/import-photos';
import {MEDIA_MAX_ACTIVE} from '../../../../lib/media';
import {ImportError} from '../../../../server/article-import';
import {database} from '../../../../server/db';
import {jsonResult,validWriteOrigin} from '../../../../server/http';
import {replaceImportedGallery} from '../../../../server/import-photo-gallery';
import {purgeArticleMediaCache} from '../../../../server/media-cache';
import {consumeRateLimit,hashedRateSubject,throttledResponse} from '../../../../server/rate-limit';
import {requireAccount} from '../../../../server/require-account';
import {can} from '../../../../server/roles';
import {MediaError} from '../../../../server/webp';

export const prerender=false;
const FORM_LIMIT=IMPORT_GALLERY_MAX_BYTES+64_000;

async function readGalleryForm(request:Request){
 if(!request.headers.get('content-type')?.startsWith('multipart/form-data;'))throw new MediaError(400,'Ожидался набор фотографий.');
 const length=request.headers.get('content-length');
 if(length&&(!/^\d+$/.test(length)||Number(length)>FORM_LIMIT))throw new MediaError(413,'Фото одной публикации слишком велики для замены.');
 if(!request.body)throw new MediaError(400,'Фото не получены.');
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];
 let size=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;
   if(size>FORM_LIMIT)throw new MediaError(413,'Фото одной публикации слишком велики для замены.');
   chunks.push(value);}
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const body=new Uint8Array(size);let off=0;
 for(const chunk of chunks){body.set(chunk,off);off+=chunk.length;}
 return new Response(body,{headers:{'Content-Type':request.headers.get('content-type')!}}).formData().catch(()=>{throw new MediaError(400,'Некорректный набор фотографий.');});
}

export const POST:APIRoute=async({request,params})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 if(!can(account.role,'article:import'))return jsonResult(403,{error:'Недостаточно прав.'});
 if(typeof params.id!=='string'||!/^[a-f0-9-]{36}$/i.test(params.id))return jsonResult(404,{error:'Материал не найден.'});
 try{
  const form=await readGalleryForm(request), files=form.getAll('photos'), caps=form.getAll('captions');
  const source=form.get('sourceUrl'), version=form.get('version');
  if(!files.length||files.length>MEDIA_MAX_ACTIVE||files.length!==caps.length||!files.every((f):f is File=>f instanceof File&&f.type==='image/webp')||
    !caps.every(c=>typeof c==='string')||typeof source!=='string'||source.length>2048||typeof version!=='string'||!/^\d+$/.test(version))
      return jsonResult(400,{error:'Некорректный набор фотографий. Проверь архив ещё раз.'});
  const db=database();
  const limit=await consumeRateLimit(db,'import-media',hashedRateSubject(process.env.ABUSE_HASH_KEY,'user:'+account.id),undefined,undefined,files.length);
  if(!limit.allowed)return throttledResponse(limit.retryAfter);
  const photos=await Promise.all(files.map(async(f,i)=>({bytes:new Uint8Array(await f.arrayBuffer()),caption:caps[i] as string})));
  const result=await replaceImportedGallery(db,account.id,params.id,{sourceUrl:source,version:Number(version),photos});
  if(result.changed)await purgeArticleMediaCache(params.id);
  return jsonResult(200,result);
 }catch(e){return e instanceof MediaError||e instanceof ImportError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Не удалось заменить фото. Проверь импорт ещё раз.'});}
};
