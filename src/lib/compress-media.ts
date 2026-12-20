import {MEDIA_MAX_BYTES} from './media';
const decodeMessage='Этот формат браузер не открыл. Сохраните фото как JPEG и попробуйте снова.';
export async function compressMedia(file:File,maxBytes=MEDIA_MAX_BYTES):Promise<Blob>{
  let image:ImageBitmap|HTMLImageElement;
  let release=()=>{};
  async function fromElement(){
    const url=URL.createObjectURL(file),element=new Image();element.src=url;
    try{await element.decode();release=()=>URL.revokeObjectURL(url);return element;}
    catch{URL.revokeObjectURL(url);throw new Error(decodeMessage);}
  }
  try{
    if(typeof createImageBitmap==='function'){
      try{const bitmap=await createImageBitmap(file);image=bitmap;release=()=>bitmap.close();}
      catch{image=await fromElement();}
    }else image=await fromElement();
    const width=image instanceof HTMLImageElement?image.naturalWidth:image.width;
    const height=image instanceof HTMLImageElement?image.naturalHeight:image.height;
    if(!width||!height)throw new Error(decodeMessage);
    const canvas=document.createElement('canvas');
    let scale=Math.min(1,1600/Math.max(width,height));
    for(let attempt=0;attempt<5;attempt++){
      canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
      const ctx=canvas.getContext('2d');if(!ctx)throw new Error(decodeMessage);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.82,.74,.66,.58,.50,.42]){
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality));
        if(!blob||blob.type!=='image/webp')throw new Error('Браузер не умеет сохранять WebP. Попробуй другой браузер.');
        if(blob.size<=maxBytes)return blob;
      }
      scale*=.8;
    }
    throw new Error('Не удалось сжать изображение до '+Math.floor(maxBytes/1000)+' КБ.');
  }finally{release();}
}
