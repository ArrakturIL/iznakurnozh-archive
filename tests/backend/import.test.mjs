import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {parseImportText,previewImport,commitImport,canonicalSourceUrl,titleFromBody} from '../../src/server/article-import.ts';
import {submitArticle,getOwnArticle} from '../../src/server/article-service.ts';
import {readArticleHistory} from '../../src/server/article-history.ts';
import {can} from '../../src/server/roles.ts';
import {permanentlyDeleteArticle} from '../../src/server/permanent-delete.ts';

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
  rec(13,{title:'Повтор заголовка',body:'#изнакурнож_история\nПовтор заголовка.\nТекст.'}),
 ].join('\n');
 const p=await previewImport(db,'owner',lines);
 const by=n=>p.rows.find(r=>r.n===n);
 assert.deepEqual(p.counts,{create:5,update:0,skip:5,error:3});
 assert.ok(by(13).warnings.some(w=>/повторяется первой строкой/.test(w)));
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
 assert.deepEqual(again.counts,{create:0,update:0,skip:2,error:1});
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

import {deflateRawSync,crc32} from 'node:zlib';
import {readZip} from '../../src/lib/zip-read.ts';
import {planImportImages,attachImportImage,postIdFromUrl,imageKey} from '../../src/server/article-import.ts';
function webp(variant=0){const b=Buffer.alloc(28);b.write('RIFF',0);b.writeUInt32LE(20,4);b.write('WEBPVP8L',8);b.writeUInt32LE(8,16);b[20]=0x2f;b.writeUInt32LE(31|(23<<14),21);b.writeUInt16LE(variant,25);return b;}
/** Tiny ZIP writer for fixtures: stored or deflated entries, UTF-8 names. */
function zip(entries){
 const locals=[],central=[];let offset=0;
 for(const {name,data,store} of entries){
  const n=Buffer.from(name,'utf8'),body=store?data:deflateRawSync(data),method=store?0:8,crc=crc32(data);
  const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(0x800,6);l.writeUInt16LE(method,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(body.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(n.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(body.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  locals.push(l,n,body);central.push(c,n);offset+=30+n.length+body.length;
 }
 const cd=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(offset,16);
 return new Uint8Array(Buffer.concat([...locals,cd,e]));
}

test('zip reader: stored and deflated, folders and macOS junk skipped, damage and limits reported',async()=>{
 const big=Buffer.alloc(5000,7);
 const z=zip([{name:'photos/',data:Buffer.alloc(0),store:true},{name:'photos/111_1.jpg',data:big},{name:'111_2.png',data:Buffer.from('png'),store:true},{name:'__MACOSX/photos/._111_1.jpg',data:Buffer.from('x')},{name:'.DS_Store',data:Buffer.from('x')}]);
 const r=await readZip(z);
 assert.deepEqual(r.files.map(f=>[f.name,f.data.length]),[['111_1.jpg',5000],['111_2.png',3]]);
 assert.ok(r.files[0].data.every(b=>b===7));
 await assert.rejects(readZip(new Uint8Array([1,2,3])),/не ZIP/);
 await assert.rejects(readZip(z.slice(0,z.length-30)),/ZIP|повреждён|обрезан/);
 await assert.rejects(readZip(z,{maxEntries:2,maxTotalBytes:1e9}),/больше 2/);
 await assert.rejects(readZip(z,{maxEntries:50,maxTotalBytes:100}),/слишком много данных/);
});

test('photo names map to post ids; images field is checked in preview',async t=>{
 assert.equal(postIdFromUrl(G+'1001'),'1001');
 assert.equal(postIdFromUrl('https://www.facebook.com/groups/x/posts/pfbid02AbC'),'pfbid02AbC');
 assert.equal(postIdFromUrl('https://www.facebook.com/permalink.php?story_fbid=55&id=7'),'55');
 assert.equal(postIdFromUrl('https://www.facebook.com/share/p/xyz'),null);
 assert.deepEqual(imageKey('dir/1001_2.JPEG'),{postId:'1001',order:2});assert.equal(imageKey('photo.jpg'),null);
 const {db}=fresh(t);
 const p=await previewImport(db,'owner',[rec(1,{images:[{file:'1001_1.jpg',caption:'Подпись'},{file:null,caption:null},{file:'photo.jpg'},{file:'9999_1.jpg'}]}),rec(2,{images:'x'})].join('\n'));
 const [a,b]=p.rows;
 assert.equal(a.action,'create');assert.equal(a.images.length,4);
 for(const w of [/Фото 2 не скачалось/,/photo\.jpg.*не по образцу/,/другому посту \(9999\)/,/Фото: 3\. Приложи ZIP.*с подписями/])assert.ok(a.warnings.some(x=>w.test(x)),String(w));
 assert.ok(b.warnings.some(x=>/images должно быть списком/.test(x)));
 assert.ok(!a.warnings.some(x=>/Неизвестные поля/.test(x)));
});

test('photos attach to the importer\'s own editable drafts by post id, with caption and mark, once',async t=>{
 const {s,db}=fresh(t);
 const r=await commitImport(db,'owner',{text:[rec(1,{rubric_slug:'history',images:[{file:'1001_1.jpg',caption:'Раскоп'}]}),rec(2)].join('\n'),rightsStatus:'permission',expectedCreate:2});
 const [one,two]=r.created;assert.equal(one.postId,'1001');
 s.exec(`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,source_url,rights_status,status) VALUES('pub','owner','Опубликован','X','т','${G}3003','own','published'),('alien','adm','Чужой','X','т','${G}4004','own','draft')`);
 await assert.rejects(planImportImages(db,'adm',['1001_1.jpg']),{status:403});
 const plan=await planImportImages(db,'owner',['1001_2.jpg','1001_1.JPG','1002_1.png','3003_1.jpg','4004_1.jpg','img.jpg','1001_1.jpeg']);
 const by=n=>plan.find(f=>f.name===n);
 assert.deepEqual(plan.map(f=>f.postId+'_'+f.order),['1001_1','1001_1','1001_2','1002_1','3003_1','4004_1','null_0'],'sorted by post and order, unmatched last');
 assert.equal(by('1001_1.JPG').articleId,one.id);assert.equal(by('1002_1.png').articleId,two.id);
 assert.match(by('1001_1.jpeg').problem,/Второй файл/);
 assert.match(by('3003_1.jpg').problem,/уже отправлен/);
 assert.match(by('4004_1.jpg').problem,/Нет твоего материала/,'other people\'s drafts are invisible');
 assert.match(by('img.jpg').problem,/не по образцу/);
 await assert.rejects(attachImportImage(db,'adm',one.id,webp(1),''),{status:403});
 const first=await attachImportImage(db,'owner',one.id,webp(1),'Раскоп');
 assert.deepEqual(first,{seq:1,duplicate:false,markAdded:true});
 const second=await attachImportImage(db,'owner',one.id,webp(2),'');
 assert.equal(second.seq,2);
 const again=await attachImportImage(db,'owner',one.id,webp(1),'Другая');
 assert.deepEqual(again,{seq:1,duplicate:true,markAdded:false},'repeat upload adds nothing');
 const row=s.prepare('SELECT body,version FROM articles WHERE id=?').get(one.id);
 assert.equal(row.body,'Первый абзац 1.\n\nВторой абзац.\n\n[[рис. 1]]\n[[рис. 2]]','consecutive photos form one gallery at the end');
 assert.equal(s.prepare('SELECT caption FROM media_files WHERE article_id=? AND seq=1').get(one.id).caption,'Раскоп');
 assert.equal(s.prepare('SELECT count(*) n FROM article_revisions WHERE article_id=?').get(one.id).n,2);
 await assert.rejects(attachImportImage(db,'owner','pub',webp(3),''),{status:409});
 await assert.rejects(attachImportImage(db,'owner','alien',webp(3),''),{status:404});
 await assert.rejects(attachImportImage(db,'owner',one.id,webp(4),'x'.repeat(301)),{status:400});
 const draft=await getOwnArticle(db,'owner',one.id);
 assert.equal((await submitArticle(db,'owner',one.id,draft.version)).status,'submitted','draft with photos passes the normal submit checks');
});

test('group hashtag lines are stripped; a hashtag suggests the rubric; «Социология» exists after 0013',async t=>{
 const {s,db}=fresh(t);
 assert.equal(s.prepare("SELECT label FROM rubrics WHERE slug='sociology'").get().label,'Социология');
 s.exec(readFileSync('db/migrations/0013_rubric_sociology.sql','utf8'));
 assert.equal(s.prepare("SELECT count(*) n FROM rubrics").get().n,9,'repeatable');
 const p=await previewImport(db,'owner',[
  rec(1,{title:'Женщины',body:'#Изнакурнож_социология\n\nчасть вторая\nТекст с #внутренним тегом.\n#белый_тезис.\n\n#политпросвет\n\nКонец.',rubric_slug:null}),
  rec(2,{body:'#изнакурнож_история\nТекст.',rubric_slug:'biomed'}),
  rec(3,{body:'#только #теги'}),
 ].join('\n'));
 const [a,b,c]=p.rows;
 assert.equal(a.body,'часть вторая\nТекст с #внутренним тегом.\n\nКонец.');
 assert.equal(a.rubricSlug,'sociology');
 assert.ok(a.warnings.some(w=>/Сняты хэштеги: #Изнакурнож_социология #белый_тезис #политпросвет/.test(w)));
 assert.ok(a.warnings.some(w=>/по хэштегу/.test(w)));
 assert.equal(b.rubricSlug,'biomed','an explicit rubric wins over the hashtag');
 assert.equal(c.action,'error');assert.ok(c.errors.some(e=>/Кроме хэштегов/.test(e)));
});

import {publishImported} from '../../src/server/article-import.ts';
import {listReviewQueue} from '../../src/server/moderation-service.ts';
import {getPublishedArticle} from '../../src/server/public-articles.ts';
test('imported drafts are published in one call, with or without a rubric; unclear rights go to review; others are refused',async t=>{
 const {s,db}=fresh(t);
 const text=[rec(1,{rubric_slug:'history'}),rec(2,{rubric_slug:'physics'}),rec(3)].join('\n');
 const {created}=await commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:3});
 s.exec("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status) VALUES('00000000-0000-4000-8000-000000000001','owner','Свой текст','Немо','Текст.','own')");
 s.exec(`UPDATE articles SET body=body||'\n\n[[рис. 5]]' WHERE id='${created[1].id}'`);
 await assert.rejects(publishImported(db,'adm',created.map(c=>c.id)),{status:403});
 await assert.rejects(publishImported(db,'owner',[]),{status:400});
 await assert.rejects(publishImported(db,'owner',['not-an-id']),{status:400});
 const r=await publishImported(db,'owner',[...created.map(c=>c.id),created[0].id,'00000000-0000-4000-8000-000000000001']);
 assert.deepEqual(r.map(x=>[x.title,x.ok,x.status]),[['Пост 1',true,'published'],['Пост 2',false,null],['Пост 3',true,'published'],['',false,null]]);
 assert.match(r[1].error,/иллюстрац/,'a broken photo mark keeps it a draft');assert.match(r[3].error,/Нет среди/);
 assert.deepEqual(s.prepare('SELECT title,status,rubric_slug FROM articles ORDER BY title').all().map(a=>[a.title,a.status,a.rubric_slug]),[['Пост 1','published','history'],['Пост 2','draft','physics'],['Пост 3','published',null],['Свой текст','draft',null]]);
 const pub=s.prepare('SELECT published_at,rights_verified_at,rights_verified_by FROM articles WHERE id=?').get(created[0].id);
 assert.ok(pub.published_at);assert.ok(pub.rights_verified_at);assert.equal(pub.rights_verified_by,'owner');
 assert.equal((await getPublishedArticle(db,created[2].id))?.title,'Пост 3','visible in the public archive without a rubric');
 assert.equal(s.prepare("SELECT count(*) n FROM audit_events WHERE event_type='article.approved' AND actor_id='owner'").get().n,2);
 assert.equal(s.prepare("SELECT count(*) n FROM reviews WHERE decision='approved' AND moderator_id='owner'").get().n,2);
 assert.deepEqual(await listReviewQueue(db,{id:'owner',role:'superuser'}),[],'nothing waits in the review queue');
 const again=await publishImported(db,'owner',[created[0].id]);
 assert.equal(again[0].ok,false);assert.match(again[0].error,/Уже опубликован/);

 const unclear=(await commitImport(db,'owner',{text:rec(4),rightsStatus:'review',expectedCreate:1})).created;
 const q=await publishImported(db,'owner',unclear.map(c=>c.id));
 assert.deepEqual(q.map(x=>[x.ok,x.status]),[[true,'submitted']],'unclear rights: to the review queue, not public');
 assert.deepEqual((await listReviewQueue(db,{id:'owner',role:'superuser'})).map(x=>x.title),['Пост 4']);
});

test('rubric is recognised by its Russian name too',async t=>{
 const {db}=fresh(t);
 const p=await previewImport(db,'owner',[rec(1,{rubric_slug:'Социология'}),rec(2,{rubric_slug:'HISTORY'}),rec(3,{rubric_slug:'Кулинария'})].join('\n'));
 assert.deepEqual(p.rows.map(r=>r.rubricSlug),['sociology','history',null]);
 assert.match(p.rows[2].warnings.join(' '),/Рубрики «Кулинария» нет/);
});

test('re-import of a corrected export updates already imported posts in place, keeps photos, never touches others',async t=>{
 const {s,db}=fresh(t);
 const first=[rec(1,{title:'',title_generated:false}),rec(2,{rubric_slug:'history'}),rec(3),rec(4),rec(5),rec(6)].join('\n');
 const {created}=await commitImport(db,'owner',{text:first,rightsStatus:'permission',expectedCreate:6});
 const id=n=>created[n-1].id;
 await publishImported(db,'owner',created.map(c=>c.id));
 attachImportImageForTest(s,id(3));
 s.exec(`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,source_url,rights_status,status) VALUES('mine','owner','Свой','X','Свой текст.','${G}5005','own','published')`);
 s.exec(`UPDATE articles SET status='removed' WHERE id='${id(4)}'`);
 s.exec(`INSERT INTO article_revisions(id,article_id,version,editor_id,title,body) VALUES('rv','${id(5)}',99,'adm','Правка','Правка админа')`);
 const before=s.prepare('SELECT version,published_at FROM articles WHERE id=?').get(id(1));
 const fixed=[
  rec(1,{title:'Настоящий заголовок',title_generated:true}),
  rec(2,{title:'Пост 2',rubric_slug:null,body:'Первый абзац 2.\n\nВторой абзац, исправленный.',source_published_at:'2017-04-02',author:'Ольга Палий-Шор'}),
  rec(3,{title:'Пост 3 с фото'}),
  rec(4,{title:'Изъятый, новый заголовок'}),
  rec(5,{title:'Правленный, новый заголовок'}),
  rec(6),
  rec(7,{source_url:G+'5005',title:'Чужой новый заголовок'}),
  rec(8,{title:''}),
 ].join('\n');
 const p=await previewImport(db,'owner',fixed);
 const by=n=>p.rows.find(r=>r.n===n);
 assert.deepEqual(p.counts,{create:1,update:3,skip:4,error:0});
 assert.equal(by(1).action,'update');assert.equal(by(1).duplicate.id,id(1));
 assert.deepEqual(by(1).changes,['заголовок: «Первый абзац 1» → «Настоящий заголовок»']);
 assert.deepEqual(by(2).changes.map(c=>c.split(':')[0]),['текст','автор','дата']);
 assert.ok(!by(2).changes.some(c=>/рубрик/.test(c)),'an empty rubric in the file does not erase the one set on the site');
 assert.deepEqual(by(3).changes,['заголовок: «Пост 3» → «Пост 3 с фото»']);
 assert.match(by(4).duplicate.reason,/удалён по заявлению/);
 assert.match(by(5).duplicate.reason,/правили на сайте/);
 assert.match(by(6).duplicate.reason,/без изменений/);
 assert.match(by(7).duplicate.reason,/уже есть в архиве/,'a text written on the site is never overwritten by an import');
 await assert.rejects(commitImport(db,'owner',{text:fixed,rightsStatus:'permission',expectedCreate:1,expectedUpdate:2}),{status:409});
 const r=await commitImport(db,'owner',{text:fixed,rightsStatus:'permission',expectedCreate:1,expectedUpdate:3});
 assert.equal(r.created.length,1);
 assert.deepEqual(r.updated.map(u=>u.id).sort(),[id(1),id(2),id(3)].sort());
 const a1=s.prepare('SELECT * FROM articles WHERE id=?').get(id(1));
 assert.equal(a1.title,'Настоящий заголовок');assert.equal(a1.status,'published','stays public, no review');
 assert.equal(a1.version,before.version+1);assert.equal(a1.published_at,before.published_at);
 const a2=s.prepare('SELECT * FROM articles WHERE id=?').get(id(2));
 assert.deepEqual([a2.body,a2.rubric_slug,a2.source_published_at,a2.attributed_author_name],['Первый абзац 2.\n\nВторой абзац, исправленный.','history','2017-04-02','Ольга Палий-Шор']);
 assert.equal(s.prepare('SELECT body FROM articles WHERE id=?').get(id(3)).body,'Первый абзац 3.\n\nВторой абзац.\n\n[[рис. 1]]','photo marks survive');
 assert.equal(s.prepare('SELECT title FROM articles WHERE id=?').get(id(5)).title,'Пост 5');
 assert.equal(s.prepare("SELECT title FROM articles WHERE id='mine'").get().title,'Свой');
 const rev=s.prepare('SELECT title,body,rubric_slug,editor_id FROM article_revisions WHERE article_id=? ORDER BY version DESC').get(id(2));
 assert.deepEqual([rev.title,rev.editor_id,rev.rubric_slug],['Пост 2','owner','history']);
 const ev=s.prepare("SELECT description FROM audit_events WHERE event_type='article.import_updated' AND target_id=?").get(id(1));
 assert.match(ev.description,/Настоящий заголовок/);
 assert.match(s.prepare("SELECT description FROM audit_events WHERE event_type='import.batch' ORDER BY rowid DESC").get().description,/обновлено: 3/);
 assert.equal((await getPublishedArticle(db,id(1)))?.title,'Настоящий заголовок');
 const again=await previewImport(db,'owner',fixed);
 assert.deepEqual(again.counts,{create:0,update:0,skip:8,error:0},'repeating the corrected export changes nothing');
 const only=await commitImport(db,'owner',{text:rec(6,{title:'Только обновление'}),rightsStatus:'',expectedCreate:0,expectedUpdate:1});
 assert.deepEqual([only.created.length,only.updated.length],[0,1],'an update-only import needs no rights choice');
});

function attachImportImageForTest(s,articleId){
 s.exec(`UPDATE articles SET body=body||'\n\n[[рис. 1]]' WHERE id='${articleId}'`);
}

test('published import can atomically replace only its gallery, including a photo-only skip',async t=>{
 const {s,db}=fresh(t);
 const {replaceImportedGallery}=await import('../../src/server/import-photo-gallery.ts');
 const text=rec(1);
 const {created:[one]}=await commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:1});
 await attachImportImage(db,'owner',one.id,webp(1),'Старая');
 await attachImportImage(db,'owner',one.id,webp(2),'Лишняя');
 await publishImported(db,'owner',[one.id]);
 const before=s.prepare('SELECT * FROM articles WHERE id=?').get(one.id);
 const {rows:[row]}=await previewImport(db,'owner',text);
 assert.equal(row.action,'skip');
 assert.equal(row.photoReplaceVersion,before.version);
 const {rows:[withGallery]}=await previewImport(db,'owner',text,true);
 const oldMedia=s.prepare('SELECT sha256 AS sha,caption FROM media_files WHERE article_id=? ORDER BY seq').all(one.id).map(x=>({...x}));
 assert.deepEqual(withGallery.publishedGallery,oldMedia);
 s.prepare('UPDATE articles SET body=? WHERE id=?').run(before.body.replace('[[рис. 1]]\n[[рис. 2]]','[[рис. 2]]\n[[рис. 1]]'),one.id);
 assert.deepEqual((await previewImport(db,'owner',text,true)).rows[0].publishedGallery,[...oldMedia].reverse());
 s.prepare('UPDATE articles SET body=? WHERE id=?').run(before.body,one.id);
 const payload={sourceUrl:rootSource(),version:before.version,photos:[{bytes:webp(3),caption:'Новая'}]};
 function rootSource(){return G+'1001';}
 await assert.rejects(replaceImportedGallery(db,'adm',one.id,payload),{status:403});
 await assert.rejects(replaceImportedGallery(db,'owner',one.id,{...payload,sourceUrl:G+'1002'}),{status:409});
 await assert.rejects(replaceImportedGallery(db,'owner',one.id,{...payload,photos:[...payload.photos,{bytes:Buffer.from('not webp'),caption:''}]}),{status:400});
 assert.equal(s.prepare('SELECT count(*) n FROM media_files WHERE deleted_at IS NULL').get().n,2);
 assert.equal(s.prepare('SELECT version FROM articles WHERE id=?').get(one.id).version,before.version);
 const result=await replaceImportedGallery(db,'owner',one.id,payload);
 assert.deepEqual(result,{count:1,changed:true});
 const next=s.prepare('SELECT * FROM articles WHERE id=?').get(one.id);
 assert.equal(next.status,'published');assert.equal(next.published_at,before.published_at);assert.equal(next.title,before.title);
 assert.match(next.body,/Второй абзац\.\n\n\[\[рис\. 3\]\]$/);
 assert.deepEqual({...s.prepare('SELECT seq,caption FROM media_files WHERE deleted_at IS NULL').get()},{seq:3,caption:'Новая'});
 assert.equal(s.prepare('SELECT count(*) n FROM media_files WHERE deleted_at IS NOT NULL').get().n,2);
 await assert.rejects(replaceImportedGallery(db,'owner',one.id,payload),{status:409});
 assert.deepEqual(await replaceImportedGallery(db,'owner',one.id,{...payload,version:next.version}),{count:1,changed:false});
 s.prepare("INSERT INTO removal_requests(id,source_url,reason,status) VALUES('rr-last',?, 'просьба','pending')").run(rootSource());
 await assert.rejects(replaceImportedGallery(db,'owner',one.id,{...payload,version:next.version}),{status:409});
});

test('import strips metadata-only tag lists, not real headings, links or tags within prose',async t=>{
 const {db,s}=fresh(t);
 const article='# Заголовок\n\nАвтор сравнивает #гипотеза с опытом.\nТеги: здесь это часть текста.\nhttps://example.org/paper#results';
 const payload=rec(94,{body:article+'\n\nХэштеги: #изнакурнож_история, #палеография.\nТеги:\n- #архив · #заметка\n\u200b#Изнакурнож\u2060'});
 const preview=await previewImport(db,'owner',payload);
 assert.equal(preview.rows[0].body,article);
 assert.match(preview.rows[0].warnings.join(' '),/#изнакурнож_история/);
 const {created}=await commitImport(db,'owner',{text:payload,rightsStatus:'permission',expectedCreate:1});
 assert.equal(s.prepare('SELECT body FROM articles WHERE id=?').get(created[0].id).body,article);
});

test('links listed as attachment notes do not ask for a ZIP',async t=>{
 const {db}=fresh(t);
 const links=rec(95,{body:'Материал для чтения: https://example.org/paper',media:'ссылка на приложенный материал'});
 const zip=rec(96,{media:'3 фото'});
 const video=rec(97,{media:'видео'});
 const {rows}=await previewImport(db,'owner',[links,zip,video].join('\n'));
 assert.match(rows[0].body,/https:\/\/example.org\/paper/);
 assert.match(rows[0].warnings.join(' '),/указана ссылка/);
 assert.doesNotMatch(rows[0].warnings.join(' '),/приложи.*ZIP/i);
 assert.match(rows[1].warnings.join(' '),/приложи.*ZIP/i);
 assert.doesNotMatch(rows[2].warnings.join(' '),/приложи.*ZIP/i);
});

test('facebook mention codes become plain names on import, and a repeated import repairs a published post',async t=>{
 const {s,db}=fresh(t);
 const coded='По просьбе @[1000001:2048:Анна Петрова] и @[1000002:2048:John O\'Neil], спасибо.\n\nПочта a@[b], метка [[рис. 1]] и @[текст] остаются.';
 const clean='По просьбе Анна Петрова и John O\'Neil, спасибо.\n\nПочта a@[b], метка [[рис. 1]] и @[текст] остаются.';
 const text=rec(1,{title:'Ответ @[1000001:2048:Анна Петрова]',body:coded,images:[{file:'1001_1.jpg',caption:'Фото: @[1000002:2048:John O\'Neil]'}]});
 const row=(await previewImport(db,'owner',text)).rows[0];
 assert.equal(row.body,clean);
 assert.equal(row.title,'Ответ Анна Петрова');
 assert.equal(row.images[0].caption,'Фото: John O\'Neil');
 assert.ok(row.warnings.some(w=>/упоминани/.test(w)),row.warnings.join('|'));

 await commitImport(db,'owner',{text:rec(2),rightsStatus:'permission',expectedCreate:1});
 s.exec("UPDATE articles SET status='published',rights_verified_by='owner',rights_verified_at='2026-01-01',published_at='2026-01-01'");
 s.prepare('UPDATE articles SET body=?').run(coded);
 const again=await previewImport(db,'owner',rec(2,{body:coded}));
 assert.equal(again.rows[0].action,'update');
 await commitImport(db,'owner',{text:rec(2,{body:coded}),rightsStatus:'permission',expectedCreate:0,expectedUpdate:1});
 assert.equal(s.prepare('SELECT body FROM articles').get().body,clean);
});

test('a post deleted for good is skipped with date and reason, comes back only when asked, and is forgotten once back',async t=>{
 const {s,db}=fresh(t);
 const text=[rec(1),rec(2)].join('\n');
 const {created}=await commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:2});
 for(const a of created)await permanentlyDeleteArticle(db,'owner',a.id,1,'УДАЛИТЬ','Не научная статья');
 const other=[rec(1,{source_url:'https://m.facebook.com/groups/iznakurnozh/permalink/1001/?ref=x',body:'Другой текст'}),rec(2),rec(3)].join('\n');
 const p=await previewImport(db,'owner',other);
 assert.deepEqual(p.counts,{create:1,update:0,skip:2,error:0});
 assert.equal(p.rows[0].purged,'kept');
 assert.match(p.rows[0].duplicate.reason,/удалён навсегда \d+ \S+ \d{4}.*Не научная статья/);
 assert.ok(!JSON.stringify(s.prepare('SELECT * FROM purged_sources').all()).includes('1001'),'no readable link is stored');
 await assert.rejects(commitImport(db,'owner',{text:other,rightsStatus:'permission',expectedCreate:3}),{status:409});
 const restore=[G+'1002/'];
 const back=await previewImport(db,'owner',other,false,restore);
 assert.deepEqual([back.counts.create,back.rows[1].purged,back.rows[0].purged],[2,'restored','kept']);
 await commitImport(db,'owner',{text:other,rightsStatus:'permission',expectedCreate:2,restore});
 const after=await previewImport(db,'owner',other);
 assert.deepEqual(after.rows.map(r=>[r.action,r.purged]),[['skip','kept'],['skip',null],['skip',null]]);
});

test('a removal request outranks asking a deleted post back; before migration 0019 deletion and import work as before',async t=>{
 const {s,db}=fresh(t);
 let {created}=await commitImport(db,'owner',{text:rec(1),rightsStatus:'permission',expectedCreate:1});
 await permanentlyDeleteArticle(db,'owner',created[0].id,1,'УДАЛИТЬ','Просьба автора');
 s.exec(`INSERT INTO removal_requests(id,source_url,reason,status) VALUES('rr','${G}1001','просьба автора','fulfilled')`);
 assert.equal((await previewImport(db,'owner',rec(1),false,[G+'1001'])).rows[0].duplicate.status,'removal');
 s.exec('DROP TABLE purged_sources');
 ({created}=await commitImport(db,'owner',{text:rec(2),rightsStatus:'permission',expectedCreate:1}));
 await permanentlyDeleteArticle(db,'owner',created[0].id,1,'УДАЛИТЬ','Ошибка загрузки');
 assert.equal((await previewImport(db,'owner',rec(2))).counts.create,1);
});

test('migration 0019 knows the four posts deleted on 22.12.2026',async t=>{
 const {db}=fresh(t);
 const posts=['1322384041152448','1322497817807737','1445642128826638','1809725685751612'];
 const p=await previewImport(db,'owner',posts.map((n,i)=>rec(i+1,{source_url:'https://facebook.com/groups/iznakurnozh/permalink/'+n+'/'})).join('\n'));
 assert.deepEqual(p.rows.map(r=>r.purged),['kept','kept','kept','kept']);
});
