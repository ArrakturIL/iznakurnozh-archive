import test from 'node:test';
import assert from 'node:assert/strict';
import {scaleFontValue,textScale} from '../../scripts/text-scale.mjs';

test('literal font sizes follow the reader’s text size, relative ones follow their parent',()=>{
  const k='*var(--text-scale,1))';
  for(const [from,to] of [
    ['14px',`calc(14px${k}`],
    ['.875rem',`calc(.875rem${k}`],
    ['600 15px/1.3 var(--f-body)',`600 calc(15px${k}/1.3 var(--f-body)`],
    ['500 clamp(18px,3vw,32px) var(--f-sign)',`500 calc(clamp(18px,3vw,32px)${k} var(--f-sign)`],
    ['min(calc(var(--profile-stamp-size)*.34),32px)',`calc(min(calc(var(--profile-stamp-size)*.34),32px)${k}`],
    ['1.2em','1.2em'],['90%','90%'],['inherit','inherit'],['var(--type-body)','var(--type-body)'],
    ['var(--text-xs)/1.22 var(--f-body)','var(--text-xs)/1.22 var(--f-body)'],
  ]){
    assert.equal(scaleFontValue(from),to);
    // Astro runs a component's <style> through PostCSS more than once.
    assert.equal(scaleFontValue(to),to);
  }
});

test('only font sizes change, not widths or gaps',()=>{
  const width={prop:'width',value:'44px'},font={prop:'font-size',value:'14px'};
  textScale.Declaration(width);textScale.Declaration(font);
  assert.equal(width.value,'44px');
  assert.match(font.value,/--text-scale/);
});
