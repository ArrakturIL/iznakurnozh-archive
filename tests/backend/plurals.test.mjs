import test from 'node:test';
import assert from 'node:assert/strict';
import {plural,countLabel,publicationForms} from '../../src/lib/plural.ru.ts';
test('Russian noun agreement',()=>{
 for(const [n,form] of [[0,2],[1,0],[2,1],[4,1],[5,2],[11,2],[12,2],[14,2],[21,0],[22,1],[25,2],[101,0],[111,2],[1000,2]]){
  assert.equal(plural(n,publicationForms),publicationForms[form]);
  assert.equal(countLabel(n,publicationForms),n+' '+publicationForms[form]);
 }
});
