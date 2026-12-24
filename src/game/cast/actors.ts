/* The drone that follows him, the book he reads, and how he comes apart. */
import type { Doll } from '../art/hero.ts';
import { ease } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import { inks, type Sprites } from '../art/sprites.ts';

export interface Jump {
  t: number;
  to: { x: number; y: number };
  facing: number;
  /** The hero's pixels, from his feet, and when each comes loose. */
  dots: { x: number; y: number; color: string; wait: number; spin: number }[];
  /** The way there: of the view, and from where he stood. */
  path?: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    x: number;
    y: number;
  };
  /** How many ticks it takes, and how many are over. */
  trip: number;
  gone: number;
  /** The game begins: he was not anywhere else. */
  stays?: boolean;
  light?: { x: number; y: number };
  /** How fast the view goes, per tick. */
  vx: number;
  vy: number;
}

export interface Book {
  id?: string;
  t: number;
  way: number;
}

/** Ticks to come apart, and as many to be put together again. */
export const APART = 48;
/** Until the log book is open in his hands. */
export const BOOK = 42;

/** What is seen of a long way at either end; the middle is left out. */
export const NEAR = 620;
/** How long a trip of `far` pixels takes. */
export const tripOf = (far: number) =>
  Math.round(36 + Math.min(far, NEAR * 2) / 26);
/** How much of `far` pixels is behind him, with `u` of the time over. */
export function along(far: number, u: number) {
  if (far <= NEAR * 2) return ease(u);
  const gone = NEAR * (u < 0.5 ? (2 * u) ** 3 : (2 - 2 * u) ** 3);
  return (u < 0.5 ? gone : far - gone) / far;
}

/** On the way, so that nothing at either end takes any notice yet. */
export const away = (jump?: Jump) => !!jump?.path && jump.gone < jump.trip;

/** The drone that carries his light, at (x, y). */
export function drawBot(
  pen: Pen,
  art: Sprites,
  bot: { vx: number; turn: number },
  x: number,
  y: number,
  t: number
) {
  const { g } = pen;
  pen.at(x, y, () => {
    g.rotate(Math.max(-0.35, Math.min(0.35, bot.vx * 0.13)));
    // Two blades on a mast, seen from the side.
    const blade = Math.round(Math.abs(Math.cos(t * 26)) * 6) + 1;
    pen.rect(-1, -9, 2, 4, inks.k);
    pen.rect(-blade - 1, -10, blade * 2 + 2, 3, inks.k);
    pen.rect(-blade, -9, blade * 2, 1, '#d7dbe6');
    pen.rect(-1, -9, 2, 1, '#ffc93d');
    // Turns around like a sprite does, by getting narrow for a moment.
    const wide = Math.max(0.25, Math.abs(bot.turn));
    g.scale(bot.turn < 0 ? -wide : wide, 1);
    const { width, height } = art.bot;
    g.drawImage(art.bot, -width / 2, -height / 2);
    const flame = 1 + (Math.floor(t * 14) % 3);
    pen.rect(-1, 5, 2, flame, '#8fffe0');
  });
}

/** Every pixel of him falls into one point, or comes back out of it. */
export function drawJump(
  pen: Pen,
  jump: Jump,
  me: { x: number; y: number; facing: number },
  doll: Doll,
  x: number,
  y: number,
  { ticks, calm }: { ticks: number; calm: boolean }
) {
  const { g } = pen;
  if (away(jump)) {
    const { light } = jump;
    if (!light) return;
    const beat = Math.sin(ticks / 3);
    pen.disc(light.x - x, light.y - y, 6 + beat, '#8fffe0');
    pen.disc(light.x - x, light.y - y, 4, '#ffffff');
    return;
  }
  const v = jump.t < APART ? jump.t / APART : 2 - jump.t / APART;
  const px = me.x - x;
  const py = me.y - y;
  const core = -11;
  if (calm) {
    g.save();
    g.globalAlpha = 1 - v;
    doll.draw(pen, px, py, { flip: me.facing < 0 });
    g.restore();
  } else
    for (const dot of jump.dots) {
      const u = Math.max(0, Math.min(1, (v - dot.wait) / 0.5));
      const pull = u * u * (3 - 2 * u);
      const flare = Math.sin(u * Math.PI) * 9;
      const angle = Math.atan2(dot.y - core, dot.x) + dot.spin * pull;
      const far = Math.hypot(dot.x, dot.y - core) * (1 - pull) + flare;
      const size = 1 - pull * 0.5;
      pen.rect(
        px + (u ? Math.cos(angle) * far : dot.x),
        py + (u ? core + Math.sin(angle) * far : dot.y),
        size,
        size,
        pull > 0.6 ? '#8fffe0' : dot.color
      );
    }
  const glow = Math.max(0, (v - 0.35) / 0.65);
  if (glow > 0) {
    pen.disc(px, py + core, glow * 5, '#8fffe0');
    pen.disc(px, py + core, glow * 3, '#ffffff');
  }
  // Two rings of light run up and down him.
  for (const way of [0, 1]) {
    const at = (jump.t / 26 + way * 0.5) % 1;
    g.save();
    g.globalAlpha = Math.sin(at * Math.PI) * 0.8;
    pen.rect(px - 9, py - at * 26, 18, 1, '#8fffe0');
    g.restore();
  }
}

/** He holds it up to his own face, so from here it is mostly cover. */
export function drawBook(
  pen: Pen,
  book: Book,
  facing: number,
  px: number,
  py: number
) {
  const { g } = pen;
  const up = ease(book.t / 12);
  const open = ease((book.t - 12) / 12);
  g.save();
  g.translate(px + facing * (2 + 7 * up), py - 7 - 5 * up);
  // Drawn for looking right: the spine is away from him.
  g.scale(facing, 1);
  g.rotate(0.1 + 0.28 * open);
  const lift = Math.round(open * 3);
  const wide = Math.round(open * 2);
  // The far cover, the pages in between, and the cover on this side.
  pen.box(-4 - wide, -5 - lift, 9 + wide, 11, '#562a20', inks.k);
  for (let i = lift; i > 0; i--)
    pen.rect(-3 - wide, -4 - i, 7 + wide, 9, i % 2 ? '#fff4dc' : '#d8c8a8');
  // A page goes over now and then.
  const turn = (book.t - 26) / 12;
  if (turn > 0 && turn < 1) {
    const rise = Math.round(Math.sin(turn * Math.PI) * 3);
    pen.rect(-3 - wide, -4 - lift - rise, 7 + wide, rise, '#ffffff');
  }
  pen.box(-4, -5, 9, 11, '#6e3a2c', inks.k, '#965440', '#562a20');
  pen.rect(-4 - wide, -4, wide + 1, 9, '#fff4dc');
  // The same gem as on the page's book.
  pen.rect(-1, -2, 4, 2, '#5ec26a');
  pen.rect(0, 0, 2, 1, '#2e7d4f');
  pen.rect(-1, -2, 2, 1, '#b8f0b0');
  g.restore();
}
