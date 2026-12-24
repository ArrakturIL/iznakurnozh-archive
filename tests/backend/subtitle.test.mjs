/** Article subtitle through the real entry points: editor, edits of published texts, import, search, series, public page. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {ArticleValidationError,createDraft,getOwnArticle,submitArticle,updateDraft} from '../../src/server/article-service.ts';
import {listReviewQueue,reviewArticle} from '../../src/server/moderation-service.ts';
import {changeEditStatus,openEdit,reviewEdit,saveEdit} from '../../src/server/article-edits.ts';
import {changeArticleRubric} from '../../src/server/rubric-review.ts';
import {commitImport,previewImport,publishImported} from '../../src/server/article-import.ts';
import {getPublishedArticle,listPublishedArticles,searchPublishedArchivePage} from '../../src/server/public-articles.ts';
import {articleConnections} from '../../src/server/article-connections.ts';
import {withoutRepeatedTitle} from '../../src/lib/excerpt.ts';

const LAST='0020_article_subtitle.sql';
const files=readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort();
const read=f=>readFileSync('db/migrations/'+f,'utf8');
function fresh(t,{migrate=true}={}){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 for(const f of files)if(migrate||f<LAST)s.exec(read(f));
 const db={
  async execute(stmt){const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;const q=s.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};},
  async transaction(){s.exec('BEGIN IMMEDIATE');return {execute:db.execute,commit:async()=>s.exec('COMMIT'),rollback:async()=>s.exec('ROLLBACK')};},
 };
 s.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('u','writer','u@example.org','x','user'),('o','nemo','o@example.org','x','superuser')");
 return {s,db};
}
const base={title:'От чего зависит пол аллигатора',author:'Алиса',body:'Первый абзац.',rightsStatus:'own',rubricSlug:'biomed'};
const revisions=(s,id)=>s.prepare('SELECT version,subtitle FROM article_revisions WHERE article_id=? ORDER BY version').all(id).map(r=>[r.version,r.subtitle]);
async function published(db,input=base){
 const d=await createDraft(db,'u',input),a=await submitArticle(db,'u',d.id,d.version);
 await reviewArticle(db,'o',a.id,a.version,'approved','',true);
 return getOwnArticle(db,'u',a.id);
}
const line=(post,fields={})=>JSON.stringify({title:'Заголовок '+post,author:'Автор',body:'Текст поста '+post+'.',source_url:'https://www.facebook.com/groups/iznakurnozh/posts/'+post,source_published_at:'2017-03-12',rubric_slug:'history',...fields});
const load=async(db,text,create,update=0)=>{
 const result=await commitImport(db,'o',{text,rightsStatus:'own',expectedCreate:create,expectedUpdate:update});
 if(result.created.length)await publishImported(db,'o',result.created.map(a=>a.id));
 return result;
};

test('migration 0020 keeps every existing text and gives it no subtitle',t=>{
 const {s}=fresh(t,{migrate:false});
 s.exec("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status) VALUES('old','u','Старый','А','Т','own','draft')");
 const before=s.prepare('SELECT * FROM articles').all();
 s.exec(read(LAST));
 assert.deepEqual(s.prepare('SELECT * FROM articles').all().map(({subtitle,...rest})=>{assert.equal(subtitle,null);return {...rest};}),before.map(r=>({...r})));
 assert.equal(s.prepare("SELECT count(*) n FROM schema_migrations WHERE version='0020_article_subtitle'").get().n,1);
 assert.throws(()=>s.exec("UPDATE articles SET subtitle='  '"),/CHECK/);
});

test('the editor stores, cleans, changes and clears the subtitle',async t=>{
 const {s,db}=fresh(t);
 let a=await createDraft(db,'u',{...base,subtitle:'  Кипер-рептологист\n и  квакодил '});
 assert.equal(a.subtitle,'Кипер-рептологист и квакодил');
 a=await updateDraft(db,'u',a.id,a.version,{...base,subtitle:'Другой'});
 assert.equal(a.subtitle,'Другой');
 a=await updateDraft(db,'u',a.id,a.version,{...base,subtitle:'   '});
 assert.equal(a.subtitle,null);
 assert.deepEqual(revisions(s,a.id),[[2,'Другой'],[3,null]]);
 assert.equal((await createDraft(db,'u',base)).subtitle,null,'a text without the field has none');
 await assert.rejects(createDraft(db,'u',{...base,subtitle:'я'.repeat(251)}),e=>e instanceof ArticleValidationError&&/250/.test(e.message));
 await assert.rejects(createDraft(db,'u',{...base,subtitle:5}),ArticleValidationError);
});

test('an edited subtitle is public only after approval and survives a rubric change',async t=>{
 const {s,db}=fresh(t),d=await createDraft(db,'u',{...base,subtitle:'Было'}),sent=await submitArticle(db,'u',d.id,d.version);
 assert.equal((await listReviewQueue(db,{id:'o',role:'superuser'}))[0].subtitle,'Было','the reviewer sees it');
 await reviewArticle(db,'o',d.id,sent.version,'approved','',true);
 let e=await openEdit(db,'u',d.id);assert.equal(e.subtitle,'Было');
 e=await saveEdit(db,'u',d.id,e.version,{...base,subtitle:'Стало'},e.editId);assert.equal(e.subtitle,'Стало');
 assert.equal((await getPublishedArticle(db,d.id)).subtitle,'Было');
 e=await changeEditStatus(db,'u',d.id,e.version,'submit',e.editId);
 await reviewEdit(db,'o',e.editId,e.version,'approved','');
 const now=await getPublishedArticle(db,d.id);assert.equal(now.subtitle,'Стало');
 await changeArticleRubric(db,'o',d.id,(await getOwnArticle(db,'u',d.id)).version,'physics');
 assert.equal((await getPublishedArticle(db,d.id)).subtitle,'Стало');
 assert.equal(revisions(s,d.id).at(-1)[1],'Стало');
});

test('import creates and updates the subtitle; a record that does not name one never erases it',async t=>{
 const {db}=fresh(t);
 const {created:[post],preview}=await load(db,line(1,{subtitle:' История  парусов '}),1);
 assert.deepEqual(preview.rows[0].warnings.filter(w=>/Неизвестные|одзаголов/.test(w)),[]);
 const subtitle=async()=>(await getPublishedArticle(db,post.id)).subtitle;
 assert.equal(await subtitle(),'История парусов');
 for(const fields of [{},{subtitle:null},{subtitle:''},{subtitle:'История парусов'}])
  assert.equal((await previewImport(db,'o',line(1,fields))).rows[0].action,'skip',JSON.stringify(fields));
 const changed=line(1,{title:'Новый заголовок',subtitle:'Клинические исследования'});
 assert.deepEqual((await previewImport(db,'o',changed)).rows[0].changes,['заголовок: «Заголовок 1» → «Новый заголовок»','подзаголовок: «История парусов» → «Клинические исследования»']);
 await load(db,changed,0,1);
 assert.equal(await subtitle(),'Клинические исследования');
 await load(db,line(1,{title:'Третий'}),0,1);
 assert.equal(await subtitle(),'Клинические исследования');
 const bad=(await previewImport(db,'o',[line(2,{subtitle:['x']}),line(3,{subtitle:'я'.repeat(251)})].join('\n'))).rows;
 assert.equal(bad[0].action,'create');assert.match(bad[0].warnings.join(' '),/Подзаголовок .* не сохранён/);
 assert.equal(bad[1].action,'error');assert.match(bad[1].errors.join(' '),/Подзаголовок длиннее 250/);
});

test('an imported post without a subtitle receives one from a corrected file',async t=>{
 const {db}=fresh(t),{created:[post]}=await load(db,line(7),1);
 assert.equal((await getPublishedArticle(db,post.id)).subtitle,null);
 assert.deepEqual((await previewImport(db,'o',line(7,{subtitle:'История парусов'}))).rows[0].changes,['подзаголовок: не было → «История парусов»']);
 await load(db,line(7,{subtitle:'История парусов'}),0,1);
 assert.equal((await getPublishedArticle(db,post.id)).subtitle,'История парусов');
});

test('search finds a subtitle in any case and still finds articles without one',async t=>{
 const {db}=fresh(t);
 const a=await published(db,{...base,subtitle:'Кипер-рептологист и квакодил'}),b=await published(db,{...base,title:'Без подзаголовка'});
 const found=async query=>{const r=await searchPublishedArchivePage(db,{query});assert.equal(r.total,r.articles.length);return r.articles.map(x=>x.id);};
 assert.deepEqual(await found('КВАКОДИЛ'),[a.id]);
 assert.deepEqual(await found('без подзаг'),[b.id]);
 assert.deepEqual((await found('первый абзац')).sort(),[a.id,b.id].sort());
 assert.deepEqual(await found('null'),[]);
 assert.equal((await listPublishedArticles(db)).find(x=>x.id===b.id).subtitle,null);
});

test('series follow titles only: a shared subtitle links nothing, parts with subtitles stay linked',async t=>{
 const {db}=fresh(t),same={author:'Музланов',subtitle:'История парусов. Часть 2'};
 const ship=await published(db,{...base,...same,title:'Винджаммеры и клиперы'});
 await published(db,{...base,...same,title:'Корпус судна: основные понятия',subtitle:'История парусов. Часть 1'});
 const one=await published(db,{...base,author:'Френкель',title:'Иммунная система. Часть 1',subtitle:'Клетки и цитокины'});
 const two=await published(db,{...base,author:'Френкель',title:'Иммунная система. Часть 2'});
 const near=async a=>{const c=await articleConnections(db,await getPublishedArticle(db,a.id));return [c.previous?.id??null,c.next?.id??null];};
 assert.deepEqual(await near(ship),[null,null]);
 assert.deepEqual(await near(one),[null,two.id]);
 assert.deepEqual(await near(two),[one.id,null]);
});

test('opening lines that repeat the title or the subtitle are shown once',()=>{
 const title='От чего зависит пол аллигатора',subtitle='Кипер-рептологист и квакодил';
 assert.equal(withoutRepeatedTitle(title,'**Кипер-рептологист и квакодил.**\n\nТекст',subtitle),'Текст');
 assert.equal(withoutRepeatedTitle(title,title+'\n'+subtitle+'\n\nТекст',subtitle),'Текст');
 assert.equal(withoutRepeatedTitle(title,'Текст\n'+subtitle,subtitle),'Текст\n'+subtitle);
 assert.equal(withoutRepeatedTitle(title,subtitle+'\n\nТекст'),subtitle+'\n\nТекст');
 assert.equal(withoutRepeatedTitle(title,subtitle,subtitle),subtitle,'a text of one such line is not emptied');
 assert.equal(withoutRepeatedTitle(title,title+'\n'+title+'\nТекст',subtitle),title+'\nТекст');
});
