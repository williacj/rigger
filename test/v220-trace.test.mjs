// ABOUTME: Checks the V220 diagnostic record: its load averages at start and end, each subtest's
// wall time by name, nulls for the end load and every subtest unfinished at a timeout, and a single
// emission.
import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { v220Trace } from './v220-trace.mjs';

const PREFIX = 'V220 trace: ';

/**
 * A stand-in for node:test's `TestContext`, answering only as its contract does
 * (https://nodejs.org/api/test.html#class-testcontext): `test(name, fn)` runs `fn` as a subtest,
 * and the promise it returns fulfils once that subtest settles, whether `fn` passed or failed; the
 * runner, not the caller, receives `fn`'s rejection, recorded here in `outcomes`. `signal` aborts
 * when the test is aborted, as a timeout aborts it. Observed with Node v26.13.0: after a parent's
 * timeout aborts its signal, a subtest it then starts still runs its body, while the runner reports
 * it as "test could not be started because its parent finished"; so this stand-in runs it too.
 */
function contextOf() {
  const controller = new AbortController();
  const outcomes = {};
  return {
    signal: controller.signal,
    abort: () => controller.abort(),
    outcomes,
    test: async (name, fn) => {
      try { await fn(); outcomes[name] = 'pass'; } catch (error) { outcomes[name] = `fail: ${error.message}`; }
    },
  };
}

function capture(t) {
  const clock = { time: 0, load: [1, 2, 3] };
  const written = [];
  // Controlled millisecond readings: https://nodejs.org/api/perf_hooks.html#performancenow
  t.mock.method(performance, 'now', () => clock.time);
  // Node returns [1, 5, 15]-minute averages: https://nodejs.org/api/os.html#osloadavg
  t.mock.method(os, 'loadavg', () => clock.load);
  // An unbuffered capture stays below highWaterMark: https://nodejs.org/api/stream.html#buffering
  t.mock.method(process.stderr, 'write', (text) => { written.push(text); return true; });
  return { clock, written };
}

const parsed = (line) => {
  assert.ok(line.startsWith(PREFIX), line);
  assert.ok(line.endsWith('\n'), line);
  return JSON.parse(line.slice(PREFIX.length));
};

test('V220 trace records the loads at start and end and each subtest\'s wall time, once, on a run that ends', async (t) => {
  const { clock, written } = capture(t);
  const context = contextOf();
  v220Trace.start(context);
  clock.time = 100;
  await context.test('attempt / success', () => { clock.time = 1600; });
  clock.time = 1700;
  await context.test('attempt / comment', () => { clock.time = 4200; });
  clock.load = [7, 8, 9];
  v220Trace.ended();
  v220Trace.ended();
  assert.equal(written.length, 1);
  assert.deepEqual(parsed(written[0]), {
    load1: 1, load5: 2, load15: 3, endLoad1: 7, endLoad5: 8, endLoad15: 9,
    subtests: { 'attempt / success': 1500, 'attempt / comment': 2500 },
  });
});

test('V220 trace writes nulls for the end load and every subtest unfinished at the timeout, once the test body ends', async (t) => {
  const { clock, written } = capture(t);
  const context = contextOf();
  v220Trace.start(context);
  await context.test('attempt / success', () => { clock.time = 900; });
  clock.load = [7, 8, 9];
  await context.test('attempt / comment', () => { context.abort(); clock.time = 2000; });
  // node:test runs a test's `after` hooks as the test ends, here at the timeout, while its body runs on.
  v220Trace.testEnded();
  assert.equal(written.length, 0, 'the record waits for the body\'s later subtest calls');
  await context.test('judges / success', () => { clock.time = 3000; });
  v220Trace.ended();
  v220Trace.ended();
  assert.equal(written.length, 1);
  assert.deepEqual(parsed(written[0]), {
    load1: 1, load5: 2, load15: 3, endLoad1: null, endLoad5: null, endLoad15: null,
    subtests: { 'attempt / success': 900, 'attempt / comment': null, 'judges / success': null },
  });
});

test('V220 trace still answers a subtest\'s outcome and its failure to the runner', async (t) => {
  capture(t);
  const context = contextOf();
  v220Trace.start(context);
  await context.test('judges / label', () => { throw new Error('the subtest failed'); });
  v220Trace.ended();
  assert.equal(context.outcomes['judges / label'], 'fail: the subtest failed');
});
