import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'smol-toml';
import { Conflict, makeBoss } from '../src/game/bosses/index.ts';
import type { Sound } from '../src/game/engine/audio.ts';
import { record, takes } from '../src/game/engine/takes.ts';
import { Ride } from '../src/game/cast/escape.ts';
import {
  at,
  generate,
  caves,
  MAP_W,
  SKY,
  isSolid,
  isRoom,
  lairs,
  missing,
  placeAt,
  strata,
} from '../src/game/world/generate.ts';
import { Match } from '../src/game/games/play.ts';
import { plays } from '../src/game/games/plays-b.ts';
import { winPlays } from '../src/game/games/plays-wins.ts';
import { trophyIds } from '../src/game/state.ts';
import { regionById, regions } from '../src/game/world/regions.ts';
import { ROOM_H, ROOM_W, landmarks, rooms } from '../src/game/world/rooms.ts';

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
    const rooms = world.places.filter(isRoom);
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
  // Wins have their own, except the one that is a project too.
  assert.deepEqual(
    [...Object.keys(winPlays), 'moonqwake-space-apps'].sort(),
    [...trophyIds].sort()
  );
  for (const [id, rules] of Object.entries({ ...plays, ...winPlays })) {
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

test('every boss goes through its stages, and can be beaten', () => {
  const ring = { left: 100, right: 740, top: 0, floor: 200 };
  for (const make of [
    ...lairs.map((lair) => () => makeBoss(lair, ring)),
    () => new Conflict(ring),
  ])
    for (let n = 0; n < 6; n++) {
      const boss = make();
      const me = { x: 300, y: 200, vx: 0 };
      const quiet = () => {};
      let shots = 0;
      const arena = {
        me,
        crowd: 0,
        shoot: () => void shots++,
        spawn: quiet,
        burst: quiet,
        shake: quiet,
        heart: quiet,
        sound: {
          boom: quiet,
          swing: quiet,
          clink: quiet,
          bounce: quiet,
          stomp: quiet,
          roar: quiet,
          warn: quiet,
        },
      };
      boss.wake();
      const stages = new Set<number>();
      let end: string | undefined;
      let t = 0;
      let warned = 0;
      for (; t < 60 * 60 * 6 && !end; t++) {
        end = boss.step(arena);
        stages.add(boss.stage);
        warned += boss.marks.length;
        me.x += Math.sin(t / 90 + n) * 2;
        // A hit now and then, as from somebody who mostly keeps away.
        if (t % 70 === 0) boss.hit(boss.x, boss.y - 20, 8, 1, arena);
        if (boss.state === 'fight')
          assert.ok(
            boss.x > ring.left && boss.x < ring.right,
            `${boss.name} at ${boss.x}`
          );
      }
      assert.equal(end, 'beaten', boss.name);
      assert.equal(stages.size, boss.stages, boss.name);
      // Moves are drawn at random; no fight is over within 20 seconds.
      assert.ok(warned > 100 && t > 1200, `${boss.name}: ${warned}, ${t}`);
    }
});

test('from the pad the drill goes to space without a scratch', () => {
  const sound = new Proxy({}, { get: () => () => {} }) as Sound;
  const { tiles, places, entrance } = generate(3);
  const before = tiles.slice();
  const bay = places.find((place) => place.bay)!;
  const camp = (entrance + 1) * 16;
  const ride = new Ride(bay.machine * 16, bay.floor * 16, camp - 400);
  ride.begin({ x: camp - 440, y: SKY * 16 }, true);
  const phases = new Set<string>();
  for (let t = 0; ride.phase !== 'over' && t < 6000; t++) {
    ride.step({
      tiles,
      sound,
      calm: false,
      steer: { x: 0, y: 0 },
      go: true,
      opened: () => {},
      shake: () => {},
      camp,
      matter: () => 'stone' as const,
      view: { w: 480, h: 270 },
    });
    phases.add(ride.phase);
  }
  assert.equal(ride.phase, 'over');
  assert.ok(phases.has('cruise') && phases.has('spin') && !phases.has('dig'));
  assert.deepEqual(tiles, before);
});

test('the drill always gets out, and all of the cave is put back', () => {
  const sound = new Proxy({}, { get: () => () => {} }) as Sound;
  for (const seed of seeds.slice(0, 12)) {
    const { tiles, places, entrance } = generate(seed);
    const before = tiles.slice();
    const bay = places.find((place) => place.bay)!;
    const camp = (entrance + 1) * 16;
    const ride = new Ride(bay.machine * 16, bay.floor * 16, camp - 400);
    ride.begin({ x: ride.x - 50, y: bay.floor * 16 });
    let t = 0;
    let most = 0;
    // Pushed one way all the time, or not at all.
    const steer = { x: (seed % 3) - 1, y: 0 };
    while (ride.phase !== 'over' && t++ < 6000) {
      ride.step({
        tiles,
        sound,
        calm: seed % 2 === 0,
        steer,
        go: true,
        opened: () => {},
        shake: () => {},
        camp,
        matter: () => 'stone' as const,
        view: { w: 480, h: 270 },
      });
      most = Math.max(most, ride.cut.size);
      assert.ok(ride.x > 0 && ride.x < MAP_W * 16, `world ${seed}`);
    }
    assert.equal(ride.phase, 'over', `world ${seed}`);
    assert.ok(most > 1000);
    // Not through the camp.
    for (const i of ride.cut.keys())
      if (i < MAP_W * (SKY + 1))
        assert.ok(
          (i % MAP_W) * 16 < camp - 480 || (i % MAP_W) * 16 > camp + 420,
          `through the camp in world ${seed}`
        );
    ride.restore(tiles);
    assert.deepEqual(tiles, before);
  }
});

test('every sound can be made, and none is silent, broken or too loud', () => {
  const made = new Map<string, number>();
  for (const { name, data } of record()) {
    made.set(name, (made.get(name) ?? 0) + 1);
    let top = 0;
    for (const x of data)
      top = Math.max(top, Number.isFinite(x) ? Math.abs(x) : 9);
    assert.ok(top > 0.05 && top <= 1, `${name} peaks at ${top}`);
    assert.ok(data.length > 1000 && data.length < 5 * 44100, name);
  }
  for (const [name, [many]] of Object.entries(takes))
    assert.equal(made.get(name), many, name);
});
