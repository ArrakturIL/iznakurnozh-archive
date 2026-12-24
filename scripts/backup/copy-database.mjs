// Copies a whole libSQL/SQLite database into an empty one: schema, rows, then indexes and triggers.
// The same function makes a backup (Turso -> file) and restores it (file -> a new Turso database).
import {createHash} from 'node:crypto';

// Rows nobody needs after a restore and that should not leave production: login sessions, per-IP counters.
// The tables themselves are copied, empty.
export const TRANSIENT=new Set(['sessions','rate_limit_buckets','visit_seen']);
const PAGE_BYTES=2_000_000,PAGE_ROWS=500;
const q=name=>`"${String(name).replaceAll('"','""')}"`;

async function rows(db,sql,args=[]){return (await db.execute({sql,args})).rows;}
async function schema(db){
  return (await rows(db,"SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_litestream_%' AND name NOT LIKE 'libsql_%' ORDER BY rowid"))
    .map(r=>({type:String(r.type),name:String(r.name),sql:String(r.sql)}));
}
const columnsOf=async(db,table)=>(await db.execute(`SELECT * FROM ${q(table)} LIMIT 0`)).columns;

/** Reads a table in pages of about 2 MB, so photos never make one oversized response. Yields {columns,values}. */
async function* pages(db,table,withoutRowid){
  const columns=await columnsOf(db,table);
  const list=columns.map(q).join(',');
  if(withoutRowid){
    const order=columns.map((_,i)=>i+1).join(',');
    for(let offset=0;;offset+=PAGE_ROWS){
      const got=await rows(db,`SELECT ${list} FROM ${q(table)} ORDER BY ${order} LIMIT ${PAGE_ROWS} OFFSET ${offset}`);
      if(got.length)yield {columns,values:got.map(r=>columns.map((_,i)=>r[i]))};
      if(got.length<PAGE_ROWS)return;
    }
  }
  const size=columns.map(c=>`coalesce(length(CAST(${q(c)} AS BLOB)),0)`).join('+');
  const index=await rows(db,`SELECT rowid AS r,${size} AS n FROM ${q(table)} ORDER BY rowid`);
  for(let i=0;i<index.length;){
    let end=i,bytes=0;
    do bytes+=Number(index[end++].n);
    while(end<index.length&&end-i<PAGE_ROWS&&bytes+Number(index[end].n)<=PAGE_BYTES);
    const got=await rows(db,`SELECT rowid,${list} FROM ${q(table)} WHERE rowid BETWEEN ? AND ? ORDER BY rowid`,[index[i].r,index[end-1].r]);
    if(got.length!==end-i)throw new ChangedWhileReading(table);
    yield {columns:['rowid',...columns],values:got.map(r=>[r[0],...columns.map((_,c)=>r[c+1])])};
    i=end;
  }
}
export class ChangedWhileReading extends Error{
  constructor(table){super(`Table ${table} changed while it was being read`);this.name='ChangedWhileReading';}
}

const bytesOf=v=>v instanceof ArrayBuffer?new Uint8Array(v):v;
function feed(hash,values){
  for(const row of values)for(const raw of row){
    const v=bytesOf(raw);
    // The type is part of the digest: 1, '1' and x'31' are different values.
    if(v===null)hash.update('n;');
    else if(v instanceof Uint8Array)hash.update(`b${v.length}:`).update(v);
    else{const s=String(v);hash.update(`${typeof v==='string'?'t':'d'}${Buffer.byteLength(s)}:${s}`);}
  }
}
const isWithoutRowid=sql=>/\)\s*(?:STRICT\s*,\s*)?WITHOUT\s+ROWID/i.test(sql);

/** Row count and content digest of every table. Equal fingerprints = equal data. */
export async function fingerprint(db){
  const out={};
  for(const {type,name,sql} of await schema(db)){
    if(type!=='table')continue;
    const hash=createHash('sha256');let count=0;
    if(!TRANSIENT.has(name))for await(const page of pages(db,name,isWithoutRowid(sql))){feed(hash,page.values);count+=page.values.length;}
    out[name]={rows:count,digest:hash.digest('hex')};
  }
  return out;
}
export function assertSame(expected,actual,what){
  const names=new Set([...Object.keys(expected),...Object.keys(actual)]);
  const bad=[...names].filter(n=>expected[n]?.rows!==actual[n]?.rows||expected[n]?.digest!==actual[n]?.digest);
  if(bad.length)throw Error(`${what}: tables differ: ${bad.join(', ')}`);
}

/** Copies `from` into the empty database `to`; returns the fingerprint of what was read. */
export async function copyDatabase(from,to){
  if((await schema(to)).length)throw Error('Refusing: the target database is not empty');
  const objects=await schema(from),result={};
  const of=type=>objects.filter(o=>o.type===type);
  // migrate() runs a batch with foreign keys off, so table order does not matter.
  await to.migrate(of('table').map(o=>o.sql));
  for(const {name,sql} of of('table')){
    const hash=createHash('sha256');let count=0;
    if(!TRANSIENT.has(name))for await(const {columns,values} of pages(from,name,isWithoutRowid(sql))){
      feed(hash,values);count+=values.length;
      const insert=`INSERT INTO ${q(name)}(${columns.map(q).join(',')}) VALUES(${columns.map(()=>'?').join(',')})`;
      await to.migrate(values.map(args=>({sql:insert,args})));
    }
    result[name]={rows:count,digest:hash.digest('hex')};
  }
  // Triggers come last: they guard new edits and must not fire on rows that are already history.
  for(const type of ['index','view','trigger'])if(of(type).length)await to.migrate(of(type).map(o=>o.sql));
  return result;
}

/** Everything that can be checked in a copy on its own: file health, links between tables, every photo. */
export async function inspect(db){
  const health=await rows(db,'PRAGMA integrity_check');
  if(health.length!==1||String(health[0][0])!=='ok')throw Error('integrity_check failed');
  const orphans=await rows(db,'PRAGMA foreign_key_check');
  if(orphans.length)throw Error(`foreign_key_check: ${orphans.length} broken links in ${[...new Set(orphans.map(r=>String(r[0])))].join(', ')}`);
  let photos=0;
  for(const {id} of await rows(db,'SELECT id FROM media_files')){
    const [photo]=await rows(db,'SELECT sha256,data FROM media_files WHERE id=?',[id]);
    if(createHash('sha256').update(bytesOf(photo.data)).digest('hex')!==photo.sha256)throw Error('A photo does not match its stored hash');
    photos++;
  }
  const [{n}]=await rows(db,'SELECT count(*) AS n FROM articles');
  const [{v}]=await rows(db,'SELECT max(version) AS v FROM schema_migrations');
  return {articles:Number(n),photos,migration:String(v)};
}
