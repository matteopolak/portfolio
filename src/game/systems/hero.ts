/* How he moves: walks, climbs, jumps, rolls, dives and falls. */
import { DOOR } from '../games/play.ts';
import { drawJump, drawBook } from '../cast/actors.ts';
import { items } from '../cast/items.ts';
import { drawThrown } from '../cast/shots.ts';
import { isSolid, MAP_W, Tile } from '../world/generate.ts';
import { T } from '../engine/pix.ts';
import { BEAT, hot, type Platform } from '../world/platforms.ts';
import { ease } from '../engine/parts.ts';
import { inks } from '../art/sprites.ts';
import type { Matter } from '../engine/audio.ts';
import {
  Doll,
  bootFire,
  drawJet,
  GRAB,
  HELD,
  REACH,
  ROOM,
  type Pose,
} from '../art/hero.ts';
import type { Fixture } from '../world/types.ts';
import {
  GROUND,
  INTO,
  SHUT,
  still,
  HALF,
  TALL,
  CAN_JUMP,
} from '../world/measures.ts';
import { System, type Frame } from './system.ts';

/** Ticks for which a picture of him in a dash stays. */
const GHOST = 18;
/** The boots burn for this long, and a press shorter than that is a jump. */
const FUEL = 80;
const TAP = 9;

/** He, and all there is to know about what he is doing. */
export const makeBody = () => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  facing: 1,
  air: 0,
  wish: 0,
  climbing: false,
  /** Has let go of a ladder and is falling. */
  free: false,
  drop: 0,
  swing: 0,
  dir: [1, 0] as [number, number],
  hurt: 0,
  hp: 4,
  step: 0,
  dead: 0,
  shield: 0,
  /** Jumps left in the air, fuel for the boots, ticks of a dash. */
  jumps: 1,
  fuel: 0,
  /** Ticks the jump key has been down in the air, with the boots on. */
  fire: 0,
  /** A jump that keeps its height although the key is up. */
  whole: false,
  dash: 0,
  dashed: false,
  /** Jumps that were left when he did. */
  kept: 0,
  /** Ticks after a jump off a ladder in which it is not grabbed again. */
  off: 0,
  /** Runs until the key is let go, after a double tap. */
  run: false,
  on: undefined as Platform | undefined,
  /** Ticks left of a roll. */
  roll: 0,
  /** How far he has turned over, in radians; 0 is upright. */
  spin: 0,
  /** Throws himself forward, or straight down once `hang` is over. */
  dive: '' as '' | 'dive' | 'slam',
  hang: 0,
  /** The side of a wall he slides down, and ticks he was thrown off one. */
  wall: 0,
  kick: 0,
  /** Ticks in which his knees give after a landing. */
  land: 0,
  duck: false,
  /** Ticks until he can roll again, and his tool is ready again. */
  tired: 0,
  wait: 0,
  /** Ticks for which the tool is in his hand, and where it points. */
  show: 0,
  point: 0,
  /** Ticks until what he throws leaves his hand, and since it did. */
  wind: 0,
  threw: 99,
  /** Ticks since it came back into his hand. */
  caught: 99,
  /** Ticks without a scratch. */
  well: 0,
});

export class Hero extends System {
  /** The tile, or just the direction, of the swing under way. */
  mark?: { tx: number; ty: number } | 'air';
  spawn = { x: 0, y: 0 };
  blocks = 0;
  /** Where he was in a dash, fading. */
  ghosts: {
    x: number;
    y: number;
    left: number;
    art: HTMLCanvasElement;
  }[] = [];
  readonly doll = new Doll();

  get hearts() {
    const { items: owned, beaten } = this.save;
    return (owned.includes('heart') ? 5 : 4) + beaten.length;
  }

  has(item: Fixture) {
    return this.save.items.includes(item);
  }

  /** Something hits him from the side that `from` is on, and takes `power`. */
  hurt(from: number, power = 1) {
    const { me } = this;
    if (
      me.hurt > 0 ||
      me.dead ||
      this.trips.jump ||
      this.arcade.play ||
      this.logbook.book
    )
      return;
    if (this.stall.market || this.voyage.riding || this.trips.door) return;
    me.well = 0;
    me.hurt = 80;
    me.vx = me.x < from ? -2.6 : 2.6;
    me.vy = -2.8;
    me.climbing = false;
    Object.assign(me, still);
    if (this.has('shield') && me.shield <= 0) {
      me.shield = 600;
      this.sound.clink();
      this.hud.tint = { left: 24, color: '#5a9af0' };
      this.litter.burst(me.x, me.y - 8, 10, ['#3568c8', '#ffc93d', '#fff4dc']);
      return;
    }
    this.sound.hurt();
    this.hud.tint = { left: 32 + power * 6, color: '#e0202c' };
    if (!this.calm) this.camera.shake = power > 1 ? 14 : 6;
    if (power > 1) {
      this.sound.stomp();
      me.vx *= 1.5;
      this.litter.burst(me.x, me.y - 10, 10, ['#ff6a5a', '#fff4dc'], 2.6);
    }
    // Up here nothing can take the last one.
    me.hp = Math.max(this.cave.danger ? 0 : 1, me.hp - power);
    if (me.hp > 0) return;
    me.dead = 1;
    const lost = Math.min(12, Math.floor(this.save.commits / 5));
    this.litter.earn(-lost);
    this.litter.burst(me.x, me.y - 8, lost + 6, ['#5ec26a', '#2e7d4f'], 3);
  }

  stepHero(t: number) {
    const { me } = this;
    const { held, pressed } = this.controls;
    if (me.dead) {
      if (++me.dead > 70) this.trips.rescue();
      return;
    }
    if (me.hurt > 0) me.hurt--;
    if (me.shield > 0) me.shield--;
    if (me.drop > 0) me.drop--;
    if (me.off > 0) me.off--;
    if (me.tired > 0) me.tired--;
    if (me.wait > 0) me.wait--;
    if (me.show > 0) me.show--;
    me.threw++;
    me.caught++;
    if (me.wind > 0 && --me.wind === 0) this.tools.letGo();
    // Hearts grow back where it is safe.
    if (++me.well > 420 && me.hp < this.hearts && !this.cave.danger) {
      me.well = 180;
      me.hp++;
      this.sound.heart();
      this.litter.burst(me.x, me.y - 16, 6, ['#ff6a88', '#fff4dc'], 1.2);
    }
    me.wish = pressed.has('jump') ? CAN_JUMP : me.wish - 1;
    const region = this.game.place
      ? this.cave.region(this.game.place.id)
      : undefined;
    const pull = region?.gravity ?? 1;
    const swimming =
      this.cave.tile(me.x, me.y - 6) === Tile.liquid &&
      region?.liquid === 'water';
    if (swimming && !this.wet) this.sound.splash();
    this.wet = swimming;
    const gravity = 0.27 * pull * (swimming ? 0.35 : 1);
    const stunned = me.hurt > 62;

    // Carried along.
    if (me.on) {
      const { dx, dy, belt } = me.on;
      if (!me.on.on) me.on = undefined;
      else {
        if (!this.cave.blocked(me.x + dx + belt, me.y)) me.x += dx + belt;
        if (!this.cave.blocked(me.x, me.y + dy)) me.y += dy;
      }
    }

    const way = stunned
      ? 0
      : me.kick > 0
        ? Math.sign(me.vx)
        : (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    // With the mouse he can walk one way and dig the other way.
    const aside = me.swing > 0 && me.dash === 0 && this.mark ? me.dir[0] : 0;
    if (aside || way) me.facing = aside || way;
    const run = held.has('run') || me.run;
    const top = swimming ? 1.1 : run && !me.climbing ? 2.9 : 1.85;
    this.tumble(way, swimming, stunned);
    // Going faster than he runs, he keeps most of it.
    const fastest = way * me.vx > top;
    if (!me.roll && !me.dive)
      me.vx +=
        (way * top - me.vx) *
        (stunned
          ? 0.03
          : fastest
            ? me.air
              ? 0.02
              : 0.09
            : me.air > 0 && !me.climbing
              ? 0.15
              : 0.24);
    if (me.air === 0 && way * me.vx < -1.2 && this.ticks % 3 === 0)
      this.litter.burst(me.x + way * 4, me.y, 1, ['#d7dbe6', '#a8a2b4'], 0.7);
    if (Math.abs(me.vx) < 0.04) me.vx = 0;

    if (
      (pressed.has('run') || pressed.has('dodge')) &&
      this.has('dash') &&
      me.air > 2 &&
      !me.dashed &&
      !me.climbing &&
      !stunned
    ) {
      me.dashed = true;
      me.dash = 10;
      me.kept = me.jumps;
      me.spin = me.roll = 0;
      me.dive = '';
      if (way) me.facing = way;
      this.sound.dash();
      this.litter.burst(me.x, me.y - 8, 8, ['#8fffe0', '#fff4dc'], 1.4);
    }
    if (me.dash > 0) {
      // Leaves pictures of himself behind.
      if (me.dash % 3 === 1 && !this.calm)
        this.ghosts.push({
          x: me.x,
          y: me.y,
          left: GHOST,
          art: this.doll.silhouette(this.pen.fine, me.facing < 0, '#5ce0d0'),
        });
      me.dash--;
      me.vx = me.facing * 5.2;
      me.vy = 0;
      if (me.dash === 0) me.vx = me.facing * 2.4;
      else if (me.dash % 2)
        this.litter.burst(me.x - me.facing * 6, me.y - 9, 1, ['#8fffe0'], 0.4);
    }

    const upDown = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    if (
      !me.climbing &&
      !stunned &&
      me.off === 0 &&
      // After letting go only `up` catches a rung again.
      (me.free ? upDown < 0 : upDown) &&
      (this.cave.onLadder() || (upDown > 0 && this.cave.onLadder(me.y + 3)))
    ) {
      me.climbing = true;
      Object.assign(me, { roll: 0, spin: 0, dive: '', on: undefined });
      if (me.free) this.sound.clink();
      me.free = false;
    }
    if (me.air === 0) me.free = false;
    if (me.climbing) {
      if (!this.cave.onLadder() && !this.cave.onLadder(me.y + 3))
        me.climbing = false;
      else {
        me.vy = upDown * (run ? 2 : 1.2);
        // Whenever a hand takes hold.
        const from = GRAB - (upDown > 0 ? HELD : 0);
        const hold = (y: number) => Math.floor((y - from) / REACH);
        if (hold(me.y + me.vy) !== hold(me.y)) this.sound.rung();
        me.vx = 0;
        // Holds on to the middle; left and right only step off.
        me.x += (this.cave.rungs() - me.x) * 0.35;
        const aside =
          (pressed.has('left') || pressed.has('right') || !upDown) && way;
        if (aside && !this.cave.blocked(me.x + way * 9, me.y - 4)) {
          me.climbing = false;
          me.off = 16;
          me.vx = way * 2.2;
          me.vy = -2.6;
          me.air = CAN_JUMP;
        } else if (
          upDown < 0 &&
          !this.cave.onLadder(me.y - 4) &&
          !this.cave.blocked(me.x, Math.floor((me.y - 1) / T) * T)
        ) {
          // Up the last rung, and onto the floor there.
          me.y = Math.floor((me.y - 1) / T) * T;
          me.climbing = false;
          me.vy = 0;
        }
      }
    }
    if (me.climbing && me.wish > 0 && upDown > 0) {
      // Lets go, and drops down the shaft.
      Object.assign(me, { climbing: false, free: true, wish: 0, vy: 1.6 });
      me.air = CAN_JUMP;
    } else if (me.wish > 0 && (me.air < CAN_JUMP || me.climbing || swimming)) {
      if (
        held.has('down') &&
        me.air === 0 &&
        (me.on || this.cave.tile(me.x, me.y + 2) === Tile.ledge)
      )
        me.drop = 12;
      else {
        // Off a ladder it is a hop to the side, not a flight up the shaft.
        const hop = me.climbing ? 0.72 : 1;
        if (me.climbing) {
          me.off = 20;
          me.vx = way * 2;
        }
        me.vy = -5.4 * hop * (pull < 1 ? 0.8 : 1) * (swimming ? 0.6 : 1);
        // Out of a roll it is a long one.
        if (me.roll) me.vx = me.facing * 3.9;
        me.roll = me.land = 0;
        this.sound.jump();
        this.litter.burst(me.x, me.y, 3, ['#d7dbe6'], 0.8);
      }
      me.wish = 0;
      me.air = CAN_JUMP;
      me.climbing = false;
      me.on = undefined;
    } else if (pressed.has('jump') && me.wall && !stunned) {
      // Kicks himself off the wall.
      me.vy = -5.1 * (pull < 1 ? 0.8 : 1);
      me.vx = -me.wall * 3.3;
      me.facing = -me.wall;
      me.kick = 9;
      this.litter.burst(
        me.x + me.wall * 5,
        me.y - 6,
        6,
        ['#d7dbe6', '#a8a2b4'],
        1.2
      );
      Object.assign(me, { wall: 0, wish: 0, jumps: 1, dashed: false });
      this.sound.jump();
    } else if (pressed.has('jump') && !stunned && me.dive !== 'slam') {
      // With the boots on it takes a moment to tell a tap from a flight.
      if (this.has('jets') && me.fuel > 0 && !me.climbing) {
        me.fire = 1;
        me.wish = 0;
      } else if (me.jumps > 0) this.leap(pull);
    }
    if (me.air === 0 || me.climbing || swimming)
      Object.assign(me, { jumps: 1, fuel: FUEL, dashed: false, fire: 0 });
    if (stunned || me.wall) me.fire = 0;
    if (me.vy >= 0) me.whole = false;
    const flies = me.fire > 0 && this.fly(held.has('jump'), pull);
    if (!me.climbing && !me.dash && !flies && !me.hang) {
      me.vy = Math.min(
        swimming ? 1.4 : me.dive === 'slam' ? 9 : me.wall ? 1.1 : 6,
        me.vy + gravity
      );
      if (
        me.vy < -1.6 &&
        !held.has('jump') &&
        !me.whole &&
        me.hurt < 60 &&
        !me.dive &&
        !me.kick
      )
        me.vy += 0.35 * pull;
    }

    // Sideways.
    if (!this.cave.blocked(me.x + me.vx, me.y)) me.x += me.vx;
    else {
      // Walk up a lip of a few pixels, such as a column that is a bit higher.
      while (!this.cave.blocked(me.x + Math.sign(me.vx), me.y))
        me.x += Math.sign(me.vx);
      me.vx = 0;
      me.roll = 0;
    }
    me.x = Math.max(T + HALF, Math.min((MAP_W - 1) * T - HALF, me.x));

    // Up and down.
    const before = me.y;
    const fast = me.vy;
    let landed: Platform | undefined;
    let down = false;
    let y = me.y + me.vy;
    if (me.vy < 0) {
      if (this.cave.blocked(me.x, y)) {
        y = Math.ceil((y - TALL) / T) * T + TALL;
        if (this.cave.blocked(me.x, y)) y = before;
        me.vy = 0;
      }
    } else {
      const feet = Math.floor(y / T);
      const edge = feet * T;
      if (before <= edge + 0.01 && y >= edge) {
        const under = [me.x - HALF, me.x + HALF - 0.01].map((px) =>
          this.cave.tile(px, edge + 1)
        );
        const ladder =
          this.cave.tile(me.x, edge + 1) === Tile.ladder &&
          this.cave.tile(me.x, edge - 2) !== Tile.ladder;
        const soft = under.includes(Tile.ledge) || (ladder && !me.climbing);
        if (
          under.some(isSolid) ||
          (soft && me.drop === 0 && !(ladder && upDown > 0))
        ) {
          y = edge;
          down = true;
        }
      }
      if (me.drop === 0 && !me.climbing)
        for (const p of this.cave.platforms) {
          if (!p.on || me.x + HALF <= p.x || me.x - HALF >= p.x + p.w) continue;
          const reach = p === me.on ? 6 : 3;
          if (before <= p.y + reach && y >= p.y && p.y <= (down ? y : 1e9)) {
            y = p.y;
            down = true;
            landed = p;
          }
        }
    }
    me.y = y;
    me.on = landed;
    if (landed) landed.ridden = true;
    // The launch pad is a little higher than the ground, with a ramp up to it.
    const pad = this.voyage.padAt(me.x);
    if (
      pad &&
      me.vy >= 0 &&
      before <= GROUND + 0.01 &&
      y >= GROUND - pad - (me.air === 0 ? 3 : 0)
    ) {
      me.y = GROUND - pad;
      down = true;
    }
    if (down) {
      if (fast > 3 && me.air > 8) {
        this.sound.land(this.under(), Math.min(1, fast / 6));
        this.litter.burst(me.x, me.y, 4, ['#d7dbe6'], 1);
        me.land = Math.min(12, Math.round(fast * 2));
      }
      if (me.dive === 'slam') this.slam();
      else if (me.dive) this.tuck();
      me.dive = '';
      if (landed?.kind === 'bounce') {
        me.vy = held.has('jump') ? -7 : -4.6;
        landed.timer = 9;
        me.on = undefined;
        me.air = CAN_JUMP;
        this.sound.bounce();
      } else {
        me.vy = 0;
        me.air = 0;
        if (landed?.kind === 'beat' && me.on && fast > 1)
          this.sound.note(landed.index + Math.floor(t / BEAT));
      }
      me.climbing = me.climbing && !isSolid(this.cave.tile(me.x, me.y + 1));
      if (
        !landed &&
        region &&
        me.hurt === 0 &&
        this.game.place &&
        !this.game.place.lair &&
        Math.abs(me.y % T) < 2 &&
        this.cave.tile(me.x, me.y - 2) === Tile.air
      )
        this.spawn = { x: me.x, y: me.y };
    } else me.air++;
    if (down && way)
      // Backwards if he looks the other way.
      me.step +=
        0.16 *
        Math.max(1, Math.abs(me.vx) / 1.85) ** 0.7 *
        (me.vx * me.facing < 0 ? -1 : 1);

    // Things that hurt.
    const inside = this.cave.tile(me.x, me.y - 3);
    if (inside === Tile.spikes && me.vy >= 0 && me.y % T > 5)
      this.hurt(me.x + me.facing);
    if (inside === Tile.liquid && region?.liquid && region.liquid !== 'water')
      this.hurt(me.x + me.facing);
    for (const p of this.cave.platforms) {
      if (
        (p.kind !== 'laser' && p.kind !== 'flame') ||
        me.y > p.y + 2 ||
        me.y < p.y - 60 ||
        !hot(p, t)
      )
        continue;
      if (
        p.kind === 'laser'
          ? Math.abs(me.x - p.x - p.w / 2) < 6
          : me.y > p.y - 26 &&
            me.x > p.x + 12 &&
            me.x < p.x + p.w &&
            Math.abs(((me.x - p.x - 24 + 18) % 36) - 18) < 7
      )
        this.hurt(me.x + me.facing);
    }

    if (me.swing > 0) {
      me.swing--;
      if (me.swing === 9) this.strike();
    }
    if (
      (this.controls.digging || this.controls.poked) &&
      me.swing === 0 &&
      !stunned
    ) {
      const aimed = this.controls.aimed();
      if (aimed) {
        const { way, rock } = aimed;
        me.swing = 15;
        me.dir =
          Math.abs(way.y) > Math.abs(way.x) * 1.2
            ? [0, Math.sign(way.y)]
            : [Math.sign(way.x) || 1, 0];
        if (
          !me.climbing &&
          me.dash === 0 &&
          (me.dir[0] || (!held.has('left') && !held.has('right'))) &&
          Math.abs(aimed.to.x - me.x) > 3
        )
          me.facing = Math.sign(way.x);
        this.mark = rock ?? 'air';
        this.sound.swing();
      }
    }
    this.controls.poked = false;
    if (pressed.has('switch')) this.tools.next();
    if (
      (held.has('throw') || pressed.has('throw')) &&
      me.wait === 0 &&
      !stunned &&
      !me.dive
    )
      this.tools.toss();
    // A quick tap can be over before this tick.
    if (
      (held.has('dig') || this.controls.pressed.has('dig')) &&
      me.swing === 0 &&
      !stunned
    ) {
      this.mark = undefined;
      me.swing = 15;
      me.dir = held.has('down')
        ? [0, 1]
        : held.has('up') && !me.climbing
          ? [0, -1]
          : [me.facing, 0];
      this.sound.swing();
    }
    this.hands.reach();
  }

  /** Rolls, dives, and what walls are good for. */
  private tumble(way: number, swimming: boolean, stunned: boolean) {
    const { me } = this;
    const { held, pressed } = this.controls;
    const free = !stunned && !me.climbing && !swimming;
    const down = pressed.has('down') && free;
    // Without a dash it is a dive.
    const dodge = pressed.has('dodge') && free;
    const leaps = dodge && !this.has('dash');
    if (me.land > 0) me.land--;
    if (me.kick > 0) me.kick--;
    if (me.hang > 0 && --me.hang === 0) me.vy = 7;
    if (me.spin > 0) {
      me.spin += me.dive === 'slam' ? 0.42 : me.roll ? 0.27 : 0.32;
      if (me.spin >= Math.PI * 2) me.spin = 0;
    }
    const below = this.cave.onLadder(me.y + 3) || this.cave.onLadder();
    me.duck = held.has('down') && me.air === 0 && !way && !below;
    if (me.roll > 0) {
      me.roll--;
      if (me.air === 0) {
        me.vx = me.facing * (2 + (me.roll / 26) * 1.9);
        if (me.roll % 5 === 0)
          this.litter.burst(me.x - me.facing * 5, me.y, 1, ['#d7dbe6'], 0.6);
      }
      if (stunned) me.roll = 0;
      if (me.roll === 0) me.tired = 14;
    } else if (me.air === 0 && !me.tired && (dodge || (down && !below && way)))
      this.tuck();
    else if (
      me.air > 4 &&
      !me.dive &&
      !me.free &&
      (leaps || (down && !below))
    ) {
      me.roll = me.dash = 0;
      if (way || leaps) {
        me.dive = 'dive';
        me.facing = way || me.facing;
        me.vx = me.facing * 4.3;
        me.vy = Math.min(me.vy, -1.7);
        me.spin = 0;
      } else {
        // Turns over once on the spot, then comes down like a hammer.
        me.dive = 'slam';
        me.hang = 14;
        me.vx = me.vy = 0;
        me.spin = 0.01;
      }
      this.sound.swing();
      this.litter.burst(me.x, me.y - 8, 5, ['#fff4dc', '#ffc93d'], 1.2);
    }
    if (stunned) me.dive = '';
    if (me.dive === 'slam') me.vx = 0;
    else if (me.dive && this.ticks % 3 === 0)
      this.litter.burst(me.x - me.facing * 8, me.y - 7, 1, ['#fff4dc'], 0.4);

    const side = me.kick || me.dive || stunned || swimming ? 0 : way;
    const holds = (up: number) =>
      isSolid(this.cave.tile(me.x + side * 6, me.y - up));
    me.wall =
      side && me.air > 3 && me.vy > 0 && !me.climbing && holds(2) && holds(12)
        ? side
        : 0;
    if (!me.wall) return;
    me.facing = side;
    me.spin = 0;
    if (this.ticks % 6 === 0)
      this.litter.burst(
        me.x + side * 5,
        me.y - 10,
        1,
        ['#d7dbe6', '#a8a2b4'],
        0.5
      );
  }

  /** Into a roll, the way he is going. */
  private tuck() {
    const { me } = this;
    if (Math.abs(me.vx) > 0.4) me.facing = Math.sign(me.vx);
    me.roll = 26;
    me.spin = 0.01;
    me.land = 0;
    this.sound.roll();
    this.litter.burst(me.x, me.y, 4, ['#d7dbe6'], 1);
  }

  /** What is right under him breaks, and what is near gets thrown back. */
  private slam() {
    const { me } = this;
    this.sound.boom();
    if (!this.calm) this.camera.shake = 9;
    me.land = 16;
    me.spin = 0;
    for (const way of [-1, 1])
      for (let i = 0; i < 6; i++)
        this.litter.burst(
          me.x + way * (4 + i * 4),
          me.y - 1,
          1,
          ['#d7dbe6', '#fff4dc'],
          1.4
        );
    this.cave.dig(Math.floor(me.x / T), Math.floor((me.y + 4) / T), 2);
    for (const f of this.combat.foes)
      if (Math.abs(f.x - me.x) < 34 && Math.abs(f.y - me.y) < 22)
        this.combat.beat(f, Math.sign(f.x - me.x) || 1);
  }

  private strike() {
    const { me } = this;
    const [dx, dy] = me.dir;
    const hx = me.x + dx * 13;
    const hy = me.y - 8 + dy * 15;
    let hit = false;
    for (const f of this.combat.foes)
      if (
        !f.dead &&
        Math.abs(f.x - hx) < 9 + f.w / 2 &&
        Math.abs(f.y - f.h / 2 - hy) < 9 + f.h / 2
      ) {
        this.combat.beat(f, Math.sign(f.x - me.x) || 1);
        hit = true;
      }
    if (this.combat.wound(hx, hy, 8, 1)) hit = true;
    for (const shot of this.combat.shots)
      if (!shot.mine && Math.hypot(shot.x - hx, shot.y - hy) < 13 + shot.r) {
        this.combat.parry(shot);
        hit = true;
      }
    if (hit) return;
    const { mark } = this;
    if (mark && mark !== 'air') {
      this.cave.dig(mark.tx, mark.ty);
      if (this.has('drill')) this.cave.dig(mark.tx + dx, mark.ty + dy);
      return;
    }
    if (mark) return;
    if (dy) {
      const x = Math.floor(me.x / T);
      const y = Math.floor((dy > 0 ? me.y + 4 : me.y - TALL - 6) / T);
      if (this.cave.dig(x, y) && this.has('drill')) this.cave.dig(x, y + dy);
    } else {
      const x = Math.floor((me.x + dx * 11) / T);
      const row = Math.floor((me.y - 6) / T);
      if (this.has('drill')) {
        // A way through for all of it, two tiles deep.
        const head = Math.floor((me.y - TALL) / T);
        for (const tx of [x, x + dx])
          for (const ty of new Set([row, head])) this.cave.dig(tx, ty);
      } else if (
        !this.cave.dig(x, row) &&
        Math.floor((me.y - TALL) / T) !== row
      )
        this.cave.dig(x, row - 1);
    }
  }

  /** The second jump, in the air. */
  private leap(pull: number) {
    const { me } = this;
    Object.assign(me, { spin: 0.01, dive: '', wish: 0, dash: 0 });
    me.jumps--;
    me.vy = -4.9 * (pull < 1 ? 0.8 : 1);
    this.sound.jump();
    this.litter.burst(me.x, me.y, 7, ['#8fffe0', '#fff4dc'], 1.4);
  }

  /** On the boots, for as long as the key is held. False once they are out. */
  private fly(held: boolean, pull: number) {
    const { me } = this;
    if (!held) {
      if (me.fire < TAP && me.jumps > 0) {
        this.leap(pull);
        me.whole = true;
      }
      me.fire = 0;
      return false;
    }
    if (++me.fire === TAP) Object.assign(me, { jumps: 0, spin: 0, dive: '' });
    if (--me.fuel <= 0) {
      me.fire = 0;
      this.sound.cough();
      this.litter.burst(me.x, me.y, 6, ['#8a8494', '#5a5468'], 0.9);
      return false;
    }
    // Catches his fall first, then up.
    me.vy += (-2.9 - me.vy) * (me.vy > 0 ? 0.16 : 0.09);
    this.sound.engine(0.2);
    if (me.fuel % 4 === 0)
      this.litter.burst(me.x, me.y + 5, 1, ['#c8c0d0', '#ffc848'], 0.8);
    return true;
  }

  /** In a dash, or still flying on from it. */
  private get dashing() {
    const { me } = this;
    return (
      me.dash > 0 ||
      (me.dashed &&
        me.air > 0 &&
        !me.wall &&
        me.jumps === me.kept &&
        me.vx * me.facing > 1.7 &&
        me.vy > -0.1 &&
        me.vy < 2)
    );
  }

  pose(): Pose {
    const { me } = this;
    if (me.hurt >= 62) return 'hurt';
    if (me.climbing) return 'climb';
    if (me.dive === 'dive') return 'dive';
    if (this.dashing) return 'dash';
    if (me.fire > 2) return 'stand';
    if (me.spin > 0) return 'roll';
    if (me.dive) return 'slam';
    if (this.chops && Math.abs(me.vx) < 0.6)
      return me.dir[1] > 0 ? 'stoop' : 'stretch';
    if (me.wall) return 'wall';
    if (me.air === 0 && Math.abs(me.vx) < 0.6 && (me.duck || me.land > 0))
      return 'crouch';
    if (me.air > 3) return me.vy < 0.4 ? 'jump' : 'fall';
    return Math.abs(me.vx) > 0.35 ? 'run' : 'stand';
  }

  /** Corners around the rock that the mouse would dig. */
  drawMark(x: number, y: number) {
    const { me, pen } = this;
    if (
      this.controls.touch ||
      this.controls.pad ||
      this.arcade.play ||
      this.trips.jump ||
      me.dead
    )
      return;
    const rock = this.controls.aimed()?.rock;
    if (!rock) return;
    const left = rock.tx * T - x;
    const top = rock.ty * T - y;
    for (const [cx, cy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      for (const [grow, color] of [
        [1, inks.k],
        [0, '#fff4dc'],
      ] as const) {
        const px = left + cx * (T - 4);
        const py = top + cy * (T - 4);
        pen.rect(
          px - grow,
          top + cy * (T - 1) - grow,
          4 + grow * 2,
          1 + grow * 2,
          color
        );
        pen.rect(
          left + cx * (T - 1) - grow,
          py - grow,
          1 + grow * 2,
          4 + grow * 2,
          color
        );
      }
  }

  /** Whether he digs straight up or down, with both hands. */
  get chops() {
    return this.me.swing > 0 && this.me.dir[1] !== 0 && !this.me.climbing;
  }

  /** How far such a blow has come: up first, down hard, and halfway back. */
  get blow() {
    const u = 1 - this.me.swing / 15;
    if (u < 0.14) return 0.4 * (1 - u / 0.14);
    if (u < 0.4) return ((u - 0.14) / 0.26) ** 2;
    return u < 0.72 ? 1 : 1 - (0.6 * (u - 0.72)) / 0.28;
  }

  /** Where the pick is on its way down, from straight up. */
  get swinging() {
    const { me } = this;
    const u = 1 - (me.swing - 2) / 13;
    const base = me.dir[1] > 0 ? 2.2 : me.dir[1] < 0 ? -0.9 : 0.55;
    return base - 2.2 + Math.min(1, u * 1.8) * 2.2;
  }

  drawHero(x: number, y: number) {
    const { me, pen, g } = this;
    const { art } = this.game;
    const { play } = this.arcade;
    if (me.dead > 1 || this.trips.jump || this.trips.waiting) return;
    if (play && play.shown === 1 && this.arcade.actor?.hide) return;
    // Walks into the dark of the door.
    const gone = play?.rules.chamber
      ? Math.max(0, Math.min(1, (play.shown * DOOR - 42) / 16))
      : this.trips.door
        ? Math.max(0, 1 - Math.abs(this.trips.door.t - INTO - SHUT) / 14)
        : 0;
    if (gone === 1) return;
    if (gone) {
      const { doll } = this;
      g.save();
      g.globalAlpha = 1 - gone;
      doll.draw(pen, me.x - x, me.y - y, { back: true });
      g.restore();
      return;
    }
    if (me.hurt > 0 && me.hurt < 62 && me.hurt % 8 < 4) return;
    const px = me.x - x;
    const py = me.y - y;
    const flip = me.facing < 0;
    for (const { x: gx, y: gy, left, art: was } of this.ghosts) {
      g.save();
      g.globalAlpha = (left / GHOST) ** 1.6 * 0.6;
      g.drawImage(was, gx - x - ROOM, gy - y - ROOM - 8, ROOM * 2, ROOM * 2);
      g.restore();
    }
    if (this.dashing)
      drawJet(
        pen,
        px,
        py,
        flip,
        this.ticks,
        me.dash > 0 ? 1 : Math.max(0, 1 - me.vy / 1.2)
      );
    if (me.fire > 0)
      pen.at(px, py, () => {
        if (flip) g.scale(-1, 1);
        bootFire(pen, 0, Math.min(1, me.fire / 6), this.ticks / 60);
      });
    // What is left for them, behind his back.
    if (this.has('jets') && me.air > 0 && me.fuel < FUEL && !me.climbing) {
      const high = Math.ceil((me.fuel / FUEL) * 12);
      const bx = px - me.facing * 11 - 1.5;
      pen.rect(bx - 1, py - 16, 5, 14, inks.k);
      pen.rect(
        bx,
        py - 3 - high,
        3,
        high,
        high > 4 || this.ticks % 10 < 5 ? '#ffc848' : '#ff6a5a'
      );
    }
    if (me.swing > 2 && !this.chops) {
      g.save();
      g.translate(px, py - 10);
      if (flip) g.scale(-1, 1);
      g.rotate(this.swinging);
      g.drawImage(art.pick, 2, -10);
      g.restore();
    }
    const { tool } = this.tools;
    const arm = this.tools.throwing;
    const thrown = tool && tool !== 'blaster' ? tool : undefined;
    // Behind him while he reaches back.
    if (thrown && arm !== undefined && me.wind > 0) {
      const hand = this.tools.handAt(arm);
      drawThrown(
        pen,
        thrown,
        px + hand.x,
        py + hand.y,
        me.facing * (arm * 0.35)
      );
    }
    if (me.show > 0 && tool && me.swing <= 2)
      pen.at(px + me.facing * 6, py - 8, () => {
        // Kicks back a little when it goes off.
        const kick = Math.max(0, me.show - 10);
        if (flip) g.scale(1, -1);
        g.rotate(flip ? -me.point : me.point);
        const it = art[items[tool].art];
        g.drawImage(it, 1 - kick, -it.height / 2);
      });
    this.doll.draw(pen, px, py, {
      flip,
      back: me.climbing,
      spaced: this.game.place?.id === 'moonqwake',
      blink: this.ticks % 210 < 8,
      spin: me.spin,
    });
    if (this.chops) {
      // In front of him: over his head, and down between his feet; or up.
      const [hx, hy] = this.doll.hand;
      const { blow } = this;
      pen.at(px, py, () => {
        if (flip) g.scale(-1, 1);
        g.translate(hx, hy);
        g.rotate(me.dir[1] > 0 ? -1.5 + blow * 3.7 : -1.7 + blow * 0.95);
        g.drawImage(art.pick, -3, -art.pick.height + 3);
      });
    }
    // Caught, and put away on his back.
    if (thrown === 'boomerang' && arm !== undefined && me.caught < 14) {
      const hand = this.tools.handAt(arm);
      const u = ease(Math.max(0, me.caught - 5) / 8);
      drawThrown(
        pen,
        thrown,
        px + hand.x * (1 - u) - me.facing * 4 * u,
        py + hand.y * (1 - u) - 11 * u,
        me.facing * (1 - u) * 1.2
      );
    }
    if (this.logbook.book)
      drawBook(this.pen, this.logbook.book, me.facing, px, py);
    else if (this.has('shield') && me.shield <= 0)
      pen.sprite(art.shield, px + me.facing * 5, py - 2, { flip });
  }

  /** Him, or what he is while on a trip. */
  draw({ x, y }: Frame) {
    const { pen, me } = this;
    if (this.trips.jump)
      drawJump(pen, this.trips.jump, me, this.doll, x, y, {
        ticks: this.ticks,
        calm: this.calm,
      });
    else if (!this.voyage.riding) this.drawHero(x, y);
  }

  lead() {
    if (!this.trips.waiting) this.stepHero(this.ticks / 60);
    return true;
  }

  /** What he stands on. */
  private under(): Matter {
    const { me } = this;
    this.sound.cave = me.y > GROUND + 8 ? 0.8 : 0.12;
    if (me.on) return 'wood';
    if (this.voyage.padAt(me.x) && me.y <= GROUND) return 'metal';
    const tile = this.cave.tile(me.x, me.y + 2);
    if (tile === Tile.plank || tile === Tile.ledge || tile === Tile.ladder)
      return 'wood';
    if (me.y <= GROUND + 1) return 'grass';
    return this.cave.matter(me.x, me.y + 2);
  }

  /** Whether he was in the water a tick ago. */
  private wet = false;

  /** His body, whoever it is that moves it. */
  tick() {
    const { me } = this;
    const t = this.ticks / 60;
    const { acting } = this.arcade;
    const { book } = this.logbook;
    this.doll.step(
      this.voyage.riding
        ? this.voyage.ride.pose
        : acting
          ? acting.pose
          : book
            ? 'stand'
            : this.pose(),
      acting
        ? acting.step
        : me.climbing || this.voyage.riding
          ? me.y
          : this.chops
            ? this.blow
            : me.step,
      t,
      this.voyage.riding
        ? this.voyage.ride.reach
        : book
          ? 1.2
          : this.chops
            ? me.dir[1] > 0
              ? 3 - this.blow * 2.7
              : 2.1 + this.blow * 0.9
            : me.swing > 2
              ? 2.6 - this.swinging
              : this.tools.throwing !== undefined
                ? this.tools.throwing
                : this.arcade.desk &&
                    acting?.pose === 'stand' &&
                    (this.arcade.play?.shown ?? 0) > 0.9
                  ? 1.05 + this.arcade.desk.y * 0.12 - this.arcade.desk.go * 0.3
                  : undefined
    );
    // Heard right when a foot comes down.
    const { planted } = this.doll;
    if (
      planted !== undefined &&
      !this.voyage.riding &&
      !this.arcade.play?.inside
    )
      this.sound.step(this.under(), planted);
    for (const ghost of this.ghosts) ghost.left--;
    this.ghosts = this.ghosts.filter(({ left }) => left > 0);
  }
}
