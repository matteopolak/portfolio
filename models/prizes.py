"""What is left behind when a balloon that is not a project pops.
Normalized like projects, and part of the world pack."""

import math

from lib import M, TAU, ball, box, cyl, group, lathe, merge, move, round_rect, roughen, slab, text, torus, tube

GOLD = M("#e8b23a", 0.22, 1)
STEEL = M("#c4cad0", 0.28, 1)
BLACK = M("#1b1c1f", 0.4)
WOOD = M("#7a4a2a", 0.5)


def trophy():
    lathe([(0, 0.1), (0.12, 0.1), (0.2, 0.18), (0.46, 0.42), (0.6, 0.85), (0.63, 1.2), (0.67, 1.22), (0.65, 1.25), (0.59, 1.2), (0.54, 0.85), (0.38, 0.45), (0, 0.3)], GOLD, 40)
    lathe([(0.12, 0.12), (0.07, 0.0), (0.12, -0.08), (0.07, -0.16), (0.09, -0.3), (0.28, -0.42), (0.32, -0.46), (0, -0.46)], GOLD, 32)
    for s in (-1, 1):
        tube([(s * 0.6, 0, 1.08), (s * 0.85, 0, 1.12), (s * 0.95, 0, 0.88), (s * 0.78, 0, 0.6), (s * 0.5, 0, 0.5)], 0.05, GOLD, seg=10, res=6)
    lathe([(0, -0.46), (0.42, -0.46), (0.44, -0.5), (0.44, -0.78), (0.52, -0.82), (0.52, -0.92), (0, -0.92)], WOOD, 36)
    box((0.42, 0.04, 0.17), GOLD, at=(0, -0.44, -0.64), r=0.015)
    with group() as g:
        points = []
        for i in range(10):
            r = 0.24 if i % 2 == 0 else 0.105
            a = math.pi / 2 + TAU * i / 10
            points.append((r * math.cos(a), r * math.sin(a)))
        slab(points, 0.06, M("#fff3c9", 0.25, 1), bev=0.012, smooth=20)
    move(g.parts, rot=(77, 0, 0), at=(0, -0.575, 0.82))
    return [merge("trophy")]


def toolbox():
    red, dark = M("#c9352b", 0.3), M("#8f211a", 0.4)
    box((1.8, 0.8, 0.62), red, at=(0, 0, 0), r=0.05, seg=3)
    box((1.68, 0.68, 0.02), M("#2b2d31", 0.8), at=(0, 0, 0.315))
    for s in (-1, 1):
        box((0.86, 0.06, 0.34), dark, at=(s * 0.46, 0.39, 0.42), r=0.02)
        box((0.14, 0.06, 0.2), STEEL, at=(s * 0.55, -0.41, 0.16), r=0.02)
        tube([(s * 0.86, 0, 0.3), (s * 0.86, 0, 0.72)], 0.035, STEEL, seg=8, res=0)
        ball(0.055, STEEL, (s * 0.86, 0, 0.74), seg=10)
    cyl(0.06, 1.72, BLACK, at=(0, 0, 0.74), rot=(0, 90, 0), bev=0.02, seg=14)
    with group() as wrench:
        jaw = [(-0.11, 0), (-0.2, 0.14), (-0.17, 0.34), (-0.07, 0.42), (-0.08, 0.2), (0.08, 0.2), (0.07, 0.42), (0.17, 0.34), (0.2, 0.14), (0.11, 0), (0.08, -0.9), (-0.08, -0.9)]
        slab(jaw, 0.08, STEEL, bev=0.02, rot=(90, 0, 0))
    move(wrench.parts, at=(-0.5, -0.12, 0.86), rot=(10, -14, 12))
    with group() as driver:
        lathe([(0, 0.62), (0.1, 0.6), (0.13, 0.5), (0.12, 0.2), (0.07, 0.12), (0, 0.12)], M("#f2b21b", 0.3), 8, smooth=20)
        cyl(0.035, 0.7, STEEL, at=(0, 0, -0.2), seg=10)
    move(driver.parts, at=(0.05, -0.2, 0.62), rot=(16, 12, 0))
    with group() as hammer:
        cyl(0.055, 1.1, M("#b98247", 0.6), at=(0, 0, -0.1), bev=0.02, seg=12)
        cyl(0.12, 0.34, M("#6b7178", 0.35, 1), at=(-0.14, 0, 0.5), rot=(0, 90, 0), bev=0.03, seg=18)
        tube([(0.0, 0, 0.5), (0.24, 0, 0.5), (0.42, 0, 0.36)], lambda t: 0.09 - 0.06 * t, M("#6b7178", 0.35, 1), seg=8)
    move(hammer.parts, at=(0.5, 0.08, 0.62), rot=(-6, 10, -14))
    for i in range(5):
        box((0.03, 0.02, 0.1 if i % 2 else 0.16), M("#f2c84b", 0.5), at=(-0.2 + i * 0.1, -0.402, -0.12))
    return [merge("toolbox")]


def diploma():
    paper, ribbon = M("#f4ecd6", 0.8), M("#a3122a", 0.45)
    with group() as g:
        spiral = [(0.0 + 0.055 * k * 0.42 * math.cos(k * 0.7), 0.055 * k * 0.42 * math.sin(k * 0.7)) for k in range(14)]
        cyl(0.33, 2.1, paper, rot=(0, 90, 0), seg=30)
        for s in (-1, 1):
            tube([(s * 1.055, y, z) for y, z in spiral], 0.014, M("#b8a987", 0.8), seg=4, res=2)
            torus(0.32, 0.018, M("#d9cca9", 0.8), at=(s * 1.05, 0, 0), rot=(0, 90, 0), seg=28, rseg=5)
        for x in (-0.1, 0.1):
            cyl(0.342, 0.13, ribbon, at=(x * 0.4, 0, 0), rot=(0, 90, 0), seg=30)
        for s in (-1, 1):
            tube([(0, -0.34, 0.02), (s * 0.22, -0.46, 0.2), (s * 0.42, -0.44, 0.1), (s * 0.26, -0.42, -0.06), (0, -0.36, 0.0)], 0.07, ribbon, seg=8, flat=0.3, res=5)
            tube([(0, -0.37, 0), (s * 0.13, -0.42, -0.3), (s * 0.26, -0.36, -0.66)], 0.07, ribbon, seg=8, flat=0.25, res=5)
        rim = [((0.2 + 0.018 * (k % 2)) * math.cos(TAU * k / 40), (0.2 + 0.018 * (k % 2)) * math.sin(TAU * k / 40)) for k in range(40)]
        slab(rim, 0.06, GOLD, bev=0.01, at=(0, -0.43, 0), rot=(90, 0, 0), smooth=20)
        torus(0.13, 0.014, GOLD, at=(0, -0.465, 0), rot=(90, 0, 0), seg=24, rseg=6)
    move(g.parts, rot=(0, 24, -12))
    return [merge("diploma", longest=0.35)]


def mailbox():
    metal = M("#2f62ad", 0.35)
    arch = [(-0.4, -0.35), (0.4, -0.35)] + [(0.4 * math.cos(math.pi * i / 16), 0.05 + 0.4 * math.sin(math.pi * i / 16)) for i in range(17)]
    slab(arch, 1.25, metal, bev=0.03, at=(0, 0, 0.62), rot=(90, 0, 0))
    slab([(x * 0.93, z * 0.93) for x, z in arch], 0.06, M("#1b2432", 0.7), at=(0, -0.61, 0.62), rot=(90, 0, 0))
    with group() as door:
        slab(arch, 0.05, metal, bev=0.02, rot=(90, 0, 0))
        tube([(-0.09, -0.04, 0.3), (-0.07, -0.1, 0.3), (0.07, -0.1, 0.3), (0.09, -0.04, 0.3)], 0.02, STEEL, seg=6)
    move(door.parts, at=(0, -0.68, 0.62), rot=(72, 0, 0), pivot=(0, 0, -0.35))
    cream = M("#f7f3e8", 0.7)
    for i, (x, tilt) in enumerate(((-0.12, -6), (0.1, 4), (0.02, 12))):
        box((0.5, 0.6, 0.02), cream, at=(x * 0.6, -0.62 - i * 0.05, 0.36 + i * 0.07), rot=(4, tilt * 0.4, tilt), r=0.004)
        box((0.1, 0.1, 0.012), M(("#d8372c", "#2f8f5b", "#f2b21b")[i], 0.5), at=(x * 0.6 + 0.15, -0.8 - i * 0.05, 0.375 + i * 0.07), rot=(4, tilt * 0.4, tilt))
    cyl(0.05, 0.05, STEEL, at=(0.44, -0.2, 0.62), rot=(0, 90, 0), seg=12)
    box((0.03, 0.07, 0.62), M("#d8372c", 0.4), at=(0.46, -0.2, 0.9), r=0.01)
    box((0.03, 0.3, 0.2), M("#d8372c", 0.4), at=(0.46, -0.08, 1.14), r=0.01)
    box((0.2, 0.2, 1.7), M("#a8713f", 0.7), at=(0, 0.05, -0.6), r=0.02)
    box((0.62, 0.95, 0.08), M("#8d5c30", 0.7), at=(0, 0.02, 0.23), r=0.02)
    for i in range(9):
        a = i * 2.3
        ball(0.17, M("#5c9440", 0.9), (0.24 * math.cos(a), 0.05 + 0.24 * math.sin(a), -1.32 + 0.05 * (i % 3)), (0.5, 0.5, 1.3), (20 * math.cos(a), 20 * math.sin(a), 0), seg=7, jitter=0.4)
        if i % 3 == 0:
            ball(0.06, M(("#f2b21b", "#d9596b", "#f7f3e8")[i // 3], 0.6), (0.32 * math.cos(a), 0.05 + 0.32 * math.sin(a), -1.1), seg=8)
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
