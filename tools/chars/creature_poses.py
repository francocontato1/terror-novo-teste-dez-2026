"""Creature postures (CHARACTERS.md §6): stand_fold (stored default), ceiling, roof, floor, bridge.

All poses are built in world space on the MPFB game_engine rig (+ neck_02/neck_03 split, hair_* chains).
The defining trait is the permanent backward fold of the neck/head: `fold()` is applied in every posture.
"""
import math
from mathutils import Vector, Matrix, Quaternion
import vzparts as P

NECK = ['neck_01', 'neck_02', 'neck_03', 'head']
FOLD = [-52.0, -50.0, -48.0, -22.0]          # degrees about the body's lateral axis (total ~ -172)
FINGERS = ['index', 'middle', 'ring', 'pinky']


def lateral(rig):
    return P.world_matrix(rig, 'spine_03').to_3x3().normalized().col[0]


def fold(rig, scale=1.0, extra_head=0.0):
    L = lateral(rig)
    for n, a in zip(NECK, FOLD):
        P.rot_world(rig, n, L, a * scale + (extra_head if n == 'head' else 0.0))


def bend(rig, bone, deg):
    """Bend a spine bone forward (+) / backward (-) about the body's lateral axis."""
    P.rot_world(rig, bone, lateral(rig), deg)


def curl(rig, side, amount=(15, 20, 15), thumb=(5, 10, 10), spread=0.0):
    for f in FINGERS:
        for i, a in enumerate(amount):
            P.rot_local(rig, '%s_0%d_%s' % (f, i + 1, side), 'X', a)
    for i, a in enumerate(thumb):
        P.rot_local(rig, 'thumb_0%d_%s' % (i + 1, side), 'X', a)


def root_rot(rig, axis, deg, loc=None):
    pb = rig.pose.bones['Root']
    pb.rotation_mode = 'QUATERNION'
    # Root's local frame == world frame (rest matrix ~ identity)
    pb.rotation_quaternion = Quaternion(Vector(axis), math.radians(deg)) @ pb.rotation_quaternion
    if loc is not None:
        pb.location = loc
    P.upd()


def bone_head(rig, n):
    return P.world_matrix(rig, n).translation


def match_feet(rig, iters=30):
    """Left leg is shorter (Zilá's limp): flex the right knee until both ankles are at the same height."""
    for _ in range(iters):
        dz = bone_head(rig, 'foot_r').z - bone_head(rig, 'foot_l').z
        if abs(dz) < 0.002:
            break
        s = 1 if dz < 0 else -1
        P.rot_world(rig, 'thigh_r', lateral(rig), 1.2 * s)
        P.rot_world(rig, 'calf_r', lateral(rig), -2.4 * s)
        P.rot_world(rig, 'foot_r', lateral(rig), 1.2 * s)


def hang_hair(rig):
    for ch in ('hair_l', 'hair_r', 'hair_b'):
        names = [ch + '_0%d' % i for i in (1, 2, 3)]
        if names[0] in rig.pose.bones:
            P.hang(rig, names, stiff=0.15)


def stand_fold(rig):
    """Default stored pose: standing (rare), tired stoop, arms hanging past the knees, head folded on the back."""
    P.reset_pose(rig)
    bend(rig, 'spine_01', 6); bend(rig, 'spine_02', 7); bend(rig, 'spine_03', 6)
    fold(rig)
    for s, sx in (('l', 1), ('r', -1)):
        P.rot_world(rig, 'clavicle_' + s, Vector((0, 1, 0)), -6 * sx)
        P.aim(rig, 'upperarm_' + s, (0.10 * sx, -0.12, -1))
        P.aim(rig, 'lowerarm_' + s, (0.04 * sx, -0.22, -1))
        P.aim(rig, 'hand_' + s, (0.02 * sx, -0.12, -1), up=(sx * -1.0, 0.0, 0.0), up_axis=2)
        curl(rig, s, (6, 12, 10), (4, 6, 8))
    for s in 'lr':
        P.rot_world(rig, 'thigh_' + s, lateral(rig), 7)
        P.rot_world(rig, 'calf_' + s, lateral(rig), -12)
        P.rot_world(rig, 'foot_' + s, lateral(rig), 5)
    match_feet(rig)
    # hair chains are modelled hanging in this pose: leave them at identity


def _all_fours(rig, low=0.0, splay=0.0):
    """Prone on hands and feet/knees, chest down.  low: 0 = high crawl, 1 = flattened against the surface."""
    P.reset_pose(rig)
    root_rot(rig, (1, 0, 0), 90)               # pitch forward: chest faces -Z
    bend(rig, 'spine_02', -6 - 6 * low); bend(rig, 'spine_03', -4)
    fold(rig, extra_head=-8)
    for s, sx in (('l', 1), ('r', -1)):
        el = 0.55 + 0.35 * low                 # elbow flex when low
        P.aim(rig, 'upperarm_' + s, (0.45 * sx + 0.25 * sx * splay, -0.55, -1.0 + 0.6 * low))
        P.aim(rig, 'lowerarm_' + s, (0.15 * sx, -0.35 + 0.2 * low, -1.0))
        P.aim(rig, 'hand_' + s, (0.25 * sx, -1.0, -0.15), up=(0, 0, -1), up_axis=2)
        curl(rig, s, (10, 25, 25), (5, 5, 10))
        # legs: knees out and down, feet behind, toes clawing
        P.aim(rig, 'thigh_' + s, (0.35 * sx + 0.3 * sx * splay, -0.25 - 0.2 * low, -1.0 + 0.5 * low))
        P.aim(rig, 'calf_' + s, (0.12 * sx, 1.0, -0.25 + 0.15 * low))
        P.aim(rig, 'foot_' + s, (0.0, 0.4, -1.0))
    hang_hair(rig)


def floor(rig):
    _all_fours(rig, low=0.15)


def roof(rig):
    _all_fours(rig, low=0.75, splay=0.6)


def ceiling(rig):
    """Upside-down on the ceiling: chest against the boards, limbs gripping up, folded face looking DOWN."""
    _all_fours(rig, low=0.25, splay=0.9)
    root_rot(rig, (0, 1, 0), 180)
    hang_hair(rig)


def bridge(rig):
    """Capture: kneeling astride the victim's chest facing away from the face, arching backwards so the inverted
    head descends to the victim's face (hands planted behind, beside the victim's head)."""
    P.reset_pose(rig)
    for s, sx in (('l', 1), ('r', -1)):
        P.aim(rig, 'thigh_' + s, (0.32 * sx, -0.35, -1.0))
        P.aim(rig, 'calf_' + s, (0.06 * sx, 1.0, -0.12))
        P.aim(rig, 'foot_' + s, (0.0, 1.0, 0.35))
    bend(rig, 'spine_01', -22); bend(rig, 'spine_02', -30); bend(rig, 'spine_03', -30)
    fold(rig, scale=0.75)
    for s, sx in (('l', 1), ('r', -1)):
        P.aim(rig, 'upperarm_' + s, (0.30 * sx, 0.55, -0.6))
        P.aim(rig, 'lowerarm_' + s, (0.10 * sx, 0.25, -1.0))
        P.aim(rig, 'hand_' + s, (0.1 * sx, 1.0, -0.1), up=(0, 0, -1), up_axis=2)
        curl(rig, s, (15, 25, 25), (5, 10, 10))
    hang_hair(rig)


POSES = {'stand_fold': stand_fold, 'ceiling': ceiling, 'roof': roof, 'floor': floor, 'bridge': bridge}
