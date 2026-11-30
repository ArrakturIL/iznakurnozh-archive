import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createDraft,updateDraft,submitArticle} from '../../src/server/article-service.ts';
import {uploadMedia,updateMedia,deleteMedia,listArticleMedia,serveMedia,mediaUsage} from '../../src/server/media-service.ts';
import {inspectWebP} from '../../src/server/webp.ts';
import {mediaToken,MEDIA_MAX_BYTES,articleBodyParts,figureAlt} from '../../src/lib/media.ts';
import {consumeRateLimit} from '../../src/server/rate-limit.ts';
import {permanentlyDeleteArticle} from '../../src/server/permanent-delete.ts';

function fixture(t,seeded=false){
  const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
  const queries=[];
  const db={
    async execute(statement){
      const {sql,args=[]}=typeof statement==='string'?{sql:statement}:statement;
      queries.push(sql);
      const q=sqlite.prepare(sql);
      return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};
    },
    async transaction(){sqlite.exec('BEGIN IMMEDIATE');return {execute:db.execute,commit:async()=>sqlite.exec('COMMIT'),rollback:async()=>sqlite.exec('ROLLBACK')};}
  };
  for(const name of readdirSync('db/migrations').filter(n=>n<'0007').sort())sqlite.exec(readFileSync('db/migrations/'+name,'utf8'));
  sqlite.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('writer','writer','w@example.org','test','user'),('other','other','o@example.org','test','user'),('staff','staff','s@example.org','test','superuser')");
  if(seeded){
    sqlite.exec("INSERT INTO profiles(user_id,slug) VALUES('writer','writer')");
    for(let i=0;i<3;i++)sqlite.prepare("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'writer','Old','Author','Text','own','published','2026','staff','2026')").run('legacy-'+i);
  }
  const migration=readFileSync('db/migrations/0007_media.sql','utf8');
  sqlite.exec(migration);sqlite.exec(migration);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM articles').get().n,seeded?3:0);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM profiles').get().n,seeded?1:0);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM schema_migrations WHERE version='0007_media'").get().n,1);
  return {db,sqlite,queries};
}
const fields={title:'Test article',body:'Text',author:'Writer',rubricSlug:'history',rightsStatus:'own'};
// Header fixtures; the browser test uses fully encoded images.
function webp(width=32,height=24,variant=0){
  const b=Buffer.alloc(28);b.write('RIFF',0);b.writeUInt32LE(20,4);b.write('WEBPVP8L',8);b.writeUInt32LE(8,16);b[20]=0x2f;
  b.writeUInt32LE((width-1)|((height-1)<<14),21);b.writeUInt16LE(variant,25);return b;
}
for(const seeded of [false,true])test('media migration, ownership, references, visibility, purge; seeded='+seeded,async t=>{
  const {db,sqlite,queries}=fixture(t,seeded);
  const a=await createDraft(db,'writer',fields);
  const data=webp();
  await assert.rejects(uploadMedia(db,'other',a.id,data),{status:404});
  await assert.rejects(uploadMedia(db,'writer',a.id,Buffer.from('jpeg')),{status:400});
  await assert.rejects(uploadMedia(db,'writer',a.id,Buffer.alloc(MEDIA_MAX_BYTES+1)),{status:413});
  await assert.rejects(uploadMedia(db,'writer',a.id,webp(2001,10)),{status:400});
  const {item}=await uploadMedia(db,'writer',a.id,data);
  assert.equal((await uploadMedia(db,'writer',a.id,data)).item.id,item.id);
  assert.equal(await mediaUsage(db),data.length);
  const from=queries.length;const items=await listArticleMedia(db,a.id);
  assert.equal(items[0].id,item.id);assert.equal('data' in items[0],false);
  assert.ok(queries.slice(from).every(q=>!(/\bdata\b/i.test(q))));
  assert.equal((await serveMedia(db,item.sha256,null,true)).status,404);
  for(const user of ['writer','staff']){
    const response=await serveMedia(db,item.sha256,user,true);
    assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),data);
  }
  assert.equal((await serveMedia(db,item.sha256,'other',true)).status,404);
  let current=await updateDraft(db,'writer',a.id,1,{...fields,body:'Text\n'+mediaToken('missing')});
  await assert.rejects(submitArticle(db,'writer',a.id,current.version),/недоступную иллюстрацию/);
  current=await updateDraft(db,'writer',a.id,current.version,{...fields,body:'Text\n'+mediaToken(item.id)});
  await updateMedia(db,'writer',a.id,item.id,'','Caption');
  const unused=(await uploadMedia(db,'writer',a.id,webp(32,24,1))).item;
  for(let i=2;i<20;i++)await uploadMedia(db,'writer',a.id,webp(32,24,i));
  await assert.rejects(uploadMedia(db,'writer',a.id,webp(32,24,21)),{status:409});
  assert.equal((await uploadMedia(db,'writer',a.id,data)).duplicate,true);
  await deleteMedia(db,'writer',a.id,unused.id);
  assert.equal((await listArticleMedia(db,a.id)).length,19);
  assert.equal((await uploadMedia(db,'writer',a.id,webp(32,24,1))).item.id,unused.id);
  current=await submitArticle(db,'writer',a.id,current.version);
  await assert.rejects(uploadMedia(db,'writer',a.id,webp(32,24,22)),{status:409});
  await assert.rejects(deleteMedia(db,'writer',a.id,item.id),{status:409});
  sqlite.prepare("UPDATE articles SET status='published',rights_verified_by='staff',rights_verified_at='2026',published_at='2026' WHERE id=?").run(a.id);
  const response=await serveMedia(db,item.sha256,null,true);
  assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/webp');
  assert.equal(response.headers.get('cache-control'),'public, max-age=3600');
  assert.match(response.headers.get('vercel-cdn-cache-control'),/s-maxage=86400/);
  assert.equal(response.headers.get('vercel-cache-tag'),'article-'+a.id);
  assert.equal(response.headers.get('etag'),'"'+item.sha256+'"');
  assert.equal((await serveMedia(db,unused.sha256,null,true)).status,404);
  sqlite.prepare("UPDATE articles SET status='removed' WHERE id=?").run(a.id);
  assert.equal((await serveMedia(db,item.sha256,null,true)).status,404);
  await permanentlyDeleteArticle(db,'staff',a.id,current.version,'УДАЛИТЬ','Test authorized purge');
  assert.equal(sqlite.prepare('SELECT count(*) n FROM media_files').get().n,0);
  assert.equal((await serveMedia(db,item.sha256,'staff',true)).status,404);
});
test('media parser and fixed-window rate',async t=>{
  const {db}=fixture(t);
  assert.deepEqual(inspectWebP(webp(2000,10)),{width:2000,height:10});
  const parts=articleBodyParts('literal <script>\n[[рис:missing]]\ninline [[рис:x]]',[]);
  assert.equal(parts[1].kind,'missing');assert.equal(parts[0].text,'literal <script>');
  for(let i=0;i<30;i++)assert.equal((await consumeRateLimit(db,'media-upload','a'.repeat(64))).allowed,true);
  const over=await consumeRateLimit(db,'media-upload','a'.repeat(64));assert.equal(over.allowed,false);assert.ok(over.retryAfter>0);
});

// Actual Chromium canvas.toDataURL('image/webp', .95), 32x32, solid RGB(0,80,180).
const chromiumWebP=Buffer.from('UklGRi4CAABXRUJQVlA4WAoAAAAgAAAAHwAAHwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggQAAAAFADAJ0BKiAAIAA+GQqEQaEFAQAEAGEsoA7AH4AfoAAREJwAAP79Ccf//7Uqsq2V/+1LP//zXO5CI3/mgwAAAAA=','base64');
test('accept browser WebP ICC profile, reject EXIF/XMP/animation and invalid ICC',()=>{
  assert.deepEqual(inspectWebP(chromiumWebP),{width:32,height:32});
  for(const flag of [0x08,0x04,0x02]){
    const bytes=Buffer.from(chromiumWebP);bytes[20]|=flag;
    assert.throws(()=>inspectWebP(bytes),{status:400});
  }
  const broken=Buffer.from(chromiumWebP);broken.write('BAD!',74);assert.throws(()=>inspectWebP(broken),{status:400});
});

test('alt text is optional: caption or numbered description stands in',()=>{
  assert.equal(figureAlt({alt:' Своё ',caption:'Подпись'},1,'Статья'),'Своё');
  assert.equal(figureAlt({alt:'',caption:' Подпись '},2,'Статья'),'Подпись');
  assert.equal(figureAlt({alt:'',caption:''},3,' Про звёзды '),'Иллюстрация 3 к статье «Про звёзды»');
  assert.equal(figureAlt({alt:'',caption:''},4),'Иллюстрация 4');
});
