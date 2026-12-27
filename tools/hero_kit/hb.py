# hb.py nome (bpy): pesi automatici a diffusione di calore su uno scheletro in posa A
import bpy,sys,numpy as np
n=sys.argv[1];O=f'/tmp/hero/w/{n}_';z=np.load(O+'bones.npz');V,F,B=z['V'],z['F'],z['B'];names=[str(x) for x in z['names']]
bpy.ops.wm.read_factory_settings(use_empty=True)
me=bpy.data.meshes.new('m');me.from_pydata(V.tolist(),[],F.tolist());me.update();ob=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(ob)
ar=bpy.data.armatures.new('a');ao=bpy.data.objects.new('a',ar);bpy.context.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
for k,(h,t) in zip(names,B):
    b=ar.edit_bones.new(k);b.head=h;b.tail=t
bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);ao.select_set(True);bpy.context.view_layer.objects.active=ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W=np.zeros((len(V),len(names)),np.float32);gi={g.index:names.index(g.name) for g in ob.vertex_groups}
for v in me.vertices:
    for g in v.groups:W[v.index,gi[g.group]]=g.weight
np.save(O+'heat.npy',W);print('pesi',W.sum(1).min(),(W.sum(1)<.01).mean(),W.sum(0).round())
