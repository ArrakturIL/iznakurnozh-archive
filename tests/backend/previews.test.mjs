import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {excerptText} from '../../src/lib/excerpt.ts';
import {listPublishedArticles,withCovers} from '../../src/server/public-articles.ts';

test('card excerpt drops photo marks and Markdown, cuts on a word',()=>{
 const body='## Заголовок\n\nПервый абзац с **жирным**, *курсивом* и [ссылкой](https://example.org).\n\n[[рис. 1]]\n[[рис. 2 — подпись]]\n\n> Цитата\n\n- пункт';
 assert.equal(excerptText(body),'Заголовок Первый абзац с жирным, курсивом и ссылкой. Цитата пункт');
 assert.equal(excerptText('[[рис. 1]]\n[[рис:abc]]'),'');
 const long='слово '.repeat(80);
 const cut=excerptText(long,50);
 assert.ok(cut.endsWith('…'));assert.ok(cut.length<=51);assert.doesNotMatch(cut,/ …$/);
 assert.equal(excerptText('a*b and 2*3'),'a*b and 2*3','lone asterisks are not emphasis');
});

function fresh(t){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())s.exec(readFileSync('db/migrations/'+f,'utf8'));
 const db={async execute(stmt){const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;const q=s.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};}};
 s.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('u','nemo','o@example.org','x','superuser')");
 return {s,db};
}
const sha=c=>c.repeat(64);
test('card cover is the first photo the published text shows; unshown, deleted and pending photos never are',async t=>{
 const {s,db}=fresh(t);
 const pub=(id,body,at)=>s.exec(`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,published_at,rights_verified_at,rights_verified_by) VALUES('${id}','u','T ${id}','A','${body}','own','published','${at}','${at}','u')`);
 pub('a1','Текст.\n\n[[рис. 2]]\n[[рис. 1]]\n[[рис. 2]]','2026-01-03');
 pub('a2','Текст без фото.','2026-01-02');
 pub('a3','Только неупомянутое.','2026-01-01');
 const media=(id,article,seq,c,extra='')=>s.exec(`INSERT INTO media_files(id,sha256,article_id,uploader_id,mime,width,height,bytes,alt,data,seq${extra?','+extra.split('=')[0]:''}) VALUES('${id}','${sha(c)}','${article}','u','image/webp',${seq*100},50,1,'alt ${seq}',x'00',${seq}${extra?",'"+extra.split('=')[1]+"'":''})`);
 media('m1','a1',1,'a');media('m2','a1',2,'b');media('m3','a1',3,'c');
 media('m4','a3',1,'d');
 s.exec("UPDATE media_files SET deleted_at='2026-01-05' WHERE id='m3'");
 const list=await withCovers(db,await listPublishedArticles(db,10));
 const byId=Object.fromEntries(list.map(a=>[a.id,a]));
 assert.deepEqual(byId.a1.cover,{sha:sha('b'),width:200,height:50,alt:'alt 2'},'first mark in the text wins, not the lowest number');
 assert.equal(byId.a1.photoCount,2,'a photo shown twice counts once');
 assert.equal(byId.a2.cover,null);assert.equal(byId.a2.photoCount,0);
 assert.equal(byId.a3.cover,null,'a photo the text does not show is not a cover');
 s.exec("UPDATE articles SET body='[[рис. 1]]' WHERE id='a3'");
 s.exec("INSERT INTO article_edits(id,article_id,created_by,base_version,title,attributed_author_name,body,rights_status,status) VALUES('e1','a3','u',1,'T','A','[[рис. 1]]','own','draft')");
 s.exec("UPDATE media_files SET pending_edit_id='e1' WHERE id='m4'");
 assert.equal((await withCovers(db,await listPublishedArticles(db,10))).find(a=>a.id==='a3').cover,null,'a photo of a pending edit is not public yet');
 assert.deepEqual(await withCovers(db,[]),[]);
});
