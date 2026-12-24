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
  private was: { it: Mover; x: number; y: number }[] = [];

  /** Call before a step, with everything that might move in it. */
  note(...groups: (Iterable<Mover> | undefined)[]) {
    this.was.length = 0;
    for (const group of groups)
      if (group)
        for (const it of group) this.was.push({ it, x: it.x, y: it.y });
  }

  /** Draws as if only part of the last step had happened. */
  draw(ahead: number, draw: () => void) {
    const now = this.was.map(({ it, x, y }) => {
      const [toX, toY] = [it.x, it.y];
      if (Math.abs(toX - x) < JUMP && Math.abs(toY - y) < JUMP) {
        it.x = x + (toX - x) * ahead;
        it.y = y + (toY - y) * ahead;
      }
      return [toX, toY];
    });
    draw();
    for (const [i, { it }] of this.was.entries()) [it.x, it.y] = now[i];
  }
}
