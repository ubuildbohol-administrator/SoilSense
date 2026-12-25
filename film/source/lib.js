import * as THREE from 'three';
import * as opentype from './node_modules/opentype.js/dist/opentype.mjs';
export { THREE };
// ---------- time ----------
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,k)=>a+(b-a)*k;
export const seg=(t,a,b)=>clamp((t-a)/(b-a));
export const smooth=x=>x*x*(3-2*x), smoother=x=>x*x*x*(x*(6*x-15)+10);
export const outExpo=x=>x>=1?1:1-2**(-10*x), inExpo=x=>x<=0?0:2**(10*x-10), outCubic=x=>1-(1-x)**3, inCubic=x=>x**3, outQuint=x=>1-(1-x)**5;
export const io=x=>x<.5?16*x**5:1-(-2*x+2)**5/2; // hard in, hard out
export const spring=(t,z=.6,w=16)=>{ if(t<=0)return 0; const d=w*Math.sqrt(1-z*z); return 1-Math.exp(-z*w*t)*(Math.cos(d*t)+z/Math.sqrt(1-z*z)*Math.sin(d*t)); };
export const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
export const pulse=(t,at,len=.4)=>t<at?0:Math.exp(-(t-at)/len*4);
// ---------- colour ----------
export const C={blue:'#1f3fae',gold:'#f2b632',ink:'#0b1220',navy:'#161f31',pale:'#9daeff',paper:'#f1f3fa',white:'#ffffff',mid:'#4560ad'};
// ---------- fonts and shapes ----------
const fonts={}; export async function loadFonts(){ for(const n of ['black','bold','med']) fonts[n]=opentype.parse(await (await fetch(n+'.ttf')).arrayBuffer()); }
function toShapes(cmds){ const p=new THREE.ShapePath(); for(const c of cmds){ if(c.type==='M')p.moveTo(c.x,-c.y); else if(c.type==='L')p.lineTo(c.x,-c.y); else if(c.type==='Q')p.quadraticCurveTo(c.x1,-c.y1,c.x,-c.y); else if(c.type==='C')p.bezierCurveTo(c.x1,-c.y1,c.x2,-c.y2,c.x,-c.y); } return p.toShapes(false); }
/** One mesh per letter, so each can move alone. Origin: middle of the line, on the baseline. */
export function text(str,{size=1,depth=.1,font='black',mat,track=0,bevel=.012,align=.5,side}={}){
  const f=fonts[font], g=new THREE.Group(), k=size/f.unitsPerEm; let x=0, prev=null; g.letters=[];
  for(const ch of str){ const gl=f.charToGlyph(ch); if(prev) x+=f.getKerningValue(prev,gl)*k; const s=toShapes(gl.getPath(0,0,size).commands);
    if(s.length&&ch!==' '){ const geo=new THREE.ExtrudeGeometry(s,{depth:depth*size,bevelEnabled:bevel>0,bevelSize:bevel*size,bevelThickness:bevel*size,bevelSegments:2,curveSegments:7}); const w=gl.advanceWidth*k; geo.translate(-w/2,0,0); const m=new THREE.Mesh(geo,side?[mat,side]:mat); m.castShadow=true; m.home=x+w/2; m.position.x=m.home; m.w=w; m.char=ch; g.add(m); g.letters.push(m); }
    x+=gl.advanceWidth*k+track*size; prev=gl; }
  x-=track*size; g.width=x; for(const m of g.letters){ m.home-=x*align; m.position.x=m.home; } g.cap=(f.tables.os2.sCapHeight||700)*k; return g; }
export function rr(w,h,r){ const s=new THREE.Shape(), x=-w/2,y=-h/2; r=Math.min(r,w/2,h/2); s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.absarc(x+w-r,y+r,r,-Math.PI/2,0); s.lineTo(x+w,y+h-r); s.absarc(x+w-r,y+h-r,r,0,Math.PI/2); s.lineTo(x+r,y+h); s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI); s.lineTo(x,y+r); s.absarc(x+r,y+r,r,Math.PI,Math.PI*1.5); return s; }
/** A block with soft edges, like the ones in the logo. */
export function blockGeo(w=1.27,h=.97,d=.97,r=.16){ const b=.06, g=new THREE.ExtrudeGeometry(rr(w-2*b,h-2*b,r),{depth:d-2*b,bevelSize:b,bevelThickness:b,bevelSegments:5,curveSegments:10}); g.translate(0,0,-(d-2*b)/2); return g; }
export function uvRect(geo,w,h){ const p=geo.attributes.position, u=new Float32Array(p.count*2); for(let i=0;i<p.count;i++){u[2*i]=p.getX(i)/w+.5;u[2*i+1]=p.getY(i)/h+.5;} geo.setAttribute('uv',new THREE.BufferAttribute(u,2)); return geo; }
export const basic=(o)=>new THREE.MeshBasicMaterial({toneMapped:false,...o});
/** A picture on a thin rounded slab: the front shows the pixels as they are, the edge catches light. */
export function slab(tex,w,h,r=.16,d=.05,edge='#e9edf8',back){ const g=new THREE.Group(); const f=new THREE.Mesh(uvRect(new THREE.ShapeGeometry(rr(w,h,r),12),w,h),basic({map:tex,transparent:false})); f.position.z=d/2+.002; const e=new THREE.Mesh(new THREE.ExtrudeGeometry(rr(w,h,r),{depth:d,bevelEnabled:false,curveSegments:12}),new THREE.MeshStandardMaterial({color:edge,roughness:.5})); e.position.z=-d/2; e.castShadow=true; g.add(e,f); g.face=f;
  if(back){ const b=new THREE.Mesh(uvRect(new THREE.ShapeGeometry(rr(w,h,r),12),w,h),basic({map:back})); b.rotation.y=Math.PI; b.position.z=-d/2-.002; g.add(b); g.back=b; } return g; }
// ---------- pictures ----------
export let maxAniso=8; export const setAniso=v=>maxAniso=v;
export async function tex(url){ const i=new Image(); i.src=url; await i.decode(); let s=i; if(url.endsWith('.svg')){ const c=document.createElement('canvas'); c.width=c.height=1024; c.getContext('2d').drawImage(i,0,0,1024,1024); s=c; } const t=new THREE.Texture(s); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=maxAniso; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.needsUpdate=true; return t; }
export function glow(){ const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'), g=x.createRadialGradient(128,128,0,128,128,128); for(let i=0;i<=16;i++){const k=i/16; g.addColorStop(k,`rgba(255,255,255,${Math.pow(1-k,2.4)})`);} x.fillStyle=g; x.fillRect(0,0,256,256); const t=new THREE.CanvasTexture(c); return t; }
// ---------- camera ----------
/** Keys {t,p,l,r?,f?,a?,s?}. s:1 = come to rest here. Hermite through the rest, so the speed never jumps. */
export function track(keys){ const get=(k,n,d)=>k[n]===undefined?d:k[n]; const V=keys.map(k=>[...k.p,...k.l,get(k,'r',0),get(k,'f',38),get(k,'a',.05)]);
  const M=V.map((v,i)=>{ if(keys[i].s||i===0||i===V.length-1) return v.map(()=>0); const a=keys[i-1].t,b=keys[i+1].t; return v.map((_,j)=>(V[i+1][j]-V[i-1][j])/(b-a)); });
  return t=>{ let i=0; while(i<keys.length-2&&t>=keys[i+1].t)i++; const h=keys[i+1].t-keys[i].t; let u=clamp((t-keys[i].t)/h); if(keys[i+1].e) u=keys[i+1].e(u); const u2=u*u,u3=u2*u; return V[i].map((v,j)=>keys[i+1].e? lerp(v,V[i+1][j],u) : (2*u3-3*u2+1)*v+(u3-2*u2+u)*h*M[i][j]+(-2*u3+3*u2)*V[i+1][j]+(u3-u2)*h*M[i+1][j]); }; }

/** Like track, but every key also carries the direction of "up", so the camera can bank, loop and fly upside down. */
export function flight(keys){ const g=(k,n,d)=>k[n]===undefined?d:k[n]; const V=keys.map(k=>[...k.p,...k.l,g(k,'r',0),g(k,'f',40),g(k,'a',.05),...g(k,'u',[0,1,0])]);
  const M=V.map((v,i)=>{ if(keys[i].s||i===0||i===V.length-1) return v.map(()=>0); const a=keys[i-1].t,b=keys[i+1].t,m=keys[i].m??1; return v.map((_,j)=>m*(V[i+1][j]-V[i-1][j])/(b-a)); });
  return t=>{ let i=0; while(i<keys.length-2&&t>=keys[i+1].t)i++; const h=keys[i+1].t-keys[i].t; const w=clamp((t-keys[i].t)/h), e=keys[i+1].e, u=e?e(w):w, u2=u*u,u3=u2*u; return V[i].map((v,j)=>e?lerp(v,V[i+1][j],u):(2*u3-3*u2+1)*v+(u3-2*u2+u)*h*M[i][j]+(-2*u3+3*u2)*V[i+1][j]+(u3-u2)*h*M[i+1][j]); }; }
