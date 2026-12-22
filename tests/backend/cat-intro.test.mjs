import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {CAT_LINE,catIsDue,catPoseAt,catTimeline} from '../../src/lib/cat-intro.ts';
import {EDGE_INDEX,POSE_INDEX} from '../../src/lib/cat-rig-atlas.ts';

for(const [viewportWidth,spriteSize,columnLeft] of [[375,240,16],[768,300,32],[1280,368,120],[1920,400,424]]) {
  test(`the continuous pose schedule covers the whole performance (${viewportWidth}px)`,()=>{
    const timeline=catTimeline({viewportWidth,spriteSize,columnLeft});
    const edge=timeline.fadeEdge??-viewportWidth*512/(2*spriteSize);
    assert.ok(timeline.startX+240<=edge);
    assert.ok(timeline.endX+240<=edge);
    const phases=new Set();
    let speech=0;
    for(let ms=0;ms<timeline.totalMs;ms+=5) {
      const p=catPoseAt(timeline,ms);
      phases.add(p.phase);
      assert.ok(Object.hasOwn(POSE_INDEX,p.from)&&Object.hasOwn(POSE_INDEX,p.to));
      if(p.from!==p.to)assert.ok(Object.hasOwn(EDGE_INDEX,`${p.from}/${p.to}`),`${p.from}/${p.to}`);
      if(p.speech){assert.equal(p.x,0);assert.equal(p.from,'D05');speech+=5;}
    }
    assert.deepEqual([...phases],['enter','sit','turn','recognize','speak','rise','exit']);
    assert.ok(speech>=CAT_LINE.length/14*1000);
    assert.equal(catPoseAt(timeline,timeline.totalMs),null);
  });
}
test('moving texture and stage both interpolate between refresh times',()=>{
  const t=catTimeline({viewportWidth:375,spriteSize:240});
  const a=catPoseAt(t,42),b=catPoseAt(t,50),c=catPoseAt(t,58);
  assert.notEqual(a.mix,b.mix);
  assert.ok(Math.abs((b.x-a.x)-(c.x-b.x))<0.0001);
});
test('production is first visit or 24 hours away, Preview is always',()=>{
  const now=Date.parse('2026-12-20T15:00:00Z'),h=3600_000;
  assert.equal(catIsDue(null,now),true);
  assert.equal(catIsDue(new Date(now-23*h).toISOString(),now),false);
  assert.equal(catIsDue(new Date(now-24*h).toISOString(),now),true);
  assert.equal(catIsDue(new Date(now).toISOString(),now,true),true);
});
test('the complete animation art fits under the one-megabyte target',()=>{
  const size=['art.webp','motion.png'].reduce((n,path)=>n+statSync(new URL(`../../public/cat-vasily-live/${path}`,import.meta.url)).size,0);
  assert.ok(size<1_000_000,`${size} bytes`);
});
