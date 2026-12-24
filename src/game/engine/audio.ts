/* Small synthesized sounds. Nothing plays before the first key press. */
type Wave = OscillatorType | 'noise';

export class Sound {
  muted = false;
  private ctx?: AudioContext;
  private out?: GainNode;
  private hiss?: AudioBuffer;

  /** Browsers only allow sound after input, so call this from an event. */
  wake() {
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

  private tone(
    wave: Wave,
    from: number,
    to: number,
    seconds: number,
    volume = 0.5,
    delay = 0
  ) {
    const { ctx, out } = this;
    if (!ctx || !out || this.muted || ctx.state !== 'running') return;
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
