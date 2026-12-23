/*
 * Connects the page to the game: the board, the cards, the URL hash, labels,
 * radar and buttons. Everything here also works when WebGL does not, in which
 * case picking a row simply opens its card.
 */
import {
  chooseTheme,
  currentTheme,
  SITE_THEME_EVENT,
} from '../lib/theme-client';
import { themes } from '../lib/themes';
import type { Game, Mode } from './game';
import type { GameItem, ItemKind } from './types';

const root = document.documentElement;
const find = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

const items = JSON.parse(find('#game-items').textContent) as GameItem[];
const byId = new Map(items.map((item) => [item.id, item]));
const canvas = find<HTMLCanvasElement>('#game');
const board = find('#board');
const panel = find('#panel');
const takeOff = find<HTMLButtonElement>('[data-takeoff]');
const menu = find<HTMLButtonElement>('[data-menu]');
const night = find<HTMLButtonElement>('[data-night]');
const mute = find<HTMLButtonElement>('[data-mute]');
const reset = find<HTMLButtonElement>('[data-reset]');
const toast = find('#toast');
const rows = new Map(
  [...document.querySelectorAll<HTMLAnchorElement>('[data-item]')].map(
    (row) => [row.dataset.item!, row]
  )
);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 60rem)');

let game: Game | undefined;
let openId: string | undefined;

// --- progress ------------------------------------------------------------------

const STORAGE_KEY = 'game-popped';
const popped = new Set<string>();
try {
  for (const id of JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'))
    if (byId.has(id)) popped.add(id);
} catch {
  /* Blocked or damaged storage: start fresh. */
}

function showProgress() {
  find('[data-count]').textContent = String(popped.size);
  reset.hidden = popped.size === 0;
  for (const [id, row] of rows)
    row.toggleAttribute('data-popped', popped.has(id));
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...popped]));
  } catch {
    /* Progress lasts for this visit. */
  }
  showProgress();
}

function notify(message: string) {
  toast.textContent = message;
  toast.classList.add('is-on');
  setTimeout(() => toast.classList.remove('is-on'), 5200);
}

function markPopped(id: string) {
  if (popped.has(id)) return;
  popped.add(id);
  save();
  if (popped.size === items.length) {
    notify(`All ${items.length} popped. That’s everything I’ve got!`);
    game?.celebrate();
  }
}

// --- cards -----------------------------------------------------------------------

function setMenu(open: boolean) {
  root.classList.toggle('has-menu', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'List';
}

function measure() {
  if (!game) return;
  const wide = !narrow.matches;
  const card = openId ? panel.getBoundingClientRect() : undefined;
  game.freeArea = {
    left: wide ? board.getBoundingClientRect().right : 0,
    right: wide && card ? innerWidth - card.left : 0,
    top: wide ? 0 : find('.topbar').getBoundingClientRect().height,
    bottom: !wide && card ? card.height : 0,
  };
}

function showCard(id: string) {
  for (const card of panel.querySelectorAll('.card'))
    card.classList.toggle('is-open', card.id === id);
  for (const [key, row] of rows) {
    if (key === id) row.setAttribute('aria-current', 'true');
    else row.removeAttribute('aria-current');
  }
  openId = id;
  root.classList.add('has-card');
  setMenu(false);
  if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
  const card = document.getElementById(id)!;
  card.scrollTop = 0;
  card.focus({ preventScroll: true });
  if (!narrow.matches) rows.get(id)?.scrollIntoView({ block: 'nearest' });
  measure();
}

/** From the board, a link or the arrows: open the card now, let the camera catch up. */
function visit(id: string) {
  if (!byId.has(id)) return;
  showCard(id);
  if (game) game.select(id);
  else markPopped(id);
}

function closeCard() {
  if (!openId) return;
  const row = rows.get(openId);
  row?.removeAttribute('aria-current');
  openId = undefined;
  root.classList.remove('has-card');
  history.replaceState(null, '', location.pathname);
  if (game) {
    game.resume();
    canvas.focus({ preventScroll: true });
  } else row?.focus();
  measure();
}

board.addEventListener('click', (event) => {
  const row = (event.target as Element).closest<HTMLElement>('[data-item]');
  if (!row || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  visit(row.dataset.item!);
});
panel.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('button');
  if (button?.dataset.step && openId) {
    const index = items.findIndex(({ id }) => id === openId);
    const next = index + Number(button.dataset.step);
    visit(items[(next + items.length) % items.length].id);
    button.focus({ preventScroll: true });
  } else if (button && 'close' in button.dataset) closeCard();
});
menu.addEventListener('click', () =>
  setMenu(!root.classList.contains('has-menu'))
);
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (root.classList.contains('has-menu')) {
    setMenu(false);
    menu.focus();
  } else closeCard();
});
window.addEventListener('hashchange', () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id !== openId) visit(id);
});
window.addEventListener('resize', measure);
new ResizeObserver(measure).observe(panel);

// --- buttons -----------------------------------------------------------------------

function showTheme() {
  const { dark } = currentTheme();
  night.setAttribute('aria-pressed', String(dark));
  game?.setNight(dark);
}
night.addEventListener('click', () =>
  chooseTheme(themes.find(({ dark }) => dark !== currentTheme().dark)!)
);
document.addEventListener(SITE_THEME_EVENT, showTheme);

mute.addEventListener('click', () =>
  mute.setAttribute('aria-pressed', String(game?.sound.toggle() ?? false))
);

reset.addEventListener('click', () => {
  popped.clear();
  save();
  closeCard();
  game?.reset();
});

takeOff.addEventListener('click', () => {
  root.classList.add('is-started');
  game?.takeOff();
  canvas.focus({ preventScroll: true });
});

// --- labels and radar -----------------------------------------------------------------

const labelLayer = find('#labels');
const labels = Array.from({ length: 5 }, () => {
  const element = document.createElement('div');
  element.className = 'label';
  const gate = document.createElement('b');
  const name = document.createElement('span');
  element.append(gate, name);
  element.style.display = 'none';
  labelLayer.append(element);
  return { element, gate, name };
});

const radar = find<HTMLCanvasElement>('#radar');
const radarContext = radar.getContext('2d')!;
const blips: Record<ItemKind, string> = {
  job: '#ff6b57',
  project: '#8fd6ff',
  win: '#ffc20e',
  skills: '#8fe08a',
  education: '#ffffff',
  opensource: '#ffffff',
  blog: '#ffffff',
  contact: '#ffffff',
};

function drawRadar(current: Game) {
  const size = radar.width;
  const middle = size / 2;
  const reach = middle - 14;
  const context = radarContext;
  context.clearRect(0, 0, size, size);
  context.fillStyle = '#15171ad9';
  context.beginPath();
  context.arc(middle, middle, middle - 2, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#ffffff30';
  context.lineWidth = 2;
  for (const r of [0.5, 1]) {
    context.beginPath();
    context.arc(middle, middle, reach * r, 0, Math.PI * 2);
    context.stroke();
  }
  for (const { kind, popped: done, x, y } of current.radar(230)) {
    // Things out of range sit on the rim, so there is always somewhere to go.
    const distance = Math.hypot(x, y);
    const k = distance > 1 ? 1 / distance : 1;
    context.beginPath();
    context.arc(
      middle + x * k * reach,
      middle + y * k * reach,
      distance > 1 ? 4 : 6.5,
      0,
      Math.PI * 2
    );
    context.fillStyle = context.strokeStyle = blips[kind];
    context.globalAlpha = done ? 0.4 : 1;
    if (done) context.stroke();
    else context.fill();
  }
  context.globalAlpha = 1;
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.moveTo(middle, middle - 13);
  context.lineTo(middle + 9, middle + 10);
  context.lineTo(middle, middle + 5);
  context.lineTo(middle - 9, middle + 10);
  context.fill();
}

function drawOverlay() {
  requestAnimationFrame(drawOverlay);
  if (!game || document.hidden) return;
  const visible = game.labels();
  labels.forEach(({ element, gate, name }, index) => {
    const label = visible[index];
    element.style.display = label ? '' : 'none';
    if (!label) return;
    if (gate.textContent !== label.item.gate) {
      gate.textContent = label.item.gate;
      name.textContent = label.item.label;
    }
    element.style.transform = `translate(${label.x.toFixed(1)}px, ${label.y.toFixed(1)}px) translate(-50%, -100%)`;
    element.style.opacity = String(
      Math.min(1, Math.max(0, (165 - label.near) / 40))
    );
  });
  if (game.mode === 'fly' || game.mode === 'takeoff') drawRadar(game);
}

// --- start --------------------------------------------------------------------------------

function onMode(mode: Mode) {
  root.classList.toggle('is-flying', mode === 'fly' || mode === 'takeoff');
  if (mode !== 'idle') root.classList.add('is-started');
}

function withoutGame(error: unknown) {
  console.warn('The 3D view could not start; the list still works.', error);
  game = undefined;
  root.classList.remove('is-ready', 'has-game');
  root.classList.add('no-game');
  // The drawer is all there is on a small screen.
  if (narrow.matches && !openId) setMenu(true);
  for (const button of panel.querySelectorAll('[data-close]'))
    button.textContent = 'Close';
}

async function start() {
  try {
    const { Game } = await import('./game');
    const instance = new Game(
      canvas,
      items,
      {
        onReady() {
          game = instance;
          if (import.meta.env.DEV) Object.assign(window, { game });
          instance.restore([...popped]);
          root.classList.add('is-ready', 'has-game');
          takeOff.disabled = false;
          mute.setAttribute('aria-pressed', String(instance.sound.muted));
          measure();
          drawOverlay();
          if (openId) instance.select(openId);
        },
        onPop: markPopped,
        onOpen: (id) => {
          // Darts already moved the camera; a click on something idle has not.
          const arrived = instance.focused?.item.id === id;
          showCard(id);
          if (!arrived) instance.select(id);
        },
        onMode,
        onHover: (item) => root.classList.toggle('is-over', Boolean(item)),
      },
      calm
    );
    await instance.start(currentTheme().dark);
  } catch (error) {
    withoutGame(error);
  }
}

canvas.tabIndex = -1;
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  withoutGame('context lost');
});
showProgress();
showTheme();
if (location.hash.length > 1) {
  const id = decodeURIComponent(location.hash.slice(1));
  if (byId.has(id)) showCard(id);
}
void start();
