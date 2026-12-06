"""Retarget Quaternius Universal Animation Library (CC0) clips onto MPFB 'game_engine' rigs, in Blender.

Method: per frame, world-space rotation delta of each source bone relative to its rest, applied to the target
bone's rest after aligning the rest bone directions (so a T-pose source drives an A-pose target correctly).
Hips translation is scaled by the hip-height ratio.  Pure matrix math (no depsgraph update per bone).
"""
import bpy, math
from mathutils import Vector, Matrix, Quaternion

UAL1 = {  # Rigify-style DEF bones (UAL 1, Godot/Standard glb) -> MPFB game_engine
    'pelvis': 'DEF-hips', 'spine_01': 'DEF-spine.001', 'spine_02': 'DEF-spine.002', 'spine_03': 'DEF-spine.003',
    'neck_01': 'DEF-neck', 'head': 'DEF-head'}
for s, S in (('l', 'L'), ('r', 'R')):
    UAL1.update({'clavicle_' + s: 'DEF-shoulder.' + S, 'upperarm_' + s: 'DEF-upper_arm.' + S, 'lowerarm_' + s: 'DEF-forearm.' + S,
                 'hand_' + s: 'DEF-hand.' + S, 'thigh_' + s: 'DEF-thigh.' + S, 'calf_' + s: 'DEF-shin.' + S,
                 'foot_' + s: 'DEF-foot.' + S, 'ball_' + s: 'DEF-toe.' + S})
    for f in ('index', 'middle', 'ring', 'pinky'):
        for i in (1, 2, 3):
            UAL1['%s_0%d_%s' % (f, i, s)] = 'DEF-f_%s.0%d.%s' % (f, i, S)
    for i in (1, 2, 3):
        UAL1['thumb_0%d_%s' % (i, s)] = 'DEF-thumb.0%d.%s' % (i, S)

UAL2 = {k: k for k in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01')}
UAL2['head'] = 'Head'
for s in 'lr':
    for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'):
        UAL2['%s_%s' % (b, s)] = '%s_%s' % (b, s)
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        for i in (1, 2, 3):
            UAL2['%s_0%d_%s' % (f, i, s)] = '%s_0%d_%s' % (f, i, s)


def import_source(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    arm = [o for o in new if o.type == 'ARMATURE'][0]
    for o in new:
        if o.type == 'MESH':
            o.hide_render = True; o.hide_set(True)
    return arm


def _depth_order(rig, names):
    def depth(b):
        d = 0
        while b.parent:
            b = b.parent; d += 1
        return d
    return sorted(names, key=lambda n: depth(rig.data.bones[n]))


def retarget(src, action_name, dst, mapping, out_name, n_frames=None, speed=1.0, start=None, hips='pelvis',
             post=None, loop=True):
    """Bake `action_name` of armature `src` onto `dst` as action `out_name`.
    speed < 1 slows the clip down (more output frames).  post(dst, k, t) may add per-frame offsets
    (it receives the output frame index and normalised time) and must only touch pose bones' matrix_basis."""
    act = next(a for a in bpy.data.actions if a.name == action_name or a.name.startswith(action_name + '_') or
               a.name.startswith(action_name))
    src.animation_data_create(); src.animation_data.action = act
    f0, f1 = act.frame_range
    f0 = start if start is not None else f0
    length = (f1 - f0)
    n_out = n_frames or max(2, int(round(length / speed)) + (0 if loop else 1))
    sc = bpy.context.scene
    Ws, Wt = src.matrix_world, dst.matrix_world
    tnames = _depth_order(dst, [t for t in mapping if t in dst.data.bones and mapping[t] in src.data.bones])
    B_rest = {t: dst.data.bones[t].matrix_local.copy() for t in dst.data.bones.keys()}
    Qs0 = {t: (Ws @ src.data.bones[mapping[t]].matrix_local).to_quaternion() for t in tnames}
    Qt0 = {}
    for t in tnames:
        tb = (Wt @ B_rest[t]).to_3x3().normalized()
        sb = (Ws @ src.data.bones[mapping[t]].matrix_local).to_3x3().normalized()
        align = tb.col[1].rotation_difference(sb.col[1])
        Qt0[t] = align @ tb.to_quaternion()
    hs, ht = mapping[hips], hips
    src_hip_rest = Ws @ src.data.bones[hs].head_local
    dst_hip_rest = Wt @ dst.data.bones[ht].head_local
    scale = dst_hip_rest.z / max(1e-4, src_hip_rest.z)
    out = bpy.data.actions.new(out_name); out.use_fake_user = True
    dst.animation_data_create(); dst.animation_data.action = out
    for pb in dst.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    Wt_inv = Wt.inverted()
    for k in range(n_out):
        t = k / n_out if loop else k / max(1, n_out - 1)
        fs = f0 + t * length
        sc.frame_set(int(math.floor(fs)), subframe=fs - math.floor(fs))
        Mpose = {}
        for tn in tnames:
            pbS = src.pose.bones[mapping[tn]]
            Qs = (Ws @ pbS.matrix).to_quaternion()
            Qt = Qs @ Qs0[tn].inverted() @ Qt0[tn]
            R_arm = (Wt_inv.to_3x3() @ Qt.to_matrix())
            bone = dst.data.bones[tn]
            if tn == ht:
                hip = Ws @ pbS.head
                pos_w = dst_hip_rest + (hip - src_hip_rest) * scale
                head = Wt_inv @ pos_w
            else:
                par = bone.parent
                Ppose = Mpose.get(par.name) if par else None
                if Ppose is None and par is not None:
                    Ppose = _pose_of(dst, par.name, Mpose, B_rest)
                head = (Ppose @ B_rest[par.name].inverted() @ B_rest[tn]).translation if par else B_rest[tn].translation
            Mt = Matrix.Translation(head) @ R_arm.to_4x4()
            Mpose[tn] = Mt
            # matrix_basis from armature-space pose
            if bone.parent:
                Pp = Mpose.get(bone.parent.name) or _pose_of(dst, bone.parent.name, Mpose, B_rest)
                rel = B_rest[bone.parent.name].inverted() @ B_rest[tn]
                basis = rel.inverted() @ Pp.inverted() @ Mt
            else:
                basis = B_rest[tn].inverted() @ Mt
            pb = dst.pose.bones[tn]
            pb.matrix_basis = basis
        if post:
            post(dst, k, t)
        for tn in tnames:
            pb = dst.pose.bones[tn]
            pb.keyframe_insert('rotation_quaternion', frame=k + 1)
            if tn == ht:
                pb.keyframe_insert('location', frame=k + 1)
    if loop:  # close the loop: last key = first key
        for fc in out.fcurves:
            if len(fc.keyframe_points):
                v = fc.keyframe_points[0].co[1]
                fc.keyframe_points.insert(n_out + 1, v)
    dst.animation_data.action = None
    print('[retarget]', action_name, '->', out_name, n_out, 'frames')
    return out


def _pose_of(dst, name, Mpose, B_rest):
    """Armature-space pose matrix of an unmapped bone (its basis is identity) given its parent's pose."""
    b = dst.data.bones[name]
    if name in Mpose:
        return Mpose[name]
    if b.parent is None:
        M = B_rest[name] @ dst.pose.bones[name].matrix_basis
    else:
        Pp = _pose_of(dst, b.parent.name, Mpose, B_rest)
        M = Pp @ B_rest[b.parent.name].inverted() @ B_rest[name] @ dst.pose.bones[name].matrix_basis
    Mpose[name] = M
    return M
