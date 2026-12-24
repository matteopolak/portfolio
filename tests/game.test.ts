import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'smol-toml';
import {
  at,
  generate,
  caves,
  isSolid,
  missing,
  placeAt,
  strata,
} from '../src/game/generate.ts';
import { Match } from '../src/game/play.ts';
import { plays } from '../src/game/plays-b.ts';
import { regionById, regions } from '../src/game/regions.ts';
import { ROOM_H, ROOM_W, landmarks, rooms } from '../src/game/rooms.ts';

const seeds = Array.from({ length: 150 }, (_, i) => i * 7919 + 1);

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
  for (const seed of seeds)
    assert.deepEqual(
      missing(generate(seed)).map(({ id }) => id),
      [],
      `world ${seed}`
    );
});

test('rooms differ, and there is cave between them', () => {
  for (const seed of seeds.slice(0, 30)) {
    const world = generate(seed);
    const rooms = world.places.filter(({ hall }) => !hall);
    assert.deepEqual(rooms.map(({ id }) => id).sort(), strata.flat().sort());
    assert.ok(new Set(rooms.map(({ w, h }) => `${w}x${h}`)).size > 12);
    for (const a of rooms)
      for (const b of rooms)
        assert.ok(
          a === b ||
            a.x + a.w < b.x ||
            b.x + b.w < a.x ||
            a.y + a.h <= b.y ||
            b.y + b.h <= a.y,
          `${a.id} and ${b.id} in world ${seed}`
        );
  }
});

test('things are inside their region and in the open', () => {
  for (const seed of seeds.slice(0, 30)) {
    const world = generate(seed);
    for (const { kind, region, x, y } of world.things) {
      const place = placeAt(world, x, y);
      if (place) assert.equal(place.id, region);
      else assert.ok(caves.some((id) => id === region));
      assert.ok(!isSolid(world.tiles[at(x, y)]), `${kind} at ${x}, ${y}`);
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

test('every machine has a game, and every game can be won and lost', () => {
  assert.deepEqual(
    Object.keys(plays).sort(),
    strata
      .flat()
      .filter((id) => id !== 'core')
      .sort()
  );
  for (const [id, rules] of Object.entries(plays)) {
    const ends: string[] = [];
    for (let seed = 1; seed < 13; seed++) {
      const match = new Match(rules, seed * 977);
      let t = 0;
      // Two minutes at most.
      while (!match.over && t++ < 7200) match.auto();
      ends.push(match.over ?? 'never ends');
      // Things come to rest afterwards, and nothing counts any more.
      const { score, lives } = match.stage;
      for (let after = 0; after < 100; after++) match.auto();
      assert.deepEqual([match.stage.score, match.stage.lives], [score, lives]);
    }
    assert.ok(!ends.includes('never ends'), `${id}: ${ends}`);
    assert.ok(ends.filter((end) => end === 'won').length > 8, `${id}: ${ends}`);
    const idle = new Match(rules, 5);
    for (let t = 0; t < 10800 && !idle.over; t++)
      idle.step({ held: new Set(), hit: new Set(), click: false });
    assert.notEqual(idle.over, 'won', id);
  }
});
