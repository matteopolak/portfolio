/* What the robot in the hard hat and the one in the shop are made of. */
import { ramps, type Ramp } from '../engine/mould.ts';
import { Solid, type Joint } from '../engine/solid.ts';
import type { Pen } from '../engine/pix.ts';

export const SHELL: Ramp = [
  '#ffffff',
  '#f2f4fa',
  '#c8d0e2',
  '#98a4c0',
  '#69769a',
  '#4a5578',
];
/** The bare metal of rods and joints. */
export const ROD: Ramp = [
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
const lit = (...all: string[]) => all as unknown as Ramp;
export const GLOW = lit('#fff', '#c8fff2', '#7affe0', '#7affe0', '#2ec4b0');
const PAIN = lit('#fff', '#ffb0a0', '#ff6a5a', '#ff6a5a', '#c03040');
for (const ramp of [GLOW, PAIN]) (ramp as unknown as string[]).push(ramp[4]);
const HAT: Ramp = [
  '#fff6c0',
  '#ffdc62',
  '#ffc53a',
  '#e79a2a',
  '#b86e22',
  '#824a20',
];

/**
 * A screen in a box with bolts for ears, its chin at the joint. The parts are
 * of the teams from `team` on.
 */
export function head(
  s: Solid,
  chin: Joint,
  team: number,
  look: 'open' | 'shut' | 'ouch',
  hat: 'hard' | 'shade'
) {
  s.box(chin.move(0, -3.1, 0), [3.8, 2.6, 3.1], SHELL, team, undefined, -0.4);
  s.box(chin.move(0, -3.2, 2.9), [3.3, 1.9, 0.6], GLASS, team);
  for (const k of [-1, 1]) {
    s.blob(chin.move(k * 4, -3, -0.2), [0.9, 1.4, 1.4], ramps.red, team);
    s.box(
      chin.move(k * 1.5, -3.2, 3.5),
      look === 'open' ? [0.8, 1.1, 0.3] : [0.9, 0.5, 0.3],
      look === 'ouch' ? PAIN : GLOW,
      team
    );
  }
  if (hat === 'hard') {
    s.blob(chin.move(0, -5.8, 0.1), [4.3, 3.1, 4], HAT, team + 1);
    s.blob(
      chin.move(0, -5.6, 0.7),
      [4.8, 0.8, 4.9],
      ramps.orange,
      team + 1,
      undefined,
      0.6
    );
    s.blob(chin.move(0, -7, 3.6), [1.3, 1.2, 1], GLOW, team + 1, undefined, -2);
  } else {
    s.box(chin.move(0, -5.3, 0), [4, 0.8, 3.4], ramps.green, team + 1);
    s.blob(chin.move(0, -5.1, 3), [4.7, 0.7, 3], ramps.green, team + 1);
    s.box(chin.move(0, -7, 0), [0.4, 1.6, 0.4], ROD, team);
    s.blob(chin.move(0, -8.9, 0), [1, 1, 1], ramps.red, team);
  }
}

const sheets: (Solid | undefined)[] = [];
/**
 * The one in the shop, down to his apron, with the counter at (x, y). He looks
 * to the side by `turn`, and is drawn `size` times as fine.
 */
export function drawKeeper(
  p: Pen,
  x: number,
  y: number,
  t: number,
  turn: number,
  size = 1
) {
  const s = (sheets[size] ??= new Solid(30 * size, 32 * size, size));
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
    t % 3.7 < 0.13 ? 'shut' : 'open',
    'shade'
  );
  s.draw(p, x, y - 12 * size);
}
