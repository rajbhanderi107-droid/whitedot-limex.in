"""Owner-photo rebuilds for the lunch box and dairy sweet tub."""
import sys
from pathlib import Path
import math
import bpy
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from casekit import reset, material, surface, rrect, level, loft, arc, sheet, lathe, place, export, Marks
from build_reference_4 import food_safe


def vessel(name, mat, rows):
    rings = [level(rrect(w, d, r, 320), h) for w, d, r, h in rows]
    return loft(name, rings, mat, mat, mat, angle=37)


def buckle(angle, dist, w, white):
    frame = (Matrix.Rotation(math.radians(angle), 4, 'Z')
             @ Matrix.Translation((0, -dist, 0))
             @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    a = w / 2
    edge = (arc(a - 4, 84, 4, 0, 90) + arc(4 - a, 84, 4, 90, 180)
            + arc(25 - a, 57, 25, 180, 270, 30) + arc(a - 25, 57, 25, 270, 360, 30))
    socket = rrect(.55 * w, 12, 1.75, 128) + (0, 49)
    sheet('Buckle face', [edge, socket[::-1]], 0, 3.6, white, .85, frame)
    sheet('Buckle recess', [rrect(.55 * w + 5, 17, 2, 100) + (0, 49)], -2.2, .15, white, .55, frame)
    sheet('Hinge', [rrect(w - 5, 6, 2, 164) + (0, 84)], -7, 1, white, 1, frame)
    sheet('Catch', [rrect(.55 * w, 4.5, 1, 120) + (0, 58.5)], -6, .2, white, .6, frame)


def lunch():
    reset()
    red = surface(material('Deep cherry', (181, 31, 34), .19), .19)
    white = surface(material('Porcelain white', (237, 234, 231), .18), .18)
    vessel('Stepped foot and red body', red, [
        (161, 107, 10, 4), (163, 109, 11, 3.5), (165, 111, 12, .5),
        (166, 112, 12.5, 0), (169, 115, 14, 0), (170, 116, 14.5, .5),
        (171, 117, 15, 1.5), (177, 123, 18, 1.5), (181, 127, 20, 2),
        (184, 130, 21.5, 3.4), (186, 132, 22.5, 5.5), (187, 133, 23, 8),
        (191, 137, 25, 61), (192, 138, 25.5, 61.8), (201, 147, 30, 62),
        (203, 149, 31, 62.6), (204, 150, 31.5, 64), (204, 150, 31.5, 67),
        (203, 149, 31, 68.5), (200, 146, 29.5, 69), (196, 142, 27.5, 69),
        (195, 141, 27, 70), (195, 141, 27, 79), (189, 135, 24, 79),
        (182, 128, 21, 11), (180, 126, 20, 8), (175, 121, 18, 7)])
    vessel('Twin recessed lid panels', white, [
        (180, 126, 22, 79), (196, 142, 29, 79), (197, 143, 29, 75),
        (198, 144, 30, 74), (201, 147, 31, 74), (202, 148, 32, 75),
        (202, 148, 32, 86), (201, 147, 32, 88), (199, 145, 31, 89),
        (196, 142, 30, 89.5), (179, 125, 22, 89.5), (176, 122, 21, 89),
        (174, 120, 20, 87.5), (172, 118, 19, 87), (149, 95, 8, 87),
        (147, 93, 7, 86.5), (145, 91, 6, 85), (143, 89, 5, 84.8)])
    for angle in (0, 180):
        buckle(angle, 76, 134, white)
        buckle(angle + 90, 103, 85, white)
    export('10-lunch-box.glb', .52, True)


def dairy():
    reset()
    white = surface(material('White food tub', (228, 227, 225), .17), .17)
    lid = surface(material('White snap lid', (233, 232, 229), .27), .27)
    vessel('Thin wall tub', white, [
        (176, 120, 6, 0), (179, 123, 7, .35), (181, 125, 8, 1.5),
        (193, 137, 9, 43), (194, 138, 9.5, 43.6), (197, 141, 11, 44),
        (198, 142, 11.5, 44.6), (199, 143, 12, 51), (200, 144, 12.5, 51.5),
        (208, 152, 13, 51.5), (209, 153, 13, 52), (209, 153, 13, 53),
        (208, 152, 13, 53.5), (198, 142, 11.5, 53.5), (197, 141, 11, 53),
        (195, 139, 10, 46), (194, 138, 9.5, 45.5), (191, 135, 8, 45),
        (179, 123, 7, 3.8), (177, 121, 6, 2.2), (174, 118, 5, 1.6)])
    cover = vessel('Recessed lid', lid, [
        (173, 117, 3, 0), (176, 120, 4, .2), (186, 130, 6, 3),
        (206, 150, 9, 3), (208, 152, 10, 3.4), (209, 153, 10, 4),
        (208, 152, 10, 4.8), (186, 130, 6, 4.8), (185, 129, 5, 4.6),
        (175, 119, 3, 1.8), (173, 117, 2, 1.6)])
    gate = lathe('Round injection gate', [(0, 1.45), (6, 1.45), (6, 1.6),
                 (5.75, 1.9), (5.25, 2), (4.9, 1.74), (0, 1.74)], lid, 96)
    gate['relief'] = True
    place([gate], Matrix.Translation((-67, 0, 0)))
    place([cover, gate], Matrix.Translation((0, -169, 0)))
    k = Marks(Matrix.Translation((0, 0, 1.62)), white, .3)
    k.text('D-500', 0, 19, 5, 'arial.ttf')
    k.text('REUSABLE', 0, -19, 4.6, 'arial.ttf')
    food_safe(k, -16, -30, 7.5, 0, .45)
    k.text('\u2672', 0, -30, 9.5, 'seguisym.ttf')
    k.text('5', 0, -30.6, 3, 'arial.ttf')
    k.text('\u2744', 16, -30, 9, 'seguisym.ttf')
    for o in list(bpy.data.objects):
        place([o], Matrix.Translation((0, 84.5, 0)))
    export('11-dairy-sweet-container.glb', .4, True)


BUILD = {'10': lunch, '11': dairy}
if __name__ == '__main__':
    for key in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else BUILD):
        BUILD[key]()
