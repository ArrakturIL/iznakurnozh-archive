/** Bulk import of archive texts (JSON Lines from an assistant) into the importer's private drafts. */
import {randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {can,isRole} from './roles.ts';
import {ArticleValidationError,validateDraft} from './article-service.ts';

type Reader=Pick<Client,'execute'>;
type Writer=Pick<Client,'execute'|'transaction'>;

export const IMPORT_MAX_BYTES=2_000_000;
export const IMPORT_MAX_ITEMS=200;
export const IMPORT_TITLE_FROM_BODY_MAX=120;
export const IMPORT_NOTE_MAX=500;
const KNOWN_FIELDS=new Set(['n','title','title_generated','author','body','source_url','source_published_at','rubric_slug','media','complete','note']);
const RIGHTS=new Set(['own','permission','review']);
const MEDIA_LINE=/^\[\[рис[.:]/u;

export class ImportError extends Error{
  readonly status:number;
  constructor(status:number,message:string){super(message);this.name='ImportError';this.status=status;}
}

export interface ParsedChunk{line:number;value?:unknown;error?:string}
export interface ParseResult{items:ParsedChunk[];ignored:{line:number;text:string}[]}

/**
 * Finds every top-level JSON object in pasted text: JSON Lines, a JSON array, pretty-printed objects,
 * several answers pasted together, code fences and chatter between them. Raw line breaks and tabs
 * inside strings (a common assistant mistake) are escaped instead of failing the whole object.
 */
export function parseImportText(text:string):ParseResult{
  const source=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const items:ParsedChunk[]=[];const ignored:{line:number;text:string}[]=[];
  let line=1,i=0,loose='',looseLine=1;
  const flushLoose=()=>{
    for(const [offset,part] of loose.split('\n').entries()){
      const t=part.trim().replace(/^[\[\],]+|[\[\],]+$/g,'').trim();
      if(t&&!/^```/.test(t))ignored.push({line:looseLine+offset,text:t.slice(0,160)});
    }
    loose='';
  };
  while(i<source.length){
    const ch=source[i];
    if(ch!=='{'){if(!loose)looseLine=line;loose+=ch;if(ch==='\n')line++;i++;continue;}
    flushLoose();
    const start=line;let depth=0,inString=false,escaped=false,out='',closed=false;
    for(;i<source.length;i++){
      const c=source[i];
      if(c==='\n')line++;
      if(inString){
        if(escaped){escaped=false;out+=c;continue;}
        if(c==='\\'){escaped=true;out+=c;continue;}
        if(c==='"'){inString=false;out+=c;continue;}
        if(c==='\n'){out+='\\n';continue;}
        if(c==='\t'){out+='\\t';continue;}
        if(c<' ')continue;
        out+=c;continue;
      }
      out+=c;
      if(c==='"')inString=true;
      else if(c==='{')depth++;
      else if(c==='}'){depth--;if(depth===0){closed=true;i++;break;}}
    }
    if(!closed){items.push({line:start,error:'Запись оборвана: объект не закрыт. Похоже, ответ обрезался — попроси повторить эту порцию.'});break;}
    try{items.push({line:start,value:JSON.parse(out)});}
    catch{items.push({line:start,error:'Запись не читается как JSON. Проверь кавычки и запятые.'});}
  }
  flushLoose();
  return {items,ignored};
}

const FACEBOOK_HOST=/^(?:www\.|m\.|web\.|mbasic\.|touch\.)?facebook\.com$/i;
/** One canonical spelling per Facebook post so the same post is recognised however it was copied. */
export function canonicalSourceUrl(value:string):string{
  const url=new URL(value);
  url.hash='';
  if(FACEBOOK_HOST.test(url.hostname)){
    url.hostname='www.facebook.com';
    const keep=new URLSearchParams();
    for(const key of ['story_fbid','id','fbid'])if(url.searchParams.has(key))keep.set(key,url.searchParams.get(key)!);
    url.search=keep.toString();
    url.pathname=url.pathname.replace(/\/groups\/([^/]+)\/permalink\//i,'/groups/$1/posts/').replace(/\/+$/,'')||'/';
  }
  return url.toString();
}
function sameUrlKey(value:unknown):string|null{
  if(typeof value!=='string'||!value)return null;
  try{return canonicalSourceUrl(value);}catch{return null;}
}

export interface ImportRow{
  line:number;n:number|null;
  title:string;titleGenerated:boolean;author:string;body:string;
  sourceUrl:string|null;publishedAt:string|null;rubricSlug:string|null;rubricLabel:string|null;
  media:string|null;complete:boolean|null;note:string|null;
  errors:string[];warnings:string[];
  duplicate:{id:string|null;title:string;status:string;reason:string}|null;
  action:'create'|'skip'|'error';
}
export interface ImportPreview{rows:ImportRow[];ignored:{line:number;text:string}[];counts:{create:number;skip:number;error:number}}

function str(v:unknown):string|null{return typeof v==='string'?v.normalize('NFC'):null;}
function cleanBody(v:string):string{return v.replace(/\r\n?/g,'\n').replace(/[ \t]+$/gm,'').trim();}
export function titleFromBody(body:string):string{
  const first=body.split('\n').map(s=>s.trim()).find(Boolean)??'';
  const sentence=(/^(.+?[.!?…])(?:\s|$)/u.exec(first)?.[1]??first).replace(/[.:;,]+$/u,'').trim();
  if(sentence.length<=IMPORT_TITLE_FROM_BODY_MAX)return sentence;
  const cut=sentence.slice(0,IMPORT_TITLE_FROM_BODY_MAX-1);
  return (cut.includes(' ')?cut.slice(0,cut.lastIndexOf(' ')):cut).replace(/[\s,;:—-]+$/u,'')+'…';
}
function parseDate(v:unknown,warnings:string[]):string|null{
  if(v===undefined||v===null||v==='')return null;
  if(typeof v!=='string'){warnings.push('Дата не строка — не сохранена.');return null;}
  const t=v.trim();
  const ru=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  const iso=ru?`${ru[3]}-${ru[2].padStart(2,'0')}-${ru[1].padStart(2,'0')}`:t;
  const d=new Date(iso+'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==iso){warnings.push(`Дата «${t.slice(0,40)}» не распознана — не сохранена.`);return null;}
  if(iso<'2004-01-01'||d.getTime()>Date.now()+86400000){warnings.push(`Дата ${iso} невозможна для поста — не сохранена.`);return null;}
  return iso;
}

/** Validates one record. Problems that make a draft impossible are errors; the rest are warnings to check by hand. */
function checkRecord(value:unknown,line:number,rubrics:Map<string,string>):ImportRow{
  const errors:string[]=[],warnings:string[]=[];
  const row:ImportRow={line,n:null,title:'',titleGenerated:false,author:'',body:'',sourceUrl:null,publishedAt:null,rubricSlug:null,rubricLabel:null,media:null,complete:null,note:null,errors,warnings,duplicate:null,action:'error'};
  if(!value||typeof value!=='object'||Array.isArray(value)){errors.push('Запись должна быть объектом { … }.');return row;}
  const r=value as Record<string,unknown>;
  const unknown=Object.keys(r).filter(k=>!KNOWN_FIELDS.has(k));
  if(unknown.length)warnings.push('Неизвестные поля пропущены: '+unknown.slice(0,6).join(', ')+'.');
  if(typeof r.n==='number'&&Number.isSafeInteger(r.n))row.n=r.n;
  const body=str(r.body);
  if(body===null||!cleanBody(body)){errors.push(unknown.some(k=>/text|content|текст/i.test(k))?'Нет поля body (текст лежит в другом поле — исправь название).':'Нет текста (поле body).');}
  else row.body=cleanBody(body);
  const author=str(r.author)?.trim()??'';
  if(!author)errors.push('Не указан автор (поле author).');else row.author=author;
  const title=str(r.title)?.replace(/\s+/g,' ').trim()??'';
  row.titleGenerated=r.title_generated===true;
  if(title)row.title=title;
  else if(row.body){row.title=titleFromBody(row.body);row.titleGenerated=true;}
  if(row.titleGenerated)warnings.push('Заголовок взят из первой фразы — придумай настоящий.');
  if(r.source_url===undefined||r.source_url===null||r.source_url===''){warnings.push('Нет ссылки на оригинал: сверить и поймать повтор будет нечем.');}
  else{
    const raw=str(r.source_url)?.trim()??'';
    try{
      const u=new URL(raw);
      if(u.protocol!=='https:'||u.username||u.password)throw new Error('scheme');
      row.sourceUrl=canonicalSourceUrl(raw);
      if(!FACEBOOK_HOST.test(u.hostname))warnings.push('Ссылка ведёт не на Facebook.');
      else if(/^\/share\//.test(u.pathname))warnings.push('Короткая ссылка share: повтор по ней ловится ненадёжно, лучше прямая ссылка на пост.');
      else if(!/\/groups\/[^/]+\/(posts|permalink)\/|story_fbid=/.test(u.pathname+u.search))warnings.push('Ссылка не похожа на пост в группе.');
    }catch{errors.push('Ссылка на оригинал должна быть полной https-ссылкой.');}
  }
  row.publishedAt=parseDate(r.source_published_at,warnings);
  if(!row.publishedAt&&(r.source_published_at==null||r.source_published_at===''))warnings.push('Нет даты публикации.');
  const rubric=str(r.rubric_slug)?.trim()??'';
  if(rubric&&rubrics.has(rubric)){row.rubricSlug=rubric;row.rubricLabel=rubrics.get(rubric)!;}
  else if(rubric)warnings.push(`Рубрики «${rubric.slice(0,40)}» нет — выберешь при отправке.`);
  const media=str(r.media)?.trim()??'';
  if(media&&!/^(нет|no|none|-)$/i.test(media)){row.media=media.slice(0,200);warnings.push('В оригинале есть вложения ('+row.media+'). Иллюстрации добавь вручную.');}
  if(r.complete===false){row.complete=false;warnings.push('Текст неполный или обрезан — допиши по оригиналу.');}
  else if(r.complete===true)row.complete=true;
  const note=str(r.note)?.trim()??'';
  if(note){row.note=note.slice(0,IMPORT_NOTE_MAX);warnings.push('Пометка: '+row.note);}
  if(row.body&&row.body.split('\n').some(l=>MEDIA_LINE.test(l.trim())))warnings.push('В тексте есть строка вида [[рис…]] — сайт примет её за иллюстрацию; поправь в черновике.');
  if(!errors.length){
    try{validateDraft({title:row.title,author:row.author,body:row.body,sourceUrl:row.sourceUrl,publishedAt:row.publishedAt,rightsStatus:'review'});}
    catch(e){errors.push(e instanceof ArticleValidationError&&e.message!=='Проверь поля публикации.'?e.message:
      row.title.length>250?'Заголовок длиннее 250 знаков.':row.author.length>150?'Имя автора длиннее 150 знаков.':row.body.length>200_000?'Текст длиннее 200 000 знаков.':'Поля не прошли проверку.');}
  }
  row.action=errors.length?'error':'create';
  return row;
}

async function requireImporter(db:Reader,actorId:string){
  const r=await db.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[actorId]});
  const role=r.rows[0]?.role;
  if(!isRole(role)||!can(role,'article:import'))throw new ImportError(403,'Недостаточно прав.');
}

/** Duplicates are checked against every article, including removed ones: a text taken down on request is never re-imported. */
async function markDuplicates(db:Reader,rows:ImportRow[]){
  const existing=await db.execute("SELECT id,title,status,source_url FROM articles WHERE source_url IS NOT NULL");
  const byUrl=new Map<string,{id:string;title:string;status:string}>();
  for(const a of existing.rows){const k=sameUrlKey(a.source_url);if(k&&!byUrl.has(k))byUrl.set(k,{id:String(a.id),title:String(a.title),status:String(a.status)});}
  const removals=await db.execute("SELECT source_url FROM removal_requests WHERE source_url IS NOT NULL AND status IN ('pending','reviewing','fulfilled')");
  const removed=new Set(removals.rows.map(x=>sameUrlKey(x.source_url)).filter((x):x is string=>!!x));
  const seenUrl=new Map<string,number>(),seenBody=new Map<string,number>();
  for(const row of rows){
    if(row.action!=='create')continue;
    const bodyKey=row.body.replace(/\s+/g,' ').toLowerCase();
    if(row.sourceUrl&&removed.has(row.sourceUrl)){row.duplicate={id:null,title:'',status:'removal',reason:'По этой ссылке есть заявление об изъятии — импорт запрещён.'};}
    else if(row.sourceUrl&&byUrl.has(row.sourceUrl)){
      const a=byUrl.get(row.sourceUrl)!;
      row.duplicate={...a,reason:a.status==='removed'?'Материал по этой ссылке удалён по заявлению — повторно не импортируется.':'Этот пост уже есть в архиве.'};
    }else if(row.sourceUrl&&seenUrl.has(row.sourceUrl)){row.duplicate={id:null,title:'',status:'batch',reason:`Повтор записи со строки ${seenUrl.get(row.sourceUrl)}.`};}
    else if(seenBody.has(bodyKey)){row.duplicate={id:null,title:'',status:'batch',reason:`Тот же текст, что в записи со строки ${seenBody.get(bodyKey)}.`};}
    else{
      const same=await db.execute({sql:'SELECT id,title,status FROM articles WHERE body=? LIMIT 1',args:[row.body]});
      const a=same.rows[0];
      if(a)row.duplicate={id:String(a.id),title:String(a.title),status:String(a.status),reason:String(a.status)==='removed'?'Такой текст удалён по заявлению — повторно не импортируется.':'Такой текст уже есть в архиве.'};
    }
    if(row.duplicate)row.action='skip';
    else{if(row.sourceUrl)seenUrl.set(row.sourceUrl,row.line);seenBody.set(bodyKey,row.line);}
  }
}

export async function previewImport(db:Reader,actorId:string,text:unknown):Promise<ImportPreview>{
  await requireImporter(db,actorId);
  if(typeof text!=='string'||!text.trim())throw new ImportError(400,'Вставь текст с записями.');
  if(new TextEncoder().encode(text).byteLength>IMPORT_MAX_BYTES)throw new ImportError(413,'Слишком большой объём. Раздели на части до 2 МБ.');
  const parsed=parseImportText(text);
  if(!parsed.items.length)throw new ImportError(400,'Не нашёл ни одной записи { … }. Нужен формат JSON Lines.');
  if(parsed.items.length>IMPORT_MAX_ITEMS)throw new ImportError(413,`За раз можно не больше ${IMPORT_MAX_ITEMS} записей, а здесь ${parsed.items.length}.`);
  const rubrics=new Map((await db.execute('SELECT slug,label FROM rubrics')).rows.map(r=>[String(r.slug),String(r.label)] as const));
  const rows=parsed.items.map(item=>{
    if(item.error){const row=checkRecord(null,item.line,rubrics);row.errors.splice(0,row.errors.length,item.error);return row;}
    return checkRecord(item.value,item.line,rubrics);
  });
  await markDuplicates(db,rows);
  const counts={create:0,skip:0,error:0};for(const r of rows)counts[r.action]++;
  return {rows,ignored:parsed.ignored,counts};
}

function importDescription(row:ImportRow):string{
  const parts=['Импорт из выгрузки, сверить с оригиналом.'];
  if(row.titleGenerated)parts.push('Заголовок взят из первой фразы.');
  if(row.complete===false)parts.push('Текст неполный.');
  if(row.media)parts.push('Вложения в оригинале: '+row.media+'.');
  if(!row.sourceUrl)parts.push('Нет ссылки на оригинал.');
  if(row.note)parts.push('Пометка: '+row.note);
  return parts.join(' ').slice(0,1000);
}

export interface ImportResult{created:{id:string;title:string}[];preview:ImportPreview}
/**
 * Creates private drafts owned by the importer, all or nothing. The client sends the number of drafts it
 * showed; if the server now counts differently (another import ran, data changed), nothing is written.
 */
export async function commitImport(db:Writer,actorId:string,input:{text:unknown;rightsStatus:unknown;expectedCreate:unknown}):Promise<ImportResult>{
  if(typeof input.rightsStatus!=='string'||!RIGHTS.has(input.rightsStatus))throw new ImportError(400,'Выбери основание для публикации.');
  const tx=await db.transaction('write');
  try{
    const preview=await previewImport(tx,actorId,input.text);
    if(preview.counts.create!==input.expectedCreate)throw new ImportError(409,'Состав изменился с момента проверки. Проверь записи ещё раз.');
    if(!preview.counts.create)throw new ImportError(400,'Нечего импортировать: все записи с ошибками или уже есть.');
    const created:{id:string;title:string}[]=[];
    for(const row of preview.rows){
      if(row.action!=='create')continue;
      const id=randomUUID();
      await tx.execute({sql:`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,source_url,source_published_at,rights_status,rubric_slug)
        VALUES(?,?,?,?,?,?,?,?,?)`,args:[id,actorId,row.title,row.author,row.body,row.sourceUrl,row.publishedAt,input.rightsStatus,row.rubricSlug]});
      await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.imported','article',?,?)",
        args:[randomUUID(),actorId,id,importDescription(row)]});
      created.push({id,title:row.title});
    }
    await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'import.batch','import',?,?)",
      args:[randomUUID(),actorId,randomUUID(),`Создано черновиков: ${created.length}, пропущено: ${preview.counts.skip}, с ошибками: ${preview.counts.error}.`]});
    await tx.commit();
    return {created,preview};
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
