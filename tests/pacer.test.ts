import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pacer, type Advice } from '../src/game/quality.ts';

const run = (pacer: Pacer, seconds: number, frames: number) => {
  const advice: Advice[] = [];
  for (let i = 0; i < frames; i++) {
    const said = pacer.frame(seconds);
    if (said) advice.push(said);
  }
  return advice;
};

test('leaves a smooth display alone, fast or not', () => {
  assert.deepEqual(run(new Pacer(), 1 / 60, 3000), []);
  assert.deepEqual(run(new Pacer(), 1 / 144, 3000), []);
});

test('one long frame is not a trend', () => {
  const pacer = new Pacer();
  for (let i = 0; i < 20; i++) {
    assert.deepEqual(run(pacer, 1 / 60, 200), []);
    assert.equal(pacer.frame(0.12), undefined);
  }
});

test('asks for less until frames are quick enough', () => {
  const pacer = new Pacer();
  let cost = 1 / 25;
  let steps = 0;
  for (let i = 0; i < 4000; i++)
    if (pacer.frame(cost) === 'worse') {
      cost *= 0.8;
      steps++;
    }
  assert.ok(cost < 1 / 50 && steps < 7, `${steps} steps to ${cost}`);
});

test('gives the detail back where it makes no difference', () => {
  const advice = run(new Pacer(), 1 / 30, 3000);
  assert.deepEqual(advice, ['worse', 'worse', 'worse', 'restore']);
});

test('evens out uneven frames', () => {
  const pacer = new Pacer();
  run(pacer, 1 / 60, 100);
  let widest = 0;
  for (let i = 0; i < 100; i++) {
    pacer.frame(i % 2 ? 0.008 : 0.025);
    widest = Math.max(widest, Math.abs(pacer.step - 1 / 60));
  }
  assert.ok(widest < 0.003);
});
