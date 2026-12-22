import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {registerAccount} from '../../src/server/account-service.ts';
import {createDraft,updateDraft,submitArticle} from '../../src/server/article-service.ts';
import {reviewArticle} from '../../src/server/moderation-service.ts';
import {appealArticle} from '../../src/server/appeal-service.ts';
import {saveProfile} from '../../src/server/profile-service.ts';
import {setFacebookLink} from '../../src/server/facebook-authors.ts';
import {changeUserRole} from '../../src/server/role-service.ts';
import {listAuthorNotices,markAuthorNoticesSeen} from '../../src/server/author-notices.ts';
import {purgeTestAccount} from '../../scripts/purge-test-account.mjs';

const AUTHOR='proverka-avtor',EDITOR='proverka-redaktor';
async function fresh(t){
 const dir=mkdtempSync(join(tmpdir(),'purge-account-'));
 const db=createClient({url:'file:'+join(dir,'t.db')});t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 await db.execute('PRAGMA foreign_keys=ON');
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())await db.executeMultiple(readFileSync('db/migrations/'+f,'utf8'));
 await db.execute("INSERT INTO users(id,login,email,password_hash,role) VALUES('owner','nemo','o@example.org','x','superuser')");
 await db.execute("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES('demo','owner','Демо','немо','Текст','own','published','2026-01-01','owner','2026-01-02')");
 const join_=async login=>(await registerAccount(db,{username:login,email:login+'@example.org',password:'correct horse 1',passwordConfirm:'correct horse 1'})).account.id;
 return {db,author:await join_(AUTHOR),editor:await join_(EDITOR)};
}
const text={title:'Проверка',author:'Проверка',body:'Текст проверки',rightsStatus:'own',rubricSlug:null};
const n=async(db,sql,args=[])=>Number((await db.execute({sql,args})).rows[0].n);
async function dump(db){
 const out={};
 for(const {name} of (await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).rows)
  out[name]=JSON.stringify((await db.execute(`SELECT * FROM ${name}`)).rows);
 return out;
}
async function workThrough(db,author,editor){
 const rubricSlug=String((await db.execute('SELECT slug FROM rubrics LIMIT 1')).rows[0].slug);
 const draft=await createDraft(db,author,{...text,rubricSlug});
 const saved=await updateDraft(db,author,draft.id,draft.version,{...text,rubricSlug,body:'Вторая версия'});
 await db.execute({sql:"INSERT INTO media_files(id,sha256,article_id,uploader_id,mime,width,height,bytes,alt,caption,data,seq) VALUES('m1',?,?,?,'image/webp',1,1,1,'','',x'00',1)",args:['a'.repeat(64),draft.id,author]});
 const sent=await submitArticle(db,author,draft.id,saved.version);
 await changeUserRole(db,'owner',editor,'user','moderator');
 await reviewArticle(db,editor,draft.id,sent.version,'rejected','Проверочный отказ');
 await markAuthorNoticesSeen(db,author,draft.id,(await listAuthorNotices(db,author))[0].at);
 assert.equal(await n(db,'SELECT count(*) n FROM article_notice_reads'),1);
 await appealArticle(db,author,draft.id,'Проверочное обжалование решения.',undefined);
 await saveProfile(db,author,{displayName:'Проверка',slug:'proverka-avtor',position:'',occupation:'',location:'',bio:'',links:[],avatar:{initials:'',color:'violet',emblem:'none'},showEmail:false,version:0});
 await setFacebookLink(db,author,'https://www.facebook.com/proverka.avtor');
 return draft.id;
}

test('removes the author and then the moderator with every trace, and leaves other data as it was',async t=>{
 const {db,author,editor}=await fresh(t);
 const articleId=await workThrough(db,author,editor);
 const before=await dump(db);
 const check=await purgeTestAccount(db,AUTHOR,{apply:false});
 assert.equal(check.applied,false);
 assert.deepEqual(await dump(db),before,'check writes nothing');
 const done=await purgeTestAccount(db,AUTHOR,{apply:true});
 assert.deepEqual(done.deleted,check.deleted,'check predicts apply');
 assert.equal((await purgeTestAccount(db,EDITOR,{apply:true})).deleted.users,1);
 const after=await dump(db);
 for(const [table,value] of Object.entries(after))for(const id of [author,editor,articleId])assert.ok(!value.includes(id),table+' still names '+id);
 assert.equal(await n(db,'SELECT count(*) n FROM users'),1);
 assert.equal(await n(db,'SELECT count(*) n FROM articles'),1);
 assert.equal(await n(db,"SELECT count(*) n FROM audit_events WHERE actor_id='owner'"),1,'the owner’s own actions stay in the log');
 assert.equal((await db.execute('PRAGMA foreign_key_check')).rows.length,0);
 assert.deepEqual(await purgeTestAccount(db,AUTHOR,{apply:true}),{login:AUTHOR,found:false,applied:false,deleted:{}},'repeat is a no-op');
});

test('refuses a real login, a published text, a decision on somebody else’s text and a claimed post',async t=>{
 const {db,author,editor}=await fresh(t);
 await assert.rejects(purgeTestAccount(db,'nemo',{apply:true}),/Refusing/);
 await db.execute({sql:"INSERT INTO reviews(id,article_id,moderator_id,decision,reason) VALUES('r','demo',?,'hidden','чужая статья')",args:[editor]});
 await assert.rejects(purgeTestAccount(db,EDITOR,{apply:true}),/reviews\.moderator_id/);
 await db.execute("INSERT INTO authors(id,display_name,source_reference) VALUES('card','Карточка','x')");
 await db.execute({sql:"INSERT INTO author_claims(article_id,user_id,decision,card_id) VALUES('demo',?,'mine','card')",args:[author]});
 await assert.rejects(purgeTestAccount(db,AUTHOR,{apply:true}),/claimed/);
 await db.execute('DELETE FROM author_claims');
 const draft=await createDraft(db,author,text);
 await db.execute({sql:"UPDATE articles SET status='published',published_at='2026-01-01' WHERE id=?",args:[draft.id]});
 await assert.rejects(purgeTestAccount(db,AUTHOR,{apply:true}),/published/);
 assert.equal(await n(db,'SELECT count(*) n FROM users'),3);
 assert.equal(await n(db,'SELECT count(*) n FROM sessions'),2);
});
