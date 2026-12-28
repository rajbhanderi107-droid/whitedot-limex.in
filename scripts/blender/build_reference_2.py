"""Restore the photographed tray and oil can details, retaining the original moulds."""
import sys
from pathlib import Path
import bmesh
from mathutils.kdtree import KDTree
sys.path.insert(0, str(Path(__file__).parent))
from casekit import *


def load_asset(name):
    reset()
    bpy.ops.import_scene.gltf(filepath=str(MODEL / (name + '.glb')))


def save(name, animated=False):
    bpy.ops.export_scene.gltf(filepath=str(MODEL / (name + '.glb')), export_format='GLB',
                              export_apply=True, export_animations=animated,
                              export_animation_mode='NLA_TRACKS')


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
    """Puts a ribbed ladder base, inside the body outline, under the published can. Safe to run again.

    Blender without a Draco library needs the file unpacked first: gltf-transform cp in.glb out.glb.
    """
    load_asset('08-food-oil-can')
    body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    body.data.transform(body.matrix_world)
    body.matrix_world = Matrix.Identity(4)
    # Find the old base parts on a welded copy, then drop them from the untouched mesh so its smoothing is kept.
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
    todo, gone = set(bm.verts), []
    while todo:
        stack = [todo.pop()]
        part = list(stack)
        while stack:
            for e in stack.pop().link_edges:
                for v in e.verts:
                    if v in todo:
                        todo.remove(v)
                        stack.append(v)
                        part.append(v)
        if min(v.co.z for v in part) < -.0003:
            gone += [v.co.copy() for v in part]
    floor = np.array([v.co for v in bm.verts if v.co.z < .0016]) * 1000
    bm.free()
    if gone:
        tree = KDTree(len(gone))
        for i, co in enumerate(gone):
            tree.insert(co, i)
        tree.balance()
        bm = bmesh.new()
        bm.from_mesh(body.data)
        drop = [v for v in bm.verts if v.co.z < .003 and tree.find(v.co)[2] < 4e-6]
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
        bm.to_mesh(body.data)
        bm.free()
    white = body.data.materials[0]
    ribs = []
    for x in np.linspace(-58, 22, 7):
        half = np.abs(floor[np.abs(floor[:, 0] - x) < 5][:, 1]).max() - 6.5
        ribs.append(sheet('Base rung', [rrect(5, 2 * half, 2.4, 64) + (x, 0)], -.7, .8, white, .5))
    ribs.append(sheet('Base centre bar', [rrect(88, 8, 3, 96) + (-18, 0)], -.7, .8, white, .5))
    for o in ribs:
        project_uvs(o)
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
