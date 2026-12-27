"""Render each equipment silhouette and its effects; synthesize the shipped sounds offline."""
from argparse import ArgumentParser
from pathlib import Path
import json
from game_harness import add_modules, visit

parser = ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
parser.add_argument('--images', type=Path)
args = parser.parse_args()
with visit(args.source, 'tablet', args.browser, render=False) as (_, page, errors, remote):
    add_modules(page)
    table = page.evaluate("""() => {
      const T=THREE;
      const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      render.setSize(960,520);document.body.style='margin:0';document.body.appendChild(render.domElement);
      const scenes=[],views=[],systems=[],results=[];
      const ids=['pistol','ak','launcher','shotgun'];
      ids.forEach((id,i)=>{
        const scene=new T.Scene(), gun=ArcFX.createWeapon(id);
        const ws=new T.Box3().setFromObject(gun);
        const sockets=gun.userData;
        if(Math.abs(ws.max.z-sockets.muzzle.z)>.002||ws.distanceToPoint(sockets.gripR)>.03)throw Error('Bad socket on '+id);
        scene.background=new T.Color(0x263839);scene.add(gun);
        scene.add(new T.HemisphereLight(0xfff1d8,0x748f94,2.1));
        const l=new T.DirectionalLight(0xffe6c6,2.6);l.position.set(1,2,-1);scene.add(l);
        const back=new T.DirectionalLight(0xe4fdff,2);back.position.set(-1,1,1);scene.add(back);
        const span=id==='pistol'?.54:.92;
        const cam=new T.OrthographicCamera(-span*.5,span*.5,span*.27,-span*.27,.01,8);
        cam.position.set(-1.5,.57,.45);cam.lookAt(0,0,.065);cam.updateMatrixWorld();
        const fx=ArcFX.createWorldFX(scene);
        systems.push(fx);scenes.push(scene);views.push(cam);
        results.push({id,triangles:(()=>{let sum=0;gun.traverse(m=>{if(m.isMesh&&m.visible)sum+=(m.geometry.index||m.geometry.attributes.position).count/3});return sum})()});
      });
      const draw=(dt,show)=>{
        render.setScissorTest(true);
        ids.forEach((id,i)=>{
          const x=(i%2)*480,y=i<2?260:0;
          render.setViewport(x,y,480,260);render.setScissor(x,y,480,260);
          const fx=systems[i],gun=scenes[i].children[0];
          if(show){
            const m=gun.userData.muzzle;
            fx.shot(id,m,new T.Vector3(0,0,1));
            fx.trace(m,m.clone().add(new T.Vector3(0,0,.55)),id);
            fx.impact(m.clone().add(new T.Vector3(0,0,.6)),new T.Vector3(0,0,1),'wall');
          }
          fx.update(dt);render.render(scenes[i],views[i]);
        });
      };
      draw(0,false);
      window.compareShots=()=>{
        const gl=render.getContext(),buf=new Uint8Array(960*520*4);
        const sample=()=>{gl.readPixels(0,0,960,520,gl.RGBA,gl.UNSIGNED_BYTE,buf);return Uint8Array.from(buf)};
        const before=sample();draw(1/60,true);const after=sample();
        results.forEach((row,i)=>{
          let changed=0, baseline=0;
          const x=(i%2)*480,y=i<2?260:0;
          for(let yy=y;yy<y+260;yy++)for(let xx=x;xx<x+480;xx++){
            const p=(yy*960+xx)*4;
            if(Math.abs(before[p]-38)+Math.abs(before[p+1]-56)+Math.abs(before[p+2]-57)>35)baseline++;
            if(Math.abs(before[p]-after[p])+Math.abs(before[p+1]-after[p+1])+Math.abs(before[p+2]-after[p+2])>70)changed++;
          }
          Object.assign(row,{visibleGunPixels:baseline,changedPixels:changed});
        });
        return results;
      };
      window.testBursts=()=>{
        const fx=systems[0],s=scenes[0];fx.explode(new T.Vector3(0,0,0));fx.update(.03);
        render.render(s,views[0]);
        for(let i=0;i<80;i++)fx.update(1/60);
        fx.dispose();
        return !s.getObjectByName('Effetti arcade');
      };
      return results
    }""")
    if args.images:
        args.images.mkdir(parents=True, exist_ok=True)
        page.locator('canvas').screenshot(path=str(args.images/'models.png'))
    table = page.evaluate('compareShots()')
    if args.images:
        page.locator('canvas').screenshot(path=str(args.images/'firing.png'))
    assert all(r['visibleGunPixels']>1500 and r['changedPixels']>200 and r['triangles']<=5200 for r in table),table
    assert page.evaluate('testBursts()')
    sounds=page.evaluate("""async() => {
      const names=['pistol','ak','launcher','shotgun','burst','hurt','pickup'],results=[];
      for(const name of names){
        const rate=24000,ctx=new OfflineAudioContext(2,rate,rate);
        ArcFX.playAudio(ctx,['burst','hurt','pickup'].includes(name)?name:'shot',{weapon:name});
        const data=(await ctx.startRendering()).getChannelData(0);
        const rms=(a,b)=>{let energy=0;for(let i=a;i<b;i++)energy+=data[i]*data[i];return Math.sqrt(energy/(b-a));};
        let peak=0;for(const value of data)peak=Math.max(peak,Math.abs(value));
        results.push({name,peak,body:rms(400,2000),tail:rms(3500,5100),end:rms(rate-1000,rate)});
      }
      return results;
    }""")
    assert all(.10<r['peak']<.99 and r['body']>.018 and r['end']<.001 for r in sounds),sounds
    warmed=page.evaluate("""async() => {
      const rate=24000,ctx=new OfflineAudioContext(2,rate,rate);
      const oldBuffer=ctx.createBuffer.bind(ctx),oldVoice=ctx.createBufferSource.bind(ctx);
      let buffers=0,voices=0;
      ctx.createBuffer=(...args)=>{buffers++;return oldBuffer(...args)};
      ctx.createBufferSource=(...args)=>{voices++;return oldVoice(...args)};
      ArcFX.warmHurtAudio(ctx);ArcFX.warmHurtAudio(ctx);
      const prime=[buffers,voices];
      ArcFX.playAudio(ctx,'hurt');ArcFX.playAudio(ctx,'hurt');
      return {prime,after:[buffers,voices]};
    }""")
    assert warmed=={'prime':[2,0],'after':[2,2]},warmed
    assert not errors and not remote,(errors,remote)
    print(json.dumps({'models_and_effects':table,'audio':sounds},indent=2))
