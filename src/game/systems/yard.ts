/* The camp on the surface. */
import { camp } from '../art/surface.ts';
import { goodsLeft } from '../cast/items.ts';
import { GROUND } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

export class Yard extends System {
  /** The camp, with what stands and burns there. */
  drawCamp({ x, y, w, t }: Frame) {
    const { pen, art } = this;
    if (y < GROUND)
      pen.at(this.cave.ex - x, GROUND - y, () =>
        this.game.surface.camp(pen, art, t, {
          goods: goodsLeft(this.save),
          look: this.look,
          mail: this.flag.up,
          touch: this.controls.touch,
          pad: this.controls.pad,
          left: x - this.cave.ex,
          right: x - this.cave.ex + w,
        })
      );
  }

  /** The flag of the mailbox. */
  private readonly flag = { up: 0, v: 0 };

  /** The keeper looks at whoever walks by, and to the front if nobody does. */
  private look = 0;

  tick() {
    const { flag, me: who } = this;
    const away = who.x - this.cave.ex - camp.shop - 24;
    const near = Math.abs(away) < 220 && Math.abs(who.y - GROUND) < 90;
    const to = near ? Math.max(-1, Math.min(1, away / 45)) : 0;
    this.look += (to - this.look) * 0.08;
    // The flag of the mailbox flicks up for him, and swings a little.
    const by =
      Math.abs(who.x - this.cave.ex - camp.mail) < 16 &&
      Math.abs(who.y - GROUND) < 40 &&
      !this.trips.waiting;
    if (by && flag.up === 0) this.sound.flick();
    if (by) flag.v = (flag.v + (1 - flag.up) * 0.09) * 0.84;
    // Then tips over, falls faster and faster, and bounces on its stop.
    else if (flag.up > 0 || flag.v > 0)
      flag.v -= 0.003 + 0.011 * Math.max(0, Math.min(1, 1.1 - flag.up));
    flag.up += flag.v;
    if (flag.up < 0) {
      const again = flag.v < -0.035;
      if (again) this.sound.clink();
      Object.assign(flag, { up: 0, v: again ? -flag.v * 0.52 : 0 });
    }
  }
}
