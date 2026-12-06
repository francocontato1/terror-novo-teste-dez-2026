"""Quick identity lab: build a human from a spec module function and render face front + 3/4.
blender -b --factory-startup -P lab_face.py -- <module:function> <out_prefix> [skin_prefix]"""
import bpy, sys, os, importlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path += os.environ.get('VZ_LABPATH', '').split(':')
import vzlib as V, vzrender as R
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
mod, fn = a[0].split(':'); out = a[1]
t0 = time.time()
spec = getattr(importlib.import_module(mod), fn)()
P = V.build_human(spec)
skin = a[2] if len(a) > 2 else None
if skin:
    V.assign_material(P['body'], V.pbr_material('skin', base=skin + '_base.png', normal=skin + '_normal.png', rough=skin + '_rough.png', sss=0.1))
R.setup_scene((512, 512), 16)
rig = P['rig']; hp = rig.matrix_world @ rig.pose.bones['head'].head + Vector((0, 0, 0.07))
cam = R.camera(hp + Vector((0.0, -0.9, 0.0)), hp, lens=85)
R.neutral_rig(hp, 0.8)
R.render(out + '_f.png')
cam.location = hp + Vector((-0.6, -0.6, 0.05)); R._look(cam, hp)
R.render(out + '_q.png')
print('[lab] done %.1fs' % (time.time() - t0))
