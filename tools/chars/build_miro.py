"""Build public/models/miro.glb  (blender -b -P build_miro.py)

Valdomiro "Miro" Batista, 66 (CHARACTERS.md §3), as found in Act 2: dead on his back on a camp cot in the guard hut,
eyes open, right hand on the chest, mouth slightly open.  MPFB2 human (CC0 assets): sun-tanned 'moreno' skin, deep
forehead/eye wrinkles (old male skin), three-day white stubble, nicotine-yellowed grey moustache, slightly yellowed
sclera, red capillaries on the nose; short grey hair; light-blue short-sleeved work shirt (polo, recoloured), brown
trousers, cracked leather boots.  Skinned on the MPFB game_engine skeleton with the corpse pose AS the bind pose
(so it renders correctly with or without the skeleton); the cot is a separate static node 'cot'.

VZ_MIRO=seated builds public/models/miro_seated.glb instead: the same man ALIVE in Act 1, seated on the guard-hut chair
(seat top 0.47 m), slumped, head a little down and turned away (he never holds Marta's gaze), forearms on the thighs,
faded cap (boné) on, mouth closed, no pallor, wet eyes.  Bind pose = seated pose (no cot).  The runtime adds breathing and
slow head turns (src/game/actors.ts).
"""
import bpy, bmesh, sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzlib as V, vzparts as P, vzhuman as H
from mathutils import Vector, Matrix, Quaternion

B = V.BUILD
SEATED = os.environ.get('VZ_MIRO', '') == 'seated'
NAME = 'miro_seated' if SEATED else 'miro'
TEX = os.path.join(B, NAME); os.makedirs(TEX, exist_ok=True)
OUT = os.path.join(V.REPO, 'public', 'models')
U = V.MPFB_USER

SPEC = dict(name='miro', height=1.72,
            phenotype={"gender": 1.0, "age": 0.82, "muscle": 0.5, "weight": 0.72, "proportions": 0.55, "height": 0.5,
                       "race": {"african": 0.42, "caucasian": 0.53, "asian": 0.05}},
            targets=[("stomach-pregnant-incr", 0.55), ("l-eye-bag-incr", 0.6), ("r-eye-bag-incr", 0.6), ("nose-scale-horiz-incr", 0.35),
                     ("nose-point-width-incr", 0.4), ("nose-flaring-incr", 0.3), ("l-cheek-trans-down", 0.3), ("r-cheek-trans-down", 0.3),
                     ("mouth-angles-down", 0.3), ("neck-scale-horiz-incr", 0.2), (V.unit_target('mouth-open'), 0.03 if SEATED else 0.22)],
            eyes="high-poly/high-poly.mhclo", eyebrows="eyebrow001/eyebrow001.mhclo", eyelashes="eyelashes01/eyelashes01.mhclo",
            teeth="teeth_base/teeth_base.mhclo",
            clothes=['namuhekam_male_polo_shirt/namuhekam_male_polo_shirt.mhclo', 'toigo_wool_pants/toigo_wool_pants.mhclo',
                     'toigo_ankle_boots_male/toigo_ankle_boots_male.mhclo'])

parts = V.build_human(SPEC)
rig = parts['rig']; body = parts['body']
shirt = H.find('polo'); pants = H.find('pants'); boots = H.find('boots'); eyes = H.find('high-poly'); teeth = H.find('teeth')
brows = H.find('eyebrow'); lashes = H.find('eyelash')
names = dict(shirt=shirt, pants=pants, boots=boots, eyes=eyes, teeth=teeth, brows=brows, lashes=lashes, body=body)
for n, o in names.items():
    V.finalize_mesh(o); o.name = n; o.data.name = n
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name not in names:
        bpy.data.objects.remove(o, do_unlink=True)
rig.name = 'miro_rig'; rig.data.name = 'miro_rig'
keep = ['head', 'neck_01', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r'] + \
    ['%s_0%d_%s' % (f, i, s) for f in ('thumb', 'index', 'middle', 'ring', 'pinky') for i in (1, 2, 3) for s in 'lr']
V.hide_under_cloth(body, [shirt, pants, boots], max_dist=0.05, keep_groups=keep, keep_thresh=0.5)
H.drop_cornea(eyes)
C = P.head_center(rig)
eL, eR = H.eye_centres(eyes)
mouth = H.mouth_point(teeth)

body_hi = body.copy(); body_hi.data = body.data.copy(); body_hi.name = 'body_hi'
bpy.context.scene.collection.objects.link(body_hi)
for m_ in list(body_hi.modifiers):
    if m_.type != 'ARMATURE':
        body_hi.modifiers.remove(m_)
body_hi.hide_render = True
for o, t in {body: 5000, shirt: 1300, pants: 900, boots: 420, teeth: 240, eyes: 400}.items():
    n = H.tris(o)
    if n > t:
        V.decimate(o, t / n, sym=(o is not teeth))

# short grey hair: thin shell over the scalp (cropped hair), receding at the temples
def bottom(az):
    c = math.cos(az)
    k = min(1.0, max(0.0, (c - 0.3) / 0.5)); k = k * k * (3 - 2 * k)
    return -14 + 44 * k - 14 * max(0.0, -c)
hair = H.curly_bob(body, C, bottom, naz=28, nrows=6, volume=0.004, flare=0.0, name='hair', lump=(0.0015, 0.0008),
                   uv_tiles=(5.0, 1.2))
hair.name = 'hair'; hair.data.name = 'hair'
P.skin_rigid(hair, rig, 'head')

# ---------------------------------------------------------------- textures
H.tex('blend', os.path.join(TEX, 'skin_mix.png'), os.path.join(U, 'skins/old_caucasian_male/old_lightskinned_male_diffuse.png'),
      os.path.join(U, 'skins/middleage_african_male/middleage_darkskinned_male_diffuse.png'), '0.45')
H.tex('grade', os.path.join(TEX, 'skin_mix.png'), os.path.join(TEX, 'skin_src'),
      json.dumps(dict(sat=0.78 if not SEATED else 0.86, val=0.95, hue_shift=0.005, detail=2.6, nstrength=3.4, base_rough=0.55, dehair=True,
                      pallor=0.03 if SEATED else 0.22, pallor_col=[0.95, 1.0, 1.04], pallor_lift=0.95)))
H.tex('eye', os.path.join(U, 'eyes/materials/brown_eye.png'), os.path.join(TEX, 'eyes.png'),
      json.dumps(dict(iris_tint=[0.6, 0.45, 0.32], sclera=[0.93, 0.85, 0.66], size=512)))
H.tex('recolor', os.path.join(U, 'teeth/teeth_base/teeth.png'), os.path.join(TEX, 'teeth.png'),
      json.dumps(dict(sat=0.7, val=0.75, tint=[1.0, 0.9, 0.72], size=256)))
H.tex('recolor', os.path.join(U, 'eyebrows/eyebrow001/eyebrow001.png'), os.path.join(TEX, 'brows.png'),
      json.dumps(dict(sat=0.0, val=0.0, lift=0.36, size=256)))
H.tex('recolor', os.path.join(U, 'eyelashes/eyelashes01/eyelashes01.png'), os.path.join(TEX, 'lashes.png'),
      json.dumps(dict(sat=0.0, val=0.3, lift=0.15, alpha_mul=0.7, size=256)))
H.tex('curly', os.path.join(TEX, 'hair.png'), json.dumps(dict(color=[0.42, 0.41, 0.39], n=900, amp=[0.5, 1.5], wl=[30, 60],
                                                              length=[25, 60], per=[3, 6], spread=0.25, var=[0.5, 1.4],
                                                              normal_strength=2.5)))
H.tex('recolor', os.path.join(U, 'clothes/namuhekam_male_polo_shirt/Polo_Base_Color.png'), os.path.join(TEX, 'shirt_src.png'),
      json.dumps(dict(sat=0.0, val=0.84, tint=[0.62, 0.74, 0.86], size=1024)))   # review: read white under the lamp
H.tex('recolor', os.path.join(U, 'clothes/toigo_wool_pants/Pants_wool.png'), os.path.join(TEX, 'pants_src.png'),
      json.dumps(dict(sat=0.0, val=0.58, tint=[0.55, 0.40, 0.27], gamma=0.8, size=512)))   # review: read as bare skin under the flashlight
H.tex('recolor', os.path.join(U, 'clothes/toigo_ankle_boots_male/BootsAnkleM.png'), os.path.join(TEX, 'boots_src.png'),
      json.dumps(dict(sat=0.5, val=0.5, tint=[1.0, 0.8, 0.6], size=512)))

# face masks (rest pose): stubble (jaw/cheeks/chin/upper lip), moustache, nose capillaries, lips
H.face_masks(body, eyes, teeth)
em = (eL + eR) / 2
nose_tip = Vector((0, min((body.matrix_world @ v.co).y for v in body.data.vertices if abs((body.matrix_world @ v.co).x) < 0.01
                          and em.z - 0.07 < (body.matrix_world @ v.co).z < em.z - 0.02), em.z - 0.045))


def stubble(p):
    if p.z > em.z - 0.035 or p.y > C.y - 0.01 or p.z < mouth.z - 0.065:
        return 0.0
    side = abs(p.x)
    if p.z > mouth.z + 0.008 and side < 0.02 and p.z < nose_tip.z - 0.01:
        return 1.0                                       # upper lip / moustache zone handled too
    if (p - mouth).length < 0.018 and p.y < mouth.y + 0.01:
        return 0.0                                       # lips
    hi = max(0.0, min(1.0, (em.z - 0.035 - p.z) / 0.02))
    return hi * (1.0 if side < 0.075 else max(0.0, 1 - (side - 0.075) / 0.01))


def moustache(p):
    if p.y > mouth.y + 0.01:
        return 0.0
    dz = p.z - (mouth.z + 0.014); dx = abs(p.x)
    return max(0.0, 1 - (dz / 0.009) ** 2) * max(0.0, 1 - (dx / 0.03) ** 2) if p.z < nose_tip.z - 0.008 else 0.0


H.add_attr(body, 'm_stub', stubble); H.add_attr(body, 'm_mous', moustache)
H.add_attr(body, 'm_nose', H.ellipsoid(nose_tip + Vector((0, 0.008, 0.004)), (0.022, 0.02, 0.016)))
body_uv = body.data.uv_layers[0].name
V.make_vgroup_from_bones(body, 'faceuv', ['head'], 0.95)
V.make_vgroup_from_bones(body, 'handuv', [b.name for b in rig.data.bones if b.name.startswith(('hand_', 'index', 'middle', 'ring', 'pinky', 'thumb'))], 0.5)
P.uv_repack(body, scale_groups=[('faceuv', 1.8), ('handuv', 1.2)], margin=0.006)
body.data.uv_layers.active = body.data.uv_layers[body_uv]


def skin_color(nt, o):
    t = P.tex_node(nt, os.path.join(TEX, 'skin_src_base.png'), body_uv)
    pos = P.position(nt)
    st = H.attr(nt, 'm_stub'); mo = H.attr(nt, 'm_mous'); no = H.attr(nt, 'm_nose'); lp = H.attr(nt, 'm_lips'); ol = H.attr(nt, 'm_olheira')
    c = P.mix(nt, t.outputs['Color'], (0.24, 0.10, 0.09, 1), P.math_node(nt, 'MULTIPLY', no, 0.35))       # capillaries
    c = P.mix(nt, c, (0.12, 0.08, 0.08, 1), P.math_node(nt, 'MULTIPLY', ol, 0.35))
    c = P.mix(nt, c, (0.36, 0.20, 0.18, 1) if SEATED else (0.30, 0.22, 0.23, 1), P.math_node(nt, 'MULTIPLY', lp, 0.45 if SEATED else 0.55))   # lips (bloodless when dead)
    hairs = P.ramp(nt, P.noise(nt, 2600, 2, 0.5, coord=pos), [(0.56, (0, 0, 0)), (0.64, (1, 1, 1))])
    c = P.mix(nt, c, (0.36, 0.35, 0.33, 1), P.math_node(nt, 'MULTIPLY', P.math_node(nt, 'MULTIPLY', st, hairs), 0.38))
    c = P.mix(nt, c, (0.12, 0.11, 0.10, 1), P.math_node(nt, 'MULTIPLY', st, 0.18))                        # shadow of stubble
    mh = P.ramp(nt, P.noise(nt, 1800, 2, 0.5, coord=pos), [(0.38, (0, 0, 0)), (0.5, (1, 1, 1))])
    c = P.mix(nt, c, (0.50, 0.45, 0.33, 1), P.math_node(nt, 'MULTIPLY', P.math_node(nt, 'MULTIPLY', mo, mh), 0.95))   # nicotine moustache
    return c


def skin_rough(nt, o):
    t = P.tex_node(nt, os.path.join(TEX, 'skin_src_rough.png'), body_uv, noncolor=True)
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sep.inputs[0])
    r = P.math_node(nt, 'ADD', sep.outputs['Green'], P.math_node(nt, 'MULTIPLY', H.attr(nt, 'm_stub'), 0.2))
    comb = nt.nodes.new('ShaderNodeCombineColor'); nt.links.new(r, comb.inputs['Green']); comb.inputs['Red'].default_value = 1
    return comb.outputs[0]


P.bake_emit([body], skin_color, os.path.join(TEX, 'skin_base.png'), 1024, uv_out='pack')
P.bake_emit([body], skin_rough, os.path.join(TEX, 'skin_rough.png'), 1024, uv_out='pack', noncolor=True)
P.bake_normal_hilo(body_hi, body, os.path.join(TEX, 'skin_normal.png'), 1024, lo_uv='pack',
                   hi_normal_tex=os.path.join(TEX, 'skin_src_normal.png'), hi_uv=body_uv, extrusion=0.02, ray=0.05)
bpy.data.objects.remove(body_hi, do_unlink=True)
for nm in [l.name for l in body.data.uv_layers if l.name != 'pack']:
    body.data.uv_layers.remove(body.data.uv_layers[nm])
body.data.uv_layers['pack'].name = 'UVMap'
for an in [a.name for a in body.data.attributes if a.name.startswith('m_')]:
    body.data.attributes.remove(body.data.attributes[an])


def worn(src, uv, sweat=False):
    def fn(nt, o):
        t = P.tex_node(nt, src, uv); pos = P.position(nt)
        grime = P.ramp(nt, P.noise(nt, 9.0, 5, 0.6, coord=pos), [(0.3, (0.8, 0.78, 0.74)), (0.7, (1, 1, 1))])
        c = P.mix(nt, t.outputs['Color'], grime, 1.0, 'MULTIPLY')
        if sweat:
            st = P.ramp(nt, P.noise(nt, 3.0, 4, 0.6, coord=pos), [(0.55, (1, 1, 1)), (0.7, (0.82, 0.8, 0.74))])
            c = P.mix(nt, c, st, 1.0, 'MULTIPLY')
        return c
    return fn


P.bake_emit([shirt], worn(os.path.join(TEX, 'shirt_src.png'), shirt.data.uv_layers[0].name, True), os.path.join(TEX, 'shirt_base.png'), 512,
            uv_out=shirt.data.uv_layers[0].name)
P.bake_emit([pants], worn(os.path.join(TEX, 'pants_src.png'), pants.data.uv_layers[0].name), os.path.join(TEX, 'pants_base.png'), 512,
            uv_out=pants.data.uv_layers[0].name)
P.bake_emit([boots], worn(os.path.join(TEX, 'boots_src.png'), boots.data.uv_layers[0].name), os.path.join(TEX, 'boots_base.png'), 256,
            uv_out=boots.data.uv_layers[0].name)
H.tex('recolor', os.path.join(U, 'clothes/namuhekam_male_polo_shirt/Polo_Normal_OpenGL.png'), os.path.join(TEX, 'shirt_normal.png'),
      json.dumps(dict(size=512)))

V.assign_material(body, V.pbr_material('miro_skin', base=os.path.join(TEX, 'skin_base.png'), normal=os.path.join(TEX, 'skin_normal.png'),
                                       rough=os.path.join(TEX, 'skin_rough.png'), sss=0.1, normal_strength=1.0))
V.assign_material(shirt, V.pbr_material('miro_shirt', base=os.path.join(TEX, 'shirt_base.png'), normal=os.path.join(TEX, 'shirt_normal.png'), rough_value=0.85, spec=0.35))
V.assign_material(pants, V.pbr_material('miro_pants', base=os.path.join(TEX, 'pants_base.png'), rough_value=0.8, spec=0.35))
V.assign_material(boots, V.pbr_material('miro_boots', base=os.path.join(TEX, 'boots_base.png'), rough_value=0.55))
m_eye = H.glossy_eye_material('miro_eyes', os.path.join(TEX, 'eyes.png'))
if not SEATED:
    m_eye.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 0.35     # dead: drying, duller
    m_eye.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = 0.15
V.assign_material(eyes, m_eye)
V.assign_material(teeth, V.pbr_material('miro_teeth', base=os.path.join(TEX, 'teeth.png'), rough_value=0.35))
V.assign_material(brows, V.pbr_material('miro_brows', base=os.path.join(TEX, 'brows.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
V.assign_material(lashes, V.pbr_material('miro_lashes', base=os.path.join(TEX, 'lashes.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
V.assign_material(hair, V.pbr_material('miro_hair', base=os.path.join(TEX, 'hair.png'), normal=os.path.join(TEX, 'hair_normal.png'), rough_value=0.6, spec=0.3))
for o in (brows, lashes):
    o.data.materials[0].use_backface_culling = False
for o in (body, eyes, teeth, shirt, pants, boots, hair):
    for f in o.data.polygons:
        f.use_smooth = True

# ---------------------------------------------------------------- ALIVE variant (Act 1): seated, cap, no cot
if SEATED:
    # faded cotton cap (boné): a dome shell fitted to the skull + a curved brim; rigid on 'head'
    def cap_bottom(az):
        c = math.cos(az)
        return 4.0 + 16.0 * max(0.0, c) ** 1.5 - 6.0 * max(0.0, -c)
    cap = H.curly_bob(body, C, cap_bottom, naz=32, nrows=7, volume=0.0075, flare=0.0, name='cap', lump=(0.0, 0.0),
                      uv_tiles=(1.0, 1.0))
    cap.name = 'cap'; cap.data.name = 'cap'
    bm_ = bmesh.new(); bm_.from_mesh(cap.data); bm_.verts.ensure_lookup_table()
    uvl = bm_.loops.layers.uv.verify()
    rim = sorted([v for v in bm_.verts if v.is_boundary], key=lambda v: math.atan2(v.co.x - C.x, -(v.co.y - C.y)))
    front = [v for v in rim if math.cos(math.atan2(v.co.x - C.x, -(v.co.y - C.y))) > 0.62]
    outer = []
    for v in front:
        az = math.atan2(v.co.x - C.x, -(v.co.y - C.y))
        k = max(0.0, (math.cos(az) - 0.62) / 0.38) ** 0.5
        h = (Vector((v.co.x - C.x, v.co.y - C.y, 0)).normalized() * 0.5 + Vector((0, -1, 0)) * 0.5).normalized()
        o = v.co + h * (0.004 + 0.07 * k) + Vector((0, 0, -0.018 * k))
        outer.append(bm_.verts.new(o))
    for i in range(len(front) - 1):
        f = bm_.faces.new((front[i], front[i + 1], outer[i + 1], outer[i]))
        for lp in f.loops:
            lp[uvl].uv = (0.5, 0.05)
    # crown seams/button stay out: the texture carries the wear
    bm_.to_mesh(cap.data); bm_.free()
    for p_ in cap.data.polygons:
        p_.use_smooth = True
    P.skin_rigid(cap, rig, 'head')

    def cap_color(nt, o):
        pos = P.position(nt)
        base = P.mix(nt, (0.035, 0.045, 0.062, 1), (0.075, 0.08, 0.085, 1), P.noise(nt, 18, 4, 0.6, coord=pos))   # sun-faded navy
        sweat = P.ramp(nt, P.noise(nt, 5, 3, 0.6, coord=pos), [(0.5, (1, 1, 1)), (0.75, (0.72, 0.66, 0.58))])
        weave = P.ramp(nt, P.noise(nt, 900, 1, 0.5, coord=pos), [(0.4, (0.9, 0.9, 0.9)), (0.6, (1, 1, 1))])
        return P.mix(nt, P.mix(nt, base, sweat, 1.0, 'MULTIPLY'), weave, 1.0, 'MULTIPLY')
    P.bake_emit([cap], cap_color, os.path.join(TEX, 'cap.png'), 256, uv_out='UVMap')
    V.assign_material(cap, V.pbr_material('miro_cap', base=os.path.join(TEX, 'cap.png'), rough_value=0.9, spec=0.25))
    cap.data.materials[0].use_backface_culling = False

    # seated pose (chair seat top 0.47 m above the floor; feet flat on the floor; character faces -Y in Blender)
    SEAT = 0.47
    P.reset_pose(rig)
    rootb = rig.pose.bones['Root']

    def move_root(dz=0.0, dy=0.0):
        rootb.location = rootb.location + rig.data.bones['Root'].matrix_local.to_3x3().inverted() @ Vector((0, dy, dz)); P.upd()

    H.bend(rig, 'pelvis', -3)                      # pelvis rolled back a little (slouch)
    H.bend(rig, 'spine_01', 4); H.bend(rig, 'spine_02', 6); H.bend(rig, 'spine_03', 6)
    H.bend(rig, 'neck_01', 6); H.bend(rig, 'head', 13)                       # head down: tired, not facing anyone
    P.rot_world(rig, 'head', Vector((0, 0, 1)), -14)                          # turned a little to his right (towards the dark)
    P.rot_world(rig, 'neck_01', Vector((0, 0, 1)), -6)

    def pose_legs():
        for s, sx in (('l', 1), ('r', -1)):
            hip = P.world_matrix(rig, 'thigh_' + s).translation
            ankle = Vector((hip.x + sx * 0.05, hip.y - 0.47, 0.085))
            H.two_bone(rig, 'thigh_' + s, 'calf_' + s, ankle, (sx * 0.15, -1.0, 0.6))
            P.aim(rig, 'foot_' + s, (sx * 0.1, -1.0, -0.42))
            P.aim(rig, 'ball_' + s, (sx * 0.1, -1.0, -0.03))

    for it in range(7):
        pose_legs()
        # seat contact: lowest point of the trousers behind the knees
        dg = bpy.context.evaluated_depsgraph_get(); e = pants.evaluated_get(dg); m = e.to_mesh()
        knee_y = P.world_matrix(rig, 'calf_l').translation.y
        zs = [(e.matrix_world @ v.co).z for v in m.vertices if (e.matrix_world @ v.co).y > knee_y + 0.12]
        e.to_mesh_clear()
        dz = SEAT - min(zs)
        print('[miro seated] iter', it, 'seat contact', min(zs), 'dz', dz)
        move_root(dz=dz)
    pose_legs()
    # forearms resting on the thighs, hands loose over the knees
    for s, sx in (('l', 1), ('r', -1)):
        hip = P.world_matrix(rig, 'thigh_' + s).translation
        knee = P.world_matrix(rig, 'calf_' + s).translation
        tgt = hip.lerp(knee, 0.78) + Vector((-sx * 0.035, 0, 0.085))
        for it in range(3):
            H.two_bone(rig, 'upperarm_' + s, 'lowerarm_' + s, tgt, (sx * 0.6, 0.8, -0.2))
        P.aim(rig, 'hand_' + s, (-sx * 0.25, -1.0, -0.55), up=(sx * 0.2, 0, -1), up_axis=2)
        H.curl(rig, s, (22, 30, 22), (8, 10, 10))
    meshes = [body, shirt, pants, boots, eyes, teeth, brows, lashes, hair, cap]
    P.apply_pose_to_meshes_and_rest(rig)
    lo, hi = P.bbox_eval(meshes)
    print('[miro seated] bbox', lo, hi)
    EYE_MID = sum(H.eye_centres(eyes), Vector()) / 2
    HAND_R = P.world_matrix(rig, 'middle_01_r').translation
    for o in meshes:
        for g in list(o.vertex_groups):
            if g.name not in rig.data.bones:
                o.vertex_groups.remove(g)
        V.limit_weights(o, 4)
        for an in ('sharp_edge', 'sharp_face'):
            if an in o.data.attributes:
                o.data.attributes.remove(o.data.attributes[an])
    skinned = V.join([body, eyes, teeth, brows, lashes, hair], 'miro_body')
    clothes = V.join([shirt, pants, boots, cap], 'miro_clothes')
    tri = {o.name: H.tris(o) for o in (skinned, clothes)}
    print('[miro seated] final tris', tri, sum(tri.values()))
    json.dump(dict(face=dict(target=list(EYE_MID + Vector((0.0, -0.03, 0.0))), dir=[-0.35, -1.0, 0.1], dist=0.6),
                   hands=[dict(target=list(HAND_R), dir=[-0.3, -1.0, 0.5], dist=0.5)], turntable_yaw0=0),
              open(os.path.join(B, 'miro_seated_views.json'), 'w'))
    V.save_blend('miro_seated_final')
    raw = os.path.join(B, 'miro_seated_raw.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for o in (skinned, clothes, rig):
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                              export_skins=True, export_animations=False, export_def_bones=False, export_morph=False,
                              export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT',
                              export_image_format='AUTO', export_extras=False, export_rest_position_armature=True)
    print('[miro seated] raw', os.path.getsize(raw))
    rm = H.rigmap('miro_seated.glb', rig, 1.72, extra=dict(
        rest_pose='SEATED POSE is the bind pose: on a chair whose seat top is 0.47 m above the floor (origin = floor under '
                  'the pelvis), forearms on the thighs, head down and turned to his right, cap on, eyes open, mouth closed',
        triangles=tri, nodes={'miro_body': 'skin, eyes, teeth, brows, lashes, hair', 'miro_clothes': 'shirt, trousers, boots, cap'},
        notes='Alive Miro (Act 1, guard hut). No clips: the runtime adds breathing and slow head turns on neck_01/head.'))
    json.dump(rm, open(os.path.join(OUT, 'miro_seated.rig.json'), 'w'), indent=2, ensure_ascii=False)
    print('[miro seated] done')
    sys.exit(0)

# ---------------------------------------------------------------- corpse pose
P.reset_pose(rig)
pb = rig.pose.bones['Root']; pb.rotation_mode = 'QUATERNION'
pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(-90)); P.upd()        # on the back, head towards +Y
H.bend(rig, 'spine_03', -3); H.bend(rig, 'neck_01', -6); H.bend(rig, 'head', -10)   # chin up a little (head fell back)
P.rot_world(rig, 'head', P.world_matrix(rig, 'neck_01').to_3x3().col[1], -22)     # face turned towards the room (+X)
# right hand on the chest
chest = P.world_matrix(rig, 'spine_03').translation
up = Vector((0, 0, 1))
tree = P.bvh_of([shirt])
hit = tree.ray_cast(Vector((chest.x + 0.05, chest.y + 0.03, chest.z + 1.0)), Vector((0, 0, -1)), 2.0)
S = hit[0] if hit[0] is not None else chest + Vector((0.05, 0.03, 0.2))
print('[miro] chest surface', S, 'spine_03', chest)
for it in range(3):
    H.two_bone(rig, 'upperarm_r', 'lowerarm_r', S + Vector((-0.075, -0.01, 0.028)), (-1.0, -0.4, -0.5))
    P.aim(rig, 'hand_r', (1.0, 0.2, -0.32), up=(0, 0, -1), up_axis=2)
print('[miro] hand_r', P.world_matrix(rig, 'hand_r').translation, 'mid', P.world_matrix(rig, 'middle_01_r').translation)
H.curl(rig, 'r', (12, 20, 14), (6, 8, 8))
# left arm along the body, hand slightly off the canvas edge
P.aim(rig, 'upperarm_l', (0.32, -1.0, -0.12))
P.aim(rig, 'lowerarm_l', (0.25, -1.0, -0.25))
P.aim(rig, 'hand_l', (0.25, -1.0, -0.45), up=(0, 0, -1), up_axis=2)
H.curl(rig, 'l', (18, 28, 20), (6, 10, 10))
for s, sx in (('l', 1), ('r', -1)):
    P.aim(rig, 'thigh_' + s, (sx * 0.06, -1.0, 0.05))
    P.aim(rig, 'calf_' + s, (sx * 0.05, -1.0, -0.04))
    P.aim(rig, 'foot_' + s, (sx * 0.55, -0.3, 1.0))          # feet fall outwards
meshes = [body, shirt, pants, boots, eyes, teeth, brows, lashes, hair]
lo, hi = P.bbox_eval(meshes)
COT_TOP = 0.44
r = rig.pose.bones['Root']
# lift so the back rests on the canvas (lowest point of the torso, not the hanging hand)
r.location = r.location + rig.data.bones['Root'].matrix_local.to_3x3().inverted() @ Vector((0, 0, COT_TOP - lo.z)); P.upd()
P.apply_pose_to_meshes_and_rest(rig)
lo, hi = P.bbox_eval(meshes)
print('[miro] corpse bbox', lo, hi)
EYE_MID = sum(H.eye_centres(eyes), Vector()) / 2
HAND_R = P.world_matrix(rig, 'middle_01_r').translation

# ---------------------------------------------------------------- cot (camp bed): canvas + aluminium frame + X legs
cx = (lo.x + hi.x) / 2; cy = (lo.y + hi.y) / 2 + 0.02
Lc, Wc = 1.92, 0.68
bm_ = bmesh.new(); uvl = bm_.loops.layers.uv.new('UVMap')
nx, ny = 6, 16
vs = [[bm_.verts.new((cx + (i / nx - 0.5) * Wc, cy + (j / ny - 0.5) * Lc,
                      COT_TOP - 0.035 * (1 - (2 * i / nx - 1) ** 2) * (1 - (2 * j / ny - 1) ** 4) - 0.004)) for j in range(ny + 1)] for i in range(nx + 1)]
for i in range(nx):
    for j in range(ny):
        f = bm_.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
        for lp, (a, b_) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
            lp[uvl].uv = (a / nx * 0.5, b_ / ny)


def tube(p0, p1, r=0.012, seg=6, u0=0.75):
    ax = (p1 - p0); L = ax.length; ax.normalize()
    u = ax.orthogonal().normalized(); w = ax.cross(u)
    ring = lambda c: [bm_.verts.new(c + (u * math.cos(2 * math.pi * k / seg) + w * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)]
    a, b_ = ring(p0), ring(p1)
    for k in range(seg):
        f = bm_.faces.new((a[k], a[(k + 1) % seg], b_[(k + 1) % seg], b_[k]))
        for lp in f.loops:
            lp[uvl].uv = (u0, 0.5)


zt = COT_TOP - 0.01
for sx in (-1, 1):
    tube(Vector((cx + sx * Wc / 2, cy - Lc / 2, zt)), Vector((cx + sx * Wc / 2, cy + Lc / 2, zt)), 0.014)
for sy in (-1, 1):
    tube(Vector((cx - Wc / 2, cy + sy * Lc / 2, zt)), Vector((cx + Wc / 2, cy + sy * Lc / 2, zt)), 0.012)
for yy in (-0.62, 0.0, 0.62):                      # X legs
    for sx in (-1, 1):
        tube(Vector((cx + sx * Wc / 2, cy + yy * Lc / 2 - 0.16, zt)), Vector((cx + sx * Wc / 2, cy + yy * Lc / 2 + 0.16, 0.0)), 0.011)
        tube(Vector((cx + sx * Wc / 2, cy + yy * Lc / 2 + 0.16, zt)), Vector((cx + sx * Wc / 2, cy + yy * Lc / 2 - 0.16, 0.0)), 0.011)
me = bpy.data.meshes.new('cot'); bm_.to_mesh(me); bm_.free()
cot = bpy.data.objects.new('cot', me); bpy.context.scene.collection.objects.link(cot)


def cot_color(nt, o):
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0], sep.inputs[0])
    pos = P.position(nt)
    canvas = P.mix(nt, (0.10, 0.11, 0.07, 1), (0.14, 0.14, 0.09, 1), P.noise(nt, 300, 2, 0.5, coord=pos))
    stain = P.ramp(nt, P.noise(nt, 6, 5, 0.6, coord=pos), [(0.45, (1, 1, 1)), (0.7, (0.6, 0.55, 0.45))])
    canvas = P.mix(nt, canvas, stain, 1.0, 'MULTIPLY')
    metal = P.mix(nt, (0.35, 0.35, 0.34, 1), (0.22, 0.22, 0.21, 1), P.noise(nt, 40, 3, 0.5, coord=pos))
    return P.mix(nt, canvas, metal, P.math_node(nt, 'GREATER_THAN', sep.outputs['X'], 0.6))


P.bake_emit([cot], cot_color, os.path.join(TEX, 'cot.png'), 256, uv_out='UVMap')
V.assign_material(cot, V.pbr_material('miro_cot', base=os.path.join(TEX, 'cot.png'), rough_value=0.7))
cot.data.materials[0].use_backface_culling = False

# ---------------------------------------------------------------- export
for o in meshes:
    for g in list(o.vertex_groups):
        if g.name not in rig.data.bones:
            o.vertex_groups.remove(g)
    V.limit_weights(o, 4)
    for an in ('sharp_edge', 'sharp_face'):
        if an in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[an])
skinned = V.join([body, eyes, teeth, brows, lashes, hair], 'miro_body')
clothes = V.join([shirt, pants, boots], 'miro_clothes')
tri = {o.name: H.tris(o) for o in (skinned, clothes, cot)}
print('[miro] final tris', tri, sum(tri.values()))
json.dump(dict(face=dict(target=list(EYE_MID + Vector((0.0, -0.03, 0.0))), dir=[0.55, -0.25, 1.0], dist=0.6),
               hands=[dict(target=list(HAND_R), dir=[-0.3, -0.5, 1.0], dist=0.5)], turntable_yaw0=90),
          open(os.path.join(B, 'miro_views.json'), 'w'))
V.save_blend('miro_final')
raw = os.path.join(B, 'miro_raw.glb')
bpy.ops.object.select_all(action='DESELECT')
for o in (skinned, clothes, cot, rig):
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                          export_skins=True, export_animations=False, export_def_bones=False, export_morph=False,
                          export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT',
                          export_image_format='AUTO', export_extras=False, export_rest_position_armature=True)
print('[miro] raw', os.path.getsize(raw))
rm = H.rigmap('miro.glb', rig, 1.72, extra=dict(
    rest_pose='CORPSE POSE is the bind pose: lying on the back on the cot, right hand on the chest, eyes open, mouth slightly open',
    rest_height_m_note='1.72 m standing height of the character; the posed model lies along -Z..+Z (head towards -Z in glTF)',
    triangles=tri, nodes={'miro_body': 'skin, eyes, teeth, brows, lashes, hair', 'miro_clothes': 'shirt, trousers, boots',
                          'cot': 'static camp cot (not skinned), canvas top at y=%.2f m' % COT_TOP},
    notes='Static use: just place the file (bind pose = corpse). The skeleton is kept for small runtime tweaks (head/arm).'))
json.dump(rm, open(os.path.join(OUT, 'miro.rig.json'), 'w'), indent=2, ensure_ascii=False)
print('[miro] done')
