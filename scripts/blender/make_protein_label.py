"""4096 px wrap label for the protein container: same colours and layout as the real tub, no brand, person or claims."""
import math
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 4096, 1920
rng = np.random.default_rng(4)
y, x = np.mgrid[0:H, 0:W]
ang = np.arctan2(y - H * .42, ((x + W / 4) % (W / 2)) - W / 4)
rays = (np.sin(ang * 46) > .86) * (.5 + .5 * np.sin(np.hypot(y - H * .42, ((x + W / 4) % (W / 2)) - W / 4) / 34))
base = np.array([238, 190, 36], float) + np.stack([rays * 12, rays * 30, rays * 40], -1)
base *= (1 - .1 * np.abs(y / H - .45))[..., None]
im = Image.fromarray(base.clip(0, 255).astype('uint8'))


def blob(cx, cy, rx, ry, rough, seed):
    r = np.random.default_rng(seed)
    ph = r.uniform(0, 6.28, 14)
    return [(cx + rx * (k := 1 + rough * sum(math.sin(m * a + ph[m]) / (m + 1) for m in range(2, 14))) * math.cos(a), cy + ry * k * math.sin(a))
            for a in np.linspace(0, math.tau, 700)]


font = lambda n, s: ImageFont.truetype('C:/Windows/Fonts/' + n, s)
for side in (0, 1):
    cx = W * (.25 + .5 * side)
    d = ImageDraw.Draw(im)
    for k in range(26):
        a = rng.uniform(0, math.tau)
        d.arc([cx - 640 - k * 1.6, 90 - k, cx + 640 + k * 1.6, 1250 + k], math.degrees(a), math.degrees(a) + rng.uniform(15, 70), fill=(86, 44, 20), width=int(rng.uniform(3, 13)))
    d.polygon(blob(cx, 670, 610, 560, .035, 3 + side), fill=(80, 38, 17))
    t = 'PROTEIN'
    f = font('georgiab.ttf', 214)
    w = d.textlength(t, f)
    mask = Image.new('L', im.size)
    ImageDraw.Draw(mask).text((cx - w / 2, 540), t, 255, f)
    im.paste((38, 17, 7), (10, 14), mask)
    g = np.interp(np.arange(H), [540, 620, 690, 720, 800], [255, 232, 176, 236, 158])
    gold = np.stack([np.broadcast_to(np.clip(g, 0, 255)[:, None] * c, (H, W)) for c in (1, .77, .32)], -1).astype('uint8')
    im.paste(Image.fromarray(gold), (0, 0), mask)
    d = ImageDraw.Draw(im)
    for t, yy, n, s, c in (('Supplement', 806, 'georgia.ttf', 128, (255, 246, 226)), ('COOKIES & CREAM', 350, 'arialbd.ttf', 66, (238, 196, 92))):
        f = font(n, s)
        d.text((cx - d.textlength(t, f) / 2, yy), t, c, f)
    d.line([(cx - 250, 975), (cx + 250, 975)], fill=(238, 196, 92), width=5)
wave = lambda q, p, h: H - h - 150 * np.sin(q / W * math.tau * 2 + p) - 34 * np.sin(q / W * math.tau * 7 + p * 2)
q = np.arange(W)
for p, h, c in ((.2, 330, (104, 54, 27)), (.9, 250, (70, 33, 15)), (1.5, 160, (44, 20, 9))):
    top = wave(q, p, h)
    a = np.asarray(im).copy()
    m = y > top[None, :]
    lift = np.clip(1.55 - (y - top[None, :]) / 90, .92, 1.55)
    a[m] = np.clip(np.array(c) * lift[..., None], 0, 255)[m]
    im = Image.fromarray(a)
d = ImageDraw.Draw(im)
for _ in range(90):
    X = rng.uniform(0, W); r = rng.uniform(4, 21); Y = wave(np.array(X), .2, 330) - rng.uniform(10, 130)
    d.ellipse([X - r, Y - r, X + r, Y + r], fill=(84, 41, 19))
im.filter(ImageFilter.UnsharpMask(2, 60)).save(sys.argv[1], quality=93)
