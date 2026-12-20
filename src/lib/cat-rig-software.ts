import {ART_COLUMNS,EDGE_INDEX,MAP_COLUMNS,MAP_SIZE,POSE_INDEX} from './cat-rig-atlas';
import type {CatPose} from './cat-intro';
import type {CatRenderer} from './cat-rig-renderer';

const SIZE=512;
const SIDE=192;
const pixel=(x:number,y:number,side:number)=>4*(y*side+x);
const clamp=(x:number,max:number)=>Math.min(max,Math.max(0,x));
const smooth=(x:number)=>{const t=clamp(x,1);return t*t*(3-2*t);};

function reader(img:HTMLImageElement,tile:number,columns:number,side:number) {
  const temp=document.createElement('canvas');
  temp.width=temp.height=side;
  const ctx=temp.getContext('2d',{willReadFrequently:true});
  if(!ctx) throw Error('cat canvas reader');
  return (i:number)=>{
    ctx.clearRect(0,0,side,side);
    ctx.drawImage(img,(i%columns)*tile,Math.floor(i/columns)*tile,tile,tile,0,0,side,side);
    return ctx.getImageData(0,0,side,side).data;
  };
}

export function catSoftware(canvas:HTMLCanvasElement,art:HTMLImageElement,flow:HTMLImageElement):CatRenderer|undefined {
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const raster=document.createElement('canvas');
  raster.width=raster.height=SIDE;
  const stage=raster.getContext('2d',{alpha:true});
  if(!stage)return;
  const out=stage.createImageData(SIDE,SIDE);
  const textures=new Map<number,Uint8ClampedArray>();
  const fields=new Map<number,Uint8ClampedArray>();
  const artTile=reader(art,SIZE,ART_COLUMNS,SIDE), flowTile=reader(flow,MAP_SIZE,MAP_COLUMNS,MAP_SIZE);
  const get=(map:Map<number,Uint8ClampedArray>,i:number,read:(n:number)=>Uint8ClampedArray)=>{
    let data=map.get(i);
    if(!data){data=read(i);map.set(i,data);}
    return data;
  };
  const valid=(x:number,y:number)=>x>=0&&x<SIDE&&y>=0&&y<SIDE;
  const byte=(i:number)=>clamp(i,SIDE-1);
  const normalized=(i:number)=>(i+.5)/SIDE;
  const eyes=()=>get(textures,POSE_INDEX.eyes,artTile);
  return {kind:'canvas',draw(p:CatPose,edge:number|null){
    const a=get(textures,POSE_INDEX[p.from],artTile);
    const b=get(textures,POSE_INDEX[p.to],artTile);
    const id=EDGE_INDEX[p.from+'/'+p.to], t=p.mix;
    const f0=id===undefined?null:get(fields,id*2,flowTile);
    const f1=id===undefined?null:get(fields,id*2+1,flowTile);
    const squint=p.blink>0?eyes():null;
    for(let y=0;y<SIDE;y++) for(let x=0;x<SIDE;x++){
      const m=pixel(Math.floor(x*MAP_SIZE/SIDE),Math.floor(y*MAP_SIZE/SIDE),MAP_SIZE);
      const dst=pixel(x,y,SIDE);
      const x0=Math.round(x-(f0?(f0[m]-128)*t*SIDE/SIZE:0));
      const y0=Math.round(y-(f0?(f0[m+1]-128)*t*SIDE/SIZE:0));
      const x1=Math.round(x-(f1?(f1[m]-128)*(1-t)*SIDE/SIZE:0));
      const y1=Math.round(y-(f1?(f1[m+1]-128)*(1-t)*SIDE/SIZE:0));
      const i=pixel(byte(x0),byte(y0),SIDE),j=pixel(byte(x1),byte(y1),SIDE);
      const blink=squint?p.blink:0;
      const wa=(1-blink)*(1-t)*(valid(x0,y0)?a[i+3]:0);
      const wb=(1-blink)*t*(valid(x1,y1)?b[j+3]:0);
      const wc=(squint?.[dst+3]??0)*blink;
      const sum=wa+wb+wc;
      if(sum<.1){out.data[dst+3]=0;continue;}
      for(let channel=0;channel<3;channel++){
        out.data[dst+channel]=(wa*a[i+channel]+wb*b[j+channel]+wc*(squint?.[dst+channel]??0))/sum;
      }
      const weight=f0?4*t*(1-t):0;
      const alpha=(1-weight)*sum+weight*255*smooth((sum/255-.19)/.65);
      out.data[dst+3]=alpha*(edge===null?1:smooth((normalized(x)*SIZE-edge)/100));
    }
    stage.putImageData(out,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(raster,0,0,canvas.width,canvas.height);
  },dispose(){textures.clear();fields.clear();}};
}
