/** Remembers which source posts were deleted for good, so that the import does not quietly bring them back. */
import {createHash} from 'node:crypto';
import type {Client} from '@libsql/client';
import {sourceUrlKey} from '../lib/source-url.ts';

type Reader=Pick<Client,'execute'>;
export interface PurgedSource{at:string;reason:string}
const hashOf=(key:string)=>createHash('sha256').update(key).digest('hex');

/** False until migration 0019 is applied: deletion and import then work as before it. */
async function purgedSourcesReady(db:Reader):Promise<boolean>{
  return (await db.execute("SELECT 1 AS t FROM sqlite_master WHERE type='table' AND name='purged_sources' LIMIT 1")).rows.length>0;
}
export async function rememberPurgedSource(db:Reader,sourceUrl:unknown,reason:string):Promise<void>{
  const key=sourceUrlKey(sourceUrl);
  if(!key||!await purgedSourcesReady(db))return;
  await db.execute({sql:`INSERT INTO purged_sources(source_hash,reason) VALUES(?,?)
    ON CONFLICT(source_hash) DO UPDATE SET purged_at=excluded.purged_at,reason=excluded.reason`,args:[hashOf(key),reason]});
}
export async function forgetPurgedSource(db:Reader,sourceUrl:string):Promise<void>{
  const key=sourceUrlKey(sourceUrl);
  if(key)await db.execute({sql:'DELETE FROM purged_sources WHERE source_hash=?',args:[hashOf(key)]});
}
/** Looks a link up among the deleted posts. */
export async function purgedSourceLookup(db:Reader):Promise<(sourceUrl:string)=>PurgedSource|null>{
  if(!await purgedSourcesReady(db))return ()=>null;
  const rows=(await db.execute('SELECT source_hash,purged_at,reason FROM purged_sources')).rows;
  const known=new Map(rows.map(r=>[String(r.source_hash),{at:String(r.purged_at),reason:String(r.reason)}]));
  return sourceUrl=>{const key=sourceUrlKey(sourceUrl);return key?known.get(hashOf(key))??null:null;};
}
