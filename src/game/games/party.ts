/*
 * What goes off when a game is won. Every game has a thing of its own that
 * throws something of its own about. All of it follows from the ticks since
 * the win, so there is nothing to step.
 */
import { watcher } from '../art/beings.ts';
import { art, ease, inside, K } from '../engine/parts.ts';
import { PH, type View } from './play.ts';
import {
  context,
  hash,
  makeCanvas,
  makeSprite,
  Pen,
  type Sprite,
} from '../engine/pix.ts';

const inks = {
  k: K,
  w: '#fff4dc',
  W: '#ffffff',
  r: '#e2574a',
  R: '#a02c20',
  o: '#ff9a3c',
  O: '#c05a20',
  y: '#ffd35c',
  Y: '#c98a1c',
  g: '#8fe06a',
  G: '#3f9a3c',
  b: '#7ad3e8',
  B: '#3a78b8',
  p: '#ff9ac4',
  P: '#b04a80',
  v: '#a98af0',
  V: '#5a3aa0',
  n: '#a9713f',
  N: '#6b4128',
  s: '#d7dbe6',
  S: '#8a90a6',
  D: '#4a4a62',
};
const made = new Map<string, Sprite>();
const sprite = (rows: string) => {
  let one = made.get(rows);
  if (!one) made.set(rows, (one = makeSprite(rows.split('/'), inks)));
  return one;
};

/**
 * Twice as big without bigger pixels: corners are rounded off by looking at
 * the neighbours of every pixel, and the light comes from the upper left.
 */
const large = new Map<string, Sprite>();
const enlarge = (rows: string) => {
  let one = large.get(rows);
  if (one) return one;
  if (rows === beast) {
    one = makeCanvas(42, 40);
    const pen = new Pen(context(one));
    pen.at(1, 1, () => watcher(pen));
    large.set(rows, one);
    return one;
  }
  const from = rows.split('/');
  const wide = Math.max(...from.map((row) => row.length));
  const at = (x: number, y: number) => from[y]?.[x] ?? '.';
  const out: string[] = [];
  for (let y = 0; y < from.length; y++) {
    const [upper, lower] = [[] as string[], [] as string[]];
    for (let x = 0; x < wide; x++) {
      const c = at(x, y);
      const [up, right, down, left] = [
        at(x, y - 1),
        at(x + 1, y),
        at(x, y + 1),
        at(x - 1, y),
      ];
      upper.push(
        left === up && left !== down && up !== right ? up : c,
        up === right && up !== left && right !== down ? right : c
      );
      lower.push(
        down === left && down !== right && left !== up ? left : c,
        right === down && right !== up && down !== left ? down : c
      );
    }
    out.push(upper.join(''), lower.join(''));
  }
  one = makeSprite(out, inks);
  const g = one.getContext('2d');
  if (g) {
    const solid = (x: number, y: number) => (out[y]?.[x] ?? '.') !== '.';
    out.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!solid(x, y)) continue;
        const lit = !solid(x, y - 1) || !solid(x - 1, y);
        const dark = !solid(x, y + 1) || !solid(x + 1, y);
        if (lit === dark) continue;
        g.fillStyle = lit ? 'rgb(255 255 255 / 0.35)' : 'rgb(20 8 30 / 0.3)';
        g.fillRect(x + 1, y + 1, 1, 1);
      }
    });
  }
  large.set(rows, one);
  return one;
};

// --- What is thrown ----------------------------------------------------------

const check = '.....g/....gg/g..gg./gggg../.gg...';
const star = '..y../yyyyy/.yYy./.y.y.';
const bag = '.w.w./ggggg/ggWgg/gWggg/ggggG';
const tag = 'bbbb./bWbbb/bbbb.';
const tagPink = 'pppp./pWppp/pppp.';
const tagGold = 'yyyy./yWyyy/yyyy.';
const grass = 'ggggg/gGgGg/nnnnn/nNnnn/nnnNn';
const stone = 'sssss/sSsss/ssssS/sSsss/sssSs';
const cap = '...D.../.DDDDD./DDDDDDD/..DDD.y/..DDD.y';
const basketball = '.oOo./ooOoo/OOOOO/ooOoo/.oOo.';
const feather = '....w/..wws/.wws./wws../n....';
const one = '.y/yy/.y/.y/yy';
const zero = 'yyy/y.y/y.y/yyy';
const tomato = '.GrG./rrrrr/rWrrr/rrrrr/.rrr.';
const cheese = '....y/..yyy/yyyyy/yYyyY/yyyYy';
const egg = '.WWW./WWyWW/WyyyW/.WWW.';
const shrimp = '.ooo./oow.o/o..../oo..p/.ooo.';
const gear = '.s.s./sssss/.sDs./sssss/.s.s.';
const note = '..vvv/..v.v/..v../vvv../vvv..';
const notePink = '..ppp/..p.p/..p../ppp../ppp..';
const heart = '.r.r./rWrrr/rrrrr/.rrr./..r..';
const bubble = '.bb./bWbb/bbbb/.bb.';
const coin = '.yyy./yWyyY/yyYyY/yyyyY/.yYY.';
const apple = '..G../.rrr./rWrrr/rrrrR/.rrR.';
const carrot = 'G.G../.Goo./.oooo/..ooO/....O';
const loaf = '.nnnn./nynyny/nnnnnn/NNNNNN';
const eye = '.WWW./WWWWW/WWVkW/WWVVW/.WWW.';
const sticky = 'yyyyy/yYYYy/yyyyy/yYYyy/yyyyY';
const gem = '.ggg./gWggG/ggggG/.ggG./..G..';
const letterA = '.r./r.r/rrr/r.r/r.r';
const letterB = 'bb./b.b/bb./b.b/bb.';
const letterC = '.gg/g../g../g../.gg';
const bill = 'ggggggg/gGgWgGg/ggWGWgg/gGgWgGg/ggggggg';
const candle = '.g./ggg/gWg/ggg/ggG/.g.';
const shield = 'bbbbb/bWbbB/bbbbB/.bbB./..B..';
const key = '.yy..../y..yyyy/.yy..Y.Y';
const cap1 = 'sssss/sWWWs/sWDWs/sWWWs/SSSSS';
const cap2 = 'ppppp/pWWWp/pWDWp/pWWWp/PPPPP';
const chat = 'bbbbbb/bWWWWb/bbbbbb/bWWWbb/.b....';
const chatPink = 'pppppp/pWWWWp/pppppp/ppWWWp/....p.';
const photo = 'WWWWW/WbbbW/WbyGW/WGGGW/WWWWW/WWWWW';
const smallPin = '.rrr./rWrrr/rrrrR/.rrR./..R..';
const wave = 'bb.../..b../b..b./.b..b/.b..b';

// --- What throws it ----------------------------------------------------------

const stamp =
  '...nnnn.../..nynnnN../..nnnnnN../...nnnN.../....nN..../...nnnN.../.nnnnnnnN./nnnnnnnnnN/rrrrrrrrrr';
const crate =
  'nnnnnnnnnnnn/nyyyyyyyyyyN/nyNnnnnnnNyN/nynNnnnnNnyN/nynnNnnNnnyN/nynnnNNnnnyN/nynnNnnNnnyN/nynNnnnnNnyN/nyNnnnnnnNyN/nyyyyyyyyyyN/NNNNNNNNNNNN';
const server =
  'DDDDDDDDDDDD/DSSSSSSSSSSD/DSgSbSDDDDSD/DSSSSSSSSSSD/DDDDDDDDDDDD/DSSSSSSSSSSD/DSgSoSDDDDSD/DSSSSSSSSSSD/DDDDDDDDDDDD/DSSSSSSSSSSD/DSgSbSDDDDSD/DSSSSSSSSSSD/DDDDDDDDDDDD';
const books =
  '..BBBBBBBBB./..BbbbbbbbB./..wwwwwwwww./.rrrrrrrrrr./.rryyyyyrrr./.wwwwwwwwww./GGGGGGGGGGGG/GggggggggggG/wwwwwwwwwwww/GGGGGGGGGGGG';
const hopper =
  'SSSSSSSSSSSS/sWssssssssSS/.sWsssssssS./.sWsssssssS./..sWsssssS../..bbppyygg../...sWsssS.../....sWsS..../....DDDD....';
const pan =
  'DDDDDDDDDDDD......../DSSSSSSSSSSDnnnnnnnn/DDDDDDDDDDDDNNNNNNNN/.DDDDDDDDDD........./..DDDDDDDD..........';
const gearbox =
  '.sssssssssssS./sDDDDDDDDDDDDS/sDyyyDDDsssDDS/sDyDyyDssDsDDS/sDyyyDDDsssDDS/sDDDDrDDDDgDDS/sDDDDDDDDDDDDS/sSSSSSSSSSSSSS/.D..........D.';
const speaker =
  'nnnnnnnnnnnn/nDDDDDDDDDDN/nDDDSSSDDDDN/nDDSssDSDDDN/nDDDSSSDDDDN/nDDDDDDDDDDN/nDDSSSSSSDDN/nDSsssDDDSDN/nDSssDkkDSDN/nDSsDDkDDSDN/nDDSSSSSSDDN/nDDDDDDDDDDN/NNNNNNNNNNNN';
const cart =
  '..y.yyy.yy..../.yyyYyyyYyyy../sssssssssssssS/.SDDDDDDDDDDS./.SDsDDDDDDsDS./.SDDDDDDDDDDS./..SDDDDDDDDS../..kSSkkkkSSk../..kDDk..kDDk..';
const pot =
  '..bbWbbbbbb.../SSSSSSSSSSSSSS/DsDDDDDDDDDDDD/.DsDDDDDDDDDD./DDsDDDDDDDDDDD/DDDsDDDDDDDDDD/.DDDDDDDDDDDD./..DDDDDDDDDD../..DD......DD..';
/** Only says how big it is; `watcher` paints it. */
const beast = Array.from({ length: 19 }, () => 'v'.repeat(20)).join('/');
const bell =
  '....yy..../...yyyy.../..yWyyyY../..yWyyyY../..yWyyyY../..yWyyyY../.yWyyyyyY./yyyyyyyyyY/YYYYYYYYYY/....DD....';
const chest =
  '.nnnnnnnnnn./nynnnnnnnnyN/nynnnnnnnnyN/YYYYYsDYYYYY/nynnnsDnnnyN/nynnnnnnnnyN/nynnnnnnnnyN/NNNNNNNNNNNN';
const book =
  'BBBBBBBBBBB/BbBBBBBBBBB/BbBByyyBBBB/BbByBBByBBB/BbByyyyyBBB/BbByBBByBBB/BbBBBBBBBBB/BbBBBBBBBBB/wwwwwwwwwww/BBBBBBBBBBB';
const bills =
  'DDDDDDDDDDDD/DSSSSSSSSSSD/DSyDDDDDDySD/DSSSSSSSSSSD/DkkkkkkkkkkD/.gggggggggg./.gGggWWggGg./.gggggggggg.';
const keyboard =
  'ssssssssssssssss/sWsWsWsWsWsWsWsS/sssssssssssssssS/sWsWspsWsWsbsWsS/sssssssssssssssS/sWsWWWWWWWWsWssS/SSSSSSSSSSSSSSSS';
const camera =
  '...DDDD...../.DDDDDDDDDy./DDDDDDDDDDDD/ssskbbbkssss/sskbWbbbksss/sskbbbbbksss/sskbbbbbksss/ssskbbbkssss/DDDDDDDDDDDD';
const pin =
  '..rrrrr../.rrrrrrR./rrWWWrrrR/rWWWWWrrR/rWWWWWrrR/rrWWWrrrR/.rrrrrrR./.rrrrrrR./..rrrrR../...rrR.../....R..../....R....';
const lock =
  '...sssss.../..sSSSSSs../..sS...Ss../..sS...Ss../yyyyyyyyyyY/yWyyyyyyyyY/yyyykkkyyyY/yyyyykyyyyY/yyyyykyyyyY/yyyyyyyyyyY/YYYYYYYYYYY';
const dish =
  'ss.........s/.sWs.....sr./.ssWss..s.../..sssWss..../..ssssssss../...sssssssS./.....SSSS.../.....DD...../....DDDD..../..DDDDDDDD..';
const owl =
  'n...n...n...n/nn..nnnnn..nn/nnnnyynyynnnn/nnnyykykyynnn/nnnnyyoyynnnn/.nnnnwowwnnn./..nnwNwNwnn../...nwwwwwn.../....y...y....';
const plane =
  'r............./rr....bbb...../rrwwwwwwwwww../.wwwwbwbwbwww./.sssssssssssssr/....rrrrr...../......rrr.....';
const drone =
  'sssss....sssss/..D........D../..DrrrrrrrrD../..rrrWWrrrrr../..rrrWWrrrrr../...RRRRRRRR.../...D......D.../..nnnnnnnnnn../..nynynynyny../...nnnnnnnn...';
const rocket = '..r../.rrr./.www./.wbw./.www./.www./rwwwr/r.o.r';
const bear =
  '.nn...nn./nnnnnnnnn/nnnnnnnnn/nnknnnknn/nnnwwwnnn/nnnwkwnnn/.nnwwwnn./..nnnnn..';

/** An envelope seen from the front, from further and further above, and flat. */
const envelopes = ['#ff8a6a', '#ffd35c', '#8fe0ff'].map((seal) =>
  [10, 8, 6, 4].map((h) =>
    art(16, h, 8, h >> 1, (p) => {
      const back = h < 6 ? 1 : 0;
      p.rect(back, 0, 16 - back * 2, 1, K);
      p.rect(0, 1, 16, h - 1, K);
      p.rect(1, 1, 14, h - 2, '#fff4dc');
      p.rect(1, h - 2, 14, 1, '#d8c4a4');
      p.rect(1, 1, 14, 1, '#ffffff');
      // The flap comes to a point in the middle, under the seal.
      const deep = (h - 3) * 0.6;
      for (let i = 0; i < 7; i++) {
        const y = 1 + Math.round((i / 6) * deep);
        p.rect(1 + i, y, 1, 1, '#a89a90');
        p.rect(14 - i, y, 1, 1, '#a89a90');
      }
      p.rect(7, 1 + Math.floor(deep), 2, h > 6 ? 2 : 1, seal);
    })
  )
);
/** A letter that got loose: from where, and how it was thrown. */
export interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which one it is. */
  n: number;
}
/** Floats down the way paper does, and ends up flat on the floor. */
export function drawLetter(p: Pen, { x, y, vx, vy, n }: Loose, age: number) {
  if (age < 0) return;
  const floor = PH - 1;
  const speed = 0.72 + hash(n, 2) * 0.3;
  const out = (now: number) => (1 - Math.exp(-0.06 * now)) / 0.06;
  const high = (now: number) => y + vy * out(now) + speed * (now - out(now));
  // When it lands, which is only looked for on its way down.
  let [low, up] = [
    vy < 0 ? Math.max(0, Math.log(1 - vy / speed) / 0.06) : 0,
    999,
  ];
  for (let i = 0; i < 14; i++) {
    const mid = (low + up) / 2;
    if (high(mid) < floor) low = mid;
    else up = mid;
  }
  const now = Math.min(age, up);
  // It slides to one side, tips over, and slides back; less near the floor.
  const free = Math.min(1, now / 40) * Math.min(1, (up - now) / 26);
  const swing = now * 0.062 + hash(n, 3) * 6;
  const at = x + vx * out(now) + Math.sin(swing) * 15 * Math.min(1, now / 40);
  const lift = Math.cos(swing * 2) * 2.5 * free;
  // The faster it slides, the more it shows of its face.
  const face = Math.abs(Math.sin(swing)) * free;
  const frames = envelopes[n % 3];
  if (now >= up) {
    p.rect(at - 7, floor, 14, 1, '#cbb89c');
    return;
  }
  frames[Math.min(3, Math.floor((1 - face) * 3.6))](
    p,
    at,
    high(now) - lift,
    Math.cos(swing) * 0.55 * free
  );
}

// --- How ---------------------------------------------------------------------

/** One puff: `n` things from (x, y), around the angle `a`. */
interface Shot {
  at: number;
  x: number;
  y: number;
  a: number;
  spread: number;
  v: number;
  n: number;
}
/** What the game itself says about where its own things are. */
export type Mark = { x: number; y: number } | undefined;
interface Party {
  bits: readonly string[];
  shots: (mark: Mark) => readonly Shot[];
  props?: (p: Pen, t: number, view: View) => void;
  /** Slow on the way down, where there is hardly any gravity. */
  light?: number;
}

const UP = -Math.PI / 2;
const put = (p: Pen, rows: string, x: number, y: number, turn = 0, sy = 1) => {
  const { g } = p;
  const made = enlarge(rows);
  g.save();
  g.translate(p.snap(x), p.snap(y));
  if (turn) g.rotate(turn);
  // Squashed towards its foot.
  if (sy !== 1) g.scale(2 - sy, sy);
  g.drawImage(made, -Math.round(made.width / 2), -made.height + 1);
  g.restore();
};
/** From 1, right after a shot, down to 0. */
const kick = (t: number, times: readonly number[]) => {
  const last = times.findLast((at) => t >= at);
  return last === undefined ? 0 : Math.max(0, 1 - (t - last) / 14);
};
/** Comes in within `a` ticks, stays, and goes again. */
const stay = (t: number, a: number, b: number) =>
  ease(Math.min(1, t / a)) * (1 - ease(Math.max(0, Math.min(1, (t - b) / 24))));

/** Two of them come up out of the floor and throw. */
const floor = (rows: string, bits: readonly string[]): Party => {
  const high = rows.split('/').length * 2 + 2;
  const [left, right] = [
    [24, 50, 78],
    [34, 62, 90],
  ];
  return {
    bits,
    shots: () =>
      [left, right].flatMap((times, k) =>
        times.map((at) => ({
          at,
          x: k ? 222 : 18,
          y: PH - high,
          a: UP + (k ? -0.3 : 0.3),
          spread: 0.4,
          v: 9.6,
          n: 20,
        }))
      ),
    props(p, t) {
      const u = stay(t, 16, 124);
      if (u <= 0) return;
      inside(p, -40, -60, 320, PH + 60, () => {
        for (const [k, times] of [left, right].entries()) {
          // Ducks a little before it goes off.
          const next = times.find((at) => at > t && at - t < 7);
          const back = kick(t, times);
          const squash = (next ? (7 - next + t) * 0.03 : 0) - back * 0.16;
          put(
            p,
            rows,
            k ? 222 : 18,
            PH + 1 + (1 - u) * high - back * 4,
            Math.sin(back * 9) * back * 0.1,
            1 - squash
          );
        }
      });
    },
  };
};

/** Two are let down from the ceiling and throw from there. */
const ceiling = (rows: string, bits: readonly string[]): Party => {
  const high = rows.split('/').length * 2;
  const times = [
    [28, 54, 82],
    [38, 66, 94],
  ];
  const y = 14;
  return {
    bits,
    shots: () =>
      times.flatMap((own, k) =>
        own.map((at) => ({
          at,
          x: k ? 210 : 30,
          y: y + 4,
          a: k ? Math.PI * 0.74 : Math.PI * 0.26,
          spread: 0.75,
          v: 5.6,
          n: 20,
        }))
      ),
    props(p, t, view) {
      const u = stay(t, 24, 124);
      if (u <= 0) return;
      const top = view.t - high - 6;
      for (const [k, own] of times.entries()) {
        const back = kick(t, own);
        const x = k ? 216 : 24;
        const at = top + (y - top) * u - back * 5;
        const lean = (k ? 0.5 : -0.5) + Math.sin(t / 13 + k) * 0.05;
        for (let c = view.t; c < at - high + 3; c += 4)
          p.rect(x - 1, c, c % 8 ? 2 : 3, 3, c % 8 ? '#8a90a6' : '#5a5468');
        put(p, rows, x, at, lean * u);
      }
    },
  };
};

/** Letters float down everywhere, and nothing throws them. */
const post: Party = {
  bits: [],
  shots: () => [],
  props(p, t) {
    for (let n = 0; n < 54; n++)
      drawLetter(
        p,
        {
          x: -44 + ((n * 0.618) % 1) * 328,
          y: -96 - hash(n, 8) * 20,
          vx: 0,
          vy: 1,
          n,
        },
        t - 8 - n * 2.3
      );
  },
};

const G = 0.3;
/** Three fall down, land with a thud, shake, and burst. */
const fall = (rows: string, bits: readonly string[]): Party => {
  const items = [
    [34, 0],
    [206, 14],
    [120, 30],
  ];
  const from = -70;
  const down = Math.sqrt((2 * (PH - from)) / G);
  const burst = (late: number) => Math.round(late + down + 26);
  return {
    bits,
    shots: () =>
      items.map(([x, late]) => ({
        at: burst(late),
        x,
        y: PH - 8,
        a: UP,
        spread: 1,
        v: 8.6,
        n: 36,
      })),
    props(p, t) {
      for (const [x, late] of items) {
        const age = t - late;
        const left = burst(late) - t;
        if (age < 0) continue;
        if (left > 0) {
          const land = age - down;
          // One small bounce, then it can hardly hold it in.
          const hop =
            land > 0 && land < 14 ? Math.sin((land / 14) * Math.PI) * 5 : 0;
          const y = land < 0 ? from + (G * age * age) / 2 : PH - hop;
          const full = left < 12 ? (12 - left) / 12 : 0;
          put(
            p,
            rows,
            x + Math.sin(t * 2.2) * full * 1.6,
            y + 1,
            land < 0 ? Math.sin(age / 9 + x) * 0.12 : 0,
            land > 0 && land < 4 ? 0.8 : 1 + full * 0.16
          );
        } else if (left > -16)
          for (let i = 0; i < 7; i++)
            p.disc(
              x + Math.cos(i * 0.9) * (4 - left * 1.3),
              PH - 7 + Math.sin(i * 0.9) * (3 - left * 0.7),
              Math.max(0, 5 + left / 3.4),
              i % 2 ? '#fff4dc' : '#ffd35c'
            );
      }
    },
  };
};

/** Rockets, which burst up there. */
const rockets = (bits: readonly string[], light = 1): Party => {
  const list = [
    [40, 14, 0],
    [200, 6, 12],
    [82, -2, 28],
    [164, 12, 42],
    [22, 30, 58],
    [218, 28, 70],
  ];
  const RISE = 30;
  return {
    bits,
    light,
    shots: () =>
      list.map(([x, y, late]) => ({
        at: late + RISE,
        x,
        y,
        a: UP,
        spread: Math.PI,
        v: 4.6,
        n: 22,
      })),
    props(p, t) {
      for (const [x, y, late] of list) {
        const age = t - late;
        if (age < 0) continue;
        if (age < RISE) {
          const at = (n: number) => {
            const u = Math.max(0, n) / RISE;
            return PH + (y - PH) * (1 - (1 - u) ** 2);
          };
          const sway = Math.sin(age / 4) * 1.5;
          for (let i = 2; i < 9; i++)
            if (age > i)
              p.disc(
                x + Math.sin((age - i) / 4) * 1.5,
                at(age - i) + 5,
                2.6 - i * 0.25,
                i < 4 ? '#ffd35c' : i < 6 ? '#ff9a3c' : '#8a90a6'
              );
          put(p, rocket, x + sway, at(age) + 5);
        } else if (age < RISE + 14) {
          // A ring of light that runs out.
          const r = (age - RISE) * 2.6 + 3;
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            p.rect(
              x + Math.cos(a) * r - 1,
              y + Math.sin(a) * r - 1,
              2,
              2,
              i % 2 ? '#ffffff' : '#ffd35c'
            );
          }
        }
      }
    },
  };
};

/** Flies past, twice, and drops things on the way. */
const flyby = (rows: string, bits: readonly string[], trail = false): Party => {
  const [PASS, OUT] = [84, 50];
  const passes = [
    [0, 1, 2],
    [66, -1, 20],
  ];
  const where = (age: number, way: number) =>
    120 - way * (120 + OUT) + way * (age / PASS) * (240 + OUT * 2);
  return {
    bits,
    shots: () =>
      passes.flatMap(([late, way, y]) =>
        Array.from({ length: 9 }, (_, i) => ({
          at: late + 14 + i * 7,
          x: where(14 + i * 7, way),
          y: y + 6,
          a: Math.PI / 2 - way * 0.5,
          spread: 0.7,
          v: 2,
          n: 11,
        }))
      ),
    props(p, t) {
      const { g } = p;
      for (const [late, way, y] of passes) {
        const age = t - late;
        if (age < 0 || age > PASS + 40) continue;
        if (trail)
          for (let i = 2; i < 40; i++) {
            const at = age - i;
            if (at < 0 || at > PASS) continue;
            const c = ['#ff9ac4', '#ffd35c', '#7ad3e8'];
            for (const [k, color] of c.entries())
              p.disc(
                where(at, way) - way * 8,
                y - 4 + k * 3 + Math.sin(at / 6) * 2,
                Math.max(0, 2.2 - i / 20),
                color
              );
          }
        if (age > PASS) continue;
        g.save();
        g.translate(p.snap(where(age, way)), p.snap(y + Math.sin(age / 6) * 2));
        g.scale(way, trail ? 1 : 1 + Math.sin(age * 0.6) * 0.09);
        put(p, rows, 0, 4, trail ? 0 : -0.08);
        g.restore();
      }
    },
  };
};

/** Balloons go up, and pop one after the other. */
const balloons = (rows: string, bits: readonly string[]): Party => {
  const list = [
    [26, 0, 24],
    [214, 8, 34],
    [66, 20, 8],
    [176, 30, 12],
    [120, 42, -4],
  ];
  const RISE = 58;
  const colors = ['#e2574a', '#7ad3e8', '#ffd35c', '#8fe06a', '#ff9ac4'];
  return {
    bits,
    shots: () =>
      list.map(([x, late, y]) => ({
        at: late + RISE,
        x,
        y,
        a: UP,
        spread: Math.PI,
        v: 4.4,
        n: 22,
      })),
    props(p, t) {
      for (const [i, [x, late, y]] of list.entries()) {
        const age = t - late;
        if (age < 0 || age > RISE + 40) continue;
        const u = Math.min(1, age / RISE);
        const at = PH + 16 + (y - PH - 16) * ease(u);
        const sway = Math.sin(age / 11 + i) * 4;
        // What hangs on it falls down again.
        const drop = Math.max(0, age - RISE);
        inside(p, -40, -80, 320, PH + 80, () => {
          if (u < 1) {
            p.line(x + sway, at + 9, x + sway * 0.6, at + 19, '#fff4dc', 1);
            const r = 8 + (age > RISE - 6 ? (age - RISE + 6) * 0.3 : 0);
            p.ellipse(x + sway, at, r + 1, r + 2, K);
            p.ellipse(x + sway, at, r, r + 1, colors[i]);
            p.rect(x + sway - 1, at + r + 1, 3, 2, colors[i]);
            p.rect(x + sway - 4, at - 5, 2, 3, '#ffffff');
          }
          put(
            p,
            rows,
            x + sway * 0.6,
            at + 38 + drop * drop * 0.14,
            Math.sin(age / 9) * 0.1 + drop * 0.05
          );
        });
      }
    },
  };
};

/** When the paint cannon goes off, and how it stands by then. */
export const SALVOS = [34, 58, 82, 106] as const;
export const salvoAngle = (t: number) => 1.2 + Math.sin(t / 15) * 0.28;

const parties: Record<string, Party> = {
  'Be the judge': fall(stamp, [check, star]),
  'Pick and pack': fall(crate, [bag, tagPink, tagGold]),
  'Connect everyone': post,
  'Who broke the build?': floor(server, [check]),
  'World height': rockets([grass, stone]),
  'Plan the week': floor(books, [cap]),
  'Crunch time': {
    bits: [basketball],
    // Back out of the hoop, as if they had all been in there.
    shots: (mark) =>
      [22, 40, 58, 76, 94].map((at, i) => ({
        at,
        x: mark?.x ?? 180,
        y: (mark?.y ?? 82) - 2,
        a: UP - 0.35 + (i % 2) * 0.2,
        spread: 0.55,
        v: 7.6,
        n: 20,
      })),
  },
  'Dead code': flyby(owl, [feather, one, zero]),
  'Strictly typed': ceiling(hopper, [tag, tagPink, tagGold]),
  'Paint it': {
    bits: [],
    shots: (mark) =>
      SALVOS.map((at) => ({
        at,
        x: (mark?.x ?? 28) + Math.cos(salvoAngle(at)) * 32,
        y: (mark?.y ?? 109) - Math.sin(salvoAngle(at)) * 32,
        a: -salvoAngle(at) + 0.1,
        spread: 0.5,
        v: 10.4,
        n: 44,
      })),
  },
  'What was in it?': floor(pan, [tomato, cheese, egg, shrimp]),
  'Accept: anything': floor(gearbox, [gear]),
  'Jukebox hero': floor(speaker, [note, notePink]),
  'Frustum flight': flyby(plane, [star], true),
  'Proof of work': floor(cart, [coin]),
  'Perfect match': floor(pot, [heart, bubble]),
  'Lunch rush': flyby(drone, [apple, carrot, loaf]),
  'It is watching': floor(beast, [eye]),
  Touchdown: rockets([star], 0.35),
  'Play it back': ceiling(bell, [note, sticky]),
  'Falling floor': fall(chest, [gem, coin]),
  'Claim the name': fall(book, [letterA, letterB, letterC]),
  'Down to one': balloons(bear, [heart]),
  'Buy low, sell high': ceiling(bills, [bill, candle]),
  'Load balancer': floor(server, [shield]),
  'Fix it together': floor(keyboard, [cap1, cap2]),
  'Peer to peer': balloons(chat, [chat, chatPink]),
  'Snap the dish': ceiling(camera, [photo]),
  'Getting warmer': fall(pin, [smallPin, star]),
  'Hands off my data': fall(lock, [key, shield]),
  'Stay tuned': floor(dish, [wave, note]),
};
/** Whether something goes off in this very tick, for the noise. */
export const bangs = (title: string, t: number) =>
  !!parties[title]?.shots(undefined).some(({ at }) => at === t);

const papers = ['#ffd35c', '#8fe06a', '#7ad3e8', '#ff9ac4', '#fff4dc'];
/** The same on the floor. */
const shades = ['#a87c3a', '#5a8e50', '#4f8898', '#a0607c', '#a89a8c'];
/** What has a body, so that it does not just show its edge on the floor. */
const thick = new Set([
  bag,
  grass,
  stone,
  basketball,
  tomato,
  egg,
  apple,
  carrot,
  loaf,
  eye,
  gem,
]);
/** What is seen of something flat that lies on the floor: a line. */
const edges = new Map<string, string>();
const edgeOf = (rows: string) => {
  let color = edges.get(rows);
  if (color) return color;
  // In the shade of its most frequent colour.
  const count = new Map<string, number>();
  for (const c of rows)
    if (/[a-z]/.test(c) && c !== 'k') count.set(c, (count.get(c) ?? 0) + 1);
  const [[most]] = [...count].toSorted((a, b) => b[1] - a[1]);
  const dark = most.toUpperCase() as keyof typeof inks;
  color = most === 'w' ? '#cbb89c' : (inks[dark] ?? K);
  edges.set(rows, color);
  return color;
};
/** How fast the air slows it down. */
const DRAG = 0.075;

export function drawParty(
  p: Pen,
  title: string,
  t: number,
  view: View,
  mark: Mark
) {
  const party = parties[title];
  if (!party) return;
  const { g } = p;
  const { bits, light = 1 } = party;
  party.props?.(p, t, view);
  for (const [k, shot] of party.shots(mark).entries()) {
    const age = t - shot.at;
    if (age < 0) continue;
    if (age < 5 && shot.v > 3)
      p.disc(shot.x, shot.y, 9 - age * 1.7, age < 2 ? '#ffffff' : '#ffe9a0');
    // Thrown out, slowed down by the air, and then only falling.
    const out = (1 - Math.exp(-DRAG * age)) / DRAG;
    for (let i = 0; i < shot.n; i++) {
      const a = shot.a + (hash(i, k, 1) - 0.5) * 2 * shot.spread;
      const v = shot.v * (0.45 + hash(i, k, 2) * 0.75);
      const bit = bits[i % (bits.length || 1)];
      // Things with a body are few, so that they do not end up in a heap.
      const solid = thick.has(bit);
      const thing = bits.length > 0 && (solid ? i % 9 < 1 : i % 5 < 3);
      const heavy = (thing ? 1.7 : 1) + hash(i, k, 3) * 0.7;
      const rest = PH - 1;
      const y =
        shot.y + Math.sin(a) * v * out + heavy * light * (age - out * 0.98);
      const lies = y >= rest;
      const sway = lies
        ? 0
        : Math.sin(age / 12 + i) * 5 * (1 - 1 / (1 + age / 20));
      const x = shot.x + Math.cos(a) * v * out + sway;
      if (x < view.l - 6 || x > view.r + 6) continue;
      // It tips over right before it lands, and then lies on the floor, which
      // is seen from the side.
      const air = lies ? 0 : Math.min(1, (rest - y) / 9);
      if (!thing) {
        const c = (i + k) % papers.length;
        if (lies) p.rect(x, rest, 3, 1, shades[c]);
        else {
          const flat = Math.abs(Math.cos(age / 7 + i)) * air;
          p.rect(x, y, 5, 1 + flat * 4, papers[c]);
        }
        continue;
      }
      const picture = sprite(bit);
      if (lies && !solid) {
        p.rect(
          x - picture.width / 2 + 1,
          rest,
          picture.width - 2,
          1,
          edgeOf(bit)
        );
        continue;
      }
      g.save();
      const half = Math.round(picture.height / 2);
      g.translate(p.snap(x), p.snap(solid ? Math.min(y, PH - half + 1) : y));
      g.rotate(
        (Math.sin(age / 10 + i * 2) * 0.6 + (hash(i, k, 5) - 0.5)) * air
      );
      if (!solid) g.scale(1, 0.2 + 0.8 * air);
      g.drawImage(picture, -Math.round(picture.width / 2), -half);
      g.restore();
    }
  }
}
