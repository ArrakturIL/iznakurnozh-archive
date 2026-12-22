import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {articlePreview,shareTitle,DEFAULT_SHARE_IMAGE} from '../../src/lib/share-preview.ts';
const photo=(seq,width,height)=>({id:'m'+seq,seq,sha256:String(seq).repeat(64),width,height,bytes:1,alt:'',caption:''});
const article=body=>({title:'Заголовок',author:'Автор',body});

test('the card takes the first photo the text shows and is large enough',()=>{
  const media=[photo(1,900,600),photo(2,1200,800),photo(3,199,900)];
  const {preview}=articlePreview(article('Начало.\n[[рис. 3]]\n[[рис. 2]]\n[[рис. 1]]'),media);
  assert.equal(preview.type,'article');
  assert.equal(preview.image.path,'/media/'+'2'.repeat(64)+'.webp');
  assert.deepEqual([preview.image.width,preview.image.height],[1200,800]);
  assert.ok(preview.image.alt);
});
test('a photo the text does not show, a tiny one and a missing one leave the common picture',()=>{
  for(const body of ['Без рисунков.','[[рис. 2]]','[[рис. 9]]'])
    assert.equal(articlePreview(article(body),[photo(1,900,600),photo(2,32,32)]).preview.image,undefined);
});
test('the description is the author and clean text without marks',()=>{
  const {description}=articlePreview(article('[[рис. 1]]\n**Миф:** [сайт](https://example.org) '+'слово '.repeat(100)),[]);
  assert.match(description,/^Автор\. Миф: сайт слово /u);
  assert.match(description,/…$/u);
  assert.ok(description.length<=210);
  assert.equal(articlePreview({...article('[[рис. 1]]'),author:'Иванов И.'},[]).description,'Иванов И.');
});
test('the title drops only the trailing site name',()=>{
  assert.equal(shareTitle('Про Изнакурнож — Изнакурнож'),'Про Изнакурнож');
  assert.equal(shareTitle('Изнакурнож — архив'),'Изнакурнож — архив');
});
test('the common picture exists with the declared size',()=>{
  const png=readFileSync('public'+DEFAULT_SHARE_IMAGE.path);
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[DEFAULT_SHARE_IMAGE.width,DEFAULT_SHARE_IMAGE.height]);
  assert.ok(png.length<300_000);
});
