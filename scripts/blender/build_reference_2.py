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
    load_asset('oil-bottle-procedural')
    body = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == 1], context='FACES')
    bm.to_mesh(body.data)
    bm.free()
    white = plastic('White HDPE', (247,248,248), .37, 43)
    yellow = plastic('Yellow polypropylene', (255,224,0), .31)
    body.data.materials.clear()
    body.data.materials.append(white)
    for layer in list(body.data.uv_layers):
        body.data.uv_layers.remove(layer)
    def neck(name, profile, mat, n):
        o = lathe(name, profile, mat, n)
        o.location.x = -.0411
    neck('Neck flange', [(0,178),(22,178),(21.5,182),(20.1,186),(19.7,187),(17.6,187.4),(17.6,192),(0,192)], white, 128)
    ribbed = lambda a: 18.5 + .56 * max(0, math.cos(72*a))
    neck('Knurled screw cap', [(0,187.5),(18.1,187.5),(18.5,188),(18.5,189.3),
         (18,189.5),(18,189.8),(18.5,190),(ribbed,190.6),(ribbed,203.4),
         (18.5,204),(18.1,204.5),(17.5,204.8),(16.4,204.8),(15.7,204.3),(0,204.2)], yellow, 576)
    for z,w in [(15,45),(27,32),(39,17)]:
        rings = []
        for t in np.linspace(-1.55,1.55,48):
            y = math.sin(t)*w/2
            x = -73.4 + .0023*y*y
            rings.append([(x+1.8*math.cos(a)*math.cos(t),y,z+t*t*.78+2.5*math.sin(a)*math.cos(t))
                          for a in np.linspace(0,math.tau,24,endpoint=False)])
        loft('Grip', rings, white, white, white)
    for side in (-1,1):
        for x in range(-52,38,17):
            sheet('Base tread',[rrect(5,22,2,32) + (x,side*15)],-1.7,2,white,.8)
    sheet('Base seam',[rrect(108,5,2,56)+(-9,0)],-1.7,1.5,white,.7)
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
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
