import test from 'node:test';
import assert from 'node:assert/strict';
import {articleInlineParts} from '../../src/lib/article-links.ts';
import {articleBodyParts,mediaToken,tokenId,canonicalMediaBody} from '../../src/lib/media.ts';
import {formatRuDate} from '../../src/lib/ru-date.ts';
import {AUTHOR_DECISION_EVENTS} from '../../src/lib/strings.ru.ts';
const items=Array.from({length:5},(_,i)=>({id:'legacy-'+i,seq:i+1,sha256:'a'.repeat(64),width:100,height:100,bytes:10,alt:'',caption:''}));
const mark=n=>'[[рис. '+n+']]';
const shape=body=>articleBodyParts(body,items).map(p=>p.kind==='image'?['image',p.number]:p.kind==='gallery'?['gallery',...p.images.map(i=>i.number)]:p.kind);
test('single, pair, four, separated runs, blanks, missing, legacy, order',()=>{
 assert.deepEqual(shape(mark(5)),[['image',1]]);
 assert.deepEqual(shape(mark(3)+'\n'+mark(1)),[['gallery',1,2]]);
 assert.deepEqual(shape([1,2,3,4].map(mark).join('\n')), [['gallery',1,2,3,4]]);
 assert.deepEqual(shape(mark(1)+'\n\n'+mark(2)+'\nText\n'+mark(3)+'\n'+mark(4)),[['gallery',1,2],'text',['gallery',3,4]]);
 assert.deepEqual(shape(mark(1)+'\n'+mark(99)+'\n'+mark(2)),[['image',1],'missing',['image',2]]);
 assert.deepEqual(shape('[[рис:legacy-3]]\n'+mark(1)),[['gallery',1,2]]);
 assert.deepEqual(articleBodyParts(mark(5)+'\n'+mark(1),items)[0].images.map(x=>x.item.seq),[5,1]);
});
test('Russian calendar date in UTC',()=>{assert.equal(formatRuDate('2026-11-30'),'30 ноября 2026');assert.equal(formatRuDate('2026-11-30T23:59:00Z'),'30 ноября 2026');});
test('author history excludes technical events',()=>{for(const x of ['media.uploaded','media.removed','article.take','article.saved','appeal.submitted'])assert.equal(AUTHOR_DECISION_EVENTS.has(x),false);for(const x of ['article.rejected','article.approved','article.rubric_changed','appeal.denied'])assert.equal(AUTHOR_DECISION_EVENTS.has(x),true);});

test('description edits and clearing preserve figure identity and canonical persisted text',()=>{
 const mark=mediaToken(1,'Нер');
 assert.equal(mark,'[[рис. 1 — Нер]]');
 assert.equal(tokenId(mark),'#1');
 assert.equal(tokenId(mediaToken(1,'')),'#1');
 assert.deepEqual(shape(mark+'\n'+mediaToken(2,'Второй')), [['gallery',1,2]]);
 assert.equal(canonicalMediaBody(mark+'\nТекст\n[[рис:legacy-3]]'),'[[рис. 1]]\nТекст\n[[рис:legacy-3]]');
});

test('article links retain exact query, fragment, balanced punctuation, and surrounding whitespace',()=>{
 const href='https://www.example.org/papers/study(2024)?ref=archive&tags[]=a#results';
 assert.deepEqual(articleInlineParts('Читать ('+href+'), затем:\n«HTTP://example.net:8080/page»!'),[
  {kind:'text',text:'Читать ('},
  {kind:'link',href,label:'example.org'},
  {kind:'text',text:'), затем:\n«'},
  {kind:'link',href:'HTTP://example.net:8080/page',label:'example.net'},
  {kind:'text',text:'»!'},
 ]);
 assert.deepEqual(articleInlineParts('https://[::1]:80/page.'),[
  {kind:'link',href:'https://[::1]:80/page',label:'[::1]'},
  {kind:'text',text:'.'},
 ]);
});

test('invalid and non-web schemes, credential-like addresses, and markup remain plain text',()=>{
 const text='<b>буквально</b> javascript:alert(1) javascript:https://example.org data:text/plain ftp://example.org https:///missing https://user:pass@example.net https://?bad';
 assert.deepEqual(articleInlineParts(text),[{kind:'text',text}]);
 const longHost='a'.repeat(60)+'.example.org';
 const [link]=articleInlineParts('https://'+longHost+'/path');
 assert.equal(link.href,'https://'+longHost+'/path');
 assert.equal(link.label.length,39);
 assert.match(link.label,/….*\.example\.org$/);
});
