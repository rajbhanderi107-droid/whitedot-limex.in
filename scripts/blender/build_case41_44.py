"""Case studies 41-44, reconstructed from the supplied product photos (2026-12-23):
41 round 600 ml container, 42 blue filter housing, 43 white threaded filter housing, 44 wide BB 10 filter housing.
Proportions are read off the photos; absolute dimensions are visual estimates, not measured data.
Unbranded by request: maker names, logos and phone numbers are never modelled.
Run: blender -b -t 4 --factory-startup --python this_file.py [-- 41 42 43 44]
"""
from pathlib import Path
import math
import sys
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *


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
