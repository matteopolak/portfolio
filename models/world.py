"""Everything in the game that is not a project: aircraft, balloons, scenery.

These are authored at game scale (1 unit is about a metre) and not normalized.
Each function returns the objects to export; their names are looked up by the
game, and materials named by `slot` are recoloured there.
"""

import json
import math
import random
from pathlib import Path

import bmesh
from lib import (
    M, TAU, Vector, _finish, ball, blend, box, cyl, ellipse, group, lathe, loft,
    keep_largest, merge, move, noise, refine, roughen, round_rect, slab, srgb, text, torus, tube,
)

YELLOW = M("#f7b718", 0.35)
BLACK = M("#1b1c1f", 0.4)
STEEL = M("#c4cad0", 0.3, 1)
RUBBER = M("#222427", 0.85)
WICKER = M("#a9743c", 0.8)
WHITE = M("#f3f1ea", 0.5)


# --- aircraft ----------------------------------------------------------------


def plane():
    """A yellow high-wing bush plane, nose towards -Y. Wingspan about 5."""
    sections = [  # y, half width, half height, centre z, boxiness
        (-1.62, 0.2, 0.2, -0.04, 2.2), (-1.52, 0.31, 0.3, -0.04, 2.4), (-1.2, 0.36, 0.35, -0.03, 2.6),
        (-0.85, 0.38, 0.38, 0.0, 3.2), (-0.72, 0.39, 0.44, 0.06, 3.6), (-0.4, 0.4, 0.55, 0.16, 4.2),
        (0.2, 0.39, 0.55, 0.16, 4.2), (0.55, 0.36, 0.48, 0.12, 3.8), (1.1, 0.28, 0.34, 0.08, 3.0),
        (1.8, 0.17, 0.22, 0.08, 2.6), (2.35, 0.06, 0.13, 0.1, 2.2),
    ]
    loft([[(x, y, z + cz) for x, z, _ in ellipse(w, h, 0, 28, p)] for y, w, h, cz, p in sections], YELLOW, smooth=60)
    cyl(0.17, 0.1, BLACK, at=(0, -1.63, -0.04), rot=(90, 0, 0), bev=0.03)
    for s in (-1, 1):
        for k in range(2):  # exposed cylinders
            cyl(0.1, 0.24, STEEL, at=(s * 0.4, -1.32 + k * 0.24, 0.02), rot=(0, 90, 0), bev=0.02, seg=14)
            for j in range(3):
                cyl(0.115, 0.018, M("#6c737a", 0.4, 1), at=(s * (0.36 + j * 0.05), -1.32 + k * 0.24, 0.02), rot=(0, 90, 0), seg=14)
        # Cheat line down the side
        stripe = [(-1.45, 0.325, 0.02), (-1.15, 0.366, 0.02), (-0.8, 0.392, 0.02), (-0.3, 0.408, 0.0), (0.3, 0.396, 0.0), (0.7, 0.35, 0.02), (1.15, 0.276, 0.05), (1.8, 0.172, 0.08), (2.25, 0.085, 0.1)]
        tube([(s * w, y, z) for y, w, z in stripe], lambda t: 0.055 * (1 - 0.6 * t), BLACK, seg=6, flat=1.0, res=3)
        text("C-MPOL", 0.27, 0.02, BLACK, at=(s * 0.325, 0.98, 0.22), rot=(90, 0, 90 * s + (8 * s)), bev=0)
    glass = M("#20303c", 0.08)
    for s in (-1, 1):  # cabin windows, proud of the skin
        box((0.02, 0.4, 0.3), glass, at=(s * 0.4, -0.32, 0.42), r=0.009)
        box((0.02, 0.4, 0.3), glass, at=(s * 0.395, 0.14, 0.42), r=0.009)
        box((0.02, 0.22, 0.24), glass, at=(s * 0.37, 0.5, 0.39), rot=(0, 0, s * 8), r=0.009)
    box((0.68, 0.02, 0.36), glass, at=(0, -0.69, 0.48), rot=(-34, 0, 0), r=0.009)

    def foil(chord, thick, x, y, z, twist=0.0):
        shape = [(0.5, 0.0), (0.3, 0.055), (0.05, 0.09), (-0.2, 0.1), (-0.4, 0.07), (-0.49, 0.02), (-0.5, -0.01), (-0.4, -0.035), (-0.1, -0.035), (0.25, -0.02)]
        return [(x, y + cy * chord, z + cz * thick) for cy, cz in shape]

    wing = []
    for i in range(17):
        t = i / 16 * 2 - 1
        round_tip = math.sqrt(max(1 - max(abs(t) - 0.86, 0) ** 2 / 0.0196, 0.04))
        wing.append(foil(0.92 * round_tip, 1.25 * round_tip, t * 2.6, -0.22, 0.74 + abs(t) * 0.09))
    loft(wing, YELLOW, smooth=60)
    for s in (-1, 1):
        for x in (0.7, 1.15, 1.6, 2.05):
            box((0.012, 0.6, 0.012), M("#d99c0a", 0.5), at=(s * x, -0.2, 0.862 + x * 0.034), rot=(-3, 0, 0))
        box((0.95, 0.012, 0.03), BLACK, at=(s * 1.75, 0.07, 0.835), rot=(0, s * -2, 0))
        tube([(s * 0.38, -0.5, -0.22), (s * 1.55, -0.42, 0.75)], 0.032, YELLOW, seg=8, res=0, flat=1.8)
        tube([(s * 0.38, -0.05, -0.22), (s * 1.55, 0.02, 0.77)], 0.026, YELLOW, seg=8, res=0, flat=1.8)
        # Landing gear
        tube([(s * 0.3, -0.8, -0.3), (s * 0.72, -0.86, -0.78)], 0.035, BLACK, seg=8, res=0)
        tube([(s * 0.3, -0.35, -0.34), (s * 0.7, -0.84, -0.78)], 0.028, BLACK, seg=8, res=0)
        with group() as wheel:
            torus(0.17, 0.095, RUBBER, seg=24, rseg=10)
            cyl(0.13, 0.12, YELLOW, bev=0.03, seg=20)
            cyl(0.04, 0.16, STEEL, seg=10)
        move(wheel.parts, rot=(0, 90, 0))
        move(wheel.parts, at=(s * 0.8, -0.86, -0.82))
        # Tailplane
        loft([foil(0.62 - 0.26 * t * t, 0.5, s * (0.04 + 0.92 * t), 2.05 + 0.1 * t, 0.14) for t in (0, 0.35, 0.7, 0.92, 1.0)], YELLOW, smooth=60)
    tail = [(1.75, 0.18), (2.0, 0.55), (2.2, 0.82), (2.4, 0.9), (2.58, 0.78), (2.66, 0.45), (2.6, 0.12), (2.38, 0.0)]
    slab(tail, 0.06, YELLOW, bev=0.022, rot=(90, 0, 90), smooth=60)
    box((0.066, 0.014, 0.72), BLACK, at=(0, 2.3, 0.44))
    torus(0.055, 0.03, RUBBER, at=(0, 2.42, -0.2), rot=(0, 90, 0), seg=14, rseg=6)
    tube([(0, 2.2, 0.0), (0, 2.42, -0.16)], 0.02, STEEL, seg=6, res=0)
    # Pilot
    ball(0.13, M("#c98d63", 0.6), (0, -0.16, 0.42), seg=12)
    ball(0.142, M("#6b3f22", 0.6), (0, -0.14, 0.45), (1, 1, 0.9), seg=12)
    body = merge("plane", fit=None, distance=1.2)

    lathe([(0, 0.2), (0.07, 0.17), (0.13, 0.05), (0.14, -0.04), (0, -0.04)], YELLOW, 20, rot=(90, 0, 0))
    for k in range(2):
        with group() as blade:
            loft([
                [(x * 0.0 + (a * math.cos(w)), b * 0.35 + a * math.sin(w), z) for a, b in ((0.07 * c, 0), (0, 0.05 * c), (-0.07 * c, 0), (0, -0.05 * c))]
                for x, z, c, w in ((0, 0.08, 0.7, 0.9), (0, 0.3, 1.25, 0.6), (0, 0.55, 1.2, 0.4), (0, 0.74, 0.8, 0.3))
            ], M("#5a3a22", 0.35), smooth=60)
            box((0.1, 0.035, 0.08), M("#e9e4d6", 0.5), at=(0, 0, 0.75), rot=(0, 0, 17), r=0.012)
        move(blade.parts, rot=(0, 180 * k, 0))
    return [body, merge("prop", fit=None, distance=0.4)]


def dart():
    cyl(0.05, 0.5, M("#c9ced4", 0.25, 1), rot=(90, 0, 0), bev=0.02, seg=10)
    cyl(0.0, 0.32, M("#c9ced4", 0.25, 1), at=(0, -0.4, 0), rot=(90, 0, 0), r2=0.022, seg=8)
    cyl(0.03, 0.4, BLACK, at=(0, 0.4, 0), rot=(90, 0, 0), seg=8)
    for k in range(3):
        slab([(0, 0), (0.22, 0.1), (0.22, 0.34), (0, 0.24)], 0.012, YELLOW if k else M("#e2452f", 0.4), at=(0, 0.36, 0), rot=(0, 120 * k, 0), smooth=0)
    return [merge("dart", fit=None, distance=0.3)]


# --- balloons ----------------------------------------------------------------

# Envelope profile (radius, height). src/game/logos.ts wraps logos on the same
# curve, so keep the two in step.
ENVELOPE = [(0.85, 0), (1.15, 0.7), (1.75, 1.8), (2.55, 3.1), (3.3, 4.5), (3.72, 5.9), (3.7, 7.1), (3.2, 8.2), (2.25, 9.0), (1.1, 9.4), (0.0, 9.5)]


def _smooth_profile(steps):
    from lib import catmull

    return [(max(p.x, 0), p.y) for p in catmull([(r, z, 0) for r, z in ENVELOPE], steps)]


def _gores(count, profile, slots, bulge=0.05, across=5):
    """Fabric panels between vertical seams, alternating material slots."""
    for g in range(count):
        bm = bmesh.new()
        grid = []
        for r, z in profile:
            row = []
            for i in range(across + 1):
                t = i / across
                a = TAU * (g + t) / count
                rr = r * (1 + bulge * math.sin(math.pi * t))
                row.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
            grid.append(row)
        for a, b in zip(grid, grid[1:]):
            for i in range(across):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        _finish(bm, slots[g % len(slots)], smooth=180)


def hot_air_balloon():
    a, b = M("#ffffff", 0.6, slot="envA"), M("#ffffff", 0.6, slot="envB")
    _gores(20, _smooth_profile(2), (a, b))
    torus(0.86, 0.05, M("#2a2c30", 0.6), seg=40, rseg=6)
    envelope = merge("envelope", fit=None, ao=0.5, distance=3)

    for k in range(12):
        ang = TAU * k / 12
        tube([(0.84 * math.cos(ang), 0.84 * math.sin(ang), 2.3), (0.45 * math.copysign(1, math.cos(ang)), 0.45 * math.copysign(1, math.sin(ang)), 0.75)], 0.012, M("#3b332b", 0.8), seg=4, res=0)
    # Burner
    box((0.9, 0.9, 0.05), STEEL, at=(0, 0, 0.75), r=0.02)
    for s in (-1, 1):
        cyl(0.11, 0.3, STEEL, at=(s * 0.16, 0, 0.95), bev=0.02, seg=16)
        lathe([(0, 0.55), (0.05, 0.4), (0.075, 0.15), (0.05, 0.02), (0, 0)], M("#ffb347", emit=3.0), 12, at=(s * 0.16, 0, 1.12), smooth=180)
        for y in (-1, 1):
            cyl(0.03, 1.0, STEEL, at=(s * 0.42, y * 0.42, 0.25), seg=8)
    # Wicker basket: woven courses around rounded walls
    rect = round_rect(1.05, 1.05, 0.2, 3)
    n = len(rect)
    lathe([(0, -0.98), (0.6, -0.98), (0.6, -0.92), (0, -0.92)], M("#6e4a26", 0.8), 4, rot=(0, 0, 45), at=(0, 0, 0))
    for row in range(9):
        z = -0.92 + row * 0.1
        points = []
        for i, (x, y) in enumerate(rect):
            k = 1 + 0.035 * (1 if (i + row) % 2 else -1)
            points.append((x * k, y * k, z))
        tube(points, 0.058, WICKER, seg=5, cyclic=True, res=2, jitter=0.3)
    tube([(x * 1.02, y * 1.02, 0.02) for x, y in rect], 0.075, M("#5b2f1a", 0.45), seg=8, cyclic=True, res=1)
    for s in (-1, 1):
        for y in (-0.25, 0.25):
            roughen(ball(0.12, M("#8c7448", 0.95), (s * 0.62, y, -0.4), (0.8, 0.8, 1.3), seg=10), 0.03, 8)
            tube([(s * 0.55, y, 0.02), (s * 0.62, y, -0.26)], 0.01, M("#3b332b", 0.8), seg=4, res=0)
    return [envelope, merge("basket", fit=None, distance=1)]


def parachute():
    a, b = M("#ffffff", 0.6, slot="envA"), M("#ffffff", 0.6, slot="envB")
    profile = [(3.1 * math.sin(math.radians(d)), 2.0 * math.cos(math.radians(d)) + 3.4) for d in (86, 78, 68, 56, 43, 30, 17, 5, 0)]
    _gores(16, profile, (a, b), bulge=0.07)
    for k in range(16):
        ang = TAU * k / 16
        tube([(3.08 * math.cos(ang), 3.08 * math.sin(ang), 3.55), (0.1 * math.cos(ang), 0.1 * math.sin(ang), 0.75)], 0.012, M("#e8e4d8", 0.8), seg=3, res=0)
    return [merge("parachute", fit=None, ao=0.5, distance=3)]


def _foil(name, radius, thickness, mat, seam, crumple=0.03, seg=96, rings=16):
    """An inflated foil balloon from a polar outline: puffy, pinched at the seam."""
    bm = bmesh.new()
    rows = []
    for j in range(rings + 1):
        v = j / rings * 2 - 1  # -1 back, 0 seam, 1 front
        inner = (1 - abs(v)) ** 0.62
        row = []
        for i in range(seg):
            a = TAU * i / seg
            r = radius(a) * inner
            puff = thickness * abs(v) ** 0.55 * math.copysign(1, v)
            # Creases radiate from the seam, strongest near it.
            crease = crumple * math.sin(a * 23 + 3 * math.sin(a * 5)) * (1 - abs(v)) * abs(v) * 4
            row.append((r * math.cos(a), -(puff + crease * math.copysign(1, v)) if v else 0, r * math.sin(a)))
        rows.append(row)
    loops = [[bm.verts.new(p) for p in row] for row in rows[1:-1]]
    front, back = bm.verts.new(rows[-1][0]), bm.verts.new(rows[0][0])
    for p, q in zip(loops, loops[1:]):
        for i in range(seg):
            bm.faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    for i in range(seg):
        bm.faces.new((back, loops[0][(i + 1) % seg], loops[0][i]))
        bm.faces.new((front, loops[-1][i], loops[-1][(i + 1) % seg]))
    _finish(bm, mat, smooth=180)
    tube([(radius(TAU * i / seg) * 1.015 * math.cos(TAU * i / seg), 0, radius(TAU * i / seg) * 1.015 * math.sin(TAU * i / seg)) for i in range(seg)], 0.035, seam, seg=4, cyclic=True, res=0, flat=0.4)


def star_balloon():
    def radius(a):
        # A straight-edged five-point star with softened tips and notches.
        fold = math.radians(36)
        t = abs((a - math.pi / 2 + fold) % (2 * fold) - fold)
        outer, inner = 1.9, 0.98
        ex, ey = inner * math.cos(fold) - outer, inner * math.sin(fold)
        r = outer * ey / (math.cos(t) * ey - math.sin(t) * ex)
        return -math.log(math.exp(-9 * r) + math.exp(-9 * 1.78)) / 9

    _foil("star", radius, 0.55, M("#f2b52b", 0.2, 1), M("#d99b1a", 0.35, 1), seg=100)
    cyl(0.05, 0.16, M("#d99b1a", 0.35, 1), at=(0, 0, -1.0), r2=0.09, seg=10)
    return [merge("star", fit=None, ao=0.6, distance=1)]


def heart_balloon():
    # The classic parametric heart, resampled by angle around a point inside it.
    curve = []
    for i in range(721):
        t = TAU * i / 720
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 1.5
        curve.append((math.atan2(y, x) % TAU, math.hypot(x, y) * 0.1))
    curve.sort()

    def radius(a):
        a %= TAU
        near = min(curve, key=lambda p: min(abs(p[0] - a), TAU - abs(p[0] - a)))
        return near[1]

    _foil("heart", radius, 0.62, M("#e23d5a", 0.25, 1), M("#b92743", 0.35, 1))
    obj = merge("heart", fit=None, ao=0.6, distance=1)
    zs = [v.co.z for v in obj.data.vertices]
    for v in obj.data.vertices:
        v.co.z -= (max(zs) + min(zs)) / 2
    return [obj]


def mail_balloon():
    def radius(a):
        c, s = abs(math.cos(a)) / 1.75, abs(math.sin(a)) / 1.15
        return (c ** 7 + s ** 7) ** (-1 / 7)

    _foil("mail", radius, 0.5, M("#eef2f6", 0.3), M("#c9d2dc", 0.4), crumple=0.02)
    # Airmail edging and the flap
    colors = (M("#d8372c", 0.4), M("#f6f7f9", 0.4), M("#2458b3", 0.4), M("#f6f7f9", 0.4))
    n = 52
    for i in range(n):
        a0, a1 = TAU * i / n, TAU * (i + 1) / n
        pts = [(radius(a) * k * math.cos(a), 0, radius(a) * k * math.sin(a)) for a, k in ((a0, 1.0), (a0 + 0.03, 1.0), (a1, 1.0))]
        tube(pts, 0.075, colors[i % 4], seg=6, res=0)
    for s in (-1, 1):
        for f in (-1, 1):
            tube([(s * 1.55, f * 0.2, 0.95), (s * 0.8, f * 0.5, 0.38), (0, f * 0.56, -0.1)], 0.03, M("#8d9bab", 0.5), seg=6, res=4)
    for f in (-1, 1):
        cyl(0.2, 0.08, M("#c8322a", 0.35), at=(0, f * 0.56, -0.1), rot=(90, 0, 0), bev=0.03, seg=20)
    return [merge("mail", fit=None, ao=0.6, distance=1)]


def cap_balloon():
    """A graduation cap, inflated."""
    cloth, gold = M("#25262e", 0.4), M("#efb52e", 0.3, 1)
    loft([ellipse(0.8 * k, 0.8 * k, z, 32, 2) for z, k in ((-0.75, 0.82), (-0.72, 0.95), (-0.4, 1.0), (0.0, 0.98), (0.15, 0.9))], cloth, smooth=70)
    with group() as board:
        rows = []
        square = round_rect(2.5, 2.5, 0.2, 5)
        for z, k in ((0.02, 0.2), (0.0, 0.7), (0.07, 0.96), (0.14, 1.0), (0.21, 0.96), (0.32, 0.7), (0.36, 0.2)):
            rows.append([(x * k, y * k, z) for x, y in square])
        loft(rows, cloth, smooth=70)
        tube([(x * 1.005, y * 1.005, 0.14) for x, y in square], 0.03, gold, seg=6, cyclic=True, res=0)
    move(board.parts, rot=(0, 0, 45), at=(0, 0, 0.1))
    ball(0.14, gold, (0, 0, 0.5), (1, 1, 0.6), seg=14)
    tube([(0, 0, 0.5), (0.6, -0.6, 0.45), (1.05, -1.05, 0.32), (1.12, -1.12, -0.35)], 0.04, gold, seg=8)
    cyl(0.09, 0.5, gold, at=(1.12, -1.12, -0.58), r2=0.05, seg=12)
    return [merge("cap", fit=None, distance=1)]


def party_balloon():
    skin = M("#ffffff", 0.3, slot="skin")
    dome = [(0.8 * math.cos(math.radians(d)), 0.2 + 0.8 * math.sin(math.radians(d))) for d in (90, 72, 54, 36, 18, 0)]
    lathe([(max(r, 0), z) for r, z in dome] + [(0.77, -0.05), (0.66, -0.32), (0.48, -0.6), (0.26, -0.86), (0.07, -1.0), (0.05, -1.04), (0.11, -1.13), (0, -1.1)], skin, 22, smooth=180)
    return [merge("party", fit=None, ao=0.35, distance=1)]


def blimp():
    hull, fin = M("#eef0f1", 0.35), M("#f7b718", 0.4)
    length, girth = 9.0, 2.35

    def r_at(x):
        t = min(max((x + length) / (2 * length), 0), 1)
        return girth * (math.sin(math.pi * t ** 0.82)) ** 0.62

    loft([[(x, y, z) for y, z, _ in ellipse(max(r_at(x), 0.02), max(r_at(x), 0.02), 0, 28)] for x in [-length + 2 * length * (0.5 - 0.5 * math.cos(math.pi * i / 26)) for i in range(27)]], hull, smooth=180)
    for k in range(12):
        a = TAU * k / 12
        tube([(x, r_at(x) * math.cos(a), r_at(x) * math.sin(a)) for x in [-8.6 + i * 17.2 / 24 for i in range(25)]], 0.022, M("#c8ccd0", 0.5), seg=4, res=0)
    for f in (-1, 1):
        with group() as sign:
            text("BLOG", 2.7, 0.05, BLACK, at=(0, 0, 0), rot=(90, 0, 0 if f < 0 else 180), res=5)
        obj = sign.parts[0]
        refine(obj, 0.45)  # enough vertices for the letters to follow the hull
        for v in obj.data.vertices:
            depth = 0.05 if v.co.y * f > 0 else -0.05
            v.co.y = f * (math.sqrt(max(r_at(v.co.x) ** 2 - v.co.z ** 2, 0.01)) + depth)
    for k in range(4):
        with group() as g:
            slab([(5.6, 1.35), (8.1, 0.7), (8.9, 1.5), (8.9, 2.8), (7.9, 2.95)], 0.16, fin, bev=0.05, rot=(90, 0, 0), smooth=50)
        move(g.parts, rot=(45 + 90 * k, 0, 0))
    loft([ellipse(1.5 * k, 0.55 * k2, z, 24, 3) for z, k, k2 in ((-3.35, 0.7, 0.7), (-3.25, 0.92, 0.95), (-2.8, 1, 1), (-2.2, 1.05, 1.05))], fin, at=(-0.8, 0, 0), smooth=50)
    for s in (-1, 1):
        for i in range(5):
            box((0.4, 0.04, 0.32), M("#20303c", 0.1), at=(-1.8 + i * 0.5, s * 0.56, -2.72), r=0.015)
        cyl(0.22, 0.7, STEEL, at=(-0.4, s * 1.05, -2.75), rot=(0, 90, 0), bev=0.08, seg=16)
        tube([(-0.4, s * 0.5, -2.7), (-0.4, s * 0.9, -2.74)], 0.06, STEEL, seg=8, res=0)
    return [merge("blimp", fit=None, distance=2.5)]


# --- scenery -----------------------------------------------------------------


def clouds():
    out = []
    rng = random.Random(21)
    mat = M("#ffffff", 0.9)
    for index, (n, spread) in enumerate(((9, 9), (7, 6), (12, 13))):
        blobs = []
        for i in range(n):
            x = (i / (n - 1) - 0.5) * 2 * spread
            size = (1 - abs(x / spread) ** 1.8 * 0.62) * rng.uniform(2.6, 4.2)
            blobs.append(ball(size, mat, (x, rng.uniform(-2.2, 2.2), size * 0.5 + rng.uniform(0, 1.2)), (1.15, 1, 0.95), seg=16))
            for _ in range(2):
                s2 = size * rng.uniform(0.35, 0.6)
                blobs.append(ball(s2, mat, (x + rng.uniform(-3, 3), rng.uniform(-3.4, 3.4), size * rng.uniform(0.3, 1.0)), seg=12))
        obj = keep_largest(blend(blobs, mat, voxel=0.42, faces=1900, smooth_steps=3))
        for v in obj.data.vertices:  # flat base
            if v.co.z < 0:
                v.co.z *= 0.25
        roughen(obj, 0.7, 0.5)
        out.append(merge(f"cloud{index}", fit=None, ao=0.35, distance=7))
    return out


def trees():
    bark = M("#6b4a30", 0.9)
    cyl(0.16, 1.4, bark, at=(0, 0, 0.6), r2=0.1, seg=7)
    for i, (z, r, h) in enumerate(((1.0, 1.15, 1.5), (1.9, 0.92, 1.4), (2.75, 0.66, 1.3), (3.5, 0.4, 1.1))):
        n = 11
        profile = [(0.05, z + h), (r * 0.5, z + h * 0.42), (r, z), (r * 0.5, z + 0.16), (0, z + 0.2)]
        obj = lathe(profile, M(("#2f6238", "#35703f", "#3d7c46", "#468850")[i], 0.9), n, smooth=70)
        for v in obj.data.vertices:  # ragged skirts
            rr = math.hypot(v.co.x, v.co.y)
            if rr > r * 0.8:
                v.co.z -= 0.16 * (1 if int(round(math.atan2(v.co.y, v.co.x) / TAU * n)) % 2 else -1)
    pine = merge("pine", fit=None, distance=1.5, ao=0.7)

    tube([(0, 0, -0.1), (0.05, 0, 0.8), (0, 0.05, 1.5)], lambda t: 0.17 - 0.07 * t, bark, seg=7, res=2)
    leaf = M("#5f9a41", 0.9)
    blobs = [ball(r, leaf, at, seg=12) for r, at in ((0.95, (0, 0, 2.2)), (0.7, (0.65, 0.2, 1.85)), (0.68, (-0.6, -0.25, 1.95)), (0.6, (0.1, -0.6, 1.8)), (0.6, (-0.1, 0.62, 2.0)), (0.6, (0.2, 0.1, 2.8)))]
    crown = blend(blobs, leaf, voxel=0.15, faces=760, smooth_steps=3)
    roughen(crown, 0.16, 2.6)
    return [pine, merge("oak", fit=None, distance=1.5, ao=0.75)]


def lighthouse():
    red, stone = M("#c73a2e", 0.5), M("#9a9488", 0.9)
    lathe([(0, 0), (3.0, 0), (2.9, 0.8), (2.5, 0.9), (0, 0.9)], stone, 28)
    bands = [(0.9, 2.1), (3.6, 1.88), (6.3, 1.66), (9.0, 1.44), (11.7, 1.24)]
    for i, ((z0, r0), (z1, r1)) in enumerate(zip(bands, bands[1:])):
        lathe([(r0, z0), (r1, z1)], red if i % 2 else WHITE, 28)
    lathe([(1.24, 11.7), (1.9, 12.0), (1.95, 12.25), (0, 12.25)], BLACK, 28)
    for k in range(14):
        a = TAU * k / 14
        cyl(0.035, 0.9, BLACK, at=(1.8 * math.cos(a), 1.8 * math.sin(a), 12.7), seg=5)
    for z in (12.75, 13.12):
        torus(1.8, 0.035, BLACK, at=(0, 0, z), seg=28, rseg=5)
    cyl(0.95, 1.7, M("#bfe0f0", 0.05, glass=0.3), at=(0, 0, 13.1), seg=20)
    ball(0.5, M("#fff0b8", emit=5), (0, 0, 13.1), seg=16)
    for k in range(8):
        a = TAU * k / 8
        cyl(0.05, 1.7, BLACK, at=(0.95 * math.cos(a), 0.95 * math.sin(a), 13.1), seg=5)
    lathe([(1.25, 13.95), (1.1, 14.2), (0.35, 14.95), (0.12, 15.1), (0.1, 15.5), (0, 15.6)], red, 24)
    box((0.9, 0.2, 1.7), M("#4b3423", 0.7), at=(0, -2.06, 1.7), rot=(5, 0, 0), r=0.05)
    for i in range(3):
        box((0.45, 0.2, 0.7), M("#20303c", 0.2), at=(0, -1.86 + i * 0.19, 4.6 + i * 2.5), rot=(5, 0, 0), r=0.05)
    # Keeper's cottage
    box((4.2, 3.0, 2.4), WHITE, at=(4.6, 0.3, 1.1), r=0.05)
    slab([(-1.85, 0), (1.85, 0), (0, 1.5)], 4.7, red, at=(4.6, 0.3, 2.25), rot=(90, 0, 90), smooth=0)
    box((0.6, 0.6, 1.5), stone, at=(5.8, 0.9, 3.4), r=0.03)
    for x in (3.4, 5.8):
        box((0.7, 0.06, 0.8), M("#20303c", 0.2), at=(x, -1.21, 1.3), r=0.02)
    box((0.8, 0.06, 1.6), M("#2a5a8c", 0.6), at=(4.6, -1.21, 0.8), r=0.02)
    return [merge("lighthouse", fit=None, distance=3, samples=32, longest=2.4)]


def airfield():
    """Runway, hangar, tower and windsock. The runway runs along Y."""
    tarmac = M("#4b5058", 0.9)
    box((8.5, 62, 0.3), tarmac, at=(0, 0, -0.05), r=0.05)
    for i in range(9):
        box((0.35, 3.4, 0.02), WHITE, at=(0, -22 + i * 5.5, 0.11))
    for end in (-1, 1):
        for i in range(6):
            box((0.62, 3.6, 0.02), WHITE, at=(-3.0 + i * 1.2, end * 28, 0.11))
    for s in (-1, 1):
        box((0.14, 60, 0.02), WHITE, at=(s * 3.95, 0, 0.11))
        for i in range(11):
            ball(0.09, M("#ffd877", emit=2.5), (s * 4.7, -29 + i * 5.8, 0.2), seg=12)
    box((14, 11, 0.24), tarmac, at=(10.5, 8, -0.06), r=0.05)
    # Hangar: a half-pipe roof on a frame
    metal = M("#d7dbde", 0.45)
    with group() as g:
        n = 18
        outer = [(5 * math.cos(math.pi * i / n), 4.6 * math.sin(math.pi * i / n)) for i in range(n + 1)]
        inner = [(x * 0.965, z * 0.965) for x, z in reversed(outer)]
        slab(outer + inner, 10, metal, rot=(90, 0, 0), smooth=30)
        for k in range(9):
            tube([(5.02 * math.cos(math.pi * i / n), -4.8 + k * 1.2, 4.62 * math.sin(math.pi * i / n)) for i in range(n + 1)], 0.07, M("#b9bec3", 0.5), seg=4, res=0)
        slab([(x * 0.96, z * 0.96) for x, z in outer], 0.15, M("#f7b718", 0.5), at=(0, 4.9, 0), rot=(90, 0, 0), smooth=30)
        slab(outer + [(x * 0.86, z * 0.82) for x, z in reversed(outer)], 0.3, BLACK, at=(0, -5.02, 0), rot=(90, 0, 0), smooth=30)
        text("POLAK AIR", 0.62, 0.08, M("#f7b718", 0.5), at=(0, -5.0, 5.3), rot=(90, 0, 0))
        box((5.6, 0.12, 1.0), BLACK, at=(0, -4.92, 5.3), r=0.05)
        box((2.2, 1.0, 1.0), M("#b3473a", 0.6), at=(-2.6, 3.6, 0.5), r=0.05)
        cyl(0.45, 1.1, M("#2c6cb0", 0.5), at=(2.9, 3.5, 0.55), bev=0.05)
    move(g.parts, rot=(0, 0, -90), at=(17.5, 8, 0.05))
    # Control tower
    with group() as t:
        box((2.0, 2.0, 7.2), WHITE, at=(0, 0, 3.6), r=0.08)
        for z in (2.2, 4.2):
            box((0.7, 0.06, 0.9), M("#20303c", 0.2), at=(0, -1.01, z), r=0.02)
        loft([ellipse(r, r, z, 8, 2) for z, r in ((7.1, 1.6), (7.5, 2.1))], BLACK, smooth=20)
        loft([ellipse(r, r, z, 8, 2) for z, r in ((7.5, 1.85), (9.0, 2.15))], M("#2a4152", 0.08), smooth=20)
        for k in range(8):
            a = TAU * k / 8
            tube([(1.88 * math.cos(a), 1.88 * math.sin(a), 7.5), (2.18 * math.cos(a), 2.18 * math.sin(a), 9.0)], 0.07, WHITE, seg=5, res=0)
        loft([ellipse(r, r, z, 8, 2) for z, r in ((9.0, 2.4), (9.35, 2.4), (9.6, 1.4))], M("#f7b718", 0.5), smooth=20)
        cyl(0.05, 1.8, STEEL, at=(0, 0, 10.4), seg=6)
        ball(0.14, M("#ff4c3b", emit=4), (0, 0, 11.3), seg=8)
    move(t.parts, at=(9.5, -8, 0))
    # Windsock
    cyl(0.07, 4.2, WHITE, at=(-7.5, 14, 2.1), seg=8)
    for i in range(5):
        cyl(0.42 - i * 0.055, 0.62, M("#f0662b" if i % 2 == 0 else "#f6f3ec", 0.8), at=(-7.1 + i * 0.6, 14, 4.05 - i * 0.05), rot=(0, 94, 0), r2=0.365 - i * 0.055, seg=14)
    for x, y in ((8, 20), (9.2, 20.4), (8.5, 21.2)):
        cyl(0.42, 1.1, M("#c8472f", 0.5), at=(x, y, 0.55), bev=0.06, seg=16)
    return [merge("airfield", fit=None, distance=3, samples=32)]


def campus():
    """A domed university hall with a colonnade."""
    stone, trim, roof, pane = M("#d8cdb6", 0.8), M("#ece5d5", 0.75), M("#5f7f76", 0.6), M("#24333f", 0.15)
    box((26, 9, 7.6), stone, at=(0, 2, 3.8), r=0.1)
    box((26.7, 9.7, 0.5), trim, at=(0, 2, 7.7), r=0.1)
    box((25.4, 8.4, 0.6), roof, at=(0, 2, 8.2), r=0.1)
    box((27, 10, 0.7), M("#a59c88", 0.9), at=(0, 2, 0.35), r=0.08)
    for i in range(12):
        x = -11.7 + i * 2.13
        if abs(x) < 4.6:
            continue
        for z in (2.6, 5.7):
            box((1.0, 0.1, 1.7), pane, at=(x, -2.52, z), r=0.03)
            box((1.3, 0.24, 0.18), trim, at=(x, -2.56, z - 0.95), r=0.03)
            box((1.3, 0.24, 0.22), trim, at=(x, -2.56, z + 0.98), r=0.03)
            box((0.07, 0.14, 1.7), trim, at=(x, -2.54, z))
            box((1.0, 0.1, 1.7), pane, at=(x, 6.52, z), r=0.03)
    for s in (-1, 1):
        for y in (-0.2, 2.2, 4.6):
            for z in (2.6, 5.7):
                box((0.1, 1.0, 1.7), pane, at=(s * 13.02, y, z), r=0.03)
    # Portico
    for k in range(5):
        box((10.6, 0.5, 0.22), trim, at=(0, -6.6 + k * 0.42, 0.11 + k * 0.2), r=0.03)
    box((10, 3.0, 0.9), trim, at=(0, -3.6, 0.5), r=0.05)
    for i in range(6):
        x = -4.2 + i * 1.68
        lathe([(0.48, 0.95), (0.5, 1.15), (0.4, 1.3), (0.4, 3.0), (0.34, 6.6), (0.48, 6.85), (0.5, 7.05)], trim, 18, at=(x, -4.5, 0))
        box((1.0, 1.0, 0.16), trim, at=(x, -4.5, 7.1), r=0.03)
    box((10.2, 3.2, 0.8), trim, at=(0, -3.5, 7.55), r=0.05)
    slab([(-5.4, 0), (5.4, 0), (0, 2.1)], 3.4, stone, at=(0, -3.5, 7.95), rot=(90, 0, 0), smooth=0)
    slab([(-4.4, 0.3), (4.4, 0.3), (0, 1.75)], 0.1, trim, at=(0, -5.23, 7.95), rot=(90, 0, 0), smooth=0)
    box((1.7, 0.1, 3.6), M("#7c2a26", 0.6), at=(0, -2.55, 2.8), r=0.04)
    for s in (-1, 1):
        box((1.2, 0.1, 3.0), pane, at=(s * 2.7, -2.55, 2.8), r=0.03)
    # Drum and dome
    cyl(3.6, 1.0, trim, at=(0, 2, 8.9), bev=0.08, seg=36)
    cyl(2.9, 2.6, stone, at=(0, 2, 10.6), seg=36)
    for k in range(12):
        a = TAU * k / 12
        cyl(0.2, 2.4, trim, at=(3.1 * math.cos(a), 2 + 3.1 * math.sin(a), 10.6), seg=8)
        a += TAU / 24
        box((0.1, 0.8, 1.6), pane, at=(2.92 * math.cos(a), 2 + 2.92 * math.sin(a), 10.6), rot=(0, 0, math.degrees(a)))
    cyl(3.5, 0.4, trim, at=(0, 2, 12.0), bev=0.08, seg=36)
    lathe([(3.2 * math.cos(math.radians(d)), 12.2 + 3.1 * math.sin(math.radians(d))) for d in range(0, 91, 9)], roof, 36, at=(0, 2, 0))
    for k in range(12):
        a = TAU * k / 12
        tube([(3.23 * math.cos(math.radians(d)) * math.cos(a), 2 + 3.23 * math.cos(math.radians(d)) * math.sin(a), 12.2 + 3.13 * math.sin(math.radians(d))) for d in range(0, 85, 12)], 0.07, M("#4b675f", 0.6), seg=4, res=0)
    cyl(0.6, 1.3, trim, at=(0, 2, 15.7), seg=14, bev=0.05)
    lathe([(0.7, 16.3), (0.5, 16.8), (0.1, 17.2), (0.05, 18.6), (0, 18.6)], roof, 14, at=(0, 2, 0))
    box((1.7, 0.05, 1.0), M("#8f001a", 0.6), at=(0.9, 2, 18.1), r=0.02)
    # Path and lawn edge
    box((3.4, 13, 0.16), M("#cfc4ab", 0.9), at=(0, -13, 0.04), r=0.04)
    for s in (-1, 1):
        for k in range(3):
            y = -9 - k * 4
            cyl(0.06, 2.6, BLACK, at=(s * 2.5, y, 1.3), seg=6)
            ball(0.22, M("#ffe9b0", emit=2.5), (s * 2.5, y, 2.7), seg=10)
    return [merge("campus", fit=None, distance=3, samples=32, longest=2.6)]


def boat():
    hull = M("#f2efe6", 0.35)
    loft([
        [(x * w, y + rake * -0.4, z * 1.0) for x, z in ((0, -0.45 * d), (0.6, -0.25 * d), (1, 0.45), (-1, 0.45), (-0.6, -0.25 * d))]
        for y, w, d, rake in ((-2.6, 0.03, 0.2, 1), (-1.8, 0.5, 0.8, 0.4), (-0.6, 0.85, 1, 0), (0.8, 0.86, 1, 0), (2.0, 0.65, 0.8, 0))
    ], hull, smooth=30)
    box((1.0, 1.5, 0.35), M("#a8713f", 0.6), at=(0, 0.3, 0.55), r=0.06)
    cyl(0.05, 6.4, M("#a8713f", 0.6), at=(0, -0.5, 3.4), seg=8)
    cyl(0.04, 2.7, M("#a8713f", 0.6), at=(0, 0.85, 1.05), rot=(90, 0, 0), seg=8)
    for points, tint in (([(0, -0.42, 1.1), (0, 2.1, 1.15), (0, -0.42, 6.3)], "#fbfaf5"), ([(0, -2.7, 0.7), (0, -0.62, 1.0), (0, -0.58, 5.6)], "#e2452f")):
        bm = bmesh.new()
        n = 7
        a, b, c = (Vector(p) for p in points)
        grid = [[a.lerp(b, i / n).lerp(c, j / n) + Vector((0.42 * math.sin(math.pi * i / n) * (1 - j / n), 0, 0)) for i in range(n + 1)] for j in range(n + 1)]
        verts = [[bm.verts.new(p) for p in row] for row in grid]
        for p, q in zip(verts, verts[1:]):
            for i in range(n):
                bm.faces.new((p[i], p[i + 1], q[i + 1], q[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
        _finish(bm, M(tint, 0.8, slot="sail"), smooth=180)
    return [merge("boat", fit=None, distance=2, ao=0.6)]


# --- islands -----------------------------------------------------------------

SCATTER = Path(__file__).resolve().parent.parent / "src" / "game" / "scatter.json"


def _smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)


def _island(name, radius, relief, seed, flats=(), rings=40, seg=112, trees=0, pine_share=0.6, snow=1e9):
    """A polar height field; `relief(x, y, t)` is land height, t the distance to shore."""
    offset = Vector((seed * 13.7, seed * 7.1, seed * 3.3))

    def coast(a):
        p = Vector((math.cos(a), math.sin(a), 0))
        return radius * (1 + 0.24 * noise.noise(p * 1.3 + offset) + 0.09 * noise.noise(p * 3.7 + offset))

    def height(x, y):
        r = math.hypot(x, y)
        t = r / coast(math.atan2(y, x))
        rough = noise.fractal(Vector((x, y, 0)) / radius * 5 + offset, 0.9, 2.1, 4)
        land = relief(x, y, t) + rough * radius * 0.022 * (1 - _smoothstep(0.75, 1, t))
        shore = 1 - _smoothstep(0.72, 1.0, t)
        z = land * shore + 1.1 * (1 - _smoothstep(0.9, 1.06, t)) - 5.5 * _smoothstep(0.97, 1.3, t)
        for fx, fy, half_x, half_y, level in flats:
            edge = max(abs(x - fx) - half_x, abs(y - fy) - half_y)
            z += (level - z) * (1 - _smoothstep(0, 7, edge))
        return z, t

    bm = bmesh.new()
    layer = bm.verts.layers.float_color.new("Paint")
    sand, wet, grass, lush, rock, cliff, white = (srgb(c) for c in ("#e6d3a3", "#b9a77b", "#7fa650", "#5c8c43", "#8b857b", "#6f6a63", "#f4f6f8"))

    def mix(a, b, t):
        return [p + (q - p) * t for p, q in zip(a, b)]

    def shade(x, y, z):
        d = 0.8
        slope = math.hypot(height(x + d, y)[0] - z, height(x, y + d)[0] - z) / d
        n = noise.noise(Vector((x, y, 0)) * 0.12 + offset) * 0.5 + 0.5
        c = mix(wet, sand, _smoothstep(-0.4, 0.7, z))
        c = mix(c, mix(grass, lush, n), _smoothstep(0.95, 1.7, z + (n - 0.5) * 0.8))
        c = mix(c, mix(rock, cliff, n), _smoothstep(0.6, 1.0, slope + (n - 0.5) * 0.25) * _smoothstep(1.0, 2.5, z))
        c = mix(c, mix(rock, cliff, n), _smoothstep(snow * 0.42, snow * 0.7, z + n * 6))
        return mix(c, white, _smoothstep(snow, snow + 5, z + (n - 0.5) * 14 - slope * 1.5))

    grid = []
    for j in range(rings + 1):
        k = (j / rings) ** 0.9 * 1.32
        row = []
        for i in range(seg):
            a = TAU * (i + 0.5 * (j % 2)) / seg
            r = coast(a) * k
            x, y = r * math.cos(a), r * math.sin(a)
            z = height(x, y)[0]
            v = bm.verts.new((x, y, z))
            v[layer] = (*shade(x, y, z), 1)
            row.append(v)
            if j == 0:
                break
        grid.append(row)
    for i in range(seg):
        bm.faces.new((grid[0][0], grid[1][i], grid[1][(i + 1) % seg]))
    for j in range(1, rings):
        a, b = grid[j], grid[j + 1]
        for i in range(seg):
            n = (i + 1) % seg
            if j % 2:
                bm.faces.new((a[i], b[i], b[n])), bm.faces.new((a[i], b[n], a[n]))
            else:
                bm.faces.new((a[i], b[i], a[n])), bm.faces.new((a[n], b[i], b[n]))
    _finish(bm, M("#ffffff", 0.9), smooth=180)

    rng = random.Random(seed)
    spots = []
    for _ in range(trees * 30):
        if len(spots) >= trees:
            break
        x, y = rng.uniform(-radius, radius) * 1.2, rng.uniform(-radius, radius) * 1.2
        z, t = height(x, y)
        slope = math.hypot(height(x + 1, y)[0] - z, height(x, y + 1)[0] - z)
        clear = all(abs(x - fx) > hx + 3 or abs(y - fy) > hy + 3 for fx, fy, hx, hy, _ in flats)
        grove = noise.noise(Vector((x, y, 0)) * 0.05 + offset)
        if not clear or z < 2.4 or z > snow * 0.6 or slope > 0.75 or grove < -0.12:
            continue
        # Stored in glTF axes: x, up, -y, then scale and kind (0 pine, 1 oak).
        spots.append([round(v, 2) for v in (x, z - 0.15, -y, rng.uniform(0.75, 1.5))] + [0 if rng.random() < pine_share else 1])
    return merge(name, fit=None, ao=0.6, distance=10, samples=32), spots


def islands():
    def gentle(h):
        return lambda x, y, t: h * (1 - t * 0.6)

    def peak(x, y, t):
        n = noise.noise(Vector((x + 31, y - 17, 40)) * 0.043)
        ridge = 1 - math.sqrt(n * n + 0.006) * 1.7
        return 58 * _smoothstep(0, 1.15, 1.08 - t) * (0.62 + 0.55 * ridge) * (1 - 0.35 * t) + 3

    def twin(x, y, t):
        return 4 + 24 * math.exp(-((x - 12) ** 2 + (y - 4) ** 2) / 210) + 15 * math.exp(-((x + 14) ** 2 + (y + 6) ** 2) / 160)

    out, scatter = [], {}
    for name, args in {
        "home": (52, gentle(4.4), 3, [(6, 0, 15, 33, 3.2), (-24, 16, 5, 5, 4.6)]),
        "school": (44, gentle(5.5), 8, [(0, -3, 16, 17, 4.6)]),
        "peak": (58, peak, 5, []),
        "twins": (36, twin, 11, []),
        "cay": (20, gentle(3.6), 15, []),
    }.items():
        radius, relief, seed, flats = args
        trees = {"home": 46, "school": 50, "peak": 80, "twins": 60, "cay": 14}[name]
        obj, spots = _island(name, radius, relief, seed, flats, trees=trees, snow=34 if name == "peak" else 1e9, pine_share=0.85 if name == "peak" else 0.45, rings=26 if name == "cay" else 40, seg=72 if name == "cay" else 112)
        out.append(obj)
        scatter[name] = spots
    SCATTER.parent.mkdir(parents=True, exist_ok=True)
    SCATTER.write_text(json.dumps(scatter, separators=(",", ":")) + "\n")
    return out


ALL = [
    plane, dart, hot_air_balloon, parachute, star_balloon, heart_balloon, mail_balloon,
    cap_balloon, party_balloon, blimp, clouds, trees, lighthouse, airfield, campus,
    boat, islands,
]
