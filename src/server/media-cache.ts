/** @vercel/functions is an existing dependency of the Vercel adapter. */
export async function purgeArticleMediaCache(articleId:string){
  if(process.env.VERCEL!=='1')return;
  try{
    const {dangerouslyDeleteByTag}=await import('@vercel/functions');
    await dangerouslyDeleteByTag(['article-'+articleId,'media-overflow'],{revalidationDeadlineSeconds:0});
  }catch{console.error('Article media CDN purge failed; origin denies guests, cached TTL remains.');}
}
