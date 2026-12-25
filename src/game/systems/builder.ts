/* Furnishes a new world: machines, signs, shrines, creatures and friends. */
import { makePlatforms } from '../world/platforms.ts';
import { PH, PW, Match } from '../games/play.ts';
import { Ahead } from '../engine/ahead.ts';
import { rockOf } from '../world/textures.ts';
import { NEAR } from '../cast/actors.ts';
import { extras, loadExtras } from '../games/extras.ts';
import { Ride } from '../cast/escape.ts';
import { wayBack, gates } from '../world/lairs.ts';
import { makePet, petHomes, petKinds } from '../cast/pets.ts';
import { makeFoe } from '../cast/foes.ts';
import {
  at,
  isSolid,
  isRoom,
  lairs,
  MAP_H,
  MAP_W,
  placeAt,
  strata,
  Tile,
  type HallKind,
  type Lair,
  type Place,
} from '../world/generate.ts';
import { context, makeCanvas, Pen, T } from '../engine/pix.ts';
import { drawMachine } from '../machines/machinery.ts';
import { logos } from '../art/logos.ts';
import { paintSign } from '../art/signs.ts';
import { camp } from '../art/surface.ts';
import { fossils, type Machine, type Wall } from '../state.ts';
import { wayOut, drawExhibit, exhibits, hallOf } from '../machines/halls.ts';
import type { Fixture, Region } from '../world/types.ts';
import { isLair, GROUND } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

/** Where the board starts in the picture of a sign, below its hooks. */
const boardTop = {
  wood: 9,
  screen: 8,
  neon: 6,
  paper: 2,
  stone: 4,
  stencil: 8,
};
/** The row of rooms from which on creatures are dangerous. */
const DANGER = 4;
/** Where else a sign could go, the closest first. */
const NEARBY = Array.from({ length: 89 * 81 }, (_, i) => {
  const dx = (i % 81) * 4 - 160;
  const dy = Math.floor(i / 81) * 2 - 48;
  return [dx, dy, Math.abs(dx) * 1.2 + Math.abs(dy)] as const;
}).sort((a, b) => a[2] - b[2]);

export class Builder extends System {
  readonly chores = new Ahead();
  walls: Wall[] = [];

  build() {
    const { world } = this.cave;
    this.cave.brink =
      Math.min(
        ...world.places
          .filter(({ id }) => strata.slice(DANGER).flat().includes(id))
          .map(({ y }) => y)
      ) * T;
    // What he cannot see yet, nor get to in the next seconds, can wait.
    const later = (x: number, y: number, run: () => void) =>
      Math.hypot(x - this.me.x, y - this.me.y) < NEAR
        ? run()
        : this.chores.need(x, y, run);
    const pedestals = new Map<string, { x: number; y: number }[]>();
    for (const thing of world.things) {
      const region = this.cave.region(thing.region);
      const x = thing.x * T + T / 2;
      const y = (thing.y + 1) * T;
      if (
        thing.kind === 'walk' ||
        thing.kind === 'fly' ||
        thing.kind === 'hop'
      ) {
        const kind = region[thing.kind]
          ? thing.kind
          : (['walk', 'hop', 'fly'] as const).find((k) => region[k]);
        const look = kind && region[kind];
        if (kind && look)
          this.combat.foes.push(makeFoe(kind, look, x, y, y > this.cave.brink));
      } else if (thing.kind === 'pedestal') {
        const list = pedestals.get(region.id) ?? [];
        list.push({ x, y });
        pedestals.set(region.id, list);
      } else if (thing.kind === 'sign') {
        const sign = region.signs[1];
        if (sign) later(x, y, () => this.hang(sign, region, x, y - 22, true));
      } else if (
        thing.kind === 'commit' ||
        thing.kind === 'chest' ||
        thing.kind === 'lamp'
      )
        this.hands.props.push({
          kind: thing.kind,
          x,
          y,
          region,
          done: false,
        });
    }
    world.places.forEach((place, n) => {
      if (!isRoom(place)) return;
      const region = this.cave.region(place.id);
      const x = place.machine * T;
      const y = place.floor * T;
      this.hands.machines.push({
        place,
        region,
        x,
        y,
        since: 1e6,
        count: region.id === 'core' && this.save.merged ? 1 : 0,
        cooldown: 0,
        // On the side of the room's other half, past anything on show.
        pad: x + place.wide * 144,
      });
      const [sign] = region.signs;
      if (sign)
        later(x, y, () =>
          this.hang(sign, region, x, (place.floor - 12) * T + 22)
        );
      const spots = pedestals.get(region.id) ?? [];
      const things = [
        ...(region.item
          ? [{ kind: 'item' as const, what: region.item as string }]
          : []),
        ...(region.trophy
          ? [{ kind: 'trophy' as const, what: region.trophy }]
          : []),
      ];
      if (things.length > spots.length) spots.push({ x: x + 118, y });
      if (things.length > spots.length) spots.push({ x: x - 122, y });
      spots.forEach((spot, i) => {
        const { kind, what } = things[i] ?? {
          kind: 'fossil' as const,
          what: fossils[n % fossils.length],
        };
        const done =
          kind === 'item'
            ? this.save.items.includes(what as Fixture)
            : kind === 'trophy' && this.save.trophies.includes(what);
        this.hands.props.push({
          kind,
          what,
          region,
          x: spot.x,
          y: spot.y,
          done,
        });
      });
    });
    this.foresee();
    for (const run of world.runs)
      this.cave.platforms.push(
        ...makePlatforms(run, this.cave.region(run.region))
      );
    for (let y = 0; y < MAP_H; y++)
      for (let x = 0; x < MAP_W; x++)
        if (world.tiles[at(x, y)] === Tile.liquid) {
          const place = placeAt(world, x, y);
          const region = place && this.cave.region(place.id);
          if (region?.liquid) this.cave.pools.push({ x, y, region });
        }
    for (const kind of Object.keys(camp.shrines) as HallKind[])
      this.trips.shrines.push(
        {
          kind,
          x: this.cave.ex + camp.shrines[kind],
          y: GROUND,
          out: false,
          near: 0,
          turn: 0,
        },
        { kind, ...wayOut(kind), out: true, near: 0, turn: 0 }
      );
    for (const machine of this.hands.machines) {
      const kind = hallOf(machine.region);
      if (!kind) continue;
      const kinds: HallKind[] =
        machine.region.trophy && kind !== 'wins' ? [kind, 'wins'] : [kind];
      for (const each of kinds) this.enshrine(each, machine);
    }
    this.atlas.core = world.places.find(({ id }) => id === 'core') as Place;
    const bay = world.places.find((place) => place.bay) as Place;
    this.voyage.ride = new Ride(
      bay.machine * T,
      bay.floor * T,
      this.cave.ex + camp.pad
    );
    this.trips.behind = { x: (bay.x + 8) * T, y: bay.floor * T };
    for (const lair of lairs) {
      const home = world.places.find((p) => p.lair === lair) as Place;
      this.trips.shrines.push({
        kind: lair,
        ...wayBack(home),
        out: true,
        near: 0,
        turn: 0,
      });
      const machine = this.hands.machines.find(
        ({ region }) => region.id === gates[lair].room
      );
      if (machine) this.enshrine(lair, machine);
    }
    for (const kind of petKinds) {
      const home = this.hands.machines.find(
        (m) => m.region.id === petHomes[kind]
      );
      const tame = this.save.pets.includes(kind);
      const side = home && Math.sign(home.pad - home.x);
      this.friends.pets.push(
        makePet(
          kind,
          home
            ? home.pad + (side as number) * 30
            : this.cave.ex + camp.pets[kind as 'dog'],
          home ? home.y : GROUND,
          tame
        )
      );
    }
    this.hero.spawn = { x: this.cave.ex + camp.start, y: GROUND };
    Object.assign(this.me, this.hero.spawn, { hp: this.hero.hearts });
    this.friends.gather();
  }

  /** Finds a shrine a free bit of floor near the teleporter. */
  private enshrine(kind: HallKind | Lair, machine: Machine) {
    const side = Math.sign(machine.pad - machine.x);
    const { y } = machine;
    const wide = isLair(kind) ? 14 : 8;
    const spots = [
      170, -134, -150, -170, 196, -196, 222, 248, -222, 274, 300, 326, -250,
    ].map((off) => ({ off, room: 1 }));
    // A gate must be somewhere: look everywhere, and then closer to things.
    if (isLair(kind))
      for (const room of [1, 0.6, 0])
        for (let off = 150; off < 460; off += 6)
          spots.push({ off, room }, { off: -off, room });
    for (const { off, room } of spots) {
      const x = machine.x + side * off;
      const free = [-wide, wide].every(
        (dx) =>
          isSolid(this.cave.tile(x + dx, y + 4)) &&
          [6, 22, 38].every((up) => this.cave.tile(x + dx, y - up) === Tile.air)
      );
      const near = (other: { x: number; y: number }, gap: number) =>
        Math.abs(other.x - x) < gap && Math.abs(other.y - y) < 24;
      if (
        !free ||
        this.hands.props.some((prop) => near(prop, 20 * room)) ||
        this.trips.shrines.some((shrine) =>
          near(shrine, (wide + 16) * (room || 0.6))
        )
      )
        continue;
      this.trips.shrines.push({
        kind,
        x,
        y,
        out: false,
        near: 0,
        turn: 0,
      });
      return;
    }
  }

  private hang(
    sign: Region['signs'][number],
    region: Region,
    x: number,
    y: number,
    /** Stays out of the way of the machine, unless it is the machine's own. */
    aside = false
  ) {
    const sprite = paintSign(
      sign,
      region.glow,
      aside ? undefined : logos[region.id]?.()
    );
    const { width, height } = sprite;
    const board = boardTop[sign.medium];
    const wantX = Math.round(x - width / 2);
    const wantY = Math.round(y - height / 2);
    // The edge of the rock is ragged, so stay well off the roof, and clear of
    // walls, ladders and platforms: take the nearest spot where it all fits.
    let spot: { x: number; y: number } | undefined;
    for (const [roof, side] of [
      [12, 6],
      [6, 1],
    ]) {
      // From near to far, so the first that fits is it.
      for (const [dx, dy] of NEARBY) {
        const l = wantX + dx;
        const t = wantY + dy;
        const box = [
          l - side,
          t + board - roof,
          l + width + side,
          t + height + 2,
        ] as const;
        if (
          !this.clear(...box, region.gimmick) ||
          (aside && this.taken(...box))
        )
          continue;
        spot = { x: l, y: t };
        break;
      }
      if (spot) break;
    }
    // A cramped room goes without rather than with half a sign.
    if (!spot) return;
    const { x: left, y: top } = spot;
    const ropes: Wall['ropes'] = [];
    if (sign.medium === 'wood' || sign.medium === 'screen')
      for (const rx of sign.medium === 'wood'
        ? [12, width - 13]
        : [width / 2 - 14, width / 2 + 11]) {
        let up = top + 2;
        while (up > top - 72 && this.cave.tile(left + rx, up) === Tile.air)
          up -= 4;
        if (this.cave.tile(left + rx, up) !== Tile.air)
          ropes.push({ x: Math.round(left + rx), y: up, h: top + 2 - up });
      }
    this.walls.push({ sprite, x: left, y: top, ropes, medium: sign.medium });
  }

  /** In front of a machine or its sign, or out of the region it belongs to. */
  private taken(x0: number, y0: number, x1: number, y1: number) {
    const place = placeAt(
      this.cave.world,
      Math.floor((x0 + x1) / 2 / T),
      Math.floor((y0 + y1) / 2 / T)
    );
    return (
      !place ||
      x0 < place.x * T ||
      x1 > (place.x + place.w) * T ||
      y1 > (place.y + place.h - 2) * T ||
      (x1 > place.machine * T - 118 && x0 < place.machine * T + 118)
    );
  }

  /** Nothing but air, and no platform, in this box. */
  private clear(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    gimmick?: Region['gimmick']
  ) {
    // Some platforms wander, and some hang far down.
    const [aside, over, under] =
      gimmick === 'columns'
        ? [4, 16, 64]
        : gimmick === 'carrier'
          ? [38, 8, 24]
          : [0, 0, 10];
    for (let y = y0; y < y1 + T; y += T)
      for (let x = x0; x < x1 + T; x += T)
        if (this.cave.tile(Math.min(x, x1), Math.min(y, y1)) !== Tile.air)
          return false;
    return !this.cave.world.runs.some(
      (run) =>
        run.x * T - aside < x1 &&
        (run.x + run.length) * T + aside > x0 &&
        run.y * T - over < y1 &&
        run.y * T + under > y0
    );
  }

  /** Shows everything once where nobody sees it, see `Ahead`. */
  private foresee() {
    const { chores } = this;
    const pen = new Pen(context(makeCanvas(1, 1)));
    for (const { region, x, y } of this.hands.machines) {
      chores.add(x, y, () => drawMachine(pen, region.id));
      chores.add(x, y, () => void rockOf(region));
    }
    for (const kind of Object.keys(exhibits) as HallKind[])
      for (const e of exhibits[kind])
        chores.add(e.x, e.y, () =>
          drawExhibit(pen, kind, e, 0, 0, 0, false, 0)
        );
    const games = () => {
      const view = { l: 0, r: PW, t: 0, b: PH };
      for (const { region, x, y } of this.hands.machines) {
        const rules = extras.plays[region.id];
        if (rules) chores.add(x, y, () => new Match(rules, 1).draw(pen, view));
      }
    };
    // The first pictures come first.
    setTimeout(() => void loadExtras().then(games), 400);
  }

  drawWalls({ x, y, seen, lost }: Frame) {
    const { g, pen } = this;
    for (const wall of this.walls) {
      const here = this.arcade.shows(
        wall.x + wall.sprite.width / 2,
        wall.y + 90
      );
      if (
        here > 0 &&
        seen(wall.x + wall.sprite.width / 2, wall.y, 120) &&
        !lost(wall.x + wall.sprite.width / 2, wall.y + 12)
      ) {
        const wood = wall.medium === 'wood';
        g.globalAlpha = here;
        for (const rope of wall.ropes)
          pen.rect(
            rope.x - x,
            rope.y - y,
            wood ? 1 : 3,
            rope.h,
            wood ? '#6b4128' : '#2b2436'
          );
        g.drawImage(wall.sprite, wall.x - x, wall.y - y);
        g.globalAlpha = 1;
      }
    }
  }
}
