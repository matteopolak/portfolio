/* The robot in the shop: as small as the hero, and as a finer model. */
import { ramps, type Ramp } from '../engine/mould.ts';
import { Joint, Solid } from '../engine/solid.ts';
import {
  bone,
  flush,
  hang,
  part,
  piece,
  SIDE,
  skull,
  slide,
} from './puppet.ts';
import type { Pen } from '../engine/pix.ts';

const SHELL: Ramp = [
  '#ffffff',
  '#f2f4fa',
  '#c8d0e2',
  '#98a4c0',
  '#69769a',
  '#4a5578',
];
/** The bare metal of rods and joints. */
const ROD: Ramp = [
  '#a2adc8',
  '#7683a4',
  '#56628a',
  '#414c70',
  '#303a5a',
  '#262e4a',
];
const GLASS: Ramp = [
  '#3a4878',
  '#22305a',
  '#16203e',
  '#121a34',
  '#0e1428',
  '#0b1020',
];
const GLOW: Ramp = [
  '#fff',
  '#c8fff2',
  '#7affe0',
  '#7affe0',
  '#2ec4b0',
  '#2ec4b0',
];

/**
 * A screen in a box with bolts for ears, its chin at the joint. The parts are
 * of the teams from `team` on.
 */
function head(s: Solid, chin: Joint, team: number, shut: boolean) {
  s.box(chin.move(0, -3.1, 0), [3.8, 2.6, 3.1], SHELL, team, undefined, -0.4);
  s.box(chin.move(0, -3.2, 2.9), [3.3, 1.9, 0.6], GLASS, team);
  for (const k of [-1, 1]) {
    s.blob(chin.move(k * 4, -3, -0.2), [0.9, 1.4, 1.4], ramps.red, team);
    s.box(
      chin.move(k * 1.5, -3.2, 3.5),
      shut ? [0.9, 0.5, 0.3] : [0.8, 1.1, 0.3],
      GLOW,
      team
    );
  }
  s.box(chin.move(0, -5.3, 0), [4, 0.8, 3.4], ramps.green, team + 1);
  s.blob(chin.move(0, -5.1, 3), [4.7, 0.7, 3], ramps.green, team + 1);
  s.box(chin.move(0, -7, 0), [0.4, 1.6, 0.4], ROD, team);
  s.blob(chin.move(0, -8.9, 0), [1, 1, 1], ramps.red, team);
}

const parts = {
  cap: piece(['.GGGgggg.', 'Ggggggggh'], 4.5, 2),
  peak: piece(['GGggggggghh'], 5.5, 0),
  mast: piece(['rR', 'RR', 'd.', 'D.'], 1, 4),
  trunk: piece(
    [
      'aabbbbc',
      'abbbbbc',
      'abbbbcc',
      'abbbbcc',
      'abbbbcc',
      'bbbbccc',
      'bbbccc.',
    ],
    3.5,
    0
  ),
  neck: piece(['dD', 'dD'], 1, 0),
  apron: piece(['Ggggh', 'Ggggh', 'Gwwgh', 'Gwwgh', 'Ggggh', 'ggghh'], 2.5, 0),
  arm: piece(['ab', 'bc', 'dD', 'dD'], 1, 0.6),
  fore: piece(['dD', 'ab', 'bc', 'bc'], 1, 0.6),
  claw: piece(['yoo', 'o.O'], 1.5, 0.8),
};
const root = new Joint();
/** He is as sharp as the hero, and moves as smoothly. */
function small(p: Pen, x: number, y: number, t: number, turn: number) {
  const { g } = p;
  const view = turn * SIDE;
  const side = Math.sin(view);
  const by = slide(view);
  g.save();
  g.translate(p.snap(x), p.snap(y));
  const body = root.yaw(view * 0.6);
  hang(parts.neck, [side * 0.3, -9, 0], 0);
  hang(parts.trunk, [0, -7.5, 0], 0);
  flush(g);
  // His apron goes around him as he turns.
  g.save();
  g.beginPath();
  g.rect(-3.5, -7.5, 7, 9);
  g.clip();
  g.drawImage(parts.apron().plain, by * 0.6 - 3.5, -7.5);
  g.restore();
  for (const k of [-1, 1]) {
    const sway = Math.sin(t * 1.7 + k) * 0.1;
    const arm = body
      .move(k * 3.9, -6.6, 0)
      .roll(-k * 0.22 + sway * 0.5)
      .pitch(-0.35 + sway);
    const elbow = arm.move(0, 3, 0).pitch(-0.9);
    const palm = elbow.move(0, 3, 0);
    bone(parts.fore, elbow, palm, false);
    bone(parts.arm, arm, elbow, false);
    hang(parts.claw, palm.at, side * 0.8);
    flush(g);
  }
  part(g, [side * 0.6, -9, 0], Math.sin(t * 1.3) * 0.06, () => {
    hang(parts.mast, [0, -7, 0], Math.sin(t * 2.6) * 0.1);
    hang(parts.cap, [0, -6, 0], 0);
    hang(parts.peak, [side * 1.2, -6, 0], 0);
    skull(g, by, t % 3.7 < 0.13 ? 'shut' : 'open');
  });
  g.restore();
}

let sheet: Solid | undefined;
/**
 * The one in the shop, down to his apron, with the counter at (x, y). He looks
 * to the side by `turn`, and can be drawn twice as fine.
 */
export function drawKeeper(
  p: Pen,
  x: number,
  y: number,
  t: number,
  turn: number,
  fine = false
) {
  if (!fine) return small(p, x, y, t, turn);
  const s = (sheet ??= new Solid(60, 64, 2));
  s.clear();
  const body = s.root
    .move(0, 12, 0)
    .pitch(0.12)
    .yaw(turn * 0.5);
  const chest = body.move(0, -4, 0);
  s.box(chest, [3, 4, 2.2], SHELL, 1);
  s.box(chest.move(0, 0.8, 2), [2.4, 3.6, 0.6], ramps.green, 2);
  s.box(
    chest.move(0, 0.4, 2.6),
    [1.4, 1.4, 0.3],
    ramps.cream,
    2,
    undefined,
    0.4
  );
  s.box(chest.move(0, 0.4, 2.9), [0.6, 0.6, 0.2], ramps.green, 2);
  for (const k of [-1, 1]) {
    const arm = chest
      .move(k * 3.8, -2.8, 0)
      .roll(-k * 0.25)
      .pitch(-0.35 + Math.sin(t * 1.7 + k) * 0.1);
    s.blob(arm, [1.2, 1.2, 1.2], SHELL, 3 + k);
    s.box(arm.move(0, 1.8, 0), [0.7, 1.8, 0.7], ROD, 3 + k);
    const fore = arm.move(0, 3.6, 0).pitch(-0.9);
    s.box(fore.move(0, 1.4, 0), [0.8, 1.6, 0.8], SHELL, 3 + k);
    s.blob(fore.move(0, 3.3, 0), [1.2, 1.2, 1.2], ramps.orange, 3 + k);
  }
  s.box(body.move(0, -8.6, 0), [0.9, 1, 0.9], ROD, 1);
  head(
    s,
    body
      .move(0, -9.2, 0)
      .yaw(turn * 0.6)
      .roll(Math.sin(t * 1.3) * 0.06),
    6,
    t % 3.7 < 0.13
  );
  s.draw(p, x, y - 24);
}
