/*
 * The game on top of any other page. Its code and what it says about the
 * portfolio are loaded when somebody points at the play button; the page stays
 * where it is behind it.
 */
import { mount, unmount } from 'svelte';
import { Curtain, fetchRock } from './art/curtain.ts';

let parts:
  | Promise<
      [typeof import('../components/svelte/DigGame.svelte').default, GameProps]
    >
  | undefined;
type GameProps = Awaited<
  ReturnType<typeof import('../lib/game-page.ts').gameProps>
>;

export const fetchGame = () => {
  void fetchRock();
  return (parts ??= Promise.all([
    import('../components/svelte/DigGame.svelte').then((m) => m.default),
    fetch('/game.json').then((r): Promise<GameProps> => r.json()),
  ]).catch((error) => {
    // Another try may work.
    parts = undefined;
    throw error;
  }));
};

let playing = false;

export async function playHere() {
  if (playing) return;
  playing = true;
  const root = document.documentElement;
  const loading = fetchGame();
  loading.catch(() => {});
  const back = document.activeElement;
  // Beside the body, which another page would replace.
  const host = document.createElement('div');
  host.className = 'game-host';
  root.append(host);
  const middle = [innerWidth / 2, innerHeight / 2] as const;
  const curtain = new Curtain(host, await fetchRock());
  await curtain.fall();
  root.classList.add('playing');
  document.body.inert = true;

  let game: ReturnType<typeof mount> | undefined;
  const clear = () => {
    if (game) void unmount(game);
    game = undefined;
    root.classList.remove('playing');
    document.body.inert = false;
  };
  const finish = () => {
    host.remove();
    playing = false;
    if (back instanceof HTMLElement && back.isConnected)
      back.focus({ preventScroll: true });
  };

  let leaving = false;
  const leave = async () => {
    if (leaving) return;
    leaving = true;
    const over = new Curtain(host, await fetchRock());
    await over.close(...middle);
    clear();
    await over.rise();
    finish();
  };
  // A link in the game goes to another page: then that is what is behind it.
  document.addEventListener('astro:after-swap', () => void leave(), {
    once: true,
  });

  try {
    const [DigGame, props] = await curtain.wait(loading).then(() => loading);
    await curtain.wait(
      new Promise<void>((ready) => {
        game = mount(DigGame, {
          target: host,
          props: {
            ...props,
            onready: ready,
            onleave: () => void leave(),
          },
        });
      })
    );
    await curtain.open(...middle);
  } catch {
    // Without it, the page is still there.
    clear();
    await curtain.rise();
    finish();
  }
}
