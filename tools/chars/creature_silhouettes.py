"""Silhouette test (CHARACTERS.md §6 'Validação'): black creature on a light background in the 4 key postures,
plus a 'read at distance' strip (each posture downscaled as on a 360 px phone screen at ~35 m).
blender -b -P creature_silhouettes.py   ->  docs/img/review/creature_silhouettes.png
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vzlib as V, vzparts as P, vzrender as R, creature_poses as CP
from mathutils import Vector, Matrix
import numpy as np

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.BUILD, 'creature_stage4.blend'))
rig = bpy.data.objects['creature_rig']
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('creature_')]
OUTD = os.path.join(V.REPO, 'docs', 'img', 'review'); os.makedirs(OUTD, exist_ok=True)
R.setup_scene((768, 768), 8)
sc = bpy.context.scene
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
R.clear_lights()
R.world((1, 1, 1), 1.0)
black = bpy.data.materials.new('sil'); black.use_nodes = True
nt = black.node_tree; nt.nodes.clear()
o_ = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
em.inputs[0].default_value = (0, 0, 0, 1); nt.links.new(em.outputs[0], o_.inputs[0])
grey = bpy.data.materials.new('grey'); grey.use_nodes = True
nt = grey.node_tree; nt.nodes.clear()
o_ = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
em.inputs[0].default_value = (0.55, 0.55, 0.55, 1); nt.links.new(em.outputs[0], o_.inputs[0])
for o in meshes:
    o.data.materials.clear(); o.data.materials.append(black)
    for f in o.data.polygons:
        f.material_index = 0
props = []


def prop_box(loc, dims, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    b = bpy.context.active_object; b.scale = dims
    b.data.materials.append(grey); props.append(b)
    return b


def victim():
    # simple lying figure (head towards -Y), grey so it reads apart from the creature
    for loc, dims in (((0, -0.95, 0.10), (0.20, 0.22, 0.20)), ((0, -0.45, 0.11), (0.42, 0.62, 0.20)),
                      ((0.1, 0.35, 0.08), (0.14, 0.95, 0.15)), ((-0.1, 0.35, 0.08), (0.14, 0.95, 0.15))):
        prop_box(loc, dims)


def clear_props():
    for b in props:
        bpy.data.objects.remove(b, do_unlink=True)
    props.clear()


cam = R.camera((0, 0, 0), (0, 1, 0), lens=50, ortho=3.0)
shots = []
for name, view in (('ceiling', (1, 0.35, -0.25)), ('roof', (1, 0.0, 0.05)), ('floor', (1, 0.45, 0.12)), ('bridge', (1, 0.15, 0.05))):
    clear_props()
    CP.POSES[name](rig)
    P.ground(rig, meshes, 0.0)
    if name == 'ceiling':
        lo, hi = P.bbox_eval(meshes)
        rb = rig.pose.bones['Root']; rb.location = rb.location + Vector((0, 0, 2.4 - hi.z)); P.upd()
        prop_box((0, 0, 2.43), (6, 6, 0.06))
    elif name == 'roof':
        # crawling along the ridge (cumeeira): two roof slopes meeting under her
        for sx in (-1, 1):
            prop_box((sx * 1.0 * math.cos(math.radians(25)), 0, -0.03 - 1.0 * math.sin(math.radians(25))), (2.0, 6, 0.06),
                     rot=(0, math.radians(25) * sx, 0))
    elif name == 'floor':
        prop_box((0, 0, -0.03), (6, 6, 0.06))
    elif name == 'bridge':
        victim()
        prop_box((0, 0, -0.03), (6, 6, 0.06))
    lo, hi = P.bbox_eval(meshes)
    c = (lo + hi) / 2
    d = Vector(view).normalized()
    cam.location = c + d * 8; R._look(cam, c)
    cam.data.ortho_scale = max((hi - lo).length * 0.95, 1.6)
    p = os.path.join(V.BUILD, 'sil_%s.png' % name)
    R.render(p); shots.append((name, p))

# compose: 2x2 large + a strip of 4 small (35 m on a 360 px screen ~ a 40-50 px tall figure)
import subprocess
subprocess.run(['python3', '-I', '-c', '''
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]; items = list(zip(sys.argv[2::2], sys.argv[3::2]))
W = 768; big = Image.new("RGB", (W * 2, W * 2 + 200), "white"); d = ImageDraw.Draw(big)
labels = {"ceiling": "teto (rosto para baixo)", "roof": "telhado / cumeeira (rosto para o ceu)",
          "floor": "assoalho, de quatro (rosto para o teto)", "bridge": "captura: ponte sobre a vitima"}
for k, (n, p) in enumerate(items):
    im = Image.open(p).convert("RGB"); big.paste(im, ((k % 2) * W, (k // 2) * W))
    d.text(((k % 2) * W + 12, (k // 2) * W + 10), labels.get(n, n), fill=(90, 90, 90))
# distance strip: each posture shrunk to ~48 px (35 m on a 360 px-tall phone view), then shown 3x nearest-neighbour
for k, (n, p) in enumerate(items):
    im = Image.open(p).convert("L").resize((48, 48), Image.BILINEAR).resize((144, 144), Image.NEAREST)
    big.paste(im.convert("RGB"), (30 + k * 370, W * 2 + 40))
d.text((12, W * 2 + 8), "leitura a distancia: cada postura reduzida a ~48 px (35 m numa tela de 360 px), ampliada 3x", fill=(90, 90, 90))
big.save(out)
''', os.path.join(OUTD, 'creature_silhouettes.png')] + [x for n, p in shots for x in (n, p)], check=True)
print('[sil] done')
