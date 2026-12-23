"""Case studies 41-44, reconstructed from the supplied product photos (2026-12-23):
41 round 600 ml container, 42 blue filter housing, 43 white threaded filter housing, 44 wide BB 10 filter housing.
Proportions are read off the photos; absolute dimensions are visual estimates, not measured data.
Unbranded by request: maker names, logos and phone numbers are never modelled.
Run: blender -b -t 4 --factory-startup --python this_file.py [-- 41 42 43 44]
"""
from pathlib import Path
import math
import sys
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / 'public/case-study/model'
FONTS = 'C:/Windows/Fonts/'
MM = .001
bpy.context.preferences.filepaths.save_version = 0


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb(*c):
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in (x / 255 for x in c)) + (1,)


def material(name, rgb, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(*rgb)
    b.inputs['Roughness'].default_value = rough
    b.inputs['IOR'].default_value = 1.49
    return m


def finish(o, mat, angle=32, recalc=True):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    o.data.materials.clear()
    o.data.materials.append(mat)
    if recalc:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    return o


def mesh(name, vs, fs, mat, angle=32):
    me = bpy.data.meshes.new(name)
    me.from_pydata([[c * MM for c in v] for v in vs], [], fs)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return finish(o, mat, angle)


def lathe(name, rings, mat, n=192, angle=32):
    """rings: (r, z); r is a number or f(theta). r == 0 closes to a point."""
    dense = rings[:1]
    for (r0, z0), (r1, z1) in zip(rings, rings[1:]):
        k = 1
        if not callable(r0) and not callable(r1):
            k = max(1, math.ceil(math.hypot(r1 - r0, z1 - z0) / 7))
            if abs(z1 - z0) > 60:
                k = 8
        dense += [(r0 + (r1 - r0) * i / k, z0 + (z1 - z0) * i / k) if i < k else (r1, z1) for i in range(1, k + 1)]
    vs, idx, fs = [], [], []
    for r, z in dense:
        if r == 0:
            idx.append([len(vs)])
            vs.append((0, 0, z))
            continue
        idx.append(range(len(vs), len(vs) + n))
        for j in range(n):
            t = math.tau * j / n
            q = r(t) if callable(r) else r
            vs.append((q * math.cos(t), q * math.sin(t), z))
    for a, b in zip(idx, idx[1:]):
        for j in range(n):
            k = (j + 1) % n
            if len(a) == 1:
                fs.append((a[0], b[k], b[j]))
            elif len(b) == 1:
                fs.append((a[j], a[k], b[0]))
            else:
                fs.append((a[j], a[k], b[k], b[j]))
    return mesh(name, vs, fs, mat, angle)


def arc(cx, cz, r, a0, a1, n=10):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def thread(name, z0, z1, root, height, pitch, base, crest, mat, sign=1, n=192):
    """Helical trapezoid ridge standing on a cylinder of radius root, tapering out at both ends."""
    turns = (z1 - z0 - base) / pitch
    steps = int(turns * n)
    vs, fs = [], []
    for i in range(steps + 1):
        t = math.tau * i / n
        fade = min(1, i / (n * .12), (steps - i) / (n * .12))
        z = z0 + base / 2 + pitch * i / n
        tip = root + sign * (height * fade - .3 * (1 - fade))
        for r, dz in ((root - sign * .5, -base / 2), (root, -base / 2), (tip - sign * .3, -crest / 2 - .2), (tip, -crest / 2 + .1),
                      (tip, crest / 2 - .1), (tip - sign * .3, crest / 2 + .2), (root, base / 2), (root - sign * .5, base / 2)):
            vs.append((r * math.cos(t), r * math.sin(t), z + dz))
    for i in range(steps):
        for k in range(8):
            q = (k + 1) % 8
            fs.append((i * 8 + k, i * 8 + q, i * 8 + 8 + q, i * 8 + 8 + k))
    fs += [tuple(range(8)), tuple(range(steps * 8, steps * 8 + 8))]
    return mesh(name, vs, fs, mat, 40)


def rib(name, contour, az, v, w, mat):
    """Strap following a (r, z, protrusion) contour in the plane at azimuth az, offset v sideways."""
    sides = (v - w / 2, v + w / 2)
    e = .7
    cols = []
    for s, inset in ((sides[0], e), (sides[0] + e, 0), (sides[1] - e, 0), (sides[1], e)):
        col = []
        for i, (r, z, h) in enumerate(contour):
            r0, z0, _ = contour[max(0, i - 1)]
            r1, z1, _ = contour[min(len(contour) - 1, i + 1)]
            d = math.hypot(r1 - r0, z1 - z0)
            nr, nz = -(z1 - z0) / d, (r1 - r0) / d
            if nr * r + nz * .001 < 0:
                nr, nz = -nr, -nz
            ro, zo = r + nr * (h - inset), z + nz * (h - inset)
            ri, zi = r - nr * 1.4, z - nz * 1.4
            u = lambda q: math.sqrt(max(q * q - s * s, .01))
            col.append(((u(ro), s, zo), (u(ri), s, zi)))
        cols.append(col)
    vs, fs, n = [], [], len(contour)
    c, si = math.cos(math.radians(az)), math.sin(math.radians(az))
    for col in cols:
        for pair in col:
            for x, y, z in pair:
                vs.append((x * c - y * si, x * si + y * c, z))
    at = lambda k, i, inner: (k * n + i) * 2 + inner
    for i in range(n - 1):
        for k in range(3):
            fs.append((at(k, i, 0), at(k + 1, i, 0), at(k + 1, i + 1, 0), at(k, i + 1, 0)))
            fs.append((at(k, i, 1), at(k, i + 1, 1), at(k + 1, i + 1, 1), at(k + 1, i, 1)))
        for k in (0, 3):
            fs.append((at(k, i, 0), at(k, i + 1, 0), at(k, i + 1, 1), at(k, i, 1)))
    for i in (0, n - 1):
        for k in range(3):
            fs.append((at(k, i, 0), at(k, i, 1), at(k + 1, i, 1), at(k + 1, i, 0)))
    return mesh(name, vs, fs, mat, 40)


def plate(name, outer, inner, z0, z1, mat, e=.5):
    """Raised flat ring (or solid when inner is None) with a softened top edge."""
    grow = lambda pts, d: [(x * (1 + d / math.hypot(x, y)), y * (1 + d / math.hypot(x, y))) for x, y in pts]
    loops = [(outer, z0), (outer, z1 - e), (grow(outer, -e), z1)]
    if inner:
        loops += [(grow(inner, e), z1), (inner, z1 - e), (inner, z0)]
    n, vs, fs = len(outer), [], []
    for pts, z in loops:
        vs += [(x, y, z) for x, y in pts]
    for a in range(len(loops) - 1):
        for j in range(n):
            k = (j + 1) % n
            fs.append((a * n + j, a * n + k, (a + 1) * n + k, (a + 1) * n + j))
    if not inner:
        fs.append(tuple(range(2 * n, 3 * n)))
    return mesh(name, vs, fs, mat, 28)


def poly(n, r, rot=0, corner=0):
    pts = [(r * math.cos(math.radians(rot) + math.tau * i / n), r * math.sin(math.radians(rot) + math.tau * i / n)) for i in range(n)]
    if not corner:
        return pts
    out = []
    for i, (x, y) in enumerate(pts):
        a, b = pts[i - 1], pts[(i + 1) % n]
        p = [x + (a[0] - x) * corner, y + (a[1] - y) * corner]
        q = [x + (b[0] - x) * corner, y + (b[1] - y) * corner]
        for t in (0, .25, .5, .75, 1):
            out.append(((1 - t) ** 2 * p[0] + 2 * t * (1 - t) * x + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * y + t * t * q[1]))
    return out


class Marks:
    """Moulded relief. frame maps the mark plane (x right, y up, z towards viewer) into the part."""

    def __init__(self, frame, mat, relief):
        self.frame, self.mat, self.relief = frame, mat, relief

    def _bake(self, data, name, local):
        tmp = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(tmp)
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp)
        me.transform(Matrix.Scale(MM, 4) @ self.frame @ local)
        o = bpy.data.objects.new(name, me)
        o['relief'] = True
        bpy.context.collection.objects.link(o)
        return finish(o, self.mat, 40, recalc=False)

    def text(self, s, x, y, size, font='arialbd.ttf', rot=0, stretch=1):
        c = bpy.data.curves.new('Mark ' + s, 'FONT')
        c.body, c.size, c.font = s, size, bpy.data.fonts.load(FONTS + font, check_existing=True)
        c.align_x, c.align_y = 'CENTER', 'CENTER'
        c.resolution_u, c.extrude, c.bevel_depth, c.bevel_resolution = 4, self.relief * .7, self.relief * .3, 0
        return self._bake(c, 'Mark ' + s, Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Diagonal((stretch, 1, 1, 1)))

    def stroke(self, pts, width, closed=False, smooth=False, origin=(0, 0), rot=0):
        c = bpy.data.curves.new('Moulded line', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', width / 2, 2, True
        sp = c.splines.new('BEZIER' if smooth else 'POLY')
        points = sp.bezier_points if smooth else sp.points
        points.add(len(pts) - 1)
        for p, (x, y) in zip(points, pts):
            p.co = (x, y, 0) if smooth else (x, y, 0, 1)
            if smooth:
                p.handle_left_type = p.handle_right_type = 'AUTO'
        c.resolution_u, sp.use_cyclic_u = 8, closed
        squash = Matrix.Diagonal((1, 1, min(1, self.relief * 2 / width), 1))
        return self._bake(c, 'Moulded line', Matrix.Translation((*origin, 0)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ squash)

    def rrect(self, w, h, r, width, origin, rot):
        pts = []
        for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (r - w / 2, h / 2 - r, 90), (r - w / 2, r - h / 2, 180), (w / 2 - r, r - h / 2, 270)):
            pts += arc(cx, cy, r, a, a + 90, 4)
        return self.stroke(pts, width, True, origin=origin, rot=rot)

    def ring(self, x, y, r, width):
        return self.stroke(poly(48, r), width, True, origin=(x, y))


def cut(target, x, y, r, z0, z1):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r * MM, depth=(z1 - z0) * MM, location=(x * MM, y * MM, (z0 + z1) / 2 * MM))
    tool = bpy.context.object
    m = target.modifiers.new('cut', 'BOOLEAN')
    m.object, m.operation, m.solver = tool, 'DIFFERENCE', 'EXACT'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier='cut')
    bpy.data.objects.remove(tool)
    bpy.ops.object.select_all(action='DESELECT')
    target.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32))


def shade(o, strength):
    """Bake soft contact shading into vertex colours so relief stays readable on white parts."""
    me = o.data
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    dirs = []
    for i in range(36):
        u, a = (i + .5) / 36, i * 2.39996
        dirs.append((math.sqrt(u) * math.cos(a), math.sqrt(u) * math.sin(a), math.sqrt(1 - u)))
    layer = me.color_attributes.new('Shade', 'FLOAT_COLOR', 'CORNER')
    normals, seen, values = me.corner_normals, {}, []
    for i, loop in enumerate(me.loops):
        n = normals[i].vector
        key = (loop.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key not in seen:
            q = n.to_track_quat('Z', 'Y')
            start, near, far = me.vertices[loop.vertex_index].co + n * .06 * MM, 0, 0
            for d in dirs:
                hit = tree.ray_cast(start, q @ Vector(d), .12)[3]
                if hit is not None:
                    near += max(0, 1 - hit / .009)
                    far += 1 - hit / .12
            seen[key] = max(.5, 1 - strength * (near * .75 + far * .45) / len(dirs))
        values += [seen[key]] * 3 + [1]
    layer.data.foreach_set('color', values)
    me.color_attributes.active_color = layer


def export(filename, strength):
    solids = [o for o in bpy.data.objects if o.type == 'MESH' and not o.get('relief')]
    relief = [o for o in bpy.data.objects if o.get('relief')]

    def join(objects):
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = max(objects, key=lambda o: max(o.dimensions))
        bpy.ops.object.join()
        return bpy.context.object

    body = join(solids)
    shade(body, strength)
    if relief:
        marks = join(relief)
        layer = marks.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'CORNER')
        layer.data.foreach_set('color', [1.0] * len(marks.data.loops) * 4)
        marks.data.color_attributes.active_color = layer
        join([body, marks])
    bpy.ops.export_scene.gltf(filepath=str(MODEL / filename), export_format='GLB', use_selection=True, export_apply=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('EXPORTED', filename, len(bpy.context.object.data.polygons))


# 41 ───────────────────────────────────────────────────────── round 600 ml container
def container():
    reset()
    mat = material('Natural white moulded PP', (214, 214, 211), .27)
    shell = [(0, 1), (52.6, 1), (53.2, .75), (53.7, .2), (54.4, 0), (55.2, .15), (56, .7), (56.5, 1.6), (56.7, 2.6),
             (60.2, 40.6), (60.35, 41.2), (61.9, 41.4), (62.2, 41.7),
             (62.6, 49.2), (62.9, 49.7), (64, 49.9), (64.7, 50.3), (65, 51), (64.8, 51.7), (64.2, 52.2), (63.3, 52.3), (62.4, 52), (61.9, 51.4),
             (61.3, 43), (61, 42.4), (59.6, 42.1), (59.2, 41.6), (55.7, 4.6), (55.1, 3.2), (54, 2.4), (52.4, 2.1),
             (5.6, 2.1), (5.4, 2.25), (5.1, 2.1), (1.7, 2.1), (1.2, 2.5), (0, 2.6)]
    lathe('Container shell with stepped rim', shell, mat, 256)
    lathe('Injection gate nub', [(0, -.1), (.7, 0), (1.1, .5), (1.4, 1.2)], mat, 32)
    for j in range(6):
        a = math.radians(-67 + 60 * j)
        c, s = math.cos(a), math.sin(a)
        box = [(r, v, z) for r in (61.8, 63.2) for v in (-.55, .55) for z in (41.9, 49.6)]
        mesh('Rim skirt rib', [(r * c - v * s, r * s + v * c, z) for r, v, z in box],
             [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat)
    edge = material('Moulded marks catching light', (252, 252, 250), .2)
    k = Marks(Matrix.Translation((0, 0, 1)) @ Matrix.Rotation(math.pi, 4, 'X'), edge, .36)
    t = -9
    at = lambda px, py: ((px - 455) * .166, (950 - py) * .166)
    x, y = at(328, 1109)
    k.rrect(10, 6.6, 1, .42, (x, y), t)
    k.text('FREEZER', x - .25, y - 1.75, 1.95, 'arialbd.ttf', t, .95)
    k.text('\u2605', x - 3.25, y + 1.75, 2.0, 'seguisym.ttf', t)
    k.rrect(6, 2.5, .6, .3, (x + 1.3, y + .95), t)
    k.text('\u2605\u2605\u2605', x + 1.3, y + .95, 1.7, 'seguisym.ttf', t)
    o = at(400, 1135)
    k.rrect(7.4, 6.9, 1, .42, o, t)
    k.stroke([(-2.6, 2.3), (-2.45, .5), (-1.9, -.1), (-.5, -.1), (.05, .5), (.2, 2.3)], .4, True, origin=o, rot=t)
    k.stroke([(-1.2, -.1), (-1.2, -2.3)], .4, origin=o, rot=t)
    k.stroke([(-2.4, -2.4), (0, -2.4)], .4, origin=o, rot=t)
    for px in (1.1, 1.75, 2.4):
        k.stroke([(px, 2.4), (px, .6)], .32, origin=o, rot=t)
    k.stroke([(1.1, .6), (1.75, .1), (2.4, .6)], .32, origin=o, rot=t)
    k.stroke([(1.75, .1), (1.75, -2.5)], .4, origin=o, rot=t)
    x, y = at(470, 1158)
    k.rrect(10, 6.8, 1, .42, (x, y), t)
    k.stroke([(-3.9 + .98 * i, .6 if i % 2 == 0 else 2.3) for i in range(9)], .38, origin=(x, y), rot=t)
    k.text('MICRO', x - .25, y - 1.5, 2.5, 'arialbd.ttf', t, .95)
    k.text('600 ml', *at(387, 1170), 3.1, 'arialbd.ttf', t)
    k.text('\u2679', *at(376, 1197), 4.6, 'seguisym.ttf', t)
    k.text('P.P', *at(372, 1217), 2.2, 'arialbd.ttf', t)
    k.ring(*at(708, 1053), 3.4, .2)
    export('case-41-round-food-container.glb', .85)


# 42 ───────────────────────────────────────────────────────── blue filter housing
def dome(r, top, corner, flat_drop=.9):
    a = arc(r - corner, top - flat_drop - corner, corner, 0, 88, 14)
    return a


def blue_filter():
    reset()
    mat = material('Filter blue moulded PP', (63, 107, 205), .26)
    outer = [(52.6 - .4 * i / 7, 62 + 18 * i) for i in range(8)] + dome(52, 282, 18)
    rings = [(56.4, .8), (56.9, 0), (62.9, 0), (63.4, .5), (63.6, 30.5), (63.1, 32.6), (62.2, 33.9), (55.2, 47.4), (53.6, 49.3), (52.8, 51.4)]
    rings += outer + [(20, 281.75), (10.9, 281.95), (10.7, 281.5), (10.1, 281.5), (9.9, 281.95), (0, 282)]
    inside = [(56.4, .8), (56.2, 4), (56.2, 27)]
    inside += [(56.6, 28), (56.6, 32), (56, 32.8), (50.6, 32.8), (50.2, 32.4), (50, 26.6), (49.6, 26.1), (48.4, 26.1), (48, 26.6), (47.8, 60)]
    inside += [(46.8, 252)] + arc(31, 261, 15.8, 0, 90, 10)
    inside += [(20, 276.8), (19.6, 275.9), (18.4, 275.9), (18, 276.8), (12, 276.8), (11.6, 275.6), (10.4, 275.6), (10, 276.8), (4.6, 276.8), (4.2, 275.2), (0, 275.2)]
    shell = lathe('Housing shell', inside[::-1] + rings[1:], mat, 224)
    for x, y in ((-31, 8), (31, -8)):
        cut(shell, x, y, 2.3, 278.6, 284)
    thread('Socket thread', 3.5, 28, 56.2, 2.7, 7, 4.4, 2.2, mat, -1)
    h_side, h_top = 3.3, 1.7
    contour = [(56.8, 44.5, .9), (54.6, 48.2, 1.7), (52.75, 53.5, h_side), (52.6, 62, h_side), (52.4, 130, h_side), (52.2, 188, h_side)]
    d = dome(52, 282, 18)
    contour += [(r, z, h_side + (h_top - h_side) * i / (len(d) - 1)) for i, (r, z) in enumerate(d)]
    contour += [(28, 281.45, h_top), (22.5, 281.65, h_top)]
    for az in (36, 216):
        for v in (-10.6, 0, 10.6):
            rib('Triple grip rib', contour, az, v, 6.3, mat)
    for az in (124, 304):
        for v in (-6.5, 6.5):
            rib('Double grip rib', contour, az, v, 6.6, mat)
    plate('Raised hexagon web', poly(6, 28.8, 2, .07), poly(6, 18.4, 2, .05), 280.6, 283.25, mat)
    lathe('Gate stub', [(4.6, 281), (4.4, 284.7), (4, 285.1), (0, 285.2)], mat, 48)
    dial = Marks(Matrix.Translation((0, 0, 281.1)), mat, .3)
    for x, y in ((-31, 8), (31, -8)):
        dial.ring(x, y, 4.6, .4)
        dial.ring(x, y, 2.5, .4)
        for i in range(12):
            a = math.tau * i / 12
            dial.stroke([(-.3, 0), (.3, 0)], .3, origin=(x + 3.6 * math.cos(a), y + 3.6 * math.sin(a)), rot=math.degrees(a))
    export('case-42-blue-filter-housing.glb', .6)


# 43 ───────────────────────────────────────────────────────── white threaded filter housing
def white_filter():
    reset()
    mat = material('Filter white moulded PP', (212, 213, 208), .24)
    top = 320
    d = dome(50.6, top, 17)
    rings = [(45.6, .6), (46.2, 0), (47.8, 0), (48.5, .6), (48.8, 6.4), (50.4, 6.9), (50.7, 7.5), (50.9, 14.4), (51.6, 15)]
    rings += [(51.6, 26)]
    thread('Outer thread', 14.8, 38, 51.6, 3.5, 6.2, 4.1, 2.2, mat)
    rings += [(51.6, 37), (61.2, 37), (61.9, 37.4), (62, 38), (62, 41.5)] + arc(54, 41.5, 8, 0, 90, 12)[1:]
    rings += [(52.2, 49.6), (51.6, 50.4), *[(51.4 - .4 * i / 12, 53 + 18.5 * i) for i in range(13)]] + d + [(20, top - .2), (0, top)]
    inside = [(45.6, .6), (45.4, 40), (44.4, 284)] + arc(30.4, 299.4, 14, 0, 90, 10)
    inside += [(17, 313.4), (16.6, 312.5), (15.6, 312.5), (15.2, 313.4), (9.6, 313.4), (9.2, 312.2), (7.4, 312.2), (7, 313.4), (0, 313.4)]
    lathe('Housing shell', inside[::-1] + rings[1:], mat, 224)
    contour = [(51.6, 49, 3.5), (51.4, 53, 3.5), (51.2, 110, 3.5), (51, 180, 3.5)]
    contour += [(r, z, 3.5 - 1.9 * i / (len(d) - 1)) for i, (r, z) in enumerate(d)] + [(27, top - .45, 1.6)]
    for az in (90, 270):
        for v in (-11.2, 0, 11.2):
            rib('Triple grip rib', contour, az, v, 7.6, mat)
    for az in (0, 180):
        for v in (-6.1, 6.1):
            rib('Double grip rib', contour, az, v, 8, mat)
    disc = plate('Raised centre disc', poly(128, 30.2), poly(128, 5.9), top - 1.4, top + 1.3, mat)
    lathe('Recessed gate', [(6.1, top + .15), (2.6, top + .2), (2.3, top + .7), (0, top + .8)], mat, 48)
    k = Marks(Matrix.Translation((0, 0, top + 1.3)), mat, .4)
    gate = Marks(Matrix.Translation((0, 0, top + .4)), mat, .35)
    gate.stroke([(-2.6, 3.3), (-.4, -.8), (1.4, -3.4)], .8, smooth=True)
    gate.stroke([(-.4, -.8), (1.6, -.2), (4.4, 1.4)], .7, smooth=True)
    cx, cy = 0, -20.6
    k.ring(cx, cy, 3.9, .45)
    for i in range(1, 13):
        a = math.radians(90 - 30 * i + 8)
        k.text(str(i), cx + 6.5 * math.cos(a), cy + 6.5 * math.sin(a), 2.7, 'arialbd.ttf', math.degrees(a) - 90, .8 if i > 9 else 1)
    k.stroke([(0, -2.6), (0, 2.6)], .5, origin=(cx, cy), rot=-6)
    k.text('2', cx + 1.7, cy, 3.1, 'arialbd.ttf', 180)
    k.text('5', cx - 1.7, cy, 3.1, 'arialbd.ttf', 180)
    export('case-43-white-filter-housing.glb', .85)


# 44 ───────────────────────────────────────────────────────── wide BB 10 filter housing
def bb10_filter():
    reset()
    mat = material('Filter white moulded PP', (212, 213, 208), .24)
    top, shoulder = 312, 280
    wall = lambda z: 75.6 - 5.4 * (z - 70) / (shoulder - 70)
    rs = wall(shoulder)
    d = [(rs - 25 + 25 * math.cos(math.radians(a)), shoulder + 30 * math.sin(math.radians(a))) for a in range(0, 86, 5)]
    rings = [(69, .5), (69.5, 0), (75, 0), (75.6, .6), (75.8, 19.5), (76.4, 20.4), (78.2, 21), (78.4, 22), (78.4, 57.6),
             (91.2, 57.6), (91.9, 58), (92.1, 58.7), (92.1, 63), (91.7, 63.7), (90.8, 64), (79.5, 66.2), (77, 67.3), (75.8, 69.4)]
    rings += [(wall(72 + 26 * i), 72 + 26 * i) for i in range(8)] + [(rs + .25, shoulder - .5), (rs, shoulder + .2)] + d[1:]
    rings += [(36, 310.3), (0, 310.3)]
    inside = [(69, .5), (68.8, 60), (64, 274)] + arc(44, 284, 20, 0, 90, 12)
    inside += [(33, 304), (32.6, 303.2), (31.4, 303.2), (31, 304), (15, 304), (14.5, 302.6), (12.5, 302.6), (12, 304),
               (8, 304), (7.6, 301.6), (5.2, 301.6), (4.8, 304.6), (0, 304.6)]
    lathe('Housing shell', inside[::-1] + rings[1:], mat, 256)
    thread('Outer thread', 20.5, 56.8, 78.1, 4.3, 7.6, 4.8, 2.6, mat, 1, 224)
    h = 5
    contour = [(wall(z) + (1.6 if z < 68 else 0), z, h - (1.6 if z < 68 else 0)) for z in (64.6, 70, 110, 160, 210, 255, shoulder)]
    contour += [(r, z, h + 1.2 * math.sin(math.pi * i / 17) - 3.2 * (i / 17) ** 2) for i, (r, z) in enumerate(d) if i]
    contour += [(44, 310.2, 1.8), (41, 310.2, 1.8)]
    for j in range(6):
        rib('Grip rib', contour, 60 * j, 0, 14, mat)
    plate('Raised top ring', poly(192, 46), poly(192, 35.8), 309, top, mat, .6)
    lathe('Top disc', [(36.4, 310.9), (35.4, 310.9), (34, 310.9), (13.2, 310.9), (12.8, 310.7), (12.6, 310.2)], mat, 160)
    lathe('Gate stub', [(4, 310), (3.9, 312.2), (3.5, 312.6), (0, 312.6)], mat, 48)
    edge = material('Moulded marks in shadow', (184, 186, 182), .3)
    k = Marks(Matrix.Translation((0, 0, top - 1.1)), edge, .5)
    at = lambda px, py: ((px - 501) * .259, (773 - py) * .259)
    k.text('BB 10" DOR', *at(427, 733), 4.9, 'arialbd.ttf', 242)
    for px, py, turn in ((543, 697, 10), (458, 854, -25)):
        x, y = at(px, py)
        for r, w in ((8, .4), (4.7, .45), (3.6, .35)):
            k.ring(x, y, r, w)
        for i in range(12):
            a = math.tau * i / 12
            k.stroke([(-.6, 0), (.6, 0)], .38, origin=(x + 6.3 * math.cos(a), y + 6.3 * math.sin(a)), rot=math.degrees(a))
        k.stroke([(0, -2.2), (0, 2.2)], .6, origin=(x, y), rot=turn)
        k.stroke([(-1, 1.1), (0, 2.2), (1, 1.1)], .5, origin=(x, y), rot=turn)
    slot = Marks(Matrix.Translation((0, 0, 312.6)), mat, .3)
    slot.stroke([(-2.2, -1.2), (2.2, 1.2)], .6)
    export('case-44-bb10-filter-housing.glb', .85)


BUILD = {'41': container, '42': blue_filter, '43': white_filter, '44': bb10_filter}
wanted = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(BUILD)
for key in wanted:
    BUILD[key]()
print('ALL_DONE')
