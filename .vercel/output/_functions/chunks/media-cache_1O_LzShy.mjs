async function purgeArticleMediaCache(articleId) {
  if (process.env.VERCEL !== "1") return;
  try {
    const { dangerouslyDeleteByTag } = await import('@vercel/functions');
    await dangerouslyDeleteByTag(["article-" + articleId, "media-overflow"], { revalidationDeadlineSeconds: 0 });
  } catch {
    console.error("Article media CDN purge failed; origin denies guests, cached TTL remains.");
  }
}

export { purgeArticleMediaCache as p };
