"""VAZANTE character pipeline - shared Blender helpers.

Runs inside Blender 4.5 LTS (headless) with the MPFB 2.0.x extension installed
(id "mpfb", repository "user_default") and the CC0 MakeHuman asset packs
extracted into MPFB's user data dir.  See tools/chars/README.md.
"""
import bpy, bmesh, os, math, json, random
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
BUILD = os.environ.get('VZ_BUILD', os.path.join(HERE, '.build'))
os.makedirs(BUILD, exist_ok=True)

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.objectservice import ObjectService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

MPFB_SYS = LocationService.get_mpfb_data()
MPFB_USER = LocationService.get_user_data()


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def unit_target(name, race='african'):
    return os.path.join(MPFB_SYS, 'targets', 'expression', 'units', race, name + '.target.gz')


def _build_once(spec, scale):
    reset()
    ph = spec['phenotype']
    bm = HumanService.create_human(True, True, True, True, scale, ph)
    for tname, val in spec.get('targets', []):
        path = tname if os.path.isabs(tname) else TargetService.target_full_path(tname)
        if path is None:
            raise RuntimeError('target not found: ' + tname)
        TargetService.load_target(bm, path, weight=val, name=os.path.basename(path).split('.')[0].replace('-', '_')[:60])
    # feet on ground after detail targets
    low = ObjectService.get_lowest_point(bm)
    bm.location = (0.0, 0.0, abs(low))
    bpy.context.view_layer.objects.active = bm
    bm.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    info = HumanService._create_default_human_info_dict()
    info['rig'] = spec.get('rig', 'game_engine')
    for k in ('eyes', 'eyebrows', 'eyelashes', 'teeth', 'tongue', 'hair'):
        info[k] = spec.get(k, '')
    info['clothes'] = spec.get('clothes', [])
    info['alternative_materials'] = {}
    if info['rig']:
        HumanService._check_add_rig(info, bm)
    HumanService._check_add_bodyparts(info, bm, subdiv_levels=0)
    HumanService._check_add_clothes(info, bm, subdiv_levels=0)
    return bm


def body_height(bm):
    dg = bpy.context.evaluated_depsgraph_get()
    e = bm.evaluated_get(dg)
    zs = [(e.matrix_world @ v.co).z for v in e.data.vertices]
    return max(zs) - min(zs)


def build_human(spec):
    """Build an MPFB human, rescaled so the body is spec['height'] metres tall."""
    bm = _build_once(spec, 0.1)
    h = body_height(bm)
    if 'height' in spec:
        bm = _build_once(spec, 0.1 * spec['height'] / h)
        h = body_height(bm)
    rig = bm.parent
    parts = {'body': bm, 'rig': rig}
    for o in bpy.data.objects:
        if o.type == 'MESH' and o is not bm:
            parts[o.name] = o
    print('[vz] built', spec.get('name'), 'height %.3f' % h)
    return parts


def finalize_mesh(o):
    """Bake shape keys, apply masks (helpers / deleted verts), drop subsurf."""
    bpy.ops.object.mode_set(mode='OBJECT') if bpy.context.object and bpy.context.object.mode != 'OBJECT' else None
    for m in list(o.modifiers):
        if m.type == 'SUBSURF':
            o.modifiers.remove(m)
    if o.data.shape_keys:
        # bake mix into base
        dg = bpy.context.evaluated_depsgraph_get()
        sk = o.data.shape_keys.key_blocks
        co = [0.0] * (len(o.data.vertices) * 3)
        # evaluate mix: basis + sum(value*(key-basis)) honouring relative keys
        basis = sk[0]
        import numpy as np
        n = len(o.data.vertices)
        b = np.empty(n * 3); basis.data.foreach_get('co', b)
        acc = b.copy()
        for k in sk[1:]:
            if k.mute or k.value == 0:
                continue
            kc = np.empty(n * 3); k.data.foreach_get('co', kc)
            rel = np.empty(n * 3); k.relative_key.data.foreach_get('co', rel)
            acc += k.value * (kc - rel)
        o.shape_key_clear()
        o.data.vertices.foreach_set('co', acc)
        o.data.update()
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        if m.type == 'MASK':
            with bpy.context.temp_override(object=o, active_object=o):
                bpy.ops.object.modifier_apply(modifier=m.name)


def tri_count(o, evaluated=True):
    if evaluated:
        dg = bpy.context.evaluated_depsgraph_get()
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        t = sum(len(p.vertices) - 2 for p in m.polygons)
        e.to_mesh_clear()
        return t
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def delete_verts(o, pred):
    bm = bmesh.new(); bm.from_mesh(o.data)
    kill = [v for v in bm.verts if pred(v)]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(o.data); bm.free(); o.data.update()


def group_weight_lookup(o, names):
    """Return per-vertex summed weight for vertex groups whose name is in names."""
    idx = {o.vertex_groups[n].index for n in names if n in o.vertex_groups}
    out = [0.0] * len(o.data.vertices)
    for v in o.data.vertices:
        s = 0.0
        for g in v.groups:
            if g.group in idx:
                s += g.weight
        out[v.index] = s
    return out


def hide_under_cloth(body, cloths, max_dist=0.035, keep_groups=None, keep_thresh=0.3):
    """Delete body faces whose vertices are all covered by cloth (ray along normal hits cloth within max_dist)."""
    dg = bpy.context.evaluated_depsgraph_get()
    trees = []
    for c in cloths:
        bmc = bmesh.new(); bmc.from_mesh(c.data); bmc.transform(c.matrix_world)
        trees.append(BVHTree.FromBMesh(bmc)); bmc.free()
    keep = group_weight_lookup(body, keep_groups) if keep_groups else None
    covered = []
    mw = body.matrix_world
    for v in body.data.vertices:
        if keep and keep[v.index] > keep_thresh:
            covered.append(False); continue
        p = mw @ v.co; n = (mw.to_3x3() @ v.normal).normalized()
        hit = False
        for t in trees:
            r = t.ray_cast(p - n * 0.002, n, max_dist)
            if r[0] is not None:
                hit = True; break
        covered.append(hit)
    bm = bmesh.new(); bm.from_mesh(body.data)
    kill = [f for f in bm.faces if all(covered[v.index] for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(body.data); bm.free(); body.data.update()


def decimate(o, ratio, protect=None, protect_factor=1.0, sym=False):
    """Collapse-decimate, optionally protecting a vertex group (weights 1 => keep detail)."""
    m = o.modifiers.new('dec', 'DECIMATE')
    m.decimate_type = 'COLLAPSE'; m.ratio = ratio
    m.use_collapse_triangulate = False
    if sym:
        m.use_symmetry = True; m.symmetry_axis = 'X'
    if protect and protect in o.vertex_groups:
        m.vertex_group = protect; m.invert_vertex_group = True; m.vertex_group_factor = protect_factor
    # decimate must happen before armature
    while o.modifiers.find('dec') > 0:
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_move_up(modifier='dec')
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier='dec')


def make_vgroup_from_bones(o, name, bones, thresh=0.0, power=1.0):
    w = group_weight_lookup(o, bones)
    g = o.vertex_groups.get(name) or o.vertex_groups.new(name=name)
    for i, x in enumerate(w):
        if x > thresh:
            g.add([i], min(1.0, x) ** power, 'REPLACE')
    return g


def load_image(path, colorspace='sRGB'):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def pbr_material(name, base=None, normal=None, rough=None, rough_value=0.6, color=(0.5, 0.5, 0.5, 1),
                 alpha_from_base=False, sss=0.0, sss_radius=(0.8, 0.35, 0.2), normal_strength=1.0,
                 spec=0.5, coat=0.0, blend='OPAQUE'):
    """glTF-exportable Principled material."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree; N = nt.nodes; L = nt.links
    p = N['Principled BSDF']
    p.inputs['Roughness'].default_value = rough_value
    p.inputs['Base Color'].default_value = color
    p.inputs['Specular IOR Level'].default_value = spec
    if sss > 0:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = sss_radius
        p.inputs['Subsurface Scale'].default_value = 0.01
    if base:
        t = N.new('ShaderNodeTexImage'); t.image = load_image(base); t.location = (-500, 300)
        L.new(t.outputs['Color'], p.inputs['Base Color'])
        if alpha_from_base:
            if blend == 'CLIP':
                rn = N.new('ShaderNodeMath'); rn.operation = 'ROUND'; rn.location = (-200, 150)
                L.new(t.outputs['Alpha'], rn.inputs[0]); L.new(rn.outputs[0], p.inputs['Alpha'])
            else:
                L.new(t.outputs['Alpha'], p.inputs['Alpha'])
    if rough:
        r = N.new('ShaderNodeTexImage'); r.image = load_image(rough, 'Non-Color'); r.location = (-500, 0)
        sep = N.new('ShaderNodeSeparateColor'); sep.location = (-250, 0)
        L.new(r.outputs['Color'], sep.inputs[0]); L.new(sep.outputs['Green'], p.inputs['Roughness'])
    if normal:
        n = N.new('ShaderNodeTexImage'); n.image = load_image(normal, 'Non-Color'); n.location = (-500, -300)
        nm = N.new('ShaderNodeNormalMap'); nm.location = (-250, -300); nm.inputs['Strength'].default_value = normal_strength
        L.new(n.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], p.inputs['Normal'])
    if blend == 'CLIP':
        mat.surface_render_method = 'DITHERED'
    elif blend == 'BLEND':
        mat.surface_render_method = 'BLENDED'
    return mat


def assign_material(o, mat):
    o.data.materials.clear(); o.data.materials.append(mat)
    for p in o.data.polygons:
        p.material_index = 0


def unify_uv(o, name='UVMap'):
    """Keep only the active/render UV layer and call it `name` (joined meshes merge UV layers by name)."""
    me = o.data
    if not me.uv_layers:
        me.uv_layers.new(name=name); return
    keep = next((l for l in me.uv_layers if l.active_render), me.uv_layers.active or me.uv_layers[0])
    for l in [l for l in me.uv_layers if l.name != keep.name]:
        me.uv_layers.remove(l)
    me.uv_layers[0].name = name


def join(objs, name):
    objs = [o for o in objs if o]
    for o in objs:
        unify_uv(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name; o.data.name = name
    return o


def limit_weights(o, n=4):
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=n)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)


def remove_empty_groups(o, rig):
    bones = {b.name for b in rig.data.bones}
    used = set()
    for v in o.data.vertices:
        for g in v.groups:
            if g.weight > 1e-4:
                used.add(g.group)
    for g in list(o.vertex_groups):
        if g.index not in used and g.name not in bones:
            o.vertex_groups.remove(g)
        elif g.name not in bones:
            o.vertex_groups.remove(g)


def export_glb(path, objs, rig=None, animations=False, extra=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    if rig:
        rig.select_set(True)
    for e in (extra or []):
        e.select_set(True)
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
              export_apply=False, export_skins=True, export_animations=animations,
              export_texcoords=True, export_normals=True, export_tangents=False,
              export_materials='EXPORT', export_image_format='AUTO', export_extras=True,
              export_def_bones=False, export_morph=False)
    if animations:
        kw.update(export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                  export_reset_pose_bones=True, export_optimize_animation_size=True, export_anim_single_armature=True)
    bpy.ops.export_scene.gltf(**kw)
    print('[vz] exported', path, os.path.getsize(path))


def save_blend(name):
    p = os.path.join(BUILD, name + '.blend')
    bpy.ops.wm.save_as_mainfile(filepath=p)
    return p
