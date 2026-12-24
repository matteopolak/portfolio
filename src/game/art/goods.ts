/*
 * What the shop sells, drawn big for its own shelves. Each is painted once
 * with the pen, then given some thickness so that it can be turned around.
 */
import { K, modelled } from '../engine/parts.ts';
import type { Pen } from '../engine/pix.ts';
import type { Fixture } from '../world/types.ts';

const big: Partial<Record<Fixture, ReturnType<typeof modelled>>> = {
  boomerang: modelled(30, 27, (p) => {
    const arm = (to: number, size: number, dx: number, c: string, from = 0) =>
      p.line(15 + (to - 15) * from + dx, 6 + 16 * from, to + dx, 22, c, size);
    for (const to of [5, 25]) arm(to, 8, 0, '#a8481c');
    p.disc(15, 6, 5, '#a8481c');
    for (const to of [5, 25]) arm(to, 6, 0, '#f07f2e');
    p.disc(15, 6, 4, '#f07f2e');
    // Tape around it, then the tips.
    for (const to of [5, 25]) {
      const at = (v: number) => [15 + (to - 15) * v, 6 + 16 * v] as const;
      for (const [v, c] of [
        [0.42, '#fff4dc'],
        [0.56, '#fff4dc'],
      ] as const)
        p.rect(at(v)[0] - 3, at(v)[1], 6, 1, c);
      p.line(...at(0.76), ...at(1), '#2c7a98', 8);
      p.line(...at(0.78), ...at(1), '#7ad3e8', 6);
      p.rect(at(1)[0] - 3, at(1)[1] - 2, 2, 4, '#d8f8ff');
    }
    p.line(13, 3, 7, 13, '#ffc078', 2);
    p.rect(13, 2, 4, 1, '#ffe0b0');
    p.line(18, 8, 21, 13, '#ffb060');
  }),
  heart: modelled(28, 26, (p) => {
    for (let y = 0; y < 26; y++)
      for (let x = 0; x < 28; x++) {
        const [a, b] = [(x - 13.5) / 11.6, (14.5 - y) / 10.8];
        const at = (k: number) =>
          ((a * k) ** 2 + (b * k) ** 2 - 1) ** 3 - (a * k) ** 2 * (b * k) ** 3;
        if (at(1) > 0) continue;
        const lit = b - a * 0.8;
        const edge = at(1.14) > 0;
        p.rect(
          x,
          y,
          1,
          1,
          edge
            ? lit > 0.5
              ? '#ff8a7a'
              : lit < -0.4
                ? '#8a1c3a'
                : '#b82a44'
            : lit > 1.05
              ? '#ff7a70'
              : lit > -0.45
                ? '#e23d3d'
                : '#c02c40'
        );
      }
    p.ellipse(8, 8, 3, 2.6, '#ffb8ac');
    p.rect(6, 6, 3, 2, '#ffffff');
    p.rect(5, 8, 1, 2, '#ffffff');
  }),
  lamp: modelled(22, 28, (p) => {
    p.cable(4, 9, 18, 9, -8, '#5a6078', 2);
    p.poly(
      [
        [8, 4],
        [14, 4],
        [19, 10],
        [3, 10],
      ],
      '#8d93a6'
    );
    p.rect(8, 4, 5, 1, '#e8ecf4');
    p.rect(3, 9, 16, 2, '#5a6078');
    p.rect(4, 11, 14, 12, '#d98a1f');
    p.rect(5, 11, 12, 12, '#ffc93d');
    p.ellipse(11, 17, 5, 6, '#ffe58a');
    p.ellipse(11, 18, 3, 4, '#fffbe0');
    p.ellipse(11, 20, 2, 2, '#f07f2e');
    for (const x of [4, 17]) p.rect(x, 11, 1, 12, '#5a6078');
    p.rect(6, 12, 1, 8, '#ffffff');
    p.rect(4, 16, 14, 1, '#8d93a6');
    p.rect(2, 23, 18, 2, '#8d93a6');
    p.rect(2, 23, 18, 1, '#e8ecf4');
    p.rect(3, 25, 16, 2, '#5a6078');
  }),
  blaster: modelled(31, 22, (p) => {
    // Grip and trigger first, the body goes over them.
    p.poly(
      [
        [5, 11],
        [13, 11],
        [10, 22],
        [2, 22],
      ],
      '#5c3823'
    );
    p.poly(
      [
        [6, 11],
        [11, 11],
        [8, 21],
        [3, 21],
      ],
      '#8a5a34'
    );
    for (const y of [14, 17]) p.rect(5, y, 5, 1, '#5c3823');
    p.line(13, 17, 18, 17, '#5a6078');
    p.rect(18, 13, 1, 5, '#5a6078');
    p.rect(14, 13, 2, 3, '#e23d3d');
    p.round(1, 4, 22, 10, 3, '#5a6078');
    p.round(1, 4, 21, 8, 3, '#a8b0c0');
    p.rect(4, 4, 16, 1, '#f2f4fa');
    p.rect(3, 5, 1, 5, '#e8ecf4');
    // What is loaded glows through a window.
    p.round(7, 6, 11, 5, 1, K);
    p.rect(8, 7, 9, 3, '#2e9a5c');
    p.rect(8, 7, 6, 2, '#8fffb0');
    p.rect(5, 1, 6, 3, '#5a6078');
    p.rect(6, 1, 4, 1, '#d7dbe6');
    p.rect(23, 6, 4, 6, '#5a6078');
    p.rect(23, 6, 4, 2, '#d7dbe6');
    p.round(26, 3, 4, 12, 1, '#2c7a98');
    p.rect(26, 4, 3, 9, '#7ad3e8');
    p.rect(27, 5, 1, 5, '#e8fcff');
  }),
  drill: modelled(31, 26, (p) => {
    p.poly(
      [
        [6, 12],
        [14, 12],
        [12, 21],
        [4, 21],
      ],
      '#3a3546'
    );
    p.rect(7, 14, 1, 6, '#6a6480');
    p.rect(13, 14, 2, 3, '#e23d3d');
    p.round(1, 20, 14, 6, 1, '#2a2634');
    p.rect(2, 21, 12, 1, '#6a6480');
    p.rect(3, 23, 5, 1, '#8fe08a');
    p.round(1, 3, 17, 11, 4, '#a86a14');
    p.round(1, 3, 16, 9, 4, '#ffc93d');
    p.rect(5, 3, 9, 1, '#fff4b0');
    p.rect(3, 6, 1, 4, '#fff0a0');
    for (let i = 0; i < 3; i++) p.rect(5 + i * 3, 6, 1, 5, '#8a5414');
    p.rect(17, 4, 3, 9, '#5a6078');
    p.rect(17, 4, 2, 4, '#d7dbe6');
    // The bit: a cone with a groove that winds along it.
    for (let i = 0; i < 11; i++) {
      const half = 6 - i * 0.55;
      for (let y = Math.round(-half); y < half; y++) {
        const groove = (i * 2 + y + 20) % 6 < 2;
        p.rect(
          20 + i,
          8 + y,
          1,
          1,
          groove ? '#5a6078' : y < -half * 0.3 ? '#ffffff' : '#b0b8c8'
        );
      }
    }
  }),
  paint: modelled(28, 28, (p) => {
    p.line(22, 6, 26, 6, '#8d93a6', 2);
    p.line(26, 6, 26, 14, '#8d93a6', 2);
    p.line(26, 14, 13, 14, '#8d93a6', 2);
    p.rect(12, 13, 2, 6, '#8d93a6');
    p.rect(14, 13, 12, 1, '#e8ecf4');
    // A roller, wet with paint that runs.
    p.round(1, 1, 22, 10, 2, '#24458f');
    p.rect(2, 1, 20, 8, '#3f7ae0');
    p.rect(3, 2, 18, 2, '#8ab8ff');
    p.rect(4, 2, 7, 1, '#ffffff');
    p.rect(1, 2, 2, 8, '#d7dbe6');
    p.rect(21, 2, 2, 8, '#8d93a6');
    for (const [x, long] of [
      [5, 5],
      [9, 3],
      [16, 6],
    ]) {
      p.rect(x, 9, 2, long, '#3f7ae0');
      p.rect(x, 9, 1, long - 1, '#8ab8ff');
    }
    p.round(9, 17, 8, 11, 2, '#7a2038');
    p.round(9, 17, 6, 10, 2, '#d84a52');
    p.rect(10, 18, 1, 7, '#ff9a94');
    p.rect(9, 20, 8, 1, '#7a2038');
  }),
  bombs: modelled(28, 28, (p) => {
    p.disc(12, 17, 10.4, '#17131f');
    p.disc(12, 17, 10, '#2c2838');
    p.disc(11, 16, 8, '#443e56');
    p.disc(10, 15, 5.4, '#5c5672');
    p.ellipse(8, 13, 2.4, 2, '#c8c4dc');
    p.rect(7, 12, 2, 1, '#ffffff');
    // Lit from below by what it stands on.
    p.cable(6, 24, 18, 24, 2, '#6a6480');
    p.round(8, 4, 8, 5, 1, '#5a6078');
    p.rect(9, 4, 6, 2, '#d7dbe6');
    p.cable(12, 4, 22, 6, -5, '#8a5a34', 2);
    p.cable(12, 3, 22, 5, -5, '#dcae74');
    for (const [dx, dy] of [
      [0, -4],
      [4, 0],
      [0, 4],
      [-3, -3],
      [3, -3],
      [3, 3],
    ])
      p.line(23, 6, 23 + dx, 6 + dy, '#f07f2e');
    p.disc(23, 6, 2.4, '#ffc93d');
    p.rect(22, 5, 2, 2, '#ffffff');
  }),
};

/** A ware with its middle at (x, y), turned by `turn`. */
export const drawWare = (
  p: Pen,
  item: Fixture,
  x: number,
  y: number,
  turn: number
) => big[item]?.(p, x, y, turn);
