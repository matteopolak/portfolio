/*
 * Makes sounds the way an old console does: a few plain waves, noise out of a
 * shift register, and a pitch and a volume that only change sixty times a
 * second, in coarse steps. Nothing plays before the first key press, and
 * nothing at all until somebody turns it on, which is remembered.
 */
export type Wave = 'thin' | 'pulse' | 'square' | 'triangle' | 'noise' | 'metal';

/** One channel of a sound. Lists go from its beginning to its end. */
export interface Voice {
  wave: Wave;
  /** In hertz; of noise, how many times a second it changes. */
  hz: number | readonly number[];
  /** From 0 to 1. Fades out if it is only one number. */
  loud: number | readonly number[];
  /** In seconds. */
  long: number;
  after?: number;
  /** Without the coarse steps in its volume, for what only rustles. */
  soft?: boolean;
}

/** A sound that goes on, and the parts of it that change meanwhile. */
interface Kept<T> {
  sources: AudioScheduledSourceNode[];
  parts: T;
}

const STORE = 'dig-sound';
const FRAME = 1 / 60;
/** How many samples every value of the noise is held for. */
const HOLD = 8;
/** How much of a pulse wave is up. */
const duty = { thin: 0.125, pulse: 0.25, square: 0.5 } as const;

/** Where a list is at `u`, from 0 to 1. */
function along(list: number | readonly number[], u: number, curved: boolean) {
  if (typeof list === 'number') return list;
  const at = Math.min(0.9999, u) * (list.length - 1);
  const i = Math.floor(at);
  const [a, b] = [list[i], list[Math.min(list.length - 1, i + 1)]];
  // Pitches go by their ratio.
  return curved ? a * (b / a) ** (at - i) : a + (b - a) * (at - i);
}

export class Chip {
  private off = true;
  /** Whether somebody has turned it on or off before. */
  chosen = false;
  private ctx?: AudioContext;
  private out?: AudioNode;
  private readonly waves = new Map<Wave, PeriodicWave>();
  private readonly hiss = new Map<Wave, AudioBuffer>();
  /** What `keep` keeps going. */
  private readonly kept = new Map<string, Kept<unknown>>();

  constructor() {
    try {
      const kept = localStorage.getItem(STORE);
      this.off = kept !== 'on';
      this.chosen = !!kept;
    } catch {
      // Then it stays off.
    }
  }

  get muted() {
    return this.off;
  }
  /** Call this from an event as well. */
  set muted(off: boolean) {
    this.off = off;
    this.chosen = true;
    if (off) void this.ctx?.suspend();
    this.wake();
    try {
      localStorage.setItem(STORE, off ? 'off' : 'on');
    } catch {
      // Only for now, then.
    }
  }

  /** Browsers only allow sound after input, so call this from an event. */
  wake() {
    if (this.off) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      this.plug(new AudioContext());
    } catch {
      this.ctx = undefined;
    }
  }

  /**
   * Everything goes through a small speaker: nothing very low or very high
   * comes out, a lot at once is turned down, and what is still too loud after
   * that is rounded off below 1, where it would crackle.
   */
  private plug(ctx: AudioContext) {
    this.ctx = ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.42;
    const floor = ctx.createBiquadFilter();
    floor.type = 'highpass';
    floor.frequency.value = 38;
    const speaker = ctx.createBiquadFilter();
    speaker.type = 'lowpass';
    speaker.frequency.value = 7200;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12;
    limit.knee.value = 8;
    limit.ratio.value = 5;
    limit.attack.value = 0.004;
    limit.release.value = 0.12;
    // A shaper only takes -1 to 1, so it gets a quarter of everything. The
    // limiter makes things louder by itself, which `x` undoes in part.
    const quarter = ctx.createGain();
    quarter.gain.value = 0.25;
    const round = ctx.createWaveShaper();
    round.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = Math.abs(i / 1024 - 1) * 4 * 0.8;
      const y = x < 0.55 ? x : 0.55 + 0.4 * Math.tanh((x - 0.55) / 0.4);
      return i < 1024 ? -y : y;
    });
    gain
      .connect(floor)
      .connect(speaker)
      .connect(limit)
      .connect(quarter)
      .connect(round)
      .connect(ctx.destination);
    this.out = gain;

    for (const [wave, up] of Object.entries(duty)) {
      const parts = new Float32Array(48);
      for (let n = 1; n < parts.length; n++)
        parts[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * up);
      this.waves.set(
        wave as Wave,
        ctx.createPeriodicWave(parts, new Float32Array(48))
      );
    }
    // The same register twice: one way it takes long to repeat and hisses,
    // the other way it repeats so soon that it rings like metal.
    for (const [wave, tap, length] of [
      ['noise', 1, 8192],
      ['metal', 6, 93],
    ] as const) {
      const buffer = ctx.createBuffer(1, length * HOLD, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let bits = 1;
      for (let i = 0; i < length; i++) {
        bits = (bits >> 1) | (((bits ^ (bits >> tap)) & 1) << 14);
        data.fill(bits & 1 ? 1 : -1, i * HOLD, (i + 1) * HOLD);
      }
      this.hiss.set(wave, buffer);
    }
  }

  close() {
    void this.ctx?.close();
    this.ctx = this.out = undefined;
    this.kept.clear();
  }

  private noise(wave: Wave) {
    const source = this.ctx!.createBufferSource();
    source.buffer = this.hiss.get(wave)!;
    source.loop = true;
    return source;
  }

  protected play(...voices: Voice[]) {
    const { ctx, out } = this;
    if (!ctx || !out || this.off || ctx.state !== 'running') return;
    for (const { wave, hz, loud, long, after = 0, soft } of voices) {
      const start = ctx.currentTime + after;
      const gain = ctx.createGain();
      // It would be all the way up before the first frame, and click.
      gain.gain.value = 0;
      gain.connect(out);
      let source: OscillatorNode | AudioBufferSourceNode;
      let pitch: AudioParam;
      let per = 1;
      if (wave === 'noise' || wave === 'metal') {
        const noise = this.noise(wave);
        // Somewhere else in it every time, or it would sound the same.
        noise.start(start, Math.random() * noise.buffer!.duration);
        source = noise;
        pitch = noise.playbackRate;
        per = HOLD / ctx.sampleRate;
      } else {
        const tone = ctx.createOscillator();
        const shape = this.waves.get(wave);
        if (shape) tone.setPeriodicWave(shape);
        else tone.type = 'triangle';
        tone.start(start);
        source = tone;
        pitch = tone.frequency;
      }
      source.connect(gain);
      const fades = typeof loud === 'number' ? [loud, 0] : loud;
      // Fifteen steps up to its own peak, so that quiet ones fade out too.
      const step = Math.max(...fades) / 15;
      const frames = Math.max(1, Math.round(long / FRAME));
      for (let i = 0; i < frames; i++) {
        const at = start + i * FRAME;
        pitch.setValueAtTime(along(hz, i / frames, true) * per, at);
        const level = along(fades, i / frames, false);
        // Not quite at once, which would click.
        if (soft) gain.gain.setTargetAtTime(level, at, 0.012);
        else
          gain.gain.setTargetAtTime(Math.ceil(level / step) * step, at, 0.0015);
      }
      const end = start + frames * FRAME;
      gain.gain.setTargetAtTime(0, end, soft ? 0.02 : 0.003);
      source.stop(end + (soft ? 0.12 : 0.03));
      source.onended = () => gain.disconnect();
    }
  }

  /** One voice that slides from one pitch to another and fades out. */
  tone(
    wave: Wave,
    from: number,
    to: number,
    long: number,
    loud: number,
    after = 0
  ) {
    this.play({ wave, hz: [from, to], loud, long, after });
  }

  /**
   * A sound that lasts for as long as this is called every tick, `loud` from
   * 0 to 1. `build` makes it the first time. It dies down by itself when the
   * calls stop, and is thrown away then.
   */
  protected keep<T>(
    name: string,
    loud: number,
    build: (ctx: AudioContext, into: GainNode) => Kept<T>
  ) {
    const { ctx, out, kept } = this;
    if (!ctx || !out || this.off || ctx.state !== 'running') return;
    let it = kept.get(name) as (Kept<T> & { gain: GainNode }) | undefined;
    if (!it) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      const made = { ...build(ctx, gain), gain };
      it = made;
      kept.set(name, made);
      made.sources[0].onended = () => {
        gain.disconnect();
        if (kept.get(name) === made) kept.delete(name);
      };
    }
    const now = ctx.currentTime;
    const { gain } = it.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(loud, now, 0.06);
    gain.setTargetAtTime(0, now + 0.12, 0.18);
    // Every call puts this off again.
    for (const source of it.sources) source.stop(now + 1.4);
    /** Glides, as anything else would click. */
    const glide = (param: AudioParam, to: number, slow = 0.08) =>
      param.setTargetAtTime(to, now, slow);
    return { parts: it.parts, glide };
  }

  /** An engine that burns: call it every tick, `power` from 0 to 1. */
  engine(power: number) {
    const jet = this.keep('engine', Math.sqrt(power) * 0.6, (ctx, into) => {
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.connect(into);
      // A roar, a deep rumble under it, and crackling on top.
      const sources = [
        [3400, 0.5],
        [520, 0.75],
        [130, 0.3],
      ].map(([clock, loud]) => this.hissing('noise', clock, loud, tone));
      return { sources, parts: tone };
    });
    jet?.glide(jet.parts.frequency, 260 + power ** 1.5 * 2600);
  }

  /** Noise that does not stop, `clock` changes a second. */
  protected hissing(
    wave: 'noise' | 'metal',
    clock: number,
    loud: number,
    into: AudioNode
  ) {
    const { ctx } = this;
    const source = this.noise(wave);
    source.playbackRate.value = this.rate(clock);
    const part = ctx!.createGain();
    part.gain.value = loud;
    source.connect(part).connect(into);
    source.start(0, Math.random() * source.buffer!.duration);
    return source;
  }

  /** How fast noise has to play to change this many times a second. */
  protected rate(clock: number) {
    return (clock * HOLD) / this.ctx!.sampleRate;
  }

  /** A wave that does not stop. */
  protected humming(wave: Wave, hz: number, into: AudioNode | AudioParam) {
    const tone = this.ctx!.createOscillator();
    const shape = this.waves.get(wave);
    if (shape) tone.setPeriodicWave(shape);
    else tone.type = 'triangle';
    tone.frequency.value = hz;
    if (into instanceof AudioParam) tone.connect(into);
    else tone.connect(into);
    tone.start();
    return tone;
  }
}
