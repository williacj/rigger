// ABOUTME: Proves L3's Dispatch activities in-process: their limits, their heartbeat details, what
// `decide` reads for a dispatch, the attempt each names, and when each has L1 end its group.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncResource } from 'node:async_hooks';
import { mkdirSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import nodeFs from 'node:fs';
import { dirname, join } from 'node:path';

import { ApplicationFailure, CancelledFailure } from '@temporalio/common';
import { MockActivityEnvironment } from '@temporalio/testing';

import { addGroup, partialPath } from '../src/execution/groups.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { roleDispatch } from '../src/execution/role.mjs';
import { dispatch as dispatchOnL1 } from '../src/execution/run.mjs';
import { DISPATCH_LIMITS, dispatchLimits } from '../src/scheduling/activities.mjs';
import { dispatchingNext, panelNext } from '../src/scheduling/card-steps.mjs';
import { FAILURE_TYPES } from '../src/scheduling/failures.mjs';
import { judgeIdentity } from '../src/workflow/judges.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { runUntilStopped } from '../src/substrate/process.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { activitiesWorld, CARD, NOW } from './activities-world.mjs';
import { noticeQueue } from './activities-world.mjs';
import { sharedQueue } from './activities-world.mjs';
import { recordEvent } from './fake-repository.mjs';
import { limitsAt } from '../src/scheduling/admission.mjs';
import { fsWith, moduleOver, recordingSink, seed, stateOf } from './admission-world.mjs';
import { manualClock } from './clock-report-world.mjs';
import { trackerWorld, turn } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

// The tests of the limits, the heartbeat details and the end of a dispatch on its own read of the
// Service declare no `// proves`: card #1599's "Tests with no requirement to claim" names them, and
// its mutation table shows each discriminates. The others claim the rows they prove.

const HEAD = 'a'.repeat(40);

/** The card's open pull request at `HEAD`, from its line of work, as the forge holds it for its judges. */
const pushed = { branches: ['rigger-12'], rules: { main: [] }, mergeable: { 21: 'MERGEABLE' }, pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, mergeBase: 'd'.repeat(40) }] };

/** A kind whose maker, `engineer`, and judge, `reviewer`, each run the step `install` first. */
const KINDS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'owner'], provisioning: ['install'] } };

/** The step `install`, which runs for at most `INSTALL` ms, and the maker's and judge's roles, which run for at most `ROLE` ms. */
const INSTALL = 600_000;
const ROLE = 7_200_000;
const HANDED = { provisioning: { install: { run: 'npm ci', required: true, timeout: INSTALL } }, roles: { engineer: { agent: '.claude/agents/engineer.md', timeout: ROLE }, reviewer: { agent: '.claude/agents/reviewer.md', timeout: ROLE } } };

/** The worlds `decide` answers each dispatch in: the attempt's step, its maker, and the card's judges. */
const STEP = { kinds: KINDS, handed: { ...HANDED, outcomes: [] } };
const MAKER = { kinds: KINDS, handed: { ...HANDED, outcomes: [{ status: 'fulfilled', value: { exit: 0 } }] } };
const JUDGES = { kinds: KINDS, stage: 'review', repository: pushed, handed: HANDED };

/** A heartbeat pair no default gives, read live for a dispatch. */
const READ = { timeout: 23_000, interval: 7_000 };

/** The directories L1 makes, as its handles answer them. */
const WORKSPACE = { path: '/work/rigger-12', branch: 'rigger-12', scratch: '/scratch/rigger-12', repository: '/repository' };
const JUDGE_DIRECTORY = { path: '/judges/rigger-12/reviewer', main: '/judges/rigger-12/reviewer/main', head: '/judges/rigger-12/reviewer/head', scratch: '/scratch/rigger-12', repository: '/repository' };

/**
 * The activities over `world`, with L1's directories made as `WORKSPACE` and `JUDGE_DIRECTORY`, a
 * provider adapter answering a command, the Service reached unless `contact` says otherwise, a clock
 * the test moves, whose calls run in the context they were scheduled from as a timer's do, and L1's `dispatch` recording what it is handed and settling as `settle` says: at
 * once, exit 0, unless it says otherwise. `given` replaces any of L1's handles.
 */
function dispatching(world, { read = READ, contact = async () => true, settle = async () => ({ exit: 0, stdout: Buffer.from(''), stderr: Buffer.from('') }), given = {} } = {}) {
  const clock = manualClock(NOW);
  const handed = [];
  const here = activitiesWorld({ ...world, now: clock.now, readHeartbeat: async () => read, dispatching: {
    workspace: async () => WORKSPACE, judgeDirectory: async () => JUDGE_DIRECTORY, removeDirectories: async () => {},
    role: async ({ answer, cwd }) => ({ command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
    dispatch: (options) => { handed.push(options); return settle(options); },
    contact, now: clock.now, after: (delay, done) => { const timer = clock.schedule(AsyncResource.bind(done), delay); return () => clock.cancel(timer); },
    ...given,
  } });
  return { here, handed, clock };
}

/** An activity's context, as a worker gives it, under heartbeat timeout `timeout`, and each heartbeat's details. */
function context(timeout = READ.timeout) {
  const env = new MockActivityEnvironment({ heartbeatTimeoutMs: timeout, startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: NOW });
  const beats = [];
  env.on('heartbeat', (details) => beats.push(details));
  return { env, beats };
}

test('each Dispatch activity is scheduled with one attempt and a cancellation that waits for it, a dispatch under the heartbeat timeout `decide` read and a start-to-close past its step\'s or role\'s, and group ending under a start-to-close past 60 seconds alone', async () => {
  const settles = { cancellationType: 'WAIT_CANCELLATION_COMPLETED', retry: { maximumAttempts: 1 } };
  assert.deepEqual(Object.keys(DISPATCH_LIMITS).sort(), ['dispatchRole', 'dispatchStep', 'endGroups', 'prepareWorkspace', 'removeWorkspace']);
  assert.deepEqual(Object.keys(dispatching({}).here.dispatches).sort(), Object.keys(DISPATCH_LIMITS).sort(), 'every Dispatch activity has its limits, and every limit its activity');
  for (const [name, world, configured] of [['dispatchStep', STEP, INSTALL], ['dispatchRole', MAKER, ROLE], ['dispatchRole', JUDGES, ROLE]]) {
    const { here } = dispatching(world);
    const answered = await context().env.run(here.acts.decide, { card: CARD });
    const limits = dispatchLimits(name, answered);
    assert.equal(limits.heartbeatTimeout, READ.timeout, `${name}: the heartbeat timeout decide read`);
    assert.ok(limits.startToCloseTimeout > configured, `${name}: a start-to-close of ${limits.startToCloseTimeout} ms, past the ${configured} ms configured`);
    assert.deepEqual({ ...limits, startToCloseTimeout: undefined, heartbeatTimeout: undefined }, { ...settles, startToCloseTimeout: undefined, heartbeatTimeout: undefined }, `${name}: one attempt, and a cancellation that waits`);
    assert.deepEqual(Object.keys(limits).sort(), ['cancellationType', 'heartbeatTimeout', 'retry', 'startToCloseTimeout'], `${name}: no other limit`);
  }
  for (const name of ['prepareWorkspace', 'removeWorkspace']) {
    const limits = dispatchLimits(name, { heartbeatTimeout: READ.timeout, timeout: ROLE });
    assert.deepEqual(limits, { ...settles, startToCloseTimeout: 900_000 }, `${name}: no heartbeat, so a cancel reaches it never`);
  }
  const ending = dispatchLimits('endGroups', { heartbeatTimeout: READ.timeout, timeout: ROLE });
  assert.deepEqual(ending, { ...settles, startToCloseTimeout: 120_000 });
  assert.ok(ending.startToCloseTimeout > 60_000, 'group ending runs past the 60 seconds R-STATE-50 allows L1');
  for (const limit of ['heartbeatTimeout', 'scheduleToStartTimeout', 'scheduleToCloseTimeout']) assert.equal(Object.hasOwn(ending, limit), false, `group ending has no ${limit}`);
});


test('a dispatch heartbeats `role` and `round` alone: the role it runs, or the role a step prepares for, and the round `decide` answered for it', async () => {
  for (const [what, world, steps, details] of [
    ['a maker', MAKER, [['prepareWorkspace', {}], ['dispatchRole', {}]], { role: 'engineer', round: 1 }],
    ['a step in the attempt\'s workspace', STEP, [['prepareWorkspace', {}], ['dispatchStep', {}]], { role: 'engineer', round: 1 }],
    ['a judge', JUDGES, [['prepareWorkspace', { judge: 'reviewer' }], ['dispatchRole', { judge: 'reviewer' }]], { role: 'reviewer', round: 1 }],
    ['a step in a judge\'s directory', JUDGES, [['prepareWorkspace', { judge: 'reviewer' }], ['dispatchStep', { judge: 'reviewer', step: 'install' }]], { role: 'reviewer', round: 1 }],
    ['a judge answered a second time in the run', JUDGES, [['decide', {}], ['prepareWorkspace', { judge: 'reviewer' }], ['dispatchRole', { judge: 'reviewer' }]], { role: 'reviewer', round: 2 }],
  ]) {
    const { here, handed } = dispatching(world);
    const { env, beats } = context();
    await env.run(here.acts.decide, { card: CARD });
    for (const [name, input] of steps) {
      const act = name === 'decide' ? here.acts.decide : here.dispatches[name];
      await env.run(act, { card: CARD, ...input, interval: READ.interval });
    }
    assert.equal(handed.length, 1, `${what}: L1 was handed the dispatch`);
    assert.ok(beats.length > 0, `${what}: it heartbeat`);
    for (const beat of beats) assert.deepEqual(beat, details, `${what}: its heartbeat details`);
  }
});

/** L1's dispatch as `dispatching` hands it a test's `settle`: it settles once the test releases it, with the output given, and says when it was asked to stop. */
function heldDispatch() {
  const release = Promise.withResolvers();
  const asked = Promise.withResolvers();
  const settle = (options) => {
    options.stopping.addEventListener('abort', () => asked.resolve(), { once: true });
    return release.promise;
  };
  return { settle, asked: asked.promise, release: (stdout = '', stderr = '') => release.resolve({ exit: 137, stdout: Buffer.from(stdout), stderr: Buffer.from(stderr) }) };
}

/** Moves `clock` on by `ms`, a turn at a time, as the timers it holds come due. */
async function advance(t, clock, ms, step = 500) {
  for (let at = clock.now() + step, end = clock.now() + ms; at <= end; at += step) {
    await clock.advance(at);
    await turn(t);
  }
}

test('a cancelled dispatch has L1 end its group at once, heartbeats on while L1 ends it, keeps the output L1 settled with, and leaves as the cancellation only once L1 has settled', async (t) => {
  const held = heldDispatch();
  const { here, clock, handed } = dispatching(MAKER, { settle: held.settle });
  const { env, beats } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  let settled;
  const running = env.run(here.dispatches.dispatchRole, { card: CARD, interval: READ.interval }).then((value) => { settled = { value }; }, (reason) => { settled = { reason }; });
  await advance(t, clock, 3 * READ.interval);
  assert.equal(beats.length, 4, 'it heartbeats at its start and at each interval');
  env.cancel();
  await held.asked;
  await advance(t, clock, 3 * READ.interval);
  assert.equal(settled, undefined, 'it waits for L1 to settle');
  assert.equal(beats.length, 7, 'and heartbeats on meanwhile, so the Service does not time out an end it waits for');
  held.release('partial', 'diagnostic');
  await running;
  assert.equal(settled.reason?.name, 'CancelledFailure', `it leaves as the cancellation: ${settled.reason ?? JSON.stringify(settled.value)}`);
  const kept = (stream) => readFileSync(join(here.directory, 'state', 'output', handed[0].id, stream), 'utf8');
  assert.deepEqual([kept('stdout'), kept('stderr')], ['partial', 'diagnostic'], 'both streams L1 settled with are kept under the dispatch\'s id');
  const before = beats.length;
  await advance(t, clock, 3 * READ.interval);
  assert.equal(beats.length, before, 'and heartbeats no more');
});

/** The group L1 records for an earlier attempt at the card, which started when the controlled process table says its leader did. */
const EARLIER = (group) => ({ group, started: Date.UTC(2026, 9, 29, 12) / 1000, dispatch: 'd-earlier', card: CARD, attemptId: 'earlier' });

/**
 * Each path on which L1 or L0 kills a dispatch's group, with the activity that reaches it, the world
 * `decide` answers in (the maker's unless one is named), how the path is reached, and how the
 * activity leaves: cancelled where it is the dispatch's cancellation,
 * failed where nothing cancels it. Each runs over a controlled process table whose group's kill the
 * sink refuses to record.
 */
const KILL_PATHS = [
  {
    path: 'the dispatch\'s own stop, as L1 runs its command',
    activity: 'dispatchRole',
    given: () => ({ dispatch: dispatchOnL1 }),
    reach: async (t, { world }) => { while (world.spawned === 0) await turn(t); return 'cancel'; },
  },
  {
    path: 'the role\'s preparation, as L1\'s scratch make runs git',
    activity: 'dispatchRole',
    given: ({ world }) => ({ role: (options) => roleDispatch({ ...options, answer: { ...options.answer, provider: 'stand-in' }, host: world.host, adapters: { 'stand-in': { invocation: async () => { throw new Error('the stand-in adapter is never reached'); } } } }) }),
    reach: async (t, { world }) => { while (world.spawned === 0) await turn(t); return 'cancel'; },
  },
  {
    path: 'the end of what an earlier attempt left, cancelled as its group is killed',
    activity: 'dispatchRole',
    given: () => ({}),
    arrange: ({ world, state, cancel }) => {
      addGroup(state, EARLIER(world.group));
      const signal = world.host.signal;
      world.host.signal = (target, name) => { if (name === 'SIGKILL') cancel(); return signal(target, name); };
    },
  },
  {
    path: 'the end of what an earlier attempt left, before the role\'s preparation, with nothing cancelled',
    activity: 'dispatchRole',
    given: () => ({}),
    arrange: ({ world, state }) => addGroup(state, EARLIER(world.group)),
  },
  {
    path: 'the end of what an earlier attempt left, before the step\'s command, with nothing cancelled',
    activity: 'dispatchStep',
    world: STEP,
    given: () => ({ dispatch: dispatchOnL1 }),
    arrange: ({ world, state }) => addGroup(state, EARLIER(world.group)),
  },
  {
    path: 'the card\'s group ending, whose rewrite of the record fails',
    activity: 'endGroups',
    given: () => ({}),
    arrange: ({ world, state }) => {
      addGroup(state, { ...EARLIER(world.group), attemptId: 'now' });
      mkdirSync(partialPath(state));
    },
  },
];

for (const { path, activity, world: decided = MAKER, given, arrange, reach } of KILL_PATHS) {
  test(`a kill of a dispatch's group that the sink refuses to record, on ${path}, reaches the worker's log on the host, while the Service is handed no more than that the activity was cancelled or failed`, async (t) => {
    const world = trackerWorld(manualClock(0));
    world.spawned = 0;
    const spawn = world.host.spawn;
    world.host.spawn = (...args) => { world.spawned += 1; return spawn(...args); };
    t.after(() => world.finish());
    const root = realpathSync.native(temporaryDirectory('rigger-refused-kill-', { context: t }));
    const made = Object.fromEntries(['path', 'scratch', 'repository'].map((name) => [name, join(root, name)]));
    for (const each of Object.values(made)) mkdirSync(each);
    const refused = [];
    const { here, handed } = dispatching({ ...decided, refuses: (event) => event === 'recorded.killed' && refused.push(event) > 0 }, { given: {
      host: world.host, workspace: async () => ({ ...made, branch: 'rigger-12' }), ...given({ world }),
    } });
    const log = [];
    const logger = Object.fromEntries(['trace', 'debug', 'info', 'warn', 'error', 'log'].map((level) => [level, (...args) => log.push(args.map(String).join(' '))]));
    const env = new MockActivityEnvironment({ heartbeatTimeoutMs: READ.timeout, startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: NOW }, { logger });
    await env.run(here.acts.decide, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, { card: CARD });
    let cancelled = false;
    const cancel = () => { cancelled = true; env.cancel(); };
    arrange?.({ world, state: join(here.directory, 'state'), cancel });
    const running = env.run(here.dispatches[activity], { card: CARD, interval: READ.interval }).then((value) => ({ value }), (reason) => ({ reason }));
    if (reach !== undefined && await reach(t, { world }) === 'cancel') cancel();
    const { value, reason } = await running;
    assert.ok(world.signals.some(({ target, name }) => target === -world.group && name === 'SIGKILL'), `the group was sent no kill: ${JSON.stringify(world.signals)}`);
    assert.ok(refused.length > 0, 'the sink refused no kill');
    assert.equal(reason?.name, cancelled ? 'CancelledFailure' : 'ApplicationFailure', `it leaves as its ${cancelled ? 'cancellation' : 'failure'}: ${reason ?? JSON.stringify(value)}`);
    assert.deepEqual(handed, [], 'what was stopped or ended was handed on as a dispatch');
    // Where nothing was cancelled, the refusal came before the dispatch's own work, which never starts.
    if (!cancelled && activity !== 'endGroups') assert.equal(world.spawned, 0, 'the dispatch started a command after its kill went unrecorded');
    assert.ok(log.some((line) => line.includes('recorded.killed')), `the worker's log does not say which kill went unrecorded: ${JSON.stringify(log)}`);
    assert.equal(JSON.stringify({ message: reason.message, details: reason.details, cause: reason.cause?.message }).includes('recorded.killed'), false, 'the Service was handed what went unrecorded');
  });
}

test('a dispatch cancelled before it starts, while L1 ends what an earlier attempt left, or while its role is prepared, starts nothing more: no preparation after the cancel, and no dispatch on L1', { timeout: 20_000 }, async (t) => {
  for (const [what, act, input, held] of [
    ['a step cancelled before it starts', 'dispatchStep', {}, undefined],
    ['a maker cancelled before it starts', 'dispatchRole', {}, undefined],
    ['a maker cancelled while L1 ends what an earlier attempt left', 'dispatchRole', {}, 'endEarlier'],
    ['a maker cancelled while its role is prepared', 'dispatchRole', {}, 'role'],
    ['a judge cancelled while its role is prepared', 'dispatchRole', { judge: 'reviewer' }, 'role'],
  ]) {
    const holding = Promise.withResolvers();
    const reached = Promise.withResolvers();
    const order = [];
    let armed = false;
    const hold = async (name, answer) => {
      order.push(name);
      if (armed && held === name) {
        reached.resolve();
        await holding.promise;
      }
      return answer;
    };
    const world = act === 'dispatchStep' ? STEP : input.judge === undefined ? MAKER : JUDGES;
    const { here, handed } = dispatching(world, { given: {
      endEarlier: async () => hold('endEarlier'),
      role: async ({ answer, cwd }) => hold('role', { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
    } });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, { card: CARD, ...input });
    order.length = 0;
    armed = true;
    if (held === undefined) env.cancel();
    const running = env.run(here.dispatches[act], { card: CARD, ...input, interval: READ.interval }).then((value) => ({ value }), (reason) => ({ reason }));
    if (held !== undefined) {
      await reached.promise;
      env.cancel();
      await turn(t);
      holding.resolve();
    }
    const settled = await running;
    assert.equal(settled.reason?.name, 'CancelledFailure', `${what}: it leaves as the cancellation: ${settled.reason ?? JSON.stringify(settled.value)}`);
    assert.deepEqual(handed, [], `${what}: L1 was handed a dispatch`);
    assert.deepEqual(order, held === undefined ? [] : held === 'endEarlier' ? ['endEarlier'] : ['endEarlier', 'role'], `${what}: what it started`);
  }

  // A role whose adapter starts a process after an await of its own, as the Codex adapter's probe
  // follows its read of the git directories: the stop it is handed keeps the process from starting.
  // This tier starts no native process, so the adapter starts through a host that records each
  // spawn L0 asks of it and starts nothing.
  const directory = realpathSync.native(temporaryDirectory('rigger-adapter-stop-', { context: t }));
  const spawns = [];
  const host = { ...realHost, spawn(command) { spawns.push(command); throw new Error('the recording host starts no process'); } };
  const starting = { command: '/bin/sh', args: ['-c', ':'], cwd: directory, env: {}, timeout: 10_000, emitter: { emit: () => {} }, host };
  await runUntilStopped(undefined, starting).catch(() => {});
  assert.deepEqual(spawns, ['/bin/sh'], 'the premise: L0 asks the recording host to spawn where nothing stops it');
  spawns.length = 0;
  const awaiting = Promise.withResolvers();
  const reached = Promise.withResolvers();
  const prepared = Promise.withResolvers();
  const { here, handed } = dispatching(MAKER, { given: {
    endEarlier: async () => {},
    role: async ({ answer, cwd, stopping }) => {
      try {
        reached.resolve();
        await awaiting.promise;
        await runUntilStopped(stopping, starting);
        return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout };
      } finally {
        prepared.resolve();
      }
    },
  } });
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  const running = env.run(here.dispatches.dispatchRole, { card: CARD, interval: READ.interval }).then((value) => ({ value }), (reason) => ({ reason }));
  await reached.promise;
  env.cancel();
  await turn(t);
  awaiting.resolve();
  const settled = await running;
  assert.equal(settled.reason?.name, 'CancelledFailure', `an adapter's process after an await: it leaves as the cancellation: ${settled.reason ?? JSON.stringify(settled.value)}`);
  // The activity may leave before the role's preparation settles, so the spawns are read once it has.
  await prepared.promise;
  assert.deepEqual(spawns, [], 'an adapter\'s process after an await: L0 was asked to spawn it after the cancel');
  assert.deepEqual(handed, [], 'an adapter\'s process after an await: L1 was handed a dispatch');
});

test('a dispatch whose reads have not reached the Service for its heartbeat timeout has L1 end its group, and leaves only once the SDK delivers its end', async (t) => {
  const held = heldDispatch();
  let reaching = true;
  const reads = [];
  const { here, clock } = dispatching(MAKER, { settle: held.settle, contact: async (within) => { reads.push({ at: clock.now(), within }); return reaching; } });
  const { env, beats } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  let settled;
  const running = env.run(here.dispatches.dispatchRole, { card: CARD, interval: READ.interval }).then((value) => { settled = { value }; }, (reason) => { settled = { reason }; });
  let asked;
  held.asked.then(() => { asked = clock.now(); });
  await advance(t, clock, 2 * READ.interval);
  assert.ok(reads.length >= 3 && reads.every(({ within }) => within === READ.interval), `it reads the Service at each heartbeat, within the interval: ${JSON.stringify(reads)}`);
  reaching = false;
  const lastContact = reads.at(-1).at;
  await advance(t, clock, READ.timeout + 2 * READ.interval);
  assert.ok(asked !== undefined, 'L1 was asked to end the group');
  assert.ok(asked - lastContact > READ.timeout && asked - lastContact <= READ.timeout + READ.interval, `once the timeout passed with no contact, within an interval: ${asked - lastContact} ms after the last`);
  // The card's group ending may run while L1 settles the lost dispatch; the dispatch still waits for the SDK.
  assert.deepEqual(await context().env.run(here.dispatches.endGroups, { card: CARD }), { outcome: 'ended' });
  held.release();
  await advance(t, clock, 3 * READ.interval);
  assert.equal(settled, undefined, 'it waits for the SDK to deliver its end');
  assert.ok(beats.length > 0);
  env.cancel();
  await running;
  assert.equal(settled.reason?.name, 'CancelledFailure', `it leaves as the cancellation: ${settled.reason ?? JSON.stringify(settled.value)}`);
});

test('a dispatch whose reads keep reaching the Service is never ended by them, however long it runs', async (t) => {
  const held = heldDispatch();
  let asked = false;
  held.asked.then(() => { asked = true; });
  const { here, clock } = dispatching(MAKER, { settle: held.settle });
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  const running = env.run(here.dispatches.dispatchRole, { card: CARD, interval: READ.interval });
  await advance(t, clock, 4 * READ.timeout);
  assert.equal(asked, false, 'L1 was never asked to end it');
  held.release();
  assert.deepEqual(await running, { outcome: 'ran' });
});

/**
 * Runs a maker's dispatch in a controlled process table whose role's preparation starts a git, which
 * runs until something ends it, has the card's group ending run while it runs, and then has the
 * preparation, released, return or ask to start a further command, as `ordering` says. The
 * dispatch's worker hears of no cancel and its own heartbeat timeout never passes, as W2 while
 * prepared leaves it once the Service has timed the dispatch out. The card's group ending is the
 * fence: a command a dispatch started before it is recorded and ended by it, and one started after
 * it is a group of the claim that nothing ends.
 */
async function fencedByGroupEnding(t, ordering) {
  const world = trackerWorld(manualClock(0));
  world.spawned = 0;
  const spawn = world.host.spawn;
  world.host.spawn = (...args) => { world.spawned += 1; return spawn(...args); };
  const root = realpathSync.native(temporaryDirectory('rigger-group-ending-fence-', { context: t }));
  const made = Object.fromEntries(['path', 'scratch', 'repository'].map((name) => [name, join(root, name)]));
  for (const each of Object.values(made)) mkdirSync(each);
  const reached = Promise.withResolvers();
  const released = Promise.withResolvers();
  const prepared = Promise.withResolvers();
  const asked = [];
  const run = (stopping, cwd) => runUntilStopped(stopping, { command: '/controlled/git', args: [], cwd, env: {}, timeout: 600_000, emitter: { emit: () => {} }, host: world.host });
  const { here } = dispatching(MAKER, { given: {
    host: world.host, dispatch: dispatchOnL1, endEarlier: async () => {}, workspace: async () => ({ ...made, branch: 'rigger-12' }),
    role: async ({ answer, cwd, stopping }) => {
      try {
        // The preparation's git, recorded as the dispatch's group, runs until something ends it.
        const read = run(stopping, cwd).catch(() => {});
        reached.resolve();
        await read;
        await released.promise;
        if (ordering === 'the preparation asks to start a further command') asked.push(await run(stopping, cwd).then(() => 'started', (failure) => failure.code));
        return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout };
      } finally {
        prepared.resolve();
      }
    },
  } });
  t.after(() => world.finish());
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  const running = env.run(here.dispatches.dispatchRole, { card: CARD, interval: READ.interval }).then((value) => ({ value }), (reason) => ({ reason }));
  await reached.promise;
  while (readGroups(join(here.directory, 'state')).length === 0) await turn(t);
  assert.equal(world.spawned, 1, `${ordering}: the premise: the preparation's git runs as the group ending starts`);
  assert.deepEqual(await context().env.run(here.dispatches.endGroups, { card: CARD }), { outcome: 'ended' }, `${ordering}: the group ending settled`);
  assert.ok(world.signals.some(({ target, name }) => target === -world.group && name === 'SIGKILL'), `${ordering}: the premise: the group ending killed the preparation's git: ${JSON.stringify(world.signals)}`);
  released.resolve();
  const { value, reason } = await running;
  await prepared.promise;
  assert.equal(world.spawned, 1, `${ordering}: a command of the dispatch started after the card's group ending`);
  if (ordering === 'the preparation asks to start a further command') assert.notDeepEqual(asked, ['started'], `${ordering}: the further command started`);
  assert.notDeepEqual(value, { outcome: 'ran' }, `${ordering}: the dispatch completed as ran: ${reason ?? JSON.stringify(value)}`);
  assert.ok(reason !== undefined, `${ordering}: the dispatch settled without a failure: ${JSON.stringify(value)}`);
}

// proves R-STATE-50
test('a maker\'s dispatch whose card\'s group ending has ended the git its role\'s preparation started starts no command once the preparation returns, and settles without completing as ran', async (t) => {
  await fencedByGroupEnding(t, 'the preparation returns');
});

// proves R-STATE-50
test('a maker\'s dispatch whose card\'s group ending has ended the git its role\'s preparation started starts no further command the preparation asks for, and settles without completing as ran', async (t) => {
  await fencedByGroupEnding(t, 'the preparation asks to start a further command');
});

// proves R-CONFIG-12
test('`decide` reads the heartbeat settings once for each dispatch it answers, as it answers it, answers the pair it read, and reads none for an answer that dispatches nothing', async () => {
  const reads = [{ timeout: 20_000, interval: 5_000 }, { timeout: 30_000, interval: 2_000 }];
  let read = 0;
  const readHeartbeat = async () => reads[read++];
  for (const [world, expected] of [[STEP, reads[0]], [JUDGES, reads[1]]]) {
    const here = activitiesWorld({ ...world, readHeartbeat });
    const answered = await context().env.run(here.acts.decide, { card: CARD });
    assert.equal(answered.heartbeatTimeout, expected.timeout);
    assert.equal(answered.heartbeatInterval, expected.interval);
  }
  assert.equal(read, 2, 'one read for each dispatch answered');
  const ready = activitiesWorld({ readHeartbeat });
  const answered = await context().env.run(ready.acts.decide, { card: CARD });
  assert.deepEqual(answered, { action: 'dispatch', code: 'work-owed', round: 1, prepare: true }, 'an attempt whose workspace is still to be made dispatches nothing yet');
  assert.equal(read, 2, 'and reads nothing');
});

test('a dispatch names its attempt to L1: the judges of one run the same one, and a later run\'s judge or an attempt\'s maker another', async () => {
  const attempts = {};
  const { here, handed } = dispatching(JUDGES);
  const first = context();
  await first.env.run(here.acts.decide, { card: CARD });
  await first.env.run(here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
  for (const name of ['first', 'second']) {
    await first.env.run(here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: READ.interval });
    attempts[name] = handed.at(-1).attemptId;
  }
  const later = new MockActivityEnvironment({ heartbeatTimeoutMs: READ.timeout, workflowExecution: { workflowId: 'card-12', runId: 'a-later-run' } });
  await later.run(here.acts.decide, { card: CARD });
  await later.run(here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
  await later.run(here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: READ.interval });
  attempts.later = handed.at(-1).attemptId;
  const maker = dispatching(MAKER);
  await first.env.run(maker.here.acts.decide, { card: CARD });
  await first.env.run(maker.here.dispatches.prepareWorkspace, { card: CARD });
  await first.env.run(maker.here.dispatches.dispatchRole, { card: CARD, interval: READ.interval });
  attempts.maker = maker.handed.at(-1).attemptId;
  let said = { action: 'dispatch', code: 'work-owed', why: 'a maker is owed', maker: { ...HANDED.roles.engineer, role: 'engineer', instruction: 'dispatch: <the dispatch id>' } };
  const across = dispatching({ facts: async () => () => said });
  const earlier = context();
  await earlier.env.run(across.here.acts.decide, { card: CARD });
  await earlier.env.run(across.here.dispatches.prepareWorkspace, { card: CARD });
  await earlier.env.run(across.here.dispatches.dispatchRole, { card: CARD, interval: READ.interval });
  said = { action: 'judge', code: 'judges-owed', why: 'a review is owed', judges: [{ ...HANDED.roles.reviewer, role: 'reviewer', facts: { head: HEAD }, steps: [], instruction: 'dispatch: <the dispatch id>' }] };
  const after = new MockActivityEnvironment({ heartbeatTimeoutMs: READ.timeout, workflowExecution: { workflowId: 'card-12', runId: 'a-run-after-the-maker' } });
  await after.run(across.here.acts.decide, { card: CARD });
  await after.run(across.here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
  await after.run(across.here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: READ.interval });
  attempts.earlierMaker = across.handed[0].attemptId;
  attempts.laterJudge = across.handed[1].attemptId;
  assert.equal(typeof attempts.first, 'string');
  assert.equal(attempts.second, attempts.first, 'two judges of one run are of one attempt');
  assert.notEqual(attempts.laterJudge, attempts.earlierMaker, 'a later run\'s judge on the same worker is not of an earlier run\'s attempt');
  assert.notEqual(attempts.later, attempts.first, 'a later run\'s judge is of another');
  assert.ok(![attempts.first, attempts.later].includes(attempts.maker), 'and an attempt\'s maker of its own');
});

test('each dispatch records L3\'s `dispatch` event as v0\'s loop words it: a step with its attempt or its judge, a maker with its role and attempt, and a judge with its role, each tier its answer names', async () => {
  for (const [what, world, steps, fields] of [
    ['a maker', MAKER, [['prepareWorkspace', {}], ['dispatchRole', {}]], { role: 'engineer', attempt: 1 }],
    ['a step in the attempt\'s workspace', STEP, [['prepareWorkspace', {}], ['dispatchStep', {}]], { step: 'install', attempt: 1 }],
    ['a judge', JUDGES, [['prepareWorkspace', { judge: 'reviewer' }], ['dispatchRole', { judge: 'reviewer' }]], { role: 'reviewer' }],
    ['a step in a judge\'s directory', JUDGES, [['prepareWorkspace', { judge: 'reviewer' }], ['dispatchStep', { judge: 'reviewer', step: 'install' }]], { step: 'install', role: 'reviewer' }],
  ]) {
    const { here, handed } = dispatching(world);
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    for (const [name, input] of steps) await env.run(here.dispatches[name], { card: CARD, ...input, interval: READ.interval });
    const events = here.events().filter(({ event, layer }) => event === 'dispatch' && layer === 'L3');
    assert.equal(events.length, 1, what);
    const { event, layer, card, dispatch, ts, run, ...recorded } = events[0];
    assert.deepEqual(recorded, fields, what);
    assert.equal(card, CARD, what);
    assert.equal(dispatch, handed[0].id, `${what}: under the id L1 was handed`);
  }
});

test('judges whose directories are made at once each keep their own, and each runs from it', async () => {
  const kinds = { change: { ...KINDS.change, judges: ['reviewer', 'architect', 'owner'] } };
  const handedRoles = { ...HANDED, roles: { ...HANDED.roles, architect: { agent: '.claude/agents/architect.md', timeout: ROLE } } };
  const ran = {};
  const { here, handed } = dispatching({ ...JUDGES, kinds, handed: handedRoles }, { given: {
    judgeDirectory: async (card, judge) => { await Promise.resolve(); return { ...JUDGE_DIRECTORY, path: `/judges/${judge}`, main: `/judges/${judge}/main`, head: `/judges/${judge}/head` }; },
    role: async ({ answer, cwd }) => { ran[answer.role] = cwd; return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }; },
  } });
  assert.equal((await context().env.run(here.acts.decide, { card: CARD })).action, 'judge');
  const judges = ['reviewer', 'architect'];
  assert.deepEqual(await Promise.all(judges.map((judge) => context().env.run(here.dispatches.prepareWorkspace, { card: CARD, judge }))), [{ outcome: 'made' }, { outcome: 'made' }]);
  assert.deepEqual(await Promise.all(judges.map((judge) => context().env.run(here.dispatches.dispatchRole, { card: CARD, judge, interval: READ.interval }))), [{ outcome: 'ran' }, { outcome: 'ran' }]);
  assert.deepEqual(ran, { reviewer: '/judges/reviewer/main', architect: '/judges/architect/main' }, 'each judge runs from its own directory');
  assert.equal(handed.length, 2);
});

test('a role is handed L2\'s instruction for the id L3 records its dispatch under: a maker\'s escalation and a judge\'s marker each name it', async () => {
  for (const [what, world, input] of [['a maker', MAKER, {}], ['a judge', JUDGES, { judge: 'reviewer' }]]) {
    const instructions = [];
    const { here, handed } = dispatching(world, { given: {
      role: async ({ answer, cwd, id }) => { instructions.push({ instruction: answer.instruction, id }); return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }; },
    } });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, { card: CARD, ...input });
    await env.run(here.dispatches.dispatchRole, { card: CARD, ...input, interval: READ.interval });
    assert.equal(instructions.length, 1, what);
    const [{ instruction, id }] = instructions;
    assert.equal(id, handed[0].id, `${what}: the id L1 was handed`);
    assert.equal(id, here.events().find(({ event, layer }) => event === 'dispatch' && layer === 'L3').dispatch, `${what}: the id L3 recorded`);
    assert.ok(instruction.includes(`dispatch: ${id}`), `${what}: its instruction names the dispatch: ${instruction}`);
    assert.equal(instruction.includes('<the dispatch id>'), false, `${what}: and leaves no slot unfilled`);
  }
});

test('an attempt\'s workspace, a judge\'s directory and a role\'s preparation each start only once L1 has ended what an earlier attempt at the card left', async () => {
  for (const [what, world, input] of [['a maker', MAKER, {}], ['a judge', JUDGES, { judge: 'reviewer' }]]) {
    const order = [];
    const { here, handed } = dispatching(world, { given: {
      endEarlier: async ({ card, attemptId }) => { order.push(['ended', card, attemptId]); },
      workspace: async () => { order.push(['workspace']); return WORKSPACE; },
      judgeDirectory: async () => { order.push(['directory']); return JUDGE_DIRECTORY; },
      role: async ({ answer, cwd }) => { order.push(['role']); return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }; },
    } });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, { card: CARD, ...input });
    await env.run(here.dispatches.dispatchRole, { card: CARD, ...input, interval: READ.interval });
    const ended = ['ended', CARD, handed[0].attemptId];
    assert.deepEqual(order, [ended, [input.judge === undefined ? 'workspace' : 'directory'], ended, ['role']], what);
  }
});

test('an attempt\'s workspace is made from the head an answered or continuing attempt starts from, again for a retry of it, and from none for a fresh one', async () => {
  const fresh = { action: 'dispatch', code: 'work-owed', why: 'an attempt is owed' };
  const answered = { ...fresh, from: HEAD, head: HEAD };
  const continuing = { action: 'continue', code: 'needs-revision', why: 'revise it', pull: 21, head: HEAD, markers: [] };
  const again = { action: 'again', code: 'attempt-again', why: 'make it again' };
  for (const [what, answers, expected] of [
    ['a fresh attempt', [fresh], [undefined]],
    ['an answered card continuing from its line of work', [answered], [HEAD]],
    ['a continuing attempt', [continuing], [HEAD]],
    ['an answered card\'s attempt made again', [answered, again], [HEAD, HEAD]],
    ['a fresh attempt made again', [fresh, again], [undefined, undefined]],
  ]) {
    const heads = [];
    let said;
    const { here } = dispatching({ facts: async () => () => said }, { given: { workspace: async (card, head) => { heads.push(head); return WORKSPACE; } } });
    const { env } = context();
    for (const answer of answers) {
      said = answer;
      await env.run(here.acts.decide, { card: CARD });
      await env.run(here.dispatches.prepareWorkspace, { card: CARD });
    }
    assert.deepEqual(heads, expected, what);
  }
});

test('the panel decision `decide` answers once a judge\'s required step failed names that judge as withheld, so the engine keeps the card out of later pulls as v0 does', async () => {
  const { here } = dispatching(JUDGES, { settle: async () => ({ exit: 1, stdout: Buffer.from(''), stderr: Buffer.from('') }) });
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
  const step = await env.run(here.dispatches.dispatchStep, { card: CARD, judge: 'reviewer', step: 'install', interval: READ.interval });
  assert.equal(step.outcome, 'withheld', 'L2 withheld the judge at its failed step');
  assert.deepEqual(await env.run(here.acts.decide, { card: CARD }), { action: 'ignore', code: 'panel-ended', withheld: ['reviewer'] });
});

/** A no-clock run's memory, as `loop()` and both activity factories are handed it, empty. */
const freshMemory = () => ({ actions: new Set(), deferred: new Set(), barred: new Set() });

// The architect's ruling on #2083: `dispatchRole` records a judge's identity into the no-clock
// memory once L1 settles its dispatch with a result, fulfilled or rejected carrying one, as
// `judgeWork` records it, where the identity is `judgeIdentity` of the judge as L2 prepared it.
test('handed a memory, a judge\'s dispatch L1 settled with a result adds that judge\'s identity to it, and nothing else', async () => {
  // L1 ending the judge's group once the Service cancels the activity, as on a timeout: it settles
  // with the result of the run it ended, and the activity then leaves as the cancellation.
  const begun = Promise.withResolvers();
  const ended = (options) => new Promise((resolve, reject) => {
    begun.resolve();
    options.stopping.addEventListener('abort', () => reject(Object.assign(new Error('the judge\'s group was ended'), { result: { exit: null, signal: 'SIGTERM', stdout: Buffer.from(''), stderr: Buffer.from('') } })), { once: true });
  });
  for (const [what, settle, cancelled] of [
    ['a dispatch L1 settled fulfilled', async () => ({ exit: 0, stdout: Buffer.from(''), stderr: Buffer.from('') })],
    ['a dispatch L1 rejected carrying its result', async () => { throw Object.assign(new Error('the judge ran past its time'), { result: { exit: null, timedOut: true, stdout: Buffer.from(''), stderr: Buffer.from('') } }); }],
    ['a dispatch the Service cancelled, L1 settling with the result of the group it ended', ended, true],
  ]) {
    const memory = freshMemory();
    const prepared = [];
    const { here } = dispatching(JUDGES, { settle, given: {
      memory,
      role: async ({ answer, cwd }) => { prepared.push(answer); return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }; },
    } });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
    const dispatched = env.run(here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: READ.interval });
    if (cancelled) {
      await begun.promise;
      env.cancel();
      const left = await dispatched.then(() => undefined, (reason) => reason);
      assert.equal(left?.name, 'CancelledFailure', `${what}: the premise, the activity left as the cancellation`);
    } else {
      await dispatched;
    }
    assert.equal(prepared.length, 1, `${what}: the reviewer was prepared once`);
    assert.deepEqual([...memory.actions], [`${CARD}:${judgeIdentity(prepared[0])}`], `${what}: the reviewer's identity, as L2 prepared it`);
    assert.deepEqual([...memory.deferred, ...memory.barred], [], `${what}: and nothing else`);
  }
});

/** L2's panel of the reviewer alone at `HEAD`, as `decide` reads it, with its dispatch to prepare. */
const REVIEW_OWED = { action: 'judge', code: 'judges-owed', why: 'a review is owed', judges: [{ ...HANDED.roles.reviewer, role: 'reviewer', provider: 'codex', facts: { pull: 21, head: HEAD }, steps: [], instruction: 'dispatch: <the dispatch id>' }] };

test('handed a memory, a judge L2 withholds as it prepares its dispatch adds nothing to it', async () => {
  // L2 answers at the judge's preparation as `preparedJudge` in `src/workflow/judges.mjs` can: an
  // escalation for a prompt still past its provider's limit, or an answer naming no such judge.
  for (const [what, prepared] of [
    ['an escalation for a prompt too long', { action: 'escalate', code: 'prompt-too-long', category: 'ambiguous', raiser: 'loop', pull: 21, head: HEAD, why: 'the prompt is too long' }],
    ['an answer naming no such judge', { action: 'ignore', code: null, why: 'no judge is owed' }],
  ]) {
    const memory = freshMemory();
    const { here, handed } = dispatching({ ...JUDGES, facts: async () => (item, outcomes, options = {}) => (options.judgeDispatch === undefined ? REVIEW_OWED : prepared) }, { given: { memory } });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
    const ran = await env.run(here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: READ.interval });
    assert.notEqual(ran.outcome, 'ran', `${what}: the premise, a judge withheld at its preparation: ${JSON.stringify(ran)}`);
    assert.equal(handed.length, 0, `${what}: and nothing dispatched on L1`);
    assert.deepEqual([...memory.actions, ...memory.deferred, ...memory.barred], [], `${what}: the memory holds nothing`);
  }
});

test('handed a memory, a judge\'s dispatch L1 reports not started adds nothing to it', async () => {
  const memory = freshMemory();
  const { here } = dispatching(JUDGES, { settle: async () => { throw Object.assign(new Error('the reviewer\'s command was not found'), { code: NOT_STARTED }); }, given: { memory } });
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
  const ran = await env.run(here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: READ.interval });
  assert.notEqual(ran.outcome, 'ran', `the premise, a dispatch that never started: ${JSON.stringify(ran)}`);
  assert.deepEqual([...memory.actions, ...memory.deferred, ...memory.barred], [], 'the memory holds nothing');
});

// The break: a judge's dispatch that never started is concluded by `dispatchRole`'s own return, and
// again by the `settleJudge` the workflow runs once the Service ends that dispatch by a timeout, so
// L2 counts the one failure twice and holds where it should try the judge once more ("Redo on
// Temporal"). The not-started rejection carries a start cause L2 classifies, so it is tried again.
// proves R-FAIL-2
test('a judge\'s dispatch that never started is concluded once: a settle of it after `dispatchRole` concluded it answers the same and has L2 decide nothing more', async () => {
  const { here } = dispatching(JUDGES, { settle: async () => { throw Object.assign(new Error('the reviewer\'s command was not found'), { code: NOT_STARTED, startCause: { kind: 'command-missing', command: 'claude' } }); } });
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD, judge: 'reviewer' });
  const ran = await env.run(here.dispatches.dispatchRole, { card: CARD, judge: 'reviewer', interval: READ.interval });
  assert.notEqual(ran.outcome, 'ran', `the premise, a dispatch that never started: ${JSON.stringify(ran)}`);
  const decided = () => here.events().filter(({ event }) => event === 'attempt.decided');
  assert.equal(decided().length, 1, 'the premise: L2 decided the dispatch once as it returned');
  const settled = await env.run(here.acts.settleJudge, { card: CARD, judge: 'reviewer' });
  assert.deepEqual(settled, ran, 'the settle answers what the dispatch was concluded to');
  assert.deepEqual(decided().map(({ decision }) => decision), ['again'], 'L2 decided it once, trying the judge once more');
});

// proves R-WORK-80, R-RECORD-7
test('asked for a finished directory, the removal activity hands L1 what the settle that finished it read, under the id of the dispatch that ended, and whether the latest read of the labels failed', async (t) => {
  let asked;
  let labels;
  const role = async ({ answer, cwd }) => ({ command: '/agent', args: [], cwd, workspace: cwd, scratch: '/scratch/one', env: {}, timeout: answer.timeout });
  const given = { role, emptyDirectory: async (finished) => { asked.push(finished); return { left: [], unrecorded: [] }; }, l2: { carriesEscalation: async () => labels.shift()() } };
  const open = (repository) => Object.assign(repository, structuredClone(pushed), { issues: repository.issues });
  const roles = { ...HANDED.roles, engineer: { ...HANDED.roles.engineer, provider: 'codex' } };
  const failed = () => { throw new Error('HTTP 502'); };
  for (const [name, world, judge, head, provider] of [
    ['the workspace', { ...MAKER, maker: () => ({ tip: HEAD }), handed: { ...MAKER.handed, roles } }, undefined, HEAD, 'codex'],
    ['a judge\'s directory', JUDGES, 'reviewer'],
  ]) for (const [read, answers, expected] of [
    ['the label found', [() => true], [{ escalated: true, unread: false }]],
    ['the read failed', [failed], [{ escalated: undefined, unread: true }]],
    // One run dispatches a judge again, and its later read stands.
    ...(judge === undefined ? [] : [['the read failed, and a later one succeeded', [failed, () => false], [{ escalated: undefined, unread: true }, { escalated: false, unread: false }]]]),
  ]) await t.test(`${name}, ${read}`, async () => {
    asked = [];
    labels = [...answers];
    const { here } = dispatching(world, { given, settle: async () => { if (judge === undefined) here.alter(open); return { exit: 0, stdout: Buffer.from(''), stderr: Buffer.from('') }; } });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    if (judge === undefined) await env.run(here.acts.changeColumn, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, { card: CARD, judge });
    for (const [at, each] of expected.entries()) {
      await env.run(here.dispatches.dispatchRole, { card: CARD, judge, interval: READ.interval });
      const settled = await env.run(judge === undefined ? here.acts.settleMaker : here.acts.settleJudge, { card: CARD, judge });
      if (judge === undefined) assert.equal(settled.outcome, 'review');
      assert.equal(asked.length, at, 'no settle asks for it itself');
      assert.deepEqual(await env.run(here.dispatches.removeWorkspace, { card: CARD, finished: true, judge }), { outcome: 'removed' });
      const { dispatch } = here.events().filter(({ layer, event }) => layer === 'L3' && event === 'dispatch').at(-1);
      assert.deepEqual(asked.at(-1), { card: CARD, role: judge, dispatch, ...each, head, provider });
    }
  });
});

// Card #2128: a maker's or a judge's dispatch its provider stopped at a usage limit, settled.

/** The time Claude Code's adapter answers for a `rate_limit_event` whose `resetsAt` is 1798236000, as test/usage-limit.test.mjs works it out by hand. */
const RESETS = '2026-12-25T22:00:00.000Z';

/** One line of Claude Code's `stream-json` output holding its `rate_limit_event`, in the shape card #2005 recorded on Claude Code 2.1.358. */
const usageEvent = (info) => Buffer.from(`${JSON.stringify({ type: 'rate_limit_event', rate_limit_info: info })}\n`);

/**
 * What L1's `dispatch` leaves of a command its provider stopped at a usage limit: exit 1, with the
 * provider and its adapter's answer, a reset time only where the CLI gave one (`limitedBy` in
 * `src/execution/run.mjs`, shown by test/usage-limit.test.mjs's test of L1's result).
 */
const limitedExit = (resetsAt) => ({ exit: 1, stdout: usageEvent({ status: 'rejected', ...(resetsAt === undefined ? {} : { resetsAt: 1798236000 }) }), stderr: Buffer.from(''), usageLimit: { provider: 'claude', ...(resetsAt === undefined ? {} : { resetsAt }) } });

/**
 * What L1's `dispatch` leaves of each row of R-FAIL-9 whose scope is out, but the row on a limit that
 * has reset: it asks no adapter about a zero exit or a dispatch past its time, and Claude Code's
 * adapter answers nothing for a status refusing nothing or for text not its own event, so none
 * carries `usageLimit` (`limitedBy` in `src/execution/run.mjs`; test/usage-limit.test.mjs). A
 * command its timeout ended exits 128 and the number of the signal that killed it, here SIGKILL's
 * (`signalled` in `src/substrate/process.mjs`).
 */
const OUT_ROWS = Object.freeze({
  'exited successfully, a usage limit reported at some point': { exit: 0, stdout: usageEvent({ status: 'rejected', resetsAt: 1798236000 }), stderr: Buffer.from('') },
  'ran past its time, a usage limit reported': { exit: 137, timedOut: true, stdout: usageEvent({ status: 'rejected', resetsAt: 1798236000 }), stderr: Buffer.from('') },
  'a usage status that refuses nothing': { exit: 1, stdout: usageEvent({ status: 'allowed', resetsAt: 1798236000 }), stderr: Buffer.from('') },
  'nothing Rigger recognises as a usage limit': { exit: 1, stdout: Buffer.from('Claude AI usage limit reached\n'), stderr: Buffer.from('') },
});

/** An activity's context, as a worker gives it, and each entry the worker's log is told. */
function logging() {
  const logged = [];
  const keep = (level) => (message, meta) => logged.push({ level, message, meta });
  const logger = { log: (level, message, meta) => logged.push({ level, message, meta }), trace: keep('TRACE'), debug: keep('DEBUG'), info: keep('INFO'), warn: keep('WARN'), error: keep('ERROR') };
  return { env: new MockActivityEnvironment({ heartbeatTimeoutMs: READ.timeout, startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: NOW }, { logger }), logged };
}

/** The engine's admission handle as a double: each close is listed in `order` as it is asked, and answers the closer it linked. */
const listingAdmission = (order) => ({ close: async ({ reason }) => { order.push({ close: reason }); return { id: 'abc123', reason, run: 'r-1' }; } });

/**
 * A run of card `CARD` that has asked `decide`, claimed the card for its maker, or, for `judges`,
 * a panel of those agent judges, and made each directory; each dispatch L1 then runs, its command
 * the role's name, ends as `ends` gives for that role; where `ending` is set, the scene does not await
 * the dispatches, which it answers as `dispatched`, so a settle can run while L1 still runs one. `order`
 * lists each admission close as it is asked and each forge call as it starts; `admission` and
 * `notices` stand in for the engine's where given.
 */
async function limitScene({ judges, ends, admission, notices = noticeQueue(), world = {}, ending = false }) {
  const order = [];
  const base = judges === undefined ? MAKER : JUDGES;
  const kinds = judges === undefined ? KINDS : { change: { ...KINDS.change, judges: [...judges, 'owner'] } };
  const roles = { ...HANDED.roles, architect: { agent: '.claude/agents/architect.md', timeout: ROLE } };
  const { here, handed } = dispatching({ ...base, kinds, handed: { ...base.handed, roles }, admission: admission ?? listingAdmission(order), notices, maker: () => ({}), before: async (call) => { order.push(call.side); }, ...world }, {
    settle: async ({ command }) => ends[command],
    given: {
      judgeDirectory: async (card, judge) => ({ ...JUDGE_DIRECTORY, path: `/judges/${judge}`, main: `/judges/${judge}/main`, head: `/judges/${judge}/head` }),
      role: async ({ answer, cwd }) => ({ command: answer.role, args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
    },
  });
  const { env, logged } = logging();
  await env.run(here.acts.decide, { card: CARD });
  if (judges === undefined) await env.run(here.acts.changeColumn, { card: CARD });
  for (const judge of judges ?? [undefined]) await env.run(here.dispatches.prepareWorkspace, { card: CARD, judge });
  const dispatched = (judges ?? [undefined]).map((judge) => env.run(here.dispatches.dispatchRole, { card: CARD, judge, interval: READ.interval }));
  if (!ending) await Promise.all(dispatched);
  const settle = (judge) => env.run(judge === undefined ? here.acts.settleMaker : here.acts.settleJudge, { card: CARD, judge });
  return { here, handed, env, logged, order, settle, dispatched, closes: () => order.filter((each) => each.close !== undefined) };
}

/** Each role a test settles: the maker, or the judge `reviewer`. */
const SETTLED = Object.freeze([['a maker', undefined, 'engineer'], ['a judge', ['reviewer'], 'reviewer']]);

// The break: a maker's or a judge's settle reads no usage limit, so admission stays open and Rigger dispatches to a provider that refuses.
// proves R-FAIL-9
test('a maker\'s and a judge\'s settle each close admission for a dispatch its provider stopped at a usage limit, the closer\'s reason naming the provider and the time it resets, or that the time is not known', async (t) => {
  for (const [whose, judges, role] of SETTLED) {
    for (const [given, resetsAt, said] of [['a reset time', RESETS, `the limit resets at ${RESETS}`], ['no reset time', undefined, 'its reset time is not known']]) {
      await t.test(`${whose}, ${given}`, async () => {
        const scene = await limitScene({ judges, ends: { [role]: limitedExit(resetsAt) } });
        const settled = await scene.settle(judges?.[0]);
        assert.equal(settled.held, 'closed', `the settle answers the hold: ${JSON.stringify(settled)}`);
        const [close, ...more] = scene.closes();
        assert.deepEqual(more, [], 'one closer');
        assert.ok(close.close.includes('provider `claude`'), `the reason names the provider: ${close.close}`);
        assert.ok(close.close.includes(said), `and ${said}: ${close.close}`);
      });
    }
  }
});

// The break: the settle closes admission for any non-zero exit, or for a limit L1 reported in output it did not take as one.
// proves R-FAIL-9
test('a maker\'s and a judge\'s settle close no admission for any row of R-FAIL-9 whose scope is out', async (t) => {
  for (const [whose, judges, role] of SETTLED) {
    for (const [row, ending] of Object.entries(OUT_ROWS)) {
      await t.test(`${whose}, ${row}`, async () => {
        const scene = await limitScene({ judges, ends: { [role]: ending } });
        const settled = await scene.settle(judges?.[0]);
        assert.deepEqual(scene.closes(), [], 'no closer linked for the dispatch');
        assert.equal('held' in settled, false, `the settle answers no hold: ${JSON.stringify(settled)}`);
      });
    }
  }
});

// The break: the close follows L2's read of the forge, so a read that fails or hangs leaves admission open.
test('a maker\'s and a judge\'s settle close admission for a usage limit before L2\'s first forge read for the settle', async () => {
  for (const [whose, judges, role] of SETTLED) {
    const scene = await limitScene({ judges, ends: { [role]: limitedExit(RESETS) }, notices: { hold: async () => ({ issue: 30 }) } });
    const at = scene.order.length;
    await scene.settle(judges?.[0]);
    const during = scene.order.slice(at);
    const closed = during.findIndex((each) => each.close !== undefined);
    assert.ok(closed !== -1, `${whose}: the premise, admission closed`);
    assert.ok(during.includes('read'), `${whose}: the premise, the settle read the forge: ${JSON.stringify(during)}`);
    assert.ok(closed < during.indexOf('read'), `${whose}: closed before the first read: ${JSON.stringify(during)}`);
  }
});

// The break: a judge whose dispatch the Service ended is settled with no read of its limit.
// proves R-FAIL-9
test('a judge\'s settle of a dispatch the Service ended by a timeout, the judge stopped at a usage limit, closes admission once L1\'s outcome is in', async () => {
  const l1 = Promise.withResolvers();
  const scene = await limitScene({ judges: ['reviewer'], ends: { reviewer: l1.promise }, ending: true });
  // The Service has ended the dispatch, so the workflow settles it while L1 still runs it, as `dispatched` in workflows.mjs does.
  const settling = scene.settle('reviewer');
  await Promise.resolve();
  assert.deepEqual(scene.closes(), [], 'the premise: nothing closed while L1 runs the judge');
  l1.resolve(limitedExit(RESETS));
  const settled = await settling;
  assert.equal(settled.held, 'closed', `the settle answers the hold: ${JSON.stringify(settled)}`);
  assert.equal(scene.closes().length, 1, 'admission closed by the settle');
  await scene.dispatched[0];
});

// The break: a limit counts as a judge's failure, so a second limit at a head escalates a judge that never failed.
// proves R-LOOP-50
test('a judge stopped at a usage limit that left no verdict Rigger can read is settled with no judge.failed recorded for it', async () => {
  const scene = await limitScene({ judges: ['reviewer'], ends: { reviewer: limitedExit(RESETS) } });
  const settled = await scene.settle('reviewer');
  assert.equal(settled.held, 'closed', 'the premise: the limit held');
  assert.ok(scene.here.events().some(({ event }) => event === 'dispatch'), 'the premise: the judge was dispatched');
  assert.deepEqual(scene.here.events().filter(({ event }) => event === 'judge.failed'), [], 'no judge.failed');
});

/** The status issue an earlier hold opened, still open with its label, as the forge holds it. */
const OPEN_STATUS = Object.freeze({ number: 30, title: 'Rigger closed admission', body: 'It was held.\n\nHold: `0123abcd`\n', labels: ['rigger:status'] });

// The break: a maker's limit with admission already closed links nothing, or tells the owner nothing of the card.
// proves R-FAIL-9, R-SCHED-25
test('given admission closed by another card\'s hold, a maker\'s settle at a usage limit leaves it closed, links a closer of its own unless its card already holds one under the claim, and tells the open status issue of the card', async () => {
  const state = stateOf();
  seed(state, 'hold-0123abcd.json', JSON.stringify({ reason: 'card #7 was held after two failures the same way', time: NOW, run: 'r-earlier' }));
  const admission = moduleOver(state);
  const scene = await limitScene({ ends: { engineer: limitedExit(RESETS) }, admission, world: { repository: { issues: [OPEN_STATUS] } } });
  assert.equal(admission.read().state, 'closed', 'the premise: admission closed by another card');
  const settled = await scene.settle();
  assert.equal(settled.held, 'closed', `the settle answers the hold: ${JSON.stringify(settled)}`);
  const after = admission.read();
  assert.equal(after.state, 'closed', 'admission stays closed');
  const own = after.closers.filter(({ reason }) => reason.includes(`card #${CARD}'s role \`engineer\``));
  assert.equal(own.length, 1, `a closer of the card's own linked: ${JSON.stringify(after.closers)}`);
  assert.equal(after.closers.length, 2, 'beside the other card\'s');
  const comments = scene.here.held().repository.issues.find(({ number }) => number === OPEN_STATUS.number).comments ?? [];
  assert.equal(comments.length, 1, 'the open status issue told');
  assert.ok(comments[0].body.includes(`#${CARD}`) && comments[0].body.includes(RESETS), `of the card and its limit: ${comments[0].body}`);
  // Its card's hold now stands under the claim, so a later settle in the run links no second closer.
  assert.equal((await scene.settle()).held, 'closed', 'a later settle answers the same hold');
  assert.equal(admission.read().closers.length, 2, 'and links no closer of its own');
  // A later run's claim: the card's closer is the earlier run's, so a settle at a usage limit links one of its own.
  const later = new MockActivityEnvironment({ heartbeatTimeoutMs: READ.timeout, startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: NOW, workflowExecution: { workflowId: `card-${CARD}`, runId: 'a-later-run' } });
  await later.run(scene.here.acts.decide, { card: CARD });
  await later.run(scene.here.acts.changeColumn, { card: CARD });
  await later.run(scene.here.dispatches.prepareWorkspace, { card: CARD });
  await later.run(scene.here.dispatches.dispatchRole, { card: CARD, interval: READ.interval });
  assert.equal((await later.run(scene.here.acts.settleMaker, { card: CARD })).held, 'closed', 'the later run\'s settle answers its own hold');
  const ours = admission.read().closers.filter(({ reason }) => reason.includes(`card #${CARD}'s role \`engineer\``));
  assert.equal(ours.length, 2, `the later run links a closer of its own: ${JSON.stringify(admission.read().closers)}`);
  assert.equal(admission.read().state, 'closed', 'and admission stays closed');
});

// The break: a judge's hold after two failures answers by the card's earlier usage limit's closer,
// so that limit's reset lifts both holds (R-FAIL-8; R-SCHED-176, a usage limit and a hold after two failures).
// proves R-SCHED-176
test('a judge stopped at a usage limit, and then another whose dispatch twice never starts, link a closer for each hold', async () => {
  const admission = moduleOver(stateOf());
  const unstarted = () => Promise.reject(Object.assign(new Error('the architect\'s command was not found'), { code: NOT_STARTED, startCause: { kind: 'command-missing', command: 'claude' } }));
  const scene = await limitScene({ judges: ['reviewer', 'architect'], ends: { reviewer: limitedExit(RESETS), get architect() { return unstarted(); } }, admission, notices: { hold: async () => ({ issue: 30 }) } });
  assert.equal((await scene.settle('reviewer')).held, 'closed', 'the premise: the reviewer\'s settle closed admission at its limit');
  await scene.env.run(scene.here.dispatches.prepareWorkspace, { card: CARD, judge: 'architect' });
  const again = await scene.env.run(scene.here.dispatches.dispatchRole, { card: CARD, judge: 'architect', interval: READ.interval });
  assert.equal(again.outcome, 'held', `the premise: the architect's second dispatch that never started held the card: ${JSON.stringify(again)}`);
  const closers = admission.read().closers;
  assert.equal(closers.length, 2, `a closer for each hold: ${JSON.stringify(closers)}`);
  assert.deepEqual(closers.map(({ limit }) => limit?.provider).sort(), ['claude', undefined]);
});

// The break: each judge's limit links a closer of its own, or the second judge's settle, run while the first's close is in flight, closes again.
// proves R-FAIL-9
test('two judges of one panel each stopped at a usage limit link one closer for the card, whether the second settles before or after the first one\'s closer is linked', async (t) => {
  for (const [when, first] of [['before', false], ['after', true]]) {
    await t.test(`the second settling ${when} the first's closer is linked`, async () => {
      const gate = Promise.withResolvers();
      const asked = [];
      const admission = { close: async ({ reason }) => { asked.push(reason); await gate.promise; return { id: 'abc123', reason, run: 'r-1' }; } };
      const scene = await limitScene({ judges: ['reviewer', 'architect'], ends: { reviewer: limitedExit(RESETS), architect: limitedExit(RESETS) }, admission });
      const reviewer = scene.settle('reviewer');
      if (first) {
        gate.resolve();
        assert.equal((await reviewer).held, 'closed', 'the premise: the first settle closed admission');
      }
      const architect = scene.settle('architect');
      gate.resolve();
      const settled = await Promise.all([reviewer, architect]);
      assert.deepEqual(settled.map(({ held }) => held), ['closed', 'closed'], 'each settle answers the card\'s hold');
      assert.equal(asked.length, 1, `one closer linked for the card: ${JSON.stringify(asked)}`);
    });
  }
  // The owner's `resume` removes the first closer, so the second limit closes admission again, with a notice of its own.
  await t.test('the owner resuming admission between the two settles', async () => {
    const admission = moduleOver(stateOf());
    const peer = Promise.withResolvers();
    const told = [];
    const scene = await limitScene({ judges: ['reviewer', 'architect'], ends: { reviewer: limitedExit(RESETS), architect: peer.promise }, admission, ending: true,
      notices: { hold: async ({ closer }) => { told.push(closer.id); return { issue: 30 }; } } });
    await scene.dispatched[0];
    assert.equal((await scene.settle('reviewer')).held, 'closed', 'the premise: the first settle closed admission');
    await admission.resume();
    assert.equal(admission.read().state, 'open', 'the premise: the owner resumed it');
    peer.resolve(limitedExit(RESETS));
    await scene.dispatched[1];
    assert.equal((await scene.settle('architect')).held, 'closed', 'the second settle answers its hold');
    assert.equal(admission.read().state, 'closed', 'admission closed again');
    assert.equal(told.length, 2, `each closer given its own notice: ${JSON.stringify(told)}`);
    assert.notEqual(told[0], told[1], 'on its own closer');
  });
  // The second close, after the resume, is its own, so it may not stand whole where the first did; the panel reports it (the architect's probe on round 2).
  for (const [cell, type] of [['unrecorded', FAILURE_TYPES.unrecorded], ['unsaved', FAILURE_TYPES.failed], ['unknown', FAILURE_TYPES.failed]]) {
    await t.test(`the owner resuming admission between the two settles, the second close then ${cell}`, async () => {
      let second = false;
      const sink = recordingSink((event) => { if (second && cell === 'unrecorded' && event === 'admission.close') throw new Error('ENOSPC: no space left on device, write'); }).sink;
      const fs = fsWith({
        linkSync: (...args) => { if (second && cell !== 'unrecorded') throw Object.assign(new Error('EIO: i/o error, link'), { code: 'EIO' }); return nodeFs.linkSync(...args); },
        openSync: (path, flags) => { if (second && cell === 'unknown' && typeof flags === 'number') throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' }); return nodeFs.openSync(path, flags); },
      });
      const admission = moduleOver(stateOf(), { fs, sink });
      const peer = Promise.withResolvers();
      const scene = await limitScene({ judges: ['reviewer', 'architect'], ends: { reviewer: limitedExit(RESETS), architect: peer.promise }, admission, ending: true, notices: { hold: async () => ({ issue: 30 }) } });
      await scene.dispatched[0];
      const first = await scene.settle('reviewer');
      await admission.resume();
      assert.deepEqual([first.held, admission.read().state], ['closed', 'open'], 'the premise: the first settle closed admission, and the owner resumed it');
      second = true;
      peer.resolve(limitedExit(RESETS));
      await scene.dispatched[1];
      const last = await scene.settle('architect');
      assert.equal(last.held, cell, 'the premise: the second close came to the cell');
      // In either panel order, the panel ends with the second close's failure, its notice, if any, asked as the workflow asks it.
      for (const tries of [[{ value: first }, { value: last }], [{ value: last }, { value: first }]]) {
        const run = (name) => scene.env.run(scene.here.acts[name], { card: CARD });
        const done = [{ step: 'decide', value: { action: 'move', code: 'c' } }];
        const next = () => panelNext({ card: CARD, tries, done, cancelled: false, run: 'run r-1' });
        if (next().step === 'notice') done.push(await run('holdNotice').then((value) => ({ step: 'notice', value }), (failure) => ({ step: 'notice', failure, cancellation: false })));
        const end = next();
        assert.deepEqual([end.step, end.failure?.type], ['throw', type], `${tries[0].value.held} first: the run reports the second close's ${cell}`);
      }
    });
  }
});

// Card #2205: the round-3 judges' probe on PR #2185. One judge's closer is saved, its admission.close
// record refused and its settle's read failing, so its settle rejects with event-refused; after the
// owner's resume, the other judge's link fails, so its settle answers `unsaved`. The panel reports the
// refusal, the recording halt, with the refusing judge first in `tries` and second.
// proves R-RECORD-9
test('a panel whose judge\'s settle rejected with its refused admission.close record, beside a judge whose close after the owner\'s resume was not saved, ends rejected with event-refused, in either panel order', async () => {
  let second = false;
  const fs = fsWith({ linkSync: (...args) => { if (second) throw Object.assign(new Error('EACCES: permission denied, link'), { code: 'EACCES' }); return nodeFs.linkSync(...args); } });
  const { sink } = recordingSink((event) => { if (!second && event === 'admission.close') throw new Error('ENOSPC: no space left on device, write'); });
  const admission = moduleOver(stateOf(), { fs, sink });
  const peer = Promise.withResolvers();
  const scene = await limitScene({ judges: ['reviewer', 'architect'], admission, ending: true, ends: { reviewer: limitedExit(RESETS), architect: peer.promise }, notices: { hold: async () => ({ issue: 30 }) },
    world: { readRecord: () => { if (!second) throw new Error('the event record cannot be read'); return scene.here.events(); } } });
  await scene.dispatched[0];
  const [first] = await Promise.allSettled([scene.settle('reviewer')]);
  assert.deepEqual([first.status, first.reason?.type, admission.read().state], ['rejected', FAILURE_TYPES.unrecorded, 'closed'], 'the premise: the reviewer\'s settle rejected with its refused record, its closer saved');
  await admission.resume();
  assert.equal(admission.read().state, 'open', 'the premise: the owner resumed admission');
  second = true;
  peer.resolve(limitedExit(RESETS));
  await scene.dispatched[1];
  const last = await scene.settle('architect');
  assert.equal(last.held, 'unsaved', 'the premise: the architect\'s close was not saved');
  const decided = await scene.env.run(scene.here.acts.decide, { card: CARD }).then((value) => ({ step: 'decide', value }), (failure) => ({ step: 'decide', failure, cancellation: false }));
  const refusing = { failure: first.reason, cancellation: false };
  for (const [order, tries] of [['refusing first', [refusing, { value: last }]], ['refusing second', [{ value: last }, refusing]]]) {
    const done = [];
    const next = () => panelNext({ card: CARD, tries, done, cancelled: false, run: 'run r-1' });
    assert.equal(next().step, 'decide', `${order}: the premise, decide next`);
    done.push(decided);
    if (next().step === 'notice') done.push(await scene.env.run(scene.here.acts.holdNotice, { card: CARD }).then((value) => ({ step: 'notice', value }), (failure) => ({ step: 'notice', failure, cancellation: false })));
    const end = next();
    assert.deepEqual([end.step, end.failure?.type], ['throw', FAILURE_TYPES.unrecorded], `${order}: the run reports the refused record`);
  }
});

/**
 * Whether `calls`, the forge calls a settle made, hold L2's own settle read for it: the maker's read of
 * its branch's pull requests, or the judge's read of its pull request's comments. Neither `decide`
 * before the settle nor a hold's notice makes either.
 */
const settledOn = (calls, judges) => calls.some(({ side, args = [] }) => side === 'read' && args.some((arg) => typeof arg === 'string'
  && arg.includes(judges === undefined ? `pullRequests(headRefName: "rigger-${CARD}"` : 'pullRequest(number: ') && (judges === undefined || arg.includes('comments('))));

/** An admission module over a fresh state directory whose close comes to `held` as `limitHeld` names it, by what its file system and its sink do. */
function admissionHolding(held) {
  const refused = (code) => () => { throw Object.assign(new Error(`${code}: refused`), { code }); };
  const reads = (path, flags) => { if (typeof flags === 'number') throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' }); return nodeFs.openSync(path, flags); };
  if (held === 'unrecorded') return moduleOver(stateOf(), { sink: recordingSink((event) => { if (event === 'admission.close') throw new Error('ENOSPC: no space left on device, write'); }).sink });
  if (held === 'unknown') return moduleOver(stateOf(), { fs: fsWith({ linkSync: refused('EIO'), openSync: reads }) });
  if (held === 'unsaved') return moduleOver(stateOf(), { fs: fsWith({ linkSync: refused('EACCES') }) });
  return moduleOver(stateOf());
}

// The break: a hold not whole rejects the settle, so L2 never settles the dispatch, or a failed notice does.
test('a maker\'s and a judge\'s settle at a usage limit go on and answer what became of the hold, whether its closer was saved with its record refused, not known to be saved or not saved, and whether its notice failed, writing the failure to the worker\'s log', async (t) => {
  const NOTICE_FAILED = { hold: async () => ({ failed: { step: 'comment on issue #30', cause: 'HTTP 500: Server Error' } }) };
  for (const [whose, judges, role] of SETTLED) {
    for (const [cell, held, notices, logs] of [
      ['its admission.close record refused', 'unrecorded', undefined, 'usage-limit hold failed'],
      ['whether its closer was saved not known', 'unknown', undefined, 'usage-limit hold failed'],
      ['its closer not saved', 'unsaved', undefined, 'usage-limit hold failed'],
      ['its notice failed', 'closed', NOTICE_FAILED, 'usage-limit hold notice failed'],
    ]) {
      await t.test(`${whose}, ${cell}`, async () => {
        const admission = admissionHolding(held);
        const scene = await limitScene({ judges, ends: { [role]: limitedExit(RESETS) }, admission, ...(notices === undefined ? {} : { notices }) });
        const at = scene.here.calls.length;
        const settled = await scene.settle(judges?.[0]);
        assert.equal(settled.held, held, `the settle answers the hold: ${JSON.stringify(settled)}`);
        assert.ok(settledOn(scene.here.calls.slice(at), judges), `and went on to its own L2 settle: ${JSON.stringify(scene.here.calls.slice(at).map(({ args }) => args?.[3]?.slice(0, 60)))}`);
        assert.ok(scene.logged.some(({ level, message }) => level === 'ERROR' && message.includes(logs)), `the worker's log told: ${scene.logged.map(({ message }) => message.split('\n')[0]).join(' | ')}`);
      });
    }
  }
});

// The break: a settle whose L2 read fails after its hold's admission.close record was refused leaves
// as that read's failure, so the run reports an ordinary failure where the refused record was known first.
test('a maker\'s and a judge\'s settle at a usage limit whose admission.close record was refused, and whose L2 settle then fails, leave as the refused record, which the run reports', async () => {
  for (const [whose, judges, role] of SETTLED) {
    let failing = false;
    const scene = await limitScene({ judges, ends: { [role]: limitedExit(RESETS) }, admission: admissionHolding('unrecorded'), notices: { hold: async () => ({ issue: 30 }) },
      // The maker's settle fails at its forge read, and the judge's at its read of the event record, since L2 answers a judge's comments read that failed.
      world: judges === undefined ? { before: async ({ side }) => { if (failing && side === 'read') throw new Error('the forge read failed'); } } : { readRecord: () => { throw new Error('the event record could not be read'); } } });
    failing = true;
    const [came] = await Promise.allSettled([scene.settle(judges?.[0])]);
    assert.equal(came.status, 'rejected', `${whose}: the premise, the settle's read failed`);
    assert.equal(came.reason.type, FAILURE_TYPES.unrecorded, `${whose}: it leaves as the refused record, not ${came.reason.type}`);
    assert.ok(scene.logged.some(({ message }) => message.includes('admission.close')), `${whose}: the refusal in the worker's log`);
    const tried = { failure: came.reason, cancellation: false };
    const next = judges === undefined
      ? dispatchingNext({ card: CARD, done: [{ step: 'decide', value: { action: 'settled' } }, { step: 'settle', ...tried }] })
      : panelNext({ card: CARD, tries: [{ failure: ApplicationFailure.create({ message: 'a judge before it failed', type: FAILURE_TYPES.failed, nonRetryable: true }), cancellation: false }, tried], done: [{ step: 'decide', value: { action: 'move', code: 'c' } }], cancelled: false, run: 'run r-1' });
    assert.deepEqual([next.step, next.failure?.type], ['throw', FAILURE_TYPES.unrecorded], `${whose}: the run reports the refused record first`);
  }
});

// The break: a settle cancelled after a refused admission.close record leaves as the refused record,
// so the run reports a recording halt where the Service cancelled it.
test('a maker\'s settle at a usage limit whose admission.close record was refused, then cancelled, leaves as its cancellation', async () => {
  let scene;
  let cancelling = false;
  scene = await limitScene({ ends: { engineer: limitedExit(RESETS) }, admission: admissionHolding('unrecorded'), notices: { hold: async () => ({ issue: 30 }) },
    world: { maker: () => {
      if (!cancelling) return {};
      scene.env.cancel('the run was cancelled');
      throw new CancelledFailure('the settle was cancelled');
    } } });
  cancelling = true;
  const [came] = await Promise.allSettled([scene.settle()]);
  assert.equal(came.status, 'rejected', 'the premise: the settle was cancelled');
  assert.ok(came.reason instanceof CancelledFailure, `it leaves as its cancellation, not ${came.reason?.type ?? came.reason}`);
});

// Card #2133: admission after a usage limit, answered by a maker's or a judge's settle over the engine's one admission handle.

/** An hour, the first wait for a trial after a usage limit with no reset time. */
const HOUR = 3_600_000;

/** The status issue a limit's hold opened, open and labelled, as L2's notice leaves it. */
const STATUS_ISSUE = { number: 30, title: 'Rigger closed admission', body: 'Rigger closed admission: a usage limit.\n\nHold: `abc123`\n', labels: ['rigger:status'] };

/**
 * What L1's `dispatch` leaves of a command that exited within its time and met no usage limit: its
 * exit, and the role's provider, which L1 puts on every result (`src/execution/run.mjs`).
 */
const clearExit = (exit = 0, provider = 'claude') => ({ exit, stdout: Buffer.from(''), stderr: Buffer.from(''), provider });

/**
 * Card `CARD` admitted as the engine's trial for `providers`, on one admission handle the engine and
 * the settle activities share, closed by a limit of each closer in `closers`, `{ provider, resetsAt,
 * at, trial }`, linked `at` milliseconds before the scene's clock, a trial's refusal where `trial`
 * is set; its maker, or judge `reviewer`, ending as `end`. Where `trial` is false, the card is no
 * trial's, as a claim admitted before the close is not. `world` and `notices`, or what `notices`
 * answers given the handle where it is a function, go to `limitScene`, and `settling(state)` runs
 * once the dispatch has ended, before its settle. `clock(at)` moves the handle's clock to `at`.
 */
async function trialScene({ judges, role, end, closers = [{ provider: 'claude', at: HOUR }], trial = true, providers = ['claude'], world = {}, notices, settling = () => {} }) {
  const state = stateOf();
  let time;
  const admission = moduleOver(state, { now: () => time });
  for (const { provider, resetsAt, at, trial: refused } of closers) {
    time = NOW - at;
    if (refused) admission.admit(CARD, [provider]);
    await admission.close({ kind: 'hold', reason: 'a usage limit', limit: { provider, ...(resetsAt && { resetsAt }) }, card: CARD });
  }
  time = NOW;
  if (trial) admission.admit(CARD, providers);
  const scene = await limitScene({ judges, ends: { [role]: end }, admission, ...(notices && { notices: typeof notices === 'function' ? notices(admission) : notices }), world: { repository: { ...(judges === undefined ? {} : pushed), issues: [STATUS_ISSUE] }, ...world } });
  await settling(state);
  const settled = await scene.settle(judges?.[0]);
  const issue = () => scene.here.held().repository.issues.find(({ number }) => number === STATUS_ISSUE.number);
  // The stand-in forge keeps an issue's close as an event on it.
  const closed = () => (issue().events ?? []).some(({ kind }) => kind === 'closed');
  return { ...scene, admission, settled, closed, read: () => admission.read(), clock: (at) => { time = at; } };
}

// The break: a trial's or another dispatch's settle on the card workflow leaves its provider's
// limit closed though the dispatch met none, or keeps the status issue open once admission reopens.
// proves R-SCHED-178, R-SCHED-180
test('a maker\'s and a judge\'s settle of a dispatch on the limited provider, started after the close, that met no limit reopens admission, ends the trial and closes the status issue', async (t) => {
  for (const [whose, judges, role] of SETTLED) for (const trial of [true, false]) await t.test(`${whose}, ${trial ? 'the trial\'s' : 'another\'s'}`, async () => {
    const scene = await trialScene({ judges, role, end: clearExit(), trial });
    assert.equal(scene.read().state, 'open', JSON.stringify(scene.read()));
    assert.equal(scene.admission.trial(), undefined, 'no trial is held');
    assert.deepEqual(scene.admission.events.filter(({ event }) => event === 'admission.open').map(({ by }) => by), ['reset']);
    assert.equal(scene.closed(), true, 'the status issue is closed');
  });
});

/** Each line the worker's log holds of `logged`, as `logging` keeps it, with what it carried. */
const logLines = (logged) => logged.map(({ message, meta }) => `${message} ${JSON.stringify(meta ?? {})}`).join('\n');

// The break: a settle's close of the status issues once admission reopens runs beside the engine's
// other notice calls, so it can list the issues before a notice still opening one has made it, or
// a refused close is written to the worker's log alone, with no event naming the issue left open.
// proves R-SCHED-176, R-SCHED-180
test('a maker\'s and a judge\'s settle that reopens admission closes the status issues through the engine\'s queue of notice calls, and names an issue whose close was refused in the worker\'s log and its event', async (t) => {
  for (const [whose, judges, role] of SETTLED) {
    await t.test(`${whose}, the close queued`, async () => {
      const queued = [];
      const queue = noticeQueue();
      const notices = { ...queue, close: async ({ issues, notice }) => { queued.push(issues); return notice(issues); } };
      const scene = await trialScene({ judges, role, end: clearExit(), notices });
      assert.equal(scene.read().state, 'open', 'the premise: admission reopened');
      assert.equal(queued.length, 1, 'the close went through the queue');
      assert.equal(scene.closed(), true, 'and closed the status issue');
    });
    await t.test(`${whose}, the close refused`, async () => {
      const refusing = async ({ args }) => { if (args.includes(`repos/williacj/rigger/issues/${STATUS_ISSUE.number}`) && args.includes('state=closed')) throw new Error('HTTP 502 refusing the close'); };
      const scene = await trialScene({ judges, role, end: clearExit(), world: { before: refusing } });
      assert.equal(scene.read().state, 'open', 'admission reopens');
      assert.equal(scene.closed(), false, 'the premise: the close was refused');
      const failed = scene.here.events().filter(({ event }) => event === 'notice.failed');
      assert.deepEqual(failed.map(({ issue }) => issue), [STATUS_ISSUE.number], JSON.stringify(failed));
      assert.match(failed[0].cause, /HTTP 502/);
      assert.match(logLines(scene.logged), new RegExp(`#${STATUS_ISSUE.number}[^]*HTTP 502`));
    });
    await t.test(`${whose}, the close made, its record refused`, async () => {
      const queue = noticeQueue();
      // L2's answer for a close the forge made whose record the sink refused (`notice.close` in `src/workflow/status-issue.mjs`).
      const notices = { ...queue, close: async ({ issues, notice }) => ({ ...(await notice(issues)), unrecorded: [{ issue: STATUS_ISSUE.number, write: 'close', why: 'call.end went unrecorded' }] }) };
      const scene = await trialScene({ judges, role, end: clearExit(), notices });
      assert.equal(scene.read().state, 'open', 'admission reopens');
      assert.equal(scene.closed(), true, 'the close stands as made');
      assert.match(logLines(scene.logged), new RegExp(`#${STATUS_ISSUE.number}[^]*close[^]*call\\.end went unrecorded`));
    });
    await t.test(`${whose}, the labelled issues not listed`, async () => {
      const refusing = async ({ args }) => { if (args.some((arg) => String(arg).includes('issues(states: [OPEN], labels:'))) throw new Error('HTTP 502 refusing the list'); };
      const scene = await trialScene({ judges, role, end: clearExit(), world: { before: refusing } });
      assert.equal(scene.read().state, 'open', 'admission reopens');
      const failed = scene.here.events().filter(({ event }) => event === 'notice.failed');
      assert.equal(failed.length, 1, JSON.stringify(failed));
      assert.match(failed[0].step, /rigger:status/);
      assert.match(failed[0].cause, /HTTP 502/);
      assert.match(logLines(scene.logged), /rigger:status[^]*HTTP 502/);
    });
  }
});

// The break: a settle that met no limit clears the provider's closers from a record that became
// unreadable while its dispatch ran, removing what a partial read listed.
// proves R-SCHED-176
test('a maker\'s and a judge\'s settle of a dispatch that met no limit while the admission record cannot be read removes nothing, and the worker\'s log names the record', async (t) => {
  for (const [whose, judges, role] of SETTLED) await t.test(whose, async () => {
    let names;
    const scene = await trialScene({ judges, role, end: clearExit(), settling: (state) => {
      names = readdirSync(join(state, 'admission'));
      seed(state, 'stray', 'no closer');
    } });
    assert.deepEqual(readdirSync(join(dirname(scene.read().unreadable[0].path))).filter((name) => name !== 'stray').sort(), names.sort(), 'no closer is removed');
    assert.equal(scene.closed(), false, 'the status issue stays open');
    assert.match(logLines(scene.logged), /admission cannot be read[^]*stray/);
  });
});

// The break: a trial's refusal after another comments on the status issue again, or the first
// refusal of a trial makes no comment.
// proves R-SCHED-176
test('a maker\'s and a judge\'s settle of a trial\'s dispatch that met the limit again comments on the status issue at the first such trial only, keeping each closer', async (t) => {
  for (const [whose, judges, role] of SETTLED) for (const [which, closers, comments] of [
    ['the first trial refused', [{ provider: 'claude', at: HOUR }], 1],
    ['a trial refused after another', [{ provider: 'claude', at: 2 * HOUR }, { provider: 'claude', at: HOUR, trial: true }], 0],
  ]) await t.test(`${whose}, ${which}`, async () => {
    const scene = await trialScene({ judges, role, end: limitedExit(), closers });
    assert.equal(scene.settled.held, 'closed');
    assert.equal(scene.read().closers.length, closers.length + 1, 'the refusal keeps a closer of its own');
    const issue = scene.here.held().repository.issues.find(({ number }) => number === STATUS_ISSUE.number);
    assert.equal((issue.comments ?? []).length, comments, JSON.stringify(issue.comments ?? []));
  });
});

// The break: a dispatch that started before the close, or on another provider, or ran past its time,
// is taken as evidence that the limit reset.
// proves R-SCHED-178, R-SCHED-179
test('a maker\'s and a judge\'s settle of a dispatch that answers nothing for the limit leaves admission closed, and the trial held', async (t) => {
  const rows = {
    // A card admitted before the close; a trial's card is admitted only once a closer stands.
    'started before the close': { closers: [{ provider: 'claude', at: 0 }], end: clearExit(), trial: false },
    'on another provider': { end: clearExit(0, 'codex') },
    'ran past its time': { end: { ...clearExit(137), timedOut: true } },
  };
  for (const [whose, judges, role] of SETTLED) for (const [name, row] of Object.entries(rows)) await t.test(`${whose}, ${name}`, async () => {
    const scene = await trialScene({ judges, role, ...row });
    assert.equal(scene.read().state, 'closed');
    assert.deepEqual(scene.admission.trial(), row.trial === false ? undefined : { card: CARD, providers: ['claude'] });
    assert.equal(scene.closed(), false, 'the status issue stays open');
  });
});

// The break: a trial's refused dispatch is not marked a trial's, so its wait never doubles, or a
// dispatch of a card admitted before the close is, so the wait doubles once for each slot.
// proves R-SCHED-179, R-SCHED-181
test('a maker\'s and a judge\'s settle of a dispatch that met the limit again marks its closer a trial\'s only where the trial\'s card dispatched it, and ends the trial', async (t) => {
  for (const [whose, judges, role] of SETTLED) for (const [trial, resetsAt] of [[true, undefined], [false, undefined], [true, RESETS]]) await t.test(`${whose}, ${trial ? 'the trial\'s' : 'another\'s'}, ${resetsAt ?? 'no reset time'}`, async () => {
    const scene = await trialScene({ judges, role, end: limitedExit(resetsAt), trial });
    assert.equal(scene.settled.held, 'closed');
    const { state, closers } = scene.read();
    assert.equal(state, 'closed');
    assert.deepEqual(closers.map(({ limit }) => limit).sort((a, b) => (a.trial ? 1 : 0) - (b.trial ? 1 : 0)).at(-1), { provider: 'claude', ...(resetsAt && { resetsAt }), ...(trial && { trial: true }) });
    assert.equal(scene.admission.trial(), undefined, 'no trial is held');
  });
});

// Card #2213: what a settle of a trial's refusal answers on one admission handle shared with the
// engine, whose queue of notice calls makes each rename through it and follows the status issue.

/** A later reset time than `RESETS`, as a second refusal gives it once the first has passed. */
const RESETS_LATER = '2026-12-25T23:00:00.000Z';

/**
 * The status issue, opened at an earlier hold, with `comments`, and closed and reopened by the owner
 * after the first `after` of them where `reopened` is set.
 */
const statusIssue = (reopened, comments = [], after = comments.length) => ({ ...STATUS_ISSUE, comments, ...(reopened && { events: ['closed', 'reopened'].map((kind) => ({ kind, actor: 'the-owner', after })) }) });

/**
 * Card #2213's limit with no reset time and the trial it refused, as `[id, at, trial]`, closed `at`
 * before the trial, each attached to the status issue, which holds its notice.
 */
const LINKED = [['u1', 3 * HOUR, false], ['t1', 2 * HOUR, true]];

/** Seeds `LINKED`'s closers into the admission of state directory `state`, each named for the status issue. */
const linking = (state) => {
  for (const [id, at, trial] of LINKED) seed(state, `hold-${id}-issue-${STATUS_ISSUE.number}.json`, JSON.stringify({ reason: 'a usage limit', time: NOW - at, run: 'r-earlier', card: CARD, limit: { provider: 'claude', ...(trial && { trial }) } }));
};

/** Whether `args`, a forge call's, posts a comment on the status issue. */
const commenting = (args) => args.includes(`repos/williacj/rigger/issues/${STATUS_ISSUE.number}/comments`);

/**
 * `trialScene` for `judges` and `role`, its trial's dispatch ending as `end`, with the engine's queue
 * of notice calls over the admission handle the settle shares, and the status issue `reopened`
 * as `statusIssue` gives it. Where `linked` is set, the closers are `LINKED`'s, and the issue holds
 * their notices. Where `another` is set, Codex's limit, met by a card of its own a second before the
 * trial's refusal, is attached to that issue too, its notice commented after the owner's reopening.
 * Where `refused` is set, each comment on that issue is refused until `refused.lifted` is set, and
 * `refused.tried` counts those refused. Answers the scene, its refusal's closer and the status issue
 * as held now.
 */
async function sharedTrial({ judges, role, end, closers, linked = false, reopened = false, another = false, refused }) {
  const before = async ({ args }) => {
    if (refused === undefined || refused.lifted || !commenting(args)) return;
    refused.tried = (refused.tried ?? 0) + 1;
    throw new Error('HTTP 502 refusing the comment');
  };
  const notices = [...linked ? LINKED : [], ...another ? [['x']] : []].map(([id]) => ({ body: `Rigger closed admission again: a usage limit\n\nHold: \`${id}\`\n` }));
  const settling = (state) => {
    if (linked) linking(state);
    if (another) seed(state, `hold-x-issue-${STATUS_ISSUE.number}.json`, JSON.stringify({ reason: 'a usage limit', time: NOW - 1000, run: 'r-other', card: CARD + 1, limit: { provider: 'codex' } }));
  };
  const scene = await trialScene({ judges, role, end, closers: linked ? [] : closers, settling, notices: (admission) => sharedQueue(() => admission), world: { repository: { ...(judges === undefined ? {} : pushed), issues: [statusIssue(reopened, notices, linked ? LINKED.length : 0)] }, before } });
  const refusal = () => scene.read().closers?.find(({ time }) => time === NOW);
  const issue = () => scene.here.held().repository.issues.find(({ number }) => number === STATUS_ISSUE.number);
  const told = (id) => (issue().comments ?? []).filter(({ body }) => body.includes(`Hold: \`${id}\``));
  const follow = () => scene.env.run(scene.here.acts.statusNotice, { issue: STATUS_ISSUE.number });
  return { ...scene, refusal, issue, told, follow };
}

/** What the status issue says of the trial a reset time `at` admits. */
const trialSaid = (at) => new RegExp(`one trial card at ${at.replace(/[.]/g, '\\.')}`);

/** Card #2213's undated limit, closed `first` hours before the trial, and `trials`, its refused trials, an hour apart after it. */
const undatedBefore = (first, trials = 0) => [{ provider: 'claude', at: first * HOUR }, ...Array.from({ length: trials }, (_, at) => ({ provider: 'claude', at: (first - at - 1) * HOUR, trial: true }))];

// The break: a settle of a trial's refusal made after the owner closed and reopened the status issue
// links it without its comment, or counts it toward the wait once the closers before it are gone.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-181
test('row 1a: a maker\'s and a judge\'s settle of a trial refused after the owner closed and reopened the status issue comments on it, and its limit waits an hour once the closers before it are gone', async (t) => {
  for (const [whose, judges, role] of SETTLED) await t.test(whose, async () => {
    const scene = await sharedTrial({ judges, role, end: limitedExit(), closers: undatedBefore(1), reopened: true });
    const refusal = scene.refusal();
    assert.equal(refusal?.limit?.trial, true, 'the premise: the trial\'s refusal');
    assert.equal(scene.told(refusal.id).length, 1, 'its comment is made');
    for (const closer of scene.read().closers.filter(({ id }) => id !== refusal.id)) await scene.admission.open(closer.name);
    assert.equal(limitsAt(scene.read().closers, NOW + HOUR - 1).due, false, 'no trial short of the hour');
    assert.equal(limitsAt(scene.read().closers, NOW + HOUR).due, true, 'a trial at the hour');
  });
});

// The break: a settle of a trial refused with a reset time after one refused with none links it
// without a comment, so the status issue never names that time, or says cards come back at it.
// proves R-SCHED-177
test('rows 6 and 6b: a maker\'s and a judge\'s settle of a trial refused with a reset time, after one refused with none, names that time and one trial card then', async (t) => {
  for (const [whose, judges, role] of SETTLED) await t.test(whose, async () => {
    const end = limitedExit(RESETS);
    const scene = await sharedTrial({ judges, role, end, closers: undatedBefore(5, 1) });
    const first = scene.refusal();
    assert.match(scene.told(first.id)[0]?.body ?? '', trialSaid(RESETS), 'row 6');
    // Row 6b: once that time has passed, the engine's trigger removes its closer, and the next trial,
    // on the same issue, is refused with a later reset time.
    scene.clock(Date.parse(RESETS) + 1);
    await scene.admission.reset([first]);
    scene.admission.admit(CARD, ['claude']);
    Object.assign(end, limitedExit(RESETS_LATER));
    await scene.env.run(scene.here.dispatches.dispatchRole, { card: CARD, judge: judges?.[0], interval: READ.interval });
    await scene.settle(judges?.[0]);
    const second = scene.read().closers.find(({ limit }) => limit.resetsAt === RESETS_LATER);
    assert.equal(second?.limit.trial, true, 'the premise: the next trial refused with the later time');
    assert.match(scene.told(second.id)[0]?.body ?? '', trialSaid(RESETS_LATER), 'row 6b');
  });
});

// The break: a refused comment naming a reset time is not made again when the engine follows the issue.
// proves R-SCHED-177
test('row 6f: a maker\'s and a judge\'s settle whose comment naming a reset time was refused leaves it to the engine\'s next follow of the issue, which makes it', async (t) => {
  for (const [whose, judges, role] of SETTLED) await t.test(whose, async () => {
    const refused = {};
    const scene = await sharedTrial({ judges, role, end: limitedExit(RESETS), closers: undatedBefore(5, 1), refused });
    const { id } = scene.refusal();
    assert.equal(scene.told(id).length, 0, 'the premise: the comment was refused');
    refused.lifted = true;
    await scene.follow();
    assert.match(scene.told(id)[0]?.body ?? '', trialSaid(RESETS));
  });
});

// The break: a second trial refused with no reset time comments again, or is attached as an issue's own notice.
// proves R-SCHED-177
test('row 8: a maker\'s and a judge\'s settle of a second trial refused with no reset time attaches it beside the issue\'s notices, with no comment', async (t) => {
  for (const [whose, judges, role] of SETTLED) await t.test(whose, async () => {
    const scene = await sharedTrial({ judges, role, end: limitedExit(), closers: undatedBefore(3, 1) });
    const refusal = scene.refusal();
    assert.equal(scene.told(refusal.id).length, 0, 'no comment');
    // The issue's opening, naming hold `abc123`, is the latest notice on it.
    assert.equal(refusal.name, `hold-${refusal.id}-issue-${STATUS_ISSUE.number}-beside-abc123.json`);
  });
});

// The break: another provider's notice on the status issue after the owner's close and reopen is
// taken for one written since that close, so the trial refused after it is attached beside the
// earlier holds, with no comment, and the close before it lifts it.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-181
test('row 9g: a maker\'s and a judge\'s settle of a trial refused after the owner\'s close and reopen and another provider\'s notice since then is lifted by no close before it, and waits its own hour', async (t) => {
  for (const [whose, judges, role] of SETTLED) await t.test(whose, async () => {
    const scene = await sharedTrial({ judges, role, end: limitedExit(), linked: true, reopened: true, another: true });
    const { id, name, limit } = scene.refusal();
    assert.equal(limit.provider, 'claude', 'the premise: the trial\'s refusal is on Claude');
    assert.equal(name, `hold-${id}-issue-${STATUS_ISSUE.number}-beside-x.json`, 'it leans on Codex\'s notice, the latest, made after the close');
    await scene.follow();
    assert.deepEqual(scene.read().closers.map((closer) => closer.id).sort(), [id, 'x'].sort(), 'the owner\'s close lifts the earlier holds, and not the refusal or Codex\'s');
    assert.equal(limitsAt(scene.read().closers, NOW + HOUR - 1).due, false, 'no trial short of the refusal\'s hour');
    assert.equal(limitsAt(scene.read().closers, NOW + HOUR).due, true, 'a trial at it');
  });
});

// The break: a trial refused with a reset time after the owner's close and reopen counts the limits
// that close lifted, so the status issue says a trial card comes at that time, though cards are admitted then.
// proves R-SCHED-175, R-SCHED-177
test('row 6g, as rows 1a and 9: a maker\'s and a judge\'s settle after the owner\'s close and reopen says cards are admitted again at that time', async (t) => {
  for (const [whose, judges, role] of SETTLED) for (const failing of [false, true]) await t.test(`${whose}${failing ? ', its comment refused and made at the engine\'s follow' : ''}`, async () => {
    const refused = failing ? {} : undefined;
    const scene = await sharedTrial({ judges, role, end: limitedExit(RESETS), linked: true, reopened: true, refused });
    const { id } = scene.refusal();
    if (failing) {
      assert.equal(scene.told(id).length, 0, 'the premise: the comment was refused');
      refused.lifted = true;
      await scene.follow();
    }
    assert.deepEqual(scene.read().closers.map((closer) => closer.id), [id], 'the premise: the owner\'s close lifted the limits before the refusal');
    const said = scene.told(id).map(({ body }) => body).join('\n');
    assert.doesNotMatch(said, trialSaid(RESETS), 'no trial card is said to come at the reset time');
    assert.match(said, new RegExp(`admits cards again at ${RESETS.replace(/[.]/g, '\\.')}`));
  });
});

// The break: a trial's refusal after the owner's close and reopen, whose comment was refused, is
// taken for one linked without a comment, so the close before it lifts it, or its comment is never made.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-181
test('rows 9 and 9c: a maker\'s and a judge\'s settle of a trial refused after the owner\'s close and reopen, its comment refused, keeps its hold until a close after the comment the engine\'s follow makes', async (t) => {
  for (const [whose, judges, role] of SETTLED) await t.test(whose, async () => {
    const refused = {};
    const scene = await sharedTrial({ judges, role, end: limitedExit(), linked: true, reopened: true, refused });
    const { id } = scene.refusal();
    assert.equal(scene.refusal().name, `hold-${id}-issue-${STATUS_ISSUE.number}.json`, 'row 9: the refusal owes its comment, so is attached as its own notice');
    assert.equal(refused.tried, 1, 'row 9: its comment was tried, and refused');
    assert.equal(scene.told(id).length, 0);
    assert.equal(scene.read().state, 'closed');
    refused.lifted = true;
    await scene.follow();
    assert.equal(scene.told(id).length, 1, 'row 9: the follow comments');
    assert.deepEqual(scene.read().closers.map((closer) => closer.id), [id], 'row 9: the owner\'s close lifts the earlier holds, whose notices it followed, and not the refusal');
    assert.equal(limitsAt(scene.read().closers, NOW + HOUR - 1).due, false, 'row 9: no trial short of the hour');
    assert.equal(limitsAt(scene.read().closers, NOW + HOUR).due, true, 'row 9: a trial at the hour, with no close after the comment');
    scene.here.alter((repository) => {
      recordEvent(repository.issues.find(({ number }) => number === STATUS_ISSUE.number), 'closed', { actor: 'the-owner' });
      (repository.issueStates ??= {})[STATUS_ISSUE.number] = 'closed';
    });
    await scene.follow();
    assert.equal(scene.refusal(), undefined, 'row 9c: the close after the comment lifts the hold');
  });
});
