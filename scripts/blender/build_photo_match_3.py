"""Photo-matched rebuilds, batch 3: 04 hand wash bottles, 09 dairy container, 14 hook, 16 appliance tray, 19 toothbrushes,
20 petrol pipes, 29 woven thread, 30 toilet seat, 31 non-woven bag, 32 courier bag, 36 bottle cap, 37 ball valve,
38 thin wall container, 39 carry handle cap. Prints and handwriting from the samples are left out.
"""
from pathlib import Path
import math
import os
import sys
import bmesh
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *
from build_photo_match_1 import circle

TAU = math.tau
casekit_rrect = rrect
WHITE = (214, 213, 209)
move = lambda x, y, z: Matrix.Translation((x, y, z))
turn = lambda a, axis: Matrix.Rotation(math.radians(a), 4, axis)


def slices(o, axis, cuts):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    n = Vector([float(i == axis) for i in range(3)])
    for c in cuts:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * c * MM, plane_no=n, dist=1e-7)
    bm.to_mesh(o.data)
    bm.free()


def hand_wash():
    reset()
    black = surface(material('Black pump PP', (22, 22, 23), .3), .3)
    N, R, D = 22, 44, 3.4
    prof = np.array([(37.5, 1.6), (39.4, 5), (42, 16), (43.8, 30), (44, 46), (42.6, 62), (38.6, 76), (32.4, 86), (24.6, 93), (18, 96.6), (15.4, 98)])
    zs = np.append(1.6 + 2.2 * np.arange(44), 98)
    rs = np.interp(zs, prof[:, 1], prof[:, 0])
    rs = np.convolve(np.pad(rs, 4, 'edge'), np.ones(9) / 9, 'valid')
    row = 44.0

    def pit(t, z):
        u, v = t * N / TAU, (z - 1.6) / row + .25
        k = np.round(v * 2)
        best = 0
        for j in (k - 1, k, k + 1):
            dz = abs(v * 2 - j)
            shift = .5 * (j % 2)
            dx = abs((u - shift + .5) % 1 - .5) * 2
            if dz < 1 and dx < 1 - dz:
                best = max(best, (1 - dx / (1 - dz)) * math.cos(dz * math.pi / 2) ** 1.5)
        return best

    for side, rgb in ((-1, (216, 212, 208)), (1, (136, 165, 22))):
        mat = surface(material('White glossy PP' if side < 0 else 'Lime glossy PP', rgb, .24), .24)
        rings = [(0, 3), (30, 3), (33, .4), (35.6, 0), (37, .6)]
        for r, z in zip(rs, zs):
            fade = min(1, max(0, z - 2) / 5) * min(1, max(0, 96 - z) / 9) * r / R
            rings.append((lambda t, r=r, z=z, f=fade: r - D * f * pit(t, z), z))
        rings += [(15.4, 98.6), (14.6, 99.2), (14.4, 104), (0, 104)]
        parts = [lathe('Bottle', rings, mat, N * 20, 70)]
        bm = bmesh.new()
        bm.from_mesh(parts[0].data)
        far = lambda v: math.hypot(v.co.x, v.co.y)
        for f in [f for f in bm.faces if len(f.verts) == 4]:
            a, b, c, d = f.verts
            pair = (a, c) if far(a) + far(c) > far(b) + far(d) else (b, d)
            bmesh.utils.face_split(f, *pair)
        bm.to_mesh(parts[0].data)
        bm.free()
        finish(parts[0], mat, 70, False)
        parts.append(lathe('Collar', [(0, 100), (14.2, 100), (14.6, 100.4)] + [(lambda t, k=k: 14.6 + .22 * max(-1, min(1, 2.4 * math.cos(t * 72))), z) for k, z in enumerate((101, 114.6))] + [(14.2, 115.6), (13.4, 116), (0, 116)], black, 576, 40))
        parts.append(lathe('Pump neck', [(0, 115), (9.6, 115), (9.6, 119.4), (9, 120), (6.6, 120.2), (6.4, 120.6), (6.4, 126), (0, 126)], black, 96))
        x = np.linspace(-9, 29, 40)
        path = [(q, 128.6 + 2.6 * np.sin((q + 9) / 38 * math.pi) - (max(0, q - 23) ** 2) * .035) for q in x]
        w = np.interp(x, [-9, -7, 2, 10, 22, 29], [9, 13, 15.6, 13.6, 9.6, 6.4])
        t = np.interp(x, [-9, -7, 2, 10, 22, 29], [2, 3.6, 6, 5.2, 3.8, 2.6])
        parts.append(sweep('Pump lever', path, lambda i: oval(w[i], t[i], 2.8), black))
        for p in parts:
            place([p], move(side * 51, 0, 0) @ turn(0 if side < 0 else 180, 'Z'))
    export('04-hand-wash-bottle.glb', .75, True)


def dairy():
    reset()
    mat = surface(material('White moulded PP', (215, 211, 207), .24), .24)
    lathe('Tub', [(0, 2.2), (35.4, 2.2), (36, .5), (36.8, 0), (37.8, .2), (38.3, 1.2), (42.6, 66.6), (43, 67.2), (45, 67.4), (45.2, 68), (45.2, 69.8), (44.8, 70.2), (42.8, 70.4), (42.8, 76), (41.6, 76), (37, 3.4), (0, 3.2)], mat, 224)
    lathe('Lid', [(43.4, 70.8), (45.2, 70.8), (45.7, 71.3), (45.9, 80.4), (45.5, 82), (44.4, 83), (42.8, 83.3), (39.8, 83.3), (38.8, 82.9), (38.2, 81.6), (37.7, 79.6), (37, 79.1), (35.6, 79), (35.2, 79.3), (34.6, 79.3), (34.2, 79), (1.2, 79), (.9, 79.5), (0, 79.5)], mat, 224)
    k = Marks(move(-20, 16, 79), mat, .3)
    k.ring(0, 0, 4.6, .4)
    k.text('5', 0, 0, 4, 'arial.ttf')
    fr = turn(-58, 'Z') @ move(44.8, 0, 72.6)
    sheet('Tear tab', [[(-1, -5), (3.4, -4.6), (5.6, -3), (5.8, 3), (3.4, 4.6), (-1, 5)], [(1.4, -2.4), (3.6, -2), (3.6, 2), (1.4, 2.4)]], 0, 1.8, mat, .4, fr)
    for y in (-7.4, 7.4):
        sheet('Break bridge', [[(-1, y - .9), (1.9, y - .9), (1.9, y + .9), (-1, y + .9)]], -2.6, 2, mat, .3, fr)
    export('09-dairy-products-container.glb', .7, True)


def hook():
    reset()
    mat = surface(material('White moulded PP', (214, 208, 205), .34), .34)
    fork = [(0, 23), (5, 26), (9, 25), (18, 23.6), (26, 20.6), (31, 17.6), (36, 16.6), (112, 16.6)]
    a = [(8 + 0, 28), (3, 28), (1, 27.2), (0, 25), (0, 20.6), (1, 18.4), (3, 17.6), (17, 17.6)] + arc(17, 11.6, 6, 90, -90, 14)[1:] + [(3, 5.6), (1, 4.8), (0, 3)]
    up = a + [(0, -3), (1, -4.8), (3, -5.6), (17, -5.6)] + arc(17, -11.6, 6, 90, -90, 14)[1:] + [(3, -17.6), (1, -18.4), (0, -20.6), (0, -25), (1, -27.2), (3, -28), (8, -28)]
    low = [(19, -27), (26, -23.6), (31, -19.4), (36, -18.6), (110.4, -18.6), (112, -17), (112, -7), (110.6, -5.4), (90, -5.4), (89, -4.4), (89, 4.4), (90, 5.4), (110.6, 5.4), (112, 7), (112, 17), (110.4, 18.6), (36, 18.6), (31, 19.4), (26, 23.6), (19, 27)]
    o = sheet('Hook', [(up + low)[::-1]], 0, 4.4, mat, .7)
    pan = sheet('Slot floor', [[(86, -6), (104, -6), (104, 6), (86, 6)]], .2, 1.8, mat, .3)
    ribs = [sheet('Stiffener', [[(82, y - 1.1), (108, y - 1.1), (108, y + 1.1), (82, y + 1.1)]], 4, 5.2, mat, .4) for y in (-14.6, 14.6)]
    for p in [o, pan] + ribs:
        slices(p, 0, np.arange(1, 112, 1.1))
    s = np.linspace(0, 112, 1500)
    ang = np.interp(s, [0, 5, 12, 37, 41, 67, 71, 112], [2, -16, -38, -42, 46, 46, -47, -47])
    ds = s[1]
    px, pz = np.concatenate([[0], np.cumsum(np.cos(np.radians(ang))[:-1] * ds)]), np.concatenate([[0], np.cumsum(np.sin(np.radians(ang))[:-1] * ds)])
    for p in [o, pan] + ribs:
        for v in p.data.vertices:
            q, h = v.co.x / MM, v.co.z / MM
            t = math.radians(np.interp(q, s, ang))
            v.co.x, v.co.z = (np.interp(q, s, px) - math.sin(t) * h) * MM, (np.interp(q, s, pz) + math.cos(t) * h) * MM
        finish(p, mat, 30)
    export('14-hook-20mm.glb', .7, True)


def appliance_tray():
    reset()
    mat = surface(material('Off-white moulded PP', (200, 203, 194), .46), .46, wave=.006)
    n = 1424

    def rrect(w, h, r, n):
        if n < 200:
            return casekit_rrect(w, h, r, n)
        pts = []
        for cx, cy, a, dx, dy in ((w / 2 - r, h / 2 - r, 0, -1, 0), (r - w / 2, h / 2 - r, 90, 0, -1), (r - w / 2, r - h / 2, 180, 1, 0), (w / 2 - r, r - h / 2, 270, 0, 1)):
            pts += arc(cx, cy, r, a, a + 90, 15)
            x, y = pts[-1]
            run = (w if dx else h) - 2 * r
            pts += [(x + dx * run * k / 341, y + dy * run * k / 341) for k in range(1, 341)]
        return np.array(pts, float)

    def outline(w, h, r, bump=0):
        P = rrect(w, h, r, n)
        if bump:
            side = (P[:, 0] < -w / 2 + 1)
            P[:, 0] -= side * bump * np.clip((104 - np.abs(P[:, 1] + 4)) / 16, 0, 1)
        return P
    win = lambda w, h, r: rrect(w, h, r, n) + np.array([-9, 7])
    rings = [level(outline(588, 474, 14, 24), 0), level(outline(585, 471, 14, 24), 36), level(outline(582, 468, 14, 24), 41), level(outline(575, 461, 13, 23), 44),
             level(outline(548, 436, 14, 16), 44.6), level(outline(536, 424, 14, 10), 43), level(win(500, 334, 12), 31), level(win(494, 328, 11), 29.4), level(win(462, 270, 8), 28.6), level(win(457, 265, 7), 27), level(win(456, 264, 6), 14)]
    loft('Frame shell', rings, mat, angle=28, thick=3)
    skirt = [level(win(500, 312, 12), 29), level(win(500, 312, 12), 8)]
    loft('Inner frame wall', skirt, mat, thick=2.6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * 252, sy * 214)
            box = lambda w, h, r, k=64: [tuple(p + np.array(c)) for p in rrect(w, h, r, k)]
            sheet('Corner socket', [box(74, 38, 6), box(46, 19, 3)[::-1]], 0, 55, mat, 1.6)
            for q in range(5):
                x = c[0] - 26 + q * 13
                sheet('Socket flute', [[(x - 1.4, c[1] - 21), (x + 1.4, c[1] - 21), (x + 1.4, c[1] + 21), (x - 1.4, c[1] + 21)]], .5, 24, mat, .5)
    bar = lambda x0, y0, x1, y1, z=22: sheet('Rib', [[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]], 2, z, mat, .3)
    for x in (-150, -52, 46, 144):
        bar(x - 1.2, 162, x + 1.2, 232)
        bar(x - 1.2, -232, x + 1.2, -148)
    for y in (-120, -72, -24, 24, 72, 120):
        bar(-296 if abs(y) < 100 else -290, y - 1.2, -258, y + 1.2)
        bar(240, y - 1.2, 290, y + 1.2)
    export('16-fridge-washing-machine-tray.glb', .7, True)


def brush(name, mat, dark, y0, widths, head, holes, rings=(), dots=(), lines=()):
    """One moulded brush blank along x. widths: (x, width, thickness); head: outline; relief is draped on the handle."""
    x = np.concatenate([np.linspace(0, 6, 10), np.linspace(8, widths[-1][0], 90)])
    q = np.array(widths, float)
    smooth = lambda v: np.convolve(np.pad(np.interp(x, q[:, 0], v), 2, 'edge'), np.ones(5) / 5, 'valid')
    w, t = smooth(q[:, 1]), smooth(q[:, 2])
    w[:4] *= [.55, .75, .88, .96]
    arch = 2.2 * np.sin(np.clip(x / 158, 0, 1) * math.pi)
    parts = [sweep(name, list(zip(x, 6 + arch)), lambda i: oval(w[i], t[i], 2.7), mat, 50)]
    body = parts[0]
    hx = widths[-1][0]
    H = spline(head, 120) + np.array([hx, 0])
    parts.append(sheet('Head base', [[tuple(p) for p in H]], 3.4, 5, mat, .7))
    pts = [[(a + .9 * math.cos(TAU * k / 14), b + .9 * math.sin(TAU * k / 14)) for k in range(14)][::-1] for a, b in ((hx + a, b) for a, b in holes)]
    parts.append(sheet('Tufting face', [[tuple(p) for p in H]] + pts, 4.6, 8, mat, .28))
    parts += [sheet('Hole shadow', [circle(1.0, 12, hx + a, b)], 5, 5.3, dark, .05) for a, b in holes]
    for a in rings:
        parts.append(sweep('Grip ring', [(a - .7, 6 + 2.2 * math.sin(a / 158 * math.pi)), (a, 6 + 2.2 * math.sin(a / 158 * math.pi)), (a + .7, 6 + 2.2 * math.sin(a / 158 * math.pi))],
                           lambda i, a=a: oval(np.interp(a, x, w) + (.5, 1.5, .5)[i], np.interp(a, x, t) + (.5, 1.5, .5)[i], 2.7), mat, 50))
    k = Marks(Matrix(), mat, .6)
    marks = [k.stroke(p, .9, c, sm) for p, c, sm in lines]
    marks += [sheet('Ejector pin mark', [circle(.75, 20, a, b)], -.1, .22, dark, .05) for a, b in dots]
    for m in marks:
        drape(m, body, 0)
        m['relief'] = True
    place(parts + marks, move(-95, y0, 0))


def toothbrush():
    reset()
    white = surface(material('White glossy PP', (218, 219, 219), .2), .2)
    red = surface(material('Red glossy PP', (196, 22, 40), .22), .22)
    dark = material('Hole shadow', (58, 56, 56), .8)
    oval_line = lambda cx, a, b, n=36: [(cx + a * math.cos(TAU * i / n), b * math.sin(TAU * i / n)) for i in range(n)]
    grid = lambda L, f, step=3.05: [(x, y) for i, x in enumerate(np.arange(3.4, L - 2, step)) for y in np.arange(-6, 6.1, 2.75) + (1.37 if i % 2 else 0) if abs(y) < f(x) - 1.7]
    egg = lambda L, w: [(0, -2.6), (3, -w * .82), (9, -w), (18, -w * .97), (26, -w * .72), (L - 1.4, -w * .34), (L, 0), (L - 1.4, w * .34), (26, w * .72), (18, w * .97), (9, w), (3, w * .82), (0, 2.6)]
    eggf = lambda L, w: lambda x: np.interp(x, [0, 3, 9, 18, 26, L], [2.6, w * .82, w, w * .97, w * .72, 1])
    brush('Brush A', white, dark, 27, [(0, 6, 5), (4, 9.4, 6), (16, 11.8, 7), (40, 14.8, 8), (61, 15.8, 8.6), (77, 13, 8), (92, 9.6, 7), (106, 14.6, 8), (117, 15.8, 8), (127, 13, 7.4), (140, 7, 6), (160, 4.8, 5)],
          egg(32, 7.1), grid(32, eggf(32, 7.1)), dots=((13, 0), (113, 0)),
          lines=((rrect(38, 7.6, 3, 60) + np.array([44, 0]), True, False), (oval_line(107, 14, 5.4), True, False), (oval_line(107, 8.6, 2.8), True, False), ([(70, 4.6), (74, 3.6), (75, 0), (72, -2.4), (69, -1), (70, 1.6)], False, True)))
    brush('Brush B', red, dark, 9, [(0, 5, 5), (6, 8.6, 6), (20, 13.4, 7.4), (40, 14.8, 8), (54, 14.4, 8), (68, 10, 7.4), (74, 8.6, 7), (90, 13, 8), (103, 13.2, 8), (114, 9, 7.4), (124, 7.8, 7), (134, 5.4, 5.6), (158, 4.8, 5)],
          egg(33, 6.7), grid(33, eggf(33, 6.7)), rings=(119, 121.6, 124.2), dots=((13, 0), (64.6, 0), (88, 0), (107, 0)),
          lines=((rrect(44, 8.4, 3.4, 60) + np.array([35, 0]), True, False), ([(17, 2.8), (20, 0), (17, -2.8)], False, False), ([(20, 2.8), (23, 0), (20, -2.8)], False, False), ([(50, 2.6), (53, 0), (50, -2.6)], False, False), ([(47, 2.6), (50, 0), (47, -2.6)], False, False), (oval_line(96, 15, 4.6), True, False), (rrect(6, 5, .8, 40) + np.array([88, 0]), True, False)))
    hexa = [(0, -2.6), (4, -5.6), (12, -7.4), (20, -6.6), (35, -4), (37, -3), (37, 3), (35, 4), (20, 6.6), (12, 7.4), (4, 5.6), (0, 2.6)]
    brush('Brush C', white, dark, -9, [(0, 5, 5), (10, 7.4, 6), (30, 11, 7), (60, 10.6, 7), (80, 10.4, 7.2), (96, 9.4, 6), (104, 8.6, 7), (112, 7.6, 6), (120, 6.8, 6.4), (134, 6, 5.4), (158, 5.6, 5)], hexa, grid(37, lambda x: np.interp(x, [0, 4, 12, 20, 37], [2.6, 5.6, 7.4, 6.6, 3.4])))
    brush('Brush D', white, dark, -27, [(0, 6, 6), (8, 11.6, 8), (28, 16, 10), (48, 15.6, 10), (66, 12.2, 9), (86, 14, 9.6), (102, 14.8, 10), (109, 13.6, 9.6), (112, 6.4, 7), (117, 6.4, 6), (121, 6.4, 5.6), (124, 4.6, 5), (144, 5, 5), (154, 5.4, 5)],
          egg(34, 6.7), grid(34, eggf(34, 6.7)), dots=((57, 0), (75, 0), (92.6, 0), (95.6, 0), (98.8, 0), (102, 0)),
          lines=((oval_line(35, 18, 5), True, False), (oval_line(94, 11, 4.4), True, False), (oval_line(117, 2, 2), True, False)))
    export('19-toothbrush.glb', .6, True)


def petrol_pipe():
    reset()
    shades = [surface(material('Extruded green pipe ' + s, c, .3), .3, wave=.008, stretch=.35) for s, c in (('light', (80, 184, 38)), ('mid', (46, 164, 46)), ('lime', (100, 182, 46)))]
    for mat, x0, L, bow, squash, off in ((shades[0], -52, 176, 11, .95, 0), (shades[1], 0, 214, 25, .9, 8), (shades[2], 52, 148, 7, .88, 4)):
        t = np.linspace(-1, 1, 70)
        path = [(q * L / 2, bow * (1 - q * q)) for q in t]

        def sec(R, wob=0):
            a = np.linspace(0, TAU, 96, endpoint=False)
            return np.column_stack([R * np.cos(a), R * squash * np.sin(a)]) * (1 + wob * np.sin(3 * a))[:, None]
        P = np.array(path); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
        ring = lambda i, R: np.column_stack([P[i, 0] - d[i, 1] * sec(R, .008)[:, 1], sec(R, .008)[:, 0], P[i, 1] + d[i, 0] * sec(R, .008)[:, 1]])
        n = len(P)
        o = loft('Pipe', [ring(i, 11) for i in range(n)] + [ring(n - 1, 10.7), ring(n - 1, 8.5)] + [ring(i, 8.2) for i in range(n - 1, -1, -1)] + [ring(0, 8.5), ring(0, 10.7), ring(0, 11)], mat, angle=50)
        place([o], move(x0, off, 11) @ turn(90 + (4, 0, -5)[shades.index(mat)], 'Z') @ turn(90, 'X'))
    export('20-petrol-pipe.glb', .8, True)


def woven_thread():
    reset()
    n, tile = 1536, 42
    v, u = np.mgrid[0:n, 0:n] / n
    lay = 26
    pro = lambda s, k: np.abs(np.sin(math.pi * (v * lay + s * u * k)))
    a, b = pro(1, 2) ** .45, pro(-1, 2) ** .45
    over = np.sin(TAU * (v * 3 + u * 2)) + np.sin(TAU * (v * 2 - u * 3)) + .5 * tile_noise(n, 2, 20, 4, .2)
    m = 1 / (1 + np.exp(-over * 7))
    height = (a * m + b * (1 - m)) * .16
    fibre = tile_noise(n, 60, 400, 12, .05) * .004
    mat = surface(material('White PP tape', (222, 222, 221), .34), .34, tile=tile, n=n, grain=.0004, wave=.006, height=height + fibre)
    nt = mat.node_tree
    tone = np.clip(.72 + .28 * (height / .16), 0, 1) * (.985 + .015 * np.sign(over))
    im = bpy.data.images.new('Tape tone', n, n)
    im.pixels.foreach_set(np.dstack([tone * .86, tone * .86, tone * .858, np.ones_like(tone)]).astype(np.float32).ravel())
    im.pack()
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
    nt.links.new(t.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    bulge = [(40.6, 1), (41.2, 3), (41, 12), (40.8, 60), (40.9, 104), (40.8, 150), (41, 196), (41.2, 205), (40.6, 207)]
    cylinder_uvs(lathe('Wound tape', bulge, mat, 256, 60), 6, 0, tile)
    face = surface(material('Wound tape edges', (212, 212, 211), .4), .4)
    core = surface(material('Black paper core', (40, 37, 35), .5), .5)
    rng = np.random.default_rng(2)
    r = np.linspace(40.5, 18.6, 70)
    lathe('Wound face', [(q, 207.1 + .32 * (i % 2) + rng.uniform(-.1, .16) + .9 * math.sin((40.5 - q) / 22 * math.pi)) for i, q in enumerate(r)], face, 256, 80)
    lathe('Wound base', [(q, .9 - .3 * (i % 2)) for i, q in enumerate(r)], face, 256, 80)
    lathe('Core', [(18.6, 0), (18.8, 1), (18.8, 209.4), (18.4, 210), (16.4, 210), (16, 209.4), (16, .6), (16.4, 0), (18.6, 0)], core, 160)
    pts = np.array([(-41, 0, 122), (-42.4, -3, 117), (-41.5, -9, 104), (-42, -13, 82), (-43, -17, 50), (-45, -21, 24), (-50, -27, 8), (-59, -36, 1.4), (-72, -47, .8), (-88, -56, 1.6), (-101, -70, .8), (-112, -88, .8)], float)
    k = np.linspace(0, len(pts) - 1, 140)
    i = np.minimum(k.astype(int), len(pts) - 2)
    f, m = (k - i)[:, None], np.gradient(pts, axis=0)
    p = (2 * f ** 3 - 3 * f ** 2 + 1) * pts[i] + (f ** 3 - 2 * f ** 2 + f) * m[i] + (3 * f ** 2 - 2 * f ** 3) * pts[i + 1] + (f ** 3 - f ** 2) * m[i + 1]
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    tw = np.linspace(0, 2.6, len(k))
    side = np.cross(d, [0, 0, 1]); side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(side, d)
    f = np.minimum(1, np.abs(p[:, 2:]) / 20)
    s = side * np.cos(tw * f[:, 0])[:, None] + up * np.sin(tw * f[:, 0])[:, None]
    q = np.cross(d, s)
    hw, ht = 1.3, .11
    rings = [np.array([p[i] + s[i] * a * hw + q[i] * b * ht for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) for i in range(len(k))]
    loft('Loose tape', rings, face, cap0=face, cap1=face, angle=50)
    export('29-woven-thread.glb', .6, True)


def polar(half, n=900, blur=7):
    """Radius by angle for a left-right symmetric outline, corners softened."""
    P = np.array(half, float)
    P = np.vstack([P, P[::-1] * [-1, 1]])
    g = np.vstack([P, P[:1]])
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(g, axis=0).T))])
    u = np.linspace(0, s[-1], 6000, endpoint=False)
    F = np.column_stack([np.interp(u, s, g[:, 0]), np.interp(u, s, g[:, 1])])
    k = np.hanning(int(blur / (s[-1] / 6000)) * 2 + 3); k /= k.sum()
    F = np.column_stack([np.convolve(np.pad(F[:, i], len(k) // 2, 'wrap'), k, 'valid') for i in (0, 1)])
    a, r = np.arctan2(F[:, 1], F[:, 0]), np.hypot(F[:, 0], F[:, 1])
    o = np.argsort(a)
    t = np.linspace(-math.pi, math.pi, n, endpoint=False)
    r = np.interp(t, a[o], r[o], period=TAU)
    return np.column_stack([r * np.cos(t), r * np.sin(t)])


def toilet_seat():
    reset()
    mat = surface(material('Glossy white seat', (219, 218, 217), .1), .1, wave=.0025, vary=.012)
    k = .91
    inset = lambda P, d: P * (1 + d / np.hypot(P[:, 0], P[:, 1]))[:, None]
    out = polar([(0, -227 * k), (100 * k, -219 * k), (165 * k, -206 * k), (197 * k, -197 * k), (198 * k, -180 * k), (190 * k, -60 * k), (185 * k, 60 * k), (182 * k, 150 * k), (184 * k, 215 * k), (192 * k, 246 * k), (190 * k, 262 * k), (124 * k, 264 * k), (116 * k, 236 * k), (106 * k, 230 * k), (0, 230 * k)], blur=22)
    a = np.linspace(-math.pi, math.pi, 900, endpoint=False)
    hole = lambda w, h, e=5: np.column_stack([w * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / e), h * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / e)])

    def mouth(d):
        t = np.arctan2(out[:, 1], out[:, 0])
        H = hole(119 + d, 143 + d)
        ang, r = np.arctan2(H[:, 1], H[:, 0]), np.hypot(H[:, 0], H[:, 1])
        o = np.argsort(ang)
        q = np.interp(t, ang[o], r[o], period=TAU)
        return np.column_stack([q * np.cos(t), q * np.sin(t)])
    mix = lambda f: out * (1 - f) + mouth(0) * f
    rings = [level(inset(out, -6), 0), level(inset(out, -1.4), .4), level(out, 2.4), level(out, 7), level(inset(out, -1), 8.4), level(inset(out, -3.6), 9), level(inset(out, -4.4), 11), level(inset(out, -5.6), 14.4), level(inset(out, -8), 16.6), level(inset(out, -11), 17.6),
             level(inset(out, -11) * .7 + mouth(20) * .3, 19), level(inset(out, -11) * .3 + mouth(20) * .7, 19.4), level(mouth(17), 18.8), level(mouth(10), 16.6), level(mouth(5), 13), level(mouth(1.6), 8), level(mouth(0), 3), level(mouth(.8), .8), level(mouth(3), 0), level(inset(out, -6), 0)]
    seat = [loft('Seat', rings, mat, angle=50)]
    for x in (-88, 88):
        seat.append(sheet('Hinge eye', [circle(8, 40, 0, 0), circle(3.4, 24, 0, 0)[::-1]], -7, 7, mat, 1.2, move(x, 222, 14) @ turn(90, 'Y')))
        seat.append(sheet('Hinge arm', [[(x - 6.4, 196), (x + 6.4, 196), (x + 6.4, 219), (x - 6.4, 219)]], 5, 17, mat, 1.5))
    top = polar([(0, -237 * k), (100 * k, -231 * k), (165 * k, -217 * k), (199 * k, -205 * k), (200 * k, -190 * k), (191 * k, -60 * k), (185 * k, 60 * k), (182 * k, 150 * k), (182 * k, 238 * k), (0, 238 * k)], blur=22)

    def crown(P, z):
        y = P[:, 1]
        roll = np.where(y > 120, -((y - 120) / 97) ** 2.2 * 15, 0)
        return np.column_stack([P, z + roll - 3.2 * (P[:, 0] / 180) ** 2])
    rings = [crown(inset(top, -3.4), 3)] + [crown(inset(top, d), z) for d, z in ((-1, 2.6), (0, 3.4), (0, 14), (-.6, 16.4), (-2.2, 18.2), (-5, 19.2), (-10, 19.8))]
    rings += [crown(top * f, 20 + .8 * (1 - f * f)) for f in (.9, .82, .72, .6, .48, .36, .24, .12, .03)]
    lid = [loft('Lid', rings, mat, cap1=mat, angle=50)]
    inner = [crown(top * f, 16.6) for f in (.03, .3, .6, .85)] + [crown(inset(top, -5), 14.6), crown(inset(top, -3.4), 3)]
    lid.append(loft('Lid underside', inner, mat, cap0=mat, angle=50))
    for parts, x in ((lid, -196), (seat, 196)):
        place(parts, move(x, 0, 214) @ turn(80, 'X'))
    export('30-toilet-seat.glb', .55, True)


def nonwoven_bag():
    reset()
    n, tile = 1024, 26
    v, u = np.mgrid[0:n, 0:n] / n
    p, q = (u * 18 + v * 18) % 1 - .5, (u * 18 - v * 18) % 1 - .5
    dots = -np.exp(-((p / .27) ** 4 + (q / .27) ** 4)) * .11
    fibre = tile_noise(n, 30, 170, 7, .5) * .012 + tile_noise(n, 30, 170, 8, 2) * .012
    mat = surface(material('White non-woven PP', (222, 221, 217), .72), .72, tile=tile, n=n, grain=.003, wave=.006, vary=.04, height=dots + fibre)
    seam = material('Side stitching', (184, 184, 180), .7)
    W, H = 300, 362
    f1, f2, f3 = noise_field(21, 1, 5, W, H), noise_field(22, 2, 11, W, H), noise_field(23, 5, 22, W, H)
    fold = lambda d, w, a: -a * np.exp(-np.abs(d) / w)

    def top(X, Y):
        e = np.minimum(W / 2 - np.abs(X), H / 2 - np.abs(Y))
        puff = 7.5 * np.clip(e / 90, 0, 1) ** .8 * np.clip((H / 2 - 44 - Y) / 120, 0, 1) ** .7
        mid = 2.6 * f1(X, Y) + .45 * f2(X, Y) + .1 * f3(X, Y) + fold(X - 3 + .012 * Y, 7, 6) + fold(Y + 2, 6, 5) + fold(Y - 92, 5, 2.6) + fold(Y + 96, 5, 3)
        return .35 + puff + np.clip(e / 30, 0, 1) * .2 * np.abs(f2(X, Y)) * np.clip((H / 2 - 44 - Y) / 60, 0, 1), mid * np.clip(e / 24 + .35, 0, 1)
    wavy = lambda X, Y: (X + 1.6 * np.sin(Y / 31) * X / 150 + .7 * f2(X * 0 + 40, Y), Y + 1.3 * f1(X, Y * 0 + 30))
    bag = pillow('Bag', W, H, top, mat, nx=132, ny=160, edge=wavy)
    slot = [(-42, 0), (-39, 7), (-30, 8.6), (-14, 8.6), (-5, 10.4), (0, 13), (5, 10.4), (14, 8.6), (30, 8.6), (39, 7), (42, 0), (39, -7), (30, -8.6), (-30, -8.6), (-39, -7)]
    tool = sheet('Handle tool', [[tuple(p) for p in spline(slot, 120)]], -40, 40, mat, .01, move(0, 152, 0))
    m = bag.modifiers.new('cut', 'BOOLEAN'); m.object, m.operation, m.solver = tool, 'DIFFERENCE', 'EXACT'
    bpy.context.view_layer.objects.active = bag
    bpy.ops.object.modifier_apply(modifier='cut'); bpy.data.objects.remove(tool)
    finish(bag, mat, 60, False)
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([v.co for v in bag.data.vertices], [p.vertices for p in bag.data.polygons])
    vs, fs = [], []

    def dash(x0, y0, x1, y1, w=.55):
        d = Vector((x1 - x0, y1 - y0, 0)).normalized(); s = Vector((-d.y, d.x, 0)) * w
        for sg in (1, -1):
            b, ok = len(vs), []
            for x, y in ((x0, y0), (x1, y1)):
                hit = tree.ray_cast(Vector((x * MM, y * MM, sg)), Vector((0, 0, -sg)))[0]
                if not hit:
                    return
                z = hit.z / MM
                ok += [(x + s.x, y + s.y, z - sg * .3), (x, y, z + sg * .45), (x - s.x, y - s.y, z - sg * .3)]
            vs.extend(ok); fs.extend([(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4)])
    for y in np.arange(-H / 2 + 5, H / 2 - 5, 5):
        for x in (-W / 2 + 7, -W / 2 + 10.4, W / 2 - 7, W / 2 - 10.4):
            dash(x, y, x, y + 3.2)
    for x in np.arange(-W / 2 + 14, W / 2 - 14, 5):
        dash(x, H / 2 - 40, x + 3.2, H / 2 - 40, .4)
    mesh('Stitching', vs, fs, seam)
    place([o for o in bpy.data.objects], move(0, 0, H / 2 + 2) @ turn(86, 'X'))
    export('31-non-woven-bag.glb', .7, True)


def courier_bag():
    reset()
    W, H, n = 356, 256, 2048
    from casekit import tile_noise as T
    crease = lambda s, a, b, st=1: -np.abs(T(n, a, b, s, st)) ** .8
    height = .5 * crease(31, 3, 14) + .22 * crease(32, 8, 40, .6) + .1 * crease(33, 20, 90, 1.6)
    film = lambda name, rgb: surface(material(name, rgb, .22), .22, tile=W, n=n, grain=0, wave=.02, vary=.03, height=height * .3)
    front, back = picture(film('Printed film', (255, 255, 255)), os.environ['LABEL']), film('Grey inner film', (188, 190, 193))
    f1, f2, f3 = noise_field(41, 1, 5, W, H), noise_field(42, 3, 14, W, H), noise_field(43, 8, 40, W, H)

    def top(X, Y):
        e = np.minimum(W / 2 - np.abs(X), H / 2 - np.abs(Y))
        s = np.clip(e / 60, 0, 1) ** .7
        return .25 + 6 * s + .2 * s * f2(X, Y), (2 * f1(X, Y) + .4 * f2(X, Y) + .1 * f3(X, Y) - 3 * np.exp(-np.abs(X - 4) / 6) - 2.4 * np.exp(-np.abs(Y + 3) / 5)) * np.clip(e / 26 + .4, 0, 1)
    wavy = lambda X, Y: (X + .8 * f2(X * 0 + 60, Y), Y + .8 * f2(X, Y * 0 + 40))
    bag = pillow('Courier bag', W, H, top, front, back, 170, 124, wavy)
    planar_uvs(bag, -W / 2, -H / 2, W, H)
    back['keepuv'] = True
    tape = surface(material('Blue seal tape', (28, 46, 140), .25), .25, n=512)
    place([bag], move(0, 0, H / 2 + 2) @ turn(84, 'X'))
    export('32-courier-bag.glb', .5, True)


def ribbed(r, ribs, depth):
    return lambda t: r + depth * max(-1, min(1, 1.7 * math.cos(t * ribs)))


def bottle_cap():
    reset()
    mat = surface(material('White moulded cap', (217, 214, 208), .32), .32)
    rib = [(ribbed(40, 110, .02), 2.2), (ribbed(40.1, 110, .34), 3), (ribbed(39.8, 110, .36), 20.6), (ribbed(39.5, 110, .05), 21.6)]
    lathe('Cap', [(0, 23), (37.4, 23), (38.8, 22.6)] + rib[::-1] + [(40.5, 1.8), (40.6, .5), (40, 0), (38.4, 0), (37.8, .5), (37.6, 3), (37.3, 17.6), (36.8, 19), (35.4, 19.4), (35, 20.2), (34.4, 20.2), (34, 20.8), (1.8, 20.8), (1.3, 20), (0, 20)], mat, 1320, 34)
    thread('Inner thread', 4, 15.6, 37.5, 1.5, 4.8, 2.4, .8, mat, -1, 240)
    place(list(bpy.data.objects), move(0, 0, 40.6) @ turn(-90, 'X'))
    export('36-bottle-cap.glb', .8, True)


def ball_valve():
    reset()
    mat = surface(material('White moulded UPVC', (214, 211, 207), .34), .34)
    black = surface(material('Black handle stub', (26, 27, 30), .42), .42)
    body = [(27.6, 0), (32, 0), (33, .8), (33.2, 2), (32, 42)] + [(29.6 + 9.4 * math.sin(a) ** .9 + (1 - math.sin(a)) * 2.4, 68 - 25 * math.cos(a)) for a in np.linspace(.12, math.pi / 2, 14)] + [(39.2, 69), (39.6, 69.5), (39.6, 72.4), (39.2, 73)]
    body += [(29.6 + 9.4 * math.sin(a) ** .9 + (1 - math.sin(a)) * 2.4, 74 - 25 * math.cos(a)) for a in np.linspace(math.pi / 2, math.pi - .12, 14)] + [(32, 100), (33.4, 142), (33.2, 143.4), (32.4, 144), (27.6, 144), (27.2, 143), (26.8, 112), (22, 110), (22, 34), (26.8, 32), (27.2, 1), (27.6, 0)]
    lathe('Valve body', body, mat, 256, 36)
    lathe('Lower seam', [(38.4, 65.6), (39.3, 65.8), (39.3, 66.4), (38.4, 66.6)], mat, 256)
    for i in range(8):
        az = i * 45 + 22.5
        rib('Lower strap', [(33.1, 3, 1.5), (32.7, 18, 1.5), (32.3, 30, 1.5), (32, 41, 1.5), (33, 45.6, 1.2)], az, 0, 15, mat)
        rib('Upper strap', [(33.2, 141, 1.5), (32.8, 128, 1.5), (32.3, 113, 1.5), (32, 101.6, 1.5), (33, 97.6, 1.2)], az, 0, 15, mat)
    side = move(0, 0, 71) @ turn(-90, 'Y')
    collar = lathe('Stem collar', [(0, 34), (15, 34), (15, 41), (16.6, 41.6), (17, 42.4), (17, 54), (16.4, 54.8), (12, 55), (11.6, 53), (0, 53)], mat, 160)
    slots = [sheet('Stop lug', [[(-5, y - 2.4), (5, y - 2.4), (5, y + 2.4), (-5, y + 2.4)]], 53, 58, mat, .5) for y in (-14.2, 14.2)]
    stub = [sheet('Handle stub', [[tuple(p) for p in rrect(16, 16, 3, 64)]], 50, 68, black, .8), sheet('Handle blade', [[tuple(p) for p in rrect(11, 20, 2, 64)]], 67, 84, black, .8)]
    place([collar] + slots + stub, side)
    k = Marks(move(24, -30.6, 69.2) @ turn(90, 'X'), mat, .5)
    export('37-ball-valve.glb', .75, True)


def thin_wall():
    reset()
    mat = surface(material('White thin-wall PP', (214, 213, 209), .28), .28)
    lathe('Bowl', [(0, 1.4), (38, 1.4), (39.4, .4), (40.6, 0), (42.6, .5), (44, 2.4), (45, 5), (55, 39.4), (55.4, 40.2), (56, 40.6), (57.6, 48.4), (58, 49), (60, 49), (60.6, 49.3), (61, 50), (60.8, 51), (60, 51.6), (58.6, 51.8), (57.4, 51.4), (56.9, 50.4), (55.3, 41.4), (54.6, 40.4), (54.2, 39.4), (44.2, 5.6), (42.8, 3), (40.4, 2.2), (1.6, 2.2), (1.2, 2.6), (0, 2.6)], mat, 256)
    for i in range(6):
        rib('Stacking lug', [(56.1, 40.8, .8), (56.8, 44.6, .8), (57.6, 48.6, .8)], i * 60 + 12, 0, 1.6, mat)
    for i in range(6):
        fr = turn(i * 60 + 12, 'Z') @ move(56.2, 0, 41.2)
        sheet('Inner lug', [[(-1.6, -.8), (.6, -.8), (.6, .8), (-1.6, .8)]], 0, 8, mat, .25, fr)
    export('38-thin-wall-container.glb', .8, True)


def carry_cap():
    reset()
    mat = surface(material('Orange glossy PP', (222, 88, 6), .2), .2, wave=.002, vary=.01)
    lathe('Cap', [(0, 27), (43, 27), (46, 26.8), (47.6, 25.8), (48.2, 24), (49, 3), (49.2, .8), (48.6, 0), (47.2, 0), (46.8, .8), (46.5, 3), (46, 21.6), (45, 22.6), (41, 22.8), (40.4, 21.8), (39.8, 21.8), (39.2, 22.8), (30, 23), (29.4, 22), (28.8, 22), (28.2, 23), (2.2, 23), (1.6, 21.6), (0, 21.4)], mat, 256)
    thread('Inner thread', 4, 18.6, 46.5, 1.7, 5.4, 2.8, .9, mat, -1, 240)
    a = np.linspace(-.12, math.pi + .12, 90)
    path = [(-37 * math.cos(t), 27 + 41 * math.sin(t)) for t in a]
    chan = [(-7, -2.6), (7, -2.6), (7.4, -2.2), (7.4, 3), (7, 3.5), (5.8, 3.5), (5.4, 3), (5.2, .4), (4.8, 0), (-4.8, 0), (-5.2, .4), (-5.4, 3), (-5.8, 3.5), (-7, 3.5), (-7.4, 3), (-7.4, -2.2)]
    sweep('Handle', path, lambda i: chan, mat, 35)
    for x in (-37, 37):
        sheet('Handle foot', [[tuple(p) for p in rrect(9, 19, 2.4, 48) + np.array([x, 0])]], 26.4, 30, mat, .9)
    export('39-carry-handle-cap.glb', .7, True)


BUILD = {'04': hand_wash, '09': dairy, '14': hook, '16': appliance_tray, '19': toothbrush, '20': petrol_pipe, '29': woven_thread, '30': toilet_seat, '31': nonwoven_bag,
         '32': courier_bag, '36': bottle_cap, '37': ball_valve, '38': thin_wall, '39': carry_cap}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
    print('ALL_DONE')
