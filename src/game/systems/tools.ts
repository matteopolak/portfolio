/* What he throws, places and swings. */
import { items, pause, tools, type Tool } from '../cast/items.ts';
import { makeShot } from '../cast/shots.ts';
import { at, isSolid, MAP_W, SKY, Tile } from '../world/generate.ts';
import { T } from '../engine/pix.ts';
import { ease } from '../engine/parts.ts';
import { inks } from '../art/sprites.ts';
import { HALF, TALL } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

/** How long he reaches back before a throw, in ticks. */
const WIND = 7;

export class Tools extends System {
  /** The tool in his hand: the last one he took, or any he has. */
  get tool(): Tool | undefined {
    const { tool, items: owned } = this.save;
    return (
      tools.find((t) => t === tool && owned.includes(t)) ??
      tools.find((t) => owned.includes(t))
    );
  }

  /** Takes out the next tool. */
  next() {
    const mine = tools.filter((tool) => this.hero.has(tool));
    if (!mine.length) return this.hud.say('No tools yet: the shop has some');
    const now = mine[(mine.indexOf(this.tool as Tool) + 1) % mine.length];
    this.save.tool = now;
    this.me.show = 40;
    this.hud.say(items[now].name);
    this.sound.press();
  }

  /** Whether there is something to aim with. */
  get aims() {
    return (
      !!this.tool && !this.me.dead && !this.arcade.play && !this.stall.market
    );
  }

  /** Which way he aims, as a step of length one. */
  private heading({ x, y }: { x: number; y: number }) {
    const { me } = this;
    const { aim, cursor, held } = this.controls;
    let to = { x: me.facing, y: 0 };
    if (aim) to = { ...aim };
    else if (cursor && !this.controls.pad)
      to = {
        x: this.camera.cam.x + cursor.x * this.w - x,
        y: this.camera.cam.y + cursor.y * this.h - y,
      };
    else if (held.has('up'))
      to = { x: held.has('left') || held.has('right') ? me.facing : 0, y: -1 };
    const far = Math.hypot(to.x, to.y) || 1;
    return { x: to.x / far, y: to.y / far };
  }

  /** Where an arc goes, from the hero: the stick, the cursor, or straight on. */
  private throwTo() {
    const { me } = this;
    const { aim, cursor } = this.controls;
    let to = {
      x: me.facing * 90,
      y: this.controls.held.has('up') ? -70 : 0,
    };
    if (aim) to = { x: aim.x * 170, y: aim.y * 170 };
    else if (cursor)
      to = {
        x: this.camera.cam.x + cursor.x * this.w - me.x,
        y: this.camera.cam.y + cursor.y * this.h - me.y + 9,
      };
    // The arc that gets there: a steady pace, and as much lift as gravity takes.
    const ticks = Math.max(8, Math.min(70, Math.hypot(to.x, to.y) / 4.6));
    const vx = to.x / ticks;
    const vy = to.y / ticks - 0.075 * (ticks + 1);
    const slow = Math.min(1, 8 / Math.hypot(vx, vy));
    return { x: me.x, y: me.y - 9, vx: vx * slow, vy: vy * slow };
  }

  /** Uses the tool: throws, fires or drops it. */
  toss() {
    const { me, tool } = this;
    if (!tool) return this.next();
    if (me.wait > 0 || me.wind > 0) return;
    if (tool === 'boomerang' && this.combat.shots.some((s) => s.look === tool))
      return;
    me.wait = pause[tool];
    const from = this.throwTo();
    const to = this.heading(from);
    if (to.x) me.facing = Math.sign(to.x);
    me.point = Math.atan2(to.y, to.x);
    if (tool !== 'blaster') {
      // Reaches back first, see `letGo`.
      me.show = 0;
      me.wind = WIND;
      // The stick is let go before that, so this is where it goes.
      this.toward = this.controls.aim ? { from, to } : undefined;
      return;
    }
    me.show = 16;
    this.sound.zap();
    this.combat.shots.push(
      makeShot({
        look: 'beam',
        x: from.x + to.x * 10,
        y: from.y + to.y * 8,
        vx: to.x * 7.5,
        vy: to.y * 7.5,
        mine: true,
        r: 4,
        power: 0.5,
        life: 46,
      })
    );
  }

  /** Where the stick pointed when he reached back. */
  private toward?: {
    from: { x: number; y: number; vx: number; vy: number };
    to: { x: number; y: number };
  };

  /** His arm while he throws or catches, forward from hanging straight down. */
  get throwing() {
    const { me } = this;
    if (me.wind > 0) {
      const u = ease((WIND - me.wind + 1) / WIND);
      return 0.4 - u * 2.7;
    }
    // Over his head and down in front, then back to his side.
    if (me.threw < 5) return -2.3 - 1.4 * ((me.threw + 1) / 5) + Math.PI * 2;
    if (me.threw < 14) return 2.58 - ease((me.threw - 4) / 10) * 1.9;
    if (me.caught < 14) return 1.9 - ease(me.caught / 14) * 1.5;
    return undefined;
  }

  /** Where the hand of that arm is, from his feet. */
  handAt(arm: number) {
    return {
      x: this.me.facing * (1 + Math.sin(arm) * 9),
      y: -12 + Math.cos(arm) * 8,
    };
  }

  /** Lets go of it, right where his hand is. */
  letGo() {
    const { me, tool } = this;
    if (!tool || tool === 'blaster') return;
    const { from, to } = this.toward ?? {
      from: this.throwTo(),
      to: this.heading({ x: me.x, y: me.y - 9 }),
    };
    this.toward = undefined;
    me.threw = 0;
    this.sound.swing();
    const hand = this.handAt(-2.3);
    // Not from inside the rock that he leans against.
    const free = !isSolid(this.cave.tile(me.x + hand.x, me.y + hand.y));
    const x = free ? me.x + hand.x : me.x;
    const y = free ? me.y + hand.y : me.y - 9;
    if (tool === 'paint') {
      this.litter.bits.push({
        ...from,
        x,
        y,
        life: 120,
        color: '#e0508a',
        size: 5,
        value: 0,
        ghost: false,
        text: 'paint',
      });
      this.sound.splat();
    } else if (tool === 'boomerang')
      this.combat.shots.push(
        makeShot({
          look: 'boomerang',
          x,
          y,
          vx: to.x * 6.4,
          vy: to.y * 6.4,
          mine: true,
          r: 7,
          life: 300,
          turn: me.facing * -0.8,
          tone: me.facing,
        })
      );
    else
      this.combat.shots.push(
        makeShot({
          look: 'bomb',
          ...from,
          x,
          y,
          pull: 0.17,
          mine: true,
          life: 75,
        })
      );
  }

  /** The dotted arc while the stick is held. */
  drawAim(x: number, y: number) {
    const dot = this.throwTo();
    const flat = this.tool === 'boomerang' || this.tool === 'blaster';
    const way = this.heading(dot);
    if (flat) Object.assign(dot, { vx: way.x * 5, vy: way.y * 5 });
    for (let i = 1; i < (flat ? 26 : 60); i++) {
      if (!flat) dot.vy = Math.min(5, dot.vy + 0.15);
      dot.x += dot.vx;
      dot.y += dot.vy;
      if (isSolid(this.cave.tile(dot.x, dot.y))) break;
      if (i % 4 === 0)
        this.pen.box(dot.x - x - 1, dot.y - y - 1, 3, 3, '#ff9ac0', inks.k);
    }
  }

  /** Puts a block down in front of the hero, or below in mid-air. */
  lay() {
    const { me } = this;
    const x = Math.floor(me.x / T);
    const y = Math.floor((me.y - 6) / T);
    const spots: [number, number][] =
      me.air > 2
        ? [[x, Math.floor((me.y + 4) / T)]]
        : [
            [x + me.facing, y],
            [x + me.facing, y - 1],
          ];
    for (const [tx, ty] of spots) {
      if (ty < SKY || tx < 1 || tx >= MAP_W - 1) continue;
      const tile = this.cave.world.tiles[at(tx, ty)];
      if (tile !== Tile.air && tile !== Tile.liquid) continue;
      if (
        tx * T < me.x + HALF &&
        (tx + 1) * T > me.x - HALF &&
        ty * T < me.y - 0.5 &&
        (ty + 1) * T > me.y - TALL
      )
        continue;
      this.hero.blocks--;
      this.cave.pools = this.cave.pools.filter(
        (pool) => pool.x !== tx || pool.y !== ty
      );
      this.cave.setTile(tx, ty, Tile.plank);
      this.sound.land('wood');
      return;
    }
  }

  draw({ x, y }: Frame) {
    if (this.controls.aim && this.aims) this.drawAim(x, y);
  }
}
