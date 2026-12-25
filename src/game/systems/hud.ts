/* What lies over the picture: hints, hearts, notes, and the boss. */
import { APART } from '../cast/actors.ts';
import { BANNER, drawBanner, type Banner } from '../art/banner.ts';
import { BEATS, drawBossBar, redEdge, skull } from '../art/hud.ts';
import { items, pause } from '../cast/items.ts';
import { drawOffer } from '../art/offer.ts';
import { drawKey } from '../art/buttons.ts';
import { inks } from '../art/sprites.ts';
import { camp } from '../art/surface.ts';
import { INTO, SHUT, GROUND } from '../world/measures.ts';
import { System } from './system.ts';

export class Hud extends System {
  banner?: Banner;
  note?: { text: string; t: number };
  hint = '';
  /** Fading tint over the picture after a hit. */
  tint = { left: 0, color: '' };
  private edge?: HTMLCanvasElement[];
  /** How far it has crept in, from 0 to 1. */
  private pale = 0;

  /** Where the name in the sky ends, as shares of the picture. */
  get title() {
    const { surface } = this.game;
    const { pen, w, h } = this;
    const { cam } = this.camera;
    return {
      x: (this.cave.ex + camp.start - pen.snap(cam.x)) / w,
      y: (GROUND - pen.snap(cam.y) - surface.name().end) / h,
    };
  }

  say(text: string) {
    this.note = { text, t: 0 };
  }

  /** Red over everything after a hit, and around the edges on the last heart. */
  private drawPain() {
    const { g, w, h, tint } = this;
    g.save();
    if (tint.left > 0) {
      g.globalAlpha = (tint.left / 32) * (this.calm ? 0.2 : 0.32);
      g.fillStyle = tint.color;
      g.fillRect(0, 0, w, h);
    }
    if (this.pale > 0.01) {
      if (this.edge?.[0].width !== w || this.edge[0].height !== h)
        this.edge = redEdge(w, h);
      // Beats like a heart: twice, close together, and then it rests.
      const t = (this.game.t * 1.1) % 1;
      const beat = this.calm
        ? 0.4
        : Math.max(
            Math.exp(-(((t - 0.12) / 0.07) ** 2)),
            Math.exp(-(((t - 0.36) / 0.09) ** 2)) * 0.7
          );
      g.globalAlpha = this.pale * (0.82 + beat * 0.18);
      g.drawImage(this.edge[Math.round(beat * (BEATS - 1))], 0, 0);
    }
    g.restore();
  }

  /** Banner, hearts and speech: not touched by the dark. */
  drawAbove(x: number, y: number) {
    const { me } = this;
    const { arcade, camera, screen, trips } = this.game;
    screen.over((at) => {
      this.drawOver(screen.view, ...at(me.x - x, me.y - y));
    });
    if (trips.door && trips.door.t > INTO)
      arcade.pinhole(
        Math.abs(trips.door.t - INTO - SHUT) / SHUT,
        me.x - camera.cam.x,
        me.y - camera.cam.y - 14
      );
    if (!arcade.play) return;
    arcade.hide(arcade.play);
    arcade.drawWords(arcade.play);
  }

  /** `px` and `feet` are where the hero is. */
  private drawOver(
    { w, h }: { w: number; h: number },
    px: number,
    feet: number
  ) {
    const { pen, me } = this;
    const { art } = this.game;
    if (this.trips.jump && this.calm) {
      // Without a journey: dark for the moment it changes places.
      const near = 1 - Math.abs(this.trips.jump.t - APART) / 11;
      if (near > 0) {
        pen.g.save();
        pen.g.globalAlpha = near;
        pen.rect(0, 0, w, h, '#0a070e');
        pen.g.restore();
      }
    }
    this.drawPain();
    if (this.trips.waiting) return;
    if (this.voyage.riding)
      return this.voyage.ride.drawOver(
        pen,
        w,
        h,
        this.controls.touch,
        this.controls.pad
      );
    // Hearts and commits, straight on the picture.
    // Phones have round corners.
    const m = this.controls.touch ? 13 : 8;
    const { play } = this.arcade;
    const stage =
      play && (play.phase === 'on' || play.phase === 'end')
        ? play.match.stage
        : undefined;
    // In a game the hearts and the count are the game's own.
    const all = stage ? (play?.rules.lives ?? 0) : this.hero.hearts;
    const left = stage ? stage.lives : me.hp;
    for (let i = 0; i < all; i++)
      pen.sprite(i < left ? art.heart : art.heartEmpty, m + 5 + i * 10, m + 8);
    pen.sprite(art.commit, m + 5, m + 21);
    const score = stage
      ? `${stage.score} of ${stage.goal}`
      : String(this.save.commits);
    pen.text(score, m + 12, m + 12, '#fff4dc', { outline: '#17111f' });
    if (this.hero.blocks > 0 && !stage) {
      const bx = m + 20 + pen.width(score);
      pen.box(bx, m + 14, 7, 7, '#b98a52', inks.k, '#dcb47c');
      pen.text(String(this.hero.blocks), bx + 11, m + 12, '#fff4dc', {
        outline: '#17111f',
      });
    }
    // Up there the name in the sky says it already.
    const { name, deep } = this.atlas.where;
    if (deep && !play && !this.trips.jump && !this.combat.fight) {
      const down = `${deep} m down`;
      const { danger } = this.cave;
      pen.poly(
        [
          [m + 1, m + 30],
          [m + 9, m + 30],
          [m + 5, m + 36],
        ],
        inks.k
      );
      for (let i = 0; i < 3; i++)
        pen.rect(m + 2 + i, m + 30 + i, 7 - i * 2, 1, '#7ad3e8');
      pen.text(down, m + 12, m + 26, danger ? '#ff8a6a' : '#fff4dc', {
        outline: '#17111f',
      });
      if (danger) skull(pen, m + 6, m + 48, Math.sin(this.ticks / 40) * 0.1);
      // The banner says it too.
      if (name && !this.banner && !this.game.place?.hall)
        pen.text(name, m + 18 + pen.width(down), m + 26, '#ffc93d', {
          outline: '#17111f',
        });
    }

    const { tool } = this.tools;
    if (tool && !play && !this.trips.jump) {
      // What is in his hand, and how soon it is ready again.
      const tx = m + (this.cave.danger && !this.combat.fight ? 27 : 7);
      pen.sprite(art[items[tool].art], tx, m + 53);
      const left = me.wait / pause[tool];
      if (left > 0) {
        pen.rect(tx - 6, m + 56, 13, 3, inks.k);
        pen.rect(tx - 5, m + 57, 11 * (1 - left), 1, '#8fffe0');
      }
    }
    // In the halls the hint goes on the floor, clear of the displays.
    // Over a shrine beside him too: its picture would be behind the words.
    const shrine = this.trips.shrines.some(
      (s) => Math.abs(me.x - s.x) < 34 && Math.abs(me.y - s.y) < 6
    );
    // At the camp it goes over the cups, and to where "contact" is.
    const lift =
      this.hint === 'hackathon wins' && me.y <= GROUND
        ? -50
        : this.hint === 'write to me'
          ? -24
          : shrine
            ? -18
            : this.game.place?.hall && this.hands.exhibit()
              ? 46
              : 0;
    const py = feet + lift;
    const talk = this.note?.text ?? this.hint;
    const plays = this.hands.replay && !this.note;
    if (
      !me.dead &&
      !this.arcade.play &&
      !this.stall.market &&
      !this.trips.jump &&
      (talk || plays)
    ) {
      const { touch } = this.controls;
      const plain = this.note || this.hint.startsWith('fossil');
      const parts: [key: string, label: string][] = [];
      if (plays) parts.push(touch ? ['', 'tap it to play'] : ['E', 'play']);
      if (talk && !(plays && touch))
        parts.push([touch || plain ? '' : plays ? 'R' : 'E', talk]);
      if (this.controls.pad)
        for (const part of parts)
          part[0] = { E: 'B', R: 'Y' }[part[0]] ?? part[0];
      const wide = parts.map(
        ([key, label]) => (key ? 13 : 0) + pen.width(label) + 2
      );
      const all = wide.reduce((a, b) => a + b, (parts.length - 1) * 9);
      let left = Math.max(4, Math.min(w - all - 6, px - all / 2));
      const press = Math.floor(this.ticks / 24) % 2;
      parts.forEach(([key, label], i) => {
        if (key) drawKey(pen, left, py - 39 + press, key, this.controls.pad);
        pen.text(label, left + (key ? 15 : 2), py - 38, '#fff4dc', {
          outline: '#17111f',
        });
        left += wide[i] + 9;
      });
    }

    if (this.combat.fight && !this.trips.jump) {
      // Below the links at the top, where they reach that far.
      const y = h > w ? 74 : this.game.screen.box.w < 1100 ? 44 : 26;
      drawBossBar(pen, this.combat.fight, w, y, h < 230);
    }
    const { offer } = this.stall;
    if (offer && !this.combat.fight && !play && !this.trips.jump)
      drawOffer(pen, art, offer, w, h, {
        touch: this.controls.touch,
        pad: this.controls.pad,
        calm: this.calm,
      });
    if (this.stall.market) this.stall.draw(w, h);
    if (this.banner) drawBanner(pen, this.banner, w, h, this.calm);
  }

  tick() {
    const { banner, note, tint } = this;
    if (tint.left > 0) tint.left--;
    // The edge creeps in, and draws back once he is better.
    const weak = this.me.hp <= 1 && !this.trips.waiting && !this.me.dead;
    this.pale += ((weak ? 1 : 0) - this.pale) * 0.07;
    if (banner && ++banner.t > BANNER) this.banner = undefined;
    // The rules hang there until the first key.
    if (banner && this.arcade.play?.phase === 'ready')
      banner.t = Math.min(60, banner.t);
    if (note && ++note.t > 170) this.note = undefined;
  }
}
