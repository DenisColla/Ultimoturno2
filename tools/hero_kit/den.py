import sys,numpy as np,torch,time
sys.path.insert(0,'/tmp/w/TripoSG')
from PIL import Image
from triposg.pipelines.pipeline_triposg import TripoSGPipeline
import triposg.pipelines.pipeline_triposg as P
P.hierarchical_extract_geometry=lambda *a,**k:[(np.zeros((3,3),np.float32),np.array([[0,1,2]]))]
pipe=TripoSGPipeline.from_pretrained('/tmp/w/W',torch_dtype=torch.float32)
for n in sys.argv[1:]:
    im=Image.open(f'/tmp/hero/{n}_rgba.png').convert('RGBA');a=np.asarray(im)
    r=np.where(a[...,3]>40);y0,y1,x0,x1=r[0].min(),r[0].max()+1,r[1].min(),r[1].max()+1
    w,h=x1-x0,y1-y0;S=int(max(w,h)*1.2)
    bg=Image.new('RGB',(S,S),(255,255,255));c=im.crop((x0,y0,x1,y1));bg.paste(c.convert('RGB'),((S-w)//2,(S-h)//2),c.split()[3]);bg.save(f'/tmp/hero/m/{n}_cond.png')
    def cb(s,i,t,k,n=n):
        torch.save(k['latents'],f'/tmp/hero/m/{n}.pt');print('STEP',n,i+1,time.strftime('%X'),flush=True);return {}
    pipe(image=bg,num_inference_steps=26,guidance_scale=7.0,generator=torch.Generator().manual_seed(42),callback_on_step_end=cb)
print('DONE',flush=True)
