/**
 * Minimal ZIP reader for the browser (and Node ≥ 18): stored and deflated entries, read through the
 * central directory, inflated with the built-in DecompressionStream. No ZIP64, no encryption.
 */
export interface ZipFile{name:string;data:Uint8Array}
export interface ZipLimits{maxEntries:number;maxTotalBytes:number}
export class ZipError extends Error{constructor(message:string){super(message);this.name='ZipError';}}
const DEFAULT_LIMITS:ZipLimits={maxEntries:500,maxTotalBytes:300_000_000};

async function inflate(data:Uint8Array,expected:number):Promise<Uint8Array>{
  const stream=new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const out=new Uint8Array(await new Response(stream).arrayBuffer());
  if(out.length!==expected)throw new ZipError('Архив повреждён: размер файла не сходится.');
  return out;
}

/** Folders, macOS service files and hidden files are skipped; names keep only the last path part. */
export async function readZip(bytes:Uint8Array,limits:ZipLimits=DEFAULT_LIMITS):Promise<{files:ZipFile[];skipped:string[]}>{
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let eocd=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50){eocd=i;break;}
  if(eocd<0)throw new ZipError('Это не ZIP-архив или он обрезан.');
  const count=view.getUint16(eocd+10,true),cdOffset=view.getUint32(eocd+16,true);
  if(count===0xffff||cdOffset===0xffffffff)throw new ZipError('Архив слишком большой (ZIP64). Раздели его на части.');
  if(count>limits.maxEntries)throw new ZipError(`В архиве больше ${limits.maxEntries} файлов. Раздели его на части.`);
  const files:ZipFile[]=[],skipped:string[]=[];let total=0,p=cdOffset;
  const utf8=new TextDecoder('utf-8'),latin=new TextDecoder('latin1');
  for(let n=0;n<count;n++){
    if(p+46>bytes.length||view.getUint32(p,true)!==0x02014b50)throw new ZipError('Архив повреждён: оглавление не читается.');
    const flags=view.getUint16(p+8,true),method=view.getUint16(p+10,true);
    const compSize=view.getUint32(p+20,true),size=view.getUint32(p+24,true);
    const nameLen=view.getUint16(p+28,true),extraLen=view.getUint16(p+30,true),commentLen=view.getUint16(p+32,true);
    const local=view.getUint32(p+42,true);
    const rawName=bytes.subarray(p+46,p+46+nameLen);
    const path=(flags&0x800?utf8:latin).decode(rawName);
    p+=46+nameLen+extraLen+commentLen;
    const name=path.split(/[\\/]/).pop()??'';
    if(path.endsWith('/')||!name||name.startsWith('.')||/(^|\/)__MACOSX\//.test(path))continue;
    if(flags&0x1){skipped.push(name+': зашифрован');continue;}
    if(compSize===0xffffffff||size===0xffffffff)throw new ZipError('Архив слишком большой (ZIP64). Раздели его на части.');
    total+=size;if(total>limits.maxTotalBytes)throw new ZipError('В архиве слишком много данных. Раздели его на части.');
    if(local+30>bytes.length||view.getUint32(local,true)!==0x04034b50)throw new ZipError('Архив повреждён: файл '+name+' не найден.');
    const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
    const data=bytes.subarray(start,start+compSize);
    if(data.length!==compSize)throw new ZipError('Архив обрезан.');
    if(method===0){if(size!==compSize)throw new ZipError('Архив повреждён.');files.push({name,data:data.slice()});}
    else if(method===8)files.push({name,data:await inflate(data,size)});
    else skipped.push(name+': неподдерживаемое сжатие');
  }
  return {files,skipped};
}
