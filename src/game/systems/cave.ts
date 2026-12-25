/* The rock itself: what is where, what gives way, and what falls. */
import { type Ground } from '../cast/foes.ts';
import {
  at,
  caveAt,
  isSolid,
  MAP_H,
  MAP_W,
  placeAt,
  REGION_H,
  ROWS,
  SKY,
  Tile,
  type World,
} from '../world/generate.ts';
import { hash, T } from '../engine/pix.ts';
import {
  stepPlatform,
  drawPlatform,
  type Platform,
} from '../world/platforms.ts';
import { regionById } from '../world/regions.ts';
import { Terrain } from '../world/terrain.ts';
import type { Region } from '../world/types.ts';
import type { TextureName } from '../world/textures.ts';
import type { Matter } from '../engine/audio.ts';
import { HALF, TALL } from '../world/measures.ts';
import { System, type Frame } from './system.ts';

/** The rest is stone. */
const matters: Partial<Record<TextureName, Matter>> = {
  planks: 'wood',
  crates: 'wood',
  drawers: 'wood',
  wicker: 'wood',
  panels: 'metal',
  wire: 'metal',
  cake: 'soft',
  moon: 'soft',
  paint: 'soft',
};

export class Cave extends System {
  world!: World;
  terrain!: Terrain;
  platforms: Platform[] = [];
  pools: { x: number; y: number; region: Region }[] = [];
  cracks = new Map<number, number>();
  /** Where the dangerous part starts, in pixels. */
  brink = 0;

  region(id: string) {
    return regionById.get(id) as Region;
  }

  /** The room at a tile, or the plain cave there. */
  regionAt(tx: number, ty: number) {
    return this.region(placeAt(this.world, tx, ty)?.id ?? caveAt(ty));
  }

  /** What the rock there is made of. */
  matter(x: number, y: number): Matter {
    const { rockTexture, grass } = this.regionAt(
      Math.floor(x / T),
      Math.floor(y / T)
    );
    return grass ? 'grass' : (matters[rockTexture] ?? 'stone');
  }

  /** Middle of the hole in the ground. */
  get ex() {
    return (this.world.entrance + 1) * T;
  }

  /** Below this are only the halls. */
  readonly under = (SKY + ROWS * REGION_H + 1) * T;
  tile(px: number, py: number): number {
    const x = Math.floor(px / T);
    const y = Math.floor(py / T);
    if (y < 0) return Tile.air;
    if (x < 0 || x >= MAP_W || y >= MAP_H) return Tile.bedrock;
    return this.world.tiles[at(x, y)];
  }

  readonly ground: Ground = {
    solid: (x, y) => isSolid(this.tile(x, y)),
    floor: (x, y) =>
      isSolid(this.tile(x, y)) ||
      (this.tile(x, y) === Tile.ledge && ((y % T) + T) % T < 6),
  };

  setTile(x: number, y: number, tile: number) {
    this.world.tiles[at(x, y)] = tile;
    this.terrain.touch(x, y);
  }

  dig(tx: number, ty: number, power = 1): boolean {
    if (tx < 0 || tx >= MAP_W || ty < SKY || ty >= MAP_H) return false;
    const tile = this.world.tiles[at(tx, ty)];
    if (!isSolid(tile)) return false;
    const cx = tx * T + T / 2;
    const cy = ty * T + T / 2;
    const region = this.regionAt(tx, ty);
    if (tile === Tile.bedrock) {
      this.sound.clink();
      this.litter.burst(cx, cy, 3, ['#fff4dc']);
      return true;
    }
    const key = at(tx, ty);
    const hits =
      (this.cracks.get(key) ?? 0) + power + (this.hero.has('drill') ? 1 : 0);
    this.litter.burst(cx, cy, 5, region.rock.slice(1));
    this.sound.dig(ty === SKY ? 'grass' : this.matter(cx, cy));
    if (hits < (tile === Tile.plank ? 1 : 2)) {
      this.cracks.set(key, hits);
      return true;
    }
    this.cracks.delete(key);
    this.setTile(tx, ty, Tile.air);
    this.litter.burst(cx, cy, 9, region.rock.slice(1), 2.2);
    if (tile === Tile.ore) this.litter.drop(cx, cy, 3);
    if (tile === Tile.plank || region.build)
      this.hero.blocks = Math.min(20, this.hero.blocks + 1);
    return true;
  }

  explode(x: number, y: number) {
    this.sound.boom();
    if (!this.calm) this.camera.shake = 14;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        if (dx * dx + dy * dy < 6)
          this.dig(Math.floor(x / T) + dx, Math.floor((y - 6) / T) + dy, 2);
    this.litter.burst(
      x,
      y - 8,
      30,
      ['#fff4dc', '#ffc93d', '#f07f2e', '#8d93a6'],
      3.4
    );
    if (Math.hypot(this.me.x - x, this.me.y - y) < 42) this.hero.hurt(x);
  }

  /** Where creatures bite. */
  get danger() {
    return (
      this.me.y > this.brink &&
      !this.game.place?.hall &&
      !this.game.place?.bay &&
      !this.voyage.riding
    );
  }

  blocked(x: number, y: number) {
    for (const px of [x - HALF, x + HALF - 0.01])
      for (const py of [y - 0.01, y - TALL / 2, y - TALL])
        if (isSolid(this.tile(px, py))) return true;
    return false;
  }

  /** The middle of the ladder that he is on, which may be two tiles wide. */
  rungs() {
    const { x, y } = this.me;
    const row = this.tile(x, y - 5) === Tile.ladder ? y - 5 : y + 3;
    let from = Math.floor(x / T);
    let to = from + 1;
    while (this.tile((from - 0.5) * T, row) === Tile.ladder) from--;
    while (this.tile((to + 0.5) * T, row) === Tile.ladder) to++;
    return ((from + to) / 2) * T;
  }

  onLadder(y = this.me.y - 5) {
    return this.tile(this.me.x, y) === Tile.ladder;
  }

  quake() {
    const { me } = this;
    const x = me.x + (Math.random() - 0.5) * 180;
    let y = me.y - 20;
    while (y > me.y - 200 && !isSolid(this.tile(x, y))) y -= 8;
    this.litter.bits.push({
      x,
      y: y + 12,
      vx: 0,
      vy: 0.4,
      life: 400,
      color: '#8c91ab',
      size: 6,
      value: 0,
      ghost: false,
      hurts: true,
    });
  }

  /** The floor right below, if it is near and nothing on it hurts. */
  below(x: number, y: number) {
    const top = Math.ceil(y / T) * T;
    for (let at = top; at < top + 8 * T; at += T) {
      const on = this.tile(x, at - T / 2);
      if (on === Tile.spikes || on === Tile.liquid) return;
      if (this.ground.floor(x, at + 1)) return at;
    }
  }

  drawPools({ x, y, t, lights, seen, lost }: Frame) {
    const { pen, world } = this;
    for (const pool of this.pools) {
      const px = pool.x * T;
      const py = pool.y * T;
      if (!seen(px, py) || lost(px + 8, py + 12)) continue;
      const [top, body, spark] = {
        lava: ['#ffe08a', '#f0662e', '#ffb04a'],
        water: ['#a0e0f0', '#2c7098', '#5aa0c0'],
        oil: ['#ffe08a', '#c8842c', '#f0c860'],
      }[pool.region.liquid as 'lava'];
      const open = world.tiles[at(pool.x, pool.y - 1)] !== Tile.liquid;
      pen.rect(px - x, py - y + (open ? 3 : 0), T, open ? 13 : T, body);
      if (open)
        for (let i = 0; i < T; i += 2)
          pen.rect(
            px - x + i,
            py - y + 3 + Math.sin(t * 2 + (px + i) / 7),
            2,
            2,
            top
          );
      const bubble = (t * 0.6 + hash(pool.x, pool.y)) % 1;
      pen.rect(
        px - x + hash(pool.x, 2) * 14,
        py - y + 14 - bubble * 10,
        2,
        1,
        spark
      );
      if (pool.region.liquid !== 'water' && pool.x % 2)
        lights.push({ x: px, y: py, r: 60, color: [255, 150, 70], power: 0.5 });
    }
  }

  drawCracks({ x, y }: Frame) {
    const { pen } = this;
    for (const [key, hits] of this.cracks) {
      const px = (key % MAP_W) * T - x;
      const py = Math.floor(key / MAP_W) * T - y;
      if (hits > 0) {
        pen.line(px + 3, py + 2, px + 8, py + 8, '#17111f');
        pen.line(px + 8, py + 8, px + 5, py + 14, '#17111f');
        pen.line(px + 8, py + 8, px + 14, py + 6, '#17111f');
      }
    }
  }

  drawPlatforms({ x, y, t, seen, lost }: Frame) {
    const { pen } = this;
    for (const p of this.platforms)
      if (seen(p.x + p.w / 2, p.y, 90) && !lost(p.x + p.w / 2, p.y)) {
        const here = this.arcade.shows(p.x + p.w / 2, p.y);
        if (!here) continue;
        pen.g.globalAlpha = here;
        drawPlatform(pen, p, x, y, t);
        pen.g.globalAlpha = 1;
      }
  }

  tick() {
    const { x, y, facing } = this.me;
    const { platforms } = this;
    const t = this.ticks / 60;
    for (const p of platforms) stepPlatform(p, platforms, { t, x, y, facing });
    const { place, camera } = this.game;
    const u = this.ticks % 900;
    if (!place || u >= 80 || !this.region(place.id).quakes) return;
    if (!this.calm) camera.shake = 3;
    if (u % 9 === 0) this.quake();
  }
}
