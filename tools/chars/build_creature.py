"""Build public/models/creature.glb  (blender -b -P build_creature.py)

Zilá's creature (CHARACTERS.md §6): MPFB human with Zilá's identity, elongated limbs, 3-bone neck for the
permanent backward fold, rotten nightgown, white wet hair cards half tied by a black scarf, rosary, long dark
broken nails, left leg shorter.  Default pose stored in the file = head folded back.
"""
import bpy, bmesh, sys, os, math, random, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzlib as V, vzparts as P
from zila_common import zila_spec
from mathutils import Vector, Matrix

B = V.BUILD
TEX = os.path.join(B, 'creature'); os.makedirs(TEX, exist_ok=True)
PY = 'python3'
STAGE = os.environ.get('VZ_STAGE', 'all')


def tex(*a):
    subprocess.run([PY, '-I', os.path.join(V.HERE, 'textex.py'), *a], check=True)


# ------------------------------------------------------------------ 1. base human
spec = zila_spec(game=True, mouth_open=0.35, clothes=['toigo_shift_dress/toigo_shift_dress.mhclo',
                                                    'mindfront_nails_03_long/mindfront_nails_03_long.mhclo'])
spec['height'] = 1.86
parts = V.build_human(spec)
rig = parts['rig']; body = parts['body']
objs = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
def find(sub):
    return [o for o in bpy.data.objects if o.type == 'MESH' and sub in o.name][0]
gown = find('dress'); nails = find('nails'); eyes = find('high-poly'); teeth = find('teeth')
brows = find('eyebrow'); lashes = find('eyelash')
for o in [body, gown, nails, eyes, teeth, brows, lashes]:
    V.finalize_mesh(o)
rig.name = 'creature_rig'; rig.data.name = 'creature_rig'

# ------------------------------------------------------------------ 2. proportions (CHARACTERS.md §6 Anatomia)
fac = {'spine_01': 1.18, 'spine_02': 1.18, 'spine_03': 1.12, 'neck_01': 1.35,
       'upperarm_l': 1.15, 'upperarm_r': 1.15, 'lowerarm_l': 1.20, 'lowerarm_r': 1.20,
       'hand_l': 1.15, 'hand_r': 1.15,
       'thigh_l': 0.975, 'calf_l': 0.975}
for s in 'lr':
    for f in ('index', 'middle', 'ring', 'pinky'):
        for i in (1, 2, 3):
            fac['%s_0%d_%s' % (f, i, s)] = 1.25
    for i in (1, 2, 3):
        fac['thumb_0%d_%s' % (i, s)] = 1.18
P.elongate(rig, fac)

# 3-bone neck so the head can fold back ~170 deg without collapsing
P.split_bone(rig, 'neck_01', 3, ['neck_01', 'neck_02', 'neck_03'])

# ------------------------------------------------------------------ 3. nightgown: lengthen to mid-shin, flare, then trim body
pel = rig.matrix_world @ rig.data.bones['pelvis'].head_local
zc = pel.z - 0.12
for v in gown.data.vertices:
    p = v.co
    if p.z < zc:
        t = (zc - p.z)
        p.z = zc - t * 1.38
        k = 1.0 + 0.22 * min(1.0, t / 0.45)
        p.x = p.x * k
        p.y = pel.y + (p.y - pel.y) * k
gown.data.update()
V.hide_under_cloth(body, [gown], max_dist=0.06, keep_groups=['head', 'neck_01', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'], keep_thresh=0.5)

lo, hi = P.bbox_eval([body])
print('[creature] rest height %.3f' % (hi.z - lo.z))
V.save_blend('creature_stage1')

# ------------------------------------------------------------------ 4. head frame helpers
def head_frame():
    b = rig.data.bones['head']
    M = rig.matrix_world @ b.matrix_local
    H = M.translation.copy(); Y = M.to_3x3().col[1].normalized()
    C = H + Y * b.length * 0.42 + Vector((0, 0.012, 0))
    return C, Y


C, HY = head_frame()


def head_dir(p):
    d = (p - C).normalized()
    return -d.y, d.z, d.x   # forward, up, side(+x = character left)


def edge_u(f):
    return -0.07 + 0.42 * f      # scarf lower edge (in head-direction space)


def scarf_cover(p):
    f, u, s = head_dir(p)
    return u > edge_u(f)


# ------------------------------------------------------------------ 5. scarf (black rotten lenço): sphere shrink-wrapped to the skull
# shell of the scalp faces of the body (follows the skull exactly), puffed where hair is tied underneath
scarf = P.shell_from_faces(body, lambda f, c: scarf_cover(c) and (c - C).length < 0.2, 'scarf', 0.0)
for m_ in list(scarf.modifiers):
    scarf.modifiers.remove(m_)
for vg in list(scarf.vertex_groups):
    scarf.vertex_groups.remove(vg)
scarf.data.shape_keys and scarf.shape_key_clear()
bm_ = bmesh.new(); bm_.from_mesh(scarf.data)
bm_.normal_update()
mw_ = scarf.matrix_world
bnd = {v for e in bm_.edges if e.is_boundary for v in e.verts}
for v in bm_.verts:
    p_ = mw_ @ v.co
    f, u, sd = head_dir(p_)
    d = (p_ - C).normalized()
    bun = math.exp(-((f + 0.75) ** 2 + (u - 0.05) ** 2) / 0.18)
    edge = max(0.0, min(1.0, (u - edge_u(f)) / 0.22))
    off = 0.0015 if v in bnd else 0.004 + edge * (0.004 + 0.034 * bun + 0.004 * max(0.0, u))
    v.co += v.normal * off * 0.4 + d * off * 0.6
for _ in range(3):
    bmesh.ops.smooth_vert(bm_, verts=[v for v in bm_.verts if v not in bnd], factor=0.5,
                          use_axis_x=True, use_axis_y=True, use_axis_z=True)
# fabric fold along the rim: extrude the boundary slightly outward/up so the edge reads as a rolled hem
bm_.to_mesh(scarf.data); bm_.free()
sol = scarf.modifiers.new('solid', 'SOLIDIFY'); sol.thickness = 0.005; sol.offset = 1.0; sol.use_rim = True
with bpy.context.temp_override(object=scarf, active_object=scarf):
    bpy.ops.object.modifier_apply(modifier='solid')
for p_ in scarf.data.polygons:
    p_.use_smooth = True
nape = C + Vector((0.0, 0.105, -0.075))
bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.03, location=nape)
knot = bpy.context.active_object; knot.name = 'scarf_knot'; knot.scale = (1.35, 0.85, 0.8)
bpy.ops.object.transform_apply(scale=True)
tails = []
for side in (-1, 1):
    pts = [nape + Vector((0.018 * side, 0.015, -0.01))]
    for i in range(6):
        pts.append(pts[-1] + Vector((0.010 * side + 0.004 * math.sin(i * 1.7), 0.010, -0.034)))
    tails.append(P.build_cards([pts], [0.05], 1, 'scarf_tail', nape - Vector((0, 0.3, 0)), rnd=random.Random(side + 5),
                               flat_normal_fn=lambda p: Vector((0, 1, 0))))


def planar_uv(o, scale=3.0):
    me = o.data
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    mw = o.matrix_world
    for p_ in me.polygons:
        for li in p_.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co - C
            uv.data[li].uv = (0.5 + (co.x + 0.6 * co.y) * scale, 0.5 + co.z * scale)


planar_uv(scarf); planar_uv(knot)
for o in [scarf, knot] + tails:
    o.data.uv_layers[0].name = 'UVMap'
    P.skin_rigid(o, rig, 'head')
scarf = V.join([scarf, knot] + tails, 'scarf')

# ------------------------------------------------------------------ 6. hair bones + white wet hair cards
P.add_chain(rig, ['hair_l_01', 'hair_l_02', 'hair_l_03'], 'head', C + Vector((0.075, 0.06, -0.06)), (0.15, 0.25, -1), 0.17)
P.add_chain(rig, ['hair_r_01', 'hair_r_02', 'hair_r_03'], 'head', C + Vector((-0.07, 0.07, -0.06)), (-0.1, 0.3, -1), 0.15)
P.add_chain(rig, ['hair_b_01', 'hair_b_02', 'hair_b_03'], 'head', C + Vector((0.0, 0.10, -0.06)), (0, 0.25, -1), 0.17)
collide = P.bvh_of([body, gown, scarf])
rnd = random.Random(7)


def root_ok(poly, c, n):
    f, u, s = head_dir(c)
    if (c - C).length > 0.16:
        return False
    if scarf_cover(c):
        return False
    # loose hair: from under the scarf at the back and sides (more on the left side = "metade solta")
    return f < 0.3 and edge_u(f) - 0.10 < u < edge_u(f) + 0.01


roots = P.sample_surface(body, root_ok, 330, seed=3)
strands = []; widths = []
for p, n in roots:
    f, u, s = head_dir(p)
    side_bias = 1.0 if s > 0 else 0.62     # left side: more and longer hair
    if s < 0 and rnd.random() > 0.65:
        continue
    L = rnd.uniform(0.42, 0.72) * side_bias
    pts = P.grow_strand(p, n, L, 9 if L < 0.5 else 11, collide, lift=0.35, stiff=0.55, wave=0.006, rnd=rnd, push=0.008,
                        bias=Vector((s * 0.15, 0.2, 0)))
    strands.append(pts); widths.append(rnd.uniform(0.009, 0.018))
# a few strands escaping from the front edge of the scarf (frame the face, fall over the shoulders)
for k in range(14):
    sd = 1 if k % 3 else -1
    p0 = C + Vector((sd * rnd.uniform(0.055, 0.075), rnd.uniform(-0.03, 0.03), rnd.uniform(-0.01, 0.03)))
    loc, nrm, i, d = collide.find_nearest(p0)
    pts = P.grow_strand(loc + nrm * 0.004, nrm, rnd.uniform(0.3, 0.5), 10, collide, lift=0.2, stiff=0.5, wave=0.01, rnd=rnd, push=0.008)
    strands.append(pts); widths.append(rnd.uniform(0.010, 0.02))
hair = P.build_cards(strands, widths, 8, 'hair', C, rnd=rnd, twist=0.5)
P.attach(hair, rig)
P.weight_chain_by_distance(hair, rig, ['hair_l_01', 'hair_l_02', 'hair_l_03'], 'head')
# re-weight per nearest chain: use all three chains
for vg in list(hair.vertex_groups):
    hair.vertex_groups.remove(vg)
chains = [['hair_l_01', 'hair_l_02', 'hair_l_03'], ['hair_r_01', 'hair_r_02', 'hair_r_03'], ['hair_b_01', 'hair_b_02', 'hair_b_03']]
segs = []
for ch in chains:
    for n in ch:
        b = rig.data.bones[n]; segs.append((n, b.head_local.copy(), b.tail_local.copy()))
gh = {n: hair.vertex_groups.new(name=n) for n in ['head'] + [x for ch in chains for x in ch]}
for v in hair.data.vertices:
    p = v.co
    ds = []
    for n, h, t in segs:
        ax = t - h; u = max(0.0, min(1.0, (p - h).dot(ax) / ax.length_squared))
        ds.append(((h + ax * u - p).length, n, u))
    ds.sort(key=lambda x: x[0])
    d0, n0, u0 = ds[0]
    dist_root = min((p - (C + Vector((0, 0.06, -0.05)))).length, 1.0)
    if p.z > C.z - 0.08:       # still on the head
        gh['head'].add([v.index], 1.0, 'REPLACE'); continue
    a = min(1.0, max(0.0, (C.z - 0.08 - p.z) / 0.10))
    gh['head'].add([v.index], 1 - a, 'REPLACE')
    gh[n0].add([v.index], a, 'REPLACE')

# ------------------------------------------------------------------ 7. rosary (lágrima-de-nossa-senhora seeds) + cross
neck = rig.matrix_world @ rig.data.bones['neck_01'].head_local
P.add_chain(rig, ['rosary'], 'spine_03', neck + Vector((0, -0.07, -0.05)), (0, -0.15, -1), 0.16)
bm_ = bmesh.new()
nb = 30
pts = []
for i in range(nb):
    a = 2 * math.pi * i / nb
    x = math.sin(a) * 0.075; y = -math.cos(a) * 0.065 + 0.005
    drop = max(0.0, -math.cos(a)) ** 2.2 * 0.20
    pts.append(neck + Vector((x, y - 0.03 * max(0, -math.cos(a)), -0.035 - drop)))
for p in pts:
    r = bmesh.ops.create_icosphere(bm_, subdivisions=0, radius=0.0062)
    for v in r['verts']:
        v.co = Vector((v.co.x, v.co.y, v.co.z * 1.25)) + p
low = min(pts, key=lambda p: p.z)
for dims, off in (((0.008, 0.006, 0.05), (0, 0, -0.035)), ((0.032, 0.006, 0.008), (0, 0, -0.025))):
    r = bmesh.ops.create_cube(bm_, size=1.0)
    for v in r['verts']:
        v.co = Vector((v.co.x * dims[0], v.co.y * dims[1], v.co.z * dims[2])) + low + Vector(off)
me = bpy.data.meshes.new('rosary'); bm_.to_mesh(me); bm_.free()
rosary = bpy.data.objects.new('rosary', me); bpy.context.scene.collection.objects.link(rosary)
P.attach(rosary, rig)
gr = rosary.vertex_groups.new(name='rosary'); gs = rosary.vertex_groups.new(name='spine_03'); gn = rosary.vertex_groups.new(name='neck_01')
for v in rosary.data.vertices:
    dz = neck.z - 0.035 - v.co.z
    a = max(0.0, min(1.0, (dz - 0.03) / 0.08))
    if v.co.y > neck.y - 0.01:
        gn.add([v.index], 1.0, 'REPLACE')
    else:
        gs.add([v.index], 1 - a, 'REPLACE'); gr.add([v.index], a, 'REPLACE')

V.save_blend('creature_stage2')

# STAGE3
# ------------------------------------------------------------------ 8. clean-up + budgets
U = V.MPFB_USER
# eyes: drop the transparent cornea shell (UV island at the bottom-right of the MH eye atlas); the eyeball
# itself gets a very low roughness so it still reads wet.
def drop_faces_by_uv(o, test):
    uv = o.data.uv_layers[0].data
    bm_ = bmesh.new(); bm_.from_mesh(o.data)
    lay = bm_.loops.layers.uv[0]
    kill = []
    for f in bm_.faces:
        c = sum((l[lay].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
        if test(c):
            kill.append(f)
    bmesh.ops.delete(bm_, geom=kill, context='FACES')
    bm_.to_mesh(o.data); bm_.free()
drop_faces_by_uv(eyes, lambda c: (c - Vector((0.935, 0.065))).length < 0.075)
# teeth: an old woman's teeth, a few missing
tp = P.loose_parts(teeth)
tp.sort(key=lambda comp: len(comp))
rr = random.Random(11)
centers = []
for comp in tp:
    cc = sum((teeth.data.vertices[i].co for i in comp), Vector()) / len(comp)
    centers.append((cc, comp))
small = [c for c in centers if len(c[1]) < 200]
missing = set()
for cc, comp in small:
    if rr.random() < 0.18 and abs(cc.x) > 0.008:
        missing.update(comp)
V.delete_verts(teeth, lambda v: v.index in missing)

def tris(o):
    return V.tri_count(o, evaluated=False)

budget = {body: 8300, gown: 1500, teeth: 300, eyes: 360, nails: 300}
print('[creature] body tris before decimation', tris(body))
body_hi = body.copy(); body_hi.data = body.data.copy(); body_hi.name = 'body_hi'
bpy.context.scene.collection.objects.link(body_hi)
for m_ in list(body_hi.modifiers):
    body_hi.modifiers.remove(m_)
# graded protection: face > hands > feet > rest, so the collapse spends its budget on the limbs/torso first
pg = body.vertex_groups.new(name='protect')
wh = V.group_weight_lookup(body, ['head'])
wn = V.group_weight_lookup(body, ['neck_03', 'neck_02'])
hand_bones = [b.name for b in rig.data.bones if b.name.startswith(('hand_', 'index', 'middle', 'ring', 'pinky', 'thumb'))]
wha = V.group_weight_lookup(body, hand_bones)
wf = V.group_weight_lookup(body, ['foot_l', 'foot_r', 'ball_l', 'ball_r'])
for v in body.data.vertices:
    i = v.index
    w = max(min(1.0, wh[i]) * 0.55, min(1.0, wha[i]) * 0.45, min(1.0, wf[i]) * 0.2, min(1.0, wn[i]) * 0.2, 0.0)
    pg.add([i], w, 'REPLACE')
for o, t in budget.items():
    n = tris(o)
    if n > t:
        if o is body:
            V.decimate(o, t / n, sym=True)   # uniform: weighted collapse tears the limbs
        else:
            V.decimate(o, t / n, sym=(o is not teeth))
for o in [body, gown, teeth, eyes, nails, brows, lashes, scarf, hair, rosary]:
    print('[creature] tris %-28s %d' % (o.name, tris(o)))

# ------------------------------------------------------------------ 9. textures
tex('grade', os.path.join(U, 'skins/old_african_female/old_darkskinned_female_diffuse.png'), os.path.join(TEX, 'skin_src'),
    json.dumps(dict(sat=0.45, val=0.82, hue_shift=0.02, gamma=1.1, pallor=0.55, pallor_col=[0.36, 0.39, 0.41],
                    marble=0.3, detail=1.6, base_rough=0.68, dehair=True)))
tex('eye', os.path.join(U, 'eyes/materials/brown_eye.png'), os.path.join(TEX, 'eyes.png'),
    json.dumps(dict(milky=0.72, sclera=[0.60, 0.58, 0.50], cloud=[0.40, 0.43, 0.44], size=256)))
tex('recolor', os.path.join(U, 'teeth/teeth_base/teeth.png'), os.path.join(TEX, 'teeth.png'),
    json.dumps(dict(sat=0.5, val=0.72, tint=[1.0, 0.92, 0.75], size=256)))
tex('recolor', os.path.join(U, 'eyebrows/eyebrow010/eyebrow010.png'), os.path.join(TEX, 'brows.png'),
    json.dumps(dict(sat=0.0, val=0.0, lift=0.62, alpha_mul=0.55, size=256)))
tex('recolor', os.path.join(U, 'eyelashes/eyelashes02/eyelashes02.png'), os.path.join(TEX, 'lashes.png'),
    json.dumps(dict(sat=0.0, val=0.0, lift=0.18, alpha_mul=0.5, size=256)))
tex('recolor', os.path.join(U, 'clothes/mindfront_nails_03_long/Nails_03.png'), os.path.join(TEX, 'nails.png'),
    json.dumps(dict(sat=0.25, val=0.28, tint=[0.85, 0.8, 0.7], size=256)))
tex('hair', os.path.join(TEX, 'hair.png'), json.dumps(dict(color=[0.78, 0.77, 0.72], size=[512, 1024], cols=8, seed=5,
                                                             wet=1.0, root_dark=0.1, density=0.9)))

# skin: re-layout UVs (body below the gown is gone -> more texels for the face), bake in mud and wet slime
body_uv = body.data.uv_layers[0].name
V.make_vgroup_from_bones(body, 'faceuv', ['head'], 0.95)
src_uv, _ = P.uv_repack(body, scale_groups=None, margin=0.006)
body.data.uv_layers.active = body.data.uv_layers[body_uv]


def skin_color(nt, o):
    t = P.tex_node(nt, os.path.join(TEX, 'skin_src_base.png'), body_uv)
    pos = P.position(nt)
    z = P.sep_z(nt, pos)
    n1 = P.noise(nt, 5.0, 6, 0.6, coord=pos)
    n2 = P.noise(nt, 18.0, 4, 0.5, coord=pos)
    # dried clay crust (ochre-grey), heavier low on the body and in patches
    lowz = P.math_node(nt, 'SUBTRACT', 1.0, P.math_node(nt, 'MULTIPLY', z, 1.6), clamp=True)
    crust = P.math_node(nt, 'ADD', P.math_node(nt, 'MULTIPLY', lowz, 0.5), P.math_node(nt, 'MULTIPLY', n1, 0.7))
    crust = P.ramp(nt, crust, [(0.55, (0, 0, 0)), (0.75, (1, 1, 1))])
    c1 = P.mix(nt, t.outputs['Color'], (0.30, 0.27, 0.22, 1), crust)
    # dark green slime
    slime = P.ramp(nt, n2, [(0.62, (0, 0, 0)), (0.72, (1, 1, 1))])
    return P.mix(nt, c1, (0.07, 0.085, 0.05, 1), P.math_node(nt, 'MULTIPLY', slime, 0.65))


def skin_rough(nt, o):
    t = P.tex_node(nt, os.path.join(TEX, 'skin_src_rough.png'), body_uv, noncolor=True)
    pos = P.position(nt)
    n2 = P.noise(nt, 18.0, 4, 0.5, coord=pos)
    slime = P.ramp(nt, n2, [(0.6, (0, 0, 0)), (0.72, (1, 1, 1))])
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sep.inputs[0])
    r = P.math_node(nt, 'ADD', sep.outputs['Green'], 0.08)
    r = P.mix(nt, r, 0.22, slime)
    comb = nt.nodes.new('ShaderNodeCombineColor')
    nt.links.new(r, comb.inputs['Green']); comb.inputs['Red'].default_value = 1
    return comb.outputs[0]


def skin_normal(nt, o):
    return P.tex_node(nt, os.path.join(TEX, 'skin_src_normal.png'), body_uv, noncolor=True).outputs['Color']


P.bake_emit([body], skin_color, os.path.join(TEX, 'skin_base.png'), 1024, uv_out='pack')
P.bake_emit([body], skin_rough, os.path.join(TEX, 'skin_rough.png'), 1024, uv_out='pack', noncolor=True)
P.bake_normal_hilo(body_hi, body, os.path.join(TEX, 'skin_normal.png'), 1024, lo_uv='pack',
                   hi_normal_tex=os.path.join(TEX, 'skin_src_normal.png'), hi_uv=body_uv, extrusion=0.02, ray=0.05)
bpy.data.objects.remove(body_hi, do_unlink=True)
# switch body to the packed UV only
for nm in [l.name for l in body.data.uv_layers if l.name != 'pack']:
    body.data.uv_layers.remove(body.data.uv_layers[nm])
body.data.uv_layers['pack'].name = 'UVMap'

gown_uv = gown.data.uv_layers[0].name


def gown_color(nt, o):
    pos = P.position(nt); z = P.sep_z(nt, pos)
    weave = P.noise(nt, 900.0, 2, 0.4, coord=pos)
    n1 = P.noise(nt, 3.5, 6, 0.65, coord=pos)
    n2 = P.noise(nt, 11.0, 5, 0.6, coord=pos)
    base = P.mix(nt, (0.40, 0.38, 0.31, 1), (0.33, 0.31, 0.25, 1), weave)
    # olive slime almost everywhere, ochre mud rising from the hem; white survives only in patches
    olive = P.ramp(nt, P.math_node(nt, 'ADD', n1, P.math_node(nt, 'MULTIPLY', z, -0.18)), [(0.12, (0, 0, 0)), (0.36, (1, 1, 1))])
    c = P.mix(nt, base, (0.13, 0.14, 0.07, 1), P.math_node(nt, 'MULTIPLY', olive, 0.92))
    mud = P.ramp(nt, P.math_node(nt, 'ADD', P.math_node(nt, 'MULTIPLY', z, -1.1), P.math_node(nt, 'MULTIPLY', n2, 0.6)),
                 [(-0.75, (0, 0, 0)), (-0.35, (1, 1, 1))])
    c = P.mix(nt, c, (0.27, 0.19, 0.10, 1), mud)
    grime = P.ramp(nt, n2, [(0.3, (0.75, 0.75, 0.75)), (0.7, (1, 1, 1))])
    return P.mix(nt, c, grime, 1.0, 'MULTIPLY')


def gown_alpha(nt, o):
    pos = P.position(nt); z = P.sep_z(nt, pos)
    n = P.noise(nt, 9.0, 5, 0.7, coord=pos)
    # rot holes, more towards the torn hem
    hem = P.math_node(nt, 'MULTIPLY', P.math_node(nt, 'SUBTRACT', 0.75, z, clamp=True), 1.3)
    v = P.math_node(nt, 'ADD', n, hem)
    return P.ramp(nt, v, [(0.80, (1, 1, 1)), (0.84, (0, 0, 0))])


def gown_rough(nt, o):
    pos = P.position(nt)
    n1 = P.noise(nt, 3.5, 6, 0.65, coord=pos)
    r = P.ramp(nt, n1, [(0.3, (1, 0.85, 0)), (0.55, (1, 0.45, 0))])
    return r


P.bake_emit([gown], gown_color, os.path.join(TEX, 'gown_rgb.png'), 1024, uv_out=gown_uv)
P.bake_emit([gown], gown_alpha, os.path.join(TEX, 'gown_alpha.png'), 1024, uv_out=gown_uv, noncolor=True)
P.bake_emit([gown], gown_rough, os.path.join(TEX, 'gown_rough.png'), 512, uv_out=gown_uv, noncolor=True)
subprocess.run([PY, '-I', '-c', '''
import sys
from PIL import Image
a=Image.open(sys.argv[1]).convert("RGB"); m=Image.open(sys.argv[2]).convert("L")
a.putalpha(m); a.save(sys.argv[3])''', os.path.join(TEX, 'gown_rgb.png'), os.path.join(TEX, 'gown_alpha.png'), os.path.join(TEX, 'gown_base.png')], check=True)


def scarf_color(nt, o):
    pos = P.position(nt)
    n = P.noise(nt, 40.0, 5, 0.6, coord=pos); w = P.noise(nt, 600.0, 2, 0.5, coord=pos)
    c = P.mix(nt, (0.035, 0.033, 0.03, 1), (0.10, 0.09, 0.07, 1), P.ramp(nt, n, [(0.45, (0, 0, 0)), (0.8, (1, 1, 1))]))
    c = P.mix(nt, c, (0.07, 0.08, 0.045, 1), P.ramp(nt, w, [(0.4, (0, 0, 0)), (0.9, (0.5, 0.5, 0.5))]))
    return c


P.bake_emit([scarf], scarf_color, os.path.join(TEX, 'scarf_base.png'), 512, uv_out='UVMap')

# ------------------------------------------------------------------ 10. materials
skin = V.pbr_material('creature_skin', base=os.path.join(TEX, 'skin_base.png'), normal=os.path.join(TEX, 'skin_normal.png'),
                      rough=os.path.join(TEX, 'skin_rough.png'), sss=0.06, normal_strength=1.0)
V.assign_material(body, skin)
V.assign_material(gown, V.pbr_material('creature_gown', base=os.path.join(TEX, 'gown_base.png'), rough=os.path.join(TEX, 'gown_rough.png'),
                                       alpha_from_base=True, blend='CLIP'))
V.assign_material(eyes, V.pbr_material('creature_eyes', base=os.path.join(TEX, 'eyes.png'), rough_value=0.06, spec=0.7))
V.assign_material(teeth, V.pbr_material('creature_teeth', base=os.path.join(TEX, 'teeth.png'), rough_value=0.35))
V.assign_material(nails, V.pbr_material('creature_nails', base=os.path.join(TEX, 'nails.png'), rough_value=0.45))
V.assign_material(brows, V.pbr_material('creature_brows', base=os.path.join(TEX, 'brows.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
V.assign_material(lashes, V.pbr_material('creature_lashes', base=os.path.join(TEX, 'lashes.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
V.assign_material(scarf, V.pbr_material('creature_scarf', base=os.path.join(TEX, 'scarf_base.png'), rough_value=0.82))
V.assign_material(hair, V.pbr_material('creature_hair', base=os.path.join(TEX, 'hair.png'), alpha_from_base=True, blend='CLIP', rough_value=0.32, spec=0.6))
V.assign_material(rosary, V.pbr_material('creature_rosary', color=(0.20, 0.16, 0.13, 1), rough_value=0.45))
for o in (scarf, hair, gown):
    o.data.materials[0].use_backface_culling = False
V.save_blend('creature_stage3')
# STAGE4
