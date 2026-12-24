// ABOUTME: Exercises controlled loop waits, dispatch failures and board observations.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { NOT_STARTED } from '../src/substrate/process.mjs';
import { heldCard } from './stop-failure.mjs';
import {
  COLUMNS, boardOf, drive, positive, settledOf, settling, stoppedRun, waitFor, controlledWorld as world,
} from './loop-world.mjs';
import { BACKSTOP } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

// The backstop on a test that waits on stand-in processes, so one whose condition never holds fails
// here rather than holding the suite, and a slow host fails none.
const SETTLES_WITHIN = { timeout: BACKSTOP };

test('a wait given no bound and no clock, on a condition that never holds, is still pending with its clock 405999 ms on and has rejected at 406000 ms, naming the condition and its bound', async (t) => {
  const clock = steppedClock(t);
  let released = false;
  function neverHolds() { return released; }
  let settled = false;
  let failure;
  const waiting = waitFor(neverHolds).catch((thrown) => { failure = thrown; }).finally(() => { settled = true; });
  try {
    assert.deepEqual(await settledAfterSteps(clock, () => settled, [405_999, 406_000]), [false, true], 'whether the wait had settled with its clock 405999 and 406000 ms on');
    assert.match(failure?.message ?? '', /neverHolds/);
    assert.match(failure?.message ?? '', /\b406000 ms\b/);
  } finally {
    released = true;
    await waiting;
  }
});

/** The actual supplied samples of one wait, starting away from zero. */
function sampledWaitTime(elapsed) {
  const samples = [];
  return {
    now: () => {
      const sample = samples.length === 0 ? 40_000 : 40_000 + elapsed;
      samples.push(sample);
      return sample;
    },
    observedElapsed: () => samples.length < 2 ? 0 : samples.at(-1) - samples[0],
  };
}

test('a false wait rejects at supplied elapsed 5000 before yielding', SETTLES_WITHIN, async () => {
  const time = sampledWaitTime(5_000);
  let released = false;
  function namedDeadlineCondition() { return released; }
  const waiting = waitFor(namedDeadlineCondition, undefined, time.now);
  try {
    assert.equal(time.observedElapsed(), 5_000, 'waitFor used the supplied elapsed time');
    released = true;
    await assert.rejects(waiting, /namedDeadlineCondition.*5000 ms/s);
  } finally {
    released = true;
    await waiting.catch(() => {});
  }
});


test('a false wait reaches its next condition check at supplied elapsed 4999', SETTLES_WITHIN, async () => {
  const checkpoint = Promise.withResolvers();
  const samples = [];
  let current = 100_000;
  let checks = 0;
  let released = false;
  function beforeDeadlineCondition() {
    if (released) return true;
    current = 104_999;
    if (++checks === 2) checkpoint.resolve();
    return false;
  }
  const waiting = waitFor(beforeDeadlineCondition, undefined, () => {
    samples.push(current);
    return current;
  });
  const outcome = waiting.then(() => ({ kind: 'resolved' }), (failure) => ({ kind: 'rejected', failure }));
  try {
    const observed = await Promise.race([checkpoint.promise.then(() => ({ kind: 'condition' })), outcome]);
    assert.equal(observed.kind, 'condition', 'the wait reaches its next false-condition check before the deadline');
    assert.equal(samples.at(-1), 104_999, 'the before-deadline read uses supplied time');
    assert.equal(samples.at(-1) - samples[0], 4_999);
  } finally {
    released = true;
    await outcome;
  }
});

test('a false wait rejects after supplied elapsed 5001', SETTLES_WITHIN, async () => {
  const time = sampledWaitTime(5_001);
  let released = false;
  function afterDeadlineCondition() { return released; }
  const waiting = waitFor(afterDeadlineCondition, undefined, time.now);
  try {
    assert.equal(time.observedElapsed(), 5_001, 'the after-deadline read uses supplied time');
    released = true;
    await assert.rejects(waiting, /afterDeadlineCondition.*5000 ms/s);
  } finally {
    released = true;
    await waiting.catch(() => {});
  }
});

test('positive gives a true condition priority at and beyond the supplied deadline', SETTLES_WITHIN, async () => {
  await assert.doesNotReject(() => positive(() => true));
  for (const elapsed of [5_000, 5_001]) {
    let current = 90_000;
    let checkedAt;
    function readyAtDeadline() {
      current = 90_000 + elapsed;
      checkedAt = current;
      return true;
    }
    await assert.doesNotReject(() => positive(readyAtDeadline, 5_000, () => current));
    assert.equal(checkedAt - 90_000, elapsed);
  }
});

test('supplied expiry names its condition and a nondefault 17 ms bound', SETTLES_WITHIN, async () => {
  const time = sampledWaitTime(17);
  let released = false;
  function namedDeadlineCondition() { return released; }
  const waiting = waitFor(namedDeadlineCondition, 17, time.now);
  try {
    assert.equal(time.observedElapsed(), 17, 'nondefault expiry uses supplied time');
    released = true;
    const failure = await waiting.then(() => assert.fail('the wait settled'), (thrown) => thrown);
    assert.match(failure.message, /namedDeadlineCondition/, 'expiry names the actual condition');
    assert.match(failure.message, /\b17 ms\b/, 'expiry names the actual nondefault bound');
  } finally {
    released = true;
    await waiting.catch(() => {});
  }
});

test('drive\'s wait on a run that never settles rejects at supplied elapsed 5000 ms, naming its condition and its bound', SETTLES_WITHIN, async () => {
  // Card 1's workspace is never answered, so its claim is never held at a stand-in.
  const built = world({ cards: [1], concurrency: 1, workspace: () => new Promise(() => {}) });

  const time = sampledWaitTime(5_000);
  const failure = await drive(built, time.now).then(() => assert.fail('the wait settled'), (thrown) => thrown);

  assert.match(failure.message, /settles\(\)/);
  assert.match(failure.message, /\b5000 ms\b/);
  assert.equal(time.observedElapsed(), 5_000, 'drive routed the supplied wait time');
});

test('stoppedRun\'s wait on makers that never hold rejects at supplied elapsed 5000 ms, naming its condition and its bound', SETTLES_WITHIN, async () => {
  // A file stands where the world makes its workspaces, so no card's workspace can be made.
  const scratch = temporaryDirectory('rigger-loop-world-');
  writeFileSync(join(scratch, 'workspaces'), '');

  assert.equal(readFileSync(join(scratch, 'workspaces'), 'utf8'), '');
  const time = sampledWaitTime(5_000);
  const failure = await stoppedRun({ build: world, scratch, now: time.now }).then(() => assert.fail('the wait settled'), (thrown) => thrown);

  assert.match(failure.message, /held\(\) === 2/);
  assert.match(failure.message, /\b5000 ms\b/);
  assert.equal(time.observedElapsed(), 5_000, 'stoppedRun routed the supplied wait time');
});

test('given a world in which L3 makes a dispatch the test says it should not, a settling wait lets that dispatch start before the assertion that nothing happened reads, and the assertion fails', SETTLES_WITHIN, async () => {
  // The test asserts, as a test of a refused claim move does, that card 8 was never dispatched;
  // but this board takes the move, so L3 dispatches card 8.
  const built = world({ cards: [8], concurrency: 1 });

  const pull = built.loop.pull();
  await settling(built, settledOf(pull));

  assert.throws(() => assert.deepEqual(built.dispatches.started, []), /8/);
  assert.equal(built.dispatches.heldNow(8), true, 'card 8\'s maker stand-in had started');
  built.dispatches.releaseAll();
  await pull;
});

test('given an answer that is an Error, that card\'s maker dispatch rejects with NOT_STARTED, no stand-in runs for it, and the outcome L2 receives is rejected', SETTLES_WITHIN, async () => {
  const built = world({ cards: [1], concurrency: 1, answer: () => new Error('the dispatch could not start') });
  const received = [];
  const settled = built.l2.settled;
  built.l2.settled = (card, outcome) => {
    received.push(outcome);
    return settled(card, outcome);
  };

  await assert.rejects(drive(built), heldCard(1));

  assert.deepEqual(received.map((outcome) => [outcome.status, outcome.reason?.code]), [['rejected', NOT_STARTED], ['rejected', NOT_STARTED]]);
  assert.deepEqual(built.agent.runs(), []);
  assert.deepEqual(built.dispatches.started, [1, 1], 'each attempt whose maker never starts still counts as started');
});

test('a world records what each maker was handed as the board item L3 read at the pull that claimed it', SETTLES_WITHIN, async () => {
  const built = world({ fake: boardOf([1]), concurrency: 1 });

  const pull = built.loop.pull();
  await positive(() => built.dispatches.holding().includes(1));

  assert.deepEqual(built.handed.map(({ card }) => [card.number, card.id, card.column]), [[1, 'item-1', COLUMNS.ready]]);
  built.dispatches.releaseAll();
  await pull;
});

import { lookedAgain, settledAfterSteps, steppedClock, teardownOverHeldStart } from './loop-world.mjs';
import { oneTurn } from './loop-world.mjs';

// Harness diagnostics for #1654: each shows, on a clock the test steps, that a shared wait on its
// default path is still waiting 405,999 ms on and has given up 406,000 ms on, the backstop.

test('world\'s teardown, over an accepted L1 dispatch.start with no end, is still waiting with its clock 405999 ms on and has given up at 406000 ms', async (t) => {
  const clock = steppedClock(t);
  const { seen, ends } = await teardownOverHeldStart(t, clock, () => {
    const built = world({ cards: [1] });
    return { attempts: built.attempts, emitter: built.sink.emitter };
  }, [405_999, 406_000]);
  assert.deepEqual(seen, [false, true], 'whether the teardown had settled with its clock 405999 and 406000 ms on');
  assert.equal(ends, 0, 'the held dispatch ended, so the teardown did not give up');
});

test('drive\'s wait, given no clock, on a run that never settles is still pending with its clock 405999 ms on and has given up at 406000 ms, naming its condition and its bound', async (t) => {
  const clock = steppedClock(t);
  // Card 1's workspace is never answered, so its claim is never held at a stand-in.
  const built = world({ cards: [1], concurrency: 1, workspace: () => new Promise(() => {}) });
  let settled = false;
  let failure;
  // A fixture failure is drive failing, or the world's workspace failing, which L3 hands to L2
  // without failing the run. A step of the clock after one fails naming it instead of stepping, so
  // the diagnostic reports it without stepping on to the backstop.
  const stepOn = clock.step;
  clock.step = (ms) => {
    const fixture = failure ?? built.workspaceFailures[0];
    if (fixture !== undefined) throw new Error(`drive's fixture failed before its clock was stepped to ${ms} ms on: ${fixture.message}`, { cause: fixture });
    stepOn(ms);
  };
  drive(built).then(() => {}, (thrown) => { failure = thrown; }).finally(() => { settled = true; });
  try {
    // Once drive's wait has read its first clock reading and looked again.
    await lookedAgain(clock, () => settled);
    assert.equal(failure, undefined, `drive failed before its wait could give up: ${failure?.message}`);
    // Once drive's wait has looked again, so a fixture failure at its first poll has landed.
    await lookedAgain(clock, () => settled);
    assert.deepEqual(await settledAfterSteps(clock, () => settled, [405_999, 406_000]), [false, true], 'whether drive had settled with its clock 405999 and 406000 ms on');
    assert.match(failure?.message ?? '', /settles\(\)/);
    assert.match(failure?.message ?? '', /\b406000 ms\b/);
  } finally {
    // Has the world report itself settled, so a wait still going ends whatever its bound. The drive
    // is not awaited: the test's verdict is its own assertions'.
    built.settles = () => true;
    // Releases the drive, and lets its wait look once more while the clock is still the test's, so
    // it ends there and starts no wait that would read the clock once the test has ended.
    built.released = true;
    await oneTurn();
  }
});

test('stoppedRun\'s wait, given no clock, on makers that never hold is still pending with its clock 405999 ms on and has given up at 406000 ms, naming its condition and its bound', async (t) => {
  const clock = steppedClock(t);
  // A file stands where the world makes its workspaces, so no card's workspace can be made.
  const scratch = temporaryDirectory('rigger-loop-world-');
  writeFileSync(join(scratch, 'workspaces'), '');
  let settled = false;
  let failure;
  let firstFailure;
  // Every reason an error carries: its message, and those of the errors it aggregates.
  const reasonsOf = (error) => [error].flatMap(function flat(each) { return each === undefined ? [] : [each.message, ...(each.errors ?? []).flatMap(flat)]; });
  // The shape of this fixture's first-run failure, measured three times at its head: the run's
  // aggregate of five failed pulls, four of them the stand-in forge refusing a hold's notice and one
  // the pull's aggregate of two holds, card 1's and card 2's, each after two failed attempts. A hold
  // is read by its fields alone, since its message embeds the scratch path. Any other shape is the
  // fixture's setup failing, whatever its messages say.
  const notice = (error) => !(error instanceof AggregateError) && Object.hasOwn(error, 'notice') && /^the notice for hold [0-9a-f]+ failed to open the status issue: writes\.openIssue is not a function$/.test(error.message);
  const hold = (card) => (error) => !(error instanceof AggregateError) && error.card === card && error.decision === 'hold' && Array.isArray(error.attemptFailures) && error.attemptFailures.length === 2;
  const pull = (error) => error instanceof AggregateError && error.message === '2 failures across the 2 cards this pull claimed' && error.errors.length === 2 && [1, 2].every((card) => error.errors.filter(hold(card)).length === 1);
  const run = (error) => error instanceof AggregateError && error.message === '5 of the pulls this run fired failed' && error.errors.length === 5 && error.errors.filter(notice).length === 4 && error.errors.filter(pull).length === 1;
  // What of `error` its fixture does not account for: its own message, with its member count where
  // it aggregates, and whatever of each member fits no part of the shape above.
  const unaccounted = (error) => {
    if (run(error)) return [];
    if (!(error instanceof AggregateError)) return [error.message];
    const fits = (each) => run(each) || pull(each) || notice(each) || hold(1)(each) || hold(2)(each);
    return [`${error.message} (${error.errors.length} members)`, ...error.errors.filter((each) => !fits(each)).flatMap(unaccounted)];
  };
  // The first run's setup failure, where it has failed otherwise than its fixture makes it.
  const setupFailure = () => (firstFailure === undefined || run(firstFailure) ? undefined : unaccounted(firstFailure));
  // A step of the clock after the first run's setup failed fails naming it instead of stepping.
  const stepOn = clock.step;
  clock.step = (ms) => {
    const setup = setupFailure();
    if (setup !== undefined) throw new Error(`the first run's setup failed before its clock was stepped to ${ms} ms on: ${JSON.stringify(setup)}`, { cause: firstFailure });
    stepOn(ms);
  };
  stoppedRun({ build: world, scratch, failing: (thrown) => { firstFailure = thrown; } }).then(() => {}, (thrown) => { failure = thrown; }).finally(() => { settled = true; });
  try {
    // Once stoppedRun's wait has read its first clock reading and looked again.
    await lookedAgain(clock, () => settled);
    assert.equal(failure, undefined, `stoppedRun failed before its wait could give up: ${failure?.message}`);
    // Once the wait has looked again, or the first run has failed, so its failure has landed.
    await lookedAgain(clock, () => settled || firstFailure !== undefined);
    // A first run that has failed already failed as its fixture makes it. Any other failure is the
    // fixture's setup failing, named here.
    assert.equal(JSON.stringify(setupFailure()), undefined, 'the first run\'s setup failed, in a shape its fixture does not make');
    assert.deepEqual(await settledAfterSteps(clock, () => settled, [405_999, 406_000]), [false, true], 'whether stoppedRun had settled with its clock 405999 and 406000 ms on');
    assert.match(failure?.message ?? '', /held\(\) === 2/);
    assert.match(failure?.message ?? '', /\b406000 ms\b/);
    // The first run failed as a run that can make no workspace does: each card it claimed was held
    // before its maker. Any other failure is the fixture's setup failing, named here.
    const reasons = reasonsOf(failure?.cause);
    assert.ok([1, 2].every((card) => reasons.some((reason) => new RegExp(`card #${card} was held .*before the maker`).test(reason))), `the first run's setup failed: ${JSON.stringify(reasons)}`);
  } finally {
    // Moves the clock past the backstop, so a wait still going gives up. The stop is not awaited:
    // the test's verdict is its own assertions'.
    stepOn(10 * 406_000);
    // Lets the wait look once more while the clock is still the test's, so it gives up there and
    // reads no clock once the test has ended.
    await oneTurn();
  }
});

import { optionalUntil } from './optional-config-world.mjs';

test('optionalUntil, on a condition that never holds, in a test whose clock stands still, ends once its test has ended', async (t) => {
  steppedClock(t);
  let released = false;
  let settled = false;
  let failure;
  let waiting;
  function neverHolds() { return released; }
  try {
    await t.test('a test that ends leaving its wait going', () => {
      waiting = optionalUntil(neverHolds).catch((thrown) => { failure = thrown; }).finally(() => { settled = true; });
    });
    for (let look = 0; look < 10 && !settled; look += 1) await oneTurn();
    assert.equal(settled, true, 'whether the wait had ended 10 looks after its test did');
    assert.match(failure?.message ?? '', /neverHolds/);
  } finally {
    released = true;
    await waiting;
  }
});

// Harness diagnostics for #1838: a wait ends whatever bound and whatever clock its caller gave.
for (const [given, within, now] of [
  ['the bound Infinity', Infinity, undefined],
  ['a caller\'s clock that stands still', undefined, () => 0],
]) {
  test(`a wait given ${given}, on a condition that never holds, is still pending with the host's clock 405999 ms on and has rejected at 406000 ms, naming its condition`, async (t) => {
    const clock = steppedClock(t);
    let released = false;
    function neverHolds() { return released; }
    let settled = false;
    let failure;
    const waiting = waitFor(neverHolds, within, now).catch((thrown) => { failure = thrown; }).finally(() => { settled = true; });
    try {
      assert.deepEqual(await settledAfterSteps(clock, () => settled, [405_999, 406_000]), [false, true], 'whether the wait had settled with the host\'s clock 405999 and 406000 ms on');
      assert.match(failure?.message ?? '', /neverHolds/);
    } finally {
      released = true;
      await waiting;
    }
  });
}
