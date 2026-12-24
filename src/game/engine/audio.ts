/*
 * Small synthesized sounds. All of them are off until somebody turns them on,
 * which is remembered.
 */
type Wave = OscillatorType | 'noise';

const STORE = 'dig-sound';

export class Sound {
  private off = true;
  /** Whether somebody has turned it on or off before. */
  chosen = false;
  private ctx?: AudioContext;
  private out?: GainNode;
  private hiss?: AudioBuffer;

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
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.16;
      this.out.connect(this.ctx.destination);
      this.hiss = this.ctx.createBuffer(1, 11025, this.ctx.sampleRate);
      const data = this.hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = undefined;
    }
  }

  close() {
    void this.ctx?.close();
    this.ctx = undefined;
  }

  tone(
    wave: Wave,
    from: number,
    to: number,
    seconds: number,
    volume = 0.5,
    delay = 0
  ) {
    const { ctx, out } = this;
    if (!ctx || !out || this.off || ctx.state !== 'running') return;
    const start = ctx.currentTime + delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    gain.connect(out);
    if (wave === 'noise') {
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      source.buffer = this.hiss ?? null;
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
      source.connect(filter).connect(gain);
      source.start(start);
      source.stop(start + seconds);
      return;
    }
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + seconds);
  }

  /** One clean note, for tunes. */
  pitch = (
    hertz: number,
    seconds: number,
    volume: number,
    wave: OscillatorType = 'square'
  ) => this.tone(wave, hertz, hertz, seconds, volume);
  step = (hard: boolean) =>
    this.tone('noise', hard ? 1500 : 800, hard ? 500 : 240, 0.04, 0.09);
  rung = () => this.tone('triangle', 420, 300, 0.05, 0.16);
  splash = () => this.tone('noise', 1900, 300, 0.3, 0.4);
  roll = () => this.tone('noise', 380, 900, 0.22, 0.35);
  zap = () => this.tone('square', 1300, 260, 0.13, 0.2);
  /** A page, or the map. */
  page = () => {
    this.tone('noise', 1400, 4200, 0.09, 0.22);
    this.tone('noise', 3600, 1100, 0.1, 0.2, 0.08);
  };
  shut = () => {
    this.tone('noise', 2600, 900, 0.08, 0.2);
    this.tone('noise', 420, 110, 0.12, 0.55, 0.07);
  };
  /** Something small and metal flicks over. */
  flick = () => {
    this.tone('triangle', 900, 1500, 0.05, 0.25);
    this.tone('triangle', 1500, 1300, 0.08, 0.14, 0.06);
  };
  press = () => this.tone('square', 520, 700, 0.05, 0.14);
  /** A machine opens up into its game, or folds up again. */
  unfold = () => {
    this.tone('sawtooth', 90, 260, 0.4, 0.14);
    this.tone('noise', 300, 1600, 0.4, 0.2);
  };
  fold = () => {
    this.tone('sawtooth', 240, 80, 0.4, 0.12);
    this.tone('noise', 1500, 260, 0.4, 0.2);
  };
  /** Comes apart, and is put together again somewhere else. */
  apart = () => this.tone('sine', 1200, 110, 0.45, 0.3);
  together = () => this.tone('sine', 160, 1300, 0.35, 0.3);
  rumble = (seconds: number) => {
    this.tone('noise', 90, 420, seconds, 0.9);
    this.tone('sawtooth', 48, 34, seconds, 0.3);
  };
  bark = () => {
    this.tone('sawtooth', 420, 190, 0.09, 0.3);
    this.tone('sawtooth', 460, 200, 0.1, 0.3, 0.15);
  };
  meow = () => {
    this.tone('triangle', 520, 880, 0.14, 0.32);
    this.tone('triangle', 860, 480, 0.26, 0.28, 0.13);
  };
  quack = () => {
    this.tone('sawtooth', 380, 270, 0.09, 0.28);
    this.tone('sawtooth', 350, 240, 0.11, 0.28, 0.13);
  };
  squeak = () => {
    this.tone('sine', 1100, 1700, 0.06, 0.25);
    this.tone('sine', 1300, 1900, 0.07, 0.25, 0.09);
  };
  jump = () => this.tone('square', 210, 420, 0.13, 0.25);
  land = () => this.tone('noise', 500, 120, 0.06, 0.3);
  swing = () => this.tone('noise', 2400, 700, 0.07, 0.25);
  dig = () => this.tone('noise', 900, 180, 0.12, 0.8);
  clink = () => this.tone('triangle', 1800, 1400, 0.06, 0.4);
  stomp = () => this.tone('square', 320, 90, 0.12, 0.35);
  hurt = () => this.tone('sawtooth', 300, 80, 0.28, 0.4);
  boom = () => this.tone('noise', 700, 50, 0.5, 1);
  roar = () => {
    this.tone('sawtooth', 130, 42, 0.8, 0.5);
    this.tone('noise', 900, 90, 0.7, 0.5);
  };
  /** Something is about to come. */
  warn = () => {
    this.tone('square', 660, 660, 0.07, 0.16);
    this.tone('square', 880, 880, 0.09, 0.16, 0.1);
  };
  bounce = () => this.tone('sine', 180, 620, 0.2, 0.5);
  note = (n: number) =>
    this.tone(
      'triangle',
      220 * 2 ** ([0, 3, 5, 7, 10, 12][((n % 6) + 6) % 6] / 12),
      220 * 2 ** ([0, 3, 5, 7, 10, 12][((n % 6) + 6) % 6] / 12),
      0.25,
      0.22
    );
  commit = () => {
    this.tone('square', 880, 880, 0.05, 0.16);
    this.tone('square', 1320, 1320, 0.09, 0.16, 0.05);
  };
  find = () =>
    [523, 659, 784, 1047].forEach((f, i) =>
      this.tone('square', f, f, 0.14, 0.22, i * 0.09)
    );
  banner = () =>
    [392, 523, 659].forEach((f, i) =>
      this.tone('triangle', f, f, 0.3, 0.3, i * 0.1)
    );
}

/** The same one for the game and whatever the page does around it. */
export const sound = new Sound();
