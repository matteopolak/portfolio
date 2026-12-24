/* Minigames for the other half of the projects. */
import {
  arrow,
  art,
  CREAM,
  ease,
  fire,
  inside,
  K,
  spinner,
} from '../engine/parts.ts';
import { hash, noise, type Pen } from '../engine/pix.ts';
import { PH, PW, type Input, type Key, type Rules, type View } from './play.ts';
import {
  drawQuasi,
  drawBasket,
  drawToken,
  drawSack,
  drawSackLip,
  drawSnore,
  leaves,
  bush,
  drawTerrace,
  pantry,
  lift,
  BEASTS,
  drawBeast,
  asks,
  treats,
  drawStone,
  chips,
  nugget,
  pickaxe,
  mineWall,
  mineLamp,
  cliff,
  cavein,
  hashSign,
  type PartName,
  parts,
  RECIPES,
  plate,
  cauldron,
  potLid,
  logs,
  drawEater,
  cloud,
  heart,
  VOICES,
  drawSinger,
  drawStand,
  drawNote,
  cork,
  drawSlip,
  baton,
  podium,
  drawBlock,
  isles,
  drawLetter,
  drawSign,
  stamp,
  stamped,
  shelf,
  WIDTHS,
  drawPillar,
  terrace,
  palm,
  drawBull,
  flags,
  trapeze,
  drawSolid,
  drawShard,
  jet,
  landing,
  beacon,
  listener,
  boulders,
  crater,
  eagle,
  meteor,
} from '../art/art-b.ts';
import * as first from './plays-a.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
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

/** Crumbs, sparks, splashes and puffs of dust. */
const crumbs = () => {
  let bits: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    t: number;
    c: string;
    /** Dust: gets bigger, slows down, and does not fall. */
    puff?: number;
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
    /** To both sides, along the ground; `way` blows it one way. */
    dust(x: number, y: number, c: string, count = 6, force = 1, way = 0) {
      for (let i = 0; i < count; i++) {
        const side = i % 2 ? 1 : -1;
        bits.push({
          x: x + side * 2,
          y: y - 1,
          vx: (way || side) * force * (0.4 + hash(++n, 6)),
          vy: -force * hash(n, 7) * 0.5,
          t: Math.floor(hash(n, 8) * 8),
          c,
          puff: 1.5 + hash(n, 9) * 2,
        });
      }
    },
    step(fall = 0.08) {
      for (const bit of bits) {
        bit.x += bit.vx;
        bit.y += bit.vy;
        if (bit.puff) {
          bit.vx *= 0.9;
          bit.vy *= 0.92;
        } else bit.vy += fall;
        bit.t++;
      }
      bits = bits.filter(({ t }) => t < 36);
    },
    draw(p: Pen) {
      for (const { x, y, t, c, puff } of bits) {
        if (puff) {
          p.disc(
            x,
            y,
            puff * Math.sin(Math.min(1, t / 36 + 0.2) * Math.PI) * 1.4,
            c
          );
          continue;
        }
        const size = t < 18 ? 3 : t < 27 ? 2 : 1;
        p.rect(x - size / 2, y - size / 2, size, size, c);
      }
    },
  };
};
/** Where the pointer is while it is held down; keys do not count as that. */
const holding = () => {
  let down = false;
  return ({ held, click, mouse }: Input) => {
    down = held.has('go') && (down || click);
    return down ? mouse : undefined;
  };
};
/** -1 or 1 for the way to go, 0 for close enough. */
const toward = (from: number, to: number, near: number) =>
  Math.abs(to - from) < near ? 0 : Math.sign(to - from);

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
  how: ['Fly through the rings and shoot', 'the shapes. arrows and space'],
  goal: 20,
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
      kind: number;
    }
    let things: Thing[] = [];
    let next = 60;
    let last = { x: 0, y: 0 };
    let hurt = 0;
    let glad = 0;
    let shots: { x: number; y: number; z: number }[] = [];
    let shards: {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      t: number;
      kind: number;
    }[] = [];
    let cool = 0;
    let kick = 0;
    let shift = 0;
    const bits = crumbs();
    const shatter = ({ x, y, z, kind }: Thing, count: number) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + hash(i, s.t);
        const v = 0.012 + hash(i, s.t, 1) * 0.028;
        shards.push({
          x,
          y,
          z,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          t: i,
          kind,
        });
      }
    };
    const point = holding();
    const speed = () => 0.05 + s.score * 0.0018;
    // Everything is where it is over its distance.
    const see = (x: number, y: number, z: number) => ({
      x: 120 + ((x - ship.x * 0.55) * 95) / z,
      y: 68 + ((y - ship.y * 0.55) * 95) / z,
      size: 95 / z,
    });
    const inLine = ({ x, y }: Thing) =>
      Math.hypot(x - ship.x, y - ship.y) < 0.34;
    const solid = (p: Pen, { x, y, z, age, kind }: Thing) => {
      const at = see(x, y, z);
      const size = at.size * 0.2 * ease(age / 24);
      if (size > 1)
        drawSolid(p, kind, at.x, at.y, size, age / 26 + kind, 0.5 + age / 41);
    };
    const ring = (p: Pen, thing: Thing) => {
      const at = see(thing.x, thing.y, thing.z);
      const near = inLine(thing) && thing.z < 5 && !thing.done;
      const grown =
        ease(thing.age / 24) +
        Math.sin(clamp(thing.age / 24, 0, 1) * Math.PI) * 0.2;
      const r =
        at.size * 0.36 * grown * (near ? 1.05 + Math.sin(s.t / 4) * 0.03 : 1);
      const w = clamp(at.size / 11, 2, 11);
      const c = thing.done
        ? thing.hit
          ? ['#1c6a44', '#4ec870', '#d8ffc0', '#ffffff']
          : ['#3a3450', '#5a5474', '#8a84a4', '#4a4464']
        : near
          ? ['#c8641c', '#ffe06a', '#ffffff', '#ffffff']
          : ['#9a4a14', '#f0a828', '#fff0a0', '#7af0ff'];
      hoop(p, at.x, at.y, r + 1, w + 2, K);
      hoop(p, at.x, at.y, r, w, c[0]);
      hoop(p, at.x - w * 0.06, at.y - w * 0.12, r - w * 0.12, w * 0.6, c[1]);
      if (w > 3)
        hoop(p, at.x - w * 0.1, at.y - w * 0.2, r - w * 0.2, w * 0.18, c[2]);
      if (w < 3) return;
      // Clamps with lamps, which run around it.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.39;
        const [x, y] = [
          at.x + Math.cos(a) * (r - w / 2),
          at.y + Math.sin(a) * (r - w / 2),
        ];
        const big = w * 0.62;
        p.disc(x, y, big + 1, K);
        p.disc(x, y, big, '#4a5478');
        p.disc(x - big * 0.2, y - big * 0.2, big * 0.7, '#8a98c4');
        if ((Math.floor(s.t / 5) + i) % 4 === 0 || thing.hit)
          p.disc(x, y, big * 0.55, c[3]);
      }
    };
    // What is behind the ship already thins out instead of going at once.
    const draw = (p: Pen, thing: Thing) => {
      p.g.save();
      p.g.globalAlpha = clamp((thing.z - 0.15) / 0.75, 0, 1);
      (thing.ring ? ring : solid)(p, thing);
      p.g.restore();
    };
    return {
      step(input) {
        const { held } = input;
        let ax = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
        let ay = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
        const at = point(input);
        if (at) {
          ax = clamp(((at.x - 120) / 43 - ship.x) * 3, -1, 1);
          ay = clamp(((at.y - 68) / 43 - ship.y) * 3, -1, 1);
        }
        ship.vx = (ship.vx + ax * 0.007) * 0.88;
        ship.vy = (ship.vy + ay * 0.007) * 0.88;
        ship.x = clamp(ship.x + ship.vx, -1.3, 1.3);
        ship.y = clamp(ship.y + ship.vy, -0.8, 0.8);
        if (hurt) hurt--;
        if (glad) glad--;
        kick *= 0.8;
        if (cool) cool--;
        if (held.has('go') && !cool && !s.won) {
          cool = 11;
          kick = 1;
          shots.push({ x: ship.x, y: ship.y, z: 1 });
          s.sound.pitch(620 + (s.t % 3) * 60, 0.09, 0.16, 'square');
        }
        for (const shot of shots) {
          const was = shot.z;
          shot.z += 0.34;
          const target = things.find(
            ({ ring, done, x, y, z }) =>
              !ring &&
              !done &&
              z > was - 0.3 &&
              z < shot.z + 0.1 &&
              Math.hypot(x - shot.x, y - shot.y) < 0.4
          );
          if (!target) continue;
          target.done = true;
          target.hit = true;
          shot.z = 99;
          shatter(target, 12);
          const { x, y } = see(target.x, target.y, target.z);
          bits.burst(x, y, ['#ffffff', '#ffe08a', '#ff8a9a'], 12, 2);
          s.sound.clink();
          s.thud(4);
          s.good(x, y - 14);
        }
        shots = shots.filter(({ z }) => z < 9);
        for (const it of shards) {
          it.t++;
          it.x += it.vx;
          it.y += it.vy;
          it.z -= speed() * 0.7;
        }
        shards = shards.filter(({ t, z }) => t < 46 && z > 0.3);
        shift += (ship.vx - shift) * 0.2;
        bits.step(0.03);
        if (--next < 0) {
          next = 74 - s.score * 2;
          const x = clamp(last.x + (s.random() - 0.5) * 1.5, -1.1, 1.1);
          const y = clamp(last.y + (s.random() - 0.5) * 1.1, -0.65, 0.65);
          last = { x, y };
          things.push({ x, y, z: 8, ring: true, done: false, age: 0, kind: 0 });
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
                kind: s.int(0, 2),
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
            thing.hit = true;
            shatter(thing, 14);
            s.thud(12);
            s.bad(at.x, at.y - 14, 'crash');
            bits.burst(at.x, at.y, ['#ff9a8a', '#ffffff', '#ffb04a'], 18, 2.4);
          }
        }
        things = things.filter(
          ({ z, ring, hit }) => z > 0.15 && (ring || !hit)
        );
      },
      bot() {
        const ring = things.find((t) => t.ring && !t.done);
        if (!ring) return [];
        const keys: Key[] = [];
        if (
          things.some(
            (t) =>
              !t.ring &&
              !t.done &&
              t.z < 7 &&
              Math.hypot(t.x - ship.x, t.y - ship.y) < 0.4
          )
        )
          keys.push('go');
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
        for (const { x, y, z, t, kind } of shards) {
          const at = see(x, y, z);
          const size = Math.min(9, at.size * 0.07) * (1 - t / 46);
          if (size > 0.8) drawShard(p, kind, at.x, at.y, size, t / 4 + x * 9);
        }
        // From both wing tips to where they meet, far ahead.
        for (const { x, y, z } of shots)
          for (const side of [-1, 1]) {
            const off = (d: number) => (side * 0.3) / (1 + (d - 1) * 0.5);
            const [near, far] = [
              see(x + off(z), y + 0.03, z),
              see(x + off(z + 0.8), y, z + 0.8),
            ];
            const w = clamp(near.size / 15, 1.5, 5);
            for (let i = 0; i < 5; i++) {
              const [px, py] = [
                near.x + ((far.x - near.x) * i) / 4,
                near.y + ((far.y - near.y) * i) / 4,
              ];
              const k = w * (1 - i * 0.12);
              p.rect(px - k, py - k, k * 2, k * 2, '#ff4a8a');
              p.rect(px - k / 2, py - k / 2, k, k, '#fff0f8');
            }
          }
        const at = see(ship.x, ship.y, 1);
        const over = s.won ? ease(s.won / 90) : 0;
        const y = at.y + kick * 2 + Math.sin(s.t / 17) * 1.2 - over * 30;
        const roll =
          shift * 9 +
          (hurt ? Math.sin(hurt * 0.9) * hurt * 0.014 : 0) +
          over * TAU;
        p.at(at.x, y, () => {
          p.g.rotate(roll);
          for (const side of [-9, 9]) {
            const long = 7 + (s.t % 4) * 1.5 + glad * 0.8 + over * 14;
            for (let i = 0; i < 5; i++) {
              const u = i / 5;
              p.disc(
                side,
                9 + u * long,
                4 * (1 - u) + 0.5,
                i < 1 ? '#fff4c0' : i < 3 ? '#ffb04a' : '#ff5a3c'
              );
            }
          }
          if (kick > 0.4)
            for (const side of [-29, 29]) p.disc(side, -2, 4 * kick, '#ffd0e8');
        });
        const stretch = 1 + glad * 0.008;
        if (hurt % 8 < 5) jet(p, at.x, y, roll, 2 - stretch, stretch);
        for (const thing of sorted) if (thing.z <= 1) draw(p, thing);
        bits.draw(p);
      },
    };
  },
};

/* Bitcoin miner: a hash has to start with zeros. */
const HEX = '0123456789abcdef';
const zeros: Rules = {
  title: 'Proof of work',
  chamber: true,
  floor: true,
  how: ['Dig through the 0 of every row,', 'the roof is coming! space digs'],
  goal: 18,
  lives: 3,
  start: (s) => {
    const [COLS, H, FEET] = [7, 28, 66];
    const X = (c: number) => 42 + c * 26;
    interface Row {
      digits: string[];
      zero: number;
      /** Ticks since it gave way, and where it started. */
      gone: number;
      hit: number;
      seed: number;
    }
    const rows: Row[] = [];
    const row = (n: number) => {
      while (rows.length <= n) {
        const zero = s.int(0, COLS - 1);
        // Later on the others look more like it.
        const like = rows.length > 6 ? '8d69cb' : '1247adf';
        rows.push({
          digits: Array.from({ length: COLS }, (_, i) =>
            i === zero
              ? '0'
              : s.random() < 0.6
                ? s.pick([...like])
                : HEX[s.int(1, 15)]
          ),
          zero,
          gone: 0,
          hit: -1,
          seed: s.int(0, 99),
        });
      }
      return rows[n];
    };
    let depth = 0;
    let col = 3;
    const me = { x: X(3), y: 0, vy: 0, flip: false, walk: 0, moving: false };
    /** Ticks since the pick went up, and since he landed. */
    let swing = 99;
    let land = 99;
    let miss = 99;
    let hurt = 0;
    let cam = 0;
    let roof = -84;
    /** What it still has to come down, or to be thrown back up. */
    let owed = 0;
    let jolt = 0;
    /** A tap somewhere else: goes there first. */
    let order: number | undefined;
    let still = 0;
    let bits3: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      a: number;
      n: number;
    }[] = [];
    /** On its way up to the board. */
    let gold: { x: number; y: number; t: number; n: number }[] = [];
    let shine = 99;
    const bits = crumbs();
    const point = holding();
    const shatter = (x: number, y: number, count: number, force: number) => {
      for (let i = 0; i < count; i++)
        bits3.push({
          x: x + (hash(i, x) - 0.5) * 16,
          y: y + (hash(i, y) - 0.5) * 14,
          vx: (hash(i, x + y, 2) - 0.5) * force,
          vy: -hash(i, x + y, 3) * force * 0.8,
          a: hash(i, x) * 6,
          n: i,
        });
    };
    const strike = () => {
      const at = row(depth);
      const top = depth * H;
      bits.burst(me.x, top, ['#fff4c0', '#ffc93d', '#ffffff'], 8, 1.8);
      if (at.digits[col] !== '0') {
        // Too hard: the blow goes through the whole mine.
        miss = 0;
        jolt = 12;
        owed += 14;
        s.thud(8);
        s.sound.clink();
        s.pop(me.x, FEET - 24, `not ${at.digits[col]}`, '#ffb0a0');
        return;
      }
      at.gone = 1;
      at.hit = col;
      depth++;
      row(depth + 5);
      gold.push({ x: X(col), y: top + 14 - cam, t: 0, n: s.score });
      s.thud(7);
      s.sound.dig();
      s.good(me.x, FEET - 26);
    };
    row(6);
    return {
      mark: () => ({ x: me.x, y: FEET }),
      step(input) {
        const { held, hit, click, mouse } = input;
        bits.step(0.12);
        for (const it of bits3) {
          it.vy += 0.16;
          it.x += it.vx;
          it.y += it.vy;
          it.a += it.vx * 0.1;
        }
        bits3 = bits3.filter(({ y }) => y < cam + 260);
        for (const it of gold) it.t++;
        if (gold.some(({ t }) => t === 30)) {
          shine = 0;
          s.sound.clink();
        }
        gold = gold.filter(({ t }) => t <= 30);
        shine++;
        swing++;
        land++;
        miss++;
        still++;
        if (hurt) hurt--;
        if (jolt) jolt--;
        for (const [n, it] of rows.entries()) {
          if (!it.gone || it.gone > 40) continue;
          it.gone++;
          // Gives way from where it was hit towards both sides.
          for (let c = 0; c < COLS; c++)
            if (it.gone === 2 + Math.abs(c - it.hit) * 4) {
              shatter(X(c), n * H + 13, c === it.hit ? 6 : 4, 3);
              bits.dust(X(c), n * H + 24, '#6a5a60', 2, 0.8);
            }
        }
        // Falls to the floor below.
        const floor = depth * H;
        if (me.y < floor) {
          me.vy = Math.min(4.4, me.vy + 0.3);
          me.y += me.vy;
          if (me.y >= floor) {
            me.y = floor;
            me.vy = 0;
            land = still = 0;
            bits.dust(me.x, floor, '#a8989c', 6, 1.1);
          }
        }
        cam += (me.y - FEET - cam) * 0.16;
        if (s.won) {
          roof -= 1.6;
          return;
        }
        const down = me.y >= floor;
        // It never gets far behind.
        const some = clamp(owed, -5, 2);
        owed -= some;
        roof = Math.max(roof + 0.22 + s.score * 0.012 + some, me.y - 92);
        if (roof > me.y - 15 && !hurt) {
          hurt = 50;
          jolt = 20;
          owed = -66;
          s.thud(24);
          s.sound.boom();
          bits.dust(me.x, me.y - 14, '#a8989c', 12, 2);
          s.bad(me.x, FEET - 30, 'cave-in!');
        }
        const at = point(input);
        if (click && mouse)
          order = clamp(Math.round((mouse.x - 42) / 26), 0, COLS - 1);
        const way =
          order !== undefined
            ? Math.sign(order - col)
            : at
              ? toward(X(col), at.x, 14)
              : (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
        const there = Math.abs(me.x - X(col)) < 2.6;
        if (way && there && down && swing > 12) {
          const next = clamp(col + way, 0, COLS - 1);
          if (next !== col) me.flip = next < col;
          col = next;
        }
        const step = clamp(X(col) - me.x, -3.2, 3.2);
        me.moving = Math.abs(step) > 0.4 && down;
        me.x += step;
        me.walk += Math.abs(step);
        const dig =
          (hit.has('go') && !click) ||
          hit.has('down') ||
          (order === col && there);
        if (dig && down && swing > 14) {
          swing = 0;
          order = undefined;
          s.sound.swing();
        }
        if (swing === 6) strike();
      },
      bot() {
        const { zero } = row(depth);
        if (me.y < depth * H || swing < 16) return [];
        if (col !== zero) return [col < zero ? 'right' : 'left'];
        return Math.abs(me.x - X(col)) < 1 && s.t % 2 ? ['go'] : [];
      },
      hero: () => ({
        x: me.x,
        y: me.y - cam - (s.won ? Math.abs(Math.sin(s.won / 9)) * 10 : 0),
        flip: me.flip,
        step: me.walk * 0.1,
        pose: s.won
          ? 'jump'
          : hurt > 20
            ? 'crouch'
            : me.y < depth * H
              ? 'fall'
              : land < 8 || (swing > 5 && swing < 12)
                ? 'crouch'
                : me.moving
                  ? 'run'
                  : 'stand',
      }),
      draw(p, v) {
        const shake = jolt ? Math.sin(jolt * 2.3) * jolt * 0.14 : 0;
        const tile = (
          paint: (q: Pen, x: number, y: number) => void,
          w: number,
          left: number,
          l: number,
          r: number,
          by: number
        ) => {
          const off = cam * by;
          for (let y = Math.floor((v.t + off) / 120); y * 120 - off < v.b; y++)
            for (let x = Math.floor((l - left) / w); x * w + left < r; x++)
              paint(p, x * w + left, y * 120 - off);
        };
        tile(mineWall, 240, 0, 20, 220, 0.6);
        for (
          let y = Math.floor((v.t + cam * 0.6) / 120);
          y * 120 - cam * 0.6 < v.b;
          y++
        )
          mineLamp(
            p,
            120,
            y * 120 + 13 - cam * 0.6,
            Math.sin(s.t / 40 + y) * 0.06
          );
        for (const { x, y, a, n } of bits3) chips[n % 4](p, x, y - cam, a);
        // What he stands on, and what comes after that.
        for (let n = Math.max(0, depth - 2); n < depth + 7; n++) {
          const { digits, zero, gone, hit: from, seed } = row(n);
          const y = n * H + 14 - cam;
          if (y > v.b + 20) break;
          for (let c = 0; c < COLS; c++) {
            const late = gone ? gone - Math.abs(c - from) * 4 : 0;
            if (gone && late >= 2) continue;
            const here = n === depth && c === col;
            const knock =
              here && miss < 16
                ? Math.sin(miss * 1.6) * (1 - miss / 16) * 2
                : 0;
            const loose = gone ? Math.sin(gone * 2 + c) * 1.2 : 0;
            const sag =
              here && me.y >= depth * H
                ? land < 8
                  ? 2 * (1 - land / 8)
                  : 0
                : 0;
            const x = X(c) + knock + loose;
            drawStone(p, seed + c * 3, x, y + sag);
            // Those further down have not made up their mind yet.
            const spins = n > depth + 1;
            const char = spins
              ? HEX[
                  Math.floor(
                    hash(c + n * 9, Math.floor(s.t / 6 + hash(c, n) * 6)) * 16
                  )
                ]
              : digits[c];
            p.head(char, x + 1, y + sag - 4, '#3a3040', { align: 'center' });
            p.head(char, x, y + sag - 5, spins ? '#8a7f98' : '#f4ecdc', {
              align: 'center',
            });
            // After a while the right one twinkles.
            const glint = (still - 34) % 40;
            if (n === depth && c === zero && still > 34 && glint < 12) {
              const w = glint < 3 || glint > 8 ? 1 : 3;
              p.rect(x + 7 - w, y - 8, w * 2 + 1, 1, '#fff4c0');
              p.rect(x + 7, y - 8 - w, 1, w * 2 + 1, '#fff4c0');
            }
          }
        }
        tile(cliff, 156, 28 - 156, v.l, 28, 1);
        tile(cliff, 156, 212, 212, v.r, 1);
        p.rect(27, v.t, 1, v.b - v.t, K);
        p.rect(212, v.t, 1, v.b - v.t, K);
        const low = roof - cam + Math.sin(s.t / 5) * 0.6 + shake;
        for (let i = 0; low - i * 120 > v.t; i++)
          cavein(p, 120, low - i * 120, 0);
        // Grit runs out from between the stones.
        for (let i = 0; i < 7; i++) {
          const u = (s.t / 40 + hash(i, 5)) % 1;
          p.rect(
            36 + i * 28 + hash(i, 6) * 9,
            low - 8 + u * u * 60,
            1,
            3,
            '#a8989c'
          );
        }
      },
      front(p) {
        // Up over his shoulder, then down hard.
        const u = swing < 6 ? ease(swing / 5) : 1;
        const a =
          swing < 6
            ? -0.5 - u * 1.1
            : swing < 14
              ? 1.9 + Math.sin((swing - 6) * 1.2) * 0.18 * (1 - (swing - 6) / 8)
              : 1.9 - ease((swing - 14) / 10) * 2.4;
        const y = me.y - cam;
        if (!s.won && hurt < 20)
          p.at(me.x, y - 9, () => {
            if (me.flip) p.g.scale(-1, 1);
            pickaxe(p, 3, 1, a);
          });
        p.at(0, -cam, () => bits.draw(p));
        // The hash so far.
        for (const x of [24, 216])
          for (let k = 0; k < 14; k++)
            p.box(x - 2, -30 - k * 7, 5, 8, '#8d93a6', K, '#d7dbe6');
        const sway = Math.sin(s.t / 50) * 0.6;
        hashSign(p, 120, -28 + sway);
        for (let i = 0; i < s.goal; i++) {
          const x = 31 + i * 10.5;
          const flying = gold.some(({ n }) => n === i);
          const done = i < s.score && !flying;
          const fresh = done && i === s.score - 1 && shine < 16;
          if (done) {
            const pop = fresh ? 1 + Math.sin((shine / 16) * Math.PI) * 0.45 : 1;
            nugget(p, x, -12 + sway, 0, 0.52 * pop);
          } else
            p.text(
              HEX[
                Math.floor(
                  hash(i, Math.floor(s.t / 7 + hash(i, 9) * 7), 3) * 16
                )
              ],
              x + 0.5,
              -18 + sway,
              '#7a5a40',
              { align: 'center' }
            );
        }
        for (const { x, y: gy, t, n } of gold) {
          const v = ease(t / 30);
          const tx = 31 + n * 10.5;
          nugget(
            p,
            x + (tx - x) * v,
            gy + (-12 - gy) * v - Math.sin(v * Math.PI) * 18,
            v * TAU,
            1.2 - v * 0.68
          );
        }
      },
    };
  },
};

/* crave: a guest knows what it feels like eating, the pot has everything. */
/** Nobody could tell these apart in the air. */
const TWINS: readonly (readonly PartName[])[] = [
  ['bun', 'pancake'],
  ['cream', 'vanilla'],
  ['patty', 'choc'],
  ['tomato', 'sponge'],
];
const pairs: Rules = {
  title: 'Perfect match',
  how: ['Catch what it is thinking of,', 'dodge everything else. ← → moves'],
  goal: 15,
  lives: 4,
  start: (s) => {
    const [POT, GUEST, G] = [22, 236, 0.09];
    const menu = [...RECIPES.keys()]
      .map((n) => ({ n, r: s.random() }))
      .sort((a, b) => a.r - b.r)
      .map(({ n }) => n);
    const all = Object.keys(parts) as PartName[];
    interface Bite {
      name: PartName;
      x: number;
      y: number;
      vx: number;
      vy: number;
      a: number;
      spin: number;
      /** Where it comes down, and what became of it. */
      to: number;
      state: 'flies' | 'off' | 'splat';
      t: number;
    }
    let bites: Bite[] = [];
    let me = 130;
    let vx = 0;
    let walk = 0;
    let flip = false;
    let next = 40;
    /** Since the pot last spat something out; it swells before that. */
    let spat = 99;
    let sway = 0;
    let swing = 0;
    let land = 99;
    let hurt = 0;
    let order = 0;
    /** What is on the plate, and since when it flies to the guest. */
    let pile: PartName[] = [];
    let served = 0;
    let glad = 0;
    let wish = 0;
    let missed = 0;
    let hearts: { x: number; y: number; t: number; r: number }[] = [];
    const bits = crumbs();
    const point = holding();
    const dish = () => RECIPES[menu[order % menu.length]];
    const want = () => dish()[pile.length];
    const height = (n: number) =>
      pile.slice(0, n).reduce((sum, name) => sum + parts[name].h, 0);
    const PLATE = 114;
    /** How far to the side the plate and what is on it hangs. */
    const lean = (n: number) => sway * (height(n) / 14) ** 1.3;
    const spit = () => {
      const need = want();
      // Never too long without the one it is about.
      const right = missed > 1 || s.random() < 0.46;
      let name = need;
      const twin = TWINS.find((two) => two.includes(need)) ?? [need];
      while (!right && twin.includes(name)) name = s.pick(all);
      missed = right ? 0 : missed + 1;
      const to = s.int(76, 190);
      const ticks = 104 - s.score * 1.4;
      const from = 92;
      bites.push({
        name,
        x: POT,
        y: from,
        vx: (to - POT) / ticks,
        vy: (PLATE - 8 - from) / ticks - (G * ticks) / 2,
        a: 0,
        spin: (s.random() - 0.5) * 0.12,
        to,
        state: 'flies',
        t: 0,
      });
      spat = 0;
      bits.burst(POT, 92, ['#ff9ac0', '#ffd0dc', '#ffffff'], 7, 1.6);
      s.sound.pitch(240 + s.int(0, 5) * 40, 0.08, 0.2, 'triangle');
    };
    const love = (x: number, y: number, n: number) => {
      for (let i = 0; i < n; i++)
        hearts.push({
          x: x + (hash(i, s.t) - 0.5) * 34,
          y,
          t: -i * 5,
          r: hash(i, s.t, 2),
        });
    };
    return {
      mark: () => ({ x: POT, y: 84 }),
      step(input) {
        const { held } = input;
        bits.step();
        spat++;
        land++;
        wish++;
        if (hurt) hurt--;
        glad = Math.max(0, glad - (s.won ? 0 : 1));
        for (const it of hearts) it.t++;
        hearts = hearts.filter(({ t }) => t < 60);
        const at = point(input);
        const way = s.won
          ? 0
          : at
            ? clamp((at.x - me) / 10, -1, 1)
            : (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
        vx = (vx + way * 0.62) * 0.8;
        if (Math.abs(vx) > 0.2) flip = vx < 0;
        me = clamp(me + vx, 66, 200);
        walk += Math.abs(vx);
        // The pile leans back when he runs, and swings on.
        swing = (swing + (-vx * 1.5 - sway) * 0.14) * 0.86;
        sway += swing;
        if (served) {
          served++;
          if (served === 46) {
            glad = 70;
            s.sound.bounce();
            love(GUEST, 82, 5);
            bits.burst(GUEST, 112, ['#ff9ab8', '#ffe06a', '#ffffff'], 14, 1.8);
          }
          if (served > 60 && !s.won) {
            served = 0;
            pile = [];
            order++;
            wish = 0;
            next = 26;
            missed = 1;
          }
        } else if (!s.won && --next < 0) {
          next = Math.max(30, 54 - s.score * 1.5);
          spit();
        }
        for (const it of bites) {
          it.t++;
          if (it.state === 'splat') continue;
          it.vy += G;
          it.x += it.vx;
          it.y += it.vy;
          it.a += it.spin * (it.state === 'off' ? 3 : 1);
          const top = PLATE - height(pile.length);
          if (
            it.state === 'flies' &&
            it.vy > 0 &&
            !served &&
            !s.won &&
            it.y >= top - 1 &&
            it.y < top + 9 &&
            Math.abs(it.x - me - lean(pile.length)) < 15
          ) {
            if (it.name === want()) {
              it.t = 999;
              pile = [...pile, it.name];
              land = 0;
              swing += (it.x - me) * 0.05;
              bits.burst(it.x, top, ['#fff4dc', '#ffe06a', '#8fe06a'], 8, 1.4);
              s.good(me, top - 18);
              if (pile.length === dish().length) served = 1;
            } else {
              // Bounces off and takes the wind out of him.
              it.state = 'off';
              it.vy = -2.3;
              it.vx = (it.x < me ? -1 : 1) * 1.4;
              hurt = 26;
              swing += it.vx * -0.6;
              s.thud(8);
              s.bad(me, top - 18, 'not that');
            }
          } else if (it.y > 138) {
            it.state = 'splat';
            it.y = 139;
            it.t = 0;
            bits.dust(it.x, 139, '#ffe0d0', 4, 0.8);
          }
        }
        bites = bites.filter(
          ({ t, state }) => t < (state === 'splat' ? 34 : 900)
        );
      },
      bot() {
        if (served) return [];
        const top = PLATE - height(pile.length);
        const when = ({ y, vy }: Bite) =>
          (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * (top - y)))) / G;
        const flying = bites.filter(
          ({ state, y }) => state === 'flies' && y < top + 6
        );
        const go = (x: number): readonly Key[] =>
          Math.abs(x - me) < 5 ? [] : [x > me ? 'right' : 'left'];
        const [good] = flying
          .filter(({ name }) => name === want())
          .sort((a, b) => when(a) - when(b));
        const aim = good ? good.x + good.vx * when(good) : me;
        // Out of the way of the others first.
        const wrong = flying
          .filter(({ name }) => name !== want())
          .find(
            (it) => when(it) < 24 && Math.abs(it.x + it.vx * when(it) - me) < 23
          );
        if (wrong && (!good || when(good) > when(wrong))) {
          const x = wrong.x + wrong.vx * when(wrong);
          const side = x < 96 ? 1 : x > 172 ? -1 : aim > x ? 1 : -1;
          return go(x + side * 30);
        }
        return good ? go(aim) : go(130);
      },
      hero: () => ({
        x: me,
        y: PH - (s.won ? Math.abs(Math.sin(s.won / 9)) * 10 : 0),
        flip,
        step: walk * 0.1,
        pose:
          hurt > 8
            ? 'hurt'
            : s.won
              ? 'jump'
              : Math.abs(vx) > 0.4
                ? 'run'
                : 'stand',
      }),
      draw(p) {
        const t = s.t / 60;
        // The pot swells, spits, and its lid jumps.
        logs(p, POT, PH + 1);
        fire(p, POT - 14, PH - 2, 9, 13, t, 1);
        fire(p, POT + 14, PH - 2, 9, 14, t, 4);
        fire(p, POT, PH - 1, 10, 11, t, 7);
        const ready = !served && !s.won && next < 12 ? 1 - next / 12 : 0;
        const kick = Math.exp(-spat / 7) * Math.cos(spat / 3);
        const fat = ready * 0.07 - kick * 0.09;
        const rattle = Math.sin(s.t * 1.7) * (0.4 + ready * 1.2);
        const up = spat < 30 ? Math.sin((spat / 30) * Math.PI) * 26 : ready * 2;
        potLid(
          p,
          POT + rattle - up * 0.7,
          94 - up * 0.8 + kick * 2,
          -up * 0.03
        );
        if (up > 3) {
          p.ellipse(POT, 95, 27, 4, '#5c1830');
          p.ellipse(POT, 96, 24, 3, '#e8609a');
          for (let i = 0; i < 4; i++) {
            const u = (t * 1.4 + i * 0.27) % 1;
            p.disc(POT - 16 + i * 11, 95 - u * 2, 1 + u * 3, '#ffb0cc');
          }
        }
        cauldron(p, POT, PH - 7, 0, 1 + fat, 1 - fat);
        for (let i = 0; i < 4; i++) {
          // Steam, in hearts.
          const u = (t * 0.32 + i / 4) % 1;
          heart(
            p,
            POT + 6 + Math.sin(u * 7 + i * 2) * 9,
            84 - u * 70,
            Math.sin(u * 9) * 0.3,
            Math.min(1, u * 5, (1 - u) * 3) * 0.6
          );
        }
        for (const { x, y, to, state, t: age } of bites) {
          if (state !== 'flies') continue;
          // A shadow where it is about to come down.
          const u = clamp(1 - (118 - y) / 130, 0.15, 1) * Math.min(1, age / 20);
          p.ellipse(
            x + (to - x) * 0.94,
            140,
            11 * u,
            2.4 * u,
            'rgba(60,16,40,0.45)'
          );
        }
        const [first] = bites.filter(({ state }) => state === 'flies');
        const seen = served
          ? { x: -1, y: -0.2 }
          : first
            ? {
                x: clamp((first.x - GUEST) / 90, -1, 1),
                y: clamp((first.y - 100) / 60, -1, 0.6),
              }
            : { x: -0.6, y: 0 };
        const eats = served > 22 && served < 46;
        drawEater(p, menu[0], GUEST, PH, {
          t,
          look: seen,
          open: eats
            ? 1
            : served >= 46
              ? 0.15 + Math.max(0, Math.sin(served * 0.7)) * 0.3
              : 0,
          chew:
            served >= 46 || glad
              ? Math.sin(s.t * 0.7) * Math.min(1, glad / 20)
              : 0,
          glad: s.won ? 1 : clamp(glad / 16, 0, 1),
        });
        // What it is thinking of, with the next piece large beside it.
        const show = served
          ? 1 - clamp((served - 14) / 10, 0, 1)
          : clamp(wish / 14, 0, 1);
        const grow = ease(show) + Math.sin(show * Math.PI) * 0.12;
        if (grow > 0.03) {
          const [cx, cy] = [219, 38 + Math.sin(t * 1.8) * 1.5];
          for (const [x, y, r] of [
            [238, 80, 3],
            [232, 74, 4],
          ]) {
            p.disc(x, y, r * grow + 1, K);
            p.disc(x, y, r * grow, '#fff8f4');
          }
          p.at(cx, cy, () => {
            p.g.rotate(Math.sin(t * 1.3) * 0.02);
            p.g.scale(grow, grow);
            cloud(p, 0, 0);
            let y = 21;
            dish().forEach((name, i) => {
              const now = i === pile.length;
              const { draw, h } = parts[name];
              p.g.save();
              if (i > pile.length) p.g.globalAlpha = 0.32;
              draw(p, -18, y - (now ? Math.abs(Math.sin(s.t / 9)) * 4 : 0));
              p.g.restore();
              y -= h;
            });
            if (served) heart(p, 17, 0, 0, 1.3 + Math.sin(s.t / 4) * 0.15);
            else {
              const size = 1.25 + Math.sin(s.t / 8) * 0.08;
              parts[want()].draw(p, 16, 10, Math.sin(s.t / 10) * 0.1, size);
            }
          });
        }
      },
      front(p) {
        const fast = Math.sin(walk * 0.3) * Math.min(1, Math.abs(vx));
        const y0 =
          PLATE +
          (hurt ? 2 : 0) +
          fast * 0.8 +
          (land < 8 ? Math.sin((land / 8) * Math.PI) * 3 : 0);
        for (const it of bites) {
          const flat = it.state === 'splat' ? 1 - it.t / 34 : 1;
          if (it.state === 'splat')
            parts[it.name].draw(p, it.x, 141, 0, 1.25, 0.45 * flat);
          else {
            const from = Math.min(1, 0.4 + it.t / 14);
            parts[it.name].draw(p, it.x, it.y, it.a, from);
          }
        }
        if (!served || served < 20) plate(p, me, y0);
        else plate(p, me, y0 + (served - 20) * 0.1);
        let y = y0;
        pile.forEach((name, i) => {
          // One after the other, into its mouth.
          const u = served
            ? ease((served - 8 - (pile.length - i) * 3) / 20)
            : 0;
          const x = me + lean(i);
          const size = 1 - u * 0.5;
          const squash =
            i === pile.length - 1 && land < 12
              ? Math.sin((land / 12) * Math.PI) * 0.25
              : 0;
          if (u < 1)
            parts[name].draw(
              p,
              x + (GUEST - x) * u,
              y + (115 - y) * u - Math.sin(u * Math.PI) * 40,
              sway * 0.025 * i + u * 3,
              size * (1 + squash),
              size * (1 - squash)
            );
          y -= parts[name].h;
        });
        for (const { x, y: hy, t, r } of hearts)
          if (t > 0)
            heart(
              p,
              x + Math.sin(t / 8 + r * 6) * 4,
              hy - t * 0.5,
              Math.sin(t / 9 + r * 5) * 0.3,
              Math.min(1, t / 8, (60 - t) / 14) * (0.6 + r * 0.6)
            );
        bits.draw(p);
      },
    };
  },
};

/* basket: everybody who asks gets an answer. */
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
    leaves(
      p,
      [
        [x - 9, y - 18, 11],
        [x + 10, y - 19, 10],
        [x, y - 28, 13],
      ],
      ['#4f8c54', '#619e5c', '#76b068', '#94c67c']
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
  floor: true,
  how: ['Send a basket to all who ask.', '↑ ↓ picks the row, space sends'],
  goal: 18,
  lives: 3,
  start: (s) => {
    interface Guest {
      lane: number;
      x: number;
      v: number;
      /** Ticks since it got lunch, or lost its patience. */
      got: number;
      fed: boolean;
      kind: number;
      walk: number;
    }
    let guests: Guest[] = [];
    let sent: { lane: number; x: number; t: number }[] = [];
    let spilt: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      a: number;
      kind: number;
      lane: number;
    }[] = [];
    let lane = 1;
    let next = 30;
    let last = 0;
    let arm = 0;
    /** Something in the bushes at the end of a row. */
    const rustle = [0, 0, 0];
    /** Since the shelf of a row was emptied. */
    const stock = [99, 99, 99];
    const Y = (n: number) => 44 + n * 48;
    let high = Y(1);
    let speed = 0;
    const [LEFT, SERVER] = [2, 190];
    const bits = crumbs();
    const point = holding();
    return {
      mark: () => ({ x: 232, y: 60 }),
      step(input) {
        const { hit, click, mouse } = input;
        point(input);
        if (arm) arm--;
        bits.step();
        rustle.forEach((v, i) => (rustle[i] = Math.max(0, v - 1)));
        stock.forEach((v, i) => (stock[i] = v + 1));
        const was = high;
        high += clamp((Y(lane) - high) * 0.4, -7, 7);
        speed = high - was;
        if (--next < 0 && !s.won) {
          next = 84 - s.score * 2.6;
          // Hardly ever twice in the same row.
          const at = s.random() < 0.8 ? (last + s.int(1, 2)) % 3 : last;
          last = at;
          rustle[at] = 26;
          guests.push({
            lane: at,
            x: -22,
            v: 0.46 + s.random() * 0.16 + s.score * 0.02,
            got: 0,
            fed: false,
            kind: s.int(0, BEASTS - 1),
            walk: 0,
          });
        }
        for (const guest of guests) {
          if (guest.got) {
            guest.got++;
            // Takes it, is happy or cross for a moment, and turns around.
            if (guest.got > 26) {
              guest.x -= 1.7;
              guest.walk += 0.4;
              if (guest.x < 0) rustle[guest.lane] = 12;
            }
            continue;
          }
          guest.x += guest.v;
          guest.walk += guest.v * 0.34;
          if (guest.x > SERVER - 18) {
            guest.got = 1;
            s.thud(12);
            bits.dust(guest.x + 8, Y(guest.lane), '#d8b890', 8, 1.4);
            s.bad(guest.x - 4, Y(guest.lane) - 28, 'timeout');
          }
        }
        sent = sent.filter((basket) => {
          basket.x -= 3.2;
          basket.t++;
          const y = Y(basket.lane);
          if (basket.t > 6 && basket.t % 4 === 0)
            bits.dust(basket.x + 10, y, '#c8dc98', 1, 0.5);
          const guest = guests
            .filter(
              (g) => !g.got && g.lane === basket.lane && g.x < basket.x + 6
            )
            .sort((a, b) => b.x - a.x)[0];
          if (guest && basket.x - guest.x < 15) {
            guest.got = 1;
            guest.fed = true;
            bits.burst(
              guest.x + 6,
              y - 24,
              ['#ff9ab8', '#ffe06a', '#ffffff'],
              10,
              1.7
            );
            s.good(guest.x + 8, y - 26, '200');
            return false;
          }
          if (basket.x > LEFT) return true;
          // Nobody there: it tips over in the bushes.
          rustle[basket.lane] = 34;
          for (let kind = 0; kind < 3; kind++)
            spilt.push({
              x: basket.x,
              y: y - 14,
              vx: 0.7 + kind * 0.55,
              vy: -2.6 + kind * 0.4,
              a: 0,
              kind,
              lane: basket.lane,
            });
          s.sound.bounce();
          s.bad(24, y - 24, '404');
          return false;
        });
        for (const it of spilt) {
          it.vy += 0.15;
          it.x += it.vx;
          it.y += it.vy;
          it.a += it.vx * 0.13;
          if (it.vy > 0 && it.y > Y(it.lane) - 4 && it.lane < 3) {
            // Bounces once and rolls off.
            it.vy *= -0.5;
            it.y = Y(it.lane) - 4;
            if (Math.abs(it.vy) < 0.7) it.lane = 9;
          }
        }
        spilt = spilt.filter(({ y }) => y < 240);
        guests = guests.filter(({ x }) => x > -30);
        const want = lane + (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0);
        lane = clamp(want, 0, 2);
        const tapped = click && mouse;
        if (tapped) lane = clamp(Math.floor((mouse.y + 4) / 48), 0, 2);
        if ((hit.has('go') || hit.has('left') || tapped) && !arm && !s.won) {
          arm = 16;
          stock[lane] = 0;
          sent.push({ lane, x: SERVER - 6, t: 0 });
          s.sound.swing();
        }
      },
      bot() {
        if (s.t % 5) return [];
        const open = guests
          .filter((g) => !g.got && g.x > 4)
          .filter(
            (g) =>
              guests.filter((o) => !o.got && o.lane === g.lane && o.x > 4)
                .length > sent.filter((b) => b.lane === g.lane).length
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
        x: 204 - (arm > 9 ? 4 : 0),
        y: high - 2 - (s.won ? Math.abs(Math.sin(s.won / 9)) * 12 : 0),
        flip: true,
        pose:
          s.won || arm > 9
            ? 'jump'
            : Math.abs(speed) > 1.5
              ? 'crouch'
              : 'stand',
      }),
      draw(p, v) {
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#7ab8d0');
        meadow(p, v);
        // The rope of his lift, over a wheel out of sight.
        for (const x of [190, 217]) {
          p.rect(x, v.t, 2, high - v.t, '#5c3818');
          for (let y = Math.floor(v.t / 4) * 4 + (high % 4); y < high; y += 4)
            p.rect(x, y, 2, 2, '#dcaa58');
        }
        pantry(p, 238, PH + 4);
        for (let i = 0; i < 3; i++) {
          // The next one drops into place.
          const u = clamp((stock[i] - 10) / 16, 0, 1);
          const land = clamp((stock[i] - 26) / 12, 0, 1);
          const flat = land < 1 ? Math.sin(land * Math.PI) * 0.18 : 0;
          if (u > 0)
            inside(p, 219, Y(i) - 41, 38, 41, () =>
              drawBasket(p, 238, Y(i) - (1 - u * u) * 42, {
                sx: 1 + flat,
                sy: 1 - flat,
              })
            );
        }
        for (let i = 2; i >= 0; i--) drawTerrace(p, i, 188, Y(i));
        p.rect(v.l, PH + 14, v.r - v.l, Math.max(0, v.b - PH), '#a8703c');
        ground(p, v.l, v.r);
        for (const { x, lane: n, got, fed, kind, walk } of guests) {
          const y = Y(n) + 1;
          const joy = got && got < 27 ? Math.sin((got / 27) * TAU) : 0;
          const hop = fed ? Math.max(0, joy) * 9 : 0;
          const shake = got && !fed && got < 27 ? Math.sin(got * 1.9) * 1.5 : 0;
          drawBeast(p, kind, x + shake, y - hop, {
            walk: got > 26 ? walk : got ? 0 : walk,
            flip: got > 26,
            squash: got ? -joy * 0.6 : 0,
          });
          if (fed) {
            // Up onto its head.
            const u = ease(got / 10);
            drawBasket(
              p,
              x + 13 * (1 - u),
              y - 1 - hop - u * 18 - Math.sin(u * Math.PI) * 7,
              {
                small: true,
                turn: Math.sin(walk) * 0.12 * u,
              }
            );
          }
          const grow =
            clamp((x + 14) / 16, 0, 1) *
            (fed ? 1 - got / 7 : got > 40 ? 1 - (got - 40) / 9 : 1);
          if (grow > 0) {
            const angry = got > 0;
            asks[angry ? 1 : 0](
              p,
              x + 21 + shake,
              y - 1,
              Math.sin(s.t / 9 + x) * 0.07 + (angry ? Math.sin(got) * 0.2 : 0),
              grow
            );
          }
        }
        for (const { x, lane: n, t } of sent) {
          // Thrown off the lift, then slides, leaning back.
          const u = clamp(t / 7, 0, 1);
          const bump = t > 7 ? Math.exp(-(t - 7) / 5) : 0;
          drawBasket(p, x, Y(n) + 1 - (1 - u * u) * 9, {
            small: true,
            turn: 0.16 - bump * 0.3 + Math.sin(t / 3) * 0.05,
            sx: 1 + bump * 0.2,
            sy: 1 - bump * 0.2,
          });
        }
        for (let i = 0; i < 3; i++) {
          const r = Math.sin(rustle[i] * 0.9) * (rustle[i] / 34);
          bush(p, -14, Y(i) + 2, r * 0.05, 1 + r * 0.06, 1 - r * 0.06);
        }
        for (const { x, y, a, kind } of spilt) treats[kind](p, x, y, a);
        lift(p, 204, high - 2);
      },
      front(p) {
        // He holds the next one, and throws it.
        if (arm < 6 && !s.won)
          drawBasket(p, 194 + arm * 1.5, high - 5, {
            small: true,
            turn: Math.sin(s.t / 17) * 0.05,
            sx: 1 - arm / 8,
          });
        bits.draw(p);
      },
    };
  },
};
/** Grass at the foot of the picture. */
function ground(p: Pen, l: number, r: number) {
  for (let i = Math.floor((l + 420) / 420) - 1; i * 420 < r; i++)
    drawTerrace(p, 0, i * 420 + 608, PH);
}

/* quasi: steal the line of code it sleeps next to. */
const watch: Rules = {
  title: 'It is watching',
  how: ['Steal all of its food. ← → sneaks.', 'Do not move while it looks!'],
  goal: 5,
  lives: 3,
  start: (s) => {
    const [HOME, PILE, DEN] = [26, 104, 176];
    let x = HOME;
    let state: 'asleep' | 'stirs' | 'awake' = 'asleep';
    let left = 90;
    /** Ticks since it saw him move, and how he flew back. */
    let caught = 0;
    let from = HOME;
    let walk = 0;
    let way = 0;
    let flip = false;
    /** Which piece he has, and how long already. */
    let load: number | undefined;
    let since = 0;
    /** The one that falls back on the heap, or into the sack. */
    let fly:
      | { n: number; x: number; y: number; t: number; home: boolean }
      | undefined;
    let plump = 0;
    const face = { lids: 0, jaw: 0, mood: 0, ears: 0, x: 0, y: 0, snore: 1 };
    const bits = crumbs();
    const point = holding();
    const inSack = () => s.score + (fly?.home ? 1 : 0);
    const heap = (i: number) =>
      [
        [106, 140],
        [122, 140],
        [114, 127],
        [130, 128],
        [121, 115],
      ][i] as [number, number];
    const over = () => 140 - 23 + Math.abs(Math.sin(walk * 0.24)) * -1.5;
    const wake = () => {
      if (--left > 0) return;
      if (state === 'asleep') {
        state = 'stirs';
        left = Math.max(17, 34 - s.score * 3);
        s.sound.clink();
      } else if (state === 'stirs') {
        // Sometimes it only dreamt.
        state = s.random() < 0.2 ? 'asleep' : 'awake';
        left = state === 'awake' ? s.int(45, 90) : s.int(40, 70);
      } else {
        state = 'asleep';
        left = s.int(60, 125);
      }
    };
    const mood = () => {
      const won = s.won > 0;
      const to = (key: keyof typeof face, v: number, by: number) =>
        (face[key] += (v - face[key]) * by);
      const roar = caught > 0 && caught < 62;
      const awake = state === 'awake' || roar || won;
      to('lids', awake ? 1 : state === 'stirs' ? 0.24 : 0, awake ? 0.42 : 0.14);
      to('jaw', roar ? 0.85 + Math.sin(s.t) * 0.15 : won ? 0.4 : 0, 0.24);
      to('mood', roar ? -1 : won ? 1 : awake ? -0.35 : 0, 0.16);
      to(
        'ears',
        state === 'stirs' ? 1 + Math.sin(s.t * 0.9) * 0.3 : awake ? 0.6 : 0,
        0.3
      );
      to('x', clamp((x - DEN) / 80, -1, 1), 0.12);
      to('y', won ? 0 : 0.5, 0.1);
      to(
        'snore',
        awake || state === 'stirs' ? 0 : 1,
        state === 'asleep' ? 0.03 : 0.4
      );
    };
    return {
      mark: () => ({ x: DEN, y: 100 }),
      step(input) {
        const { held } = input;
        since++;
        plump *= 0.86;
        bits.step(0.09);
        mood();
        if (fly) {
          fly.t++;
          if (fly.t > 22) {
            if (fly.home) {
              plump = 1;
              bits.burst(12, 100, ['#d8ff9a', '#ffc93d', '#ffffff'], 12, 1.8);
              s.good(12, 96);
            } else {
              s.sound.bounce();
              bits.dust(fly.x, 138, '#8a8078', 5, 0.8);
            }
            fly = undefined;
          }
        }
        if (caught) {
          caught++;
          if (caught === 12) s.sound.boom();
          if (caught > 10 && caught < 50 && caught % 3 === 0)
            bits.dust(DEN - 36, 100 + (caught % 20), '#c8c0b8', 2, 5, -1);
          // Its breath takes him along, all the way back.
          if (caught > 12 && caught < 50)
            x = from + (HOME - from) * ease((caught - 12) / 37);
          if (caught === 50) bits.dust(x, 140, '#a09880', 8, 1.2);
          if (caught > 74) {
            caught = 0;
            state = 'asleep';
            left = s.int(60, 100);
          }
          return;
        }
        if (s.won) return;
        wake();
        const at = point(input);
        const back = load !== undefined ? -1 : 1;
        way = at
          ? toward(x, at.x, 5)
          : held.has('right')
            ? 1
            : held.has('left')
              ? -1
              : held.has('go')
                ? back
                : 0;
        // Nothing to be had further on.
        if ((way > 0 && x >= PILE) || (way < 0 && x <= HOME)) way = 0;
        if (way) {
          flip = way < 0;
          x = clamp(x + way * (1.05 + s.score * 0.03), HOME, PILE);
          walk++;
          if (walk % 14 === 0) {
            s.sound.pitch(150 + (walk % 28) * 3, 0.04, 0.12, 'triangle');
            bits.dust(x - way * 4, 140, '#8a8078', 1, 0.4);
          }
        }
        if (way && state === 'awake' && face.lids > 0.75) {
          caught = 1;
          from = x;
          s.bad(x, 104, 'seen!');
          s.thud(20);
          if (load !== undefined) {
            fly = { n: load, x, y: over(), t: 0, home: false };
            load = undefined;
          }
        } else if (load === undefined && !fly && x >= PILE - 0.5) {
          load = s.goal - 1 - s.score;
          since = 0;
          s.sound.clink();
        } else if (load !== undefined && since > 14 && x <= HOME + 0.5) {
          fly = { n: load, x, y: over(), t: 0, home: true };
          load = undefined;
          s.sound.swing();
        }
      },
      bot: () =>
        state === 'asleep' && left > 1
          ? [load === undefined ? 'right' : 'left']
          : [],
      hero: () => {
        const blown = caught > 12 && caught < 50;
        const up = blown ? Math.sin(((caught - 12) / 38) * Math.PI) * 26 : 0;
        const glad = s.won ? Math.abs(Math.sin(s.won / 9)) * 12 : 0;
        return {
          x,
          y: 140 - up - glad,
          flip: caught ? false : flip,
          step: walk * 0.32,
          pose: blown
            ? 'hurt'
            : caught
              ? caught < 13
                ? 'hurt'
                : 'crouch'
              : glad > 1
                ? 'jump'
                : way
                  ? 'run'
                  : 'stand',
        };
      },
      draw(p) {
        const t = s.t / 60;
        // Trembles while it roars.
        const shake = caught > 8 && caught < 56 ? Math.sin(s.t * 2.2) * 1.2 : 0;
        const nod = s.won ? Math.abs(Math.sin(s.won / 10)) * 3 : 0;
        drawQuasi(p, DEN + shake, PH - nod, {
          look: { x: face.x, y: face.y },
          lids: face.lids,
          jaw: face.jaw,
          mood: face.mood,
          ears: face.ears,
          t,
        });
        drawSnore(p, DEN + 14, 78, t, face.snore);
        // A bubble at its nose, for as long as it is fast asleep.
        const puff = face.snore * (3 + Math.sin(t * 2) * 2.6);
        if (puff > 0.8) {
          p.disc(DEN + 5, 107 + puff, puff + 1, '#5a8a6a');
          p.disc(DEN + 5, 107 + puff, puff, '#c8f0b0');
          p.rect(DEN + 4 - puff / 2, 106 + puff / 2, 2, 2, '#ffffff');
        }
        // What is left of the heap, the top one first to go.
        const there = s.goal - inSack() - (load !== undefined ? 1 : 0);
        for (let i = 0; i < there; i++) {
          if (fly && !fly.home && fly.n === i) continue;
          const [hx, hy] = heap(i);
          drawToken(p, i, hx, hy, [0, 0.05, -0.12, 0.14, -0.04][i]);
        }
        drawSack(p, 6, PH, plump * Math.sin(s.t / 2));
      },
      front(p) {
        if (load !== undefined) {
          // Up from the heap, over his head.
          const u = ease(since / 14);
          const [hx, hy] = heap(load);
          drawToken(
            p,
            load,
            hx + (x - hx) * u,
            hy + (over() - hy) * u - Math.sin(u * Math.PI) * 14,
            Math.sin(walk * 0.3) * 0.1
          );
        }
        if (fly) {
          const u = Math.min(1, fly.t / 22);
          const [tx, ty] = fly.home ? [6, 112] : heap(fly.n);
          drawToken(
            p,
            fly.n,
            fly.x + (tx - fly.x) * u,
            fly.y + (ty - fly.y) * u - Math.sin(u * Math.PI) * 34,
            u * TAU * (fly.home ? -1 : 1)
          );
        }
        if (fly?.home || plump > 0.05) drawSackLip(p, 6, PH);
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
    const sensors: { x: number; t: number }[] = [];
    /** From above, from the second landing on: they show where they will hit. */
    let rock: { x: number; to: number; t: number } | undefined;
    let calm = 200;
    let shift = 0;
    const FALL = 100;
    const rockAt = ({ x, to, t }: { x: number; to: number; t: number }) => {
      const u = clamp((t - 34) / (FALL - 34), 0, 1);
      return { x: x + (to - x) * u, y: -110 + (at(to) + 110) * u };
    };
    const plate = { at: 0, up: 1 };
    const bits = crumbs();
    const point = holding();
    const DUST = ['#c4c9d4', '#8d93a6', '#a8adbe'];
    const SHAKE = 44;
    const [left, right] = [() => pad * 10, () => (pad + 3) * 10];
    const shape = () => {
      const rough = Array.from({ length: N + 1 }, () => s.int(88, 128));
      next = Array.from({ length: N }, (_, i) =>
        Math.round((rough[i] + rough[i + 1]) / 2)
      );
      // Away from what stands there already.
      for (let i = 0; i < 40; i++) {
        pad = s.int(3, N - 6);
        if (sensors.every(({ x }) => Math.abs(x - left() - 15) > 36)) break;
      }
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
      const v = u - i;
      // Round hills, not teeth.
      return ground[i] + (ground[i + 1] - ground[i]) * v * v * (3 - 2 * v);
    };
    const top = () => ship.y - (enter / 40) ** 2 * 290;
    return {
      step(input) {
        const { held } = input;
        bits.step(0.03);
        shift += (ship.vx - shift) * 0.12;
        for (const it of sensors) it.t++;
        if (rock) {
          rock.t++;
          const { x, y } = rockAt(rock);
          if (rock.t > 34 && s.t % 2)
            bits.dust(x + 4, y - 4, s.t % 4 ? '#ff9a4a' : '#8a5a5c', 1, 0.6);
          const close = Math.hypot(x - ship.x, y - ship.y) < 14;
          if (rock.t >= FALL || (close && !rest && !enter)) {
            bits.burst(x, y, ['#ffb04a', '#ff7a3c', ...DUST], 22, 2.4);
            bits.dust(x, y, '#c4c9d4', 8, 1.6);
            s.thud(10);
            s.sound.boom();
            rock = undefined;
            calm = 170;
            if (close && !rest && !enter) {
              rest = 56;
              gone = true;
              s.bad(ship.x, ship.y - 12, 'ouch');
              return;
            }
          }
        } else if (s.score > 0 && !rest && !enter && !s.won && --calm < 0) {
          const to = s.int(20, PW - 20);
          // Never onto the pad, nor straight onto his head.
          if (Math.abs(to - left() - 15) > 40 && Math.abs(to - ship.x) > 34)
            rock = { x: to + 70, to, t: 0 };
        }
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
        // A finger is where he should fly to.
        const at0 = point(input);
        const up = at0 ? at0.y < ship.y + 4 : held.has('up') || held.has('go');
        const side = at0
          ? toward(ship.x, at0.x, 10)
          : (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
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
          sensors.push({ x: ship.x, t: 0 });
          s.thud(4);
          bits.dust(ship.x, ship.y + 8, '#c4c9d4', 10, 1.4);
          s.sound.clink();
          s.good(ship.x, ship.y - 18, 'soft');
        } else {
          rest = 56;
          gone = true;
          s.thud(12);
          bits.dust(ship.x, ship.y, '#8d93a6', 8, 1.8);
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
        globe(p, 190, 26 + Math.sin(s.t / 60) * 1.5);
        eagle(p, 52, 101, 0, 0.6);
        // Everything gets further from the ground as it shakes.
        const jolt = quake ? Math.sin(quake * 1.9) * (quake / 14) : 0;
        p.at(jolt, 0, () => {
          for (let x = Math.floor(v.l); x < v.r; x++) {
            const out = Math.max(0, -x, x - PW);
            const y = Math.round(
              at(x) - out * 0.5 - (out && Math.sin(x / 13) * 5 + 2)
            );
            // Lit where it faces the sun, which is on the left.
            const lit = at(x - 2) - at(x + 2) > -0.6;
            const edge = hash(x, 5) * 3;
            const low = 9 + noise(x / 9, 3) * 7 + edge;
            p.rect(x, y, 1, v.b - y, '#474c64');
            p.rect(x, y, 1, 44 + low * 1.4 + edge, '#5c627a');
            p.rect(x, y, 1, 18 + low, lit ? '#8389a0' : '#717790');
            p.rect(x, y, 1, low, lit ? '#aab0c4' : '#868ca4');
            p.rect(x, y, 1, 3, lit ? '#f0f2fa' : '#b8bed0');
            p.rect(x, y - 1, 1, 1, K);
            if (hash(x, 7) > 0.7)
              p.rect(
                x,
                y + 5 + hash(x, 8) * 34,
                2,
                1,
                hash(x, 9) > 0.5 ? '#c8cede' : '#50566e'
              );
          }
          for (let i = 0; i < 13; i++) {
            const x = -170 + i * 49 + hash(i, 41) * 24;
            const out = Math.max(0, -x, x - PW);
            crater[i % 2](p, x, at(x) - out * 0.5 + 17 + hash(i, 42) * 20);
          }
          // Shaken, the stones hop.
          for (let i = 0; i < 8; i++) {
            const x = -120 + i * 57 + hash(i, 51) * 30;
            // Under the pad there is no room for them.
            const size =
              Math.abs(x - plate.at * 10 - 15) < 40 ? 1 - plate.up : 1;
            if (!size) continue;
            const out = Math.max(0, -x, x - PW);
            const hop = quake
              ? Math.abs(Math.sin(quake * 0.55 + i)) * (quake / 9)
              : 0;
            boulders[(i * 2) % 3](
              p,
              x,
              at(x) - out * 0.5 + 3 - hop,
              hop * 0.05,
              size
            );
          }
          // What he has put down so far listens on.
          sensors.forEach(({ x, t }, i) => {
            const y = at(x) + 1;
            const u = clamp((t - 24) / 14, 0, 1);
            if (!u) return;
            const size = ease(u) + Math.sin(u * Math.PI) * 0.25;
            listener(
              p,
              x,
              y,
              quake ? Math.sin(quake * 1.3 + i) * 0.12 : 0,
              size
            );
            if (u < 1) return;
            // A line on its screen, wild in a quake.
            const wild = quake ? quake / 14 : 0.7;
            for (let k = 0; k < 8; k++)
              p.rect(
                x - 4 + k,
                y - 16 + Math.sin(s.t / 3 + k * 1.7 + i) * wild,
                1,
                1,
                quake ? '#ff7a6a' : '#7af0b0'
              );
            const far = ((s.t + i * 23) % 60) / 60;
            if (quake || far < 0.4)
              for (const side of [-1, 1])
                p.rect(
                  x + 1 + side * (5 + far * 22),
                  y - 33 - far * 6,
                  1,
                  3 + far * 8,
                  quake ? '#ff9a8a' : '#9adcff'
                );
          });
          const mid = plate.at * 10 + 15;
          const y = at(mid);
          const up = plate.up;
          if (up) {
            const grow = ease(up) + Math.sin(up * Math.PI) * 0.15;
            landing(p, mid, y, 0, grow, grow);
            for (const side of [-1, 1]) {
              const x = mid + side * 21;
              beacon(p, x, y, 0, grow);
              const on = s.t % 40 < 20;
              if (!on || up < 1) continue;
              p.disc(x, y - 11, 6, 'rgba(255,106,92,0.28)');
              p.disc(x, y - 11, 2.5, '#ffe0d0');
            }
            // Arrows show the way down onto it.
            if (up === 1 && !rest)
              for (let i = 0; i < 3; i++) {
                const u = (s.t / 50 + i / 3) % 1;
                p.g.save();
                p.g.globalAlpha = Math.sin(u * Math.PI) * 0.9;
                arrow(p, mid + 0.5, y - 46 + u * 26, -1, '#ffe08a');
                p.g.restore();
              }
          }
        });
        if (rock) {
          // It shows where it comes down before it does.
          const { x, y } = rockAt(rock);
          const ground = at(rock.to);
          const blink = rock.t % 12 < 7;
          if (blink) {
            p.ellipse(rock.to, ground + 2, 12, 3, '#ff5a4c');
            p.ellipse(rock.to, ground + 2, 9, 2, '#8a2434');
            p.head('!', rock.to + 0.5, ground - 18, '#ff7a6a', {
              align: 'center',
              outline: K,
            });
          }
          if (rock.t > 34) {
            for (let i = 8; i > 0; i--)
              p.disc(
                x + i * 3,
                y - i * 5 + Math.sin(s.t + i),
                8 - i * 0.8,
                i > 5 ? '#c8402c' : i > 2 ? '#ff8a3c' : '#ffd45a'
              );
            meteor(p, x, y, rock.t / 6);
          }
        }
        bits.draw(p);
        if (gone) return;
        const [x, y] = [ship.x, top()];
        const back = ship.vx < 0 ? 4 : -5;
        const plume = (
          fx: number,
          fy: number,
          dx: number,
          dy: number,
          big: number
        ) => {
          const long = big * (3 + (s.t % 3) * 0.7);
          for (let i = 5; i >= 0; i--) {
            const u = i / 5;
            p.disc(
              fx + dx * u * long,
              fy + dy * u * long,
              big * (1 - u * 0.75),
              i > 3 ? '#ff5a3c' : i > 1 ? '#ffb04a' : '#fff4c8'
            );
          }
        };
        if (fire[0]) plume(x + back - shift * 2, y + 2, -shift * 0.4, 1, 4);
        if (fire[1]) plume(x - fire[1] * 8, y - 3, -fire[1], 0.1, 2);
        if (rest || enter) return;
        const safe = ship.vy < 0.62;
        if (!safe || at(x) - y < 46)
          p.text(
            safe ? 'soft' : 'too fast',
            x > 190 ? x - 12 : x + 12,
            y - 12,
            safe ? '#8fe06a' : '#ff7a6a',
            {
              outline: K,
              align: x > 190 ? 'right' : 'left',
            }
          );
      },
    };
  },
};

/* noteboard: four voices, one song, written down as it is sung. */
/** Which voice sings, and how long; all of them are old enough to be anyone's. */
const SONGS: readonly {
  hz: readonly number[];
  notes: readonly (readonly [number, number])[];
}[] = [
  {
    // Ode to Joy.
    hz: [294, 330, 349, 392],
    notes: [
      [1, 1],
      [1, 1],
      [2, 1],
      [3, 1],
      [3, 1],
      [2, 1],
      [1, 1],
      [0, 1.6],
    ],
  },
  {
    // Mary had a little lamb.
    hz: [262, 294, 330, 392],
    notes: [
      [2, 1],
      [1, 1],
      [0, 1],
      [1, 1],
      [2, 1],
      [2, 1],
      [2, 1.6],
      [3, 1.4],
    ],
  },
  {
    // London Bridge.
    hz: [330, 349, 392, 440],
    notes: [
      [2, 1.4],
      [3, 0.8],
      [2, 1],
      [1, 1],
      [0, 1],
      [1, 1],
      [2, 1.8],
    ],
  },
  {
    // When the saints go marching in.
    hz: [262, 330, 349, 392],
    notes: [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 2],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 2],
    ],
  },
];
const VOICE_KEYS = ['left', 'up', 'down', 'right'] as const;
const echo: Rules = {
  title: 'Play it back',
  how: ['They sing, then you make them', 'sing it again, with the arrows'],
  goal: 5,
  lives: 3,
  start: (s) => {
    const { hz, notes } = s.pick(SONGS);
    const LONG = [3, 4, 5, 6, 8];
    const long = (round = s.score) =>
      Math.min(LONG[Math.min(round, LONG.length - 1)], notes.length);
    const X = (i: number) => 34 + i * 50;
    const TOP = 116;
    let at = 0;
    let wait = 50;
    let mine = false;
    let slow = 0;
    const loud = [0, 0, 0, 0];
    const push = [0, 0, 0, 0];
    let sour = 0;
    let wrong = 0;
    let glad = 0;
    /** The slips on the board: how far each is turned, and since when it is up. */
    const slips = notes.map(() => ({ face: 0, up: -1, shake: 0 }));
    let aim = 0;
    let hop = 0;
    let floats: { i: number; x: number; y: number; t: number; to?: number }[] =
      [];
    const bits = crumbs();
    const slot = (n: number) => ({ x: 34 + n * 24, y: 2 });
    const sing = (n: number, long: number, off = 1) => {
      loud[n] = 1 + long * 0.3;
      push[n] = 1;
      aim = n;
      s.sound.pitch(
        hz[n] * off,
        0.22 + long * 0.16,
        0.32,
        off === 1 ? 'square' : 'sawtooth'
      );
    };
    const pace = () => 27 - s.score * 1.5;
    return {
      mark: () => ({ x: 109, y: 20 }),
      step({ hit, click, mouse }) {
        bits.step();
        for (let i = 0; i < 4; i++) {
          loud[i] = Math.max(0, loud[i] - 0.05);
          push[i] *= 0.84;
        }
        sour = Math.max(0, sour - 0.025);
        if (glad) glad--;
        if (hop) hop--;
        for (const it of floats) {
          it.t++;
          if (it.to !== undefined && it.t === 20) {
            const { x, y } = slot(it.to);
            bits.burst(x, y + 10, [VOICES[it.i][2], '#ffffff'], 5, 1.1);
          }
        }
        floats = floats.filter(({ t, to }) => t < (to === undefined ? 60 : 20));
        const shown = long();
        slips.forEach((slip, n) => {
          if (n < shown && slip.up < 0 && !glad) slip.up = 0;
          if (slip.up >= 0) slip.up++;
          slip.shake *= 0.9;
          const open = s.won || (glad ? n < long(s.score - 1) : n < at);
          slip.face += ((open ? 1 : 0) - slip.face) * 0.22;
        });
        if (s.won) {
          // All together now.
          if (s.won % 16 === 1) for (let i = 0; i < 4; i++) loud[i] = 1.2;
          return;
        }
        if (!mine) {
          if (--wait > 0) return;
          if (at < shown) {
            const [n, beats] = notes[at];
            sing(n, beats);
            floats.push({ i: n, x: X(n), y: TOP - 40, t: 0, to: at });
            at++;
            wait = pace() * beats + (at === shown ? 8 : 0);
          } else {
            mine = true;
            at = 0;
            slow = 0;
          }
          return;
        }
        slow++;
        let n: number = VOICE_KEYS.findIndex((key) => hit.has(key));
        if (click && mouse && mouse.y > 50) {
          const tapped = Math.round((mouse.x - 34) / 50);
          if (Math.abs(mouse.x - X(tapped)) < 25) n = tapped;
        }
        if (n >= 4 || (n < 0 && slow < 360)) return;
        slow = 0;
        const right = n === notes[at][0];
        if (right) {
          sing(n, notes[at][1]);
          hop = 10;
          floats.push({ i: n, x: X(n), y: TOP - 40, t: 0, to: at });
          if (++at < shown) return;
          mine = false;
          glad = 46;
          wait = 74;
          s.thud(5);
          for (let i = 0; i < 4; i++)
            floats.push({ i, x: X(i) + 10, y: TOP - 40, t: -i * 4 });
          s.good(
            109,
            62,
            ['nice', 'yes!', 'lovely', 'one more', 'bravo!'][s.score]
          );
          // Sung again from the start, with a bit more to it.
          at = 0;
          for (const slip of slips) slip.shake = 1;
          return;
        }
        if (n >= 0) sing(n, 0.6, 0.93);
        wrong = Math.max(0, n);
        sour = 1;
        mine = false;
        at = 0;
        wait = 70;
        for (const slip of slips) slip.shake = 2;
        s.bad(n < 0 ? 120 : X(n), 62, n < 0 ? 'they wait' : 'wrong note');
      },
      bot: () => (mine && slow > 11 ? [VOICE_KEYS[notes[at][0]]] : []),
      hero: () => ({
        x: 237,
        y:
          PH -
          9 -
          Math.sin((hop / 10) * Math.PI) * 6 -
          (s.won ? Math.abs(Math.sin(s.won / 9)) * 10 : 0),
        flip: true,
        pose: sour > 0.4 ? 'hurt' : hop > 2 || s.won ? 'jump' : 'stand',
      }),
      draw(p) {
        const t = s.t / 60;
        const swing = Math.sin(t * 1.1) * 0.8;
        for (const x of [30, 188])
          p.cable(x, -76, x + swing, -12, 0, '#8a6a44', 2);
        cork(p, 109 + swing, -12);
        slips.forEach(({ face, up, shake }, n) => {
          if (up < 0) return;
          const u = clamp(up / 14 - n * 0.12, 0, 1);
          if (!u) return;
          const { x, y } = slot(n);
          // Turns over around its pin.
          const wide = Math.cos(face * Math.PI);
          drawSlip(
            p,
            wide < 0 ? notes[n][0] : 4,
            x + swing,
            y - (1 - u) * (1 - u) * 26,
            Math.sin(n * 2.4) * 0.07 + Math.sin(s.t / 3 + n) * shake * 0.14,
            Math.max(0.08, Math.abs(wide))
          );
          // Which one is next.
          if (mine && n === at)
            arrow(
              p,
              x + 0.5 + swing,
              y + 27 + Math.abs(Math.sin(s.t / 9)) * 2,
              1,
              '#fff4dc'
            );
        });
        for (let i = 0; i < 4; i++) {
          drawStand(p, i, X(i), TOP, push[i]);
          drawSinger(
            p,
            i,
            X(i),
            TOP +
              1 +
              push[i] * 2 -
              (s.won ? Math.abs(Math.sin(s.won / 8 + i)) * 6 : 0),
            {
              t,
              sing: Math.min(1, loud[i]),
              sour: sour * (i === wrong ? 1 : 0.35),
              look: mine ? 1 : aim < i ? -1 : aim > i ? 1 : 0,
            }
          );
          // Rings of sound.
          const g = loud[i];
          if (g > 0.4)
            for (const side of [-1, 1])
              for (let k = 0; k < 2; k++) {
                const far = 24 + k * 5 + (1.3 - g) * 6;
                p.rect(
                  X(i) + side * far,
                  TOP - 30 + k * -2,
                  1,
                  8 + k * 4,
                  VOICES[i][3]
                );
              }
        }
        podium(p, 237, PH);
        for (const { i, x, y, t: age, to } of floats) {
          if (age < 0) continue;
          if (to === undefined) {
            const u = age / 60;
            drawNote(
              p,
              i,
              x + Math.sin(age / 8 + i) * 6,
              y - ease(u) * 46,
              Math.sin(age / 9) * 0.3,
              Math.min(1, age / 6, (60 - age) / 14)
            );
            continue;
          }
          // Up to its place on the board.
          const u = ease(age / 20);
          const end = slot(to);
          drawNote(
            p,
            i,
            x + (end.x - x) * u,
            y + (end.y + 12 - y) * u - Math.sin(u * Math.PI) * 10,
            u * TAU,
            0.6 + Math.sin(u * Math.PI) * 0.6
          );
        }
        bits.draw(p);
      },
      front(p) {
        // Points at whoever is to sing.
        const beat = hop ? -1.1 : Math.sin(s.t / 13) * 0.25 + (mine ? -0.5 : 0);
        p.at(232, PH - 19 - Math.sin((hop / 10) * Math.PI) * 6, () => {
          p.g.scale(-1, 1);
          baton(p, 0, 0, beat);
        });
      },
    };
  },
};

/* StatPixel: the floor goes, like in the server's own games. */
const emerald = spinner(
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
  { w: '#e0ffe8', l: '#7af0a0', g: '#2fc864', d: '#168a44' },
  2
);
const heaven = backdrop((p) => {
  bands(p, -260, 160, [
    '#0c0a20',
    '#120f2c',
    '#1a163c',
    '#28204e',
    '#3c2c60',
    '#5c3a6c',
    '#8a4a6c',
    '#b8604f',
  ]);
  for (let i = 0; i < 170; i++) {
    const [x, y] = [-200 + hash(i, 1) * 640, -260 + hash(i, 2) * 330];
    p.rect(x, y, i % 9 ? 1 : 2, i % 9 ? 1 : 2, i % 4 ? '#8a80b8' : '#fff0d0');
  }
  // Clouds of whole blocks.
  for (let i = 0; i < 9; i++) {
    const [x, y] = [-190 + i * 72, 96 + hash(i, 3) * 40];
    const c = i % 2 ? '#a85a64' : '#c87468';
    p.rect(x, y, 48, 8, c);
    p.rect(x + 8, y - 8, 24, 8, c);
    p.rect(x + 8, y - 8, 24, 2, '#e89a7c');
    p.rect(x + 32, y, 16, 2, '#e89a7c');
  }
});
const floor: Rules = {
  title: 'Falling floor',
  chamber: true,
  floor: true,
  how: ['The floor falls where you walk.', 'Get the emeralds! space jumps'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const [C, R, W, D] = [9, 7, 24, 14];
    const [X0, Y0] = [12, 28];
    /** Ticks until one gives way, how long it stays gone, and to come back. */
    const [HOLD, GONE, BACK] = [30, 270, 26];
    const cells = Array.from({ length: C * R }, () => ({ worn: 0, gone: 0 }));
    const id = (c: number, r: number) => r * C + c;
    const spot = (c: number, r: number) => ({
      x: X0 + (c + 0.5) * W,
      y: Y0 + (r + 0.5) * D,
    });
    const me = {
      ...spot(4, 3),
      vx: 0,
      vy: 0,
      z: 0,
      up: 0,
      flip: false,
      walk: 0,
    };
    let ground = true;
    let land = 99;
    let calm = 70;
    /** Falling, and coming back from above. */
    let fall = 0;
    let gem = { c: 6, r: 2, t: 0 };
    let taken: { x: number; y: number; t: number }[] = [];
    let view: View = { l: 0, t: 0, r: PW, b: PH };
    const bits = crumbs();
    const point = holding();
    const cellOf = (x: number, y: number) => ({
      c: clamp(Math.floor((x - X0) / W), 0, C - 1),
      r: clamp(Math.floor((y - Y0) / D), 0, R - 1),
    });
    const solid = (n: number) => cells[n].gone < BACK / 2;
    const place = () => {
      const at = cellOf(me.x, me.y);
      for (let i = 0; i < 80; i++) {
        const [c, r] = [s.int(0, C - 1), s.int(0, R - 1)];
        const far = Math.abs(c - at.c) + Math.abs(r - at.r);
        const { worn, gone } = cells[id(c, r)];
        if ((far > 3 && !worn && !gone) || i === 79) {
          gem = { c, r, t: 0 };
          return;
        }
      }
    };
    /** Neighbours that will hold for a while. */
    const next = (n: number) => {
      const [c, r] = [n % C, Math.floor(n / C)];
      return [
        [c - 1, r],
        [c + 1, r],
        [c, r - 1],
        [c, r + 1],
      ]
        .filter(([q, w]) => q >= 0 && w >= 0 && q < C && w < R)
        .map(([q, w]) => id(q, w))
        .filter((k) => !cells[k].worn && !cells[k].gone);
    };
    const blocksOf = (p: Pen, from: number, to: number) => {
      for (let r = from; r < to; r++)
        for (let c = 0; c < C; c++) {
          const { worn, gone } = cells[id(c, r)];
          const { x, y } = spot(c, r);
          const kind = (c + r) % 2 ? 1 : (c * 3 + r) % 4 === 0 ? 2 : 0;
          if (gone) {
            const since = GONE - gone;
            // Drops into the dark, and is pushed up again much later.
            if (since < 44)
              drawBlock(
                p,
                kind,
                x + Math.sin(since) * 0.5,
                y + (since / 5.2) ** 2 * 1.6,
                1,
                1 - since / 110
              );
            else if (gone < BACK) {
              const u = 1 - gone / BACK;
              drawBlock(
                p,
                kind,
                x,
                y + (1 - ease(u)) * 34 - Math.sin(u * Math.PI) * 3,
                0,
                0.6 + 0.4 * u
              );
            }
            continue;
          }
          const u = worn / HOLD;
          const here =
            ground &&
            land < 9 &&
            !fall &&
            id(c, r) === id(cellOf(me.x, me.y).c, cellOf(me.x, me.y).r);
          const sink = worn ? 1 + u * 2 : 0;
          const dip = here ? Math.sin((land / 9) * Math.PI) * 2 : 0;
          drawBlock(
            p,
            kind,
            x + (worn ? Math.sin(worn * 1.9) * u * 1.3 : 0),
            y + sink + dip,
            u
          );
        }
    };
    return {
      mark: () => ({ x: 120, y: 80 }),
      step(input) {
        const { held, hit } = input;
        bits.step(0.1);
        land++;
        gem.t++;
        if (calm) calm--;
        for (const it of taken) it.t++;
        taken = taken.filter(({ t }) => t < 26);
        for (const [n, cell] of cells.entries()) {
          if (cell.gone) cell.gone--;
          else if (cell.worn && ++cell.worn > HOLD) {
            cell.worn = 0;
            cell.gone = GONE;
            const { x, y } = spot(n % C, Math.floor(n / C));
            bits.dust(x, y + 8, '#c89868', 4, 0.9);
            s.sound.dig();
          }
        }
        if (fall) {
          fall++;
          if (fall > 74) {
            // Back from above, once there is something to stand on.
            const u = ease((fall - 74) / 30);
            me.z = 190 * (1 - u);
            if (fall < 104) return;
            fall = 0;
            me.z = me.up = 0;
            ground = true;
            land = 0;
            calm = 50;
            s.thud(8);
            bits.dust(me.x, me.y, '#fff0c8', 8, 1.3);
            return;
          }
          me.up -= 0.24;
          me.z += me.up;
          if (fall === 72) {
            const home = spot(4, 3);
            me.x = home.x;
            me.y = home.y;
            me.z = 190;
            me.vx = me.vy = 0;
            for (const cell of cells) {
              cell.worn = 0;
              if (cell.gone) cell.gone = Math.min(cell.gone, BACK);
            }
          }
          return;
        }
        if (s.won) {
          if (ground) {
            ground = false;
            me.up = 2;
          }
        } else {
          const at = point(input);
          const ax = at
            ? clamp((at.x - me.x) / 12, -1, 1)
            : (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
          const ay = at
            ? clamp((at.y - me.y) / 9, -1, 1)
            : (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
          me.vx = (me.vx + ax * 0.36) * 0.78;
          me.vy = (me.vy + ay * 0.25) * 0.78;
          if (hit.has('go') && ground) {
            ground = false;
            me.up = 2.7;
            s.sound.swing();
            bits.dust(me.x, me.y, '#fff0c8', 5, 0.9);
          }
        }
        me.x = clamp(me.x + me.vx, X0 + 5, X0 + C * W - 5);
        me.y = clamp(me.y + me.vy, Y0 + 4, Y0 + R * D - 2);
        const speed = Math.hypot(me.vx, me.vy);
        me.walk += speed;
        if (Math.abs(me.vx) > 0.15) me.flip = me.vx < 0;
        if (!ground) {
          me.up -= 0.17;
          me.z += me.up;
          if (me.z <= 0) {
            me.z = me.up = 0;
            ground = true;
            land = 0;
          }
        }
        if (s.won) return;
        const { c, r } = cellOf(me.x, me.y);
        const n = id(c, r);
        if (ground) {
          if (!solid(n)) {
            fall = 1;
            ground = false;
            me.up = 0.6;
            s.bad(me.x, me.y - 26, 'aaah!');
            return;
          }
          if (!cells[n].worn && !cells[n].gone && !calm) cells[n].worn = 1;
        }
        const goal = spot(gem.c, gem.r);
        if (
          gem.t > 8 &&
          Math.abs(me.x - goal.x) < 13 &&
          Math.abs(me.y - goal.y) < 9
        ) {
          taken.push({ ...goal, t: 0 });
          bits.burst(
            goal.x,
            goal.y - 10,
            ['#7af0a0', '#2fc864', '#e0ffe8'],
            14,
            2
          );
          s.good(goal.x, goal.y - 24);
          place();
        }
      },
      bot() {
        if (fall) return [];
        const from = id(cellOf(me.x, me.y).c, cellOf(me.x, me.y).r);
        const goal = id(gem.c, gem.r);
        const flood = (start: number) => {
          const far = new Map([[start, 0]]);
          for (const n of far.keys())
            for (const k of next(n))
              if (k !== from && !far.has(k)) far.set(k, (far.get(n) ?? 0) + 1);
          return far;
        };
        let to = from;
        let best = -1;
        for (const k of next(from)) {
          const far = flood(k);
          const value =
            Math.min(far.size, 20) * 10 + 60 - (far.get(goal) ?? 50);
          if (value > best) [best, to] = [value, k];
        }
        if (from === goal) to = goal;
        const { x, y } = spot(to % C, Math.floor(to / C));
        const keys: Key[] = [];
        if (Math.abs(x - me.x) > 3) keys.push(x > me.x ? 'right' : 'left');
        if (Math.abs(y - me.y) > 2) keys.push(y > me.y ? 'down' : 'up');
        return keys;
      },
      hero: () => ({
        x: me.x,
        y: me.y - me.z,
        flip: me.flip,
        step: me.walk * 0.1,
        pose: fall
          ? fall < 14
            ? 'hurt'
            : 'fall'
          : !ground
            ? me.up > 0
              ? 'jump'
              : 'fall'
            : land < 7
              ? 'crouch'
              : Math.hypot(me.vx, me.vy) > 0.3
                ? 'run'
                : 'stand',
      }),
      draw(p, v) {
        view = v;
        // On a tall screen there is more above and below than was painted.
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#0c0a20');
        p.rect(v.l, 150, v.r - v.l, v.b - 150, '#b8604f');
        heaven(p, v);
        const t = s.t / 60;
        // Islands drift by; the far ones slower.
        for (let i = 0; i < 6; i++) {
          const wide = v.r - v.l + 160;
          const x =
            v.l -
            80 +
            ((((i * 137 + t * (3 + (i % 3) * 2)) % wide) + wide) % wide);
          const y = [-46, 30, 110, 4, 74, 140][i] + Math.sin(t * 0.7 + i) * 3;
          isles[i % 3](p, x, y);
        }
        blocksOf(p, 0, R);
        const goal = spot(gem.c, gem.r);
        const age = clamp(gem.t / 16, 0, 1);
        const size = ease(age) + Math.sin(age * Math.PI) * 0.3;
        const bob = Math.sin(s.t / 11) * 2;
        if (!s.won) {
          p.ellipse(
            goal.x,
            goal.y + 1,
            (6 - bob * 0.6) * size,
            2 * size,
            'rgba(60,30,20,0.5)'
          );
          p.g.save();
          p.g.translate(goal.x, goal.y - 10 + bob);
          p.g.scale(size, size);
          emerald(p, 0, 0, s.t / 22);
          p.g.restore();
          const shine = s.t % 70;
          if (shine < 12 && age === 1) {
            const w = shine < 4 || shine > 8 ? 1 : 3;
            p.rect(goal.x + 3 - w, goal.y - 14 + bob, w * 2 + 1, 1, '#ffffff');
            p.rect(goal.x + 3, goal.y - 14 - w + bob, 1, w * 2 + 1, '#ffffff');
          }
        }
        const { c, r } = cellOf(me.x, me.y);
        if (solid(id(c, r))) {
          const near = 1 - Math.min(0.6, Math.max(0, me.z) / 120);
          p.ellipse(me.x, me.y, 6 * near, 2 * near, 'rgba(60,30,20,0.55)');
        }
      },
      front(p) {
        // Whoever falls does so behind the rows that are nearer.
        if (fall && fall < 73) blocksOf(p, cellOf(me.x, me.y).r + 1, R);
        for (const { x, y, t } of taken) {
          // Up and out of the picture, faster and faster.
          p.at(x, y - 10 - (t / 26) ** 2 * 90, () => emerald(p, 0, 0, t / 3));
        }
        bits.draw(p);
        const { l, r, b } = view;
        // Mist far below everything.
        for (let i = 0; i < 9; i++) {
          const wide = r - l + 120;
          const x = l - 60 + ((((i * 71 + s.t * 0.2) % wide) + wide) % wide);
          p.rect(x, b - 12 + (i % 3) * 4, 56, 12, 'rgba(255,190,150,0.16)');
        }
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
  how: ['Jump on the letters to spell it,', 'before the stamp comes down'],
  goal: 4,
  lives: 3,
  start: (s) => {
    const [FLOOR, SHELF, G] = [PH, 88, 0.2];
    const list = [...WORDS]
      .map((word) => ({ word, r: s.random() }))
      .sort((a, b) => a.r - b.r);
    interface Letter {
      c: string;
      kind: number;
      x: number;
      y: number;
      /** Its beat goes from here to there. */
      from: number;
      to: number;
      way: number;
      walk: number;
      flat: number;
      cross: number;
      /** Its place on the sign, and since when it is on its way there. */
      used: number;
      t: number;
    }
    let letters: Letter[] = [];
    let n = 0;
    let made = 0;
    let time = 0;
    /** Since the name was claimed, or somebody else's stamp fell. */
    let done = 0;
    let lost = 0;
    /** The sign drops in, and is pulled up. */
    let up = -150;
    let drop = 0;
    let knock = 0;
    let press = 0;
    const me = {
      x: 120,
      y: FLOOR,
      vx: 0,
      vy: 0,
      on: true,
      walk: 0,
      flip: false,
      spin: 0,
    };
    let land = 99;
    let want: Letter | undefined;
    const bits = crumbs();
    const point = holding();
    const word = () => list[n % list.length].word;
    const limit = () => 1500 - s.score * 130;
    const slot = (i: number) => 120 + (i - (word().length - 1) / 2) * 28;
    const next = () => {
      const from = word();
      const order = [...from]
        .map((c) => ({ c, r: s.random() }))
        .sort((a, b) => a.r - b.r);
      const low = Math.ceil(from.length / 2);
      letters = order.map(({ c }, i) => {
        const above = i >= low;
        const count = above ? from.length - low : low;
        const wide = (above ? 156 : 228) / count;
        const left = (above ? 42 : 6) + (above ? i - low : i) * wide;
        return {
          c,
          kind: i,
          x: left + wide / 2,
          y: above ? SHELF : FLOOR,
          from: left + 13,
          to: left + wide - 13,
          way: i % 2 ? 1 : -1,
          walk: s.random() * 6,
          flat: 0,
          cross: 0,
          used: -1,
          t: -12 - i * 5,
        };
      });
      made = time = done = lost = 0;
      want = undefined;
    };
    next();
    /** Which keys bring him onto a letter. */
    const chase = ({ x, y }: Letter): Key[] => {
      const keys: Key[] = [];
      const way = toward(me.x, x, 3);
      const under = me.y > y + 4;
      // To the shelf from below it: straight up, at its place.
      if (way) keys.push(way > 0 ? 'right' : 'left');
      if (!me.on) return keys;
      if (me.y < y - 20) keys.push('down');
      else if (Math.abs(x - me.x) < (under ? 26 : 34)) keys.push('go');
      return keys;
    };
    const stomp = (letter: Letter) => {
      me.vy = -3.1;
      me.on = false;
      me.spin = 1;
      letter.flat = 1;
      if (letter.c !== word()[made]) {
        letter.cross = 1;
        time += 90;
        knock = 1;
        s.thud(6);
        s.sound.bounce();
        s.pop(letter.x, letter.y - 42, 'not me!', '#ff9a8a');
        return;
      }
      letter.used = made++;
      letter.t = 0;
      s.sound.clink();
      bits.burst(
        letter.x,
        letter.y - 14,
        ['#ffe08a', '#ffffff', '#8fe06a'],
        10,
        1.8
      );
      if (made < word().length) return;
      done = 1;
    };
    return {
      mark: () => ({ x: 120, y: 20 }),
      step(input) {
        const { held, hit, click, mouse } = input;
        bits.step();
        land++;
        knock *= 0.9;
        me.spin = Math.max(0, me.spin - 0.035);
        // The sign falls into place and swings a little.
        const home = (done > 56 || lost > 86) && !s.won ? -170 : 0;
        drop = (drop + (home - up) * 0.05) * 0.8;
        up += drop;
        for (const letter of letters) {
          letter.t++;
          letter.flat *= 0.84;
          letter.cross = Math.max(0, letter.cross - 0.02);
          if (letter.used >= 0) {
            if (letter.t === 24) {
              s.sound.pitch(330 + letter.used * 55, 0.12, 0.3);
              drop += 1.4;
              bits.burst(slot(letter.used), 24, ['#fff4dc', '#ffcf50'], 5, 1.2);
            }
            continue;
          }
          if (letter.t < 0 || lost) continue;
          const pace = letter.cross ? 0.7 : 0.26 + s.score * 0.05;
          letter.x += letter.way * pace;
          letter.walk += pace * 0.42;
          if (letter.x > letter.to) letter.way = -1;
          if (letter.x < letter.from) letter.way = 1;
        }
        let keys: ReadonlySet<Key> = held;
        let jump = hit.has('go') || hit.has('up');
        const at = point(input);
        if (click && mouse)
          want = letters
            .filter(({ used }) => used < 0)
            .find(
              ({ x, y }) =>
                Math.abs(mouse.x - x) < 17 && Math.abs(mouse.y - y + 14) < 20
            );
        if (want && want.used < 0 && (at || !held.size)) {
          keys = new Set(chase(want));
          jump = keys.has('go');
        } else if (at) {
          const way = toward(me.x, at.x, 5);
          keys = new Set<Key>(way ? [way > 0 ? 'right' : 'left'] : []);
        } else if (held.size) want = undefined;
        const way = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
        me.vx = (me.vx + way * 0.42) * 0.8;
        me.x = clamp(me.x + me.vx, 6, PW - 6);
        me.walk += Math.abs(me.vx);
        if (Math.abs(me.vx) > 0.2) me.flip = me.vx < 0;
        const shelved = me.x > 34 && me.x < 206;
        if (me.on && me.y === SHELF && (keys.has('down') || !shelved)) {
          me.on = false;
          me.y += 2;
        }
        if (me.on && (jump || s.won) && !lost) {
          me.on = false;
          me.vy = -5.8;
          s.sound.swing();
          bits.dust(me.x, me.y, '#e8dcc8', 5, 0.9);
        }
        if (!me.on) {
          const was = me.y;
          me.vy = Math.min(4.5, me.vy + G);
          me.y += me.vy;
          const hitOne =
            me.vy > 0 &&
            !lost &&
            letters.find(
              ({ x, y, used, t }) =>
                used < 0 &&
                t > 0 &&
                Math.abs(x - me.x) < 15 &&
                was <= y - 21 &&
                me.y >= y - 26
            );
          if (hitOne) {
            if (hitOne === want) want = undefined;
            stomp(hitOne);
          } else
            for (const y of [SHELF, FLOOR])
              if (
                me.vy > 0 &&
                was <= y &&
                me.y >= y &&
                (y === FLOOR || shelved)
              ) {
                me.y = y;
                me.vy = 0;
                me.on = true;
                land = 0;
                bits.dust(me.x, y, '#e8dcc8', 4, 0.7);
                break;
              }
        }
        if (s.won) return;
        if (done) {
          if (++done === 30) {
            s.thud(10);
            s.good(120, 52, 'claimed!');
            bits.burst(120, 18, ['#8fe06a', '#d8ffc0', '#ffe08a'], 26, 2.8);
          }
          if (done > 84) {
            n++;
            next();
          }
          return;
        }
        if (lost) {
          if (++lost > 120) {
            n++;
            next();
          }
          return;
        }
        if (up > -4 && up < 4 && ++time > limit()) {
          lost = 1;
          press = 1;
          s.thud(16);
          s.sound.boom();
          drop += 5;
          bits.dust(120, 40, '#f0d8c8', 14, 3);
          s.bad(120, 56, 'too late');
        }
      },
      bot() {
        const letter = letters.find(
          ({ c, used }) => used < 0 && c === word()[made]
        );
        if (!letter || letter.t < 0 || done || lost) return [];
        return chase(letter);
      },
      hero: () => ({
        x: me.x,
        y: me.y,
        flip: me.flip,
        step: me.walk * 0.1,
        pose:
          lost > 0 && lost < 60 && me.on
            ? 'hurt'
            : !me.on
              ? me.spin > 0.35
                ? 'roll'
                : me.vy < 0
                  ? 'jump'
                  : 'fall'
              : land < 5
                ? 'crouch'
                : Math.abs(me.vx) > 0.3
                  ? 'run'
                  : 'stand',
      }),
      draw(p) {
        const long = word().length;
        const swing = Math.sin(s.t / 40) * 0.008 + knock * Math.sin(s.t) * 0.02;
        const y = up - 2;
        for (const side of [-1, 1]) {
          const x = 120 + side * (long * 14 - 8);
          p.cable(x, -84, x, y + 1, 0, '#2a1c20', 3);
          p.cable(x, -84, x, y + 1, 0, '#c8a060', 1);
          p.cable(
            120 + side * 66,
            -84,
            120 + side * 66,
            SHELF,
            0,
            '#2a1c20',
            3
          );
          p.cable(
            120 + side * 66,
            -84,
            120 + side * 66,
            SHELF,
            0,
            '#8a7a90',
            1
          );
        }
        drawSign(p, long, 120, y, swing);
        for (let i = 0; i < long; i++) {
          // What is still missing is carved in; the next one glows.
          const now = i === made && !done && !lost;
          const c = now ? (s.t % 40 < 26 ? '#ffe08a' : '#c89a4a') : '#8a6078';
          p.head(word()[i], slot(i) + 0.5, y + 15, c, { align: 'center' });
          if (now)
            p.rect(
              slot(i) - 7,
              y + 29 + Math.abs(Math.sin(s.t / 9)) * 1.5,
              14,
              2,
              c
            );
        }
        for (const letter of letters) {
          const { c, kind, used, t } = letter;
          if (used < 0 || t < 24) continue;
          // Settled, and hops in a wave once all are there.
          const wave = done
            ? Math.max(0, Math.sin((done - 26 - used * 4) / 5)) *
              7 *
              Math.min(1, done / 30) *
              (done < 60 + used * 4 ? 1 : 0)
            : 0;
          const hop = s.won
            ? Math.max(0, Math.sin(s.won / 7 - used * 0.7)) * 6
            : wave;
          const pop = t < 34 ? Math.sin(((t - 24) / 10) * Math.PI) * 0.18 : 0;
          drawLetter(p, c, kind, slot(used), y + 35 - hop, {
            feet: false,
            size: 0.96 + pop,
          });
        }
        if (lost > 8)
          p.at(120, y + 21, () => {
            stamped(p, 0, 0, -0.1);
          });
        // The stamp comes nearer all the time, trembles, and falls.
        const u = clamp(time / limit(), 0, 1);
        const back = done || s.won ? ease(done / 24) : 0;
        const rise = lost ? ease((lost - 14) / 40) : 0;
        const high = lost
          ? lost < 5
            ? -34 + (lost / 5) ** 2 * 44
            : 10 - rise * 120
          : -78 + u * 46 - back * 60;
        const fear =
          u > 0.75 && !lost ? Math.sin(s.t * 1.3) * (u - 0.75) * 7 : 0;
        const squash =
          lost && lost < 14 ? Math.sin((lost / 14) * Math.PI) * 0.14 : 0;
        if (press || u > 0)
          stamp(p, 120 + fear, high + 26, 0, 1 + squash, 1 - squash);
        shelf(p, 120, SHELF);
        for (const letter of letters) {
          const { c, kind, x, y: ly, used, t, walk, flat, cross, way } = letter;
          if (used >= 0) continue;
          // They fall in one after the other.
          const fall = clamp((t + 12) / 12, 0, 1);
          const gone = lost > 60 ? ease((lost - 60 - kind * 3) / 24) : 0;
          if (gone === 1) continue;
          const thump =
            t > 0 && t < 10 ? Math.sin((t / 10) * Math.PI) * 0.5 : 0;
          drawLetter(p, c, kind, x, ly - (1 - fall * fall) * 240 + gone * 90, {
            walk: lost ? 0 : walk,
            flat: Math.max(flat, thump),
            cross,
            way,
            turn: cross ? Math.sin(s.t * 1.4) * cross * 0.12 : gone * 0.8,
          });
        }
      },
      front(p) {
        for (const { c, kind, x, y, used, t } of letters) {
          if (used < 0 || t >= 24) continue;
          const u = ease(t / 24);
          const to = slot(used);
          drawLetter(
            p,
            c,
            kind,
            x + (to - x) * u,
            y - 4 + (up + 33 - y + 4) * u - Math.sin(u * Math.PI) * 16,
            {
              feet: false,
              turn: u * TAU * (to < x ? -1 : 1),
              size: 1 + Math.sin(u * Math.PI) * 0.35,
            }
          );
        }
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
  goal: 18,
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
      size: number;
      /** Since he has left it; it goes under then. */
      left: number;
    }
    let posts: Post[] = [
      {
        x: -300,
        w: 424,
        v: value,
        h: height(value),
        dip: 0,
        size: -1,
        left: 0,
      },
    ];
    let me = { x: 24, y: 0, vy: 0, ground: true, hold: 0 };
    let cam = 0;
    let on = posts[0];
    let rest = 0;
    let drop = false;
    let glad = 0;
    /** Ticks in the air, and since he came down. */
    let spin = 0;
    let land = 99;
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
        const size = s.int(0, WIDTHS.length - 1);
        posts.push({
          x: last.x + last.w + s.int(16, 32 + Math.min(12, s.score)),
          w: WIDTHS[size] + 14,
          size,
          left: 0,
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
        land++;
        if (glad) glad--;
        for (const post of posts) {
          post.dip *= 0.82;
          // Whatever he has left goes under.
          if (post.x + post.w < me.x - 8 && post !== on) post.left++;
          if (post.left === 14) {
            s.sound.dig();
            for (const u of [0.2, 0.5, 0.8])
              bits.dust(post.x + post.w * u, 130, '#e8b870', 2, 0.7);
          }
        }
        if (rest || drop) spin = 0;
        else if (!me.ground) spin++;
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
          bits.dust(me.x, 126 - under.h, '#fff0c8', 4, 0.9);
          land = spin = 0;

          if (under !== on) {
            const was0 = on.v;
            on = under;
            under.dip = 5;
            glad = 18;
            // How it came from the number before it.
            s.good(
              me.x - cam,
              126 + me.y - 32,
              under.v === 1 ? 'one!' : was0 % 2 ? 'x3 +1' : 'half'
            );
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
        pose: rest
          ? 'hurt'
          : me.ground
            ? land < 4
              ? 'crouch'
              : 'run'
            : spin > 14 && spin < 34
              ? 'roll'
              : me.vy < 0
                ? 'jump'
                : 'fall',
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
        for (let i = 0; i < 6; i++)
          palm(
            p,
            far(i, 143, 6, 0.45) + 60,
            126,
            Math.sin(s.t / 50 + i) * 0.03
          );
        dune(122, 3, 0.45, '#c47c3c', '#e0a058');
        for (const post of posts) {
          const { x, w, v: value, h, dip, size, left } = post;
          const sink = left > 12 ? ((left - 12) / 9) ** 2 * 1.6 : 0;
          const shake = left
            ? Math.sin(left * 2.1) * Math.min(1.4, left / 8)
            : 0;
          const [px, py] = [x - cam + w / 2 + shake, 126 - h + dip + sink];
          if (x - cam > v.r || x + w - cam < v.l || py > 150) continue;
          const tilt = sink * 0.0016 * (size % 2 ? 1 : -1);
          if (size < 0) terrace(p, px, py);
          else drawPillar(p, size, value, value === 1, px, py, tilt);
          const lit = post === on && glad > 0;
          // The number jumps when he lands on it.
          const hop = lit ? Math.sin((glad / 18) * Math.PI) * 5 : 0;
          const nx = size < 0 ? px + w / 2 - 34 : px;
          p.head(
            String(value),
            nx + 0.5,
            py + 4 - hop,
            lit ? '#d8402c' : '#6e3a18',
            {
              align: 'center',
            }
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

/* stock-predict: the price is a hill, and a bull runs up and down on it. */
const city = backdrop((p) => {
  bands(p, -260, 150, [
    '#1c1a4a',
    '#2a2260',
    '#402c74',
    '#663a84',
    '#98508a',
    '#cc6c84',
    '#f0927a',
    '#ffbc80',
  ]);
  for (let i = 0; i < 90; i++)
    p.rect(-200 + hash(i, 1) * 640, -260 + hash(i, 2) * 200, 1, 1, '#a898d8');
});
/** Two rows of towers, painted once each. */
const towers = [
  ['#6a4488', '#8a5a98', '#ffc08a', 71],
  ['#35275e', '#4c3878', '#ffd98a', 53],
].map(([body, edge, light, step], row) =>
  backdrop((p) => {
    const wide = Number(step) === 71 ? 40 : 32;
    for (let i = 0; i < 640 / wide; i++) {
      const x = -200 + i * wide + hash(i, row) * 6;
      const w = wide - 8 + hash(i, row, 2) * 6;
      const top = (row ? 78 : 40) + hash(i, row, 3) * 46;
      p.rect(x, top, w, 170 - top, String(body));
      p.rect(x, top, 2, 170 - top, String(edge));
      p.rect(x, top, w, 1, String(edge));
      const kind = Math.floor(hash(i, row, 4) * 3);
      if (kind === 0) {
        p.rect(x + 5, top - 7, w - 10, 7, String(body));
        p.rect(x + 5, top - 7, 2, 7, String(edge));
        p.rect(x + w / 2, top - 20, 1, 13, String(edge));
      } else if (kind === 1)
        for (let k = 0; k < w / 2; k += 2)
          p.rect(x + k, top - k, w - k * 2, 2, String(body));
      for (let wy = top + 6; wy < 160; wy += 7)
        for (let wx = x + 5; wx < x + w - 4; wx += 6)
          if (hash(Math.round(wx), Math.round(wy), row) > 0.62)
            p.rect(wx, wy, 3, 3, String(light));
    }
  })
);
const coin = spinner(
  ['..www..', '.wllld.', 'wllklld', 'wllklld', 'wllklld', '.wllld.', '..ddd..'],
  { w: '#fff4b0', l: '#ffcf3d', k: '#c87a1c', d: '#c87a1c' },
  2
);
const trade: Rules = {
  title: 'Buy low, sell high',
  chamber: true,
  floor: true,
  how: ['Ride the bull while it runs up.', 'space gets you on and off'],
  goal: 100,
  lives: 1,
  start: (s) => {
    const [a, b, c] = [s.random() * 6, s.random() * 6, s.random() * 6];
    const price = (k: number) =>
      62 +
      Math.sin(k / 34 + a) * 24 +
      Math.sin(k / 13 + b) * 9 +
      Math.sin(k / 71 + c) * 14;
    const Y = (k: number) => 142 - price(k);
    const [X, WIDE, BAR] = [104, 3, -34];
    const LIMIT = 60 * 50;
    /** How far the price has come; a tick is a third of a step. */
    let k = 0;
    let pace = 1 / 3;
    let bought: number | undefined;
    let since = 99;
    let from = BAR;
    let marks: { k: number; y: number; lost: number }[] = [];
    let coins: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      t: number;
      good: boolean;
    }[] = [];
    let anger = 0;
    let slope = 0;
    const bits = crumbs();
    const seat = () => Y(k) - 26 - Math.max(0, Math.sin(k * WIDE * 0.32)) * 2.5;
    /** Down onto it, or up to the bar again. */
    const rider = () => {
      const u = clamp(since / 13, 0, 1);
      const to = bought === undefined && !s.won ? BAR + 24 : seat();
      if (u === 1) return to;
      return (
        from +
        (to - from) * (bought === undefined ? ease(u) : u * u) -
        Math.sin(u * Math.PI) * 9
      );
    };
    const flip = () => {
      from = rider();
      since = 0;
      const at = price(k);
      if (bought === undefined) {
        bought = at;
        marks.push({ k, y: Y(k), lost: 0 });
        s.sound.swing();
        return;
      }
      const won = Math.round(at - bought);
      bought = undefined;
      s.score = Math.max(0, s.score + won);
      marks.push({ k, y: Y(k), lost: 1 });
      const n = Math.min(16, Math.abs(won) + 1);
      for (let i = 0; i < n; i++)
        coins.push({
          x: X + (hash(i, s.t) - 0.5) * 20,
          y: seat(),
          vx: (hash(i, s.t, 1) - 0.5) * 3,
          vy: -1.5 - hash(i, s.t, 2) * 2.5,
          t: -Math.floor(i / 2),
          good: won > 0,
        });
      if (won > 0) {
        s.sound.commit();
        if (won > 24) s.thud(8);
      } else {
        s.sound.hurt();
        anger = 1;
      }
      s.pop(
        X + 4,
        seat() - 34,
        `${won >= 0 ? '+' : ''}${won}`,
        won > 0 ? '#8fe06a' : '#ff9a8a'
      );
      if (s.score >= s.goal) s.end(true);
    };
    return {
      mark: () => ({ x: X, y: 40 }),
      step({ hit, click }) {
        since++;
        pace += ((s.won ? 0 : 1 / 3) - pace) * 0.05;
        k += pace;
        anger = Math.max(0, anger - 0.02);
        slope += (Math.atan2(Y(k + 2) - Y(k - 2), 4 * WIDE) - slope) * 0.25;
        marks = marks.filter((it) => it.k > k - 130);
        for (const it of coins) {
          it.t++;
          if (it.t < 0) continue;
          if (it.good && it.t > 16) {
            // Drawn up to where the score is.
            it.vx += (120 - it.x) * 0.006;
            it.vy -= 0.34;
            it.vx *= 0.95;
          } else it.vy += 0.16;
          it.x += it.vx;
          it.y += it.vy;
        }
        coins = coins.filter(({ t, y }) => t < 90 && y > -130);
        // The hoofs throw up dust.
        if (s.t % 9 === 0 && !s.won)
          bits.dust(X - 14, Y(k - 5), '#e8d0f0', 1, 0.8, -1);
        if (since === 13 && bought !== undefined) {
          s.thud(5);
          s.sound.bounce();
          bits.dust(X, seat() + 8, '#fff4b0', 6, 1.2);
        }
        bits.step();
        if (s.won) return;
        if (s.t > LIMIT) return s.end(false);
        if (since > 9 && (hit.has('go') || click)) flip();
      },
      bot() {
        if (since < 14) return [];
        const rises = price(k + 2) > price(k);
        return rises === (bought === undefined) ? ['go'] : [];
      },
      hero: () => {
        const hangs = bought === undefined && !s.won;
        return {
          x: X - 3,
          y: rider(),
          step: s.t * 0.1,
          pose:
            since < 13
              ? hangs
                ? 'jump'
                : 'fall'
              : hangs
                ? 'climb'
                : s.won
                  ? 'jump'
                  : slope > 0.25
                    ? 'hurt'
                    : 'crouch',
        };
      },
      draw(p, v) {
        const day = clamp(s.t / LIMIT, 0, 1);
        p.rect(v.l, v.t, v.r - v.l, v.b - v.t, '#1c1a4a');
        p.rect(v.l, 150, v.r - v.l, v.b - 150, '#35275e');
        city(p, v);
        // The day is over when the sun is down.
        const sun = -34 + day * 172;
        for (const [r, col] of [
          [30, 'rgba(255,190,130,0.25)'],
          [24, '#ff9a6a'],
          [21, '#ffc87a'],
          [17, '#ffe8a8'],
        ] as const)
          p.disc(204, sun, r + (r > 24 ? Math.sin(s.t / 20) * 1.5 : 0), col);
        towers[0](p, v, -((k * 0.5) % 640));
        towers[1](p, v, -((k * 1.1) % 640));
        const x0 = X + 26;
        const y = Y(k);
        // The hill, up to where the bull is; the rest nobody knows yet.
        for (let x = Math.floor(v.l / 2) * 2; x < x0; x += 2) {
          const q = k + (x - X) / WIDE;
          const block = Math.floor(q / 4);
          const up = price(block * 4 + 4) > price(block * 4);
          // Grows out of the ground right in front of its hoofs.
          const grow = ease(clamp((x0 - x) / 16, 0, 1));
          const top = Math.round(Y(q) + (1 - grow) * 60);
          const odd = block & 1;
          p.rect(
            x,
            top,
            2,
            v.b - top,
            up ? (odd ? '#2a9a5c' : '#2f8a58') : odd ? '#c04058' : '#ac3854'
          );
          p.rect(x, top - 1, 2, 1, K);
          p.rect(x, top, 2, 3, up ? '#a8ffb8' : '#ffb8a8');
          p.rect(x, top + 3, 2, 3, up ? '#5ee08a' : '#ff6a5c');
          p.rect(x, top + 34, 2, v.b, up ? '#1c6a4a' : '#7c2848');
          p.rect(x, top + 72, 2, v.b, up ? '#144c3c' : '#541c3c');
        }
        // A guess, good at first and then less and less.
        for (let i = Math.ceil(k / 2) * 2; i < k + 58; i += 2) {
          const ahead = i - k;
          const gx = X + ahead * WIDE;
          if (gx < x0) continue;
          const far =
            clamp((58 - ahead) / 16, 0, 1) * clamp((gx - x0) / 10, 0, 1);
          const size = (ahead < 24 ? 3 : 2) * far;
          const gy = Y(i) + noise(i / 11, 5) * (ahead - 8) * 0.5;
          p.rect(gx - size / 2 - 1, gy - size / 2 - 1, size + 2, size + 2, K);
          p.rect(
            gx - size / 2,
            gy - size / 2,
            size,
            size,
            ahead < 24 ? '#fff0a0' : '#ffc860'
          );
        }
        for (const { k: at, y: my, lost } of marks) {
          const age = (k - at) * 3;
          const up = ease(Math.min(1, age / 14));
          flags[lost](
            p,
            X + (at - k) * WIDE,
            my + 1,
            Math.sin(s.t / 9 + at) * 0.06,
            up,
            up
          );
        }
        if (bought !== undefined) {
          const by = 142 - bought;
          for (
            let x = X - (k - marks[marks.length - 1].k) * WIDE;
            x < X + 40;
            x += 8
          )
            p.rect(x, by, 4, 1, '#ffffff');
        }
        const rear = s.won ? ease(Math.min(1, s.won / 20)) : 0;
        const dip =
          bought !== undefined && since > 12 && since < 22
            ? Math.sin(((since - 12) / 10) * Math.PI) * 3
            : 0;
        // The bar swings on after he has let go.
        const away = Math.sin(since / 9) * Math.exp(-since / 40) * 5;
        for (const side of [-9, 9])
          p.line(X - 3 + side, v.t, X - 3 + side + away, BAR, '#e8c890');
        trapeze(p, X - 3 + away, BAR);
        drawBull(p, X, y + dip, slope, {
          run: k * WIDE,
          rear,
          cross: Math.max(anger, slope > 0.2 ? 0.6 : 0),
        });
        bits.draw(p);
      },
      front(p) {
        if (bought !== undefined && since > 10) {
          const gain = Math.round(price(k) - bought);
          const grow = Math.min(18, 10 + Math.abs(gain) / 5) / 10;
          p.head(
            `${gain > 0 ? '+' : ''}${gain}`,
            X + 24,
            seat() - 28,
            gain >= 0 ? '#a8ffb8' : '#ff8a7a',
            {
              outline: K,
              scale: grow,
            }
          );
        }
        for (const { x, y, t, good } of coins)
          if (t >= 0)
            p.at(x, y, () =>
              good ? coin(p, 0, 0, t / 5 + x) : p.disc(0, 0, 2.5, '#a86a5c')
            );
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
