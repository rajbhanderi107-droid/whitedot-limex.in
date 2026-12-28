"""Adds the moulded-surface detail tiles to an existing model without changing its shape or colours."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *


def retexture(src, out, gloss=None):
    reset()
    bpy.ops.import_scene.gltf(filepath=str(MODEL / src))
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    size = max(max(o.dimensions) for o in objs)
    box = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    size = max(max(v[i] for v in box) - min(v[i] for v in box) for i in range(3))
    done = {}
    for m in {s.material for o in objs for s in o.material_slots if s.material}:
        b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
        images = [n.image.name for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image] if b else []
        print('MAT', src, m.name, [round(v, 3) for v in b.inputs['Base Color'].default_value[:3]] if b else None, 'rough', round(b.inputs['Roughness'].default_value, 2) if b else None,
              'metal', b.inputs['Metallic'].default_value if b else None, images, len(b.inputs['Base Color'].links) if b else 0)
        if not b or images or b.inputs['Metallic'].default_value > .5:
            m['keepuv'] = True
            continue
        surface(m, gloss or max(.2, min(.5, b.inputs['Roughness'].default_value)), n=512, grain=.0006, wave=.003, vary=.02)
        m['tile'] = size / 4 / MM
        done[m.name] = 1
    for o in objs:
        if not done:
            break
        bpy.context.view_layer.objects.active = o
        o.data.transform(o.matrix_world)
        o.matrix_world.identity()
        if not o.data.uv_layers:
            o.data.uv_layers.new(name='UVMap')
        project_uvs(o)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODEL / out), export_format='GLB', export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('EXPORTED', out, sum(len(o.data.polygons) for o in objs), 'textured', len(done))


for pair in sys.argv[sys.argv.index('--') + 1:]:
    retexture(*pair.split('='))
