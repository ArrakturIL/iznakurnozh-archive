import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {sendContactMessage,listContactMessages,markContactRead,deleteContactMessage,countUnreadContact,contactReady,ContactError} from '../../src/server/contact-service.ts';

function fresh(t,{upTo}={}){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 s.exec('PRAGMA foreign_keys=ON');
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())if(!upTo||f<=upTo)s.exec(readFileSync('db/migrations/'+f,'utf8'));
 const db={async execute(stmt){const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;const q=s.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};}};
 s.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('owner','nemo','o@example.org','x','superuser'),('adm','adm','a@example.org','x','admin'),('mod','mod','m@example.org','x','moderator'),('olga','olga','ol@example.org','x','user')");
 return {s,db};
}
const rejects=(p,status,re)=>assert.rejects(p,e=>e instanceof ContactError&&e.status===status&&(!re||re.test(e.message)));

test('without migration 0015 the form refuses with 503 and the inbox says it is not connected',async t=>{
 const {db}=fresh(t,{upTo:'0014_facebook_authors.sql'});
 assert.equal(await contactReady(db),false);
 await rejects(sendContactMessage(db,{body:'Здравствуйте, нашёл ошибку.'},null),503);
 assert.deepEqual(await listContactMessages(db,'adm'),{ready:false,messages:[],unread:0});
 assert.equal(await countUnreadContact(db),0);
});

test('anyone can write; text is trimmed and validated; only admins read, mark and delete',async t=>{
 const {s,db}=fresh(t);
 await rejects(sendContactMessage(db,{body:'  коротко '},null),400,/от 10/);
 await rejects(sendContactMessage(db,{body:'x'.repeat(5001)},null),400,/5000/);
 await rejects(sendContactMessage(db,{body:'Нормальный текст сообщения',name:'a'.repeat(101)},null),400,/100/);
 await rejects(sendContactMessage(db,{body:'Текст с управляющим \u0007 символом'},null),400);
 await rejects(sendContactMessage(db,{body:42},null),400);
 const guest=await sendContactMessage(db,{body:'  Здравствуйте!\r\nНашёл пост, которого нет в архиве.  ',name:'  Иван   Петров ',contact:' ivan@example.org '},null);
 await new Promise(r=>setTimeout(r,5));
 const member=await sendContactMessage(db,{body:'Пишу из своего аккаунта, всё работает.'},'olga');
 const row=s.prepare('SELECT * FROM contact_messages WHERE id=?').get(guest);
 assert.equal(row.body,'Здравствуйте!\nНашёл пост, которого нет в архиве.');
 assert.equal(row.name,'Иван Петров');assert.equal(row.contact,'ivan@example.org');assert.equal(row.user_id,null);

 for(const who of ['mod','olga'])await rejects(listContactMessages(db,who),403);
 const inbox=await listContactMessages(db,'adm');
 assert.equal(inbox.ready,true);assert.equal(inbox.unread,2);
 assert.deepEqual(inbox.messages.map(m=>m.id),[member,guest],'newest first');
 assert.equal(inbox.messages[0].senderLogin,'olga');assert.equal(inbox.messages[1].senderLogin,null);
 assert.equal((await listContactMessages(db,'owner')).messages.length,2,'superuser reads too');

 await rejects(markContactRead(db,'mod',guest),403);
 await markContactRead(db,'adm',guest);
 await markContactRead(db,'owner',guest);
 const read=s.prepare('SELECT read_at,read_by FROM contact_messages WHERE id=?').get(guest);
 assert.ok(read.read_at);assert.equal(read.read_by,'adm','the first reader is kept');
 assert.equal(await countUnreadContact(db),1);
 await rejects(markContactRead(db,'adm','00000000-0000-0000-0000-000000000000'),404);
 await rejects(markContactRead(db,'adm','../x'),404);

 await rejects(deleteContactMessage(db,'olga',guest),403);
 await deleteContactMessage(db,'adm',guest);
 assert.equal(s.prepare('SELECT count(*) n FROM contact_messages WHERE id=?').get(guest).n,0);
 const audit=s.prepare("SELECT actor_id,target_id,description FROM audit_events WHERE event_type='contact.deleted'").all();
 assert.deepEqual(audit.map(a=>({...a})),[{actor_id:'adm',target_id:guest,description:''}],'the audit keeps no message text');
 await rejects(deleteContactMessage(db,'adm',guest),404);

 s.exec("DELETE FROM users WHERE id='olga'");
 assert.equal((await listContactMessages(db,'adm')).messages[0].senderLogin,null,'deleting the account keeps the message, without the link');
});
