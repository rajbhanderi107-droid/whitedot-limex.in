"""47 IBM bottle: white injection blow moulded bottle with a fine-ribbed screw cap.
Proportions are read from photos; the overall size (47 mm body) is an estimate. The maker's letters on the base are left out.
"""
from pathlib import Path
import math
import sys
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
from casekit import *
from build_photo_match_2 import turn_over

RIBS = 104


def glossy(m):
    """Shiny moulded skin: double the usual reflection. A clear coat would do it too, but it draws dark specks along the rim."""
    m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 1
    return m


def bottle():
    reset()
    white = glossy(surface(material('White moulded bottle', (224, 225, 224), .06), .06, grain=.0002, wave=.0015, vary=.01))
    warm = surface(material('Off-white moulded cap', (226, 224, 214), .36), .36)
    lathe('Bottle', [(0, 1.9), (14.6, 1.9), (15.6, 1.75), (16.6, 1.3)] + [(19.6, .2), (20.6, 0), (21.2, 0)]
          + arc(20.3, 3.2, 3.2, -74, 0, 10)[1:] + [(23.5, 4.3), (23.55, 5), (23.5, 40), (23.5, 61.5)]
          + arc(14.9, 61.5, 8.6, 0, 76, 16)[1:] + [(17.15, 70.35), (16.8, 70.9), (16.7, 71.6), (16.7, 75.4), (16.9, 75.8), (18, 76), (18.35, 76.3), (18.4, 77.6), (18.1, 78), (16.6, 78.2), (16.4, 78.6), (16.4, 86), (16.2, 86.6), (14.6, 86.6), (14.2, 86), (14.2, 72)], white, 256)
    # Cap skirt: the ribs fade out into a plain band at the mouth and into the rounded shoulder at the top.
    def grip(base, depth):
        return lambda t: base + depth * (.5 + .5 * math.cos(RIBS * t)) ** .8
    skirt = [(17.2, 86), (17.2, 79.4), (17.5, 79), (18.7, 78.9), (19, 79.2), (19, 80.3), (18.8, 80.6), (grip(18.35, .02), 80.75)]
    skirt += [(grip(18.35, .45), 81), (grip(18.3, .46), 85), (grip(18.2, .46), 89), (grip(18, .4), 89.8), (grip(17.9, .2), 90.5), (grip(17.75, .02), 90.9)]
    lathe('Cap', skirt + [(17.4, 91.45), (16.9, 91.8), (16.3, 91.9), (15.6, 91.75), (12, 91.5), (2.2, 91.3), (1.5, 91.2), (1.2, 90.8), (.6, 90.5), (0, 90.5)], warm, RIBS * 10, 40)
    # Base: moulded capacity mark and the parting line across the push-up.
    k = Marks(turn_over(1.9), white, .32)
    k.stroke([(0, -14.8), (0, 14.8)], .6)
    k.text('100', 7.6, 0, 5, 'arial.ttf', rot=90)
    export('47-ibm-bottle.glb', .6)


if __name__ == '__main__':
    bottle()
    print('ALL_DONE')
