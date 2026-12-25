"""The SoilSense soundtrack, made from oscillators and noise. 120 BPM, D minor to F. Hits: 2 (scan) 4 (ground opens) 6 8 10 12 (layers) 14 (the drop) 18 (lake) 21 (score) 22.66 (daylight) 23.4 (planting) 26 (logo). Instruments come from the CompED film. python sound.py mix.wav"""
import numpy as np, wave, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR=48000; L=30.0; N=int(SR*L); rng=np.random.default_rng(7)
mus=np.zeros((N,2)); drm=np.zeros((N,2)); fx=np.zeros((N,2)); wet=np.zeros((N,2)); duck=np.ones(N)
T=lambda d: np.arange(int(d*SR))/SR
def put(bus,t,x,g=1.,pan=0.,send=0.):
    i=int(t*SR); 
    if x.ndim==1: a=(pan+1)*np.pi/4; x=np.stack([x*np.cos(a),x*np.sin(a)],1)*1.414
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N-i)
    if n<=0: return
    bus[i:i+n]+=x[:n]*g; wet[i:i+n]+=x[:n]*g*send
def filt(x,f,kind='low',o=2): return sosfilt(butter(o,np.clip(np.array(f)/(SR/2),1e-4,.99),kind,output='sos'),x,axis=0)
def sweep(x,f0,f1,q=.7,kind='band'):
    """State-variable filter whose frequency moves through the sound."""
    n=len(x); f=f0*(f1/f0)**np.linspace(0,1,n) if np.isscalar(f0) else f0; g=2*np.sin(np.pi*np.minimum(f,SR/6.5)/SR); lo=ba=0.; out=np.empty(n); d=1/q
    for i in range(n):
        lo+=g[i]*ba; hi=x[i]-lo-d*ba; ba+=g[i]*hi; out[i]=ba if kind=='band' else lo if kind=='low' else hi
    return out
env=lambda d,a,r: np.minimum(1,T(d)/a)*np.exp(-T(d)/r)
def fade(x,a=.004,b=.01): n=int(a*SR);m=int(b*SR); x=x.copy(); x[:n]*=np.linspace(0,1,n)[(...,)+(None,)*(x.ndim-1)]; x[-m:]*=np.linspace(1,0,m)[(...,)+(None,)*(x.ndim-1)]; return x
hz=lambda m: 440*2**((m-69)/12)
# ---------- instruments ----------
def kick(d=.42,f=48,p=170): t=T(d); return np.tanh(2.2*np.sin(2*np.pi*(f*t+p*.028*(1-np.exp(-t/.028))))*np.exp(-t/.13))*.8+fade(rng.normal(size=len(t))*np.exp(-t/.0025),.0005)*.12
def clap(): t=T(.3); x=filt(rng.normal(size=len(t)),[900,5200],'band'); e=sum((t>=o)*np.exp(-np.maximum(t-o,0)/(.007 if o<.02 else .085)) for o in (0,.010,.021)); return x*e*.75
def hat(o=False): d=.22 if o else .06; return filt(rng.normal(size=int(d*SR)),7800,'high')*np.exp(-T(d)/(.07 if o else .016))
def tick(f=2600,d=.05): t=T(d); return np.sin(2*np.pi*f*t)*np.exp(-t/.007)+.4*filt(rng.normal(size=len(t)),4200,'high')*np.exp(-t/.003)
def knock(m,d=.35): # a wooden block, tuned
    t=T(d); f=hz(m); return (np.sin(2*np.pi*f*t)*np.exp(-t/.085)+.45*np.sin(2*np.pi*f*2.76*t)*np.exp(-t/.03)+.2*np.sin(2*np.pi*f*5.4*t)*np.exp(-t/.012))+.3*filt(rng.normal(size=len(t)),1800,'low')*np.exp(-t/.006)
def boom(d=2.6,f=36): t=T(d); return np.tanh(1.9*np.sin(2*np.pi*(f*t+110*.06*(1-np.exp(-t/.06))))*np.exp(-t/.62))+.28*filt(rng.normal(size=len(t)),420,'low')*np.exp(-t/.28)*3
def slam(): t=T(.8); return kick(.8,42,230)*1.1+filt(rng.normal(size=len(t)),[180,3400],'band')*np.exp(-t/.075)*1.1
def whoosh(d,up=.55,lo=220,hi=3400,seed=0):
    """Air going past: pitch and level rise to `up`, then fall away. Two different noises make it wide."""
    n=int(d*SR); k=np.linspace(0,1,n); e=np.where(k<up,(k/up)**2.6,np.exp(-(k-up)/(1-up)*4.2)); f=lo*(hi/lo)**np.where(k<up,(k/up)**1.4,1-(k-up)/(1-up)*.75); r=np.random.default_rng(seed); y=np.stack([sweep(r.normal(size=n),f,None,1.15) for _ in 'LR'],1); p=np.linspace(-.7,.7,n)*(1 if seed%2 else -1); y[:,0]*=1-np.maximum(p,0);y[:,1]*=1+np.minimum(p,0); return fade(y*e[:,None]*1.5)
def riser(d,lo=160,hi=6500): n=int(d*SR);k=np.linspace(0,1,n); y=np.stack([sweep(np.random.default_rng(s).normal(size=n),lo*(hi/lo)**k,None,1.6) for s in(3,4)],1)*(k**2.2)[:,None]; ph=np.cumsum(hz(45)*2**(k*2))/SR; s=sum(((ph*x)%1*2-1) for x in(1,1.007,.993))/3; s=filt(s,2600)*k**2*.28; return fade(y*.9+s[:,None],.01,.004)
def saw(m,d,det=(.994,1,1.006),r=0): t=T(d); return sum(((hz(m)*x*t+rng.random())%1)*2-1 for x in det)/len(det)
def pad(ch,d,cut=1500,a=.03,r=.25):
    out=np.zeros((int(d*SR),2)); 
    for m in ch: out[:,0]+=saw(m,d,(.9935,1.001,1.004)); out[:,1]+=saw(m,d,(1.0065,.999,.996))
    e=np.minimum(1,T(d)/a)*np.minimum(1,(d-T(d))/r); return filt(out/len(ch),cut)*e[:,None]
def pluck(m,d=.5,br=1.): t=T(d); f=hz(m); return sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(5+3.2*k)/br)/k**1.15 for k in range(1,8))*np.minimum(1,t/.002)*.55
def bell(m,d=1.6): t=T(d); f=hz(m); return np.sin(2*np.pi*f*t+1.6*np.sin(2*np.pi*f*3.5*t)*np.exp(-t/.16))*np.exp(-t/.42)*.6
def bass(m,d): t=T(d); f=hz(m); return np.tanh(1.7*(np.sin(2*np.pi*f*t)+.35*((f*2*t%1)*2-1)*np.exp(-t/.09)))*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.02)*.55
def rev(x): return x[::-1].copy()
def pen(d,seed): # a nib on paper: gritty strokes that swell and stop
    n=int(d*SR); r=np.random.default_rng(seed); k=T(d); e=np.abs(np.sin(2*np.pi*(3.1*k+.6*np.sin(2*np.pi*.9*k))))**.6*(.6+.4*np.sin(2*np.pi*11*k)); x=filt(r.normal(size=n),[2300,7600],'band')+.35*filt(r.normal(size=n),[600,1500],'band'); return fade(x*e*(.75+.25*filt(r.normal(size=n),60)*8),.03,.06)
def flap(seed,d=.16): r=np.random.default_rng(seed); n=int(d*SR); k=T(d); return fade(filt(r.normal(size=n),[350,3800],'band')*np.exp(-k/.045)*(1+.8*np.sin(2*np.pi*r.uniform(38,60)*k)),.004,.02) # one sheet of paper
def stamp(): t=T(1.); return kick(1.,38,260)*1.2+filt(rng.normal(size=len(t)),[120,1500],'band')*np.exp(-t/.05)*1.6+bell(62,1.)*.25
def pump(t,a=.72):
    i=int(t*SR); k=T(.34); duck[i:i+len(k)]=np.minimum(duck[i:i+len(k)],1-a*np.exp(-k/.085))
# ---------- air: one wind that follows the real camera ----------
fl=np.load('flow.npy'); tt=np.arange(len(fl))/120; sp=np.interp(np.arange(N)/SR,tt,np.minimum(fl[:,0],9)); yw=np.interp(np.arange(N)/SR,tt,np.clip(fl[:,1]/3,-.7,.7)); sp=filt(np.pad(sp,(0,0)),6); yw=filt(yw,4)
wind=np.stack([sweep(np.random.default_rng(s).normal(size=N),220+330*np.clip(sp,0,9),None,.9) for s in(11,12)],1)*(np.clip(sp,0,9)/9)[:,None]**1.35; wind[:,0]*=1-np.maximum(yw,0); wind[:,1]*=1+np.minimum(yw,0); wind[int(26.7*SR):]*=.35; put(fx,0,wind,.36)
def zap(d=.5,f0=90,f1=1400,seed=1): # current running down a wire: a buzz that climbs, with sparks on it
    n=int(d*SR); k=np.linspace(0,1,n); f=f0*(f1/f0)**k; ph=np.cumsum(f)/SR; r=np.random.default_rng(seed); s=np.sign(np.sin(2*np.pi*ph))*.35+np.sin(2*np.pi*ph*2.01)*.4; c=(r.random(n)>.9985)*r.normal(size=n)*3; return fade((filt(s,3800)*.5+filt(c,[1500,7000],'band'))*np.sin(np.pi*k)**.7,.01,.03)
def key(seed): r=np.random.default_rng(seed); t=T(.09); return filt(r.normal(size=len(t)),[1100,5200],'band')*np.exp(-t/.007)+.5*np.sin(2*np.pi*r.uniform(170,230)*t)*np.exp(-t/.018) # one key on a keyboard
def pop(m): t=T(.22); f=hz(m)*(1+.55*(1-np.exp(-t/.03))); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.05)*.9 # a message or a heart
def blip(m,d=.13): t=T(d); return np.sign(np.sin(2*np.pi*hz(m)*t))*.22*np.exp(-t/.035)+np.sin(2*np.pi*hz(m)*t)*.5*np.exp(-t/.05)
# ---------- earth instruments ----------
def kal(m,d=1.1): t=T(d); f=hz(m); return (np.sin(2*np.pi*f*t)*np.exp(-t/.34)+.32*np.sin(2*np.pi*f*5.8*t)*np.exp(-t/.035)+.12*np.sin(2*np.pi*f*2.01*t)*np.exp(-t/.12)+.25*filt(rng.normal(size=len(t)),2400,'low')*np.exp(-t/.004))*np.minimum(1,t/.0015)*.8 # a thumb piano
def tom(m,d=.55): t=T(d); f=hz(m); return np.tanh(1.7*np.sin(2*np.pi*(f*t+f*.02*(1-np.exp(-t/.03))*1.4))*np.exp(-t/.15))*.85+filt(rng.normal(size=len(t)),[300,2200],'band')*np.exp(-t/.012)*.5
def shaker(d=.09): t=T(d); return filt(rng.normal(size=len(t)),[4200,9500],'band')*np.sin(np.pi*np.minimum(1,t/d))**2*.9
def crumble(d,seed,n=90): # soil falling: many small grains, thinning out
    r=np.random.default_rng(seed); L=int(d*SR); o=np.zeros((L,2))
    for _ in range(n):
        q=r.random()**1.7*d*.94; k=int(r.uniform(.008,.045)*SR); i=int(q*SR); k=min(k,L-i)
        if k<200: continue
        g=filt(r.normal(size=k),[r.uniform(180,700),r.uniform(1200,4200)],'band')*np.exp(-np.arange(k)/k*5)*r.uniform(.3,1)*(1-q/d)**.6; p=r.uniform(.15,.85); o[i:i+k,0]+=g*(1-p)*2; o[i:i+k,1]+=g*p*2
    return o
def drop(m): t=T(.35); f=hz(m)*(1+.9*np.minimum(1,t/.05)**2); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.05)*np.minimum(1,t/.002)*.8
def bird(seed):
    r=np.random.default_rng(seed); d=.5; t=T(d); o=np.zeros(len(t)); q=0.
    while q<.38:
        l=r.uniform(.04,.09); k=(t>=q)&(t<q+l); u=(t[k]-q)/l; f=r.uniform(2700,4300)+r.uniform(-900,900)*u; o[k]=np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*u)**1.5; q+=l+r.uniform(.01,.04)
    return o*.5
def grass(d,seed): r=np.random.default_rng(seed); n=int(d*SR); t=T(d); return fade(np.stack([filt(r.normal(size=n),[2200,8200],'band')*(.45+.55*np.abs(np.sin(2*np.pi*(7*t+.8*np.sin(5*t)+p)))) for p in(0,.21)],1),.05,.1)
AIR=lambda d,k:filt(rng.normal(size=(int(d*SR),2)),4800,'high')*np.exp(-T(d)/k)[:,None]
# ---------- 1. one photo, dawn (0 to 4) ----------
put(mus,0,pad([38,50,57,65],2.02,700,.25,.05),.6,send=.2); put(fx,0,boom(1.8,34),.35)
for i,(q,p) in enumerate(((.2,-.7),(.62,.6),(1.15,.75),(1.6,-.5),(2.3,.7),(3.0,-.7))): put(fx,q,bird(40+i),.10,p,.5)
n=int(.95*SR); k=T(.95); f=480+240*np.cos(2*np.pi*k/.95); put(fx,0,fade(np.sin(2*np.pi*np.cumsum(f)/SR)*.22+np.sin(4*np.pi*np.cumsum(f)/SR)*.07,.05,.05),.6,0,.3) # the scan line
for i in range(8): put(fx,i*.12,tick(2300,.03),.2,.3*(-1)**i,.2)
put(fx,.95,blip(86,.18),.7,0,.4)
for i,m in enumerate([62,65,69]): put(fx,.97+i*.07,knock(m,.3),.36,-.2+.2*i,.3)
for i in range(6): put(fx,1.18+i*.045,kal([62,65,69,72,74,77][i]),.24,.1+.1*i,.3)
for q in(.5,1,1.5): put(drm,q,tom(38),.5)
put(fx,1.42,riser(.56,200,7000),.5); put(fx,2,key(99),1.); put(fx,2,slam(),.5,send=.25); put(fx,2,boom(1.7,38),.65); put(fx,2,bell(81,1.2),.22,0,.5)
put(fx,2.05,grass(1.6,5),.30); put(fx,2.05,whoosh(1.0,.45,200,4600,5),.7); put(fx,2.7,whoosh(.55,.5,320,5200,6),.55); put(fx,3.1,whoosh(.6,.6,300,5400,7),.6); put(fx,3.0,riser(.94,170,8500),.75); put(fx,3.72,rev(whoosh(.5,.3,180,3600,8)),.5)
put(mus,2,pad([34,46,53,62,65],1.94,1100,.03,.04),.5,send=.2)
for s in range(15): put(mus,2+s*.125,bass(34 if s%4 else 46,.1),.5); put(drm,2+s*.125,shaker(),.20*(1 if s%2 else .6),.4*(-1)**s); put(mus,2+s*.125,kal([62,65,70,74][s%4]+12*(s>7),.7),.13,.6*np.sin(s*1.7),.4)
for q,m in((2.5,38),(3,38),(3.25,41),(3.5,43),(3.625,45),(3.75,48)): put(drm,q,tom(m),.7)
# ---------- groove: kalimba, toms, sub ----------
def groove(CH,end,k=1.,skip=()):
    for n,(b,ch) in enumerate(CH):
        d=(CH[n+1][0] if n+1<len(CH) else end)-b; lo=ch[0]
        put(mus,b,pad(ch[1:],d+.02,1900*k,.01,.04),.44*k,send=.14); put(mus,b,pad([c+12 for c in ch[2:]],d+.02,3000,.01,.04),.11*k,send=.2); ar=[ch[1],ch[3],ch[4],ch[2]+12,ch[3],ch[1]+12,ch[4],ch[2]]
        for s in range(int(d*8)):
            put(mus,b+s*.125,kal(ar[(s*3)%8]+12,.8),(.15+.09*(s%8 in(0,3,6)))*k,.6*np.sin(s*2.1),.35)
            if s%8 in(0,3,6): put(mus,b+s*.125,bass(lo-(12 if lo>40 else 0),.3 if s%8==0 else .17),.66)
    for q in range(int((end-CH[0][0])*4)):
        t=CH[0][0]+q*.25
        if any(a<=t<b for a,b in skip): continue
        if q%2==0: put(drm,t,kick(),.9); pump(t)
        if q%4==2: put(drm,t,clap(),.42,send=.14); put(drm,t,tom(45),.4,.2,.1)
        if q%8 in(3,7): put(drm,t+.125,tom(41 if q%8==3 else 48),.5,-.35 if q%8==3 else .35,.12)
        for s in(0,.125): put(drm,t+s,shaker(),.28 if s else .16,.45*(-1)**q)
D,B,F,C,G,A=(38,57,62,65,69),(34,58,62,65,70),(41,57,60,65,69),(36,55,60,64,67),(43,58,62,67,70),(45,57,61,64,69)
groove([(4,D),(6,B),(8,F),(10,C),(12,D),(13,B)],14,1.,((13.5,14),))
# ---------- 2 to 6. the ground opens and each layer (4 to 14) ----------
put(fx,4,slam(),1.,send=.35); put(fx,4,boom(2.6,33),1.,send=.2); put(fx,4,AIR(1.8,.5),.13,send=.2); put(fx,4.02,crumble(1.9,1,170),.6,send=.12); put(fx,4.1,filt(crumble(1.6,2,60),700),.7)
for i in range(7): put(fx,4.12+i*.03,knock(50+i%5*3,.2),.22,-.5+.12*i,.2)
for i in range(11): put(fx,4.34+i*.03,knock(53+i%5*3,.2),.22,-.4+.08*i,.2)
put(fx,5.45,whoosh(.7,.75,2600,300,59),.8)
for b,s in((6,60),(8,61),(10,62),(12,63)): put(fx,b-.42,whoosh(.55,.76,240,4600,s),.75); put(fx,b,slam(),.75,send=.3); put(fx,b,crumble(.8,s,45),.6,send=.15); put(fx,b+1.52,whoosh(.42,.4,2600,280,s+20),.4)
for i in range(46): put(fx,6.02+i*.0092,tick(1500+34*i,.03),.10,-.6+.026*i,.2) # the pH arc
for i in range(24): put(fx,6.35+(i/24)**2*.5,tick(2700,.025),.13,.1,.15)
put(fx,6.62,bell(81,1.),.2,0,.5)
for i,m in enumerate((62,65,69)): put(fx,8.05+i*.12,knock(m,.35),.5,-.45+.45*i,.3); put(fx,8.3+i*.14,sweep(rng.normal(size=int(.5*SR)),260,1500+300*i,2.4,'band')*np.sin(np.pi*np.linspace(0,1,int(.5*SR)))**.6,.42,-.45+.45*i,.2); put(fx,8.72+i*.14,drop(69+i*4),.4,-.45+.45*i,.35) # filling up
for i in range(10): put(fx,10.05+(i%5)*.05+(i>4)*.08,flap(300+i,.16),.42,-.6+.3*(i%5)); 
for i in range(9): put(fx,10.66+i*.055,kal([69,72,74,77,79,81,84,86,89][i]),.36,-.6+.15*i,.35)
put(fx,12.05,whoosh(.35,.4,400,3600,90),.5); put(fx,12.2,stamp(),.6,send=.2)
for i,m in enumerate([74,77,81]): put(fx,12.34+i*.06,bell(m,1.),.2,.2,.45)
put(fx,12.95,riser(.97,170,9000),.85); put(fx,13.3,rev(whoosh(.65,.3,180,3000,92)),.7)
# ---------- 7. the tunnel (14 to 18) ----------
put(fx,14,slam(),1.05,send=.35); put(fx,14,boom(3.,32),1.05,send=.2); put(fx,14,AIR(2.2,.6),.16,send=.2)
groove([(14,D),(15,B),(16,F),(17,C)],18,1.18)
for b,s in((14.25,1),(15.25,2),(16.25,3),(17.25,4)): put(fx,b,slam(),.85,send=.25); put(fx,b-.3,whoosh(.42,.72,260,5200,int(b*10)),.7); put(fx,b+.72,whoosh(.5,.3,3200,300,int(b*10)+5),.55); put(fx,b,crumble(.7,200+s,60),.6)
for i in range(16): put(drm,14+i*.25,tom([38,41,45,41][i%4]),.36,.3*(-1)**i,.1)
put(fx,14,crumble(3.8,77,150),.35); put(fx,17.7,whoosh(.8,.45,3600,240,111),.7)
# ---------- 8. the lake: the beat steps back (18 to 22) ----------
for b,ch,d in((18,(34,46,58,65,69),1.),(19,(41,53,60,65,69),1.),(20,(36,48,55,64,67),1.),(21,(38,50,57,65,69),1.)): put(mus,b,pad(ch,d+.05,1050 if b<20 else 1700,.04,.1),.62,send=.3)
for i in range(32): put(mus,18+i*.125,kal([70,74,77,81,77,74][i%6],1.2),.19,.6*np.sin(i*1.9),.7)
for q in range(8): put(drm,18+q*.5,kick(.5,42,130),.5)
for q in range(16): put(drm,18+q*.25+.125,shaker(),.16,.4*(-1)**q)
for i,(q,m) in enumerate(((18.2,74),(18.75,81),(19.3,77),(19.62,86),(20.55,79),(21.3,84))): put(fx,q,drop(m),.35,.6*(-1)**i,1.)
for q in(18.2,18.32,18.42): put(fx,q,flap(int(q*100),.2),.5,-.4)
put(fx,18.42,knock(62,.3),.35,.3,.3); put(fx,18.62,knock(65,.3),.35,.3,.3); put(fx,19.35,whoosh(.65,.55,240,3800,120),.7)
for i in range(8): put(fx,19.76+i*.145,kal([62,65,67,69,72,74,77,81][i],1.),.5,-.6+.1*i,.4); put(fx,19.76+i*.145,tom(36+i*2,.3),.35,-.6+.1*i)
put(fx,21,bell(81,1.6),.38,0,.5); put(fx,21.06,bell(89,1.6),.24,0,.5); put(fx,21,slam(),.4,send=.2)
put(fx,21.35,riser(1.27,150,9500),.65); put(fx,21.7,whoosh(1.2,.72,200,5600,125),.75)
for i in range(12): put(drm,21.75+i*.0625,tom(38+i),.22+.04*i)
# ---------- 9. daylight, and the field grows (22.66 to 26) ----------
put(fx,22.42,crumble(1.5,9,150),.85,send=.15); put(fx,22.66,slam(),.7,send=.35); put(fx,22.66,boom(1.6,36),.6); put(fx,22.66,AIR(1.4,.4),.13,send=.3)
for i,(q,p) in enumerate(((22.8,-.6),(23.1,.7),(24.1,-.7),(24.75,.6))): put(fx,q,bird(60+i),.11,p,.5)
put(fx,23.4,slam(),1.,send=.3); put(fx,23.4,boom(1.8,35),.6); put(fx,23.2,whoosh(.7,.3,300,4200,130),.5); put(fx,23.45,grass(1.3,9)*np.exp(-T(1.3)/.7)[:,None],.32)
groove([(23,B),(24,F),(25,C)],26,1.2,((25.5,26),))
for i in range(44): put(fx,23.45+(i/44)**.8*.95,knock(60+[0,2,5,7,9,12][i%6]+12*(i>22),.18),.15,rng.uniform(-.85,.85),.2) # plants popping up
for b,n in((23.5,8),(23.85,7)):
    for i in range(n): put(fx,b+i*.03,knock(53+i%5*3,.2),.22,-.4+.1*i,.2)
put(fx,24.75,riser(1.15,160,9500),.95)
for u,m in((25.66,50),(25.8,57),(25.94,62)): put(fx,u-.18,whoosh(.26,.6,300,3600,int(u*100)),.6); put(fx,u,knock(m,.5),.75,0,.2) # the three layers lock
for i in range(8): put(drm,25.5+i*.05,tom(40+i),.3+.05*i)
# ---------- 10. SoilSense (26 to 30) ----------
put(fx,26,boom(3.6,33),1.15,send=.3); put(fx,26,stamp(),1.1,send=.35); put(fx,26,AIR(3,.8),.12,send=.2); put(fx,26,bell(77,2.4),.35,.2,.6)
for b,ch,d in((26,(41,53,60,65,69,72),1.02),(27,(34,53,62,65,70,74),1.02),(28,(41,53,60,65,69,77),2.)):
    put(mus,b,pad(ch,d,2400 if b<28 else 1600,.008,.05 if b<28 else 1.7),.75,send=.25); put(mus,b,bass(ch[0]-(12 if ch[0]>40 else 0),min(d,1.6)),.5)
    if b<28:
        for q in range(2):
            u=b+q*.5
            if u>26: put(drm,u,kick(),.55); pump(u,.45)
            put(drm,u+.25,shaker(),.3)
        put(drm,b+.5,clap(),.26,send=.2)
    for s in range(8): put(mus,b+s*.125,kal([ch[2],ch[3],ch[4],ch[5],ch[4],ch[3],ch[5],ch[4]][s]+12,1.2),.2*(1-.08*s if b==28 else 1),.55*np.sin(s*1.9),.5)
for i in range(9): put(fx,26.32+i*.05,knock([65,69,72,74,77,81,84,86,89][i]-12,.22),.3,-.4+.1*i,.3)
for i in range(24): put(fx,27.02+i*.014,tick(1700+30*i,.03),.08,-.3+.03*i,.3)
put(fx,28,bell(81,2),.24,0,.6); put(fx,28.06,bell(89,2),.15,0,.6); put(fx,28.7,bird(90),.07,.6,.7)
# ---------- room, glue, level ----------
ir=np.stack([np.random.default_rng(s).normal(size=int(2.2*SR)) for s in(1,2)],1)*np.exp(-T(2.2)/.42)[:,None]; ir=filt(filt(ir,350,'high'),6200); ir/=np.sqrt((ir**2).sum(0)); room=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1)
air=lambda x,g: x-(1-g)*filt(x,4200,'high') # a gentle shelf: less hiss, same punch
out=mus*duck[:,None]*.86+air(drm,.62)*.60+air(fx,.50)*.60+room*.55*(.4+.6*duck[:,None]); out=filt(out,28,'high')
side=(out[:,0]-out[:,1])/2; side+=.7*filt(side,250,'high'); mid=out.mean(1); out=np.stack([mid+side,mid-side],1)
def gate(a,b): i,j=int(a*SR),int(b*SR); r=int(.012*SR); out[i-r:i]*=np.linspace(1,0,r)[:,None]; out[i:j]*=0. # the breath before a hit
for a,b in((3.94,4),(13.92,14),(25.90,26)): gate(a,b)
out[int(29.2*SR):]*=(np.linspace(1,0,N-int(29.2*SR))**1.6)[:,None]
from scipy.ndimage import maximum_filter1d, uniform_filter1d
out*=float(sys.argv[2]) if len(sys.argv)>2 else 1.5; pk=maximum_filter1d(np.abs(out).max(1),int(.006*SR)); g=np.minimum(1,.82/np.maximum(pk,1e-9)); g=uniform_filter1d(np.minimum(g,maximum_filter1d(-g,int(.01*SR))*-1),int(.005*SR)); np.save('gain.npy',20*np.log10(np.maximum(g[::480],1e-4))); print('limiter: loudest cut %.1f dB, touched %.0f%% of the time'%(20*np.log10(g.min()),(g<.98).mean()*100)); out=np.clip(out*g[:,None],-.95,.95)
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype('<i2').tobytes()); w.close()
