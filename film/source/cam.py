import json,numpy as np
c=np.array(json.load(open('cam.json'))); p,l,r,f,up=c[:,:3],c[:,3:6],c[:,6],c[:,7],c[:,9:12]
d=l-p; dist=np.linalg.norm(d,axis=1); z=d/dist[:,None]; x=np.cross(z,up); xn=np.linalg.norm(x,axis=1); x/=xn[:,None]; y=np.cross(x,z); q=np.stack([np.cos(r)[:,None]*x+np.sin(r)[:,None]*y,np.cos(r)[:,None]*y-np.sin(r)[:,None]*x,z],1)
ang=np.degrees(np.arccos(np.clip((np.einsum('nij,nij->n',q[1:],q[:-1])-1)/2,-1,1)))*120; lin=np.linalg.norm(np.diff(p,axis=0),axis=1)*120
flow=np.radians(ang)+lin/np.clip(dist[1:],5,None); yaw=np.einsum('ij,ij->i',np.diff(z,axis=0),x[1:])*120

np.save('flow.npy',np.stack([flow,yaw,lin],1))
if __name__=='__main__':
    t=np.arange(len(ang))/120; acc=np.abs(np.diff(ang))*120
    print('min up-angle',xn.min().round(2),'at',t[xn[1:].argmin()]); print('peak turn deg/s per second:'); print(' '.join(f'{s}:{ang[s*120:s*120+120].max():.0f}' for s in range(30)))
    j=np.argsort(-acc)[:400]; seen=[]; 
    for i in j:
        if all(abs(t[i]-s)>.25 for s in seen): seen.append(t[i]); print(f'jerk at {t[i]:.2f}  {ang[i]:.0f}->{ang[i+1]:.0f} deg/s')
        if len(seen)>9: break
