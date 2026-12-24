import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createClient} from '@libsql/client';
import {partMark,seriesNeighbours} from '../../src/lib/article-series.ts';
import {groupPostId} from '../../src/lib/group-post.ts';
import {articleInlineParts} from '../../src/lib/article-links.ts';
import {excerptText} from '../../src/lib/excerpt.ts';
import {articleConnections} from '../../src/server/article-connections.ts';

const mark=title=>{const m=partMark(title);return m&&[m.label.split(' ')[0],m.number];};
const near=(title,...others)=>{
 const n=seriesNeighbours({id:'own',title},others.map((t,i)=>({id:String(i),title:t})));
 return [n.previous?.title??null,n.next?.title??null];
};
test('part numbers are read however the author wrote them',()=>{
 for(const [title,expected] of [
  ['О биткойне. Часть 6. У кого длиннее',['Часть',6]],['Ислам, часть 3: друзы',['Часть',3]],['Японизмы. Выпуск 4',['Выпуск',4]],
  ['КАРТА МЕДВЫ - 4',['Часть',4]],['Сон. Часть вторая',['Часть',2]],['Сон, 1-я часть',['Часть',1]],['Сон. Третья часть',['Часть',3]],
  ['Сон. Часть IV',['Часть',4]],['Сон (ч. 2)',['Часть',2]],['Часть 2. Сон',['Часть',2]],
 ])assert.deepEqual(mark(title),expected,title);
 for(const title of ['Летательный аппарат Chrysalis 1914 года','Covid-19','Большая часть вопросов','7 раскопок','Часть 1'])assert.equal(mark(title),null,title);
});
test('neighbours: nearest numbers, subtitles ignored, gaps allowed',()=>{
 assert.deepEqual(near('О биткойне. Часть 4: кошельки','О биткойне. Часть 5. Работа','О биткойне. Часть 3. До востребования','О биткойне. Часть 1'),['О биткойне. Часть 3. До востребования','О биткойне. Часть 5. Работа']);
 assert.deepEqual(near('ИИ. Часть 3, чат-боты','ИИ. Часть 1, историческая'),['ИИ. Часть 1, историческая',null]);
 assert.deepEqual(near('О биткойне','О биткойне. Часть 1'),[null,null]);
});
test('a reworded name still joins, an unrelated series of the author does not',()=>{
 const one='Немного о любви. Как оно было в древней Греции (5-4 век до нашей эры). Часть 1',two='Немного о любви: как оно было в древней Греции. Часть 2';
 assert.deepEqual(near(two,one),[one,null]);
 const j=['Японизмы в произведениях братьев Стругацких. Выпуск 1','Японизмы в творчестве АБС. Выпуск 2','Японизмы в произведениях АБС. Выпуск 3'];
 assert.deepEqual(near(j[1],j[0],j[2]),[j[0],j[2]],'1 and 2 are joined through 3');
 assert.deepEqual(near('История парусов. Часть 2','История парусных судов. Часть 1'),[null,null]);
 assert.deepEqual(near('Как это работает: лифты. Часть 2','Как это работает: замки. Часть 1'),[null,null]);
});
test('a beginning without a number, «продолжение» and «окончание» join only under the very same name',()=>{
 const e=['Альтернативная энергия и с чем ее едят','Альтернативная энергия и с чем ее едят. (Оптимистичное продолжение)','Куда катится мир альтернативной энергетики'];
 assert.deepEqual([near(e[0],e[1],e[2]),near(e[1],e[0],e[2]),near(e[2],e[0],e[1])],[[null,e[1]],[e[0],null],[null,null]]);
 const f=['Разнообразие слова Fuck - начало.','Разнообразие слова Fuck - окончание.','Разнообразие глагола сосать.'];
 assert.deepEqual([near(f[0],f[1],f[2]),near(f[1],f[0],f[2])],[[null,f[1]],[f[0],null]]);
 const s=['Парусная Терминология - романтика и техника','Парусная Терминология 2 - романтика и техника продолжаются','Парусное дело - немного техники и истории'];
 assert.deepEqual([near(s[0],s[1],s[2]),near(s[1],s[0],s[2]),near(s[2],s[0],s[1])],[[null,s[1]],[s[0],null],[null,null]]);
 assert.deepEqual(near('Сон','Сон. Часть 2','Сон. Часть 1'),[null,null],'a real part 1 leaves no place for a guess');
 assert.deepEqual(near('Сон. Часть 2','Сон: введение','Сон: послесловие'),[null,null],'two possible beginnings');
 assert.deepEqual(near('История парусов: продолжение','История парусных судов'),[null,null]);
 assert.deepEqual(near('Английский в понедельник: dogs','Английский в понедельник: Брекзит'),[null,null]);
});
test('a subtitle before the number does not hide the series',()=>{
 const eko=['ЭКО в Израиле, что, где и с кем. Часть 1','ЭКО в Израиле и не только. Часть 2','ЭКО в Израиле: уточнение о двух применениях. Часть 3'];
 assert.deepEqual(eko.map(title=>near(title,...eko.filter(t=>t!==title))),[[null,eko[1]],[eko[0],eko[2]],[eko[1],null]]);
 assert.deepEqual(near('Антибиотик: резистентность. Часть 4','Антибиотик. Часть 3'),['Антибиотик. Часть 3',null]);
 assert.deepEqual(near('Народные приметы осени: птицы. Часть 2','Народные приметы осени: листья (и не только). Часть 1','Народные приметы осени - грибы. Часть 3'),
  ['Народные приметы осени: листья (и не только). Часть 1','Народные приметы осени - грибы. Часть 3']);
 // Two series under one heading repeat numbers, so each keeps to its own name.
 const two=['Народные приметы осени: птицы. Часть 1','Народные приметы осени: птицы. Часть 2','Народные приметы осени: грибы. Часть 1','Народные приметы осени: грибы. Часть 2','Народные приметы осени: грибы. Часть 3'];
 assert.deepEqual(near(two[1],two[0],...two.slice(2)),[two[0],null]);
 assert.deepEqual(near('История: Рим. Часть 2','История: Греция. Часть 1'),[null,null],'one shared word is not a name');
});
test('a number claimed twice is never guessed; the exact name wins',()=>{
 assert.deepEqual(near('Сон. Часть 2','Сон. Часть 1','Сон. Часть 1: повтор'),[null,null]);
 assert.deepEqual(near('Язык и мышление. Часть 2','Язык и мышление. Часть 1','Язык и мышление детей. Часть 1'),['Язык и мышление. Часть 1',null]);
});
test('group post addresses give the post id; everything else gives nothing',()=>{
 const g='https://www.facebook.com/groups/iznakurnozh/';
 for(const u of [g+'permalink/123456/',g+'posts/123456','https://m.facebook.com/groups/iznakurnozh/permalink/123456/?mibextid=x','https://m.facebook.com/groups/118?view=permalink&id=123456'])assert.equal(groupPostId(u),'123456',u);
 for(const u of [g+'permalink/123456/?comment_id=9',g,'https://www.facebook.com/someone/posts/123456','https://facebook.com.example.org/groups/a/posts/123456','мусор'])assert.equal(groupPostId(u),null,u);
});
test('a card excerpt shows no bare addresses',()=>{
 assert.equal(excerptText('первая часть здесь https://www.facebook.com/groups/iznakurnozh/permalink/1436944239696427/\n\nВ Элладе'),'первая часть здесь В Элладе');
 assert.equal(excerptText('Уже писали (https://example.org/a_(b)?x=1). Дальше: https://example.org/b, и всё'),'Уже писали. Дальше, и всё');
 assert.equal(excerptText('Абзац.\nИсточник: https://example.org/a\nНовый абзац'),'Абзац. Новый абзац');
 assert.equal(excerptText('Привет :) https://example.org/a'),'Привет :)');
 assert.equal(excerptText('(Первая часть здесь: https://example.org/a, а вторая здесь: https://example.org/b) Текст'),'(Первая часть здесь, а вторая здесь) Текст');
});

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const post=n=>'https://www.facebook.com/groups/iznakurnozh/permalink/'+n+'/';
test('connections come from public articles only and follow the current state of the archive',async t=>{
 const db=createClient({url:'file::memory:'});t.after(()=>db.close());
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())await db.executeMultiple(readFileSync('db/migrations/'+f,'utf8'));
 await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('w','w','w@example.invalid','x')");
 await db.execute("INSERT INTO authors(id,display_name) VALUES('card','Пиява'),('claimed','Другая подпись')");
 const add=(n,title,{author='Пиява',card='card',source=null,status='published'}={})=>db.execute({sql:`INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,source_url,rights_status,status,rights_verified_at,rights_verified_by,published_at)
  VALUES(?,'w',?,?,?,'текст',?,'own',?,'2026-01-01','w','2026-01-01')`,args:[id(n),card,title,author,source,status]});
 await add(1,'Сон. Часть 1',{source:'https://www.facebook.com/groups/iznakurnozh/posts/1001',card:'claimed'});
 await add(2,'Сон. Часть 2',{source:'https://www.facebook.com/groups/iznakurnozh/posts/1002'});
 await add(3,'Сон. Часть 3',{status:'hidden',source:'https://www.facebook.com/groups/iznakurnozh/posts/1003'});
 await add(4,'Сон. Часть 4',{author:'Чужой',card:null});
 await add(5,'Длинный номер',{source:'https://www.facebook.com/groups/iznakurnozh/posts/10019'});
 const article={id:id(2),title:'Сон. Часть 2',body:`первая часть здесь ${post(1001)}\nскрытая ${post(1003)}, сам пост ${post(1002)}, чужой ${post(777)}`};
 const found=await articleConnections(db,article);
 assert.deepEqual([...found.posts],[['1001',{id:id(1),title:'Сон. Часть 1'}]],'hidden, unknown and own posts stay on Facebook');
 assert.equal(found.previous.id,id(1),'the signature joins a post claimed by a member');
 assert.equal(found.next,null,'hidden parts and other authors are not offered');
 const links=articleInlineParts(article.body,address=>found.posts.get(groupPostId(address)??'')??null).filter(p=>p.kind==='link');
 assert.deepEqual(links.map(l=>[l.href,l.label]),[['/archive/p/'+id(1),'Открыть в архиве'],...[1003,1002,777].map(n=>[post(n),'Открыть ссылку · Facebook'])]);
 await db.execute({sql:"UPDATE articles SET status='published' WHERE id=?",args:[id(3)]});
 await db.execute({sql:"UPDATE articles SET status='hidden' WHERE id=?",args:[id(1)]});
 const later=await articleConnections(db,article);
 assert.deepEqual([[...later.posts.keys()],later.previous,later.next?.id],[['1003'],null,id(3)]);
});
