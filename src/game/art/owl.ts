/* The owl of the Dead code game: a model that turns, flaps, dives and grabs. */
import { ramps, type Ramp } from '../engine/mould.ts';
import type { Pen } from '../engine/pix.ts';
import { Joint, Solid, type Mark } from '../engine/solid.ts';

export interface OwlPose {
  /** Where it flies: 1 is right, -1 left, and in between it faces us. */
  side: number;
  /** Beak up is negative, as it hovers; beak down positive. */
  pitch: number;
  /** Into the bend. */
  roll: number;
  /** Of the wings: where they are in their beat, in radians. */
  beat: number;
  /** How far they swing in it, and how far they are folded. */
  power: number;
  fold: number;
  /** Claws: 0 tucked away, 1 stretched out. */
  reach: number;
  /** Whether they hold something. */
  grip: number;
  /** Of the head alone, down is positive. */
  nod: number;
  /** Eyes: 0 is shut. */
  open: number;
  /** Cheeks full. */
  full: number;
}

const BACK: Ramp = [
  '#f0b878',
  '#cc8448',
  '#a8622f',
  '#824623',
  '#5c2f1c',
  '#3a1d16',
];
const LONG: Ramp = [
  '#d99a5c',
  '#b06c38',
  '#8a4c28',
  '#68381f',
  '#482618',
  '#2e1712',
];
const CHEST: Ramp = [
  '#fff6e0',
  '#f6dcae',
  '#e4bb84',
  '#c08e5c',
  '#8e6040',
  '#5c3a2a',
];
const EYE: Ramp = [
  '#fff6b0',
  '#ffdc4c',
  '#ffb52e',
  '#e0861e',
  '#a85818',
  '#5c3a2a',
];
const DARK: Ramp = [
  '#ffffff',
  '#1c1420',
  '#1c1420',
  '#171019',
  '#171019',
  '#171019',
];

const speckled: Mark = (x, y, z) => {
  const row = Math.floor((z + 40) / 3.6);
  const at = (((x + (row % 2) * 2.4 + 60) % 4.8) + 4.8) % 4.8;
  return at < 1.6 && (z + 40) % 3.6 < 1.3 ? 1.5 : 0;
};
const barred: Mark = (_x, _y, z) => ((z + 40) % 5 < 1.6 ? 1 : 0);

const SIZE = 1.32;
const W = 160;
const H = 150;
let sheet: Solid | undefined;
let near: Solid | undefined;

function frames(pose: OwlPose) {
  const root = new Joint()
    .pitch(0.28)
    .yaw(pose.side * 0.95)
    .roll(pose.roll * Math.sign(pose.side || 1));
  const body = root.pitch(pose.pitch);
  return { root, body };
}

/** Both bones, their long feathers, and the short ones over them. */
function wing(s: Solid, body: Joint, side: 1 | -1, pose: OwlPose) {
  const { beat, power, fold } = pose;
  const team = side > 0 ? 3 : 4;
  // The hand comes after the arm.
  const up = Math.sin(beat) * power;
  const late = Math.sin(beat - 0.9) * power;
  const arm = body
    .move(side * 6.5, -4.5, 4)
    .yaw(side * fold * 1.15)
    .roll(side * (up - 0.12 + fold * 0.5));
  const hand = arm
    .move(side * 13, 0, 0)
    .yaw(side * fold * 0.95)
    .roll(side * (late * 0.75 + 0.12));
  const long = (at: Joint, x: number, turn: number, len: number, k: number) =>
    s.blob(
      at
        .move(side * x, 0.8 + (k % 2) * 0.5, -1)
        .yaw(side * turn)
        .move(0, 0, -len),
      [2.7, 0.8, len],
      LONG,
      team * 10 + (k % 3),
      barred,
      (k % 2) * 0.5
    );
  const open = 1 - fold * 0.85;
  for (let k = 0; k < 5; k++) long(arm, 1 + k * 3, k * 0.05 * open, 7.5, k);
  for (let k = 0; k < 6; k++)
    long(hand, 1 + k * 2.1, (0.12 + k * 0.235) * open, 8.4 + k * 0.5, k + 5);
  for (let k = 0; k < 4; k++)
    s.blob(
      arm.move(side * (2 + k * 3.4), -0.6, -3.4),
      [2.7, 1.3, 4],
      BACK,
      team * 10 + 4 + (k % 2),
      undefined,
      0.3
    );
  for (let k = 0; k < 3; k++)
    s.blob(
      hand.move(side * (1.5 + k * 3.2), -0.4, -2.6).yaw(side * k * 0.2),
      [2.5, 1.2, 3.6],
      BACK,
      team * 10 + 4 + (k % 2),
      undefined,
      0.3
    );
  s.blob(arm.move(side * 6, 0, 0.6), [8.4, 2.3, 2.6], BACK, team * 10 + 6);
  s.blob(hand.move(side * 4.5, 0, 0.4), [6.6, 1.7, 2.1], BACK, team * 10 + 6);
}

/** Where its rider sits, and where it holds what it caught or eats it. */
export function owlSpots(pose: OwlPose) {
  const { body, root } = frames(pose);
  const flat = ([x, y]: readonly number[]) => ({ x: x * SIZE, y: y * SIZE });
  return {
    seat: flat(body.spot(0, -8.4, -3.5)),
    claws: flat(root.spot(0, 9.5 + pose.reach * 8.5, pose.reach * 5)),
    beak: flat(body.spot(0, -3, 22)),
  };
}

export function drawOwl(p: Pen, x: number, y: number, pose: OwlPose) {
  const s = (sheet ??= new Solid(W, H, SIZE));
  s.clear();
  const { root, body } = frames(pose);
  wing(s, body, 1, pose);
  wing(s, body, -1, pose);
  // A tail that opens when it brakes.
  const fan = 0.1 + pose.reach * 0.2;
  for (let k = -2; k <= 2; k++)
    s.blob(
      body
        .move(k * 1.3, -0.5 + Math.abs(k) * 0.4, -10)
        .pitch(-0.2 - pose.reach * 0.5)
        .yaw(-k * fan)
        .move(0, 0, -7),
      [2.3, 0.9, 7.5],
      LONG,
      50 + Math.abs(k),
      barred
    );
  const w = 1 + pose.full * 0.1;
  s.blob(body.move(0, 0, 0), [9 * w, 8.6 * w, 12.5], BACK, 1, speckled);
  s.blob(
    body.move(0, 2.6, 2.6),
    [7.6 * w, 7.2 * w, 10.4],
    CHEST,
    1,
    (a, _b, z) => speckled(a, 0, z) * 0.8
  );

  // It holds its head still, whatever the rest does.
  const [hx, hy, hz] = body.spot(0, -6.5, 12);
  const turned = root
    .yaw(-pose.side * 0.42)
    .pitch(pose.nod + pose.pitch * 0.25);
  const head = new Joint(
    [...turned.axis(0), ...turned.axis(1), ...turned.axis(2)],
    [hx, hy, hz]
  );
  const cheeks = 1 + pose.full * 0.16;
  s.blob(head, [10.4 * cheeks, 9.2, 9], BACK, 2, (a, b, z) =>
    z < 3 && b < 2 ? speckled(a, 0, b * 1.3) * 0.7 : 0
  );
  for (const k of [-1, 1] as const) {
    // Tufts, each of a few feathers.
    for (let i = 0; i < 4; i++)
      s.blob(
        head
          .move(k * (5.4 + i * 1.1), -6.4 - i * 1.9, 1.6 - i * 0.5)
          .roll(k * 0.5),
        [2.6 - i * 0.55, 2.4, 2 - i * 0.35],
        BACK,
        2,
        undefined,
        i > 2 ? 1.4 : 0
      );
    s.blob(
      head.move(k * 4.4 * cheeks, 0.6, 4.4).yaw(k * 0.34),
      [5.5, 5.9, 4.6],
      CHEST,
      21,
      (a, b) => (Math.hypot(a, b) > 4.8 ? 1.6 : 0)
    );
    const eye = head.move(k * 4.3, 0, 7.4).yaw(k * 0.3);
    if (pose.open > 0.4) {
      s.blob(eye, [3.7, 3.7 * pose.open, 1.9], EYE, 22 + k);
      s.blob(
        eye.move(-k * 0.5, 0.2, 1.2),
        [1.9, 2.1 * pose.open, 1.2],
        DARK,
        22 + k,
        () => 1.2
      );
      s.blob(
        eye.move(-k * 0.5 - 0.9, -1.2, 2.2),
        [0.8, 0.8, 0.6],
        DARK,
        22 + k,
        () => -9
      );
    } else s.blob(eye.move(0, 0.8, 0.8), [3.6, 1, 1.2], LONG, 22 + k, () => 2);
    // A stern brow.
    s.blob(
      head.move(k * 4.6, -4.4, 7).roll(-k * -0.32),
      [4.6, 1.3, 2.2],
      BACK,
      24,
      undefined,
      0.6
    );
  }
  for (let i = 0; i < 3; i++)
    s.blob(
      head.move(0, 2.4 + i * 1.5, 9 - i * 0.7),
      [1.9 - i * 0.45, 1.7, 2 - i * 0.4],
      ramps.brass,
      25
    );

  // Legs in trousers of down, and claws.
  for (const k of [-1, 1] as const) {
    const hip = body.move(k * 4, 5.5, -1 + pose.reach * 3);
    const far = pose.reach;
    const [fx, fy, fz] = root.spot(k * 3.8, 9.5 + far * 8.5, -4 + far * 9);
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      const at = hip.at;
      s.blob(
        new Joint(undefined, [
          at[0] + (fx - at[0]) * u,
          at[1] + (fy - at[1]) * u,
          at[2] + (fz - at[2]) * u,
        ]),
        [3.4 - i * 0.7, 3.4 - i * 0.6, 3.4 - i * 0.7],
        i < 3 ? CHEST : ramps.brass,
        30 + k
      );
    }
    for (const toe of [-1, 0, 1, 3]) {
      const foot = new Joint(
        [...root.axis(0), ...root.axis(1), ...root.axis(2)],
        [fx, fy, fz]
      )
        .yaw(toe === 3 ? Math.PI : toe * 0.55)
        .pitch(0.35 + pose.grip * 0.9);
      s.blob(foot.move(0, 0.3, 2.2), [1.2, 1.2, 2.6], ramps.brass, 32 + k);
      s.blob(
        foot.move(0, 0.4, 4.4).pitch(0.8).move(0, 0, 0.8),
        [0.8, 0.8, 1.7],
        ramps.slate,
        32 + k
      );
    }
  }
  s.draw(p, x, y);
}

/** The wing on this side again, which hides a leg of the rider. */
export function drawNearWing(p: Pen, x: number, y: number, pose: OwlPose) {
  if (Math.abs(pose.side) < 0.35) return;
  const s = (near ??= new Solid(W, H, SIZE));
  s.clear();
  wing(s, frames(pose).body, pose.side > 0 ? -1 : 1, pose);
  s.draw(p, x, y);
}
