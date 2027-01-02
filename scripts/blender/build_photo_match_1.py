"""Photo-matched rebuilds, batch 1: 01 bobbin, 03 motor cap, 15 round pipe, 26 food tray, 27 round dish, 28 powder bottle.
Proportions and colours are read off the product photos; absolute sizes are visual estimates.
Unbranded by request: maker names and logos on the real parts are left out.
Run: blender -b -t 4 --factory-startup --python this_file.py [-- 01 03 15 26 27 28]
"""
from pathlib import Path
import math
import sys
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *

TAU = math.tau


def circle(r, n=128, x=0, y=0):
    return [(x + r * math.cos(TAU * i / n), y + r * math.sin(TAU * i / n)) for i in range(n)]


def slot(r, mid, length, width, n=10):
    """Arc-shaped slot with round ends, centred on radius r at angle mid."""
    h, c = width / 2, max(0, length - width) / 2 / r
    pts = [((r + h) * math.cos(mid + c * t), (r + h) * math.sin(mid + c * t)) for t in np.linspace(-1, 1, n)]
    for s, side in ((1, 1), (-1, -1)):
        if side == -1:
            pts += [((r - h) * math.cos(mid - c * t), (r - h) * math.sin(mid - c * t)) for t in np.linspace(-1, 1, n)]
        a = mid + s * c
        ox, oy = r * math.cos(a), r * math.sin(a)
        for q in np.linspace(0, math.pi, 10)[1:-1]:
            w = a + (q if s == 1 else math.pi + q)
            pts.append((ox + h * math.cos(w), oy + h * math.sin(w)))
    return pts


# 01 ─────────────────────────────────────────────────────────
def bobbin():
    reset()
    mat = surface(material('Orange moulded PP', (216, 98, 8), .3), .3)
    glow = surface(material('Orange lit through the wall', (176, 42, 10), .4), .4, n=512, tile=40)
    H, R, ro, ri = 82, 45, 26.6, 23.4
    cols, rows, hw, hh = 10, 4, 5.4, 4.3
    zs = [H / 2 + (i - 1.5) * 15.2 for i in range(rows)]
    ths, solid = [], []
    half = hw / 2 / ro
    for c in range(cols):
        a = TAU * c / cols
        for t in np.linspace(a - half, a + half, 5)[:-1]:
            ths.append(t); solid.append(False)
        for t in np.linspace(a + half, a + TAU / cols - half, 13)[:-1]:
            ths.append(t); solid.append(True)
    zz, zsolid = [4.5], []
    for z in zs:
        for q in np.linspace(zz[-1], z - hh / 2, 5)[1:]:
            zz.append(q); zsolid.append(True)
        zz.append(z + hh / 2); zsolid.append(False)
    for q in np.linspace(zz[-1], H - 4.5, 5)[1:]:
        zz.append(q); zsolid.append(True)
    n, m = len(ths), len(zz)
    vs = [(ro * math.cos(ths[j]), ro * math.sin(ths[j]), z) for z in zz for j in range(n)]
    vs += [(ri * math.cos(t), ri * math.sin(t), z) for z in zz for t in ths]
    hole = lambda i, j: not zsolid[i] and not solid[j % n]
    O = lambda i, j: i * n + j % n
    I = lambda i, j: m * n + O(i, j)
    fs, inner = [], []
    for i in range(m - 1):
        for j in range(n):
            if hole(i, j):
                fs += [(O(i, j), O(i, j + 1), I(i, j + 1), I(i, j)), (O(i + 1, j + 1), O(i + 1, j), I(i + 1, j), I(i + 1, j + 1))]
                if not hole(i, j - 1):
                    fs.append((O(i + 1, j), O(i, j), I(i, j), I(i + 1, j)))
                if not hole(i, j + 1):
                    fs.append((O(i, j + 1), O(i + 1, j + 1), I(i + 1, j + 1), I(i, j + 1)))
            else:
                fs.append((O(i, j), O(i, j + 1), O(i + 1, j + 1), O(i + 1, j)))
                inner.append((I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)))
    k = len(fs)
    o = mesh('Perforated barrel', vs, fs + inner, mat, 35)
    o.data.materials.append(glow)
    for p in o.data.polygons[k:]:
        p.material_index = 1
    b = o.modifiers.new('soft', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = .35 * MM, 2, 'ANGLE', math.radians(50)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='soft')
    for z, s in ((0, 1), (H, -1)):
        lo, hi = sorted((z, z + s * 5.4))
        holes = [circle(2.25, 40, .755 * R * math.cos(TAU * (i + .25) / 14), .755 * R * math.sin(TAU * (i + .25) / 14)) for i in range(14)]
        sheet('Flange', [circle(R - 2, 256), circle(23.5, 192)] + holes, lo, hi, mat, .5)
        lathe('Rounded flange rim', [(R - 3.2, lo + .03)] + arc(R - 2.65, z + s * 2.7, 2.67, -90, 90, 14) + [(R - 3.2, hi - .03)], mat, 256)
        lathe('Barrel fillet', [(ro - .5, z + s * 7.9), (ro + .06, z + s * 7.85)] + [(ro + 2.46 - 2.4 * math.sin(math.radians(a)), z + s * (7.8 - 2.5 * math.cos(math.radians(a)))) for a in range(90, -1, -10)] + [(ro + 2.6, z + s * 5.0)], mat, 192)
        wedges, h = [], 2.0
        for i in range(10):
            a, b = TAU * i / 10, TAU * (i + 1) / 10
            g = math.asin(h / 22.3)
            tip, mid = h / math.sin(TAU / 20), (a + b) / 2
            rim = [(22.3 * math.cos(q), 22.3 * math.sin(q)) for q in np.linspace(a + g, b - g, 9)]
            wedges.append([(tip * math.cos(mid), tip * math.sin(mid))] + rim)
        a0, a1 = sorted((z + s * 1.2, z + s * 4.6))
        sheet('Spoked web', [circle(23.8, 192), circle(3.6, 64)] + wedges, a0, a1, mat, .3)
        k = Marks(Matrix.Translation((0, 0, z)), mat, .12)
        for r in (.645 * R, .84 * R):
            k.stroke(poly(160, r), .35, True)
    export('01-bobbin.glb', .7, True)


# 03 ─────────────────────────────────────────────────────────
def motor_cover():
    reset()
    mat = material('Gloss black moulded PP', (24, 24, 28), .17)
    out = [(63.6, 4.6), (63.9, 1.2), (64.6, .2), (65.6, .1), (77, 9.6), (77.8, 10.8), (79, 61.5), (79.1, 62.2), (79.9, 62.6), (80.2, 63.2), (80.6, 83), (80.2, 83.6)]
    ins = [(78.4, 83.6), (78, 83), (77.4, 62), (75.8, 12.4), (64.4, 2.9), (63.7, 7)]
    body = lathe('Cover shell', out + ins, mat, 288)
    for a in (40, 130, 220, 310):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(79 * MM * math.cos(math.radians(a)), 79 * MM * math.sin(math.radians(a)), .0725), rotation=(0, 0, math.radians(a)))
        tool = bpy.context.object
        tool.scale = (.012, .009, .006)
        c = body.modifiers.new('cut', 'BOOLEAN')
        c.object, c.solver = tool, 'EXACT'
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier='cut')
        bpy.data.objects.remove(tool)
    finish(body, mat, 32, False)
    slots = [slot(54.5, TAU * (i + .5) / 16 + .02, 16.4, 6.8) for i in range(16)]
    slots += [slot(43.2, TAU * (i + .5) / 16 + .02, 12.2, 5.6) for i in range(16)]
    slots += [slot(32.4, TAU * i / 8 + math.pi / 8 * 0, 19, 6.4) for i in range(8)]
    slots += [slot(21, TAU * i / 8, 11, 5.4) for i in range(8)]
    lug = [(8 * math.cos(t), 8 * math.sin(t)) for t in np.linspace(.22, math.pi - .22, 24)]
    turned = lambda pts: [(-y, x) for x, y in pts]
    centre = turned(lug + [(-5.2, 1.7), (-5.2, -1.7)] + [(-x, -y) for x, y in lug] + [(5.2, -1.7), (5.2, 1.7)])
    sheet('Ventilated grille', [circle(63.8, 288), centre] + slots, 4.4, 7.2, mat, .55)
    turn = Matrix.Rotation(math.pi / 2, 4, 'X')
    for o in bpy.data.objects:
        o.data.transform(Matrix.Translation((0, 0, 80.6 * MM)) @ Matrix.Rotation(math.radians(-90), 4, 'X') @ Matrix.Translation((0, 0, -42 * MM)))
    export('03-motor-cover.glb', .5, True)


# 15 ─────────────────────────────────────────────────────────
def round_pipe():
    reset()
    outer = surface(material('Grey extruded wall', (112, 112, 116), .24), .24, stretch=6)
    inner = surface(material('Grey ribbed bore', (143, 147, 146), .5), .5, n=512, tile=40, stretch=5)
    R, L, wall, pitch, n = 70, 109, 7, 13.6, 256
    th = np.linspace(0, TAU, n, endpoint=False)
    edge = lambda q: 1.5 * np.sin(q + .6) + .8 * np.sin(2 * q)
    def ring(r, z, seam):
        zz = z + edge(th) * (z / L)
        ph = (zz / pitch - th / TAU) % 1
        d = np.minimum(ph, 1 - ph) * pitch
        rr = r - (.05 * np.exp(-(d / .9) ** 2) if seam else 0)
        return np.column_stack([rr * np.cos(th), rr * np.sin(th), zz])
    loft('Spiral-wound wall', [ring(R - .5, 0, 0)] + [ring(R, z, 1) for z in np.linspace(.6, L - .6, 90)] + [ring(R - .5, L, 0)], outer, angle=60)
    weld = surface(material('Pale spiral weld', (172, 172, 176), .3), .3, n=512)
    thread('Weld hairline', 1.6, L - 2.6, R - .06, .24, pitch, .95, .5, weld, 1, 224)['relief'] = True
    def bore(z):
        zz = z + edge(th) * (z / L)
        ph = (zz / (pitch / 2) - 2 * th / TAU) % 1
        rr = R - wall - .9 * np.abs(np.sin(ph * math.pi)) ** .6
        return np.column_stack([rr * np.cos(th), rr * np.sin(th), zz])
    loft('Ribbed bore', [bore(z) for z in np.linspace(L, 0, 170)], inner, angle=60)
    for z in (0, L):
        b = bore(z)
        loft('Cut end', [ring(R - .5, z, 0), b] if z else [b, ring(R - .5, z, 0)], outer, angle=30)
    export('15-round-pipe.glb', .7, True)


# 26 ─────────────────────────────────────────────────────────
def food_tray():
    reset()
    mat = material('Black thermoformed PP', (33, 33, 37), .27)
    waffle = surface(material('Black embossed waffle', (35, 35, 39), .3), .3, tile=28, n=1024, height=grid_height(1024, 8, .5))
    px = .268
    at = lambda pts: [((x - 469) * px, (366 - y) * px) for x, y in pts]
    t = np.linspace(0, TAU, 720, endpoint=False)
    c, s = np.cos(t), np.sin(t)
    k = (np.abs(c / 120) ** 4.6 + np.abs(s / 91.5) ** 4.6) ** (-1 / 4.6)
    rim = np.column_stack([k * c, k * s])
    prof = [(-8.2, 0), (-7.6, .1), (-6.9, 1.9), (-6.3, 2.3), (-3.6, 2.3), (-3, 1.9), (-2.4, .2), (-1.8, -.1), (-.5, -.2), (0, -.6), (.4, -3.6), (.9, -4.1), (2.2, -4.2)]
    loft('Snap rim', [level(offset(rim, d), z) for d, z in prof], mat, thick=.6, angle=50)
    cells = [
        [(98, 125), (130, 75), (195, 53), (300, 46), (385, 62), (428, 112), (436, 200), (442, 285), (462, 360), (477, 440), (479, 530), (458, 610), (400, 654), (300, 663), (180, 648), (108, 608), (80, 530), (74, 410), (82, 260)],
        [(466, 175), (466, 110), (495, 62), (560, 42), (680, 40), (785, 56), (838, 98), (858, 170), (850, 222), (812, 246), (735, 258), (620, 268), (530, 264), (482, 232)],
        [(503, 460), (500, 375), (524, 318), (585, 299), (700, 291), (815, 288), (866, 314), (886, 375), (887, 470), (870, 575), (832, 636), (755, 658), (640, 661), (560, 648), (516, 595)],
    ]
    depth, holes = 43, []
    for i, pts in enumerate(cells):
        raw = np.array(at(pts))
        length = np.hypot(*np.diff(np.vstack([raw, raw[:1]]), axis=0).T).sum()
        ribs = round(length / 5.3)
        P = spline(raw, ribs * 12)
        rib = .5 - .5 * np.cos(np.arange(len(P)) * TAU / 12)
        holes.append([tuple(q) for q in P[::3]])
        rows = [(0, .1, 0), (-.5, -.1, 0), (-1, -.9, 0), (-1.3, -2.4, .3), (-1.5, -3.6, 1.2)]
        rows += [(-1.5 - 3 * f, -3.6 - 31.4 * f, 1.35) for f in (.15, .35, .55, .75, 1)]
        rows += [(-5.2, -37.4, 1.4), (-6.8, -39.8, 1.4), (-9, -41.7, 1.2), (-11.4, -42.8, .7), (-12.6, -43, 0), (-13.4, -42.9, 0), (-14, -42.1, 0), (-14.6, -41.9, 0)]
        rings = [level(offset(P, d - a * rib), z) for d, z, a in rows]
        loft('Ribbed compartment', rings, mat, cap1=waffle, angle=50, thick=.55)
    for x, y, a in ((451, 55, -90), (487, 292, 0), (866, 280, 180), (478, 650, 90)):
        X, Y = at([(x, y)])[0]
        triangle = np.array(poly(3,9.3,a,.16))
        origin = np.array((X,Y))
        holes.append([tuple(p) for p in triangle+origin])
        loft('Triangle recess', [level(triangle*f+origin,z) for f,z in [(1,.12),(.94,-.2),(.82,-1.8),(.72,-2.1)]], mat,cap1=mat,thick=.5)
    sheet('Tray deck', [[tuple(q) for q in offset(rim, -7.9)[::2]]] + holes, -.45, .12, mat, .05)
    out = offset(rim, .6)
    pick = [tuple(q) for q in out if q[0] > 84 and q[1] > 52]
    tab = pick + [(84, 88)] + [(113 + 5 * math.cos(q), 83 + 5 * math.sin(q)) for q in np.linspace(math.pi / 2, 0, 8)] + [(118, 52)]
    sheet('Lift tab', [tab], -4.6, -4.0, waffle, .1)
    sheet('Smooth label panel', [[(x, y) for x, y in at([(222, 440), (330, 440), (330, 282), (222, 282)])]], -42, -41.3, mat, .2)
    k = Marks(Matrix.Translation((0, 0, -41.3)), mat, .4)
    X, Y = at([(276, 362)])[0]
    k.text('\u2679', X, Y + 4, 13, 'seguisym.ttf')
    k.text('PP', X, Y - 8, 6, 'arialbd.ttf')
    for o in bpy.data.objects:
        o.data.transform(Matrix.Translation((0, 0, 43.6 * MM)))
    export('26-food-tray-dish.glb', .45, True)


# 27 ─────────────────────────────────────────────────────────
def round_dish():
    reset()
    white = (216, 214, 207)
    mat = surface(material('White thermoformed sheet', white, .34), .34)
    waffle = surface(material('White embossed waffle', white, .38), .38, tile=20, height=grid_height(1024, 10, .32))
    ribs, per = 66, 20
    th = np.linspace(0, TAU, ribs * per, endpoint=False)
    ph = np.abs(((th * ribs / TAU) % 1) - .5) * 2
    groove = np.clip((ph - .62) / .12, 0, 1)
    groove = groove * groove * (3 - 2 * groove)
    fine = np.clip((np.abs(((th * ribs * 2 / TAU) % 1) - .5) * 2 - .8) / .15, 0, 1)
    rows = [(35, 1.3, 0, 0), (35.7, 1.2, 0, 0), (36.4, .1, 0, 0), (37.2, 0, 0, 0), (44, 0, 0, 0), (46.4, .1, 0, 0), (47.4, .2, .5, 0), (48.4, .3, 1, 0), (54,2,1.3,0),(61,4,1.35,0),(65.3,5.3,1.35,0),(66,5.6,1.35,0),(66.6,6.4,1.35,0),
            (72,14.3,1.35,0),(78,23.1,1.35,0),(80.6,27,1.3,0),(81,27.5,1,0),(81.6,28,.1,0),(82.5,28.6,0,.5),(84,29,0,1),(86.5, 28.7, 0, 1), (88.6, 28, 0, .8), (89.6, 27, 0, 0), (90, 25.8, 0, 0)]
    rings = []
    for i, (r, z, g, f) in enumerate(rows):
        a, b = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 1)]
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        nr, nz = (b[1] - a[1]) / d, -(b[0] - a[0]) / d
        q = g * groove + .45 * f * fine
        rings.append(np.column_stack([(r + nr * q) * np.cos(th), (r + nr * q) * np.sin(th), z + nz * q]))
    loft('Ribbed dish', rings, mat, cap0=waffle, angle=50, thick=.6)
    for o in bpy.data.objects:
        o.data.transform(Matrix.Translation((0, 0, 1.6 * MM)))
    export('27-thermoforming-dish.glb', .8, True)


# 28 ─────────────────────────────────────────────────────────
def powder_bottle():
    reset()
    mat = surface(material('Natural blow-moulded HDPE', (214, 208, 197), .33), .33)
    px, x0, y0 = .1814, 476, 914
    n = 288
    th = np.linspace(0, TAU, n, endpoint=False)
    def section(l, r, half, z, tilt=0, e=3.0, blend=0, circ=0):
        cx, a = ((l + r) / 2 - x0) * px, (r - l) / 2 * px
        c, s = np.cos(th), np.sin(th)
        k = (np.abs(c) ** e + np.abs(s) ** e) ** (-1 / e)
        X, Y = cx + a * k * c, half * k * s
        X, Y = X * (1 - blend) + circ * c * blend, Y * (1 - blend) + circ * s * blend
        return np.column_stack([X, Y, z + tilt * X])
    Z = lambda y: (y0 - y) * px
    rows = [(330, 640, 19, 906, 0), (300, 668, 22.5, 910, 0), (279, 690, 24.4, 906, 0), (262, 707, 25.6, 896, 0), (250, 718, 26.3, 878, 0), (245, 723, 26.6, 850, 0), (246, 722, 26.6, 822, 0),
            (251, 716, 26.4, 795, 0), (258, 708, 26.2, 768, 0), (262, 705, 26.1, 742, 0), (261, 706, 26.1, 712, 0), (255, 712, 26.3, 655, 0), (246, 719, 26.7, 580, .012),
            (236, 727, 27.1, 490, .04), (225, 735, 27.5, 400, .08), (213, 743, 27.9, 300, .125), (206, 748, 28, 236, .139), (204, 750, 28, 222, .139), (204, 751, 27.9, 212, .139),
            (207, 749, 27.4, 204, .139), (213, 743, 26.6, 199, .139), (221, 734, 25.4, 197, .139), (226, 727, 24.6, 195, .139), (228, 722, 24.2, 190, .139), (228, 721, 24.1, 182, .139),
            (231, 718, 23.6, 177, .139), (238, 711, 22.6, 173.5, .139)]
    rings = [section(l, r, h, Z(y), t) for l, r, h, y, t in rows]
    neck = 19.6
    for l, r, h, y, t, b in ((262, 690, 21.8, 171, .134, .06), (300, 655, 21.3, 168, .12, .28), (330, 625, 20.8, 163, .09, .6), (350, 604, 20.2, 154, .05, .88), (360, 592, 20, 143, .015, 1), (362, 590, 20, 134, 0, 1)):
        rings.append(section(l, r, h, Z(y), t, 3 - .9 * b, b, neck + 2.6 * (1 - b) + (.9 if y == 154 else 0)))
    for r, y in ((neck, 133), (19.8, 130), (20.3, 125), (20.9, 120), (21.4, 115.5), (21.55, 113.5), (21.3, 111.5), (20.5, 104), (20.2, 98), (20.1, 90), (19.3, 88), (18.4, 88), (18.1, 89.5), (18.1, 150)):
        rings.append(np.column_stack([r * np.cos(th), r * np.sin(th), np.full(n, Z(y))]))
    o = loft('Blow-moulded bottle', rings, mat, cap0=mat, angle=60)
    # Daylight passes through the thin collar, so its underside is never a dark ring.
    for name, glow, low, high in (('Collar lit through the wall', .36, 121, 113), ('Collar fade', .17, 131, 121)):
        lit = surface(material(name, (214, 208, 197), .33), .33, n=512)
        bsdf = lit.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Emission Color'].default_value = bsdf.inputs['Base Color'].default_value if not bsdf.inputs['Base Color'].is_linked else (*srgb(214, 208, 197)[:3], 1)
        bsdf.inputs['Emission Strength'].default_value = glow
        o.data.materials.append(lit)
        for p in o.data.polygons:
            c = p.center / MM
            if Z(low) < c.z < Z(high) and p.normal.z < -.1 and math.hypot(c.x, c.y) < 23:
                p.material_index = len(o.data.materials) - 1
    lathe('Neck floor shade', [(18.3, Z(150)), (0, Z(150))], mat, 96)
    export('28-powder-bottle.glb', .45, True)


BUILD = {'01': bobbin, '03': motor_cover, '15': round_pipe, '26': food_tray, '27': round_dish, '28': powder_bottle}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
    print('ALL_DONE')
