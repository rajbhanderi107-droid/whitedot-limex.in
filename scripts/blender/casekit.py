"""Shared Blender toolkit for the photo-matched case study models. Units are millimetres."""
from pathlib import Path
import math
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / 'public/case-study/model'
FONTS = 'C:/Windows/Fonts/'
LINUX_FONTS = '/usr/share/fonts/truetype/liberation/LiberationSans-'
LABELS = Path(__file__).parent / 'labels'
MM = .001
bpy.context.preferences.filepaths.save_version = 0


def font_file(name):
    """Windows font, or the metric-compatible Liberation Sans when building on Linux."""
    path = Path(FONTS + name)
    return str(path) if path.exists() else LINUX_FONTS + ('Bold.ttf' if 'bd' in name else 'Regular.ttf')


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
        fade = fade * fade * (3 - 2 * fade)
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
        c.body, c.size, c.font = s, size, bpy.data.fonts.load(font_file(font), check_existing=True)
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
            start, near, far, buried = me.vertices[loop.vertex_index].co + n * .06 * MM, 0, 0, 0
            for d in dirs:
                ray = q @ Vector(d)
                _, face, _, hit = tree.ray_cast(start, ray, .12)
                if hit is not None:
                    buried += face.dot(ray) > 0
                    near += max(0, 1 - hit / .009)
                    far += 1 - hit / .12
            seen[key] = None if buried > len(dirs) / 3 else max(.5, 1 - strength * (near * .75 + far * .45) / len(dirs))
        values.append(key)
    # A point inside another part (under a thread or fillet) sees back faces. It takes the shade of the nearest open
    # points along the mesh, so no dark or pale patch bleeds out from the joint.
    shades, closed = {}, set()
    for key, value in seen.items():
        if value is None:
            closed.add(key[0])
        else:
            shades.setdefault(key[0], []).append(value)
    shades = {v: sum(x) / len(x) for v, x in shades.items()}
    near = {v: [] for v in closed}
    for e in me.edges:
        a, b = e.vertices
        if a in near:
            near[a].append(b)
        if b in near:
            near[b].append(a)
    for _ in range(12):
        shades.update({v: sum(x) / len(x) for v in closed if v not in shades and (x := [shades[k] for k in near[v] if k in shades])})
    values = [c for key in values for c in [seen[key] if seen[key] is not None else shades.get(key[0], 1)] * 3 + [1]]
    layer.data.foreach_set('color', values)
    me.color_attributes.active_color = layer


def export(filename, strength, textured=False):
    solids = [o for o in bpy.data.objects if o.type == 'MESH' and not o.get('relief')]
    relief = [o for o in bpy.data.objects if o.get('relief')]

    def join(objects):
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = max(objects, key=lambda o: max(o.dimensions))
        bpy.ops.object.join()
        return bpy.context.object

    for o in solids if textured else []:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name='UVMap')
    body = join(solids)
    shade(body, strength)
    if relief:
        marks = join(relief)
        layer = marks.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'CORNER')
        layer.data.foreach_set('color', [1.0] * len(marks.data.loops) * 4)
        marks.data.color_attributes.active_color = layer
        join([body, marks])
    if textured:
        project_uvs(bpy.context.object)
    bpy.ops.export_scene.gltf(filepath=str(MODEL / filename), export_format='GLB', use_selection=True, export_apply=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('EXPORTED', filename, len(bpy.context.object.data.polygons))


# Surface detail: small seamless tiles repeated at real scale, so density stays above 4K across the part.
def _noise(n, lo, hi, seed, stretch=1):
    f = np.fft.fftfreq(n) * n
    r = np.hypot(f[:, None] * stretch, f[None, :])
    spec = np.fft.fft2(np.random.default_rng(seed).standard_normal((n, n))) * np.exp(-(r / hi) ** 2) * (1 - np.exp(-(r / lo) ** 2))
    h = np.real(np.fft.ifft2(spec))
    return h / h.std()


def _image(name, rgb):
    n = rgb.shape[0]
    im = bpy.data.images.new(name, n, n, alpha=False, is_data=True)
    im.pixels.foreach_set(np.dstack([rgb, np.ones((n, n))]).astype(np.float32).ravel())
    im.pack()
    return im


def _normals(h, per_px):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / per_px
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 / per_px
    v = np.dstack([-dx, -dy, np.ones_like(h)])
    return v / np.linalg.norm(v, axis=2, keepdims=True) * .5 + .5


def grid_height(n, cells, depth, bar=.34):
    """Embossed square waffle, as on thermoformed bases."""
    t = np.abs(((np.arange(n) + .5) / n * cells) % 1 - .5) * 2
    e = np.clip((t - (1 - bar)) / .22, 0, 1)
    e = e * e * (3 - 2 * e)
    return depth * np.maximum(e[:, None], e[None, :])


def surface(m, rough, tile=48, n=1024, grain=.0007, wave=.004, vary=.03, height=None, stretch=1):
    """Moulded-plastic micro relief plus gloss variation. tile = millimetres covered by one repeat."""
    h = _noise(n, 40, 190, 3, stretch) * grain + _noise(n, 1.5, 7, 5, stretch) * wave
    if height is not None:
        h = h * .5 + height
    g = np.clip(rough + vary * (_noise(n, 2, 14, 8, stretch) * .35 + _noise(n, 30, 160, 9, stretch) * .65), .06, 1)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tn, tr = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeTexImage')
    tn.image, tr.image = _image(m.name + ' normal', _normals(h, tile / n)), _image(m.name + ' gloss', np.dstack([np.ones_like(g), g, np.zeros_like(g)]))
    nm, sep = nt.nodes.new('ShaderNodeNormalMap'), nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(tr.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    m['tile'] = tile
    return m


def project_uvs(o):
    """Box projection in real units; parts that already carry their own UVs (o['uv']) keep them."""
    me = o.data
    layer = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    tiles = [(s.material.get('tile', 48) if s.material else 48) * MM for s in o.material_slots]
    vs = me.vertices
    for p in me.polygons:
        if o.material_slots[p.material_index].material.get('keepuv'):
            continue
        n, t = p.normal, tiles[p.material_index]
        a = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = vs[me.loops[li].vertex_index].co
            layer.data[li].uv = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a][0] / t, ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a][1] / t


def sheet(name, loops, z0, z1, mat, bevel=.4, frame=None):
    """Flat plate from 2D loops (first is the outline, the rest are holes) with rounded edges."""
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.fill_mode = '2D', 'BOTH'
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = (z1 - z0) / 2 - bevel, bevel, 2, -bevel
    for pts in loops:
        sp = c.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for p, (x, y) in zip(sp.points, pts):
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    me.transform(Matrix.Scale(MM, 4) @ (frame or Matrix()) @ Matrix.Translation((0, 0, (z0 + z1) / 2)))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return finish(o, mat, 40, recalc=False)


def spline(pts, n):
    """Closed Catmull-Rom curve resampled to n evenly spaced points, counter-clockwise."""
    P = np.array(pts, float)
    k, fine = len(P), []
    for i in range(k):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % k], P[(i + 2) % k]
        for t in np.linspace(0, 1, 40, endpoint=False):
            fine.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    f = np.array(fine)
    if np.sum(f[:, 0] * np.roll(f[:, 1], -1) - np.roll(f[:, 0], -1) * f[:, 1]) < 0:
        f = f[::-1]
    g = np.vstack([f, f[:1]])
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(g, axis=0).T))])
    u = np.linspace(0, s[-1], n, endpoint=False)
    return np.column_stack([np.interp(u, s, g[:, 0]), np.interp(u, s, g[:, 1])])


def offset(P, d):
    """Move a closed counter-clockwise outline outwards by d (scalar or per point)."""
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return P + np.column_stack([t[:, 1], -t[:, 0]]) * np.reshape(d, (-1, 1))


def loft(name, rings, mat, cap0=None, cap1=None, angle=40, thick=0):
    """rings: arrays of (x, y, z) with equal counts. cap materials close the first/last ring."""
    n, vs, fs = len(rings[0]), [], []
    for r in rings:
        vs += [tuple(map(float, p)) for p in r]
    for a in range(len(rings) - 1):
        for j in range(n):
            k = (j + 1) % n
            fs.append((a * n + j, a * n + k, (a + 1) * n + k, (a + 1) * n + j))
    caps = []
    for cap, start, flip in ((cap0, 0, True), (cap1, (len(rings) - 1) * n, False)):
        if not cap:
            continue
        edge = np.array(vs[start:start + n], float)
        mid, prev = edge.mean(0), start
        for f in (.8, .4, 0):
            here = len(vs)
            vs += [tuple(map(float, q)) for q in (mid + (edge - mid) * f if f else [mid])]
            for j in range(n):
                k = (j + 1) % n
                quad = (prev + j, prev + k, here + k, here + j) if f else (prev + j, prev + k, here)
                caps.append((len(fs), cap)); fs.append(quad[::-1] if flip else quad)
            prev = here
    o = mesh(name, vs, fs, mat, angle)
    for i, m in caps:
        if m is not mat:
            if m.name not in o.data.materials:
                o.data.materials.append(m)
            o.data.polygons[i].material_index = o.data.materials.find(m.name)
    if thick:
        m = o.modifiers.new('wall', 'SOLIDIFY')
        m.thickness, m.offset = thick * MM, -1
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='wall')
    return o


def level(P, z):
    return np.column_stack([P, np.full(len(P), z) if np.isscalar(z) else z])


def rrect(w, h, r, n=480, bulge=0):
    """Rounded rectangle outline, n points evenly spaced, optional outward bow of each side."""
    pts = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (r - w / 2, h / 2 - r, 90), (r - w / 2, r - h / 2, 180), (w / 2 - r, r - h / 2, 270)):
        pts += arc(cx, cy, r, a, a + 90, 24)
    g = np.array(pts + pts[:1], float)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(g, axis=0).T))])
    u = np.linspace(0, s[-1], n, endpoint=False)
    P = np.column_stack([np.interp(u, s, g[:, 0]), np.interp(u, s, g[:, 1])])
    if bulge:
        x, y = P[:, 0] / (w / 2), P[:, 1] / (h / 2)
        P = np.column_stack([P[:, 0] + bulge * np.sign(x) * np.abs(x) ** 3 * (1 - y ** 2), P[:, 1] + bulge * np.sign(y) * np.abs(y) ** 3 * (1 - x ** 2)])
    return P


def tub(name, rows, mat, floor=None, thick=.9, n=480, angle=45):
    """Rectangular vessel from (width, depth, corner radius, z) rows, floor first, inside surface."""
    return loft(name, [level(rrect(w, h, r, n), z) for w, h, r, z in rows], mat, cap0=floor or mat, angle=angle, thick=thick)


def picture(m, path):
    """Printed label: image as base colour on geometry that carries its own UVs."""
    nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(str(path))
    t.image.pack()
    nt.links.new(t.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    m['keepuv'] = True
    return m


def cylinder_uvs(o, around=1, z0=0, tile=1):
    """Wrap UVs around the z axis: u repeats `around` times per turn, v runs in `tile` mm steps from z0."""
    me = o.data
    layer = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        mid = math.atan2(p.center.y, p.center.x)
        for li, vi in zip(p.loop_indices, p.vertices):
            c = me.vertices[vi].co
            a = mid + (math.atan2(c.y, c.x) - mid + math.pi) % math.tau - math.pi
            layer.data[li].uv = (a / math.tau * around, (c.z / MM - z0) / tile)
    o.data.materials[0]['keepuv'] = True


def planar_uvs(o, x0, y0, w, h):
    me = o.data
    layer = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for loop in me.loops:
        c = me.vertices[loop.vertex_index].co / MM
        layer.data[loop.index].uv = ((c.x - x0) / w, (c.y - y0) / h)


def sweep(name, path, section, mat, angle=40):
    """Closed section swept along a planar (x, z) path. section(i) returns (y, n) points, n along the path normal."""
    P = np.array(path, float)
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    rings = []
    for i, (p, d) in enumerate(zip(P, t)):
        s = np.asarray(section(i), float)
        rings.append(np.column_stack([p[0] - d[1] * s[:, 1], s[:, 0], p[1] + d[0] * s[:, 1]]))
    return loft(name, rings, mat, cap0=mat, cap1=mat, angle=angle)


def oval(w, t, power=2.6, n=48):
    a = np.linspace(0, math.tau, n, endpoint=False)
    c, s = np.cos(a), np.sin(a)
    return np.column_stack([w / 2 * np.sign(c) * np.abs(c) ** (2 / power), t / 2 * np.sign(s) * np.abs(s) ** (2 / power)])


def place(objects, matrix):
    m = Matrix.Scale(MM, 4) @ matrix @ Matrix.Scale(1 / MM, 4)
    for o in objects:
        o.data.transform(m)


def drape(o, target, base):
    """Lay flat relief drawn at height base onto the top of target."""
    tree = BVHTree.FromPolygons([v.co for v in target.data.vertices], [p.vertices for p in target.data.polygons])
    for v in o.data.vertices:
        hit = tree.ray_cast(Vector((v.co.x, v.co.y, 1)), Vector((0, 0, -1)))[0]
        if hit:
            v.co.z += hit.z - base * MM
    return o


def pillow(name, w, h, top, mat, back=None, nx=120, ny=150, edge=None):
    """Closed flat bag: front at +top(x, y), back at -top(x, y), sharing its outline."""
    X, Y = np.meshgrid(np.linspace(-w / 2, w / 2, nx + 1), np.linspace(-h / 2, h / 2, ny + 1))
    Z, mid = top(X, Y)
    if edge:
        X, Y = edge(X, Y)
    rim = np.zeros_like(X, bool)
    rim[0], rim[-1], rim[:, 0], rim[:, -1] = True, True, True, True
    vs = [(x, y, m + (0 if r else z)) for x, y, z, m, r in zip(X.ravel(), Y.ravel(), Z.ravel(), mid.ravel(), rim.ravel())]
    under, fs = {}, []
    for k, (x, y, z, m, r) in enumerate(zip(X.ravel(), Y.ravel(), Z.ravel(), mid.ravel(), rim.ravel())):
        under[k] = k if r else len(vs)
        if not r:
            vs.append((x, y, m - z))
    c = nx + 1
    quads = [(j * c + i, j * c + i + 1, (j + 1) * c + i + 1, (j + 1) * c + i) for j in range(ny) for i in range(nx)]
    fs = quads + [tuple(under[v] for v in q[::-1]) for q in quads]
    o = mesh(name, vs, fs, mat, 60)
    if back:
        o.data.materials.append(back)
        for p in o.data.polygons:
            p.material_index = int(p.index >= len(quads))
    return o


def noise_field(seed, lo, hi, w, h, n=256):
    """Smooth random field sampled in mm over a w x h sheet."""
    F = _noise(n, lo, hi, seed)
    s = max(w, h)

    def at(X, Y):
        u, v = ((X / s + .5) * (n - 2)) % (n - 1), ((Y / s + .5) * (n - 2)) % (n - 1)
        i, j = u.astype(int), v.astype(int)
        a, b = u - i, v - j
        return F[j, i] * (1 - a) * (1 - b) + F[j, i + 1] * a * (1 - b) + F[j + 1, i] * (1 - a) * b + F[j + 1, i + 1] * a * b
    return at


def fillet(corners, n=10):
    """Closed outline from (x, y, radius) corners, each rounded with a true tangent arc."""
    out = []
    for i, (x, y, r) in enumerate(corners):
        p = np.array((x, y), float)
        a, b = np.array(corners[i - 1][:2], float) - p, np.array(corners[(i + 1) % len(corners)][:2], float) - p
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        a, b = a / la, b / lb
        half = math.acos(max(-1, min(1, float(a @ b)))) / 2
        if r <= 0 or half > math.pi / 2 - .01:
            out.append((x, y))
            continue
        t = min(r / math.tan(half), la * .499, lb * .499)
        r = t * math.tan(half)
        mid = (a + b) / np.linalg.norm(a + b)
        c = p + mid * r / math.sin(half)
        u, v = p + a * t - c, p + b * t - c
        a0, a1 = math.atan2(u[1], u[0]), math.atan2(v[1], v[0])
        d = (a1 - a0 + math.pi) % math.tau - math.pi
        out += [(c[0] + r * math.cos(a0 + d * k / n), c[1] + r * math.sin(a0 + d * k / n)) for k in range(n + 1)]
    return out


def icon(k, kind, x, y, h, w=.4, digit='5'):
    """Moulded packaging symbol drawn as strokes, h tall, centred on (x, y)."""
    s = h / 10
    line = lambda pts, closed=False: k.stroke([(x + a * s, y + b * s) for a, b in pts], w, closed)
    if kind == 'food':
        line([(-4.6, 5), (-4.6, 2)] + [(-2.2 + 2.4 * math.cos(q), 2 + 2.6 * math.sin(q)) for q in np.linspace(math.pi, math.tau, 14)] + [(.2, 5)], True)
        line([(-2.2, -.6), (-2.2, -4.8)])
        line([(-4.2, -5), (-.2, -5)])
        for t in (2, 3.4, 4.8):
            line([(t, 5), (t, 2)])
        line([(2, 2), (2.3, 1), (3.4, .4), (4.5, 1), (4.8, 2)])
        line([(3.4, .4), (3.4, -5)])
    elif kind == 'freeze':
        for i in range(6):
            a = math.tau * i / 6 + math.pi / 2
            at = lambda r, o: (r * math.cos(a) - o * math.sin(a), r * math.sin(a) + o * math.cos(a))
            line([(0, 0), at(5, 0)])
            line([at(4.6, 1.3), at(3.2, 0), at(4.6, -1.3)])
    elif kind == 'recycle':
        for i in range(3):
            a = math.tau * i / 3
            q = lambda px, py: (px * math.cos(a) - py * math.sin(a), px * math.sin(a) + py * math.cos(a) - .6)
            line([q(-3.6, -3), q(2.6, -3)])
            line([q(1.2, -1.9), q(2.9, -3), q(1.2, -4.1)])
        k.text(digit, x, y - .7 * s, 4 * s, 'arialbd.ttf')
    elif kind == 'wash':
        line([(-4.2, -1), (4.2, -1), (3.2, -3.6), (-3.2, -3.6)], True)
        for t in (-2.6, 0, 2.6):
            line([(t, .8), (t, 2.2)])
            line([(t, 3), (t, 4.4)])


def tile_noise(n, lo, hi, seed, stretch=1):
    return _noise(n, lo, hi, seed, stretch)
