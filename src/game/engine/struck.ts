/*
 * Makes sounds out of nothing that behave like real things. What is struck
 * rings in many modes at once, high ones for less long; what is loose is a
 * cloud of tiny knocks, few of them loud; what breathes is a buzz in a throat.
 * Pure numbers, so it runs in a worker (`takes-worker.ts`) and in tests.
 */
export const RATE = 44100;
/** The note that each of the takes of an instrument has, an octave apart. */
export const tuned = (i: number) => 110 * 2 ** i;
const TAU = Math.PI * 2;

/** In hertz, decibels, and milliseconds until it is gone. */
type Mode = readonly [hz: number, db: number, ms: number];
/** Values along the way, from its beginning to its end. */
type Curve = readonly number[];

export const between = (a: number, b: number) => a + Math.random() * (b - a);
const power = (db: number) => 10 ** (db / 20);

function along(list: Curve, u: number) {
  const at = Math.min(0.9999, Math.max(0, u)) * (list.length - 1);
  const i = Math.floor(at);
  return list[i] + ((list[i + 1] ?? list[i]) - list[i]) * (at - i);
}

/** Many modes without a clear note, as a lump of something has them. */
export const lump = (
  many: number,
  low: number,
  high: number,
  ms: number,
  tilt = -6
): Mode[] =>
  Array.from({ length: many }, (_, i) => {
    const hz = low * (high / low) ** ((i + between(0.1, 0.9)) / many);
    return [
      hz,
      tilt * Math.log2(hz / low) + between(-3, 1),
      ms * between(0.6, 1.3) * (low / hz) ** 0.45,
    ];
  });

export class Take {
  data: Float32Array<ArrayBuffer>;
  /** Whether it goes on where it ends. */
  endless = false;
  constructor(seconds: number) {
    this.data = new Float32Array(Math.ceil(seconds * RATE));
  }

  /**
   * Something is struck. `soft` is for how many milliseconds the two touch: a
   * soft touch cannot wake the high modes. A `pair` is slightly apart in pitch
   * and beats, as strings and dented metal do.
   */
  ring(
    t: number,
    modes: readonly Mode[],
    { v = 1, soft = 0.4, spread = 0.03, pair = 0 } = {}
  ) {
    const { data } = this;
    const at = Math.max(0, Math.round(t * RATE));
    const whole = 1 + between(-spread, spread);
    const rise = Math.max(1, soft * 0.001 * RATE);
    for (const [base, db, ms] of modes)
      for (let twin = 0; twin <= (pair ? 1 : 0); twin++) {
        const own = 1 + between(-spread, spread) * 0.4;
        const hz = base * whole * own * (twin ? 1 + pair : 1);
        if (hz > RATE / 2.3) continue;
        const touch = hz * soft * 0.001;
        const loud = v * power(db + between(-1.5, 1.5));
        let level = loud / (1 + touch * touch * 4) / (pair ? 2 : 1);
        const fall = Math.exp(-4.6 / (ms * 0.001 * RATE));
        const step = (TAU * hz) / RATE;
        const turn = 2 * Math.cos(step);
        let now = 0;
        let last = -Math.sin(step);
        const end = Math.min(data.length - at, ms * 0.0016 * RATE);
        for (let i = 0; i < end; i++) {
          const next = turn * now - last;
          last = now;
          now = next;
          data[at + i] += now * level * (i < rise ? i / rise : 1);
          level *= fall;
        }
      }
    return this;
  }

  /**
   * Noise between two pitches that rises and falls in so many milliseconds, or
   * goes as `shape` says. `to` is how far both pitches move meanwhile.
   */
  hiss(
    t: number,
    low: number,
    high: number,
    {
      v = 1,
      up = 0.5,
      down = 40,
      to = 1,
      poles = 2,
      shape,
    }: {
      v?: number;
      up?: number;
      down?: number;
      to?: number;
      poles?: number;
      shape?: Curve;
    } = {}
  ) {
    const { data } = this;
    const at = Math.max(0, Math.round(t * RATE));
    const long = (up + down * (shape ? 1 : 1.8)) * 0.001 * RATE;
    const many = Math.min(data.length - at, Math.round(long));
    if (many < 2) return this;
    const below = new Float64Array(poles);
    const above = new Float64Array(poles);
    const noise = new Float32Array(many);
    let sum = 0;
    let a = 0;
    let b = 0;
    for (let i = 0; i < many; i++) {
      if (i % 32 === 0) {
        const moved = to ** (i / many);
        a = 1 - Math.exp((-TAU * high * moved) / RATE);
        b = 1 - Math.exp((-TAU * low * moved) / RATE);
      }
      let x = Math.random() * 2 - 1;
      for (let p = 0; p < poles; p++) x = below[p] += (x - below[p]) * a;
      for (let p = 0; p < poles; p++) x -= above[p] += (x - above[p]) * b;
      noise[i] = x;
      sum += x * x;
    }
    const loud = (v * 0.5) / Math.sqrt(sum / many);
    const rise = up * 0.001 * RATE;
    const fall = down * 0.001 * RATE;
    for (let i = 0; i < many; i++) {
      let level = i < rise ? i / rise : Math.exp((-3 * (i - rise)) / fall);
      if (shape) level = along(shape, i / many);
      data[at + i] += noise[i] * loud * level;
    }
    return this;
  }

  /**
   * Loose stones, sand, blades of grass: `many` tiny knocks within `ms`. With
   * more `lean` most of them come early.
   */
  bits(
    t: number,
    many: number,
    ms: number,
    { v = 1, low = 900, high = 4000, ring = 6, lean = 1.6, even = false } = {}
  ) {
    for (let i = 0; i < many; i++) {
      const u = Math.random() ** lean;
      const at = t + u * ms * 0.001;
      const fades = even ? 1 : 1 - u * 0.75;
      const loud = v * (0.06 + 0.94 * Math.random() ** 4) * fades;
      const hz = low * (high / low) ** Math.random();
      const long = ring * between(0.7, 2.2) * Math.sqrt(low / hz);
      this.ring(
        at,
        [
          [hz, 0, long],
          [hz * between(1.4, 1.75), -5, long * 0.7],
          [hz * between(2.1, 2.7), -11, long * 0.5],
        ],
        { v: loud, soft: 0.08, spread: 0.02 }
      );
      this.hiss(at, hz * 0.6, hz * 1.8, {
        v: loud * 0.5,
        up: 0.1,
        down: long * 0.8,
        poles: 1,
      });
    }
    return this;
  }

  /** A pure tone that slides, as a drop of water or a rubber skin does. */
  slide(t: number, hz: Curve, ms: number, v = 1, loud: Curve = [1, 0.5, 0]) {
    const { data } = this;
    const at = Math.round(t * RATE);
    const many = Math.min(data.length - at, ms * 0.001 * RATE);
    let phase = 0;
    for (let i = 0; i < many; i++) {
      phase += (TAU * along(hz, i / many)) / RATE;
      const rise = Math.min(1, i / 60);
      data[at + i] += Math.sin(phase) * v * along(loud, i / many) * rise;
    }
    return this;
  }

  /**
   * An animal: a buzz at `hz`, never quite steady, in a throat with resonances
   * (`throat`, moved by `open`), and `breath` in it.
   */
  voice(
    t: number,
    seconds: number,
    hz: Curve,
    throat: readonly (readonly [hz: number, db: number, wide: number])[],
    {
      v = 1,
      loud = [0, 1, 0.8, 0],
      open = [1, 1],
      breath = 0.1,
      rough = 0.02,
    }: {
      v?: number;
      loud?: Curve;
      open?: Curve;
      breath?: number;
      rough?: number;
    } = {}
  ) {
    const { data } = this;
    const at = Math.round(t * RATE);
    const many = Math.min(data.length - at, Math.round(seconds * RATE));
    const mouth = throat.map(([pitch, db, wide]) => ({
      pitch,
      gain: power(db),
      r: Math.exp((-Math.PI * wide) / RATE),
      turn: 0,
      a: 0,
      b: 0,
    }));
    const made = new Float32Array(many);
    let phase = 0;
    let own = 1;
    let air = 0;
    let top = 0;
    for (let i = 0; i < many; i++) {
      const u = i / many;
      if (i % 32 === 0)
        for (const m of mouth) {
          const pitch = (TAU * m.pitch * along(open, u)) / RATE;
          m.turn = 2 * m.r * Math.cos(pitch);
        }
      phase += (along(hz, u) * own) / RATE;
      if (phase >= 1) {
        phase -= 1;
        own = 1 + between(-rough, rough);
      }
      // The cords open slowly and shut at once, which is what buzzes.
      const cords = phase < 0.6 ? Math.sin((phase / 0.6) * 2.2) : 0;
      air += (Math.random() * 2 - 1 - air) * 0.5;
      const x = cords - 0.45 + air * breath * (0.4 + cords);
      let sum = 0;
      for (const m of mouth) {
        const y = x * (1 - m.r) + m.turn * m.a - m.r * m.r * m.b;
        m.b = m.a;
        m.a = y;
        sum += y * m.gain;
      }
      made[i] = sum * along(loud, u);
      top = Math.max(top, Math.abs(made[i]));
    }
    for (let i = 0; i < many; i++) data[at + i] += (made[i] / top) * v;
    return this;
  }

  add(other: Take, t: number, v = 1) {
    const at = Math.round(t * RATE);
    const end = Math.min(other.data.length, this.data.length - at);
    for (let i = 0; i < end; i++) this.data[at + i] += other.data[i] * v;
    return this;
  }

  private top() {
    let top = 1e-6;
    for (const x of this.data) top = Math.max(top, Math.abs(x));
    return top;
  }

  /** Pushes its loudest part together, as ears do: that is what has weight. */
  press(by = 1.5) {
    const { data } = this;
    const gain = by / this.top();
    for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * gain);
    return this;
  }

  /** Lets its end run into its beginning, for what goes on and on. */
  loop(seconds: number) {
    const many = Math.round(seconds * RATE);
    const over = this.data.length - many;
    for (let i = 0; i < over; i++) {
      const u = (i / over) * (Math.PI / 2);
      this.data[i] =
        this.data[i] * Math.sin(u) + this.data[many + i] * Math.cos(u);
    }
    this.data = this.data.slice(0, many);
    this.endless = true;
    return this;
  }

  /**
   * As loud as every other one to the ear, which hardly hears the deepest
   * part, and without the silence at its end.
   */
  even() {
    const { data } = this;
    const part = RATE / 10;
    let slow = 0;
    let sum = 0;
    let most = 1e-9;
    for (let i = 0; i < data.length; i++) {
      slow += (data[i] - slow) * 0.0225;
      sum += (data[i] - slow) ** 2;
      if (i % part === part - 1 || i === data.length - 1) {
        most = Math.max(most, sum / part);
        sum = 0;
      }
    }
    const gain = Math.min(0.1 / Math.sqrt(most), 0.95 / this.top());
    let end = 0;
    for (let i = 0; i < data.length; i++) {
      data[i] *= gain;
      if (Math.abs(data[i]) > 0.0006) end = i;
    }
    if (this.endless) return this;
    this.data = data.slice(0, end + 1);
    // It would click if it did not end in silence.
    for (let i = 0; i < Math.min(200, end); i++) this.data[end - i] *= i / 200;
    return this;
  }
}
