/*
 * Robots made of small pictures that hang from joints. Each moves and turns as
 * finely as the screen can show, while its own pixels stay sharp.
 */
import { K } from '../engine/parts.ts';
import { context, makeSprite } from '../engine/pix.ts';
import type { Joint } from '../engine/solid.ts';

export const paint = {
  // Painted steel from light to dark, and the bare metal of the joints.
  a: '#ffffff',
  b: '#d3daea',
  c: '#9aa6c4',
  d: '#7683a4',
  D: '#414c70',
  k: '#121a34',
  // What glows.
  e: '#7affe0',
  E: '#2ec4b0',
  r: '#ff6a5a',
  R: '#b83a48',
  // Caps and aprons.
  G: '#b4ec6a',
  g: '#62b84c',
  h: '#2f7a48',
  w: '#fff4dc',
  // The hat, the claws and the boots.
  Y: '#fff0a0',
  y: '#ffc53a',
  o: '#f08a34',
  O: '#b4552a',
};

/** A part that hangs from a joint, `ox` and `oy` pixels into it. */
interface Piece {
  w: number;
  h: number;
  ox: number;
  oy: number;
  /** With a line around it, without, and in the shade of the body; all of them
   * have a pixel of room around. */
  edged: HTMLCanvasElement;
  plain: HTMLCanvasElement;
  shade: HTMLCanvasElement;
}
export function piece(
  rows: readonly string[],
  ox = rows[0].length / 2,
  oy = 0
) {
  let made: Piece | undefined;
  return () => {
    if (made) return made;
    const shade = makeSprite(rows, paint, null);
    const g = context(shade);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(28,30,72,.42)';
    g.fillRect(0, 0, shade.width, shade.height);
    return (made = {
      w: rows[0].length,
      h: rows.length,
      ox,
      oy,
      edged: makeSprite(rows, paint, K),
      plain: makeSprite(rows, paint, null),
      shade,
    });
  };
}
/**
 * What goes around a part, with his front in the middle, and once more behind
 * it. Only as much of it shows as the part is wide.
 */
export function around(rows: readonly string[]) {
  let made: HTMLCanvasElement | undefined;
  return () =>
    (made ??= makeSprite(
      rows.map((row) => row + row),
      paint,
      null
    ));
}
// From one side of his face over the other ear to the back of his head.
const face = (top: string, eyes: string, low: string) =>
  around([
    '....kkkkkkk.........',
    `.rR.${top}.rR..DD..`,
    `.RR.${eyes}.RR..DD..`,
    `....${low}.........`,
    '....................',
  ]);
const looks = {
  open: face('kkekekk', 'kkekekk', 'kkkkkkk'),
  shut: face('kkkkkkk', 'kkekekk', 'kkkkkkk'),
  ouch: face('krkkkrk', 'kkrkrkk', 'krkkkrk'),
};
/** Half of the way around his head and his chest, in pixels. */
const ROUND = 10;
/** How far he turns to the side; the rest of his face stays in sight. */
export const SIDE = 1;
/** How far his face is from the middle of his head when he looks to `view`. */
export function slide(view: number) {
  const far = Math.abs(view);
  const by =
    far < SIDE
      ? (far / SIDE) * 1.6
      : 1.6 + ((far - SIDE) / (Math.PI - SIDE)) * (ROUND - 1.6);
  return Math.sign(view) * by;
}

/** Draws at a joint, turned. */
export function part(
  g: CanvasRenderingContext2D,
  at: Joint['at'],
  turn: number,
  draw: () => void
) {
  g.save();
  g.translate(at[0], at[1]);
  g.rotate(turn);
  draw();
  g.restore();
}

/** What is drawn next, all lines first, so that the parts run together. */
const queue: {
  piece: Piece;
  x: number;
  y: number;
  turn: number;
  long: number;
  dark: boolean;
}[] = [];
let queued = 0;
export function hang(
  make: () => Piece,
  at: Joint['at'],
  turn: number,
  dark = false,
  /** No more of it than this. */
  long = 99
) {
  const next = (queue[queued++] ??= {
    piece: make(),
    x: 0,
    y: 0,
    turn: 0,
    long: 0,
    dark: false,
  });
  next.piece = make();
  [next.x, next.y] = at;
  next.turn = turn;
  next.long = long;
  next.dark = dark;
}
export function flush(g: CanvasRenderingContext2D) {
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < queued; i++) {
      const { piece: it, x, y, turn, long, dark } = queue[i];
      const art = pass ? (dark ? it.shade : it.plain) : it.edged;
      const h = Math.min(it.h, long) + 2;
      const w = it.w + 2;
      g.save();
      g.translate(x, y);
      if (turn) g.rotate(turn);
      g.drawImage(art, 0, 0, w, h, -it.ox - 1, -it.oy - 1, w, h);
      g.restore();
    }
  queued = 0;
}
/** A bone in between two joints: as much of it as can be seen from here. */
export function bone(make: () => Piece, from: Joint, to: Joint, dark: boolean) {
  const dx = to.at[0] - from.at[0];
  const dy = to.at[1] - from.at[1];
  hang(
    make,
    from.at,
    Math.atan2(-dx, dy),
    dark,
    Math.max(1.5, Math.hypot(dx, dy) + 1.2)
  );
}

const box = piece(
  ['aaaabbbbb', 'aabbbbbbc', 'abbbbbbbc', 'abbbbbbcc', '.bbbbccc.'],
  4.5,
  0
);
/**
 * A head with its chin at the origin, after whatever hangs already, like a hat.
 * `by` is how far its face is from the middle, see `slide`.
 */
export function skull(
  g: CanvasRenderingContext2D,
  by: number,
  look: keyof typeof looks
) {
  hang(box, [0, -5, 0], 0);
  flush(g);
  g.drawImage(looks[look](), ROUND * 2 + 4 - by, 1, 9, 5, -4.5, -5, 9, 5);
}
