/* A controller, read once a frame while there is one. In a menu it stands in for
 * the arrow keys, Enter and Escape. */
import type { Game } from '../game.ts';
import type { Action } from '../state.ts';
import type { Brand } from '../art/buttons.ts';

interface Host {
  game: () => Game | undefined;
  /** Whether a dialog is open. */
  menu: () => boolean;
  map: () => void;
  pause: () => void;
  /** Pressed on the title, before there is a game. */
  begin: () => void;
  /** The left or right shoulder in a menu. */
  shoulder: (way: -1 | 1) => void;
  /** The right stick in a menu, from -1 to 1. */
  scroll: (by: number) => void;
}

/** Browsers name the maker, by its number or in words. */
export const brandOf = (id: string): Brand =>
  /054c|dualsense|dualshock|playstation|sony|\bps[345]\b/i.test(id)
    ? 'playstation'
    : /057e|nintendo|joy-?con|switch/i.test(id)
      ? 'nintendo'
      : 'xbox';

/** Numbers of the standard layout. */
const buttons: Record<number, Action> = {
  0: 'jump',
  1: 'use',
  2: 'dig',
  3: 'read',
  4: 'run',
  5: 'run',
  6: 'switch',
  7: 'throw',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};
const arrows = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
} as const;
const DEAD = 0.35;

/** Shakes it, if it can. */
const rumbler = (pad: Gamepad) => (strong: number, ms: number) => {
  // Not in every browser, and refused until something was pressed.
  void pad.vibrationActuator
    ?.playEffect?.('dual-rumble', {
      duration: ms,
      strongMagnitude: strong,
      weakMagnitude: strong * 0.6,
    })
    .catch(() => {});
};

/** Starts watching; the result stops it. */
export function watchPad({
  game,
  menu,
  map,
  pause,
  begin,
  shoulder,
  scroll,
}: Host) {
  let frame = 0;
  let was = new Set<Action>();
  let menus = false;
  let system = '';
  let called = false;
  /** When an arrow held in a menu goes on by itself. */
  let again = 0;

  const type = (key: string) =>
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        code: key,
        bubbles: true,
        cancelable: true,
      })
    );

  const look = () => {
    // The one that was used last, if there are several.
    const pad = navigator
      .getGamepads()
      .filter((each) => each?.connected)
      .sort((a, b) => b!.timestamp - a!.timestamp)[0];
    if (!pad) {
      const it = game();
      if (it) it.controls.pad = undefined;
      frame = 0;
      for (const action of was) game()?.controls.release(action);
      was = new Set();
      return;
    }
    frame = requestAnimationFrame(look);
    const now = new Set<Action>();
    for (const [i, action] of Object.entries(buttons))
      if (pad.buttons[Number(i)]?.pressed) now.add(action);
    const [x = 0, y = 0, ax = 0, ay = 0] = pad.axes;
    if (x < -DEAD) now.add('left');
    if (x > DEAD) now.add('right');
    // Up and down need a clearer push, or walking would grab every ladder.
    if (y < -0.6) now.add('up');
    if (y > 0.6) now.add('down');
    const extra = pad.buttons[9]?.pressed
      ? 'pause'
      : pad.buttons[8]?.pressed
        ? 'map'
        : '';
    const it = game();
    const fresh = [...now].filter((action) => !was.has(action));
    if (it && (fresh.length || extra || Math.hypot(ax, ay) > DEAD))
      it.controls.pad = brandOf(pad.id);
    if (it) it.controls.rumble = rumbler(pad);

    if (!it && fresh.includes('jump')) begin();
    if (menu()) {
      // What was held on the way in counts only once it is let go.
      if (menus) {
        const time = performance.now();
        for (const [action, key] of Object.entries(arrows)) {
          const way = action as Action;
          if (!now.has(way)) continue;
          if (!fresh.includes(way) && time < again) continue;
          again = time + (fresh.includes(way) ? 380 : 120);
          type(key);
        }
        if (fresh.includes('jump')) {
          const at = document.activeElement;
          // Not taken by the dialog itself: then it is a click.
          if (type('Enter') && at instanceof HTMLElement) at.click();
        }
        const side = pad.buttons[4]?.pressed
          ? -1
          : pad.buttons[5]?.pressed
            ? 1
            : 0;
        if (side && fresh.includes('run')) shoulder(side);
        if (Math.abs(ay) > DEAD) scroll(ay);
        if (fresh.includes('use') || (extra && !system)) type('Escape');
      }
      menus = true;
    } else if (it) {
      menus = false;
      if (it.arcade.play && fresh.includes('use')) it.arcade.quit();
      else if (it.stall.shopping && fresh.includes('use')) it.stall.shop();
      else {
        for (const action of fresh) it.controls.press(action);
        for (const action of was)
          if (!now.has(action)) it.controls.release(action);
      }
      const far = Math.hypot(ax, ay);
      it.controls.aim = far > DEAD ? { x: ax, y: ay } : undefined;
      if (extra === 'pause' && extra !== system) pause();
      else if (extra && extra !== system && !it.arcade.play) map();
      // Pressing the right stick calls the shop.
      const call = !!pad.buttons[11]?.pressed;
      if (call && !called && !it.arcade.play) it.stall.shop();
      called = call;
    }
    was = now;
    system = extra;
  };

  const start = (event: GamepadEvent) => {
    game()?.controls.welcome(brandOf(event.gamepad.id));
    if (!frame) frame = requestAnimationFrame(look);
  };
  window.addEventListener('gamepadconnected', start);
  return () => {
    window.removeEventListener('gamepadconnected', start);
    cancelAnimationFrame(frame);
  };
}
