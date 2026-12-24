/* Minigames for the jobs and half of the projects. */
import { art, CREAM, ease, figure, K } from './parts.ts';
import { hash, type Pen } from './pix.ts';
import { PH, PW, type Key, type Rules } from './play.ts';
import { songs } from './songs.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

const paper = (p: Pen, x: number, y: number, w: number, h: number) => {
  p.box(x, y, w, h, CREAM, K, '#ffffff', '#c8b89a');
};
const bar = (p: Pen, u: number, y = 4, x = 40, w = PW - 80) => {
  p.box(x, y, w, 6, '#241d33', K);
  p.rect(
    x + 1,
    y + 1,
    (w - 2) * clamp(u, 0, 1),
    4,
    u < 0.3 ? '#ff6a5c' : '#ffc93d'
  );
};

/* Microsoft AI: is the model's answer right? */
export const judge: Rules = {
  title: 'Be the judge',
  how: ['A model answers. Is it right?', '← fail     pass →'],
  goal: 12,
  lives: 3,
  start: (s) => {
    let slide = 0;
    let time = 0;
    let gone = 0;
    let said = 0;
    let sum = { text: '', right: true };
    const next = () => {
      const [a, b] = [s.int(3, 12), s.int(2, 9)];
      const right = s.random() < 0.5;
      const kind = s.int(0, 2);
      const real = kind === 0 ? a + b : kind === 1 ? a * b : a * 2 - b;
      const off = s.pick([-10, -2, -1, 1, 2, 10]);
      const shown = right ? real : real + off;
      sum = {
        text: `${kind === 2 ? `${a} x 2 - ${b}` : `${a} ${kind ? 'x' : '+'} ${b}`} = ${shown}`,
        right,
      };
      slide = 0;
      time = 0;
      gone = 0;
    };
    next();
    const limit = () => 230 - s.score * 9;
    const say = (pass: boolean) => {
      said = pass ? 1 : -1;
      gone = 1;
    };
    return {
      step({ hit, click, mouse }) {
        slide = Math.min(1, slide + 0.07);
        if (gone) {
          gone++;
          if (gone === 7 && said) {
            s.sound.dig();
            if (said > 0 === sum.right) s.good(PW / 2, 32);
            else s.bad(PW / 2, 32, sum.right ? 'was right' : 'was wrong');
          }
          if (gone > 30) next();
          return;
        }
        if (++time > limit()) {
          said = 0;
          gone = 1;
          return s.bad(PW / 2, 32, 'too slow');
        }
        if (slide < 0.7) return;
        if (hit.has('left') || (click && mouse && mouse.x < PW / 2)) say(false);
        else if (hit.has('right') || (click && mouse)) say(true);
      },
      bot: () => (gone || time < 34 ? [] : [sum.right ? 'right' : 'left']),
      draw(p) {
        p.rect(0, 0, PW, PH, '#2b3a55');
        for (let i = 0; i < 9; i++) p.rect(0, i * 18, PW, 1, '#35486a');
        p.box(0, 98, PW, 12, '#3a3248', K, '#8d93a6');
        for (let i = 0; i < 13; i++)
          p.rect(
            ((i * 20 + slide * 40) % (PW + 20)) - 10,
            103,
            8,
            2,
            '#8d93a6'
          );
        // Down by tick 7, up again from 11, and only then the paper leaves.
        const out = ease((gone - 16) / 14);
        const x = -80 + ease(slide) * (PW / 2 + 80) + out * (said || 1) * 190;
        paper(p, x - 60, 38, 120, 60);
        p.text('answer', x - 54, 40, '#a89a90');
        p.head(sum.text, x, 58, '#3a2a3a', { align: 'center' });
        const cs = (way: number) => (way < 0 ? '#c83a34' : '#2f9a4a');
        const MARK = 34;
        if (gone >= 7 && said) {
          const mx = x + said * MARK;
          p.rect(mx - 18, 79, 36, 15, cs(said));
          p.text(said < 0 ? 'fail' : 'pass', mx, 80, CREAM, {
            align: 'center',
          });
        }
        // Two stamps wait at the sides and come down exactly on their mark.
        for (const way of [-1, 1]) {
          const down =
            gone && said === way ? ease(gone / 7) - ease((gone - 11) / 8) : 0;
          const sx = PW / 2 + way * (96 - down * (96 - MARK));
          const sy = 26 + down * 47;
          p.rect(sx - 4, -10, 8, sy + 10, '#8d93a6');
          p.rect(sx - 4, -10, 2, sy + 10, '#d7dbe6');
          p.disc(sx, sy, 9, K);
          p.disc(sx, sy, 8, cs(way));
          p.box(sx - 19, sy + 5, 38, 16, cs(way), K, '#ffffff');
          p.text(way < 0 ? '← fail' : 'pass →', sx, sy + 7, CREAM, {
            align: 'center',
          });
        }
        bar(p, 1 - time / limit(), 124);
      },
    };
  },
};

/* Shopify: a claw that picks what was ordered off a belt. */
const goods = {
  shirt: figure(
    [
      'bb...bb',
      'bbbbbbb',
      'bbbbbbb',
      '.bbbbb.',
      '.bbbbb.',
      '.bbbbb.',
      '.bbbbb.',
    ],
    { b: '#6ab0ff' }
  ),
  mug: figure(
    [
      'wwwww..',
      'wwwwwww',
      'wrrrw.w',
      'wrrrw.w',
      'wrrrwww',
      'wwwww..',
      'wwwww..',
    ],
    { w: '#fff4dc', r: '#e0503c' }
  ),
  shoe: figure(
    ['ggg....', 'gggg...', 'ggggg..', 'ggggggg', 'ggggggg', 'wwwwwww'],
    { g: '#5ec26a', w: '#ffffff' }
  ),
  hat: figure(['..yyy..', '.yyyyy.', '.yyyyy.', '.kkkkk.', 'yyyyyyy'], {
    y: '#ffc93d',
    k: '#6b4128',
  }),
};
type Good = keyof typeof goods;
export const claw: Rules = {
  title: 'Pick and pack',
  how: ['Grab what the order asks for.', 'space drops the claw'],
  goal: 8,
  lives: 3,
  start: (s) => {
    const kinds = Object.keys(goods) as Good[];
    let want = s.pick(kinds);
    let belt: { x: number; kind: Good }[] = [];
    for (let i = 0; i < 6; i++)
      belt.push({ x: 60 + i * 44, kind: s.pick(kinds) });
    let drop = 0;
    let got: Good | undefined;
    const speed = () => 0.75 + s.score * 0.07;
    const FALL = 16;
    return {
      step({ hit, click }) {
        for (const item of belt) item.x -= speed();
        belt = belt.filter(({ x }) => x > -30);
        const last = Math.max(...belt.map(({ x }) => x));
        if (last < PW + 10) {
          // What is wanted comes by often enough.
          const due = !belt.some(({ x, kind }) => x > 130 && kind === want);
          belt.push({
            x: last + 44,
            kind: due && s.random() < 0.6 ? want : s.pick(kinds),
          });
        }
        if (drop) {
          drop++;
          if (drop === FALL) {
            const under = belt.findIndex(({ x }) => Math.abs(x - 120) < 14);
            if (under >= 0) got = belt.splice(under, 1)[0].kind;
            else s.pop(120, 70, 'missed', CREAM);
            s.sound.clink();
          }
          if (drop === FALL * 2 && got) {
            if (got === want) {
              s.good(120, 44);
              want = s.pick(kinds.filter((kind) => kind !== want));
            } else s.bad(120, 44, 'wrong one');
          }
          if (drop > FALL * 2 + 10) {
            drop = 0;
            got = undefined;
          }
        } else if (hit.has('go') || hit.has('down') || click) {
          drop = 1;
          s.sound.swing();
        }
      },
      bot: () =>
        !drop &&
        belt.some(
          ({ x, kind }) =>
            kind === want && Math.abs(x - speed() * (FALL - 1) - 120) < 3
        )
          ? ['go']
          : [],
      draw(p) {
        p.rect(0, 0, PW, PH, '#24382a');
        for (let y = 0; y < 5; y++) p.rect(0, 20 + y * 22, PW, 2, '#1c2c22');
        p.box(0, 108, PW, 32, '#3a3248', K, '#8d93a6');
        for (let i = 0; i < 9; i++)
          p.rect(PW - ((s.t * speed() + i * 30) % 270), 120, 12, 2, '#6a6478');
        const crate = (x: number, y: number, kind: Good) => {
          p.box(x - 13, y - 24, 26, 24, '#b57a42', K, '#dba566', '#7c4e28');
          p.box(x - 9, y - 21, 18, 17, '#f0dcb8', '#7c4e28');
          p.sprite(goods[kind](), x, y - 8);
        };
        for (const { x, kind } of belt) crate(x, 108, kind);
        const deep = drop
          ? Math.sin(Math.min(1, drop / (FALL * 2)) * Math.PI)
          : 0;
        const y = 20 + deep * 58;
        p.box(0, 8, PW, 7, '#ffc93d', K, '#fff0a8', '#c8962c');
        p.box(106, 5, 28, 13, '#3a4a5a', K, '#8aa4ba');
        p.rect(119, 18, 2, y - 14, '#8d93a6');
        if (got) crate(120, y + 32, got);
        const open = got ? 12 : 16;
        p.box(110, y, 20, 6, '#ffc93d', K, '#fff0a8');
        for (const way of [-1, 1]) {
          p.line(120 + way * 8, y + 5, 120 + way * open, y + 12, K, 4);
          p.line(120 + way * 8, y + 5, 120 + way * open, y + 12, '#d7dbe6', 2);
          p.rect(120 + way * open - 1, y + 12, 3, 8, '#d7dbe6');
        }
        paper(p, 8, 24, 50, 34);
        p.text('order', 33, 25, '#8a7a6a', { align: 'center' });
        p.sprite(goods[want](), 33, 51);
      },
    };
  },
};

/* Solace: turn the pipes until everybody is subscribed. */
const SIDES = [
  [0, -1, 1, 4],
  [1, 0, 2, 8],
  [0, 1, 4, 1],
  [-1, 0, 8, 2],
] as const;
const turned = (mask: number, by: number) => {
  let m = mask;
  for (let i = 0; i < ((by % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};
export const pipes: Rules = {
  title: 'Connect everyone',
  how: ['Turn the pipes until the mail', 'gets to all three. space turns one'],
  goal: 3,
  lives: 1,
  start: (s) => {
    const [C, R] = [7, 4];
    const size = 28;
    const [ox, oy] = [22, 14];
    const open = new Array<number>(C * R).fill(0);
    const from = s.int(1, 2);
    const ends = [0, s.int(1, 2), 3];
    // A path for everyone, along what is there where they meet.
    for (const end of ends) {
      let [x, y] = [0, from];
      const step = (n: number) => {
        const [dx, dy, a, b] = SIDES[n];
        open[y * C + x] |= a;
        x += dx;
        y += dy;
        open[y * C + x] |= b;
      };
      const bend = end === from ? C : s.int(2, C - 2);
      while (x < C - 1) {
        if (x === bend) while (y !== end) step(y < end ? 2 : 0);
        step(1);
      }
      while (y !== end) step(y < end ? 2 : 0);
      open[y * C + x] |= 2;
    }
    open[from * C] |= 8;
    const cells = open.map((mask) => {
      const turns = mask && mask !== 15 ? s.int(1, 3) : 0;
      return {
        mask: mask || s.pick([3, 5, 6, 10]),
        turns,
        need: !!mask,
        spin: 0,
      };
    });
    let at = [2, 1];
    let lit = new Set<number>();
    const LIMIT = 90 * 60;
    const flow = () => {
      lit = new Set();
      const mask = (i: number) => turned(cells[i].mask, cells[i].turns);
      const queue = mask(from * C) & 8 ? [from * C] : [];
      while (queue.length) {
        const i = queue.pop() as number;
        if (lit.has(i)) continue;
        lit.add(i);
        for (const [dx, dy, a, b] of SIDES) {
          const [x, y] = [(i % C) + dx, Math.floor(i / C) + dy];
          if (!(mask(i) & a) || x < 0 || y < 0 || x >= C || y >= R) continue;
          if (mask(y * C + x) & b) queue.push(y * C + x);
        }
      }
      s.score = ends.filter(
        (y) => lit.has(y * C + C - 1) && mask(y * C + C - 1) & 2
      ).length;
      if (s.score === 3) {
        s.sound.commit();
        s.end(true);
      }
    };
    flow();
    // Already done by luck: one turn too many.
    if (s.score === 3) cells[from * C].turns++;
    const twist = () => {
      const cell = cells[at[1] * C + at[0]];
      cell.turns++;
      cell.spin = 1;
      s.sound.clink();
      flow();
    };
    let wait = 0;
    return {
      step({ hit, click, mouse }) {
        for (const cell of cells) cell.spin *= 0.72;
        if (s.t > LIMIT) return s.end(false);
        const way = (hit.has('right') ? 1 : 0) - (hit.has('left') ? 1 : 0);
        const up = (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0);
        at = [(at[0] + way + C) % C, (at[1] + up + R) % R];
        if (click && mouse) {
          const x = Math.floor((mouse.x - ox) / size);
          const y = Math.floor((mouse.y - oy) / size);
          if (x < 0 || y < 0 || x >= C || y >= R) return;
          at = [x, y];
          twist();
        } else if (hit.has('go')) twist();
      },
      bot() {
        if (++wait % 8) return [];
        const next = cells.findIndex(
          ({ mask, turns, need }) => need && turned(mask, turns) !== mask
        );
        if (next < 0) return ['go'];
        const [x, y] = [next % C, Math.floor(next / C)];
        if (x !== at[0]) return [x > at[0] ? 'right' : 'left'];
        if (y !== at[1]) return [y > at[1] ? 'down' : 'up'];
        return ['go'];
      },
      draw(p) {
        p.rect(0, 0, PW, PH, '#12303a');
        cells.forEach(({ mask, turns, spin }, i) => {
          const x = ox + (i % C) * size;
          const y = oy + Math.floor(i / C) * size;
          p.box(x, y, size - 1, size - 1, '#1c4a58', K, '#2f7078', '#0f3038');
          p.g.save();
          p.g.translate(x + size / 2 - 0.5, y + size / 2 - 0.5);
          p.g.rotate(((turns - spin) * Math.PI) / 2);
          for (const [w, c] of [
            [10, K],
            [8, '#4a9090'],
            [4, lit.has(i) ? '#8fffe0' : '#0f3038'],
          ] as const) {
            for (const [dx, dy, a] of SIDES)
              if (mask & a) {
                const long = size / 2 - 1;
                p.rect(
                  dx ? (dx > 0 ? -w / 2 : -long) : -w / 2,
                  dy ? (dy > 0 ? -w / 2 : -long) : -w / 2,
                  dx ? long + w / 2 : w,
                  dy ? long + w / 2 : w,
                  c
                );
              }
          }
          p.g.restore();
        });
        const [cx, cy] = [ox + at[0] * size, oy + at[1] * size];
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          p.rect(
            cx + a * (size - 7) - 1,
            cy + b * (size - 2) - 1,
            8,
            2,
            '#ffc93d'
          );
          p.rect(
            cx + a * (size - 2) - 1,
            cy + b * (size - 7) - 1,
            2,
            8,
            '#ffc93d'
          );
        }
        p.box(4, oy + from * size + 4, 16, 18, '#c8503c', K, '#ff9a7a');
        p.rect(8, oy + from * size + 9, 8, 2, K);
        ends.forEach((y, i) => {
          const on =
            lit.has(y * C + C - 1) &&
            turned(cells[y * C + C - 1].mask, cells[y * C + C - 1].turns) & 2;
          const c = ['#ff8a6a', '#ffd35c', '#8fe0ff'][i];
          p.box(
            ox + C * size + 1,
            oy + y * size + 4,
            16,
            18,
            on ? c : '#1c4a58',
            K,
            c
          );
          p.rect(ox + C * size + 5, oy + y * size + 9, 8, 2, K);
        });
        bar(p, 1 - s.t / LIMIT, 130);
      },
    };
  },
};

/* Ciena: errors scroll by; zap them, and nothing else. */
export const logs: Rules = {
  title: 'Error hunt',
  how: ['Zap every ERROR before it is gone.', '↑ ↓ to aim, space to zap'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const fine = [
      'INFO link up',
      'INFO synced',
      'WARN retry',
      'INFO ack 200',
      'DEBUG tick',
      'WARN slow',
      'INFO errors: 0',
    ];
    const errors = [
      'ERROR timeout',
      'ERROR no route',
      'ERROR disk full',
      'ERROR refused',
    ];
    let lines: { y: number; text: string; bad: boolean; hit: number }[] = [];
    let aim = 4;
    let flash = 0;
    let since = 0;
    const speed = () => 0.32 + s.score * 0.025;
    const row = (y: number) => Math.round((y - 8) / 15);
    const zap = () => {
      flash = 8;
      s.sound.swing();
      const line = lines.find(
        (l) => !l.hit && Math.abs(l.y - (8 + aim * 15)) < 8
      );
      if (!line) return;
      line.hit = 1;
      if (line.bad) s.good(150, line.y + 8);
      else s.bad(150, line.y + 8, 'that was fine');
    };
    return {
      step({ hit, click, mouse }) {
        if (flash) flash--;
        for (const line of lines) {
          line.y -= speed();
          if (line.hit) line.hit++;
          if (line.y < -8 && line.bad && !line.hit) {
            line.hit = 1;
            s.bad(120, 20, 'missed one');
          }
        }
        lines = lines.filter(({ y, hit: gone }) => y > -16 && gone < 16);
        if (!lines.length || Math.max(...lines.map(({ y }) => y)) < PH - 15) {
          const bad = since > 3 || s.random() < 0.3;
          since = bad ? 0 : since + 1;
          lines.push({ y: PH, text: s.pick(bad ? errors : fine), bad, hit: 0 });
        }
        aim = clamp(
          aim + (hit.has('down') ? 1 : 0) - (hit.has('up') ? 1 : 0),
          0,
          8
        );
        if (click && mouse) {
          aim = clamp(Math.round((mouse.y - 14) / 15), 0, 8);
          zap();
        } else if (hit.has('go')) zap();
      },
      bot() {
        if (s.t % 5) return [];
        const line = lines.find((l) => l.bad && !l.hit && l.y < PH - 18);
        if (!line) return [];
        const to = clamp(row(line.y), 0, 8);
        return to === aim ? ['go'] : [to > aim ? 'down' : 'up'];
      },
      draw(p) {
        p.rect(0, 0, PW, PH, '#0c1420');
        for (let i = 0; i < 30; i++) p.rect(0, i * 5, PW, 1, '#101a2a');
        for (const { y, text, bad, hit: gone } of lines) {
          if (gone) {
            for (let i = 0; i < 12; i++)
              p.rect(
                30 + i * 9 + gone * (i - 6) * 0.6,
                y + 4 + hash(i, 2) * gone,
                4,
                2,
                bad ? '#ff8a80' : '#7ad3e8'
              );
            continue;
          }
          const c = text.startsWith('ERROR')
            ? '#ff8a80'
            : text.startsWith('WARN')
              ? '#ffd35c'
              : '#7ad3e8';
          p.text(text, 28, y, c);
          p.text(`${(120 - y) | 0}`, 220, y, '#3a4a5a', { align: 'right' });
        }
        const y = 8 + aim * 15;
        p.rect(22, y - 1, 200, 1, '#ffc93d');
        p.rect(22, y + 13, 200, 1, '#ffc93d');
        p.poly(
          [
            [8, y],
            [18, y + 6],
            [8, y + 12],
          ],
          '#ffc93d'
        );
        if (flash) {
          p.g.save();
          p.g.globalAlpha = flash / 10;
          p.rect(22, y, 200, 13, '#fff4b0');
          p.g.restore();
        }
      },
    };
  },
};

/* Lodestone: stack the layers. */
export const stack: Rules = {
  title: 'World height',
  how: ['Drop each layer on the last one.', 'space drops it'],
  goal: 10,
  lives: 1,
  start: (s) => {
    const looks = [
      ['#6a6a74', '#8a8a94', '#54545e'],
      ['#8a5a38', '#a87048', '#6e452a'],
      ['#6ab04a', '#8ad060', '#4a8a34'],
      ['#4a8ad8', '#6ab4f0', '#3a6ab0'],
      ['#c09a60', '#e0ba80', '#9a7844'],
    ];
    const layers = [{ x: 80, w: 80 }];
    let falling = 0;
    let scraps: { x: number; y: number; w: number; v: number; n: number }[] =
      [];
    let [x, way] = [0, 1];
    let view = 0;
    const speed = () => 1.25 + s.score * 0.11;
    const top = () => layers[layers.length - 1];
    return {
      step({ hit, click }) {
        view += (Math.max(0, layers.length - 4) * 12 - view) * 0.1;
        for (const scrap of scraps) scrap.y += scrap.v += 0.2;
        scraps = scraps.filter(({ y }) => y < 300);
        const { x: tx, w } = top();
        if (falling) {
          if (++falling < 7) return;
          falling = 0;
          if (Math.abs(x - tx) < 3.2) x = tx;
          const left = Math.max(x, tx);
          const right = Math.min(x + w, tx + w);
          const n = layers.length;
          if (right - left < 3) {
            scraps.push({ x, y: 0, w, v: 0, n });
            s.sound.boom();
            return s.end(false);
          }
          if (x !== tx)
            scraps.push({
              x: x < tx ? x : right,
              y: 0,
              w: w - (right - left),
              v: 0,
              n,
            });
          layers.push({ x: left, w: right - left });
          s.sound.dig();
          s.good(left + (right - left) / 2, 60, x === tx ? 'perfect' : '+1');
          way = s.random() < 0.5 ? 1 : -1;
          x = way > 0 ? -top().w : PW;
          return;
        }
        x += way * speed();
        if (x > PW - 20) way = -1;
        if (x < 20 - w) way = 1;
        if (hit.has('go') || hit.has('down') || click) falling = 1;
      },
      bot: () =>
        !falling && Math.abs(x - top().x) < speed() * 0.8 ? ['go'] : [],
      draw(p) {
        p.rect(0, 0, PW, PH, '#7cc4f0');
        p.rect(0, 84 + view * 0.3, PW, 100, '#9ad8f4');
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 83 + s.t * 0.12) % 300) - 40;
          p.rect(cx, 18 + i * 17 + view * 0.4, 36, 8, '#ffffff');
          p.rect(cx + 8, 12 + i * 17 + view * 0.4, 18, 6, '#ffffff');
        }
        const layer = (lx: number, y: number, w: number, n: number) => {
          const [mid, light, dark] = looks[Math.floor(n / 2) % looks.length];
          p.box(lx, y, w, 12, mid, K, light, dark);
          for (let i = 0; i < w - 6; i += 4)
            if (hash(i, n) > 0.55)
              p.rect(
                lx + 3 + i,
                y + 3 + hash(i, n, 2) * 5,
                2,
                2,
                hash(i, n, 3) > 0.5 ? light : dark
              );
        };
        const base = 118 + view;
        p.rect(0, base + 12, PW, 60, '#6ab04a');
        layers.forEach((l, n) => layer(l.x, base - n * 12, l.w, n));
        const y = base - layers.length * 12;
        for (const scrap of scraps)
          layer(scrap.x, base - scrap.n * 12 + scrap.y, scrap.w, scrap.n);
        if (s.score < s.goal && !scraps.some(({ n }) => n === layers.length))
          layer(
            x,
            y - 22 + (falling ? (falling / 7) ** 2 * 22 : 0),
            top().w,
            layers.length
          );
      },
    };
  },
};

/* uoplan: every course has to fit into the week. */
export const week: Rules = {
  title: 'Plan the week',
  how: ['Fit in every course.', '← → picks the day, space drops it'],
  goal: 12,
  lives: 1,
  start: (s) => {
    const [D, H] = [5, 6];
    const cs = [
      '#e0855a',
      '#e3b84d',
      '#6fb4d8',
      '#c98ad0',
      '#8fce7a',
      '#e8848f',
      '#7ad0b0',
    ];
    const names = [
      'CSI',
      'MAT',
      'ITI',
      'PHY',
      'SEG',
      'ENG',
      'CEG',
      'HIS',
      'BIO',
      'ECO',
      'PHI',
      'LIN',
      'GEO',
      'ART',
      'LAW',
      'PSY',
    ];
    // A week that works, taken apart and shuffled.
    const queue: { h: number; day: number; name: string; c: string }[] = [];
    for (let day = 0; day < D; day++) {
      let left = H - (day < 3 ? 1 : 0);
      while (left > 0) {
        const h = Math.min(left, s.int(1, 3));
        queue.push({ h, day, name: '', c: '' });
        left -= h;
      }
    }
    queue.sort(() => s.random() - 0.5);
    queue.forEach((course, i) => {
      course.name = names[i % names.length];
      course.c = cs[i % cs.length];
    });
    s.goal = queue.length;
    const days = Array.from({ length: D }, () => [] as typeof queue);
    const full = (d: number) => days[d].reduce((sum, { h }) => sum + h, 0);
    let day = 2;
    let fall = 0;
    const col = (d: number) => 46 + d * 30;
    return {
      step({ hit, click, mouse }) {
        const [course] = queue;
        if (!course) return;
        if (fall) {
          if (++fall < 9) return;
          fall = 0;
          days[day].push(course);
          queue.shift();
          s.sound.dig();
          s.good(col(day) + 14, 120 - full(day) * 17);
          const [next] = queue;
          if (next && days.every((_, d) => full(d) + next.h > H)) {
            s.pop(PW / 2, 60, `no room for ${next.name}`, '#ff7a6a');
            s.end(false);
          }
          return;
        }
        day =
          (day + (hit.has('right') ? 1 : 0) - (hit.has('left') ? 1 : 0) + D) %
          D;
        if (click && mouse)
          day = clamp(Math.floor((mouse.x - 46) / 30), 0, D - 1);
        if (!(hit.has('go') || hit.has('down') || click)) return;
        if (full(day) + course.h > H) {
          s.sound.clink();
          s.pop(col(day) + 14, 30, 'full', CREAM);
        } else fall = 1;
      },
      bot() {
        if (!queue.length || fall || s.t % 6) return [];
        const to = queue[0].day;
        return day === to ? ['go'] : [to > day ? 'right' : 'left'];
      },
      draw(p) {
        p.rect(0, 0, PW, PH, '#3f5a48');
        const block = (
          x: number,
          y: number,
          { h, name, c }: (typeof queue)[number],
          w = 27
        ) => {
          p.box(x, y, w, h * 17 - 1, c, K, '#fff4dc', 'rgba(0,0,0,0.25)');
          p.text(name, x + w / 2, y + (h * 17) / 2 - 7, K, { align: 'center' });
        };
        ['M', 'T', 'W', 'T', 'F'].forEach((d, i) => {
          p.rect(
            col(i) - 1,
            32,
            29,
            H * 17 + 2,
            i === day ? '#4d6e58' : '#36503f'
          );
          p.text(d, col(i) + 14, 134 - 6, '#c8e0c8', { align: 'center' });
          let y = 128;
          for (const course of days[i])
            block(col(i), (y -= course.h * 17), course);
        });
        const [now, ...rest] = queue;
        if (now) {
          const to = 128 - (full(day) + now.h) * 17;
          const y =
            -now.h * 6 +
            (fall
              ? (fall / 9) ** 2 * (to + now.h * 6)
              : Math.sin(s.t / 14) * 1.5);
          if (full(day) + now.h <= H) {
            p.g.save();
            p.g.globalAlpha = 0.25;
            p.rect(col(day), to, 27, now.h * 17 - 1, '#ffffff');
            p.g.restore();
          }
          block(col(day), Math.max(y, 2 - now.h * 5), now);
        }
        p.text('next', 220, 2, '#c8e0c8', { align: 'center' });
        let y = 16;
        for (const course of rest.slice(0, 3)) {
          if (y + course.h * 17 > 136) break;
          block(206, y, course);
          y += course.h * 17 + 3;
        }
      },
    };
  },
};

/* Bronify: free throws. */
const ballArt = art(18, 18, 9, 9, (p) => {
  p.disc(9, 9, 9, K);
  p.disc(9, 9, 8, '#f07f2e');
  p.disc(7, 7, 4, '#ffa85a');
  p.rect(9, 1, 1, 16, '#7a3018');
  p.rect(1, 9, 16, 1, '#7a3018');
  for (const y of [4, 5, 12, 13]) {
    p.rect(3, y, 2, 1, '#7a3018');
    p.rect(13, y, 2, 1, '#7a3018');
  }
});
export const hoops: Rules = {
  title: 'Crunch time',
  how: ['Hold space for power, let go to shoot.'],
  goal: 6,
  lives: 4,
  start: (s) => {
    const G = 0.09;
    const [ux, uy] = [0.6, 0.8];
    const from = { x: 34, y: 104 };
    let hoop = { x: 180, y: 62 };
    let power = 0;
    let ball:
      | { x: number; y: number; vx: number; vy: number; in: boolean }
      | undefined;
    let net = 0;
    let fresh = false;
    const speed = (u: number) => 2.6 + u * 2.7;
    const need = () => {
      const [d, h] = [hoop.x - from.x, from.y - hoop.y];
      const v = Math.sqrt((G * d * d) / (2 * ux * ux * (d * (uy / ux) - h)));
      return (v - 2.6) / 2.7;
    };
    return {
      step({ held }) {
        if (net) net--;
        if (ball) {
          const above = ball.y < hoop.y;
          ball.vy += G;
          ball.x += ball.vx;
          ball.y += ball.vy;
          if (above && ball.y >= hoop.y && Math.abs(ball.x - hoop.x) < 13) {
            ball.in = true;
            net = 24;
            ball.vx *= 0.2;
            ball.x += (hoop.x - ball.x) * 0.6;
            s.sound.swing();
          } else if (
            !ball.in &&
            above &&
            ball.y > hoop.y - 2 &&
            Math.abs(Math.abs(ball.x - hoop.x) - 15) < 2
          ) {
            ball.vy *= -0.5;
            s.sound.clink();
          }
          // The board behind the rim.
          if (
            !ball.in &&
            ball.vx > 0 &&
            Math.abs(ball.x - hoop.x - 20) < 4 &&
            ball.y > hoop.y - 34 &&
            ball.y < hoop.y + 4
          ) {
            ball.vx *= -0.55;
            s.sound.bounce();
          }
          if (ball.y < 118 && ball.x < PW + 20 && ball.x > -20) return;
          const scored = ball.in;
          ball = undefined;
          power = 0;
          if (scored)
            s.good(hoop.x, hoop.y, s.pick(['swish', 'yes', 'bank it']));
          else s.bad(hoop.x, hoop.y, 'off');
          if (scored) {
            // Far enough away for the ball to come down into it.
            const y = s.int(44, 78);
            hoop = { x: s.int(38 + (from.y - y) * 2, 200), y };
          }
          return;
        }
        if (!held.has('go')) fresh = true;
        if (held.has('go') && fresh) power += 0.009;
        else if (power) {
          const v = speed(power > 1 ? 2 - power : power);
          ball = { ...from, vx: v * ux, vy: -v * uy - G / 2, in: false };
          fresh = false;
          s.sound.bounce();
        }
        if (power > 2) power = 0.01;
      },
      bot: () => (!ball && fresh && power < need() - 0.004 ? ['go'] : []),
      draw(p) {
        p.rect(0, 0, PW, PH, '#34183c');
        for (let y = 0; y < 4; y++)
          for (let i = 0; i < 26; i++)
            p.disc(
              i * 10 + (y % 2) * 5,
              34 + y * 14 + Math.sin(s.t / 9 + i * 2 + y) * (net ? 3 : 1),
              4,
              ['#4a2552', '#532a5a', '#432048'][(i + y) % 3]
            );
        p.rect(0, 112, PW, 28, '#b8703c');
        for (let i = 0; i < 9; i++) p.rect(i * 30 - 6, 112, 1, 28, '#94562c');
        p.rect(0, 112, PW, 2, '#e0a060');
        const { x, y } = hoop;
        p.rect(x + 26, y - 10, 6, 124 - y, '#5a5468');
        p.box(x + 18, y - 34, 6, 40, CREAM, K);
        p.rect(x + 11, y, 8, 3, '#c83a34');
        const u = power > 1 ? 2 - power : power;
        if (power && !ball) {
          // The first half of the way.
          const v = speed(u);
          for (let i = 1; i < 11; i++) {
            const t = i * 3;
            p.rect(
              from.x + v * ux * t - 1,
              from.y - v * uy * t + (G * t * t) / 2 - 1,
              2,
              2,
              '#ffe08a'
            );
          }
        }
        const at = ball ?? { ...from, y: from.y - u * 4 };
        // Who throws it.
        p.box(from.x - 22, 84, 13, 20, '#8a2a9c', K, '#c060d0');
        p.disc(from.x - 15, 77, 7, K);
        p.disc(from.x - 15, 77, 6, '#8a5638');
        p.rect(from.x - 21, 71, 13, 3, '#ffc93d');
        p.rect(from.x - 21, 104, 5, 10, '#3a2a4a');
        p.rect(from.x - 13, 104, 5, 10, '#3a2a4a');
        p.line(from.x - 12, 90, from.x - 5, ball ? 78 : 98, '#8a5638', 3);
        p.ellipse(x, y, 13, 3, '#8f2a20');
        ballArt(p, at.x, at.y, s.t * 0.12 * (ball ? 1 : 0));
        for (let i = -3; i < 4; i++)
          p.line(
            x + i * 4,
            y + 2,
            x + i * 2.6 + Math.sin(net + i) * (net / 12),
            y + 16,
            '#f0e6dc'
          );
        for (let i = 0; i < 2; i++)
          p.rect(x - 10 + i * 2, y + 6 + i * 5, 20 - i * 4, 1, '#c8bcc8');
        p.box(x - 14, y + 1, 28, 3, '#f0503c', K, '#ff9a70');
        p.box(8, 20, 9, 84, '#241320', K);
        p.rect(9, 103 - u * 82, 7, u * 82, u > 0.8 ? '#ff6a5c' : '#ffc93d');
      },
    };
  },
};

/* Owl: smash the code that does nothing. */
export const dead: Rules = {
  title: 'Dead code',
  how: ['Smash code that does nothing,', 'let the rest through. space smashes'],
  goal: 12,
  lives: 3,
  start: (s) => {
    const nothing = ['x + 0', 'x * 1', 'if false', 'x = x', 'x - 0', 'nop'];
    const useful = [
      'x + 1',
      'x * 2',
      'if x',
      'x = y',
      'x - y',
      'return x',
      'call f',
    ];
    let items: { x: number; text: string; dead: boolean; flat: number }[] = [];
    let press = 0;
    let row = 0;
    const speed = () => 1.05 + s.score * 0.07;
    const FALL = 7;
    return {
      step({ hit, click }) {
        const last = Math.max(0, ...items.map(({ x }) => x));
        if (!items.length || last < PW + 4) {
          let isDead = s.random() < 0.5;
          if (row > 2) isDead = !items[items.length - 1]?.dead;
          row = isDead === items[items.length - 1]?.dead ? row + 1 : 0;
          items.push({
            x: last < 10 ? PW + 30 : last + 72,
            text: s.pick(isDead ? nothing : useful),
            dead: isDead,
            flat: 0,
          });
        }
        for (const item of items) {
          const was = item.x;
          item.x -= speed();
          if (item.flat) item.flat++;
          if (was >= 66 && item.x < 66 && !item.flat) {
            if (item.dead) s.bad(66, 60, 'that did nothing');
            else s.sound.clink();
          }
        }
        items = items.filter(({ x }) => x > -50);
        if (press) {
          press++;
          if (press === FALL) {
            const under = items.find(
              (i) => !i.flat && Math.abs(i.x - 120) < 27
            );
            s.sound.dig();
            if (under) {
              under.flat = 1;
              if (under.dead) s.good(120, 56);
              else s.bad(120, 56, 'needed that');
            }
          }
          if (press > 24) press = 0;
        } else if (hit.has('go') || hit.has('down') || click) press = 1;
      },
      bot: () =>
        !press &&
        items.some(
          (i) => i.dead && !i.flat && Math.abs(i.x - speed() * FALL - 120) < 8
        )
          ? ['go']
          : [],
      draw(p) {
        p.rect(0, 0, PW, PH, '#2a1c34');
        for (let i = 0; i < 6; i++) p.rect(i * 44, 0, 2, PH, '#33223f');
        p.box(0, 96, PW, 10, '#3a3248', K, '#8d93a6');
        for (let i = 0; i < 14; i++)
          p.rect(
            PW + 10 - ((s.t * speed() + i * 20) % 270),
            100,
            8,
            2,
            '#8d93a6'
          );
        for (const x of [16, 112, 212]) p.box(x, 106, 10, 34, '#241d33', K);
        for (const { x, text, flat, dead: nothingThere } of items) {
          if (flat) {
            p.box(x - 32, 91, 64, 5, nothingThere ? '#8fe06a' : '#ff7a6a', K);
            continue;
          }
          p.box(x - 27, 72, 54, 24, '#5a3448', K, '#a06a72', '#3a1f33');
          p.text(text, x, 77, '#ffe9c4', { align: 'center' });
        }
        const deep = press
          ? press < FALL
            ? (press / FALL) ** 2
            : 1 - ease((press - FALL - 3) / 14)
          : 0;
        const y = 14 + deep * 42;
        p.rect(112, -10, 5, y + 10, '#8d93a6');
        p.rect(123, -10, 5, y + 10, '#8d93a6');
        p.box(88, y, 64, 20 + deep * 2, '#d98a1f', K, '#ffe08a', '#8a4a10');
        p.text('-O2', 120, y + 3, K, { align: 'center' });
        for (let i = 0; i < 8; i++) p.rect(90 + i * 8, y + 18, 4, 4, '#8a4a10');
        // An owl looks on.
        for (const x of [24, 44]) {
          p.disc(x, 30, 10, K);
          p.disc(x, 30, 9, '#f0d8b0');
          p.disc(x + (press ? 2 : 0), 30, 4, K);
          p.rect(x - 2, 27, 2, 2, '#ffffff');
        }
        p.poly(
          [
            [30, 36],
            [38, 36],
            [34, 43],
          ],
          '#ffc93d'
        );
      },
    };
  },
};

/* wary: three schemas, one stream of values. */
export const sorter: Rules = {
  title: 'Strictly typed',
  how: ['Send each value to its type.', '← string   ↓ number   → boolean'],
  goal: 15,
  lives: 3,
  start: (s) => {
    const values: [string, number][] = [
      ['"hi"', 0],
      ['"42"', 0],
      ['"true"', 0],
      ['""', 0],
      ['"null"', 0],
      ['42', 1],
      ['-1', 1],
      ['3.14', 1],
      ['1e6', 1],
      ['0', 1],
      ['NaN', 1],
      ['true', 2],
      ['false', 2],
    ];
    const keys: Key[] = ['left', 'down', 'right'];
    const make = () => {
      const type = s.int(0, 2);
      const [text] = s.pick(values.filter(([, t]) => t === type));
      return { text, type, to: -1, t: 0 };
    };
    let queue = Array.from({ length: 4 }, make);
    let out: typeof queue = [];
    let fuse = 0;
    const limit = () => 150 - s.score * 5;
    return {
      step({ hit, click, mouse }) {
        for (const o of out) o.t++;
        out = out.filter(({ t }) => t < 20);
        let to = keys.findIndex((key) => hit.has(key));
        if (click && mouse) to = clamp(Math.floor(mouse.x / 80), 0, 2);
        const late = ++fuse > limit();
        if (to < 0 && !late) return;
        const [now] = queue;
        queue = [...queue.slice(1), make()];
        fuse = 0;
        if (late) return s.bad(PW / 2, 60, 'too slow');
        now.to = to;
        out.push(now);
        if (to === now.type) s.good(40 + to * 80, 92);
        else s.bad(40 + to * 80, 92, ['string', 'number', 'boolean'][now.type]);
      },
      bot: () => (fuse > 16 ? [keys[queue[0].type]] : []),
      draw(p) {
        p.rect(0, 0, PW, PH, '#23262c');
        for (let i = 0; i < 12; i++)
          for (let k = 0; k < 2; k++)
            p.poly(
              [
                [i * 22, 132 * k],
                [i * 22 + 11, 132 * k],
                [i * 22 + 3, 132 * k + 8],
                [i * 22 - 8, 132 * k + 8],
              ],
              '#f0c030'
            );
        const slip = (x: number, y: number, text: string, big: boolean) => {
          const w = Math.max(30, p.width(text) + 14);
          paper(p, x - w / 2, y - 9, w, 18);
          p.text(text, x, y - 7, big ? '#2a2632' : '#8a8290', {
            align: 'center',
          });
        };
        queue.slice(1).forEach(({ text }, i) => {
          p.g.save();
          p.g.globalAlpha = 0.8 - i * 0.22;
          slip(
            120,
            44 - (i + 1) * 0 + (i + 1) * -14 + Math.max(0, 8 - fuse),
            text,
            false
          );
          p.g.restore();
        });
        slip(120, 56, queue[0].text, true);
        bar(p, 1 - fuse / limit(), 70, 90, 60);
        ['string', 'number', 'boolean'].forEach((name, i) => {
          const c = ['#ff9a6a', '#6ac8ff', '#8fe06a'][i];
          const hot = out.some(({ to, t }) => to === i && t > 10);
          p.box(
            8 + i * 78,
            98 + (hot ? 2 : 0),
            68,
            32,
            '#3a3e48',
            K,
            c,
            '#1c1e24'
          );
          p.rect(16 + i * 78, 103, 52, 5, K);
          p.text(name, 42 + i * 78, 110, c, { align: 'center' });
          p.text('←↓→'[i], 42 + i * 78, 84, c, { align: 'center' });
        });
        for (const { text, to, t } of out) {
          const u = ease(t / 14);
          if (u < 1)
            slip(120 + (to * 78 + 42 - 120) * u, 56 + 46 * u * u, text, true);
        }
      },
    };
  },
};

/* splat: hit the spots that are still wrong. */
export const cannon: Rules = {
  title: 'Paint it',
  how: ['Hit every ring with paint.', '↑ ↓ aims, space fires'],
  goal: 8,
  lives: 6,
  start: (s) => {
    const [V, G] = [4.6, 0.075];
    const from = { x: 24, y: 112 };
    const cs = ['#d0608a', '#5a9ac8', '#e0a848', '#7ab87a', '#9a78c0'];
    let angle = 0.7;
    const spots: { x: number; y: number; r: number; c: string }[] = [];
    let blob:
      | { x: number; y: number; vx: number; vy: number; c: string }
      | undefined;
    const place = () => {
      const last = target;
      target = { x: s.int(110, 214), y: s.int(26, 104), c: s.pick(cs) };
      if (last && Math.hypot(last.x - target.x, last.y - target.y) < 30)
        target.x = 324 - target.x;
    };
    let target: { x: number; y: number; c: string } | undefined;
    place();
    const goal = () => target as { x: number; y: number; c: string };
    const muzzle = (a: number) => ({
      x: from.x + Math.cos(a) * 22,
      y: from.y - Math.sin(a) * 22,
    });
    const off = (a: number) => {
      const m = muzzle(a);
      const t = (goal().x - m.x) / (Math.cos(a) * V);
      return m.y - Math.sin(a) * V * t + (G * t * t) / 2 - goal().y;
    };
    const fire = () => {
      blob = {
        ...muzzle(angle),
        vx: Math.cos(angle) * V,
        vy: -Math.sin(angle) * V,
        c: goal().c,
      };
      s.sound.bounce();
    };
    let aimed = 0.7;
    const plan = () => {
      aimed = 0.1;
      for (let a = 0.02; a < 1.15; a += 0.005)
        if (Math.abs(off(a)) < Math.abs(off(aimed))) aimed = a;
    };
    plan();
    return {
      step({ held, hit, click, mouse }) {
        angle = clamp(
          angle + (held.has('up') ? 0.017 : 0) - (held.has('down') ? 0.017 : 0),
          0,
          1.25
        );
        if (mouse && click && !blob) {
          // Points at the spot, with the drop worked in.
          let best = 0;
          for (let a = 0; a < 1.25; a += 0.01) {
            const m = muzzle(a);
            const t = (mouse.x - m.x) / (Math.cos(a) * V);
            const miss = (b: number) => Math.abs(b);
            const y = m.y - Math.sin(a) * V * t + (G * t * t) / 2;
            const mb = muzzle(best);
            const tb = (mouse.x - mb.x) / (Math.cos(best) * V);
            const yb = mb.y - Math.sin(best) * V * tb + (G * tb * tb) / 2;
            if (miss(y - mouse.y) < miss(yb - mouse.y)) best = a;
          }
          angle = best;
          fire();
        } else if (hit.has('go') && !blob) fire();
        if (!blob) return;
        blob.vy += G;
        blob.x += blob.vx;
        blob.y += blob.vy;
        const { x, y } = goal();
        if (Math.hypot(blob.x - x, blob.y - y) < 14) {
          spots.push({ x, y, r: s.int(13, 19), c: blob.c });
          blob = undefined;
          s.good(x, y);
          place();
          plan();
        } else if (blob.x > PW + 8 || blob.y > 126) {
          spots.push({ x: Math.min(222, blob.x), y: 126, r: 7, c: blob.c });
          blob = undefined;
          s.bad(120, 60, 'rolled back');
        }
      },
      bot() {
        if (blob) return [];
        if (Math.abs(angle - aimed) < 0.012) return ['go'];
        return [angle < aimed ? 'up' : 'down'];
      },
      draw(p) {
        p.rect(0, 0, PW, PH, '#e8dcc0');
        p.rect(0, 126, PW, 14, '#b89a70');
        p.box(94, 8, 138, 114, '#f8f0dc', '#8a5a34', '#ffffff');
        for (const { x, y, r, c } of spots) {
          p.ellipse(x, y, r, r * 0.8, c);
          for (let i = 0; i < 5; i++)
            p.disc(
              x + Math.cos(i * 1.7 + x) * r * 1.15,
              y + Math.sin(i * 1.7 + x) * r,
              2,
              c
            );
        }
        const { x, y, c } = goal();
        const pulse = 11 + Math.sin(s.t / 8) * 1.5;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU + s.t / 60;
          p.rect(
            x + Math.cos(a) * pulse - 1,
            y + Math.sin(a) * pulse - 1,
            3,
            3,
            c
          );
        }
        p.disc(x, y, 2, c);
        if (!blob) {
          const m = muzzle(angle);
          for (let t = 4; t < 22; t += 4)
            p.rect(
              m.x + Math.cos(angle) * V * t - 1,
              m.y - Math.sin(angle) * V * t + (G * t * t) / 2 - 1,
              2,
              2,
              '#8a6a7a'
            );
        }
        p.g.save();
        p.g.translate(from.x, from.y);
        p.g.rotate(-angle);
        p.box(-6, -7, 30, 14, '#5a9ac8', K, '#a8dcf8', '#34648c');
        p.box(20, -9, 6, 18, '#34648c', K, '#7ab4d8');
        p.g.restore();
        p.disc(from.x, from.y, 9, K);
        p.disc(from.x, from.y, 8, '#4a86b4');
        p.disc(from.x - 2, from.y - 3, 3, '#a8dcf8');
        p.box(from.x - 14, 118, 28, 10, '#7a5634', K, '#c08a50');
        if (blob) {
          p.disc(blob.x, blob.y, 6, K);
          p.disc(blob.x, blob.y, 5, blob.c);
          p.rect(blob.x - 2, blob.y - 3, 2, 2, '#ffffff');
        }
      },
    };
  },
};

/* grill: remember what was on the plate. */
const toppings: [string, (p: Pen, x: number, y: number) => void][] = [
  [
    'tomato',
    (p, x, y) => {
      p.disc(x, y, 6, '#a02c20');
      p.disc(x, y, 5, '#e0503c');
      p.rect(x - 2, y - 2, 2, 2, '#ffb0a0');
      p.rect(x + 1, y + 1, 2, 2, '#ffb0a0');
    },
  ],
  [
    'basil',
    (p, x, y) => {
      p.ellipse(x - 2, y, 5, 3, '#2f7a2c');
      p.ellipse(x + 3, y + 1, 4, 3, '#4fa83e');
      p.rect(x - 5, y, 10, 1, '#8fe06a');
    },
  ],
  [
    'cheese',
    (p, x, y) => {
      p.poly(
        [
          [x - 7, y + 4],
          [x + 7, y + 4],
          [x + 3, y - 5],
        ],
        '#ffd35c'
      );
      p.rect(x, y, 2, 2, '#d8a020');
      p.rect(x + 3, y + 2, 2, 1, '#d8a020');
    },
  ],
  [
    'egg',
    (p, x, y) => {
      p.ellipse(x, y, 7, 5, '#ffffff');
      p.disc(x + 1, y, 3, '#ffb030');
    },
  ],
  [
    'olive',
    (p, x, y) => {
      p.disc(x, y, 5, '#3a3a52');
      p.disc(x, y, 2, '#e0503c');
    },
  ],
  [
    'shrimp',
    (p, x, y) => {
      p.disc(x, y, 6, '#ff9a7a');
      p.disc(x + 1, y + 2, 3, '#e0a050');
      p.rect(x - 5, y - 2, 3, 1, '#ffd0c0');
      p.rect(x - 2, y - 5, 1, 3, '#ffd0c0');
    },
  ],
  [
    'pepper',
    (p, x, y) => {
      p.disc(x, y, 6, '#4fa83e');
      p.disc(x, y, 3, '#e0a050');
    },
  ],
  [
    'bacon',
    (p, x, y) => {
      for (let i = 0; i < 5; i++)
        p.rect(
          x - 7 + i * 3,
          y - 2 + (i % 2) * 2,
          3,
          4,
          i % 2 ? '#ffb0a0' : '#c83a34'
        );
    },
  ],
];
export const plate: Rules = {
  title: 'What was in it?',
  how: ['Look at the pizza, then pick', 'the three things on it.'],
  goal: 12,
  lives: 3,
  start: (s) => {
    let on: number[] = [];
    let found: number[] = [];
    let wrong: number[] = [];
    let show = 0;
    let at = 0;
    const next = () => {
      on = toppings
        .map((_, i) => i)
        .sort(() => s.random() - 0.5)
        .slice(0, 3);
      found = [];
      wrong = [];
      show = 0;
    };
    next();
    const time = () => 110 - s.score * 4;
    const cell = (i: number) => ({
      x: 104 + (i % 2) * 66,
      y: 8 + Math.floor(i / 2) * 31,
    });
    const choose = () => {
      if (found.includes(at) || wrong.includes(at)) return;
      const { x, y } = cell(at);
      if (on.includes(at)) {
        found.push(at);
        s.good(x + 30, y + 10);
        if (found.length === 3) show = -30;
      } else {
        wrong.push(at);
        s.bad(x + 30, y + 10);
      }
    };
    return {
      step({ hit, click, mouse }) {
        show++;
        if (found.length === 3) {
          if (show >= 0) next();
          return;
        }
        if (show < time()) return;
        if (show === time()) s.sound.clink();
        if (hit.has('left') || hit.has('right')) at ^= 1;
        if (hit.has('down')) at = (at + 2) % 8;
        if (hit.has('up')) at = (at + 6) % 8;
        if (click && mouse) {
          const i = toppings.findIndex((_, k) => {
            const { x, y } = cell(k);
            return (
              mouse.x >= x &&
              mouse.x < x + 62 &&
              mouse.y >= y &&
              mouse.y < y + 28
            );
          });
          if (i < 0) return;
          at = i;
          choose();
        } else if (hit.has('go')) choose();
      },
      bot() {
        if (found.length === 3 || show < time() || s.t % 6) return [];
        const to = on.find((i) => !found.includes(i)) as number;
        if (to === at) return ['go'];
        return [(to ^ at) & 1 ? 'right' : 'down'];
      },
      draw(p) {
        p.rect(0, 0, PW, PH, '#d8c0a0');
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 13; x++)
            if ((x + y) % 2) p.rect(x * 20, y * 18, 20, 18, '#ccb290');
        p.disc(50, 70, 46, K);
        p.disc(50, 70, 45, '#f8f0e4');
        p.disc(50, 70, 39, '#c8803c');
        p.disc(50, 70, 35, '#d84a30');
        p.disc(50, 70, 33, '#ffd670');
        const open = show < time() || found.length === 3;
        if (open)
          on.forEach((k, n) => {
            for (let i = 0; i < 4; i++) {
              const a = ((i * 3 + n) / 12) * TAU;
              const r = 12 + ((i + n) % 3) * 7;
              toppings[k][1](p, 50 + Math.cos(a) * r, 70 + Math.sin(a) * r);
            }
          });
        const lid = open
          ? found.length === 3
            ? 0
            : 1 - ease(show / 8)
          : ease((show - time()) / 10);
        if (lid > 0.02) {
          const y = 70 - (1 - lid) * 130;
          p.disc(50, y, 47, K);
          p.disc(50, y, 46, '#a8adb8');
          p.disc(42, y - 10, 30, '#c4c9d4');
          p.disc(34, y - 20, 10, '#f0f4ff');
          p.disc(50, y, 6, K);
          p.disc(50, y, 5, '#ffc93d');
        }
        toppings.forEach(([name, draw], i) => {
          const { x, y } = cell(i);
          const c = found.includes(i)
            ? '#8fe06a'
            : wrong.includes(i)
              ? '#ff9a8a'
              : CREAM;
          p.box(
            x,
            y,
            62,
            28,
            c,
            i === at && !open ? '#c83a34' : K,
            '#ffffff',
            '#c8b89a'
          );
          if (i === at && !open) p.box(x + 1, y + 1, 60, 26, c, '#c83a34');
          draw(p, x + 13, y + 14);
          p.text(name, x + 23, y + 8, '#3a2a2a');
        });
      },
    };
  },
};

/* axum-codec: stop the needle on the format that was asked for. */
export const dial: Rules = {
  title: 'Accept: anything',
  how: ['Stop the needle on the format', 'that was asked for. space stops it'],
  goal: 8,
  lives: 3,
  start: (s) => {
    const kinds = [
      ['json', '#ffc93d'],
      ['yaml', '#6ad08a'],
      ['toml', '#ff8a7a'],
      ['cbor', '#7ac0ff'],
      ['msgpack', '#c89aff'],
    ] as const;
    let angle = 0;
    let way = 1;
    let want = s.int(0, 4);
    let hold = 0;
    const speed = () => (0.042 + s.score * 0.0045) * way;
    const slot = (a: number) =>
      Math.floor(((((a / TAU) * 5 + 0.5) % 5) + 5) % 5);
    return {
      step({ hit, click }) {
        if (hold) {
          if (--hold) return;
          way = s.random() < 0.5 ? 1 : -1;
          want = (want + s.int(1, 4)) % 5;
          return;
        }
        angle += speed();
        if (!(hit.has('go') || click)) return;
        hold = 28;
        s.sound.clink();
        if (slot(angle) === want) s.good(120, 40, '200 OK');
        else s.bad(120, 40, '406');
      },
      bot: () =>
        !hold &&
        slot(angle + speed() * 3) === want &&
        slot(angle - speed() * 3) === want
          ? ['go']
          : [],
      draw(p) {
        p.rect(0, 0, PW, PH, '#26407a');
        for (let i = 0; i < 40; i++)
          p.rect(hash(i, 1) * PW, hash(i, 2) * PH, 2, 2, '#34559a');
        const [cx, cy, r] = [150, 72, 58];
        p.disc(cx, cy, r + 6, K);
        p.disc(cx, cy, r + 5, '#e0a040');
        p.disc(cx, cy, r + 1, K);
        for (let y = -r; y < r; y++) {
          const half = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2));
          let start = -half;
          let was = slot(Math.atan2(start, -y));
          for (let x = -half; x <= half; x++) {
            const n = x === half ? -1 : slot(Math.atan2(x, -y));
            if (n === was) continue;
            p.rect(
              cx + start,
              cy + y,
              x - start,
              1,
              was === want ? kinds[was][1] : was % 2 ? '#e8dcc0' : '#f4ecd8'
            );
            start = x;
            was = n;
          }
        }
        kinds.forEach(([name], i) => {
          const a = (i / 5) * TAU;
          p.text(
            name === 'msgpack' ? 'msg' : name,
            cx + Math.sin(a) * 39,
            cy - Math.cos(a) * 39 - 6,
            K,
            { align: 'center' }
          );
        });
        needle(p, cx, cy, angle);
        paper(p, 8, 42, 72, 46);
        p.rect(9, 43, 5, 44, kinds[want][1]);
        p.text('Accept:', 20, 46, '#8a7a8a');
        p.head(kinds[want][0], 20, 66, '#26407a');
      },
    };
  },
};
const needle = art(13, 64, 6.5, 53.5, (p) => {
  for (let y = 0; y < 60; y++) {
    const half = y < 10 ? Math.floor(y / 2) : 2;
    p.rect(6 - half - 1, y, half * 2 + 3, 1, K);
    if (y) p.rect(6 - half, y, half * 2 + 1, 1, '#e23d3d');
  }
  p.rect(5, 8, 1, 50, '#ff8a80');
  p.disc(6, 53, 6, K);
  p.disc(6, 53, 5, '#ffc93d');
  p.disc(5, 52, 2, '#fff0a8');
});

/* The music room: a tune, four lanes. */
export const names = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];
const freq = (note: string) =>
  440 *
  2 **
    ((names.indexOf(note.slice(0, -1)) + Number(note.slice(-1)) * 12 - 57) /
      12);
let lastSong = -1;
export const rhythm: Rules = {
  title: 'Jukebox hero',
  how: ['Hit the notes as they land.', '← ↓ ↑ → or tap the lanes'],
  goal: 30,
  lives: 0,
  start: (s) => {
    let pick = s.int(0, songs.length - 1);
    if (pick === lastSong) pick = (pick + 1) % songs.length;
    lastSong = pick;
    const song = songs[pick];
    const each = 3600 / song.speed;
    const LEAD = 110;
    const words = song.lead.split(' ');
    const lead: {
      at: number;
      pitch: number;
      lane: number;
      long: number;
      state: '' | 'hit' | 'miss';
    }[] = [];
    let beat = 0;
    let lane = 1;
    let before = 0;
    for (let i = 0; i < words.length; i += 2) {
      const long = Number(words[i + 1]);
      if (words[i] !== '-') {
        const pitch = freq(words[i]);
        // Follows the tune: up goes right, down goes left.
        const move = pitch > before ? 1 : pitch < before ? -1 : 0;
        if (before) lane = (lane + move + 4) % 4;
        before = pitch;
        // Only what falls on a beat has to be played.
        lead.push({
          at: LEAD + beat * each,
          pitch,
          lane: beat % 2 ? -1 : lane,
          long,
          state: '',
        });
      }
      beat += long;
    }
    const bass = song.bass.split(' ').map(freq);
    const finish = LEAD + beat * each + 40;
    const chart = lead.filter((n) => n.lane >= 0);
    s.goal = Math.ceil(chart.length * 0.6);
    let combo = 0;
    let best = 0;
    let tick = -1;
    const glow = [0, 0, 0, 0];
    const keys: Key[] = ['left', 'down', 'up', 'right'];
    const X = (n: number) => 68 + n * 28;
    const LINE = 116;
    const play = (n: (typeof lead)[number], loud: number) =>
      s.sound.pitch(n.pitch, (n.long * each) / 60 + 0.08, loud, 'square');
    return {
      step({ hit, click, mouse }) {
        glow.forEach((g, i) => (glow[i] = Math.max(0, g - 0.09)));
        const now = Math.floor((s.t - LEAD) / (each * 2));
        if (now !== tick && s.t >= LEAD && s.t < finish - 40) {
          tick = now;
          const note = bass[Math.floor(now / 2) % bass.length];
          s.sound.pitch(now % 2 ? note * 1.5 : note, 0.22, 0.3, 'triangle');
        }
        for (const note of lead) {
          if (note.state) continue;
          if (note.lane < 0 && s.t >= note.at) {
            note.state = 'hit';
            play(note, combo ? 0.16 : 0.05);
          } else if (s.t > note.at + 9) {
            note.state = 'miss';
            combo = 0;
          }
        }
        const lanes = keys.flatMap((key, i) => (hit.has(key) ? [i] : []));
        if (click && mouse)
          lanes.push(clamp(Math.floor((mouse.x - 54) / 28), 0, 3));
        for (const lane of lanes) {
          glow[lane] = 1;
          const note = chart.find(
            (n) => !n.state && n.lane === lane && Math.abs(n.at - s.t) <= 9
          );
          if (!note) {
            s.sound.clink();
            combo = 0;
            continue;
          }
          note.state = 'hit';
          play(note, 0.24);
          best = Math.max(best, ++combo);
          s.score++;
          const off = Math.abs(note.at - s.t);
          s.pop(
            X(lane),
            LINE - 8,
            off < 4 ? 'perfect' : 'good',
            off < 4 ? '#ffc93d' : '#8fe06a'
          );
        }
        if (s.t > finish) s.end(s.score >= s.goal);
      },
      bot: () =>
        chart
          .filter((n) => !n.state && Math.abs(n.at - s.t) < 1)
          .map((n) => keys[n.lane]),
      draw(p) {
        p.rect(0, 0, PW, PH, '#241038');
        const thump = 1 - ((s.t / (each * 2)) % 1);
        for (let i = 0; i < 12; i++) {
          const h =
            14 +
            Math.abs(Math.sin(i * 2.1 + tick * 0.9)) * 60 * (0.4 + thump * 0.6);
          for (const x of [i * 4.4, PW - 4 - i * 4.4])
            p.rect(x, PH - h, 3, h, i % 2 ? '#4a2068' : '#38184f');
        }
        const cs = ['#ff6a8a', '#ffc93d', '#6ac8ff', '#7ae08a'];
        for (let i = 0; i < 4; i++) {
          p.rect(X(i) - 13, 0, 26, PH, i % 2 ? '#1a0c2a' : '#1f1032');
          p.g.save();
          p.g.globalAlpha = glow[i] * 0.4;
          p.rect(X(i) - 13, 0, 26, LINE, cs[i]);
          p.g.restore();
        }
        p.rect(54, LINE - 1, 112, 2, 'rgba(255,255,255,0.35)');
        for (let i = 0; i < 4; i++) {
          p.disc(X(i), LINE, 11 + glow[i], K);
          p.disc(X(i), LINE, 10 + glow[i], '#3a2450');
          p.text('←↓↑→'[i], X(i), LINE - 7, cs[i], { align: 'center' });
        }
        for (const { at, lane: n, state } of chart) {
          const y = LINE - (at - s.t) * 1.35;
          if (state === 'hit' || y < -12 || y > PH + 12) continue;
          p.box(
            X(n) - 11,
            y - 5,
            22,
            10,
            state ? '#5a4a6a' : cs[n],
            K,
            '#ffffff',
            'rgba(0,0,0,0.3)'
          );
        }
        const title = song.title;
        const w = p.width(title);
        p.text(
          w < 60 ? title : `${title.split(' ').slice(-2).join(' ')}`,
          172,
          6,
          CREAM
        );
        p.text(song.by.split(' ')[0], 172, 18, '#a88ac8');
        p.head(String(combo), 200, 52, combo > 9 ? '#ffc93d' : CREAM, {
          align: 'center',
          scale: 2,
        });
        p.text('in a row', 200, 78, '#a88ac8', { align: 'center' });
        p.text(`best ${best}`, 200, 94, '#a88ac8', { align: 'center' });
        p.box(6, 8, 6, 124, '#1a0c2a', K);
        const u = clamp(s.t / finish, 0, 1);
        p.rect(7, 9 + 122 * (1 - u), 4, 122 * u, '#b08aff');
      },
    };
  },
};
