import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createDraft,updateDraft,submitArticle,getOwnArticle} from '../../src/server/article-service.ts';
import {reviewArticle,ReviewDenied,ReviewConflict,ReviewValidationError} from '../../src/server/moderation-service.ts';
import {openEdit,saveEdit,changeEditStatus,reviewEdit,getOpenEdit} from '../../src/server/article-edits.ts';
import {publishOwn} from '../../src/server/publish-own.ts';
import {getPublishedArticle} from '../../src/server/public-articles.ts';
const fields={title:'Заголовок',author:'Автор',body:'Текст',rightsStatus:'own',rubricSlug:'history',sourceUrl:'https://example.org/post'};
function fixture(t){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 const db={async execute(statement){const {sql,args=[]}=typeof statement==='string'?{sql:statement}:statement;const q=sqlite.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};},async transaction(){sqlite.exec('BEGIN IMMEDIATE');return {execute:db.execute,commit:async()=>sqlite.exec('COMMIT'),rollback:async()=>sqlite.exec('ROLLBACK')};}};
 for(const name of readdirSync('db/migrations').filter(n=>n.endsWith('.sql')).sort())sqlite.exec(readFileSync('db/migrations/'+name,'utf8'));
 sqlite.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('writer','writer','w@example.org','test','user'),('mod','mod','m@example.org','test','moderator'),('admin','admin','a@example.org','test','admin'),('owner','owner','o@example.org','test','superuser')");
 const one=(sql,...args)=>sqlite.prepare(sql).get(...args);
 const events=id=>sqlite.prepare("SELECT event_type FROM audit_events WHERE target_id=? ORDER BY rowid").all(id).map(r=>r.event_type);
 return {db,sqlite,one,events};
}
test('owner publishes an own draft in one step, with rights, review and audit',async t=>{
 const {db,one,events}=fixture(t);const a=await createDraft(db,'owner',fields);
 await assert.rejects(publishOwn(db,'owner',{articleId:a.id,version:a.version,rightsConfirmed:false}),ReviewValidationError);
 const untouched=await getOwnArticle(db,'owner',a.id);
 assert.deepEqual([untouched.status,untouched.version,events(a.id)],['draft',a.version,[]],'a refused publish leaves nothing in the queue');
 assert.equal((await publishOwn(db,'owner',{articleId:a.id,version:a.version,rightsConfirmed:true})).status,'published');
 assert.equal((await getPublishedArticle(db,a.id)).title,'Заголовок');
 assert.deepEqual({...one('SELECT decision,reason FROM reviews WHERE article_id=?',a.id)},{decision:'approved',reason:null});
 assert.equal(one('SELECT rights_verified_by FROM articles WHERE id=?',a.id).rights_verified_by,'owner');
 assert.deepEqual(events(a.id),['article.approved']);
});
test('nobody else may publish own work, and the owner cannot publish another author’s draft this way',async t=>{
 const {db}=fixture(t);
 for(const user of ['writer','mod','admin']){
  const a=await createDraft(db,user,fields);
  await assert.rejects(publishOwn(db,user,{articleId:a.id,version:a.version,rightsConfirmed:true}),ReviewDenied);
  assert.equal((await getOwnArticle(db,user,a.id)).status,'draft');
 }
 const a=await createDraft(db,'writer',fields);
 await assert.rejects(publishOwn(db,'owner',{articleId:a.id,version:a.version,rightsConfirmed:true}));
 assert.equal((await getOwnArticle(db,'writer',a.id)).status,'draft');
});
test('stale version, missing rubric and unclear rights stop the publication whole',async t=>{
 const {db}=fixture(t);
 let a=await createDraft(db,'owner',{...fields,rubricSlug:null});
 await assert.rejects(publishOwn(db,'owner',{articleId:a.id,version:a.version,rightsConfirmed:true}),/рубрик/);
 a=await updateDraft(db,'owner',a.id,a.version,{...fields,rightsStatus:'review'});
 await assert.rejects(publishOwn(db,'owner',{articleId:a.id,version:a.version-1,rightsConfirmed:true}));
 await assert.rejects(publishOwn(db,'owner',{articleId:a.id,version:a.version,rightsConfirmed:true}),ReviewValidationError);
 assert.equal((await getOwnArticle(db,'owner',a.id)).status,'draft');
});
test('owner publishes an edit in one step; rights are asked only when basis, author or source changed',async t=>{
 const {db,one,events}=fixture(t);const a=await createDraft(db,'owner',fields);
 await publishOwn(db,'owner',{articleId:a.id,version:a.version,rightsConfirmed:true});
 const verified=one('SELECT rights_verified_at at,rights_verified_by by FROM articles WHERE id=?',a.id);
 let e=await openEdit(db,'owner',a.id);
 e=await saveEdit(db,'owner',a.id,e.version,{...fields,title:'Новый заголовок',body:'Новый текст'},e.editId);
 const target=()=>({articleId:a.id,editId:e.editId,version:e.version});
 await assert.rejects(publishOwn(db,'admin',{...target(),rightsConfirmed:false}),ReviewDenied);
 await publishOwn(db,'owner',{...target(),rightsConfirmed:false});
 assert.equal((await getPublishedArticle(db,a.id)).title,'Новый заголовок');
 assert.deepEqual(one('SELECT rights_verified_at at,rights_verified_by by FROM articles WHERE id=?',a.id),verified,'an unasked confirmation is not recorded as a new one');
 assert.ok(one('SELECT edit_snapshot s FROM article_revisions WHERE article_id=? ORDER BY version DESC',a.id).s);
 assert.deepEqual(events(a.id),['article.approved','article.edit.opened','article.edit.submit','article.edit.approved']);
 for(const change of [{author:'Другой автор'},{sourceUrl:'https://example.org/other'},{sourceUrl:''},{rightsStatus:'permission'}]){
  const now=await getOwnArticle(db,'owner',a.id);
  const same={title:now.title,author:now.attributedAuthor,body:now.body,rubricSlug:now.rubricSlug,sourceUrl:now.sourceUrl,rightsStatus:now.rightsStatus};
  e=await openEdit(db,'owner',a.id);e=await saveEdit(db,'owner',a.id,e.version,{...same,...change},e.editId);
  await assert.rejects(publishOwn(db,'owner',{...target(),rightsConfirmed:false}),ReviewValidationError);
  assert.equal((await getOpenEdit(db,a.id)).status,'draft',JSON.stringify(change));
  await publishOwn(db,'owner',{...target(),rightsConfirmed:true});
 }
});
test('a comment is optional on approval and still required to return or reject',async t=>{
 const {db,one}=fixture(t);
 let a=await createDraft(db,'writer',fields);a=await submitArticle(db,'writer',a.id,a.version);
 for(const action of ['changes_requested','rejected'])await assert.rejects(reviewArticle(db,'admin',a.id,a.version,action,' нет ',true),ReviewValidationError);
 await reviewArticle(db,'admin',a.id,a.version,'approved','',true);
 assert.equal(one('SELECT reason FROM reviews WHERE article_id=?',a.id).reason,null);
 let e=await openEdit(db,'writer',a.id);e=await changeEditStatus(db,'writer',a.id,e.version,'submit',e.editId);
 for(const action of ['changes_requested','rejected'])await assert.rejects(reviewEdit(db,'admin',e.editId,e.version,action,'',true),ReviewValidationError);
 await reviewEdit(db,'admin',e.editId,e.version,'approved','');
 assert.equal(await getOpenEdit(db,a.id),null);
});
test('an approval never applies to a text the reviewer has not seen',async t=>{
 const {db}=fixture(t);
 let a=await createDraft(db,'writer',fields);a=await submitArticle(db,'writer',a.id,a.version);await reviewArticle(db,'admin',a.id,a.version,'approved','',true);
 let e=await openEdit(db,'writer',a.id);e=await changeEditStatus(db,'writer',a.id,e.version,'submit',e.editId);const seen=e.version;
 e=await changeEditStatus(db,'writer',a.id,e.version,'withdraw',e.editId);
 e=await saveEdit(db,'writer',a.id,e.version,{...fields,body:'Подмена'},e.editId);
 e=await changeEditStatus(db,'writer',a.id,e.version,'submit',e.editId);
 await assert.rejects(reviewEdit(db,'admin',e.editId,seen,'approved',''),ReviewConflict);
 assert.equal((await getPublishedArticle(db,a.id)).body,'Текст');
});
