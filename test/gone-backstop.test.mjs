// ABOUTME: Tests that `gone` (test/process-fixtures.mjs), called with no `within` of its own for a
// process that stays alive, keeps looking until the suite's per-test bound has passed on the clock it
// reads, and then answers false, so a caller with no test timeout still reaches its verdict.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { lookedAgain, settledAfterSteps, steppedClock } from './loop-world.mjs';
import { gone } from './process-fixtures.mjs';

/**
 * The deterministic tier's per-test bound, in ms, as `test/suite.sh` assigns it to
 * `suite_test_bound`, written bare or in single or double quotes: the backstop `gone` keeps.
 */
const BACKSTOP = Number(readFileSync(new URL('./suite.sh', import.meta.url), 'utf8').match(/^suite_test_bound=(['"]?)(\d+)\1\s*$/m)?.[2]);

/** A pid no process holds on a host whose pids stay below 2^22, which macOS's and Linux's do. */
const STAYS = 2 ** 22 + 1;

test('gone, given no within for a process that stays alive, is still looking while its clock has advanced by less than the suite\'s per-test bound, and answers false once it has advanced by that bound', async (t) => {
  assert.ok(Number.isSafeInteger(BACKSTOP), 'test/suite.sh assigns suite_test_bound no whole number of ms this test can read');
  const clock = steppedClock(t, Date);
  // A process that stays alive while `live` holds: signal 0 reaches it, as `process.kill(pid, 0)`
  // returns for a process that exists (Node's `process.kill` documentation). Every other call
  // reaches the real `process.kill`.
  let live = true;
  const kill = process.kill;
  t.mock.method(process, 'kill', (pid, signal) => {
    if (pid !== STAYS || signal !== 0) return kill.call(process, pid, signal);
    if (!live) throw Object.assign(new Error(`kill ESRCH ${pid}`), { code: 'ESRCH' });
    return true;
  });
  let settled = false;
  let outcome;
  const looking = gone(STAYS).then((value) => { outcome = { value }; }, (error) => { outcome = { error }; }).finally(() => { settled = true; });
  try {
    // Once gone has read its deadline's clock and looked again.
    await lookedAgain(clock, () => settled);
    assert.deepEqual(await settledAfterSteps(clock, () => settled, [BACKSTOP - 1, BACKSTOP]), [false, true], `whether gone had answered with its clock ${BACKSTOP - 1} and ${BACKSTOP} ms on: ${outcome?.error?.message ?? outcome?.value}`);
    assert.deepEqual(outcome, { value: false });
  } finally {
    // The process goes, so a `gone` still looking stops while this test's mocks still stand.
    live = false;
    await looking;
  }
});
