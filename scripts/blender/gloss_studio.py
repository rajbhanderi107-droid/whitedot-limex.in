"""Write public/case-study/env/gloss-studio.hdr: a soft white studio with tall light panels all round, for shiny products."""
from pathlib import Path
import numpy as np

W, H = 512, 256
OUT = Path(__file__).resolve().parents[2] / 'public/case-study/env/gloss-studio.hdr'


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


el = (90 - (np.arange(H) + .5) / H * 180)[:, None]
az = ((np.arange(W) + .5) / W * 360)[None]
light = .16 + .3 * smooth(el, -50, 80) * np.ones_like(az)
light += .8 * smooth(el, 62, 78)
for centre, width, power in ((20, 12, 9), (92, 7, 7), (164, 12, 9), (236, 7, 7), (308, 12, 9)):
    d = np.abs((az - centre + 180) % 360 - 180)
    light += power * (1 - smooth(d, width * .6, width)) * smooth(el, -42, -30) * (1 - smooth(el, 48, 56))


def packed(row):
    """Radiance run-length coding of one channel of one line."""
    out, i = bytearray(), 0
    while i < len(row):
        j = i
        while j < len(row) and j - i < 127 and row[j] == row[i]:
            j += 1
        if j - i > 2:
            out += bytes((128 + j - i, row[i]))
        else:
            j = i
            while j < len(row) and j - i < 128 and not (j + 2 < len(row) and row[j] == row[j + 1] == row[j + 2]):
                j += 1
            out += bytes((j - i,)) + bytes(row[i:j])
        i = j
    return out


m, e = np.frexp(light)
mant, exp = (m * 256).astype(np.uint8), (e + 128).astype(np.uint8)
data = bytearray(f'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {H} +X {W}\n'.encode())
for y in range(H):
    line = packed(mant[y].tolist())
    data += bytes((2, 2, W >> 8, W & 255)) + line * 3 + packed(exp[y].tolist())
OUT.parent.mkdir(exist_ok=True)
OUT.write_bytes(data)
print(OUT.name, len(data))
