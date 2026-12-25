// Pictures of the real SoilSense screens, plus its own soil drawings, into tex/. The reading in them is example data. node capture.mjs
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const {chromium}=createRequire("file:///C:/Users/Edrean/Documents/Rean's Property/Projects/Certific/package.json")('@playwright/test'), root=path.resolve('../..');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
const sv=http.createServer((q,s)=>{let p=new URL(q.url,'http://x').pathname; if(p==='/')p='/index.html'; if(!path.extname(p))p+='.html'; fs.readFile(root+p,(e,d)=>{if(e){s.statusCode=404;return s.end();}s.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');s.end(d);});}).listen(8811,'127.0.0.1');
const b=await chromium.launch({channel:'msedge'}), U='http://127.0.0.1:8811';
// 1. the four soils, painted by the app's own code at a larger size
const pg=await b.newPage(); await pg.goto(U+'/tips'); let src=fs.readFileSync(root+'/assets/js/soil.js','utf8').split('onmessage =')[0];
const big=src.replace('length: 34','length: 130').replace('{ Loam: 9000, Sand: 26000, Peat: 2600 }','{ Loam: 42000, Sand: 120000, Peat: 12000 }').replace('{ Loam: 26, Sand: 0, Peat: 420 }','{ Loam: 60, Sand: 0, Peat: 1500 }');
if(big.split('130').length<2||!big.includes('42000')||!big.includes('1500')) throw new Error('soil.js changed, update the replacements');
for(const n of ['Loam','Clay','Sand','Peat']){ const d=await pg.evaluate(([s,n])=>{const f=new Function(s+';return paint')(),c=document.createElement('canvas');c.width=c.height=1024;f(c.getContext('2d',{willReadFrequently:true}),n);return c.toDataURL('image/png');},[big,n]); fs.writeFileSync(`tex/soil_${n}.png`,Buffer.from(d.split(',')[1],'base64')); }
// 2. a saved example reading, using the numbers from the landing page's Loam example and the tips from the Tips page
const photo='data:image/png;base64,'+fs.readFileSync('tex/soil_Loam.png').toString('base64');
const ctx=await b.newContext({viewport:{width:1280,height:1000},deviceScaleFactor:3,colorScheme:'light',reducedMotion:'reduce'}), p=await ctx.newPage(); await p.goto(U+'/history');
await p.evaluate(async photo=>{const m=await import('/assets/js/readings.js'); const base={soilType:'Loam',ph:6.4,nitrogen:58,phosphorus:46,potassium:62,image:photo,summary:'Dark, crumbly soil with good structure.',composition:'A balanced mix of sand, silt and clay.',crops:[{name:'Tomato',compatibility:91},{name:'Corn',compatibility:86},{name:'Okra',compatibility:84}],tips:[{title:'Add compost',detail:'It builds organic matter and feeds the soil slowly.'},{title:'Water steadily',detail:'Too much at once washes nutrients out.'},{title:'Check again after treatment',detail:'Photograph the same spot in the same light.'}]}; let i=0; for(const s of [41,46,52,55,61,66,72,78]) await m.put({...base,healthScore:s,created:Date.now()-(8-i++)*2592e6});},photo);
const shot=async(pg,sel,name,i=0)=>{const e=pg.locator(sel).nth(i); await e.scrollIntoViewIfNeeded(); await pg.waitForTimeout(150); await e.screenshot({path:`tex/${name}.png`,omitBackground:true}); const x=await e.boundingBox(); size[name]=[+x.width.toFixed(1),+x.height.toFixed(1)];}, size={};
const flat=pg=>pg.addStyleTag({content:'*{box-shadow:none!important;view-transition-name:none!important}.bar,.digger{display:none!important}'});
await p.goto(U+'/scan?id=8'); await flat(p); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(900);
await shot(p,'.report .entry','entry'); await shot(p,'.report section:has(.ruled)','next'); await shot(p,'.report section:has(.crop)','croplist'); await shot(p,'.report section:has(.report__photo)','photo');
// 3. the ten crop tiles, off and on
await p.goto(U+'/'); await flat(p); await p.evaluate(()=>document.fonts.ready); await p.addStyleTag({content:'.crops li{transform:none!important;animation:none!important}'});
for(const [ph,k] of [['8.5','off'],['6.4','on']]){ await p.evaluate(v=>{const e=document.getElementById('ph');e.value=v;e.dispatchEvent(new Event('input'));if(v==='8.5')document.querySelectorAll('.crops li').forEach(l=>l.classList.remove('is-on'));},ph); await p.waitForTimeout(500); for(let i=0;i<10;i++)await shot(p,'.crops li',`crop_${k}${i}`,i); }
// 4. the phone: the scan screen with a photo loaded
const m=await b.newContext({viewport:{width:390,height:800},deviceScaleFactor:4,colorScheme:'light',isMobile:true,hasTouch:true}), q=await m.newPage(); await q.goto(U+'/scan'); await q.evaluate(()=>document.fonts.ready);
await q.evaluate(()=>{document.querySelector('.brand').lastChild.textContent='SoilSense';}); // the film uses the project's name
await q.setInputFiles('#file','tex/soil_Loam.png'); await q.waitForSelector('#ready:not([hidden])'); await q.evaluate(()=>{document.activeElement.blur();scrollTo(0,0);}); await q.waitForTimeout(400); await q.screenshot({path:'tex/phone.png'});
size.rects=await q.evaluate(()=>Object.fromEntries(['preview','run'].map(i=>{const r=document.getElementById(i).getBoundingClientRect();return[i,[r.x,r.y,r.width,r.height]];})));
fs.writeFileSync('tex/size.json',JSON.stringify(size)); console.log(size); await b.close(); sv.close();
