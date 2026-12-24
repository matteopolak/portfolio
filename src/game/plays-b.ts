/* Minigames for the other half of the projects. */
import { column, art, CREAM, ease, figure, inside, K } from './parts.ts';
import { hash, noise, type Pen } from './pix.ts';
import { board, posts } from './props.ts';
import { PH, PW, type Actor, type Key, type Rules, type View } from './play.ts';
import * as first from './plays-a.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const bar = (p: Pen, u: number, y: number, x = 40, w = PW - 80) => {
  p.box(x, y, w, 6, '#241d33', K);
  p.rect(
    x + 1,
    y + 1,
    (w - 2) * clamp(u, 0, 1),
    4,
    u < 0.3 ? '#ff6a5c' : '#ffc93d'
  );
  p.rect(
    x + 1,
    y + 1,
    (w - 2) * clamp(u, 0, 1),
    1,
    u < 0.3 ? '#ffb0a0' : '#ffe9a0'
  );
};

/** What is behind a chamber, painted once: x from -200 to 440, y from -260 to 160. */
const backdrop = (draw: (p: Pen) => void) => {
  const paint = art(640, 420, 200, 260, (p) => p.at(200, 260, () => draw(p)));
  return (p: Pen, v: View, dx = 0, dy = 0) => {
    for (
      let i = Math.floor((v.l - dx + 200) / 640);
      i * 640 - 200 + dx < v.r;
      i++
    )
      paint(p, i * 640 + dx, dy);
  };
};
/** Bands of colour that run into each other, over the width of a backdrop. */
const bands = (
  p: Pen,
  top: number,
  bottom: number,
  colors: readonly string[]
) => {
  const h = (bottom - top) / colors.length;
  colors.forEach((c, i) => {
    const y = Math.round(top + i * h);
    p.rect(-200, y, 640, Math.ceil(h), c);
    if (i) for (const k of [2, 4, 7]) p.rect(-200, y - k, 640, 1, c);
  });
};

/** Crumbs, sparks and splashes. */
const crumbs = () => {
  let bits: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    t: number;
    c: string;
  }[] = [];
  let n = 0;
  return {
    burst(
      x: number,
      y: number,
      colors: readonly string[],
      count = 8,
      force = 1.5
    ) {
      for (let i = 0; i < count; i++) {
        const a = hash(++n, 3) * TAU;
        const v = force * (0.4 + 0.6 * hash(n, 4));
        bits.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - force * 0.6,
          t: Math.floor(hash(n, 5) * 8),
          c: colors[n % colors.length],
        });
      }
    },
    step(fall = 0.08) {
      for (const bit of bits) {
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.vy += fall;
        bit.t++;
      }
      bits = bits.filter(({ t }) => t < 36);
    },
    draw(p: Pen) {
      for (const { x, y, t, c } of bits) {
        const size = t < 18 ? 3 : t < 27 ? 2 : 1;
        p.rect(x - size / 2, y - size / 2, size, size, c);
      }
    },
  };
};

/* ira: fly through the scene. */
const hoop = (
  p: Pen,
  x: number,
  y: number,
  r: number,
  w: number,
  color: string
) => {
  const half = (q: number, i: number) =>
    Math.round(Math.sqrt(Math.max(0, q * q - (i + 0.5) ** 2)));
  for (let i = -Math.ceil(r); i < r; i++) {
    const [out, hole] = [half(r, i), half(Math.max(0, r - w), i)];
    p.rect(x - out, y + i, out - hole, 1, color);
    p.rect(x + hole, y + i, out - hole, 1, color);
  }
};
const glider = art(46, 26, 23, 13, (p) =>
  p.at(23, 13, () => {
    for (const side of [-1, 1]) {
      const wing = (points: [number, number][], c: string) =>
        p.poly(
          points.map(([x, y]) => [x * side, y] as const),
          c
        );
      wing(
        [
          [2, -6],
          [22, 4],
          [22, 9],
          [2, 8],
        ],
        K
      );
      wing(
        [
          [3, -4],
          [20, 5],
          [3, 5],
        ],
        side < 0 ? '#c0f4ff' : '#5cc4e8'
      );
      wing(
        [
          [3, 5],
          [20, 5],
          [20, 7],
          [3, 7],
        ],
        '#1f6a90'
      );
      p.box(side * 20 - 2, -1, 4, 10, '#ff8a5c', K, '#ffc0a0');
      p.box(side * 7 - 4, 1, 8, 8, '#4a5a78', K, '#8d9ab8');
      p.rect(side * 7 - 2, 4, 4, 3, '#ffb04a');
      p.rect(side * 7 - 1, 5, 2, 1, '#fff4dc');
    }
    p.ellipse(0, 1, 7, 8, K);
    p.ellipse(0, 1, 6, 7, '#3aa0c8');
    p.ellipse(-1, 0, 4, 5, '#80e0f8');
    // Somebody has to fly it.
    p.disc(0, -4, 5, K);
    p.disc(0, -4, 4, '#ffc93d');
    p.rect(-2, -7, 3, 1, '#fff0a0');
    p.rect(-4, -3, 8, 1, '#c87a1c');
  })
);
const horizon = backdrop((p) => {
  bands(p, -260, 84, [
    '#050d18',
    '#050d18',
    '#07111f',
    '#0a1628',
    '#101c34',
    '#1c2244',
    '#33284f',
  ]);
  for (let i = 0; i < 150; i++)
    p.rect(
      -200 + hash(i, 1) * 640,
      -260 + hash(i, 2) * 320,
      1,
      1,
      i % 5 ? '#2a5a78' : '#80c0d8'
    );
  p.disc(168, 62, 38, '#7a2f5c');
  p.disc(168, 62, 36, '#c8407a');
  p.disc(168, 60, 34, '#f0785a');
  p.disc(168, 54, 26, '#ffa86a');
  for (let i = 0; i < 6; i++)
    p.rect(130, 56 + i * 6, 76, 1 + i * 0.6, '#33284f');
  for (let x = -200; x < 440; x += 4) {
    const a = ((x + 200) / 640) * TAU;
    const h =
      5 +
      15 * (1 - Math.abs(Math.sin(a * 4))) +
      9 * (1 - Math.abs(Math.sin(a * 9 + 1)));
    p.rect(x, 84 - h, 4, h, '#0c1a2e');
    p.rect(x, 84 - h, 4, 1, '#38b0d8');
    if (x % 16 === 0) p.line(x, 85 - h, x + 8, 84, '#14506c');
  }
});
const flight: Rules = {
  title: 'Frustum flight',
  chamber: true,
  floor: true,
  how: ['Fly through the rings,', 'around the cubes. arrows steer'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const ship = { x: 0, y: 0, vx: 0, vy: 0 };
    interface Thing {
      x: number;
      y: number;
      z: number;
      ring: boolean;
      done: boolean;
      age: number;
      hit?: boolean;
    }
    let things: Thing[] = [];
    let next = 60;
    let last = { x: 0, y: 0 };
    let hurt = 0;
    let glad = 0;
    const bits = crumbs();
    const speed = () => 0.05 + s.score * 0.0018;
    // Everything is where it is over its distance.
    const see = (x: number, y: number, z: number) => ({
      x: 120 + ((x - ship.x * 0.55) * 95) / z,
      y: 68 + ((y - ship.y * 0.55) * 95) / z,
      size: 95 / z,
    });
    const inLine = ({ x, y }: Thing) =>
      Math.hypot(x - ship.x, y - ship.y) < 0.34;
    const box = (p: Pen, thing: Thing) => {
      const near = see(thing.x, thing.y, thing.z);
      const far = see(thing.x, thing.y, thing.z + 0.4);
      const grown = ease(thing.age / 24);
      const [a, b] = [near.size * 0.2 * grown, far.size * 0.2 * grown];
      const [l, r, t, d] = [near.x - a, near.x + a, near.y - a, near.y + a];
      const [fl, fr, ft, fd] = [far.x - b, far.x + b, far.y - b, far.y + b];
      p.rect(fl, ft, b * 2, b * 2, '#5a2438');
      const side = (points: [number, number][], c: string) => p.poly(points, c);
      if (fl < l)
        side(
          [
            [l, t],
            [l, d],
            [fl, fd],
            [fl, ft],
          ],
          '#7a2c40'
        );
      if (fr > r)
        side(
          [
            [r, t],
            [r, d],
            [fr, fd],
            [fr, ft],
          ],
          '#7a2c40'
        );
      if (ft < t)
        side(
          [
            [l, t],
            [r, t],
            [fr, ft],
            [fl, ft],
          ],
          '#e8707a'
        );
      if (fd > d)
        side(
          [
            [l, d],
            [r, d],
            [fr, fd],
            [fl, fd],
          ],
          '#4a1c2c'
        );
      p.box(l, t, a * 2, a * 2, '#b83e50', '#ff9a8a', '#ffc0b0', '#8a2c40');
      if (a > 5)
        p.box(l + a * 0.4, t + a * 0.4, a * 1.2, a * 1.2, '#a83648', '#8a2c40');
    };
    const ring = (p: Pen, thing: Thing) => {
      const at = see(thing.x, thing.y, thing.z);
      const r = at.size * 0.36 * ease(thing.age / 24);
      const w = clamp(at.size / 16, 1.6, 9);
      const c = thing.done
        ? thing.hit
          ? ['#2f8a4a', '#8fe06a', '#d8ffc0']
          : ['#4a4458', '#6a6478', '#8a8498']
        : inLine(thing) && thing.z < 5
          ? ['#c87a1c', '#fff0a0', '#ffffff']
          : ['#a85a14', '#ffc93d', '#fff0a0'];
      if (at.size > 20) hoop(p, at.x, at.y, r + 1, w + 2, K);
      hoop(p, at.x, at.y, r, w, c[0]);
      hoop(p, at.x, at.y, r, w * 0.65, c[1]);
      if (w > 3) hoop(p, at.x, at.y, r - w * 0.2, w * 0.2, c[2]);
    };
    // What is behind the ship already thins out instead of going at once.
    const draw = (p: Pen, thing: Thing) => {
      p.g.save();
      p.g.globalAlpha = clamp((thing.z - 0.15) / 0.75, 0, 1);
      (thing.ring ? ring : box)(p, thing);
      p.g.restore();
    };
    return {
      step({ held, mouse }) {
        let ax = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
        let ay = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
        if (mouse && held.has('go')) {
          ax = clamp((mouse.x - 120) / 60 - ship.x, -1, 1);
          ay = clamp((mouse.y - 70) / 45 - ship.y, -1, 1);
        }
        ship.vx = (ship.vx + ax * 0.007) * 0.88;
        ship.vy = (ship.vy + ay * 0.007) * 0.88;
        ship.x = clamp(ship.x + ship.vx, -1.3, 1.3);
        ship.y = clamp(ship.y + ship.vy, -0.8, 0.8);
        if (hurt) hurt--;
        if (glad) glad--;
        bits.step(0.03);
        if (--next < 0) {
          next = 74 - s.score * 2;
          const x = clamp(last.x + (s.random() - 0.5) * 1.5, -1.1, 1.1);
          const y = clamp(last.y + (s.random() - 0.5) * 1.1, -0.65, 0.65);
          last = { x, y };
          things.push({ x, y, z: 8, ring: true, done: false, age: 0 });
          for (let i = 0; i < 2; i++) {
            const cx = (s.random() - 0.5) * 3;
            const cy = (s.random() - 0.5) * 2;
            if (Math.hypot(cx - x, cy - y) > 0.8)
              things.push({
                x: cx,
                y: cy,
                z: 8 + s.random() * 0.6,
                ring: false,
                done: false,
                age: 0,
              });
          }
        }
        for (const thing of things) {
          thing.z -= speed();
          thing.age++;
          if (thing.done || thing.z > 1) continue;
          thing.done = true;
          const far = Math.hypot(thing.x - ship.x, thing.y - ship.y);
          const at = see(ship.x, ship.y, 1);
          if (thing.ring && far < 0.34) {
            thing.hit = true;
            glad = 16;
            s.good(at.x, at.y - 14);
            bits.burst(at.x, at.y, ['#8fe06a', '#ffe08a', '#ffffff'], 12, 2);
          } else if (thing.ring) s.pop(at.x, at.y - 14, 'missed', CREAM);
          else if (far < 0.26) {
            hurt = 44;
            s.bad(at.x, at.y - 14, 'crash');
            bits.burst(at.x, at.y, ['#ff9a8a', '#b83e50', '#ffb04a'], 18, 2.4);
          }
        }
        things = things.filter(({ z }) => z > 0.15);
      },
      bot() {
        const ring = things.find((t) => t.ring && !t.done);
        if (!ring) return [];
        const keys: Key[] = [];
        const dx = ring.x - ship.x - ship.vx * 6;
        const dy = ring.y - ship.y - ship.vy * 6;
        if (Math.abs(dx) > 0.04) keys.push(dx > 0 ? 'right' : 'left');
        if (Math.abs(dy) > 0.04) keys.push(dy > 0 ? 'down' : 'up');
        return keys;
      },
      hero: () => ({ x: 0, y: 0, hide: true }),
      draw(p, v) {
        const low = see(0, 1.5, 9).y;
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#050d18');
        horizon(p, v, -ship.x * 12, low - 84);
        for (let i = 0; i < 90; i++) {
          const z = 0.6 + ((((hash(i, 3) * 8 - s.t * speed()) % 8) + 8) % 8);
          const at = see((hash(i, 1) - 0.5) * 16, (hash(i, 2) - 0.5) * 9, z);
          if (at.y > low) continue;
          const size = z < 1.6 ? 3 : z < 3 ? 2 : 1;
          p.rect(at.x, at.y, size, size, z < 4 ? '#c0f4ff' : '#2a5a78');
        }
        // The floor of the world, scrolling by.
        p.rect(v.l, low, v.r - v.l, v.b - low, '#081422');
        p.rect(v.l, low, v.r - v.l, 9, '#0d1f34');
        for (let i = -18; i <= 18; i++) {
          const far = see(i * 0.9, 1.5, 9);
          const near = see(i * 0.9, 1.5, 0.45);
          // Only as far as it can be seen.
          const edge = near.x > far.x ? v.r : v.l;
          const u = Math.min(
            (v.b - far.y) / (near.y - far.y),
            near.x === far.x ? 1 : (edge - far.x) / (near.x - far.x)
          );
          if (u > 0)
            p.line(
              far.x,
              far.y,
              far.x + (near.x - far.x) * u,
              far.y + (near.y - far.y) * u,
              '#12384e'
            );
        }
        for (let i = 0; i < 9; i++) {
          const z = 0.45 + ((((i - s.t * speed()) % 9) + 9) % 9);
          const { y } = see(0, 1.5, z);
          if (y < v.b)
            p.rect(
              v.l,
              y,
              v.r - v.l,
              1,
              z > 6 ? '#0e2c40' : z > 3 ? '#185070' : '#2478a0'
            );
        }
        p.rect(v.l, low, v.r - v.l, 1, '#38b0d8');
        const sorted = [...things].sort((a, b) => b.z - a.z);
        for (const thing of sorted) if (thing.z > 1) draw(p, thing);
        const at = see(ship.x, ship.y, 1);
        const shaky = hurt ? Math.sin(hurt * 1.7) * hurt * 0.012 : 0;
        for (const side of [-7, 7]) {
          const long = 5 + (s.t % 4) + glad * 0.7;
          p.rect(at.x + side - 2, at.y + 7, 4, long * 0.6, '#ffb04a');
          p.rect(at.x + side - 1, at.y + 7, 2, long, '#ff7a3c');
          p.rect(at.x + side - 1, at.y + 7, 2, long * 0.4, '#fff0c0');
        }
        if (hurt % 8 < 5) glider(p, at.x, at.y, ship.vx * 6 + shaky);
        for (const thing of sorted) if (thing.z <= 1) draw(p, thing);
        bits.draw(p);
      },
    };
  },
};

/* Bitcoin miner: a hash has to start with zeros. */
const shaft = backdrop((p) => {
  p.rect(-200, -260, 640, 420, '#241813');
  // Rock, a little lighter where the lamps are.
  for (let row = 0; row < 47; row++)
    for (let i = 0; i < 46; i++) {
      const x = -200 + i * 14 + (row % 2) * 7 + hash(i, row, 1) * 3;
      const y = -260 + row * 9 + hash(i, row, 2) * 2;
      const near = Math.min(
        ...[-92, 12, 220, 324].map((q) => Math.hypot(x - q, y - 44))
      );
      const lit = near < 46 ? 2 : near < 84 ? 1 : 0;
      const w = 5 + hash(i, row, 3) * 2;
      p.ellipse(x, y, w, 4, ['#2b1d17', '#35241b', '#463023'][lit]);
      p.ellipse(x - 1, y - 1, w - 2, 2, ['#31221a', '#3e2b20', '#563c2a'][lit]);
    }
  // A gallery further in, with rails that lead there.
  p.poly(
    [
      [84, 128],
      [84, 74],
      [98, 52],
      [142, 52],
      [156, 74],
      [156, 128],
    ],
    '#120c0a'
  );
  p.poly(
    [
      [100, 128],
      [104, 82],
      [112, 72],
      [128, 72],
      [136, 82],
      [140, 128],
    ],
    '#0a0707'
  );
  for (const [x, w] of [
    [82, 6],
    [152, 6],
  ]) {
    p.rect(x, 56, w, 72, '#4a2f1e');
    p.rect(x, 56, 1, 72, '#6b4730');
  }
  p.rect(78, 51, 84, 6, '#573822');
  p.rect(78, 51, 84, 1, '#7a5234');
  for (let i = 0; i < 6; i++) {
    const y = 90 + i * i * 1.5;
    p.rect(120 - 4 - i * 3, y, 8 + i * 6, 2, '#3b271a');
  }
  p.line(117, 88, 104, 128, '#6a6470');
  p.line(123, 88, 136, 128, '#6a6470');
  // Gold in the walls.
  for (let i = 0; i < 26; i++) {
    const [x, y] = [-196 + hash(i, 21) * 632, -230 + hash(i, 22) * 340];
    if (x > 76 && x < 164 && y > 44) continue;
    for (let k = 0; k < 5; k++) {
      const [q, u] = [
        x + (hash(i, k, 5) - 0.5) * 18,
        y + (hash(i, k, 6) - 0.5) * 10,
      ];
      p.rect(q, u, 3, 2, '#a8701c');
      p.rect(q, u, 2, 1, '#ffd45a');
    }
  }
  for (let x = -196; x < 440; x += 104) {
    for (const q of [x, x + 78]) {
      if (q > 70 && q < 166) continue;
      p.rect(q, -40, 9, 170, '#5a3722');
      p.rect(q + 1, -40, 2, 170, '#8a5a36');
      p.rect(q + 8, -40, 1, 170, '#2b1a11');
    }
  }
  for (const x of [-92, 12, 220, 324]) {
    p.rect(x, 8, 1, 28, '#1a110d');
    p.box(x - 4, 36, 9, 12, '#ffb84a', K, '#ffe9a0');
    p.rect(x - 1, 39, 3, 6, '#fff4dc');
    p.rect(x - 5, 34, 11, 3, '#6a6f82');
  }
});
const nugget = art(18, 18, 9, 9, (p) => {
  p.disc(9, 9, 8, K);
  p.disc(9, 9, 7, '#c87a1c');
  p.disc(9, 8.5, 6, '#ffc93d');
  p.ellipse(8, 7, 4, 3, '#ffe08a');
  p.text('0', 9.5, 4, '#5c3208', { align: 'center' });
});
const lump = art(20, 18, 10, 9, (p) => {
  const rock = (d: number, c: string, dy = 0) =>
    p.poly(
      [
        [4 + d, 2 + d + dy],
        [13 - d, 1 + d + dy],
        [19 - d, 7 + dy],
        [17 - d, 15 - d + dy],
        [8, 17 - d + dy],
        [1 + d, 12 - d + dy],
      ],
      c
    );
  rock(0, K);
  rock(1, '#4a4452');
  rock(2, '#6e6678', -1);
  p.rect(6, 3, 6, 1, '#9a92a6');
});
const HEX = '0123456789abcdef';
const zeros: Rules = {
  title: 'Proof of work',
  chamber: true,
  how: ['Catch the zeros in the cart.', 'Anything else spoils the hash'],
  goal: 16,
  lives: 3,
  start: (s) => {
    let cart = 120;
    let vx = 0;
    let rain: { x: number; y: number; v: number; c: string; in?: boolean }[] =
      [];
    let next = 20;
    let heap = 0;
    let hurt = 0;
    let dip = 0;
    let flash = 0;
    const bits = crumbs();
    const FLOOR = 116;
    return {
      step({ held, mouse }) {
        let way = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
        if (mouse && held.has('go')) way = clamp((mouse.x - cart) / 14, -1, 1);
        vx = (vx + way * 0.75) * 0.8;
        const was = cart;
        cart = clamp(cart + vx, 22, PW - 22);
        heap += (s.score - heap) * 0.12;
        if (hurt) hurt--;
        if (dip) dip--;
        if (flash) flash--;
        bits.step(0.12);
        if (--next < 0) {
          next = 32 - s.score * 0.9;
          rain.push({
            x: s.int(18, PW - 18),
            y: -10,
            v: 0.95 + s.random() * 0.4 + s.score * 0.02,
            c: s.random() < 0.52 ? '0' : s.pick([...'123456789abcdef']),
          });
        }
        rain = rain.filter((drop) => {
          drop.y += drop.v;
          if (drop.in) {
            // Rolls in behind the side of the cart.
            drop.x += cart - was;
            drop.x += clamp(cart - drop.x, -1.4, 1.4);
            return drop.y < FLOOR;
          }
          if (
            drop.y > FLOOR - 12 &&
            drop.y < FLOOR - 4 &&
            Math.abs(drop.x - cart) < 19
          ) {
            if (drop.c === '0') {
              drop.in = true;
              dip = 10;
              flash = 20;
              s.good(drop.x, FLOOR - 26);
              return true;
            }
            hurt = 26;
            bits.burst(
              drop.x,
              FLOOR - 14,
              ['#9a92a6', '#6e6678', '#4a4452'],
              14
            );
            s.bad(drop.x, FLOOR - 26, `not ${drop.c}`);
            return false;
          }
          if (drop.y < 121) return true;
          bits.burst(
            drop.x,
            124,
            drop.c === '0'
              ? ['#ffc93d', '#ffe08a', '#c87a1c']
              : ['#9a92a6', '#6e6678'],
            7,
            1.1
          );
          return false;
        });
      },
      bot() {
        const danger = rain.find(
          (d) =>
            d.c !== '0' && d.y > 50 && d.y < FLOOR && Math.abs(d.x - cart) < 27
        );
        if (danger) {
          const away = cart >= danger.x ? 1 : -1;
          const stuck = (cart > PW - 26 && away > 0) || (cart < 26 && away < 0);
          return [(stuck ? -away : away) > 0 ? 'right' : 'left'];
        }
        const [want] = rain
          .filter(
            (d) =>
              d.c === '0' &&
              d.y < FLOOR - 6 &&
              Math.abs(d.x - cart) / 3 < (FLOOR - d.y) / d.v
          )
          .sort((a, b) => b.y - a.y);
        if (!want || Math.abs(want.x - cart) < 8) return [];
        return [want.x > cart ? 'right' : 'left'];
      },
      hero: () => ({
        x: cart,
        y: 114 + (dip > 5 ? 1 : 0),
        flip: vx < 0,
        pose: hurt ? 'hurt' : 'stand',
      }),
      draw(p, v) {
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#241813');
        shaft(p, v);
        for (const { x, y, c } of rain) {
          if (c === '0') nugget(p, x, y);
          else {
            lump(p, x, y, Math.sin(y / 17 + x) * 0.35);
            p.text(c, x + 0.5, y - 6, '#fff4dc', { align: 'center' });
          }
        }
        // They come out of a hopper that shows the hash so far.
        for (const x of [-10, 241]) {
          column(p, x + 4.5, 0, 130, ['#543a20', '#7a5634', '#a87848'], 8);
          p.rect(x + 1, 1, 2, 128, '#a87848');
          p.rect(x + 6, 1, 1, 128, '#5c3f26');
        }
        p.box(-18, -24, PW + 36, 28, '#7a5634', K, '#c08a50', '#4a2f1c');
        for (const x of [-12, 2, 236, 250]) p.rect(x, -11, 2, 2, '#c4c9d4');
        for (const x of [16, 222]) p.rect(x, -23, 1, 26, '#5c3f26');
        p.rect(-10, 3, PW + 20, 3, K);
        p.box(26, -20, 188, 18, '#1a1210', K, '#4a3324');
        for (let i = 0; i < 16; i++) {
          const x = 32 + i * 11;
          const done = i < s.score;
          const fresh = i === s.score - 1 && flash > 0;
          p.rect(
            x,
            -18,
            10,
            14,
            fresh ? '#fff4dc' : done ? '#5c3a10' : '#241a16'
          );
          const turn = Math.floor(s.t / 7 + hash(i, 9) * 7);
          p.text(
            done ? '0' : HEX[Math.floor(hash(i, turn, 3) * 16)],
            x + 5.5,
            -15,
            fresh ? '#c87a1c' : done ? '#ffd45a' : '#6a4a34',
            { align: 'center' }
          );
        }
        p.rect(v.l, 130, v.r - v.l, 12, '#1c120d');
        for (let i = Math.floor(v.l / 16); i * 16 < v.r; i++) {
          p.rect(i * 16, 131, 10, 5, '#6b4128');
          p.rect(i * 16, 131, 10, 1, '#9a6640');
        }
        p.rect(v.l, 128, v.r - v.l, 3, '#8d93a6');
        p.rect(v.l, 128, v.r - v.l, 1, '#d7dbe6');
        bits.draw(p);
      },
      front(p) {
        const low = dip > 5 ? 1 : 0;
        const x = cart + (hurt ? Math.sin(hurt * 2) * hurt * 0.06 : 0);
        for (let i = 0; i < 9; i++) {
          const up = clamp(heap / 1.7 - i, 0, 1);
          if (!up) continue;
          const [cx, cy] = [
            x + [-12, 11, -5, 5, -15, 15, -9, 9, 0][i],
            112 + low - up * (i > 5 ? 9 : 6),
          ];
          p.disc(cx, cy, 5, '#a8620f');
          p.disc(cx, cy, 4, i % 2 ? '#ffd45a' : '#ffc93d');
          p.rect(cx - 2, cy - 3, 3, 1, '#fff0b0');
        }
        p.at(x, low, () => {
          p.poly(
            [
              [-21, 103],
              [21, 103],
              [15, 123],
              [-15, 123],
            ],
            K
          );
          p.poly(
            [
              [-19, 105],
              [19, 105],
              [14, 122],
              [-14, 122],
            ],
            '#6a6f82'
          );
          p.rect(-15, 117, 30, 4, '#4a4e5e');
          for (const q of [-9, 0, 9]) {
            p.rect(q, 107, 1, 13, '#4a4e5e');
            p.rect(q - 1, 107, 1, 13, '#8d93a6');
          }
          p.box(-22, 102, 44, 5, '#a8adbe', K, '#e8ecf4');
        });
        for (const q of [-10, 10]) {
          p.disc(cart + q, 124, 5, K);
          p.disc(cart + q, 124, 4, '#a8adbe');
          const a = cart / 4;
          for (const turn of [a, a + TAU / 4])
            p.line(
              cart + q - Math.cos(turn) * 3,
              124 - Math.sin(turn) * 3,
              cart + q + Math.cos(turn) * 3,
              124 + Math.sin(turn) * 3,
              '#4a4e5e'
            );
          p.rect(cart + q - 1, 123, 2, 2, '#e8ecf4');
        }
      },
    };
  },
};

/* crave: find who likes the same dish. */
const dishes: ((p: Pen) => void)[] = [
  (p) => {
    p.poly(
      [
        [-10, -6],
        [10, -6],
        [0, 11],
      ],
      '#c8803c'
    );
    p.poly(
      [
        [-8, -4],
        [8, -4],
        [0, 9],
      ],
      '#ffd670'
    );
    p.disc(-3, -1, 2, '#d84a30');
    p.disc(3, 1, 2, '#d84a30');
    p.disc(0, 5, 1.5, '#d84a30');
  },
  (p) => {
    p.ellipse(0, 4, 11, 6, '#4a7ac8');
    p.ellipse(0, 0, 11, 4, '#f0c070');
    for (let i = 0; i < 4; i++) p.rect(-7 + i * 4, -2, 3, 1, '#fff0c0');
    p.disc(4, -1, 2, '#ffffff');
    p.line(-2, -3, 5, -11, '#8a5a34');
    p.line(1, -3, 9, -10, '#8a5a34');
  },
  (p) => {
    p.ellipse(0, -3, 11, 6, '#e0a050');
    p.rect(-11, -1, 22, 3, '#5ea83e');
    p.rect(-11, 2, 22, 4, '#7a3a24');
    p.rect(-10, 6, 20, 4, '#e0a050');
    for (let i = 0; i < 4; i++) p.rect(-6 + i * 4, -6, 1, 1, '#fff4dc');
  },
  (p) => {
    p.poly(
      [
        [-6, 1],
        [6, 1],
        [0, 12],
      ],
      '#d8a050'
    );
    p.disc(-4, -3, 5, '#ff9ac0');
    p.disc(4, -3, 5, '#fff0c0');
    p.disc(0, -7, 5, '#8a5638');
    p.disc(0, -12, 2, '#e0303c');
  },
  (p) => {
    p.box(-10, -4, 20, 11, '#ffffff', '#c8bca8');
    p.rect(-10, -7, 20, 6, '#ff8a5c');
    for (let i = 0; i < 4; i++) p.rect(-8 + i * 5, -7, 2, 6, '#ffd0b0');
    p.rect(-2, -8, 5, 16, '#24382a');
  },
  (p) => {
    p.ellipse(0, 3, 12, 8, '#e8b84a');
    p.ellipse(0, 5, 9, 6, '#ffd670');
    for (let i = 0; i < 5; i++)
      p.disc(
        -7 + i * 3.5,
        -3 - (i % 2) * 2,
        3,
        ['#5ea83e', '#d84a30', '#7a3a24'][i % 3]
      );
  },
];
/** What is on a card, or its back. */
const face = (dish: number, done: boolean) =>
  art(40, 44, 20, 22, (p) =>
    p.at(20, 22, () => {
      p.box(
        -19,
        -21,
        38,
        42,
        done ? '#c4e8a8' : '#e8d0b0',
        K,
        '#ffffff',
        done ? '#7ab060' : '#c8a888'
      );
      p.rect(-16, -18, 32, 36, done ? '#e8f8d8' : CREAM);
      p.ellipse(0, 11, 12, 3, done ? '#c4e0b0' : '#ecd8b8');
      p.at(0, 1, () => dishes[dish](p));
    })
  );
const faces = dishes.map((_, i) => [face(i, false), face(i, true)] as const);
const cardBack = art(40, 44, 20, 22, (p) =>
  p.at(20, 22, () => {
    p.box(-19, -21, 38, 42, '#e07a9a', K, '#ffc0d4', '#8a3454');
    p.box(-16, -18, 32, 36, '#c85a80', '#a84a6a');
    for (let y = -14; y < 16; y += 6)
      for (let x = -12 + (y & 4 ? 3 : 0); x < 14; x += 6)
        p.rect(x, y, 2, 2, '#b84c72');
    p.disc(-3, -2, 5, '#a03a5c');
    p.disc(4, -2, 5, '#a03a5c');
    for (let i = 0; i < 8; i++) p.rect(-7 + i, 1 + i, 15 - i * 2, 1, '#a03a5c');
    p.disc(-3, -3, 4, '#ffd0dc');
    p.disc(4, -3, 4, '#ffd0dc');
    for (let i = 0; i < 7; i++)
      p.rect(-6 + i, -1 + i, 13 - i * 2, 1, '#ffd0dc');
    p.rect(-5, -5, 2, 2, '#ffffff');
  })
);
const pairs: Rules = {
  title: 'Perfect match',
  stand: 226,
  how: ['Find the pairs of dishes.', 'arrows move, space turns a card'],
  goal: 6,
  lives: 10,
  start: (s) => {
    const cards = [...dishes.keys(), ...dishes.keys()]
      .map((dish) => ({
        dish,
        up: 0,
        open: false,
        done: false,
        hop: 0,
        r: s.random(),
      }))
      .sort((a, b) => a.r - b.r);
    let at = 0;
    let turned: number[] = [];
    let wait = 0;
    const bits = crumbs();
    const [W, H] = [38, 42];
    const spot = (i: number) => ({
      x: 28 + (i % 4) * (W + 10) - 4,
      y: 4 + Math.floor(i / 4) * (H + 4),
    });
    const mark = spot(0);
    // Everything is shown once, for a moment.
    const PEEK = 110;
    const turn = () => {
      const card = cards[at];
      if (card.open || card.done || turned.length === 2) return;
      card.open = true;
      turned.push(at);
      s.sound.clink();
      if (turned.length === 2) wait = 34;
    };
    const same = () =>
      turned.length === 2 && cards[turned[0]].dish === cards[turned[1]].dish;
    return {
      step({ hit, click, mouse }) {
        bits.step(-0.01);
        cards.forEach((card, i) => {
          // One after the other, like somebody running a hand over them.
          const peek = s.t > i * 3 && s.t < PEEK - 33 + i * 3;
          const to = card.open || card.done || peek ? 1 : 0;
          card.up += clamp(to - card.up, -0.1, 0.1);
          if (card.hop) card.hop--;
        });
        const goal = spot(at);
        mark.x += (goal.x - mark.x) * 0.45;
        mark.y += (goal.y - mark.y) * 0.45;
        if (s.t < PEEK) return;
        if (wait && !--wait) {
          const [a, b] = turned;
          const { x, y } = spot(b);
          if (same()) {
            for (const i of turned) {
              const c = spot(i);
              cards[i].done = true;
              cards[i].hop = 20;
              bits.burst(
                c.x + W / 2,
                c.y + H / 2,
                ['#ff6a8a', '#ffd0dc', '#ffe08a'],
                12,
                1.6
              );
            }
            s.good(x + W / 2, y + 10, 'match');
          } else {
            s.lives--;
            s.sound.bounce();
            s.pop(x + W / 2, y + 10, 'no match', '#ff9a8a');
            if (s.lives <= 0) s.end(false);
          }
          cards[a].open = cards[b].open = false;
          turned = [];
        }
        const [x, y] = [at % 4, Math.floor(at / 4)];
        const dx = (hit.has('right') ? 1 : 0) - (hit.has('left') ? 1 : 0);
        const dy = (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0);
        at = ((y + dy + 3) % 3) * 4 + ((x + dx + 4) % 4);
        if (click && mouse) {
          const i = cards.findIndex((_, k) => {
            const c = spot(k);
            return (
              mouse.x >= c.x &&
              mouse.x < c.x + W &&
              mouse.y >= c.y &&
              mouse.y < c.y + H
            );
          });
          if (i < 0) return;
          at = i;
          turn();
        } else if (hit.has('go')) turn();
      },
      bot() {
        if (s.t < PEEK || wait || s.t % 5) return [];
        const from = turned.length
          ? turned[0]
          : cards.findIndex((c) => !c.done);
        const to = turned.length
          ? cards.findIndex((c, i) => i !== from && c.dish === cards[from].dish)
          : from;
        if (to === at) return ['go'];
        return [to % 4 !== at % 4 ? 'right' : 'down'];
      },
      draw(p) {
        // A rack on the counter, so that the cards stand on something.
        p.box(14, -4, 202, 144, '#7a3a4e', K, '#c87a8a', '#4a2030');
        p.box(19, 1, 192, 136, '#3c1c2c', K);
        cards.forEach((card, i) => {
          const { x, y } = spot(i);
          p.rect(x - 1, y + 2, W + 3, H, '#2a1220');
          p.rect(x - 3, y + H, W + 6, 3, '#a85a6a');
          p.rect(x - 3, y + H, W + 6, 1, '#d88a98');
          const wrong = wait > 0 && wait < 16 && turned.includes(i) && !same();
          const shaky = wrong ? Math.sin(wait * 1.6) * 2 : 0;
          const lift =
            Math.sin((card.hop / 20) * Math.PI) * 6 +
            Math.sin(card.up * Math.PI) * 2;
          // Turns around its middle.
          const wide = Math.max(0.06, Math.abs(Math.cos(card.up * Math.PI)));
          const show =
            card.up > 0.5 ? faces[card.dish][card.done ? 1 : 0] : cardBack;
          show(p, x + W / 2 + shaky, y + H / 2 - lift, 0, wide, 1);
        });
        const grow = Math.sin(s.t / 9) > 0 ? 1 : 0;
        for (const [d, c] of [
          [3 + grow, K],
          [2 + grow, '#ffc93d'],
        ] as const) {
          const [l, t] = [mark.x - d, mark.y - d];
          const [w, h] = [W + d * 2, H + d * 2];
          const size = c === K ? 4 : 2;
          for (const [x, y] of [
            [l, t],
            [l + w, t],
            [l, t + h],
            [l + w, t + h],
          ]) {
            const [sx, sy] = [x > l ? -1 : 1, y > t ? -1 : 1];
            p.rect(sx > 0 ? x : x - 11, sy > 0 ? y : y - size, 11, size, c);
            p.rect(sx > 0 ? x : x - size, sy > 0 ? y : y - 11, size, 11, c);
          }
        }
        bits.draw(p);
      },
    };
  },
};

/* basket: four connections, one server. */
const picnic = figure(
  [
    '....aaaaaa....',
    '...a......a...',
    '..a..gg....a..',
    '..rrgggooorr..',
    'llllllllllllll',
    'bBbBbBbBbBbBbB',
    'BbBbBbBbBbBbBb',
    '.bBbBbBbBbBbB.',
    '.dddddddddddd.',
  ],
  {
    a: '#a86a34',
    r: '#e0503c',
    g: '#6ad04a',
    o: '#ffb04a',
    l: '#ffd99a',
    b: '#d8a060',
    B: '#a87040',
    d: '#7c4e28',
  }
);
const critters = ['#e07a3c', '#6aa8e8', '#a88ae0', '#f08aa8', '#e8c050'].map(
  (c, i) =>
    figure(
      [
        '..a.....a...',
        '..aa...aa...',
        '..aaaaaaa...',
        '.aaaaaaaaa..',
        '.aaakaaakaa.',
        '.aaakaaakaa.',
        '.aarccncca..',
        '..aaccccaa..',
        '...aaaaaa...',
        't.aaaaccc...',
        'ttaaaaccc...',
        '.taaaaacc...',
      ],
      {
        a: c,
        c: CREAM,
        k: K,
        n: '#8a3a3a',
        r: '#ff9a8a',
        t: ['#a8481c', '#3a70b0', '#7050b0', '#c05070', '#b08020'][i],
      }
    )
);
const meadow = backdrop((p) => {
  bands(p, -260, 110, [
    '#7ab8d0',
    '#7ab8d0',
    '#86c2d2',
    '#96cdd2',
    '#aad8d0',
    '#c4e4cc',
  ]);
  for (const [x, y, w] of [
    [-150, -36, 34],
    [30, -48, 26],
    [150, -20, 30],
    [330, -44, 36],
    [80, -170, 40],
    [240, -130, 30],
  ]) {
    for (const [dy, c] of [
      [2, '#b4dcd8'],
      [0, '#eef8ec'],
    ] as const) {
      p.ellipse(x, y + dy, w, 6, c);
      p.ellipse(x - w * 0.3, y - 5 + dy, w * 0.4, 7, c);
      p.ellipse(x + w * 0.25, y - 3 + dy, w * 0.35, 6, c);
    }
  }
  const hills = (
    base: number,
    high: number,
    turns: number,
    c: string,
    d: string
  ) => {
    for (let x = -200; x < 440; x += 2) {
      const a = ((x + 200) / 640) * TAU;
      const y =
        base - high * (Math.sin(a * turns + base) + Math.sin(a * 5) * 0.4);
      p.rect(x, y, 2, 160 - y, c);
      p.rect(x, y, 2, 2, d);
    }
  };
  hills(62, 12, 3, '#86b88a', '#9ccc98');
  hills(88, 10, 2, '#6fa86a', '#88c07c');
  for (let i = 0; i < 9; i++) {
    const x = -180 + i * 74 + hash(i, 31) * 20;
    const y = 92 + hash(i, 32) * 10;
    p.rect(x - 2, y - 12, 5, 20, '#6b4a2c');
    p.disc(x, y - 22, 17, '#3f7a42');
    p.disc(x - 3, y - 25, 14, '#4f9048');
    p.disc(x - 6, y - 29, 8, '#6aa856');
    for (let k = 0; k < 6; k++)
      p.rect(
        x - 12 + hash(i, k, 7) * 22,
        y - 34 + hash(i, k, 8) * 22,
        2,
        2,
        '#e0503c'
      );
  }
  hills(112, 5, 3, '#8ac060', '#a4d676');
  for (let i = 0; i < 260; i++) {
    const [x, y] = [-200 + hash(i, 1) * 640, 122 + hash(i, 2) * 20];
    p.rect(x, y, 1, 3, i % 2 ? '#a4d676' : '#6fa448');
    if (i % 13 === 0) p.rect(x, y - 1, 2, 2, i % 2 ? '#fff4dc' : '#ffe06a');
  }
});
const rush: Rules = {
  title: 'Lunch rush',
  chamber: true,
  how: ['Send a basket to all who ask.', '↑ ↓ picks the lane, space sends'],
  goal: 18,
  lives: 3,
  start: (s) => {
    let guests: {
      lane: number;
      x: number;
      v: number;
      got: number;
      fed: boolean;
      kind: number;
    }[] = [];
    let sent: { lane: number; x: number; t: number; lost?: boolean }[] = [];
    let lane = 1;
    let next = 30;
    let arm = 0;
    let high = 63;
    /** How full the shelf of every lane is again. */
    const stock = [1, 1, 1, 1];
    const Y = (n: number) => 32 + n * 32;
    const SERVER = 206;
    return {
      step({ hit, click, mouse }) {
        if (arm) arm--;
        high += clamp(Y(lane) - 1 - high, -5, 5);
        stock.forEach((v, i) => (stock[i] = Math.min(1, v + 0.06)));
        if (--next < 0) {
          next = 88 - s.score * 2.4;
          guests.push({
            lane: s.int(0, 3),
            x: -24,
            v: 0.42 + s.random() * 0.16 + s.score * 0.016,
            got: 0,
            fed: false,
            kind: s.int(0, 4),
          });
        }
        for (const guest of guests) {
          if (guest.got) {
            guest.got++;
            // Stops to take it, then turns around.
            if (guest.got > 12) guest.x -= 1.8;
            continue;
          }
          guest.x += guest.v;
          if (guest.x > SERVER - 20) {
            guest.got = 1;
            s.bad(guest.x - 6, Y(guest.lane) - 16, 'timeout');
          }
        }
        sent = sent.filter((basket) => {
          basket.x -= 3.1;
          basket.t++;
          if (basket.lost) return basket.x > -24;
          const guest = guests
            .filter(
              (g) => !g.got && g.lane === basket.lane && g.x < basket.x + 6
            )
            .sort((a, b) => b.x - a.x)[0];
          if (guest && basket.x - guest.x < 12) {
            guest.got = 1;
            guest.fed = true;
            s.good(guest.x + 16, Y(basket.lane) - 12, '200');
            return false;
          }
          if (basket.x > 4) return true;
          s.bad(16, Y(basket.lane) - 10, '404');
          return (basket.lost = true);
        });
        guests = guests.filter(({ x }) => x > -30);
        lane =
          (lane + (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0) + 4) % 4;
        const tapped = click && mouse;
        if (tapped) lane = clamp(Math.floor((mouse.y - 6) / 32), 0, 3);
        if ((hit.has('go') || hit.has('left') || tapped) && !arm) {
          arm = 14;
          stock[lane] = -0.2;
          sent.push({ lane, x: SERVER - 12, t: 0 });
          s.sound.swing();
        }
      },
      bot() {
        if (s.t % 5) return [];
        const open = guests
          .filter((g) => !g.got && g.x > 0)
          .filter(
            (g) =>
              guests.filter((o) => !o.got && o.lane === g.lane && o.x > 0)
                .length >
              sent.filter((b) => b.lane === g.lane && !b.lost).length
          )
          .sort((a, b) => b.x - a.x)[0];
        if (!open) return [];
        return open.lane === lane
          ? arm
            ? []
            : ['go']
          : [open.lane > lane ? 'down' : 'up'];
      },
      hero: () => ({
        x: 208,
        y: high,
        flip: true,
        pose: Math.abs(Y(lane) - 1 - high) > 2 ? 'climb' : 'stand',
        step: high,
      }),
      draw(p, v) {
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#7ab8d0');
        meadow(p, v);
        for (const x of [40, 118]) {
          p.box(x, Y(0), 7, PH - Y(0), '#8a5a34', K, '#b57a42');
          p.rect(x + 1, Y(0), 2, PH - Y(0), '#b57a42');
        }
        for (let i = 0; i < 4; i++) {
          p.rect(-22, Y(i) + 7, 218, 3, 'rgba(23,17,31,0.25)');
          p.box(-22, Y(i) - 2, 220, 10, '#b57a42', K, '#ecc88c', '#7c4e28');
          for (let k = 0; k < 7; k++) {
            p.rect(-14 + k * 32, Y(i) + 2, 18, 1, '#9a6234');
            p.rect(6 + k * 32, Y(i) - 1, 1, 8, '#7c4e28');
          }
        }
        // The kitchen, with a basket ready on every shelf.
        p.box(198, -2, 50, 142, '#7a5634', K, '#a87848', '#5c3f26');
        p.rect(200, 0, 16, 138, '#3b2a20');
        for (const x of [200, 214]) p.rect(x, 0, 2, 138, '#c08a50');
        for (let i = 0; i < 17; i++) p.rect(202, 4 + i * 8, 12, 2, '#c08a50');
        for (let i = 0; i < 4; i++) {
          p.box(217, Y(i) - 20, 28, 24, '#3b2a20', K);
          p.rect(218, Y(i) + 1, 26, 3, '#c08a50');
          p.rect(218, Y(i) + 1, 26, 1, '#ecc88c');
          inside(p, 218, Y(i) - 19, 26, 20, () =>
            p.sprite(picnic(), 231 + (1 - ease(stock[i])) * 20, Y(i) + 1)
          );
        }
        p.box(192, -14, 62, 13, '#c84a4a', K, '#ff8a7a', '#7a2a2a');
        for (let i = 0; i < 5; i++) p.rect(199 + i * 12, -13, 6, 11, CREAM);
        for (let i = 0; i < 10; i++)
          p.rect(193 + i * 6, -2, 6, 3, i % 2 ? CREAM : '#c84a4a');
        for (const { x, lane: n, got, fed, kind } of guests) {
          const walk = got ? (got > 12 ? x / 4 : 0) : x / 4;
          const hop = Math.abs(Math.sin(walk)) * 1.5;
          const y = Y(n) - 2;
          const step = Math.sin(walk) * 2;
          p.rect(x - 3 + step, y - 3, 3, 3, K);
          p.rect(x + 1 - step, y - 3, 3, 3, K);
          p.sprite(critters[kind](), x, y - 2 - hop, { flip: got > 12 });
          if (fed) {
            // Up from the lane, over the head.
            const u = ease(got / 12);
            p.sprite(
              picnic(),
              x + 10 * (1 - u),
              Y(n) - 2 - hop - u * 13 - Math.sin(u * Math.PI) * 5
            );
          } else {
            const w = got ? 12 : 24;
            const [bx, by] = [x - w / 2, y - 30];
            p.rect(x - 1, by + 11, 3, 3, K);
            p.box(bx, by, w, 12, CREAM, K, '#ffffff', '#d8c8b0');
            p.rect(x, by + 11, 1, 2, CREAM);
            p.text(
              got ? '!' : 'GET',
              x + 0.5,
              by + 1,
              got ? '#c83a34' : '#2a6ab0',
              {
                align: 'center',
              }
            );
          }
        }
        for (const { x, lane: n, t } of sent)
          // Off the shelf and past him.
          p.sprite(picnic(), x + 34 * (1 - ease(t / 9)), Y(n) - 2);
        // They come out of a tent, and go back in.
        p.box(-52, 4, 42, 136, '#c84a4a', K, '#ff8a7a', '#7a2a2a');
        for (let i = 0; i < 4; i++) {
          p.rect(-50 + i * 10, 5, 5, 134, CREAM);
          p.rect(-46 + i * 10, 5, 1, 134, '#d8c8b0');
        }
        p.rect(-14, 5, 3, 134, 'rgba(23,17,31,0.25)');
        p.poly(
          [
            [-60, 6],
            [-46, -14],
            [-16, -14],
            [-2, 6],
          ],
          K
        );
        p.poly(
          [
            [-58, 5],
            [-45, -13],
            [-17, -13],
            [-4, 5],
          ],
          '#e05a50'
        );
        p.rect(-45, -13, 28, 1, '#ff9a8a');
        for (let i = 0; i < 9; i++)
          p.rect(-58 + i * 6, 4, 6, 5, i % 2 ? CREAM : '#c84a4a');

        const point = high - 6 - (arm > 7 ? 1 : 0);
        const left = 188 - (arm > 7 ? 4 : 0) - (s.t % 40 < 20 ? 1 : 0);
        p.poly(
          [
            [left + 8, point - 6],
            [left - 1, point],
            [left + 8, point + 6],
          ],
          K
        );
        p.poly(
          [
            [left + 7, point - 4],
            [left + 1, point],
            [left + 7, point + 4],
          ],
          '#ffc93d'
        );
      },
    };
  },
};

/* quasi: it is watching. */
const booth = (p: Pen, x: number, lit: boolean, sign: string) => {
  p.box(x - 13, 106, 26, 34, lit ? '#5e9a2e' : '#4a7a24', K, '#8ac840');
  p.rect(x - 12, 108, 2, 31, '#6aa834');
  p.rect(x + 9, 108, 3, 31, '#35591a');
  p.box(x - 16, 101, 32, 7, '#6aa834', K, '#b0e070', '#35591a');
  p.box(x - 7, 113, 14, 16, lit ? '#d8ff9a' : '#24381a', K);
  p.text(sign, x + 0.5, 116, lit ? '#24381a' : '#d8ff9a', { align: 'center' });
};
const watch: Rules = {
  title: 'It is watching',
  how: ['Hold → to sneak past.', 'Stand still while the eye is open'],
  goal: 5,
  lives: 3,
  start: (s) => {
    // Out of one booth and into the other.
    const [IN, OUT, HOME] = [-6, 238, 22];
    let x = HOME;
    let lid = 0;
    let state: 'shut' | 'opening' | 'open' = 'shut';
    let left = 70;
    let caught = 0;
    let walk = 0;
    let moving = false;
    let back = false;
    let trip: 'in' | 'out' | undefined;
    let glad = 0;
    let look = -20;
    const bits = crumbs();
    return {
      step({ held }) {
        if (--left < 0) {
          if (state === 'shut') {
            state = 'opening';
            left = Math.max(15, 27 - s.score * 2);
            s.sound.clink();
          } else if (state === 'opening') {
            // Sometimes it only blinks.
            state = s.random() < 0.18 ? 'shut' : 'open';
            left = state === 'open' ? s.int(40, 85) : s.int(24, 60);
          } else {
            state = 'shut';
            left = s.int(38, 110);
          }
        }
        const to = state === 'shut' ? 0 : state === 'opening' ? 0.34 : 1;
        lid += (to - lid) * (state === 'open' ? 0.5 : 0.18);
        look += (clamp((x - 120) / 110, -1, 1) * 24 - look) * 0.12;
        if (glad) glad--;
        bits.step();
        if (caught) {
          if (!--caught) x = HOME;
          return;
        }
        if (trip) {
          moving = true;
          back = false;
          walk++;
          x += 1.4;
          if (trip === 'in' && x > OUT) {
            trip = 'out';
            glad = 40;
            s.good(224, 98, 'token!');
            bits.burst(OUT - 8, 100, ['#d8ff9a', '#8ac840', '#ffffff'], 12);
            x = IN;
          } else if (trip === 'out' && x > HOME) trip = undefined;
          return;
        }
        const go = held.has('right') || held.has('go');
        back = held.has('left') && !go;
        moving = go || back;
        if (go || back) {
          x = Math.max(HOME, x + (go ? 0.95 + s.score * 0.03 : -0.9));
          walk++;
          if (walk % 14 === 0)
            s.sound.pitch(150 + (walk % 28) * 3, 0.04, 0.12, 'triangle');
        }
        if ((go || back) && state === 'open' && lid > 0.8) {
          caught = 70;
          s.bad(x, 100, 'seen!');
        } else if (x > 214) trip = 'in';
      },
      bot: () => (state === 'shut' && !(left < 2) ? ['right'] : []),
      hero: () => {
        // Startled first, then back to where he came from.
        const run = ease((40 - caught) / 38);
        const flees = caught > 0 && caught < 40;
        return {
          x: flees ? x + (HOME - x) * run : x,
          y: 140,
          flip: flees || back,
          step: flees ? s.t * 0.9 : walk * 0.9,
          pose: flees ? 'run' : caught ? 'hurt' : moving ? 'run' : 'stand',
        };
      },
      draw(p) {
        const [ex, ey] = [120, 46];
        const angry = caught > 0;
        const wide = angry ? 2 : 4 + Math.round((1 - lid) * 2);
        // Set into the wall.
        p.ellipse(ex, ey, 68, 44, K);
        p.ellipse(ex, ey, 66, 42, '#4a304a');
        p.ellipse(ex, ey - 1, 64, 39, '#6a4a6a');
        p.ellipse(ex, ey - 3, 58, 34, '#8a6a86');
        for (let i = 0; i < 9; i++) {
          const a = Math.PI + ((i + 1) / 10) * Math.PI;
          p.line(
            ex + Math.cos(a) * 56,
            ey + Math.sin(a) * 34,
            ex + Math.cos(a) * 66,
            ey + Math.sin(a) * 45 - 2,
            K,
            2
          );
        }
        p.ellipse(ex, ey, 53, 31, K);
        p.ellipse(ex, ey, 51, 29, '#c8b898');
        p.ellipse(ex, ey + 2, 49, 26, angry ? '#ffc0b0' : '#f4ecc8');
        for (const [a, b, c, d] of [
          [-46, 4, -32, 0],
          [-32, 0, -26, 5],
          [46, 2, 34, -4],
          [34, -4, 30, 1],
          [-38, 12, -28, 14],
          [40, 11, 29, 13],
        ])
          p.line(ex + a, ey + b, ex + c, ey + d, angry ? '#e03c3c' : '#d89a88');
        const [ix, iy] = [ex + look, ey + 6];
        p.disc(ix, iy, 17, '#2f4f18');
        p.disc(ix, iy, 15, '#5e9a2e');
        p.disc(ix, iy, 11, '#8ac840');
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          p.line(
            ix + Math.cos(a) * 8,
            iy + Math.sin(a) * 8,
            ix + Math.cos(a) * 13,
            iy + Math.sin(a) * 13,
            i % 2 ? '#b0e070' : '#4a7a24'
          );
        }
        p.ellipse(ix, iy, wide, 13, K);
        p.rect(ix - 8, iy - 9, 5, 5, '#ffffff');
        p.rect(ix + 6, iy + 5, 2, 2, '#e8ffd0');
        // Lids that bend with the eye.
        for (let q = -52; q < 52; q++) {
          const half = 30 * Math.sqrt(Math.max(0, 1 - ((q + 0.5) / 52) ** 2));
          const top = ey - half * lid;
          const low = ey + half * lid;
          if (lid > 0.97) continue;
          p.rect(ex + q, ey - half, 1, top - ey + half, '#8a6a86');
          p.rect(ex + q, low, 1, ey + half - low, '#7a5a78');
          const fold = (half * (1 - lid)) / 2;
          p.rect(ex + q, ey - half + fold, 1, 1, '#6a4a6a');
          p.rect(ex + q, top - 1, 1, 2, '#3a2038');
          p.rect(ex + q, low, 1, 1, '#4a304a');
        }
        booth(p, IN - 6, false, '>');
        booth(p, OUT, glad > 0 && glad % 14 > 5, ';');
        if (caught > 40) {
          p.rect(x - 1, 100, 3, 8, '#ff7a6a');
          p.rect(x - 1, 110, 3, 3, '#ff7a6a');
        }
      },
      front(p) {
        booth(p, IN - 6, false, '>');
        booth(p, OUT, glad > 0 && glad % 14 > 5, ';');
        bits.draw(p);
      },
    };
  },
};

/* Moonqwake: put the sensors down where it shakes. */
const globe = art(44, 44, 22, 22, (p) => {
  p.disc(22, 22, 21, '#1a3a78');
  p.disc(22, 22, 19, '#2a6ac8');
  p.disc(19, 18, 14, '#3a82dc');
  // Only what is on the disc.
  const land = (x: number, y: number, rx: number, ry: number) => {
    for (let i = -ry; i < ry; i++) {
      const wide = rx * Math.sqrt(1 - (i / ry) ** 2) + hash(i, x) * 3;
      for (let k = Math.round(-wide); k < wide; k++) {
        const [q, u] = [x + k, y + i];
        if (Math.hypot(q - 21.5, u - 21.5) < 18.5)
          p.rect(q, u, 1, 1, q + u > 50 ? '#3f7a34' : '#5ea83e');
      }
    }
  };
  land(13, 14, 8, 6);
  land(17, 27, 4, 8);
  land(33, 18, 6, 9);
  land(31, 34, 5, 3);
  for (const [x, y, w] of [
    [9, 21, 12],
    [22, 9, 11],
    [24, 28, 13],
    [12, 34, 8],
  ]) {
    p.rect(x, y, w, 2, '#e8f4ff');
    p.rect(x + 3, y - 1, w - 5, 1, '#e8f4ff');
  }
  // Night on the far side.
  p.g.globalAlpha = 0.5;
  for (let y = 0; y < 44; y++)
    for (let x = 0; x < 44; x++)
      if (
        Math.hypot(x - 21.5, y - 21.5) < 20.5 &&
        Math.hypot(x - 14, y - 13) > 23 + ((x + y) % 2)
      )
        p.rect(x, y, 1, 1, '#070a1c');
  p.g.globalAlpha = 1;
});
const space = backdrop((p) => {
  p.rect(-200, -260, 640, 420, '#0a0a18');
  for (let i = 0; i < 420; i++) {
    // A band of them goes across.
    const x = -200 + hash(i, 1) * 640;
    const y =
      i % 3
        ? -260 + hash(i, 2) * 370
        : 20 - (x + 200) * 0.22 + (hash(i, 2) - 0.5) * 50;
    p.rect(x, y, 1, 1, ['#5d6590', '#3a4066', '#8f98c4', '#ffffff'][i % 4]);
    if (i % 60 === 0) {
      p.rect(x - 1, y, 3, 1, '#c8d8ff');
      p.rect(x, y - 1, 1, 3, '#c8d8ff');
    }
  }
  const hills = (
    base: number,
    high: number,
    turns: number,
    c: string,
    d: string
  ) => {
    for (let x = -200; x < 440; x++) {
      const a = ((x + 200) / 640) * TAU;
      const y =
        base -
        high * (Math.sin(a * turns) + Math.sin(a * 7 + base) * 0.5) -
        Math.abs(Math.sin(a * 13)) * 3;
      p.rect(x, y, 1, 160 - y, c);
      p.rect(x, y, 1, 1, d);
    }
  };
  hills(82, 11, 3, '#171a30', '#262b4a');
  hills(102, 9, 4, '#23273f', '#3a4062');
});
const lander: Rules = {
  title: 'Touchdown',
  chamber: true,
  floor: true,
  how: ['Land softly on the lit pad.', '↑ or space thrusts, ← → steers'],
  goal: 5,
  lives: 3,
  start: (s) => {
    const N = 25;
    let ground: number[] = [];
    /** What the ground is on its way to. */
    let next: number[] = [];
    let pad = 0;
    let ship = { x: 40, y: 14, vx: 0.4, vy: 0 };
    let fire = [false, 0] as [boolean, number];
    let quake = 0;
    /** After a landing: he puts a sensor down, leaves, and it shakes. */
    let rest = 0;
    let enter = 0;
    let gone = false;
    const sensors: number[] = [];
    const plate = { at: 0, up: 1 };
    const bits = crumbs();
    const DUST = ['#c4c9d4', '#8d93a6', '#a8adbe'];
    const SHAKE = 44;
    const shape = () => {
      next = Array.from({ length: N }, () => s.int(94, 124));
      pad = s.int(3, N - 6);
      for (let i = 0; i < 4; i++) next[pad + i] = next[pad];
    };
    const fresh = () => {
      const side = pad > N / 2 ? 24 : PW - 24;
      ship = { x: side, y: 14, vx: side < 120 ? 0.4 : -0.4, vy: 0 };
      gone = false;
      enter = 40;
    };
    shape();
    ground = [...next];
    plate.at = pad;
    fresh();
    enter = 0;
    const at = (x: number) => {
      const u = clamp(x / 10, 0, N - 1.001);
      const i = Math.floor(u);
      return ground[i] + (ground[i + 1] - ground[i]) * (u - i);
    };
    const [left, right] = [() => pad * 10, () => (pad + 3) * 10];
    const top = () => ship.y - (enter / 40) ** 2 * 290;
    return {
      step({ held }) {
        bits.step(0.03);
        if (quake) {
          quake--;
          ground.forEach((y, i) => (ground[i] += (next[i] - y) * 0.12));
          if (!quake) ground = [...next];
        }
        plate.up = clamp(plate.up + (plate.at === pad ? 0.06 : -0.1), 0, 1);
        if (!plate.up) plate.at = pad;
        if (enter) {
          enter--;
          fire = [enter < 26, 0];
          return;
        }
        if (rest) {
          rest--;
          if (!gone) {
            const off = 110 - rest;
            fire = [off > 26, 0];
            if (off > 26) ship.y -= ((off - 26) / 9) ** 2;
            if (rest === SHAKE) {
              shape();
              quake = SHAKE;
              s.sound.boom();
            }
          }
          if (!rest) fresh();
          return;
        }
        const up = held.has('up') || held.has('go');
        const side = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
        fire = [up, side];
        ship.vy += 0.0125 - (up ? 0.034 : 0);
        ship.vx = clamp(ship.vx + side * 0.02, -1.5, 1.5) * 0.997;
        ship.x += ship.vx;
        ship.y += ship.vy;
        if (ship.x < 6 || ship.x > PW - 6) {
          ship.x = clamp(ship.x, 6, PW - 6);
          ship.vx *= -0.4;
        }
        if (ship.y < 6) {
          ship.y = 6;
          ship.vy = Math.max(0, ship.vy);
        }
        const floor = Math.min(at(ship.x - 6), at(ship.x + 6));
        // The jet blows dust off the ground.
        if (up && floor - ship.y < 34 && s.t % 4 === 0)
          bits.burst(ship.x, at(ship.x) - 1, DUST, 2, 0.8);
        if (ship.y + 8 < floor) return;
        ship.y = floor - 8;
        const on = ship.x - 5 > left() && ship.x + 5 < right();
        bits.burst(ship.x, ship.y + 8, DUST, 10, 1);
        if (on && ship.vy < 0.62 && Math.abs(ship.vx) < 0.55) {
          rest = 110;
          sensors.push(ship.x);
          s.sound.clink();
          s.good(ship.x, ship.y - 18, 'soft');
        } else {
          rest = 56;
          gone = true;
          bits.burst(
            ship.x,
            ship.y,
            ['#ffb04a', '#ff7a3c', '#fff0c0', '#8d93a6'],
            26,
            2.2
          );
          s.bad(ship.x, ship.y - 12, on ? 'too fast' : 'off the pad');
        }
        fire = [false, 0];
      },
      bot() {
        if (rest || enter) return [];
        const keys: Key[] = [];
        const to = (left() + right()) / 2;
        const want = clamp((to - ship.x) * 0.022, -0.75, 0.75);
        if (Math.abs(want - ship.vx) > 0.05)
          keys.push(want > ship.vx ? 'right' : 'left');
        const near = Math.abs(to - ship.x) < 8;
        // Stays high until it is above the pad.
        const fall = near
          ? clamp((next[pad] - ship.y - 8) * 0.013, 0.22, 0.6)
          : clamp((44 - ship.y) * 0.02, -0.4, 0.4);
        if (ship.vy > fall) keys.push('up');
        return keys;
      },
      hero: () => ({
        x: ship.x,
        y: top() + 8,
        flip: ship.vx < 0,
        hide: gone,
        pose: rest && !fire[0] ? 'stand' : fire[0] ? 'jump' : 'fall',
      }),
      draw(p, v) {
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#0a0a18');
        space(p, v);
        globe(p, 190, 26);
        const jolt = quake ? Math.sin(quake * 1.9) * (quake / 20) : 0;
        p.at(jolt, 0, () => {
          for (let x = Math.floor(v.l); x < v.r; x++) {
            const out = Math.max(0, -x, x - PW);
            const y = Math.round(
              at(x) - out * 0.9 - (out && Math.sin(x / 7) * 4)
            );
            const low = 14 + noise(x / 9, 3) * 6;
            p.rect(x, y, 1, 2, '#dfe2ea');
            p.rect(x, y + 2, 1, low, '#8a90a4');
            p.rect(x, y + 2 + low, 1, 22, '#6a7086');
            p.rect(x, y + 24 + low, 1, v.b - y, '#50566c');
            if (hash(x, 7) > 0.8)
              p.rect(x, y + 4 + hash(x, 8) * 30, 2, 2, '#5d6378');
          }
          // Craters in the slopes.
          for (let i = 0; i < 12; i++) {
            const x = -170 + i * 53 + hash(i, 41) * 24;
            const out = Math.max(0, -x, x - PW);
            const y = at(x) - out * 0.9 + 20 + hash(i, 42) * 16;
            const w = 6 + hash(i, 43) * 7;
            p.ellipse(x, y + 1, w + 1, w * 0.4 + 1, '#9aa0b4');
            p.ellipse(x, y, w, w * 0.4, '#454a60');
            p.ellipse(x + 1, y + 1, w - 2, w * 0.4 - 1, '#5a6076');
          }
          // What he has put down so far listens on.
          sensors.forEach((x, i) => {
            const y = at(x);
            p.line(x, y - 5, x - 5, at(x - 5), '#8d93a6');
            p.line(x, y - 5, x + 5, at(x + 5), '#8d93a6');
            p.box(x - 4, y - 10, 8, 6, '#e8b84a', K, '#fff0a0');
            const on = quake ? quake % 6 < 3 : (s.t + i * 17) % 50 < 8;
            p.rect(x - 1, y - 13, 2, 3, on ? '#ff6a5c' : '#7a3a3a');
          });
          const mid = plate.at * 10 + 15;
          const y = at(mid);
          const w = Math.round(plate.up * 16);
          if (w) {
            p.box(mid - w, y - 1, w * 2, 5, '#ffc93d', K, '#fff0a0');
            for (let x = -w + 3; x < w - 3; x += 6)
              p.rect(mid + x, y, 3, 3, '#5a4a2a');
            for (const x of [mid - w + 1, mid + w - 2]) {
              p.rect(x, y - 1 - 9 * plate.up, 1, 9 * plate.up, '#8d93a6');
              const on = s.t % 30 < 15;
              if (on)
                p.rect(x - 2, y - 13 * plate.up, 5, 5, 'rgba(255,106,92,0.3)');
              p.rect(
                x - 1,
                y - 12 * plate.up,
                3,
                3,
                on ? '#ff6a5c' : '#7a3a3a'
              );
            }
          }
        });
        bits.draw(p);
        if (gone) return;
        const [x, y] = [ship.x, top()];
        const back = ship.vx < 0 ? 4 : -5;
        if (fire[0]) {
          const long = 8 + (s.t % 3) * 2;
          p.rect(x + back - 2, y + 1, 5, long * 0.6, '#ff7a3c');
          p.rect(x + back - 1, y + 1, 3, long, '#ffb04a');
          p.rect(x + back, y + 1, 1, long * 0.6, '#fff0c0');
        }
        if (fire[1]) {
          const q = x - fire[1] * 8;
          p.rect(q - 2, y - 4, 4, 3, '#ffb04a');
          p.rect(q - fire[1] * 3 - 1, y - 3, 3, 1, '#ffe08a');
        }
        if (rest || enter) return;
        const safe = ship.vy < 0.62;
        if (!safe || at(x) - y < 46)
          p.text(
            safe ? 'soft' : 'too fast',
            x > 190 ? x - 12 : x + 12,
            y - 12,
            safe ? '#8fe06a' : '#ff7a6a',
            { outline: K, align: x > 190 ? 'right' : 'left' }
          );
      },
    };
  },
};

/* noteboard: play back what the others wrote. */
const PADS = [
  ['left', '#ff6a8a', 262, '#a8304e', '#ffc0cc'],
  ['up', '#ffd45a', 330, '#a87420', '#fff0b0'],
  ['down', '#6ad880', 392, '#2f8a4a', '#c8ffd0'],
  ['right', '#5ab8f8', 523, '#2a68a8', '#c8ecff'],
] as const;
/** An arrow of big pixels, pointing like the key. */
const arrow = (p: Pen, x: number, y: number, way: number, c: string) => {
  for (let i = 0; i < 5; i++) {
    const [w, off] = [i * 2 + 2, i - 5];
    if (way === 0) p.rect(x + off, y - i - 1, 1, w, c);
    if (way === 1) p.rect(x - i - 1, y + off, w, 1, c);
    if (way === 2) p.rect(x - i - 1, y - off - 1, w, 1, c);
    if (way === 3) p.rect(x - off - 1, y - i - 1, 1, w, c);
  }
  if (way === 0) p.rect(x, y - 2, 5, 4, c);
  if (way === 1) p.rect(x - 2, y, 4, 5, c);
  if (way === 2) p.rect(x - 2, y - 5, 4, 5, c);
  if (way === 3) p.rect(x - 5, y - 2, 5, 4, c);
};
const echo: Rules = {
  title: 'Play it back',
  how: ['Listen, then play the same tune', 'with the arrows. It gets longer'],
  goal: 6,
  lives: 3,
  start: (s) => {
    let tune = [s.int(0, 3), s.int(0, 3)];
    let at = 0;
    let wait = 40;
    let mine = false;
    let slow = 0;
    const glow = [0, 0, 0, 0];
    const spots = [
      [48, 119],
      [96, 119],
      [144, 119],
      [192, 119],
    ];
    const TOP = 106;
    const me = { x: 226, y: PH };
    let goal = 226;
    let hop = 0;
    let flip = true;
    let oops = 0;
    let glad = 0;
    let notes: { x: number; y: number; t: number; i: number }[] = [];
    const ring = (i: number) => {
      glow[i] = 1;
      notes.push({ x: spots[i][0], y: TOP - 8, t: 0, i });
      s.sound.pitch(PADS[i][2], 0.3, 0.3, 'square');
    };
    const pace = () => Math.max(17, 32 - s.score * 2);
    return {
      step({ hit, click, mouse }) {
        glow.forEach((g, i) => (glow[i] = Math.max(0, g - 0.045)));
        me.x += (goal - me.x) * 0.3;
        me.y += ((goal === 226 ? PH : TOP) - me.y) * 0.3;
        if (hop) hop--;
        if (oops) oops--;
        if (glad) glad--;
        for (const note of notes) note.t++;
        notes = notes.filter(({ t }) => t < 60);
        if (!mine) {
          if (--wait > 0) return;
          if (at < tune.length) {
            ring(tune[at++]);
            wait = pace();
          } else {
            mine = true;
            at = 0;
            slow = 0;
          }
          return;
        }
        slow++;
        let i = PADS.findIndex(([key]) => hit.has(key));
        if (click && mouse)
          i = spots.findIndex(
            ([x, y]) => Math.hypot(mouse.x - x, mouse.y - y) < 22
          );
        if (i < 0 && slow < 300) return;
        slow = 0;
        if (i >= 0) {
          ring(i);
          if (spots[i][0] !== goal) flip = spots[i][0] < goal;
          goal = spots[i][0];
          hop = 12;
        }
        const again = (after: number) => {
          mine = false;
          at = 0;
          wait = after;
        };
        if (i !== tune[at]) {
          oops = 40;
          s.bad(120, 66, i < 0 ? 'too slow' : 'wrong note');
          again(55);
        } else if (++at === tune.length) {
          glad = 40;
          s.good(120, 66, 'yes');
          tune = [...tune, s.int(0, 3)];
          again(50);
        }
      },
      bot: () => (mine && slow > 11 ? [PADS[tune[at]][0]] : []),
      hero: () => ({
        x: me.x,
        y: me.y - Math.sin((hop / 12) * Math.PI) * 14,
        flip,
        pose: oops ? 'hurt' : hop ? 'jump' : 'stand',
      }),
      draw(p) {
        board(p, 56, -12, 128, 46, '#1a1436', '#5a4a8c');
        p.text(
          oops
            ? 'listen again'
            : glad
              ? 'one more note'
              : mine
                ? 'your turn'
                : 'listen',
          120.5,
          -5,
          oops ? '#ff7a6a' : mine || glad ? '#8fe06a' : '#ffb04a',
          { align: 'center' }
        );
        // The last note only joins once the round starts.
        const long = tune.length - (glad ? 1 : 0);
        for (let i = 0; i < long; i++) {
          const x = 120 - long * 6 + i * 12;
          const known = glad > 0 || (mine && i < at);
          const heard = !mine && !oops && i < at;
          const c = known ? PADS[tune[i]] : undefined;
          const lift = glad ? Math.max(0, Math.sin(glad / 3 - i)) * 2 : 0;
          p.box(
            x,
            13 - lift,
            11,
            11,
            c ? c[1] : heard ? '#8a78c8' : '#2a2048',
            oops ? '#a8304e' : K,
            c ? c[4] : heard ? '#b8a8f0' : '#443a70'
          );
          if (mine && i === at) p.rect(x + 2, 26, 7, 2, '#8fe06a');
        }
        spots.forEach(([x], i) => {
          const [, c, , dark, light] = PADS[i];
          const g = glow[i];
          // The skin gives way when it is hit.
          const dip = Math.round(g * 3);
          p.rect(x - 18, 116, 37, 20, K);
          p.ellipse(x + 0.5, 136, 18, 4, K);
          p.rect(x - 17, 114, 35, 21, dark);
          p.ellipse(x + 0.5, 135, 17, 4, dark);
          p.rect(x - 15, 114, 5, 23, c);
          p.rect(x - 13, 114, 2, 23, light);
          p.rect(x + 13, 114, 5, 22, 'rgba(23,17,31,0.25)');
          for (let k = 0; k < 4; k++)
            p.rect(x - 9 + k * 7, 137, 2, 2, '#c4c9d4');
          p.ellipse(x + 0.5, 112 + dip, 21, 8, K);
          p.ellipse(x + 0.5, 113 + dip, 20, 7, '#8d93a6');
          p.ellipse(x + 0.5, 111 + dip, 20, 7, '#d7dbe6');
          p.ellipse(x + 0.5, 111 + dip, 17, 5, c);
          p.ellipse(
            x + 0.5,
            111 + dip,
            17 * Math.max(0.3, g),
            5 * Math.max(0.3, g),
            light
          );
          arrow(p, x + 1, 127, i, g > 0.4 ? '#ffffff' : CREAM);
        });
        for (const { x, y, t, i } of notes) {
          p.g.save();
          p.g.globalAlpha = Math.min(1, (60 - t) / 20);
          const [nx, ny] = [
            x + 14 + Math.sin(t / 8) * 4,
            y - 12 - ease(t / 60) * 34,
          ];
          for (const [d, c] of [
            [1, K],
            [0, PADS[i][1]],
          ] as const) {
            p.rect(nx - 3 - d, ny - d, 5 + d * 2, 4 + d * 2, c);
            p.rect(nx + 1 - d, ny - 9 - d, 1 + d * 2, 10 + d, c);
            p.rect(nx + 1 - d, ny - 9 - d, 5 + d * 2, 2 + d * 2, c);
          }
          p.g.restore();
        }
      },
    };
  },
};

/* StatPixel: the floor goes, like in the server's own games. */
const slab = (light: boolean) =>
  art(16, 16, 8, 8, (p) => {
    p.rect(0, 0, 15, 15, '#5c3322');
    p.rect(0, 0, 14, 14, light ? '#e4c282' : '#d0a464');
    p.rect(0, 0, 14, 1, '#fff0c0');
    p.rect(0, 1, 1, 13, light ? '#f4dca4' : '#e4c282');
    p.rect(0, 12, 14, 2, light ? '#c09450' : '#a87c40');
    p.rect(13, 1, 1, 13, light ? '#c09450' : '#a87c40');
    for (const [x, y, w] of light
      ? [
          [3, 4, 3],
          [8, 8, 2],
        ]
      : [
          [8, 3, 2],
          [3, 7, 4],
          [9, 9, 2],
        ])
      p.rect(x, y, w, 1, light ? '#cfa868' : '#b88c4c');
  });
const slabs = [slab(true), slab(false)];
const emerald = figure(
  [
    '....ww....',
    '...wlgg...',
    '..wllggg..',
    '.wlllgggd.',
    'wllllggggd',
    'wllllggggd',
    'wllllggggd',
    '.lllggggd.',
    '..llgggd..',
    '...lggd...',
    '....dd....',
  ],
  { w: '#e0ffe8', l: '#7af0a0', g: '#2fc864', d: '#168a44' }
);
const arena = backdrop((p) => {
  bands(p, -260, 160, [
    '#12101c',
    '#12101c',
    '#151221',
    '#1a1526',
    '#22192a',
    '#33202a',
    '#54291f',
  ]);
  // Blocks in the wall, and on them what the players did so far.
  for (let y = -260; y < 150; y += 16)
    for (let x = -200; x < 440; x += 16) {
      const n = hash(x, y, 3);
      if (n < 0.24) p.rect(x, y, 15, 15, 'rgba(255,220,200,0.035)');
      if (n > 0.8) p.rect(x, y, 15, 15, 'rgba(0,0,0,0.2)');
    }
  for (let i = 0; i < 9; i++) {
    const x = -196 + i * 72;
    const y = -36 + (i % 2) * 16;
    p.box(x, y, 58, 74, '#262a40', '#0c0b14', '#454d70');
    p.box(x + 5, y + 5, 14, 14, ['#c8966a', '#8a5a3c', '#e8c098'][i % 3], K);
    p.rect(x + 6, y + 6, 12, 4, ['#4a2a1c', '#c8963c', '#2a2a34'][i % 3]);
    p.rect(x + 8, y + 12, 2, 2, K);
    p.rect(x + 14, y + 12, 2, 2, K);
    for (let k = 0; k < 3; k++)
      p.rect(x + 23, y + 6 + k * 5, 12 + hash(i, k) * 18, 2, '#5f6a94');
    for (let k = 0; k < 8; k++) {
      const h = 6 + hash(i, k, 4) * 14 + k * 2;
      p.rect(x + 6 + k * 6, y + 68 - h, 4, h, '#8a6434');
      p.rect(x + 6 + k * 6, y + 68 - h, 4, 1, '#c8964a');
    }
  }
  // Pillars of dark rock stand in the lava.
  for (const [x, w, top] of [
    [-176, 44, 70],
    [-112, 32, 98],
    [-62, 26, 116],
    [276, 28, 108],
    [318, 40, 84],
    [382, 48, 62],
  ]) {
    p.box(x, top, w, 170 - top, '#2a1a20', K, '#6a3a30');
    for (let i = 0; i < 9; i++)
      p.rect(
        x + 2 + hash(x, i) * (w - 12),
        top + 5 + hash(x, i, 2) * 50,
        8,
        5,
        i % 2 ? '#38222a' : '#20141a'
      );
    p.rect(x + w - 3, top + 2, 2, 170 - top, '#8a4024');
  }
});
const floor: Rules = {
  title: 'Falling floor',
  chamber: true,
  floor: true,
  how: ['The floor falls behind you.', 'Collect the emeralds. arrows turn'],
  goal: 14,
  lives: 3,
  start: (s) => {
    const [C, R, Z] = [16, 9, 15];
    const gone = new Map<number, number>();
    let me = { x: 7, y: 4 };
    let from = { ...me };
    let way = [1, 0];
    let want = [1, 0];
    let u = 0;
    let gem = { x: 12, y: 4 };
    let dead = 0;
    let born = -20;
    /** Slabs on their way down. */
    let falls: { x: number; y: number; vy: number; a: number; c: number }[] =
      [];
    const bits = crumbs();
    let view: View = { l: 0, t: 0, r: PW, b: PH };
    const HEAL = 300;
    /** From here on a slab is coming back and holds again. */
    const BACK = 20;
    const id = (x: number, y: number) => y * C + x;
    const hole = (x: number, y: number) =>
      x < 0 || y < 0 || x >= C || y >= R || (gone.get(id(x, y)) ?? 0) > BACK;
    const place = () => {
      born = s.t;
      for (let i = 0; i < 60; i++) {
        gem = { x: s.int(1, C - 2), y: s.int(1, R - 2) };
        if (
          !hole(gem.x, gem.y) &&
          Math.abs(gem.x - me.x) + Math.abs(gem.y - me.y) > 3
        )
          return;
      }
    };
    const DIRS: Partial<Record<Key, [number, number]>> = {
      left: [-1, 0],
      right: [1, 0],
      up: [0, -1],
      down: [0, 1],
    };
    const speed = () => 0.082 + s.score * 0.003;
    const DROP = 42;
    // Hangs on the wall, and drops off it.
    const spot = (): Actor => {
      const go = Math.min(1, u);
      const x = (from.x + (me.x - from.x) * go) * Z + 7.5;
      const y = (from.y + (me.y - from.y) * go) * Z + 20;
      if (dead > DROP)
        return { x, y: y + ((90 - dead) / 3.4) ** 2, pose: 'fall' };
      // Comes back down on a rope.
      const high = ease(dead / DROP) * 170;
      return { x, y: y - high, pose: 'climb', step: x + y - high };
    };
    return {
      step({ hit, click, mouse }) {
        bits.step();
        for (const slab of falls) {
          slab.vy += 0.14;
          slab.y += slab.vy;
          slab.a += (hash(slab.x, slab.c) - 0.5) * 0.12;
          if (slab.y > 148)
            bits.burst(slab.x, 146, ['#ffd45a', '#f08a3c'], 5, 1.4);
        }
        falls = falls.filter(({ y }) => y <= 148);
        for (const [i, t] of gone) {
          if (t > 1) gone.set(i, t - 1);
          else gone.delete(i);
        }
        if (dead) {
          dead--;
          if (dead === 70)
            bits.burst(
              spot().x,
              146,
              ['#ffd45a', '#f08a3c', '#fff0c0'],
              16,
              2.4
            );
          if (dead !== DROP) return;
          for (const [i, t] of gone) gone.set(i, Math.min(t, BACK));
          me = { x: 7, y: 4 };
          from = { ...me };
          way = want = [1, 0];
          u = 0;
          place();
          return;
        }
        for (const key of hit) want = DIRS[key] ?? want;
        if (click && mouse) {
          const dx = mouse.x - (me.x + 0.5) * Z;
          const dy = mouse.y - (me.y + 0.5) * Z - 2;
          want =
            Math.abs(dx) > Math.abs(dy)
              ? [Math.sign(dx), 0]
              : [0, Math.sign(dy)];
        }
        u += speed();
        if (u < 1) return;
        u -= 1;
        gone.set(id(from.x, from.y), HEAL - 110);
        falls.push({
          x: from.x * Z + 7.5,
          y: from.y * Z + 9.5,
          vy: 0,
          a: 0,
          c: (from.x + from.y) % 2,
        });
        from = { ...me };
        // Straight back would only be into the hole.
        if (want[0] !== -way[0] || want[1] !== -way[1]) way = want;
        me = { x: me.x + way[0], y: me.y + way[1] };
        if (hole(me.x, me.y)) {
          dead = 90;
          s.bad(
            clamp(me.x * Z + 8, 20, PW - 20),
            clamp(me.y * Z, 20, 120),
            'fell'
          );
        } else if (me.x === gem.x && me.y === gem.y) {
          s.good(me.x * Z + 8, me.y * Z - 6);
          bits.burst(
            me.x * Z + 8,
            me.y * Z + 8,
            ['#7af0a0', '#2fc864', '#e0ffe8'],
            12
          );
          place();
        }
      },
      bot() {
        if (dead) return [];
        // Shortest way to the emerald over what is left, else the most room.
        const start = id(me.x, me.y);
        const flood = (x0: number, y0: number, goal = -1) => {
          const seen = new Map([[id(x0, y0), 0]]);
          const queue = [[x0, y0]];
          for (const [x, y] of queue)
            for (const [dx, dy] of Object.values(DIRS)) {
              const [nx, ny] = [x + dx, y + dy];
              const n = id(nx, ny);
              if (
                hole(nx, ny) ||
                n === start ||
                n === id(from.x, from.y) ||
                seen.has(n)
              )
                continue;
              seen.set(n, (seen.get(id(x, y)) ?? 0) + 1);
              queue.push([nx, ny]);
            }
          return { room: seen.size, far: seen.get(goal) };
        };
        let best: [Key, number] | undefined;
        for (const [key, [dx, dy]] of Object.entries(DIRS) as [
          Key,
          [number, number],
        ][]) {
          if ((dx === -way[0] && dy === -way[1]) || hole(me.x + dx, me.y + dy))
            continue;
          const { room, far } = flood(me.x + dx, me.y + dy, id(gem.x, gem.y));
          const value = Math.min(room, 30) * 10 - (far ?? 60);
          if (!best || value > best[1]) best = [key, value];
        }
        return best && s.t % 2 ? [best[0]] : [];
      },
      hero: () => spot(),
      draw(p, v) {
        view = v;
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#12101c');
        arena(p, v);
        // The wall hangs on chains.
        for (const x of [14, 222])
          for (let y = -8; y > v.t - 8; y -= 6) {
            p.box(x, y, 5, 7, '#6a6f82', K, '#a8adbe');
            p.rect(x + 2, y + 2, 1, 3, K);
          }
        p.box(-7, -6, PW + 14, 150, '#5c3322', K, '#c8703c', '#3a1a10');
        p.box(-3, -1, PW + 6, 141, '#1c1018', K);
        for (const x of [-5, PW + 2])
          for (let y = 4; y < 140; y += 22) p.rect(x, y, 3, 3, '#f0a868');
        for (let y = 0; y < R; y++)
          for (let x = 0; x < C; x++) {
            const t = gone.get(id(x, y)) ?? 0;
            if (t > BACK) continue;
            // The one he has just left comes loose.
            const loose =
              !dead && u > 0.35 && x === from.x && y === from.y && s.t > 12;
            slabs[(x + y) % 2](
              p,
              x * Z + 8 + (loose ? Math.sin(s.t * 2) * 0.8 : 0),
              y * Z + 10 + (loose ? 1 : 0),
              0,
              t ? 1 - t / (BACK + 1) : 1
            );
          }
        for (const { x, y, a, c } of falls) slabs[c](p, x, y, a, 0.94);
        const age = clamp((s.t - born) / 14, 0, 1);
        const size = ease(age) + Math.sin(age * Math.PI) * 0.25;
        const bob = Math.sin(s.t / 9) * 1.5;
        const [gx, gy] = [gem.x * Z + 7.5, gem.y * Z + 9];
        p.ellipse(gx, gy + 6, 4 * size, 1.5, 'rgba(60,30,20,0.45)');
        if (size > 0.05) p.sprite(emerald(), gx, gy + 5 + bob, { scale: size });
        const shine = s.t % 90;
        if (shine < 12) {
          const w = shine < 4 || shine > 8 ? 1 : 2;
          p.rect(gx + 3 - w, gy - 4 + bob, w * 2 + 1, 1, '#ffffff');
          p.rect(gx + 3, gy - 4 - w + bob, 1, w * 2 + 1, '#ffffff');
        }
        const { x, y } = spot();
        if (dead && dead <= DROP) {
          p.rect(x - 1, v.t, 3, y - 24 - v.t, K);
          p.rect(x, v.t, 1, y - 24 - v.t, '#c8a062');
        }
      },
      front(p) {
        const v = view;
        for (let x = Math.floor(v.l / 4) * 4; x < v.r; x += 4) {
          const y = Math.round(
            146 + Math.sin(s.t / 18 + x / 22) * 2 + Math.sin(s.t / 11 - x / 9)
          );
          p.rect(x, y, 4, 2, '#ffe08a');
          p.rect(x, y + 2, 4, 4, '#ffa03c');
          p.rect(x, y + 6, 4, 14, '#e8642c');
          p.rect(x, y + 20, 4, v.b - y - 20, '#b8401c');
        }
        // Slow streaks, and bubbles that come up and burst.
        for (let i = 0; i < 26; i++) {
          const x = -190 + ((hash(i, 51) * 640 + s.t * 0.12) % 640);
          p.rect(
            x,
            156 + hash(i, 52) * 60,
            8 + hash(i, 53) * 16,
            2,
            i % 2 ? '#f08a3c' : '#d0522a'
          );
        }
        for (let i = 0; i < 9; i++) {
          const life = 80 + hash(i, 61) * 60;
          const t = s.t + hash(i, 62) * life;
          const x = -170 + hash(i, 63, Math.floor(t / life)) * 580;
          const rise = (t % life) / life;
          const y = 170 - Math.min(1, rise * 1.3) * 24;
          const r = 2 + rise * 3;
          if (rise < 0.9) {
            p.disc(x, y, r, '#ffa03c');
            p.rect(x - r / 2, y - r / 2, 2, 1, '#ffe08a');
          } else
            for (const q of [-5, 0, 4])
              p.rect(x + q, y - 4 - (rise - 0.9) * 50, 2, 2, '#ffe08a');
        }
        bits.draw(p);
      },
    };
  },
};

/* Minecraft names: spell it before someone else has it. */
const WORDS = [
  'ROBOT',
  'PIZZA',
  'QUEEN',
  'ZOMBIE',
  'WIZARD',
  'BASKET',
  'DRAGON',
  'TORCH',
  'MAGIC',
  'JUNGLE',
  'PICKLE',
  'COOKIE',
  'VILLAGE',
  'KNIFE',
  'GUITAR',
];
const spell: Rules = {
  title: 'Claim the name',
  stand: 120,
  how: [
    'A name is free! Spell it first.',
    '← → picks a letter, space takes it',
  ],
  goal: 6,
  lives: 3,
  start: (s) => {
    const list = [...WORDS]
      .map((word) => ({ word, r: s.random() }))
      .sort((a, b) => a.r - b.r);
    let n = 0;
    let letters: {
      c: string;
      used: number;
      x: number;
      /** Where it is right now. */
      px: number;
      py: number;
      no: number;
    }[] = [];
    let lost = false;
    let wide = 0;
    const bits = crumbs();
    const REST = 64;
    let made = '';
    let at = 0;
    let time = 0;
    let rest = 0;
    const word = () => list[n % list.length].word;
    const next = () => {
      const from = word();
      const order = [...from]
        .map((c) => ({ c, r: s.random() }))
        .sort((a, b) => a.r - b.r);
      if (order.map(({ c }) => c).join('') === from) order.reverse();
      letters = order.map(({ c }, i) => ({
        c,
        used: -1,
        x: 120 - from.length * 14 + i * 28,
        px: 120 - from.length * 14 + i * 28,
        // From behind the table, one after the other.
        py: 106 + i * 7,
        no: 0,
      }));
      lost = false;
      made = '';
      at = 0;
      time = 0;
    };
    next();
    wide = word().length;
    const limit = () => 780 - s.score * 50;
    const free = (from: number, way: number) => {
      for (let i = 1; i <= letters.length; i++) {
        const k = (from + way * i + letters.length * i) % letters.length;
        if (letters[k].used < 0) return k;
      }
      return from;
    };
    /** A claimed name goes through its letters like a wave. */
    const hop = (i: number) =>
      Math.max(0, Math.sin((REST - rest - i * 3) / 4)) * 3;
    const take = () => {
      const letter = letters[at];
      if (letter.used >= 0) return;
      if (letter.c !== word()[made.length]) {
        time += 70;
        s.sound.bounce();
        letter.no = 16;
        s.pop(letter.x + 13, 74, 'not yet', '#ff9a8a');
        return;
      }
      letter.used = made.length;
      made += letter.c;
      s.sound.clink();
      if (made === word()) {
        rest = REST;
        s.good(120, 16, 'claimed');
      } else at = free(at, 1);
    };
    return {
      step({ hit, click, mouse }) {
        bits.step();
        wide += (word().length - wide) * 0.2;
        const x0 = 120 - word().length * 14;
        letters.forEach((letter, i) => {
          if (letter.no) letter.no--;
          const on = letter.used >= 0;
          const down = rest > 0 && rest < 18;
          const y = on
            ? down
              ? 66
              : 38
            : lost && rest < 40
              ? 108
              : 78 + (i === at && !rest ? -4 : 0);
          const x = on ? x0 + letter.used * 28 : letter.x;
          letter.px += (x - letter.px) * 0.28;
          letter.py += (y - letter.py) * 0.28;
        });
        if (rest === REST - 12 && !lost)
          bits.burst(120, 48, ['#8fe06a', '#d8ffc0', '#ffe08a'], 22, 2.4);
        if (rest) {
          if (--rest) return;
          n++;
          return next();
        }
        if (++time > limit()) {
          rest = REST + 26;
          lost = true;
          return s.bad(120, 16, 'taken');
        }
        if (hit.has('right')) at = free(at, 1);
        if (hit.has('left')) at = free(at, -1);
        if (click && mouse) {
          const i = letters.findIndex(
            ({ x }) => mouse.x >= x && mouse.x < x + 26
          );
          if (i < 0 || mouse.y < 72) return;
          at = i;
          take();
        } else if (hit.has('go')) take();
      },
      bot() {
        if (rest || s.t % 12) return [];
        return letters[at].c === word()[made.length] && letters[at].used < 0
          ? ['go']
          : ['right'];
      },
      draw(p) {
        const long = word().length;
        const x0 = 120 - long * 14;
        const half = wide * 14;
        posts(p, [120 - half - 2, 120 + half - 6], 60, '#54362a');
        p.box(
          120 - half - 6,
          16,
          half * 2 + 10,
          52,
          '#6e4a36',
          K,
          '#c09a6c',
          '#3a241a'
        );
        bar(p, 1 - time / limit(), 22, 120 - half, half * 2 - 2);
        const tile = (
          x: number,
          y: number,
          c: string,
          [fill, line, low, ink]: readonly string[]
        ) => {
          p.box(x, y, 26, 24, fill, line, '#ffffff', low);
          p.rect(x + 1, y + 20, 24, 2, low);
          p.head(c, x + 13.5, y + 6, ink, { align: 'center' });
        };
        const plain = [CREAM, K, '#d8c09a', '#3a2a2a'];
        // What comes and goes does so behind the edge of the sign.
        inside(p, 120 - half - 4, 36, half * 2 + 6, 30, () => {
          for (let i = 0; i < long; i++) {
            p.box(x0 + i * 28, 38, 26, 24, '#1c1622', K, '#3a3044');
            if (i === made.length && !rest && s.t % 40 < 24)
              p.rect(x0 + i * 28 + 6, 57, 14, 2, '#ffc93d');
          }
          // The first letter as a hint once it takes long.
          if (time > limit() * 0.35 && !made && !rest)
            p.head(word()[0], x0 + 13.5, 44, '#6a5a78', { align: 'center' });
          for (const { c, used, px, py } of letters)
            if (used >= 0 && py < 40 + (rest ? 40 : 0))
              tile(
                px,
                py - (rest > REST - 24 && !lost ? hop(used) : 0),
                c,
                rest && !lost && used * 3 < REST - rest
                  ? ['#8fe06a', K, '#5ea83e', '#1f4a18']
                  : plain
              );
          // Somebody else has it: this is what it would have been.
          if (lost)
            for (let i = made.length; i < long; i++) {
              const u = ease((REST + 26 - rest - i * 4) / 14);
              const off = ease((18 - rest) / 14);
              tile(x0 + i * 28, 64 - u * 26 + off * 28, word()[i], [
                '#e87a6a',
                K,
                '#a83a34',
                '#4a1414',
              ]);
            }
        });
        const loose = (front: boolean) =>
          letters.forEach(({ c, used, px, py, no }, i) => {
            const flying = used >= 0;
            if (flying ? !front || (rest > 0 && rest < 30) || py < 40 : front)
              return;
            const on = i === at && !flying && !rest;
            tile(
              px + (no ? Math.sin(no * 1.6) * 2.5 : 0),
              py + (on ? Math.sin(s.t / 7) : 0),
              c,
              no
                ? ['#ffc0b0', '#c83a34', '#e08a7a', '#7a1c1c']
                : on
                  ? ['#ffe9a0', '#c83a34', '#e0b04a', '#3a2a2a']
                  : plain
            );
          });
        inside(p, 0, -20, PW, 122, () => loose(false));
        loose(true);
        posts(p, [12, PW - 20], 110, '#54362a');
        p.box(6, 102, PW - 12, 8, '#8a6246', K, '#c09a6c', '#54362a');
        for (let i = 0; i < 6; i++) p.rect(16 + i * 36, 105, 22, 1, '#6e4a36');
        bits.draw(p);
      },
    };
  },
};

/* baerscript: over the numbers, down to one. */
const desert = backdrop((p) => {
  bands(p, -260, 130, [
    '#d88a4c',
    '#e09650',
    '#e8a458',
    '#f0b262',
    '#f4c072',
    '#f8d088',
    '#fce0a4',
  ]);
  for (const [d, c] of [
    [40, '#f8cc84'],
    [32, '#fcdc9c'],
    [24, '#fff0c0'],
    [18, '#fff8dc'],
  ] as const)
    p.disc(196, 22, d, c);
  for (const [x, y, w] of [
    [-140, -20, 40],
    [20, -34, 34],
    [110, 6, 26],
    [300, -10, 44],
    [390, 24, 28],
  ]) {
    p.ellipse(x, y + 1, w, 3, '#f0b878');
    p.ellipse(x, y, w, 2, '#fff0d0');
    p.ellipse(x + w * 0.2, y - 3, w * 0.5, 2, '#fff0d0');
  }
});
const pyramid = art(124, 72, 62, 71, (p) => {
  for (let y = 0; y < 70; y++) {
    const half = Math.floor(y / 5) * 4.3 + 2;
    const step = y % 5 === 0;
    p.rect(62 - half, y + 1, half * 1.25, 1, step ? '#f0b468' : '#dc9850');
    p.rect(
      62 + half * 0.25,
      y + 1,
      half * 0.75,
      1,
      step ? '#d08c48' : '#b87038'
    );
    if (y % 5 === 2)
      for (let x = 62 - half + 4; x < 62 + half - 3; x += 9)
        p.rect(x, y + 1, 1, 3, x > 62 + half * 0.25 ? '#a05c2c' : '#c88440');
  }
});
/** What is left of a temple, on the way. */
const ruin = art(70, 74, 35, 73, (p) => {
  for (const [x, top] of [
    [4, 14],
    [28, 14],
    [52, 34],
  ]) {
    p.rect(x, top, 13, 74 - top, '#b8803c');
    for (const k of [1, 5, 9]) p.rect(x + k, top, 2, 74 - top, '#d8a458');
    p.rect(x + 12, top, 1, 74 - top, '#8a5a28');
    p.rect(x - 2, 69, 17, 5, '#c89048');
    if (top > 20) {
      p.rect(x, top, 5, 3, '#e8a458');
      continue;
    }
    p.rect(x - 2, top - 4, 17, 5, '#d8a458');
    p.rect(x - 2, top - 4, 17, 1, '#f4d090');
  }
  p.rect(0, 3, 47, 7, '#c89048');
  p.rect(0, 3, 47, 1, '#f4d090');
  p.rect(0, 9, 47, 1, '#8a5a28');
  for (let x = 4; x < 44; x += 8) p.rect(x, 5, 4, 2, '#a87034');
});
const run: Rules = {
  title: 'Down to one',
  chamber: true,
  floor: true,
  how: ['Leap from number to number.', 'Hold space to jump further'],
  goal: 16,
  lives: 3,
  start: (s) => {
    let value = s.pick([27, 31, 41, 47, 55, 63, 71]);
    const height = (v: number) => 24 + Math.log2(v) * 5.6;
    interface Post {
      x: number;
      w: number;
      v: number;
      h: number;
      /** Gives a little when he lands. */
      dip: number;
    }
    let posts: Post[] = [
      { x: -300, w: 410, v: value, h: height(value), dip: 0 },
    ];
    let me = { x: 24, y: 0, vy: 0, ground: true, hold: 0 };
    let cam = 0;
    let on = posts[0];
    let rest = 0;
    let drop = false;
    let glad = 0;
    const bits = crumbs();
    const SAND = ['#f0c078', '#d89048', '#fce0a4'];

    let view: View = { l: 0, t: 0, r: PW, b: PH };
    let asked = 0;
    let late = 0;
    const speed = () => 1.35 + s.score * 0.018;
    const grow = () => {
      while (posts[posts.length - 1].x < cam + PW + 260) {
        const last = posts[posts.length - 1];
        value =
          value === 1
            ? s.pick([27, 31, 41, 47])
            : value % 2
              ? value * 3 + 1
              : value / 2;
        posts.push({
          x: last.x + last.w + s.int(20, 36 + Math.min(12, s.score)),
          w: s.int(46, 68),
          v: value,
          h: height(value),
          dip: 0,
        });
      }
      posts = posts.filter(({ x, w }) => x + w > cam - 260);
    };
    grow();
    me.y = -on.h;
    return {
      step({ held, hit, click }) {
        grow();
        bits.step(0.1);
        if (glad) glad--;
        for (const post of posts) post.dip *= 0.82;
        if (!rest) cam += (me.x - 56 - cam) * 0.12;
        if (rest) {
          // Sinks into the sand, then comes in from above.
          me.y += 0.9;
          if (--rest) return;
          on = posts.find(({ x }) => x > me.x - 10) ?? posts[0];
          me = { x: on.x + 12, y: -on.h - 200, vy: 0, ground: false, hold: 0 };
          drop = true;
        }
        if (drop) {
          me.y = Math.min(-on.h, me.y + 5);
          if (me.y < -on.h) return;
          drop = false;
          me.ground = true;
          on.dip = 4;
          bits.burst(me.x, 126 - on.h, SAND, 8, 1);
        }
        const v = speed();
        me.x += v;
        const under = posts.find(
          ({ x, w }) => me.x > x - 5 && me.x < x + w + 5
        );
        if (hit.has('go') || hit.has('up') || click) asked = 9;
        else if (asked) asked--;
        if (me.ground && under !== on) me.ground = false;
        // A little late, or a little before landing, still counts.
        late = me.ground ? 8 : Math.max(0, late - 1);
        if (asked && late) {
          asked = late = 0;
          me.ground = false;
          me.vy = -2.9;
          me.hold = 16;
          s.sound.swing();
        }
        if (me.ground) return;

        if (me.hold && (held.has('go') || held.has('up'))) me.hold--;
        else me.hold = 0;
        me.vy += me.hold ? 0.05 : 0.17;
        const was = me.y;
        me.y += me.vy;
        if (under && me.vy > 0 && was <= -under.h + 3 && me.y >= -under.h) {
          me.y = -under.h;
          me.vy = 0;
          me.ground = true;
          under.dip = 4;
          bits.burst(me.x, 126 - under.h, SAND, 6, 1);

          if (under !== on) {
            on = under;
            glad = 18;
            s.good(me.x - cam, 126 + me.y - 32, under.v === 1 ? 'one!' : '+1');
          }
        } else if (me.y > 4) {
          rest = 40;
          bits.burst(me.x, 128, SAND, 22, 2.2);
          s.bad(me.x - cam, 92, 'fell');
        }
      },
      bot() {
        if (rest || drop) return [];
        if (me.ground) return me.x > on.x + on.w - speed() * 2 ? ['go'] : [];
        const next = posts.find(({ x }) => x > on.x);
        return next && me.x < next.x - 2 ? ['go'] : me.hold > 6 ? ['go'] : [];
      },
      hero: () => ({
        x: me.x - cam,
        y: 126 + me.y + 1 + (me.ground ? on.dip : 0),
        pose: rest ? 'hurt' : me.ground ? 'run' : me.vy < 0 ? 'jump' : 'fall',
        step: me.x,
      }),
      draw(p, v) {
        view = v;
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#d88a4c');
        desert(p, v);
        const far = (i: number, gap: number, n: number, by: number) =>
          ((((i * gap - cam * by) % (gap * n)) + gap * n) % (gap * n)) - 260;
        for (let i = 0; i < 8; i++) {
          const scale = [1, 0.6, 0.8, 0.5][i % 4];
          pyramid(p, far(i, 97, 8, 0.12), 122, 0, scale);
        }
        const dune = (
          base: number,
          high: number,
          by: number,
          c: string,
          d: string
        ) => {
          for (let x = Math.floor(v.l / 2) * 2; x < v.r; x += 2) {
            const q = x + cam * by;
            const y = Math.round(
              base - high * (Math.sin(q / 47) + Math.sin(q / 19) * 0.35)
            );
            p.rect(x, y, 2, v.b - y, c);
            p.rect(x, y, 2, 1, d);
          }
        };
        dune(114, 5, 0.25, '#d8924c', '#f0b468');
        for (let i = 0; i < 5; i++) ruin(p, far(i, 171, 5, 0.45), 124);
        dune(122, 3, 0.45, '#c47c3c', '#e0a058');
        for (const post of posts) {
          const { x, w, v: value, h, dip } = post;
          const [px, py] = [x - cam, 126 - h + dip];
          if (px > v.r || px + w < v.l) continue;
          p.rect(px + 3, py + 8, w - 6, h + 20, K);
          p.rect(px + 4, py + 8, w - 8, h + 20, '#c8a862');
          for (let k = 7; k < w - 10; k += 7) {
            p.rect(px + k, py + 17, 3, h, '#a88848');
            p.rect(px + k + 3, py + 17, 1, h, '#e8cc88');
          }
          p.rect(px + w - 10, py + 13, 6, h + 10, 'rgba(90,60,20,0.3)');
          p.rect(px + 4, py + 13, w - 8, 3, '#8a6c34');
          const lit = post === on && glad > 0;
          p.box(
            px,
            py,
            w,
            13,
            lit ? '#fff0b0' : '#e0c078',
            K,
            '#fff8dc',
            '#a88848'
          );
          p.rect(px + 3, py + 4, 2, 5, '#a88848');
          p.rect(px + w - 5, py + 4, 2, 5, '#a88848');
          p.text(
            String(value),
            (w > 100 ? px + w - 28 : px + w / 2) + 0.5,
            py + 1,
            '#5a3c14',
            { align: 'center' }
          );
        }
      },
      front(p) {
        const v = view;
        p.at(-cam, 0, () => bits.draw(p));
        // The pillars and whoever falls stand in this sand.
        for (let x = Math.floor(v.l / 2) * 2; x < v.r; x += 2) {
          const q = x + cam;
          const y = Math.round(131 + Math.sin(q / 23) * 2 + Math.sin(q / 9));
          p.rect(x, y, 2, v.b - y, '#b86e34');
          p.rect(x, y, 2, 2, '#e8ac64');
          p.rect(x, y + 14, 2, v.b - y, '#a45e2c');
        }
        for (let i = 0; i < 40; i++) {
          const x = v.l + ((((hash(i, 1) * 640 - cam) % 640) + 640) % 640);
          p.rect(
            x,
            138 + hash(i, 2) * 60,
            4 + hash(i, 3) * 9,
            1,
            i % 2 ? '#d08c48' : '#8c4e24'
          );
        }
      },
    };
  },
};

/* stock-predict: the dots are what the model thinks. */
const trade: Rules = {
  title: 'Buy low, sell high',
  stand: 226,
  how: ['space buys, and again sells.', 'The dotted line is a guess'],
  goal: 100,
  lives: 1,
  start: (s) => {
    const [a, b, c] = [s.random() * 6, s.random() * 6, s.random() * 6];
    const price = (k: number) =>
      70 +
      Math.sin(k / 34 + a) * 24 +
      Math.sin(k / 13 + b) * 11 +
      Math.sin(k / 71 + c) * 14;
    const LIMIT = 60 * 45;
    let cash = 0;
    let bought: number | undefined;
    let since = 0;
    let shown = 0;
    let push = 0;
    let marks: { k: number; y: number; buy: boolean }[] = [];
    const bits = crumbs();
    // One tick is a third of a step.
    const now = () => s.t / 3;
    const flip = () => {
      const at = price(now());
      if (bought === undefined) {
        bought = at;
        s.sound.clink();
        s.pop(128, 116 - at, 'bought', CREAM);
      } else {
        const won = Math.round(at - bought);
        cash += won;
        s.score = Math.max(0, cash);
        bought = undefined;
        if (won > 0) {
          s.sound.commit();
          bits.burst(154, 128 - at, ['#ffc93d', '#fff0a0', '#8fe06a'], 14, 2);
        } else s.sound.bounce();
        s.pop(
          150,
          122 - at,
          `${won >= 0 ? '+' : ''}${won}`,
          won > 0 ? '#8fe06a' : '#ff7a6a'
        );
        if (cash >= s.goal) s.end(true);
      }
      marks.push({ k: now(), y: 128 - at, buy: bought !== undefined });
      push = 8;
      since = 0;
    };
    return {
      step({ hit, click }) {
        since++;
        if (push) push--;
        shown += (cash - shown) * 0.15;
        marks = marks.filter(({ k }) => k > now() - 90);
        bits.step();
        if (s.t > LIMIT) return s.end(false);
        if (hit.has('go') || click) flip();
      },
      bot() {
        if (since < 8) return [];
        const [p0, p1] = [price(now()), price(now() + 2)];
        return bought === undefined
          ? p1 > p0
            ? ['go']
            : []
          : p1 < p0
            ? ['go']
            : [];
      },
      draw(p) {
        board(p, -4, -4, PW + 8, 134, '#0c1a14', '#24583c');
        const X = 150;
        const Y = (k: number) => 128 - price(k);
        const t = now();
        const y = Y(t);
        inside(p, 0, -1, PW, 126, () => {
          // What is not known yet has another colour.
          p.rect(X + 4, 0, PW - X, PH, '#12261c');
          const off = (s.t / 1.5) % 20;
          for (let i = 0; i < 9; i++)
            p.rect(X - i * 20 - off, 0, 1, PH, '#16301f');
          for (let i = 0; i < 7; i++) p.rect(0, i * 20, PW, 1, '#1a3826');
          for (let i = 0; i < 32; i += 2) p.rect(X + 4, i * 4, 1, 4, '#3a7a58');
          p.text('guess', PW - 6, 108, '#4a9a70', { align: 'right' });
          const by = bought === undefined ? y : 128 - bought;
          if (bought !== undefined) {
            // What it is worth by now, between the lines.
            const from =
              X + 4 + Math.max(-75, marks[marks.length - 1].k - t) * 2;
            p.rect(
              from,
              Math.min(by, y),
              X + 4 - from,
              Math.abs(by - y),
              y < by ? 'rgba(94,224,138,0.18)' : 'rgba(255,106,92,0.18)'
            );
            for (let x = 0; x < PW; x += 8) p.rect(x, by, 5, 1, '#6ac8ff');
          }
          for (let from = Math.floor((t - 80) / 3) * 3; from < t; from += 3) {
            const x = X + 4 + (from - t) * 2;
            // The last one is still growing.
            const end = Math.min(t, from + 3);
            const [u, v] = [Y(from), Y(end)];
            const c = v < u ? '#5ee08a' : '#ff6a5c';
            const w = Math.min(5, (end - from) * 2);
            const wick = 2 + hash(from, 7) * 5;
            if (w > 3)
              p.rect(
                x + 2,
                Math.min(u, v) - wick,
                1,
                Math.abs(u - v) + wick + 2 + hash(from, 8) * 4,
                c
              );
            p.rect(x, Math.min(u, v), w, Math.max(2, Math.abs(u - v)), c);
            p.rect(x, Math.min(u, v), w, 1, v < u ? '#b0ffc8' : '#ffb0a0');
          }
          // The model is good for a while, then less and less.
          for (let k = Math.ceil(t / 1.4) * 1.4; k < t + 24; k += 1.4) {
            const ahead = k - t;
            const wobble = noise(k / 11, 5) * ahead * 1.1;
            const size = ahead < 14 ? 3 : 2;
            p.rect(
              X + 5 + ahead * 3.75,
              Y(k) + wobble - 1,
              size,
              2,
              ahead < 8 ? '#fff0a0' : ahead < 16 ? '#ffd45a' : '#b08a3c'
            );
          }
          for (const { k, y: my, buy } of marks) {
            const x = Math.round(X + 4 + (k - t) * 2);
            for (let i = 0; i < 5; i++) {
              const q = buy ? my + 9 + i : my - 10 - i;
              p.rect(x - i - 1, q, i * 2 + 2, 1, buy ? '#6ac8ff' : '#ffc93d');
            }
          }
          const glow = 5 + (s.t % 40 < 20 ? 1 : 0);
          p.disc(X + 4, y, glow, 'rgba(255,244,220,0.25)');
          p.disc(X + 4, y, 4, K);
          p.disc(X + 4, y, 3, '#fff4dc');
          if (bought !== undefined) {
            const up = Math.round(price(t) - bought);
            p.text(
              `${up >= 0 ? '+' : ''}${up}`,
              X + 14,
              y < 38 ? y + 8 : y - 18,
              up >= 0 ? '#8fe06a' : '#ff7a6a',
              { outline: K }
            );
          }
          // The button he works.
          const buying = bought === undefined;
          const low = push > 3 ? 2 : 0;
          p.rect(4, 4, 34, 15, K);
          p.box(
            4,
            2 + low,
            34,
            14,
            buying ? '#3f9a50' : '#d8842c',
            K,
            buying ? '#8fe06a' : '#ffd08a',
            buying ? '#24583c' : '#8a4a10'
          );
          p.text(buying ? 'buy' : 'sell', 21.5, 4 + low, '#ffffff', {
            align: 'center',
          });
          p.box(PW - 72, 1, 70, 15, '#0c1a14', K, '#24583c');
          p.text(`$${Math.round(shown)} of $${s.goal}`, PW - 6, 3, '#ffe08a', {
            align: 'right',
          });
          bits.draw(p);
        });
        bar(p, 1 - s.t / LIMIT, 119, 6, 202);
      },
    };
  },
};

/** By region; the core has its boss instead. */
export const plays: Readonly<Record<string, Rules>> = {
  'mai-swe': first.judge,
  'shopify-swe': first.claw,
  'solace-swe': first.pipes,
  'ciena-swe': first.logs,
  minecraft: first.stack,
  uoplan: first.week,
  bronify: first.hoops,
  owl: first.dead,
  wary: first.sorter,
  splat: first.cannon,
  grill: first.plate,
  'axum-codec': first.dial,
  jukebox: first.rhythm,
  ira: flight,
  miner: zeros,
  crave: pairs,
  basket: rush,
  quasi: watch,
  moonqwake: lander,
  noteboard: echo,
  statpixel: floor,
  'name-index': spell,
  baerscript: run,
  'stock-predict': trade,
};
