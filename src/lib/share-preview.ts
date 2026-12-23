import {excerptText,withoutRepeatedTitle} from './excerpt.ts';
import {figureAlt,mediaUrl,referencedMedia,resolveMediaRef,type MediaItem} from './media.ts';

export const SITE_NAME='Изнакурнож';
export interface ShareImage {path:string;width:number;height:number;alt:string;type:string}
export interface SharePreview {type?:'website'|'article';image?:ShareImage}
/** Shown for every page without its own photo; rendered by scripts/render-share-image.mjs. */
export const DEFAULT_SHARE_IMAGE:ShareImage={
  path:'/share-preview.png',width:1200,height:630,type:'image/png',
  alt:'Избушка на курьих ножках и надпись «Изнакурнож. Архив текстов»',
};
/** Facebook ignores pictures smaller than 200×200. */
const MIN_SIDE=200;

/** The site name goes in its own tag, so the card's title does not repeat it. */
export const shareTitle=(title:string)=>title.replace(/ — Изнакурнож$/u,'');

/**
 * Card of a published article: the author, the start of the text and the first photo the text shows.
 * `media` must be the public list, so a photo nobody can open is never offered.
 */
export function articlePreview(article:{title:string;author:string;body:string},media:readonly MediaItem[]):{description:string;preview:SharePreview}{
  const author=article.author.trim(),text=excerptText(withoutRepeatedTitle(article.title,article.body),200);
  const shown=referencedMedia(article.body).map(ref=>resolveMediaRef(ref,media));
  const photo=shown.find(item=>item&&Math.min(item.width,item.height)>=MIN_SIDE);
  return {
    description:[author&&author+(/[.!?…]$/u.test(author)?'':'.'),text].filter(Boolean).join(' '),
    preview:{type:'article',image:photo&&{
      path:mediaUrl(photo.sha256),width:photo.width,height:photo.height,type:'image/webp',
      alt:figureAlt(photo,shown.filter(Boolean).indexOf(photo)+1,article.title),
    }},
  };
}
