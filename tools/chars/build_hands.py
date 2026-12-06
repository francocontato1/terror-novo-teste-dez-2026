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


def place_arm(s, hand_R_world, wrist_w, forearm_dir, forearm_len=0.255):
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
    elbow = wrist_w - forearm_dir.normalized() * forearm_len
    pl.matrix = rig.matrix_world.inverted() @ (Matrix.Translation(elbow) @ Rl.to_4x4())
    P.upd()
    # hand: rotation as requested, its head follows the forearm tail
    Mt = P.world_matrix(rig, 'lowerarm_' + s)
    tail = Mt @ Vector((0, rig.data.bones['lowerarm_' + s].length, 0))
    ph.matrix = rig.matrix_world.inverted() @ (Matrix.Translation(tail) @ hand_R_world.to_4x4())
    P.upd()


# ---- right hand: power grip, barrel pointing forward with the thumb on top
Mh, a, n, y, idx, pk, mid = hand_rest_frame('r')
oblique = Quaternion(n, math.radians(-18 if (a.cross(y)).dot(n) > 0 else 18))
a_obl = (oblique @ a).normalized()
c_rest = mid - y * 0.012 + n * (GRIP_R + 0.013)          # cylinder centre in rest pose (world)
R_rest = frame_from(a_obl, n)
beam = (F + RGT * -0.06 + UP * 0.04).normalized()             # barrel axis: forward, a hair inward/up
palm_w = (-RGT * 1.0 + UP * -0.35)                            # palm faces inward (left) and a bit down -> thumb on top
R_w = frame_from(beam, palm_w)
Rot = R_w @ R_rest.inverted()                                 # rest-world -> posed-world rotation of the hand
G = E + F * 0.42 + RGT * 0.155 + UP * -0.205                  # grip point on screen: lower right
hand_head_rest = Mh.translation
wrist = G - Rot @ (c_rest - hand_head_rest)
hand_R = Rot @ Mh.to_3x3().normalized()
fa_dir = (F * 0.62 + RGT * -0.42 + UP * 0.42).normalized()   # forearm from the lower-right corner
place_arm('r', hand_R, wrist, fa_dir)
grip_axis_w = beam; grip_c_w = G

# ---- left hand: relaxed, reaching forward, palm down/in, soft finger curl
Mh, a, n, y, idx, pk, mid = hand_rest_frame('l')
fingers_w = (F + RGT * 0.18 + UP * -0.12).normalized()
palm_l = (UP * -1.0 + RGT * 0.45)
R_w = frame_from(fingers_w, palm_l)          # x = fingers, z = palm
R_rest = frame_from(y, n)
Rot = R_w @ R_rest.inverted()
W_l = E + F * 0.36 + RGT * -0.19 + UP * -0.255
place_arm('l', Rot @ Mh.to_3x3().normalized(), W_l, (F * 0.7 + RGT * 0.3 + UP * 0.5).normalized())


# ------------------------------------------------------------------ fingers: close on the barrel (contact search)
def dist_axis(p):
    v = p - grip_c_w
    return (v - grip_axis_w * v.dot(grip_axis_w)).length


def tail_w(name):
    M = P.world_matrix(rig, name)
    return M @ Vector((0, rig.data.bones[name].length, 0))


def close_finger(chain, clear=(0.011, 0.010, 0.0085), max_deg=105, step=2.0):
    for bn, cl in zip(chain, clear):
        # pick the curl direction that brings the tail towards the barrel
        d0 = dist_axis(tail_w(bn))
        P.rot_local(rig, bn, 'X', step); d1 = dist_axis(tail_w(bn)); P.rot_local(rig, bn, 'X', -step)
        sgn = 1 if d1 < d0 else -1
        tot = 0
        while dist_axis(tail_w(bn)) > GRIP_R + cl and tot < max_deg:
            P.rot_local(rig, bn, 'X', sgn * step); tot += step


for f in FING:
    close_finger(['%s_0%d_r' % (f, i) for i in (1, 2, 3)])
# thumb: oppose and wrap over the index's middle phalanx
close_finger(['thumb_01_r', 'thumb_02_r', 'thumb_03_r'], clear=(0.016, 0.012, 0.009), max_deg=60)
# left: relaxed curve, slightly increasing towards the pinky
for k, f in enumerate(FING):
    for i, ang in enumerate((8 + 4 * k, 14 + 4 * k, 10 + 3 * k)):
        P.rot_local(rig, '%s_0%d_l' % (f, i + 1), 'X', ang)
for i, ang in enumerate((4, 8, 8)):
    P.rot_local(rig, 'thumb_0%d_l' % (i + 1), 'X', ang)

KEEP = {'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'} | {'%s_0%d_%s' % (f, i, s) for f in FING + ['thumb'] for i in (1, 2, 3) for s in 'lr'}

# ------------------------------------------------------------------ lab preview
def lab_render(prefix):
    import vzrender as R
    R.setup_scene((960, 540), 16)
    cam = R.camera(E, E + F, lens=15)
    cam.data.sensor_fit = 'HORIZONTAL'
    R.neutral_rig(E + F * 0.4, 0.8)
    R.render(prefix + '_fp.png')
    t = G
    cam.location = t + (RGT * 0.25 + UP * 0.1 - F * 0.1); R._look(cam, t); cam.data.lens = 50
    R.render(prefix + '_r.png')


if LAB:
    sk = os.path.join(B, 'zila_skin')
    lab_render(LAB)
    sys.exit(0)
