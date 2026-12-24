// Run against a disposable local database. Never reads Turso URLs or tokens.
import {mkdtempSync,readFileSync,rmSync,mkdirSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync,execFileSync} from 'node:child_process';
import {createClient} from '@libsql/client';
import {issueSessionToken} from '../../src/server/auth.ts';

const dir=mkdtempSync(join(tmpdir(),'izna-stamp-e2e-'));
const url='file:'+join(dir,'test.sqlite');
const db=createClient({url});
const baseline=process.env.STAMP_BASELINE==='1';
try{
  const migrations=['0001_initial','0002_article_appeals','0003_removal_appeals','0004_author_profiles'];
  for(const migration of ['0005_stamp_inks','0006_rubrics','0007_media','0008_site_pages','0009_media_seq','0010_article_edits','0011_user_last_seen','0012_server_errors','0013_rubric_sociology','0014_facebook_authors','0015_contact_messages','0016_visit_counter','0017_archive_author_aliases','0018_article_notice_reads','0019_purged_sources','0020_article_subtitle'])if(existsSync('db/migrations/'+migration+'.sql'))migrations.push(migration);
  for(const migration of migrations)await db.executeMultiple(readFileSync('db/migrations/'+migration+'.sql','utf8'));
  const key=join(dir,'localhost.key'),cert=join(dir,'localhost.crt');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-keyout',key,'-out',cert],{stdio:'ignore'});
  const {token,tokenHash}=issueSessionToken();
  await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('stamp-user','stamp-test','stamp@example.invalid','testhash')");
  await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('stamp-session','stamp-user',?,?)",args:[tokenHash,new Date(Date.now()+86400000).toISOString()]});
  await db.execute("INSERT INTO authors(id,display_name,linked_user_id) VALUES('stamp-author','Штамп тест','stamp-user')");
  await db.execute({sql:"INSERT INTO profiles(user_id,slug,display_name,avatar_json) VALUES('stamp-user','stamp-test','Штамп тест',?)",args:[JSON.stringify({initials:'ШТ',color:baseline?'ink':'black',emblem:'owl'})]});
  await db.execute("INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES('00000000-0000-4000-8000-000000000001','stamp-user','stamp-author','Тестовый материал','Штамп тест','Только локальный тест','own','published','2026-01-01','stamp-user','2026-01-02')");
  if(!baseline){
    await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('stamp-other','stamp-other','other@example.invalid','testhash')");
    await db.execute("INSERT INTO authors(id,display_name,linked_user_id) VALUES('stamp-other-author','Другой автор','stamp-other')");
    await db.execute({sql:"INSERT INTO profiles(user_id,slug,display_name,avatar_json) VALUES('stamp-other','stamp-other','Другой автор',?)",args:[JSON.stringify({initials:'ДА',color:'blue',emblem:'none'})]});
    await db.execute("INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES('00000000-0000-4000-8000-000000000002','stamp-other','stamp-other-author','Второй материал','Другой автор','Только локальный тест','own','published','2026-01-01','stamp-other','2026-01-02')");
  }
  const owner=issueSessionToken();
  if(!baseline && !process.env.DESIGN_FOUNDATION_ONLY){
    await db.execute("INSERT INTO users(id,login,email,password_hash,role) VALUES('presence-owner','presence-owner','owner@example.invalid','testhash','superuser')");
    await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('presence-owner-session','presence-owner',?,?)",args:[owner.tokenHash,new Date(Date.now()+86400000).toISOString()]});
  }
  const staff=issueSessionToken();
  if(!baseline){
    await db.execute("INSERT INTO users(id,login,email,password_hash,role) VALUES('media-staff','media-staff','media-staff@example.invalid','testhash','admin')");
    await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('media-staff-session','media-staff',?,?)",args:[staff.tokenHash,new Date(Date.now()+86400000).toISOString()]});
  }
  if(!baseline && !process.env.DESIGN_FOUNDATION_ONLY){
    await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('00000000-0000-4000-8000-000000000042','profile-modal-test','profile-modal@example.invalid','testhash')");
    await db.execute("INSERT INTO profiles(user_id,slug,display_name) VALUES('00000000-0000-4000-8000-000000000042','profile-modal-test','Проверка личного дела')");
  }
  const moderator=issueSessionToken();
  if(!baseline){
    await db.execute("INSERT INTO users(id,login,email,password_hash,role) VALUES('page-moderator','page-moderator','page-mod@example.invalid','testhash','moderator')");
    await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('page-mod-session','page-moderator',?,?)",args:[moderator.tokenHash,new Date(Date.now()+86400000).toISOString()]});
  }
  if(!baseline){
    const id='00000000-0000-4000-8000-000000000011',rejected='00000000-0000-4000-8000-000000000012';
    await db.execute({sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at,source_published_at,rubric_slug) VALUES(?,'stamp-user','stamp-author','Иллюстрации для проверки','Штамп тест',?,'own','published','2026-11-30','media-staff','2026-11-30','2026-11-29','history')",args:[id,'Первый абзац.\nИсточник: https://example.org/papers/study(2024)?ref=archive&view=full#results\nТакже: https://ru.wikipedia.org/wiki/Test.\nНовая строка: <strong>текст</strong>.\n[[рис. 5]]\nТекст между рисунками.\n**Миф: **то, что *кажется* правдой, 10**38.\n[[рис. 1]]\n[[рис. 2]]\n\n[[рис. 3]]\n[[рис. 4]]']});
    await db.execute({sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status) VALUES(?,'stamp-user','stamp-author','Отклонённый материал','Штамп тест','Тестовый текст','own','rejected')",args:[rejected]});
    const data=Buffer.from('UklGRi4CAABXRUJQVlA4WAoAAAAgAAAAHwAAHwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggQAAAAFADAJ0BKiAAIAA+GQqEQaEFAQAEAGEsoA7AH4AfoAAREJwAAP79Ccf//7Uqsq2V/+1LP//zXO5CI3/mgwAAAAA=','base64');
    for(let i=1;i<=5;i++){
      const mid='10000000-0000-4000-8000-'+String(i).padStart(12,'0');
      await db.execute({sql:"INSERT INTO media_files(id,sha256,article_id,uploader_id,mime,width,height,bytes,alt,caption,data,seq) VALUES(?,?,?,'stamp-user','image/webp',32,32,?,'',?,?,?)",args:[mid,String(i).repeat(64),id,data.length,i===5?'':'Подпись '+i,data,i]});
      await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,'stamp-user','media.uploaded','article',?,?)",args:['polish-media-'+i,id,mid]});
    }
    await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES('polish-rejected','media-staff','article.rejected','article',?,'Причина отказа: требуется подтверждение прав.')",args:[rejected]});
  }
  if(!baseline){
    await db.execute("INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES('plural-profile-third','stamp-user','stamp-author','Третья публикация профиля','Штамп тест','Локальный тест','own','published','2026-01-01','media-staff','2026-01-02')");
    for(const n of [1,3,5])for(let i=0;i<n;i++)await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'stamp-user',?,?,'Только локальный тест','own','published','2026-01-01','media-staff','2026-01-02')",args:['plural-'+n+'-'+i,'Проверка склонений '+n+'-'+i,'Автор склонений '+n]});
  }
  if(!baseline && !process.env.DESIGN_FOUNDATION_ONLY){
    // Enough older posts for a second catalogue page (archive-pages.e2e.ts); dated 2025 so 2026 filters stay unchanged.
    for(let i=1;i<=30;i++)await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'stamp-user',?,'Автор листания','Пост для проверки страниц каталога','own','published','2025-01-01','media-staff',?)",args:['page-post-'+String(i).padStart(2,'0'),'Лист каталога '+i,'2025-06-'+String(i).padStart(2,'0')]});
  }
  const claimer=issueSessionToken();
  // Base-branch «before» runs reuse this file without migration 0014.
  if(!baseline && !process.env.DESIGN_FOUNDATION_ONLY && migrations.includes('0014_facebook_authors')){
    await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('claim-user','claim-user','claim@example.invalid','testhash')");
    await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('claim-session','claim-user',?,?)",args:[claimer.tokenHash,new Date(Date.now()+86400000).toISOString()]});
    await db.execute("INSERT INTO authors(id,display_name,facebook_url) VALUES('claim-card','Архивный Автор','https://www.facebook.com/archiveauthor')");
    if(migrations.includes('0017_archive_author_aliases'))await db.execute("INSERT INTO archive_author_aliases(facebook_url,author_id,previous_slug) VALUES('https://www.facebook.com/profile.php?id=999000111222333','claim-card','archive-group-posts-legacy')");
    for(const n of [1,2])await db.execute({sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at,source_published_at) VALUES(?,'presence-owner','claim-card',?,'Архивный Автор','Пост из группы для проверки привязки','permission','published','2026-01-01','media-staff','2026-01-0'||?,'2017-03-0'||?)",args:['00000000-0000-4000-8000-0000000000c'+n,'Пост из группы '+n,String(n),String(3-n)]});
  }
  db.close();
  const screenshots=resolve(process.env.STAMP_SCREENSHOT_DIR??'stamp-evidence/after');
  mkdirSync(screenshots,{recursive:true});
  const env={...process.env,STAMP_TEST_DB:url,STAMP_TEST_KEY:key,STAMP_TEST_CERT:cert,STAMP_TEST_SESSION:token,MEDIA_TEST_STAFF_SESSION:staff.token,PRESENCE_TEST_OWNER_SESSION:owner.token,PAGE_TEST_MOD_SESSION:moderator.token,CLAIM_TEST_SESSION:claimer.token,ABUSE_HASH_KEY:'local-fixture-only-32-byte-key-not-real',STAMP_SCREENSHOT_DIR:screenshots,AUTH_ENABLED:'true',PUBLIC_ARCHIVE_ENABLED:'true',TAKEDOWN_ENABLED:'true',SITE_URL:'https://localhost:4322',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_SHA:'a'.repeat(40)};
  const shareFixture=resolve('tests/fixtures/facebook-profile-share-fixture.mjs');
  if(existsSync(shareFixture))env.NODE_OPTIONS=[env.NODE_OPTIONS,'--import='+pathToFileURL(shareFixture).href].filter(Boolean).join(' ');
  delete env.TURSO_DATABASE_URL;
  delete env.TURSO_AUTH_TOKEN;
  const run=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test','--config','tests/fixtures/stamp-playwright.config.ts',...process.argv.slice(2)],{env,stdio:'inherit'});
  process.exitCode=run.status??1;
}finally{rmSync(dir,{recursive:true,force:true});}

