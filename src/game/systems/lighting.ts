/* How dark it is, and what shines. */
import { GROUND } from '../world/measures.ts';
import { T, type Rgb } from '../engine/pix.ts';
import { lampAt, Darkness } from '../engine/light.ts';
import { System, type Frame } from './system.ts';

export class Lighting extends System {
  readonly darkness = new Darkness();
  private readonly ambient: [number, number, number] = [0.8, 0.75, 0.8];

  tick() {
    const { me } = this;
    const eye = this.camera.tour ?? { x: me.x, y: me.y - 8 };
    const dark: Rgb =
      eye.y < GROUND
        ? this.game.surface.dusk
        : this.cave.regionAt(eye.x / T, eye.y / T).dark;
    for (let i = 0; i < 3; i++)
      this.ambient[i] += (dark[i] - this.ambient[i]) * 0.04;
  }

  draw({ x, y, w, h, t, lights }: Frame) {
    const { g, me } = this;
    lights.push(lampAt(me, this.hero.has('lamp')));
    if (this.camera.tour)
      lights.push({
        x: x + w / 2,
        y: y + h / 2,
        r: Math.max(w, h) * 0.7,
        color: [255, 240, 220],
        power: 0.5,
      });
    if (y + h > GROUND) this.darkness.draw(g, x, y, t, this.ambient, lights);
  }
}
