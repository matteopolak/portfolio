/*
 * The back wall of every region, 640 by 256 pixels with the floor at y = 224.
 * Painted once, when somebody comes near. `mx` is the machine's middle.
 */
import { CREAM, crate, K, monitor, type Tone } from './parts.ts';
import { hash, noise, type Pen } from './pix.ts';
import {
  archWindow,
  books,
  chair,
  desk,
  flange,
  gauge,
  hills,
  lamp,
  leaves,
  ledge,
  OAK,
  pick,
  pillar,
  pipe,
  plant,
  plate,
  range,
  saucepan,
  timber,
  trunk,
  valve,
  type Wood,
} from './scenery.ts';

type Random = () => number;
const FLOOR = 224;

/* --- Jobs ------------------------------------------------------------------ */

/** Offices over a city at dusk. */
export function microsoft(p: Pen, r: Random) {
  for (let x = 16; x < 640; x += 104) {
    p.round(x - 4, 54, 78, 84, 5, '#131a2a');
    p.round(x - 3, 55, 76, 82, 4, '#5d7699');
    p.round(x, 58, 70, 76, 3, '#131a2a');
    for (let y = 0; y < 72; y++)
      p.rect(
        x + 2,
        60 + y,
        66,
        1,
        ['#35609a', '#4678b0', '#5e94c6', '#86b8dc', '#c8d8dc'][
          Math.min(4, Math.floor(y / 15 + hash(y, x) * 0.6))
        ]
      );
    // Two rows of towers, the near ones darker and with lights on.
    for (const [c, edge, base, wide] of [
      ['#4a7aa8', '#6a9ac4', 26, 9],
      ['#223f62', '#3a608a', 14, 13],
    ] as const)
      for (let i = 0; i < 66 / wide; i++) {
        const h = base + Math.floor(r() * 26);
        const [bx, by] = [x + 2 + i * wide, 132 - h];
        const w = Math.min(wide - 1, 66 - i * wide);
        const top = Math.floor(r() * 4);
        p.rect(bx, by, w, h, c);
        p.rect(bx, by, 1, h, edge);
        if (top === 0) p.rect(bx + w / 2, by - 7, 1, 7, c);
        else if (top === 1) p.round(bx + 1, by - 3, w - 2, 5, 2, c);
        else if (top === 2)
          for (let k = 0; k < 4; k++) p.rect(bx + k, by - k, w - k * 2, 1, c);
        if (wide > 10)
          for (let k = 4; k < h - 3; k += 4)
            for (let q = 2; q < w - 2; q += 3)
              if (r() > 0.5)
                p.rect(bx + q, by + k, 2, 2, r() > 0.2 ? '#ffe9a8' : '#ffb870');
      }
    // Blinds, half way up on some, and the bars.
    const down = Math.floor(r() * 4) * 5;
    for (let k = 0; k < down; k += 4) {
      p.rect(x + 2, 60 + k, 66, 3, '#a8bccc');
      p.rect(x + 2, 62 + k, 66, 1, '#71879c');
    }
    p.rect(x + 34, 58, 2, 76, '#131a2a');
    p.rect(x + 2, 95, 66, 2, '#131a2a');
    p.round(x - 8, 136, 86, 6, 2, '#131a2a');
    p.rect(x - 6, 137, 82, 2, '#9fb4cb');
  }
  for (let x = 0; x < 640; x += 104) {
    desk(p, x + 14, FLOOR, 66, 30, ['#2c3a56', '#54698a', '#8fa8c4']);
    monitor(p, x + 34, 171, 32, 21, r() > 0.5 ? '#1f4a66' : '#1c4a40');
    p.rect(x + 47, 191, 6, 3, K);
    for (let k = 0; k < 4; k++)
      p.rect(x + 39 + (k % 2) * 3, 176 + k * 3, 6 + r() * 12, 1, '#7ac0d8');
    p.round(x + 22, 188, 6, 6, 1, '#c8d4e0');
    chair(p, x + 92, FLOOR, ['#22304a', '#3c5478', '#6a88b0'], -1);
    if (x % 208) plant(p, x + 6, FLOOR, 26, x);
  }
}

/** Shelves up to the roof with everything a shop could sell. */
export function shopify(p: Pen, r: Random) {
  const rail: Wood = ['#3a1c0c', '#7c431b', '#c0702c', '#f0a860'];
  for (let x = 6; x < 640; x += 86) {
    // Braces behind, then uprights with holes.
    for (const y of [66, 110, 154])
      for (const way of [0, 1])
        p.line(x + 4 + way * 68, y, x + 72 - way * 68, y + 40, '#24465e');
    for (const y of [98, 142, 186]) {
      p.round(x - 1, y, 78, 6, 1, rail[0]);
      p.rect(x, y + 1, 76, 3, rail[2]);
      p.rect(x, y + 1, 76, 1, rail[3]);
      p.rect(x, y + 4, 76, 1, rail[1]);
      for (let i = 0; i < 4; i++)
        if (r() > 0.2) {
          const z = 13 + Math.floor(r() * 3) * 3;
          crate(
            p,
            x + 4 + i * 18 - (z > 16 ? 1 : 0),
            y,
            z,
            Math.floor(r() * 8)
          );
        }
    }
    for (const side of [x - 3, x + 74]) {
      p.round(side, 56, 6, 168, 2, K);
      p.rect(side + 1, 57, 4, 166, '#2f5a7a');
      p.rect(side + 1, 57, 1, 166, '#5a90b4');
      for (let k = 62; k < 218; k += 6) p.rect(side + 3, k, 1, 3, K);
      p.round(side - 2, 219, 10, 5, 1, K);
      p.rect(side - 1, 220, 8, 2, '#2f5a7a');
    }
    p.round(x + 26, 58, 24, 13, 2, K);
    p.round(x + 27, 59, 22, 11, 1, '#3a5e3a');
    p.text(
      `${'ABCDEFGH'[Math.floor(x / 86)]}${1 + Math.floor(r() * 8)}`,
      x + 38,
      59,
      '#c8e0b8',
      { align: 'center' }
    );
    // Whole pallets on the floor.
    timber(p, [x + 6, 221], [x + 70, 221], 5, rail, x);
    for (let i = 0; i < 3; i++)
      if (r() > 0.25) crate(p, x + 8 + i * 21, 218, 19, Math.floor(r() * 8));
  }
  for (let x = 90; x < 640; x += 172)
    lamp(p, x, 44, ['#1f5a38', '#2e7d4f', '#8adf9a']);
}

/** Post on its way through pipes. */
export function solace(p: Pen, r: Random) {
  const teal: Tone = ['#1a4a54', '#2b6f78', '#6cc0b8'];
  const blue: Tone = ['#1a4056', '#2a5f74', '#64a8c4'];
  const steel: Tone = ['#4e6068', '#8a9aa0', '#dce8e8'];
  for (const [y, tone] of [
    [68, teal],
    [102, blue],
    [148, teal],
  ] as const) {
    pipe(p, 0, y, 640, 15, tone);
    for (let x = 20; x < 640; x += 74) flange(p, x + 3, y + 7.5, 15, steel);
    // Glass in between, so that the letters can be seen.
    for (let x = 34 + r() * 20; x < 620; x += 74) {
      p.round(x, y + 2, 34, 11, 4, K);
      p.round(x + 1, y + 3, 32, 9, 3, '#12313c');
      p.rect(x + 4, y + 4, 24, 1, '#5aa0a8');
      const lx = x + 5 + r() * 12;
      p.round(lx, y + 4, 12, 8, 1, '#0b1c24');
      p.rect(lx + 1, y + 5, 10, 6, CREAM);
      p.line(lx + 2, y + 5, lx + 5, y + 8, '#a89a88');
      p.line(lx + 9, y + 5, lx + 6, y + 8, '#a89a88');
      p.rect(lx + 8, y + 8, 2, 2, '#c84a4a');
    }
  }
  for (let x = 60; x < 640; x += 140) {
    pipe(p, x, 30, 194, 17, ['#184450', '#245a68', '#5cb0ac'], true);
    for (const y of [92, 180]) flange(p, x + 8.5, y, 17, steel, true);
    valve(p, x + 8.5, 134, '#c84a40', '#ff9a80');
    gauge(p, x + 34, 60, r() * 6);
  }
  for (let x = 14; x < 640; x += 60) {
    p.round(x, 190, 40, 34, 9, '#0b1c24');
    p.round(x + 1, 191, 38, 33, 8, '#143c48');
    p.round(x + 1, 191, 35, 31, 8, '#1f5260');
    p.round(x + 6, 192, 22, 2, 1, '#4a94a0');
    p.round(x + 7, 199, 26, 5, 2, '#0b1c24');
    p.rect(x + 9, 203, 22, 1, '#4a94a0');
    p.text(
      pick(['orders', 'audit', 'stock', 'chat', 'email'], r),
      x + 20,
      209,
      '#8fd0c8',
      { align: 'center' }
    );
  }
}

/** Racks and racks of machines that all write logs. */
export function ciena(p: Pen, r: Random) {
  for (let x = 6; x < 640; x += 58) {
    p.round(x, 72, 47, 150, 5, '#0c0a16');
    p.round(x + 1, 73, 45, 148, 4, '#1c1830');
    p.round(x + 1, 73, 42, 146, 4, '#2c2644');
    p.round(x + 5, 74, 32, 2, 1, '#5a5280');
    for (let i = 0; i < 6; i++) p.round(x + 7 + i * 6, 79, 4, 2, 1, '#0c0a16');
    for (let y = 85; y < 210; y += 12) {
      p.round(x + 4, y, 37, 10, 2, '#0c0a16');
      p.round(x + 5, y + 1, 35, 8, 1, '#1d1832');
      p.rect(x + 6, y + 1, 33, 1, '#3a3458');
      const kind = Math.floor(r() * 4);
      if (kind === 3) {
        // A fan behind its grille.
        for (const cx of [x + 11, x + 20]) {
          p.disc(cx, y + 5, 3, '#0c0a16');
          p.disc(cx, y + 5, 2, '#4a4468');
          p.rect(cx - 1, y + 4, 2, 2, '#0c0a16');
        }
      } else
        for (let i = 0; i < 5; i++)
          if (r() > 0.35)
            p.rect(
              x + 8 + i * 4,
              y + 4,
              2,
              2,
              ['#5ec26a', '#ffc93d', '#7ad3e8', '#e23d3d'][
                Math.floor(r() * 3.3)
              ]
            );
      p.round(x + 30, y + 3, 8, 4, 1, '#3e3860');
      p.rect(x + 31, y + 3, 5, 1, '#6a6294');
    }
    for (const fx of [x + 5, x + 36]) p.round(fx, 219, 6, 5, 1, '#0c0a16');
    // What comes out at the bottom.
    for (let i = 0; i < 3; i++)
      p.cable(
        x + 10 + i * 9,
        212,
        x + 52 + i * 5,
        220,
        5 + i * 2,
        ['#a84a64', '#4a88a0', '#7a5ab0'][i]
      );
  }
  const cs = ['#ff7a9a', '#ffc070', '#7ad3e8', '#b08aff'];
  p.round(-4, 40, 648, 9, 3, '#0c0a16');
  p.rect(0, 41, 640, 3, '#5a5280');
  for (let x = 6; x < 640; x += 12) p.rect(x, 45, 7, 2, '#2c2644');
  for (let i = 0; i < 20; i++) {
    const x = r() * 600;
    const to = x + 50 + r() * 130;
    const sag = 8 + r() * 16;
    const c = cs[i % 4];
    p.cable(x, 48, to, 48, sag + 1, '#0c0a16', 2);
    p.cable(x, 48, to, 48, sag, c);
    for (const end of [x, to]) p.round(end - 2, 46, 4, 5, 1, c);
  }
}

/* --- Projects -------------------------------------------------------------- */

/** Blocks, on purpose: it is Minecraft. */
export function minecraft(p: Pen, r: Random) {
  p.g.save();
  for (const [grow, a] of [
    [16, 0.12],
    [8, 0.2],
  ]) {
    p.g.globalAlpha = a;
    p.rect(500 - grow, 48 - grow, 32 + grow * 2, 32 + grow * 2, '#fff6c8');
  }
  p.g.restore();
  p.rect(500, 48, 32, 32, '#fff0a8');
  p.rect(504, 52, 24, 24, '#fffbe0');
  for (let i = 0; i < 8; i++) {
    const x = Math.floor(r() * 75) * 8;
    const y = 40 + Math.floor(r() * 5) * 8;
    const w = 32 + Math.floor(r() * 4) * 8;
    p.rect(x, y + 8, w, 8, '#d3eaf6');
    p.rect(x, y, w, 8, '#ffffff');
    p.rect(x + 8, y - 8, w - 16 - Math.floor(r() * 2) * 8, 8, '#ffffff');
  }
  for (const [base, amp, c, d, dark, k] of [
    [168, 40, '#83bfc4', '#a4d8d4', '#74b0b8', 3],
    [196, 34, '#5f9f78', '#86c494', '#4f8c68', 9],
  ] as const)
    for (let x = 0; x < 640; x += 8) {
      const y =
        Math.round(
          (base -
            amp *
              (0.5 + 0.5 * Math.sin(x / 47 + k) * Math.cos(x / 83 + k * 2))) /
            8
        ) * 8;
      p.rect(x, y, 8, 256 - y, c);
      for (let q = y; q < FLOOR; q += 4)
        for (const dx of [0, 4])
          if (hash(x + dx, q, k) > 0.78) p.rect(x + dx, q, 4, 4, dark);
      p.rect(x, y, 8, 3, d);
      if (hash(x, k) > 0.5) p.rect(x + 2, y + 3, 3, 2, d);
    }
  for (let x = 24; x < 640; x += 88 + Math.floor(r() * 4) * 16) {
    for (let y = 172; y < FLOOR; y += 4)
      for (let i = 0; i < 4; i++)
        p.rect(
          x + 14 + i * 4,
          y,
          4,
          4,
          i === 0
            ? '#8f6a42'
            : i === 3
              ? '#4a3120'
              : hash(x + i, y) > 0.6
                ? '#5a3d24'
                : '#735031'
        );
    for (const [a, b, w] of [
      [4, 120, 36],
      [-4, 128, 52],
      [-12, 144, 68],
      [-12, 160, 68],
    ] as const)
      for (let i = 0; i < w; i += 4)
        for (let j = 0; j < 16; j += 4) {
          if (hash(x + a + i, b + j, 5) > 0.95) continue;
          const lit = (b + j - 120) / 60 + i / w / 2 + r() * 0.5;
          p.rect(
            x + a + i,
            b + j,
            4,
            4,
            lit < 0.45
              ? '#7ccc68'
              : lit < 0.8
                ? '#58b558'
                : lit < 1.25
                  ? '#3f9a48'
                  : '#2b7038'
          );
        }
  }
  // Flowers and tall grass, also in blocks.
  for (let x = 4; x < 640; x += 12) {
    if (r() > 0.6) continue;
    const c = pick(['#e8503c', '#ffd84a', '#f0f0ff'], r);
    p.rect(x + 2, 216, 2, 8, '#2f7d3b');
    if (r() > 0.55) p.rect(x, 212, 6, 4, c);
    else for (const dx of [-2, 6]) p.rect(x + dx, 218, 2, 6, '#3f9a48');
  }
}

/** The university: columns, tall windows and a library. */
export function uoplan(p: Pen, r: Random) {
  const stone: Tone = ['#5e5644', '#8a806a', '#b8ae94'];
  for (let x = 21; x < 640; x += 78) {
    if (r() > 0.4)
      archWindow(
        p,
        x + 22,
        76,
        34,
        92,
        ['#4a4334', '#857b64', '#a89e84'],
        (dx, dy) => {
          const cloud = noise(dx / 9 + x, dy / 5) > 0.6;
          return dy > 70
            ? noise((x + dx) / 6, 3) * 14 + 66 < dy
              ? '#4a6a50'
              : '#a8c4c8'
            : cloud
              ? '#c8dce0'
              : dx + dy < 46
                ? '#a4c4d4'
                : '#86a8bc';
        }
      );
    else
      for (let k = 0; k < 4; k++) {
        ledge(p, x + 14, 108 + k * 28, 50, [
          '#2a1c12',
          '#4a3220',
          '#6b4a2c',
          '#96704a',
        ]);
        books(p, x + 17, 107 + k * 28, 44, r);
      }
  }
  for (let x = 21; x < 640; x += 78) pillar(p, x, 50, FLOOR, 16, stone, x);
}

/** A full house. */
export function bronify(p: Pen, r: Random, mx: number) {
  const shirts: readonly Tone[] = [
    ['#4a2e48', '#5f3e5c', '#7a5474'],
    ['#54344a', '#6e465e', '#8c5e76'],
    ['#3c2c4a', '#50405f', '#6a587c'],
    ['#5c3a42', '#7a5054', '#9a6c68'],
  ];
  const skins = ['#8a5c54', '#6a4448', '#a87868', '#7a5050'];
  for (let row = 0; row < 5; row++) {
    const y = 108 + row * 16;
    for (let x = (row % 2) * 7 - 4; x < 640; x += 14) {
      const [dark, mid, light] = pick(shirts, r);
      const skin = pick(skins, r);
      const up = r();
      const dy = Math.floor(r() * 3);
      p.round(x - 1, y + 6 + dy, 12, 18, 4, dark);
      p.round(x - 1, y + 6 + dy, 9, 18, 4, mid);
      p.rect(x + 1, y + 7 + dy, 4, 1, light);
      p.disc(x + 5, y + 2 + dy, 4, dark);
      p.disc(x + 5, y + 3 + dy, 3.4, skin);
      if (r() > 0.5) p.round(x + 1, y - 2 + dy, 8, 4, 2, dark);
      else if (r() > 0.6) {
        // A cap, turned to one side.
        p.round(x + 1, y - 2 + dy, 8, 4, 2, '#8a5a3a');
        p.rect(x + 7, y + 1 + dy, 4, 1, '#8a5a3a');
      }
      if (up > 0.8)
        for (const side of up > 0.9 ? [-1, 1] : [1]) {
          p.line(
            x + 5 + side * 5,
            y + 9 + dy,
            x + 5 + side * 7,
            y - 3 + dy,
            mid,
            2
          );
          p.disc(x + 5 + side * 7, y - 4 + dy, 1.6, skin);
        }
      if (up < 0.03) {
        p.round(x - 5, y - 14, 20, 11, 2, '#2c1828');
        p.round(x - 4, y - 13, 18, 9, 1, '#a88a78');
        p.rect(x + 1, y - 9, 8, 1, '#5c2238');
      }
    }
  }
  p.round(-8, 178, 656, 50, 4, '#2c1020');
  p.rect(0, 180, 640, 3, '#c0607a');
  p.rect(0, 183, 640, 4, '#8f3a54');
  p.rect(0, 187, 640, 37, '#5c2238');
  for (let x = 0; x < 640; x += 60) {
    p.rect(x, 187, 1, 37, '#3c1426');
    p.rect(x + 1, 187, 1, 37, '#743048');
  }
  for (let x = 12; x < 640; x += 120)
    if (Math.abs(x + 40 - mx) > 120) {
      p.round(x + 4, 193, 72, 24, 6, '#2c1020');
      p.round(x + 5, 194, 70, 22, 5, '#d08540');
      p.round(x + 7, 196, 66, 18, 4, '#4a1a30');
      p.text(
        ['KING', '23', 'BRON', '6', 'GOAT'][Math.floor(x / 120) % 5],
        x + 40,
        199,
        '#ffc070',
        {
          align: 'center',
        }
      );
    }
  // Spotlights on a truss, with beams that get wider and weaker.
  for (let x = 40; x < 640; x += 130)
    for (const [w, a] of [
      [50, 0.05],
      [34, 0.05],
      [18, 0.05],
    ])
      p.poly(
        [
          [x + 1, 46],
          [x + 9, 46],
          [x + 5 + w, 190],
          [x + 5 - w, 190],
        ],
        `rgba(255,220,150,${a})`
      );
  p.rect(0, 30, 640, 2, '#5a5468');
  p.rect(0, 38, 640, 2, '#3c3648');
  for (let x = 0; x < 640; x += 10)
    p.line(x, x % 20 ? 31 : 38, x + 10, x % 20 ? 38 : 31, '#5a5468');
  for (let x = 40; x < 640; x += 65) {
    p.round(x - 4, 38, 18, 13, 4, K);
    p.round(x - 3, 39, 16, 11, 3, '#6a6480');
    p.rect(x, 40, 9, 1, '#b8b2cc');
    p.ellipse(x + 5, 49, 7, 3, '#fff0b8');
  }
}

/** Code as a compiler sees it: a tree, here with leaves. */
export function owl(p: Pen, r: Random) {
  const words = ['if', '<', '{}', 'x', '10', '=', 'fn', '*', 'ret'];
  const wood: Wood = ['#2a1830', '#4a3050', '#64446a', '#86608c'];
  const nodes: [number, number, number][] = [];
  const grow = (x: number, y: number, d: number) => {
    nodes.push([x, y, d]);
    if (d > 2) return;
    for (const k of [-1, 1]) {
      if (d && r() < 0.12) continue;
      const nx = x + k * (62 >> d) + (r() - 0.5) * 8;
      const ny = y - 40 + d * 3;
      // Out to the side first and then up; the outline goes under all of it.
      for (const [size, off, c] of [
        [7 - d * 1.5, 0, wood[0]],
        [5 - d * 1.5, 0, wood[2]],
        [1, -1, wood[3]],
      ] as const)
        for (let i = 0; i <= 90; i++) {
          const u = ((i / 90) * Math.PI) / 2;
          p.rect(
            Math.round(x + (nx - x) * Math.sin(u) - size / 2 + off),
            Math.round(y + (ny - y) * (1 - Math.cos(u)) - size / 2),
            Math.ceil(size),
            Math.ceil(size),
            c
          );
        }
      grow(nx, ny, d + 1);
    }
  };
  for (let x = 90; x < 640; x += 200) {
    trunk(p, x, 178, FLOOR, 13, wood, x);
    grow(x, 182, 0);
  }
  for (const [x, y, d] of nodes) {
    if (d === 3) {
      leaves(
        p,
        x,
        y - 4,
        15,
        ['#3a2444', '#573660', '#754a7c', '#9c6aa0'],
        x + y
      );
    } else {
      p.disc(x, y, 13, wood[0]);
      p.disc(x, y, 12, wood[1]);
      p.disc(x - 1, y - 1, 10, '#38233c');
    }
    p.text(
      pick(words, r),
      x + 1,
      y - (d === 3 ? 9 : 6),
      d === 3 ? '#d8b0dc' : '#a880b0',
      {
        align: 'center',
      }
    );
  }
  // Sawn trunks in a pile, end on.
  for (let x = 6; x < 640; x += 38) {
    if (Math.abs(((x - 90 + 640) % 200) - 100) > 78) continue;
    for (const [dx, dy] of [
      [0, 0],
      [16, 0],
      [8, 13],
    ]) {
      const [cx, cy] = [x + 8 + dx, 215 - dy];
      p.disc(cx, cy, 9, K);
      p.disc(cx, cy, 8, '#6d4054');
      p.disc(cx, cy, 6.4, '#a87a74');
      p.disc(cx, cy, 4.4, '#8a5c60');
      p.disc(cx, cy, 3, '#b88a80');
      p.disc(cx, cy, 1, '#6d4054');
    }
  }
}

/** Behind bars: what got caught. */
export function wary(p: Pen, r: Random) {
  for (let x = 24; x < 640; x += 104) {
    // A vault door, round at the top.
    p.round(x - 4, 74, 70, 150, 16, '#15191c');
    p.round(x - 3, 75, 68, 149, 15, '#5c6872');
    p.round(x, 78, 62, 146, 13, '#15191c');
    p.round(x + 1, 79, 60, 145, 12, '#2c353b');
    p.round(x + 1, 79, 56, 143, 12, '#3c474e');
    p.round(x + 8, 81, 38, 2, 1, '#6a7780');
    p.round(x + 8, 90, 46, 34, 8, '#15191c');
    p.round(x + 9, 91, 44, 32, 7, '#0c0f11');
    if (r() > 0.4)
      for (const side of [0, 12]) {
        p.round(x + 22 + side, 104, 6, 7, 2, '#ffe08a');
        p.rect(x + 24 + side, 106, 2, 4, K);
      }
    for (let i = 0; i < 5; i++) {
      p.rect(x + 13 + i * 8, 90, 4, 34, '#15191c');
      p.rect(x + 14 + i * 8, 90, 2, 34, '#7e8890');
      p.rect(x + 14 + i * 8, 90, 1, 34, '#b4bec4');
    }
    p.disc(x + 31, 146, 11, '#15191c');
    p.disc(x + 31, 146, 10, '#e8e0d0');
    p.disc(x + 31, 146, 8.4, '#b83a34');
    p.rect(x + 25, 144, 12, 4, CREAM);
    p.round(x + 5, 162, 52, 14, 3, '#15191c');
    p.round(x + 6, 163, 50, 12, 2, '#56626a');
    p.text(
      pick(['length', 'range', 'email', 'url', 'regex'], r),
      x + 31,
      163,
      '#dce4e8',
      {
        align: 'center',
      }
    );
    // Bolts in pairs, hinges, and a handle.
    for (const bx of [x + 5, x + 55])
      for (const by of [130, 184, 206]) {
        p.disc(bx + 1, by, 2, '#15191c');
        p.rect(bx, by - 1, 1, 1, '#b4bec4');
      }
    for (const by of [96, 190]) {
      p.round(x - 7, by, 9, 16, 2, '#15191c');
      p.round(x - 6, by + 1, 7, 14, 1, '#7e8890');
      p.rect(x - 5, by + 2, 1, 12, '#c4ccd0');
    }
    p.round(x + 42, 183, 5, 22, 2, '#15191c');
    p.rect(x + 43, 184, 2, 19, '#c4ccd0');
  }
  p.rect(0, 209, 640, 1, '#15191c');
  p.rect(0, 210, 640, 14, '#c8a23c');
  p.rect(0, 210, 640, 2, '#f0d070');
  for (let x = 0; x < 640; x += 16)
    p.poly(
      [
        [x, 210],
        [x + 8, 210],
        [x, 224],
        [x - 8, 224],
      ],
      '#24282c'
    );
  for (let x = 90; x < 640; x += 104) {
    // Cameras on brackets.
    p.line(x, 40, x + 8, 56, '#15191c', 4);
    p.line(x, 40, x + 8, 56, '#7e8890', 2);
    p.round(x - 9, 52, 28, 13, 4, '#15191c');
    p.round(x - 8, 53, 26, 11, 3, '#54606a');
    p.round(x - 5, 54, 18, 2, 1, '#98a4ac');
    p.disc(x + 18, 58, 5, '#15191c');
    p.disc(x + 18, 58, 3.4, '#2a6a80');
    p.disc(x + 17, 57, 1.4, '#a8f0ff');
    p.rect(x - 5, 59, 2, 2, '#ff5a4a');
  }
}

/** A studio where nobody was careful. */
export function splat(p: Pen, r: Random) {
  const cs: readonly Tone[] = [
    ['#a83c66', '#d0608a', '#f0a0bc'],
    ['#386e98', '#5a9ac8', '#a0d0f0'],
    ['#b07c28', '#e0a848', '#ffdc90'],
    ['#4e8a50', '#7ab87a', '#b8e4b0'],
    ['#6a4c90', '#9a78c0', '#ccb0e8'],
  ];
  const blob = (
    x: number,
    y: number,
    size: number,
    [dark, mid, light]: Tone
  ) => {
    const seed = Math.floor(x * 3 + y);
    const reach = Math.ceil(size * 1.6);
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        const a = Math.atan2(dy, dx);
        const edge = size * (0.75 + noise(a * 2.2 + 9, seed) * 0.75);
        const d = Math.hypot(dx, dy * 1.15);
        if (d > edge) continue;
        p.rect(
          x + dx,
          y + dy,
          1,
          1,
          d > edge - 1.2 && dy > 0
            ? dark
            : dx < -size * 0.2 &&
                dy < -size * 0.25 &&
                d < edge * 0.62 &&
                d > edge * 0.4
              ? light
              : mid
        );
      }
    for (let i = 0; i < 5; i++) {
      const a = hash(seed, i) * 6.3;
      const far = size * (1.5 + hash(seed, i, 2) * 0.9);
      p.disc(
        x + Math.cos(a) * far,
        y + Math.sin(a) * far * 0.8,
        1 + hash(seed, i, 3) * 1.8,
        mid
      );
    }
    for (let i = 0; i < 3; i++) {
      const dx = (hash(seed, i, 7) - 0.5) * size * 1.2;
      const long = size * (0.9 + hash(seed, i, 8) * 1.6);
      p.rect(x + dx, y, 2, long, mid);
      p.disc(x + dx + 1, y + long, 2, mid);
      p.rect(x + dx, y + size * 0.6, 1, long - size * 0.6, light);
    }
  };
  p.g.save();
  for (let i = 0; i < 34; i++) {
    p.g.globalAlpha = 0.38 + r() * 0.3;
    blob(
      Math.floor(r() * 640),
      Math.floor(46 + r() * 150),
      5 + Math.floor(r() * 9),
      pick(cs, r)
    );
  }
  p.g.restore();
  const wood: Wood = ['#3a2414', '#6a4426', '#94663c', '#c89a64'];
  for (let x = 30; x < 640; x += 112) {
    timber(p, [x + 29, 78], [x + 29, 212], 5, wood, x);
    timber(p, [x + 16, 84], [x - 1, 223], 5, wood, x + 1);
    timber(p, [x + 42, 84], [x + 59, 223], 5, wood, x + 2);
    p.round(x - 2, 88, 62, 52, 2, K);
    p.round(x - 1, 89, 60, 50, 1, '#fff4dc');
    p.rect(x - 1, 137, 60, 2, '#d0c0a0');
    p.g.save();
    p.g.beginPath();
    p.g.rect(x, 90, 58, 47);
    p.g.clip();
    // A sun over hills, or just more splats.
    if (r() > 0.5) {
      const [a, b, c] = [pick(cs, r), pick(cs, r), pick(cs, r)];
      p.rect(x, 90, 58, 47, b[2]);
      p.disc(x + 16 + r() * 26, 104, 8, a[1]);
      p.ellipse(x + 14, 140, 34, 20, c[1]);
      p.ellipse(x + 46, 142, 30, 26, c[0]);
    } else
      for (let k = 0; k < 5; k++)
        blob(
          Math.floor(x + 8 + r() * 42),
          Math.floor(98 + r() * 28),
          4 + Math.floor(r() * 5),
          pick(cs, r)
        );
    p.g.restore();
    timber(p, [x - 6, 141], [x + 64, 141], 5, wood, x + 3);
    // Tins underneath, running over.
    for (const tx of [x + 12, x + 32]) {
      const [dark, mid, light] = pick(cs, r);
      p.round(tx, 208, 15, 16, 2, K);
      p.round(tx + 1, 209, 13, 14, 1, '#8d93a6');
      p.rect(tx + 2, 209, 3, 14, '#d7dbe6');
      p.rect(tx + 1, 213, 13, 6, mid);
      p.ellipse(tx + 7.5, 209, 7, 2, dark);
      p.ellipse(tx + 7.5, 209, 5, 1, light);
      p.rect(tx + 9, 209, 3, 7, mid);
    }
  }
}

/** A busy kitchen. */
export function grill(p: Pen, r: Random) {
  p.round(-4, 60, 648, 7, 3, K);
  p.rect(0, 61, 640, 2, '#a8a2bc');
  p.rect(0, 63, 640, 3, '#5a5468');
  for (let x = 12; x < 640; x += 26) {
    p.cable(x - 2, 64, x + 2, 64, 6, K, 2);
    const kind = Math.floor(r() * 4);
    if (kind === 0) {
      // A pan, seen from below.
      p.round(x - 2, 70, 5, 14, 2, K);
      p.rect(x - 1, 71, 2, 13, '#8a5a34');
      p.disc(x, 92, 11, K);
      p.disc(x, 92, 10, '#3a3546');
      p.disc(x - 1, 91, 8.4, '#544e64');
      p.disc(x - 2, 90, 5, '#6e6882');
      p.rect(x - 6, 85, 3, 1, '#a8a2bc');
    } else if (kind === 1) {
      // A slice with slots.
      p.round(x - 2, 70, 4, 18, 1, K);
      p.rect(x - 1, 71, 2, 16, '#c08a50');
      p.round(x - 6, 87, 12, 18, 3, K);
      p.round(x - 5, 88, 10, 16, 2, '#a8adb8');
      p.rect(x - 4, 89, 1, 13, '#e8ecf4');
      for (const dx of [-2, 0, 2]) p.rect(x + dx, 92, 1, 9, K);
    } else if (kind === 2) {
      // A ladle.
      p.rect(x - 1, 70, 3, 26, K);
      p.rect(x, 70, 1, 26, '#d7dbe6');
      p.ellipse(x, 100, 8, 6, K);
      p.ellipse(x, 100, 7, 5, '#8d93a6');
      p.ellipse(x - 2, 98, 4, 2, '#e8ecf4');
    } else {
      // A string of garlic and peppers.
      for (let k = 0; k < 5; k++) {
        const [cx, cy] = [x + (k % 2 ? 3 : -3), 74 + k * 6];
        p.disc(cx, cy, 4, K);
        p.disc(cx, cy, 3, k % 3 ? '#e8dcc0' : '#c8402c');
        p.rect(cx - 2, cy - 2, 2, 1, k % 3 ? '#ffffff' : '#ff9a80');
      }
    }
  }
  const steel: Tone = ['#5a5f6c', '#8a8f9c', '#d4d8e0'];
  const coats: readonly Tone[] = [
    ['#6e2c26', '#a84a3c', '#e8886a'],
    ['#7a4a1c', '#b87a34', '#f0bc70'],
    ['#34506a', '#5a80a0', '#a0c4dc'],
  ];
  for (let x = 6; x < 640; x += 106) {
    range(p, x, FLOOR, steel);
    if (r() > 0.25) saucepan(p, x + 24, FLOOR - 58, 13, pick(coats, r));
    if (r() > 0.4) saucepan(p, x + 62, FLOOR - 58, 9, pick(coats, r));
    // Boards and a pot of herbs in the gap.
    p.round(x + 91, FLOOR - 32, 12, 32, 3, K);
    p.round(x + 92, FLOOR - 31, 10, 30, 2, '#b98a52');
    p.rect(x + 94, FLOOR - 29, 1, 26, '#dcb47c');
    p.disc(x + 97, FLOOR - 26, 1.6, K);
  }
}

/** Props that hold the mountain up, gold in between. */
export function miner(p: Pen, r: Random) {
  // Seams of gold, in lumps.
  for (let i = 0; i < 9; i++) {
    let [x, y] = [r() * 640, 60 + r() * 120];
    for (let k = 0; k < 9; k++) {
      x += 4 + r() * 6;
      y += (r() - 0.45) * 8;
      const s = 1.4 + r() * 2;
      p.disc(x, y, s + 1, '#1c1016');
      p.disc(x, y, s, '#b8781c');
      p.disc(x - 0.6, y - 0.6, s * 0.6, '#ffc93d');
      p.rect(x - 1, y - 1, 1, 1, '#fff0a8');
    }
  }
  for (let n = 0, x = 26; x < 660; x += 104, n++) {
    const lean = (hash(n, 1) - 0.5) * 7;
    const far = 78 + (hash(n, 2) - 0.5) * 8;
    // Planks hold the rock back between the props, a few are missing.
    for (let k = 0; k < 7; k++) {
      if (hash(n, k, 5) > 0.62) continue;
      const y = 74 + k * 20 + (hash(n, k) - 0.5) * 4;
      timber(
        p,
        [x - 4 + hash(n, k, 7) * 14, y],
        [x + far + 4 - hash(n, k, 8) * 14, y + (hash(n, k, 9) - 0.5) * 7],
        9,
        ['#180e10', '#2e1c18', '#442a20', '#5c3c2a'],
        n * 10 + k
      );
    }
    timber(
      p,
      [x + 4, 78],
      [x + 26, 53],
      7,
      ['#1c100c', '#442a1c', '#5e3c26', '#865836'],
      n + 40
    );
    timber(
      p,
      [x + far - 4, 78],
      [x + far - 26, 53],
      7,
      ['#1c100c', '#442a1c', '#5e3c26', '#865836'],
      n + 50
    );
    timber(p, [x + lean, 50], [x, FLOOR], 12, OAK, n);
    timber(p, [x + far - lean, 50], [x + far, FLOOR], 12, OAK, n + 20);
    timber(
      p,
      [x - 13, 47 + lean / 3],
      [x + far + 13, 47 - lean / 3],
      13,
      OAK,
      n + 30
    );
    for (const px of [x + lean, x + far - lean]) plate(p, px, 50, 15, 11);
    // Rope around the joints of some, a lantern on others.
    if (n % 2)
      for (let k = 0; k < 4; k++) {
        p.round(x - 8, 118 + k * 3, 16, 3, 1, '#3a2814');
        p.rect(x - 7, 118 + k * 3, 14, 1, '#c8a468');
      }
    else {
      p.rect(x + far / 2, 53, 1, 14, K);
      p.g.save();
      for (const [q, a] of [
        [30, 0.06],
        [19, 0.09],
        [10, 0.14],
      ]) {
        p.g.globalAlpha = a;
        p.disc(x + far / 2, 77, q, '#ffc870');
      }
      p.g.restore();
      p.round(x + far / 2 - 4, 66, 9, 4, 1, K);
      p.round(x + far / 2 - 5, 69, 11, 14, 3, K);
      p.round(x + far / 2 - 3, 71, 7, 10, 2, '#ffc93d');
      p.rect(x + far / 2 - 1, 73, 3, 6, '#fff4c0');
      p.round(x + far / 2 - 5, 82, 11, 3, 1, '#5a5468');
    }
  }
  for (let x = 2; x < 640; x += 14)
    timber(
      p,
      [x, 222],
      [x + 9, 222],
      4,
      ['#1c100c', '#3a2418', '#54341f', '#7a4c2e'],
      x
    );
  p.rect(0, 217, 640, 4, K);
  p.rect(0, 218, 640, 1, '#d7dbe6');
  p.rect(0, 219, 640, 1, '#6a6f7e');
  for (const x of [66, 540]) {
    // The heap first, then the side of the cart in front of it.
    const coins = Array.from({ length: 34 }, () => {
      const u = r() * 2 - 1;
      const top = 13 * (1 - u * u);
      return { u, up: r() * top, flat: 0.35 + r() * 0.65 };
    }).toSorted((a, b) => b.up - a.up);
    p.ellipse(x + 18, 201, 17, 11, '#a86a14');
    for (const { u, up, flat } of coins) {
      const [cx, cy] = [x + 18 + u * 16, 200 - up];
      p.ellipse(cx, cy + 1, 4, 4 * flat + 1, '#8a4a10');
      p.ellipse(cx, cy, 4, 4 * flat, up > 7 ? '#ffd45a' : '#e8a82c');
      p.ellipse(cx, cy, 2, 2 * flat, up > 7 ? '#fff0b0' : '#ffc93d');
    }
    for (let k = 0; k < 18; k++) {
      const half = 20 - Math.round(k * 0.36) - (k > 15 ? (k - 15) * 2 : 0);
      p.rect(x + 18 - half, 200 + k, half * 2, 1, K);
      if (k > 16) continue;
      p.rect(x + 19 - half, 200 + k, half * 2 - 2, 1, '#5a5468');
      p.rect(x + 19 - half, 200 + k, 3, 1, '#8d87a0');
      p.rect(x + 13 + half, 200 + k, 4, 1, '#3a3248');
    }
    for (const q of [9, 18, 27]) p.rect(x + q, 203, 1, 12, '#3a3248');
    p.round(x - 4, 198, 44, 5, 2, K);
    p.rect(x - 2, 199, 40, 2, '#a8adbe');
    p.rect(x - 2, 199, 40, 1, '#e8ecf4');
    for (const q of [9, 27]) {
      p.disc(x + q, 217, 5, K);
      p.disc(x + q, 217, 4, '#8d93a6');
      p.disc(x + q, 217, 1.6, K);
    }
    // Two that fell off.
    for (const [cx, w] of [
      [x + 47, 4],
      [x - 11, 3],
    ]) {
      p.ellipse(cx, 217, w, 2, '#8a4a10');
      p.ellipse(cx, 216, w, 2, '#ffc93d');
    }
  }
}

/** An orchard, and lunch. */
export function basket(p: Pen, r: Random) {
  hills(p, 190, 50, ['#4f7a48', '#5f8c54', '#7aa866'], 3);
  hills(p, 208, 26, ['#416a3c', '#507e48', '#6c9c58'], 11);
  const wood: Wood = ['#2e1a0c', '#4a2e18', '#6b4526', '#94663c'];
  // A fence between the trees.
  for (let x = -4; x < 640; x += 30)
    timber(p, [x, 188], [x, FLOOR], 6, wood, x);
  for (const y of [196, 210])
    for (let x = -10; x < 640; x += 60)
      timber(
        p,
        [x, y + (hash(x, y) - 0.5) * 4],
        [x + 64, y + (hash(x, y, 2) - 0.5) * 4],
        5,
        wood,
        x + y
      );
  for (let x = 43; x < 660; x += 92) {
    trunk(p, x, 140, FLOOR, 10, wood, x);
    leaves(
      p,
      x,
      112 + r() * 10,
      25 + r() * 6,
      ['#2c5230', '#3f6f3c', '#568c48', '#86b85c'],
      x
    );
    for (let i = 0; i < 7; i++) {
      const [ax, ay] = [x - 20 + r() * 40, 98 + r() * 34];
      p.disc(ax, ay, 3, '#4a1814');
      p.disc(ax, ay, 2.4, '#d8443a');
      p.rect(ax - 1, ay - 2, 1, 1, '#ffb0a0');
      p.rect(ax, ay - 4, 1, 2, '#2e1a0c');
    }
  }
  for (let x = 50; x < 640; x += 150) {
    for (let k = 0; k < 12; k++) {
      const half = 32 + k * 0.6 + Math.sin(k * 2 + x) * 0.8;
      for (let i = -Math.round(half); i < half; i++) {
        const [a, b] = [Math.floor((i + 60) / 7), Math.floor(k / 3)];
        p.rect(
          x + 32 + i,
          212 + k,
          1,
          1,
          (a + b) % 2 ? '#c84a4a' : a % 2 ? '#f0e6d4' : '#e09a90'
        );
      }
    }
    // Woven, with a cloth over the edge.
    p.cable(x + 20, 200, x + 46, 200, -9, '#3a2410', 4);
    p.cable(x + 20, 200, x + 46, 200, -9, '#a87a42', 2);
    p.round(x + 17, 198, 32, 17, 4, '#3a2410');
    for (let k = 0; k < 15; k++)
      for (let i = 0; i < 30; i += 3)
        p.rect(
          x + 18 + i,
          199 + k,
          3,
          1,
          (Math.floor(i / 3) + Math.floor(k / 2)) % 2 ? '#b8864a' : '#8a6030'
        );
    p.round(x + 15, 197, 36, 4, 1, '#3a2410');
    p.rect(x + 16, 198, 34, 2, '#ecc88c');
    for (let k = 0; k < 7; k++)
      p.rect(x + 35 + k / 2, 198 + k, 10 - k, 1, k % 2 ? '#f0f0ff' : '#a8c0e8');
    p.disc(x + 58, 214, 4, '#4a1814');
    p.disc(x + 58, 214, 3, '#d8443a');
  }
  for (let i = 0; i < 160; i++) {
    const x = r() * 640;
    const h = 3 + r() * 5;
    p.line(
      x,
      FLOOR,
      x + (r() - 0.5) * 4,
      FLOOR - h,
      r() > 0.5 ? '#8fc070' : '#5f9450'
    );
    if (r() > 0.88)
      p.disc(x, FLOOR - h, 1.6, pick(['#ffe08a', '#ffffff', '#ffb0c8'], r));
  }
}

/** A sweet shop. */
export function crave(p: Pen, r: Random) {
  const board: Wood = ['#5a3040', '#c08060', '#ffe8cc', '#ffffff'];
  for (let x = 8; x < 640; x += 92)
    for (const y of [96, 136, 176]) {
      ledge(p, x, y, 80, board);
      for (let i = 0; i < 5; i++) {
        const k = Math.floor(r() * 5);
        const q = x + 9 + i * 15;
        if (k === 0) {
          // A jar of sweets.
          p.round(q - 6, y - 17, 12, 16, 4, '#5a3040');
          p.round(q - 5, y - 16, 10, 14, 3, '#f8e8e0');
          for (let n = 0; n < 9; n++)
            p.disc(
              q - 3 + (n % 3) * 3,
              y - 4 - Math.floor(n / 3) * 3,
              1.6,
              ['#e0508a', '#ffc93d', '#6ac8a0', '#7ab0f0'][Math.floor(r() * 4)]
            );
          p.rect(q - 4, y - 14, 1, 9, '#ffffff');
          p.round(q - 5, y - 20, 10, 5, 2, '#5a3040');
          p.rect(q - 4, y - 19, 8, 2, '#e06a6a');
        } else if (k === 1) {
          // A cupcake in a folded case.
          for (let n = 0; n < 7; n++) {
            const half = 4 + Math.round((6 - n) * 0.35);
            p.rect(q - half - 1, y - 7 + n, half * 2 + 2, 1, '#5a3040');
            for (let s = -half; s < half; s++)
              p.rect(
                q + s,
                y - 7 + n,
                1,
                1,
                (s + 20) % 3 ? '#e08a70' : '#a8503c'
              );
          }
          for (const [dy, half] of [
            [8, 7],
            [11, 5.4],
            [14, 3.4],
          ]) {
            p.ellipse(q, y - dy, half, 3, '#5a3040');
            p.ellipse(q, y - dy, half - 1, 2.4, '#ffb8d4');
            p.rect(q - half / 2, y - dy - 2, half * 0.7, 1, '#fff0f6');
          }
          p.disc(q, y - 18, 2.4, '#5a3040');
          p.disc(q, y - 18, 1.7, '#e23d3d');
        } else if (k === 2) {
          p.ellipse(q, y - 6, 8, 6, '#5a3040');
          p.ellipse(q, y - 6, 7, 5, '#c07838');
          p.ellipse(q - 1, y - 7, 5.4, 3.4, '#e0a058');
          for (const dx of [-4, 0, 3])
            p.line(q + dx, y - 9, q + dx + 1, y - 6, '#fff0cc');
        } else if (k === 3) {
          // A ring with icing.
          p.disc(q, y - 7, 7, '#5a3040');
          p.disc(q, y - 7, 6, '#d08a4a');
          p.disc(q, y - 8, 5, pick(['#e0508a', '#8a5a3c', '#fff0d8'], r));
          p.disc(q, y - 7, 2, '#5a3040');
          for (let n = 0; n < 5; n++)
            p.rect(
              q + Math.cos(n * 1.3) * 3.6,
              y - 8 + Math.sin(n * 1.3) * 3,
              1,
              1,
              '#ffe08a'
            );
        }
      }
    }
  for (let x = 24; x < 640; x += 120) {
    p.round(x, 192, 104, 34, 6, '#5a3040');
    p.round(x + 1, 193, 102, 33, 5, '#c86a8a');
    for (let i = 0; i < 4; i++) {
      p.round(x + 6 + i * 24, 203, 20, 18, 4, '#a84e6e');
      p.round(x + 7 + i * 24, 204, 18, 16, 3, '#e08aa6');
      p.rect(x + 10 + i * 24, 205, 10, 1, '#ffd0e0');
    }
    p.round(x - 5, 188, 114, 9, 4, '#5a3040');
    p.round(x - 4, 189, 112, 7, 3, '#fff0d8');
    p.rect(x, 193, 104, 2, '#d8b098');
    // Icing runs down over the edge.
    for (let i = 0; i < 11; i++)
      p.round(x + i * 10, 194, 7, 4 + Math.floor(hash(x, i) * 6), 3, '#fff0d8');
  }
}

/** A house that parses, but should not. */
export function quasi(p: Pen, r: Random) {
  const gold: Tone = ['#4a3c22', '#7c6a40', '#b8a468'];
  const wood: Wood = ['#141014', '#2a2224', '#3e3432', '#5a4c44'];
  for (let i = 0; i < 9; i++) {
    const [w, h] = [38 + r() * 14, 34 + r() * 16];
    const x = 20 + i * 70 + w / 2;
    const y = 74 + r() * 46 + h / 2;
    const tilt = (r() - 0.5) * 0.34;
    p.line(x, y - h / 2 - 12, x - w / 4, y - h / 2, K);
    p.line(x, y - h / 2 - 12, x + w / 4, y - h / 2, K);
    p.disc(x, y - h / 2 - 12, 2, gold[2]);
    const oval = i % 3 === 1;
    const look = (r() - 0.5) * 9;
    for (let dy = -h; dy < h; dy++)
      for (let dx = -w; dx < w; dx++) {
        const a = dx * Math.cos(tilt) + dy * Math.sin(tilt);
        const b = dy * Math.cos(tilt) - dx * Math.sin(tilt);
        const e = oval
          ? (1 - Math.hypot(a / (w / 2), b / (h / 2))) * (h / 2)
          : Math.min(w / 2 - Math.abs(a), h / 2 - Math.abs(b));
        if (e < 0) continue;
        const lit = a + b * 1.4 < 0;
        const bead = Math.floor((a + b + 200) / 3) % 2;
        let c =
          e < 1
            ? K
            : e < 3
              ? lit
                ? gold[2]
                : gold[1]
              : e < 4.4
                ? bead
                  ? gold[0]
                  : gold[1]
                : e < 5.4
                  ? K
                  : '';
        if (!c) {
          const lid = (b * b) / 56 + (a * a) / 150;
          const iris = Math.hypot(a - look, b);
          c =
            lid > 1
              ? noise(dx / 5, dy / 5, i) > 0.55
                ? '#2a2028'
                : '#211a20'
              : iris < 1.8
                ? K
                : iris < 4.4
                  ? '#5a8c54'
                  : iris < 5.2
                    ? '#2c4a2c'
                    : lid > 0.82
                      ? '#a89a88'
                      : '#e4dcc4';
        }
        p.rect(Math.round(x + dx), Math.round(y + dy), 1, 1, c);
      }
  }
  // Doors that lean, each its own way.
  for (let x = 34; x < 640; x += 128) {
    const lean = 8 + hash(x, 1) * 6;
    for (let y = 160; y < FLOOR; y++) {
      const v = (FLOOR - y) / 64;
      const off = lean * v + Math.sin(v * 5) * 1.5;
      const round =
        v > 0.72 ? (1 - Math.sqrt(1 - ((v - 0.72) / 0.28) ** 2)) * 22 : 0;
      const [a, b] = [x + off + round, x + 48 + off * 0.6 - round];
      if (b - a < 4) continue;
      p.rect(a, y, b - a, 1, wood[0]);
      p.rect(a + 1, y, b - a - 2, 1, wood[3]);
      p.rect(a + 4, y, b - a - 8, 1, wood[0]);
      if (b - a < 12) continue;
      for (let k = Math.ceil(a + 5); k < b - 5; k++) {
        const plank = Math.floor((k - a) / 8);
        p.rect(
          k,
          y,
          1,
          1,
          Math.floor(k - a) % 8 === 0
            ? wood[0]
            : noise(k / 2, y / 12, plank) > 0.62
              ? wood[1]
              : wood[2]
        );
      }
      if (y === 182 || y === 208) p.rect(a + 5, y, 20, 1, '#8a8478');
      if ((y > 182 && y < 186) || (y > 208 && y < 212))
        p.rect(a + 5, y, 20, 1, '#4a463e');
    }
    p.disc(x + 40, 196, 3, K);
    p.disc(x + 40, 196, 2, '#e0b84a');
    p.rect(x + 39, 195, 1, 1, '#fff0a8');
    p.rect(x + 40, 201, 1, 3, K);
  }
  for (let i = 0; i < 16; i++)
    p.text(
      [';', '??', 'nil', '=>', '~'][i % 5],
      r() * 620,
      48 + r() * 120,
      '#5a5054'
    );
  // Webs in the corners up there.
  for (let x = 90; x < 640; x += 210) {
    for (let k = 0; k < 5; k++) {
      const a = 0.1 + k * 0.36;
      p.line(x, 34, x + Math.cos(a) * 34, 34 + Math.sin(a) * 30, '#4c4448');
    }
    for (const q of [10, 19, 28])
      for (let k = 0; k < 4; k++) {
        const [a, b] = [0.1 + k * 0.36, 0.1 + (k + 1) * 0.36];
        p.cable(
          x + Math.cos(a) * q,
          34 + Math.sin(a) * q * 0.88,
          x + Math.cos(b) * q,
          34 + Math.sin(b) * q * 0.88,
          -1.4,
          '#4c4448'
        );
      }
  }
}

/** The moon, with a view of home. */
export function moonqwake(p: Pen, r: Random) {
  for (let i = 0; i < 240; i++) {
    const [x, y] = [r() * 640, 34 + r() * 150];
    const c = pick(['#ffffff', '#9aa4d0', '#5d6590'], r);
    p.rect(x, y, 1, 1, c);
    if (r() > 0.95) {
      p.rect(x - 1, y, 3, 1, c);
      p.rect(x, y - 1, 1, 3, c);
    }
  }
  // Earth: seas and land from noise, clouds in streaks, and its night side.
  const [ex, ey, er] = [330, 92, 36];
  for (let y = -er - 4; y <= er + 4; y++)
    for (let x = -er - 4; x <= er + 4; x++) {
      const d = Math.hypot(x, y);
      if (d > er + 3) continue;
      if (d > er) {
        p.g.globalAlpha = 0.3;
        p.rect(ex + x, ey + y, 1, 1, '#7ab6f0');
        p.g.globalAlpha = 1;
        continue;
      }
      const z = Math.sqrt(er * er - x * x - y * y) / er;
      const [lon, lat] = [Math.atan2(x / er, z) * 2.4, (y / er) * 3];
      const land =
        noise(lon + 5, lat + 9, 2) * 0.7 + noise(lon * 3, lat * 3, 4) * 0.3;
      const cloud = noise(lon * 1.4 + lat * 0.5, lat * 4, 9);
      const sun =
        (-x * 0.72 - y * 0.42) / er + z * 0.62 + (hash(x, y) - 0.5) * 0.12;
      const shade = sun > 0.5 ? 2 : sun > 0.05 ? 1 : 0;
      const set =
        cloud > 0.68 || Math.abs(y) > er * 0.9
          ? ['#5a6a9c', '#c4d4ec', '#ffffff']
          : land > 0.53
            ? ['#1c3c4c', '#3c8a58', '#78c06a']
            : ['#142a5c', '#2a62b8', '#4a90dc'];
      p.rect(ex + x, ey + y, 1, 1, set[shade]);
    }
  hills(p, 190, 42, ['#14162a', '#1d2038', '#32365a'], 4);
  hills(p, 212, 26, ['#22253e', '#2e3250', '#50567e'], 8);
  // Craters, lit at the far rim.
  for (let i = 0; i < 14; i++) {
    const [x, y, w] = [r() * 640, 204 + r() * 16, 7 + r() * 14];
    p.ellipse(x, y - 1, w + 2, 4, '#6a7098');
    p.ellipse(x, y, w + 1, 3.4, '#1a1c30');
    p.ellipse(x + 1, y + 1, w - 1, 2, '#262a44');
  }
  for (let i = 0; i < 26; i++) {
    const [x, y] = [r() * 640, 208 + r() * 14];
    const s = 1.5 + r() * 2.5;
    p.disc(x, y, s, '#1a1c30');
    p.disc(x - 0.5, y - 0.5, s * 0.7, '#6a7098');
  }
  // Somebody has been here before.
  for (const x of [110, 560]) {
    for (const side of [-1, 1]) {
      p.line(x + side * 8, 200, x + side * 17, 219, K, 3);
      p.line(x + side * 8, 200, x + side * 17, 219, '#a8a2bc');
      p.round(x + side * 17 - 4, 218, 8, 3, 1, '#d0a040');
    }
    p.round(x - 13, 192, 26, 14, 4, K);
    p.round(x - 12, 193, 24, 12, 3, '#c8902c');
    for (let k = 0; k < 6; k++)
      p.line(
        x - 10 + k * 4,
        194,
        x - 8 + k * 4,
        203,
        k % 2 ? '#ffe08a' : '#8a5a1c'
      );
    p.round(x - 9, 178, 18, 16, 5, K);
    p.round(x - 8, 179, 16, 14, 4, '#a8a2bc');
    p.round(x - 7, 180, 6, 10, 2, '#e0dcec');
    p.disc(x + 2, 185, 3, K);
    p.disc(x + 2, 185, 2, '#7ad3e8');
    p.line(x, 178, x + 5, 171, '#a8a2bc');
    p.disc(x + 6, 170, 2.4, '#e0dcec');
  }
}

/** Sheet music all over, and keys to walk along. */
export function noteboard(p: Pen, r: Random) {
  const wave = (x: number) => Math.sin(x / 70) * 7;
  for (const y of [78, 142]) {
    for (let i = 0; i < 5; i++)
      for (let x = 0; x < 640; x++)
        p.rect(x, Math.round(y + i * 8 + wave(x + y)), 1, 1, '#7a68b4');
    for (let x = 30; x < 630; x += 34 + r() * 26) {
      const n = y + Math.floor(r() * 7) * 4 + wave(x + y);
      const c = pick(['#e0c8ff', '#ffb8dc', '#a8d8ff', '#ffe0a0'], r);
      const head = (hx: number, hy: number) => {
        for (let k = -4; k <= 3; k++) {
          const half = Math.round(
            5.6 * Math.sqrt(Math.max(0, 1 - ((k + 0.5) / 4.4) ** 2))
          );
          p.rect(hx - half - k * 0.5 - 1, hy + k, half * 2 + 2, 1, '#241a44');
          p.rect(hx - half - k * 0.5, hy + k, half * 2, 1, c);
        }
        p.rect(hx - 2, hy - 3, 3, 1, '#ffffff');
      };
      const pair = r() > 0.5;
      const m = pair ? y + Math.floor(r() * 7) * 4 + wave(x + y) : n;
      const top = Math.min(n, m) - 20;
      p.rect(x + 3, top, 4, n - top, '#241a44');
      p.rect(x + 4, top, 2, n - top, c);
      if (pair) {
        p.rect(x + 23, top - 3, 4, m - top + 3, '#241a44');
        p.rect(x + 24, top - 3, 2, m - top + 3, c);
        for (let k = 0; k < 22; k++) {
          p.rect(x + 4 + k, top - 1 - k * 0.14, 1, 6, '#241a44');
          p.rect(x + 4 + k, top - k * 0.14, 1, 4, c);
        }
        head(x + 20, m);
      } else {
        for (let k = 0; k < 11; k++)
          p.rect(x + 6 + Math.sin(k / 4) * 5, top + k, 3, 1, c);
      }
      head(x, n);
      if (pair) x += 20;
    }
  }
  p.round(-4, 190, 648, 8, 2, '#100c1c');
  p.rect(0, 191, 640, 2, '#7a3a5c');
  p.rect(0, 193, 640, 2, '#4c2040');
  for (let x = 0; x < 640; x += 14) {
    p.round(x, 192, 14, 32, 3, '#1c1c2c');
    p.rect(x + 1, 195, 12, 26, '#f0ece0');
    p.round(x + 1, 216, 12, 7, 2, '#c4bcb0');
    p.round(x + 1, 208, 12, 12, 2, '#ffffff');
    p.rect(x + 11, 195, 2, 22, '#cfc7ba');
  }
  for (let x = 0; x < 640; x += 14)
    if ([1, 2, 4, 5, 6].includes((x / 14) % 7)) {
      p.round(x - 5, 192, 10, 21, 2, '#0c0a14');
      p.round(x - 3, 193, 6, 16, 1, '#38324c');
      p.rect(x - 2, 194, 1, 13, '#6a6288');
    }
}

/** Everybody's numbers, pinned up over the islands. */
export function statpixel(p: Pen, r: Random) {
  for (let x = 16; x < 640; x += 76) {
    const [dy, tilt] = [Math.floor(r() * 6), (r() - 0.5) * 5];
    const y = 72 + dy;
    for (let k = 0; k < 60; k++) {
      const off = Math.round((k / 60 - 0.5) * tilt);
      p.rect(x + k, y + off + 3, 1, 76, '#161928');
      p.rect(
        x + k,
        y + off,
        1,
        76,
        k === 0 || k === 59 ? '#11131e' : '#363d5a'
      );
      p.rect(x + k, y + off, 1, 2, '#6a76a4');
      p.rect(x + k, y + off + 74, 1, 2, '#262b42');
    }
    // Blocky faces, as they are in the game.
    const skin = pick(['#c8966a', '#8a5a3c', '#e8c098'], r);
    p.rect(x + 5, y + 6, 18, 18, K);
    p.rect(x + 6, y + 7, 16, 16, skin);
    p.rect(x + 6, y + 7, 16, 4, pick(['#4a2a1c', '#c8963c', '#2a2a34'], r));
    p.rect(x + 6, y + 11, 2, 4, '#4a2a1c');
    for (const ex of [x + 8, x + 16]) {
      p.rect(ex, y + 15, 2, 2, '#ffffff');
      p.rect(ex + 2, y + 15, 2, 2, '#3a4a9a');
    }
    p.rect(x + 12, y + 19, 4, 2, '#8a4a3a');
    for (let i = 0; i < 3; i++)
      p.round(x + 27, y + 8 + i * 6, 12 + r() * 15, 3, 1, '#8a96c0');
    p.rect(x + 5, y + 68, 50, 1, '#6a76a4');
    let [ly, n] = [y + 62, 0];
    for (let i = 0; i < 10; i++) {
      n = y + 34 + r() * 28 - i * 1.4;
      p.line(x + 6 + i * 4.8, ly + 1, x + 10.8 + i * 4.8, n + 1, '#8a5a1c');
      p.line(x + 6 + i * 4.8, ly, x + 10.8 + i * 4.8, n, '#ffc93d');
      ly = n;
    }
    p.disc(x + 54, n, 2.4, '#fff0a8');
    p.disc(x + 30, y + 2 - tilt * 0.02, 3.4, K);
    p.disc(x + 30, y + 1, 2.6, pick(['#e23d3d', '#5ec26a', '#6ab0ff'], r));
    p.rect(x + 29, y - 1, 1, 1, '#ffffff');
  }
  // Islands far off, with a bridge of wool now and then.
  for (let x = 10; x < 640; x += 92) {
    const y = 172 + Math.floor(r() * 16);
    const w = 36 + Math.floor(r() * 5) * 4;
    for (let k = 0; k < 9; k++) {
      const in2 =
        Math.floor((k * k) / 5) + (k ? Math.floor(hash(x, k) * 5) : 0);
      const c =
        k === 0
          ? '#5a9a58'
          : k < 2
            ? '#456c50'
            : hash(x, k, 3) > 0.5
              ? '#4a4a68'
              : '#3c3e5c';
      if (w - in2 * 2 > 3) p.rect(x + in2, y + k * 3, w - in2 * 2, 3, c);
    }
    p.rect(x, y, w, 1, '#8ac47c');
    const wool = pick(['#a8484c', '#4a70a8', '#4c8a58', '#b0964a'], r);
    p.rect(x + 6, y - 12, 4, 12, '#6a5a48');
    for (const [a, b, c] of [
      [0, -20, 16],
      [-3, -16, 22],
    ])
      p.rect(x + a, y + b, c, 5, '#3e6e50');
    // A bed under a little roof of it.
    p.rect(x + w - 14, y - 4, 10, 3, wool);
    p.rect(x + w - 7, y - 5, 3, 2, '#e8e8f0');
    if (r() > 0.4)
      for (let k = 0; k < 9; k++)
        p.rect(x + w + k * 5, y, 5, 4, k % 2 ? wool : '#d8d8e4');
  }
}

/** A temple for numbers. */
export function baerscript(p: Pen, r: Random) {
  const sand: Tone = ['#7a6238', '#b09458', '#e4cc90'];
  // A frieze along the top with a wave in it.
  p.round(-4, 40, 648, 14, 2, '#3a2c14');
  p.rect(0, 41, 640, 12, '#8a7244');
  p.rect(0, 41, 640, 1, '#d8bc7c');
  for (let x = 0; x < 640; x += 16)
    for (let k = 0; k < 14; k++) {
      const a = k * 0.48;
      p.rect(
        x + 8 + Math.cos(a) * (5 - k * 0.3),
        48 + Math.sin(a) * (4 - k * 0.2),
        2,
        1,
        '#54421f'
      );
    }
  for (let x = 37; x < 660; x += 88) {
    let n = 7 + Math.floor(r() * 30);
    // Carved into slabs, with a dark edge on one side and light on the other.
    for (let k = 0; k < 6; k++) {
      const [bx, by] = [x + 44, 70 + k * 20];
      p.round(bx - 13, by, 26, 15, 4, '#54421f');
      p.round(bx - 12, by + 1, 25, 14, 3, '#a08450');
      p.round(bx - 12, by + 1, 24, 13, 3, '#7c6538');
      p.text(String(n), bx + 1, by + 2, '#d8bc7c', { align: 'center' });
      n = n % 2 ? n * 3 + 1 : n / 2;
    }
    // A jar at the foot of it, painted.
    const jar = pick(['#b0603c', '#8a4a5c', '#4a7a80'], r);
    for (let k = 0; k < 24; k++) {
      const half =
        k < 3 ? 4 : k < 6 ? 3 : 3 + Math.sin(((k - 5) / 20) * Math.PI) * 7;
      p.rect(x + 44 - half - 1, 199 + k, half * 2 + 2, 1, K);
      p.rect(
        x + 44 - half,
        199 + k,
        half * 2,
        1,
        k === 12 || k === 16 ? '#f0d898' : jar
      );
      p.rect(x + 44 - half + 1, 199 + k, Math.max(1, half * 0.4), 1, '#e8b890');
      if (k > 12 && k < 16 && k % 2 === 0)
        for (let q = -6; q < 7; q += 4)
          p.rect(x + 44 + q, 199 + k, 2, 1, '#f0d898');
    }
    for (const side of [-1, 1])
      p.cable(x + 44 + side * 4, 201, x + 44 + side * 7, 209, 0, K, 2);
  }
  for (let x = 37; x < 660; x += 88) pillar(p, x, 54, FLOOR, 26, sand, x);
}

/** All the names there are, in books. */
export function nameIndex(p: Pen, r: Random) {
  for (let x = 10; x < 640; x += 104) {
    // Cases with a round crown.
    for (let k = 0; k < 13; k++) {
      const half = Math.round(44 * Math.sqrt(1 - ((12.5 - k) / 15) ** 2));
      p.rect(x + 42 - half, 42 + k, half * 2, 1, '#120c0c');
      p.rect(
        x + 43 - half,
        43 + k,
        half * 2 - 2,
        1,
        k < 2 ? '#a07a58' : '#6e4a36'
      );
    }
    p.round(x - 3, 53, 90, 171, 3, '#120c0c');
    p.rect(x - 2, 54, 88, 169, '#5a3c2c');
    p.rect(x - 2, 54, 2, 169, '#9a7050');
    p.rect(x + 84, 54, 2, 169, '#3a241a');
    p.rect(x + 4, 57, 76, 162, '#1c1210');
    p.disc(x + 42, 49, 4, '#120c0c');
    p.disc(x + 42, 49, 3, '#d8b868');
    for (let k = 0; k < 6; k++) {
      const y = 82 + k * 27;
      books(p, x + 5, y, 74, r);
      p.rect(x + 3, y, 78, 1, '#a07a58');
      p.rect(x + 3, y + 1, 78, 3, '#6e4a36');
      p.rect(x + 3, y + 4, 78, 1, '#2a1a12');
      p.round(x + 33, y, 18, 5, 1, '#d8c89a');
      p.rect(x + 36, y + 2, 12, 1, '#6e4a36');
    }
  }
  const wood: Wood = ['#2a1a0e', '#6a4a28', '#96703f', '#cfa468'];
  for (let x = 96; x < 640; x += 208) {
    for (let y = 70; y < 222; y += 13)
      timber(p, [x + 6, y], [x + 22, y], 4, wood, y);
    for (const side of [5, 23])
      timber(p, [x + side, 54], [x + side - 3, FLOOR], 5, wood, x + side);
    for (const side of [5, 23]) {
      p.disc(x + side, 56, 4, K);
      p.disc(x + side, 56, 2.6, '#d8b868');
    }
  }
  for (let x = 58; x < 640; x += 208)
    lamp(p, x + 104, 40, ['#6a4a1c', '#a87a34', '#f0c878']);
}

/** A diner that never closes. */
export function jukebox(p: Pen, r: Random) {
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 640; x += 8)
      p.rect(x, 184 + y * 8, 8, 8, (x / 8 + y) % 2 ? '#d8d0c4' : '#262c34');
  p.rect(0, 180, 640, 5, '#17111f');
  p.rect(0, 181, 640, 1, '#ff9ac8');
  p.rect(0, 182, 640, 2, '#b84a7a');
  for (let x = 46; x < 640; x += 84) {
    const c = pick(['#e0508a', '#ffb04a', '#6ac8ff', '#9adf8a'], r);
    for (let y = -21; y <= 21; y++)
      for (let q = -21; q <= 21; q++) {
        const d = Math.hypot(q + 0.5, y + 0.5);
        if (d > 21) continue;
        const a = Math.atan2(y, q);
        const shine = Math.abs(Math.sin(a * 1 + 0.8)) > 0.965;
        p.rect(
          x + q,
          94 + y,
          1,
          1,
          d < 1.6
            ? K
            : d < 7
              ? d > 5.6
                ? CREAM
                : c
              : d > 20
                ? '#0c0a12'
                : shine
                  ? '#6a7480'
                  : Math.floor(d) % 3
                    ? '#1a1e24'
                    : '#2e343c'
        );
      }
    p.rect(x - 3, 90, 6, 1, CREAM);
  }
  for (let x = 14; x < 640; x += 108) {
    // Two seats, buttoned and round at the top, and a table between them.
    for (const [bx, way] of [
      [x, 1],
      [x + 66, -1],
    ]) {
      p.round(bx, 150, 34, 74, 11, '#2c1420');
      p.round(bx + 1, 151, 32, 73, 10, '#8a2e42');
      p.round(bx + (way > 0 ? 1 : 4), 151, 29, 71, 10, '#c0485c');
      for (let k = 0; k < 4; k++) {
        p.rect(bx + 7 + k * 6, 156, 1, 36, '#9a364a');
        p.rect(bx + 8 + k * 6, 156, 1, 36, '#e07a86');
      }
      p.round(bx + 3, 152, 26, 4, 2, '#ffe0d8');
      p.round(bx + (way > 0 ? 2 : -14), 194, 46, 11, 5, '#2c1420');
      p.round(bx + (way > 0 ? 3 : -13), 195, 44, 9, 4, '#c0485c');
      p.rect(bx + (way > 0 ? 8 : -8), 196, 34, 1, '#ff9aa0');
    }
    p.round(x + 45, 186, 9, 36, 2, K);
    p.rect(x + 46, 187, 7, 34, '#8d93a6');
    p.rect(x + 47, 187, 2, 34, '#e8ecf4');
    p.ellipse(x + 50, 222, 12, 3, K);
    p.ellipse(x + 50, 221, 10, 2, '#8d93a6');
    p.round(x + 29, 180, 42, 7, 3, K);
    p.round(x + 30, 181, 40, 5, 2, '#e8e0d0');
    p.rect(x + 32, 185, 36, 1, '#c84a6a');
    // A milkshake: glass, cream, a cherry and a straw.
    for (let k = 0; k < 13; k++) {
      const half = 5 - Math.floor(k / 4);
      p.rect(x + 49 - half, 167 + k, half * 2, 1, K);
      p.rect(
        x + 50 - half,
        167 + k,
        half * 2 - 2,
        1,
        k < 2 ? '#fff4f8' : '#ff9ac4'
      );
      p.rect(x + 50 - half, 167 + k, 1, 1, '#ffffff');
    }
    p.disc(x + 47, 166, 3, '#fff4f8');
    p.disc(x + 51, 165, 3, '#ffffff');
    p.line(x + 52, 165, x + 56, 154, '#6ac8ff', 2);
    p.disc(x + 48, 161, 2.4, '#4a0c18');
    p.disc(x + 48, 161, 1.7, '#e23d3d');
  }
  // Neon that bends along the wall.
  for (const [y, c, glow] of [
    [56, '#ff8ac4', '#ff4a9a'],
    [64, '#a8ffe4', '#3ad8b0'],
  ] as const)
    for (let x = 0; x < 640; x++) {
      const at = Math.round(
        y + Math.max(-4, Math.min(4, Math.sin(x / 26) * 9))
      );
      p.g.globalAlpha = 0.18;
      p.rect(x, at - 3, 1, 8, glow);
      p.g.globalAlpha = 1;
      p.rect(x, at, 1, 2, c);
    }
}

/** The trading floor. */
export function stockPredict(p: Pen, r: Random) {
  for (let y = 80; y < 200; y += 24)
    for (let x = 0; x < 640; x += 6) p.rect(x, y, 2, 1, '#28443a');
  let v = 130;
  for (let i = 0; i < 74; i++) {
    const n = Math.max(84, Math.min(176, v + (r() - 0.52) * 26));
    const up = n < v;
    const x = Math.round(6 + i * 8.6);
    const [dark, mid, light] = up
      ? ['#1c5a34', '#3cae5c', '#8ae8a0']
      : ['#6a2428', '#c84a4a', '#ff9a90'];
    const [top, h] = [Math.min(v, n), Math.max(4, Math.abs(n - v))];
    p.rect(x + 2, top - r() * 9, 2, h + 14, dark);
    p.round(x - 1, top - 1, 8, h + 2, 1, '#0a120f');
    p.rect(x, top, 6, h, mid);
    p.rect(x, top, 1, h, light);
    p.rect(x + 5, top, 1, h, dark);
    v = n;
  }
  p.round(-4, 44, 648, 22, 4, '#3a4a44');
  p.round(-4, 46, 648, 18, 3, K);
  const ticks = [
    'MSFT +1.2',
    'SHOP +4.0',
    'CIEN +0.8',
    'OWL +9.9',
    'LAMP -0.3',
    'BRON +23',
  ];
  for (let i = 0; i < 8; i++) {
    const down = ticks[i % 6].includes('-');
    const c = down ? '#ff8a80' : '#9affb0';
    p.text(ticks[i % 6], 18 + i * 80, 50, c);
    for (let k = 0; k < 4; k++)
      p.rect(
        11 + i * 80 - (down ? 3 - k : k) + 2,
        53 + k,
        (down ? 3 - k : k) * 2 + 1,
        1,
        c
      );
  }
  for (let x = 4; x < 640; x += 104) {
    desk(p, x, FLOOR, 76, 27, ['#2c1e10', '#5a4222', '#a8844a']);
    monitor(p, x + 5, 172, 30, 23, '#123024');
    monitor(p, x + 38, 172, 30, 23, '#301c1c');
    for (const [sx, c] of [
      [x + 9, '#5ed88a'],
      [x + 42, '#ff8a80'],
    ] as const) {
      let ly = 184;
      for (let k = 0; k < 5; k++) {
        const n = 178 + r() * 10;
        p.line(sx + k * 4, ly, sx + 4 + k * 4, n, c);
        ly = n;
      }
    }
    for (const sx of [x + 17, x + 50]) p.rect(sx, 194, 6, 4, K);
    chair(p, x + 90, FLOOR, ['#1a2a24', '#34504a', '#6a9488'], -1);
    // Orders that nobody needs any more.
    for (let k = 0; k < 4; k++) {
      const px = x + r() * 100;
      p.poly(
        [
          [px, 221],
          [px + 7, 219],
          [px + 9, 222],
          [px + 2, 224],
        ],
        k % 2 ? '#d8d0bc' : '#a8d8b0'
      );
    }
  }
}

/** Branches that all lead down to where they get merged. */
export function core(p: Pen, r: Random) {
  const cs: readonly Tone[] = [
    ['#6a2444', '#b04070', '#ff8ab8'],
    ['#1e4462', '#3a7cac', '#8ad0ff'],
    ['#6a4a1c', '#b08034', '#ffd888'],
    ['#24563a', '#469a58', '#a0f0a8'],
  ];
  for (let i = 0; i < 8; i++) {
    const [dark, mid, light] = cs[i % 4];
    const x0 = 40 + i * 78 + r() * 24;
    const seed = r() * 90;
    const at = (y: number) =>
      x0 +
      (noise(y / 58, seed) - 0.5) * 66 +
      (noise(y / 17, seed, 2) - 0.5) * 8;
    // The outline first, or steep pieces would cut into each other.
    for (const [out, c] of [
      [1, '#160810'],
      [0, dark],
      [-1, mid],
    ] as const)
      for (let y = 30; y < FLOOR; y += 0.25) {
        const w = 2.2 + noise(y / 15, seed, 3) * 3;
        const size = Math.max(1, Math.round(w + out * 2));
        p.rect(
          Math.round(at(y) - size / 2 + Math.min(0, out) * 0.6),
          Math.round(y - size / 2),
          size,
          size,
          c
        );
        if (out < 0 && Math.floor(y) % 9 > 5)
          p.rect(Math.round(at(y) - size / 2), Math.round(y), 1, 1, light);
      }
    for (let y = 48 + r() * 14; y < 214; y += 24 + r() * 12) {
      const x = Math.round(at(y));
      // Side roots, thinner towards their ends.
      const side = r() > 0.5 ? 1 : -1;
      for (let k = 0; k < 24; k++)
        p.disc(
          x + side * k,
          y + 4 + Math.sin(k / 6 + seed) * 5 - k * 0.3,
          2.2 - k * 0.07,
          k % 7 ? dark : mid
        );
      p.disc(x, y, 8, '#160810');
      p.disc(x, y, 7, mid);
      p.disc(x - 1, y - 1, 5.4, light);
      p.disc(x, y, 4.4, '#24101c');
      p.disc(x, y, 2, mid);
    }
  }
}

export function axumCodec(p: Pen, r: Random, mx: number) {
  // One banner per format, each saying the same thing its own way.
  type Line = readonly (readonly [string, string])[];
  const banners: [string, string, string, 'v' | 'tail' | 'teeth', Line[]][] = [
    [
      'json',
      '#c8963c',
      '#2a2032',
      'tail',
      [
        [['{', '#ffe08a']],
        [
          ['  "n"', '#8fd0ff'],
          [': ', CREAM],
          ['7', '#ff9a8a'],
        ],
        [['}', '#ffe08a']],
      ],
    ],
    [
      'yaml',
      '#4aa070',
      '#14342c',
      'v',
      [
        [
          ['n', '#9adf8a'],
          [': ', CREAM],
          ['7', '#ffe08a'],
        ],
        [
          ['to', '#9adf8a'],
          [':', CREAM],
        ],
        [
          ['  - ', CREAM],
          ['you', '#ffe08a'],
        ],
      ],
    ],
    [
      'toml',
      '#c84a4a',
      '#3a1626',
      'teeth',
      [
        [['[msg]', '#ff9a8a']],
        [
          ['n', CREAM],
          [' = ', '#ff9a8a'],
          ['7', '#ffe08a'],
        ],
        [['# hi', '#9a7080']],
      ],
    ],
    [
      'cbor',
      '#4a8ac8',
      '#12284a',
      'v',
      [
        [
          ['a1', '#ffe08a'],
          [' 61', '#8fd0ff'],
        ],
        [
          ['6e', '#8fd0ff'],
          [' 07', '#ff9a8a'],
        ],
      ],
    ],
    [
      'bitcode',
      '#a05ac0',
      '#2a1a40',
      'teeth',
      [[['0110', '#d8a8ff']], [['0111', '#d8a8ff']]],
    ],
  ];
  p.cable(0, 88, 640, 88, 0, '#8d93a6');
  // Two on each side of the machine, below its sign, then on along the wall.
  const spots = [-146, -89, 33, 90].map((x) => mx + x);
  for (let x = mx + 164; x < 640; x += 66) spots.push(x);
  for (let x = mx - 222; x > -60; x -= 66) spots.push(x);
  spots.forEach((x, n) => {
    const [name, rim, cloth, cut, lines] = banners[n % banners.length];
    const end =
      cut === 'v'
        ? [
            [56, 54],
            [28, 66],
            [0, 54],
          ]
        : cut === 'tail'
          ? [
              [56, 66],
              [28, 54],
              [0, 66],
            ]
          : [
              [56, 56],
              [46, 65],
              [37, 56],
              [28, 65],
              [19, 56],
              [10, 65],
              [0, 56],
            ];
    const shape = (inset: number) =>
      [[0, 0], [56, 0], ...end].map(
        ([a, b]) =>
          [
            x + Math.max(inset, Math.min(56 - inset, a)),
            90 + Math.max(inset, b ? b - inset * 1.4 : 0),
          ] as const
      );
    p.poly(shape(-1), K);
    p.poly(shape(0), rim);
    p.poly(shape(3), cloth);
    p.rect(x, 90, 56, 13, rim);
    p.text(name, x + 28, 91, K, { align: 'center' });
    for (const hook of [7, 47]) p.rect(x + hook, 86, 2, 6, '#d7dbe6');
    const widest = Math.max(
      ...lines.map((line) => p.width(line.map(([t]) => t).join('')))
    );
    lines.forEach((line, i) => {
      let at = x + 28 - Math.round(widest / 2);
      for (const [t, c] of line) {
        p.text(t, at, 104 + i * 11 + (lines.length < 3 ? 5 : 0), c);
        at += p.width(t);
      }
    });
  });
  // Interpreters at their desks, each with a lamp and headphones.
  for (let x = 22; x < 640; x += 76) {
    const look = Math.floor(r() * 3);
    p.round(x + 5, 192, 22, 14, 6, '#0e1028');
    p.round(x + 6, 193, 20, 13, 5, ['#4a3a6a', '#2e5a6a', '#6a3a4c'][look]);
    p.rect(x + 9, 194, 8, 1, ['#7a68a0', '#5a94a4', '#a86478'][look]);
    p.disc(x + 16, 185, 7, '#0e1028');
    p.disc(x + 16, 185, 6, ['#a8785c', '#6a4438', '#c89a78'][look]);
    p.round(
      x + 10,
      178,
      12,
      6 + look,
      3,
      ['#2a1c1c', '#14141e', '#5a3420'][look]
    );
    p.cable(x + 8, 184, x + 24, 184, -9, '#c8963c', 2);
    for (const side of [x + 8, x + 22]) {
      p.round(side, 182, 4, 7, 1, '#0e1028');
      p.rect(side + 1, 183, 2, 5, '#ffc93d');
    }
    p.line(x + 21, 189, x + 18, 190, '#c8963c');
    p.round(x - 6, 200, 46, 25, 4, '#0e1028');
    p.round(x - 5, 201, 44, 24, 3, '#2c3a6a');
    p.round(x - 5, 201, 41, 22, 3, '#3a4c86');
    p.rect(x - 2, 201, 36, 1, '#8a9cd8');
    p.round(x + 5, 207, 23, 11, 3, '#1c2650');
    p.round(x + 6, 208, 21, 9, 2, '#24316a');
    p.text(['hi', 'oui', 'ok'][look], x + 17, 207, '#8fd0ff', {
      align: 'center',
    });
    p.line(x - 1, 200, x - 3, 190, '#0e1028', 2);
    p.round(x - 7, 185, 9, 6, 3, '#0e1028');
    p.round(x - 6, 186, 7, 4, 2, '#e08a4a');
    p.rect(x - 5, 190, 5, 1, '#fff0b0');
  }
}

export function ira(p: Pen, r: Random) {
  p.disc(480, 104, 46, '#c8407a');
  p.disc(480, 104, 43, '#f0785a');
  for (let i = 0; i < 7; i++)
    p.rect(430, 104 + i * 7, 100, 1 + i * 0.6, '#0e182a');
  for (let i = 0; i < 60; i++)
    p.rect(r() * 640, 36 + r() * 100, 1, 1, '#80c0d8');
  for (let x = 0; x < 640; x += 4) {
    const h = 26 + Math.abs(Math.sin(x / 37) * 34 + Math.sin(x / 13) * 14);
    p.rect(x, 184 - h, 4, 1, '#38b0d8');
    if (x % 16 === 0) p.line(x, 184 - h, x, 184, '#14506c');
  }
  p.rect(0, 184, 640, 40, '#0c1424');
  for (let i = 0; i < 7; i++) p.rect(0, 184 + i * i * 0.9, 640, 1, '#1f7a98');
  for (let i = -20; i < 21; i++)
    p.line(320 + i * 14, 184, 320 + i * 52, 224, '#1a5f7a');
}
