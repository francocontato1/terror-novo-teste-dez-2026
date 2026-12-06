"""Shared helpers for the living humans (Lúcia, Miro, Zilá photo): face masks, eye/teeth materials, clothing recolour,
short hair cards, two-bone posing, review views.  Runs inside Blender (see README.md)."""
import bpy, bmesh, os, math, random, json, subprocess
from mathutils import Vector, Matrix, Quaternion
import vzlib as V, vzparts as P

PY = 'python3'
HERE = V.HERE


def tex(*a):
    subprocess.run([PY, '-I', os.path.join(HERE, 'textex.py'), *a], check=True)


def find(sub, kind='MESH'):
    c = [o for o in bpy.data.objects if o.type == kind and sub.lower() in o.name.lower()]
    if not c:
        raise RuntimeError('object not found: %s (%s)' % (sub, [o.name for o in bpy.data.objects]))
    return c[0]


def tris(o):
    return V.tri_count(o, evaluated=False)


def drop_cornea(eyes):
    """MakeHuman high-poly eyes: drop the transparent cornea shell (UV island at the bottom-right of the eye atlas)."""
    bm_ = bmesh.new(); bm_.from_mesh(eyes.data)
    lay = bm_.loops.layers.uv[0]
    kill = [f for f in bm_.faces
            if ((sum((l[lay].uv for l in f.loops), Vector((0, 0))) / len(f.loops)) - Vector((0.935, 0.065))).length < 0.075]
    bmesh.ops.delete(bm_, geom=kill, context='FACES')
    bm_.to_mesh(eyes.data); bm_.free()


def eye_centres(eyes):
    mw = eyes.matrix_world
    L = [mw @ v.co for v in eyes.data.vertices if (mw @ v.co).x > 0]
    R = [mw @ v.co for v in eyes.data.vertices if (mw @ v.co).x < 0]
    return sum(L, Vector()) / len(L), sum(R, Vector()) / len(R)


def mouth_point(teeth):
    mw = teeth.matrix_world
    pts = [mw @ v.co for v in teeth.data.vertices]
    c = sum(pts, Vector()) / len(pts)
    front = min(p.y for p in pts)            # characters face -Y
    return Vector((0.0, front, c.z))


def add_attr(o, name, fn):
    if name in o.data.attributes:
        o.data.attributes.remove(o.data.attributes[name])
    at = o.data.attributes.new(name, 'FLOAT', 'POINT')
    mw = o.matrix_world
    for v in o.data.vertices:
        at.data[v.index].value = fn(mw @ v.co)


def attr(nt, name):
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name; a.attribute_type = 'GEOMETRY'
    return a.outputs['Fac']


def ellipsoid(c, r):
    """smooth 0..1 falloff inside an axis-aligned ellipsoid"""
    def f(p):
        d = Vector(((p.x - c.x) / r[0], (p.y - c.y) / r[1], (p.z - c.z) / r[2])).length
        return max(0.0, 1.0 - d * d) ** 1.5
    return f


def face_masks(body, eyes, teeth, scar_side=None):
    """olheira (under-eye darkness), lips, scar (thin vertical line through the brow)."""
    eL, eR = eye_centres(eyes)
    m = mouth_point(teeth)
    fl = [ellipsoid(e + Vector((0, -0.004, -0.017)), (0.020, 0.03, 0.010)) for e in (eL, eR)]
    add_attr(body, 'm_olheira', lambda p: min(1.0, fl[0](p) + fl[1](p)))
    lc = m + Vector((0, -0.006, -0.003))
    add_attr(body, 'm_lips', lambda p: ellipsoid(lc, (0.026, 0.02, 0.011))(p) if p.y < m.y + 0.004 else 0.0)
    if scar_side is not None:
        e = eL if scar_side == 'l' else eR
        sc = e + Vector((0.006 if scar_side == 'l' else -0.006, -0.01, 0.024))

        def scar(p):
            if p.y > e.y:
                return 0.0
            dx = abs(p.x - sc.x - (p.z - sc.z) * 0.25); dz = abs(p.z - sc.z)
            return max(0.0, 1 - dx / 0.0016) * max(0.0, 1 - dz / 0.009)
        add_attr(body, 'm_scar', scar)
    return eL, eR, m


def glossy_eye_material(name, base):
    m = V.pbr_material(name, base=base, rough_value=0.12, spec=0.7)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Coat Weight'].default_value = 1.0
    p.inputs['Coat Roughness'].default_value = 0.02
    return m


def head_dir(C, p):
    d = (p - C).normalized()
    return math.atan2(d.x, -d.y), math.degrees(math.asin(max(-1, min(1, d.z))))


def short_curly_hair(body, rig, C, hairline, n=260, seed=5, length=(0.07, 0.15), width=(0.022, 0.034), segs=5,
                     name='hair', crown_lift=0.2, chin_z=None):
    """Chin-length curly hair: a scalp cap (shell of the scalp faces) + n layered curly cards, rigid on 'head'.
    hairline(az) -> lowest elevation (deg) of hair around the head (az 0 = face)."""
    rnd = random.Random(seed)
    collide = P.bvh_of([body])

    def scalp(poly, c, nrm):
        if (c - C).length > 0.16:
            return False
        az, el = head_dir(C, c)
        return el > hairline(az)
    cap = P.shell_from_faces(body, lambda f, c: scalp(None, c, None), name + '_cap', 0.0035)
    for g in list(cap.vertex_groups):
        cap.vertex_groups.remove(g)
    roots = P.sample_surface(body, lambda poly, c, nrm: scalp(poly, c, nrm) and
                             head_dir(C, c)[1] > hairline(head_dir(C, c)[0]) + 3, n, seed=seed)
    strands, widths = [], []
    g = Vector((0, 0, -1))
    for p, nrm in roots:
        az, el = head_dir(C, p)
        front = math.cos(az)
        # length so the tips land around the jaw line wherever the root is (crown hair is longer)
        L = rnd.uniform(*length) + 0.0022 * max(0.0, el)
        tan = (g - nrm * nrm.dot(g))
        tan = tan.normalized() if tan.length > 1e-4 else Vector((0, 1, 0))
        if front > 0.55 and el > 5:              # fringe: swept to the side/back, never over the eyes
            side = Vector((1 if p.x > 0 else -1, 0.0, 0.0))
            tan = (side * 0.8 + Vector((0, 0.5, 0)) + tan * 0.3).normalized()
            L *= 0.8
        push = rnd.uniform(0.008, 0.024)          # curly volume: cards float at different depths
        pts = P.grow_strand(p + nrm * 0.003, nrm, L, segs, collide, lift=crown_lift, stiff=0.75, curl=0.0,
                            wave=0.008, rnd=rnd, push=push, bias=tan * 1.2)
        if chin_z is not None:
            pts = [q if q.z > chin_z else Vector((q.x, q.y, chin_z + (q.z - chin_z) * 0.25)) for q in pts]
        strands.append(pts); widths.append(rnd.uniform(*width))
    cards = P.build_cards(strands, widths, 8, name, C, rnd=rnd, twist=1.2)
    return cap, cards


def two_bone(rig, b1, b2, target, pole):
    """Analytic 2-bone IK in world space (b2.head == b1.tail).  pole: direction the middle joint bends towards."""
    P0 = P.world_matrix(rig, b1).translation
    l1 = rig.data.bones[b1].length; l2 = rig.data.bones[b2].length
    d = Vector(target) - P0; D = min(d.length, l1 + l2 - 1e-4); dn = d.normalized()
    ca = max(-1.0, min(1.0, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)))
    pole = Vector(pole); pn = (pole - dn * pole.dot(dn)).normalized()
    mid = P0 + dn * l1 * ca + pn * l1 * math.sqrt(1 - ca * ca)
    P.aim(rig, b1, mid - P0)
    P.aim(rig, b2, Vector(target) - P.world_matrix(rig, b2).translation)
    return mid


def lateral(rig):
    return P.world_matrix(rig, 'spine_03').to_3x3().normalized().col[0]


def bend(rig, bone, deg):
    P.rot_world(rig, bone, lateral(rig), deg)


def curl(rig, side, amount=(15, 20, 15), thumb=(5, 10, 10)):
    for f in ('index', 'middle', 'ring', 'pinky'):
        for i, a in enumerate(amount):
            P.rot_local(rig, '%s_0%d_%s' % (f, i + 1, side), 'X', a)
    for i, a in enumerate(thumb):
        P.rot_local(rig, 'thumb_0%d_%s' % (i + 1, side), 'X', a)


def views(rig, path, face_dist=0.55, hand_dist=0.5, extra=None, face_local=(0, 0.085, 0.045)):
    M = rig.matrix_world @ rig.pose.bones['head'].matrix
    face_t = M @ Vector(face_local)
    d = dict(face=dict(target=list(face_t), dir=[0.25, -1, 0.08], dist=face_dist), hands=[])
    for s, sx in (('r', -1), ('l', 1)):
        Mh = rig.matrix_world @ rig.pose.bones['hand_' + s].matrix
        t = Mh @ Vector((0, 0.06, 0))
        d['hands'].append(dict(target=list(t), dir=[sx * 0.7, -1, 0.3], dist=hand_dist))
    d['hands'] = d['hands'][:1]
    if extra:
        d.update(extra)
    json.dump(d, open(path, 'w'))


def rigmap(model, rig, rest_h, extra=None, fingers=True):
    b = dict(root='Root', hips='pelvis', spine='spine_01', spine2='spine_02', chest='spine_03', neck='neck_01', head='head',
             shoulder_l='clavicle_l', shoulder_r='clavicle_r', upperarm_l='upperarm_l', upperarm_r='upperarm_r',
             forearm_l='lowerarm_l', forearm_r='lowerarm_r', hand_l='hand_l', hand_r='hand_r',
             thigh_l='thigh_l', thigh_r='thigh_r', shin_l='calf_l', shin_r='calf_r', foot_l='foot_l', foot_r='foot_r',
             toe_l='ball_l', toe_r='ball_r')
    if fingers:
        for s in 'lr':
            for f in ('thumb', 'index', 'middle', 'ring', 'pinky'):
                b['%s_%s' % (f, s)] = '%s_01_%s' % (f, s)
    b = {k: v for k, v in b.items() if v in rig.data.bones}
    d = dict(model=model, up='+Y', forward='+Z', rest_height_m=round(rest_h, 3), skeleton='MPFB2 game_engine', bones=b)
    if extra:
        d.update(extra)
    return d


def curly_bob(body, C, bottom_fn, naz=36, nrows=9, volume=0.022, flare=0.14, seed=4, name='hair', top_el=88.0,
              lump=(0.007, 0.003), uv_tiles=(4.0, 1.6)):
    """Hair-volume shell for short curly / bob hair: an (azimuth, elevation) grid ray-projected on the head, pushed out by
    `volume`, hanging vertically below the ears (flaring a little) and made lumpy (curl clumps).  bottom_fn(az) gives the
    lower edge (deg): forehead hairline at the front, jaw/nape level elsewhere.  UVs tile a curly texture."""
    from mathutils import noise
    tree = P.bvh_of([body])

    def surf(d):
        hit = tree.ray_cast(C + d * 0.35, -d, 0.5)
        return (hit[0], hit[1]) if hit[0] is not None else (C + d * 0.09, d)

    def point(az, el):
        d = P.head_dir_vec(az, el); p, n = surf(d)
        off = volume * (0.8 + 0.35 * max(0.0, math.cos(el)))
        q = p + n * off
        e5 = math.radians(4)
        if el < e5:
            p0, n0 = surf(P.head_dir_vec(az, e5)); q0 = p0 + n0 * off
            h0 = Vector((q0.x - C.x, q0.y - C.y, 0)); hq = Vector((q.x - C.x, q.y - C.y, 0))
            f = 1 + flare * min(1.0, (e5 - el) / math.radians(45))
            if hq.length < h0.length * f:
                hq = h0.normalized() * h0.length * f
            q = Vector((C.x + hq.x, C.y + hq.y, q.z))
        rd = (q - C).normalized()
        q = q + rd * (noise.noise(q * 22.0) * lump[0] + noise.noise(q * 70.0 + Vector((3, 1, 7))) * lump[1])
        return q

    bm_ = bmesh.new(); uvl = bm_.loops.layers.uv.new('UVMap')
    grid = []
    for r in range(nrows + 1):
        t = r / nrows; row = []
        for k in range(naz + 1):
            az = -math.pi + 2 * math.pi * (k % naz) / naz
            el0 = math.radians(bottom_fn(az))
            el = el0 + (math.radians(top_el) - el0) * (t ** 0.9)
            row.append((bm_.verts.new(point(az, el)), t))
        grid.append(row)
    for r in range(nrows):
        for k in range(naz):
            f = bm_.faces.new((grid[r][k][0], grid[r][k + 1][0], grid[r + 1][k + 1][0], grid[r + 1][k][0]))
            for lp, (kk, rr) in zip(f.loops, ((k, r), (k + 1, r), (k + 1, r + 1), (k, r + 1))):
                lp[uvl].uv = (kk / naz * uv_tiles[0], 1 - rr / nrows * uv_tiles[1])
    top = bm_.verts.new(sum((v for v, _ in grid[-1][:-1]), Vector()) / naz + Vector((0, 0, 0.004)) if False else
                        sum((v.co for v, _ in grid[-1][:-1]), Vector()) / naz + Vector((0, 0, 0.003)))
    for k in range(naz):
        f = bm_.faces.new((grid[-1][k][0], grid[-1][k + 1][0], top))
        for lp, uv in zip(f.loops, ((k / naz * uv_tiles[0], 1 - uv_tiles[1]), ((k + 1) / naz * uv_tiles[0], 1 - uv_tiles[1]),
                                    ((k + 0.5) / naz * uv_tiles[0], 1 - uv_tiles[1] - 0.05))):
            lp[uvl].uv = uv
    bm_.normal_update()
    if sum(f.normal.dot(f.calc_center_median() - C) for f in bm_.faces) < 0:
        bmesh.ops.reverse_faces(bm_, faces=bm_.faces[:])
    me = bpy.data.meshes.new(name + '_shell'); bm_.to_mesh(me); bm_.free()
    o = bpy.data.objects.new(name + '_shell', me); bpy.context.scene.collection.objects.link(o)
    for p_ in me.polygons:
        p_.use_smooth = True
    return o


def fuzz_cards(shell, body, C, n=220, seed=6, length=(0.035, 0.07), width=(0.016, 0.026), segs=3, name='hair_fuzz',
               edge_len=(0.04, 0.075), edge_every=1, keep=None):
    """Short curly alpha cards on top of a hair shell (breaks the silhouette) + a ragged fringe along its lower edge."""
    rnd = random.Random(seed)
    collide = P.bvh_of([body, shell])
    roots = P.sample_surface(shell, lambda poly, c, nrm: keep is None or keep(c), n, seed=seed)
    strands, widths = [], []
    down = Vector((0, 0, -1))
    for p, nrm in roots:
        L = rnd.uniform(*length)
        pts = P.grow_strand(p - nrm * 0.004, nrm, L, segs, collide, lift=0.35, stiff=0.6, wave=0.006, rnd=rnd, push=0.004,
                            bias=down * 0.6)
        strands.append(pts); widths.append(rnd.uniform(*width))
    # lower edge (first row of the shell grid): hanging curls
    me = shell.data
    zs = sorted(me.vertices, key=lambda v: v.co.z)
    edge = [v for v in me.vertices if not any(True for _ in [])]
    # boundary verts = verts on boundary edges, excluding the face opening top (front) - use all boundary verts
    import bmesh as _bm
    b = _bm.new(); b.from_mesh(me); b.verts.ensure_lookup_table()
    bverts = [v.co.copy() for v in b.verts if v.is_boundary]
    bnorm = [v.normal.copy() for v in b.verts if v.is_boundary]
    b.free()
    for i, (p, nrm) in enumerate(zip(bverts, bnorm)):
        if i % edge_every or (keep is not None and not keep(p)):
            continue
        for _ in range(2):
            L = rnd.uniform(*edge_len)
            q = p + Vector((rnd.uniform(-0.01, 0.01), rnd.uniform(-0.01, 0.01), 0.01))
            pts = P.grow_strand(q, nrm, L, segs, collide, lift=0.15, stiff=0.6, wave=0.006, rnd=rnd, push=0.004, bias=down)
            strands.append(pts); widths.append(rnd.uniform(*width))
    return P.build_cards(strands, widths, 8, name, C, rnd=rnd, twist=1.0)
