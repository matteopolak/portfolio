/*
 * Every sound of the game, by what happens. What they are made of is in
 * `takes.ts`; here is which one, how loud and how high. They should sound like
 * what one sees: feet on what they walk on, stone that breaks, iron on iron.
 * Music is for the rare good things only.
 */
import { Speaker } from './speaker.ts';
import type { Name } from './takes.ts';

/** What something is made of, for whatever walks on it or breaks it. */
export type Matter = 'grass' | 'stone' | 'wood' | 'metal' | 'soft';

const feet: Record<Matter, Name> = {
  grass: 'turf',
  stone: 'boot',
  wood: 'board',
  metal: 'plate',
  soft: 'moss',
};
const blows: Record<Matter, Name> = {
  grass: 'earth',
  stone: 'smash',
  wood: 'chop',
  metal: 'dent',
  soft: 'earth',
};
/** How hard a motor has to work in it. */
const strain = { grass: 0.9, stone: 0.8, wood: 1, metal: 1.1, soft: 0.85 };
const matters = Object.keys(feet) as Matter[];

/** Never twice the same. */
const vary = (by = 0.05) => 1 + (Math.random() * 2 - 1) * by;
const steps = [0, 3, 5, 7, 10, 12];
/** Gems that come quickly after each other climb, and then start over. */
const climb = [0, 2, 4, 7, 9, 12];

export class Sound extends Speaker {
  private readonly times = new Map<string, number>();
  /** Whether it has been long enough since the last one of its kind. */
  private rested(what: string, seconds: number) {
    const now = performance.now() / 1000;
    const last = this.times.get(what) ?? -99;
    if (now - last < seconds) return false;
    this.times.set(what, now);
    return true;
  }

  // --- Him ---

  /** A foot comes down; `foot` is which one. */
  step = (on: Matter, foot: number) =>
    this.strike(feet[on], {
      loud: on === 'stone' ? 0.33 : 0.25,
      rate: vary() * (foot ? 0.93 : 1),
    });
  /** He comes down on both, `hard` from 0 to 1. */
  land = (on: Matter = 'stone', hard = 0.5) => {
    this.strike(feet[on], { loud: 0.4 + hard * 0.2, rate: 0.85 * vary() });
    this.strike('land', { loud: 0.3 + hard * 0.6, rate: 1.1 - hard * 0.15 });
  };
  jump = () => {
    this.strike('cloth', { loud: 0.4, rate: 1.1 * vary(), room: 0.1 });
    this.strike('boot', { loud: 0.2, rate: 1.1 });
  };
  swing = () =>
    this.strike('whoosh', { loud: 0.36, rate: vary(0.12), room: 0.1 });
  /** A rush of air behind him. */
  dash = () => this.strike('dash', { loud: 0.7, rate: vary() });
  roll = () => this.strike('roll', { loud: 0.55, rate: vary() });
  rung = () => this.strike('knock', { loud: 0.36, rate: 0.8 * vary(0.08) });
  splash = () => this.strike('splash', { loud: 0.8, rate: vary() });
  hurt = () => this.strike('crunch', { loud: 1.1, rate: vary() });
  /** One more heart. */
  heart = () => {
    this.pitch(392, 0.5, 0.6);
    this.strike('bar', { take: 2, rate: 587 / 440, loud: 0.6, after: 0.12 });
    this.strike('bar', { take: 3, rate: 784 / 880, loud: 0.7, after: 0.24 });
  };

  // --- What he does to things ---

  dig = (on: Matter = 'stone') =>
    this.strike(blows[on], { loud: 0.75, rate: vary(0.08) });
  /** Iron on something that does not give. */
  clink = () => this.strike('clink', { loud: 0.4, rate: vary(0.08) });
  /** Something soft gets hit. */
  stomp = () => this.strike('punch', { loud: 0.85, rate: vary(0.08) });
  /** Two that run into each other. */
  bump = () => {
    this.strike('punch', { loud: 0.4, rate: 1.25 * vary() });
    this.strike('knock', { loud: 0.4, rate: 0.7 });
  };
  /** A big ball on a floor. */
  ball = () => this.strike('ball', { loud: 0.7, rate: vary(0.04) });
  bounce = () => this.strike('bounce', { loud: 0.6, rate: vary(0.08) });
  splat = () => this.strike('splat', { loud: 0.7, rate: vary(0.1) });
  /** Something small falls into something wet. */
  plop = () => this.strike('plop', { loud: 0.5, rate: vary(0.15) });
  zap = () => this.strike('zap', { loud: 0.5, rate: vary(0.08) });
  private gems = 0;
  /** A gem goes into the bag. */
  commit = () => {
    this.gems = this.rested('gem pause', 0.9)
      ? 0
      : Math.min(this.gems + 1, climb.length - 1);
    this.times.set('gem pause', performance.now() / 1000);
    const rate = 2 ** (climb[this.gems] / 12);
    this.strike('crystal', { loud: 0.55, rate, room: 0.4 });
  };
  note = (n: number) =>
    this.pitch(220 * 2 ** (steps[((n % 6) + 6) % 6] / 12), 0.8, 0.7);

  // --- Fire and danger ---

  boom = () => {
    if (!this.rested('boom', 0.07)) return;
    this.strike('boom', { loud: 1.7, rate: vary(0.12), room: 0.4 });
  };
  /** The biggest of them all, with a long tail. */
  blast = () => {
    this.rested('boom', 0);
    this.strike('blast', { loud: 2.6, room: 0.5 });
  };
  /** An engine that burns: call it every tick, `power` from 0 to 1. */
  engine = (power: number) => {
    const turn = this.keep('engine', Math.sqrt(power) * 0.9, {
      roar: 'roaring',
      ground: 'rumbling',
      spit: 'crackling',
    });
    turn?.('roar', 0.35 + power * 0.65, 0.5 + power * 0.65);
    turn?.('ground', 0.9, 0.8 + power * 0.4);
    turn?.('spit', 0.12 + power * 0.2, 0.7 + power * 0.4);
  };
  /**
   * Little rockets, for as long as this is called every tick: `lift` is the
   * one that carries him, `puff` those that push him aside; 0 to 1.
   */
  jets = (lift: number, puff = 0) => {
    const turn = this.keep('jets', 0.62, {
      fire: 'roaring',
      gas: 'hissing',
      spit: 'crackling',
    });
    turn?.('fire', lift * 0.95 + puff * 0.2, 1.05 + lift * 0.25, 0.04);
    turn?.('gas', lift * 0.16 + puff * 0.42, 0.85 + puff * 0.35, 0.03);
    turn?.('spit', lift * 0.24, 1.15, 0.04);
  };
  /** A small plane, for as long as this is called every tick. */
  propeller = (power: number) => {
    const turn = this.keep('propeller', 0.3, { blades: 'propeller' });
    turn?.('blades', 0.6 + power * 0.4, 0.75 + power * 0.5, 0.12);
  };
  /**
   * A drill that runs, for as long as this is called every tick: `power` goes
   * from 0 to 1, `on` is what it eats, nothing if it only spins.
   */
  drill = (power: number, on?: Matter) => {
    const turn = this.keep('drill', Math.sqrt(power), {
      motor: 'motor',
      grass: 'grind-grass',
      soft: 'grind-soft',
      stone: 'grind-stone',
      wood: 'grind-wood',
      metal: 'grind-metal',
    });
    if (!turn) return;
    const speed = (0.7 + power * 0.7) * (on ? strain[on] : 1.25);
    // It never runs quite evenly.
    turn('motor', on ? 0.55 : 0.7, speed * vary(0.04), 0.05);
    for (const matter of matters)
      turn(
        matter,
        matter === on ? 0.75 : 0,
        (0.75 + power * 0.4) * vary(0.06),
        0.06
      );
  };
  /** An engine that misses. */
  cough = () => this.strike('cough', { loud: 0.9, rate: vary(0.2) });
  /** The ground shakes for a while. */
  rumble = (long: number) => this.strike('quake', { loud: 1.5, long });
  roar = () => this.strike('roar', { loud: 1.2, rate: vary(0.1), room: 0.6 });
  /** Something is about to come: it draws its breath. */
  warn = () => this.strike('warn', { loud: 0.75, rate: vary(0.06) });

  // --- Machines, and what is not in the world ---

  /** The lever goes over, and it all starts to turn. */
  start = () => this.strike('start', { loud: 0.8 });
  /** A machine opens up into its game: a ratchet, faster and faster. */
  unfold = () => this.ratchet([0, 0.12, 0.22, 0.3, 0.36, 0.41, 0.45], 1.05);
  fold = () => this.ratchet([0, 0.05, 0.1, 0.16, 0.24, 0.34], 0.94);
  private ratchet(times: readonly number[], by: number) {
    times.forEach((after, i) =>
      this.strike('knock', { after, loud: 0.4, rate: 0.85 * by ** i })
    );
    const after = times[times.length - 1] + 0.07;
    this.strike('board', { after, loud: 0.6, rate: 0.8 });
  }
  /** Something small goes over with a click. */
  flick = () => this.strike('toggle', { loud: 0.4 });
  /** A button, or the next one in a list. */
  press = () => this.strike('key', { loud: 0.45, rate: vary(0.03), room: 0 });
  deny = () => this.strike('refuse', { loud: 0.6, room: 0 });
  /** The drawer of a till. */
  buy = () => this.strike('till', { loud: 0.7, room: 0.1 });
  chest = () => {
    this.strike('chest', { loud: 0.8 });
    this.strike('crystal', { after: 0.75, loud: 0.5, room: 0.5 });
  };
  /** Comes apart, and is put together again somewhere else. */
  apart = () => this.strike('apart', { loud: 0.7, room: 0.5 });
  together = () => this.strike('together', { loud: 0.7, room: 0.5 });
  page = () => this.strike('page', { loud: 0.45, rate: vary(), room: 0 });
  shut = () => this.strike('shut', { loud: 0.7, room: 0 });
  /** The banner: its pole slides out, then the cloth drops and flaps. */
  banner = () => this.strike('banner', { loud: 0.45 });
  /** The same once, for a parachute. */
  flap = () => this.strike('flap', { loud: 1, rate: 0.75 });
  /** One of the things that go off when a game is won. */
  pop = () => this.strike('pop', { loud: 0.7, rate: vary(0.1) });
  /** Something rare. */
  find = () =>
    this.tune('bar', [
      [0, 262],
      [0.12, 392],
      [0.24, 523],
      [0.36, 659],
      [0.48, 784],
    ]);
  win = () =>
    this.tune(
      'string',
      [
        [0, 262, 330, 392],
        [0.42, 349, 440, 523],
        [0.84, 392, 494, 587],
        [1.3, 131, 262, 392, 523, 659],
      ],
      0.5
    );
  /** Chords one after the other, the notes of each a little apart. */
  private tune(
    on: 'bar' | 'string',
    chords: readonly (readonly [at: number, ...hz: number[]])[],
    loud = 0.65
  ) {
    chords.forEach(([at, ...notes], c) => {
      const long = c === chords.length - 1 ? undefined : 0.6;
      notes.forEach((hz, i) => {
        const take = Math.max(0, Math.round(Math.log2(hz / 110)));
        this.strike(on, {
          take,
          rate: hz / (110 * 2 ** take),
          after: at + i * 0.03,
          loud: loud * vary(0.08),
          long,
          room: 0.45,
        });
      });
    });
  }

  // --- Animals ---

  bark = () => this.strike('bark', { loud: 0.6, rate: vary(0.06) });
  meow = () => this.strike('meow', { loud: 0.45, rate: vary(0.06) });
  quack = () => this.strike('quack', { loud: 0.45, rate: vary(0.06) });
  squeak = () => this.strike('squeak', { loud: 0.3, rate: vary(0.06) });
}

/** The same one for the game and whatever the page does around it. */
export const sound = new Sound();
