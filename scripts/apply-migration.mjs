// Applies one additive migration file to one Turso database, or only inspects it (mode=check).
// Run by .github/workflows/turso-migrate.yml with a short-lived token minted for this run. Prints no secrets.
import {readFileSync,existsSync} from 'node:fs';
import {createClient} from '@libsql/client';
const [,, migration, mode]=process.argv;
const url=process.env.MIGRATE_DB_URL, authToken=process.env.MIGRATE_DB_TOKEN;
if(!/^\d{4}_[a-z0-9_]+$/.test(migration??'')||!existsSync(`db/migrations/${migration}.sql`))throw Error('Unknown migration '+migration);
if(!['check','apply'].includes(mode))throw Error('mode must be check or apply');
if(!url||!authToken)throw Error('Database URL or token missing');
const db=createClient({url,authToken});
const snapshot=async label=>{
  const markers=(await db.execute('SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 3')).rows.map(r=>r.version);
  const tables=Number((await db.execute("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")).rows[0].n);
  const articles=Number((await db.execute('SELECT count(*) n FROM articles')).rows[0].n);
  const rubrics=(await db.execute('SELECT slug,label,sort_order FROM rubrics ORDER BY sort_order')).rows.map(r=>`${r.slug}|${r.label}|${r.sort_order}`);
  console.log(JSON.stringify({label,markers,tables,articles,rubrics},null,1));
  return {markers,articles};
};
const before=await snapshot('before');
const applied=before.markers.includes(migration);
console.log(applied?`${migration} already recorded`:`${migration} not recorded yet`);
if(mode==='apply'&&!applied){
  await db.executeMultiple(readFileSync(`db/migrations/${migration}.sql`,'utf8'));
  const after=await snapshot('after');
  if(!after.markers.includes(migration))throw Error('Marker missing after apply');
  if(after.articles!==before.articles)throw Error('Article count changed');
  console.log('applied '+migration);
}
db.close();
