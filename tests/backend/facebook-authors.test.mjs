import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {previewImport,commitImport} from '../../src/server/article-import.ts';
import {submitArticle,getOwnArticle,listOwnArticles} from '../../src/server/article-service.ts';
import {reviewArticle} from '../../src/server/moderation-service.ts';
import {getPublishedArticle,countPublishedArchive} from '../../src/server/public-articles.ts';
import {publicDossierForUser,listPublicAuthorCards,getArchiveAuthorRedirect,getArchiveOnlyDossier} from '../../src/server/profile-service.ts';
import {permanentlyDeleteArticle} from '../../src/server/permanent-delete.ts';
import {canonicalFacebookProfile,listClaimedPublications,getClaimsOverview,countPendingClaims,setFacebookLink,decideClaim,ClaimError} from '../../src/server/facebook-authors.ts';

function fresh(t,{upTo}={}){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 s.exec('PRAGMA foreign_keys=ON');
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())if(!upTo||f<=upTo||f==='0020_article_subtitle.sql')s.exec(readFileSync('db/migrations/'+f,'utf8'));
 const db={async execute(stmt){const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;const q=s.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};},
  async transaction(){s.exec('BEGIN IMMEDIATE');return{execute:db.execute,commit:async()=>s.exec('COMMIT'),rollback:async()=>s.exec('ROLLBACK')};}};
 s.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('owner','nemo','o@example.org','x','superuser'),('mod','mod','m@example.org','x','admin'),('olga','olga','ol@example.org','x','user'),('copycat','copycat','c@example.org','x','user')");
 return {s,db};
}
const G='https://www.facebook.com/groups/iznakurnozh/posts/';
const rec=(n,extra={})=>JSON.stringify({n,title:'Пост '+n,author:'Ольга Палий',author_url:'https://m.facebook.com/Olga.Paliy?ref=group',body:'Абзац '+n+'.\n\nВторой абзац.',source_url:G+(1000+n)+'/',source_published_at:'2017-03-1'+n,rubric_slug:'history',...extra});
async function importAndPublish(db,lines){
 const text=lines.join('\n');
 const preview=await previewImport(db,'owner',text);
 const {created}=await commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:preview.counts.create});
 for(const {id} of created){
  const draft=await getOwnArticle(db,'owner',id);
  const sent=await submitArticle(db,'owner',id,draft.version);
  const taken=await reviewArticle(db,'mod',id,sent.version,'take','');
  await reviewArticle(db,'mod',id,taken.version,'approved','Сверено с оригиналом.',true);
 }
 return created.map(c=>c.id);
}

test('Facebook profile links collapse to one spelling; posts, groups and pages are not profiles',()=>{
 const same='https://www.facebook.com/olgapaliy';
 for(const v of ['https://www.facebook.com/olga.paliy','facebook.com/Olga.Paliy/','https://m.facebook.com/OlgaPaliy?ref=bookmarks','http://web.facebook.com/olga.paliy#about','https://fb.com/olgapaliy'])
  assert.equal(canonicalFacebookProfile(v),same,v);
 const id='https://www.facebook.com/profile.php?id=100004567890123';
 for(const v of ['https://www.facebook.com/profile.php?id=100004567890123&sk=about','https://www.facebook.com/people/Ольга-Палий/100004567890123/','https://www.facebook.com/groups/iznakurnozh/user/100004567890123/','https://www.facebook.com/100004567890123'])
  assert.equal(canonicalFacebookProfile(v),id,v);
 for(const v of ['','olga','https://example.org/olgapaliy',G+'1001','https://www.facebook.com/groups/iznakurnozh','https://www.facebook.com/share/abc123xyz','https://www.facebook.com/watch','https://www.facebook.com/profile.php','https://www.facebook.com/abc','javascript:alert(1)','https://user:pw@facebook.com/olgapaliy','https://www.facebook.com/olga paliy'])
  assert.equal(canonicalFacebookProfile(v),null,v);
});

test('import puts posts of one Facebook profile on one archive card; without a link the post has no card',async t=>{
 const {s,db}=fresh(t);
 const preview=await previewImport(db,'owner',[rec(1),rec(2,{author_url:'https://www.facebook.com/groups/iznakurnozh/posts/5'}),rec(3,{author_url:undefined})].join('\n'));
 assert.equal(preview.rows[0].authorUrl,'https://www.facebook.com/olgapaliy');
 assert.match(preview.rows[1].warnings.join(' '),/профиль автора не распознана/);
 assert.match(preview.rows[2].warnings.join(' '),/Нет ссылки на профиль автора/);
 await importAndPublish(db,[rec(1),rec(2,{author_url:undefined}),rec(4,{author_url:'facebook.com/olga.paliy'})]);
 await importAndPublish(db,[rec(5,{author:'О. Палий'})]);
 const cards=s.prepare("SELECT id,display_name,facebook_url,linked_user_id FROM authors").all();
 assert.equal(cards.length,1,'every post with that profile reuses the first card');
 assert.equal(cards[0].facebook_url,'https://www.facebook.com/olgapaliy');
 assert.equal(cards[0].linked_user_id,null);
 assert.equal(s.prepare('SELECT count(*) n FROM articles WHERE author_id=?').get(cards[0].id).n,3);
 assert.equal(s.prepare("SELECT count(*) n FROM articles WHERE author_id IS NULL").get().n,1);
});

test('member with the same profile sees the posts and answers «Моё» / «Не моё»; public signature follows only «Моё»',async t=>{
 const {s,db}=fresh(t);
 const [p1,p2,p3]=await importAndPublish(db,[rec(1),rec(2),rec(3)]);
 const draft=JSON.parse(rec(4));
 await commitImport(db,'owner',{text:JSON.stringify(draft),rightsStatus:'permission',expectedCreate:1});
 assert.equal((await getClaimsOverview(db,'olga')).facebookUrl,null);
 assert.equal(await countPendingClaims(db,'olga'),0);
 await assert.rejects(setFacebookLink(db,'olga','https://www.facebook.com/groups/iznakurnozh'),e=>e instanceof ClaimError&&e.status===400&&e.field==='facebook_url');

 let view=await setFacebookLink(db,'olga','https://www.facebook.com/Olga.Paliy/');
 assert.equal(view.facebookUrl,'https://www.facebook.com/olgapaliy');
 assert.deepEqual(view.pending.map(a=>a.id).sort(),[p1,p2,p3].sort(),'only published posts are offered; the unpublished draft is not');
 assert.equal(await countPendingClaims(db,'olga'),3);
 assert.equal((await getPublishedArticle(db,p1)).author,'Ольга Палий','before an answer the post is signed with the name from the group');
 assert.deepEqual((await publicDossierForUser(db,'olga')).articles,[],'a public dossier does not attribute any articles before «Моё»');

 view=await decideClaim(db,'olga',p1,'mine');
 assert.deepEqual(view.mine.map(a=>a.id),[p1]);
 assert.equal(view.pending.length,2);
 assert.equal((await getPublishedArticle(db,p1)).author,'olga','after «Моё» the post is signed by the member');
 const dossier=await publicDossierForUser(db,'olga');
 assert.deepEqual(dossier.articles.map(a=>a.id),[p1]);
 assert.equal((await getPublishedArticle(db,p2)).author,'Ольга Палий');

 view=await decideClaim(db,'olga',p2,'not_mine');
 assert.deepEqual(view.notMine.map(a=>a.id),[p2]);
 assert.deepEqual(view.pending.map(a=>a.id),[p3]);
 assert.equal((await getPublishedArticle(db,p2)).author,'Ольга Палий');
 const flag=s.prepare("SELECT actor_id,description FROM audit_events WHERE event_type='author_claim.rejected' AND target_id=?").get(p2);
 assert.equal(flag.actor_id,'olga');assert.match(flag.description,/Проверь/);

 view=await decideClaim(db,'olga',p2,'mine');
 assert.deepEqual(view.mine.map(a=>a.id).sort(),[p1,p2].sort(),'a «Не моё» can be changed to «Моё»');
 view=await decideClaim(db,'olga',p1,'not_mine');
 assert.deepEqual(view.mine.map(a=>a.id),[p2]);
 assert.equal((await getPublishedArticle(db,p1)).author,'Ольга Палий','withdrawing «Моё» returns the post to the archive card');
 assert.ok(s.prepare("SELECT 1 FROM audit_events WHERE event_type='author_claim.released' AND target_id=?").get(p1));

 await assert.rejects(decideClaim(db,'copycat',p3,'mine'),e=>e.status===409,'without the profile link nothing can be claimed');
 await assert.rejects(setFacebookLink(db,'copycat','facebook.com/olgapaliy'),e=>e.status===409,'one profile link per member');
 await assert.rejects(decideClaim(db,'olga',p2,'mine'),e=>e.status===409,'answered posts are not answered twice');
 await assert.rejects(decideClaim(db,'olga',p3,'maybe'),e=>e.status===400);

 const own=s.prepare("SELECT count(*) n FROM authors WHERE linked_user_id='olga'").get().n;
 assert.equal(own,1,'all confirmed posts share the member’s own card');
 const cards=await listPublicAuthorCards(db);
 assert.deepEqual(cards.map(c=>[c.name,c.count,c.linked]).sort(),[['olga',1,true],['Ольга Палий',2,false]].sort());
 assert.equal((await countPublishedArchive(db)).authors,2);

 view=await setFacebookLink(db,'olga','');
 assert.equal(view.facebookUrl,null);
 assert.deepEqual(view.pending,[]);
 assert.deepEqual(view.mine.map(a=>a.id),[p2],'removing the link keeps confirmed posts');
 assert.equal(s.prepare("SELECT count(*) n FROM facebook_links").get().n,0);
});

test('cabinet lists only verified publications claimed by this member, independently of submission rights',async t=>{
 const {s,db}=fresh(t);
 const [mine,declined,pending,hidden,unverified]=await importAndPublish(db,[1,2,3,4,5].map(n=>rec(n)));
 await setFacebookLink(db,'olga','facebook.com/olgapaliy');
 await decideClaim(db,'olga',mine,'mine');
 await decideClaim(db,'olga',declined,'not_mine');
 await decideClaim(db,'olga',hidden,'mine');
 await decideClaim(db,'olga',unverified,'mine');
 s.prepare("UPDATE articles SET status='hidden' WHERE id=?").run(hidden);
 s.prepare('UPDATE articles SET rights_verified_at=NULL WHERE id=?').run(unverified);

 const listed=await listClaimedPublications(db,'olga');
 assert.deepEqual(listed.map(a=>a.id),[mine]);
 assert.equal(typeof listed[0].updatedAt,'string');
 assert.deepEqual(await listClaimedPublications(db,'copycat'),[]);
 assert.deepEqual(await listOwnArticles(db,'olga'),[]);
 assert.equal(await getOwnArticle(db,'olga',mine),null);
 assert.equal((await getOwnArticle(db,'owner',mine)).submitterId,'owner');
 assert.equal((await getClaimsOverview(db,'olga')).pending[0].id,pending);

 await decideClaim(db,'olga',mine,'not_mine');
 assert.deepEqual(await listClaimedPublications(db,'olga'),[]);
});

test('before migration 0014 the cabinet degrades and import still creates drafts without cards',async t=>{
 const {s,db}=fresh(t,{upTo:'0013_rubric_sociology.sql'});
 const preview=await previewImport(db,'owner',rec(1));
 assert.equal(preview.counts.create,1);
 assert.equal(preview.rows[0].authorUrl,null);
 assert.match(preview.rows[0].warnings.join(' '),/после миграции 0014/);
 await commitImport(db,'owner',{text:rec(1),rightsStatus:'permission',expectedCreate:1});
 assert.equal(s.prepare('SELECT count(*) n FROM articles WHERE author_id IS NULL').get().n,1);
 assert.deepEqual(await getClaimsOverview(db,'olga'),{ready:false,facebookUrl:null,pending:[],mine:[],notMine:[]});
 assert.equal(await countPendingClaims(db,'olga'),0);
 await assert.rejects(setFacebookLink(db,'olga','facebook.com/olgapaliy'),e=>e.status===503);
});

test('migration 0014 applies to a seeded database without touching existing rows',async t=>{
 const {s,db}=fresh(t,{upTo:'0013_rubric_sociology.sql'});
 s.exec("INSERT INTO authors(id,display_name,linked_user_id) VALUES('a1','немо','owner')");
 s.exec("INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status) VALUES('x','owner','a1','Т','немо','Текст','own')");
 s.exec(readFileSync('db/migrations/0014_facebook_authors.sql','utf8'));
 assert.deepEqual({...s.prepare("SELECT id,linked_user_id,facebook_url FROM authors").get()},{id:'a1',linked_user_id:'owner',facebook_url:null});
 assert.equal(s.prepare('SELECT author_id FROM articles').get().author_id,'a1');
 assert.equal((await getClaimsOverview(db,'owner')).ready,true);
 assert.throws(()=>s.exec("INSERT INTO facebook_links(user_id,facebook_url) VALUES('olga','x')"),/CHECK/);
});

test('a claimed post can still be purged by the owner; its answers go with it',async t=>{
 const {s,db}=fresh(t);
 s.exec('PRAGMA foreign_keys=OFF');
 const [p1]=await importAndPublish(db,[rec(1)]);
 await setFacebookLink(db,'olga','facebook.com/olgapaliy');
 await decideClaim(db,'olga',p1,'mine');
 const version=s.prepare('SELECT version FROM articles WHERE id=?').get(p1).version;
 await permanentlyDeleteArticle(db,'owner',p1,version,'УДАЛИТЬ','Удаление по просьбе автора.');
 assert.equal(s.prepare('SELECT count(*) n FROM author_claims').get().n,0);
 assert.deepEqual((await getClaimsOverview(db,'olga')).mine,[]);
});

test('verified profile aliases reuse an archive card without merging unrelated names or changing claims',async t=>{
 const {s,db}=fresh(t);
 const primary='https://www.facebook.com/fixtureperson';
 const alternate='https://www.facebook.com/profile.php?id=999000111222333';
 const [p1]=await importAndPublish(db,[rec(1,{author:'Автор Примера',author_url:primary})]);
 const card=s.prepare('SELECT id FROM authors WHERE facebook_url=?').get(primary).id;
 s.prepare('INSERT INTO archive_author_aliases(facebook_url,author_id,previous_slug) VALUES(?,?,?)')
  .run(alternate,card,'archive-example-legacy');
 const [p2,p3]=await importAndPublish(db,[
  rec(2,{author:'А. Примера',author_url:'https://m.facebook.com/people/Example/999000111222333/'}),
  rec(3,{author:'Автор Примера',author_url:'https://www.facebook.com/otherfixture'}),
 ]);
 assert.equal(s.prepare('SELECT author_id FROM articles WHERE id=?').get(p2).author_id,card);
 assert.notEqual(s.prepare('SELECT author_id FROM articles WHERE id=?').get(p3).author_id,card);
 const cards=await listPublicAuthorCards(db);
 assert.deepEqual(cards.map(c=>c.count).sort(),[1,2]);
 const merged=cards.find(c=>c.count===2);
 assert.equal(await getArchiveAuthorRedirect(db,'archive-example-legacy'),merged.slug);
 assert.equal((await getArchiveOnlyDossier(db,merged.slug)).articles.length,2);
 assert.equal(await getArchiveAuthorRedirect(db,'archive-unknown'),null);

 const linked=await setFacebookLink(db,'olga',alternate);
 assert.deepEqual(linked.pending.map(a=>a.id).sort(),[p1,p2].sort());
 await assert.rejects(setFacebookLink(db,'copycat',primary),e=>e.status===409);
 await decideClaim(db,'olga',p2,'mine');
 await setFacebookLink(db,'olga',primary);
 assert.deepEqual((await getClaimsOverview(db,'olga')).mine.map(a=>a.id),[p2]);
 await decideClaim(db,'olga',p2,'not_mine');
 assert.equal(s.prepare('SELECT author_id FROM articles WHERE id=?').get(p2).author_id,card);
 assert.deepEqual((await getClaimsOverview(db,'olga')).notMine.map(a=>a.id),[p2]);
 s.prepare("UPDATE articles SET status='hidden' WHERE author_id=?").run(card);
 assert.equal(await getArchiveAuthorRedirect(db,'archive-example-legacy'),null);
});

test('migration 0017 is additive on a seeded database and keeps old behavior before applying',async t=>{
 const {s,db}=fresh(t,{upTo:'0016_visit_counter.sql'});
 const primary='https://www.facebook.com/fixtureperson';
 const alternate='https://www.facebook.com/profile.php?id=999000111222333';
 const [p1]=await importAndPublish(db,[rec(1,{author_url:primary})]);
 const [p2]=await importAndPublish(db,[rec(2,{author_url:alternate})]);
 const canonical=s.prepare('SELECT author_id FROM articles WHERE id=?').get(p1).author_id;
 const duplicate=s.prepare('SELECT author_id FROM articles WHERE id=?').get(p2).author_id;
 assert.notEqual(canonical,duplicate);
 assert.equal(await getArchiveAuthorRedirect(db,'archive-unknown'),null);
 await setFacebookLink(db,'olga',primary);
 assert.equal(await countPendingClaims(db,'olga'),1);
 s.exec(readFileSync('db/migrations/0017_archive_author_aliases.sql','utf8'));
 assert.equal(s.prepare('SELECT author_id FROM articles WHERE id=?').get(p2).author_id,duplicate);
 assert.equal(s.prepare('SELECT count(*) n FROM archive_author_aliases').get().n,0);
 assert.throws(()=>s.prepare('INSERT INTO archive_author_aliases(facebook_url,author_id) VALUES(?,?)').run(alternate,canonical),/primary profile/);
 assert.throws(()=>s.prepare('INSERT INTO archive_author_aliases(facebook_url,author_id) VALUES(?,?)').run('https://www.facebook.com/unusedfixture','missing'),/archive author/);
 assert.equal(await countPendingClaims(db,'olga'),1);
});

test('one explicit insert consolidates only the selected archive card and preserves article and source rows',async t=>{
 const {s,db}=fresh(t);
 const primary='https://www.facebook.com/fixtureone';
 const alternate='https://www.facebook.com/profile.php?id=999000111222334';
 const [keep,moved,unrelated]=await importAndPublish(db,[
  rec(1,{author_url:primary}),rec(2,{author_url:alternate}),rec(3,{author_url:'https://www.facebook.com/fixtureother'}),
 ]);
 const snapshot=id=>({...s.prepare('SELECT * FROM articles WHERE id=?').get(id)});
 const keepBefore=snapshot(keep),movedBefore=snapshot(moved),unrelatedBefore=snapshot(unrelated);
 const origin=s.prepare('SELECT * FROM authors WHERE id=?').get(movedBefore.author_id);
 const insert=s.prepare('INSERT INTO archive_author_aliases(facebook_url,author_id,previous_slug,retired_author_id) VALUES(?,?,?,?)');
 insert.run(alternate,keepBefore.author_id,'archive-test-previous',movedBefore.author_id);
 assert.deepEqual(snapshot(moved),{...movedBefore,author_id:keepBefore.author_id});
 assert.deepEqual(snapshot(keep),keepBefore);
 assert.deepEqual(snapshot(unrelated),unrelatedBefore);
 assert.deepEqual({...s.prepare('SELECT * FROM authors WHERE id=?').get(movedBefore.author_id)},{...origin,facebook_url:null});
 assert.equal(await getArchiveAuthorRedirect(db,'archive-test-previous'),(await listPublicAuthorCards(db)).find(x=>x.count===2).slug);
 assert.throws(()=>s.prepare('UPDATE archive_author_aliases SET retired_author_id=NULL WHERE facebook_url=?').run(alternate),/immutable/);
});

test('unsafe and failed consolidation attempts leave both cards, rows, and alias table unchanged',async t=>{
 const {s,db}=fresh(t);
 const primary='https://www.facebook.com/fixtureone';
 const alternate='https://www.facebook.com/profile.php?id=999000111222334';
 const [keep,moved]=await importAndPublish(db,[rec(1,{author_url:primary}),rec(2,{author_url:alternate})]);
 const article=s.prepare('SELECT author_id FROM articles WHERE id=?');
 const canonical=article.get(keep).author_id,retired=article.get(moved).author_id;
 const insert=s.prepare('INSERT INTO archive_author_aliases(facebook_url,author_id,previous_slug,retired_author_id) VALUES(?,?,?,?)');
 const attempt=()=>insert.run(alternate,canonical,'archive-test-previous',retired);
 const unchanged=()=>{
  assert.equal(article.get(moved).author_id,retired);
  assert.equal(s.prepare('SELECT facebook_url FROM authors WHERE id=?').get(retired).facebook_url,alternate);
  assert.equal(s.prepare('SELECT count(*) n FROM archive_author_aliases').get().n,0);
 };
 s.prepare("INSERT INTO facebook_links(user_id,facebook_url) VALUES('olga',?)").run(primary);
 assert.throws(attempt,/saved profile link/); unchanged();
 s.exec('DELETE FROM facebook_links');
 s.prepare("INSERT INTO author_claims(article_id,user_id,card_id,decision) VALUES(?,'olga',?,'not_mine')").run(moved,retired);
 assert.throws(attempt,/author claims/); unchanged();
 s.exec('DELETE FROM author_claims');
 s.exec("CREATE TRIGGER test_block_update BEFORE UPDATE OF author_id ON articles BEGIN SELECT RAISE(ABORT,'simulated write failure'); END;");
 assert.throws(attempt,/simulated write failure/); unchanged();
});

test('a share link from the mobile app matches real imported posts using only one anonymous redirect',async t=>{
 const {s,db}=fresh(t);
 const [p1,p2]=await importAndPublish(db,[rec(1),rec(2)]);
 const requests=[];
 const resolve=async(url,options)=>{
  requests.push(String(url));
  assert.equal(options.redirect,'manual');
  assert.equal(options.credentials,'omit');
  assert.equal(options.cache,'no-store');
  assert.equal(options.method,'GET');
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(s.isTransaction,false,'never hold a database write transaction during the request');
  return new Response(null,{status:302,headers:{Location:'/Olga.Paliy?rdid=example&share_url=fake#about'}});
 };
 const view=await setFacebookLink(db,'olga','https://m.facebook.com/share/SampleA7b12/?mibextid=ignored',resolve);
 assert.deepEqual(requests,['https://www.facebook.com/share/SampleA7b12/']);
 assert.equal(view.facebookUrl,'https://www.facebook.com/olgapaliy');
 assert.deepEqual(view.pending.map(a=>a.id).sort(),[p1,p2].sort());
 assert.equal(s.prepare("SELECT facebook_url FROM facebook_links WHERE user_id='olga'").get().facebook_url,view.facebookUrl);
 await assert.rejects(setFacebookLink(db,'copycat','https://www.facebook.com/share/SampleA7b12/',resolve),e=>e.status===409);
});

test('failed share resolution preserves existing profile; direct URLs and post-share paths make no outbound request',async t=>{
 const {s,db}=fresh(t);
 const never=()=>assert.fail('no outbound request expected');
 await setFacebookLink(db,'olga','https://www.facebook.com/olgapaliy',never);
 const invalid=['https://example.org/share/SampleA7b12/','https://www.facebook.com/share/p/SampleA7b12/'];
 for(const url of invalid)await assert.rejects(setFacebookLink(db,'olga',url,never),e=>e.status===400);
 for(const target of ['https://example.org/profile.php?id=100004567890123','/checkpoint/','/login.php','/share/Another123/','/olgapaliy/posts/123456','/groups/izna/posts/123456']){
  let count=0;
  await assert.rejects(setFacebookLink(db,'olga','facebook.com/share/SampleA7b12/',async()=>{
   count++;
   return new Response(null,{status:302,headers:{Location:target}});
  }),e=>e.status===422&&e.field==='facebook_url');
  assert.equal(count,1,'do not follow the Location header');
 }
 await assert.rejects(setFacebookLink(db,'olga','facebook.com/share/SampleA7b12/',async()=>new Response(null,{status:200})),e=>e.status===422);
 await assert.rejects(setFacebookLink(db,'olga','facebook.com/share/SampleA7b12/',async()=>{throw new TypeError('network');}),e=>e.status===503);
 s.prepare("UPDATE users SET status='suspended' WHERE id='copycat'").run();
 await assert.rejects(setFacebookLink(db,'copycat','facebook.com/share/SampleA7b12/',never),e=>e.status===403);
 assert.equal((await getClaimsOverview(db,'olga')).facebookUrl,'https://www.facebook.com/olgapaliy');
});
