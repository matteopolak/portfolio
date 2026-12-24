/* Small things that fly about: sparks, chips and commits to pick up. */
import { drawBlob } from '../cast/shots.ts';
import { isSolid } from '../world/generate.ts';
import { trophyNames, type Bit } from '../state.ts';
import type { Fixture } from '../world/types.ts';
import { System, type Frame } from './system.ts';

export class Litter extends System {
  bits: Bit[] = [];

  burst(
    x: number,
    y: number,
    count: number,
    colors: readonly string[],
    speed = 1.6
  ) {
    for (let i = 0; i < count; i++)
      this.bits.push({
        x,
        y,
        vx: (Math.random() - 0.5) * speed * 2,
        vy: -Math.random() * speed * 1.6,
        life: 24 + Math.random() * 20,
        color: colors[i % colors.length],
        size: 1 + Math.floor(Math.random() * 2.5),
        value: 0,
        ghost: true,
      });
  }

  drop(
    x: number,
    y: number,
    count: number,
    look?: { glyphs: readonly string[]; color: string }
  ) {
    for (let i = 0; i < count; i++)
      this.bits.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 3.6,
        vy: -2.4 - Math.random() * 2.4,
        life: 1500,
        color: look?.color ?? '#5ec26a',
        size: 5,
        value: 1,
        ghost: false,
        text: look?.glyphs[i % look.glyphs.length],
      });
  }

  earn(count: number) {
    this.save.commits += count;
    this.events.save(this.save);
  }

  stepBits() {
    const { me } = this;
    const { bot } = this.friends;
    const helped = this.hero.has('bot');
    if (helped) {
      const foe =
        this.ticks % 100 === 0 &&
        this.combat.foes.find(
          (f) => !f.dead && Math.hypot(f.x - bot.x, f.y - 6 - bot.y) < 84
        );
      if (foe) {
        const far = Math.hypot(foe.x - bot.x, foe.y - 6 - bot.y);
        for (let d = 6; d < far; d += 5)
          this.burst(
            bot.x + ((foe.x - bot.x) * d) / far,
            bot.y + ((foe.y - 6 - bot.y) * d) / far,
            1,
            ['#8fffe0'],
            0.2
          );
        this.combat.beat(foe, Math.sign(foe.x - bot.x) || 1);
      }
      // Flies by itself: drifts about somewhere over his shoulder, and only
      // sets off once he is some way away.
      const t = this.ticks / 60;
      const side = bot.x < me.x ? -1 : 1;
      const dx = me.x + side * 24 + Math.sin(t * 0.7) * 15 - bot.x;
      const dy = me.y - 34 + Math.sin(t * 1.1 + 1) * 7 - bot.y;
      const far = Math.hypot(dx, dy) || 1;
      const push = Math.max(0, Math.min(0.2, (far - 7) * 0.0032));
      if (!this.friends.floating) {
        bot.vx = (bot.vx + (dx / far) * push) * 0.955;
        bot.vy = (bot.vy + (dy / far) * push) * 0.955;
        bot.x += bot.vx;
        bot.y += bot.vy + Math.sin(t * 5) * 0.12;
      }
      // Looks where it flies, and at him when it has nowhere to go.
      const look = Math.abs(bot.vx) > 0.35 ? bot.vx : me.x - bot.x;
      if (Math.abs(look) > (Math.abs(bot.vx) > 0.35 ? 0 : 12))
        bot.spin += (Math.sign(look) - bot.turn) * 0.018;
      bot.spin *= 0.78;
      bot.turn = Math.max(-1.1, Math.min(1.1, bot.turn + bot.spin));
    }
    for (const b of this.bits) {
      b.life--;
      if (b.value) {
        const d = Math.hypot(me.x - b.x, me.y - 8 - b.y);
        const reach = helped ? 90 : 26;
        if (b.life < 1470 && d < reach) {
          b.vx += ((me.x - b.x) / d) * 0.5;
          b.vy += ((me.y - 8 - b.y) / d) * 0.5 - 0.15;
        }
        if (b.life < 1475 && d < 11 && !me.dead) {
          b.life = 0;
          this.earn(b.value);
          this.sound.commit();
          continue;
        }
      }
      if (
        b.heals &&
        b.life < 1470 &&
        Math.hypot(me.x - b.x, me.y - 8 - b.y) < 14 &&
        !me.dead
      ) {
        b.life = 0;
        me.hp = Math.min(this.hero.hearts, me.hp + 1);
        this.sound.heart();
        this.burst(b.x, b.y, 8, ['#ff6a88', '#fff4dc']);
        continue;
      }
      b.vy = Math.min(5, b.vy + (b.hurts ? 0.07 : 0.15));
      if (b.ghost) {
        b.x += b.vx;
        b.y += b.vy;
        continue;
      }
      const wall = isSolid(this.cave.tile(b.x + b.vx, b.y));
      const floor = b.vy > 0 && this.cave.ground.floor(b.x, b.y + b.vy + 3);
      if (
        b.text === 'paint' &&
        (wall || floor || isSolid(this.cave.tile(b.x, b.y + b.vy)))
      ) {
        b.life = 0;
        this.splat(b.x, floor ? b.y - 8 : b.y);
        continue;
      }
      if (b.hurts) {
        if (Math.abs(b.x - me.x) < 8 && Math.abs(b.y - me.y + 7) < 10)
          this.hero.hurt(b.x);
        if (floor) {
          b.life = 0;
          this.burst(b.x, b.y, 6, ['#8c91ab', '#dfe2ea']);
        }
      }
      if (wall) b.vx *= -0.5;
      else b.x += b.vx;
      if (floor) {
        b.vy *= b.vy > 1 ? -0.4 : 0;
        b.vx *= 0.8;
      } else if (b.vy < 0 && isSolid(this.cave.tile(b.x, b.y + b.vy))) b.vy = 0;
      else b.y += b.vy;
    }
    this.bits = this.bits.filter((b) => b.life > 0);

    for (const prop of this.hands.props) {
      if (prop.done || prop.kind === 'lamp') continue;
      if (
        Math.abs(prop.x - me.x) > 11 ||
        prop.y < me.y - 16 ||
        prop.y > me.y + 18
      )
        continue;
      if (prop.kind === 'fossil') {
        this.hud.hint = `fossil: ${prop.what}`;
        continue;
      }
      prop.done = true;
      if (prop.kind === 'commit') {
        this.earn(1);
        this.sound.commit();
        this.burst(prop.x, prop.y - 7, 4, ['#5ec26a']);
      } else if (prop.kind === 'chest') {
        this.sound.chest();
        this.drop(prop.x, prop.y - 8, 6);
        if (me.hp < this.hero.hearts) me.hp++;
      } else if (prop.kind === 'item') this.stall.take(prop.what as Fixture);
      else {
        this.save.trophies.push(prop.what as string);
        this.hud.say(trophyNames[prop.what as string]);
        this.sound.find();
        this.burst(prop.x, prop.y - 16, 18, ['#ffc93d', '#fff4dc'], 2.6);
        this.earn(5);
      }
    }
  }

  private splat(x: number, y: number) {
    const region = this.cave.region('splat');
    const mine = this.cave.platforms.filter((p) => p.group === -1);
    if (mine.length >= 3)
      this.cave.platforms.splice(this.cave.platforms.indexOf(mine[0]), 1);
    this.cave.platforms.push({
      kind: 'ledge',
      region,
      x: x - 14,
      y: Math.round(y),
      w: 28,
      dx: 0,
      dy: 0,
      on: true,
      shown: 1,
      belt: 0,
      home: x,
      homeY: y,
      range: 0,
      index: 0,
      group: -1,
      timer: 0,
      ridden: false,
    });
    this.burst(x, y, 14, ['#e0508a', '#ff9ac0', '#f0b040'], 2);
  }

  drawBit(b: Bit, x: number, y: number) {
    const { pen } = this;
    const px = b.x - x;
    const py = b.y - y;
    if (b.value && b.life < 200 && b.life % 8 < 4) return;
    if (b.hurts) pen.sprite(this.game.art.rockfall, px, py + 4);
    else if (b.heals)
      pen.sprite(this.game.art.heart, px, py + 3 + Math.sin(this.ticks / 8));
    else if (b.text === 'paint') drawBlob(pen, px, py, b.life);
    else if (b.text)
      pen.text(b.text, px, py - 7, b.color, {
        align: 'center',
        outline: '#17111f',
      });
    else if (b.value) pen.sprite(this.game.art.commit, px, py + 3);
    else pen.rect(px, py, b.size, b.size, b.color);
  }

  draw({ x, y }: Frame) {
    for (const b of this.bits) this.drawBit(b, x, y);
  }

  tick() {
    this.stepBits();
  }
}
