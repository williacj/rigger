// ABOUTME: Tests that `gone` (test/process-fixtures.mjs), called with no `within` of its own for a
// process that stays alive, keeps looking until the suite's per-test bound has passed on the clock it
// reads, and then answers false, so a host-tier caller with no test timeout still reaches its verdict.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { gone } from './process-fixtures.mjs';

/** One turn of the event loop: every step already queued runs before it ends. */
const oneTurn = () => new Promise((resolve) => setImmediate(resolve));

/** The deterministic tier's per-test bound, in ms, as `test/suite.sh` sets it: the backstop `gone` keeps. */
const BACKSTOP = Number(readFileSync(new URL('./suite.sh', import.meta.url), 'utf8').match(/^suite_test_bound=(\d+)$/m)[1]);

/**
 * The turns `gone` is given at each clock reading. A judgment: it reads the clock and the process
 * once per turn, so a few turns are enough for it to have looked at a reading at least once.
 */
const TURNS = 10;

/** A pid no process holds on a host whose pids stay below 2^22, which macOS's and Linux's do. */
const STAYS = 2 ** 22 + 1;

test('gone, given no within for a process that stays alive, is still looking while its clock has advanced by less than the suite\'s per-test bound, and answers false once it has advanced by that bound', async (t) => {
  const started = 1_000_000;
  let clock = started;
  t.mock.method(Date, 'now', () => clock);
  // A process that stays alive: signal 0 reaches it, as `process.kill(pid, 0)` returns for a
  // process that exists (Node's `process.kill` documentation). Every other call reaches the real
  // `process.kill`. Once the test ends the mock goes, signal 0 finds no such process, and a `gone`
  // still looking stops.
  const kill = process.kill;
  t.mock.method(process, 'kill', (pid, signal) => (pid === STAYS && signal === 0 ? true : kill.call(process, pid, signal)));
  let settled = false;
  let answer;
  const looking = gone(STAYS).then((value) => { settled = true; answer = value; });

  clock = started + BACKSTOP - 1;
  for (let turn = 0; turn < TURNS; turn += 1) await oneTurn();
  assert.equal(settled, false, `gone answered ${answer} with its clock ${BACKSTOP - 1} ms on, before the backstop`);

  clock = started + BACKSTOP;
  for (let turn = 0; turn < TURNS && !settled; turn += 1) await oneTurn();
  assert.equal(settled, true, `gone was still looking with its clock ${BACKSTOP} ms on, at the backstop`);
  assert.equal(answer, false);
  await looking;
});
