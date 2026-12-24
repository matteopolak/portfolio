/*
 * The game moves in steps of a sixtieth of a second, and most screens draw at
 * other times. This shows things where they are in between.
 */
interface Mover {
  x: number;
  y: number;
}
/** Further than this in one step is a jump to somewhere else. */
const JUMP = 40;

export class Between {
  /** Kept and written over: making new ones every step adds up. */
  private readonly was: Record<'x' | 'y' | 'toX' | 'toY', number>[] = [];
  private readonly all: Mover[] = [];

  /** Call before a step, with everything that might move in it. */
  note(...groups: (Iterable<Mover> | undefined)[]) {
    const { was, all } = this;
    all.length = 0;
    for (const group of groups)
      if (group)
        for (const it of group) {
          const spot = (was[all.length] ??= { x: 0, y: 0, toX: 0, toY: 0 });
          spot.x = it.x;
          spot.y = it.y;
          all.push(it);
        }
  }

  /** Draws as if only part of the last step had happened. */
  draw(ahead: number, draw: () => void) {
    const { was, all } = this;
    all.forEach((it, i) => {
      const spot = was[i];
      const { x, y } = spot;
      spot.toX = it.x;
      spot.toY = it.y;
      if (Math.abs(it.x - x) < JUMP && Math.abs(it.y - y) < JUMP) {
        it.x = x + (it.x - x) * ahead;
        it.y = y + (it.y - y) * ahead;
      }
    });
    draw();
    all.forEach((it, i) => {
      it.x = was[i].toX;
      it.y = was[i].toY;
    });
  }
}
