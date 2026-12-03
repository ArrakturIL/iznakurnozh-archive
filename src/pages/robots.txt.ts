import type {APIRoute} from 'astro';
import {publicSiteOrigin} from '../server/public-site-origin';
export const prerender = false;
export const GET: APIRoute = ({request,site}) => {
  const body = process.env.VERCEL_ENV === 'preview'
    ? 'User-agent: *\nDisallow: /\n'
    : 'User-agent: *\nDisallow:\nSitemap: '+new URL('/sitemap.xml',publicSiteOrigin(request,site)).href+'\n';
  return new Response(body,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
};
