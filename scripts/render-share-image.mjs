// Renders public/share-preview.png (1200×630), the picture of a link without its own photo.
// Usage: node scripts/render-share-image.mjs   (needs Playwright's Chromium; CHROMIUM_PATH overrides it)
import {readFileSync} from 'node:fs';
import {chromium} from '@playwright/test';
const font=(name,file,weight=400,range='')=>`@font-face{font-family:${name};font-weight:${weight};${range&&'unicode-range:'+range+';'}src:url(data:font/woff2;base64,${readFileSync('node_modules/@fontsource/'+file+'.woff2','base64')})}`;
const hut=/<svg class="hero__hut"[\s\S]*?<\/svg>/.exec(readFileSync('src/components/HutMark/HutMark.astro','utf8'))[0]
  .replace(/ (aria-hidden|role|aria-label)=\{[^}]*\}/g,'');
const html=`<!doctype html><meta charset="utf-8"><style>
${font('Ruslan','ruslan-display/files/ruslan-display-cyrillic-400-normal')}
${font('Oswald','oswald/files/oswald-cyrillic-500-normal',500)}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#F3ECDD;color:#1F1D1A;padding:44px;--surface:#FBF7EE}
.sheet{height:100%;background:#FBF7EE;border:2px solid #C9A97A;display:flex;align-items:center;gap:48px;padding:0 56px}
svg{width:340px;flex:none}
h1{font:400 84px/1.05 Ruslan;color:#B23A2E}
p{font:500 38px/1.35 Oswald;margin-top:22px}
</style><div class="sheet">${hut}<div><h1>Изнакурнож</h1><p>Архив текстов группы</p></div></div>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  const page=await browser.newPage({viewport:{width:1200,height:630}});
  await page.setContent(html);await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:'public/share-preview.png'});
}finally{await browser.close();}
