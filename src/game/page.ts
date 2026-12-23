/*
 * Connects the page to the game: the strip, the list, the cards, the URL hash,
 * labels, dial and buttons. Everything here also works when WebGL does not, in
 * which case picking a row simply opens its card.
 */
import { applyTheme, chooseTheme, SITE_THEME_EVENT } from '../lib/theme-client';
import { THEME_STORAGE_KEY, themeById, themes } from '../lib/themes';
import type { Game, Mode } from './game';
import { REACH } from './controls';
import { arrangeRing } from './ring';
import type { GameItem, ItemKind, SkySetting } from './types';

const root = document.documentElement;
const find = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

const items = JSON.parse(find('#game-items').textContent) as GameItem[];
const byId = new Map(items.map((item) => [item.id, item]));
const inSky = items.filter(({ unlisted }) => !unlisted);
const canvas = find<HTMLCanvasElement>('#game');
const stage = find('#main');
const strip = find('#strip');
const board = find('#board');
const panel = find('#panel');
const controls = find('.notes__controls');
const takeOff = find<HTMLButtonElement>('[data-takeoff]');
const sky = find<HTMLButtonElement>('[data-sky]');
const mute = find<HTMLButtonElement>('[data-mute]');
const reset = find<HTMLButtonElement>('[data-reset]');
const toast = find('#toast');
const tabs = [...strip.querySelectorAll<HTMLElement>('[data-section]')];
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
  find('[data-count]').textContent = String(
    inSky.filter(({ id }) => popped.has(id)).length
  );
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
  if (byId.get(id)?.unlisted) return;
  if (inSky.every((item) => popped.has(item.id))) {
    notify(`That’s all ${inSky.length} popped!`);
    game?.celebrate();
  }
}

// --- list and cards ------------------------------------------------------------------

/** Opens the list at a section, which pauses the flight; undefined closes it. */
function setMenu(section?: string) {
  const open = section !== undefined;
  root.classList.toggle('has-menu', open);
  for (const tab of tabs)
    tab.setAttribute('aria-expanded', String(tab.dataset.section === section));
  if (open) {
    game?.hold();
    const list = document.getElementById(`list-${section}`);
    const scroller = find('.board__scroll');
    if (list && scroller)
      scroller.scrollTo({ top: list.offsetTop - scroller.offsetTop });
  } else game?.letGo();
  measure();
}
const menuOpen = () => root.classList.contains('has-menu');

function measure() {
  const wide = !narrow.matches;
  const { width, height } = stage.getBoundingClientRect();
  const listWidth = menuOpen() && wide ? board.offsetWidth : 0;
  const card = openId ? document.getElementById(openId) : undefined;
  let right = 0;
  let bottom = menuOpen() && !wide ? board.offsetHeight : 0;
  if (card) {
    const ring =
      Boolean(game) &&
      arrangeRing(card, controls, {
        left: listWidth,
        top: 0,
        width: width - listWidth,
        height,
        radius: game!.ringRadius,
      });
    root.classList.toggle('is-ring', ring);
    if (!ring) {
      const box = panel.getBoundingClientRect();
      if (wide) right = width - (box.left - stage.getBoundingClientRect().left);
      else bottom = box.height;
    }
  }
  if (game) game.freeArea = { left: listWidth, right, top: 0, bottom };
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
  // Without the game there is room for both.
  if (game || narrow.matches) setMenu();
  else measure();
  if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
  const card = document.getElementById(id)!;
  panel.scrollTop = card.scrollTop = 0;
  card.focus({ preventScroll: true });
}

/** From the list, a link or the arrows: open the card now, let the camera catch up. */
function visit(id: string) {
  if (!byId.has(id)) return;
  hideTrail();
  showCard(id);
  if (game) game.select(id);
  else markPopped(id);
}

function closeCard() {
  if (!openId) return;
  const row = rows.get(openId);
  row?.removeAttribute('aria-current');
  openId = undefined;
  root.classList.remove('has-card', 'is-ring');
  history.replaceState(null, '', location.pathname + location.search);
  if (game) {
    game.resume();
    canvas.focus({ preventScroll: true });
  } else {
    setMenu(tabs[0].dataset.section);
    row?.focus();
  }
  measure();
}

for (const tab of tabs)
  tab.addEventListener('click', () => {
    const { section } = tab.dataset;
    const open = tab.getAttribute('aria-expanded') === 'true';
    if (openId) closeCard();
    setMenu(open && game ? undefined : section);
  });
find('[data-menu-close]').addEventListener('click', () => {
  if (game && !root.classList.contains('is-started')) takeOff.click();
  setMenu();
  canvas.focus({ preventScroll: true });
});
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
  } else if (button && 'fly' in button.dataset && openId) {
    const id = openId;
    closeCard();
    game?.followTrail(id);
  } else if (button && 'close' in button.dataset) closeCard();
});
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (openId) closeCard();
  else if (root.classList.contains('has-trail') && !menuOpen()) leaveTrail();
  else if (menuOpen()) {
    if (!game) return;
    const tab = tabs.find((el) => el.ariaExpanded === 'true');
    setMenu();
    tab?.focus();
  } else if (root.classList.contains('is-flying')) {
    setMenu(tabs[0].dataset.section);
    tabs[0].focus();
  }
});
window.addEventListener('hashchange', () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id !== openId) visit(id);
});
window.addEventListener('resize', measure);
void document.fonts?.ready.then(measure);

// --- the trail behind something that popped ----------------------------------------------

const trail = find('#trail');
const said = find('#trail-said');
const rings = find('[data-trail-rings]');
const trailLinks = find('[data-trail-links]');
let trailItem: GameItem | undefined;
let trailTimer = 0;

function hideTrail() {
  clearTimeout(trailTimer);
  trailItem = undefined;
  root.classList.remove('has-trail');
}
function leaveTrail() {
  game?.leaveTrail();
  hideTrail();
}

function onTrail(item: GameItem, passed: number, count: number, line?: string) {
  if (item !== trailItem || !passed) {
    clearTimeout(trailTimer);
    trailItem = item;
    find('[data-trail-name]').textContent = item.label;
    trail.classList.remove('is-done');
    rings.replaceChildren(
      ...Array.from({ length: count }, () => document.createElement('i'))
    );
    said.textContent = `${item.label}: ${item.subtitle}. Follow the trail.`;
  }
  root.classList.add('has-trail');
  if (!passed) return;
  rings.children[passed - 1]?.classList.add(line ? 'is-hit' : 'is-missed');
  if (line) said.textContent = line.replaceAll('*', '');
}

/** The rings are done: what is left is where to go from here. */
function onTrailEnd(item: GameItem, finished: boolean) {
  if (item !== trailItem) return;
  if (!finished) {
    hideTrail();
    return;
  }
  trail.classList.add('is-done');
  trailLinks.replaceChildren(
    ...[...document.querySelectorAll(`#${CSS.escape(item.id)} .links a`)]
      .slice(0, 2)
      .map((link) => link.cloneNode(true))
  );
  trailTimer = window.setTimeout(hideTrail, 12000);
}
find('[data-trail-leave]').addEventListener('click', () => {
  leaveTrail();
  canvas.focus({ preventScroll: true });
});
find('[data-trail-card]').addEventListener('click', () => {
  const id = trailItem?.id;
  leaveTrail();
  if (id) visit(id);
});

// --- buttons -----------------------------------------------------------------------

/** A chosen theme fixes the hour; without one the sky follows the clock. */
function skySetting(): SkySetting {
  try {
    const theme = themeById(localStorage.getItem(THEME_STORAGE_KEY));
    return theme ? (theme.dark ? 'night' : 'day') : 'live';
  } catch {
    return 'live';
  }
}
const skyNames = {
  live: 'Local time',
  day: 'Day',
  night: 'Night',
};

function showSky(setting: SkySetting) {
  sky.dataset.sky = setting;
  find('[data-sky-label]').textContent = skyNames[setting];
  game?.setSky(setting);
}
sky.addEventListener('click', () => {
  const next = { live: 'day', day: 'night', night: 'live' } as const;
  const setting = next[sky.dataset.sky as SkySetting];
  if (setting === 'live') {
    try {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      /* Nothing was stored. */
    }
    showSky('live');
  } else
    chooseTheme(themes.find(({ dark }) => dark === (setting === 'night'))!);
});
document.addEventListener(SITE_THEME_EVENT, (event) => {
  const { theme } = (event as CustomEvent<{ theme: { dark: boolean } }>).detail;
  showSky(theme.dark ? 'night' : 'day');
});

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
  find('#hint').classList.add('is-on');
  setTimeout(() => find('#hint').classList.remove('is-on'), 11000);
});

// --- labels and dial -------------------------------------------------------------------

const labelLayer = find('#labels');
const labels = Array.from({ length: 5 }, () => {
  const element = document.createElement('div');
  element.className = 'label';
  element.style.display = 'none';
  labelLayer.append(element);
  return element;
});
const stick = document.createElement('div');
stick.className = 'stick';
stick.append(document.createElement('i'));
labelLayer.append(stick);

const radar = find<HTMLCanvasElement>('#radar');
const radarContext = radar.getContext('2d')!;
const blips: Record<ItemKind, string> = {
  job: '#ff7a66',
  project: '#8fd6ff',
  win: '#ffc20e',
  skills: '#ffffff',
  education: '#ffffff',
  opensource: '#ffffff',
  blog: '#ffffff',
  contact: '#ffffff',
};

/** The parts of the dial that never change, painted once. */
function paintDial() {
  const size = radar.width;
  const middle = size / 2;
  const face = middle - 26;
  const layer = (paint: (context: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d')!;
    context.translate(middle, middle);
    paint(context);
    return canvas;
  };
  const back = layer((context) => {
    const disc = (r: number, fill: string | CanvasGradient) => {
      context.beginPath();
      context.arc(0, 0, r, 0, Math.PI * 2);
      context.fillStyle = fill;
      context.fill();
    };
    const metal = context.createLinearGradient(
      -middle,
      -middle,
      middle,
      middle
    );
    metal.addColorStop(0, '#7b828a');
    metal.addColorStop(0.45, '#33373c');
    metal.addColorStop(1, '#16181b');
    disc(middle - 2, metal);
    disc(middle - 9, '#0d0f11');
    const glass = context.createRadialGradient(
      0,
      -face * 0.4,
      10,
      0,
      0,
      face * 1.2
    );
    glass.addColorStop(0, '#2a3238');
    glass.addColorStop(1, '#14181b');
    disc(face + 14, glass);
  });
  const rose = layer((context) => {
    context.strokeStyle = '#f4f4f0';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '700 21px B612, sans-serif';
    for (let i = 0; i < 36; i++) {
      context.save();
      context.rotate((i * Math.PI) / 18);
      if (i % 9 === 0) {
        context.fillStyle = i ? '#f4f4f0' : '#ffc20e';
        context.fillText('NESW'[i / 9], 0, -face - 1);
      } else {
        context.globalAlpha = i % 3 ? 0.35 : 0.8;
        context.lineWidth = i % 3 ? 1.6 : 2.6;
        context.beginPath();
        context.moveTo(0, -face - 9);
        context.lineTo(0, -face + (i % 3 ? -2 : 3));
        context.stroke();
      }
      context.restore();
    }
  });
  const front = layer((context) => {
    // The little aeroplane painted on the glass.
    context.strokeStyle = '#ffffff';
    context.lineCap = 'round';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, -15);
    context.lineTo(0, 14);
    context.moveTo(-16, -3);
    context.lineTo(16, -3);
    context.moveTo(-7, 13);
    context.lineTo(7, 13);
    context.stroke();
    // A soft reflection across the top.
    const shine = context.createLinearGradient(0, -face, 0, 0);
    shine.addColorStop(0, '#ffffff26');
    shine.addColorStop(1, '#ffffff00');
    context.beginPath();
    context.ellipse(
      0,
      -face * 0.52,
      face * 0.78,
      face * 0.5,
      0,
      0,
      Math.PI * 2
    );
    context.fillStyle = shine;
    context.fill();
  });
  return { back, rose, front, reach: face - 18 };
}
let dial: ReturnType<typeof paintDial> | undefined;

/** A direction finder from the instrument panel: a turning rose with blips. */
function drawRadar(current: Game) {
  dial ??= paintDial();
  const { reach } = dial;
  const context = radarContext;
  const middle = radar.width / 2;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, radar.width, radar.height);
  context.drawImage(dial.back, 0, 0);
  context.translate(middle, middle);
  context.save();
  context.rotate(-current.heading);
  context.drawImage(dial.rose, -middle, -middle);
  context.restore();
  for (const { kind, popped: done, x, y } of current.radar(230)) {
    // Things out of range sit on the rim, so there is always somewhere to go.
    const distance = Math.hypot(x, y);
    const k = distance > 1 ? 1 / distance : 1;
    context.beginPath();
    context.arc(
      x * k * reach,
      y * k * reach,
      distance > 1 ? 4.5 : 7,
      0,
      Math.PI * 2
    );
    context.fillStyle = context.strokeStyle = blips[kind];
    context.lineWidth = 2;
    context.globalAlpha = done ? 0.4 : 1;
    if (done) context.stroke();
    else context.fill();
  }
  context.globalAlpha = 1;
  context.drawImage(dial.front, -middle, -middle);
}

let dialTurn = 0;
function drawOverlay() {
  requestAnimationFrame(drawOverlay);
  if (!game || document.hidden) return;
  const visible = game.labels();
  labels.forEach((element, index) => {
    const label = visible[index];
    element.style.display = label ? '' : 'none';
    if (!label) return;
    if (element.textContent !== label.item.label)
      element.textContent = label.item.label;
    element.style.transform = `translate(${label.x.toFixed(1)}px, ${label.y.toFixed(1)}px) translate(-50%, -100%)`;
    element.style.opacity = String(
      Math.min(1, Math.max(0, (185 - label.near) / 45))
    );
  });
  const drag = game.stickOnScreen;
  stick.classList.toggle('is-on', Boolean(drag));
  if (drag) {
    const length = Math.hypot(drag.dx, drag.dy);
    const k = length > REACH ? REACH / length : 1;
    stick.style.transform = `translate(${drag.x}px, ${drag.y}px)`;
    (stick.firstChild as HTMLElement).style.transform =
      `translate(${drag.dx * k}px, ${drag.dy * k}px)`;
  }
  // Every other frame is plenty for a needle.
  if ((game.mode === 'fly' || game.mode === 'takeoff') && ++dialTurn % 2)
    drawRadar(game);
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
  // The list is all there is.
  if (openId) measure();
  else setMenu(tabs[0].dataset.section);
  for (const button of panel.querySelectorAll('[data-close]'))
    button.textContent = 'Close';
}

async function start() {
  try {
    const { Game } = await import('./game');
    const instance = new Game(
      canvas,
      items,
      // One long line, or two short ones on a tall screen.
      {
        lines:
          stage.clientWidth < stage.clientHeight
            ? find('h1').textContent.trim().split(/\s+/)
            : [find('h1').textContent.trim()],
        small: find('.skywriting p').textContent.trim(),
      },
      {
        onReady() {
          game = instance;
          if (import.meta.env.DEV) Object.assign(window, { game });
          instance.restore([...popped]);
          root.classList.add('is-ready', 'has-game');
          takeOff.disabled = false;
          mute.setAttribute('aria-pressed', String(instance.sound.muted));
          showSky(skySetting());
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
        onTrail,
        onTrailEnd,
        onMode,
        onNight: (dark) => {
          if (skySetting() === 'live')
            applyTheme(themes.find((theme) => theme.dark === dark)!);
        },
        onHover: (item) => root.classList.toggle('is-over', Boolean(item)),
      },
      calm
    );
    await instance.start(skySetting());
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
showSky(skySetting());
if (location.hash.length > 1) {
  const id = decodeURIComponent(location.hash.slice(1));
  if (byId.has(id)) showCard(id);
}
void start();
