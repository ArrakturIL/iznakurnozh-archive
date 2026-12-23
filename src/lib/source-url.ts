export const FACEBOOK_HOST=/^(?:www\.|m\.|web\.|mbasic\.|touch\.)?facebook\.com$/i;
/** One canonical spelling per Facebook post so the same post is recognised however it was copied. */
export function canonicalSourceUrl(value:string):string{
  const url=new URL(value);
  url.hash='';
  if(FACEBOOK_HOST.test(url.hostname)){
    url.hostname='www.facebook.com';
    const keep=new URLSearchParams();
    for(const key of ['story_fbid','id','fbid'])if(url.searchParams.has(key))keep.set(key,url.searchParams.get(key)!);
    url.search=keep.toString();
    url.pathname=url.pathname.replace(/\/groups\/([^/]+)\/permalink\//i,'/groups/$1/posts/').replace(/\/+$/,'')||'/';
  }
  return url.toString();
}
/** The canonical link, or null when the value is not a link. */
export function sourceUrlKey(value:unknown):string|null{
  if(typeof value!=='string'||!value)return null;
  try{return canonicalSourceUrl(value);}catch{return null;}
}
