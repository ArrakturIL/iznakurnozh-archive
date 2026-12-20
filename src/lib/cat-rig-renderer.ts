import {ART_COLUMNS,EDGE_INDEX,MAP_COLUMNS,MAP_SIZE,POSE_INDEX} from './cat-rig-atlas';
import type {CatPose} from './cat-intro';

const SIZE=512;
const ROOT='/cat-vasily-live/';
export interface CatRenderer {
  kind:'mesh'|'canvas';
  draw:(pose:CatPose,edge:number|null)=>void;
  dispose:()=>void;
}
function load(name:string) {
  const img=new Image();
  img.decoding='async';
  img.src=ROOT+name;
  return img.decode().then(()=>img);
}

const vertex=`attribute vec2 a;
varying vec2 loc;
void main(){ loc=vec2(a.x*.5+.5,.5-a.y*.5); gl_Position=vec4(a,0.,1.); }`;
const fragment=`
precision highp float;
varying vec2 loc;
uniform sampler2D art, field;
uniform vec2 artPx, fieldPx, a, b, ab, ba, eyes;
uniform float t, blink, life, voice, edge, moving;
vec2 flowAt(vec2 q,vec2 offset){
  vec2 tex=offset+clamp(q,0.,1.)*63.+.5;
  return (texture2D(field,tex/fieldPx).rg*255.-128.)/512.;
}
vec4 sampleArt(vec2 q,vec2 tile){
  vec4 col=texture2D(art,(tile+clamp(q*512.,.5,511.5))/artPx);
  col.rgb*=col.a;
  return col*step(0.,min(q.x,q.y))*step(max(q.x,q.y),1.);
}
float ellipse(vec2 p,vec2 center,vec2 radius) {
  return 1.-smoothstep(.18,1.,length((p-center)/radius));
}
void main(){
  vec2 p=loc;
  // Tiny rotation of the ears and a weight shift in the ruff and tail.
  float ears=ellipse(p,vec2(.399,.359),vec2(.088,.065))-ellipse(p,vec2(.565,.361),vec2(.082,.065));
  p.x-=life*.013*ears;
  p.y-=voice*.009*ellipse(p,vec2(.485,.533),vec2(.075,.036));
  p.y-=life*(.004*ellipse(p,vec2(.478,.58),vec2(.22,.20))+.015*ellipse(p,vec2(.744,.655),vec2(.126,.10)));
  vec2 p0=p,p1=p;
  if(moving>.5){
    p0-=t*flowAt(p,ab); p1-=(1.-t)*flowAt(p,ba);
    p0=p-t*flowAt(p0,ab); p1=p-(1.-t)*flowAt(p1,ba);
  }
  vec4 color=mix(sampleArt(p0,a),sampleArt(p1,b),t);
  if(blink>0.) color=mix(color,sampleArt(p,eyes),blink);
  float alpha=color.a;
  // Avoid faint duplicate appendages in disoccluded pixels during a turn.
  float coverage=mix(alpha,smoothstep(.19,.84,alpha),moving*4.*t*(1.-t));
  gl_FragColor=vec4(color.rgb/max(.0001,alpha),coverage*smoothstep(edge,edge+100./512.,loc.x));
}`;
function shader(gl:WebGLRenderingContext,type:number,src:string) {
  const s=gl.createShader(type);
  if(!s) throw Error('cat shader allocation');
  gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)??'cat shader');
  return s;
}
function texture(gl:WebGLRenderingContext,img:HTMLImageElement,unit:number) {
  if(Math.max(img.width,img.height)>gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw Error('cat texture too large');
  const tex=gl.createTexture();
  if(!tex) throw Error('cat texture allocation');
  gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  if(gl.getError()!==gl.NO_ERROR) throw Error('cat texture upload');
  return tex;
}

function mesh(gl:WebGLRenderingContext,art:HTMLImageElement,flow:HTMLImageElement):CatRenderer {
  const prog=gl.createProgram();
  if(!prog) throw Error('cat program allocation');
  const vs=shader(gl,gl.VERTEX_SHADER,vertex),fs=shader(gl,gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog)??'cat program');
  gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(prog);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 1,-1, -1,1, 1,1]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  const ab=texture(gl,art,0), fb=texture(gl,flow,1);
  const u=Object.fromEntries(['art','field','artPx','fieldPx','a','b','ab','ba','eyes','t','blink','life','voice','edge','moving']
    .map(name=>[name,gl.getUniformLocation(prog,name)]));
  const tile=(key:string,i:number,cols:number,size:number)=>gl.uniform2f(u[key],(i%cols)*size,Math.floor(i/cols)*size);
  gl.uniform1i(u.art,0);gl.uniform1i(u.field,1);gl.uniform2f(u.artPx,art.width,art.height);gl.uniform2f(u.fieldPx,flow.width,flow.height);
  tile('eyes',POSE_INDEX.eyes,ART_COLUMNS,SIZE);
  return {kind:'mesh',
    draw(p,edge){
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      tile('a',POSE_INDEX[p.from],ART_COLUMNS,SIZE);tile('b',POSE_INDEX[p.to],ART_COLUMNS,SIZE);
      const i=EDGE_INDEX[p.from+'/'+p.to];
      tile('ab',(i??0)*2,MAP_COLUMNS,MAP_SIZE);tile('ba',(i??0)*2+1,MAP_COLUMNS,MAP_SIZE);
      gl.uniform1f(u.moving,i===undefined?0:1);gl.uniform1f(u.t,p.mix);gl.uniform1f(u.blink,p.blink);
      gl.uniform1f(u.life,p.life);gl.uniform1f(u.voice,p.voice);gl.uniform1f(u.edge,edge===null?-1:edge/SIZE);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },
    dispose(){gl.deleteTexture(ab);gl.deleteTexture(fb);gl.deleteBuffer(buffer);gl.deleteProgram(prog);}
  };
}

function canvas2D(canvas:HTMLCanvasElement,art:HTMLImageElement):CatRenderer|undefined {
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const pose=(key:string,alpha:number)=>{
    const i=POSE_INDEX[key], n=canvas.width;
    ctx.globalAlpha=alpha;
    ctx.drawImage(art,(i%ART_COLUMNS)*SIZE,Math.floor(i/ART_COLUMNS)*SIZE,SIZE,SIZE,0,0,n,n);
  };
  return {kind:'canvas',draw(p,edge){
    const n=canvas.width;
    ctx.clearRect(0,0,n,n);ctx.globalCompositeOperation='lighter';
    pose(p.from,1-p.mix);pose(p.to,p.mix);
    ctx.globalCompositeOperation='source-over';
    if(p.blink)pose('eyes',p.blink);
    ctx.globalAlpha=1;
    if(edge!==null){
      const fade=ctx.createLinearGradient(edge/SIZE*n,0,(edge+100)/SIZE*n,0);
      fade.addColorStop(0,'transparent');fade.addColorStop(1,'black');
      ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,n,n);
      ctx.globalCompositeOperation='source-over';
    }
  },dispose(){}};
}
export async function makeCatRenderer(canvas:HTMLCanvasElement,abort:AbortSignal):Promise<CatRenderer|undefined> {
  if(abort.aborted)return;
  const [art,flow]=await Promise.all([load('art.webp'),load('motion.png')]);
  if(abort.aborted)return;
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false});
  if(gl) {
    try {return mesh(gl,art,flow);} catch {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      const fallback=canvas.cloneNode(false) as HTMLCanvasElement;
      canvas.replaceWith(fallback);
      return canvas2D(fallback,art);
    }
  }
  return canvas2D(canvas,art);
}
