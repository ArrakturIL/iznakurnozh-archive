import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {parseImportText,previewImport,commitImport,canonicalSourceUrl,titleFromBody} from '../../src/server/article-import.ts';
import {submitArticle,getOwnArticle} from '../../src/server/article-service.ts';
import {readArticleHistory} from '../../src/server/article-history.ts';
import {can} from '../../src/server/roles.ts';

function fresh(t){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())s.exec(readFileSync('db/migrations/'+f,'utf8'));
 const db={async execute(stmt){const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;const q=s.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};},
  async transaction(){s.exec('BEGIN IMMEDIATE');return{execute:db.execute,commit:async()=>s.exec('COMMIT'),rollback:async()=>s.exec('ROLLBACK')};}};
 s.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('owner','nemo','o@example.org','x','superuser'),('adm','adm','a@example.org','x','admin'),('mod','mod','m@example.org','x','moderator')");
 return {s,db};
}
const G='https://www.facebook.com/groups/iznakurnozh/posts/';
const rec=(n,extra={})=>JSON.stringify({n,title:'Пост '+n,title_generated:false,author:'Ольга Палий',body:'Первый абзац '+n+'.\n\nВторой абзац.',source_url:G+(1000+n)+'/',source_published_at:'2017-03-1'+(n%10),rubric_slug:null,media:'нет',complete:true,note:null,...extra});

test('only the superuser may import; nothing is read or written for others',async t=>{
 const {s,db}=fresh(t);
 assert.equal(can('superuser','article:import'),true);
 for(const role of ['user','moderator','admin'])assert.equal(can(role,'article:import'),false,role);
 await assert.rejects(previewImport(db,'adm',rec(1)),{status:403});
 await assert.rejects(commitImport(db,'mod',{text:rec(1),rightsStatus:'permission',expectedCreate:1}),{status:403});
 assert.equal(s.prepare('SELECT count(*) n FROM articles').get().n,0);
});

test('parser accepts JSON Lines, arrays, fences, chatter and raw line breaks inside strings; reports a cut-off answer',()=>{
 const text='Вот первая порция:\n```json\n'+rec(1)+'\n'+rec(2)+'\n```\nПорция 1: посты 1–2. Ещё есть: да\n[\n'+rec(3)+',\n{"author":"A","body":"строка один\nстрока два\twith tab"}\n]\n{"author":"A","body":"обрыв';
 const r=parseImportText(text);
 assert.equal(r.items.length,5);
 assert.deepEqual(r.items.slice(0,4).map(i=>!!i.value),[true,true,true,true]);
 assert.equal(r.items[3].value.body,'строка один\nстрока два\twith tab');
 assert.match(r.items[4].error,/оборвана/);
 assert.deepEqual(r.ignored.map(x=>x.text),['Вот первая порция:','Порция 1: посты 1–2. Ещё есть: да']);
 assert.equal(r.items[2].line,8);
});

test('facebook links are canonicalised so the same post is recognised however it was copied',()=>{
 const c=G+'1001';
 for(const v of [G+'1001/','https://m.facebook.com/groups/iznakurnozh/posts/1001/?__cft__[0]=x&mibextid=y','https://web.facebook.com/groups/iznakurnozh/permalink/1001/#top'])assert.equal(canonicalSourceUrl(v),c,v);
 assert.equal(canonicalSourceUrl('https://www.facebook.com/permalink.php?story_fbid=5&id=7&ref=x'),'https://www.facebook.com/permalink.php?story_fbid=5&id=7');
 assert.equal(titleFromBody('Короткая мысль. Дальше текст.'),'Короткая мысль.'.replace(/\.$/,''));
 const long=titleFromBody('слово '.repeat(60));assert.ok(long.length<=120&&long.endsWith('…'),long);
});

test('preview: errors, warnings, duplicates in batch, in archive, removed texts and removal requests',async t=>{
 const {s,db}=fresh(t);
 s.exec(`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,source_url,rights_status,status) VALUES
  ('a-pub','owner','Уже есть','X','Старый текст','${G}2001','own','published'),
  ('a-rem','owner','Изъят','X','Изъятый текст','https://m.facebook.com/groups/iznakurnozh/posts/2002/','own','removed'),
  ('a-body','owner','Тот же текст','X','Совпадающий текст.','${null}','own','draft')`);
 s.exec(`INSERT INTO removal_requests(id,source_url,reason,status) VALUES('rr','${G}2003','просьба автора','pending')`);
 const lines=[
  rec(1),
  rec(2,{source_url:G+'2001/?ref=share'}),
  rec(3,{source_url:'https://web.facebook.com/groups/iznakurnozh/permalink/2002/'}),
  rec(4,{source_url:G+'2003'}),
  rec(5,{source_url:G+'1001'}),
  rec(6,{source_url:null,body:'Совпадающий текст.'}),
  rec(7,{title:'',title_generated:false,body:'Без заголовка. Потом ещё.',source_published_at:'14.03.2017',rubric_slug:'physics',media:'3 фото',complete:false,note:'конец обрезан'}),
  rec(8,{body:'   ',author:''}),
  rec(9,{source_url:'http://facebook.com/x'}),
  rec(10,{source_published_at:'весна 2017',rubric_slug:'cooking',text:'x'}),
  rec(11,{body:'Абзац\n[[рис. 1]]\nещё'}),
  rec(12,{title:'Т'.repeat(251)}),
 ].join('\n');
 const p=await previewImport(db,'owner',lines);
 const by=n=>p.rows.find(r=>r.n===n);
 assert.deepEqual(p.counts,{create:4,skip:5,error:3});
 assert.equal(by(1).action,'create');assert.equal(by(1).sourceUrl,G+'1001');
 assert.match(by(2).duplicate.reason,/уже есть/);assert.equal(by(2).duplicate.id,'a-pub');
 assert.match(by(3).duplicate.reason,/удалён по заявлению/);
 assert.match(by(4).duplicate.reason,/заявление об изъятии/);
 assert.match(by(5).duplicate.reason,/Повтор записи со строки 1/);
 assert.match(by(6).duplicate.reason,/Такой текст уже есть/);
 const seven=by(7);
 assert.equal(seven.action,'create');assert.equal(seven.title,'Без заголовка');assert.equal(seven.titleGenerated,true);
 assert.equal(seven.publishedAt,'2017-03-14');assert.equal(seven.rubricSlug,'physics');
 for(const w of [/первой фразы/,/вложения \(3 фото\)/,/неполный/,/конец обрезан/])assert.ok(seven.warnings.some(x=>w.test(x)),String(w));
 assert.ok(by(8).errors.some(e=>/body/.test(e))&&by(8).errors.some(e=>/автор/.test(e)));
 assert.ok(by(9).errors.some(e=>/https/.test(e)));
 const ten=by(10);assert.equal(ten.publishedAt,null);assert.equal(ten.rubricSlug,null);
 for(const w of [/не распознана/,/cooking/,/Неизвестные поля пропущены: text/])assert.ok(ten.warnings.some(x=>w.test(x)),String(w));
 assert.ok(by(11).warnings.some(w=>/\[\[рис/.test(w)));
 assert.ok(by(12).errors.some(e=>/250/.test(e)));
 assert.equal(s.prepare('SELECT count(*) n FROM articles').get().n,3,'preview writes nothing');
});

test('commit creates private drafts owned by the importer, idempotent on repeat, all or nothing on stale counts',async t=>{
 const {s,db}=fresh(t);
 const text=[rec(1,{rubric_slug:'history'}),rec(2,{title:'',media:'видео',complete:false}),rec(3,{author:''})].join('\n');
 await assert.rejects(commitImport(db,'owner',{text,rightsStatus:'',expectedCreate:2}),{status:400});
 await assert.rejects(commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:3}),{status:409});
 assert.equal(s.prepare('SELECT count(*) n FROM articles').get().n,0,'stale preview writes nothing');
 const r=await commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:2});
 assert.equal(r.created.length,2);
 const rows=s.prepare('SELECT * FROM articles ORDER BY source_url').all();
 assert.deepEqual(rows.map(a=>[a.status,a.submitter_id,a.rights_status,a.author_id,a.published_at]),[['draft','owner','permission',null,null],['draft','owner','permission',null,null]]);
 assert.equal(rows[0].body,'Первый абзац 1.\n\nВторой абзац.');assert.equal(rows[0].source_published_at,'2017-03-11');
 assert.equal(s.prepare("SELECT count(*) n FROM articles WHERE status='published'").get().n,0,'nothing becomes public');
 const history=await readArticleHistory(db,'owner',r.created[1].id);
 assert.equal(history[0].eventType,'article.imported');
 assert.match(history[0].description,/Заголовок взят из первой фразы.*Текст неполный.*видео/);
 assert.equal(s.prepare("SELECT count(*) n FROM audit_events WHERE event_type='import.batch'").get().n,1);
 const again=await previewImport(db,'owner',text);
 assert.deepEqual(again.counts,{create:0,skip:2,error:1});
 await assert.rejects(commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:0}),{status:400});
 const draft=await getOwnArticle(db,'owner',r.created[0].id);
 const sent=await submitArticle(db,'owner',draft.id,draft.version);
 assert.equal(sent.status,'submitted','an imported draft with a rubric goes through the normal review flow');
 const noRubric=await getOwnArticle(db,'owner',r.created[1].id);
 await assert.rejects(submitArticle(db,'owner',noRubric.id,noRubric.version),/рубрик/);
});

test('limits: empty, too many records, too large',async t=>{
 const {db}=fresh(t);
 await assert.rejects(previewImport(db,'owner','  '),{status:400});
 await assert.rejects(previewImport(db,'owner','просто текст без записей'),{status:400});
 await assert.rejects(previewImport(db,'owner',Array.from({length:201},(_,i)=>rec(i+1)).join('\n')),{status:413});
 await assert.rejects(previewImport(db,'owner','x'.repeat(2_000_001)),{status:413});
});
