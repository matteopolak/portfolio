/* What lies over the picture: pain, a boss's health, and the shopkeeper's words. */
import type { Boss } from '../bosses/index.ts';
import { art, ease, K } from '../engine/parts.ts';
import { limb, mould, oval, ramps, slab, without } from '../engine/mould.ts';
import { BAYER, noise, type Pen } from '../engine/pix.ts';

/** How many pictures there are of the red edge, from resting to a full beat. */
export const BEATS = 5;
/**
 * What the last heart looks like from the inside: blood that creeps in from
 * the edges in soft uneven blots, a little further with every one of the
 * `BEATS` pictures.
 */
export function redEdge(w: number, h: number) {
  const near = Math.min(w, h);
  const deep = Math.min(46, near * 0.2);
  /** How thick it is at a pixel, from 1 at the edge down to below 0. */
  const blood = new Float32Array(w * h).fill(-1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = 1 - Math.min(x, w - 1 - x) / deep;
      const dy = 1 - Math.min(y, h - 1 - y) / deep;
      if (dx < -0.3 && dy < -0.3) continue;
      const edge = Math.hypot(Math.max(0, dx), Math.max(0, dy));
      const far = Math.max(dx, dy, edge);
      const blots =
        (noise(x / 37, y / 37) - 0.5) * 1.15 +
        (noise(x / 15 + 40, y / 15) - 0.5) * 0.4;
      blood[y * w + x] = far * 0.86 - 0.3 + blots * (0.35 + far * 0.4);
    }

  return Array.from({ length: BEATS }, (_, n) => {
    const beat = n / (BEATS - 1);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d')!;
    const image = g.createImageData(w, h);
    const { data } = image;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const level =
          blood[i] * 4.2 + beat * 0.8 + BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5;
        const step = Math.max(0, Math.min(4, Math.floor(level)));
        if (!step) continue;
        const o = i * 4;
        // Darkest right at the edge, and wet where it ends.
        const [r, green, b, a] = BLOOD[step - 1];
        data[o] = r;
        data[o + 1] = green;
        data[o + 2] = b;
        data[o + 3] = a;
      }
    g.putImageData(image, 0, 0);
    return canvas;
  });
}
const BLOOD = [
  [214, 34, 44, 70],
  [196, 22, 40, 128],
  [150, 12, 36, 178],
  [92, 6, 30, 218],
] as const;

export const skull = art(17, 16, 8.5, 8, (p) => {
  p.round(0, 0, 17, 12, 5, K);
  p.round(3, 9, 11, 7, 2, K);
  p.round(1, 1, 15, 10, 4, '#fff4dc');
  p.round(4, 10, 9, 5, 1, '#e0d0b0');
  for (const x of [3, 10]) p.round(x, 4, 4, 5, 1, K);
  p.rect(8, 8, 1, 2, K);
  for (const x of [6, 8, 10]) p.rect(x, 12, 1, 3, K);
});

/** The one that holds the bar, with horns. */
const keeper = art(32, 28, 16, 15, (p) => {
  const { cream, slate } = ramps;
  for (const way of [-1, 1]) {
    mould(p, limb([16 + way * 8, 11], [16 + way * 13, 8], 3.4, 2.6), slate, 3);
    mould(p, limb([16 + way * 13, 8], [16 + way * 13, 2], 2.6, 0.8), slate, 2);
  }
  mould(p, slab(10, 17, 12, 9, 3), cream, 3, K, -0.8);
  mould(p, oval(16, 13, 10, 8.5), cream, 7);
  for (const x of [9, 17]) p.round(x, 11, 6, 6, 2, K);
  p.rect(15, 17, 2, 3, K);
  for (const x of [12, 15, 18]) p.rect(x, 21, 1, 5, K);
});
/** A frame of steel with a tip at its end, made once for every width. */
const frames = new Map<number, ReturnType<typeof art>>();
const frame = (wide: number) => {
  let made = frames.get(wide);
  if (!made) {
    const { steel, brass } = ramps;
    made = art(wide + 24, 19, 6, 6, (p) => {
      mould(p, limb([wide + 8, 9.5], [wide + 19, 9.5], 5, 0.8), brass, 4);
      mould(
        p,
        without(slab(1, 1, wide + 10, 17, 4), slab(6, 6, wide, 7, 0)),
        steel,
        3,
        K,
        -0.6
      );
      for (const x of [2, wide + 4]) mould(p, slab(x, 2, 6, 15, 2), brass, 3);
    });
    frames.set(wide, made);
  }
  return made;
};
/** Between two stages. */
const stud = art(11, 19, 5.5, 9.5, (p) => {
  mould(p, slab(3, 1, 5, 17, 2), ramps.brass, 2);
  mould(p, oval(5.5, 9.5, 3), ramps.red, 3);
});

/** The name, and under it the health: one part for each of its stages. */
export function drawBossBar(
  p: Pen,
  boss: Boss,
  w: number,
  y: number,
  /** Little room: the name goes once it was read, and the bar moves up. */
  low = false
) {
  const { state, stages, bar, trail, t } = boss;
  const come = ease(Math.min(1, t / 34));
  const { g } = p;
  const small = low ? ease(Math.max(0, Math.min(1, (t - 200) / 30))) : 0;
  y -= p.snap(small * 18);
  g.save();
  g.translate(0, p.snap((1 - come) * -(y + 40)));
  const wide = Math.min(230, w - 56);
  const x = Math.round(w / 2 - wide / 2) + 6;
  const hit = boss.flash > 3 ? Math.sin(t * 2.4) * 1.5 : 0;
  g.globalAlpha = 1 - small;
  p.head(boss.name, w / 2 + 6, y - 17, '#fff4dc', {
    align: 'center',
    outline: K,
  });
  g.globalAlpha = 1;
  const top = y + 3 + hit;
  p.rect(x, top, wide, 7, '#3a1424');
  const rage = boss.stage / Math.max(1, stages - 1);
  const [mid, light, dark] =
    rage > 0.9
      ? ['#ff5a2c', '#ffc060', '#a8281c']
      : rage > 0.4
        ? ['#e8503c', '#ff9a7a', '#9e2440']
        : ['#e23d3d', '#ff8a8a', '#9e2440'];
  p.rect(x, top, wide * trail, 7, '#fff4dc');
  p.rect(x, top, wide * bar, 7, mid);
  p.rect(x, top, wide * bar, 2, light);
  p.rect(x, top + 5, wide * bar, 2, dark);
  // A gleam while it changes and cannot be hurt.
  if (state === 'shift' || state === 'intro') {
    const at = ((t * 4) % (wide + 40)) - 20;
    const from = Math.max(0, at);
    const to = Math.min(wide * bar, at + 14);
    if (to > from) p.rect(x + from, top, to - from, 7, '#ffffff');
  }
  frame(wide)(p, x, top);
  for (let i = 1; i < stages; i++) stud(p, x + (wide * i) / stages, top + 3.5);
  const size = state === 'shift' ? 1.15 + Math.sin(t / 3) * 0.12 : 1;
  keeper(p, x - 9, top + 3, hit * 0.05, size);
  // Its eyes glow, brighter the angrier it is.
  for (const side of [-4, 4])
    p.rect(
      x - 9 + side - 1,
      top + 1,
      2 + rage,
      2,
      rage > 0.4 ? '#ffc93d' : '#ff5a2c'
    );
  // What it is, for as long as it makes its entrance.
  const say = Math.min(1, t / 40, (210 - t) / 30);
  if (say > 0) {
    // On a dark band, so that a sign behind it does not show through.
    const band = p.width(boss.line) + 14;
    g.globalAlpha = say * 0.85;
    p.round(w / 2 + 4 - band / 2, y + 15, band, 14, 3, K);
    g.globalAlpha = 1;
    p.text(boss.line, w / 2 + 4, y + 16, '#ffd8a0', {
      align: 'center',
      outline: K,
      alpha: say,
    });
  }
  g.restore();
}
