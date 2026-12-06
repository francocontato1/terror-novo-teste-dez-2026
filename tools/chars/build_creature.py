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
V.hide_under_cloth(body, [gown], max_dist=0.05)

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
bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.14, location=C)
scarf = bpy.context.active_object; scarf.name = 'scarf'
sw = scarf.modifiers.new('sw', 'SHRINKWRAP'); sw.target = body; sw.wrap_method = 'NEAREST_SURFACEPOINT'; sw.offset = 0.009
with bpy.context.temp_override(object=scarf, active_object=scarf):
    bpy.ops.object.modifier_apply(modifier='sw')
bm_ = bmesh.new(); bm_.from_mesh(scarf.data)
kill = [fc for fc in bm_.faces if not all(scarf_cover(v.co) for v in fc.verts)]
bmesh.ops.delete(bm_, geom=kill, context='FACES')
bmesh.ops.delete(bm_, geom=[v for v in bm_.verts if not v.link_faces], context='VERTS')
for v in bm_.verts:
    f, u, sd = head_dir(v.co)
    d = (v.co - C).normalized()
    # hair tied underneath: bulk at the back of the crown (bun), soft volume elsewhere
    bun = math.exp(-((f + 0.75) ** 2 + (u - 0.05) ** 2) / 0.18)
    v.co += d * (0.006 + 0.045 * bun + 0.008 * max(0.0, u))
for _ in range(4):
    bmesh.ops.smooth_vert(bm_, verts=bm_.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm_.to_mesh(scarf.data); bm_.free()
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


roots = P.sample_surface(body, root_ok, 260, seed=3)
strands = []; widths = []
for p, n in roots:
    f, u, s = head_dir(p)
    side_bias = 1.0 if s > 0 else 0.62     # left side: more and longer hair
    if s < 0 and rnd.random() > 0.65:
        continue
    L = rnd.uniform(0.42, 0.72) * side_bias
    pts = P.grow_strand(p, n, L, 12, collide, lift=0.35, stiff=0.55, wave=0.006, rnd=rnd, push=0.008,
                        bias=Vector((s * 0.15, 0.2, 0)))
    strands.append(pts); widths.append(rnd.uniform(0.016, 0.032))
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
nb = 46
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
