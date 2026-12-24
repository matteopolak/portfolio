/* What goes on in the sky over the camp. Everything follows from the time, so
 * nothing has to be kept; heights are pixels above the ground. */
import { art, figure, K } from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';

const moon = art(26, 26, 13, 13, (p) => {
  p.disc(13, 13, 12, '#e8dcf0');
  p.disc(12, 12, 10, '#fff8ea');
  for (const [x, y, r] of [
    [8, 9, 3],
    [15, 16, 3],
    [17, 8, 2],
    [9, 18, 2],
  ]) {
    p.disc(x, y, r, '#d8c8e0');
    p.disc(x + 1, y + 1, r - 1, '#e8dcec');
  }
});
/** Puffs on a flat base, lit from below by the sunset. */
const cloud = (n: number, w: number) =>
  art(w, 26, w / 2, 24, (p) => {
    const top = (x: number) => {
      let high = 0;
      for (let i = 0; i < 6; i++) {
        const at = ((i + 0.7 + hash(i, n) * 0.5) / 6.6) * w;
        const r = (0.6 + hash(i, n, 2) * 0.6) * 11 * Math.sin((at / w) * 3.14);
        const d = Math.abs(x - at) / 1.7;
        if (d < r) high = Math.max(high, Math.sqrt(r * r - d * d) * 1.5);
      }
      return Math.min(22, Math.round(high));
    };
    // Only the big one in the middle; crumbs beside it look like mistakes.
    const tops = Array.from({ length: w }, (_, x) => top(x));
    const middle = tops.indexOf(Math.max(...tops));
    const from = tops.lastIndexOf(0, middle) + 1;
    const end = tops.indexOf(0, middle);
    const to = end < 0 ? w : end;
    for (let x = from; x < to; x++) {
      const high = tops[x];
      // Its base is a little ragged, and round at the ends.
      const side = Math.min(x - from, to - 1 - x);
      const low = side < 2 ? 2 : side < 5 || noise(x / 5, 9, n) > 0.62 ? 1 : 0;
      for (let y = low; y < high; y++) {
        const v = y / high;
        const wave = noise(x / 6, y / 4, n) * 0.35;
        p.rect(
          x,
          23 - y,
          1,
          1,
          y < low + 2
            ? '#ffd9b0'
            : v + wave < 0.5
              ? '#f3a9a4'
              : v + wave < 0.85
                ? '#c884ac'
                : '#a472ae'
        );
      }
    }
  });
const clouds = [cloud(1, 88), cloud(2, 62), cloud(3, 112), cloud(4, 74)];

const balloon = art(24, 38, 12, 20, (p) => {
  const rows = [
    6, 12, 16, 18, 20, 22, 22, 22, 22, 22, 22, 20, 20, 18, 16, 14, 12, 10, 8,
  ];
  rows.forEach((w, y) => {
    p.rect(12 - w / 2 - 1, y + 1, w + 2, 1, K);
    for (let i = 0; i < w; i++) {
      const u = Math.asin((i + 0.5 - w / 2) / (w / 2)) / Math.PI + 0.5;
      const red = Math.floor(u * 6) % 2 === 0;
      const lit = u > 0.65;
      p.rect(
        12 - w / 2 + i,
        y + 1,
        1,
        1,
        red ? (lit ? '#ff8a6a' : '#d04a48') : lit ? '#fff4dc' : '#e0c0a8'
      );
    }
  });
  p.rect(9, 0, 6, 1, K);
  p.rect(8, 20, 1, 8, K);
  p.rect(15, 20, 1, 8, K);
  p.box(7, 27, 10, 8, '#a9713f', K, '#dcae74', '#6b4532');
  p.rect(8, 30, 8, 1, '#6b4532');
});
const satellite = figure(
  ['bBb..g..bBb', 'bBbggGggbBb', 'bBb.ggg.bBb', '.....y.....'],
  { b: '#4a7ac8', B: '#86b4f0', g: '#8d93a6', G: '#e8ecf4', y: '#ffc93d' }
);
const rocket = art(9, 18, 4.5, 17, (p) => {
  p.rect(4, 0, 1, 1, K);
  [1, 3, 3, 5, 5, 5, 5, 5, 5, 5, 5, 5].forEach((w, y) => {
    p.rect(4 - (w - 1) / 2 - 1, y + 1, w + 2, 1, K);
    p.rect(4 - (w - 1) / 2, y + 1, w, 1, y < 4 ? '#e23d3d' : '#e8ecf4');
    p.rect(4 + (w - 1) / 2, y + 1, 1, 1, y < 4 ? '#9e2440' : '#aab2c4');
  });
  p.rect(3, 7, 3, 2, '#5a9ac8');
  p.box(0, 11, 3, 5, '#e23d3d', K);
  p.box(6, 11, 3, 5, '#9e2440', K);
});

/** From 0 to 1 while something is on, once every `every` seconds. */
const now = (t: number, every: number, long: number, first: number) => {
  const u = (t - first) / every;
  const n = Math.floor(u);
  return { n, u: t < first ? 2 : ((u - n) * every) / long };
};

export function drawSky(
  p: Pen,
  /** How far to the side of the camp this is. */
  camX: number,
  w: number,
  h: number,
  /** Where the ground is in the picture: moves with every jump. */
  base: number,
  t: number
) {
  const { g } = p;
  // Room over the ground while standing on it.
  const room = h * 0.62;
  // Some of the stars twinkle, and the big ones have rays.
  for (let i = 0; i < 46; i++) {
    const x = (hash(i, 1) * 720 - camX * 0.02 + 7200) % 720;
    const y = base - 128 - hash(i, 2) ** 0.8 * 340;
    if (x > w || y < -4) continue;
    const beat = Math.sin(t * (0.8 + hash(i, 3) * 2) + i * 2);
    if (beat < -0.5) continue;
    const c = ['#fff4dc', '#cfe4ff', '#ffd8c0'][i % 3];
    p.rect(x, y, 1, 1, c);
    if (i % 4 || beat < 0.2) continue;
    p.rect(x - 1, y, 3, 1, c);
    p.rect(x, y - 1, 1, 3, c);
    if (beat < 0.8) continue;
    p.rect(x - 2, y, 5, 1, c);
    p.rect(x, y - 2, 1, 5, c);
  }
  moon(p, w * 0.91, base - (room > 260 ? 236 : 146));

  // Shooting stars; now and then a whole shower of them.
  for (let i = 0; i < 6; i++) {
    const { n, u } = now(t, 7 + i * 11, 0.9, 2 + i * 3.1);
    if (u > 1) continue;
    const x0 = (0.1 + hash(n, i, 5) * 0.9) * w;
    const y0 = base - 145 - hash(n, i, 6) * Math.max(40, room - 190);
    const long = 90 + hash(n, i, 7) * 80;
    for (let k = 0; k < 26; k++) {
      const at = u * 1.25 - k * 0.011;
      if (at < 0 || at > 1) continue;
      g.globalAlpha = (1 - k / 26) * Math.min(1, (1.25 - u * 1.25) * 3);
      p.rect(
        x0 - at * long,
        y0 + at * long * 0.42,
        k < 2 ? 2 : 1,
        k < 2 ? 2 : 1,
        k < 5 ? '#ffffff' : k < 13 ? '#fff0b0' : '#9ac8ff'
      );
    }
    g.globalAlpha = 1;
  }

  // A satellite that blinks on its way over.
  const sat = now(t, 47, 26, 9);
  if (sat.u < 1) {
    const x = -20 + sat.u * (w + 40) - camX * 0.05;
    const y = base - 188 + Math.sin(sat.u * 3.14) * -14;
    const it = satellite();
    g.save();
    g.translate(p.snap(x), p.snap(y));
    g.rotate(sat.u * 1.2 - 0.6);
    g.drawImage(it, -it.width / 2, -it.height / 2);
    g.restore();
    if (Math.floor(t * 1.6) % 2) p.rect(x - 1, y + 4, 2, 2, '#ff5a4a');
  }

  // Clouds, the far ones slower.
  for (let i = 0; i < 6; i++) {
    const far = i % 2;
    const span = w + 260;
    const x =
      (((hash(i, 11) * 900 +
        i * 190 +
        t * (far ? 1.6 : 3) -
        camX * (far ? 0.05 : 0.1)) %
        span) +
        span) %
      span;
    g.globalAlpha = far ? 0.55 : 0.85;
    clouds[i % 4](p, x - 130, base - (far ? 118 : 88) - hash(i, 12) * 26);
  }
  g.globalAlpha = 1;

  // A rocket goes up behind the hills, once in a while. Its smoke stays where
  // it came out, spreads and thins out, also long after the rocket is gone.
  const { n: launch, u: flown } = now(t, 73, 9, 31);
  if (flown < 1.7) {
    const x0 = (0.12 + hash(launch, 8) * 0.2) * w - camX * 0.15;
    const way = (v: number) => ({
      x: x0 + v * v * 90,
      y: base - 6 - v ** 1.7 * (room + 150),
    });
    for (let k = 0; k < 72; k++) {
      const age = (flown - k / 72) / 0.7;
      if (age < 0.015 || age > 1) continue;
      const { x, y } = way(k / 72);
      if (y < -12) continue;
      g.globalAlpha = 0.8 * (1 - age) ** 1.3;
      p.disc(
        x + Math.sin(k * 2.4 + launch) * (1 + age * 6) + age * 9,
        y + 4 - age * 5,
        1 + Math.sqrt(age) * 7,
        age < 0.06 ? '#ffc870' : '#ecd0d8'
      );
    }
    g.globalAlpha = 1;
    if (flown < 1) {
      const { x, y } = way(flown);
      const next = way(flown + 0.02);
      p.rect(x - 1, y, 3, 3 + (Math.floor(t * 20) % 3), '#ffe08a');
      rocket(p, x, y, Math.atan2(next.x - x, y - next.y));
    }
  }

  // A balloon that takes its time, over a place of its own.
  const span = 2400;
  balloon(
    p,
    w * 0.78 + 1100 - ((t * 2.4 + 1100) % span) - camX * 0.4,
    base - 108 + Math.sin(t * 0.5) * 4,
    Math.sin(t * 0.7) * 0.04
  );

  // Birds in a V, each flapping on its own.
  const { n: flock, u: go } = now(t, 34, 19, 5);
  if (go < 1) {
    const way = flock % 2 ? 1 : -1;
    const lead =
      way > 0
        ? -70 + go * (w + 140) - camX * 0.3
        : w + 70 - go * (w + 140) - camX * 0.3;
    const high = base - 74 - hash(flock, 9) * 22 - go * 16;
    for (let i = 0; i < 7; i++) {
      const side = i % 2 ? 1 : -1;
      const row = Math.ceil(i / 2);
      const x = lead - way * row * 9 + Math.sin(t + i) * 1.5;
      const y = high + side * row * 4 + Math.sin(t * 1.3 + i * 2) * 1.5;
      const flap = Math.round(Math.sin(t * 9 + i * 1.7) * 2);
      p.rect(x - 1, y, 3, 1, '#3b2350');
      p.rect(x + way * 2, y, 1, 1, '#3b2350');
      for (const wing of [-1, 1]) {
        p.rect(
          x + wing * 2 - (wing < 0 ? 1 : 0),
          y - Math.sign(flap),
          2,
          1,
          '#3b2350'
        );
        p.rect(x + wing * 4 - (wing < 0 ? 1 : 0), y - flap, 2, 1, '#3b2350');
      }
    }
  }
}
