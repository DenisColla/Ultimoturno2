import sys,numpy as np,torch,time
sys.path.insert(0,'/tmp/w/TripoSG')
from triposg.models.autoencoders import TripoSGVAEModel
from scipy import ndimage as nd
from skimage import measure
import trimesh
v=TripoSGVAEModel.from_pretrained('/tmp/w/W/vae',torch_dtype=torch.float32).eval()
z=torch.load('/tmp/hero/m/'+sys.argv[2]+'.pt').float();B=1.005
kv=None
@torch.inference_mode()
def q(p):
    global kv
    zz=v.post_quant(z);o=[]
    for i in range(0,len(p),50000):
        l,kv=v.decoder(zz,v.embedder(torch.from_numpy(p[i:i+50000][None]).float()),kv);o.append(l[0,:,0].numpy())
    return np.concatenate(o)
def pts(idx,N): return (idx*(2*B/N)-B).astype(np.float32)
top=int(sys.argv[1]) if len(sys.argv)>1 else 512
N=64;t=time.time()
import os
f64='/tmp/hero/m/'+sys.argv[2]+'_64.npy'
G=np.load(f64) if os.path.exists(f64) else q(pts(np.argwhere(np.ones((N+1,)*3,bool)),N)).reshape((N+1,)*3);np.save('/tmp/hero/m/'+sys.argv[2]+'_64.npy',G);print('dense',time.time()-t,G.min(),G.max(),(G>0).mean(),flush=True)
while N<top:
    s=G>0;st=np.ones((3,3,3),bool)
    k=1
    band=nd.binary_dilation(s,st,iterations=k)&~nd.binary_erosion(s,st,iterations=1)

    N*=2;H=nd.zoom(G,(N+1)/(N//2+1),order=1,grid_mode=False)
    b=np.zeros((N+1,)*3,bool);i=np.argwhere(band)*2;b[i[:,0],i[:,1],i[:,2]]=1
    b=nd.binary_dilation(b,st) if N<512 else nd.binary_dilation(b,nd.generate_binary_structure(3,3))
    i=np.argwhere(b);print(N,len(i),flush=True);H[b]=q(pts(i,N));G=H;print(time.time()-t,flush=True)
    V,F,_,_=measure.marching_cubes(G.astype(np.float32),0);V=V*(2*B/N)-B
    m=trimesh.Trimesh(V,F,process=False);print(m.bounds,len(F),m.volume)
    m.export('/tmp/hero/m/'+sys.argv[2]+'.ply')
    np.save('/tmp/hero/m/'+sys.argv[2]+'_G.npy',G.astype(np.float16))
