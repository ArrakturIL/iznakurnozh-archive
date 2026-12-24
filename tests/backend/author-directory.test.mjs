import assert from 'node:assert/strict';
import test from 'node:test';
import {authorInitial,authorLetterGroups,authorMatches,authorSurname,compareAuthors} from '../../src/lib/author-directory.ts';
test('the surname is the last word that is a name',()=>{
  for(const [name,surname] of [['Рафаэль Агаев','Агаев'],['Шмуэль-Лейб Меламуд','Меламуд'],['Eli Bar-Yahalom','Bar-Yahalom'],['Пиява','Пиява'],
    ['Иванов И. П.','Иванов'],['Иванов И.П.','Иванов'],['Анна Петрова (Сидорова)','Петрова'],['Автор 12','Автор'],['  Юлія   Гагаріна ','Гагаріна'],['«Ник»','Ник»'],['42','42']])
    assert.equal(authorSurname(name),surname,name);
});
test('people are ordered and lettered by surname, namesakes by the whole name',()=>{
  const names=['Alex Gold','Яков Белов','Алиса Меламуд','Рафаэль Агаев','Шмуэль-Лейб Меламуд','Анна Ёлкина','Anna Klebanov','Пиява'];
  assert.deepEqual([...names].sort(compareAuthors),['Рафаэль Агаев','Яков Белов','Анна Ёлкина','Алиса Меламуд','Шмуэль-Лейб Меламуд','Пиява','Alex Gold','Anna Klebanov']);
  assert.equal(authorInitial('Рафаэль Агаев'),'А');
  assert.equal(authorInitial('Анна Ёлкина'),'Ё');
  assert.equal(authorInitial('42'),'#');
  assert.ok(authorMatches('Рафаэль Агаев','рафаэль','А'));
  assert.ok(!authorMatches('Рафаэль Агаев','','Р'));
});
test('the index names each alphabet, look-alike letters stay in their own',()=>{
  // A and B are Latin here, drawn exactly like the Cyrillic А and В.
  const groups=authorLetterGroups(['Z','Я','A','#','В','Ё','А','B','Е','Í']);
  assert.deepEqual(groups.map(({mark,letters})=>[mark,letters.join('')]),[['Рус','АВЕЁЯ'],['Eng','ABÍZ'],['','#']]);
  assert.deepEqual(authorLetterGroups(['Б','А']).map(group=>group.mark),['Рус']);
  assert.deepEqual(authorLetterGroups([]),[]);
});
