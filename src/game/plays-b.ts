/* Minigames for the other half of the projects. */
import { CREAM, figure, K } from './parts.ts';
import { hash, type Pen } from './pix.ts';
import { PH, PW, type Key, type Rules } from './play.ts';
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
};

/* ira: fly through the scene. */
const flight: Rules = {
  title: 'Frustum flight',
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
    }
    let things: Thing[] = [];
    let next = 60;
    let last = { x: 0, y: 0 };
    const speed = () => 0.05 + s.score * 0.0018;
    // Everything is where it is over its distance.
    const see = (x: number, y: number, z: number) => ({
      x: 120 + ((x - ship.x * 0.55) * 95) / z,
      y: 68 + ((y - ship.y * 0.55) * 95) / z,
      size: 95 / z,
    });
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
        if (--next < 0) {
          next = 74 - s.score * 2;
          const x = clamp(last.x + (s.random() - 0.5) * 1.5, -1.1, 1.1);
          const y = clamp(last.y + (s.random() - 0.5) * 1.1, -0.65, 0.65);
          last = { x, y };
          things.push({ x, y, z: 8, ring: true, done: false });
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
              });
          }
        }
        for (const thing of things) {
          thing.z -= speed();
          if (thing.done || thing.z > 1) continue;
          thing.done = true;
          const far = Math.hypot(thing.x - ship.x, thing.y - ship.y);
          const at = see(ship.x, ship.y, 1);
          if (thing.ring && far < 0.34) s.good(at.x, at.y);
          else if (thing.ring) s.pop(at.x, at.y - 10, 'missed', CREAM);
          else if (far < 0.26) s.bad(at.x, at.y, 'crash');
        }
        things = things.filter(({ z }) => z > 0.35);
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
      draw(p) {
        p.rect(0, 0, PW, PH, '#06121e');
        for (let i = 0; i < 40; i++) {
          const z = 0.6 + ((((hash(i, 3) * 8 - s.t * speed()) % 8) + 8) % 8);
          const at = see((hash(i, 1) - 0.5) * 9, (hash(i, 2) - 0.5) * 6, z);
          p.rect(
            at.x,
            at.y,
            z < 3 ? 2 : 1,
            z < 3 ? 2 : 1,
            z < 4 ? '#c0f4ff' : '#2a5a78'
          );
        }
        // The floor of the world, scrolling by.
        for (let i = 0; i < 9; i++) {
          const z = 1 + ((((i - s.t * speed()) % 9) + 9) % 9);
          const at = see(0, 1.5, z);
          p.rect(0, at.y, PW, 1, z > 5 ? '#0e2c40' : '#185070');
        }
        for (let i = -6; i <= 6; i++) {
          const a = see(i * 0.9, 1.5, 1);
          const b = see(i * 0.9, 1.5, 9);
          p.line(a.x, a.y, b.x, b.y, '#12384e');
        }
        const box = (thing: Thing) => {
          const near = see(thing.x, thing.y, thing.z);
          const far = see(thing.x, thing.y, thing.z + 0.4);
          const [a, b] = [near.size * 0.2, far.size * 0.2];
          const c = thing.z > 5 ? '#7a3a4a' : '#ff7a6a';
          p.rect(far.x - b, far.y - b, b * 2, b * 2, '#4a2030');
          for (const [i, k] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ])
            p.line(
              near.x + i * a,
              near.y + k * a,
              far.x + i * b,
              far.y + k * b,
              c
            );
          p.box(near.x - a, near.y - a, a * 2, a * 2, '#a83a48', c);
        };
        for (const thing of [...things].sort((a, b) => b.z - a.z)) {
          if (!thing.ring) {
            box(thing);
            continue;
          }
          const at = see(thing.x, thing.y, thing.z);
          const r = at.size * 0.36;
          const n = Math.max(14, Math.min(44, Math.round(r * 1.4)));
          const w = Math.max(1, Math.round(at.size / 22));
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            p.rect(
              at.x + Math.cos(a) * r - w / 2,
              at.y + Math.sin(a) * r - w / 2,
              w + 1,
              w + 1,
              thing.done ? '#5ec26a' : i % 4 ? '#ffc93d' : '#fff4dc'
            );
          }
        }
        const at = see(ship.x, ship.y, 1);
        p.g.save();
        p.g.translate(at.x, at.y + 6);
        p.g.rotate(ship.vx * 9);
        p.poly(
          [
            [-17, 6],
            [0, -8],
            [17, 6],
            [0, 3],
          ],
          K
        );
        p.poly(
          [
            [-14, 5],
            [0, -6],
            [0, 2],
          ],
          '#80f0ff'
        );
        p.poly(
          [
            [14, 5],
            [0, -6],
            [0, 2],
          ],
          '#3aa0c8'
        );
        p.rect(-2, 3, 4, 3 + (s.t % 4), '#ffb04a');
        p.g.restore();
      },
    };
  },
};

/* Bitcoin miner: a hash has to start with zeros. */
const zeros: Rules = {
  title: 'Proof of work',
  how: ['Catch the zeros in the cart.', 'Anything else spoils the hash'],
  goal: 16,
  lives: 3,
  start: (s) => {
    let cart = 120;
    let v = 0;
    let rain: { x: number; y: number; v: number; c: string }[] = [];
    let next = 20;
    const FLOOR = 116;
    return {
      step({ held, mouse }) {
        let way = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
        if (mouse && held.has('go')) way = clamp((mouse.x - cart) / 14, -1, 1);
        v = (v + way * 0.75) * 0.8;
        cart = clamp(cart + v, 22, PW - 22);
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
          if (
            drop.y > FLOOR - 12 &&
            drop.y < FLOOR - 4 &&
            Math.abs(drop.x - cart) < 19
          ) {
            if (drop.c === '0') s.good(drop.x, FLOOR - 12);
            else s.bad(drop.x, FLOOR - 12, `not ${drop.c}`);
            return false;
          }
          return drop.y < PH;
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
      draw(p) {
        p.rect(0, 0, PW, PH, '#33241c');
        for (let i = 0; i < 46; i++)
          p.rect(
            hash(i, 4) * PW,
            hash(i, 5) * 116,
            6 + hash(i, 6) * 9,
            3,
            i % 3 ? '#3e2c22' : '#291c16'
          );
        for (const x of [28, 204]) {
          p.box(x, 0, 9, 122, '#7a5634', K, '#a87848');
          p.rect(x + 3, 10, 1, 96, '#5c3f26');
        }
        p.box(-2, 0, PW + 4, 8, '#7a5634', K, '#a87848');
        for (const { x, y, c } of rain) {
          const good = c === '0';
          p.disc(x, y, 8, K);
          p.disc(x, y, 7, good ? '#ffc93d' : '#7a6a7a');
          p.disc(x - 1, y - 1, 5, good ? '#ffe08a' : '#94849a');
          p.text(c, x + 0.5, y - 7, K, { align: 'center' });
        }
        p.rect(0, 130, PW, 10, '#241812');
        for (let i = 0; i < 16; i++) p.rect(i * 16, 131, 9, 4, '#6b4128');
        p.rect(0, 128, PW, 3, '#a8adbe');
        const zerosIn = Math.min(6, Math.ceil(s.score / 3));
        for (let i = 0; i < zerosIn; i++)
          p.disc(
            cart - 12 + i * 5,
            106 - (i % 2) * 3,
            5,
            i % 2 ? '#ffe08a' : '#ffc93d'
          );
        p.poly(
          [
            [cart - 21, 103],
            [cart + 21, 103],
            [cart + 15, 122],
            [cart - 15, 122],
          ],
          K
        );
        p.poly(
          [
            [cart - 19, 105],
            [cart + 19, 105],
            [cart + 14, 121],
            [cart - 14, 121],
          ],
          '#6a6f82'
        );
        p.rect(cart - 21, 103, 42, 3, '#a8adbe');
        for (const x of [-10, 10]) {
          p.disc(cart + x, 124, 5, K);
          p.disc(cart + x, 124, 4, '#a8adbe');
          const a = cart / 4;
          p.line(
            cart + x - Math.cos(a) * 3,
            124 - Math.sin(a) * 3,
            cart + x + Math.cos(a) * 3,
            124 + Math.sin(a) * 3,
            '#4a4e5e'
          );
        }
        p.text('0'.repeat(s.score).padEnd(16, '.'), 120, 10, '#ffc93d', {
          align: 'center',
        });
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
const pairs: Rules = {
  title: 'Perfect match',
  how: ['Find the pairs of dishes.', 'arrows move, space turns a card'],
  goal: 6,
  lives: 10,
  start: (s) => {
    const cards = [...dishes.keys(), ...dishes.keys()]
      .map((dish) => ({ dish, up: 0, open: false, done: false, r: s.random() }))
      .sort((a, b) => a.r - b.r);
    const seen = new Set<number>();
    let at = 0;
    let turned: number[] = [];
    let wait = 0;
    const [W, H] = [38, 42];
    const spot = (i: number) => ({
      x: 28 + (i % 4) * (W + 10) - 4,
      y: 4 + Math.floor(i / 4) * (H + 4),
    });
    // Everything is shown once, for a moment.
    const PEEK = 110;
    const turn = () => {
      const card = cards[at];
      if (card.open || card.done || turned.length === 2) return;
      card.open = true;
      // Only what had been seen before counts as a mistake.
      turned.push(at);
      s.sound.clink();
      if (turned.length === 2) wait = 34;
    };
    return {
      step({ hit, click, mouse }) {
        cards.forEach((card) => {
          const to = card.open || card.done || s.t < PEEK ? 1 : 0;
          card.up += clamp(to - card.up, -0.12, 0.12);
        });
        if (s.t < PEEK) return;
        if (wait && !--wait) {
          const [a, b] = turned;
          const { x, y } = spot(b);
          if (cards[a].dish === cards[b].dish) {
            cards[a].done = cards[b].done = true;
            s.good(x + W / 2, y + 16, 'match');
          } else {
            s.lives--;
            s.sound.bounce();
            if (s.lives <= 0) s.end(false);
          }
          cards[a].open = cards[b].open = false;
          seen.add(a).add(b);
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
        p.rect(0, 0, PW, PH, '#f0c0b0');
        for (let i = 0; i < 13; i += 2) p.rect(i * 20, 0, 20, PH, '#f6ccbc');
        cards.forEach((card, i) => {
          const { x, y } = spot(i);
          // Turns around its middle.
          const wide = Math.abs(Math.cos(card.up * Math.PI));
          p.g.save();
          p.g.translate(x + W / 2, y + H / 2);
          p.g.scale(Math.max(0.05, wide), 1);
          if (card.up > 0.5) {
            p.box(
              -W / 2,
              -H / 2,
              W,
              H,
              card.done ? '#d8f0c0' : CREAM,
              K,
              '#ffffff',
              '#d8c0a8'
            );
            dishes[card.dish](p);
          } else {
            p.box(-W / 2, -H / 2, W, H, '#e07a9a', K, '#ffb0c8', '#a84a6a');
            p.box(-W / 2 + 4, -H / 2 + 4, W - 8, H - 8, '#c85a80', '#a84a6a');
            p.text('♥', 0, -7, '#ffd0dc', { align: 'center' });
          }
          p.g.restore();
          if (i === at) {
            p.rect(x - 2, y - 2, W + 4, 2, '#7a2038');
            p.rect(x - 2, y + H, W + 4, 2, '#7a2038');
            p.rect(x - 2, y, 2, H, '#7a2038');
            p.rect(x + W, y, 2, H, '#7a2038');
          }
        });
      },
    };
  },
};

/* basket: four connections, one server. */
const picnic = figure(
  [
    '..aaaaaa..',
    '.a......a.',
    'rr.gg.oorr',
    'bbbbbbbbbb',
    'bBbBbBbBbB',
    'BbBbBbBbBb',
    '.bbbbbbbb.',
  ],
  {
    a: '#8a5a34',
    r: '#e0503c',
    g: '#6ad04a',
    o: '#ffb04a',
    b: '#d8a060',
    B: '#a87040',
  }
);
const rush: Rules = {
  title: 'Lunch rush',
  how: [
    'Slide a basket to everyone who asks.',
    '↑ ↓ picks the lane, space sends',
  ],
  goal: 18,
  lives: 3,
  start: (s) => {
    let guests: {
      lane: number;
      x: number;
      v: number;
      got: number;
      kind: number;
    }[] = [];
    let sent: { lane: number; x: number }[] = [];
    let lane = 1;
    let next = 30;
    let arm = 0;
    const Y = (n: number) => 32 + n * 32;
    const SERVER = 206;
    return {
      step({ hit, click, mouse }) {
        if (arm) arm--;
        if (--next < 0) {
          next = 88 - s.score * 2.4;
          guests.push({
            lane: s.int(0, 3),
            x: -12,
            v: 0.42 + s.random() * 0.16 + s.score * 0.016,
            got: 0,
            kind: s.int(0, 4),
          });
        }
        for (const guest of guests) {
          if (guest.got) {
            guest.got++;
            guest.x -= 2;
            continue;
          }
          guest.x += guest.v;
          if (guest.x > SERVER - 20) {
            guest.got = 1;
            s.bad(guest.x, Y(guest.lane) - 10, 'timeout');
          }
        }
        for (const basket of sent) basket.x -= 3.1;
        sent = sent.filter((basket) => {
          const guest = guests
            .filter(
              (g) => !g.got && g.lane === basket.lane && g.x < basket.x + 6
            )
            .sort((a, b) => b.x - a.x)[0];
          if (guest && basket.x - guest.x < 12) {
            guest.got = 1;
            s.good(guest.x, Y(basket.lane) - 12, '200');
            return false;
          }
          if (basket.x > 4) return true;
          s.bad(16, Y(basket.lane) - 10, '404');
          return false;
        });
        guests = guests.filter(({ x }) => x > -30);
        lane =
          (lane + (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0) + 4) % 4;
        const tapped = click && mouse;
        if (tapped) lane = clamp(Math.floor((mouse.y - 6) / 32), 0, 3);
        if ((hit.has('go') || hit.has('left') || tapped) && !arm) {
          arm = 14;
          sent.push({ lane, x: SERVER - 12 });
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
      draw(p) {
        p.rect(0, 0, PW, PH, '#8ac060');
        for (let i = 0; i < 60; i++)
          p.rect(
            hash(i, 1) * PW,
            hash(i, 2) * PH,
            2,
            1,
            i % 2 ? '#a0d474' : '#74a84c'
          );
        for (let i = 0; i < 4; i++) {
          p.box(-2, Y(i) - 2, 198, 10, '#b57a42', K, '#dba566', '#7c4e28');
          for (let k = 0; k < 6; k++)
            p.rect(10 + k * 32, Y(i) + 2, 18, 1, '#9a6234');
        }
        for (const { x, lane: n, got, kind } of guests) {
          const y = Y(n) - 3 - Math.abs(Math.sin(x / 5)) * 2;
          const c = ['#e07a3c', '#6ac8ff', '#b08aff', '#ff8ab0', '#ffe06a'][
            kind
          ];
          p.disc(x, y - 7, 7, K);
          p.disc(x, y - 7, 6, c);
          p.poly(
            [
              [x - 6, y - 10],
              [x - 5, y - 17],
              [x - 1, y - 12],
            ],
            c
          );
          p.poly(
            [
              [x + 6, y - 10],
              [x + 5, y - 17],
              [x + 1, y - 12],
            ],
            c
          );
          p.rect(x + (got ? -4 : 0), y - 9, 2, 3, K);
          p.rect(x + (got ? 0 : 4), y - 9, 2, 3, K);
          if (got) p.at(x, y - 20, () => p.sprite(picnic(), 0, 4));
          else {
            p.box(x - 12, y - 30, 24, 12, CREAM, K);
            p.text('GET', x, y - 31, '#2a6ab0', { align: 'center' });
          }
        }
        for (const { x, lane: n } of sent) p.sprite(picnic(), x, Y(n));
        p.box(198, 8, 50, 128, '#c84a4a', K, '#ff8a7a', '#7a2a2a');
        for (let i = 0; i < 5; i++) p.rect(200 + i * 9, 9, 5, 9, CREAM);
        for (let i = 0; i < 4; i++) p.sprite(picnic(), 226, Y(i) + 6);
        const y = Y(lane);
        // The cook at the counter.
        p.disc(207, y - 12, 7, K);
        p.disc(207, y - 12, 6, '#d8a078');
        p.box(200, y - 24, 14, 8, '#ffffff', K);
        p.box(201, y - 6, 13, 13, '#ffffff', K);
        p.rect(203, y - 13, 2, 2, K);
        p.line(203, y, 194 - (arm > 7 ? 5 : 0), y, '#d8a078', 3);
        p.poly(
          [
            [190, y - 5],
            [184, y - 1],
            [190, y + 3],
          ],
          '#ffc93d'
        );
      },
    };
  },
};

/* quasi: it is watching. */
const watch: Rules = {
  title: 'It is watching',
  how: ['Hold → to sneak past.', 'Stand still while the eye is open'],
  goal: 5,
  lives: 3,
  start: (s) => {
    let x = 14;
    let lid = 0;
    let state: 'shut' | 'opening' | 'open' = 'shut';
    let left = 70;
    let caught = 0;
    let walk = 0;
    let back = false;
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
        if (caught) {
          if (!--caught) x = 14;
          return;
        }
        const go = held.has('right') || held.has('go');
        back = held.has('left') && !go;
        if (go || back) {
          x = Math.max(14, x + (go ? 0.95 + s.score * 0.03 : -0.9));
          walk++;
          if (walk % 14 === 0)
            s.sound.pitch(150 + (walk % 28) * 3, 0.04, 0.12, 'triangle');
        }
        if ((go || back) && state === 'open' && lid > 0.8) {
          caught = 44;
          s.bad(x, 100, 'seen!');
        } else if (x > 222) {
          s.good(210, 100, 'token!');
          x = 14;
        }
      },
      bot: () => (state === 'shut' && !(left < 2) ? ['right'] : []),
      draw(p) {
        p.rect(0, 0, PW, PH, '#241c2c');
        for (let y = 0; y < 8; y++)
          for (let i = 0; i < 9; i++)
            p.rect(i * 30 + (y % 2) * 15, y * 15, 28, 1, '#30263a');
        // The eye.
        const [ex, ey] = [120, 48];
        p.ellipse(ex, ey, 62, 38, K);
        p.ellipse(ex, ey, 60, 36, '#6a4a6a');
        p.ellipse(ex, ey, 52, 30, K);
        p.ellipse(
          ex,
          ey,
          50,
          28,
          state === 'open' && caught ? '#ffb0a0' : '#f4ecc8'
        );
        const look = clamp((x - ex) / 110, -1, 1) * 24;
        p.disc(ex + look, ey + 8, 16, '#4a7a24');
        p.disc(ex + look, ey + 8, 14, '#8ac840');
        p.ellipse(ex + look, ey + 8, caught ? 2 : 4, 13, K);
        p.rect(ex + look - 7, ey - 1, 4, 4, '#ffffff');
        // Lids close over it, row by row.
        for (let y = -30; y < 30; y++) {
          const half = 52 * Math.sqrt(Math.max(0, 1 - (y / 30) ** 2));
          if (Math.abs(y) > lid * 29)
            p.rect(
              ex - half,
              ey + y,
              half * 2,
              1,
              y < 0 ? '#8a6a86' : '#7a5a78'
            );
        }
        for (const way of [-1, 1])
          p.rect(
            ex - 50,
            ey + way * lid * 28 - 1,
            100,
            lid < 0.9 ? 2 : 0,
            '#4a304a'
          );
        for (const [i, k] of [
          [24, 22],
          [214, 26],
          [26, 74],
          [216, 74],
        ]) {
          p.disc(i, k, 9, K);
          p.disc(i, k, 8, state === 'open' ? '#f4ecc8' : '#7a5a78');
          if (state === 'open')
            p.disc(i + clamp((x - i) / 60, -1, 1) * 3, k + 3, 3, K);
          else p.rect(i - 6, k, 12, 1, '#4a304a');
        }
        p.rect(0, 122, PW, 18, '#3a3044');
        p.rect(0, 122, PW, 2, '#6a5a78');
        p.box(222, 96, 16, 26, '#4a7a24', K, '#8ac840');
        p.text(';', 230, 102, CREAM, { align: 'center' });
        // A small robot on tiptoe.
        const moving = !caught && walk % 14 < 7 ? 1 : 0;
        p.at(x, 122 - moving, () => {
          p.rect(-5, -5 + moving, 3, 5, '#8d93a6');
          p.rect(2, -5 + (1 - moving), 3, 4 + moving, '#8d93a6');
          p.box(-6, -14, 12, 10, '#5fb0a8', K, '#a0e8dc');
          p.box(-6, -24, 12, 10, '#c4c9d4', K, '#ffffff');
          p.box(-7, -28, 14, 5, '#ffc93d', K, '#fff0a8');
          const e = back ? -4 : 0;
          p.rect(e, -20, 2, 3, caught ? '#ff5a4a' : K);
          p.rect(e + 3, -20, 2, 3, caught ? '#ff5a4a' : K);
          if (caught) p.text('!', 0, -44, '#ff7a6a', { align: 'center' });
        });
      },
    };
  },
};

/* MoonQwake: put the sensors down where it shakes. */
const lander: Rules = {
  title: 'Touchdown',
  how: ['Land softly on the lit pad.', '↑ or space thrusts, ← → steers'],
  goal: 5,
  lives: 3,
  start: (s) => {
    const N = 25;
    let ground: number[] = [];
    let pad = 0;
    let ship = { x: 40, y: 14, vx: 0.4, vy: 0 };
    let fire = [false, 0] as [boolean, number];
    let quake = 0;
    let rest = 0;
    let boom: { x: number; y: number; vx: number; vy: number }[] = [];
    const shape = () => {
      ground = Array.from({ length: N }, () => s.int(94, 124));
      pad = s.int(3, N - 6);
      for (let i = 0; i < 4; i++) ground[pad + i] = ground[pad];
    };
    const fresh = () => {
      const side = pad > N / 2 ? 24 : PW - 24;
      ship = { x: side, y: 14, vx: side < 120 ? 0.4 : -0.4, vy: 0 };
      boom = [];
    };
    shape();
    fresh();
    const at = (x: number) => {
      const u = clamp(x / 10, 0, N - 1.001);
      const i = Math.floor(u);
      return ground[i] + (ground[i + 1] - ground[i]) * (u - i);
    };
    const [left, right] = [() => pad * 10, () => (pad + 3) * 10];
    return {
      step({ held }) {
        if (quake) quake--;
        for (const bit of boom) {
          bit.x += bit.vx;
          bit.y += bit.vy;
          bit.vy += 0.02;
        }
        if (rest) {
          if (--rest) return;
          if (!boom.length) shape();
          fresh();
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
        if (ship.y + 8 < floor) return;
        ship.y = floor - 8;
        const on = ship.x - 5 > left() && ship.x + 5 < right();
        if (on && ship.vy < 0.62 && Math.abs(ship.vx) < 0.55) {
          rest = 60;
          quake = 60;
          s.sound.boom();
          s.good(ship.x, ship.y - 8, 'soft');
        } else {
          rest = 50;
          boom = Array.from({ length: 16 }, () => ({
            x: ship.x,
            y: ship.y,
            vx: (s.random() - 0.5) * 2.4,
            vy: -s.random() * 1.6,
          }));
          s.bad(ship.x, ship.y - 8, on ? 'too fast' : 'off the pad');
        }
        fire = [false, 0];
      },
      bot() {
        if (rest) return [];
        const keys: Key[] = [];
        const to = (left() + right()) / 2;
        const want = clamp((to - ship.x) * 0.022, -0.75, 0.75);
        if (Math.abs(want - ship.vx) > 0.05)
          keys.push(want > ship.vx ? 'right' : 'left');
        const near = Math.abs(to - ship.x) < 8;
        // Stays high until it is above the pad.
        const fall = near
          ? clamp((ground[pad] - ship.y - 8) * 0.013, 0.22, 0.6)
          : clamp((44 - ship.y) * 0.02, -0.4, 0.4);
        if (ship.vy > fall) keys.push('up');
        return keys;
      },
      draw(p) {
        p.rect(0, 0, PW, PH, '#0a0a18');
        for (let i = 0; i < 50; i++)
          p.rect(
            hash(i, 1) * PW,
            hash(i, 2) * 90,
            1,
            1,
            i % 4 ? '#5d6590' : '#ffffff'
          );
        p.disc(196, 26, 15, '#2a6ac8');
        p.disc(190, 22, 6, '#5ea83e');
        p.disc(203, 32, 5, '#5ea83e');
        const jolt = quake ? Math.sin(quake * 1.9) * (quake / 24) : 0;
        p.at(jolt, 0, () => {
          for (let x = -4; x < PW + 4; x++) {
            const y = Math.round(at(x));
            p.rect(x, y, 1, PH - y, '#6a7080');
            p.rect(x, y, 1, 2, '#c4c9d4');
            if (hash(x, 7) > 0.8)
              p.rect(x, y + 5 + hash(x, 8) * 22, 2, 2, '#565b6a');
          }
          const y = ground[pad];
          p.box(left(), y - 1, 31, 4, '#ffc93d', K);
          for (const x of [left() + 1, right() - 2]) {
            p.rect(x, y - 9, 1, 8, '#8d93a6');
            p.rect(x - 1, y - 11, 3, 3, s.t % 30 < 15 ? '#ff6a5c' : '#7a3a3a');
          }
        });
        for (const { x, y } of boom) p.rect(x - 1, y - 1, 3, 3, '#ffb04a');
        if (!boom.length) {
          const { x, y } = ship;
          if (fire[0])
            p.poly(
              [
                [x - 3, y + 4],
                [x + 3, y + 4],
                [x, y + 11 + (s.t % 3) * 2],
              ],
              '#ffb04a'
            );
          if (fire[1]) p.rect(x - fire[1] * 9 - 2, y - 1, 4, 2, '#ffe08a');
          p.line(x - 4, y + 2, x - 7, y + 7, '#c4c9d4');
          p.line(x + 4, y + 2, x + 7, y + 7, '#c4c9d4');
          p.box(x - 6, y - 5, 12, 9, '#d8b04a', K, '#fff0a8');
          p.disc(x, y - 5, 4, K);
          p.disc(x, y - 5, 3, '#8fe0ff');
        }
        const v = ship.vy;
        p.text(
          v < 0.62 ? 'soft' : 'too fast',
          6,
          2,
          v < 0.62 ? '#8fe06a' : '#ff7a6a'
        );
      },
    };
  },
};

/* noteboard: play back what the others wrote. */
const PADS = [
  ['left', '#ff6a8a', 262],
  ['up', '#ffe06a', 330],
  ['down', '#7ae08a', 392],
  ['right', '#6ac8ff', 523],
] as const;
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
      [82, 74],
      [120, 44],
      [120, 104],
      [158, 74],
    ];
    const ring = (i: number) => {
      glow[i] = 1;
      s.sound.pitch(PADS[i][2], 0.3, 0.3, 'square');
    };
    const pace = () => Math.max(17, 32 - s.score * 2);
    return {
      step({ hit, click, mouse }) {
        glow.forEach((g, i) => (glow[i] = Math.max(0, g - 0.045)));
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
        if (i >= 0) ring(i);
        const again = (after: number) => {
          mine = false;
          at = 0;
          wait = after;
        };
        if (i !== tune[at]) {
          s.bad(120, 74, i < 0 ? 'too slow' : 'wrong note');
          again(55);
        } else if (++at === tune.length) {
          s.good(120, 74, 'yes');
          tune = [...tune, s.int(0, 3)];
          again(50);
        }
      },
      bot: () => (mine && slow > 11 ? [PADS[tune[at]][0]] : []),
      draw(p) {
        p.rect(0, 0, PW, PH, '#1a1230');
        for (let i = 0; i < 5; i++) p.rect(0, 20 + i * 24, PW, 1, '#2c2048');
        for (let i = 0; i < 6; i++) {
          const x = ((i * 47 + s.t * 0.3) % 280) - 20;
          p.text(
            i % 2 ? '♪' : '♫',
            x,
            14 + ((i * 37) % 100) + Math.sin(s.t / 20 + i) * 4,
            '#3a2c5e'
          );
        }
        p.disc(120, 74, 62, K);
        p.disc(120, 74, 60, '#2a2048');
        spots.forEach(([x, y], i) => {
          const c = PADS[i][1];
          const r = 19 + glow[i] * 3;
          p.disc(x, y, r + 1, K);
          p.disc(x, y, r, c);
          p.g.save();
          p.g.globalAlpha = 0.55 * (1 - glow[i]);
          p.disc(x, y, r, K);
          p.g.restore();
          p.disc(x - 6, y - 7, 3, 'rgba(255,255,255,0.5)');
          p.text('←↑↓→'[i], x, y - 7, glow[i] > 0.4 ? '#ffffff' : K, {
            align: 'center',
          });
        });
        p.text(
          mine ? 'your turn' : 'listen',
          120,
          0,
          mine ? '#8fe06a' : '#ffb04a',
          { align: 'center' }
        );
        tune.forEach((n, i) => {
          const x = 120 - tune.length * 5 + i * 10;
          const known = mine && i < at;
          p.box(
            x,
            126 + (known ? 0 : 0),
            8,
            8,
            known ? PADS[n][1] : '#2a2048',
            K
          );
        });
      },
    };
  },
};

/* StatPixel: the floor goes, like in the server's own games. */
const floor: Rules = {
  title: 'Falling floor',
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
    const HEAL = 300;
    const id = (x: number, y: number) => y * C + x;
    const hole = (x: number, y: number) =>
      x < 0 || y < 0 || x >= C || y >= R || (gone.get(id(x, y)) ?? 0) > 0;
    const place = () => {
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
    return {
      step({ hit, click, mouse }) {
        for (const [i, t] of gone) {
          if (t > 1) gone.set(i, t - 1);
          else gone.delete(i);
        }
        if (dead) {
          if (--dead) return;
          gone.clear();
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
        from = { ...me };
        // Straight back would only be into the hole.
        if (want[0] !== -way[0] || want[1] !== -way[1]) way = want;
        me = { x: me.x + way[0], y: me.y + way[1] };
        if (hole(me.x, me.y)) {
          dead = 45;
          s.bad(
            clamp(me.x * Z + 8, 20, PW - 20),
            clamp(me.y * Z, 20, 120),
            'fell'
          );
        } else if (me.x === gem.x && me.y === gem.y) {
          s.good(me.x * Z + 8, me.y * Z);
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
      draw(p) {
        p.rect(0, 0, PW, PH, '#1c1420');
        for (let i = 0; i < 12; i++)
          p.rect(
            i * 21,
            130 + Math.sin(s.t / 16 + i) * 3,
            21,
            14,
            i % 2 ? '#e0602c' : '#f08a3c'
          );
        for (let y = 0; y < R; y++)
          for (let x = 0; x < C; x++) {
            const t = gone.get(id(x, y)) ?? 0;
            const full = HEAL - 110;
            const drop = t ? (full - t) / 18 : 0;
            const size = t ? (t < 20 ? 1 - t / 20 : Math.max(0, 1 - drop)) : 1;
            if (size <= 0.05) continue;
            const w = (Z - 1) * size;
            const [px, py] = [x * Z + (Z - w) / 2, y * Z + 2 + (Z - w) / 2];
            p.rect(px, py + 2, w, w, '#6a3a24');
            p.rect(px, py, w, w, (x + y) % 2 ? '#d8b070' : '#e8c888');
            if (size === 1) p.rect(px, py, w, 1, '#fff0c0');
          }
        const bob = Math.sin(s.t / 9) * 1.5;
        const [gx, gy] = [gem.x * Z + 7.5, gem.y * Z + 7 + bob];
        p.poly(
          [
            [gx, gy - 7],
            [gx + 5, gy],
            [gx, gy + 7],
            [gx - 5, gy],
          ],
          K
        );
        p.poly(
          [
            [gx, gy - 5],
            [gx + 4, gy],
            [gx, gy + 5],
            [gx - 4, gy],
          ],
          '#3ad870'
        );
        p.poly(
          [
            [gx, gy - 5],
            [gx, gy + 1],
            [gx - 3, gy],
          ],
          '#c0ffd0'
        );
        const [x, y] = [
          (from.x + (me.x - from.x) * Math.min(1, u)) * Z + 7.5,
          (from.y + (me.y - from.y) * Math.min(1, u)) * Z + 8,
        ];
        const size = dead ? dead / 45 : 1;
        p.g.save();
        p.g.translate(p.snap(x), p.snap(y));
        p.g.scale(size, size);
        p.box(-6, -12, 12, 10, '#d8a078', K);
        p.rect(-5, -11, 10, 3, '#6a3a24');
        p.rect(-3 + way[0] * 2, -7, 2, 2, K);
        p.rect(2 + way[0] * 2, -7, 2, 2, K);
        p.box(-5, -3, 10, 7, '#3c7ad8', K);
        p.rect(-4 + (s.t % 12 < 6 ? 0 : 5), 3, 3, 3, '#3a4a8a');
        p.g.restore();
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
    let letters: { c: string; used: number; x: number }[] = [];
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
      }));
      made = '';
      at = 0;
      time = 0;
    };
    next();
    const limit = () => 780 - s.score * 50;
    const free = (from: number, way: number) => {
      for (let i = 1; i <= letters.length; i++) {
        const k = (from + way * i + letters.length * i) % letters.length;
        if (letters[k].used < 0) return k;
      }
      return from;
    };
    const take = () => {
      const letter = letters[at];
      if (letter.used >= 0) return;
      if (letter.c !== word()[made.length]) {
        time += 70;
        s.sound.bounce();
        s.pop(letter.x + 12, 84, 'not yet', '#ff9a8a');
        return;
      }
      letter.used = made.length;
      made += letter.c;
      s.sound.clink();
      if (made === word()) {
        rest = 45;
        s.good(120, 30, 'claimed');
      } else at = free(at, 1);
    };
    return {
      step({ hit, click, mouse }) {
        if (rest) {
          if (--rest) return;
          n++;
          return next();
        }
        if (++time > limit()) {
          rest = 45;
          return s.bad(120, 30, 'taken');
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
        p.rect(0, 0, PW, PH, '#3c261a');
        for (let y = 0; y < 2; y++) {
          for (let i = 0; i < 24; i++) {
            const h = 14 + hash(i, y) * 10;
            p.rect(
              i * 10 + 1,
              26 + y * 32 - h + (y ? 60 : 0),
              8,
              h,
              ['#8a3a3a', '#3a5a8a', '#5a8a4a', '#a87a3a'][
                Math.floor(hash(i, y, 3) * 4)
              ]
            );
          }
          p.rect(0, 26 + y * 92, PW, 4, '#6e4a36');
        }
        const long = word().length;
        const x0 = 120 - long * 14;
        p.box(x0 - 6, 34, long * 28 + 10, 32, '#6e4a36', K, '#c09a6c');
        for (let i = 0; i < long; i++)
          p.box(x0 + i * 28, 38, 26, 24, '#1c1622', K, '#4a3f58');
        const tile = (
          x: number,
          y: number,
          c: string,
          on: boolean,
          ok = false
        ) => {
          p.box(
            x,
            y,
            26,
            24,
            ok ? '#8fe06a' : CREAM,
            on ? '#c83a34' : K,
            '#ffffff',
            '#c8b89a'
          );
          p.head(c, x + 13.5, y + 7, '#3a2a2a', { align: 'center' });
        };
        letters.forEach(({ c, used, x }, i) => {
          if (used >= 0) tile(x0 + used * 28, 38, c, false, rest > 0);
          else
            tile(x, 78 + (i === at ? -3 + Math.sin(s.t / 7) : 0), c, i === at);
        });
        // The first letter as a hint once it takes long.
        if (time > limit() * 0.35 && !made && !rest)
          p.head(word()[0], x0 + 13.5, 45, '#6a5a78', { align: 'center' });
        bar(p, 1 - time / limit(), 126);
      },
    };
  },
};

/* baerscript: over the numbers, down to one. */
const run: Rules = {
  title: 'Down to one',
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
    }
    let posts: Post[] = [{ x: 0, w: 110, v: value, h: height(value) }];
    let me = { x: 24, y: 0, vy: 0, ground: true, hold: 0 };
    let cam = 0;
    let on = posts[0];
    let rest = 0;
    let turn = 0;
    let asked = 0;
    let late = 0;
    const speed = () => 1.35 + s.score * 0.018;
    const grow = () => {
      while (posts[posts.length - 1].x < cam + PW + 80) {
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
        });
      }
      posts = posts.filter(({ x, w }) => x + w > cam - 40);
    };
    grow();
    me.y = -on.h;
    return {
      step({ held, hit, click }) {
        grow();
        if (rest) {
          if (--rest) return;
          const next = posts.find(({ x }) => x > me.x - 10) ?? posts[0];
          on = next;
          me = { x: next.x + 6, y: -next.h, vy: 0, ground: true, hold: 0 };
        }
        const v = speed();
        me.x += v;
        cam += (me.x - 56 - cam) * 0.12;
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
        turn += 0.16;
        if (me.hold && (held.has('go') || held.has('up'))) me.hold--;
        else me.hold = 0;
        me.vy += me.hold ? 0.05 : 0.17;
        const was = me.y;
        me.y += me.vy;
        if (under && me.vy > 0 && was <= -under.h + 3 && me.y >= -under.h) {
          me.y = -under.h;
          me.vy = 0;
          me.ground = true;
          turn = 0;
          if (under !== on) {
            on = under;
            s.good(me.x - cam, 126 + me.y - 14, under.v === 1 ? 'one!' : '+1');
          }
        } else if (me.y > 20) {
          rest = 36;
          s.bad(60, 90, 'fell');
        }
      },
      bot() {
        if (me.ground) return me.x > on.x + on.w - speed() * 2 ? ['go'] : [];
        const next = posts.find(({ x }) => x > on.x);
        return next && me.x < next.x - 2 ? ['go'] : me.hold > 6 ? ['go'] : [];
      },
      draw(p) {
        p.rect(0, 0, PW, PH, '#f0b060');
        p.rect(0, 0, PW, 40, '#f4c47c');
        p.disc(190, 40, 20, '#fff0c0');
        for (let i = 0; i < 4; i++) {
          const x = ((((i * 90 - cam * 0.25) % 360) + 360) % 360) - 60;
          p.poly(
            [
              [x - 50, 126],
              [x, 62 + (i % 2) * 14],
              [x + 50, 126],
            ],
            '#d89048'
          );
          p.poly(
            [
              [x, 62 + (i % 2) * 14],
              [x + 50, 126],
              [x + 10, 126],
            ],
            '#c07a3a'
          );
        }
        p.rect(0, 126, PW, 14, '#a86a30');
        for (const { x, w, v, h } of posts) {
          const [px, py] = [x - cam, 126 - h];
          p.box(px + 3, py + 8, w - 6, h + 10, '#c8a862', K, '#f0d898');
          for (let k = 8; k < w - 10; k += 7)
            p.rect(px + k, py + 13, 2, h, '#a88848');
          p.box(px, py, w, 13, '#e0c078', K, '#fff0c0', '#a88848');
          p.text(String(v), px + w / 2, py, '#5a3c14', { align: 'center' });
        }
        if (rest) return;
        p.g.save();
        p.g.translate(p.snap(me.x - cam), p.snap(126 + me.y - 5));
        p.g.rotate(turn);
        p.ellipse(0, 0, 8, 6, K);
        p.ellipse(0, 0, 7, 5, '#2a9a9c');
        p.rect(-5, -3, 5, 2, '#a0f0e8');
        p.disc(6, 0, 3, '#143c48');
        p.rect(7, -2, 1, 1, '#ffd35c');
        for (let i = 0; i < 3; i++)
          p.rect(-5 + i * 4, 4 + (((s.t >> 2) + i) % 2), 2, 2, K);
        p.g.restore();
      },
    };
  },
};

/* stock-predict: the dots are what the model thinks. */
const trade: Rules = {
  title: 'Buy low, sell high',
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
    // One tick is a third of a step.
    const now = () => s.t / 3;
    const flip = () => {
      const at = price(now());
      if (bought === undefined) {
        bought = at;
        s.sound.clink();
        s.pop(150, 128 - at, 'buy', CREAM);
      } else {
        const won = Math.round(at - bought);
        cash += won;
        s.score = Math.max(0, cash);
        bought = undefined;
        if (won > 0) s.sound.commit();
        else s.sound.bounce();
        s.pop(
          150,
          128 - at,
          `${won >= 0 ? '+' : ''}${won}`,
          won > 0 ? '#8fe06a' : '#ff7a6a'
        );
        if (cash >= s.goal) s.end(true);
      }
      since = 0;
    };
    return {
      step({ hit, click }) {
        since++;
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
        p.rect(0, 0, PW, PH, '#0c1a14');
        const off = (s.t / 3) % 20;
        for (let i = 0; i < 13; i++) p.rect(i * 20 - off, 0, 1, PH, '#16301f');
        for (let i = 0; i < 7; i++) p.rect(0, i * 20, PW, 1, '#16301f');
        const X = 150;
        const Y = (k: number) => 128 - price(k);
        const t = now();
        for (let k = -75; k < 0; k += 3) {
          const from = Math.floor((t + k) / 3) * 3;
          const x = X + (from - t) * 2;
          const [u, v] = [Y(from), Y(from + 3)];
          const c = v < u ? '#5ee08a' : '#ff6a5c';
          p.rect(x + 2, Math.min(u, v) - 3, 1, Math.abs(u - v) + 6, c);
          p.rect(x, Math.min(u, v), 5, Math.max(1, Math.abs(u - v)), c);
        }
        p.rect(X + 5, 0, PW - X - 5, PH, '#0c1a14');
        // The model is good for a while, then less and less.
        for (let i = 1; i < 14; i++) {
          const wobble = Math.sin(Math.floor(t / 20) * 9.7 + i / 4) * i * 1.1;
          if ((i + Math.floor(t)) % 2)
            p.rect(X + 5 + i * 6, Y(t + i * 1.6) + wobble, 3, 2, '#ffe08a');
        }
        const y = Y(t);
        p.disc(X + 4, y, 4, K);
        p.disc(X + 4, y, 3, '#fff4dc');
        if (bought !== undefined) {
          const by = 128 - bought;
          const up = by - y;
          for (let x = 0; x < PW; x += 8) p.rect(x, by, 5, 1, '#6ac8ff');
          p.text(
            `${up >= 0 ? '+' : ''}${Math.round(up)}`,
            X + 14,
            y - 18,
            up >= 0 ? '#8fe06a' : '#ff7a6a',
            { outline: K }
          );
        }
        p.text(
          bought === undefined ? 'space: buy' : 'space: sell',
          6,
          2,
          bought === undefined ? '#8fe06a' : '#ffb04a'
        );
        p.text(`$${cash}`, PW - 6, 2, '#ffe08a', { align: 'right' });
        bar(p, 1 - s.t / LIMIT, 132);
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
