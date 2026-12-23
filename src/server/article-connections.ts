/** Links between public articles: posts of the group quoted in a text, and the neighbouring parts of a series. */
import type {Client} from '@libsql/client';
import {addressesIn} from '../lib/article-links.ts';
import {groupPostId} from '../lib/group-post.ts';
import {partMark,seriesNeighbours,type SeriesNeighbours} from '../lib/article-series.ts';
import {publicPredicate} from './public-articles.ts';

/** `posts`: Facebook post id → the article that keeps this post. */
export interface ArticleConnections extends SeriesNeighbours{posts:Map<string,{id:string;title:string}>}

export async function articleConnections(db:Pick<Client,'execute'>,article:{id:string;title:string;body:string}):Promise<ArticleConnections>{
  const wanted=[...new Set(addressesIn(article.body).map(groupPostId).filter((id):id is string=>id!==null))];
  const posts:ArticleConnections['posts']=new Map();
  if(wanted.length){
    const found=await db.execute({
      sql:`SELECT a.id,a.title,a.source_url FROM articles a WHERE ${publicPredicate} AND a.id<>? AND a.source_url IS NOT NULL
        AND EXISTS(SELECT 1 FROM json_each(?) WHERE instr(a.source_url,value)>0) ORDER BY a.published_at,a.id`,
      args:[article.id,JSON.stringify(wanted)],
    });
    for(const row of found.rows){
      const post=groupPostId(String(row.source_url));
      if(post&&wanted.includes(post)&&!posts.has(post))posts.set(post,{id:String(row.id),title:String(row.title)});
    }
  }
  if(!partMark(article.title))return {posts,previous:null,next:null};
  // A claimed post moves to the member's author card while its siblings may stay on the archive one; the signature is kept.
  const siblings=await db.execute({
    sql:`SELECT a.id,a.title FROM articles a JOIN articles own ON own.id=?
      WHERE ${publicPredicate} AND a.id<>own.id AND (a.author_id=own.author_id OR a.attributed_author_name=own.attributed_author_name)`,
    args:[article.id],
  });
  return {posts,...seriesNeighbours(article,siblings.rows.map(row=>({id:String(row.id),title:String(row.title)})))};
}
