"""One model per file in src/content/projects; the function name is the slug
with dashes as underscores. Models face -Y and are normalized on export."""

import math
import random

from lib import (
    M, TAU, ball, blend, box, catmull, cyl, ellipse, group, lathe, loft, modify,
    move, roughen, round_rect, slab, text, torus, tube,
)

STEEL = M("#c9ced4", 0.25, 1)
DARK_STEEL = M("#5c6269", 0.4, 1)
GOLD = M("#e8b23a", 0.22, 1)
BRASS = M("#c79a4b", 0.35, 1)
BLACK = M("#17181b", 0.5)
RUBBER = M("#24262a", 0.85)
WHITE = M("#f2f1ec", 0.5)
WOOD = M("#a8713f", 0.6)
WOOD_DARK = M("#6d4326", 0.6)
WOOD_LIGHT = M("#d2a571", 0.6)


def axum_codec():
    """A hub taking three different plugs in and one signal out."""
    shell = M("#3b4350", 0.4, 1)
    box((1.5, 0.62, 0.95), shell, r=0.14, seg=4)
    box((1.3, 0.05, 0.72), M("#1c2027", 0.35), at=(0, -0.31, 0), r=0.02)
    for i, c in enumerate(("#ff6b3d", "#ffd23f", "#3ddc97")):
        x = -0.42 + i * 0.42
        box((0.26, 0.05, 0.09), M(c, emit=1.6), at=(x, -0.335, 0.2), r=0.02)
        for k in range(3):
            box((0.26, 0.03, 0.035), M("#4d5665", 0.5), at=(x, -0.335, 0.03 - k * 0.09), r=0.01)
    for i in range(7):
        box((0.06, 0.5, 0.05), M("#2a303a", 0.5), at=(-0.45 + i * 0.15, 0, 0.475), r=0.01)

    def lead(points, color, head):
        tube(points, 0.055, M(color, 0.6), seg=10, res=6)
        end = points[-1]
        with group() as g:
            head()
        move(g.parts, at=end)

    def usb_a():
        box((0.3, 0.16, 0.36), M("#1d2126", 0.5), at=(0, 0, 0.12), r=0.04)
        box((0.24, 0.1, 0.3), STEEL, at=(0, 0, 0.42), r=0.015)
        box((0.18, 0.03, 0.24), M("#2f7fe0", 0.5), at=(0, -0.045, 0.45))

    def round_plug():
        cyl(0.15, 0.34, M("#1d2126", 0.5), at=(0, 0, 0.12), bev=0.04)
        cyl(0.125, 0.24, STEEL, at=(0, 0, 0.4), bev=0.02)
        for k in range(5):
            a = math.pi * k / 4
            cyl(0.018, 0.1, GOLD, at=(math.cos(a) * 0.07, math.sin(a) * 0.07 - 0.03, 0.55), seg=8)

    def usb_c():
        box((0.22, 0.13, 0.34), WHITE, at=(0, 0, 0.12), r=0.055, seg=3)
        box((0.17, 0.07, 0.2), STEEL, at=(0, 0, 0.38), r=0.034, seg=3)

    lead([(-0.5, 0, 0.45), (-0.55, 0, 0.8), (-0.95, -0.1, 0.95), (-0.98, -0.1, 1.25)], "#ff6b3d", usb_a)
    lead([(0, 0, 0.45), (0.02, 0, 0.85), (0, -0.05, 1.2), (0, -0.05, 1.5)], "#ffd23f", round_plug)
    lead([(0.5, 0, 0.45), (0.55, 0, 0.8), (0.92, -0.1, 0.95), (0.95, -0.1, 1.25)], "#3ddc97", usb_c)
    tube([(0, 0, -0.45), (0, 0, -0.8), (0.35, -0.1, -1.0), (0.8, -0.2, -0.95), (1.15, -0.2, -0.7)], 0.09, M("#e9ecef", 0.5), seg=12, res=6)
    cyl(0.17, 0.3, M("#1d2126", 0.5), at=(1.22, -0.2, -0.62), rot=(0, 45, 0), bev=0.04)
    cyl(0.12, 0.22, STEEL, at=(1.38, -0.2, -0.46), rot=(0, 45, 0), bev=0.02)
    for s in (-1, 1):
        for z in (-0.3, 0.3):
            cyl(0.035, 0.03, STEEL, at=(s * 0.67, -0.315, z), rot=(90, 0, 0), seg=10)


def baerscript():
    """A sitting teddy bear."""
    fur, light = M("#9a6238", 0.95), M("#d9b183", 0.95)

    def plush(r, mat, at, scale=(1, 1, 1), seg=26, rot=(0, 0, 0)):
        return roughen(ball(r, mat, at, scale, rot, seg=seg), 0.035, 9)

    plush(0.72, fur, (0, 0, -0.15), (1, 0.88, 1.08), 30)
    plush(0.5, light, (0, -0.27, -0.2), (0.9, 0.82, 1.05))
    plush(0.6, fur, (0, -0.05, 0.95), (1.06, 0.95, 0.95), 30)
    plush(0.27, light, (0, -0.52, 0.82), (1.1, 0.9, 0.85))
    for s in (-1, 1):
        plush(0.22, fur, (s * 0.46, 0, 1.42), (1, 0.6, 1), 18)
        plush(0.14, light, (s * 0.46, -0.1, 1.42), (1, 0.45, 1), 14)
        plush(0.25, fur, (s * 0.72, -0.22, 0.12), (0.8, 0.85, 1.75), 20, (18, s * -32, 0))
        plush(0.32, fur, (s * 0.48, -0.55, -0.72), (0.9, 1.45, 0.9), 22, (0, 0, s * 16))
        ball(0.22, light, (s * 0.585, -1.0, -0.7), (1, 0.16, 1.05), (0, 0, s * 16), seg=18)
        ball(0.062, M("#120c08", 0.12), (s * 0.2, -0.575, 1.07), seg=14)
        for k in range(3):
            a = math.radians(50 + 40 * k)
            ball(0.055, light, (s * 0.585 + math.cos(a) * 0.16, -1.03, -0.66 + math.sin(a) * 0.23), (1, 0.4, 1), seg=8)
    ball(0.1, M("#1b110b", 0.25), (0, -0.755, 0.93), (1.25, 0.7, 0.85), seg=14)
    tube([(0, -0.78, 0.86), (0, -0.775, 0.76), (-0.09, -0.75, 0.7)], 0.014, BLACK, seg=5)
    tube([(0, -0.775, 0.76), (0.09, -0.75, 0.7)], 0.014, BLACK, seg=5)
    red = M("#c9302c", 0.6)
    for s in (-1, 1):
        roughen(ball(0.2, red, (s * 0.2, -0.56, 0.47), (1, 0.45, 0.7), (0, s * 14, 0), seg=14), 0.03, 8)
    ball(0.08, M("#a32320", 0.6), (0, -0.63, 0.47), seg=10)


def basket():
    """A woven willow basket of groceries."""
    willow, dark = M("#c08a4e", 0.75), M("#94632f", 0.75)
    stakes, rows = 22, 11

    def radius(z):
        return 0.72 + 0.3 * ((z + 0.55) / 1.1) ** 0.8

    lathe([(0, -0.56), (0.7, -0.56), (0.72, -0.5), (0, -0.5)], dark, 28)
    for i in range(stakes):
        a = TAU * i / stakes
        tube([(radius(z) * math.cos(a), radius(z) * math.sin(a), z) for z in (-0.55, -0.2, 0.2, 0.55)], 0.026, dark, seg=5, res=2)
    for row in range(rows):
        z = -0.5 + row * 0.1
        points = []
        for i in range(stakes * 2):
            wave = math.cos(math.pi * i / 2 + math.pi * (row % 2) + math.pi / 4) * 1.41
            rr = radius(z) + 0.034 * (wave if i % 2 == 0 else 0)
            a = TAU * i / (stakes * 2)
            points.append((rr * math.cos(a), rr * math.sin(a), z))
        tube(points, 0.052, willow, seg=5, cyclic=True, res=1, jitter=0.35)
    for phase in (0, math.pi):
        n = 72
        tube([
            ((1.03 + 0.045 * math.cos(i * TAU / 6 + phase)) * math.cos(TAU * i / n),
             (1.03 + 0.045 * math.cos(i * TAU / 6 + phase)) * math.sin(TAU * i / n),
             0.6 + 0.045 * math.sin(i * TAU / 6 + phase))
            for i in range(n)
        ], 0.05, willow, seg=5, cyclic=True, res=0)
        n = 48
        tube([
            ((1.0 + 0.04 * math.cos(i + phase)) * math.cos(math.pi * i / n),
             0.04 * math.sin(i + phase),
             0.5 + (1.05 + 0.04 * math.cos(i + phase)) * math.sin(math.pi * i / n))
            for i in range(n + 1)
        ], 0.045, willow, seg=5, res=0)
    # Groceries
    crust = M("#cf8f45", 0.7)
    for k, (x, tilt) in enumerate(((-0.42, -24), (-0.18, -12))):
        roughen(ball(0.17, crust, (x, 0.22, 0.95), (1, 1, 4.0), (8, tilt, 0), seg=16, rings=18), 0.03, 6)
        for j in range(4):
            box((0.2, 0.02, 0.05), M("#f0d5a0", 0.8), at=(x - 0.13 + tilt * -0.0004 - (0.8 + j * 0.17 - 0.95) * math.tan(math.radians(-tilt)) * 1.0 + 0.13, 0.05, 0.85 + j * 0.17), rot=(0, tilt + 28, 0), r=0.008)
    for x, y, z, c in ((0.42, -0.3, 0.72, "#c8261f"), (0.05, -0.5, 0.7, "#d63a22"), (0.62, 0.12, 0.7, "#7fae2f"), (0.25, 0.05, 0.86, "#c8261f")):
        lathe([(0, -0.19), (0.09, -0.2), (0.19, -0.1), (0.225, 0.03), (0.18, 0.15), (0.08, 0.18), (0, 0.13)], M(c, 0.3), 18, at=(x, y, z), smooth=180)
        tube([(x, y, z + 0.13), (x + 0.02, y, z + 0.24)], 0.012, WOOD_DARK, seg=5, res=1)
    for i in range(7):
        a = i * 0.9
        ball(0.2, M("#4f8f3a", 0.8), (0.32 + math.cos(a) * 0.14, 0.45 + math.sin(a) * 0.12, 0.82 + (i % 3) * 0.08), (1, 0.35, 1), (random.uniform(-50, 50), random.uniform(-50, 50), i * 50), seg=8, jitter=0.4)


def _coin(r, h, at=(0, 0, 0), rot=(0, 0, 0), symbol=True):
    with group() as g:
        outline = []
        n = 72
        for i in range(n * 2):
            rr = r * (1.0 if i % 2 else 0.982)
            outline.append((rr * math.cos(TAU * i / (n * 2)), rr * math.sin(TAU * i / (n * 2))))
        slab(outline if symbol else outline[::4], h, GOLD, bev=0.0, smooth=25)
        for s in (-1, 1):
            torus(r * 0.9, h * 0.18, GOLD, at=(0, 0, s * h / 2), seg=40 if symbol else 20, rseg=6)
        if symbol:
            text("B", r * 1.35, h * 0.35, M("#f6cf63", 0.25, 1), at=(0.02, 0, h / 2), rot=(0, 0, 0), bev=0.012)
            for x in (-0.13, 0.08):
                for y in (-0.52, 0.52):
                    box((0.08 * r, 0.2 * r, h * 0.35), M("#f6cf63", 0.25, 1), at=(x * r, y * r, h / 2), r=0.01)
    return move(g.parts, at=at, rot=rot)


def bitcoin_miner():
    """A pickaxe leaning over a struck gold coin."""
    _coin(0.78, 0.16, at=(0, -0.12, 0), rot=(84, 0, -10))
    with group() as pick:
        loft([ellipse(0.055 + 0.02 * abs(t - 0.45), 0.075 + 0.03 * abs(t - 0.4), -1.35 + 2.55 * t, 12) for t in [i / 10 for i in range(11)]], M("#b27a45", 0.55))
        for z in (-1.2, -1.1, -1.0, -0.9):
            torus(0.07, 0.022, M("#3a2a1e", 0.8), at=(0, 0, z), seg=14, rseg=6)
        rings = []
        for i in range(17):
            t = i / 16 * 2 - 1
            w = 0.115 * (1 - abs(t) ** 2.2) + 0.012
            x, z = t * 0.98, 1.1 - 0.42 * t * t
            slope = -0.84 * t
            rings.append([
                (x + slope * -w * sz * 0.6, sy * w * 0.75, z + w * sz)
                for sy, sz in ((-1, -0.7), (-1, 0.7), (-0.7, 1), (0.7, 1), (1, 0.7), (1, -0.7), (0.7, -1), (-0.7, -1))
            ])
        loft(rings, M("#8d959e", 0.35, 1), smooth=35)
        box((0.24, 0.24, 0.3), DARK_STEEL, at=(0, 0, 1.08), r=0.04)
    move(pick.parts, at=(0.05, 0.32, 0.12), rot=(0, 38, 0))
    for x, y, n in ((-0.75, -0.25, 4), (0.72, -0.35, 3), (0.42, -0.75, 1)):
        for i in range(n):
            _coin(0.27, 0.085, at=(x + random.uniform(-0.02, 0.02), y + random.uniform(-0.02, 0.02), -0.8 + i * 0.09), symbol=False)
    rock = M("#5b5f68", 0.9)
    for x, y, s in ((-0.2, 0.25, 0.5), (0.55, 0.3, 0.42), (-0.8, 0.35, 0.36), (0.1, -0.35, 0.2)):
        roughen(ball(s, rock, (x, y, -0.85 + s * 0.2), (1.2, 1, 0.7), seg=10, jitter=0.3), s * 0.5, 2.6 / s, seed=x)
    for x, y, z in ((-0.35, -0.1, -0.62), (0.75, 0.12, -0.65), (-0.95, 0.12, -0.7)):
        ball(0.07, GOLD, (x, y, z), seg=6)


def bronify():
    """A basketball wearing headphones."""
    ball(0.9, M("#d9692b", 0.75), seg=44, rings=28)
    seam = M("#1d1512", 0.7)

    def on_ball(points):
        return [tuple(c * 0.898 / math.sqrt(sum(x * x for x in p)) for c in p) for p in points]

    ring = [(math.cos(TAU * i / 40), math.sin(TAU * i / 40), 0) for i in range(40)]
    tube(on_ball(ring), 0.017, seam, seg=6, cyclic=True, res=0, rot=(12, 0, 0))
    tube(on_ball(ring), 0.017, seam, seg=6, cyclic=True, res=0, rot=(90, 0, 18))
    for s in (-1, 1):
        curve = [(s * (0.62 + 0.28 * math.cos(2 * TAU * i / 40)), math.sin(TAU * i / 40) * 0.95, math.cos(TAU * i / 40) * 0.95) for i in range(40)]
        tube(on_ball(curve), 0.017, seam, seg=6, cyclic=True, res=0, rot=(12, 0, 18))
    white, purple = M("#f4f4f2", 0.35), M("#552583", 0.45)
    band = [(math.cos(math.pi * i / 24) * 1.1, 0, math.sin(math.pi * i / 24) * 1.12) for i in range(25)]
    tube(band, 0.09, white, seg=10, res=0, flat=0.45, rot=(0, 0, 0))
    tube([(x * 0.93, y, z * 0.94) for x, y, z in band[5:20]], 0.085, purple, seg=8, res=0, flat=0.6)
    for s in (-1, 1):
        with group() as cup:
            cyl(0.4, 0.2, white, rot=(0, 90, 0), bev=0.08, bseg=4, seg=32)
            cyl(0.27, 0.03, GOLD, at=(s * 0.11, 0, 0), rot=(0, 90, 0), bev=0.01)
            torus(0.29, 0.12, purple, at=(-s * 0.13, 0, 0), rot=(0, 90, 0), seg=28, rseg=10)
        move(cup.parts, at=(s * 1.1, 0, -0.05), scale=(1, 0.95, 1.12))
        box((0.07, 0.14, 0.36), STEEL, at=(s * 1.13, 0, 0.32), r=0.03)
    for i in range(3):
        cyl(0.02, 0.012, BLACK, at=(1.235, -0.12 + i * 0.12, -0.05), rot=(0, 90, 0), seg=8)


def crave():
    """A bowl of ramen."""
    glaze, red = M("#1f2430", 0.3), M("#b8322a", 0.35)
    lathe([(0, -0.62), (0.42, -0.62), (0.44, -0.55), (0.4, -0.48), (0.62, -0.38), (0.9, -0.08), (1.05, 0.3), (1.08, 0.33), (1.05, 0.35), (1.0, 0.33)], glaze, 40)
    lathe([(1.0, 0.33), (0.94, 0.12), (0.86, -0.05)], M("#efe6d6", 0.3), 40)
    lathe([(1.018, 0.2), (1.04, 0.22), (1.062, 0.29), (1.045, 0.3)], red, 40)
    lathe([(0, 0.13), (0.6, 0.13), (0.95, 0.12)], M("#c9813a", 0.2), 36)
    noodle = M("#efc979", 0.45)
    for k in range(16):
        a, r = k * 0.62, 0.12 + (k % 5) * 0.12
        cx, cy = -0.12 + 0.3 * math.cos(a), 0.12 + 0.28 * math.sin(a)
        tube([
            (cx + (r + 0.05) * math.cos(a + t * 1.1), cy + (r + 0.03) * math.sin(a + t * 1.1), 0.15 + 0.06 * math.sin(t * 2.1 + k) + (k % 4) * 0.02)
            for t in range(6)
        ], 0.034, noodle, seg=6, res=4, jitter=0.12)
    for x, y, turn in ((0.42, -0.36, 20), (0.08, -0.58, -15)):
        with group() as egg:
            lathe([(0, 0), (0.25, 0), (0.262, -0.02), (0.22, -0.13), (0.12, -0.2), (0, -0.22)], M("#f3e3c8", 0.4), 24)
            lathe([(0, 0.035), (0.08, 0.03), (0.145, 0.004)], M("#f09a1c", 0.25), 20, smooth=180)
        move(egg.parts, at=(x, y, 0.3), rot=(16, 0, turn), scale=(1, 1.28, 1))
    for x, y, turn in ((-0.62, -0.3, 12), (-0.42, -0.5, -20)):
        with group() as cake:
            outline = []
            for i in range(48):
                rr = 0.2 + 0.016 * math.cos(12 * TAU * i / 48)
                outline.append((rr * math.cos(TAU * i / 48), rr * math.sin(TAU * i / 48)))
            slab(outline, 0.06, M("#fbf7f2", 0.5), bev=0.012, seg=1)
            tube([(0.012 * t * math.cos(t * 0.75), 0.012 * t * math.sin(t * 0.75), 0.034) for t in range(1, 13)], 0.017, M("#ee6f92", 0.5), seg=5, res=3)
        move(cake.parts, at=(x, y, 0.26), rot=(22, -14, turn))
    for i, (x, turn) in enumerate(((0.52, -18), (0.74, -28))):
        box((0.4, 0.018, 0.62), M("#1c2b20", 0.6), at=(x, 0.46 - i * 0.12, 0.42), rot=(-14, 6, turn), r=0.006)
    pork = M("#c98a63", 0.5)
    with group() as slice_:
        roughen(cyl(0.34, 0.07, pork, bev=0.03, seg=24), 0.03, 4)
        torus(0.31, 0.035, M("#7b4326", 0.5), seg=24, rseg=6)
        torus(0.16, 0.025, M("#f1d5bd", 0.5), at=(0.03, 0, 0.03), seg=18, rseg=5, arc=250)
    move(slice_.parts, at=(-0.45, 0.4, 0.3), rot=(-14, 14, 0))
    for i in range(16):
        a, r = i * 2.4, 0.1 + 0.032 * i
        torus(0.042, 0.016, M("#6fb23c", 0.5), at=(0.05 + r * math.cos(a) * 0.9, -0.05 + r * math.sin(a) * 0.8, 0.3 + 0.02 * (i % 3)), rot=(random.uniform(-35, 35), random.uniform(-35, 35), 0), seg=9, rseg=5, jitter=0.4)
    for s in (0, 1):
        tube([(1.25, -0.95 + s * 0.16, 0.42), (-0.7, 0.95 + s * 0.1, 0.44)], lambda t: 0.042 - 0.018 * t, red if s else M("#a82a23", 0.35), seg=8, res=2)


def grill():
    """A kettle barbecue with the lid open."""
    enamel = M("#b3271f", 0.22)
    bowl = [(0.09, -0.62), (0.35, -0.56), (0.62, -0.38), (0.78, -0.1), (0.8, 0.0), (0.83, 0.02), (0.8, 0.04), (0.75, 0.0)]
    lathe([(0, -0.62), *bowl], enamel, 40)
    lathe([(0.75, 0.0), (0.7, -0.15), (0.45, -0.38), (0, -0.45)], M("#2a2421", 0.8), 32)
    with group() as lid:
        lathe([(0.8, 0), (0.83, 0.02), (0.81, 0.06), (0.74, 0.28), (0.5, 0.47), (0.2, 0.55), (0, 0.565)], enamel, 40)
        lathe([(0.78, 0.01), (0.7, 0.27), (0.45, 0.44), (0, 0.52)], M("#33302e", 0.6), 32)
        tube([(-0.17, 0, 0.55), (-0.15, 0, 0.7), (0.15, 0, 0.7), (0.17, 0, 0.55)], 0.025, STEEL, seg=8)
        cyl(0.045, 0.28, WOOD, at=(0, 0, 0.71), rot=(0, 90, 0), bev=0.015, seg=12)
        cyl(0.09, 0.02, STEEL, at=(0.35, 0, 0.54), rot=(0, 24, 0), seg=16)
    move(lid.parts, at=(0, 0.72, 0.3), rot=(-68, 0, 0))
    for s in (-1, 1):
        box((0.04, 0.12, 0.42), STEEL, at=(s * 0.25, 0.8, 0.12), r=0.01)
    torus(0.75, 0.014, STEEL, at=(0, 0, 0.02), seg=40, rseg=5)
    for i in range(15):
        x = -0.7 + i * 0.1
        half = math.sqrt(max(0.75 ** 2 - x * x, 0))
        tube([(x, -half, 0.02), (x, half, 0.02)], 0.011, STEEL, seg=5, res=0)
    for i in range(26):
        a, r = i * 2.4, 0.12 * math.sqrt(i)
        hot = i % 3 == 0
        ball(0.09, M("#ff6a1f", emit=2.2) if hot else M("#2c2927", 0.95), (r * math.cos(a), r * math.sin(a), -0.24 + random.uniform(-0.03, 0.03)), (1, 0.8, 0.7), (0, 0, i * 40), seg=7)
    for i, x in enumerate((-0.42, -0.24, -0.06)):
        tube([(x, -0.3, 0.1), (x + 0.03, -0.02, 0.105), (x, 0.26, 0.1)], lambda t: 0.066 * min(1, 0.55 + 6 * min(t, 1 - t)), M("#9c4522", 0.35), seg=10, res=6)
        for k in range(4):
            box((0.1, 0.02, 0.01), M("#3a1b10", 0.7), at=(x + 0.015, -0.2 + k * 0.13, 0.166), rot=(0, 0, 25))
    with group() as steak:
        outline = [(0.3 * math.cos(a) * (1 + 0.18 * math.cos(2 * a + 0.6)), 0.24 * math.sin(a) * (1 + 0.2 * math.sin(a))) for a in [TAU * i / 26 for i in range(26)]]
        slab(outline, 0.09, M("#6e3420", 0.5), bev=0.03)
        for k in range(4):
            box((0.4 - abs(k - 1.5) * 0.08, 0.025, 0.012), M("#24110b", 0.8), at=(0, -0.13 + k * 0.09, 0.046), rot=(0, 0, 8))
    move(steak.parts, at=(0.36, -0.12, 0.09), rot=(0, 0, 70))
    for k in range(3):
        a = math.radians(-90 + 120 * k)
        tube([(0.5 * math.cos(a), 0.5 * math.sin(a), -0.45), (0.78 * math.cos(a), 0.78 * math.sin(a), -1.5)], 0.032, STEEL, seg=8, res=0)
        if k:
            cyl(0.17, 0.09, RUBBER, at=(0.8 * math.cos(a) * 1.05, 0.78 * math.sin(a), -1.45), rot=(0, 90, 0), bev=0.03, seg=20)
            cyl(0.09, 0.1, STEEL, at=(0.8 * math.cos(a) * 1.05, 0.78 * math.sin(a), -1.45), rot=(0, 90, 0), bev=0.02, seg=14)
        else:
            ball(0.045, RUBBER, (0.78 * math.cos(a), 0.78 * math.sin(a), -1.52), seg=8)
    lathe([(0, -1.08), (0.36, -1.08), (0.42, -1.0), (0.4, -1.0), (0.34, -1.05), (0, -1.05)], STEEL, 28)
    tube([(-0.78, -0.12, -0.02), (-0.98, -0.12, 0.0), (-0.98, 0.12, 0.0), (-0.78, 0.12, -0.02)], 0.025, STEEL, seg=8)
    cyl(0.045, 0.24, WOOD, at=(-1.0, 0, 0), rot=(90, 0, 0), bev=0.015, seg=12)


def ira():
    """A game controller."""
    shell = M("#e9ebee", 0.45)
    raw = [box((1.35, 0.8, 0.34), shell, at=(0, 0.1, 0), r=0.16, seg=4)]
    for s in (-1, 1):
        raw.append(ball(0.5, shell, (s * 0.66, 0.08, 0), (1, 0.98, 0.46), seg=28))
        raw.append(ball(0.27, shell, (s * 0.86, -0.5, -0.07), (0.92, 1.85, 0.85), (0, 0, s * 16), seg=24))
    blend(raw, shell, voxel=0.036, faces=5200, smooth_steps=9)
    dark = M("#22252b", 0.55)
    for x, y in ((-0.34, -0.22), (0.34, -0.22)):
        cyl(0.21, 0.05, dark, at=(x, y, 0.15), bev=0.02)
        torus(0.2, 0.014, M("#5b8def", emit=1.2), at=(x, y, 0.175), seg=28, rseg=5)
        cyl(0.075, 0.16, dark, at=(x, y, 0.22), seg=16)
        lathe([(0, 0.02), (0.08, 0.025), (0.12, 0.05), (0.155, 0.045), (0.165, 0.01), (0.15, -0.03), (0, -0.04)], dark, 26, at=(x, y, 0.31))
    for size in ((0.4, 0.13, 0.08), (0.13, 0.4, 0.08)):
        box(size, dark, at=(-0.72, 0.2, 0.23), r=0.025)
    cyl(0.27, 0.03, M("#cfd3d8", 0.5), at=(-0.72, 0.2, 0.2), bev=0.01)
    for dx, dy, c in ((0, -0.15, "#46b35a"), (0.15, 0, "#e04b43"), (-0.15, 0, "#3f7fe0"), (0, 0.15, "#f0b429")):
        cyl(0.075, 0.09, M(c, 0.2), at=(0.72 + dx, 0.2 + dy, 0.235), bev=0.03, bseg=3, seg=20)
    cyl(0.1, 0.05, M("#5b8def", emit=1.2), at=(0, 0.22, 0.17), bev=0.015, seg=24)
    torus(0.115, 0.02, STEEL, at=(0, 0.22, 0.175), seg=24, rseg=6)
    for s in (-1, 1):
        cyl(0.035, 0.05, dark, at=(s * 0.21, 0.12, 0.18), seg=12, bev=0.01)
        box((0.46, 0.16, 0.14), dark, at=(s * 0.68, 0.52, 0.05), rot=(0, 0, s * -10), r=0.06, seg=3)
        box((0.32, 0.26, 0.2), dark, at=(s * 0.7, 0.5, -0.12), rot=(-20, 0, s * -10), r=0.08, seg=3)
    for i in range(4):
        for j in range(3):
            cyl(0.013, 0.01, dark, at=(-0.075 + i * 0.05, -0.15 + j * 0.05, 0.172), seg=6)
    _face_up(-52)


def _face_up(angle):
    """Tilts everything so far, laid flat facing +Z, towards the camera (-Y)."""
    from lib import parts

    move(parts[:], rot=(-angle, 0, 0))


def jai():
    """Jacket: a varsity jacket on a hanger."""
    wool, leather, rib, stripe = M("#1f3a68", 0.95), M("#efe3cb", 0.5), M("#17294a", 0.9), M("#f1c84b", 0.8)
    sections = [
        (-0.95, 0.62, 0.3), (-0.8, 0.68, 0.34), (-0.4, 0.69, 0.33), (0.1, 0.71, 0.32),
        (0.45, 0.74, 0.3), (0.68, 0.72, 0.27), (0.8, 0.58, 0.24), (0.88, 0.38, 0.21), (0.94, 0.25, 0.18),
    ]
    dense = []
    for (z0, x0, y0), (z1, x1, y1) in zip(sections, sections[1:]):
        for k in range(4):
            t = k / 4
            dense.append((z0 + (z1 - z0) * t, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
    dense.append(sections[-1])
    body = loft([ellipse(x, y, z, 44, 2.5) for z, x, y in dense], wool, smooth=180)
    roughen(body, 0.075, 2.6, (1, 1, 0.45))

    def ribbed(z0, z1, rx, ry, mats, count=56, at=(0, 0, 0), rot=(0, 0, 0)):
        with group() as g:
            n = len(mats)
            for i, mat in enumerate(mats):
                a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
                def ring(z):
                    return [(x * (1 + 0.03 * (k % 2)), y * (1 + 0.03 * (k % 2)), z) for k, (x, y, _) in enumerate(ellipse(rx, ry, 0, count, 2.3))]
                loft([ring(a), ring(b)], mat, smooth=80)
        return move(g.parts, at=at, rot=rot)

    ribbed(-1.12, -0.9, 0.63, 0.31, [rib, stripe, rib, stripe, rib])
    for s in (-1, 1):
        path = [(s * 0.55, 0, 0.62), (s * 0.82, -0.02, 0.38), (s * 0.98, -0.06, -0.05), (s * 1.02, -0.14, -0.5), (s * 1.0, -0.2, -0.72)]
        sleeve = tube(path, lambda t: 0.25 - 0.08 * t, leather, seg=20, res=7, smooth=180)
        roughen(sleeve, 0.09, 3.4, (1, 1, 1.5), seed=s)
        ribbed(-0.16, 0.03, 0.14, 0.14, [rib, stripe, rib], 28, at=(s * 0.995, -0.215, -0.76), rot=(-14, s * -3, 0))
        tube([(s * 0.43, -0.29, -0.62), (s * 0.55, -0.27, -0.28)], 0.03, leather, seg=6, res=0, flat=0.6)
    # Collar, open at the front
    tube([(0.13, -0.25, 0.82), (0.26, -0.1, 0.95), (0.2, 0.13, 1.03), (0, 0.18, 1.05), (-0.2, 0.13, 1.03), (-0.26, -0.1, 0.95), (-0.13, -0.25, 0.82)], 0.08, rib, seg=10, res=5)
    lathe([(0, 0.94), (0.24, 0.955)], M("#c9a55a", 0.7), 20)
    tube([(0, -0.31, 0.8), (0, -0.345, 0.45), (0, -0.365, 0), (0, -0.37, -0.45), (0, -0.33, -0.92)], 0.045, rib, seg=8, flat=0.5, res=4)
    for i in range(6):
        z = 0.62 - i * 0.29
        cyl(0.045, 0.03, STEEL, at=(0, -0.385 + 0.03 * abs(z) ** 2, z), rot=(90, 0, 0), bev=0.012, seg=14)
    text("J", 0.55, 0.05, stripe, at=(0.36, -0.355, 0.32), bev=0.018, rot=(90, 0, 6))
    text("J", 0.5, 0.05, leather, at=(0.36, -0.385, 0.32), bev=0.002, rot=(90, 0, 6))
    tube([(0, 0, 0.95), (0, 0, 1.18), (0.12, 0, 1.28), (0.05, 0, 1.42), (-0.08, 0, 1.36)], 0.022, STEEL, seg=8, res=6)


def jukebox_music_client():
    """An arched jukebox."""
    def arch(w, h, seg=20):
        r = w / 2
        return [(-r, -h / 2), (r, -h / 2)] + [(r * math.cos(math.pi * i / seg), h / 2 - r + r * math.sin(math.pi * i / seg)) for i in range(seg + 1)]

    walnut = M("#6b2f1c", 0.35)
    slab(arch(1.5, 2.3), 0.75, walnut, bev=0.05, rot=(90, 0, 0))
    slab(arch(1.32, 2.1), 0.1, M("#2a1a14", 0.4), bev=0.03, at=(0, -0.38, 0), rot=(90, 0, 0))

    def hoop(w, h, r, mat, y):
        half = w / 2
        points = [(-half, y, -h / 2)] + [(-half, y, -h / 2 + (h - half) * k / 4) for k in range(1, 4)]
        points += [(-half * math.cos(math.pi * i / 20), y, h / 2 - half + half * math.sin(math.pi * i / 20)) for i in range(21)]
        points += [(half, y, -h / 2 + (h - half) * k / 4) for k in (3, 2, 1, 0)]
        tube(points, r, mat, seg=8, res=0)

    hoop(1.4, 2.16, 0.045, STEEL, -0.4)
    hoop(1.26, 2.02, 0.055, M("#ff7a1a", emit=1.5), -0.42)
    hoop(1.13, 1.9, 0.035, STEEL, -0.43)
    hoop(1.03, 1.8, 0.045, M("#ffd35a", emit=1.4), -0.42)
    hoop(0.94, 1.7, 0.02, STEEL, -0.43)
    # Record window
    slab(arch(0.9, 0.72, 14), 0.04, M("#0e2b33", 0.3), at=(0, -0.42, 0.53), rot=(90, 0, 0))
    cyl(0.3, 0.02, M("#101114", 0.25), at=(0, -0.47, 0.52), rot=(78, 0, 0), seg=36)
    for r in (0.16, 0.21, 0.26):
        torus(r, 0.004, M("#33363c", 0.3), at=(0, -0.482, 0.52), rot=(78, 0, 0), seg=30, rseg=4)
    cyl(0.1, 0.025, M("#e0403a", 0.4), at=(0, -0.475, 0.52), rot=(78, 0, 0), seg=20)
    tube([(0.33, -0.48, 0.72), (0.3, -0.52, 0.56), (0.17, -0.52, 0.5)], 0.014, STEEL, seg=6)
    # Song cards and selector buttons
    box((0.9, 0.08, 0.34), STEEL, at=(0, -0.45, 0.0), rot=(-14, 0, 0), r=0.025)
    for i in range(3):
        for j in range(3):
            box((0.24, 0.02, 0.07), M(("#fff6df", "#ffe3e0", "#e2f2ff")[j], 0.6), at=(-0.27 + i * 0.27, -0.5 - 0.02 * (j - 1), 0.095 - j * 0.09), rot=(-14, 0, 0), r=0.006)
    for i in range(9):
        box((0.07, 0.07, 0.06), M("#e0403a" if i % 2 else "#fff6df", 0.35), at=(-0.36 + i * 0.09, -0.53, -0.22), r=0.015)
    # Speaker grille
    box((0.86, 0.04, 0.56), M("#7c1f1a", 0.8), at=(0, -0.42, -0.58), r=0.02)
    for i in range(9):
        a = math.radians(-60 + 15 * i)
        tube([(0, -0.455, -0.84), (0.5 * math.sin(a), -0.455, -0.84 + 0.5 * math.cos(a))], 0.014, GOLD, seg=6, res=0)
    cyl(0.1, 0.05, GOLD, at=(0, -0.455, -0.82), rot=(90, 0, 0), bev=0.02, seg=20)
    box((1.62, 0.88, 0.14), M("#4d2114", 0.4), at=(0, 0, -1.2), r=0.04)
    box((1.56, 0.84, 0.03), STEEL, at=(0, 0, -1.12), r=0.01)


def minecraft_name_index():
    """A library card catalogue with one drawer pulled out."""
    box((1.7, 0.8, 1.35), WOOD, at=(0, 0, 0), r=0.03)
    box((1.82, 0.92, 0.1), WOOD_DARK, at=(0, 0, 0.72), r=0.03)
    box((1.78, 0.88, 0.14), WOOD_DARK, at=(0, 0, -0.74), r=0.03)
    for s in (-1, 1):
        for y in (-0.32, 0.32):
            cyl(0.045, 0.3, WOOD_DARK, at=(s * 0.76, y, -0.95), r2=0.07, seg=12)

    def drawer(x, z, out):
        y = -0.42 - out
        box((0.5, 0.06, 0.38), WOOD_LIGHT, at=(x, y, z), r=0.018, jitter=0.14)
        box((0.28, 0.02, 0.12), BRASS, at=(x, y - 0.03, z + 0.07), r=0.008)
        box((0.24, 0.02, 0.08), WHITE, at=(x, y - 0.036, z + 0.07), r=0.002)
        for k in range(2):
            box((0.15 - k * 0.05, 0.006, 0.01), BLACK, at=(x - k * 0.025, y - 0.048, z + 0.085 - k * 0.026))
        tube([(x - 0.07, y - 0.03, z - 0.07), (x - 0.06, y - 0.09, z - 0.09), (x + 0.06, y - 0.09, z - 0.09), (x + 0.07, y - 0.03, z - 0.07)], 0.014, BRASS, seg=6)
        if out:
            for s in (-1, 1):
                box((0.025, out, 0.26), WOOD, at=(x + s * 0.22, y + out / 2, z - 0.04))
            box((0.44, out, 0.03), WOOD, at=(x, y + out / 2, z - 0.16))
            colors = ("#58a55c", "#e9b949", "#4a7fc1", "#d95d4e")
            count = int(out / 0.045)
            for k in range(count):
                yy = y + 0.07 + k * 0.045
                lift = 0.16 if k == count // 2 else 0
                box((0.38, 0.012, 0.3), M("#f6efdd", 0.8), at=(x, yy, z + 0.03 + lift), rot=(-7, 0, 0), jitter=0.1)
                if k % 3 == 1:
                    box((0.1, 0.014, 0.06), M(colors[(k // 3) % 4], 0.6), at=(x - 0.12 + 0.08 * ((k // 3) % 4), yy - 0.02, z + 0.2), rot=(-7, 0, 0), r=0.004)

    for col in range(3):
        for row in range(3):
            drawer(-0.55 + col * 0.55, 0.43 - row * 0.43, 0.62 if (col, row) == (1, 0) else 0.0)
    # A stack of name plates on top
    for i, (c, turn) in enumerate((("#58a55c", 8), ("#4a7fc1", -6), ("#e9b949", 14))):
        box((0.52, 0.32, 0.07), M(c, 0.6), at=(-0.45, 0, 0.81 + i * 0.075), rot=(0, 0, turn), r=0.02)
    with group() as lamp:
        cyl(0.15, 0.04, BRASS, bev=0.012)
        tube([(0, 0, 0), (0, 0, 0.3), (0, -0.04, 0.4)], 0.02, BRASS, seg=8)
        lathe([(0.05, 0.52), (0.17, 0.44), (0.2, 0.36), (0.185, 0.36), (0.04, 0.5)], M("#2f7d4f", 0.25), 24, at=(0, -0.04, 0))
        ball(0.06, M("#ffe2a0", emit=2.0), (0, -0.04, 0.4), seg=10)
    move(lamp.parts, at=(0.5, 0.05, 0.79), scale=1.15)


def _voxels(cells, size, at=(0, 0, 0), rough=0.85, jitter=0.16):
    """Colour-varied cubes, visible faces only, as one part."""
    import bmesh
    from lib import _finish, srgb

    rng = random.Random(11)
    bm = bmesh.new()
    layer = bm.verts.layers.float_color.new("Paint")
    faces = (
        ((1, 0, 0), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1))),
        ((-1, 0, 0), ((0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0))),
        ((0, 1, 0), ((0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0))),
        ((0, -1, 0), ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1))),
        ((0, 0, 1), ((0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1))),
        ((0, 0, -1), ((0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0))),
    )
    for (x, y, z), color in cells.items():
        k = 1 + (rng.random() - 0.5) * 2 * jitter
        c = [min(v * k, 1) for v in srgb(color)]
        for (dx, dy, dz), corners in faces:
            if (x + dx, y + dy, z + dz) in cells:
                continue
            verts = []
            for a, b, d in corners:
                v = bm.verts.new(((x + a) * size, (y + b) * size, (z + d) * size))
                v[layer] = (*c, 1)
                verts.append(v)
            bm.faces.new(verts)
    # recalc_face_normals needs closed islands, so keep the authored winding.
    import bpy
    mesh = bpy.data.meshes.new("part")
    bm.to_mesh(mesh)
    bm.free()
    from lib import Matrix, Vector, parts
    obj = bpy.data.objects.new("part", mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.transform(Matrix.Translation(Vector(at)))
    mat = M("#ffffff", rough)
    mesh.materials.append(mat.material())
    obj["color"], obj["jitter"] = mat.color, 0.0
    parts.append(obj)
    return obj


def minecraft():
    """A block-world island."""
    cells = {}
    n = 13
    c = n // 2
    for x in range(n):
        for y in range(n):
            d = math.hypot(x - c, y - c)
            hill = 1 if d < 2.8 and x > c else 0
            pond = math.hypot(x - 3, y - 3) < 2.3
            top = 6 + hill
            depth = int(max(1, 6.2 - d * 0.75 + ((x * 7 + y * 3) % 3)))
            if d > 7.2:
                continue
            for k in range(depth):
                z = top - k
                cells[(x, y, z)] = "#6aa84a" if k == 0 else "#80593a" if k < 3 else "#7c7f84"
            if pond:
                cells.pop((x, y, top), None)
                cells[(x, y, top - 1)] = "#3f83d6"
                if depth < 3:
                    cells[(x, y, top - 2)] = "#d8c98f"
    for x, y, z, color in ((9, 2, 4, "#4fd6e0"), (10, 3, 3, "#4fd6e0"), (4, 1, 3, "#e8b23a"), (2, 6, 4, "#22252b"), (11, 6, 5, "#d8433b")):
        if (x, y, z) in cells:
            cells[(x, y, z)] = color
    tx, ty = 9, 8
    for z in range(7, 12):
        cells[(tx, ty, z)] = "#6d4c2d"
    for dx in range(-2, 3):
        for dy in range(-2, 3):
            for z in range(10, 14):
                wide = 2 if z < 12 else 1
                if abs(dx) <= wide and abs(dy) <= wide and not (abs(dx) == wide and abs(dy) == wide and (z + dx + dy) % 2):
                    cells.setdefault((tx + dx, ty + dy, z), "#3f7f35")
    for x, y, color in ((6, 2, "#d8433b"), (7, 4, "#f0c93a"), (2, 9, "#d8433b"), (5, 9, "#f4f4f0")):
        cells[(x, y, 7)] = "#4f8f3a"
        cells[(x, y, 8)] = color
    _voxels(cells, 0.14)


def noteboard():
    """A light-up tile sequencer with a note on top."""
    box((2.0, 0.22, 1.25), WOOD_LIGHT, r=0.07, seg=3)
    box((1.86, 0.06, 1.1), M("#26282e", 0.6), at=(0, -0.1, 0), r=0.03)
    palette = ("#ff5d5d", "#ff9f43", "#ffd93d", "#5cd67a", "#4aa8ff", "#a06bff")
    lit = {(0, 1), (1, 3), (2, 2), (3, 4), (4, 1), (5, 0), (5, 3), (6, 2), (7, 4), (2, 0), (7, 1)}
    for i in range(8):
        for j in range(5):
            on = (i, j) in lit
            color = palette[(i + j) % 6]
            box((0.18, 0.09, 0.17), M(color, 0.35, emit=0.9) if on else M("#5a5e69", 0.5), at=(-0.77 + i * 0.22, -0.13 - (0.03 if on else 0), -0.42 + j * 0.21), r=0.03)
    for s in (-1, 1):
        box((0.12, 0.62, 0.1), WOOD, at=(s * 0.7, 0.16, -0.62), r=0.03)
    note = M("#1d2a4d", 0.25)
    for x in (-0.32, 0.38):
        ball(0.2, note, (x, -0.02, 0.86), (1.2, 0.7, 0.85), (0, -22, 0), seg=18)
        cyl(0.035, 0.85, note, at=(x + 0.19, -0.02, 1.3), seg=10)
    box((0.78, 0.09, 0.17), note, at=(0.22, -0.02, 1.68), rot=(0, -8, 0), r=0.02)
    box((0.72, 0.09, 0.1), note, at=(0.22, -0.02, 1.46), rot=(0, -8, 0), r=0.02)


def owl():
    """A great horned owl on a branch."""
    brown, tan, cream, dark = M("#7d5a3c", 0.9), M("#b98f62", 0.9), M("#ead9bc", 0.9), M("#4b3423", 0.9)
    lathe([(0, -0.95), (0.3, -0.92), (0.55, -0.6), (0.64, -0.15), (0.58, 0.3), (0.5, 0.55)], brown, 28, smooth=180)
    ball(0.58, brown, (0, -0.02, 0.72), (1.05, 0.95, 0.85), seg=26)

    def feather(at, yaw, pitch, size, mat, jitter=0.3):
        with group() as g:
            slab([(0, 0.35), (0.2, 0.22), (0.24, 0), (0.17, -0.28), (0, -0.48), (-0.17, -0.28), (-0.24, 0), (-0.2, 0.22)], 0.05, mat, rot=(90, 0, 0), smooth=60, jitter=jitter)
        move(g.parts, scale=size)
        move(g.parts, rot=(pitch, 0, 0))
        move(g.parts, rot=(0, 0, yaw))
        return move(g.parts, at=at)

    for row in range(8):
        z = 0.32 - row * 0.155
        r = 0.6 if row in (0, 1) else 0.65 if row < 5 else 0.65 - (row - 4) * 0.07
        count = 11
        for i in range(count):
            a = -90 + (i - (count - 1) / 2) * 15.5 + (7.7 if row % 2 else 0)
            rad = math.radians(a)
            feather((r * math.cos(rad), r * math.sin(rad), z), a + 90, -12, 0.42, cream if (row + i) % 3 else tan)
    for s in (-1, 1):
        for row in range(5):
            for i in range(4 - row // 2):
                a = -90 + s * (72 + i * 24 + row * 5)
                rad = math.radians(a)
                feather((0.66 * math.cos(rad), 0.62 * math.sin(rad), 0.36 - row * 0.25), a + 90, -10, 0.72, dark if row % 2 else brown)
        with group() as tuft:
            for k in range(3):
                feather((0, 0, 0), 0, 180, 0.5 - k * 0.09, dark if k % 2 else brown)
        move(tuft.parts, at=(s * 0.4, -0.12, 1.22), rot=(-8, s * 30, 0))
        # Facial disc and eye
        cyl(0.27, 0.05, cream, at=(s * 0.24, -0.5, 0.76), rot=(80, 0, s * 18), bev=0.02, seg=28)
        torus(0.27, 0.028, dark, at=(s * 0.24, -0.515, 0.76), rot=(80, 0, s * 18), seg=28, rseg=6)
        ball(0.155, M("#f5a81c", 0.15), (s * 0.235, -0.51, 0.77), (1, 0.55, 1), (0, 0, s * 18), seg=20)
        ball(0.085, M("#0c0a08", 0.08), (s * 0.23, -0.575, 0.77), (1, 0.5, 1), (0, 0, s * 18), seg=16)
        ball(0.022, M("#ffffff", emit=1.0), (s * 0.23 - 0.035, -0.617, 0.81), seg=8)
        box((0.34, 0.06, 0.07), dark, at=(s * 0.24, -0.53, 1.0), rot=(0, s * 20, s * 16), r=0.03)
        for k in range(3):
            tube([(s * 0.25 + (k - 1) * 0.08, -0.3, -0.93), (s * 0.25 + (k - 1) * 0.09, -0.44, -0.9), (s * 0.25 + (k - 1) * 0.09, -0.46, -1.04)], lambda t: 0.045 - 0.025 * t, M("#d9a441", 0.5), seg=6)
    tube([(0, -0.55, 0.72), (0, -0.67, 0.64), (0, -0.66, 0.5)], lambda t: 0.075 * (1 - t * 0.85), M("#39322c", 0.3), seg=10)
    branch = tube([(-1.15, 0, -1.12), (-0.5, -0.12, -1.04), (0.2, -0.12, -1.08), (0.75, -0.05, -1.0), (1.2, 0.05, -0.85)], lambda t: 0.15 - 0.05 * t, WOOD_DARK, seg=12, res=6)
    roughen(branch, 0.05, 7)
    tube([(0.7, -0.05, -1.02), (0.95, -0.2, -1.12), (1.1, -0.35, -1.1)], lambda t: 0.06 - 0.04 * t, WOOD_DARK, seg=7)
    for x, y, z, turn in ((1.15, -0.35, -1.05, 30), (1.2, 0.0, -0.72, -40), (-1.05, -0.1, -0.95, 80), (1.02, -0.3, -1.22, 160)):
        ball(0.17, M("#5c9440", 0.7), (x, y, z), (0.55, 0.12, 1), (20, turn, turn), seg=10, jitter=0.4)


def quasi():
    """A beige CRT terminal running a prompt."""
    case, shade = M("#d9ceb4", 0.6), M("#bdb197", 0.65)
    loft([[(x, -0.5, z + 0.05) for x, z in round_rect(1.28, 0.98, 0.12, 3)]] + [
        [(x * w, y, z * h + dz) for x, z in round_rect(1, 1, 0.09, 3)]
        for y, w, h, dz in ((-0.5, 1.5, 1.22, 0), (-0.46, 1.56, 1.28, 0), (0.05, 1.54, 1.26, 0), (0.2, 1.42, 1.12, -0.02), (0.62, 1.0, 0.8, -0.06), (0.68, 0.94, 0.74, -0.06), (0.68, 0.01, 0.01, -0.06))
    ], case, cap=False, at=(0, 0, 0.35), smooth=35)
    frame = round_rect(1.28, 0.98, 0.12, 5)
    inner = round_rect(1.12, 0.82, 0.1, 5)
    loft([[(x, -0.505, z) for x, z in frame], [(x, -0.4, z) for x, z in inner]], shade, cap=False, at=(0, 0, 0.4))
    # Bulged glass
    rings = []
    for k in range(6):
        t = k / 5
        rings.append([(x * (1 - t * 0.98), -0.41 - 0.055 * (1 - (1 - t) ** 2), z * (1 - t * 0.98)) for x, z in inner])
    loft(rings, M("#0c1a14", 0.15), at=(0, 0, 0.4), smooth=180)
    glow = M("#5dff9b", emit=1.8)
    dim = M("#2fae66", emit=1.4)
    rows = (((0.0, 0.3), (0.36, 0.18)), ((0.1, 0.42),), ((0.1, 0.22), (0.38, 0.3)), ((0.0, 0.12),))
    for r, spans in enumerate(rows):
        for start, width in spans:
            box((width, 0.012, 0.045), dim, at=(-0.42 + start + width / 2, -0.462, 0.66 - r * 0.105), r=0.005)
    tube([(-0.42, -0.462, 0.23), (-0.34, -0.464, 0.17), (-0.42, -0.462, 0.11)], 0.016, glow, seg=6, res=0)
    box((0.12, 0.014, 0.12), glow, at=(-0.2, -0.468, 0.17))
    cyl(0.035, 0.03, M("#6ee787", emit=1.6), at=(0.62, -0.515, -0.21), rot=(90, 0, 0), seg=12)
    for k in range(6):
        box((0.24, 0.02, 0.018), shade, at=(-0.5, -0.505, -0.19 - k * 0.0), r=0.004) if k == 0 else None
        box((0.9, 0.03, 0.03), shade, at=(0, 0.12 + k * 0.05, 0.98), r=0.005)
    box((1.1, 0.8, 0.12), shade, at=(0, 0.02, -0.36), r=0.04)
    # Keyboard
    with group() as keys:
        box((1.7, 0.62, 0.12), case, r=0.045, seg=3)
        for row in range(4):
            for i in range(13):
                accent = (row, i) in ((0, 0), (2, 12))
                box((0.1, 0.1, 0.08), M("#cc5a3c", 0.5) if accent else M("#efe7d4" if 0 < i < 12 else "#9c927c", 0.5), at=(-0.72 + i * 0.12, 0.2 - row * 0.125, 0.08), r=0.02, seg=1)
        box((0.7, 0.09, 0.08), M("#efe7d4", 0.5), at=(0, -0.255, 0.075), r=0.02)
    move(keys.parts, at=(0, -0.95, -0.36), rot=(9, 0, 0))


def splat():
    """An easel with a painting made of soft ellipses."""
    for s in (-1, 1):
        tube([(s * 0.12, 0.05, 1.45), (s * 0.72, -0.12, -1.3)], 0.045, WOOD, seg=8, res=0)
    tube([(0, 0.1, 1.4), (0, 0.85, -1.3)], 0.045, WOOD, seg=8, res=0)
    box((1.6, 0.18, 0.08), WOOD, at=(0, -0.1, -0.42), r=0.02)
    box((0.95, 0.07, 0.07), WOOD, at=(0, 0.0, 1.02), r=0.02)
    with group() as canvas:
        box((1.62, 0.07, 1.22), M("#f3eee2", 0.85), r=0.02)
        rng = random.Random(5)
        y = -0.037
        # Sky to ground, painted as overlapping flattened ellipsoids
        bands = [(0.5, ("#3b5ba9", "#4f79c4", "#6c9ad8")), (0.28, ("#7fb0e0", "#f2b880", "#8fbbe4")), (0.06, ("#f5a05c", "#f27d52", "#f8c66f")), (-0.16, ("#2c6e6a", "#3d8c78", "#24544f")), (-0.38, ("#1f4a45", "#3f8f5c", "#6bb05a"))]
        for z, colors in bands:
            for i in range(9):
                w = rng.uniform(0.14, 0.24)
                x = max(-0.76 + w, min(0.76 - w, -0.68 + i * 0.17 + rng.uniform(-0.04, 0.04)))
                zz = max(-0.5, min(0.5, z + rng.uniform(-0.05, 0.05)))
                y -= 0.0006
                ball(1, M(rng.choice(colors), 0.55), (x, y, zz), (w, 0.012, w * rng.uniform(0.42, 0.55)), (0, rng.uniform(-18, 18), 0), seg=16, rings=6)
        ball(1, M("#ffe08a", 0.4), (0.3, y - 0.006, 0.12), (0.15, 0.014, 0.15), seg=22, rings=6)
        for i in range(5):
            ball(1, M("#fff1c4", 0.5), (0.3 + rng.uniform(-0.08, 0.08), y - 0.012, -0.12 - i * 0.075), (0.1 - i * 0.008, 0.01, 0.016), seg=12, rings=5)
    move(canvas.parts, at=(0, -0.1, 0.28), rot=(-7, 0, 0))
    with group() as palette:
        outline = [(0.42 * math.cos(a) * (1 + 0.1 * math.sin(2 * a)), 0.3 * math.sin(a) * (1 + 0.12 * math.cos(3 * a))) for a in [TAU * i / 30 for i in range(30)]]
        slab(outline, 0.04, WOOD_LIGHT, bev=0.012, seg=1)
        for i, c in enumerate(("#d8433b", "#f0a02c", "#f5d443", "#3f9a56", "#3a6fc4", "#7a4fb0")):
            a = math.radians(15 + i * 34)
            roughen(ball(0.065, M(c, 0.25), (0.29 * math.cos(a), 0.19 * math.sin(a), 0.03), (1.1, 1, 0.5), seg=12), 0.03, 12, seed=i)
    move(palette.parts, at=(0.85, -0.55, -0.62), rot=(48, 0, -20))
    tube([(0.35, -0.65, -0.55), (1.15, -0.5, -0.12)], lambda t: 0.018 + 0.012 * t, M("#c8452e", 0.4), seg=7, res=2)
    tube([(0.35, -0.65, -0.55), (0.22, -0.67, -0.61)], lambda t: 0.034 * (1 - 0.8 * t), M("#3a6fc4", 0.6), seg=8, res=2)


def statpixel():
    """A bar chart built from pixels, with a trophy."""
    cells = {}
    palette = ("#4aa8ff", "#38c6b8", "#5cd67a", "#f5c83c", "#ff8a3d")
    for i, h in enumerate((3, 5, 4, 7, 9)):
        for dx in range(2):
            for dy in range(2):
                for z in range(h):
                    cells[(i * 3 + dx, dy, z)] = palette[i]
    _voxels(cells, 0.15, at=(-1.05, -0.15, -0.6), rough=0.5, jitter=0.12)
    box((2.35, 0.75, 0.14), M("#2a2d36", 0.45), at=(0, 0, -0.67), r=0.04)
    box((2.5, 0.9, 0.08), M("#1b1d23", 0.5), at=(0, 0, -0.77), r=0.03)
    trophy = {}
    art = (
        "..1111..", "31111113", "3.1111.3", "31111113", ".311113.", "..1111..", "...11...", "...11...", "..2222..",
    )
    for row, line in enumerate(art):
        for col, ch in enumerate(line):
            if ch != ".":
                for dy in range(2):
                    trophy[(col, dy, len(art) - row)] = {"1": "#f3c13a", "2": "#5b3a22", "3": "#d99a1f"}[ch]
    _voxels(trophy, 0.085, at=(-1.05, -0.09, 0.02), rough=0.3, jitter=0.1)
    # Pixel trend arrow
    arrow = {}
    for k, (x, z) in enumerate(((0, 0), (1, 1), (2, 2), (3, 2), (4, 3), (5, 4), (6, 5), (7, 6), (7, 5), (7, 4), (6, 6), (5, 6))):
        arrow[(x, 0, z)] = "#f4f6fa"
    _voxels(arrow, 0.085, at=(0.0, -0.45, 0.15), rough=0.5, jitter=0.02)


def stock_predict():
    """A crystal ball showing a candlestick chart."""
    ball(0.88, M("#bfe3ff", 0.05, glass=0.24), (0, 0, 0.3), seg=36, rings=24)
    up, down = M("#2fcf7f", emit=0.9), M("#ff5a52", emit=0.9)
    bars = ((-0.5, -0.12, 0.22, 1), (-0.36, 0.02, 0.18, 1), (-0.22, -0.04, 0.2, 0), (-0.08, 0.06, 0.26, 1), (0.06, 0.2, 0.2, 1), (0.2, 0.12, 0.22, 0), (0.34, 0.24, 0.3, 1), (0.48, 0.42, 0.24, 1))
    for x, z, h, rising in bars:
        mat = up if rising else down
        box((0.09, 0.09, h), mat, at=(x, 0, 0.22 + z), r=0.012)
        cyl(0.01, h + 0.18, mat, at=(x, 0, 0.23 + z), seg=6)
    tube([(x, -0.09, 0.22 + z + 0.02) for x, z, _, _ in bars], 0.012, M("#ffe27a", emit=1.6), seg=6, res=4)
    lathe([(0, -1.0), (0.82, -1.0), (0.86, -0.94), (0.8, -0.86), (0.62, -0.8), (0.5, -0.66), (0.56, -0.5), (0.68, -0.44), (0.7, -0.36), (0.6, -0.34), (0.4, -0.52), (0, -0.56)], M("#4a2b52", 0.35), 40)
    torus(0.83, 0.03, GOLD, at=(0, 0, -0.93), seg=40, rseg=8)
    torus(0.655, 0.035, GOLD, at=(0, 0, -0.38), seg=40, rseg=8)
    torus(0.5, 0.028, GOLD, at=(0, 0, -0.67), seg=36, rseg=8)
    for i in range(5):
        a = math.radians(-90 + 72 * i)
        x, y = math.cos(a), math.sin(a)
        tube([(0.8 * x, 0.8 * y, -0.96), (0.98 * x, 0.98 * y, -0.98), (0.96 * x, 0.96 * y, -1.12)], lambda t: 0.075 - 0.02 * t, GOLD, seg=8)
        ball(0.055, M("#d63a5e", 0.12), (0.6 * x, 0.6 * y, -0.555), seg=10)


def thearchon():
    """A robot fishing off the end of a dock."""
    for i in range(6):
        box((0.24, 0.95, 0.08), WOOD, at=(-0.95 + i * 0.255, 0, -0.62), r=0.012, jitter=0.3)
    for x in (-0.9, 0.3):
        for y in (-0.36, 0.36):
            cyl(0.075, 0.75, WOOD_DARK, at=(x, y, -0.95), seg=12, bev=0.02)
    shell, joint = M("#3d8fb5", 0.35), M("#2f3540", 0.5)
    box((0.58, 0.46, 0.6), shell, at=(-0.2, 0, -0.2), r=0.1, seg=3)
    box((0.34, 0.03, 0.24), M("#1d232c", 0.4), at=(-0.2, -0.235, -0.15), r=0.02)
    for k, c in enumerate(("#ff6b5e", "#ffd166", "#5cd67a")):
        cyl(0.03, 0.02, M(c, emit=1.4), at=(-0.3 + k * 0.1, -0.255, -0.1), rot=(90, 0, 0), seg=10)
    cyl(0.1, 0.12, joint, at=(-0.2, 0, 0.14), seg=14)
    with group() as head:
        box((0.7, 0.5, 0.48), WHITE, r=0.13, seg=4)
        box((0.56, 0.05, 0.32), M("#12161d", 0.15), at=(0, -0.245, 0.0), r=0.06, seg=3)
        for s in (-1, 1):
            ball(0.062, M("#5fe3ff", emit=2.2), (s * 0.13, -0.27, 0.02), (1, 0.4, 1.2), seg=12)
            cyl(0.1, 0.08, shell, at=(s * 0.37, 0, 0), rot=(0, 90, 0), bev=0.02, seg=16)
        cyl(0.012, 0.2, joint, at=(0.18, 0.05, 0.3), seg=6)
        ball(0.045, M("#ff6b5e", emit=1.4), (0.18, 0.05, 0.42), seg=10)
        # Bucket hat
        lathe([(0.0, 0.42), (0.22, 0.42), (0.27, 0.38), (0.32, 0.24), (0.48, 0.15), (0.47, 0.13), (0.3, 0.2), (0, 0.22)], M("#c8b071", 0.9), 26, at=(-0.03, 0, 0.0))
        lathe([(0.3, 0.24), (0.325, 0.25), (0.31, 0.31), (0.29, 0.31)], M("#6b5a34", 0.9), 26, at=(-0.03, 0, 0.0))
    move(head.parts, at=(-0.2, -0.02, 0.45), rot=(4, 0, 14))
    for s in (-1, 1):
        y = s * 0.15
        tube([(-0.02, y, -0.45), (0.35, y, -0.47), (0.58, y, -0.5), (0.63, y, -0.72), (0.63, y, -0.95)], 0.065, joint, seg=10)
        box((0.26, 0.16, 0.12), shell, at=(0.69, y, -0.99), r=0.05, seg=3)
        tube([(-0.2, s * 0.27, 0.0), (0.0, s * 0.36, -0.2), (0.28, s * 0.13, -0.08)], 0.055, joint, seg=9)
        ball(0.09, shell, (-0.2, s * 0.27, 0.0), seg=14)
        ball(0.08, WHITE, (0.3, s * 0.1, -0.07), seg=12)
    tube([(0.1, 0, -0.2), (0.75, 0, 0.42), (1.25, 0, 0.78), (1.6, 0, 0.82)], lambda t: 0.032 - 0.024 * t, M("#8f3b2a", 0.35), seg=8, res=6)
    cyl(0.08, 0.09, STEEL, at=(0.42, 0, 0.02), rot=(90, 0, 0), bev=0.02, seg=16)
    tube([(1.6, 0, 0.82), (1.6, 0, -0.35)], 0.006, WHITE, seg=4, res=0)
    # Fish
    with group() as fish:
        orange = M("#f07f2e", 0.3)
        ball(0.2, orange, (0, 0, 0), (0.45, 0.62, 1.25), seg=20)
        ball(0.15, M("#fbe3c0", 0.35), (0, -0.05, -0.0), (0.5, 0.6, 1.3), seg=16)
        slab([(0, 0), (0.17, -0.2), (0.06, -0.17), (0, -0.21), (-0.06, -0.17), (-0.17, -0.2)], 0.03, orange, at=(0, 0, -0.22), rot=(90, 0, 90))
        slab([(0, 0.12), (0.12, 0.0), (0.02, -0.14)], 0.025, orange, at=(0, 0.1, 0.02), rot=(90, 0, 90))
        for s in (-1, 1):
            ball(0.03, BLACK, (s * 0.075, -0.03, 0.15), seg=8)
    move(fish.parts, at=(1.6, 0, -0.58), rot=(0, 0, 40), scale=1.25)
    lathe([(0, -0.28), (0.14, -0.28), (0.18, 0.02), (0.165, 0.02), (0.13, -0.24), (0, -0.24)], M("#c23b32", 0.4), 22, at=(-0.78, -0.22, -0.3))
    lathe([(0, -0.05), (0.165, -0.05)], M("#3f83c6", 0.12), 22, at=(-0.78, -0.22, -0.3))
    tube([(-0.95, -0.22, -0.28), (-0.92, -0.22, -0.05), (-0.64, -0.22, -0.05), (-0.61, -0.22, -0.28)], 0.012, STEEL, seg=6)


def uoplan():
    """A desk calendar with a week of classes and a graduation cap."""
    garnet = M("#8f001a", 0.5)
    paper = M("#fbfaf6", 0.7)
    lean = 14
    with group() as front:
        box((1.7, 0.05, 1.4), garnet, r=0.03)
        box((1.6, 0.03, 1.3), paper, at=(0, -0.035, 0), r=0.01)
        box((1.6, 0.034, 0.24), garnet, at=(0, -0.036, 0.53), r=0.008)
        for i in range(5):
            x = -0.6 + i * 0.3
            box((0.14, 0.012, 0.05), WHITE, at=(x, -0.056, 0.53), r=0.004)
            if i:
                box((0.008, 0.01, 1.0), M("#d6d2c8", 0.7), at=(x - 0.15, -0.052, -0.12))
        for k in range(4):
            box((1.5, 0.01, 0.006), M("#d6d2c8", 0.7), at=(0, -0.052, 0.2 - k * 0.24))
        blocks = ((0, 0.22, 0.24, "#4a8fd6"), (0, -0.28, 0.32, "#f0a53a"), (1, 0.04, 0.4, "#5cb77a"), (2, 0.22, 0.24, "#4a8fd6"), (2, -0.36, 0.22, "#d9596b"), (3, 0.04, 0.4, "#5cb77a"), (3, -0.42, 0.18, "#8d6bc9"), (4, -0.1, 0.32, "#f0a53a"))
        for i, z, h, c in blocks:
            box((0.25, 0.03, h), M(c, 0.5), at=(-0.6 + i * 0.3, -0.06, z), r=0.015)
            box((0.13, 0.008, 0.02), WHITE, at=(-0.64 + i * 0.3, -0.077, z + h / 2 - 0.05))
    move(front.parts, at=(0, -0.2, 0), rot=(-lean, 0, 0))
    box((1.7, 0.05, 1.4), garnet, at=(0, 0.16, 0), rot=(lean, 0, 0), r=0.03)
    box((1.7, 0.74, 0.05), garnet, at=(0, -0.02, -0.68), r=0.02)
    for i in range(15):
        if 5 <= i <= 9:
            continue
        torus(0.075, 0.014, STEEL, at=(-0.77 + i * 0.11, -0.02, 0.7), rot=(0, 90, 0), seg=16, rseg=5)
    with group() as cap:
        black = M("#1c1c22", 0.8)
        lathe([(0.33, -0.2), (0.36, 0.0), (0, 0.02)], black, 28)
        lathe([(0.32, -0.19), (0, -0.05)], black, 28)
        box((0.95, 0.95, 0.045), black, at=(0, 0, 0.04), rot=(0, 0, 45), r=0.012)
        cyl(0.04, 0.03, GOLD, at=(0, 0, 0.075), seg=12, bev=0.01)
        tube([(0, 0, 0.085), (0.25, -0.2, 0.08), (0.42, -0.36, 0.06), (0.46, -0.4, -0.12)], 0.014, GOLD, seg=6)
        cyl(0.035, 0.17, M("#e8b23a", 0.6), at=(0.46, -0.4, -0.2), r2=0.022, seg=10)
    move(cap.parts, at=(0.32, -0.05, 0.92), rot=(10, -12, 8), scale=1.05)


def wary():
    """A steel-rimmed shield with a check mark."""
    def outline(scale, seg=14):
        right = [(0.02, 0.98), (0.35, 0.9), (0.62, 0.82), (0.86, 0.84)]
        right += [(0.86 * math.cos(t * math.pi / 2) ** 0.62, 0.45 - 1.6 * math.sin(t * math.pi / 2) ** 1.25) for t in [i / seg for i in range(seg)]]
        points = right + [(0, -1.16)] + [(-x, y) for x, y in reversed(right)]
        return [(x * scale, y * scale) for x, y in points]

    slab(outline(1.0), 0.2, STEEL, bev=0.05, seg=3, rot=(90, 0, 0))
    slab(outline(0.86), 0.12, M("#0f7a52", 0.35), bev=0.02, at=(0, -0.08, 0.01), rot=(90, 0, 0))
    slab(outline(0.8), 0.05, M("#17a06d", 0.35), bev=0.015, at=(0, -0.135, 0.01), rot=(90, 0, 0))
    check = [(-0.46, 0.04), (-0.3, 0.2), (-0.1, 0.0), (0.34, 0.5), (0.5, 0.35), (-0.1, -0.32)]
    slab(check, 0.14, WHITE, bev=0.03, seg=3, at=(0, -0.2, -0.03), rot=(90, 0, 0))
    ring = outline(0.93, 14)
    for i in range(1, len(ring), 3):
        ball(0.042, GOLD, (ring[i][0], -0.105, ring[i][1]), (1, 0.6, 1), seg=10)
    for z in (0.35, -0.25):
        tube([(-0.35, 0.09, z), (-0.2, 0.24, z), (0.2, 0.24, z), (0.35, 0.09, z)], 0.045, M("#6d4326", 0.7), seg=8, flat=0.4)


ALL = [
    axum_codec, baerscript, basket, bitcoin_miner, bronify, crave, grill, ira, jai,
    jukebox_music_client, minecraft_name_index, minecraft, noteboard, owl, quasi,
    splat, statpixel, stock_predict, thearchon, uoplan, wary,
]
