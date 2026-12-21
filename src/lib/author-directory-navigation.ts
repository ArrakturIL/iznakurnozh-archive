const AUTHOR_RETURN='izna:author-directory-return';
interface DirectoryPlace {dossier:string;source:string;anchor:string;offset:number}
function readPlace():DirectoryPlace|null{
  try{
    const data=JSON.parse(sessionStorage.getItem(AUTHOR_RETURN)??'null');
    if(!data||typeof data.dossier!=='string'||typeof data.source!=='string'||
       typeof data.anchor!=='string'||!/^authors-card-\d+$/.test(data.anchor)||
       typeof data.offset!=='number'||!Number.isFinite(data.offset))return null;
    const source=new URL(data.source,location.origin);
    if(source.origin!==location.origin||source.pathname!=='/authors')return null;
    return data;
  }catch{return null;}
}

/** The browser handles normal Back; this also makes the dossier breadcrumb return to the right card. */
export function rememberAuthorDirectory(link:HTMLAnchorElement,card:HTMLElement):void{
  if(!link.pathname.startsWith('/authors/')||link.origin!==location.origin||!card.id)return;
  try{
    sessionStorage.setItem(AUTHOR_RETURN,JSON.stringify({
      dossier:link.pathname,source:location.pathname+location.search,anchor:card.id,offset:card.getBoundingClientRect().top,
    }));
  }catch{/* Navigation still works if storage is unavailable. */}
}

export function authorDirectoryReturnHref():string|null{
  const data=readPlace();
  return data?.dossier===location.pathname?data.source+'#'+data.anchor:null;
}

/** Restore the same card's position, not an obsolete y-coordinate from a fallback font. */
export function restoreAuthorDirectory(root:HTMLElement,isHistoryReturn:boolean):void{
  const data=readPlace();
  if(!data||data.source!==location.pathname+location.search||
     (!isHistoryReturn&&location.hash!=='#'+data.anchor))return;
  const item=Array.from(root.querySelectorAll<HTMLAnchorElement>('a.author-card'))
    .find(link=>link.pathname===data.dossier)?.closest<HTMLElement>('[data-author-name]');
  if(!item||item.hidden)return;
  const align=()=>{
    if(!root.isConnected||location.pathname+location.search!==data.source)return;
    const delta=item.getBoundingClientRect().top-data.offset;
    if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
  };
  // Astro restores its stored scroll during the swap. Wait for final fonts and
  // avoid overriding a person who has already moved on.
  align();
  const settled=scrollY;
  void document.fonts.ready.then(()=>{if(Math.abs(scrollY-settled)<3)align();});
}
