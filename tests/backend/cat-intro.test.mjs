import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {CAT_FRAMES,CAT_LINE,FADE_PX,WALK_DX,WALK_MS,catIsDue,catPoseAt,catTimeline,readTicks} from '../../src/lib/cat-intro.ts';

const PX=512,HALF=240,HZ=60;
const screenX=(pose,vw,size)=>vw/2+pose.x*size/PX;
// What a 60 Hz display shows, frame by frame.
const play=t=>{const out=[];for(let ms=0;;ms+=1000/HZ){const p=catPoseAt(t,ms);if(!p)return out;out.push(p);}};
const walkNo=p=>Number(p.frame.slice(1));

for(const [vw,size] of [[375,240],[768,300],[1280,368],[1920,400]]){
 test(`cat walks in from the left edge, greets in the middle and leaves the same way (${vw}px)`,()=>{
  const s=play(catTimeline({viewportWidth:vw,spriteSize:size,line:CAT_LINE}));
  const first=s[0],last=s.at(-1);
  assert.equal(first.frame,'A01');assert.equal(first.mirror,false);
  assert.ok(screenX(first,vw,size)+HALF*size/PX<=0,'starts fully outside the left edge');
  assert.ok(last.mirror&&last.frame.startsWith('A'),'ends walking left');
  assert.ok(screenX(last,vw,size)+HALF*size/PX<=0,'ends fully outside the left edge');
  const sitting=s.findIndex(p=>p.frame==='B01');
  assert.equal(s[sitting].frame,'B01','walk in ends on the stop pose (stop/A32 = B01)');
  assert.equal(s[sitting-1].frame,'A31');
  assert.equal(s[sitting].x,0,'and lands in the centre');
  const b02=s.findIndex(p=>p.frame==='B02');
  assert.ok(s.slice(sitting,b02).every(p=>p.frame==='B01'),'then straight to B02');
  assert.ok((b02-sitting)/HZ<=0.05,'stop pose is not held longer than one walk drawing');
  const leave=s.findIndex(p=>p.frame==='L01');
  assert.equal(s[leave-1].frame,'E06','E07 is replaced by L01');
  const speech=s.filter(e=>e.speech);
  assert.ok(speech.length/HZ>=readTicks(CAT_LINE)/24-0.05,'bubble stays long enough to read');
  assert.ok(speech.every(e=>e.x===0&&e.frame.startsWith('D')),'bubble only while sitting in the centre');
 });

 test(`walk keeps paws on the floor: one drawing per 45 ms, ${WALK_DX} px per drawing, nothing skipped (${vw}px)`,()=>{
  const s=play(catTimeline({viewportWidth:vw,spriteSize:size,line:CAT_LINE}));
  for(const mirror of [false,true]){
   const walk=s.filter(p=>p.mirror===mirror&&p.frame.startsWith('A')).concat(mirror?[]:s.filter(p=>p.frame==='B01'&&p.x===0).map(p=>({...p,frame:'A32'})));
   for(let i=1;i<walk.length;i++){
    const a=walk[i-1],b=walk[i];
    if(a.frame===b.frame){assert.equal(b.x,a.x,'position changes only together with the drawing');continue;}
    assert.equal((walkNo(b)-walkNo(a)+32)%32,1,`${a.frame} → ${b.frame} skips a drawing`);
    assert.equal(Math.abs(b.x-a.x),WALK_DX,'moves exactly one drawing step');
   }
  }
  // No speed-up: one walk drawing lasts 45 ms on every screen.
  const t=catTimeline({viewportWidth:vw,spriteSize:size,line:CAT_LINE});
  assert.equal(t.walkInMs,t.walkInDrawings*WALK_MS);
 });
}

test('departure: L01–L07 then the mirrored walk from A08, no jump',()=>{
 const s=play(catTimeline({viewportWidth:1280,spriteSize:368,line:CAT_LINE}));
 const i=s.findIndex(p=>p.mirror);
 assert.equal(s[i].frame,'A08');assert.equal(s[i-1].frame,'L07');
 assert.ok(Math.abs(s[i].x-s[i-1].x)<=12);
});

test('every scheduled frame exists as a WebP file',()=>{
 for(const f of CAT_FRAMES) assert.ok(existsSync(new URL(`../../public/cat-vasily/${f}.webp`,import.meta.url)),f);
 const used=new Set(play(catTimeline({viewportWidth:1280,spriteSize:360,line:CAT_LINE})).map(e=>e.frame));
 for(const f of used) assert.ok(CAT_FRAMES.includes(f),f);
});

test('longer lines stay on screen longer; reduced motion sits still',()=>{
 assert.equal(readTicks('Мяу.'),84);
 assert.ok(readTicks('а'.repeat(200))>84);
 const s=play(catTimeline({viewportWidth:375,spriteSize:240,line:CAT_LINE,still:true}));
 assert.ok(s.every(e=>e.x===0&&!e.mirror));
 assert.ok(s.filter(e=>e.speech).length/HZ>=readTicks(CAT_LINE)/24-0.05);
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

test('wide screens: the cat comes out from behind the text column, fades in, and the clip is short',()=>{
 for(const [vw,size,column] of [[1280,368,104],[1440,400,184],[1920,400,424]]){
  const t=catTimeline({viewportWidth:vw,spriteSize:size,line:CAT_LINE,columnLeft:column});
  assert.notEqual(t.fadeEdge,null);
  assert.ok(vw/2+t.fadeEdge*size/PX>=column,'fade edge is inside the column, not in the empty margin');
  const s=play(t);
  assert.ok(s[0].x+180<=t.fadeEdge,'starts fully hidden behind the edge');
  assert.ok(s.at(-1).x+240<=t.fadeEdge+WALK_DX,'leaves fully behind the edge');
  assert.ok(-234>=t.fadeEdge+FADE_PX,'the cat in the centre (walking bbox 22–433, sitting wider than 43) is never faded');
  assert.ok(t.walkInMs<=4400,`walk in ${t.walkInMs} ms`);
  assert.ok(t.totalMs<=17000,`whole clip ${t.totalMs} ms`);
 }
 const phone=catTimeline({viewportWidth:375,spriteSize:240,line:CAT_LINE,columnLeft:16});
 assert.equal(phone.fadeEdge,null,'phones keep the screen edge');
 assert.equal(phone.walkInDrawings,catTimeline({viewportWidth:375,spriteSize:240,line:CAT_LINE}).walkInDrawings);
});
