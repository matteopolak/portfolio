/*
 * The painted cave. The painting itself is done elsewhere (`studio.ts`): this
 * says what is needed next, and keeps the pictures.
 */
import { at, caves, DEEP, MAP_W, type World } from './generate.ts';
import './caves.ts';
import {
  CHUNK_H,
  CHUNK_W,
  keyOf,
  TOP,
  WIDE,
  type Delivery,
  type Order,
  type Paints,
} from './chunks.ts';
import { rgb, T } from '../engine/pix.ts';
import { regionById } from './regions.ts';
import { shows } from './shows.ts';
import { commission } from './studio.ts';
import type { Region } from './types.ts';
import { paintWall } from './wall.ts';

const grassy: Pick<Region, 'rock' | 'edge' | 'grass'> = {
  rock: ['#3a2230', '#6b3f3c', '#8f5846', '#b37652', '#d19a66'],
  edge: ['#b6d458', '#6fae4a'],
  grass: '#8fc04c',
};

const paints = (region: Region, ox: number, oy: number): Paints => ({
  id: region.id,
  known: true,
  cave: region.kind === 'cave',
  rock: region.rock.map(rgb),
  back: region.back.map(rgb),
  edge: [rgb(region.edge[0]), rgb(region.edge[1])],
  grass: region.grass ? rgb(region.grass) : undefined,
  square: !!region.square,
  platform: region.platform,
  rockTexture: region.rockTexture,
  backTexture: region.backTexture,
  ox,
  oy,
});

interface Spot {
  x: number;
  y: number;
}
interface Pictures {
  back: CanvasImageSource;
  front: CanvasImageSource;
}

export class Terrain {
  private readonly chunks = new Map<number, Pictures>();
  private readonly roughs = new Map<number, Pictures>();
  private readonly world: World;
  private readonly order: (order: Order) => void;
  private seen = '';
  private flown = '';

  constructor(world: World) {
    this.world = world;
    const { tiles, owner } = world;
    this.order = commission((delivery) => this.take(delivery));
    this.order({ type: 'world', tiles, owner, looks: this.looks() });
  }

  private looks() {
    const { parts, places } = this.world;
    const first = regionById.get('mai-swe')!;
    // The caves first, then one for every part of a room, and the soil on top.
    return [
      ...caves.map((id) => paints(regionById.get(id)!, 0, TOP)),
      ...parts.map((part) => {
        const place = places[part.place];
        const region = regionById.get(place.id);
        const at = [place.machine * T - 304, part.floor * T - 224] as const;
        return region
          ? paints(region, ...at)
          : { ...paints(first, ...at), id: place.id, known: false };
      }),
      paints(
        { ...first, ...grassy, rockTexture: 'cobble', square: false },
        0,
        0
      ),
    ];
  }

  /** Call once every region has been loaded. */
  complete() {
    this.order({ type: 'looks', looks: this.looks() });
  }

  private take(delivery: Delivery) {
    if (delivery.type === 'chunk') {
      const { key, front } = delivery;
      const old = this.chunks.get(key);
      const back = delivery.back ?? old?.back;
      if (back) this.chunks.set(key, { back, front });
    } else if (delivery.type === 'rough')
      this.roughs.set(delivery.key, delivery);
    else if (delivery.type === 'drop') this.chunks.delete(delivery.key);
    else if (delivery.type === 'show') shows.set(delivery.id, delivery.picture);
    else {
      const region = regionById.get(delivery.id);
      if (region?.scene)
        this.order({
          type: 'scene',
          id: region.id,
          data: paintWall(paints(region, 0, 0), region.scene),
        });
    }
  }

  /** Paint around `there` next, and keep what is around `stay` as well. */
  look(there: Spot, stay?: Spot) {
    const near = [there, stay ?? there]
      .map(({ x, y }) =>
        keyOf(Math.floor(x / CHUNK_W), Math.floor(y / CHUNK_H))
      )
      .join();
    if (near === this.seen) return;
    this.seen = near;
    this.order({ type: 'view', ...there, stay });
  }

  /** Whether all that this view needs is painted. */
  ready(x: number, y: number, w: number, h: number) {
    for (const key of this.inView(x, y, w, h))
      if (!this.chunks.has(key)) return false;
    return true;
  }

  private *inView(x: number, y: number, w: number, h: number) {
    const last = Math.min(DEEP, Math.floor((y + h - TOP) / CHUNK_H) + 1);
    const right = Math.min(WIDE - 1, Math.floor((x + w) / CHUNK_W));
    for (
      let cy = Math.max(0, Math.floor((y - TOP) / CHUNK_H) + 1);
      cy <= last;
      cy++
    )
      for (let cx = Math.max(0, Math.floor(x / CHUNK_W)); cx <= right; cx++)
        yield keyOf(cx, cy);
  }

  /** Rough pictures of all that a view of w by h flies past come first. */
  sketch(ways: readonly (readonly [Spot, Spot])[], w: number, h: number) {
    const keys = new Set<number>();
    for (const [from, to] of ways) {
      const steps =
        Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 80) || 1;
      for (let i = 0; i <= steps; i++) {
        const x = from.x + ((to.x - from.x) * i) / steps;
        const y = from.y + ((to.y - from.y) * i) / steps;
        for (const key of this.inView(x, y, w, h))
          if (!this.roughs.has(key) && !this.chunks.has(key)) keys.add(key);
      }
    }
    const want = [...keys].join();
    if (want === this.flown) return;
    this.flown = want;
    this.order({ type: 'rough', keys: [...keys] });
  }

  draw(
    g: CanvasRenderingContext2D,
    layer: 'back' | 'front',
    x: number,
    y: number,
    w: number,
    h: number
  ) {
    for (const key of this.inView(x, y, w, h)) {
      // What is not painted yet is rough for a moment.
      const picture = this.chunks.get(key) ?? this.roughs.get(key);
      if (!picture) continue;
      g.drawImage(
        picture[layer],
        (key % 64) * CHUNK_W - x,
        TOP + (Math.floor(key / 64) - 1) * CHUNK_H - y,
        CHUNK_W,
        CHUNK_H
      );
    }
  }

  /** Call after these tiles, all over the cave, are back to what they were. */
  forget(tiles: Iterable<number>) {
    const all = Int32Array.from(tiles);
    if (!all.length) return;
    const to = Uint8Array.from(all, (i) => this.world.tiles[i]);
    this.order({ type: 'reset', at: all, to });
  }

  /** Call after changing a tile, or all of those in a box. */
  touch(tx: number, ty: number, tx1 = tx, ty1 = ty) {
    const [x, y] = [Math.max(0, tx), Math.max(0, ty)];
    const w = Math.min(MAP_W - 1, tx1) - x + 1;
    const h = ty1 - y + 1;
    if (w < 1 || h < 1) return;
    const to = new Uint8Array(w * h);
    for (let row = 0; row < h; row++) {
      const i = at(x, y + row);
      to.set(this.world.tiles.subarray(i, i + w), row * w);
    }
    this.order({ type: 'dug', x, y, w, h, to });
  }
}
