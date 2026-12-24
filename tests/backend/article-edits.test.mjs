import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createDraft,updateDraft,submitArticle,getOwnArticle} from '../../src/server/article-service.ts';
import {reviewArticle,ReviewDenied,ReviewConflict} from '../../src/server/moderation-service.ts';
import {openEdit,saveEdit,changeEditStatus,reviewEdit,withdrawArticle,getOpenEdit,listEditMedia,listEditQueue,EditConflict} from '../../src/server/article-edits.ts';
import {uploadMedia,updateMedia,deleteMedia,listPublishedMedia,serveMedia} from '../../src/server/media-service.ts';
import {getPublishedArticle} from '../../src/server/public-articles.ts';
import {paragraphDiff} from '../../src/lib/paragraph-diff.ts';
const fields={title:'Исходный заголовок',author:'Автор',body:'Первый абзац',rightsStatus:'own',rubricSlug:'history'};
function fixture(t,seeded=false){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 const db={async execute(statement){const {sql,args=[]}=typeof statement==='string'?{sql:statement}:statement;const q=sqlite.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};},async transaction(){sqlite.exec('BEGIN IMMEDIATE');return {execute:db.execute,commit:async()=>sqlite.exec('COMMIT'),rollback:async()=>sqlite.exec('ROLLBACK')};}};
 for(const name of readdirSync('db/migrations').filter(n=>n<'0010').sort())sqlite.exec(readFileSync('db/migrations/'+name,'utf8'));
 sqlite.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('writer','writer','w@example.org','test','user'),('other','other','o@example.org','test','user'),('mod','mod','m@example.org','test','moderator'),('staff','staff','s@example.org','test','admin')");
 if(seeded){sqlite.exec("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at,rubric_slug) VALUES('legacy','writer','Legacy','Author','Text','own','published','2026','staff','2026','history')");}
 if(seeded){sqlite.prepare("INSERT INTO media_files(id,sha256,article_id,uploader_id,mime,width,height,bytes,alt,caption,data,seq) VALUES('legacy-image',?,'legacy','writer','image/webp',32,24,?,'old alt','old caption',?,1)").run('a'.repeat(64),webp().length,webp());sqlite.exec("UPDATE articles SET body='Text'||char(10)||'[[рис. 1]]' WHERE id='legacy'");}
 const beforeMedia=sqlite.prepare('SELECT id,article_id,sha256,seq,alt,caption,data,deleted_at FROM media_files').all();
 const before=sqlite.prepare('SELECT id,title,body,status,version,published_at FROM articles').all();
 sqlite.exec(readFileSync('db/migrations/0010_article_edits.sql','utf8'));
 assert.deepEqual(sqlite.prepare('SELECT id,title,body,status,version,published_at FROM articles').all(),before);
 assert.deepEqual(sqlite.prepare('SELECT id,article_id,sha256,seq,alt,caption,data,deleted_at FROM media_files').all(),beforeMedia);
 assert.equal(sqlite.prepare('SELECT count(*) n FROM article_edits').get().n,0);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM schema_migrations WHERE version='0010_article_edits'").get().n,1);
 for(const name of readdirSync('db/migrations').filter(n=>n>'0010_article_edits.sql~').sort())sqlite.exec(readFileSync('db/migrations/'+name,'utf8'));
 return {db,sqlite};
}
function webp(variant=0){const b=Buffer.alloc(28);b.write('RIFF',0);b.writeUInt32LE(20,4);b.write('WEBPVP8L',8);b.writeUInt32LE(8,16);b[20]=0x2f;b.writeUInt32LE(31|(23<<14),21);b.writeUInt16LE(variant,25);return b;}
async function publish(db,withMedia=false){
 let a=await createDraft(db,'writer',fields);const media=[];
 if(withMedia){for(const n of [1,2])media.push((await uploadMedia(db,'writer',a.id,webp(n))).item);await updateMedia(db,'writer',a.id,media[1].id,'old alt','old caption');a=await updateDraft(db,'writer',a.id,a.version,{...fields,body:'Первый абзац\n\n[[рис. 1]]\n[[рис. 2]]'});}
 a=await submitArticle(db,'writer',a.id,a.version);await reviewArticle(db,'staff',a.id,a.version,'approved','Rights confirmed',true);
 return {a:await getOwnArticle(db,'writer',a.id),media};
}
for(const seeded of [false,true])test('published edit privacy, lifecycle, atomic approval; seeded='+seeded,async t=>{
 const {db,sqlite}=fixture(t,seeded),{a,media}=await publish(db,true),id=a.id;
 const before=await getPublishedArticle(db,id);
 await assert.rejects(openEdit(db,'other',id),EditConflict);
 let e=await openEdit(db,'writer',id);assert.equal((await openEdit(db,'writer',id)).editId,e.editId);
 assert.throws(()=>sqlite.exec("INSERT INTO article_edits(id,article_id,created_by,base_version,version,title,attributed_author_name,body,rubric_slug,source_url,source_published_at,rights_status,status,reason,submitted_at,created_at,updated_at,decided_at,decided_by) SELECT 'duplicate',article_id,created_by,base_version,version,title,attributed_author_name,body,rubric_slug,source_url,source_published_at,rights_status,status,reason,submitted_at,created_at,updated_at,decided_at,decided_by FROM article_edits"),/UNIQUE/);
 await assert.rejects(saveEdit(db,'writer',id,1,{...fields,title:'Wrong'},'stale-edit'),EditConflict);
 await deleteMedia(db,'writer',id,media[0].id,e.editId);
 await updateMedia(db,'writer',id,media[1].id,'new alt','new caption',e.editId);
 const fresh=(await uploadMedia(db,'writer',id,webp(3),e.editId)).item;
 assert.equal(fresh.seq,3);assert.equal((await serveMedia(db,fresh.sha256,null,true)).status,404);
 assert.equal((await serveMedia(db,fresh.sha256,'other',true)).status,404);
 for(const user of ['writer','staff']){const response=await serveMedia(db,fresh.sha256,user,true);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');}
 assert.equal((await serveMedia(db,media[0].sha256,null,true)).status,200);
 assert.equal((await listPublishedMedia(db,id)).find(m=>m.id===media[1].id).caption,'old caption');
 assert.equal((await listPublishedMedia(db,id)).length,2);
 e=await saveEdit(db,'writer',id,e.version,{...fields,title:'Новый заголовок',body:'Новый текст\n\n[[рис. 2]]\n[[рис. 3]]',sourceUrl:'https://example.org/post',publishedAt:'2026-01-01'},e.editId);
 assert.deepEqual(await getPublishedArticle(db,id),before);
 e=await changeEditStatus(db,'writer',id,e.version,'submit',e.editId);
 assert.equal((await listEditQueue(db,'staff','admin')).length,1);
 await assert.rejects(listEditQueue(db,'other','admin'),ReviewDenied);
 e=await changeEditStatus(db,'writer',id,e.version,'withdraw',e.editId);
 assert.equal(e.status,'draft');
 e=await changeEditStatus(db,'writer',id,e.version,'submit',e.editId);
 await assert.rejects(reviewEdit(db,'mod',e.editId,e.version,'approved','Not allowed',true),ReviewDenied);
 const taken=await reviewEdit(db,'mod',e.editId,e.version,'take','');
 await assert.rejects(changeEditStatus(db,'writer',id,taken.version,'withdraw',e.editId),/Материал уже на проверке/);
 await assert.rejects(reviewEdit(db,'staff',e.editId,taken.version,'approved','Rights confirmed',false));
 assert.deepEqual(await getPublishedArticle(db,id),before);
 await reviewEdit(db,'staff',e.editId,taken.version,'approved','Rights confirmed',true);
 const after=await getPublishedArticle(db,id);assert.equal(after.id,id);assert.equal(after.publishedAt,before.publishedAt);assert.equal(after.title,'Новый заголовок');assert.match(after.body,/Новый текст/);
 assert.equal((await getOwnArticle(db,'writer',id)).version,a.version+1);
 assert.ok(sqlite.prepare('SELECT edited_at FROM articles WHERE id=?').get(id).edited_at);
 assert.equal((await getOpenEdit(db,id)),null);
 assert.equal((await serveMedia(db,media[0].sha256,null,true)).status,404);
 assert.equal((await serveMedia(db,fresh.sha256,null,true)).status,200);
 assert.equal((await listPublishedMedia(db,id)).find(m=>m.id===media[1].id).caption,'new caption');
 assert.ok(sqlite.prepare('SELECT edit_snapshot FROM article_revisions WHERE article_id=? AND version=?').get(id,a.version+1).edit_snapshot);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM audit_events WHERE event_type='article.edit.approved'").get().n,1);
});
test('withdraw submitted original only before taken, with audit',async t=>{
 const {db,sqlite}=fixture(t);let a=await createDraft(db,'writer',fields);a=await submitArticle(db,'writer',a.id,a.version);
 await withdrawArticle(db,'writer',a.id,a.version);a=await getOwnArticle(db,'writer',a.id);assert.equal(a.status,'draft');
 assert.equal(sqlite.prepare("SELECT count(*) n FROM audit_events WHERE event_type='article.withdrawn'").get().n,1);
 a=await submitArticle(db,'writer',a.id,a.version);const taken=await reviewArticle(db,'mod',a.id,a.version,'take','');
 await assert.rejects(withdrawArticle(db,'writer',a.id,taken.version),/Материал уже на проверке/);
});
test('discard, rejected and changes requested never mutate original; frozen edits',async t=>{
 const {db,sqlite}=fixture(t),{a,media}=await publish(db,true);const id=a.id,before=await getPublishedArticle(db,id);
 let e=await openEdit(db,'writer',id);let fresh=(await uploadMedia(db,'writer',id,webp(3),e.editId)).item;
 await deleteMedia(db,'writer',id,media[0].id,e.editId);
 await changeEditStatus(db,'writer',id,e.version,'discard',e.editId);
 assert.equal((await serveMedia(db,fresh.sha256,'writer',true)).status,404);assert.equal((await serveMedia(db,media[0].sha256,null,true)).status,200);assert.deepEqual(await getPublishedArticle(db,id),before);
 e=await openEdit(db,'writer',id);fresh=(await uploadMedia(db,'writer',id,webp(4),e.editId)).item;
 e=await changeEditStatus(db,'writer',id,e.version,'submit',e.editId);
 let decision=await reviewEdit(db,'mod',e.editId,e.version,'changes_requested','Уточнить содержание');
 e=await getOpenEdit(db,id);assert.equal(e.reason,'Уточнить содержание');assert.equal(e.version,decision.version);
 assert.equal((await listEditMedia(db,e.editId)).length,3);
 e=await changeEditStatus(db,'writer',id,e.version,'submit',e.editId);
 await reviewEdit(db,'mod',e.editId,e.version,'rejected','Причина отказа');
 assert.equal((await serveMedia(db,fresh.sha256,'writer',true)).status,404);
 assert.deepEqual(await getPublishedArticle(db,id),before);
 e=await openEdit(db,'writer',id);e=await changeEditStatus(db,'writer',id,e.version,'submit',e.editId);
 await reviewArticle(db,'staff',id,a.version,'hidden','Hidden for review');
 assert.equal((await listEditQueue(db,'staff','admin'))[0].originalStatus,'hidden');
 await assert.rejects(openEdit(db,'writer',id),EditConflict);
 await assert.rejects(changeEditStatus(db,'writer',id,e.version,'withdraw',e.editId),EditConflict);
 await assert.rejects(reviewEdit(db,'staff',e.editId,e.version,'approved','Rights confirmed',true),ReviewConflict);
 assert.equal(sqlite.prepare('SELECT status FROM article_edits WHERE id=?').get(e.editId).status,'submitted');
});
test('20 active after replacement; reject dangling reference; duplicate keeps figure number',async t=>{
 const {db}=fixture(t),{a,media}=await publish(db,true);let e=await openEdit(db,'writer',a.id);
 for(let i=3;i<=20;i++)await uploadMedia(db,'writer',a.id,webp(i),e.editId);
 await assert.rejects(uploadMedia(db,'writer',a.id,webp(21),e.editId),{status:409});
 await deleteMedia(db,'writer',a.id,media[0].id,e.editId);
 const added=(await uploadMedia(db,'writer',a.id,webp(21),e.editId)).item;assert.equal(added.seq,21);
 await assert.rejects(changeEditStatus(db,'writer',a.id,e.version,'submit',e.editId),/недоступную иллюстрацию/);
 e=await saveEdit(db,'writer',a.id,e.version,{...fields,body:'Текст\n[[рис. 2]]\n[[рис. 21]]'},e.editId);
 e=await changeEditStatus(db,'writer',a.id,e.version,'submit',e.editId);
 await reviewEdit(db,'staff',e.editId,e.version,'approved','Rights confirmed',true);
 assert.equal((await listPublishedMedia(db,a.id)).length,20);
});
test('paragraph diff preserves unchanged paragraphs and distinguishes added, removed and changed',()=>{
 assert.deepEqual(paragraphDiff('A\n\nB\n\nC','A\n\nX\n\nC\n\nD').map(p=>p.kind),['equal','changed','equal','added']);
 assert.deepEqual(paragraphDiff('A\n\nB\n\nC','A\n\nC').map(p=>p.kind),['equal','removed','equal']);
});
