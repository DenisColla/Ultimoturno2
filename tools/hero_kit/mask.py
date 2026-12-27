# mask.py nome... : ritaglio con alpha pulito (img -> *_rgba.png)
import cv2,numpy as np,sys
from scipy import ndimage as nd
for f in sys.argv[1:]:
    im=cv2.imread(f+'.png',-1);H,W=im.shape[:2];yy,xx=np.mgrid[0:H,0:W]
    a=im[...,3] if im.shape[2]==4 else np.full((H,W),255,np.uint8);b=im[...,:3]
    ok=a>250
    if ok.mean()<.45: # sfondo gia trasparente
        g=np.where(a>200,cv2.GC_PR_FGD,cv2.GC_BGD).astype(np.uint8);g[a>250]=cv2.GC_PR_FGD
    else: g=np.full((H,W),cv2.GC_PR_FGD,np.uint8)
    lab=cv2.cvtColor(b.astype(np.float32)/255,cv2.COLOR_BGR2LAB)
    x=xx/W-.5;y=yy/H-.5;A=np.stack([x**i*y**j for i in range(4) for j in range(7-i)],-1).reshape(H*W,-1)
    v=(a>128);w=v.copy();w&=(xx<W*.09)|(xx>W*.91)|(yy>H*.965)
    if w.sum()>4000:
        for it in range(5):
            i=np.flatnonzero(w)[::5];c=np.linalg.lstsq(A[i],lab.reshape(-1,3)[i],rcond=None)[0]
            d=lab-(A@c).reshape(H,W,3);D=np.sqrt((d[...,0]*.7)**2+(2*d[...,1])**2+(2*d[...,2])**2);w=v&(D<(6 if it<4 else 5))
        g[(D<12)&v]=cv2.GC_PR_BGD;g[(D<4)&v]=cv2.GC_BGD;g[(D>25)&v]=cv2.GC_FGD
        sh=(np.abs(d[...,1])<2)&(np.abs(d[...,2])<3)&(d[...,0]>-25)&(yy>H*.88)&v;g[sh]=cv2.GC_PR_BGD
        g[~v]=cv2.GC_BGD
        cv2.grabCut(b,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
        m=(g==1)|(g==3)
    else: m=a>200
    m=nd.binary_opening(m,iterations=2);l,n=nd.label(m);s=nd.sum(m,l,range(1,n+1));m=l==(1+np.argmax(s))
    h,n=nd.label(~m);z=nd.sum(~m,h,range(1,n+1))
    for i in range(n):
        if z[i]<200:m|=h==i+1
    r=np.where(m);print(f,round(ok.mean(),2),r[1].min(),r[1].max(),r[0].min(),r[0].max())
    cv2.imwrite(f+'_rgba.png',np.dstack([b,(m*255).astype(np.uint8)]))
