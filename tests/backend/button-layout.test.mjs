// Owner rule 2026-12-23: repeated controls reuse one block, no page invents its own buttons or rows of buttons.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';

const files=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(item=>item.isDirectory()?files(join(dir,item.name)):[join(dir,item.name)]);
const sources=files('src').map(path=>path.replaceAll('\\','/')).filter(path=>/\.(astro|css)$/.test(path)&&!path.startsWith('src/pages/dev/'));

/** Controls that are not text buttons: icons, picture tiles and lines of a menu. A new entry needs a reason. */
const ownControls={
  'src/components/Button/Button.astro':1,
  'src/components/ThemeToggle/ThemeToggle.astro':1, // the lamp
  'src/components/TextSizeToggle/TextSizeToggle.astro':1, // the lamp's neighbour, same look
  'src/components/TerminalSearchField/TerminalSearchField.astro':1, // the cross inside the search field
  'src/pages/cabinet/audit.astro':4, // lines and crosses of the filter menus
};
test('pages use the shared Button instead of a plain <button>',()=>{
  const found={};
  for(const path of sources.filter(path=>path.endsWith('.astro'))){
    const count=(readFileSync(path,'utf8').match(/<button[\s>]/g)??[]).length;
    if(count)found[path]=count;
  }
  assert.deepEqual(found,ownControls);
});

/** Files that may size or place a shared button: the blocks themselves and controls joined to a field or a picture. */
const ownLayout=['src/components/Button/Button.css','src/components/ButtonRow/ButtonRow.css','src/components/Pager/Pager.css','src/components/BackToTop/BackToTop.css'];
const joined=['.authors-search .ui-button','.media-tile__delete.ui-button','.cabinet-table__actions .ui-button','.cabinet-table__actions>.ui-button--ghost','.cabinet-nav__identity .ui-button--ghost','.import-note--purged .ui-button'];
test('page styles do not resize or place shared buttons on their own',()=>{
  const found=[];
  for(const path of sources.filter(path=>!ownLayout.includes(path))){
    const text=readFileSync(path,'utf8');
    const css=(path.endsWith('.css')?text:[...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n')).replace(/\/\*[\s\S]*?\*\//g,'');
    for(const [,selector] of css.matchAll(/([^{}]*\.ui-button(?!-row)[^{}]*)\{/g))
      for(const one of selector.split(','))if(one.includes('.ui-button')&&!joined.includes(one.trim()))found.push(path+': '+one.trim());
  }
  assert.deepEqual(found,[]);
});
