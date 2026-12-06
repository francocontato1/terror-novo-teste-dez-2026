"""Review renders of hands.glb (first-person arms), per docs/CHARACTER_REVIEW.md.

blender -b --factory-startup -P render_hands.py -- <hands.glb> [samples]
Outputs docs/img/review/hands_<variant>_{fp,right,left,front,side,back}_{neutral,game}.png + hands_sheet.png.
A stand-in flashlight (render only) is attached to 'flashlight_socket' to check the grip.
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzrender as R
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
glb = a[0]; samples = int(a[1]) if len(a) > 1 else 24
HERE = os.path.dirname(os.path.abspath(__file__))
OUTD = os.path.join(HERE, '..', '..', 'docs', 'img', 'review'); os.makedirs(OUTD, exist_ok=True)
only = os.environ.get('VZ_ONLY', '')

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs = {o.name: o for o in bpy.data.objects}
sock = objs['flashlight_socket']
bpy.context.view_layer.update()
# stand-in flashlight: 38 mm barrel, 24 cm, head 50 mm (black anodised aluminium), beam = socket -Z(glTF) = +Y (Blender local)
Ms = sock.matrix_world.copy()
ax = (Ms.to_3x3() @ Vector((0, 1, 0))).normalized()
p0 = Ms.translation
bpy.ops.mesh.primitive_cylinder_add(radius=0.019, depth=0.20, vertices=32, location=p0 + ax * 0.02)
bar = bpy.context.active_object
bar.rotation_euler = Vector((0, 0, 1)).rotation_difference(ax).to_euler()
bpy.ops.mesh.primitive_cylinder_add(radius=0.026, depth=0.06, vertices=32, location=p0 + ax * 0.14)
head = bpy.context.active_object
head.rotation_euler = bar.rotation_euler
m = bpy.data.materials.new('alu'); m.use_nodes = True
pr = m.node_tree.nodes['Principled BSDF']
pr.inputs['Base Color'].default_value = (0.025, 0.025, 0.027, 1); pr.inputs['Metallic'].default_value = 0.8; pr.inputs['Roughness'].default_value = 0.35
for o in (bar, head):
    o.data.materials.append(m); o.name = 'standin_lamp'

variants = {'arms_sweater': objs.get('arms_sweater'), 'arms_bare': objs.get('arms_bare')}
R.setup_scene((1280, 720), samples)
outs = []


VAR_MESHES = {'arms_sweater': ('hands_sweater', 'sleeves', 'wrist_sweater'), 'arms_bare': ('hands_bare', 'forearms_bare', 'wrist_bare')}


def show(var):
    # (Blender's importer re-parents skinned meshes to the armature, so select the variant by mesh name)
    for vn, names in VAR_MESHES.items():
        for n in names:
            if n in objs:
                objs[n].hide_render = vn != var


def mesh_of(var):
    return [objs[n] for n in VAR_MESHES[var] if n in objs]


def fp_cam():
    cam = R.camera(Vector((0, 0, 0)), Vector((0, 1, 0)), lens=17)
    cam.data.sensor_fit = 'HORIZONTAL'; cam.data.clip_start = 0.05
    return cam


def game_fp():
    R.world((0.02, 0.025, 0.04), 0.25)
    R.light('SUN', Vector((-1, 2, 2.2)), Vector((0, 0, 0)), 3.0, (0.55, 0.66, 1.0), size=math.radians(1.5), name='_rvmoon')
    # the held flashlight: its beam goes forward; the hands get its bounce from the wall/ground ahead
    R.light('SPOT', p0 + ax * 0.17, p0 + ax * 3, 400, (1.0, 0.8, 0.58), size=0.01, spot=math.radians(30), blend=0.5, name='_rvflash')
    R.light('POINT', Vector((0.05, 1.3, -0.25)), Vector((0, 0, 0)), 6, (1.0, 0.8, 0.6), size=0.6, name='_rvbounce')
    # back wall + floor to receive the beam
    for loc, rot in (((0, 2.2, 0), (math.pi / 2, 0, 0)), ((0, 1, -1.5), (0, 0, 0))):
        bpy.ops.mesh.primitive_plane_add(size=8, location=loc, rotation=rot)
        w = bpy.context.active_object; w.name = '_rvwall'
        wm = bpy.data.materials.new('wall'); wm.use_nodes = True
        wm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.08, 0.075, 0.065, 1)
        w.data.materials.append(wm)


def shot(tag, var, setup):
    for lt in ('neutral', 'game'):
        if only and only not in tag:
            continue
        R.clear_lights()
        for o in list(bpy.data.objects):
            if o.name.startswith('_rvwall'):
                bpy.data.objects.remove(o, do_unlink=True)
        cam, target, radius = setup()
        if lt == 'neutral':
            R.neutral_rig(target, radius)
        else:
            game_fp()
        p = os.path.join(OUTD, 'hands_%s_%s_%s.png' % (var.replace('arms_', ''), tag, lt))
        R.render(p); outs.append(p); print('[hands-review]', p)


for var in variants:
    show(var)
    ms = mesh_of(var)
    lo, hi = R.bbox(ms); c = (lo + hi) / 2
    shot('fp', var, lambda: (fp_cam(), Vector((0, 0.4, -0.2)), 0.5))
    rt = p0 - ax * 0.02
    shot('right', var, lambda: (R.camera(rt + Vector((0.22, -0.05, 0.12)), rt, lens=50), rt, 0.3))
    lh = ms[0]
    lo2, hi2 = R.bbox([lh]); lt_ = Vector((lo2.x * 0.7 + c.x * 0.3, (lo2.y + hi2.y) / 2 + 0.05, (lo2.z + hi2.z) / 2))
    shot('left', var, lambda: (R.camera(lt_ + Vector((-0.2, 0.25, 0.12)), lt_, lens=50), lt_, 0.3))
    for tag, d in (('front', Vector((0, 1, 0.15))), ('side', Vector((1, 0, 0.1))), ('back', Vector((0, -1, 0.35)))):
        shot(tag, var, lambda d=d: (R.camera(c + d.normalized() * 0.9, c, lens=40), c, 0.6))

try:
    import numpy as np
    W, Hh = 320, 180
    imgs = []
    for p in outs:
        im = bpy.data.images.load(p); im.scale(W, Hh)
        imgs.append(np.array(im.pixels[:]).reshape(Hh, W, 4)[::-1])
    cols = 6; rows = (len(imgs) + cols - 1) // cols
    sheet = np.zeros((rows * Hh, cols * W, 4)); sheet[..., 3] = 1
    for k, px in enumerate(imgs):
        r_, c_ = divmod(k, cols); sheet[r_ * Hh:(r_ + 1) * Hh, c_ * W:(c_ + 1) * W] = px
    sh = bpy.data.images.new('sheet', cols * W, rows * Hh); sh.pixels = sheet[::-1].ravel()
    sh.filepath_raw = os.path.join(OUTD, 'hands_sheet.png'); sh.file_format = 'PNG'; sh.save()
except Exception as e:
    print('[hands-review] sheet failed', e)
print('[hands-review] done')
