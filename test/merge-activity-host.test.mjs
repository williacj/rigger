// ABOUTME: Proves L3's merge activity on a real Temporal dev server: a cancelled run waits for its
// merge and a closed one leaves it no write, the Service ends a killed worker's merge, and the
// `rigger-merge` worker runs one merge at a time.

// The tests of a cancelled or closed run and of a killed worker declare no `// proves`: card #1748
// names them among the tests with no requirement to claim, on the terms card #1747 gave for those
// behaviours, and its mutation table shows each discriminates. The test of two merges proves `R-SCHED-15`.

import { clockWith } from './loop-clock.mjs';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { Client } from '@temporalio/client';

import { LIMITS } from '../src/scheduling/activities.mjs';
import { activityBeat, clientConnection, mergeWorker, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { headCheck, mergeCall, mergeWorld, TARGET } from './merge-world.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { fileNamespace, runDevServer, temporalCli } from './temporal-dev-server.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

/** The heartbeat timeout a test sets where it waits for the Service to end a merge, in milliseconds. */
const SHORT = 4_000;

/**
 * A start-to-close timeout for a merge held past it. Its write fence closes the merge's writes its
 * margin before this passes, so the time half of the fence may stop the write alone, whatever the
 * Service answers.
 */
const WRITABLE = 20_000;

/**
 * How long a merge has run when its worker is killed, in milliseconds, so the Service has had its
 * heartbeats. A judgment: several of its beats, which come at a fifth of its heartbeat timeout.
 */
const RUNNING_FOR = 2_000;

/** The Service's names, in its API's numbers: timeouts of type TIMEOUT_TYPE_START_TO_CLOSE and TIMEOUT_TYPE_HEARTBEAT. */
const START_TO_CLOSE = 1;
const HEARTBEAT = 4;

let temporal;
let namespace;
let bundle;
let connection;
let worked;

before(async () => {
  const server = runDevServer();
  namespace = await fileNamespace(server, import.meta.url);
  temporal = { address: server.address, tls: false };
  bundle = await workflowBundle(fileURLToPath(new URL('./activity-workflow.mjs', import.meta.url)));
  connection = await clientConnection(temporal, {});
  worked = await workerConnection(temporal, {});
});

after(async () => {
  await connection?.close();
  await worked?.close();
});

/** A worker on `taskQueue` running the test-only workflow, and, where `merge` is given, the `rigger-merge` worker running it, for as long as `use` runs, which then has `release` end what it holds. */
async function working(taskQueue, merge, use, release = () => {}) {
  const workflows = await temporalWorker(worked, { namespace, taskQueue, bundle, activities: {} });
  const merging = merge === undefined ? undefined : await mergeWorker(worked, { namespace, bundle, activities: { merge } });
  const using = async () => {
    try { await use(); }
    finally { release(); }
  };
  return workflows.runUntil(merging === undefined ? using : () => merging.runUntil(using));
}

/** The test-only workflow's one step: the merge of the target, on the step's task queue `rigger-merge`, under the limits the source exports for it with `set` in their place. */
const merging = (set = {}) => [{ name: 'merge', input: TARGET, taskQueue: 'rigger-merge', limits: { ...LIMITS.merge, ...set } }];

/** A run's history, as the Service writes it: `event(attributes, where)` is its first event carrying those attributes of which `where` holds, waited for on the Service's own long poll, or undefined where the run closes without one. */
function historyOf(workflowId, runId) {
  return async (attributes, where = () => true) => {
    let nextPageToken;
    do {
      const page = await connection.workflowService.getWorkflowExecutionHistory({ namespace, execution: { workflowId, runId }, waitNewEvent: true, nextPageToken });
      const found = page.history.events.find((each) => each[attributes] && where(each[attributes]));
      if (found) return { ...found[attributes], id: String(found.eventId), at: Number(found.eventTime.seconds) * 1_000 + found.eventTime.nanos / 1e6 };
      nextPageToken = page.nextPageToken;
    } while (nextPageToken?.length > 0);
    return undefined;
  };
}

/** Starts the test-only workflow over `steps` on `taskQueue`, which names the workflow too. */
async function started(taskQueue, steps, options = {}) {
  const handle = await new Client({ connection, namespace }).workflow.start('inTurn', { taskQueue, workflowId: taskQueue, args: [steps], ...options });
  return { handle, event: historyOf(taskQueue, handle.firstExecutionRunId) };
}

/** Starts the test-only workflow `workflowId` over `steps` on `taskQueue` from the `temporal` CLI, a client in a process of its own. */
function startedByCli(workflowId, steps, taskQueue = workflowId) {
  temporalCli(temporal.address, namespace, 'workflow', 'start', '--type', 'inTurn', '--task-queue', taskQueue, '--workflow-id', workflowId, '--input', JSON.stringify(steps));
  return { handle: new Client({ connection, namespace }).workflow.getHandle(workflowId), event: historyOf(workflowId, undefined) };
}

/** Waits `ms` by the Service's own clock: for it to end a run no worker takes, at that run's timeout. */
async function elapsed(named, ms) {
  const { event } = await started(`${named}-clock`, [], { workflowRunTimeout: ms });
  assert.ok(await event('workflowExecutionTimedOutEventAttributes'));
}

/** The Service's end of the merge in the run `event` reads, by a timeout of `type`, and the limit of that type in milliseconds, as the run's history holds it. */
async function timedOut(event, type, limitOf) {
  const scheduled = await event('activityTaskScheduledEventAttributes', ({ activityType }) => activityType.name === 'merge');
  const ended = await event('activityTaskTimedOutEventAttributes', ({ scheduledEventId }) => String(scheduledEventId) === scheduled.id);
  assert.equal(ended?.failure.timeoutFailureInfo?.timeoutType, type, `the Service ended the merge by a timeout of type ${type}`);
  const { seconds, nanos } = limitOf(scheduled);
  return { ...ended, limit: Number(seconds) * 1_000 + nanos / 1e6 };
}

/** A promise a test settles, and whether it reached it. */
function held() {
  const gate = Promise.withResolvers();
  const reached = Promise.withResolvers();
  return { release: gate.resolve, reached: reached.promise, hold: () => { reached.resolve(); return gate.promise; } };
}

/** Whether the merge reached its head check, held at `gate`, before `handle`'s run closed: a merge with no head check to hold ends its run instead. */
const reachedBeforeClose = (gate, handle) => Promise.race([gate.reached.then(() => true), handle.result().then(() => false, () => false)]);

/**
 * What each merge world in this file runs on: this host's clock, the merge's own waits, among them
 * its write's wait for the Service to hold the heartbeat it sent, and this file's Service.
 */
const onService = () => clockWith({ now: Date.now }, { pause: undefined, beaten: (activity) => activityBeat(connection, { namespace, ...activity }) });

/** The merge world on this file's Service, whose merge holds its head check at `gate`, and a promise of that merge's end in the worker. */
function holdingWorld(gate) {
  const settled = Promise.withResolvers();
  const here = mergeWorld({
    ...onService(),
    before: (call) => (headCheck(call) ? gate.hold() : undefined),
  });
  const merge = async (input) => {
    try { return await here.acts.merge(input); }
    finally { settled.resolve(); }
  };
  return { here, merge, settled: settled.promise };
}

// Host reason: wiring; the Service's cancellation of a run meets the merge it waits for.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: a merge is scheduled for one attempt under its start-to-close and heartbeat timeouts and a cancellation that waits for it, with no schedule-to-start or schedule-to-close timeout, so a merge may queue for another's hour.
test('a run cancelled during its merge\'s head check closes only once the merge has ended, and no forge call of the merge is in progress at its close or starts after it', SETTLES_WITHIN, async () => {
  const gate = held();
  const { here, merge } = holdingWorld(gate);
  await working('cancelled', merge, async () => {
    const { handle, event } = await started('cancelled', merging());
    assert.ok(await reachedBeforeClose(gate, handle), 'the merge reached its head check while its run was open');
    assert.deepEqual(here.calls.filter(mergeCall), [], 'the merge call has not begun');
    // The CLI is the second client.
    temporalCli(temporal.address, namespace, 'workflow', 'cancel', '--workflow-id', handle.workflowId);
    await event('activityTaskCancelRequestedEventAttributes');
    const { closeTime } = await handle.describe();
    assert.equal(closeTime, undefined, 'the run waits for the merge it holds');
    gate.release();
    const closed = await event('workflowExecutionCompletedEventAttributes');
    assert.ok(closed, 'the run closed as its merge ended');
    for (const call of here.calls) assert.ok(call.ended !== undefined && call.ended <= closed.at, `a forge call ${call.args[1]} was in progress ${call.ended === undefined ? 'still' : `${call.ended - closed.at} ms`} after the run closed`);
  }, gate.release);
});

// Host reason: wiring; the real Service closes a run on its merge's start-to-close timeout while the merge's worker lives on, and the merge's write fence, by its time or by the Service's answer, keeps it from writing after.
// Ordinary decision counterpart: test/activities.test.mjs :: no forge write starts once the Service no longer awaits the activity or its time is up, and one that starts is bounded by that time.
test('a merge whose head check is held past its start-to-close timeout makes no forge write once its run has closed, its worker alive', SETTLES_WITHIN, async () => {
  const gate = held();
  const { here, merge, settled } = holdingWorld(gate);
  await working('timed-out', merge, async () => {
    // The CLI starts the run, so the test reaches the Service from a process of its own.
    const { handle, event } = startedByCli('timed-out', merging({ startToCloseTimeout: WRITABLE }));
    assert.ok(await reachedBeforeClose(gate, handle), 'the merge reached its head check while its run was open');
    const { limit } = await timedOut(event, START_TO_CLOSE, ({ startToCloseTimeout }) => startToCloseTimeout);
    assert.equal(limit, WRITABLE);
    const { failure } = await event('workflowExecutionFailedEventAttributes');
    assert.equal(failure.cause.timeoutFailureInfo.timeoutType, START_TO_CLOSE, 'that timeout closed the run');
    gate.release();
    await settled;
    assert.deepEqual(here.writes(), [], 'no forge write');
  }, gate.release);
});

/**
 * The heartbeat timeout a test sets where the merge's write is in flight when the Service ends the
 * merge, in milliseconds: long enough that the merge's write fence still admits a write once the
 * merge starts, and short enough that the test waits for the Service briefly.
 */
const IN_FLIGHT = 30_000;

/** A forge call ended at its `timeout`, as L0 ends one: the forge makes nothing of it. */
const endedAtTimeout = ({ timeout }) => new Promise((_, reject) => { setTimeout(() => reject(new Error(`the call ran past its timeout of ${timeout} ms, and L0 ended it`)), timeout).unref(); });

// Host reason: a real deadline; the real Service ends a merge whose heartbeats stop reaching it, and closes its run, while its merge call is in flight in a worker that lives on.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: a merge's write ends, by its own timeout, before the Service's start-to-close timeout counted from when it started the attempt and its heartbeat timeout counted from the last heartbeat it holds, whatever the two clocks read, and none starts once too little of either is left.
test('a merge whose heartbeats stop reaching the Service while its merge call is held has that call ended before its run closes, and the forge merges nothing after', SETTLES_WITHIN, async () => {
  const gate = held();
  const settled = Promise.withResolvers();
  const here = mergeWorld({
    ...onService(),
    // The merge's first heartbeat and the one its write sends reach the Service, and its timer sends no other.
    timers: { schedule: () => ({}), cancel: () => {} },
    before: (call) => (mergeCall(call) ? Promise.race([gate.hold(), endedAtTimeout(call)]) : undefined),
  });
  const merge = async (input) => {
    try { return await here.acts.merge(input); }
    finally { settled.resolve(); }
  };
  await working('in-flight', merge, async () => {
    // The CLI starts the run, so the test reaches the Service from a process of its own.
    const { handle } = startedByCli('in-flight', merging({ heartbeatTimeout: IN_FLIGHT }));
    assert.ok(await reachedBeforeClose(gate, handle), 'the merge call began while its run was open');
    // The merge call is held until the run has closed, however it closed.
    await handle.result().catch(() => {});
    gate.release();
    await settled.promise;
    assert.notEqual(here.held().repository.pullRequests[0].merged, true, 'no merge after the run closed');
    const [put] = here.calls.filter(mergeCall);
    assert.ok(put.timeout < IN_FLIGHT, `the merge call's timeout of ${put.timeout} ms`);
  }, gate.release);
});

/**
 * A start-to-close timeout for a merge whose code begins late, and how late, in milliseconds: the
 * Service has started the attempt, and the worker runs the merge's code only `LATE` on, as a worker
 * busy or paused does. Late enough that what is left is short of the write fence's margin.
 */
const LATE_LIMIT = 25_000;
const LATE = 21_000;

// Host reason: a real deadline; the real Service counts a merge's start-to-close timeout from when it started the attempt, before the worker's code began, and closes the run at it while the merge's worker lives on.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: a merge's write ends, by its own timeout, before the Service's start-to-close timeout counted from when it started the attempt and its heartbeat timeout counted from the last heartbeat it holds, whatever the two clocks read, and none starts once too little of either is left.
test('a merge whose code begins late in its attempt makes no forge write the Service\'s start-to-close timeout outlives, and the forge merges nothing after its run closes', SETTLES_WITHIN, async () => {
  const gate = held();
  const settled = Promise.withResolvers();
  const here = mergeWorld({
    ...onService(),
    before: (call) => (mergeCall(call) ? Promise.race([gate.hold(), endedAtTimeout(call)]) : undefined),
  });
  const merge = async (input) => {
    try {
      // Waits by the Service's own clock before the merge's code begins.
      await elapsed('late-entry', LATE);
      return await here.acts.merge(input);
    } finally { settled.resolve(); }
  };
  await working('late', merge, async () => {
    // The CLI starts the run, so the test reaches the Service from a process of its own.
    const { handle } = startedByCli('late', merging({ startToCloseTimeout: LATE_LIMIT }));
    // A merge call that began is held until the run has closed, however it closed.
    await handle.result().catch(() => {});
    gate.release();
    await settled.promise;
    assert.notEqual(here.held().repository.pullRequests[0].merged, true, 'no merge after the run closed');
  }, gate.release);
});

// Host reason: wiring; the real Service observes lost heartbeats after SIGKILL ends the worker process.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: a merge is scheduled for one attempt under its start-to-close and heartbeat timeouts and a cancellation that waits for it, with no schedule-to-start or schedule-to-close timeout, so a merge may queue for another's hour.
test('after SIGKILL ends the worker, the Service ends its merge by heartbeat timeout', SETTLES_WITHIN, async () => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./merge-worker.mjs', import.meta.url)), JSON.stringify({ address: temporal.address, namespace })], { stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    const says = async (line) => assert.equal((await lines.next()).value, line, 'the worker\'s process');
    await says('polling');
    await working('killed', undefined, async () => {
      const { handle, event } = await started('killed', merging({ heartbeatTimeout: SHORT }));
      await says('holding');
      const described = await handle.describe();
      assert.deepEqual(described.raw.pendingActivities.map(({ activityType }) => activityType.name), ['merge'], 'the merge is the activity held');
      await elapsed('killed', RUNNING_FOR);
      const ended = once(child, 'exit');
      const killed = Date.now();
      assert.ok(child.kill('SIGKILL'));
      assert.ok(child.killed, 'the kill signal was sent to the worker');
      assert.deepEqual(await ended, [null, 'SIGKILL']);
      const timeout = await timedOut(event, HEARTBEAT, ({ heartbeatTimeout }) => heartbeatTimeout);
      assert.equal(timeout.limit, 4_000, 'the scheduled heartbeat timeout in milliseconds');
      assert.ok(timeout.at > killed, 'the Service ended the merge after the kill');
      const attempt = await event('activityTaskStartedEventAttributes',
        ({ scheduledEventId }) => String(scheduledEventId) === String(timeout.scheduledEventId));
      assert.equal(attempt?.attempt, 1, 'the Service ended the first merge attempt');
      const closed = await event('workflowExecutionFailedEventAttributes');
      assert.ok(BigInt(closed?.workflowTaskCompletedEventId ?? 0) > BigInt(timeout.id),
        'the workflow acted on the terminal merge event before failing');
      assert.equal(String(closed.failure.activityFailureInfo?.scheduledEventId), String(timeout.scheduledEventId),
        'that merge failed the workflow');
      assert.equal(closed.failure.cause?.timeoutFailureInfo?.timeoutType, HEARTBEAT, 'the heartbeat timeout closed the run');
    });
  } finally {
    child.kill('SIGKILL');
  }
});

// Host reason: wiring; the Service hands the one-slot `rigger-merge` worker a second merge only once its first has ended.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: the `rigger-merge` worker polls its own task queue, runs one activity at a time, sends each heartbeat to the Service within a second of the last, and runs no workflow, under the identity of the bundle it is handed.
// proves R-SCHED-15
test('two merges started at once on the `rigger-merge` worker run one after the other: the second begins only once the first has ended', SETTLES_WITHIN, async () => {
  const gate = held();
  const first = holdingWorld(gate);
  const second = mergeWorld(onService());
  const runs = [];
  let taken = 0;
  const merge = async (input) => {
    const run = { began: Date.now() };
    runs.push(run);
    taken += 1;
    try { return await (taken === 1 ? first.merge : second.acts.merge)(input); }
    finally { run.ended = Date.now(); }
  };
  await working('serial', merge, async () => {
    const one = await started('serial-1', merging(), { taskQueue: 'serial' });
    await gate.reached;
    // The CLI starts the second merge: a second client, in a process of its own.
    const two = startedByCli('serial-2', merging(), 'serial');
    await two.event('activityTaskScheduledEventAttributes');
    // A worker with a second slot would take the second merge within this time.
    await elapsed('serial', RUNNING_FOR);
    assert.equal(runs.length, 1, 'the second merge waits while the first is held');
    gate.release();
    assert.deepEqual(await one.handle.result(), { outcome: 'merged' });
    assert.deepEqual(await two.handle.result(), { outcome: 'merged' });
  }, gate.release);
  assert.equal(runs.length, 2);
  assert.ok(runs[1].began >= runs[0].ended, `the second merge began ${runs[0].ended - runs[1].began} ms before the first ended`);
  const interval = (world) => world.events().filter(({ event }) => event === 'merge.start' || event === 'merge.end').map(({ ts }) => Date.parse(ts));
  const [[firstStart, firstEnd], [secondStart]] = [interval(first.here), interval(second)];
  assert.ok(firstStart <= firstEnd && secondStart >= firstEnd, 'the event record holds no two merges overlapping');
});
