import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {CAT_FRAMES,CAT_LINE,catSchedule,readTicks,walkCycles} from '../../src/lib/cat-intro.ts';

const PX=512,HALF=256;
const screenX=(entry,vw,size)=>vw/2+entry.x*size/PX;

for(const [vw,size,maxWalk] of [[375,240,3.1],[768,300,3.1],[1280,368,3.1],[1920,400,3.7]]){
 test(`cat walks in from the left edge, greets in the middle and leaves the same way (${vw}px)`,()=>{
  const s=catSchedule({viewportWidth:vw,spriteSize:size,line:CAT_LINE});
  const first=s[0],last=s.at(-1);
  assert.equal(first.frame,'A01');assert.equal(first.leaving,false);
  assert.ok(screenX(first,vw,size)+HALF*size/PX<=0,'starts fully outside the left edge');
  assert.ok(last.leaving&&last.frame.startsWith('A'),'ends walking left');
  assert.ok(screenX(last,vw,size)+HALF*size/PX<=0,'ends fully outside the left edge');
  const speech=s.filter(e=>e.speech);
  assert.ok(speech.length>=readTicks(CAT_LINE));
  assert.ok(speech.every(e=>e.x===0&&e.frame.startsWith('D')),'bubble only while sitting in the centre');
  // no sliding: while walking, each new frame moves by one step, never backwards
  for(let i=1;i<s.length;i++){
   const a=s[i-1],b=s[i];
   if(!a.leaving&&!b.leaving) assert.ok(b.x>=a.x,'walking in never moves left');
   if(a.leaving&&b.leaving) assert.ok(b.x<=a.x,'walking out never moves right');
  }
  const walkIn=s.filter(e=>!e.leaving&&e.frame.startsWith('A')).length/24;
  assert.ok(walkIn<=maxWalk,`walk in takes ${walkIn}s`);
 });
}

test('every scheduled frame exists as a WebP file',()=>{
 for(const f of CAT_FRAMES) assert.ok(existsSync(new URL(`../../public/cat-vasily/${f}.webp`,import.meta.url)),f);
 const used=new Set(catSchedule({viewportWidth:1280,spriteSize:360,line:CAT_LINE}).map(e=>e.frame));
 for(const f of used) assert.ok(CAT_FRAMES.includes(f),f);
});

test('longer lines stay on screen longer; reduced motion sits still',()=>{
 assert.equal(readTicks('Мяу.'),84);
 assert.ok(readTicks('а'.repeat(200))>84);
 const s=catSchedule({viewportWidth:375,spriteSize:200,line:CAT_LINE,still:true});
 assert.ok(s.every(e=>e.x===0&&!e.leaving));
 assert.ok(s.filter(e=>e.speech).length>=readTicks(CAT_LINE));
 assert.ok(walkCycles(1920,200)>walkCycles(375,200));
});
