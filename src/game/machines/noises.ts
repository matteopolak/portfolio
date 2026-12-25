/*
 * What the machines sound like while they run, quietly: one line for each, with
 * how many ticks there are between two of its sounds. `n` counts them.
 */
import type { Sound } from '../engine/audio.ts';
import type { Name } from '../engine/takes.ts';

type Noise = [every: number, make: (s: Sound, n: number) => void];

/** Quietly, one of the takes of the game. */
const hit = (s: Sound, name: Name, loud: number, rate = 1) =>
  s.strike(name, { loud, rate });
/** A quiet note, `n` half steps over a low A. */
const note = (s: Sound, n: number, on: 'string' | 'bar' | 'tine' = 'tine') =>
  s.pitch(220 * 2 ** (n / 12), 0.5, 0.2, on);
const pick = (n: number, ...steps: number[]) => steps[n % steps.length];

const noises: Record<string, Noise> = {
  // The paper on its belt, then the stamp.
  'mai-swe': [
    22,
    (s, n) => (n % 4 === 3 ? hit(s, 'dent', 0.22, 1.3) : hit(s, 'cloth', 0.1)),
  ],
  // Blocks go down.
  minecraft: [30, (s, n) => hit(s, 'boot', 0.24, 0.8 + (n % 3) * 0.1)],
  uoplan: [26, (s) => hit(s, 'page', 0.14, 1.2)],
  // The belt, and then a crate.
  'shopify-swe': [
    34,
    (s, n) =>
      n % 3 === 2 ? hit(s, 'board', 0.3, 0.75) : hit(s, 'knock', 0.1, 0.6),
  ],
  bronify: [32, (s) => hit(s, 'ball', 0.3)],
  // Gears.
  owl: [14, (s, n) => hit(s, 'toggle', 0.12, n % 2 ? 0.8 : 0.95)],
  wary: [
    40,
    (s, n) => (n % 2 ? hit(s, 'crystal', 0.08) : hit(s, 'warn', 0.1, 1.2)),
  ],
  // Something shoots through the pipe, and drops out.
  'solace-swe': [
    24,
    (s, n) =>
      n % 3 === 2 ? hit(s, 'moss', 0.24) : hit(s, 'whoosh', 0.14, 1.3),
  ],
  splat: [36, (s, n) => hit(s, 'splat', 0.18, 1.2 - (n % 3) * 0.12)],
  // Fat that spits.
  grill: [9, (s, n) => hit(s, 'turf', 0.07, 2 + (n % 4) * 0.25)],
  // A clock.
  'axum-codec': [30, (s, n) => hit(s, 'toggle', 0.16, n % 2 ? 1.1 : 0.9)],
  ira: [28, (s) => hit(s, 'cloth', 0.14, 1.3)],
  miner: [26, (s, n) => hit(s, 'clink', 0.14, n % 2 ? 1.1 : 0.95)],
  // It bubbles.
  crave: [18, (s, n) => hit(s, 'plop', 0.16, 0.7 + (n % 5) * 0.12)],
  'ciena-swe': [16, (s, n) => hit(s, 'key', 0.11, pick(n, 1.2, 1.3, 1))],
  basket: [44, (s) => hit(s, 'flap', 0.16, 0.8)],
  // Teeth.
  quasi: [26, (s, n) => hit(s, 'knock', 0.2, n % 2 ? 0.7 : 0.6)],
  moonqwake: [60, (s) => s.strike('quake', { loud: 0.4, long: 0.5 })],
  noteboard: [22, (s, n) => note(s, pick(n, 12, 15, 19, 22, 19, 15))],
  statpixel: [30, (s, n) => hit(s, 'toggle', 0.13, pick(n, 0.9, 1, 1.15))],
  'name-index': [20, (s) => hit(s, 'page', 0.1, 1.6)],
  baerscript: [20, (s, n) => hit(s, 'knock', 0.15, pick(n, 1, 1.2, 1, 1.4))],
  jukebox: [
    16,
    (s, n) =>
      note(s, pick(n, 0, 7, 12, 7, 3, 10, 15, 10, 5, 12, 17, 12), 'string'),
  ],
  // The tape ticks.
  'stock-predict': [
    12,
    (s, n) => hit(s, 'key', n % 4 ? 0.07 : 0.13, n % 4 ? 1.7 : 1.2),
  ],
};

/** The sound of a machine at a tick since it was started, if there is one. */
export function hum(sound: Sound, id: string, tick: number) {
  const [every, make] = noises[id] ?? [0];
  if (make && tick % every === 0) make(sound, tick / every);
}
