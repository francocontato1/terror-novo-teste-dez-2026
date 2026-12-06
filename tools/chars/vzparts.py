"""Higher level building blocks: bone elongation, neck split, posing, hair cards, baking, accessories."""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler
from mathutils.bvhtree import BVHTree
import vzlib as V


# ----------------------------------------------------------------- armature utils
def rig_meshes(rig):
    return [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' and m.object == rig for m in o.modifiers)]


def apply_pose_to_meshes_and_rest(rig):
    """Bake the current pose into all skinned meshes and make it the new rest pose."""
    bpy.context.view_layer.update()
    meshes = rig_meshes(rig)
    for o in meshes:
        mod = [m for m in o.modifiers if m.type == 'ARMATURE'][0]
        name = mod.name
        bpy.context.view_layer.objects.active = o
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_copy(modifier=name)
            bpy.ops.object.modifier_apply(modifier=name)
        # the copy is now the armature modifier; make sure it is first
        m2 = [m for m in o.modifiers if m.type == 'ARMATURE'][0]
        m2.name = 'Armature'
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.select_all(action='SELECT')
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode='OBJECT')


def elongate(rig, factors):
    """factors: {bone: s} scale along bone length. Children are moved, not scaled."""
    for b in rig.data.bones:
        b.inherit_scale = 'NONE'
    for n, s in factors.items():
        rig.pose.bones[n].scale = (1.0, s, 1.0)
    apply_pose_to_meshes_and_rest(rig)
    for b in rig.data.bones:
        b.inherit_scale = 'FULL'
    for pb in rig.pose.bones:
        pb.scale = (1, 1, 1)


def split_bone(rig, name, n, new_names):
    """Split a bone into n bones along its length and redistribute vertex weights smoothly."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    b = eb[name]
    h, t = b.head.copy(), b.tail.copy(); roll = b.roll
    children = [c for c in eb if c.parent == b]
    parent = b.parent
    segs = []
    for i in range(n):
        nb = eb[name] if i == 0 else eb.new(new_names[i])
        if i == 0 and new_names[0] != name:
            nb.name = new_names[0]
        nb.head = h.lerp(t, i / n); nb.tail = h.lerp(t, (i + 1) / n); nb.roll = roll
        nb.parent = parent if i == 0 else segs[-1]
        nb.use_connect = i > 0
        nb.use_deform = True
        segs.append(nb)
    for c in children:
        c.parent = segs[-1]
    bpy.ops.object.mode_set(mode='OBJECT')
    # weights
    H = rig.matrix_world @ h; T = rig.matrix_world @ t; axis = T - H; L2 = axis.length_squared
    for o in rig_meshes(rig):
        src = o.vertex_groups.get(new_names[0]) or o.vertex_groups.get(name)
        if src is None:
            continue
        if src.name != new_names[0]:
            src.name = new_names[0]
        groups = [src] + [o.vertex_groups.get(nn) or o.vertex_groups.new(name=nn) for nn in new_names[1:]]
        for v in o.data.vertices:
            w = 0.0
            for g in v.groups:
                if g.group == src.index:
                    w = g.weight
            if w <= 0:
                continue
            p = o.matrix_world @ v.co
            u = max(0.0, min(1.0, (p - H).dot(axis) / L2)) * n - 0.5
            ws = [max(0.0, 1 - abs(u - i)) for i in range(n)]
            if u < 0: ws[0] = 1.0
            if u > n - 1: ws[-1] = 1.0
            ssum = sum(ws)
            for i, g in enumerate(groups):
                x = w * ws[i] / ssum
                if x > 1e-4:
                    g.add([v.index], x, 'REPLACE')
                elif i > 0:
                    pass
            if ws[0] / ssum < 1e-4:
                src.remove([v.index])


def add_chain(rig, names, parent, head, direction, seg_len, roll_up=Vector((0, -1, 0))):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    prev = eb[parent]
    p = Vector(head); d = Vector(direction).normalized()
    for i, n in enumerate(names):
        b = eb.new(n)
        b.head = p; b.tail = p + d * seg_len
        b.align_roll(roll_up)
        b.parent = prev; b.use_connect = i > 0
        prev = b; p = b.tail.copy()
    bpy.ops.object.mode_set(mode='OBJECT')


# ----------------------------------------------------------------- posing
def upd():
    bpy.context.view_layer.update()


def world_matrix(rig, name):
    upd()
    return rig.matrix_world @ rig.pose.bones[name].matrix


def set_world_rot(rig, name, R3):
    pb = rig.pose.bones[name]
    M = world_matrix(rig, name)
    newM = Matrix.Translation(M.translation) @ R3.to_4x4()
    pb.matrix = rig.matrix_world.inverted() @ newM
    upd()


def aim(rig, name, d, up=None, up_axis=2):
    """Rotate bone so its Y axis points along world direction d; optional: local axis `up_axis` towards `up`."""
    d = Vector(d).normalized()
    M = world_matrix(rig, name).to_3x3().normalized()
    y = M.col[1]
    R = y.rotation_difference(d).to_matrix() @ M
    if up is not None:
        up = Vector(up).normalized()
        a = R.col[up_axis]
        # project both on plane perpendicular to d
        a_p = (a - d * a.dot(d)); u_p = (up - d * up.dot(d))
        if a_p.length > 1e-5 and u_p.length > 1e-5:
            q = a_p.normalized().rotation_difference(u_p.normalized())
            R = q.to_matrix() @ R
    set_world_rot(rig, name, R)


def rot_local(rig, name, axis, deg):
    """Add rotation about the bone's own local axis ('X','Y','Z')."""
    pb = rig.pose.bones[name]
    pb.rotation_mode = 'QUATERNION'
    q = Quaternion({'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[axis], math.radians(deg))
    pb.rotation_quaternion = pb.rotation_quaternion @ q
    upd()


def rot_world(rig, name, axis, deg):
    M = world_matrix(rig, name).to_3x3().normalized()
    R = Matrix.Rotation(math.radians(deg), 3, Vector(axis)) @ M
    set_world_rot(rig, name, R)


def reset_pose(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
    upd()


def hang(rig, chain, g=Vector((0, 0, -1)), stiff=0.25):
    """Point a bone chain along gravity (with a little stiffness from the parent direction)."""
    for n in chain:
        M = world_matrix(rig, n).to_3x3().normalized()
        pd = world_matrix(rig, rig.pose.bones[n].parent.name).to_3x3().col[1].normalized()
        d = (g.normalized() * (1 - stiff) + pd * stiff).normalized()
        aim(rig, n, d)


def key_pose(rig, frame, bones=None):
    for pb in rig.pose.bones:
        if bones and pb.name not in bones:
            continue
        pb.rotation_mode = 'QUATERNION'
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        pb.keyframe_insert('location', frame=frame)


def snapshot(rig):
    return {pb.name: (pb.rotation_quaternion.copy(), pb.location.copy()) for pb in rig.pose.bones}


def restore(rig, snap):
    for n, (q, l) in snap.items():
        pb = rig.pose.bones[n]; pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = q; pb.location = l
    upd()


def ground(rig, objs, z=0.0):
    """Translate root so that the lowest skinned vertex sits at z."""
    lo, hi = bbox_eval(objs)
    root = rig.pose.bones[root_name(rig)]
    root.location = root.location + rig.pose.bones[root_name(rig)].bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, z - lo.z))
    upd()


def root_name(rig):
    return 'Root' if 'Root' in rig.pose.bones else rig.data.bones[0].name


def bbox_eval(objs):
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        e = o.evaluated_get(dg); m = e.to_mesh()
        n = len(m.vertices)
        if n:
            a = np.empty(n * 3, np.float32); m.vertices.foreach_get('co', a); a = a.reshape(-1, 3)
            mw = np.array(e.matrix_world)
            a = a @ mw[:3, :3].T + mw[:3, 3]
            lo = Vector(np.minimum(np.array(lo), a.min(0))); hi = Vector(np.maximum(np.array(hi), a.max(0)))
        e.to_mesh_clear()
    return lo, hi


# ----------------------------------------------------------------- UV / bake
def uv_repack(o, scale_groups=None, margin=0.004, name='pack'):
    """Create a new UV layer `name` = copy of active UV, scale island regions (vertex-group weighted) and pack."""
    me = o.data
    src = me.uv_layers.active
    dst = me.uv_layers.new(name=name)
    me.uv_layers.active = dst
    if scale_groups:
        # scale UV of faces mostly belonging to group around their centroid
        for gname, s in scale_groups:
            w = V.group_weight_lookup(o, [gname])
            faces = [p for p in me.polygons if min(w[i] for i in p.vertices) > 0.5]
            if not faces:
                continue
            uvs = dst.data
            c = Vector((0, 0)); k = 0
            for p in faces:
                for li in p.loop_indices:
                    c += uvs[li].uv; k += 1
            c /= k
            for p in faces:
                for li in p.loop_indices:
                    uvs[li].uv = c + (uvs[li].uv - c) * s
    shelf_pack(o, dst.name, margin)
    return src.name, dst.name


def uv_islands(o, uvname):
    """Group faces into UV islands (connected through shared UV coords on shared verts)."""
    me = o.data; uv = me.uv_layers[uvname].data
    key = {}
    parent = list(range(len(me.polygons)))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for p in me.polygons:
        for li in p.loop_indices:
            k = (me.loops[li].vertex_index, round(uv[li].uv.x, 5), round(uv[li].uv.y, 5))
            if k in key:
                a, b = find(key[k]), find(p.index)
                if a != b:
                    parent[a] = b
            else:
                key[k] = p.index
    isl = {}
    for p in me.polygons:
        isl.setdefault(find(p.index), []).append(p.index)
    return list(isl.values())


def shelf_pack(o, uvname, margin=0.004):
    me = o.data; uv = me.uv_layers[uvname].data
    isl = uv_islands(o, uvname)
    boxes = []
    for faces in isl:
        lis = [li for f in faces for li in me.polygons[f].loop_indices]
        xs = [uv[li].uv.x for li in lis]; ys = [uv[li].uv.y for li in lis]
        boxes.append((min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys), lis))
    order = sorted(range(len(boxes)), key=lambda i: -boxes[i][3])

    def place(s):
        x = y = 0.0; shelf = 0.0; pos = {}
        for i in order:
            w, h = boxes[i][2] * s + margin, boxes[i][3] * s + margin
            if x + w > 1.0:
                x = 0.0; y += shelf; shelf = 0.0
            pos[i] = (x, y); x += w; shelf = max(shelf, h)
        return pos, y + shelf
    lo, hi = 0.1, 10.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if place(mid)[1] <= 1.0:
            lo = mid
        else:
            hi = mid
    pos, _ = place(lo)
    for i, (x0, y0, w, h, lis) in enumerate(boxes):
        px, py = pos[i]
        for li in lis:
            u = uv[li].uv
            uv[li].uv = (px + margin / 2 + (u.x - x0) * lo, py + margin / 2 + (u.y - y0) * lo)
    print('[uv] packed', len(boxes), 'islands, scale %.3f' % lo)


def new_image(name, size, alpha=False, noncolor=False, color=(0, 0, 0, 1)):
    img = bpy.data.images.new(name, size, size, alpha=alpha, float_buffer=False)
    img.generated_color = color
    if noncolor:
        img.colorspace_settings.name = 'Non-Color'
    return img


def bake_emit(objs, build_fn, out_path, size=1024, uv_out='pack', noncolor=False, alpha=False, margin=8):
    """For each obj, build a temporary emission material via build_fn(nt, obj) -> socket(color),
    bake into an image laid out on uv_out, save as PNG."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
    sc.render.bake.use_selected_to_active = False
    sc.render.bake.margin = margin; sc.render.bake.target = 'IMAGE_TEXTURES'
    img = new_image(os.path.basename(out_path), size, alpha=alpha, noncolor=noncolor)
    saved = {}
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        saved[o.name] = list(o.data.materials)
        mat = bpy.data.materials.new('bake_' + o.name); mat.use_nodes = True
        nt = mat.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        em = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(em.outputs[0], out.inputs[0])
        col = build_fn(nt, o)
        nt.links.new(col, em.inputs['Color'])
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = uv_out
        nt.links.new(uvn.outputs[0], t.inputs[0])
        nt.nodes.active = t
        o.data.materials.clear(); o.data.materials.append(mat)
        for p in o.data.polygons:
            p.material_index = 0
        if uv_out in o.data.uv_layers:
            for l in o.data.uv_layers:
                l.active_render = (l.name == uv_out)
            o.data.uv_layers.active = o.data.uv_layers[uv_out]
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='EMIT')
    img.filepath_raw = out_path; img.file_format = 'PNG'; img.save()
    for o in objs:
        o.data.materials.clear()
        for m in saved[o.name]:
            o.data.materials.append(m)
    print('[bake]', out_path)
    return out_path


def tex_node(nt, path, uv, noncolor=False, interp='Linear'):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = V.load_image(path, 'Non-Color' if noncolor else 'sRGB')
    t.interpolation = interp
    u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = uv
    nt.links.new(u.outputs[0], t.inputs[0])
    return t


def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, n.inputs[k])
        elif k.startswith('_'):
            setattr(n, k[1:], v)
        else:
            n.inputs[k].default_value = v
    return n


def mix(nt, a, b, fac, mode='MIX'):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = mode
    for idx, v in ((6, a), (7, b), (0, fac)):
        s = m.inputs[idx]
        if isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, s)
        elif idx == 0:
            s.default_value = v
        else:
            s.default_value = (v, v, v, 1) if isinstance(v, (int, float)) else v
    return m.outputs[2]


def math_node(nt, op, a, b=0.0, clamp=False):
    m = nt.nodes.new('ShaderNodeMath'); m.operation = op; m.use_clamp = clamp
    for s, v in ((m.inputs[0], a), (m.inputs[1], b)):
        if isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, s)
        else:
            s.default_value = v
    return m.outputs[0]


def noise(nt, scale, detail=4, rough=0.55, coord=None, w=None):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    if coord is not None:
        nt.links.new(coord, n.inputs['Vector'])
    return n.outputs['Fac']


def ramp(nt, fac, stops):
    r = nt.nodes.new('ShaderNodeValToRGB')
    el = r.color_ramp.elements
    for i, (p, c) in enumerate(stops):
        e = el[i] if i < 2 else el.new(p)
        e.position = p; e.color = c if len(c) == 4 else (*c, 1)
    nt.links.new(fac, r.inputs[0])
    return r.outputs[0]


def position(nt):
    g = nt.nodes.new('ShaderNodeNewGeometry')
    return g.outputs['Position']


def sep_z(nt, vec):
    s = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(vec, s.inputs[0])
    return s.outputs['Z']


# ----------------------------------------------------------------- hair cards
def sample_surface(o, face_filter, n, seed=0):
    """Area-weighted random points on faces passing face_filter(poly, world_center, world_normal)."""
    rnd = random.Random(seed)
    me = o.data; mw = o.matrix_world; nm = mw.to_3x3()
    faces = []
    for p in me.polygons:
        c = mw @ p.center; nn = (nm @ p.normal).normalized()
        if face_filter(p, c, nn):
            faces.append((p, p.area))
    tot = sum(a for _, a in faces)
    pts = []
    for _ in range(n):
        r = rnd.random() * tot; acc = 0
        for p, a in faces:
            acc += a
            if acc >= r:
                break
        vs = [mw @ me.vertices[i].co for i in p.vertices]
        # random point in polygon via random triangle of fan
        k = rnd.randrange(len(vs) - 2)
        a, b, c = vs[0], vs[k + 1], vs[k + 2]
        u, v = rnd.random(), rnd.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        pts.append((a + (b - a) * u + (c - a) * v, (nm @ p.normal).normalized()))
    return pts


def grow_strand(root, normal, length, segs, collide, gravity=Vector((0, 0, -1)), lift=0.6, stiff=0.5,
                curl=0.0, curl_r=0.008, wave=0.0, rnd=None, push=0.006, bias=None):
    pts = [root.copy()]
    d = (normal * lift + gravity * (1 - lift)).normalized()
    if bias is not None:
        d = (d + bias).normalized()
    step = length / segs
    p = root.copy()
    side = normal.cross(d).normalized() if normal.cross(d).length > 1e-4 else Vector((1, 0, 0))
    ph = rnd.random() * 6.28 if rnd else 0
    for i in range(segs):
        t = (i + 1) / segs
        d = (d * stiff + gravity * (1 - stiff) * (0.3 + 0.7 * t)).normalized()
        q = p + d * step
        # collision: keep outside the body by `push`
        loc, nrm, idx, dist = collide.find_nearest(q)
        if loc is not None:
            out = (q - loc)
            if out.dot(nrm) < 0 or dist < push:
                q = loc + nrm * push
                d = (q - p).normalized()
        p = q
        pts.append(p.copy())
    if curl > 0 or wave > 0:
        out = [pts[0]]
        for i in range(1, len(pts)):
            t = i / (len(pts) - 1)
            tan = (pts[i] - pts[i - 1]).normalized()
            b1 = tan.cross(normal).normalized() if tan.cross(normal).length > 1e-4 else side
            b2 = tan.cross(b1).normalized()
            ang = ph + t * length / max(curl_r * 4, 1e-3) * 6.28 * curl
            off = (b1 * math.cos(ang) + b2 * math.sin(ang)) * curl_r * min(1, t * 4) * (curl > 0)
            off += b1 * math.sin(ph + t * 9) * wave * t
            out.append(pts[i] + off)
        pts = out
    return pts


def build_cards(strands, widths, cols, name, head_center, atlas_rows=1, rnd=None, twist=0.0, flat_normal_fn=None):
    """strands: list of point lists. Each becomes a ribbon card. Returns mesh object with UVs."""
    rnd = rnd or random.Random(0)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    for s, w0 in zip(strands, widths):
        col = rnd.randrange(cols)
        u0, u1 = col / cols, (col + 1) / cols
        n = len(s)
        prev = None
        L = sum((s[i + 1] - s[i]).length for i in range(n - 1)) + 1e-6; acc = 0
        rows = []
        for i, p in enumerate(s):
            tan = (s[min(i + 1, n - 1)] - s[max(i - 1, 0)]).normalized()
            outv = flat_normal_fn(p) if flat_normal_fn else (p - head_center).normalized()
            side = tan.cross(outv)
            if side.length < 1e-5:
                side = Vector((1, 0, 0))
            side.normalize()
            if twist:
                side = Quaternion(tan, twist * (i / n) * (rnd.random() - 0.5) * 2) @ side
            t = acc / L
            w = w0 * (1.0 - 0.75 * t ** 1.5)
            a = bm.verts.new(p - side * w * 0.5); b = bm.verts.new(p + side * w * 0.5)
            rows.append((a, b, t))
            if i < n - 1:
                acc += (s[i + 1] - s[i]).length
        for i in range(n - 1):
            a0, b0, t0 = rows[i]; a1, b1, t1 = rows[i + 1]
            f = bm.faces.new((a0, b0, b1, a1))
            for lp, uv in zip(f.loops, ((u0, 1 - t0), (u1, 1 - t0), (u1, 1 - t1), (u0, 1 - t1))):
                lp[uvl].uv = uv
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons:
        p.use_smooth = True
    return o


def skin_rigid(o, rig, bone):
    g = o.vertex_groups.new(name=bone)
    g.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    attach(o, rig)


def attach(o, rig):
    o.parent = rig
    o.matrix_parent_inverse = rig.matrix_world.inverted()
    if not any(m.type == 'ARMATURE' for m in o.modifiers):
        m = o.modifiers.new('Armature', 'ARMATURE'); m.object = rig


def weight_chain_by_distance(o, rig, chain, root_bone, fallback=None):
    """Weight verts to the nearest segment of a bone chain (smooth blending), root part to root_bone."""
    upd()
    segs = []
    for n in chain:
        b = rig.data.bones[n]
        segs.append((n, rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local))
    groups = {n: (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)) for n in [root_bone] + chain}
    mw = o.matrix_world
    for v in o.data.vertices:
        p = mw @ v.co
        ds = []
        for n, h, t in segs:
            ax = t - h; u = max(0, min(1, (p - h).dot(ax) / ax.length_squared))
            ds.append(((h + ax * u - p).length, n, u))
        ds.sort()
        d0, n0, u0 = ds[0]
        # blend with root near the start of the first segment
        if n0 == chain[0] and u0 < 0.25:
            a = u0 / 0.25
            groups[root_bone].add([v.index], 1 - a, 'REPLACE'); groups[n0].add([v.index], a, 'REPLACE')
        else:
            w1 = 1.0
            if len(ds) > 1:
                d1, n1, _ = ds[1]
                f = d0 / (d0 + d1 + 1e-6)
                if f > 0.35:
                    groups[n1].add([v.index], f, 'REPLACE'); w1 = 1 - f
            groups[n0].add([v.index], w1, 'REPLACE')


def bvh_of(objs):
    bm = bmesh.new()
    for o in objs:
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg)
        m = e.to_mesh(); t = bmesh.new(); t.from_mesh(m); t.transform(e.matrix_world)
        tmp = bpy.data.meshes.new('tmp'); t.to_mesh(tmp); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
        t.free(); e.to_mesh_clear()
    tree = BVHTree.FromBMesh(bm); bm.free()
    return tree


# ----------------------------------------------------------------- misc mesh
def loose_parts(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    seen = set(); parts = []
    for v in bm.verts:
        if v.index in seen:
            continue
        stack = [v]; comp = []
        seen.add(v.index)
        while stack:
            x = stack.pop(); comp.append(x.index)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index); stack.append(y)
        parts.append(comp)
    bm.free()
    return parts


def shell_from_faces(src, face_pred, name, offset, thickness=0.0):
    """Duplicate faces of src that satisfy face_pred(poly, world_center) into a new object, offset along normals.
    Vertex groups are kept (skinning inherited)."""
    o = src.copy(); o.data = src.data.copy(); o.name = name; o.data.name = name
    bpy.context.scene.collection.objects.link(o)
    for m in list(o.modifiers):
        if m.type != 'ARMATURE':
            o.modifiers.remove(m)
    mw = o.matrix_world
    bm = bmesh.new(); bm.from_mesh(o.data)
    kill = [f for f in bm.faces if not face_pred(f, mw @ f.calc_center_median())]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * offset
    bm.to_mesh(o.data); bm.free()
    if thickness:
        s = o.modifiers.new('solid', 'SOLIDIFY'); s.thickness = thickness; s.offset = 1
    return o


def bake_normal_hilo(hi, lo, out_path, size=1024, lo_uv='pack', hi_normal_tex=None, hi_uv=None, extrusion=0.012, ray=0.03):
    """Tangent-space normal bake high -> low (shading normal of `hi`, including its detail normal map)."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 1
    bk = sc.render.bake
    bk.use_selected_to_active = True; bk.cage_extrusion = extrusion; bk.max_ray_distance = ray
    bk.margin = 8; bk.target = 'IMAGE_TEXTURES'; bk.normal_space = 'TANGENT'
    img = new_image(os.path.basename(out_path), size, noncolor=True, color=(0.5, 0.5, 1, 1))
    # hi material
    mh = bpy.data.materials.new('bake_hi'); mh.use_nodes = True
    nt = mh.node_tree; p = nt.nodes['Principled BSDF']
    if hi_normal_tex:
        t = tex_node(nt, hi_normal_tex, hi_uv, noncolor=True)
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = hi_uv
        nt.links.new(t.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs[0], p.inputs['Normal'])
    saved_hi = list(hi.data.materials); hi.data.materials.clear(); hi.data.materials.append(mh)
    for f in hi.data.polygons:
        f.material_index = 0
    ml = bpy.data.materials.new('bake_lo'); ml.use_nodes = True
    t = ml.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img
    u = ml.node_tree.nodes.new('ShaderNodeUVMap'); u.uv_map = lo_uv
    ml.node_tree.links.new(u.outputs[0], t.inputs[0]); ml.node_tree.nodes.active = t
    saved_lo = list(lo.data.materials); lo.data.materials.clear(); lo.data.materials.append(ml)
    for f in lo.data.polygons:
        f.material_index = 0
    for l in lo.data.uv_layers:
        l.active_render = (l.name == lo_uv)
    lo.data.uv_layers.active = lo.data.uv_layers[lo_uv]
    bpy.ops.object.select_all(action='DESELECT')
    hi.hide_render = False; hi.hide_set(False)
    hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.bake(type='NORMAL')
    img.filepath_raw = out_path; img.file_format = 'PNG'; img.save()
    bk.use_selected_to_active = False
    lo.data.materials.clear(); [lo.data.materials.append(m) for m in saved_lo]
    hi.data.materials.clear(); [hi.data.materials.append(m) for m in saved_hi]
    print('[bake] normal', out_path)


# ----------------------------------------------------------------- headscarf (lenço amarrado na nuca)
def head_dir_vec(az, el):
    """az: 0 = front (-Y), +90deg = character's left (+X); el: elevation above the horizontal plane."""
    return Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))


def build_headscarf(head_objs, C, name='scarf', edge=(1.75, 33.5, -3.25), edge_fn=None, naz=64, nrows=12,
                    base_off=0.006, puff=None, fold_amp=0.0035, seed=3, thickness=0.004, tails=True,
                    knot_el=-28.0, tail_len=0.17, tail_w=0.045):
    """Parametric tied headscarf.  The cloth is a grid in (azimuth, elevation) around the head centre C, ray-projected
    onto the scalp and pushed out by `base_off` + puff(az, el, t) (hair volume under the cloth) + gathered folds that
    radiate towards the knot at the nape.  Edge elevation (degrees) e(az) = a0 + a1 cos az + a2 cos 2az, or edge_fn."""
    rnd = random.Random(seed)
    tree = bvh_of(head_objs)
    a0, a1, a2 = edge

    def e_of(az):
        if edge_fn:
            return math.radians(edge_fn(az))
        return math.radians(a0 + a1 * math.cos(az) + a2 * math.cos(2 * az))

    def surf(d):
        o = C + d * 0.35
        hit = tree.ray_cast(o, -d, 0.5)
        if hit[0] is None:
            return C + d * 0.09, d
        return hit[0], hit[1]

    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    grid = []
    ph = [rnd.uniform(0, 6.28) for _ in range(4)]
    for r in range(nrows + 1):
        t = r / nrows
        row = []
        for k in range(naz):
            az = -math.pi + 2 * math.pi * k / naz
            el0 = e_of(az)
            el = el0 + (math.radians(88) - el0) * (t ** 0.85)
            d = head_dir_vec(az, el)
            p, n = surf(d)
            off = base_off + (puff(az, el, t) if puff else 0.0)
            # folds gather towards the knot (back, low): amplitude grows towards the nape, along the edge
            back = max(0.0, -math.cos(az)) ** 1.5
            fold = fold_amp * (0.35 + back) * (1 - t) ** 0.6 * math.sin(az * 11 + ph[0] + 2.0 * t) \
                + fold_amp * 0.5 * math.sin(az * 5 + el * 7 + ph[1])
            if r == 0:
                off += 0.0025  # rolled hem
            q = p + n * (off + fold)
            row.append(bm.verts.new(q))
        grid.append(row)
    for r in range(nrows):
        for k in range(naz):
            k2 = (k + 1) % naz
            f = bm.faces.new((grid[r][k], grid[r][k2], grid[r + 1][k2], grid[r + 1][k]))
            for lp, (kk, rr) in zip(f.loops, ((k, r), (k + 1, r), (k + 1, r + 1), (k, r + 1))):
                lp[uvl].uv = (kk / naz * 3.0, rr / nrows * 1.0)
    # pole
    top = bm.verts.new(sum((v.co for v in grid[-1]), Vector()) / naz + Vector((0, 0, 0.002)))
    for k in range(naz):
        k2 = (k + 1) % naz
        f = bm.faces.new((grid[-1][k], grid[-1][k2], top))
        for lp, uv in zip(f.loops, ((k / naz * 3.0, 1.0), ((k + 1) / naz * 3.0, 1.0), ((k + 0.5) / naz * 3.0, 1.05))):
            lp[uvl].uv = uv
    bm.normal_update()
    # make normals point outward
    if sum((f.normal.dot(f.calc_center_median() - C) for f in bm.faces)) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons:
        p.use_smooth = True
    if thickness:
        s = o.modifiers.new('solid', 'SOLIDIFY'); s.thickness = thickness; s.offset = -1.0; s.use_rim = True
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_apply(modifier='solid')
    parts = [o]
    # knot + tails at the nape
    if tails:
        d = head_dir_vec(math.pi, math.radians(knot_el)); p, n = surf(d)
        nape = p + n * (base_off + 0.012)
        bmk = bmesh.new()
        for sx, sc in ((-0.016, 1.0), (0.016, 0.9)):
            res = bmesh.ops.create_icosphere(bmk, subdivisions=1, radius=0.019 * sc)
            for v in res['verts']:
                v.co = Vector((v.co.x * 1.25, v.co.y * 0.85, v.co.z * 0.85)) + nape + Vector((sx, 0.004, 0))
        mk = bpy.data.meshes.new(name + '_knot'); bmk.to_mesh(mk); bmk.free()
        ko = bpy.data.objects.new(name + '_knot', mk); bpy.context.scene.collection.objects.link(ko)
        for p_ in mk.polygons:
            p_.use_smooth = True
        uvk = mk.uv_layers.new(name='UVMap')
        for li, l in enumerate(mk.loops):
            co = mk.vertices[l.vertex_index].co - nape
            uvk.data[li].uv = (0.5 + co.x * 8, 0.5 + co.z * 8)
        parts.append(ko)
        for side in (-1, 1):
            pts = [nape + Vector((0.012 * side, 0.012, -0.012))]
            for i in range(6):
                pts.append(pts[-1] + Vector((0.006 * side + 0.004 * math.sin(i * 1.3 + side), 0.007 - 0.001 * i, -tail_len / 6)))
            tl = build_cards([pts], [tail_w * (1.0 if side < 0 else 0.85)], 1, name + '_tail', nape - Vector((0, 0.3, 0)),
                             rnd=random.Random(side + 5), flat_normal_fn=lambda p: Vector((0, 1, 0)))
            s = tl.modifiers.new('solid', 'SOLIDIFY'); s.thickness = 0.003; s.offset = 0
            with bpy.context.temp_override(object=tl, active_object=tl):
                bpy.ops.object.modifier_apply(modifier='solid')
            parts.append(tl)
    if len(parts) > 1:
        o = V.join(parts, name)
    return o


def head_center(rig):
    b = rig.data.bones['head']
    M = rig.matrix_world @ b.matrix_local
    H = M.translation.copy(); Y = M.to_3x3().col[1].normalized()
    return H + Y * b.length * 0.42 + Vector((0, 0.012, 0))
