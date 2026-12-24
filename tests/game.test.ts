import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'smol-toml';
import {
  at,
  generate,
  isSolid,
  MAP_H,
  MAP_W,
  REGION_H,
  REGION_W,
  SKY,
  strata,
  Tile,
  type World,
} from '../src/game/generate.ts';
import { regionById, regions } from '../src/game/regions.ts';
import { ROOM_H, ROOM_W, landmarks, rooms } from '../src/game/rooms.ts';

const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 1);

/** Every tile a hero could stand in: no digging, no items, small jumps. */
function reachable(world: World) {
  const { tiles } = world;
  const get = (x: number, y: number) =>
    x < 0 || x >= MAP_W || y >= MAP_H
      ? Tile.bedrock
      : y < 0
        ? Tile.air
        : tiles[at(x, y)];
  const platform = new Set(
    world.runs.flatMap((r) =>
      Array.from({ length: r.length }, (_, i) => at(r.x + i, r.y))
    )
  );
  const free = (x: number, y: number) =>
    !isSolid(get(x, y)) &&
    get(x, y) !== Tile.spikes &&
    get(x, y) !== Tile.liquid;
  const holds = (x: number, y: number) =>
    get(x, y) === Tile.ladder ||
    isSolid(get(x, y + 1)) ||
    get(x, y + 1) === Tile.ledge ||
    get(x, y + 1) === Tile.ladder ||
    platform.has(at(x, y + 1));
  const seen = new Set<number>();
  const queue: [number, number][] = [];
  const land = (x: number, start: number) => {
    let y = start;
    while (y < MAP_H && free(x, y) && !holds(x, y)) y++;
    if (y >= MAP_H || !free(x, y) || seen.has(at(x, y))) return;
    seen.add(at(x, y));
    queue.push([x, y]);
  };
  land(world.entrance + 3, SKY - 1);
  while (queue.length) {
    const [x, y] = queue.pop() as [number, number];
    for (const dy of [-1, 1])
      if (get(x, y) === Tile.ladder || get(x, y + dy) === Tile.ladder)
        if (free(x, y + dy)) land(x, y + dy);
    // Straight up, then sideways, then down.
    for (let up = 0; up <= 3 && free(x, y - up); up++)
      for (const way of [-1, 1])
        for (let dx = 1; dx <= 3 && free(x + way * dx, y - up); dx++)
          land(x + way * dx, y - up);
  }
  return seen;
}

test('rooms have the right size', () => {
  for (const [name, room] of Object.entries({ ...rooms, ...landmarks })) {
    assert.equal(room.length, ROOM_H, name);
    for (const row of room) assert.equal(row.length, ROOM_W, name);
  }
});

test('a seed always gives the same world', () => {
  assert.deepEqual(generate(5), generate(5));
  assert.notDeepEqual(generate(5).tiles, generate(6).tiles);
});

test('every machine can be reached without digging', () => {
  for (const seed of seeds) {
    const world = generate(seed);
    const seen = reachable(world);
    for (const place of world.places) {
      if (place.filler) continue;
      const found = [-3, -2, -1, 0, 1, 2, 3].some((dx) =>
        seen.has(at(place.machine + dx, place.y + 13))
      );
      assert.ok(found, `${place.id} in world ${seed}`);
    }
  }
});

test('things are inside their region and in the open', () => {
  for (const seed of seeds.slice(0, 30)) {
    const world = generate(seed);
    for (const thing of world.things) {
      const place = world.places.find(
        ({ id, filler }) => id === thing.region && !filler
      );
      assert.ok(place);
      assert.ok(
        thing.x >= place.x &&
          thing.x < place.x + REGION_W &&
          thing.y >= place.y &&
          thing.y < place.y + REGION_H
      );
      assert.ok(
        !isSolid(world.tiles[at(thing.x, thing.y)]),
        `${thing.kind} at ${thing.x}, ${thing.y}`
      );
    }
  }
});

/** In the log book, but left out of the cave. */
const logOnly = new Set(['jai', 'thearchon']);

test('every job and project has a region', () => {
  const ids = strata.flat();
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), regions.map(({ id }) => id).sort());
  const config = parse(readFileSync('portfolio.toml', 'utf8')) as {
    job: { id: string; enabled?: boolean }[];
  };
  for (const job of config.job)
    if (job.enabled !== false) assert.ok(regionById.has(job.id), job.id);
  const renamed: Record<string, string> = {
    'bitcoin-miner': 'miner',
    'jukebox-music-client': 'jukebox',
    'minecraft-name-index': 'name-index',
  };
  for (const file of readdirSync('src/content/projects')) {
    const slug = file.replace(/\.md$/, '');
    if (logOnly.has(slug)) continue;
    assert.ok(regionById.has(renamed[slug] ?? slug), slug);
  }
});
