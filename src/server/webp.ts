import {MEDIA_MAX_BYTES} from '../lib/media.ts';
export class MediaError extends Error {
  readonly status:number;
  constructor(status:number,message:string){super(message);this.status=status;this.name='MediaError';}
}
const invalid=()=>new MediaError(400,'Допустимо только корректное изображение WebP.');
/** Check RIFF and actual frame headers. Reject EXIF/XMP and animations; permit valid ICC colour profiles, not merely MIME. */
export function inspectWebP(bytes:Uint8Array):{width:number;height:number}{
  if(bytes.byteLength>MEDIA_MAX_BYTES)throw new MediaError(413,'Изображение превышает 1,5 МБ.');
  const b=Buffer.from(bytes);
  if(b.length<20||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||b.readUInt32LE(4)!==b.length-8)throw invalid();
  let frame:{width:number;height:number}|null=null,canvas:{width:number;height:number}|null=null;
  let offset=12,alpha=false,icc=false,flags=0;
  while(offset<b.length){
    if(offset+8>b.length)throw invalid();
    const kind=b.toString('ascii',offset,offset+4),n=b.readUInt32LE(offset+4),start=offset+8,end=start+n;
    if(end+(n&1)>b.length)throw invalid();
    if(kind==='VP8X'){
      if(canvas||offset!==12||n!==10||(b[start]&~0x30)!==0||b[start+1]||b[start+2]||b[start+3])throw invalid();
      flags=b[start];
      canvas={width:1+b.readUIntLE(start+4,3),height:1+b.readUIntLE(start+7,3)};
    }else if(kind==='ICCP'){
      if(!canvas||!(flags&0x20)||icc||frame||alpha||n<128||b.readUInt32BE(start)!==n||b.toString('ascii',start+36,start+40)!=='acsp')throw invalid();
      icc=true;
    }else if(kind==='VP8 '){
      if(frame||n<10||(b[start]&1)!==0||b[start+3]!==0x9d||b[start+4]!==1||b[start+5]!==0x2a)throw invalid();
      frame={width:b.readUInt16LE(start+6)&0x3fff,height:b.readUInt16LE(start+8)&0x3fff};
    }else if(kind==='VP8L'){
      if(frame||n<5||b[start]!==0x2f)throw invalid();
      const bits=b.readUInt32LE(start+1);if((bits>>>29)!==0)throw invalid();
      frame={width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1};
    }else if(kind==='ALPH'&&canvas&&!frame&&!alpha&&n>0){alpha=true;}
    else throw invalid();
    offset=end+(n&1);
  }
  if(Boolean(flags&0x20)!==icc)throw invalid();
  if(!frame||!frame.width||!frame.height||(canvas&&(canvas.width!==frame.width||canvas.height!==frame.height)))throw invalid();
  if(frame.width>2000||frame.height>2000)throw new MediaError(400,'Сторона изображения не должна превышать 2000 пикселей.');
  return frame;
}
export async function readMediaBody(request:Request):Promise<Uint8Array>{
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='image/webp')throw invalid();
  const declared=request.headers.get('content-length');
  if(declared&&(!/^\d+$/.test(declared)||Number(declared)>MEDIA_MAX_BYTES))throw new MediaError(413,'Изображение превышает 1,5 МБ.');
  if(!request.body)throw invalid();
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];
  let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;
    total+=value.byteLength;if(total>MEDIA_MAX_BYTES)throw new MediaError(413,'Изображение превышает 1,5 МБ.');chunks.push(value);
  }}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const bytes=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;
}
