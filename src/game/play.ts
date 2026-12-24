/*
 * The minigames' frame: a screen of 240 by 140 pixels with a title card, a
 * score, hearts and an ending. The games themselves are in plays-*.ts. Each can
 * also play itself: that is the demo behind the title card, and how
 * `node --test` knows that all of them can be won.
 */
import type { Sound } from './audio.ts';
import { CREAM, ease, inside, K } from './parts.ts';
import { random, type Pen } from './pix.ts';

export const PW = 240;
export const PH = 140;

export type Key = 'left' | 'right' | 'up' | 'down' | 'go';

export interface Input {
  held: ReadonlySet<Key>;
  /** Went down this tick. */
  hit: ReadonlySet<Key>;
  /** Where the pointer is on the screen, if there is one. */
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
  /** One more point, with a word at (x, y); enough of them win. */
  good: (x: number, y: number, text?: string) => void;
  /** One heart less; none left loses. */
  bad: (x: number, y: number, text?: string) => void;
  pop: (x: number, y: number, text: string, color: string) => void;
  end: (won: boolean) => void;
}

export interface Round {
  step: (input: Input) => void;
  draw: (pen: Pen) => void;
  /** The keys it would hold right now. */
  bot: () => readonly Key[];
}

export interface Rules {
  title: string;
  /** What to do, in one or two short lines. */
  how: readonly string[];
  goal: number;
  lives: number;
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

/** One go at a game, without the frame around it. */
export class Match {
  readonly stage: Stage;
  readonly round: Round;
  over?: 'won' | 'lost';
  pops: Pop[] = [];
  shake = 0;
  private last: ReadonlySet<Key> = NONE;

  constructor(rules: Rules, seed: number, sound?: Stage['sound']) {
    const rnd = random(seed);
    const shake = () => (this.shake = 14);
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
      good(x, y, text = '+1') {
        this.score++;
        this.sound.commit();
        this.pop(x, y, text, '#8fe06a');
        if (this.score >= this.goal) this.end(true);
      },
      bad(x, y, text = 'no!') {
        this.lives--;
        this.sound.hurt();
        this.pop(x, y, text, '#ff7a6a');
        shake();
        if (this.lives <= 0) this.end(false);
      },
      pop(x, y, text, color) {
        show({ x, y, text, color, t: 0 });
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
    if (this.over) return;
    this.stage.t++;
    this.round.step(input);
  }

  /** Plays by itself for one tick. */
  auto() {
    const held = new Set(this.round.bot());
    const hit = new Set([...held].filter((key) => !this.last.has(key)));
    this.last = held;
    this.step({ held, hit, click: false });
  }

  draw(p: Pen) {
    p.at(
      this.shake ? Math.sin(this.shake * 2.4) * this.shake * 0.2 : 0,
      0,
      () => this.round.draw(p)
    );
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

/** The whole thing: card, countdown, game and ending. */
export class Play {
  phase: 'card' | 'count' | 'on' | 'end' = 'card';
  match: Match;
  /** Ticks in this phase. */
  t = 0;
  /** 0 to 1 while it opens. */
  shown = 0;
  closing = false;
  readonly id: string;
  readonly rules: Rules;
  private readonly colors: readonly [string, string];
  private readonly sound: Stage['sound'];
  private readonly ended: (won: boolean, score: number) => void;

  constructor(
    id: string,
    rules: Rules,
    colors: readonly [string, string],
    sound: Stage['sound'],
    ended: (won: boolean, score: number) => void
  ) {
    this.id = id;
    this.rules = rules;
    this.colors = colors;
    this.sound = sound;
    this.ended = ended;
    this.match = this.fresh();
  }

  private fresh(sound?: Stage['sound']) {
    return new Match(this.rules, Math.floor(Math.random() * 1e9), sound);
  }

  private to(phase: Play['phase']) {
    this.phase = phase;
    this.t = 0;
  }

  step(input: Input) {
    this.t++;
    this.shown += ((this.closing ? 0 : 1) - this.shown) * 0.2;
    const go = input.hit.has('go') || input.click;
    if (this.phase === 'card') {
      this.match.auto();
      if (this.match.over) this.match = this.fresh();
      // Not with the blow that started the machine.
      if (go && this.t > 20) {
        this.match = this.fresh(this.sound);
        this.sound.clink();
        this.to('count');
      }
    } else if (this.phase === 'count') {
      if (this.t % 26 === 1) this.sound.pitch(440, 0.1, 0.3);
      if (this.t > 78) {
        this.sound.pitch(880, 0.2, 0.3);
        this.to('on');
      }
    } else if (this.phase === 'on') {
      this.match.step(input);
      if (this.match.over) {
        this.ended(this.match.over === 'won', this.match.stage.score);
        this.to('end');
      }
    } else {
      this.match.step(input);
      if (go && this.t > 45) this.to('card');
    }
  }

  /** The screen with its top left corner at the origin. */
  draw(p: Pen, touch: boolean) {
    const { match, phase, rules } = this;
    const [back, ink] = this.colors;
    const { score, goal, lives } = match.stage;
    p.box(-8, -24, PW + 16, PH + 32, '#4a3a4a', K, '#8a7486', '#2a1e2c');
    p.box(-4, -20, PW + 8, 17, back, K);
    p.head(rules.title, 2, -16, ink);
    if (phase !== 'card') {
      const count = `${score} / ${goal}`;
      p.text(count, PW - 22, -18, ink, { align: 'right' });
      const left = PW - 30 - p.width(count);
      for (let i = 0; i < Math.min(8, rules.lives); i++) {
        const c = i < lives ? '#f0506c' : '#5a4a5e';
        const x = left - i * 10;
        p.rect(x - 7, -16, 9, 5, K);
        p.rect(x - 6, -11, 7, 1, K);
        p.rect(x - 5, -10, 5, 1, K);
        p.rect(x - 4, -9, 3, 1, K);
        p.rect(x - 6, -15, 3, 3, c);
        p.rect(x - 2, -15, 3, 3, c);
        p.rect(x - 6, -13, 7, 2, c);
        p.rect(x - 5, -11, 5, 1, c);
        p.rect(x - 4, -10, 3, 1, c);
      }
    }
    p.box(PW - 12, -18, 13, 13, '#c83a34', K, '#ff8a7a');
    p.line(PW - 8, -14, PW - 4, -10, CREAM, 1);
    p.line(PW - 4, -14, PW - 8, -10, CREAM, 1);
    p.rect(-1, -1, PW + 2, PH + 2, K);
    inside(p, 0, 0, PW, PH, () => {
      match.draw(p);
      if (phase === 'on') return;
      p.g.save();
      p.g.globalAlpha = phase === 'count' ? 0.25 : 0.62;
      p.rect(0, 0, PW, PH, K);
      p.g.restore();
      if (phase === 'count') {
        const left = 3 - Math.floor((this.t - 1) / 26);
        p.head(String(Math.max(1, left)), PW / 2, 48, CREAM, {
          align: 'center',
          scale: 3,
          outline: K,
        });
        return;
      }
      const won = match.over === 'won';
      const title =
        phase === 'card' ? rules.title : won ? 'You did it' : 'So close';
      p.head(
        title,
        PW / 2,
        26,
        won || phase === 'card' ? '#ffc93d' : '#ff9a8a',
        {
          align: 'center',
          scale: p.width(title, 2) < PW - 20 ? 2 : 1,
          outline: K,
        }
      );
      const lines =
        phase === 'card' ? rules.how : [`${Math.min(score, goal)} of ${goal}`];
      lines.forEach((line, i) =>
        p.text(
          touch
            ? line.replace('Hold space', 'Hold').replace(/\bspace\b/, 'a tap')
            : line,
          PW / 2,
          60 + i * 13,
          CREAM,
          {
            align: 'center',
            outline: K,
          }
        )
      );
      if (this.t % 60 < 42)
        p.text(
          phase === 'card'
            ? touch
              ? 'tap to start'
              : 'space to start, esc to leave'
            : touch
              ? 'tap to go again'
              : 'space to go again, esc to leave',
          PW / 2,
          112,
          '#8fffe0',
          { align: 'center', outline: K }
        );
    });
  }

  /** Whether a click is on the cross. */
  static cross = ({ x, y }: { x: number; y: number }) =>
    x > PW - 16 && x < PW + 6 && y < 0 && y > -24;
}
