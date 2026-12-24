// Run by .github/workflows/backup.yml.
//   backup  - copy production to a file, check it, upload to Drive, download it back, check again, drop surplus copies
//   check   - download a copy from Drive and check it; writes nothing
//   restore - put a copy from Drive into a new empty database (created by the workflow); never touches production
// Logs are public: only counts, sizes and file names are printed, never rows.
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createClient} from '@libsql/client';
import {assertSame,ChangedWhileReading,copyDatabase,fingerprint,inspect} from './copy-database.mjs';
import {driveClient,sha256OfFile} from './drive.mjs';
import {surplus} from './retention.mjs';

const openFile=path=>createClient({url:pathToFileURL(path).href,intMode:'bigint'});
async function withFile(path,work){const db=openFile(path);try{return await work(db);}finally{db.close();}}
async function withDir(work){
  const dir=mkdtempSync(join(tmpdir(),'iznakurnozh-backup-'));
  try{return await work(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
const mb=bytes=>`${(bytes/1e6).toFixed(1)} MB`;

/** Reads until two passes agree, so an edit made during the copy cannot leave half of itself in it. */
async function snapshot(source,dir){
  for(let attempt=1;attempt<=3;attempt++){
    const path=join(dir,`copy-${attempt}.db`);
    try{
      const read=await withFile(path,target=>copyDatabase(source,target));
      assertSame(read,await withFile(path,fingerprint),'Copy does not match what was read');
      const again=await fingerprint(source);
      try{assertSame(read,again,'');}catch{throw new ChangedWhileReading('(second pass)');}
      return path;
    }catch(error){if(!(error instanceof ChangedWhileReading)||attempt===3)throw error;}
  }
}
async function fetchChecked(drive,copy,dir){
  const path=join(dir,'from-drive.db');
  await drive.download(copy.id,path);
  if(await sha256OfFile(path)!==copy.sha256)throw Error(`${copy.name}: the file on Drive is damaged`);
  return {path,report:await withFile(path,inspect)};
}
async function pick(drive,name){
  const copies=await drive.list();
  const copy=name?copies.find(c=>c.name===name):copies[0];
  if(!copy)throw Error(name?'No copy with this name on Drive':'No copies on Drive yet');
  return copy;
}

export async function backup({source,drive,now=new Date(),log=console.log}){
  return withDir(async dir=>{
    const path=await snapshot(source,dir);
    const {articles,photos,migration}=await withFile(path,inspect);
    const previous=(await drive.list())[0];
    const takenAt=now.toISOString(),name=`iznakurnozh-${takenAt.slice(0,16).replace(':','')}Z.db`;
    const sha256=await sha256OfFile(path);
    const id=await drive.upload(path,{name,takenAt,sha256,articles});
    try{await fetchChecked(drive,{id,name,sha256},dir);}
    catch(error){await drive.remove(id);throw error;} // a bad file must not look like the newest copy
    log(`${name}: ${mb(statSync(path).size)}, ${articles} articles, ${photos} photos, schema ${migration}. Downloaded back from Drive and checked.`);
    // A wiped archive must not push the good copies out.
    if(previous&&articles<previous.articles*0.8)throw Error(`Articles dropped from ${previous.articles} to ${articles}. The new copy is saved, no old copy was deleted. Check the site.`);
    const old=surplus(await drive.list());
    for(const copy of old)await drive.remove(copy.id);
    if(old.length)log(`Old copies deleted: ${old.length}`);
    return {name,articles,photos,deleted:old.map(c=>c.name)};
  });
}
export async function check({drive,name,log=console.log}){
  return withDir(async dir=>{
    const copy=await pick(drive,name),{report}=await fetchChecked(drive,copy,dir);
    log(`${copy.name}: ${mb(copy.size)}, ${report.articles} articles, ${report.photos} photos, schema ${report.migration}. The copy is healthy.`);
    return {name:copy.name,...report};
  });
}
export async function restore({target,drive,name,log=console.log}){
  return withDir(async dir=>{
    const copy=await pick(drive,name),{path,report}=await fetchChecked(drive,copy,dir);
    const written=await withFile(path,file=>copyDatabase(file,target));
    assertSame(written,await fingerprint(target),'Restored database does not match the copy');
    log(`${copy.name} restored: ${report.articles} articles, ${report.photos} photos, every table matches the copy.`);
    return {name:copy.name,...report};
  });
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const task=process.argv[2],name=process.env.BACKUP_NAME||undefined;
  const {GOOGLE_CLIENT_ID:clientId,GOOGLE_CLIENT_SECRET:clientSecret,GOOGLE_REFRESH_TOKEN:refreshToken,BACKUP_DB_URL:url,BACKUP_DB_TOKEN:authToken}=process.env;
  if(!['backup','check','restore'].includes(task))throw Error('task must be backup, check or restore');
  if(!clientId||!clientSecret||!refreshToken)throw Error('Google access is not configured, see docs/backup.md');
  const drive=driveClient({clientId,clientSecret,refreshToken});
  if(task==='check')await check({drive,name});
  else{
    if(!url||!authToken)throw Error('Database URL or token missing');
    const db=createClient({url,authToken,intMode:'bigint'});
    try{if(task==='backup')await backup({source:db,drive});else await restore({target:db,drive,name});}
    finally{db.close();}
  }
}
