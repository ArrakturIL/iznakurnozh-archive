// Explicit one-shot probe for B, uses existing Preview build env, never production.
import {createClient} from '@libsql/client';
import {randomBytes,createHash,randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';

const branch='gpt/article-media';
if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!==branch){
  console.log('MEDIA_PROBE skipped: not the dedicated Preview branch');
  process.exit(0);
}
const configured=process.env.TURSO_DATABASE_URL;
const token=process.env.TURSO_AUTH_TOKEN;
const url=new URL((configured??'').replace(/^libsql:/,'https:'));
if(url.protocol!=='https:'||url.hostname!=='iznakurnozh-preview-test-arrakturil.aws-eu-west-1.turso.io'||
   url.username||url.password||url.search||url.hash||!token){
  throw new Error('MEDIA_PROBE refused: isolated Preview endpoint or credentials missing');
}
const db=createClient({url:url.href,authToken:token});
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const sizes=[500_000,1_500_000,3_000_000];
const passed=[];
try {
  // Do not touch any app table. Each write transaction creates a private probe table
  // and rolls back the table and row even if a size fails. Explicit DELETE on success.
  for(const size of sizes){
    const data=randomBytes(size),id=randomUUID();
    let tx;
    const started=performance.now();
    let result;
    try {
      tx=await db.transaction('write');
      await tx.execute('CREATE TABLE media_size_probe_once(id TEXT PRIMARY KEY,data BLOB NOT NULL)');
      const before=performance.now();
      await tx.execute({sql:'INSERT INTO media_size_probe_once(id,data) VALUES(?,?)',args:[id,data]});
      const read=await tx.execute({sql:'SELECT data FROM media_size_probe_once WHERE id=?',args:[id]});
      const actual=read.rows[0]?.data;
      if(!(actual instanceof ArrayBuffer || ArrayBuffer.isView(actual)))throw new Error('NON_BLOB');
      const bytes=Buffer.from(actual);
      if(bytes.length!==size||digest(bytes)!==digest(data))throw new Error('MISMATCH');
      const roundtripMs=Math.round(performance.now()-before);
      await tx.execute({sql:'DELETE FROM media_size_probe_once WHERE id=?',args:[id]});
      passed.push(size);
      result={size,result:'ok',roundtripMs,cleanup:'row deleted; transaction rolled back'};
    } catch(error){
      // No exception message or auth material in build logs.
      result={size,result:'error',code:String(error?.code??error?.name??'unknown').replace(/[^A-Za-z0-9_-]/g,'').slice(0,80),roundtripMs:Math.round(performance.now()-started)};
    } finally{
      if(tx)await tx.rollback();
    }
    console.log('MEDIA_PROBE '+JSON.stringify(result));
  }
  const check=await db.execute("SELECT count(*) AS n FROM sqlite_master WHERE name='media_size_probe_once'");
  if(Number(check.rows[0].n)!==0)throw new Error('MEDIA_PROBE cleanup not verified');
  const max=passed.length?Math.min(1_500_000,Math.max(...passed)):0;
  console.log('MEDIA_PROBE '+JSON.stringify({cleanup:'no probe table remains',mediaMaxBytes:max}));
  if(max===0)throw new Error('MEDIA_PROBE no size passed');
} finally {db.close();}
