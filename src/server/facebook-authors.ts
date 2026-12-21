/**
 * Imported posts carry an archive author card keyed by the author's Facebook profile link.
 * A member who saves the same link sees those posts in the cabinet and answers per post:
 * «Моё» moves the post to the member's own card (the public signature becomes the member's),
 * «Не моё» leaves it on the archive card and records the answer for the editors.
 * No verification codes and no moderator approval: the owner chose trust plus reversibility (20.12.2026).
 */
import {randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {publicPredicate} from './public-articles.ts';

type Reader=Pick<Client,'execute'>;
type Writer=Pick<Client,'execute'|'transaction'>;

export const FACEBOOK_AUTHORS_MIGRATION='0014_facebook_authors';
export const ARCHIVE_AUTHOR_ALIASES_MIGRATION='0017_archive_author_aliases';
const clock="strftime('%Y-%m-%dT%H:%M:%fZ','now')";

export class ClaimError extends Error{
  readonly status:number;readonly field:string|null;
  constructor(status:number,message:string,field:string|null=null){super(message);this.name='ClaimError';this.status=status;this.field=field;}
}

const HOST=/^(?:www\.|m\.|mobile\.|web\.|mbasic\.|touch\.|business\.)?(?:facebook\.com|fb\.com)$/i;
/** First path segments that are Facebook sections, never a person's username. */
const RESERVED=new Set(['groups','pages','events','watch','marketplace','share','sharer','sharer.php','story.php','permalink.php',
  'photo.php','photo','photos','video.php','videos','login','login.php','help','policies','privacy','settings','notifications',
  'checkpoint','recover','consent','auth','messages','friends','gaming','reel','reels','stories','hashtag','search','home.php','profile.php','people','public','l.php','plugins','dialog','media','posts','bookmarks','saved','feeds','business','ads']);
/**
 * One spelling per Facebook profile, so the link from an export and the link a member pastes meet.
 * Usernames ignore case and dots on Facebook; numeric profiles become profile.php?id=…
 * Returns null for anything that is not a personal profile (posts, groups, pages, share links).
 */
export function canonicalFacebookProfile(value:string):string|null{
  const raw=value.trim();
  if(!raw||raw.length>300||/\s/.test(raw))return null;
  let url:URL;
  try{url=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)?raw:'https://'+raw);}catch{return null;}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||!HOST.test(url.hostname))return null;
  const parts=url.pathname.split('/').filter(Boolean).map(p=>{try{return decodeURIComponent(p);}catch{return p;}});
  const numeric=(id:string|null|undefined)=>id&&/^[0-9]{5,20}$/.test(id)?'https://www.facebook.com/profile.php?id='+id:null;
  const first=parts[0]?.toLowerCase();
  if(first==='profile.php')return parts.length===1?numeric(url.searchParams.get('id')):null;
  if(first==='people')return parts.length>=3?numeric(parts[2]):null;
  if(first==='groups')return parts[2]?.toLowerCase()==='user'?numeric(parts[3]):null;
  if(parts.length!==1||!first)return null;
  if(/^[0-9]+$/.test(first))return numeric(first);
  if(RESERVED.has(first)||!/^[a-z0-9.]+$/.test(first))return null;
  const name=first.replace(/\./g,'');
  return name.length>=5&&name.length<=50?'https://www.facebook.com/'+name:null;
}

const SHARE_HOSTS=new Set(['www.facebook.com','facebook.com','m.facebook.com']);
const SHARE_REDIRECT_CODES=new Set([301,302,303,307,308]);
const SHARE_TIMEOUT_MS=2500;

/** Normalize only profile-share paths from Facebook. Never use the caller's full URL for an outbound request. */
export function facebookProfileShareRequest(value:unknown):string|null{
  if(typeof value!=='string'||value.length>300)return null;
  const raw=value.trim();
  if(!raw||/\s/.test(raw))return null;
  try{
    const url=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)?raw:'https://'+raw);
    if(url.protocol!=='https:'||url.port||url.username||url.password||!SHARE_HOSTS.has(url.hostname))return null;
    const path=/^\/share\/([A-Za-z0-9_-]{4,64})\/?$/.exec(url.pathname);
    return path?'https://www.facebook.com/share/'+path[1]+'/':null;
  }catch{return null;}
}

async function resolveProfileShare(requestUrl:string,request:typeof fetch):Promise<string>{
  let response:Response;
  try{
    response=await request(requestUrl,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',
      signal:AbortSignal.timeout(SHARE_TIMEOUT_MS)});
  }catch{
    throw new ClaimError(503,'Сейчас не получилось проверить ссылку Facebook. Попробуй ещё раз или вставь прямой адрес профиля.','facebook_url');
  }
  const location=response.headers.get('location');
  if(response.body)void response.body.cancel().catch(()=>{});
  let canonical:string|null=null;
  if(location&&SHARE_REDIRECT_CODES.has(response.status)){
    try{
      const target=new URL(location,requestUrl);
      if(target.protocol==='https:'&&!target.port&&!target.username&&!target.password&&SHARE_HOSTS.has(target.hostname)){
        // Ignore share-tracking values. Only the numeric id in a profile.php URL matters.
        const id=target.pathname==='/profile.php'?target.searchParams.get('id'):null;
        target.search=id===null?'':'?id='+encodeURIComponent(id);
        target.hash='';
        canonical=canonicalFacebookProfile(target.href);
      }
    }catch{/* An invalid Location is the same as a missing profile. */}
  }
  if(!canonical)throw new ClaimError(422,'Facebook не вернул адрес личного профиля. Скопируй ссылку со страницы своего профиля, а не с поста, или вставь прямой адрес.','facebook_url');
  return canonical;
}

/** The feature needs migration 0014; until it is applied every caller degrades instead of failing. */
export async function facebookAuthorsReady(db:Reader):Promise<boolean>{
  try{return (await db.execute({sql:'SELECT 1 AS ok FROM schema_migrations WHERE version=? LIMIT 1',args:[FACEBOOK_AUTHORS_MIGRATION]})).rows.length>0;}
  catch{return false;}
}

/** The prior exact-URL behavior remains available until migration 0017 is applied. */
export async function archiveAuthorAliasesReady(db:Reader):Promise<boolean>{
  return (await db.execute({sql:'SELECT 1 AS ok FROM schema_migrations WHERE version=? LIMIT 1',args:[ARCHIVE_AUTHOR_ALIASES_MIGRATION]})).rows.length>0;
}

const aliasCard=(url:string)=>'(SELECT alias.author_id FROM archive_author_aliases alias WHERE alias.facebook_url='+url+')';
const profileCard=(url:string)=>'coalesce('+aliasCard(url)+
  ',(SELECT origin.id FROM authors origin WHERE origin.facebook_url='+url+'))';

/** External profiles resolve by a canonical URL or an explicitly verified alias, never by name. */
export async function archiveCardForProfile(db:Reader,facebookUrl:string,name:string,aliases:boolean):Promise<string>{
  const found=await db.execute(aliases?{sql:'SELECT '+profileCard('?')+' AS id',args:[facebookUrl,facebookUrl]}:
    {sql:'SELECT id FROM authors WHERE facebook_url=? LIMIT 1',args:[facebookUrl]});
  if(found.rows[0]?.id!=null)return String(found.rows[0].id);
  const id=randomUUID();
  await db.execute({sql:'INSERT INTO authors(id,display_name,source_reference,facebook_url) VALUES(?,?,?,?)',args:[id,name.slice(0,150),facebookUrl,facebookUrl]});
  return id;
}

export interface ClaimArticle{id:string;title:string;signature:string;rubricLabel:string;publishedAt:string;sourceDate:string|null;sourceUrl:string|null}
export interface ClaimsOverview{ready:boolean;facebookUrl:string|null;pending:ClaimArticle[];mine:ClaimArticle[];notMine:ClaimArticle[]}

const fields="a.id,a.title,a.attributed_author_name,a.published_at,a.source_published_at,a.source_url,(SELECT label FROM rubrics WHERE slug=a.rubric_slug) AS rubric_label";
const claimedPublished = ' FROM author_claims c JOIN articles a ON a.id=c.article_id JOIN authors au ON au.id=a.author_id ' +
  "WHERE c.user_id=? AND c.decision='mine' AND au.linked_user_id=c.user_id AND " + publicPredicate;

export interface ClaimedPublication {id:string;title:string;updatedAt:string}

/** Read-only cabinet rows: claiming authorship never transfers the original submission. */
export async function listClaimedPublications(db:Reader,userId:string):Promise<ClaimedPublication[]>{
  if(!await facebookAuthorsReady(db))return [];
  const result=await db.execute({
    sql:'SELECT a.id,a.title,a.updated_at'+claimedPublished+' ORDER BY a.updated_at DESC,a.id DESC',
    args:[userId],
  });
  return result.rows.map(r=>({id:String(r.id),title:String(r.title),updatedAt:String(r.updated_at)}));
}

const order=' ORDER BY coalesce(a.source_published_at,a.published_at) DESC,a.id DESC LIMIT 200';
/** Published posts on the archive card whose Facebook profile matches the member's saved link. */
const matchingFor=(aliases:boolean)=>'FROM facebook_links f JOIN authors au ON '+
  (aliases?'au.id='+profileCard('f.facebook_url'):'au.facebook_url=f.facebook_url')+' AND au.linked_user_id IS NULL '+
  'JOIN articles a ON a.author_id=au.id WHERE f.user_id=? AND '+publicPredicate;
function project(r:Record<string,unknown>):ClaimArticle{
  return {id:String(r.id),title:String(r.title),signature:String(r.attributed_author_name),rubricLabel:String(r.rubric_label??'Без рубрики'),
    publishedAt:String(r.published_at),sourceDate:r.source_published_at==null?null:String(r.source_published_at),sourceUrl:r.source_url==null?null:String(r.source_url)};
}

export async function getClaimsOverview(db:Reader,userId:string):Promise<ClaimsOverview>{
  if(!await facebookAuthorsReady(db))return {ready:false,facebookUrl:null,pending:[],mine:[],notMine:[]};
  const matching=matchingFor(await archiveAuthorAliasesReady(db));
  const link=await db.execute({sql:'SELECT facebook_url FROM facebook_links WHERE user_id=? LIMIT 1',args:[userId]});
  const answered=(decision:string)=>' AND EXISTS(SELECT 1 FROM author_claims c WHERE c.article_id=a.id AND c.user_id=f.user_id AND c.decision='+decision+')';
  const pending=await db.execute({sql:'SELECT '+fields+' '+matching+' AND NOT EXISTS(SELECT 1 FROM author_claims c WHERE c.article_id=a.id AND c.user_id=f.user_id)'+order,args:[userId]});
  const notMine=await db.execute({sql:'SELECT '+fields+' '+matching+answered("'not_mine'")+order,args:[userId]});
  const mine=await db.execute({sql:'SELECT '+fields+claimedPublished+order,args:[userId]});
  return {ready:true,facebookUrl:link.rows[0]?String(link.rows[0].facebook_url):null,
    pending:pending.rows.map(project),mine:mine.rows.map(project),notMine:notMine.rows.map(project)};
}

/** Member counts for the cabinet: how many posts still wait for «Моё» / «Не моё». */
export async function countPendingClaims(db:Reader,userId:string):Promise<number>{
  if(!await facebookAuthorsReady(db))return 0;
  const matching=matchingFor(await archiveAuthorAliasesReady(db));
  const r=await db.execute({sql:'SELECT count(*) AS n '+matching+' AND NOT EXISTS(SELECT 1 FROM author_claims c WHERE c.article_id=a.id AND c.user_id=f.user_id)',args:[userId]});
  return Number(r.rows[0]?.n??0);
}

async function audit(db:Reader,actorId:string,type:string,targetType:string,targetId:string,description:string|null){
  await db.execute({sql:'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)',
    args:[randomUUID(),actorId,type,targetType,targetId,description]});
}
async function activeLogin(db:Reader,userId:string):Promise<string>{
  const r=await db.execute({sql:"SELECT login FROM users WHERE id=? AND status='active' LIMIT 1",args:[userId]});
  if(!r.rows[0])throw new ClaimError(403,'Недостаточно прав.');
  return String(r.rows[0].login);
}

/** Saves, changes or (empty value) removes the member's Facebook profile link. The link itself is never shown publicly. */
export async function setFacebookLink(db:Writer,userId:string,value:unknown,request:typeof fetch=fetch):Promise<ClaimsOverview>{
  if(typeof value!=='string'||value.length>300)throw new ClaimError(400,'Вставь ссылку на свой профиль в Facebook.','facebook_url');
  let url=canonicalFacebookProfile(value);
  const share=facebookProfileShareRequest(value);
  if(!url&&share){
    // External I/O lives outside the write transaction and runs only for active members.
    if(!await facebookAuthorsReady(db))throw new ClaimError(503,'Привязка постов из группы пока не включена.');
    await activeLogin(db,userId);
    url=await resolveProfileShare(share,request);
  }
  const tx=await db.transaction('write');
  try{
    if(!await facebookAuthorsReady(tx))throw new ClaimError(503,'Привязка постов из группы пока не включена.');
    await activeLogin(tx,userId);
    if(!value.trim()){
      const r=await tx.execute({sql:'DELETE FROM facebook_links WHERE user_id=?',args:[userId]});
      if(r.rowsAffected)await audit(tx,userId,'facebook_link.removed','user',userId,null);
    }else{
      if(!url)throw new ClaimError(400,'Это не ссылка на личный профиль. Скопируй ссылку со страницы своего профиля в Facebook, а не с поста или группы.','facebook_url');
      const aliases=await archiveAuthorAliasesReady(tx);
      const taken=await tx.execute(aliases?{
        sql:'SELECT 1 AS t FROM facebook_links f WHERE f.user_id<>? AND (f.facebook_url=? OR '+
          profileCard('f.facebook_url')+'='+profileCard('?')+') LIMIT 1',args:[userId,url,url,url],
      }:{sql:'SELECT 1 AS t FROM facebook_links WHERE facebook_url=? AND user_id<>? LIMIT 1',args:[url,userId]});
      if(taken.rows.length)throw new ClaimError(409,'Эту ссылку уже указал другой участник. Если это твой профиль, напиши редакции.','facebook_url');
      const old=await tx.execute({sql:'SELECT facebook_url FROM facebook_links WHERE user_id=? LIMIT 1',args:[userId]});
      if(old.rows[0]?.facebook_url!==url){
        await tx.execute({sql:'INSERT INTO facebook_links(user_id,facebook_url) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET facebook_url=excluded.facebook_url,updated_at='+clock,args:[userId,url]});
        await audit(tx,userId,'facebook_link.updated','user',userId,null);
      }
    }
    await tx.commit();
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
  return getClaimsOverview(db,userId);
}

/** The member's own card: posts they confirmed are signed with their profile name, like texts they wrote here. */
async function ownCard(db:Reader,userId:string,login:string):Promise<string>{
  const r=await db.execute({sql:'SELECT id FROM authors WHERE linked_user_id=? AND facebook_url IS NULL ORDER BY created_at,id LIMIT 1',args:[userId]});
  if(r.rows[0])return String(r.rows[0].id);
  const id=randomUUID();
  await db.execute({sql:'INSERT INTO authors(id,display_name,linked_user_id) VALUES(?,?,?)',args:[id,login,userId]});
  return id;
}

/**
 * «mine»: a matching post moves to the member's card. «not_mine»: a matching post stays on the archive card
 * and the editors see the answer in the journal; a post the member had confirmed goes back to its archive card.
 */
export async function decideClaim(db:Writer,userId:string,articleId:unknown,decision:unknown):Promise<ClaimsOverview>{
  if(typeof articleId!=='string'||!/^[A-Za-z0-9-]{1,64}$/.test(articleId))throw new ClaimError(400,'Неверный материал.');
  if(decision!=='mine'&&decision!=='not_mine')throw new ClaimError(400,'Неверный ответ.');
  const tx=await db.transaction('write');
  try{
    if(!await facebookAuthorsReady(tx))throw new ClaimError(503,'Привязка постов из группы пока не включена.');
    const login=await activeLogin(tx,userId);
    const matching=matchingFor(await archiveAuthorAliasesReady(tx));
    const matched=(await tx.execute({sql:'SELECT au.id AS card_id '+matching+' AND a.id=? LIMIT 1',args:[userId,articleId]})).rows[0];
    const upsert=(card:string,value:string)=>tx.execute({sql:'INSERT INTO author_claims(article_id,user_id,card_id,decision) VALUES(?,?,?,?) '+
      'ON CONFLICT(article_id,user_id) DO UPDATE SET card_id=excluded.card_id,decision=excluded.decision,decided_at='+clock,args:[articleId,userId,card,value]});
    if(matched){
      const card=String(matched.card_id);
      if(decision==='mine'){
        const own=await ownCard(tx,userId,login);
        const moved=await tx.execute({sql:'UPDATE articles SET author_id=?,updated_at='+clock+' WHERE id=? AND author_id=?',args:[own,articleId,card]});
        if(moved.rowsAffected!==1)throw new ClaimError(409,'Пост изменился. Обнови страницу.');
        await upsert(card,'mine');
        await audit(tx,userId,'author_claim.confirmed','article',articleId,null);
      }else{
        await upsert(card,'not_mine');
        await audit(tx,userId,'author_claim.rejected','article',articleId,'Участник указал ссылку на этот профиль Facebook, но ответил, что пост не его. Проверь, к тому ли автору он привязан.');
      }
    }else{
      const confirmed=(await tx.execute({sql:'SELECT c.card_id,a.author_id FROM author_claims c JOIN articles a ON a.id=c.article_id JOIN authors au ON au.id=a.author_id '+
        "WHERE c.article_id=? AND c.user_id=? AND c.decision='mine' AND au.linked_user_id=c.user_id LIMIT 1",args:[articleId,userId]})).rows[0];
      if(!confirmed||decision==='mine')throw new ClaimError(409,'Этот пост уже не ждёт ответа. Обнови страницу.');
      const back=await tx.execute({sql:'UPDATE articles SET author_id=?,updated_at='+clock+' WHERE id=? AND author_id=?',args:[String(confirmed.card_id),articleId,String(confirmed.author_id)]});
      if(back.rowsAffected!==1)throw new ClaimError(409,'Пост изменился. Обнови страницу.');
      await upsert(String(confirmed.card_id),'not_mine');
      await audit(tx,userId,'author_claim.released','article',articleId,'Участник снял своё «Моё»: пост вернулся к архивному автору.');
    }
    await tx.commit();
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
  return getClaimsOverview(db,userId);
}
