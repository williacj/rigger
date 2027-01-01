// ABOUTME: Proves L3's Dispatch activities on a real Temporal dev server and real processes: however a
// dispatch ends, cancelled, terminated, cut off, stopped or signalled, no process of its groups is
// left; a cancelled run waits for its groups and its workspace; a second attempt starts only once the
// first's processes have ended; one judge's start leaves another's alone; and the heartbeat values
// are read live, for each dispatch as `decide` answers it.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { setInterval } from 'node:timers/promises';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { statSync } from 'node:fs';
import { lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { Client } from '@temporalio/client';
import { Context } from '@temporalio/activity';
import { MockActivityEnvironment } from '@temporalio/testing';

import rigger from '../rigger.config.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { DISPATCH_LIMITS, LIMITS } from '../src/scheduling/activities.mjs';
import { EXIT_BOUND } from '../src/substrate/process.mjs';
import { clientConnection, serviceContact, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { LEAST_HEARTBEAT_INTERVAL } from '../src/config/validate.mjs';
import { liveHeartbeat } from '../src/config/live.mjs';
import { activitiesWorld, CARD } from './activities-world.mjs';
import { alive, fixture, processState, until } from './process-fixtures.mjs';
import { closesAfter } from './workflow-observation.mjs';
import { temporalRelay } from './temporal-relay.mjs';
import { fileNamespace, runDevServer, temporalCli } from './temporal-dev-server.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { workspaces } from '../src/substrate/worktrees.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { escalationDirectoryHandle, judgeDirectoryHandle, removeCardDirectories, workspaceHandle } from '../src/execution/workspace.mjs';
import { workerActivities } from '../src/scheduling/workers.mjs';
import { clonedFromOrigin, gitIn } from './git-repository.mjs';
import { workersWorld } from './workers-world.mjs';
import { makeScratch, removeScratch } from '../src/execution/workspace.mjs';
import { whenElapsed } from '../src/substrate/process.mjs';
import { repositoryAt } from './git-repository.mjs';
import { foldersIn } from './scratch-folders.mjs';
import { renameSync } from 'node:fs';
import { delimiter, dirname } from 'node:path';
import { historyOf as serviceHistory, onClient, runsOf, serviceTemporalNow } from './service-consumer.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { standInAgent } from './stub-claude.mjs';
import { consumerHolding } from './claim-world.mjs';
import { COLUMNS, FIELDS, KINDS as VERB_KINDS, PROJECT, REPO, card, consumerConfig } from './verb-consumer.mjs';

/** The heartbeat values in force for each dispatch here, but the live settings' own: the least timeout and interval the validator admits. */
const HEARTBEAT = Object.freeze({ timeout: 10_000, interval: 1_000 });

/** How long `R-STATE-50` gives L1 to end a group once the dispatch has been asked to end, beside the interval it takes to hear of it, in milliseconds. */
const ENDING = 60_000;

/** How late a slow host delivers each `SIGKILL`: two stages of it, one after the other, outlast the heartbeat timeout, and each is within `KILL_BOUND`. */
const SLOW_KILL = 6_000;

/** The heartbeat W2's run cut off while prepared reads: an interval near its timeout, in milliseconds. */
const PREPARED = Object.freeze({ timeout: 20_000, interval: 18_000 });

/** A test's own bound: the longest row's bound, with the minutes a run of the host tier may take to set up and tear down. A judgment. */
const SETTLES_WITHIN = { timeout: 600_000 };

/** The Service's names, in its API's numbers: a timeout of type TIMEOUT_TYPE_HEARTBEAT. */
const HEARTBEAT_TIMEOUT = 4;

/** A kind whose maker runs the one step `install` first, and whose judges are two agents. */
const KINDS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'architect'], provisioning: ['install'] } };

/** The worker process each test here runs: it cuts off, stops and signals only that. */
const WORKER = fileURLToPath(new URL('./dispatch-worker.mjs', import.meta.url));

let server;
let namespace;
let connection;
let bundle;

before(async () => {
  server = runDevServer();
  namespace = await fileNamespace(server, import.meta.url);
  connection = await clientConnection({ address: server.address, tls: false }, {});
  bundle = await workflowBundle(fileURLToPath(new URL('./activity-workflow.mjs', import.meta.url)));
});

/** What ends with the file rather than with a test: the processes of an execution more than one test observes. */
const atFileEnd = [];

after(async () => {
  for (const end of atFileEnd) await end();
  await connection?.close();
});

/**
 * The lines of the step every dispatch here runs, in the workspace that holds it: a process in its
 * group, one outside the group working in the workspace, and one descended from it outside both,
 * each a `tail` that runs until killed, with its pid in `$here/<name>.pid`. The step waits on them.
 */
const LEAVING = [
  ': > "$here/hold"',
  'echo $$ > "$here/command.pid"',
  '/usr/bin/tail -f "$here/hold" &',
  'echo $! > "$here/member.pid"',
  ...[['working', ''], ['descendant', 'chdir "/" or die;']].map(([name, move]) => `/usr/bin/perl -e 'use POSIX (); POSIX::setsid() >= 0 or die; ${move} open(my $f, ">", "$ARGV[0]/${name}.tmp") or die; print $f $$; close $f; rename "$ARGV[0]/${name}.tmp", "$ARGV[0]/${name}.pid" or die; exec "/usr/bin/tail", "-f", "$ARGV[0]/hold"' "$here" &`),
  'wait',
].join('\n');

/** The names of the processes `LEAVING` starts, the command's own shell first. */
const LEFT = ['command', 'member', 'working', 'descendant'];

/** What the worker's world hands L2: the step `install` running `path`, under `timeout` where given, the attempt's first step, and two judges' roles. */
const stepWorld = (path, timeout) => ({
  kinds: KINDS,
  handed: { provisioning: { install: { run: `'${path}'`, required: true, ...(timeout === undefined ? {} : { timeout }) } }, outcomes: [] },
});

/** The workflow's steps for a dispatch of the attempt's first step, on `taskQueue` where given. */
const stepping = (taskQueue) => [
  { name: 'decide', input: { card: CARD }, limits: LIMITS.decide },
  { name: 'prepareWorkspace', input: { card: CARD }, limits: DISPATCH_LIMITS.prepareWorkspace },
  { name: 'dispatchStep', input: { card: CARD }, limits: DISPATCH_LIMITS.dispatchStep, decided: { beyond: DISPATCH_LIMITS.dispatchStep.startToCloseTimeout }, taskQueue },
];

/** Group ending, as the workflow runs it outside a cancelled scope. */
const ENDING_GROUPS = { name: 'endGroups', input: { card: CARD }, limits: DISPATCH_LIMITS.endGroups };

/**
 * A scene for one dispatch: directories of its own, the step `LEAVING` in its workspace, a relay to
 * the dev server where `relay` is set, and a worker process on task queue `name` reaching the
 * Service through it. Each process the scene leaves, the worker included, is killed, and its
 * directories removed, at the end of `t`: the test, or a scope outliving it, by the pid it recorded.
 */
async function scene(t, name, { relay: relayed = false, slowKill, holdChanges, failStartRead, stepTimeout, config, heartbeat = HEARTBEAT, world, workspaceMade = true } = {}) {
  const root = realpathSync.native(temporaryDirectory(`rigger-dispatch-${name}-`, { context: t }));
  const state = join(root, 'state');
  const workspace = join(root, 'workspace');
  const judges = join(root, 'judges');
  const contacts = join(root, 'contacts');
  for (const directory of [state, judges, ...(workspaceMade ? [workspace] : [])]) mkdirSync(directory, { recursive: true });
  writeFileSync(contacts, '');
  const command = workspaceMade ? fixture(workspace, 'command', LEAVING) : undefined;
  const relay = relayed ? await temporalRelay(server.address) : undefined;
  if (relay) t.after(() => relay.close());
  const options = { address: relay?.address ?? server.address, namespace, taskQueue: name, world: world ?? stepWorld(command, stepTimeout), state, workspace, judges, contacts, heartbeat, config, slowKill, holdChanges, failStartRead };
  const started = startWorker(t, options);
  t.after(() => { for (const pid of left(workspace)) if (alive(pid)) process.kill(pid, 'SIGKILL'); });
  await started.says('polling');
  return { ...started, root, state, workspace, contacts, relay, options };
}

/** A worker process over `options`, killed at the test's end, and a reader of what it says. */
function startWorker(t, options) {
  const child = spawn(process.execPath, [WORKER, JSON.stringify(options)], { stdio: ['pipe', 'pipe', 'inherit'] });
  t.after(async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = t.joinWorker && once(child, 'exit');
    child.kill('SIGKILL');
    if (exited) await exited;
  });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  return { child, says: async (line) => assert.equal((await lines.next()).value, line, 'the worker process says where it is') };
}

/** The pid of each process `LEAVING` left in `workspace` that has recorded it. */
const left = (workspace) => LEFT.map((name) => join(workspace, `${name}.pid`)).filter(existsSync).map((path) => Number(readFileSync(path, 'utf8')));

/**
 * The pids `LEAVING` started in `workspace`, by name, once each runs its `tail` and L1's record in
 * `state` names those outside the group as the dispatch's, so that an end of it reaches them.
 */
async function ready(t, workspace, state) {
  await until(() => LEFT.every((name) => existsSync(join(workspace, `${name}.pid`))), t);
  const pids = Object.fromEntries(LEFT.map((name) => [name, Number(readFileSync(join(workspace, `${name}.pid`), 'utf8'))]));
  await until(() => ['member', 'working', 'descendant'].every((name) => spawnSync('/bin/ps', ['-p', String(pids[name]), '-o', 'ucomm='], { encoding: 'utf8' }).stdout.trim() === 'tail'), t);
  await until(() => {
    const tracked = readGroups(state).flatMap((entry) => (entry.tracked ?? []).map(({ pid }) => pid));
    return [pids.working, pids.descendant].every((pid) => tracked.includes(pid));
  }, t);
  return pids;
}

/** When the last of `pids` was seen gone, looked at once per turn of the event loop. */
async function goneAt(t, pids) {
  await until(() => pids.every((pid) => !alive(pid)), t);
  return Date.now();
}


/** The last confirmed contact with the Service the worker recorded in `contacts` at or before `by`. */
const lastContact = (contacts, by = Infinity) => Math.max(...readFileSync(contacts, 'utf8').split('\n').filter(Boolean).map(Number).filter((at) => at <= by));

/** A run's history, as the Service writes it: `event(attributes, where)` is its first event carrying those attributes of which `where` holds, waited for on the Service's own long poll, or undefined where the run closes without one. */
function historyOf(workflowId, runId, signal) {
  return async (attributes, where = () => true) => {
    let nextPageToken;
    do {
      const read = () => connection.workflowService.getWorkflowExecutionHistory({ namespace, execution: { workflowId, runId }, waitNewEvent: true, nextPageToken });
      signal?.throwIfAborted();
      const page = signal ? await connection.withAbortSignal(AbortSignal.any([signal]), read) : await read();
      signal?.throwIfAborted();
      const found = page.history.events.find((each) => each[attributes] && where(each[attributes]));
      if (found) return { ...found[attributes], id: String(found.eventId), at: Number(found.eventTime.seconds) * 1_000 + found.eventTime.nanos / 1e6 };
      nextPageToken = page.nextPageToken;
    } while (nextPageToken?.length > 0);
    return undefined;
  };
}

/** Starts the test-only workflow over `steps`, with group ending for a cancelled run's timed-out dispatch, under workflow id `workflowId`, on `taskQueue`. */
async function started(workflowId, steps, taskQueue = workflowId) {
  const handle = await new Client({ connection, namespace }).workflow.start('inTurn', { taskQueue, workflowId, args: [steps, ENDING_GROUPS] });
  return { handle, event: historyOf(workflowId, handle.firstExecutionRunId) };
}

/** The scheduling of activity `name` in the run `event` reads, with its heartbeat timeout in milliseconds. */
async function scheduled(event, name) {
  const found = await event('activityTaskScheduledEventAttributes', ({ activityType }) => activityType.name === name);
  const duration = (value) => (value === null || value === undefined ? undefined : Number(value.seconds) * 1_000 + value.nanos / 1e6);
  return { ...found, heartbeat: duration(found.heartbeatTimeout) };
}

/** Waits `ms` by the Service's own clock: for it to end a run no worker takes, at that run's timeout. */
async function elapsed(named, ms, signal) {
  const handle = await new Client({ connection, namespace }).workflow.start('inTurn', { taskQueue: `${named}-clock`, workflowId: `${named}-clock`, args: [[]], workflowRunTimeout: ms });
  assert.ok(await historyOf(handle.workflowId, handle.firstExecutionRunId, signal)('workflowExecutionTimedOutEventAttributes'));
}

/** Ends the run of `handle` from the CLI, a second client that reaches the dev server directly. */
const ending = (handle, how) => temporalCli(server.address, namespace, 'workflow', how, '--workflow-id', handle.workflowId);

/** The Service's end of activity `name` by its heartbeat timeout, in the run `event` reads. */
async function heartbeatTimedOut(event, name) {
  const { id } = await event('activityTaskScheduledEventAttributes', ({ activityType }) => activityType.name === name);
  const ended = await event('activityTaskTimedOutEventAttributes', ({ scheduledEventId }) => String(scheduledEventId) === id);
  assert.equal(ended?.failure.timeoutFailureInfo?.timeoutType, HEARTBEAT_TIMEOUT, `the Service ended ${name} by its heartbeat timeout`);
  return ended;
}

/** Each row's measured time and bound, in milliseconds, written to standard error for the journal. */
const measured = (row, took, bound) => {
  process.stderr.write(`# ${JSON.stringify({ row, took: Math.round(took), bound: Math.round(bound) })}\n`);
  assert.ok(took <= bound, `${row}: every process gone ${Math.round(took)} ms after its count starts, past its bound of ${bound} ms`);
};

/**
 * A first attempt whose worker process SIGKILL ended once the processes `LEAVING` started ran, in a
 * scene named `name` whose processes `scope` ends: the scene, its run's history, the pids it left,
 * and when the kill was sent.
 */
async function killedAttempt(t, name, scope = t) {
  const here = await scene(scope, name);
  const { event } = await started(here.options.taskQueue, stepping());
  const pids = await ready(t, here.workspace, here.state);
  const exited = once(here.child, 'exit');
  const at = Date.now();
  here.child.kill('SIGKILL');
  await exited;
  return { ...here, event, pids, at };
}

/**
 * The one execution of a killed first attempt that two tests observe, D45 rule 3.3: the SIGKILL row
 * reads the Service's end of its dispatch, and the second-attempt test's step row the processes it
 * left. Whichever test reaches it first starts it, and each reads it for itself. Its processes
 * outlive that test, so the file's end ends what is left of them.
 */
let firstAttempt;
const firstAttemptKilled = (t) => (firstAttempt ??= killedAttempt(t, 'first-attempt', { after: (end) => atFileEnd.push(end) }));

/** Asserts the Service ended the dispatch in the run `event` reads by its heartbeat timeout within row E7's bound of the last contact `contacts` holds at or before `at`, and answers that contact. */
async function endedByHeartbeat(row, event, contacts, at) {
  const ended = await heartbeatTimedOut(event, 'dispatchStep');
  const contact = lastContact(contacts, at);
  const [took, bound] = [Math.round(ended.at - contact), HEARTBEAT.timeout + HEARTBEAT.interval + ENDING];
  process.stderr.write(`# ${JSON.stringify({ row: `${row} end`, took, bound })}\n`);
  assert.ok(took <= bound, `${row}: the Service ended the dispatch ${took} ms after its last contact, past the bound of ${bound} ms`);
  return contact;
}

// No `// proves` on E7 to E9 or the kill: `R-STATE-50`'s rows are E1 to E6.

// Host reason: wiring; the Service's cancel and terminate reach a real worker's dispatch, which has L1 end its real groups.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a cancelled dispatch has L1 end its group at once, heartbeats on while L1 ends it, keeps the output L1 settled with, and leaves as the cancellation only once L1 has settled
// proves R-STATE-50
test('E1 and E2: a dispatch whose run is cancelled or terminated leaves no process of its groups within the interval and 60 seconds', SETTLES_WITHIN, async (t) => {
  // The third: L0's first read of the group's start times, as L1 ends it, fails, under a step timeout past the bound.
  for (const [row, how, failStartRead] of [['E1', 'cancel', false], ['E2', 'terminate', false], ['E1 with a failed read', 'cancel', true]]) {
    const here = await scene(t, `${row.toLowerCase().replaceAll(' ', '-')}-${how}`, failStartRead ? { failStartRead, stepTimeout: HEARTBEAT.interval + ENDING + 14_000 } : {});
    const { handle, event } = await started(here.options.taskQueue, stepping());
    const pids = await ready(t, here.workspace, here.state);
    const asked = Date.now();
    ending(handle, how);
    measured(row, await goneAt(t, Object.values(pids)) - asked, HEARTBEAT.interval + ENDING);
    if (failStartRead) assert.ok(existsSync(`${here.state}.start-read-failed`), `${row}: a read of the group's start times failed`);
    assert.ok(await event(how === 'cancel' ? 'workflowExecutionCanceledEventAttributes' : 'workflowExecutionTerminatedEventAttributes'), `${row}: the run was ended by its ${how}`);
  }
  await recordUnreadableAtCancel(t);
});

/**
 * A dispatch whose L1 record of process groups cannot be read from its cancel until its stop has
 * killed the group, and whose sink refuses the kills L1 records: it ends its running command's
 * group by what L1 holds of it, leaves as the cancellation before the command's timeout, the
 * worker's log says which kill went unrecorded, and no error escapes it.
 */
async function recordUnreadableAtCancel(t) {
  // The sink refuses the kills L1 records as it ends the group, and the worker's log is kept. The
  // record is read, then written back, at the first refused kill, the sign that L1's stop has
  // started and killed, and not before, so the stop starts with the record unreadable.
  let refused = 0;
  let observe = () => {};
  let restore = () => {};
  let unreadableAtStop;
  const log = [];
  const logger = Object.fromEntries(['trace', 'debug', 'info', 'warn', 'error', 'log'].map((level) => [level, (...args) => log.push(args.join(' '))]));
  const refuses = (event) => {
    if (event !== 'recorded.killed') return false;
    refused += 1;
    observe();
    restore();
    return true;
  };
  const caught = [];
  const hear = (error) => caught.push(error);
  process.on('uncaughtException', hear);
  process.on('unhandledRejection', hear);
  t.after(() => { process.off('uncaughtException', hear); process.off('unhandledRejection', hear); });
  const dir = realpathSync.native(temporaryDirectory('rigger-dispatch-unreadable-'));
  const state = join(dir, 'state');
  const path = join(dir, 'workspace');
  mkdirSync(state);
  mkdirSync(path);
  const maker = { role: 'engineer', agent: 'engineer.md', timeout: 600_000, instruction: 'dispatch: <the dispatch id>' };
  const here = activitiesWorld({
    facts: async () => () => ({ action: 'dispatch', code: 'work-owed', why: 'a maker is owed', maker }),
    now: Date.now,
    refuses,
    dispatching: {
      state, now: Date.now, contact: async () => true, workspace: async () => ({ path }),
      role: async () => ({ command: '/bin/sh', args: ['-c', 'echo $$ > group; : > ready; exec /usr/bin/tail -f ready'], cwd: path, workspace: path, env: {}, timeout: HEARTBEAT.interval + ENDING }),
    },
  });
  const env = new MockActivityEnvironment({ heartbeatTimeoutMs: HEARTBEAT.timeout }, { logger });
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  const result = env.run(here.dispatches.dispatchRole, { card: CARD, interval: HEARTBEAT.interval }).catch((failure) => failure);
  await until(() => existsSync(join(path, 'ready')) && readGroups(state).length === 1, t);
  const group = Number(readFileSync(join(path, 'group'), 'utf8'));
  t.after(() => { if (alive(group)) process.kill(group, 'SIGKILL'); });
  const file = join(state, 'groups.json');
  const original = readFileSync(file);
  writeFileSync(file, '{');
  observe = () => { unreadableAtStop ??= readFileSync(file, 'utf8') === '{'; };
  restore = () => writeFileSync(file, original);
  const asked = Date.now();
  env.cancel(); // The record stays unreadable until L1's stop has killed the group.
  const failure = await result;
  assert.equal(failure.name, 'CancelledFailure', 'the record unreadable at the cancel: it leaves as the cancellation');
  assert.ok(refused > 0, 'the premise: the sink refused a kill L1 recorded');
  assert.equal(unreadableAtStop, true, 'the premise: the record was still unreadable when L1\'s stop killed the group');
  assert.ok(log.some((line) => line.includes('recorded.killed')), `the record unreadable at the cancel: the worker's log does not say which kill went unrecorded: ${JSON.stringify(log)}`);
  measured('E1 with the record unreadable', Date.now() - asked, HEARTBEAT.interval + ENDING);
  assert.equal(alive(group), false, 'the record unreadable at the cancel: the command is alive');
  assert.deepEqual(caught.map(String), [], 'the record unreadable at the cancel: no error escaped the dispatch');
  assert.equal(here.events().some((each) => each.event === 'dispatch.timeout'), false, 'the record unreadable at the cancel: L1 waited for the command\'s timeout');
}

// Check what the child received, independently of the reader's path.
function checkWriter(row, here, handle) {
  const writer = JSON.parse(here.child.spawnargs.at(-1));
  assert.equal(writer.taskQueue, handle.workflowId, `${row}: writer queue`);
  assert.equal(writer.contacts, join(here.root, 'contacts'), `${row}: writer contacts`);
  assert.equal(here.contacts, writer.contacts, `${row}: reader contacts`);
}

// Each interruption owns its teardown. Drain even the hooks registered by
// temporaryDirectory during cleanup, retaining failures from every peer.
async function interruptions(testContext, rows, observe) {
  const results = await Promise.allSettled(rows.map(async ([row, ...args]) => {
    const hooks = [];
    const errors = [];
    const controller = new AbortController();
    const scope = {
      signal: AbortSignal.any([testContext.signal, controller.signal]),
      after: (hook) => hooks.push(hook),
      joinWorker: true,
      cancel: () => controller.abort(),
    };
    try {
      assert.equal(await observe(scope, row, ...args), row);
    } catch (error) {
      errors.push(error);
    }
    for (const hook of hooks) {
      try { await hook(); } catch (error) { errors.push(error); }
    }
    return { row, errors };
  }));
  const failures = results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
  for (const [row] of rows) {
    const matches = results.filter(({ value }) => value?.row === row);
    if (matches.length !== 1) failures.push(new Error(`${row}: missing or repeated result`));
    for (const { value: { errors } } of matches) {
      if (errors.length) failures.push(new AggregateError(errors, `${row}: ${errors.join(', ')}`));
    }
  }
  if (failures.length) throw new AggregateError(failures, failures.join('\n'));
}

// A failed clock must interrupt its sibling's Service long poll before
// the worker and the relay go away.
async function bothClocks(t, ...clocks) {
  const results = await Promise.allSettled(clocks.map(async (clock) => {
    try { return await clock; } catch (error) { t.cancel(); throw error; }
  }));
  const errors = results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
  if (errors.length) throw new AggregateError(errors, errors.join(', '));
  return results[0].value;
}

// Host reason: wiring; a real worker cut off from the Service by a relay ends its dispatch's real groups by its own reads.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a dispatch whose reads have not reached the Service for its heartbeat timeout has L1 end its group, and leaves only once the SDK delivers its end.
// proves R-STATE-50
test('E3 to E6: a dispatch cut off from the Service, by a relay refusing or holding, whose run is cancelled or terminated, leaves no process of its groups within its bound', SETTLES_WITHIN, async (t) => {
  await interruptions(t, [['E3', 'refuse', 'cancel'], ['E4', 'refuse', 'terminate'], ['E5', 'hold', 'cancel'], ['E6', 'hold', 'terminate']], async (t, row, cut, how) => {
    const here = await scene(t, `${row.toLowerCase()}-${cut}-${how}`, { relay: true });
    const { handle } = await started(here.options.taskQueue, stepping());
    assert.equal(handle.workflowId, `${row.toLowerCase()}-${cut}-${how}`);
    checkWriter(row, here, handle);
    const event = historyOf(handle.workflowId, handle.firstExecutionRunId, t.signal);
    const pids = await ready(t, here.workspace, here.state);
    const cutAt = Date.now();
    here.relay[cut]();
    // The worker's calls reach the relay and no further before the run is ended.
    await until(() => (cut === 'refuse' ? here.relay.state.refused : here.relay.state.withheld) > 0, t);
    const asked = Date.now();
    ending(handle, how);
    const gone = await goneAt(t, Object.values(pids));
    // The later of interval plus 60 s after the end, and timeout plus interval plus 60 s after last contact, counted from the end.
    const contact = lastContact(here.contacts, cutAt);
    measured(row, gone - asked, Math.max(HEARTBEAT.interval + ENDING, contact + HEARTBEAT.timeout + HEARTBEAT.interval + ENDING - asked));
    if (how === 'terminate') {
      assert.ok(await event('workflowExecutionTerminatedEventAttributes'), `${row}: the run was terminated while the worker was cut off`);
    } else {
      // The cancelled run waits for group ending, which runs once the worker reaches the Service again.
      await heartbeatTimedOut(event, 'dispatchStep');
      const { closeTime } = await handle.describe();
      assert.equal(closeTime, undefined, `${row}: the cancelled run waits for group ending`);
    }
    assert.ok((cut === 'refuse' ? here.relay.state.refused : here.relay.state.withheld) > 0, `${row}: the worker's call through the relay was ${cut === 'refuse' ? 'refused' : 'held'} before the run was ended`);
    here.relay.pass();
    if (how === 'cancel') {
      const { id } = await event('activityTaskScheduledEventAttributes', ({ activityType }) => activityType.name === 'endGroups');
      assert.ok(await event('activityTaskCompletedEventAttributes', ({ scheduledEventId }) => String(scheduledEventId) === id), `${row}: group ending ran`);
      assert.ok(await event('workflowExecutionCanceledEventAttributes'), `${row}: and the run closed cancelled`);
    }
    return row;
  });
});

// Host reason: a real deadline; the Service's heartbeat timeout ends a dispatch its worker cannot reach, stops or loses.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: each Dispatch activity is scheduled with one attempt and a cancellation that waits for it, a dispatch under the heartbeat timeout `decide` read and a start-to-close past its step's or role's, and group ending under a start-to-close past 60 seconds alone.
test('E7, E8 and a killed worker: the Service ends the dispatch by its heartbeat timeout no later than that timeout, the interval and 60 seconds after its last contact, and the worker that comes back leaves no process of its groups within its bound', SETTLES_WITHIN, async (t) => {
  await interruptions(t, [['E7'], ['E8']], async (t, row) => {
    const here = await scene(t, row.toLowerCase(), { relay: row === 'E7' });
    const { handle } = await started(here.options.taskQueue, stepping());
    assert.equal(handle.workflowId, row.toLowerCase());
    checkWriter(row, here, handle);
    const event = historyOf(handle.workflowId, handle.firstExecutionRunId, t.signal);
    const { heartbeat } = await scheduled(event, 'dispatchStep');
    assert.equal(heartbeat, HEARTBEAT.timeout, `${row}: the dispatch was scheduled under the heartbeat timeout decide read`);
    const pids = await ready(t, here.workspace, here.state);
    const at = Date.now();
    if (row === 'E7') {
      here.relay.refuse();
      assert.equal(here.relay.state.mode, 'refusing', 'E7: the relay cuts traffic');
    } else {
      assert.ok(here.child.kill('SIGSTOP'), 'E8: sent SIGSTOP');
      await until(() => processState(here.child.pid).startsWith('T'), t);
    }
    // Time the interruption from the established cut or stop, independently
    // of the dispatch's earlier last contact. Both Service events must arrive.
    const interrupted = performance.now();
    const contact = await bothClocks(t,
      endedByHeartbeat(row, event, here.contacts, at),
      elapsed(row.toLowerCase(), HEARTBEAT.timeout, t.signal),
    );
    assert.ok(performance.now() - interrupted > HEARTBEAT.timeout, `${row}: interruption must outlast the heartbeat timeout`);
    const back = Date.now();
    if (row === 'E7') {
      here.relay.pass();
      assert.equal(here.relay.state.mode, 'passing', 'E7: the relay passes traffic again');
    } else {
      assert.ok(here.child.kill('SIGCONT'), 'E8: sent SIGCONT');
      await until(() => {
        const state = processState(here.child.pid);
        assert.ok(state && !state.startsWith('Z'), 'E8: the worker is alive');
        return !state.startsWith('T');
      }, t);
    }
    const gone = await goneAt(t, Object.values(pids));
    if (row === 'E7') measured(row, gone - contact, HEARTBEAT.timeout + HEARTBEAT.interval + ENDING);
    else measured(row, gone - back, HEARTBEAT.interval + ENDING);
    return row;
  });
  // The killed worker's row observes the first attempt the second-attempt test observes, and starts none of its own.
  const killed = await firstAttemptKilled(t);
  assert.equal((await scheduled(killed.event, 'dispatchStep')).heartbeat, HEARTBEAT.timeout, 'SIGKILL: the dispatch was scheduled under the heartbeat timeout decide read');
  // Row E7's bound, counted from the last contact the worker recorded before the kill.
  await endedByHeartbeat('SIGKILL', killed.event, killed.contacts, killed.at);
});

// Host reason: wiring; L0's exit cleanup on a real signal to a real worker process.
// Ordinary decision counterpart: test/exit-budget.test.mjs :: dispatch descendant decisions preserve identities, endings, isolation and the known escape
test('E9: a worker process sent SIGTERM leaves no process of its dispatch\'s groups within EXIT_BOUND', SETTLES_WITHIN, async (t) => {
  const here = await scene(t, 'e9');
  await started(here.options.taskQueue, stepping());
  const pids = await ready(t, here.workspace, here.state);
  const exited = once(here.child, 'exit');
  const signalled = Date.now();
  here.child.kill('SIGTERM');
  measured('E9', await goneAt(t, Object.values(pids)) - signalled, EXIT_BOUND);
  await exited;
});

// Host reason: a real deadline; groups slower to end than the heartbeat timeout, under the Service's own cancellation.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a cancelled dispatch has L1 end its group at once, heartbeats on while L1 ends it, keeps the output L1 settled with, and leaves as the cancellation only once L1 has settled
// Deterministic counterpart, for W2 while prepared: test/dispatch-stop.test.mjs :: a command a dispatch's preparation started, still running as the card's group ending runs, is ended by it, its kill recorded
// Deterministic counterpart, for W2 while prepared, the dispatch the card's group ending stops: test/dispatch-activities.test.mjs :: a maker's dispatch whose card's group ending has ended the git its role's preparation started starts no command once the preparation returns, and settles without completing as ran
// proves R-STATE-50
test('W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended', SETTLES_WITHIN, async (t) => {
  for (const row of ['W1', 'W2']) {
    const here = await scene(t, row.toLowerCase(), { relay: row === 'W2', slowKill: SLOW_KILL });
    const { handle, event } = await started(here.options.taskQueue, stepping());
    const pids = await ready(t, here.workspace, here.state);
    if (row === 'W2') here.relay.refuse();
    const asked = Date.now();
    ending(handle, 'cancel');
    if (row === 'W2') {
      await heartbeatTimedOut(event, 'dispatchStep');
      assert.ok(Object.values(pids).some(alive), 'W2: a process of the dispatch\'s groups still runs as the relay passes again');
      here.relay.pass();
    }
    const ended = await closesAfter({ connection, namespace, handle, signal: t.signal },
      Object.values(pids), row, alive, asked + HEARTBEAT.timeout);
    const took = ended - asked;
    // The premise: the groups outlasted the heartbeat timeout, which the activity heartbeats through.
    assert.ok(took > HEARTBEAT.timeout, `${row}: the groups took ${took} ms to end, no longer than the heartbeat timeout`);
    process.stderr.write(`# ${JSON.stringify({ row, took })}\n`);
    assert.ok(await event('workflowExecutionCanceledEventAttributes'), `${row}: the run closed cancelled`);
  }
  for (const variant of ['the relay passing before group ending', 'cut off throughout']) await cutOffWhilePrepared(t, variant);
});

/**
 * W2's run, cut off and timed out while the maker's role is still prepared, its git read running,
 * before L1 has started its command: the Service ends the dispatch, and the run's group ending ends
 * the preparation's git, which L1 recorded as the dispatch's group, before the run closes
 * cancelled; the preparation then returns, and the dispatch starts no command. In `variant` 'the
 * relay passing before group ending', the relay passes again before the run's group ending runs on
 * the dispatch's own worker. In 'cut off throughout', the dispatch's worker stays cut off until the
 * dispatch settles, and the run, its group ending included, runs on a second worker in this process
 * over the same dispatch activities, which reaches the Service directly.
 */
async function cutOffWhilePrepared(t, variant) {
  const throughout = variant === 'cut off throughout';
  // Each step of the scene, by the host's clock, to standard error, so a failing run shows the order.
  const trace = (what, fields = {}) => process.stderr.write(`# w2-prepared ${JSON.stringify({ at: new Date().toISOString(), variant, what, ...fields })}\n`);
  const serviceAt = (found) => (found === undefined ? undefined : new Date(found.at).toISOString());
  const relay = await temporalRelay(server.address);
  t.after(() => relay.close());
  const worker = await workerConnection({ address: relay.address, tls: false }, {});
  t.after(() => worker.close());
  const dir = realpathSync.native(temporaryDirectory('rigger-dispatch-w2-prepared-'));
  const state = join(dir, 'state');
  const path = join(dir, 'workspace');
  mkdirSync(state);
  mkdirSync(path);
  const preparing = Promise.withResolvers();
  const release = Promise.withResolvers();
  // A git that runs until it is killed, as the preparation's read of the repository.
  const git = fixture(path, 'git', 'echo $$ > "$here/git.pid"\nexec /usr/bin/tail -f "$here/git.pid"');
  let gitPid;
  t.after(() => { if (gitPid !== undefined && alive(gitPid)) process.kill(gitPid, 'SIGKILL'); });
  // The worker's own stop of the dispatch kills slowly: each SIGKILL it sends is delivered only once
  // the run has closed. The run's group ending kills at once.
  const closed = Promise.withResolvers();
  let groupEnding = false;
  // Whether the preparation's git ran as the run's group ending first started: read on the worker
  // that runs it, so no later delivery of the run's history decides it.
  let runningAtEnding;
  const host = { ...realHost, signal(target, name) {
    if (name !== 'SIGKILL' || groupEnding) return realHost.signal(target, name);
    closed.promise.then(() => { try { realHost.signal(target, name); } catch { /* It has ended. */ } });
    return true;
  } };
  t.after(() => closed.resolve());
  const maker = { role: 'engineer', agent: 'engineer.md', timeout: 600_000, instruction: 'dispatch: <the dispatch id>' };
  const here = activitiesWorld({
    answer: { action: 'dispatch', code: 'work-owed', why: 'a maker is owed', maker },
    now: Date.now,
    // An interval near the timeout, so the worker finds itself cut off no sooner than the Service times it out.
    readHeartbeat: async () => PREPARED,
    dispatching: {
      state, now: Date.now, host, workspace: async () => ({ path }), contact: (limit) => serviceContact(worker, { limit }),
      role: async ({ stopping, sink }) => {
        const { cancellationSignal } = Context.current();
        stopping.signal.addEventListener('abort', () => trace('the dispatch\'s stop aborted'), { once: true });
        cancellationSignal.addEventListener('abort', () => trace('the SDK delivered the cancel'), { once: true });
        const read = workspaces({ repository: path, git, stopping, emitter: sink.emitter({ layer: 'L0' }) }).registered().catch(() => {});
        await until(() => existsSync(join(path, 'git.pid')) && Number(readFileSync(join(path, 'git.pid'), 'utf8')) > 1, t);
        gitPid = Number(readFileSync(join(path, 'git.pid'), 'utf8'));
        preparing.resolve();
        await read;
        await release.promise;
        trace('the preparation returns', { stopped: stopping.signal.aborted, cancelDelivered: cancellationSignal.aborted });
        return { command: '/bin/sh', args: ['-c', ': > after-ending'], cwd: path, workspace: path, env: {}, timeout: 30_000 };
      },
    },
  });
  const taskQueue = throughout ? 'w2-prepared-cut' : 'w2-prepared';
  const roleSettled = Promise.withResolvers();
  const dispatchRole = async (input) => {
    try {
      const settled = await here.dispatches.dispatchRole(input);
      trace('dispatchRole settled', { settled });
      return settled;
    } catch (failure) {
      trace('dispatchRole failed', { failure: failure.message });
      throw failure;
    } finally { roleSettled.resolve(); }
  };
  const endGroups = async (input) => {
    groupEnding = true;
    runningAtEnding ??= gitPid !== undefined && alive(gitPid);
    trace('group ending starts', { gitRuns: runningAtEnding });
    try { return await here.dispatches.endGroups(input); } finally { groupEnding = false; trace('group ending settles'); }
  };
  const activities = { ...here.acts, ...here.dispatches, dispatchRole, endGroups };
  const w = await temporalWorker(worker, { namespace, taskQueue, bundle, activities });
  // Cut off throughout, the run is on a second worker's task queue, and only the dispatch on the first's.
  const runQueue = throughout ? 'w2-prepared-direct' : taskQueue;
  const direct = throughout ? await workerConnection({ address: server.address, tls: false }, {}) : undefined;
  if (direct !== undefined) t.after(() => direct.close());
  const second = throughout ? await temporalWorker(direct, { namespace, taskQueue: runQueue, bundle, activities }) : undefined;
  const drive = async () => {
    const steps = stepping();
    steps[2] = { name: 'dispatchRole', input: { card: CARD }, limits: DISPATCH_LIMITS.dispatchRole, decided: { beyond: DISPATCH_LIMITS.dispatchRole.startToCloseTimeout }, ...(throughout ? { taskQueue } : {}) };
    const { handle, event: history } = await started(runQueue, steps);
    // Cut off throughout, the run's history reaches this test only once the run has closed, so the
    // second worker's group ending has run before the test reads the dispatch's timeout.
    const event = async (name, ...args) => {
      const answer = await history(name, ...args);
      if (throughout && name === 'activityTaskTimedOutEventAttributes') trace('the timeout delivered once the run closed', { serviceAt: serviceAt(await history('workflowExecutionCanceledEventAttributes')) });
      return answer;
    };
    await preparing.promise;
    await beats(t, handle, 'dispatchRole', 1);
    assert.ok(alive(gitPid), 'the premise: the preparation\'s git runs as the relay is cut');
    relay.refuse();
    trace('the relay refuses');
    await until(() => relay.state.refused > 0, t);
    ending(handle, 'cancel');
    trace('the run is asked to cancel');
    trace('the Service timed out dispatchRole', { serviceAt: serviceAt(await heartbeatTimedOut(event, 'dispatchRole')) });
    if (!throughout) {
      assert.ok(alive(gitPid), 'the premise: the preparation\'s git still runs as the relay passes again');
      relay.pass();
      trace('the relay passes');
    }
    const scheduledEnding = await event('activityTaskScheduledEventAttributes', (a) => a.activityType.name === 'endGroups');
    trace('the Service scheduled group ending', { serviceAt: serviceAt(scheduledEnding) });
    assert.ok(scheduledEnding, `W2 while prepared, ${variant}: group ending was scheduled`);
    await until(() => runningAtEnding !== undefined, t);
    assert.equal(runningAtEnding, true, `the premise, W2 while prepared, ${variant}: the preparation's git still runs as group ending starts`);
    const cancelledClose = await event('workflowExecutionCanceledEventAttributes');
    trace('the run closed cancelled', { serviceAt: serviceAt(cancelledClose) });
    assert.ok(cancelledClose, `W2 while prepared, ${variant}: the run closed cancelled`);
    const runningAtClose = alive(gitPid);
    closed.resolve();
    trace('the preparation is released');
    release.resolve();
    await roleSettled.promise;
    if (throughout) {
      // Passing again only once the dispatch has settled, so the first worker can shut down.
      relay.pass();
      trace('the relay passes');
    }
    for (const { ts, layer, event: name, dispatch } of here.events()) trace('recorded', { ts, layer, event: name, dispatch });
    // The maker's command, where it started, wrote `after-ending`: the file's change time is its start.
    trace('after-ending', existsSync(join(path, 'after-ending')) ? { present: true, written: statSync(join(path, 'after-ending')).mtime.toISOString() } : { present: false });
    assert.equal(runningAtClose, false, `W2 while prepared, ${variant}: the preparation's git ran on after the Service closed the cancelled run`);
  };
  // A scene that fails anywhere releases the preparation and lets the relay pass again, so the
  // dispatch settles, the first worker can shut down and the failure reaches the runner.
  const driven = () => drive().finally(() => { closed.resolve(); release.resolve(); relay.pass(); });
  await (second === undefined ? w.runUntil(driven) : second.runUntil(() => w.runUntil(driven)));
  assert.equal(existsSync(join(path, 'after-ending')), false, `W2 while prepared, ${variant}: the maker wrote after the Service closed the cancelled run`);
}

// Host reason: wiring; the Service's cancellation of a run meets a workspace change no heartbeat carries.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: each Dispatch activity is scheduled with one attempt and a cancellation that waits for it, a dispatch under the heartbeat timeout `decide` read and a start-to-close past its step's or role's, and group ending under a start-to-close past 60 seconds alone.
test('W3 and W4: a run cancelled during a workspace preparation or removal closes only after the workspace\'s last change is made', SETTLES_WITHIN, async (t) => {
  for (const [row, name, what] of [['W3', 'prepareWorkspace', 'preparation'], ['W4', 'removeWorkspace', 'removal']]) {
    const here = await scene(t, row.toLowerCase(), { holdChanges: true, workspaceMade: row === 'W4' });
    const { handle, event } = await started(here.options.taskQueue, [
      { name: 'decide', input: { card: CARD }, limits: LIMITS.decide },
      { name, input: { card: CARD }, limits: DISPATCH_LIMITS[name] },
    ]);
    await here.says(`holding ${what}`);
    ending(handle, 'cancel');
    await event('activityTaskCancelRequestedEventAttributes');
    assert.equal((await handle.describe()).closeTime, undefined, `${row}: the run waits for the ${what}`);
    here.child.stdin.write('go\n');
    const closed = await event('workflowExecutionCompletedEventAttributes') ?? await event('workflowExecutionCanceledEventAttributes');
    const [change] = readFileSync(`${here.workspace}.changes`, 'utf8').trim().split('\n').map((line) => Number(line.split(' ')[1]));
    assert.ok(closed && closed.at >= change, `${row}: the run closed ${closed && Math.round(change - closed.at)} ms before the ${what}'s change`);
    assert.equal(existsSync(here.workspace), what === 'preparation', `${row}: the ${what} was made`);
  }
});

// Host reason: wiring; real processes a dead engine's attempt left, ended by the next attempt's L1 before it starts.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a dispatch names its attempt to L1: the judges of one run the same one, and a later run's judge or an attempt's maker another.
// proves R-STATE-51
test('a card\'s second attempt starts no process until the first attempt\'s process in its group, the one outside it working in its directory, and the one descended from it outside both, have all ended', SETTLES_WITHIN, async (t) => {
  for (const how of ['a step', 'a role']) {
    // The step's first attempt is the one the killed worker's row of the E7 test observes; the role's is its own.
    const first = how === 'a step' ? await firstAttemptKilled(t) : await killedAttempt(t, 'first-attempt-role');
    const { pids } = first;
    const living = () => [pids.member, pids.working, pids.descendant].filter(alive);
    assert.equal(living().length, 3, `${how}: the first attempt's three processes outlive its engine`);
    const second = join(first.root, 'second');
    mkdirSync(second);
    const command = fixture(second, 'command', [
      `for pid in ${pids.member} ${pids.working} ${pids.descendant}; do kill -0 $pid 2>/dev/null && echo $pid >> "$here/alive-at-start"; done`,
      ': > "$here/started"',
    ].join('\n'));
    if (how === 'a step') {
      const worker = startWorker(t, { ...first.options, taskQueue: 'second-attempt', world: stepWorld(command), slowKill: SLOW_KILL });
      await worker.says('polling');
      const { event } = await started('second-attempt', stepping());
      assert.ok(await event('workflowExecutionCompletedEventAttributes'), 'the second attempt\'s step ran');
    } else {
      // The second attempt's maker, in process: its workspace and its role's preparation are the
      // first things it starts, and each reads which of the three still run as it starts.
      const before = {};
      const maker = { role: 'engineer', agent: '.claude/agents/engineer.md', timeout: 600_000, instruction: 'dispatch: <the dispatch id>' };
      const here = activitiesWorld({
        facts: async () => () => ({ action: 'dispatch', code: 'work-owed', why: 'a maker is owed', maker }), now: Date.now,
        dispatching: {
          state: first.state, now: Date.now, contact: async () => true,
          workspace: async () => { before.workspace = living(); return { path: second }; },
          role: async ({ cwd }) => { before.role = living(); return { command, args: [], cwd, workspace: cwd, env: {}, timeout: 600_000 }; },
        },
      });
      const env = new MockActivityEnvironment({ heartbeatTimeoutMs: HEARTBEAT.timeout });
      assert.equal((await env.run(here.acts.decide, { card: CARD })).action, 'dispatch');
      await env.run(here.dispatches.prepareWorkspace, { card: CARD });
      assert.deepEqual(await env.run(here.dispatches.dispatchRole, { card: CARD, interval: HEARTBEAT.interval }), { outcome: 'ran' });
      assert.deepEqual(before, { workspace: [], role: [] }, `${how}: none of the three ran as its workspace and its role's preparation started`);
    }
    assert.ok(existsSync(join(second, 'started')), `${how}: the second attempt started`);
    assert.equal(existsSync(join(second, 'alive-at-start')), false, `${how}: none of the three ran as it started: ${existsSync(join(second, 'alive-at-start')) ? readFileSync(join(second, 'alive-at-start'), 'utf8') : ''}`);
  }
});

// Host reason: wiring; two real judge dispatches of one attempt, each with its own real group.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a dispatch names its attempt to L1: the judges of one run the same one, and a later run's judge or an attempt's maker another.
test('a judge\'s dispatch starting while another judge of the same card runs in the same attempt ends no process of that other dispatch, and a later run\'s judges on the same worker start only once an earlier run\'s maker has ended', SETTLES_WITHIN, async (t) => {
  const root = realpathSync.native(temporaryDirectory('rigger-dispatch-judges-'));
  const state = join(root, 'state');
  mkdirSync(state);
  const place = (name, script) => {
    const path = join(root, name);
    mkdirSync(path, { recursive: true });
    fixture(path, 'command', script);
    return path;
  };
  const head = 'a'.repeat(40);
  const role = (name) => ({ role: name, agent: `.claude/agents/${name}.md`, timeout: 600_000, instruction: 'dispatch: <the dispatch id>' });
  let said = { action: 'dispatch', code: 'work-owed', why: 'a maker is owed', maker: role('engineer') };
  let earlier = [];
  const here = activitiesWorld({
    facts: async () => () => said, now: Date.now,
    dispatching: {
      state, now: Date.now, contact: async () => true,
      workspace: async () => ({ path: place('maker', LEAVING) }),
      judgeDirectory: async (card, judge) => {
        const path = place(judge, judge === 'reviewer'
          ? [`for pid in ${earlier.join(' ')}; do kill -0 $pid 2>/dev/null && echo $pid >> "$here/alive-at-start"; done`, LEAVING].join('\n')
          : ': > "$here/started"');
        return { path, main: path, head: path };
      },
      role: async ({ cwd }) => ({ command: join(cwd, 'command'), args: [], cwd, workspace: cwd, env: {}, timeout: 600_000 }),
    },
  });
  const inRun = (runId) => new MockActivityEnvironment({ heartbeatTimeoutMs: HEARTBEAT.timeout, workflowExecution: { workflowId: 'card-12', runId } });
  t.after(() => { for (const name of ['maker', 'reviewer']) for (const pid of left(join(root, name))) if (alive(pid)) process.kill(pid, 'SIGKILL'); });

  // An earlier run's maker, whose processes still run when a later run on the same worker judges the card.
  const making = inRun('an-earlier-run');
  assert.equal((await making.run(here.acts.decide, { card: CARD })).action, 'dispatch');
  await making.run(here.dispatches.prepareWorkspace, { card: CARD });
  const made = making.run(here.dispatches.dispatchRole, { card: CARD, interval: HEARTBEAT.interval }).catch((failure) => failure);
  earlier = Object.values(await ready(t, join(root, 'maker'), state));

  said = { action: 'judge', code: 'judges-owed', why: 'a review is owed', judges: ['reviewer', 'architect'].map((name) => ({ ...role(name), facts: { pull: 21, head }, steps: [] })) };
  const judging = inRun('a-later-run');
  assert.equal((await judging.run(here.acts.decide, { card: CARD })).action, 'judge');
  // The panel's directories are made at once, as v0 makes them.
  assert.deepEqual(await Promise.all(['reviewer', 'architect'].map((judge) => inRun('a-later-run').run(here.dispatches.prepareWorkspace, { card: CARD, judge }))), [{ outcome: 'made' }, { outcome: 'made' }]);
  assert.deepEqual(earlier.filter(alive), [], 'the earlier run\'s maker\'s processes have ended before the judges start');
  await made;
  const running = judging.run(here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: HEARTBEAT.interval }).catch((failure) => failure);
  const reviewer = await ready(t, join(root, 'reviewer'), state);
  assert.equal(existsSync(join(root, 'reviewer', 'alive-at-start')), false, 'none of them ran as the reviewer started');
  const reviewing = readGroups(state);
  assert.deepEqual(await inRun('a-later-run').run(here.dispatches.dispatchRole, { card: CARD, judge: 'architect', interval: HEARTBEAT.interval }), { outcome: 'ran' });
  assert.ok(existsSync(join(root, 'architect', 'started')), 'the architect ran from its own directory');
  assert.ok(Object.values(reviewer).every(alive), 'every process of the running judge\'s dispatch still runs');
  assert.deepEqual(readGroups(state).filter(({ group }) => reviewing.some((entry) => entry.group === group)).map(({ group, dispatch }) => ({ group, dispatch })), reviewing.map(({ group, dispatch }) => ({ group, dispatch })), 'and its entry stands');
  judging.cancel();
  await running;
});

/** Writes `target`'s `rigger.config.mjs`: this repository's config, on the dev server, with `heartbeat`. */
const configured = (target, heartbeat) => writeFileSync(join(target, 'rigger.config.mjs'), `export default ${JSON.stringify({ ...rigger, temporal: { address: server.address, namespace, tls: false, heartbeat } })};\n`);

/**
 * The times the Service recorded `count` heartbeats of the pending activity `name` of `handle`'s run,
 * each a change in its last heartbeat time, with ten polls per minimum interval for cadence.
 * A single heartbeat still establishes readiness as soon as the Service reports it.
 */
async function beats(t, handle, name, count) {
  const seen = [];
  const polls = count > 1 ? setInterval(LEAST_HEARTBEAT_INTERVAL / 10, undefined, { signal: t.signal }) : undefined;
  try {
    while (seen.length < count) {
      if (t.signal.aborted) throw new Error('the test ended before the heartbeats it waited for');
      const { raw } = await handle.describe();
      const pending = raw.pendingActivities.find(({ activityType }) => activityType.name === name);
      const last = pending?.lastHeartbeatTime;
      const at = last ? Number(last.seconds) * 1_000 + last.nanos / 1e6 : undefined;
      if (at !== undefined && at !== seen.at(-1)) seen.push(at);
      if (polls && seen.length < count) await polls.next();
    }
  } finally {
    await polls?.return();
  }
  return seen;
}

/** Whether `times`' mean gap is within `D40` rule 6's tolerance of `interval`: the interval, give or take the larger of a second and a tenth of it. */
function spaced(times, interval, what) {
  const mean = (times.at(-1) - times[0]) / (times.length - 1);
  process.stderr.write(`# ${JSON.stringify({ spacing: what, interval, mean: Math.round(mean) })}\n`);
  assert.ok(Math.abs(mean - interval) <= Math.max(1_000, interval / 10), `${what}: a mean gap of ${Math.round(mean)} ms between ${times.length} heartbeats, for an interval of ${interval} ms`);
}

/** The heartbeat pairs a live-settings test starts with and changes to. */
const BEFORE = Object.freeze({ timeout: 20_000, interval: 4_000 });
const CHANGED = Object.freeze({ timeout: 12_000, interval: 2_000 });

// Host reason: a real deadline; a running worker process reads its config file again for each dispatch it decides, with no restart.
// Ordinary decision counterpart: test/live-settings.test.mjs :: each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused.
// proves R-CONFIG-12
test('a change to the heartbeat values in the config file a running worker process reads schedules its next dispatch under the new timeout, heartbeating at the new interval', SETTLES_WITHIN, async (t) => {
  const config = realpathSync.native(temporaryDirectory('rigger-dispatch-config-'));
  configured(config, BEFORE);
  const here = await scene(t, 'live', { config });
  for (const [run, heartbeat] of [['live-before', BEFORE], ['live-changed', CHANGED]]) {
    if (heartbeat === CHANGED) configured(config, CHANGED);
    const { handle, event } = await started(run, stepping(), 'live');
    assert.equal((await scheduled(event, 'dispatchStep')).heartbeat, heartbeat.timeout, `${run}: scheduled under the timeout the file gave`);
    spaced(await beats(t, handle, 'dispatchStep', 6), heartbeat.interval, run);
    ending(handle, 'cancel');
    assert.ok(await event('workflowExecutionCanceledEventAttributes'));
  }
  assert.equal(here.child.exitCode, null, 'the worker process ran throughout, never restarted');
});

// Host reason: a real deadline; a dispatch the Service holds on a queue no worker polls keeps the values decide read for it.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: `decide` reads the heartbeat settings once for each dispatch it answers, as it answers it, answers the pair it read, and reads none for an answer that dispatches nothing.
// proves R-CONFIG-12
test('a dispatch scheduled on a queue no worker polls, whose heartbeat values change before a worker takes it, runs under the values `decide` read', SETTLES_WITHIN, async (t) => {
  const config = realpathSync.native(temporaryDirectory('rigger-dispatch-queued-'));
  configured(config, BEFORE);
  const root = realpathSync.native(temporaryDirectory('rigger-dispatch-queued-work-'));
  const workspace = join(root, 'workspace');
  const state = join(root, 'state');
  for (const each of [workspace, state]) mkdirSync(each);
  const command = fixture(workspace, 'command', LEAVING);
  t.after(() => { for (const pid of left(workspace)) if (alive(pid)) process.kill(pid, 'SIGKILL'); });
  const live = liveHeartbeat({ target: config, started: { ...rigger, temporal: { address: server.address, namespace, tls: false, heartbeat: BEFORE } } });
  const here = activitiesWorld({
    ...stepWorld(command), now: Date.now, readHeartbeat: live.read,
    dispatching: { state, now: Date.now, workspace: async () => ({ path: workspace, branch: 'rigger-12' }), contact: async () => true },
  });
  const worked = await workerConnection({ address: server.address, tls: false }, {});
  t.after(() => worked.close());
  const activities = { ...here.acts, ...here.dispatches };
  const deciding = await temporalWorker(worked, { namespace, taskQueue: 'queued-decide', bundle, activities });
  await deciding.runUntil(async () => {
    const { handle, event } = await started('queued', stepping('queued-dispatch'), 'queued-decide');
    const { heartbeat } = await scheduled(event, 'dispatchStep');
    assert.equal(heartbeat, BEFORE.timeout, 'scheduled under the timeout decide read');
    configured(config, CHANGED);
    assert.deepEqual(await live.read(), CHANGED, 'the file now gives other values');
    const dispatching = await temporalWorker(worked, { namespace, taskQueue: 'queued-dispatch', bundle, activities });
    await dispatching.runUntil(async () => {
      await ready(t, workspace, state);
      spaced(await beats(t, handle, 'dispatchStep', 6), BEFORE.interval, 'queued');
      ending(handle, 'cancel');
      assert.ok(await event('workflowExecutionCanceledEventAttributes'));
    });
  });
});

/**
 * L1's digest of the worktree at `path`, as `src/execution/workspace.mjs` documents the identity it
 * records of a judge's tree: SHA-256 over the tree's own device and inode, its `.git` file's device,
 * inode and status-change time in nanoseconds, then that file's bytes.
 */
function treeDigestOf(path) {
  const [own, git] = [path, join(path, '.git')].map((at) => lstatSync(at, { bigint: true }));
  return createHash('sha256').update(`${own.dev}:${own.ino}:${git.dev}:${git.ino}:${git.ctimeNs}:`).update(readFileSync(join(path, '.git'))).digest('hex');
}

/**
 * L1's real handles over a repository cloned from its own `origin` under `directory`, built over
 * the sink `src/scheduling/workers.mjs` hands them, and the commit `head` pushed to `origin` on the
 * card's line of work, for a judge's directory to fetch.
 */
function realDirectories(directory) {
  const { source, origin, repository } = clonedFromOrigin(directory);
  const main = gitIn(source, 'rev-parse', 'HEAD').trim();
  gitIn(source, 'commit', '-q', '--allow-empty', '-m', 'the card\'s line of work');
  gitIn(source, 'push', '-q', origin, 'HEAD:refs/heads/rigger-12');
  const head = gitIn(source, 'rev-parse', 'HEAD').trim();
  const root = join(directory, 'worktrees');
  const topic = 'rigger-{number}';
  return {
    head, main, root,
    build: (record) => async (sink) => ({
      workspace: await workspaceHandle({ root, topic, repository, sink }),
      judgeDirectory: judgeDirectoryHandle({ root, topic, repository, sink, record }),
      escalationDirectory: escalationDirectoryHandle({ root, topic, repository, sink }),
      removeDirectories: (card) => removeCardDirectories({ root, topic, card, repository, sink, record }),
    }),
  };
}

// Host reason: wiring; L1's real handles, making and removing real git worktrees, record through the sink the workers' builder hands them.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a kill of a dispatch's group that the sink refuses to record, on cancel, reaches the worker's log on the host, while the Service is handed no more than that the activity was cancelled or failed
// proves R-RECORD-9
test('under the workers `src/scheduling/workers.mjs` builds, an event the sink refuses during an attempt\'s workspace preparation, a judge\'s directory, a routed role\'s escalation directory or the removal of the card\'s directories reaches the worker\'s log on the host, with its fields and the refusal', SETTLES_WITHIN, async (t) => {
  const cases = [
    ['an attempt\'s workspace preparation', 'workspace.made', async (acts, env) => {
      await env.run(acts.decide, { card: CARD });
      return env.run(acts.prepareWorkspace, { card: CARD });
    }, { fields: ({ root }) => [`path: '${join(root, 'rigger-12')}'`, "branch: 'rigger-12'"] }],
    ['a judge\'s directory', 'workspace.made', async (acts, env) => {
      await env.run(acts.decide, { card: CARD });
      return env.run(acts.prepareWorkspace, { card: CARD, judge: 'reviewer' });
    }, { stage: 'review', kinds: { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] } }, opened: true, fields: ({ root, main, head }) => ["role: 'reviewer'", `path: '${join(root, 'judges', 'rigger-12', 'reviewer')}'`, `main: '${main}'`, `head: '${head}'`, 'identities:', ...['main', 'head'].map((tree) => `${tree}: '${treeDigestOf(join(root, 'judges', 'rigger-12', 'reviewer', tree))}'`)] }],
    ['a routed role\'s escalation directory', 'workspace.made', async (acts, env) => {
      await env.run(acts.decide, { card: CARD });
      await env.run(acts.escalate, { card: CARD });
      return env.run(acts.prepareWorkspace, { card: CARD, escalation: true });
    }, { stage: 'coding', routed: true, opened: true, fields: ({ root, main, head }) => ["role: 'pm'", `path: '${join(root, 'escalations', 'rigger-12', 'pm')}'`, `main: '${main}'`, `head: '${head}'`] }],
    ['the removal of the card\'s directories', 'workspace.removed', async (acts, env, refusing) => {
      await env.run(acts.decide, { card: CARD });
      await env.run(acts.prepareWorkspace, { card: CARD });
      refusing();
      return env.run(acts.removeWorkspace, { card: CARD });
    }, { late: true, fields: ({ root }) => [`path: '${join(root, 'rigger-12')}'`] }],
  ];
  for (const [what, event, drive, { stage, kinds, routed, late, opened, fields }] of cases) {
    await t.test(what, async () => {
      const directory = realpathSync.native(temporaryDirectory('rigger-workers-refused-'));
      const directories = realDirectories(directory);
      let refusing = !late;
      const log = [];
      const logger = Object.fromEntries(['trace', 'debug', 'info', 'warn', 'error', 'log'].map((level) => [level, (...args) => log.push(args.map(String).join(' '))]));
      const here = workersWorld({
        at: join(directory, 'world'), stage, kinds, refuses: (name, fields, context) => refusing && name === event && context.layer === 'L1',
        // A judge's directory and a routed role's are made at the head of the card's open pull request; an attempt's workspace, for a card with none.
        repository: opened ? { branches: ['rigger-12'], pullRequests: [{ number: 21, head: 'rigger-12', sha: directories.head, mergeBase: 'd'.repeat(40), comments: [] }] } : {},
      });
      const given = { ...here.given, directories: directories.build(here.events) };
      // An escalation L2 routes to the role `pm`, in the form its answers take, a code of its closed set among it, stands in for the facts.
      if (routed) given.facts = async () => () => ({ action: 'escalate', code: 'judge-refused', category: 'ambiguous', raiser: 'maker', destination: 'pm', head: directories.head, item: 1, reason: 'the item names no verb', why: 'the maker escalated' });
      const acts = await workerActivities(given);
      const env = new MockActivityEnvironment({ heartbeatTimeoutMs: HEARTBEAT.timeout, startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: Date.now() }, { logger });
      const failure = await drive(acts, env, () => { refusing = true; }).then(() => undefined, (thrown) => thrown);
      assert.ok(failure, `${what}: the activity fails on the refusal`);
      const entry = log.find((line) => line.includes(`the record of ${event}`));
      assert.ok(entry, `${what}: the worker's log names the refused ${event}: ${JSON.stringify(log)}`);
      // L1's layout under the handles' root (`src/execution/workspace.mjs`): the attempt's workspace at
      // its topic, a judge's and a routed role's directory under their family, topic and role, made at
      // the repository's main commit and the card's pushed head.
      for (const field of fields(directories)) assert.ok(entry.includes(field), `${what}: the log holds the event's ${field}: ${entry}`);
      assert.match(entry, /ENOSPC/, `${what}: the log holds the refusal`);
    });
  }
});

/**
 * The heartbeat values of the dispatches #2130's tests run beside a large removal: the least timeout
 * `R-CONFIG-10` accepts, and an interval short enough that a removal of a few seconds spans five or
 * more heartbeats, as "The heartbeat bound" sets it. Removing 50,000 folders took 6.8 and 8.2 seconds
 * on a loaded Mac (#2130's journal).
 */
const BESIDE = Object.freeze({ timeout: 10_000, interval: 500 });

/** An engineer's role as L2 answers it, with the dispatch's instruction. */
const ENGINEER = Object.freeze({ role: 'engineer', agent: '.claude/agents/engineer.md', timeout: 600_000, instruction: 'dispatch: <the dispatch id>' });

/**
 * A maker's dispatch of card `CARD` in a world of its own: L2 answers a maker owed, `decide` reads
 * `BESIDE`, and the dispatch heartbeats on a
 * real timer, the default `dispatchActivities` is handed, each of whose firings is recorded in
 * `beats` by the host's monotonic clock. `role` prepares it and `dispatch` stands in for L1's run of
 * its command; `removeScratch` is L1's removal, where given.
 */
function makerWorld({ role, dispatch, removeScratch: removal }) {
  const beats = [];
  const world = activitiesWorld({
    facts: async () => () => ({ action: 'dispatch', code: 'work-owed', why: 'a maker is owed', maker: ENGINEER }), now: Date.now, readHeartbeat: async () => BESIDE,
    dispatching: {
      now: Date.now, contact: async () => true, endEarlier: async () => {}, role, dispatch,
      workspace: async () => ({ path: world.directory, branch: 'rigger-12', scratch: join(world.directory, 'worktrees', 'scratch', 'rigger-12'), repository: world.repository }),
      after: (delay, done) => whenElapsed(delay, () => { beats.push(performance.now()); done(); }, { hold: true }),
      ...(removal === undefined ? {} : { removeScratch: (ended) => removal(world, ended) }),
    },
  });
  world.repository = repositoryAt(join(world.directory, 'repository'), { README: 'fixture\n' });
  return Object.assign(world, { beats });
}

/** A maker's command as L1 settles it: exit 0, with nothing on either stream. */
const EXITED = Object.freeze({ exit: 0, stdout: Buffer.from(''), stderr: Buffer.from('') });

/**
 * Asserts that the heartbeats a dispatch sent at `beats`, while a removal ran from `from` to `to`, are
 * within "The heartbeat bound" of #2130: the longest gap between two consecutive ones it sent while
 * the removal ran is at most its interval plus the larger of 1 s and a tenth of it, the form of
 * `D40` rule 6's tolerance, and the removal spans five or more of them.
 */
function heartbeatsWithin(beats, from, to, interval, what) {
  const during = beats.filter((at) => at >= from && at <= to);
  const gaps = beats.slice(1).map((at, index) => [beats[index], at]).filter(([one, next]) => next >= from && one <= to).map(([one, next]) => next - one);
  const longest = Math.max(...gaps);
  process.stderr.write(`# ${JSON.stringify({ row: what, removal: Math.round(to - from), heartbeats: during.length, longest: Math.round(longest) })}\n`);
  assert.ok(during.length >= 5, `${what}: the removal took ${Math.round(to - from)} ms, spanning ${during.length} heartbeats, fewer than five`);
  assert.ok(longest <= interval + Math.max(1_000, interval / 10), `${what}: the longest gap between two heartbeats while the removal ran was ${Math.round(longest)} ms, for an interval of ${interval} ms`);
}

// Host reason: a real deadline; another card's dispatch heartbeats on its real timer, from the event loop L1's removal of a large scratch directory shares.
// Ordinary decision counterpart: its claim depends on no decision Rigger makes: the event loop turns between L1's asynchronous file-system calls as Node runs them.
// proves R-WORK-78
test('removing a card\'s directories that hold a scratch directory of 50,000 folders, while another card\'s dispatch runs in the same process, keeps that dispatch\'s heartbeats within the bound', SETTLES_WITHIN, async (t) => {
  const root = realpathSync.native(temporaryDirectory('rigger-dispatch-card-removal-', { context: t }));
  const scratch = join(root, 'worktrees', 'scratch', 'rigger-13', '0a1b2c3d');
  mkdirSync(scratch, { recursive: true });
  await foldersIn(scratch);
  const repository = repositoryAt(join(root, 'repository'), { README: 'fixture\n' });
  const removed = Promise.withResolvers();
  const running = Promise.withResolvers();
  const here = makerWorld({
    role: async ({ answer, cwd }) => ({ command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
    dispatch: async () => { running.resolve(); await removed.promise; return EXITED; },
  });
  const env = new MockActivityEnvironment({ heartbeatTimeoutMs: BESIDE.timeout, startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: Date.now() });
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  const dispatched = env.run(here.dispatches.dispatchRole, { card: CARD, interval: BESIDE.interval });
  await running.promise;
  const from = performance.now();
  await removeCardDirectories({ host: realHost, root: join(root, 'worktrees'), topic: 'rigger-{number}', card: 13, repository, sink: here.sink, record: here.events });
  const to = performance.now();
  removed.resolve();
  assert.deepEqual(await dispatched, { outcome: 'ran' });
  assert.equal(existsSync(scratch), false, 'the scratch directory went with the card\'s other directories');
  heartbeatsWithin(here.beats, from, to, BESIDE.interval, 'card directories');
});

/**
 * The one live resilience execution of #2130 (`D45` rule 3): two maker dispatches of card `CARD`,
 * each in a world of its own and run by a worker of its own in this test's process, on the dev
 * server, under `BESIDE`, the least heartbeat timeout. The first runs until the second's has
 * ended; the second's scratch directory holds 50,000 folders, each with one file, and L1 removes it
 * as its dispatch ends.
 */
async function largeRemovalRan(t) {
  const kept = { ran: Promise.withResolvers(), release: Promise.withResolvers() };
  const keeping = makerWorld({
    role: async ({ answer, cwd }) => ({ command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
    dispatch: async () => { kept.ran.resolve(); await kept.release.promise; return EXITED; },
  });
  const removal = {};
  const removing = makerWorld({
    role: async ({ answer, cwd, id, card, sink, state, scratch: base }) => {
      removal.path = await makeScratch({ host: realHost, state, base, role: answer.role, card, dispatch: id, repository: removing.repository, sink });
      removal.made = await foldersIn(removal.path);
      return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout, scratch: removal.path };
    },
    dispatch: async () => EXITED,
    removeScratch: async (world, ended) => {
      removal.from = performance.now();
      removal.answer = await removeScratch({ host: realHost, state: join(world.directory, 'state'), repository: world.repository, sink: world.sink, record: world.events, ...ended });
      removal.to = performance.now();
      return removal.answer;
    },
  });
  const steps = [
    { name: 'decide', input: { card: CARD }, limits: LIMITS.decide },
    { name: 'prepareWorkspace', input: { card: CARD }, limits: DISPATCH_LIMITS.prepareWorkspace },
    { name: 'dispatchRole', input: { card: CARD }, limits: DISPATCH_LIMITS.dispatchRole, decided: { beyond: DISPATCH_LIMITS.dispatchRole.startToCloseTimeout } },
  ];
  const worked = await workerConnection({ address: server.address, tls: false }, {});
  try {
    const worker = async (taskQueue, world) => temporalWorker(worked, { namespace, taskQueue, bundle, activities: { ...world.acts, ...world.dispatches } });
    const [keeper, remover] = [await worker('scratch-kept', keeping), await worker('scratch-removed', removing)];
    return await keeper.runUntil(() => remover.runUntil(async () => {
      const first = await started('scratch-kept', steps);
      const results = {};
      try {
        await kept.ran.promise;
        const second = await started('scratch-removed', steps);
        results.removed = await second.handle.result();
        results.removedEvent = second.event;
      } finally {
        kept.release.resolve();
      }
      results.kept = await first.handle.result();
      results.keptEvent = first.event;
      return { ...results, removal, beats: keeping.beats };
    }));
  } finally {
    await worked.close();
  }
}

// Host reason: a real deadline; the Service's heartbeat timeout, the least the config admits, passes for no dispatch of a worker process that removes a large scratch directory, and the second dispatch heartbeats on its real timer from the event loop the removal shares.
// Ordinary decision counterpart: test/scratch-removal.test.mjs :: given two judges' scratch directories of 500 folders each removed at once in one process, each removal removes only its own directory
// proves R-WORK-78
test('removing a dispatch\'s scratch directory of 50,000 folders, while a second dispatch runs in the same worker process under the least heartbeat timeout, ends no dispatch by a heartbeat timeout, leaves no file of the directory, and the second dispatch heartbeats within the bound throughout', SETTLES_WITHIN, async (t) => {
  const ran = await largeRemovalRan(t);
  assert.deepEqual([ran.kept, ran.removed], [{ outcome: 'ran' }, { outcome: 'ran' }], 'both dispatches ran to their end');
  for (const event of [ran.keptEvent, ran.removedEvent]) assert.equal(await event('activityTaskTimedOutEventAttributes'), undefined, 'the Service timed out no activity of either run');
  assert.deepEqual(ran.removal.answer, { left: [], unrecorded: [] });
  assert.ok(ran.removal.made.length >= 100_000, `the directory held ${ran.removal.made.length} paths`);
  assert.equal(existsSync(ran.removal.path), false, 'no file of the removed directory is left');
  heartbeatsWithin(ran.beats, ran.removal.from, ran.removal.to, BESIDE.interval, 'the live removal');
});

// Host reason: wiring and a real deadline; the real bin's own worker reads the config file `run` reads for the dispatch it decides after the file changes, with no restart.
// Ordinary decision counterpart: test/live-settings.test.mjs :: each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused.
// proves R-CONFIG-12
test('rigger run, whose config file\'s heartbeat values change while its maker runs, schedules its next dispatch under the new timeout, heartbeating at the new interval, without a restart', SETTLES_WITHIN, async (t) => {
  const temporal = serviceTemporalNow(import.meta.url);
  const settings = { ...consumerConfig(1), kinds: { change: { ...VERB_KINDS.change, judges: ['reviewer'] } }, temporal: { ...temporal, heartbeat: BEFORE } };
  const { consumer, origin } = consumerHolding(settings);
  const fake = installFakeGh(temporaryDirectory('rigger-run-live-gh-'), { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] }, origin });
  const agent = standInAgent({ 10: { engineer: { hold: true, pr: true }, reviewer: { hold: true, findings: true } } });
  const root = fileURLToPath(new URL('..', import.meta.url));
  const bin = join(root, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).bin.rigger);
  const child = spawn(process.execPath, [bin, 'run'], { cwd: consumer, env: { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [agent.dir, dirname(fake.gh), process.env.PATH].join(delimiter) } });
  let said = '';
  child.stdout.on('data', (chunk) => { said += chunk; });
  child.stderr.on('data', (chunk) => { said += chunk; });
  const exited = new Promise((settle) => child.on('exit', (code, signal) => settle({ code, signal })));
  t.after(() => { child.kill('SIGTERM'); });

  await until(() => agent.held(10), t);
  const config = join(consumer, 'rigger.config.mjs');
  writeFileSync(`${config}.next`, `export default ${JSON.stringify({ ...settings, temporal: { ...temporal, heartbeat: CHANGED } })};\n`);
  renameSync(`${config}.next`, config);
  agent.release(10);
  await until(() => agent.held(10, 'reviewer'), t);

  const [run] = await runsOf(temporal, 'card-10');
  const dispatched = (await serviceHistory(temporal, 'card-10', run.runId))
    .map((each) => each.activityTaskScheduledEventAttributes)
    .filter((each) => each?.activityType.name === 'dispatchRole');
  assert.deepEqual(dispatched.map(({ heartbeatTimeout }) => Number(heartbeatTimeout.seconds) * 1_000), [BEFORE.timeout, CHANGED.timeout], 'the maker\'s dispatch was scheduled under the timeout at start, and the judge\'s under the changed one');
  spaced(await onClient(temporal, (client) => beats(t, client.workflow.getHandle('card-10'), 'dispatchRole', 6)), CHANGED.interval, 'run-changed');

  assert.equal(child.exitCode, null, said);
  agent.release(10, 'reviewer');
  assert.deepEqual(await exited, { code: 0, signal: null }, said);
  assert.equal((await runsOf(temporal, 'card-10')).length, 1, said);
});
