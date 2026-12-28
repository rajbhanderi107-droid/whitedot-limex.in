"""4096 px print for the courier bag front: generic form layout in the real colours, no carrier name, addresses or numbers."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 4096, 2944
RED, BLUE = (196, 32, 44), (24, 44, 142)
im = Image.new('RGB', (W, H), (226, 227, 229))
d = ImageDraw.Draw(im)
F = lambda s, n='arial.ttf': ImageFont.truetype('C:/Windows/Fonts/' + n, s)
bold = 'arialbd.ttf'
rng = np.random.default_rng(6)


def tape(y, h):
    d.rectangle([0, y, W, y + h], fill=BLUE)
    t = 'DO NOT CUT HERE TO OPEN   1 2 3   '
    f = F(40, bold)
    x = -60
    while x < W:
        d.text((x, y + h / 2 - 24), t, (232, 234, 240), f)
        x += d.textlength(t, f)


tape(40, 74)
tape(H - 150, 74)
for i in range(0, W, 46):
    d.text((i, 4), '123'[i // 46 % 3], BLUE, F(34, bold))
    d.text((i, H - 58), '123'[i // 46 % 3], BLUE, F(34, bold))
d.rectangle([110, 200, W - 110, H - 240], outline=RED, width=20)
d.rectangle([146, 236, W - 146, H - 276], outline=BLUE, width=20)
label = lambda x, y, t, c=BLUE, s=74: d.text((x, y), t, c, F(s, bold))
box = lambda x, y, w, h: d.rectangle([x, y, x + w, y + h], outline=BLUE, width=8)
label(230, 320, 'C.N. No. :', RED)
box(620, 290, 900, 300)
d.rectangle([660, 325, 1480, 560], fill=(250, 250, 250))
x = 690
while x < 1450:
    w = int(rng.choice([5, 5, 9, 14]))
    d.rectangle([x, 345, x + w, 540], fill=(16, 16, 18))
    x += w + int(rng.choice([6, 6, 11, 16]))
label(1720, 320, 'To be Delivered on Date :')
label(1720, 480, 'Time :'); box(1990, 460, 620, 120); box(2720, 300, 560, 120)
label(2720, 480, 'Weight :', RED); box(3080, 460, 760, 120)
label(3400, 320, 'Value :', RED); box(3660, 300, 240, 120)
f = F(400, bold)
t = 'COURIER'
w = d.textlength(t + '  BAG', f)
d.text(((W - w) / 2, 800), t, BLUE, f)
d.text(((W - w) / 2 + d.textlength(t + '  ', f), 800), 'BAG', RED, f)
d.rectangle([190, 1330, W - 190, 1560], fill=BLUE)
f = F(170, 'arialbi.ttf')
t = 'HANDLE WITH CARE  \u2022  EXPRESS PARCEL'
d.text(((W - d.textlength(t, f)) / 2, 1345), t, (238, 240, 245), f)
for x, t in ((230, 'From :'), (2110, 'To :')):
    label(x, 1640, t, s=90)
    d.rectangle([x, 1770, x + 1750, 2440], outline=BLUE, width=8)
    for k in range(1, 6):
        d.line([x, 1770 + k * 112, x + 1750, 1770 + k * 112], fill=BLUE, width=6)
    label(x, 2490, 'Contact No. :', RED)
    d.line([x + 500, 2570, x + 1750, 2570], fill=RED, width=6)
im.save(sys.argv[1], quality=94)
