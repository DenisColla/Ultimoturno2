import cv2,numpy as np,json,base64,os,sys
from scipy.spatial import Delaunay
from scipy import ndimage as nd
# Uso: python3 kitbash.py (monta le tavole mancanti in kit/), poi python3 mesh.py (forme e texture nel gioco).
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'..','..','build_apk','assets','')
P=lambda n:next(p for p in (os.path.join(HERE,'foto',n+'.webp'),os.path.join(HERE,'kit',n+'.png')) if os.path.exists(p))
# len m, grip px, regioni (x0,y0,x1,y1,semispessore m,tipo) in ordine: l'ultima vince. tipo f piatto, r tondo
W={
'pistol':dict(len=.232,grip=(270,600),cap=.0155,reg=[(0,0,1536,250,.0145,'f'),(60,250,500,1024,.0175,'s'),(560,440,960,1024,.006,'f'),(0,0,260,130,.006,'f'),(1390,0,1510,110,.004,'f')],
  parts=dict(slide=([(110,0,1536,248)],(0,0,0)),mag=([(80,905,480,1024)],None))),
'python':dict(len=.300,grip=(300,640),cap=.0125,reg=[(0,370,420,1024,.0185,'s'),(700,180,1530,330,.0145,'r'),(700,330,1530,420,.011,'r'),(470,360,800,1024,.005,'f'),(260,120,420,330,.005,'f'),(480,228,728,429,.023,'c')],
  parts=dict(drum=([(480,228,726,429)],None))),
'ak':dict(len=.80,grip=(470,590),cap=.021,reg=[(0,380,420,620,.021,'s'),(400,480,560,670,.017,'s'),(560,480,660,560,.006,'f'),(865,330,1140,480,.026,'s'),(1130,300,1536,490,.013,'r'),(1370,315,1440,395,.004,'f'),(650,478,915,780,.0135,'f')],
  parts=dict(mag=([[(648,478),(780,478),(920,740),(860,780),(760,730)]],None),latch='gen')),
'mp5':dict(len=.70,grip=(500,640),cap=.021,reg=[(0,300,520,640,.022,'s'),(420,540,600,770,.018,'s'),(600,540,790,640,.006,'f'),(912,330,1200,490,.026,'s'),(1195,340,1536,480,.03,'c'),(545,240,680,325,.013,'f'),(1170,240,1290,330,.010,'f'),(770,500,980,860,.0115,'f')],
  parts=dict(mag=([[(778,500),(905,500),(985,820),(890,850)]],None),latch='gen')),
'shotgun':dict(len=.86,grip=(455,560),cap=.019,reg=[(0,430,480,680,.021,'s'),(560,520,700,560,.005,'f'),(900,395,1536,445,.012,'c'),(900,440,1536,520,.013,'c'),(905,432,1225,520,.024,'s')],
  parts=dict(pump=([(905,440,1225,524)],(0,0,0)))),
'm870':dict(src='m870',len=.84,grip=(455,560),cap=.019,reg=[(0,430,480,680,.021,'s'),(555,430,745,520,.024,'f'),(900,395,1536,445,.012,'c'),(900,440,1536,520,.013,'c'),(905,432,1225,520,.024,'s')],
  parts=dict(pump=([(905,440,1225,524)],(0,0,0)))),
'uzi':dict(len=.285,grip=(615,650),cap=.021,reg=[(480,340,740,600,.018,'s'),(534,591,702,1000,.0135,'f'),(700,300,960,560,.005,'f'),(1220,120,1450,260,.016,'c')],
  parts=dict(mag=([(520,592,720,1010)],None),latch='gen')),
'minigun':dict(len=.80,grip=(85,330),cap=.045,reg=[(0,60,190,520,.017,'s'),(400,40,800,250,.013,'r'),(200,220,660,560,.068,'c'),(660,240,800,500,.055,'c'),(318,520,790,915,.085,'c')],
  cut=[(790,220,1536,520)],parts=dict(mag=([(318,520,800,915)],None))),
'barrett':dict(len=1.02,grip=(330,440),cap=.024,reg=[(0,240,260,440,.013,'f'),(250,360,420,560,.018,'s'),(420,360,600,450,.006,'f'),(290,90,960,212,.03,'c'),(880,280,1510,320,.013,'c'),(1490,250,1700,350,.026,'f'),(980,300,1400,430,.02,'f')],
  parts=dict(latch='gen')),
'scar':dict(len=.80,grip=(520,500),cap=.023,reg=[(0,250,420,530,.02,'s'),(440,400,610,610,.017,'s'),(600,400,760,500,.006,'f'),(1180,150,1536,400,.013,'r'),(540,100,630,190,.005,'f'),(1060,100,1150,190,.005,'f'),(770,400,900,660,.014,'f')],
  parts=dict(mag=([(766,402,904,660)],None),latch='gen')),
'm249':dict(len=.86,grip=(455,470),cap=.025,reg=[(0,200,400,500,.021,'s'),(370,350,540,560,.018,'s'),(980,230,1536,300,.016,'c'),(1140,290,1420,400,.022,'f'),(1370,170,1450,260,.005,'f'),(815,130,1040,238,.012,'r'),(556,338,895,575,.05,'c')],
  parts=dict(mag=([(556,350,895,575)],None),cover=([(470,190,812,238)],(0,.08,.01)),latch='gen')),
'launcher':dict(len=.70,grip=(560,480),cap=.024,reg=[(0,210,500,490,.022,'s'),(440,360,650,660,.0185,'s'),(655,200,1430,402,.05,'c'),(640,386,980,445,.024,'s'),(1280,110,1390,212,.005,'f'),(750,130,870,215,.012,'f'),(640,440,800,490,.005,'f')],
  parts=dict(hinge=([(655,100,1430,402)],(0,-.016,.083)))),
'sawn':dict(len=.47,grip=(310,560),cap=.021,reg=[(180,380,460,790,.019,'s'),(470,470,620,560,.006,'f'),(470,330,600,385,.016,'f'),(800,445,1140,545,.026,'s')],
  cut=[(790,300,1440,447)],parts=dict(hinge=([(792,300,1440,560)],(0,-.016,.083)))),
'crossbow':dict(len=.72,grip=(510,480),cap=.019,reg=[(0,230,400,430,.013,'s'),(430,340,610,560,.017,'s'),(600,340,780,430,.006,'f'),(515,195,1540,240,.0045,'r'),(615,95,820,188,.022,'c'),(666,180,755,240,.012,'f'),(1235,215,1405,315,.026,'f')],
  parts=dict(pump=([(900,287,1202,324)],(0,0,0)))),
'flamer':dict(len=.80,grip=(480,480),cap=.024,reg=[(0,200,390,500,.021,'s'),(400,360,560,560,.018,'s'),(560,340,720,430,.006,'f'),(880,220,1480,302,.024,'c'),(740,312,1270,526,.048,'c'),(655,130,745,220,.011,'f'),(990,312,1430,332,.005,'r')],
  parts=dict(mag=([(700,365,1270,526)],None),latch='gen')),
}
def build(name,c):
    im=cv2.imread(P(c.get('src',name)),cv2.IMREAD_UNCHANGED);H0,W0=im.shape[:2]
    a=im[...,3];ys,xs=np.where(a>110);bx0,bx1,by0,by1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    s=c['len']/(bx1-bx0);gx,gy=c['grip']
    Z=lambda x:(x-gx)*s-.045;Y=lambda y:-(y-gy)*s-.055
    mask=(a>110).astype('uint8');mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((5,5),'uint8'))
    n,lab,st,_=cv2.connectedComponentsWithStats(mask);
    for k in range(1,n):
        if st[k,4]<700:mask[lab==k]=0
    # ritaglio e texture
    pad=6;x0,y0,x1,y1=max(0,bx0-pad),max(0,by0-pad),min(W0,bx1+pad),min(H0,by1+pad)
    TW=1024;TH=int(np.ceil((y1-y0)*TW/(x1-x0)/4)*4)
    rgb=im[y0:y1,x0:x1,:3].copy();al=a[y0:y1,x0:x1]
    # i colori escono dal bordo, così la striscia laterale non prende il nero dello sfondo
    idx=nd.distance_transform_edt(al<200,return_distances=False,return_indices=True);rgb=rgb[idx[0],idx[1]]
    alb=cv2.resize(rgb,(TW,TH),interpolation=cv2.INTER_AREA)
    lum=cv2.cvtColor(alb,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
    hsv=cv2.cvtColor(alb,cv2.COLOR_BGR2HSV);sat=hsv[...,1]/255.
    metal=np.clip(1-(sat-.18)*5,0,1)*np.clip((lum-.05)*4,.35,1);rough=np.clip(.62-.42*cv2.GaussianBlur(lum,(0,0),1.2)+.18*(1-metal),.24,.86)
    hi=cv2.GaussianBlur(lum,(0,0),.8)-cv2.GaussianBlur(lum,(0,0),7)
    gxn=cv2.Sobel(hi,cv2.CV_32F,1,0,ksize=3);gyn=cv2.Sobel(hi,cv2.CV_32F,0,1,ksize=3)
    nx,ny=-gxn*1.5,gyn*1.5;l=np.sqrt(nx*nx+ny*ny+1)
    nor=np.dstack([(1/l)*.5+.5,ny/l*.5+.5,nx/l*.5+.5])*255
    orm=np.dstack([metal*.82,rough,np.ones_like(rough)])*255
    d=OUT+'weapon-media/';os.makedirs(d,exist_ok=True)
    lift=np.clip(alb.astype(np.float32)*1.18+5,0,255)
    cv2.imwrite(d+name+'-albedo.webp',lift.astype('uint8'),[cv2.IMWRITE_WEBP_QUALITY,84])
    half=(TW//2,TH//2)
    cv2.imwrite(d+name+'-normal.webp',cv2.resize(nor,half,interpolation=cv2.INTER_AREA).astype('uint8'),[cv2.IMWRITE_WEBP_QUALITY,82])
    cv2.imwrite(d+name+'-orm.webp',cv2.resize(orm,half,interpolation=cv2.INTER_AREA).astype('uint8'),[cv2.IMWRITE_WEBP_QUALITY,70])
    U=lambda x,y:((x-x0)/(x1-x0),1-(y-y0)/(y1-y0))
    kind=np.full(mask.shape,'f');cap=np.full(mask.shape,c['cap'],np.float32)
    for r in c['reg']:
        kind[r[1]:r[3],r[0]:r[2]]=r[5];cap[r[1]:r[3],r[0]:r[2]]=r[4]
    for r in c.get('cut',[]):mask[r[1]:r[3],r[0]:r[2]]=0
    used=np.zeros_like(mask);jobs=[]
    for pn,pv in c['parts'].items():
        if pv=='gen':continue
        m=np.zeros_like(mask)
        for q in pv[0]:
            if isinstance(q,tuple):m[q[1]:q[3],q[0]:q[2]]=1
            else:cv2.fillPoly(m,[np.array(q,np.int32)],1)
        m&=mask;used|=m;jobs.append((pn,m,pv[1]))
    jobs.insert(0,('',mask&(1-used),(0,0,0)))
    parts=[]
    for pn,m,piv in jobs:
        if m.sum()<60:parts.append([pn,piv or (0,0,0),np.zeros((0,3)),np.zeros((0,2)),np.zeros((0,3),int)]);continue
        dist=cv2.distanceTransform(m,cv2.DIST_L2,5);rad=nd.grey_dilation(dist,size=(41,41))
        # altezza per colonna dei cilindri orizzontali: raggio dalla corda verticale della regione
        def height(px,py):
            i=np.clip(py.astype(int),0,m.shape[0]-1);j=np.clip(px.astype(int),0,m.shape[1]-1)
            q=dist[i,j];R=np.maximum(rad[i,j],1);k=kind[i,j];cp=cap[i,j]
            circ=np.sqrt(np.clip(R*R-np.clip(R-q,0,None)**2,0,None))*s
            f=cp*(.62+.38*np.sqrt(np.clip(1-(1-np.clip(q/6,0,1))**2,0,1)))
            sf=cp*(.30+.70*np.sqrt(np.clip(1-(1-np.clip(q/np.minimum(26,R),0,1))**2,0,1)))
            # c: cilindro coassiale con la regione
            cy=np.zeros(len(px))
            for r in c['reg']:
                if r[5]=='c':
                    ins=(px>=r[0])&(px<r[2])&(py>=r[1])&(py<r[3]);
                    if ins.any():
                        for t in np.where(ins)[0]:
                            col=m[r[1]:r[3],min(j[t],m.shape[1]-1)];w=np.where(col)[0]
                            if len(w)==0:continue
                            a0,a1=w.min()+r[1],w.max()+1+r[1];mid,h=(a0+a1)/2,(a1-a0)/2;v=(py[t]-mid)/max(h,1);cy[t]=max(.12,np.sqrt(max(0,1-v*v)))*min(r[4],h*s*1.02)
            return np.where(k=='r',np.minimum(np.maximum(circ,.0012),cp),np.where(k=='f',f,np.where(k=='c',np.maximum(cy,.0015),sf)))
        pts=[]
        cs,_=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
        for ct in cs:
            if len(ct)<14:continue
            ap=cv2.approxPolyDP(ct,1.7,True)[:,0,:].astype(float)
            for i in range(len(ap)):
                p,q=ap[i],ap[(i+1)%len(ap)];L=np.hypot(*(q-p));n=max(1,int(L//46))
                for t in range(n):pts.append(p+(q-p)*t/n)
        nb=len(pts)
        for lev,step in ((6,26),(16,34)):
            r=(dist>lev).astype('uint8');cc,_=cv2.findContours(r,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
            for ct in cc:
                if len(ct)<24:continue
                for p in ct[::step,0,:]:pts.append(p.astype(float))
        g=np.mgrid[y0:y1:38,x0:x1:38].reshape(2,-1).T
        for y,x in g:
            if dist[min(y,m.shape[0]-1),min(x,m.shape[1]-1)]>24:pts.append(np.array([x,y],float))
        for r in c['reg']:
            if r[5]=='c':
                for x in np.arange(r[0]+4,r[2],52):
                    col=np.where(m[r[1]:r[3],min(int(x),m.shape[1]-1)])[0]
                    if len(col):
                        a0,a1=col.min()+r[1],col.max()+r[1]
                        for f in (.06,.2,.38,.62,.8,.94):pts.append(np.array([x,a0+(a1-a0)*f]))
        pts=np.unique(np.round(np.array(pts),1),axis=0)
        tri=Delaunay(pts).simplices;q=pts[tri];ok=np.ones(len(tri),bool)
        for w in ((1/3,1/3,1/3),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6)):
            cxy=(q*np.array(w)[None,:,None]).sum(1);ok&=m[np.clip(cxy[:,1].round().astype(int),0,m.shape[0]-1),np.clip(cxy[:,0].round().astype(int),0,m.shape[1]-1)]>0
        e1,e2=q[:,1]-q[:,0],q[:,2]-q[:,0];ar=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0];ok&=np.abs(ar)>1
        tri=tri[ok];ar=ar[ok];tri[ar<0]=tri[ar<0][:,[0,2,1]]
        h=height(pts[:,0],pts[:,1]);N=len(pts)
        V=np.column_stack([h,Y(pts[:,1]),Z(pts[:,0])]);uv=np.column_stack(U(pts[:,0],pts[:,1]))
        # lato +x: y verso l'alto e z a destra danno normale +x con ordine invertito rispetto all'immagine
        right=tri;left=tri[:,[0,2,1]]+N
        ed={}
        for t in tri:
            for u,v in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):ed[(u,v)]=ed.get((u,v),0)+1
        rim=[(u,v) for (u,v) in ed if (v,u) not in ed]
        side=[]
        for u,v in rim:side+=[(u,u+N,v),(v,u+N,v+N)]
        T=np.vstack([right,left,np.array(side)]);VV=np.vstack([V,V*[-1,1,1]]);UV=np.vstack([uv,uv])
        # verso: la faccia destra deve guardare +x
        p=VV[T[0]];
        if np.cross(p[1]-p[0],p[2]-p[0])[0]<0:T=T[:,[0,2,1]]
        us=np.unique(T);mp=-np.ones(len(VV),int);mp[us]=range(len(us));VV,UV,T=VV[us],UV[us],mp[T]
        if piv is None:piv=(0,float((VV[:,1].min()+VV[:,1].max())/2) if name not in('ak','mp5','scar') else float(VV[:,1].max())-.0,float((VV[:,2].min()+VV[:,2].max())/2))
        parts.append([pn,piv,VV-np.array(piv),UV,T])
    # solidi veri
    def cyl(p0,p1,r,px,n=10,r2=None):
        p0,p1=np.array(p0,float),np.array(p1,float);ax=p1-p0;L=np.linalg.norm(ax);ax/=L
        u=np.cross(ax,[0,1,0] if abs(ax[1])<.9 else [1,0,0]);u/=np.linalg.norm(u);w=np.cross(ax,u);VV=[];UV=[];T=[]
        for k,(p,R) in enumerate(((p0,r),(p1,r2 or r))):
            for i in range(n+1):
                t=2*np.pi*i/n;VV.append(p+R*(np.cos(t)*u+np.sin(t)*w));f=abs(2*((i/n*2)%1)-1);UV.append(U(px[0]+(px[2]-px[0])*k,px[1]+(px[3]-px[1])*f))
        for i in range(n):a_,b_=i,i+1;T+=[(a_,b_,a_+n+1),(b_,b_+n+1,a_+n+1)]
        for k,p in ((0,p0),(1,p1)):
            c0=len(VV);VV.append(p);UV.append(U((px[0]+px[2])/2,(px[1]+px[3])/2))
            for i in range(n):q_=i+k*(n+1);T.append((c0,q_+1,q_) if k==0 else (c0,q_,q_+1))
        T=np.array(T);VV=np.array(VV)
        # normali verso fuori
        m_=(p0+p1)/2;q=VV[T];nn=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);out=(nn*(q.mean(1)-m_)).sum(1)<0;T[out]=T[out][:,[0,2,1]]
        return VV,np.array(UV),T
    def join(l):
        V_,U_,T_=[],[],[];o=0
        for v,u,t in l:V_.append(v);U_.append(u);T_.append(t+o);o+=len(v)
        return np.vstack(V_),np.vstack(U_),np.vstack(T_)
    steel={'ak':(1180,400,1330,440),'mp5':(640,350,900,372),'uzi':(860,190,1000,215),'minigun':(1010,300,1190,330),'barrett':(400,262,900,300),'scar':(1240,290,1400,310),'m249':(480,250,900,290),'flamer':(420,240,800,290)}.get(name,(gx,gy-100,gx+50,gy-60))
    if c['parts'].get('latch')=='gen':
        g=[cyl((-.012,0,0),(.026,0,0),.0052,steel,8),cyl((.024,0,0),(.033,0,0),.0075,steel,10)]
        parts.append(['latch',(.037,.041,.018),*join(g)])
    if name=='minigun':
        cy=Y(352);r=.036;g=[];zs,ze=Z(780),Z(1500)
        for k in range(6):
            t=k*np.pi/3;ox,oy=r*np.cos(t),r*np.sin(t);g.append(cyl((ox,oy,zs),(ox,oy,ze),.0098,(800,300,1460,328),9))
        for px0,px1 in ((985,1010),(1240,1275)):g.append(cyl((0,0,Z(px0)),(0,0,Z(px1)),.052,(px0,250,px1,470),18))
        g.append(cyl((0,0,Z(1360)),(0,0,Z(1512)),.0535,(1360,285,1520,480),20));g.append(cyl((0,0,zs),(0,0,Z(850)),.05,(740,250,790,470),18));g.append(cyl((0,0,zs),(0,0,ze-.05),.012,(800,340,1300,360),8))
        parts.append(['spin',(0,cy,0),*join(g)])
    if name=='sawn':
        g=[cyl((q*.0148,Y(418),Z(785)),(q*.0148,Y(418),Z(1424)),.0142,(800,396,1424,440),14) for q in(-1,1)]
        g+=[cyl((q*.0148,Y(418),Z(1423)),(q*.0148,Y(418),Z(1426)),.0108,(1535,1020,1536,1021),12) for q in(-1,1)]
        v,u,t=join(g);pv=np.array((0,-.016,.083));h=[p for p in parts if p[0]=='hinge'][0]
        v2,u2,t2=join([(h[2],h[3],h[4]),(v-pv,u,t)]);h[2:]=[v2,u2,t2]
    if name=='crossbow':
        yb=Y(262);zb=Z(1320);g=[]
        for q in(-1,1):
            pts_=[(0,yb,zb),(q*.075,yb,zb+.018),(q*.15,yb,zb+.002),(q*.205,yb,zb-.052)]
            for i in range(3):
                for dy in(.007,-.007):g.append(cyl(np.add(pts_[i],(0,dy,0)),np.add(pts_[i+1],(0,dy*.7,0)),.0068-.0012*i,(468,390,555,470),7,.0056-.0012*i))
            tip=(q*.205,yb,zb-.052);g.append(cyl(tip,(0,Y(232),Z(560)),.0016,(468,400,555,440),5));g.append(cyl((q*.203,yb-.013,zb-.052),(q*.203,yb+.013,zb-.052),.010,(468,390,555,470),10))
        b=parts[0];v,u,t=join([(b[2],b[3],b[4]),*g]);b[2:]=[v,u,t]
    # bocca della canna: estremo destro alla quota della canna
    col=np.where(a[:,bx1-6]>110)[0];
    if len(col)==0:col=np.where(a[:,bx1-20]>110)[0]
    muzzle=(0,float(Y((col.min()+col.max())/2)),float(Z(bx1)))
    out=dict(muzzle=muzzle,tex=[TW,TH],parts=[])
    tot=0
    for pn,pv,v,u,t in parts:
        tot+=len(t);q=np.round(np.clip(v,-1,1)*32767).astype('<i2');w=np.round(np.clip(u,0,1)*65535).astype('<u2');t=t.astype('<u2')
        out['parts'].append([pn,[round(float(x),4) for x in pv],base64.b64encode(q.tobytes()).decode(),base64.b64encode(w.tobytes()).decode(),base64.b64encode(t.tobytes()).decode()])
    print(name,'tri',tot,'muzzle',np.round(muzzle,3),'z',round(Z(bx0),3),[ (p[0],[round(float(x),3) for x in p[1]]) for p in parts[1:]])
    return out
D={k:build(k,c) for k,c in W.items() if len(sys.argv)<2 or k in sys.argv[1:]}
if len(sys.argv)<2:
    head="/* Ultimo Turno · forme delle armi. Generato da tools/weapon_kit/mesh.py dalle tavole laterali: non modificare a mano.\n   Per ogni pezzo: nome, perno, posizioni int16 (1 = un metro), coordinate texture uint16, triangoli uint16. */\n"
    open(OUT+'weapon-data.js','w').write(head+"window.UTWeaponData="+json.dumps(D,separators=(',',':'))+";\n")
