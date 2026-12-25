// ABOUTME: Proves that loop pauses follow only their own clock and selected deadline.
import './gh-guard.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { manualClock } from './loop-clock.mjs';

test('a loop pause releases on its own deadline, independently of immediate pauses and other clocks', async () => {
  const first = manualClock(10);
  const second = manualClock(10);
  const releases = [];
  const waiting = first.pause(5).then(() => releases.push(first.now()));
  await second.advance(20);
  await first.pause(0);
  assert.equal(first.now(), 10);
  await first.advance(14);
  assert.deepEqual(releases, []);
  await first.advance(15);
  await waiting;
  assert.deepEqual(releases, [15]);
  assert.equal(second.now(), 20);
  assert.equal(first.pending(), 0);
});
