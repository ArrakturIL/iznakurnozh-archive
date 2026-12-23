import {postIdFromUrl} from './import-photos.ts';
/** Post id of a Facebook group post address; null for anything else, including a link to one comment. */
export function groupPostId(address:string):string|null{
  let url:URL;
  try{url=new URL(address);}catch{return null;}
  if(!/(?:^|\.)facebook\.com$/i.test(url.hostname)||!/^\/groups\/[^/]+/i.test(url.pathname))return null;
  if(url.searchParams.has('comment_id')||url.searchParams.has('reply_comment_id'))return null;
  return postIdFromUrl(url.pathname)??(url.searchParams.get('view')==='permalink'?/^\d+$/.exec(url.searchParams.get('id')??'')?.[0]??null:null);
}
