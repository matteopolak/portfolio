/* What the minigames in plays-b.ts are made of; a few of these stand in rooms too. */
import { painted } from '../engine/easel.ts';
import { art, inside, K } from '../engine/parts.ts';
import { context, hash, makeCanvas, Pen, rgb } from '../engine/pix.ts';

const TAU = Math.PI * 2;
/** Darker below zero, lighter above. */
const mix = (hex: string, by: number) =>
  `#${rgb(hex)
    .map((v) =>
      Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;

/**
 * Art that gets its line around it by itself. With `lit` its upper left edge
 * is lighter and its lower right one darker, so that it looks solid.
 */
function inked(
  w: number,
  h: number,
  ox: number,
  oy: number,
  draw: (p: Pen) => void,
  lit = 0
) {
  return art(w, h, ox, oy, (p) => {
    const canvas = painted(w, h, draw, true);
    const g = context(canvas);
    if (lit) {
      const image = g.getImageData(0, 0, w, h);
      const { data } = image;
      const solid = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) solid[i] = data[i * 4 + 3] > 127 ? 1 : 0;
      const on = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < w && y < h && solid[y * w + x];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!on(x, y)) continue;
          const by =
            !on(x + 1, y + 1) || !on(x, y + 1)
              ? -0.34
              : !on(x + 2, y + 2) || !on(x + 2, y)
                ? -0.17
                : !on(x - 1, y - 1) || !on(x, y - 1)
                  ? 0.42
                  : 0;
          for (let i = 0; i < 3; i++) {
            const at = (y * w + x) * 4 + i;
            const v = data[at];
            data[at] = by < 0 ? v * (1 + by * lit) : v + (255 - v) * by * lit;
          }
        }
      g.putImageData(image, 0, 0);
    }
    const dark = makeCanvas(w, h);
    const d = context(dark);
    d.drawImage(canvas, 0, 0);
    d.globalCompositeOperation = 'source-in';
    d.fillStyle = K;
    d.fillRect(0, 0, w, h);
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      p.g.drawImage(dark, x, y);
    p.g.drawImage(canvas, 0, 0);
  });
}

/** Letters of a palette, straight onto a picture. */
function map(
  p: Pen,
  x: number,
  y: number,
  rows: readonly string[],
  palette: Readonly<Record<string, string>>
) {
  rows.forEach((row, dy) =>
    [...row].forEach((c, dx) => {
      if (palette[c]) p.rect(x + dx, y + dy, 1, 1, palette[c]);
    })
  );
}

/* --- quasi: too many eyes, and hungry. ------------------------------------ */

const FUR = [
  '#2c1b3a',
  '#432a52',
  '#5e3d6c',
  '#7d5688',
  '#a279a6',
  '#c9a4c4',
] as const;
type Coat = readonly [string, string, string, string, string, string];
/** What is being drawn right now has this coat. */
let coatOf: Coat = FUR;
const dyed = (colors: Coat, draw: () => void) => {
  coatOf = colors;
  draw();
  coatOf = FUR;
};
const tone = (n: number) => coatOf[Math.max(0, Math.min(5, Math.round(n)))];

/** One tuft: wide at its root, bent, dark at its tip. */
function tuft(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  bend: number,
  n: number
) {
  for (let i = 0; i < h; i++) {
    const u = i / h;
    const half = (w / 2) * (1 - u ** 1.7);
    const left = Math.round(x + bend * u * u - half);
    const wide = Math.max(1, Math.round(half * 2));
    p.rect(left, y + i, wide, 1, tone(u > 0.72 ? n - 1 : n));
    if (wide > 2) {
      if (u < 0.6) p.rect(left, y + i, 1, 1, tone(n + 1));
      p.rect(left + wide - 1, y + i, 1, 1, tone(n - 1));
    }
  }
}
/** A coat of them over a shape: the upper ones lie on the lower ones. */
function coat(
  p: Pen,
  top: number,
  bottom: number,
  half: (y: number) => number,
  light: (x: number, y: number) => number,
  w = 8,
  h = 10,
  gap = 5
) {
  for (let y = bottom; y >= top; y -= gap) {
    const wide = half(y);
    const n = Math.max(1, Math.round((wide * 2) / (w - 2)));
    const odd = Math.round((bottom - y) / gap) % 2;
    for (let i = 0; i <= n; i++) {
      const x = -wide + ((i + (odd ? 0.5 : 0)) / n) * wide * 2;
      if (x > wide) continue;
      const wild = hash(i, y, 7);
      tuft(
        p,
        x,
        y + Math.round(wild * 2),
        w,
        h - (wild > 0.6 ? 2 : 0),
        (x / wide) * 5 + (wild - 0.5) * 3,
        light(x / wide, y) + (wild > 0.75 ? 0.6 : 0)
      );
    }
  }
}

const quasiBody = inked(112, 70, 56, 66, (p) =>
  p.at(56, 66, () => {
    // Between the tufts it is dark.
    const half = (y: number) =>
      46 * Math.sqrt(Math.max(0.03, 1 - ((-y - 4) / 58) ** 2.6));
    for (let y = -56; y < 0; y++)
      p.rect(-half(y) + 2, y, half(y) * 2 - 4, 1, FUR[1]);
    coat(
      p,
      -60,
      -9,
      half,
      (x, y) => 2.1 - x * 1.1 + (-y - 30) / 30 + (Math.abs(x) > 0.8 ? -0.5 : 0),
      9,
      11
    );
    p.g.clearRect(-60, 0, 120, 10);
    // Spines down its back.
    for (const [x, y, tall] of [
      [-30, -52, 8],
      [31, -51, 8],
      [38, -40, 7],
      [-38, -41, 7],
    ])
      for (let i = 0; i < tall; i++) {
        const w = Math.max(1, Math.round(((tall - i) / tall) * 5));
        const at = x + (x > 0 ? i * 0.5 : -i * 0.5);
        p.rect(at - w / 2, y - i, w, 1, i > tall - 3 ? '#f4ecc8' : '#c8b48a');
        if (w > 2) p.rect(at + w / 2 - 1, y - i, 1, 1, '#8a7450');
      }
  })
);
const quasiTail = inked(34, 40, 4, 36, (p) => {
  const at = (u: number) =>
    [4 + u * 20 + Math.sin(u * 3) * 4, 34 - Math.sin(u * 2.2) * 24] as const;
  for (let u = 0; u <= 1; u += 0.03) {
    const [x, y] = at(u);
    p.disc(x, y, 4 - u * 1.8, FUR[2]);
  }
  for (let u = 0; u <= 1; u += 0.03) {
    const [x, y] = at(u);
    p.rect(x - 2 + u, y - 2 + u, 2, 1, FUR[u % 0.18 < 0.09 ? 4 : 3]);
  }
  for (const [dx, dy, b, n] of [
    [-3, -3, -3, 2],
    [3, -3, 4, 2],
    [0, -5, 0, 3],
    [0, -1, 1, 3],
  ])
    tuft(p, 24 + dx, 15 + dy, 7, 11, b, n);
});
/** The right one, from its root at (0, 0) out and up. One tip is broken off. */
const horn = (broken: boolean) =>
  inked(34, 38, 5, 31, (p) => {
    const N = broken ? 25 : 34;
    for (let i = 0; i <= N; i++) {
      const u = i / 34;
      const a = -0.35 - u * 2.1;
      const x = 6 + Math.sin(u * 2.5) * 19;
      const y = 30 - (1 - Math.cos(u * 2.35)) * 14 + Math.sin(a) * 3;
      const r = 6.4 * (1 - u) ** 0.75 + 0.7;
      const ring = i % 5 === 0;
      p.disc(x, y, r, ring ? '#8a7450' : '#c8b48a');
      p.disc(x - r * 0.3, y - r * 0.4, r * 0.55, ring ? '#b8a070' : '#fbf0cc');
    }
    if (broken) {
      p.rect(21, 10, 7, 2, '#fff6d8');
      p.rect(23, 9, 2, 1, '#fff6d8');
      p.rect(24, 12, 3, 1, '#8a7450');
    }
  });
const horns = [horn(true), horn(false)];
const quasiEar = inked(28, 20, 2, 10, (p) => {
  for (let i = 0; i < 24; i++) {
    const u = i / 24;
    const half = Math.sin(Math.min(1, u * 1.5 + 0.25) * 1.57) * (1 - u) * 9;
    const y = 10 + u * u * 5;
    p.rect(2 + i, y - half, 1, Math.max(1, half * 2), FUR[2]);
    p.rect(2 + i, y - half, 1, 2, FUR[4]);
    if (i > 3 && half > 3)
      p.rect(
        2 + i,
        y - half + 3,
        1,
        half * 2 - 5,
        i > 13 ? '#a8506c' : '#d07a8e'
      );
  }
  tuft(p, 7, 13, 5, 6, 2, 3);
  tuft(p, 12, 14, 5, 5, 3, 2);
});
/** A tag in its ear, like cattle has. */
const earTag = inked(12, 13, 6, 2, (p) => {
  p.rect(2, 2, 8, 9, '#ffc93d');
  p.rect(2, 2, 8, 1, '#fff0a0');
  p.rect(2, 10, 8, 1, '#c8862c');
  p.rect(5, 4, 2, 2, K);
  p.rect(5, 7, 2, 1, K);
  p.rect(5, 8, 1, 1, K);
});

/** From its hair down to its upper lip, which is at y = 0. */
const quasiSkull = inked(84, 62, 42, 50, (p) =>
  p.at(42, 50, () => {
    const half = (y: number) =>
      y > -14
        ? 33 - ((y + 14) / 18) ** 2 * 3
        : 33 * Math.sqrt(Math.max(0.05, 1 - ((-y - 14) / 27) ** 2.4));
    for (let y = -40; y < 1; y++)
      p.rect(-half(y) + 1, y, half(y) * 2 - 2, 1, FUR[2]);
    coat(p, -42, -4, half, (x, y) => 2.9 - x * 1.1 + (-y - 20) / 30, 8, 9);
    // Bare skin around the eyes and over the muzzle.
    const bare = (x: number, y: number, rx: number, ry: number, n: number) => {
      p.ellipse(x, y + 1, rx + 1, ry + 1, FUR[1]);
      p.ellipse(x, y, rx, ry, tone(n));
    };
    bare(-14, -21, 14, 12, 3);
    bare(14, -21, 13, 11, 3);
    p.ellipse(0, -6, 27, 8, FUR[1]);
    p.ellipse(-1, -7, 26, 7, '#a279a6');
    p.ellipse(-6, -9, 17, 4, '#c9a4c4');
    // Two flews that hang over the mouth.
    for (const [x, n] of [
      [-13, 4],
      [13, 3],
    ]) {
      p.ellipse(x, -3, 14, 6, tone(n));
      p.ellipse(x - 3, -5, 8, 3, tone(n + 1));
      for (const [dx, dy] of [
        [-6, -2],
        [0, 0],
        [6, -2],
        [-3, 1],
      ])
        p.rect(x + dx, dy - 2, 1, 1, FUR[1]);
    }
    p.rect(-1, -7, 2, 9, FUR[1]);
    // Its nose.
    p.ellipse(0, -12, 9, 5, K);
    p.ellipse(0, -13, 8, 4, '#3a2348');
    p.ellipse(-2, -15, 4, 1.4, '#9a7aa8');
    p.rect(-6, -12, 3, 2, '#150a1c');
    p.rect(3, -12, 3, 2, '#150a1c');
    // A scar, and warts.
    p.line(22, -14, 27, -6, '#e0b8d0');
    p.line(23, -9, 27, -11, '#e0b8d0');
    for (const [x, y] of [
      [-29, -11],
      [-26, -7],
      [29, -18],
    ]) {
      p.disc(x, y, 2, FUR[1]);
      p.disc(x, y - 0.5, 1.4, '#c9a4c4');
    }
    // A mane that stands up.
    for (const [x, y, w, h, b] of [
      [-16, -44, 8, 9, -6],
      [16, -44, 8, 9, 6],
      [-9, -47, 8, 10, -4],
      [9, -47, 8, 10, 5],
      [0, -49, 9, 11, 1],
    ])
      for (let i = 0; i < h; i++) {
        const u = i / h;
        const wide = Math.max(1, Math.round(w * (1 - u)));
        const at = Math.round(x - wide / 2 + b * u * u);
        p.rect(at, y + h - i, wide, 1, u > 0.6 ? FUR[5] : FUR[4]);
        if (wide > 2) p.rect(at + wide - 1, y + h - i, 1, 1, FUR[2]);
      }
  })
);
/** Its lip is at y = 0 and goes in behind the flews. */
const quasiJaw = inked(72, 34, 36, 9, (p) =>
  p.at(36, 9, () => {
    const half = (y: number) =>
      27 * Math.sqrt(Math.max(0.06, 1 - (y / 19) ** 2.6));
    for (let y = 0; y < 17; y++)
      p.rect(-half(y), y, half(y) * 2, 1, y < 3 ? '#c8688a' : FUR[2]);
    p.rect(-25, 0, 50, 1, '#f0a0b4');
    p.rect(-26, 3, 52, 1, FUR[4]);
    coat(
      p,
      4,
      13,
      (y) => half(y) - 1,
      (x, y) => 2.7 - x - y / 14,
      7,
      9,
      4
    );
    p.ellipse(-7, 7, 9, 3, FUR[4]);
  })
);
/** Points down; the lower ones are the same, turned. */
const fang = inked(8, 11, 4, 1, (p) =>
  map(
    p,
    1,
    1,
    ['tttttt', 'wwwtts', 'wwttts', '.wwts.', '.wwts.', '..ts..', '..ts..'],
    {
      w: '#ffffff',
      t: '#f4ecc8',
      s: '#c8b48a',
    }
  )
);
const tusk = inked(12, 18, 6, 16, (p) =>
  map(
    p,
    1,
    1,
    [
      '......ww',
      '.....wwt',
      '....wwt.',
      '...wwtt.',
      '..wwtts.',
      '..wwtts.',
      '.wwttts.',
      '.wwttss.',
      '.wwttss.',
      '.wwttss.',
      '.wtttss.',
      '.ttttss.',
      '..ssss..',
    ],
    { w: '#ffffff', t: '#f4ecc8', s: '#b89c70' }
  )
);
const paw = inked(34, 24, 17, 22, (p) =>
  p.at(17, 22, () => {
    p.ellipse(0, -7, 14, 8, FUR[2]);
    p.rect(-14, -7, 28, 7, FUR[2]);
    coat(
      p,
      -17,
      -9,
      () => 11,
      (x) => 3 - x,
      7,
      8,
      4
    );
    for (const x of [-10, 0, 10]) {
      p.ellipse(x, -4, 5, 5, FUR[1]);
      p.ellipse(x - 0.5, -4.5, 4, 4, FUR[3]);
      p.ellipse(x - 1.5, -6, 2, 1.6, FUR[5]);
      // Claws.
      p.rect(x - 2, -2, 4, 2, '#f4ecc8');
      p.rect(x - 1, 0, 2, 1, '#c8b48a');
      p.rect(x - 2, -2, 1, 2, '#ffffff');
    }
  })
);
const eyeball = (r: number) =>
  inked(r * 2 + 6, r * 2 + 6, r + 3, r + 3, (p) => {
    const c = r + 3;
    p.disc(c, c, r + 1, FUR[0]);
    p.disc(c, c, r, '#d8cfa8');
    p.disc(c - 0.6, c + 0.4, r - 1, '#fbf6d8');
    // A shadow under the lid, and red veins.
    for (let i = 0; i < 3; i++)
      p.line(
        c + r * (0.92 - i * 0.12),
        c + (i - 1) * r * 0.5,
        c + r * 0.62,
        c + (i - 1) * r * 0.28,
        '#e09a8a'
      );
  });
const iris = (r: number) =>
  art(r * 2 + 2, r * 2 + 2, r + 1, r + 1, (p) => {
    const c = r + 1;
    p.disc(c, c, r, '#2f4f18');
    p.disc(c, c, r - 1, '#6aa834');
    p.disc(c, c + 1, r - 2, '#a8dc50');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      p.rect(
        c + Math.cos(a) * (r - 2) - 0.5,
        c + Math.sin(a) * (r - 2) - 0.5,
        1,
        1,
        '#d8ff9a'
      );
    }
  });
const lidOf = (r: number) =>
  art(r * 2 + 6, r * 2 + 6, r + 3, r + 3, (p) => {
    const c = r + 3;
    p.disc(c, c, r + 1, K);
    p.disc(c, c, r + 0.4, FUR[3]);
    p.ellipse(c - 2, c - r * 0.45, r * 0.6, r * 0.3, FUR[4]);
    for (const [y, w] of [
      [0.1, 0.8],
      [0.5, 0.62],
    ])
      p.rect(c - r * w, c + r * y, r * w * 2, 1, FUR[2]);
  });
/** Where its eyes are, seen from the middle of its lip, and how large. */
const EYES = [
  { x: -14, y: -24, r: 10, wait: 0 },
  { x: 13, y: -24, r: 8, wait: 0.35 },
  { x: 0, y: -42, r: 5, wait: 1.9 },
].map((eye) => ({
  ...eye,
  ball: eyeball(eye.r),
  iris: iris(Math.round(eye.r * 0.6)),
  lid: lidOf(eye.r),
}));
/** Bushy near the nose, thin and swept up at its outer end. */
const brow = inked(28, 16, 13, 10, (p) => {
  for (let i = 0; i < 25; i++) {
    const u = i / 24;
    const thick = 2 + (1 - u) ** 0.8 * 5 * Math.min(1, u * 6 + 0.45);
    const y = 11 - thick - Math.sin(u * 2.4) * 4 + u * u * 2;
    const hair = i % 4 === 3 ? 1 : 0;
    p.rect(1 + i, y, 1, thick + hair, FUR[hair ? 0 : 1]);
    p.rect(1 + i, y, 1, 2, FUR[i % 4 === 2 ? 1 : 3]);
    if (i % 5 < 3) p.rect(1 + i, y, 1, 1, FUR[4]);
  }
});

export interface QuasiLook {
  /** Where to, each from -1 to 1. */
  look?: { x: number; y: number };
  /** 0 shut, 1 wide open. */
  lids?: number;
  /** 0 shut, 1 as wide as it goes. */
  jaw?: number;
  /** Seconds. */
  t?: number;
  /** From -1, furious, over 0 to 1, delighted. */
  mood?: number;
  /** How far its ears are pricked, 0 to 1. */
  ears?: number;
}
/**
 * The monster of quasi, sitting on (x, y): about 100 wide and 84 high, horns
 * included. Breathes, blinks and wags its tail by itself.
 */
export function drawQuasi(
  p: Pen,
  x: number,
  y: number,
  {
    look = { x: 0, y: 0 },
    lids = 1,
    jaw = 0,
    t = 0,
    mood = 0,
    ears = 0,
  }: QuasiLook = {}
) {
  const { g } = p;
  const breath = Math.sin(t * 2);
  const gap = Math.max(0, jaw) * 24;
  /** The mouth, between the lips. */
  const lip = -26 - gap * 0.5 - breath * 0.8;
  const low = lip + gap;
  /** Its chin does not go through the floor. */
  const squash = Math.min(1, (-low + 1) / 24);
  const mirror = (dx: number, dy: number, draw: () => void) => {
    g.save();
    g.translate(p.snap(dx), p.snap(dy));
    g.scale(-1, 1);
    draw();
    g.restore();
  };
  p.at(x, y, () => {
    quasiTail(p, 38, -4, Math.sin(t * 2.6) * 0.12 + 0.1);
    quasiBody(p, 0, 0, 0, 1 - breath * 0.008, 1 + breath * 0.018);
    // Ears and horns belong to the skull.
    const twitch = ears * 0.45 + Math.max(0, Math.sin(t * 1.3)) ** 24 * 0.3;
    quasiEar(p, 26, lip - 19, 0.18 - twitch);
    mirror(-26, lip - 19, () => {
      quasiEar(p, 0, 0, 0.24 - ears * 0.45);
      earTag(p, 15, 6, -0.15 + Math.sin(t * 2.3) * 0.12);
    });
    horns[1](p, 19, lip - 30);
    mirror(-19, lip - 30, () => horns[0](p, 0, 0));
    if (gap > 0.5) {
      // What is behind its teeth.
      p.rect(-27, lip - 4, 54, gap + 8, K);
      p.rect(-26, lip - 4, 52, gap + 8, '#2a0c1e');
      p.rect(-22, lip - 4, 44, gap * 0.4 + 4, '#160610');
      inside(p, -25, lip - 4, 50, gap + 8, () => {
        p.ellipse(0, low + 3, 17, 4 + gap * 0.22, '#7c2440');
        p.ellipse(-1, low + 4, 15, 3 + gap * 0.2, '#d05874');
        p.rect(-1, low + 1 - gap * 0.12, 1, 8, '#9a3452');
        for (const dx of [-20, -10, 0, 10, 20]) fang(p, dx, lip + 2);
        for (const dx of [-15, -5, 5, 15]) fang(p, dx, low + 1, Math.PI);
      });
    }
    quasiJaw(p, 0, low, 0, 1, squash);
    quasiSkull(p, 0, lip);
    // Those of an underbite show with the mouth shut.
    tusk(p, 21, low + 4, 0.1);
    mirror(-21, low + 4, () => tusk(p, 0, 0, 0.1));
    for (const eye of EYES) {
      const { r } = eye;
      const [ex, ey] = [eye.x, lip + eye.y];
      eye.ball(p, ex, ey);
      const [ix, iy] = [
        ex + Math.max(-1, Math.min(1, look.x)) * r * 0.42,
        ey + Math.max(-1, Math.min(1, look.y)) * r * 0.36 + r * 0.06,
      ];
      eye.iris(p, ix, iy);
      // Slits when it is cross, round when it is not.
      const wide = Math.max(1, r * (0.13 + Math.max(0, mood) * 0.2));
      p.ellipse(ix, iy, wide, r * 0.44, K);
      p.rect(ix - r * 0.34, iy - r * 0.36, r > 6 ? 3 : 2, 2, '#ffffff');
      if (r > 6) p.rect(ix + r * 0.18, iy + r * 0.2, 1, 1, '#e8ffd0');
      const beat = (t + eye.wait) % 4.3;
      const wink = beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0;
      const open = Math.max(0, Math.min(1, lids)) * (1 - wink);
      const shut = 1 - open * (mood < 0 ? 0.86 : 0.94);
      const top = ey - r - 2;
      const high = r * 2 + 4;
      if (shut > 0.02)
        inside(p, ex - r - 3, top, r * 2 + 6, high * shut, () =>
          eye.lid(p, ex, ey)
        );
      if (shut > 0.04 && shut < 0.96) {
        const edge = top + high * shut;
        const half = Math.sqrt(Math.max(0, (r + 1) ** 2 - (edge - ey) ** 2));
        p.rect(ex - half, edge - 1, half * 2, 1, K);
      }
      // Cheeks push them up from below when it smiles.
      const smile = Math.max(0, mood) * 0.34 * open;
      if (smile > 0.03) {
        inside(
          p,
          ex - r - 3,
          ey + r + 2 - high * smile,
          r * 2 + 6,
          high * smile,
          () => eye.lid(p, ex, ey)
        );
        const edge = ey + r + 2 - high * smile;
        const half = Math.sqrt(Math.max(0, (r + 1) ** 2 - (edge - ey) ** 2));
        p.rect(ex - half, edge, half * 2, 1, K);
      }
    }
    // Brows say most of it.
    const lift =
      -13 - Math.max(0, mood) * 4 + Math.max(0, -mood) * 3 - lids * 2;
    const turn = 0.12 - mood * 0.32;
    brow(p, 15, lip - 21 + lift, -turn, 0.95);
    mirror(-15, lip - 21 + lift, () => brow(p, 0, 0, -turn, 1.05));
    // It leans on its paws.
    paw(p, 37, 0);
    mirror(-37, 0, () => paw(p, 0, 0));
  });
}

/* --- basket: a proper picnic. --------------------------------------------- */

const STRAW = ['#5c3818', '#8a5a2a', '#b8813c', '#dcaa58', '#f6d890'] as const;
/** Strands that go over and under each other, `half` wide at every height. */
function weave(
  p: Pen,
  cx: number,
  top: number,
  h: number,
  half: (y: number) => number,
  cell: number
) {
  for (let y = 0; y < h; y++) {
    const wide = Math.round(half(y));
    const row = Math.floor(y / 3);
    const v = y % 3;
    for (let x = -wide; x < wide; x++) {
      const i = Math.floor((x + 60) / cell);
      const u = (((x + 60) % cell) + 0.5) / cell;
      const over = (i + row) % 2 === 0;
      let n = over
        ? v === 0
          ? 4
          : v === 1
            ? 3
            : 2
        : u < 0.35
          ? 2
          : u < 0.7
            ? 1
            : 0;
      // Each strand dives under the next one, and the right side is in shade.
      if (over && (u < 0.2 || u > 0.8)) n--;
      if (x > wide * 0.55) n--;
      if (x < -wide * 0.86) n++;
      p.rect(cx + x, top + y, 1, 1, STRAW[Math.max(0, Math.min(4, n))]);
    }
  }
}
/** A plait along a line. */
function plait(
  p: Pen,
  at: (u: number) => readonly [number, number],
  n: number
) {
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i / n);
    p.rect(x - 1.5, y - 1.5, 3, 3, STRAW[2]);
  }
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i / n);
    const k = i % 4;
    p.rect(x - 1.5, y - 1.5, 2, 1, STRAW[k < 2 ? 4 : 3]);
    p.rect(x + 0.5, y + 0.5, 1, 1, STRAW[k === 3 ? 0 : 1]);
  }
}
const check = (x: number, y: number, shade: number) => {
  const n = (Math.floor(x / 2) & 1) + (Math.floor(y / 2) & 1);
  return mix(['#fff8ec', '#f08a80', '#c8323c'][n], shade);
};

const hamper = (empty: boolean) =>
  inked(40, 38, 20, 36, (p) => {
    // The far side of the handle, and what there is for lunch.
    plait(
      p,
      (u) => [20 - Math.cos(u * Math.PI) * 14, 20 - Math.sin(u * Math.PI) * 17],
      60
    );
    // Dark inside, as far as it can be seen over the rim.
    p.ellipse(20, 21, 15, 4, STRAW[0]);
    p.ellipse(20, 21, 13, 3, '#2a1712');
    if (!empty) {
      const loaf = (x: number, y: number) => {
        p.line(x, y, x + 9, y - 10, '#a8602a', 6);
        p.line(x, y, x + 8, y - 10, '#d8923c', 4);
        p.line(x - 1, y - 1, x + 7, y - 10, '#f4c070', 2);
        for (const k of [0, 3, 6])
          p.line(x + k - 1, y - k - 1, x + k + 2, y - k, '#fff0c8');
      };
      loaf(10, 21);
      p.disc(23, 17, 4.6, '#8a1c2c');
      p.disc(22.6, 16.6, 4, '#d8343c');
      p.rect(20, 14, 2, 2, '#ffb0a0');
      p.rect(23, 11, 1, 3, '#5c3818');
      p.rect(24, 11, 3, 2, '#6ab04a');
      p.poly(
        [
          [25, 21],
          [33, 21],
          [33, 14],
        ],
        '#ffc93d'
      );
      p.line(25, 20, 32, 14, '#fff0a0');
      p.rect(30, 18, 2, 1, '#d8902c');
    }
    weave(p, 20, 22, 13, (y) => 16.5 - (y / 13) ** 2 * 2.6, 5);
    // Its rim.
    plait(p, (u) => [4 + u * 32, 22], 32);
    p.rect(6, 34, 28, 1, STRAW[0]);
    // A cloth over the edge, with folds, in points at the bottom.
    for (let x = 0; x < 24; x++) {
      const fold = Math.sin(x * 0.85);
      const long = 9 + Math.round((x % 12 < 6 ? x % 12 : 11 - (x % 12)) * 0.8);
      for (let y = 0; y < long; y++)
        p.rect(
          6 + x,
          19 + y + (x < 3 || x > 20 ? 1 : 0),
          1,
          1,
          y === long - 1
            ? '#a82432'
            : check(x, y, fold < -0.4 ? -0.24 : fold > 0.7 ? 0.2 : 0)
        );
    }
  });
const hampers = [hamper(false), hamper(true)] as const;
/** The same as a small one, for a hand or a paw. */
const lunch = inked(22, 21, 11, 19, (p) => {
  plait(
    p,
    (u) => [11 - Math.cos(u * Math.PI) * 7.5, 11 - Math.sin(u * Math.PI) * 9],
    34
  );
  p.line(5, 10, 9, 5, '#a8602a', 4);
  p.line(5, 9, 8, 5, '#f4c070', 2);
  p.disc(13, 8, 2.8, '#d8343c');
  p.rect(12, 6, 1, 1, '#ffb0a0');
  p.rect(13, 4, 2, 2, '#6ab04a');
  weave(p, 11, 11, 8, (y) => 9 - (y / 8) ** 2 * 1.6, 4);
  p.rect(2, 11, 18, 2, STRAW[3]);
  for (let x = 2; x < 20; x += 3) p.rect(x, 11, 2, 1, STRAW[4]);
  p.rect(2, 13, 18, 1, STRAW[0]);
  for (let x = 0; x < 12; x++) {
    const long = 5 + (x % 6 < 3 ? x % 6 : 5 - (x % 6));
    for (let y = 0; y < long; y++)
      p.rect(
        4 + x,
        9 + y,
        1,
        1,
        y === long - 1 ? '#a82432' : check(x, y, x > 8 ? -0.18 : 0)
      );
  }
});
/**
 * A picnic basket standing on (x, y), 34 wide and 34 high with its handle, or
 * a `small` one of 18 by 18.
 */
export function drawBasket(
  p: Pen,
  x: number,
  y: number,
  {
    small = false,
    empty = false,
    turn = 0,
    sx = 1,
    sy = sx,
  }: {
    small?: boolean;
    /** The large one without the food. */
    empty?: boolean;
    turn?: number;
    sx?: number;
    sy?: number;
  } = {}
) {
  (small ? lunch : hampers[empty ? 1 : 0])(p, x, y, turn, sx, sy);
}

/** Pieces of a line of code, carved in stone: what quasi eats. */
const runes: Readonly<Record<string, readonly string[]>> = {
  '1': ['.kk.', 'kkk.', '.kk.', '.kk.', '.kk.', 'kkkk'],
  '+': ['.kk.', '.kk.', 'kkkk', 'kkkk', '.kk.', '.kk.'],
  '2': ['kkk.', '..kk', '..kk', '.kk.', 'kk..', 'kkkk'],
  '*': ['....', 'k..k', '.kk.', '.kk.', 'k..k', '....'],
  '3': ['kkkk', '..kk', '.kk.', '..kk', 'k.kk', '.kk.'],
};
const STONES = ['#f0b04a', '#7ab8e8', '#f0b04a', '#e87a9a', '#f0b04a'];
const tablets = Object.keys(runes).map((c, i) =>
  inked(
    17,
    17,
    8.5,
    15,
    (p) => {
      const color = STONES[i];
      p.round(1, 2, 15, 13, 3, mix(color, -0.3));
      p.round(1, 1, 14, 12, 3, color);
      p.rect(3, 2, 8, 1, mix(color, 0.6));
      p.rect(2, 4, 1, 5, mix(color, 0.4));
      p.rect(11, 11, 3, 1, mix(color, -0.45));
      p.rect(12, 3, 1, 2, mix(color, -0.45));
      map(p, 7, 5, runes[c], { k: mix(color, 0.55) });
      map(p, 6, 4, runes[c], { k: '#33203c' });
    },
    0.5
  )
);
const TOKENS = tablets.length;
export const drawToken = (p: Pen, n: number, x: number, y: number, turn = 0) =>
  tablets[n % TOKENS](p, x, y, turn);

/** A sack that gets rounder the more is in it; stands on (x, y). */
const sackArt = inked(
  38,
  40,
  19,
  38,
  (p) => {
    for (let y = 0; y < 28; y++) {
      const u = y / 28;
      const half = 9 + Math.sin(u * 2.1 + 0.25) * 7;
      p.rect(19 - half, 10 + y, half * 2, 1, '#b08a5a');
      p.rect(19 - half, 10 + y, half * 0.6, 1, '#cfa870');
      p.rect(19 + half * 0.45, 10 + y, half * 0.55, 1, '#8a6640');
      // Coarse cloth.
      for (let x = -Math.floor(half); x < half; x += 3)
        if ((y + Math.floor(x / 3)) % 3 === 0)
          p.rect(19 + x, 10 + y, 1, 1, '#9a7648');
    }
    // A patch, and its seam.
    p.rect(20, 22, 9, 8, '#6a7a3c');
    p.rect(20, 22, 9, 1, '#8aa050');
    for (let i = 0; i < 4; i++) {
      p.rect(19, 23 + i * 2, 2, 1, '#f4ecc8');
      p.rect(28, 23 + i * 2, 2, 1, '#f4ecc8');
    }
    // Its mouth, rolled down.
    p.ellipse(19, 9, 13, 5, '#cfa870');
    p.ellipse(19, 8, 10, 3, '#3a2418');
    for (let x = -11; x < 12; x += 4) p.rect(19 + x, 12, 2, 1, '#8a6640');
    p.rect(9, 6, 5, 1, '#f0d0a0');
  },
  0.6
);
export const drawSack = (p: Pen, x: number, y: number, squash: number) =>
  sackArt(p, x, y, 0, 1 + squash * 0.18, 1 - squash * 0.2);

/** The front of its mouth again, for what falls in. */
export function drawSackLip(p: Pen, x: number, y: number) {
  inside(p, x - 20, y - 27, 40, 28, () => drawSack(p, x, y, 0));
}

const zed = inked(9, 9, 4, 4, (p) =>
  map(
    p,
    1,
    1,
    ['zzzzzz', 'zzzzzz', '...zz.', '..zz..', '.zz...', 'zzzzzz', 'zzzzzz'],
    {
      z: '#d8ff9a',
    }
  )
);
/** It snores: one after the other floats up from (x, y). */
export function drawSnore(
  p: Pen,
  x: number,
  y: number,
  t: number,
  power: number
) {
  if (power < 0.05) return;
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.4 + i / 3) % 1;
    const size = Math.min(1, u * 5, (1 - u) * 4) * power * (0.6 + u * 0.5);
    if (size > 0.1)
      zed(
        p,
        x + u * 22 + Math.sin(u * 7 + i) * 4,
        y - u * 34,
        Math.sin(u * 6) * 0.3,
        size
      );
  }
}

/** Leaves in clumps: `at` are their middles and how large they are. */
export function leaves(
  p: Pen,
  at: readonly (readonly [number, number, number])[],
  [dark, mid, light, top]: readonly [string, string, string, string]
) {
  for (const [x, y, r] of at) {
    p.disc(x, y, r, dark);
    p.disc(x - r * 0.1, y - r * 0.14, r * 0.86, mid);
    p.disc(x - r * 0.24, y - r * 0.32, r * 0.56, light);
    for (let i = 0; i < r * 5; i++) {
      const a = hash(i, x + y * 3, 2) * TAU;
      const d = Math.sqrt(hash(i, x, 3)) * (r - 1);
      const [dx, dy] = [Math.cos(a) * d, Math.sin(a) * d];
      const c =
        dx + dy * 1.3 < -r * 0.3 ? top : dx + dy > r * 0.5 ? dark : light;
      p.rect(x + dx, y + dy, 2, 1, c);
      p.rect(x + dx, y + dy + 1, 1, 1, c);
    }
  }
}
const GREEN = ['#2f6a34', '#4a8c3e', '#6fb04a', '#a8dc68'] as const;
/** Where the guests come from. */
export const bush = inked(58, 48, 29, 46, (p) => {
  leaves(
    p,
    [
      [13, 32, 12],
      [46, 33, 11],
      [21, 20, 13],
      [38, 19, 13],
      [29, 34, 14],
    ],
    GREEN
  );
  for (const [x, y] of [
    [14, 22],
    [30, 14],
    [44, 25],
    [24, 34],
    [40, 38],
    [9, 36],
  ]) {
    p.disc(x, y, 2, '#a82432');
    p.rect(x - 1, y - 2, 2, 2, '#ff7a6a');
  }
  p.g.clearRect(0, 46, 58, 4);
});

/** A terrace of earth and grass; its right end is at x, its top at y = 0. */
const terraces = [0, 1, 2].map((seed) =>
  inked(424, 34, 420, 8, (p) => {
    for (let x = 0; x < 420; x++) {
      const deep =
        17 +
        Math.round(
          Math.sin(x / 13 + seed * 2) * 2 + Math.sin(x / 5.3 + seed) * 1.5
        );
      const edge = Math.max(0, 6 - (420 - x) * 1.2);
      p.rect(x, 8, 1, deep - edge, '#a8703c');
      p.rect(x, 8, 1, 7, '#c08a4c');
      p.rect(x, 5 + deep - edge, 1, 3, '#7a4a26');
    }
    for (let i = 0; i < 90; i++) {
      const [x, y] = [hash(i, seed, 1) * 412, 13 + hash(i, seed, 2) * 8];
      if (i % 3)
        p.rect(x, y, 4 + hash(i, 4) * 4, 1, i % 2 ? '#8a5a30' : '#d09c5c');
      else {
        // Pebbles.
        p.ellipse(x + 2, y + 1, 3, 2, '#7a6a60');
        p.ellipse(x + 1.6, y + 0.6, 2, 1, '#b8a898');
      }
    }
  })
);
/** Grass without a line around it: that would be too much. */
const swards = [0, 1, 2].map((seed) =>
  art(424, 34, 420, 8, (p) => {
    for (let x = 0; x < 420; x++) {
      const long =
        4 + ((x * 7 + seed * 3) % 5) + (hash(x, seed, 9) > 0.8 ? 2 : 0);
      p.rect(x, 7, 1, long, x % 3 ? '#5a9a3e' : '#4a8436');
      p.rect(x, 7, 1, 2, '#8ac850');
      if (x % 5 === 1) p.rect(x, 5, 1, 2, '#a8dc68');
      if (x % 11 === 3) p.rect(x, 6, 1, 1, '#6fb04a');
    }
    for (let i = 0; i < 14; i++) {
      const x = 8 + i * 30 + hash(i, seed, 5) * 16;
      const c = ['#ffffff', '#ffe06a', '#ff9ab8'][i % 3];
      p.rect(x, 4, 1, 4, '#4a8436');
      p.rect(x - 1, 2, 3, 1, c);
      p.rect(x, 1, 1, 3, c);
      p.rect(x, 2, 1, 1, '#e08a24');
    }
  })
);
export const drawTerrace = (p: Pen, n: number, x: number, y: number) => {
  terraces[n](p, x, y);
  swards[n](p, x, y);
};

/** What everything is served from: `x` is its middle, y its foot. */
export const pantry = inked(70, 196, 35, 194, (p) => {
  // Boards with grain, between two posts.
  p.rect(9, 30, 52, 164, '#8a5a34');
  for (let x = 9; x < 61; x += 9) {
    p.rect(x, 30, 1, 164, '#5c3823');
    p.rect(x + 1, 30, 1, 164, '#a87848');
    for (let y = 36 + (x % 14); y < 190; y += 23)
      p.rect(x + 4, y, 1, 9, '#75492a');
  }
  for (const x of [6, 58]) {
    p.rect(x, 26, 6, 168, '#b57a42');
    p.rect(x, 26, 2, 168, '#ecc88c');
    p.rect(x + 5, 26, 1, 168, '#75492a');
  }
  for (const y of [90, 138, 186]) {
    // An alcove, and the board a basket stands on.
    p.round(13, y - 41, 44, 42, 6, '#5c3823');
    p.round(15, y - 39, 40, 40, 5, '#2a1a18');
    p.rect(17, y - 8, 36, 8, '#3f2820');
    p.rect(10, y, 50, 5, '#c08a50');
    p.rect(10, y, 50, 1, '#f6d8a0');
    p.rect(10, y + 4, 50, 1, '#6b4128');
    for (const x of [13, 55]) p.rect(x, y + 2, 1, 1, '#4a2a1a');
  }
  // An awning over it, with a wavy hem.
  for (let x = 0; x < 66; x++) {
    const strip = Math.floor(x / 8) % 2;
    const u = (x % 8) / 8;
    const top = 4 + Math.round(((x - 33) / 33) ** 2 * 5);
    const hem = 26 + Math.round(Math.sin(u * Math.PI) * 4);
    const c = strip ? '#fff4dc' : '#d8403c';
    p.rect(2 + x, top, 1, hem - top, c);
    p.rect(2 + x, 20, 1, hem - 20, mix(c, -0.14));
    p.rect(2 + x, 20, 1, 1, mix(c, -0.35));
    p.rect(2 + x, top, 1, 2, mix(c, 0.5));
    if (u > 0.8) p.rect(2 + x, top + 2, 1, hem - top - 2, mix(c, -0.2));
  }
});
/** What he goes up and down on; hangs from a rope at (x, y - 40). */
export const lift = inked(34, 14, 17, 2, (p) => {
  p.rect(2, 2, 30, 6, '#b57a42');
  p.rect(2, 2, 30, 1, '#ecc88c');
  p.rect(2, 7, 30, 2, '#75492a');
  for (const x of [9, 17, 25]) p.rect(x, 3, 1, 5, '#75492a');
  for (const x of [4, 28]) {
    p.rect(x, 1, 2, 10, '#8d93a6');
    p.rect(x, 1, 1, 10, '#d7dbe6');
  }
});

/** Hungry animals: their head and body; the feet are added while they walk. */
const beasts = (
  [
    [
      {
        a: '#e8803c',
        b: '#fff0dc',
        d: '#7a3418',
        n: '#3a1c1c',
        e: K,
        r: '#ff9a7a',
      },
      [
        'dd..........dd..',
        'daa........aad..',
        'aaaa......aaaa..',
        'abaaaaaaaaaaba..',
        'aaaaaaaaaaaaaa..',
        'aaaaaaaaaaaaaaa.',
        'aaaeeaaaaeeaaaa.',
        'aaaeeaaaaeeaaaa.',
        'bbraaaannaaarbb.',
        '.bbbbbbnnbbbbb..',
        '..bbbbbbbbbbb...',
        '....aaaaaaa.....',
        '...aaabbbbaa....',
        '...aaabbbbaa....',
        '...aaaabbaaa....',
        '....aaaaaaa.....',
      ],
    ],
    [
      {
        a: '#e8e0f0',
        b: '#ffffff',
        d: '#f0a8c0',
        n: '#e87a9a',
        e: K,
        r: '#ffb8cc',
      },
      [
        '...aa....aa.....',
        '..adda..adda....',
        '..adda..adda....',
        '..adda..adda....',
        '..aaaaaaaaaa....',
        '.aaaaaaaaaaaa...',
        'aaaeeaaaaeeaaa..',
        'aaaeeaaaaeeaaa..',
        'aarraannaarraa..',
        '.aaabbnnbbaaa...',
        '..aabbeebbaa....',
        '....aaaaaaa.....',
        '...aabbbbbaa....',
        '...aabbbbbaa....',
        '...aaabbbaaa....',
        '....aaaaaaa.....',
      ],
    ],
    [
      {
        a: '#9a6238',
        b: '#e0b07a',
        d: '#6b3e20',
        n: '#2a1814',
        e: K,
        r: '#c87a4a',
      },
      [
        '.aa........aa...',
        'adda......adda..',
        'adaaaaaaaaaada..',
        '.aaaaaaaaaaaa...',
        'aaaaaaaaaaaaaa..',
        'aaaaaaaaaaaaaa..',
        'aaeeaaaaaaeeaa..',
        'aaeeabbbbaeeaa..',
        'aaarbbnnbbraaa..',
        '.aabbbnnbbbaa...',
        '..aabbeebbaa....',
        '...aaaaaaaaa....',
        '..aaabbbbbaaa...',
        '..aaabbbbbaaa...',
        '..aaabbbbbaaa...',
        '...aaaaaaaaa....',
      ],
    ],
    [
      {
        a: '#6ab84a',
        b: '#e0f0a8',
        d: '#3f8a34',
        n: '#2a5a24',
        e: K,
        r: '#a8dc68',
      },
      [
        '.bbb......bbb...',
        'bbebb....bbebb..',
        'bbeeb....bbeeb..',
        'abbbaaaaaabbba..',
        'aaaaaaaaaaaaaa..',
        'aaaaanaanaaaaaa.',
        'aaaaaaaaaaaaaaa.',
        'raanaaaaaaaanar.',
        '.aaannnnnnnnaa..',
        '..bbbbbbbbbbb...',
        '....aaaaaaa.....',
        '...aabbbbbaa....',
        '...aabbbbbaa....',
        '...aabbbbbaa....',
        '....aabbbaa.....',
        '.....aaaaa......',
      ],
    ],
  ] as const
).map(([palette, rows]) => ({
  body: inked(20, 20, 9, 18, (p) => map(p, 2, 2, rows, palette), 0.55),
  foot: inked(8, 6, 3, 4, (p) => {
    p.rect(1, 1, 5, 3, palette.d);
    p.rect(2, 1, 2, 1, palette.a);
  }),
}));
export const BEASTS = beasts.length;
/** One of them, its feet on (x, y); `walk` goes on with every step. */
export function drawBeast(
  p: Pen,
  kind: number,
  x: number,
  y: number,
  {
    walk = 0,
    flip = false,
    squash = 0,
  }: { walk?: number; flip?: boolean; squash?: number } = {}
) {
  const { body, foot } = beasts[kind];
  const step = Math.sin(walk);
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  if (flip) p.g.scale(-1, 1);
  foot(p, -3 + step * 2.5, -Math.max(0, Math.cos(walk)) * 2);
  foot(p, 3 - step * 2.5, -Math.max(0, -Math.cos(walk)) * 2);
  body(
    p,
    0,
    -3 - Math.abs(step) * 1.4,
    Math.sin(walk) * 0.05,
    1 + squash * 0.2,
    1 - squash * 0.22
  );
  p.g.restore();
}
/** A sign on a stick, held up. */
const ask = (text: string, wood: string, ink: string) =>
  inked(28, 24, 14, 22, (p) => {
    p.rect(13, 12, 2, 10, '#8a5a34');
    p.rect(13, 12, 1, 10, '#c08a50');
    p.round(2, 1, 24, 13, 2, wood);
    p.rect(4, 1, 20, 1, '#ffffff');
    p.rect(4, 13, 20, 1, mix(wood, -0.3));
    p.text(text, 14.5, 3, ink, { align: 'center' });
  });
export const asks = [
  ask('GET', '#fff4dc', '#2a62a8'),
  ask('!!', '#ffb8a8', '#b02a2a'),
] as const;

/** What falls out of a basket: a loaf, an apple and cheese. */
export const treats = [
  inked(14, 8, 7, 4, (p) => {
    p.ellipse(7, 4, 6, 3, '#d8923c');
    p.ellipse(6, 3, 4, 1.5, '#f4c070');
    for (const x of [3, 6, 9]) p.rect(x, 2, 1, 3, '#fff0c8');
  }),
  inked(11, 12, 5, 6, (p) => {
    p.disc(5, 7, 4, '#d8343c');
    p.rect(3, 5, 2, 2, '#ffb0a0');
    p.rect(5, 1, 1, 3, '#5c3818');
    p.rect(6, 1, 3, 2, '#6ab04a');
  }),
  inked(13, 10, 6, 5, (p) => {
    p.poly(
      [
        [1, 8],
        [12, 8],
        [12, 2],
      ],
      '#ffc93d'
    );
    p.rect(8, 5, 2, 2, '#d8902c');
  }),
];

/* --- bitcoin miner: down the shaft. --------------------------------------- */

const ROCKS = ['#6f6480', '#7a6a78', '#66687e', '#80707a'];
/** A square stone, 26 by 26, to carve something in. */
const stones = ROCKS.map((color, seed) =>
  inked(
    28,
    28,
    14,
    14,
    (p) => {
      p.round(1, 1, 26, 26, 4, color);
      // Chips off its corners.
      p.g.clearRect(seed % 2 ? 1 : 24, seed < 2 ? 1 : 24, 3, 2);
      p.g.clearRect(seed % 2 ? 25 : 1, 20 - seed * 3, 1, 4);
      p.round(4, 4, 19, 18, 3, mix(color, 0.12));
      p.rect(5, 4, 15, 1, mix(color, 0.4));
      p.rect(4, 6, 1, 11, mix(color, 0.3));
      for (let i = 0; i < 9; i++) {
        const [x, y] = [3 + hash(i, seed, 1) * 21, 3 + hash(i, seed, 2) * 21];
        p.rect(x, y, 2, 1, mix(color, i % 2 ? -0.28 : 0.3));
      }
      // A crack.
      let [x, y] = seed % 2 ? [3, 21] : [23, 5];
      for (let i = 0; i < 8; i++) {
        p.rect(x, y, 1, 1, mix(color, -0.5));
        x += seed % 2 ? 1 : -1;
        y += hash(i, seed, 5) > 0.5 ? 1 : -1;
      }
    },
    0.9
  )
);
export const drawStone = (
  p: Pen,
  n: number,
  x: number,
  y: number,
  turn = 0,
  size = 1
) => stones[n % 4](p, x, y, turn, size);
/** What is left of one, four kinds of bits. */
export const chips = [0, 1, 2, 3].map((n) =>
  inked(
    13,
    12,
    6,
    6,
    (p) => {
      const c = ROCKS[n];
      p.poly(
        (
          [
            [
              [1, 4],
              [6, 1],
              [11, 5],
              [9, 10],
              [3, 10],
            ],
            [
              [2, 1],
              [10, 3],
              [11, 8],
              [4, 10],
            ],
            [
              [1, 6],
              [4, 2],
              [9, 2],
              [10, 9],
            ],
            [
              [3, 3],
              [9, 1],
              [11, 9],
              [2, 9],
            ],
          ] as const
        )[n],
        c
      );
      p.rect(5, 4, 2, 1, mix(c, 0.4));
    },
    1
  )
);
/** Gold, with a nought struck in it. */
export const nugget = inked(20, 20, 10, 10, (p) => {
  p.disc(10, 10, 8.5, '#a85c14');
  p.disc(9.6, 9.6, 7.8, '#e09a24');
  p.disc(9.2, 9.2, 6.6, '#ffc93d');
  p.disc(8, 8, 3.8, '#ffe48a');
  p.ellipse(10, 10, 3.4, 5, '#8a4a10');
  p.ellipse(10, 10, 1.4, 3, '#ffd45a');
  p.rect(4, 6, 2, 3, '#fff8d8');
  p.rect(6, 4, 2, 2, '#fff8d8');
});
/** Held at (5, 24): swings around that. */
export const pickaxe = inked(24, 27, 6, 24, (p) => {
  p.line(6, 24, 14, 6, '#8a5a34', 3);
  p.line(5, 24, 13, 6, '#c08a50', 1);
  for (let i = 0; i < 22; i++) {
    const u = (i - 10) / 11;
    const y = 2 + u * u * 5 + u * 3;
    p.rect(1 + i, y + 1, 1, Math.abs(u) > 0.8 ? 2 : 4, '#7c86a0');
    p.rect(1 + i, y + 1, 1, 1, '#e8ecf4');
  }
  p.rect(10, 3, 5, 6, '#5a6078');
  p.rect(10, 3, 5, 1, '#a8adbe');
});
/** The wall behind it all: 240 by 120, and it goes on in every direction. */
export const mineWall = art(240, 120, 0, 0, (p) => {
  p.rect(0, 0, 240, 120, '#1a1118');
  for (let row = 0; row < 10; row++)
    for (let i = -1; i < 14; i++) {
      const x = i * 18 + (row % 2) * 9 + hash((i + 13) % 13, row, 1) * 3;
      const y = row * 12 + 6;
      const near = Math.hypot(x - 120, (y - 66) * 1.2);
      const n = near < 44 ? 3 : near < 78 ? 2 : near < 110 ? 1 : 0;
      const c = ['#251a22', '#2e2028', '#3e2b2c', '#553a30'][n];
      p.ellipse(x, y, 8, 5, mix(c, -0.25));
      p.ellipse(x - 1, y - 1, 7, 4, c);
      p.rect(x - 5, y - 4, 7, 1, mix(c, 0.16));
    }
  // Veins of gold.
  for (let i = 0; i < 26; i++) {
    const [x, y] = [
      30 + (i % 5) * 44 + hash(i, 1) * 14,
      34 + Math.floor(i / 5) * 5 + hash(i, 2) * 40,
    ];
    p.rect(x, y, 3, 2, '#8a5a18');
    p.rect(x, y, 1, 1, '#ffd45a');
  }
  // Timber, and a lamp on every beam.
  p.rect(0, 3, 240, 12, '#120b10');
  p.rect(0, 4, 240, 9, '#6b4128');
  p.rect(0, 4, 240, 2, '#a8703c');
  p.rect(0, 11, 240, 2, '#472a1a');
  for (let x = 6; x < 240; x += 22) p.rect(x, 8, 11, 1, '#54331f');
  for (const x of [58, 176]) {
    p.rect(x - 1, 0, 9, 120, '#120b10');
    p.rect(x, 0, 7, 120, '#54331f');
    p.rect(x, 0, 2, 120, '#7a4e2e');
    p.rect(x - 2, 2, 11, 13, '#120b10');
    p.rect(x - 1, 3, 9, 11, '#5a5468');
    p.rect(x - 1, 3, 9, 1, '#8d87a0');
    p.rect(x + 1, 6, 2, 2, '#c4c9d4');
    p.rect(x + 5, 10, 2, 2, '#c4c9d4');
  }
});
export const mineLamp = inked(14, 24, 7, 1, (p) => {
  p.rect(6, 1, 2, 7, '#5a5468');
  p.rect(3, 8, 8, 3, '#8d93a6');
  p.rect(3, 8, 8, 1, '#d7dbe6');
  p.rect(3, 11, 8, 8, '#ffb84a');
  p.rect(5, 12, 4, 6, '#fff4c0');
  p.rect(3, 11, 1, 8, '#8d93a6');
  p.rect(10, 11, 1, 8, '#5a5468');
  p.rect(3, 19, 8, 3, '#8d93a6');
});
/** Solid rock beside the shaft, 156 by 120, on and on. */
export const cliff = art(156, 120, 0, 0, (p) => {
  p.rect(0, 0, 156, 120, K);
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 3; i++) {
      const c = ['#4a3c4c', '#54424c', '#463a4e', '#5c4850'][(i * 3 + row) % 4];
      const [x, y] = [i * 52 + (row % 2 ? -26 : 0), row * 30];
      for (const dx of [0, 156]) {
        if (dx && x >= 0) continue;
        p.round(x + dx + 1, y + 1, 50, 28, 6, mix(c, -0.35));
        p.round(x + dx + 1, y + 1, 48, 25, 6, c);
        p.rect(x + dx + 7, y + 1, 36, 1, mix(c, 0.35));
        p.rect(x + dx + 2, y + 7, 1, 13, mix(c, 0.25));
        for (let k = 0; k < 9; k++)
          p.rect(
            x + dx + 6 + hash(k, i, row) * 36,
            y + 5 + hash(k, i, row + 9) * 18,
            3 + (k % 3),
            1,
            mix(c, k % 2 ? 0.16 : -0.3)
          );
      }
    }
});
/** The roof that comes down: its lowest point is at y = 0. */
export const cavein = inked(
  300,
  150,
  150,
  148,
  (p) => {
    for (let row = 0; row < 6; row++)
      for (let i = 0; i < 11; i++) {
        const n = hash(i, row, 31);
        const r = 15 + n * 7;
        const x = 8 + i * 28 + (row % 2) * 14;
        const y = 126 - row * 23 + n * 6 - (row ? 0 : Math.abs(x - 150) * 0.02);
        const c = ['#6a5a68', '#786470', '#5e5468', '#846c70'][
          (i + row * 2) % 4
        ];
        p.disc(x, y, r + 1, K);
        p.disc(x, y, r, mix(c, -0.4));
        p.disc(x - 1.5, y - 2, r - 2, c);
        p.disc(x - r * 0.3, y - r * 0.36, r * 0.45, mix(c, 0.2));
        p.rect(x - r * 0.5, y - r * 0.6, r * 0.5, 1, mix(c, 0.5));
        for (let k = 0; k < 5; k++)
          p.rect(
            x - r * 0.5 + hash(k, i, row) * r,
            y - r * 0.3 + hash(k, row, i) * r,
            3,
            1,
            mix(c, -0.28)
          );
      }
  },
  0
);
/** A board on chains, for `n` signs of 12 wide. */
export const hashSign = inked(220, 32, 110, 4, (p) => {
  p.rect(2, 4, 216, 24, '#7a5634');
  p.rect(2, 4, 216, 2, '#c08a50');
  p.rect(2, 26, 216, 2, '#4a2f1c');
  for (let x = 8; x < 214; x += 27) p.rect(x, 24, 14, 1, '#5c3f26');
  p.round(13, 8, 194, 16, 2, K);
  p.rect(14, 9, 192, 14, '#1a1210');
  for (const x of [5, 211]) {
    p.disc(x + 2, 15, 2, '#8d93a6');
    p.rect(x + 1, 14, 1, 1, '#ffffff');
  }
});

/* --- crave: a pot, a hungry guest, and what goes on a plate. --------------- */

interface Part {
  /** How much higher the next one lies on it. */
  h: number;
  draw: ReturnType<typeof art>;
}
/** `wide` by `high`, in the middle and standing on its lowest row. */
const part = (
  wide: number,
  high: number,
  h: number,
  draw: (p: Pen) => void
): Part => ({
  h,
  draw: inked(
    wide + 4,
    high + 4,
    wide / 2 + 2,
    high + 2,
    (p) => p.at(wide / 2 + 2, high + 2, () => draw(p)),
    0.7
  ),
});
const scoop = (c: string) =>
  part(20, 13, 8, (p) => {
    p.ellipse(0, -7, 9, 6, c);
    p.rect(-9, -6, 18, 3, c);
    for (let x = -10; x < 10; x += 3)
      p.rect(x, -5, 3, 3 + (hash(x, 3) > 0.5 ? 2 : 0), c);
    p.ellipse(-3, -9, 4, 2, mix(c, 0.45));
    for (let i = 0; i < 6; i++)
      p.rect(-6 + hash(i, 1) * 13, -10 + hash(i, 2) * 6, 1, 1, mix(c, -0.25));
  });
const PARTS = {
  bun: part(22, 7, 6, (p) => {
    p.round(-11, -7, 22, 7, 3, '#d8923c');
    p.rect(-10, -7, 20, 2, '#fbe0a8');
    p.rect(-9, -2, 18, 1, '#b8702c');
  }),
  patty: part(22, 6, 5, (p) => {
    p.round(-11, -6, 22, 6, 2, '#7a4428');
    for (let x = -10; x < 10; x += 3) p.rect(x, -4 + (x & 1), 2, 1, '#a86a3c');
    p.rect(-6, -2, 2, 1, '#54301c');
    p.rect(4, -3, 2, 1, '#54301c');
  }),
  cheese: part(24, 7, 3, (p) => {
    p.rect(-12, -7, 24, 3, '#ffc93d');
    for (const [x, w, h] of [
      [-9, 5, 3],
      [-1, 6, 4],
      [8, 3, 2],
    ])
      p.rect(x, -4, w, h, '#ffb52a');
    p.rect(-11, -7, 21, 1, '#fff0a0');
  }),
  tomato: part(22, 5, 4, (p) => {
    p.round(-11, -5, 22, 5, 2, '#d8343c');
    for (let x = -8; x < 9; x += 5) {
      p.rect(x, -4, 3, 2, '#ff9a8a');
      p.rect(x + 1, -3, 1, 1, '#ffe08a');
    }
  }),
  top: part(22, 11, 11, (p) => {
    p.ellipse(0, -4, 11, 7, '#d8923c');
    p.g.clearRect(-12, 0, 24, 4);
    p.rect(-11, -4, 22, 4, '#d8923c');
    p.ellipse(-3, -7, 6, 3, '#f0b45e');
    for (const [x, y] of [
      [-6, -7],
      [-1, -9],
      [4, -7],
      [-3, -5],
      [7, -5],
      [1, -5],
    ])
      p.rect(x, y, 2, 1, '#fff4dc');
  }),
  pancake: part(24, 7, 5, (p) => {
    p.round(-12, -7, 24, 7, 3, '#e8b45c');
    p.rect(-10, -7, 20, 2, '#a8602a');
    p.rect(-7, -7, 10, 1, '#c8803c');
    p.rect(-9, -2, 17, 1, '#c88c3c');
  }),
  cream: part(22, 7, 5, (p) => {
    for (let x = -9; x <= 9; x += 6) p.disc(x, -4, 3.4, '#fff8f0');
    p.rect(-10, -4, 20, 3, '#fff8f0');
    for (let x = -8; x <= 10; x += 6) p.rect(x, -2, 3, 1, '#e8c8c8');
  }),
  butter: part(16, 7, 4, (p) => {
    p.round(-8, -3, 16, 3, 1, '#ffd45a');
    p.rect(-5, -7, 9, 5, '#ffe48a');
    p.rect(-5, -7, 9, 1, '#fffbd8');
    p.rect(2, -6, 2, 4, '#e8b43c');
  }),
  berry: part(12, 12, 10, (p) => {
    for (let y = 0; y < 9; y++) {
      const half = 5.4 * Math.sqrt(1 - ((y - 2) / 7.4) ** 2);
      p.rect(-half, -9 + y, half * 2, 1, '#e0303c');
    }
    for (const [x, y] of [
      [-3, -6],
      [1, -7],
      [-1, -4],
      [3, -5],
      [1, -2],
    ])
      p.rect(x, y, 1, 1, '#ffe08a');
    p.rect(-4, -10, 8, 2, '#5ea83e');
    p.rect(-1, -12, 2, 3, '#8fd45a');
  }),
  cup: part(22, 13, 11, (p) => {
    for (let y = 0; y < 9; y++) {
      const half = 11 - (y / 8) ** 2 * 7;
      p.rect(-half, -13 + y, half * 2, 1, y < 2 ? '#e8fbff' : '#7ac0dc');
      if (y > 1) p.rect(-half + 2, -13 + y, 3, 1, '#d0f4ff');
    }
    p.rect(-2, -4, 4, 2, '#7ac0dc');
    p.round(-7, -2, 14, 2, 0, '#a8e0f0');
  }),
  pink: scoop('#ff9ac0'),
  vanilla: scoop('#ffeebc'),
  choc: scoop('#8a5638'),
  cherry: part(10, 13, 10, (p) => {
    p.disc(0, -4, 4, '#d8203c');
    p.rect(-2, -7, 2, 2, '#ffb0b8');
    p.line(0, -8, 3, -12, '#5c8a34');
    p.rect(1, -13, 4, 2, '#7ac04a');
  }),
  sponge: part(22, 9, 8, (p) => {
    p.rect(-11, -9, 22, 9, '#a83250');
    p.rect(-11, -9, 22, 2, '#6e1c34');
    for (let i = 0; i < 12; i++)
      p.rect(-9 + hash(i, 5) * 17, -6 + hash(i, 6) * 5, 2, 1, '#d86a80');
  }),
  icing: part(24, 9, 5, (p) => {
    p.round(-12, -9, 24, 5, 2, '#f07aa8');
    for (let x = -12; x < 12; x += 4)
      p.rect(x, -5, 3, 2 + Math.floor(hash(x, 9) * 4), '#f07aa8');
    p.rect(-9, -8, 13, 1, '#ffd0e0');
    for (const [x, c] of [
      [-7, '#ffe06a'],
      [-1, '#7ad3e8'],
      [5, '#8fe06a'],
      [9, '#ffffff'],
    ] as const)
      p.rect(x, -6, 2, 1, c);
  }),
  candle: part(8, 15, 10, (p) => {
    p.rect(-2, -10, 4, 10, '#7ad3e8');
    for (const y of [-9, -6, -3]) p.rect(-2, y, 4, 1, '#ffffff');
    p.rect(-1, -12, 1, 2, K);
    p.disc(0, -13, 2, '#ffa03c');
    p.rect(-1, -14, 1, 2, '#fff0a0');
  }),
};
export type PartName = keyof typeof PARTS;
export const parts: Readonly<Record<PartName, Part>> = PARTS;
/** What can be craved, from the plate up. */
export const RECIPES: readonly (readonly PartName[])[] = [
  ['bun', 'patty', 'cheese', 'tomato', 'top'],
  ['pancake', 'cream', 'pancake', 'butter', 'berry'],
  ['cup', 'choc', 'vanilla', 'pink', 'cherry'],
  ['sponge', 'cream', 'sponge', 'icing', 'candle'],
];
export const plate = inked(32, 9, 16, 2, (p) => {
  p.round(1, 1, 30, 4, 1, '#f4f8ff');
  p.rect(3, 3, 26, 2, '#a8b8d8');
  p.rect(8, 5, 16, 2, '#8a9abc');
  p.rect(3, 1, 20, 1, '#ffffff');
  for (let x = 4; x < 28; x += 4) p.rect(x, 2, 2, 1, '#e07a9a');
});

const COPPER = ['#5c2418', '#8c3e24', '#c4643a', '#e8915a', '#ffc896'] as const;
/** The pot, 62 wide; its rim is 40 above its foot. */
export const cauldron = inked(74, 56, 37, 54, (p) => {
  for (const x of [15, 53]) {
    p.rect(x, 44, 7, 10, '#3a3246');
    p.rect(x, 44, 2, 10, '#6a6480');
  }
  for (let y = 0; y < 36; y++) {
    const half = 24 + Math.sin((y / 36) * 2.3 + 0.35) * 7;
    for (let x = -Math.round(half); x < half; x++) {
      const u = x / half;
      const v = -u * 0.75 - (y - 16) / 34;
      const n = v > 0.62 ? 4 : v > 0.22 ? 3 : v > -0.25 ? 2 : v > -0.72 ? 1 : 0;
      p.rect(37 + x, 13 + y, 1, 1, COPPER[n]);
    }
  }
  // Dents of the hammer, and a heart.
  for (let i = 0; i < 26; i++) {
    const [x, y] = [14 + hash(i, 1) * 44, 18 + hash(i, 2) * 26];
    p.rect(x, y, 3, 1, i % 2 ? COPPER[3] : COPPER[1]);
  }
  map(
    p,
    29,
    23,
    [
      '..hhh...hhh..',
      '.hllhh.hhhhh.',
      'hllhhhhhhhhhd',
      'hlhhhhhhhhhhd',
      'hhhhhhhhhhhdd',
      '.hhhhhhhhhdd.',
      '..hhhhhhhdd..',
      '...hhhhhdd...',
      '....hhhdd....',
      '.....hdd.....',
      '......d......',
    ],
    { h: '#e8406a', l: '#ffb0c4', d: '#9a1c44' }
  );
  p.round(5, 8, 64, 7, 3, COPPER[2]);
  p.rect(8, 8, 56, 2, COPPER[4]);
  p.rect(8, 13, 58, 2, COPPER[0]);
  for (const x of [1, 66]) {
    p.round(x, 18, 7, 12, 2, '#6a6480');
    p.rect(x + 2, 21, 3, 6, K);
    p.rect(x + 1, 18, 4, 1, '#a8a2bc');
  }
});
export const potLid = inked(66, 20, 33, 18, (p) => {
  for (let y = 0; y < 12; y++) {
    const half = 30 * Math.sqrt(1 - ((11.5 - y) / 12.5) ** 2);
    p.rect(33 - half, 6 + y, half * 2, 1, COPPER[y < 3 ? 3 : 2]);
    p.rect(33 - half + 2, 6 + y, half * 0.6, 1, COPPER[y < 5 ? 4 : 3]);
    p.rect(33 + half * 0.5, 6 + y, half * 0.5, 1, COPPER[1]);
  }
  p.rect(3, 16, 60, 2, COPPER[0]);
  p.rect(3, 16, 40, 1, COPPER[4]);
  p.disc(33, 5, 4, '#e8406a');
  p.rect(30, 3, 3, 2, '#ffb0c4');
});
export const logs = inked(60, 16, 30, 14, (p) => {
  for (const [x, y, w] of [
    [4, 8, 30],
    [26, 9, 30],
    [14, 3, 32],
  ]) {
    p.round(x, y, w, 6, 2, '#6b4128');
    p.rect(x + 2, y, w - 6, 1, '#a8703c');
    p.rect(x + 5, y + 3, w - 12, 1, '#4a2a1a');
    p.disc(x + w - 3, y + 3, 3, '#dba566');
    p.rect(x + w - 4, y + 2, 2, 2, '#a8703c');
  }
});

const GUESTS: readonly Coat[] = [
  ['#7a3418', '#a8501f', '#d8742c', '#f0964a', '#ffb870', '#ffe0b0'],
  ['#1c4a6a', '#2c6a90', '#4390b8', '#66b4d4', '#96d4e8', '#d0f4fc'],
  ['#2c5a34', '#3f7a42', '#5a9e52', '#7cc06a', '#a8dc8a', '#dcf8c0'],
  ['#5a2c5a', '#803e78', '#a85a98', '#cc80b8', '#e8a8d4', '#ffd8f0'],
];
/** Round, furry, with a napkin; 50 wide and 50 high. Its mouth is apart. */
const eaters = GUESTS.map((colors, n) =>
  inked(60, 62, 30, 58, (p) =>
    p.at(30, 58, () =>
      dyed(colors, () => {
        const half = (y: number) =>
          24 * Math.sqrt(Math.max(0.04, 1 - ((-y - 17) / 33) ** 2.4)) -
          Math.max(0, -y - 26) * 0.12;
        // Ears: round, pointed, long, with tassels.
        for (const side of [-1, 1]) {
          if (n === 0 || n === 3)
            for (let i = 0; i < 13; i++) {
              const w = 12 - i;
              p.rect(side * (13 + i * 0.4) - w / 2, -44 - i, w, 1, colors[2]);
              if (i < 9)
                p.rect(
                  side * (13 + i * 0.4) - w / 4,
                  -44 - i,
                  w / 2,
                  1,
                  '#f0a0a8'
                );
            }
          else {
            p.disc(side * 15, -46, 7, colors[2]);
            p.disc(side * 15, -46, 4, colors[5]);
          }
        }
        for (let y = -49; y < 0; y++)
          p.rect(-half(y) + 1, y, half(y) * 2 - 2, 1, colors[1]);
        coat(
          p,
          -50,
          -8,
          half,
          (x, y) => 2.7 - x * 1.2 + (-y - 25) / 28,
          7,
          9,
          5
        );
        // Belly and face are lighter.
        p.ellipse(-1, -11, 14, 10, colors[4]);
        for (let i = 0; i < 9; i++)
          p.rect(-10 + hash(i, 1) * 18, -17 + hash(i, 2) * 12, 3, 1, colors[5]);
        p.ellipse(0, -31, 18, 11, colors[4]);
        p.ellipse(-3, -33, 14, 8, colors[5]);
        for (const x of [-15, 12]) p.ellipse(x + 1, -28, 3, 2, '#ff9a9a');
        // A checked napkin around its neck.
        for (let y = 0; y < 11; y++) {
          const w = y < 3 ? 17 - y : 13 - (y - 3) * 1.6;
          for (let x = -Math.floor(w); x < w; x++)
            p.rect(
              x,
              -20 + y,
              1,
              1,
              check(x + 40, y, y > 7 || y === 0 ? -0.2 : 0)
            );
        }
        // Feet.
        for (const x of [-12, 12]) {
          p.ellipse(x, -3, 8, 4, colors[1]);
          p.ellipse(x - 1, -4, 7, 3, colors[3]);
          for (const d of [-4, 0, 4]) p.rect(x + d, -2, 1, 2, colors[0]);
        }
        p.g.clearRect(-30, 0, 60, 4);
      })
    )
  )
);
const cutlery = [
  inked(9, 22, 4, 16, (p) => {
    p.rect(3, 8, 3, 13, '#c4cad8');
    p.rect(3, 8, 1, 13, '#ffffff');
    p.rect(1, 6, 7, 3, '#c4cad8');
    for (const x of [1, 4, 7]) p.rect(x, 1, 1, 6, '#f0f4fc');
  }),
  inked(8, 22, 4, 16, (p) => {
    p.rect(3, 12, 3, 9, '#8a5a34');
    p.rect(2, 1, 4, 11, '#d7dbe6');
    p.rect(2, 1, 1, 11, '#ffffff');
  }),
];
const fist = GUESTS.map((colors) =>
  inked(12, 11, 6, 5, (p) => {
    p.disc(6, 5, 4.4, colors[2]);
    p.disc(5, 4, 3, colors[3]);
    p.rect(8, 4, 1, 3, colors[1]);
  })
);
/**
 * Somebody hungry, standing on (x, y). `open` is its mouth, `chew` goes on
 * while it eats, `look` is where it looks to, from -1 to 1.
 */
export function drawEater(
  p: Pen,
  kind: number,
  x: number,
  y: number,
  {
    t,
    open = 0,
    chew = 0,
    look = { x: 0, y: 0 },
    glad = 0,
  }: {
    t: number;
    open?: number;
    chew?: number;
    look?: { x: number; y: number };
    glad?: number;
  }
) {
  const n = kind % GUESTS.length;
  const breath = Math.sin(t * 3) * 0.018 + chew * 0.07;
  const bounce = Math.abs(Math.sin(t * 9)) * glad * 8;
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y - bounce));
  p.g.scale(1 - breath, 1 + breath);
  eaters[n](p, 0, 0);
  // Eyes: shut in bliss when it is glad.
  for (const ex of [-9, 9]) {
    const wink = t % 3.7 < 0.13;
    if (glad > 0.5 || wink) {
      p.rect(ex - 3, -36, 1, 2, K);
      p.rect(ex - 2, -37, 5, 1, K);
      p.rect(ex + 3, -36, 1, 2, K);
      continue;
    }
    p.ellipse(ex, -35, 5, 6, K);
    p.ellipse(ex, -35, 4, 5, '#ffffff');
    p.disc(ex + look.x * 1.8, -35 + look.y * 2.4, 3, K);
    p.rect(ex + look.x * 1.8 - 2, -37 + look.y * 2.4, 2, 2, '#ffffff');
  }
  p.ellipse(0, -30, 3, 2, '#5a2430');
  p.rect(-2, -31, 2, 1, '#ffb0b8');
  const wide = 5 + open * 5;
  const high = open * 8 + Math.max(0, chew) * 2;
  if (high > 0.8) {
    p.ellipse(0, -26 + high * 0.6, wide + 1, high * 0.7 + 1, K);
    p.ellipse(0, -26 + high * 0.6, wide, high * 0.7, '#6a1830');
    p.ellipse(0, -25 + high * 0.9, wide * 0.6, high * 0.3, '#f07a8e');
    p.rect(-3, -26, 2, 2, '#ffffff');
    p.rect(1, -26, 2, 2, '#ffffff');
  } else {
    p.rect(-4, -27, 1, 1, K);
    p.rect(-3, -26, 3, 1, K);
    p.rect(0, -27, 1, 1, K);
    p.rect(1, -26, 3, 1, K);
    p.rect(4, -27, 1, 1, K);
  }
  // Fork and knife, up and down when it cannot wait.
  const beat = Math.max(0, Math.sin(t * 7)) * (1 - open) * 2 * (1 - glad);
  cutlery[0](p, -21, -17 - beat, -0.2);
  cutlery[1](p, 21, -17 - 2 + beat, 0.2);
  fist[n](p, -21, -14 - beat);
  fist[n](p, 21, -14 - 2 + beat);
  p.g.restore();
}

/** A thought, 72 by 52, its middle at (0, 0). */
export const cloud = inked(84, 66, 42, 33, (p) => {
  const puffs = [
    [16, 24, 13],
    [30, 16, 14],
    [48, 15, 13],
    [64, 24, 13],
    [70, 38, 11],
    [56, 48, 12],
    [38, 50, 12],
    [20, 46, 13],
    [12, 36, 10],
  ];
  for (const [x, y, r] of puffs) p.disc(x, y + 1, r, '#d0bcd4');
  for (const [x, y, r] of puffs) p.disc(x, y - 1, r, '#fff8f4');
  p.rect(16, 16, 52, 34, '#fff8f4');
});
export const heart = inked(15, 14, 7, 7, (p) =>
  map(
    p,
    1,
    1,
    [
      '..hhh...hhh..',
      '.hllhh.hhhhh.',
      'hllhhhhhhhhhd',
      'hlhhhhhhhhhhd',
      'hhhhhhhhhhhdd',
      '.hhhhhhhhhdd.',
      '..hhhhhhhdd..',
      '...hhhhhdd...',
      '....hhhdd....',
      '.....hdd.....',
      '......d......',
    ],
    { h: '#ff5a86', l: '#ffd0dc', d: '#b82a58' }
  )
);

/* --- noteboard: a choir of four, and the board they write on. ------------- */

/** Each has a colour: dark, mid, light, and a pale one. */
export const VOICES = [
  ['#8a2448', '#d84a74', '#ff86a0', '#ffd0d8'],
  ['#8a5a10', '#e0a428', '#ffd45a', '#fff4c0'],
  ['#1f6a40', '#3aa860', '#78dc88', '#d8ffd0'],
  ['#1f4c8c', '#3a84d4', '#7ac0f8', '#d8f4ff'],
] as const;
const speckle = (
  p: Pen,
  c: string,
  spots: readonly (readonly [number, number, number])[]
) => {
  for (const [x, y, r] of spots) p.ellipse(x, y, r, r * 0.8, c);
};
const singers = [
  // A bullfrog: wide, with a throat that swells.
  inked(56, 40, 28, 37, (p) =>
    p.at(28, 37, () => {
      const [dark, mid, light, pale] = VOICES[0];
      for (const side of [-1, 1]) {
        p.ellipse(side * 17, -5, 8, 6, dark);
        p.ellipse(side * 17 - 1, -6, 7, 5, mid);
        for (const d of [-5, 0, 5]) p.rect(side * 19 + d - 1, -2, 3, 2, light);
        p.disc(side * 11, -28, 7, mid);
        p.disc(side * 11 - 1, -29, 5, light);
      }
      p.ellipse(0, -14, 21, 14, dark);
      p.ellipse(-1, -15, 20, 13, mid);
      p.ellipse(-4, -20, 14, 6, light);
      p.ellipse(0, -8, 13, 7, pale);
      speckle(p, dark, [
        [-15, -17, 2],
        [14, -20, 2.6],
        [17, -13, 1.6],
        [-11, -24, 1.5],
      ]);
      p.g.clearRect(-28, 0, 56, 3);
    })
  ),
  // An octopus with a bow.
  inked(50, 44, 25, 41, (p) =>
    p.at(25, 41, () => {
      const [dark, mid, light, pale] = VOICES[1];
      for (const [x, c] of [
        [-17, dark],
        [17, dark],
        [-9, mid],
        [9, mid],
        [0, mid],
      ] as const) {
        p.disc(x * 1.15, -4, 4, c);
        p.rect(x - 3, -14, 6, 11, c);
        p.rect(x * 1.15 - 2, -4, 1, 2, pale);
        p.rect(x * 1.15 + 1, -3, 1, 2, pale);
      }
      p.ellipse(0, -23, 16, 16, dark);
      p.ellipse(-1, -24, 15, 15, mid);
      p.ellipse(-5, -31, 9, 6, light);
      p.ellipse(-7, -33, 4, 2, pale);
      speckle(p, light, [
        [9, -32, 2],
        [12, -26, 1.4],
      ]);
      p.g.clearRect(-25, 0, 50, 3);
    })
  ),
  // A plant that has learnt to sing.
  inked(48, 52, 24, 49, (p) =>
    p.at(24, 49, () => {
      const [dark, mid, light, pale] = VOICES[2];
      p.rect(-3, -20, 6, 14, dark);
      p.rect(-3, -20, 3, 14, mid);
      for (const side of [-1, 1])
        for (let i = 0; i < 14; i++) {
          const half = Math.sin((i / 14) * Math.PI) * 3.4;
          p.rect(
            side * (3 + i) - (side < 0 ? 1 : 0),
            -12 - i * 0.6 - half,
            1,
            half * 2 + 1,
            mid
          );
          p.rect(
            side * (3 + i) - (side < 0 ? 1 : 0),
            -12 - i * 0.6,
            1,
            1,
            light
          );
        }
      // The pot it stands in.
      p.rect(-11, -11, 22, 5, '#e08a5c');
      p.rect(-11, -11, 22, 1, '#ffc8a0');
      p.rect(-9, -6, 18, 6, '#c06a40');
      p.rect(5, -6, 4, 6, '#8a4428');
      p.disc(0, -32, 14, dark);
      p.disc(-1, -33, 13, mid);
      p.ellipse(-4, -40, 8, 4, light);
      p.ellipse(-6, -42, 3, 1.4, pale);
      for (const [x, y] of [
        [10, -39],
        [11, -30],
        [-11, -28],
        [4, -44],
      ])
        p.disc(x, y, 1.6, pale);
    })
  ),
  // A fat little bird.
  inked(48, 42, 24, 39, (p) =>
    p.at(24, 39, () => {
      const [dark, mid, light, pale] = VOICES[3];
      for (const x of [-6, 6]) {
        p.rect(x - 1, -5, 2, 5, '#e08a24');
        p.rect(x - 4, -2, 8, 2, '#ffb52a');
      }
      p.poly(
        [
          [12, -14],
          [23, -22],
          [22, -13],
          [14, -8],
        ],
        dark
      );
      p.ellipse(0, -19, 16, 15, dark);
      p.ellipse(-1, -20, 15, 14, mid);
      p.ellipse(-4, -27, 9, 5, light);
      p.ellipse(-1, -11, 11, 7, pale);
      for (let i = 0; i < 6; i++)
        p.rect(-8 + i * 3, -13 + (i % 2) * 3, 2, 1, light);
      for (const [x, h, b] of [
        [-3, 5, -2],
        [0, 7, 0],
        [3, 5, 3],
      ])
        for (let i = 0; i < h; i++)
          p.rect(x + (b * i) / h, -33 - i, 2, 1, i > h - 3 ? pale : light);
    })
  ),
];
/** Where the eyes and the mouth are, and how far apart the eyes. */
const FACES = [
  { eyes: 11, ey: -29, r: 5, my: -17, wide: 9 },
  { eyes: 6, ey: -26, r: 4, my: -17, wide: 5 },
  { eyes: 5, ey: -35, r: 4, my: -27, wide: 6 },
  { eyes: 7, ey: -25, r: 4, my: -19, wide: 5 },
];
const wing = inked(13, 16, 3, 3, (p) => {
  const [dark, mid, light] = VOICES[3];
  p.ellipse(6, 7, 5, 6, dark);
  p.ellipse(5, 6, 4, 5, mid);
  p.rect(3, 4, 4, 1, light);
  p.rect(4, 7, 4, 1, light);
});
/** One of the choir, standing on (x, y). `sing` is how loud, `sour` how wrong. */
export function drawSinger(
  p: Pen,
  n: number,
  x: number,
  y: number,
  {
    t,
    sing = 0,
    sour = 0,
    look = 0,
  }: { t: number; sing?: number; sour?: number; look?: number }
) {
  const [dark, , , pale] = VOICES[n];
  const { eyes, ey, r, my, wide } = FACES[n];
  const beat = Math.sin(t * 5 + n * 0.6);
  const tall = 1 + sing * 0.16 + beat * 0.022 - sour * 0.1;
  p.g.save();
  p.g.translate(
    p.snap(x + (sour ? Math.sin(t * 60) * sour * 1.5 : 0)),
    p.snap(y)
  );
  p.g.rotate(beat * 0.03 * (1 - sing));
  p.g.scale(2 - tall, tall);
  singers[n](p, 0, 0);
  if (n === 3) {
    const flap = sing * (0.9 + Math.sin(t * 30) * 0.4);
    wing(p, 9, -23, -0.2 - flap);
    p.g.save();
    p.g.scale(-1, 1);
    wing(p, 11, -23, -0.2 - flap);
    p.g.restore();
  }
  if (n === 0 && sing > 0.05) {
    // Blows up its throat.
    p.ellipse(0, -8, 11 + sing * 8, 6 + sing * 5, dark);
    p.ellipse(-1, -8, 10 + sing * 8, 5 + sing * 5, pale);
    p.ellipse(-4, -11, 4 + sing * 3, 1 + sing * 1.6, '#ffffff');
  }
  // Eyes: shut while it gives all it has.
  const shut = sing > 0.35 || sour > 0.2 || (t + n * 0.9) % 3.4 < 0.12;
  for (const side of [-1, 1]) {
    const ex = side * eyes;
    if (shut) {
      const up = sour > 0.2 ? 0 : 1;
      p.rect(ex - 3, ey + up, 2, 1, K);
      p.rect(ex - 1, ey - up, 3, 1, K);
      p.rect(ex + 2, ey + up, 1, 1, K);
      if (sour > 0.2) p.rect(ex - 1, ey + 2, 3, 1, K);
    } else {
      p.disc(ex, ey, r, K);
      p.disc(ex, ey, r - 1, '#ffffff');
      p.disc(ex + look * 1.4, ey, 2, K);
      p.rect(ex + look * 1.4 - 1, ey - 2, 1, 1, '#ffffff');
    }
  }
  if (n === 3) {
    // A beak opens instead.
    const gape = sing * 6;
    p.poly(
      [
        [-6, my],
        [6, my],
        [0, my - 5 - gape * 0.5],
      ],
      K
    );
    p.ellipse(0, my + gape * 0.3, 5, 1 + gape * 0.7, K);
    p.ellipse(0, my + gape * 0.3, 4, gape * 0.6, '#a8304e');
    p.poly(
      [
        [-5, my],
        [5, my],
        [0, my - 4 - gape * 0.5],
      ],
      '#ffb52a'
    );
    p.rect(-3, my + gape * 0.9, 6, 2, '#e08a24');
  } else if (sing > 0.08) {
    const w = wide * (0.55 + sing * 0.45);
    const h = 2 + sing * 5.5;
    p.ellipse(0, my, w + 1, h + 1, K);
    p.ellipse(0, my, w, h, '#5a1430');
    p.ellipse(0, my + h * 0.5, w * 0.6, h * 0.4, '#f07a8e');
  } else {
    for (let i = -wide; i < wide; i++)
      p.rect(
        i,
        my + (sour ? -1 : 1) * Math.round(2 * (1 - (i / wide) ** 2)),
        1,
        1,
        K
      );
  }
  for (const side of [-1, 1])
    p.rect(side * (eyes + 3) - 1, ey + r + 2, 3, 1, '#ff9a8a');
  p.g.restore();
}

/** What each of them stands on, with its arrow: 44 wide, 24 high. */
const stands = VOICES.map(([dark, mid, light, pale], n) =>
  inked(48, 28, 24, 2, (p) => {
    p.round(2, 2, 44, 5, 1, '#c08a50');
    p.rect(4, 2, 38, 1, '#f6d8a0');
    p.rect(3, 6, 42, 1, '#75492a');
    p.rect(5, 7, 38, 19, mid);
    p.rect(5, 7, 38, 2, dark);
    p.rect(6, 9, 2, 17, light);
    p.rect(38, 9, 5, 17, dark);
    for (const x of [9, 35]) {
      p.rect(x, 9, 2, 17, '#ffcf50');
      p.rect(x, 9, 1, 17, '#fff4c0');
    }
    // The arrow, cut out of the front.
    p.disc(23.5, 16.5, 8, dark);
    p.disc(23.5, 16.5, 7, pale);
    const rows = [
      [
        '...k...',
        '..kk...',
        '.kkkkkk',
        'kkkkkkk',
        '.kkkkkk',
        '..kk...',
        '...k...',
      ],
      [
        '...k...',
        '..kkk..',
        '.kkkkk.',
        'kkkkkkk',
        '..kkk..',
        '..kkk..',
        '..kkk..',
      ],
      [
        '..kkk..',
        '..kkk..',
        '..kkk..',
        'kkkkkkk',
        '.kkkkk.',
        '..kkk..',
        '...k...',
      ],
      [
        '...k...',
        '...kk..',
        'kkkkkk.',
        'kkkkkkk',
        'kkkkkk.',
        '...kk..',
        '...k...',
      ],
    ][n];
    map(p, 20, 13, rows, { k: dark });
  })
);
export const drawStand = (
  p: Pen,
  n: number,
  x: number,
  y: number,
  push: number
) => stands[n](p, x, y + push * 2, 0, 1 + push * 0.04, 1 - push * 0.06);
const musics = VOICES.map(([, mid, light]) =>
  inked(16, 18, 6, 13, (p) => {
    p.ellipse(5, 13, 4, 3, light);
    p.rect(3, 14, 5, 1, mid);
    p.rect(8, 3, 2, 11, light);
    p.rect(8, 2, 6, 3, light);
    p.rect(12, 4, 2, 4, mid);
    p.rect(8, 2, 5, 1, '#ffffff');
  })
);
export const drawNote = (
  p: Pen,
  n: number,
  x: number,
  y: number,
  turn = 0,
  size = 1
) => musics[n](p, x, y, turn, size);

/** Cork in a frame, on two ropes. */
export const cork = inked(204, 56, 102, 4, (p) => {
  p.round(1, 4, 202, 50, 3, '#8a5a34');
  p.rect(3, 4, 198, 2, '#dba566');
  p.rect(3, 51, 198, 2, '#5c3823');
  p.rect(1, 7, 2, 44, '#b57a42');
  p.rect(6, 9, 192, 40, K);
  p.rect(7, 10, 190, 38, '#c8965c');
  for (let i = 0; i < 420; i++)
    p.rect(
      8 + hash(i, 1) * 186,
      11 + hash(i, 2) * 35,
      1 + (i % 2),
      1,
      ['#a87440', '#e0b47c', '#b8834c'][i % 3]
    );
  p.rect(7, 10, 190, 2, '#8a5e34');
  for (const x of [4, 198])
    for (const y of [7, 49]) p.rect(x, y, 2, 2, '#ffcf50');
});
/** A slip of paper of one voice; the last one is still blank. */
const slips = [
  ...VOICES,
  ['#8a8098', '#d8d0dc', '#f4f0f4', '#ffffff'] as const,
].map(([dark, mid, light, pale], n) =>
  inked(23, 25, 11.5, 4, (p) => {
    p.rect(1, 3, 20, 19, n === 4 ? mid : light);
    p.rect(1, 3, 20, 2, pale);
    p.rect(1, 20, 14, 2, mid);
    // Its corner curls.
    p.rect(15, 18, 6, 4, dark);
    p.rect(15, 18, 5, 3, pale);
    p.g.clearRect(20, 21, 2, 2);
    if (n === 4) {
      p.rect(8, 8, 5, 2, dark);
      p.rect(12, 9, 2, 3, dark);
      p.rect(10, 11, 2, 3, dark);
      p.rect(10, 16, 2, 2, dark);
    } else {
      p.ellipse(9, 16, 3, 2, dark);
      p.rect(11, 8, 1, 8, dark);
      p.rect(11, 7, 4, 2, dark);
    }
    p.disc(11, 3, 2.4, '#d8343c');
    p.rect(10, 2, 1, 1, '#ffd0c8');
  })
);
export const drawSlip = (
  p: Pen,
  n: number,
  x: number,
  y: number,
  turn = 0,
  sx = 1
) => slips[n](p, x, y, turn, sx, 1);
export const baton = inked(20, 6, 3, 3, (p) => {
  p.rect(1, 2, 5, 3, '#d8343c');
  p.rect(1, 2, 4, 1, '#ff9a90');
  p.rect(6, 3, 12, 1, '#fff4dc');
});
/** For whoever conducts. */
export const podium = inked(34, 12, 17, 10, (p) => {
  p.rect(2, 1, 30, 4, '#8a2448');
  p.rect(2, 1, 30, 1, '#ff86a0');
  p.rect(4, 5, 26, 5, '#8a5a34');
  p.rect(4, 5, 26, 1, '#5c3823');
  p.rect(5, 7, 24, 1, '#c08a50');
  for (const x of [6, 27]) p.rect(x, 2, 2, 2, '#ffcf50');
});

/* --- statpixel: a floor over nothing. ------------------------------------- */

/** One block, seen from above and in front: 24 wide, 14 deep, 13 high. */
const blockArt = (top: string, seed: number) =>
  art(24, 28, 12, 7, (p) => {
    const front = mix(top, -0.42);
    p.rect(0, 0, 24, 28, K);
    p.rect(1, 1, 22, 13, top);
    p.rect(1, 15, 22, 12, front);
    p.rect(1, 1, 22, 1, mix(top, 0.6));
    p.rect(1, 1, 1, 13, mix(top, 0.42));
    p.rect(22, 2, 1, 12, mix(top, -0.18));
    p.rect(1, 13, 22, 1, mix(top, -0.22));
    p.rect(1, 15, 22, 1, mix(top, 0.1));
    p.rect(1, 25, 22, 2, mix(top, -0.62));
    p.rect(1, 16, 1, 9, mix(top, -0.25));
    // Coarse grain, the size of a pixel over there.
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 9; x++) {
        const n = hash(x, y, seed);
        if (n > 0.55) continue;
        p.rect(3 + x * 2, 3 + y * 2, 2, 2, mix(top, n < 0.26 ? 0.2 : -0.12));
      }
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 9; x++) {
        const n = hash(x, y, seed + 9);
        if (n < 0.5)
          p.rect(
            3 + x * 2,
            17 + y * 2,
            2,
            2,
            mix(top, n < 0.25 ? -0.3 : -0.52)
          );
      }
  });
const SAND = ['#ecc880', '#dcae62', '#e8a45a', '#cf8a48'];
/** Four of plain ground, and one that is about to go. */
const blocks = [...SAND.map(blockArt), blockArt('#e8604a', 7)];
const cracks = [0, 1].map((n) =>
  art(24, 14, 12, 7, (p) => {
    p.line(4, 3, 9, 7, K);
    p.line(9, 7, 8, 11, K);
    p.line(9, 7, 15, 5, K);
    if (n) {
      p.line(15, 5, 20, 8, K);
      p.line(15, 5, 17, 2, K);
      p.line(8, 11, 13, 12, K);
      p.rect(10, 8, 2, 1, '#fff0a0');
      p.rect(15, 6, 2, 1, '#fff0a0');
    }
  })
);
/** `worn` goes from 0 to 1 while it gives way. */
export function drawBlock(
  p: Pen,
  kind: number,
  x: number,
  y: number,
  worn: number,
  size = 1
) {
  const hot = worn > 0.45 && Math.floor(worn * 14) % 2 === 0;
  blocks[hot ? 4 : kind % 4](p, x, y, 0, size);
  if (worn > 0.05) cracks[worn > 0.5 ? 1 : 0](p, x, y, 0, size);
}
/** Land that floats by, far away: grass, earth, a tree or a tower. */
export const isles = [0, 1, 2].map((n) =>
  art(110, 96, 55, 48, (p) => {
    const [grass, light, soil, dark] = [
      ['#4a6a8c', '#6a90ac', '#4c4672', '#38345c'],
      ['#3e5480', '#5a76a0', '#443e6a', '#322e56'],
      ['#58789a', '#80a8c0', '#565080', '#3e3a66'],
    ][n];
    const wide = [46, 34, 28][n];
    for (let x = -wide; x < wide; x += 4) {
      const deep =
        8 + (1 - (x / wide) ** 2) * 26 + Math.floor(hash(x, n) * 4) * 4 - 4;
      const step = Math.round(deep / 4) * 4;
      p.rect(55 + x, 52, 4, step, soil);
      p.rect(55 + x, 52 + step - 8, 4, 8, dark);
      if (hash(x, n, 4) > 0.5) p.rect(55 + x, 56, 4, 4, dark);
      p.rect(55 + x, 48, 4, 6, grass);
      p.rect(55 + x, 48, 4, 2, light);
      if (hash(x, n, 2) > 0.5) p.rect(55 + x, 54, 4, 2, grass);
    }
    if (n === 1) {
      // A tower with a flag.
      p.rect(47, 20, 16, 28, dark);
      p.rect(47, 20, 4, 28, soil);
      for (const x of [45, 53, 61]) p.rect(x, 16, 4, 5, soil);
      p.rect(53, 28, 4, 6, '#ffd98a');
      p.rect(55, 2, 1, 14, light);
      p.rect(56, 3, 9, 5, '#d8804a');
      return;
    }
    for (const x of n ? [44] : [32, 68]) {
      p.rect(x, 32, 4, 16, dark);
      p.rect(x - 8, 20, 20, 12, grass);
      p.rect(x - 4, 14, 12, 8, grass);
      p.rect(x - 8, 20, 8, 4, light);
      p.rect(x - 4, 14, 8, 3, light);
    }
  })
);

/* --- name-index: letters on legs, a sign, and somebody with a stamp. ------ */

const INKS = [
  '#f07a5c',
  '#ffc93d',
  '#6ac86a',
  '#5cb4f0',
  '#c08af0',
  '#ff9ac0',
  '#f4f0e4',
];
/** A block with a face where its letter is, 22 wide. */
const letterBlocks = INKS.map((c) =>
  inked(26, 26, 13, 24, (p) => {
    p.round(1, 1, 24, 23, 3, c);
    p.rect(3, 1, 20, 2, mix(c, 0.55));
    p.rect(1, 4, 2, 16, mix(c, 0.35));
    p.rect(22, 4, 3, 18, mix(c, -0.25));
    p.rect(3, 20, 21, 4, mix(c, -0.38));
    p.round(4, 4, 17, 15, 2, mix(c, 0.72));
    p.rect(5, 4, 15, 1, mix(c, -0.2));
    for (const [x, y] of [
      [2, 2],
      [23, 2],
      [2, 22],
      [23, 22],
    ])
      p.rect(x, y, 1, 1, mix(c, -0.5));
  })
);
const shoes = INKS.map((c) =>
  inked(11, 7, 4, 6, (p) => {
    p.round(1, 1, 8, 5, 2, mix(c, -0.3));
    p.rect(2, 1, 5, 1, mix(c, 0.3));
    p.rect(1, 5, 9, 1, mix(c, -0.6));
  })
);
/**
 * One letter, its shoes on (x, y). `walk` moves the legs, `flat` squashes it,
 * `cross` is how angry it is.
 */
export function drawLetter(
  p: Pen,
  c: string,
  kind: number,
  x: number,
  y: number,
  {
    walk = 0,
    flat = 0,
    cross = 0,
    turn = 0,
    size = 1,
    feet = true,
    way = 1,
  }: {
    walk?: number;
    flat?: number;
    cross?: number;
    turn?: number;
    size?: number;
    feet?: boolean;
    way?: number;
  }
) {
  const n = kind % INKS.length;
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(turn);
  p.g.scale(size, size);
  const bob = feet ? Math.abs(Math.sin(walk)) * 1.5 : 0;
  if (feet) {
    p.g.save();
    p.g.scale(way, 1);
    for (const [i, side] of [-1, 1].entries()) {
      const a = walk + i * Math.PI;
      const up = Math.max(0, Math.sin(a)) * 2.5;
      const at = side * 5 + Math.cos(a) * 2;
      p.rect(at - 1, -6 - up, 2, 4, K);
      shoes[n](p, at, -up);
    }
    p.g.restore();
  }
  p.g.translate(0, feet ? -4 - bob : 0);
  p.g.rotate(feet ? Math.sin(walk) * 0.06 : 0);
  p.g.scale(1 + flat * 0.35, 1 - flat * 0.5);
  letterBlocks[n](p, 0, 0);
  p.head(c, 0.5, -18, cross > 0.1 ? '#a81c2c' : '#2a1c30', { align: 'center' });
  if (cross > 0.1) {
    // Steam comes out of its ears.
    for (const side of [-1, 1]) {
      const u = (cross * 3) % 1;
      p.disc(
        side * (14 + (1 - u) * 6),
        -20 - (1 - u) * 4,
        1 + u * 2,
        '#ffffff'
      );
    }
  }
  p.g.restore();
}
/** The sign for `n` letters, 14 to either side of each; hangs by its top. */
const signs = new Map<number, ReturnType<typeof art>>();
export const drawSign = (
  p: Pen,
  n: number,
  x: number,
  y: number,
  turn: number
) => {
  let sign = signs.get(n);
  if (!sign) {
    const wide = n * 28 + 22;
    sign = inked(wide + 2, 48, wide / 2 + 1, 4, (q) => {
      q.round(1, 3, wide, 42, 4, '#9a6238');
      q.rect(4, 3, wide - 6, 2, '#e8b878');
      q.rect(4, 42, wide - 6, 3, '#5c3823');
      for (let i = 0; i < 6; i++)
        q.rect(
          8 + hash(i, n) * (wide - 40),
          7 + i * 6.5,
          22,
          1,
          i % 2 ? '#7a4a2a' : '#b87a48'
        );
      q.round(6, 8, wide - 10, 32, 2, '#5c3823');
      q.rect(8, 9, wide - 14, 30, '#3a2232');
      q.rect(8, 9, wide - 14, 2, '#24141f');
      for (let i = 0; i < n; i++) {
        const at = wide / 2 + 1 + (i - (n - 1) / 2) * 28;
        q.rect(at - 12, 12, 24, 25, '#54344a');
        q.rect(at - 12, 12, 24, 2, '#2a1826');
        q.rect(at - 12, 36, 24, 1, '#7a5068');
      }
      for (const ox of [3, wide - 4])
        for (const oy of [6, 40]) {
          q.rect(ox, oy, 3, 3, '#ffcf50');
          q.rect(ox, oy, 1, 1, '#fff4c0');
        }
    });
    signs.set(n, sign);
  }
  sign(p, x, y, turn);
};
/** A stamp as big as a door; its face is at (0, 0). */
export const stamp = inked(118, 74, 59, 72, (p) => {
  p.rect(50, 1, 18, 40, '#8a4a2c');
  p.rect(50, 1, 5, 40, '#d8905c');
  p.rect(63, 1, 5, 40, '#5c2c1c');
  for (const y of [8, 20]) {
    p.rect(48, y, 22, 4, '#ffcf50');
    p.rect(48, y, 22, 1, '#fff4c0');
    p.rect(48, y + 3, 22, 1, '#a87a20');
  }
  for (let y = 0; y < 14; y++) {
    const half = 10 + (y / 13) ** 2 * 38;
    p.rect(59 - half, 34 + y, half * 2, 1, '#a85c34');
    p.rect(59 - half, 34 + y, half * 0.6, 1, '#e8a06a');
    p.rect(59 + half * 0.5, 34 + y, half * 0.5, 1, '#6e3420');
  }
  p.round(3, 47, 112, 15, 3, '#a85c34');
  p.rect(6, 47, 104, 2, '#f0b888');
  p.rect(4, 58, 110, 4, '#6e3420');
  for (let i = 0; i < 7; i++)
    p.rect(10 + i * 15, 52 + (i % 3), 9, 1, '#7a4024');
  p.rect(7, 62, 104, 10, '#c42a3a');
  p.rect(7, 62, 104, 2, '#ff8a8a');
  p.rect(7, 69, 104, 3, '#7a1428');
  for (let x = 12; x < 108; x += 8) p.rect(x, 66, 4, 6, '#7a1428');
});
/** What it leaves behind. */
export const stamped = art(116, 34, 58, 17, (p) => {
  const red = '#ff4a54';
  p.rect(2, 2, 112, 3, red);
  p.rect(2, 29, 112, 3, red);
  p.rect(2, 2, 3, 30, red);
  p.rect(111, 2, 3, 30, red);
  p.head('TAKEN', 58, 8, red, { align: 'center', scale: 2 });
  // Not everywhere had ink on it.
  for (let i = 0; i < 90; i++)
    p.g.clearRect(
      Math.floor(hash(i, 1) * 116),
      Math.floor(hash(i, 2) * 34),
      2,
      1
    );
});
export const shelf = inked(168, 14, 84, 2, (p) => {
  p.rect(1, 1, 166, 7, '#b87a48');
  p.rect(1, 1, 166, 2, '#f0c890');
  p.rect(1, 7, 166, 2, '#75492a');
  for (let x = 5; x < 160; x += 27) {
    p.rect(x, 4, 16, 1, '#8a5a34');
    p.rect(x + 21, 1, 1, 7, '#75492a');
  }
  for (const x of [16, 146]) {
    p.rect(x, 1, 7, 12, '#ffcf50');
    p.rect(x, 1, 2, 12, '#fff4c0');
    p.rect(x + 5, 1, 2, 12, '#a87a20');
  }
});

/* --- baerscript: pillars that carry a number. ----------------------------- */

const STONE = ['#7a4a24', '#a8703a', '#cc9850', '#e8bc70', '#fbe0a0'] as const;
/** Small pictures, five wide and seven high, as they carved them. */
const CARVED = [
  ['.kkk.', 'k...k', 'k.k.k', '.kkk.', '..k..', '.kkk.', '..k..'],
  ['..k..', '.kkk.', 'kk.kk', '..k..', '..k..', '..k..', '.kkk.'],
  ['k...k', 'kk.kk', '.kkk.', '.....', 'kkkkk', '.....', 'kkkkk'],
  ['.kk..', 'kkkk.', '.kkkk', '.kkk.', '.k.k.', '.k.k.', 'kk.kk'],
  ['..k..', '.k.k.', 'k...k', 'k.k.k', 'k...k', '.k.k.', '..k..'],
];
const PILLAR = 190;
/** A pillar with its capital, `wide` across; the top is at y 0. */
const pillarArt = (wide: number, seed: number, golden = false) =>
  inked(wide + 14, PILLAR, wide / 2 + 7, 1, (p) => {
    const mid = wide / 2 + 7;
    const [deep, dark, base, lit, top] = golden
      ? ['#8a4c10', '#c87a1c', '#f0b030', '#ffd860', '#fff4b0']
      : STONE;
    // The shaft: round, so its light runs across it.
    const half = wide / 2 - 5;
    for (let x = -Math.round(half); x < half; x++) {
      const u = x / half;
      const flute = ((x % 8) + 8) % 8 < 2;
      const n =
        u < -0.72
          ? base
          : u < -0.2
            ? lit
            : u < 0.35
              ? base
              : u < 0.75
                ? dark
                : deep;
      p.rect(mid + x, 24, 1, PILLAR - 24, n);
      if (flute) p.rect(mid + x, 34, 1, PILLAR - 34, u < 0.35 ? dark : deep);
      if (((x % 8) + 8) % 8 === 2)
        p.rect(mid + x, 34, 1, PILLAR - 34, u < 0.3 ? top : base);
    }
    // Rings, and a painted band between them.
    for (const y of [27, 58, 104, 150]) {
      p.rect(mid - half - 1, y, half * 2 + 2, 4, base);
      p.rect(mid - half - 1, y, half * 1.4, 1, top);
      p.rect(mid - half - 1, y + 3, half * 2 + 2, 1, deep);
    }
    p.rect(mid - half, 36, half * 2, 17, base);
    p.rect(mid - half, 36, half, 17, lit);
    p.rect(mid - half, 35, half * 2, 1, deep);
    p.rect(mid - half, 53, half * 2, 1, deep);
    for (let i = 0, x = mid - half + 5; x < mid + half - 6; i++, x += 10) {
      const c = ['#b03c30', '#2a7a88', '#8a4c10'][
        Math.floor(hash(i, seed) * 3)
      ];
      map(p, x, 41, CARVED[Math.floor(hash(i, seed, 2) * 5)], { k: c });
    }
    // The capital opens like a flower.
    for (let y = 0; y < 13; y++) {
      const w = half + 1 + ((12 - y) / 12) ** 1.6 * 6;
      p.rect(mid - w, 14 + y, w * 2, 1, base);
      p.rect(mid - w, 14 + y, w * 0.8, 1, lit);
      p.rect(mid + w * 0.55, 14 + y, w * 0.45, 1, dark);
    }
    for (let i = 0; i < wide / 6; i++) {
      const x = mid - half + 2 + i * 6;
      p.rect(x, 17, 2, 8, i % 2 ? '#2a7a88' : '#b03c30');
      p.rect(x + 2, 17, 1, 8, top);
    }
    // The slab he runs on, for the number.
    p.rect(1, 1, wide + 12, 15, base);
    p.rect(1, 1, wide + 12, 2, top);
    p.rect(1, 3, 2, 11, lit);
    p.rect(wide + 10, 3, 3, 12, dark);
    p.rect(1, 14, wide + 12, 2, deep);
    for (let i = 0; i < wide / 5; i++)
      p.rect(
        4 + hash(i, seed, 5) * (wide + 2),
        4 + hash(i, seed, 6) * 9,
        2,
        1,
        i % 2 ? lit : dark
      );
    if (!golden) {
      // Bits are missing here and there.
      p.g.clearRect(0, 0, 3 + (seed % 3), 2);
      p.g.clearRect(wide + 9, 14, 5, 3);
      p.line(mid - half + 5, 62, mid - half + 11, 74, deep);
      p.line(mid - half + 11, 74, mid - half + 8, 84, deep);
    }
  });
export const WIDTHS = [48, 56, 64] as const;
const pillars = WIDTHS.map((wide) => [
  pillarArt(wide, wide),
  pillarArt(wide, wide + 1),
  pillarArt(wide, wide, true),
]);
/** `size` counts from the smallest. */
export const drawPillar = (
  p: Pen,
  size: number,
  kind: number,
  golden: boolean,
  x: number,
  y: number,
  turn: number
) => pillars[size][golden ? 2 : kind % 2](p, x, y, turn);
/** Where the run starts: a long terrace. */
export const terrace = inked(424, 190, 212, 1, (p) => {
  const [deep, dark, base, lit, top] = STONE;
  p.rect(6, 14, 412, 176, base);
  for (let y = 0; y < 11; y++)
    for (let x = -1; x < 18; x++) {
      const at = 6 + x * 25 + (y % 2) * 12;
      const [l, r] = [Math.max(6, at), Math.min(418, at + 24)];
      if (r <= l) continue;
      const n = hash(x, y, 8);
      p.rect(
        l,
        18 + y * 16,
        r - l,
        15,
        n > 0.6 ? lit : n > 0.25 ? base : '#d8a860'
      );
      p.rect(l, 18 + y * 16, r - l, 1, top);
      p.rect(l, 32 + y * 16, r - l, 1, dark);
      p.rect(r, 18 + y * 16, 1, 15, dark);
    }
  for (let x = 12; x < 410; x += 14)
    map(p, x, 22, CARVED[Math.floor(hash(x, 4) * 5)], {
      k: x % 4 ? '#a8703a' : '#b03c30',
    });
  p.rect(1, 1, 422, 15, base);
  p.rect(1, 1, 422, 2, top);
  p.rect(1, 14, 422, 2, deep);
  p.rect(420, 3, 3, 11, dark);
  for (let i = 0; i < 80; i++)
    p.rect(4 + hash(i, 5) * 414, 4 + hash(i, 6) * 9, 3, 1, i % 2 ? lit : dark);
});
export const palm = inked(58, 74, 29, 72, (p) => {
  for (let i = 0; i < 50; i++) {
    const x = 29 + Math.sin(i / 24) * 5;
    p.rect(x - 3, 71 - i, 6, 1, i % 6 < 2 ? '#6e3e20' : '#a8683a');
    p.rect(x - 3, 71 - i, 2, 1, i % 6 < 2 ? '#8a5228' : '#d08c4c');
  }
  for (const [ex, ey] of [
    [-25, 14],
    [-22, -4],
    [-8, -16],
    [9, -16],
    [21, -4],
    [23, 15],
  ])
    for (let i = 0; i < 26; i++) {
      const u = i / 26;
      const x = 33 + ex * u;
      const y = 21 + ey * u - Math.sin(u * Math.PI) * 8;
      const long = Math.sin(u * Math.PI) * 6 + 2;
      p.rect(x, y, 1, long, i % 3 ? '#5a8a34' : '#3f6a2c');
      p.rect(x, y, 1, 2, '#a8c850');
    }
  for (const x of [28, 34]) p.disc(x, 24, 3, '#8a4c20');
});

/* --- stock-predict: the bull, and the city it runs past. ------------------ */

const GOLD = ['#8a4c10', '#c87a1c', '#f0ac2c', '#ffd458', '#fff4b0'] as const;
/** Body with no legs, 44 wide; stands on y 0. It looks to the right. */
const bullBody = inked(56, 40, 24, 38, (p) =>
  p.at(24, 38, () => {
    const [deep, dark, base, lit, top] = GOLD;
    p.ellipse(-8, -19, 13, 10, dark);
    p.ellipse(-8, -20, 13, 9, base);
    p.ellipse(8, -21, 13, 13, dark);
    p.ellipse(8, -22, 13, 12, base);
    // Muscles, and light along the back.
    p.ellipse(5, -28, 10, 5, lit);
    p.ellipse(4, -31, 6, 2, top);
    p.ellipse(-11, -25, 8, 3, lit);
    p.ellipse(-12, -27, 5, 1.4, top);
    p.ellipse(11, -15, 6, 5, lit);
    p.ellipse(-14, -16, 5, 5, lit);
    p.ellipse(-3, -12, 8, 2, deep);
    for (const [x, y] of [
      [0, -19],
      [1, -16],
      [-1, -22],
    ])
      p.rect(x, y, 1, 3, dark);
    // Its curls.
    for (let i = 0; i < 12; i++) {
      const [x, y] = [8 + hash(i, 1) * 9, -34 + hash(i, 2) * 12];
      p.rect(x, y, 3, 2, deep);
      p.rect(x, y, 2, 1, dark);
    }
  })
);
const bullHead = inked(30, 30, 9, 15, (p) => {
  const [deep, dark, base, lit, top] = GOLD;
  p.ellipse(10, 15, 8, 8, dark);
  p.ellipse(10, 14, 8, 7, base);
  p.ellipse(16, 20, 7, 5, dark);
  p.ellipse(16, 19, 6, 4, lit);
  p.ellipse(9, 11, 5, 3, lit);
  p.rect(20, 18, 2, 2, deep);
  p.rect(14, 23, 7, 1, deep);
  // Horns, ears, a ring in the nose.
  for (let i = 0; i < 9; i++) {
    const w = 4 - i * 0.35;
    p.rect(
      13 + i * 0.8 - (i > 5 ? (i - 5) * 1.4 : 0),
      8 - i,
      w,
      1,
      i > 5 ? '#ffffff' : '#ece0d0'
    );
    p.rect(
      5 - i * 0.5 + (i > 5 ? (i - 5) * 1.2 : 0),
      8 - i,
      w - 0.5,
      1,
      '#c8b8a8'
    );
  }
  p.poly(
    [
      [6, 11],
      [-1, 8],
      [1, 13],
      [6, 15],
    ],
    dark
  );
  p.rect(1, 10, 4, 2, '#e87a6a');
  p.rect(12, 13, 4, 4, K);
  p.rect(13, 13, 2, 2, '#ffffff');
  p.rect(11, 11, 6, 1, deep);
  p.rect(6, 8, 7, 2, deep);
  p.rect(7, 7, 4, 1, top);
  p.rect(21, 22, 1, 3, '#d8e4f0');
  p.rect(18, 25, 3, 1, '#d8e4f0');
});
const bullLeg = inked(12, 18, 5, 2, (p) => {
  const [deep, dark, base, lit] = GOLD;
  p.rect(2, 1, 7, 7, base);
  p.rect(2, 1, 2, 7, lit);
  p.rect(3, 8, 5, 5, dark);
  p.rect(3, 8, 2, 5, base);
  p.rect(2, 13, 7, 4, K);
  p.rect(3, 13, 3, 2, deep);
});
/** Gallops on (x, y); `run` is how far it has come, `rear` puts it upright. */
export function drawBull(
  p: Pen,
  x: number,
  y: number,
  turn: number,
  { run, rear = 0, cross = 0 }: { run: number; rear?: number; cross?: number }
) {
  const a = run * 0.16;
  const hop = Math.max(0, Math.sin(a * 2)) * 2.5;
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(turn);
  // Rears up around its hind legs.
  p.g.translate(-12, 0);
  p.g.rotate(-rear * 0.7);
  p.g.translate(12, -hop);
  const kick = Math.sin(a * 2) * 0.09;
  p.g.rotate(kick * (1 - rear));
  const step = (n: number) => Math.sin(a * 2 + n) * 0.75 * (1 - rear);
  bullLeg(p, -10, -14, step(0.5));
  bullLeg(p, 13, -14, step(3.4) - rear * (0.8 + Math.sin(run * 0.5) * 0.4));
  // The tail flies behind it.
  for (let i = 0; i < 12; i++) {
    const q = Math.sin(a * 2 - i * 0.4) * i * 0.35;
    p.rect(-21 - i, -25 + q - i * 0.2, 2, 4, K);
    p.rect(-21 - i, -24 + q - i * 0.2, 2, 2, i > 8 ? GOLD[0] : GOLD[2]);
  }
  p.disc(-34, -26 + Math.sin(a * 2 - 4.8) * 4, 3, K);
  p.disc(-34, -26 + Math.sin(a * 2 - 4.8) * 4, 2, GOLD[1]);
  bullBody(p, 0, 0);
  bullLeg(p, -15, -13, step(0));
  bullLeg(p, 8, -13, step(2.9) - rear * (0.5 + Math.sin(run * 0.5 + 1) * 0.4));
  bullHead(p, 20, -27, Math.sin(a * 2 + 1) * 0.1 + cross * 0.35);
  // Steam from its nose.
  const u = (run / 46) % 1;
  if (u < 0.4)
    p.disc(
      34 + u * 16,
      -22 - u * 6,
      1 + u * 5,
      `rgba(255,255,255,${0.8 - u * 2})`
    );
  p.g.restore();
}
/** A coin, thin and thick again. */
export const flags = ['#5ee08a', '#ff6a5c'].map((c) =>
  inked(20, 26, 3, 24, (p) => {
    p.rect(2, 1, 2, 24, '#c08a50');
    p.rect(2, 1, 1, 24, '#f6d8a0');
    p.rect(4, 2, 13, 10, c);
    p.rect(4, 2, 13, 2, mix(c, 0.5));
    p.rect(4, 10, 11, 2, mix(c, -0.35));
    p.g.clearRect(15, 6, 3, 2);
    p.head('$', 10, 2, mix(c, -0.6), { align: 'center' });
  })
);
export const trapeze = inked(28, 9, 14, 4, (p) => {
  p.rect(2, 3, 24, 3, '#c08a50');
  p.rect(2, 3, 24, 1, '#f6d8a0');
  for (const x of [3, 22]) {
    p.rect(x, 1, 3, 7, '#d8343c');
    p.rect(x, 1, 1, 7, '#ff9a90');
  }
});

/* --- ira: solids that are lit, a gate, and the ship. ---------------------- */

type Spot = readonly [number, number, number];
interface Solid {
  points: readonly Spot[];
  faces: readonly (readonly number[])[];
}
const square = (r: number, y: number): Spot[] => [
  [-r, y, -r],
  [r, y, -r],
  [r, y, r],
  [-r, y, r],
];
const sides = [
  [0, 1, 2, 3],
  [7, 6, 5, 4],
  [1, 0, 4, 5],
  [2, 1, 5, 6],
  [3, 2, 6, 7],
  [0, 3, 7, 4],
];
const SOLIDS: readonly Solid[] = [
  // What the camera sees is one of these: a frustum.
  { points: [...square(0.55, -0.8), ...square(1.05, 0.75)], faces: sides },
  {
    points: [...square(0.78, 0), [0, -1.25, 0], [0, 1.25, 0]],
    faces: [
      [1, 0, 4],
      [2, 1, 4],
      [3, 2, 4],
      [0, 3, 4],
      [0, 1, 5],
      [1, 2, 5],
      [2, 3, 5],
      [3, 0, 5],
    ],
  },
  { points: [...square(0.82, -0.82), ...square(0.82, 0.82)], faces: sides },
];
const GLOW = [
  ['#5a1440', '#a82862', '#e84a7a', '#ff8a9a', '#ffd8d0'],
  ['#2c1c6a', '#5638b0', '#8a5ce8', '#b894ff', '#ecdcff'],
  ['#0e4a5c', '#1a7f90', '#2cb8b4', '#6ce8cc', '#dcfff0'],
] as const;
/** Turns by `a` and leans by `b`; `r` is its size on the screen. */
export function drawSolid(
  p: Pen,
  kind: number,
  x: number,
  y: number,
  r: number,
  a: number,
  b: number
) {
  const { points, faces } = SOLIDS[kind % 3];
  const c = GLOW[kind % 3];
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  const at = points.map(([px, py, pz]) => {
    const [qx, qz] = [px * ca + pz * sa, pz * ca - px * sa];
    const [qy, z] = [py * cb - qz * sb, qz * cb + py * sb];
    // What is nearer is bigger.
    const near = r / (1 + z * 0.16);
    return [qx * near, qy * near] as const;
  });
  // Its line around: the same faces, a little larger.
  const seen: { q: (readonly [number, number])[]; lit: number }[] = [];
  for (const face of faces) {
    const q = face.map((i) => at[i]);
    const [ux, uy] = [q[1][0] - q[0][0], q[1][1] - q[0][1]];
    const [vx, vy] = [q[2][0] - q[0][0], q[2][1] - q[0][1]];
    if (ux * vy - uy * vx >= 0) continue;
    const mx = q.reduce((sum, [k]) => sum + k, 0) / q.length;
    const my = q.reduce((sum, [, k]) => sum + k, 0) / q.length;
    seen.push({ q, lit: (-mx * 0.6 - my) / r });
  }
  const line = 1 + 1.2 / Math.max(2, r);
  for (const { q } of seen)
    p.poly(
      q.map(([k, l]) => [x + k * line, y + l * line] as const),
      K
    );
  for (const { q, lit } of seen) {
    const n = lit > 0.42 ? 3 : lit > 0.05 ? 2 : lit > -0.35 ? 1 : 0;
    p.poly(
      q.map(([k, l]) => [x + k, y + l] as const),
      c[n]
    );
    if (r < 5) continue;
    // Something shines inside.
    const [mx, my] = [
      q.reduce((m, [k]) => m + k, 0) / q.length,
      q.reduce((m, [, l]) => m + l, 0) / q.length,
    ];
    p.poly(
      q.map(
        ([k, l]) => [x + mx + (k - mx) * 0.5, y + my + (l - my) * 0.5] as const
      ),
      c[n + 1]
    );
    p.line(x + q[0][0], y + q[0][1], x + q[1][0], y + q[1][1], c[4]);
  }
}
/** A splinter of one of them. */
export function drawShard(
  p: Pen,
  kind: number,
  x: number,
  y: number,
  r: number,
  a: number
) {
  const c = GLOW[kind % 3];
  const at = (turn: number, far: number) =>
    [x + Math.cos(a + turn) * far, y + Math.sin(a * 1.3 + turn) * far] as const;
  p.poly([at(0, r + 1), at(2.2, r + 1), at(4, r * 0.7 + 1)], K);
  p.poly([at(0, r), at(2.2, r), at(4, r * 0.7)], Math.sin(a) > 0 ? c[3] : c[1]);
}
/** The ship from behind, 62 wide. */
export const jet = inked(66, 36, 33, 19, (p) =>
  p.at(33, 19, () => {
    for (const side of [-1, 1]) {
      const wing = (points: [number, number][], c: string) =>
        p.poly(
          points.map(([x, y]) => [x * side, y] as const),
          c
        );
      const left = side < 0;
      // A fin, the wing, and what hangs under it.
      wing(
        [
          [10, 0],
          [17, -15],
          [20, -15],
          [17, 2],
        ],
        left ? '#ff9a6a' : '#c85034'
      );
      wing(
        [
          [16, -15],
          [20, -15],
          [19, -11],
          [15, -11],
        ],
        '#fff0d8'
      );
      wing(
        [
          [4, -4],
          [30, 7],
          [30, 10],
          [4, 9],
        ],
        left ? '#d8f4ff' : '#6ab8d8'
      );
      wing(
        [
          [5, 4],
          [30, 8],
          [30, 11],
          [5, 10],
        ],
        left ? '#4a90b8' : '#2c6488'
      );
      wing(
        [
          [20, 2],
          [24, 4],
          [24, 9],
          [20, 7],
        ],
        '#ff7a4c'
      );
      p.rect(side * 29 - 2, 1, 4, 12, '#3a4666');
      p.rect(side * 29 - 2, 1, 2, 12, '#8a9cc4');
      p.rect(side * 29 - 1, -2, 2, 3, '#ffe08a');
      p.disc(side * 9, 7, 6, '#2c3452');
      p.disc(side * 9, 6, 5, '#7a88b0');
      p.disc(side * 9, 7, 4, '#1c1c30');
      p.disc(side * 9, 7, 3, '#ff8a3c');
      p.rect(side * 9 - 1, 6, 2, 2, '#fff4c0');
      p.rect(side * 9 - 4, 2, 5, 1, '#d0dcf8');
    }
    p.ellipse(0, 1, 9, 9, '#2c6488');
    p.ellipse(-1, 0, 8, 8, '#4aa8d0');
    p.ellipse(-3, -3, 5, 4, '#a8ecff');
    p.rect(-5, 6, 10, 2, '#ff7a4c');
    // Its pilot, under glass.
    p.ellipse(0, -7, 7, 6, '#28486c');
    p.disc(0, -8, 5, '#ffc93d');
    p.rect(-3, -12, 4, 2, '#fff4b0');
    p.rect(-5, -7, 10, 2, '#c87a1c');
    p.rect(-3, -5, 6, 2, '#f0ece0');
    p.rect(-6, -11, 1, 5, '#d8f8ff');
  })
);

/* --- moonqwake: what he brings along, and what lies around up there. ------ */

/** A place to land, 44 wide; its deck is at y 0. */
export const landing = inked(54, 20, 27, 3, (p) => {
  for (const [x, w] of [
    [7, 1],
    [41, -1],
  ]) {
    p.poly(
      [
        [x, 7],
        [x + 5, 7],
        [x + 5 - w * 5, 18],
        [x - w * 5, 18],
      ],
      '#6a7086'
    );
    p.rect(x - w * 5 - 1, 17, 8, 2, '#a8aec0');
  }
  p.round(2, 2, 50, 8, 2, '#4a5068');
  p.rect(3, 2, 48, 1, '#fff0a0');
  p.rect(3, 3, 48, 3, '#ffc93d');
  for (let x = 4; x < 48; x += 8)
    p.poly(
      [
        [x + 3, 3],
        [x + 7, 3],
        [x + 4, 6],
        [x, 6],
      ],
      '#3a2e3c'
    );
  p.rect(4, 7, 46, 1, '#8a92ac');
  for (let x = 8; x < 48; x += 9) p.rect(x, 8, 2, 1, '#c8d0e4');
});
export const beacon = inked(9, 17, 4, 15, (p) => {
  p.rect(3, 6, 2, 9, '#8a92ac');
  p.rect(3, 6, 1, 9, '#d8e0f0');
  p.rect(1, 14, 6, 2, '#5a6078');
  p.round(1, 1, 6, 6, 2, '#a83a44');
  p.rect(2, 2, 2, 2, '#ff9a90');
});
/** Listens to the ground; its feet are at y 0. */
export const listener = inked(30, 34, 15, 32, (p) => {
  for (const [x, to] of [
    [11, 4],
    [19, 26],
    [15, 15],
  ]) {
    p.line(x, 20, to, 31, '#a8b0c8');
    p.line(x + 1, 20, to + 1, 31, '#6a7290');
    p.rect(to - 2, 31, 5, 2, '#d8a040');
  }
  p.round(6, 11, 18, 11, 2, '#e0a02c');
  p.rect(7, 11, 15, 2, '#fff0a0');
  p.rect(7, 13, 2, 7, '#ffd45a');
  p.rect(20, 13, 3, 8, '#a86a18');
  p.rect(10, 14, 9, 5, '#142838');
  p.rect(15, 5, 1, 6, '#c8d0e4');
  // The dish.
  p.poly(
    [
      [8, 1],
      [22, 4],
      [18, 9],
      [11, 7],
    ],
    '#e8eef8'
  );
  p.line(9, 2, 21, 5, '#ffffff');
  p.line(12, 7, 18, 9, '#8a92ac');
  p.rect(16, 1, 1, 4, '#c8d0e4');
});
export const boulders = [0, 1, 2].map((n) =>
  inked(34, 24, 17, 20, (p) => {
    const r = [13, 9, 6][n];
    for (let y = -r; y < r * 0.55; y++) {
      const half =
        r * Math.sqrt(1 - (y / r) ** 2) * (0.9 + hash(y >> 1, n) * 0.22);
      for (let x = -Math.round(half); x < half; x++) {
        const v =
          -x / r - (y / r) * 1.2 + (hash(x >> 1, y >> 1, n) - 0.5) * 0.35;
        p.rect(
          17 + x,
          15 + y,
          1,
          1,
          v > 0.8
            ? '#e4e8f2'
            : v > 0.2
              ? '#b0b6c8'
              : v > -0.4
                ? '#7c8298'
                : '#525870'
        );
      }
    }
    p.ellipse(14, 13, r * 0.25, r * 0.16, '#5c627a');
    p.rect(13, 14, r * 0.3, 1, '#d0d6e4');
  })
);
export const crater = [0, 1].map((n) =>
  art(40, 16, 20, 8, (p) => {
    const w = [18, 11][n];
    p.ellipse(20, 8, w, w * 0.38, '#b8bed0');
    p.ellipse(20, 7, w - 1, w * 0.34, '#4a5068');
    p.ellipse(21, 9, w - 3, w * 0.24, '#6e748c');
    p.ellipse(22, 10, w - 6, w * 0.14, '#8a90a6');
  })
);
/** The ship they came with, far off on a hill. */
export const eagle = inked(44, 46, 22, 44, (p) => {
  const gold = ['#6a4418', '#a87424', '#d8a83c', '#ffe08a'];
  for (const side of [-1, 1]) {
    p.line(22 + side * 8, 28, 22 + side * 17, 42, '#a8b0c4');
    p.line(22 + side * 9, 28, 22 + side * 18, 42, '#6a7290');
    p.rect(22 + side * 17 - 3, 42, 7, 2, '#c8d0e4');
  }
  p.rect(18, 36, 8, 5, '#4a5068');
  p.poly(
    [
      [9, 24],
      [35, 24],
      [33, 36],
      [11, 36],
    ],
    gold[1]
  );
  for (let i = 0; i < 26; i++)
    p.rect(
      11 + hash(i, 1) * 19,
      25 + hash(i, 2) * 10,
      3,
      2,
      gold[Math.floor(hash(i, 3) * 4)]
    );
  p.poly(
    [
      [12, 10],
      [20, 5],
      [30, 7],
      [33, 16],
      [31, 23],
      [12, 23],
    ],
    '#98a0b8'
  );
  p.poly(
    [
      [12, 10],
      [20, 5],
      [22, 14],
      [20, 23],
      [12, 23],
    ],
    '#d8deec'
  );
  p.poly(
    [
      [14, 12],
      [19, 10],
      [18, 16],
    ],
    '#1c2844'
  );
  p.rect(23, 14, 6, 8, '#5a6280');
  p.rect(26, 1, 1, 6, '#c8d0e4');
  p.rect(23, 1, 7, 2, '#e8eef8');
});
export const meteor = inked(20, 20, 10, 10, (p) => {
  p.disc(10, 10, 8, '#6a3a34');
  p.disc(9, 9, 6, '#a8583c');
  p.disc(8, 7, 3, '#e8945a');
  p.ellipse(13, 12, 2, 1.6, '#4a2430');
  p.ellipse(6, 13, 1.6, 1.2, '#4a2430');
});
