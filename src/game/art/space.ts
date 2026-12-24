/*
 * What is up there: the sky that gets darker, stars, and everything the big
 * drill flies past. Things have a height in the world and move slower than
 * it, so they pass by on the way up and again on the way down.
 */
import { Globe, noise3 } from '../engine/globe.ts';
import { dots, type Ramp } from '../engine/mould.ts';
import { art, K } from '../engine/parts.ts';
import { BAYER, hash, noise, type Pen } from '../engine/pix.ts';
import { Joint, LIGHT, Solid } from '../engine/solid.ts';
import { craters, dent, moonGlobe } from './moon.ts';

const at3 = (x: number, y: number, z: number, k: number, seed: number) =>
  noise3(x * k + 20, y * k + 20, z * k + 20, seed);

const earth = new Globe(58, {
  ramps: [
    ['#c8f0ff', '#62b4e8', '#3a86cc', '#2a62a8', '#1c3f7c', '#101d48'],
    ['#e0fcf0', '#8adce0', '#54b0d0', '#3a82b4', '#24508a', '#12224c'],
    ['#d8f49a', '#92d068', '#5fa852', '#3c8050', '#24544a', '#14283c'],
    ['#fff0c0', '#ecca84', '#c89c60', '#987050', '#604848', '#2a2440'],
    ['#ffffff', '#f0f8ff', '#c8daf0', '#90a4cc', '#5a6a9c', '#242c58'],
  ],
  tilt: 0.3,
  lean: 0.38,
  clouds: ['#ffffff', '#ffffff', '#e4eefa', '#a8bcdc', '#64789f', '#2a3460'],
  air: '#5aa0e0',
  paint(to, x, y, z) {
    const land =
      at3(x, y, z, 1.7, 8) +
      at3(x, y, z, 4, 9) * 0.45 +
      at3(x, y, z, 9, 7) * 0.2;
    const warm = Math.abs(y);
    if (warm + at3(x, y, z, 5, 3) * 0.08 > 0.89) {
      to.kind = 4;
      to.high = 1.5;
    } else if (land > 0.06) {
      const dry = at3(x, y, z, 2.6, 6) - Math.abs(warm - 0.3) * 1.6;
      to.kind = dry > 0 ? 3 : 2;
      to.high = 0.8 + (land - 0.06) * 7;
      to.tone = warm > 0.6 ? 0.2 : at3(x, y, z, 6, 2) > 0.2 ? 0.7 : 0;
      to.lamp = hash(Math.round(x * 48), Math.round(z * 48), 5) > 0.84;
    } else {
      to.kind = land > -0.05 ? 1 : 0;
      to.tone = 0.35;
    }
    // Clouds go in streaks along the wind, and curl where it turns.
    const curl = at3(x, y, z, 2, 11) * 1.1;
    const sky =
      noise3(x * 2.8 + curl + 20, y * 7 + curl + 20, z * 2.8 + 20, 14) +
      at3(x, y, z, 9, 15) * 0.55;
    to.cloud = Math.min(1, (sky - 0.36) * 2.6);
  },
});
const moon = moonGlobe(
  32,
  ['#ffffff', '#ece8f4', '#c8c2da', '#9a94b4', '#645e84', '#322c50'],
  ['#dcd8e8', '#b8b2cc', '#948eae', '#706a90', '#4a4468', '#28223f'],
  { tilt: 0.2, lean: -0.2 }
);
const pits = craters(26, 17, 0.08, 0.16);
const red = new Globe(26, {
  ramps: [
    ['#ffd0a0', '#f49a64', '#d8704a', '#a84a3e', '#6c2c36', '#341a2e'],
    ['#e8a078', '#bc6448', '#98463c', '#743238', '#4c2232', '#2a162a'],
    ['#ffffff', '#fff0e8', '#ecccc4', '#b88e94', '#745468', '#382840'],
  ],
  tilt: 0.42,
  lean: 0.3,
  air: '#b86850',
  paint(to, x, y, z) {
    const dark = at3(x, y * 1.6, z, 1.9, 5) + at3(x, y, z, 5, 6) * 0.35;
    if (Math.abs(y) + at3(x, y, z, 5, 2) * 0.07 > (y < 0 ? 0.87 : 0.95)) {
      to.kind = 2;
      to.high = 1;
      return;
    }
    to.kind = dark > 0.2 ? 1 : 0;
    to.high = dent(pits, x, y, z, 1).high + at3(x, y, z, 6, 9) * 0.5;
    // One long canyon.
    const long = Math.atan2(x, z);
    const off = y - 0.12 - Math.sin(long * 3) * 0.07;
    if (Math.abs(off) < 0.05 && Math.abs(long) < 0.9) to.tone = 1.7;
  },
});
const giant = new Globe(74, {
  ramps: [
    ['#fffdf0', '#fbe8c4', '#e8c89c', '#b8927c', '#785868', '#3a2a48'],
    ['#ffeccc', '#f0c08c', '#d0966c', '#9c6a5c', '#644454', '#322440'],
    ['#ffe0b8', '#dc9c6c', '#b07050', '#824c48', '#543448', '#2c1e38'],
    ['#ffe0c0', '#ffa078', '#e06c50', '#ac4848', '#6c3044', '#341e38'],
  ],
  tilt: 0.16,
  lean: 0.22,
  air: '#8a6a60',
  paint(to, x, y, z) {
    const long = Math.atan2(x, z);
    const spot = Math.hypot((long - 0.3) / 0.36, (y - 0.33) / 0.13);
    if (spot < 1) {
      // A storm: arms that wind up in it.
      const a = Math.atan2((y - 0.33) * 2.6, long - 0.3);
      to.kind = 3;
      to.tone = Math.sin(a * 2 + spot * 9) > 0.45 ? 0.6 : 0;
      to.high = (1 - spot) * 2;
      return;
    }
    // What flows around the storm makes way for it.
    const push = spot < 2.4 ? (2.4 - spot) * 0.045 * Math.sign(y - 0.33) : 0;
    const flow =
      noise3(x * 2.4 + 20, y * 9 + 20, z * 2.4 + 20, 7) * 0.05 +
      noise3(x * 6 + 20, y * 20 + 20, z * 6 + 20, 8) * 0.022;
    const at = (y - push + flow + 1) * 6.4;
    const band = Math.floor(at);
    to.kind =
      spot < 1.25 ? 0 : [1, 0, 2, 0, 1, 0, 2, 1, 0, 2, 0, 1, 2][band % 13];
    // A darker thread between two of them, and one within the wide ones.
    const u = at - band;
    to.tone = (u < 0.1 ? 1.2 : u > 0.5 && u < 0.62 ? 0.85 : 0.5) - y * 0.2;
  },
});
const ice = new Globe(20, {
  ramps: [
    ['#ffffff', '#c8fff8', '#8ce0e4', '#5aa8c4', '#38688e', '#1c2c50'],
    ['#e0fffc', '#8cdce0', '#5cb0c8', '#3f80a8', '#2a4e78', '#182444'],
    ['#ffffff', '#f4ffff', '#c8f0f4', '#8cbcd0', '#56789c', '#263458'],
  ],
  tilt: 0.5,
  lean: -0.5,
  air: '#4c98b4',
  paint(to, x, y, z) {
    const at = y * 5.5 + at3(x, y, z, 2.2, 4) * 0.7 + 20;
    to.kind = y < -0.8 ? 2 : Math.floor(at) % 2;
    // Bright storms that come round.
    if (at3(x, y * 2.6, z, 3, 12) > 0.52) to.kind = 2;
  },
});

/* The one with rings: they are as flat as a disc, and lean like the ball. */
const [BALL, NEAR, FAR] = [24, 34, 58];
const LEAN = { tilt: 0.3, lean: -0.35 };
const disc = new Joint().roll(LEAN.lean).pitch(LEAN.tilt).axis(1);
const high = disc[0] * LIGHT[0] + disc[1] * LIGHT[1] + disc[2] * LIGHT[2];
/** The sun stands lower for the shadows of the two on each other, or they
 *  would not reach that far. */
const [SX, SY, SZ] = LIGHT.map((v, i) => v - disc[i] * high * 0.62);
const toSun = high * 0.38;
const lowSun = Math.hypot(SX, SY, SZ);
/** How thick the rings are, that far out; gaps are 0. */
const dust = (d: number) =>
  d < NEAR || d > FAR || Math.abs(d - 49) < 1.2
    ? 0
    : 0.5 + noise(d / 2.2 + 9, 3, 6) * 0.4 + (d > 40 && d < 48 ? 0.3 : 0);
const ringedBall = new Globe(BALL, {
  ramps: [
    ['#fff4d8', '#ffd49c', '#ecac7c', '#b8786c', '#744c60', '#382644'],
    ['#ffe4b8', '#f4b884', '#d08a68', '#985c60', '#603c54', '#30203c'],
  ],
  ...LEAN,
  paint(to, x, y, z) {
    const at = y * 5 + at3(x, y * 2, z, 2.6, 4) * 0.35 + 20;
    to.kind = Math.floor(at) % 2;
    to.tone = at3(x, y * 4, z, 3, 9) > 0.4 ? 0.8 : 0;
  },
  shadow(x, y, z) {
    const up = disc[0] * x + disc[1] * y + disc[2] * z;
    const s = -up / toSun;
    if (s < 0) return 0;
    const spot = [x + SX * s, y + SY * s, z + SZ * s];
    return dust(Math.hypot(...spot) * BALL) * 2.4;
  },
});
const RING: Ramp = [
  '#fff8e0',
  '#ffe4b4',
  '#e8bc90',
  '#b48c78',
  '#80605c',
  '#3a2840',
];
const ring = (front: boolean) =>
  art(FAR * 2 + 4, 90, FAR + 2, 45, (p) =>
    dots(p, 0, 0, FAR * 2 + 4, 90, (px, py) => {
      const [x, y] = [px + 0.5 - FAR - 2, py + 0.5 - 45];
      const z = -(disc[0] * x + disc[1] * y) / disc[2];
      const thick = dust(Math.hypot(x, y, z));
      if (!thick || z > 0 !== front) return;
      // The ball is in the way of the light.
      const s = (x * SX + y * SY + z * SZ) / lowSun;
      const dark = s < 0 && Math.hypot(x, y, z) ** 2 - s * s < BALL * BALL;
      const dim =
        (1 - thick) * 4.6 + (BAYER[(py % 4) * 4 + (px % 4)] - 0.5) * 0.8;
      return RING[dark ? 5 : Math.max(0, Math.min(4, Math.floor(dim)))];
    })
  );
const [behind, before] = [ring(false), ring(true)];
const spiral = art(110, 64, 55, 32, (p) => {
  for (let i = 0; i < 900; i++) {
    const u = hash(i, 51) ** 0.8;
    const a = u * 5.5 + (i % 2) * Math.PI + (hash(i, 52) - 0.5) * 0.9;
    const r = 4 + u * 48;
    const c =
      u < 0.16
        ? '#fff8dc'
        : u < 0.35
          ? '#ffc8b8'
          : hash(i, 53) > 0.6
            ? '#b48cf0'
            : u < 0.7
              ? '#7a6ad0'
              : '#4a4a9c';
    p.rect(55 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.52, 1, 1, c);
  }
  p.ellipse(55, 32, 8, 5, '#ffd8b0');
  p.ellipse(55, 32, 5, 3, '#ffffff');
});
const station = art(112, 60, 56, 30, (p) => {
  // A truss with wings, and round rooms across it.
  for (const s of [-1, 1])
    for (const n of [22, 42]) {
      p.rect(56 + s * n - 8, 2, 16, 24, K);
      p.rect(56 + s * n - 8, 34, 16, 24, K);
      for (const y of [3, 35])
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 3; c++)
            p.rect(
              56 + s * n - 7 + c * 5,
              y + r * 4.5,
              4,
              3.5,
              (r + c) % 3 ? '#3a62b0' : '#5a8ad8'
            );
    }
  p.rect(2, 27, 108, 6, K);
  p.rect(3, 28, 106, 2, '#c8d0e0');
  p.rect(3, 30, 106, 2, '#7c86a0');
  p.round(45, 12, 22, 36, 6, K);
  p.round(46, 13, 20, 34, 5, '#8e98b0');
  p.round(47, 13, 13, 34, 5, '#dde2ee');
  p.rect(48, 14, 4, 31, '#ffffff');
  for (const y of [20, 29, 38]) {
    p.disc(57, y, 3, K);
    p.disc(57, y, 2, '#ffd870');
  }
});
/* Rocks: lumps that tumble, each with its own holes. */
const STONE: Ramp = [
  '#e4d4cc',
  '#b8a6a8',
  '#8c7a84',
  '#665668',
  '#463a50',
  '#2a2238',
];
const rocks = [0, 1, 2].map((n) => ({
  lumps: Array.from({ length: 5 }, (_, i) => {
    const r = i ? 0.42 + hash(i, n, 71) * 0.24 : 0.66;
    const far = i ? 0.46 : 0;
    const a = i * 1.7 + n;
    const up = hash(i, n, 72) * 1.6 - 0.8;
    return {
      at: [Math.cos(a) * far, up * far, Math.sin(a) * far] as const,
      size: [r * 1.12, r * 0.92, r] as const,
      holes: craters(5, n * 7 + i, 0.34, 0.3),
    };
  }),
}));
interface Tumbling {
  sheet: Solid;
  step: number;
}
const tumbling = new Map<number, Tumbling>();
function drawRock(
  p: Pen,
  n: number,
  x: number,
  y: number,
  r: number,
  turn: number
) {
  let it = tumbling.get(n);
  if (!it) {
    const size = r * 3 + 4;
    tumbling.set(n, (it = { sheet: new Solid(size, size), step: NaN }));
  }
  const { sheet: s } = it;
  // They are slow, so a picture does for a few frames.
  const step = Math.round(turn * r * 1.5);
  if (step === it.step) return s.again(p, x, y);
  it.step = step;
  const angle = step / r / 1.5;
  // Around an axis of its own, which is hardly ever the one we look along.
  const joint = new Joint()
    .roll(n * 1.3)
    .pitch(0.5 + (n % 5) * 0.2)
    .yaw(angle)
    .roll(angle * 0.31);
  s.clear();
  for (const { at, size, holes } of rocks[n % 3].lumps) {
    const [a, b, c] = size.map((v) => v * r);
    s.blob(
      joint.move(at[0] * r, at[1] * r, at[2] * r),
      [a, b, c],
      STONE,
      0,
      (u, v, w) => {
        for (const h of holes) {
          const near = (u / a) * h.x + (v / b) * h.y + (w / c) * h.z;
          const d = (2 - near * 2) / h.r ** 2;
          if (d < 1) return d > 0.52 ? -0.5 : 1.1;
        }
        return 0;
      }
    );
  }
  s.draw(p, x, y);
}
/** Someone looks out, and waves. */
const saucer = art(60, 34, 30, 17, (p) => {
  p.disc(30, 13, 11, K);
  p.disc(30, 13, 10, '#3c6a94');
  p.disc(30, 14, 5, '#8ff0a8');
  p.rect(27, 13, 2, 3, K);
  p.rect(32, 13, 2, 3, K);
  p.line(24, 7, 27, 5, '#e8f8ff');
  p.ellipse(30, 21, 28, 8, K);
  p.ellipse(30, 21, 27, 7, '#66708c');
  p.ellipse(30, 19, 26, 5, '#a4aec6');
  p.ellipse(30, 18, 22, 2.4, '#e8ecf6');
});

type Draw = (p: Pen, x: number, y: number, t: number) => void;
/** How high, where from left to right, how much of the camera's way it goes. */
const things: readonly (readonly [number, number, number, Draw])[] = [
  [-1650, 0.84, 0.3, (p, x, y, t) => earth.draw(p, x, y, -t / 45, -t / 160)],
  [-2250, 0.1, 0.34, (p, x, y, t) => moon.draw(p, x, y, -t / 40)],
  [
    -2800,
    0.68,
    0.42,
    (p, x, y, t) => {
      station(p, x, y, -0.3 + Math.sin(t * 0.2) * 0.06);
      if (Math.floor(t * 1.4) % 2) p.rect(x - 1, y - 1, 3, 3, '#ff5a4a');
    },
  ],
  [-3250, 0.94, 0.3, (p, x, y, t) => red.draw(p, x, y, -t / 26)],
  ...Array.from({ length: 16 }, (_, i): (typeof things)[number] => [
    -3500 - hash(i, 61) * 500,
    hash(i, 62) * 1.1 - 0.05,
    0.5 + hash(i, 63) * 0.35,
    (p, x, y, t) =>
      drawRock(
        p,
        i,
        x + Math.sin(t * 0.3 + i) * 5,
        y,
        i % 4 ? 6 + (i % 3) * 2 : 14,
        t * (0.35 + hash(i, 64) * 0.6) * (i % 2 ? 1 : -1) + i
      ),
  ]),
  [
    -4250,
    0.1,
    0.32,
    (p, x, y, t) => {
      behind(p, x, y);
      ringedBall.draw(p, x, y, -t / 20);
      before(p, x, y);
    },
  ],
  [
    -4700,
    0.7,
    0.5,
    (p, x, y, t) => {
      const sx = x + Math.sin(t * 0.9) * 34;
      const sy = y + Math.sin(t * 2.1) * 5;
      // An arm goes up now and then.
      const up = Math.max(0, Math.sin(t * 1.1)) * 6;
      p.line(sx + 5, sy - 1, sx + 9, sy - 4 - up, '#8ff0a8', 2);
      saucer(p, sx, sy, Math.cos(t * 0.9) * 0.12);
      for (let k = 0; k < 5; k++)
        p.disc(
          sx - 20 + k * 10,
          sy + 5 - Math.abs(k - 2),
          1.5,
          (Math.floor(t * 6) + k) % 3 ? '#8a5a3c' : '#ffe070'
        );
    },
  ],
  [-5200, 0.92, 0.27, (p, x, y, t) => giant.draw(p, x, y, -t / 44)],
  [-5880, 0.82, 0.2, (p, x, y) => spiral(p, x, y, 0.3)],
  [-6880, 0.12, 0.22, (p, x, y, t) => ice.draw(p, x, y, -t / 18)],
];

/** Their maps get painted a bit in every frame, long before they are seen. */
const globes = [earth, moon, red, ringedBall, giant, ice];

const bands = [
  [-120, '#26275a'],
  [-280, '#20204e'],
  [-460, '#191841'],
  [-660, '#131134'],
  [-880, '#0e0c28'],
  [-1120, '#0a081e'],
] as const;
const tints = ['#fff4dc', '#cfe4ff', '#ffd8c0'];

export function drawSpace(
  p: Pen,
  camX: number,
  camY: number,
  w: number,
  h: number,
  t: number,
  /** Where the camera would be if he went straight up. */
  mid: number
) {
  if (camY > -40) return;
  globes.find((globe) => !globe.bake(1.5));
  for (const [from, c] of bands) {
    const y = from - camY;
    if (y <= 0) continue;
    p.rect(0, 0, w, Math.min(h, y), c);
    // The edge thins out line by line.
    for (const k of [1, 3, 6, 10]) p.rect(0, y + k, w, 1, c);
  }
  // Two layers of stars.
  for (const [k, cell, seed] of [
    [0.1, 44, 21],
    [0.3, 62, 31],
  ]) {
    const far = camY * k;
    const side = (camX - mid) * k;
    const from = Math.floor(far / cell);
    const left = Math.floor(side / cell);
    for (let j = from; j <= from + h / cell + 1; j++)
      for (let i = left; i <= left + w / cell + 1; i++) {
        const n = hash(i, j, seed);
        if (n > 0.78 || j * cell > -120 * k) continue;
        const x = i * cell + hash(i, j, seed + 1) * cell - side;
        const y = j * cell + hash(i, j, seed + 2) * cell - far;
        const beat = Math.sin(t * (1 + n * 3) + n * 40);
        if (beat < -0.6) continue;
        const c = tints[Math.floor(n * 30) % 3];
        p.rect(x, y, 1, 1, c);
        if (n > 0.1 || beat < 0) continue;
        p.rect(x - 1, y, 3, 1, c);
        p.rect(x, y - 1, 1, 3, c);
      }
  }
  for (const [high, side, k, draw] of things) {
    const y = h / 2 + (high - camY - h / 2) * k;
    if (y < -90 || y > h + 90) continue;
    draw(p, side * w - (camX - mid) * k, y, t);
  }
}
