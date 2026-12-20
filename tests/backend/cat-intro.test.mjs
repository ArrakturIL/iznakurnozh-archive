import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {CAT_FRAMES,CAT_LINE,catIsDue,catPoseAt,catTimeline,readTicks,walkCycles} from '../../src/lib/cat-intro.ts';

const PX=512,HALF=256,HZ=60;
const screenX=(pose,vw,size)=>vw/2+pose.x*size/PX;
// What a 60 Hz display shows, frame by frame.
const play=t=>{const out=[];for(let ms=0;;ms+=1000/HZ){const p=catPoseAt(t,ms);if(!p)return out;out.push(p);}};
const walkNo=p=>Number(p.frame.slice(1));

for(const [vw,size,maxWalk] of [[375,240,3.1],[768,300,3.1],[1280,368,3.6],[1920,400,4.6]]){
 test(`cat walks in from the left edge, greets in the middle and leaves the same way (${vw}px)`,()=>{
  const t=catTimeline({viewportWidth:vw,spriteSize:size,line:CAT_LINE});
  const s=play(t);
  const first=s[0],last=s.at(-1);
  assert.equal(first.frame,'A01');assert.equal(first.leaving,false);
  assert.ok(screenX(first,vw,size)+HALF*size/PX<=0,'starts fully outside the left edge');
  assert.ok(last.leaving&&last.frame.startsWith('A'),'ends walking left');
  assert.ok(screenX(last,vw,size)+HALF*size/PX<=1,'ends fully outside the left edge');
  const speech=s.filter(e=>e.speech);
  assert.ok(speech.length/HZ>=readTicks(CAT_LINE)/24-0.05,'bubble stays long enough to read');
  assert.ok(speech.every(e=>e.x===0&&e.frame.startsWith('D')),'bubble only while sitting in the centre');
  assert.ok(t.walkMs/1000<=maxWalk,`walk in takes ${t.walkMs/1000}s`);
 });

 test(`walk is smooth on a 60 Hz display: no walk drawing skipped, position glides (${vw}px)`,()=>{
  const s=play(catTimeline({viewportWidth:vw,spriteSize:size,line:CAT_LINE}));
  for(const leaving of [false,true]){
   const walk=s.filter(p=>p.leaving===leaving&&p.frame.startsWith('A'));
   const steps=[];
   for(let i=1;i<walk.length;i++){
    const jump=(walkNo(walk[i])-walkNo(walk[i-1])+24)%24;
    assert.ok(jump<=1,`drawing ${walk[i-1].frame} → ${walk[i].frame} skips a drawing`);
    steps.push(Math.abs(walk[i].x-walk[i-1].x));
   }
   const inner=steps.slice(1,-1);
   assert.ok(Math.max(...inner)-Math.min(...inner)<0.01,'moves the same distance every display frame');
  }
 });
}

test('every scheduled frame exists as a WebP file',()=>{
 for(const f of CAT_FRAMES) assert.ok(existsSync(new URL(`../../public/cat-vasily/${f}.webp`,import.meta.url)),f);
 const used=new Set(play(catTimeline({viewportWidth:1280,spriteSize:360,line:CAT_LINE})).map(e=>e.frame));
 for(const f of used) assert.ok(CAT_FRAMES.includes(f),f);
});

test('longer lines stay on screen longer; reduced motion sits still',()=>{
 assert.equal(readTicks('Мяу.'),84);
 assert.ok(readTicks('а'.repeat(200))>84);
 const s=play(catTimeline({viewportWidth:375,spriteSize:240,line:CAT_LINE,still:true}));
 assert.ok(s.every(e=>e.x===0&&!e.leaving));
 assert.ok(s.filter(e=>e.speech).length/HZ>=readTicks(CAT_LINE)/24-0.05);
 assert.ok(walkCycles(1920,200)>walkCycles(375,200));
});

test('the cat comes out on a first visit and after a day away, not between visits within a day',()=>{
 const now=Date.parse('2026-12-20T15:00:00Z'),h=3600_000;
 assert.equal(catIsDue(null,now),true);
 assert.equal(catIsDue(new Date(now-23*h).toISOString(),now),false);
 assert.equal(catIsDue(new Date(now-24*h).toISOString(),now),true);
 assert.equal(catIsDue(new Date(now-5*60_000).toISOString(),now),false);
 assert.equal(catIsDue('garbage',now),true);
 assert.equal(catIsDue(new Date(now).toISOString(),now,true),true,'Preview: every time');
});
