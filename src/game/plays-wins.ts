/* Minigames for the hackathon wins, in the hall's displays. */
import {
  arrow,
  art,
  CREAM,
  ease,
  figure,
  inside,
  K,
  panel,
  span,
} from './parts.ts';
import { hash, type Pen } from './pix.ts';
import { PH, PW, type Key, type Rules } from './play.ts';
import {
  board,
  burger,
  burrow,
  drawCaret,
  drawPointer,
  posts,
} from './props.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

const timer = (p: Pen, u: number, x: number, y: number, w: number) => {
  p.box(x, y, w, 5, '#241d33', K);
  p.rect(
    x + 1,
    y + 1,
    (w - 2) * clamp(u, 0, 1),
    3,
    u < 0.3 ? '#ff6a5c' : '#ffc93d'
  );
};

/* Guard, a load balancer that keeps bots out: people go to the server that has
 * room, bots go down the hatch. */
const guard: Rules = {
  title: 'Load balancer',
  stand: -8,
  how: ['People: ← or → to a server with room.', 'Bots: ↓'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const people = [
      'reads for a minute',
      'typed a password wrong once',
      'zooms in on a photo',
      'on a phone, on a bus',
      'went back, then forward',
      'left the tab open all night',
      'scrolls, stops, scrolls',
      'clicked the logo twice',
    ];
    const bots = [
      '900 pages a minute',
      'tried 4000 passwords',
      'clicks every 10 ms exactly',
      'sent one form 60 times',
      'reads only the prices',
      'never loads a picture',
      'visits every link in order',
      'here from 80 countries',
    ];
    const make = (not?: string) => {
      const bot = s.random() < 0.45;
      const text = s.pick((bot ? bots : people).filter((v) => v !== not));
      return { bot, text, to: 0, t: 0, face: s.int(0, 2) };
    };
    let now = make();
    let out: typeof now | undefined;
    const load = [0.2, 0.45];
    const shown = [...load];
    const ROOM = 0.34;
    const limit = () => 330 - s.score * 12;
    const send = (to: number) => {
      const { bot } = now;
      out = { ...now, to, t: 0 };
      now = make(now.text);
      s.sound.swing();
      if (to === 0) {
        if (bot) s.good(PW / 2, 104, 'blocked');
        else s.bad(PW / 2, 104, 'a person!');
        return;
      }
      const i = to < 0 ? 0 : 1;
      const x = to < 0 ? 38 : 202;
      if (bot) return s.bad(x, 60, 'a bot!');
      if (load[i] + ROOM > 1) {
        load[i] = 0.5;
        return s.bad(x, 60, 'too full!');
      }
      load[i] += ROOM;
      s.good(x, 60);
    };
    return {
      step({ hit, click, mouse }) {
        for (const i of [0, 1]) {
          load[i] = Math.max(0, load[i] - 0.0021);
          shown[i] += (load[i] - shown[i]) * 0.12;
        }
        if (out && ++out.t > 26) out = undefined;
        if (++now.t > limit()) {
          now = make(now.text);
          return s.bad(PW / 2, 30, 'waited too long');
        }
        if (now.t < 12) return;
        if (hit.has('left')) send(-1);
        else if (hit.has('right')) send(1);
        else if (hit.has('down')) send(0);
        else if (click && mouse)
          send(mouse.x < 78 ? -1 : mouse.x > PW - 78 ? 1 : 0);
      },
      bot() {
        if (now.t < 34) return [];
        if (now.bot) return ['down'];
        const i = load[0] < load[1] ? 0 : 1;
        if (load[i] + ROOM > 1) return [];
        return [i ? 'right' : 'left'];
      },
      draw(p) {
        const visitor = (x: number, y: number, face: number, step: number) => {
          for (const side of [-1, 1])
            p.rect(
              x + side * 4 - 1 + Math.sin(step + side) * 2,
              y - 4,
              3,
              4,
              K
            );
          const tone = ['#7ad3e8', '#ffc93d', '#e29ad0'][face];
          p.round(x - 9, y - 23, 18, 20, 5, K);
          p.round(x - 8, y - 22, 16, 18, 4, tone);
          p.rect(x - 5, y - 21, 8, 1, '#ffffff');
          const shut = (s.t + face * 30) % 130 < 5;
          for (const side of [-1, 1])
            p.rect(x + side * 4 - 1, y - 16, 2, shut ? 1 : 3, K);
          p.rect(x - 2, y - 11, 4, 1, K);
        };
        // Two racks, whose lamps show how full they are.
        for (const i of [0, 1]) {
          const x = i ? PW - 62 : 14;
          panel(p, x, 48, 48, PH - 48, ['#24508c', '#3f78c8', '#a8d0ff']);
          p.box(x + 6, 54, 36, 62, '#141c30', K);
          for (let k = 0; k < 9; k++) {
            const on = shown[i] * 9 > 8 - k;
            const c = k < 3 ? '#ff6a5c' : k < 5 ? '#ffc93d' : '#5ec26a';
            p.rect(x + 9, 57 + k * 6.4, 30, 4, on ? c : '#26324c');
            if (on) p.rect(x + 9, 57 + k * 6.4, 30, 1, '#ffffff');
          }
          p.text(`${Math.round(shown[i] * 100)}%`, x + 24, 118, CREAM, {
            align: 'center',
          });
          arrow(p, x + 24, 40 + Math.sin(s.t / 12), i ? 3 : 0, '#a8d0ff');
        }
        // The hatch in the middle.
        const gulp =
          out?.to === 0 ? span(out.t, 4, 9) - span(out.t, 16, 24) : 0;
        posts(p, [88, PW - 96], 92);
        p.box(86, 88, 68, 8, '#5a5468', K, '#8d93a6');
        inside(p, 80, 60, 80, 80, () => {
          p.rect(100, 89, 40, 6, '#0c0a14');
          for (const side of [-1, 1]) {
            p.g.save();
            p.g.translate(PW / 2 + side * 20, 90);
            p.g.rotate(-side * gulp * 1.4);
            p.rect(side > 0 ? -20 : 0, -1, 20, 5, K);
            p.rect(side > 0 ? -19 : 1, 0, 18, 3, '#ff8a80');
            p.g.restore();
          }
        });
        arrow(p, PW / 2, 106 + Math.sin(s.t / 12), 2, '#ff8a80');
        if (out) {
          const u = out.t / 26;
          const { to, face } = out;
          const x = PW / 2 + to * ease(u * 1.2) * 82;
          const y = to
            ? 88 - Math.sin(Math.min(1, u * 1.2) * Math.PI) * 30
            : 88 + u * u * 90;
          p.g.save();
          p.g.globalAlpha = clamp((1 - u) * 4, 0, 1);
          inside(p, 0, 0, PW, 132, () => visitor(x, y, face, 0));
          p.g.restore();
        }
        const come = ease(now.t / 14);
        inside(p, 0, -60, PW, 200, () =>
          visitor(PW / 2, 88 - (1 - come) * 120, now.face, 0)
        );
        // What is known about whoever stands there.
        const w = p.width(now.text) + 18;
        const y = 14 - (1 - come) * 50;
        for (const side of [-1, 1])
          p.rect(PW / 2 + (side * w) / 3, -60, 2, y + 60, '#5a4a40');
        p.box(PW / 2 - w / 2, y, w, 21, CREAM, K, '#ffffff', '#c8b89a');
        p.text(now.text, PW / 2, y + 2, '#3a2a3a', { align: 'center' });
        timer(p, 1 - now.t / limit(), PW / 2 - w / 2, y + 17, w);
      },
    };
  },
};

/* uOttaType, a document that several people write at once: they also make
 * mistakes at once. */
const typo: Rules = {
  title: 'Fix it together',
  stand: -8,
  how: ['Others type, and mistype.', 'Arrows to a wrong word, space fixes it'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const words = [
      ['friend', 'freind'],
      ['weird', 'wierd'],
      ['their', 'thier'],
      ['because', 'becuase'],
      ['until', 'untill'],
      ['really', 'realy'],
      ['which', 'wich'],
      ['separate', 'seperate'],
      ['tomorrow', 'tommorow'],
      ['receive', 'recieve'],
      ['believe', 'beleive'],
      ['writing', 'writting'],
      ['always', 'allways'],
      ['minute', 'minuet'],
      ['library', 'libary'],
      ['again', 'agian'],
    ] as const;
    const [COLS, ROWS] = [3, 4];
    const fresh = () =>
      s.pick(words.filter((w) => !cells.some(({ word }) => word === w)));
    /** `t` is since somebody last wrote here; `bad` has its wrong form. */
    const cells: {
      word: (typeof words)[number];
      old: string;
      bad: boolean;
      t: number;
    }[] = [];
    for (let i = 0; i < COLS * ROWS; i++)
      cells.push({ word: fresh(), old: '', bad: false, t: 99 });
    const now = ({ word, bad }: (typeof cells)[number]) => word[bad ? 1 : 0];
    let [col, row] = [1, 1];
    const seen = { x: 1, y: 1 };
    const who = [
      { at: 0, x: 0, y: 0, wait: 40 },
      { at: 8, x: 2, y: 2, wait: 100 },
    ];
    let fixed = -1;
    const limit = () => 420 - s.score * 12;
    const write = (i: number, bad: boolean) => {
      const cell = cells[i];
      cell.old = now(cell);
      if (bad || !cell.bad) cell.word = fresh();
      Object.assign(cell, { bad, t: 0 });
    };
    const fix = () => {
      const i = row * COLS + col;
      const cell = cells[i];
      const x = 72 + col * 72;
      const y = 24 + row * 26;
      if (!cell.bad) return s.bad(x, y, 'that was right');
      cell.old = now(cell);
      Object.assign(cell, { bad: false, t: 0 });
      fixed = i;
      s.good(x, y);
    };
    return {
      step({ hit, click, mouse }) {
        cells.forEach((cell, i) => {
          cell.t++;
          if (!cell.bad || cell.t < limit()) return;
          s.bad(48 + (i % COLS) * 72, 28 + ((i / COLS) | 0) * 26, 'too late');
          cell.old = now(cell);
          Object.assign(cell, { bad: false, t: 0 });
        });
        for (const one of who) {
          one.x += ((one.at % COLS) - one.x) * 0.12;
          one.y += (Math.floor(one.at / COLS) - one.y) * 0.12;
          if (one.wait-- > 0) continue;
          one.wait = 95 - s.score * 3 + s.int(0, 30);
          const free = cells
            .map((cell, i) => ({ cell, i }))
            .filter(
              ({ cell, i }) =>
                !cell.bad && cell.t > 40 && who.every(({ at }) => at !== i)
            );
          if (!free.length) continue;
          one.at = s.pick(free).i;
          const open = cells.filter(({ bad }) => bad).length;
          write(one.at, open < 3 && s.random() < 0.6);
        }
        col = clamp(
          col + Number(hit.has('right')) - Number(hit.has('left')),
          0,
          COLS - 1
        );
        row = clamp(
          row + Number(hit.has('down')) - Number(hit.has('up')),
          0,
          ROWS - 1
        );
        if (click && mouse) {
          col = clamp(Math.floor((mouse.x - 12) / 72), 0, COLS - 1);
          row = clamp(Math.floor((mouse.y - 15) / 26), 0, ROWS - 1);
          fix();
        } else if (hit.has('go')) fix();
        seen.x += (col - seen.x) * 0.45;
        seen.y += (row - seen.y) * 0.45;
      },
      bot() {
        if (s.t % 6) return [];
        const i = cells.findIndex(({ bad, t }) => bad && t > 30);
        if (i < 0) return [];
        const [x, y] = [i % COLS, Math.floor(i / COLS)];
        if (x !== col) return [x > col ? 'right' : 'left'];
        if (y !== row) return [y > row ? 'down' : 'up'];
        return ['go'];
      },
      draw(p) {
        board(p, 4, -8, PW - 8, 134, CREAM, '#8a5a34');
        p.rect(18, 2, 70, 3, '#d8c8a8');
        p.rect(18, 8, 40, 2, '#e8dcc0');
        for (let k = 0; k < ROWS; k++)
          p.rect(14, 40 + k * 26, PW - 28, 1, '#c8dcec');
        const [x, y] = [14 + seen.x * 72, 19 + seen.y * 26];
        p.round(x, y, 68, 20, 3, '#ffc93d');
        p.round(x + 1, y + 1, 66, 18, 2, '#fff8e0');
        cells.forEach((cell, i) => {
          const cx = 48 + (i % COLS) * 72;
          const cy = 21 + Math.floor(i / COLS) * 26;
          // The old one goes letter by letter, then comes the new one.
          const cut = cell.old.length - Math.floor(cell.t / 1.5);
          const text =
            cut > 0
              ? cell.old.slice(0, cut)
              : now(cell).slice(
                  0,
                  Math.floor((cell.t - cell.old.length * 1.5) / 2.5)
                );
          p.text(text, cx, cy, '#3a2a3a', { align: 'center' });
          if (cell.t < 40 && Math.floor(cell.t / 5) % 2 === 0) {
            const hand = who.findIndex(({ at }) => at === i && fixed !== i);
            const end = cx + p.width(text) / 2 + 1;
            if (hand >= 0) drawCaret(p, hand, end, cy + 1, 12);
          }
        });
        who.forEach((one, n) =>
          drawPointer(p, n, 62 + one.x * 72, 34 + one.y * 26)
        );
      },
    };
  },
};

/* Mound, files in pieces between peers that come and go. */
const mound: Rules = {
  title: 'Peer to peer',
  stand: -8,
  how: [
    'Get every piece across, mound by mound.',
    '↑ ↓ picks one, space sends',
  ],
  goal: 7,
  lives: 3,
  start: (s) => {
    const [LAST, ROWS] = [4, 3];
    const X = (c: number) => 28 + c * 46;
    const Y = (r: number) => 30 + r * 40;
    const WARN = 80;
    /** Ticks until it changes; the first and the last column never go. */
    const peers = Array.from({ length: LAST - 1 }, () =>
      Array.from({ length: ROWS }, () => ({
        on: true,
        left: s.int(140, 420),
        lit: 1,
      }))
    );
    const up = (c: number, r: number) =>
      c === 0 || c === LAST || peers[c - 1][r].on;
    const safe = (c: number, r: number) =>
      c === 0 ||
      c === LAST ||
      (peers[c - 1][r].on && peers[c - 1][r].left > WARN);
    let at = { c: 0, r: 1 };
    let from = at;
    let aim = 1;
    let go = 0;
    let time = 0;
    let lost: { x: number; y: number; t: number } | undefined;
    const HOP = 16;
    const limit = () => 720 - s.score * 30;
    const place = () => {
      const u = go ? ease(go / HOP) : 1;
      return {
        x: X(from.c) + (X(at.c) - X(from.c)) * u,
        y: Y(from.r) + (Y(at.r) - Y(from.r)) * u - Math.sin(u * Math.PI) * 9,
      };
    };
    const restart = () => {
      from = at = { c: 0, r: 1 };
      aim = 1;
      go = 0;
      time = 0;
    };
    const drop = (why: string) => {
      const { x, y } = place();
      lost = { x, y, t: 0 };
      s.bad(x, y, why);
      restart();
    };
    return {
      step({ hit, click, mouse }) {
        if (lost && ++lost.t > 30) lost = undefined;
        for (const column of peers)
          for (const peer of column) {
            peer.lit += (Number(peer.on) - peer.lit) * 0.2;
            if (--peer.left > 0) continue;
            // One of the three always stays.
            const others = column.filter(
              (o) => o !== peer && o.on && o.left > WARN
            );
            if (peer.on && !others.length) peer.left = 120;
            else {
              peer.on = !peer.on;
              peer.left = peer.on
                ? s.int(240, 460) - s.score * 12
                : s.int(120, 220);
            }
          }
        if (++time > limit()) return drop('timed out');
        if (go) {
          if (++go <= HOP) return;
          go = 0;
          if (!up(at.c, at.r)) return drop('nobody there');
          s.sound.clink();
          if (at.c < LAST) return;
          s.good(X(LAST), 50);
          return restart();
        }
        if (!up(at.c, at.r)) return drop('went offline');
        aim = clamp(
          aim + Number(hit.has('down')) - Number(hit.has('up')),
          0,
          ROWS - 1
        );
        if (click && mouse)
          aim = clamp(Math.round((mouse.y - 30) / 40), 0, ROWS - 1);
        if (!hit.has('go') && !hit.has('right') && !click) return;
        from = at;
        at = { c: at.c + 1, r: at.c + 1 === LAST ? 1 : aim };
        go = 1;
        s.sound.swing();
      },
      bot() {
        if (go || s.t % 5) return [];
        const c = at.c + 1;
        if (c === LAST) return ['go'];
        const rows = [0, 1, 2].filter((r) => safe(c, r));
        if (!rows.length) return [];
        const r = rows.sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim))[0];
        return r === aim ? ['go'] : [r > aim ? 'down' : 'up'];
      },
      draw(p) {
        board(p, 0, -8, PW, 144, '#2c3a34', '#8a5a34');
        const rows = (c: number) => (c === 0 || c === LAST ? [1] : [0, 1, 2]);
        for (let c = 0; c < LAST; c++)
          for (const a of rows(c))
            for (const b of rows(c + 1))
              p.line(X(c), Y(a), X(c + 1), Y(b), '#4c6456');
        const target = at.c + 1 === LAST ? 1 : aim;
        if (!go && at.c < LAST) {
          // Dashes run along the way it would take.
          const [x0, y0, x1, y1] = [X(at.c), Y(at.r), X(at.c + 1), Y(target)];
          for (let k = 0; k < 6; k++) {
            const u = (k + ((s.t / 14) % 1)) / 6;
            p.rect(
              x0 + (x1 - x0) * u - 1,
              y0 + (y1 - y0) * u - 1,
              3,
              3,
              '#ffe08a'
            );
          }
        }
        for (let c = 1; c < LAST; c++)
          for (const r of [0, 1, 2]) {
            const peer = peers[c - 1][r];
            const [x, y] = [X(c), Y(r)];
            if (c === at.c + 1 && r === target && !go)
              p.ellipse(x, y + 8, 18, 5, '#ffc93d');
            burrow(p, x, y + 6);
            // Its light flickers before it goes out.
            const wane = peer.on && peer.left < WARN;
            const lit = wane && s.t % 16 < 7 ? 0.2 : peer.lit;
            p.g.save();
            p.g.globalAlpha = lit;
            p.disc(x, y + 3, 3, '#ffb84a');
            p.rect(x - 3, y + 3, 6, 3, '#ffb84a');
            p.rect(x - 1, y + 2, 2, 4, '#fff0a8');
            p.g.restore();
            if (wane)
              p.text('!', x, y - 24, '#ff8a80', {
                align: 'center',
                outline: K,
              });
            if (!peer.on)
              p.text('z', x + 5, y - 22 + Math.sin(s.t / 14) * 2, '#9ab0a4');
          }
        // The file, and what has arrived of it.
        for (const [x, from0, to] of [
          [X(0), s.score, s.goal],
          [X(LAST), 0, s.score],
        ]) {
          p.box(x - 13, Y(1) + 8, 26, 5, '#8a5a34', K, '#c98a54');
          for (let i = from0; i < to; i++)
            p.box(
              x - 11 + ((i - from0) % 3) * 7,
              Y(1) + 1 - Math.floor((i - from0) / 3) * 7,
              8,
              8,
              i % 2 ? '#8ff0a8' : '#ffd050',
              K,
              '#ffffff'
            );
        }
        const piece = (x: number, y: number) =>
          p.box(x - 5, y - 5, 10, 10, '#8fdcf4', K, '#ffffff', '#4a90b0');
        const { x, y } = place();
        piece(x, y - 12 + Math.sin(s.t / 10) * 1.5);
        if (lost)
          for (let i = 0; i < 9; i++)
            p.rect(
              lost.x + (hash(i, 1) - 0.5) * lost.t * 2,
              lost.y - 12 + (hash(i, 2) - 0.7) * lost.t + lost.t ** 2 * 0.05,
              3,
              3,
              i % 2 ? '#8fdcf4' : '#4a90b0'
            );
        timer(p, 1 - time / limit(), 60, 0, PW - 120);
      },
    };
  },
};

/* Wonderbyte, a picture of a dish that becomes its recipe. */
const plate = (p: Pen) => {
  p.ellipse(17, 24, 16, 4, K);
  p.ellipse(17, 23, 15, 3, '#d8ccb8');
  p.ellipse(17, 22.5, 14, 2, CREAM);
};
const dish = (draw: (p: Pen) => void) =>
  art(34, 30, 17, 27, (p) => {
    plate(p);
    draw(p);
  });
const dishes = {
  pizza: dish((p) => {
    p.poly(
      [
        [3, 8],
        [31, 8],
        [17, 25],
      ],
      K
    );
    p.poly(
      [
        [6, 11],
        [28, 11],
        [17, 23],
      ],
      '#ffd050'
    );
    p.round(2, 5, 30, 7, 3, K);
    p.round(3, 6, 28, 5, 2, '#c98a4a');
    p.rect(5, 6, 22, 1, '#f0bc7a');
    for (const [x, y] of [
      [12, 14],
      [21, 14],
      [17, 19],
    ]) {
      p.disc(x, y, 2.4, '#8a2420');
      p.disc(x, y, 1.6, '#e2503c');
    }
  }),
  sushi: dish((p) => {
    for (const x of [2, 18]) {
      p.round(x, 11, 14, 13, 4, K);
      p.round(x + 1, 12, 12, 11, 3, '#ffffff');
      p.round(x, 9, 14, 7, 3, K);
      p.round(x + 1, 10, 12, 5, 2, '#ff8a5a');
      for (const k of [3, 7, 10]) p.rect(x + k, 10, 1, 4, '#ffd0b0');
      p.rect(x + 5, 9, 4, 14, '#24382c');
    }
  }),
  salad: dish((p) => {
    for (const [x, y, r, c] of [
      [10, 10, 6, '#4f9a3d'],
      [23, 10, 6, '#4f9a3d'],
      [16, 7, 6, '#7ad05a'],
    ] as const) {
      p.disc(x, y, r + 1, K);
      p.disc(x, y, r, c);
      p.rect(x - 2, y - 3, 3, 1, '#c0f0a0');
    }
    for (const x of [11, 20]) {
      p.disc(x, 11, 3, K);
      p.disc(x, 11, 2, '#e2403c');
    }
    p.round(3, 12, 28, 12, 5, K);
    p.round(4, 13, 26, 10, 4, '#5a9ac8');
    p.rect(6, 14, 20, 1, '#a8dcf8');
  }),
  pancakes: dish((p) => {
    for (const [y, x] of [
      [19, 4],
      [15, 5],
      [11, 4],
    ]) {
      p.round(x, y - 1, 26, 6, 3, K);
      p.round(x + 1, y, 24, 4, 2, '#d99a4a');
      p.rect(x + 3, y, 18, 1, '#f8d08a');
    }
    p.round(8, 9, 18, 4, 2, '#8a4420');
    p.rect(22, 12, 3, 7, '#8a4420');
    p.box(13, 5, 8, 5, '#fff0a0', K, '#ffffff');
  }),
};
const menu = {
  burger: {
    draw: (p: Pen, x: number, y: number) => {
      p.at(x - 17, y - 27, () => plate(p));
      burger(p, x, y - 3);
    },
    of: 'bun, beef, cheese',
  },
  pizza: { draw: dishes.pizza, of: 'dough, tomato, cheese' },
  sushi: { draw: dishes.sushi, of: 'rice, salmon, nori' },
  salad: { draw: dishes.salad, of: 'lettuce, tomato, oil' },
  pancakes: { draw: dishes.pancakes, of: 'flour, eggs, syrup' },
};
type Dish = keyof typeof menu;
const camera = art(40, 28, 20, 14, (p) => {
  p.box(6, 1, 12, 6, '#3a3248', K, '#8d93a6');
  p.round(0, 5, 40, 22, 4, K);
  p.round(1, 6, 38, 20, 3, '#4a4260');
  p.rect(3, 6, 34, 1, '#a8a2bc');
  p.rect(1, 18, 38, 3, '#e07a30');
  p.disc(20, 16, 10, K);
  p.disc(20, 16, 9, '#8d93a6');
  p.disc(20, 16, 7, '#241d33');
  p.disc(20, 16, 5, '#5a9af0');
  p.rect(16, 11, 3, 3, '#ffffff');
  p.rect(33, 9, 3, 3, '#ffd050');
});
const photo: Rules = {
  title: 'Snap the dish',
  stand: 22,
  how: ['Wait for the dish on the note.', 'Space when it is in the frame'],
  goal: 8,
  lives: 3,
  start: (s) => {
    const kinds = Object.keys(menu) as Dish[];
    const MID = 120;
    let want = s.pick(kinds);
    let belt: { x: number; kind: Dish; done: boolean }[] = [];
    let ran = 0;
    let flash = 0;
    let recipe: { kind: Dish; t: number } | undefined;
    const speed = () => 1 + s.score * 0.13;
    const miss = (text: string) => {
      s.bad(MID, 40, text);
    };
    return {
      step({ hit, click }) {
        if (flash) flash--;
        if (recipe) recipe.t++;
        ran += speed();
        for (const one of belt) one.x -= speed();
        belt = belt.filter(({ x }) => x > -40);
        const last = belt[belt.length - 1];
        if (!last || last.x < PW - 26) {
          const due = !belt.some(
            ({ x, kind, done }) => kind === want && !done && x > MID
          );
          belt.push({
            x: PW + 30,
            kind: due && s.random() < 0.55 ? want : s.pick(kinds),
            done: false,
          });
        }
        for (const one of belt)
          if (!one.done && one.x < MID - 34) {
            one.done = true;
            if (one.kind === want) miss('missed it');
          }
        if (!hit.has('go') && !click) return;
        if (flash) return;
        flash = 16;
        s.sound.clink();
        const near = [...belt].sort(
          (a, b) => Math.abs(a.x - MID) - Math.abs(b.x - MID)
        )[0];
        const off = near ? Math.abs(near.x - MID) : 99;
        if (off > 40 || !near) return miss('nothing there');
        if (near.kind !== want) return miss(`that is ${near.kind}`);
        near.done = true;
        if (off > 11) return miss('cut off');
        recipe = { kind: want, t: 0 };
        s.good(MID, 40);
        want = s.pick(kinds.filter((kind) => kind !== want));
        // One that is already half past does not count as missed.
        for (const one of belt) if (one.x < MID + 30) one.done = true;
      },
      bot: () =>
        !flash &&
        belt.some(
          ({ x, kind, done }) => kind === want && !done && Math.abs(x - MID) < 3
        )
          ? ['go']
          : [],
      draw(p) {
        // The belt.
        posts(p, [20, 88, 148, 214], 118);
        p.box(-6, 108, PW + 12, 12, '#3a3248', K, '#8d93a6');
        for (let i = 0; i < 14; i++)
          p.rect(PW + 4 - ((i * 19 + ran) % (PW + 10)), 112, 7, 2, '#6a6480');
        inside(p, -5, 60, PW + 10, 50, () => {
          for (const { x, kind } of belt) menu[kind].draw(p, x, 109);
        });
        for (const x of [-22, PW + 2]) {
          panel(
            p,
            x,
            66,
            20,
            PH - 66,
            ['#2c3040', '#4a5064', '#8d93a6'],
            false
          );
          p.rect(x + 4, 74, 12, 2, '#2c3040');
          p.rect(x + 4, 80, 12, 2, '#2c3040');
        }
        // The camera on its rail looks down at a frame.
        p.box(60, -8, 120, 7, '#8a5a34', K, '#dba566', '#5c3823');
        posts(p, [62, 170], -2, '#6b4128');
        p.box(MID - 3, -2, 6, 8, '#8d93a6', K);
        camera(p, MID, 18 + (flash > 12 ? 2 : 0));
        if (flash) {
          p.g.save();
          p.g.globalAlpha = (flash / 16) * 0.75;
          p.poly(
            [
              [MID - 8, 28],
              [MID + 8, 28],
              [MID + 28, 108],
              [MID - 28, 108],
            ],
            '#ffffff'
          );
          p.g.restore();
        }
        for (const sx of [-1, 1])
          for (const y of [76, 108]) {
            const c = flash ? '#ffffff' : '#ffd050';
            const x = MID + sx * 26;
            p.rect(sx < 0 ? x : x - 8, y, 9, 2, c);
            p.rect(x, y > 90 ? y - 7 : y, 2, 9, c);
          }
        // The order, and the recipe that comes out for the last one.
        p.box(4, 8, 54, 44, CREAM, K, '#ffffff', '#c8b89a');
        p.text(want, 31, 9, '#3a2a3a', { align: 'center' });
        menu[want].draw(p, 31, 50);
        p.box(182, 2, 58, 9, '#8d93a6', K, '#d7dbe6', '#5a5468');
        if (recipe) {
          const out = ease(recipe.t / 30);
          const rows = menu[recipe.kind].of.split(', ');
          inside(p, 184, 9, 56, 60, () =>
            p.at(0, (out - 1) * 56, () => {
              p.box(187, 6, 48, 52, CREAM, K, '#ffffff', '#c8b89a');
              rows.forEach((row, i) => {
                p.rect(191, 18 + i * 13, 2, 2, '#e07a30');
                p.text(row, 196, 11 + i * 13, '#5a4a4a');
              });
            })
          );
        }
      },
    };
  },
};

/* LocalEyes, what is nearby: a place is hidden, and only its distance known. */
const pin = art(24, 34, 12, 33, (p) => {
  p.disc(12, 12, 11.5, K);
  p.poly(
    [
      [2, 16],
      [22, 16],
      [12, 34],
    ],
    K
  );
  p.disc(12, 12, 10.4, '#e23d3d');
  p.poly(
    [
      [4, 17],
      [20, 17],
      [12, 31],
    ],
    '#e23d3d'
  );
  p.rect(6, 4, 7, 1, '#ff9a8a');
  p.disc(12, 12, 7, '#ffffff');
});
const nearby: Rules = {
  title: 'Getting warmer',
  stand: -8,
  how: ['Something good is nearby, but where?', 'Walk with the arrows'],
  goal: 7,
  lives: 3,
  start: (s) => {
    const names = [
      'a library',
      'a bakery',
      'a park',
      'a museum',
      'a cafe',
      'a market',
      'a viewpoint',
      'a bookshop',
    ];
    const river = (x: number) =>
      x < 90 ? 104 - (x - 8) * 0.29 : 80 + (x - 90) * 0.08;
    const [L, U, R, D] = [16, 12, PW - 16, 118];
    const me = { x: PW / 2, y: 70 };
    let spot = { x: 0, y: 0 };
    let time = 0;
    let to: { x: number; y: number } | undefined;
    let trail: { x: number; y: number }[] = [];
    const found: { x: number; y: number; t: number }[] = [];
    let name = s.pick(names);
    const hide = () => {
      do spot = { x: s.int(L + 6, R - 6), y: s.int(U + 10, D - 4) };
      while (
        Math.hypot(spot.x - me.x, spot.y - me.y) < 60 ||
        Math.abs(spot.y - river(spot.x)) < 9
      );
      time = 0;
      trail = [];
    };
    hide();
    const far = () => Math.hypot(spot.x - me.x, spot.y - me.y);
    const limit = () => 540 - s.score * 34;
    return {
      step({ held, click, mouse }) {
        for (const each of found) each.t++;
        if (++time > limit()) {
          s.bad(me.x, me.y - 30, 'closed already');
          return hide();
        }
        let dx = Number(held.has('right')) - Number(held.has('left'));
        let dy = Number(held.has('down')) - Number(held.has('up'));
        if (dx || dy) to = undefined;
        else if (click && mouse) to = { ...mouse };
        if (to) {
          [dx, dy] = [to.x - me.x, to.y - me.y];
          if (Math.hypot(dx, dy) < 2) {
            to = undefined;
            dx = dy = 0;
          }
        }
        const long = Math.hypot(dx, dy) || 1;
        me.x = clamp(me.x + (dx / long) * 1.35, L, R);
        me.y = clamp(me.y + (dy / long) * 1.35, U, D);
        if ((dx || dy) && s.t % 7 === 0) trail.push({ ...me });
        if (trail.length > 26) trail.shift();
        if (far() > 9) return;
        found.push({ ...spot, t: 0 });
        if (found.length > 5) found.shift();
        s.good(spot.x, spot.y - 22, name);
        name = s.pick(names.filter((each) => each !== name));
        hide();
      },
      bot() {
        const keys: Key[] = [];
        if (Math.abs(spot.x - me.x) > 3)
          keys.push(spot.x > me.x ? 'right' : 'left');
        if (Math.abs(spot.y - me.y) > 3)
          keys.push(spot.y > me.y ? 'down' : 'up');
        return keys;
      },
      draw(p) {
        board(p, 4, -8, PW - 8, 138, '#a8cf8a', '#8a5a34');
        inside(p, 8, -4, PW - 16, 130, () => {
          // Blocks of houses between streets, a river and a park.
          for (let r = 0; r < 5; r++)
            for (let c = 0; c < 7; c++) {
              const [x, y] = [10 + c * 33, -2 + r * 27];
              const kind = hash(c, r, 5);
              const tone =
                kind > 0.7 ? '#8abf6c' : kind > 0.35 ? '#dccfae' : '#cfc0a0';
              p.round(x, y, 28, 22, 3, '#8a9a70');
              p.round(x, y, 28, 21, 3, tone);
              for (let i = 0; i < 4; i++) {
                const hx = x + 3 + (i % 2) * 13;
                const hy = y + 3 + (i >> 1) * 9;
                if (kind > 0.7) {
                  p.disc(hx + 4, hy + 3, 3, '#5a9a48');
                  p.rect(hx + 2, hy + 1, 2, 1, '#b0e090');
                } else if (hash(c * 4 + i, r, 8) > 0.25) {
                  p.rect(hx, hy, 9, 6, '#a08c6c');
                  p.rect(hx, hy, 9, 4, '#c47a5a');
                  p.rect(hx, hy, 9, 1, '#e8a884');
                }
              }
            }
          p.line(8, 104, 90, 80, '#5a9ac8', 9);
          p.line(90, 80, PW, 92, '#5a9ac8', 9);
          p.line(8, 102, 90, 78, '#8ccaee', 2);
          p.line(90, 78, PW, 90, '#8ccaee', 2);
          for (const x of [73, 139, 205]) p.rect(x - 1, 74, 7, 22, '#c8b48a');
          for (const each of trail)
            p.rect(each.x - 1, each.y - 1, 2, 2, '#4a5a80');
          for (const { x, y, t } of found) {
            const drop = Math.max(0, 1 - t / 14);
            p.ellipse(x, y, 5, 2, 'rgba(23,17,31,0.35)');
            p.disc(x, y - 6 - drop * 24, 5, K);
            p.disc(x, y - 6 - drop * 24, 4, '#ffc93d');
            p.rect(x - 1, y - 8 - drop * 24, 2, 4, '#fff0a8');
          }
          // The nearer it is, the faster rings go out.
          const heat = clamp(1 - far() / 150, 0, 1);
          const c = heat > 0.8 ? '#e2403c' : heat > 0.5 ? '#f0902c' : '#3f78c8';
          const beat = 60 - heat * 44;
          const u = (s.t % beat) / beat;
          for (let i = 0; i < 28; i++) {
            const a = (i / 28) * TAU;
            const r = 6 + u * 24;
            p.rect(
              me.x + Math.cos(a) * r,
              me.y + Math.sin(a) * r * 0.6,
              2,
              2,
              c
            );
          }
          p.ellipse(me.x, me.y, 6, 2, 'rgba(23,17,31,0.4)');
          const hop = Math.abs(Math.sin(s.t / 8)) * 2;
          pin(p, me.x, me.y - hop);
          // The eye looks around, it does not know either.
          p.disc(
            me.x + Math.cos(s.t / 25) * 2.5,
            me.y - hop - 21 + Math.sin(s.t / 18),
            3,
            '#24508c'
          );
          const text = `${Math.round(far() * 4)} m`;
          const w = p.width(text) + 10;
          const x = clamp(me.x - w / 2, 10, PW - 10 - w);
          const y = me.y < 58 ? me.y + 7 : me.y - hop - 53;
          p.box(x, y, w, 15, c, K);
          p.text(text, x + w / 2, y + 1, '#ffffff', { align: 'center' });
        });
        timer(p, 1 - time / limit(), 60, 118, PW - 120);
      },
    };
  },
};

/* DataDefender, which watches what a page wants to know. */
const tracker = figure(
  [
    '.r.....r.',
    '..r...r..',
    '.rrrrrrr.',
    'rrwwrwwrr',
    'rrwkrkwrr',
    'rrrrrrrrr',
    'rRrRrRrRr',
    'r.r...r.r',
  ],
  { r: '#ff6a5a', R: '#a82c30', w: '#ffffff', k: K }
);
const friend = figure(
  [
    '..ggggg..',
    '..g...g..',
    '..g...g..',
    'GGGGGGGGG',
    'GgggwgggG',
    'GgggwgggG',
    'GgggggggG',
    'GGGGGGGGG',
  ],
  { g: '#8ff0a8', G: '#3f9a5a', w: K }
);
const defend: Rules = {
  title: 'Hands off my data',
  stand: -8,
  how: ['← ↑ → turn the shield to the trackers.', 'Let green locks through'],
  goal: 16,
  lives: 3,
  start: (s) => {
    const HOME = { x: PW / 2, y: 82 };
    const ways = [
      { x: -1, y: 0, far: 98 },
      { x: 0, y: -1, far: 72 },
      { x: 1, y: 0, far: 98 },
    ];
    const keys: Key[] = ['left', 'up', 'right'];
    const EDGE = 27;
    let face = 1;
    let turn = -Math.PI / 2;
    let wait = 40;
    let bump = 0;
    let hurt = 0;
    let coming: { way: number; r: number; good: boolean }[] = [];
    let gone: { x: number; y: number; vx: number; t: number }[] = [];
    const speed = () => 0.8 + s.score * 0.045;
    return {
      step({ hit, click, mouse }) {
        if (bump) bump--;
        if (hurt) hurt--;
        for (const each of gone) each.t++;
        gone = gone.filter(({ t }) => t < 40);
        const to = keys.findIndex((key) => hit.has(key));
        if (to >= 0) face = to;
        else if (click && mouse) {
          const [dx, dy] = [mouse.x - HOME.x, mouse.y - HOME.y];
          face = Math.abs(dx) > -dy ? (dx < 0 ? 0 : 2) : 1;
        }
        const goal = (face - 2) * (Math.PI / 2);
        turn += (goal - turn) * 0.4;
        if (--wait <= 0) {
          wait = 78 - s.score * 2.2;
          const way = s.int(0, 2);
          coming.push({ way, r: ways[way].far, good: s.random() < 0.28 });
        }
        for (const one of coming) one.r -= speed();
        const there = coming.filter(({ r }) => r <= EDGE);
        coming = coming.filter(({ r }) => r > EDGE);
        for (const { way, good } of there) {
          const { x, y } = ways[way];
          const [px, py] = [HOME.x + x * EDGE, HOME.y + y * EDGE];
          const stopped = way === face;
          if (stopped) {
            bump = 10;
            gone.push({ x: px, y: py, vx: x || s.random() - 0.5, t: 0 });
          }
          if (good) {
            if (stopped) s.bad(px, py - 12, 'that one was fine');
            else s.sound.clink();
          } else if (stopped) {
            s.sound.bounce();
            s.good(px, py - 12);
          } else {
            hurt = 20;
            s.bad(HOME.x, HOME.y - 24, 'leaked!');
          }
        }
      },
      bot() {
        const next = [...coming].sort((a, b) => a.r - b.r)[0];
        if (!next || next.r > 52) return [];
        if (!next.good) return next.way === face ? [] : [keys[next.way]];
        return next.way === face ? [keys[(face + 1) % 3]] : [];
      },
      draw(p) {
        // A browser window around it all.
        board(p, 4, -8, PW - 8, 140, '#1c2438', '#5a6484');
        p.rect(8, -4, PW - 16, 12, '#3a4460');
        for (let i = 0; i < 3; i++)
          p.disc(16 + i * 8, 2, 2.5, ['#ff6a5c', '#ffc93d', '#5ec26a'][i]);
        p.round(46, -2, PW - 64, 8, 3, '#1c2438');
        p.rect(52, 1, 60, 2, '#8d9ac0');
        inside(p, 8, 9, PW - 16, 119, () => {
          for (let i = 0; i < 9; i++) {
            const x = i % 3 === 0 ? 18 : i % 3 === 1 ? 92 : 166;
            p.rect(x, 20 + ((i / 3) | 0) * 38, 54, 3, '#263050');
            p.rect(x, 27 + ((i / 3) | 0) * 38, 36, 3, '#263050');
          }
          ways.forEach(({ x, y, far }, i) => {
            for (let r = EDGE + 8; r < far; r += 9) {
              const on = Math.floor(s.t / 8 - r / 9) % 5 === 0;
              p.rect(
                HOME.x + x * r - 1,
                HOME.y + y * r - 1,
                3,
                3,
                i === face ? (on ? '#ffe08a' : '#7a6a40') : '#34406a'
              );
            }
          });
          // What it is all about: a folder with a face on it.
          const shake = hurt ? Math.sin(hurt * 2) * 2 : 0;
          const { x, y } = HOME;
          p.round(x - 14 + shake, y - 13, 14, 8, 2, K);
          p.round(x - 13 + shake, y - 12, 12, 6, 1, '#d99a2a');
          p.round(x - 14 + shake, y - 9, 28, 21, 3, K);
          p.round(
            x - 13 + shake,
            y - 8,
            26,
            19,
            2,
            hurt ? '#ff8a80' : '#ffc93d'
          );
          p.rect(x - 11 + shake, y - 8, 21, 1, '#fff0a8');
          p.disc(x + shake, y - 1, 3, '#a8701c');
          p.round(x - 6 + shake, y + 3, 12, 6, 3, '#a8701c');
          for (const { way, r, good } of coming) {
            const { x: dx, y: dy } = ways[way];
            p.sprite(
              good ? friend() : tracker(),
              x + dx * r,
              y + dy * r + 5 + Math.sin(s.t / 5 + r) * 1.5
            );
          }
          for (const { x: gx, y: gy, vx, t } of gone) {
            p.g.save();
            p.g.globalAlpha = Math.min(1, (40 - t) / 14);
            p.g.translate(gx + vx * t * 2, gy - t * 1.6 + t * t * 0.08);
            p.g.rotate(vx * t * 0.16);
            p.sprite(tracker(), 0, 5);
            p.g.restore();
          }
          p.g.save();
          p.g.translate(x, y);
          p.g.rotate(turn);
          wall(p, 22 - bump * 0.4, 0);
          p.g.restore();
        });
      },
    };
  },
};
/** The shield, bent around what it keeps; it faces right. */
const wall = art(12, 44, 2, 22, (p) => {
  for (const [grow, c] of [
    [1, K],
    [0, '#5a9af0'],
  ] as const)
    for (let y = 2 - grow; y < 42 + grow; y++) {
      const x = Math.round(8 - ((y - 21.5) / 20) ** 2 * 7);
      p.rect(x - grow, y, 4 + grow * 2, 1, c);
    }
  for (let y = 5; y < 39; y++)
    p.rect(Math.round(8 - ((y - 21.5) / 20) ** 2 * 7) + 3, y, 1, 1, '#d4ecff');
});

/* HackTheFeed: security news from everywhere, caught with one dish. */
const satellite = art(36, 16, 18, 8, (p) => {
  for (const x of [0, 24]) {
    p.box(x, 3, 12, 10, '#3f78c8', K, '#a8d0ff');
    p.rect(x + 5, 4, 1, 8, '#24508c');
    p.rect(x + 1, 8, 10, 1, '#24508c');
  }
  p.rect(11, 7, 14, 3, K);
  p.box(12, 1, 12, 13, '#d7dbe6', K, '#ffffff', '#8d93a6');
  p.rect(15, 5, 6, 3, '#ffc93d');
  p.rect(17, 14, 2, 2, K);
});
const saucer = art(34, 34, 17, 24, (p) => {
  // Points straight up; the feed on its arm in front.
  p.line(17, 14, 17, 4, K, 3);
  p.rect(16, 4, 1, 10, '#d7dbe6');
  p.disc(17, 4, 3, K);
  p.disc(17, 4, 2, '#ff9a3c');
  for (let x = 0; x < 34; x++) {
    const u = (x - 16.5) / 17;
    const y = Math.round(22 - u * u * 11);
    p.rect(x, y - 1, 1, 6, K);
    if (x > 0 && x < 33) {
      p.rect(x, y, 1, 4, x < 17 ? '#d7dbe6' : '#a8aec0');
      p.rect(x, y, 1, 1, '#ffffff');
    }
  }
  p.box(12, 24, 10, 8, '#6a7288', K, '#a8aec0');
});
const tune: Rules = {
  title: 'Stay tuned',
  stand: 24,
  how: ['Keep the dish on a satellite until', 'its news is in. ← → turns it'],
  goal: 9,
  lives: 3,
  start: (s) => {
    const news = [
      'patch today',
      'old bug fixed',
      'fake login mail',
      'keys leaked',
      'router update',
      'package pulled',
      'new worm seen',
      'data for sale',
    ];
    /** The window; the wall of the hall is right behind it. */
    const [LEFT, WIDE] = [2, 222];
    const DISH = { x: LEFT + WIDE / 2, y: 108 };
    const NEED = 66;
    let angle = 0;
    let aim: number | undefined;
    let seen: number | undefined;
    let wait = 0;
    let sky: {
      x: number;
      y: number;
      vx: number;
      got: number;
      text: string;
      done: number;
    }[] = [];
    let last: { text: string; t: number } | undefined;
    let on: (typeof sky)[number] | undefined;
    const to = (one: { x: number; y: number }) =>
      Math.atan2(one.x - DISH.x, DISH.y - one.y);
    return {
      step({ held, mouse }) {
        const way = Number(held.has('right')) - Number(held.has('left'));
        if (way) aim = undefined;
        else if (mouse && mouse.x !== seen)
          aim = clamp(
            Math.atan2(mouse.x - DISH.x, DISH.y - mouse.y),
            -1.2,
            1.2
          );
        seen = mouse?.x;
        angle = clamp(
          angle +
            (way
              ? way * 0.034
              : aim === undefined
                ? 0
                : clamp((aim - angle) * 0.2, -0.05, 0.05)),
          -1.2,
          1.2
        );
        if (last) last.t++;
        if (--wait <= 0) {
          wait = 200 - s.score * 9;
          const way0 = s.random() < 0.5 ? 1 : -1;
          // Not where another one flies already.
          const lanes = [6, 26, 46].filter((y) => sky.every((o) => o.y !== y));
          sky.push({
            x: DISH.x - way0 * 138,
            y: s.pick(lanes.length ? lanes : [6, 26, 46]),
            vx: way0 * (0.52 + s.score * 0.035 + s.random() * 0.12),
            got: 0,
            text: s.pick(news.filter((n) => sky.every((o) => o.text !== n))),
            done: 0,
          });
        }
        on = undefined;
        for (const one of sky) {
          one.x += one.vx;
          if (one.done) {
            one.done++;
            continue;
          }
          const hit = Math.abs(to(one) - angle) < 0.13;
          if (hit && !on) {
            on = one;
            if (++one.got % 12 === 0) s.sound.clink();
            if (one.got >= NEED) {
              one.done = 1;
              last = { text: one.text, t: 0 };
              s.good(clamp(one.x, 30, PW - 30), one.y + 26);
            }
          } else one.got = Math.max(0, one.got - 0.15);
          if (Math.abs(one.x - DISH.x) > 126 && one.x > DISH.x === one.vx > 0) {
            one.done = 1;
            s.bad(DISH.x + Math.sign(one.vx) * 86, one.y + 20, 'missed it');
          }
        }
        sky = sky.filter(({ x }) => Math.abs(x - DISH.x) < 160);
      },
      bot() {
        const rest = ({ x, vx }: (typeof sky)[number]) =>
          (126 - (x - DISH.x) * Math.sign(vx)) / Math.abs(vx);
        const next = sky
          .filter(({ done }) => !done)
          .sort((a, b) => rest(a) - rest(b))[0];
        if (!next) return [];
        const off = to(next) - angle;
        return Math.abs(off) < 0.04 ? [] : [off > 0 ? 'right' : 'left'];
      },
      draw(p) {
        // A window to the night.
        board(p, LEFT, -14, WIDE, 112, '#141a38', '#5a4a70');
        inside(p, LEFT + 4, -10, WIDE - 8, 104, () => {
          for (let i = 0; i < 46; i++) {
            const dim = Math.sin(s.t / 30 + i * 2) > 0.4;
            p.rect(
              hash(i, 1) * PW,
              -8 + hash(i, 2) * 92,
              1,
              1,
              dim ? '#5a689c' : '#d8e4ff'
            );
          }
          for (let x = -2; x < PW + 2; x += 4)
            p.rect(x, 80 - hash(x >> 4, 3) * 9, 4, 30, '#0c1024');
          // Waves on their way down to the dish.
          if (on) {
            const from = to(on);
            const far = Math.hypot(on.x - DISH.x, on.y - DISH.y);
            for (let k = 0; k < 5; k++) {
              const r = far - 12 - ((s.t * 1.6 + k * 20) % (far - 30));
              const wide = 5 + (r / far) * 5;
              for (let i = -wide; i <= wide; i++) {
                const a = from + i / r;
                p.rect(
                  DISH.x + Math.sin(a) * r,
                  DISH.y - Math.cos(a) * r,
                  2,
                  2,
                  '#ff9a3c'
                );
              }
            }
          }
          for (const one of sky) {
            const { x, y, got, done, text } = one;
            satellite(p, x, y + Math.sin(s.t / 26 + y) * 1.5, one.vx * 0.12);
            p.text(text, x, y + 9, done ? '#8ff0a8' : '#c8d4f4', {
              align: 'center',
              outline: K,
            });
            if (got > 1 && !done) timer(p, got / NEED, x - 20, y - 16, 40);
          }
        });
        p.box(DISH.x - 6, 112, 12, 28, '#5a5468', K, '#a8a2bc');
        p.box(DISH.x - 16, 133, 32, 7, '#3a3248', K, '#8d87a0');
        saucer(p, DISH.x, DISH.y, angle);
        // The latest, on paper.
        const wide = 94;
        const RIGHT = LEFT + WIDE;
        p.box(RIGHT - wide, 112, wide, 9, '#8d93a6', K, '#d7dbe6', '#5a5468');
        if (last)
          inside(p, RIGHT - wide, 119, wide, 21, () => {
            const y = 119 - (1 - ease((last?.t ?? 0) / 16)) * 18;
            p.box(RIGHT - wide + 4, y, wide - 8, 16, CREAM, K, '#ffffff');
            p.text(last?.text ?? '', RIGHT - wide / 2, y + 1, '#3a2a3a', {
              align: 'center',
            });
          });
      },
    };
  },
};

/** By win. */
export const winPlays: Readonly<Record<string, Rules>> = {
  'guard-uottahack-8': guard,
  'uottatype-uottahack-7': typo,
  'mound-hack-the-hill-2': mound,
  'wonderbyte-alicehacks': photo,
  'localeyes-maphacks-2': nearby,
  'datadefender-all-in': defend,
  'hackthefeed-hack-the-hill': tune,
};
