// ABOUTME: Proves L3's activities on a real Temporal dev server: no forge write outlives the run that
// claimed the card, the Service ends a killed worker's activity, and a worker polls under its identity.

// No test here declares `// proves`: card #1747 checked `R-SAFE-11`, `R-SAFE-12` and `R-STATE-55`,
// and none states these behaviours. The card's mutation table shows each test discriminates.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { Client } from '@temporalio/client';

import { LIMITS } from '../src/scheduling/activities.mjs';
import { activityAwaited, clientConnection, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { activitiesWorld, CARD } from './activities-world.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { fileNamespace, runDevServer, temporalCli } from './temporal-dev-server.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

/** The start-to-close timeout a test sets where it waits for the Service to end an activity, in milliseconds. */
const SHORT = 4_000;

/**
 * How late the Service may record a timer that is due, in milliseconds. A judgment: of the
 * dev server's timers measured here, the latest was under a millisecond late.
 */
const TIMER_LAG = 1_000;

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

/** A worker on `taskQueue` running `acts` for as long as `use` runs, which then has `release` end what it holds, so a failure cannot hang it. */
async function working(taskQueue, acts, use, release = () => {}) {
  const worker = await temporalWorker(worked, { namespace, taskQueue, bundle, activities: acts });
  return worker.runUntil(async () => {
    try { await use(); }
    finally { release(); }
  });
}

/** One step of the test-only workflow: activity `name` under the limits the source exports for it, with `set` in their place. */
const step = (name, set = {}) => ({ name, input: { card: CARD }, limits: { ...LIMITS[name], ...set } });

/** Starts the test-only workflow over `steps` on `taskQueue`, which names the workflow too, and reads its history as the Service writes it. */
async function started(taskQueue, steps) {
  const handle = await new Client({ connection, namespace }).workflow.start('inTurn', { taskQueue, workflowId: taskQueue, args: [steps] });
  /** The first event of the run carrying one of `attributes`, waited for on the Service's own long poll. */
  const event = async (...attributes) => {
    let nextPageToken;
    do {
      const page = await connection.workflowService.getWorkflowExecutionHistory({ namespace, execution: { workflowId: taskQueue, runId: handle.firstExecutionRunId }, waitNewEvent: true, nextPageToken });
      const found = page.history.events.find((each) => attributes.some((name) => each[name]));
      if (found) return { ...found, at: Number(found.eventTime.seconds) * 1_000 + found.eventTime.nanos / 1e6 };
      nextPageToken = page.nextPageToken;
    } while (nextPageToken?.length > 0);
    return undefined;
  };
  return { handle, event };
}

/** The event that closes a run, however it ends. */
const CLOSED = ['Completed', 'Failed', 'Canceled', 'Terminated', 'TimedOut'].map((ended) => `workflowExecution${ended}EventAttributes`);

/** A promise a test settles, and whether it reached it. */
function held() {
  const gate = Promise.withResolvers();
  const reached = Promise.withResolvers();
  return { release: gate.resolve, reached: reached.promise, hold: () => { reached.resolve(); return gate.promise; } };
}

/** A world whose `changeColumn` holds the forge call `holding` picks, and a promise of that activity's end in the worker. */
function holdingWorld(holding) {
  const gate = held();
  const settled = Promise.withResolvers();
  let changing = false;
  const here = activitiesWorld({
    awaited: (activity) => activityAwaited(connection, { namespace, ...activity }),
    before: (call) => (changing && holding(call) ? gate.hold() : undefined),
  });
  const acts = { ...here.acts, changeColumn: async (input) => {
    changing = true;
    try { return await here.acts.changeColumn(input); }
    finally { settled.resolve(); }
  } };
  return { here, acts, gate, settled: settled.promise };
}

// Host reason: wiring; the Service's cancellation of a run meets the activity it waits for.
// Ordinary decision counterpart: test/activities.test.mjs :: each activity is scheduled under its class's limits: one attempt, no heartbeat timeout, and a cancellation that waits for it to end.
test('a run cancelled while its column change holds a forge write closes only once that write has ended, and none starts after', SETTLES_WITHIN, async () => {
  const { here, acts, gate } = holdingWorld(({ side }) => side !== 'read');
  await working('cancelled', acts, async () => {
    const { handle, event } = await started('cancelled', [step('decide'), step('changeColumn')]);
    await gate.reached;
    // The CLI is the second client.
    temporalCli(temporal.address, namespace, 'workflow', 'cancel', '--workflow-id', handle.workflowId);
    await event('activityTaskCancelRequestedEventAttributes');
    const { closeTime } = await handle.describe();
    assert.equal(closeTime, undefined, 'the run waits for the write it holds');
    gate.release();
    const closed = await event(...CLOSED);
    const writes = here.writes();
    assert.equal(writes.length, 1, 'the held write is the only one');
    for (const call of here.calls) assert.ok(call.ended <= closed.at, `a forge call ended ${call.ended - closed.at} ms after the run closed`);
    assert.deepEqual(here.moves(), [here.config.board.columns.coding], 'and the write it waited for was made');
  }, gate.release);
});

// Host reason: wiring; the guard asks the real Service of a run it timed out or a person terminated.
// Ordinary decision counterpart: test/activities.test.mjs :: no forge write starts once the Service no longer awaits the activity or its time is up, and one that starts is bounded by that time.
test('a column change held at a read makes no forge write once its run has closed, whether the Service timed it out or a person terminated the run', SETTLES_WITHIN, async () => {
  for (const [ending, set, end] of [
    ['timed-out', { startToCloseTimeout: SHORT }, () => {}],
    ['terminated', {}, (handle) => temporalCli(temporal.address, namespace, 'workflow', 'terminate', '--workflow-id', handle.workflowId)],
  ]) {
    const { here, acts, gate, settled } = holdingWorld(({ side }) => side === 'read');
    await working(ending, acts, async () => {
      const { handle, event } = await started(ending, [step('decide'), step('changeColumn', set)]);
      await gate.reached;
      end(handle);
      assert.ok(await event(...CLOSED), `${ending}: the run closed`);
      gate.release();
      await settled;
      assert.deepEqual(here.writes(), [], `${ending}: no forge write`);
      assert.deepEqual(here.moves(), [], `${ending}: the card stays where it was`);
    }, gate.release);
  }
});

// Host reason: a real deadline; the Service's own start-to-close timer ends the activity of a process SIGKILL ended.
// Ordinary decision counterpart: test/activities.test.mjs :: each activity is scheduled under its class's limits: one attempt, no heartbeat timeout, and a cancellation that waits for it to end.
test('the Service ends a killed worker\'s activity within its start-to-close timeout of the kill', SETTLES_WITHIN, async () => {
  for (const [name, steps, holdAt] of [
    ['decide', [step('decide', { startToCloseTimeout: SHORT })], 1],
    // `decide` makes three forge calls for a Ready card, so the fourth is the column change's first.
    ['changeColumn', [step('decide'), step('changeColumn', { startToCloseTimeout: SHORT })], 4],
  ]) {
    const taskQueue = `killed-${name.toLowerCase()}`;
    const child = spawn(process.execPath, [fileURLToPath(new URL('./activity-worker.mjs', import.meta.url)), JSON.stringify({ address: temporal.address, namespace, taskQueue, holdAt })], { stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
      const says = async (line) => assert.equal((await lines.next()).value, line, `${name}: the worker's process`);
      await says('polling');
      const { handle, event } = await started(taskQueue, steps);
      await says('holding');
      const scheduled = await handle.describe();
      assert.deepEqual(scheduled.raw.pendingActivities.map(({ activityType }) => activityType.name), [name], 'the activity held is the one under test');
      const ended = once(child, 'exit');
      const killed = Date.now();
      assert.ok(child.kill('SIGKILL'));
      assert.deepEqual(await ended, [null, 'SIGKILL']);
      const timedOut = await event('activityTaskTimedOutEventAttributes');
      assert.ok(timedOut.at > killed && timedOut.at - killed <= SHORT + TIMER_LAG, `${name}: ended ${timedOut.at - killed} ms after the kill`);
      await handle.terminate();
    } finally {
      child.kill('SIGKILL');
    }
  }
});

// Host reason: wiring; the identity the Service reports for a polling worker.
// Ordinary decision counterpart: test/activities.test.mjs :: a worker's identity is Rigger's version and the SHA-256 of its bundle's code.
test('a polling worker\'s identity on its task queue is Rigger\'s version and the hash of the bundle it loaded', SETTLES_WITHIN, async () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  await working('identity', activitiesWorld().acts, async () => {
    const { handle } = await started('identity', [step('decide')]);
    assert.deepEqual(await handle.result(), { action: 'dispatch', code: 'work-owed' });
    const described = JSON.parse(temporalCli(temporal.address, namespace, 'task-queue', 'describe', '--task-queue', 'identity', '--output', 'json'));
    const polling = described.pollers.filter(({ taskQueueType }) => taskQueueType === 'workflow');
    assert.deepEqual([...new Set(polling.map(({ identity }) => identity))], [`rigger-${version}-${createHash('sha256').update(bundle.code).digest('hex')}`]);
  });
});
