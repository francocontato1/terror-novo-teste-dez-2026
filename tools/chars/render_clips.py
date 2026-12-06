"""Contact sheet of animation clips (deformation check at elbows/knees/shoulders, floating feet, clipping).

blender -b --factory-startup -P render_clips.py -- <model.glb> <name> clip1,clip2,... [frames_per_clip=4] [yaw_deg=35]
-> docs/img/review/<name>_clips.png  (rows = clips, columns = evenly spaced frames; neutral light, ground plane)
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzrender as R
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
glb, name, clips = a[0], a[1], a[2].split(',')
nf = int(a[3]) if len(a) > 3 else 4
yaw = math.radians(float(a[4]) if len(a) > 4 else 35)
HERE = os.path.dirname(os.path.abspath(__file__))
OUTD = os.path.join(HERE, '..', '..', 'docs', 'img', 'review')
TMP = os.path.join(HERE, '.build', 'clips_' + name); os.makedirs(TMP, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
R.setup_scene((360, 360), 12)
for o in bpy.context.scene.objects:
    if o.type == 'MESH' and o not in meshes:
        o.hide_render = True
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
fl = bpy.context.active_object; fl.name = '_rvfloor'
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.3, 0.3, 0.31, 1)
fl.data.materials.append(fm)
tiles = []
for clip in clips:
    act = next((x for x in bpy.data.actions if x.name == clip or x.name.startswith(clip + '_')), None)
    if not act:
        print('[clips] missing', clip, [x.name for x in bpy.data.actions]); continue
    rig.animation_data_create(); rig.animation_data.action = act
    f0, f1 = act.frame_range
    row = []
    for i in range(nf):
        f = int(round(f0 + (f1 - f0) * i / nf))
        bpy.context.scene.frame_set(f)
        lo, hi = R.bbox(meshes)
        c = (lo + hi) / 2; H = max(hi.z - lo.z, hi.x - lo.x, hi.y - lo.y, 0.8)
        R.clear_lights()
        d = Vector((math.sin(yaw), -math.cos(yaw), 0.18)).normalized()
        R.camera(c + d * (H * 1.25 + 0.4), c, lens=40)
        R.neutral_rig(c, H * 0.8)
        p = os.path.join(TMP, '%s_%02d.png' % (clip, i)); R.render(p); row.append(p)
    tiles.append((clip, row))

import numpy as np
S = 360
sheet = np.ones((len(tiles) * S, nf * S, 4)); 
for r, (clip, row) in enumerate(tiles):
    for c, p in enumerate(row):
        im = bpy.data.images.load(p)
        px = np.array(im.pixels[:]).reshape(S, S, 4)[::-1]
        sheet[r * S:(r + 1) * S, c * S:(c + 1) * S] = px
img = bpy.data.images.new('sheet', nf * S, len(tiles) * S)
img.pixels = sheet[::-1].ravel()
img.filepath_raw = os.path.join(OUTD, '%s_clips.png' % name); img.file_format = 'PNG'; img.save()
print('[clips] rows', [t[0] for t in tiles], '->', img.filepath_raw)
