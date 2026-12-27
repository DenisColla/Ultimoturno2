# h0.py nome : richiude gli orli dei pantaloni e le scarpe, dove il volume generato è sfilacciato
import sys,numpy as np,trimesh
from scipy import ndimage as nd
from skimage import measure
n=sys.argv[1];q=dict(edo=(-.60,5),salo=(-.68,4),aaron=(-.66,4)).get(n,(-.8,2));B=1.005
G=np.load(f'/tmp/hero/m/{n}_G.npy').astype(np.float32);N=G.shape[0]-1;top=int((q[0]+B)/(2*B/N))
s=G[:,:top+12]<0;r=q[1];pad=((r+1,r+1),(0,0),(r+1,r+1))
ball=np.linalg.norm(np.mgrid[-r:r+1,-r:r+1,-r:r+1],axis=0)<=r+.3
# le due gambe si chiudono una per volta, altrimenti si saldano fra loro
mid=N//2;c=np.zeros_like(s)
for a,b in ((slice(0,mid),0),(slice(mid,None),1)):
    k=np.zeros_like(s);k[a]=s[a];c|=nd.binary_closing(np.pad(k,pad),ball)[r+1:-r-1,:,r+1:-r-1]
for y in range(c.shape[1]):c[:,y]=nd.binary_fill_holes(c[:,y])
f=(.5-nd.gaussian_filter(c.astype(np.float32),1.15))*12;g=np.clip(G[:,:top+12],-6,6)
w=np.clip((top+12-np.arange(top+12))/12,0,1)[None,:,None];G=np.clip(G,-6,6);G[:,:top+12]=g*(1-w)+(f*.85+nd.gaussian_filter(np.minimum(g,f),.7)*.15)*w
V,F,_,_=measure.marching_cubes(G,0);trimesh.Trimesh(V*(2*B/N)-B,F,process=False).export(f'/tmp/hero/m/{n}.ply');print(len(F),s.sum(),c.sum())
