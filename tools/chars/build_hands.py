"""Build public/models/hands.glb - Marta's first-person forearms + hands (CHARACTERS.md §1).

Camera space: origin = eye, glTF -Z forward, +Y up, +X right.  Two variants that share the skeleton and the
hand skin mesh:
  arms_bare     = hands + bare forearms (short scrub sleeves are above the frame)
  arms_sweater  = hands + grey hoodie sleeves with ribbed cuffs
Right hand: power grip around a 38 mm flashlight barrel ('flashlight_socket' empty at the grip, -Z = beam).
Left hand: relaxed / reaching.  Fingers are rigged (lowerarm -> hand -> 3 phalanges x 5).
blender -b -P build_hands.py
"""
import bpy, bmesh, sys, os, math, random, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzlib as V, vzparts as P
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

B = V.BUILD
TEX = os.path.join(B, 'hands'); os.makedirs(TEX, exist_ok=True)
OUT = os.path.join(V.REPO, 'public', 'models'); os.makedirs(OUT, exist_ok=True)
PY = 'python3'
LAB = os.environ.get('VZ_LAB')            # if set: only build + lab render to this prefix
GRIP_R = 0.019                            # flashlight barrel radius (38 mm)
FING = ['index', 'middle', 'ring', 'pinky']


def tex(*a):
    subprocess.run([PY, '-I', os.path.join(V.HERE, 'textex.py'), *a], check=True)


MARTA = dict(name='marta', height=1.66,
             phenotype={"gender": 0.0, "age": 0.61, "muscle": 0.5, "weight": 0.48, "proportions": 0.6, "height": 0.45,
                        "cupsize": 0.4, "firmness": 0.5, "race": {"african": 0.38, "caucasian": 0.57, "asian": 0.05}},
             targets=[], eyes='', eyebrows='', eyelashes='', teeth='',
             clothes=['mindfront_nails_01_short/mindfront_nails_01_short.mhclo'])

parts = V.build_human(MARTA)
rig = parts['rig']; body = parts['body']
nails = [o for o in bpy.data.objects if o.type == 'MESH' and 'nails' in o.name][0]
for o in (body, nails):
    V.finalize_mesh(o)
body.name = 'skin'; nails.name = 'nails'

# ------------------------------------------------------------------ geometry of the shot
hb = rig.data.bones['head']
E = rig.matrix_world @ (hb.head_local + Vector((0, -0.085, 0.075)))      # eye point
F = Vector((0, -1, 0)); RGT = Vector((-1, 0, 0)); UP = Vector((0, 0, 1))  # character faces -Y; its right is -X


def bone_local_vec(name, v_world):
    return (rig.matrix_world.to_3x3() @ rig.data.bones[name].matrix_local.to_3x3()).inverted() @ v_world


def frame_from(a_w, n_w):
    """orthonormal frame with x=a, z ~ n"""
    a = a_w.normalized(); n = (n_w - a * n_w.dot(a)).normalized(); y = n.cross(a)
    return Matrix((a, y, n)).transposed()


bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for s in 'lr':
    rig.data.edit_bones['lowerarm_' + s].use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')
P.reset_pose(rig)


def hand_rest_frame(s):
    """rest-space hand frame: a = pinky->index knuckle axis (oblique), n = palm normal (out of the palm), origin = wrist"""
    bn = rig.data.bones
    idx = rig.matrix_world @ bn['index_01_' + s].head_local; pk = rig.matrix_world @ bn['pinky_01_' + s].head_local
    Mh = rig.matrix_world @ bn['hand_' + s].matrix_local
    n = Mh.to_3x3().col[2].normalized()
    a = (idx - pk).normalized()
    y = Mh.to_3x3().col[1].normalized()
    return Mh, a, n, y, idx, pk, rig.matrix_world @ bn['middle_01_' + s].head_local


def place_arm(s, hand_R_world, wrist_w, forearm_dir):
    """Disconnected lowerarm: put its head at wrist - dir*len, aligned to dir with the hand's roll, then the hand."""
    pl = rig.pose.bones['lowerarm_' + s]; ph = rig.pose.bones['hand_' + s]
    Mh_rest = rig.matrix_world @ rig.data.bones['hand_' + s].matrix_local
    Ml_rest = rig.matrix_world @ rig.data.bones['lowerarm_' + s].matrix_local
    # rest relation hand vs forearm -> keep the forearm twist consistent with the hand orientation
    Rrel = Ml_rest.to_3x3().inverted() @ Mh_rest.to_3x3()
    Rl = hand_R_world @ Rrel.inverted()
    # then swing it so its Y axis is the requested forearm direction (minimal rotation)
    q = Rl.col[1].normalized().rotation_difference(forearm_dir.normalized())
    Rl = q.to_matrix() @ Rl
    forearm_len = rig.data.bones['lowerarm_' + s].length
    elbow = wrist_w - forearm_dir.normalized() * forearm_len
    P.aim(rig, 'upperarm_' + s, elbow - P.world_matrix(rig, 'upperarm_' + s).translation)
    pl.matrix = rig.matrix_world.inverted() @ (Matrix.Translation(elbow) @ Rl.to_4x4())
    P.upd()
    # hand: rotation as requested, its head follows the forearm tail
    Mt = P.world_matrix(rig, 'lowerarm_' + s)
    tail = Mt @ Vector((0, rig.data.bones['lowerarm_' + s].length, 0))
    ph.matrix = rig.matrix_world.inverted() @ (Matrix.Translation(tail) @ hand_R_world.to_4x4())
    P.upd()


# ---- grips are built in the REST pose (hand-local), then the whole hand is turned rigidly into place
def dist_axis_f(c, ax):
    def f(p):
        v = p - c
        return (v - ax * v.dot(ax)).length
    return f


def tail_w(name):
    M = P.world_matrix(rig, name)
    return M @ Vector((0, rig.data.bones[name].length, 0))


def close_finger(chain, dist, r, clear=(0.011, 0.010, 0.0085), max_deg=110, step=2.0):
    for bn, cl in zip(chain, clear):
        d0 = dist(tail_w(bn))
        P.rot_local(rig, bn, 'X', step); d1 = dist(tail_w(bn)); P.rot_local(rig, bn, 'X', -step)
        sgn = 1 if d1 < d0 else -1
        tot = 0
        while dist(tail_w(bn)) > r + cl and tot < max_deg:
            P.rot_local(rig, bn, 'X', sgn * step); tot += step


def bend_wrist(R_hand, toward, max_deg):
    return R_hand


# right: power grip (lab-verified): rod across the palm at the finger base, 15 deg oblique
Mh, a, n, y, idx, pk, mid = hand_rest_frame('r')
c_rest = mid + y * 0.005 + n * (GRIP_R + 0.012)
ax_rest = (Quaternion(n, math.radians(15)) @ a).normalized()
dist = dist_axis_f(c_rest, ax_rest)
for f in FING:
    close_finger(['%s_0%d_r' % (f, i) for i in (1, 2, 3)], dist, GRIP_R)
close_finger(['thumb_01_r', 'thumb_02_r', 'thumb_03_r'], dist, GRIP_R, clear=(0.016, 0.012, 0.009), max_deg=60)
beam = (F + RGT * -0.10 + UP * 0.05).normalized()             # barrel axis: forward, slightly inward
Ml = rig.matrix_world @ rig.data.bones['lowerarm_r'].matrix_local
want = (F * 0.45 + RGT * -0.42 + UP * 0.78).normalized()   # elbow below-right: forearm rises diagonally into view
best = None
for deg in range(0, 360, 5):                                   # roll of the fist about the barrel: most natural wrist
    pw = Quaternion(beam, math.radians(deg)) @ (UP if abs(beam.dot(UP)) < 0.9 else RGT)
    Rot_ = frame_from(beam, pw) @ frame_from(ax_rest, n).inverted()
    fd = (Rot_ @ Ml.to_3x3().col[1]).normalized()
    sc_ = fd.angle(want) + 0.6 * max(0.0, (Rot_ @ (-n)).dot(-RGT))    # prefer knuckles facing out/right
    if best is None or sc_ < best[0]:
        best = (sc_, Rot_, fd)
_, Rot, fa_dir = best
G = E + F * float(os.environ.get('VZ_GF', '0.36')) + RGT * 0.16 + UP * -0.125
wrist = G - Rot @ (c_rest - Mh.translation)
hand_R = Rot @ Mh.to_3x3().normalized()
ang = fa_dir.angle(want); k = min(1.0, math.radians(18) / max(ang, 1e-4))
fa_dir = (fa_dir * (1 - k) + want * k).normalized()
print('[hands] right wrist bend %.1f deg' % math.degrees(min(ang, math.radians(18))))
place_arm('r', hand_R, wrist, fa_dir)
grip_axis_w = beam; grip_c_w = G

# left: relaxed, reaching forward, palm down/in, soft finger curl
for k_, f in enumerate(FING):
    for i, ang_ in enumerate((5 + 3 * k_, 12 + 4 * k_, 8 + 3 * k_)):
        P.rot_local(rig, '%s_0%d_l' % (f, i + 1), 'X', ang_)
for i, ang_ in enumerate((4, 10, 10)):
    P.rot_local(rig, 'thumb_0%d_l' % (i + 1), 'X', ang_)
Mh, a, n, y, idx, pk, mid = hand_rest_frame('l')
fingers_w = (F * 0.75 + RGT * 0.38 + UP * 0.25).normalized()
Ml = rig.matrix_world @ rig.data.bones['lowerarm_l'].matrix_local
want = (F * 0.45 + RGT * 0.42 + UP * 0.78).normalized()
best = None
for deg in range(0, 360, 5):
    pw = Quaternion(fingers_w, math.radians(deg)) @ UP
    Rot_ = frame_from(fingers_w, pw) @ frame_from(y, n).inverted()
    fd = (Rot_ @ Ml.to_3x3().col[1]).normalized()
    palm = (Rot_ @ n)
    sc_ = fd.angle(want) + 1.2 * max(0.0, palm.dot(UP) + 0.2) + 0.8 * max(0.0, -palm.dot(RGT))  # palm down / towards centre
    if best is None or sc_ < best[0]:
        best = (sc_, Rot_, fd)
_, Rot, fa_l = best
W_l = E + F * 0.34 + RGT * -0.16 + UP * -0.155
ang = fa_l.angle(want); k = min(1.0, math.radians(28) / max(ang, 1e-4))
fa_l = (fa_l * (1 - k) + want * k).normalized()
place_arm('l', Rot @ Mh.to_3x3().normalized(), W_l, fa_l)

KEEP = {'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'} | {'%s_0%d_%s' % (f, i, s) for f in FING + ['thumb'] for i in (1, 2, 3) for s in 'lr'}

# ------------------------------------------------------------------ lab preview
def lab_render(prefix):
    import vzrender as R
    R.setup_scene((960, 540), 16)
    cam = R.camera(E, E + F, lens=15)
    cam.data.sensor_fit = 'HORIZONTAL'; cam.data.clip_start = 0.13
    R.neutral_rig(E + F * 0.4, 0.8)
    R.render(prefix + '_fp.png')
    t = G
    cam.location = t + (RGT * 0.25 + UP * 0.1 - F * 0.1); R._look(cam, t); cam.data.lens = 50; cam.data.clip_start = 0.01
    R.render(prefix + '_r.png')



# ------------------------------------------------------------------ bake the pose, cut at mid-forearm, strip the rig
grip_world = (grip_c_w.copy(), grip_axis_w.copy())
P.apply_pose_to_meshes_and_rest(rig)
FOREARM_KEEP = 0.33          # keep the distal 2/3 of the forearm
keepw = V.group_weight_lookup(body, sorted(KEEP))
axes = {}
for s in 'lr':
    b = rig.data.bones['lowerarm_' + s]
    axes[s] = (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local)


def forearm_t(p):
    best = None
    for s, (h, t) in axes.items():
        ax = t - h; u = (p - h).dot(ax) / ax.length_squared
        r = (h + ax * max(0, min(1, u)) - p).length
        if best is None or r < best[2]:
            best = (s, u, r)
    return best


mw = body.matrix_world
V.delete_verts(body, lambda v: keepw[v.index] < 0.5 or forearm_t(mw @ v.co)[1] < FOREARM_KEEP)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones
root = eb.new('arms_root'); root.head = E; root.tail = E + UP * 0.1
for b in list(eb):
    if b.name not in KEEP and b.name != 'arms_root':
        eb.remove(b)
for s in 'lr':
    eb['lowerarm_' + s].parent = root
bpy.ops.object.mode_set(mode='OBJECT')
for o in (body, nails):
    for g in list(o.vertex_groups):
        if g.name not in rig.data.bones:
            o.vertex_groups.remove(g)
    V.limit_weights(o, 4)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o not in (body, nails):
        bpy.data.objects.remove(o, do_unlink=True)

# camera space: eye at the origin, forward +Y (Blender) == -Z (glTF)
Mcam = Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Translation(-E)
for o in (rig, body, nails):
    o.matrix_world = Mcam @ o.matrix_world
bpy.ops.object.select_all(action='DESELECT')
for o in (rig, body, nails):
    o.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
G_cam = Mcam @ grip_world[0]; A_cam = (Mcam.to_3x3() @ grip_world[1]).normalized()
E0 = Vector((0, 0, 0)); F = Vector((0, 1, 0)); RGT = Vector((1, 0, 0))
print('[hands] skin tris after cut', V.tri_count(body, False), 'nails', V.tri_count(nails, False))
V.save_blend('hands_stage1')


def lab_render2(prefix):
    import vzrender as R
    bpy.ops.mesh.primitive_cylinder_add(radius=GRIP_R, depth=0.22, location=G_cam + A_cam * 0.04)
    cy = bpy.context.active_object; cy.rotation_euler = Vector((0, 0, 1)).rotation_difference(A_cam).to_euler()
    m = bpy.data.materials.new('lamp'); m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
    cy.data.materials.append(m)
    R.setup_scene((960, 540), 16)
    cam = R.camera(E0, E0 + F, lens=15)
    cam.data.sensor_fit = 'HORIZONTAL'
    R.neutral_rig(E0 + F * 0.4, 0.8)
    R.render(prefix + '_fp.png')
    t = G_cam
    for k, d in enumerate(((0.25, 0.0, 0.1), (-0.05, 0.3, 0.12))):
        cam.location = t + Vector(d); R._look(cam, t); cam.data.lens = 50; cam.data.clip_start = 0.01
        R.render(prefix + '_r%d.png' % k)


if LAB:
    lab_render2(LAB)
    sys.exit(0)

# ------------------------------------------------------------------ budgets
decim_ratio = 4000 / max(1, V.tri_count(body, False))
V.decimate(body, min(1.0, decim_ratio), sym=False)
if V.tri_count(nails, False) > 300:
    V.decimate(nails, 300 / V.tri_count(nails, False))
print('[hands] skin tris', V.tri_count(body, False), 'nails', V.tri_count(nails, False))

# ------------------------------------------------------------------ split: hands (shared) | bare forearm
axes = {}
for s in 'lr':
    b = rig.data.bones['lowerarm_' + s]
    axes[s] = (b.head_local.copy(), b.tail_local.copy())
WRIST_T = 0.90       # forearm parameter where the hand mesh starts (just above the wrist crease)
me = body.data
vn = [v.normal.copy() for v in me.vertices]
hand_v = [forearm_t(v.co)[1] >= WRIST_T for v in me.vertices]
forearms = body.copy(); forearms.data = me.copy(); forearms.name = 'forearms_bare'; forearms.data.name = 'forearms_bare'
bpy.context.scene.collection.objects.link(forearms)


def keep_faces(o, pred, normals):
    bm_ = bmesh.new(); bm_.from_mesh(o.data); bm_.verts.ensure_lookup_table()
    idx = {v: v.index for v in bm_.verts}
    kill = [f for f in bm_.faces if not pred(f)]
    old = {v: v.index for v in bm_.verts}
    bmesh.ops.delete(bm_, geom=kill, context='FACES')
    loose = [v for v in bm_.verts if not v.link_faces]
    bmesh.ops.delete(bm_, geom=loose, context='VERTS')
    keep_old = [old[v] for v in bm_.verts]
    bm_.to_mesh(o.data); bm_.free()
    o.data.normals_split_custom_set_from_vertices([normals[i] for i in keep_old])


keep_faces(body, lambda f: sum(hand_v[v.index] for v in f.verts) * 2 > len(f.verts), vn)
keep_faces(forearms, lambda f: sum(hand_v[v.index] for v in f.verts) * 2 <= len(f.verts), vn)
body.name = 'hands_skin'; body.data.name = 'hands_skin'
print('[hands] hands', V.tri_count(body, False), 'forearms', V.tri_count(forearms, False))

# ------------------------------------------------------------------ hoodie sleeves: parametric tubes with folds + ribbed cuff
bvh_skin = P.bvh_of([body, forearms])


def sleeve(s, rnd):
    h, t = axes[s]
    ax = (t - h); L = ax.length; ax.normalize()
    ref = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    u = ax.cross(ref).normalized(); w = ax.cross(u)
    nseg, nring = 16, 12
    t0, t1 = FOREARM_KEEP - 0.08, 0.86           # from beyond the cut to just above the wrist
    bm_ = bmesh.new(); uvl = bm_.loops.layers.uv.new('UVMap')
    rings = []
    for r in range(nring + 1):
        tt = t0 + (t1 - t0) * r / nring
        c = h + ax * L * tt
        cuff = tt > t1 - 0.12
        ring = []
        for k in range(nseg):
            a = 2 * math.pi * k / nseg
            d = u * math.cos(a) + w * math.sin(a)
            hit = bvh_skin.ray_cast(c + d * 0.2, -d, 0.25)
            rad = (hit[0] - c).length if hit[0] is not None else 0.035
            off = (0.006 if cuff else 0.014) + (0.0 if cuff else 0.004 * math.sin(a * 3 + r * 1.7 + rnd.random()))
            # bunching folds just above the cuff
            if not cuff and tt > t1 - 0.3:
                off += 0.004 * max(0.0, math.sin(r * 2.4 + a * 2 + s.__hash__() % 3))
            ring.append(bm_.verts.new(c + d * (rad + off)))
        rings.append(ring)
    for r in range(nring):
        for k in range(nseg):
            k2 = (k + 1) % nseg
            f = bm_.faces.new((rings[r][k], rings[r][k2], rings[r + 1][k2], rings[r + 1][k]))
            for lp, (kk, rr) in zip(f.loops, ((k, r), (k + 1, r), (k + 1, r + 1), (k, r + 1))):
                lp[uvl].uv = (kk / nseg * 0.5 + (0.5 if s == 'l' else 0.0), rr / nring)
    # cuff lip: fold the last ring inwards (thickness)
    inner = []
    for k, v in enumerate(rings[-1]):
        c = h + ax * L * t1
        inner.append(bm_.verts.new(c + (v.co - c) * 0.86 - ax * 0.004))
    for k in range(nseg):
        k2 = (k + 1) % nseg
        f = bm_.faces.new((rings[-1][k], inner[k], inner[k2], rings[-1][k2]))
        for lp, (kk, vv) in zip(f.loops, ((k, 1.0), (k, 0.99), (k + 1, 0.99), (k + 1, 1.0))):
            lp[uvl].uv = (kk / nseg * 0.5 + (0.5 if s == 'l' else 0.0), vv)
    bm_.normal_update()
    me_ = bpy.data.meshes.new('sleeve_' + s); bm_.to_mesh(me_); bm_.free()
    o = bpy.data.objects.new('sleeve_' + s, me_); bpy.context.scene.collection.objects.link(o)
    for p_ in me_.polygons:
        p_.use_smooth = True
    # make normals face outwards
    o.data.flip_normals() if sum((p_.normal.dot(p_.center - (h + ax * L * 0.6)) for p_ in me_.polygons)) < 0 else None
    P.skin_rigid(o, rig, 'lowerarm_' + s)
    return o


rnd = random.Random(4)
sleeves = V.join([sleeve('r', rnd), sleeve('l', rnd)], 'sleeves')

# ------------------------------------------------------------------ wrist items: cheap digital watch (left), hair tie (right)
def ring_mesh(name, s, tt, rad_add, width, segs, thick):
    h, t = axes[s]; ax = (t - h).normalized(); L = (t - h).length; c = h + ax * L * tt
    ref = Vector((0, 0, 1)) if abs(ax.z) < 0.9 else Vector((1, 0, 0))
    u = ax.cross(ref).normalized(); w = ax.cross(u)
    bm_ = bmesh.new(); uvl = bm_.loops.layers.uv.new('UVMap')
    rings = []
    for side_ in (-1, 1):
        for layer in (0, 1):
            ring = []
            for k in range(segs):
                a = 2 * math.pi * k / segs
                d = u * math.cos(a) + w * math.sin(a)
                hit = bvh_skin.ray_cast(c + d * 0.2, -d, 0.25)
                rad = (hit[0] - c).length if hit[0] is not None else 0.03
                ring.append(bm_.verts.new(c + ax * side_ * width / 2 + d * (rad + rad_add + layer * thick)))
            rings.append(ring)
    order = [rings[0], rings[1], rings[3], rings[2], rings[0]]   # inner-a, outer-a, outer-b, inner-b
    for i in range(4):
        A, Bq = order[i], order[i + 1]
        for k in range(segs):
            k2 = (k + 1) % segs
            f = bm_.faces.new((A[k], A[k2], Bq[k2], Bq[k]))
            for lp in f.loops:
                lp[uvl].uv = (0.5, 0.5)
    me_ = bpy.data.meshes.new(name); bm_.to_mesh(me_); bm_.free()
    bmesh_obj = bpy.data.objects.new(name, me_); bpy.context.scene.collection.objects.link(bmesh_obj)
    me_.normals_split_custom_set_from_vertices  # noqa
    for p_ in me_.polygons:
        p_.use_smooth = True
    return bmesh_obj, c, ax, u, w


strap, wc, wax, wu, ww = ring_mesh('watch_strap', 'l', 0.965, 0.0012, 0.018, 16, 0.0022)
tie, *_ = ring_mesh('hair_tie', 'r', 0.95, 0.001, 0.004, 12, 0.003)
# watch case on the back of the left wrist (dorsal = away from the palm normal)
hand_l = rig.data.bones['hand_l']; palm_n = hand_l.matrix_local.to_3x3().col[2].normalized()
dorsal = -(palm_n - wax * palm_n.dot(wax)).normalized()
hit = bvh_skin.ray_cast(wc + dorsal * 0.2, -dorsal, 0.25)
cpos = (hit[0] if hit[0] is not None else wc + dorsal * 0.025) + dorsal * 0.006
bm_ = bmesh.new()
res = bmesh.ops.create_cube(bm_, size=1.0)
side_v = dorsal.cross(wax).normalized()
Mc = Matrix((side_v * 0.036, wax * 0.032, dorsal * 0.010)).transposed()
for v in res['verts']:
    v.co = Mc @ v.co + cpos
bmesh.ops.bevel(bm_, geom=bm_.edges[:], offset=0.002, segments=1, affect='EDGES')
uvl = bm_.loops.layers.uv.new('UVMap')
for f in bm_.faces:
    top = f.normal.dot(dorsal) > 0.9
    for lp in f.loops:
        d = lp.vert.co - cpos
        lp[uvl].uv = ((0.5 + d.dot(side_v) / 0.04, 0.5 + d.dot(wax) / 0.04) if top else (0.02, 0.02))
me_ = bpy.data.meshes.new('watch_case'); bm_.to_mesh(me_); bm_.free()
case = bpy.data.objects.new('watch_case', me_); bpy.context.scene.collection.objects.link(case)
for o in (strap, case):
    P.skin_rigid(o, rig, 'lowerarm_l')
P.skin_rigid(tie, rig, 'lowerarm_r')

# ------------------------------------------------------------------ textures
U = V.MPFB_USER
tex('blend', os.path.join(TEX, 'skin_mix.png'), os.path.join(U, 'skins/middleage_caucasian_female/middleage_lightskinned_female_diffuse.png'),
    os.path.join(U, 'skins/middleage_african_female/middleage_darkskinned_female_diffuse.png'), '0.38')
tex('grade', os.path.join(TEX, 'skin_mix.png'), os.path.join(TEX, 'skin_src'),
    json.dumps(dict(sat=0.92, val=1.0, hue_shift=0.0, detail=2.2, nstrength=3.0, base_rough=0.55)))
tex('recolor', os.path.join(U, 'clothes/mindfront_nails_01_short/Nails_01.png'), os.path.join(TEX, 'nails.png'),
    json.dumps(dict(sat=0.55, val=0.92, tint=[1.0, 0.93, 0.88], size=256)))
skin_uv = body.data.uv_layers[0].name
for o in (body, forearms):
    V.unify_uv(o, 'src')
# one atlas for both meshes: pack the union
tmp = V.join([body.copy(), forearms.copy()], 'tmp_pack') if False else None
both = [body, forearms]
for o in both:
    o.data.uv_layers.new(name='pack')
# pack hands + forearms together: join temporarily
jo = []
for o in both:
    c_ = o.copy(); c_.data = o.data.copy(); bpy.context.scene.collection.objects.link(c_); jo.append(c_)
packed = V.join(jo, 'pack_tmp')
V.unify_uv(packed, 'src')
P.uv_repack(packed, margin=0.008)
# copy packed UVs back by vertex position+src uv key
key = {}
for poly in packed.data.polygons:
    for li in poly.loop_indices:
        l = packed.data.loops[li]
        co = packed.data.vertices[l.vertex_index].co
        su = packed.data.uv_layers['src'].data[li].uv
        key[(round(co.x, 5), round(co.y, 5), round(co.z, 5), round(su.x, 5), round(su.y, 5))] = packed.data.uv_layers['pack'].data[li].uv.copy()
for o in both:
    me_ = o.data; src_ = me_.uv_layers['src'].data; dst_ = me_.uv_layers['pack'].data
    for li, l in enumerate(me_.loops):
        co = me_.vertices[l.vertex_index].co; su = src_[li].uv
        dst_[li].uv = key.get((round(co.x, 5), round(co.y, 5), round(co.z, 5), round(su.x, 5), round(su.y, 5)), (0, 0))
bpy.data.objects.remove(packed, do_unlink=True)

# masks in 3D: knuckle dryness (MCP/PIP joints, dorsal side), pale ring band (left ring finger), veins on the back of the hand
joints = []
for s in 'lr':
    for f in FING:
        for i in (1, 2):
            joints.append(rig.data.bones['%s_0%d_%s' % (f, i + 1, s)].head_local.copy())
ring_b = rig.data.bones['ring_01_l']
ring_c = ring_b.head_local.lerp(ring_b.tail_local, 0.55); ring_ax = (ring_b.tail_local - ring_b.head_local).normalized()


def add_attr(o, name, fn):
    at = o.data.attributes.new(name, 'FLOAT', 'POINT')
    for v in o.data.vertices:
        at.data[v.index].value = fn(v.co)


def knuckle(p):
    return max(math.exp(-((p - j).length / 0.009) ** 2) for j in joints)


def ringband(p):
    d = p - ring_c
    along = d.dot(ring_ax)
    radial = (d - ring_ax * along).length
    return math.exp(-(along / 0.0045) ** 2) * (1.0 if radial < 0.012 else 0.0)


for o in both:
    add_attr(o, 'knuck', knuckle); add_attr(o, 'ringb', ringband)


def attr(nt, name):
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name; a.attribute_type = 'GEOMETRY'
    return a.outputs['Fac']


def skin_color(nt, o):
    t = P.tex_node(nt, os.path.join(TEX, 'skin_src_base.png'), 'src')
    pos = P.position(nt)
    kn = attr(nt, 'knuck'); rb = attr(nt, 'ringb')
    dry = P.math_node(nt, 'MULTIPLY', kn, P.math_node(nt, 'ADD', 0.6, P.math_node(nt, 'MULTIPLY', P.noise(nt, 300, 3, 0.6, coord=pos), 0.8)))
    c = P.mix(nt, t.outputs['Color'], (0.56, 0.44, 0.38, 1), P.math_node(nt, 'MULTIPLY', dry, 0.45))      # ashy, chapped
    c = P.mix(nt, c, (0.62, 0.50, 0.43, 1), P.math_node(nt, 'MULTIPLY', rb, 0.55))                        # pale ring band
    blot = P.ramp(nt, P.noise(nt, 60, 4, 0.6, coord=pos), [(0.45, (1, 1, 1)), (0.75, (0.93, 0.88, 0.86))])
    return P.mix(nt, c, blot, 1.0, 'MULTIPLY')


def skin_rough(nt, o):
    t = P.tex_node(nt, os.path.join(TEX, 'skin_src_rough.png'), 'src', noncolor=True)
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sep.inputs[0])
    r = P.math_node(nt, 'ADD', sep.outputs['Green'], P.math_node(nt, 'MULTIPLY', attr(nt, 'knuck'), 0.25))
    comb = nt.nodes.new('ShaderNodeCombineColor'); nt.links.new(r, comb.inputs['Green']); comb.inputs['Red'].default_value = 1
    return comb.outputs[0]


def skin_normal(nt, o):
    return P.tex_node(nt, os.path.join(TEX, 'skin_src_normal.png'), 'src', noncolor=True).outputs['Color']


P.bake_emit(both, skin_color, os.path.join(TEX, 'skin_base.png'), 1024, uv_out='pack')
P.bake_emit(both, skin_rough, os.path.join(TEX, 'skin_rough.png'), 1024, uv_out='pack', noncolor=True)
P.bake_emit(both, skin_normal, os.path.join(TEX, 'skin_normal.png'), 1024, uv_out='pack', noncolor=True)
for o in both:
    o.data.uv_layers.remove(o.data.uv_layers['src'])
    o.data.uv_layers['pack'].name = 'UVMap'
    for an in ('knuck', 'ringb'):
        o.data.attributes.remove(o.data.attributes[an])


def sleeve_color(nt, o):
    pos = P.position(nt)
    knit = P.noise(nt, 700, 2, 0.5, coord=pos)
    pill = P.ramp(nt, P.noise(nt, 420, 2, 0.4, coord=pos), [(0.66, (0, 0, 0)), (0.70, (1, 1, 1))])
    base = P.mix(nt, (0.060, 0.064, 0.068, 1), (0.085, 0.088, 0.092, 1), knit)
    base = P.mix(nt, base, (0.12, 0.12, 0.12, 1), P.math_node(nt, 'MULTIPLY', pill, 0.6))
    grime = P.ramp(nt, P.noise(nt, 14, 5, 0.6, coord=pos), [(0.55, (1, 1, 1)), (0.8, (0.8, 0.76, 0.7))])
    return P.mix(nt, base, grime, 1.0, 'MULTIPLY')


def sleeve_normal(nt, o):
    # rib on the cuff (v > ~0.86 of the tube) + fine knit elsewhere, as a tangent-space normal from UV
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0], sep.inputs[0])
    rib = P.math_node(nt, 'SINE', P.math_node(nt, 'MULTIPLY', sep.outputs['X'], 2 * math.pi * 90))
    cuffm = P.math_node(nt, 'GREATER_THAN', sep.outputs['Y'], 0.80)
    nx = P.math_node(nt, 'ADD', 0.5, P.math_node(nt, 'MULTIPLY', P.math_node(nt, 'MULTIPLY', rib, cuffm), 0.35))
    comb = nt.nodes.new('ShaderNodeCombineColor'); nt.links.new(nx, comb.inputs['Red'])
    comb.inputs['Green'].default_value = 0.5; comb.inputs['Blue'].default_value = 1.0
    return comb.outputs[0]


P.bake_emit([sleeves], sleeve_color, os.path.join(TEX, 'sleeve_base.png'), 512, uv_out='UVMap')
P.bake_emit([sleeves], sleeve_normal, os.path.join(TEX, 'sleeve_normal.png'), 512, uv_out='UVMap', noncolor=True)
# watch face: grey LCD with digits, painted procedurally
subprocess.run([PY, '-I', '-c', '''
import sys
from PIL import Image, ImageDraw
im = Image.new("RGB", (128, 128), (14, 14, 15)); d = ImageDraw.Draw(im)
d.rectangle((20, 34, 108, 94), fill=(120, 128, 112)); d.rectangle((20, 34, 108, 94), outline=(40, 40, 40), width=2)
segs = {"0": "abcdef", "3": "abcdg", "4": "bcfg", "7": "abc", "1": "bc", "2": "abged"}
def digit(x, y, ch):
    w, h = 12, 22
    S = {"a": (x, y, x + w, y + 2), "b": (x + w, y, x + w + 2, y + h // 2), "c": (x + w, y + h // 2, x + w + 2, y + h),
         "d": (x, y + h, x + w, y + h + 2), "e": (x - 2, y + h // 2, x, y + h), "f": (x - 2, y, x, y + h // 2), "g": (x, y + h // 2 - 1, x + w, y + h // 2 + 1)}
    for s_ in segs[ch]:
        d.rectangle(S[s_], fill=(30, 34, 30))
for i, ch in enumerate("0347"):
    digit(30 + i * 19 + (6 if i > 1 else 0), 50, ch)
d.rectangle((63, 55, 65, 57), fill=(30, 34, 30)); d.rectangle((63, 64, 65, 66), fill=(30, 34, 30))
im.save(sys.argv[1])''', os.path.join(TEX, 'watch.png')], check=True)

# ------------------------------------------------------------------ materials
skin_mat = V.pbr_material('marta_skin', base=os.path.join(TEX, 'skin_base.png'), normal=os.path.join(TEX, 'skin_normal.png'),
                          rough=os.path.join(TEX, 'skin_rough.png'), sss=0.12, normal_strength=0.8)
V.assign_material(body, skin_mat); V.assign_material(forearms, skin_mat)
V.assign_material(nails, V.pbr_material('marta_nails', base=os.path.join(TEX, 'nails.png'), rough_value=0.35))
V.assign_material(sleeves, V.pbr_material('hoodie_grey', base=os.path.join(TEX, 'sleeve_base.png'),
                                          normal=os.path.join(TEX, 'sleeve_normal.png'), rough_value=0.9, spec=0.3))
V.assign_material(strap, V.pbr_material('watch_strap', color=(0.015, 0.015, 0.016, 1), rough_value=0.55))
V.assign_material(case, V.pbr_material('watch_case', base=os.path.join(TEX, 'watch.png'), rough_value=0.3))
V.assign_material(tie, V.pbr_material('hair_tie', color=(0.02, 0.02, 0.022, 1), rough_value=0.6))
hands = V.join([body, nails], 'hands_skin')
wrist = V.join([strap, case, tie], 'wrist_items')
for o in (hands, forearms, sleeves, wrist):
    for an in ('sharp_edge', 'sharp_face'):
        if an in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[an])
    for g in list(o.vertex_groups):
        if g.name not in rig.data.bones:
            o.vertex_groups.remove(g)
    V.limit_weights(o, 4)

# ------------------------------------------------------------------ variants (shared mesh data) + socket
def group(name):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    e.parent = rig
    return e


g_bare = group('arms_bare'); g_sw = group('arms_sweater')
hands.name = 'hands_bare'; hands.parent = g_bare
forearms.parent = g_bare
wrist.name = 'wrist_bare'; wrist.parent = g_bare
h2 = hands.copy(); h2.name = 'hands_sweater'; bpy.context.scene.collection.objects.link(h2); h2.parent = g_sw   # linked data
w2 = wrist.copy(); w2.name = 'wrist_sweater'; bpy.context.scene.collection.objects.link(w2); w2.parent = g_sw
sleeves.parent = g_sw
for o in (hands, forearms, wrist, h2, w2, sleeves):
    o.matrix_parent_inverse.identity()
sock = bpy.data.objects.new('flashlight_socket', None); bpy.context.scene.collection.objects.link(sock)
sock.empty_display_size = 0.05
sock.parent = rig; sock.parent_type = 'BONE'; sock.parent_bone = 'hand_r'
# local +Y (Blender) == glTF -Z == beam direction
Rs = Vector((0, 1, 0)).rotation_difference(A_cam).to_matrix().to_4x4()
sock.matrix_world = Matrix.Translation(G_cam) @ Rs
tris_total = sum(V.tri_count(o, False) for o in (hands, forearms, sleeves, wrist))
print('[hands] unique tris', tris_total, {o.name: V.tri_count(o, False) for o in (hands, forearms, sleeves, wrist)})
V.save_blend('hands_final')

raw = os.path.join(B, 'hands_raw.glb')
bpy.ops.object.select_all(action='DESELECT')
for o in (rig, g_bare, g_sw, hands, forearms, wrist, h2, w2, sleeves, sock):
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                          export_skins=True, export_animations=False, export_def_bones=False, export_morph=False,
                          export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT',
                          export_image_format='AUTO', export_extras=False, export_rest_position_armature=True)
print('[hands] raw', os.path.getsize(raw))
json.dump(dict(model='hands.glb', space='camera space: origin = eye, -Z forward (beam), +Y up, +X right',
               rest_height_m=None, forward='-Z', grip_diameter_m=GRIP_R * 2,
               variants={'arms_bare': ['hands_bare', 'forearms_bare', 'wrist_bare'],
                         'arms_sweater': ['hands_sweater', 'sleeves', 'wrist_sweater']},
               socket='not exported (glTF-Transform prunes empty nodes): use grip_cam/beam_cam',
               grip_cam=[round(G_cam.x, 4), round(G_cam.z, 4), round(-G_cam.y, 4)],
               beam_cam=[round(A_cam.x, 4), round(A_cam.z, 4), round(-A_cam.y, 4)],
               grip_note='camera/glTF space: grip_cam = point on the flashlight barrel axis inside the right fist; beam_cam = '
                         'barrel axis towards the lens. The game fits these onto its own flashlight (src/game/actors.ts loadHands).',
               bones=dict(root='arms_root', forearm_l='lowerarm_l', forearm_r='lowerarm_r', hand_l='hand_l', hand_r='hand_r',
                          thumb_l='thumb_01_l', index_l='index_01_l', middle_l='middle_01_l', ring_l='ring_01_l', pinky_l='pinky_01_l',
                          thumb_r='thumb_01_r', index_r='index_01_r', middle_r='middle_01_r', ring_r='ring_01_r', pinky_r='pinky_01_r'),
               not_present=['hips', 'spine', 'chest', 'neck', 'head', 'shoulder_l/r', 'upperarm_l/r', 'thigh/shin/foot'],
               notes='Bind pose == held pose (right fist closed on a 38 mm barrel, left hand relaxed). Watch on the left wrist '
                     '(both variants), black hair tie on the right wrist. Fingers: rotate phalanges about local X to open/close.'),
          open(os.path.join(OUT, 'hands.rig.json'), 'w'), indent=2, ensure_ascii=False)
json.dump(dict(fp=True, grip=list(G_cam), beam=list(A_cam)), open(os.path.join(B, 'hands_views.json'), 'w'))
print('[hands] done')
