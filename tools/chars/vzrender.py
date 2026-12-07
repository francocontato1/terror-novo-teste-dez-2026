"""Review renders (Cycles CPU) for VAZANTE characters."""
import bpy, math, os
from mathutils import Vector


def setup_scene(res=(1024, 1024), samples=48):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.cycles.transparent_max_bounces = 24
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    return sc


def clear_lights():
    for o in list(bpy.data.objects):
        if o.type in ('LIGHT', 'CAMERA') or o.name.startswith('_rv'):
            bpy.data.objects.remove(o, do_unlink=True)


def _look(o, target, up='Y'):
    d = Vector(target) - o.location
    o.rotation_euler = d.to_track_quat('-Z', up).to_euler()


def camera(loc, target, lens=50, ortho=None, name='_rvcam'):
    sc = bpy.context.scene
    c = bpy.data.cameras.new(name)
    c.lens = lens; c.clip_start = 0.01; c.clip_end = 100
    if ortho:
        c.type = 'ORTHO'; c.ortho_scale = ortho
    o = bpy.data.objects.new(name, c)
    sc.collection.objects.link(o)
    o.location = loc; _look(o, target)
    sc.camera = o
    return o


def light(kind, loc, target, energy, color=(1, 1, 1), size=1.0, spot=None, blend=0.3, name='_rvlight'):
    l = bpy.data.lights.new(name, kind)
    l.energy = energy; l.color = color
    if kind == 'AREA':
        l.size = size
    if kind in ('POINT', 'SPOT'):
        l.shadow_soft_size = size
    if kind == 'SPOT':
        l.spot_size = spot or math.radians(35); l.spot_blend = blend
    if kind == 'SUN':
        l.angle = size
    o = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc; _look(o, target)
    return o


def world(color, strength):
    sc = bpy.context.scene
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength


def neutral_rig(center, radius):
    """Soft studio light: grey ambient + key/fill/rim area lights scaled to subject."""
    c = Vector(center); r = radius
    world((0.45, 0.47, 0.5), 0.25)
    light('AREA', c + Vector((1.2, -1.6, 0.9)) * r, c, 38 * r * r, size=1.2 * r, name='_rvkey')
    light('AREA', c + Vector((-1.6, -1.0, 0.2)) * r, c, 12 * r * r, size=1.5 * r, name='_rvfill')
    light('AREA', c + Vector((-0.5, 1.6, 1.0)) * r, c, 30 * r * r, (0.95, 0.97, 1.0), size=0.8 * r, name='_rvrim')


def game_rig(cam_obj, target, radius):
    """Game lighting: near-black night, cold moonlight rim from behind, warm flashlight cone from the camera."""
    world((0.02, 0.025, 0.04), 0.25)
    t = Vector(target); r = radius
    # moon rim: behind-left, high
    light('SUN', t + Vector((-1.0, 2.0, 2.2)), t, 5.0, (0.55, 0.66, 1.0), size=math.radians(1.5), name='_rvmoon')
    # flashlight: from camera, slightly right/below (held in right hand)
    bpy.context.view_layer.update()            # matrix_world is stale right after camera() sets loc/rot
    cm = cam_obj.matrix_world
    pos = cm @ Vector((0.12 * r, -0.10 * r, 0.0))
    d = (cam_obj.location - t).length
    light('SPOT', pos, t, 70 * d * d, (1.0, 0.80, 0.58), size=0.015, spot=math.radians(44), blend=0.5, name='_rvflash')


def render(path):
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path


def bbox(objs):
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        for v in m.vertices:
            p = e.matrix_world @ v.co
            lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
        e.to_mesh_clear()
    return lo, hi
