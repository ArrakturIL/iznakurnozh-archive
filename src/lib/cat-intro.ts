// The welcome performance is sampled by elapsed time, not by refresh rate.
export const CAT_FRAME_PX = 512;
export const CAT_SEEN_KEY = 'iznakurnozh-cat-seen';
export const CAT_AWAY_MS = 24 * 60 * 60 * 1000;
export const CAT_LINE = 'Мнэ-э… Знакомое лицо. Проходите. Я, кажется, даже рад вас видеть.';
export const FADE_PX = 100;
const CYCLE = 1440;
const STRIDE = 224;
const RATE = STRIDE / CYCLE;
const RIGHT = ['A01','A05','A09','A13','A17','A21','A25','A29'];
const LEFT = RIGHT.map(name => 'R' + name.slice(1));
type Phase = 'enter' | 'sit' | 'turn' | 'recognize' | 'speak' | 'rise' | 'exit';

export interface CatPose {
  from: string;
  to: string;
  mix: number;
  x: number;
  blink: number;
  life: number;
  voice: number;
  phase: Phase;
  speech: boolean;
}

export function catIsDue(lastVisit: string | null, now: number, always = false) {
  if (always || lastVisit === null) return true;
  const last = Date.parse(lastVisit);
  return Number.isNaN(last) || now - last >= CAT_AWAY_MS;
}

type Beat = readonly [Phase, string, string, number];
const ACT: readonly Beat[] = [
  ['sit','B01','B03',135],['sit','B03','B05',210],['sit','B05','B08',300],
  ['turn','B08','C02',175],['turn','C02','C04',235],['turn','C04','C05',170],['turn','C05','C06',180],['turn','C06','D05',320],
  ['recognize','D05','D05',680],['speak','D05','D05',4900],
  ['rise','D05','E01',420],['rise','E01','E03',380],['rise','E03','E06',400],
  ['exit','E06','L01',170],['exit','L01','L04',150],['exit','L04','L07',160],
  ['exit','L07','R09',120],
];
const overshoot = 244;
const departPx = 83;
const exitLeadDuration = ACT.slice(-4).reduce((n,b)=>n+b[3],0);

export interface CatTimeline {
  fadeEdge: number | null;
  walkInMs: number;
  actMs: number;
  startX: number;
  endX: number;
  totalMs: number;
}

export function catTimeline({viewportWidth, spriteSize, columnLeft=0}: {
  viewportWidth:number;spriteSize:number;columnLeft?:number;
}): CatTimeline {
  const scale = spriteSize / CAT_FRAME_PX;
  const fadeEdge = columnLeft >= 40 ? (columnLeft-viewportWidth/2)/scale : null;
  const edge = fadeEdge ?? -viewportWidth / (2*scale);
  const cycles = Math.max(1,Math.ceil((-edge+overshoot)/STRIDE));
  const startX = -cycles*STRIDE;
  const endX = edge-overshoot;
  const walkInMs = cycles*CYCLE;
  const actMs = ACT.reduce((n,b)=>n+b[3],0);
  return {fadeEdge,startX,endX,walkInMs,actMs,totalMs:walkInMs+actMs+(-endX-departPx)/RATE};
}

const smooth=(t:number)=>t*t*(3-2*t);
function gait(names:string[], ms:number, final=false) {
  const u = ms / (CYCLE / names.length);
  const i = Math.floor(u)%names.length;
  return {from:names[i],to:final&&i===names.length-1?'B01':names[(i+1)%names.length],mix:u-Math.floor(u)};
}
function blink(t:number, centre:number, width:number) {
  const k = 1-Math.abs(t-centre)/width;
  return k>0 ? smooth(k) : 0;
}
export function catPoseAt(t:CatTimeline, ms:number):CatPose|null {
  if(ms<0||ms>=t.totalMs) return null;
  if(ms<t.walkInMs) {
    return {...gait(RIGHT,ms,ms>t.walkInMs-CYCLE),x:t.startX+ms*RATE,
      phase:'enter',blink:0,life:0,voice:0,speech:false};
  }
  let dt=ms-t.walkInMs;
  let leaving=0;
  for(const [phase,from,to,duration] of ACT) {
    if(dt<duration) {
      const speech=phase==='speak';
      const face=phase==='recognize'||speech;
      const blinkAmount=phase==='recognize'?blink(dt,360,125):speech?Math.max(blink(dt,2160,105),blink(dt,4240,115)):0;
      return {from,to,mix:phase==='exit'?dt/duration:smooth(dt/duration),
        x:phase==='exit'?-departPx*(leaving+dt)/exitLeadDuration:0,
        blink:blinkAmount,life:face?Math.sin(ms*0.0032):0,
        voice:speech&&dt<1450 ? (1-dt/1450)*Math.sin(dt*.018)**2 : 0,phase,speech};
    }
    if(phase==='exit') leaving+=duration;
    dt-=duration;
  }
  return {...gait(LEFT,dt+CYCLE/4),x:-departPx-dt*RATE,phase:'exit',blink:0,life:0,voice:0,speech:false};
}
