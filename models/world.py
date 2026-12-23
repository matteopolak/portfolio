"""Everything in the game that is not a project: aircraft, balloons, scenery.

These are authored at game scale (1 unit is about a metre) and not normalized.
Each function returns the objects to export; their names are looked up by the
game, and materials named by `slot` are recoloured there.
"""

import json
import math
import random
from pathlib import Path

import bpy  # first: it provides bmesh
import bmesh
from lib import (
    M, TAU, Vector, _finish, ball, blend, box, catmull, cyl, ellipse, group, lathe, loft,
    keep_largest, merge, modify, move, noise, parts, refine, roughen, round_rect, slab, srgb, text, torus, tube,
)

YELLOW = M("#f7b718", 0.35)
BLACK = M("#1b1c1f", 0.4)
STEEL = M("#c4cad0", 0.3, 1)
RUBBER = M("#222427", 0.85)
WICKER = M("#a9743c", 0.8)
WHITE = M("#f3f1ea", 0.5)


# --- aircraft ----------------------------------------------------------------


def _pchip(xs, ys, x):
    """Monotone cubic through (xs, ys): smooth, but never bulges past a point."""
    n = len(xs)
    if x <= xs[0]:
        return ys[0]
    if x >= xs[-1]:
        return ys[-1]
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d, d[1:])] + [d[-1]]
    i = max(k for k in range(n - 1) if xs[k] <= x)
    h = xs[i + 1] - xs[i]
    t = (x - xs[i]) / h
    return (
        ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2
        + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1)
    )


class Hull:
    """A fuselage skin that glass, paint and lettering can be laid onto."""

    SECTIONS = [  # y, half width, half height, centre z, boxiness
        (-1.3, 0.36, 0.36, -0.02, 2.1), (-1.05, 0.38, 0.385, 0.0, 2.5), (-0.84, 0.39, 0.415, 0.025, 3.1),
        (-0.42, 0.4, 0.56, 0.17, 4.2), (0.2, 0.395, 0.56, 0.17, 4.2), (0.62, 0.35, 0.47, 0.13, 3.4),
        (1.2, 0.262, 0.33, 0.1, 2.8), (1.9, 0.15, 0.21, 0.11, 2.4), (2.42, 0.05, 0.13, 0.13, 2.2),
    ]

    def at(self, y):
        ys = [s[0] for s in self.SECTIONS]
        return [_pchip(ys, [s[k] for s in self.SECTIONS], y) for k in (1, 2, 3, 4)]

    def side(self, y, z):
        w, h, cz, p = self.at(y)
        return w * max(1 - min(abs((z - cz) / h), 1) ** p, 0) ** (1 / p)

    def top(self, x, y):
        w, h, cz, p = self.at(y)
        return cz + h * max(1 - min(abs(x / w), 1) ** p, 0) ** (1 / p)

    def skin(self, mat):
        rings = []
        for i in range(43):
            y = -1.3 + 3.72 * i / 42
            w, h, cz, p = self.at(y)
            rings.append([(x, y, z + cz) for x, z, _ in ellipse(w, h, 0, 36, p)])
        return loft(rings, mat, smooth=50)

    def patch(self, warp, mat, s=1, lift=0.01, power=6.0, n=9, m=7, top=False, smooth=60):
        """A thin rounded panel hugging the skin. `warp(u, v)`, u and v in
        -1..1, gives (y, z) on side `s`, or (x, y) seen from above."""
        bm = bmesh.new()

        def place(u, v, out):
            ring = max(abs(u), abs(v)) or 1
            k = 1 / max((abs(u / ring) ** power + abs(v / ring) ** power) ** (1 / power), 1)
            a, b = warp(u * k, v * k)
            if top:
                return bm.verts.new((a, b, self.top(a, b) + out))
            return bm.verts.new((s * (self.side(a, b) + out), a, b))

        grid = [[place(i / n * 2 - 1, j / m * 2 - 1, lift) for i in range(n + 1)] for j in range(m + 1)]
        for p, q in zip(grid, grid[1:]):
            for i in range(n):
                bm.faces.new((p[i], p[i + 1], q[i + 1], q[i]))
        rim = (
            [(i, 0) for i in range(n)] + [(n, j) for j in range(m)]
            + [(i, m) for i in range(n, 0, -1)] + [(0, j) for j in range(m, 0, -1)]
        )
        low = [place(i / n * 2 - 1, j / m * 2 - 1, -0.012) for i, j in rim]
        for k in range(len(rim)):
            (i, j), (i2, j2) = rim[k], rim[(k + 1) % len(rim)]
            bm.faces.new((grid[j][i], grid[j2][i2], low[(k + 1) % len(rim)], low[k]))
        return _finish(bm, mat, smooth=smooth)


FOIL = ([-0.5, -0.49, -0.44, -0.3, -0.1, 0.12, 0.32, 0.5], [0.0, 0.03, 0.062, 0.095, 0.1, 0.082, 0.048, 0.004])
FOIL_LOW = ([-0.5, -0.47, -0.36, -0.1, 0.25, 0.5], [0.0, -0.022, -0.036, -0.036, -0.02, -0.002])


def _wing_section(x, chord, thick, y, z, start=-0.5, end=0.5):
    """An aerofoil loop between two chord fractions, blunt where it is cut."""
    n = 11
    span = [start + (end - start) * (0.5 - 0.5 * math.cos(math.pi * i / (n - 1))) for i in range(n)]
    upper = [(x, y + c * chord, z + _pchip(*FOIL, c) * thick) for c in span]
    lower = [(x, y + c * chord, z + _pchip(*FOIL_LOW, c) * thick) for c in reversed(span)]
    return upper + lower


def plane():
    """A yellow high-wing bush plane, nose towards -Y, span about 5.3.

    Control surfaces are separate objects so the game can move them; it holds
    their hinge lines (HINGES in src/game/aircraft.ts).
    """
    hull = Hull()
    hull.skin(YELLOW)
    dark = M("#17191c", 0.45)
    glass = M("#27465a", 0.06)
    trim = M("#f4efe2", 0.4)

    # Radial engine in an open cowl
    lathe([(0.33, 1.72), (0.385, 1.755), (0.425, 1.73), (0.44, 1.62), (0.44, 1.34), (0.415, 1.22), (0.36, 1.2)], YELLOW, 40, at=(0, 0, -0.02), rot=(90, 0, 0), smooth=60)
    lathe([(0.33, 1.72), (0.34, 1.3), (0, 1.3)], dark, 32, at=(0, 0, -0.02), rot=(90, 0, 0))
    torus(0.441, 0.012, dark, at=(0, -1.3, -0.02), rot=(90, 0, 0), seg=40, rseg=6)
    lathe([(0, 1.66), (0.09, 1.64), (0.13, 1.56), (0.15, 1.4), (0, 1.4)], M("#8d949b", 0.35, 1), 20, at=(0, 0, -0.02), rot=(90, 0, 0))
    for k in range(7):
        with group() as pot:
            cyl(0.06, 0.2, M("#6d747b", 0.4, 1), at=(0, -1.5, 0.215), seg=12, bev=0.01)
            for j in range(4):
                cyl(0.074, 0.012, STEEL, at=(0, -1.5, 0.15 + j * 0.035), seg=12)
            tube([(0.035, -1.56, 0.29), (0.035, -1.62, 0.12)], 0.011, STEEL, seg=5, res=0)
        move(pot.parts, rot=(0, 360 / 7 * k + 12, 0), at=(0, 0, -0.02))
    for s in (-1, 1):  # exhaust stubs
        tube([(s * 0.2, -1.3, -0.36), (s * 0.23, -1.16, -0.43), (s * 0.24, -0.98, -0.45)], 0.035, M("#5f5a55", 0.4, 1), seg=8, res=3)

    # Glazing sits in a dark rubber surround that follows the skin.
    def pane(y0, y1, z0, z1, slant0=0.0, slant1=0.0):
        """Side window; the slants lean its front and rear edges."""
        def warp(u, v):
            t = (v + 1) / 2
            a, b = y0 + slant0 * t, y1 + slant1 * t
            return a + (b - a) * (u + 1) / 2, z0 + (z1 - z0) * t
        return warp

    def grown(warp, k):
        def bigger(u, v):
            y, z = warp(u, v)
            return y + k * u, z + k * v
        return bigger

    windows = [
        pane(-0.6, -0.27, 0.27, 0.6, 0.2, 0.0), pane(-0.19, 0.17, 0.27, 0.6), pane(0.25, 0.55, 0.27, 0.58, 0.0, -0.13),
    ]
    for s in (-1, 1):
        for warp in windows:
            hull.patch(grown(warp, 0.026), dark, s, 0.007)
            hull.patch(warp, glass, s, 0.013)

    hull.patch(lambda u, v: (u * 0.355, -0.615 + 0.205 * v), dark, lift=0.006, top=True, n=14, power=9)
    for s in (-1, 1):
        hull.patch(lambda u, v, s=s: (s * 0.17 + u * 0.148, -0.615 + 0.178 * v), glass, lift=0.012, top=True, n=8, power=9)

    # Cheat line and lettering, laid on the skin
    def stripe(y0, y1, z, half, taper):
        def warp(u, v):
            t = (u + 1) / 2
            y = y0 + (y1 - y0) * t
            return y, z + 0.09 * t * t + v * half * (1 - taper * t)
        return warp

    for s in (-1, 1):
        hull.patch(stripe(-1.17, 2.2, 0.03, 0.05, 0.62), dark, s, 0.005, power=30, n=40, m=2)
        hull.patch(stripe(-1.17, 2.15, -0.045, 0.011, 0.4), trim, s, 0.005, power=30, n=40, m=2)
        letters = text("C-MPOL", 0.21, 0.01, dark, rot=(0, 0, 0))
        refine(letters, 0.1)
        for v in letters.data.vertices:
            u, w, out = v.co
            y, z = 0.98 + s * u, 0.255 + w
            v.co = (s * (hull.side(y, z) + 0.004 + out), y, z)
        # Cabin door
        edge = [(-0.215, -0.24), (-0.215, 0.22), (0.21, 0.22), (0.21, -0.24)]
        loop = []
        for (y0, z0), (y1, z1) in zip(edge, edge[1:] + edge[:1]):
            for k in range(6):
                y, z = y0 + (y1 - y0) * k / 6, z0 + (z1 - z0) * k / 6
                loop.append((s * (hull.side(y, z) + 0.001), y, z))
        tube(loop, 0.006, M("#a9780a", 0.6), seg=4, cyclic=True, res=0)
        box((0.02, 0.09, 0.022), STEEL, at=(s * 0.408, 0.13, 0.13), r=0.008)
        box((0.05, 0.12, 0.02), dark, at=(s * 0.4, 0.02, -0.29), r=0.008)  # step

    # Wing, with bays cut out for the ailerons
    AILERON = (1.38, 2.34)
    HINGE = 0.23  # chord fraction

    def station(x, end=0.5, start=-0.5):
        a = abs(x)
        tip = max(a - 2.3, 0) / 0.36
        k = math.sqrt(max(1 - tip * tip, 0.03))
        return _wing_section(x, 0.96 * k, 1.2 * k, -0.2, 0.735 + a * 0.032, start, end)

    xs = [0.0, 0.4, 0.9, AILERON[0] - 0.06, AILERON[0], AILERON[0] + 0.001, AILERON[0] + 0.06, 1.85, AILERON[1] - 0.06, AILERON[1] - 0.001, AILERON[1], 2.4, 2.52, 2.6, 2.64, 2.655]
    right = [station(x, HINGE if AILERON[0] < x < AILERON[1] else 0.5) for x in xs]
    left = [station(-x, HINGE if AILERON[0] < x < AILERON[1] else 0.5) for x in reversed(xs[1:])]
    loft(left + right, YELLOW, smooth=40)
    for s in (-1, 1):
        for x in (0.62, 1.0, 1.38, 1.75, 2.1, 2.4):  # fabric over ribs
            end = HINGE - 0.02 if AILERON[0] < x < AILERON[1] else 0.46
            z0 = 0.735 + x * 0.032
            line = [(s * x, -0.2 + c * 0.96, z0 + _pchip(*FOIL, c) * 1.2) for c in [-0.46 + (end + 0.46) * k / 8 for k in range(9)]]
            tube(line, 0.007, M("#e8a90f", 0.5), seg=4, res=0)
        for x in (0.45, 1.36):  # flap gaps
            box((0.008, 0.3, 0.02), dark, at=(s * x, 0.13, 0.768 + x * 0.032), rot=(-9, 0, 0))
        box((0.92, 0.01, 0.012), dark, at=(s * 0.9, -0.01, 0.846), rot=(0, s * -1.8, 0))
        # Bold wing band, tip lights, landing light
        ball(0.03, M("#ff4332" if s > 0 else "#3dff86", emit=3), (s * 2.63, -0.24, 0.85), (0.8, 1.8, 0.8), seg=10)
        ball(0.04, M("#fff3cf", emit=0.9), (s * 1.12, -0.655, 0.779), (1, 0.6, 0.6), seg=12)

        # Struts, with a jury strut
        top = [(s * 1.52, -0.46, 0.76), (s * 1.52, 0.0, 0.76)]
        foot = (s * 0.36, -0.34, -0.23)
        for t in top:
            tube([foot, t], 0.026, YELLOW, seg=8, res=0, flat=1.9)
        for t in top:
            mid = [foot[i] + (t[i] - foot[i]) * 0.62 for i in range(3)]
            tube([mid, (mid[0], mid[1], 0.78)], 0.012, YELLOW, seg=6, res=0)
        box((0.07, 0.12, 0.05), dark, at=foot, r=0.02)

        # Bush gear: sprung legs and tundra tyres
        axle = (s * 0.79, -0.78, -0.84)
        tube([(s * 0.27, -0.92, -0.33), axle], 0.034, dark, seg=8, res=0, flat=1.5)
        tube([(s * 0.29, -0.42, -0.35), axle], 0.026, dark, seg=8, res=0)
        tube([(0, -0.66, -0.5), (s * 0.44, -0.74, -0.55)], 0.022, STEEL, seg=8, res=0)
        for k in range(5):
            torus(0.036, 0.011, M("#b8352a", 0.6), at=(s * (0.12 + k * 0.03), -0.682 - k * 0.005, -0.513 - k * 0.0035), rot=(0, 90, 0), seg=10, rseg=5)
        with group() as wheel:
            lathe([(0.12, -0.075), (0.2, -0.1), (0.265, -0.07), (0.285, 0), (0.265, 0.07), (0.2, 0.1), (0.12, 0.075)], RUBBER, 28)
            for k in range(28):
                box((0.012, 0.03, 0.12), RUBBER, at=(0.279 * math.cos(TAU * k / 28), 0.279 * math.sin(TAU * k / 28), 0), rot=(0, 0, 360 * k / 28))
            lathe([(0, 0.05), (0.06, 0.06), (0.13, 0.075), (0.13, -0.075), (0, -0.05)], trim, 24)
            cyl(0.035, 0.17, STEEL, seg=10, bev=0.01)
            for k in range(5):
                cyl(0.011, 0.03, STEEL, at=(0.075 * math.cos(TAU * k / 5), 0.075 * math.sin(TAU * k / 5), 0.066), seg=6)
        move(wheel.parts, rot=(0, 90 * s, 0))
        move(wheel.parts, at=(s * 0.85, -0.78, -0.85))

        # Tailplane (elevator is separate) and its bracing wires
        def tail_station(t, start=-0.5, end=0.5):
            chord = 0.62 * math.sqrt(max(1 - max(t - 0.72, 0) ** 2 / 0.09, 0.05))
            return _wing_section(s * (0.03 + 0.98 * t), chord, 0.42, 2.0 + (0.62 - chord) * 0.28, 0.15, start, end)

        loft([tail_station(t, end=0.12) for t in (0, 0.4, 0.75, 0.88, 0.96, 1.0)], YELLOW, smooth=40)
        for z in (0.62, -0.06):
            tube([(s * 0.62, 1.98, 0.16), (s * 0.02, 2.06, z)], 0.005, STEEL, seg=4, res=0)

    # Fin with a swept fillet, tailwheel, aerials
    fin = [(p.x, p.y) for p in _curve([(1.45, 0.29), (1.75, 0.4), (1.95, 0.66), (2.1, 0.93), (2.24, 1.02)], 5)] + [(2.3, 1.03), (2.3, 0.15), (1.5, 0.15)]
    slab(fin, 0.055, YELLOW, bev=0.018, rot=(90, 0, 90), smooth=60)
    tube([(0, 2.15, 0.0), (0, 2.3, -0.1), (0, 2.46, -0.17)], 0.018, STEEL, seg=6, res=2, flat=2)
    with group() as tw:
        torus(0.055, 0.03, RUBBER, rot=(0, 90, 0), seg=16, rseg=7)
        cyl(0.035, 0.05, STEEL, rot=(0, 90, 0), seg=10)
    move(tw.parts, at=(0, 2.48, -0.2))
    tube([(0, 0.32, 0.72), (0, 0.42, 1.02)], 0.007, dark, seg=5, res=0)
    tube([(1.95, -0.62, 0.79), (1.95, -0.88, 0.76)], 0.009, STEEL, seg=5, res=0)
    ball(0.028, M("#ff4332", emit=4), (0, 2.22, 1.045), seg=8)
    out = [merge("plane", fit=None, distance=1.1)]

    for s, name in ((1, "aileron_l"), (-1, "aileron_r")):
        a, b = AILERON
        loft([station(s * x, start=HINGE + 0.018) for x in (a + 0.012, (a + b) / 2, b - 0.012)], YELLOW, smooth=40)
        box((0.02, 0.1, 0.05), dark, at=(s * 1.85, 0.05, 0.775), r=0.008)
        out.append(merge(name, fit=None, distance=0.5, ao=0.3))
    for s in (-1, 1):
        def elevator_station(t):
            chord = 0.62 * math.sqrt(max(1 - max(t - 0.72, 0) ** 2 / 0.09, 0.05))
            return _wing_section(s * (0.03 + 0.98 * t), chord, 0.42, 2.0 + (0.62 - chord) * 0.28, 0.15, 0.155, 0.5)
        loft([elevator_station(t) for t in (0.09, 0.4, 0.75, 0.88, 0.96, 1.0)], YELLOW, smooth=40)
    out.append(merge("elevator", fit=None, distance=0.5, ao=0.3))
    rudder = [(2.325, 0.03), (2.325, 1.03)] + [(p.x, p.y) for p in _curve([(2.4, 1.02), (2.55, 0.92), (2.66, 0.66), (2.68, 0.38), (2.6, 0.13), (2.48, 0.03)], 5)]
    slab(rudder, 0.05, YELLOW, bev=0.016, rot=(90, 0, 90), smooth=60)
    slab([(2.34, 0.62), (2.34, 0.76), (2.64, 0.76), (2.665, 0.62)], 0.054, dark, rot=(90, 0, 90), smooth=0)
    out.append(merge("rudder", fit=None, distance=0.5, ao=0.3))

    # Propeller
    lathe([(0, 0.24), (0.05, 0.225), (0.1, 0.16), (0.13, 0.05), (0.135, -0.05), (0, -0.05)], trim, 24, rot=(90, 0, 0))
    torus(0.131, 0.008, dark, at=(0, -0.0, 0), rot=(90, 0, 0), seg=24, rseg=5)
    for k in range(2):
        with group() as blade:
            stations = ((0.06, 0.032, 0.03, 60), (0.16, 0.045, 0.026, 48), (0.34, 0.078, 0.02, 34), (0.56, 0.08, 0.015, 24), (0.72, 0.064, 0.011, 19), (0.8, 0.04, 0.008, 17), (0.83, 0.012, 0.005, 17))
            loft([[
                (half * math.cos(TAU * i / 12) * math.cos(math.radians(w)) - t * math.sin(TAU * i / 12) * math.sin(math.radians(w)),
                half * math.cos(TAU * i / 12) * math.sin(math.radians(w)) + t * math.sin(TAU * i / 12) * math.cos(math.radians(w)), z,
            ) for i in range(12)] for z, half, t, w in stations], M("#5a3a22", 0.35), smooth=60)
            loft([[
                (half * 1.03 * math.cos(TAU * i / 12) * math.cos(math.radians(w)) - t * 1.3 * math.sin(TAU * i / 12) * math.sin(math.radians(w)),
                half * 1.03 * math.cos(TAU * i / 12) * math.sin(math.radians(w)) + t * 1.3 * math.sin(TAU * i / 12) * math.cos(math.radians(w)), z,
            ) for i in range(12)] for z, half, t, w in ((0.735, 0.0615, 0.0105, 19), (0.8, 0.04, 0.008, 17), (0.835, 0.012, 0.005, 17))], trim, smooth=60)
        move(blade.parts, rot=(0, 180 * k, 0))
    out.append(merge("prop", fit=None, distance=0.4))
    return out


def _curve(points, res):
    return catmull([(*p, 0) for p in points], res)


def arm():
    """The sky's hand: a jointed crane that holds the plane while the game is
    paused. Each bone hangs from its own origin towards -Z; the game poses them."""
    paint, dark = M("#f7b718", 0.45), M("#1f2226", 0.5)
    pad = M("#d8452f", 0.7)

    def bone(length, wide, end):
        for s in (-1, 1):  # two side plates with lightening holes between flanges
            plate = [(-wide, 0), (wide, 0), (wide * 0.62, -length), (-wide * 0.62, -length)]
            slab(plate, 0.1, paint, bev=0.03, at=(0, s * wide * 0.62, 0), rot=(90, 0, 0), smooth=40)
        n = max(int(length / 1.1), 3)
        for i in range(n):
            z0, z1 = -length * (i + 0.12) / n, -length * (i + 0.88) / n
            side = 1 if i % 2 else -1
            w = wide * (0.8 - 0.3 * (i + 0.5) / n)
            tube([(side * w, 0, z0), (-side * w, 0, z1)], 0.075, dark, seg=8, res=0)
        cyl(wide * 0.95, wide * 1.7, dark, rot=(90, 0, 0), bev=0.08, seg=28)
        cyl(wide * 0.5, wide * 1.9, STEEL, rot=(90, 0, 0), bev=0.04, seg=16)
        cyl(end, wide * 1.5, dark, at=(0, 0, -length), rot=(90, 0, 0), bev=0.06, seg=24)
        for i in range(3):  # hazard band
            box((wide * 1.3, wide * 1.36, 0.16), dark, at=(0, 0, -length * 0.42 - i * 0.34), rot=(0, 24, 0), r=0.02)
        # Hydraulic ram along the back
        cyl(0.17, length * 0.42, dark, at=(wide * 1.12, 0, -length * 0.32), bev=0.04, seg=14)
        cyl(0.085, length * 0.4, STEEL, at=(wide * 1.12, 0, -length * 0.66), seg=12)
        for z in (-length * 0.1, -length * 0.86):
            box((wide * 1.1, 0.3, 0.3), dark, at=(wide * 0.65, 0, z), r=0.06)

    bone(11, 0.75, 0.55)
    out = [merge("arm_upper", fit=None, distance=1.6)]
    bone(9, 0.6, 0.45)
    out.append(merge("arm_fore", fit=None, distance=1.4))

    # Wrist: turntable, lamp and the hinge block the jaws swing from
    cyl(0.42, 0.7, dark, at=(0, 0, -0.35), bev=0.06, seg=24)
    cyl(0.62, 0.28, paint, at=(0, 0, -0.78), bev=0.06, seg=32)
    for k in range(10):
        cyl(0.04, 0.05, STEEL, at=(0.5 * math.cos(TAU * k / 10), 0.5 * math.sin(TAU * k / 10), -0.93), seg=6)
    box((1.0, 2.1, 0.3), paint, at=(0, 0, -1.08), r=0.08)
    for y in (-0.95, 0.95):
        cyl(0.16, 0.34, dark, at=(0, y, -1.12), rot=(90, 0, 0), bev=0.03, seg=16)
    ball(0.13, M("#ff5a3d", emit=4), (0, -0.0, -1.27), seg=12)
    out.append(merge("arm_wrist", fit=None, distance=1.0))

    # One jaw (mirrored in the game): two curved fingers that pass in front of
    # and behind the wing and close under the belly.
    for y in (-0.95, 0.95):
        path = [(0.0, y, 0.0), (0.42, y, -0.22), (0.76, y, -0.72), (0.78, y, -1.3), (0.52, y, -1.72), (0.16, y, -1.86)]
        tube(path, lambda t: 0.105 - 0.035 * t, paint, seg=10, res=4, flat=1.5)
        for k in (1, 2, 4):
            cyl(0.12, 0.3, dark, at=path[k], rot=(90, 0, 0), bev=0.02, seg=14)
        tube([(0.63, y, -1.33), (0.42, y, -1.6), (0.12, y, -1.73)], 0.07, pad, seg=8, res=3, flat=1.5)
    tube([(0.42, -0.95, -0.22), (0.42, 0.95, -0.22)], 0.07, dark, seg=10, res=0)
    out.append(merge("arm_jaw", fit=None, distance=0.8))
    return out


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


def paint(obj, shade):
    """Gives every vertex its own colour, from `shade(position)`."""
    layer = obj.data.color_attributes.new("Paint", "FLOAT_COLOR", "POINT")
    for v, d in zip(obj.data.vertices, layer.data):
        d.color = (*shade(v.co), 1)
    return obj


def _mix(a, b, t):
    t = min(max(t, 0), 1)
    return [p + (q - p) * t for p, q in zip(a, b)]


BARK = M("#6b4a30", 0.9)


def _crown(clumps, dark, light, seed, faces=900, puff=0.3, voxel=0.11):
    """A leafy crown: clumps studded with smaller puffs, fused into one closed
    skin, lighter towards the top of every puff."""
    rng = random.Random(seed)
    leaf = M("#ffffff", 0.9)
    blobs, puffs = [], []
    for r, at in clumps:
        blobs.append(ball(r * 0.9, leaf, at, (1, 1, 0.9), seg=14))
        n = max(int(17 * r * r / (puff * puff * 9)), 7)
        for i in range(n):
            z = 1 - 1.75 * (i + 0.5) / n
            a = i * 2.399963 + rng.uniform(-0.25, 0.25)
            k = math.sqrt(max(1 - z * z, 0))
            p = Vector(at) + Vector((k * math.cos(a), k * math.sin(a), z * 0.9)) * r * 0.86
            q = puff * rng.uniform(0.75, 1.15)
            puffs.append((p, q))
            blobs.append(ball(q, leaf, p, (1, 1, 0.82), seg=10))
    crown = keep_largest(blend(blobs, leaf, voxel=voxel, faces=faces, smooth_steps=2))
    low = min(v.co.z for v in crown.data.vertices)
    high = max(v.co.z for v in crown.data.vertices)
    a, b = srgb(dark), srgb(light)

    def shade(p):
        near, size = min(puffs, key=lambda q: (q[0] - p).length - q[1])
        local = (p.z - near.z) / size
        return _mix(a, b, 0.1 + 0.5 * (p.z - low) / (high - low) + 0.32 * local)

    return paint(crown, shade)


def _conifer(name, height, girth, tiers, dark, light, seed, droop=0.42):
    """A spruce: whorls of solid, drooping boughs round a tapering trunk."""
    rng = random.Random(seed)
    cyl(0.14, height * 0.5, BARK, at=(0, 0, height * 0.2), r2=0.07, seg=8)
    a, b = srgb(dark), srgb(light)
    needles = M("#ffffff", 0.9)
    core = lathe([(0, height * 0.93), (girth * 0.24, height * 0.45), (girth * 0.34, height * 0.21), (0, height * 0.19)], needles, 9)
    paint(core, lambda p: _mix(a, [0, 0, 0], 0.45))
    for k in range(tiers):
        t = k / (tiers - 1)
        z = height * (0.2 + 0.72 * t ** 0.94)
        reach = girth * (1 - t) ** 0.85 + 0.13
        n = max(int(9.4 - 4.6 * t), 5)
        for i in range(n):
            ang = TAU * (i + 0.5 * (k % 2)) / n + rng.uniform(-0.12, 0.12)
            r = reach * rng.uniform(0.88, 1.1)
            out = Vector((math.cos(ang), math.sin(ang), 0))
            side = Vector((-math.sin(ang), math.cos(ang), 0))
            wide = min(r * 0.36, math.pi * r / n * 1.05)
            bm = bmesh.new()
            rings = []
            for u, w, thick in ((0.05, 0.3, 0.7), (0.52, 1.0, 1.0), (0.82, 0.62, 0.6)):
                at = out * r * u + Vector((0, 0, z + height * 0.03 - r * droop * u ** 1.5))
                rings.append([bm.verts.new(at + o) for o in (
                    side * wide * w - Vector((0, 0, wide * 0.3 * w)), Vector((0, 0, wide * 0.24 * thick)),
                    -side * wide * w - Vector((0, 0, wide * 0.3 * w)), Vector((0, 0, -wide * 0.36 * thick)),
                )])
            tip = bm.verts.new(out * r + Vector((0, 0, z + height * 0.03 - r * droop)))
            for p, q in zip(rings, rings[1:]):
                for j in range(4):
                    bm.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
            for j in range(4):
                bm.faces.new((rings[-1][j], rings[-1][(j + 1) % 4], tip))
            bm.faces.new(rings[0])
            bough = _finish(bm, needles, smooth=35)
            tone = rng.uniform(-0.1, 0.14)
            paint(bough, lambda p: _mix(a, b, tone + 0.12 + 0.62 * (math.hypot(p.x, p.y) / r) ** 1.6 + 0.2 * t))
    top = cyl(0.07, height * 0.16, needles, at=(0, 0, height * 0.95), r2=0.0, seg=6)
    paint(top, lambda p: b)
    return merge(name, fit=None, distance=1.2, ao=0.6)


def _limbs(trunk, forks, thick=0.2):
    tube(trunk, lambda t: thick * (1.25 - t * 0.7) + thick * 0.5 * max(0, 0.15 - t) / 0.15, BARK, seg=9, res=3)
    for start, bend, end in forks:
        tube([start, bend, end], lambda t: thick * (0.45 - 0.25 * t), BARK, seg=6, res=3)


def trees():
    """What grows on the islands, instanced by src/game/scenery.ts."""
    out = [
        _conifer("pine", 4.7, 1.35, 8, "#1f4a2b", "#5c9a50", 2),
        _conifer("fir", 5.8, 1.02, 10, "#1b4236", "#5a9a78", 5, droop=0.34),
    ]
    trunk = [(0, 0, -0.3), (0.04, 0, 0.5), (-0.03, 0.03, 1.2), (0.05, 0, 2.0)]
    forks = [((0.0, 0, 1.05), (0.35, 0.1, 1.5), (0.7, 0.18, 2.0)), ((0, 0, 1.2), (-0.35, -0.12, 1.65), (-0.7, -0.3, 2.1)), ((0, 0, 1.1), (0.08, -0.4, 1.5), (0.15, -0.7, 1.95)), ((0, 0, 1.3), (-0.1, 0.4, 1.7), (-0.2, 0.7, 2.1))]
    clumps = [(0.82, (0, 0, 2.75)), (0.64, (0.8, 0.15, 2.25)), (0.66, (-0.72, -0.35, 2.35)), (0.58, (0.15, -0.8, 2.15)), (0.62, (-0.2, 0.8, 2.3)), (0.48, (0.6, 0.62, 2.8)), (0.46, (-0.78, 0.45, 1.98))]
    _limbs(trunk, forks)
    _crown(clumps, "#33601f", "#93bd4c", 3)
    out.append(merge("oak", fit=None, distance=1.2, ao=0.6))
    _limbs(trunk, forks, 0.17)
    _crown([(r * 0.94, (y * 0.85, -x * 0.85, z + 0.22 + 0.25 * (i == 0))) for i, (r, (x, y, z)) in enumerate(clumps)], "#a33a1c", "#f2a63a", 9)
    out.append(merge("maple", fit=None, distance=1.2, ao=0.6))

    # Birch: the bark is painted, not modelled
    chalk, mark = srgb("#ece8dd"), srgb("#3a3733")
    stem = tube([(0, 0, -0.3), (0.05, 0, 1.4), (-0.03, 0.04, 2.8), (0.03, 0, 3.9)], lambda t: 0.125 - 0.09 * t, M("#ffffff", 0.7), seg=10, res=11)
    paint(stem, lambda p: _mix(chalk, mark, 1.0 if noise.noise(Vector((p.x * 9, p.y * 9, p.z * 5.3))) > 0.27 or p.z < 0.05 else 0.0))
    for s, z in ((1, 1.75), (-1, 2.1)):
        limb = tube([(0, 0, z), (s * 0.2, 0.08 * s, z + 0.4), (s * 0.32, 0.12 * s, z + 0.8)], lambda t: 0.045 - 0.02 * t, M("#ffffff", 0.7), seg=6, res=2)
        paint(limb, lambda p: chalk)
    _crown([(0.42, (0, 0, 4.15)), (0.56, (0.16, 0.1, 3.5)), (0.56, (-0.28, -0.12, 3.05)), (0.5, (0.34, -0.28, 2.7)), (0.46, (-0.14, 0.4, 2.55))], "#5f8a2a", "#d3da62", 4, faces=760, puff=0.24, voxel=0.09)
    out.append(merge("birch", fit=None, distance=1.0, ao=0.55))

    # Palm: ringed trunk, solid serrated fronds, coconuts
    path = [Vector(p) for p in ((0, 0, -0.3), (0.12, 0, 0.9), (0.42, 0, 2.1), (0.95, 0, 3.2))]
    tube(path, lambda t: 0.15 - 0.065 * t + 0.014 * (int(round(t * 30)) % 2), M("#9b7a52", 0.9), seg=10, res=10)
    head = path[-1]
    a, b = srgb("#2f7030"), srgb("#a9c957")
    for k in range(12):
        inner = k > 7
        ang = k * 2.399963
        r = 1.3 if inner else 1.85
        out_, side = Vector((math.cos(ang), math.sin(ang), 0)), Vector((-math.sin(ang), math.cos(ang), 0))
        rings, steps = [], 15
        for i in range(steps + 1):
            t = i / steps
            at = head + out_ * r * (0.05 + 0.95 * t) + Vector((0, 0, (1.0 if inner else 0.66) * math.sin(t * 2.0) - (0.45 if inner else 1.3) * t * t))
            wide = (0.03 + 0.34 * math.sin(math.pi * min(t * 0.92 + 0.1, 1)) ** 0.8) * (1 if i % 2 else 0.4) * (1 - 0.55 * t) + 0.004
            dip = Vector((0, 0, -wide * 0.55))
            rings.append([at + side * wide + dip, at + Vector((0, 0, 0.018)), at - side * wide + dip, at - Vector((0, 0, 0.03))])
        frond = loft(rings, M("#ffffff", 0.75), smooth=30)
        paint(frond, lambda p: _mix(a, b, 0.25 + 0.5 * ((p - head).length / r) + 0.12 * (k % 3)))
    for k in range(4):
        ball(0.105, M("#6d4a2a", 0.7), head + Vector((0.13 * math.cos(k * 1.6), 0.13 * math.sin(k * 1.6), -0.12)), seg=12)
    out.append(merge("palm", fit=None, distance=1.0, ao=0.5))

    _crown([(0.42, (0, 0, 0.26)), (0.33, (0.38, 0.1, 0.18)), (0.31, (-0.32, 0.2, 0.18)), (0.29, (0.05, -0.36, 0.16))], "#3a6b2a", "#93b955", 6, faces=420, puff=0.17, voxel=0.07)
    out.append(merge("bush", fit=None, distance=0.6, ao=0.55))

    for r, at, seg, seed in ((0.6, (0, 0, 0.1), 14, 3), (0.34, (0.74, -0.3, 0.0), 12, 8), (0.2, (-0.55, -0.62, 0.0), 10, 5)):
        stone = roughen(ball(r, M("#ffffff", 0.9), at, (1.2, 0.95, 0.78), seg=seg), r * 0.5, 1.5 / r * 0.6, seed=seed)
        modify(stone, "DECIMATE", ratio=0.5)
        paint(stone, lambda p: _mix(srgb("#75726c"), srgb("#b1afa4"), p.z * 1.5 + 0.2))
        stone.data.shade_flat()
    out.append(merge("rock", fit=None, distance=0.8, ao=0.6))

    # Saguaro: ribbed column with two arms
    flesh = M("#5e8f4e", 0.8)

    def ribbed(points, r):
        spine = [p for p in catmull(points, 5)]
        rings = []
        for i, p in enumerate(spine):
            t = i / (len(spine) - 1)
            ahead = (spine[min(i + 1, len(spine) - 1)] - spine[max(i - 1, 0)]).normalized()
            across = ahead.cross(Vector((0, 1, 0.001))).normalized()
            other = ahead.cross(across)
            taper = r * (min(1, (1 - t) * 7 + 0.12) ** 0.5) * (0.86 + 0.14 * min(t * 5, 1))
            rings.append([p + (across * math.cos(TAU * j / 20) + other * math.sin(TAU * j / 20)) * taper * (1 if j % 2 else 0.84) for j in range(20)])
        loft(rings, flesh, smooth=30)

    ribbed([(0, 0, -0.3), (0, 0, 1.0), (0.02, 0, 2.2), (0, 0, 3.3)], 0.3)
    ribbed([(0.2, 0, 1.3), (0.62, 0, 1.36), (0.8, 0, 1.75), (0.8, 0, 2.5)], 0.19)
    ribbed([(-0.2, 0, 1.7), (-0.55, 0, 1.74), (-0.7, 0, 2.1), (-0.7, 0, 2.7)], 0.17)
    for x, z in ((0, 3.33), (0.8, 2.52), (-0.7, 2.72)):
        for k in range(4):
            ball(0.06, M("#f3b0c0", 0.7), (x + 0.08 * math.cos(k * 1.57), 0.08 * math.sin(k * 1.57), z), (1, 1, 0.7), seg=8)
    out.append(merge("cactus", fit=None, distance=0.8, ao=0.6))
    return out


def houses():
    """A cottage whose walls and roof the game recolours."""
    _cottage()
    return [merge("house", fit=None, distance=1.6, samples=24, longest=2.4)]


def windmill():
    stone, white = M("#9a9488", 0.9), M("#f3efe4", 0.7)
    wood, dark = M("#8a6238", 0.8), M("#4b3423", 0.8)
    glass = M("#243a48", 0.1)
    lathe([(0, -1), (3.0, -1), (2.95, 0.7), (2.75, 0.85), (0, 0.85)], stone, 32)
    for r, (radius, z) in enumerate(((2.95, 0.15), (2.9, 0.47))):
        for k in range(20):
            a = TAU * (k + 0.5 * r) / 20
            box((0.3, 0.86, 0.3), stone, at=(radius * math.cos(a), radius * math.sin(a), z), rot=(0, 0, math.degrees(a)), r=0.05, seg=1, jitter=0.4)
    lathe([(0, 0.85), (2.5, 0.85), (2.32, 2.6), (2.1, 4.6), (1.9, 6.4), (1.76, 7.6), (0, 7.6)], white, 8, rot=(0, 0, 22.5), smooth=0)
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        tube([(2.5 * math.cos(a), 2.5 * math.sin(a), 0.85), (1.76 * math.cos(a), 1.76 * math.sin(a), 7.6)], 0.075, wood, seg=6, res=0)
    # Balcony
    lathe([(0, 3.25), (3.0, 3.25), (3.0, 3.4), (0, 3.4)], wood, 24, smooth=20)
    for k in range(16):
        a = TAU * k / 16
        cyl(0.045, 0.8, wood, at=(2.9 * math.cos(a), 2.9 * math.sin(a), 3.75), seg=6)
        tube([(2.9 * math.cos(a), 2.9 * math.sin(a), 3.25), (2.3 * math.cos(a), 2.3 * math.sin(a), 2.55)], 0.05, wood, seg=5, res=0)
    for z in (3.8, 4.14):
        torus(2.9, 0.045, wood, at=(0, 0, z), seg=32, rseg=6)
    for a, z in ((-90, 5.4), (-90 + 90, 5.4), (90, 5.4), (180, 5.4), (0, 2.1), (180, 2.1)):
        with group() as win:
            box((0.14, 0.62, 0.86), white, r=0.02)
            box((0.17, 0.46, 0.7), glass)
            box((0.2, 0.05, 0.7), white)
            box((0.2, 0.46, 0.05), white)
            box((0.3, 0.76, 0.08), wood, at=(0.04, 0, -0.46), r=0.015)
        move(win.parts, at=(2.0 if z > 4 else 2.3 * 0.97, 0, z))
        move(win.parts, rot=(0, 0, a))
    with group() as door:
        box((1.05, 0.2, 2.0), wood, at=(0, 0, 1.0), r=0.03)
        box((0.85, 0.24, 1.8), M("#2f6b4a", 0.5), at=(0, -0.01, 0.95), r=0.02)
        for z in (0.45, 1.4):
            box((0.8, 0.05, 0.08), BLACK, at=(0, -0.13, z), r=0.01)
        ball(0.05, M("#e8b23a", 0.3, 1), (0.3, -0.17, 0.95), seg=8)
        for k in range(3):
            box((1.5 + k * 0.2, 0.4, 0.28), stone, at=(0, -0.4 - k * 0.36, -0.15 - k * 0.27), r=0.03)
    move(door.parts, at=(0, -2.33, 0.86))
    # Boat-shaped cap
    loft([ellipse(rx, ry, z, 28, 2.3, cy=0.1) for z, rx, ry in ((7.5, 1.9, 2.15), (7.7, 1.98, 2.25), (8.2, 1.85, 2.15), (8.8, 1.45, 1.85), (9.3, 0.85, 1.35), (9.55, 0.3, 0.8))], M("#7c4a2c", 0.8), smooth=50)
    for k in range(5):
        z = 7.95 + k * 0.32
        loft([ellipse(rx, ry, zz, 28, 2.3, cy=0.1) for zz, rx, ry in ((z, 1.97 - k * k * 0.07, 2.26 - k * k * 0.05), (z + 0.05, 1.95 - k * k * 0.07, 2.24 - k * k * 0.05))], M("#5f3820", 0.85), smooth=50)
    cyl(0.17, 1.2, dark, at=(0, -2.5, 8.35), rot=(90, 0, 0), seg=12)
    out = [merge("windmill", fit=None, distance=1.8, longest=0.75)]
    # Sails turn about Y through the origin
    cyl(0.32, 0.36, dark, rot=(90, 0, 0), bev=0.05, seg=16)
    ball(0.2, M("#c8472f", 0.5), (0, -0.2, 0), (1, 0.7, 1), seg=12)
    for k in range(4):
        with group() as sail:
            box((0.16, 0.14, 5.6), wood, at=(0, 0, 2.8), r=0.02)
            for i in range(9):
                box((1.15, 0.05, 0.06), wood, at=(0.5, -0.03, 1.1 + i * 0.53))
            for x in (0.55, 1.06):
                box((0.05, 0.05, 4.35), wood, at=(x, -0.03, 3.22))
            bm = bmesh.new()
            grid = [[(0.08 + 0.98 * i / 5, 0.03 + 0.1 * math.sin(math.pi * i / 5), 1.1 + 4.2 * j / 8) for i in range(6)] for j in range(9)]
            for lift in (0, 0.03):
                verts = [[bm.verts.new((x, y + lift, z)) for x, y, z in row] for row in grid]
                for p, q in zip(verts, verts[1:]):
                    for i in range(5):
                        bm.faces.new((p[i], p[i + 1], q[i + 1], q[i]))
            _finish(bm, M("#f6efdc", 0.85), smooth=60)
        move(sail.parts, rot=(0, 90 * k + 20, 0))
    out.append(merge("windmill_sails", fit=None, distance=0.8))
    return out


def pier():
    wood, dark = M("#9a7348", 0.85), M("#5d432a", 0.9)
    rng = random.Random(3)
    for i in range(44):
        box((2.3, 0.33, 0.09), wood, at=(rng.uniform(-0.03, 0.03), -i * 0.36, 0.9), rot=(0, 0, rng.uniform(-0.8, 0.8)), r=0.012, seg=1, jitter=0.4)
    for s in (-1, 1):
        box((0.16, 15.8, 0.2), dark, at=(s * 0.85, -7.75, 0.76))
        for k in range(6):
            y = -0.4 - k * 3.0
            cyl(0.15, 5.2, dark, at=(s * 1.18, y, -0.9), seg=12, bev=0.03, jitter=0.2)
            cyl(0.16, 0.1, M("#e9e4d6", 0.7), at=(s * 1.18, y, 1.72), seg=12, bev=0.03)
            for r in range(3):
                torus(0.17, 0.03, M("#d8c9a0", 0.9), at=(s * 1.18, y, 1.12 + r * 0.055), seg=14, rseg=5)
            if k:
                tube([(s * 1.18, y + 3.0, 1.55), (s * 1.18, y + 1.5, 1.28), (s * 1.18, y, 1.55)], 0.03, M("#d8c9a0", 0.9), seg=5, res=5)
    for x, y, h in ((-0.7, -14.6, 0.5), (0.1, -14.9, 0.45), (-0.45, -14.1, 0.95)):
        with group() as crate:
            box((0.62, 0.62, 0.45), M("#b98a55", 0.8), r=0.02)
            for z in (-0.14, 0.0, 0.14):
                box((0.66, 0.66, 0.1), wood, at=(0, 0, z), r=0.01)
        move(crate.parts, at=(x, y, 1.17 if h < 0.9 else 1.64), rot=(0, 0, x * 25))
    cyl(0.045, 2.6, BLACK, at=(1.0, -15.2, 2.2), seg=8)
    ball(0.16, M("#ffe2a0", emit=2.4), (1.0, -15.2, 3.6), (1, 1, 1.2), seg=12)
    lathe([(0.0, 3.92), (0.24, 3.72), (0, 3.72)], BLACK, 12, at=(1.0, -15.2, 0))
    return [merge("pier", fit=None, distance=1.2)]


def _shell(stations, mat, inset=0.05):
    """An open boat hull with a real inside, from (y, half beam, keel, sheer)
    stations; the bow is at -Y."""
    bm = bmesh.new()
    n = 14
    skins = []
    for gap in (0, inset):
        rings = []
        for y, beam, keel, sheer in stations:
            row = []
            for i in range(-n // 2, n // 2 + 1):
                a = abs(i) / (n / 2) * math.pi / 2
                x = max(beam - gap, 0.006) * math.sin(a) ** 0.72 * (1 if i > 0 else -1)
                floor = min(keel + gap, sheer - 0.02)
                row.append(bm.verts.new((x, y * (1 - gap * 0.3), floor + (sheer - floor) * (1 - math.cos(a)) ** 0.86)))
            rings.append(row)
        skins.append(rings)
        for p, q in zip(rings, rings[1:]):
            for i in range(n):
                bm.faces.new((p[i], p[i + 1], q[i + 1], q[i]))
        for end in (rings[0], rings[-1]):
            bm.faces.new(end)
    outer, inner = skins
    for p, q, u, v in zip(outer, outer[1:], inner, inner[1:]):
        for i in (0, n):
            bm.faces.new((p[i], q[i], v[i], u[i]))
    for k in (0, -1):
        bm.faces.new((outer[k][0], outer[k][n], inner[k][n], inner[k][0]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    return _finish(bm, mat, smooth=50)


def boats():
    """Working boats to go with the yacht: a trawler, a runabout, a rowing boat."""
    teak, glass = M("#b07a45", 0.6), M("#20303c", 0.1)
    white, green = M("#f4f1e9", 0.35), M("#2c6b57", 0.4)
    out = []
    st = [(-3.4, 0.03, 0.5, 1.5), (-3.0, 0.42, 0.1, 1.4), (-2.2, 0.95, -0.3, 1.2), (-1.0, 1.25, -0.5, 1.0), (0.6, 1.3, -0.5, 0.9), (2.0, 1.2, -0.4, 0.95), (2.9, 0.98, -0.15, 1.05)]
    _shell(st, green)
    for s in (-1, 1):
        tube([(s * (b + 0.02), y, z + 0.03) for y, b, _, z in st], 0.06, white, seg=6, res=3)
        tube([(s * (b * 0.97 + 0.03), y, z - 0.28) for y, b, _, z in st[1:]], 0.045, teak, seg=6, res=3)
        for k in range(3):
            torus(0.2, 0.08, RUBBER, at=(s * 1.36, -0.6 + k * 1.1, 0.55), rot=(0, 90, 0), seg=16, rseg=7)
        for y, b, _, z in st[1:4]:
            cyl(0.02, 0.45, STEEL, at=(s * b * 0.93, y, z + 0.2), seg=6)
        tube([(s * b * 0.93, y, z + 0.42) for y, b, _, z in st[1:4]], 0.02, STEEL, seg=5, res=3)
    slab([(b * 0.93, y * 0.985) for y, b, _, _ in st] + [(-b * 0.93, y * 0.985) for y, b, _, _ in reversed(st)], 0.06, teak, at=(0, 0, 0.8), smooth=0)
    box((1.5, 1.7, 1.5), white, at=(0, -0.9, 1.6), r=0.08)
    box((1.75, 2.0, 0.1), M("#c8472f", 0.5), at=(0, -0.9, 2.4), r=0.04)
    for x in (-0.48, 0.0, 0.48):
        box((0.4, 0.05, 0.5), glass, at=(x, -1.76, 1.88), r=0.02)
    for s in (-1, 1):
        for y in (-1.3, -0.7):
            box((0.05, 0.45, 0.5), glass, at=(s * 0.76, y, 1.88), r=0.02)
    box((0.6, 0.05, 1.2), teak, at=(0, -0.04, 1.5), r=0.02)
    cyl(0.16, 0.7, BLACK, at=(0.5, -0.4, 2.75), seg=14, bev=0.03)
    torus(0.165, 0.035, M("#f7b718", 0.5), at=(0.5, -0.4, 2.85), seg=16, rseg=6)
    cyl(0.06, 3.2, teak, at=(0, 0.6, 2.4), r2=0.04, seg=9)
    tube([(0, 0.6, 1.5), (0, 2.6, 2.9)], 0.045, teak, seg=8, res=0)
    for end in ((0, 2.6, 2.9), (0, -3.2, 1.5)):
        tube([(0, 0.6, 3.9), end], 0.012, BLACK, seg=4, res=0)
    tube([(0, 2.6, 2.9), (0, 2.6, 1.5)], 0.012, BLACK, seg=4, res=0)
    roughen(ball(0.55, M("#c9a35a", 0.95), (0, 1.7, 0.98), (1.2, 1.0, 0.5), seg=16), 0.12, 5)
    for x, y in ((-0.75, 0.7), (0.75, 1.0)):
        box((0.5, 0.65, 0.4), M("#3d8bd9", 0.5), at=(x, y, 1.05), r=0.04)
    ball(0.07, M("#ff4332", emit=3), (0, 0.6, 4.05), seg=8)
    out.append(merge("trawler", fit=None, distance=1.4))

    st = [(-2.3, 0.02, 0.3, 0.75), (-2.0, 0.34, 0.02, 0.72), (-1.3, 0.68, -0.2, 0.66), (-0.3, 0.85, -0.28, 0.6), (0.8, 0.86, -0.26, 0.58), (1.8, 0.8, -0.18, 0.58)]
    _shell(st, M("#a5552b", 0.25))
    for s in (-1, 1):
        tube([(s * b, y, z + 0.02) for y, b, _, z in st], 0.035, white, seg=6, res=3)
    deck = [(b * 0.96, y) for y, b, _, _ in st] + [(-b * 0.96, y) for y, b, _, _ in reversed(st)]
    slab(deck, 0.05, M("#c98d4f", 0.3), at=(0, 0, 0.58), smooth=0)
    for x in (-0.45, -0.15, 0.15, 0.45):
        box((0.02, 1.3 + 0.5 * (abs(x) < 0.3), 0.012), white, at=(x, -1.0, 0.612))
    box((1.25, 1.5, 0.03), M("#4a2f1c", 0.8), at=(0, 0.6, 0.61))
    for y in (0.25, 1.05):
        box((1.15, 0.42, 0.16), M("#f1e6cf", 0.7), at=(0, y, 0.68), r=0.05)
        box((1.15, 0.12, 0.42), M("#f1e6cf", 0.7), at=(0, y + 0.23, 0.84), rot=(-10, 0, 0), r=0.05)
    loft([
        [(x * 0.62, -0.32 + abs(x) * 0.28 + lean, z) for x in (-1, -0.6, 0, 0.6, 1)] + [(x * 0.62, -0.28 + abs(x) * 0.28 + lean, z) for x in (1, 0.6, 0, -0.6, -1)]
        for lean, z in ((0, 0.6), (0.16, 0.98))], glass, smooth=20)
    torus(0.12, 0.018, BLACK, at=(-0.3, 0.02, 0.9), rot=(60, 0, 0), seg=16, rseg=6)
    box((0.3, 0.34, 0.5), BLACK, at=(0, 1.95, 0.7), r=0.07)
    box((0.12, 0.16, 0.7), M("#8d949b", 0.4, 1), at=(0, 1.98, 0.15), r=0.03)
    out.append(merge("runabout", fit=None, distance=1.0))

    st = [(-1.7, 0.03, 0.16, 0.56), (-1.4, 0.26, 0.0, 0.5), (-0.7, 0.5, -0.1, 0.43), (0.2, 0.56, -0.1, 0.42), (1.0, 0.48, -0.06, 0.44), (1.5, 0.36, 0.02, 0.48)]
    blue = M("#3d7fb3", 0.45)
    _shell(st, blue)
    for s in (-1, 1):
        tube([(s * (b - 0.02), y, z + 0.01) for y, b, _, z in st], 0.035, white, seg=6, res=3)
        tube([(s * 0.5, 0.15, 0.48), (s * 1.5, 0.75, 0.2)], 0.025, teak, seg=6, res=0)
        box((0.34, 0.14, 0.025), teak, at=(s * 1.62, 0.82, 0.16), rot=(0, s * 14, s * 31), r=0.01)
    for y, w in ((-0.75, 0.86), (0.25, 1.04), (1.05, 0.86)):
        box((w, 0.24, 0.05), teak, at=(0, y, 0.3), r=0.015)
    out.append(merge("rowboat", fit=None, distance=0.8))
    return out


def gull():
    """Wings out flat along X; the game's shader flaps them."""
    white, grey, tip = srgb("#fbfbf8"), srgb("#9aa7b2"), srgb("#22262b")
    body = loft([[(x * r, y, z * r * 0.92 + cz) for x, z in [(math.cos(TAU * i / 12), math.sin(TAU * i / 12)) for i in range(12)]] for y, r, cz in ((-0.62, 0.02, 0.05), (-0.56, 0.075, 0.055), (-0.45, 0.1, 0.06), (-0.34, 0.1, 0.04), (-0.12, 0.15, 0.0), (0.12, 0.14, 0.0), (0.38, 0.08, 0.03), (0.5, 0.04, 0.05))], M("#ffffff", 0.6), smooth=60)
    paint(body, lambda p: white)
    tail = loft([[(x * w, y, 0.05 + z) for x, z in ((-1, 0), (0, 0.015), (1, 0), (0, -0.015))] for y, w in ((0.36, 0.05), (0.55, 0.12), (0.76, 0.2))], M("#ffffff", 0.6), smooth=30)
    paint(tail, lambda p: white)
    for s in (-1, 1):
        rows = []
        for x, front, back, z in ((0.08, -0.26, 0.14, 0.05), (0.4, -0.32, 0.12, 0.09), (0.75, -0.36, 0.05, 0.11), (1.1, -0.22, 0.09, 0.1), (1.45, -0.02, 0.2, 0.07), (1.72, 0.2, 0.3, 0.04)):
            rows.append([(s * x, front, z), (s * x, (front * 2 + back) / 3, z + 0.03), (s * x, back, z), (s * x, (front * 2 + back) / 3, z - 0.012)])
        wing = loft(rows, M("#ffffff", 0.6), smooth=40)
        paint(wing, lambda p: tip if abs(p.x) > 1.44 else grey if p.z > 0.045 else white)
        ball(0.014, M("#111111", 0.2), (s * 0.085, -0.5, 0.085), seg=6)
    loft([[(math.cos(TAU * i / 8) * r, y, 0.045 + math.sin(TAU * i / 8) * r) for i in range(8)] for y, r in ((-0.58, 0.035), (-0.7, 0.022), (-0.77, 0.006))], M("#f0a21e", 0.5), smooth=60)
    return [merge("gull", fit=None, distance=0.6, ao=0.4)]


def brick():
    """The toy brick the plane breaks into: 2 by 2 studs, about 1 unit wide."""
    skin = M("#ffffff", 0.3)
    box((1, 1, 0.6), skin, r=0.03, seg=1)
    for x in (-0.25, 0.25):
        for y in (-0.25, 0.25):
            cyl(0.155, 0.12, skin, at=(x, y, 0.35), seg=10, bev=0.02, bseg=1)
    return [merge("brick", fit=None, distance=0.3, ao=0.4)]


def arch():
    """A natural stone arch for the red island."""
    rng = random.Random(6)
    rock = M("#ffffff", 0.9)
    path = [(-5.4, 0, -1.5), (-5.0, 0.2, 2.2), (-3.4, 0.3, 5.6), (-0.4, 0.1, 7.2), (2.6, -0.3, 6.2), (4.6, -0.3, 3.0), (5.4, 0, -1.5)]
    blobs = []
    for i, p in enumerate(catmull(path, 5)):
        t = i / 30
        r = 1.15 + 1.15 * abs(t * 2 - 1) ** 1.8
        blobs.append(ball(r * rng.uniform(0.9, 1.12), rock, p, (1, 1.15, 1), seg=14))
    obj = keep_largest(blend(blobs, rock, voxel=0.28, faces=4200, smooth_steps=5))
    for v in obj.data.vertices:  # weathered strata
        z = v.co.z
        k = 1 + 0.06 * math.sin(z * 4.2) + 0.03 * math.sin(z * 9.7 + 1)
        v.co.y *= k
    roughen(obj, 0.5, 0.7)
    obj.data.shade_flat()
    a, b, c = srgb("#8f3b22"), srgb("#c56a3e"), srgb("#dd9a68")
    paint(obj, lambda p: _mix(_mix(a, b, 0.5 + 0.5 * math.sin(p.z * 1.5)), c, 0.35 * _smoothstep(0.3, 1, math.sin(p.z * 0.9 + 2))))
    return [merge("arch", fit=None, distance=3, ao=0.6)]


def _cottage():
    """The keeper's house, front towards -Y, centred on the origin."""
    wall, trim = M("#ffffff", 0.7, slot="wall"), M("#fbfaf6", 0.5)
    stone, tile = M("#8f897e", 0.9), M("#ffffff", 0.7, slot="roof")
    blue, glass = M("#2d5f8f", 0.5), M("#243a48", 0.1)
    warm = M("#ffd98a", emit=0.9)
    wood = M("#8a6238", 0.8)
    w, d, h = 4.6, 3.3, 2.25  # walls start at z 0.35
    rng = random.Random(31)

    box((w + 0.3, d + 0.3, 1.5), stone, at=(0, 0, -0.42), r=0.04)
    for i in range(26):  # foundation stones
        x = -w / 2 - 0.05 + (i % 13) * 0.385
        for y in (-1, 1):
            box((0.34, 0.08, 0.15), stone, at=(x, y * (d / 2 + 0.15), 0.05 + 0.17 * (i // 13)), r=0.025, seg=1, jitter=0.5)
    box((w, d, h), wall, at=(0, 0, 0.35 + h / 2))
    for i in range(12):  # clapboards
        z = 0.44 + i * 0.187
        box((w + 0.07, d + 0.07, 0.165), wall, at=(0, 0, z), rot=(0, 0, 0), jitter=0.05)
    for x in (-1, 1):
        for y in (-1, 1):
            box((0.17, 0.17, h), trim, at=(x * (w / 2 + 0.01), y * (d / 2 + 0.01), 0.35 + h / 2), r=0.015)
    # Gables and roof
    top, rise, over = 0.35 + h, 1.6, 0.34
    for s in (-1, 1):
        slab([(-d / 2 - 0.02, 0), (d / 2 + 0.02, 0), (0, rise)], 0.1, wall, at=(s * (w / 2 - 0.03), 0, top), rot=(90, 0, 90), smooth=0)
        for i in range(8):
            z = 0.1 + i * 0.187
            half = (d / 2) * (1 - z / rise)
            box((0.06, half * 2, 0.165), wall, at=(s * (w / 2 + 0.03), 0, top + z), jitter=0.05)
        cyl(0.27, 0.1, trim, at=(s * (w / 2 + 0.06), 0, top + 0.72), rot=(0, 90, 0), seg=20, bev=0.02)
        cyl(0.2, 0.12, glass, at=(s * (w / 2 + 0.06), 0, top + 0.72), rot=(0, 90, 0), seg=20)
        box((0.13, 0.42, 0.03), trim, at=(s * (w / 2 + 0.065), 0, top + 0.72))
        box((0.13, 0.03, 0.42), trim, at=(s * (w / 2 + 0.065), 0, top + 0.72))
    slope = math.hypot(d / 2 + over, rise * (d / 2 + over) / (d / 2))
    angle = math.degrees(math.atan2(rise, d / 2))
    rows, cols = 9, 15
    span = w + 0.75
    for s in (-1, 1):
        with group() as side:
            box((span, slope, 0.07), M("#7c2f24", 0.8), at=(0, -slope / 2, 0.0))
            for r in range(rows):  # overlapping tiles
                y = -(r + 0.5) * slope / rows
                for c in range(cols):
                    x = -span / 2 + (c + 0.5 + (0.25 if r % 2 else -0.25)) * span / cols
                    x = min(max(x, -span / 2 + 0.14), span / 2 - 0.14)
                    box((span / cols * 0.95, slope / rows * 1.16, 0.045), tile, at=(x, y, 0.062), rot=(5.5, 0, rng.uniform(-1.2, 1.2)), jitter=0.42)
            box((span + 0.04, 0.05, 0.15), trim, at=(0, -slope + 0.01, -0.02), r=0.01)
            for x in (-1, 1):
                box((0.06, slope, 0.19), trim, at=(x * (span / 2 + 0.02), -slope / 2, -0.01), r=0.01)
        move(side.parts, rot=(angle, 0, 0))
        if s > 0:
            move(side.parts, rot=(0, 0, 180))
        move(side.parts, at=(0, 0, top + rise + 0.05))
        tube([(-span / 2, s * (d / 2 + over + 0.07), top - 0.36), (span / 2, s * (d / 2 + over + 0.07), top - 0.36)], 0.055, M("#d9dcdc", 0.4), seg=8, res=0)  # gutter
        tube([(s * (w / 2 + 0.12), -d / 2 - 0.3, top - 0.38), (s * (w / 2 + 0.12), -d / 2 - 0.1, top - 0.6), (s * (w / 2 + 0.12), -d / 2 - 0.1, 0.2)], 0.035, M("#d9dcdc", 0.4), seg=6, res=0)
    for c in range(14):  # ridge tiles
        cyl(0.1, span / 14 * 1.06, tile, at=(-span / 2 + (c + 0.5) * span / 14, 0, top + rise + 0.09), rot=(0, 90, 0), seg=10, jitter=0.3)
    # Chimney
    brick = M("#9a4a3a", 0.85)
    for r in range(9):
        box((0.62 - 0.02 * (r % 2), 0.62 - 0.02 * (r % 2), 0.15), brick, at=(1.35, 0.55, top + 0.8 + r * 0.155), r=0.012, seg=1, jitter=0.25)
    box((0.76, 0.76, 0.12), stone, at=(1.35, 0.55, top + 2.2), r=0.03)
    for y in (0.4, 0.7):
        lathe([(0.1, 0), (0.12, 0.05), (0.09, 0.28), (0.11, 0.32), (0.07, 0.32), (0.06, 0.1)], tile, 12, at=(1.35, y, top + 2.25))

    def window(x, z=1.5, shutters=True, lit=False):
        """Sash window in the XZ plane at y 0, facing -Y."""
        box((0.78, 0.05, 0.98), warm if lit else glass, at=(x, -0.015, z))
        for dx in (-0.42, 0.42):
            box((0.09, 0.13, 1.12), trim, at=(x + dx, -0.04, z), r=0.012, seg=1)
        for dz in (-0.52, 0.0, 0.54):
            box((0.9, 0.12 if dz else 0.09, 0.08 if dz else 0.05), trim, at=(x, -0.04, z + dz), r=0.012, seg=1)
        box((0.035, 0.08, 1.0), trim, at=(x, -0.03, z))
        box((1.06, 0.22, 0.06), trim, at=(x, -0.08, z - 0.59), r=0.012, seg=1)
        if shutters:
            for s in (-1, 1):
                box((0.36, 0.045, 1.08), blue, at=(x + s * 0.67, -0.05, z), r=0.01, seg=1)
                for k in range(8):
                    box((0.27, 0.03, 0.07), blue, at=(x + s * 0.67, -0.078, z - 0.42 + k * 0.12), rot=(28, 0, 0))

    with group() as front:
        for x in (-1.45, 1.45):
            window(x, lit=x > 0)
            box((0.92, 0.24, 0.2), wood, at=(x, -0.2, 0.76), r=0.02)
            for k in range(11):  # window boxes
                fx = x - 0.4 + k * 0.08
                ball(0.075, M("#4f8a3a", 0.9), (fx, -0.2 - 0.04 * (k % 2), 0.9), seg=6, jitter=0.4)
                if k % 2 == 0:
                    ball(0.05, M(("#e2452f", "#ffd34d", "#f6a5bd")[(k // 2) % 3], 0.7), (fx, -0.27, 0.97), seg=6)
        # Panelled door under a small porch
        box((0.92, 0.09, 1.86), trim, at=(0, -0.02, 1.27), r=0.015)
        box((0.74, 0.09, 1.72), blue, at=(0, -0.05, 1.22), r=0.01)
        for x in (-0.17, 0.17):
            box((0.25, 0.04, 0.55), blue, at=(x, -0.1, 0.82), r=0.015)
            box((0.25, 0.04, 0.5), glass, at=(x, -0.095, 1.7), r=0.015)
        box((0.6, 0.035, 0.04), M("#e8b23a", 0.3, 1), at=(0, -0.105, 1.24), r=0.01)
        ball(0.04, M("#e8b23a", 0.3, 1), (0.3, -0.14, 1.14), seg=8)
    move(front.parts, at=(0, -d / 2 - 0.035, 0))
    with group() as porch:
        box((1.9, 1.15, 0.16), wood, at=(0, -0.58, 0.28), r=0.02)
        for k in range(9):
            box((0.19, 1.17, 0.03), wood, at=(-0.84 + k * 0.21, -0.58, 0.365), jitter=0.4)
        for k in range(2):
            box((1.3, 0.34, 0.15), stone, at=(0, -1.3 - k * 0.3, 0.13 - k * 0.15), r=0.03)
        for x in (-0.86, 0.86):
            box((0.11, 0.11, 1.95), trim, at=(x, -1.05, 1.3), r=0.015, seg=1)
            box((0.2, 0.2, 0.09), trim, at=(x, -1.05, 2.24), r=0.015, seg=1)
            tube([(x, -1.05, 1.9), (x * 0.7, -1.05, 2.2)], 0.035, trim, seg=6, res=0)
            for k in range(5):
                box((0.04, 0.04, 0.62), trim, at=(x, -0.9 + k * 0.19, 0.68))
            box((0.07, 1.0, 0.06), trim, at=(x, -0.55, 1.0), r=0.01)
        box((2.05, 0.14, 0.14), trim, at=(0, -1.05, 2.33), r=0.015)
        for s in (-1, 1):  # little pitched roof
            box((1.3, 1.4, 0.06), M("#7c2f24", 0.8), at=(s * 0.55, -0.55, 2.62), rot=(0, s * 27, 0))
            for r in range(4):
                for c in range(5):
                    box((0.32, 0.3, 0.04), tile, at=(s * (0.17 + r * 0.265), -1.1 + c * 0.275, 2.865 - r * 0.136), rot=(0, s * 30, 0), jitter=0.4)
        slab([(-1.05, 0), (1.05, 0), (0, 0.54)], 0.06, trim, at=(0, -1.08, 2.38), rot=(90, 0, 0), smooth=0)
        ball(0.09, M("#ffe2a0", emit=2.4), (0, -1.0, 2.2), seg=10)
        cyl(0.012, 0.14, BLACK, at=(0, -1.0, 2.32), seg=5)
    move(porch.parts, at=(0, -d / 2, 0))
    with group() as end:
        window(0.0, shutters=False, lit=True)
    move(end.parts, rot=(0, 0, 90))
    move(end.parts, at=(w / 2 + 0.035, 0, 0))
    # Life ring, barrel, stacked wood
    torus(0.27, 0.07, trim, at=(w / 2 + 0.1, -1.1, 1.5), rot=(0, 90, 0), seg=28, rseg=8)
    for k in range(4):
        a = TAU * k / 4 + 0.78
        ball(0.09, M("#d8402e", 0.5), (w / 2 + 0.1, -1.1 + 0.27 * math.cos(a), 1.5 + 0.27 * math.sin(a)), seg=8)
    lathe([(0, 0), (0.28, 0), (0.34, 0.25), (0.35, 0.42), (0.33, 0.6), (0.28, 0.84), (0, 0.84)], wood, 16, at=(-w / 2 - 0.1, -d / 2 - 0.55, -0.1))
    for z in (0.08, 0.6):
        torus(0.325, 0.018, STEEL, at=(-w / 2 - 0.1, -d / 2 - 0.55, z), seg=18, rseg=5)
    for r in range(4):
        for c in range(6 - r):
            cyl(0.115, 0.7, wood, at=(w / 2 + 0.55, 0.4 + (c + r * 0.5) * 0.235 - 0.6, 0.02 + r * 0.2), rot=(0, 90, 0), seg=9, jitter=0.5)


def lighthouse():
    red, stone = M("#c73a2e", 0.5), M("#9a9488", 0.9)
    glass = M("#20303c", 0.12)
    # Rock plinth, built up in courses
    lathe([(0, -1), (3.15, -1), (3.05, 0.5), (0, 0.5)], stone, 32)
    for r, (radius, z, n) in enumerate(((3.05, 0.1, 22), (2.95, 0.42, 21), (2.75, 0.72, 20))):
        for k in range(n):
            a = TAU * (k + 0.5 * (r % 2)) / n
            box((0.42, TAU * radius / n * 0.94, 0.31), stone, at=((radius - 0.12) * math.cos(a), (radius - 0.12) * math.sin(a), z), rot=(0, 0, math.degrees(a)), r=0.05, seg=1, jitter=0.45)
    lathe([(2.75, 0.8), (2.6, 0.92), (0, 0.92)], stone, 32)

    def radius_at(z):
        return 2.1 - 0.86 * ((z - 0.9) / 10.8) ** 0.88

    n = 5
    for i in range(n):
        z0, z1 = 0.9 + 10.8 * i / n, 0.9 + 10.8 * (i + 1) / n
        lathe([(radius_at(z), z) for z in [z0 + (z1 - z0) * k / 4 for k in range(5)]], WHITE if i % 2 == 0 else red, 40)
        if i:
            torus(radius_at(z0) + 0.005, 0.045, WHITE if i % 2 else red, at=(0, 0, z0), seg=40, rseg=6)
    # Windows wind their way up the stair
    for i in range(5):
        z, a = 3.4 + i * 1.75, -90 + i * 74
        r = radius_at(z)
        with group() as win:
            box((0.16, 0.6, 0.95), WHITE if i % 2 else M("#e4ded0", 0.6), at=(0, 0, 0), r=0.03)
            box((0.2, 0.4, 0.74), glass, at=(0.01, 0, 0.0), r=0.02)
            box((0.22, 0.04, 0.74), WHITE, at=(0.01, 0, 0))
            box((0.22, 0.4, 0.04), WHITE, at=(0.01, 0, 0.05))
            box((0.32, 0.72, 0.09), stone, at=(0.05, 0, -0.5), r=0.02)
        move(win.parts, rot=(0, -4.5, 0))
        move(win.parts, at=(r, 0, z))
        move(win.parts, rot=(0, 0, a))
    # Door with a stone arch and steps
    with group() as door:
        slab([(-0.72, 0), (0.72, 0), (0.72, 1.55)] + [(0.72 * math.cos(math.pi * i / 12), 1.55 + 0.72 * math.sin(math.pi * i / 12)) for i in range(1, 13)], 0.4, stone, bev=0.05, rot=(90, 0, 0))
        slab([(-0.52, 0), (0.52, 0), (0.52, 1.5)] + [(0.52 * math.cos(math.pi * i / 12), 1.5 + 0.52 * math.sin(math.pi * i / 12)) for i in range(1, 13)], 0.44, M("#2d5f8f", 0.5), bev=0.02, at=(0, -0.01, 0), rot=(90, 0, 0))
        for x in (-0.26, 0.0, 0.26):
            box((0.025, 0.03, 1.85), M("#1d4166", 0.6), at=(x, -0.232, 0.95))
        for z in (0.45, 1.35):
            box((0.86, 0.03, 0.07), BLACK, at=(0, -0.24, z), r=0.01)
        ball(0.055, M("#e8b23a", 0.3, 1), (0.36, -0.28, 0.95), seg=8)
        for k in range(4):
            box((1.7 + k * 0.2, 0.42, 0.24), stone, at=(0, -0.45 - k * 0.34, -0.12 - k * 0.24), r=0.035, jitter=0.2)
        tube([(-0.0, -0.2, 2.5), (0, -0.45, 2.55)], 0.03, BLACK, seg=6, res=0)
        ball(0.12, M("#ffe2a0", emit=2.4), (0, -0.47, 2.42), seg=10)
    move(door.parts, at=(0, -2.02, 0.93))
    # Gallery on brackets, lantern room, cap
    lathe([(1.24, 11.55), (1.35, 11.75), (1.95, 12.05), (2.02, 12.1), (2.02, 12.26), (0, 12.26)], BLACK, 40)
    for k in range(16):
        a = TAU * k / 16
        c, s = math.cos(a), math.sin(a)
        tube([(1.27 * c, 1.27 * s, 11.2), (1.5 * c, 1.5 * s, 11.6), (1.92 * c, 1.92 * s, 12.02)], 0.05, WHITE, seg=5, res=2)
        cyl(0.03, 0.95, BLACK, at=(1.9 * c, 1.9 * s, 12.72), seg=6)
        ball(0.055, BLACK, (1.9 * c, 1.9 * s, 13.22), seg=7)
    for z in (12.5, 12.75, 13.0, 13.18):
        torus(1.9, 0.026 if z < 13.1 else 0.042, BLACK, at=(0, 0, z), seg=48, rseg=5)
    lathe([(1.12, 12.26), (1.12, 12.6), (1.05, 12.66)], WHITE, 32)
    cyl(1.0, 1.5, M("#cfe8f2", 0.05, glass=0.24), at=(0, 0, 13.4), seg=32)
    for k in range(10):  # diagonal glazing bars
        a = TAU * k / 10
        for s in (-1, 1):
            tube([(1.02 * math.cos(a + s * j / 6 * TAU / 10), 1.02 * math.sin(a + s * j / 6 * TAU / 10), 12.66 + 1.5 * j / 6) for j in range(7)], 0.022, BLACK, seg=4, res=0)
    # Fresnel lens round the lamp
    for z in range(9):
        zz = 12.85 + z * 0.13
        torus(0.42 + 0.14 * math.sin(math.pi * z / 8), 0.055, M("#e9f6f4", 0.05, glass=0.5), at=(0, 0, zz), seg=24, rseg=6)
    ball(0.3, M("#fff0b8", emit=5), (0, 0, 13.38), (1, 1, 1.35), seg=16)
    cyl(0.36, 0.2, M("#c79a3a", 0.3, 1), at=(0, 0, 12.72), seg=20, bev=0.03)
    lathe([(0.98, 14.12), (1.32, 14.14), (1.34, 14.22), (1.2, 14.36), (0.95, 14.72), (0.62, 15.02), (0.3, 15.2), (0.2, 15.26), (0.2, 15.42), (0, 15.42)], red, 40, smooth=50)
    for k in range(10):
        a = TAU * k / 10
        tube([(r * math.cos(a), r * math.sin(a), z) for r, z in ((1.21, 14.36), (0.96, 14.73), (0.63, 15.03), (0.3, 15.21))], 0.028, M("#a42c22", 0.5), seg=5, res=2)
    ball(0.2, M("#e8b23a", 0.3, 1), (0, 0, 15.56), seg=14)
    cyl(0.025, 1.0, BLACK, at=(0, 0, 16.1), seg=6)
    with group() as vane:
        slab([(-0.42, -0.02), (0.3, -0.02), (0.3, -0.1), (0.48, 0.0), (0.3, 0.1), (0.3, 0.02), (-0.42, 0.02)], 0.02, BLACK, rot=(90, 0, 0), smooth=0)
    move(vane.parts, at=(0, 0, 16.35), rot=(0, 0, 30))
    # Picket fence and a path between the two doors
    white = M("#f6f4ee", 0.6)
    fence = [(3.1, -3.7), (4.0, -4.1), (5.3, -4.3)], [(7.2, -4.3), (8.9, -4.1), (9.7, -3.3), (9.9, -1.6)]
    for line in fence:
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            length = math.hypot(x1 - x0, y1 - y0)
            ang = math.degrees(math.atan2(y1 - y0, x1 - x0))
            for z in (0.28, 0.62):
                box((length, 0.04, 0.07), white, at=((x0 + x1) / 2, (y0 + y1) / 2, z), rot=(0, 0, ang))
            count = max(int(length / 0.24), 1)
            for k in range(count):
                t = (k + 0.5) / count
                x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                slab([(-0.06, 0), (0.06, 0), (0.06, 0.8), (0, 0.9), (-0.06, 0.8)], 0.03, white, at=(x, y, 0.02), rot=(90, 0, ang), smooth=0)
    rng = random.Random(5)
    for k in range(13):
        t = k / 12
        x, y = 0.2 + 6.1 * t, -4.1 - 0.75 * math.sin(math.pi * t) + 0.7 * t
        roughen(cyl(rng.uniform(0.27, 0.38), 0.12, stone, at=(x, y, 0.06), seg=9, bev=0.03, jitter=0.4), 0.06, 3)
    return [merge("lighthouse", fit=None, distance=2.2, samples=24, longest=2.4)]


def airfield():
    """Runway, hangar, tower and windsock. The runway runs along Y."""
    tarmac = M("#4b5058", 0.9)
    box((8.5, 62, 0.3), tarmac, at=(0, 0, -0.05), r=0.05)
    for i in range(7):
        box((0.35, 3.4, 0.02), WHITE, at=(0, -16.5 + i * 5.5, 0.11))
    for end in (-1, 1):
        for i in range(6):
            box((0.62, 3.6, 0.02), WHITE, at=(-3.0 + i * 1.2, end * 28, 0.11))
    for s in (-1, 1):
        box((0.14, 60, 0.02), WHITE, at=(s * 3.95, 0, 0.11))
        for i in range(11):
            ball(0.09, M("#ffd877", emit=2.5), (s * 4.7, -29 + i * 5.8, 0.2), seg=12)
    box((19.6, 11.4, 0.24), tarmac, at=(13.3, 8, -0.06), r=0.05)
    # Hangar: a corrugated half-pipe on a frame, doors rolled open
    metal, frame = M("#d7dbde", 0.45), M("#b9bec3", 0.5)
    glass = M("#20303c", 0.12)
    with group() as g:
        n = 22

        def arc(k, y):
            return [(5 * k * math.cos(math.pi * i / n), y, 4.6 * k * math.sin(math.pi * i / n)) for i in range(n + 1)]

        slab([(x, z) for x, _, z in arc(1, 0)] + [(x, z) for x, _, z in reversed(arc(0.965, 0))], 10, metal, rot=(90, 0, 0), smooth=30)
        for k in range(25):
            tube(arc(1.004, -4.8 + k * 0.4), 0.04 if k % 3 else 0.085, metal if k % 3 else frame, seg=5, res=0)
        for k in range(4):  # ribs inside
            tube(arc(0.955, -3.6 + k * 2.4), 0.06, frame, seg=5, res=0)
        slab([(x * 0.96, z * 0.96) for x, _, z in arc(1, 0)], 0.15, M("#f7b718", 0.5), at=(0, 4.9, 0), rot=(90, 0, 0), smooth=30)
        for x in (-2.2, -0.75, 0.75, 2.2):  # back windows
            box((1.1, 0.06, 0.8), glass, at=(x, 5.0, 2.4), r=0.02)
            box((1.24, 0.05, 0.07), WHITE, at=(x, 5.03, 1.96))
        slab([(x, z) for x, _, z in arc(1.02, 0)] + [(x, z) for x, _, z in reversed(arc(0.84, 0))], 0.3, BLACK, at=(0, -5.02, 0), rot=(90, 0, 0), smooth=30)
        for s in (-1, 1):  # sliding doors
            for j in range(2):
                box((1.5, 0.1, 3.0), M("#f7b718", 0.5), at=(s * (4.35 + j * 0.75), -5.28 - j * 0.12, 1.5), r=0.02)
                for z in (0.5, 1.5, 2.5):
                    box((1.42, 0.05, 0.08), frame, at=(s * (4.35 + j * 0.75), -5.35 - j * 0.12, z))
                box((0.9, 0.06, 0.55), glass, at=(s * (4.35 + j * 0.75), -5.34 - j * 0.12, 2.0), r=0.02)
        box((11.8, 0.14, 0.14), frame, at=(0, -5.35, 3.08), r=0.02)
        text("POLAK AIR", 0.62, 0.08, M("#f7b718", 0.5), at=(0, -5.06, 5.3), rot=(90, 0, 0))
        box((5.6, 0.12, 1.0), BLACK, at=(0, -4.98, 5.3), r=0.05)
        for x in (-2.0, 2.0):
            cyl(0.05, 0.9, frame, at=(x, -4.9, 4.6), seg=8)
        # Work in progress: bench, tool chest, drums, a wing panel on trestles
        box((2.6, 0.7, 0.1), M("#a8713f", 0.7), at=(-2.4, 4.0, 0.95), r=0.02)
        for x in (-3.5, -1.3):
            box((0.1, 0.6, 0.9), frame, at=(x, 4.0, 0.45))
        box((1.0, 0.6, 1.1), M("#b3473a", 0.5), at=(0.2, 4.1, 0.55), r=0.04)
        for z in (0.25, 0.5, 0.75, 0.98):
            box((0.86, 0.03, 0.035), STEEL, at=(0.2, 3.78, z))
        for x, y in ((2.5, 3.9), (3.2, 3.6), (2.8, 3.1)):
            cyl(0.33, 0.95, M("#2c6cb0", 0.5), at=(x, y, 0.48), bev=0.04, seg=20)
            for z in (0.33, 0.63):
                torus(0.33, 0.02, M("#2c6cb0", 0.5), at=(x, y, z), seg=20, rseg=5)
        for y in (0.2, 1.8):
            box((1.0, 0.08, 0.7), M("#a8713f", 0.7), at=(-2.7, y, 0.35), r=0.02)
        box((1.0, 3.2, 0.12), YELLOW, at=(-2.7, 1.0, 0.77), r=0.05)
    move(g.parts, rot=(0, 0, -90), at=(17.5, 8, 0.05))
    # Control tower: tapered shaft, stair door, walkway, glazed cab
    with group() as t:
        refine(loft([[(x * w, y * w, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w in ((0, 1.12), (2.4, 1.02), (4.8, 0.96), (7.2, 0.94))], WHITE, smooth=20), 0.6)
        box((2.7, 2.7, 0.4), M("#a59c88", 0.9), at=(0, 0, 0.1), r=0.04)
        for sx in (-1, 1):
            for sy in (-1, 1):
                tube([(sx * 1.12, sy * 1.12, 0.2), (sx * 0.94, sy * 0.94, 7.2)], 0.09, M("#d5d9db", 0.6), seg=6, res=0)
        for z in (2.4, 4.8):
            w = 1.02 if z < 3 else 0.96
            box((w * 2 + 0.12, w * 2 + 0.12, 0.13), M("#f7b718", 0.5), at=(0, 0, z), r=0.02)
        for z, w in ((3.6, 1.0), (6.0, 0.955)):
            for a in range(4):
                with group() as win:
                    box((0.8, 0.12, 1.0), M("#d5d9db", 0.6), r=0.03)
                    box((0.64, 0.15, 0.84), glass, r=0.02)
                    box((0.04, 0.17, 0.84), M("#d5d9db", 0.6))
                move(win.parts, at=(0, -w, z))
                move(win.parts, rot=(0, 0, 90 * a))
        box((0.95, 0.14, 1.9), M("#d5d9db", 0.6), at=(0, -1.09, 1.2), r=0.02)
        box((0.8, 0.18, 1.75), M("#2f6b4a", 0.5), at=(0, -1.09, 1.15), r=0.02)
        box((1.3, 0.7, 0.1), M("#f7b718", 0.5), at=(0, -1.4, 2.25), rot=(8, 0, 0), r=0.02)
        loft([ellipse(r, r, z, 8, 2) for z, r in ((6.9, 1.3), (7.45, 2.1), (7.55, 2.1))], BLACK, smooth=20)
        cyl(2.55, 0.1, M("#b9bec3", 0.5), at=(0, 0, 7.55), seg=24, smooth=20)
        for k in range(16):
            a = TAU * k / 16
            cyl(0.03, 0.75, BLACK, at=(2.48 * math.cos(a), 2.48 * math.sin(a), 7.95), seg=6)
        for z in (7.95, 8.32):
            torus(2.48, 0.03, BLACK, at=(0, 0, z), seg=32, rseg=5)
        loft([ellipse(r, r, z, 8, 2) for z, r in ((7.55, 1.75), (9.15, 2.12))], M("#2a4152", 0.08), smooth=20)
        for k in range(8):
            a = TAU * k / 8
            tube([(1.78 * math.cos(a), 1.78 * math.sin(a), 7.55), (2.15 * math.cos(a), 2.15 * math.sin(a), 9.15)], 0.07, WHITE, seg=6, res=0)
        loft([ellipse(r, r, z, 8, 2) for z, r in ((9.12, 2.2), (9.16, 2.5), (9.42, 2.5), (9.7, 1.5), (9.76, 0.6))], M("#f7b718", 0.5), smooth=20)
        box((0.9, 0.7, 0.4), M("#b9bec3", 0.5), at=(-0.6, 0.4, 9.85), r=0.03)
        cyl(0.05, 1.9, STEEL, at=(0.3, 0, 10.6), seg=8)
        for z in (10.6, 11.0, 11.3):
            cyl(0.02, 0.7, STEEL, at=(0.3, 0, z), rot=(90, 0, 20), seg=5)
        ball(0.14, M("#ff4c3b", emit=4), (0.3, 0, 11.6), seg=10)
    move(t.parts, at=(9.5, -8, 0))
    # Fuel bowser parked on the apron
    with group() as truck:
        box((1.2, 3.6, 0.16), BLACK, at=(0, 0, 0.55), r=0.03)
        box((1.35, 1.05, 0.85), M("#c8472f", 0.4), at=(0, -1.35, 1.0), r=0.12, seg=3)
        box((1.25, 0.8, 0.62), M("#c8472f", 0.4), at=(0, -1.12, 1.6), r=0.12, seg=3)
        box((1.08, 0.05, 0.42), glass, at=(0, -1.53, 1.62), rot=(-9, 0, 0), r=0.02)
        for s in (-1, 1):
            box((0.05, 0.52, 0.4), glass, at=(s * 0.625, -1.1, 1.63), r=0.02)
            ball(0.09, M("#fff3cf", emit=1.4), (s * 0.45, -1.88, 0.95), (1, 0.5, 1), seg=10)
            for y in (-1.25, 0.9):
                with group() as wheel:
                    torus(0.27, 0.11, RUBBER, seg=20, rseg=8)
                    cyl(0.2, 0.14, STEEL, seg=14, bev=0.02)
                move(wheel.parts, rot=(0, 90, 0))
                move(wheel.parts, at=(s * 0.66, y, 0.38))
        loft([ellipse(0.66 * k, 0.5 * k, z, 24, 2.6) for z, k in ((-1.15, 0.86), (-1.05, 1), (1.05, 1), (1.15, 0.86))], M("#eceae2", 0.35), at=(0, 0.62, 1.2), rot=(90, 0, 0), smooth=40)
        for y in (-0.1, 0.62, 1.34):
            loft([ellipse(0.675, 0.515, z, 24, 2.6) for z in (-0.04, 0.04)], M("#f7b718", 0.5), at=(0, y, 1.2), rot=(90, 0, 0), smooth=40)
        cyl(0.18, 0.12, STEEL, at=(0, 0.3, 1.74), seg=14, bev=0.02)
    move(truck.parts, at=(8.6, 15.4, 0.06), rot=(0, 0, 24))
    # Windsock on a frame
    for k in range(3):
        a = TAU * k / 3
        tube([(-7.5 + 0.7 * math.cos(a), 14 + 0.7 * math.sin(a), 0), (-7.5, 14, 1.5)], 0.045, WHITE, seg=6, res=0)
    cyl(0.07, 4.2, WHITE, at=(-7.5, 14, 2.1), seg=10)
    torus(0.43, 0.03, STEEL, at=(-7.36, 14, 4.06), rot=(0, 90, 0), seg=20, rseg=6)
    sock = [(0.0, 0.42), (0.62, 0.38), (1.24, 0.335), (1.86, 0.285), (2.48, 0.23), (3.1, 0.18)]
    for i, ((x0, r0), (x1, r1)) in enumerate(zip(sock, sock[1:])):
        loft([[(-7.36 + x, 14 + r * math.cos(TAU * k / 18), 4.06 - 0.055 * x * x + r * math.sin(TAU * k / 18)) for k in range(18)] for x, r in ((x0, r0), ((x0 + x1) / 2, (r0 + r1) / 2 + 0.012), (x1, r1))], M("#f0662b" if i % 2 == 0 else "#f6f3ec", 0.8), cap=i in (0, 4), smooth=50)
    for x, y in ((8, 20), (9.2, 20.4), (8.5, 21.2)):
        cyl(0.42, 1.1, M("#c8472f", 0.5), at=(x, y, 0.55), bev=0.06, seg=20)
        for z in (0.38, 0.74):
            torus(0.42, 0.025, M("#c8472f", 0.5), at=(x, y, z), seg=20, rseg=5)
    # Runway numbers
    for end, label in ((-1, "36"), (1, "18")):
        text(label, 2.6, 0.02, WHITE, at=(0, end * 24.2, 0.112), rot=(0, 0, 0 if end < 0 else 180))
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
    hull, stripe, teak = M("#f4f1e9", 0.3), M("#1f4f7a", 0.35), M("#b07a45", 0.6)
    glass = M("#20303c", 0.1)
    stations = [  # y, half beam at the deck, keel depth, sheer height
        (-2.75, 0.02, 0.16, 0.66), (-2.45, 0.22, 0.02, 0.63), (-1.9, 0.5, -0.24, 0.58), (-1.1, 0.76, -0.42, 0.53),
        (-0.2, 0.88, -0.48, 0.5), (0.7, 0.87, -0.42, 0.5), (1.5, 0.76, -0.28, 0.52), (2.15, 0.6, -0.08, 0.56),
    ]

    def ring(y, beam, keel, sheer, k0=0.0, k1=1.0, out=0.0):
        half = []
        for i in range(9):
            t = k0 + (k1 - k0) * i / 8
            a = t * math.pi / 2
            half.append(((beam + out) * math.sin(a) ** 0.72, y, keel + (sheer - keel) * (1 - math.cos(a)) ** 0.86))
        return half + [(-x, yy, z) for x, yy, z in reversed(half)][:-1]

    loft([ring(*s) for s in stations], hull, smooth=60)
    for s in (-1, 1):
        rail = [(s * (b + 0.01), y, z + 0.02) for y, b, _, z in stations]
        tube(rail, 0.035, teak, seg=6, res=2)
        tube([(s * (b * 0.985 + 0.012), y, z - 0.13) for y, b, _, z in stations], 0.03, stripe, seg=5, res=2)
        tube([(s * b * 0.93, y, z + 0.3) for y, b, _, z in stations[1:]], 0.012, STEEL, seg=5, res=2)
        for y, b, _, z in stations[1:]:
            cyl(0.012, 0.3, STEEL, at=(s * b * 0.93, y, z + 0.15), seg=5)
    deck = [(b * 0.97, y) for y, b, _, _ in stations] + [(-b * 0.97, y) for y, b, _, _ in reversed(stations)]
    slab(deck, 0.04, teak, at=(0, 0, 0.52), smooth=0)
    # Cabin, portholes, hatch, cockpit
    loft([ellipse(w, l, z, 24, 3.4, cy=-0.35) for z, w, l in ((0.5, 0.56, 1.15), (0.78, 0.52, 1.08), (0.86, 0.46, 1.0), (0.88, 0.3, 0.8))], hull, smooth=50)
    for s in (-1, 1):
        for y in (-0.95, -0.5, -0.05, 0.4):
            cyl(0.085, 0.03, glass, at=(s * 0.545, y, 0.68), rot=(0, 90, 0), seg=14)
            torus(0.085, 0.016, STEEL, at=(s * 0.555, y, 0.68), rot=(0, 90, 0), seg=16, rseg=5)
        box((0.24, 1.0, 0.16), teak, at=(s * 0.42, 1.35, 0.6), r=0.02)
    box((0.44, 0.5, 0.06), teak, at=(0, -0.05, 0.9), r=0.02)
    box((0.62, 1.0, 0.02), M("#5b3d22", 0.8), at=(0, 1.35, 0.55))
    tube([(0, 1.95, 0.62), (0, 1.75, 0.9), (0, 1.35, 0.95)], 0.025, teak, seg=6, res=3)
    slab([(0, 0), (0.28, 0), (0.24, -0.75), (0.04, -0.75)], 0.05, stripe, bev=0.012, at=(0, 2.12, 0.5), rot=(90, 0, 90))
    slab([(-0.5, 0), (0.55, 0), (0.35, -0.6), (-0.2, -0.6)], 0.08, stripe, bev=0.02, at=(0, 0.1, -0.42), rot=(90, 0, 90))
    # Rig
    cyl(0.05, 6.4, teak, at=(0, -0.5, 3.8), r2=0.028, seg=10)
    cyl(0.038, 2.75, teak, at=(0, 0.87, 1.3), rot=(90, 0, 0), seg=8)
    for s in (-1, 1):
        tube([(s * 0.8, -0.35, 0.55), (0, -0.5, 6.7)], 0.008, STEEL, seg=4, res=0)
        tube([(s * 0.5, -0.5, 4.2), (0, -0.5, 4.25)], 0.014, STEEL, seg=4, res=0)
    tube([(0, 2.15, 0.6), (0, -0.5, 6.9)], 0.008, STEEL, seg=4, res=0)
    tube([(0, -2.7, 0.68), (0, -0.5, 6.4)], 0.008, STEEL, seg=4, res=0)
    slab([(0, 0), (0.55, 0.12), (0, 0.24)], 0.015, M("#e2452f", 0.6), at=(0, -0.5, 6.85), rot=(90, 0, 90), smooth=0)
    for points, tint, belly, battens in (
        ([(0, -0.42, 1.36), (0, 2.12, 1.36), (0, -0.42, 6.6)], "#fbfaf5", 0.45, 4),
        ([(0, -2.62, 0.95), (0, -0.62, 1.1), (0, -0.62, 5.9)], "#e2452f", 0.38, 0),
    ):
        bm = bmesh.new()
        n = 12
        a, b, c = (Vector(p) for p in points)

        def cloth(u, v):
            swell = belly * math.sin(math.pi * u ** 0.8) * (1 - v) ** 0.7
            roach = Vector((0, 0.3 * math.sin(math.pi * v) * u, 0)) if battens else Vector()
            return a.lerp(b, u).lerp(c, v) + Vector((swell, 0, 0)) + roach

        verts = [[bm.verts.new(cloth(i / n, j / n)) for i in range(n + 1)] for j in range(n + 1)]
        for p, q in zip(verts, verts[1:]):
            for i in range(n):
                bm.faces.new((p[i], p[i + 1], q[i + 1], q[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
        _finish(bm, M(tint, 0.8, slot="sail"), smooth=180)
        seam = M("#b9b2a0", 0.8)
        for k in range(1, 6):
            for lift in (0.012, -0.012):
                tube([cloth(i / 10, k / 6.5) + Vector((lift, 0, 0)) for i in range(11)], 0.008, seam, seg=4, res=0)
    return [merge("boat", fit=None, distance=1.6, ao=0.6)]


# --- islands -----------------------------------------------------------------

SCATTER = Path(__file__).resolve().parent.parent / "src" / "game" / "scatter.json"


def _smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)


def _island(name, radius, relief, seed, flats=(), rings=40, seg=112, trees=0, pine_share=0.6, snow=1e9, clear=(), land=("#7fa650", "#5c8c43"), stone=("#8b857b", "#6f6a63"), beach=("#e6d3a3", "#b9a77b"), extras=0):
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
    sand, wet, grass, lush, rock, cliff, white = (srgb(c) for c in (*beach, *land, *stone, "#f4f6f8"))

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
    ground = _finish(bm, M("#ffffff", 0.9), smooth=180).data
    # An open sheet has no inside, so the clean-up may turn it face down.
    if sum(face.normal.z for face in ground.polygons) < 0:
        ground.flip_normals()

    rng = random.Random(seed)
    spots = []

    def scatter(count, kind, gap, steep, grove):
        """Dart throwing: keeps `gap` between plants, off slopes, sand and flats."""
        placed = 0
        for _ in range(count * 60):
            if placed >= count:
                return
            x, y = rng.uniform(-radius, radius) * 1.2, rng.uniform(-radius, radius) * 1.2
            z, _t = height(x, y)
            slope = math.hypot(height(x + 1, y)[0] - z, height(x, y + 1)[0] - z)
            open_ground = all(abs(x - fx) > hx + 2 or abs(y - fy) > hy + 2 for fx, fy, hx, hy, *_ in (*flats, *clear))
            thick = noise.noise(Vector((x, y, 0)) * 0.05 + offset) > grove
            apart = all(math.hypot(x - q[0], y + q[2]) > gap for q in spots)
            if not (open_ground and thick and apart) or z < 2.2 or z > snow * 0.6 or slope > steep:
                continue
            # Stored in glTF axes: x, up, -y, then scale and kind
            # (0 conifer, 1 broadleaf, 2 bush, 3 rock).
            which = kind if kind > 1 else (0 if rng.random() < pine_share else 1)
            spots.append([round(v, 2) for v in (x, z - 0.12, -y, rng.uniform(0.75, 1.4))] + [which])
            placed += 1

    scatter(trees, 0, 2.6, 0.75, -0.12)
    scatter(extras, 2, 1.8, 0.9, -0.3)
    scatter(extras // 2, 3, 2.0, 1.6, -1)
    return merge(name, fit=None, ao=0.6, distance=10, samples=24), spots


def islands():
    def gentle(h):
        return lambda x, y, t: h * (1 - t * 0.6)

    def peak(x, y, t):
        n = noise.noise(Vector((x + 31, y - 17, 40)) * 0.043)
        ridge = 1 - math.sqrt(n * n + 0.006) * 1.7
        return 58 * _smoothstep(0, 1.15, 1.08 - t) * (0.62 + 0.55 * ridge) * (1 - 0.35 * t) + 3

    def twin(x, y, t):
        return 4 + 24 * math.exp(-((x - 12) ** 2 + (y - 4) ** 2) / 210) + 15 * math.exp(-((x + 14) ** 2 + (y + 6) ** 2) / 160)

    def volcano(x, y, t):
        r = math.hypot(x, y)
        cone = 46 * math.exp(-((r / 19) ** 1.25))
        bowl = 17 * math.exp(-((r / 7.2) ** 4))
        gully = 2.2 * noise.noise(Vector((math.cos(math.atan2(y, x)) * 3, math.sin(math.atan2(y, x)) * 3, 7))) * _smoothstep(6, 18, r)
        return 3 + cone - bowl + gully

    def mesa(x, y, t):
        def butte(cx, cy, r, h):
            d = math.hypot(x - cx, y - cy) + 2.4 * noise.noise(Vector((x, y, 11)) * 0.16)
            return h * (0.62 * _smoothstep(r, r - 1.8, d) + 0.38 * _smoothstep(r * 0.72, r * 0.72 - 1.6, d))

        return 3.2 + butte(-13, 9, 11, 21) + butte(12, 14, 7, 14) + butte(17, -6, 4.5, 17)

    out, scatter = [], {}
    red = dict(land=("#d9a066", "#c98650"), stone=("#c4663a", "#9c4526"), beach=("#ecc99a", "#c79f6c"))
    ash = dict(land=("#6f8a4a", "#4c6a3c"), stone=("#57514d", "#3b3735"), beach=("#6b6259", "#4c453f"))
    plans = {
        "home": dict(radius=52, relief=gentle(4.4), seed=3, trees=44, extras=30, pine_share=0.4, flats=[(6, 0, 15, 33, 3.2), (-20, 16, 9.5, 7, 4.6)], clear=[(5, -34, 19, 20), (-14, -8, 10, 14)]),
        "school": dict(radius=44, relief=gentle(5.5), seed=8, trees=46, extras=26, pine_share=0.25, flats=[(0, -3, 16, 17, 4.6)]),
        "peak": dict(radius=58, relief=peak, seed=5, trees=80, extras=24, pine_share=1.0, snow=34),
        "twins": dict(radius=36, relief=twin, seed=11, trees=52, extras=22, pine_share=0.45),
        "cay": dict(radius=20, relief=gentle(3.6), seed=15, trees=13, extras=10, pine_share=0, rings=26, seg=72),
        "volcano": dict(radius=44, relief=volcano, seed=21, trees=34, extras=20, pine_share=0.8, rings=46, **ash),
        "mesa": dict(radius=40, relief=mesa, seed=27, trees=18, extras=24, pine_share=0, rings=52, seg=128, **red),
        "hamlet": dict(radius=34, relief=gentle(5.2), seed=33, trees=24, extras=20, pine_share=0.2, flats=[(0, 0, 13, 9, 4.2)], clear=[(0, -18, 5, 14)]),
    }
    for name, plan in plans.items():
        obj, spots = _island(name, **plan)
        out.append(obj)
        scatter[name] = spots
    SCATTER.parent.mkdir(parents=True, exist_ok=True)
    SCATTER.write_text(json.dumps(scatter, separators=(",", ":")) + "\n")
    return out


ALL = [
    plane, arm, dart, hot_air_balloon, parachute, star_balloon, heart_balloon, mail_balloon,
    cap_balloon, blimp, clouds, trees, houses, lighthouse, windmill, pier, airfield, campus,
    boat, boats, gull, brick, arch, islands,
]
