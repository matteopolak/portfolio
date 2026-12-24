import type { Light } from '../engine/light.ts';
import type { Game } from '../game.ts';

/** A picture being drawn. */
export interface Frame {
  /** Its top left corner in the world. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** In seconds. */
  t: number;
  /** Whatever shines adds its own. */
  lights: Light[];
  /** Whether something there is in it; `m` is how big that is. */
  seen: (x: number, y: number, m?: number) => boolean;
  /** Whether the big drill has been there. */
  lost: (x: number, y: number) => boolean;
}

/**
 * One side of the game, in a file of its own. What it alone needs it keeps to
 * itself; what others look at is public, and found through `game`. `tick` runs
 * sixty times a second. `lead` moves the hero, and says whether it did: then
 * nobody after it gets to.
 */
export abstract class System {
  protected readonly game: Game;

  constructor(game: Game) {
    this.game = game;
  }
  protected get me() {
    return this.game.me;
  }
  protected get pen() {
    return this.game.pen;
  }
  protected get g() {
    return this.game.g;
  }
  protected get w() {
    return this.game.w;
  }
  protected get h() {
    return this.game.h;
  }
  protected get ticks() {
    return this.game.ticks;
  }
  protected get sound() {
    return this.game.sound;
  }
  protected get save() {
    return this.game.save;
  }
  protected get events() {
    return this.game.events;
  }
  protected get art() {
    return this.game.art;
  }
  protected get calm() {
    return this.game.calm;
  }
  protected get cave() {
    return this.game.cave;
  }
  protected get litter() {
    return this.game.litter;
  }
  protected get hud() {
    return this.game.hud;
  }
  protected get builder() {
    return this.game.builder;
  }
  protected get controls() {
    return this.game.controls;
  }
  protected get logbook() {
    return this.game.logbook;
  }
  protected get trips() {
    return this.game.trips;
  }
  protected get atlas() {
    return this.game.atlas;
  }
  protected get camera() {
    return this.game.camera;
  }
  protected get hero() {
    return this.game.hero;
  }
  protected get combat() {
    return this.game.combat;
  }
  protected get friends() {
    return this.game.friends;
  }
  protected get stall() {
    return this.game.stall;
  }
  protected get arcade() {
    return this.game.arcade;
  }
  protected get hands() {
    return this.game.hands;
  }
  protected get voyage() {
    return this.game.voyage;
  }
  protected get tools() {
    return this.game.tools;
  }
  protected get yard() {
    return this.game.yard;
  }
  protected get lighting() {
    return this.game.lighting;
  }
}
