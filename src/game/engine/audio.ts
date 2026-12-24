/*
 * Every sound of the game, made of the voices in `chip.ts`. They should sound
 * like what happens: feet on what they walk on, stone that breaks, metal on
 * metal. Tunes are for the rare good things only.
 */
import { Chip, type Wave } from './chip.ts';

/** What something is made of, for whatever walks on it or breaks it. */
export type Matter = 'grass' | 'stone' | 'wood' | 'metal' | 'soft';

/**
 * What a drill sounds like in something: how fast its noise changes and how
 * loud that is, how much and how often it is chopped up, how loud it splinters
 * and screeches, and how much of the motor's speed is left.
 */
const bites = {
  air: {
    clock: 1500,
    grit: 0.05,
    chop: 0.2,
    beat: 24,
    chips: 0,
    ring: 0,
    k: 1.3,
  },
  grass: {
    clock: 1900,
    grit: 0.55,
    chop: 0.75,
    beat: 15,
    chips: 0,
    ring: 0,
    k: 0.9,
  },
  soft: {
    clock: 1300,
    grit: 0.6,
    chop: 0.65,
    beat: 11,
    chips: 0,
    ring: 0,
    k: 0.85,
  },
  stone: {
    clock: 6500,
    grit: 0.62,
    chop: 0.95,
    beat: 33,
    chips: 0.2,
    ring: 0,
    k: 0.8,
  },
  wood: {
    clock: 2600,
    grit: 0.07,
    chop: 0.5,
    beat: 20,
    chips: 0.95,
    ring: 0,
    k: 1,
  },
  metal: {
    clock: 9000,
    grit: 0.2,
    chop: 0.6,
    beat: 47,
    chips: 0,
    ring: 0.42,
    k: 1.1,
  },
};

/** Never twice the same. */
const vary = (by = 0.07) => 1 + (Math.random() * 2 - 1) * by;

export class Sound extends Chip {
  private last = 0;
  /** Whether it has been long enough since the last big one. */
  private rested(seconds: number) {
    const now = performance.now() / 1000;
    if (now - this.last < seconds) return false;
    this.last = now;
    return true;
  }

  /** One clean note, for tunes. */
  pitch = (hertz: number, long: number, loud: number, wave: Wave = 'pulse') =>
    this.play({ wave, hz: hertz, loud: [loud, loud * 0.6, 0], long });

  // --- Him ---

  /** A foot comes down; `foot` is which one. */
  step = (on: Matter, foot: number) => {
    const k = vary() * (foot ? 0.92 : 1);
    if (on === 'grass')
      this.play(
        // Blades that bend under a soft sole, and rustle until the next step.
        {
          wave: 'noise',
          hz: [5200 * k, 6400 * k, 5600 * k, 4600 * k],
          loud: [0.05, 0.12, 0.085, 0.055, 0.033, 0.018, 0.008, 0],
          long: 0.3,
          soft: true,
        },
        {
          wave: 'noise',
          hz: [1500 * k, 1000],
          loud: [0.05, 0.1, 0.04, 0.015, 0],
          long: 0.13,
          soft: true,
        },
        {
          wave: 'triangle',
          hz: [95 * k, 55],
          loud: 0.1,
          long: 0.06,
          soft: true,
        }
      );
    else if (on === 'wood')
      this.play(
        { wave: 'triangle', hz: [230 * k, 120], loud: 0.34, long: 0.05 },
        { wave: 'noise', hz: [2400, 1200], loud: 0.08, long: 0.03 }
      );
    else if (on === 'metal')
      this.play(
        // A boot on a thick plate: a dull knock, and a low hum that dies away.
        { wave: 'noise', hz: [2300 * k, 1100], loud: 0.07, long: 0.05 },
        { wave: 'triangle', hz: [190 * k, 95], loud: 0.3, long: 0.07 },
        {
          wave: 'triangle',
          hz: 285 * k,
          loud: [0.02, 0.05, 0.02, 0],
          long: 0.16,
          soft: true,
        }
      );
    else if (on === 'soft')
      this.play(
        {
          wave: 'noise',
          hz: [2100 * k, 900],
          loud: [0.05, 0.1, 0.06, 0.03, 0.01, 0],
          long: 0.18,
          soft: true,
        },
        { wave: 'triangle', hz: [80, 45], loud: 0.2, long: 0.07, soft: true }
      );
    else
      this.play(
        { wave: 'noise', hz: [4600 * k, 2200], loud: 0.12, long: 0.035 },
        { wave: 'triangle', hz: [150 * k, 70], loud: 0.26, long: 0.045 }
      );
  };
  /** He comes down on both, `hard` from 0 to 1. */
  land = (on: Matter = 'stone', hard = 0.5) => {
    this.step(on, 0);
    this.play({
      wave: 'triangle',
      hz: [130, 45],
      loud: 0.3 + hard * 0.4,
      long: 0.07 + hard * 0.05,
    });
  };
  jump = () =>
    this.play({
      wave: 'pulse',
      hz: [170, 250, 470],
      loud: [0.22, 0.2, 0.06],
      long: 0.14,
    });
  swing = () =>
    this.play({
      wave: 'noise',
      hz: [2600, 9000 * vary(), 3600],
      loud: [0.03, 0.16, 0],
      long: 0.11,
    });
  /** A rush of air behind him. */
  dash = () =>
    this.play({
      wave: 'noise',
      hz: [9000, 5000, 1500],
      loud: [0.24, 0.18, 0],
      long: 0.26,
    });
  roll = () =>
    this.play({
      wave: 'noise',
      hz: [900, 2200, 900, 2000, 800],
      loud: [0.12, 0.2, 0.1, 0.15, 0],
      long: 0.3,
    });
  rung = () =>
    this.play({
      wave: 'triangle',
      hz: [330 * vary(), 190],
      loud: 0.5,
      long: 0.05,
    });
  splash = () =>
    this.play(
      {
        wave: 'noise',
        hz: [9000, 3000, 5000, 1500],
        loud: [0.3, 0.16, 0.12, 0],
        long: 0.4,
      },
      { wave: 'triangle', hz: [120, 380, 260, 520], loud: 0.2, long: 0.2 }
    );
  hurt = () =>
    this.play(
      {
        wave: 'square',
        hz: [420, 200, 300, 130, 190, 80],
        loud: [0.3, 0.26, 0.2, 0],
        long: 0.3,
      },
      { wave: 'noise', hz: [5000, 1200], loud: 0.24, long: 0.12 }
    );
  /** One more heart. */
  heart = () =>
    this.play(
      { wave: 'pulse', hz: 392, loud: [0.16, 0.08], long: 0.07 },
      { wave: 'pulse', hz: 523, loud: [0.16, 0.08], long: 0.07, after: 0.07 },
      { wave: 'pulse', hz: 784, loud: [0.18, 0], long: 0.2, after: 0.14 }
    );

  // --- What he does to things ---

  dig = (on: Matter = 'stone') => {
    const k = vary(0.12) * (on === 'grass' || on === 'soft' ? 0.6 : 1);
    // A blow, and then pieces that crumble.
    this.play(
      {
        wave: 'noise',
        hz: [3800 * k, 1500 * k, 2600 * k, 900 * k],
        loud: [0.36, 0.16, 0.2, 0.05, 0],
        long: 0.16,
      },
      { wave: 'triangle', hz: [170 * k, 55], loud: 0.5, long: 0.07 }
    );
  };
  /** Metal on something that does not give. */
  clink = () => {
    const k = vary();
    this.play(
      { wave: 'metal', hz: [15000 * k, 11000 * k], loud: 0.12, long: 0.06 },
      { wave: 'triangle', hz: [320 * k, 150], loud: 0.24, long: 0.03 }
    );
  };
  /** Something soft gets hit. */
  stomp = () =>
    this.play(
      { wave: 'square', hz: [300, 70], loud: 0.24, long: 0.1 },
      { wave: 'noise', hz: [3000, 700], loud: 0.3, long: 0.09 }
    );
  /** Two that run into each other. */
  bump = () =>
    this.play(
      { wave: 'triangle', hz: [200, 70], loud: 0.6, long: 0.09 },
      { wave: 'noise', hz: [1600, 700], loud: 0.14, long: 0.05 }
    );
  /** A big ball on a floor. */
  ball = () =>
    this.play(
      { wave: 'triangle', hz: [190, 80], loud: 0.65, long: 0.08 },
      { wave: 'noise', hz: [1800, 900], loud: 0.2, long: 0.03 }
    );
  bounce = () =>
    this.play({
      wave: 'triangle',
      hz: [120, 340, 220, 460],
      loud: [0.5, 0.4, 0.3, 0],
      long: 0.2,
    });
  splat = () =>
    this.play(
      { wave: 'noise', hz: [4200, 800], loud: [0.3, 0.12, 0], long: 0.14 },
      { wave: 'triangle', hz: [260, 60], loud: 0.4, long: 0.1 }
    );
  zap = () =>
    this.play({
      wave: 'thin',
      hz: [1700, 700, 260],
      loud: [0.26, 0.16, 0],
      long: 0.16,
    });
  /** A gem goes into the bag. */
  commit = () =>
    this.play(
      { wave: 'pulse', hz: 988, loud: 0.13, long: 0.05 },
      {
        wave: 'pulse',
        hz: 1319,
        loud: [0.13, 0.05, 0],
        long: 0.16,
        after: 0.05,
      }
    );
  note = (n: number) => {
    const step = [0, 3, 5, 7, 10, 12][((n % 6) + 6) % 6];
    this.pitch(220 * 2 ** (step / 12), 0.2, 0.2);
  };

  // --- Fire and danger ---

  boom = () => {
    if (!this.rested(0.07)) return;
    const k = vary(0.12);
    this.play(
      // The crack, the blast, what falls down afterwards, and the ground.
      { wave: 'noise', hz: [12000, 4000], loud: 0.6, long: 0.06 },
      {
        wave: 'noise',
        hz: [2600 * k, 900 * k, 420 * k, 200],
        loud: [0.9, 0.7, 0.35, 0.12, 0],
        long: 0.75,
      },
      { wave: 'triangle', hz: [170 * k, 62, 42], loud: [1, 0.6, 0], long: 0.45 }
    );
  };
  /** The biggest of them all, with a long tail. */
  blast = () => {
    this.last = performance.now() / 1000;
    this.play(
      { wave: 'noise', hz: [14000, 5000], loud: 1, long: 0.1 },
      {
        wave: 'noise',
        hz: [3200, 1300, 700, 420, 260, 150],
        loud: [1, 0.95, 0.65, 0.4, 0.2, 0.08, 0],
        long: 2.6,
      },
      {
        wave: 'noise',
        hz: [500, 240, 120],
        loud: [0.4, 1, 0.5, 0],
        long: 1.8,
        after: 0.08,
      },
      { wave: 'triangle', hz: [180, 64, 40], loud: [1, 0.8, 0], long: 1.1 }
    );
  };
  /**
   * A drill that runs, for as long as this is called every tick: `power` goes
   * from 0 to 1, `on` is what it eats, nothing if it only spins.
   */
  drill = (power: number, on?: Matter) => {
    const it = this.keep('drill', Math.sqrt(power) * 0.6, (ctx, into) => {
      const layer = (loud: number, to: AudioNode = into) => {
        const gain = ctx.createGain();
        gain.gain.value = loud;
        gain.connect(to);
        return gain;
      };
      /** Something that goes through this is let through in beats. */
      const gate = (wave: Wave, hz: number, deep: number) => {
        const open = layer(1 - deep);
        const depth = ctx.createGain();
        depth.gain.value = deep;
        depth.connect(open.gain);
        return { open, depth, beat: this.humming(wave, hz, depth) };
      };
      // The motor chatters, and there are two of them, a little apart.
      const shake = gate('triangle', 27, 0.3);
      const motor = this.humming('pulse', 60, layer(0.62, shake.open));
      const other = this.humming('square', 90, layer(0.32, shake.open));
      const chop = gate('triangle', 20, 0.4);
      const grit = layer(0, chop.open);
      const grind = this.hissing('noise', 2000, 1, grit);
      // Short and far apart, for what splinters.
      const crack = gate('thin', 12, 0.5);
      const chips = layer(0, crack.open);
      const split = this.hissing('noise', 4200, 1, chips);
      const ring = layer(0, chop.open);
      const screech = this.hissing('metal', 21000, 1, ring);
      const beats = [shake, chop, crack].map(({ beat }) => beat);
      const sources = [motor, other, grind, split, screech, ...beats];
      return {
        sources,
        parts: {
          shake,
          motor,
          other,
          chop,
          grit,
          grind,
          crack,
          chips,
          ring,
          screech,
        },
      };
    });
    if (!it) return;
    const { parts, glide } = it;
    const bite = bites[on ?? 'air'];
    const hz = (44 + power * 46) * bite.k;
    // It never runs quite evenly.
    glide(parts.motor.frequency, hz * vary(0.05), 0.04);
    glide(parts.other.frequency, hz * 1.51 * vary(0.05), 0.04);
    glide(parts.shake.beat.frequency, 18 + power * 16);
    glide(parts.grind.playbackRate, this.rate(bite.clock * vary(0.15)), 0.05);
    glide(parts.grit.gain, bite.grit);
    glide(parts.chop.beat.frequency, bite.beat * vary(0.3), 0.05);
    glide(parts.chop.open.gain, 1 - bite.chop / 2);
    glide(parts.chop.depth.gain, bite.chop / 2);
    glide(parts.crack.beat.frequency, 12 * vary(0.6), 0.05);
    glide(parts.chips.gain, bite.chips);
    glide(parts.ring.gain, bite.ring);
    glide(parts.screech.playbackRate, this.rate(21000 * vary(0.2)), 0.05);
  };
  /** An engine that misses. */
  cough = () =>
    this.play({
      wave: 'noise',
      hz: [1500 * vary(0.3), 300],
      loud: [0.4, 0.1, 0],
      long: 0.12,
    });
  /** The ground shakes for a while. */
  rumble = (long: number) =>
    this.play(
      {
        wave: 'noise',
        hz: [260, 700, 420, 800, 300],
        loud: [0.1, 0.7, 0.8, 0.6, 0],
        long,
      },
      { wave: 'triangle', hz: [38, 52, 34], loud: [0.2, 0.7, 0], long }
    );
  roar = () =>
    this.play(
      {
        wave: 'square',
        hz: [70, 128, 96, 118, 70, 46],
        loud: [0.1, 0.4, 0.36, 0.28, 0],
        long: 0.9,
      },
      {
        wave: 'pulse',
        hz: [74, 135, 99, 124, 72, 48],
        loud: [0.1, 0.34, 0.3, 0.24, 0],
        long: 0.9,
      },
      {
        wave: 'noise',
        hz: [900, 2600, 1500, 600],
        loud: [0.1, 0.34, 0.24, 0],
        long: 0.85,
      }
    );
  /** Something is about to come: it draws its breath. */
  warn = () =>
    this.play(
      {
        wave: 'noise',
        hz: [500, 1200, 3400],
        loud: [0.03, 0.14, 0.2, 0],
        long: 0.34,
      },
      { wave: 'square', hz: [55, 70, 120], loud: [0.08, 0.26, 0], long: 0.34 }
    );

  // --- Machines, and what is not in the world ---

  /** The lever goes over, and it all starts to turn. */
  start = () =>
    this.play(
      { wave: 'noise', hz: [2400, 900], loud: 0.36, long: 0.06 },
      {
        wave: 'square',
        hz: [40, 62, 98, 150],
        loud: [0.08, 0.2, 0.16, 0],
        long: 0.7,
        after: 0.06,
      },
      {
        wave: 'noise',
        hz: [300, 900, 1800],
        loud: [0.05, 0.16, 0],
        long: 0.7,
        after: 0.06,
      }
    );
  /** A machine opens up into its game: a ratchet, faster and faster. */
  unfold = () => this.ratchet([0, 0.12, 0.22, 0.3, 0.36, 0.41, 0.45], 1.07);
  fold = () => this.ratchet([0, 0.05, 0.1, 0.16, 0.24, 0.34], 0.92);
  private ratchet(times: readonly number[], by: number) {
    this.play(
      ...times.flatMap((after, i) => [
        {
          wave: 'noise' as const,
          hz: [2200 * by ** i, 900],
          loud: 0.24,
          long: 0.035,
          after,
        },
        {
          wave: 'triangle' as const,
          hz: [160 * by ** i, 80],
          loud: 0.36,
          long: 0.035,
          after,
        },
      ])
    );
  }
  /** Something small goes over with a click. */
  flick = () =>
    this.play(
      { wave: 'noise', hz: [6000, 3000], loud: 0.16, long: 0.02 },
      { wave: 'triangle', hz: [340, 220], loud: 0.3, long: 0.03, after: 0.04 }
    );
  /** A button, or the next one in a list. */
  press = () =>
    this.play({ wave: 'square', hz: [260, 340], loud: 0.2, long: 0.035 });
  deny = () =>
    this.play(
      { wave: 'square', hz: 120, loud: [0.2, 0.1], long: 0.07 },
      { wave: 'square', hz: 90, loud: [0.2, 0], long: 0.13, after: 0.09 }
    );
  /** The drawer of a till. */
  buy = () => {
    this.play(
      { wave: 'noise', hz: [3000, 1500], loud: 0.26, long: 0.04 },
      { wave: 'triangle', hz: [180, 90], loud: 0.5, long: 0.06 }
    );
    setTimeout(this.commit, 90);
  };
  chest = () => {
    // The lid creaks before it falls open.
    this.play(
      { wave: 'thin', hz: [90, 130, 110, 170], loud: [0.12, 0], long: 0.2 },
      { wave: 'triangle', hz: [150, 70], loud: 0.5, long: 0.08, after: 0.2 }
    );
    setTimeout(this.commit, 260);
  };
  /** Comes apart, and is put together again somewhere else. */
  apart = () =>
    this.play({
      wave: 'thin',
      hz: [900, 300, 700, 200, 480, 120, 300, 70],
      loud: [0.2, 0.16, 0.1, 0],
      long: 0.45,
    });
  together = () =>
    this.play({
      wave: 'thin',
      hz: [70, 300, 120, 480, 200, 700, 300, 900],
      loud: [0.04, 0.12, 0.2, 0],
      long: 0.35,
    });
  page = () =>
    this.play(
      {
        wave: 'noise',
        hz: [4000, 11000],
        loud: [0.02, 0.13, 0.04],
        long: 0.1,
      },
      { wave: 'noise', hz: [8000, 3000], loud: 0.12, long: 0.08, after: 0.11 }
    );
  shut = () =>
    this.play(
      { wave: 'noise', hz: [7000, 3500], loud: 0.1, long: 0.07 },
      { wave: 'noise', hz: [1800, 600], loud: 0.34, long: 0.06, after: 0.08 },
      { wave: 'triangle', hz: [140, 60], loud: 0.6, long: 0.08, after: 0.08 }
    );
  /** The banner: its pole slides out, then the cloth drops and flaps. */
  banner = () =>
    this.play(
      { wave: 'noise', hz: [1200, 2600], loud: [0.04, 0.12, 0], long: 0.16 },
      ...[0.3, 0.42, 0.53].map((after, i) => ({
        wave: 'noise' as const,
        hz: [1500 - i * 200, 3600 - i * 500, 1100],
        loud: [0.04, 0.24 - i * 0.07, 0],
        long: 0.1,
        after,
      }))
    );
  /** The same once, for a parachute. */
  flap = () =>
    this.play(
      {
        wave: 'noise',
        hz: [900, 4200, 1400],
        loud: [0.07, 0.34, 0.1, 0],
        long: 0.28,
      },
      { wave: 'triangle', hz: [90, 50], loud: 0.6, long: 0.12, after: 0.08 }
    );
  /** One of the things that go off when a game is won. */
  pop = () =>
    this.play(
      { wave: 'noise', hz: [7000, 1800], loud: [0.4, 0.1, 0], long: 0.12 },
      { wave: 'triangle', hz: [300, 70], loud: 0.5, long: 0.07 },
      {
        wave: 'noise',
        hz: [9000, 12000, 8000],
        loud: [0, 0.08, 0.03, 0.06, 0],
        long: 0.35,
        after: 0.12,
      }
    );
  /** Something rare. */
  find = () => this.tune([392, 523, 659, 784], 0.075);
  win = () => {
    this.tune([523, 523, 523, 698, 659, 698, 880], 0.095);
    [131, 131, 175, 220].forEach((hz, i) =>
      this.play({
        wave: 'triangle',
        hz,
        loud: [0.5, 0.4, 0],
        long: 0.17,
        after: i * 0.19,
      })
    );
  };
  private tune(notes: readonly number[], each: number) {
    notes.forEach((hz, i) => {
      const end = i === notes.length - 1;
      this.play({
        wave: 'pulse',
        hz,
        loud: [0.2, 0.12, end ? 0 : 0.06],
        long: end ? each * 4 : each * 0.9,
        after: i * each,
      });
    });
  }

  // --- Animals ---

  bark = () => {
    for (const after of [0, 0.17])
      this.play(
        {
          wave: 'square',
          hz: [230, 430 * vary(), 170],
          loud: [0.2, 0.34, 0],
          long: 0.09,
          after,
        },
        { wave: 'noise', hz: [2600, 1200], loud: 0.2, long: 0.06, after }
      );
  };
  meow = () =>
    this.play({
      wave: 'pulse',
      hz: [430, 640, 720, 690, 560, 400],
      loud: [0.05, 0.2, 0.22, 0.14, 0],
      long: 0.46,
    });
  quack = () => {
    for (const after of [0, 0.15])
      this.play({
        wave: 'thin',
        hz: [300, 250 * vary(), 190],
        loud: [0.4, 0.3, 0],
        long: 0.1,
        after,
      });
  };
  squeak = () => {
    for (const after of [0, 0.1])
      this.play({
        wave: 'triangle',
        hz: [900, 1400, 1100],
        loud: [0.2, 0],
        long: 0.06,
        after,
      });
  };
}

/** The same one for the game and whatever the page does around it. */
export const sound = new Sound();
