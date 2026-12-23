"""Photo-matched rebuilds, reference set 4: 35 round bucket, 40 toilet brush handle, 06 concealed pipe, 12 D-500 tub."""
from pathlib import Path
import math
import sys
import bmesh
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
import casekit
from casekit import *

TAU = math.tau
rad = math.radians


def turn_over(z):
    return Matrix.Translation((0, 0, z)) @ Matrix.Rotation(math.pi, 4, 'X')


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def turned(origin, rot, pts):
    c, s = math.cos(rad(rot)), math.sin(rad(rot))
    return [(origin[0] + x * c - y * s, origin[1] + x * s + y * c) for x, y in pts]


def food_safe(k, x, y, h, rot, w):
    s = h / 10
    line = lambda pts, closed=False: k.stroke(turned((x, y), rot, [(a * s, b * s) for a, b in pts]), w, closed)
    line([(-4.6, 5), (-4.6, 2)] + [(-2.2 + 2.4 * math.cos(q), 2 + 2.6 * math.sin(q)) for q in np.linspace(math.pi, TAU, 14)] + [(.2, 5)], True)
    line([(-2.2, -.6), (-2.2, -4.8)])
    line([(-4.2, -5), (-.2, -5)])
    for t in (2, 3.4, 4.8):
        line([(t, 5), (t, 2)])
    line([(2, 2), (2.3, 1), (3.4, .4), (4.5, 1), (4.8, 2)])
    line([(3.4, .4), (3.4, -5)])


def bucket():
    reset()
    white = surface(material('Milky white PP', (217, 217, 216), .2), .2)
    red = surface(material('Red moulded PP', (206, 22, 24), .17), .17)
    prof = [(0, 1.1), (2.6, 1.1), (3.3, .5), (7.6, .5), (8, .3), (31.6, .3), (32.8, .5), (37.2, 1.5), (38.4, 1.7), (60.4, 1.7), (61.6, 1.5), (66, .2), (67.4, 0)]
    prof += [(81.4, 0)] + arc(81.4, 3.2, 3.2, -80, 0, 7) + [(92, 116), (92.4, 131.4), (93, 131.9), (101.8, 131.9), (102.5, 131.2), (102.6, 118), (102.9, 116.6), (103.4, 116.1), (104, 116.2), (104.4, 116.7), (104.4, 118.1), (104, 118.7),
             (104, 131.8), (103.7, 132.8), (102.8, 133.4), (95, 133.5), (94.3, 134.1), (94.2, 143.8), (93.8, 144.6), (93, 144.8), (92.2, 144.5), (91.9, 143.6), (91.8, 134), (90.8, 131)]
    prof += [(90.6, 116), (83.2, 5), (82.4, 2.9), (80.6, 1.9), (67.4, 1.7), (66, 1.9), (61.6, 2.9), (60.4, 3.1), (38.4, 3.1), (37.2, 2.9), (32.8, 1.9), (31.6, 1.7), (3, 1.7), (0, 1.9)]
    lathe('Bucket', prof, white, 288, 36)
    lid = [(0, 141.6), (36, 141.6), (48.6, 145), (60, 145.3), (87.6, 146), (89.4, 149.4), (91.4, 149.4), (91.6, 145.6), (94.7, 145.3), (94.8, 138), (95.8, 134), (97.5, 133.8), (98.1, 134.3), (98.2, 135.7), (97.7, 136.6), (96.4, 137.9), (95.9, 139),
           (95.8, 145.4), (95.4, 146.1), (94.6, 146.4), (93.3, 146.5), (92.8, 147), (92.6, 149.9), (92.2, 150.7), (91.4, 151), (90.8, 150.9), (90.2, 150.3), (88.9, 147.7), (88, 147.2), (62, 147.2), (61.3, 147), (60.8, 146.5), (60.2, 146.3),
           (50, 146.3), (48.6, 146), (37.4, 142.9), (36, 142.6), (1.5, 142.6), (1.2, 142.9), (.7, 143), (0, 143)]
    lathe('Lid', lid, red, 288, 36)
    a = np.linspace(-1, 1, 25)
    out = [(math.cos(rad(130 + 5 * t)) * (97.2 + 3.9 * (1 - abs(t) ** 5)), math.sin(rad(130 + 5 * t)) * (97.2 + 3.9 * (1 - abs(t) ** 5))) for t in a]
    out += [(math.cos(rad(130 + 5 * t)) * 95.6, math.sin(rad(130 + 5 * t)) * 95.6) for t in a[::-1]]
    sheet('Pull tab', [out], 134, 136.2, red, .5)
    pz, half = 124.8, 6.1
    tip = half * (1 - np.cos(np.linspace(.06, math.pi / 2, 14)))
    side = [(-104.7, pz - half + t) for t in tip]
    arch = [(-104.7 * math.cos(q), pz + 106 * math.sin(q)) for q in np.linspace(.02, math.pi - .02, 110)]
    path = side + arch + [(-x, z) for x, z in side[::-1]]
    wide = np.concatenate([np.sqrt(np.maximum(0, half ** 2 - (half - tip) ** 2)), np.full(len(arch), half), np.sqrt(np.maximum(0, half ** 2 - (half - tip[::-1]) ** 2))])
    u = np.concatenate([1 - .5 * (1 - np.cos(np.linspace(0, math.pi / 2, 7))) * .32, np.linspace(.8, -.8, 33), -1 + .5 * (1 - np.cos(np.linspace(math.pi / 2, 0, 7))) * .32])

    def section(i):
        w = wide[i]
        e = np.clip((1 - np.abs(u)) * w / .9, 0, 1)
        top = 1.5 + .35 * np.abs(u) ** 3 + .6 * np.exp(-(u * w / .75) ** 2) * min(1, w / 3) - .8 * (1 - np.sqrt(1 - (1 - e) ** 2))
        pts = list(zip(u * w, top)) + list(zip(u[::-1] * w, np.full(len(u), 0.) + .5 * (1 - np.sqrt(1 - (1 - e[::-1]) ** 2))))
        return pts
    sweep('Strap handle', path, section, red, 40)
    for s in (1, -1):
        fr = Matrix.Translation((s * 102.6, 0, pz)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y')
        sheet('Pivot', [poly(40, 3.6)], 0, 2.6, red, .3, fr)
    k = Marks(turn_over(1.7), white, .3)
    for i, ch in enumerate('REUSABLE CONTAINER'):
        if ch != ' ':
            q = 163.4 + i * 3.92
            k.text(ch, 55.6 * math.cos(rad(q)), 55.6 * math.sin(rad(q)), 5.8, 'arial.ttf', q + 90)
    for i, ch in enumerate('3000'):
        q = 188.6 + i * 7.1
        k.text(ch, 43.4 * math.cos(rad(q)), 43.4 * math.sin(rad(q)), 6.6, 'arial.ttf', q + 90)
    tri = lambda r, c: turned((-12.9, 46), 12, poly(3, r, 90, c))
    k.text('\u2672', *turned((-12.9, 46), 12, [(0, 0)])[0], 13, 'seguisym.ttf', 12)
    k.text('5', *turned((-12.9, 46), 12, [(0, -.7)])[0], 3.8, 'arial.ttf', 12)
    m, r = (-37.8, 31.9), 51.5
    k.rrect(15.4, 9, .8, .5, m, r)
    k.text('MICRO', *turned(m, r, [(0, -2.7)])[0], 3.4, 'arial.ttf', r, 1.25)
    for j in range(3):
        k.stroke(turned(m, r, [(x, .1 + j * 1.35 + .5 * math.sin(x * .85)) for x in np.linspace(-6, 6, 30)]), .5)
    food_safe(k, -14.8, -46, 10.4, -12, .5)
    f, r = (11.2, -46.3), 12
    k.rrect(17.8, 10.2, 1.2, .5, f, r)
    k.text('FREEZER', *turned(f, r, [(0, -2.6)])[0], 3, 'arial.ttf', r, 1.12)
    for j in range(4):
        k.stroke(turned(turned(f, r, [(-6 + 4 * j, 1.9)])[0], r, [(q * math.cos(rad(90 + 36 * n)), q * math.sin(rad(90 + 36 * n))) for n, q in enumerate([1.6, .7] * 5)]), .36, True)
    export('35-circle-container.glb', .55, True)


def brush_handle():
    reset()
    teal = surface(material('Turquoise moulded PP', (122, 212, 206), .26), .26)
    W = np.array([(0, 26), (30, 25.7), (66, 25.2), (118, 24.8), (127, 24.3), (134, 22.2), (141, 19.8), (149, 18.9), (180, 18.4), (240, 16.6), (300, 15.1), (334, 14.4), (365, 13.2), (388, 12.4), (400, 12.4)], float)
    Z = np.array([(0, 21), (10, 20.5), (42, 13), (68, 8.4), (90, 6), (120, 4.8), (150, 5.2), (200, 8.6), (245, 11.4), (290, 11), (330, 7), (365, 1.5), (400, -6)], float)

    def curve(P, y):
        fine = np.linspace(P[0, 0], P[-1, 0], 1601)
        v = np.interp(fine, P[:, 0], P[:, 1])
        kern = np.exp(-np.linspace(-2, 2, 33) ** 2) if P is W else np.exp(-np.linspace(-2, 2, 121) ** 2)
        pad = len(kern) // 2
        v = np.convolve(np.concatenate([2 * v[0] - v[pad:0:-1], v, 2 * v[-1] - v[-2:-pad - 2:-1]]), kern / kern.sum(), 'valid')
        return np.interp(y, fine, v)

    R, yc = 12.2, 387.8

    def half(y):
        w = curve(W, y)
        s = (y - 334.5) / 10.9
        w = w + np.where((s > 0) & (s < 5), 1.05 * np.abs(np.sin(math.pi * s)) ** .75 - .35, 0) * smooth(np.minimum(s, 5 - s) * 3)
        return np.where(y > yc, np.sqrt(np.maximum(R * R - (y - yc) ** 2, .0004)), np.where(y > 382, np.minimum(w, R + np.maximum(0, 387 - y) * .2), w))

    fine = [(318, 329, .35), (136.5, 142.5, .3), (166.5, 172, .3), (64.5, 71, .35), (130, 136.5, .35), (329, 387.8, .75), (144, 150, .5), (173, 179, .5), (180, 187, .5), (313, 318, .5)]
    ys, y = [], 14.
    while y < yc:
        ys.append(y)
        y += next((s for a, b, s in fine if a <= y < b), 1.5)
    ys = np.array(ys + [yc + R * math.sin(t) for t in np.linspace(0, math.pi / 2, 44)])[::-1]
    F = [(y, float(curve(Z, y))) for y in ys]
    d0 = np.array(F[-1]) - np.array(F[-4])
    ang = math.atan2(d0[1], d0[0])
    # Foot: the face rolls under with a 9.5 mm radius and returns up behind the blade.
    r, p = 9.5, np.array(F[-1])
    n = np.array([-math.sin(ang), math.cos(ang)]) * (1 if math.cos(ang) < 0 else -1)
    c = p + n * r * np.sign(-n[1])
    a0 = math.atan2(*(p - c)[::-1])
    turn = -1 if np.cross(p - c, d0) < 0 else 1
    roll = [tuple(c + r * np.array([math.cos(a0 + turn * t), math.sin(a0 + turn * t)])) for t in np.linspace(0, rad(196), 60)[1:]]
    d1 = np.array(roll[-1]) - np.array(roll[-2])
    d1 /= np.linalg.norm(d1)
    flap = [tuple(np.array(roll[-1]) + d1 * s) for s in np.linspace(1, 41, 34)]
    P = np.array(F + roll + flap)
    main = len(F)
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    N = np.column_stack([t[:, 1], -t[:, 0]])
    y = np.concatenate([ys, np.full(len(P) - main, -50.)])
    T = 4.4 + 4.1 * smooth((y - 34) / 34)
    T[-6:] *= np.sqrt(np.clip(1 - np.linspace(0, .97, 6) ** 2, .05, 1))
    w = np.where(y > 0, half(np.maximum(y, 0)), 26)
    er = 2.3
    a = np.linspace(0, math.pi / 2, 7)
    edge = er * (1 - np.cos(a))

    def box(x, y, hw, y0, y1, r):
        qx, qy = np.abs(x) - hw + r, np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

    def front(x, y):
        h = -3 * smooth(-box(x, y, 13.6, 139, 170, 3) / 1.5 + .25) - 3.3 * smooth(-box(x, y, 17.6, 67.4, 133.6, 5) / 2.6 + .2)
        chan = np.interp(y, [338, 388], [9.8, 6.9])
        h -= 3.6 * np.clip((y - 340) / 50, 0, 1) * smooth(-box(x, y, chan, 320, 396.4, 6.6) / 1 + .2)
        q = np.clip(np.abs(x) / 10.3, 0, 1)
        low = 320.4 + 4.6 * q * q
        h += 2.7 * np.clip((356 - y) / 29, 0, 1) ** 1.2 * np.sqrt(1 - q ** 2.4) * smooth((y - low) / (327.2 - low))
        return h

    def back(x, y):
        inner = half(np.array([y]))[0] - 3.6 if y > 0 else 10
        return 3.6 * smooth(-box(x, y, inner, 184, 316, 4) / 1.6 + .2) + 2.2 * smooth(-box(x, y, 12.8, 146, 177, 3) / 1.5 + .2)

    rings = []
    for i in range(len(P)):
        e = np.minimum(edge, w[i] * .5 * edge / er)
        core = np.linspace(-w[i] + e[-1], w[i] - e[-1], 86)
        x = np.concatenate([-w[i] + e[:-1], core, (w[i] - e[:-1])[::-1]])
        d = w[i] - np.abs(x)
        if y[i] > yc:
            d = R - np.hypot(x, y[i] - yc)
        rr = min(er, T[i] * .45)
        drop = rr - np.sqrt(np.maximum(0, rr ** 2 - np.maximum(0, rr - np.maximum(d, 0) * rr / er) ** 2))
        hf = front(x, y[i]) if y[i] > 0 else 0
        hb = back(x, y[i]) if y[i] > 0 else 0
        f = P[i] + N[i] * (hf - drop)[:, None]
        b = P[i] - N[i] * (T[i] - drop - hb)[:, None]
        ring = np.vstack([np.column_stack([x, f]), np.column_stack([x, b])[::-1]])
        rings.append(ring)
    if N[main // 2][1] < 0:
        raise SystemExit('error normal direction')
    body = loft('Handle', rings, teal, cap0=teal, cap1=teal, angle=50)
    D = [(-5.6, 385.6), (5.6, 385.6), (6.3, 386.3), (6.4, 389.6)] + [(6.4 * math.cos(q), 389.8 + 6.2 * math.sin(q)) for q in np.linspace(.05, math.pi - .05, 26)] + [(-6.4, 389.6), (-6.3, 386.3)]
    tool = sheet('cutter', [D], -40, 40, teal, .01)
    m = body.modifiers.new('eye', 'BOOLEAN')
    m.object, m.operation, m.solver = tool, 'DIFFERENCE', 'EXACT'
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier='eye')
    bpy.data.objects.remove(tool)
    finish(body, teal, 42)
    k = Marks(Matrix.Translation((0, 0, 40)), teal, .22)
    items = [k.ring(0, 334, 3.6, .42), k.ring(0, 178, 3.7, .42), k.ring(0, 40, 3.9, .42), k.text('1', 0, 155, 6, 'arial.ttf', 180)]
    for o in items:
        drape(o, body, 40 - .02)
    low = min(v.co.y for v in body.data.vertices) / MM
    zs = [v.co.z / MM for v in body.data.vertices]
    place([body] + items, Matrix.Translation((0, (min(zs) + max(zs)) / 2, -low)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    export('40-toilet-brush-handle.glb', .6, True)


def fleck(m, base, light, tile, seed, amount=1., stretch=7, n=512):
    """Fine pale lengthwise flecks in the extruded skin (streaks run along v)."""
    f = casekit._noise(n, 30, 210, seed, stretch)
    g = casekit._noise(n, 12, 110, seed + 1, stretch * 1.6)
    s = np.clip((f - 1.05) / 1.6, 0, 1) * .8 + np.clip((g - .5) / 3, 0, 1) * .55
    s = np.clip(s * amount, 0, 1)[..., None]
    rgb = (np.array(base) * (1 - s) + np.array(light) * s) / 255
    nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = casekit._image(m.name + ' colour', rgb)
    nt.links.new(t.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    m['tile'] = tile
    return m


def pipe():
    reset()
    R, B, L = 23., 16.6, 350.
    girth = TAU * R / 3
    skin = lambda name, rgb, rough: surface(material(name, rgb, rough), rough, tile=girth, n=512, grain=.0035, wave=.0015, vary=.04, stretch=7)
    black = fleck(skin('Black extruded pipe', (24, 23, 22), .36), (23, 22, 21), (132, 122, 106), girth, 21)
    blue = fleck(skin('Blue marking stripe', (30, 104, 214), .3), (28, 100, 212), (150, 188, 236), girth, 31, .5)
    cutm = fleck(surface(material('Sawn end', (44, 41, 38), .8), .8, tile=24, n=512, grain=.02, wave=.03), (40, 38, 36), (128, 120, 108), 24, 41, 1.1, 1)
    bore = surface(material('Pipe bore', (18, 18, 18), .82), .82, tile=30, n=512)
    n = 360
    th = np.linspace(0, TAU, n, endpoint=False)
    rng = np.random.default_rng(6)

    def ragged(seed, lo, hi, amp):
        f = np.fft.rfftfreq(n) * n
        g = np.fft.irfft(np.fft.rfft(np.random.default_rng(seed).standard_normal(n)) * (f > lo) * np.exp(-(f / hi) ** 2), n)
        return g / g.std() * amp
    ring = lambda r, z: np.column_stack([r * np.cos(th), r * np.sin(th), np.full(n, z) if np.isscalar(z) else z])
    # Built along z, stripe centred on azimuth 0; the ends are slightly out of square and burred.
    tilt = [.5 * np.cos(th - 1), .9 * np.cos(th - .3)]
    burr = [ragged(1, 1, 60, .16), ragged(2, 1, 60, .2)]
    spike = np.maximum(0, ragged(3, 1, 40, .5) - .8) * 1.3
    e0 = -L / 2 + tilt[0] + burr[0]
    e1 = L / 2 + tilt[1] + burr[1] + spike
    zs = np.linspace(-L / 2 + 2.4, L / 2 - 2.4, 9)
    skinrings = [ring(R - .35 + ragged(8, 1, 50, .07), e0), ring(R, e0 + .6)] + [ring(R, z) for z in zs] + [ring(R, e1 - .6), ring(R - .3 + ragged(9, 1, 50, .07), e1)]
    o = loft('Pipe skin', skinrings, black, angle=60)
    cylinder_uvs(o, 3, 0, girth)
    o.data.materials.append(blue)
    for p in o.data.polygons:
        if abs(math.degrees(math.atan2(p.center.y, p.center.x))) < 10.2:
            p.material_index = 1
    blue['keepuv'] = True
    for k, (e, s) in enumerate(((e0, 1), (e1, -1))):
        edge = skinrings[0] if k == 0 else skinrings[-1]
        base = -s * (L / 2) + tilt[k]
        rows = [edge]
        for j, f in enumerate(np.linspace(0, 1, 16)[1:]):
            r = (R - .5) + (B + .3 - R + .5) * f
            rows.append(ring(r, base + s * .12 + ragged(60 + j + 20 * k, 2, 90, .11) + .1 * np.sin(r * 2.2 * np.cos(th) + r * .6 * np.sin(th))))
        rows.append(ring(B + .05, base + s * .7))
        face = loft('Sawn end', rows, cutm, angle=60)
        if k == 0:
            first = rows[-1]
        else:
            loft('Bore', [first, ring(B, -L / 2 + 3), ring(B, 0), ring(B, L / 2 - 3), rows[-1]], bore, angle=60)
    for o in list(bpy.data.objects):
        if o.name.startswith('Sawn end'):
            reverse = sum(p.normal.z * p.center.z for p in o.data.polygons) < 0
        else:
            outward = sum(p.normal.x * p.center.x + p.normal.y * p.center.y for p in o.data.polygons) > 0
            reverse = outward == o.name.startswith('Bore')
        if reverse:
            o.data.flip_normals()
        for v in o.data.vertices:
            x, yy, z = v.co
            q, r = math.atan2(yy, x), math.hypot(x, yy)
            q = rad(38) - q
            v.co = (z, -r * math.cos(q), r * math.sin(q) + R * MM)
        o.data.update()
    silver = surface(material('Silver stamped marking', (196, 194, 190), .38), .38, tile=20, n=512, grain=.01, wave=.02)
    k = Marks(Matrix.Translation((0, 0, 0)), silver, .25)
    marks = [k.text('0090', 92, 0, 14.6, 'consolab.ttf'), k.text('M', 118, 0, 13.6, 'arialbd.ttf', 0, .95), k.stroke([(44, .4), (73, .4)], 2.6), k.stroke([(128, 0), (143, 4.4), (143, -1.2)], 2.6, True)]
    for o in marks:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for yy in np.arange(-7, 7.1, .8):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, yy * MM, 0), plane_no=(0, 1, 0))
        for v in bm.verts:
            x, yy, h = v.co
            q, r = yy / (R * MM), R * MM + h
            v.co = (x, -r * math.cos(q), r * math.sin(q) + R * MM)
        bm.to_mesh(o.data)
        bm.free()
    export('06-concealed-pipe.glb', .5, True)


def tub500():
    reset()
    mat = surface(material('Milky white thin-wall PP', (219, 220, 220), .15), .15, n=512)
    wall = lambda z, d=0: 51 + (z - 3) * .1185 - d
    prof = [(0, .9), (1.4, .9), (2, .6), (43.5, .6), (45, .1), (45.8, 0), (48.4, 0)] + arc(48.4, 2.6, 2.5, -80, -6, 7) + [(wall(3.4), 3.4), (wall(55.6), 55.6), (wall(56) + .15, 56), (57.95, 56.15), (58.15, 56.5), (58.75, 62.3), (59, 62.7), (59.6, 62.9),
            (62.6, 62.9), (63.2, 63.1), (63.5, 63.6), (63.5, 64.1), (63.1, 64.8), (62.4, 65), (58.9, 65), (58.1, 64.7), (57.7, 63.9), (57.1, 57), (56.8, 56.4), (56.35, 56.1), (56.2, 55.6),
            (wall(24.3, 1.05), 24.3), (wall(24, 1.2), 24.1), (wall(23.7, 1.05), 23.8), (wall(5, 1.05), 5), (49.4, 3.4), (48.4, 2.3), (46.8, 1.7), (4.7, 1.6), (4.55, 1.95), (4.1, 2.1), (2, 2.2), (.9, 2.2), (.6, 2.35), (0, 2.4)]
    lathe('D500 tub', prof, mat, 288, 38)
    for i in range(4):
        rib('Band tick', [(58.12, 56.4, .12), (58.2, 57, .55), (58.7, 61.8, .55), (58.78, 62.8, .5)], -90 + 3 + i * 90, 0, 2.2, mat)
    export('12-d500-bowl.glb', .5, True)


BUILD = {'35': bucket, '40': brush_handle, '06': pipe, '12': tub500}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
    print('ALL_DONE')
