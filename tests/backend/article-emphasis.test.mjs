import test from 'node:test';
import assert from 'node:assert/strict';
import {articleRichParts,withoutEmphasis} from '../../src/lib/article-emphasis.ts';
import {excerptText} from '../../src/lib/excerpt.ts';
// Bold runs are shown as <…>, italic ones as /…/, links as [address].
const show=text=>articleRichParts(text).map(run=>{
 let s=run.parts.map(p=>p.kind==='text'?p.text:'['+p.href+']').join('');
 if(run.em)s='/'+s+'/';
 return run.strong?'<'+s+'>':s;
}).join('');
const same=text=>assert.equal(show(text),text);

test('double asterisks become bold, also with a stray space at the edge',()=>{
 assert.equal(show('**Миф:** прививки'),'<Миф:> прививки');
 assert.equal(show('говорим **to** **score a goal** или'),'говорим <to> <score a goal> или');
 assert.equal(show('**Phase II: **дальнейшее'),'<Phase II: >дальнейшее');
 assert.equal(show('сказать** to put **или'),'сказать< to put >или');
 assert.equal(show('***Что такое костный мозг?***'),'<Что такое костный мозг?>');
 assert.equal(show('**один**\n\n**два**'),'<один>\n\n<два>');
});
test('single asterisks become italics only when they hug the words',()=>{
 assert.equal(show('или *положить мяч в сетку*. Дальше'),'или /положить мяч в сетку/. Дальше');
 assert.equal(show('**семейство *Blenniidae* рыб**'),'<семейство ></Blenniidae/>< рыб>');
});
test('asterisks that are not emphasis stay as written',()=>{
 for(const text of ['в 10**38 раз и 2**10','************','* пункт\n* другой','реконструкция *kʷ, *g и *ḱ','корень *klāw-. Значит',
  'a*|Y>+b*|L>','х*й и х*й','и в конце поста*:\n\n*сноска','2 * 3 * 4','**без пары','** **','****'])same(text);
});
test('an unpaired mark does not turn the rest of the line inside out',()=>{
 assert.equal(show('**не закрыто, затем **важно** и всё'),'**не закрыто, затем <важно> и всё');
});
test('links survive inside and next to bold text, asterisks in an address are not marks',()=>{
 assert.equal(show('**См. https://example.org/a**'),'<См. [https://example.org/a]>');
 const href='https://web.archive.org/web/2020*/example.org/*';
 assert.equal(show(href+' и **да**'),'['+href+'] и <да>');
});
test('nothing but the marks is lost',()=>{
 const text='**Миф:** a < b & *курсив*\n  отступ  **"цитата". **';
 assert.equal(withoutEmphasis(text),'Миф: a < b & курсив\n  отступ  "цитата". ');
});
test('card excerpt shows no paired marks either',()=>{
 assert.equal(excerptText('**Phase II: **дальнейшее и ***важное***, 10**38'),'Phase II: дальнейшее и важное, 10**38');
});
test('a link written as [address](same address) is one link and leads to the target',()=>{
 const href='https://www.youtube.com/watch?v=N0TTsj2IujI';
 assert.equal(show('Видео ['+href+']('+href+').'),'Видео ['+href+'].');
 assert.equal(show('[https://example.org/a](https://example.org/a_(b)?x=1), да'),'[https://example.org/a_(b)?x=1], да');
 same('[подпись](не адрес)');
});
