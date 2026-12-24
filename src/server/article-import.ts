/** Bulk import of archive texts (JSON Lines from an assistant) into the importer's private drafts. */
import {randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {can,isRole} from './roles.ts';
import {ArticleValidationError,ARTICLE_TITLE_MAX,IMPORTED_ARTICLE,validateDraft,validateRubric} from './article-service.ts';
import {listPublishedMedia,uploadMedia,validateMediaReferences} from './media-service.ts';
import {MediaError} from './webp.ts';
import {archiveAuthorAliasesReady,archiveCardForProfile,canonicalFacebookProfile,facebookAuthorsReady} from './facebook-authors.ts';
import {mediaToken,referencedMedia,resolveMediaRef,tokenId,MEDIA_MAX_ACTIVE} from '../lib/media.ts';
import {canonicalSourceUrl,FACEBOOK_HOST,sourceUrlKey} from '../lib/source-url.ts';
import {formatEventTime} from '../lib/ru-date.ts';
import {forgetPurgedSource,purgedSourceLookup} from './purged-sources.ts';
import {imageKey,postIdFromUrl,type GalleryFingerprint} from '../lib/import-photos.ts';
export {canonicalSourceUrl} from '../lib/source-url.ts';
export {IMAGE_NAME,imageKey,postIdFromUrl} from '../lib/import-photos.ts';

type Reader=Pick<Client,'execute'>;
type Writer=Pick<Client,'execute'|'transaction'>;

export const IMPORT_MAX_BYTES=2_000_000;
export const IMPORT_MAX_ITEMS=200;
export const IMPORT_TITLE_FROM_BODY_MAX=120;
export const IMPORT_NOTE_MAX=500;
const KNOWN_FIELDS=new Set(['n','title','title_generated','subtitle','author','author_url','body','source_url','source_published_at','rubric_slug','media','complete','note','images']);
const RIGHTS=new Set(['own','permission','review']);
const MEDIA_LINE=/^\[\[рис[.:]/u;
export const IMPORT_IMAGES_MAX_NAMES=500;
export const IMAGE_CAPTION_MAX=300;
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

export interface ImportRow{
  line:number;n:number|null;
  title:string;titleGenerated:boolean;subtitle:string|null;author:string;authorUrl:string|null;body:string;
  sourceUrl:string|null;publishedAt:string|null;rubricSlug:string|null;rubricLabel:string|null;
  media:string|null;complete:boolean|null;note:string|null;
  images:{file:string|null;caption:string|null}[];
  errors:string[];warnings:string[];
  photoReplaceVersion?:number;
  publishedGallery?:GalleryFingerprint[];
  duplicate:{id:string|null;title:string;status:string;reason:string}|null;
  /** The owner deleted this post for good: 'kept' — skipped, 'restored' — asked back, will be created again. */
  purged:'kept'|'restored'|null;
  /** For action 'update': what the corrected record changes in the post already on the site, in plain words. */
  changes:string[];
  action:'create'|'update'|'skip'|'error';
}
export interface ImportPreview{rows:ImportRow[];ignored:{line:number;text:string}[];counts:{create:number;update:number;skip:number;error:number}}
/** Which fields the record itself named (not derived from the body or guessed from a hashtag): only those may overwrite a post. */
const GIVEN=new WeakMap<ImportRow,{title:boolean;rubric:boolean}>();

function str(v:unknown):string|null{return typeof v==='string'?v.normalize('NFC'):null;}
function cleanBody(v:string):string{return v.replace(/\r\n?/g,'\n').replace(/[ \t]+$/gm,'').trim();}
/** Strip export labels, never hashtags mentioned in a sentence or Markdown headings. */
const HASHTAG_LINE=/^(?:#[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*[.,;:!·•|\s]*)+$/u;
const HASHTAG_LABEL=/^(?:теги|хештеги|хэштеги|hashtags|tags)\s*[:：]\s*/iu;
function tagsOnLine(line:string):string[]{
  const candidate=line.replace(/[\u200B\u200C\u200D\u2060\uFEFF]/gu,'').trim()
    .replace(/^[-*•]\s+/u,'').replace(HASHTAG_LABEL,'');
  return HASHTAG_LINE.test(candidate)?(candidate.match(/#[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*/gu)??[]):[];
}
export function stripHashtagLines(body:string):{body:string;tags:string[]}{
  const tags:string[]=[],lines=body.split('\n');
  const kept=lines.filter((line,i)=>{
    const found=tagsOnLine(line);
    if(found.length){tags.push(...found);return false;}
    const trimmed=line.trim().replace(/^[-*•]\s+/u,'');
    return !(HASHTAG_LABEL.test(trimmed)&&!trimmed.replace(HASHTAG_LABEL,'')&&i+1<lines.length&&tagsOnLine(lines[i+1]).length);
  });
  return {body:kept.join('\n').replace(/\n{3,}/g,'\n\n').trim(),tags};
}
/** Facebook exports a tagged person as «@[<profile id>:2048:Имя]»: readers need the name, and the id is personal data. */
const MENTION_CODE=/@\[\d+:\d+:([^\]\n]+)\]/gu;
const plainMentions=(value:string)=>value.replace(MENTION_CODE,'$1');
/** «#изнакурнож_история» → rubric labelled «История», when the record names no rubric of its own. */
function rubricFromTags(tags:string[],rubrics:Map<string,string>):string|null{
  for(const tag of tags){const word=tag.slice(1).toLowerCase().replace(/^изнакурнож_/u,'');for(const [slug,label] of rubrics)if(label.toLowerCase()===word)return slug;}
  return null;
}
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
  const row:ImportRow={line,n:null,title:'',titleGenerated:false,subtitle:null,author:'',authorUrl:null,body:'',sourceUrl:null,publishedAt:null,rubricSlug:null,rubricLabel:null,media:null,complete:null,note:null,images:[],errors,warnings,duplicate:null,purged:null,changes:[],action:'error'};
  if(!value||typeof value!=='object'||Array.isArray(value)){errors.push('Запись должна быть объектом { … }.');return row;}
  const r=value as Record<string,unknown>;
  let tags:string[]=[];
  const unknown=Object.keys(r).filter(k=>!KNOWN_FIELDS.has(k));
  if(unknown.length)warnings.push('Неизвестные поля пропущены: '+unknown.slice(0,6).join(', ')+'.');
  if(typeof r.n==='number'&&Number.isSafeInteger(r.n))row.n=r.n;
  const body=str(r.body);
  if(body===null||!cleanBody(body)){errors.push(unknown.some(k=>/text|content|текст/i.test(k))?'Нет поля body (текст лежит в другом поле — исправь название).':'Нет текста (поле body).');}
  else{
    const plain=plainMentions(body);
    if(plain!==body)warnings.push('Служебные коды упоминаний Facebook заменены именами.');
    const stripped=stripHashtagLines(cleanBody(plain));
    row.body=stripped.body;tags=stripped.tags;
    if(!row.body)errors.push('Кроме хэштегов, текста нет.');
    else if(tags.length)warnings.push('Сняты хэштеги: '+[...new Set(tags)].slice(0,8).join(' ')+'.');
  }
  const author=str(r.author)?.trim()??'';
  if(!author)errors.push('Не указан автор (поле author).');else row.author=author;
  if(r.author_url===undefined||r.author_url===null||r.author_url==='')warnings.push('Нет ссылки на профиль автора (author_url): пост не привяжется к участнику сайта.');
  else{
    row.authorUrl=typeof r.author_url==='string'?canonicalFacebookProfile(r.author_url):null;
    if(!row.authorUrl)warnings.push('Ссылка на профиль автора не распознана (нужен личный профиль Facebook) — не сохранена.');
  }
  const title=plainMentions(str(r.title)??'').replace(/\s+/g,' ').trim();
  row.titleGenerated=r.title_generated===true;
  GIVEN.set(row,{title:!!title,rubric:false});
  if(title)row.title=title;
  else if(row.body){row.title=titleFromBody(row.body);row.titleGenerated=true;}
  if(row.titleGenerated)warnings.push('Заголовок взят из первой фразы — придумай настоящий.');
  if(r.subtitle!==undefined&&r.subtitle!==null){
    const subtitle=str(r.subtitle);
    if(subtitle===null)warnings.push('Подзаголовок (поле subtitle) должен быть строкой — не сохранён.');
    else row.subtitle=plainMentions(subtitle).replace(/\s+/g,' ').trim()||null;
  }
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
  const byLabel=rubric?[...rubrics].find(([,label])=>label.toLowerCase()===rubric.toLowerCase())?.[0]:undefined;
  if(rubric&&(rubrics.has(rubric.toLowerCase())||byLabel)){row.rubricSlug=rubrics.has(rubric.toLowerCase())?rubric.toLowerCase():byLabel!;row.rubricLabel=rubrics.get(row.rubricSlug)!;GIVEN.get(row)!.rubric=true;}
  else if(rubric)warnings.push(`Рубрики «${rubric.slice(0,40)}» нет — выберешь при отправке.`);
  if(!row.rubricSlug){const guess=rubricFromTags(tags,rubrics);if(guess){row.rubricSlug=guess;row.rubricLabel=rubrics.get(guess)!;warnings.push(`Рубрика «${row.rubricLabel}» — по хэштегу, проверь.`);}}
  const media=str(r.media)?.trim()??'';
  if(media&&!/^(нет|no|none|-)$/i.test(media))row.media=media.slice(0,200);
  if(r.images!==undefined&&r.images!==null){
    if(!Array.isArray(r.images))warnings.push('Поле images должно быть списком — фото не учтены.');
    else{
      const postId=postIdFromUrl(row.sourceUrl);
      for(const [i,img] of r.images.entries()){
        const o=img&&typeof img==='object'?img as Record<string,unknown>:{};
        const file=str(o.file)?.trim()||null,caption=plainMentions(str(o.caption)??'').replace(/\s+/g,' ').trim().slice(0,IMAGE_CAPTION_MAX)||null;
        if(!file){warnings.push(`Фото ${i+1} не скачалось — добавь его вручную по оригиналу.`);row.images.push({file:null,caption});continue;}
        const key=imageKey(file);
        if(!key)warnings.push(`Имя файла «${file.slice(0,60)}» не по образцу <номер поста>_<порядок>.jpg — такой файл не привяжется.`);
        else if(postId&&key.postId!==postId)warnings.push(`Файл ${file.slice(0,60)} назван по другому посту (${key.postId}) — привяжется к нему, а не к этому.`);
        row.images.push({file,caption});
      }
      if(row.images.filter(x=>x.file).length>MEDIA_MAX_ACTIVE)warnings.push(`Фото больше ${MEDIA_MAX_ACTIVE} — в материал поместятся только первые ${MEDIA_MAX_ACTIVE}.`);
    }
  }
  const expected=row.images.filter(x=>x.file).length;
  if(expected)warnings.push(`Фото: ${expected}. Приложи ZIP с ними — они встанут в конец текста${row.images.some(x=>x.caption)?' с подписями':''}.`);
  else if(row.media){
    if(/^(?:ссылк[аи](?=[\s:：.,;]|$)|links?\b|https?:\/\/)/iu.test(row.media))
      warnings.push('В выгрузке указана ссылка. Если она уже есть в тексте, ничего прикладывать не нужно.');
    else if(/^(?:\d+\s+)?(?:фото|фотографи[яий]|изображени[еяй]|картинк[аи]|photos?|images?)(?=[\s:：.,;]|$)/iu.test(row.media))
      warnings.push('В оригинале есть вложения ('+row.media+'). Приложи фото ZIP-архивом или добавь вручную.');
    else warnings.push('Примечание к материалам в выгрузке: '+row.media+'.');
  }
  if(expected&&!postIdFromUrl(row.sourceUrl))warnings.push('По ссылке не определить номер поста — фото к этому черновику не привяжутся автоматически.');
  if(r.complete===false){row.complete=false;warnings.push('Текст неполный или обрезан — допиши по оригиналу.');}
  else if(r.complete===true)row.complete=true;
  const note=str(r.note)?.trim()??'';
  if(note){row.note=note.slice(0,IMPORT_NOTE_MAX);warnings.push('Пометка: '+row.note);}
  if(row.body&&row.title){
    const norm=(v:string)=>v.toLowerCase().replace(/[\s.!?…:;,«»"]+/gu,' ').trim();
    const first=row.body.split('\n').map(l=>l.trim()).find(l=>l&&!/^#\S+$/u.test(l))??'';
    if(first&&norm(first)===norm(row.title))warnings.push('Заголовок повторяется первой строкой текста — убери её в черновике.');
  }
  if(row.body&&row.body.split('\n').some(l=>MEDIA_LINE.test(l.trim())))warnings.push('В тексте есть строка вида [[рис…]] — сайт примет её за иллюстрацию; поправь в черновике.');
  if(!errors.length){
    try{validateDraft({title:row.title,subtitle:row.subtitle,author:row.author,body:row.body,sourceUrl:row.sourceUrl,publishedAt:row.publishedAt,rightsStatus:'review'});}
    catch(e){errors.push(e instanceof ArticleValidationError&&e.message!=='Проверь поля публикации.'?e.message:
      row.title.length>ARTICLE_TITLE_MAX?`Заголовок длиннее ${ARTICLE_TITLE_MAX} знаков.`:row.author.length>150?'Имя автора длиннее 150 знаков.':row.body.length>200_000?'Текст длиннее 200 000 знаков.':'Поля не прошли проверку.');}
  }
  row.action=errors.length?'error':'create';
  return row;
}

export async function requireImporter(db:Reader,actorId:string){
  const r=await db.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[actorId]});
  const role=r.rows[0]?.role;
  if(!isRole(role)||!can(role,'article:import'))throw new ImportError(403,'Недостаточно прав.');
}

interface ExistingPost{submitterId:string;id:string;title:string;subtitle:string|null;status:string;body:string;author:string;publishedAt:string|null;rubricSlug:string|null;version:number;imported:boolean;editedOnSite:boolean}
const OPEN_EDIT="('draft','submitted','under_review','changes_requested')";
async function existingPost(db:Reader,id:string):Promise<ExistingPost|null>{
  const a=(await db.execute({sql:`SELECT id,submitter_id,title,subtitle,status,body,attributed_author_name,source_published_at,rubric_slug,version,
    ${IMPORTED_ARTICLE} AS imported,
    (EXISTS(SELECT 1 FROM article_revisions r WHERE r.article_id=articles.id AND r.editor_id<>articles.submitter_id)
     OR EXISTS(SELECT 1 FROM article_edits e WHERE e.article_id=articles.id AND e.status IN ${OPEN_EDIT})) AS edited
    FROM articles WHERE id=?`,args:[id]})).rows[0];
  return a?{submitterId:String(a.submitter_id),id:String(a.id),title:String(a.title),subtitle:a.subtitle==null?null:String(a.subtitle),status:String(a.status),body:String(a.body),author:String(a.attributed_author_name),
    publishedAt:a.source_published_at==null?null:String(a.source_published_at),rubricSlug:a.rubric_slug==null?null:String(a.rubric_slug),
    version:Number(a.version),imported:Number(a.imported)===1,editedOnSite:Number(a.edited)===1}:null;
}
export async function requireGalleryReplacement(db:Reader,actorId:string,id:string,sourceUrl:string,version:number){
  await requireImporter(db,actorId);
  const post=await existingPost(db,id);
  const key=sourceUrlKey(sourceUrl);
  const link=(await db.execute({sql:'SELECT source_url FROM articles WHERE id=?',args:[id]})).rows[0]?.source_url;
  if(!post?.imported||post.submitterId!==actorId||post.status!=='published'||!key||sourceUrlKey(link)!==key)
    throw new ImportError(409,'Фото можно заменить только у своего опубликованного импорта по той же ссылке.');
  const removals=await db.execute("SELECT source_url FROM removal_requests WHERE source_url IS NOT NULL AND status IN ('pending','reviewing','fulfilled')");
  if(removals.rows.some(r=>sourceUrlKey(r.source_url)===key))throw new ImportError(409,'По этой ссылке есть заявление об изъятии. Фото не изменены.');
  if(post.editedOnSite||post.version!==version)throw new ImportError(409,'Материал изменился или правился на сайте. Проверь импорт ещё раз.');
  return post;
}
const clip=(v:string)=>v.length>80?v.slice(0,79)+'…':v;
/** Photo marks added on the site stay: the corrected record carries only the text. */
function bodyKeepingPhotos(old:string,next:string):{body:string;text:string}{
  const lines=old.split('\n'),marks=lines.filter(l=>tokenId(l.trim()));
  const text=lines.filter(l=>!tokenId(l.trim())).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  return {text,body:marks.length&&!referencedMedia(next).length?next+'\n\n'+marks.map(l=>l.trim()).join('\n'):next};
}
/**
 * What a corrected record would change in a post that an earlier import put on the site. Only fields the record
 * names overwrite: a title made from the first sentence or a rubric guessed from a hashtag never replaces the site's.
 */
function plannedChanges(row:ImportRow,a:ExistingPost){
  const given=GIVEN.get(row)??{title:false,rubric:false};
  const changes:string[]=[];
  const title=given.title&&row.title!==a.title?row.title:a.title;
  if(title!==a.title)changes.push(`заголовок: «${clip(a.title)}» → «${clip(title)}»`);
  const subtitle=row.subtitle??a.subtitle;
  if(subtitle!==a.subtitle)changes.push(`подзаголовок: ${a.subtitle?`«${clip(a.subtitle)}»`:'не было'} → «${clip(subtitle!)}»`);
  const kept=bodyKeepingPhotos(a.body,row.body);
  const body=kept.text===row.body?a.body:kept.body;
  if(body!==a.body)changes.push(`текст: было ${a.body.length.toLocaleString('ru-RU')} знаков, станет ${body.length.toLocaleString('ru-RU')}`);
  if(row.author!==a.author)changes.push(`автор: «${clip(a.author)}» → «${clip(row.author)}»`);
  const publishedAt=row.publishedAt??a.publishedAt;
  if(publishedAt!==a.publishedAt)changes.push(`дата: ${a.publishedAt??'не было'} → ${publishedAt}`);
  const rubricSlug=given.rubric&&row.rubricSlug?row.rubricSlug:a.rubricSlug;
  if(rubricSlug!==a.rubricSlug)changes.push(`рубрика: ${a.rubricSlug??'без рубрики'} → ${row.rubricLabel??rubricSlug}`);
  return {changes,set:{title,subtitle,body,author:row.author,publishedAt,rubricSlug}};
}

/**
 * Duplicates are checked against every article, including removed ones: a text taken down on request is never re-imported.
 * A post that an earlier import put on the site is updated from a corrected record instead of skipped, unless it was
 * hidden, removed or edited on the site by someone else (those edits are never overwritten).
 */
async function markDuplicates(db:Reader,actorId:string,rows:ImportRow[],withGalleries:boolean,restore:ReadonlySet<string>){
  const existing=await db.execute("SELECT id,title,status,source_url FROM articles WHERE source_url IS NOT NULL");
  const byUrl=new Map<string,{id:string;title:string;status:string}>(), ambiguous=new Set<string>();
  for(const a of existing.rows){
    const k=sourceUrlKey(a.source_url);if(!k)continue;
    if(byUrl.has(k))ambiguous.add(k);else byUrl.set(k,{id:String(a.id),title:String(a.title),status:String(a.status)});
  }
  const removals=await db.execute("SELECT source_url FROM removal_requests WHERE source_url IS NOT NULL AND status IN ('pending','reviewing','fulfilled')");
  const removed=new Set(removals.rows.map(x=>sourceUrlKey(x.source_url)).filter((x):x is string=>!!x));
  const purgedSource=await purgedSourceLookup(db);
  const seenUrl=new Map<string,number>(),seenBody=new Map<string,number>();
  for(const row of rows){
    if(row.action!=='create')continue;
    const bodyKey=row.body.replace(/\s+/g,' ').toLowerCase();
    if(row.sourceUrl&&removed.has(row.sourceUrl)){row.duplicate={id:null,title:'',status:'removal',reason:'По этой ссылке есть заявление об изъятии — импорт запрещён.'};}
    else if(row.sourceUrl&&seenUrl.has(row.sourceUrl)){row.duplicate={id:null,title:'',status:'batch',reason:`Повтор записи со строки ${seenUrl.get(row.sourceUrl)}.`};}
    else if(row.sourceUrl&&byUrl.has(row.sourceUrl)){
      const a=byUrl.get(row.sourceUrl)!;
      if(a.status==='removed')row.duplicate={...a,reason:'Материал по этой ссылке удалён по заявлению — повторно не импортируется.'};
      else{
        const post=await existingPost(db,a.id);
        if(!post?.imported)row.duplicate={...a,reason:'Этот пост уже есть в архиве.'};
        else if(post.status==='hidden')row.duplicate={...a,reason:'Этот пост скрыт — импорт его не меняет.'};
        else if(post.editedOnSite)row.duplicate={...a,reason:'Этот пост правили на сайте — импорт не перезапишет правки, исправь вручную.'};
        else{
          if(post.status==='published'&&post.submitterId===actorId&&!ambiguous.has(row.sourceUrl)){
            row.photoReplaceVersion=post.version;
            if(withGalleries){
              const media=await listPublishedMedia(db,a.id);
              const refs=post.body.split('\n').map(l=>tokenId(l.trim())).filter((l):l is string=>l!==null);
              const ordered=refs.map(ref=>resolveMediaRef(ref,media));
              const distinct=new Set(ordered.map(m=>m?.id));
              if(ordered.length===media.length&&distinct.size===media.length&&!distinct.has(undefined))
                row.publishedGallery=ordered.map(m=>({sha:m!.sha256,caption:m!.caption}));
            }
          }
          const plan=plannedChanges(row,post);
          if(plan.changes.length){row.changes=plan.changes;row.action='update';row.duplicate={...a,reason:'Этот пост уже есть — он обновится.'};}
          else row.duplicate={...a,reason:'Этот пост уже есть в архиве, без изменений.'};
        }
      }
    }
    else if(row.sourceUrl&&purgedSource(row.sourceUrl)&&!restore.has(row.sourceUrl)){
      const {at,reason}=purgedSource(row.sourceUrl)!;
      row.purged='kept';row.duplicate={id:null,title:'',status:'purged',reason:`Этот пост удалён навсегда ${formatEventTime(at)}. Причина: ${reason}`};
    }
    else if(seenBody.has(bodyKey)){row.duplicate={id:null,title:'',status:'batch',reason:`Тот же текст, что в записи со строки ${seenBody.get(bodyKey)}.`};}
    else{
      const same=await db.execute({sql:'SELECT id,title,status FROM articles WHERE body=? LIMIT 1',args:[row.body]});
      const a=same.rows[0];
      if(a)row.duplicate={id:String(a.id),title:String(a.title),status:String(a.status),reason:String(a.status)==='removed'?'Такой текст удалён по заявлению — повторно не импортируется.':'Такой текст уже есть в архиве.'};
    }
    if(row.duplicate&&row.action==='create')row.action='skip';
    if(row.action==='create'&&row.sourceUrl&&purgedSource(row.sourceUrl)){row.purged='restored';row.warnings.push('Этот пост был удалён навсегда. Он появится снова, потому что ты решил его вернуть.');}
    if(row.action!=='skip'){if(row.sourceUrl)seenUrl.set(row.sourceUrl,row.line);seenBody.set(bodyKey,row.line);}
  }
}

export async function previewImport(db:Reader,actorId:string,text:unknown,withGalleries=false,restore:unknown=[]):Promise<ImportPreview>{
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
  const wanted=new Set((Array.isArray(restore)?restore.slice(0,IMPORT_MAX_ITEMS):[]).map(sourceUrlKey).filter((k):k is string=>!!k));
  await markDuplicates(db,actorId,rows,withGalleries,wanted);
  if(rows.some(r=>r.authorUrl)&&!await facebookAuthorsReady(db))
    for(const r of rows)if(r.authorUrl){r.authorUrl=null;r.warnings.push('Привязка к профилю автора включится после миграции 0014 — пока ссылка на профиль не сохранится.');}
  const counts={create:0,update:0,skip:0,error:0};for(const r of rows)counts[r.action]++;
  return {rows,ignored:parsed.ignored,counts};
}

function importDescription(row:ImportRow):string{
  const parts=['Импорт из выгрузки, сверить с оригиналом.'];
  if(row.titleGenerated)parts.push('Заголовок взят из первой фразы.');
  if(row.complete===false)parts.push('Текст неполный.');
  if(row.media)parts.push('Пометка о материалах в выгрузке: '+row.media+'.');
  if(row.images.length)parts.push(`Фото по выгрузке: ${row.images.length}, не скачано: ${row.images.filter(x=>!x.file).length}.`);
  if(!row.sourceUrl)parts.push('Нет ссылки на оригинал.');
  if(row.note)parts.push('Пометка: '+row.note);
  return parts.join(' ').slice(0,1000);
}

export interface ImportResult{created:{id:string;title:string;postId:string|null}[];updated:{id:string;title:string;version:number}[];preview:ImportPreview}
/**
 * Creates private drafts owned by the importer and updates posts an earlier import created, all or nothing.
 * The client sends the numbers it showed; if the server now counts differently (another import ran, data changed),
 * nothing is written. Updated posts keep their status: a published post stays published.
 */
export async function commitImport(db:Writer,actorId:string,input:{text:unknown;rightsStatus:unknown;expectedCreate:unknown;expectedUpdate?:unknown;restore?:unknown}):Promise<ImportResult>{
  const rights=typeof input.rightsStatus==='string'&&RIGHTS.has(input.rightsStatus)?input.rightsStatus:null;
  if(!rights&&input.expectedCreate!==0)throw new ImportError(400,'Выбери основание для публикации.');
  const tx=await db.transaction('write');
  try{
    const preview=await previewImport(tx,actorId,input.text,false,input.restore);
    if(preview.counts.create!==input.expectedCreate||preview.counts.update!==(input.expectedUpdate??0))throw new ImportError(409,'Состав изменился с момента проверки. Проверь записи ещё раз.');
    if(!preview.counts.create&&!preview.counts.update)throw new ImportError(400,'Нечего импортировать: все записи с ошибками или уже есть без изменений.');
    const created:ImportResult['created']=[],updated:ImportResult['updated']=[];
    for(const row of preview.rows){
      if(row.action!=='update'||!row.duplicate?.id)continue;
      const post=await existingPost(tx,row.duplicate.id);
      if(!post)throw new ImportError(409,'Состав изменился с момента проверки. Проверь записи ещё раз.');
      const {set}=plannedChanges(row,post);
      const r=await tx.execute({sql:`UPDATE articles SET title=?,subtitle=?,body=?,attributed_author_name=?,source_published_at=?,rubric_slug=?,version=version+1,
        edited_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=?`,
        args:[set.title,set.subtitle,set.body,set.author,set.publishedAt,set.rubricSlug,post.id,post.version]});
      if(r.rowsAffected!==1)throw new ImportError(409,'Пост изменился во время импорта. Проверь записи ещё раз.');
      await tx.execute({sql:'INSERT INTO article_revisions(id,article_id,version,editor_id,title,subtitle,body,rubric_slug) VALUES(?,?,?,?,?,?,?,?)',args:[randomUUID(),post.id,post.version+1,actorId,set.title,set.subtitle,set.body,set.rubricSlug]});
      await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.import_updated','article',?,?)",
        args:[randomUUID(),actorId,post.id,('По исправленной выгрузке: '+row.changes.join('; ')+'.').slice(0,1000)]});
      updated.push({id:post.id,title:set.title,version:post.version+1});
    }
    const hasAliases=preview.rows.some(row=>row.action==='create'&&row.authorUrl)&&await archiveAuthorAliasesReady(tx);
    for(const row of preview.rows){
      if(row.action!=='create')continue;
      if(!rights)throw new ImportError(400,'Выбери основание для публикации.');
      const id=randomUUID();
      const authorId=row.authorUrl?await archiveCardForProfile(tx,row.authorUrl,row.author,hasAliases):null;
      await tx.execute({sql:`INSERT INTO articles(id,submitter_id,author_id,title,subtitle,attributed_author_name,body,source_url,source_published_at,rights_status,rubric_slug)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,args:[id,actorId,authorId,row.title,row.subtitle,row.author,row.body,row.sourceUrl,row.publishedAt,rights,row.rubricSlug]});
      await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.imported','article',?,?)",
        args:[randomUUID(),actorId,id,importDescription(row)]});
      if(row.purged==='restored')await forgetPurgedSource(tx,row.sourceUrl!);
      created.push({id,title:row.title,postId:postIdFromUrl(row.sourceUrl)});
    }
    await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'import.batch','import',?,?)",
      args:[randomUUID(),actorId,randomUUID(),`Создано черновиков: ${created.length}, обновлено: ${updated.length}, пропущено: ${preview.counts.skip}, с ошибками: ${preview.counts.error}.`]});
    await tx.commit();
    return {created,updated,preview};
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
}

export interface ImagePlanFile{name:string;articleId:string|null;title:string|null;postId:string|null;order:number;problem:string|null}
/**
 * Matches photo file names to the importer's own drafts by the post id in their source link.
 * Only drafts the importer may still edit receive photos; anything else is explained, never guessed.
 */
export async function planImportImages(db:Reader,actorId:string,names:unknown):Promise<ImagePlanFile[]>{
  await requireImporter(db,actorId);
  if(!Array.isArray(names)||!names.length)throw new ImportError(400,'Не выбраны файлы.');
  if(names.length>IMPORT_IMAGES_MAX_NAMES)throw new ImportError(413,`За раз не больше ${IMPORT_IMAGES_MAX_NAMES} файлов.`);
  const mine=await db.execute({sql:'SELECT id,title,status,source_url FROM articles WHERE submitter_id=? AND source_url IS NOT NULL',args:[actorId]});
  const byPost=new Map<string,{id:string;title:string;status:string}[]>();
  for(const a of mine.rows){const id=postIdFromUrl(sourceUrlKey(a.source_url));if(!id)continue;const list=byPost.get(id)??[];list.push({id:String(a.id),title:String(a.title),status:String(a.status)});byPost.set(id,list);}
  const seen=new Set<string>();
  return names.map(raw=>{
    const name=typeof raw==='string'?raw.slice(0,200):'';
    const key=imageKey(name);
    const file:ImagePlanFile={name,articleId:null,title:null,postId:key?.postId??null,order:key?.order??0,problem:null};
    if(!key){file.problem='Имя не по образцу <номер поста>_<порядок>.jpg.';return file;}
    const stem=(key.postId+'_'+key.order).toLowerCase();
    if(seen.has(stem)){file.problem='Второй файл с тем же номером поста и порядком — пропущен.';return file;}
    seen.add(stem);
    const list=byPost.get(key.postId)??[];
    const editable=list.filter(a=>['draft','changes_requested'].includes(a.status));
    if(!list.length)file.problem='Нет твоего материала с таким номером поста в ссылке.';
    else if(editable.length>1)file.problem='Номер поста есть в нескольких черновиках — добавь вручную.';
    else if(!editable.length){file.problem='Материал уже отправлен или опубликован — фото добавляй через правку.';file.title=list[0].title;}
    else{file.articleId=editable[0].id;file.title=editable[0].title;}
    return file;
  }).sort((a,b)=>Number(!a.postId)-Number(!b.postId)||(a.postId??'').localeCompare(b.postId??'')||a.order-b.order||a.name.localeCompare(b.name));
}

/**
 * Stores one compressed photo in a draft and puts its mark at the end of the text unless the text
 * already refers to it. Safe to repeat: the same file is recognised by its hash and not added twice.
 */
export async function attachImportImage(db:Writer,actorId:string,articleId:string,bytes:Uint8Array,caption:unknown):Promise<{seq:number;duplicate:boolean;markAdded:boolean}>{
  await requireImporter(db,actorId);
  const text=typeof caption==='string'?caption.normalize('NFC').replace(/\s+/g,' ').trim():'';
  if(text.length>IMAGE_CAPTION_MAX||text.includes('\0'))throw new MediaError(400,'Подпись: не более 300 символов.');
  const {item,duplicate}=await uploadMedia(db,actorId,articleId,bytes);
  const tx=await db.transaction('write');
  try{
    if(text&&!item.caption)await tx.execute({sql:'UPDATE media_files SET caption=? WHERE id=? AND article_id=?',args:[text,item.id,articleId]});
    const a=(await tx.execute({sql:"SELECT body,version,title,subtitle,rubric_slug FROM articles WHERE id=? AND submitter_id=? AND status IN ('draft','changes_requested')",args:[articleId,actorId]})).rows[0];
    if(!a)throw new MediaError(409,'Материал сейчас нельзя редактировать.');
    const body=String(a.body),refs=referencedMedia(body);
    let markAdded=false;
    if(!refs.includes('#'+item.seq)&&!refs.includes(item.id)){
      const last=body.split('\n').pop()??'';
      const next=body+(tokenId(last.trim())?'\n':'\n\n')+mediaToken(item.seq);
      const version=Number(a.version);
      const r=await tx.execute({sql:"UPDATE articles SET body=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=?",args:[next,articleId,version]});
      if(r.rowsAffected!==1)throw new MediaError(409,'Материал изменился. Повтори загрузку.');
      await tx.execute({sql:'INSERT INTO article_revisions(id,article_id,version,editor_id,title,subtitle,body,rubric_slug) VALUES(?,?,?,?,?,?,?,?)',args:[randomUUID(),articleId,version+1,actorId,a.title,a.subtitle,next,a.rubric_slug]});
      markAdded=true;
    }
    await tx.commit();
    return {seq:item.seq,duplicate,markAdded};
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
}

export interface ImportSubmitResult{id:string;title:string;ok:boolean;status:'published'|'submitted'|null;error:string|null}
const PUBLISH_NOTE='Опубликовано при импорте.';
/**
 * Publishes the importer's own imported drafts at once (owner's decision 20.12: imports skip the review queue).
 * The importer already checked them on the import page and confirmed the rights; a record imported with
 * «нужно уточнить права» goes to the review queue instead. The rubric may be empty. Photo marks are still checked.
 * A draft that fails stays a draft and says why; nothing else is rolled back.
 */
export async function publishImported(db:Writer,actorId:string,ids:unknown):Promise<ImportSubmitResult[]>{
  await requireImporter(db,actorId);
  if(!Array.isArray(ids)||!ids.length||ids.length>IMPORT_MAX_ITEMS||!ids.every(x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x)))throw new ImportError(400,'Неверный список материалов.');
  const out:ImportSubmitResult[]=[];
  for(const id of new Set(ids as string[])){
    const tx=await db.transaction('write');
    try{
      const a=(await tx.execute({sql:`SELECT title,body,status,version,rubric_slug,rights_status FROM articles WHERE id=? AND submitter_id=? AND ${IMPORTED_ARTICLE}`,args:[id,actorId]})).rows[0];
      if(!a)throw new ImportError(404,'Нет среди твоих импортированных материалов.');
      if(!['draft','changes_requested'].includes(String(a.status)))throw new ImportError(409,'Уже опубликован или на проверке.');
      await validateRubric(tx,a.rubric_slug);
      const problem=await validateMediaReferences(tx,id,String(a.body));
      if(problem)throw new ArticleValidationError(problem);
      const publish=['own','permission'].includes(String(a.rights_status));
      const r=await tx.execute({sql:publish
        ?`UPDATE articles SET status='published',submitted_at=coalesce(submitted_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),published_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
          rights_verified_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),rights_verified_by=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),version=version+1
          WHERE id=? AND submitter_id=? AND version=? AND status IN ('draft','changes_requested')`
        :`UPDATE articles SET status='submitted',submitted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),version=version+1
          WHERE id=? AND submitter_id=? AND version=? AND status IN ('draft','changes_requested')`,
        args:publish?[actorId,id,actorId,Number(a.version)]:[id,actorId,Number(a.version)]});
      if(r.rowsAffected!==1)throw new ImportError(409,'Материал изменился. Повтори.');
      if(publish){
        await tx.execute({sql:"INSERT INTO reviews(id,article_id,moderator_id,decision,reason) VALUES(?,?,?,'approved',?)",args:[randomUUID(),id,actorId,PUBLISH_NOTE]});
        await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.approved','article',?,?)",args:[randomUUID(),actorId,id,PUBLISH_NOTE]});
      }
      await tx.commit();
      out.push({id,title:String(a.title),ok:true,status:publish?'published':'submitted',error:null});
    }catch(e){
      await tx.rollback().catch(()=>{});
      const title=String((await db.execute({sql:`SELECT title FROM articles WHERE id=? AND submitter_id=? AND ${IMPORTED_ARTICLE}`,args:[id,actorId]})).rows[0]?.title??'');
      out.push({id,title,ok:false,status:null,error:e instanceof ImportError||e instanceof ArticleValidationError?e.message:'Не удалось опубликовать.'});
    }
  }
  return out;
}
