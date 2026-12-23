"""What is left behind when a balloon that is not a project pops.
Normalized like projects, and part of the world pack."""

import math
import random

import bpy  # first: it provides bmesh
import bmesh
from lib import (
    M, TAU, Vector, _finish, ball, box, catmull, cyl, ellipse, group, lathe, loft, merge, move,
    refine, round_rect, roughen, slab, text, torus, tube,
)

GOLD = M("#e8b23a", 0.22, 1)
STEEL = M("#c4cad0", 0.28, 1)
BLACK = M("#1b1c1f", 0.4)
WOOD = M("#7a4a2a", 0.5)


def trophy():
    cup = [(0, 0.1), (0.12, 0.1), (0.2, 0.17), (0.34, 0.27), (0.46, 0.41), (0.55, 0.62), (0.6, 0.85), (0.62, 1.05), (0.63, 1.18), (0.675, 1.21), (0.68, 1.235), (0.65, 1.25), (0.6, 1.2), (0.56, 0.85), (0.42, 0.45), (0, 0.3)]
    lathe(cup, GOLD, 56, smooth=50)

    def wall(z):
        for (r0, z0), (r1, z1) in zip(cup[1:9], cup[2:10]):
            if z <= z1:
                return r0 + (r1 - r0) * max(z - z0, 0) / (z1 - z0)
        return cup[9][0]

    def emboss(obj, z0):
        """Wraps a flat badge (built in XY) around the cup at height z0."""
        for v in obj.data.vertices:
            x, y, out = v.co
            r = wall(z0 + y) + out
            v.co = (r * math.sin(x / 0.6), -r * math.cos(x / 0.6), z0 + y)

    for k in range(24):  # gadroons round the foot of the bowl
        a = TAU * k / 24
        tube([(wall(z) * math.cos(a), wall(z) * math.sin(a), z) for z in (0.19, 0.27, 0.36, 0.46, 0.53)], lambda t: 0.012 + 0.028 * math.sin(math.pi * min(t * 1.05, 1)), GOLD, seg=6, res=2)
    torus(0.585, 0.014, GOLD, at=(0, 0, 0.68), seg=48, rseg=6)
    torus(0.632, 0.012, GOLD, at=(0, 0, 1.13), seg=48, rseg=6)
    silver = M("#fff3c9", 0.25, 1)
    points = []
    for i in range(10):
        r = 0.125 if i % 2 == 0 else 0.054
        a = math.pi / 2 + TAU * i / 10
        points.append((r * math.cos(a), r * math.sin(a)))
    emboss(refine(slab(points, 0.05, silver, bev=0.012, smooth=20), 0.09), 0.91)
    for s in (-1, 1):  # laurel
        for k in range(6):
            a = math.radians(-78 + k * 30)
            leaf = [(0.075 * math.cos(t), 0.028 * math.sin(t)) for t in [TAU * i / 10 for i in range(10)]]
            piece = slab(leaf, 0.03, silver, bev=0.006, smooth=40)
            c, n = math.cos(a + 1.1), math.sin(a + 1.1)
            for v in piece.data.vertices:
                x, y = v.co.x * c - v.co.y * n, v.co.x * n + v.co.y * c
                v.co.x, v.co.y = s * (0.185 * math.cos(a) + x * 0.85), 0.01 + 0.165 * math.sin(a) + y * 0.85
            if s < 0:  # mirroring turns a mesh inside out
                piece.data.flip_normals()
            emboss(piece, 0.9)
    lathe([(0.12, 0.13), (0.085, 0.06), (0.075, 0.02), (0.13, -0.02), (0.145, -0.05), (0.13, -0.08), (0.07, -0.12), (0.06, -0.2), (0.075, -0.28), (0.13, -0.35), (0.25, -0.4), (0.33, -0.43), (0.34, -0.46), (0, -0.46)], GOLD, 44, smooth=60)
    for s in (-1, 1):
        tube([(s * 0.6, 0, 1.1), (s * 0.78, 0, 1.18), (s * 0.95, 0, 1.08), (s * 0.97, 0, 0.86), (s * 0.84, 0, 0.62), (s * 0.68, 0, 0.5), (s * 0.5, 0, 0.5)], lambda t: 0.034 + 0.018 * math.sin(math.pi * t), GOLD, seg=12, res=7)
        tube([(s * 0.95, 0, 1.08), (s * 1.02, 0, 1.17), (s * 0.97, 0, 1.24), (s * 0.91, 0, 1.2)], lambda t: 0.03 - 0.012 * t, GOLD, seg=8, res=5)
        ball(0.034, GOLD, (s * 0.915, 0, 1.19), seg=12)
    walnut, dark = M("#5d3620", 0.3), M("#3d2214", 0.4)
    lathe([(0, -0.46), (0.41, -0.46), (0.43, -0.48), (0.43, -0.52), (0.4, -0.54), (0.4, -0.76), (0.44, -0.79), (0.5, -0.82), (0.52, -0.84), (0.52, -0.92), (0, -0.92)], walnut, 48, smooth=40)
    torus(0.402, 0.012, GOLD, at=(0, 0, -0.56), seg=48, rseg=6)
    torus(0.402, 0.012, GOLD, at=(0, 0, -0.75), seg=48, rseg=6)
    torus(0.5, 0.012, dark, at=(0, 0, -0.93), seg=48, rseg=6)
    plate = refine(slab(round_rect(0.4, 0.15, 0.02), 0.03, GOLD, bev=0.008, smooth=30), 0.09)
    lines = [box((w, 0.014, 0.012), dark, at=(0, y, 0.018)) for w, y in ((0.26, 0.032), (0.3, 0.0), (0.18, -0.032))]
    for obj in [plate] + [refine(o, 0.09) for o in lines]:
        for v in obj.data.vertices:
            x, y, out = v.co
            v.co = ((0.402 + out) * math.sin(x / 0.4), -(0.402 + out) * math.cos(x / 0.4), -0.655 + y)
    return [merge("trophy")]


def toolbox():
    red, dark = M("#c9352b", 0.3), M("#8f211a", 0.4)
    inside, rubber = M("#4a1612", 0.7), M("#26282c", 0.8)
    steel2 = M("#6b7178", 0.35, 1)
    # A hollow, folded-steel box on rubber feet
    for s in (-1, 1):
        box((1.8, 0.045, 0.64), red, at=(0, s * 0.38, 0), r=0.018)
        box((0.045, 0.74, 0.64), red, at=(s * 0.88, 0, 0), r=0.018)
        box((1.7, 0.02, 0.56), inside, at=(0, s * 0.35, 0.03))
        box((0.02, 0.7, 0.56), inside, at=(s * 0.852, 0, 0.03))
        tube([(-0.88, s * 0.385, 0.32), (0.88, s * 0.385, 0.32)], 0.028, red, seg=8, res=0)
        tube([(s * 0.885, -0.38, 0.32), (s * 0.885, 0.38, 0.32)], 0.028, red, seg=8, res=0)
        for y in (-0.26, 0.26):
            cyl(0.06, 0.05, rubber, at=(s * 0.72, y, -0.345), bev=0.015, seg=14)
        for z in (-0.16, 0.0):  # pressed ribs
            box((1.42, 0.03, 0.04), red, at=(0, s * 0.395, z - 0.05), r=0.014)
        for x in (-0.82, 0.82):
            for z in (-0.24, 0.24):
                ball(0.02, STEEL, (x, s * 0.404, z), (1, 0.5, 1), seg=8)
    box((1.72, 0.72, 0.03), inside, at=(0, 0, -0.29))
    # Lids folded open on both sides, hanging on their hinges
    for s in (-1, 1):
        with group() as lid:
            box((1.78, 0.42, 0.035), dark, at=(0, s * 0.21, 0), r=0.014)
            box((1.78, 0.03, 0.09), dark, at=(0, s * 0.41, 0.03), r=0.012)
            for x in (-0.87, 0.87):
                box((0.03, 0.42, 0.09), dark, at=(x, s * 0.21, 0.03), r=0.012)
            if s < 0:
                for x in (-0.5, 0.5):  # latches
                    box((0.16, 0.03, 0.13), STEEL, at=(x, s * 0.43, 0.02), r=0.012)
                    box((0.09, 0.02, 0.06), steel2, at=(x, s * 0.45, 0.05), r=0.008)
        move(lid.parts, at=(0, s * 0.39, 0.34), rot=(62 if s > 0 else 42, 0, 0))
        tube([(-0.8, s * 0.395, 0.345), (0.8, s * 0.395, 0.345)], 0.018, STEEL, seg=8, res=0)
    # Handle on two brackets
    for s in (-1, 1):
        box((0.03, 0.12, 0.58), STEEL, at=(s * 0.835, 0, 0.55), r=0.012)
        cyl(0.05, 0.06, STEEL, at=(s * 0.835, 0, 0.82), rot=(0, 90, 0), bev=0.012, seg=14)
    cyl(0.035, 1.66, STEEL, at=(0, 0, 0.82), rot=(0, 90, 0), seg=12)
    lathe([(0.05, -0.42), (0.062, -0.4)] + [(0.062 if i % 2 else 0.054, -0.36 + i * 0.06) for i in range(13)] + [(0.062, 0.4), (0.05, 0.42)], rubber, 18, at=(0, 0, 0.82), rot=(0, 90, 0))
    # Tray of small parts at the front
    box((1.66, 0.3, 0.02), M("#8d949b", 0.5, 1), at=(0, -0.18, 0.1))
    box((1.66, 0.02, 0.16), M("#aab1b8", 0.45, 1), at=(0, -0.03, 0.18), r=0.006)
    for x in (-0.42, 0.0, 0.42):
        box((0.02, 0.3, 0.14), M("#aab1b8", 0.45, 1), at=(x, -0.18, 0.17), r=0.006)
    rng = random.Random(4)
    for _ in range(16):
        x, y = rng.uniform(-0.78, -0.48), rng.uniform(-0.29, -0.08)
        with group() as screw:
            cyl(0.012, 0.11, STEEL, seg=6)
            cyl(0.026, 0.018, GOLD, at=(0, 0, 0.06), seg=8)
        move(screw.parts, rot=(rng.uniform(65, 100), 0, rng.uniform(0, 360)))
        move(screw.parts, at=(x, y, 0.13 + rng.uniform(0, 0.05)))
    for _ in range(9):
        cyl(0.045, 0.03, GOLD if rng.random() < 0.5 else STEEL, at=(rng.uniform(-0.36, -0.06), rng.uniform(-0.28, -0.09), 0.13 + rng.uniform(0, 0.05)), rot=(rng.uniform(-25, 25), rng.uniform(-25, 25), 0), seg=6)
    for k in range(4):
        r = 0.035 + k * 0.012
        lathe([(0, 0), (r, 0), (r, 0.12), (r * 0.7, 0.12), (r * 0.66, 0.05), (0, 0.05)], STEEL, 14, at=(0.06 + k * 0.095, -0.17, 0.12))
    # Tape measure
    with group() as tape:
        box((0.3, 0.13, 0.27), M("#f2b21b", 0.35), r=0.05, seg=3)
        cyl(0.085, 0.14, rubber, rot=(90, 0, 0), bev=0.015, seg=20)
        box((0.16, 0.05, 0.006), M("#f7e27a", 0.5), at=(-0.2, 0, -0.1))
        box((0.012, 0.055, 0.04), STEEL, at=(-0.28, 0, -0.112))
    move(tape.parts, at=(0.64, -0.18, 0.27), rot=(0, 0, 12))
    # Long tools stand in the back half
    with group() as wrench:
        jaw = [(-0.075, 0), (-0.13, 0.06), (-0.17, 0.16), (-0.16, 0.28), (-0.09, 0.37), (-0.055, 0.36), (-0.075, 0.2), (-0.03, 0.14), (0.03, 0.14), (0.075, 0.2), (0.055, 0.36), (0.09, 0.37), (0.16, 0.28), (0.17, 0.16), (0.13, 0.06), (0.075, 0), (0.055, -0.95), (-0.055, -0.95)]
        slab(jaw, 0.07, STEEL, bev=0.016, rot=(90, 0, 0))
        slab(round_rect(0.05, 0.6, 0.024), 0.076, steel2, at=(0, 0, -0.46), rot=(90, 0, 0))
    move(wrench.parts, at=(-0.5, 0.17, 0.78), rot=(4, -12, 10))
    for x, h, tint, lean in ((-0.12, 0.62, "#f2b21b", 9), (0.1, 0.5, "#2f7fd0", -5)):
        with group() as driver:
            flutes = ellipse(1, 1, 0, 24)
            loft([[(px * r * (1 - 0.1 * (i % 4 == 0) * flute), py * r * (1 - 0.1 * (i % 4 == 0) * flute), z) for i, (px, py, _) in enumerate(flutes)] for z, r, flute in ((0.12, 0.05, 0), (0.16, 0.085, 0.4), (0.24, 0.07, 0), (0.3, 0.09, 1), (0.52, 0.098, 1), (0.58, 0.08, 0.6), (0.61, 0.04, 0))], M(tint, 0.3), smooth=30)
            cyl(0.075, 0.03, rubber, at=(0, 0, 0.27), seg=18, bev=0.008)
            cyl(0.026, 0.8, STEEL, at=(0, 0, -0.26), seg=10)
        move(driver.parts, at=(x, 0.16, h), rot=(6, lean, 0))
    with group() as hammer:
        loft([ellipse(rx, ry, z, 16, 2.6) for z, rx, ry in ((-0.75, 0.055, 0.04), (-0.45, 0.06, 0.045), (-0.1, 0.045, 0.034), (0.42, 0.045, 0.036))], M("#b98247", 0.55), smooth=60)
        box((0.13, 0.11, 0.17), steel2, at=(0, 0, 0.44), r=0.025)
        lathe([(0, 0.33), (0.1, 0.33), (0.115, 0.31), (0.115, 0.25), (0.07, 0.22), (0.06, 0.05), (0, 0.05)], steel2, 24, at=(0, 0, 0.45), rot=(0, -90, 0))
        for y in (-0.035, 0.035):
            tube([(0.04, y * 0.6, 0.47), (0.2, y, 0.47), (0.34, y * 1.2, 0.4), (0.43, y * 1.5, 0.28)], lambda t: 0.052 - 0.034 * t, steel2, seg=8, res=4)
        cyl(0.012, 0.09, STEEL, at=(0, 0, 0.53), seg=6)
    move(hammer.parts, at=(0.5, 0.17, 0.66), rot=(-3, 8, -12))
    return [merge("toolbox")]


def diploma():
    paper, edge = M("#f4ecd6", 0.85), M("#cdbb90", 0.9)
    ribbon, wax = M("#a3122a", 0.4), M("#8e1420", 0.3)
    with group() as g:
        # One sheet, rolled about three and a half turns: the ends show the coil.
        n, turns, thick = 150, 3.6, 0.011
        outer = []
        for i in range(n + 1):
            t = i / n
            a = 2.2 + TAU * turns * t
            r = 0.1 + 0.235 * t
            if t > 0.95:  # the free edge springs away a little
                r += 0.05 * ((t - 0.95) / 0.05) ** 1.6
            outer.append((t, a, r))
        bm = bmesh.new()
        steps = 14

        def reach(t):  # inner coils sit slightly proud, as rolled paper does
            return 1.0 + 0.055 * (1 - t) ** 2 + 0.012 * math.sin(t * 40)

        def sheet(offset):
            return [[bm.verts.new((
                (j / steps * 2 - 1) * reach(t), (r + offset) * math.cos(a), (r + offset) * math.sin(a),
            )) for j in range(steps + 1)] for t, a, r in outer]

        front, back = sheet(thick / 2), sheet(-thick / 2)
        for rows in (front, back):
            for p, q in zip(rows, rows[1:]):
                for j in range(steps):
                    bm.faces.new((p[j], p[j + 1], q[j + 1], q[j]))
        for j in range(steps):
            for row in (0, n):
                bm.faces.new((front[row][j], front[row][j + 1], back[row][j + 1], back[row][j]))
        for i in range(n):
            for j in (0, steps):
                bm.faces.new((front[i][j], front[i + 1][j], back[i + 1][j], back[i][j]))
        _finish(bm, paper, smooth=50)
        for s in (-1, 1):  # aged edges
            tube([(s * reach(t), r * math.cos(a), r * math.sin(a)) for t, a, r in outer], 0.0085, edge, seg=5, res=0)
        # A line of gilt just inside each end, following the outer turn
        for s in (-1, 1):
            tube([(s * 0.86, (r + 0.008) * math.cos(a), (r + 0.008) * math.sin(a)) for t, a, r in outer if 0.735 < t < 0.985], 0.006, GOLD, seg=5, res=0)

        def band(x, width, r):
            lathe([(r, -width / 2), (r + 0.012, -width / 2 + 0.008), (r + 0.016, 0), (r + 0.012, width / 2 - 0.008), (r, width / 2)], ribbon, 48, at=(x, 0, 0), rot=(0, 90, 0), smooth=60)

        band(0, 0.17, 0.338)

        def strip(points, width, twist=0.0, res=5):
            """A flat ribbon along a path, `width` across, lying roughly in XZ."""
            path = catmull(points, res)
            rings = []
            for i, p in enumerate(path):
                q = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
                across = q.cross(Vector((0, -1, 0))).normalized()
                k = i / (len(path) - 1)
                across = (across + Vector((0, twist * math.sin(k * math.pi * 1.5), 0))).normalized() * width / 2
                skin = q.cross(across).normalized() * 0.007
                rings.append([p + across + skin, p + skin * 1.6, p - across + skin, p - across - skin, p - skin * 0.4, p + across - skin])
            loft(rings, ribbon, smooth=50)

        for s in (-1, 1):
            # A full loop, seen edge-on at the knot, plus a swallow-tailed end
            strip([(s * 0.03, -0.375, 0.0), (s * 0.17, -0.46, 0.13), (s * 0.36, -0.5, 0.2), (s * 0.5, -0.47, 0.11), (s * 0.4, -0.4, 0.02), (s * 0.18, -0.385, 0.0), (s * 0.02, -0.38, -0.01)], 0.15, 0.5 * s, 7)
            strip([(s * 0.03, -0.385, -0.02), (s * 0.14, -0.43, -0.2), (s * 0.19, -0.37, -0.42), (s * 0.31, -0.36, -0.64)], 0.13, 0.35 * s, 6)
        # Wax seal, squashed unevenly, with a star pressed into it
        rng = random.Random(9)
        blob = [0.17 + 0.022 * math.sin(k * 0.9 + 1) + rng.uniform(-0.006, 0.006) for k in range(36)]
        loft([[(r * k * math.cos(TAU * i / 36), y, r * k * math.sin(TAU * i / 36)) for i, r in enumerate(blob)] for y, k in ((-0.38, 0.93), (-0.4, 1.0), (-0.425, 0.99), (-0.44, 0.9), (-0.444, 0.78), (-0.43, 0.72), (-0.428, 0.2))], wax, smooth=50)
        star = []
        for i in range(10):
            r = 0.092 if i % 2 == 0 else 0.04
            star.append((r * math.sin(TAU * i / 10), r * math.cos(TAU * i / 10)))
        slab(star, 0.03, GOLD, bev=0.008, at=(0, -0.436, 0), rot=(90, 0, 0), smooth=20)
        torus(0.112, 0.008, GOLD, at=(0, -0.434, 0), rot=(90, 0, 0), seg=36, rseg=6)
    move(g.parts, rot=(0, 24, -20))
    return [merge("diploma", longest=0.3, samples=48)]


def mailbox():
    metal, shade = M("#2f62ad", 0.32), M("#1b2432", 0.7)

    def arch(k, seg=20):
        return [(-0.4 * k, -0.35 * k), (0.4 * k, -0.35 * k)] + [(0.4 * k * math.cos(math.pi * i / seg), 0.05 + 0.4 * k * math.sin(math.pi * i / seg)) for i in range(seg + 1)]

    # A hollow shell: outside, rolled lip, inside, back wall
    rings = [(-0.62, 0.95), (0.6, 0.95), (0.6, 0.985), (-0.6, 0.985), (-0.63, 1.0), (-0.63, 1.03), (-0.6, 1.035), (-0.57, 1.0), (0.6, 1.0), (0.63, 0.98), (0.64, 0.9)]
    loft([[(x, y, z + 0.62) for x, z in arch(k)] for y, k in rings[3:]], metal, smooth=40)
    loft([[(x, y, z + 0.62) for x, z in arch(k)] for y, k in ((-0.61, 0.99), (-0.6, 0.95), (0.55, 0.95), (0.56, 0.9))], shade, smooth=40)
    for y in (-0.28, 0.28):  # pressed ribs
        tube([(x, y, z + 0.62) for x, z in arch(1.005)[1:] + arch(1.005)[:1]], 0.012, metal, seg=6, res=0)
    with group() as door:
        slab(arch(1.0), 0.04, metal, bev=0.014, rot=(90, 0, 0))
        slab(arch(0.8), 0.05, metal, bev=0.014, at=(0, -0.004, 0.01), rot=(90, 0, 0))
        tube([(-0.09, 0.02, 0.3), (-0.07, 0.1, 0.3), (0.07, 0.1, 0.3), (0.09, 0.02, 0.3)], 0.017, STEEL, seg=8)
    move(door.parts, at=(0, -0.66, 0.62), rot=(74, 0, 0), pivot=(0, 0, -0.35))
    for s in (-1, 1):
        tube([(s * 0.3, -0.64, 0.24), (s * 0.3, -0.7, 0.26)], 0.02, STEEL, seg=8, res=0)
    # Post: letters, some with flaps and stamps
    cream, seam = M("#f7f3e8", 0.7), M("#c9bfa6", 0.8)
    for i, (x, tilt, tint) in enumerate(((-0.1, -7, "#d8372c"), (0.09, 5, "#2f8f5b"), (0.0, 13, "#f2b21b"), (-0.04, -3, "#3d8bd9"))):
        with group() as letter:
            box((0.5, 0.34, 0.016), cream, r=0.004)
            for s in (-1, 1):
                tube([(s * 0.245, 0.165, 0.009), (0, 0.0, 0.0095)], 0.0035, seam, seg=4, res=0)
            box((0.075, 0.085, 0.006), M(tint, 0.5), at=(0.19, -0.1, 0.01))
            for k in range(3):
                box((0.16 - k * 0.03, 0.01, 0.004), M("#55565a", 0.8), at=(-0.06, -0.06 - k * 0.035, 0.0095))
        move(letter.parts, rot=(9 - i, 2, tilt), at=(x * 0.7, -0.66 - i * 0.07, 0.345 + i * 0.045))
    cyl(0.055, 0.05, STEEL, at=(0.42, -0.2, 0.62), rot=(0, 90, 0), seg=18, bev=0.01)
    ball(0.02, STEEL, (0.462, -0.2, 0.62), seg=8)
    flag = M("#d8372c", 0.4)
    box((0.02, 0.055, 0.6), flag, at=(0.45, -0.2, 0.9), r=0.008)
    slab([(0, 0), (0.3, 0), (0.24, 0.09), (0.3, 0.18), (0, 0.18)], 0.02, flag, bev=0.006, at=(0.45, -0.225, 1.04), rot=(90, 0, 90), smooth=0)
    # Post, with a brace, chamfers and grain
    timber, grain = M("#a8713f", 0.75), M("#80522b", 0.85)
    box((0.2, 0.2, 1.7), timber, at=(0, 0.05, -0.6), r=0.03, seg=1)
    for i, (x, z0, z1) in enumerate(((-0.05, -1.3, -0.4), (0.03, -1.1, 0.1), (0.07, -1.35, -0.7), (-0.02, -0.5, 0.15))):
        tube([(x, -0.052, z0), (x + 0.012, -0.0525, (z0 + z1) / 2), (x, -0.052, z1)], 0.004, grain, seg=4, res=3)
        tube([(0.102, 0.05 + x, z0), (0.1025, 0.06 + x, (z0 + z1) / 2), (0.102, 0.05 + x, z1)], 0.004, grain, seg=4, res=3)
    box((0.1, 0.62, 0.1), timber, at=(0, -0.2, 0.02), rot=(-42, 0, 0), r=0.016, seg=1)
    box((0.6, 0.98, 0.07), grain, at=(0, 0.02, 0.23), r=0.02)
    for s in (-1, 1):
        for y in (-0.3, 0.36):
            cyl(0.022, 0.02, STEEL, at=(s * 0.24, y, 0.27), seg=8)
    # A tuft of grass and a few daisies round the foot
    rng = random.Random(12)
    roughen(ball(0.42, M("#6b4a2f", 0.95), (0, 0.05, -1.5), (1, 1, 0.3), seg=18), 0.05, 5)
    greens = [M(c, 0.85) for c in ("#4f8a37", "#66a047", "#3f7430")]
    for i in range(80):
        a, r = rng.uniform(0, TAU), rng.uniform(0.12, 0.4)
        x, y, h = r * math.cos(a), 0.05 + r * math.sin(a), rng.uniform(0.16, 0.42)
        lean = rng.uniform(0.2, 0.55) * h
        tube([(x, y, -1.45), (x + math.cos(a) * lean * 0.3, y + math.sin(a) * lean * 0.3, -1.45 + h * 0.6), (x + math.cos(a) * lean, y + math.sin(a) * lean, -1.45 + h)], lambda t: 0.017 * (1 - t) + 0.002, greens[i % 3], seg=3, res=2)
    for i in range(7):
        a = i * 0.9 + 3.6
        x, y, z = 0.36 * math.cos(a), 0.05 + 0.36 * math.sin(a), -1.08 + 0.08 * (i % 3)
        tube([(x * 0.85, y * 0.85, -1.45), (x, y, z)], 0.009, greens[2], seg=4, res=0)
        petal = M(("#ffffff", "#f6c1cf", "#ffe08a")[i % 3], 0.6)
        with group() as flower:
            for k in range(7):
                b = TAU * k / 7
                ball(0.03, petal, (0.045 * math.cos(b), 0.045 * math.sin(b), 0), (1.25, 0.8, 0.35), (0, 0, math.degrees(b)), seg=7)
            ball(0.026, M("#f2b21b", 0.7), (0, 0, 0.008), (1, 1, 0.6), seg=8)
        move(flower.parts, rot=(-48, 0, 0) if y < 0.05 else (-20, 0, 0))
        move(flower.parts, at=(x, y, z))
    return [merge("mailbox")]


def typewriter():
    shell, trim = M("#2c6f73", 0.3), M("#1d4a4d", 0.4)
    from lib import ellipse, loft
    loft([
        [(x, y, 0) for x, y in round_rect(1.7, 1.45, 0.22, 4)],
        [(x, y, 0.16) for x, y in round_rect(1.72, 1.47, 0.22, 4)],
        [(x * 0.96, y * 0.95 + 0.02, 0.3 + (0.5 if y > 0 else 0.0)) for x, y in round_rect(1.7, 1.45, 0.22, 4)],
        [(x * 0.84, y * 0.8 + 0.04, 0.33 + (0.58 if y > 0 else 0.0)) for x, y in round_rect(1.7, 1.45, 0.22, 4)],
    ], shell, at=(0, 0, -0.55), smooth=42)
    for row in range(4):
        for i in range(10 - row % 2):
            x = -0.61 + i * 0.136 + (row % 2) * 0.068
            y, z = -0.6 + row * 0.15, -0.2 + row * 0.085
            cyl(0.016, 0.12, STEEL, at=(x, y, z - 0.05), seg=6)
            cyl(0.056, 0.035, M("#f4eede", 0.4), at=(x, y, z + 0.02), rot=(18, 0, 0), bev=0.012, seg=14)
    box((0.72, 0.08, 0.05), M("#f4eede", 0.4), at=(0, -0.71, -0.25), r=0.02)
    lathe([(0.24 + 0.02 * (k % 2), 0.04 * (k // 2) * 0) for k in range(2)], STEEL, 24, at=(0, 0.1, 0.32))
    for i in range(15):
        a = math.radians(-160 + i * 10)
        tube([(0.12 * math.cos(a), 0.1 + 0.0, 0.32 + 0.02), (0.34 * math.cos(a), 0.02 + 0.2 * math.sin(a), 0.38)], 0.011, STEEL, seg=4, res=0)
    cyl(0.14, 1.72, BLACK, at=(0, 0.34, 0.52), rot=(0, 90, 0), bev=0.02, seg=24)
    for s in (-1, 1):
        cyl(0.17, 0.09, trim, at=(s * 0.93, 0.34, 0.52), rot=(0, 90, 0), bev=0.03, seg=20)
    tube([(-0.86, 0.3, 0.6), (-1.0, 0.05, 0.72), (-1.02, -0.12, 0.72)], 0.024, STEEL, seg=8)
    paper = M("#fbf9f2", 0.85)
    sheet = [[(-0.55, 0.36 + 0.1 * math.sin(t * 2.2), 0.55 + t * 1.05), (0.55, 0.36 + 0.1 * math.sin(t * 2.2), 0.55 + t * 1.05), (0.55, 0.375 + 0.1 * math.sin(t * 2.2), 0.55 + t * 1.05), (-0.55, 0.375 + 0.1 * math.sin(t * 2.2), 0.55 + t * 1.05)] for t in [i / 8 for i in range(9)]]
    loft(sheet, paper, smooth=60)
    for i in range(6):
        t = 0.28 + i * 0.11
        w = (0.5, 0.82, 0.76, 0.84, 0.6, 0.3)[5 - i]
        box((w, 0.008, 0.03), M("#33363b", 0.7), at=(-0.42 + w / 2, 0.352 + 0.1 * math.sin(t * 2.2), 0.55 + t * 1.05), rot=(-10, 0, 0))
    for s in (-1, 1):
        cyl(0.15, 0.03, BLACK, at=(s * 0.45, 0.1, 0.39), bev=0.01, seg=20)
    return [merge("typewriter")]


def branches():
    """A commit graph: three branches and their merges."""
    main, feature, fix = M("#f2b21b", 0.3), M("#3d8bd9", 0.3), M("#3fae6b", 0.3)
    tube([(0, 0, -1.4), (0, 0, 1.4)], 0.06, main, seg=12, res=0)
    tube([(0, 0, -0.95), (0.02, 0, -0.75), (0.6, -0.1, -0.5), (0.66, -0.1, -0.2), (0.66, -0.1, 0.4), (0.58, -0.08, 0.7), (0.05, 0, 0.92), (0, 0, 1.05)], 0.055, feature, seg=12, res=6)
    tube([(0, 0, -0.4), (-0.02, 0, -0.25), (-0.55, 0.1, 0.0), (-0.62, 0.1, 0.25), (-0.62, 0.1, 0.9)], 0.055, fix, seg=12, res=6)
    for z in (-1.4, -0.95, -0.4, 0.3, 1.05, 1.45):
        ball(0.17, main, (0, 0, z), seg=22)
        torus(0.17, 0.03, STEEL, at=(0, 0, z), rot=(90, 0, 0), seg=24, rseg=6)
    for z in (-0.25, 0.32):
        ball(0.16, feature, (0.66, -0.1, z), seg=22)
        torus(0.16, 0.03, STEEL, at=(0.66, -0.1, z), rot=(90, 0, 0), seg=24, rseg=6)
    for z in (0.3, 0.9):
        ball(0.16, fix, (-0.62, 0.1, z), seg=22)
        torus(0.16, 0.03, STEEL, at=(-0.62, 0.1, z), rot=(90, 0, 0), seg=24, rseg=6)
    lathe([(0, -1.72), (0.5, -1.72), (0.52, -1.66), (0.46, -1.58), (0, -1.58)], WOOD, 32)
    return [merge("branches", longest=0.12)]


ALL = [trophy, toolbox, diploma, mailbox, typewriter, branches]
