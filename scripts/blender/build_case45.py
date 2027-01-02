"""45 Lassi cup: round rim running down to a rounded-square base, with an in-mould wrap label.
Proportions are read from photos; the overall size (80 mm rim) is an estimate. The artwork is an original, unbranded design.
"""
from pathlib import Path
import math
import sys
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *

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


def cup():
    reset()
    mat = surface(material('White moulded PP', (219, 218, 213), .32), .32)
    lab = material('Printed in-mould label', (255, 255, 255), .34)
    picture(lab, LABELS / '45-lassi-cup.webp')
    up = [wall(z) for z in np.linspace(2.2, TOP - 4, 30)]
    flange = [(70.4, TOP - 2.8), (71.2, TOP - 2.2), (77.6, TOP - 2.2), (79, TOP - 2.5), (79.8, TOP - 1.9), (80, TOP - 1), (79.6, TOP - .3), (78.6, TOP), (71.6, TOP), (70.3, TOP - .3), (69.7, TOP - 1.1), (69.5, TOP - 2.4), (69.3, TOP - 5), (68.9, TOP - 5.6), (68.3, TOP - 5.9)]
    down = [wall(z, -1) for z in np.linspace(TOP - 8, 7, 30)]
    under = [foot(37, 6, 1.6), foot(40.4, 7.4, 1.5), foot(41.2, 7.8, .9), foot(42, 8.1, .2), foot(43, 8.6, 0), foot(45.6, 9.6, 0), foot(46.9, 10.2, .5), foot(47.6, 10.5, 1.2)]
    floor = [foot(45.6, 9.8, 5), foot(43.8, 9.2, 3.6), foot(41.4, 8.4, 2.9), foot(38, 7, 2.7)]
    loft('Cup', under + up + [foot(w, w / 2, z) for w, z in flange] + down + floor, mat, cap0=mat, cap1=mat, angle=42)
    z0, z1 = 3.4, TOP - 3.4
    zs = np.linspace(z0, z1, 40)
    o = loft('Wrap label', [wall(z, .07) for z in zs], lab, angle=60)
    uv = o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        js = [v % N for v in p.vertices]
        for li, v, j in zip(p.loop_indices, p.vertices, js):
            uv.data[li].uv = ((N if j == 0 and max(js) == N - 1 else j) / N, (v // N) / (len(zs) - 1))
    k = Marks(Matrix.Translation((0, 0, 2.75)), mat, .5)
    k.ring(0, 0, 1.1, .7)
    for side in (-1, 1):
        for y in (-5, 5):
            k.stroke([(side * 21.2, y), (side * 19.4, y - .5), (side * 17.8, y - .2)], .9, smooth=True)
    export('45-lassi-cup.glb', .6, True)


if __name__ == '__main__':
    cup()
    print('ALL_DONE')
