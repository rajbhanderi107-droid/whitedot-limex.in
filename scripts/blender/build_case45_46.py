"""45 IML cup (round rim, rounded-square base) and 46 IML thin wall container (round tub with a tamper collar).
Proportions are read from photos; overall sizes are estimates. The label pictures are drawn for these models and carry
no company name, logo, address or licence number.
"""
from pathlib import Path
import math
import sys
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *
from build_photo_match_2 import turn_over

N = 480
TOP, BASE = 125, 47.4       # height of the rim's upper face, width of the square base


def ring(w, r):
    """Outline with n points that starts at the front-left corner, so round and square rings line up without twist."""
    P = rrect(w, w, min(r, w / 2 - .001), N * 40)
    start = np.argmin(np.hypot(P[:, 0] / np.hypot(*P.T) + math.sqrt(.5), P[:, 1] / np.hypot(*P.T) + math.sqrt(.5)))
    return np.roll(P, -start, 0)[::40]


def wall(z, d=0):
    """Outer wall at height z, moved outwards by d."""
    t = z / TOP
    return level(ring(BASE + (70.4 - BASE) * t + 2 * d, 10.5 + (35.2 - 10.5) * t + d), z)


def foot(w, r, z):
    return level(ring(w, r), z)


def wrap(rings, mat):
    """Label skin whose picture runs once around, starting at the first point of each ring."""
    o = loft('Wrap label', rings, mat, angle=60)
    uv = o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        js = [v % N for v in p.vertices]
        for li, v, j in zip(p.loop_indices, p.vertices, js):
            uv.data[li].uv = ((N if j == 0 and max(js) == N - 1 else j) / N, (v // N) / (len(rings) - 1))


def cup():
    reset()
    mat = surface(material('White moulded PP', (219, 218, 213), .32), .32)
    lab = material('Printed in-mould label', (255, 255, 255), .34)
    picture(lab, LABELS / '45-iml-cup.webp')
    up = [wall(z) for z in np.linspace(2.2, TOP - 4, 30)]
    flange = [(70.4, TOP - 2.8), (71.2, TOP - 2.2), (77.6, TOP - 2.2), (79, TOP - 2.5), (79.8, TOP - 1.9), (80, TOP - 1), (79.6, TOP - .3), (78.6, TOP), (71.6, TOP), (70.3, TOP - .3), (69.7, TOP - 1.1), (69.5, TOP - 2.4), (69.3, TOP - 5), (68.9, TOP - 5.6), (68.3, TOP - 5.9)]
    down = [wall(z, -1) for z in np.linspace(TOP - 8, 7, 30)]
    under = [foot(37, 6, 1.6), foot(40.4, 7.4, 1.5), foot(41.2, 7.8, .9), foot(42, 8.1, .2), foot(43, 8.6, 0), foot(45.6, 9.6, 0), foot(46.9, 10.2, .5), foot(47.6, 10.5, 1.2)]
    floor = [foot(45.6, 9.8, 5), foot(43.8, 9.2, 3.6), foot(41.4, 8.4, 2.9), foot(38, 7, 2.7)]
    loft('Cup', under + up + [foot(w, w / 2, z) for w, z in flange] + down + floor, mat, cap0=mat, cap1=mat, angle=42)
    z0, z1 = 3.4, TOP - 3.4
    zs = np.linspace(z0, z1, 40)
    wrap([wall(z, .07) for z in zs], lab)
    k = Marks(Matrix.Translation((0, 0, 2.75)), mat, .5)
    k.ring(0, 0, 1.1, .7)
    for side in (-1, 1):
        for y in (-5, 5):
            k.stroke([(side * 21.2, y), (side * 19.4, y - .5), (side * 17.8, y - .2)], .9, smooth=True)
    export('45-iml-cup.glb', .6, True)


def container():
    reset()
    mat = surface(material('White moulded PP', (219, 218, 213), .32), .32)
    lab = material('Printed in-mould label', (255, 255, 255), .34)
    picture(lab, LABELS / '46-iml-container.webp')
    side = lambda z: 43.6 + (48.4 - 43.6) * (z - 1.5) / 81.5
    lathe('Tub', [(0, 3.1), (1, 3.1), (3.4, 2.9), (4, 2.1), (26.4, 2.1), (26.9, 1.5), (27.7, 1.5), (28.2, 2.1), (40.6, 2.1), (41.5, 1.2), (41.9, .2), (42.3, 0), (43, 0), (43.5, .5), (side(1.5), 1.5),
                  (side(83), 83), (48.6, 89), (51.6, 89.6), (52.1, 90.2), (52.1, 94.9), (51.8, 95.7), (51.1, 96), (50.5, 96), (49.9, 95.6), (49.7, 94.8), (49.7, 92.4), (49.4, 91.9), (48.5, 91.6), (48.1, 91), (47.9, 89), (47.3, 83),
                  (43, 6), (42.3, 4.4), (40.8, 3.8), (27.6, 3.6), (27.1, 4), (26.5, 3.6), (4, 3.6), (3, 4), (0, 4.1)], mat, 256)
    # Tamper collar: a hanging skirt with stiffening fins behind it, one vent hole and the pull tab.
    collar = lathe('Collar', [(50.6, 88.9), (50.6, 90.1), (54.5, 90.1), (55, 89.8), (55.2, 89.2), (55.5, 79.2), (55.3, 78.8), (54.7, 78.8), (54.5, 79.2), (54.2, 88.4), (53.8, 88.9), (50.6, 88.9)], mat, 256)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=1.5 * MM, depth=8 * MM)
    tool = bpy.context.object
    az = math.radians(238)
    tool.matrix_world = Matrix.Translation(Vector((55 * math.cos(az), 55 * math.sin(az), 85)) * MM) @ Vector((math.cos(az), math.sin(az), 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bpy.context.view_layer.update()
    m = collar.modifiers.new('hole', 'BOOLEAN')
    m.object, m.operation, m.solver = tool, 'DIFFERENCE', 'EXACT'
    bpy.context.view_layer.objects.active = collar
    bpy.ops.object.modifier_apply(modifier='hole')
    bpy.data.objects.remove(tool)
    finish(collar, mat, 32, recalc=False)
    vs, fs = [], []
    for i in range(44):
        a = math.tau * i / 44
        c, d = math.cos(a), math.sin(a)
        b = len(vs)
        for r, z in ((48.3, 89), (54.6, 89), (54.9, 81), (52.6, 81), (48.3, 86)):
            for t in (-.35, .35):
                vs.append((r * c - t * d, r * d + t * c, z))
        fs += [tuple(b + k for k in (0, 2, 4, 6, 8)), tuple(b + k for k in (9, 7, 5, 3, 1))]
        fs += [(b + 2 * k, b + 2 * k + 1, b + (2 * k + 3) % 10, b + (2 * k + 2) % 10) for k in range(5)]
    mesh('Collar fins', vs, fs, mat, 20)
    for az, half, out in ((322, 9, .75), (311.6, .5, .5), (332.4, .5, .5)):
        rows = []
        for r, z in ((55.2, 88.8), (55.2 + out, 88.3), (55.5 + out, 80), (55.4, 79.5)):
            rows.append([((r - .5 * (abs(k) == 8) * (half > 1)) * math.cos(math.radians(az + half * k / 8)), (r - .5 * (abs(k) == 8) * (half > 1)) * math.sin(math.radians(az + half * k / 8)), z) for k in range(-8, 9)])
        mesh('Pull tab', [p for row in rows for p in row], [(a * 17 + k, a * 17 + 17 + k, a * 17 + 18 + k, a * 17 + 1 + k) for a in range(3) for k in range(16)], mat, 35)
    start = math.radians(165.6)
    circle = lambda r: np.array([(r * math.cos(start + math.tau * j / N), r * math.sin(start + math.tau * j / N)) for j in range(N)])
    wrap([level(circle(side(z) + .07), z) for z in np.linspace(2.2, 82.6, 24)], lab)
    for i, kind in enumerate(('freeze', 'food', 'wash', 'recycle')):
        a = 30 - 22 * i
        x, y = 34.4 * math.cos(math.radians(a)), 34.4 * math.sin(math.radians(a))
        k = Marks(turn_over(2.1) @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(a - 90), 4, 'Z'), mat, .3)
        k.rrect(9, 9, 1.2, .4, (0, 0), 0)
        icon(k, kind, 0, 0, 6, .4)
    k = Marks(turn_over(2.1) @ Matrix.Rotation(math.radians(90), 4, 'Z'), mat, .3)
    k.text('550 ml', 0, 20, 3.6, 'arial.ttf')
    k.text('Reusable', 0, 15.6, 3.2, 'arial.ttf')
    export('46-iml-container.glb', .6, True)


BUILD = {'45': cup, '46': container}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
    print('ALL_DONE')
