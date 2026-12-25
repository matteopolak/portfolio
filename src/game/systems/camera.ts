/* Where the picture is. */
import {
  strata,
  MAP_W,
  placeAt,
  REGION_H,
  ROWS,
  SKY,
} from '../world/generate.ts';
import { PW } from '../games/play.ts';
import { T } from '../engine/pix.ts';
import { type Machine } from '../state.ts';
import { GROUND } from '../world/measures.ts';
import { System } from './system.ts';

export class Camera extends System {
  cam = { x: 0, y: 0 };
  /** What the camera follows: trails a few pixels behind the hero. */
  focus = { x: 0, y: 0 };
  /** Where the camera has been scrolled to, if it left the hero. */
  tour?: { x: number; y: number };
  private led = false;
  shake = 0;
  /** On its way from a minigame back to him, or there: from where, and when. */
  private glide?: { x: number; y: number; t: number; long: number };
  private played = false;

  /** Scrolls the camera away from the hero, in game pixels. */
  scroll(dx: number, dy: number, guided: boolean) {
    if (this.trips.jump || this.voyage.riding) return;
    // Only from the camp does it lead past the jobs; else it looks around.
    if (!this.tour) {
      this.tour = { x: this.cam.x + this.w / 2, y: this.cam.y + this.h / 2 };
      this.led = this.me.y <= GROUND;
    }
    const { tour } = this;
    tour.x += dx;
    tour.y = Math.max(
      GROUND - this.h * 0.2,
      Math.min((SKY + ROWS * REGION_H) * T - this.h * 0.4, tour.y + dy)
    );
    if (guided && this.led) {
      // Passes every job's machine on the way down.
      const stops = [
        { x: this.cave.ex + 40, y: GROUND - 60 },
        ...strata.map(([id]) => {
          const { x, y } = this.hands.machines.find(
            ({ region }) => region.id === id
          ) as Machine;
          return { x, y: y - 70 };
        }),
      ];
      const next = stops.findIndex(({ y }) => y > tour.y);
      const b = stops[next < 0 ? stops.length - 1 : next];
      const a = stops[Math.max(0, next < 0 ? stops.length - 1 : next - 1)];
      const u = b === a ? 0 : (tour.y - a.y) / (b.y - a.y);
      const v = Math.max(0, Math.min(1, (u - 0.25) * 2));
      tour.x = a.x + (b.x - a.x) * v * v * (3 - 2 * v);
    }
  }

  snap() {
    this.glide = undefined;
    this.focus = { x: this.me.x, y: this.me.y };
    const target = this.target();
    this.cam.x = target.x;
    this.cam.y = target.y;
    // The helper comes in from the side.
    const side = this.me.facing < 0 ? 1 : -1;
    this.friends.bot = {
      x: this.me.x + side * (this.w / 2 + 20),
      y: this.me.y - 60,
      vx: -side * 2,
      vy: 0,
      turn: -side,
      spin: 0,
      suit: 0,
    };
  }

  /** Where across the picture the ride is, and how fast that changes. */
  lean = 0.5;
  leaning = 0;
  target() {
    const { me, focus, tour, w, h } = this;
    // Only follows once the hero has walked or jumped a little way, and never
    // looks ahead: the picture must not move before the hero does.
    focus.x = Math.max(me.x - 10, Math.min(me.x + 10, focus.x));
    // Riding up and down in place should not rock the whole picture.
    const slack = me.on?.kind === 'columns' ? 28 : 8;
    focus.y = Math.max(me.y - slack, Math.min(me.y + slack, focus.y));
    const { play } = this.arcade;
    const { fight } = this.combat;
    let mid = play ? play.at.x : tour ? tour.x : focus.x;
    if (fight && !play && !tour) {
      // Both of them in the picture, and only the big one while it shows off.
      const alone = fight.state !== 'fight';
      const far = fight.x - me.x;
      const most = w * 0.3;
      mid =
        me.x + (alone ? far * 0.8 : Math.max(-most, Math.min(most, far * 0.5)));
    }
    // Phones are hardly wider than a game: then its left side makes room.
    if (play?.rules.wide) mid += Math.max(0, (PW - w) / 2 + play.rules.wide);
    const x = mid - w / 2;
    // On phones the buttons take the bottom, so look a little lower there. The
    // view shifts bit by bit on the way down from the surface.
    const deep = Math.max(0, Math.min(1, (focus.y - GROUND) / 160));
    const share = h > w ? 0.62 : 0.76;
    const high =
      this.game.place?.hall ||
      this.combat.fight ||
      this.game.place?.lair ||
      this.game.place?.bay
        ? h > w
          ? 0.6
          : 0.8
        : 0.56;
    const y = play
      ? play.at.y - h * this.arcade.low
      : tour
        ? tour.y - h / 2
        : focus.y - h * (share + (high - share) * deep);
    const left = Math.max(0, Math.min(MAP_W * T - w, x));
    // A hall is all there is while in it.
    const place =
      me.y > this.cave.under
        ? placeAt(this.cave.world, me.x / T, me.y / T - 0.5)
        : undefined;
    if (place) {
      const top = place.y * T;
      const spare = place.h * T - h;
      const room = place.w * T - w;
      return {
        x:
          room < 0
            ? place.x * T + room / 2
            : Math.max(place.x * T, Math.min(place.x * T + room, x)),
        y:
          top + (spare < 0 ? spare / 2 : Math.max(0, Math.min(spare, y - top))),
      };
    }
    return {
      x: left,
      y: Math.min((SKY + ROWS * REGION_H) * T - h * 0.9, y),
    };
  }

  /** The top left corner of the picture, shaken if there is reason to. */
  corner() {
    const { cam, shake, pen } = this;
    const off = (most: number) =>
      shake > 0 ? (Math.random() - 0.5) * Math.min(most, shake) : 0;
    return { x: pen.snap(cam.x + off(5)), y: pen.snap(cam.y + off(4)) };
  }

  tick() {
    if (this.shake > 0) this.shake--;
    if (!this.trips.away) this.follow();
  }

  private follow() {
    if (this.voyage.riding) {
      const { x, y, down, aside } = this.voyage.ride.focus;
      // Room for the text: beside it, or over it on a phone held upright.
      const wide = this.w > this.h * 1.15;
      const part = aside && wide ? 0.25 : 0.5;
      const at = aside && !wide ? 0.68 : down;
      // Starts to move aside as softly as it stops.
      this.leaning += ((part - this.lean) * 0.03 - this.leaning) * 0.08;
      this.lean += this.leaning;
      const left = Math.max(
        0,
        Math.min(MAP_W * T - this.w, x - this.w * this.lean)
      );
      this.cam.y += this.voyage.ride.pace;
      const u = this.voyage.ride.grip;
      this.cam.x += (left - this.cam.x) * (0.06 + 0.1 * u);
      this.cam.y += (y - this.h * at - this.cam.y) * (0.05 + 0.15 * u);
      return;
    }
    const target = this.target();
    const plays = !!this.arcade.play;
    if (plays !== this.played) {
      this.played = plays;
      const [x, y] = [this.cam.x - target.x, this.cam.y - target.y];
      // The further it is, the longer it takes.
      const long = Math.min(100, 46 + Math.hypot(x, y) * 0.3);
      if (!this.tour && Math.hypot(x, y) < this.w)
        this.glide = { x, y, t: 0, long };
    }
    const { glide } = this;
    if (glide && !this.tour && ++glide.t < glide.long) {
      // Leaves as softly as it arrives, wherever he walks in the meantime.
      const u = glide.t / glide.long;
      const left = 1 - u * u * u * (u * (u * 6 - 15) + 10);
      this.cam.x = target.x + glide.x * left;
      this.cam.y = target.y + glide.y * left;
      return;
    }
    this.glide = undefined;
    const slow = this.arcade.play ? 0.1 : 1;
    // Tight sideways, or it would still drift one way after turning around.
    this.cam.x +=
      (target.x - this.cam.x) *
      (this.tour
        ? 0.18
        : this.combat.fight
          ? 0.07
          : 0.25 * Math.max(slow, 0.4));
    this.cam.y += (target.y - this.cam.y) * (this.tour ? 0.18 : 0.12);
  }
}
