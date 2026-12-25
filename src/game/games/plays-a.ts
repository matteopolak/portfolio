/* Minigames for the jobs and half of the projects. */
import { bearBody, bearFace, bearFists, bearHead } from '../art/bear.ts';
import { fanBodies as fans } from '../art/beings.ts';
import {
  craneFront,
  cubeBalloon,
  hoopBoard,
  hoopFoot,
  mailbox,
  publisher,
} from '../art/fittings.ts';
import { scanner, truck } from '../art/freight.ts';
import { drawNearWing, drawOwl, owlSpots, type OwlPose } from '../art/owl.ts';
import {
  bigStamp,
  inkMark,
  sheet,
  crumpled,
  paperBall,
  modelHead,
  desktop,
  rotor,
  goodsKinds,
  crates,
  goodsAlone,
  beltPart,
  beltWheel,
  beltLeg,
  craneBack,
  railPart,
  bubble,
  TILE,
  pipePlate,
  pipeArt,
  flag,
  letter,
  pipeWall,
  logArt,
  sawBlade,
  sawLift,
  sawPost,
  millTop,
  trough,
  chainLink,
  CUBE,
  cubes,
  HOUR,
  DAY,
  book,
  bookcase,
  dayLid,
  bookBox,
  basketball,
  hoopPole,
  boarding,
  powerTube,
  miceArt,
  mouseFoot,
  codeSign,
  stump,
  capsule,
  glassTube,
  glassShine,
  tubeRing,
  slide,
  chests,
  foodNames,
  foods,
  foodBits,
  pizza,
  foodHook,
  cafeTable,
  oven,
  hole,
  hatch,
  pantry,
  FORMATS,
  WHEEL,
  wheelRim,
  formatWheel,
  wheelHub,
  wheelStand,
  planes,
  planeTags,
  jukebox,
  neon,
  vinyl,
  toneArm,
  pads,
  speakerBox,
  speakerCone,
  tuneSign,
  type Good,
} from '../art/art-a.ts';
import {
  arrow,
  CREAM,
  ease,
  figure,
  fire,
  inside,
  K,
  span,
  ticker,
} from '../engine/parts.ts';
import { blend, hash, type Pen } from '../engine/pix.ts';
import { drawCannon, drawTarget, magnet, posts } from '../art/props.ts';
import { drawMouth, drawStrips, pushed, type Mouth } from '../art/strips.ts';
import { drawLetter, SALVOS, salvoAngle, type Loose } from './party.ts';
import { PH, PW, type Key, type Rules, type View } from './play.ts';
import { songs } from './songs.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

/* Microsoft AI: of all that a model answers, one is right. */
/** The sheets on the desk, and where the stamp waits behind them. */
const SHEET = { x: 36, step: 56, y: 107 };
const REST = 92;
/** Things that models like to get wrong. */
const COUNTS = [
  ['r', 'strawberry', 3],
  ['a', 'banana', 3],
  ['s', 'mississippi', 4],
  ['e', 'bookkeeper', 3],
  ['l', 'parallel', 3],
  ['p', 'apple pie', 3],
  ['o', 'chocolate', 2],
] as const;
export const judge: Rules = {
  title: 'Be the judge',
  how: ['Stamp the answer that is right.', '← → hops, space stamps'],
  goal: 8,
  lives: 3,
  start: (s) => {
    let counted = -1;
    const make = () => {
      const kind =
        s.score && s.random() < 0.3 ? 3 : s.int(0, s.score > 3 ? 2 : 1);
      let small = '';
      let big: string;
      let right: number;
      let off = [-10, -2, -1, 1, 2, 10];
      if (kind === 3) {
        counted = (counted + s.int(1, COUNTS.length - 1)) % COUNTS.length;
        const [letter, word, n] = COUNTS[counted < 0 ? 0 : counted];
        [small, big, right] = [`how many ${letter}`, word, n];
        off = [-1, 1, 2, 3];
      } else {
        const [a, b] = [s.int(3, 12), s.int(2, 9)];
        right = [a + b, a * b, a * 2 - b][kind];
        big = [`${a} + ${b}`, `${a} x ${b}`, `${a} x 2 - ${b}`][kind];
      }
      const wrong = off
        .filter((by) => right + by >= 0)
        .sort(() => s.random() - 0.5)
        .slice(0, 3);
      const good = s.int(0, 3);
      const says = wrong.map((by) => right + by);
      says.splice(good, 0, right);
      return { small, big, good, says };
    };
    let asked = make();
    let t = 0;
    let time = 0;
    /** Ticks since he jumped to stamp, or since the time ran out. */
    let gone = 0;
    let late = false;
    let at = 1;
    let x = SHEET.x + SHEET.step;
    let from = x;
    let hop = 99;
    /** Pressed too early: does it as soon as he has landed. */
    let next = false;
    const spot = (n: number) => SHEET.x + n * SHEET.step;
    const DOWN = 15;
    const DEAL = 26;
    const HOP = 11;
    const limit = () => 420 - s.score * 20;
    const right = () => at === asked.good && !late;
    const go = (to: number) => {
      if (to < 0 || to > 3 || to === at) return;
      at = to;
      from = x;
      hop = 0;
      s.sound.swing();
    };
    /** Where the stamp is: its foot, and how stretched it is. */
    const stamp = () => {
      let [y, tall] = [REST, 1 + Math.sin(s.t / 13) * 0.015];
      if (hop < HOP) {
        const u = hop / HOP;
        y -= Math.sin(u * Math.PI) * 9;
        tall += Math.sin(u * Math.PI * 2) * 0.1;
      } else if (hop < HOP + 9)
        tall -= Math.sin(((hop - HOP) / 9) * Math.PI) * 0.16;
      if (gone && !late) {
        // Ducks, leaps, hits, and hops back when the ink has had a moment.
        const up = span(gone, 4, 10) - (Math.max(0, gone - 9) / 6) ** 2;
        if (gone <= 4) tall = 1 - (gone / 4) * 0.2;
        else if (gone < DOWN) {
          y = REST - Math.max(0, up) * 12;
          if (gone > 9) y += ((gone - 9) / 6) ** 2 * (SHEET.y + 9 - REST);
          tall = 1.14;
        } else if (gone < 34) {
          y = SHEET.y + 9;
          const since = gone - DOWN;
          tall = 1 - Math.cos(since * 0.55) * 0.34 * Math.exp(-since / 5);
        } else if (gone < 46) {
          const u = (gone - 34) / 12;
          y = SHEET.y + 9 + (REST - SHEET.y - 9) * ease(u);
          y -= Math.sin(u * Math.PI) * 16;
          tall = 1 + Math.sin(u * Math.PI * 2) * 0.08;
        }
      }
      return { y, tall };
    };
    return {
      mark: () => ({ x: PW / 2, y: 10 }),
      step({ hit, click, mouse }) {
        t++;
        hop++;
        x = from + (spot(at) - from) * ease(hop / HOP);
        if (t < 24 && t % 6 === 2) s.sound.clink();
        if (gone) {
          gone++;
          if (gone === DOWN && !late) {
            s.sound.dig();
            s.sound.boom();
            s.thud(14);
            if (right()) s.good(x, 60);
            else s.bad(x, 60, 'not that one');
          }
          if (gone > 74) {
            asked = make();
            t = time = gone = 0;
            late = false;
          }
          return;
        }
        if (t > DEAL && ++time > limit()) {
          late = true;
          gone = 1;
          return s.bad(PW / 2, 60, 'too slow');
        }
        if (click && mouse) {
          go(clamp(Math.round((mouse.x - SHEET.x) / SHEET.step), 0, 3));
          next = true;
        } else {
          go(at + Number(hit.has('right')) - Number(hit.has('left')));
          if (hit.has('go') || hit.has('down')) next = true;
        }
        if (!next || hop < HOP || t < DEAL) return;
        next = false;
        gone = 1;
      },
      bot() {
        if (gone || t < DEAL + 22 || hop < HOP + 3) return [];
        return [at === asked.good ? 'go' : at < asked.good ? 'right' : 'left'];
      },
      hero: () => {
        const { y, tall } = stamp();
        return {
          x,
          y: y - 41 * tall + 1,
          pose:
            gone && !late && gone < DOWN
              ? gone < 5
                ? 'crouch'
                : 'jump'
              : gone >= DOWN && gone < DOWN + 7 && !late
                ? 'crouch'
                : 'stand',
        };
      },
      draw(p) {
        // The model hangs from the ceiling and thinks.
        const shock = gone >= (late ? 1 : DOWN) ? gone - (late ? 1 : DOWN) : -1;
        const bob =
          Math.sin(s.t / 24) * 1.5 +
          (shock >= 0 ? Math.sin(shock * 0.5) * 5 * Math.exp(-shock / 9) : 0);
        const hx = PW / 2;
        const hy = -28 + bob;
        // Two rotors, seen from the side, so they only get narrow and wide.
        for (const side of [-1, 1])
          rotor(p, hx + side * 32, hy - 5, 0, Math.cos(s.t * 0.7 + side), 1);
        modelHead(p, hx, hy);
        const happy = shock >= 0 && right();
        const sad = shock >= 0 && !right();
        // It looks where he is.
        // Beside a long question there is less room for its eyes.
        const [apart, wide] = asked.small ? [38, 2.6] : [34, 4];
        const look = clamp((x - hx) / 28, 1 - wide, wide - 1);
        const shut = s.t % 170 < 6;
        for (const side of [-1, 1]) {
          const ex = hx + side * apart;
          if (happy) {
            p.line(ex - wide, hy + 15, ex, hy + 11, '#8fffe0', 2);
            p.line(ex, hy + 11, ex + wide, hy + 15, '#8fffe0', 2);
          } else if (sad) {
            p.line(ex - 3, hy + 10, ex + 3, hy + 16, '#ff8a80', 2);
            p.line(ex + 3, hy + 10, ex - 3, hy + 16, '#ff8a80', 2);
          } else {
            p.ellipse(ex + look, hy + 14, wide, shut ? 1 : 5, '#8fffe0');
            if (!shut) p.rect(ex + look - 2, hy + 11, 2, 2, '#ffffff');
          }
        }
        if (asked.small) {
          p.text(asked.small, hx, hy + 8, '#7ac8b8', { align: 'center' });
          p.head(asked.big, hx, hy + 24, '#fff4dc', { align: 'center' });
        } else p.head(asked.big, hx, hy + 20, '#fff4dc', { align: 'center' });
        // Its lamps go out as the time runs out.
        const left = 1 - time / limit();
        for (let i = 0; i < 6; i++) {
          const on = left * 6 > i && (left > 0.34 || s.t % 16 < 10);
          const lx = hx - 25 + i * 10;
          p.disc(lx, hy + 43, 3, K);
          p.disc(
            lx,
            hy + 43,
            2,
            on ? (left > 0.34 ? '#8fe06a' : '#ff6a5c') : '#403a52'
          );
          if (on) p.rect(lx - 1, hy + 41, 1, 1, '#ffffff');
        }

        desktop(p, PW / 2, 91);
        asked.says.forEach((n, i) => {
          // Out of the slot one after another; it lands flat.
          const came = clamp((t - i * 5) / 13, 0, 1);
          if (!came) return;
          const u = ease(came);
          let px = hx + (spot(i) - hx) * u;
          let py = hy + 50 + (SHEET.y - hy - 50) * u * u;
          let turn = Math.sin(came * Math.PI) * (i < 2 ? 0.7 : -0.7);
          let size = 0.35 + 0.65 * u;
          const land = t - i * 5 - 13;
          if (land > 0 && land < 8) size += Math.sin((land / 8) * 3.1) * 0.05;
          const best = i === asked.good;
          const done = gone - (best && !happy ? 40 : 34) - (i % 3) * 3;
          if (best && sad) turn += Math.sin(gone * 0.8) * 0.06;
          if (done > 0 && best && happy) {
            // Goes back up as an example.
            const v = ease(done / 22);
            px += (hx - px) * v;
            py += (hy + 50 - py) * v * v - Math.sin(v * 3.1) * 8;
            size = 1 - v * 0.75;
            turn = Math.sin(v * 3.1) * 0.5;
            if (done > 22) return;
          } else if (done > 0) {
            // Crumples in a few jerks, then bounces off the desk as a ball.
            const way = i < 2 ? -1 : 1;
            const stage = Math.floor(done / 4);
            const jerk = Math.exp(-(done % 4) * 0.8);
            if (stage < crumpled.length) {
              crumpled[stage](
                p,
                px + Math.sin(done * 2.3) * 1.5,
                py - stage * 2,
                turn + way * stage * 0.12,
                1 + jerk * 0.08,
                1 - jerk * 0.1
              );
              return;
            }
            const fly = done - crumpled.length * 4;
            const jump =
              6 * Math.exp(-fly / 6) +
              Math.abs(Math.sin(fly / 7)) * 14 * Math.exp(-fly / 40);
            paperBall(p, px + way * fly * 5.4, py - jump, (way * fly) / 6, 1);
            return;
          }
          // The one he stands behind is up a bit.
          if (i === at && !gone && land > 8) py -= 2;
          // Pressed down by the blow, and the others jump.
          if (shock >= 0 && shock < 14 && !late && i !== at)
            py -= Math.sin((shock / 14) * Math.PI) * 4;
          sheet(p, px, py, turn, size);
          p.g.save();
          p.g.translate(p.snap(px), p.snap(py));
          p.g.rotate(turn);
          p.g.scale(size, size);
          const picked = i === at && gone >= DOWN && !late;
          p.head(`${n}`, 0, -6, best && sad ? '#2f9a4a' : '#3a2a3a', {
            align: 'center',
          });
          if (picked) inkMark(p, 1, 0, -0.1, 1, 0.9);
          p.g.restore();
        });
        // Where it would hit.
        if (!gone && t > DEAL) {
          const lift = Math.sin(s.t / 9) * 1.5;
          for (const side of [-1, 1])
            for (let i = 0; i < 4; i++)
              p.rect(
                spot(at) + side * (31 + lift - i) - 1,
                SHEET.y - 4 + i,
                2,
                8 - i * 2,
                '#ffd75c'
              );
        }
        const { y, tall } = stamp();
        const low = gone >= 10 && gone < 40 && !late;
        p.g.globalAlpha = 0.3;
        p.ellipse(x, low ? SHEET.y + 9 : REST, 20, 4, K);
        p.g.globalAlpha = 1;
        bigStamp(p, x, y, 0, 2 - tall, tall);
        // Ink and dust fly out from under it.
        if (shock >= 0 && shock < 22 && !late)
          for (let i = 0; i < 18; i++) {
            const side = i % 2 ? 1 : -1;
            const far = shock * (0.9 + hash(i, 4) * 1.9);
            const size = shock > 14 ? 1 : i % 3 ? 2 : 3;
            p.rect(
              x + side * (20 + far),
              SHEET.y +
                8 -
                shock * (0.5 + hash(i, 6) * 2.2) +
                shock ** 2 * 0.12,
              size,
              size,
              i % 3 ? (happy ? '#58bc5c' : '#e44c44') : '#fff4dc'
            );
          }
      },
    };
  },
};

/** The doors of the two scanners, over the belt. */
const SCANNERS = [
  [10, 1],
  [148, -1],
].map(([x, way]): Mouth => ({
  x,
  y: 121,
  high: 41,
  way: way as Mouth['way'],
  colors: ['#1c4248', '#2f7f86', '#7ac0b8'],
}));
/* Shopify: a crane with a magnet that loads what was ordered. */
export const claw: Rules = {
  title: 'Pick and pack',
  // As far as what the driver says.
  wide: 32,
  how: [
    'Load what the driver wants.',
    'The arrows move the magnet, space turns it on or off',
  ],
  goal: 6,
  lives: 3,
  start: (s) => {
    const HIGH = 14;
    const LOW = 78;
    /** From the magnet down to the bottom of a crate in it. */
    const HANG = 42;
    const BELT = 120;
    const BED = 126;
    /** Where the truck stands, and the last place it can be loaded from. */
    const PACK = 210;
    const END = 146;
    let want = s.pick(goodsKinds);
    let belt: { x: number; kind: Good; bounce: number }[] = [];
    for (let i = 0; i < 4; i++)
      belt.push({ x: 122 - i * 44, kind: s.pick(goodsKinds), bounce: 0 });
    /** The trolley, and the magnet on its cable; `on` is its current. */
    const arm = { x: 90, vx: 0, y: 30, vy: 0, turn: 0, spin: 0, on: 0 };
    let power = false;
    /** What hangs on it, and how far that still is from its place there. */
    let got: { kind: Good; dx: number; dy: number } | undefined;
    /** How far down it can go: over the scanner, and into the truck. */
    const deepest = (x: number) => {
      const over = got ? 26 : 44;
      if (x < 145) return LOW + (over - LOW) * clamp((x - 104) / 30, 0, 1);
      return over + ((got ? 56 : 74) - over) * clamp((x - 178) / 20, 0, 1);
    };
    /** That far below the magnet, the way it points when it swings. */
    const under = (far: number) => ({
      x: arm.x - Math.sin(arm.turn) * (arm.y - 6 + far),
      y: 6 + Math.cos(arm.turn) * (arm.y - 6 + far),
    });
    /** Takes what is right under it, on the belt or on its way down. */
    const pull = () => {
      const { x: mx, y: bottom } = under(HANG);
      const near = (x: number, y: number) =>
        Math.abs(x - mx) < 15 && y - bottom > -8 && y - bottom < 22;
      const take = (kind: Good, x: number, y: number) => {
        got = { kind, dx: x - mx, dy: y - bottom };
        s.sound.dig();
        s.thud(5);
      };
      if (loose && !loose.off && loose.vy >= 0 && near(loose.x, loose.y)) {
        take(loose.kind, loose.x, loose.y);
        loose = undefined;
        return;
      }
      const next = belt.findIndex(
        ({ x }) => x < END && x > 22 && near(x, BELT)
      );
      if (next < 0) return;
      const [it] = belt.splice(next, 1);
      take(it.kind, it.x, BELT);
    };
    interface Loose {
      x: number;
      y: number;
      vx: number;
      vy: number;
      kind: Good;
      off: number;
    }
    /** Let go of: on its way into the truck, or back to the belt. */
    let loose: Loose | undefined;
    /** The truck: ticks since it came, since it was loaded, and its springs. */
    const car = { came: 60, left: 0, paint: s.int(0, 3), press: 0, v: 0 };
    let load: Good | undefined;
    /** The wrong one is thrown out again. */
    let anger = 0;
    let aim: { x: number; y: number } | undefined;
    let seen = { x: -1, y: -1 };
    const speed = () => 0.6 + s.score * 0.06;
    const COME = 44;
    const carX = () =>
      PACK +
      (1 - ease(car.came / COME)) * 230 +
      (car.left > 14 ? ((car.left - 14) / 6) ** 2 * 3.4 : 0);
    const ready = () => car.came >= COME && !car.left;
    const packed = (it: Loose) => {
      car.v = 2.4;
      s.sound.bounce();
      s.thud(8);
      if (it.kind !== want) {
        // The springs of the truck send it flying.
        anger = 50;
        Object.assign(it, { y: BED - 2, vy: -4.6, vx: 1.6, off: 0.01 });
        loose = it;
        return s.bad(PACK, 44, 'wrong one');
      }
      load = it.kind;
      loose = undefined;
      car.left = 1;
      s.good(PACK, 60);
    };
    const land = (it: Loose) => {
      it.vy += 0.32;
      const was = it.y;
      it.y += it.vy;
      it.x += it.vx;
      it.off += it.off ? 0.14 : 0;
      if (it.off) {
        if (it.y > PH + 60) loose = undefined;
        return;
      }
      if (Math.abs(it.x - PACK) < 20 && ready()) {
        // Between the sides of the bed.
        if (it.y > 92) it.x += (PACK - it.x) * 0.4;
        it.vx *= 0.9;
        if (it.y >= BED) packed(it);
        return;
      }
      if (it.y < BELT || was > BELT + 6) {
        if (it.y > PH) {
          it.off = 0.01;
          it.vy = -2.4;
          it.vx = -0.8;
        }
        return;
      }
      if (it.x > END) return;
      s.sound.clink();
      if (belt.every(({ x }) => Math.abs(x - it.x) > 30)) {
        belt.push({ x: it.x, kind: it.kind, bounce: 9 });
        loose = undefined;
        return;
      }
      // No room there: it topples off the belt.
      it.off = 0.01;
      it.vy = -2.4;
      it.vx = 0.8;
    };
    return {
      mark: () => ({ x: carX(), y: 90 }),
      step({ held, hit, click, mouse }) {
        if (anger) anger--;
        car.came++;
        car.v += -car.press * 0.16;
        car.v *= 0.86;
        car.press += car.v;
        if (car.left && ++car.left > 62 && !s.won) {
          want = s.pick(goodsKinds.filter((each) => each !== want));
          load = undefined;
          Object.assign(car, { came: 0, left: 0, paint: car.paint + 1 });
        }
        for (const item of belt) {
          item.x += speed();
          if (item.bounce) item.bounce--;
        }
        belt = belt.filter(({ x }) => x < 182);
        const first = Math.min(PW, ...belt.map(({ x }) => x));
        if (first > 6) {
          // What is wanted comes by often enough.
          const due = !belt.some(({ x, kind }) => x < 80 && kind === want);
          belt.push({
            x: Math.min(first - 40, -40),
            kind: due && s.random() < 0.6 ? want : s.pick(goodsKinds),
            bounce: 0,
          });
        }
        if (loose) land(loose);

        // It goes by keys, or to where the pointer moves.
        const way = Number(held.has('right')) - Number(held.has('left'));
        const down = Number(held.has('down')) - Number(held.has('up'));
        if (way || down) aim = undefined;
        else if (mouse && (mouse.x !== seen.x || mouse.y !== seen.y))
          aim = { x: mouse.x, y: mouse.y - 14 };
        if (mouse) seen = { x: mouse.x, y: mouse.y };
        const was = arm.vx;
        const to = (at: number, v: number, far: number) =>
          clamp((far - at) * 0.02 - v * 0.2, -0.24, 0.24);
        const push = aim ? to(arm.x, arm.vx, aim.x) : way * 0.24;
        const reel = aim ? to(arm.y, arm.vy, aim.y) : down * 0.22;
        arm.vx = clamp(arm.vx + push, -2.7, 2.7) * (push ? 1 : 0.84);
        arm.vy = clamp(arm.vy + reel, -2.4, 2.4) * (reel ? 1 : 0.8);
        const x = clamp(arm.x + arm.vx, 30, PACK + 6);
        if (x !== arm.x + arm.vx) arm.vx = 0;
        arm.x = x;
        // Lifted over whatever is in its way.
        const y = clamp(arm.y + arm.vy, HIGH, deepest(x));
        if (y !== arm.y + arm.vy) arm.vy = 0;
        arm.y += clamp(y - arm.y, -5, 3);
        // It hangs, so it swings: against every push, and longer when low.
        arm.spin += (arm.vx - was) * 0.02 - arm.turn * 0.022;
        arm.spin *= 0.95;
        arm.turn = clamp(arm.turn + arm.spin, -0.32, 0.32);

        if (hit.has('go') || click) {
          power = !power;
          s.sound.press();
          if (!power && got) {
            // Lets go of it, right where it hangs and as fast as it is.
            const from = under(HANG);
            loose = {
              x: from.x + got.dx,
              y: from.y + got.dy,
              vx: arm.vx * 0.6,
              vy: Math.max(0, arm.vy * 0.6),
              kind: got.kind,
              off: 0,
            };
            got = undefined;
            s.sound.clink();
          }
        }
        if (power && !got) pull();
        arm.on += (Number(power) - arm.on) * 0.3;
        if (got) {
          got.dx *= 0.8;
          got.dy *= 0.72;
        }
      },
      bot() {
        const keys: Key[] = [];
        const go = (x: number, y: number, near = 2) => {
          if (Math.abs(arm.x - x) > near)
            keys.push(arm.x < x ? 'right' : 'left');
          if (Math.abs(arm.y - y) > 3) keys.push(arm.y < y ? 'down' : 'up');
        };
        const flip = s.t % 2 ? (['go'] as const) : [];
        const still = Math.abs(arm.vx) < 0.4 && Math.abs(arm.turn) < 0.07;
        if (got) {
          const right = got.kind === want;
          go(right ? PACK - 2 : 70, right ? 40 : 60, 4);
          const there = right
            ? Math.abs(arm.x - PACK) < 8 && ready()
            : arm.x < 110;
          return there && still ? [...flip] : keys;
        }
        const next = belt
          .filter(({ kind, x }) => kind === want && x > 26 && x < END - 30)
          .toSorted((a, b) => Math.abs(a.x - arm.x) - Math.abs(b.x - arm.x))[0];
        if (!next || loose) {
          go(70, 44, 4);
          return power ? [...flip] : keys;
        }
        const close = Math.abs(next.x - arm.x) < 9;
        if (close && arm.y > 60 && !power) return [...flip];
        go(next.x + 6, close ? LOW : 46);
        return keys;
      },
      hero: () => ({ x: arm.x - 1, y: -5, flip: arm.vx < -0.3 }),
      front: (p) => craneFront(p, arm.x, 3),
      draw(p) {
        for (let x = -24; x < PW + 24; x += 24) railPart(p, x, -44);
        // The belt, on legs with wheels between them.
        for (const x of [32, 79, 126]) beltLeg(p, x, BELT + 6);
        const ran = s.t * speed();
        for (let x = 0; x < 168; x += 24) beltPart(p, x, BELT - 1);
        for (let x = 10; x < 160; x += 14) beltWheel(p, x, BELT + 7, ran / 4.5);
        for (let i = 0; i < 10; i++)
          p.rect((ran + i * 16) % 160, BELT + 1, 7, 1, '#6f6884');
        const mouths = SCANNERS.map((mouth) => ({
          mouth,
          lean: pushed(
            mouth,
            belt.map(({ x }) => [x - 15, x + 15])
          ),
        }));
        for (const { mouth, lean } of mouths)
          drawMouth(p, mouth, lean, s.t / 60);
        // Only between the two scanners: they come out of one and stay in the other.
        inside(p, -6, 0, 170, PH, () => {
          for (const { x, kind, bounce } of belt)
            crates[kind](
              p,
              x,
              BELT - Math.abs(Math.sin((bounce / 9) * 6.28)) * bounce * 0.7,
              0,
              1 + (bounce > 6 ? 0.08 : 0),
              1 - (bounce > 6 ? 0.1 : 0)
            );
        });
        for (const { mouth, lean } of mouths)
          drawStrips(p, mouth, lean, s.t / 60);
        scanner(p, 164, PH, -1);
        scanner(p, -6, PH, 1);

        // The truck, whose driver says what it came for.
        const cx = carX();
        const rumble = car.left > 14 || car.came < COME ? s.t % 4 < 2 : false;
        const fallsIn =
          loose && !loose.off && Math.abs(loose.x - PACK) < 20 && ready();
        // Out of the dark, if there is no rock to come from.
        p.g.save();
        p.g.globalAlpha = clamp((400 - cx) / 50, 0, 1);
        truck(p, cx, PH, car.paint, car.press - (rumble ? 1 : 0), () => {
          if (load) crates[load](p, cx, BED);
          if (fallsIn && loose) crates[loose.kind](p, loose.x, loose.y);
        });
        p.g.restore();
        if (rumble)
          for (let i = 0; i < 4; i++) {
            const u = ((s.t + i * 5) % 20) / 20;
            const r = 2 + u * 4;
            p.disc(
              cx - 28 - u * 18,
              PH - 6 - u * 9,
              r,
              `rgba(216,208,200,${0.7 - u * 0.7})`
            );
          }
        const says = ease((car.came - COME) / 8) * (1 - ease(car.left / 8));
        if (says > 0.05) {
          const wag = anger
            ? Math.sin(anger) * 0.12
            : Math.sin(s.t / 26) * 0.03;
          const by = 78 + car.press * 0.5;
          bubble(p, cx + 42, by, wag, says);
          p.g.save();
          p.g.translate(p.snap(cx + 42), p.snap(by));
          p.g.rotate(wag);
          goodsAlone[want](p, 0, -22 * says, 0, says);
          p.g.restore();
        }
        if (s.won) {
          // Off it goes with everything.
          for (let i = 0; i < 3; i++)
            p.rect(cx - 40 - i * 9, 112 + i * 7, 12, 1, '#fff4dc');
        }

        // Cab, cable and magnet.
        const { x } = arm;
        craneBack(p, x, -3);
        for (const side of [-1, 1]) {
          beltWheel(p, x + side * 14, -37, x / 5);
          p.line(x + side * 14, -33, x + side * 14, -30, K, 4);
          p.line(x + side * 14, -33, x + side * 14, -30, '#98a0b4', 2);
        }
        const { x: gx, y: gy } = under(0);
        p.line(x, 8, gx, gy, K, 4);
        p.line(x, 8, gx, gy, '#c4cad8', 2);
        const it = got;
        magnet(
          p,
          gx,
          gy,
          arm.on,
          s.t / 60,
          arm.turn,
          it && (() => crates[it.kind](p, it.dx, HANG + it.dy))
        );
        // Its pull, for as long as nothing hangs on it.
        if (arm.on > 0.3 && !it) {
          p.g.save();
          p.g.translate(p.snap(gx), p.snap(gy));
          p.g.rotate(arm.turn);
          for (let i = 0; i < 3; i++) {
            const u = (s.t / 34 + i / 3) % 1;
            const wide = 5 + (1 - u) * 5;
            const far = 14 + (1 - u) * 17;
            p.g.globalAlpha = Math.sin(u * Math.PI) * 0.8;
            p.rect(2 - wide, far + 1, wide * 2 - 4, 1, '#7ad3e8');
            for (const side of [-1, 1])
              p.rect(side * wide - 1, far, 2, 1, '#d8f6ff');
          }
          p.g.restore();
        }
        if (loose && !fallsIn) {
          const it2 = loose;
          p.at(it2.x, it2.y - 13, () => {
            p.g.rotate(it2.off);
            crates[it2.kind](p, 0, 13);
          });
        }
        // Points at the truck while he carries what it wants.
        if (got?.kind === want && x < PACK - 18 && ready())
          arrow(p, PACK, 70 + Math.sin(s.t / 7) * 3, 2, '#ffd75c');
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
  stand: -10,
  how: ['Turn the pipes until the mail', 'gets to all three. space turns one'],
  goal: 3,
  lives: 1,
  start: (s) => {
    const [C, R] = [7, 4];
    const size = TILE;
    const [ox, oy] = [22, 6];
    const open = Array.from({ length: C * R }, () => 0);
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
    const shape = (i: number) => turned(cells[i].mask, cells[i].turns);
    let at = [2, 1];
    let lit = new Set<number>();
    /** How far each pipe is from the start, for the order they fill in. */
    let far = new Map<number, number>();
    const LIMIT = 90 * 60;
    const flow = () => {
      lit = new Set();
      far = new Map([[from * C, 0]]);
      const mask = shape;
      const queue = mask(from * C) & 8 ? [from * C] : [];
      while (queue.length) {
        const i = queue.shift() as number;
        if (lit.has(i)) continue;
        lit.add(i);
        for (const [dx, dy, a, b] of SIDES) {
          const [x, y] = [(i % C) + dx, Math.floor(i / C) + dy];
          if (!(mask(i) & a) || x < 0 || y < 0 || x >= C || y >= R) continue;
          const to = y * C + x;
          if (!(mask(to) & b)) continue;
          queue.push(to);
          if (!far.has(to)) far.set(to, (far.get(i) ?? 0) + 1);
        }
      }
      const had = s.score;
      s.score = ends.filter(
        (y) => lit.has(y * C + C - 1) && mask(y * C + C - 1) & 2
      ).length;
      if (s.score > had) s.sound.commit();
      if (s.score === 3) s.end(true);
    };
    flow();
    // Already done by luck: one turn too many.
    if (s.score === 3) cells[from * C].turns++;
    const twist = () => {
      const cell = cells[at[1] * C + at[0]];
      cell.turns++;
      cell.spin = 1;
      s.sound.clink();
      mail = mail.filter((it) => {
        if (it.i !== at[1] * C + at[0] || it.u <= 0.1 || it.u >= 0.9)
          return true;
        lose(it, s.random() - 0.5, -1.8);
        return false;
      });
      flow();
    };
    let wait = 0;
    /** A drop of light runs into every pipe that gets connected. */
    const full = cells.map(() => 0);
    interface Mail {
      /** The tile it is in, the way it goes, and how far through it is. */
      i: number;
      way: number;
      u: number;
      x: number;
      y: number;
    }
    let mail: Mail[] = [];
    /** Those that fell out of an open end, and when. */
    let loose: (Loose & { at: number })[] = [];
    let last = 0;
    /** Goes on as before when the game is won and slows down. */
    const clock = () => (s.won ? last + s.won : (last = s.t));
    const LIE = 760;
    const lose = ({ x, y }: Mail, vx: number, vy: number) => {
      loose = loose.filter((it) => clock() - it.at < LIE);
      loose.push({ x, y, vx, vy, n: s.int(0, 999), at: clock() });
      return false;
    };
    /** Ticks since each box got one, and since each was connected. */
    const fed = [99, 99, 99];
    const joined = [0, 0, 0];
    let push = 0;
    const post = () => {
      push = 14;
      mail.push({
        i: from * C,
        way: 1,
        u: 0,
        x: ox - 2,
        y: oy + (from + 0.5) * size,
      });
    };
    const travel = (it: Mail) => {
      const drop = () => {
        const [dx, dy] = SIDES[it.way];
        return lose(it, dx * 1.6, dy * 1.2 - 0.8);
      };
      const [cx, cy] = [it.i % C, Math.floor(it.i / C)];
      const was = it.u;
      it.u += 0.055;
      if (was === 0 && !(shape(it.i) & SIDES[it.way][3])) return drop();
      if (was < 0.5 && it.u >= 0.5) {
        // At a crossing it picks a way that leads somewhere, if there is one.
        const ways = [0, 1, 2, 3].filter(
          (n) => shape(it.i) & SIDES[n][2] && n !== (it.way + 2) % 4
        );
        if (!ways.length) return drop();
        const fine = ways.filter((n) => {
          const [nx, ny] = [cx + SIDES[n][0], cy + SIDES[n][1]];
          if (nx === C) return ends.includes(ny);
          return (
            nx >= 0 && ny >= 0 && ny < R && !!(shape(ny * C + nx) & SIDES[n][3])
          );
        });
        it.way = s.pick(fine.length ? fine : ways);
      }
      const [dx, dy] = SIDES[it.way];
      it.x = ox + (cx + 0.5 + dx * (it.u - 0.5)) * size;
      it.y = oy + (cy + 0.5 + dy * (it.u - 0.5)) * size;
      if (it.u < 1) return true;
      const [nx, ny] = [cx + dx, cy + dy];
      const end = nx === C ? ends.indexOf(ny) : -1;
      if (end >= 0) {
        fed[end] = 0;
        return false;
      }
      if (nx < 0 || ny < 0 || nx >= C || ny >= R) return drop();
      Object.assign(it, { i: ny * C + nx, u: 0 });
      return true;
    };
    /** Where the corners are, on their way to the tile. */
    let mark = [...at];
    const glide = (from: number, to: number) => from + (to - from) * 0.4;
    return {
      step({ hit, click, mouse }) {
        for (const cell of cells) cell.spin *= 0.76;
        mark = [glide(mark[0], at[0]), glide(mark[1], at[1])];
        // It fills pipe after pipe, and runs dry all at once.
        full.forEach((v, i) => {
          const near = far.get(i) ?? 0;
          const before =
            !near ||
            s.t < 2 ||
            [...far].some(
              ([n, d]) =>
                d === near - 1 &&
                full[n] > 0.6 &&
                Math.abs((n % C) - (i % C)) +
                  Math.abs(Math.floor(n / C) - Math.floor(i / C)) ===
                  1
            );
          full[i] = lit.has(i) ? (before ? Math.min(1, v + 0.16) : v) : v * 0.8;
        });
        if (push) push--;
        if (s.t % 46 === 20) post();
        mail = mail.filter(travel);
        ends.forEach((y, n) => {
          fed[n]++;
          const on = full[y * C + C - 1] > 0.9 && shape(y * C + C - 1) & 2;
          joined[n] = on ? joined[n] + 1 : 0;
        });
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
      front(p) {
        const now = clock();
        for (const it of loose) {
          const left = (LIE - now + it.at) / 40;
          if (left <= 0) continue;
          p.g.save();
          p.g.globalAlpha = Math.min(1, left);
          drawLetter(p, it, now - it.at);
          p.g.restore();
        }
      },
      draw(p) {
        pipeWall(p, ox + (C * size) / 2, -2);
        cells.forEach((cell, i) => {
          const x = ox + ((i % C) + 0.5) * size;
          const y = oy + (Math.floor(i / C) + 0.5) * size;
          pipePlate(p, x, y);
        });
        cells.forEach(({ mask, turns, spin }, i) => {
          const x = ox + ((i % C) + 0.5) * size - 0.5;
          const y = oy + (Math.floor(i / C) + 0.5) * size - 0.5;
          // Lifts off a little, turns too far, and snaps back.
          const turn =
            spin > 0.02 ? (-spin + Math.sin(spin * 3.1) * 0.12) * 1.57 : 0;
          const size2 = 1 + Math.sin(Math.min(1, spin) * 3.1) * 0.14;
          const [dry, wet] = pipeArt[turned(mask, turns)];
          if (full[i] < 1) dry(p, x, y, turn, size2);
          if (full[i] > 0.01) {
            p.g.save();
            p.g.globalAlpha = full[i];
            wet(p, x, y, turn, size2);
            p.g.restore();
          }
        });
        for (const it of mail)
          letter(p, it.x, it.y, Math.sin(s.t / 5) * 0.12, 0.85);
        // Around the tile, which is a pixel smaller than its place.
        const beat = Math.sin(s.t / 9) > 0 ? 1 : 0;
        const [cx, cy] = [ox + mark[0] * size, oy + mark[1] * size];
        for (const [grow, long, color] of [
          [2, 9, K],
          [1, 7, '#ffd75c'],
        ] as const)
          for (const a of [0, 1])
            for (const b of [0, 1]) {
              const out = grow + beat;
              const x = a ? cx + size - 1 + out : cx - out;
              const y = b ? cy + size - 1 + out : cy - out;
              const thick = grow === 2 ? 4 : 2;
              p.rect(a ? x - long : x, b ? y - thick : y, long, thick, color);
              p.rect(a ? x - thick : x, b ? y - long : y, thick, long, color);
            }
        // Whoever has the news blows his horn; the glass shows the time left.
        const py = oy + (from + 0.5) * size;
        const blow = Math.sin((push / 14) * Math.PI);
        const [sx, sy] = [ox - 21, py - 7];
        publisher(p, sx, sy, 0, 1 + blow * 0.08, 1 - blow * 0.1);
        const left = 1 - s.t / LIMIT;
        const deep = Math.round(10 * left);
        p.rect(
          sx - 9,
          sy + 21 - deep,
          14,
          deep,
          left > 0.25 || s.t % 20 < 12 ? '#8fffe0' : '#ff8a80'
        );
        p.rect(sx - 9, sy + 21 - deep, 14, 1, '#ffffff');
        face(p, sx - 3, sy - 2, { blow: push > 4, shut: s.t % 190 < 7 });
        ends.forEach((y, i) => {
          const my = oy + (y + 0.5) * size;
          const mx = ox + C * size + 20;
          const gulp = fed[i] < 14 ? Math.sin((fed[i] / 14) * Math.PI) : 0;
          const hop = s.won ? Math.abs(Math.sin(s.won / 7 + i)) * 5 : 0;
          const up = Math.min(1, joined[i] / 10);
          const swing =
            joined[i] && joined[i] < 26
              ? Math.sin(joined[i] * 0.7) * 0.4 * (1 - joined[i] / 26)
              : 0;
          flag(p, mx + 13, my - 8 - hop, 1.5 * (1 - ease(up)) + swing);
          mailbox[i](p, mx, my - hop, 0, 1 + gulp * 0.12, 1 - gulp * 0.12);
          face(p, mx + 1, my - 8 - hop, {
            happy: joined[i] > 0,
            shut: (s.t + i * 70) % 210 < 7,
          });
        });
      },
    };
  },
};
/** Two eyes, and a mouth if there is something to say. */
const face = (
  p: Pen,
  x: number,
  y: number,
  { happy = false, blow = false, shut = false }
) => {
  for (const side of [-1, 1]) {
    const ex = x + side * 5;
    if (happy) {
      p.rect(ex - 2, y + 1, 1, 2, K);
      p.rect(ex - 1, y, 2, 1, K);
      p.rect(ex + 1, y + 1, 1, 2, K);
    } else if (shut || blow) p.rect(ex - 2, y + 2, 4, 1, K);
    else {
      p.rect(ex - 1, y - 1, 3, 5, K);
      p.rect(ex - 1, y - 1, 1, 2, '#ffffff');
    }
  }
  if (happy) p.rect(x - 2, y + 4, 5, 1, K);
  else if (blow) p.rect(x - 1, y + 4, 3, 3, K);
};

/* Ciena: build logs, as logs. One that broke the build must not get by. */
export const logs: Rules = {
  title: 'Who broke the build?',
  lift: true,
  how: ['Saw up what broke the build.', '↑ ↓ picks a log, space saws'],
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
    interface Log {
      y: number;
      text: string;
      bad: boolean;
      kind: number;
      /** Ticks since the saw got to it. */
      cut: number;
      lost?: boolean;
    }
    const STEP = 21;
    const TOP = -10;
    const DEEP = 142;
    const [X, SAW] = [142, 40];
    const CUT = 13;
    let logs: Log[] = [];
    const fresh = (list: readonly string[]): string =>
      s.pick(list.filter((text) => !logs.some((log) => log.text === text)));
    const add = (y: number, bad: boolean) =>
      logs.push({
        y,
        text: fresh(bad ? errors : fine),
        bad,
        kind: s.int(0, 2),
        cut: 0,
      });
    // Has been running for a while already.
    for (let i = 0; i < 6; i++) add(16 + i * STEP, false);
    let aim = logs[2];
    let lift = aim.y;
    let speedOfLift = 0;
    let since = 0;
    /** Ticks since the saw was sent off. */
    let shot = 99;
    let alarm = 0;
    const speed = () => 0.24 + s.score * 0.018;
    const whole = () => logs.filter((log) => !log.cut && log.y < 130);
    const nearest = (y: number) =>
      whole().reduce<Log | undefined>(
        (best, log) =>
          best && Math.abs(best.y - y) <= Math.abs(log.y - y) ? best : log,
        undefined
      );
    const send = () => {
      if (shot < 20 || aim.cut || Math.abs(lift - aim.y) > 7) return false;
      aim.cut = 1;
      shot = 0;
      s.sound.swing();
      return true;
    };
    let wants = false;
    /** Where the lift is: on the floor until he has got on. */
    const level = () => PH - 12 + (lift + 12 - PH) * s.up;
    return {
      mark: () => ({ x: X, y: 60 }),
      step({ hit, click, mouse }) {
        shot++;
        if (alarm) alarm--;
        for (const log of logs) {
          log.y -= speed();
          if (log.cut) {
            log.cut++;
            if (log.cut === CUT) {
              s.sound.dig();
              s.thud(7);
              if (log.bad) s.good(X, log.y);
              else s.bad(X, log.y, 'that was fine');
            }
          } else if (log.y < TOP && !log.lost) {
            log.lost = true;
            if (log.bad) {
              alarm = 70;
              s.sound.boom();
              s.bad(X, 26, 'that one was bad');
            }
          }
        }
        logs = logs.filter(({ y, cut }) => y > TOP - 26 && cut < 60);
        const last = Math.max(0, ...logs.map(({ y }) => y));
        if (last < DEEP) {
          const bad = since > 3 || s.random() < 0.3;
          since = bad ? 0 : since + 1;
          add(last + STEP, bad);
        }
        const step = Number(hit.has('down')) - Number(hit.has('up'));
        const all = whole();
        if (step) {
          const next = all
            .filter(({ y }) => (y - aim.y) * step > 1)
            .toSorted((a, b) => (a.y - b.y) * step)[0];
          if (next) aim = next;
        }
        if (click && mouse) aim = nearest(mouse.y) ?? aim;
        // On to the one above when this one is gone.
        if ((aim.cut > 12 || aim.lost) && shot > 12)
          aim = nearest(aim.y) ?? aim;
        speedOfLift = (speedOfLift + (aim.y - lift) * 0.16) * 0.62;
        lift += speedOfLift;
        if (hit.has('go') || click) wants = true;
        if (wants && send()) wants = false;
      },
      bot() {
        if (s.t % 7) return [];
        const bad = logs.find((l) => l.bad && !l.cut && !l.lost && l.y < 124);
        if (!bad || shot < 20) return [];
        if (bad === aim) return ['go'];
        return [bad.y > aim.y ? 'down' : 'up'];
      },
      hero: () => ({
        x: 2,
        y: level() + 12,
        pose: shot < 8 ? 'dash' : 'stand',
      }),
      draw(p) {
        for (let y = -76; y < PH; y += 24) sawPost(p, 14, y);
        const ran = -((s.t * 0.3) % 20);
        for (const x of [X - 74, X + 74])
          for (let y = -80; y < PH; y += 20) chainLink(p, x, y + ran);
        inside(p, -23, -80, PW + 46, 80 + 130, () => {
          for (const log of logs) {
            const { y, text, kind, cut } = log;
            const mine = log === aim && !cut;
            const body = () => {
              logArt[kind](p, 0, 0);
              p.text(text, -80, -6, '#4a2a20');
            };
            if (!cut) {
              p.at(X - (mine ? 3 : 0), y, body);
              continue;
            }
            // Two halves, open behind the saw, which then fly apart.
            const u = Math.min(1, cut / CUT);
            const fall = Math.max(0, cut - CUT);
            for (const half of [-1, 1]) {
              p.g.save();
              p.g.translate(
                p.snap(X + half * fall * -0.7),
                p.snap(
                  y +
                    half * u * 1.5 +
                    half * fall * 0.9 -
                    (half < 0 ? fall * 1.6 : 0) +
                    fall * fall * 0.11
                )
              );
              p.g.rotate(half * fall * -0.012 + half * u * -0.012);
              inside(p, -104, half < 0 ? -12 : 0, 208, 12, body);
              if (fall) p.rect(-90, -1, 172, 1, '#f4cf94');
              p.g.restore();
            }
          }
          // Chips fly off where the saw is, and where it has been.
          for (const { y, cut, bad } of logs) {
            if (!cut || cut > 40) continue;
            const c = bad ? ['#fff0cc', '#dba566'] : ['#ff8a80', '#b83438'];
            for (let i = 0; i < 26; i++) {
              const born = (i / 26) * CUT;
              const age = cut - born;
              if (age < 0 || age > 26) continue;
              const out = hash(i, 3) - 0.5;
              p.rect(
                SAW + (born / CUT) * 200 - age * (0.6 + hash(i, 5)),
                y + out * 6 + out * age * 3.4 - age + age * age * 0.07,
                age > 16 ? 1 : 3,
                age > 16 ? 1 : 2,
                c[i % 2]
              );
            }
          }
        });
        trough(p, X, PH);
        // The mill shakes, blinks and smokes if something bad got into it.
        const jolt = alarm ? Math.sin(alarm) * (alarm / 30) : 0;
        millTop(p, X - 4 + jolt, -8);
        const red = alarm && alarm % 14 < 8;
        p.disc(X - 4 + jolt, -40, 6, K);
        p.disc(
          X - 4 + jolt,
          -40,
          5,
          red ? '#ff5a4a' : s.won ? '#8fe06a' : '#80222e'
        );
        p.rect(X - 7 + jolt, -43, 2, 2, red || s.won ? '#ffffff' : '#ff7a68');
        if (alarm)
          for (let i = 0; i < 5; i++) {
            const u = (alarm * 0.02 + i / 5) % 1;
            p.disc(
              X - 60 + i * 28,
              -30 - (1 - u) * 34,
              4 + (1 - u) * 5,
              `rgba(70,60,84,${u * 0.8})`
            );
          }
        const high = level();
        sawLift(p, 4, high + 12);
        // The saw goes off along the log; the next one is put on.
        const spin = s.t * 0.5;
        if (shot < 16) sawBlade(p, SAW + (shot / CUT) * 204, high, spin * 2.2);
        const grow = ease((shot - 9) / 10);
        if (shot > 9)
          sawBlade(
            p,
            SAW - 14 + grow * 12,
            high,
            spin * 0.4,
            0.4 + grow * 0.45
          );
      },
    };
  },
};

/* Lodestone: stack the layers. */
/** Everything outside is made of blocks too. */
const country = (p: Pen, v: View, up: number, t: number) => {
  const wide = v.r - v.l;
  // The higher, the darker, until there are stars.
  const high = clamp(up / 190, 0, 1);
  const sky = ['#5aa8e4', '#6cb6ea', '#80c4f0', '#98d2f4', '#b4e0f6'].map(
    (c, i) =>
      blend(c, ['#0c0c24', '#16143a', '#241c54', '#38286c', '#5a3a80'][i], high)
  );
  const from = v.t - 10;
  sky.forEach((c, i) => {
    const y = i ? from + 26 + i * 28 + up * 0.25 : v.t;
    p.rect(v.l, y, wide, v.b - y, c);
    if (i)
      for (let x = Math.floor(v.l / 8) * 8; x < v.r; x += 16)
        p.rect(x + (i % 2) * 8, y - 4, 8, 4, c);
  });
  if (high > 0.4)
    for (let i = 0; i < 40; i++) {
      p.g.globalAlpha =
        (high - 0.4) * 1.6 * (0.5 + Math.sin(t / 20 + i * 2) * 0.4);
      const size = i % 7 ? 1 : 2;
      p.rect(
        v.l + hash(i, 1) * wide,
        v.t + hash(i, 2) * 150,
        size,
        size,
        '#fff8e0'
      );
    }
  p.g.globalAlpha = 1;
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
  how: ['Build up to the stars.', 'space drops a layer on the last one'],
  goal: 12,
  lives: 1,
  start: (s) => {
    const FULL = 80;
    const FALL = 9;
    /** How high over the tower the next layer hangs. */
    const GAP = 27;
    const BASE = PH - CUBE;
    /** `from` is where its left end was before it was cut. */
    const layers = [{ x: 80, w: FULL, from: 80 }];
    interface Bit {
      x: number;
      y: number;
      vx: number;
      vy: number;
      spin: number;
      turn: number;
      kind: number;
    }
    /** What was cut off, block by block. */
    let bits: Bit[] = [];
    let [x, way] = [-FULL, 1];
    let falling = 0;
    /** Ticks since the last one landed, and how many fitted in a row. */
    let landed = 99;
    let exact = 0;
    let missed = 0;
    /** The balloon that let go, on its way up. */
    let free = { x: 0, t: 99 };
    let view = 0;
    let standing = 120;
    const speed = () => 1.25 + s.score * 0.1;
    const top = () => layers[layers.length - 1];
    const kindOf = (n: number) =>
      [0, 0, 4, 1, 2, 3, 3, 5, 5, 0, 4, 4, 2][n % 13];
    const crumble = (left: number, w: number, n: number) => {
      const away = left < top().x ? -1 : 1;
      for (let i = 0; i < w; i += CUBE)
        bits.push({
          x: left + Math.min(w, i + CUBE / 2),
          y: BASE - n * CUBE + CUBE / 2,
          vx: away * (0.6 + s.random() * 1.2),
          vy: -1 - s.random() * 1.6,
          spin: away * (0.05 + s.random() * 0.1),
          turn: 0,
          kind: kindOf(n),
        });
    };
    const land = () => {
      const { x: tx, w } = top();
      const near = Math.abs(x - tx) < 3.4;
      if (near) x = tx;
      const left = Math.max(x, tx);
      const right = Math.min(x + w, tx + w);
      const n = layers.length;
      landed = 0;
      if (right - left < 3) {
        crumble(x, w, n);
        missed = 1;
        s.sound.boom();
        return s.end(false);
      }
      if (!near) crumble(x < tx ? x : right, w - (right - left), n);
      let wide = right - left;
      let at = left;
      exact = near ? exact + 1 : 0;
      if (near) {
        // A good one grows back a little.
        const more = Math.min(6, FULL - wide);
        wide += more;
        at -= more / 2;
        s.sound.pitch(392 * 2 ** (Math.min(exact, 8) / 6), 0.5, 0.6);
      }
      layers.push({ x: at, w: wide, from: near ? at : x });
      s.sound.dig();
      s.thud(near ? 9 : 5);
      s.good(at + wide / 2, 54, near ? 'perfect' : '+1');
      way = s.random() < 0.5 ? 1 : -1;
      x = way > 0 ? -wide - 20 : PW + 20;
    };
    return {
      mark: () => ({ x: standing, y: BASE - layers.length * CUBE + view }),
      step({ hit, click }) {
        view += (Math.max(0, layers.length - 3) * CUBE - view) * 0.09;
        landed++;
        free.t++;
        for (const bit of bits) {
          bit.vy += 0.2;
          bit.x += bit.vx;
          bit.y += bit.vy;
          bit.turn += bit.spin;
        }
        bits = bits.filter(({ y }) => y < PH + 120);
        const mid = top().x + top().w / 2;
        standing += (mid - standing) * 0.2;
        if (missed || s.won) return;
        if (falling) {
          if (++falling < FALL) return;
          falling = 0;
          return land();
        }
        x += way * speed();
        if (x > PW - 20) way = -1;
        if (x < 20 - top().w) way = 1;
        if (!(hit.has('go') || hit.has('down') || click)) return;
        falling = 1;
        free = { x: x + top().w / 2, t: 0 };
        s.sound.swing();
      },
      bot: () =>
        !falling && Math.abs(x - top().x) < speed() * 0.8 ? ['go'] : [],
      hero: () => {
        // Leaps up while the next layer comes down under him.
        const u = falling ? falling / FALL : 1 + landed / 9;
        const hop = u < 2 ? Math.sin((u / 2) * Math.PI) * 13 : 0;
        const from = layers.length - (falling || landed > 9 || missed ? 0 : 1);
        const up = falling ? 0 : missed || landed > 9 ? 0 : ease(landed / 9);
        const cheer = s.won ? Math.abs(Math.sin(s.won / 9)) * 12 : 0;
        return {
          x: standing,
          y: BASE + CUBE - (from + up) * CUBE - hop - cheer + view,
          pose: hop > 1 || cheer > 2 ? 'jump' : 'stand',
        };
      },
      draw(p, v) {
        country(p, v, view, s.t);
        const base = BASE + view;
        ground(p, v, base + CUBE);
        // Cut to size, but the blocks stay where they were.
        const layer = (
          l: { x: number; w: number; from: number },
          y: number,
          n: number
        ) => {
          const cube = cubes[kindOf(n)];
          p.rect(l.x - 1, y - 1, l.w + 2, CUBE + 2, K);
          inside(p, l.x, y, l.w, CUBE, () => {
            const start = Math.floor((l.x - l.from) / CUBE);
            for (let b = start; l.from + b * CUBE < l.x + l.w; b++)
              cube(p, l.from + b * CUBE + CUBE / 2, y + CUBE / 2);
          });
        };
        layers.forEach((l, n) => {
          const fresh = n === layers.length - 1 && landed < 10;
          const dip =
            fresh && !missed ? Math.sin((landed / 10) * Math.PI) * 2 : 0;
          layer(l, base - n * CUBE + dip, n);
          // Its edge lights up if it fitted.
          if (fresh && exact && !missed) {
            p.g.globalAlpha = 1 - landed / 10;
            p.rect(l.x, base - n * CUBE + dip, l.w, CUBE, '#ffffff');
            p.g.globalAlpha = 1;
          }
        });
        if (exact && landed < 26) {
          const l = top();
          const y = base - (layers.length - 1) * CUBE + CUBE;
          for (let i = 0; i < 12; i++) {
            const side = i % 2 ? 1 : -1;
            const far = landed * (0.6 + hash(i, 1));
            const at = side < 0 ? l.x - far : l.x + l.w + far;
            const c = i % 3 ? '#ffd75c' : '#ffffff';
            const sy = y - hash(i, 2) * CUBE - landed * 0.7;
            p.rect(at - 1, sy, landed > 16 ? 1 : 3, 1, c);
            p.rect(at, sy - 1, 1, landed > 16 ? 1 : 3, c);
          }
        } else if (landed < 20)
          for (let i = 0; i < 10; i++) {
            const l = top();
            const side = i % 2 ? 1 : -1;
            p.disc(
              (side < 0 ? l.x : l.x + l.w) + side * landed * (0.4 + hash(i, 3)),
              base - (layers.length - 2) * CUBE - hash(i, 4) * 4 - landed * 0.2,
              3 - landed / 8,
              '#e8dcc8'
            );
          }
        for (const bit of bits)
          cubes[bit.kind](p, bit.x, bit.y + view, bit.turn, 0.9);
        const y = base - layers.length * CUBE;
        const balloon = (bx: number, by: number) => {
          const sway = Math.sin(s.t / 17) * 0.05;
          const lick = 4 + (s.t % 5);
          cubeBalloon(p, bx, by, sway);
          for (const [wide, high, c] of [
            [5, lick + 3, '#f07f2e'],
            [3, lick, '#fff0a8'],
          ] as const)
            p.rect(bx - wide / 2, by - 11 - high, wide, high, c);
        };
        if (free.t < 60)
          balloon(
            free.x,
            y +
              CUBE * (landed < 60 && !missed ? 1 : 0) -
              GAP -
              13 -
              free.t ** 2 * 0.09
          );
        if (missed || s.won) return;
        const w = top().w;
        const bob = Math.sin(s.t / 14) * 1.5;
        const drop = falling ? (falling / FALL) ** 2 * GAP : bob;
        if (!falling) {
          // Chains from its basket to both ends of the layer.
          for (const side of [-1, 1]) {
            const ax = x + w / 2 + side * Math.min(11, w / 2);
            const bx = x + w / 2 + side * Math.max(2, w / 2 - 4);
            p.line(ax, y - GAP - 14 + bob, bx, y - GAP + bob, K, 3);
            p.line(ax, y - GAP - 14 + bob, bx, y - GAP + bob, '#c4cad8', 1);
          }
          balloon(x + w / 2, y - GAP - 13 + bob);
        }
        layer({ x, w, from: x }, y - GAP + drop, layers.length);
      },
    };
  },
};

/* uoplan: every course has to fit into the week, and every one is a book. */
export const week: Rules = {
  title: 'Plan the week',
  how: ['Fit in every course.', '← → picks the day, space drops it'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const [D, H] = [5, 6];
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
    interface Course {
      h: number;
      day: number;
      name: string;
      c: number;
    }
    // A week that works, taken apart and shuffled.
    const queue: Course[] = [];
    for (let day = 0; day < D; day++) {
      let left = H - (day < 3 ? 1 : 0);
      while (left > 0) {
        const h = Math.min(left, s.int(1, 3));
        queue.push({ h, day, name: '', c: 0 });
        left -= h;
      }
    }
    for (let i = queue.length - 1; i > 0; i--) {
      const k = s.int(0, i);
      [queue[i], queue[k]] = [queue[k], queue[i]];
    }
    queue.forEach((course, i) => {
      course.name = names[i % names.length];
      course.c = i % 7;
    });
    s.goal = queue.length;
    const days = Array.from({ length: D }, () => [] as Course[]);
    const full = (d: number) => days[d].reduce((sum, { h }) => sum + h, 0);
    const FLOOR = 126;
    const TOP = 34;
    const HEAD = 22;
    const COME = 18;
    const PILE = 226;
    const col = (d: number) => 100 + (d - 2) * DAY;
    let day = 2;
    let x = col(day);
    let moved = 0;
    /** Ticks since he got the book he holds, and since he let go of it. */
    let came = 0;
    let fall = 0;
    let speed = 0;
    let y = 0;
    /** The day it falls into, and how each day still trembles. */
    let into = 0;
    const jolt = [0, 0, 0, 0, 0];
    let wants = false;
    let seen: number | undefined;
    const limit = () => 330 - s.score * 9;
    const fits = (d: number, h: number) => full(d) + h <= H;
    const release = () => {
      into = day;
      fall = 1;
      speed = -1.6;
      y = TOP - HEAD;
      s.sound.swing();
    };
    return {
      mark: () => ({ x: 100, y: 20 }),
      step({ hit, click, mouse }) {
        const [course] = queue;
        came++;
        jolt.forEach((v, i) => (jolt[i] = Math.max(0, v - 1)));
        const was = x;
        x += clamp((col(day) - x) * 0.3, -3.4, 3.4);
        moved = x - was;
        if (!course) return;
        if (fall) {
          fall++;
          speed += 0.42;
          y += speed;
          const to = FLOOR - full(into) * HOUR;
          if (!fits(into, course.h)) {
            // Stands out at the top, and jumps back into his hands.
            if (speed < 0 || y < TOP + 3) return;
            fall = 0;
            came = COME;
            jolt[into] = 14;
            s.sound.bounce();
            s.bad(col(into), 40, 'full');
            came = 0;
            return;
          }
          if (y < to) return;
          fall = came = 0;
          days[into].push(course);
          queue.shift();
          jolt[into] = 14;
          s.sound.dig();
          s.thud(3 + course.h * 2);
          s.good(col(into), to - course.h * HOUR - 4);
          const [next] = queue;
          if (next && days.every((_, d) => !fits(d, next.h))) {
            s.pop(PW / 2, 60, `no room for ${next.name}`, '#ff7a6a');
            s.end(false);
          }
          return;
        }
        const step = Number(hit.has('right')) - Number(hit.has('left'));
        day = clamp(day + step, 0, D - 1);
        if (mouse && (click || Math.abs(mouse.x - (seen ?? mouse.x)) > 0.5))
          day = clamp(Math.round((mouse.x - 100) / DAY) + 2, 0, D - 1);
        seen = mouse?.x;
        if (hit.has('go') || hit.has('down') || click) wants = true;
        if (came < COME || Math.abs(x - col(day)) > 4) return;
        // Too heavy to hold for ever: then it falls where he stands.
        if (came > limit()) release();
        else if (wants) {
          if (fits(day, course.h)) release();
          else {
            jolt[day] = 14;
            s.sound.clink();
            s.pop(col(day), 40, 'full', CREAM);
          }
        }
        wants = false;
      },
      bot() {
        if (!queue.length || fall || s.t % 6 || came < COME) return [];
        const to = queue[0].day;
        return day === to ? ['go'] : [to > day ? 'right' : 'left'];
      },
      hero: () => {
        const cheer = s.won ? Math.abs(Math.sin(s.won / 8)) * 10 : 0;
        const run = Math.abs(moved) > 0.4;
        return {
          x,
          y: TOP - cheer,
          flip: run ? moved < 0 : false,
          pose:
            cheer > 2 || (fall && fall < 9) ? 'jump' : run ? 'run' : 'stand',
          step: x * 0.09,
        };
      },
      front(p) {
        const [now] = queue;
        if (!now) return;
        if (fall) {
          if (y < TOP + now.h * HOUR || !fits(into, now.h))
            inside(p, -23, -80, PW + 46, 80 + TOP, () =>
              book(p, col(into), y, now, 0, 0.94, 1.06)
            );
          return;
        }
        // Over from the pile in an arc; then he holds it, less and less well.
        const u = ease(came / COME);
        const tired = clamp((came - limit() * 0.5) / (limit() * 0.5), 0, 1);
        const shake = Math.sin(s.t * 0.9) * tired * 0.09;
        const squash =
          came > COME && came < COME + 8
            ? Math.sin(((came - COME) / 8) * Math.PI) * 0.1
            : 0;
        const tilt = -moved * 0.03 + shake;
        const from = { x: PILE, y: 30 + now.h * HOUR };
        book(
          p,
          from.x + (x - from.x) * u,
          from.y +
            (TOP - HEAD + tired * 2 - from.y) * u -
            Math.sin(u * Math.PI) * 14,
          now,
          tilt + Math.sin(u * Math.PI) * -0.5,
          1 + squash,
          1 - squash
        );
      },
      draw(p) {
        const shook = Math.max(...jolt);
        bookcase(p, 100 + Math.sin(shook) * shook * 0.06, PH);
        const [now, ...rest] = queue;
        'MTWTF'.split('').forEach((letter, i) => {
          const done = full(i) === H;
          p.text(letter, col(i), PH - 13, done ? '#ffffff' : '#5a3a1e', {
            align: 'center',
            outline: done ? '#2f8a4a' : undefined,
          });
          let at = FLOOR;
          for (const course of days[i]) {
            const mine = course === days[i][days[i].length - 1];
            const flat = mine ? Math.sin((jolt[i] / 14) * Math.PI) * 0.12 : 0;
            book(p, col(i), at, course, 0, 1 + flat * 0.4, 1 - flat);
            at -= course.h * HOUR;
          }
          // Open while he stands on the day, or while a book goes in.
          if (fall && into === i) return;
          if (now && fits(i, now.h) && i === day && came >= COME) {
            // Where it would lie: only its corners.
            const top = at - now.h * HOUR + 1;
            const c = s.t % 40 < 26 ? '#ffe08a' : '#b87848';
            for (const sx of [-1, 1])
              for (const [cy, way] of [
                [top, 1],
                [at - 1, -1],
              ]) {
                p.rect(col(i) + sx * 13 - (sx > 0 ? 5 : 0), cy, 5, 1, c);
                p.rect(
                  col(i) + sx * 13 - (sx > 0 ? 1 : 0),
                  way > 0 ? cy : cy - 4,
                  1,
                  5,
                  c
                );
              }
          }
        });
        if (now && fall && y >= TOP && fits(into, now.h))
          inside(p, -23, TOP + 1, PW + 46, 200, () =>
            book(p, col(into), y, now, 0, 0.94, 1.06)
          );
        for (let i = 0; i < D; i++) {
          // Swings down for the book, and claps shut behind it.
          const open = fall && into === i ? ease(fall / 5) : 0;
          const shut = jolt[i] ? jolt[i] / 14 : 0;
          dayLid(p, col(i) - 15, TOP + 3, (open || shut ** 2) * 1.45);
        }
        // Dust out of the day it fell into.
        jolt.forEach((v, i) => {
          if (!v || !days[i].length) return;
          const age = 14 - v;
          const at = FLOOR - (full(i) - days[i][days[i].length - 1].h) * HOUR;
          for (let k = 0; k < 6; k++)
            p.disc(
              col(i) + (k % 2 ? 1 : -1) * (6 + age * (0.4 + hash(k, i))),
              at - 2 - age * hash(k, 3) * 0.8,
              Math.max(1, 3 - age / 5),
              'rgba(240,220,190,0.5)'
            );
        });
        // The next ones push up out of their box.
        inside(p, PILE - 22, -60, 46, 60 + 122, () => {
          let at = 30 + (now ? now.h * HOUR : 0) * (1 - ease(came / COME));
          if (fall) at = 30;
          for (const course of rest) {
            at += course.h * HOUR;
            if (at - course.h * HOUR > 130) break;
            book(p, PILE, at, course);
          }
        });
        bookBox(p, PILE, PH);
      },
    };
  },
};

/* Bronify: free throws. */
export const hoops: Rules = {
  title: 'Crunch time',
  how: ['The arrows or the pointer aim.', 'Hold for power, let go to shoot.'],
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
      /** Has been higher than the ring. */
      over: boolean;
      done: boolean;
      /** Touched the ring or the board on its way. */
      hit: boolean;
      t: number;
    }
    /** Where the hoop belongs, where it is, and that with its ups and downs. */
    let home = { x: 180, y: 82 };
    const spot = { ...home };
    const hoop = { ...home };
    const sway = (t: number) =>
      s.score < 3 ? 0 : Math.sin(t / 52) * (3 + s.score * 1.5);
    /** How many in a row; the ball catches fire. */
    let row = 0;
    /** Ticks since the last one went in, or did not. */
    let cheer = 99;
    let sigh = 99;
    /** How high he dribbles. */
    let dribble = 0;
    const FANS = Array.from({ length: 11 }, (_, i) => ({
      x: -16 + i * 27 + s.int(-4, 4),
      kind: (i * 2 + s.int(0, 1)) % 5,
      beat: s.random() * 6,
    }));
    let power = 0;
    let balls: Ball[] = [];
    const live = () => balls.find(({ done }) => !done);
    let fresh = false;
    let back = 20;
    const seen = hoop;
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
      if (ball.y < hoop.y - R - 3) ball.over = true;
      // Beside it, it falls in front of it.
      else if (!above && !ball.in) ball.over = false;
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
            s.sound.ball();
          }
        } else if (knock(ball, board + 2, hoop.y - 32) > 0.15) {
          shake = 8;
          s.sound.ball();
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
        // The further down, the narrower it is.
        const room = 6 - clamp((ball.y - hoop.y) / 24, 0, 1) * 3;
        const off = ball.x - hoop.x;
        ball.x += (clamp(off, -room, room) - off) * 0.55;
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
        if (ball.vy < -0.4) s.sound.ball();
      }
      const out = ball.x > PW + 30 || ball.x < -30;
      if (ball.done || !(out || (ball.t > 20 && ball.y >= 134))) return;
      ball.done = true;
      ball.t = 0;
      power = 0;
      back = 0;
      if (!ball.in) row = sigh = 0;
      else {
        row++;
        cheer = 0;
      }
      if (!ball.in)
        return s.bad(hoop.x, hoop.y - 20, ball.hit ? 'so close' : 'air ball');
      s.good(hoop.x, hoop.y - 20, ball.hit ? 'lucky bounce' : 'swish');
      // Far enough away for the ball to come down into it.
      const y = s.int(64, 98);
      home = { x: s.int(38 + (from.y - y) * 2, 200), y };
    };
    const speed = (u: number) => 2.6 + u * 2.7;
    const need = () => {
      const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
      const d = home.x - from.x;
      let v = 4;
      // It goes up and down until the ball is there.
      for (let i = 0; i < 4; i++) {
        const h = from.y - home.y - sway(s.t + d / (ux * v));
        v = Math.sqrt((G * d * d) / (2 * ux * ux * (d * (uy / ux) - h)));
      }
      return (v - 2.6) / 2.7;
    };
    return {
      mark: () => seen,
      step({ held, mouse }) {
        back++;
        aimed++;
        const was = angle;
        // Left and right move where it goes, so right is flatter.
        const steeper =
          Number(held.has('up') || held.has('left')) -
          Number(held.has('down') || held.has('right'));
        angle += steeper * 0.014;
        if (mouse && Math.hypot(mouse.x - pointed.x, mouse.y - pointed.y) > 1) {
          pointed = { x: mouse.x, y: mouse.y };
          angle = Math.atan2(from.y - mouse.y, mouse.x - from.x);
          // Behind him is as steep as it gets.
          if (angle < -1.6) angle = HIGH;
        }
        angle = clamp(angle, LOW, HIGH);
        if (angle !== was) aimed = 0;
        cheer++;
        sigh++;
        if (!live()) {
          spot.x += (home.x - spot.x) * 0.12;
          spot.y += (home.y - spot.y) * 0.12;
        }
        hoop.x = spot.x;
        hoop.y = spot.y + sway(s.t);
        const free = !live() && !power && back > 24;
        dribble += ((free ? 1 : 0) - dribble) * 0.2;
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
            over: false,
            done: false,
            hit: false,
            t: 0,
          });
          fresh = false;
          s.sound.swing();
        }
        if (dribble > 0.9 && s.t % 28 === 13) s.sound.ball();
        if (power > 2) power = 0.01;
      },
      bot: () => (!live() && fresh && power < need() - 0.004 ? ['go'] : []),
      hero: () => {
        const ball = live();
        return {
          x: from.x - 14,
          y:
            140 -
            (ball && ball.t < 24 ? Math.sin((ball.t / 24) * Math.PI) * 12 : 0) -
            (s.won ? Math.abs(Math.sin(s.won / 9)) * 12 : 0),
          pose:
            ball && ball.vy < -1 && ball.t < 40
              ? 'jump'
              : power
                ? 'crouch'
                : 'stand',
        };
      },
      draw(p) {
        const { x, y } = seen;
        const jolt = Math.round(Math.sin(shake * 1.6) * (shake / 7));
        // The fans jump in a wave when it goes in, and sink when it does not.
        for (const { x: fx, kind, beat } of FANS) {
          const wave = cheer - Math.abs(fx - x) / 14;
          const happy = s.won > 0 || (wave > 0 && cheer < 54);
          const jump = happy
            ? Math.abs(Math.sin((s.won ? s.t : wave) / 5.5 + beat * 0.2)) *
              13 *
              (s.won ? 1 : 1 - wave / 60)
            : 0;
          const low = sigh < 50 ? Math.sin((sigh / 50) * Math.PI) * 7 : 0;
          const nod = Math.sin(s.t / 16 + beat) * 1.2;
          fans[kind][happy ? 1 : 0](p, fx, 114 - jump + low + nod);
        }
        for (let i = -1; i < 6; i++) boarding(p, i * 48, PH - 25);
        hoopFoot(p, x + 30, PH);
        for (let py = PH - 40; py > y - 14; py -= 12) hoopPole(p, x + 30, py);
        hoopBoard(p, x + 17 + jolt, y);
        const u = power > 1 ? 2 - power : power;
        if (!live() && back > 8) {
          // The first half of the way; faint until he puts power in it.
          const v = speed(power ? u : 0.45);
          const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
          for (let i = 2; i < (power ? 11 : 8); i++) {
            const t = i * 3;
            const [dx, dy] = [
              from.x + v * ux * t,
              from.y - v * uy * t + (G * t * t) / 2,
            ];
            p.rect(dx - 2, dy - 2, 4, 4, 'rgba(23,17,31,0.7)');
            p.rect(
              dx - 1,
              dy - 1,
              2,
              2,
              power ? '#ffe08a' : aimed < 30 ? '#ffffff' : '#e8d4d0'
            );
          }
        }
        // The next ball bounces in from the side.
        const roll = 1 - ease(back / 22);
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
        const drawBall = ({ x: bx, y: by, spin, t, done, vx, vy }: Ball) => {
          const flat = by >= 134 && vy < 0 ? 0.2 : 0;
          if (row > 1 && !done)
            for (let i = 6; i > 0; i--) {
              const lick = Math.sin(s.t * 0.9 + i * 2) * 1.6;
              p.disc(
                bx - vx * i * 1.5,
                by - vy * i * 1.5 + lick,
                6 - i * 0.7,
                i > 4 ? '#c8352c' : i > 2 ? '#f07f2e' : '#ffc93d'
              );
            }
          const { g } = p;
          g.save();
          g.globalAlpha = done ? Math.min(1, (90 - t) / 20) : 1;
          basketball(p, bx, by + flat * 5, spin * t, 1 + flat, 1 - flat);
          g.restore();
        };
        // The back of the net is behind every ball, its front only before those
        // that come from above.
        ring(false);
        threads(true);
        for (const ball of balls) if (ball.over) drawBall(ball);
        threads(false);
        ring(true);
        for (const ball of balls) if (!ball.over) drawBall(ball);
        if (!live()) {
          const drop = Math.abs(Math.cos(((s.t % 28) / 28) * Math.PI)) - 1;
          const low = drop * -11 * dribble;
          const flat = low > 10 ? 0.14 : 0;
          basketball(
            p,
            from.x - roll * 62,
            from.y - Math.abs(Math.sin(roll * 6)) * 16 * roll + low - u * 5,
            -roll * 8,
            1 + flat,
            1 - flat
          );
        }
        for (const { x: bx, y: by, t } of bits)
          p.rect(bx, by, t > 10 ? 1 : 2, t > 10 ? 1 : 2, '#ffe08a');
        // Bubbles up while he holds on, and trembles when it is a lot.
        const hot = u > 0.8 ? Math.sin(s.t * 1.7) : 0;
        powerTube(p, -9 + hot, PH);
        const high = Math.round(74 * u);
        const c = u > 0.8 ? '#ff6a5c' : '#ffc93d';
        p.rect(-12 + hot, 122 - high, 6, high, c);
        p.rect(-12 + hot, 122 - high, 2, high, u > 0.8 ? '#ffb0a0' : '#fff0a8');
        if (u > 0.05) p.rect(-12 + hot, 122 - high, 6, 1, '#ffffff');
      },
    };
  },
};

/* Owl: catch the code that does nothing. */
export const dead: Rules = {
  title: 'Dead code',
  how: ['Catch code that does nothing.', '← → flies, space dives'],
  goal: 10,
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
    interface Mouse {
      x: number;
      text: string;
      dead: boolean;
      kind: number;
      /** Ticks since it was caught, and since it was let go again. */
      held: number;
      free: number;
      y: number;
      vy: number;
    }
    const [HOME, HOLE] = [228, 18];
    const [HIGH, LOW] = [18, 100];
    /** Ticks from the push to the ground, and until it is up again. */
    const [DOWN, UP] = [20, 46];
    let mice: Mouse[] = [];
    let same = 0;
    const owl = { x: 90, y: HIGH, vx: 0, flap: 0 };
    let dive = 0;
    let gulp = 99;
    let feathers = 99;
    let aim: number | undefined;
    let seen: number | undefined;
    let wants = 0;
    let way = 1;
    /** How it holds itself; everything in it takes a moment. */
    const look: OwlPose = {
      side: 1,
      pitch: -0.15,
      roll: 0,
      beat: 0,
      power: 0.6,
      fold: 0,
      reach: 0,
      grip: 0,
      nod: 0.3,
      open: 1,
      full: 0,
    };
    const poise = () => {
      const eats = mice.some((m) => m.held > 10);
      const fast = Math.abs(owl.vx);
      const want = {
        pitch: -0.15 + fast * 0.08,
        power: 0.55 + fast * 0.06,
        fold: 0,
        reach: 0,
        grip: 0,
        nod: 0.3,
      };
      // Rears up, drops with its wings folded, brakes, and climbs again.
      if (dive && dive < 6)
        Object.assign(want, { pitch: -0.6, power: 1.1, nod: 0.5 });
      else if (dive && dive < DOWN - 5)
        Object.assign(want, { pitch: 1, power: 0.1, fold: 1, nod: -0.1 });
      else if (dive && dive < DOWN + 7)
        Object.assign(want, { pitch: -0.8, power: 0.9, reach: 1, nod: 0.6 });
      else if (dive)
        Object.assign(want, { pitch: -0.5, power: 1, reach: 0.45, nod: 0.3 });
      if (mice.some((m) => m.held)) want.grip = 1;
      if (eats) want.nod = 0.75;
      for (const key of Object.keys(want) as (keyof typeof want)[])
        look[key] += (want[key] - look[key]) * 0.3;
      look.side += (way - look.side) * 0.16;
      look.roll += (clamp(owl.vx * 0.07, -0.2, 0.2) - look.roll) * 0.2;
      look.beat = owl.flap;
      look.full = gulp < 24 ? Math.sin((gulp / 24) * Math.PI) : 0;
      const shut = gulp < 26 || (!dive && s.t % 140 < 6);
      look.open += (Number(!shut) - look.open) * 0.5;
    };
    const speed = () => 0.8 + s.score * 0.05;
    const running = (m: Mouse) => !m.held && !m.free;
    const add = () => {
      const last = mice[mice.length - 1];
      let isDead = s.random() < 0.5;
      if (same > 1) isDead = !last.dead;
      same = last && isDead === last.dead ? same + 1 : 0;
      mice.push({
        x: HOME + 38,
        text: s.pick(
          (isDead ? nothing : useful).filter((t) => t !== last?.text)
        ),
        dead: isDead,
        kind: s.int(0, miceArt.length - 1),
        held: 0,
        free: 0,
        y: PH,
        vy: 0,
      });
    };
    const snatch = () => {
      const near = mice
        .filter(
          (m) => running(m) && m.x < HOME - 14 && Math.abs(m.x - owl.x) < 25
        )
        .toSorted((a, b) => Math.abs(a.x - owl.x) - Math.abs(b.x - owl.x))[0];
      feathers = 0;
      s.sound.dig();
      s.thud(near ? 6 : 3);
      if (!near) return;
      near.held = 1;
      if (near.dead) s.good(near.x, 60);
      else s.bad(near.x, 60, 'needed that');
    };
    return {
      mark: () => ({ x: owl.x, y: owl.y }),
      step({ held, hit, click, mouse }) {
        gulp++;
        feathers++;
        const lead = mice.reduce(
          (x, m) => Math.max(x, running(m) ? m.x : 0),
          0
        );
        if (lead < HOME - 42) add();
        for (const m of mice) {
          if (m.held) {
            m.held++;
            // Eaten on the way up, or dropped.
            if (m.dead && m.held === 24) {
              gulp = 0;
              s.sound.bounce();
            }
            if (!m.dead && m.held > 9)
              Object.assign(m, {
                held: 0,
                free: 1,
                x: owl.x,
                y: owl.y + 40,
                vy: 0,
              });
          } else if (m.free) {
            m.free++;
            m.vy += 0.24;
            m.y = Math.min(PH, m.y + m.vy);
            if (m.y === PH) m.x -= 2.6;
          } else {
            m.x -= speed();
            if (m.x < HOLE && m.dead) {
              m.free = 1;
              s.bad(HOLE + 24, 60, 'that did nothing');
            }
          }
        }
        mice = mice.filter((m) => m.x > HOLE - 40 && !(m.dead && m.held >= 24));

        const keys = Number(held.has('right')) - Number(held.has('left'));
        if (keys) aim = undefined;
        else if (mouse && (click || (seen !== undefined && mouse.x !== seen)))
          aim = mouse.x;
        seen = mouse?.x;
        let push = keys * 0.26;
        if (!keys && aim !== undefined)
          push = clamp((aim - owl.x) * 0.03 - owl.vx * 0.2, -0.3, 0.3);
        // In a dive it only steers a bit, towards what is right below it.
        if (dive) {
          push *= 0.3;
          const prey = mice.find(
            (m) => running(m) && Math.abs(m.x - owl.x) < 26
          );
          if (prey && dive < DOWN)
            push += clamp((prey.x - owl.x) * 0.01, -0.12, 0.12);
        }
        owl.vx = clamp((owl.vx + push) * (push ? 0.97 : 0.9), -2.8, 2.8);
        owl.x = clamp(owl.x + owl.vx, 8, 232);
        if (Math.abs(owl.vx) > 0.5) way = Math.sign(owl.vx);
        if (hit.has('go') || hit.has('down')) wants = 12;
        else if (click) wants = 60;
        else if (wants) wants--;
        if (dive) {
          dive++;
          if (dive === DOWN) snatch();
          const down = Math.max(0, dive - 5) / (DOWN - 5);
          owl.y =
            dive < 6
              ? HIGH - Math.sin((dive / 6) * 1.57) * 6
              : dive <= DOWN
                ? HIGH - 6 + down * down * (LOW - HIGH + 6)
                : LOW - ease((dive - DOWN) / (UP - DOWN)) * (LOW - HIGH);
          if (dive >= UP) dive = 0;
        } else {
          owl.y = HIGH + Math.sin(s.t / 15) * 2;
          const there =
            !click && (aim === undefined || Math.abs(aim - owl.x) < 9);
          if (wants && there) {
            dive = 1;
            wants = 0;
            s.sound.swing();
          }
        }
        // Beats its wings harder on the way up, and folds them going down.
        owl.flap += dive > DOWN ? 0.42 : 0.15 + Math.abs(owl.vx) * 0.05;
        poise();
      },
      bot() {
        if (dive) return [];
        const prey = mice.find((m) => running(m) && m.dead && m.x < HOME - 6);
        if (!prey) return owl.x > 130 ? ['left'] : [];
        const to = clamp(prey.x - speed() * DOWN, 12, 220);
        const off = to - owl.x - owl.vx * 9;
        if (Math.abs(off) < 7) return ['go'];
        return [off > 0 ? 'right' : 'left'];
      },
      hero: () => {
        const { seat } = owlSpots(look);
        return {
          x: owl.x + seat.x,
          y: owl.y + seat.y + 7 + Math.cos(look.beat) * look.power * 0.8,
          flip: look.side < 0,
          pose: 'ride',
          spin: clamp((look.pitch + 0.15) * 0.62, -0.4, 0.6),
        };
      },
      front: (p) => drawNearWing(p, owl.x, owl.y, look),
      draw(p) {
        stump(p, HOME + 6, PH);
        p.g.save();
        p.g.translate(HOLE - 12, PH);
        p.g.scale(-1, 1);
        stump(p, 0, 0);
        p.g.restore();
        const signed = (m: Mouse, x: number, y: number) => {
          const calm = running(m);
          const above = calm && dive > 0 && Math.abs(m.x - owl.x) < 44;
          const step = s.t * 0.42 + m.kind;
          const hop = calm ? Math.abs(Math.sin(step)) * 2 : 0;
          // It shivers with fear once there is a shadow over it.
          const fear = above ? Math.sin(s.t * 1.9) : 0;
          const lean = above ? 0.12 : Math.sin(step) * 0.05;
          const dangle = calm ? 0 : Math.sin(s.t * 0.8) * 0.25;
          for (const side of [-1, 1])
            mouseFoot(
              p,
              x - 2 + side * 5 + Math.sin(step + side) * 2.5,
              y - 3 - Math.max(0, Math.cos(step + side)) * 2
            );
          p.g.save();
          p.g.translate(p.snap(x + 5 + fear), p.snap(y - 11 - hop));
          p.g.rotate(lean + dangle);
          // Put up once it is outside, and down again before the other hole.
          const up = calm
            ? ease((HOME - 16 - x) / 18) * ease((x - HOLE - 16) / 16)
            : 1;
          p.g.scale(up, up);
          codeSign(p, 0, 0);
          p.text(m.text, 0, -30, '#4a2a20', { align: 'center' });
          p.g.restore();
          miceArt[m.kind](p, x + fear, y - 1 - hop, dangle * 0.5);
        };
        for (const m of mice) {
          if (m.held) continue;
          const at =
            m.y < PH
              ? undefined
              : m.x > HOME - 24
                ? { x: HOME + 6, side: 1 }
                : m.x < HOLE + 22
                  ? { x: HOLE - 12, side: -1 }
                  : undefined;
          if (at) hole(p, at.x, PH, at.side, () => signed(m, m.x, m.y));
          else signed(m, m.x, m.y);
        }
        // Its shadow says where it comes down.
        const deep = clamp((owl.y - HIGH) / (LOW - HIGH), 0, 1);
        p.g.globalAlpha = 0.18 + deep * 0.2;
        p.ellipse(owl.x, PH - 1, 12 + deep * 10, 2, K);
        p.g.globalAlpha = 1;

        const { x, y } = owl;
        const load = mice.find((m) => m.held);
        if (load) {
          // From its claws up to its beak.
          const { claws, beak } = owlSpots(look);
          const up = ease((load.held - 12) / 12);
          p.g.save();
          p.g.translate(
            p.snap(x + claws.x + (beak.x - claws.x) * up),
            p.snap(y + claws.y + 15 + (beak.y - claws.y - 11) * up)
          );
          p.g.scale(1 - up * 0.8, 1 - up * 0.8);
          signed(load, 0, 0);
          p.g.restore();
        }
        drawOwl(p, x, y, look);
        // Feathers and dust where it was down.
        if (feathers < 34)
          for (let i = 0; i < 10; i++) {
            const side = i % 2 ? 1 : -1;
            const out =
              side * (6 + ease(feathers / 20) * (12 + hash(i, 1) * 22));
            const fy =
              PH - 8 - Math.sin((feathers / 34) * 2.6) * (8 + hash(i, 2) * 18);
            if (i < 4)
              p.disc(x + out, PH - 3, Math.max(0, 4 - feathers / 7), '#c4a898');
            else {
              p.rect(x + out - 2, fy, 5, 2, i % 3 ? '#e8a868' : '#f8dcb0');
              p.rect(x + out, fy + 1, 2, 1, '#8e4c24');
            }
          }
      },
    };
  },
};

/* wary: every value goes to its own type, and nothing else gets in. */
export const sorter: Rules = {
  title: 'Strictly typed',
  stand: -12,
  how: ['Turn the slide to the right type.', '← string   ↓ number   → boolean'],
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
    interface Value {
      text: string;
      type: number;
      /** Where the slide sent it, and ticks since then. */
      to: number;
      t: number;
    }
    let same = 0;
    let before = -1;
    const make = (): Value => {
      let type = s.int(0, 2);
      if (type === before && same++) type = (type + s.int(1, 2)) % 3;
      if (type !== before) same = 0;
      before = type;
      const [text] = s.pick(values.filter(([, t]) => t === type));
      return { text, type, to: -1, t: 0 };
    };
    const queue = Array.from({ length: 5 }, make);
    /** On their way down, and those that were thrown out again. */
    let out: Value[] = [];
    const spat: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      turn: number;
      text: string;
    }[] = [];
    const [PIVOT, MOUTH] = [36, 106];
    /** Ticks to the slide, along it, and through the air. */
    const [DROP, ALONG, FLY] = [13, 9, 17];
    let next = -30;
    let to = 1;
    let turn = 0;
    let spin = 0;
    let seen: number | undefined;
    const col = (n: number) => 34 + n * 86;
    /** Ticks since each of them ate something good, or something bad. */
    const ate = [99, 99, 99];
    const angry = [99, 99, 99];
    const lids = [0, 0, 0];
    const gap = () => 86 - s.score * 2.6;
    const lead = { t: 99 };
    return {
      mark: () => ({ x: col(1), y: 90 }),
      step({ hit, click, mouse }) {
        next++;
        lead.t++;
        const key = keys.findIndex((k) => hit.has(k));
        const was = to;
        if (key >= 0) to = key;
        else if (mouse && (click || (seen !== undefined && mouse.x !== seen)))
          to = clamp(Math.floor(mouse.x / 80), 0, 2);
        seen = mouse?.x;
        if (to !== was) s.sound.press();
        // It swings over with a spring, a bit too far.
        spin = (spin + ((1 - to) * 0.98 - turn) * 0.2) * 0.72;
        turn += spin;
        if (next >= gap()) {
          next = 0;
          lead.t = 0;
          const [first] = queue.splice(0, 1);
          queue.push(make());
          out.push(first);
        }
        for (const v of out) {
          v.t++;
          if (v.t === DROP) {
            v.to = to;
            spin += (to - 1) * 0.05;
            s.sound.bounce();
          }
        }
        const gone = DROP + ALONG + FLY;
        for (const v of out.filter(({ t }) => t === gone)) {
          if (v.to === v.type) {
            ate[v.to] = 0;
            s.thud(4);
            s.good(col(v.to), 62);
          } else {
            angry[v.to] = 0;
            s.bad(col(v.to), 62, ['string', 'number', 'boolean'][v.type]);
            const vx =
              v.to === 1 ? (s.random() < 0.5 ? -2 : 2) : (v.to - 1) * 1.1;
            spat.push({
              x: col(v.to),
              y: 92,
              vx,
              vy: -5,
              turn: 0,
              text: v.text,
            });
          }
        }
        out = out.filter(({ t }) => t < gone);
        for (const it of spat) {
          it.vy += 0.22;
          it.x += it.vx;
          it.y += it.vy;
          it.turn += 0.16;
        }
        if (spat[0]?.y > PH + 80) spat.shift();
        for (let i = 0; i < 3; i++) {
          ate[i]++;
          angry[i]++;
          const coming = out.some((v) => v.to === i);
          const wide = s.won ? 0.3 : coming ? 1 : to === i ? 0.55 : 0.06;
          lids[i] += (wide - lids[i]) * (coming ? 0.3 : 0.18);
          if (!ate[i]) lids[i] = 0;
        }
      },
      bot() {
        const due = out.find(({ to: way }) => way < 0) ?? queue[0];
        return due.type === to || s.t % 8 ? [] : [keys[due.type]];
      },
      draw(p) {
        const value = (
          x: number,
          y: number,
          text: string,
          a = 0,
          wide = 1,
          tall = wide
        ) => {
          p.g.save();
          p.g.translate(p.snap(x), p.snap(y));
          p.g.rotate(a);
          p.g.scale(wide, tall);
          capsule(p, 0, 0);
          p.text(text, 0, -6, '#3a2a3a', { align: 'center' });
          p.g.restore();
        };
        for (let y = -82; y < 0; y += 24) glassTube(p, 120, Math.min(y, -12));
        // They move up, one bumping into the next.
        const down = Math.max(0, 1 - lead.t / 12);
        inside(p, 90, -80, 60, 94, () =>
          queue.forEach(({ text }, i) => {
            const push = Math.max(0, Math.min(1, down * 1.3 - i * 0.08));
            const bump =
              lead.t > 12 && lead.t < 20
                ? Math.sin((lead.t - 12) * 0.8) * 1.4
                : 0;
            value(120, -3 - i * 24 - push ** 2 * 24 - bump, text);
          })
        );
        for (let y = -82; y < 0; y += 24) glassShine(p, 120, Math.min(y, -12));
        tubeRing(p, 120, -40);

        const names = ['string', 'number', 'boolean'];
        const chest = (i: number, front: boolean) => {
          const x =
            col(i) +
            (angry[i] < 24 ? Math.sin(angry[i] * 1.4) * (3 - angry[i] / 8) : 0);
          // Three bites, each a bit smaller.
          const bite =
            ate[i] < 30
              ? Math.abs(Math.sin((ate[i] / 10) * Math.PI)) * (1 - ate[i] / 34)
              : 0;
          const land = ate[i] < 8 ? Math.sin((ate[i] / 8) * Math.PI) * 0.1 : 0;
          const hop = s.won ? Math.abs(Math.sin(s.won / 8 + i)) * 8 : 0;
          const breath = Math.sin(s.t / 24 + i * 2) * 0.7;
          const up =
            lids[i] * 21 +
            bite * 7 +
            (angry[i] < 14 ? 22 - angry[i] : 0) +
            breath +
            1;
          const y = PH - hop;
          const { back, base, lid } = chests[i];
          if (!front) {
            back(p, x, y - 21, 0, 1, 1 + up / 40);
            const tilt = (i - 1) * lids[i] * 0.09;
            const ly = y - 31 - up;
            lid(p, x, ly, tilt, 1 + land, 1 - land);
            // Follows what comes; happy or cross for a while.
            for (const side of [-1, 1]) {
              const [ex, ey] = [x + side * 11, ly - 16 + side * tilt * 11];
              if (ate[i] < 40 || s.won) {
                p.line(ex - 4, ey + 1, ex, ey - 3, K, 2);
                p.line(ex, ey - 3, ex + 4, ey + 1, K, 2);
              } else if (angry[i] < 50) {
                p.disc(ex, ey + 1, 3, '#c83a34');
                p.line(
                  ex - 5,
                  ey - 3 - side * 2,
                  ex + 5,
                  ey - 3 + side * 2,
                  K,
                  2
                );
              } else if ((s.t + i * 60) % 200 < 7) p.rect(ex - 5, ey, 10, 2, K);
              else {
                const look = clamp((120 - x) / 40, -2, 2);
                p.disc(ex + look, ey - 2, 3.4, K);
                p.rect(ex + look - 2, ey - 4, 2, 2, '#ffffff');
              }
            }
            return;
          }
          base(p, x, y, 0, 1 + land, 1 - land);
          p.text(names[i], x + 0.5, y - 20, '#3a2a3a', { align: 'center' });
        };
        for (const i of [0, 1, 2]) chest(i, false);
        slide(p, 120, 27, turn);
        for (const v of out) {
          const { t, text } = v;
          let [x, y, a] = [120, -3, 0];
          let wide = 1;
          let tall: number;
          if (t < DROP) {
            y += (t / DROP) ** 2 * (PIVOT + 2 - y);
            tall = 1.12;
            wide = 0.94;
          } else {
            const way = v.to - 1;
            const end = { x: 120 + way * 30, y: PIVOT + (way ? 20 : 28) };
            const u = (t - DROP) / ALONG;
            if (u < 1) {
              x += (end.x - 120) * u;
              y += PIVOT + 5 + (end.y - PIVOT - 2) * u;
              a = way * 0.5 * u;
              tall = 1 - Math.sin(u * Math.PI) * 0.14;
            } else {
              const w = (t - DROP - ALONG) / FLY;
              x = end.x + (col(v.to) - end.x) * w;
              y =
                end.y +
                (MOUTH + 6 - end.y) * w * w -
                Math.sin(w * Math.PI) * (way ? 15 : 0);
              a = way * (0.5 - w * 0.7);
              wide = 1 - w * 0.22;
              tall = wide;
            }
          }
          value(x, y, text, a, wide, tall);
        }
        tubeRing(p, 120, 15);
        for (const i of [0, 1, 2]) chest(i, true);
        for (const it of spat) value(it.x, it.y, it.text, it.turn, 0.85);
        // Crumbs, while it chews.
        ate.forEach((age, i) => {
          if (age > 26) return;
          for (let k = 0; k < 8; k++) {
            const side = k % 2 ? 1 : -1;
            p.rect(
              col(i) + side * (16 + age * (0.4 + hash(k, i))),
              98 - age * (0.8 + hash(k, 3)) + age * age * 0.08,
              age > 16 ? 1 : 2,
              2,
              k % 3 ? '#fff4dc' : '#ffd75c'
            );
          }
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

/* grill: a pizza is gone in one bite; make another one just like it. */
const PIZZA = { x: 88, y: 100 };
/** Where the k-th of n bits lies on a pizza. */
const strewn = (k: number, n: number) => {
  const r = Math.sqrt((k + 0.6) / n);
  return { x: Math.cos(k * 2.4) * r * 33, y: Math.sin(k * 2.4) * r * 9.5 - 2 };
};
export const plate: Rules = {
  title: 'What was in it?',
  stand: -12,
  how: ['What was on the pizza? Make it again.', '← → picks, space drops it'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const N = foodNames.length;
    /** How many toppings each pizza has. */
    const SIZES = [2, 3, 3, 4];
    const BITS = 5;
    const BEAR = { x: 206, y: 106 };
    let round = 0;
    let on: number[] = [];
    /** What lies on the new one, and ticks since it fell there. */
    let done: { food: number; t: number }[] = [];
    /** Shown, on its way into the bear, being made, and eaten again. */
    let phase: 'show' | 'eat' | 'make' | 'feed' = 'show';
    let t = 0;
    let at = 0;
    let pos = 0;
    let speed = 0;
    let swing = 0;
    let drop: { food: number; y: number; v: number } | undefined;
    /** Bounced off, as nobody wants it. */
    let off: {
      food: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      turn: number;
    }[] = [];
    /** Hooks fill up again from above. */
    const back = foodNames.map(() => 99);
    const mood = { chew: 99, yes: 99, no: 99 };
    let wants = false;
    const bring = () => {
      const all = foodNames.map((_, i) => i);
      const last = on;
      on = [];
      while (on.length < SIZES[round % SIZES.length]) {
        const next = s.pick(all.filter((i) => !on.includes(i)));
        // Not the same pizza twice in a row.
        if (last.includes(next) && s.random() < 0.6) continue;
        on.push(next);
      }
      done = [];
      phase = 'show';
      t = 0;
    };
    bring();
    const time = () => 116 - round * 10 + on.length * 12;
    const patience = 720;
    const wrap = (d: number) => ((((d + N / 2) % N) + N) % N) - N / 2;
    const to = (next: typeof phase) => {
      phase = next;
      t = 0;
    };
    const fall = (food: number) => {
      if (on.includes(food)) {
        done.push({ food, t: 0 });
        mood.yes = 0;
        s.sound.dig();
        s.thud(4);
        s.good(PIZZA.x, 74);
        if (done.length === on.length) to('feed');
        return;
      }
      mood.no = 0;
      s.sound.bounce();
      off.push({
        food,
        x: PIZZA.x,
        y: PIZZA.y - 8,
        vx: -1.5,
        vy: -3.4,
        turn: 0,
      });
      s.bad(PIZZA.x, 74, `no ${foodNames[food]}`);
    };
    return {
      mark: () => ({ x: PIZZA.x, y: PIZZA.y }),
      step({ hit, click, mouse }) {
        t++;
        mood.chew++;
        mood.yes++;
        mood.no++;
        back.forEach((v, i) => (back[i] = v + 1));
        const was = pos;
        speed = (speed + wrap(at - pos) * 0.11) * 0.66;
        pos += speed;
        // They hang, so they swing after it.
        swing += (-(pos - was) * 2.6 - swing) * 0.2;
        for (const it of done) it.t++;
        for (const it of off) {
          it.vy += 0.2;
          it.x += it.vx;
          it.y += it.vy;
          it.turn -= 0.12;
        }
        off = off.filter(({ y }) => y < PH + 60);
        if (drop) {
          drop.v += 0.42;
          drop.y += drop.v;
          if (drop.y >= PIZZA.y - 6) {
            const { food } = drop;
            drop = undefined;
            fall(food);
          }
        }
        if (phase === 'show' && t > time()) {
          to('eat');
          s.sound.swing();
        }
        if (
          (phase === 'eat' || phase === 'feed') &&
          t === (phase === 'eat' ? 20 : 46)
        ) {
          mood.chew = 0;
          s.sound.dig();
        }
        if (phase === 'eat' && t > 44) to('make');
        if (phase === 'feed' && t > 82 && !s.won) {
          round++;
          bring();
        }
        const way = Number(hit.has('right')) - Number(hit.has('left'));
        if (way) {
          at += way;
          s.sound.press();
        }
        if (phase !== 'make') {
          wants = false;
          return;
        }
        if (t > patience) {
          t = 60;
          mood.no = 0;
          return s.bad(BEAR.x, 40, 'too hungry');
        }
        if (click && mouse) {
          // Goes there first, and lets go of it when it hangs over the pizza.
          // Those at the ends are half hidden, so they are only brought nearer.
          const d = Math.round((mouse.x - PIZZA.x) / 36);
          at = Math.round(pos) + clamp(d, -3, 3);
          wants = Math.abs(d) < 3;
        } else if (hit.has('go') || hit.has('down')) wants = true;
        if (!wants || drop || Math.abs(at - pos) > 0.12 || t < 16) return;
        wants = false;
        const food = ((at % N) + N) % N;
        if (back[food] < 20 || done.some((it) => it.food === food)) return;
        back[food] = 0;
        drop = { food, y: 34, v: 0.4 };
        s.sound.swing();
      },
      bot() {
        if (phase !== 'make' || t < 20 || drop || s.t % 7) return [];
        const next = on.find((i) => done.every(({ food }) => food !== i));
        if (next === undefined) return [];
        const d = wrap(next - at);
        return d ? [d > 0 ? 'right' : 'left'] : ['go'];
      },
      draw(p) {
        // The rail, with the pantry at its end.
        const names: (() => void)[] = [];
        // Whatever hangs from it ends in the dark slots of the two.
        const hang = (i: number) => {
          const d = wrap(i - pos);
          const x = PIZZA.x + d * 36;
          const mine = phase === 'make' && Math.abs(d) < 0.5;
          const grow = 1 + Math.max(0, 1 - Math.abs(d)) * 0.25;
          p.g.save();
          p.g.translate(p.snap(x), -10);
          p.g.rotate(swing + Math.sin(s.t / 22 + i) * 0.04);
          foodHook(p, 0, 0);
          if (back[i] >= 14) {
            const u = Math.min(1, (back[i] - 14) / 10);
            foods[i](p, 0, 34, 0, grow * (u < 1 ? u * (1.6 - u * 0.6) : 1));
          }
          p.g.restore();
          if (mine)
            names.push(() =>
              p.text(foodNames[i], x, 44, '#fff4dc', {
                align: 'center',
                outline: K,
              })
            );
        };
        pantry(p, BEAR.x + 15, -30);
        hatch(p, -5, -30);
        inside(p, 10, -40, BEAR.x - 28, 100, () => {
          for (let x = 0; x < 200; x += 24) railPart(p, x, -14);
          foodNames.forEach((_, i) => hang(i));
        });
        for (const name of names) name();

        // The one who is waiting for it.
        const { chew, yes, no } = mood;
        const bite = chew < 44 ? Math.sin(chew * 0.58) * (1 - chew / 60) : 0;
        const open =
          phase === 'eat' || phase === 'feed'
            ? Math.max(
                0,
                Math.sin(
                  (clamp(t - (phase === 'eat' ? 0 : 26), 0, 21) / 21) * Math.PI
                )
              )
            : 0;
        const late = phase === 'make' ? clamp((t - 420) / 300, 0, 1) : 0;
        const drum = late ? Math.abs(Math.sin(s.t * 0.3)) * late * 2 : 0;
        const breath = Math.sin(s.t / 26) * 0.012;
        const nod =
          (yes < 24 ? Math.sin(yes * 0.52) * 3 : 0) -
          open * 5 +
          bite * 2 -
          (s.won ? Math.abs(Math.sin(s.won / 8)) * 7 : 0) -
          drum;
        const shake = no < 30 ? Math.sin(no * 0.75) * 0.14 * (1 - no / 30) : 0;
        bearBody(p, BEAR.x, BEAR.y + 6, 0, 1 - breath, 1 + breath * 2);
        p.g.save();
        p.g.translate(p.snap(BEAR.x), p.snap(BEAR.y - 34 + nod));
        p.g.rotate(shake - open * 0.08);
        bearHead(p, 0, 0, 0, 1 - bite * 0.05, 1 + bite * 0.05);
        bearFace(p, {
          glad: yes < 34 || chew < 60 || s.won > 0,
          cross: no < 40 || late > 0.4,
          blinks: s.t % 180 < 7,
          look: phase === 'show' ? -1.6 : 0,
          open,
          chew,
          bite,
        });
        p.g.restore();

        cafeTable(p, 144, 104);
        // Fork and knife are ready, and beat on the table if it takes long.
        bearFists.forEach((fist, i) => {
          const side = i ? 1 : -1;
          const beat = late
            ? Math.max(0, Math.sin(s.t * 0.3 + i * Math.PI)) * late * 5
            : 0;
          fist(p, BEAR.x + side * 33, 111 - beat, side * 0.16);
        });
        // The pizza: slides in, waits, and jumps into his mouth.
        const pie = (
          u: number,
          came: number,
          list: readonly number[],
          ticks: (n: number) => number
        ) => {
          const hop = Math.sin(u * Math.PI) * 34;
          const x = PIZZA.x - (1 - came) * 150 + (BEAR.x - PIZZA.x) * u;
          const y = PIZZA.y + (56 - PIZZA.y) * u - hop;
          const size = 1 - u * 0.62;
          const jelly = Math.sin(Math.min(1, came) * 9) * (1 - came) * 0.1;
          p.g.save();
          p.g.translate(p.snap(x), p.snap(y));
          p.g.rotate(-u * 0.5 + (1 - came) * 0.06);
          p.g.scale(size * (1 + jelly), size * (1 - jelly));
          pizza(p, 0, 0);
          const n = on.length;
          for (let i = 0; i < BITS; i++)
            list.forEach((food, k) => {
              const end = strewn(i * n + k, n * BITS);
              const v = clamp(ticks(k) / (8 + i * 2), 0, 1);
              foodBits[food](
                p,
                end.x * ease(v),
                end.y - Math.sin(v * Math.PI) * (10 + i * 3) - (1 - v) * 4,
                (i % 2 ? 1 : -1) * (1 - v) * 3
              );
            });
          p.g.restore();
        };
        const served = () => {
          if (phase === 'show' || (phase === 'eat' && t < 21))
            return pie(
              phase === 'eat' ? ease(t / 21) : 0,
              phase === 'show' ? ease(t / 20) : 1,
              on,
              () => 99
            );
          const came =
            phase === 'make' ? ease(t / 16) : phase === 'feed' ? 1 : 0;
          const u = phase === 'feed' ? ease((t - 26) / 21) : 0;
          if (u < 1)
            pie(
              u,
              came,
              done.map(({ food }) => food),
              (k) => done[k].t
            );
        };
        // Out of the slot in the side of the oven.
        oven(p, 0, PH);
        inside(p, -12, PH - 60, 18, 18, () =>
          fire(p, -3, PH - 42, 13, 15, s.t / 60, 2)
        );
        inside(p, 18, -80, PW + 80, PH + 80, served);
        if (drop) {
          const long = Math.min(0.25, drop.v * 0.03);
          foods[drop.food](p, PIZZA.x, drop.y, 0, 1.2 - long, 1.2 + long);
        }
        for (const it of off) foods[it.food](p, it.x, it.y, it.turn);
        // Crumbs of the last bite.
        if (chew < 30)
          for (let i = 0; i < 12; i++) {
            const side = i % 2 ? 1 : -1;
            p.rect(
              BEAR.x + side * (10 + chew * (0.3 + hash(i, 7) * 0.9)),
              64 - chew * (0.8 + hash(i, 8)) + chew * chew * 0.09,
              chew > 20 ? 1 : 3,
              2,
              ['#d89048', '#ffd070', '#e0483c'][i % 3]
            );
          }
      },
    };
  },
};

/* axum-codec: requests in five formats, and one server that takes them all. */
export const dial: Rules = {
  title: 'Accept: anything',
  how: ['Turn the wheel, so that every', 'request meets its format. ← → turns'],
  goal: 10,
  lives: 3,
  start: (s) => {
    const N = FORMATS.length;
    const SLICE = TAU / N;
    const [cx, cy] = [PW / 2, 82];
    interface Plane {
      kind: number;
      /** Where it comes from, seen from the middle, and how far off it is. */
      a: number;
      far: number;
      t: number;
    }
    /** Mostly from the sides, so that he can stand on top. */
    const WAYS = [0, Math.PI, -0.62, Math.PI + 0.62, 0.2, Math.PI - 0.2];
    let coming: Plane[] = [];
    /** Swallowed ones, their answers, and those that did not fit. */
    let gone: (Plane & { ok: boolean })[] = [];
    let turn = s.random() * TAU;
    let speed = 0;
    let next = 20;
    let before = -1;
    let old = -1;
    let grab: number | undefined;
    /** Ticks it still belongs to the pointer. */
    let dragged = 0;
    const mood = { good: 99, bad: 99 };
    const dents = FORMATS.map(() => 99);
    let step = 0;
    const wrap = (a: number) => a - TAU * Math.round(a / TAU);
    const fieldAt = (a: number) =>
      ((Math.round((a - turn) / SLICE) % N) + N) % N;
    const pace = () => 1.05 + s.score * 0.07;
    const send = () => {
      let way = s.int(0, WAYS.length - 1);
      if (way === before) way = (way + s.int(1, WAYS.length - 1)) % WAYS.length;
      before = way;
      let kind = s.int(0, N - 1);
      if (kind === old) kind = (kind + s.int(1, N - 1)) % N;
      old = kind;
      coming.push({ kind, a: WAYS[way], far: 172, t: 0 });
      next = 128 - s.score * 5;
    };
    return {
      mark: () => ({ x: cx, y: cy }),
      step({ held, click, mouse }) {
        mood.good++;
        mood.bad++;
        dents.forEach((v, i) => (dents[i] = v + 1));
        const way = Number(held.has('right')) - Number(held.has('left'));
        speed = clamp(speed + way * 0.0085, -0.085, 0.085) * (way ? 1 : 0.84);
        // The pointer drags it around by its rim, and stops it by staying.
        if (mouse) {
          const a = Math.atan2(mouse.y - cy, mouse.x - cx);
          const by = grab === undefined || click ? 0 : wrap(a - grab);
          const near = Math.hypot(mouse.x - cx, mouse.y - cy) < 8;
          grab = a;
          if (by && Math.abs(by) < 0.7 && !near) {
            speed = clamp(by, -0.25, 0.25);
            dragged = 8;
          } else if (dragged > 0) {
            dragged--;
            speed *= 0.5;
          }
        } else grab = undefined;
        turn += speed;
        step -= speed * 5;
        if (--next < 0 && !s.won) send();
        for (const it of coming) {
          it.t++;
          it.far -= pace();
        }
        for (const it of coming) {
          if (it.far > WHEEL + 8) continue;
          const field = fieldAt(it.a);
          const ok = field === it.kind;
          const [x, y] = [cx + Math.cos(it.a) * 60, cy + Math.sin(it.a) * 60];
          gone.push({ ...it, t: 0, ok });
          dents[field] = 0;
          if (ok) {
            mood.good = 0;
            s.sound.pitch(330 * 2 ** (it.kind / 5), 0.4, 0.5);
            s.good(x, y - 8, '200 OK');
          } else {
            mood.bad = 0;
            speed *= -0.6;
            s.sound.boom();
            s.thud(8);
            s.bad(x, y - 8, '406');
          }
        }
        coming = coming.filter(({ far }) => far > WHEEL + 8);
        for (const it of gone) it.t++;
        gone = gone.filter(({ t }) => t < 80);
      },
      bot() {
        const [first] = coming;
        if (!first) return [];
        const off = wrap(first.a - first.kind * SLICE - turn - speed * 5);
        if (Math.abs(off) < 0.14) return [];
        return [off > 0 ? 'right' : 'left'];
      },
      hero: () => {
        const run = Math.abs(speed) > 0.008;
        const hit = mood.bad < 26;
        const cheer = s.won ? Math.abs(Math.sin(s.won / 8)) * 13 : 0;
        return {
          x: cx + clamp(speed * 90, -7, 7),
          y:
            cy -
            WHEEL +
            1 -
            cheer -
            (hit ? Math.sin((mood.bad / 26) * Math.PI) * 10 : 0),
          flip: speed > 0,
          pose: hit ? 'hurt' : cheer > 2 ? 'jump' : run ? 'run' : 'stand',
          step: Math.abs(step),
        };
      },
      draw(p) {
        wheelStand(p, cx, PH);
        const bump =
          mood.good < 14
            ? Math.sin((mood.good / 14) * Math.PI) * 0.05
            : mood.bad < 14
              ? -Math.sin((mood.bad / 14) * Math.PI) * 0.06
              : 0;
        const [ox, oy] = [
          cx +
            (mood.bad < 20
              ? Math.sin(mood.bad * 1.5) * (2 - mood.bad / 10)
              : 0),
          cy,
        ];
        for (const it of coming) flyer(p, cx, cy, it.a, it.far, it.kind, it.t);
        // Those that fitted get smaller as they are pulled in.
        for (const it of gone) {
          if (it.ok && it.t < 9)
            plane(
              p,
              cx,
              cy,
              it.a,
              WHEEL + 8 - it.t * 3,
              it.kind,
              1 - it.t / 10,
              Math.PI
            );
        }
        wheelRim(p, ox, oy, 0, 1 + bump);
        formatWheel(p, ox, oy, turn, 1 + bump);
        wheelHub(p, ox, oy, 0, 1 - bump * 2);
        FORMATS.forEach(([name], i) => {
          const a = turn + i * SLICE;
          const dent = dents[i] < 16 ? Math.sin((dents[i] / 16) * Math.PI) : 0;
          const [x, y] = [ox + Math.cos(a) * 30, oy + Math.sin(a) * 29];
          if (dent) {
            p.g.globalAlpha = dent * 0.6;
            p.disc(ox + Math.cos(a) * 30, oy + Math.sin(a) * 30, 12, '#ffffff');
            p.g.globalAlpha = 1;
          }
          p.text(name, x, y - 7 - dent * 2, '#ffffff', {
            align: 'center',
            outline: K,
          });
        });
        const glad = mood.good < 40 || s.won > 0;
        const [near] = coming;
        const look = near
          ? { x: Math.cos(near.a) * 2, y: Math.sin(near.a) * 1.6 }
          : { x: 0, y: 0 };
        for (const side of [-1, 1]) {
          const [x, y] = [ox + side * 5, oy - 2];
          if (glad) {
            p.line(x - 3, y + 1, x, y - 2, '#8fffe0', 2);
            p.line(x, y - 2, x + 3, y + 1, '#8fffe0', 2);
          } else if (mood.bad < 50) {
            p.line(x - 2, y - 2, x + 2, y + 2, '#ff8a80', 2);
            p.line(x + 2, y - 2, x - 2, y + 2, '#ff8a80', 2);
          } else
            p.ellipse(
              x + look.x,
              y + look.y,
              2.4,
              s.t % 160 < 6 ? 0.6 : 3.4,
              '#8fffe0'
            );
        }
        if (glad) p.ellipse(ox, oy + 6, 4, 2.4, '#8fffe0');
        else
          p.rect(ox - 3, oy + 6, 6, 1, mood.bad < 50 ? '#ff8a80' : '#8fffe0');
        for (const { ok, t, a, kind } of gone) {
          const [x, y] = [
            cx + Math.cos(a) * (WHEEL + 6),
            cy + Math.sin(a) * (WHEEL + 6),
          ];
          if (ok) {
            // The answer goes back the way the question came.
            if (t > 12) {
              const u = (t - 12) / 14;
              plane(
                p,
                cx,
                cy,
                a,
                WHEEL + 4 + u * u * 34 + u * 16,
                N,
                Math.min(1, 0.3 + u),
                0
              );
            }
          } else {
            const out = Math.cos(a) * t * 1.3;
            paperBall(
              p,
              x + out,
              y - t * 2.4 + t * t * 0.09,
              t * 0.2 * Math.sign(out),
              1
            );
          }
          if (t < 18)
            for (let i = 0; i < 10; i++) {
              const b = a + (hash(i, kind) - 0.5) * 2.6;
              const r = t * (0.8 + hash(i, 3) * 1.6);
              const size = t > 11 ? 1 : 2;
              p.rect(
                x + Math.cos(b) * r,
                y + Math.sin(b) * r,
                size,
                size,
                ok
                  ? i % 2
                    ? FORMATS[kind][1]
                    : '#ffffff'
                  : i % 2
                    ? '#8d93a6'
                    : '#e44c44'
              );
            }
        }
      },
    };
  },
};
/** A plane at `far` from the middle, `size` big; `way` turns it around. */
const plane = (
  p: Pen,
  cx: number,
  cy: number,
  a: number,
  far: number,
  kind: number,
  size: number,
  way: number,
  bank = 0
) => {
  const turn = a + way + bank;
  // Never on its back.
  const over = Math.cos(turn) < 0 ? -1 : 1;
  planes[kind](
    p,
    cx + Math.cos(a) * far,
    cy + Math.sin(a) * far,
    turn,
    size,
    size * over
  );
};
/** One that comes in, with its tag swinging under it. */
const flyer = (
  p: Pen,
  cx: number,
  cy: number,
  a: number,
  far: number,
  kind: number,
  t: number
) => {
  const wave = Math.sin(t / 9);
  const [x, y] = [cx + Math.cos(a) * far, cy + Math.sin(a) * far + wave * 1.5];
  for (let i = 1; i < 4; i++) {
    const [tx, ty] = [
      x + Math.cos(a) * (18 + i * 7),
      y + Math.sin(a) * (18 + i * 7),
    ];
    p.rect(
      tx - 2,
      ty - 1 + Math.sin(t / 5 + i) * 2,
      5 - i,
      1,
      'rgba(255,255,255,0.55)'
    );
  }
  plane(p, cx, cy + wave * 1.5, a, far, kind, 1, Math.PI, wave * 0.07);
  const lean = Math.sin(t / 9 + 1) * 0.12;
  planeTags[kind](p, x + Math.cos(a) * 4, y + 9, lean);
  p.text(FORMATS[kind][0], x + Math.cos(a) * 4 - lean * 9, y + 10, K, {
    align: 'center',
  });
};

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
    const LINE = 106;
    /** Ticks since each lane was hit, and since the last beat, miss and hit. */
    const hits = [99, 99, 99, 99];
    let thump = 99;
    let slip = 99;
    let grew = 99;
    /** How far the record has turned. */
    let disc = 0;
    let at = X(1.5);
    let hop = 0;
    let goal = at;
    const play = (n: (typeof lead)[number], loud: number) =>
      s.sound.pitch(n.pitch, (n.long * each) / 60 + 0.08, loud, 'string');
    return {
      step({ hit, click, mouse }) {
        glow.forEach((g, i) => (glow[i] = Math.max(0, g - 0.09)));
        for (let i = 0; i < 4; i++) {
          hits[i]++;
        }
        thump++;
        slip++;
        grew++;
        // It scratches back when a note gets by.
        disc += slip < 10 ? -0.16 : 0.07;
        at += (goal - at) * 0.35;
        if (hop) hop--;
        const now = Math.floor((s.t - LEAD) / (each * 2));
        if (now !== tick && s.t >= LEAD && s.t < finish - 40) {
          tick = now;
          thump = 0;
          const note = bass[Math.floor(now / 2) % bass.length];
          s.sound.pitch(now % 2 ? note * 1.5 : note, 0.3, 0.45, 'string');
        }
        for (const note of lead) {
          if (note.state) continue;
          if (note.lane < 0 && s.t >= note.at) {
            note.state = 'hit';
            play(note, combo ? 0.75 : 0.25);
          } else if (s.t > note.at + 9) {
            note.state = 'miss';
            combo = 0;
            slip = 0;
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
            slip = 0;
            continue;
          }
          note.state = 'hit';
          play(note, 0.24);
          best = Math.max(best, ++combo);
          hits[lane] = grew = 0;
          s.score++;
          const off = Math.abs(note.at - s.t);
          s.pop(
            X(lane),
            LINE - 14,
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
      hero: () => {
        const up = Math.sin((hop / 10) * Math.PI) * 9;
        const cheer = s.won ? Math.abs(Math.sin(s.won / 8)) * 14 : 0;
        return {
          x: at,
          y:
            131 -
            up -
            cheer -
            (thump < 8 ? Math.sin((thump / 8) * Math.PI) : 0),
          flip: goal < at - 1,
          pose: up > 1 || cheer > 2 ? 'jump' : slip < 16 ? 'hurt' : 'stand',
        };
      },
      draw(p) {
        const cs = ['#ff6a8a', '#ffc93d', '#6ac8ff', '#7ae08a'];
        const on = Math.floor(s.t / 12);
        const beat = thump < 10 ? Math.sin((thump / 10) * Math.PI) : 0;
        const hot = Math.min(1, combo / 12);
        const [L, MID] = [54, 110];
        // Speakers that jump with the bass.
        speakerBox(p, 1, PH, 0, 1 + beat * 0.03, 1 - beat * 0.03);
        speakerCone(p, 1, 119, 0, 0.92 + beat * 0.14);
        speakerCone(p, 1, 91, 0, 0.5 + beat * 0.1);
        jukebox(p, MID, PH + 1);
        // The record behind the glass, half of it hidden by the lanes.
        const top = -7;
        inside(p, L, -40, 112, 40 + top, () => {
          vinyl(p, MID, top + 2, disc);
          const way = clamp(s.t / finish, 0, 1);
          toneArm(
            p,
            MID + 40,
            top - 21,
            0.95 + way * 0.22 + (slip < 10 ? 0.1 : 0)
          );
        });
        // The lanes, on black glass.
        for (let i = 0; i < 4; i++) {
          p.rect(X(i) - 13, top, 26, PH - top, i % 2 ? '#1a0c2a' : '#24143a');
          p.rect(X(i) - 13, top, 1, PH - top, '#3a2450');
          if (glow[i] > 0) {
            p.g.globalAlpha = glow[i] * 0.45;
            for (let k = 0; k < 5; k++)
              p.rect(
                X(i) - 13,
                LINE - k * 22 - 22,
                26,
                22 + (k ? 0 : 34),
                cs[i]
              );
            p.g.globalAlpha = 1;
          }
        }
        p.rect(L, top, 112, 2, '#ffd75c');
        p.rect(L, top + 2, 112, 1, '#8e5424');
        // Bubbles in the tubes; more and faster when it goes well.
        for (const side of [-1, 1]) {
          const nx = MID + side * 70;
          neon[side < 0 ? 0 : 1](p, nx, 24);
          for (let i = 0; i < 7; i++) {
            const u =
              (s.t * (0.004 + hot * 0.008) + i / 7 + (side > 0 ? 0.07 : 0)) % 1;
            p.rect(
              nx - 2 + Math.sin(u * 20 + i) * 1.4,
              118 - u * 88,
              2,
              2,
              '#ffffff'
            );
          }
        }
        // Lamps along the arch run around with the beat.
        for (let i = 0; i < 15; i++) {
          const a = Math.PI * (1 + i / 14);
          const lx = MID + Math.cos(a) * 71;
          const ly = 26 + Math.sin(a) * 57;
          const lit = (i + on) % 3 === 0 || hot === 1 || s.won > 0;
          p.disc(lx, ly, 3, K);
          p.disc(lx, ly, 2, lit ? cs[(i + on) % 4] : '#5a2a48');
          if (lit) p.rect(lx - 1, ly - 1, 1, 1, '#ffffff');
        }
        for (let i = 0; i < 4; i++) {
          // Rings where the notes have to be, which breathe with the beat.
          const size = 1 + beat * 0.05 + (glow[i] > 0.6 ? 0.14 : 0);
          const c = glow[i] > 0.2 ? '#ffffff' : '#7a5a9a';
          p.g.save();
          p.g.translate(p.snap(X(i)), LINE);
          p.g.scale(size, size);
          p.box(-12, -12, 24, 24, '#160a22', K);
          for (const sx of [-1, 1])
            for (const sy of [-1, 1]) {
              p.rect(sx < 0 ? -11 : 4, sy < 0 ? -11 : 9, 7, 2, c);
              p.rect(sx < 0 ? -11 : 9, sy < 0 ? -11 : 4, 2, 7, c);
            }
          p.g.globalAlpha = 0.4;
          arrows[i](p, 0, 0, '#5a3a7a');
          p.g.restore();
          pads[i][glow[i] > 0.3 ? 1 : 0](
            p,
            X(i),
            124 + (glow[i] > 0.5 ? 2 : 0)
          );
        }
        inside(p, L, top + 3, 112, PH, () => {
          for (const { at: due, lane: n, state } of chart) {
            const y = LINE - (due - s.t) * 1.5;
            if (state === 'hit' || y < -24 || y > PH + 20) continue;
            if (state) {
              // Goes out and tumbles away.
              const u = (y - LINE) / 34;
              p.g.globalAlpha = Math.max(0, 1 - u);
              p.g.save();
              p.g.translate(p.snap(X(n)), p.snap(y));
              p.g.rotate(u * 1.4);
              arrows[n](p, 0, 0, '#5a4a6a');
              p.g.restore();
              p.g.globalAlpha = 1;
              continue;
            }
            if (hot > 0.6)
              for (let k = 1; k < 4; k++) {
                p.g.globalAlpha = 0.3 - k * 0.07;
                p.rect(X(n) - 7 + k, y - 6 - k * 7, 14 - k * 2, 8, cs[n]);
              }
            p.g.globalAlpha = 1;
            arrows[n](p, X(n), y, cs[n]);
          }
        });
        // What was hit bursts into sparks, and the arrow shoots up.
        hits.forEach((t, i) => {
          if (t > 20) return;
          const u = t / 20;
          p.g.save();
          p.g.globalAlpha = 1 - u;
          p.g.translate(p.snap(X(i)), p.snap(LINE - u * 10));
          p.g.scale(1 + u * 0.8, 1 + u * 0.8);
          arrows[i](p, 0, 0, '#ffffff');
          p.g.restore();
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * TAU + i;
            const far = 9 + ease(u) * (14 + hash(k, i) * 12);
            const size = u > 0.6 ? 1 : k % 3 ? 2 : 3;
            p.rect(
              X(i) + Math.cos(a) * far,
              LINE + Math.sin(a) * far,
              size,
              size,
              k % 2 ? cs[i] : '#ffffff'
            );
          }
        });
        // The tune, and how many in a row; the number jumps with every hit.
        const sx = 229;
        tuneSign(p, sx, -30);
        ticker(p, song.title, sx - 28, -19, 56, s.t / 60, CREAM);
        p.text(song.by.split(' ')[0], sx, -8, '#c8a8e8', { align: 'center' });
        const jump = grew < 10 ? Math.sin((grew / 10) * Math.PI) * 0.3 : 0;
        p.g.save();
        p.g.translate(
          p.snap(sx + (slip < 14 ? Math.sin(slip * 1.4) * 2 : 0)),
          22
        );
        p.g.scale(1 + jump, 1 + jump);
        p.head(String(combo), 0, -11, combo > 9 ? '#ffc93d' : CREAM, {
          align: 'center',
          scale: 2,
          outline: K,
        });
        p.g.restore();
        p.text('in a row', sx, 36, '#c8a8e8', { align: 'center' });
        const u = clamp(s.t / finish, 0, 1);
        p.box(sx - 26, 49, 52, 6, '#160a22', K);
        p.rect(sx - 25, 50, 50 * u, 4, '#b08aff');
        p.rect(sx - 25, 50, 50 * u, 1, '#e0d0ff');
        // Two who came to dance.
        for (const [i, fx] of [212, 243].entries()) {
          const up = combo > 5 || s.won > 0;
          const sad = slip < 30 ? Math.sin((slip / 30) * Math.PI) * 5 : 0;
          const bounce = beat * (up ? 9 : 3);
          fans[i * 3 + 1][up ? 1 : 0](
            p,
            fx + (Math.floor(tick / 2) % 2 ? 1 : -1) * 2,
            124 - bounce + sad,
            0,
            1 + beat * -0.04,
            1 + beat * 0.05
          );
        }
      },
    };
  },
};
