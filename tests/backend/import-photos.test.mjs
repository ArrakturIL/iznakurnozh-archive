import test from 'node:test';
import assert from 'node:assert/strict';
import {matchPhotos} from '../../src/lib/import-photos.ts';
const G='https://www.facebook.com/groups/g/posts/';
const rec=(line,action,post,extra={})=>({line,action,sourceUrl:post?G+post+'/':null,images:[],duplicate:null,...extra});

test('photos go to the record with the same post number; captions come from images', ()=>{
 const m=matchPhotos([
  rec(1,'create','1001',{images:[{file:'1001_1.jpg',caption:'Подпись'},{file:'1001_3.jpg',caption:null}]}),
  rec(2,'create','2002'),
 ],['1001_2.JPG','dir/1001_1.jpg','2002_1.png']);
 assert.deepEqual(m.rows.get(1).photos.map(p=>[p.name,p.order,p.caption]),[['dir/1001_1.jpg',1,'Подпись'],['1001_2.JPG',2,'']]);
 assert.deepEqual(m.rows.get(1).missing,['1001_3.jpg']);
 assert.equal(m.rows.get(1).target,'create');
 assert.equal(m.rows.get(2).photos.length,1);
 assert.equal(m.uploads,3);
 assert.deepEqual(m.unmatched,[]);
});

test('bad names, repeats and unknown posts are reported, not guessed', ()=>{
 const m=matchPhotos([rec(1,'create','1001')],['photo.jpg','1001_1.jpg','1001_1.png','9999_1.jpg']);
 assert.deepEqual(m.unmatched.map(u=>u.name),['photo.jpg','1001_1.png','9999_1.jpg']);
 assert.match(m.unmatched[0].reason,/образцу/);assert.match(m.unmatched[1].reason,/тем же номером/);assert.match(m.unmatched[2].reason,/нет поста/);
 assert.equal(m.uploads,1);
});

test('a skipped post sends photos to its earlier draft only while that draft is editable', ()=>{
 const m=matchPhotos([
  rec(1,'skip','1001',{duplicate:{id:'a1',title:'Старый черновик',status:'draft'}}),
  rec(2,'skip','2002',{duplicate:{id:'a2',title:'Уже опубликован',status:'published'}}),
  rec(3,'skip','3003',{duplicate:{id:null,title:'',status:'batch'}}),
  rec(4,'create','3003'),
  rec(5,'error','4004'),
 ],['1001_1.jpg','2002_1.jpg','3003_1.jpg','4004_1.jpg']);
 assert.equal(m.rows.get(1).target,'existing');assert.equal(m.rows.get(1).existingId,'a1');
 assert.equal(m.rows.get(2).target,null);assert.match(m.rows.get(2).problem,/опубликован/);
 assert.equal(m.rows.get(3),undefined,'an in-batch repeat has no draft of its own');
 assert.equal(m.rows.get(4).photos[0].name,'3003_1.jpg');
 assert.deepEqual(m.unmatched.map(u=>u.name),['4004_1.jpg'],'records with errors get no photos');
 assert.equal(m.uploads,2);
});

test('a record without a post link still takes the files it lists', ()=>{
 const m=matchPhotos([rec(1,'create',null,{images:[{file:'777_1.jpg',caption:null}]})],['777_1.jpg']);
 assert.equal(m.rows.get(1).photos.length,1);assert.equal(m.uploads,1);
});

test('a checked, previously imported publication accepts a complete replacement even with unchanged text',()=>{
 const rec1=rec(10,'skip','2002',{photoReplaceVersion:7,duplicate:{id:'old',title:'Опубликован',status:'published'},
  images:[{file:'2002_1.jpg',caption:'Первое'},{file:'2002_2.jpg',caption:null}]});
 const m=matchPhotos([rec1],['2002_1.jpg','2002_2.webp']);
 assert.equal(m.rows.get(10).target,'replace');
 assert.equal(m.rows.get(10).existingId,'old');
 assert.equal(m.uploads,2);
 const partial=matchPhotos([rec1],['2002_1.jpg']);
 assert.equal(partial.rows.get(10).target,null);
 assert.equal(partial.uploads,0);
});

test('a published gallery with the same photos, order and captions is not queued again', async ()=>{
 const {markUnchangedGallery}=await import('../../src/lib/import-photos.ts');
 const row=rec(1,'skip','7001',{photoReplaceVersion:7,duplicate:{id:'saved',title:'Опубликован',status:'published'}});
 const names=['7001_1.png','7001_2.png'];
 const current=[{sha:'a',caption:'Первое'},{sha:'b',caption:''}];
 for(const [incoming,same] of [
  [[{sha:'a',caption:' Первое  '},{sha:'b',caption:''},{sha:'b',caption:''}],true],
  [[...current].reverse(),false],
  [[{sha:'a',caption:'Исправление'},current[1]],false],
  [[{sha:'z',caption:'Первое'},current[1]],false],
  [[current[0]],false],
 ]){
  const match=matchPhotos([row],names);
  assert.equal(markUnchangedGallery(match,1,current,incoming),same);
  assert.equal(match.uploads,same?0:2);
  assert.equal(match.rows.get(1).target,same?null:'replace');
  assert.equal(!!match.rows.get(1).unchanged,same);
 }
});
