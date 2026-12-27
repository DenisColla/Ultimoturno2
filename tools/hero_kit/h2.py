# h2.py nome : mesh di gioco (testa piu fitta, taglio delle labbra), texture 2048, normali, orm, occlusione
import numpy as np,trimesh,cv2,sys,time,xatlas,fast_simplification as fs
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from marks import L,inv
n=sys.argv[1];q=L[n];O=f'/tmp/hero/w/{n}_';t0=time.time();log=lambda *a:print(*a,round(time.time()-t0,1),flush=True)
hi=trimesh.load(O+'clean.ply',process=True);P=inv(n);HV=np.array(hi.vertices);HN=np.array(hi.vertex_normals)
yn=P((505,q['neck']))[1];mo=P(q['mouth']);w0=abs(P((q['mouth'][0]+q['mw'],q['mouth'][1]))[0]-mo[0])
from trimesh.ray.ray_pyembree import RayMeshIntersector
Ih=RayMeshIntersector(hi)
# semplifica con la testa ingrandita: conserva naso, occhi e barba
def warp(V):
    k=np.clip((V[:,1]-yn+.03)/.06,0,1);k=k*k*(3-2*k);c=np.array([mo[0],yn,HV[HV[:,1]>yn][:,2].mean()]);return V+(V-c)*(k[:,None]*1.1)
TRI=17000;Vw=warp(HV);V,F=fs.simplify(Vw.astype(np.float32),hi.faces.astype(np.int32),target_count=TRI,agg=5)
# torna alle posizioni vere: vicino sulla mesh densa ingrandita
_,j=cKDTree(Vw).query(V);l=trimesh.Trimesh(HV[j],F,process=True);l.update_faces(l.nondegenerate_faces());l.remove_unreferenced_vertices();log('tri',len(l.faces))
# taglio lungo la bocca: i triangoli attraversati si dividono sul piano, il labbro inferiore ha vertici propri
V=list(map(tuple,l.vertices));F=[tuple(f) for f in l.faces];ym=mo[1];A=np.array(V);zf=A[(abs(A[:,0]-mo[0])<w0)&(abs(A[:,1]-ym)<.03)][:,2].max()
def zone(f):
    c=A[list(f)].mean(0);return abs(c[0]-mo[0])<w0*1.0 and c[2]>zf-.07
out=[];cut={};side={}
def mid(a,b):
    k=(min(a,b),max(a,b))
    if k not in cut:
        p,r=np.array(V[k[0]]),np.array(V[k[1]]);t=(ym-p[1])/(r[1]-p[1]);V.append(tuple(p+(r-p)*t));cut[k]=len(V)-1
    return cut[k]
low={}
def dup(i):
    if i not in low:V.append(V[i]);low[i]=len(V)-1
    return low[i]
for f in F:
    s=[V[i][1]>=ym for i in f]
    if not zone(f) or all(s) or not any(s):out.append(f);continue
    k=next(i for i in range(3) if s[i]!=s[(i+1)%3] and s[i]!=s[(i+2)%3]);a,b,c=f[k],f[(k+1)%3],f[(k+2)%3];ab,ac=mid(a,b),mid(a,c)
    if s[k]:out.append((a,ab,ac));out+=[(dup(ab),b,c),(dup(ab),c,dup(ac))]
    else:out.append((a,dup(ab),dup(ac)));out+=[(ab,b,c),(ab,c,ac)]
# triangoli vicini che usano ancora lo spigolo non tagliato: li divido senza duplicare (angoli della bocca)
fin=[]
for f in out:
    ks=[(min(f[i],f[(i+1)%3]),max(f[i],f[(i+1)%3])) for i in range(3)];h=[i for i in range(3) if ks[i] in cut and f[i]<len(A) and f[(i+1)%3]<len(A)]
    if len(h)==1:
        i=h[0];a,b,c=f[i],f[(i+1)%3],f[(i+2)%3];m=cut[ks[i]];fin+=[(a,m,c),(m,b,c)]
        if m in low:pass
    else:fin.append(f)
V=np.array(V);F=np.array(fin);log('taglio',len(cut),len(F))
# ai due angoli il vertice basso torna su quello alto (stessa posizione): il morph lo tiene chiuso
_,j=cKDTree(HV).query(V);N=HN[j]
jaw=np.zeros(len(V),bool);jaw[list(low.values())]=1
S=warp(V)
at=xatlas.Atlas();at.add_mesh(S.astype(np.float32),F.astype(np.uint32));co=xatlas.ChartOptions();co.max_cost=6.;co.normal_deviation_weight=1.2;po=xatlas.PackOptions();po.resolution=2048;po.padding=4;po.bilinear=True;at.generate(co,po);vm,ix,uv=at[0];log('charts',at.chart_count,at.width,at.height,round(at.utilization,2),'verts',len(vm),'atlas',at.atlas_count)
GV,GN,F=V[vm],N[vm],ix.astype(int);uv=uv*[at.width/max(at.width,at.height),at.height/max(at.width,at.height)] if at.width!=at.height else uv
low_=jaw[vm];R=2048
I2=RayMeshIntersector(trimesh.Trimesh(np.c_[uv*R,np.zeros(len(uv))],F,process=False));g=np.arange(R)+.5;X,Y=np.meshgrid(g,g);Q=np.c_[X.ravel(),Y.ravel(),np.full(R*R,5.)]
tid=np.concatenate([I2.intersects_first(o,np.tile([0,0,-1.],(len(o),1))) for o in np.array_split(Q,8)]);ok=np.flatnonzero(tid>=0);T=tid[ok];p=Q[ok,:2]
A,B,C=[uv[F[T,k]]*R for k in range(3)];d=(B[:,0]-A[:,0])*(C[:,1]-A[:,1])-(B[:,1]-A[:,1])*(C[:,0]-A[:,0])
b1=((p[:,0]-A[:,0])*(C[:,1]-A[:,1])-(p[:,1]-A[:,1])*(C[:,0]-A[:,0]))/d;b2=((B[:,0]-A[:,0])*(p[:,1]-A[:,1])-(B[:,1]-A[:,1])*(p[:,0]-A[:,0]))/d;b=np.c_[1-b1-b2,b1,b2]
pos=sum(GV[F[T,k]]*b[:,k:k+1] for k in range(3)).astype(np.float32);gn=sum(GN[F[T,k]]*b[:,k:k+1] for k in range(3));gn/=np.linalg.norm(gn,axis=1)[:,None]+1e-9
dd,j=cKDTree(HV).query(pos,k=8,workers=4);sg=np.median(dd[:,3])*1.1;ww=np.exp(-(dd/sg)**2)+1e-9;nh=(HN[j]*ww[...,None]).sum(1);nh/=np.linalg.norm(nh,axis=1)[:,None]+1e-9
# posizione sulla superficie densa: il punto di gioco spostato lungo la normale, senza salti tra i vertici
off=(((HV[j]-pos[:,None])*nh[:,None]).sum(2)*ww).sum(1)/ww.sum(1);ps=(pos+nh*off[:,None]).astype(np.float32);log('texel',len(ok))
col=np.zeros((len(ok),3),np.float32);wt=np.zeros(len(ok),np.float32)
inv_y=lambda py:P((505,py))[1]
xsh=abs(P(q['arm'])[0]-mo[0])*.92;ysh=P(q['arm'])[1];hx=P(q['hand']);xlo=abs(hx[0]-mo[0])-.075;ylo=hx[1]
def samp(M,uu,vv,it):
    n_=len(uu);w=8192;h=-(-n_//w);U=np.zeros(h*w,np.float32);Vv=U.copy();U[:n_]=uu;Vv[:n_]=vv
    return cv2.remap(M,U.reshape(-1,w),Vv.reshape(-1,w),it,borderMode=1).reshape(h*w,-1)[:n_]
def view(f,mirror,gain,pw):
    r=np.load(f'{O}reg{f}.npz');H,W=r['M'].shape;ppu,cx,cy,rv,dv=float(r['ppu']),float(r['cx']),float(r['cy']),r['r'],r['d']
    im=cv2.imread(f'/tmp/hero/{n}{f}_rgba.png',-1);a=im[...,3];rgb=im[...,:3].astype(np.float32)/255
    er=cv2.erode((a>127).astype(np.uint8),np.ones((5,5)))>0;ii=nd.distance_transform_edt(~er,return_distances=False,return_indices=True);rgb=rgb[ii[0],ii[1]].astype(np.float32)
    qq=(ps*[-1,1,1] if mirror else ps).astype(np.float32);nn=nh*[-1,1,1] if mirror else nh
    u=((qq@rv-cx)*ppu+W/2-.5).astype(np.float32);v=((cy-qq[:,1])*ppu+H/2-.5).astype(np.float32)
    mx=samp(r['mx'],u,v,1)[:,0];my=samp(r['my'],u,v,1)[:,0];c=samp(rgb,mx,my,2);f0=np.clip(-(nn@dv),0,1)
    gX,gY=np.meshgrid((np.arange(W)+.5-W/2)/ppu+cx,-(np.arange(H)+.5-H/2)/ppu+cy)
    def depth(mi):
        s=np.array([-1,1,1]) if mi else 1;rv_,dv_=rv*s,dv*s;o=gX.reshape(-1,1)*rv_+gY.reshape(-1,1)*np.array([0,1.,0])-dv_*4
        fi=Ih.intersects_first(o,np.tile(dv_,(len(o),1)));D=np.full(H*W,99.,np.float32);h=fi>=0;t=hi.triangles[fi[h]];nf=hi.face_normals[fi[h]]
        lam=((t[:,0]-o[h])*nf).sum(1)/(nf@dv_);D[h]=(o[h]+lam[:,None]*dv_)@dv_;return D.reshape(H,W)
    D0=depth(mirror);dep=ps@(dv*([-1,1,1] if mirror else 1));De=cv2.erode(D0,np.ones((3,3)));ok_=dep<samp(De,u,v,0)[:,0]+.03
    # lontano dai salti di profondita: niente colore del braccio sul fianco
    Db=cv2.erode(np.where(D0>90,99,D0).astype(np.float32),cv2.getStructuringElement(2,(25,25)));ok_&=dep<samp(Db,u,v,0)[:,0]+.07
    if mirror:
        D1=cv2.erode(depth(False),np.ones((3,3)));ok_&=(qq@dv)<samp(D1,u,v,0)[:,0]+.05
    if f=='_side':
        x0,y0,x1,y1=q['sidearm'];fr=inv_y(q['fore'][1]);arm=abs(ps[:,0]-mo[0])>np.interp(ps[:,1],[ylo,ysh],[xlo,xsh])
        ok_&=arm|~((mx>x0)&(mx<x1)&(my>y0)&(my<y1))
    w=gain*f0**pw*ok_*(f0>.15);log(f or 'fronte',mirror,round(ok_.mean(),2),round((w>.02).mean(),2));return c,w.astype(np.float32)
for a in (('',0,1.7,3),('_back',0,1.6,3),('_side',0,.9,4),('_side',1,.9,4)):
    c,w=view(*a);w=w**2.5;col+=c*w[:,None];wt+=w
good=wt>1e-4;col[good]/=wt[good,None];log('coperti',good.mean())
s=np.flatnonzero(good)[::3];bad=np.flatnonzero(~good);dd,jj=cKDTree(np.c_[ps[s],nh[s]*.03]).query(np.c_[ps[bad],nh[bad]*.03],k=4,workers=4);ww=1/(dd+1e-3)**2;col[bad]=(col[s][jj]*ww[...,None]).sum(1)/ww.sum(1)[:,None]
M=np.zeros(R*R,bool);M[ok]=1;ii=nd.distance_transform_edt(~M.reshape(R,R),return_distances=False,return_indices=True)
def put(x,fill=True):
    x=x.reshape(len(ok),-1);im=np.zeros((R*R,x.shape[1]),np.float32);im[ok]=x;im=im.reshape(R,R,-1);return im[ii[0],ii[1]] if fill else im
# occlusione sulla mesh densa, per vertice
def ao():
    k=48;i=np.arange(k)+.5;ph=np.arccos(1-2*i/k);th=np.pi*(1+5**.5)*i;D=np.c_[np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)]
    s=np.arange(0,len(HV),4);a=np.zeros(len(s));t=a.copy()
    for d in D:
        c=HN[s]@d;h=np.flatnonzero(c>.05);o=HV[s[h]]+HN[s[h]]*4e-3;hit=np.zeros(len(h));fi=Ih.intersects_first(o,np.tile(d,(len(h),1)));m=fi>=0;x=np.linalg.norm(hi.triangles_center[fi[m]]-o[m],axis=1);hit[m]=np.exp(-x/.12)
        t[h]+=c[h];a[h]+=c[h]*(1-hit)
    a/=t+1e-9;_,j=cKDTree(HV[s]).query(ps,k=3,workers=4);return a[j].mean(1)
AO=ao();log('ao')
lab=cv2.cvtColor(np.clip(col,0,1).reshape(-1,1,3).astype(np.float32),cv2.COLOR_BGR2LAB).reshape(-1,3)
np.savez(O+'g.npz',V=GV,N=GN,F=F,uv=uv,low=low_,ps=ps,ok=ok,lab=lab,col=col,ao=AO,gn=gn,nh=nh,T=T,b=b.astype(np.float32),mo=mo,w0=w0,yn=yn,zf=zf)
alb=put(col);cv2.imwrite(O+'albedo.png',(np.clip(alb,0,1)*255).round().astype(np.uint8));log('fine')
