// Minimal Google Drive client for backups. OAuth scope drive.file: it sees only the files it created itself.
// Error messages carry the HTTP status and Google's reason code only: Actions logs of this repo are public.
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream,statSync} from 'node:fs';
import {open} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {setTimeout as sleep} from 'node:timers/promises';

const FOLDER='Изнакурнож: бэкапы';
const APP='iznakurnozh-backup';
const CHUNK=8*1024*1024; // Drive wants multiples of 256 KB

export async function sha256OfFile(path){
  const hash=createHash('sha256');
  for await(const part of createReadStream(path))hash.update(part);
  return hash.digest('hex');
}

export function driveClient({clientId,clientSecret,refreshToken,api='https://www.googleapis.com',oauth='https://oauth2.googleapis.com',retryMs=2000}){
  let access;
  const reason=async res=>{
    const body=await res.json().catch(()=>null);
    const code=typeof body?.error==='string'?body.error:body?.error?.errors?.[0]?.reason;
    return `${res.status}${/^[a-zA-Z_]{1,40}$/.test(code??'')?` ${code}`:''}`;
  };
  async function token(){
    if(access&&access.until>Date.now())return access.value;
    const res=await fetch(`${oauth}/token`,{method:'POST',signal:AbortSignal.timeout(30_000),
      body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'})});
    if(!res.ok)throw Error(`Google refused the saved access (${await reason(res)}). See docs/backup.md, «Доступ пропал»`);
    const body=await res.json();
    access={value:body.access_token,until:Date.now()+(Number(body.expires_in)-120)*1000};
    return access.value;
  }
  /** Retries network failures, 429 and 5xx. `ok` lists statuses that are not errors for this call. */
  async function call(what,url,{ok=[],...init}={}){
    for(let attempt=1;;attempt++){
      let res,failure;
      try{res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(300_000),...init,headers:{...init.headers,Authorization:`Bearer ${await token()}`}});}
      catch(error){if(!(error instanceof TypeError)&&error?.name!=='TimeoutError')throw error;failure='network';}
      if(res&&(res.ok||ok.includes(res.status)))return res;
      failure??=await reason(res);
      if(attempt===4||res&&res.status!==429&&res.status<500)throw Error(`Drive: ${what} failed (${failure})`);
      await sleep(retryMs*2**(attempt-1));
    }
  }
  const json=async(...args)=>(await call(...args)).json();
  const query=params=>`${api}/drive/v3/files?${new URLSearchParams(params)}`;

  async function folder(){
    const q=`appProperties has { key='app' and value='${APP}' } and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const {files}=await json('folder lookup',query({q,fields:'files(id)',orderBy:'createdTime'}));
    if(files.length)return files[0].id;
    return (await json('folder creation',query({fields:'id'}),{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:FOLDER,mimeType:'application/vnd.google-apps.folder',appProperties:{app:APP}})})).id;
  }
  return {
    /** Finished copies, newest first. */
    async list(){
      const parent=await folder(),out=[];let pageToken='';
      do{
        const page=await json('listing',query({q:`'${parent}' in parents and appProperties has { key='app' and value='${APP}' } and trashed=false`,
          fields:'nextPageToken,files(id,name,size,appProperties)',pageSize:'100',...(pageToken&&{pageToken})}));
        out.push(...page.files);pageToken=page.nextPageToken;
      }while(pageToken);
      return out.map(f=>({id:f.id,name:f.name,size:Number(f.size),takenAt:f.appProperties.takenAt,sha256:f.appProperties.sha256,articles:Number(f.appProperties.articles)}))
        .filter(f=>!Number.isNaN(Date.parse(f.takenAt))).sort((a,b)=>b.takenAt.localeCompare(a.takenAt));
    },
    async upload(path,{name,takenAt,sha256,articles}){
      const total=statSync(path).size,parent=await folder();
      const session=(await call('upload start',`${api}/upload/drive/v3/files?uploadType=resumable&fields=id`,{method:'POST',
        headers:{'Content-Type':'application/json','X-Upload-Content-Type':'application/vnd.sqlite3','X-Upload-Content-Length':String(total)},
        body:JSON.stringify({name,parents:[parent],appProperties:{app:APP,takenAt,sha256,articles:String(articles)}})})).headers.get('location');
      if(!session)throw Error('Drive: upload start failed (no session)');
      const file=await open(path);
      try{
        for(let start=0;;){
          const part=Buffer.alloc(Math.min(CHUNK,total-start));
          await file.read(part,0,part.length,start);
          const res=await call('upload',session,{method:'PUT',body:part,ok:[308],headers:{'Content-Range':`bytes ${start}-${start+part.length-1}/${total}`}});
          if(res.status!==308)return (await res.json()).id;
          // 308 = send more, from the byte Drive names; without Range it has stored nothing yet.
          const stored=/-(\d+)$/.exec(res.headers.get('range')??'');
          const next=stored?Number(stored[1])+1:0;
          if(next<=start)throw Error('Drive: upload failed (no progress)');
          start=next;
        }
      }finally{await file.close();}
    },
    async download(id,path){
      const res=await call('download',`${api}/drive/v3/files/${encodeURIComponent(id)}?alt=media`);
      await pipeline(Readable.fromWeb(res.body),createWriteStream(path));
    },
    async remove(id){await call('removal',`${api}/drive/v3/files/${encodeURIComponent(id)}`,{method:'DELETE',ok:[404]});},
  };
}
