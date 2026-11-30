// Run against a disposable local database. Never reads Turso URLs or tokens.
import {mkdtempSync,readFileSync,rmSync,mkdirSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {createClient} from '@libsql/client';
import {issueSessionToken} from '../../src/server/auth.ts';

const dir=mkdtempSync(join(tmpdir(),'izna-stamp-e2e-'));
const url='file:'+join(dir,'test.sqlite');
const db=createClient({url});
const baseline=process.env.STAMP_BASELINE==='1';
try{
  const migrations=['0001_initial','0002_article_appeals','0003_removal_appeals','0004_author_profiles'];
  for(const migration of ['0005_stamp_inks','0006_rubrics','0007_media','0008_site_pages','0009_media_seq'])if(existsSync('db/migrations/'+migration+'.sql'))migrations.push(migration);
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
  const staff=issueSessionToken();
  if(!baseline){
    await db.execute("INSERT INTO users(id,login,email,password_hash,role) VALUES('media-staff','media-staff','media-staff@example.invalid','testhash','admin')");
    await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('media-staff-session','media-staff',?,?)",args:[staff.tokenHash,new Date(Date.now()+86400000).toISOString()]});
  }
  const moderator=issueSessionToken();
  if(!baseline){
    await db.execute("INSERT INTO users(id,login,email,password_hash,role) VALUES('page-moderator','page-moderator','page-mod@example.invalid','testhash','moderator')");
    await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('page-mod-session','page-moderator',?,?)",args:[moderator.tokenHash,new Date(Date.now()+86400000).toISOString()]});
  }
  db.close();
  const screenshots=resolve(process.env.STAMP_SCREENSHOT_DIR??'stamp-evidence/after');
  mkdirSync(screenshots,{recursive:true});
  const env={...process.env,STAMP_TEST_DB:url,STAMP_TEST_KEY:key,STAMP_TEST_CERT:cert,STAMP_TEST_SESSION:token,MEDIA_TEST_STAFF_SESSION:staff.token,PAGE_TEST_MOD_SESSION:moderator.token,ABUSE_HASH_KEY:'local-fixture-only-32-byte-key-not-real',STAMP_SCREENSHOT_DIR:screenshots,AUTH_ENABLED:'true',PUBLIC_ARCHIVE_ENABLED:'true',TAKEDOWN_ENABLED:'true',SITE_URL:'https://localhost:4322'};
  delete env.TURSO_DATABASE_URL;
  delete env.TURSO_AUTH_TOKEN;
  const run=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test','--config','tests/fixtures/stamp-playwright.config.ts'],{env,stdio:'inherit'});
  process.exitCode=run.status??1;
}finally{rmSync(dir,{recursive:true,force:true});}

