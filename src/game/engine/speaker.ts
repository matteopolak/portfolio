/*
 * Plays what `takes.ts` makes. Nothing is made or heard before somebody turns
 * it on, which is remembered, and nothing plays before the first key press.
 */
import { RATE, tuned } from './struck.ts';
import type { Made, Name } from './takes.ts';

export interface Hit {
  /** 1 is a good knock; steps are quieter, explosions louder. */
  loud?: number;
  /** How fast it plays, and so how high it is. */
  rate?: number;
  /** In seconds. */
  after?: number;
  /** After so many seconds it dies away early. */
  long?: number;
  /** How much of the room is in it. */
  room?: number;
  /** Which of its takes; any but the last one if left out. */
  take?: number;
}

/** A sound that goes on, and the parts of it that change meanwhile. */
interface Kept<T> {
  sources: AudioBufferSourceNode[];
  parts: T;
}
/** One endless take in a sound that goes on. */
export interface Layer {
  source: AudioBufferSourceNode;
  gain: AudioParam;
}

const STORE = 'dig-sound';

export class Speaker {
  private off = true;
  /** Whether somebody has turned it on or off before. */
  chosen = false;
  private ctx?: AudioContext;
  private out?: AudioNode;
  private echo?: GainNode;
  private readonly made = new Map<Name, AudioBuffer[]>();
  private readonly last = new Map<Name, number>();
  /** What was asked for before it was there. */
  private late?: { name: Name; hit: Hit; at: number };
  private asked = false;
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
      this.order();
    } catch {
      this.ctx = undefined;
    }
  }

  /** How much it echoes where he is, from 0 to 1. */
  set cave(deep: number) {
    if (this.ctx && this.echo)
      this.echo.gain.setTargetAtTime(deep, this.ctx.currentTime, 0.4);
  }

  /** Has all of them made: in a worker, or in small pieces on the page. */
  private order() {
    if (this.asked) return;
    this.asked = true;
    const onPage = async () => {
      const { record } = await import('./takes.ts');
      const next = record();
      const one = () => {
        const { value, done } = next.next();
        if (done) return;
        this.keepTake(value);
        setTimeout(one, 30);
      };
      one();
    };
    let heard = false;
    try {
      const worker = new Worker(new URL('./takes-worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = ({ data }: MessageEvent<Made>) => {
        heard = true;
        this.keepTake(data);
      };
      worker.onerror = () => {
        worker.terminate();
        if (!heard) void onPage();
      };
    } catch {
      void onPage();
    }
  }

  private keepTake({ name, data }: Made) {
    const buffer = new AudioBuffer({ length: data.length, sampleRate: RATE });
    buffer.copyToChannel(data, 0);
    const all = this.made.get(name);
    if (all) all.push(buffer);
    else this.made.set(name, [buffer]);
    const { late } = this;
    if (late?.name !== name) return;
    this.late = undefined;
    if (performance.now() - late.at < 700) this.strike(name, late.hit);
  }

  /**
   * Everything goes through a limiter, and what is still too loud after that
   * is rounded off below 1, where it would crackle. The echo is that of a cave
   * with soft walls: a few early ones, then a dark tail.
   */
  private plug(ctx: AudioContext) {
    this.ctx = ctx;
    const gain = ctx.createGain();
    gain.gain.value = 1.7;
    const floor = ctx.createBiquadFilter();
    floor.type = 'highpass';
    floor.frequency.value = 32;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.knee.value = 10;
    limit.ratio.value = 6;
    limit.attack.value = 0.003;
    limit.release.value = 0.16;
    // A shaper only takes -1 to 1, so it gets a quarter of everything. The
    // limiter makes things louder by itself, which `x` undoes in part.
    const quarter = ctx.createGain();
    quarter.gain.value = 0.25;
    const round = ctx.createWaveShaper();
    round.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = Math.abs(i / 1024 - 1) * 4 * 0.75;
      const y = x < 0.6 ? x : 0.6 + 0.36 * Math.tanh((x - 0.6) / 0.36);
      return i < 1024 ? -y : y;
    });
    gain
      .connect(floor)
      .connect(limit)
      .connect(quarter)
      .connect(round)
      .connect(ctx.destination);
    this.out = gain;

    const long = Math.round(ctx.sampleRate * 1.1);
    const walls = ctx.createBuffer(1, long, ctx.sampleRate);
    const data = walls.getChannelData(0);
    let dark = 0;
    for (let i = 0; i < long; i++) {
      const u = i / long;
      dark += (Math.random() * 2 - 1 - dark) * (0.42 - u * 0.34);
      data[i] = dark * (1 - u) ** 3.4 * Math.min(1, i / 400);
    }
    for (const [ms, loud] of [
      [11, 0.5],
      [19, -0.4],
      [31, 0.32],
      [47, -0.24],
    ])
      data[Math.round((ms * ctx.sampleRate) / 1000)] += loud;
    const room = ctx.createConvolver();
    room.buffer = walls;
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.35;
    this.echo.connect(room).connect(gain);
  }

  close() {
    void this.ctx?.close();
    this.ctx = this.out = this.echo = undefined;
    this.kept.clear();
  }

  private get running() {
    return !this.off && this.ctx?.state === 'running';
  }

  /** Plays one of the takes of a sound. */
  strike(name: Name, hit: Hit = {}) {
    const { ctx, out, echo } = this;
    if (!ctx || !out || !echo || this.off) return;
    const all = this.made.get(name);
    if (!all || !this.running) {
      // The very first one may well come before anything is there.
      this.late = { name, hit, at: performance.now() };
      return;
    }
    const { loud = 1, rate = 1, after = 0, long, room = 0.25, take } = hit;
    let i = take ?? Math.floor(Math.random() * all.length);
    if (take === undefined && all.length > 1 && i === this.last.get(name))
      i = (i + 1) % all.length;
    this.last.set(name, i);
    const source = ctx.createBufferSource();
    source.buffer = all[Math.min(i, all.length - 1)];
    source.playbackRate.value = rate;
    const start = ctx.currentTime + after;
    const gain = ctx.createGain();
    gain.gain.value = loud;
    if (long !== undefined) {
      gain.gain.setValueAtTime(loud, start + long);
      gain.gain.setTargetAtTime(0, start + long, 0.07);
    }
    source.connect(gain).connect(out);
    let send: GainNode | undefined;
    if (room) {
      send = ctx.createGain();
      send.gain.value = room;
      gain.connect(send).connect(echo);
    }
    source.onended = () => {
      gain.disconnect();
      send?.disconnect();
    };
    source.start(start);
    if (long !== undefined) source.stop(start + long + 0.5);
  }

  /** One clean note of an instrument, held for `long` seconds. */
  pitch(
    hertz: number,
    long: number,
    loud: number,
    on: 'string' | 'bar' | 'tine' = 'bar'
  ) {
    const take = Math.round(Math.log2(hertz / tuned(0)));
    const near = Math.max(0, Math.min(4, take));
    this.strike(on, { take: near, rate: hertz / tuned(near), long, loud });
  }

  /**
   * A sound that lasts for as long as this is called every tick, `loud` from
   * 0 to 1, of endless takes. It dies down by itself when the calls stop, and
   * is thrown away then.
   */
  protected keep<T extends string>(
    name: string,
    loud: number,
    layers: Readonly<Record<T, Name>>
  ) {
    const { ctx, out, kept } = this;
    if (!ctx || !out || !this.running) return;
    type Parts = Record<T, Layer>;
    let it = kept.get(name) as (Kept<Parts> & { gain: GainNode }) | undefined;
    if (!it) {
      const names = Object.entries<Name>(layers);
      if (names.some(([, take]) => !this.made.has(take))) return;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      const sources: AudioBufferSourceNode[] = [];
      const parts = Object.fromEntries(
        names.map(([part, take]) => {
          const source = ctx.createBufferSource();
          source.buffer = this.made.get(take)![0];
          source.loop = true;
          const own = ctx.createGain();
          own.gain.value = 0;
          source.connect(own).connect(gain);
          source.start(0, Math.random() * source.buffer.duration);
          sources.push(source);
          return [part, { source, gain: own.gain }];
        })
      ) as Parts;
      const made = { sources, parts, gain };
      it = made;
      kept.set(name, made);
      sources[0].onended = () => {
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
    const { parts } = it;
    /** Glides, as anything else would click. */
    return (part: T, volume: number, rate = 1, slow = 0.08) => {
      parts[part].gain.setTargetAtTime(volume, now, slow);
      parts[part].source.playbackRate.setTargetAtTime(rate, now, slow);
    };
  }
}
