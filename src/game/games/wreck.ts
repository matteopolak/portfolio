/*
 * What happens to a whole picture at once: a machine that takes itself apart
 * and comes back as a game, and all the ways in which a lost game breaks down.
 * The picture is painted aside first and then used piece by piece.
 */
import { drawFeast } from './feast.ts';
import { art, ease, K } from '../engine/parts.ts';
import { context, hash, makeCanvas, noise, type Pen } from '../engine/pix.ts';

/** What a sheet shows of the space that its pieces are put into. */
export interface Box {
  l: number;
  t: number;
  w: number;
  h: number;
}
export interface Sheet extends Box {
  g: CanvasRenderingContext2D;
  /** Its pixels for one of the art. */
  by: number;
  /** The tick it was painted at. */
  at: number;
  /** Whether it stays like that. */
  still?: boolean;
  /** Which of its squares of `CELL` have anything on them, once it is still. */
  full?: { across: number; dots: Uint8ClampedArray };
}
const CELL = 4;
const sheets = new Map<string, Sheet>();
/** More than that nobody sees in something that falls to pieces. */
const FINEST = 3;
/**
 * It is in pieces that move themselves, so what is on them can be painted
 * less often: that is most of the work. Each layer has its turn at another
 * tick.
 */
const EVERY = 3;
const turns: Record<string, number> = { before: 1, after: 2 };

function sheetFor(pen: Pen, name: string, box: Box, finest = FINEST) {
  const by = Math.min(finest, pen.fine);
  const [width, height] = [Math.ceil(box.w * by), Math.ceil(box.h * by)];
  let sheet = sheets.get(name);
  if (
    !sheet ||
    sheet.g.canvas.width !== width ||
    sheet.g.canvas.height !== height
  ) {
    sheet = { ...box, by, at: -9, g: context(makeCanvas(width, height)) };
    sheets.set(name, sheet);
  }
  return Object.assign(sheet, box, { by });
}

/**
 * Paints what `draw` does on a sheet of its own, which shows `box`. `tick`
 * counts up, by one from call to call as long as it is the same thing. While
 * it is `still` it is not painted again.
 */
export function aside(
  pen: Pen,
  name: string,
  box: Box,
  tick: number,
  draw: () => void,
  { still = false, finest = FINEST } = {}
): Sheet {
  const sheet = sheetFor(pen, name, box, finest);
  const age = tick - sheet.at;
  if (still ? sheet.still : age >= 0 && age < EVERY) return sheet;
  sheet.still = still;
  sheet.full = undefined;
  // For the first time, so it has to wait for its turn from now on.
  const fresh = age < 0 || age > EVERY;
  sheet.at = fresh
    ? tick - ((((tick - (turns[name] ?? 0)) % EVERY) + EVERY) % EVERY)
    : tick;
  const { g, by } = sheet;
  const { g: main, fine } = pen;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.setTransform(by, 0, 0, by, -box.l * by, -box.t * by);
  pen.g = g;
  pen.fine = by;
  draw();
  pen.g = main;
  pen.fine = fine;
  return sheet;
}
/** For when nothing breaks any more. The sheets are kept for the next time. */
export const tidy = () => {
  for (const sheet of sheets.values()) sheet.still = false;
  // Those of the drill are many.
  for (const name of sheets.keys())
    if (name.startsWith('game ')) sheets.delete(name);
};

/** Finds out where there is nothing on a sheet that stays as it is. */
function filled(sheet: Sheet) {
  if (!sheet.still) return;
  if (!sheet.full) {
    const across = Math.ceil(sheet.w / CELL);
    const down = Math.ceil(sheet.h / CELL);
    // In ordinary memory, as it is read.
    const small = context(makeCanvas(across, down), true);
    small.imageSmoothingEnabled = true;
    small.imageSmoothingQuality = 'high';
    const size = CELL * sheet.by;
    small.drawImage(
      sheet.g.canvas,
      0,
      0,
      across * size,
      down * size,
      0,
      0,
      across,
      down
    );
    const { data } = small.getImageData(0, 0, across, down);
    sheet.full = { across, dots: data };
  }
  return sheet.full;
}

/** Puts pieces of a sheet elsewhere; all in the space that `p` is in. */
function cutter({ g }: Pen, sheet: Sheet) {
  const { by, l, t } = sheet;
  const full = filled(sheet);
  const empty = (x: number, y: number, w: number, h: number) => {
    if (!full) return false;
    const { across, dots } = full;
    const right = Math.min(across, Math.ceil((x + w - l) / CELL));
    for (let j = Math.floor((y - t) / CELL); j < (y + h - t) / CELL; j++)
      for (let i = Math.floor((x - l) / CELL); i < right; i++)
        if (dots[(j * across + i) * 4 + 3]) return false;
    return true;
  };
  /** The piece at (x, y) with its middle moved to (cx, cy), turned. */
  return (
    x: number,
    y: number,
    w: number,
    h: number,
    cx = x + w / 2,
    cy = y + h / 2,
    turn = 0
  ) => {
    const sx = Math.round(by * (x - l));
    const sy = Math.round(by * (y - t));
    const sw = Math.round(by * (x + w - l)) - sx;
    const sh = Math.round(by * (y + h - t)) - sy;
    if (sw <= 0 || sh <= 0 || empty(x, y, w, h)) return;
    const { canvas } = sheet.g;
    if (!turn) {
      g.drawImage(
        canvas,
        sx,
        sy,
        sw,
        sh,
        sx / by + l + cx - x - w / 2,
        sy / by + t + cy - y - h / 2,
        sw / by,
        sh / by
      );
      return;
    }
    g.save();
    g.translate(cx, cy);
    g.rotate(turn);
    g.drawImage(canvas, sx, sy, sw, sh, -w / 2, -h / 2, sw / by, sh / by);
    g.restore();
  };
}

/** How a game breaks down. */
type Way =
  | 'blast'
  | 'crumble'
  | 'swallow'
  /** The one who lives there eats it. */
  | 'feast'
  | 'melt'
  | 'glitch'
  | 'short'
  | 'jam'
  | 'flood'
  /** For chambers, whose walls stay. */
  | 'rocks'
  | 'dark';
/** Every game has an end of its own; the third is what it leaks. */
const ends: Readonly<Record<string, readonly [Way, string, string?]>> = {
  'Be the judge': ['short', 'the judge blew a fuse'],
  'Pick and pack': ['jam', 'the crane is out of order'],
  'Connect everyone': ['flood', 'a pipe burst', '#3aa0c0'],
  'Who broke the build?': ['glitch', 'the logs got away'],
  'World height': ['rocks', 'the tower came down'],
  'Plan the week': ['crumble', 'the week fell apart'],
  'Crunch time': ['blast', 'the backboard shattered'],
  'Dead code': ['blast', 'the compiler overheated'],
  'Strictly typed': ['jam', 'something got through'],
  'Paint it': ['melt', 'the paint ran'],
  'What was in it?': ['blast', 'the kitchen blew up'],
  'Accept: anything': ['jam', 'the wheel came loose'],
  'Jukebox hero': ['short', 'the jukebox blew a tube'],
  'Frustum flight': ['glitch', 'the signal is gone'],
  'Proof of work': ['rocks', 'the mine caved in'],
  'Perfect match': ['flood', 'it boiled over', '#e07a9a'],
  'Lunch rush': ['dark', 'lunch is over'],
  'It is watching': ['feast', 'it ate all of it'],
  Touchdown: ['dark', 'lost contact'],
  'Play it back': ['crumble', 'the notes fell off'],
  'Falling floor': ['glitch', 'disconnected'],
  'Claim the name': ['crumble', 'the letters fell out'],
  'Down to one': ['rocks', 'the temple came down'],
  'Buy low, sell high': ['melt', 'the market melted down'],
  'Load balancer': ['blast', 'the servers went down'],
  'Fix it together': ['glitch', 'too many typos'],
  'Peer to peer': ['dark', 'nobody hears anybody'],
  'Snap the dish': ['jam', 'the camera came apart'],
  'Getting warmer': ['swallow', 'completely lost'],
  'Hands off my data': ['glitch', 'they got in'],
  'Stay tuned': ['dark', 'only noise is left'],
};
const endOf = (title: string) =>
  ends[title] ?? (['blast', 'it broke'] as const);
export const lossOf = (title: string) => endOf(title)[1];
/** When nothing is left to stand on, for games that go to pieces. */
const gone: Partial<Record<Way, number>> = {
  blast: 16,
  crumble: 26,
  swallow: 40,
  glitch: 50,
  melt: 46,
};
/** How far he has fallen by then. */
export const fallOf = (title: string, t: number) =>
  0.13 * Math.max(0, t - (gone[endOf(title)[0]] ?? Infinity)) ** 2;
/** When whatever he stood on breaks, if it does. */
export const breaks = (title: string) => gone[endOf(title)[0]];
/** Whether it still stands, only broken. */
export const stands = (title: string) => endOf(title)[0] === 'jam';

/** From when on it does not matter what still moves on the pieces. */
export const stiff = (title: string, t: number) => {
  const [way] = endOf(title);
  return way !== 'glitch' && t >= (gone[way] ?? Infinity);
};

/** All of it has come to rest by then. */
export const WRECKED = 96;
const FLOOR = 140;

/** Where something thrown from (x, y) is after `t` ticks; bounces twice. */
function tumble(
  x: number,
  y: number,
  vx: number,
  vy: number,
  t: number,
  floor: number
) {
  let turn = 0;
  let spin = vx * 0.07 + (hash(x, y, 4) - 0.5) * 0.25;
  for (let i = 0; i < t; i++) {
    vy += 0.24;
    x += vx;
    y += vy;
    turn += spin;
    if (y < floor) continue;
    y = floor;
    vy = vy > 1.3 ? vy * -0.34 : 0;
    vx *= 0.6;
    spin *= vy ? 0.6 : 0.3;
    if (!vy && Math.abs(vx) < 0.01) break;
  }
  return [x, y, turn] as const;
}

/** Where pieces end up; what flies further is drawn on its own. */
const PILE = { l: -130, t: 108, w: 500, h: 48 };
/**
 * All of a sheet in squares, each where `place` says. Once they are at rest
 * they are painted together, and only once.
 */
function pieces(
  p: Pen,
  sheet: Sheet,
  size: number,
  resting: boolean,
  place: (x: number, y: number) => readonly [number, number, number]
) {
  const each = (shown: (x: number) => boolean) => {
    const cut = cutter(p, sheet);
    for (let y = -76; y < FLOOR; y += size)
      for (let x = -24; x < 264; x += size) {
        const to = place(x, y);
        if (shown(to[0])) cut(x, y, size, size, ...to);
      }
  };
  if (!resting) {
    const pile = sheets.get('pile');
    if (pile) pile.still = false;
    each(() => true);
    return;
  }
  const near = (x: number) => x > PILE.l + size && x < PILE.l + PILE.w - size;
  const pile = aside(p, 'pile', PILE, 0, () => each(near), {
    still: true,
    finest: Infinity,
  });
  p.g.drawImage(pile.g.canvas, PILE.l, PILE.t, PILE.w, PILE.h);
  each((x) => !near(x));
}

const puff = (p: Pen, x: number, y: number, age: number, seed: number) => {
  if (age <= 0 || age >= 1) return;
  p.g.globalAlpha = Math.min(1, (1 - age) * 1.4) * 0.8;
  const r = 3 + age * 8 + hash(seed, 1) * 3;
  p.disc(x, y, r, '#3a3440');
  p.disc(x - r * 0.2, y - r * 0.2, r * 0.7, '#6a6470');
  p.disc(x - r * 0.35, y - r * 0.35, r * 0.35, '#a8a2ac');
  p.g.globalAlpha = 1;
};
const smoke = (p: Pen, x: number, y: number, t: number, from: number) => {
  for (let i = 0; i < 5; i++) {
    const age = (t - from - i * 9) / 45;
    if (age > 0)
      puff(
        p,
        x + Math.sin(age * 5 + i * 2) * 5,
        y - ease(age) * 38,
        age % 1.0001,
        i + x
      );
  }
};
const arc = (
  p: Pen,
  [ax, ay]: readonly [number, number],
  [bx, by]: readonly [number, number],
  seed: number
) => {
  let [x, y] = [ax, ay];
  for (let i = 1; i <= 7; i++) {
    const v = i / 7;
    const off = i < 7 ? (hash(seed, i) - 0.5) * 22 : 0;
    const [nx, ny] = [ax + (bx - ax) * v + off, ay + (by - ay) * v + off * 0.7];
    p.line(x, y, nx, ny, '#5ab8ff', 3);
    p.line(x, y, nx, ny, '#f4fdff');
    [x, y] = [nx, ny];
  }
};
const spring = (
  p: Pen,
  x: number,
  y: number,
  a: number,
  long: number,
  end: ReturnType<typeof art>,
  turn: number
) => {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  let [px, py] = [x, y];
  const n = 10;
  for (let i = 1; i <= n; i++) {
    const side = i === n ? 0 : i % 2 ? 4 : -4;
    const [nx, ny] = [
      x + dx * ((long * i) / n) - dy * side,
      y + dy * ((long * i) / n) + dx * side,
    ];
    p.line(px, py, nx, ny, K, 3);
    p.line(px, py, nx, ny, i % 2 ? '#d7dbe6' : '#8d93a6');
    [px, py] = [nx, ny];
  }
  end(p, px, py, turn);
};
const cogs = (
  [
    ['#c8862c', '#ffd35c'],
    ['#5a6078', '#d7dbe6'],
    ['#8a4a34', '#e08a5a'],
  ] as const
).map(([mid, light]) =>
  art(19, 19, 9.5, 9.5, (p) => {
    for (const [r, c] of [
      [9, K],
      [8, mid],
    ] as const)
      for (let y = -9; y < 10; y++)
        for (let x = -9; x < 10; x++) {
          const far = Math.hypot(x, y);
          const tooth = Math.cos(Math.atan2(y, x) * 8) > 0;
          if (far < (tooth ? r + 0.5 : r - 2)) p.rect(x + 9, y + 9, 1, 1, c);
        }
    p.disc(9.5, 9.5, 5, light);
    p.disc(9.5, 9.5, 4, mid);
    p.disc(9.5, 9.5, 2, K);
  })
);
const boulders = new Map<string, ReturnType<typeof art>[]>();
const bouldersOf = (tones: readonly string[]) => {
  let made = boulders.get(tones[2]);
  if (!made)
    boulders.set(
      tones[2],
      (made = [9, 13, 18].map((r) =>
        art(r * 2 + 4, r * 2 + 4, r + 2, r + 2, (p) => {
          for (let y = -r - 1; y <= r + 1; y++)
            for (let x = -r - 1; x <= r + 1; x++) {
              const edge = r * (0.74 + noise(Math.atan2(y, x) * 1.4, r) * 0.24);
              const far = Math.hypot(x, y);
              if (far > edge + 1) continue;
              const lit = (-x - y * 1.4) / r + noise(x / 3, y / 3, r) * 0.7;
              p.rect(
                x + r + 2,
                y + r + 2,
                1,
                1,
                far > edge ? K : tones[lit > 0.8 ? 3 : lit > -0.4 ? 2 : 1]
              );
            }
        })
      ))
    );
  return made;
};

/**
 * A lost game, `t` ticks after that, in its own 240 by 140 pixels. `l` and `r`
 * are what can be seen beside them, `tones` the rock around here.
 */
export function drawWreck(
  p: Pen,
  title: string,
  sheet: Sheet,
  t: number,
  {
    l,
    r,
    top,
    bottom = FLOOR,
  }: Record<'l' | 'r' | 'top', number> & {
    bottom?: number;
  },
  tones: readonly string[]
) {
  const { g } = p;
  const [way, , tint = '#3aa0c0'] = endOf(title);
  const cut = cutter(p, sheet);
  const whole = (dx = 0, dy = 0) =>
    cut(l, top, r - l, bottom - top, (l + r) / 2 + dx, (bottom + top) / 2 + dy);
  const shiver = (power: number) => Math.sin(t * 2.7) * power;
  const [mx, my] = [120, 74];
  g.save();
  // Nothing is behind a game that fills the screen.
  if (bottom !== FLOOR) p.rect(l, top, r - l, bottom - top, '#0a070e');

  if (way === 'blast') {
    const FUSE = 16;
    if (t < FUSE) {
      whole(shiver((t / FUSE) * 3), 0);
      for (let i = 0; i < 6; i++) {
        const s = (t - i * 2) * 0.7;
        if (s > 0) {
          const [x, y] = [40 + hash(i, 1) * 160, 30 + hash(i, 2) * 90];
          p.disc(x, y, s, '#f07f2e');
          p.disc(x, y, s * 0.6, '#fff0a0');
        }
      }
    } else {
      const since = t - FUSE;
      pieces(p, sheet, 12, since >= WRECKED, (x, y) => {
        const [dx, dy] = [x + 6 - mx, y + 6 - my];
        const far = Math.hypot(dx, dy) + 14;
        const push = (3 + hash(x, y) * 4) * (40 / (far * 0.5 + 24));
        return tumble(
          x + 6,
          y + 6,
          (dx / far) * push,
          (dy / far) * push - 2.4,
          Math.min(WRECKED, since),
          FLOOR - 4 - hash(x, y, 3) * 9
        );
      });
      if (since < 26) {
        const v = since / 26;
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          const far = 20 + ease(v) * 110;
          p.disc(
            mx + Math.cos(a) * far,
            my + Math.sin(a) * far * 0.7,
            (1 - v) * 7,
            i % 3 ? '#f07f2e' : '#ffd35c'
          );
        }
        p.disc(mx, my, 46 * (1 - v) ** 0.6, '#f07f2e');
        p.disc(mx, my, 34 * (1 - v), '#ffd35c');
        p.disc(mx, my, 22 * (1 - v), '#fffbe0');
      }
      for (let i = 0; i < 9; i++)
        smoke(p, 24 + i * 24, 122 - hash(i, 6) * 26, since, 8 + (i % 4) * 7);
    }
  } else if (way === 'crumble') {
    pieces(p, sheet, 14, t >= WRECKED + 50, (x, y) => {
      // The bottom goes first, or the top would fall through it.
      const wait = 6 + (FLOOR - y) * 0.13 + hash(x, y) * 16;
      const age = Math.max(0, t - wait);
      return tumble(
        x + 7 + (age ? 0 : shiver(Math.min(1.2, t / 10))),
        y + 7,
        (hash(x, y, 1) - 0.5) * 1.6,
        0,
        age,
        FLOOR - 5 - hash(x, y, 3) * 11
      );
    });
    for (let i = 0; i < 12; i++)
      puff(p, i * 22, 134 - hash(i, 3) * 8, (t - 26 - (i % 5) * 7) / 34, i);
  } else if (way === 'feast') drawFeast(p, whole, t);
  else if (way === 'swallow') {
    for (let y = -76; y < FLOOR; y += 14)
      for (let x = -24; x < 264; x += 14) {
        const [dx, dy] = [x + 7 - mx, y + 7 - my];
        const far = Math.hypot(dx, dy);
        const v = Math.min(1, Math.max(0, (t - 6 - far * 0.17) / 34));
        if (v === 1) continue;
        const a = Math.atan2(dy, dx) + v * v * 5;
        const near = far * (1 - v ** 1.6);
        cut(
          x,
          y,
          14,
          14,
          mx + Math.cos(a) * near,
          my + Math.sin(a) * near,
          v * v * 6
        );
      }
    // The hole it goes into, which shuts at the end.
    const open = Math.min(1, t / 12) * Math.min(1, Math.max(0, (90 - t) / 12));
    p.disc(mx, my, 19 * open, '#6a4a8a');
    p.disc(mx, my, 16 * open, '#2a1c40');
    p.disc(mx, my, 12 * open, '#0a070e');
  } else if (way === 'melt') {
    const high = bottom - top;
    g.beginPath();
    g.rect(l, top, r - l, high);
    g.clip();
    for (let x = l; x < r; x += 4) {
      const pace = 0.6 + noise(x / 15, 3) * 0.3 + hash(x, 1) * 0.35;
      const down = Math.max(0, t - 4 - hash(x, 2) * 12) ** 1.55 * 0.17 * pace;
      if (down > high) continue;
      cut(x, top, 4, high, x + 2, (top + bottom) / 2 + down);
    }
    // What has run down lies there, in the colours it had.
    const lies = ease(Math.max(0, (t - 26) / 50));
    if (lies > 0)
      for (let x = l; x < r; x += 4) {
        const pile =
          lies * (7 + noise(x / 22, 7) * 6) * Math.min(1, (x - l + 4) / 24);
        for (let k = 0; k < pile; k += 2)
          cut(
            x,
            30 + ((((x * 7 + k * 5) % 90) + 90) % 90),
            4,
            2,
            x + 2,
            bottom - k - 1
          );
      }
  } else if (way === 'glitch') {
    const off = Math.max(0, (t - 46) / 12);
    if (off < 1) {
      // Lines slip, more and more, until the tube goes dark.
      const bad = Math.min(1, t / 30);
      const beat = Math.floor(t / 3);
      const squash = 1 - ease(off);
      const mid = (bottom + top) / 2;
      g.save();
      g.translate(0, mid);
      g.scale(1, Math.max(0.012, squash));
      g.translate(0, -mid);
      for (let y = top; y < bottom; y += 6) {
        const slip =
          hash(y, beat) < bad * 0.7 ? (hash(y, beat, 2) - 0.5) * 60 * bad : 0;
        cut(l, y, r - l, 6, (l + r) / 2 + Math.round(slip), y + 3);
      }
      for (let i = 0; i < bad * 16; i++)
        p.rect(
          l + hash(i, beat, 5) * (r - l),
          top + hash(i, beat, 6) * (bottom - top),
          10 + hash(i, beat, 7) * 34,
          4,
          ['#ff4a9a', '#4affd8', '#ffe04a', '#17111f'][i % 4]
        );
      g.restore();
      if (off > 0.4) p.rect(l, mid - 1, r - l, 2, '#e8fff8');
    } else {
      const long = Math.max(0, 1 - (t - 58) / 16) * ((r - l) / 2);
      if (long > 0)
        p.rect((l + r) / 2 - long, (bottom + top) / 2 - 1, long * 2, 2, '#fff');
      for (let i = 0; i < 40; i++) {
        const v = hash(i, Math.floor(t / 4));
        if (v > 0.5)
          p.rect(
            l + hash(i, 3) * (r - l),
            10 + hash(i, 4) * 126,
            2,
            2,
            '#5a5468'
          );
      }
    }
  } else if (way === 'short' || way === 'jam') {
    const calmed = Math.max(0, 1 - t / 60);
    whole(shiver(calmed * 2.5), Math.abs(shiver(calmed)));
    if (way === 'short') {
      // The light goes, comes back, and goes.
      const lit = t < 50 && hash(Math.floor(t / 4), 8) > t / 60;
      if (!lit) shade(p, sheet, 0.62);
      const spots = [
        [38, 34],
        [198, 28],
        [120, 70],
        [62, 112],
        [186, 108],
      ] as const;
      if (t < 64 && t % 7 < 4) {
        const n = Math.floor(t / 7);
        arc(p, spots[n % 5], spots[(n * 3 + 1) % 5], n * 5 + (t % 4));
        arc(p, spots[(n + 2) % 5], spots[(n + 3) % 5], n * 9 + (t % 4));
      }
      for (const [i, [x, y]] of spots.entries()) smoke(p, x, y, t, 18 + i * 5);
    } else {
      // Springs jump out of it, and cogs roll off.
      for (const [i, [x, y, a]] of (
        [
          [60, 52, -2.2],
          [176, 40, -0.9],
          [124, 20, -1.6],
          [206, 96, -0.4],
          [34, 100, -2.7],
        ] as const
      ).entries()) {
        const age = t - 6 - i * 5;
        if (age < 0) continue;
        const sway = Math.exp(-age / 22) * Math.cos(age / 2.6);
        spring(
          p,
          x,
          y,
          a + Math.sin(age / 9 + i) * 0.16,
          Math.max(8, 34 - sway * 26),
          cogs[i % 3],
          age * 0.02
        );
      }
      for (let i = 0; i < 9; i++) {
        const age = t - 8 - i * 3;
        if (age > 0)
          cogs[i % 3](
            p,
            ...tumble(
              50 + i * 17,
              50 + hash(i, 2) * 40,
              (hash(i, 3) - 0.5) * 4.4,
              -3 - hash(i, 4) * 2,
              Math.min(WRECKED, age),
              FLOOR - 8
            )
          );
      }
      smoke(p, 90, 60, t, 12);
      smoke(p, 160, 74, t, 22);
    }
  } else if (way === 'flood') {
    whole(shiver(Math.max(0, 1 - t / 30) * 2));
    const high = ease(t / 84) * 46;
    for (const [x, y, side] of [
      [58, 48, -1],
      [150, 66, 1],
      [104, 28, 1],
      [196, 40, -1],
    ] as const)
      for (let i = 0; i < 26; i++) {
        const age = (t * 0.9 + i * 1.7) % 44;
        if (age > t) continue;
        const px = x + side * age * (1.1 + (i % 3) * 0.12);
        const py = y - age * 0.9 + age * age * 0.055;
        if (py > FLOOR - high) continue;
        p.disc(px, py, 2.6, tint);
        p.rect(px - 1, py - 1, 1, 1, '#ffffff');
      }
    for (let x = -34; x < 274; x += 2) {
      // Runs out to both sides rather than stand there like a wall.
      const edge = Math.min(1, (Math.min(x + 34, 274 - x) / 34) ** 0.5);
      const y =
        FLOOR -
        high * edge +
        Math.sin(x / 9 + t / 7) * 1.6 +
        Math.sin(x / 23 - t / 11);
      if (y >= FLOOR) continue;
      g.globalAlpha = 0.72;
      p.rect(x, y, 2, FLOOR - y, tint);
      g.globalAlpha = 1;
      p.rect(x, y, 2, 2, '#f0fbff');
    }
    for (let i = 0; i < 12; i++) {
      const v = (t / 40 + hash(i, 1)) % 1;
      const up = v * (high - 5);
      if (up > 0) p.rect(hash(i, 2) * 240, FLOOR - up, 2, 2, '#f0fbff');
    }
  } else if (way === 'rocks') {
    whole(shiver(Math.max(0, 1 - t / 80) * 3), shiver(Math.max(0, 1 - t / 80)));
    const kinds = bouldersOf(tones);
    for (let i = 0; i < 34; i++) {
      const age = t - 3 - i * 1.7;
      if (age <= 0) continue;
      const n = i % 3;
      const x = l + 10 + hash(i, 1) * (r - l - 20);
      const [cx, cy, turn] = tumble(
        x,
        top - 20,
        (hash(i, 2) - 0.5) * 0.8,
        2,
        Math.min(WRECKED, age),
        FLOOR - 6 - n * 4 - hash(i, 3) * 8
      );
      kinds[n](p, cx, cy, turn);
      if (age > 30) puff(p, cx, 134, (age - 30) / 30, i);
    }
  } else {
    whole();
    // The lamps go one by one.
    const steps = [0, 0.3, 0.1, 0.5, 0.25, 0.7, 0.45, 0.84];
    const now = Math.min(steps.length - 1, Math.floor(t / 6));
    g.globalAlpha = steps[now];
    p.rect(l, top, r - l, bottom - top + 60, '#0a070e');
  }
  g.restore();
}

/** Darkens what is on the sheet, and nothing around it. */
function shade(p: Pen, sheet: Sheet, by: number) {
  const dark = sheetFor(p, 'dark', sheet);
  const { g } = dark;
  const { width, height } = g.canvas;
  if (dark.at !== sheet.at) {
    dark.at = sheet.at;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'copy';
    g.drawImage(sheet.g.canvas, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#0a070e';
    g.fillRect(0, 0, width, height);
  }
  p.g.save();
  p.g.globalAlpha = by;
  p.g.drawImage(
    g.canvas,
    sheet.l,
    sheet.t,
    width / sheet.by,
    height / sheet.by
  );
  p.g.restore();
}

/** Letters that come down one after the other, each with a bounce. */
export function drawFate(
  p: Pen,
  won: boolean,
  line: string,
  x: number,
  floor: number,
  t: number,
  calm: boolean
) {
  const word = won ? 'you win!' : 'you lose';
  const scale = 3;
  const wide = p.width(word, scale);
  const { g } = p;
  let at = x - wide / 2;
  for (const [i, letter] of [...word].entries()) {
    const w = p.width(letter, scale);
    const age = t - i * 4;
    if (age > 0 && letter !== ' ') {
      const u = calm ? 1 : Math.min(1, age / 34);
      const drop =
        u < 0.5
          ? 1 - (u / 0.5) ** 2
          : u < 0.8
            ? Math.sin(((u - 0.5) / 0.3) * Math.PI) * 0.12
            : Math.sin(((u - 0.8) / 0.2) * Math.PI) * 0.03;
      // Winners keep dancing; losers have a letter that hangs.
      const rock = calm
        ? 0
        : won
          ? Math.sin(t / 9 - i * 0.7) * 3 * Math.min(1, age / 60)
          : 0;
      const lean =
        won || calm
          ? 0
          : i === 5
            ? Math.min(0.42, Math.max(0, (age - 40) / 26)) *
              (1 + Math.sin(age / 8) * 0.14)
            : (hash(i, 5) - 0.5) * 0.14;
      g.save();
      g.translate(
        p.snap(at + w / 2),
        p.snap(floor - 14 - drop * (floor + 50) + rock)
      );
      g.rotate(lean);
      const c = won
        ? ['#ffd35c', '#8fe06a', '#7ad3e8', '#ff9ac4'][i % 4]
        : '#e2574a';
      for (const [dx, dy] of [
        [-3, 0],
        [3, 0],
        [0, -3],
        [-3, 3],
        [3, 3],
        [0, 5],
        [-3, 5],
        [3, 5],
      ])
        p.head(letter, dx, dy - 15, K, { align: 'center', scale });
      p.head(letter, 0, -13, won ? '#8a4a1c' : '#5a1828', {
        align: 'center',
        scale,
      });
      p.head(letter, 0, -15, c, { align: 'center', scale });
      g.restore();
    }
    at += w;
  }
  const show = Math.min(1, Math.max(0, (t - 34) / 14));
  if (!show || !line) return;
  const w = p.width(line) + 16;
  g.save();
  g.globalAlpha = show;
  p.round(x - w / 2, floor + 6, w, 15, 5, K);
  p.text(line, x, floor + 8, '#fff4dc', { align: 'center' });
  g.restore();
}
