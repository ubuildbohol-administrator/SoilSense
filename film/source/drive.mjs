// node drive.mjs stills t t t ... | render from to samples out.mp4 w h | cam
import { createRequire } from 'module'; import {spawn} from 'child_process'; import fs from 'fs'; const {chromium}=createRequire("file:///C:/Users/Edrean/Documents/Rean's Property/Projects/Certific/package.json")('@playwright/test');
const [mode,...a]=process.argv.slice(2), port=8200+Math.floor(Math.random()*600), sv=spawn('node',['serve.mjs',port],{stdio:'inherit'}); await new Promise(r=>setTimeout(r,500));
const big=mode==='render'?[a[4]||1920,a[5]||1080]:[1280,720], b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu']}), p=await b.newPage({viewport:{width:1280,height:720}}); const bye=async c=>{await b.close().catch(()=>{});sv.kill();process.exit(c)};
p.on('pageerror',e=>{console.log('ERR',e.message,(e.stack||'').split('\n').slice(1,4).join(' | '));bye(1)}); p.on('console',m=>{const t=m.text(); if(!/GPU stall|GL Driver/.test(t))console.log(t.slice(0,600))}); await p.goto(`http://127.0.0.1:${port}/index.html?w=${big[0]}&h=${big[1]}`); await p.waitForFunction(()=>window.ready,null,{timeout:60000});
if(mode==='stills') for(const t of a) await p.evaluate(t=>window.still(+t,'s'+(+t).toFixed(2)+'.png',10),t);
if(mode==='render') console.log('ffmpeg',await p.evaluate(([a,b,n,o])=>window.render(a,b,n,.62,o),[+a[0],+a[1],+a[2],a[3]]));
if(mode==='cam') fs.writeFileSync('cam.json',JSON.stringify(await p.evaluate(()=>[...Array(3601).keys()].map(i=>[...window.camAt(i/120)])))); await bye(0);
