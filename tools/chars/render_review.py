"""Review renders of an exported character GLB (Cycles CPU), per docs/CHARACTER_REVIEW.md.

blender -b --factory-startup -P render_review.py -- <model.glb> <name> [views.json] [action] [frame] [samples]

views.json (written by the build script, Blender Z-up world coordinates of the default pose):
  {"face": {"target": [x,y,z], "dir": [dx,dy,dz], "dist": 0.55}, "hands": [{"target":..., "dir":..., "dist":...}],
   "turntable_yaw0": 0}
Outputs docs/img/review/<name>_{front,side,back}_{neutral,game}.png, <name>_face_{neutral,game}.png,
<name>_hands_{neutral,game}.png and a contact sheet <name>_sheet.png.
"""
import bpy, sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzrender as R
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
glb, name = a[0], a[1]
views = json.load(open(a[2])) if len(a) > 2 and a[2] not in ('', '-') else {}
action = a[3] if len(a) > 3 and a[3] not in ('', '-') else None
frame = int(a[4]) if len(a) > 4 else 1
samples = int(a[5]) if len(a) > 5 else 32
HERE = os.path.dirname(os.path.abspath(__file__))
OUTD = os.path.join(HERE, '..', '..', 'docs', 'img', 'review'); os.makedirs(OUTD, exist_ok=True)
only = os.environ.get('VZ_ONLY', '')

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
rig = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
if rig and action:
    act = next((x for x in bpy.data.actions if x.name == action or x.name.startswith(action + '_') or x.name.startswith(action)), None)
    if act:
        rig.animation_data_create(); rig.animation_data.action = act
        bpy.context.scene.frame_set(frame)
        print('[review] action', act.name, 'frame', frame)
    else:
        print('[review] action not found', action, [x.name for x in bpy.data.actions])
elif rig and rig.animation_data:
    rig.animation_data.action = None
    bpy.context.view_layer.update()
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.visible_get()]
for o in bpy.data.objects:
    if o.type == 'EMPTY':
        o.hide_render = True
lo, hi = R.bbox(meshes)
c = (lo + hi) / 2; size = hi - lo
print('[review] bbox', lo, hi, [o.name for o in meshes])
H = max(size.z, size.x, size.y)
R.setup_scene((1024, 1024), samples)
# floor (neutral) - a light grey plane so feet contact is visible
bpy.ops.mesh.primitive_plane_add(size=40, location=(c.x, c.y, lo.z - 0.0005))
floor = bpy.context.active_object; floor.name = '_rvfloor'
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.32, 0.32, 0.33, 1)
fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
floor.data.materials.append(fm)
outs = []


def shot(tag, cam_loc, target, lens, radius, game_lights=True):
    for lt in ('neutral', 'game'):
        if only and only not in tag:
            continue
        R.clear_lights()
        cam = R.camera(cam_loc, target, lens=lens)
        fb = fm.node_tree.nodes['Principled BSDF'].inputs['Base Color']
        if lt == 'neutral':
            R.neutral_rig(target, radius); fb.default_value = (0.32, 0.32, 0.33, 1)
        else:
            R.game_rig(cam, target, radius); fb.default_value = (0.035, 0.03, 0.025, 1)   # dark wet ground
        p = os.path.join(OUTD, '%s_%s_%s.png' % (name, tag, lt))
        R.render(p); outs.append(p)
        print('[review]', p)


yaw0 = math.radians(views.get('turntable_yaw0', 0))
dist = H * 1.3 + 0.4
for tag, yaw in (('front', 0), ('side', 90), ('back', 180)):
    y = yaw0 + math.radians(yaw)
    d = Vector((math.sin(y), -math.cos(y), 0.08))
    shot(tag, c + d * dist, c, 40, H * 0.8)
if 'face' in views:
    f = views['face']; t = Vector(f['target']); d = Vector(f['dir']).normalized()
    shot('face', t + d * f.get('dist', 0.6), t, 70, 0.6)
for i, h in enumerate(views.get('hands', [])):
    t = Vector(h['target']); d = Vector(h['dir']).normalized()
    shot('hands' if i == 0 else 'hands%d' % i, t + d * h.get('dist', 0.6), t, 60, 0.6)

# contact sheet
try:
    import numpy as np
    imgs = []
    for p in outs:
        im = bpy.data.images.load(p); im.scale(256, 256)
        px = np.array(im.pixels[:]).reshape(256, 256, 4)[::-1]
        imgs.append(px)
    cols = 6; rows = (len(imgs) + cols - 1) // cols
    sheet = np.zeros((rows * 256, cols * 256, 4)); sheet[..., 3] = 1
    for k, px in enumerate(imgs):
        r_, c_ = divmod(k, cols)
        sheet[r_ * 256:(r_ + 1) * 256, c_ * 256:(c_ + 1) * 256] = px
    sh = bpy.data.images.new('sheet', cols * 256, rows * 256)
    sh.pixels = sheet[::-1].ravel()
    sh.filepath_raw = os.path.join(OUTD, '%s_sheet.png' % name); sh.file_format = 'PNG'; sh.save()
except Exception as e:
    print('[review] sheet failed', e)
print('[review] done')
