import test from 'node:test';
import assert from 'node:assert/strict';
import {excerptText} from '../../src/lib/excerpt.ts';

test('share excerpt drops photo marks and Markdown, cuts on a word',()=>{
 const body='## Заголовок\n\nПервый абзац с **жирным**, *курсивом* и [ссылкой](https://example.org).\n\n[[рис. 1]]\n[[рис. 2 — подпись]]\n\n> Цитата\n\n- пункт';
 assert.equal(excerptText(body),'Заголовок Первый абзац с жирным, курсивом и ссылкой. Цитата пункт');
 assert.equal(excerptText('[[рис. 1]]\n[[рис:abc]]'),'');
 const long='слово '.repeat(80);
 const cut=excerptText(long,50);
 assert.ok(cut.endsWith('…'));assert.ok(cut.length<=51);assert.doesNotMatch(cut,/ …$/);
 assert.equal(excerptText('a*b and 2*3'),'a*b and 2*3','lone asterisks are not emphasis');
});
