# h3.py nome : pesi, posa di riposo del gioco, normali, orm, maschera, esportazione
import numpy as np,trimesh,cv2,sys,json,base64,subprocess,time
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector
from marks import L,inv
n=sys.argv[1];q=L[n];O=f'/tmp/hero/w/{n}_';P=inv(n);t0=time.time();log=lambda *a:print(*a,round(time.time()-t0,1),flush=True)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
g=np.load(O+'g.npz');V,F,uv,N,low=g['V'],g['F'],g['uv'],g['N'],g['low'];hi=trimesh.load(O+'clean.ply',process=True);Ih=RayMeshIntersector(hi)
D=json.load(open('/tmp/hero/joints.json'));K=D['keys'];ws,sy=q['ws'],q['sy'];J={k:np.array(v)*[ws,sy,ws] for k,v in D[q['build']].items()}
def deep(xy):
    a=Ih.intersects_location(np.array([[xy[0],xy[1],5.]]),np.array([[0,0,-1.]]),multiple_hits=True)[0][:,2];return np.array([xy[0],xy[1],(a.max()+a.min())/2 if len(a) else 0.])
cx=P((505,900))[0]*0+P((L[n]['mouth'][0],300))[0]
j={k:deep(P(q[k])) for k in ('arm','fore','hand','thigh','shin','foot')}
c=lambda y:deep((cx,P((505,y))[1]));neck,head,spine,hips=c(q['neck']),c(q['head']),c(q['spine']),c((q['thigh'][1]*2+q['spine'])/3)
top=hi.vertices[:,1].max();bot=hi.vertices[:,1].min();print({k:v.round(3).tolist() for k,v in j.items()},neck.round(3),head.round(3),spine.round(3))
mir=lambda p:np.array([2*cx-p[0],p[1],p[2]])
B=['hips','spine','neck','head']+[b+s for s in 'LR' for b in ('arm','fore','hand','thigh','shin','foot')];ix={b:i for i,b in enumerate(B)}
seg={'hips':(hips+[0,-.02,0],spine),'spine':(spine,neck),'neck':(neck,head),'head':(head,np.array([head[0],top-.02,head[2]]))}
for s in 'LR':
    m=(lambda p:p) if s=='L' else mir
    J_={k:m(v) for k,v in j.items()};tip=J_['hand']+(J_['hand']-J_['fore'])*.55
    seg.update({'arm'+s:(J_['arm'],J_['fore']),'fore'+s:(J_['fore'],J_['hand']),'hand'+s:(J_['hand'],tip),'thigh'+s:(J_['thigh'],J_['shin']),'shin'+s:(J_['shin'],J_['foot']),'foot'+s:(J_['foot'],np.array([J_['foot'][0]*1.06,bot+.02,J_['foot'][2]+.16]))})
key=np.round(V*1e5).astype(np.int64);_,first,iv=np.unique(key,axis=0,return_index=True,return_inverse=True);iv=iv.ravel();WV=V[first];WF=iv[F];WF=WF[(WF[:,0]!=WF[:,1])&(WF[:,1]!=WF[:,2])&(WF[:,0]!=WF[:,2])]
np.savez(O+'bones.npz',V=WV*10,F=WF,B=np.array([[seg[b][0],seg[b][1]] for b in B])*10,names=np.array(B))
r=subprocess.run(['/usr/local/bin/python3.13','/tmp/hero/hb.py',n],capture_output=True,text=True);print(r.stdout[-300:],r.stderr[-300:])
W=np.load(O+'heat.npy').astype(float)
bad=W.sum(1)<.01
if bad.any():_,k=cKDTree(WV[~bad]).query(WV[bad]);W[bad]=W[~bad][k]
# la testa resta rigida, il collo si piega sotto il mento
y=WV[:,1];hd=ss(head[1]-.012,head[1]+.022,y)*(abs(WV[:,0]-cx)<.2);front=(WV[:,2]>head[2]+.03)*(abs(WV[:,0]-cx)<.09);hd=np.maximum(hd,ss(neck[1]+.01,neck[1]+.05,y)*front*ss(head[2]+.03,head[2]+.08,WV[:,2]));W=W/W.sum(1)[:,None]*(1-hd[:,None]);W[:,ix['head']]+=hd
if n=='skan':  # gonna di maglia: segue bacino e cosce, mai gli stinchi
    k=y>P((505,905))[1]
    for s in 'LR':
        W[k,ix['thigh'+s]]+=W[k,ix['shin'+s]];W[k,ix['shin'+s]]=0
W/=W.sum(1)[:,None]
E_=np.vstack([WF[:,[0,1]],WF[:,[1,2]],WF[:,[2,0]]]);E_=np.vstack([E_,E_[:,::-1]]);cnt=np.bincount(E_[:,0],minlength=len(WV))[:,None]+1e-9;rigid=W[:,ix['head']]>.99
for _ in range(3):
    s=np.stack([np.bincount(E_[:,0],W[E_[:,1],k],len(WV)) for k in range(len(B))],1);W=np.where(rigid[:,None],W,.5*W+.5*s/cnt)
W=W[iv];o=np.argsort(-W,1)[:,:4];wt=np.take_along_axis(W,o,1);wt[wt<.02]=0;wt/=wt.sum(1)[:,None]
S=(J['armL'][1]-J['footL'][1])/(j['arm'][1]-j['foot'][1]);S*=1.0;log('scala',S,'altezza',(top-bot)*S)
def rot(u,v):
    u,v=u/np.linalg.norm(u),v/np.linalg.norm(v);c=np.cross(u,v);k=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]);return np.eye(3)+k+k@k/(1+u@v)
def limb(A,Bb,A2,B2):
    u=(Bb-A)/np.linalg.norm(Bb-A);k=np.linalg.norm(B2-A2)/(np.linalg.norm(Bb-A)*S);R=rot(Bb-A,B2-A2);M=S*R@(np.eye(3)+(k-1)*np.outer(u,u));return M,A2-M@A
X={};z0=lambda p:np.array([cx,p[1],p[2]])
ky=(J['armL'][1]-J['thighL'][1])/((j['arm'][1]-j['thigh'][1]));M=np.diag([S,ky,S]);sh=j['arm'];t=np.array([0,J['armL'][1],J['armL'][2]])-M@z0(sh);X['spine']=(M,t);X['hips']=(M,np.array([0,J['thighL'][1],J['thighL'][2]])-M@z0(j['thigh']))
# collo e testa: partono dal busto alla quota del collo
base=M@z0(neck)+t;X['neck']=(S*np.eye(3),base-S*z0(neck));X['head']=X['neck']
pv=c(q['mouth'][1]-22);dz=J['head'][2]-(S*pv+X['head'][1])[2];X['head']=(S*np.eye(3),X['head'][1]+[0,0,np.clip(dz,-.03,.03)]);X['neck']=(S*np.eye(3),X['neck'][1]+[0,0,np.clip(dz,-.03,.03)*.4])
up=.02;X['head']=(X['head'][0],X['head'][1]+[0,up,0]);X['neck']=(X['neck'][0],X['neck'][1]+[0,up*.6,0])
print('testa y gioco',J['head'][1],'qui',(S*head+X['head'][1])[1],'cima',(S*top+X['head'][1][1]))
for s in 'LR':
    m=(lambda p:p) if s=='L' else mir;p={k:m(v) for k,v in j.items()};G=lambda b:J[b+s]
    X['arm'+s]=limb(p['arm'],p['fore'],G('arm'),G('fore'));X['fore'+s]=limb(p['fore'],p['hand'],G('fore'),G('hand'));X['hand'+s]=X['fore'+s]
    X['thigh'+s]=limb(p['thigh'],p['shin'],G('thigh'),G('shin'));X['shin'+s]=limb(p['shin'],p['foot'],G('shin'),G('foot'))
    # suole a terra e punte appena aperte
    yw=-.13*(1 if s=='L' else -1);c_,s_=np.cos(yw),np.sin(yw);R=S*np.array([[c_,0,s_],[0,1,0],[-s_,0,c_]]);R[1]*= (G('foot')[1])/((p['foot'][1]-bot)*S);X['foot'+s]=(R,G('foot')-R@p['foot'])
# via le mani: restano quelle del gioco, con le dita articolate
ax=(j['hand']-j['fore'])/np.linalg.norm(j['hand']-j['fore']);VV=V.copy();VV[:,0]=np.where(VV[:,0]<cx,2*cx-VV[:,0],VV[:,0]);tw=(VV-j['hand'])@ax-q.get('wrist',.014);hand=(tw>0)&(VV[:,0]>j['fore'][0]-.02)&(VV[:,1]<j['fore'][1])
# il polso finisce con un taglio netto: i vertici oltre il piano ci vengono riportati sopra
keep=~hand[F].all(1);sn=np.zeros(len(V),bool);sn[F[keep]]=1;sn&=hand;AX=np.repeat(ax[None],len(V),0);AX[V[:,0]<cx,0]*=-1;V[sn]-=AX[sn]*tw[sn,None]
F2=F[keep];use=np.unique(F2);re=np.full(len(V),-1);re[use]=np.arange(len(use));F2=re[F2]
P2=np.zeros_like(V);N2=np.zeros_like(V)
for k in range(4):
    for b,i in ix.items():
        h=(o[:,k]==i)&(wt[:,k]>0)
        if h.any():M,t=X[b];P2[h]+=wt[h,k:k+1]*(V[h]@M.T+t);N2[h]+=wt[h,k:k+1]*(N[h]@np.linalg.inv(M))
N2/=np.linalg.norm(N2,axis=1)[:,None]+1e-12
# mandibola: quanto scende ogni vertice quando la bocca si apre
mo,w0=g['mo'],float(g['w0']);dx=abs(V[:,0]-mo[0]);below=(V[:,1]<mo[1]-1e-6)|low;chin=head[1]
jw=below*ss(w0*2.1,w0*.2,dx)*ss(P((505,q['neck']+6))[1],mo[1]-.02,V[:,1])*ss(head[2],head[2]+.06,V[:,2]);jw=np.where(low|(abs(V[:,1]-mo[1])<1e-6),jw*ss(w0*.98,w0*.55,dx),jw);jw*=(W[:,ix['head']]>.3)
mp=np.array([mo[0],mo[1],float(g['zf'])]);mp=X['head'][0]@mp+X['head'][1]
print('bocca',mp.round(4),'limiti',P2[use].min(0).round(3),P2[use].max(0).round(3),'tri',len(F2))
kidx=np.array([K.index(b) for b in B],np.uint8);wq=np.round(wt*255).astype(int);wq[:,0]+=255-wq.sum(1)
b64=lambda x:base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()
out={'ws':ws,'sy':sy,'count':len(use),'mouth':[round(float(x),4) for x in mp],'mouthWidth':round(float(w0*S*2),4),'pos':b64(np.round(P2[use]*1e4).astype('<i2')),'n':b64(np.round(N2[use]*127).astype(np.int8)),'uv':b64(np.round(uv[use].clip(0,1)*65535).astype('<u2')),'joints':b64(kidx[o[use]].astype(np.uint8)),'weights':b64(wq[use].astype(np.uint8)),'jaw':b64(np.round(jw[use]*255).astype(np.uint8)),'idx':b64(F2.astype('<u2'))}
np.savez(O+'rest.npz',P=P2[use],F=F2,o=o[use],w=wt[use],uv=uv[use],jw=jw[use],N=N2[use])
# --- texture
R=2048;ok,T,b,ps,nh,gn,lab,AO,col=[g[k] for k in ('ok','T','b','ps','nh','gn','lab','ao','col')];M=np.zeros(R*R,bool);M[ok]=1;ii=nd.distance_transform_edt(~M.reshape(R,R),return_distances=False,return_indices=True)
def put(x):
    x=np.asarray(x,np.float32).reshape(len(ok),-1);im=np.zeros((R*R,x.shape[1]),np.float32);im[ok]=x;return im.reshape(R,R,-1)[ii[0],ii[1]]
A_,B_,C_=[V[F[:,i]] for i in range(3)];a,bb,d=[uv[F[:,i]] for i in range(3)];e1,e2=B_-A_,C_-A_;u1,u2=bb-a,d-a;r=1/(u1[:,0]*u2[:,1]-u2[:,0]*u1[:,1]+1e-20)
tt=((e1*u2[:,1:]-e2*u1[:,1:])*r[:,None])[T];bt=((e2*u1[:,:1]-e1*u2[:,:1])*r[:,None])[T]
t=tt-gn*(tt*gn).sum(1)[:,None];t/=np.linalg.norm(t,axis=1)[:,None]+1e-12;bq=np.cross(gn,t);bq*=np.sign((bq*bt).sum(1))[:,None]
nt=np.stack([(nh*t).sum(1),(nh*bq).sum(1),np.maximum((nh*gn).sum(1),.3)],1)
Lp=lab[:,0];Lim=put(Lp)[...,0];sm=lambda x,s:cv2.GaussianBlur(x,(0,0),s)
yy=ps[:,1];ylev=lambda px:P((505,px))[1];ang=np.degrees(np.arctan2(lab[:,2],lab[:,1]));ch=np.hypot(lab[:,1],lab[:,2])
head_=(yy>ylev(q['neck']))&(abs(ps[:,0]-cx)<.2)
# rilievo fine dalla fotografia: trama, cuciture, barba
hgt=np.clip(sm(Lim,1.0)-sm(Lim,6),-13,13);gy,gx=np.gradient(hgt);pl_=(ch<13)&(Lp>17)&~head_&(n=='skan');amp=np.where(head_,.028,np.where(pl_,.024,.055));nt/=np.linalg.norm(nt,axis=1)[:,None]+1e-9
nt[:,0]-=amp*gx.ravel()[ok];nt[:,1]-=amp*gy.ravel()[ok];nt/=np.linalg.norm(nt,axis=1)[:,None]
side=abs(ps[:,0]-cx);armz=(side>np.interp(ps[:,1],[j['hand'][1],j['arm'][1]],[abs(j['hand'][0]-cx)-.075,abs(j['arm'][0]-cx)*.92]))&(ps[:,1]>j['hand'][1]-.17)
rough=np.full(len(ok),.86);metal=np.zeros(len(ok));shirt=np.zeros(len(ok));pants=np.zeros(len(ok));skin=np.zeros(len(ok))
isk=(ang>28)&(ang<78)&(ch>13)&(Lp>34)
if n=='skan':
    skin=isk&(head_|(armz&(yy<ylev(480))&(yy>ylev(570)))|(armz&(yy<ylev(660))))
    plate=(ch<13)&(Lp>17)&~head_&(yy<ylev(q['neck']));boots=(yy<ylev(1330));trous=(yy<ylev(905))&(yy>ylev(1010));metal=(plate&~boots&~trous).astype(float)
    brass=(lab[:,2]>13)&(ch>=13)&(Lp>28)&~head_&~skin&(yy>ylev(1330));metal=np.maximum(metal,brass*.8);rough=np.where(metal>.4,.44-.004*np.clip(Lp-45,-25,30),.85)
else:
    belt=dict(edo=640,salo=678,aaron=680)[n];boot=dict(edo=1300,salo=1370,aaron=1310)[n]
    ar=dict(edo=(0,430,99),salo=(0,560,0),aaron=(0,99999,0))[n]
    skin=isk&(head_|(yy>ylev(q['neck']+75))&(side<.09)|armz)
    upper=(yy>ylev(belt))|armz;shirt=upper&~head_&~skin
    if n=='edo':shirt&=(ang<45)&(ch>9)
    if n=='salo':shirt&=~((ch>28)|((side<abs(j['arm'][0]-cx)*.98)&(Lp>42)));vest=upper&(ch>28)&(Lp>40);rough=np.where(vest,.78,rough)
    pants=~upper&((yy<ylev(belt+34))|(Lp>17))&(yy>ylev(boot));shoes=yy<ylev(boot);rough=np.where(shoes,.62,rough)
    if n=='edo':
        watch=armz&(yy<ylev(660))&~isk;metal=np.where(watch,.8,metal);rough=np.where(watch,.35,rough);shirt&=~watch
if n!='skan':
    from scipy.spatial import cKDTree
    slv=dict(edo=(430,99),salo=(99999,0),aaron=(99999,0))[n]
    fa=armz&(yy<ylev(slv[0]+14))&(yy>ylev(645)) if slv[0]<9999 else np.zeros(len(ok),bool)
    legs=~armz&(yy<ylev(belt+30))&(yy>ylev(boot-70));Lm=np.median(Lp[legs&(ch<12)])
    jobs=[(fa,(ch<11)|(ang<33)|(Lp<30)),(legs,(Lp>Lm+17)|(isk&(Lp>Lm+8)))]
    if n=='salo':
        # lo scollo: niente arancione del gilet sul colletto
        tl,bl,tr,br=[P(k) for k in ((452,262),(510,404),(582,262),(526,404))];xl=np.interp(yy,[bl[1],tl[1]],[bl[0],tl[0]]);xr=np.interp(yy,[br[1],tr[1]],[br[0],tr[0]])
        vee=(yy>bl[1])&(yy<ylev(245))&(ps[:,0]>xl+.004)&(ps[:,0]<xr-.004)&(ps[:,2]>j['arm'][2])&((ch<14)|(ch>31));jobs.append((vee,ch>31))
    if n=='aaron':
        # il collo: via l'ombra del cappuccio presa dalla vista laterale
        nk=(yy<ylev(165))&(yy>ylev(262))&(side<.12);lv=nk&isk&(yy<ylev(222))&(yy>ylev(240));hw=np.percentile(side[lv],96);zf=np.percentile(ps[lv,2],99);zc=zf-hw*1.05;nk&=(np.hypot((ps[:,0]-cx)/hw,(ps[:,2]-zc)/(hw*1.1))<1.13)&(ps[:,2]>zc-hw*.75)&((yy<ylev(205))|(ps[:,2]<zc+hw*.15));jobs.append((nk,(Lp<36)|(ch<12)));print('collo',hw,zf,nk.sum(),flush=True)
    for zone,bad in jobs:
        bad=zone&bad
        if bad.sum()<50:continue
        bi=np.zeros(R*R,np.uint8);bi[ok[bad]]=1;bi=cv2.dilate(bi.reshape(R,R),np.ones((9,9),np.uint8)).ravel()[ok]>0;bad=bi&zone;good=np.flatnonzero(zone&~bad)[::3]
        dd,jj=cKDTree(ps[good]).query(ps[bad],k=24,workers=4);wv=1/(dd+.004);src=np.asarray(col)[good[jj]];col=np.array(col);col[bad]=(src*wv[...,None]).sum(1)/wv.sum(1)[:,None]
        if zone is fa:skin=np.asarray(skin)|bad;shirt=np.asarray(shirt)&~bad
        elif n=='aaron' and zone is nk:skin=np.asarray(skin)|bad;shirt=np.asarray(shirt)&~bad
        elif zone is legs:pants=np.asarray(pants)|bad
        else:shirt=np.asarray(shirt)|bad;rough=np.where(bad,.86,rough)
        print('ripulito',int(bad.sum()),int(zone.sum()))
skin=np.asarray(skin,float);rough=np.where(skin>.5,.56-.05*np.clip((Lp-60)/15,0,1),rough);hair=head_&(Lp<34);rough=np.where(hair,.62,rough)
soft=lambda x,s:sm(put(x)[...,0],s)
# attenua le ombre fotografate: l'occlusione vera la mette il motore
rgb=put(col);lift=1.0
cv2.imwrite(O+'albedo_f.png',(np.clip(rgb*lift,0,1)*255).round().astype(np.uint8));cv2.imwrite(O+'normal.png',((put(nt)[...,::-1]*.5+.5)*255).clip(0,255).round().astype(np.uint8))
cv2.imwrite(O+'orm.png',(np.dstack([soft(metal,1.2),soft(rough,1.0),put(AO**1.15)[...,0]])*255).clip(0,255).astype(np.uint8))
cv2.imwrite(O+'mask.png',(np.dstack([soft(skin,1.5),soft(np.asarray(pants,float),1.5),soft(np.asarray(shirt,float),1.5)])*255).clip(0,255).astype(np.uint8))
w_=np.asarray(skin>.5)&armz&(yy<ylev(q['hand'][1]-20));m_=lambda k:[round(float(x),4) for x in np.clip(col[np.asarray(k)>.5],0,1).mean(0)[::-1]] if (np.asarray(k)>.5).sum()>50 else None
out.update(hand=m_(w_) or m_(skin),shirt=m_(shirt),pants=m_(pants));out['hand']=[.755,.598,.535] if n=='aaron' else out['hand'];out['handBase']=[.8395,.6321,.5187];print({k:out[k] for k in ('hand','shirt','pants','mouth','mouthWidth')})
A='/home/user/ultimoturno2/build_apk/assets/'
open(A+f'hero-{n}-data.js','w').write(f"/* {n}: figura originale legata allo scheletro {q['build']} (metri*1e4). Costruita con tools/hero_kit, vedi docs/PERSONAGGI.md. */\n(h=>{{(h.UT_HERO_MESH||(h.UT_HERO_MESH={{}})).{n}="+json.dumps(out,separators=(',',':'))+"})(typeof window==='undefined'?globalThis:window);\n")
from PIL import Image
im=lambda f,s:Image.fromarray(cv2.cvtColor(cv2.imread(O+f+'.png'),cv2.COLOR_BGR2RGB)).resize((s,s),Image.LANCZOS)
im('albedo_f',2048).save(A+f'actor-media/hero-{n}-albedo.webp',quality=86,method=5);im('normal',1024).save(A+f'actor-media/hero-{n}-normal.webp',quality=88,method=5);im('orm',1024).save(A+f'actor-media/hero-{n}-orm.webp',quality=84,method=5)
if n!='skan':im('mask',512).save(A+f'actor-media/hero-{n}-mask.webp',quality=80,method=5)
log('scritto')
