/* Minigames for the hackathon wins, in the hall's displays. */
import { satellites } from '../art/fittings.ts';
import { ease, inside, K, span, ticker } from '../engine/parts.ts';
import { hash, type Pen } from '../engine/pix.ts';
import { PH, PW, type Key, type Rules } from './play.ts';
import {
  beam,
  bigCamera,
  bowl,
  brow,
  burst,
  car,
  carriage,
  chain,
  coil,
  corner,
  crank,
  desert,
  dishes,
  dizzy,
  drawVisitor,
  drawWriter,
  eveningSky,
  eyeball,
  flap,
  glove,
  goldLamp,
  greenLamp,
  guest,
  hammer,
  HILL,
  hills,
  homes,
  jammer,
  keyChips,
  keys,
  letter,
  line,
  mole,
  moon,
  nightSky,
  others,
  page,
  pan,
  paper,
  peg,
  PEOPLE,
  pins,
  places,
  polaroid,
  pole,
  postbox,
  pupil,
  reach,
  redLamp,
  rotor,
  server,
  serverFace,
  shard,
  shield,
  sleeve,
  spark,
  station,
  thief,
  tick,
  TOWN,
  townMap,
  treasure,
  tripod,
  typewriter,
  umbrella,
  vault,
  watch,
  wheelNose,
} from '../art/art-w.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

/* Guard, a load balancer that keeps bots out: it hangs on a pair of scales,
 * and whoever wants in has to be bounced off a shield. */
interface Guest {
  /** One of the people, or -1 for a bot. */
  who: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Drifts down, flies in an arc, sits on the floor, walks off, goes in. */
  mode: 'fall' | 'arc' | 'floor' | 'in';
  /** The server an arc leads to, if any. */
  to: number;
  t: number;
}
const guard: Rules = {
  title: 'Load balancer',
  how: [
    'Bounce people into a server with room.',
    '← → moves. Let the bots crash',
  ],
  goal: 10,
  lives: 3,
  start: (s) => {
    const SIDES = [23, 217];
    const [FLOOR, BRIM, LIFT] = [PH - 4, 97, 0.17];
    const ROOM = 0.3;
    const me = { x: 120, v: 0, dip: 0, step: 0, flip: false };
    let aim: number | undefined;
    let seen: number | undefined;
    let guests: Guest[] = [];
    let wait = 30;
    let since = 0;
    let tilt = 0;
    const servers = [0.3, 0].map((load) => ({
      load,
      shown: load,
      shut: 0,
      /** Ticks left of a gulp, and of having swallowed a bot. */
      gulp: 0,
      sick: 0,
    }));
    const top = (i: number) => 48 + (i ? tilt : -tilt) * 100;
    const full = (i: number) => servers[i].load + ROOM > 1;
    const pace = () => 0.8 + s.score * 0.035;
    /** Up and over, to be at (x, y) after `ticks`. */
    const fling = (one: Guest, x: number, y: number, ticks: number) => {
      one.mode = 'arc';
      one.vx = (x - one.x) / ticks;
      one.vy = (y - one.y) / ticks - (LIFT * ticks) / 2;
      one.t = 0;
    };
    const land = (one: Guest) => {
      const off = one.x - me.x;
      me.dip = 14;
      s.sound.bounce();
      one.to = Math.abs(off) < 5 ? -1 : off < 0 ? 0 : 1;
      if (one.to < 0) fling(one, one.x + off, 40, 34);
      else fling(one, SIDES[one.to], top(one.to) + 2, 54);
    };
    const enter = (one: Guest, i: number) => {
      const at = servers[i];
      if (one.who >= 0 && full(i)) {
        // The lid is shut: back to where it came from.
        s.sound.clink();
        s.pop(SIDES[i], top(i), 'full!', '#ffc93d');
        at.gulp = 10;
        fling(one, i ? 160 : 80, top(i) - 14, 40);
        one.to = -1;
        return;
      }
      one.mode = 'in';
      one.t = 0;
      at.gulp = 16;
      if (one.who < 0) {
        at.sick = 90;
        s.thud(8);
        return s.bad(SIDES[i], 60, 'a bot got in!');
      }
      at.load += ROOM;
      s.good(SIDES[i], 52);
    };
    const crash = (one: Guest) => {
      one.mode = 'floor';
      one.t = 0;
      one.y = FLOOR;
      if (one.who < 0) {
        s.sound.dig();
        s.pop(one.x, 126, 'blocked', '#a8d0ff');
      } else s.bad(one.x, 118, 'ouch!');
    };
    const move = (one: Guest) => {
      one.t++;
      if (one.mode === 'fall') {
        one.vy += (pace() - one.vy) * 0.08;
        one.vx *= 0.97;
      } else if (one.mode === 'arc') one.vy += LIFT;
      else {
        // Shakes it off, and walks out at the nearest side.
        if (one.mode === 'floor' && one.who >= 0 && one.t > 50)
          one.x += one.x < 120 ? -1.5 : 1.5;
        return;
      }
      const before = one.y;
      one.x += one.vx;
      one.y += one.vy;
      if (one.vy <= 0) return;
      if (one.to >= 0 && one.y >= top(one.to) && one.mode === 'arc')
        return enter(one, one.to);
      if (one.mode === 'arc' && one.to < 0 && one.t > 20) one.mode = 'fall';
      const on = Math.abs(one.x - me.x) < 31;
      if (on && one.y >= BRIM && before < BRIM + 6) return land(one);
      if (one.y >= FLOOR) crash(one);
    };
    /** How far the last landing pushes the shield down. */
    const dip = () =>
      (me.dip ? Math.sin((me.dip / 14) * Math.PI) * 5 : 0) -
      Math.abs(Math.sin(me.step * 1.6)) * 1.2;
    /** The next one to come down on the shield. */
    const soonest = (bots: boolean) =>
      guests
        .filter(
          ({ who, mode, y }) => mode === 'fall' && who < 0 === bots && y < BRIM
        )
        .sort((a, b) => b.y - a.y)[0];
    return {
      hero: () => ({
        x: me.x,
        y: PH,
        flip: me.flip,
        pose: Math.abs(me.v) > 0.4 ? 'run' : me.dip > 6 ? 'crouch' : 'stand',
        step: me.step,
      }),
      step({ held, mouse }) {
        const way = Number(held.has('right')) - Number(held.has('left'));
        if (way) aim = undefined;
        else if (mouse && mouse.x !== seen) aim = mouse.x;
        seen = mouse?.x;
        const want = way
          ? way * 2.7
          : aim === undefined
            ? 0
            : clamp((aim - me.x) * 0.25, -3.2, 3.2);
        me.v += (want - me.v) * 0.35;
        me.x = clamp(me.x + me.v, 70, 170);
        me.step += Math.abs(me.v) * 0.09;
        if (Math.abs(me.v) > 0.4) me.flip = me.v < 0;
        if (me.dip) me.dip--;
        for (const at of servers) {
          at.load = Math.max(0, at.load - 0.0009);
          at.shown += (at.load - at.shown) * 0.12;
          if (at.gulp) at.gulp--;
          if (at.sick) at.sick--;
        }
        servers.forEach((at, i) => {
          at.shut += (Number(full(i)) - at.shut) * 0.2;
        });
        tilt += ((servers[1].load - servers[0].load) * 0.09 - tilt) * 0.05;
        since++;
        if (--wait <= 0 && !s.won) {
          wait = 94 - s.score * 4;
          const bot = since > 200 && s.random() < 0.36;
          guests.push({
            who: bot ? -1 : s.int(0, PEOPLE - 1),
            x: s.int(80, 160),
            y: -62,
            vx: 0,
            vy: 1,
            mode: 'fall',
            to: -1,
            t: 0,
          });
        }
        guests.forEach(move);
        guests = guests.filter(
          ({ mode, t, x, who }) =>
            !(mode === 'in' && t > 18) &&
            !(mode === 'floor' && who < 0 && t > 60) &&
            x > -40 &&
            x < PW + 40
        );
      },
      bot() {
        const next = soonest(false);
        const bad = soonest(true);
        let to = 120;
        if (next) {
          const i = servers[0].load < servers[1].load ? 0 : 1;
          to = next.x + (i ? -14 : 14);
        }
        if (bad && bad.y > 60 && (!next || next.y < bad.y))
          to = bad.x > 120 ? bad.x - 48 : bad.x + 48;
        if (Math.abs(to - me.x) < 4) return [];
        return [to > me.x ? 'right' : 'left'];
      },
      draw(p) {
        // The beam hangs from the ceiling and leans to the busier side.
        chain(p, 120, -112);
        for (const i of [0, 1]) {
          const side = i ? 1 : -1;
          const hook = { x: 120 + side * 103, y: -22 + side * tilt * 100 };
          for (const dx of [-26, 26])
            chain(p, hook.x, hook.y + 4, -Math.atan2(dx, 90));
        }
        beam(p, 120, -24, tilt);
        const face = (i: number) => {
          const at = servers[i];
          const x = SIDES[i];
          const y = top(i) + 80;
          const swell = Math.sin((at.gulp / 16) * Math.PI);
          const shake = at.sick ? Math.sin(at.sick) * 1.5 : 0;
          p.at(x + shake, y, () => {
            server(p, 0, 0, 0, 1 + swell * 0.07, 1 - swell * 0.05);
            const lamps = Math.min(5, Math.ceil(at.shown * 5 - 0.15));
            for (let k = 0; k < lamps; k++)
              [greenLamp, greenLamp, goldLamp, goldLamp, redLamp][k](
                p,
                -14 + k * 7,
                -23
              );
            serverFace(
              p,
              0,
              -42,
              at.sick ? 'sick' : s.won ? 'glad' : full(i) ? 'full' : 'fine',
              s.t
            );
            // The lid closes when it has enough.
            const a = -1.9 * (1 - at.shut) + (at.shut > 0.5 ? swell * 0.2 : 0);
            flap(p, -24, -78, a);
            flap(p, 24, -78, -a, -1, 1);
          });
          if (at.sick)
            for (let k = 0; k < 3; k++) {
              const u = (at.sick / 30 + k / 3) % 1;
              p.disc(
                x + (k - 1) * 12,
                y - 80 - (1 - u) * 24,
                2 + (1 - u) * 3,
                'rgba(60,44,70,0.7)'
              );
            }
        };
        for (const one of guests) if (one.mode === 'in') drawGuest(p, one, s.t);
        face(0);
        face(1);
        for (const one of guests) if (one.mode !== 'in') drawGuest(p, one, s.t);
        pole(p, me.x + (me.flip ? -4 : 4), BRIM + dip() + 10, me.v * 0.035);
      },
      front(p) {
        shield(
          p,
          me.x,
          BRIM + dip(),
          me.v * 0.035,
          1 + dip() * 0.012,
          1 - dip() * 0.03
        );
      },
    };
  },
};
/** Somebody on the way, and how the landing went. */
function drawGuest(p: Pen, one: Guest, t: number) {
  const { who, x, y, vx, mode } = one;
  const bot = who < 0;
  if (mode === 'in') {
    const u = one.t / 18;
    return drawVisitor(
      p,
      x,
      y + 4 + u * 20,
      who,
      one.t,
      0,
      1 - u * 0.7,
      1 + u * 0.3
    );
  }
  if (mode === 'arc') {
    // Balled up on the way, and right side up again at the end.
    const u = Math.min(1, one.t / 48);
    return drawVisitor(p, x, y, who, one.t * 0.7, Math.sign(vx) * u * TAU);
  }
  if (mode === 'fall') {
    const sway = Math.sin(t / 17 + x) * 0.12;
    if (bot) rotor(p, x + 0.5, y - 21, 0, Math.cos(t * 0.9), 1);
    else umbrella[who](p, x + 7, y - 9, sway, Math.min(1, one.t / 8));
    return drawVisitor(p, x, y, who, t * 0.1, sway * 0.7);
  }
  const fall = Math.min(1, one.t / 8);
  if (bot) {
    // Comes apart: the wreck, screws, and smoke.
    drawVisitor(
      p,
      x,
      y + 5,
      who,
      0,
      1.4 * fall,
      1 + (1 - fall) * 0.3,
      1 - one.t / 80
    );
    for (let k = 0; k < 7; k++) {
      const far = one.t * (0.5 + hash(k, 2));
      const up = one.t * (1.6 + hash(k, 3)) - one.t ** 2 * 0.09;
      if (up < -4) continue;
      p.rect(x + (k % 2 ? 1 : -1) * far, y - 6 - up, 3, 3, K);
      p.rect(
        x + (k % 2 ? 1 : -1) * far,
        y - 6 - up,
        2,
        2,
        k % 3 ? '#b4bed2' : '#ff5a4c'
      );
    }
    return;
  }
  if (one.t > 50) return drawVisitor(p, x, y, who, one.t * 0.35);
  const flat = Math.sin(fall * Math.PI) * 0.35;
  drawVisitor(p, x, y, who, 0, Math.sin(one.t / 6) * 0.08, 1 + flat, 1 - flat);
  for (let k = 0; k < 3; k++) {
    const a = one.t / 9 + (k * TAU) / 3;
    if (one.t > 8)
      p.sprite(dizzy(), x + Math.cos(a) * 11, y - 24 + Math.sin(a) * 3);
  }
}

/* uOttaType, a document that several people write at once, mistakes included.
 * He jumps on the keys they got wrong. */
const typo: Rules = {
  title: 'Fix it together',
  how: ['Your friends type, and mistype.', 'Jump on the red keys. ← → space'],
  goal: 10,
  lives: 3,
  start: (s) => {
    const words = [
      'together',
      'document',
      'keyboard',
      'sentence',
      'comment',
      'writing',
      'letters',
      'sharing',
      'changes',
      'friends',
    ];
    const [WIDE, TOP] = [27, 101];
    const [RUN, JUMP, FALL] = [2.1, -4.5, 0.29];
    const AIR = Math.ceil((JUMP * -2) / FALL);
    /** Ticks it takes to print a line and turn up empty keys. */
    const PRINT = 70;
    interface Cap {
      right: string;
      wrong: string;
      /** Empty until somebody has typed it. */
      state: 'blank' | 'fine' | 'wrong' | 'fixed';
      /** Ticks in this state. */
      t: number;
      /** How far it is pressed, and how fast that changes. */
      down: number;
      v: number;
    }
    let word = '';
    let caps: Cap[] = [];
    let printing = 0;
    /** What is on the paper, and how far it has come up. */
    const lines: string[] = [];
    let rolled = 0;
    let shift = 0;
    let strike = 99;
    const bits: { x: number; y: number; vx: number; t: number; c: string }[] =
      [];
    const X = (i: number) => 120 + (i - (caps.length - 1) / 2) * WIDE;
    const at = (x: number) =>
      clamp(Math.round((x - X(0)) / WIDE), 0, caps.length - 1);
    const typed = () => caps.filter(({ state }) => state !== 'blank').length;
    const next = () => {
      word = s.pick(words.filter((w) => w !== word && !lines.includes(w)));
      const n = word.length;
      const slips = new Set<number>();
      const many = 2 + Number(s.score > 1 && s.random() < 0.6);
      while (slips.size < many) slips.add(s.int(0, n - 1));
      caps = [...word].map((right, i) => ({
        right,
        wrong: slips.has(i)
          ? s.pick([...'aeioulnrstgkpz'].filter((c) => c !== right))
          : right,
        state: 'blank',
        t: 0,
        down: 0,
        v: 0,
      }));
    };
    next();
    // The first ones are there already.
    for (const cap of caps) cap.t = 20;
    const me = {
      x: 120,
      y: TOP,
      vx: 0,
      vy: 0,
      air: false,
      flip: false,
      step: 0,
    };
    let goal: number | undefined;
    const press = (cap: Cap, by: number) => {
      cap.v += by;
    };
    const puff = (x: number, y: number, c: string) => {
      for (let i = 0; i < 9; i++)
        bits.push({ x, y, vx: (i - 4) * 0.42, t: 0, c });
    };
    const writers = [0, 1].map((who) => ({
      who,
      x: who ? 210 : 30,
      y: 30,
      /** The key it dives at, and for how long already. */
      key: -1,
      t: 0,
      wait: 20 + who * 22,
    }));
    const limit = () => 330 - s.score * 11;
    const type = (one: (typeof writers)[number]) => {
      const cap = caps[one.key];
      cap.state = cap.wrong === cap.right ? 'fine' : 'wrong';
      cap.t = 0;
      press(cap, 2.6);
      strike = 0;
      s.sound.clink();
      if (cap.state === 'wrong') puff(X(one.key), TOP, '#ff7a62');
    };
    const write = (one: (typeof writers)[number], i: number) => {
      const home = { x: 40 + i * 140 + Math.sin(s.t / 40 + i) * 14, y: 34 };
      if (one.key < 0) {
        one.x += (home.x - one.x) * 0.06;
        one.y += (home.y + Math.sin(s.t / 21 + i * 2) * 5 - one.y) * 0.08;
        if (--one.wait > 0 || printing) return;
        const free = caps.findIndex(
          ({ state }, k) =>
            state === 'blank' && writers.every(({ key }) => key !== k)
        );
        if (free < 0) return;
        one.key = free;
        one.t = 0;
        return;
      }
      // Over the key, up a little, down on it, and off again.
      one.t++;
      const x = X(one.key);
      if (one.t < 18) {
        one.x += (x - one.x) * 0.24;
        one.y += (52 - one.y) * 0.2;
      } else if (one.t < 24) {
        one.x = x;
        one.y += (TOP - one.y) * 0.45;
      } else if (one.t === 24) {
        type(one);
      } else {
        one.y -= 4.5 - (one.t - 24) * 0.3;
        if (one.t < 34) return;
        one.key = -1;
        one.wait = 14 - s.score / 2;
      }
    };
    const stomp = () => {
      const i = at(me.x);
      const cap = caps[i];
      press(cap, 3.4);
      strike = 0;
      if (cap.state !== 'wrong') return s.sound.bounce();
      cap.state = 'fixed';
      cap.t = 0;
      s.thud(5);
      puff(X(i), TOP, '#a4e468');
      s.good(X(i), TOP - 22);
    };
    const leap = (vx: number) => {
      me.air = true;
      me.vy = JUMP;
      me.vx = vx;
      s.sound.swing();
    };
    return {
      hero: () => ({
        x: me.x,
        y: me.y,
        flip: me.flip,
        step: me.step,
        pose: me.air
          ? me.vy < 0
            ? 'jump'
            : 'slam'
          : Math.abs(me.vx) > 0.4
            ? 'run'
            : 'stand',
      }),
      mark: () => ({ x: 120, y: -8 }),
      step({ held, hit, click, mouse }) {
        strike++;
        rolled += (lines.length * 16 - rolled) * 0.14;
        for (const bit of bits) bit.t++;
        while (bits.length && bits[0].t > 40) bits.shift();
        shift += ((printing ? 0 : typed() * -5) - shift) * 0.16;
        caps.forEach((cap, i) => {
          cap.t++;
          cap.v += -cap.down * 0.2;
          cap.v *= 0.78;
          cap.down += cap.v;
          if (cap.state !== 'wrong' || cap.t < limit()) return;
          cap.state = 'fine';
          cap.t = 0;
          press(cap, 3);
          puff(X(i), TOP, '#5d6683');
          s.bad(X(i), TOP - 22, 'too late');
        });
        // He keeps to the keys, wherever they are.
        const way = Number(held.has('right')) - Number(held.has('left'));
        if (way) goal = undefined;
        if (click && mouse) goal = at(mouse.x);
        if (goal !== undefined && !me.air) {
          me.flip = X(goal) < me.x;
          leap((X(goal) - me.x) / AIR);
          goal = undefined;
        } else if (me.air) {
          if (way) me.vx += (way * RUN - me.vx) * 0.25;
        } else {
          me.vx += (way * RUN - me.vx) * 0.4;
          if (hit.has('go') || hit.has('up')) leap(me.vx);
        }
        if (way) me.flip = way < 0;
        me.x = clamp(me.x + me.vx, X(0) - 8, X(caps.length - 1) + 8);
        me.step += Math.abs(me.vx) * 0.09;
        const floor = TOP + caps[at(me.x)].down;
        if (me.air) {
          me.vy += FALL;
          me.y += me.vy;
          if (me.vy > 0 && me.y >= floor) {
            me.air = false;
            me.vx = 0;
            stomp();
          }
        } else me.y = floor;
        writers.forEach(write);
        if (printing) {
          printing++;
          // The keys go down one after the other, and come back empty.
          const i = (printing - 8) / 3;
          if (Number.isInteger(i) && caps[i]) press(caps[i], 2);
          if (printing === 38) {
            lines.push(word);
            s.sound.commit();
          }
          if (printing === 48) next();
          if (printing > PRINT) printing = 0;
        } else if (
          caps.every(
            ({ state, t }) => state !== 'blank' && state !== 'wrong' && t > 16
          )
        )
          printing = 1;
      },
      bot() {
        const red = caps
          .map((cap, i) => ({ cap, i }))
          .filter(({ cap }) => cap.state === 'wrong')
          .sort((a, b) => b.cap.t - a.cap.t)[0];
        if (!red) return [];
        const off = X(red.i) - me.x;
        const way: Key[] =
          Math.abs(off) < 5 ? [] : [off > 0 ? 'right' : 'left'];
        if (!me.air && Math.abs(off) < 40 && s.t % 9 === 0) way.push('go');
        return way;
      },
      draw(p) {
        // The paper comes up line by line, and moves with the carriage.
        const left = 120 + shift + 20;
        inside(p, left - 64, -80, 128, 82, () => {
          page(p, left, 32 - Math.min(rolled, 32));
          lines.forEach((line, i) => {
            const y = -8 + i * 16 - rolled;
            if (y > -84) p.head(line, left - 40, y, '#3a2a3a');
          });
        });
        crank(
          p,
          left - 88,
          -2,
          printing ? -1 + ease(Math.abs(printing - 34) / 20) : 0,
          -1,
          1
        );
        carriage(p, left, 4);
        typewriter(p, 120, PH + 2);
        if (strike < 12) {
          const u = Math.sin((strike / 12) * Math.PI);
          hammer(
            p,
            120,
            64,
            (1 - u) * (typed() % 2 ? 0.9 : -0.9),
            1,
            0.7 + u * 0.4
          );
        }
        caps.forEach((cap, i) => {
          const { state, t, down } = cap;
          const angry = state === 'wrong' ? Math.min(1, t / limit()) : 0;
          const x = X(i) + Math.sin(s.t * (0.4 + angry)) * angry * 2.2;
          // Turns up over its edge when it gets a letter.
          const flip = Math.min(1, t / 7);
          keys[state](
            p,
            x,
            TOP + down,
            angry * Math.sin(s.t * 0.7) * 0.06,
            1,
            0.4 + flip * 0.6
          );
          if (state === 'blank' || flip < 1) return;
          const text = state === 'wrong' ? cap.wrong : cap.right;
          p.head(
            text,
            x,
            TOP + down + 5,
            state === 'wrong'
              ? '#fff4dc'
              : state === 'fixed'
                ? '#1a4434'
                : '#3a2a3a',
            { align: 'center' }
          );
          if (state === 'wrong')
            for (let k = -8; k < 8; k++)
              p.rect(
                x + k,
                TOP + down + 18 + ((k + 8) % 4 < 2 ? 0 : 1),
                1,
                1,
                '#ffe08a'
              );
        });
        for (const { x, y, vx, t, c } of bits) {
          const up = t * (1.6 + (Math.abs(vx * 7) % 2)) - t * t * 0.12;
          p.rect(x + vx * t * 1.6 - 1, y - up - 1, 4, 4, K);
          p.rect(x + vx * t * 1.6, y - up, 2, 2, c);
        }
      },
      front(p) {
        for (const { who, x, y, key, t } of writers) {
          const lean =
            key < 0 ? Math.sin(s.t / 26 + who * 2) * 0.12 : t < 18 ? 0.25 : 0;
          drawWriter(p, who, x, y, lean, s.t + who * 20);
        }
      },
    };
  },
};

/* Mound: messages find their way from peer to peer while some of them drop
 * out. Whoever had one keeps a copy, so it goes on from there. */
interface Peer {
  on: boolean;
  /** Ticks until it changes. */
  left: number;
  /** How far the mole is up, and how fast that changes. */
  up: number;
  v: number;
  /** Has a copy of the message that is under way. */
  copy: boolean;
}
const mound: Rules = {
  title: 'Peer to peer',
  chamber: true,
  floor: true,
  how: [
    'Pass the message from mole to mole.',
    '↑ → ↓ throws. Some of them drop out!',
  ],
  goal: 7,
  lives: 3,
  start: (s) => {
    const [LAST, ROWS] = [4, 3];
    const X = (c: number) => 16 + c * 52;
    const Y = (r: number) => 36 + r * 46;
    /** This long before it drops out it can be seen, and a throw takes HOP. */
    const [WARN, HOP] = [70, 24];
    const peers: Peer[][] = Array.from({ length: LAST - 1 }, () =>
      Array.from({ length: ROWS }, () => ({
        on: true,
        left: s.int(120, 400),
        up: 1,
        v: 0,
        copy: false,
      }))
    );
    interface Spot {
      c: number;
      r: number;
    }
    const HOME: Spot = { c: 0, r: 1 };
    const peer = ({ c, r }: Spot): Peer | undefined => peers[c - 1]?.[r];
    const up = (spot: Spot) => peer(spot)?.on ?? true;
    let at = HOME;
    let from = at;
    let go = 0;
    /** Ticks since it got to where it is, and until there is another one. */
    let held = 0;
    let gone = 0;
    let gulp = 99;
    let way: Spot[] = [];
    let lost: { x: number; y: number; t: number } | undefined;
    const hand = ({ c, r }: Spot) => {
      const one = peer({ c, r });
      if (c === 0) return { x: X(0), y: Y(1) - 26 };
      if (c === LAST) return { x: X(LAST) - 6, y: Y(1) - 34 };
      return { x: X(c), y: Y(r) - 41 + (1 - (one?.up ?? 1)) * 34 };
    };
    const place = () => {
      const [a, b] = [hand(from), hand(at)];
      const u = go / HOP;
      if (!go) return { ...b, y: b.y + Math.sin(s.t / 12) * 1.2 };
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 24,
      };
    };
    const start = (spot: Spot) => {
      from = at = spot;
      go = held = 0;
    };
    const drop = (why: string) => {
      lost = { ...place(), t: 0 };
      s.bad(clamp(lost.x, 30, PW - 30), lost.y, why);
      // The last one who had it and is still there sends it again.
      while (way.length && !up(way[way.length - 1])) way.pop();
      gone = 34;
      start(way[way.length - 1] ?? HOME);
    };
    const turn = (one: Peer, column: readonly Peer[]) => {
      // It springs up, and sinks.
      one.v += (Number(one.on) - one.up) * 0.09;
      one.v *= 0.78;
      one.up += one.v;
      if (--one.left > 0) return;
      // One of the three always stays.
      const others = column.filter((o) => o !== one && o.on && o.left > WARN);
      if (one.on && !others.length) {
        one.left = WARN + 30;
        return;
      }
      one.on = !one.on;
      one.left = one.on ? s.int(190, 330) - s.score * 8 : s.int(100, 190);
      if (!one.on) one.copy = false;
    };
    const send = (r: number) => {
      from = at;
      at = { c: at.c + 1, r: at.c + 1 === LAST ? 1 : r };
      go = 1;
      s.sound.swing();
    };
    return {
      hero: () => ({
        x: X(0) - 2,
        y: Y(1) + 2,
        pose:
          at.c === 0 && !go && !gone
            ? 'slam'
            : go && from.c === 0
              ? 'jump'
              : 'stand',
      }),
      mark: () => ({ x: X(LAST), y: Y(1) - 20 }),
      step({ hit, click, mouse }) {
        if (lost && ++lost.t > 50) lost = undefined;
        gulp++;
        for (const column of peers) for (const one of column) turn(one, column);
        if (gone) {
          gone--;
          return;
        }
        if (go) {
          if (++go < HOP) return;
          go = 0;
          held = 0;
          if (!up(at)) return drop('nobody there');
          const one = peer(at);
          if (one) {
            one.v -= 0.09;
            one.copy = true;
            way.push(at);
            s.sound.clink();
            return;
          }
          gulp = 0;
          s.good(X(LAST), 40);
          for (const spot of way) (peer(spot) as Peer).copy = false;
          way = [];
          gone = 26;
          return start(HOME);
        }
        held++;
        if (!up(at)) return drop('it dropped out');
        if (hit.has('up')) send(0);
        else if (hit.has('right')) send(1);
        else if (hit.has('down')) send(2);
        else if (click && mouse)
          send(clamp(Math.round((mouse.y - Y(0) + 18) / 46), 0, ROWS - 1));
        else if (hit.has('go')) send(at.r);
      },
      bot() {
        if (go || gone || held < 14) return [];
        const c = at.c + 1;
        if (c === LAST) return ['go'];
        const rows = [0, 1, 2].filter((r) => {
          const one = peer({ c, r });
          return one?.on && one.left > WARN;
        });
        // Whoever is up for longest.
        const r = rows.sort(
          (a, b) => peers[c - 1][b].left - peers[c - 1][a].left
        )[0];
        return r === undefined ? [] : [(['up', 'right', 'down'] as const)[r]];
      },
      draw(p, view) {
        for (let x = view.l; x < view.r; x += 8) nightSky(p, x, -118);
        if (view.t < -118)
          p.rect(view.l, view.t, view.r - view.l, -118 - view.t, '#141432');
        for (let i = 0; i < 40; i++) {
          if (Math.sin(s.t / 34 + i * 2.4) < -0.5) continue;
          const x = view.l + hash(i, 1) * (view.r - view.l);
          p.rect(
            x,
            -112 + hash(i, 2) * 116,
            1,
            1,
            i % 5 ? '#aeb8ea' : '#ffffff'
          );
        }
        moon(p, 196, -34);
        const land = (r: number) => {
          const y = Y(r) - 12;
          const first = Math.floor((view.l - r * 70) / HILL) * HILL + r * 70;
          for (let x = first; x < view.r; x += HILL) hills[r](p, x, y);
        };
        const link = (a: Spot, b: Spot) => {
          // Both have to be there; what goes along it runs towards the end.
          if (!up(a) || !up(b)) return;
          const [m, n] = [hand(a), hand(b)];
          const live = !go && !gone && a.c === at.c && a.r === at.r;
          const count = live ? 9 : 7;
          for (let k = 0; k < count; k++) {
            const u = (k + ((s.t / (live ? 16 : 60)) % 1)) / count;
            const y =
              m.y +
              (n.y - m.y) * u +
              10 -
              Math.sin(u * Math.PI) * (live ? 20 : 6);
            const size = live ? 2 : 1;
            p.rect(
              m.x + (n.x - m.x) * u,
              y,
              size,
              size,
              live ? '#ffe08a' : k % 2 ? '#a8c8ec' : '#7f9fc0'
            );
          }
        };
        const animal = (c: number, r: number) => {
          const one = peers[c - 1][r];
          const [x, y] = [X(c), Y(r)];
          const mine = at.c === c && at.r === r && !gone;
          const waits = mine && !!go;
          drawMole(
            p,
            x,
            y,
            one,
            mine && !go,
            waits,
            s.t + c * 37 + r * 71,
            s.won
          );
          if (one.copy && !(mine && !go)) letter(p, x + 17, y + 1, 0.2, 0.6);
        };
        p.rect(
          view.l,
          200,
          view.r - view.l,
          Math.max(0, view.b - 200),
          '#28563a'
        );
        for (let r = 0; r < ROWS; r++) {
          land(r);
          if (r === 1) {
            postbox(
              p,
              X(LAST),
              Y(1) + 6,
              0,
              1 + Math.exp(-gulp / 6) * Math.sin(gulp / 2) * 0.16,
              1 - Math.exp(-gulp / 6) * Math.sin(gulp / 2) * 0.16
            );
            // The pile of those that are still to go.
            for (let i = 0; i < s.goal - s.score - 1; i++)
              letter(
                p,
                X(0) - 16 + (i % 2) * 3,
                Y(1) + 2 - i * 5,
                (i % 3) * 0.08 - 0.08,
                0.8
              );
          }
          for (let c = 1; c < LAST; c++) animal(c, r);
        }
        for (let c = 0; c < LAST; c++)
          for (const a of c ? [0, 1, 2] : [1])
            for (const b of c + 1 === LAST ? [1] : [0, 1, 2])
              link({ c, r: a }, { c: c + 1, r: b });
        if (!go && !gone && at.c + 1 < LAST && !s.won)
          for (const r of [0, 1, 2]) {
            const there = { c: at.c + 1, r };
            const { x, y } = hand(there);
            if (up(there))
              keyChips[r](
                p,
                x,
                y - 3 + Math.sin(s.t / 9 + r),
                0,
                Math.min(1, held / 8)
              );
          }
      },
      front(p) {
        if (lost) {
          const { x, y, t } = lost;
          for (let i = 0; i < 9; i++) {
            const dx = (hash(i, 1) - 0.5) * t * 2.4;
            const dy = (hash(i, 2) - 0.8) * t * 1.6 + t * t * 0.05;
            p.rect(x + dx - 1, y + dy - 1, 6, 5, K);
            p.rect(x + dx, y + dy, 4, 3, i % 3 ? '#efdcb6' : '#e2443e');
          }
        }
        if (s.won) return;
        const { x, y } = place();
        const rest = gone ? Math.max(0, 1 - gone / 10) : 1;
        if (go)
          for (let k = 1; k < 4; k++) {
            const u = Math.max(0, go - k * 3) / HOP;
            const [a, b] = [hand(from), hand(at)];
            spark(
              p,
              a.x + (b.x - a.x) * u,
              a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 24,
              0,
              1 - k * 0.22
            );
          }
        if (rest)
          letter(
            p,
            x,
            y - 4,
            go ? (go / HOP) * TAU : Math.sin(s.t / 16) * 0.08,
            rest
          );
      },
    };
  },
};
/** A mole in its mound at (x, y), up as far as it is. */
function drawMole(
  p: Pen,
  x: number,
  y: number,
  one: Peer,
  holds: boolean,
  waits: boolean,
  t: number,
  won: number
) {
  const tired = one.on && one.left < 70 && !won;
  mole.mound(p, x, y);
  const high = won ? Math.max(one.up, ease(won / 20)) : one.up;
  if (high > 0.04) {
    const hop = won ? Math.abs(Math.sin(t / 9)) * 5 : Math.sin(t / 19) * 0.7;
    const top = y - 2 + (1 - high) * 42 - hop + (tired ? 3 : 0);
    const lean = tired ? Math.sin(t / 5) * 0.09 : Math.sin(t / 27) * 0.03;
    inside(p, x - 26, y - 70, 52, 60, () => {
      const lift = holds || waits || won;
      if (lift)
        for (const side of [-1, 1]) {
          sleeve(p, x + side * 10, top - 14, side * -2.7);
          mole.paw(p, x + side * 13, top - 26);
        }
      mole.body(p, x, top, lean, 1 + one.v * 0.5, 1 - one.v * 0.5);
      p.at(x, top, () => {
        const shut = tired ? 3 : t % 190 < 7 ? 1 : 0;
        for (const side of [-1, 1]) {
          p.rect(side * 5 - 2, -17, 4, 5, K);
          if (shut) p.rect(side * 5 - 2, -17, 4, 3, '#8f6352');
          else p.rect(side * 5 - 1, -16, 1, 2, '#ffffff');
        }
        if (tired) {
          // A yawn.
          p.ellipse(0, -5, 3, 2.5 + Math.sin(t / 7), K);
          p.rect(-1, -5, 2, 2, '#e2443e');
        }
      });
      const on = tired ? t % 14 < 7 : true;
      const [lx, ly] = [x + 9.5 + Math.sin(lean) * 34, top - 35];
      (tired ? redLamp : greenLamp)(p, lx, ly, 0, on ? 1 : 0.7);
    });
  }
  mole.lip(p, x, y);
  if (high > 0.6 && !holds && !waits && !won)
    for (const side of [-1, 1]) mole.paw(p, x + side * 9, y - 8);
  if (!one.on && !won)
    for (let k = 0; k < 2; k++) {
      const u = (t / 90 + k / 2) % 1;
      p.text('z', x + 2 + u * 9, y - 18 - u * 16, '#c8d4f4', {
        outline: K,
        alpha: Math.sin(u * Math.PI),
      });
    }
}

/* Wonderbyte: a picture of a dish becomes its recipe. The camera turns to
 * whatever is thrown past it. */
const photo: Rules = {
  title: 'Snap the dish',
  how: ['Take a picture of every dish.', 'arrows aim, space snaps. Food only!'],
  goal: 10,
  lives: 3,
  start: (s) => {
    const PULL = 0.07;
    /** The head of the tripod. */
    const NECK = { x: 120, y: 99 };
    const [WIDE, HIGH] = [25, 21];
    interface Thrown {
      x: number;
      y: number;
      vx: number;
      vy: number;
      turn: number;
      /** Which dish it is; the others count from -1 down. */
      kind: number;
      /** Ticks since its picture was taken. */
      shot: number;
    }
    let thrown: Thrown[] = [];
    let waste: { x: number; food: boolean; t: number }[] = [];
    const photos: { kind: number; t: number; x: number; y: number }[] = [];
    const see = { x: 120, y: 26, vx: 0, vy: 0 };
    let seen: { x: number; y: number } | undefined;
    let aim: { x: number; y: number } | undefined;
    /** Ticks since the last picture. */
    let shot = 99;
    /** What each of the two pans is about to throw, and for how long. */
    const pans = [0, 1].map((side) => ({ side, kind: 0, t: 0, back: 0 }));
    let wait = 20;
    let turn = -Math.PI / 2;
    const isFood = ({ kind }: { kind: number }) => kind >= 0;
    const paint = (
      p: Pen,
      kind: number,
      ...at: [number, number, number, number]
    ) => (kind < 0 ? others[-1 - kind] : dishes[kind]).draw(p, ...at);
    const panAt = (side: number) => ({ x: side ? 206 : 34, y: 112 });
    let last = -1;
    const load = (side: number) => {
      const food = s.t < 200 || s.random() > 0.26;
      pans[side].kind = food
        ? s.pick(dishes.map((_, i) => i).filter((i) => i !== last))
        : -s.int(1, others.length);
      if (food) last = pans[side].kind;
      pans[side].t = 1;
    };
    const toss = (side: number, kind: number) => {
      const { x, y } = panAt(side);
      const high = y - 6 - s.int(-8, 26);
      const vy = -Math.sqrt(2 * PULL * high);
      const long = (-2 * vy) / PULL;
      const to = side ? s.int(24, 140) : s.int(100, 216);
      thrown.push({
        x,
        y: y - 6,
        vx: (to - x) / long,
        vy,
        turn: 0,
        kind,
        shot: 0,
      });
      s.sound.swing();
    };
    const within = ({ x, y }: { x: number; y: number }) =>
      Math.abs(x - see.x) < WIDE && Math.abs(y - see.y) < HIGH;
    const snap = () => {
      shot = 0;
      s.sound.clink();
      const got = thrown.filter((one) => !one.shot && within(one));
      for (const one of got) one.shot = 1;
      const odd = got.find((one) => !isFood(one));
      if (odd)
        return s.bad(odd.x, odd.y - 14, `${others[-1 - odd.kind].name}?!`);
      got.forEach((one, i) => {
        photos.push({ kind: one.kind, t: -i * 8, x: one.x, y: one.y });
        s.good(
          clamp(one.x, 40, PW - 40),
          one.y - 20 - i * 11,
          dishes[one.kind].of
        );
      });
    };
    return {
      hero: () => ({
        x: 92,
        y: PH,
        flip: see.x < 100,
        pose: shot < 16 ? 'jump' : 'stand',
      }),
      mark: () => NECK,
      step({ held, hit, click, mouse }) {
        shot++;
        const dx = Number(held.has('right')) - Number(held.has('left'));
        const dy = Number(held.has('down')) - Number(held.has('up'));
        if (dx || dy) aim = undefined;
        else if (mouse && (mouse.x !== seen?.x || mouse.y !== seen?.y))
          aim = { ...mouse };
        seen = mouse && { ...mouse };
        if (aim) {
          // Right there for whoever points at it.
          const by = click ? 1 : 0.4;
          see.vx = (aim.x - see.x) * by;
          see.vy = (aim.y - see.y) * by;
        } else {
          const long = Math.hypot(dx, dy) || 1;
          see.vx += ((dx / long) * 3.6 - see.vx) * 0.3;
          see.vy += ((dy / long) * 3.6 - see.vy) * 0.3;
        }
        see.x = clamp(see.x + see.vx, 0, PW);
        see.y = clamp(see.y + see.vy, -20, 84);
        turn = Math.atan2(see.y - NECK.y, see.x - NECK.x);
        if ((hit.has('go') || click) && shot > 24) snap();
        if (--wait <= 0) {
          wait = 112 - s.score * 4;
          const side = s.int(0, 1);
          load(side);
          // Later on two at once, which may even meet in one picture.
          if (s.score > 2 && s.random() < 0.4) load(1 - side);
        }
        for (const one of pans) {
          one.back += ((one.t ? 1 : 0) - one.back) * 0.14;
          if (one.t && ++one.t === 44) {
            toss(one.side, one.kind);
            one.t = 0;
          }
        }
        for (const one of thrown) {
          one.vy += PULL;
          one.x += one.vx;
          one.y += one.vy;
          one.turn += one.vx * 0.012;
          if (one.shot) one.shot++;
        }
        thrown = thrown.filter((one) => {
          // A dish goes into its picture.
          if (one.shot > 14 && isFood(one)) return false;
          if (one.y < 134) return true;
          waste.push({ x: one.x, food: isFood(one), t: 0 });
          if (isFood(one) && !one.shot) {
            s.thud(5);
            s.bad(one.x, 118, 'missed it');
          }
          return false;
        });
        for (const one of waste) one.t++;
        waste = waste.filter(({ t }) => t < 50);
        for (const one of photos) one.t++;
      },
      bot() {
        const next = thrown
          .filter(
            (one) => isFood(one) && !one.shot && (one.vy > -2 || one.y < 70)
          )
          .sort((a, b) => b.vy - a.vy)[0];
        if (!next) return [];
        const k = Math.hypot(next.x - see.x, next.y - see.y) / 4;
        const x = next.x + next.vx * k;
        const y = next.y + next.vy * k;
        const go: Key[] = [];
        if (Math.abs(x - see.x) > 5) go.push(x > see.x ? 'right' : 'left');
        if (Math.abs(y - see.y) > 5) go.push(y > see.y ? 'down' : 'up');
        const clean = thrown.every((one) => isFood(one) || !within(one));
        if (
          shot > 26 &&
          clean &&
          Math.hypot(next.x - see.x, next.y - see.y) < 12
        )
          go.push('go');
        return go;
      },
      draw(p) {
        line(p, 120, -56);
        photos.forEach((one, i) => {
          if (one.t < 0) return;
          const x = 7 + i * 25;
          const y = -54 + (1 - ((x - 120) / 145) ** 2) * 11;
          const u = ease(one.t / 40);
          const swing = Math.sin(one.t / 9) * Math.exp(-one.t / 90) * 0.3;
          p.g.save();
          p.g.translate(
            p.snap(NECK.x + (x - NECK.x) * u),
            p.snap(
              NECK.y - 20 + (y - NECK.y + 20) * u - Math.sin(u * Math.PI) * 14
            )
          );
          p.g.rotate(
            u < 1 ? (1 - u) * TAU : swing + Math.sin(s.t / 40 + i) * 0.04
          );
          const size = 0.4 + u * 0.4;
          polaroid(p, 0, 0, 0, size);
          inside(p, -12 * size, 1 * size, 24 * size, 21 * size, () =>
            paint(p, one.kind, 0, 12 * size, 0, 0.62 * size)
          );
          if (u >= 1) peg(p, 0, -2);
          p.g.restore();
        });
        for (const { side, kind, t, back } of pans) {
          const { x, y } = panAt(side);
          const out = side ? 1 : -1;
          // Comes in from the side, dips, and flicks.
          const dip = span(t, 24, 38) * 0.32 - span(t, 38, 44) * 0.8;
          const px = x + out * (47 + (1 - back) * 90);
          p.g.save();
          p.g.translate(p.snap(px), p.snap(y + 6));
          p.g.scale(-out, 1);
          p.g.rotate(dip);
          if (t) paint(p, kind, 48, -20, 0, 1);
          pan(p, 0, 0);
          p.g.restore();
        }
        for (const { x, food, t } of waste)
          for (let i = 0; i < 8; i++) {
            const vx = (hash(i, 3) - 0.5) * 3;
            const up = t * (1.4 + hash(i, 5) * 1.6) - t * t * 0.1;
            if (up < -5) continue;
            const c = ['#ffc93d', '#e2443e', '#62b84a'][i % 3];
            if (i % 2 || !food) p.sprite(shard(), x + vx * t, 137 - up);
            else p.rect(x + vx * t, 134 - up, 3, 3, c);
          }
        for (const one of thrown) {
          // Swells once it has been taken, and is gone.
          const { x, y, shot: since, kind } = one;
          const size = !since
            ? 1
            : kind < 0
              ? 1 + Math.max(0, 1 - since / 12) * 0.35
              : 1.3 * (1 - (since / 15) ** 2);
          paint(p, kind, x, y, one.turn, size);
          if (since && kind >= 0)
            for (let i = 0; i < 6; i++)
              spark(
                p,
                x + Math.cos(i * 1.05) * since * 2.2,
                y + Math.sin(i * 1.05) * since * 2.2,
                0,
                1.2 - since / 15
              );
        }
        tripod(p, NECK.x, PH);
        const kick = Math.exp(-shot / 5) * 7;
        const left = Math.cos(turn) < 0;
        p.g.save();
        p.g.translate(
          p.snap(NECK.x - Math.cos(turn) * kick),
          p.snap(NECK.y - Math.sin(turn) * kick)
        );
        if (left) p.g.scale(-1, 1);
        p.g.rotate(
          (left ? Math.PI - turn : turn) + (left && turn < 0 ? -TAU : 0)
        );
        const puff = Math.exp(-shot / 6) * Math.sin(shot / 1.6) * 0.14;
        bigCamera(p, 0, 0, 0, 1 - puff, 1 + puff);
        if (shot < 9) burst(p, 2, -26, shot * 0.2, 1.5 - shot * 0.14);
        p.g.restore();
      },
      front(p) {
        // What it sees: it closes in with the shutter.
        const shut = Math.max(0, 1 - shot / 9);
        const [w, h] = [WIDE - shut * 7, HIGH - shut * 6];
        const { x, y } = see;
        if (shut) {
          p.g.save();
          p.g.globalAlpha = shut * 0.85;
          p.rect(x - w, y - h, w * 2, h * 2, '#ffffff');
          p.g.restore();
        }
        if (s.won) return;
        for (const sx of [-1, 1])
          for (const sy of [-1, 1])
            corner(p, x + sx * w, y + sy * h, 0, -sx, -sy);
        const busy = shot < 24;
        (busy ? redLamp : greenLamp)(p, x + w - 6, y - h + 7);
      },
    };
  },
};

/* LocalEyes, what is nearby: a place is hidden in one of the lots, and only
 * how far it is can be told. What gets found stays, so the town grows. */
const nearby: Rules = {
  title: 'Getting warmer',
  stand: -15,
  how: [
    'Something good is nearby, but where?',
    'Arrows walk. Red is hot, blue is cold',
  ],
  goal: 7,
  lives: 3,
  start: (s) => {
    const { cols, rows, wide, high } = TOWN;
    const TOP = -9;
    const foot = (i: number) => ({
      x: 19 + (i % cols) * wide,
      y: TOP + 35 + Math.floor(i / cols) * high,
    });
    const mix = <Item>(list: readonly Item[]) =>
      list
        .map((item) => ({ item, at: s.random() }))
        .sort((a, b) => a.at - b.at)
        .map(({ item }) => item);
    const order = mix(places.map((_, i) => i));
    /** What is on each lot: a home, or a place once it is found. */
    const lots = Array.from({ length: cols * rows }, (_, i) => ({
      ...foot(i),
      home: -1,
      place: -1,
      /** Ticks since it came up, and how much it is pushed down. */
      t: 99,
      push: 0,
    }));
    mix(lots)
      .slice(0, 6)
      .forEach((lot, i) => (lot.home = i % homes.length));
    const me = { x: 120, y: 56, vx: 0, vy: 0, hop: 0, spin: 0 };
    const eye = { x: 0, y: 0 };
    let spot = lots[0];
    let time = 0;
    let heat = 0;
    let ring = 0;
    let rings: { x: number; y: number; t: number; hot: number }[] = [];
    let to: { x: number; y: number } | undefined;
    const steps: { x: number; y: number; t: number }[] = [];
    /** Two cars go round and round; whoever is hit by one spins. */
    const cars = [0, 1].map((i) => ({
      x: i ? 40 : 200,
      y: TOP + 43 + i * high,
      way: i ? 1 : -1,
      honk: 0,
    }));
    const far = () => Math.hypot(spot.x - me.x, spot.y - 12 - me.y);
    const hide = () => {
      const free = lots.filter(
        (lot) =>
          lot.home < 0 &&
          lot.place < 0 &&
          Math.hypot(lot.x - me.x, lot.y - 12 - me.y) > 62
      );
      if (free.length) spot = s.pick(free);
      time = 0;
    };
    hide();
    const limit = () => 840 - s.score * 50;
    const walk = (dx: number, dy: number) => {
      const long = Math.hypot(dx, dy) || 1;
      const pace = me.spin ? 0 : 1.75;
      me.vx += ((dx / long) * pace - me.vx) * 0.25;
      me.vy += ((dy / long) * pace - me.vy) * 0.25;
      me.x = clamp(me.x + me.vx, 2, PW - 2);
      me.y = clamp(me.y + me.vy, 4, 124);
      const going = Math.hypot(me.vx, me.vy) > 0.4;
      const before = me.hop;
      me.hop = going || me.hop % 1 > 0.1 ? me.hop + 0.075 : 0;
      if (!going || Math.floor(me.hop) === Math.floor(before)) return;
      // It came down: a print on the map, or a dent in a roof.
      steps.push({ x: me.x, y: me.y, t: 0 });
      if (steps.length > 14) steps.shift();
      const under = lots.find(
        ({ x, y }) => Math.abs(x - me.x) < 17 && me.y > y - 34 && me.y < y + 3
      );
      if (under) under.push = 1;
    };
    const drive = () => {
      for (const one of cars) {
        one.x += one.way * (1.1 + s.score * 0.07);
        if (one.x * one.way > (one.way > 0 ? PW : 0) + 34)
          one.x = one.way > 0 ? -34 : PW + 34;
        if (one.honk) one.honk--;
        if (me.spin || Math.abs(one.x - me.x) > 15) continue;
        if (Math.abs(one.y - 5 - me.y) > 8 || (me.hop % 1) * 4 > 3.9) continue;
        me.spin = 46;
        me.vx = one.way * 5;
        me.vy = -2;
        one.honk = 24;
        s.sound.bounce();
        s.pop(me.x, me.y - 40, 'beep beep!', '#ffc93d');
        to = undefined;
      }
    };
    return {
      mark: () => ({ x: me.x, y: me.y - 20 }),
      step({ held, click, mouse }) {
        for (const lot of lots) {
          lot.t++;
          lot.push *= 0.86;
        }
        for (const one of steps) one.t++;
        for (const one of rings) one.t++;
        rings = rings.filter(({ t }) => t < 40);
        if (me.spin) me.spin--;
        let dx = Number(held.has('right')) - Number(held.has('left'));
        let dy = Number(held.has('down')) - Number(held.has('up'));
        if (dx || dy) to = undefined;
        // Under a finger it follows, a click is walked to.
        else if (mouse && (click || held.has('go'))) to = { ...mouse };
        if (to) {
          [dx, dy] = [to.x - me.x, to.y - me.y];
          if (Math.hypot(dx, dy) < 3) {
            to = undefined;
            dx = dy = 0;
          }
        }
        walk(dx, dy);
        drive();
        heat += (clamp(1.12 - far() / 130, 0, 1) - heat) * 0.2;
        ring += 0.012 + heat * heat * 0.06;
        if (ring > 1) {
          ring = 0;
          rings.push({ x: me.x, y: me.y, t: 0, hot: heat });
          if (heat > 0.55) s.sound.clink();
        }
        // The eye wanders, and knows better the nearer it is.
        const look = Math.atan2(spot.y - 12 - me.y, spot.x - me.x);
        const know = clamp((heat - 0.5) * 3, 0, 1);
        const wx =
          Math.cos(s.t / 29) * 4 * (1 - know) + Math.cos(look) * 4 * know;
        const wy =
          Math.sin(s.t / 17) * 3 * (1 - know) + Math.sin(look) * 4 * know;
        eye.x += (wx - eye.x) * 0.15;
        eye.y += (wy - eye.y) * 0.15;
        if (++time > limit()) {
          s.bad(me.x, me.y - 40, 'closed for today');
          return hide();
        }
        if (far() > 13 || me.spin) return;
        spot.place = order[s.score % order.length];
        spot.t = 0;
        s.thud(7);
        s.good(
          clamp(spot.x, 40, PW - 40),
          spot.y - 58,
          places[spot.place].name
        );
        hide();
      },
      bot() {
        const keys: Key[] = [];
        // Lets a car go by first.
        const near = cars.some(
          ({ x, y, way }) =>
            Math.abs(y - 5 - me.y) < 22 &&
            Math.abs(y - 5 - me.y) > 8 &&
            Math.abs(x + way * 14 - me.x) < 34
        );
        if (Math.abs(spot.x - me.x) > 4)
          keys.push(spot.x > me.x ? 'right' : 'left');
        if (!near && Math.abs(spot.y - 12 - me.y) > 4)
          keys.push(spot.y - 12 > me.y ? 'down' : 'up');
        return keys;
      },
      draw(p) {
        townMap(p, 0, TOP);
        for (const { x, y, t } of steps)
          if (t < 160) {
            p.rect(x - 2, y, 4, 2, 'rgba(70,50,40,0.45)');
            p.rect(x - 1, y - 1, 2, 4, 'rgba(70,50,40,0.45)');
          }
        lots.forEach((lot, i) => {
          const { x, y, home, place, t, push } = lot;
          // Comes up out of the paper with too much swing.
          const grow = 1 - Math.exp(-t / 7) * Math.cos(t / 4.5);
          const flat = push * 0.24;
          const sway = Math.sin(s.t / 31 + i) * 0.012;
          if (home >= 0) homes[home](p, x, y, sway, 1 + flat * 0.6, 1 - flat);
          else if (place >= 0) {
            const joy = s.won ? Math.abs(Math.sin(s.t / 8 + i)) * 0.12 : 0;
            places[place].draw(
              p,
              x,
              y,
              sway,
              (2 - grow) * 0.4 + 0.6 + flat * 0.6 - joy * 0.5,
              Math.max(0.05, grow - flat + joy)
            );
            if (t < 26)
              for (let k = 0; k < 8; k++) {
                const a = k * 0.785;
                p.disc(
                  x + Math.cos(a) * (10 + t * 0.9),
                  y - 4 + Math.sin(a) * (4 + t * 0.35),
                  4 * (1 - t / 26) + 1,
                  k % 2 ? '#f8eccb' : '#d8c8a0'
                );
              }
          }
        });
        for (const { x, y, way, honk } of cars) {
          const jump = honk ? Math.abs(Math.sin(honk / 4)) * 3 : 0;
          car[way > 0 ? 0 : 1](
            p,
            x,
            y - jump + Math.sin(s.t / 3 + x) * 0.4,
            0,
            way,
            1
          );
        }
        for (const { x, y, t, hot } of rings) {
          const r = 5 + t * 0.9;
          const n = 18;
          for (let k = 0; k < n; k++) {
            const a = (k / n) * TAU;
            const size = t < 24 ? 3 : 2;
            p.rect(
              x + Math.cos(a) * r - 1,
              y + Math.sin(a) * r * 0.55 - 1,
              size,
              size,
              hot > 0.8
                ? '#ff5a4c'
                : hot > 0.55
                  ? '#ff9a3c'
                  : hot > 0.3
                    ? '#9a78d8'
                    : '#4c8ee8'
            );
          }
        }
        drawPin(p, me, eye, heat, s.t, s.won);
        // The clock on the corner says how long it is still open.
        const u = time / limit();
        const late =
          u > 0.72 ? Math.sin(s.t * 0.9) * 0.14 : Math.sin(s.t / 30) * 0.05;
        p.g.save();
        p.g.translate(p.snap(245), p.snap(-32));
        p.g.rotate(late);
        watch(p, 0, 0);
        const a = u * TAU;
        p.line(
          0,
          0,
          Math.sin(a) * 8,
          -Math.cos(a) * 8,
          u > 0.72 ? '#e2443e' : K,
          2
        );
        p.rect(-1, -1, 3, 3, K);
        p.g.restore();
      },
    };
  },
};
/** The pin that walks about: it hops, and stretches on the way. */
function drawPin(
  p: Pen,
  me: { x: number; y: number; vx: number; hop: number; spin: number },
  eye: { x: number; y: number },
  heat: number,
  t: number,
  won: number
) {
  const beat = won
    ? Math.abs(Math.sin(t / 8))
    : Math.sin((me.hop % 1) * Math.PI);
  const up = beat * (won ? 14 : 8);
  const land = Math.max(0, 1 - up / 3) * (me.hop || won ? 0.12 : 0);
  const breath = Math.sin(t / 22) * 0.02;
  const [sx, sy] = [1 + land + breath, 1 - land - breath + beat * 0.06];
  p.ellipse(me.x, me.y, 9 - up * 0.4, 3, 'rgba(40,24,40,0.4)');
  const { g } = p;
  g.save();
  g.translate(p.snap(me.x), p.snap(me.y - up));
  g.translate(0, -20);
  g.rotate(me.spin ? (me.spin / 46) * TAU * 2 : me.vx * 0.09);
  g.translate(0, 20);
  g.scale(sx, sy);
  const tone = heat > 0.8 ? 3 : heat > 0.55 ? 2 : heat > 0.3 ? 1 : 0;
  // Shivers with excitement when it is close.
  const thrill = heat > 0.8 && !won ? Math.sin(t * 1.3) * 0.8 : 0;
  pins[tone](p, thrill, 0);
  if (me.spin) {
    for (let k = -3; k <= 3; k++) {
      p.rect(k - 1, -26 + k, 2, 2, K);
      p.rect(k - 1, -26 - k, 2, 2, K);
    }
  } else if (won || t % 160 > 152) {
    p.rect(-7, -27, 14, 2, K);
    p.rect(-9, -26, 3, 2, K);
    p.rect(6, -26, 3, 2, K);
  } else pupil(p, eye.x + thrill, -26 + eye.y, 0, 1 + heat * 0.25);
  g.restore();
}

/* DataDefender watches what a page wants from you: a safe with a glove on
 * each side, and hands that reach for what is in it. */
interface Reach {
  way: number;
  /** From its fingers to the safe. */
  r: number;
  /** Somebody who is allowed in. */
  friend: boolean;
  /** Stops here for a while, before it dares. */
  pause: number;
  wait: number;
  mode: 'come' | 'hit' | 'took' | 'gave';
  t: number;
  /** Which of the treasures it got. */
  loot: number;
}
const defend: Rules = {
  title: 'Hands off my data',
  stand: -15,
  how: ['← ↑ → punches the hands away.', 'Green sleeves are friends'],
  goal: 14,
  lives: 3,
  start: (s) => {
    const SAFE = { x: 120, y: PH };
    /** Where each glove comes out, and which way. */
    const ways = [
      { x: 66, y: 89, dx: -1, dy: 0, turn: Math.PI, far: 104 },
      { x: 120, y: 26, dx: 0, dy: -1, turn: -Math.PI / 2, far: 96 },
      { x: 174, y: 89, dx: 1, dy: 0, turn: 0, far: 104 },
    ];
    const names: Key[] = ['left', 'up', 'right'];
    /** How far a glove gets, and how long it is busy. */
    const [LONG, BUSY] = [44, 20];
    const gloves = ways.map(() => ({ t: BUSY, out: 0, v: 0 }));
    let hands: Reach[] = [];
    let wait = 24;
    let shock = 0;
    let glad = 0;
    let push = { x: 0, y: 0 };
    let kept = [0, 1, 2];
    const look = { x: 0, y: 0 };
    const pace = () => 0.72 + s.score * 0.058;
    const at = (way: number, r: number) => ({
      x: ways[way].x + ways[way].dx * r,
      y: ways[way].y + ways[way].dy * r,
    });
    const punch = (way: number) => {
      const one = gloves[way];
      if (one.t < BUSY) return;
      one.t = 0;
      s.sound.swing();
      push = { x: -ways[way].dx * 4, y: -ways[way].dy * 3 };
      const hit = hands
        .filter((h) => h.way === way && h.mode === 'come' && h.r < LONG)
        .sort((a, b) => a.r - b.r)[0];
      if (!hit) return;
      hit.mode = 'hit';
      hit.t = 0;
      s.thud(8);
      const { x, y } = at(way, hit.r + 12);
      if (hit.friend) return s.bad(x, y - 14, 'that was a friend');
      s.sound.bounce();
      s.good(x, y - 14, s.pick(['pow!', 'bonk!', 'nope!', 'smack!']));
    };
    const arrive = (one: Reach) => {
      one.t = 0;
      if (one.friend) {
        one.mode = 'gave';
        glad = 60;
        s.sound.clink();
        const { x, y } = at(one.way, 10);
        return s.pop(x, y - 16, 'thanks', '#8fe06a');
      }
      one.mode = 'took';
      one.loot = kept[kept.length - 1] ?? 0;
      kept = kept.slice(0, -1);
      shock = 70;
      s.thud(10);
      const { x, y } = at(one.way, 10);
      s.bad(x, y - 16, 'mine now!');
    };
    const move = (one: Reach) => {
      one.t++;
      if (one.mode !== 'come') {
        // Thrown back at once, or off with what it has.
        one.r +=
          one.mode === 'hit'
            ? Math.max(1.5, 9 - one.t * 0.5)
            : 1 + one.t * 0.08;
        return;
      }
      if (one.r < one.pause && one.wait > 0) {
        one.wait--;
        one.r += Math.sin(one.wait / 3) * 0.3;
        return;
      }
      const dash = one.pause > 0 && one.wait <= 0 ? 2.1 : 1;
      // It creeps, a bit at a time.
      one.r -= pace() * dash * (1 + Math.sin(one.t / 6) * 0.6);
      if (one.r <= 0) arrive(one);
    };
    return {
      mark: () => ({ x: SAFE.x, y: 90 }),
      step({ hit, click, mouse }) {
        if (shock) shock--;
        if (glad) glad--;
        push.x *= 0.8;
        push.y *= 0.8;
        for (const one of gloves) {
          one.t++;
          // Out in a flash, back on its spring.
          const to = one.t < 5 ? 1 : 0;
          one.v += (to - one.out) * (to ? 0.75 : 0.16);
          one.v *= to ? 0.5 : 0.74;
          one.out += one.v;
        }
        names.forEach((key, way) => hit.has(key) && punch(way));
        if (click && mouse) {
          const [dx, dy] = [mouse.x - SAFE.x, mouse.y - 89];
          punch(Math.abs(dx) > -dy * 0.9 ? (dx < 0 ? 0 : 2) : 1);
        }
        if (--wait <= 0) {
          wait = 108 - s.score * 4.2 + s.int(-8, 8);
          const free = [0, 1, 2].filter((way) =>
            hands.every((h) => h.way !== way || h.mode !== 'come')
          );
          if (free.length) {
            const way = s.pick(free);
            const shy = s.score > 2 && s.random() < 0.4;
            hands.push({
              way,
              r: ways[way].far,
              friend: s.score > 1 && s.random() < 0.24,
              pause: shy ? s.int(50, 62) : 0,
              wait: shy ? s.int(20, 60) : 0,
              mode: 'come',
              t: 0,
              loot: 0,
            });
          }
        }
        hands.forEach(move);
        hands = hands.filter(({ r }) => r < 150);
        const near = hands
          .filter(({ mode }) => mode === 'come')
          .sort((a, b) => a.r - b.r)[0];
        const to = near ? ways[near.way] : { dx: 0, dy: 0 };
        look.x += (to.dx * 3.4 - look.x) * 0.16;
        look.y += (to.dy * 3.4 - look.y) * 0.16;
      },
      bot() {
        const next = hands.find(
          ({ way, r, mode, friend }) =>
            mode === 'come' && !friend && r < 28 && gloves[way].t >= BUSY
        );
        return next ? [names[next.way]] : [];
      },
      draw(p) {
        for (const one of hands)
          drawReach(p, one, at(one.way, one.r), ways[one.way].turn);
        const bump = shock > 50 ? Math.sin(shock) * 2.5 : 0;
        const breath = Math.sin(s.t / 24) * 0.008;
        gloves.forEach(({ out }, way) => {
          const { x, y, turn } = ways[way];
          const long = Math.max(-0.12, out) * (LONG + 12) - 11;
          p.g.save();
          p.g.translate(p.snap(x + push.x), p.snap(y + push.y));
          p.g.rotate(turn);
          // Right side up on the left, too.
          if (way === 0) p.g.scale(1, -1);
          const n = 7;
          for (let i = 0; i < n && long > 0; i++)
            coil(p, -8 + ((long + 8) * i) / n, 0);
          const fat = 1 + Math.max(0, out) * 0.18;
          glove(p, long - 2, 0, 0, fat, fat);
          p.g.restore();
        });
        const [x, y] = [SAFE.x + push.x + bump, SAFE.y + 1];
        vault(p, x, y, push.x * -0.008, 1 - breath, 1 + breath);
        kept.forEach((n) =>
          treasure[n](
            p,
            x - 17 + n * 17,
            y - 25 - (glad ? Math.abs(Math.sin(glad / 6 + n)) * 3 : 0),
            Math.sin(s.t / 22 + n) * 0.1
          )
        );
        drawSafeFace(p, x, y + push.y, look, shock, s.won || glad, s.t);
      },
    };
  },
};
/** An arm that ends at (x, y) with its fingers; it comes along `turn`. */
function drawReach(
  p: Pen,
  { mode, friend, t, r, loot, pause, wait }: Reach,
  { x, y }: { x: number; y: number },
  turn: number
) {
  const kind = friend ? guest : thief;
  const { g } = p;
  g.save();
  g.translate(p.snap(x), p.snap(y));
  g.rotate(turn + Math.PI);
  if (Math.abs(turn) > 3) g.scale(1, 1);
  else if (!turn) g.scale(1, -1);
  const sway = Math.sin(t / 9) * 1.6;
  const hurt = mode === 'hit' ? Math.max(0, 1 - t / 14) : 0;
  const holds = mode === 'took';
  // Hesitates with trembling fingers.
  const nerves = pause && r < pause && wait > 0 ? Math.sin(t * 1.4) * 0.8 : 0;
  g.translate(-28 - hurt * 4, sway + nerves);
  g.rotate(hurt * 0.5 * Math.sin(t));
  kind.sleeve(p, -8, 0);
  if (holds) treasure[loot](p, 18, -2, 0.3, 1.2);
  if (friend && mode === 'come') treasure[0](p, 14, -3, 0, 1.15);
  const grab = holds || (mode === 'come' && !friend && Math.sin(t / 7) < -0.55);
  (grab ? kind.shut : kind.open)(p, 0, 0, 0, 1 - hurt * 0.35, 1 + hurt * 0.4);
  if (friend) p.sprite(tick(), -14, 5);
  g.restore();
  if (mode === 'hit' && t < 26)
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + t * 0.12;
      const far = 8 + t * 0.9;
      p.sprite(dizzy(), x + Math.cos(a) * far, y + 3 + Math.sin(a) * far, {
        alpha: Math.min(1, (26 - t) / 10),
      });
    }
}
/** What the safe thinks of it. */
function drawSafeFace(
  p: Pen,
  x: number,
  y: number,
  look: { x: number; y: number },
  shock: number,
  glad: number,
  t: number
) {
  const wide = shock
    ? 1 + Math.sin(Math.min(1, shock / 60) * Math.PI) * 0.22
    : 1;
  const shut = !shock && !glad && t % 200 > 192;
  for (const side of [-1, 1]) {
    const [ex, ey] = [x + side * 12, y - 77];
    if (glad && !shock) {
      // Bent upwards, like a smile.
      for (let k = -6; k <= 6; k++)
        p.rect(ex + k, ey - 2 + (k * k) / 8, 1, 4, K);
      continue;
    }
    eyeball(p, ex, ey, 0, wide, shut ? 0.2 : wide);
    if (!shut) {
      p.rect(ex + look.x - 2.5, ey + look.y - 2.5, 5, 5, K);
      p.rect(ex + look.x - 1.5, ey + look.y - 1.5, 2, 2, '#ffffff');
    }
    brow(p, ex, ey - 10 - (shock ? 4 : 0), side * (shock ? 0.35 : -0.28));
  }
  const spin = glad ? t / 7 : look.x * 0.22 + Math.sin(t / 40) * 0.1;
  wheelNose(p, x, y - 60, spin, 0.9);
}

/* HackTheFeed: security news from everywhere, caught with one big dish. */
interface Sender {
  /** Which satellite it is; -1 only makes noise. */
  kind: number;
  x: number;
  lane: number;
  way: number;
  fast: number;
  text: string;
  /** How many pieces it has left, and how long it has been heard. */
  left: number;
  heard: number;
  over: boolean;
  /** Ticks since it was hit by something. */
  t: number;
}
const tune: Rules = {
  title: 'Stay tuned',
  chamber: true,
  floor: true,
  stand: 44,
  how: [
    'Hold the beam on a satellite until its',
    'news is in. ← → turns, spikes jam it',
  ],
  goal: 7,
  lives: 3,
  start: (s) => {
    const news = [
      'patch today',
      'old bug fixed',
      'fake login mail',
      'keys leaked',
      'router update',
      'package pulled',
      'new worm seen',
      'data for sale',
      'browser update',
    ];
    const DISH = { x: 120, y: 84 };
    /** Half as wide as the beam, in radians, and the farthest it turns. */
    const [HALF, FAR] = [0.15, 1.25];
    /** Pieces of news per satellite, and ticks for each. */
    const [PIECES, EACH] = [4, 15];
    let angle = 0;
    let spin = 0;
    let aim: number | undefined;
    let seen: number | undefined;
    let wait = 10;
    let sky: Sender[] = [];
    let mail: { from: Sender; x: number; y: number; t: number }[] = [];
    let board = 'on air';
    let since = 0;
    let gulp = 0;
    let noise = 0;
    const high = ({ x, lane }: Sender) =>
      -60 + lane * 31 + ((x - DISH.x) / 130) ** 2 * 16 + Math.sin(x / 13) * 2;
    const to = (one: Sender) => Math.atan2(one.x - DISH.x, DISH.y - high(one));
    const launch = () => {
      const lanes = [0, 1, 2].filter((lane) =>
        sky.every((o) => o.lane !== lane || o.over)
      );
      if (!lanes.length) return;
      const bad =
        s.score > 0 && s.random() < 0.34 && sky.every(({ kind }) => kind >= 0);
      const way = s.random() < 0.5 ? 1 : -1;
      sky.push({
        kind: bad ? -1 : s.int(0, satellites.length - 1),
        x: DISH.x - way * 340,
        lane: s.pick(lanes),
        way,
        fast: 0.5 + s.score * 0.03 + s.random() * 0.12,
        text: s.pick(news.filter((n) => sky.every((o) => o.text !== n))),
        left: PIECES,
        heard: 0,
        over: false,
        t: 99,
      });
    };
    const listen = (one: Sender) => {
      one.heard++;
      if (one.kind < 0) {
        noise = 12;
        if (one.heard < 34) return;
        one.over = true;
        one.t = 0;
        gulp = 20;
        s.thud(12);
        return s.bad(DISH.x, 40, 'jammed!');
      }
      if (one.heard % EACH) return;
      one.left--;
      one.t = 0;
      mail.push({ from: one, x: one.x, y: high(one) + 16, t: 0 });
      s.sound.clink();
      if (one.left) return;
      one.over = true;
      board = one.text;
      since = 0;
      s.good(clamp(one.x, 30, PW - 30), high(one) - 18, one.text);
    };
    const fly = (one: Sender) => {
      one.t++;
      const out = Math.abs(one.x - DISH.x);
      // Comes and goes in a hurry, and slows down where it can be heard.
      const rush = 1 + clamp((out - 125) / 40, 0, 1) * 9 + (one.over ? 2.5 : 0);
      one.x += one.way * one.fast * rush;
      if (one.over) return;
      if (Math.abs(to(one) - angle) < HALF && out < 135) listen(one);
      else if (one.kind < 0) one.heard = Math.max(0, one.heard - 1);
      if ((one.x - DISH.x) * one.way < 128) return;
      one.over = true;
      if (one.kind >= 0)
        s.bad(DISH.x + one.way * 92, high(one) + 24, 'out of reach');
    };
    return {
      mark: () => ({ x: DISH.x, y: 30 }),
      step({ held, mouse }) {
        const way = Number(held.has('right')) - Number(held.has('left'));
        if (way) aim = undefined;
        else if (mouse && mouse.x !== seen)
          aim = clamp(
            Math.atan2(mouse.x - DISH.x, Math.max(4, DISH.y - mouse.y)),
            -FAR,
            FAR
          );
        seen = mouse?.x;
        const want = way
          ? way * 0.042
          : aim === undefined
            ? 0
            : clamp((aim - angle) * 0.2, -0.07, 0.07);
        // Heavy: it takes a moment to start and to stop.
        spin += (want - spin) * 0.24;
        angle = clamp(angle + spin, -FAR, FAR);
        since++;
        if (gulp) gulp--;
        if (noise) noise--;
        const open = sky.filter(({ over }) => !over).length;
        if (--wait <= 0 && open < 3 && !s.won) {
          wait = 165 - s.score * 6;
          launch();
        }
        sky.forEach(fly);
        sky = sky.filter(({ x }) => Math.abs(x - DISH.x) < 350);
        for (const one of mail) one.t++;
        if (mail.some(({ t }) => t === 26)) gulp = 14;
        mail = mail.filter(({ t }) => t < 27);
      },
      bot() {
        const rest = ({ x, way, fast }: Sender) =>
          (128 - (x - DISH.x) * way) / fast;
        // Rather one that has nothing noisy next to it.
        const loud = sky.find(({ over, kind }) => !over && kind < 0);
        const jams = (one: Sender) =>
          loud && Math.abs(to(loud) - to(one)) < HALF + 0.08 ? 400 : 0;
        const next = sky
          .filter(
            ({ over, kind, x }) =>
              !over && kind >= 0 && Math.abs(x - DISH.x) < 135
          )
          .sort((a, b) => rest(a) + jams(a) - rest(b) - jams(b))[0];
        if (loud && loud.heard > 18 && Math.abs(to(loud) - angle) < HALF + 0.03)
          return [to(loud) > angle ? 'left' : 'right'];
        if (!next) return [];
        const off = to(next) - angle;
        return Math.abs(off) < 0.06 ? [] : [off > 0 ? 'right' : 'left'];
      },
      draw(p, view) {
        for (let x = view.l; x < view.r; x += 8) eveningSky(p, x, -104);
        if (view.t < -104)
          p.rect(view.l, view.t, view.r - view.l, -104 - view.t, '#191238');
        for (let i = 0; i < 46; i++) {
          if (Math.sin(s.t / 30 + i * 2.1) < -0.55) continue;
          const x = view.l + hash(i, 1, 7) * (view.r - view.l);
          const y = view.t + hash(i, 2, 7) * (40 - view.t);
          p.rect(x, y, 1, 1, i % 4 ? '#c8a8dc' : '#fff4dc');
        }
        desert.forEach((land, i) => {
          const first = Math.floor((view.l - 60 * i) / HILL) * HILL + 60 * i;
          for (let x = first; x < view.r; x += HILL) land(p, x, i ? 122 : 100);
        });
        p.rect(
          view.l,
          300,
          view.r - view.l,
          Math.max(0, view.b - 300),
          '#7a4248'
        );
        const jolt = noise ? Math.sin(s.t * 2.2) * 1.2 : 0;
        const heard = sky.some(
          (one) =>
            !one.over &&
            Math.abs(one.x - DISH.x) < 135 &&
            Math.abs(to(one) - angle) < HALF
        );
        p.g.save();
        p.g.globalAlpha =
          (heard ? 1 : 0.55) + Math.sin(s.t / 5) * (heard ? 0 : 0.05);
        if (!s.won) reach(p, DISH.x, DISH.y, angle);
        p.g.restore();
        if (heard && !s.won)
          // Rings run down the beam to the dish.
          for (let k = 0; k < 4; k++) {
            const r = 178 - ((s.t * 2.2 + k * 32) % 128);
            const n = Math.round(r * 0.1);
            for (let i = -n; i <= n; i++) {
              const a = angle + (i / n) * (HALF - 0.02);
              p.rect(
                DISH.x + Math.sin(a) * r - 1,
                DISH.y - Math.cos(a) * r - 1,
                2,
                2,
                noise ? '#ff5a4c' : '#ffb45c'
              );
            }
          }
        for (const one of sky) drawSender(p, one, high(one), PIECES, s.t);
        for (const { from, x, y, t } of mail) {
          const u = ease(t / 26);
          const a = [
            DISH.x + Math.sin(angle) * 62,
            DISH.y - Math.cos(angle) * 62,
          ];
          paper(
            p,
            x + (a[0] - x) * u,
            y + (a[1] - y) * u,
            u * TAU * from.way,
            1.25 - u * 0.5
          );
        }
        const swell = gulp ? Math.sin((gulp / 14) * Math.PI) * 0.07 : 0;
        const cheer = s.won ? Math.sin(s.t / 9) * 0.35 * ease(s.won / 20) : 0;
        bowl(
          p,
          DISH.x + jolt,
          DISH.y,
          angle * (s.won ? 1 - ease(s.won / 20) : 1) + cheer,
          1 + swell,
          1 - swell
        );
        station(p, 120, PH + 2);
        ticker(
          p,
          board,
          79,
          116,
          66,
          since / 60,
          noise ? '#ff6a5c' : '#ffd050'
        );
        const lit = Math.floor(s.t / 24) % 2 === 0;
        (noise ? redLamp : heard ? greenLamp : goldLamp)(
          p,
          DISH.x,
          DISH.y + 2,
          0,
          lit || heard ? 1.3 : 1
        );
      },
    };
  },
};
/** A satellite with what it still has to send, or one that jams. */
function drawSender(p: Pen, one: Sender, y: number, pieces: number, t: number) {
  const { kind, x, left, way, over, t: since, heard } = one;
  const jump = Math.exp(-since / 6) * Math.sin(since / 2) * 0.16;
  const lean = way * 0.05 + Math.sin(t / 23 + x / 40) * 0.05;
  // What pushes it along when it is in a hurry.
  if (Math.abs(x - 120) > 126 || over)
    for (let k = 0; k < 4; k++) {
      const u = (t / 9 + k / 4) % 1;
      const size = Math.round(4 * (1 - u)) + 1;
      p.rect(
        x - way * (20 + u * 22),
        y - size / 2,
        size,
        size,
        u < 0.4 ? '#fff0a0' : '#ff9a3c'
      );
    }
  if (kind < 0) {
    const mad = Math.min(1, heard / 34);
    jammer(p, x + Math.sin(t * 1.7) * mad * 2, y, t / 40, 1 + mad * 0.25);
    // Zigzags of noise.
    for (let k = 0; k < 3; k++) {
      const u = (t / 34 + k / 3) % 1;
      const r = 20 + u * 18;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const far = r + (i % 2 ? 3 : 0);
        p.rect(
          x + Math.cos(a) * far,
          y + Math.sin(a) * far * 0.8,
          2,
          2,
          u < 0.5 ? '#ff5a4c' : '#8a2c4c'
        );
      }
    }
    return;
  }
  // The pieces hang on a string, and swing behind.
  for (let i = 0; i < left && !over; i++) {
    const px = x + (i - (pieces - 1) / 2) * 13;
    const sway = Math.sin(t / 13 + i) * 1.5;
    p.line(x + (i - (pieces - 1) / 2) * 5, y + 9, px + sway, y + 21, K);
    const next = i === left - 1 ? Math.sin(t / 3) * 0.12 : 0;
    paper(p, px + sway, y + 25, sway * 0.06 + next, 0.8);
  }
  satellites[kind](p, x, y, lean, 1 - jump, 1 + jump);
  p.g.save();
  p.g.translate(p.snap(x), p.snap(y));
  p.g.rotate(lean);
  const c = over && !left ? '#8ff0a8' : over ? '#ff8a80' : '#7dffe8';
  for (const side of [-1, 1]) {
    if (over && !left) {
      p.rect(side * 3.5 - 1.5, -3, 3, 1, c);
      p.rect(side * 3.5 - 2.5, -2, 1, 1, c);
      p.rect(side * 3.5 + 1.5, -2, 1, 1, c);
    } else p.rect(side * 3.5 - 1, -4, 2, (t + x + 900) % 150 < 5 ? 1 : 3, c);
  }
  p.rect(-2, 1, 4, 1, c);
  p.g.restore();
}

/** By win. */
export const winPlays: Readonly<Record<string, Rules>> = {
  'guard-uottahack-8': guard,
  'uottatype-uottahack-7': typo,
  'mound-hack-the-hill-2': mound,
  'wonderbyte-alicehacks': photo,
  'localeyes-maphacks-2': nearby,
  'datadefender-all-in': defend,
  'hackthefeed-hack-the-hill': tune,
};
