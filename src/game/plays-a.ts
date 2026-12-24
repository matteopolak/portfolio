/* Minigames for the jobs and half of the projects. */
import {
  arrow,
  art,
  CREAM,
  ease,
  figure,
  inside,
  K,
  panel,
  span,
  ticker,
} from './parts.ts';
import { hash, type Pen } from './pix.ts';
import {
  board,
  drawCannon,
  drawTarget,
  gantry,
  magnet,
  housings,
  posts,
} from './props.ts';
import { SALVOS, salvoAngle } from './party.ts';
import { PH, PW, type Key, type Rules, type View } from './play.ts';
import { songs } from './songs.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

const paper = (p: Pen, x: number, y: number, w: number, h: number) => {
  p.box(x, y, w, h, CREAM, K, '#ffffff', '#c8b89a');
};
const bar = (p: Pen, u: number, y = 4, x = 40, w = PW - 80) => {
  p.box(x, y, w, 6, '#241d33', K);
  p.rect(
    x + 1,
    y + 1,
    (w - 2) * clamp(u, 0, 1),
    4,
    u < 0.3 ? '#ff6a5c' : '#ffc93d'
  );
};

/** The tick on which the stamp hits the paper, and how far off the middle. */
const HIT = 11;
const MARK = 34;
/** Of the two stamps: the ink, and the paint in its shades. */
const INK = [
  ['#c83a34', '#ff9a90', '#7a1c20'],
  ['#2f9a4a', '#9af0a0', '#1c5a30'],
] as const;
/** A rubber stamp: a turned wooden handle, a painted block, wet rubber. */
const stamps = INK.map(([ink, light, dark]) =>
  art(46, 46, 23, 45, (p) => {
    // The knob, and a neck that widens into the block.
    p.disc(23, 9, 9, K);
    p.disc(23, 9, 8, '#8a5432');
    p.disc(22, 8, 6, '#b07040');
    p.ellipse(20, 5, 3, 2, '#e8b080');
    const neck = [4, 3, 3, 3, 4, 5, 7, 10];
    neck.forEach((half, i) => {
      p.rect(23 - half - 1, 16 + i, half * 2 + 2, 1, K);
      p.rect(23 - half, 16 + i, half * 2, 1, '#8a5432');
      p.rect(23 - half + 1, 16 + i, Math.max(1, half - 1), 1, '#b07040');
    });
    p.box(17, 17, 12, 4, '#d9a040', K, '#ffe08a', '#a87020');
    p.round(3, 23, 40, 18, 3, K);
    p.round(4, 24, 38, 16, 2, dark);
    p.round(4, 24, 38, 14, 2, ink);
    p.rect(6, 24, 34, 1, light);
    // The rubber, with ink on it.
    p.rect(5, 40, 36, 5, K);
    p.rect(6, 41, 34, 3, '#4a2430');
    p.rect(6, 43, 34, 1, light);
  })
);
/** What it leaves: a frame and a word, not quite straight or even. */
const mark = (p: Pen, x: number, y: number, way: number) => {
  const [ink] = INK[way < 0 ? 0 : 1];
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(way * -0.07);
  p.rect(-18, -8, 36, 2, ink);
  p.rect(-18, 6, 36, 2, ink);
  p.rect(-18, -8, 2, 16, ink);
  p.rect(16, -8, 2, 16, ink);
  p.text(way < 0 ? 'fail' : 'pass', 0, -7, ink, { align: 'center' });
  for (let i = 0; i < 16; i++)
    p.rect(-17 + hash(i, 2) * 34, -8 + hash(i, 3) * 15, 1, 1, CREAM);
  p.g.restore();
};

/* Microsoft AI: is the model's answer right? */
export const judge: Rules = {
  title: 'Be the judge',
  stand: 120,
  how: ['A model answers. Is it right?', '← fail     pass →'],
  goal: 12,
  lives: 3,
  start: (s) => {
    let slide = 0;
    let time = 0;
    let gone = 0;
    let said = 0;
    let sum = { text: '', right: true };
    const next = () => {
      const [a, b] = [s.int(3, 12), s.int(2, 9)];
      const right = s.random() < 0.5;
      const kind = s.int(0, 2);
      const real = kind === 0 ? a + b : kind === 1 ? a * b : a * 2 - b;
      const off = s.pick([-10, -2, -1, 1, 2, 10]);
      const shown = right ? real : real + off;
      sum = {
        text: `${kind === 2 ? `${a} x 2 - ${b}` : `${a} ${kind ? 'x' : '+'} ${b}`} = ${shown}`,
        right,
      };
      slide = 0;
      time = 0;
      gone = 0;
    };
    next();
    const limit = () => 230 - s.score * 9;
    const say = (pass: boolean) => {
      said = pass ? 1 : -1;
      gone = 1;
    };
    return {
      step({ hit, click, mouse }) {
        slide = Math.min(1, slide + 0.07);
        if (gone) {
          gone++;
          if (gone === HIT && said) {
            s.sound.dig();
            s.sound.boom();
            s.thud(12);
            if (said > 0 === sum.right) s.good(PW / 2, 32);
            else s.bad(PW / 2, 32, sum.right ? 'was right' : 'was wrong');
          }
          if (gone > 39) next();
          return;
        }
        if (++time > limit()) {
          said = 0;
          gone = 1;
          return s.bad(PW / 2, 32, 'too slow');
        }
        if (slide < 0.7) return;
        if (hit.has('left') || (click && mouse && mouse.x < PW / 2)) say(false);
        else if (hit.has('right') || (click && mouse)) say(true);
      },
      bot: () => (gone || time < 34 ? [] : [sum.right ? 'right' : 'left']),
      draw(p) {
        gantry(p);
        posts(p, [14, PW - 22], 110);
        p.box(0, 98, PW, 12, '#3a3248', K, '#8d93a6');
        for (let i = 0; i < 13; i++)
          p.rect(
            ((i * 20 + slide * 40) % (PW + 20)) - 10,
            103,
            8,
            2,
            '#8d93a6'
          );
        // Only once the stamp is off it does the paper leave.
        const out = ease((gone - 25) / 14);
        const x = -80 + ease(slide) * (PW / 2 + 80) + out * (said || 1) * 190;
        // The blow presses it down, and it springs back.
        const hit = said ? Math.max(0, 1 - (gone - HIT) / 12) : 0;
        const dip = gone >= HIT ? Math.cos((gone - HIT) * 0.9) * hit * 3 : 0;
        p.at(x, dip, () => {
          paper(p, -60, 38, 120, 60);
          // A corner folded over, and lines to write on.
          for (let i = 0; i < 9; i++) {
            p.rect(50 + i, 38, 1, 9 - i, '#c8b89a');
            p.rect(50, 38 + i, 9 - i, 1, i ? '#e8d8b8' : K);
          }
          p.rect(-50, 74, 100, 1, '#c8d8e8');
          p.text('answer', -54, 40, '#a89a90');
          p.head(sum.text, 0, 58, '#3a2a3a', { align: 'center' });
          if (gone >= HIT && said) mark(p, said * MARK, 86, said);
        });
        // Two stamps hang at the sides. One goes over its mark, up, and down.
        for (const way of [-1, 1]) {
          const mine = gone && said === way;
          const over = mine ? ease(gone / 6) - ease((gone - 24) / 10) : 0;
          const lift = mine ? span(gone, 0, 6) - span(gone, 7, HIT) : 0;
          const fall = mine
            ? Math.max(0, Math.min(1, (gone - 7) / (HIT - 7))) ** 2 -
              ease((gone - 18) / 8)
            : 0;
          const sway = mine ? 0 : Math.sin(s.t / 22 + way) * 1.2;
          const sx = PW / 2 + way * (96 - over * (96 - MARK));
          const foot = 56 + sway - lift * 9 + fall * 40;
          const flat = mine && gone >= HIT ? hit * (gone < 18 ? 1 : 0) : 0;
          // The rod it slides on, out of a trolley on the beam.
          p.box(sx - 3, 2, 6, foot - 38, '#8d93a6', K);
          p.rect(sx - 1, 3, 1, foot - 40, '#d7dbe6');
          panel(
            p,
            sx - 12,
            -4,
            24,
            10,
            ['#2c3040', '#4a5064', '#8d93a6'],
            false
          );
          p.g.save();
          p.g.translate(p.snap(sx), p.snap(foot));
          p.g.scale(1 + flat * 0.12, 1 - flat * 0.16);
          stamps[way < 0 ? 0 : 1](p, 0, 0);
          p.text(way < 0 ? '← fail' : 'pass →', 0, -17, CREAM, {
            align: 'center',
          });
          p.g.restore();
        }
        // Ink and dust fly out from under it.
        const after = gone - HIT;
        if (said && after >= 0 && after < 18)
          for (let i = 0; i < 14; i++) {
            const side = i % 2 ? 1 : -1;
            const far = after * (0.8 + hash(i, 4) * 1.6);
            p.rect(
              PW / 2 + said * MARK + side * (18 + far),
              92 - after * (0.6 + hash(i, 6) * 1.8) + after * after * 0.13,
              i % 3 ? 2 : 3,
              2,
              i % 3 ? INK[said < 0 ? 0 : 1][0] : '#d8ccb8'
            );
          }
        housings(p, 30);
        bar(p, 1 - time / limit(), 101);
      },
    };
  },
};

/* Shopify: a magnet that picks what was ordered off a belt. */
const goods = {
  shirt: figure(
    [
      'bb...bb',
      'bbbbbbb',
      'bbbbbbb',
      '.bbbbb.',
      '.bbbbb.',
      '.bbbbb.',
      '.bbbbb.',
    ],
    { b: '#6ab0ff' }
  ),
  mug: figure(
    [
      'wwwww..',
      'wwwwwww',
      'wrrrw.w',
      'wrrrw.w',
      'wrrrwww',
      'wwwww..',
      'wwwww..',
    ],
    { w: '#fff4dc', r: '#e0503c' }
  ),
  shoe: figure(
    ['ggg....', 'gggg...', 'ggggg..', 'ggggggg', 'ggggggg', 'wwwwwww'],
    { g: '#5ec26a', w: '#ffffff' }
  ),
  hat: figure(['..yyy..', '.yyyyy.', '.yyyyy.', '.kkkkk.', 'yyyyyyy'], {
    y: '#ffc93d',
    k: '#6b4128',
  }),
};
type Good = keyof typeof goods;
export const claw: Rules = {
  title: 'Pick and pack',
  stand: 206,
  how: ['← → to move, space to lift.', 'Drop it in the pack box'],
  goal: 6,
  lives: 3,
  start: (s) => {
    const kinds = Object.keys(goods) as Good[];
    const HIGH = 14;
    const LOW = 71;
    /** From the magnet down to the bottom of a crate in it. */
    const HANG = 37;
    const PACK = 214;
    let want = s.pick(kinds);
    let belt: { x: number; kind: Good; bounce: number }[] = [];
    for (let i = 0; i < 6; i++)
      belt.push({ x: 60 + i * 44, kind: s.pick(kinds), bounce: 0 });
    /** The trolley, and the magnet on its cable; `on` is its current. */
    const arm = { x: 90, vx: 0, y: HIGH, turn: 0, spin: 0, on: 0 };
    let state: 'move' | 'down' | 'shut' | 'up' = 'move';
    let wait = 0;
    let got: { kind: Good; dx: number } | undefined;
    /** Let go of: on its way into the box, or back to the belt. */
    let loose:
      | {
          x: number;
          y: number;
          vx: number;
          vy: number;
          kind: Good;
          off: number;
        }
      | undefined;
    // The order that was there before turns over to the new one.
    let old = want;
    let turn = 0;
    let thump = 0;
    let aim: number | undefined;
    let seen: number | undefined;
    const speed = () => 0.6 + s.score * 0.06;
    const FALL = 24;
    const packed = (kind: Good) => {
      thump = 12;
      s.sound.bounce();
      if (kind !== want) return s.bad(PACK, 44, 'wrong one');
      s.good(PACK, 44);
      old = want;
      turn = 16;
      want = s.pick(kinds.filter((each) => each !== want));
    };
    const land = (it: NonNullable<typeof loose>) => {
      it.vy += 0.32;
      it.y += it.vy;
      it.x += it.vx;
      it.off += it.off ? 0.12 : 0;
      if (it.off) {
        if (it.y > PH + 40) loose = undefined;
        return;
      }
      if (Math.abs(it.x - PACK) < 15) {
        // Into the box, whose front hides it.
        it.x += (PACK - it.x) * 0.3;
        it.vx = 0;
        if (it.y < 84) return;
        loose = undefined;
        return packed(it.kind);
      }
      if (it.y < 108) return;
      s.sound.clink();
      if (belt.every(({ x }) => Math.abs(x - it.x) > 26)) {
        belt.push({ x: it.x, kind: it.kind, bounce: 8 });
        loose = undefined;
        return;
      }
      // No room there: it topples off the belt.
      it.off = 0.01;
      it.vy = -2;
      it.vx = 0.8;
    };
    return {
      step({ held, hit, click, mouse }) {
        if (turn) turn--;
        if (thump) thump--;
        for (const item of belt) {
          item.x -= speed();
          if (item.bounce) item.bounce--;
        }
        belt = belt.filter(({ x }) => x > -30);
        const last = Math.max(0, ...belt.map(({ x }) => x));
        if (last < PW + 10) {
          // What is wanted comes by often enough.
          const due = !belt.some(({ x, kind }) => x > 130 && kind === want);
          belt.push({
            x: Math.max(last + 44, PW + 20),
            kind: due && s.random() < 0.6 ? want : s.pick(kinds),
            bounce: 0,
          });
        }
        if (loose) land(loose);

        // The trolley goes by keys, or to where the pointer moves.
        const way = Number(held.has('right')) - Number(held.has('left'));
        if (way) aim = undefined;
        else if (mouse && mouse.x !== seen) aim = mouse.x;
        seen = mouse?.x;
        const was = arm.vx;
        let push = way * 0.24;
        if (!way && aim !== undefined)
          push = clamp((aim - arm.x) * 0.02 - arm.vx * 0.2, -0.24, 0.24);
        if (state !== 'move') push = 0;
        arm.vx = clamp(arm.vx + push, -2.7, 2.7);
        if (!push || state !== 'move') arm.vx *= state === 'move' ? 0.84 : 0.6;
        const x = clamp(arm.x + arm.vx, 22, PACK);
        if (x !== arm.x + arm.vx) arm.vx = 0;
        arm.x = x;
        // It hangs, so it swings: against every push, and longer when low.
        arm.spin += (arm.vx - was) * 0.034 - arm.turn * 0.022;
        arm.spin *= state === 'move' ? 0.95 : 0.86;
        arm.turn = clamp(arm.turn + arm.spin, -0.32, 0.32);

        const go = hit.has('go') || hit.has('down') || click;
        if (state === 'move' && go) {
          if (got) {
            // Lets go of it, right where it hangs.
            loose = {
              x: arm.x - Math.sin(arm.turn) * 26 + got.dx,
              y: arm.y + HANG,
              vx: arm.vx * 0.5,
              vy: 0,
              kind: got.kind,
              off: 0,
            };
            got = undefined;
            wait = 14;
            s.sound.clink();
          } else if (!wait) {
            state = 'down';
            wait = 0;
            s.sound.swing();
          }
        } else if (state === 'down') {
          wait++;
          arm.y = HIGH + ease(wait / FALL) * (LOW - HIGH);
          if (wait >= FALL) {
            state = 'shut';
            wait = 0;
            const under = belt.findIndex((it) => Math.abs(it.x - arm.x) < 14);
            if (under >= 0) {
              const [it] = belt.splice(under, 1);
              got = { kind: it.kind, dx: it.x - arm.x };
              s.sound.clink();
            }
          }
        } else if (state === 'shut') {
          if (++wait > 9) {
            state = 'up';
            wait = 0;
            if (!got) s.pop(arm.x, 66, 'missed', CREAM);
          }
        } else if (state === 'up') {
          wait++;
          arm.y = LOW - ease(wait / 22) * (LOW - HIGH);
          if (wait >= 22) {
            state = 'move';
            wait = 0;
          }
        }
        if (state === 'move' && wait) wait--;
        arm.on = got || state === 'down' || state === 'shut' ? 1 : 0;
        if (got) got.dx *= 0.8;
      },
      bot() {
        if (state !== 'move' || wait || loose) return [];
        const to = (x: number): Key[] =>
          arm.x < x - 2 ? ['right'] : arm.x > x + 2 ? ['left'] : [];
        const still = Math.abs(arm.vx) < 0.4;
        if (got) {
          if (got.kind === want) return arm.x < PACK - 5 ? ['right'] : ['go'];
          return arm.x > 150 ? ['left'] : still ? ['go'] : [];
        }
        // Where the next good one will be once the magnet is down.
        const spot = belt
          .filter(({ kind }) => kind === want)
          .map(({ x }) => x - speed() * FALL)
          .filter((x) => x > 30 && x < 200)
          .toSorted((a, b) => Math.abs(a - arm.x) - Math.abs(b - arm.x))[0];
        if (spot === undefined) return to(140);
        return Math.abs(spot - arm.x) < 7 && still ? ['go'] : to(spot - 4);
      },
      draw(p) {
        posts(p, [20, 116, PW - 28], 118);
        p.box(0, 108, PW, 12, '#3a3248', K, '#8d93a6');
        const ran = (s.t * speed()) % 20;
        for (let i = 0; i < 13; i++)
          p.rect(PW - ran - i * 20, 110, 10, 2, '#6a6478');
        for (let i = 0; i < 12; i++) {
          p.disc(12 + i * 20, 115, 3, K);
          p.disc(12 + i * 20, 115, 2, '#8d93a6');
          p.rect(11 + i * 20 + ((ran / 5) & 1), 114, 1, 2, K);
        }
        const crate = (x: number, y: number, kind: Good) => {
          p.box(x - 13, y - 24, 26, 24, '#b57a42', K, '#dba566', '#7c4e28');
          p.box(x - 9, y - 21, 18, 17, '#f0dcb8', '#7c4e28');
          p.sprite(goods[kind](), x, y - 8);
        };
        for (const { x, kind, bounce } of belt)
          crate(x, 108 - Math.sin((bounce / 8) * Math.PI) * 4, kind);
        posts(p, [-2, PW - 6], 12);
        housings(p, 78);

        // The pack box, open at the top, held by the housing on the right.
        const ready = got && Math.abs(arm.x - PACK) < 15;
        const shut = Math.sin((thump / 12) * Math.PI) * 2;
        const top = 58 + shut;
        p.box(PACK - 19, top, 38, 6, '#2c2030', K);
        if (loose && !loose.off && Math.abs(loose.x - PACK) < 15) {
          const it = loose;
          inside(p, PACK - 40, -20, 80, top + 24, () =>
            crate(it.x, it.y, it.kind)
          );
        }
        p.box(PACK - 19, top + 4, 38, 20, '#c98f52', K, '#f0c890', '#8a5a34');
        p.rect(PACK - 2, top + 5, 4, 18, '#e8d2a0');
        p.poly(
          [
            [PACK - 19, top + 4],
            [PACK - 25, top + 1],
            [PACK - 25, top + 5],
            [PACK - 19, top + 9],
          ],
          '#a86f3a'
        );
        p.poly(
          [
            [PACK + 19, top + 4],
            [PACK + 25, top + 1],
            [PACK + 25, top + 5],
            [PACK + 19, top + 9],
          ],
          '#a86f3a'
        );
        p.box(PACK - 14, top + 8, 28, 12, '#fff4dc', K);
        p.text('pack', PACK, top + 8, K, { align: 'center' });
        // An arrow shows where to take it.
        if (got && !ready) {
          const y = 40 + Math.round(Math.sin(s.t / 8) * 2);
          p.rect(PACK - 1, y, 3, 6, '#ffc93d');
          for (let i = 0; i < 4; i++)
            p.rect(PACK - 3 + i, y + 6 + i, 7 - i * 2, 1, '#ffc93d');
        }

        // Rail, trolley and cable.
        p.box(-6, 4, PW + 12, 7, '#ffc93d', K, '#fff0a8', '#c8962c');
        for (let i = 0; i < 20; i++) p.rect(i * 13, 6, 5, 3, '#3a3248');
        const { x, y } = arm;
        const hang = y - 8;
        const [gx, gy] = [
          x - Math.sin(arm.turn) * hang,
          8 + Math.cos(arm.turn) * hang,
        ];
        for (const side of [-1, 1])
          p.line(
            x + side,
            10,
            gx + side,
            gy + 1,
            side < 0 ? '#d7dbe6' : '#6a6478'
          );
        p.box(x - 14, 0, 28, 11, '#3a4a5a', K, '#8aa4ba', '#26323e');
        for (const side of [-1, 1]) {
          p.disc(x + side * 8, 2, 3, K);
          p.disc(x + side * 8, 2, 2, '#d7dbe6');
          const roll = x / 3;
          p.rect(
            x + side * 8 + Math.cos(roll) * 1.4 - 0.5,
            1.5 + Math.sin(roll) * 1.4,
            1,
            1,
            K
          );
        }
        p.rect(x - 2, 5, 4, 3, ready ? '#5ec26a' : got ? '#ffc93d' : '#ff6a5a');
        const it = got;
        magnet(
          p,
          gx,
          gy,
          arm.on,
          s.t / 60,
          arm.turn,
          it && (() => crate(it.dx, HANG, it.kind))
        );
        if (loose && (loose.off || Math.abs(loose.x - PACK) >= 15)) {
          const it2 = loose;
          p.at(it2.x, it2.y - 12, () => {
            p.g.rotate(it2.off);
            crate(0, 12, it2.kind);
          });
        }

        for (const dx of [16, 48]) p.rect(dx, 10, 1, 15, '#d7dbe6');
        const wide = Math.abs(Math.cos((turn / 16) * Math.PI));
        paper(p, 33 - 25 * wide, 24, 2 + 48 * wide, 34);
        if (wide > 0.8) p.text('order', 33, 25, '#8a7a6a', { align: 'center' });
        if (wide > 0.4) p.sprite(goods[turn > 8 ? old : want](), 33, 51);
      },
    };
  },
};

/* Solace: turn the pipes until everybody is subscribed. */
const SIDES = [
  [0, -1, 1, 4],
  [1, 0, 2, 8],
  [0, 1, 4, 1],
  [-1, 0, 8, 2],
] as const;
const turned = (mask: number, by: number) => {
  let m = mask;
  for (let i = 0; i < ((by % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};
export const pipes: Rules = {
  title: 'Connect everyone',
  stand: -2,
  how: ['Turn the pipes until the mail', 'gets to all three. space turns one'],
  goal: 3,
  lives: 1,
  start: (s) => {
    const [C, R] = [7, 4];
    const size = 28;
    const [ox, oy] = [22, 14];
    const open = new Array<number>(C * R).fill(0);
    const from = s.int(1, 2);
    const ends = [0, s.int(1, 2), 3];
    // A path for everyone, along what is there where they meet.
    for (const end of ends) {
      let [x, y] = [0, from];
      const step = (n: number) => {
        const [dx, dy, a, b] = SIDES[n];
        open[y * C + x] |= a;
        x += dx;
        y += dy;
        open[y * C + x] |= b;
      };
      const bend = end === from ? C : s.int(2, C - 2);
      while (x < C - 1) {
        if (x === bend) while (y !== end) step(y < end ? 2 : 0);
        step(1);
      }
      while (y !== end) step(y < end ? 2 : 0);
      open[y * C + x] |= 2;
    }
    open[from * C] |= 8;
    const cells = open.map((mask) => {
      const turns = mask && mask !== 15 ? s.int(1, 3) : 0;
      return {
        mask: mask || s.pick([3, 5, 6, 10]),
        turns,
        need: !!mask,
        spin: 0,
      };
    });
    let at = [2, 1];
    let lit = new Set<number>();
    const LIMIT = 90 * 60;
    const flow = () => {
      lit = new Set();
      const mask = (i: number) => turned(cells[i].mask, cells[i].turns);
      const queue = mask(from * C) & 8 ? [from * C] : [];
      while (queue.length) {
        const i = queue.pop() as number;
        if (lit.has(i)) continue;
        lit.add(i);
        for (const [dx, dy, a, b] of SIDES) {
          const [x, y] = [(i % C) + dx, Math.floor(i / C) + dy];
          if (!(mask(i) & a) || x < 0 || y < 0 || x >= C || y >= R) continue;
          if (mask(y * C + x) & b) queue.push(y * C + x);
        }
      }
      s.score = ends.filter(
        (y) => lit.has(y * C + C - 1) && mask(y * C + C - 1) & 2
      ).length;
      if (s.score === 3) {
        s.sound.commit();
        s.end(true);
      }
    };
    flow();
    // Already done by luck: one turn too many.
    if (s.score === 3) cells[from * C].turns++;
    const twist = () => {
      const cell = cells[at[1] * C + at[0]];
      cell.turns++;
      cell.spin = 1;
      s.sound.clink();
      flow();
    };
    let wait = 0;
    /** Where the corners are, on their way to the tile. */
    let mark = [...at];
    const glide = (from: number, to: number) => from + (to - from) * 0.4;
    return {
      step({ hit, click, mouse }) {
        for (const cell of cells) cell.spin *= 0.72;
        mark = [glide(mark[0], at[0]), glide(mark[1], at[1])];
        if (s.t > LIMIT) return s.end(false);
        const way = (hit.has('right') ? 1 : 0) - (hit.has('left') ? 1 : 0);
        const up = (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0);
        at = [(at[0] + way + C) % C, (at[1] + up + R) % R];
        if (click && mouse) {
          const x = Math.floor((mouse.x - ox) / size);
          const y = Math.floor((mouse.y - oy) / size);
          if (x < 0 || y < 0 || x >= C || y >= R) return;
          at = [x, y];
          twist();
        } else if (hit.has('go')) twist();
      },
      bot() {
        if (++wait % 8) return [];
        const next = cells.findIndex(
          ({ mask, turns, need }) => need && turned(mask, turns) !== mask
        );
        if (next < 0) return ['go'];
        const [x, y] = [next % C, Math.floor(next / C)];
        if (x !== at[0]) return [x > at[0] ? 'right' : 'left'];
        if (y !== at[1]) return [y > at[1] ? 'down' : 'up'];
        return ['go'];
      },
      draw(p) {
        board(p, 14, 6, PW - 28, 122, '#0f3038', '#2f7078');
        cells.forEach(({ mask, turns, spin }, i) => {
          const x = ox + (i % C) * size;
          const y = oy + Math.floor(i / C) * size;
          p.box(x, y, size - 1, size - 1, '#1c4a58', K, '#2f7078', '#0f3038');
          p.g.save();
          p.g.translate(x + size / 2 - 0.5, y + size / 2 - 0.5);
          p.g.rotate(((turns - spin) * Math.PI) / 2);
          for (const [w, c] of [
            [12, K],
            [10, '#2f7078'],
            [8, '#5aa8a4'],
            [6, '#2f7078'],
            [4, lit.has(i) ? '#8fffe0' : '#0f3038'],
          ] as const) {
            for (const [dx, dy, a] of SIDES)
              if (mask & a) {
                const long = size / 2 - 1;
                p.rect(
                  dx ? (dx > 0 ? -w / 2 : -long) : -w / 2,
                  dy ? (dy > 0 ? -w / 2 : -long) : -w / 2,
                  dx ? long + w / 2 : w,
                  dy ? long + w / 2 : w,
                  c
                );
              }
          }
          for (const [dx, dy, a] of SIDES)
            if (mask & a) {
              const [cx, cy] = [dx * 12, dy * 12];
              const [w, h] = dx ? [3, 14] : [14, 3];
              p.rect(cx - w / 2, cy - h / 2, w, h, K);
              p.rect(
                cx - w / 2 + (dx ? 0 : 1),
                cy - h / 2 + (dx ? 1 : 0),
                dx ? w : w - 2,
                dx ? h - 2 : h,
                lit.has(i) ? '#8fdcd0' : '#4a9a98'
              );
            }
          p.g.restore();
        });
        // Around the tile, which is a pixel smaller than its place.
        const [cx, cy] = [ox + mark[0] * size, oy + mark[1] * size];
        for (const [grow, long, color] of [
          [2, 9, K],
          [1, 7, '#ffc93d'],
        ] as const)
          for (const a of [0, 1])
            for (const b of [0, 1]) {
              const x = a ? cx + size - 1 + grow : cx - grow;
              const y = b ? cy + size - 1 + grow : cy - grow;
              const thick = grow === 2 ? 4 : 2;
              p.rect(a ? x - long : x, b ? y - thick : y, long, thick, color);
              p.rect(a ? x - thick : x, b ? y - long : y, thick, long, color);
            }
        p.box(4, oy + from * size + 4, 16, 18, '#c8503c', K, '#ff9a7a');
        p.rect(8, oy + from * size + 9, 8, 2, K);
        ends.forEach((y, i) => {
          const on =
            lit.has(y * C + C - 1) &&
            turned(cells[y * C + C - 1].mask, cells[y * C + C - 1].turns) & 2;
          const c = ['#ff8a6a', '#ffd35c', '#8fe0ff'][i];
          p.box(
            ox + C * size + 1,
            oy + y * size + 4,
            16,
            18,
            on ? c : '#1c4a58',
            K,
            c
          );
          p.rect(ox + C * size + 5, oy + y * size + 9, 8, 2, K);
        });
        bar(p, 1 - s.t / LIMIT, 130);
      },
    };
  },
};

/* Ciena: errors scroll by; zap them, and nothing else. */
export const logs: Rules = {
  title: 'Who broke the build?',
  stand: -2,
  how: ['Zap what broke the build.', '↑ ↓ to aim, space to zap'],
  goal: 10,
  lives: 3,
  start: (s) => {
    // No labels and no colours: only the words tell.
    const fine = [
      '0 errors, 3 warnings',
      '212 tests passed, 0 failed',
      'compiled error.rs',
      'test rejects_bad_input ok',
      'retry 2 of 3: downloaded',
      'cache miss, building again',
      'linked crash_reporter',
      'skipped test_broken_link',
      'failed as expected: ok',
      'unused import, ignored',
      'removed old build folder',
      'wrote exit_codes.o',
    ];
    const errors = [
      '211 of 212 tests passed',
      'cannot find type Packet',
      'expected 3, got 4',
      'port.h: no such file',
      'no rule to make target all',
      'checksum does not match',
      'missing ; on line 40',
      'ran out of memory, killed',
      'exit code 1',
      'no version of zlib fits',
      'stopped after 60 minutes',
      'undefined reference to main',
    ];
    const fresh = (list: readonly string[]): string =>
      s.pick(list.filter((text) => !lines.some((line) => line.text === text)));
    // Has been running for a while already.
    let lines: { y: number; text: string; bad: boolean; hit: number }[] = [];
    for (let i = 0; i < 9; i++)
      lines.push({ y: 4 + i * 15, text: fresh(fine), bad: false, hit: 0 });
    let aim = 4;
    let seen = 4;
    let flash = 0;
    let since = 0;
    const speed = () => 0.24 + s.score * 0.016;
    const row = (y: number) => Math.round((y - 8) / 15);
    const zap = () => {
      flash = 8;
      s.sound.swing();
      const line = lines.find(
        (l) => !l.hit && Math.abs(l.y - (8 + aim * 15)) < 8
      );
      if (!line) return;
      line.hit = 1;
      if (line.bad) s.good(150, line.y + 8);
      else s.bad(150, line.y + 8, 'that was fine');
    };
    return {
      step({ hit, click, mouse }) {
        if (flash) flash--;
        seen += (aim - seen) * 0.4;
        for (const line of lines) {
          line.y -= speed();
          if (line.hit) line.hit++;
          if (line.y < -8 && line.bad && !line.hit) {
            line.hit = 1;
            s.bad(120, 20, 'that one was bad');
          }
        }
        lines = lines.filter(({ y, hit: gone }) => y > -16 && gone < 16);
        if (!lines.length || Math.max(...lines.map(({ y }) => y)) < PH - 25) {
          const bad = since > 3 || s.random() < 0.3;
          since = bad ? 0 : since + 1;
          lines.push({
            y: PH - 10,
            text: fresh(bad ? errors : fine),
            bad,
            hit: 0,
          });
        }
        aim = clamp(
          aim + (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0),
          0,
          7
        );
        if (click && mouse) {
          aim = clamp(Math.round((mouse.y - 14) / 15), 0, 7);
          zap();
        } else if (hit.has('go')) zap();
      },
      bot() {
        if (s.t % 5) return [];
        const line = lines.find((l) => l.bad && !l.hit && l.y < PH - 25);
        if (!line) return [];
        const to = clamp(row(line.y), 0, 7);
        return to === aim ? ['go'] : [to > aim ? 'down' : 'up'];
      },
      draw(p) {
        board(p, 16, -4, PW - 32, 134, '#0c1420', '#4a4468');
        inside(p, 18, -2, PW - 36, 130, () => {
          for (const { y, text, bad, hit: gone } of lines) {
            if (gone) {
              for (let i = 0; i < 12; i++)
                p.rect(
                  30 + i * 9 + gone * (i - 6) * 0.6,
                  y + 4 + hash(i, 2) * gone,
                  4,
                  2,
                  bad ? '#ff8a80' : '#7ad3e8'
                );
              continue;
            }
            p.text(text, 28, y, '#9ad8e8');
            p.text(`${(120 - y) | 0}`, 220, y, '#3a4a5a', { align: 'right' });
          }
        });
        const y = 8 + seen * 15;
        p.rect(22, y - 1, 200, 1, '#ffc93d');
        p.rect(22, y + 13, 200, 1, '#ffc93d');
        p.poly(
          [
            [8, y],
            [18, y + 6],
            [8, y + 12],
          ],
          '#ffc93d'
        );
        if (flash) {
          p.g.save();
          p.g.globalAlpha = flash / 10;
          p.rect(22, y, 200, 13, '#fff4b0');
          p.g.restore();
        }
      },
    };
  },
};

/* Lodestone: stack the layers. */
/** Everything outside is made of blocks too. */
const land = (p: Pen, v: View, up: number, t: number) => {
  const wide = v.r - v.l;
  const sky = ['#5aa8e4', '#6cb6ea', '#80c4f0', '#98d2f4', '#b4e0f6'];
  const from = v.t - 10;
  sky.forEach((c, i) => {
    const y = i ? from + 26 + i * 28 + up * 0.25 : v.t;
    p.rect(v.l, y, wide, v.b - y, c);
    if (i)
      for (let x = Math.floor(v.l / 8) * 8; x < v.r; x += 16)
        p.rect(x + (i % 2) * 8, y - 4, 8, 4, c);
  });
  p.rect(196, 0 + up * 0.25, 22, 22, '#fff0a8');
  p.rect(199, 3 + up * 0.25, 16, 16, '#ffd95a');
  for (let i = 0; i < 9; i++) {
    const far = i % 3;
    const cx = v.l - 60 + ((i * 97 + t * (0.05 + far * 0.04)) % (wide + 100));
    const cy = ((i * 29) % 70) - 24 + up * 0.3;
    const w = 24 + ((i * 13) % 5) * 6;
    p.rect(cx, cy + 6, w + 12, 6, '#dcedf8');
    p.rect(cx, cy, w + 6, 8, '#ffffff');
    p.rect(cx + 6, cy - 6, w - 10, 6, '#ffffff');
  }
  const hill = (x: number, n: number) =>
    Math.round((Math.sin(x / 47 + n * 9) + Math.sin(x / 19 + n * 4)) * 1.6) * 8;
  for (const [n, [top, c, side]] of (
    [
      [92, '#8fc7b4', '#7ab5a6'],
      [112, '#6fb45a', '#8a6a48'],
    ] as const
  ).entries()) {
    const y0 = top + up * (0.5 + n * 0.25);
    for (let x = Math.floor(v.l / 8) * 8; x < v.r; x += 8) {
      const y = y0 - hill(x, n);
      p.rect(x, y, 8, v.b - y, side);
      p.rect(x, y, 8, n ? 5 : 8, c);
      p.rect(x, y, 8, 1, n ? '#9ad87a' : '#a6d8c6');
      if (n && hash(x, 5) > 0.6)
        p.rect(x + 2, y + 9 + hash(x, 6) * 12, 3, 2, '#6e5238');
      // A tree here and there.
      if (n && hash(x, 7) > 0.88) {
        p.rect(x + 2, y - 14, 4, 14, '#6b4128');
        p.rect(x - 8, y - 26, 24, 12, '#3f8a3a');
        p.rect(x - 4, y - 32, 16, 8, '#4f9e46');
        p.rect(x - 4, y - 32, 16, 1, '#7ac866');
        p.rect(x - 8, y - 15, 24, 1, '#2f6e2e');
      }
    }
  }
};
/** Grass on earth, block by block. */
const ground = (p: Pen, v: View, y: number) => {
  p.rect(v.l, y, v.r - v.l, v.b - y, '#8a5a38');
  for (let x = Math.floor(v.l / 12) * 12; x < v.r; x += 12) {
    for (let k = 0; y + k * 12 < v.b; k++) {
      p.rect(x, y + k * 12, 1, 12, '#6e452a');
      p.rect(x, y + k * 12 + 11, 12, 1, '#6e452a');
      p.rect(
        x + 3 + hash(x, k) * 6,
        y + k * 12 + 4 + hash(x, k, 2) * 4,
        2,
        2,
        '#a87048'
      );
    }
    for (let i = 0; i < 4; i++)
      p.rect(x + i * 3, y, 3, 4 + hash(x, i, 3) * 4, '#6ab04a');
  }
  p.rect(v.l, y, v.r - v.l, 1, '#a0e070');
};
export const stack: Rules = {
  title: 'World height',
  chamber: true,
  floor: true,
  how: ['Drop each layer on the last one.', 'space drops it'],
  goal: 10,
  lives: 1,
  start: (s) => {
    const looks = [
      ['#6a6a74', '#8a8a94', '#54545e'],
      ['#8a5a38', '#a87048', '#6e452a'],
      ['#6ab04a', '#8ad060', '#4a8a34'],
      ['#4a8ad8', '#6ab4f0', '#3a6ab0'],
      ['#c09a60', '#e0ba80', '#9a7844'],
    ];
    /** `from` is where its left end was before it was cut. */
    const layers = [{ x: 80, w: 80, from: 80 }];
    let falling = 0;
    let scraps: {
      x: number;
      y: number;
      w: number;
      v: number;
      n: number;
      from: number;
    }[] = [];
    let [x, way] = [0, 1];
    let view = 0;
    const speed = () => 1.25 + s.score * 0.11;
    const top = () => layers[layers.length - 1];
    return {
      step({ hit, click }) {
        view += (Math.max(0, layers.length - 4) * 12 - view) * 0.1;
        for (const scrap of scraps) scrap.y += scrap.v += 0.2;
        scraps = scraps.filter(({ y }) => y < 300);
        const { x: tx, w } = top();
        if (falling) {
          if (++falling < 7) return;
          falling = 0;
          if (Math.abs(x - tx) < 3.2) x = tx;
          const left = Math.max(x, tx);
          const right = Math.min(x + w, tx + w);
          const n = layers.length;
          if (right - left < 3) {
            scraps.push({ x, y: 0, w, v: 0, n, from: x });
            s.sound.boom();
            return s.end(false);
          }
          if (x !== tx)
            scraps.push({
              x: x < tx ? x : right,
              y: 0,
              w: w - (right - left),
              v: 0,
              n,
              from: x,
            });
          layers.push({ x: left, w: right - left, from: x });
          s.sound.dig();
          s.good(left + (right - left) / 2, 60, x === tx ? 'perfect' : '+1');
          way = s.random() < 0.5 ? 1 : -1;
          x = way > 0 ? -top().w : PW;
          return;
        }
        x += way * speed();
        if (x > PW - 20) way = -1;
        if (x < 20 - w) way = 1;
        if (hit.has('go') || hit.has('down') || click) falling = 1;
      },
      bot: () =>
        !falling && Math.abs(x - top().x) < speed() * 0.8 ? ['go'] : [],
      hero: () => ({ x: 36, y: 140 + view }),
      draw(p, v) {
        land(p, v, view, s.t);
        const layer = (
          lx: number,
          y: number,
          w: number,
          n: number,
          from = lx
        ) => {
          const kind = Math.floor(n / 2) % looks.length;
          const [mid, light, dark] = looks[kind];
          p.box(lx, y, w, 12, mid, K, light, dark);
          // Blocks of 12 that move along, wherever the layer was cut.
          for (let b = 0; from + b * 12 < lx + w; b++)
            for (let i = 0; i < 6; i++) {
              const x = from + b * 12 + ((i * 5) % 12);
              const c = hash(b, n, i) > 0.5 ? light : dark;
              if (i === 0) {
                if (x > lx + 1 && x < lx + w - 1) p.rect(x, y + 1, 1, 10, dark);
              } else if (x > lx + 1 && x + 2 < lx + w - 1)
                p.rect(x, y + 2 + ((hash(b, i, n) * 7) | 0), 2, 1 + (i & 1), c);
            }
          if (kind === 2)
            for (let x = 0; from + x < lx + w - 1; x += 3) {
              const l = Math.max(from + x, lx + 1);
              const r = Math.min(from + x + 3, lx + w - 1);
              if (r > l) p.rect(l, y + 1, r - l, 2 + hash(x, n) * 2.5, light);
            }
        };
        const base = 128 + view;
        ground(p, v, base + 12);
        layers.forEach((l, n) => layer(l.x, base - n * 12, l.w, n, l.from));
        const y = base - layers.length * 12;
        for (const scrap of scraps)
          layer(
            scrap.x,
            base - scrap.n * 12 + scrap.y,
            scrap.w,
            scrap.n,
            scrap.from
          );
        if (s.score < s.goal && !scraps.some(({ n }) => n === layers.length)) {
          const w = top().w;
          const ly = y - 22 + (falling ? (falling / 7) ** 2 * 22 : 0);
          // On two ropes, which let go.
          const up = falling * 3;
          for (const rx of [
            x + Math.min(6, w / 4),
            x + w - Math.min(8, w / 3),
          ]) {
            p.rect(rx, v.t, 2, y - 24 - up - v.t, '#6b4128');
            p.rect(rx, v.t, 1, y - 24 - up - v.t, '#c08a50');
            p.box(rx - 2, y - 27 - up, 6, 5, '#8d93a6', K, '#d7dbe6');
          }
          layer(x, ly, w, layers.length);
        }
      },
    };
  },
};

/* uoplan: every course has to fit into the week. */
export const week: Rules = {
  title: 'Plan the week',
  stand: 22,
  how: ['Fit in every course.', '← → picks the day, space drops it'],
  goal: 12,
  lives: 1,
  start: (s) => {
    const [D, H] = [5, 6];
    const cs = [
      '#e0855a',
      '#e3b84d',
      '#6fb4d8',
      '#c98ad0',
      '#8fce7a',
      '#e8848f',
      '#7ad0b0',
    ];
    const names = [
      'CSI',
      'MAT',
      'ITI',
      'PHY',
      'SEG',
      'ENG',
      'CEG',
      'HIS',
      'BIO',
      'ECO',
      'PHI',
      'LIN',
      'GEO',
      'ART',
      'LAW',
      'PSY',
    ];
    // A week that works, taken apart and shuffled.
    const queue: { h: number; day: number; name: string; c: string }[] = [];
    for (let day = 0; day < D; day++) {
      let left = H - (day < 3 ? 1 : 0);
      while (left > 0) {
        const h = Math.min(left, s.int(1, 3));
        queue.push({ h, day, name: '', c: '' });
        left -= h;
      }
    }
    queue.sort(() => s.random() - 0.5);
    queue.forEach((course, i) => {
      course.name = names[i % names.length];
      course.c = cs[i % cs.length];
    });
    s.goal = queue.length;
    const days = Array.from({ length: D }, () => [] as typeof queue);
    const full = (d: number) => days[d].reduce((sum, { h }) => sum + h, 0);
    let day = 2;
    let fall = 0;
    let came = 0;
    let seen = day;
    const col = (d: number) => 46 + d * 30;
    return {
      step({ hit, click, mouse }) {
        const [course] = queue;
        came++;
        seen += (day - seen) * 0.45;
        if (!course) return;
        if (fall) {
          if (++fall < 9) return;
          fall = 0;
          came = 0;
          days[day].push(course);
          queue.shift();
          s.sound.dig();
          s.good(col(day) + 14, 120 - full(day) * 17);
          const [next] = queue;
          if (next && days.every((_, d) => full(d) + next.h > H)) {
            s.pop(PW / 2, 60, `no room for ${next.name}`, '#ff7a6a');
            s.end(false);
          }
          return;
        }
        day =
          (day + (hit.has('right') ? 1 : 0) - (hit.has('left') ? 1 : 0) + D) %
          D;
        if (click && mouse)
          day = clamp(Math.floor((mouse.x - 46) / 30), 0, D - 1);
        if (!(hit.has('go') || hit.has('down') || click)) return;
        if (full(day) + course.h > H) {
          s.sound.clink();
          s.pop(col(day) + 14, 30, 'full', CREAM);
        } else fall = 1;
      },
      bot() {
        if (!queue.length || fall || s.t % 6) return [];
        const to = queue[0].day;
        return day === to ? ['go'] : [to > day ? 'right' : 'left'];
      },
      draw(p) {
        board(p, 40, 26, 158, 114, '#3f5a48', '#8a5a34');
        board(p, 202, -2, 34, 126, '#3f5a48', '#8a5a34');
        const block = (
          x: number,
          y: number,
          { h, name, c }: (typeof queue)[number],
          w = 27
        ) => {
          p.box(x, y, w, h * 17 - 1, c, K, '#fff4dc', 'rgba(0,0,0,0.25)');
          p.text(name, x + w / 2, y + (h * 17) / 2 - 7, K, { align: 'center' });
        };
        ['M', 'T', 'W', 'T', 'F'].forEach((d, i) => {
          p.rect(
            col(i) - 1,
            32,
            29,
            H * 17 + 2,
            i === day ? '#4d6e58' : '#36503f'
          );
          p.text(d, col(i) + 14, 134 - 6, '#c8e0c8', { align: 'center' });
          let y = 128;
          for (const course of days[i])
            block(col(i), (y -= course.h * 17), course);
        });
        const [now, ...rest] = queue;
        if (now) {
          const to = 128 - (full(day) + now.h) * 17;
          const y =
            -now.h * 6 +
            (fall
              ? (fall / 9) ** 2 * (to + now.h * 6)
              : Math.sin(s.t / 14) * 1.5);
          if (full(day) + now.h <= H) {
            p.g.save();
            p.g.globalAlpha = 0.25;
            p.rect(col(day), to, 27, now.h * 17 - 1, '#ffffff');
            p.g.restore();
          }
          // Comes over from the list, and glides from day to day.
          const u = ease(came / 14);
          block(
            206 + (col(fall ? day : seen) - 206) * u,
            16 + (Math.max(y, 2 - now.h * 5) - 16) * u,
            now
          );
        }
        p.text('next', 220, 2, '#c8e0c8', { align: 'center' });
        inside(p, 205, 15, 29, 106, () => {
          let y = 16 + (now ? now.h * 17 + 3 : 0) * (1 - ease(came / 14));
          for (const course of rest.slice(0, 4)) {
            block(206, y, course);
            y += course.h * 17 + 3;
          }
        });
      },
    };
  },
};

/* Bronify: free throws. */
const ballArt = figure(
  [
    '..olkoo..',
    '.lllkooo.',
    'ollokoook',
    'kolokookd',
    'okkkkkkko',
    'kooookood',
    'oooookodk',
    '.ooookdd.',
    '..ookod..',
  ],
  { o: '#f0822e', l: '#ffb466', d: '#c05a20', k: '#94421a' }
);
export const hoops: Rules = {
  title: 'Crunch time',
  how: ['↑ ↓ or the pointer aims.', 'Hold for power, let go to shoot.'],
  goal: 6,
  lives: 4,
  start: (s) => {
    const G = 0.09;
    /** Of the ball, and half the ring. */
    const R = 5;
    const RING = 12;
    /** How steep he throws: this much to begin with, and between these two. */
    let angle = 0.927;
    const [LOW, HIGH] = [0.35, 1.45];
    /** Where the pointer was: it only aims when it moves. */
    let pointed = { x: 0, y: 0 };
    let aimed = 0;
    const from = { x: 34, y: 124 };
    interface Ball {
      x: number;
      y: number;
      vx: number;
      vy: number;
      spin: number;
      /** Through the ring, and whether it has counted yet. */
      in: boolean;
      done: boolean;
      /** Touched the ring or the board on its way. */
      hit: boolean;
      t: number;
    }
    let hoop = { x: 180, y: 82 };
    let power = 0;
    let balls: Ball[] = [];
    const live = () => balls.find(({ done }) => !done);
    let fresh = false;
    let back = 20;
    const seen = { ...hoop };
    /** The ring gives way and swings back; the board only shakes. */
    let bend = 0;
    let bendBy = 0;
    let shake = 0;
    let bits: { x: number; y: number; vx: number; vy: number; t: number }[] =
      [];
    // The net: knots on threads, which the ball pushes about.
    const COLS = 6;
    const ROWS = 4;
    const rest = (i: number, k: number) => {
      const half = RING - 1.5 - k * 1.9;
      return { x: (i / (COLS - 1)) * half * 2 - half, y: 3 + k * 4.4 };
    };
    const knots = Array.from({ length: COLS * ROWS }, (_, n) => ({
      ...rest(n % COLS, Math.floor(n / COLS)),
      vx: 0,
      vy: 0,
    }));
    const tug = (ball: Ball) => {
      for (const knot of knots) {
        const [dx, dy] = [seen.x + knot.x - ball.x, seen.y + knot.y - ball.y];
        const far = Math.hypot(dx, dy);
        if (far > R + 1.5) continue;
        const push = (R + 1.5 - far) * 0.2;
        knot.vx += (dx / (far || 1)) * push + ball.vx * 0.05;
        knot.vy += Math.max(0, ball.vy) * 0.12;
      }
    };
    const swing = () => {
      knots.forEach((knot, n) => {
        const k = Math.floor(n / COLS);
        const home = rest(n % COLS, k);
        // The top row is tied to the ring.
        if (!k) return Object.assign(knot, home, { y: home.y + bend });
        const above = knots[n - COLS];
        const up = rest(n % COLS, k - 1);
        knot.vx += (home.x - up.x + above.x - knot.x) * 0.16;
        knot.vy += (home.y - up.y + above.y - knot.y) * 0.16;
        knot.vx += (home.x - knot.x) * 0.05;
        knot.vy += (home.y - knot.y) * 0.05;
        knot.vx *= 0.84;
        knot.vy *= 0.84;
        // The threads only give so much.
        const slack = 1.5 + k;
        const hold = (v: number, at: number) =>
          Math.max(at - slack, Math.min(at + slack, v));
        knot.x = hold(knot.x + knot.vx, home.x);
        knot.y = hold(knot.y + knot.vy, home.y);
      });
    };
    const spark = (x: number, y: number) => {
      for (let i = 0; i < 6; i++)
        bits.push({
          x,
          y,
          vx: (s.random() - 0.5) * 2.4,
          vy: -s.random() * 1.6,
          t: 0,
        });
    };
    /** Bounces off a point: the ring's ends and the board's corners. */
    const knock = (ball: Ball, x: number, y: number) => {
      const [dx, dy] = [ball.x - x, ball.y - y];
      const far = Math.hypot(dx, dy);
      if (far >= R + 1 || !far) return 0;
      const [nx, ny] = [dx / far, dy / far];
      const into = ball.vx * nx + ball.vy * ny;
      ball.x = x + nx * (R + 1);
      ball.y = y + ny * (R + 1);
      if (into >= 0) return 0;
      ball.vx -= nx * into * 1.6;
      ball.vy -= ny * into * 1.6;
      ball.spin = -ball.spin * 0.6 + nx * 0.1;
      ball.hit = true;
      return -into;
    };
    const fly = (ball: Ball) => {
      ball.t++;
      ball.vy += G;
      const above = ball.y < hoop.y;
      ball.x += ball.vx;
      ball.y += ball.vy;
      if (!ball.in && !ball.done) {
        for (const side of [-1, 1]) {
          const hard = knock(ball, hoop.x + side * RING, hoop.y + 2);
          if (hard < 0.15) continue;
          bendBy += Math.min(2.2, hard * 0.9);
          spark(hoop.x + side * RING, hoop.y);
          s.sound.clink();
        }
        // The board behind the ring.
        const board = hoop.x + 17;
        if (ball.y > hoop.y - 32 && ball.y < hoop.y + 8) {
          if (ball.vx > 0 && ball.x + R > board && ball.x < board + 6) {
            ball.x = board - R;
            ball.vx *= -0.6;
            ball.spin *= -0.5;
            ball.hit = true;
            shake = 12;
            spark(board, ball.y);
            s.sound.bounce();
          }
        } else if (knock(ball, board + 2, hoop.y - 32) > 0.15) {
          shake = 8;
          s.sound.bounce();
        }
        if (
          above &&
          ball.y >= hoop.y &&
          ball.vy > 0 &&
          Math.abs(ball.x - hoop.x) < RING - 2
        ) {
          ball.in = true;
          s.sound.swing();
        }
      }
      if (ball.in && ball.y < hoop.y + 24) {
        // The net slows it down and keeps it in the middle.
        ball.vx += (hoop.x - ball.x) * 0.06;
        ball.vx *= 0.8;
        ball.vy = Math.min(ball.vy, 1.7);
        tug(ball);
      }
      if (ball.y > 135 && ball.vy > 0) {
        ball.y = 135;
        ball.vy *= -0.55;
        ball.vx *= 0.8;
        ball.spin = ball.vx / R;
        if (ball.vy < -0.4) s.sound.bounce();
      }
      const out = ball.x > PW + 30 || ball.x < -30;
      if (ball.done || !(out || (ball.t > 20 && ball.y >= 134))) return;
      ball.done = true;
      ball.t = 0;
      power = 0;
      back = 0;
      if (!ball.in)
        return s.bad(hoop.x, hoop.y - 20, ball.hit ? 'so close' : 'air ball');
      s.good(hoop.x, hoop.y - 20, ball.hit ? 'lucky bounce' : 'swish');
      // Far enough away for the ball to come down into it.
      const y = s.int(64, 98);
      hoop = { x: s.int(38 + (from.y - y) * 2, 200), y };
    };
    const speed = (u: number) => 2.6 + u * 2.7;
    const need = () => {
      const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
      const [d, h] = [hoop.x - from.x, from.y - hoop.y];
      const v = Math.sqrt((G * d * d) / (2 * ux * ux * (d * (uy / ux) - h)));
      return (v - 2.6) / 2.7;
    };
    return {
      mark: () => seen,
      step({ held, mouse }) {
        back++;
        aimed++;
        const was = angle;
        if (held.has('up')) angle += 0.014;
        if (held.has('down')) angle -= 0.014;
        if (mouse && Math.hypot(mouse.x - pointed.x, mouse.y - pointed.y) > 1) {
          pointed = { x: mouse.x, y: mouse.y };
          angle = Math.atan2(from.y - mouse.y, mouse.x - from.x);
          // Behind him is as steep as it gets.
          if (angle < -1.6) angle = HIGH;
        }
        angle = clamp(angle, LOW, HIGH);
        if (angle !== was) aimed = 0;
        if (!live()) {
          seen.x += (hoop.x - seen.x) * 0.14;
          seen.y += (hoop.y - seen.y) * 0.14;
        }
        bendBy = (bendBy - bend * 0.2) * 0.86;
        bend += bendBy;
        if (shake) shake--;
        for (const ball of balls) fly(ball);
        // What has been thrown rolls away.
        balls = balls.filter(
          ({ done, t, x }) => !done || (t < 90 && x > -20 && x < PW + 20)
        );
        swing();
        for (const bit of bits) {
          bit.t++;
          bit.x += bit.vx;
          bit.y += bit.vy;
          bit.vy += 0.1;
        }
        bits = bits.filter(({ t }) => t < 18);
        if (live()) return;
        if (!held.has('go')) fresh = true;
        if (held.has('go') && fresh) power += 0.009;
        else if (power) {
          const v = speed(power > 1 ? 2 - power : power);
          balls.push({
            ...from,
            vx: v * Math.cos(angle),
            vy: -v * Math.sin(angle) - G / 2,
            spin: 0.14,
            in: false,
            done: false,
            hit: false,
            t: 0,
          });
          fresh = false;
          s.sound.bounce();
        }
        if (power > 2) power = 0.01;
      },
      bot: () => (!live() && fresh && power < need() - 0.004 ? ['go'] : []),
      hero: () => {
        const ball = live();
        return {
          x: from.x - 14,
          y: 140,
          pose: ball && ball.vy < -1 && ball.t < 40 ? 'jump' : 'stand',
        };
      },
      draw(p) {
        const { x, y } = seen;
        const jolt = Math.round(Math.sin(shake * 1.6) * (shake / 7));
        p.box(x + 25, y - 12, 8, 152 - y, '#5a5468', K, '#8d87a0');
        p.box(x + 23, 112, 12, 24, '#c83a34', K, '#ff7a6a', '#8f2a20');
        p.box(x + 17, 135, 26, 5, '#5a5468', K, '#8d87a0');
        p.poly(
          [
            [x + 24, y - 24],
            [x + 32, y - 10],
            [x + 32, y - 4],
            [x + 24, y - 18],
          ],
          '#8d87a0'
        );
        p.box(x + 17 + jolt, y - 34, 6, 42, CREAM, K, '#ffffff', '#c8b89a');
        p.rect(x + 18 + jolt, y - 18, 2, 13, '#c83a34');
        p.box(x + RING - 1, y + 1, 8, 4, '#a83028', K, '#f0503c');
        const u = power > 1 ? 2 - power : power;
        if (!live() && back > 8) {
          // The first half of the way; faint until he puts power in it.
          const v = speed(power ? u : 0.45);
          const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
          for (let i = 2; i < (power ? 11 : 8); i++) {
            const t = i * 3;
            p.rect(
              from.x + v * ux * t - 1,
              from.y - v * uy * t + (G * t * t) / 2 - 1,
              2,
              2,
              power ? '#ffe08a' : aimed < 30 ? '#ffffff' : '#e8d4d0'
            );
          }
        }
        // The next ball rolls in from the side.
        const roll = 1 - ease(back / 16);
        const threads = (behind: boolean) => {
          for (let k = 1; k < ROWS; k++)
            for (let i = 0; i < COLS; i++) {
              const a = knots[k * COLS + i];
              // Crossed threads: half of them at the back.
              const to = i + (behind ? 1 : -1);
              if (to < 0 || to >= COLS) continue;
              const b = knots[(k - 1) * COLS + to];
              const c = behind ? '#a89cb0' : '#fff8f0';
              p.line(x + a.x, y + a.y, x + b.x, y + b.y, c);
            }
          if (!behind)
            for (let i = 0; i < COLS - 1; i++) {
              const a = knots[(ROWS - 1) * COLS + i];
              const b = knots[(ROWS - 1) * COLS + i + 1];
              p.line(x + a.x, y + a.y, x + b.x, y + b.y, '#d8ccd8');
            }
        };
        const ring = (front: boolean) => {
          for (let i = -RING; i <= RING; i++) {
            const deep = 2.4 * Math.sqrt(Math.max(0, 1 - (i / RING) ** 2));
            // The end that is not on the board gives way the most.
            const give = bend * (0.5 - i / RING / 2);
            const at = y + 2 + give + (front ? deep : -deep);
            p.rect(x + i, at - 1, 1, 4, K);
            p.rect(x + i, at, 1, 2, front ? '#f0503c' : '#8f2a20');
            if (front) p.rect(x + i, at, 1, 1, '#ff9a70');
          }
        };
        const drawBall = ({ x: bx, y: by, spin, t, done, vy }: Ball) => {
          const flat = by >= 134 && vy < 0 ? 0.14 : 0;
          const { g } = p;
          g.save();
          g.globalAlpha = done ? Math.min(1, (90 - t) / 20) : 1;
          g.translate(p.snap(bx), p.snap(by + flat * 5));
          g.scale(1 + flat, 1 - flat);
          g.rotate(spin * t);
          g.drawImage(ballArt(), -ballArt().width / 2, -ballArt().height / 2);
          g.restore();
        };
        for (const ball of balls) if (!ball.in) drawBall(ball);
        ring(false);
        threads(true);
        for (const ball of balls) if (ball.in) drawBall(ball);
        threads(false);
        ring(true);
        if (!live()) {
          const { g } = p;
          g.save();
          g.translate(p.snap(from.x - roll * 54), p.snap(from.y - u * 4));
          g.rotate(-roll * 8);
          g.drawImage(ballArt(), -ballArt().width / 2, -ballArt().height / 2);
          g.restore();
        }
        for (const { x: bx, y: by, t } of bits)
          p.rect(bx, by, t > 10 ? 1 : 2, t > 10 ? 1 : 2, '#ffe08a');
        p.box(-10, 38, 13, 88, '#5a5468', K, '#8d87a0');
        p.box(-8, 40, 9, 84, '#241320', K);
        p.rect(-7, 123 - u * 82, 7, u * 82, u > 0.8 ? '#ff6a5c' : '#ffc93d');
      },
    };
  },
};

const cogwheel = art(23, 23, 11.5, 11.5, (p) => {
  for (const [r, c] of [
    [0, K],
    [1, '#a8adbe'],
  ] as const)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const [x, y] = [11.5 + Math.cos(a) * 9, 11.5 + Math.sin(a) * 9];
      p.rect(x - 2.5 + r, y - 2.5 + r, 5 - r * 2, 5 - r * 2, c);
    }
  p.disc(11.5, 11.5, 8.5, K);
  p.disc(11.5, 11.5, 7.5, '#a8adbe');
  p.disc(10.5, 10.5, 5, '#d7dbe6');
  p.disc(11.5, 11.5, 3.5, K);
  p.disc(11.5, 11.5, 2, '#d98a1f');
});
/* Owl: smash the code that does nothing. */
export const dead: Rules = {
  title: 'Dead code',
  stand: 120,
  how: ['Smash code that does nothing,', 'let the rest through. space smashes'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const nothing = ['x + 0', 'x * 1', 'if false', 'x = x', 'x - 0', 'nop'];
    const useful = [
      'x + 1',
      'x * 2',
      'if x',
      'x = y',
      'x - y',
      'return x',
      'call f',
    ];
    let items: { x: number; text: string; dead: boolean; flat: number }[] = [];
    let press = 0;
    let row = 0;
    const speed = () => 1.05 + s.score * 0.07;
    const FALL = 7;
    return {
      step({ hit, click }) {
        const last = Math.max(0, ...items.map(({ x }) => x));
        if (!items.length || last < PW + 4) {
          let isDead = s.random() < 0.5;
          if (row > 2) isDead = !items[items.length - 1]?.dead;
          row = isDead === items[items.length - 1]?.dead ? row + 1 : 0;
          items.push({
            x: last < 10 ? PW + 30 : last + 72,
            text: s.pick(isDead ? nothing : useful),
            dead: isDead,
            flat: 0,
          });
        }
        for (const item of items) {
          const was = item.x;
          item.x -= speed();
          if (item.flat) item.flat++;
          if (was >= 66 && item.x < 66 && !item.flat) {
            if (item.dead) s.bad(66, 60, 'that did nothing');
            else s.sound.clink();
          }
        }
        items = items.filter(({ x }) => x > -50);
        if (press) {
          press++;
          if (press === FALL) {
            const under = items.find(
              (i) => !i.flat && Math.abs(i.x - 120) < 27
            );
            s.sound.dig();
            if (under) {
              under.flat = 1;
              if (under.dead) s.good(120, 56);
              else s.bad(120, 56, 'needed that');
            }
          }
          if (press > 24) press = 0;
        } else if (hit.has('go') || hit.has('down') || click) press = 1;
      },
      bot: () =>
        !press &&
        items.some(
          (i) => i.dead && !i.flat && Math.abs(i.x - speed() * FALL - 120) < 8
        )
          ? ['go']
          : [],
      draw(p) {
        p.box(0, 96, PW, 10, '#3a3248', K, '#8d93a6');
        for (let i = 0; i < 14; i++)
          p.rect(
            PW + 10 - ((s.t * speed() + i * 20) % 270),
            100,
            8,
            2,
            '#8d93a6'
          );
        gantry(p);
        for (const x of [16, 212]) p.box(x, 106, 10, 34, '#241d33', K);
        for (const { x, text, flat, dead: nothingThere } of items) {
          if (flat) {
            p.box(x - 32, 91, 64, 5, nothingThere ? '#8fe06a' : '#ff7a6a', K);
            continue;
          }
          panel(p, x - 28, 71, 56, 25, ['#3a1f33', '#6a3c54', '#b87a86']);
          p.text(text, x, 77, '#ffe9c4', { align: 'center' });
        }
        const deep = press
          ? press < FALL
            ? (press / FALL) ** 2
            : 1 - ease((press - FALL - 3) / 14)
          : 0;
        const y = 14 + deep * 42;
        for (const side of [-22, 0, 22]) {
          // Two guides and a ram that slides out of its sleeve.
          const thick = side ? 6 : 12;
          p.box(120 + side - thick / 2, -10, thick, y + 14, '#8d93a6', K);
          p.rect(120 + side - thick / 2 + 2, -10, 1, y + 12, '#d7dbe6');
          p.box(
            120 + side - thick / 2 - 2,
            -2,
            thick + 4,
            12,
            '#4a5064',
            K,
            '#8d93a6',
            '#2c3040'
          );
        }
        const spin = y / 7;
        for (const side of [-1, 1])
          cogwheel(p, 120 + side * 25, y + 5, side * spin);
        panel(p, 86, y + 1, 68, 19, ['#8a4a10', '#d98a1f', '#ffe08a']);
        p.text('-O2', 120, y + 3, K, { align: 'center' });
        // Teeth, blunt and lit from the left.
        p.box(84, y + 18, 72, 5 + deep, '#6a6f82', K, '#d7dbe6');
        for (let i = 0; i < 9; i++) {
          p.rect(86 + i * 8, y + 22 + deep, 5, 3, K);
          p.rect(87 + i * 8, y + 21 + deep, 3, 3, '#a8adbe');
        }
        housings(p, 58);
      },
    };
  },
};

/* wary: three schemas, one stream of values. */
export const sorter: Rules = {
  title: 'Strictly typed',
  stand: -6,
  how: ['Send each value to its type.', '← string   ↓ number   → boolean'],
  goal: 15,
  lives: 3,
  start: (s) => {
    const values: [string, number][] = [
      ['"hi"', 0],
      ['"42"', 0],
      ['"true"', 0],
      ['""', 0],
      ['"null"', 0],
      ['42', 1],
      ['-1', 1],
      ['3.14', 1],
      ['1e6', 1],
      ['0', 1],
      ['NaN', 1],
      ['true', 2],
      ['false', 2],
    ];
    const keys: Key[] = ['left', 'down', 'right'];
    const make = () => {
      const type = s.int(0, 2);
      const [text] = s.pick(values.filter(([, t]) => t === type));
      return { text, type, to: -1, t: 0 };
    };
    let queue = Array.from({ length: 4 }, make);
    let out: typeof queue = [];
    let fuse = 0;
    const limit = () => 150 - s.score * 5;
    return {
      step({ hit, click, mouse }) {
        for (const o of out) o.t++;
        out = out.filter(({ t }) => t < 20);
        let to = keys.findIndex((key) => hit.has(key));
        if (click && mouse) to = clamp(Math.floor(mouse.x / 80), 0, 2);
        const late = ++fuse > limit();
        if (to < 0 && !late) return;
        const [now] = queue;
        queue = [...queue.slice(1), make()];
        fuse = 0;
        if (late) return s.bad(PW / 2, 60, 'too slow');
        now.to = to;
        out.push(now);
        if (to === now.type) s.good(40 + to * 80, 92);
        else s.bad(40 + to * 80, 92, ['string', 'number', 'boolean'][now.type]);
      },
      bot: () => (fuse > 16 ? [keys[queue[0].type]] : []),
      draw(p) {
        // The values have faces here as well, and hurry along.
        const value = (x: number, y: number, text: string, run = 0) => {
          const w = Math.max(24, p.width(text) + 10);
          for (const side of [-1, 1]) {
            const kick = Math.sin(run * 14) * 2 * side;
            p.rect(x + side * 5 - 1 + kick, y + 8, 2, 4, K);
            p.rect(x + side * 5 - 1 + kick, y + 11, 3, 2, K);
          }
          paper(p, x - w / 2, y - 10, w, 19);
          p.text(text, x, y - 3, '#2a2632', { align: 'center' });
          const shut = (s.t + text.length * 40) % 150 < 6;
          for (const side of [-1, 1])
            p.rect(x + side * 4 - 1, y - 7, 2, shut ? 1 : 3, K);
        };
        const next = Math.max(0, 1 - fuse / 9);
        const down = next * next * 22;
        // The tube they wait in.
        p.box(94, -60, 52, 104, '#22282e', K);
        inside(p, 95, -60, 50, 103, () => {
          queue
            .slice(1)
            .forEach(({ text }, i) => value(120, 31 - i * 24 - down, text));
          p.rect(98, -60, 3, 103, 'rgba(220,240,255,0.28)');
          p.rect(103, -60, 1, 103, 'rgba(220,240,255,0.2)');
          p.rect(140, -60, 2, 103, 'rgba(220,240,255,0.12)');
        });
        for (const y of [-12, 40])
          panel(p, 89, y, 62, 8, ['#a87a1c', '#ffc93d', '#fff0a8'], false);
        value(120, 58 - down, queue[0].text);
        // Stands on a flap; the time runs out on its edge.
        p.box(90, 70, 60, 5, '#4a5058', K, '#9aa0a8');
        bar(p, 1 - fuse / limit(), 74, 90, 60);
        const bins = ['string', 'number', 'boolean'].map((name, i) => {
          const c = ['#ff9a6a', '#6ac8ff', '#8fe06a'][i];
          const here = out.find(({ to }) => to === i);
          const gulp = here ? span(here.t, 9, 13) - span(here.t, 13, 19) : 0;
          return { name, c, gulp, x: 42 + i * 78 };
        });
        for (const { x, c } of bins) p.box(x - 27, 94, 54, 8, '#101216', K, c);
        for (const { text, to, t } of out) {
          const u = t / 14;
          if (u >= 1) continue;
          const x = 120 + (to * 78 + 42 - 120) * ease(u * 1.15);
          const y = 58 + u * 58 - Math.sin(u * Math.PI) * 26;
          inside(p, 0, -20, PW, 118, () => value(x, y, text, s.t));
        }
        bins.forEach(({ name, c, gulp, x }, i) => {
          const y = 98 + gulp * 3;
          panel(p, x - 34, y, 68, PH - y, ['#24282e', '#4a5058', '#9aa0a8']);
          p.rect(x - 32, y + 2, 64, 3, c);
          p.box(x - 25, y + 10, 50, 16, '#1c1e24', K, '#6b7076');
          p.text(name, x, y + 11, c, { align: 'center' });
          arrow(p, x + 1, y + 34 + Math.sin(s.t / 12), [0, 2, 3][i], K);
          arrow(p, x, y + 33 + Math.sin(s.t / 12), [0, 2, 3][i], c);
        });
      },
    };
  },
};

/* splat: hit the spots that are still wrong. */
export const cannon: Rules = {
  title: 'Paint it',
  stand: -16,
  how: ['Hit every target with paint.', '↑ ↓ aims, space fires'],
  goal: 8,
  lives: 6,
  start: (s) => {
    const [V, G] = [4.6, 0.075];
    /** Ticks between two shots. */
    const PAUSE = 14;
    const from = { x: 28, y: 109 };
    interface Goal {
      x: number;
      y: number;
      c: string;
    }
    /** Ticks since the last shot, and since the target came up. */
    let shot = 99;
    let fresh = 0;
    const cs = ['#d0608a', '#5a9ac8', '#e0a848', '#7ab87a', '#9a78c0'];
    let angle = 0.7;
    const spots: { x: number; y: number; r: number; c: string }[] = [];
    /** Each one flies to the target it was fired at. */
    let blobs: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      at: Goal;
    }[] = [];
    let fired = cs[0];
    const pick = (): Goal => {
      for (let i = 0; ; i++) {
        const next = { x: s.int(112, 212), y: s.int(28, 102), c: s.pick(cs) };
        // Not on one that is still waiting for its paint.
        const taken = [target, ...blobs.map(({ at }) => at)].some(
          (o) => o && Math.hypot(o.x - next.x, o.y - next.y) < 36
        );
        if (!taken || i > 30) return next;
      }
    };
    let target: Goal | undefined;
    target = pick();
    const goal = () => target as Goal;
    const muzzle = (a: number) => ({
      x: from.x + Math.cos(a) * 32,
      y: from.y - Math.sin(a) * 32,
    });
    const off = (a: number) => {
      const m = muzzle(a);
      const t = (goal().x - m.x) / (Math.cos(a) * V);
      return m.y - Math.sin(a) * V * t + (G * t * t) / 2 - goal().y;
    };
    const fire = () => {
      const at = goal();
      blobs.push({
        ...muzzle(angle),
        vx: Math.cos(angle) * V,
        vy: -Math.sin(angle) * V,
        at,
      });
      fired = at.c;
      shot = 0;
      // On to the next one right away.
      target = pick();
      fresh = 0;
      plan();
      s.sound.bounce();
    };
    let aimed = 0.7;
    const plan = () => {
      aimed = 0.1;
      for (let a = 0.02; a < 1.15; a += 0.005)
        if (Math.abs(off(a)) < Math.abs(off(aimed))) aimed = a;
    };
    plan();
    return {
      mark: () => from,
      step({ held, hit, click, mouse }) {
        shot++;
        fresh++;
        angle = clamp(
          angle + (held.has('up') ? 0.017 : 0) - (held.has('down') ? 0.017 : 0),
          0,
          1.25
        );
        if (mouse && click && shot > PAUSE) {
          // Points at the spot, with the drop worked in.
          let best = 0;
          for (let a = 0; a < 1.25; a += 0.01) {
            const m = muzzle(a);
            const t = (mouse.x - m.x) / (Math.cos(a) * V);
            const miss = (b: number) => Math.abs(b);
            const y = m.y - Math.sin(a) * V * t + (G * t * t) / 2;
            const mb = muzzle(best);
            const tb = (mouse.x - mb.x) / (Math.cos(best) * V);
            const yb = mb.y - Math.sin(best) * V * tb + (G * tb * tb) / 2;
            if (miss(y - mouse.y) < miss(yb - mouse.y)) best = a;
          }
          angle = best;
          fire();
        } else if (hit.has('go') && shot > PAUSE) fire();
        for (const blob of blobs) {
          blob.vy += G;
          blob.x += blob.vx;
          blob.y += blob.vy;
        }
        blobs = blobs.filter(({ x, y, at }) => {
          if (Math.hypot(x - at.x, y - at.y) < 15) {
            spots.push({ x: at.x, y: at.y, r: s.int(13, 19), c: at.c });
            s.good(at.x, at.y);
            return false;
          }
          if (x < PW + 8 && y < 138) return true;
          spots.push({ x: Math.min(222, x), y: 137, r: 7, c: at.c });
          s.bad(120, 60, 'rolled back');
          return false;
        });
      },
      bot() {
        if (shot <= PAUSE) return [];
        if (Math.abs(angle - aimed) < 0.012) return ['go'];
        return [angle < aimed ? 'up' : 'down'];
      },
      draw(p) {
        posts(p, [108, 212], 116, '#8a5a34');
        p.box(90, 4, 146, 122, '#8a5a34', K, '#c08a50');
        p.box(94, 8, 138, 114, '#f8f0dc', '#8a5a34', '#ffffff');
        inside(p, 95, 9, 136, 112, () => {
          for (const { x, y, r, c } of spots) {
            p.ellipse(x, y, r, r * 0.8, c);
            p.ellipse(
              x - r * 0.35,
              y - r * 0.35,
              r * 0.3,
              r * 0.14,
              'rgba(255,255,255,0.35)'
            );
            // Runs down a bit.
            for (const [i, long] of [0.7, 1.1, 0.5].entries()) {
              const dx = (i - 1) * r * 0.5;
              const to = Math.min(y + r * (0.55 + long * 0.6), 121);
              if (to > y) p.rect(x + dx, y, 2, to - y, c);
            }
            for (let i = 0; i < 5; i++)
              p.disc(
                x + Math.cos(i * 1.7 + x) * r * 1.15,
                y + Math.sin(i * 1.7 + x) * r,
                2,
                c
              );
          }
        });
        // Those that are about to be hit.
        for (const { at } of blobs) drawTarget(p, at.x, at.y, at.c, 0, 0.85);
        const { x, y, c } = goal();
        // Pops up with a little too much swing.
        const grow =
          1 -
          Math.exp(-fresh / 5) * Math.cos(fresh / 4) +
          Math.sin(s.t / 12) * 0.03;
        const { won } = s;
        if (!won) drawTarget(p, x, y, c, Math.sin(s.t / 20) * 0.08, grow);
        const m = muzzle(angle);
        for (let t = 4; t < 22 && !won; t += 4)
          p.rect(
            m.x + Math.cos(angle) * V * t - 1,
            m.y - Math.sin(angle) * V * t + (G * t * t) / 2 - 1,
            2,
            2,
            '#8a6a7a'
          );
        for (const { x: bx, y: by, vx, vy, at } of blobs) {
          // Longer the way it flies, with a tail of drops.
          for (let k = 3; k > 0; k--)
            p.disc(bx - vx * k * 1.7, by - vy * k * 1.7, 4 - k, at.c);
          p.disc(bx, by, 6, K);
          p.disc(bx, by, 5, at.c);
          p.rect(bx - 2, by - 3, 2, 2, '#ffffff');
        }
        // Fills up with the next colour.
        // Won: it swings up, and fires confetti over everything.
        const up = ease(Math.min(1, won / 28));
        const salvo = SALVOS.findLastIndex((at) => won >= at);
        const since = salvo < 0 ? shot : won - SALVOS[salvo];
        drawCannon(
          p,
          from.x,
          PH,
          -(angle + (salvoAngle(won) - angle) * up),
          since / 26,
          won ? cs[(salvo + 1) % cs.length] : c,
          0.2 + 0.8 * Math.min(1, (salvo < 0 ? fresh : since) / 16),
          salvo < 0 ? fired : cs[salvo % cs.length]
        );
      },
    };
  },
};

/* grill: remember what was on the plate. */
const toppings: [string, (p: Pen, x: number, y: number) => void][] = [
  [
    'tomato',
    (p, x, y) => {
      p.disc(x, y, 6, '#a02c20');
      p.disc(x, y, 5, '#e0503c');
      p.rect(x - 2, y - 2, 2, 2, '#ffb0a0');
      p.rect(x + 1, y + 1, 2, 2, '#ffb0a0');
    },
  ],
  [
    'basil',
    (p, x, y) => {
      p.ellipse(x - 2, y, 5, 3, '#2f7a2c');
      p.ellipse(x + 3, y + 1, 4, 3, '#4fa83e');
      p.rect(x - 5, y, 10, 1, '#8fe06a');
    },
  ],
  [
    'cheese',
    (p, x, y) => {
      p.poly(
        [
          [x - 7, y + 4],
          [x + 7, y + 4],
          [x + 3, y - 5],
        ],
        '#ffd35c'
      );
      p.rect(x, y, 2, 2, '#d8a020');
      p.rect(x + 3, y + 2, 2, 1, '#d8a020');
    },
  ],
  [
    'egg',
    (p, x, y) => {
      p.ellipse(x, y, 7, 5, '#ffffff');
      p.disc(x + 1, y, 3, '#ffb030');
    },
  ],
  [
    'olive',
    (p, x, y) => {
      p.disc(x, y, 5, '#3a3a52');
      p.disc(x, y, 2, '#e0503c');
    },
  ],
  [
    'shrimp',
    (p, x, y) => {
      p.disc(x, y, 6, '#ff9a7a');
      p.disc(x + 1, y + 2, 3, '#e0a050');
      p.rect(x - 5, y - 2, 3, 1, '#ffd0c0');
      p.rect(x - 2, y - 5, 1, 3, '#ffd0c0');
    },
  ],
  [
    'pepper',
    (p, x, y) => {
      p.disc(x, y, 6, '#4fa83e');
      p.disc(x, y, 3, '#e0a050');
    },
  ],
  [
    'bacon',
    (p, x, y) => {
      for (let i = 0; i < 5; i++)
        p.rect(
          x - 7 + i * 3,
          y - 2 + (i % 2) * 2,
          3,
          4,
          i % 2 ? '#ffb0a0' : '#c83a34'
        );
    },
  ],
];
export const plate: Rules = {
  title: 'What was in it?',
  stand: 8,
  how: ['Look at the pizza, then pick', 'the three things on it.'],
  goal: 12,
  lives: 3,
  start: (s) => {
    let on: number[] = [];
    let found: number[] = [];
    let wrong: number[] = [];
    let show = 0;
    let at = 0;
    const next = () => {
      on = toppings
        .map((_, i) => i)
        .sort(() => s.random() - 0.5)
        .slice(0, 3);
      found = [];
      wrong = [];
      show = 0;
    };
    next();
    const time = () => 110 - s.score * 4;
    const cell = (i: number) => ({
      x: 104 + (i % 2) * 66,
      y: 8 + Math.floor(i / 2) * 31,
    });
    const choose = () => {
      if (found.includes(at) || wrong.includes(at)) return;
      const { x, y } = cell(at);
      if (on.includes(at)) {
        found.push(at);
        s.good(x + 30, y + 10);
        if (found.length === 3) show = -30;
      } else {
        wrong.push(at);
        s.bad(x + 30, y + 10);
      }
    };
    return {
      step({ hit, click, mouse }) {
        show++;
        if (found.length === 3) {
          if (show >= 0) next();
          return;
        }
        if (show < time()) return;
        if (show === time()) s.sound.clink();
        if (hit.has('left') || hit.has('right')) at ^= 1;
        if (hit.has('down')) at = (at + 2) % 8;
        if (hit.has('up')) at = (at + 6) % 8;
        if (click && mouse) {
          const i = toppings.findIndex((_, k) => {
            const { x, y } = cell(k);
            return (
              mouse.x >= x &&
              mouse.x < x + 62 &&
              mouse.y >= y &&
              mouse.y < y + 28
            );
          });
          if (i < 0) return;
          at = i;
          choose();
        } else if (hit.has('go')) choose();
      },
      bot() {
        if (found.length === 3 || show < time() || s.t % 6) return [];
        const to = on.find((i) => !found.includes(i)) as number;
        if (to === at) return ['go'];
        return [(to ^ at) & 1 ? 'right' : 'down'];
      },
      draw(p) {
        board(p, -2, 2, PW + 4, 130, '#8a5a34', '#5c3823');
        for (let i = 1; i < 8; i++) {
          p.rect(2, 4 + i * 16, PW - 4, 1, '#744a2a');
          for (let k = 0; k < 4; k++)
            p.rect(
              8 + hash(i, k) * 200,
              i * 16 - 6 + hash(k, i) * 8,
              16,
              1,
              '#7e502e'
            );
        }
        p.disc(50, 70, 46, K);
        p.disc(50, 70, 45, '#f8f0e4');
        p.disc(50, 70, 39, '#c8803c');
        p.disc(50, 70, 35, '#d84a30');
        p.disc(50, 70, 33, '#ffd670');
        const open = show < time() || found.length === 3;
        const lid = open
          ? found.length === 3
            ? ease((show + 13) / 12)
            : 1 - ease(show / 8)
          : ease((show - time()) / 10);
        // Still there until the lid is all the way down.
        if (open || lid < 0.98)
          on.forEach((k, n) => {
            for (let i = 0; i < 4; i++) {
              const a = ((i * 3 + n) / 12) * TAU;
              const r = 12 + ((i + n) % 3) * 7;
              toppings[k][1](p, 50 + Math.cos(a) * r, 70 + Math.sin(a) * r);
            }
          });
        if (lid > 0.02) {
          const y = 70 - (1 - lid) * 130;
          cloche(p, 50, y);
        }
        toppings.forEach(([name, draw], i) => {
          const { x, y } = cell(i);
          const c = found.includes(i)
            ? '#8fe06a'
            : wrong.includes(i)
              ? '#ff9a8a'
              : CREAM;
          p.box(
            x,
            y,
            62,
            28,
            c,
            i === at && !open ? '#c83a34' : K,
            '#ffffff',
            '#c8b89a'
          );
          if (i === at && !open) p.box(x + 1, y + 1, 60, 26, c, '#c83a34');
          draw(p, x + 11, y + 14);
          p.text(name, x + 21, y + 8, '#3a2a2a');
        });
      },
    };
  },
};

/* axum-codec: stop the needle on the format that was asked for. */
export const dial: Rules = {
  title: 'Accept: anything',
  stand: 44,
  how: ['Stop the needle on the format', 'that was asked for. space stops it'],
  goal: 8,
  lives: 3,
  start: (s) => {
    const kinds = [
      ['json', '#ffc93d'],
      ['yaml', '#6ad08a'],
      ['toml', '#ff8a7a'],
      ['cbor', '#7ac0ff'],
      ['msgpack', '#c89aff'],
    ] as const;
    let angle = 0;
    let way = 1;
    let want = s.int(0, 4);
    let hold = 0;
    const speed = () => (0.042 + s.score * 0.0045) * way;
    const slot = (a: number) =>
      Math.floor(((((a / TAU) * 5 + 0.5) % 5) + 5) % 5);
    return {
      step({ hit, click }) {
        if (hold) {
          if (--hold) return;
          way = s.random() < 0.5 ? 1 : -1;
          want = (want + s.int(1, 4)) % 5;
          return;
        }
        angle += speed();
        if (!(hit.has('go') || click)) return;
        hold = 28;
        s.sound.clink();
        if (slot(angle) === want) s.good(120, 40, '200 OK');
        else s.bad(120, 40, '406');
      },
      bot: () =>
        !hold &&
        slot(angle + speed() * 3) === want &&
        slot(angle - speed() * 3) === want
          ? ['go']
          : [],
      draw(p) {
        const [cx, cy, r] = [150, 72, 58];
        p.box(cx - 24, 126, 48, 14, '#34559a', K, '#7ac0ff');
        p.disc(cx, cy, r + 6, K);
        p.disc(cx, cy, r + 5, '#e0a040');
        p.disc(cx, cy, r + 1, K);
        for (let y = -r; y < r; y++) {
          const half = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2));
          let start = -half;
          let was = slot(Math.atan2(start, -y));
          for (let x = -half; x <= half; x++) {
            const n = x === half ? -1 : slot(Math.atan2(x, -y));
            if (n === was) continue;
            p.rect(
              cx + start,
              cy + y,
              x - start,
              1,
              was === want ? kinds[was][1] : was % 2 ? '#e8dcc0' : '#f4ecd8'
            );
            start = x;
            was = n;
          }
        }
        kinds.forEach(([name], i) => {
          const a = (i / 5) * TAU;
          p.text(
            name === 'msgpack' ? 'msg' : name,
            cx + Math.sin(a) * 39,
            cy - Math.cos(a) * 39 - 6,
            K,
            { align: 'center' }
          );
        });
        needle(p, cx, cy, angle);
        p.rect(43, 42, 3, 98, '#8d93a6');
        paper(p, 8, 42, 72, 46);
        p.rect(9, 43, 5, 44, kinds[want][1]);
        p.text('Accept:', 20, 46, '#8a7a8a');
        p.head(kinds[want][0], 20, 66, '#26407a');
      },
    };
  },
};
const needle = art(13, 64, 6.5, 53.5, (p) => {
  for (let y = 0; y < 60; y++) {
    const half = y < 10 ? Math.floor(y / 2) : 2;
    p.rect(6 - half - 1, y, half * 2 + 3, 1, K);
    if (y) p.rect(6 - half, y, half * 2 + 1, 1, '#e23d3d');
  }
  p.rect(5, 8, 1, 50, '#ff8a80');
  p.disc(6, 53, 6, K);
  p.disc(6, 53, 5, '#ffc93d');
  p.disc(5, 52, 2, '#fff0a8');
});

const ARROW = [
  '.........k.........',
  '........kwk........',
  '.......kwck........',
  '......kwcck........',
  '.....kwccckkkkkkk..',
  '....kwccccwwwwwwwk.',
  '...kwcccccccccccck.',
  '..kwccccccccccccck.',
  '.kwcccccccccccccck.',
  '..kdccccccccccccck.',
  '...kdcccccccccccck.',
  '....kdccccdddddddk.',
  '.....kdccckkkkkkk..',
  '......kdcck........',
  '.......kdck........',
  '........kdk........',
  '.........k.........',
];
/** Left, down, up and right, in any colour. */
/** The lid over the pizza from above: a rolled rim, and a bar to lift it. */
const cloche = art(96, 96, 48, 48, (p) => {
  for (const [r, c] of [
    [47, K],
    [46, '#7d8494'],
    [44, '#e8ecf4'],
    [42, '#9aa1b0'],
    [40, '#b8bfcc'],
    [30, '#c8ced9'],
    [18, '#d8dde6'],
  ] as const)
    p.disc(48, 48, r, c);
  // Light from the top left, and its last bit on the far side.
  for (let i = 0; i < 60; i++) {
    const a = -2.75 + (i / 60) * 1.15;
    for (const [r, n] of [
      [34, 4],
      [25, 2],
    ] as const)
      p.rect(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, n, n, '#ffffff');
    const b = a + Math.PI;
    p.rect(48 + Math.cos(b) * 36, 48 + Math.sin(b) * 36, 2, 2, '#8d94a4');
  }
  // Screws, and the bar with its shadow.
  p.round(31, 47, 36, 9, 3, '#9aa1b0');
  for (const x of [30, 58]) {
    p.disc(x + 4, 48, 6, K);
    p.disc(x + 4, 48, 5, '#d98a1f');
    p.disc(x + 3, 47, 2, '#ffe08a');
  }
  p.round(33, 44, 30, 8, 3, K);
  p.rect(34, 45, 28, 6, '#8a4a2a');
  p.rect(35, 45, 26, 2, '#c8805a');
});
const arrows = [0, -Math.PI / 2, Math.PI / 2, Math.PI].map((turn) => {
  const made = new Map<string, () => HTMLCanvasElement>();
  return (p: Pen, x: number, y: number, c: string) => {
    let it = made.get(c);
    if (!it) {
      it = figure(ARROW, { k: K, w: '#ffffff', c, d: '#5a3a7a' });
      made.set(c, it);
    }
    const sprite = it();
    p.at(x, y, () => {
      p.g.rotate(turn);
      p.g.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    });
  };
});
/* The music room: a tune, four lanes. */
export const names = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];
const freq = (note: string) =>
  440 *
  2 **
    ((names.indexOf(note.slice(0, -1)) + Number(note.slice(-1)) * 12 - 57) /
      12);
let lastSong = -1;
export const rhythm: Rules = {
  title: 'Jukebox hero',
  how: ['Hit the notes as they land.', '← ↓ ↑ → or tap the lanes'],
  goal: 30,
  lives: 0,
  start: (s) => {
    let pick = s.int(0, songs.length - 1);
    if (pick === lastSong) pick = (pick + 1) % songs.length;
    lastSong = pick;
    const song = songs[pick];
    const each = 3600 / song.speed;
    const LEAD = 110;
    const words = song.lead.split(' ');
    const lead: {
      at: number;
      pitch: number;
      lane: number;
      long: number;
      state: '' | 'hit' | 'miss';
    }[] = [];
    let beat = 0;
    let lane = 1;
    let before = 0;
    for (let i = 0; i < words.length; i += 2) {
      const long = Number(words[i + 1]);
      if (words[i] !== '-') {
        const pitch = freq(words[i]);
        // Follows the tune: up goes right, down goes left.
        const move = pitch > before ? 1 : pitch < before ? -1 : 0;
        if (before) lane = (lane + move + 4) % 4;
        before = pitch;
        // Only what falls on a beat has to be played.
        lead.push({
          at: LEAD + beat * each,
          pitch,
          lane: beat % 2 ? -1 : lane,
          long,
          state: '',
        });
      }
      beat += long;
    }
    const bass = song.bass.split(' ').map(freq);
    const finish = LEAD + beat * each + 40;
    const chart = lead.filter((n) => n.lane >= 0);
    s.goal = Math.ceil(chart.length * 0.6);
    let combo = 0;
    let best = 0;
    let tick = -1;
    const glow = [0, 0, 0, 0];
    const keys: Key[] = ['left', 'down', 'up', 'right'];
    const X = (n: number) => 68 + n * 28;
    const LINE = 128;
    let at = X(1.5);
    let hop = 0;
    let goal = at;
    const play = (n: (typeof lead)[number], loud: number) =>
      s.sound.pitch(n.pitch, (n.long * each) / 60 + 0.08, loud, 'square');
    return {
      step({ hit, click, mouse }) {
        glow.forEach((g, i) => (glow[i] = Math.max(0, g - 0.09)));
        at += (goal - at) * 0.35;
        if (hop) hop--;
        const now = Math.floor((s.t - LEAD) / (each * 2));
        if (now !== tick && s.t >= LEAD && s.t < finish - 40) {
          tick = now;
          const note = bass[Math.floor(now / 2) % bass.length];
          s.sound.pitch(now % 2 ? note * 1.5 : note, 0.22, 0.3, 'triangle');
        }
        for (const note of lead) {
          if (note.state) continue;
          if (note.lane < 0 && s.t >= note.at) {
            note.state = 'hit';
            play(note, combo ? 0.16 : 0.05);
          } else if (s.t > note.at + 9) {
            note.state = 'miss';
            combo = 0;
          }
        }
        const lanes = keys.flatMap((key, i) => (hit.has(key) ? [i] : []));
        if (click && mouse)
          lanes.push(clamp(Math.floor((mouse.x - 54) / 28), 0, 3));
        for (const lane of lanes) {
          glow[lane] = 1;
          hop = 10;
          goal = X(lane);
          const note = chart.find(
            (n) => !n.state && n.lane === lane && Math.abs(n.at - s.t) <= 9
          );
          if (!note) {
            s.sound.clink();
            combo = 0;
            continue;
          }
          note.state = 'hit';
          play(note, 0.24);
          best = Math.max(best, ++combo);
          s.score++;
          const off = Math.abs(note.at - s.t);
          s.pop(
            X(lane),
            LINE - 8,
            off < 4 ? 'perfect' : 'good',
            off < 4 ? '#ffc93d' : '#8fe06a'
          );
        }
        if (s.t > finish) s.end(s.score >= s.goal);
      },
      bot: () =>
        chart
          .filter((n) => !n.state && Math.abs(n.at - s.t) < 1)
          .map((n) => keys[n.lane]),
      hero: () => ({
        x: at,
        y: 140 - Math.sin((hop / 10) * Math.PI) * 7,
        pose: hop ? 'jump' : 'stand',
      }),
      draw(p) {
        const cs = ['#ff6a8a', '#ffc93d', '#6ac8ff', '#7ae08a'];
        const on = Math.floor(s.t / 12);
        // The front of a big jukebox: lamps around the lanes, records below.
        p.box(40, -16, 140, 156, '#8a2f5a', K, '#e06a9a', '#5a1c3a');
        p.box(46, -10, 128, 150, '#241236', K, '#5a3a7a');
        for (let i = 0; i < 12; i++)
          for (const x of [41, 175])
            p.box(
              x,
              -10 + i * 12,
              4,
              9,
              cs[(i + on) % 4],
              K,
              'rgba(255,255,255,0.6)'
            );
        for (let i = 0; i < 10; i++)
          p.box(
            47 + i * 13,
            -15,
            9,
            4,
            cs[(i + on) % 4],
            K,
            'rgba(255,255,255,0.6)'
          );
        for (let i = 0; i < 4; i++) {
          p.rect(X(i) - 13, -9, 26, PH + 9, i % 2 ? '#1a0c2a' : '#2a1842');
          p.g.save();
          p.g.globalAlpha = glow[i] * 0.4;
          p.rect(X(i) - 13, -9, 26, LINE + 9, cs[i]);
          p.g.restore();
        }
        p.rect(54, LINE - 1, 112, 2, 'rgba(255,255,255,0.35)');
        for (let i = 0; i < 4; i++) {
          const press = glow[i] > 0.6 ? 1 : 0;
          panel(
            p,
            X(i) - 13,
            LINE - 10 + press,
            26,
            21 - press,
            ['#241236', glow[i] > 0.2 ? '#6a4a8a' : '#3a2450', cs[i]],
            false
          );
          arrows[i](p, X(i), LINE + press, glow[i] > 0.2 ? cs[i] : '#5a3a7a');
        }
        for (const { at, lane: n, state } of chart) {
          const y = LINE - (at - s.t) * 1.35;
          if (state === 'hit' || y < -4 || y > PH - 5) continue;
          arrows[n](p, X(n), y, state ? '#5a4a6a' : cs[n]);
        }
        const title = song.title;
        board(p, 181, -10, 64, 120, '#241236', '#8a2f5a');
        ticker(p, title, 185, -3, 56, s.t / 60, CREAM);
        p.text(song.by.split(' ')[0], 213, 10, '#c8a8e8', { align: 'center' });
        p.rect(192, 27, 42, 1, '#5a3a7a');
        p.head(String(combo), 213, 36, combo > 9 ? '#ffc93d' : CREAM, {
          align: 'center',
          scale: 2,
        });
        p.text('in a row', 213, 66, '#c8a8e8', { align: 'center' });
        p.text(`best ${best}`, 213, 84, '#c8a8e8', {
          align: 'center',
        });
        p.box(24, 6, 10, 134, '#8a2f5a', K, '#e06a9a', '#5a1c3a');
        p.box(26, 8, 6, 124, '#1a0c2a', K);
        const u = clamp(s.t / finish, 0, 1);
        p.rect(27, 9 + 122 * (1 - u), 4, 122 * u, '#b08aff');
      },
    };
  },
};
