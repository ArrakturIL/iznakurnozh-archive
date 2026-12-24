import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {createDraft,submitArticle} from '../../src/server/article-service.ts';
import {listReviewQueue,reviewArticle} from '../../src/server/moderation-service.ts';
import {openEdit,changeEditStatus,reviewEdit,listEditQueue} from '../../src/server/article-edits.ts';
import {appealArticle,decideAppeal,restoreHiddenArticle} from '../../src/server/appeal-service.ts';
import {requestRemoval,resolveRemoval} from '../../src/server/removal-service.ts';
import {permanentlyDeleteArticle} from '../../src/server/permanent-delete.ts';
import {listAuthorNotices,markAuthorNoticesSeen} from '../../src/server/author-notices.ts';
import {loadNavCounters} from '../../src/server/nav-counters.ts';
import {countStaffQueues} from '../../src/server/staff-counters.ts';

const SITE='https://archive.example.org';
const LAST='0018_article_notice_reads.sql';
const files=readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort();
const apply=(db,f)=>db.executeMultiple(readFileSync('db/migrations/'+f,'utf8'));
async function fresh(t,{withNotices=true}={}){
 const dir=mkdtempSync(join(tmpdir(),'izna-notices-'));
 const db=createClient({url:'file:'+join(dir,'t.db')});t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 for(const f of files)if(withNotices||f<LAST||f==='0020_article_subtitle.sql')await apply(db,f);
 for(const [id,role] of [['u','user'],['v','user'],['m','moderator'],['a','admin'],['b','admin'],['s','superuser']])
  await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,?,?)',args:[id,id,id+'@example.org','x',role]});
 return db;
}
const pause=()=>new Promise(r=>setTimeout(r,5));
async function submitted(db,user='u'){
 const rubricSlug=String((await db.execute('SELECT slug FROM rubrics LIMIT 1')).rows[0].slug);
 const d=await createDraft(db,user,{title:'Текст',author:'Автор',body:'Тело текста',rightsStatus:'own',rubricSlug,sourceUrl:null,publishedAt:null});
 const s=await submitArticle(db,user,d.id,d.version);
 await pause();return {id:d.id,version:s.version};
}
const events=async(db,user)=>(await listAuthorNotices(db,user)).map(n=>n.event);
/** Reads everything that is unread, as opening the pages does. */
async function readAll(db,user){for(const n of await listAuthorNotices(db,user))await markAuthorNoticesSeen(db,user,n.articleId,n.at);await pause();}

test('an author is told about every decision once, and only about their own text',async t=>{
 const db=await fresh(t);
 const {id,version}=await submitted(db);
 assert.deepEqual(await events(db,'u'),[],'own submission is not news');
 await reviewArticle(db,'m',id,version,'take','');
 assert.deepEqual(await events(db,'u'),[],'taking into review is not a decision');
 await reviewArticle(db,'a',id,version+1,'approved','Права проверены',true);
 assert.deepEqual(await events(db,'u'),['article.approved']);
 assert.deepEqual(await events(db,'v'),[]);
 assert.deepEqual(await events(db,'a'),[]);
 const [notice]=await listAuthorNotices(db,'u');
 await markAuthorNoticesSeen(db,'v',id,notice.at);
 assert.deepEqual(await events(db,'u'),['article.approved'],'another member cannot clear it');
 assert.equal(await markAuthorNoticesSeen(db,'u',id,notice.at),0);
 await pause();

 const edit=await openEdit(db,'u',id);
 const sent=await changeEditStatus(db,'u',id,edit.version,'submit',edit.editId);
 await reviewEdit(db,'a',edit.editId,sent.version,'changes_requested','Уточни источник');
 assert.deepEqual(await events(db,'u'),['article.edit.changes_requested']);
 await readAll(db,'u');

 await reviewArticle(db,'a',id,version+2,'hidden','Спор о правах');
 assert.deepEqual(await events(db,'u'),['article.hidden']);
 await readAll(db,'u');
 const appeal=await appealArticle(db,'u',id,'Права действительно мои',null);
 assert.deepEqual(await events(db,'u'),[]);
 await decideAppeal(db,'b',appeal,'denied','Доказательств недостаточно');
 assert.deepEqual(await events(db,'u'),['appeal.denied']);
 await pause();
 await restoreHiddenArticle(db,'s',id,version+3,'Права подтверждены повторно',true);
 assert.deepEqual(await events(db,'u'),['article.restored'],'one row per text: the latest decision');
 await readAll(db,'u');

 const requestId=await requestRemoval(db,{sourceUrl:SITE+'/archive/p/'+id,contact:'x@example.org'},SITE);
 await resolveRemoval(db,'m',requestId,'hide','Заявление обосновано');
 assert.deepEqual(await events(db,'u'),['removal.hide']);

 const current=Number((await db.execute({sql:'SELECT version FROM articles WHERE id=?',args:[id]})).rows[0].version);
 await permanentlyDeleteArticle(db,'s',id,current,'УДАЛИТЬ','Удаление для проверки');
 assert.deepEqual(await events(db,'u'),[]);
 assert.equal((await db.execute('SELECT 1 FROM article_notice_reads')).rows.length,0);
});

test('a decision made while the page was open stays unread, and a future moment cannot silence later ones',async t=>{
 const db=await fresh(t);
 const {id,version}=await submitted(db);
 await reviewArticle(db,'a',id,version,'approved','Права проверены',true);
 const [first]=await listAuthorNotices(db,'u');await pause();
 await reviewArticle(db,'a',id,version+1,'hidden','Спор о правах');
 assert.equal(await markAuthorNoticesSeen(db,'u',id,first.at),1);
 assert.deepEqual(await events(db,'u'),['article.hidden']);
 assert.equal(await markAuthorNoticesSeen(db,'u',id,'2999-01-01T00:00:00.000Z'),0);
 await pause();
 await restoreHiddenArticle(db,'s',id,version+2,'Права подтверждены повторно',true);
 assert.deepEqual(await events(db,'u'),['article.restored']);
 await markAuthorNoticesSeen(db,'u',id,'2001-01-01T00:00:00.000Z');
 assert.deepEqual(await events(db,'u'),['article.restored'],'an old moment does not move the mark');
});

test('own decisions of the superuser and imported texts are not news',async t=>{
 const db=await fresh(t);
 const mine=await submitted(db,'s');
 await reviewArticle(db,'s',mine.id,mine.version,'approved','Права проверены',true);
 assert.deepEqual(await events(db,'s'),[]);
 const imported=await submitted(db,'s');
 await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id) VALUES('imp','s','article.imported','article',?)",args:[imported.id]});
 await reviewArticle(db,'a',imported.id,imported.version,'approved','Права проверены',true);
 assert.deepEqual(await events(db,'s'),[]);
});

test('migration 0018 is additive: silent before it, and old decisions are not reported after it',async t=>{
 const db=await fresh(t,{withNotices:false});
 const {id,version}=await submitted(db);
 await reviewArticle(db,'a',id,version,'approved','Права проверены',true);
 assert.deepEqual(await events(db,'u'),[]);
 assert.equal(await markAuthorNoticesSeen(db,'u',id,'2026-01-01T00:00:00.000Z'),0);
 const extra=await submitted(db);
 await permanentlyDeleteArticle(db,'s',extra.id,extra.version,'УДАЛИТЬ','Удаление до миграции');
 const before=JSON.stringify((await db.execute('SELECT * FROM articles')).rows);
 await pause();await apply(db,LAST);await pause();
 assert.equal(JSON.stringify((await db.execute('SELECT * FROM articles')).rows),before);
 assert.deepEqual(await events(db,'u'),[],'history is not news');
 await reviewArticle(db,'a',id,version+1,'hidden','Спор о правах');
 assert.deepEqual(await events(db,'u'),['article.hidden']);
});

test('the menu shows the counters that work when another one fails',async t=>{
 const db=await fresh(t);
 const {id,version}=await submitted(db);await submitted(db);
 await reviewArticle(db,'a',id,version,'rejected','Недостаточно сведений');
 await db.execute("INSERT INTO contact_messages(id,body) VALUES('c','Сообщение читателя')");
 assert.deepEqual(await loadNavCounters(db,{id:'a',role:'admin'}),{contact:1,claims:0,decisions:0,review:1,removals:0,appeals:0});
 assert.deepEqual(await loadNavCounters(db,{id:'u',role:'user'}),{contact:0,claims:0,decisions:1,review:0,removals:0,appeals:0});
 await db.execute('DROP TABLE article_notice_reads');
 assert.deepEqual(await loadNavCounters(db,{id:'u',role:'user'}),{contact:0,claims:0,decisions:0,review:0,removals:0,appeals:0});
 assert.equal((await loadNavCounters(db,{id:'a',role:'admin'})).review,1);
});

test('staff counters show only what this editor can decide',async t=>{
 const db=await fresh(t);
 const count=(id,role)=>countStaffQueues(db,{id,role});
 const zero={review:0,removals:0,appeals:0};
 for(const [id,role] of [['u','user'],['m','moderator'],['a','admin'],['s','superuser']])assert.deepEqual(await count(id,role),zero);
 const text=await submitted(db),own=await submitted(db,'m');
 assert.deepEqual(await count('u','user'),zero);
 assert.equal((await count('m','moderator')).review,1);
 assert.equal((await count('a','admin')).review,2);
 await reviewArticle(db,'a',text.id,text.version,'approved','Права проверены',true);
 const edit=await openEdit(db,'u',text.id);await changeEditStatus(db,'u',text.id,edit.version,'submit',edit.editId);
 for(const [id,role] of [['m','moderator'],['a','admin'],['s','superuser']])
  assert.equal((await count(id,role)).review,(await listReviewQueue(db,{id,role})).length+(await listEditQueue(db,id,role)).length,'equals the queue: '+role);
 const removal=await requestRemoval(db,{sourceUrl:SITE+'/archive/p/'+text.id,contact:'x@example.org'},SITE);
 assert.equal((await count('m','moderator')).removals,1);
 await reviewArticle(db,'a',own.id,own.version,'rejected','Недостаточно сведений');
 await appealArticle(db,'m',own.id,'Сведения приложены к тексту',null);
 assert.equal((await count('m','moderator')).appeals,0);
 assert.equal((await count('a','admin')).appeals,0,'the original decision was theirs');
 assert.equal((await count('b','admin')).appeals,1);
 assert.equal((await count('s','superuser')).appeals,1);
 await resolveRemoval(db,'s',removal,'reject','Заявление не обосновано');
 await db.execute({sql:"INSERT INTO removal_appeals(id,request_id,explanation) VALUES('ra',?,'Не согласен с этим отказом')",args:[removal]});
 assert.deepEqual(await count('b','admin'),{review:1,removals:0,appeals:1},'only the owner reviews the owner\'s refusal');
 assert.equal((await count('s','superuser')).appeals,2);
});
