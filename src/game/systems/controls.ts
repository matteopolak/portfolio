/* What the player does, from keys, a pointer, a finger or a controller. */
import { type Key } from '../games/play.ts';
import { isSolid } from '../world/generate.ts';
import { T } from '../engine/pix.ts';
import type { Brand } from '../art/buttons.ts';
import { type Action } from '../state.ts';
import { System } from './system.ts';

const playKey = (action: Action): Key | undefined =>
  ['run', 'dodge', 'read', 'throw', 'switch'].includes(action)
    ? undefined
    : action === 'jump' || action === 'dig' || action === 'use'
      ? 'go'
      : (action as Key);

export class Controls extends System {
  touch = false;
  /** Whose controller, if that is what was used last. */
  pad?: Brand;
  /** Shakes the controller: how strongly, from 0 to 1, and for how long. */
  rumble?: (strong: number, ms: number) => void;
  /** A button or a finger is down at `cursor`, or was just now. */
  digging = false;
  poked = false;
  /** The mouse, as a share of the picture, once it has moved. */
  cursor?: { x: number; y: number };
  /** The touch stick, up to 1 long, while it is held. */
  aim?: { x: number; y: number };

  held = new Set<Action>();
  pressed = new Set<Action>();

  private tap = { action: '', at: -99 };

  /** What is really held down, also while a game or a trip takes the keys. */
  readonly down = new Set<Action>();

  press(action: Action) {
    this.sound.wake();
    this.down.add(action);
    if (this.trips.waiting) return this.trips.begin();
    if (this.stall.market) return this.stall.trade(action);
    if (this.arcade.play) {
      const key = playKey(action);
      if (!key) return;
      this.arcade.keys.add(key);
      this.arcade.keysHit.add(key);
      return;
    }
    if (action === 'left' || action === 'right') {
      // Twice in a row runs, or dashes in the air.
      if (this.tap.action === action && this.ticks - this.tap.at < 18) {
        this.me.run = true;
        this.pressed.add('run');
      }
      this.tap = { action, at: this.ticks };
    }
    this.held.add(action);
    this.pressed.add(action);
    this.camera.tour = undefined;
  }

  release(action: Action) {
    this.down.delete(action);
    const key = playKey(action);
    if (key) this.arcade.keys.delete(key);
    this.held.delete(action);
    if (action === 'left' || action === 'right') this.me.run = false;
  }

  /** Where the walking stick on a touch screen is, up to 1 long. */
  steer(x: number, y: number) {
    const ways = [
      ['left', -x, 0.35],
      ['right', x, 0.35],
      // Clearer pushes, or walking would grab every ladder.
      ['up', -y, 0.6],
      ['down', y, 0.6],
    ] as const;
    // Lets go a little later than it takes hold, so that it does not flutter.
    for (const [action, by, from] of ways)
      if (this.down.has(action) && by < from - 0.14) this.release(action);
    for (const [action, by, from] of ways)
      if (!this.down.has(action) && by > from) this.press(action);
    this.me.run = Math.hypot(x, y) > 0.92;
  }

  /** Digs at a place on the picture, in shares of it, until let go. */
  digAt(x: number, y: number, down: boolean) {
    this.sound.wake();
    this.cursor = { x, y };
    if (this.trips.waiting) return;
    if (this.stall.market) {
      if (down) this.stall.browse(x, y);
      return;
    }
    this.digging = down;
    if (!down) return;
    this.poked = true;
    this.camera.tour = undefined;
  }

  /** A short tap with a finger: starts what it points at, or digs once. */
  tapAt(x: number, y: number) {
    if (this.stall.market) return this.stall.browse(x, y);
    this.digAt(x, y, true);
    const at = {
      x: this.camera.cam.x + x * this.w,
      y: this.camera.cam.y + y * this.h,
    };
    const meant = (it?: { x: number; y: number }) =>
      it && Math.abs(at.x - it.x) < 126 && at.y < it.y + 6 && at.y > it.y - 160;
    const shown = this.hands.exhibit();
    const machine = this.hands.machines.find(
      (m) => Math.abs(this.me.x - m.x) < 112 && Math.abs(this.me.y - m.y) < 60
    );
    if (shown && meant(shown) && this.arcade.gameOf(shown.id))
      this.hands.show(shown);
    else if (machine && meant(machine)) this.hands.crank(machine);
    else return;
    this.poked = false;
  }

  /** The first rock on the way to the pointer, if it is near enough. */
  aimed() {
    const { cursor, me } = this;
    const { cam } = this.camera;
    if (!cursor) return;
    const from = { x: me.x, y: me.y - 9 };
    const to = { x: cam.x + cursor.x * this.w, y: cam.y + cursor.y * this.h };
    const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const way = { x: (to.x - from.x) / far, y: (to.y - from.y) / far };
    const reach = this.hero.has('drill') ? 52 : 38;
    let rock: { tx: number; ty: number } | undefined;
    for (let d = 4; d <= Math.min(far, reach) && !rock; d += 2) {
      const [x, y] = [from.x + way.x * d, from.y + way.y * d];
      if (isSolid(this.cave.tile(x, y)))
        rock = { tx: Math.floor(x / T), ty: Math.floor(y / T) };
    }
    return { to, way, rock };
  }

  releaseAll() {
    this.digging = false;
    this.arcade.keys.clear();
    this.arcade.finger = false;
    this.held.clear();
  }

  /** A controller was plugged in, or used again. */
  welcome(brand: Brand) {
    this.pad = brand;
    this.hud.say('Controller ready');
  }

  spot() {
    const { cursor } = this;
    const { play } = this.arcade;
    if (!cursor || !play) return;
    const { x, y } = this.arcade.corner(play);
    return { x: cursor.x * this.w - x, y: cursor.y * this.h - y };
  }

  /** A click or a finger, in shares of the picture. True if a game took it. */
  point(x: number, y: number, down: boolean) {
    if (!this.arcade.play) return false;
    this.sound.wake();
    this.cursor = { x, y };
    this.arcade.finger = down;
    if (down) this.arcade.tapped = true;
    return true;
  }

  private shook = 0;

  tick() {
    // Whatever shakes the picture is felt too.
    const { shake } = this.camera;
    if (this.pad && shake > this.shook + 1)
      this.rumble?.(Math.min(1, 0.2 + shake / 24), Math.min(400, shake * 18));
    this.shook = shake;
    this.pressed.clear();
  }
}
