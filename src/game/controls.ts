/*
 * Steering. WASD or the arrows, or hold and drag anywhere with a mouse or a
 * finger: the further from where the drag began, the harder the turn. Nothing
 * held means straight and level. A click or tap that is not a drag throws a
 * dart.
 */
interface ControlEvents {
  fire(x?: number, y?: number): void;
  /** A drag while there is nothing to steer turns what is on show. */
  drag(dx: number, dy: number): void;
  canSteer(): boolean;
}

/** The drag in progress, for drawing: where it began and where it is. */
export interface Stick {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const steering: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
};
/** Pixels of drag for full deflection. */
export const REACH = 95;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  Boolean(target.closest('input, textarea, select, [contenteditable]'));

export class Controls {
  /** Last mouse position over the canvas, for hover and aiming. */
  pointer?: { x: number; y: number };
  stick?: Stick;
  private keys = new Set<string>();
  private press?: {
    id: number;
    x: number;
    y: number;
    at: number;
    moved: boolean;
  };
  private touchBoost = false;

  constructor(canvas: HTMLCanvasElement, events: ControlEvents) {
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      if (this.press) {
        this.touchBoost = true;
        return;
      }
      this.press = {
        id: event.pointerId,
        x: event.offsetX,
        y: event.offsetY,
        at: performance.now(),
        moved: false,
      };
    });
    canvas.addEventListener('pointermove', (event) => {
      const { offsetX: x, offsetY: y } = event;
      if (event.pointerType === 'mouse') this.pointer = { x, y };
      const { press } = this;
      if (!press || press.id !== event.pointerId) return;
      const dx = x - press.x;
      const dy = y - press.y;
      if (Math.hypot(dx, dy) > 8) press.moved = true;
      if (!press.moved) return;
      if (events.canSteer()) this.stick = { x: press.x, y: press.y, dx, dy };
      else events.drag(event.movementX, event.movementY);
    });
    const release = (event: PointerEvent) => {
      const { press } = this;
      if (press?.id !== event.pointerId) {
        this.touchBoost = false;
        return;
      }
      this.press = this.stick = undefined;
      this.touchBoost = false;
      if (event.type === 'pointerup' && !press.moved)
        events.fire(event.offsetX, event.offsetY);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => {
      this.pointer = undefined;
    });
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target) || !events.canSteer()) return;
      const onButton =
        event.target instanceof HTMLElement &&
        event.target.closest('a, button');
      if (event.code in steering || event.code.startsWith('Shift'))
        this.keys.add(event.code);
      else if (event.code === 'Space' && !onButton) {
        if (!event.repeat) events.fire();
      } else return;
      if (!event.code.startsWith('Shift')) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Lets go of everything, so a mode change never yanks the plane. */
  release() {
    this.stick = undefined;
    this.press = undefined;
    this.keys.clear();
  }

  /** x: right is positive; y: up is positive. Both -1..1. */
  read() {
    const boost =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchBoost;
    let x = 0;
    let y = 0;
    for (const key of this.keys) {
      const direction = steering[key];
      if (!direction) continue;
      x += direction[0];
      y += direction[1];
    }
    if (x || y || !this.stick)
      return {
        x: Math.sign(x),
        y: Math.sign(y),
        boost,
      };
    const curve = (value: number) => {
      const amount = Math.min(Math.max(Math.abs(value) - 0.12, 0) / 0.88, 1);
      return Math.sign(value) * amount ** 1.3;
    };
    return {
      x: curve(this.stick.dx / REACH),
      y: curve(-this.stick.dy / REACH),
      boost,
    };
  }
}
