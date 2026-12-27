import cv2,numpy as np,trimesh,sys
from trimesh.ray.ray_pyembree import RayMeshIntersector
n=sys.argv[1];r=np.load(f'w/{n}_reg.npz');M=r['M'];mx,my=r['mx'],r['my'];m=trimesh.load(f'w/{n}_clean.ply',process=True);I=RayMeshIntersector(m);ph=cv2.imread(f'{n}_rgba.png')
v,u=np.where((my<250)&(my>50)&M);v0,v1=v.min(),v.max();k=my[v,u]<200;u0,u1=u[k].min(),u[k].max();Z=4
X,Y=np.meshgrid((np.arange(u0,u1,1/Z)+.5-1536/2)/r['ppu']+r['cx'],-(np.arange(v0,v1,1/Z)+.5-1024)/r['ppu']+r['cy'])
loc,ri,ti=I.intersects_location(np.c_[X.ravel(),Y.ravel(),np.full(X.size,4.)],np.tile([0,0,-1.],(X.size,1)),multiple_hits=False)
zz=np.full(X.size,np.nan);zz[ri]=loc[:,2];zz=np.nan_to_num(zz.reshape(X.shape),nan=np.nanmin(zz)).astype(np.float32);zz=cv2.GaussianBlur(zz,(0,0),3)
gy,gx=np.gradient(zz*r['ppu']*Z);N=np.dstack([-gx,gy,np.ones_like(gx)]);N/=np.linalg.norm(N,axis=2)[...,None]
s1=(N@np.array([.0,.75,.65])).clip(0,1);s2=(N@np.array([.0,-.6,.8])).clip(0,1)
p=cv2.resize(cv2.remap(ph,mx[v0:v1,u0:u1],my[v0:v1,u0:u1],1),(X.shape[1],X.shape[0]))
o=np.hstack([p]+[cv2.cvtColor((s*255).astype(np.uint8),8) for s in (s1,s2)])
for t in range(0,o.shape[0],40):cv2.line(o,(0,t),(o.shape[1],t),(0,255,255) if t%200==0 else (90,120,60),1)
for t in range(0,o.shape[1],40):cv2.line(o,(t,0),(t,o.shape[0]),(0,255,255) if t%200==0 else (90,120,60),1)
cv2.imwrite('/tmp/lab/f.jpg',o);print(o.shape,'origine',u0,v0,'zoom',Z)
