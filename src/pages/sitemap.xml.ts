import type { APIRoute } from 'astro';
import {database} from '../server/db';
import {listPublishedArticles,publicArchiveEnabled} from '../server/public-articles';
export const prerender=false;
export const GET:APIRoute=async({request})=>{
  const origin=new URL(request.url).origin;
  const urls=['/','/archive','/about','/removal'];
  if(publicArchiveEnabled()){
    try {
      const articles=await listPublishedArticles(database(),100);
      for(const article of articles) urls.push('/archive/p/'+encodeURIComponent(article.id));
    } catch {
      return new Response('Catalogue temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
    }
  }
  const escaped=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const body='<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    urls.map(path=>'<url><loc>'+escaped(origin+path)+'</loc></url>').join('')+'</urlset>';
  return new Response(body,{headers:{
    'Content-Type':'application/xml; charset=utf-8',
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',
  }});
};
