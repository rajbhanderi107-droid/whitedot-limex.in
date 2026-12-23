"""Soap stand (07) measured from the owner's top, side and open photos. Keeps the 'Explode' clip."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from casekit import *

N = 540
TAU = math.tau
W, D = 120, 85


def contour(d, z, waves=0):
    r = max(2.5, 19 + d)
    P = rrect(W + 2 * d, D + 2 * d, r, N)
    return level(P, z + waves * np.cos(np.arange(N) * TAU * 27 / N))


OUT = rrect(W, D, 19, 1440)
ANG = np.arctan2(OUT[:, 1], OUT[:, 0])
ORD = np.argsort(ANG)
RAD = np.hypot(*OUT.T)[ORD]
ANG = ANG[ORD]
# Lid height over relative distance from the centre (0) to the rim (1).
DOME = np.array([(0, 56.2), (.2, 56), (.42, 55.3), (.58, 54.2), (.7, 52.6), (.79, 50.2), (.86, 47), (.915, 42.8), (.955, 37.2), (.984, 30), (1, 20)])
FINE = np.linspace(0, 1, 60) ** .55


def dome_z(t):
    return np.interp(t, _T, _Z)


def _curve():
    P = DOME[:, ::1]
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(P[:, 0]) * 60, np.diff(P[:, 1])))])
    u = np.linspace(0, s[-1], 400)
    t, z = np.interp(u, s, P[:, 0]), np.interp(u, s, P[:, 1])
    k = np.exp(-np.linspace(-2, 2, 41) ** 2)
    k /= k.sum()

    def sm(v):
        a = np.concatenate([2 * v[0] - v[20:0:-1], v, 2 * v[-1] - v[-2:-22:-1]])
        return np.convolve(a, k, 'valid')
    return sm(t), sm(z)


_T, _Z = _curve()
_Z[0:3] = _Z[3]


def height(x, y):
    a = np.arctan2(y, x)
    return dome_z(np.hypot(x, y) / np.interp(a, ANG, RAD, period=TAU))


def lid_shell(mat):
    base = rrect(W, D, 19, N)
    pick = np.linspace(len(_T) - 1, 8, 54).astype(int)
    outer = [level(base * _T[i], _Z[i]) for i in pick]
    inner = [level(base * (_T[i] * .966), _Z[i] - (0 if i == pick[0] else min(1.9, .4 + (_Z[i] - 20) * .12))) for i in pick[::2]]
    edge = [level(base * .97, 19.55), level(base * .982, 19.4), level(base * .993, 19.55)]
    return loft('Lid shell', inner[::-1] + edge + outer, mat, mat, mat, 60)


def grains(mat):
    vs, fs = [], []
    nu, rows = 14, [(1.14, -.25), (.95, .14), (.74, .4), (.4, .56), (0, .6)]
    for c in range(24):
        for r in range(21):
            x, y = (c - 11.5) * 4.68, (r - 10) * 3.86
            tilt = math.radians(50 if c % 2 == 0 else -50)
            t = math.hypot(x, y) / np.interp(math.atan2(y, x), ANG, RAD, period=TAU)
            if t > .925:
                continue
            u, v = abs(x), y
            if ((u - 19) / 14.8) ** 2 + (v / 12.4) ** 2 < 1 or (u < 9 and abs(v) < 7.6):
                continue
            if -26 < v < -9 and inside(u, v, 1.7):
                continue
            b = len(vs)
            gx = float(height(x + .4, y) - height(x - .4, y)) / .8
            gy = float(height(x, y + .4) - height(x, y - .4)) / .8
            nrm = np.array([-gx, -gy, 1.]) / math.sqrt(gx * gx + gy * gy + 1)
            e1 = np.array([1, 0, gx]) / math.hypot(1, gx)
            e2 = np.cross(nrm, e1)
            mid = np.array([x, y, float(height(x, y))])
            for f, h in rows[:-1]:
                for i in range(nu):
                    a = TAU * i / nu
                    # pointed-oval outline
                    ex, ey = 1.95 * f * math.cos(a), .98 * f * math.sin(a) * (1 - .22 * math.cos(a) ** 4)
                    px, py = ex * math.cos(tilt) - ey * math.sin(tilt), ex * math.sin(tilt) + ey * math.cos(tilt)
                    q = mid + e1 * px + e2 * py
                    # keep the leaf on the curved shell
                    q = q - nrm * float(np.clip((q[2] - height(q[0], q[1])) * nrm[2], -.6, .6)) + nrm * h
                    vs.append(tuple(map(float, q)))
            vs.append(tuple(map(float, mid + nrm * rows[-1][1])))
            for k in range(len(rows) - 2):
                for i in range(nu):
                    j = (i + 1) % nu
                    fs.append((b + k * nu + i, b + k * nu + j, b + (k + 1) * nu + j, b + (k + 1) * nu + i))
            k = len(rows) - 2
            fs += [(b + k * nu + i, b + k * nu + (i + 1) % nu, b + (k + 1) * nu) for i in range(nu)]
    return mesh('Rice grain emboss', vs, fs, mat, 70)


# Right tail outline in mm from the photo (12.25 px/mm, centred on the knot), front is -y.
TAIL = [(5, -5.5), (9, -11), (13.5, -17), (17.2, -22.6), (18.6, -24.2), (20, -23.3), (21.6, -19.2), (24, -17.2), (27.6, -17), (32.5, -18.4), (34.8, -18.1), (34.4, -16.6), (30, -13), (26, -8), (15, -5)]


def inside(x, y, grow):
    P = np.array(TAIL)
    c = P.mean(0)
    P = c + (P - c) * (1 + grow / 9)
    hit = False
    for i in range(len(P)):
        (x1, y1), (x2, y2) = P[i - 1], P[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def tail(sign, mat):
    P = spline([(sign * x, y) for x, y in TAIL], 260)
    c = P.mean(0)
    rows = [(0, -1.2), (0, .5), (-.25, .95), (-.7, 1.3), (-1.3, 1.45)]
    rings = []
    for d, h in rows:
        Q = offset(P, d)
        rings.append(np.column_stack([Q, height(Q[:, 0], Q[:, 1]) + h]))
    from mathutils.geometry import delaunay_2d_cdt
    n, top = len(P), rings[-1]
    vs = [tuple(map(float, q)) for ring in rings for q in ring]
    fs = [(a * n + j, a * n + (j + 1) % n, (a + 1) * n + (j + 1) % n, (a + 1) * n + j) for a in range(len(rings) - 1) for j in range(n)]
    gx, gy = np.meshgrid(np.arange(5, 36, 1.5), np.arange(-26, -4, 1.5))
    extra = [Vector((sign * a, b)) for a, b in zip(gx.ravel(), gy.ravel()) if inside(a, b, -1.9)]
    v, _, f, orig, *_ = delaunay_2d_cdt([Vector(q[:2]) for q in top] + extra, [], [list(range(n))], 1, 1e-6)
    index = {}
    for i, q in enumerate(v):
        if orig[i] and orig[i][0] < n:
            index[i] = (len(rings) - 1) * n + orig[i][0]
        else:
            index[i] = len(vs)
            vs.append((q.x, q.y, float(height(q.x, q.y)) + 1.45))
    fs += [tuple(index[i] for i in q) for q in f]
    o = mesh('Bow tail', vs, fs, mat, 60)
    if sum(q.normal.z * q.area for q in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def bow(mat):
    X = np.array([5.2, 6, 8, 10.5, 13, 15.5, 18, 20, 22, 24, 26, 28, 30, 31.3, 31.9])
    H = np.array([6.6, 7.2, 8.6, 11, 13.9, 16.6, 18.4, 19, 18.8, 17.4, 14, 8.8, 3.9, 1.2, .1])
    Y = np.array([4.7, 5, 6.2, 8, 9.6, 10.6, 11.1, 11.1, 10.8, 10.1, 9, 7.2, 4.8, 2.4, .5])
    u = np.linspace(X[0], X[-1], 90)
    f = lambda V: np.convolve(np.pad(np.interp(u, X, V), 5, 'reflect', reflect_type='odd'), np.hanning(13)[1:-1] / np.hanning(13).sum(), 'valid')
    h, w = np.maximum(f(H), .05), np.maximum(f(Y), .3)
    a = np.linspace(0, math.pi, 56)
    for s in (1, -1):
        rings = []
        for x, hh, ww in zip(u, h, w):
            base = 53.6 if x < 24 else 53.6 - (x - 24) * .1
            y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .9 * ww
            z = base + hh * np.sin(a) ** .92 + .8
            ring = np.vstack([np.column_stack([np.full(len(a), s * x), y, z]), [(s * x, -ww, base - 3), (s * x, ww, base - 3)]])
            rings.append(ring)
        loft('Bow loop', rings, mat, mat, mat, 60)
    rings = []
    for x in np.concatenate([[-6.9, -6.8, -6.4], np.linspace(-5.8, 5.8, 9), [6.4, 6.8, 6.9]]):
        q = max(0, abs(x) - 5.8) / 1.1
        g = 1 - .16 * (1 - math.sqrt(max(0, 1 - q * q))) - .05 * math.cos(x / 5.8 * math.pi / 2) * (abs(x) < 5.8)
        y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .72 * 6.1 * g
        z = 54 + 10.4 * g * np.sin(a) ** .7
        rings.append(np.vstack([np.column_stack([np.full(len(a), x), y, z]), [(x, -6.1 * g, 51), (x, 6.1 * g, 51)]]))
    loft('Bow knot', rings, mat, mat, mat, 60)
    for s in (1, -1):
        tail(s, mat)


def tray(mat):
    rows = [(-10, 1.2), (-7.6, 1.5), (-5.2, 2.6), (-3.1, 4.6), (-1.6, 7.3), (-.7, 10.4), (-.3, 13), (-.2, 16.6), (-.4, 17), (-.8, 17.2), (-1.4, 17.2), (-1.8, 17), (-2, 16.6),
            (-2.1, 13), (-2.6, 10.6), (-3.4, 8), (-4.8, 5.7), (-6.6, 4.1), (-8.8, 3.3), (-11, 3.1)]
    loft('Ivory tray', [contour(*r) for r in rows], mat, mat, mat, 60)
    for x in (-40, 40):
        for y in (-24, 24):
            sheet('Foot', [rrect(11, 6, 2.6, 60) + (x, y)], 0, 1.8, mat, .5)


def insert(mat):
    w = .85
    rows = [(1.2, 13.7, w), (1.55, 13.7, w), (1.85, 14, w), (1.95, 14.5, w), (1.95, 17.3), (1.95, 17.45), (1.72, 17.62), (1.72, 17.78), (1.95, 17.95), (1.95, 18.1), (1.95, 21.7, w), (1.8, 22.2, w), (1.45, 22.5, w), (1.05, 22.4, w), (.8, 22, w),
            (.7, 19.6), (.5, 19.2), (-2.5, 19.2), (-2.7, 19.5), (-2.8, 21.2), (-3, 21.6), (-3.4, 21.7), (-3.8, 21.6), (-4, 21.2), (-4.4, 15), (-5.2, 12), (-6.8, 10), (-9, 9.1), (-12, 8.9),
            (-12, 7.2), (-8.6, 7.4), (-5.8, 8.8), (-3.9, 11.4), (-3, 15), (-2.6, 17.7), (.2, 17.8), (.6, 17.4), (.75, 14.2, w), (.9, 13.8, w), (1.2, 13.7, w)]
    loft('Scalloped insert', [contour(*r) for r in rows], mat, None, None, 34)
    slots = [rrect(3.3, h, 1.62, 90) + (x, y) for x, h, y in zip(np.arange(8) * 11.4 - 39.9, [36, 45, 45, 45, 45, 45, 45, 36], [0] * 8)]
    sheet('Drain floor', [rrect(W - 23, D - 23, 7.4, 200)] + slots, 7.2, 8.92, mat, .35)
    for i in range(7):
        sheet('Raised rib', [rrect(3.3, 43, 1.62, 90) + (i * 11.4 - 34.2, 0)], 8.2, 10.6, mat, 1)


def join(before, name, strength):
    objs = [o for o in bpy.data.objects if o not in before]
    for o in objs:
        for l in list(o.data.uv_layers):
            o.data.uv_layers.remove(l)
        o.data.uv_layers.new(name='UVMap')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    shade(o, strength)
    project_uvs(o)
    return o


def build():
    reset()
    ivory = surface(material('Ivory moulding', (233, 230, 219), .42), .42, grain=.0006, wave=.002)
    sage = surface(material('Sage insert', (166, 183, 147), .24), .24, grain=.0004, wave=.002)
    lid_shell(ivory), grains(ivory), bow(ivory)
    lid = join(set(), 'Lid', .55)
    seen = set(bpy.data.objects)
    insert(sage)
    ins = join(seen, 'DrainInsert', .7)
    seen = set(bpy.data.objects)
    tray(ivory)
    join(seen, 'BaseTray', .6)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 1, 150
    for o, lift in ((lid, .04), (ins, .018)):
        o.rotation_mode = 'XYZ'
        for frame, k in [(1, 0), (32, 0), (70, 1), (104, 1), (142, 0), (150, 0)]:
            o.location = (.006 * k if o == lid else 0, 0, lift * k)
            o.keyframe_insert('location', frame=frame)
            if o == lid:
                o.rotation_euler = (0, math.radians(9) * k, 0)
                o.keyframe_insert('rotation_euler', frame=frame)
        act = o.animation_data.action
        track = o.animation_data.nla_tracks.new()
        track.name = 'Explode'
        track.strips.new(act.name, 1, act)
        o.animation_data.action = None
    scene.frame_set(1)
    bpy.ops.export_scene.gltf(filepath=str(MODEL / '07-soap-stand.glb'), export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('EXPORTED 07', sum(len(o.data.polygons) for o in bpy.data.objects))


if __name__ == '__main__':
    build()
