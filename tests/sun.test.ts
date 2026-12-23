import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sunAt } from '../src/game/sun.ts';

const ottawa = { latitude: 45, longitude: -75 };

test('the sun is high at midday in summer and low in winter', () => {
  const june = sunAt(new Date('2026-06-21T17:00:00Z'), ottawa);
  assert.ok(Math.abs(june.elevation - 68) < 2, `${june.elevation}`);
  // Towards the south, which is +Z in the game.
  assert.ok(june.direction.z > 0);
  const december = sunAt(new Date('2026-12-21T17:00:00Z'), ottawa);
  assert.ok(Math.abs(december.elevation - 21.5) < 2, `${december.elevation}`);
});

test('it rises in the east, sets in the west and is down at night', () => {
  const morning = sunAt(new Date('2026-03-20T12:00:00Z'), ottawa);
  const evening = sunAt(new Date('2026-03-20T22:00:00Z'), ottawa);
  const night = sunAt(new Date('2026-03-20T05:00:00Z'), ottawa);
  assert.ok(morning.direction.x > 0.5);
  assert.ok(evening.direction.x < -0.5);
  assert.ok(night.elevation < -30);
});
