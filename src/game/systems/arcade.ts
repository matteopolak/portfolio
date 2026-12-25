/* The minigames: how they open, run, and make way again. */
import { drawHint, wordFor } from '../art/buttons.ts';
import {
  type Actor,
  DARK,
  DOOR,
  OPEN,
  PH,
  Play,
  PW,
  type Key,
  Match,
  type View,
} from '../games/play.ts';
import {
  aside,
  drawFate,
  drawWreck,
  stiff,
  fallOf,
  lossOf,
  stands,
  tidy,
  type Sheet,
} from '../games/wreck.ts';
import {
  cues,
  drawCover,
  drawShift,
  drawWave,
  DRY,
  STAGE,
  waters,
  type Bed,
  type Water,
} from '../games/shifts.ts';
import { rockOf } from '../world/textures.ts';
import { extras } from '../games/extras.ts';
import { bangs, drawParty } from '../games/party.ts';
import { BANNER } from '../art/banner.ts';
import { type Light } from '../engine/light.ts';
import { at, isSolid } from '../world/generate.ts';
import { hash, noise, rgb, T } from '../engine/pix.ts';
import { ease, inside } from '../engine/parts.ts';
import { inks } from '../art/sprites.ts';
import { drawDesk } from '../art/props.ts';
import { type Pose } from '../art/hero.ts';
import { still } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

export class Arcade extends System {
  /** Minigames need the room they were made for. */
  get fixed() {
    return !!this.play || !!this.soon;
  }
  /** The minigame that is on, if there is one. */
  play?: Play;
  /** Ticks until the machine just started makes way for its game. */
  soon?: { id: string; at: { x: number; y: number }; left: number };
  readonly keys = new Set<Key>();
  readonly keysHit = new Set<Key>();
  finger = false;
  tapped = false;
  /** Where the hero was when it began, and what the game has him do. */
  private entry = { x: 0, y: 0, facing: 1 };
  acting?: { pose: Pose; step: number };
  actor?: Actor;
  /** How far the stick is pushed, and the button. */
  desk?: { x: number; y: number; go: number };
  private prize?: { first: boolean };

  /** How far down the picture a game's floor is; phones need their buttons. */
  get low() {
    return this.h > this.w ? 0.62 : 0.8;
  }

  /** The top left corner of a game on the picture. */
  corner(play: Play) {
    if (play.inside)
      return {
        x: this.pen.snap((this.w - PW) / 2),
        y: this.pen.snap(this.h * this.low - PH),
      };
    return {
      x: play.at.x - PW / 2 - this.camera.cam.x,
      y: play.at.y - PH - this.camera.cam.y,
    };
  }

  /** Where he was when another go began. */
  private redo?: { x: number; y: number };

  /** Ends the minigame, as if walking away. */
  quit() {
    this.play?.leave();
  }

  /** The game of a region or of a win, by the id in the log book. */
  gameOf(entry: string) {
    // This win is a project as well, with a room and a game.
    const id = entry === 'moonqwake-space-apps' ? 'moonqwake' : entry;
    const { plays, winPlays } = extras;
    const own = winPlays[id];
    if (own) return { id, look: 'hall-wins', rules: own };
    const rules = plays[id];
    return rules && { id, look: id, rules };
  }

  openPlay(id: string, at: { x: number; y: number }) {
    const game = this.gameOf(id);
    if (!game) return;
    const { me } = this;
    const { rules } = game;
    this.controls.releaseAll();
    this.camera.tour = undefined;
    this.hud.note = undefined;
    this.entry = { x: me.x, y: at.y, facing: me.facing };
    // On whichever side there is floor to walk on.
    const side = me.x < at.x ? -1 : 1;
    const door =
      [at.x + side * 100, at.x - side * 100].find(
        (x) => !this.cave.blocked(x, at.y)
      ) ?? me.x;
    this.events.play?.(true);
    this.sound.unfold();
    this.play = new Play(game.look, rules, at, door, this.sound, (won) => {
      if (!won) {
        this.play?.match.stage.thud(26);
        return this.sound.boom();
      }
      this.sound.win();
      const first = !this.save.won.includes(game.id);
      if (first) this.save.won.push(game.id);
      this.prize = { first: first || !!this.prize?.first };
      this.events.save(this.save);
    });
    // Walks there, however far it is, rather than rush.
    const { match } = this.play;
    const goal = match.round.hero?.().x ?? rules.stand ?? 12;
    this.play.walk = Math.max(
      this.play.back,
      Math.round(Math.abs(at.x - PW / 2 + goal - me.x) / 1.7)
    );
  }

  private rulesOf(play: Play) {
    const text = play.rules.how.join(' ');
    return this.controls.touch
      ? text
          .replace('The arrows or the pointer aim', 'Drag to aim')
          .replace('The arrows move the magnet', 'Drag the magnet')
          .replace('Hold space', 'Hold')
          .replace(/\bspace\b/, 'a tap')
      : this.controls.pad
        ? text.replace(/\bspace\b/, wordFor('A', this.controls.pad))
        : text;
  }

  stepPlay(play: Play) {
    const { me, entry } = this;
    Object.assign(me, still);
    const was = play.phase;
    const hit = this.keysHit.size > 0 || this.tapped;
    play.step({
      held: this.finger ? new Set<Key>([...this.keys, 'go']) : this.keys,
      hit: this.keysHit,
      mouse: this.controls.spot(),
      click: this.tapped,
    });
    this.keysHit.clear();
    this.tapped = false;
    // Stays where he is afterwards, if he can stand there.
    if (
      play.phase === 'close' &&
      was !== 'close' &&
      was !== 'open' &&
      !play.rules.chamber &&
      !this.cave.blocked(me.x, play.at.y)
    )
      this.entry = { x: me.x, y: play.at.y, facing: me.facing };
    if (play.phase !== was) {
      if (play.phase === 'ready') this.sound.banner();
      else if (play.phase === 'close') this.sound.fold();
      if (play.phase === 'ready')
        this.hud.banner = {
          title: play.rules.title.toLowerCase(),
          line: this.rulesOf(play),
          cloth: this.cave.region(play.id).cloth,
          t: 0,
        };
      else if (this.hud.banner)
        this.hud.banner.t = Math.max(this.hud.banner.t, BANNER - 40);
    }
    me.vx = me.vy = me.hurt = 0;
    me.climbing = false;
    if (me.swing > 0) me.swing--;

    const { round } = play.match;
    const stand = play.rules.stand ?? 12;
    const own = round.hero?.();
    const actor: Actor = own ?? { x: stand, y: PH, flip: stand > PW / 2 };
    if (play.caught) {
      // The lift is there in time and brings him down.
      actor.y = PH - (PH - actor.y) * play.held;
      if (play.held < 1) actor.pose = 'stand';
    }
    const drop =
      own && !play.caught && !this.calm
        ? fallOf(play.rules.title, play.broken)
        : 0;
    if (drop && actor.y < PH) {
      // What he stood on is gone.
      const y = Math.min(PH, actor.y + drop);
      Object.assign(actor, { y, pose: y < PH ? 'fall' : 'crouch' });
    }
    this.actor = actor;
    play.grounded = actor.y > PH - 6;
    // Without a part in it, he works the thing from a desk.
    if (own) this.desk = undefined;
    else {
      const desk = (this.desk ??= { x: 0, y: 0, go: 0 });
      const on = play.phase === 'on';
      const way = (a: Key, b: Key) =>
        on ? Number(this.keys.has(b)) - Number(this.keys.has(a)) : 0;
      desk.x += (way('left', 'right') - desk.x) * 0.35;
      desk.y += (way('up', 'down') - desk.y) * 0.35;
      desk.go = on && (hit || this.finger) ? 1 : Math.max(0, desk.go - 0.1);
    }
    const u = play.shown;
    let to = { x: play.door, y: entry.y };
    let go = Math.max(0, Math.min(1, (u * DOOR - 18) / 24));
    if (!play.rules.chamber) {
      to = {
        x: play.at.x - PW / 2 + actor.x,
        y: play.at.y - PH + actor.y,
      };
      go = play.turn;
      // On foot as far as the lift, and the rest of the way with it.
      if (play.rise)
        to.y =
          play.at.y +
          (actor.y - PH) * (play.rules.lift ? 1 : go < 1 ? 0 : play.up);
    }
    // From where the last go left him to where the next one starts.
    if (play.phase !== 'again') this.redo = undefined;
    else {
      this.redo ??= { x: me.x, y: me.y };
      const v = Math.min(1, play.t / play.redo);
      to.x = this.redo.x + (to.x - this.redo.x) * v;
      if (!play.jack) to.y = this.redo.y + (to.y - this.redo.y) * v;
    }
    const x = entry.x + (to.x - entry.x) * go;
    const moving =
      Math.abs(x - me.x) > 0.3 && (go < 1 || play.phase === 'again');
    if (moving) {
      me.facing = Math.sign(x - me.x);
      me.step += Math.abs(x - me.x) * 0.09;
    }
    me.x = x;
    me.y = entry.y + (to.y - entry.y) * go;
    if (play.jack > 0 && play.up < 1 && this.ticks % 9 === 0) this.sound.rung();
    const there = u >= 1 || play.inside;
    if (there) me.facing = actor.flip ? -1 : 1;
    this.acting = {
      pose: moving ? 'run' : there ? (actor.pose ?? 'stand') : 'stand',
      step: there ? (actor.step ?? me.step) : me.step,
    };
    if (play.phase === 'end' && !own) {
      // Jumps for joy, or gets knocked back.
      const won = play.match.over === 'won';
      if (won && bangs(play.rules.title, play.cheer) && !this.calm)
        this.sound.pop();
      if (won && play.t < 130) {
        const hop = Math.abs(Math.sin(play.t / 11));
        this.hop = hop * 13;
        me.y -= this.hop;
        if (hop > 0.15) this.acting.pose = 'jump';
      } else if (!won && play.t < 80)
        this.acting.pose = play.t < 34 ? 'hurt' : 'crouch';
    }
    if (play.phase !== 'end' && this.hop) {
      // Lands first if he was in the air.
      this.hop = Math.max(0, this.hop - 2);
      me.y -= this.hop;
    }
    if (there && actor.pose === 'climb') me.climbing = true;
    if (!play.done) return;

    Object.assign(me, { x: entry.x, y: entry.y, climbing: false });
    me.facing = entry.facing;
    this.camera.focus = { x: me.x, y: me.y };
    this.play = this.acting = this.actor = this.desk = undefined;
    this.redo = undefined;
    tidy();
    this.controls.releaseAll();
    this.controls.pressed.clear();
    // Whoever is holding a direction already walks on.
    for (const action of this.controls.down)
      if (/^(left|right|up|down|run)$/.test(action))
        this.controls.held.add(action);
    this.events.play?.(false);
    const { prize } = this;
    this.prize = undefined;
    if (!prize) return;
    this.litter.drop(
      play.at.x,
      play.at.y - 60,
      prize.first ? 14 : 4,
      this.cave.region(play.id).output
    );
    if (prize.first)
      this.hud.say(
        `${this.save.won.length} of ${Object.keys({ ...extras.plays, ...extras.winPlays }).length} games won`
      );
  }

  /** Whether what is in front of him is still there. */
  fronted({ match, rules }: Play) {
    return match.over !== 'lost' || stands(rules.title);
  }

  /** How far what stands here has made way for a game, from 0 to 1. */
  gone(x: number, y: number, half: number) {
    const { play } = this;
    if (!play || play.rules.chamber) return 0;
    if (Math.abs(y - play.at.y) > 20) return 0;
    if (Math.abs(x - play.at.x) > PW / 2 + half) return 0;
    return play.turn;
  }

  /** How high he is in a jump for joy. */
  private hop = 0;
  /** What stood here, on its way to become a game or back. */
  private leaving: (() => void)[] = [];
  /** Draws something that makes way for a game, piece by piece. */
  yielding(gone: number, draw: () => void) {
    if (!gone) draw();
    else if (gone < 1) this.leaving.push(draw);
  }

  /** How far to the right of a game its things can be seen. */
  private edgeOf({ rules, at, phase }: Play) {
    if (!rules.wide || phase === 'open' || phase === 'close') return 23;
    // Up to the first rock that is in the way of something large.
    let far = 24;
    const free = (high: number) =>
      !this.cave.blocked(at.x + PW / 2 + far, at.y - high);
    while (far < 200 && free(8) && free(28) && free(48)) far += 8;
    return far + 6;
  }
  /** The game as it is, or what is left of it. */
  private drawMatch(play: Play, view: View, match = play.match) {
    const { pen } = this;
    const { broken, rules } = play;
    const { chamber, title } = rules;
    // What is in front of him comes later, unless all of it moves or breaks.
    const all =
      !this.fronted(play) || (!chamber && (play.turn < 1 || !!play.old));
    const whole = () => {
      match.draw(pen, view);
      if (all) match.round.front?.(pen);
    };
    const paint = () =>
      chamber
        ? whole()
        : // Belts end in housings 22 wide, and nothing is seen beyond them.
          inside(pen, -23, -80, PW + 23 + this.edgeOf(play), PH + 80, whole);
    if (match.over !== 'lost' || !broken || this.calm) return paint();
    const box = chamber
      ? { l: view.l, r: view.r, top: view.t, bottom: view.b }
      : { l: -24, r: PW + 24, top: -80 };
    drawWreck(
      pen,
      title,
      aside(
        pen,
        'game',
        {
          l: box.l,
          t: box.top,
          w: box.r - box.l,
          h: (chamber ? view.b : PH) - box.top,
        },
        this.ticks,
        paint,
        { still: stiff(title, broken) }
      ),
      broken,
      box,
      this.cave.region(play.id).rock
    );
  }

  /**
   * A door that nobody has seen: light comes through its seams, and the two
   * halves of the wall slide apart.
   */
  private drawDoor(play: Play, at: { x: number; y: number }, lights: Light[]) {
    const { pen, g } = this;
    const [wide, high] = [34, 44];
    const now = play.shown * DOOR;
    if (!now) return;
    const mid = play.door - this.camera.cam.x;
    const left = pen.snap(mid - wide / 2);
    const floor = pen.snap(at.y);
    const region = this.cave.region(play.id);
    const { glow } = region;
    const seam = Math.min(1, now / 13);
    const open = ease((now - 11) / 24);
    const top = floor - high;
    g.save();
    g.beginPath();
    g.rect(left, top, wide, high);
    g.clip();
    if (open > 0) {
      pen.rect(left, top, wide, high, inks.k);
      for (let i = 0; i < 5; i++) {
        g.globalAlpha = 0.14;
        pen.rect(left + i * 3, top + i * 3, wide - i * 6, high - i * 3, glow);
      }
      g.globalAlpha = 1;
      const slab = rockOf(region);
      const off = open * (wide / 2 - 2);
      for (const side of [0, 1]) {
        const x = left + side * (wide / 2) + (side ? off : -off);
        g.drawImage(slab, side * 17, 20, 17, high, x, top, 17, high);
        pen.rect(side ? x : x + 16, top, 1, high, inks.k);
        pen.rect(side ? x + 1 : x + 15, top, 1, high, region.rock[3]);
        // A handle that nobody had noticed either.
        pen.box(side ? x + 3 : x + 10, floor - 24, 4, 7, '#8d93a6', inks.k);
      }
    }
    g.restore();
    // The seams, up from the floor and over the top.
    const up = Math.min(1, seam * 1.5) * high;
    const over = Math.max(0, seam * 3 - 2) * (wide / 2);
    for (const side of [-1, 1]) {
      const x = side < 0 ? left - 2 : left + wide;
      pen.rect(x, floor - up, 2, up, now < 30 ? glow : '#8d93a6');
      pen.rect(
        side < 0 ? left - 2 : left + wide + 2 - over,
        top - 2,
        over,
        2,
        now < 30 ? glow : '#8d93a6'
      );
    }
    if (open < 0.1) pen.rect(mid - 0.5, floor - up, 1, up, glow);
    for (let i = 0; i < 9; i++) {
      // Dust that it has gathered.
      const age = (now - 12 - (i % 4) * 3) / 26;
      if (age <= 0 || age >= 1) continue;
      pen.rect(
        mid + (hash(i, 1) - 0.5) * (wide + 6),
        top + age * age * high,
        2,
        2,
        region.rock[2 + (i % 2)]
      );
    }
    lights.push({
      x: play.door,
      y: play.at.y - 20,
      r: 80,
      color: rgb(glow),
      power: 0.3 * seam + 0.6 * open,
    });
  }

  /** How far the folded lift is out of the floor. */
  private flat?: number;
  /** A lift on crossed bars that folds away into the floor. */
  private drawJack(play: Play, at: { x: number; y: number }) {
    const { pen, actor } = this;
    if (!actor || !play.rise || (play.rules.lift && !play.caught)) return;
    // Slides out of the floor right before he gets there.
    const { jack } = play;
    const out =
      jack > 0
        ? 1
        : play.phase === 'open'
          ? (play.turn - 0.7) / 0.2
          : play.phase === 'again'
            ? play.t / play.redo
            : (this.flat ?? 0) - 0.1;
    this.flat = Math.max(0, Math.min(1, out));
    const flat = 7 * this.flat;
    // On its way down he comes along.
    const high = (PH - actor.y) * (play.held < 1 ? 1 : jack);
    if (flat <= 0) return;
    const x = pen.snap(at.x - PW / 2 + actor.x);
    const top = pen.snap(at.y - Math.max(high, jack ? 3 : flat - 4));
    inside(pen, x - 24, top - 2, 48, at.y - top + 2, () => {
      const room = at.y - top - 6;
      const n = Math.max(1, Math.round((PH - actor.y) / 26));
      if (room > 2)
        for (const [size, c] of [
          [5, inks.k],
          [3, '#7d879c'],
          [1, '#d7dbe6'],
        ] as const)
          for (let i = 0; i < n; i++) {
            const [a, b] = [i, i + 1].map((k) => at.y - 3 - (room * k) / n);
            // The flatter they are, the further apart their ends.
            const half = Math.sqrt(Math.max(16, 15 ** 2 - (room / n / 2) ** 2));
            pen.line(x - half, a, x + half, b, c, size);
            pen.line(x + half, a, x - half, b, c, size);
          }
      pen.rect(x - 21, at.y - 4, 42, 4, inks.k);
      pen.rect(x - 20, at.y - 3, 40, 2, '#5a6078');
      pen.rect(x - 19, top - 1, 38, 7, inks.k);
      pen.rect(x - 18, top, 36, 5, '#ffc93d');
      pen.rect(x - 18, top, 36, 1, '#fff0a8');
      for (let k = 0; k < 6; k++)
        pen.rect(x - 16 + k * 6, top + 2, 3, 3, '#3a3248');
    });
  }

  /** The game's things in the room, or the door to its chamber. */
  drawPlay(play: Play, x: number, y: number, lights: Light[]) {
    const { pen } = this;
    const at = { x: play.at.x - x, y: play.at.y - y };
    if (play.rules.chamber) {
      this.drawDoor(play, at, lights);
      return;
    }
    const view = { l: 0, t: 0, r: PW, b: PH };
    const desk = (x0 = at.x, y0 = at.y) => {
      const { desk: it, actor } = this;
      if (it && actor)
        drawDesk(pen, x0 - PW / 2 + actor.x, y0, !!actor.flip, it);
    };
    const game = (match?: Match) =>
      pen.at(at.x - PW / 2, at.y - PH, () => this.drawMatch(play, view, match));
    /** On a sheet around its middle, where the camera does not matter. */
    const sheet = (name: 'before' | 'after', match?: Match) => () =>
      aside(pen, name, STAGE, this.ticks, () => {
        pen.at(-PW / 2, -PH, () => this.drawMatch(play, view, match));
        if (!play.old) desk(0, 0);
      });
    type Side = () => Sheet;
    const shift = (before: Side, after: Side, u: number, out = false) =>
      pen.at(at.x, at.y, () =>
        drawShift(pen, before, after, u, {
          title: play.rules.title,
          out,
          again: !!play.old,
          glow: this.cave.region(play.id).glow,
          calm: this.calm,
        })
      );
    if (play.old) {
      const { old } = play;
      shift(sheet('before', old), sheet('after'), play.t / play.redo);
      desk();
    } else if (play.turn === 1) {
      game();
      desk();
    } else if (play.turn > 0) {
      const after = sheet('after');
      const { leaving } = this;
      const cave = () =>
        aside(pen, 'before', STAGE, this.ticks, () =>
          pen.at(-at.x, -at.y, () => {
            for (const draw of leaving) draw();
          })
        );
      if (play.phase === 'close' && !play.early)
        shift(after, cave, 1 - play.turn, true);
      else shift(cave, after, play.turn);
    }
    this.leaving = [];
    this.drawJack(play, at);
    for (const [dx, r] of [
      [0, 200],
      [-90, 130],
      [90, 130],
    ])
      lights.push({
        x: play.at.x + dx,
        y: play.at.y - 70,
        r,
        color: [255, 248, 236],
        power: play.turn,
      });
  }

  /** The place behind the hidden door; it fills the picture. */
  drawChamber(play: Play) {
    const { pen, g, w, h } = this;
    const { doll } = this.hero;
    const { x, y } = this.corner(play);
    const { match, rules } = play;
    const region = this.cave.region(play.id);
    const shown = play.old && play.t < play.redo / 2 ? play.old : match;
    pen.at(x, y, () =>
      this.drawMatch(play, { l: -x, t: -y, r: w - x, b: h - y }, shown)
    );
    if (!rules.floor) {
      const rock = rockOf(region);
      const floor = Math.round(y + PH);
      for (let i = 0; i < w; i += 2) {
        const high = 10 + noise(i / 19, 3) * 22 + noise(i / 5, 8) * 5;
        g.drawImage(rock, i % 160, 0, 2, high, i, 0, 2, high);
        pen.rect(i, high, 2, 2, inks.k);
        for (let k = floor; k < h; k += 80)
          g.drawImage(rock, i % 160, (k - floor) % 160, 2, 80, i, k, 2, 80);
      }
      pen.rect(0, floor, w, 1, inks.k);
      pen.rect(0, floor + 1, w, 2, region.edge[0]);
      pen.rect(0, floor + 3, w, 1, region.edge[1]);
      const spare = (w - PW) / 2 - 62;
      if (spare > 4)
        for (let i = 0; i < floor; i += 2) {
          const wide = spare + (noise(i / 17, 5) - 0.5) * 22;
          g.drawImage(rock, 0, i % 160, wide, 2, 0, i, wide, 2);
          pen.rect(wide, i, 2, 2, inks.k);
          const other = spare + (noise(i / 17, 9) - 0.5) * 22;
          g.drawImage(rock, 0, i % 160, other, 2, w - other, i, other, 2);
          pen.rect(w - other - 2, i, 2, 2, inks.k);
        }
    }
    const { actor } = this;
    if (this.desk && actor)
      drawDesk(pen, x + actor.x, y + actor.y, !!actor.flip, this.desk);
    if (actor && !actor.hide)
      doll.draw(pen, x + actor.x, y + actor.y, {
        flip: actor.flip,
        spin: actor.spin,
        back: actor.pose === 'climb',
        spaced: play.id === 'moonqwake',
        blink: this.ticks % 210 < 8,
      });
    if (this.fronted(play)) pen.at(x, y, () => shown.round.front?.(pen));
  }

  /** Hides the picture while he goes through the hidden door, or back. */
  hide(play: Play) {
    if (!play.rules.chamber) return;
    const now = play.shown * DOOR;
    const off = play.old ? play.t - play.redo / 2 : now - DARK;
    const far = Math.abs(off) / (play.old ? 21 : 26);
    if (far >= 1) return;
    const { me, w, h, pen } = this;
    if (this.calm) {
      pen.g.globalAlpha = 1 - far;
      pen.rect(0, 0, w, h, '#0a070e');
      pen.g.globalAlpha = 1;
      return;
    }
    const at = play.inside
      ? { x: w / 2, y: this.corner(play).y + PH - 40 }
      : {
          x: me.x - this.camera.cam.x,
          y: me.y - this.camera.cam.y - 14,
        };
    const out = play.phase === 'close' ? off < 0 : off > 0;
    // A little longer than the change itself.
    drawCover(
      pen,
      play.rules.title,
      w,
      h,
      Math.min(1, (1 - far) * 1.12),
      out,
      at
    );
  }

  /** Dark all around (x, y), with a round hole; none at 0, all open at 1. */
  pinhole(far: number, x: number, y: number) {
    const { pen, w, h } = this;
    const r = far ** 1.5 * Math.hypot(w, h) * 0.8;
    for (let i = 0; i < h; i += 2) {
      const d = i - y;
      const half = Math.abs(d) < r ? Math.sqrt(r * r - d * d) : 0;
      pen.rect(0, i, Math.max(0, x - half), 2, '#0a070e');
      pen.rect(x + half, i, Math.max(0, w - x - half), 2, '#0a070e');
    }
  }

  /** Words that belong to a game, over everything. */
  drawWords(play: Play) {
    const { pen, w } = this;
    const { touch } = this.controls;
    const { x, y } = this.corner(play);
    const { match, phase } = play;
    // What is left of the party fades when it goes on.
    const leaves = phase === 'close' || phase === 'again';
    const fade = leaves ? 1 - play.t / 18 : 1;
    if (phase === 'open' || fade <= 0) return;
    const { cheer } = play;
    if (cheer && !this.calm) {
      const { round } = play.old ?? match;
      const view = { l: -x, t: -y, r: w - x, b: this.h - y };
      pen.g.save();
      pen.g.globalAlpha = fade;
      pen.at(x, y, () =>
        drawParty(pen, play.rules.title, cheer, view, round.mark?.())
      );
      pen.g.restore();
    }
    if (leaves) return;
    pen.at(x, y, () => match.drawPops(pen));
    const over = phase === 'end';
    if (over) {
      // What a lost game does comes first.
      const won = match.over === 'won';
      const t = play.t - (won ? 6 : 40);
      if (t > 0)
        drawFate(
          pen,
          won,
          won ? '' : lossOf(play.rules.title),
          w / 2,
          y + 66,
          t,
          this.calm
        );
    }
    if (phase !== 'ready' && (!over || play.t < 70)) return;
    const line = over
      ? touch
        ? 'tap to go again, or walk off'
        : this.controls.pad
          ? '{A} to go again, or walk off'
          : 'space to go again, or walk off'
      : touch
        ? 'tap to start'
        : this.controls.pad
          ? '{A} starts, {B} leaves'
          : 'any key starts, Q leaves';
    drawHint(
      pen,
      line,
      w / 2,
      y + PH + 10,
      this.ticks % 60 < 44 ? '#8fffe0' : '#4fa898',
      this.controls.pad ?? 'xbox',
      (left, wide) =>
        pen.box(left - 7, y + PH + 8, wide + 14, 15, '#241a30', inks.k)
    );
  }

  /** In the way of a game that takes place in the room. */
  shows(x: number, y: number) {
    const { play } = this;
    if (
      !play ||
      play.rules.chamber ||
      Math.abs(x - play.at.x) >= PW / 2 + 12 ||
      y <= play.at.y - PH - 10 ||
      y >= play.at.y + 4
    )
      return 1;
    return Math.max(0, Math.min(1, (0.42 - play.shown) / 0.24));
  }

  /** What a game has in front of him. */
  /** A wave that brought a game or took it away, and rolls on after that. */
  private wave?: {
    x: number;
    y: number;
    u: number;
    water: Water;
    bed: Bed;
  };

  /** Starts one when there is one due, and keeps up with the game. */
  private stepWave() {
    const { play, wave } = this;
    this.stepCues();
    const due = play && waters[play.rules.title];
    const opens = play?.phase === 'open';
    const water =
      opens || (play?.phase === 'close' && !play.early)
        ? due?.[opens ? 'in' : 'out']
        : undefined;
    if (play && water && !this.calm) {
      const u = opens ? play.turn : 1 - play.turn;
      if (wave) wave.u = u;
      else {
        this.wave = { ...play.at, u, water, bed: this.bedAt(play.at) };
        this.sound.rumble(1.8);
      }
      // Where it breaks on the rock.
      if (wave && u > 0.8 && u - 1 / OPEN <= 0.8) this.sound.splash();
    } else if (wave && (wave.u += 1 / OPEN) > DRY) this.wave = undefined;
  }

  /** What is heard and felt while it becomes another thing. */
  private stepCues() {
    const { play } = this;
    if (!play || play.early || this.calm) return;
    const opens = play.phase === 'open';
    if (!opens && play.phase !== 'close') return;
    const due = cues[play.rules.title]?.[opens ? 'in' : 'out'];
    if (!due) return;
    const u = opens ? play.turn : 1 - play.turn;
    const before = u - 1 / (opens ? play.walk : play.back);
    for (const { at, noise, shake = 0 } of due) {
      if (before >= at || u < at) continue;
      this.sound[noise]();
      this.camera.shake = Math.max(this.camera.shake, shake);
    }
  }

  /** How the water can run from there: along the floor, and down holes. */
  private bedAt({ x, y }: { x: number; y: number }): Bed {
    const solid = (tx: number, ty: number) =>
      isSolid(this.cave.world.tiles[at(tx, ty)]);
    const [mid, base] = [Math.floor(x / T), Math.floor((y - 1) / T)];
    const cols = new Map<number, { floor: number; roof: number }>();
    for (const way of [-1, 1]) {
      let row = base;
      for (let i = 0; i < 34; i++) {
        const tx = mid + i * way;
        // Up a step of two at the most.
        for (let up = 0; up < 2 && solid(tx, row); up++) row--;
        if (solid(tx, row)) break;
        let low = row;
        while (low < row + 14 && !solid(tx, low + 1)) low++;
        let high = row;
        while (high > base - 15 && !solid(tx, high - 1)) high--;
        cols.set(tx, { floor: (low + 1) * T - y, roof: high * T - y });
        // Beyond a hole it goes on where it was.
        if (low - row < 3) row = low;
      }
    }
    return (dx) => cols.get(Math.floor((x + dx) / T));
  }

  drawFront({ x, y }: Frame) {
    const { pen, wave } = this;
    if (
      this.play &&
      !this.play.rules.chamber &&
      this.play.turn === 1 &&
      this.fronted(this.play) &&
      !this.play.old
    )
      pen.at(this.play.at.x - PW / 2 - x, this.play.at.y - PH - y, () =>
        this.play?.match.round.front?.(pen)
      );
    if (wave)
      pen.at(wave.x - x, wave.y - y, () =>
        drawWave(pen, wave.water, wave.u, wave.bed)
      );
  }

  draw({ x, y, lights }: Frame) {
    if (this.play) this.drawPlay(this.play, x, y, lights);
  }

  lead() {
    const { play } = this;
    if (play) this.stepPlay(play);
    return !!play;
  }

  /** A machine that was started makes way for its game a moment later. */
  tick() {
    this.stepWave();
    const { soon } = this;
    if (!soon || --soon.left > 0) return;
    this.soon = undefined;
    if (!this.me.dead && !this.trips.jump) this.openPlay(soon.id, soon.at);
  }
}
