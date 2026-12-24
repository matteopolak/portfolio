/*
 * The game moves in steps of a sixtieth of a second, and most screens draw at
 * other times. This shows things where they are in between.
 */
interface Mover {
  x: number;
  y: number;
}
/**
 * A step this much longer than the one before is a jump to somewhere else.
 * Not just a long one: falling from the sky is faster than that.
 */
const JUMP = 40;

/** Where something was before the step, and how far the step before went. */
interface Spot extends Mover {
  it: Mover;
  dx: number;
  dy: number;
  toX: number;
  toY: number;
}

export class Between {
  /** Kept and written over: making new ones every step adds up. */
  private readonly was: Spot[] = [];
  private count = 0;

  /** Call before a step, with everything that might move in it. */
  note(...groups: (Iterable<Mover> | undefined)[]) {
    const { was } = this;
    let n = 0;
    for (const group of groups)
      if (group)
        for (const it of group) {
          const { x, y } = it;
          const spot = (was[n++] ??= {
            it,
            x,
            y,
            dx: 0,
            dy: 0,
            toX: 0,
            toY: 0,
          });
          const same = spot.it === it;
          spot.dx = same ? x - spot.x : 0;
          spot.dy = same ? y - spot.y : 0;
          spot.it = it;
          spot.x = x;
          spot.y = y;
        }
    this.count = n;
  }

  /** Draws as if only part of the last step had happened. */
  draw(ahead: number, draw: () => void) {
    const { was, count } = this;
    for (let i = 0; i < count; i++) {
      const spot = was[i];
      const { it, x, y } = spot;
      spot.toX = it.x;
      spot.toY = it.y;
      const dx = it.x - x;
      const dy = it.y - y;
      if (Math.abs(dx - spot.dx) < JUMP && Math.abs(dy - spot.dy) < JUMP) {
        it.x = x + dx * ahead;
        it.y = y + dy * ahead;
      }
    }
    draw();
    for (let i = 0; i < count; i++) {
      const { it, toX, toY } = was[i];
      it.x = toX;
      it.y = toY;
    }
  }
}
