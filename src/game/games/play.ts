/*
 * The minigames' frame. A game happens in the cave itself: its things stand on
 * the floor where the machine was, in a space of 240 by 140 pixels whose bottom
 * is the floor, or, if it needs more room, in a chamber behind a hidden door.
 * The hero is part of it. The games themselves are in plays-*.ts. Each can also
 * play itself, which is how `node --test` knows that all of them can be won.
 */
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
    'clink' | 'commit' | 'dig' | 'bounce' | 'hurt' | 'swing' | 'boom' | 'pitch'
  >;
  t: number;
  score: number;
  goal: number;
  lives: number;
  /** Ticks since it was won, for whatever celebrates. */
  won: number;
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
export const AGAIN = 48;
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

  private get length() {
    return this.rules.chamber ? DOOR : this.phase === 'open' ? this.walk : OPEN;
  }

  /** From 0, the cave as it was, to 1, ready to play. */
  get shown() {
    const u = Math.min(1, this.t / this.length);
    return this.phase === 'open' ? u : this.phase === 'close' ? 1 - u : 1;
  }

  /** Whether the hero is through the door. */
  get inside() {
    return !!this.rules.chamber && this.shown * DOOR > DARK;
  }

  leave() {
    if (this.phase === 'close') return;
    // Turns around where it is.
    const left = 1 - this.shown;
    this.early = left > 0;
    this.to('close');
    this.t = Math.round(left * this.length);
  }

  step(input: Input) {
    this.t++;
    if (this.cheer) this.cheer++;
    const go = input.hit.size > 0 || input.click;
    if (this.phase === 'open') {
      if (this.t >= this.length) this.to('ready');
    } else if (this.phase === 'ready') {
      if (!go) return;
      this.sound.clink();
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
      if (this.t > 40 && (input.hit.has('go') || input.click)) {
        this.old = this.match;
        this.match = this.fresh();
        this.sound.clink();
        this.to('again');
      } else if (
        this.t > 320 ||
        (this.t > 25 && ['left', 'right'].some((k) => input.hit.has(k as Key)))
      )
        this.leave();
    } else if (this.phase === 'again') {
      if (this.t < AGAIN) return;
      this.old = undefined;
      this.broken = this.cheer = 0;
      this.to('ready');
    } else if (this.t >= this.length) this.done = true;
  }
}
