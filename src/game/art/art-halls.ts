/*
 * What the halls of fame are made of, and the models of the hackathon wins:
 * each is a small piece of its game, about 110 by 70 pixels, standing on 0.
 */
import { painted } from '../engine/easel.ts';
import { moonBall } from '../machines/machines-more.ts';
import {
  both,
  dots,
  limb,
  mould,
  outline,
  oval,
  ramps,
  rivet,
  slab,
  TURN,
  without,
  type Point,
  type Ramp,
  type Shape,
} from '../engine/mould.ts';
import { art, ease, inside, K, span } from '../engine/parts.ts';
import { BAYER, context, hash, makeCanvas, Pen } from '../engine/pix.ts';
import { burger, camera } from './props.ts';

type Emblem = (p: Pen, t: number) => void;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Up and down again while `u` goes from 0 to 1. */
const bump = (u: number) => Math.sin(clamp(u, 0, 1) * Math.PI);
/** How far along a throw is that starts and ends at 0 and goes `high` up. */
const arc = (u: number, high: number) => -4 * high * u * (1 - u);

/* --- Guard: servers on scales, and a shield under whoever comes. ---------- */

const beam = art(104, 20, 52, 11, (p) => {
  const { brass, blue, steel } = ramps;
  mould(
    p,
    outline([
      [5, 9],
      [26, 7],
      [43, 4],
      [61, 4],
      [78, 7],
      [99, 9],
      [99, 13],
      [78, 13],
      [61, 18],
      [43, 18],
      [26, 13],
      [5, 13],
    ]),
    brass,
    4
  );
  mould(p, oval(52, 11, 6), blue, 5);
  for (const x of [5, 99]) mould(p, oval(x, 11, 3.6), steel, 3);
});
const link = art(5, 6, 2.5, 0, (p) =>
  mould(
    p,
    without(oval(2.5, 3, 2.4, 3), oval(2.5, 3, 0.8, 1.4)),
    ramps.brass,
    2
  )
);
const server = art(34, 44, 17, 0, (p) => {
  const { blue, brass, slate, steel } = ramps;
  mould(
    p,
    outline([
      [4, 3],
      [30, 3],
      [25, 11],
      [9, 11],
    ]),
    brass,
    4
  );
  mould(p, slab(2, 1, 30, 5, 2), brass, 3);
  for (const x of [6, 22]) mould(p, slab(x, 38, 6, 5, 1), slate, 2);
  mould(p, slab(4, 10, 26, 30, 4), blue, 5);
  mould(p, slab(7, 14, 20, 14, 3), slate, 2);
  p.round(9, 16, 16, 10, 2, '#101a34');
  for (let k = 0; k < 5; k++) p.rect(9 + k * 3, 34, 2, 3, K);
  for (const x of [6, 26]) rivet(p, x, 31, steel);
});
const dome = art(40, 26, 20, 5, (p) => {
  const { blue, brass, wood } = ramps;
  mould(p, slab(17, 9, 6, 14, 1), wood, 3);
  mould(p, slab(10, 20, 20, 5, 2), brass, 3);
  const arch = (r: number) => oval(20, 24, r * 1.12, r);
  mould(p, without(arch(20), arch(13), slab(-6, 14, 52, 14, 0)), brass, 4);
  mould(p, without(arch(18), arch(15), slab(-6, 13, 52, 14, 0)), blue, 2);
});
/** Somebody small, looking at us. */
const folk = (cloth: Ramp, hair: string, skin: string) =>
  art(14, 20, 7, 10, (p) => {
    mould(p, both(slab(4, 13, 3, 6, 1), slab(8, 13, 3, 6, 1)), ramps.slate, 2);
    mould(p, slab(3, 8, 9, 8, 3), cloth, 4);
    p.disc(7, 5, 5, K);
    p.disc(7, 5, 4, skin);
    p.rect(4, 1, 7, 3, hair);
    p.rect(3, 2, 1, 4, hair);
    p.rect(5, 5, 1, 2, K);
    p.rect(9, 5, 1, 2, K);
  });
const people = [
  folk(ramps.pink, '#3a2430', '#b97a56'),
  folk(ramps.green, '#5a3422', '#ffd0a4'),
  folk(ramps.orange, '#241c2c', '#7a4a34'),
];
const bot = art(18, 20, 9, 11, (p) => {
  const { steel, red } = ramps;
  p.rect(8, 1, 2, 5, K);
  mould(p, oval(9, 2.5, 2.4), red, 2);
  mould(p, both(slab(4, 13, 3, 6, 1), slab(11, 13, 3, 6, 1)), steel, 2, K, -1);
  mould(p, slab(2, 5, 14, 11, 3), steel, 4, K, -0.8);
  p.rect(4, 8, 10, 4, K);
  p.rect(5, 9, 3, 2, '#ff5a4c');
  p.rect(10, 9, 3, 2, '#ff5a4c');
});
const umbrella = art(26, 22, 13, 21, (p) => {
  p.rect(12, 9, 2, 12, K);
  const cloth: Shape = {
    x: 1,
    y: 1,
    w: 24,
    h: 13,
    has: (x, y) =>
      ((x - 13) / 12) ** 2 + ((y - 12) / 10) ** 2 < 1 &&
      y < 12.5 - Math.abs(Math.sin(((x - 1) / 24) * Math.PI * 3)) * 2,
  };
  mould(p, cloth, ramps.red, 7);
  for (const x of [9, 17]) p.rect(x, 4, 1, 7, ramps.red[4]);
});
const guard: Emblem = (p, t) => {
  const turn = t / 2.3;
  const n = Math.floor(turn);
  const u = turn % 1;
  const isBot = n % 3 === 2;
  const side = n % 3 ? 1 : -1;
  // Who got in last still makes their side heavier for a moment.
  const heavy = isBot ? 0 : bump((u - 0.8) / 0.2) * side;
  const lean = Math.sin(t * 0.9) * 0.035 + heavy * 0.06;
  const hit = bump((u - 0.48) / 0.12);
  for (let k = 0; k < 3; k++) link(p, 0, -80 + k * 4);
  // They fall, bounce off the shield, and land in a server or far away.
  const v = clamp((u - 0.5) / 0.35, 0, 1);
  const down = clamp(u / 0.5, 0, 1);
  const x = isBot ? v * -52 : v * 43 * side;
  const y = v
    ? isBot
      ? -30 - v * 95
      : -30 + arc(v, 26) + v * -10
    : -96 + (isBot ? down * down : down) * 66;
  inside(p, -66, -80, 132, 80, () => {
    if (v < 1 && isBot) bot(p, x, y, v * -9);
    else if (v < 1) {
      const sway = v ? 0 : Math.sin(t * 4) * 0.14;
      const open = clamp((0.5 - u) / 0.05, 0, 1);
      if (open) umbrella(p, x + 4, y + 2, sway, open, 1);
      people[Math.floor(n / 3) % 3](p, x, y, v ? v * TURN * side : sway);
    }
  });
  for (const way of [-1, 1]) {
    const ex = way * 47 * Math.cos(lean);
    const ey = -64 + way * 47 * Math.sin(lean);
    for (let k = 0; k < 3; k++) link(p, ex, ey + 2 + k * 4);
    const got = !isBot && way === side ? bump((u - 0.8) / 0.18) : 0;
    server(p, ex, ey + 13, 0, 1 + got * 0.1, 1 - got * 0.08);
    const eyes = ey + 32 - got * 2;
    const shut = (t + way) % 3 > 2.88;
    for (const e of [-4, 3])
      if (got) {
        p.rect(ex + e - 1, eyes, 1, 1, '#7dffc8');
        p.rect(ex + e, eyes - 1, 2, 1, '#7dffc8');
        p.rect(ex + e + 2, eyes, 1, 1, '#7dffc8');
      } else p.rect(ex + e, eyes + +shut, 2, shut ? 1 : 3, '#7dffc8');
    p.rect(ex - 2, eyes + 4, 5, 1, '#7dffc8');
  }
  beam(p, 0, -64, lean);
  dome(p, 0, -20 + hit * 3, 0, 1 + hit * 0.08, 1 - hit * 0.14);
};

/* --- uOttaType: friends on pointers, typing on one typewriter. ------------ */

const typewriter = art(104, 54, 52, 53, (p) => {
  const { teal, steel, brass, slate, red } = ramps;
  for (const x of [10, 82]) mould(p, slab(x, 47, 12, 6, 2), slate, 3);
  for (const x of [28, 76]) {
    mould(p, oval(x, 11, 9, 8), slate, 3);
    mould(p, oval(x, 11, 5.5, 5), red, 3);
  }
  mould(
    p,
    outline([
      [5, 50],
      [99, 50],
      [102, 43],
      [92, 18],
      [82, 11],
      [22, 11],
      [12, 18],
      [2, 43],
    ]),
    teal,
    6
  );
  mould(p, oval(52, 22, 26, 9), brass, 3);
  p.ellipse(52, 22, 23, 6, K);
  for (let i = -5; i <= 5; i++)
    p.line(
      52 + i * 2,
      27,
      52 + i * 4,
      18 + Math.abs(i) * 0.7,
      steel[i % 2 ? 2 : 3]
    );
  mould(p, slab(5, 33, 94, 14, 4), slate, 3);
  p.rect(8, 45, 88, 1, slate[5]);
});
const roller = art(98, 12, 49, 6, (p) => {
  mould(p, slab(8, 1, 82, 10, 3), ramps.slate, 5);
  for (const x of [1, 89]) mould(p, slab(x, 0.5, 8, 11, 2), ramps.brass, 4);
});
const key = art(12, 13, 6, 11, (p) => {
  p.round(0, 1, 12, 12, 2, K);
  p.rect(1, 9, 10, 3, ramps.cream[4]);
  mould(p, slab(1, 1, 10, 9, 2), ramps.cream, 3, null);
});
/** Its tip is at 0. */
const pointers = [ramps.pink, ramps.blue].map((tone) =>
  art(22, 24, 2, 2, (p) =>
    mould(
      p,
      outline([
        [2, 2],
        [19, 13],
        [11, 14.5],
        [7, 21],
      ]),
      tone,
      4
    )
  )
);
const WORDS = ['hello', 'team', 'draft', 'notes', 'type', 'here'];
const LINE = 2.1;
const typo: Emblem = (p, t) => {
  const now = t / LINE;
  const n = Math.floor(now);
  const u = now - n;
  const word = WORDS[n % WORDS.length];
  const beat = clamp(u / 0.72, 0, 1) * word.length;
  const typed = Math.floor(beat);
  // The page goes up a line at the end of each word.
  const feed = ease((u - 0.8) / 0.2);
  inside(p, -28, -80, 57, 29, () => {
    p.box(-26, -84, 52, 40, ramps.cream[1], K, '#ffffff', ramps.cream[3]);
    p.rect(-21, -83, 1, 40, '#f0a0a8');
    for (let k = 0; k < 4; k++) {
      const y = -64 - (k + feed) * 11;
      const own = WORDS[(n - k + WORDS.length * 9) % WORDS.length];
      p.text(
        k ? own : own.slice(0, typed),
        -18,
        y,
        (n - k) % 2 ? '#2f66bc' : '#c23c78'
      );
      p.rect(-25, y + 11, 50, 1, 'rgba(90,120,170,0.25)');
    }
  });
  roller(p, bump((u - 0.8) / 0.2) * -4, -49);
  typewriter(p, 0, 0);
  const spot = (i: number) => -39 + ((i * 3 + n * 2) % 7) * 13;
  const deep = (i: number) =>
    u < 0.72 && i === spot(typed) ? bump((beat % 1) * 1.6 - 0.6) * 3 : 0;
  for (let i = 0; i < 7; i++) key(p, -39 + i * 13, -7 + deep(-39 + i * 13));
  for (const who of [0, 1]) {
    const busy = n % 2 === who;
    const home = who ? 40 : -46;
    const rest = -36 + Math.sin(t * 2.4 + who * 2) * 2.5;
    let [x, y] = [home, rest];
    if (busy && u < 0.72) {
      const go = ease((beat % 1) / 0.6);
      const from = typed ? spot(typed - 1) : home;
      x = from + (spot(typed) - from) * go;
      y = -16 + arc(clamp((beat % 1) / 0.6, 0, 1), 13);
      if (!typed) y += (rest + 16) * (1 - go);
    } else if (busy) {
      const go = ease((u - 0.72) / 0.28);
      const from = spot(word.length - 1);
      x = from + (home - from) * go;
      y = -16 + (rest + 16) * go;
    }
    pointers[who](p, x, y);
    people[who](p, x + 11, y + 1, Math.sin(t * 3 + who) * 0.08);
  }
};

/* --- Mound: moles that hand a letter on, whoever is asleep. --------------- */

const earth: Ramp = [
  '#d8a070',
  '#b07a4e',
  '#8a5a3c',
  '#694230',
  '#4c2f28',
  '#352222',
];
const heap = both(oval(19, 17, 18, 9), slab(1, 15, 36, 5, 2));
const mound = art(38, 22, 19, 19, (p) => {
  mould(p, heap, earth, 5);
  p.ellipse(19, 10, 11, 4, K);
});
const lip = art(38, 22, 19, 19, (p) => {
  mould(
    p,
    without(heap, oval(19, 9, 11, 4.4), slab(0, 0, 38, 10, 0)),
    earth,
    5
  );
  for (const [x, h] of [
    [3, 4],
    [5, 5],
    [31, 5],
    [33, 3],
  ]) {
    p.rect(x, 20 - h, 1, h, '#a4e468');
    p.rect(x + 1, 21 - h, 1, h - 1, '#3c8c44');
  }
});
const mole = art(26, 32, 13, 24, (p) => {
  const { fur, cream, pink, steel, slate, orange } = ramps;
  p.rect(20, 1, 1, 9, steel[2]);
  mould(p, both(oval(13, 14, 8.5, 8), slab(4.5, 14, 17, 17, 5)), fur, 6);
  mould(
    p,
    without(oval(13, 14, 10, 10), oval(13, 15, 8, 8.4), slab(0, 13, 26, 20, 0)),
    slate,
    2
  );
  for (const x of [1, 19]) mould(p, slab(x, 11, 6, 8, 3), orange, 3);
  mould(p, oval(13, 19, 5, 3.6), cream, 3);
  mould(p, oval(13, 17, 2.6, 2), pink, 2);
});
const letter = art(18, 14, 9, 7, (p) => {
  const { cream, red } = ramps;
  mould(p, slab(1, 1, 16, 12, 1), cream, 2);
  for (let k = 0; k < 7; k++)
    for (const x of [2 + k, 15 - k]) p.rect(x, 2 + k * 0.8, 1, 1, cream[4]);
  mould(p, oval(9, 8, 2.6), red, 2);
});
const lawn = art(124, 40, 62, 38, (p) => {
  mould(p, both(oval(62, 34, 60, 30)), ramps.green, 14, K, -0.4);
  p.g.clearRect(0, 39, 124, 1);
  for (let i = 0; i < 26; i++) {
    const x = 8 + hash(i, 1, 3) * 106;
    const y = 16 + hash(i, 2, 3) * 20;
    if (Math.abs(x - 62) > 58 * Math.sqrt(1 - ((y - 34) / 30) ** 2)) continue;
    if (i % 5) p.rect(x, y, 1, 3, '#a4e468');
    else p.rect(x, y, 2, 2, i % 2 ? '#fff4dc' : '#ffa6c8');
  }
});
const HOLES: readonly Point[] = [
  [-41, -4],
  [-21, -31],
  [0, -4],
  [21, -31],
  [41, -4],
];
const moles: Emblem = (p, t) => {
  lawn(p, 0, 0);
  const hop = 0.85;
  const lap = Math.floor(t / (hop * 5));
  const at = (t / hop) % 5;
  // One of them sleeps for a whole round, and the letter goes past it.
  const nap = [1, 3, 2][lap % 3];
  const stops = [0, 1, 2, 3, 4].filter((i) => i !== nap);
  const leg = Math.floor(at);
  const u = at - leg;
  const from = stops[Math.min(leg, 3)];
  const to = stops[leg + 1];
  const order = [1, 3, 0, 2, 4];
  for (const i of order) {
    const [x, y] = HOLES[i];
    const asleep = i === nap ? span(at, 0, 0.4) - span(at, 4.5, 4.9) : 0;
    const has =
      (i === from && leg < 4 ? 1 - u * 3 : 0) ||
      (i === to ? clamp(u * 3 - 2, 0, 1) : 0);
    const nod = Math.sin(t * 2.6 + i * 1.7) * 0.8;
    mound(p, x, y);
    inside(p, x - 14, y - 46, 28, 42, () => {
      const top = y - 4 + ease(asleep) * 25 + nod;
      const wide = 1 + Math.max(0, has) * 0.07;
      mole(p, x, top, 0, wide, 2 - wide);
      const shut = (t + i * 0.7) % 2.9 > 2.75;
      for (const e of [-5, 3])
        p.rect(x + e, top - 13 + +shut, 2, shut ? 1 : 3, K);
      const lit = i === from || i === to;
      p.disc(x + 7.5, top - 23, 2, K);
      p.rect(x + 6.5, top - 24, 2, 2, lit ? '#8ff08a' : '#c23c48');
    });
    lip(p, x, y);
    if (asleep > 0.9)
      for (let k = 0; k < 2; k++) {
        const v = (t * 0.6 + k / 2) % 1;
        p.g.globalAlpha = bump(v);
        p.text('z', x + 4 + Math.sin(v * 5) * 3, y - 18 - v * 16, '#d8f0ff');
        p.g.globalAlpha = 1;
      }
  }
  if (leg < 4 && to !== undefined) {
    const [ax, ay] = HOLES[from];
    const [bx, by] = HOLES[to];
    letter(
      p,
      ax + (bx - ax) * u,
      ay - 34 + (by - ay) * u + arc(u, 10),
      Math.sin(u * TURN) * 0.3
    );
  } else {
    // The last one has it: it shrinks into the earth, and a new one comes up.
    const [ax, ay] = HOLES[leg < 4 ? from : 4];
    const [bx, by] = HOLES[stops[0]];
    if (u < 0.5) letter(p, ax, ay - 34 + u * 24, 0, 1 - u * 2);
    else letter(p, bx, by - 34 + (1 - u) * 24, 0, u * 2 - 1);
  }
};

/* --- Wonderbyte: a camera over a plate, and the recipe that comes out. ---- */

const stand = art(80, 76, 40, 74, (p) => {
  const { red, brass, wood, steel } = ramps;
  mould(p, slab(38, 66, 38, 9, 3), wood, 4);
  mould(p, slab(41, 63, 32, 5, 2), brass, 3);
  mould(p, limb([64, 62], [64, 12], 3.6), red, 4);
  mould(p, limb([64, 9], [26, 5], 3.6, 2.8), red, 4);
  p.rect(63, 14, 1, 46, red[0]);
  mould(p, oval(64, 9, 6), brass, 5);
  mould(p, oval(64, 9, 2.4), steel, 2);
  mould(p, slab(20, 1, 12, 7, 2), brass, 3);
});
const printer = art(44, 24, 22, 12, (p) => {
  const { teal, slate, brass } = ramps;
  mould(p, slab(2, 2, 40, 18, 6), teal, 6);
  mould(p, slab(5, 14, 34, 7, 3), slate, 3);
  p.rect(8, 18, 28, 2, K);
  mould(p, oval(10, 8, 3.6), brass, 3);
  for (const x of [17, 20, 23]) p.rect(x, 5, 1, 6, teal[4]);
});
const plate = art(52, 14, 26, 8, (p) => {
  mould(p, oval(26, 9, 14, 4), ramps.cream, 3, K, -1.4);
  mould(p, oval(26, 6, 24, 5), ramps.cream, 4);
  p.ellipse(26, 6, 15, 2, ramps.cream[3]);
});
const recipe = art(28, 40, 14, 0, (p) => {
  const { cream, orange, green } = ramps;
  mould(p, slab(1, -4, 26, 42, 1), cream, 2);
  mould(p, oval(7, 7, 4), orange, 3);
  p.rect(13, 5, 10, 2, orange[3]);
  p.rect(13, 8, 7, 1, cream[4]);
  for (let i = 0; i < 4; i++) {
    p.rect(4, 15 + i * 5, 3, 3, green[3]);
    p.rect(5, 15 + i * 5, 1, 2, green[1]);
    p.rect(9, 16 + i * 5, i % 2 ? 9 : 14, 1, cream[4]);
  }
});
const wonder: Emblem = (p, t) => {
  const u = (t * 0.32) % 1;
  const flash = clamp(1 - u / 0.12, 0, 1);
  const ready = bump((u - 0.86) / 0.14);
  const out = clamp((u - 0.14) / 0.42, 0, 1);
  const off = clamp((u - 0.8) / 0.16, 0, 1);
  const kick = bump(u / 0.1);
  stand(p, 2, 0);
  plate(p, -22, -4);
  // The dish poses: a little higher, then back.
  const pose = Math.sin(t * 2.2) * 0.02 + ready * 0.08;
  burger(p, -22, -6, 0, 1 - pose, 1 + pose);
  if (flash) {
    p.g.save();
    p.g.globalAlpha = flash * 0.65;
    p.poly(
      [
        [-31, -34],
        [-13, -34],
        [2, -4],
        [-46, -4],
      ],
      '#ffffff'
    );
    p.g.restore();
  }
  camera(
    p,
    -20,
    -70 - kick * 3 + ready * 2,
    0,
    1 + kick * 0.05,
    1 - kick * 0.05
  );
  inside(p, 10, -39, 44, 34, () => {
    const shake = out > 0 && out < 1 ? Math.sin(t * 40) * 0.5 : 0;
    recipe(p, 32 + shake, -76 + out * 37 + off * off * 42);
  });
  const busy = out > 0 && out < 1 ? Math.sin(t * 34) * 0.03 : 0;
  printer(p, 32, -45, 0, 1 + busy, 1 - busy);
  p.rect(41, -51, 3, 3, K);
  p.rect(41, -51, 2, 2, busy ? '#8ff08a' : '#ffcf50');
};

/* --- Moonqwake: the moon as a globe, and what its quakes write. ----------- */

const [MX, MY, MR] = [0, -45, 22];
const holder = art(66, 80, 33, 78, (p) => {
  const { brass, wood } = ramps;
  mould(p, limb([33, 52], [33, 64], 3), brass, 3);
  mould(
    p,
    without(oval(33, 33, 28), oval(33, 33, 24.5), slab(0, 0, 25, 40, 0)),
    brass,
    2
  );
  mould(p, slab(2, 61, 62, 18, 4), wood, 5);
  mould(p, slab(8, 65, 50, 11, 2), brass, 2);
  p.rect(10, 67, 46, 7, ramps.cream[1]);
  p.rect(10, 67, 46, 1, ramps.cream[3]);
});
const pivot = art(9, 9, 4.5, 4.5, (p) =>
  mould(p, oval(4.5, 4.5, 3.6), ramps.brass, 3)
);
const EVERY = 3.4;
/** How hard the ground shakes at a time. */
const shaking = (t: number) => {
  const u = t % EVERY;
  return u < 1.6 ? Math.exp(-u * 1.9) * Math.min(1, u * 9) : 0;
};
/** The moon turns a pixel at a time; in between it is only copied. */
const globe = {
  step: NaN,
  fine: 0,
  sheet: undefined as HTMLCanvasElement | undefined,
};
function drawGlobe(p: Pen, x: number, t: number) {
  const step = Math.floor(t * 8);
  const size = MR * 2 + 4;
  if (!globe.sheet || globe.step !== step || globe.fine !== p.fine) {
    if (globe.fine !== p.fine) globe.sheet = undefined;
    globe.sheet ??= makeCanvas(size * p.fine, size * p.fine);
    Object.assign(globe, { step, fine: p.fine });
    const g = context(globe.sheet);
    g.setTransform(p.fine, 0, 0, p.fine, 0, 0);
    g.clearRect(0, 0, size, size);
    const pen = new Pen(g);
    pen.fine = p.fine;
    moonBall(pen, size / 2, size / 2, MR, step / 160);
  }
  const at = p.snap(x - size / 2);
  p.g.drawImage(globe.sheet, at, MY - size / 2, size, size);
}
const moonqwake: Emblem = (p, t) => {
  const hard = shaking(t);
  const x = MX + Math.sin(t * 46) * hard * 1.6;
  holder(p, 0, 0);
  drawGlobe(p, x, t);
  // The ground itself goes up and down in a ring: a lit side and a dark one.
  const n = Math.floor(t / EVERY);
  const u = (t % EVERY) / 1.6;
  const qx = x - 9 + hash(n, 1, 5) * 16;
  const qy = MY - 10 + hash(n, 2, 5) * 18;
  if (u < 1) {
    const { g } = p;
    const on = (a: number, b: number) => Math.hypot(a - x, b - MY) < MR - 1.5;
    for (const late of [0, 0.22, 0.44]) {
      const v = (u - late) / (1 - late);
      if (v <= 0) continue;
      const r = 2 + v * 21;
      g.globalAlpha = (1 - v) * 0.9;
      const steps = Math.ceil(r * 4);
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * TURN;
        // Not quite round, as the ground is not the same everywhere.
        const far = r * (1 + Math.sin(a * 5 + n) * 0.07);
        const [ax, ay] = [qx + Math.cos(a) * far, qy + Math.sin(a) * far * 0.9];
        if (on(ax, ay)) p.rect(ax, ay, 1, 1, '#fff6dc');
        if (on(ax + 1, ay + 1)) p.rect(ax + 1, ay + 1, 1, 1, '#3a3a52');
      }
    }
    // Cracks, and dust that jumps up and falls slowly.
    g.globalAlpha = clamp((1 - u) * 3, 0, 1);
    for (let k = 0; k < 5; k++) {
      let [cx, cy] = [qx, qy];
      const long = Math.min(1, u * 8) * (4 + hash(k, n) * 4);
      for (let i = 0; i < long; i++) {
        const a = k * 1.26 + (hash(i, k, n) - 0.5) * 1.8;
        cx += Math.cos(a);
        cy += Math.sin(a);
        if (on(cx, cy)) p.rect(cx, cy, 1, 1, i < 2 ? '#ffb45c' : '#2a2438');
      }
    }
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI * (0.12 + 0.76 * hash(k, n, 8));
      const far = u * (12 + hash(k, n, 9) * 16);
      const size = u < 0.5 ? 2 : 1;
      p.rect(
        qx + Math.cos(a) * far,
        qy + Math.sin(a) * far + u * u * 16,
        size,
        size,
        k % 3 ? '#d8dcec' : '#8e90a8'
      );
    }
    g.globalAlpha = 1;
  }
  pivot(p, 0, MY - MR - 4);
  pivot(p, 0, MY + MR + 4);
  // The paper runs to the left, under a needle on the right.
  for (let i = 0; i < 40; i++) {
    const then = t - i * 0.05;
    const high = Math.sin(Math.floor(then * 20) * 2.1) * shaking(then) * 4;
    const from = Math.min(0, high);
    p.rect(17 - i, -7.5 + from, 1, 1 + Math.abs(high), '#c23c48');
  }
  const needle = Math.sin(Math.floor(t * 20) * 2.1) * hard * 3;
  p.line(23, -13, 18, -7 + needle, K, 1);
};

/* --- LocalEyes: a pin with an eye, looking for the place on a map. -------- */

const [BACK, FRONT] = [40, 54];
const terrain = art(124, 34, 62, 30, (p) => {
  const { cream, wood, brass } = ramps;
  const edge: Point[] = [
    [62 - BACK, 5],
    [62 + BACK, 5],
    [62 + FRONT, 29],
    [62 - FRONT, 29],
  ];
  mould(p, outline(edge.map(([x, y]) => [x, y + 2] as const)), wood, 3, K, -1);
  mould(p, outline(edge), cream, 3);
  dots(p, 0, 7, 124, 20, (x, y) => {
    const v = (y - 0.5) / 19;
    const half = BACK + (FRONT - BACK) * v - 3;
    const u = (x + 0.5 - 62) / half;
    if (Math.abs(u) > 1) return;
    // Four lots by two, with streets between.
    const [a, b] = [((u + 1) * 2) % 1, (v * 2) % 1];
    if (Math.min(a, 1 - a) < 0.07 || Math.min(b, 1 - b) < 0.12)
      return (x + y) % 6 < 2 && Math.abs(b - 0.5) > 0.44
        ? '#b89c6c'
        : '#f0dcae';
    const [i, j] = [Math.floor((u + 1) * 2), Math.floor(v * 2)];
    if (i === 3 && !j) return (x + y * 3) % 11 < 2 ? '#d8f0ff' : '#5aa4e4';
    const tone =
      hash(x >> 1, y, 4) * 0.7 + b * 0.5 + BAYER[(y % 4) * 4 + (x % 4)] * 0.3;
    return tone < 0.4 ? '#b8e07c' : tone < 1 ? '#8cc462' : '#6aa850';
  });
  for (const side of [-1, 1]) {
    const [a, b]: Point[] = [
      [62 + side * (BACK + 1), 6],
      [62 + side * (FRONT + 2), 28],
    ];
    mould(p, limb(a, b, 2.4, 3.4), wood, 3);
    mould(p, oval(a[0], a[1], 3.4), brass, 3);
    mould(p, oval(b[0], b[1], 4.4), brass, 4);
  }
});
const hut = (tone: Ramp) =>
  art(22, 22, 11, 21, (p) => {
    const { cream, wood, slate } = ramps;
    mould(p, slab(14, 1, 4, 7, 1), slate, 2);
    mould(p, slab(3, 10, 16, 11, 1), cream, 3, K, -0.5);
    mould(
      p,
      outline([
        [1, 12],
        [5, 3],
        [17, 3],
        [21, 12],
      ]),
      tone,
      3
    );
    mould(p, slab(11, 14, 5, 7, 1), wood, 2);
    p.rect(5, 14, 4, 4, K);
    p.rect(6, 15, 2, 2, '#ffe28c');
  });
const huts = [hut(ramps.red), hut(ramps.violet)];
const tree = art(18, 26, 9, 25, (p) => {
  const { wood, green } = ramps;
  mould(p, slab(7, 15, 4, 10, 1), wood, 2);
  mould(
    p,
    both(oval(9, 9, 7.5, 7.5), oval(6, 12, 5), oval(12, 12, 5)),
    green,
    6
  );
  for (const [x, y] of [
    [6, 5],
    [10, 8],
    [5, 11],
  ])
    p.rect(x, y, 2, 1, green[0]);
});
const pins = [ramps.blue, ramps.orange, ramps.red].map((tone) =>
  art(28, 40, 14, 39, (p) => {
    const tip: Point[] = [
      [3, 18],
      [25, 18],
      [14, 39],
    ];
    mould(p, both(oval(14, 14, 12), outline(tip)), tone, 8);
    mould(p, oval(14, 14, 8), ramps.steel, 7, K, 0.6);
  })
);
/** Where it goes, one after the other; the last one is the right one. */
const SPOTS: readonly Point[] = [
  [-30, -7],
  [6, -7],
  [32, -8],
];
const local: Emblem = (p, t) => {
  terrain(p, 0, 0);
  const turn = t / 1.5;
  const n = Math.floor(turn);
  const u = turn % 1;
  const here = n % 3;
  const [ax, ay] = SPOTS[here];
  const [bx, by] = SPOTS[(here + 1) % 3];
  const go = clamp((u - 0.62) / 0.38, 0, 1);
  // It lands, squashed, and gets ready before it jumps.
  const land = Math.exp(-u * 9) * Math.cos(u * 26) * 0.2;
  const crouch = bump((u - 0.5) / 0.14) * 0.13;
  const near = (x: number) => (Math.abs(x - ax) < 16 ? land * 0.7 : 0);
  for (const [x, y, k] of [
    [-22, -19, 0],
    [17, -20, 1],
  ])
    huts[k](p, x, y, 0, 1 + near(x), 1 - near(x));
  tree(p, -4, -17, Math.sin(t * 1.3) * 0.03);
  const x = ax + (bx - ax) * go;
  const y = ay + (by - ay) * go;
  const high = -arc(go, 15);
  p.ellipse(x, y, 8 - high * 0.25, 2, 'rgba(23,17,31,0.4)');
  if (u < 0.5) {
    // The ground answers: warmer each time.
    const c = ['#8ec6ff', '#ffb45c', '#ff7a62'][here];
    p.g.globalAlpha = 1 - u * 2;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TURN;
      const r = 5 + u * 40;
      p.rect(ax + Math.cos(a) * r, ay + Math.sin(a) * r * 0.32, 2, 1, c);
    }
    p.g.globalAlpha = 1;
  }
  // Turns around once in the air, and comes down in the next colour.
  const face = Math.cos(go * Math.PI * 2);
  const sy = 1 - land - crouch;
  const kind = go > 0.5 ? (here + 1) % 3 : here;
  const wide = Math.max(0.12, Math.abs(face)) * (2 - sy);
  pins[kind](p, x, y - high, 0, wide, sy);
  if (face < 0.75) return;
  const ey = y - high - 25 * sy;
  const [lx, ly] = [Math.sin(t * 1.9) * 3, Math.cos(t * 2.7) * 1.6];
  const shut = t % 3.1 > 2.95;
  if (shut) p.rect(x - 6, ey, 13, 2, K);
  else {
    p.disc(x + lx, ey + ly, 4, '#2f66bc');
    p.disc(x + lx, ey + ly, 2.4, K);
    p.rect(x + lx - 2, ey + ly - 2, 2, 2, '#ffffff');
  }
};

/* --- DataDefender: a safe that hits back. --------------------------------- */

const metal: Ramp = [
  '#e4f4e0',
  '#a8c8ac',
  '#729a86',
  '#4c7468',
  '#33524e',
  '#223840',
];
const safe = art(68, 72, 34, 70, (p) => {
  const { brass, slate, steel } = ramps;
  for (const x of [12, 44]) mould(p, slab(x, 64, 12, 7, 2), brass, 3);
  for (const x of [0.5, 58]) mould(p, slab(x, 30, 9, 20, 3), brass, 3);
  mould(p, slab(6, 3, 56, 63, 7), metal, 6);
  for (const x of [9, 56]) for (const y of [7, 59]) rivet(p, x, y, brass);
  mould(p, oval(34, 27, 21), brass, 4);
  mould(p, oval(34, 27, 17), metal, 7, K, 0.4);
  for (let i = 0; i < 8; i++)
    rivet(
      p,
      33 + Math.round(Math.cos(i * 0.785 + 0.39) * 19),
      26 + Math.round(Math.sin(i * 0.785 + 0.39) * 19),
      steel
    );
  mould(p, slab(14, 49, 40, 14, 3), brass, 3);
  p.round(17, 51, 34, 10, 2, K);
  p.round(18, 52, 32, 8, 1, slate[4]);
});
const wheel = art(18, 18, 9, 9, (p) => {
  const { red, brass } = ramps;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TURN - Math.PI / 2;
    const end: Point = [9 + Math.cos(a) * 6, 9 + Math.sin(a) * 6];
    mould(p, limb([9, 9], end, 1.4), brass, 2);
    mould(p, oval(end[0], end[1], 2.6), red, 3);
  }
  mould(p, oval(9, 9, 3.4), brass, 3);
});
const eye = art(14, 14, 7, 7, (p) =>
  mould(p, oval(7, 7, 5.6), ramps.steel, 5, K, 0.8)
);
const brow = art(12, 7, 6, 3.5, (p) =>
  mould(p, slab(0.5, 1, 11, 5, 2), metal, 2, K, -1.6)
);
/** They reach to the right from 0. */
const glove = art(24, 22, 3, 11, (p) => {
  const { red, cream } = ramps;
  mould(p, both(oval(14, 10, 8.5, 8), slab(5, 5, 10, 12, 4)), red, 6);
  mould(p, limb([9, 16], [15, 15], 2.8), red, 3);
  mould(p, slab(1, 4, 6, 14, 2), cream, 2);
});
const coil = art(6, 12, 3, 6, (p) =>
  mould(p, without(oval(3, 6, 2.6, 5.4), oval(3, 6, 1, 3.4)), ramps.steel, 2)
);
const thief = art(64, 28, 46, 14, (p) => {
  const { steel, slate } = ramps;
  for (let x = 0; x < 40; x += 6)
    mould(p, slab(x, 7, 7, 14, 1), x % 12 ? slate : steel, 6, null);
  p.rect(0, 6, 40, 1, K);
  p.rect(0, 21, 40, 1, K);
  const skin: Ramp = [
    '#f0e8b8',
    '#c8c088',
    '#9a9468',
    '#706c54',
    '#4e4a44',
    '#343038',
  ];
  for (const [x, y] of [
    [53, 4],
    [60, 9],
    [61, 15],
    [58, 22],
  ])
    mould(p, limb([48, 14], [x, y], 2.8, 2.2), skin, 3);
  mould(p, oval(47, 14, 7, 7), skin, 5);
  mould(p, slab(36, 5, 6, 18, 2), slate, 3);
});
const cookie = art(10, 10, 5, 5, (p) => {
  mould(p, oval(5, 5, 4), ramps.brass, 3, K, -0.3);
  for (const [x, y] of [
    [3, 3],
    [6, 4],
    [4, 6],
  ])
    p.rect(x, y, 1, 1, '#5e3622');
});
const lockKey = art(14, 9, 7, 4.5, (p) => {
  mould(p, both(slab(5, 3, 8, 3, 0), slab(10, 4, 2, 4, 0)), ramps.brass, 2);
  mould(p, without(oval(4, 4.5, 3.4), oval(4, 4.5, 1)), ramps.brass, 2);
});
const defender: Emblem = (p, t) => {
  const turn = t / 2.6;
  const u = turn % 1;
  const side = Math.floor(turn) % 2 ? 1 : -1;
  // It creeps in, gets one on the fingers, and is gone.
  const creep = ease(u / 0.5) + Math.sin(t * 7) * 0.03;
  const hit = clamp((u - 0.56) / 0.2, 0, 1);
  const reach = 72 - creep * 27 + hit * 55;
  const punch = bump((u - 0.52) / 0.2) ** 0.6 * 22;
  inside(p, -66, -80, 132, 82, () => {
    if (u < 0.8) {
      const shake = hit ? Math.sin(t * 50) * 0.2 : 0;
      p.at(side * reach, -29, () => {
        p.g.save();
        p.g.scale(-side, 1);
        thief(p, -12, 0, shake);
        p.g.restore();
      });
    }
  });
  const back = punch * 0.12 * -side;
  for (const way of [-1, 1]) {
    const out = way === side ? punch : 0;
    p.g.save();
    p.g.translate(p.snap(way * 32 + back), p.snap(-30));
    p.g.scale(way, 1);
    for (let k = 0; k < 5 && out > 3; k++) coil(p, -4 + (k * out) / 5, 0);
    const fat = 1 + out * 0.008;
    glove(p, -9 + out, 0, 0, fat, fat);
    p.g.restore();
  }
  if (hit > 0 && hit < 0.9)
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05;
      const far = 5 + hit * 13;
      p.g.globalAlpha = 1 - hit;
      p.rect(
        side * 58 + Math.cos(a) * far,
        -29 + Math.sin(a) * far,
        2,
        2,
        k % 2 ? '#ffffff' : '#ffd84a'
      );
      p.g.globalAlpha = 1;
    }
  const breath = Math.sin(t * 2.4) * 0.008;
  safe(p, back, 0, back * -0.012, 1 - breath, 1 + breath);
  cookie(p, back - 8, -14, Math.sin(t) * 0.2);
  lockKey(p, back + 7, -14, Math.sin(t * 1.3) * 0.12);
  const glad = u > 0.72;
  const look = glad ? 0 : side * 2;
  for (const way of [-1, 1]) {
    const x = back + way * 8;
    if (glad) {
      for (let k = -4; k <= 4; k++) p.rect(x + k, -49 + (k * k) / 6, 1, 3, K);
      continue;
    }
    const shut = t % 3.7 > 3.58;
    eye(p, x, -47, 0, 1, shut ? 0.25 : 1);
    if (!shut) {
      p.rect(x + look - 1.5, -48.5, 4, 4, K);
      p.rect(x + look - 0.5, -47.5, 1, 1, '#ffffff');
    }
    brow(p, x, -54, way * 0.28);
  }
  wheel(p, back, -36, Math.sin(t * 0.8) * 0.3 + bump((u - 0.7) / 0.3) * 2);
};

/* --- HackTheFeed: a big dish hears the news from a satellite. ------------- */

const bowl = art(68, 52, 34, 44, (p) => {
  const { steel, slate, red, brass } = ramps;
  mould(p, slab(29, 32, 10, 15, 3), slate, 3);
  mould(p, slab(24, 41, 20, 9, 3), brass, 4);
  const shell: Shape = {
    x: 2,
    y: 14,
    w: 64,
    h: 24,
    has: (x, y) => y > 16 && ((x - 34) / 31) ** 2 + ((y - 16) / 21) ** 2 < 1,
  };
  mould(p, shell, steel, 9, K, -0.6);
  for (const u of [-0.6, 0, 0.6])
    for (let y = 20; y < 36; y++) {
      const x = 34 + u * 31 * Math.sqrt(1 - ((y - 16) / 21) ** 2);
      p.rect(x, y, 1, 1, steel[4]);
      p.rect(x + 1, y, 1, 1, steel[0]);
    }
  mould(p, oval(34, 16, 32, 7), steel, 2);
  p.ellipse(34, 16, 29, 5, slate[4]);
  p.ellipse(34, 17, 27, 4, steel[3]);
  p.ellipse(34, 18, 22, 3, steel[2]);
  p.ellipse(34, 19, 14, 1.6, steel[1]);
  for (const x of [13, 55]) {
    p.line(x, 15, 34, 5, K, 3);
    p.line(x, 15, 34, 5, steel[1]);
  }
  mould(p, slab(30, 1, 8, 9, 2), red, 3);
});
const station = art(88, 32, 44, 30, (p) => {
  const { cream, teal, brass, wood, slate } = ramps;
  for (const side of [-1, 1])
    mould(p, limb([44 + side * 15, 14], [44 + side * 9, 3], 3, 2.4), teal, 3);
  mould(p, slab(8, 11, 72, 20, 3), cream, 3, K, -0.4);
  mould(p, slab(4, 8, 80, 6, 2), teal, 3);
  mould(p, slab(12, 16, 46, 13, 2), brass, 2);
  p.rect(14, 18, 42, 9, slate[5]);
  mould(p, slab(63, 16, 10, 15, 2), wood, 3);
  p.rect(65, 18, 6, 5, K);
  p.rect(66, 19, 4, 3, '#8ec6ff');
});
const satellite = art(48, 24, 24, 12, (p) => {
  const { brass, blue, steel } = ramps;
  p.rect(12, 12, 24, 2, K);
  for (const x of [1, 33]) {
    mould(p, slab(x, 7, 14, 11, 1), blue, 2);
    for (const k of [4, 8]) p.rect(x + k, 8, 1, 9, blue[4]);
  }
  mould(p, oval(24, 3.5, 4, 2.6), steel, 2);
  mould(p, slab(16, 5, 16, 16, 3), brass, 4);
  p.round(18, 8, 12, 8, 2, K);
});
const paper = art(14, 12, 7, 6, (p) => {
  mould(p, slab(1, 1, 12, 10, 1), ramps.cream, 2);
  p.rect(3, 3, 8, 1, K);
  p.rect(3, 5, 3, 3, ramps.orange[2]);
  for (const y of [5, 7]) p.rect(7, y, 4, 1, ramps.cream[4]);
});
const feed: Emblem = (p, t) => {
  // It drifts to and fro, and the dish never loses it.
  const sx = Math.sin(t * 0.55) * 40;
  const sy = -68 + Math.cos(t * 1.1) * 3;
  const pivotY = -28;
  const angle = Math.atan2(sx, pivotY - sy) * 0.72;
  const from: Point = [Math.sin(angle) * 40, pivotY - Math.cos(angle) * 40];
  satellite(p, sx, sy, Math.sin(t * 1.3) * 0.06);
  const shut = t % 2.9 > 2.78;
  for (const e of [-4, 2])
    p.rect(sx + e, sy - 2 + +shut, 2, shut ? 1 : 3, '#7dffe8');
  p.rect(sx - 2, sy + 2, 4, 1, '#7dffe8');
  const u = (t * 0.6) % 1;
  const swell = bump((u - 0.72) / 0.28) * 0.07;
  station(p, 0, 0);
  bowl(p, 0, pivotY, angle, 1 + swell, 1 - swell);
  // The news flies down into the dish, and the board shows it.
  if (u < 0.8) {
    const v = ease(u / 0.8);
    paper(
      p,
      sx + (from[0] * 0.45 - sx) * v,
      sy + 8 + (from[1] + 16 - sy - 8) * v,
      v * TURN * (sx > 0 ? -1 : 1),
      bump(u / 0.8) ** 0.3
    );
  }
  inside(p, -29, -12, 41, 9, () => {
    const roll = Math.floor(t * 9) % 41;
    for (let k = -1; k < 2; k++)
      for (let i = 0; i < 6; i++)
        p.rect(
          -28 + i * 7 + k * 41 - roll,
          -9 + (i % 2) * 2,
          5,
          2,
          i % 3 ? '#ffcf50' : '#ff9a3c'
        );
  });
  p.disc(0, pivotY + 2, 3, K);
  p.disc(0, pivotY + 2, 2, u > 0.7 ? '#8ff08a' : '#ffc93d');
};

export const emblems: Record<string, Emblem> = {
  'guard-uottahack-8': guard,
  'uottatype-uottahack-7': typo,
  'mound-hack-the-hill-2': moles,
  'wonderbyte-alicehacks': wonder,
  'moonqwake-space-apps': moonqwake,
  'localeyes-maphacks-2': local,
  'datadefender-all-in': defender,
  'hackthefeed-hack-the-hill': feed,
};

/* --- What the halls are built of. ----------------------------------------- */

const metals = {
  jobs: ramps.blue,
  projects: ['#d8f4dc', '#86c89c', '#529a74', '#367556', '#245440', '#17382e'],
  wins: ramps.brass,
} as const satisfies Record<string, Ramp>;
type Hall = keyof typeof metals;
const stone: Ramp = [
  '#d8d2e4',
  '#a8a2b8',
  '#7a7490',
  '#565068',
  '#3c364c',
  '#282336',
];
/** One picture for each key, made when it is first needed. */
const kept = new Map<string, HTMLCanvasElement>();
function keep(key: string, w: number, h: number, draw: (p: Pen) => void) {
  let made = kept.get(key);
  if (!made) {
    made = painted(w, h, draw);
    kept.set(key, made);
  }
  return made;
}
/** A gilded frame, 5 wide, around a hole of `w` by `h` that starts at (6, 6). */
export const frame = (hall: Hall, w: number, h: number) =>
  keep(`frame ${hall} ${w} ${h}`, w + 12, h + 12, (p) => {
    const tone = metals[hall];
    mould(
      p,
      without(slab(1, 1, w + 10, h + 14, 3), slab(6, 6, w, h + 14, 0)),
      tone,
      3
    );
    // Beads along the inside, and a rose in each corner.
    for (let x = 10; x < w + 4; x += 4) p.rect(x, 3, 2, 1, tone[0]);
    for (let y = 10; y < h + 4; y += 4)
      for (const x of [3, w + 8]) p.rect(x, y, 1, 2, tone[0]);
    for (const x of [6, w + 6]) {
      mould(p, oval(x, 6, 5.5), tone, 4);
      mould(p, oval(x, 6, 2.4), hall === 'wins' ? ramps.red : ramps.brass, 2);
    }
    mould(
      p,
      both(slab(w / 2 - 6, 1, 24, 7, 3), oval(w / 2 + 6, 5, 6)),
      tone,
      4
    );
    mould(
      p,
      oval(w / 2 + 6, 5, 2.6),
      hall === 'wins' ? ramps.red : ramps.brass,
      2
    );
  });
/** What a display stands on: `w` is the display's; it starts 7 before it. */
export const plinth = (hall: Hall, w: number) =>
  keep(`plinth ${hall} ${w}`, w + 14, 42, (p) => {
    const tone = metals[hall];
    const wide = w + 14;
    mould(p, slab(4, 6, wide - 8, 32, 1), stone, 3, K, -1);
    // Veins in the stone.
    for (let k = 0; k < wide / 26; k++) {
      let x = 6 + hash(k, w, 3) * (wide - 16);
      for (let y = 7; y < 37; y++) {
        x += (hash(y, k, 6) - 0.42) * 2.4;
        if (x > 6 && x < wide - 7)
          p.rect(x, y, 1, 1, k % 2 ? stone[2] : stone[4]);
      }
    }
    // A sunken field for the name, and a post at each end.
    p.round(17, 9, wide - 34, 27, 2, stone[5]);
    p.round(18, 10, wide - 35, 26, 2, stone[2]);
    p.round(18, 10, wide - 36, 25, 2, '#262032');
    dots(p, 19, 11, wide - 38, 23, (x, y) =>
      y / 34 + BAYER[(y % 4) * 4 + (x % 4)] * 0.5 < 0.42 ? '#1c1728' : '#322b42'
    );
    for (const x of [6, wide - 16]) {
      mould(p, slab(x, 7, 10, 30, 2), stone, 3, K, -0.2);
      mould(
        p,
        outline([
          [x + 5, 15],
          [x + 8.5, 22],
          [x + 5, 29],
          [x + 1.5, 22],
        ]),
        tone,
        3
      );
    }
    mould(p, slab(1, 36, wide - 2, 5, 1), stone, 2);
    mould(p, slab(2, 3, wide - 4, 6, 2), tone, 3);
  });

const wine: Ramp = [
  '#e0607a',
  '#b23a58',
  '#8a2444',
  '#6a1a36',
  '#4c122a',
  '#320c20',
];
/** Where the little stage in the curtain is; the models stand on it. */
export const STAGE = 80;
export const theatre = (w: number, h: number) =>
  keep(`theatre ${w}`, w, h, (p) => {
    // Folds of the curtain; darker behind the valance and at the bottom.
    dots(p, 0, 0, w, h, (x, y) => {
      const skirt = y > STAGE;
      const fold = skirt
        ? Math.sin(x / 2.4) * 0.8
        : Math.sin(x / 3.6 + Math.sin(y / 50)) + Math.sin(x / 8.3) * 0.6;
      const dim = skirt
        ? 1.5 + Math.max(0, 5 - (y - STAGE)) * 0.3
        : Math.max(0, 26 - y) * 0.06;
      const at = 2.7 - fold * 0.8 + dim + (BAYER[(y % 4) * 4 + (x % 4)] - 0.5);
      return wine[clamp(Math.floor(at), 1, 5)];
    });
    // Drapes at the sides, held back by a cord.
    for (const side of [0, 1])
      for (let k = 0; k < 3; k++) {
        const at = (x: number) => (side ? w - x : x);
        const far = 13 - k * 4.5;
        mould(
          p,
          outline([
            [at(-4), 4],
            [at(far), 4],
            [at(far * 0.45), 46],
            [at(-4), 46],
          ]),
          wine,
          4,
          K
        );
        mould(
          p,
          outline([
            [at(-4), 46],
            [at(far * 0.45), 46],
            [at(far * 0.7), STAGE],
            [at(-4), STAGE],
          ]),
          wine,
          4,
          K
        );
      }
    for (const x of [0, w]) mould(p, oval(x, 46, 7, 3), ramps.brass, 3);
    // The valance: cloth in swags with a golden hem.
    const swags = Math.round(w / 26);
    const step = w / swags;
    for (let k = 0; k < swags; k++) {
      const x = (k + 0.5) * step;
      mould(p, oval(x, -1, step / 2 + 1, 14), ramps.brass, 3);
      mould(p, oval(x, -2, step / 2 + 0.5, 12.5), wine, 8, null, 0.3);
      for (const r of [5, 8.5])
        for (let i = -8; i <= 8; i++) {
          const a = i / 9;
          p.rect(
            x + a * step * 0.4,
            Math.sqrt(1 - a * a) * r - 1,
            1,
            1,
            wine[4]
          );
        }
    }
    for (let k = 0; k <= swags; k++) {
      mould(p, oval(k * step, 3, 3), ramps.brass, 3);
      mould(p, slab(k * step - 2, 6, 4, 9, 1), ramps.brass, 2);
      p.rect(k * step, 9, 1, 5, ramps.brass[4]);
    }
    // Boards of the stage.
    mould(p, slab(-3, STAGE - 3, w + 6, 7, 1), ramps.wood, 3);
    for (let x = 9; x < w; x += 17) p.rect(x, STAGE - 2, 1, 5, ramps.wood[4]);
  });

/** A half column from the ceiling to the floor, 34 wide. */
export const column = (hall: Hall) =>
  keep(`column ${hall}`, 34, 186, (p) => {
    const tone = metals[hall];
    const shaft = slab(9, 16, 16, 156, 0);
    mould(p, shaft, stone, 8, K, -0.3);
    for (const x of [12, 16, 20]) {
      p.rect(x, 22, 1, 146, stone[4]);
      p.rect(x + 1, 22, 1, 146, stone[1]);
    }
    // Curls to both sides under a slab, and rings around its foot.
    mould(p, slab(7, 12, 20, 7, 2), tone, 3);
    for (const x of [7, 27]) {
      mould(p, oval(x, 10, 6), tone, 4);
      p.disc(x, 10, 1.6, tone[4]);
    }
    mould(p, slab(2, 1, 30, 6, 1), stone, 3);
    mould(p, slab(6, 165, 22, 6, 3), tone, 3);
    mould(p, slab(4, 170, 26, 6, 3), stone, 3);
    mould(p, slab(1, 175, 32, 10, 1), stone, 3);
  });
/** A pennant with a star, hanging from the ceiling. */
export const pennant = (hall: Hall) =>
  keep(`pennant ${hall}`, 26, 32, (p) => {
    const tone = metals[hall];
    const cloth = outline([
      [4, 3],
      [22, 3],
      [22, 27],
      [13, 21],
      [4, 27],
    ]);
    mould(
      p,
      cloth,
      hall === 'wins' ? wine : tone,
      5,
      K,
      hall === 'wins' ? 0.4 : -0.8
    );
    mould(p, slab(1, 1, 24, 4, 2), ramps.brass, 2);
    const star = Array.from({ length: 10 }, (_, i): Point => {
      const a = (i / 10) * TURN - Math.PI / 2;
      const r = i % 2 ? 2 : 5;
      return [13 + Math.cos(a) * r, 13 + Math.sin(a) * r];
    });
    mould(p, outline(star), ramps.brass, 2, K, 1);
    for (const [x, y] of [
      [3, 26],
      [20, 26],
    ])
      mould(p, slab(x, y, 3, 5, 1), ramps.brass, 2);
  });
/** The edge under the ceiling, 128 wide. */
export const cornice = (hall: Hall) =>
  keep(`cornice ${hall}`, 128, 12, (p) => {
    const tone = metals[hall];
    mould(p, slab(-6, 0, 140, 6, 1), tone, 3);
    for (let x = 2; x < 128; x += 8) mould(p, slab(x, 5, 5, 5, 1), stone, 2);
  });
