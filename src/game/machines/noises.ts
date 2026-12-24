/*
 * What the machines sound like while they run, quietly: one line for each, with
 * how many ticks there are between two of its sounds. `n` counts them.
 */
import type { Sound } from '../engine/audio.ts';

type Noise = [every: number, make: (s: Sound, n: number) => void];

/** A quiet note, `n` half steps over a low A. */
const note = (s: Sound, n: number, seconds = 0.12, volume = 0.1) =>
  s.pitch(220 * 2 ** (n / 12), seconds, volume);
const pick = (n: number, ...steps: number[]) => steps[n % steps.length];

const noises: Record<string, Noise> = {
  // The belt, then the stamp.
  'mai-swe': [
    22,
    (s, n) =>
      n % 4 === 3
        ? s.tone('square', 150, 70, 0.1, 0.12)
        : s.tone('noise', 700, 400, 0.05, 0.08),
  ],
  minecraft: [30, (s, n) => s.tone('noise', 420 + (n % 3) * 90, 160, 0.1, 0.2)],
  uoplan: [26, (s) => s.tone('noise', 3200, 1400, 0.05, 0.1)],
  'shopify-swe': [
    34,
    (s, n) =>
      n % 3 === 2
        ? s.tone('noise', 260, 90, 0.12, 0.3)
        : s.tone('triangle', 110, 150, 0.2, 0.12),
  ],
  bronify: [32, (s) => s.tone('triangle', 150, 62, 0.1, 0.3)],
  owl: [14, (s, n) => s.tone('triangle', n % 2 ? 900 : 700, 600, 0.04, 0.1)],
  wary: [
    40,
    (s, n) =>
      n % 2
        ? s.tone('square', 1200, 1200, 0.05, 0.05)
        : s.tone('square', 90, 130, 0.3, 0.06),
  ],
  // Something shoots through the pipe, and drops out.
  'solace-swe': [
    24,
    (s, n) =>
      n % 3 === 2
        ? s.tone('triangle', 170, 80, 0.06, 0.24)
        : s.tone('noise', 1200 + (n % 3) * 1500, 4200, 0.12, 0.06),
  ],
  splat: [
    36,
    (s, n) => s.tone('triangle', 420 - (n % 3) * 70, 130, 0.12, 0.18),
  ],
  grill: [9, (s, n) => s.tone('noise', 3000 + (n % 4) * 500, 1800, 0.07, 0.07)],
  'axum-codec': [
    30,
    (s, n) => s.tone('square', n % 2 ? 520 : 640, 420, 0.03, 0.09),
  ],
  ira: [28, (s) => s.tone('noise', 1500, 2600, 0.12, 0.07)],
  miner: [
    26,
    (s, n) => s.tone('triangle', 1700 + (n % 2) * 200, 1300, 0.06, 0.09),
  ],
  crave: [
    18,
    (s, n) => s.tone('triangle', 190 + (n % 5) * 45, 420, 0.07, 0.14),
  ],
  'ciena-swe': [
    16,
    (s, n) => s.tone('square', pick(n, 990, 990, 740), 880, 0.03, 0.06),
  ],
  basket: [44, (s) => s.tone('noise', 500, 1100, 0.3, 0.08)],
  quasi: [26, (s, n) => s.tone('square', n % 2 ? 120 : 95, 70, 0.09, 0.12)],
  moonqwake: [60, (s) => s.tone('triangle', 70, 38, 0.6, 0.3)],
  noteboard: [22, (s, n) => note(s, pick(n, 12, 15, 19, 22, 19, 15))],
  statpixel: [
    30,
    (s, n) => s.tone('square', pick(n, 520, 660, 780), 520, 0.05, 0.06),
  ],
  'name-index': [20, (s) => s.tone('noise', 2400, 1800, 0.04, 0.12)],
  baerscript: [
    20,
    (s, n) => s.tone('triangle', pick(n, 330, 440, 330, 550), 300, 0.06, 0.12),
  ],
  jukebox: [
    16,
    (s, n) => note(s, pick(n, 0, 7, 12, 7, 3, 10, 15, 10, 5, 12, 17, 12), 0.18),
  ],
  // The tape ticks.
  'stock-predict': [
    12,
    (s, n) =>
      s.tone('noise', n % 4 ? 5200 : 2600, 1800, 0.025, n % 4 ? 0.05 : 0.1),
  ],
};

/** The sound of a machine at a tick since it was started, if there is one. */
export function hum(sound: Sound, id: string, tick: number) {
  const [every, make] = noises[id] ?? [0];
  if (make && tick % every === 0) make(sound, tick / every);
}
