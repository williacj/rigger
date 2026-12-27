// ABOUTME: Proves L3's merge activity in-process: the limits it is scheduled under, what it merges
// for each case of `R-SCHED-26`'s rule (a) with the forge's answers timed on a clock the test moves,
// and that its run and the gaps between its heartbeats fit those limits.

// The test of the merge's limits declares no `// proves`: card #1748 names it among the tests with no
// requirement to claim, on the terms card #1747 gave, and its mutation table shows it discriminates.

import { clockWith } from './loop-clock.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncResource } from 'node:async_hooks';

import { MockActivityEnvironment } from '@temporalio/testing';

import { FAILURE_TYPES, LIMITS } from '../src/scheduling/activities.mjs';
import { FORGE_TIMEOUT } from '../src/substrate/forge/runners.mjs';
import { mergeWorker, workerIdentity } from '../src/substrate/temporal.mjs';
import { CARD, NOW } from './activities-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { PASSING } from './loop-world.mjs';
import { boardRead, HEAD, headCheck, mergeCall, mergeWorld, permissionRead, TARGET } from './merge-world.mjs';

const REPO = 'williacj/rigger';

/**
 * A clock the test moves: `after(delay)` settles once it has, and `schedule` and `cancel` are the
 * timers an activity is handed. `next` moves it to the earliest timer due and fires it, answering
 * false where none is.
 */
function steppedClock(start, tick) {
  let now = start;
  let made = 0;
  const due = new Map();
  const schedule = (call, delay) => {
    made += 1;
    // As Node's own timers do, a timer runs its call in the context that set it, the activity's among them.
    due.set(made, { at: now + delay, call: AsyncResource.bind(call) });
    return { key: made, unref() {} };
  };
  return {
    // At `tick` past the start, the clock moves 1 ms as it is read, as a real one may between two reads.
    now: () => (now === start + tick ? now++ : now),
    schedule,
    cancel: (timer) => due.delete(timer?.key),
    after: (delay) => new Promise((resolve) => { schedule(resolve, delay); }),
    next: () => {
      const [key, timer] = [...due].sort((a, b) => a[1].at - b[1].at)[0] ?? [];
      if (key === undefined) return false;
      due.delete(key);
      now = Math.max(now, timer.at);
      timer.call();
      return true;
    },
  };
}

/**
 * What `running` settles to, the clock moved on only once nothing but the clock can move: the fake
 * forge answers from files read and written synchronously, so a few turns of the event loop finish
 * everything else.
 */
async function driven(clock, running) {
  let settled = false;
  running.then(() => { settled = true; }, () => { settled = true; });
  for (;;) {
    for (let turn = 0; turn < 20; turn += 1) await new Promise((resolve) => { setImmediate(resolve); });
    if (settled) return running;
    assert.ok(clock.next(), 'the merge waits on nothing the clock moves');
  }
}

/**
 * Rule (a)'s cases, each with the forge's answers as the double times them, in milliseconds from
 * the merge's start: reads answer unknown until `mergeableFrom`; once a read begins there, each
 * permission read in it takes `permission`, and the head check takes `head`; `headUnknown` has the
 * head check read the mergeability as unknown. `commenters` is how many people beside the judge
 * comment on the pull request, each read for their permission. `waited` is how long the attempt
 * was scheduled before the worker's one slot let it start, which the Service does not count against
 * its start-to-close timeout, and `delivered` how long after the start the Service first holds a
 * heartbeat the merge sent, as it does once the heartbeat crosses the worker's own connection;
 * `lag` how long after its send the Service holds each heartbeat, and `describe` how long each read
 * of the Service takes, answering what it held as the read began. `busy` is a span in which the
 * worker runs no timer, so one due in it runs at its end. `merge.end` is v0's event, whole: the
 * reads and the time to the last, each counted from the case's own timings.
 */
const CASES = [
  {
    name: 'Codex r29 F1\'s trace on #1605: unknown through 55 s, a last read at 60 s answering mergeable, sixty serial permission reads of 59 s, and a head check of 5 s',
    mergeableFrom: 60_000, commenters: 59, permission: 59_000, head: 5_000,
    result: { outcome: 'merged' },
    // Twelve reads from 0 to 55 s, and a thirteenth from 60 s that ends after sixty reads of 59 s.
    end: { outcome: 'merged', reads: 13, elapsedMs: 60_000 + 60 * 59_000 },
    // The run ends at the merge call, after the head check's 5 s.
    took: 60_000 + 60 * 59_000 + 5_000,
  },
  {
    name: 'a read answering unknown, then a read 5 s later answering mergeable',
    mergeableFrom: 5_000, commenters: 0, permission: 0, head: 0,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 2, elapsedMs: 5_000 },
    took: 5_000,
  },
  {
    name: 'a mergeable last read, then the merge call answering unknown, then refused',
    mergeableFrom: 60_000, commenters: 0, permission: 0, head: 0, headUnknown: true,
    result: { outcome: 'refused', unknown: true },
    // The merge call's unknown answer is a read of its own, the fourteenth, at 60 s.
    end: { outcome: 'refused', reason: 'unknown', reads: 14, elapsedMs: 60_000 },
    took: 60_000,
  },
  {
    name: 'the first case\'s merge, queued on the one-slot worker behind another with its timings, scheduled 1 s after that one started',
    mergeableFrom: 60_000, commenters: 59, permission: 59_000, head: 5_000,
    // It waits out the rest of the other's 3,605 s run before its attempt starts.
    waited: 60_000 + 60 * 59_000 + 5_000 - 1_000,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 13, elapsedMs: 60_000 + 60 * 59_000 },
    took: 60_000 + 60 * 59_000 + 5_000,
  },
  {
    name: 'the second case, the Service holding the merge\'s first heartbeat only 5.1 s in, after the read before its merge call',
    mergeableFrom: 5_000, commenters: 0, permission: 0, head: 0, delivered: 5_100,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 2, elapsedMs: 5_000 },
    // The merge call waits for the Service to hold a heartbeat, reading it again a second on.
    took: 6_000,
  },
  {
    name: 'the second case on a worker too busy during a 41 s permission read to run its 24 s heartbeat timer until 45.8 s, each heartbeat held 500 ms after it is sent and each read of the Service taking 200 ms',
    mergeableFrom: 5_000, commenters: 0, permission: 41_000, head: 200, busy: [23_900, 45_800], lag: 500, describe: 200,
    result: { outcome: 'merged' },
    // The second read starts at 5 s and ends after its permission read of 41 s.
    end: { outcome: 'merged', reads: 2, elapsedMs: 5_000 + 41_000 },
    // The head check ends at 46.2 s. The merge call's own heartbeat, sent then, is not yet held at that
    // read's start, so it reads again a second after that read's 200 ms, at 47.4 s, and ends 200 ms on.
    took: 47_600,
  },
  {
    name: 'the first case on a worker busy from 3,527.9 s to 3,606 s, each heartbeat held 500 ms after it is sent and each read of the Service taking 4 s, so the read begun as the merge call sends its heartbeat answers with one sent 101 s before',
    mergeableFrom: 60_000, commenters: 59, permission: 59_000, head: 5_000, busy: [3_527_900, 3_606_000], lag: 500, describe: 4_000,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 13, elapsedMs: 60_000 + 60 * 59_000 },
    // The read begun at 3,605 s answers at 3,609 s with the heartbeat of 3,504 s; the merge call reads
    // again a second on, at 3,610 s, sees its own heartbeat of 3,605 s, and calls at 3,614 s.
    took: 3_614_000,
  },
  {
    name: 'the second case on a worker busy from 5.9 s to 51.2 s, as the merge call waits for its heartbeat to be held, each heartbeat held 500 ms after it is sent and each read of the Service taking 200 ms',
    mergeableFrom: 5_000, commenters: 0, permission: 0, head: 0, busy: [5_900, 51_200], lag: 500, describe: 200,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 2, elapsedMs: 5_000 },
    // The read again due at 6.2 s runs at 51.2 s and sees the heartbeat of 5 s, which leaves the call
    // short of the forge's minute, so it beats again at 51.4 s and calls once that is held, at 52.8 s.
    took: 52_800,
  },
  {
    name: 'the same, busy again from 52.5 s to 98 s, as it waits for the Service to hold the heartbeat it sent at 51.4 s',
    mergeableFrom: 5_000, commenters: 0, permission: 0, head: 0, busy: [5_900, 51_200], stalls: [[52_500, 98_000]], lag: 500, describe: 200,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 2, elapsedMs: 5_000 },
    // Its second wait sees the heartbeat of 51.4 s only at 98.2 s, short again, so it beats at 98.2 s
    // and calls once that is held, at 99.6 s.
    took: 99_600,
  },
  {
    name: 'the second case on a worker busy from 5.9 s to 48.8 s, so the merge call\'s own heartbeat of 5 s, seen at 49 s, leaves it exactly the forge\'s minute, on a clock that moves 1 ms as it is read at 49 s',
    mergeableFrom: 5_000, commenters: 0, permission: 0, head: 0, busy: [5_900, 48_800], tick: 49_000, lag: 500, describe: 200,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 2, elapsedMs: 5_000 },
    // The read again due at 6.2 s runs at 48.8 s and answers at 49 s with the heartbeat of 5 s, whose
    // deadline less the margin is 109 s: the call needs no fresh heartbeat, and has its whole minute.
    took: 49_001,
  },
  {
    name: 'the second case on a worker that stalls 44.9 s in every 46 s from 5.9 s, thirty-eight times, 1,706.2 s in all, inside rule (a)\'s stall bounds, so each heartbeat the merge call sends is seen only once it is short of the forge\'s minute',
    mergeableFrom: 5_000, commenters: 0, permission: 0, head: 0, stalls: Array.from({ length: 38 }, (_, n) => [5_900 + 46_000 * n, 50_800 + 46_000 * n]), lag: 500, describe: 200,
    result: { outcome: 'merged' },
    end: { outcome: 'merged', reads: 2, elapsedMs: 5_000 },
    // Each stall ends as a read of the Service runs and sees the heartbeat sent before it, short again,
    // so it beats again. The thirty-eighth ends at 1,752.8 s; the read then answers at 1,753 s, short
    // again, and the call follows once the heartbeat sent then is held, at 1,754.4 s.
    took: 1_754_400,
  },
];

/**
 * The world of one case: the card in Review, its one judge's sound marker at `HEAD` on pull request
 * 21, and the forge timed as the case gives. `atHead` runs as the merge call's head check answers,
 * and the rest go to `mergeWorld`. The Service holds a heartbeat sent just now unless `beaten` says
 * otherwise.
 */
function caseWorld({ mergeableFrom, commenters, permission, head, headUnknown = false, atHead = () => {}, busy = [0, 0], stalls = [], tick, ...given }) {
  const clock = steppedClock(NOW, tick);
  let last = false;
  const windows = [busy, ...stalls];
  const schedule = (call, delay) => {
    const at = clock.now() - NOW + delay;
    const [, to] = windows.find(([from, until]) => at >= from && at < until) ?? [];
    return clock.schedule(call, to === undefined ? delay : to - (clock.now() - NOW));
  };
  const here = mergeWorld(clockWith({
    beaten: async () => ({ details: { sent: clock.now() }, heartbeatAt: clock.now(), startedAt: NOW }),
    ...given, mergeable: 'UNKNOWN', commenters, now: clock.now,
  }, {
    pause: (delay) => new Promise((resolve) => { schedule(resolve, delay); }), timers: { schedule, cancel: clock.cancel },
    before: async (call) => {
      if (boardRead(call) && !last && clock.now() - NOW >= mergeableFrom) {
        last = true;
        here.alter((repository) => { repository.mergeable[21] = 'MERGEABLE'; });
      }
      if (last && permissionRead(call)) await clock.after(permission);
      if (headCheck(call)) {
        await clock.after(head);
        if (headUnknown) here.alter((repository) => { repository.mergeable[21] = null; });
        atHead();
      }
    },
  }));
  return { clock, here };
}

// proves R-SCHED-26
test('each case of rule (a) merges the target its claim pulled, or is refused as R-SCHED-26 gives, within the merge\'s start-to-close timeout, its heartbeats closer together than its heartbeat timeout', async () => {
  for (const { name, result, end, took, waited = 0, delivered = 0, lag = 0, describe = 0, ...timed } of CASES) {
    // The Service holds each heartbeat `lag` after the merge sends it, none before `delivered`.
    const sent = [];
    const { clock, here } = caseWorld({ ...timed, beaten: async () => {
      const holds = clock.now() - NOW >= delivered ? sent.findLast((details) => details.sent + lag <= clock.now()) : undefined;
      await clock.after(describe);
      return holds ? { details: holds, heartbeatAt: holds.sent + lag, startedAt: NOW } : { details: null, heartbeatAt: undefined, startedAt: NOW };
    } });
    // The attempt starts at `NOW`, when the worker takes it.
    const env = new MockActivityEnvironment({ startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: LIMITS.merge.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW - waited });
    const beats = [];
    env.on('heartbeat', (details) => { beats.push(clock.now()); sent.push(details); });
    assert.deepEqual(await driven(clock, env.run(here.acts.merge, TARGET)), result, name);
    const ended = clock.now();
    assert.deepEqual(here.events().filter(({ event }) => event.startsWith('merge.') && event !== 'merge.decided').map(({ event, pull, head, outcome, reason, reads, elapsedMs }) => JSON.parse(JSON.stringify({ event, pull, head, outcome, reason, reads, elapsedMs }))), [
      { event: 'merge.start', pull: 21, head: HEAD },
      { event: 'merge.end', pull: 21, head: HEAD, ...end },
    ], name);
    const merges = here.calls.filter(mergeCall);
    if (result.outcome === 'merged') {
      assert.deepEqual(merges.map(({ args }) => args), [['api', `repos/${REPO}/pulls/21/merge`, '-X', 'PUT', '-f', `sha=${HEAD}`, '-f', 'merge_method=merge']], `${name}: the target merged`);
      assert.equal(here.held().repository.pullRequests[0].merged, true, name);
      assert.equal(merges[0].timeout, FORGE_TIMEOUT, `${name}: the merge call has the forge's whole timeout`);
    } else {
      assert.deepEqual(merges, [], `${name}: no merge call`);
    }
    assert.equal(ended - NOW, took, `${name}: the run's length`);
    assert.ok(took < LIMITS.merge.startToCloseTimeout, `${name}: ${took} ms within its start-to-close timeout`);
    const gaps = [NOW, ...beats, ended].slice(1).map((at, n) => at - [NOW, ...beats][n]);
    assert.ok(beats.length > 0 && beats[0] === NOW, `${name}: it beats as it starts`);
    assert.ok(Math.max(...gaps) < LIMITS.merge.heartbeatTimeout, `${name}: a gap of ${Math.max(...gaps)} ms between heartbeats`);
  }
});

test('a merge is scheduled for one attempt under its start-to-close and heartbeat timeouts and a cancellation that waits for it, with no schedule-to-start or schedule-to-close timeout, so a merge may queue for another\'s hour', () => {
  assert.deepEqual(LIMITS.merge, { cancellationType: 'WAIT_CANCELLATION_COMPLETED', retry: { maximumAttempts: 1 }, startToCloseTimeout: 7_200_000, heartbeatTimeout: 120_000 });
});

// proves R-SCHED-26
test('a read answering a merge of the pull request at another head than its claim pulled ends the merge not merged, with no merge call, however mergeable', async () => {
  const MOVED = 'e'.repeat(40);
  const { clock, here } = caseWorld({ mergeableFrom: 5_000, commenters: 0, permission: 0, head: 0 });
  // The maker pushed while the mergeability was unknown, and the judge ruled the new head sound.
  here.alter((repository) => {
    repository.pullRequests[0].sha = MOVED;
    repository.pullRequests[0].comments.push(markerComment({ card: CARD, pull: 21, head: MOVED, body: PASSING, createdAt: '2026-10-01T13:00:00Z' }));
  });
  const env = new MockActivityEnvironment({ startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: LIMITS.merge.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW });
  assert.deepEqual(await driven(clock, env.run(here.acts.merge, TARGET)), { outcome: 'not merged' });
  const end = here.events().find(({ event }) => event === 'merge.end');
  assert.deepEqual({ outcome: end.outcome, action: end.action, reason: end.reason }, { outcome: 'not merged', action: 'merge', reason: `L2 answered pull request #21 at head ${MOVED}, after the lane pulled pull request #21 at head ${HEAD}` });
  assert.deepEqual(here.calls.filter(mergeCall), [], 'no merge call');
});

/** GitHub's refusal of a merge for the gate's own check, in the form `test/forge-contract.test.mjs` records for a failing one. */
const GATE_FAILING = { status: '405', message: 'Repository rule violations found\n\nRequired status check "rigger/gate" is failing.' };

// proves R-SCHED-171
test('the merge activity asks for a merge again after a refusal for the gate\'s check, as the lane does: it merges once the gate has passed, ends refused at a sixteenth refusal, and makes no call for another head', async () => {
  for (const { row, refusals, moved, calls, took, end } of [
    { row: 'one refusal, then a merge', refusals: 1, calls: 2, took: 30_000, end: { outcome: 'merged' } },
    // Refused more often than the bound allows, so a merge that asks for too long still ends.
    { row: 'a sixteenth refusal', refusals: 20, calls: 16, took: 450_000, end: { outcome: 'refused', context: 'rigger/gate' } },
    { row: 'one refusal, then another head its judge ruled sound', refusals: 1, moved: 'e'.repeat(40), calls: 1, took: 30_000, end: { outcome: 'not merged', action: 'merge' } },
  ]) {
    let asked = 0;
    const { clock, here } = caseWorld({
      mergeableFrom: 0, commenters: 0, permission: 0, head: 0,
      atHead: () => { asked += 1; if (asked > refusals) here.alter((repository) => { delete repository.mergeReplies; }); },
    });
    here.alter((repository) => { repository.mergeReplies = { 21: GATE_FAILING }; });
    // The maker pushes halfway through the first wait, and the judge rules the new head sound.
    if (moved !== undefined) {
      clock.after(15_000).then(() => here.alter((repository) => {
        repository.pullRequests[0].sha = moved;
        repository.pullRequests[0].comments.push(markerComment({ card: CARD, pull: 21, head: moved, body: PASSING, createdAt: '2026-10-01T13:00:00Z' }));
      }));
    }
    const env = new MockActivityEnvironment({ startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: LIMITS.merge.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW });

    assert.equal((await driven(clock, env.run(here.acts.merge, TARGET))).outcome, end.outcome, row);

    assert.equal(here.calls.filter(mergeCall).length, calls, row);
    assert.equal(clock.now() - NOW, took, `${row}: the time it waited`);
    const ends = here.events().filter(({ event }) => event === 'merge.end');
    assert.deepEqual(ends.map(({ outcome, action, context }) => JSON.parse(JSON.stringify({ outcome, action, context }))), [end], row);
  }
});

/**
 * Card 12's merge, its first `refusals` merge calls refused for the gate's check and the next, where
 * `then` is given, with the reply `then`, run to its end, and then its settle, in the one run. `later`
 * changes what the forge holds between the two. Answers what the settle answered and the world.
 */
async function settledAfter({ refusals, then, later }) {
  let asked = 0;
  const { clock, here } = caseWorld({
    mergeableFrom: 0, commenters: 0, permission: 0, head: 0,
    atHead: () => { asked += 1; if (asked > refusals) here.alter((repository) => { repository.mergeReplies = { 21: then }; }); },
  });
  here.alter((repository) => { repository.mergeReplies = { 21: GATE_FAILING }; });
  const merging = new MockActivityEnvironment({ activityId: 'merge', startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: LIMITS.merge.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW });
  // The workflow carries the merge's answer to its settle through the Service, as JSON.
  const result = JSON.parse(JSON.stringify(await driven(clock, merging.run(here.acts.merge, TARGET))));
  assert.equal(result.outcome, 'refused');
  here.alter(later);
  const settling = new MockActivityEnvironment({ activityId: 'settle', startToCloseTimeoutMs: LIMITS.settleMerge.startToCloseTimeout, currentAttemptScheduledTimestampMs: clock.now() });
  return { settled: await driven(clock, settling.run(here.acts.settleMerge, { ...TARGET, ...result })), here };
}

// proves R-SCHED-171
test('the settle of a merge that ended on its sixteenth refusal for the gate\'s check writes no column, whatever the forge shows of the pull request by then', async () => {
  for (const { row, later } of [
    { row: 'conflicting', later: (repository) => { repository.mergeable[21] = 'CONFLICTING'; } },
    { row: 'unknown mergeability', later: (repository) => { repository.mergeable[21] = 'UNKNOWN'; } },
    { row: 'mergeable still', later: () => {} },
    { row: 'a read that fails, finding no pull request', later: (repository) => { repository.pullRequests = []; } },
    { row: 'merged by a person', later: (repository) => { repository.pullRequests[0].merged = true; } },
  ]) {
    const { settled, here } = await settledAfter({ refusals: 16, then: GATE_FAILING, later });
    assert.equal(here.calls.filter(mergeCall).length, 16, row);
    assert.deepEqual(here.moves(), [], row);
    assert.equal(settled.outcome, 'kept', row);
  }
});

// proves R-SCHED-171, R-CONFLICT-1
test('the settle of a merge refused for the gate\'s check and then for a conflict moves its card to Coding', async () => {
  // GitHub's message, as `test/forge-contract.test.mjs` records it for a conflict.
  const { settled, here } = await settledAfter({
    refusals: 1, then: { status: '405', message: 'Pull Request has merge conflicts' },
    later: (repository) => { repository.mergeable[21] = 'CONFLICTING'; },
  });
  assert.equal(here.calls.filter(mergeCall).length, 2);
  assert.deepEqual(here.moves(), ['Coding']);
  assert.equal(settled.outcome, 'moved');
});

test('the `rigger-merge` worker polls its own task queue, runs one activity at a time, sends each heartbeat to the Service within a second of the last, and runs no workflow, under the identity of the bundle it is handed', async () => {
  const bundle = { code: 'the bundled workflow code' };
  const connection = { name: 'the worker\'s connection' };
  const merge = async () => {};
  const options = await mergeWorker(connection, { namespace: 'rigger-test', bundle, activities: { merge }, create: async (given) => given });
  assert.deepEqual(options, { connection, namespace: 'rigger-test', taskQueue: 'rigger-merge', activities: { merge }, identity: workerIdentity(bundle), maxConcurrentActivityTaskExecutions: 1, maxHeartbeatThrottleInterval: 1_000 });
});

// Rule (b), with the worker cut off: the Service ends a merge whose heartbeats stop reaching it a
// heartbeat timeout after the last, and its run closes, so a write made then outlives the run.
test('a merge makes no forge write while the Service does not answer whether it still awaits it, or once its cancellation says the Service no longer does, and its end is recorded failed', async () => {
  const [first, second] = CASES;
  // The clock of the case running, which its Service reads.
  let at = () => NOW;
  for (const [path, world, cancelling] of [
    ['the Service unanswered throughout the first case', { ...first, beaten: async () => undefined }, undefined],
    // As the Service does, it ends the merge a heartbeat timeout after the attempt's start, having held none.
    ['the Service holding no heartbeat of the merge throughout the second case, until it ends the merge', { ...second, beaten: async () => at() - NOW < LIMITS.merge.heartbeatTimeout && { details: null, heartbeatAt: undefined, startedAt: NOW } }, undefined],
    ['the activity timed out during the head check of the second case', second, 'TIMED_OUT'],
  ]) {
    const { mergeableFrom, commenters, permission, head, beaten } = world;
    let env;
    const { clock, here } = caseWorld({ mergeableFrom, commenters, permission, head, ...(beaten ? { beaten } : {}), atHead: () => { if (cancelling) env.cancel(cancelling); } });
    at = clock.now;
    env = new MockActivityEnvironment({ startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: LIMITS.merge.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW });
    await assert.rejects(driven(clock, env.run(here.acts.merge, TARGET)), { type: FAILURE_TYPES.ended }, path);
    assert.deepEqual(here.writes(), [], `${path}: no forge write`);
    assert.equal(here.events().find(({ event }) => event === 'merge.end')?.outcome, 'failed', `${path}: the merge's end is recorded`);
  }
});

// ARCHITECTURE.md, "The card workflow": a merge claim runs no `decide` before its merge, so the
// merge's own fresh read is the answer its settle carries out, in the run that asked for it alone.
test('a merge keeps the item and answer it merged on for its run, so that run\'s settle of it moves the card to Done, and another run\'s has nothing to carry out', async () => {
  const SETTLE = { startToCloseTimeoutMs: LIMITS.settleMerge.startToCloseTimeout, currentAttemptScheduledTimestampMs: NOW };
  const run = (runId) => ({ workflowExecution: { workflowId: 'card-12', runId } });
  const [, second] = CASES;
  const { mergeableFrom, commenters, permission, head } = second;
  const { clock, here } = caseWorld({ mergeableFrom, commenters, permission, head });
  const merging = new MockActivityEnvironment({ ...run('first'), activityId: 'merge', startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: LIMITS.merge.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW });
  const result = await driven(clock, merging.run(here.acts.merge, TARGET));
  assert.deepEqual(result, { outcome: 'merged' });
  const elsewhere = new MockActivityEnvironment({ ...run('second'), activityId: 'settle', ...SETTLE });
  await assert.rejects(elsewhere.run(here.acts.settleMerge, { ...TARGET, ...result }), { type: FAILURE_TYPES.failed }, 'another run\'s settle');
  assert.deepEqual(here.moves(), [], 'another run moves nothing');
  const settling = new MockActivityEnvironment({ ...run('first'), activityId: 'settle', ...SETTLE });
  assert.deepEqual(await settling.run(here.acts.settleMerge, { ...TARGET, ...result }), { outcome: 'moved', to: 'done' });
  assert.deepEqual(here.moves(), ['Done']);
});

// Rule (b), with the merge late or cut off: the Service ends the merge at its start-to-close timeout
// counted from when the Service started the attempt, and at its heartbeat timeout counted from the
// last heartbeat the Service holds, and the merge's write must end before both. `entered` is how
// long after the Service started the attempt the merge's code began, `head` how long its merge
// call's head check takes, `fresh` whether the Service holds each heartbeat or only the first, `lag`
// how long after its send it holds one, and `skew` how far the Service's clock runs ahead of this
// host's. A lag past the worker's second is outside what the card assumes; there the write need only
// end in time.
test('a merge\'s write ends, by its own timeout, before the Service\'s start-to-close timeout counted from when it started the attempt and its heartbeat timeout counted from the last heartbeat it holds, whatever the two clocks read, and none starts once too little of either is left', async () => {
  const [, second] = CASES;
  const { mergeableFrom, commenters, permission } = second;
  const { startToCloseTimeout: limit, heartbeatTimeout: beatLimit } = LIMITS.merge;
  const cases = [
    { name: 'heartbeats lost after the first, the write a minute in', entered: 0, head: beatLimit / 2, fresh: false, skew: 0, made: false },
    { name: 'each heartbeat held 50 s after it is sent, the write a minute in', entered: 0, head: beatLimit / 2, fresh: true, lag: 50_000, skew: 0, made: true },
    { name: 'heartbeats lost after the first, the write too late for them', entered: 0, head: beatLimit - 10_000, fresh: false, skew: 0, made: false },
    { name: 'entered 40 s before the start-to-close timeout', entered: limit - 40_000, head: 0, fresh: true, skew: 0, made: true },
    { name: 'the same, the Service\'s clock a minute ahead', entered: limit - 40_000, head: 0, fresh: true, skew: 60_000, made: true },
    { name: 'the same, the Service\'s clock a minute behind', entered: limit - 40_000, head: 0, fresh: true, skew: -60_000, made: true },
    { name: 'entered 10 s before the start-to-close timeout', entered: limit - 10_000, head: 0, fresh: true, skew: 0, made: false },
  ];
  const timeouts = {};
  for (const { name, entered, head, fresh, lag = 0, skew, made } of cases) {
    // The merge's code begins at `NOW`, on this host's clock; the Service started the attempt `entered` before.
    const startedAt = NOW - entered;
    const sent = [];
    // The heartbeat the Service last answered it holds.
    let held = null;
    const { clock, here } = caseWorld({
      mergeableFrom, commenters, permission, head,
      beaten: async () => {
        held = sent.findLast((details) => details.sent + lag <= clock.now()) ?? null;
        // Past either of its timeouts the Service has ended the attempt, and answers so.
        const beatEnds = (held === null ? startedAt : held.sent + lag) + beatLimit;
        if (clock.now() >= Math.min(startedAt + limit, beatEnds)) return false;
        return { details: held, heartbeatAt: held === null ? undefined : held.sent + lag + skew, startedAt: startedAt + skew };
      },
    });
    const env = new MockActivityEnvironment({ startToCloseTimeoutMs: limit, heartbeatTimeoutMs: beatLimit, currentAttemptScheduledTimestampMs: startedAt + skew });
    env.on('heartbeat', (details) => { if (fresh || sent.length === 0) sent.push(details); });
    const running = driven(clock, env.run(here.acts.merge, TARGET));
    if (!made) {
      await assert.rejects(running, { type: FAILURE_TYPES.ended }, name);
      assert.deepEqual(here.writes(), [], `${name}: no forge write`);
      continue;
    }
    assert.deepEqual(await running, { outcome: 'merged' }, `${name}: the merge made`);
    const [put, ...more] = here.writes();
    assert.ok(mergeCall(put) && more.length === 0, `${name}: the merge call alone`);
    // The Service's deadlines, on this host's clock: the heartbeat it holds was sent at `held.sent`.
    const closes = Math.min(startedAt + limit, held.sent + beatLimit);
    assert.ok(put.timeout < FORGE_TIMEOUT, `${name}: a timeout of ${put.timeout} ms, short of the forge's own`);
    assert.ok(put.started + put.timeout < closes, `${name}: the write ends ${closes - put.started - put.timeout} ms before the Service ends the merge`);
    timeouts[name] = put.timeout;
  }
  const skewed = Object.entries(timeouts).filter(([name]) => name.startsWith('entered 40 s') || name.startsWith('the same')).map(([, timeout]) => timeout);
  assert.deepEqual(new Set(skewed).size, 1, `the Service's clock moves no write's timeout: ${skewed.join(', ')}`);
});

// Rule (b)'s bound on the wait: where the heartbeat timeout, less the fence's margin, is itself short
// of the forge's timeout, no fresh heartbeat gives the write the whole of it, so the merge confirms
// its heartbeat once and writes with what that heartbeat leaves. The Service here answers each read
// with the newest heartbeat the merge sent, and stops answering after `ANSWERED` reads, so a merge
// that confirms again and again ends refused rather than running for good.
test('a merge whose heartbeat timeout leaves its write less than the forge\'s timeout confirms its heartbeat once and writes with what that heartbeat leaves, never confirming again for a timeout no heartbeat could give', async () => {
  const [, second] = CASES;
  const { mergeableFrom, commenters, permission, head } = second;
  const beatLimit = 30_000;
  const ANSWERED = 20;
  const sent = [];
  let reads = 0;
  const { clock, here } = caseWorld({
    mergeableFrom, commenters, permission, head,
    beaten: async () => {
      reads += 1;
      if (reads > ANSWERED) return undefined;
      const held = sent.at(-1);
      return { details: held, heartbeatAt: held.sent, startedAt: NOW };
    },
  });
  const env = new MockActivityEnvironment({ startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: beatLimit, currentAttemptScheduledTimestampMs: NOW });
  env.on('heartbeat', (details) => { sent.push(details); });
  assert.deepEqual(await driven(clock, env.run(here.acts.merge, TARGET)), { outcome: 'merged' });
  assert.equal(reads, 1, 'the Service read once, for the write\'s own heartbeat');
  const [put, ...more] = here.writes();
  assert.ok(mergeCall(put) && more.length === 0, 'the merge call alone');
  assert.ok(put.timeout < FORGE_TIMEOUT, `a timeout of ${put.timeout} ms, short of the forge's own`);
  assert.ok(put.started + put.timeout < sent.at(-1).sent + beatLimit, 'the write ends before the heartbeat it confirmed runs out');
});
