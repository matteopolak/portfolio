/*
 * The machines, one idea each. All are drawn every frame from the clock alone,
 * with their bottom middle at (0, 0), in about 220 by 130 pixels. Whatever
 * moves starts and ends behind something, and loops without a jump.
 */
import { magnet } from './props.ts';
import {
  art,
  ball,
  blink,
  CREAM,
  column,
  crate,
  curtain,
  ease,
  figure,
  inside,
  K,
  lever,
  moved,
  span,
  panel,
} from './parts.ts';
import { flames } from './machines-projects.ts';
import { hash, type Pen } from './pix.ts';
import type { MachineState } from './types.ts';

type Point = readonly [number, number];

/** A gear with its teeth turning. */
function gear(p: Pen, x: number, y: number, r: number, a: number, c: string) {
  const teeth = Math.max(6, Math.round(r * 0.9));
  for (let i = 0; i < teeth; i++) {
    const b = a + (i / teeth) * Math.PI * 2;
    p.rect(x + Math.cos(b) * r - 1.5, y + Math.sin(b) * r - 1.5, 3, 3, c);
  }
  p.disc(x, y, r - 1, c);
  p.disc(x, y, Math.max(1, r * 0.35), K);
}

function bubble(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  tail: number,
  fill = CREAM
) {
  p.rect(x + 2, y, w - 4, h, K);
  p.rect(x, y + 2, w, h - 4, K);
  p.poly(
    [
      [tail - 5, y + h - 1],
      [tail + 5, y + h - 1],
      [tail, y + h + 6],
    ],
    K
  );
  p.rect(x + 2, y + 1, w - 4, h - 2, fill);
  p.rect(x + 1, y + 2, w - 2, h - 4, fill);
  p.poly(
    [
      [tail - 3, y + h - 1],
      [tail + 3, y + h - 1],
      [tail, y + h + 3],
    ],
    fill
  );
}

/** Points up; the bottom of the root is where it is held. */
const tooth = art(11, 14, 5.5, 13, (p) => {
  const half = [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4];
  half.forEach((h, y) => p.rect(5 - h, y, h * 2 + 1, 1, K));
  half.forEach((h, y) => {
    if (!y) return;
    p.rect(6 - h, y, h * 2 - 1, 1, '#efe6c0');
    if (h > 1) p.rect(4 + h, y, 1, 1, '#b8a878');
  });
});

/* quasi: something with too many eyes eats an expression and says the answer. */
export function quasi(p: Pen, s: MachineState) {
  const src = ['1', '+', '2', '*', '3'];
  const loop = moved(s, 0.15, 1, 2) % 1;
  const at = loop * 8;
  const n = Math.floor(at);
  const u = at - n;
  const eating = n < src.length;
  // Opens for the bite, snaps shut, then two small chews.
  const open = eating
    ? u < 0.45
      ? span(u, 0.1, 0.42) * 22
      : u < 0.54
        ? 22 * (1 - (u - 0.45) / 0.09)
        : Math.abs(Math.sin((u - 0.54) * 13.6)) * 5
    : n === 6
      ? Math.sin(Math.min(1, u * 1.2) * Math.PI) * 15
      : 0;
  const up = Math.round(open * 0.3);
  const jaw = Math.round(open * 0.7);
  const breath = Math.round(Math.sin(s.t * 1.6));
  const m = -46 - up;
  const low = -46 + jaw;
  const skin = ['#4c3350', '#75506c', '#a07a88'] as const;

  // The lump of its back and shoulders, sitting on the ground.
  inside(p, -80, -80, 160, 80, () => {
    ball(p, 0, -4, 70, 36 + breath, skin);
    for (let i = 0; i < 14; i++) {
      const a = hash(i, 5) * 110 - 55;
      p.disc(a, -6 - hash(i, 6) * 18, 1 + hash(i, 7) * 2, '#5d3f5a');
    }
  });
  // The jaw, hanging from the cheeks.
  p.rect(-49, m - 2, 98, low - m + 14, K);
  p.rect(-48, m - 2, 96, low - m + 14, '#5d3f5a');
  inside(p, -60, low + 6, 120, 60, () =>
    ball(p, 0, low + 6, 48, 24, ['#4c3350', '#75506c', '#75506c'])
  );
  // Throat and tongue.
  p.rect(-43, m - 2, 86, low - m + 17, '#2a0f1e');
  p.ellipse(0, low + 11, 26, 5 + open * 0.16, '#a83a58');
  p.rect(-1, low + 7, 2, 6, '#7c2440');
  // What is being eaten is tossed up in front of everything, comes down, and
  // is behind the teeth for the last bit.
  const v = Math.min(1, u / 0.45);
  const spot = (i: number) =>
    [-105 + (i % 3) * 8, -44 + Math.floor(i / 3) * 13] as const;
  const food = () => {
    // Starts as large as it is on the page, in its own place there.
    const near = 0.55 + v * 0.45 + Math.sin(v * Math.PI) * 0.8;
    const [fx, fy] = spot(n);
    p.g.save();
    p.g.translate(
      p.snap(fx * (1 - v)),
      p.snap(fy + (-32 - fy) * v * v - Math.sin(v * Math.PI) * 78)
    );
    p.g.rotate(v * 6.28);
    p.g.scale(near, near);
    p.box(-7, -7, 14, 14, '#d8d0b8', K, CREAM, '#a89a80');
    p.text(src[n], 0, -6, '#5a3a5a', { align: 'center' });
    p.g.restore();
  };
  if (eating && v > 0.9 && u < 0.52) food();
  // Lower teeth are part of the jaw. Each fits into a gap between two upper
  // ones, and with the mouth shut the gums are one tooth apart.
  p.rect(-46, low + 13, 92, 4, '#c2607a');
  for (let i = 0; i < 7; i++)
    tooth(p, -33 + i * 11, low + 14, 0, i % 3 ? 1 : 0.8);
  // The skull lifts as the jaw drops.
  inside(p, -70, m - 80, 140, 80, () => {
    ball(p, 0, m - 10, 55, 48, skin);
    for (let i = 0; i < 12; i++) {
      const a = hash(i, 1) * 90 - 45;
      const b = m - 8 - hash(i, 2) * 34;
      p.disc(a, b, 1 + hash(i, 3) * 2, '#5d3f5a');
    }
  });
  p.rect(-50, m - 5, 100, 6, K);
  p.rect(-49, m - 5, 98, 5, '#c2607a');
  p.rect(-49, m - 5, 98, 1, '#e08a9a');
  for (let i = 0; i < 8; i++)
    tooth(p, -38.5 + i * 11, m, Math.PI, i % 3 === 1 ? 1 : 0.85);
  // Eyes: each blinks when it likes, all of them watch whoever comes near.
  const dx = Math.max(-1, Math.min(1, s.dx / 70));
  const dy = Math.max(-1, Math.min(1, s.dy / 60));
  (
    [
      [-25, -21, 13, 0],
      [13, -26, 17, 1.7],
      [38, -14, 7, 3.1],
      [-8, -44, 8, 4.4],
      [-43, -10, 5, 5.2],
    ] as const
  ).forEach(([ex, ey, r, k]) => {
    const y = m + ey;
    const phase = (s.t * 0.31 + k * 0.23) % 1;
    const shut = Math.max(0, 1 - Math.abs(phase - 0.5) / 0.03);
    p.disc(ex, y, r + 2, '#4c3350');
    p.disc(ex, y, r + 1, K);
    p.disc(ex, y, r, '#efe6c8');
    for (let i = 0; i < 3; i++)
      p.line(
        ex + (i - 1) * r * 0.5,
        y + r * 0.86,
        ex + (i - 1) * r * 0.3,
        y + r * 0.55,
        '#d07a7a'
      );
    const ix = ex + dx * r * 0.42;
    const iy = y + dy * r * 0.36;
    p.disc(ix, iy, r * 0.52, '#3f6a2c');
    p.disc(ix, iy, r * 0.42, '#8fc048');
    p.rect(ix - Math.max(1, r * 0.1), iy - r * 0.38, r * 0.22, r * 0.76, K);
    p.rect(ix - r * 0.34, iy - r * 0.34, 2, 2, '#ffffff');
    const lid = Math.max(shut, 0.22 + (eating && u > 0.45 ? 0.2 : 0));
    inside(p, ex - r - 1, y - r - 1, r * 2 + 2, (r * 2 + 2) * lid, () => {
      p.disc(ex, y, r + 1, K);
      p.disc(ex, y, r, '#8a6078');
    });
  });
  // The page it eats from, losing a line with every bite.
  p.box(-114, -46, 34, 46, '#645a5e', K, '#9a9084');
  p.box(-111, -52, 28, 34, CREAM, K, '#ffffff');
  src.forEach((c, i) => {
    // The next one is written while it swallows, letter by letter.
    const ink = eating ? (i > n ? 1 : 0) : (at - 5.2 - i * 0.3) * 5;
    if (ink <= 0) return;
    const [x, y] = spot(i);
    p.text(c, x, y - 6, '#5a3a5a', {
      align: 'center',
      alpha: Math.min(1, ink),
    });
  });
  if (eating && v <= 0.9) food();
  // Swallows, then says what it came to.
  if (n === 5) p.ellipse(0, -22 + ease(u) * 14, 16, 6, '#8a6078');
  if (n >= 6) {
    const v = (at - 6) / 2;
    p.g.save();
    p.g.globalAlpha = Math.min(1, v * 8, (1 - v) * 4);
    bubble(p, 62, -98 - v * 8, 26, 20, 70);
    p.text('7', 75, -94 - v * 8, '#5a3a5a', { align: 'center' });
    p.g.restore();
  }
  lever(p, 92, s);
}

/* basket: the client sends a note down the line, the server sends lunch back. */
const fox = figure(
  [
    '...o.....o......',
    '..oDo...oDo.....',
    '..oDooooooDo....',
    '..ooooooooooo...',
    '.oookoooookoo...',
    '.wooooooooooow..',
    '.wwwoookkooww...',
    '...wwwwwwww.....',
    '....oooooo......',
    '...ooowwooo...w.',
    '..oooowwoooo.www',
    '..oooowwoooo.ooo',
    '..oDoowwooDo.ooo',
    '..oDoooooodDoooo',
    '..ooDDooDDooooo.',
    '..kkk.kk.kkk....',
  ],
  { o: '#ee8038', D: '#a84a20', d: '#a84a20', w: CREAM, k: '#2a1826' }
);
const bear = figure(
  [
    '....wwwwwww....',
    '...wwwwwwwww...',
    '...wwwwwwwww...',
    '....WwwwwwW....',
    '....WWWWWWW....',
    '..nn.nnnnn.nn..',
    '..nNnnnnnnnNn..',
    '...nnknnnknn...',
    '...nnnsssnnn...',
    '...nnsskssnn...',
    '....nnsssnn....',
    '...wwwwwwwww...',
    '..nwwwrrrwwwn..',
    '.nnwwwwwwwwwnn.',
    '.nnwwwwwwwwwnn.',
    '.nnwwwwwwwwwnn.',
  ],
  {
    n: '#9a6238',
    N: '#5c3823',
    s: '#dba878',
    k: '#2a1826',
    w: '#ffffff',
    W: '#c8d0dc',
    r: '#e23d3d',
  }
);
export function basket(p: Pen, s: MachineState) {
  const t = moved(s, 0.11, 1, 2) % 1;
  const go = span(t, 0.12, 0.36);
  const back = span(t, 0.6, 0.84);
  const along = go - back;
  // Down behind the counter at one end, onto the blanket at the other.
  const dip = span(t, 0.36, 0.42) - span(t, 0.54, 0.6);
  const rest = 1 - span(t, 0.08, 0.13) + span(t, 0.83, 0.89);
  const x = -52 + along * 118;
  const line = -104 + 26 * ((x + 72) / 162) * (1 - (x + 72) / 162);
  const y = line + 10 + dip * 52 + rest * 52;
  const speed = Math.sin(go * Math.PI) - Math.sin(back * Math.PI);
  const turn = along * 14;

  // Two posts and the line between them.
  for (const px of [-74, 92]) {
    column(p, px + 0.5, -106, 106, ['#4a2c1a', '#8a5a34', '#c08a50'], 6);
    p.rect(px - 1, -104, 1, 100, '#8a5a34');
  }
  // Blanket, client.
  p.poly(
    [
      [-112, -6],
      [-34, -6],
      [-26, 0],
      [-118, 0],
    ],
    '#c84a4a'
  );
  for (let i = 0; i < 6; i++) p.rect(-108 + i * 14, -6, 7, 6, '#f8f0dc');
  p.rect(-116, -4, 88, 1, '#a83a3a');
  const munch = t > 0.915 && t < 0.99;
  p.sprite(fox(), -92, -2 + (munch && blink(s.t, 4) ? 1 : 0));
  // Server: a stall with a cook who gets to work when the note arrives.
  const busy = t > 0.4 && t < 0.58;
  p.rect(44, -114, 64, 98, '#4b2f33');
  for (let i = 0; i < 7; i++) p.rect(46, -103 + i * 13, 60, 1, '#6b4440');
  // Corner posts, behind the line and what hangs from it.
  for (const px of [40, 107]) {
    column(p, px + 3, -116, 90, ['#5c3823', '#8a5a34', '#c08a50'], 5);
    p.rect(px + 2, -110, 1, 30, '#6b4128');
    p.rect(px + 3, -72, 1, 22, '#6b4128');
    p.rect(px + 2, -44, 1, 12, '#a9713f');
    const way = px < 60 ? 1 : -1;
    for (let k = 0; k < 8; k++)
      p.rect(px + (way > 0 ? 6 : -2) + k * way, -108 + k, 2, 4, '#8a5a34');
    p.rect(px + 2, -98, 2, 2, '#e8c890');
    p.rect(px + 2, -58, 2, 2, '#e8c890');
  }
  p.rect(48, -56, 18, 2, '#a9713f');
  p.disc(53, -60, 3, '#c84a4a');
  p.disc(60, -60, 3, '#f0c860');
  p.sprite(
    bear(),
    82 + (busy ? Math.sin(s.t * 14) * 2 : 0),
    -26 - (busy ? Math.abs(Math.sin(s.t * 11)) * 2 : 0)
  );
  // The line runs under the canopy, over a wheel at each end.
  p.cable(-72, -106, 90, -106, 5, '#3a2c30');
  p.cable(-72, -100, 90, -100, 6, '#3a2c30');
  for (const px of [-74, 92]) {
    p.disc(px, -103, 7, K);
    p.disc(px, -103, 6, '#8d93a6');
    for (let k = 0; k < 3; k++) {
      const a = turn + (k * Math.PI) / 3;
      p.line(
        px - Math.cos(a) * 5,
        -103 - Math.sin(a) * 5,
        px + Math.cos(a) * 5,
        -103 + Math.sin(a) * 5,
        '#4a4452'
      );
    }
    p.disc(px, -103, 2, '#ffc93d');
  }
  // The basket swings back when it moves off.
  const sway = -speed * 6 + Math.sin(s.t * 3) * (along % 1 ? 1 : 0);
  const bx = x + sway;
  p.line(x, line - 2, bx - 9, y + 2, '#5a3a1c');
  p.line(x, line - 2, bx + 9, y + 2, '#5a3a1c');
  if (t > 0.47 && t < 0.99) {
    // Comes up from behind the counter, and at the other end flies out of the
    // basket into the client's mouth.
    const up = (1 - span(t, 0.48, 0.54)) * 22;
    const fly = (from: number): [number, number, number] => {
      const v = span(t, from, from + 0.05);
      return [
        (-88 - bx) * v,
        up + (-15 - y) * v - Math.sin(v * Math.PI) * 22,
        1 - span(t, from + 0.03, from + 0.05),
      ];
    };
    const [ax, ay, a] = fly(0.89);
    if (a > 0) {
      p.ellipse(bx - 5 + ax, y + 1 + ay, 5 * a, 5 * a, '#e0503c');
      p.rect(bx - 8 + ax, y - 2 + ay, 2 * a, 2 * a, '#ff9a80');
      p.rect(bx - 6 + ax, y - 5 + ay, 1, 2 * a, '#4a7a3a');
    }
    const [cx, cy, c] = fly(0.93);
    if (c > 0) {
      p.ellipse(bx + 4 + cx, y + cy, 6 * c, 5 * c, '#e0a050');
      p.rect(bx + 1 + cx, y - 3 + cy, 6 * c, 1, '#fff0b0');
    }
  }
  if (t < 0.5 || t > 0.93) {
    // The client unfolds a note, which lies down in the basket. At the other
    // end it is taken out behind the counter.
    const open = t > 0.5 ? span(t, 0.95, 0.995) : 1;
    const put = t > 0.5 ? 0 : span(t, 0.02, 0.08);
    const nx = -80 + (bx + 80) * put;
    const ny =
      -22 +
      (y - 6 + 22) * put -
      Math.sin(put * Math.PI) * 14 +
      span(t, 0.43, 0.49) * (t < 0.5 ? 22 : 0);
    const h = Math.round(12 * open);
    if (h > 1)
      inside(p, nx - 11, ny + 10 - h, 22, h, () => {
        p.box(nx - 11, ny + 10 - h, 22, h, CREAM, K);
        p.text('GET', nx, ny + 11 - h, '#3568c8', { align: 'center' });
      });
  }
  p.poly(
    [
      [bx - 14, y + 3],
      [bx + 14, y + 3],
      [bx + 10, y + 17],
      [bx - 10, y + 17],
    ],
    K
  );
  p.poly(
    [
      [bx - 12, y + 4],
      [bx + 12, y + 4],
      [bx + 9, y + 16],
      [bx - 9, y + 16],
    ],
    '#b07a3c'
  );
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 5; k++)
      if ((i + k) % 2) p.rect(bx - 9 + k * 4, y + 6 + i * 3, 3, 2, '#dba566');
  p.rect(bx - 14, y + 2, 28, 3, '#e8b878');
  // The counter in front of it.
  p.box(40, -28, 72, 28, '#a9713f', K, '#dba566', '#6b4128');
  for (let i = 0; i < 5; i++) p.rect(45 + i * 14, -22, 9, 18, '#8a5a34');
  p.box(36, -31, 80, 5, '#ecc88c', K, '#fff0c8');
  for (let i = 0; i < 8; i++) {
    const c = i % 2 ? '#f8f0dc' : '#c84a4a';
    p.rect(36 + i * 10, -128, 10, 13, c);
    p.ellipse(41 + i * 10, -115, 5, 3, c);
  }
  p.rect(36, -129, 80, 1, K);
  p.rect(36, -128, 80, 2, 'rgba(255,255,255,0.4)');
  // A bell for every request.
  const ring = t > 0.4 && t < 0.46;
  const shake = ring ? Math.sin(s.t * 50) : 0;
  p.ellipse(54 + shake, -34, 7, 6, K);
  p.ellipse(54 + shake, -34, 6, 5, '#ffc93d');
  p.rect(51 + shake, -37, 2, 2, '#fff4b0');
  p.rect(53 + shake, -41, 2, 2, '#d98a1f');
  p.rect(47, -32, 14, 2, K);
  p.text('server', 76, -20, CREAM, { align: 'center', outline: '#5c3823' });
  p.box(-60, -16, 34, 13, '#dba566', K, '#f0c890');
  p.rect(-45, -4, 3, 4, '#6b4128');
  p.text('client', -43, -15, '#3a2016', { align: 'center' });
  const ok = span(t, 0.59, 0.63) - span(t, 0.82, 0.86);
  if (ok)
    p.text('200', bx, y + 18, '#c8ffce', {
      align: 'center',
      outline: K,
      alpha: ok,
    });
  lever(p, 14, s);
}

/** Open at the top, so that the crane can reach in; 96 by 47. */
const truck = art(96, 47, 0, 0, (p) => {
  const red = ['#7a2038', '#b83a4c', '#e0606a', '#ff9a94'];
  // Frame, tank and mudguard under the bed.
  p.box(3, 34, 88, 5, '#3a3548', K, '#6a6480');
  p.box(33, 36, 14, 7, '#8d93a6', K, '#d7dbe6', '#5a5468');
  // The bed: planks between steel posts, with a rail on top.
  p.box(1, 9, 64, 26, '#c98f52', K, '#e8b87a', '#8a5a34');
  for (const y of [15, 21, 27]) {
    p.rect(2, y, 62, 1, '#8a5a34');
    p.rect(2, y + 1, 62, 1, '#dba566');
  }
  for (const x of [2, 17, 32, 47, 61]) {
    p.rect(x, 8, 3, 27, '#5a6478');
    p.rect(x, 8, 1, 27, '#a8b4c8');
    p.rect(x + 1, 12, 1, 1, K);
    p.rect(x + 1, 30, 1, 1, K);
  }
  p.box(0, 6, 66, 4, '#7a8498', K, '#c8d0de');
  p.rect(2, 31, 3, 3, '#ff5a4a');
  // The cab, rounded, with a slanted windscreen and a short nose.
  const cab = (grow: number, c: (y: number) => string) => {
    for (let y = 3 - grow; y < 36 + grow; y++) {
      const roof = Math.max(0, 3 - (y - 3)) * 1;
      const front =
        y < 6 ? 83 - roof : y < 20 ? 83 + (y - 6) * 0.36 : y < 23 ? 91 : 93;
      const l = 67 + (y < 5 ? 5 - y : 0) - grow;
      p.rect(
        Math.round(l),
        y,
        Math.round(front) + grow - Math.round(l),
        1,
        c(y)
      );
    }
  };
  cab(1, () => K);
  cab(0, (y) => (y < 5 ? red[3] : y < 21 ? red[2] : y < 31 ? red[1] : red[0]));
  // Window and windscreen.
  p.rect(70, 7, 9, 11, K);
  p.rect(71, 8, 7, 9, '#5a9ac8');
  p.rect(71, 8, 7, 3, '#a8dcf4');
  for (let i = 0; i < 4; i++) p.rect(76 - i, 11 + i, 1, 2, '#e8f8ff');
  for (let y = 7; y < 18; y++)
    p.rect(
      Math.round(81 + (y - 7) * 0.36),
      y,
      3,
      1,
      y < 10 ? '#a8dcf4' : '#5a9ac8'
    );
  // Door, handle, a stripe, headlight, grille and bumper.
  p.rect(69, 6, 1, 26, red[0]);
  p.rect(79, 6, 1, 26, red[0]);
  p.rect(70, 23, 23, 2, CREAM);
  p.rect(75, 20, 3, 1, CREAM);
  p.box(89, 25, 5, 5, '#ffd35c', K, '#fff4b0');
  p.box(84, 33, 12, 5, '#a8b4c8', K, '#e8ecf4');
  // Mirror and exhaust.
  p.box(84, 9, 3, 6, '#3a3548', K);
  for (const x of [15, 78]) {
    // Wheel arch, tyre, rim and nuts.
    p.disc(x, 38, 9, K);
    p.disc(x, 38, 8, '#2c2838');
    p.disc(x, 38, 6, '#4a4458');
    p.disc(x, 38, 4, '#c8d0de');
    p.disc(x, 38, 2, '#7a8498');
    p.rect(x - 0.5, 34.5, 1, 1, K);
    p.rect(x - 0.5, 40.5, 1, 1, K);
    p.rect(x - 3.5, 37.5, 1, 1, K);
    p.rect(x + 2.5, 37.5, 1, 1, K);
  }
});

/* Shopify: the assistant is the crane. It takes stock off the truck, shelves it
 * and pulls the shutter down once the order is complete. */
export function shopify(p: Pen, s: MachineState) {
  const loop = moved(s, 0.3, 5, 1) % 5;
  const n = Math.floor(loop);
  const u = loop - n;
  const slots: Point[] = [
    [52, 0],
    [90, 0],
    [52, -38],
    [90, -38],
  ];
  const kinds = [0, 1, 7, 5];
  const carrying = n < 4;
  const [tx, floor] = slots[Math.min(3, n)];
  const from = -84;
  const x = carrying
    ? from + (tx - from) * (span(u, 0.34, 0.58) - span(u, 0.84, 1))
    : from;
  // The hook goes down into the truck, up, down into the shelf, up.
  const high = -88;
  const deep = carrying
    ? (span(u, 0, 0.14) - span(u, 0.2, 0.34)) * 50 +
      (span(u, 0.58, 0.72) - span(u, 0.76, 0.86)) * (floor - 31 - high)
    : 0;
  const y = high + deep;
  const held = carrying && u > 0.15 && u < 0.77;
  // The box leaps the last bit up to the magnet, and drops off it again.
  const gap = 3 * (1 - span(u, 0.15, 0.17) + span(u, 0.74, 0.77));

  // Rack.
  p.rect(32, -84, 78, 84, '#1f3526');
  slots.slice(0, 4).forEach(([sx, sy], i) => {
    // Gone by the time the shutter opens again.
    if (loop >= i + 0.77 && loop < 4.5) crate(p, sx - 12, sy - 4, 24, kinds[i]);
  });
  // The load waits in the truck, all of it behind the side, and is lifted out.
  if (carrying && u <= 0.15) crate(p, from - 12, -11, 24, kinds[n]);
  const hook = () => {
    if (held) crate(p, x - 12, y + 24 + gap, 24, kinds[n]);
    p.rect(x - 1, -106, 1, y + 92, '#8d93a6');
    p.rect(x, -106, 1, y + 92, '#5a5468');
    magnet(p, x, y - 13, held ? 1 : 0, s.t);
  };
  // Down into the truck behind its side, but down in front of the shelves.
  if (x < -20) hook();
  truck(p, -117, -47, 0);
  // Rack front.
  for (const sx of [30, 68, 106]) {
    p.box(sx, -86, 5, 86, '#3a6a9a', K, '#6a9aca');
    for (let k = 0; k < 9; k++) p.rect(sx + 2, -80 + k * 9, 1, 3, K);
  }
  for (const sy of [-3, -41]) p.box(30, sy, 81, 4, '#e07a2c', K, '#ffb070');
  if (x >= -20) hook();
  // Shutter: down, hides the crates while they leave, and up again.
  if (n === 4) {
    const shut = span(u, 0.05, 0.4) - span(u, 0.62, 0.95);
    const h = Math.round(shut * 82);
    inside(p, 32, -84, 78, h, () => {
      p.rect(32, -84, 78, 84, '#8d93a6');
      for (let k = -84; k < 0; k += 6) {
        p.rect(32, k, 78, 1, '#d7dbe6');
        p.rect(32, k + 5, 78, 1, '#5a5468');
      }
      p.box(48, -56, 46, 18, '#2e7d4f', K, '#5ec26a');
      p.text('shipped', 71, -53, '#c8ffce', { align: 'center' });
    });
    if (h > 2) p.rect(32, -84 + h - 2, 78, 2, K);
  }
  // Gantry beam with its trolley, which is the assistant.
  p.box(-114, -122, 230, 9, '#ffc93d', K, '#fff0a8', '#c8962c');
  for (let k = -110; k < 112; k += 14)
    p.poly(
      [
        [k, -114],
        [k + 5, -114],
        [k + 9, -121],
        [k + 4, -121],
      ],
      '#3a3248'
    );
  p.box(x - 16, -118, 32, 20, '#3a4a5a', K, '#8aa4ba', '#22303c');
  p.rect(x - 12, -114, 24, 11, '#10201a');
  const look = held ? Math.sign(tx - x) : 0;
  const lid = blink(s.t + 0.2, 0.18) || s.t % 2.9 > 0.12 ? 5 : 1;
  p.rect(x - 7 + look, -111 + (5 - lid), 4, lid, '#7affa8');
  p.rect(x + 3 + look, -111 + (5 - lid), 4, lid, '#7affa8');
  for (const w of [-10, 10]) {
    p.disc(x + w, -122, 4, K);
    p.disc(x + w, -122, 2, '#d7dbe6');
  }
  // It says what it is doing.
  const talk = carrying
    ? ['move these', 'to Ottawa', 'order more', 'on its way'][n]
    : 'done!';
  const bw = p.width(talk) + 12;
  // On the side with more room, and not while it is on its way.
  const right = x < -20;
  const left = right ? x + 22 : x - 22 - bw;
  const loud = carrying
    ? right
      ? span(u, 0.03, 0.08) - span(u, 0.32, 0.38)
      : span(u, 0.54, 0.6) - span(u, 0.82, 0.88)
    : span(u, 0.03, 0.1) - span(u, 0.88, 0.96);
  p.g.save();
  p.g.globalAlpha = loud;
  bubble(p, left, -106, bw, 16, right ? left + 8 : left + bw - 8);
  p.text(talk, left + bw / 2, -104, '#1f5a38', { align: 'center' });
  p.g.restore();
  lever(p, 8, s);
}

/** A cog with square teeth, made of pixels and turned as one piece. */
const cog = (r: number, teeth: number, [dark, mid, light]: readonly string[]) =>
  art(r * 2 + 5, r * 2 + 5, r + 2.5, r + 2.5, (p) => {
    const at = (x: number, y: number, grow: number) => {
      const far = Math.hypot(x, y);
      const tooth = Math.cos(Math.atan2(y, x) * teeth) > 0;
      return far < (tooth ? r : r - 2.6) + grow;
    };
    const m = r + 2;
    for (let y = -m; y <= m; y++)
      for (let x = -m; x <= m; x++) {
        const far = Math.hypot(x, y);
        if (!at(x, y, 1)) continue;
        const hole = far < r * 0.24;
        const rim = far > r * 0.42 && far < r * 0.52;
        const c =
          !at(x, y, 0) || hole
            ? K
            : rim
              ? dark
              : x + y < -r * 0.5
                ? light
                : mid;
        p.rect(m + x, m + y, 1, 1, c);
      }
  });
const cogs = {
  large: cog(12, 14, ['#8a4a10', '#d98a1f', '#ffc93d']),
  small: cog(8, 9, ['#5a5468', '#a8adbe', '#e8ecf4']),
  tiny: cog(7, 7, ['#7a3a2c', '#c8704c', '#ff9a6a']),
};

/* Owl: the compiler is one. It swallows source, drops ones and zeroes down the
 * slide, and the optimizer presses them into gold. */
export function owl(p: Pen, s: MachineState) {
  const hot = s.run < 6;
  const t = moved(s, 1, 12, 1);
  const cx = -72;
  const beat = (t * 0.8) % 1;
  // Opens for every word that gets there.
  const gulp = Math.max(0, Math.cos(beat * Math.PI * 2 + 0.5)) * 7;
  const flap = hot ? Math.sin(s.t * 18) * 9 : Math.sin(s.t * 1.5) * 1.5;

  // Tail, legs, perch.
  p.box(cx - 34, -9, 72, 9, '#5a3448', K, '#a06a72');
  for (const f of [-14, 10]) {
    p.rect(cx + f, -18, 5, 9, '#d98a1f');
    for (const q of [-3, 1, 5]) p.rect(cx + f + q, -11, 3, 4, '#ffc93d');
  }
  // Wings of riveted plates behind the body.
  for (const side of [-1, 1]) {
    const tip = cx + side * (37 + Math.abs(flap) * 0.6);
    p.poly(
      [
        [cx + side * 20, -74],
        [tip, -58 - flap],
        [tip - side * 3, -34 - flap],
        [cx + side * 20, -24],
      ],
      K
    );
    p.poly(
      [
        [cx + side * 20, -72],
        [tip - side * 2, -57 - flap],
        [tip - side * 5, -36 - flap],
        [cx + side * 20, -26],
      ],
      '#8a4a30'
    );
    for (let q = 0; q < 3; q++)
      p.line(
        cx + side * 23,
        -62 + q * 11,
        tip - side * 5,
        -52 + q * 7 - flap,
        '#c47c50'
      );
  }
  ball(p, cx, -52, 27, 38, ['#7c4a3c', '#b8713e', '#d89a5c']);
  // Belly window with the passes turning inside.
  p.disc(cx, -36, 16, K);
  p.disc(cx, -36, 14, '#2a1826');
  gear(p, cx - 5, -39, 7, t * 2, '#d7dbe6');
  gear(p, cx + 6, -31, 5, -t * 2.8 + 0.4, '#ffc93d');
  p.rect(cx - 9, -46, 4, 1, '#fff4dc');
  // Face.
  for (const side of [-1, 1]) {
    p.poly(
      [
        [cx + side * 24, -98],
        [cx + side * 7, -84],
        [cx + side * 22, -74],
      ],
      K
    );
    p.poly(
      [
        [cx + side * 22, -95],
        [cx + side * 9, -84],
        [cx + side * 21, -77],
      ],
      '#7c4a3c'
    );
    const ex = cx + side * 12;
    p.disc(ex, -74, 13, K);
    p.disc(ex, -74, 12, '#f0d8b0');
    gear(p, ex, -74, 9, side * t * 1.6, hot ? '#ffc93d' : '#d98a1f');
    p.disc(ex, -74, 5, K);
    p.rect(ex - 3, -77, 2, 2, '#ffffff');
    // The lid comes down and goes up again.
    const lid = Math.round(
      Math.sin(Math.min(1, (s.t % 3.4) / 0.26) * Math.PI) * 25
    );
    if (lid > 0) {
      inside(p, ex - 13, -87, 26, lid, () => p.disc(ex, -74, 12, '#b8713e'));
      const reach = Math.floor(Math.sqrt(Math.max(0, 144 - (lid - 13) ** 2)));
      p.rect(ex - reach, -88 + lid, reach * 2, 1, K);
    }
  }
  const beak = (top: number, half: number, long: number, c: string) => {
    for (const [grow, color] of [
      [2, K],
      [0, c],
    ] as const)
      p.poly(
        [
          [cx - half - grow, top - grow / 2],
          [cx + half + grow, top - grow / 2],
          [cx, top + long + grow],
        ],
        color
      );
  };
  if (gulp > 1) p.rect(cx - 5, -67, 10, 4 + gulp, '#5a1c18');
  beak(-64 + gulp, 5, 6, '#d98a1f');
  // Source comes in from the left, below the eyes, and goes into the beak.
  const words = ['let', 'fn', 'x*7', '{ }', 'if'];
  for (let k = 0; k < 3; k++) {
    const v = (t * 0.8 + k) / 3;
    const n = Math.floor(v) * 3 + 3 - k;
    const w = v % 1;
    const q = 1 - w;
    const x = q * q * -124 + 2 * q * w * -122 + w * w * cx;
    const y = q * q * -116 + 2 * q * w * -46 + w * w * -66;
    p.g.save();
    p.g.globalAlpha = Math.min(1, w * 6, (1 - w) * 14);
    p.text(words[n % 5], x, y, '#ffe9c4', { align: 'center', outline: K });
    p.g.restore();
  }
  beak(-70, 6, 10 - gulp * 0.3, '#ffc93d');
  p.rect(cx - 4, -69, 5, 1, '#fff0a8');

  // Bits tumble down the slide.
  const slide = (x: number) => -52 + (x + 48) * 0.1;
  const bit = (n: number) => (hash(n, 2) > 0.5 ? '1' : '0');
  p.line(-40, slide(-40) + 14, -34, 0, '#3a1f33', 3);
  p.line(-6, slide(-6) + 14, -6, 0, '#3a1f33', 3);
  p.line(-50, slide(-50) + 11, 14, slide(14) + 11, K, 6);
  p.line(-50, slide(-50) + 11, 14, slide(14) + 11, '#a06a72', 4);
  p.line(-50, slide(-50) + 9, 14, slide(14) + 9, '#e0a898');
  // The mouths, a good deal taller than what goes through them.
  p.poly(
    [
      [-2, -70],
      [12, -64],
      [12, -38],
      [-2, -34],
    ],
    K
  );
  p.poly(
    [
      [0, -67],
      [10, -62],
      [10, -40],
      [0, -37],
    ],
    '#5c3010'
  );
  p.rect(-2, -71, 3, 38, '#ffe08a');
  inside(p, -48, -80, 58, 80, () => {
    for (let k = 0; k < 6; k++) {
      const v = (t * 0.32 + k / 6) % 1;
      const lap = Math.floor(t * 0.32 + k / 6);
      const x = -58 + v * 76;
      p.text(
        bit(lap * 6 + k),
        x,
        slide(x) - 1 - Math.abs(Math.sin(v * 22)) * 3,
        '#e8e4f0',
        { align: 'center', outline: K }
      );
    }
  });
  p.box(-54, -66, 9, 30, '#7c4a3c', K, '#d89a5c');

  // The optimizer: a stove with two rollers on top of the fire.
  p.g.save();
  for (let k = 0; k < 3; k++) {
    const v = (t * 0.5 + k / 3) % 1;
    p.g.globalAlpha = 0.45 * (1 - v);
    p.disc(42 + Math.sin(v * 5 + k) * 4, -108 - v * 22, 3 + v * 6, '#e8d8c8');
  }
  p.g.restore();
  p.box(37, -108, 11, 18, '#5a5468', K, '#8d93a6');
  p.rect(35, -110, 15, 4, '#8d93a6');
  p.box(8, -92, 50, 92, '#d98a1f', K, '#ffe08a', '#8a4a10');
  p.rect(9, -4, 48, 3, '#8a4a10');
  p.text('-O2', 33, -89, K, { align: 'center' });
  // Behind the glass: cogs that mesh, driven by a piston, and a press.
  p.box(11, -77, 44, 50, '#2a1826', K, '#17111f', '#5a3a2a');
  inside(p, 12, -76, 42, 48, () => {
    const a = t * 1.5;
    cogs.large(p, 26, -56, a);
    cogs.small(p, 43, -64, (-a * 14) / 9 + 0.35);
    cogs.tiny(p, 44, -49, (a * 14) / 7);
    const push = Math.sin(a * 2);
    p.rect(20, -32 - push * 3, 5, 14, '#8d93a6');
    p.rect(20, -32 - push * 3, 1, 14, '#d7dbe6');
    p.line(
      22,
      -31 - push * 3,
      26 + Math.cos(a) * 7,
      -56 + Math.sin(a) * 7,
      '#d7dbe6',
      2
    );
    p.box(30, -36 + Math.max(0, push) * 4, 22, 5, '#d98a1f', K, '#ffe08a');
    p.rect(39, -44, 4, 9 + Math.max(0, push) * 4, '#8d93a6');
    if (push > 0.8)
      for (let k = 0; k < 4; k++)
        p.rect(
          32 + k * 6,
          -31 + hash(k, Math.floor(s.t * 20)) * 4,
          2,
          1,
          '#fff4b0'
        );
  });
  p.line(15, -40, 25, -74, 'rgba(255,255,255,0.18)', 2);
  p.box(14, -24, 38, 18, K, '#8a4a10');
  const f = Math.floor(s.t * (hot ? 14 : 9));
  for (let k = 0; k < 3; k++)
    flames[(f + k * 3) % 4](
      p,
      22 + k * 11,
      -7,
      0,
      k % 2 ? -1 : 1,
      (hot ? 1.4 : 1.1) - (k % 2) * 0.2
    );
  for (const x of [23, 32, 41]) p.rect(x, -23, 2, 16, '#8a4a10');
  // Gold hops out and stays where it lands. The heap sinks as slowly as it
  // grows, down into the box.
  p.rect(80, -40, 36, 34, '#3a2230');
  const made = t * 1.1;
  const heap = (n: number) => 87 + ((n * 3) % 4) * 7.4;
  inside(p, 78, -80, 40, 80, () => {
    for (let n = Math.floor(made) - 2; n > made - 26; n--) {
      const y = -30 + (made - n - 2) * 1.7;
      p.head(bit(n), heap(n), y - 9, n % 3 ? '#ffc93d' : '#ffe08a', {
        align: 'center',
        outline: '#8a4a10',
      });
    }
  });
  for (let k = 0; k < 2; k++) {
    const n = Math.floor(made) - k;
    const v = (made - n) / 2;
    const x = 56 + (heap(n) - 56) * v;
    const y = -52 + 22 * v - Math.sin(v * Math.PI) * 26;
    p.head(bit(n), x, y - 9, '#ffc93d', {
      align: 'center',
      outline: '#8a4a10',
    });
  }
  p.box(54, -66, 11, 28, '#5c3010', K, '#ffe08a');
  p.rect(63, -68, 3, 32, '#ffe08a');
  // Front of the box, planks held by two iron bands.
  p.box(78, -26, 40, 26, '#a9713f', K, '#e0a868', '#6b4128');
  for (const y of [-18, -10]) p.rect(79, y, 38, 1, '#6b4128');
  for (const x of [83, 108]) {
    p.rect(x, -26, 5, 26, '#5a5468');
    p.rect(x, -26, 1, 26, '#8d93a6');
  }
  p.box(92, -18, 12, 10, '#ffc93d', K, '#fff0a8', '#b8761c');
  p.rect(96, -15, 4, 3, K);
  lever(p, 70, s);
}

/* wary: values queue up, one stops in the arch and is scanned from top to
 * bottom, and only then goes on. The trapdoor waits one stop further. */
export function wary(p: Pen, s: MachineState) {
  const items: [string, boolean][] = [
    ['"me@x"', true],
    ['-1', false],
    ['42', true],
    ['""', false],
    ['[1,2]', true],
  ];
  const gap = 52;
  const deck = -18;
  const steps = moved(s, 0.4, items.length, 1);
  const u = steps % 1;
  const go = span(u, 0, 0.4);
  const walk = u < 0.4;
  const gone = gap * (Math.floor(steps) + go);
  const scan = Math.max(0, Math.min(1, (u - 0.46) / 0.32));
  const known = u > 0.8;
  const rearm = span(u, 0.84, 0.99);
  const queue = items.map(([v, ok], i) => ({
    v,
    ok,
    i,
    x: -153 + ((i * gap + gone) % (gap * items.length)),
  }));
  const at = (x: number) =>
    queue.find((item) => Math.abs(item.x - x) < (walk ? 0 : 1));
  const judged = at(3);
  const next = at(55);
  const falling = next && !next.ok ? Math.max(0, u - 0.46) : 0;
  const open = next && !next.ok ? span(u, 0.41, 0.46) - span(u, 0.8, 0.95) : 0;

  for (const x of [-104, 104]) {
    panel(p, x - 13, -74, 26, 58, ['#33373c', '#5c6168', '#a0a6ac'], false);
    p.rect(x - 8, -62, 16, 46, '#1e2124');
  }
  p.rect(38, deck, 36, 18, '#0e0f12');
  inside(p, -103, -90, 206, 90, () => {
    for (const { v, ok, i, x } of queue) {
      const leaving = u < 0.2;
      const seen = x > 4 || (x > 2 && (known || leaving));
      const fall = !ok && x > 54 && x < 56 ? falling : 0;
      if (!ok && (x > 56 || (x > 54 && leaving))) continue;
      // Hangs there for a moment before it goes.
      const y = deck - 24 + Math.max(0, fall - 0.05) ** 2 * 700;
      if (y > 0) continue;
      const step = walk ? Math.sin(go * Math.PI * 5 + i) : 0;
      const w = Math.max(20, p.width(v) + 8);
      const cheer = ok && x > 2 && x < 4 && known;
      const top =
        y -
        (cheer ? Math.abs(Math.sin((u - 0.8) * 32)) * 5 : 0) -
        Math.abs(step) * 1.5;
      for (const side of [-1, 1]) {
        const swing = fall ? side * 2 + Math.sin(s.t * 30) : side * step * 4;
        p.line(x + side * 4, top + 17, x + side * 4 + swing, top + 23, K, 2);
        p.rect(x + side * 4 + swing - 1, top + 22, 4, 2, K);
      }
      const arms = fall ? -9 + Math.sin(s.t * 40) * 2 : cheer ? -8 : 3;
      for (const side of [-1, 1])
        p.line(
          x + (side * w) / 2,
          top + 9,
          x + side * (w / 2 + 4),
          top + 9 + arms + side * step * 2,
          K,
          2
        );
      p.box(
        x - w / 2,
        top,
        w,
        18,
        seen ? (ok ? '#d2f4c8' : '#ffc8c0') : CREAM,
        K,
        '#ffffff',
        '#c8b89a'
      );
      p.text(v, x, top + 6, K, { align: 'center' });
      const shut = (s.t * 0.4 + i * 0.3) % 1 < 0.05;
      // The one in the arch follows the beam with its eyes.
      const look = x > 2 && x < 4 && scan > 0 && !known ? scan * 2 - 1 : 0;
      for (const side of [-1, 1])
        p.rect(x + side * 4 - 1, top + 3 + look, 2, shut ? 1 : fall ? 3 : 2, K);
    }
  });

  // The arch. Its bar goes down with the beam, then back up without it.
  const bar = deck - 30 + (known ? 1 - rearm : scan) * 28;
  const lit = scan > 0 && !known;
  if (lit) {
    p.poly(
      [
        [-20, bar],
        [26, bar],
        [26, bar + 2],
        [-20, bar + 2],
      ],
      '#ff6a5a'
    );
    p.rect(-20, bar - 4, 46, 4, 'rgba(255,90,90,0.22)');
    p.rect(-20, bar + 2, 46, 3, 'rgba(255,90,90,0.3)');
  }
  for (const x of [-33, 27]) {
    panel(p, x - 1, -98, 14, 82, ['#24282e', '#4a5058', '#9aa0a8'], false);
    p.rect(x + 4, -90, 4, 70, K);
    p.rect(x + 5, -90, 1, 70, '#6b7076');
    p.box(x + 1, bar - 3, 10, 8, lit ? '#ff6a5a' : '#8b9094', K, '#ffffff');
  }
  // Tape on both ends of the sign.
  panel(p, -42, -114, 90, 23, ['#a87a1c', '#ffc93d', '#fff0a8'], false);
  for (const from of [-39, 24])
    inside(p, from, -111, 20, 16, () => {
      p.rect(from, -111, 20, 16, '#2a2a30');
      for (let k = -2; k < 4; k++)
        p.poly(
          [
            [from + k * 9, -95],
            [from + k * 9 + 5, -95],
            [from + k * 9 + 15, -111],
            [from + k * 9 + 10, -111],
          ],
          '#ffc93d'
        );
    });
  p.text('wary', 3, -108, K, { align: 'center' });
  const verdict = known && judged ? judged.ok : undefined;
  for (const [x, on, c] of [
    [-26, verdict === false, '#ff5a4a'],
    [32, verdict === true, '#7af08a'],
  ] as const) {
    p.disc(x, -118, 5, K);
    p.disc(x, -118, 4, on ? c : '#3a3a40');
    if (on) {
      p.g.save();
      p.g.globalAlpha = 0.3;
      p.disc(x, -118, 10, c);
      p.g.restore();
    }
  }
  if (verdict !== undefined) {
    const up = span(u, 0.8, 0.88);
    p.g.save();
    p.g.globalAlpha = up - span(u, 0.94, 1);
    p.text(
      verdict ? 'valid' : 'nope',
      3,
      -82 - up * 6,
      verdict ? '#7af08a' : '#ff8a7a',
      {
        align: 'center',
        outline: K,
      }
    );
    p.g.restore();
  }

  // Walkway in front, with the two flaps of the trapdoor.
  p.box(-116, deck, 154, 18, '#6b7076', K, '#b9bec2', '#3c4148');
  p.box(74, deck, 43, 18, '#6b7076', K, '#b9bec2', '#3c4148');
  p.box(38, deck + 8, 36, 10, '#6b7076', K, undefined, '#3c4148');
  p.rect(-112, -6, 146, 2, '#c8a23c');
  p.rect(78, -6, 35, 2, '#c8a23c');
  for (const side of [-1, 1]) {
    p.g.save();
    p.g.translate(56 + side * 18, deck + 2);
    p.g.rotate(-side * open * 1.45);
    p.rect(side > 0 ? -18 : 0, -2, 18, 5, K);
    p.rect(side > 0 ? -17 : 1, -1, 16, 3, '#ffc93d');
    p.g.restore();
  }
  // Whoever walks through pushes the curtains along; then they swing, each
  // time a bit less, until the next one comes.
  const after = Math.exp(-0.6 * 5.5);
  const swing =
    u < 0.4
      ? after + (1 - after) * span(u, 0, 0.3)
      : Math.exp(-(u - 0.4) * 5.5);
  for (const x of [-104, 104]) {
    const lean =
      Math.sin(go * Math.PI) * 5 + Math.sin(s.t * 6.5 + x) * swing * 3.5;
    curtain(p, x, -64, 20, 43, lean, s.t * 1.5 + x, [
      '#8a2f3c',
      '#c04a50',
      '#e88878',
    ]);
  }
  lever(p, -64, s);
}

const formats = [
  ['json', '#ffc93d'],
  ['yaml', '#6ad08a'],
  ['toml', '#ff8a7a'],
  ['cbor', '#7ac0ff'],
  ['msg', '#c89aff'],
] as const;
/** Which slice of the dial a pixel is in, and whether it is on a line. */
function sliceAt(dx: number, dy: number) {
  const turn = Math.atan2(dx, -dy) / (Math.PI * 2);
  const at = (((turn * 5 + 0.5) % 5) + 5) % 5;
  const off = Math.min(at % 1, 1 - (at % 1)) * Math.hypot(dx, dy) * 1.25;
  return { n: Math.floor(at), line: off < 0.8 };
}
const labels: Point[] = [
  [0, -25],
  [18, -11],
  [12.5, 11],
  [-13, 11],
  [-17, -11],
];
const label = (p: Pen, i: number, x = 40, y = 40, outline?: string) =>
  p.text(formats[i][0], x + labels[i][0], y + labels[i][1], K, {
    align: 'center',
    outline,
  });
const face = (p: Pen, only?: number) => {
  for (let y = -33; y <= 33; y++)
    for (let x = -33; x <= 33; x++) {
      const r = Math.hypot(x, y);
      const { n, line } = sliceAt(x, y);
      if (r > 33 || line || (only !== undefined && n !== only)) continue;
      const lit = only !== undefined || r > 28;
      p.rect(40 + x, 40 + y, 1, 1, lit ? formats[n][1] : '#f0e6cc');
    }
  if (only === undefined) formats.forEach((_, i) => label(p, i));
  else label(p, only);
};
const dial = art(81, 81, 40.5, 40.5, (p) => {
  p.disc(40, 40, 39, K);
  p.disc(40, 40, 37, '#e0a040');
  p.disc(39, 39, 35, '#ffd98a');
  p.disc(40, 40, 34, K);
  face(p);
});
const slices = formats.map((_, i) =>
  art(81, 81, 40.5, 40.5, (p) => face(p, i))
);
const needle = art(11, 44, 5.5, 34.5, (p) => {
  // A stepped tip, a straight shaft, a round hub and a short tail.
  const rows = [0, 1, 2, 3, 3, 3, 1];
  rows.forEach((h, y) => p.rect(5 - h - 1, y, h * 2 + 3, 1, K));
  p.rect(3, 7, 5, 36, K);
  rows.forEach((h, y) => y && p.rect(5 - h, y, h * 2 + 1, 1, '#e23d3d'));
  p.rect(4, 6, 3, 36, '#e23d3d');
  p.rect(4, 3, 1, 38, '#ff8a80');
  p.disc(5, 34, 5, K);
  p.disc(5, 34, 4, '#d98a1f');
  p.disc(5, 34, 2, '#ffe08a');
});

/* axum-codec: the hand turns to the format that was asked for, and the same
 * value comes back in it. */
export function axum(p: Pen, s: MachineState) {
  const kinds = [
    ['json', '{ "n": 7 }', '#ffc93d'],
    ['yaml', 'n: 7', '#6ad08a'],
    ['toml', 'n = 7', '#ff8a7a'],
    ['cbor', 'a1 61 6e 07', '#7ac0ff'],
    ['msgpack', '81 a1 6e 07', '#c89aff'],
  ] as const;
  // Not in order, so that the hand has somewhere to go.
  const asked = [0, 2, 4, 1, 3];
  const loop = moved(s, 0.3, 5, 1);
  const n = Math.floor(loop) % 5;
  const u = loop % 1;
  const pick = asked[n];
  const [name, body, c] = kinds[pick];
  const slice = (Math.PI * 2) / 5;
  // Two slices on every time, past the mark a little and back.
  const turn = span(u, 0.16, 0.4);
  const settle =
    u > 0.4 ? Math.sin((u - 0.4) * 60) * Math.exp((0.4 - u) * 26) : 0;
  const angle = (n - 1 + turn) * 2 * slice + settle * 0.16;
  const locked = u > 0.4;

  // The value on its way through the pipe under the dial; it never changes.
  p.box(-112, -26, 224, 18, '#345a9c', K, '#7aa4e0', '#1a2f60');
  p.rect(-110, -23, 220, 12, '#16224a');
  for (const [from, to, a, b] of [
    [-120, -30, 0.02, 0.4],
    [30, 120, 0.4, 0.78],
  ] as const) {
    if (u < a || u > b) continue;
    const x = from + (to - from) * ((u - a) / (b - a));
    inside(p, -112, -26, 224, 18, () => {
      p.ellipse(x, -17, 9, 6, K);
      p.ellipse(x, -17, 8, 5, '#ffe08a');
      p.rect(x - 5, -21, 6, 1, '#fff8dc');
      p.text('7', x, -22, K, { align: 'center' });
    });
  }
  // Glass, held by rings.
  p.rect(-110, -22, 220, 1, 'rgba(190,220,255,0.45)');
  for (const x of [-90, -62, 56, 84])
    p.box(x, -28, 6, 22, '#26407a', K, '#5080c0');
  for (const x of [-116, 104]) p.box(x, -30, 12, 26, '#26407a', K, '#5080c0');
  for (const x of [-115, 105]) p.box(x, -5, 10, 5, '#1a2348', K);
  // Cabinet.
  panel(p, -44, -106, 88, 106, ['#16285a', '#2c4a8c', '#7aa4e0']);
  p.box(-36, -12, 72, 8, '#1a2348', K);
  for (let i = 0; i < 5; i++)
    p.rect(
      -31 + i * 14,
      -10,
      8,
      3,
      i === pick && locked ? kinds[i][2] : '#33406a'
    );
  // The dial: one coloured slice for each format, the one asked for lit.
  dial(p, 0, -60);
  if (locked) slices[pick](p, 0, -60);
  needle(p, 0, -60, angle);
  // Its name stays readable under the hand.
  if (locked) label(p, pick, -0.5, -60.5, c);
  // The question goes in on the left.
  const ask = span(u, 0, 0.12) - span(u, 0.86, 0.97);
  p.box(-54, -84, 12, 40, '#26407a', K, '#5080c0');
  inside(p, -116, -84, 64, 44, () => {
    const x = -52 - ask * 60;
    p.box(x, -78, 68, 28, CREAM, K, '#ffffff', '#d8c8a8');
    p.rect(x + 1, -77, 4, 26, c);
    p.text('Accept:', x + 8, -76, '#8a7a8a');
    p.text(name, x + 8, -65, '#26407a');
  });
  // The answer rolls out on the right.
  const out = span(u, 0.46, 0.7) - span(u, 0.88, 0.99);
  const w = 70;
  p.box(42, -84, 12, 40, '#26407a', K, '#5080c0');
  inside(p, 52, -84, 66, 44, () => {
    const x = 52 - w + out * (w - 5);
    p.box(x, -78, w, 28, CREAM, K, '#ffffff', '#d8c8a8');
    p.rect(x + 1, -77, w - 2, 5, c);
    p.text(body, x + w / 2, -68, '#26304a', { align: 'center' });
  });
  lever(p, 70, s);
}
