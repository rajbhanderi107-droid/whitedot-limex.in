"""Restore the photographed tray and oil can details, retaining the original moulds."""
import sys
from pathlib import Path
import bmesh
sys.path.insert(0, str(Path(__file__).parent))
from casekit import *


def load_asset(name):
    reset()
    bpy.ops.import_scene.gltf(filepath=str(MODEL / (name + '.glb')))


def save(name, animated=False):
    bpy.ops.export_scene.gltf(filepath=str(MODEL / (name + '.glb')), export_format='GLB',
                              export_apply=True, export_animations=animated,
                              export_animation_mode='NLA_TRACKS', export_vertex_color='ACTIVE', export_all_vertex_colors=False)


def plastic(name, colour, rough, tile=32):
    return surface(material(name, colour, rough), rough, tile=tile, n=512, grain=.0006, wave=.003)


def dish():
    load_asset('lunchbox-tray-four-color-lineup')
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        surface(m, .31, tile=440, n=512, grain=.008, wave=.031)
        uv = m.node_tree.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'Resin'
        for t in list(m.node_tree.nodes):
            if t.type == 'TEX_IMAGE' and t.image.name.endswith(('normal', 'gloss')):
                m.node_tree.links.new(uv.outputs['UV'], t.inputs['Vector'])
    for me in bpy.data.meshes:
        if not me.polygons:
            continue
        me.uv_layers.new(name='Resin')
        me.uv_layers.active_index = len(me.uv_layers)-1
        project_uvs(next(o for o in bpy.data.objects if o.data == me))
        me.uv_layers.active_index = 0
    save('05-hard-dish')


def oil():
    """Sinks the ladder of moulded pockets into the base of the published can. Safe to run again.

    Blender without a Draco library needs the file unpacked first: gltf-transform cp in.glb out.glb.
    """
    load_asset('08-food-oil-can')
    for o in [o for o in bpy.data.objects if o.name.startswith(('Base rung', 'Base centre bar'))]:
        bpy.data.objects.remove(o)
    body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    body.data.transform(body.matrix_world)
    body.matrix_world = Matrix.Identity(4)
    white = body.data.materials[0]
    for o in [o for o in bpy.data.objects if o.name.startswith('Base panel')]:
        bpy.data.objects.remove(o)
    # Open a clean window in the uneven floor, then close it with an even grid that carries the pockets.
    window = [(-62, -20), (-56, -24.5), (28, -24.5), (38, -19), (38, 19), (28, 24.5), (-56, 24.5), (-62, 20)]
    sides = []
    for (ax, ay), (bx, by) in zip(window, window[1:] + window[:1]):
        size = math.hypot(bx - ax, by - ay)
        sides.append(((ay - by) / size, (bx - ax) / size, ax, ay))
    inside = lambda x, y: np.minimum.reduce([(x - ax) * nx + (y - ay) * ny for nx, ny, ax, ay in sides])
    bm = bmesh.new()
    bm.from_mesh(body.data)
    floor = lambda: [f for f in bm.faces if all(v.co.z < .0004 for v in f.verts)]
    for nx, ny, ax, ay in sides:
        faces = floor()
        geom = list({v for f in faces for v in f.verts}) + list({e for f in faces for e in f.edges}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-7, plane_co=(ax * MM, ay * MM, 0), plane_no=(nx, ny, 0))
    drop = [f for f in floor() if inside(*(np.array(f.calc_center_median())[:2] * 1000)) > 0]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    bm.to_mesh(body.data)
    bm.free()
    me = body.data
    normals = [tuple(c.vector) for c in me.corner_normals]
    for p in me.polygons:
        if all(me.vertices[i].co.z < .0004 for i in p.vertices):
            for i in p.loop_indices:
                normals[i] = (0, 0, -1)
    me.normals_split_custom_set(normals)

    x0, x1, count, rung, bar, depth, slope = -60, 36, 6, 4.6, 5, 2.4, 1.6
    step = (x1 - x0 + rung) / count
    xs, ys = np.arange(-63, 39.01, .5), np.arange(-25.5, 25.51, .5)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    a = (X - x0) % step
    d = np.minimum.reduce([a, step - rung - a, np.abs(Y) - bar, inside(X, Y) - 1.5, X - x0, x1 - X])
    s = np.clip(d / slope, 0, 1)
    Z = depth * s * s * (3 - 2 * s) - .03
    n = len(ys)
    at = lambda i, j: i * n + j
    fs = [(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)) for i in range(len(xs) - 1) for j in range(n - 1)
          if inside(xs[i] + .25, ys[j] + .25) > -1]
    panel = mesh('Base panel', [tuple(v) for v in np.column_stack([X.ravel(), Y.ravel(), Z.ravel()])], fs, white, 80)
    if panel.data.polygons[0].normal.z > 0:
        panel.data.flip_normals()
    project_uvs(panel)
    slopes = np.hypot(*np.gradient(Z, .5))
    tone = (1 - .08 * Z.clip(0) / depth - .3 * np.clip(slopes / 2, 0, 1)).ravel()
    layer = panel.data.color_attributes.new('Shade', 'BYTE_COLOR', 'POINT')
    lookup = np.array([v.co for v in panel.data.vertices]) * 1000
    i, j = np.rint((lookup[:, 0] + 63) / .5).astype(int), np.rint((lookup[:, 1] + 25.5) / .5).astype(int)
    tone = tone[i * n + j]
    layer.data.foreach_set('color', np.column_stack([tone, tone, tone, np.ones(len(tone))]).astype(np.float32).ravel())
    panel.data.color_attributes.active_color = layer
    save('08-food-oil-can')


def soap():
    load_asset('soap-stand-procedural')
    for name in ('BaseTray','RimStrip','DrainInsert'):
        bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    lid = bpy.data.objects['Lid']
    lid.animation_data_clear()
    lid.rotation_mode = 'XYZ'
    ivory = plastic('Ivory moulding',(236,233,220),.32)
    sage = plastic('Sage drain',(165,177,141),.24)
    shell = bpy.data.objects['LidBow']
    shell.data.materials.clear()
    shell.data.materials.append(ivory)
    shell.scale.y = .945
    shell.scale.z = 1.08
    def contour(d,z):
        return level(rrect(120+2*d,86+2*d,17+d,640),z)
    wave = np.sin(np.arange(640)*math.tau*32/640)*.77
    tray = [(-7,1.6),(-4,2),(-2,3),(-.8,5),(-.3,7),(0,13+wave),(-.3,13.2+wave),
            (-1.8,13.2+wave),(-2,12.9+wave),(-2.5,7),(-3.2,5.6),(-5,4.2),(-8,3.8)]
    loft('Ivory tray',[contour(*r) for r in tray],ivory,ivory,ivory)
    for x in (-43,43):
        for y in (-27,27):
            sheet('Foot',[rrect(11,7,3,40)+(x,y)],0,2.1,ivory,.55)
    root = bpy.data.objects.new('DrainInsert',None)
    bpy.context.collection.objects.link(root)
    existing = set(bpy.data.objects)
    wall = [(-6,7),(-4.5,7.7),(-3.5,9),(-3,13.35+wave),(.5,13.35+wave),
            (1.1,13.7+wave),(1.2,17.35),(.88,17.57),(1.2,17.83),(1.2,21.65+wave),
            (.8,22+wave),(-.6,22+wave),(-.9,21.7+wave),(-.9,20.8+wave),
            (-3.7,20.8+wave),(-4,20.5+wave),(-4.8,11.5),(-5.5,10),(-7,9),(-7,7),(-6,7)]
    loft('Scalloped insert',[contour(*r) for r in wall],sage)
    slots = [rrect(3.1,h,1.55,80)+(x,0) for x,h in zip(range(-42,43,12),[42,50,50,50,50,50,50,42])]
    sheet('Drain floor',[rrect(108,74,11,160)]+slots,7,9,sage,.32)
    for x in range(-36,37,12):
        sheet('Raised rib',[rrect(3.2,52,1.6,72)+(x,0)],8.7,11.8,sage,1.35)
    for o in set(bpy.data.objects)-existing:
        o.parent = root
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            project_uvs(o)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 1,150
    for obj in (lid,root):
        for frame,k in [(1,0),(32,0),(70,1),(104,1),(142,0),(150,0)]:
            if obj == lid:
                obj.location = (.006*k,0,.0294+.062*k)
                obj.rotation_euler = (0,math.radians(9)*k,0)
                obj.keyframe_insert('rotation_euler',frame=frame)
            else:
                obj.location.z = .03*k
            obj.keyframe_insert('location',frame=frame)
        act = obj.animation_data.action
        track = obj.animation_data.nla_tracks.new()
        track.name = 'Explode'
        track.strips.new(act.name, 1, act)
        obj.animation_data.action = None
    scene.frame_set(1)
    save('07-soap-stand',True)


BUILD = {'05': dish, '07': soap, '08': oil}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
