import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import {
  getOwnProfile,saveProfile,getPublicDossier,publicDossierForUser,
  authorForPublishedArticle,revealPublicEmail,moderateProfile,
  ProfileConflict,ProfileDenied,listPublicAuthorCards,archiveAuthorSlug,getArchiveOnlyDossier,
} from '../../src/server/profile-service.ts';
import { defaultProfileSlug,validateProfile,ProfileValidationError } from '../../src/server/profile-validation.ts';
import {getPublishedArticle,searchPublishedArticles} from '../../src/server/public-articles.ts';

async function setup(t) {
  const dir=mkdtempSync(join(tmpdir(),'izna-profile-'));
  const db=createClient({url:'file:'+join(dir,'db.sqlite')});
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
  for (const migration of ['0002_article_appeals','0003_removal_appeals','0004_author_profiles','0006_rubrics','0007_media','0009_media_seq','0010_article_edits','0020_article_subtitle']) {
    await db.executeMultiple(readFileSync('db/migrations/'+migration+'.sql','utf8'));
  }
  for (const [id,login,role] of [['owner','немо','superuser'],['member','автор','user'],['editor','редактор','moderator'],['other','другой','user']]) {
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,?,?)',
      args:[id,login,id+'@example.org','testhash',role]});
  }
  await db.execute({sql:'INSERT INTO authors(id,display_name,linked_user_id) VALUES(?,?,?)',args:['author-1','немо','owner']});
  await db.execute({sql:'INSERT INTO authors(id,display_name,linked_user_id) VALUES(?,?,?)',args:['author-2','Неизвестный',null]});
  const published='00000000-0000-4000-8000-000000000001';
  await db.execute({sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,?,?,?,?,?,'own','published','2026-01-01','owner','2026-01-02')",
    args:[published,'owner','author-1','Первое дело','немо','Текст статьи']});
  await db.execute({sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,?,?,?,?,?,'permission','published','2026-01-01','owner','2026-01-03')",
    args:['00000000-0000-4000-8000-000000000002','owner','author-2','Другое дело','Неизвестный','Чужой архивный текст']});
  return db;
}
const form=(slug='nemo',version=0)=>({
  displayName:'',slug,position:'',occupation:'',location:'',bio:'',
  links:[],avatar:{initials:'',color:'violet',emblem:'none'},showEmail:false,version,
});

test('normalizes Cyrillic slugs and enforces safe optional fields',()=>{
  assert.equal(defaultProfileSlug('Немо'),'nemo');
  assert.equal(defaultProfileSlug('Автор_42'),'avtor-42');
  assert.equal(validateProfile(form()).displayName,'');
  assert.throws(()=>validateProfile({...form(),slug:'../../admin'}),ProfileValidationError);
  assert.throws(()=>validateProfile({...form(),bio:'hello\u202Eevil'}),ProfileValidationError);
  assert.throws(()=>validateProfile({...form(),links:[{label:'Bad',url:'javascript:alert(1)'}]}),ProfileValidationError);
  assert.throws(()=>validateProfile({...form(),links:[{label:'Bad',url:'http://example.org'}]}),ProfileValidationError);
  assert.throws(()=>validateProfile({...form(),links:[{label:'a',url:'https://example.org'}].concat(Array(3).fill({label:'a',url:'https://example.org'}))}),ProfileValidationError);
  assert.equal(validateProfile({...form(),bio:'a\n\n\n\nb'}).bio,'a\n\nb');
  assert.equal(validateProfile({...form(),avatar:{initials:'НМ',color:'black',emblem:'owl'}}).avatar.initials,'НМ');
});
test('profile is lazy, login is display fallback, slug collision and redirects persist',async t=>{
  const db=await setup(t);
  const fresh=await getOwnProfile(db,'owner');
  assert.equal(fresh.slug,'nemo');
  assert.equal(fresh.version,0);
  assert.equal(fresh.displayName,'');
  const a=await saveProfile(db,'owner',{...form(),bio:'Личное дело\n\nОписание'},new Date('2026-01-01'));
  assert.equal(a.version,1);
  assert.equal(a.bio,'Личное дело\n\nОписание');
  assert.equal((await getPublicDossier(db,'nemo')).profile.name,'немо');
  assert.equal((await getPublicDossier(db,'nemo')).profile.count,1);
  await assert.rejects(()=>saveProfile(db,'member',form('nemo')),ProfileConflict);
  const other=await getOwnProfile(db,'member');
  assert.equal(other.slug,'avtor');
  await assert.rejects(()=>saveProfile(db,'owner',form('other',0)),ProfileConflict);
  const updated=await saveProfile(db,'owner',{...form('nemo-new',1),displayName:'Немо'},new Date('2026-02-01'));
  assert.equal(updated.version,2);
  const redirect=await getPublicDossier(db,'nemo');
  assert.equal(redirect.redirect,'nemo-new');
  assert.equal((await getPublicDossier(db,'nemo-new')).profile.name,'Немо');
  await assert.rejects(()=>saveProfile(db,'owner',form('nemo-last',2),new Date('2026-02-02')),ProfileConflict);
  await assert.rejects(()=>saveProfile(db,'other',form('nemo',0)),ProfileConflict);
  const audit=await db.execute("SELECT event_type FROM audit_events WHERE event_type LIKE 'profile.%' ORDER BY created_at");
  assert.deepEqual(audit.rows.map(r=>r.event_type).sort(),['profile.slug_changed','profile.updated','profile.updated']);
});
test('public dossier is independent of publication; attribution, moderation and email rules remain',async t=>{
  const db=await setup(t);
  await saveProfile(db,'owner',{...form(),displayName:'',position:'Лаборант',bio:'Всем привет',
    links:[{label:'Мой сайт',url:'https://example.org'}]},new Date('2026-01-01'));
  let p=await publicDossierForUser(db,'owner');
  assert.equal(p.name,'немо');
  assert.equal(p.position,'Лаборант');
  assert.equal(p.articles.length,1);
  assert.equal(await revealPublicEmail(db,'nemo'),null);
  assert.equal((await getPublicDossier(db,'avtor')).profile.articles.length,0);
  assert.equal((await authorForPublishedArticle(db,'00000000-0000-4000-8000-000000000001')).slug,'nemo');
  assert.equal(await authorForPublishedArticle(db,'00000000-0000-4000-8000-000000000002'),null);
  const cards=await listPublicAuthorCards(db);
  assert.equal(cards.find(x=>x.name==='Неизвестный').slug,archiveAuthorSlug('Неизвестный','author-2'));
  assert.equal(cards.find(x=>x.name==='немо').slug,'nemo');
  await saveProfile(db,'owner',{...form('nemo',1),showEmail:true},new Date('2026-01-02'));
  assert.equal(await revealPublicEmail(db,'nemo'),'owner@example.org');
  // A link is explicit: archive-only authors must not get someone else's profile.
  await db.execute({sql:"UPDATE authors SET linked_user_id='member' WHERE id='author-2'"});
  await saveProfile(db,'member',{...form('avtor'),bio:'Не показывать при скрытии',showEmail:true});
  assert.equal((await publicDossierForUser(db,'member')).count,1);
  await assert.rejects(()=>moderateProfile(db,'editor','owner','hide','Нарушение'),ProfileDenied);
  await moderateProfile(db,'editor','member','hide','Нарушение правил');
  p=await publicDossierForUser(db,'member');
  assert.equal(p.hidden,true);
  assert.equal(p.bio,'');
  assert.equal(p.count,0);
  assert.equal(await revealPublicEmail(db,'avtor'),null);
  assert.equal(await authorForPublishedArticle(db,'00000000-0000-4000-8000-000000000002'),null);
  assert.match((await getOwnProfile(db,'member')).hiddenReason,/Нарушение/);
  await moderateProfile(db,'editor','member','restore','Проверено');
  assert.equal((await publicDossierForUser(db,'member')).hidden,false);
  assert.equal((await db.execute("SELECT COUNT(*) AS n FROM audit_events WHERE event_type IN ('profile.hidden','profile.restored')")).rows[0].n,2);
});
test('profile moderation rejects ordinary users, self-hide and invalid reason',async t=>{
  const db=await setup(t);
  await saveProfile(db,'owner',form());
  await assert.rejects(()=>moderateProfile(db,'member','owner','hide','Нарушение'),ProfileDenied);
  await assert.rejects(()=>moderateProfile(db,'owner','owner','hide','Нарушение'),ProfileDenied);
  await assert.rejects(()=>moderateProfile(db,'editor','owner','hide','x'),ProfileValidationError);
  await saveProfile(db,'member',form('avtor'));
  await assert.rejects(()=>moderateProfile(db,'editor','owner','hide','Проверка профиля'),ProfileDenied);
  await moderateProfile(db,'owner','member','hide','Проверка профиля');
});

test('an unlinked archive author retains a non-account public dossier',async t=>{
  const db=await setup(t);
  const slug=archiveAuthorSlug('Неизвестный','author-2');
  const dossier=await getArchiveOnlyDossier(db,slug);
  assert.equal(dossier.name,'Неизвестный');
  assert.equal(dossier.articles.length,1);
  assert.equal((await listPublicAuthorCards(db)).find(c=>c.name==='Неизвестный').slug,slug);
  assert.equal(await getArchiveOnlyDossier(db,'archive-not-real'),null);
  await db.execute({sql:"UPDATE authors SET linked_user_id='member' WHERE id='author-2'"});
  assert.equal(await getArchiveOnlyDossier(db,slug),null);
});

test('dossiers stay complete past two hundred archive authors and a hundred articles',async t=>{
  const db=await setup(t);
  const add=(id,author)=>({
    sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'owner',?,?,'Подпись','Текст','permission','published','2026-01-01','owner','2026-01-03')",
    args:[id,author,'Статья '+id],
  });
  await db.batch([
    ...Array.from({length:250},(_,i)=>({sql:'INSERT INTO authors(id,display_name) VALUES(?,?)',args:['bulk-'+String(i).padStart(4,'0'),'Автор '+i]})),
    ...Array.from({length:250},(_,i)=>add('single-'+i,'bulk-'+String(i).padStart(4,'0'))),
    ...Array.from({length:120},(_,i)=>add('many-'+i,'bulk-0249')),
    ...Array.from({length:120},(_,i)=>add('own-'+i,'author-1')),
  ],'write');
  const cards=(await listPublicAuthorCards(db)).filter(c=>c.name.startsWith('Автор '));
  assert.equal(cards.length,250);
  for(const card of cards){
    const dossier=await getArchiveOnlyDossier(db,card.slug);
    assert.ok(dossier,'the register links to a missing page: '+card.slug);
    assert.equal(dossier.articles.length,card.count);
  }
  assert.equal((await publicDossierForUser(db,'owner')).count,121);
});

test('public projections never include private email; own profile starts with email hidden',async t=>{
 const db=await setup(t);
 const own=await getOwnProfile(db,'owner');
 assert.equal(own.showEmail,false);
 await saveProfile(db,'owner',form('nemo'));
 const publicProfile=(await getPublicDossier(db,'nemo')).profile;
 assert.equal(publicProfile.showEmail,false);
 assert.equal(JSON.stringify(publicProfile).includes('@example.org'),false);
 assert.equal(await revealPublicEmail(db,'nemo'),null);
});

test('linked display name is shown in article signatures and catalogue search; unlinked names stay archival',async t=>{
 const db=await setup(t);
 await saveProfile(db,'owner',{...form(),displayName:'Немо Архивариус'});
 const linked=await getPublishedArticle(db,'00000000-0000-4000-8000-000000000001');
 const unlinked=await getPublishedArticle(db,'00000000-0000-4000-8000-000000000002');
 assert.equal(linked.author,'Немо Архивариус');
 assert.equal(unlinked.author,'Неизвестный');
 assert.equal((await searchPublishedArticles(db,{query:'Немо Архивариус'})).length,1);
 // Only a confirmed linked author can change a public signature.
 await db.execute({sql:"UPDATE authors SET linked_user_id='member' WHERE id='author-2'"});
 await saveProfile(db,'member',{...form('avtor'),displayName:'Тайная подпись'});
 assert.equal((await getPublishedArticle(db,'00000000-0000-4000-8000-000000000002')).author,'Тайная подпись');
 await moderateProfile(db,'editor','member','hide','Проверка подписи');
 assert.equal((await getPublishedArticle(db,'00000000-0000-4000-8000-000000000002')).author,'Неизвестный');
 assert.equal((await searchPublishedArticles(db,{query:'Тайная подпись'})).length,0);

});

test('only the four fixed inks are accepted and persist across all public projections',async t=>{
  const db=await setup(t);
  assert.equal((await getOwnProfile(db,'owner')).avatar.color,'violet');
  let version=0;
  for(const color of ['violet','blue','red','black']){
    const input={...form('nemo',version),avatar:{initials:'НМ',color,emblem:'owl'}};
    assert.equal(validateProfile(input).avatar.color,color);
    const saved=await saveProfile(db,'owner',input);
    version=saved.version;
    assert.equal((await getOwnProfile(db,'owner')).avatar.color,color);
    assert.equal((await getPublicDossier(db,'nemo')).profile.avatar.color,color);
    assert.equal((await authorForPublishedArticle(db,'00000000-0000-4000-8000-000000000001')).avatar.color,color);
    const card=(await listPublicAuthorCards(db)).find(x=>x.slug==='nemo');
    assert.equal(card.color,color);
    assert.equal(card.emblem,'owl');
  }
  for(const color of ['stamp','accent','signal','ink','green','garbage',null,42,undefined]){
    assert.throws(()=>validateProfile({...form(),avatar:{initials:'НМ',color,emblem:'none'}}),
      {name:'ProfileValidationError',message:'Недопустимый цвет или знак штампа.'});
  }
});

test('stored legacy, unknown and missing inks decode as violet without losing valid stamp details',async t=>{
  const db=await setup(t);
  await saveProfile(db,'owner',form());
  for(const color of ['stamp','accent','signal','ink','garbage',null,42,undefined]){
    await db.execute({sql:'UPDATE profiles SET avatar_json=? WHERE user_id=?',
      args:[JSON.stringify({initials:'НМ',color,emblem:'owl'}),'owner']});
    const expected={initials:'НМ',color:'violet',emblem:'owl'};
    assert.deepEqual((await getOwnProfile(db,'owner')).avatar,expected);
    assert.deepEqual((await getPublicDossier(db,'nemo')).profile.avatar,expected);
    assert.equal((await listPublicAuthorCards(db)).find(x=>x.slug==='nemo').color,'violet');
  }
});

test('0005 maps all old inks on a fresh local SQLite copy and is idempotent',async t=>{
  const db=await setup(t);
  const old=['stamp','accent','signal','ink','garbage',undefined];
  for(const [i,color] of old.entries()){
    const id='stamp-migration-'+i;
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash) VALUES(?,?,?,?)',args:[id,id,id+'@example.org','testhash']});
    await db.execute({sql:'INSERT INTO profiles(user_id,slug,avatar_json) VALUES(?,?,?)',
      args:[id,id,JSON.stringify({initials:'АБ',color,emblem:'key'})]});
  }
  const sql=readFileSync('db/migrations/0005_stamp_inks.sql','utf8');
  const snapshot=async()=> (await db.execute("SELECT user_id,avatar_json FROM profiles ORDER BY user_id")).rows.map(r=>[r.user_id,r.avatar_json]);
  await db.executeMultiple(sql);
  const once=await snapshot();
  assert.deepEqual(once.map(([,json])=>JSON.parse(json).color),['violet','red','blue','black','garbage',undefined]);
  for(const [,json] of once){assert.equal(JSON.parse(json).initials,'АБ');assert.equal(JSON.parse(json).emblem,'key');}
  for(const [i,color] of ['violet','red','blue','black','violet','violet'].entries()){
    assert.equal((await getOwnProfile(db,'stamp-migration-'+i)).avatar.color,color);
  }
  await db.executeMultiple(sql);
  assert.deepEqual(await snapshot(),once);
  assert.equal((await db.execute("SELECT COUNT(*) AS n FROM schema_migrations WHERE version='0005_stamp_inks'")).rows[0].n,1);
  console.log('0005: stamp→violet, accent→red, signal→blue, ink→black; unknown/missing → violet on read; second run unchanged');
});

test('public register includes active members, separates author and staff, and hides moderated or blocked accounts',async t=>{
  const db=await setup(t);
  const {listPublicRegisterCards}=await import('../../src/server/profile-service.ts');
  const moved=()=>listPublicRegisterCards(db);
  const card=(rows,name)=>rows.find(x=>x.name===name);
  const first=await moved();
  assert.equal(card(first,'автор')?.category,'member');
  assert.equal(card(first,'редактор')?.category,'staff');
  assert.equal(card(first,'немо')?.category,'staff');
  assert.equal(card(first,'Неизвестный')?.category,'author');
  assert.equal((await getPublicDossier(db,card(first,'автор').slug))?.profile.count,0);
  assert.equal(await revealPublicEmail(db,card(first,'автор').slug),null);
  await db.execute("UPDATE authors SET linked_user_id='member' WHERE id='author-2'");
  assert.equal(card(await moved(),'автор')?.category,'author');
  await db.execute("UPDATE articles SET status='hidden' WHERE author_id='author-2'");
  assert.equal(card(await moved(),'автор')?.category,'member');
  await saveProfile(db,'member',form('avtor'));
  await moderateProfile(db,'editor','member','hide','Правило проверки');
  assert.equal(card(await moved(),'автор'),undefined);
  await db.execute("UPDATE users SET status='suspended' WHERE id='other'");
  assert.equal(card(await moved(),'другой'),undefined);
  assert.equal(await getPublicDossier(db,'drugoy'),null);
});
