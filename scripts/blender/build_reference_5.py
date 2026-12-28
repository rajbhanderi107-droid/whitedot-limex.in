"""Reference-grade rebuilds: 33 strip tape roll, 34 dark plastic talpatri. Shapes, features and colours follow the earlier models."""
from pathlib import Path
import math
import sys
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
import casekit
from casekit import *

TAU = math.tau


def tone(m, rgb):
    """Base colour tile; rgb is an (n, n, 3) array of sRGB values 0..1."""
    n = rgb.shape[0]
    im = bpy.data.images.new(m.name + ' colour', n, n)
    im.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1), np.ones((n, n))]).astype(np.float32).ravel())
    im.pack()
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = im
    m.node_tree.links.new(t.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def polar_uvs(o, around, r0, span):
    me = o.data
    layer = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        mid = math.atan2(p.center.y, p.center.x)
        for li, vi in zip(p.loop_indices, p.vertices):
            c = me.vertices[vi].co
            a = mid + (math.atan2(c.y, c.x) - mid + math.pi) % TAU - math.pi
            layer.data[li].uv = (a / TAU * around, (math.hypot(c.x, c.y) / MM - r0) / span)
    o.data.materials[0]['keepuv'] = True


def strip_tape():
    reset()
    H, RI, RC, RO, th = 20.2, 37.6, 41.2, 69.0, .55
    white = np.array([224, 225, 224]) / 255
    n = 1024
    v, u = np.mgrid[0:n, 0:n] / n
    tile = TAU * 68.8 / 20
    d1, d2 = np.sin(math.pi * (u * 9 + v * 15)), np.sin(math.pi * (u * 9 - v * 15))
    emboss = .045 * np.minimum(np.abs(d1), np.abs(d2)) ** .7
    d = np.minimum(np.abs(d1), np.abs(d2))
    strap = surface(material('White embossed strap', (224, 225, 224), .36), .36, tile=tile, n=n, grain=.0003, wave=.005, vary=.02, height=emboss)
    tone(strap, white[None, None] * (.95 + .05 * np.clip(d * 2.2, 0, 1))[..., None])

    span, wraps = RO - RC, 46
    rng = np.random.default_rng(4)
    k = v * wraps + .16 * tile_noise(n, 1, 4, 11, 1)
    idx, f = np.floor(k).astype(int) % wraps, k % 1
    lift = rng.normal(0, .035, wraps)
    round_ = 1 - np.abs(f * 2 - 1) ** 4
    wound = surface(material('Wound strap edges', (224, 225, 224), .46), .46, tile=span, n=n, grain=.0003, wave=.008, vary=.02, height=.07 * round_ + lift[idx])
    tone(wound, white[None, None] * ((.86 + .14 * round_) * (1 + rng.normal(0, .012, wraps)[idx]))[..., None])

    r = np.linspace(RC, RO - th - .1, 44)
    broad = np.convolve(np.pad(rng.normal(0, 1, 44), 3, 'wrap'), np.hanning(5) / 2, 'same')[3:-3] * .13
    for name, z, s in (('Wound face', H - .35, 1), ('Wound base', .35, -1)):
        o = lathe(name, [(q, z + s * b) for q, b in zip(r, broad if s > 0 else broad[::-1])], wound, 224, 80)
        polar_uvs(o, 10, RC, span)
    cylinder_uvs(lathe('Winding wall', [(RO - th - .1, .3), (RO - th - .02, .6), (RO - th - .02, H - .6), (RO - th - .1, H - .3)], strap, 224), 20, 0, tile)

    # last wrap, leaving the roll as the loose tail
    t0 = math.radians(-19)
    t = np.linspace(t0 - TAU, t0, 260)
    R = np.linspace(RO - th, RO, 260)
    P = np.column_stack([R * np.cos(t), R * np.sin(t)])
    s = np.linspace(0, 1, 60)[1:]
    L = 38
    head = t0 + math.pi / 2 - math.radians(4) * np.minimum(1, s * 5) - math.radians(48) * s ** 1.3
    step = L / 59
    P = np.vstack([P, P[-1] + np.cumsum(np.column_stack([np.cos(head), np.sin(head)]) * step, 0)])
    D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True)
    N = np.column_stack([D[:, 1], -D[:, 0]])
    lean = np.concatenate([np.zeros(260), 1.6 * s ** 2])
    c = .14
    sec = [(0, c), (c, 0), (H - c, 0), (H, c), (H, th - c), (H - c, th), (c, th), (0, th - c)]
    rings = [np.array([(*(p + m * (-q + l * (z / H - .5))), z) for z, q in sec]) for p, m, l in zip(P, N, lean)]
    o = loft('Outer wrap and tail', rings, strap, cap0=strap, cap1=strap, angle=50)
    arcs = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
    layer = o.data.uv_layers.new(name='UVMap')
    for loop in o.data.loops:
        i = loop.vertex_index // 8
        layer.data[loop.index].uv = (arcs[min(i, len(arcs) - 1)] / tile, o.data.vertices[loop.vertex_index].co.z / MM / tile)

    fib = tile_noise(n, 12, 120, 21, .22) * .6 + tile_noise(n, 12, 120, 22, 3) * .4
    speck = tile_noise(n, 3, 14, 23)
    kraft = surface(material('Kraft paper core', (203, 172, 128), .74), .74, tile=44, n=n, grain=.0015, wave=.006, vary=.03, height=.004 * fib)
    tone(kraft, (np.array([203, 172, 128]) / 255)[None, None] * (1 + .022 * fib + .014 * speck)[..., None])
    glue = material('Core glue lines', (150, 116, 78), .8)
    lathe('Core wall', [(RI + .25, .1), (RI, .4), (RI, H - .4), (RI + .25, H - .1)], kraft, 192)
    plies, w = 5, (RC - RI - .25) / 5
    for sgn in (0, 1):
        z = lambda q: q if not sgn else H - q
        for i in range(plies):
            a = RI + .25 + i * w
            lathe('Core ply', [(a, z(.1)), (a + .08, z(0)), (a + w - .2, z(0)), (a + w - .13, z(.1))], kraft, 192, 60)
            lathe('Core glue line', [(a + w - .13, z(.1)), (a + w, z(.12))], glue, 192)
    export('33-strip-tape.glb', .5, True)


def talpatri():
    reset()
    W, D, LAY = 364, 214, 8
    n, tile = 1024, 92
    v, u = np.mgrid[0:n, 0:n] / n
    cells = 56
    p, q = (u * cells) % 1, (v * cells) % 1
    over = (np.floor(u * cells) + np.floor(v * cells)) % 2
    weave = np.where(over > 0, np.sin(math.pi * p) ** .6, np.sin(math.pi * q) ** .6) * .012
    crinkle = -np.abs(tile_noise(n, 3, 12, 41)) ** .8 * .05 - np.abs(tile_noise(n, 6, 26, 42, .6)) ** .8 * .018
    mat = surface(material('Dark teal HDPE sheet', COLOUR, .25), .25, tile=tile, n=n, grain=.0002, wave=.01, vary=.03, height=weave + crinkle)

    nx = 230
    X = np.linspace(-1, 1, nx)
    f = [noise_field(60 + i, 1, 4, W + 60, W + 60) for i in range(LAY + 1)]
    fine = [noise_field(80 + i, 3, 11, W + 60, W + 60) for i in range(LAY + 1)]
    ridge = lambda d, w: np.exp(-np.sqrt((d / w) ** 2 + .12) + .35)

    def creases(x, y):
        """Fold memory of the earlier model: a band across, a band down to the front edge, puckers where they meet."""
        bx, wob = 22 + .02 * x, 1.4 * np.sin(x / 47)
        c = 1.9 * ridge(y - bx - 5 - wob, 3.4) + 1.5 * ridge(y - bx + 7 - wob, 3) - 1.2 * ridge(y - bx - 1 - wob, 4)
        down = np.clip((bx - 4 - y) / 14, 0, 1)
        c += down * (1.8 * ridge(x - 3 - .02 * y, 3.2) + 1.4 * ridge(x + 9 - .02 * y, 3) - 1 * ridge(x + 3, 4))
        for px, sg in ((-62, 1), (66, -1)):
            for a, m in ((38, 1), (-32, .8), (142, .7), (-150, .9)):
                ca, sa = math.cos(math.radians(a * sg)), math.sin(math.radians(a * sg))
                al, ac = (x - px) * ca + (y - bx) * sa, -(x - px) * sa + (y - bx) * ca
                c += 1.7 * m * ridge(ac, 2.6 + np.clip(al, 0, 60) * .1) * np.clip(al / 8, 0, 1) * np.clip(1 - al / 58, 0, 1) ** 1.4
        return c

    def heights(x, y):
        """Height of every layer at (x, y): positive gaps are stacked, so sheets never cross."""
        edge = np.clip(np.maximum(np.abs(x) / (W / 2) - .72, 0) / .28, 0, 1.2) ** 2
        rear = np.clip((y - 40) / 67, 0, 1.2) ** 2
        z = [.5 + .5 * np.abs(f[0](x, y)) * (.3 + edge)]
        for i in range(1, LAY):
            g = 1.25 + .28 * f[i](x, y) + .12 * fine[i](x, y) + edge * (.55 + .5 * f[i](y, x)) + rear * (.3 + .35 * f[i](x, y))
            if i == 4:
                g = g + 2.6 * flap_room(x) * np.clip((y - 60) / 34, 0, 1)
            if i >= 5:
                g = g + creases(x, y) * (0, 0, .16, .34)[i - 4]
                g = g + .3 * f[8](x, y) * (i == 7)
            z.append(z[-1] + np.logaddexp(0, (g - .85) * 5) / 5 + .85)
        return z

    flap_room = lambda x: 1 / (1 + np.exp(-(x - 8) / 5)) / (1 + np.exp((x - 142) / 5))

    front = lambda k, x: -D / 2 + 1.7 * min(k, LAY - 1 - k) + 1.2 * np.sin(x / 58 + .5) + .5 * f[1](x, x * 0)
    rears = {7: 0, 6: 0, 5: 1.6, 4: 1.6, 3: 4.4, 2: -1.8, 1: -1.8, 0: 2.6}
    rear = lambda k, x: D / 2 - rears[k] + 1.6 * np.sin(x / 66 + rears[k]) + .5 * fine[2](x, x * 0 + rears[k] * 9)
    side = [0, 2.8, 1.2, 4.0, 3.0, 5.4, .6, 2.0]
    # one continuous sheet: 0 >front> 7 >rear> 6 >front> 1 >rear> 2 >front> 5 >rear> 4 >front> 3
    order = [0, 7, 6, 1, 2, 5, 4, 3]
    rows = []

    def outline(k, t):
        """Layer k, t from 0 (front) to 1 (rear): x with ragged ends, y between its two folds."""
        yy = -D / 2 + D * t
        lo = -W / 2 + side[k] + 1.6 * np.sin(yy / 34 + k * .9) + .6 * f[3](np.full(1, yy), np.full(1, k * 20.))[0]
        hi = W / 2 - side[(k * 3 + 2) % 8] + 1.6 * np.sin(yy / 39 + 2 + k * .7) + .6 * f[4](np.full(1, yy), np.full(1, k * 20.))[0]
        x = lo + (hi - lo) * (X + 1) / 2
        a, b = front(k, x), rear(k, x)
        return x, a + (b - a) * t

    for j, k in enumerate(order):
        up = j % 2 == 1        # travels front to rear
        if k == 7:
            ts = np.linspace(0, 1, 150)
        else:
            ts = np.concatenate([[0, .012, .03, .06, .12], np.linspace(.2, .8, 5), [.88, .93, .96, .985, 1]])
        layer = [(*outline(k, t),) for t in ts]
        layer = [(x, y, heights(x, y)[k]) for x, y in layer]
        rows += layer if up else layer[::-1]
        if j < LAY - 1:
            kn = order[j + 1]
            x0, y0, z0 = rows[-1]
            t = 1. if up else 0.
            x1, y1 = outline(kn, t)
            z1 = heights(x1, y1)[kn]
            sg = 1 if up else -1
            m = 13 if abs(k - kn) > 3 else 9
            for a in np.linspace(0, math.pi, m)[1:-1]:
                w = (1 - math.cos(a)) / 2
                bulge = np.abs(z1 - z0) / 2 * math.sin(a) * (.95 if abs(k - kn) > 1 else 1.2)
                rows.append((x0 + (x1 - x0) * w, y0 + (y1 - y0) * w + sg * bulge, (z0 + z1) / 2 - (z1 - z0) / 2 * math.cos(a)))

    def cloth(name, rows, thick):
        m = len(rows[0][0])
        vs = [(float(a), float(b), float(c)) for r in rows for a, b, c in zip(*r)]
        fs = [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(len(rows) - 1) for i in range(m - 1)]
        o = mesh(name, vs, fs, mat, 60)
        md = o.modifiers.new('wall', 'SOLIDIFY')
        md.thickness, md.offset = thick * MM, 0
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='wall')
        return finish(o, mat, 60, False)
    cloth('Folded sheet', rows, .42)

    # folded edge showing behind the stack on the right, as on the earlier model
    fx = np.linspace(18, 132, 90)
    tongue = []
    reach = D / 2 + 13 + 1.1 * np.sin(fx / 17) - 5 * (np.clip(np.abs(fx - 75) - 49, 0, 8) / 8) ** 2
    for sg in (1, -1):
        ts = np.linspace(0, 1, 22)
        part = []
        for t in ts:
            y = 84 + (reach - 84) * t
            hs = heights(fx, np.minimum(y, D / 2 - 4))
            lo, hi = hs[3], hs[4]
            mid = (lo + hi) / 2 - np.clip(y - D / 2, 0, 30) * .14
            part.append((fx + 0 * y, y, mid + sg * np.clip((hi - lo) * .17, .3, .75)))
        tongue += part if sg > 0 else part[::-1]
        if sg > 0:
            x, y, z = part[-1]
            g = .7
            tongue += [(x, y + g * math.sin(a), z - g * (1 - math.cos(a))) for a in (.6, 1.2, 1.57, 2.0, 2.6)]
    cloth('Rear folded layer', tongue, .42)
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    low = min(v.co.z for o in objs for v in o.data.vertices) / MM
    place(objs, Matrix.Translation((0, 0, -low)))
    export('34-dark-talpatri.glb', .6, True)


COLOUR = (24, 74, 84)
BUILD = {'33': strip_tape, '34': talpatri}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
    print('ALL_DONE')
