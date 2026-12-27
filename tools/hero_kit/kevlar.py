# Giubbotto in Kevlar: nylon intrecciato, piastra, fettucce MOLLE, tasche, strappo. Metà sinistra davanti, destra dietro.
# Uso: python3 kevlar.py
import numpy as np,cv2,os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','build_apk','assets','actor-media','')
rng=np.random.default_rng(7);W,H=1024,1024;h=np.zeros((H,2*W),np.float32);tone=np.full((H,2*W),.105,np.float32)
Y,X=np.mgrid[0:H,0:2*W].astype(np.float32)
weave=.5*np.sin(X*np.pi/3.2)*np.sign(np.sin(Y*np.pi/6.4))+.5*np.sin(Y*np.pi/3.2)*np.sign(np.sin(X*np.pi/6.4))
def blur(a,s):return cv2.GaussianBlur(a,(0,0),s)
def noise(s,seed):
    return cv2.resize(np.random.default_rng(seed).standard_normal((H//s+2,2*W//s+2)).astype(np.float32),(2*W,H),interpolation=cv2.INTER_CUBIC)
def panel(x0,y0,x1,y1,r,z,t,soft=7):
    m=np.zeros((H,2*W),np.uint8);cv2.rectangle(m,(x0+r,y0),(x1-r,y1),255,-1);cv2.rectangle(m,(x0,y0+r),(x1,y1-r),255,-1)
    for cx,cy in ((x0+r,y0+r),(x1-r,y0+r),(x0+r,y1-r),(x1-r,y1-r)):cv2.circle(m,(cx,cy),r,255,-1)
    m=m.astype(np.float32)/255;b=blur(m,soft)*m;h[:]=np.where(m>.5,h+z*b,h);tone[:]=np.where(m>.5,t,tone);
    # cucitura a punti lungo il bordo
    c,_=cv2.findContours(((cv2.erode(m,np.ones((19,19))))>.5).astype(np.uint8),0,2)
    for k in c:
        p=k[:,0,:];d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
        for s in np.arange(0,d[-1],13):
            i=np.searchsorted(d,s);j=min(len(p)-1,np.searchsorted(d,s+8));cv2.line(h,tuple(map(int,p[i])),tuple(map(int,p[j])),float(h[p[i][1],p[i][0]]-3.2),2);cv2.line(tone,tuple(map(int,p[i])),tuple(map(int,p[j])),float(t*1.75),2)
def strap(y,x0,x1,hh=30,step=74):
    m=np.zeros((H,2*W),np.float32);m[y:y+hh,x0:x1]=1;b=blur(m,2.2)*m;h[:]+=5*b;tone[y:y+hh,x0:x1]=.135
    h[y:y+hh,x0:x1]+=np.sin(np.arange(hh)*np.pi/2.5)[:,None]*.7
    for x in range(x0+8,x1,step):
        cv2.rectangle(h,(x,y+3),(x+6,y+hh-4),float(h[y+hh//2,min(x+20,x1-1)]-4),-1);cv2.rectangle(tone,(x,y+3),(x+6,y+hh-4),.075,-1)
for side in (0,W):
    panel(side+12,8,side+W-12,H-8,60,10,.10,14)
    panel(side+150,70,side+W-150,H-330 if side==0 else H-200,46,16,.112,16)
    for i in range(4 if side==0 else 7):strap(250+i*86 if side==0 else 230+i*82,side+178,side+W-178)
    # spallacci e cinghie dei fianchi
    for x in (side+60,side+W-190):panel(x,0,x+130,210,18,9,.12)
    for y in (640,760):strap(y,side+14,side+140,46,200);strap(y,side+W-140,side+W-14,46,200)
# strappo vuoto e tasche davanti, maniglia dietro
panel(300,120,724,205,10,6,.085,4);h[125:200,305:719]+=rng.standard_normal((75,414))*2.2
for x in (165,400,635):
    panel(x,690,x+225,985,26,20,.118,12);panel(x-4,680,x+229,790,18,12,.125,8);cv2.circle(h,(x+112,768),13,float(h[768,x+112]+9),-1);cv2.circle(tone,(x+112,768),13,.05,-1)
panel(W+350,95,W+674,150,24,20,.13,8);panel(W+300,860,W+724,945,10,6,.085,4)
h+=weave*1.0;wear=noise(64,1)*.5+noise(18,2)*.3+noise(5,3)*.2
hi=np.clip(h-blur(h,9),-10,10);dust=np.clip(wear*.6+.25,0,1);
base=tone*(1+.16*weave/1.0)*(1+hi*.055)*(1+.20*wear)
rgb=np.dstack([base*1.03,base*1.0,base*.97])+np.clip(hi,0,6)[...,None]*.0045+dust[...,None]*np.array([.030,.040,.048],np.float32)*.55
rgb=np.clip(rgb,0,1)**(1/1.35)*.92
gy,gx=np.gradient(blur(h,.8));n=np.dstack([-gx*.42,-gy*.42,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
cv2.imwrite(A+'kevlar-albedo.webp',cv2.resize((np.clip(rgb,0,1)*255).astype(np.uint8),(1024,512),interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,86])
cv2.imwrite(A+'kevlar-normal.webp',cv2.resize(((n[...,::-1]*.5+.5)*255).astype(np.uint8),(1024,512),interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,86])
