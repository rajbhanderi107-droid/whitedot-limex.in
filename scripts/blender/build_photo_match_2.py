"""Photo-matched rebuilds, batch 2: 02 paint bucket, 13 D-250 container, 17 motor fan, 18 cup, 21 protein container,
22 rectangle container, 23 small round bottle, 24 salt bottle, 25 light weight container. Same rules as batch 1.
"""
from pathlib import Path
import math
import os
import sys
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *
from build_photo_match_1 import circle

TAU = math.tau
WHITE = (214, 213, 209)


def turn_over(z):
    return Matrix.Translation((0, 0, z)) @ Matrix.Rotation(math.pi, 4, 'X')


def bucket():
    reset()
    red = surface(material('Red moulded PP', (222, 34, 24), .2), .2)
    lidm = surface(material('White lid PP', (214, 210, 209), .3), .3)
    steel = material('Galvanised wire', (196, 198, 200), .3)
    steel.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 1
    outer = [(0, 2), (76, 2), (77, 0), (79.5, 0), (82.5, 1), (84, 4), (84.6, 9), (99.6, 206), (103.4, 206.4), (103.8, 207), (103.8, 209.6), (103.2, 210.2), (100.4, 210.4), (100.6, 216), (99, 217), (97.6, 216), (82.6, 11), (80, 4.6), (0, 4.2)]
    lathe('Bucket', outer, red, 256)
    R = 108
    lid = [(101.5, 211.5), (101.8, 208), (106.6, 208), (107.2, 208.6), (107.5, 218), (107, 221), (105, 223.4), (102, 224.4), (96, 224.6), (92.6, 224), (91.2, 222.4), (90.6, 217), (89.6, 216.2),
           (64, 216.6), (63.4, 217.3), (62.6, 217.3), (62, 216.7), (35, 217), (34.4, 217.7), (33.6, 217.7), (33, 217), (1.6, 217.1), (1.2, 217.7), (0, 217.8)]
    lathe('Lid', lid, lidm, 256)
    k = Marks(Matrix.Translation((0, 0, 216.4)), lidm, .45)
    t = 'BREAK TAB AT SLOT BELOW ARROW TO OPEN LID'
    for i, ch in enumerate(t):
        if ch != ' ':
            a = math.radians(178 - i * 4.1)
            k.text(ch, 82 * math.cos(a), 82 * math.sin(a), 6.4, 'arialbd.ttf', math.degrees(a) - 90)
    a = math.radians(188)
    tear = [mesh('Tear tab', [(x, y, z) for x in (106.6, 110.6) for y in (-8 + 5.6 * j, -4.4 + 5.6 * j) for z in (209, 217)],
                 [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], lidm) for j in range(3)]
    for o in tear:
        o.data.transform(Matrix.Rotation(a, 4, 'Z'))
    for s in (1, -1):
        fr = Matrix.Rotation(0 if s > 0 else math.pi, 4, 'Z') @ Matrix.Translation((97.4, 0, 196)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Rotation(math.pi / 2, 4, 'Z')
        sheet('Handle boss', [circle(8.5, 48)], 0, 5.4, red, .8, fr)
        sheet('Handle pivot', [circle(3.4, 32)], 5.2, 8.6, red, .6, fr)
    fr = Matrix.Rotation(math.radians(-78), 4, 'Z') @ Matrix.Translation((98.2, 0, 198)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Rotation(math.pi / 2, 4, 'Z')
    sheet('Moulded tab', [[(-13, -8), (13, -8), (13, 8), (-13, 8)]], -1, 2.6, red, .5, fr)
    sheet('Tab detail', [circle(1.6, 24)], 2.4, 3.6, red, .4, fr)
    c = bpy.data.curves.new('Bail', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', 1.5 * MM, 4, True
    pts = [(-107, 0, 196), (-107.5, -4, 192)] + [(-107 * math.cos(q), -112 * math.sin(q), 196 - 128 * math.sin(q)) for q in np.linspace(.12, math.pi - .12, 40)] + [(107.5, -4, 192), (107, 0, 196)]
    sp = c.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*[v * MM for v in q], 1)
    tmp = bpy.data.objects.new('Bail', c); bpy.context.collection.objects.link(tmp); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
    o = bpy.data.objects.new('Bail handle', me); bpy.context.collection.objects.link(o); finish(o, steel, 60, False)
    export('02-paint-bucket.glb', .55, True)


def d250():
    reset()
    mat = surface(material('White thin-wall PP', WHITE, .3), .3)
    rows = [(139, 91, 12, 1.4), (143, 95, 13, 1.4), (145.4, 97.4, 13.4, 2.2), (146.6, 98.6, 13.6, 4), (152.4, 104.4, 15, 38.4), (152.8, 104.8, 15, 39.4), (155.6, 107.6, 15.6, 40), (156.4, 108.4, 15.8, 40.8),
            (157.2, 109.2, 16, 46.6), (157.8, 109.8, 16.2, 47.8), (159, 111, 16.6, 48.6), (161, 113, 17.4, 48.8), (167.6, 119.6, 18.6, 48.8), (169.4, 121.4, 19, 48.2), (170, 122, 19.2, 47), (170, 122, 19.2, 44.4)]
    tub('D-250 container', rows, mat, thick=1)
    k = Marks(Matrix.Translation((0, 0, 1.4)), mat, .4)
    k.text('D-250', 0, -22, 6, 'arialbd.ttf')
    k.text('REUSABLE', 0, 22, 5, 'arialbd.ttf')
    k.text('\u2679', 0, 33, 11, 'seguisym.ttf')
    k.text('\u2744', 16, 33, 9, 'seguisym.ttf')
    for x in (-36, 36):
        k.ring(x, 4, 5, .5)
    k.ring(0, 4, 1, .8)
    export('13-rectangle-container.glb', .8, True)


def fan():
    reset()
    mat = surface(material('Milky moulded PP', (216, 216, 219), .36), .36)
    disc = [(8, 1.2), (8, 21), (8.8, 22), (14.6, 22), (15.6, 21.2), (16.4, 6.2), (18, 4.6), (22, 4), (57.6, 2.4), (58.4, 1.9), (58.4, .4), (57.8, 0), (14, 1.2), (8, 1.2)]
    lathe('Backplate and hub', disc, mat, 192)
    prof = [(14, 2), (14, 20), (17, 23), (22, 29.4), (28, 35), (34, 38.8), (40, 40.8), (46, 41.2), (52, 39.6), (58, 35.6), (64, 28.6), (69, 19.6), (73, 9.6), (75.4, 0), (74, -.6), (66, .2), (58, 1), (40, 2)]
    P = np.array(prof, float)
    top = spline(P, 400)
    xs = 14.2 + (75.2 - 14.2) * (.5 - .5 * np.cos(np.linspace(0, math.pi, 34)))
    lo, hi = [], []
    for x in xs:
        z = [q[1] + (r[1] - q[1]) * (x - q[0]) / (r[0] - q[0]) for q, r in zip(top, np.roll(top, -1, 0)) if (q[0] - x) * (r[0] - x) <= 0 and q[0] != r[0]]
        lo.append(min(z)); hi.append(max(z))
    ring = []
    for f in np.linspace(0, 1, 13):
        ring.append([(x, a + (b - a) * f) for x, a, b in zip(xs, lo, hi)])
    ring = np.array(ring)
    for i in range(12):
        fr = Matrix.Rotation(TAU * (i + .5) / 12, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
        rows, cols = ring.shape[:2]
        thin = lambda r, c: 1.15 if 0 < r < rows - 1 and 0 < c < cols - 1 else .75
        vs = [(*ring[r, c], s * thin(r, c)) for s in (1, -1) for r in range(rows) for c in range(cols)]
        at = lambda k, r, c: k * rows * cols + r * cols + c
        fs = [(at(0, r, c), at(0, r, c + 1), at(0, r + 1, c + 1), at(0, r + 1, c)) for r in range(rows - 1) for c in range(cols - 1)]
        fs += [tuple(v + rows * cols for v in f[::-1]) for f in fs]
        edge = [(0, c) for c in range(cols)] + [(r, cols - 1) for r in range(1, rows)] + [(rows - 1, c) for c in range(cols - 2, -1, -1)] + [(r, 0) for r in range(rows - 2, 0, -1)]
        fs += [(at(0, *a), at(1, *a), at(1, *b), at(0, *b)) for a, b in zip(edge, edge[1:] + edge[:1])]
        place([mesh('Blade', vs, fs, mat, 50)], fr)
    for i in range(3):
        a = TAU * i / 3 + .26
        sheet('Ejector mark', [circle(2.6, 32, 40 * math.cos(a), 40 * math.sin(a))], 2.9, 3.35, mat, .1)
    k = Marks(Matrix.Rotation(math.radians(-8), 4, 'Z') @ Matrix.Translation((0, 0, 2.9)), mat, .5)
    k.text('71', 17, 44, 7, 'arial.ttf', -20); k.text('H', 14, 36, 7, 'arial.ttf', -20)
    export('17-motor-fan-blade.glb', .7, True)


def cup():
    reset()
    mat = surface(material('White thin-wall PP cup', (214, 211, 208), .28), .28)
    lidm = surface(material('Clear-white snap lid', (222, 223, 222), .16), .16, n=512)
    lathe('Cup', [(0, 1.8), (26.4, 1.8), (27, .4), (27.8, 0), (28.8, .2), (29.1, 1), (29.3, 4), (38.2, 121), (38.4, 122), (39.4, 123), (39.4, 127), (38, 127.6), (37, 127), (36.6, 121), (28, 4.4), (0, 3)], mat, 224)
    lathe('Snap lid', [(41, 123.4), (43.6, 123.4), (44.4, 123.8), (44.5, 125), (43.4, 125.8), (43.2, 128), (43.9, 128.8), (44.2, 130.4), (43.8, 132.4), (42.4, 133.6), (40.8, 133.8), (39.4, 133.2), (38.6, 131.8), (38, 129.4), (37, 128.8),
                       (21.6, 129.2), (21, 129.5), (3.4, 129.5), (2.6, 128.9), (1, 128.9), (.7, 129.6), (0, 129.7)], lidm, 224)
    export('18-cup-container.glb', .65, True)


def protein():
    reset()
    mat = surface(material('White moulded PP', (214, 210, 207), .3), .3)
    lab = surface(material('Printed label', (255, 255, 255), .32), .32, n=512)
    nt = lab.node_tree
    for l in [l for l in nt.links if l.to_socket.name in ('Normal', 'Roughness')]:
        nt.links.remove(l)
    nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .3
    picture(lab, os.environ['LABEL'])
    lathe('Tub', [(0, 3), (46, 3), (47, .6), (48.4, 0), (51.6, 0), (53, .8), (53.4, 2.4), (53.4, 8.6), (52.8, 9.4), (52.3, 9.6), (52.3, 160), (51, 160), (51, 4), (0, 4)], mat, 256)
    o = lathe('Wrap label', [(52.6, 9.8), (52.6, 158.6)], lab, 256, 60)
    cylinder_uvs(o, 1, 9.8, 148.8)
    lathe('Lid', [(53, 157), (54.8, 157), (55.4, 157.6), (55.6, 167), (55, 169.6), (53, 171), (50, 171.4), (42, 171.4), (41, 171), (40.4, 169.8), (39.8, 168.8), (38.6, 168.4), (2.4, 168.4), (1.8, 169), (1, 168.8), (0, 168.8)], mat, 256)
    export('21-protein-container.glb', .6, True)


def rectangle():
    reset()
    mat = surface(material('Natural translucent PP', (210, 211, 209), .2), .2)
    rows = [(90, 46, 9, 2.2), (92, 48, 10, 1.6), (93, 49, 10.4, 1.4), (124, 72, 10, 1.4), (132, 78.6, 11, 1.8), (135.6, 81.6, 12, 3.2), (137.4, 83, 12.6, 6), (164.4, 109.8, 17, 59), (165, 110.4, 17.2, 59.8), (167, 112.6, 17.8, 60.2), (167.6, 113.2, 18, 61),
            (168, 113.8, 18.2, 65), (168.8, 114.6, 18.6, 66.2), (170.4, 116.2, 19, 66.4), (171.8, 117.6, 19.3, 65.8), (172, 118, 19.4, 64.8), (172, 118, 19.4, 62.4)]
    tub('Rectangle container', rows, mat, thick=.9)
    skirt = [(168.2, 114.2, 17.6, 62), (171, 117, 18.8, 61.8), (172, 118, 19.4, 61), (172, 118, 19.4, 57.4)]
    loft('Stacking skirt', [level(rrect(w, h, r), z) for w, h, r, z in skirt], mat, angle=45, thick=.9)
    k = Marks(Matrix.Translation((0, 0, 2.2)), mat, .32)
    for x, s in ((-24, '\u2615'), (-12, '\u2744'), (12, '\u2679'), (24, '\u2668')):
        k.rrect(8, 6.6, 1, .35, (x, -14), 0)
        k.text(s, x, -14, 4.6, 'seguisym.ttf')
    k.text('PP', 0, -14, 4.4, 'arialbd.ttf')
    k.ring(0, 2, 3.4, .4); k.ring(0, 2, 1, .5)
    export('22-rectangle-box.glb', .75, True)


def round_bottle():
    reset()
    mat = surface(material('Natural blow-moulded HDPE', (216, 211, 201), .36), .36, wave=.007)
    s = .175
    body = [(0, 562), (60, 562), (108, 564), (124, 562), (134, 553), (139, 540), (146, 515), (155, 480), (165, 445), (175, 405), (184, 360), (190.5, 318), (193.5, 280), (193.6, 245), (191, 215), (185, 193), (176, 178), (165, 169), (157, 163), (155, 158),
            (155, 118), (157, 78), (155.5, 74), (148, 74), (146, 78), (146, 165), (178, 215), (180, 300), (150, 460), (120, 548), (0, 550)]
    lathe('Jar', [(r * s, (564 - y) * s) for r, y in body], mat, 224, 50)
    thread('Neck thread', (564 - 146) * s, (564 - 92) * s, 155.5 * s, 1.5, 4.2, 2.2, .8, mat, 1, 224)
    export('23-small-round-bottle.glb', .8, True)


def salt():
    reset()
    mat = surface(material('White moulded HDPE', (216, 211, 206), .33), .33)
    black = surface(material('Speckled black cap', (20, 20, 22), .24), .24, vary=.03)
    dark = material('Hole shadow', (22, 21, 20), .8)
    sec = lambda w, z, r=6: level(rrect(w * .93, w * .93, min(r, 4.4), 400, 5 * w / 58), z)
    rings = [sec(8, 0, 1), sec(28, 1.8, 2.6), sec(44, 3.4, 4), sec(52.6, 4.5, 4.4), sec(55, 5.4, 4.4), sec(56, 7, 6), sec(56.4, 10, 6)]
    rings += [sec(56.4 + .6 * f, 10 + 95 * f, 6) for f in np.linspace(.1, 1, 9)] + [sec(56.4, 106.4, 6), sec(54, 107, 6), sec(44, 107, 8)]
    body = loft('Salt bottle', rings, mat, cap0=mat, cap1=mat, angle=24)
    for x, y in ((0, 8), (-6.6, -4.4), (6.6, -4.4)):
        cut(body, x, y, 2.6, -4, 9)
        sheet('Hole shadow', [circle(2.58, 32, x, y)], 6, 6.6, dark, .1)
    finish(body, mat, 24, False)
    n = 88 * 8
    th = np.linspace(0, TAU, n, endpoint=False)
    rib = np.clip(np.cos(th * 88) * 1.6, -1, 1) * .55
    ring = lambda r, z, g=0: np.column_stack([(r + g * rib) * np.cos(th), (r + g * rib) * np.sin(th), np.full(n, z)])
    ring = (lambda f: lambda r, z, g=0: f(r * 1.055, z, g))(ring)
    loft('Fluted cap', [ring(27.4, 107), ring(28, 107.1, .6), ring(28.4, 107.7, 1), ring(28.4, 113.6, 1), ring(28, 114.5, .7), ring(27.2, 115), ring(25.4, 115.2), ring(24.8, 114.8), ring(24.2, 113.2), ring(23.4, 112.7), ring(12.6, 112.4), ring(12, 112.2)], black, cap1=black, angle=40)
    export('24-salt-bottle.glb', .7, True)


def ribbed_tray():
    reset()
    mat = surface(material('White thermoformed PP', (209, 211, 210), .26), .26)
    n = 1440
    base = rrect(172, 112, 10, n)
    per = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(base, axis=0).T))])
    pitch = per[-1] / round(per[-1] / 4.3)
    wave = .5 - .5 * np.cos(per / pitch * TAU)
    wave = np.clip(wave * 1.35 - .15, 0, 1)
    keep = np.clip(np.minimum((86 - np.abs(base[:, 0])) + (56 - np.abs(base[:, 1])) - 12, 5) / 5, 0, 1)
    rib = wave * keep
    rows = [(101, 59, 6, 2.2, 0), (103, 61, 7, 2, 0), (104.4, 62.4, 7.4, .6, 0), (106, 64, 8, .4, 0), (132, 74, 8, .3, 0), (136, 77.4, 8, .3, .6), (141, 82, 8, .4, 1.1), (150, 91, 8.4, .8, 1.3), (155, 96, 9, 2, 1.4), (157.6, 98.6, 9.4, 4.4, 1.4)]
    rows += [(157.6 + 12 * f, 98.6 + 12 * f, 9.6 + 1.2 * f, 4.4 + 29 * f, 1.4) for f in (.2, .4, .6, .8, 1)]
    rows += [(171, 112, 11, 34.6, .5), (173.4, 114.4, 11.4, 35, 0), (174.6, 115.6, 11.8, 36.4, 0), (176, 117, 12.4, 39.6, 0), (177.4, 118.4, 13, 40.4, 0), (180, 121, 14, 40.6, 0), (197, 138, 17, 40.2, 0), (199.4, 140.4, 17.6, 39.4, 0), (200, 141, 17.8, 38, 0)]
    wall = rrect(141, 82, 6, n)
    rings = []
    for w, h, r, z, g in rows:
        P = offset(wall, (w - 141) / 2) if w >= 132 else rrect(w, h, r, n)
        lift = np.full(n, float(z)) + (rib * .9 if z < 1.5 and g else 0)
        rings.append(level(offset(P, -g * rib if z > 1.5 else 0), lift))
    loft('Ribbed tray', rings, mat, cap0=mat, angle=50, thick=.55)
    k = Marks(Matrix.Translation((0, 0, 2.2)), mat, .3)
    for x, y, s in ((-38, 0, '\u2744'), (38, 0, '\u2615'), (-20, -21, '\u2668'), (20, -21, '\u2679')):
        k.rrect(11, 8, 1, .35, (x, y), 0)
        k.text(s, x, y, 5.4, 'seguisym.ttf')
    k.text('PP', 0, 0, 4.6, 'arialbd.ttf')
    export('25-light-weight-container.glb', .8, True)


def d500():
    """Same measured profile as build_dairy_round_container_product13.py, on a clean mesh."""
    reset()
    mat = surface(material('White glossy PP', (218, 218, 216), .22), .22)
    prof = [(0, 2.2), (1.25, 2.2), (1.25, 2.6), (2.5, 2.72), (6, 2.75), (10, 2.68), (14, 2.55), (17.4, 2.42), (18, 2.12), (18.6, 2.4), (25.4, 2.28), (26, 1.98), (26.6, 2.26), (30, 2.15), (35, 2.05), (40, 2), (44, 2), (45, 1.2), (45.6, 0.3), (46.2, 0), (48.5, 0), (51, 0), (51.7, 0.2), (52.2, 0.8), (52.45, 1.8), (52.5, 2.6), (52.55, 6), (52.6, 9.4), (52.75, 9.7), (53, 10.3), (53.72, 16), (54.48, 22), (55.25, 28), (56.01, 34), (56.77, 40), (57.53, 46), (58.17, 51), (58.8, 56), (59.35, 56.3), (59.6, 56.9), (59.65, 58), (59.75, 60), (59.85, 62), (59.95, 64), (60, 65.4), (60, 66), (61.5, 66.5), (62.9, 66.9), (63.5, 67.2), (63.5, 67.7), (63.2, 68), (61.5, 68), (59.9, 68), (59.3, 68), (59, 67.5), (58.9, 66.6), (58.8, 65), (58.7, 63), (58.6, 60), (58.5, 57.5), (58, 56.6), (57.55, 56), (56.79, 50), (56.03, 44), (55.01, 36), (54, 28), (53.23, 22), (52.79, 18.5), (51.4, 16.2), (51.3, 15.5), (51.3, 13.8), (51.2, 12.5), (50.6, 9.5), (49.6, 6.8), (47.9, 4.8), (45.5, 3.7), (42.5, 3.3), (40, 3.2), (32, 3.2), (24, 3.2), (14, 3.2), (6, 3.2), (2, 3.25), (1, 3.45), (0.5, 3.55), (0, 3.6)]
    lathe('D500 bowl', prof, mat, 256, 36)
    for i in range(4):
        rib('Rim tick', [(59.6, 58, .5), (59.9, 62, .6), (60, 65.4, .5)], i * 90 + 12, 0, 2.4, mat)
    k = Marks(turn_over(2.1), mat, .22)
    for i, ch in enumerate('D-500  \u2022  500 ml  \u2022  FOOD GRADE PP'):
        if ch != ' ':
            a = 210 + i * 4
            k.text(ch, 36.5 * math.cos(math.radians(a)), 36.5 * math.sin(math.radians(a)), 3.6, 'arial.ttf', a + 90)
    k.stroke(poly(3, 5, 90), .7, True, origin=(0, 32))
    k.text('5', 0, 31.8, 4, 'arialbd.ttf')
    k.text('PP', 0, 24, 3, 'arial.ttf')
    export('12-d500-bowl.glb', .7, True)


BUILD = {'12': d500, '02': bucket, '13': d250, '17': fan, '18': cup, '21': protein, '22': rectangle, '23': round_bottle, '24': salt, '25': ribbed_tray}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
    print('ALL_DONE')
