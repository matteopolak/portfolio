/*
 * The minigames' frame. A game happens in the cave itself: its things stand on
 * the floor where the machine was, in a space of 240 by 140 pixels whose bottom
 * is the floor, or, if it needs more room, in a chamber behind a hidden door.
 * The hero is part of it. The games themselves are in plays-*.ts. Each can also
 * play itself, which is how `node --test` knows that all of them can be won.
 */
import { breaks } from './wreck.ts';
import type { Sound } from '../engine/audio.ts';
import type { Pose } from '../art/hero.ts';
import { ease, K } from '../engine/parts.ts';
import { random, type Pen } from '../engine/pix.ts';

export const PW = 240;
export const PH = 140;

export type Key = 'left' | 'right' | 'up' | 'down' | 'go';

export interface Input {
  held: ReadonlySet<Key>;
  /** Went down this tick. */
  hit: ReadonlySet<Key>;
  /** Where the pointer is in the game, if there is one. */
  mouse?: { x: number; y: number };
  click: boolean;
}

/** What a game can use and change. */
export interface Stage {
  readonly random: () => number;
  readonly int: (a: number, b: number) => number;
  readonly pick: <Item>(list: readonly Item[]) => Item;
  readonly sound: Pick<
    Sound,
    | 'clink'
    | 'commit'
    | 'dig'
    | 'bounce'
    | 'hurt'
    | 'swing'
    | 'boom'
    | 'pitch'
    | 'plop'
    | 'propeller'
    | 'jets'
    | 'step'
    | 'strike'
    | 'press'
    | 'ball'
  >;
  t: number;
  score: number;
  goal: number;
  lives: number;
  /** Ticks since it was won, for whatever celebrates. */
  won: number;
  /** How far a lift of the game's own has brought him up from the floor. */
  up: number;
  /** One more point, with a word at (x, y); enough of them win. */
  good: (x: number, y: number, text?: string) => void;
  /** One heart less; none left loses. */
  bad: (x: number, y: number, text?: string) => void;
  pop: (x: number, y: number, text: string, color: string) => void;
  /** Something heavy came down. */
  thud: (ticks: number) => void;
  end: (won: boolean) => void;
}

/** What can be seen, around the 240 by 140 of the game. */
export interface View {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** Where the hero is and what he does; his feet are at (x, y). */
export interface Actor {
  x: number;
  y: number;
  flip?: boolean;
  pose?: Pose;
  step?: number;
  /** Around his middle; forward is positive. */
  spin?: number;
  hide?: boolean;
}

export interface Round {
  step: (input: Input) => void;
  /** Without a chamber, only what stands in the room. */
  draw: (pen: Pen, view: View) => void;
  /** In front of the hero. */
  front?: (pen: Pen) => void;
  /** Left out, he stands at a desk at `stand`. */
  hero?: () => Actor;
  /** Where the thing is that throws the confetti, if it has its own. */
  mark?: () => { x: number; y: number };
  /** The keys it would hold right now. */
  bot: () => readonly Key[];
}

export interface Rules {
  title: string;
  /** What to do, in one or two short lines. */
  how: readonly string[];
  goal: number;
  lives: number;
  /** Where the hero stands if he is not in the game. */
  stand?: number;
  /** He gets up to his place on a lift that belongs to the game. */
  lift?: boolean;
  /**
   * Something comes from the right, from behind the next rock. That many pixels
   * beyond the 240 have to be seen, also on a phone.
   */
  wide?: number;
  /** Ticks for the way in and the way out, if there is more to see. */
  slow?: number;
  /** Behind a door, with walls of its own. */
  chamber?: boolean;
  /** Paints the floor of the chamber too. */
  floor?: boolean;
  start: (stage: Stage) => Round;
}

interface Pop {
  x: number;
  y: number;
  text: string;
  color: string;
  t: number;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const NONE: ReadonlySet<Key> = new Set();
const silent = {
  clink() {},
  commit() {},
  dig() {},
  bounce() {},
  hurt() {},
  swing() {},
  boom() {},
  pitch() {},
  press() {},
  ball() {},
  plop() {},
  propeller() {},
  jets() {},
  step() {},
  strike() {},
};

/** One go at a game. */
const IDLE: Input = { held: NONE, hit: NONE, click: false };

export class Match {
  readonly stage: Stage;
  readonly round: Round;
  over?: 'won' | 'lost';
  pops: Pop[] = [];
  shake = 0;
  private jolt = 0;
  private after = 0;
  private last: ReadonlySet<Key> = NONE;

  constructor(rules: Rules, seed: number, sound?: Stage['sound']) {
    const rnd = random(seed);
    const shake = () => (this.shake = 14);
    // Once it is over nothing counts any more.
    const over = () => !!this.over;
    const show = (pop: Pop) => this.pops.push(pop);
    const finish = (won: boolean) => (this.over ??= won ? 'won' : 'lost');
    this.stage = {
      random: rnd,
      int: (a, b) => a + Math.floor(rnd() * (b - a + 1)),
      pick: (list) => list[Math.floor(rnd() * list.length)],
      sound: sound ?? silent,
      t: 0,
      score: 0,
      goal: rules.goal,
      lives: rules.lives,
      won: 0,
      up: 1,
      good(x, y, text = '+1') {
        if (over()) return;
        this.score++;
        this.sound.commit();
        this.pop(x, y, text, '#8fe06a');
        if (this.score >= this.goal) this.end(true);
      },
      bad(x, y, text = 'no!') {
        if (over()) return;
        this.lives--;
        this.sound.hurt();
        this.pop(x, y, text, '#ff7a6a');
        shake();
        if (this.lives <= 0) this.end(false);
      },
      pop(x, y, text, color) {
        show({ x, y, text, color, t: 0 });
      },
      thud: (ticks) => {
        this.jolt = ticks;
      },
      end(won) {
        finish(won);
      },
    };
    this.round = rules.start(this.stage);
  }

  step(input: Input) {
    for (const pop of this.pops) pop.t++;
    this.pops = this.pops.filter(({ t }) => t < 45);
    if (this.shake > 0) this.shake--;
    if (this.jolt > 0) this.jolt--;
    // Afterwards all that still moves slows down, and stops.
    if (this.over) {
      const t = ++this.after;
      if (this.over === 'won') this.stage.won = t;
      if (t > 90 || t % Math.ceil((t + 1) / 24)) return;
    }
    this.stage.t++;
    this.round.step(this.over ? IDLE : input);
  }

  /** Plays by itself for one tick. */
  auto() {
    const held = new Set(this.round.bot());
    const hit = new Set([...held].filter((key) => !this.last.has(key)));
    this.last = held;
    this.step({ held, hit, click: false });
  }

  draw(p: Pen, view: View) {
    p.at(
      this.shake ? Math.sin(this.shake * 2.4) * this.shake * 0.2 : 0,
      this.jolt ? Math.sin(this.jolt * 2.1) * this.jolt * 0.3 : 0,
      () => this.round.draw(p, view)
    );
  }

  drawPops(p: Pen) {
    for (const { x, y, text, color, t } of this.pops) {
      p.g.save();
      p.g.globalAlpha = Math.min(1, (45 - t) / 15);
      p.text(text, x, y - 8 - ease(t / 40) * 14, color, {
        align: 'center',
        outline: K,
      });
      p.g.restore();
    }
  }
}

/** How long it takes to get in and out, in ticks. */
export const OPEN = 76;
/** From one go to the next. */
const AGAIN = 48;
export const DOOR = 96;
/** When the picture is black, on the way through the door. */
export const DARK = 62;

export class Play {
  /**
   * On the way in, waiting for a key, playing, over, put back for another go,
   * on the way out.
   */
  phase: 'open' | 'ready' | 'on' | 'end' | 'again' | 'close' = 'open';
  match: Match;
  /** The go before this one, while it makes way. */
  old?: Match;
  /** Ticks since it broke down; stays there until it is put back. */
  broken = 0;
  /** Ticks since it was won, until all of that has faded. */
  cheer = 0;
  /** Sent back before it was all there: then it goes the way it came. */
  early = false;
  /** Ticks in this phase. */
  t = 0;
  done = false;
  /** How long a lift takes to bring him up to where he starts, if he has to. */
  rise: number;
  /** Whether he is down on the floor now, whatever the game was like. */
  grounded = false;
  /** Another go starts from there, so the lift has to fetch him again. */
  private low = false;
  /** Wants to go as soon as the lift has set him down. */
  private leaving = false;
  /** Ticks since it let go of him. */
  private stood = 0;
  readonly id: string;
  readonly rules: Rules;
  /** Where on the floor of the cave its middle is. */
  readonly at: { x: number; y: number };
  /** The hidden door, if it has one. */
  readonly door: number;
  private readonly sound: Stage['sound'];
  private readonly ended: (won: boolean) => void;

  constructor(
    id: string,
    rules: Rules,
    at: { x: number; y: number },
    door: number,
    sound: Stage['sound'],
    ended: (won: boolean) => void
  ) {
    this.id = id;
    this.rules = rules;
    this.at = at;
    this.door = door;
    this.sound = sound;
    this.ended = ended;
    this.match = this.fresh();
    const { round, stage } = this.match;
    const high = rules.chamber ? 0 : PH - (round.hero?.().y ?? PH);
    this.rise = high > 14 ? Math.round(20 + high * 0.28) : 0;
    if (this.rise) stage.up = 0;
  }

  private fresh() {
    return new Match(this.rules, Math.floor(Math.random() * 1e9), this.sound);
  }

  private to(phase: Play['phase']) {
    this.phase = phase;
    this.t = 0;
  }

  /** Ticks until he is at his place in a game without a chamber. */
  walk = OPEN;
  /** And from one go to the next. */
  get redo() {
    return this.rules.slow ? this.rules.slow * 0.6 : AGAIN;
  }
  /** And until all of it is gone again. */
  get back() {
    return this.rules.slow ?? OPEN;
  }

  private get length() {
    if (this.rules.chamber) return DOOR;
    return this.rise + (this.phase === 'open' ? this.walk : this.back);
  }

  /** From 0, the cave as it was, to 1, ready to play. */
  get shown() {
    const u = Math.min(1, this.t / this.length);
    return this.phase === 'open' ? u : this.phase === 'close' ? 1 - u : 1;
  }

  /** The same, but only for the things around him: before he is lifted up. */
  get turn() {
    const { rise, length, shown } = this;
    return rise ? Math.min(1, (shown * length) / (length - rise)) : shown;
  }
  /** How long before he goes down the lift comes up to fetch him. */
  private get fetch() {
    return this.rules.lift ? 0 : this.rise * 0.4;
  }
  /** How far up the lift has brought him, from 0 to 1. */
  get up() {
    const { rise, length, shown, fetch } = this;
    if (this.phase === 'again' && this.low)
      return ease(clamp((this.t - this.redo) / rise));
    if (!rise || shown === 1) return 1;
    const long = this.phase === 'close' ? rise - fetch : rise;
    return ease(clamp((shown * length - length + rise) / long));
  }
  /** When the lift is up to catch him, if what he stands on breaks. */
  private get rescue() {
    if (this.phase !== 'end' || !this.rise || this.match.over !== 'lost')
      return;
    return breaks(this.rules.title);
  }
  /** Whether the lift is there for him after a game that broke down. */
  get caught() {
    return this.rescue !== undefined;
  }
  /** How far up it still has him then: down on the floor it is 0. */
  get held() {
    const { rescue = Infinity, rise, t } = this;
    return 1 - ease(clamp((t - rescue - 4) / rise));
  }
  /** Whether it is on its way with him, and nothing else can happen. */
  private get busy() {
    return this.caught && this.held > 0;
  }

  /** How far up the lift is, with him or without. */
  get jack() {
    const { rise, phase, t, fetch, rescue } = this;
    if (rescue !== undefined) return t < rescue ? ease(t / rescue) : this.held;
    if (!rise || this.rules.lift) return 0;
    if (phase === 'close') return t < fetch ? ease(t / fetch) : this.up;
    if (phase === 'open' || (phase === 'again' && this.low)) return this.up;
    return 1 - ease(clamp(this.stood / (rise * 0.5)));
  }

  /** Whether the hero is through the door. */
  get inside() {
    return !!this.rules.chamber && this.shown * DOOR > DARK;
  }

  leave() {
    if (this.phase === 'close') return;
    // Only once he is down.
    if (this.busy) {
      this.leaving = true;
      return;
    }
    // He is down already.
    if (this.phase === 'end' && this.grounded) this.rise = 0;
    // Turns around where it is.
    const left = 1 - this.turn;
    const { up } = this;
    this.early = left > 0;
    this.to('close');
    this.t = Math.round(left * (this.length - this.rise));
    if (left) this.t += this.rise;
    // On his way up already: down again from there.
    else if (up < 1)
      this.t = Math.round(this.rise - (this.rise - this.fetch) * up);
  }

  step(input: Input) {
    this.t++;
    if (this.cheer) this.cheer++;
    if (this.phase !== 'open') this.stood++;
    this.match.stage.up = this.up;
    const go = input.hit.size > 0 || input.click;
    if (this.phase === 'open') {
      if (this.t >= this.length) this.to('ready');
    } else if (this.phase === 'ready') {
      if (!go) return;
      this.sound.press();
      this.to('on');
    } else if (this.phase === 'on') {
      this.match.step(input);
      if (!this.match.over) return;
      this.ended(this.match.over === 'won');
      if (this.match.over === 'won') this.cheer = 1;
      this.to('end');
    } else if (this.phase === 'end') {
      this.match.step(input);
      if (this.match.over === 'lost') this.broken++;
      if (this.busy) return;
      if (this.leaving) return this.leave();
      if (this.t > 40 && (input.hit.has('go') || input.click)) {
        this.old = this.match;
        this.match = this.fresh();
        this.sound.press();
        this.low = this.grounded && this.rise > 0;
        this.to('again');
        this.match.stage.up = this.up;
      } else if (
        this.t > 320 ||
        (this.t > 25 && ['left', 'right'].some((k) => input.hit.has(k as Key)))
      )
        this.leave();
    } else if (this.phase === 'again') {
      if (this.t < this.redo + (this.low ? this.rise : 0)) return;
      if (this.low) this.stood = 0;
      this.low = false;
      this.old = undefined;
      this.broken = this.cheer = 0;
      this.to('ready');
    } else if (this.t >= this.length) this.done = true;
  }
}
