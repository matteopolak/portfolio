/*
 * Mouse, touch and keyboard steering. The mouse steers by where it is, a
 * finger by how far it has dragged, and WASD or the arrows override both.
 * A click or tap that is not a drag throws a dart.
 */
interface ControlEvents {
  fire(x?: number, y?: number): void;
  drag(dx: number): void;
  canSteer(): boolean;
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

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  Boolean(target.closest('input, textarea, select, [contenteditable]'));

export class Controls {
  /** Last mouse position over the canvas, for hover and aiming. */
  pointer?: { x: number; y: number };
  private keys = new Set<string>();
  private middle = { x: 0, y: 0, reach: 1 };
  private finger?: { id: number; x: number; y: number; dx: number; dy: number };
  private press?: { x: number; y: number; moved: boolean };
  /** The mouse steers only once it has moved since the last mode change. */
  private engaged = false;
  private touchBoost = false;

  constructor(canvas: HTMLCanvasElement, events: ControlEvents) {
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      this.press = { x: event.offsetX, y: event.offsetY, moved: false };
      canvas.setPointerCapture(event.pointerId);
      if (event.pointerType === 'mouse') return;
      if (this.finger) this.touchBoost = true;
      else
        this.finger = {
          id: event.pointerId,
          x: event.offsetX,
          y: event.offsetY,
          dx: 0,
          dy: 0,
        };
    });
    canvas.addEventListener('pointermove', (event) => {
      const { offsetX: x, offsetY: y } = event;
      if (this.press) {
        if (Math.hypot(x - this.press.x, y - this.press.y) > 9)
          this.press.moved = true;
        if (!events.canSteer()) events.drag(event.movementX);
      }
      if (event.pointerType === 'mouse') {
        this.pointer = { x, y };
        this.engaged = true;
      } else if (this.finger?.id === event.pointerId) {
        this.finger.dx = x - this.finger.x;
        this.finger.dy = y - this.finger.y;
      }
    });
    const release = (event: PointerEvent) => {
      if (this.finger?.id === event.pointerId) this.finger = undefined;
      else this.touchBoost = false;
      // A mouse steers while pressed, so any mouse click fires.
      const aimed =
        this.press &&
        (!this.press.moved ||
          (event.pointerType === 'mouse' && events.canSteer()));
      this.press = undefined;
      if (event.type === 'pointerup' && aimed)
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
      if (event.code in steering || event.code.startsWith('Shift'))
        this.keys.add(event.code);
      else if (
        event.code === 'Space' &&
        !(
          event.target instanceof HTMLElement &&
          event.target.closest('a, button')
        )
      ) {
        if (!event.repeat) events.fire();
      } else return;
      if (!event.code.startsWith('Shift')) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  centre(x: number, y: number, reach: number) {
    this.middle = { x, y, reach };
  }

  /** Forget where the pointer was, so a mode change never yanks the plane. */
  recentre() {
    this.engaged = false;
    this.finger = undefined;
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
    if (x || y) return { x, y, boost };
    const curve = (value: number) => {
      const amount = Math.min(Math.max(Math.abs(value) - 0.09, 0) / 0.91, 1);
      return Math.sign(value) * amount ** 1.35;
    };
    if (this.finger)
      return {
        x: curve(this.finger.dx / 85),
        y: curve(-this.finger.dy / 85),
        boost,
      };
    if (this.pointer && this.engaged)
      return {
        x: curve((this.pointer.x - this.middle.x) / this.middle.reach),
        y: curve((this.middle.y - this.pointer.y) / this.middle.reach),
        boost,
      };
    return { x: 0, y: 0, boost };
  }
}
