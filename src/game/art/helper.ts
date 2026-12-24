/* The helper that flies along with him: a model that turns, leans and looks. */
import { ramps, type Ramp } from '../engine/mould.ts';
import type { Pen } from '../engine/pix.ts';
import { Joint, Solid } from '../engine/solid.ts';

const GLASS: Ramp = [
  '#7a86b0',
  '#39406a',
  '#20243e',
  '#161a30',
  '#101324',
  '#0c0e1c',
];
const GLOW: Ramp = [
  '#ffffff',
  '#d6fff4',
  '#8fffe0',
  '#5ce8c8',
  '#38b8a4',
  '#1f7c78',
];

let sheet: Solid | undefined;

/**
 * At (x, y), `turn` from -1, looking left, through 0, at us, to 1. It noses
 * down where it flies to, and leans into its bends by `spin`.
 */
export function drawHelper(
  p: Pen,
  {
    vx,
    vy,
    turn,
    spin,
  }: { vx: number; vy: number; turn: number; spin: number },
  x: number,
  y: number,
  t: number
) {
  const s = (sheet ??= new Solid(40, 44));
  s.clear();
  const ahead = vx * turn;
  const body = new Joint()
    .pitch(0.2)
    .yaw(turn * 1.05)
    .pitch(Math.max(-0.45, Math.min(0.45, ahead * 0.16 + vy * 0.05)))
    .roll(Math.max(-0.4, Math.min(0.4, spin * 3)));

  // A shell with a paler belly, and a visor that goes around its front.
  s.blob(body, [7.4, 6.4, 7], ramps.green, 1);
  s.blob(body.move(0, 2.4, 0), [6.2, 4.9, 6], ramps.cream, 1, undefined, 0.6);
  s.blob(body.move(0, -0.5, 2.9), [6.2, 3.9, 5], GLASS, 2);
  const shut = t % 4.3 < 0.12 || (t + 1.9) % 7.1 < 0.1;
  for (const k of [-1, 1]) {
    s.blob(
      body.move(k * 2.5, -0.5, 6.9).yaw(k * 0.35),
      [1.3, shut ? 0.55 : 1.8, 1.4],
      GLOW,
      2,
      undefined,
      shut ? 1 : -0.4
    );
    // Ears with a light in them, and small hands that trail behind.
    s.blob(body.move(k * 7.2, -0.6, -0.4), [1.7, 2.7, 2.7], ramps.steel, 4 + k);
    s.blob(body.move(k * 8.5, -0.6, -0.4), [0.8, 1.3, 1.3], ramps.red, 4 + k);
    const sway = Math.sin(t * 3 + k) * 0.6 - ahead * 0.5;
    s.blob(body.move(k * 5.6, 5.2, sway), [1.6, 2.1, 1.7], ramps.steel, 7 + k);
  }
  // A pack on its back.
  s.blob(body.move(0, 0.4, -6.4), [3.6, 3.7, 2.4], ramps.brass, 9);
  // The mast, and three blades that go round on it.
  s.blob(body.move(0, -7.4, -0.4), [1, 2.4, 1], ramps.steel, 10);
  const hub = body.move(0, -10, -0.4).yaw(t * 24);
  for (let i = 0; i < 3; i++)
    s.blob(
      hub
        .yaw((i * Math.PI * 2) / 3)
        .move(4.6, 0, 0)
        .pitch(0.25),
      [4.8, 0.7, 1.5],
      ramps.steel,
      11
    );
  s.blob(hub, [1.5, 1.2, 1.5], ramps.brass, 11);
  // What holds it up.
  const jet = body.move(0, 6.4, -0.5);
  s.blob(jet, [2.3, 1.3, 2.3], ramps.slate, 12);
  const long = 1.6 + (Math.floor(t * 14) % 3) * 0.6;
  s.blob(jet.move(0, 1 + long, 0), [1.3, long, 1.3], GLOW, 12, undefined, -1);
  s.draw(p, x, y);
}
