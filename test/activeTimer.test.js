import test from 'node:test';
import assert from 'node:assert/strict';
import { ActiveTimer } from '../src/hooks/activeTimer.js';

const S = 1000;

test('counts only the time the page was visible', () => {
  const t = new ActiveTimer();
  t.start(0, true);
  t.update(20 * S, false);
  assert.equal(t.seconds, 20);
  t.update(50 * S, true);
  assert.equal(t.seconds, 20);
  t.update(60 * S, true);
  assert.equal(t.seconds, 30);
});

test('a long gap counts at most the cap', () => {
  const t = new ActiveTimer({ maxGapSeconds: 60 });
  t.start(0, true);
  t.update(600 * S, true);
  assert.equal(t.seconds, 60);
});

test('time before start is never counted, and seconds are whole numbers', () => {
  const t = new ActiveTimer();
  t.update(5 * S, true);
  assert.equal(t.seconds, 0);
  t.start(10 * S, true);
  t.update(12.7 * S, true);
  assert.equal(t.seconds, 2);
});

test('going backwards in time never subtracts', () => {
  const t = new ActiveTimer();
  t.start(100 * S, true);
  t.update(90 * S, true);
  assert.equal(t.seconds, 0);
});
