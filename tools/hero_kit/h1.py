# h1.py nome : pulizia della mesh densa e registrazione delle tre viste
import numpy as np,trimesh,cv2,sys,time,fast_simplification as fs
from scipy import ndimage as nd
from trimesh.ray.ray_pyembree import RayMeshIntersector
n=sys.argv[1];O=f'/tmp/hero/w/{n}_';t0=time.time();log=lambda *a:print(*a,round(time.time()-t0,1),flush=True)
m=trimesh.load(f'/tmp/hero/m/{n}.ply',process=True)
if m.volume<0:m.invert()
P=sorted(m.split(only_watertight=False),key=lambda p:-len(p.faces));log([len(p.faces) for p in P[:8]]);m=P[0] if len(P)<2 else trimesh.util.concatenate([p for p in P if len(p.faces)>2000 and abs(p.volume)>1e-5])
if len(m.faces)>700000:
    V,F=fs.simplify(m.vertices.astype(np.float32),m.faces.astype(np.int32),target_count=700000,agg=3);m=trimesh.Trimesh(V,F,process=True);log('semplificata',len(m.faces),m.bounds)
# solo superficie esterna
I=RayMeshIntersector(m);seen=np.zeros(len(m.faces),bool);c=m.triangles_center+m.face_normals*2e-3;k=90;i=np.arange(k)+.5;ph=np.arccos(1-2*i/k);th=np.pi*(1+5**.5)*i
for d in np.c_[np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)]:
    s=np.flatnonzero(~seen&((m.face_normals@d)>.05))
    if len(s):seen[s]=~I.intersects_any(c[s],np.tile(d,(len(s),1)))
A=m.face_adjacency
for _ in range(4):
    e=seen[A[:,0]]|seen[A[:,1]];s=seen.copy();s[A[e].ravel()]=1;seen=s
log('visibili',seen.mean());m.update_faces(seen);m.remove_unreferenced_vertices();P=m.split(only_watertight=False);m=trimesh.util.concatenate([p for p in P if len(p.faces)>1500]);m.export(O+'clean.ply');log(len(m.faces))
I=RayMeshIntersector(m);H=2048;b=m.bounds;ppu=H/(1.04*(b[1,1]-b[0,1]));cy=b[:,1].mean();W=1536
out=[]
for f,r,d in (('',[1,0,0],[0,0,-1]),('_back',[-1,0,0],[0,0,1]),('_side',[0,0,-1],[-1,0,0])):
    r=np.array(r,float);d=np.array(d,float);cx=m.bounds.mean(0)@r
    X,Y=np.meshgrid((np.arange(W)+.5-W/2)/ppu+cx,-(np.arange(H)+.5-H/2)/ppu+cy)
    Q=X.reshape(-1,1)*r+Y.reshape(-1,1)*np.array([0,1.,0])-d*4
    fi=I.intersects_first(Q,np.tile(d,(len(Q),1))).reshape(H,W);M=fi>=0;N=np.where(M[...,None],m.face_normals[np.maximum(fi,0)],0)
    im=cv2.imread(f'/tmp/hero/{n}{f}_rgba.png',-1);a=im[...,3]>127
    bb=[(k[1].min(),k[1].max(),k[0].min(),k[0].max()) for k in (np.where(a),np.where(M))]
    sx=(bb[0][1]-bb[0][0])/(bb[1][1]-bb[1][0]);sy=(bb[0][3]-bb[0][2])/(bb[1][3]-bb[1][2])
    u,v=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32));mx=((u-bb[1][0])*sx+bb[0][0]).astype(np.float32);my=((v-bb[1][2])*sy+bb[0][2]).astype(np.float32)
    sd=lambda k:np.clip(nd.distance_transform_edt(k)-nd.distance_transform_edt(~k),-60,60).astype(np.float32)
    T=sd(M);af=a.astype(np.float32);k0=cv2.remap(af,mx,my,1)>.5
    q=4;Tq=cv2.resize(T,None,fx=1/q,fy=1/q,interpolation=3);h_,w_=Tq.shape;Sq=cv2.resize(sd(k0),(w_,h_),interpolation=3);uu,vv=np.meshgrid(np.arange(w_,dtype=np.float32),np.arange(h_,dtype=np.float32));fx=np.zeros_like(Tq);fy=np.zeros_like(Tq)
    for sig in (24,14,8,5):
        for it in range(90):
            C=cv2.remap(Sq,uu+fx,vv+fy,1,borderMode=1);e=(C-Tq)/q;gy,gx=np.gradient(C/q);nn=gx**2+gy**2+.1*e**2+.05;w=np.exp(-(Tq/q/6)**2);W_=cv2.GaussianBlur(w,(0,0),sig)+.03
            fx+=.6*cv2.GaussianBlur(-e*gx/nn*w,(0,0),sig)/W_;fy+=.6*cv2.GaussianBlur(-e*gy/nn*w,(0,0),sig)/W_
    FX=cv2.resize(fx,(W,H))*q;FY=cv2.resize(fy,(W,H))*q;mx2=cv2.remap(mx,u+FX,v+FY,1,borderMode=1);my2=cv2.remap(my,u+FX,v+FY,1,borderMode=1)
    k1=cv2.remap(af,mx2,my2,1)>.5;log(f or 'fronte','IoU',round((k0&M).sum()/(k0|M).sum(),3),round((k1&M).sum()/(k1|M).sum(),3),'max',round(float(np.hypot(FX,FY)[M].max()),1))
    if f=='':
        # tratti del volto: righe [y mesh, spostamento] nella vista frontale, sfumate verso le orecchie
        sys.path.insert(0,'/tmp/hero');from marks import L as K
        if 'face' in K[n]:
            q=K[n]['face'];ry=np.array(q['rows'],np.float32);wx=np.clip((q['w'][1]-abs(u-q['cx']))/(q['w'][1]-q['w'][0]),0,1);wx=wx*wx*(3-2*wx)
            dy=np.interp(v[:,0],ry[:,0],ry[:,1])[:,None].astype(np.float32);on=np.interp(v[:,0],[ry[0,0],ry[1,0],ry[-2,0],ry[-1,0]],[0,1,1,0])[:,None];dy=cv2.GaussianBlur(np.repeat(dy,W,1),(0,0),3)
            a_,b_=(u+q['dx']*wx*on).astype(np.float32),(v+dy*wx).astype(np.float32);mx2,my2=cv2.remap(mx2,a_,b_,1),cv2.remap(my2,a_,b_,1)
    np.savez(f'{O}reg{f}.npz',mx=mx2,my=my2,M=M,ppu=ppu,cx=cx,cy=cy,r=r,d=d)
    w=cv2.remap(im[...,:3],mx2,my2,2);g=np.clip(N@(-d*.8+r*.3+np.array([0,.5,0])),0,1)*255;ed=cv2.Canny(cv2.GaussianBlur(g.astype(np.uint8),(0,0),1.5),40,100)>0
    g=np.repeat(g[...,None],3,2).astype(np.uint8);o=w.copy();o[ed]=(0,255,255);out+=[o[:,300:1236],g[:,300:1236]]
cv2.imwrite(O+'reg.jpg',cv2.resize(np.hstack(out),None,fx=.36,fy=.36,interpolation=3))
