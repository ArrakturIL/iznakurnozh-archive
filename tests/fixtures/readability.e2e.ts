// Owner request 2026-12-21: an administrator with low vision and astigmatism could not read the small print.
// Every page has to stay readable: no tiny text, one typeface per line, no broken words, no clipped edges.
import {expect,test,type Browser,type Page} from '@playwright/test';

const origin='https://localhost:4322';
const article='00000000-0000-4000-8000-000000000011';
const session={
 guest:undefined,
 author:process.env.STAMP_TEST_SESSION,
 owner:process.env.PRESENCE_TEST_OWNER_SESSION,
 moderator:process.env.PAGE_TEST_MOD_SESSION,
};
type Role=keyof typeof session;
const pages:Record<Role,string[]>={
 guest:['/','/archive','/archive/p/'+article,'/authors','/authors/stamp-test','/about','/contact','/login','/register','/removal','/removal/appeal','/nope'],
 author:['/cabinet','/cabinet/new','/cabinet/articles/'+article,'/cabinet/profile','/cabinet/group-posts'],
 moderator:['/cabinet/moderation'],
 owner:['/cabinet/admin','/cabinet/users','/cabinet/audit','/cabinet/tech','/cabinet/inbox','/cabinet/import','/cabinet/removals','/cabinet/appeals','/cabinet/pages','/cabinet/pages/about'],
};
async function open(browser:Browser,role:Role,width:number){
 const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:true,reducedMotion:'reduce',deviceScaleFactor:1});
 if(session[role])await context.addCookies([{name:'__Host-izna_session',value:session[role]!,url:origin,secure:true,httpOnly:true}]);
 return {context,page:await context.newPage()};
}
const visit=async(page:Page,path:string)=>{
 await page.goto(origin+path);
 // Layout only: the welcome cat and the Astro dev toolbar float above the page.
 await page.addStyleTag({content:'.cat-intro,astro-dev-toolbar{display:none!important}'});
};

for(const role of Object.keys(pages) as Role[])for(const width of [320,375,768,1280]){
 test(`readable text and whole layout: ${role} ${width}px`,async({browser})=>{
  test.setTimeout(120_000);
  const {context,page}=await open(browser,role,width);
  for(const path of pages[role]){
   await visit(page,path);
   const found=await page.evaluate(()=>{
    // Capitals in narrow menu tabs may be 12px, the decorative stamp letters and folder numbers too.
    const compact='.site-header .nav__item,.cabinet-folders__tab,.cabinet-folders__index,.profile-stamp__letters,.inbox-dot';
    const small=new Set<string>();
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
     const element=walker.currentNode.parentElement!;
     if(!walker.currentNode.textContent?.trim()||!element.checkVisibility()||element.closest('script,style,svg'))continue;
     const size=parseFloat(getComputedStyle(element).fontSize);
     if(size<(element.closest(compact)?12:14))small.add(size+'px '+element.className+': '+walker.currentNode.textContent.trim().slice(0,30));
    }
    const scrolled=[...document.querySelectorAll('.cabinet-table-wrap')].filter(box=>box.scrollWidth>box.clientWidth+1).length;
    return {small:[...small],overflow:document.documentElement.scrollWidth-innerWidth,scrolled};
   });
   expect.soft(found,path).toEqual({small:[],overflow:0,scrolled:0});
  }
  await context.close();
 });
}

// Text size button (owner request 2026-12-25): the larger steps must not push anything off the screen, cut or break words. Step 0 is the usual size.
for(const role of Object.keys(pages) as Role[])for(const width of [320,375,768,1280])for(const step of ['0','1','2']){
 test(`text size fits: ${role} ${width}px step ${step}`,async({browser,browserName})=>{
  test.skip(browserName!=='chromium');
  test.setTimeout(120_000);
  const {context,page}=await open(browser,role,width);
  await context.addInitScript(value=>localStorage.setItem('iznakurnozh-text-size',value),step);
  for(const path of pages[role]){
   await visit(page,path);
   await page.evaluate(()=>document.fonts.ready);
   if(process.env.TEXT_SIZE_SHOTS)await page.screenshot({path:`${process.env.TEXT_SIZE_SHOTS}/${role}${path.replaceAll('/','_')}-${width}-${step}.jpg`,type:'jpeg',quality:60,fullPage:true,scale:'css',animations:'disabled'});
   const found=await page.evaluate(()=>{
    const cut=new Set<string>();
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
     const element=walker.currentNode.parentElement!;
     if(!walker.currentNode.textContent?.trim()||!element.checkVisibility({visibilityProperty:true,opacityProperty:true})||element.closest('script,style,svg,select,.visually-hidden,.skip-link,.profile-stamp,[style*="-10000px"],.aldan-tech__accessible-title'))continue;
     const range=document.createRange();range.selectNodeContents(walker.currentNode);
     const text=range.getBoundingClientRect();
     const name=walker.currentNode.textContent.trim().slice(0,30)+' | '+element.className;
     if(text.width<2)continue;
     if(text.right>innerWidth+1||text.left<-1)cut.add('off screen: '+name);
     for(const [word] of walker.currentNode.textContent.matchAll(/[\p{L}]{2,}/gu)){
      const at=walker.currentNode.textContent.indexOf(word);
      range.setStart(walker.currentNode,at);range.setEnd(walker.currentNode,at+word.length);
      const tops=[...range.getClientRects()].map(rect=>rect.top);
      if(Math.max(...tops)-Math.min(...tops)>4)cut.add('broken word: '+word+' | '+element.className);
     }
     // Every box around the text that has a border or clips its content has to hold it.
     for(let box:HTMLElement|null=element;box&&box!==document.body;box=box.parentElement){
      const style=getComputedStyle(box);
      if(style.display==='inline'||(style.borderRightWidth==='0px'&&style.overflowX==='visible'))continue;
      const edge=box.getBoundingClientRect();
      if(text.right>edge.right+1||text.left<edge.left-1||text.bottom>edge.bottom+3&&style.overflowY!=='auto'){cut.add('out of box: '+name);break;}
     }
    }
    // The logo and the settings button share a row.
    const logo=document.querySelector('.brand__name'),buttons=document.querySelector('.site-header__settings');
    if(logo&&buttons){
     const range=document.createRange();range.selectNodeContents(logo);
     if(range.getBoundingClientRect().right>buttons.getBoundingClientRect().left-4)cut.add('logo under the button');
    }
    return {cut:[...cut],overflow:document.documentElement.scrollWidth-innerWidth};
   });
   expect.soft(found,path).toEqual({cut:[],overflow:0});
  }
  await context.close();
 });
}

test('digits, Latin letters and punctuation use the site typefaces',async({browser})=>{
 const {context,page}=await open(browser,'guest',1280);
 await visit(page,'/');
 // Text covered by the site font has one width whatever the fallback is; uncovered glyphs take the fallback's width.
 const borrowed=await page.evaluate(async()=>{
  const context=document.createElement('canvas').getContext('2d')!,out:string[]=[];
  for(const [style,family] of [['400','PT Serif'],['700','PT Serif'],['italic 400','PT Serif'],['400','PT Mono'],['500','Oswald']])
   for(const sample of ['Tiina Orasmae','2026','«»—.,:()']){
    await document.fonts.load(`${style} 40px "${family}"`,sample);
    const widths=['serif','monospace'].map(fallback=>{context.font=`${style} 40px "${family}", ${fallback}`;return context.measureText(sample).width;});
    if(Math.abs(widths[0]-widths[1])>.01)out.push(`${style} ${family}: ${sample}`);
   }
  return out;
 });
 expect(borrowed).toEqual([]);
 await context.close();
});

test('status tabs and menu tabs keep whole words',async({browser})=>{
 for(const [role,path,selector] of [['author','/cabinet','.cabinet-tabs .ui-folder-tab'],['owner','/cabinet/users','.cabinet-folders__tab .cabinet-folders__label']] as const)for(const width of [320,375]){
  const {context,page}=await open(browser,role,width);
  await visit(page,path);
  const lines=await page.locator(selector).evaluateAll(tabs=>tabs.map(tab=>{
   const range=document.createRange();range.selectNodeContents(tab);
   const height=parseFloat(getComputedStyle(tab).fontSize)*1.9;
   return range.getBoundingClientRect().height<=height;
  }));
  expect(lines.length).toBeGreaterThan(1);
  expect(lines,`${path} ${width}px`).not.toContain(false);
  await context.close();
 }
});

test('header buttons share one height and keep a margin from the screen edge',async({browser})=>{
 for(const width of [375,768,1024,1150,1280]){
  const {context,page}=await open(browser,'guest',width);
  await visit(page,'/');
  const boxes=await page.locator('.site-header .nav__item').evaluateAll(items=>items.map(item=>{const box=item.getBoundingClientRect();return {top:box.top,height:box.height,left:box.left};}));
  for(const box of boxes){expect(box.top).toBeCloseTo(boxes[0].top,0);expect(box.height).toBeCloseTo(boxes[0].height,0);}
  const edges=await page.locator('.site-header__settings').evaluate(node=>innerWidth-node.getBoundingClientRect().right);
  expect(edges,`${width}px right`).toBeGreaterThanOrEqual(15);
  const footer=await page.locator('.site-footer > span').first().evaluate(node=>node.getBoundingClientRect().left);
  expect(footer,`${width}px footer`).toBeGreaterThanOrEqual(15);
  await context.close();
 }
});

test('buttons line up with the content above them',async({browser})=>{
 const {context,page}=await open(browser,'owner',375);
 await visit(page,'/cabinet/pages/about');
 const body=(await page.getByLabel(/^Текст/).boundingBox())!,save=(await page.getByRole('button',{name:'Сохранить страницу'}).boundingBox())!;
 expect(save.x).toBeCloseTo(body.x,0);
 expect(save.width).toBeCloseTo(body.width,0);
 await context.close();
});

test('the overview shows the same action time as the journal',async({browser})=>{
 const {context,page}=await open(browser,'owner',1280);
 await visit(page,'/cabinet/audit');
 const journal=await page.locator('time').evaluateAll(all=>all.map(time=>[time.getAttribute('datetime'),time.textContent?.trim()]));
 await visit(page,'/cabinet/admin');
 const overview=await page.locator('.cabinet-recent time').evaluateAll(all=>all.map(time=>[time.getAttribute('datetime'),time.textContent?.trim()]));
 const shared=overview.filter(([at])=>journal.some(([other])=>other===at));
 expect(shared.length).toBeGreaterThan(0);
 for(const row of shared)expect(journal).toContainEqual(row);
 await context.close();
});
