<script lang="ts">
  import { openStudio } from '../../game/world/studio.ts';
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import type { Game } from '../../game/game.ts';
  import type { HallKind } from '../../game/world/generate.ts';
  import type { Title } from '../../game/title.ts';
  import type { Action, Save } from '../../game/state.ts';
  import { sound } from '../../game/engine/audio.ts';
  import { watchPad } from '../../game/engine/gamepad.ts';
  import { direction } from '../../game/engine/menu.ts';
  import GameMap from './GameMap.svelte';
  import type PauseMenu from './PauseMenu.svelte';
  import type { Panel } from '../../game/art/pause.ts';
  import Pixels from './Pixels.svelte';
  import type { Brand, PadButton } from '../../game/art/buttons.ts';
  import type { icons } from './icons.ts';
  import PadKey from './PadKey.svelte';
  import LogBook, { type LogSection } from './LogBook.svelte';

  const {
    name,
    sections,
    regions,
    links,
    onready,
    onleave,
  }: {
    name: string;
    sections: LogSection[];
    regions: number;
    /** Under the name in the sky. */
    links: {
      icon: 'github' | 'linkedin' | 'email';
      label: string;
      href: string;
    }[];
    /** The surface can be seen. */
    onready?: () => void;
    /** On top of another page: goes back to that. */
    onleave?: () => void;
  } = $props();
  /** The address is that of the page behind it, if there is one. */
  const alone = $derived(!onleave);
  const address = (hash: string) => {
    if (alone)
      history.replaceState(
        null,
        '',
        hash || location.pathname + location.search
      );
  };

  let canvas: HTMLCanvasElement;
  let game: Game | undefined;
  /** The surface alone, until the game is there. */
  let front: Title | undefined;
  /** The surface can be seen. */
  let ready = $state(false);
  /** What is to happen once the game has loaded, if it was asked for sooner. */
  let wish = $state<() => void>();
  /** The wall in front of it still stands. */
  let walled = $state(false);
  let open = $state(false);
  let entry = $state('');
  let map = $state<ReturnType<Game['atlas']['map']>>();
  /** Off until it is asked for. */
  let muted = $state(true);
  /** Whether the button has been used, and need not say what it is for. */
  let heard = $state(true);
  let touch = $state(false);
  let play = $state(false);
  let px = $state(2);
  /** One pixel of the game itself. */
  let big = $state(3);
  /** Before the play button is pressed. */
  let waiting = $state(true);
  let shopping = $state(false);
  /** Something new can be paid for: the button of the shop says so. */
  let offered = $state(false);
  let paused = $state(false);
  /** Loaded along with the game, as it draws with the same art. */
  let Pause = $state.raw<typeof PauseMenu>();
  /** In the big drill, and then up in the sky. */
  let riding = $state(false);
  let ending = $state(false);
  let flying = $state(false);
  /** Something to use here, and something to throw. */
  /** Whose controller is in use, if one is. */
  let brand = $state<Brand>();
  let book = $state<ReturnType<typeof LogBook>>();
  let chart = $state<ReturnType<typeof GameMap>>();
  let usable = $state(false);
  let inHand = $state.raw<HTMLCanvasElement>();
  /** Whether the name in the sky can be seen. */
  let sky = $state(true);
  let title: HTMLElement;
  let save = $state<Save>();
  let art = $state.raw<typeof import('../../game/art/book.ts')>();

  const STORE = 'dig-save';
  const keys: Record<string, Action> = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    Space: 'jump',
    KeyZ: 'jump',
    KeyX: 'dig',
    KeyJ: 'dig',
    KeyE: 'use',
    KeyK: 'use',
    KeyF: 'throw',
    KeyC: 'throw',
    KeyQ: 'switch',
    KeyR: 'read',
    ShiftLeft: 'run',
    ShiftRight: 'run',
  };
  const ids = $derived(
    sections.flatMap((s) => [s.id, ...s.entries.map((e) => e.id)])
  );

  function read(): Partial<Save> | undefined {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORE) ?? 'null');
      if (!value || typeof value !== 'object') return;
      const { commits, items, seen, run, trophies, merged, seed, known } =
        value as Save;
      const { won, beaten, pets, tool, told, layout } = value as Save;
      if (![items, seen, run, trophies].every(Array.isArray)) return;
      return {
        commits: Number(commits) || 0,
        items,
        seen,
        run,
        trophies,
        merged: merged === true,
        won: Array.isArray(won) ? won : [],
        beaten: Array.isArray(beaten) ? beaten : [],
        pets: Array.isArray(pets) ? pets : [],
        tool: typeof tool === 'string' ? tool : undefined,
        told: Array.isArray(told) ? told : [],
        layout,
        // An older save has no cave of its own yet.
        ...(Number.isInteger(seed) && typeof known === 'string'
          ? { seed, known }
          : {}),
      };
    } catch {
      return;
    }
  }

  /** Where the hero holds the book, on the page. */
  let hands = $state<{ x: number; y: number }>();

  /** The links and the button hang in the sky, under the name. */
  function drawn() {
    if (!game) {
      if (front) hang(front.end);
      return;
    }
    waiting = game.trips.waiting;
    shopping = game.stall.shopping;
    offered = !!game.stall.offer;
    riding = game.voyage.riding;
    ending = game.voyage.ending;
    flying = game.voyage.flying;
    brand = game.controls.pad;
    if (touch) {
      usable = game.hands.usable;
      inHand = game.hands.inHand;
    }
    const { x, y } = game.hud.title;
    sky = !game.stall.shopping && y > -0.1 && y < 1.1 && x > -0.3 && x < 1.3;
    if (sky) hang({ x, y });
  }

  function hang({ x, y }: { x: number; y: number }) {
    const { w, h } = front!.screen.box;
    title.style.transform = `translate(calc(${x * w}px - 50%), ${y * h}px)`;
  }

  /** Draws the drill a little further. */
  let dig: (() => void) | undefined;

  /** Now, or as soon as the game has loaded. */
  function soon(act: () => void) {
    if (game) act();
    else wish = act;
  }

  /** Keys go to the game again, also after a button that is gone now. */
  function refocus() {
    const take = () => {
      if (open || map || paused || !canvas) return;
      if (!document.hasFocus()) window.focus();
      if (!document.activeElement || document.activeElement === document.body)
        canvas.focus({ preventScroll: true });
    };
    take();
    // In a frame, the page around it may take them away a little later.
    if (window !== window.parent)
      for (const wait of [0, 60, 200, 500]) setTimeout(take, wait);
  }

  function start() {
    soon(() => game?.trips.begin());
    refocus();
  }

  const visit = (kind: HallKind) => soon(() => game?.trips.visit(kind));

  /** He takes the book out first, if he can. */
  function take(id = '') {
    if (game && !open && !map && !play) game.logbook.read(id);
    else show(id);
  }

  function show(id = '') {
    if (!open) {
      const at = game?.logbook.bookAt;
      hands = at && {
        x: at.x * canvas.clientWidth,
        y: at.y * canvas.clientHeight,
      };
    }
    entry = id;
    open = true;
    sound.page();
    if (front) front.paused = true;
    if (game) {
      game.paused = true;
      game.controls.releaseAll();
    }
    address(`#${id || 'log'}`);
  }

  function close() {
    open = false;
    sound.shut();
    if (front) front.paused = false;
    if (game) {
      game.paused = false;
      game.logbook.shut();
      refocus();
    }
    address('');
  }

  function unfold() {
    if (!game || open || game.voyage.riding) return;
    game.paused = true;
    game.controls.releaseAll();
    map = game.atlas.map();
    sound.page();
  }

  function fold() {
    map = undefined;
    sound.shut();
    refocus();
    if (game) game.paused = false;
  }

  function pause() {
    if (!game || open || map || paused || game.trips.waiting) return;
    game.paused = paused = true;
    game.controls.releaseAll();
    walk = stick = undefined;
    sound.fold();
  }

  function proceed() {
    paused = false;
    if (game) game.paused = false;
    refocus();
  }

  const choices = $derived([
    { panel: 'play' as Panel, label: 'keep playing', act: proceed },
    ...(play
      ? [
          {
            panel: 'leave' as Panel,
            label: 'leave this game',
            act() {
              proceed();
              game?.arcade.quit();
            },
          },
        ]
      : [
          {
            panel: 'map' as Panel,
            label: 'map',
            act() {
              proceed();
              unfold();
            },
          },
          {
            panel: 'log' as Panel,
            label: 'log book',
            act() {
              proceed();
              take();
            },
          },
          {
            panel: 'home' as Panel,
            label: 'back to the surface',
            act() {
              proceed();
              game?.trips.home();
            },
          },
        ]),
    {
      panel: 'sound' as Panel,
      on: !muted,
      label: muted ? 'sound on' : 'sound off',
      act: mute,
      stays: true,
    },
  ]);

  function follow() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id === 'log') show();
    else if (ids.includes(id)) show(id);
  }

  function key(event: KeyboardEvent, down: boolean) {
    // Escape makes some pages take the keys away from a frame inside them.
    if (event.code === 'Escape') refocus();
    if (event.isTrusted) {
      if (game) game.controls.pad = undefined;
      brand = undefined;
    }
    if (open || map || paused || event.ctrlKey || event.metaKey || event.altKey)
      return;
    const { target } = event;
    // Links and buttons keep their own keys.
    if (
      target instanceof HTMLElement &&
      target.closest('a, button') &&
      ['Space', 'Enter'].includes(event.code)
    )
      return;
    if (!game) {
      if (!ready || walled || !down || !['Space', 'Enter'].includes(event.code))
        return;
      event.preventDefault();
      return start();
    }
    if (down && !event.repeat && event.code === 'KeyP') return pause();
    if (game.arcade.play) return playing(event, down);
    if (game.stall.shopping) return choosing(event, down);
    if (down && !event.repeat && event.code === 'Escape') return pause();
    if (down && !event.repeat && event.code === 'KeyL') return take();
    if (down && !event.repeat && event.code === 'KeyM') return unfold();
    if (down && !event.repeat && event.code === 'KeyB')
      return game.stall.shop();
    if (down && !event.repeat && event.code === 'KeyN') return mute();
    if (down && !event.repeat && event.code === 'KeyH')
      return game.trips.home();
    if (down && game.trips.waiting && event.code === 'Enter') return start();
    const action = keys[event.code];
    if (!action) return;
    event.preventDefault();
    if (!down) game.controls.release(action);
    else if (!event.repeat) game.controls.press(action);
  }

  /** At the shop: the arrows to choose, the use keys to buy, Q to leave. */
  function choosing(event: KeyboardEvent, down: boolean) {
    const way = direction(event);
    const action: Action | undefined = way
      ? way[0] < 0
        ? 'left'
        : way[0] > 0
          ? 'right'
          : way[1] < 0
            ? 'up'
            : 'down'
      : ['Escape', 'KeyQ', 'KeyB'].includes(event.code)
        ? 'read'
        : ['Enter', 'Space', 'KeyE', 'KeyF', 'KeyC', 'KeyX'].includes(
              event.code
            )
          ? 'use'
          : undefined;
    if (!action) return;
    event.preventDefault();
    if (down) game?.controls.press(action);
    else game?.controls.release(action);
  }

  /** In a minigame the menu keys steer, and everything else is the button. */
  function playing(event: KeyboardEvent, down: boolean) {
    if (!game) return;
    if (event.code === 'Escape' || event.code === 'KeyQ') {
      event.preventDefault();
      if (down) game.arcade.quit();
      return;
    }
    if (down && !event.repeat && event.code === 'KeyN') return mute();
    const [x, y] = direction(event) ?? [0, 0];
    const action: Action | undefined =
      x < 0
        ? 'left'
        : x > 0
          ? 'right'
          : y < 0
            ? 'up'
            : y > 0
              ? 'down'
              : ['Space', 'Enter', 'KeyX', 'KeyZ', 'KeyC', 'KeyE'].includes(
                    event.code
                  )
                ? 'jump'
                : undefined;
    if (!action) return;
    event.preventDefault();
    if (!down) game.controls.release(action);
    else if (!event.repeat) game.controls.press(action);
  }

  function mute() {
    muted = !muted;
    heard = true;
    sound.muted = muted;
    if (!muted) sound.commit();
  }

  /** Set once the game's code is here: a new cave, and nothing in the bag. */
  let restart: (() => void) | undefined;

  onMount(() => {
    let gone = false;
    const abort = new AbortController();
    const { signal } = abort;
    touch = matchMedia('(pointer: coarse)').matches;
    muted = sound.muted;
    heard = sound.chosen;

    // The painter gets going while the game is still on its way.
    openStudio();
    /** Tells the bar in the wall (`Loading.astro`) how much is here. */
    const share = (detail: number) =>
      window.dispatchEvent(new CustomEvent('load-share', { detail }));
    /** The bar fills up, and then the wall falls. */
    const reveal = async () => {
      const wall = document.getElementById('loading');
      if (!wall) return (walled = false);
      share(1);
      const { crumble } = await import('../../game/art/crumble.ts');
      await new Promise((done) => setTimeout(done, 450));
      if (gone || !wall.isConnected) return (walled = false);
      const down = crumble(wall);
      setTimeout(() => (walled = false), 900);
      await down;
      document.documentElement.classList.remove('loading');
    };
    walled = !!document.getElementById('loading');
    const boot = async () => {
      share(0.25);
      const [{ Screen }, { Title }] = await Promise.all([
        import('../../game/engine/screen.ts'),
        import('../../game/title.ts'),
        document.fonts.load('10px "Dig Text"'),
        document.fonts.load('20px "Dig Head"'),
      ]);
      if (gone) return;
      const screen = new Screen(canvas);
      signal.addEventListener('abort', () => screen.stop());
      screen.zoomed = (size) => (big = size);
      const resize = () => {
        screen.resize();
        const size = screen.px;
        big = size * screen.zoom;
        // The book uses the same pixels, a little smaller on big screens.
        const ratio = window.devicePixelRatio || 1;
        px = Math.max(1, Math.round(Math.min(size, 2) * ratio)) / ratio;
      };
      // An empty or older save gets what it lacks.
      const { newSave } = await import('../../game/state.ts');
      const fresh = newSave();
      const old = read();
      const first = { ...fresh, ...old, layout: fresh.layout };
      // Its seed would dig another cave now than the one that was seen.
      if (old && old.layout !== fresh.layout)
        Object.assign(first, { seed: fresh.seed, known: fresh.known });
      const surface = new Title(screen, name, first, drawn);
      surface.touch = touch;
      front = surface;
      share(0.4);
      await surface.prepare();
      if (gone) return;
      share(0.5);
      // Not sooner, or it would take a slow connection away from the surface.
      const rest = import('../../game/load.ts').then(({ loadGame }) =>
        loadGame((part) => share(0.5 + part * 0.45))
      );
      resize();
      screen.show(surface);
      window.addEventListener('resize', resize, { signal });
      ready = true;
      document.documentElement.classList.add('digging');
      if (alone) follow();
      // The play button of the page has been pressed already.
      else start();

      const Game = await rest;
      if (gone) return;
      const begin = async (stored: Save, title?: Title) => {
        const next = new Game(
          screen,
          name,
          {
            save(next) {
              save = {
                ...next,
                seen: [...next.seen],
                run: [...next.run],
                trophies: [...next.trophies],
              };
              try {
                localStorage.setItem(STORE, JSON.stringify(next));
              } catch {
                // Blocked storage: progress lasts as long as the page.
              }
            },
            log: show,
            map: unfold,
            play(on) {
              play = on;
              if (!on) refocus();
            },
            drawn,
          },
          stored,
          title
        );
        next.controls.touch = touch;
        await next.prepare();
        if (gone) return;
        game?.close();
        game = next;
        save = next.save;
        next.paused = open;
        screen.show(next);
        if (import.meta.env.DEV) Object.assign(window, { dig: next });
      };
      await begin(first, surface);
      if (gone) return;
      onready?.();
      void reveal();
      restart = () => void begin(newSave());
      wish?.();
      wish = undefined;
      art = await import('../../game/art/book.ts');
      Pause = (await import('./PauseMenu.svelte')).default;
    };
    boot().catch((error) => {
      // The page is still there as text.
      document.getElementById('loading')?.remove();
      throw error;
    });

    window.addEventListener('keydown', (event) => key(event, true), { signal });
    window.addEventListener('keyup', (event) => key(event, false), { signal });
    window.addEventListener('blur', () => game?.controls.releaseAll(), {
      signal,
    });
    if (alone) window.addEventListener('hashchange', follow, { signal });
    canvas.addEventListener(
      'wheel',
      (event) => {
        // A pinch arrives as a wheel with ctrl: that is the browser's zoom.
        if (event.ctrlKey) return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : 1;
        game?.camera.scroll(
          event.deltaX * unit * 0.45,
          event.deltaY * unit * 0.45,
          true
        );
      },
      { signal, passive: false }
    );
    // The left button digs where it points. A finger does once it has been
    // still for a moment, or taps; moving at once brings up the stick to walk
    // with. The middle button looks around, and so does a finger as long as
    // nobody plays.
    let drag: { x: number; y: number } | undefined;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let digs = false;
    // Two fingers that land together zoom; one that comes to the stick later
    // only digs.
    const fingers = new Map<number, { x: number; y: number; at: number }>();
    let pinch: { far: number; zoom: number } | undefined;
    const apart = () => {
      const [a, b] = [...fingers.values()];
      return b ? Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) : 0;
    };
    const place = (event: PointerEvent) =>
      [
        event.offsetX / canvas.clientWidth,
        event.offsetY / canvas.clientHeight,
      ] as const;
    still(canvas);
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (!game) return;
        if (event.pointerType === 'mouse') game.controls.pad = undefined;
        canvas.setPointerCapture(event.pointerId);
        if (event.pointerType !== 'mouse' && !waiting) {
          const first = [...fingers.values()][0];
          const { clientX: x, clientY: y, timeStamp: at } = event;
          fingers.set(event.pointerId, { x, y, at });
          if (pinch) return;
          const together = first && (at - first.at < 260 || !walk?.moved);
          if (
            fingers.size === 2 &&
            together &&
            !game.arcade.play &&
            !shopping
          ) {
            clearTimeout(hold);
            hold = drag = walk = undefined;
            digs = false;
            game.controls.steer(0, 0);
            game.controls.digAt(...place(event), false);
            pinch = { far: apart(), zoom: game.screen.zoom };
            return;
          }
          const corner = home?.getBoundingClientRect();
          const near =
            corner &&
            event.clientX < corner.right + corner.width / 2 &&
            event.clientY > corner.top - corner.height / 2;
          // Around its place at rest it is the stick at once; in a game only
          // there, as those are played with the finger too.
          if (!walk && near)
            return walkFrom(event.pointerId, event.clientX, event.clientY);
        }
        if (game.controls.point(...place(event), true)) return;
        if (event.pointerType === 'mouse' && event.button === 0) {
          digs = true;
          return game.controls.digAt(...place(event), true);
        }
        if (event.pointerType === 'mouse' && event.button === 2) {
          const [x, y] = place(event);
          game.controls.cursor = { x, y };
          return game.controls.press('throw');
        }
        if (event.button > 1) return;
        drag = { x: event.clientX, y: event.clientY };
        const at = place(event);
        clearTimeout(hold);
        if (event.pointerType !== 'mouse')
          hold = setTimeout(() => {
            hold = undefined;
            drag = undefined;
            digs = true;
            game?.controls.digAt(...at, true);
          }, 190);
      },
      { signal }
    );
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (!game) return;
        const finger = fingers.get(event.pointerId);
        if (finger) [finger.x, finger.y] = [event.clientX, event.clientY];
        if (pinch) {
          if (fingers.size > 1)
            game.screen.zoom = (pinch.zoom * apart()) / pinch.far;
          return;
        }
        if (walk?.id === event.pointerId) return walkTo(event);
        // Where the mouse is, the keys should go too.
        if (event.pointerType === 'mouse' && !document.hasFocus()) refocus();
        if (event.pointerType === 'mouse' || game.arcade.play || digs) {
          const [x, y] = place(event);
          game.controls.cursor = { x, y };
        }
        if (!drag) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!dx && !dy) return;
        if (hold) {
          if (Math.hypot(dx, dy) < 9) return;
          clearTimeout(hold);
          hold = undefined;
          if (!waiting && !walk) {
            walkFrom(event.pointerId, drag.x, drag.y);
            drag = undefined;
            return walkTo(event);
          }
          // A second finger beside the stick digs.
          if (!waiting) {
            drag = undefined;
            digs = true;
            return game.controls.digAt(...place(event), true);
          }
        }
        const share = (game.width / canvas.clientWidth) * 1.3;
        game.camera.scroll(-dx * share, -dy * share, false);
        drag = { x: event.clientX, y: event.clientY };
      },
      { signal }
    );
    for (const type of ['pointerup', 'pointercancel'] as const)
      canvas.addEventListener(
        type,
        (event) => {
          fingers.delete(event.pointerId);
          if (pinch) {
            game?.screen.settle();
            // The other finger has to go up as well.
            if (!fingers.size) pinch = undefined;
            return lift();
          }
          if (walk?.id === event.pointerId) {
            const still = !walk.moved && type === 'pointerup';
            walk = undefined;
            game?.controls.steer(0, 0);
            if (!still || !game) return;
            // Not pushed at all: a tap like any other.
            if (game.controls.point(...place(event), true))
              game.controls.point(...place(event), false);
            else {
              game.controls.tapAt(...place(event));
              game.controls.digAt(...place(event), false);
              lift();
            }
            return;
          }
          drag = undefined;
          if (!game || game.controls.point(...place(event), false)) return;
          if (hold && type === 'pointerup')
            game.controls.tapAt(...place(event));
          clearTimeout(hold);
          hold = undefined;
          digs = false;
          game.controls.release('throw');
          game.controls.digAt(...place(event), false);
          // A finger that is gone points at nothing.
          if (event.pointerType !== 'mouse') lift();
        },
        { signal }
      );
    const lift = () =>
      setTimeout(() => {
        if (game && !digs && !game.arcade.play)
          game.controls.cursor = undefined;
      }, 200);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), {
      signal,
    });

    const pads = watchPad({
      game: () => game,
      menu: () => open || !!map || paused,
      map: unfold,
      pause,
      begin: () => ready && !walled && start(),
      shoulder: (way) =>
        open ? book?.leafTo(way) : chart?.zoom(way > 0 ? 1.5 : 1 / 1.5),
      scroll: (by) => book?.scroll(by),
    });
    // The mouse was moved: whoever does that has it in the hand.
    window.addEventListener(
      'pointermove',
      (event) => {
        const far = Math.abs(event.movementX) + Math.abs(event.movementY);
        if (event.pointerType !== 'mouse' || far < 3) return;
        if (game) game.controls.pad = undefined;
        brand = undefined;
      },
      { signal }
    );
    signal.addEventListener('abort', pads);

    return () => {
      gone = true;
      abort.abort();
      game?.close();
      document.documentElement.classList.remove('digging');
    };
  });

  /** Without the browser around it. */
  let full = $state(false);
  onMount(() => {
    const see = () => (full = !!document.fullscreenElement);
    document.addEventListener('fullscreenchange', see);
    return () => document.removeEventListener('fullscreenchange', see);
  });
  /** Opened from the home screen it is that already. */
  const app = () =>
    ['fullscreen', 'standalone'].some(
      (mode) => matchMedia(`(display-mode: ${mode})`).matches
    );
  function fill() {
    refocus();
    if (document.fullscreenElement) return void document.exitFullscreen();
    const ask = document.documentElement.requestFullscreen;
    const cannot = () =>
      game?.hud.say(
        window === window.parent
          ? 'Add this page to your home screen'
          : 'Not from inside this frame'
      );
    if (!document.fullscreenEnabled || !ask) return cannot();
    ask.call(document.documentElement, { navigationUI: 'hide' }).catch(cannot);
  }

  interface Hud {
    icon: keyof typeof icons;
    label: string;
    key: string;
    /** The same on a controller. */
    on?: PadButton;
    act: () => void;
  }
  const hud = $derived<Hud[]>([
    {
      icon: 'home',
      label: 'back to the surface',
      key: 'H',
      act() {
        game?.trips.home();
        refocus();
      },
    },
    { icon: 'map', label: 'map', key: 'M', on: 'view', act: unfold },
    {
      icon: 'shop',
      label: 'shop',
      key: 'B',
      on: 'RS',
      act() {
        game?.stall.shop();
        refocus();
      },
    },
    { icon: 'pause', label: 'pause', key: 'P', on: 'menu', act: pause },
    {
      icon: muted ? 'mute' : 'sound',
      label: muted ? 'sound on' : 'sound off',
      key: 'N',
      act() {
        mute();
        refocus();
      },
    },
    ...(touch && (full || !app())
      ? [
          {
            icon: full ? ('shrink' as const) : ('grow' as const),
            label: full ? 'leave full screen' : 'full screen',
            key: '',
            act: fill,
          },
        ]
      : []),
  ]);

  /** Before a game, and in a small one, there is only the sound. */
  const shown = $derived(
    hud.filter(({ key }) => key === 'N' || (!waiting && (!play || key === 'P')))
  );

  let stick = $state<{ x: number; y: number; dx: number; dy: number }>();
  /** The one to walk with, under the finger that moves it. */
  let walk = $state<{
    id: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
    moved: boolean;
  }>();
  /** Where that one waits. */
  let home = $state<HTMLElement>();

  function walkFrom(id: number, x: number, y: number) {
    game?.sound.wake();
    walk = { id, x, y, dx: 0, dy: 0, moved: false };
  }
  function walkTo(event: PointerEvent) {
    if (!walk || !game) return;
    // A dialog took over.
    if (open || map || paused) {
      walk = undefined;
      return game.controls.steer(0, 0);
    }
    const reach = 26 * px;
    let { x, y } = walk;
    const far = Math.hypot(event.clientX - x, event.clientY - y);
    // Comes along with a finger that goes too far, so turning back is quick.
    const pull = far > reach * 1.5 ? 1 - (reach * 1.5) / far : 0;
    x += (event.clientX - x) * pull;
    y += (event.clientY - y) * pull;
    const [dx, dy] = [event.clientX - x, event.clientY - y];
    const short = Math.min(1, reach / (Math.hypot(dx, dy) || 1));
    walk = {
      ...walk,
      x,
      y,
      dx: dx * short,
      dy: dy * short,
      moved: walk.moved || far > 8,
    };
    game.controls.steer(walk.dx / reach, walk.dy / reach);
  }

  /** Copies a sprite of the game. */
  function copy(node: HTMLCanvasElement, sprite: HTMLCanvasElement) {
    const update = (from: HTMLCanvasElement) => {
      node.width = from.width;
      node.height = from.height;
      node.getContext('2d')?.drawImage(from, 0, 0);
    };
    update(sprite);
    return { update };
  }

  /** The throw button: holding it brings up a stick to aim. */
  function aimer(node: HTMLElement) {
    still(node);
    const reach = () => 30 * px;
    const down = (event: PointerEvent) => {
      event.preventDefault();
      node.setPointerCapture(event.pointerId);
      if (!game?.tools.aims) return;
      game.sound.wake();
      stick = { x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
    };
    const move = (event: PointerEvent) => {
      if (!stick || !game) return;
      const dx = event.clientX - stick.x;
      const dy = event.clientY - stick.y;
      const far = Math.hypot(dx, dy);
      const short = Math.min(1, reach() / (far || 1));
      stick = { ...stick, dx: dx * short, dy: dy * short };
      // A small wobble is still a plain tap.
      game.controls.aim =
        far > 8 ? { x: stick.dx / reach(), y: stick.dy / reach() } : undefined;
    };
    const up = (event: PointerEvent) => {
      if (!stick) return;
      stick = undefined;
      if (event.type === 'pointerup' && game?.tools.aims) game.tools.toss();
      if (game) game.controls.aim = undefined;
    };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      node.addEventListener(type, up as EventListener);
    node.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Two quick taps there do not select a word somewhere on the page. */
  function still(node: HTMLElement) {
    node.addEventListener('touchstart', (event) => event.preventDefault(), {
      passive: false,
    });
  }

  /** A touch button: held for as long as the finger is on it. */
  function pad(node: HTMLElement, action: Action) {
    still(node);
    const down = (event: PointerEvent) => {
      event.preventDefault();
      node.setPointerCapture(event.pointerId);
      game?.controls.press(action);
    };
    const up = () => game?.controls.release(action);
    node.addEventListener('pointerdown', down);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      node.addEventListener(type, up);
    node.addEventListener('contextmenu', (event) => event.preventDefault());
  }
</script>

<div
  class={['dig', { ready, touch }]}
  style:--px={`${px}px`}
  style:--big={`${big}px`}
>
  <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
  <canvas
    bind:this={canvas}
    tabindex="-1"
    role="img"
    aria-label={`A cave with ${regions} regions, one for every job and project. The log book has all of it as text.`}
  ></canvas>
  <h1>{name}</h1>
  <nav aria-label="Primary navigation" class={{ away: open }}>
    {#if play}
      <button type="button" onclick={() => game?.arcade.quit()}
        >{#if brand}<PadKey name="B" {brand} /> leave{:else}{touch
            ? 'leave'
            : 'leave (Q)'}{/if}</button
      >
    {:else}
      {#if onleave}
        <button type="button" onclick={onleave} aria-label="back to the page"
          >{touch ? 'back' : 'back to the page'}</button
        >
      {/if}
      <a
        href="#log"
        onclick={(event) => {
          if (!ready) return;
          event.preventDefault();
          take();
        }}>log book</a
      >
      {#if alone}<a href="/blog">blog</a>{/if}
      <a
        href="/projects"
        onclick={(event) => {
          // In the game they are a place to go to.
          if (!ready || event.metaKey || event.ctrlKey || event.shiftKey)
            return;
          event.preventDefault();
          visit('projects');
        }}>projects</a
      >
      <a href="/resume.pdf">résumé</a>
    {/if}
  </nav>
  <div
    class="title"
    class:gone={!sky || play}
    inert={!sky || play}
    bind:this={title}
  >
    <ul>
      {#each links as { icon, label, href } (icon)}
        <li>
          <a class={icon} {href} aria-label={label} title={label} rel="me">
            <Pixels {icon} size="var(--big)" />
          </a>
        </li>
      {/each}
    </ul>
    {#if ready && waiting && alone && !walled}
      <button
        type="button"
        class="play"
        onclick={start}
        out:scale={{ duration: 180, start: 0.4 }}
      >
        <Pixels icon="play" size="calc(var(--big) * 2)" />Play
      </button>
      {#if brand}<p class="hint">or press <PadKey name="A" {brand} /></p>
      {:else if !touch}<p class="hint">or press space</p>{/if}
    {/if}
  </div>
  {#if ending}
    <section
      class="ending"
      class:flying
      aria-label="Contact"
      out:fade={{ duration: 200 }}
    >
      <h2>{name}</h2>
      <p>Software engineer. Say hi!</p>
      <ul>
        {#each links as { icon, label, href }, i (icon)}
          <li style:--i={i}>
            <a class={icon} {href} rel="me">
              <span><Pixels {icon} size="var(--px)" /></span>
              <span>
                <small>{label}</small>
                {href.replace(/^(https?:\/\/(www\.)?|mailto:)/, '')}
              </span>
            </a>
          </li>
        {/each}
      </ul>
      {#if !flying}<button
          type="button"
          onclick={() => {
            game?.voyage.descend();
            refocus();
          }}
        >
          {#if brand}<PadKey name="A" {brand} />{:else if !touch}<kbd>space</kbd
            >{/if}Back down to earth
        </button>
        <p class="fly">
          {brand
            ? 'The stick flies'
            : touch
              ? 'Drag to fly'
              : 'Arrows or WASD fly'} around
        </p>{/if}
    </section>
  {/if}
  {#if ready && !open && !map && !shopping && !riding}
    <div class={['hud', { touch }]}>
      {#each shown as { icon, label, key, on, act } (label)}
        <button
          type="button"
          class:hint={key === 'N' && !heard}
          class:offer={key === 'B' && offered}
          title={key && !brand ? `${label} (${key})` : label}
          aria-label={label}
          onclick={act}
        >
          <Pixels {icon} size="var(--px)" />
          {#if brand}{#if on}<PadKey name={on} {brand} />{/if}
          {:else if !touch}<kbd>{key}</kbd>{/if}
          {#if key === 'N' && !heard}<span>unmute</span>{/if}
        </button>
      {/each}
    </div>
  {/if}
  {#if ready && touch && !waiting && !open && !map && !shopping && !ending}
    <div class="stick rest" class:used={walk} bind:this={home}><i></i></div>
    <div class="pad acts">
      <!-- Only there while they do something. -->
      {#if usable}
        <button
          type="button"
          class="use"
          aria-label="Use"
          use:pad={'use'}
          transition:scale={{ duration: 160 }}
        >
          <Pixels icon="hand" size="var(--px)" />
        </button>
      {/if}
      {#if inHand}
        <button
          type="button"
          class="aim"
          aria-label="Throw"
          use:aimer
          transition:scale={{ duration: 160 }}
        >
          <canvas
            use:copy={inHand}
            style:width={`calc(var(--px) * ${inHand.width})`}
            style:height={`calc(var(--px) * ${inHand.height})`}
          ></canvas>
        </button>
      {/if}
      {#if !riding}<button
          type="button"
          class="hop"
          aria-label="Jump"
          use:pad={'jump'}
        >
          <Pixels icon="up" size="var(--px)" />
        </button>{/if}
      {#if !riding && !play}
        <button
          type="button"
          class="dash"
          aria-label="Dash or roll"
          use:pad={'dodge'}
          transition:scale={{ duration: 160 }}
        >
          <Pixels icon="dash" size="var(--px)" />
        </button>
      {/if}
    </div>
    {#if stick}
      <div class="stick" style:left={`${stick.x}px`} style:top={`${stick.y}px`}>
        <i style:translate={`${stick.dx}px ${stick.dy}px`}></i>
      </div>
    {/if}
  {/if}
  {#if walk}
    <div class="stick" style:left={`${walk.x}px`} style:top={`${walk.y}px`}>
      <i style:translate={`${walk.dx}px ${walk.dy}px`}></i>
    </div>
  {/if}
</div>

{#if paused && Pause}
  <Pause {px} {brand} {touch} {choices} onclose={proceed} />
{/if}

{#if map}
  <GameMap
    bind:this={chart}
    {map}
    {brand}
    {px}
    draw={(node) => game?.atlas.drawMap(node)}
    onclose={fold}
    onwarp={(id) => {
      if (id) game?.trips.warp(id);
      else game?.trips.home();
      fold();
    }}
    onhall={(kind) => {
      game?.trips.visit(kind);
      fold();
    }}
    onrestart={() => {
      try {
        localStorage.removeItem(STORE);
      } catch {
        // Nothing was kept.
      }
      fold();
      restart?.();
    }}
  />
{/if}

<LogBook
  bind:this={book}
  {brand}
  {sections}
  {ready}
  {open}
  {entry}
  {px}
  {art}
  seen={save?.seen ?? []}
  run={save?.run ?? []}
  trophies={save?.trophies ?? []}
  onclose={close}
  from={hands}
  onpick={show}
  onwarp={(id) => {
    game?.trips.warp(id);
    close();
  }}
/>

<style>
  .dig {
    position: relative;
    /* Holding a finger or a button down is part of the game. */
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: none;
    /* On iPhones every browser only knows the first. */
    -webkit-user-select: none;
    user-select: none;
    height: 100vh;
    height: 100dvh;
    overflow: hidden;
    font:
      calc(var(--px) * 10) / calc(var(--px) * 13) 'Dig Text',
      monospace;
    font-synthesis: none;
    /* The sky of the game, for until it is there: `--art` is one pixel of it. */
    --art: var(--size, 3px);
    --floor: 76%;
    --sky: calc(var(--floor) - var(--art) * 210);
    background: linear-gradient(
      #2b2c62 calc(var(--sky) + var(--art) * 70),
      #3b3a78 0 calc(var(--sky) + var(--art) * 104),
      #5a4a8c 0 calc(var(--sky) + var(--art) * 132),
      #8a5a98 0 calc(var(--sky) + var(--art) * 158),
      #c46c8e 0 calc(var(--sky) + var(--art) * 184),
      #ee8c74 0 var(--floor),
      #6fae4a 0 calc(var(--floor) + var(--art) * 3),
      #4a2e2a 0
    );
  }
  .dig:not(.ready) {
    --big: var(--art) !important;
  }
  @media (orientation: portrait) {
    .dig {
      --floor: 62%;
    }
  }
  .dig > canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    image-rendering: pixelated;
  }
  h1 {
    position: absolute;
    top: calc(
      var(--floor) - var(--art) * (var(--top, 186) + var(--scale, 3) * 4)
    );
    left: 0;
    width: 100%;
    margin: 0;
    font:
      calc(var(--art) * 18.6667 * var(--scale, 3)) / 1 'Dig Head',
      monospace;
    color: #fff4dc;
    text-shadow:
      var(--art) 0 0 #17111f,
      calc(var(--art) * -1) 0 0 #17111f,
      0 calc(var(--art) * -1) 0 #17111f,
      0 var(--art) 0 #3b2350,
      0 calc(var(--art) * 2) 0 #3b2350,
      0 calc(var(--art) * 3) 0 #3b2350,
      0 calc(var(--art) * 4) 0 #17111f;
    text-align: center;
    pointer-events: none;
  }
  /* The game writes the name in the sky itself. */
  .ready h1 {
    opacity: 0;
  }
  canvas:focus {
    outline: none;
  }
  .title {
    position: absolute;
    top: calc(
      var(--floor) - var(--art) * (var(--top, 186) - var(--scale, 3) * 10 - 32)
    );
    left: 50%;
    width: max-content;
    transform: translateX(-50%);
    display: grid;
    justify-items: center;
    gap: calc(var(--big) * 6);
  }
  .ready .title {
    top: 0;
    left: 0;
    padding-top: calc(var(--big) * 5);
  }
  /* Between the links a finger reaches the game. */
  .title {
    pointer-events: none;
  }
  .title :is(a, button) {
    pointer-events: auto;
  }
  .title.gone :is(a, button) {
    pointer-events: none;
  }
  /* Straight on the night sky, no box around it. */
  .ending {
    --line:
      var(--px) 0 0 #0a081e, calc(var(--px) * -1) 0 0 #0a081e,
      0 var(--px) 0 #0a081e, 0 calc(var(--px) * -1) 0 #0a081e;
    position: absolute;
    inset: 40% 0 auto;
    display: grid;
    justify-items: center;
    gap: calc(var(--px) * 5);
    padding: 0 calc(var(--px) * 8);
    color: #fff4dc;
    text-align: center;
    text-shadow: var(--line);
    pointer-events: none;
  }
  /* Beside the drill, or over it. */
  .ending.flying {
    inset: 0 3% 0 44%;
    align-content: center;
  }
  .ending.flying ul {
    display: grid;
  }
  @media (max-aspect-ratio: 1.15) {
    .ending ul {
      display: grid;
    }
    .ending.flying {
      inset: 7% 0 auto;
    }
  }
  /* On a big screen the name is meant to fill the sky. */
  @media (min-width: 1280px) and (min-height: 720px) {
    .ending {
      zoom: 1.5;
    }
  }
  .ending > * {
    animation: rise 0.5s steps(8) backwards;
  }
  .ending h2 {
    margin: 0;
    font:
      calc(var(--px) * 37.333) / calc(var(--px) * 26) 'Dig Head',
      monospace;
    text-shadow: 0 calc(var(--px) * 2) 0 #5a4a8c;
  }
  .ending p {
    margin: 0 0 calc(var(--px) * 3);
    color: #ffc93d;
    animation-delay: 0.2s;
  }
  .ending .fly {
    margin: 0;
    font-size: 0.8em;
    color: #b8b0d8;
  }
  .ending ul {
    display: flex;
    flex-wrap: wrap;
    gap: calc(var(--px) * 7) calc(var(--px) * 16);
    justify-content: center;
    padding: 0;
    margin: 0;
    list-style: none;
    animation: none;
  }
  .ending li {
    animation: rise 0.5s steps(8) backwards;
    animation-delay: calc(0.4s + var(--i) * 0.15s);
  }
  .ending a {
    display: flex;
    gap: calc(var(--px) * 5);
    align-items: center;
    color: inherit;
    text-align: left;
    text-decoration: none;
    pointer-events: auto;
    transition: translate 0.12s;
  }
  .ending a:is(:hover, :focus-visible) {
    color: #ffc93d;
    translate: 0 calc(var(--px) * -1);
  }
  .ending a > span:first-child {
    --cut: var(--px);
    padding: var(--px);
    background: var(--tile);
    border: var(--px) solid #17111f;
    box-shadow:
      inset 0 var(--px) 0 rgb(255 255 255 / 0.3),
      inset 0 calc(var(--px) * -1) 0 rgb(0 0 0 / 0.3);
  }
  .ending small {
    display: block;
    font-size: inherit;
    line-height: calc(var(--px) * 11);
    color: #b8b0e0;
  }
  .ending button {
    padding: calc(var(--px) * 3);
    margin-top: calc(var(--px) * 5);
    font: inherit;
    color: #8fffe0;
    text-shadow: inherit;
    pointer-events: auto;
    cursor: pointer;
    background: none;
    border: 0;
    animation-delay: 1.1s;
  }
  .ending button:is(:hover, :focus-visible) {
    color: #ffffff;
  }
  .ending kbd {
    padding: 0 calc(var(--px) * 3);
    margin-right: calc(var(--px) * 4);
    font: inherit;
    color: #17111f;
    text-shadow: none;
    background: #fff4dc;
    box-shadow: 0 var(--px) 0 #c8b89a;
  }
  .ending :is(a, button):focus-visible {
    outline: var(--px) solid #ffc93d;
    outline-offset: var(--px);
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(calc(var(--px) * 12));
    }
  }
  .title.gone {
    visibility: hidden;
    opacity: 0;
    transition:
      opacity 0.2s,
      visibility 0s 0.2s;
  }
  .title ul {
    display: flex;
    gap: calc(var(--big) * 6);
    padding: 0;
    margin: 0;
    list-style: none;
  }
  .title a {
    display: block;
    padding: var(--big);
    background: var(--tile);
    border: var(--big) solid #17111f;
    box-shadow:
      inset 0 var(--big) 0 rgb(255 255 255 / 0.3),
      inset 0 calc(var(--big) * -1) 0 rgb(0 0 0 / 0.3);
  }
  :is(.title, .ending) .github {
    --tile: #3a3248;
  }
  :is(.title, .ending) .linkedin {
    --tile: #2f6fc0;
  }
  :is(.title, .ending) .email {
    --tile: #c8406f;
  }
  /* No square corners: one pixel is missing in each. */
  .title a,
  .ending a > span:first-child,
  .play,
  .hud button {
    --cut: var(--big);
    clip-path: polygon(
      var(--cut) 0,
      calc(100% - var(--cut)) 0,
      calc(100% - var(--cut)) var(--cut),
      100% var(--cut),
      100% calc(100% - var(--cut)),
      calc(100% - var(--cut)) calc(100% - var(--cut)),
      calc(100% - var(--cut)) 100%,
      var(--cut) 100%,
      var(--cut) calc(100% - var(--cut)),
      0 calc(100% - var(--cut)),
      0 var(--cut),
      var(--cut) var(--cut)
    );
  }
  .title .play {
    --cut: calc(var(--big) * 2);
  }
  .hud button {
    --cut: var(--px);
  }
  .title a,
  .play {
    transition: translate 0.12s;
  }
  .title a:hover,
  .play:hover {
    translate: 0 calc(var(--big) * -1);
  }
  .title a:active,
  .play:active {
    translate: 0 var(--big);
  }
  .title :is(a, button):focus-visible,
  .hud button:focus-visible {
    outline: var(--px) solid #ffc93d;
    outline-offset: calc(var(--px) * -1);
  }
  .play {
    position: relative;
    margin-top: calc(var(--big) * 5);
    display: flex;
    gap: calc(var(--big) * 8);
    align-items: center;
    padding: calc(var(--big) * 5) calc(var(--big) * 14) calc(var(--big) * 7);
    overflow: hidden;
    font:
      calc(var(--big) * 37.333) / calc(var(--big) * 24) 'Dig Head',
      monospace;
    color: #fff4dc;
    text-shadow: 0 calc(var(--big) * 2) 0 #1c5230;
    cursor: pointer;
    background: #3f9a52;
    border: calc(var(--big) * 2) solid #17111f;
    box-shadow:
      inset 0 calc(var(--big) * 2) 0 #a8f09a,
      inset 0 calc(var(--big) * -3) 0 #256a3c;
    animation: bob 1.6s ease-in-out infinite;
  }
  /* A gleam that runs over it every few seconds. */
  .play::after {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: calc(var(--big) * 10);
    content: '';
    background: rgb(255 255 255 / 0.4);
    transform: translateX(-300%) skewX(-20deg);
    animation: gleam 3.2s linear infinite;
  }
  .play:hover {
    background: #4fb062;
  }
  .hint {
    margin: calc(var(--big) * -2) 0 0;
    font:
      calc(var(--big) * 10) / calc(var(--big) * 12) 'Dig Text',
      monospace;
    color: #fff4dc;
    text-shadow:
      var(--big) 0 0 #17111f,
      calc(var(--big) * -1) 0 0 #17111f,
      0 var(--big) 0 #17111f,
      0 calc(var(--big) * -1) 0 #17111f;
  }
  @keyframes bob {
    50% {
      transform: translateY(calc(var(--big) * -3));
    }
  }
  @keyframes gleam {
    0%,
    60% {
      transform: translateX(-300%) skewX(-20deg);
    }
    100% {
      transform: translateX(1200%) skewX(-20deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .play,
    .play::after {
      animation: none;
    }
  }
  .hud {
    position: absolute;
    bottom: calc(var(--px) * 7);
    left: calc(var(--px) * 7);
    display: flex;
    gap: calc(var(--px) * 5);
  }
  .hud.touch {
    /* The bottom belongs to the thumbs. */
    top: calc(var(--px) * 29);
    right: calc(var(--px) * 13);
    bottom: auto;
    left: auto;
  }
  .hud button {
    display: flex;
    gap: calc(var(--px) * 4);
    align-items: center;
    padding: calc(var(--px) * 3) calc(var(--px) * 4) calc(var(--px) * 4);
    font: inherit;
    color: #fff4dc;
    cursor: pointer;
    background: #3a3248;
    border: var(--px) solid #17111f;
    box-shadow:
      inset 0 var(--px) 0 #6a6480,
      inset 0 calc(var(--px) * -1) 0 #241d33;
  }
  .hud.touch button {
    padding: calc(var(--px) * 5) calc(var(--px) * 4);
  }
  /* The only one that says what it does, until it has been used. */
  .hud button.hint {
    background: #2f8f4e;
    box-shadow:
      inset 0 var(--px) 0 #6fd08a,
      inset 0 calc(var(--px) * -1) 0 #1f6236;
    animation: nudge 5s 2s 4;
  }
  .hud button.offer {
    background: #b8742a;
    box-shadow:
      inset 0 var(--px) 0 #ffd23d,
      inset 0 calc(var(--px) * -1) 0 #7a4a18;
    animation: nudge 2.4s 3;
  }
  @keyframes nudge {
    0%,
    12%,
    100% {
      transform: none;
    }
    3%,
    9% {
      transform: rotate(-4deg) scale(1.06);
    }
    6% {
      transform: rotate(4deg) scale(1.06);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .hud button:is(.hint, .offer) {
      animation: none;
    }
  }
  .hud button:hover {
    background: #4a4260;
  }
  .hud button:active {
    translate: 0 var(--px);
  }
  .hud kbd {
    font: inherit;
    color: #ffc93d;
  }
  .away {
    visibility: hidden;
  }
  nav {
    position: absolute;
    top: calc(var(--px) * 7);
    right: calc(var(--px) * 9);
    display: flex;
    gap: calc(var(--px) * 9);
  }
  nav button {
    padding: 0;
    font: inherit;
    cursor: pointer;
    background: none;
    border: 0;
  }
  nav :is(a, button) {
    color: #fff4dc;
    text-decoration: none;
    text-shadow:
      var(--px) 0 0 #17111f,
      calc(var(--px) * -1) 0 0 #17111f,
      0 var(--px) 0 #17111f,
      0 calc(var(--px) * -1) 0 #17111f,
      var(--px) var(--px) 0 #17111f,
      calc(var(--px) * -1) var(--px) 0 #17111f,
      var(--px) calc(var(--px) * -1) 0 #17111f,
      calc(var(--px) * -1) calc(var(--px) * -1) 0 #17111f;
  }
  nav :is(a, button):hover {
    color: #ffc93d;
  }
  nav :is(a, button):focus-visible {
    outline: var(--px) solid #ffc93d;
    outline-offset: var(--px);
  }
  /* Out of the round corners of a phone. */
  .touch nav {
    top: calc(var(--px) * 11);
    right: calc(var(--px) * 13);
  }
  .pad button {
    position: absolute;
    display: grid;
    place-items: center;
    width: calc(var(--px) * 30);
    height: calc(var(--px) * 30);
    padding: 0;
    touch-action: none;
    background: rgb(23 17 31 / 0.45);
    border: var(--px) solid #fff4dc;
    border-radius: 50%;
  }
  .pad button:active {
    background: #e0508a;
  }
  .pad canvas {
    image-rendering: pixelated;
  }
  .pad .hop {
    right: calc(var(--px) * 14);
    bottom: calc(var(--px) * 16 + env(safe-area-inset-bottom));
    width: calc(var(--px) * 40);
    height: calc(var(--px) * 40);
  }
  .pad .aim {
    right: calc(var(--px) * 60);
    bottom: calc(var(--px) * 16 + env(safe-area-inset-bottom));
  }
  .pad .dash {
    right: calc(var(--px) * 53);
    bottom: calc(var(--px) * 51 + env(safe-area-inset-bottom));
  }
  .pad .use {
    right: calc(var(--px) * 19);
    bottom: calc(var(--px) * 64 + env(safe-area-inset-bottom));
  }
  .stick {
    position: absolute;
    width: calc(var(--px) * 72);
    height: calc(var(--px) * 72);
    margin: calc(var(--px) * -36);
    pointer-events: none;
    background: rgb(23 17 31 / 0.45);
    border: var(--px) solid #fff4dc;
    border-radius: 50%;
  }
  /* In its corner until a finger wants it. */
  .stick.rest {
    bottom: calc(var(--px) * 12 + env(safe-area-inset-bottom));
    left: calc(var(--px) * 12);
    margin: 0;
    opacity: 0.75;
    transition: opacity 0.18s;
  }
  .stick.used {
    opacity: 0;
  }
  .stick i {
    position: absolute;
    inset: calc(var(--px) * 22);
    background: #e0508a;
    border: var(--px) solid #17111f;
    border-radius: 50%;
    box-shadow: inset 0 calc(var(--px) * 2) 0 #ff9ac0;
  }
</style>
