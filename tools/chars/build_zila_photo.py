"""Render the 1994 newspaper photo of Dona Zilá alive  (blender -b -P build_zila_photo.py)

CHARACTERS.md §5: July 1994 newspaper clipping (photocopied, pinned on Lúcia's wall).  At the door of her house, arms
crossed, looking at the camera.  68 years old, 1.80 m, very thin, deep-black skin, high cheekbones, deep calm eyes,
white hair under a black headscarf, firm mouth, faded chita dress, seed rosary.  "A beautiful, severe face, never scary."

Same identity as the creature (zila_common.ZILA_PHENOTYPE / ZILA_TARGETS, alive: younger, a little fuller, no pallor).
Pipeline: MPFB2 human (CC0 assets) -> Cycles render .build/zila_photo_raw.png (1024x1280) ->
halftone.py (newsprint dot screen + photocopy) -> public/models/zila_photo.webp (512x640).
"""
import bpy, bmesh, sys, os, math, random, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzlib as V, vzparts as P, vzhuman as H, vzrender as R
from zila_common import zila_spec
from mathutils import Vector

B = V.BUILD
TEX = os.path.join(B, 'zila_photo'); os.makedirs(TEX, exist_ok=True)
U = V.MPFB_USER
HERE = os.path.dirname(os.path.abspath(__file__))

spec = zila_spec(game=True, mouth_open=0.0, clothes=['toigo_shift_dress/toigo_shift_dress.mhclo'])
ph = dict(spec['phenotype']); ph['age'] = 0.9; ph['weight'] = 0.2            # 68 y, weathered (MPFB: 0.5 = 25 y, 1.0 = 90 y)
spec['phenotype'] = ph
spec['targets'] = [(t, w * (0.8 if 'cheek-volume' in t else 1.0)) for t, w in spec['targets']]
parts = V.build_human(spec)
rig = parts['rig']; body = parts['body']
dress = H.find('dress'); eyes = H.find('high-poly'); teeth = H.find('teeth'); brows = H.find('eyebrow'); lashes = H.find('eyelash')
for o, n in ((dress, 'dress'), (eyes, 'eyes'), (teeth, 'teeth'), (brows, 'brows'), (lashes, 'lashes'), (body, 'body')):
    V.finalize_mesh(o); o.name = n; o.data.name = n
V.hide_under_cloth(body, [dress], max_dist=0.03)
sm = dress.modifiers.new('smooth', 'SMOOTH'); sm.factor = 0.7; sm.iterations = 6     # soften the fitted bust points
H.drop_cornea(eyes)
C = P.head_center(rig)


def edge_alive(az):                    # build_creature.edge_alive (worn low and even), tied a little lower over the ears
    return -9.5 + 33 * math.cos(az) + 2.5 * math.cos(2 * az) - 9 * math.sin(az) ** 2


def puff(az, el, t):
    back = max(0.0, -math.cos(az))
    da = ((az - math.pi) + math.pi) % (2 * math.pi) - math.pi
    bun = math.exp(-da ** 2 / 0.6) * math.exp(-(math.degrees(el) + 8) ** 2 / 300)
    top = max(0.0, math.sin(el)) * (1 - t) ** 0.5
    return 0.007 + 0.006 * back + 0.02 * bun + 0.006 * top     # hair volume under the cloth


scarf = P.build_headscarf([body], C, name='scarf', edge_fn=edge_alive, puff=puff, naz=64, nrows=12, thickness=0.004,
                          tail_len=0.15, tail_w=0.04, knot_el=-24, fold_amp=0.006, seed=8)
P.skin_rigid(scarf, rig, 'head')

# seed rosary (lágrimas-de-nossa-senhora) around the neck, lying on the skin/dress, small wooden cross
neck = rig.matrix_world @ rig.data.bones['neck_01'].head_local
coll = P.bvh_of([body, dress])
bm_ = bmesh.new()
pts = []
nz = neck.z - 0.03
for i in range(28):                                   # back half: around the base of the neck
    a = math.radians(70 + 220 * i / 27)
    pts.append((Vector((math.sin(a) * 0.068, -math.cos(a) * 0.058 + 0.012, nz)), False))
for i in range(36):                                   # front: hangs in a soft V onto the chest
    t = i / 35; x = 0.068 * (1 - 2 * t); w = 1 - (2 * t - 1) ** 2
    pts.append((Vector((x, 0.0, nz - 0.15 * w ** 0.8 - 0.006 * (1 - w))), True))
low = None
for p, front in pts:
    if front:
        hit = coll.ray_cast(Vector((p.x, -1.0, p.z)), Vector((0, 1, 0)), 2.0)
        if hit[0] is not None:
            p = hit[0] + hit[1] * 0.0045
    if low is None or p.z < low.z:
        low = p
    r = bmesh.ops.create_uvsphere(bm_, u_segments=8, v_segments=6, radius=0.0042)
    for v in r['verts']:
        v.co = Vector((v.co.x, v.co.y, v.co.z * 1.25)) + p
for dims, off in (((0.008, 0.006, 0.05), (0, -0.004, -0.033)), ((0.03, 0.006, 0.008), (0, -0.004, -0.022))):
    r = bmesh.ops.create_cube(bm_, size=1.0)
    for v in r['verts']:
        v.co = Vector((v.co.x * dims[0], v.co.y * dims[1], v.co.z * dims[2])) + low + Vector(off)
me = bpy.data.meshes.new('rosary'); bm_.to_mesh(me); bm_.free()
rosary = bpy.data.objects.new('rosary', me); bpy.context.scene.collection.objects.link(rosary)
P.skin_rigid(rosary, rig, 'spine_03')

# ---------------------------------------------------------------- materials (rendered directly, no baking)
H.tex('grade', os.path.join(U, 'skins/old_african_female/old_darkskinned_female_diffuse.png'), os.path.join(TEX, 'skin'),
      json.dumps(dict(sat=0.85, val=0.92, detail=2.6, nstrength=3.4, base_rough=0.5, dehair=True, size=2048)))
H.tex('eye', os.path.join(U, 'eyes/materials/brown_eye.png'), os.path.join(TEX, 'eyes.png'),
      json.dumps(dict(iris_tint=[0.3, 0.17, 0.09], iris_r=0.2, sclera=[0.9, 0.86, 0.78], size=512)))
H.tex('recolor', os.path.join(U, 'teeth/teeth_base/teeth.png'), os.path.join(TEX, 'teeth.png'), json.dumps(dict(sat=0.6, val=0.85, size=256)))
H.tex('recolor', os.path.join(U, 'eyebrows/eyebrow010/eyebrow010.png'), os.path.join(TEX, 'brows.png'),
      json.dumps(dict(sat=0.0, val=0.0, lift=0.45, alpha_mul=0.6, size=256)))
H.tex('recolor', os.path.join(U, 'eyelashes/eyelashes02/eyelashes02.png'), os.path.join(TEX, 'lashes.png'),
      json.dumps(dict(sat=0.0, val=0.0, lift=0.05, alpha_mul=0.7, size=256)))
uv = body.data.uv_layers[0].name
V.assign_material(body, V.pbr_material('zila_skin', base=os.path.join(TEX, 'skin_base.png'), normal=os.path.join(TEX, 'skin_normal.png'),
                                       rough=os.path.join(TEX, 'skin_rough.png'), sss=0.08, normal_strength=1.2))
V.assign_material(eyes, H.glossy_eye_material('zila_eyes', os.path.join(TEX, 'eyes.png')))
V.assign_material(teeth, V.pbr_material('zila_teeth', base=os.path.join(TEX, 'teeth.png'), rough_value=0.35))
V.assign_material(brows, V.pbr_material('zila_brows', base=os.path.join(TEX, 'brows.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
V.assign_material(lashes, V.pbr_material('zila_lashes', base=os.path.join(TEX, 'lashes.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))


def node_mat(name, build, rough=0.8):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    nt.links.new(build(nt), pr.inputs['Base Color']); pr.inputs['Roughness'].default_value = rough
    return m


def chita(nt):
    """Faded chita: ochre ground, blue flowers with white centres, small leaves (object-space Voronoi)."""
    pos = P.position(nt)
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 1); nt.links.new(pos, mp.inputs[0])
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 30.0; vo.feature = 'F1'
    nt.links.new(mp.outputs[0], vo.inputs['Vector'])
    vo2 = nt.nodes.new('ShaderNodeTexVoronoi'); vo2.inputs['Scale'].default_value = 55.0
    nt.links.new(mp.outputs[0], vo2.inputs['Vector'])
    petal = P.ramp(nt, vo.outputs['Distance'], [(0.3, (1, 1, 1)), (0.36, (0, 0, 0))])
    centre = P.ramp(nt, vo.outputs['Distance'], [(0.09, (1, 1, 1)), (0.12, (0, 0, 0))])
    leaf = P.ramp(nt, vo2.outputs['Distance'], [(0.2, (1, 1, 1)), (0.26, (0, 0, 0))])
    c = P.mix(nt, (0.36, 0.22, 0.07, 1), (0.3, 0.19, 0.06, 1), P.noise(nt, 3.0, 4, 0.6, coord=pos))
    c = P.mix(nt, c, (0.18, 0.3, 0.2, 1), P.math_node(nt, 'MULTIPLY', leaf, 0.7))
    red = P.ramp(nt, P.noise(nt, 12.0, 2, 0.5, coord=pos), [(0.5, (0, 0, 0)), (0.52, (1, 1, 1))])
    c = P.mix(nt, c, P.mix(nt, (0.1, 0.17, 0.36, 1), (0.42, 0.1, 0.07, 1), red), petal)
    c = P.mix(nt, c, (0.85, 0.82, 0.72, 1), centre)
    fade = P.ramp(nt, P.noise(nt, 6.0, 5, 0.6, coord=pos), [(0.3, (0.85, 0.85, 0.85)), (0.7, (1, 1, 1))])
    return P.mix(nt, P.mix(nt, c, (0.75, 0.7, 0.6, 1), 0.12), fade, 1.0, 'MULTIPLY')


def black_cloth(nt):
    pos = P.position(nt)
    return P.mix(nt, (0.02, 0.02, 0.022, 1), (0.05, 0.048, 0.045, 1), P.noise(nt, 40.0, 4, 0.6, coord=pos))


V.assign_material(dress, node_mat('chita', chita, 0.85))
V.assign_material(scarf, node_mat('scarf', black_cloth, 0.7))
V.assign_material(rosary, node_mat('beads', lambda nt: P.mix(nt, (0.32, 0.3, 0.28, 1), (0.12, 0.1, 0.09, 1), P.noise(nt, 300.0, 2, 0.5, coord=P.position(nt))), 0.25))
for o in (body, eyes, teeth, dress, scarf, rosary):
    for f in o.data.polygons:
        f.use_smooth = True

# ---------------------------------------------------------------- pose: standing in the doorway, arms crossed
P.reset_pose(rig)
sh_l = P.world_matrix(rig, 'upperarm_l').translation; sh_r = P.world_matrix(rig, 'upperarm_r').translation
zc = P.world_matrix(rig, 'spine_02').translation.z
tree = P.bvh_of([dress])
hit = tree.ray_cast(Vector((0, -1.0, zc + 0.04)), Vector((0, 1, 0)), 2.0)
Sy = hit[0].y if hit[0] is not None else -0.12
print('[zila] shoulders', sh_l, sh_r, 'front', Sy, 'z', zc)
zf = zc + 0.02
# right forearm underneath (hand tucked under the left arm), left forearm on top (hand on the right biceps)
for it in range(3):
    H.two_bone(rig, 'upperarm_r', 'lowerarm_r', Vector((0.075, Sy - 0.075, zf + 0.035)), (-0.8, -0.35, -0.6))
    H.two_bone(rig, 'upperarm_l', 'lowerarm_l', Vector((-0.085, Sy - 0.13, zf + 0.075)), (0.8, -0.35, -0.6))
    P.aim(rig, 'hand_r', (1.0, 0.45, 0.25), up=(0, 1, 0), up_axis=2)
    P.aim(rig, 'hand_l', (-1.0, 0.55, 0.35), up=(0, 1, 0), up_axis=2)
H.curl(rig, 'r', (25, 35, 25), (8, 12, 10))
H.curl(rig, 'l', (22, 30, 22), (8, 10, 10))
H.bend(rig, 'head', -2)
P.rot_world(rig, 'head', Vector((0, 0, 1)), 4)           # slight turn: looks at the camera, not quite square
P.rot_world(rig, 'spine_01', Vector((0, 0, 1)), -6)
P.upd()

# ---------------------------------------------------------------- set: whitewashed wall, blue door frame, dark interior
R.setup_scene((1024, 1280), int(os.environ.get('VZ_SAMPLES', 64)))
sc = bpy.context.scene


def box(name, loc, dims, build, rough=0.9):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); b = bpy.context.active_object; b.name = name; b.scale = dims
    b.data.materials.append(node_mat(name, build, rough))
    return b


def cal(nt):
    pos = P.position(nt)
    c = P.mix(nt, (0.72, 0.7, 0.64, 1), (0.6, 0.57, 0.5, 1), P.noise(nt, 4.0, 6, 0.65, coord=pos))
    return P.mix(nt, c, (0.42, 0.36, 0.28, 1), P.ramp(nt, P.noise(nt, 1.5, 3, 0.5, coord=pos), [(0.6, (0, 0, 0)), (0.75, (0.6, 0.6, 0.6))]))


def blue_wood(nt):
    pos = P.position(nt)
    return P.mix(nt, (0.2, 0.3, 0.42, 1), (0.36, 0.38, 0.38, 1), P.ramp(nt, P.noise(nt, 18.0, 5, 0.7, coord=pos), [(0.55, (0, 0, 0)), (0.7, (1, 1, 1))]))


def dark(nt):
    return P.mix(nt, (0.09, 0.08, 0.07, 1), (0.11, 0.1, 0.085, 1), P.noise(nt, 2.0, 3, 0.5, coord=P.position(nt)))   # dim room behind


def ground(nt):
    pos = P.position(nt)
    return P.mix(nt, (0.4, 0.33, 0.25, 1), (0.3, 0.25, 0.2, 1), P.noise(nt, 9.0, 5, 0.6, coord=pos))


door_w = 0.95
for sx in (-1, 1):
    box('wall', (sx * (door_w / 2 + 0.12 + 1.0), 0.32, 1.3), (2.0, 0.25, 2.6), cal)
    box('jamb', (sx * (door_w / 2 + 0.06), 0.25, 1.1), (0.12, 0.16, 2.2), blue_wood, 0.6)
box('lintel', (0, 0.25, 2.25), (door_w + 0.24, 0.16, 0.12), blue_wood, 0.6)
box('wall_top', (0, 0.32, 2.7), (door_w + 0.24, 0.25, 0.8), cal)
box('interior', (0, 1.5, 1.2), (3.0, 0.1, 3.0), dark)
box('step', (0, -0.1, -0.04), (4.0, 1.4, 0.08), ground)
lo, hi = P.bbox_eval([body, dress])
print('[zila] bbox', lo, hi)

R.clear_lights()
R.world((0.62, 0.68, 0.78), 0.55)
R.light('SUN', Vector((-2.0, -2.5, 3.5)), Vector((0, 0, 1.2)), 3.2, (1.0, 0.95, 0.86), size=math.radians(2.0), name='_sun')
R.light('POINT', Vector((0.15, -1.9, 1.55)), Vector((0, 0, 1.4)), 30, (1.0, 1.0, 1.0), size=0.05, name='_flash')
cam = R.camera(Vector((0.07, -1.5, 1.5)), Vector((0.02, 0.0, 1.41)), lens=55)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36
sc.view_settings.look = 'AgX - Base Contrast'
raw = os.path.join(B, 'zila_photo_raw.png')
R.render(raw)
V.save_blend('zila_photo')
out = os.path.join(V.REPO, 'public', 'models', 'zila_photo.webp')
subprocess.run(['python3', '-I', os.path.join(HERE, 'halftone.py'), raw, out, '512', '640'], check=True)
print('[zila] done', out)
