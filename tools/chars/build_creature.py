"""Build public/models/creature.glb   (see README.md:  blender -b -P build_creature.py)

Zilá's creature (CHARACTERS.md §6): MPFB human with Zilá's identity (zila_common.py), elongated torso/arms/fingers,
3-bone neck for the permanent backward fold, left leg shorter, rotten nightgown, white wet hair cards half tied by a
rotten black headscarf, seed rosary, long dark broken nails, drowned ashen skin with milky (wet) corneas.

Stages (env VZ_FROM=n resumes from the blend saved at the end of stage n-1):
  1 base human + proportions + gown            -> .build/creature_stage1.blend
  2 budgets, scarf, rosary, fold pose, hair    -> .build/creature_stage2.blend
  3 textures + materials                       -> .build/creature_stage3.blend
  4 postures (actions), export, compress, rig.json
"""
import bpy, bmesh, sys, os, math, random, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzlib as V, vzparts as P, creature_poses as CP
from zila_common import zila_spec
from mathutils import Vector, Matrix

B = V.BUILD
TEX = os.path.join(B, 'creature'); os.makedirs(TEX, exist_ok=True)
PY = 'python3'
FROM = int(os.environ.get('VZ_FROM', '1'))
OUT = os.path.join(V.REPO, 'public', 'models'); os.makedirs(OUT, exist_ok=True)


def tex(*a):
    subprocess.run([PY, '-I', os.path.join(V.HERE, 'textex.py'), *a], check=True)


def find(sub):
    return [o for o in bpy.data.objects if o.type == 'MESH' and sub in o.name][0]


def tris(o):
    return V.tri_count(o, evaluated=False)


# scarf edge (degrees of elevation around the head centre, az 0 = front, +90 = character's left).
# Zilá alive wears it low and even; on the creature it has slipped back on the LEFT side ("metade solta").
def edge_alive(az):
    return -9.5 + 33 * math.cos(az) + 2.5 * math.cos(2 * az)


def edge_creature(az):
    left = max(0.0, math.sin(az)) ** 1.5           # 0 on the right, 1 at the left ear
    return edge_alive(az) + 30 * left + 6 * max(0.0, math.cos(az))


def hairline(az):
    return -6 + 31 * math.cos(az) + 2 * math.cos(2 * az) - 22 * max(0.0, -math.cos(az))


# =================================================================== STAGE 1
if FROM <= 1:
    spec = zila_spec(game=True, mouth_open=0.35, clothes=['toigo_shift_dress/toigo_shift_dress.mhclo',
                                                          'mindfront_nails_03_long/mindfront_nails_03_long.mhclo'])
    spec['height'] = 1.86
    parts = V.build_human(spec)
    rig = parts['rig']; body = parts['body']
    gown = find('dress'); nails = find('nails'); eyes = find('high-poly'); teeth = find('teeth')
    brows = find('eyebrow'); lashes = find('eyelash')
    for o, n in ((gown, 'gown'), (nails, 'nails'), (eyes, 'eyes'), (teeth, 'teeth'), (brows, 'brows'), (lashes, 'lashes'), (body, 'body')):
        V.finalize_mesh(o); o.name = n; o.data.name = n
    rig.name = 'creature_rig'; rig.data.name = 'creature_rig'
    # proportions (CHARACTERS.md §6 Anatomia)
    fac = {'spine_01': 1.18, 'spine_02': 1.18, 'spine_03': 1.12, 'neck_01': 1.35,
           'upperarm_l': 1.15, 'upperarm_r': 1.15, 'lowerarm_l': 1.20, 'lowerarm_r': 1.20,
           'hand_l': 1.15, 'hand_r': 1.15, 'thigh_l': 0.975, 'calf_l': 0.975}
    for s in 'lr':
        for f in ('index', 'middle', 'ring', 'pinky'):
            for i in (1, 2, 3):
                fac['%s_0%d_%s' % (f, i, s)] = 1.25
        for i in (1, 2, 3):
            fac['thumb_0%d_%s' % (i, s)] = 1.18
    P.elongate(rig, fac)
    P.split_bone(rig, 'neck_01', 3, ['neck_01', 'neck_02', 'neck_03'])
    # nightgown: lengthen to mid-shin and flare, then hide the body under it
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
    V.hide_under_cloth(body, [gown], max_dist=0.06, keep_groups=['head', 'neck_01', 'neck_02', 'neck_03', 'upperarm_l', 'upperarm_r',
                                                               'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'calf_l', 'calf_r',
                                                               'foot_l', 'foot_r', 'ball_l', 'ball_r'], keep_thresh=0.5)
    V.save_blend('creature_stage1')
else:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(B, 'creature_stage%d.blend' % (FROM - 1)))

rig = bpy.data.objects['creature_rig']
body = bpy.data.objects['body']; gown = bpy.data.objects['gown']; nails = bpy.data.objects['nails']
eyes = bpy.data.objects['eyes']; teeth = bpy.data.objects['teeth']; brows = bpy.data.objects['brows']; lashes = bpy.data.objects['lashes']
C = P.head_center(rig)

# =================================================================== STAGE 2
if FROM <= 2:
    random.seed(1)

    # eyes: drop the transparent cornea shell (UV island at the bottom-right of the MH eye atlas)
    def drop_faces_by_uv(o, test):
        bm_ = bmesh.new(); bm_.from_mesh(o.data)
        lay = bm_.loops.layers.uv[0]
        kill = [f for f in bm_.faces if test(sum((l[lay].uv for l in f.loops), Vector((0, 0))) / len(f.loops))]
        bmesh.ops.delete(bm_, geom=kill, context='FACES')
        bm_.to_mesh(o.data); bm_.free()
    drop_faces_by_uv(eyes, lambda c: (c - Vector((0.935, 0.065))).length < 0.075)
    # teeth: an old woman's teeth, a few missing (no extra teeth, nothing sharp)
    rr = random.Random(11)
    missing = set()
    for comp in P.loose_parts(teeth):
        if len(comp) >= 200:
            continue
        cc = sum((teeth.data.vertices[i].co for i in comp), Vector()) / len(comp)
        if rr.random() < 0.2 and abs(cc.x) > 0.008:
            missing.update(comp)
    V.delete_verts(teeth, lambda v: v.index in missing)

    # ---- budgets (body+clothes <= 12k incl. scarf/rosary; hair <= 6k)
    print('[creature] body tris before decimation', tris(body))
    body_hi = body.copy(); body_hi.data = body.data.copy(); body_hi.name = 'body_hi'
    bpy.context.scene.collection.objects.link(body_hi)
    for m_ in list(body_hi.modifiers):
        body_hi.modifiers.remove(m_)
    body_hi.hide_render = True
    for o, t in {body: 7500, gown: 1350, teeth: 300, eyes: 560, nails: 280}.items():
        n = tris(o)
        if n > t:
            V.decimate(o, t / n, sym=(o is not teeth))

    # ---- scarf (rotten black lenço), skinned rigidly to the head
    def puff(az, el, t):
        back = max(0.0, -math.cos(az))
        da = ((az - math.pi) + math.pi) % (2 * math.pi) - math.pi
        bun = math.exp(-da ** 2 / 0.6) * math.exp(-(math.degrees(el) + 8) ** 2 / 300)
        return 0.002 + 0.003 * back + 0.014 * bun
    scarf = P.build_headscarf([body], C, name='scarf', edge_fn=edge_creature, puff=puff, naz=36, nrows=7, thickness=0,
                              tail_len=0.16, tail_w=0.034, knot_el=-24, fold_amp=0.004, seed=8)
    P.skin_rigid(scarf, rig, 'head')

    # ---- rosary (lágrima-de-nossa-senhora seeds) + small wooden cross
    neck = rig.matrix_world @ rig.data.bones['neck_01'].head_local
    P.add_chain(rig, ['rosary'], 'spine_03', neck + Vector((0, -0.07, -0.05)), (0, -0.15, -1), 0.16)
    bm_ = bmesh.new()
    nb = 34
    pts = []
    for i in range(nb):
        a = 2 * math.pi * i / nb
        drop = max(0.0, -math.cos(a)) ** 2.2 * 0.20
        pts.append(neck + Vector((math.sin(a) * 0.072, -math.cos(a) * 0.062 + 0.005 - 0.03 * max(0, -math.cos(a)), -0.035 - drop)))
    for p in pts:
        r = bmesh.ops.create_cone(bm_, cap_ends=True, segments=4, radius1=0.0058, radius2=0.0058, depth=0.009)
        for v in r['verts']:
            v.co = Vector((v.co.x, v.co.y, v.co.z)) + p
    low = min(pts, key=lambda p: p.z)
    for dims, off in (((0.008, 0.006, 0.05), (0, 0, -0.035)), ((0.032, 0.006, 0.008), (0, 0, -0.025))):
        r = bmesh.ops.create_cube(bm_, size=1.0)
        for v in r['verts']:
            v.co = Vector((v.co.x * dims[0], v.co.y * dims[1], v.co.z * dims[2])) + low + Vector(off)
    me = bpy.data.meshes.new('rosary'); bm_.to_mesh(me); bm_.free()
    rosary = bpy.data.objects.new('rosary', me); bpy.context.scene.collection.objects.link(rosary)
    me.uv_layers.new(name='UVMap')
    P.attach(rosary, rig)
    gr = rosary.vertex_groups.new(name='rosary'); gs = rosary.vertex_groups.new(name='spine_03'); gn = rosary.vertex_groups.new(name='neck_01')
    for v in rosary.data.vertices:
        dz = neck.z - 0.035 - v.co.z
        a = max(0.0, min(1.0, (dz - 0.03) / 0.08))
        if v.co.y > neck.y - 0.01:
            gn.add([v.index], 1.0, 'REPLACE')
        else:
            gs.add([v.index], 1 - a, 'REPLACE'); gr.add([v.index], a, 'REPLACE')

    # ---- hair: grown in the FOLDED pose (gravity acts on the inverted head), stored back in rest space
    CP.stand_fold(rig)
    P.upd()
    Hr = rig.matrix_world @ rig.data.bones['head'].matrix_local
    Hp = rig.matrix_world @ rig.pose.bones['head'].matrix
    T_pr = Hp @ Hr.inverted(); T_rp = T_pr.inverted(); R_pr = T_pr.to_3x3().normalized()
    collide = P.bvh_of([body, gown, scarf])
    rnd = random.Random(7)

    def dir_of(p):
        d = (p - C).normalized()
        return math.atan2(d.x, -d.y), math.degrees(math.asin(max(-1, min(1, d.z))))

    def root_ok(poly, c, n):
        if (c - C).length > 0.16:
            return False
        az, el = dir_of(c)
        e = edge_creature(az)
        if abs(math.degrees(az)) < 65:          # front hairline stays under the scarf
            return False
        return hairline(az) - 2 < el < e + 2 and el > -48
    roots = P.sample_surface(body, root_ok, 415, seed=3)
    strands = []; widths = []; sides = []
    for p, n in roots:
        az, el = dir_of(p)
        exposed = edge_creature(az) - el          # degrees of scalp visible below the scarf edge
        left = math.sin(az) > 0.2
        if not left and rnd.random() > 0.45:
            continue
        L = rnd.uniform(0.45, 0.78) * (1.0 if left else 0.75)
        # initial direction: down the scalp, away from the crown (rest space), then into pose space
        tan = (Vector((0, 0, -1)) - n * n.z).normalized()
        pp = T_pr @ (p + n * 0.003); nn = (R_pr @ n).normalized(); tt = (R_pr @ tan).normalized()
        pts = P.grow_strand(pp, nn, L, 8, collide, lift=0.12, stiff=0.6, wave=0.006, rnd=rnd, push=0.007,
                            bias=tt * (0.9 if exposed > 6 else 0.3))
        strands.append(pts); widths.append(rnd.uniform(0.008, 0.015) * (1.15 if exposed > 6 else 1.0))
        sides.append('hair_l' if math.sin(az) > 0.35 else ('hair_r' if math.sin(az) < -0.35 else 'hair_b'))
    Cp = T_pr @ C
    hair = P.build_cards(strands, widths, 8, 'hair', Cp, rnd=rnd, twist=0.6)
    # chains: mean strand path of each cluster (pose space) -> rest-space bones under 'head'
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    chains = {}
    for ch in ('hair_l', 'hair_r', 'hair_b'):
        sel = [s for s, sd in zip(strands, sides) if sd == ch]
        if not sel:
            continue
        joints = []
        for t in (0.12, 0.4, 0.7, 1.0):
            acc = Vector()
            for s in sel:
                acc += s[min(len(s) - 1, int(round(t * (len(s) - 1))))]
            joints.append(T_rp @ (acc / len(sel)))
        prev = eb['head']; names = []
        for i in range(3):
            nm = '%s_0%d' % (ch, i + 1)
            b = eb.new(nm); b.head = joints[i]; b.tail = joints[i + 1]; b.parent = prev; b.use_connect = i > 0
            b.align_roll(Vector((0, -1, 0))); prev = b; names.append(nm)
        chains[ch] = names
    bpy.ops.object.mode_set(mode='OBJECT')
    hair.data.transform(T_rp)
    P.attach(hair, rig)
    gh = {n: hair.vertex_groups.new(name=n) for n in ['head'] + [x for c in chains.values() for x in c]}
    # per-vertex strand parameter from the card UV (v = 1 - t); weights along the chain of the card's cluster
    vt = {}
    uv = hair.data.uv_layers[0].data
    for l in hair.data.loops:
        vt[l.vertex_index] = 1.0 - uv[l.index].uv.y
    vert_side = {}
    # cards are built in order; each card has 2 * len(strand) verts
    k = 0
    for s, sd in zip(strands, sides):
        for _ in range(2 * len(s)):
            vert_side[k] = sd; k += 1
    knots = [0.12, 0.4, 0.7, 1.0]
    for v in hair.data.vertices:
        t = vt.get(v.index, 0.0); ch = chains.get(vert_side[v.index])
        if t <= knots[0] or not ch:
            gh['head'].add([v.index], 1.0, 'REPLACE'); continue
        # piecewise: blend head->b1 over [0.12,0.25], then b_i -> b_{i+1} at joints
        if t < 0.25:
            a = (t - 0.12) / 0.13; gh['head'].add([v.index], 1 - a, 'REPLACE'); gh[ch[0]].add([v.index], a, 'REPLACE'); continue
        for i in range(3):
            if t <= knots[i + 1] or i == 2:
                j = min(i + 1, 2)
                a = max(0.0, min(1.0, (t - (knots[i + 1] - 0.08)) / 0.16)) if i < 2 else 0.0
                gh[ch[i]].add([v.index], 1 - a, 'REPLACE')
                if a > 0:
                    gh[ch[j]].add([v.index], a, 'REPLACE')
                break
    P.reset_pose(rig)
    V.save_blend('creature_stage2')
else:
    scarf = bpy.data.objects['scarf']; hair = bpy.data.objects['hair']; rosary = bpy.data.objects['rosary']
    body_hi = bpy.data.objects['body_hi']

for o in [body, gown, teeth, eyes, nails, brows, lashes, scarf, hair, rosary]:
    print('[creature] tris %-10s %d' % (o.name, tris(o)))

# =================================================================== STAGE 3  textures + materials
U = V.MPFB_USER
if FROM <= 3:
    tex('grade', os.path.join(U, 'skins/old_african_female/old_darkskinned_female_diffuse.png'), os.path.join(TEX, 'skin_src'),
        # review 2026-12: the first pass read as healthy warm brown skin; CHARACTERS.md asks for drowned, ashen black skin
        json.dumps(dict(sat=0.42, val=0.86, pallor=0.66, pallor_col=[0.93, 0.98, 1.03], hue_shift=0.02, tint=[0.95, 0.97, 0.98], pallor_lift=0.6, marble=0.45, detail=1.6,
                        base_rough=0.62, dehair=True)))
    tex('eye', os.path.join(U, 'eyes/materials/brown_eye.png'), os.path.join(TEX, 'eyes.png'),
        json.dumps(dict(milky=0.68, sclera=[0.62, 0.60, 0.52], cloud=[0.55, 0.58, 0.59], size=256)))
    tex('recolor', os.path.join(U, 'teeth/teeth_base/teeth.png'), os.path.join(TEX, 'teeth.png'),
        json.dumps(dict(sat=0.5, val=0.72, tint=[1.0, 0.92, 0.75], size=256)))
    tex('recolor', os.path.join(U, 'eyebrows/eyebrow010/eyebrow010.png'), os.path.join(TEX, 'brows.png'),
        json.dumps(dict(sat=0.0, val=0.0, lift=0.62, alpha_mul=0.45, size=256)))
    tex('recolor', os.path.join(U, 'eyelashes/eyelashes02/eyelashes02.png'), os.path.join(TEX, 'lashes.png'),
        json.dumps(dict(sat=0.0, val=0.0, lift=0.2, alpha_mul=0.45, size=256)))
    tex('recolor', os.path.join(U, 'clothes/mindfront_nails_03_long/Nails_03.png'), os.path.join(TEX, 'nails.png'),
        json.dumps(dict(sat=0.25, val=0.22, tint=[0.85, 0.8, 0.7], size=256)))
    # review 2026-12: near-white + glossy cards read as straw/plastic ribbons; dirty wet grey-white with silt instead
    tex('hair2', os.path.join(TEX, 'hair.png'), json.dumps(dict(color=[0.40, 0.395, 0.36], size=[512, 1024], cols=8, seed=5,
                                                                  wet=1, root_dark=0.45, mud=[0.16, 0.16, 0.10], mud_cols=4)))

    body_uv = body.data.uv_layers[0].name
    V.make_vgroup_from_bones(body, 'faceuv', ['head'], 0.95)
    V.make_vgroup_from_bones(body, 'handuv', [b.name for b in rig.data.bones if b.name.startswith(('hand_', 'index', 'middle', 'ring', 'pinky', 'thumb'))], 0.5)
    P.uv_repack(body, scale_groups=[('faceuv', 1.6), ('handuv', 1.3)], margin=0.006)
    body.data.uv_layers.active = body.data.uv_layers[body_uv]

    def skin_color(nt, o):
        t = P.tex_node(nt, os.path.join(TEX, 'skin_src_base.png'), body_uv)
        pos = P.position(nt); z = P.sep_z(nt, pos)
        n1 = P.noise(nt, 5.0, 6, 0.6, coord=pos); n2 = P.noise(nt, 18.0, 4, 0.5, coord=pos)
        # dried clay crust (ochre-grey) rising from the feet + patches; dark green slime below the flood line
        lowz = P.math_node(nt, 'SUBTRACT', 1.0, P.math_node(nt, 'MULTIPLY', z, 1.4), clamp=True)
        crust = P.math_node(nt, 'ADD', P.math_node(nt, 'MULTIPLY', lowz, 0.55), P.math_node(nt, 'MULTIPLY', n1, 0.65))
        crust = P.ramp(nt, crust, [(0.6, (0, 0, 0)), (0.78, (0.85, 0.85, 0.85))])
        c1 = P.mix(nt, t.outputs['Color'], (0.11, 0.095, 0.075, 1), P.math_node(nt, 'MULTIPLY', crust, 0.8))
        slime = P.ramp(nt, n2, [(0.64, (0, 0, 0)), (0.74, (1, 1, 1))])
        flood = P.ramp(nt, z, [(1.25, (1, 1, 1)), (1.45, (0.25, 0.25, 0.25))])
        sl = P.mix(nt, slime, flood, 1.0, 'MULTIPLY')
        sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(sl, sep.inputs[0])
        return P.mix(nt, c1, (0.06, 0.075, 0.045, 1), P.math_node(nt, 'MULTIPLY', sep.outputs[0], 0.6))

    def skin_rough(nt, o):
        t = P.tex_node(nt, os.path.join(TEX, 'skin_src_rough.png'), body_uv, noncolor=True)
        pos = P.position(nt)
        n2 = P.noise(nt, 18.0, 4, 0.5, coord=pos)
        slime = P.ramp(nt, n2, [(0.62, (0, 0, 0)), (0.74, (1, 1, 1))])
        sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sep.inputs[0])
        r = P.math_node(nt, 'ADD', sep.outputs['Green'], 0.02)
        r = P.mix(nt, r, 0.2, slime)              # wet slime is glossy, the dry crust is matte
        comb = nt.nodes.new('ShaderNodeCombineColor')
        nt.links.new(r, comb.inputs['Green']); comb.inputs['Red'].default_value = 1
        return comb.outputs[0]

    P.bake_emit([body], skin_color, os.path.join(TEX, 'skin_base.png'), 1024, uv_out='pack')
    P.bake_emit([body], skin_rough, os.path.join(TEX, 'skin_rough.png'), 1024, uv_out='pack', noncolor=True)
    P.bake_normal_hilo(body_hi, body, os.path.join(TEX, 'skin_normal.png'), 1024, lo_uv='pack',
                       hi_normal_tex=os.path.join(TEX, 'skin_src_normal.png'), hi_uv=body_uv, extrusion=0.02, ray=0.05)
    bpy.data.objects.remove(body_hi, do_unlink=True)
    for nm in [l.name for l in body.data.uv_layers if l.name != 'pack']:
        body.data.uv_layers.remove(body.data.uv_layers[nm])
    body.data.uv_layers['pack'].name = 'UVMap'

    gown_uv = gown.data.uv_layers[0].name

    def gown_color(nt, o):
        pos = P.position(nt); z = P.sep_z(nt, pos)
        weave = P.noise(nt, 900.0, 2, 0.4, coord=pos)
        n1 = P.noise(nt, 3.5, 6, 0.65, coord=pos); n2 = P.noise(nt, 11.0, 5, 0.6, coord=pos)
        base = P.mix(nt, (0.21, 0.20, 0.165, 1), (0.17, 0.165, 0.135, 1), weave)
        olive = P.ramp(nt, P.math_node(nt, 'ADD', n1, P.math_node(nt, 'MULTIPLY', z, -0.12)), [(0.05, (0, 0, 0)), (0.42, (1, 1, 1))])
        c = P.mix(nt, base, (0.055, 0.065, 0.035, 1), P.math_node(nt, 'MULTIPLY', olive, 0.95))
        mud = P.ramp(nt, P.math_node(nt, 'ADD', P.math_node(nt, 'MULTIPLY', z, -1.1), P.math_node(nt, 'MULTIPLY', n2, 0.6)),
                     [(-0.95, (0, 0, 0)), (-0.45, (1, 1, 1))])
        c = P.mix(nt, c, (0.13, 0.09, 0.05, 1), mud)
        grime = P.ramp(nt, n2, [(0.3, (0.75, 0.75, 0.75)), (0.7, (1, 1, 1))])
        return P.mix(nt, c, grime, 1.0, 'MULTIPLY')

    def gown_alpha(nt, o):
        pos = P.position(nt); z = P.sep_z(nt, pos)
        n = P.noise(nt, 9.0, 5, 0.7, coord=pos)
        hem = P.math_node(nt, 'MULTIPLY', P.math_node(nt, 'SUBTRACT', 0.75, z, clamp=True), 1.3)
        return P.ramp(nt, P.math_node(nt, 'ADD', n, hem), [(0.80, (1, 1, 1)), (0.84, (0, 0, 0))])

    def gown_rough(nt, o):
        n1 = P.noise(nt, 3.5, 6, 0.65, coord=P.position(nt))
        return P.ramp(nt, n1, [(0.3, (1, 0.85, 0)), (0.55, (1, 0.45, 0))])

    P.bake_emit([gown], gown_color, os.path.join(TEX, 'gown_rgb.png'), 1024, uv_out=gown_uv)
    P.bake_emit([gown], gown_alpha, os.path.join(TEX, 'gown_alpha.png'), 1024, uv_out=gown_uv, noncolor=True)
    P.bake_emit([gown], gown_rough, os.path.join(TEX, 'gown_rough.png'), 512, uv_out=gown_uv, noncolor=True)

    def scarf_color(nt, o):
        pos = P.position(nt)
        n = P.noise(nt, 40.0, 5, 0.6, coord=pos); w = P.noise(nt, 600.0, 2, 0.5, coord=pos)
        c = P.mix(nt, (0.014, 0.013, 0.012, 1), (0.05, 0.046, 0.04, 1), P.ramp(nt, n, [(0.45, (0, 0, 0)), (0.8, (1, 1, 1))]))
        return P.mix(nt, c, (0.07, 0.08, 0.045, 1), P.ramp(nt, w, [(0.4, (0, 0, 0)), (0.9, (0.5, 0.5, 0.5))]))

    def scarf_alpha(nt, o):
        n = P.noise(nt, 22.0, 5, 0.7, coord=P.position(nt))
        return P.ramp(nt, n, [(0.64, (1, 1, 1)), (0.67, (0, 0, 0))])     # rot holes

    P.bake_emit([scarf], scarf_color, os.path.join(TEX, 'scarf_rgb.png'), 512, uv_out='UVMap')
    P.bake_emit([scarf], scarf_alpha, os.path.join(TEX, 'scarf_alpha.png'), 512, uv_out='UVMap', noncolor=True)
    subprocess.run([PY, '-I', '-c', '''
import sys
from PIL import Image
for a_, m_, o_ in zip(*[iter(sys.argv[1:])]*3):
    a=Image.open(a_).convert("RGB"); m=Image.open(m_).convert("L"); a.putalpha(m); a.save(o_)''',
                    os.path.join(TEX, 'gown_rgb.png'), os.path.join(TEX, 'gown_alpha.png'), os.path.join(TEX, 'gown_base.png'),
                    os.path.join(TEX, 'scarf_rgb.png'), os.path.join(TEX, 'scarf_alpha.png'), os.path.join(TEX, 'scarf_base.png')], check=True)

    skin = V.pbr_material('creature_skin', base=os.path.join(TEX, 'skin_base.png'), normal=os.path.join(TEX, 'skin_normal.png'),
                          rough=os.path.join(TEX, 'skin_rough.png'), sss=0.02, normal_strength=1.0)
    V.assign_material(body, skin)
    V.assign_material(gown, V.pbr_material('creature_gown', base=os.path.join(TEX, 'gown_base.png'), rough=os.path.join(TEX, 'gown_rough.png'),
                                           alpha_from_base=True, blend='CLIP'))
    V.assign_material(eyes, V.pbr_material('creature_eyes', base=os.path.join(TEX, 'eyes.png'), rough_value=0.1, spec=0.8))
    for o in (body, eyes, teeth, nails):
        for f in o.data.polygons:
            f.use_smooth = True
    V.assign_material(teeth, V.pbr_material('creature_teeth', base=os.path.join(TEX, 'teeth.png'), rough_value=0.35))
    V.assign_material(nails, V.pbr_material('creature_nails', base=os.path.join(TEX, 'nails.png'), rough_value=0.4))
    V.assign_material(brows, V.pbr_material('creature_brows', base=os.path.join(TEX, 'brows.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
    V.assign_material(lashes, V.pbr_material('creature_lashes', base=os.path.join(TEX, 'lashes.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
    V.assign_material(scarf, V.pbr_material('creature_scarf', base=os.path.join(TEX, 'scarf_base.png'), alpha_from_base=True, blend='CLIP', rough_value=0.85))
    V.assign_material(hair, V.pbr_material('creature_hair', base=os.path.join(TEX, 'hair.png'), alpha_from_base=True, blend='CLIP', rough_value=0.48, spec=0.45))
    V.assign_material(rosary, V.pbr_material('creature_rosary', color=(0.17, 0.12, 0.10, 1), rough_value=0.4))
    for o in (scarf, hair, gown, brows, lashes):
        o.data.materials[0].use_backface_culling = False
    V.save_blend('creature_stage3')

# =================================================================== STAGE 4  postures, export
for o in [body, gown, eyes, teeth, nails, brows, lashes, scarf, hair, rosary]:
    for g in list(o.vertex_groups):
        if g.name not in rig.data.bones:
            o.vertex_groups.remove(g)
    V.limit_weights(o, 4)
for o in [body, gown, eyes, teeth, nails, brows, lashes, scarf, hair, rosary]:
    for an in ('sharp_edge', 'sharp_face'):
        if an in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[an])
skinned = V.join([body, eyes, teeth, nails, brows, lashes], 'creature_body')
cloth = V.join([gown, scarf, rosary], 'creature_clothes')
hair.name = 'creature_hair'
meshes = [skinned, cloth, hair]
for o in meshes:
    print('[creature] final tris %-18s %d' % (o.name, tris(o)))

# one action per posture (single key) - the stored node pose = stand_fold
rig.animation_data_create()
for name, fn in CP.POSES.items():
    fn(rig)
    if name == 'ceiling':
        P.ground(rig, meshes, 0.0)
        lo, hi = P.bbox_eval(meshes)
        # hang under a 2.4 m ceiling: the gripping hands/feet touch it
        rb = rig.pose.bones['Root']; rb.location = rb.location + Vector((0, 0, 2.4 - hi.z)); P.upd()
    else:
        P.ground(rig, meshes, 0.0)
    act = bpy.data.actions.new(name)
    rig.animation_data.action = act
    P.key_pose(rig, 1)
    act.use_fake_user = True
    rig.animation_data.action = None
CP.stand_fold(rig); P.ground(rig, meshes, 0.0)
lo, hi = P.bbox_eval(meshes)
stand_h = hi.z - lo.z
print('[creature] standing (folded) height %.3f' % stand_h)
V.save_blend('creature_stage4')


def views_json(path, rig, extra_hands=None):
    M = rig.matrix_world @ rig.pose.bones['head'].matrix
    face_t = M @ Vector((0, 0.085, 0.045)); face_d = (M.to_3x3() @ Vector((0, 0.15, 1))).normalized()
    hands = []
    for s in ('r', 'l'):
        Mh = rig.matrix_world @ rig.pose.bones['hand_' + s].matrix
        t = Mh @ Vector((0, 0.07, 0))
        side = Vector((-1 if s == 'r' else 1, 0, 0))
        hands.append(dict(target=list(t), dir=list((Vector((0, -1, 0.25)) + side * 0.6).normalized()), dist=0.55))
    json.dump(dict(face=dict(target=list(face_t), dir=list(face_d), dist=0.55), hands=hands[:1]), open(path, 'w'))


views_json(os.path.join(B, 'creature_views.json'), rig)

raw = os.path.join(B, 'creature_raw.glb')
bpy.ops.object.select_all(action='DESELECT')
for o in meshes + [rig]:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                          export_skins=True, export_animations=True, export_animation_mode='ACTIONS',
                          export_force_sampling=False, export_reset_pose_bones=False, export_rest_position_armature=False,
                          export_def_bones=False, export_morph=False, export_texcoords=True, export_normals=True,
                          export_tangents=False, export_materials='EXPORT', export_image_format='AUTO', export_extras=False)
print('[creature] raw', os.path.getsize(raw))
rest_h = None
P.reset_pose(rig); lo, hi = P.bbox_eval([skinned]); rest_h = hi.z - lo.z
CP.stand_fold(rig); P.ground(rig, meshes, 0.0)
rigmap = dict(model='creature.glb', up='+Y', forward='+Z', rest_pose='A-pose upright (bind pose); the file\'s default node pose is stand_fold',
              rest_height_m=round(rest_h, 3), default_pose_height_m=round(stand_h, 3),
              bones=dict(root='Root', hips='pelvis', spine='spine_01', spine2='spine_02', chest='spine_03', neck='neck_01',
                         neck2='neck_02', neck3='neck_03', head='head',
                         shoulder_l='clavicle_l', shoulder_r='clavicle_r', upperarm_l='upperarm_l', upperarm_r='upperarm_r',
                         forearm_l='lowerarm_l', forearm_r='lowerarm_r', hand_l='hand_l', hand_r='hand_r',
                         thigh_l='thigh_l', thigh_r='thigh_r', shin_l='calf_l', shin_r='calf_r', foot_l='foot_l', foot_r='foot_r',
                         toe_l='ball_l', toe_r='ball_r',
                         thumb_l='thumb_01_l', index_l='index_01_l', middle_l='middle_01_l', ring_l='ring_01_l', pinky_l='pinky_01_l',
                         thumb_r='thumb_01_r', index_r='index_01_r', middle_r='middle_01_r', ring_r='ring_01_r', pinky_r='pinky_01_r'),
              extra_bones=dict(hair_chains=['hair_l_01..03', 'hair_r_01..03', 'hair_b_01..03'], rosary='rosary'),
              fold=dict(bones=CP.NECK, degrees_about_lateral_axis=CP.FOLD,
                        note='Backward fold = rotation about the bone-local X axis (lateral). Unfold = identity rotations.'),
              clips={k: 'single-key posture' for k in CP.POSES},
              notes='Left leg 2.5% shorter (limp). Hair chains are modelled hanging from the folded head: drive them with a '
                    'gravity/pendulum solver at runtime in other postures.')
json.dump(rigmap, open(os.path.join(OUT, 'creature.rig.json'), 'w'), indent=2, ensure_ascii=False)
print('[creature] done')
