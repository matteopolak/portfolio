/*
 * The surface before anyone plays: all that the first picture needs, so that it
 * is there while the rest of the game still loads. `Game` goes on with it.
 */
import { generate, MAP_W, SKY, type World } from './world/generate.ts';
import { goodsLeft } from './cast/items.ts';
import { Darkness, lampAt } from './engine/light.ts';
import { T } from './engine/pix.ts';
import type { Scene, Screen } from './engine/screen.ts';
import { loadSprites } from './art/sprites.ts';
import type { Save } from './state.ts';
import { camp, Surface } from './art/surface.ts';
import { Terrain } from './world/terrain.ts';

const GROUND = SKY * T;

export class Title implements Scene {
  readonly world: World;
  readonly terrain: Terrain;
  readonly surface = new Surface();
  ticks = 0;
  paused = false;
  touch = false;
  private readonly darkness = new Darkness();
  private readonly art = loadSprites();
  readonly screen: Screen;
  private readonly name: string;
  private readonly save: Save;
  private readonly drawn: () => void;
  readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(screen: Screen, name: string, save: Save, drawn: () => void) {
    this.screen = screen;
    this.name = name;
    this.save = save;
    this.drawn = drawn;
    this.world = generate(save.seed);
    this.terrain = new Terrain(this.world);
    this.resize();
  }

  /** The middle of the hole in the ground. */
  private get ex() {
    return (this.world.entrance + 1) * T;
  }

  private get cam() {
    const { w, h } = this.screen;
    const x = this.ex + camp.start - w / 2;
    return {
      x: Math.max(0, Math.min(MAP_W * T - w, x)),
      y: GROUND - h * (h > w ? 0.62 : 0.76),
    };
  }

  /** Where the name in the sky ends, as shares of the picture. */
  get end() {
    const { w, h, pen } = this.screen;
    const { x, y } = this.cam;
    return {
      x: (this.ex + camp.start - pen.snap(x)) / w,
      y: (GROUND - pen.snap(y) - this.surface.name().end) / h,
    };
  }

  /** Waits until the ground is painted. */
  async prepare() {
    const { x, y } = this.cam;
    const { w, h } = this.screen;
    this.terrain.look({ x: x + w / 2, y: y + h / 2 });
    while (!this.terrain.ready(x, y, w, h))
      await new Promise((done) => setTimeout(done, 5));
  }

  resize() {
    this.surface.resize(this.screen.w, this.screen.view);
    this.darkness.resize(this.screen.w, this.screen.h);
    const { x, y } = this.cam;
    this.terrain.look({
      x: x + this.screen.w / 2,
      y: y + this.screen.h / 2,
    });
  }

  step() {
    this.ticks++;
  }

  draw(ahead: number) {
    const { g, pen, w, h } = this.screen;
    const { ex, surface, save } = this;
    const t = (this.ticks + ahead - 1) / 60;
    const [x, y] = [pen.snap(this.cam.x), pen.snap(this.cam.y)];
    g.fillStyle = '#0a070e';
    g.fillRect(0, 0, w, h);
    surface.draw(pen, x, y, w, h, this.name, ex, this.still ? 0 : t);
    this.terrain.draw(g, 'back', x, y, w, h);
    pen.at(ex - x, GROUND - y, () =>
      surface.camp(pen, this.art, t, {
        goods: goodsLeft(save),
        look: 0,
        mail: 0,
        touch: this.touch,
        left: x - ex,
        right: x - ex + w,
      })
    );
    this.terrain.draw(g, 'front', x, y, w, h);
    const me = { x: ex + camp.start, y: GROUND };
    this.darkness.draw(g, x, y, t, surface.dusk, [
      lampAt(me, save.items.includes('lamp')),
    ]);
    this.drawn();
  }
}
