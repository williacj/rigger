// ABOUTME: Proves L3's Dispatch activities in-process: their limits, their heartbeat details, what
// `decide` reads for a dispatch, the attempt each names, and when each has L1 end its group.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncResource } from 'node:async_hooks';

import { MockActivityEnvironment } from '@temporalio/testing';

import { DISPATCH_LIMITS, dispatchLimits } from '../src/scheduling/activities.mjs';
import { activitiesWorld, CARD, NOW } from './activities-world.mjs';
import { manualClock } from './clock-report-world.mjs';
import { turn } from './process-fixtures.mjs';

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
 * once, exit 0, unless it says otherwise.
 */
function dispatching(world, { read = READ, contact = async () => true, settle = async () => ({ exit: 0, stdout: Buffer.from(''), stderr: Buffer.from('') }) } = {}) {
  const clock = manualClock(NOW);
  const handed = [];
  const here = activitiesWorld({ ...world, now: clock.now, readHeartbeat: async () => read, dispatching: {
    workspace: async () => WORKSPACE, judgeDirectory: async () => JUDGE_DIRECTORY, removeDirectories: async () => {},
    role: async ({ answer, cwd }) => ({ command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }),
    dispatch: (options) => { handed.push(options); return settle(options); },
    contact, now: clock.now, after: (delay, done) => { const timer = clock.schedule(AsyncResource.bind(done), delay); return () => clock.cancel(timer); },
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

/** L1's dispatch as `dispatching` hands it a test's `settle`: it settles once the test releases it, and says when it was asked to stop. */
function heldDispatch() {
  const release = Promise.withResolvers();
  const asked = Promise.withResolvers();
  const settle = (options) => {
    options.stopping.addEventListener('abort', () => asked.resolve(), { once: true });
    return release.promise;
  };
  return { settle, asked: asked.promise, release: () => release.resolve({ exit: 137, stdout: Buffer.from(''), stderr: Buffer.from('') }) };
}

/** Moves `clock` on by `ms`, a turn at a time, as the timers it holds come due. */
async function advance(t, clock, ms, step = 500) {
  for (let at = clock.now() + step, end = clock.now() + ms; at <= end; at += step) {
    await clock.advance(at);
    await turn(t);
  }
}

test('a cancelled dispatch has L1 end its group at once, heartbeats on while L1 ends it, and leaves as the cancellation only once L1 has settled', async (t) => {
  const held = heldDispatch();
  const { here, clock } = dispatching(MAKER, { settle: held.settle });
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
  held.release();
  await running;
  assert.equal(settled.reason?.name, 'CancelledFailure', `it leaves as the cancellation: ${settled.reason ?? JSON.stringify(settled.value)}`);
  const before = beats.length;
  await advance(t, clock, 3 * READ.interval);
  assert.equal(beats.length, before, 'and heartbeats no more');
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
  assert.deepEqual(answered, { action: 'dispatch', code: 'work-owed' }, 'an attempt whose workspace is still to be made dispatches nothing yet');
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
  assert.equal(typeof attempts.first, 'string');
  assert.equal(attempts.second, attempts.first, 'two judges of one run are of one attempt');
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
