"""Build public/models/lucia.glb  (blender -b -P build_lucia.py)

Lúcia Valadares, 34 (CHARACTERS.md §2): MPFB2 human (CC0 assets), 1.62 m, slim, pardo skin with light freckles,
dark circles, chapped lips, small scar through the LEFT eyebrow; moss-green jacket over a black T-shirt, beige
trousers, brown ankle boots, all wet and caked in layered mud (3 days); orange marking tape on the right wrist and
a faded Bonfim ribbon on the left; short dark curly hair (chin length) as alpha cards over a scalp cap.
Clips retargeted from Quaternius UAL 1 (CC0) + procedural ones:
  idle (Idle_Loop), walk (Walk_Loop slowed + tired stoop), run (Jog_Fwd_Loop),
  sit_ground (sitting on the floor hugging the knees, breathing), lie_back (lying on the back, short breaths).
Stages (VZ_FROM=n resumes from .build/lucia_stage{n-1}.blend):
  1 human + clothes + budgets + hair     2 textures + materials     3 animation + export
"""
import bpy, sys, os, math, random, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzlib as V, vzparts as P, vzhuman as H, retarget as RT
from mathutils import Vector, Matrix, Quaternion

B = V.BUILD
TEX = os.path.join(B, 'lucia'); os.makedirs(TEX, exist_ok=True)
OUT = os.path.join(V.REPO, 'public', 'models'); os.makedirs(OUT, exist_ok=True)
FROM = int(os.environ.get('VZ_FROM', '1'))
SCR = os.environ.get('VZ_DL', '/tmp/claude-0/s/251293610934/scratchpad')   # where dl-chars-ual/ was extracted
UAL1 = os.environ.get('VZ_UAL1', SCR + '/dl-chars-ual/ual1/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb')
U = V.MPFB_USER
FPS = 30

SPEC = dict(name='lucia', height=1.62,
            phenotype={"gender": 0.0, "age": 0.57, "muscle": 0.42, "weight": 0.36, "proportions": 0.72, "height": 0.4,
                       "cupsize": 0.35, "firmness": 0.55, "race": {"african": 0.38, "caucasian": 0.54, "asian": 0.08}},
            targets=[("l-cheek-bones-incr", 0.25), ("r-cheek-bones-incr", 0.25), ("nose-flaring-incr", 0.15),
                     ("l-eye-bag-incr", 0.35), ("r-eye-bag-incr", 0.35), ("chin-prominent-incr", 0.1)],
            eyes="high-poly/high-poly.mhclo", eyebrows="eyebrow010/eyebrow010.mhclo", eyelashes="eyelashes02/eyelashes02.mhclo",
            teeth="teeth_base/teeth_base.mhclo",
            clothes=['male_casualsuit05/male_casualsuit05.mhclo', 'toigo_ankle_boots_female/toigo_ankle_boots_female.mhclo'])


def hairline(az):          # lowest elevation (deg) of hair: forehead high, temples, nape low
    return -4 + 26 * math.cos(az) + 3 * math.cos(2 * az) - 26 * max(0.0, -math.cos(az))


def band(name, rig, bone, t, rad_add, width, segs=20):
    """thin cylindrical band around a limb bone at parameter t (wrist tape / ribbon), rigid on the bone"""
    b = rig.data.bones[bone]
    h = rig.matrix_world @ b.head_local; tl = rig.matrix_world @ b.tail_local
    c = h.lerp(tl, t); ax = (tl - h).normalized()
    body = bpy.data.objects['body']
    pts = [body.matrix_world @ v.co for v in body.data.vertices]
    near = [p for p in pts if abs((p - c).dot(ax)) < 0.01]
    rad = sum(((p - c) - ax * (p - c).dot(ax)).length for p in near) / max(1, len(near)) + rad_add
    u = ax.orthogonal().normalized(); w = ax.cross(u)
    import bmesh
    bm_ = bmesh.new(); uvl = bm_.loops.layers.uv.new('UVMap')
    rows = []
    for k in (-0.5, 0.5):
        rows.append([bm_.verts.new(c + ax * width * k + (u * math.cos(2 * math.pi * i / segs) + w * math.sin(2 * math.pi * i / segs)) * rad)
                     for i in range(segs)])
    for i in range(segs):
        f = bm_.faces.new((rows[0][i], rows[0][(i + 1) % segs], rows[1][(i + 1) % segs], rows[1][i]))
        for lp, uv in zip(f.loops, ((i / segs, 0), ((i + 1) / segs, 0), ((i + 1) / segs, 1), (i / segs, 1))):
            lp[uvl].uv = uv
    me = bpy.data.meshes.new(name); bm_.to_mesh(me); bm_.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    P.skin_rigid(o, rig, bone)
    return o


# =================================================================== STAGE 1
if FROM <= 1:
    parts = V.build_human(SPEC)
    rig = parts['rig']; body = parts['body']
    suit = H.find('casualsuit05'); boots = H.find('boots'); eyes = H.find('high-poly'); teeth = H.find('teeth')
    brows = H.find('eyebrow'); lashes = H.find('eyelash')
    for o, n in ((suit, 'suit'), (boots, 'boots'), (eyes, 'eyes'), (teeth, 'teeth'), (brows, 'brows'), (lashes, 'lashes'), (body, 'body')):
        V.finalize_mesh(o); o.name = n; o.data.name = n
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name not in ('suit', 'boots', 'eyes', 'teeth', 'brows', 'lashes', 'body'):
            bpy.data.objects.remove(o, do_unlink=True)
    rig.name = 'lucia_rig'; rig.data.name = 'lucia_rig'
    # tongue etc. hidden; body under the clothes removed
    keep = ['head', 'neck_01', 'hand_l', 'hand_r'] + ['%s_0%d_%s' % (f, i, s) for f in ('thumb', 'index', 'middle', 'ring', 'pinky')
                                                     for i in (1, 2, 3) for s in 'lr']
    # the (men's) jacket sleeves cover the hands: cut them just above the wrist
    def along(o, bone):
        b = rig.data.bones[bone]; h = rig.matrix_world @ b.head_local; t = rig.matrix_world @ b.tail_local
        ax = t - h
        return lambda p: ((p - h).dot(ax) / ax.length_squared, ((p - h) - ax * ((p - h).dot(ax) / ax.length_squared)).length)
    cut = [along(suit, 'lowerarm_l'), along(suit, 'lowerarm_r'), along(suit, 'hand_l'), along(suit, 'hand_r')]
    mw = suit.matrix_world

    def beyond(v):
        p = mw @ v.co
        for k, f in enumerate(cut):
            u, r = f(p)
            if r < 0.09 and ((k < 2 and u > 0.84) or (k >= 2 and u > -0.3)):
                return True
        return False
    V.delete_verts(suit, beyond)
    V.hide_under_cloth(body, [suit, boots], max_dist=0.05, keep_groups=keep, keep_thresh=0.5)
    H.drop_cornea(eyes)
    # 1-2 hairline-level checks
    C = P.head_center(rig)
    body_hi = body.copy(); body_hi.data = body.data.copy(); body_hi.name = 'body_hi'
    bpy.context.scene.collection.objects.link(body_hi)
    for m_ in list(body_hi.modifiers):
        body_hi.modifiers.remove(m_)
    body_hi.hide_render = True
    V.make_vgroup_from_bones(body, 'protect', ['head'], 0.5)
    budgets = {body: 6300, suit: 3100, boots: 650, teeth: 260, eyes: 420}
    for o, t in budgets.items():
        n = H.tris(o)
        if n > t:
            V.decimate(o, t / n, sym=(o is not teeth))
    def bottom(az):        # lower edge of the hair: fringe line at the front, jaw / nape level around
        c = math.cos(az)
        k = min(1.0, max(0.0, (c - 0.55) / 0.3)); k = k * k * (3 - 2 * k)
        return -42 + (12 + 42) * k - 6 * max(0.0, -c)
    cap = H.curly_bob(body, C, bottom, naz=40, nrows=9, volume=0.022, flare=0.16, name='hair', lump=(0.013, 0.004),
                      uv_tiles=(4.0, 1.0))
    cap.name = 'hair_cap'; cap.data.name = 'hair_cap'
    def no_fringe(p):         # keep the eyes clear: no curls rooted below the hairline (review 2026-12: roots from el 15
        az, el = H.head_dir(C, p)   # instead of 30, so a few curls fall over the hard shell edge on the forehead)
        return not (math.cos(az) > 0.55 and el < 15)
    hair = H.fuzz_cards(cap, body, C, keep=no_fringe, n=330, length=(0.04, 0.075), width=(0.014, 0.02), segs=3, name='hair', edge_every=1,
                        edge_len=(0.045, 0.085))
    P.skin_rigid(cap, rig, 'head'); P.skin_rigid(hair, rig, 'head')
    tape = band('tape', rig, 'lowerarm_r', 0.93, 0.004, 0.022)
    ribbon = band('ribbon', rig, 'lowerarm_l', 0.90, 0.003, 0.008, segs=14)
    eL, eR = H.eye_centres(eyes)
    Mh = rig.matrix_world @ rig.data.bones['head'].matrix_local
    fl = Mh.inverted() @ ((eL + eR) / 2 + Vector((0, 0, -0.025)))
    json.dump(list(fl), open(os.path.join(B, 'lucia_face_local.json'), 'w'))
    V.save_blend('lucia_stage1')
else:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(B, 'lucia_stage%d.blend' % (FROM - 1)))

rig = bpy.data.objects['lucia_rig']
O = {n: bpy.data.objects[n] for n in ('body', 'suit', 'boots', 'eyes', 'teeth', 'brows', 'lashes', 'hair', 'hair_cap', 'tape', 'ribbon')}
body = O['body']
for n, o in O.items():
    print('[lucia] tris %-8s %d' % (n, H.tris(o)))

# =================================================================== STAGE 2 textures
if FROM <= 2:
    body_hi = bpy.data.objects['body_hi']
    H.tex('blend', os.path.join(TEX, 'skin_mix.png'),
          os.path.join(U, 'skins/toigo_light_skin_female_freckles/young_lightskinned_female_diffuse_freckles.png'),
          os.path.join(U, 'skins/young_african_female/young_darkskinned_female_diffuse.png'), '0.42')
    H.tex('grade', os.path.join(TEX, 'skin_mix.png'), os.path.join(TEX, 'skin_src'),
          json.dumps(dict(sat=0.8, val=0.95, detail=2.0, nstrength=2.6, base_rough=0.64, dehair=True)))   # review 2026-12: less plastic sheen
    H.tex('eye', os.path.join(U, 'eyes/materials/brown_eye.png'), os.path.join(TEX, 'eyes.png'),
          json.dumps(dict(iris_tint=[0.40, 0.33, 0.27], sclera=[0.93, 0.86, 0.82], size=512)))   # review: iris read maroon
    H.tex('recolor', os.path.join(U, 'teeth/teeth_base/teeth.png'), os.path.join(TEX, 'teeth.png'),
          json.dumps(dict(sat=0.6, val=0.9, tint=[1.0, 0.97, 0.9], size=256)))
    H.tex('recolor', os.path.join(U, 'eyebrows/eyebrow010/eyebrow010.png'), os.path.join(TEX, 'brows.png'),
          json.dumps(dict(sat=0.3, val=0.25, size=256)))
    H.tex('recolor', os.path.join(U, 'eyelashes/eyelashes02/eyelashes02.png'), os.path.join(TEX, 'lashes.png'),
          json.dumps(dict(sat=0.0, val=0.15, size=256)))
    H.tex('hair2', os.path.join(TEX, 'hair.png'), json.dumps(dict(color=[0.06, 0.044, 0.033], size=[512, 1024], cols=8, seed=9,
                                                                    curl=1.0, curl_freq=4.5, wet=0, root_dark=0.35,
                                                                    strands=[35, 60], tip_converge=0.75, spread=0.42,
                                                                    thick=[0.8, 1.3], len_range=[0.7, 1.0], shade=[0.6, 1.1])))
    H.tex('curly', os.path.join(TEX, 'curly.png'), json.dumps(dict(color=[0.05, 0.036, 0.027], n=700, edge_alpha=0.16)))
    H.tex('suit', os.path.join(U, 'clothes/male_casualsuit05/male_casualsuit05_diffuse.png'), os.path.join(TEX, 'suit_src.png'),
          json.dumps(dict(jacket=[0.115, 0.135, 0.075], shirt=[0.028, 0.028, 0.03], pants=[0.25, 0.225, 0.17], size=1024)))   # review: beige read as bare skin under the flashlight
    H.tex('recolor', os.path.join(U, 'clothes/toigo_ankle_boots_female/BootsAnkle.png'), os.path.join(TEX, 'boots_src.png'),
          json.dumps(dict(sat=0.6, val=0.55, tint=[1.0, 0.82, 0.62], size=512)))

    eyes = O['eyes']; teeth = O['teeth']
    H.face_masks(body, eyes, teeth, scar_side='l')
    body_uv = body.data.uv_layers[0].name
    V.make_vgroup_from_bones(body, 'faceuv', ['head'], 0.95)
    V.make_vgroup_from_bones(body, 'handuv', [b.name for b in rig.data.bones if b.name.startswith(('hand_', 'index', 'middle', 'ring', 'pinky', 'thumb'))], 0.5)
    P.uv_repack(body, scale_groups=[('faceuv', 1.7), ('handuv', 1.3)], margin=0.006)
    body.data.uv_layers.active = body.data.uv_layers[body_uv]

    def skin_color(nt, o):
        t = P.tex_node(nt, os.path.join(TEX, 'skin_src_base.png'), body_uv)
        pos = P.position(nt); z = P.sep_z(nt, pos)
        ol = H.attr(nt, 'm_olheira'); lp = H.attr(nt, 'm_lips'); sc = H.attr(nt, 'm_scar')
        c = P.mix(nt, t.outputs['Color'], (0.20, 0.12, 0.12, 1), P.math_node(nt, 'MULTIPLY', ol, 0.55))     # dark circles
        chap = P.ramp(nt, P.noise(nt, 900, 3, 0.6, coord=pos), [(0.4, (0, 0, 0)), (0.62, (1, 1, 1))])
        c = P.mix(nt, c, (0.46, 0.30, 0.27, 1), P.math_node(nt, 'MULTIPLY', lp, 0.45))                       # dry, pale lips
        c = P.mix(nt, c, (0.60, 0.47, 0.42, 1), P.math_node(nt, 'MULTIPLY', P.math_node(nt, 'MULTIPLY', lp, chap), 0.5))
        c = P.mix(nt, c, (0.52, 0.40, 0.35, 1), P.math_node(nt, 'MULTIPLY', sc, 0.8))                       # scar
        # dried mud smears (hands, jaw, forehead) + grime
        n1 = P.noise(nt, 9.0, 6, 0.65, coord=pos); n2 = P.noise(nt, 40.0, 4, 0.6, coord=pos)
        mud = P.ramp(nt, P.math_node(nt, 'ADD', n1, P.math_node(nt, 'MULTIPLY', n2, 0.25)), [(0.62, (0, 0, 0)), (0.70, (1, 1, 1))])
        c = P.mix(nt, c, (0.20, 0.15, 0.10, 1), P.math_node(nt, 'MULTIPLY', mud, 0.35))
        grime = P.ramp(nt, n2, [(0.3, (0.9, 0.88, 0.86)), (0.7, (1, 1, 1))])
        return P.mix(nt, c, grime, 1.0, 'MULTIPLY')

    def skin_rough(nt, o):
        t = P.tex_node(nt, os.path.join(TEX, 'skin_src_rough.png'), body_uv, noncolor=True)
        sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sep.inputs[0])
        pos = P.position(nt)
        wet = P.ramp(nt, P.noise(nt, 6.0, 4, 0.6, coord=pos), [(0.35, (0, 0, 0)), (0.6, (1, 1, 1))])
        r = P.math_node(nt, 'SUBTRACT', sep.outputs['Green'], P.math_node(nt, 'MULTIPLY', wet, 0.18))    # rain-wet patches
        r = P.math_node(nt, 'ADD', r, P.math_node(nt, 'MULTIPLY', H.attr(nt, 'm_lips'), 0.25))              # chapped lips: matte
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
    for an in ('m_olheira', 'm_lips', 'm_scar'):
        if an in body.data.attributes:
            body.data.attributes.remove(body.data.attributes[an])

    suit = O['suit']; boots = O['boots']
    suit_uv = suit.data.uv_layers[0].name; boots_uv = boots.data.uv_layers[0].name
    ground_z = min((boots.matrix_world @ v.co).z for v in boots.data.vertices)

    def muddy(nt, o, src, uv, height_scale=1.0, base_mud=0.0):
        t = P.tex_node(nt, src, uv)
        pos = P.position(nt); z = P.math_node(nt, 'SUBTRACT', P.sep_z(nt, pos), ground_z)
        n1 = P.noise(nt, 4.0, 6, 0.65, coord=pos); n2 = P.noise(nt, 22.0, 5, 0.6, coord=pos)
        # layered mud: thick up to the knees, splashes above, a few smears on the jacket
        hgt = P.math_node(nt, 'SUBTRACT', P.math_node(nt, 'MULTIPLY', n1, 0.35), P.math_node(nt, 'MULTIPLY', z, 0.9 * height_scale))
        thick = P.ramp(nt, P.math_node(nt, 'ADD', hgt, 0.32 + base_mud), [(0.25, (0, 0, 0)), (0.32, (1, 1, 1))])
        splash = P.ramp(nt, P.math_node(nt, 'ADD', n2, P.math_node(nt, 'MULTIPLY', hgt, 0.6)), [(0.55, (0, 0, 0)), (0.62, (1, 1, 1))])
        dry = P.mix(nt, (0.13, 0.095, 0.06, 1), (0.22, 0.165, 0.105, 1), P.noise(nt, 60.0, 3, 0.5, coord=pos))
        c = P.mix(nt, t.outputs['Color'], (0.07, 0.05, 0.032, 1), P.math_node(nt, 'MULTIPLY', splash, 0.8))
        c = P.mix(nt, c, dry, thick)
        grime = P.ramp(nt, P.noise(nt, 10.0, 5, 0.6, coord=pos), [(0.3, (0.78, 0.76, 0.72)), (0.7, (1, 1, 1))])
        return P.mix(nt, c, grime, 1.0, 'MULTIPLY')

    def muddy_rough(nt, o):
        pos = P.position(nt); z = P.math_node(nt, 'SUBTRACT', P.sep_z(nt, pos), ground_z)
        wet = P.ramp(nt, P.math_node(nt, 'ADD', P.noise(nt, 5.0, 4, 0.6, coord=pos), P.math_node(nt, 'MULTIPLY', z, -0.25)),
                     [(0.35, (1, 0.85, 0)), (0.6, (1, 0.45, 0))])
        return wet

    P.bake_emit([suit], lambda nt, o: muddy(nt, o, os.path.join(TEX, 'suit_src.png'), suit_uv), os.path.join(TEX, 'suit_base.png'),
                1024, uv_out=suit_uv)
    P.bake_emit([suit], muddy_rough, os.path.join(TEX, 'suit_rough.png'), 512, uv_out=suit_uv, noncolor=True)
    P.bake_emit([boots], lambda nt, o: muddy(nt, o, os.path.join(TEX, 'boots_src.png'), boots_uv, base_mud=0.1),
                os.path.join(TEX, 'boots_base.png'), 512, uv_out=boots_uv)
    H.tex('recolor', os.path.join(U, 'clothes/male_casualsuit05/male_casualsuit05_normal.png'), os.path.join(TEX, 'suit_normal.png'),
          json.dumps(dict(size=1024)))

    skin = V.pbr_material('lucia_skin', base=os.path.join(TEX, 'skin_base.png'), normal=os.path.join(TEX, 'skin_normal.png'),
                          rough=os.path.join(TEX, 'skin_rough.png'), sss=0.15, normal_strength=0.8)
    V.assign_material(body, skin)
    V.assign_material(suit, V.pbr_material('lucia_clothes', base=os.path.join(TEX, 'suit_base.png'), normal=os.path.join(TEX, 'suit_normal.png'),
                                           rough=os.path.join(TEX, 'suit_rough.png'), spec=0.4))
    V.assign_material(boots, V.pbr_material('lucia_boots', base=os.path.join(TEX, 'boots_base.png'), rough_value=0.7))
    V.assign_material(eyes, H.glossy_eye_material('lucia_eyes', os.path.join(TEX, 'eyes.png')))
    V.assign_material(teeth, V.pbr_material('lucia_teeth', base=os.path.join(TEX, 'teeth.png'), rough_value=0.3))
    V.assign_material(O['brows'], V.pbr_material('lucia_brows', base=os.path.join(TEX, 'brows.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
    V.assign_material(O['lashes'], V.pbr_material('lucia_lashes', base=os.path.join(TEX, 'lashes.png'), alpha_from_base=True, blend='CLIP', rough_value=0.7))
    V.assign_material(O['hair'], V.pbr_material('lucia_hair', base=os.path.join(TEX, 'hair.png'), alpha_from_base=True, blend='CLIP', rough_value=0.62, spec=0.3))
    V.assign_material(O['hair_cap'], V.pbr_material('lucia_hair_cap', base=os.path.join(TEX, 'curly.png'), normal=os.path.join(TEX, 'curly_normal.png'), rough_value=0.62, spec=0.3))
    # review 2026-12: the shell is opaque now (its alpha holes showed bare scalp and a grey patch on the hairline);
    # the curl cards on top still break the silhouette
    O['hair_cap'].data.materials[0].use_backface_culling = False
    V.assign_material(O['tape'], V.pbr_material('lucia_tape', color=(0.85, 0.22, 0.02, 1), rough_value=0.45))
    V.assign_material(O['ribbon'], V.pbr_material('lucia_ribbon', color=(0.55, 0.62, 0.70, 1), rough_value=0.7))
    for o in (O['hair'], O['brows'], O['lashes']):
        o.data.materials[0].use_backface_culling = False
    for o in (body, eyes, teeth, suit, boots):
        for f in o.data.polygons:
            f.use_smooth = True
    V.save_blend('lucia_stage2')

# =================================================================== STAGE 3 animation + export
bpy.context.scene.render.fps = FPS
FACE_LOCAL = json.load(open(os.path.join(B, 'lucia_face_local.json')))
for o in O.values():
    for g in list(o.vertex_groups):
        if g.name not in rig.data.bones:
            o.vertex_groups.remove(g)
    V.limit_weights(o, 4)
    for an in ('sharp_edge', 'sharp_face'):
        if an in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[an])
skinned = V.join([body, O['eyes'], O['teeth'], O['brows'], O['lashes']], 'lucia_body')
clothes = V.join([O['suit'], O['boots'], O['tape'], O['ribbon']], 'lucia_clothes')
hair = V.join([O['hair_cap'], O['hair']], 'lucia_hair')
meshes = [skinned, clothes, hair]
tri = {o.name: H.tris(o) for o in meshes}
print('[lucia] final tris', tri, sum(tri.values()))

P.reset_pose(rig)
lo, hi = P.bbox_eval(meshes)
rest_h = hi.z - lo.z
foot_z = lo.z
src = RT.import_source(UAL1)
src_objs = [o for o in bpy.data.objects if o is src or o.parent is src or (o.parent and o.parent.parent is src)]
hip_rest = (rig.matrix_world @ rig.data.bones['pelvis'].head_local).z


def tired(dst, k, t):
    for n, deg in (('spine_01', 3), ('spine_02', 4), ('spine_03', 3), ('neck_01', 4), ('head', 3)):
        pb = dst.pose.bones[n]
        pb.matrix_basis = pb.matrix_basis @ Matrix.Rotation(math.radians(deg), 4, 'X')


RT.retarget(src, 'Idle_Loop', rig, RT.UAL1, 'idle')
RT.retarget(src, 'Walk_Loop', rig, RT.UAL1, 'walk', speed=0.8, post=tired)
RT.retarget(src, 'Jog_Fwd_Loop', rig, RT.UAL1, 'run')
for o in src_objs:
    bpy.data.objects.remove(o, do_unlink=True)
for a in list(bpy.data.actions):
    if a.name not in ('idle', 'walk', 'run'):
        bpy.data.actions.remove(a)


def pose_sit(rig, breath=0.0):
    """Sitting on the floor, knees pulled up, arms wrapped around the shins, head low."""
    P.reset_pose(rig)
    pel = rig.pose.bones['pelvis']
    hip = P.world_matrix(rig, 'thigh_l').translation
    root = rig.pose.bones['Root']
    root.location = Vector((0, 0, 0))
    P.upd()
    drop = hip.z - 0.105
    root.location = rig.data.bones['Root'].matrix_local.to_3x3().inverted() @ Vector((0, 0.02, -drop)); P.upd()
    H.bend(rig, 'pelvis', -14)
    H.bend(rig, 'spine_01', 16 + breath * 0.6); H.bend(rig, 'spine_02', 15 + breath); H.bend(rig, 'spine_03', 9 + breath)
    H.bend(rig, 'neck_01', 14); H.bend(rig, 'head', 10)
    for s, sx in (('l', 1), ('r', -1)):
        hj = P.world_matrix(rig, 'thigh_' + s).translation
        ank = Vector((hj.x + sx * 0.02, hj.y - 0.36, 0.085))
        H.two_bone(rig, 'thigh_' + s, 'calf_' + s, ank, (sx * 0.15, -0.6, 1.0))
        P.aim(rig, 'foot_' + s, (sx * 0.08, -1.0, -0.42), up=(0, 0, 1), up_axis=2)
    for s, sx in (('l', 1), ('r', -1)):
        P.rot_world(rig, 'clavicle_' + s, Vector((0, 0, 1)), -8 * sx)
        kn = P.world_matrix(rig, 'calf_' + s).translation
        an = P.world_matrix(rig, 'foot_' + s).translation
        shin_mid = kn.lerp(an, 0.38)
        tgt = shin_mid + Vector((-sx * 0.07, -0.085, 0.0))       # hands meet in front of the shins
        H.two_bone(rig, 'upperarm_' + s, 'lowerarm_' + s, tgt, (sx * 1.0, 0.1, -0.5))
        P.aim(rig, 'hand_' + s, (-sx * 1.0, -0.15, -0.25), up=(0, 1, 0.3), up_axis=2)
        H.curl(rig, s, (25, 35, 25), (10, 15, 10))
    P.rot_world(rig, 'head', Vector((0, 0, 1)), 8)


def pose_lie(rig, breath=0.0):
    """Lying on the back (sleep paralysis): arms by the sides, palms down, head turned a little, short breaths."""
    P.reset_pose(rig)
    pb = rig.pose.bones['Root']; pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(-90)); P.upd()
    H.bend(rig, 'spine_02', -breath); H.bend(rig, 'spine_03', -breath * 1.3)
    for s, sx in (('l', 1), ('r', -1)):
        P.aim(rig, 'upperarm_' + s, (sx * 0.30, -1.0, -0.10))
        P.aim(rig, 'lowerarm_' + s, (sx * 0.18, -1.0, -0.12))
        P.aim(rig, 'hand_' + s, (sx * 0.12, -1.0, -0.15), up=(0, 0, -1), up_axis=2)
        H.curl(rig, s, (12, 20, 12), (4, 6, 8))
        P.aim(rig, 'thigh_' + s, (sx * 0.08, -1.0, 0.12))
        P.aim(rig, 'calf_' + s, (sx * 0.03, -1.0, -0.12))
        P.aim(rig, 'foot_' + s, (sx * 0.25, -0.35, 1.0))
    P.rot_world(rig, 'head', P.world_matrix(rig, 'neck_01').to_3x3().col[1], 18)


def bake_loop(name, fn, n, amp, ground=True):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    rig.animation_data_create(); rig.animation_data.action = act
    off = None
    for k in range(n + 1):
        b = amp * 0.5 * (1 - math.cos(2 * math.pi * k / n))
        fn(rig, b)
        if ground:
            if off is None:
                lo_, hi_ = P.bbox_eval(meshes); off = foot_z - lo_.z
            r = rig.pose.bones['Root']
            r.location = r.location + rig.data.bones['Root'].matrix_local.to_3x3().inverted() @ Vector((0, 0, off)); P.upd()
        P.key_pose(rig, k + 1)
    rig.animation_data.action = None
    return act


bake_loop('sit_ground', pose_sit, 4 * FPS, 1.6)        # ~15 breaths/min
bake_loop('lie_back', pose_lie, int(2.2 * FPS), 1.8)    # short, shallow breaths
P.reset_pose(rig)
rig.animation_data_create(); rig.animation_data.action = bpy.data.actions['idle']
bpy.context.scene.frame_set(1)
H.views(rig, os.path.join(B, 'lucia_views.json'), face_local=FACE_LOCAL)
rig.animation_data.action = None; P.reset_pose(rig)
V.save_blend('lucia_stage3')

raw = os.path.join(B, 'lucia_raw.glb')
bpy.ops.object.select_all(action='DESELECT')
for o in meshes + [rig]:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                          export_skins=True, export_animations=True, export_animation_mode='ACTIONS',
                          export_force_sampling=True, export_frame_step=1, export_reset_pose_bones=True,
                          export_def_bones=False, export_morph=False, export_texcoords=True, export_normals=True,
                          export_tangents=False, export_materials='EXPORT', export_image_format='AUTO', export_extras=False,
                          export_optimize_animation_size=True)
print('[lucia] raw', os.path.getsize(raw))
rm = H.rigmap('lucia.glb', rig, rest_h, extra=dict(
    rest_pose='A-pose standing (bind pose)', clips={'idle': 'UAL1 Idle_Loop', 'walk': 'UAL1 Walk_Loop x0.8 + tired stoop',
                                                   'run': 'UAL1 Jog_Fwd_Loop', 'sit_ground': 'procedural (hugging knees, breathing)',
                                                   'lie_back': 'procedural (lying on the back, short breaths)'},
    fps=FPS, in_place=True, triangles=tri,
    notes='Clips are in place (no root motion). Hair is rigid on head; tape/ribbon rigid on the forearms.'))
json.dump(rm, open(os.path.join(OUT, 'lucia.rig.json'), 'w'), indent=2, ensure_ascii=False)
print('[lucia] done')
