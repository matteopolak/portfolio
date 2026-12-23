/*
 * Synthesized sounds: no files to download. The context is created on the
 * first user gesture, as browsers require.
 */
export class Sound {
  muted: boolean;
  private context?: AudioContext;
  private master?: GainNode;
  private wind?: { gain: GainNode; filter: BiquadFilterNode };

  constructor() {
    try {
      this.muted = localStorage.getItem('game-muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Call from a click or key handler. */
  unlock() {
    if (this.context) {
      void this.context.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const context = new AudioContext();
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(context.destination);

    // Wind and engine: filtered noise that follows the airspeed.
    const source = context.createBufferSource();
    source.buffer = this.noise(2);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 220;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    this.wind = { gain, filter };
  }

  toggle() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('game-muted', this.muted ? '1' : '0');
    } catch {
      /* Blocked storage: the choice lasts for this page. */
    }
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(
        this.muted ? 0 : 0.5,
        this.context.currentTime,
        0.05
      );
    return this.muted;
  }

  suspend(paused: boolean) {
    if (paused) void this.context?.suspend();
    else void this.context?.resume();
  }

  setSpeed(amount: number) {
    if (!this.wind || !this.context) return;
    const now = this.context.currentTime;
    this.wind.gain.gain.setTargetAtTime(amount * 0.1, now, 0.3);
    this.wind.filter.frequency.setTargetAtTime(160 + amount * 420, now, 0.3);
  }

  /** `size` 0..1: a small balloon is a snap, a big one a thump. */
  pop(size = 0.5) {
    const { context, master } = this;
    if (!context || !master) return;
    const now = context.currentTime;
    const burst = context.createBufferSource();
    burst.buffer = this.noise(0.25);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(7000 - size * 3500, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.18);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12 + size * 0.12);
    burst.connect(filter).connect(gain).connect(master);
    burst.start(now);
    this.tone(260 - size * 150, 0.16, 'sine', 0.7, 60);
  }

  throw() {
    this.tone(520, 0.12, 'triangle', 0.08, 900);
  }

  chime() {
    [659, 880, 1318].forEach((frequency, index) =>
      this.tone(frequency, 0.5, 'sine', 0.13, frequency, 0.1 + index * 0.07)
    );
  }

  /** Through a ring; each one on a trail is a step higher. */
  ring(step: number) {
    const base = 523 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(step, 5)] / 12);
    this.pop(0.15);
    this.tone(base, 0.6, 'sine', 0.15, base);
    this.tone(base * 1.5, 0.7, 'sine', 0.09, base * 1.5, 0.08);
  }

  /** The plane hits the ground. */
  crash() {
    this.pop(1);
    this.tone(120, 0.5, 'sawtooth', 0.22, 32);
    for (let i = 0; i < 14; i++) this.knock(0.05 + Math.random() * 0.7);
  }

  /** A plastic brick landing. */
  knock(delay = 0) {
    this.tone(700 + Math.random() * 900, 0.045, 'square', 0.035, 380, delay);
  }

  /** A brick snapping into place; `t` 0..1 walks up a scale. */
  click(t: number) {
    const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
    const note =
      notes[Math.min(Math.floor(t * notes.length), notes.length - 1)];
    this.tone(note, 0.07, 'triangle', 0.06, note * 1.01);
  }

  /** The arm's motor, or its jaws closing. */
  servo(shut: boolean) {
    if (shut) this.tone(190, 0.12, 'square', 0.07, 90);
    else this.tone(210, 0.7, 'triangle', 0.05, 330);
  }

  private tone(
    from: number,
    length: number,
    type: OscillatorType,
    volume: number,
    to = from,
    delay = 0
  ) {
    const { context, master } = this;
    if (!context || !master) return;
    const now = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + length);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    oscillator.connect(gain).connect(master);
    oscillator.start(now);
    oscillator.stop(now + length);
  }

  private noise(seconds: number) {
    const context = this.context!;
    const buffer = context.createBuffer(
      1,
      context.sampleRate * seconds,
      context.sampleRate
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
