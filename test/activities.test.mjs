// ABOUTME: Proves L3's activity boundary in-process: each class's limits, what leaves a failed
// activity, what `decide` stores and records, what each Writes activity does, when a write is
// refused, how long the maker's settle runs, and the worker's identity.

// No test here declares `// proves`: card #1747 checked `R-SAFE-11`, `R-SAFE-12` and `R-STATE-55`,
// and none states these behaviours. The card's mutation table shows each test discriminates.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ApplicationFailure, CancelledFailure, CompleteAsyncError } from '@temporalio/activity';
import { defaultFailureConverter, defaultPayloadConverter } from '@temporalio/common';
import { MockActivityEnvironment } from '@temporalio/testing';

import { FAILURE_TYPES, LIMITS, bounded } from '../src/scheduling/activities.mjs';
import { activityAwaited, workerIdentity } from '../src/substrate/temporal.mjs';
import { REASONS, coded } from '../src/workflow/next-action.mjs';
import { activitiesWorld, CARD } from './activities-world.mjs';
import { readFileSync } from 'node:fs';

const MARKER = 'planted-marker-/Users/someone/secret';

/** An activity's context, as the worker gives it, and what the worker's local log was told. */
function context(info = {}, refusing = {}) {
  const logged = [];
  const keep = (level) => (message, meta) => logged.push({ level, message, meta });
  const logger = { log: (level, message, meta) => logged.push({ level, message, meta }), trace: keep('TRACE'), debug: keep('DEBUG'), info: keep('INFO'), warn: keep('WARN'), error: keep('ERROR'), ...refusing };
  return { env: new MockActivityEnvironment({ startToCloseTimeoutMs: 900_000, ...info }, { logger }), logged };
}

/** What `act` threw when run in `env`, and the failure Temporal's own converter stores of it. */
async function left(env, act, input) {
  const thrown = await env.run(act, input).then((value) => assert.fail(`it answered ${JSON.stringify(value)}`), (failure) => failure);
  return { thrown, stored: defaultFailureConverter.errorToFailure(thrown, defaultPayloadConverter) };
}

test('each activity is scheduled under its class\'s limits: one attempt, no heartbeat timeout, and a cancellation that waits for it to end', () => {
  const settles = { cancellationType: 'WAIT_CANCELLATION_COMPLETED', retry: { maximumAttempts: 1 } };
  const writes = { ...settles, startToCloseTimeout: 900_000 };
  assert.deepEqual(LIMITS, {
    decide: { ...settles, startToCloseTimeout: 600_000 },
    changeColumn: writes, statusNotice: writes, holdNotice: writes, escalate: writes, settleMaker: writes, settleMerge: writes,
  });
  assert.deepEqual(Object.keys(activitiesWorld().acts).sort(), Object.keys(LIMITS).sort(), 'every activity has its limits, and every limit its activity');
});

test('whatever an activity throws leaves as a failure of a closed type Temporal does not retry, holding nothing of it, and the worker\'s log holds it under the failure\'s log id', async () => {
  const wrapping = (cause) => Object.assign(new Error(`outer ${MARKER}`, { cause }), { details: [MARKER] });
  const hostile = new Proxy({}, { get() { throw new Error(MARKER); }, getPrototypeOf() { throw new Error(MARKER); } });
  for (const [what, thrown, type = FAILURE_TYPES.failed] of [
    ['a plain Error', new Error(MARKER)],
    ['a string', MARKER],
    ['undefined', undefined],
    ['a plain object', { message: MARKER }],
    ['a value that throws when read', hostile],
    ['a retryable ApplicationFailure with its own cause', ApplicationFailure.create({ message: MARKER, type: MARKER, nonRetryable: false, details: [MARKER], cause: new Error(MARKER) })],
    ['a cancellation nobody asked for', new CancelledFailure(MARKER)],
    ['a completion promised later', new CompleteAsyncError(MARKER)],
    ['a refused event, under another error', wrapping(Object.assign(new Error(MARKER), { code: 'EVENT_REFUSED' })), FAILURE_TYPES.unrecorded],
  ]) {
    const { env, logged } = context();
    const { thrown: failure, stored } = await left(env, bounded('changeColumn', async () => { throw thrown; }));
    assert.ok(failure instanceof ApplicationFailure, what);
    assert.ok(Object.values(FAILURE_TYPES).includes(failure.type), `${what}: ${failure.type}`);
    assert.equal(failure.type, type, what);
    assert.equal(stored.applicationFailureInfo.nonRetryable, true, what);
    assert.equal(stored.cause ?? undefined, undefined, `${what}: no cause`);
    assert.equal(stored.stackTrace || undefined, undefined, `${what}: no stack trace, which names paths on the host`);
    assert.ok(!JSON.stringify(stored).includes('planted-marker'), `${what}: ${JSON.stringify(stored)}`);
    const id = /\blog-[0-9a-f-]{36}$/.exec(failure.message)?.[0];
    assert.ok(id, `${what}: the failure names its log id: ${failure.message}`);
    const entry = logged.find(({ meta }) => meta.logId === id);
    assert.ok(entry, `${what}: the worker's log holds ${id}`);
    if (what !== 'undefined' && thrown !== hostile) assert.match(String(entry.meta.original), /planted-marker/, `${what}: the log holds the original`);
  }
});

test('a cancelled activity leaves as the cancellation, holding nothing of what it threw', async () => {
  const { env } = context();
  const { thrown, stored } = await left(env, bounded('changeColumn', async () => {
    env.cancel();
    throw new CancelledFailure(MARKER, [MARKER], new Error(MARKER));
  }));
  assert.ok(thrown instanceof CancelledFailure);
  assert.ok(stored.canceledFailureInfo, JSON.stringify(stored));
  assert.ok(!JSON.stringify(stored).includes('planted-marker'), JSON.stringify(stored));
});

test('a failing log keeps an activity\'s failure clean', async () => {
  const refusing = () => { throw new Error(MARKER); };
  const { env } = context({}, { error: refusing, log: (level) => { if (level === 'ERROR') refusing(); } });
  const { stored } = await left(env, bounded('decide', async () => { throw new Error(MARKER); }));
  assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed);
  assert.ok(!JSON.stringify(stored).includes('planted-marker'));
});

const HEAD = 'a'.repeat(40);
const TIP = 'b'.repeat(40);

test('`decide` answers an action, a reason code and only values the Service may store, and records its full reason beside the code', async () => {
  for (const [what, world, result, reason] of [
    ['a ready card', {}, { action: 'dispatch', code: 'work-owed' }, REASONS['work-owed']],
    ['a refusal naming forge text', { answer: coded('line-held', { action: 'refuse', card: CARD, reason: MARKER }) }, { action: 'refuse', code: 'line-held' }, MARKER],
    ['an escalation', { answer: coded('critical', { action: 'escalate', category: 'critical', class: 'card-local', raiser: 'loop', reason: MARKER, pull: 21, head: HEAD, destination: 'owner', line: MARKER }) }, { action: 'escalate', code: 'critical', category: 'critical', pull: 21, head: HEAD }, MARKER],
    ['a removal', { answer: coded('work-owed', { action: 'remove', closed: MARKER, following: coded('work-owed', { action: 'dispatch', kind: MARKER }) }) }, { action: 'remove', code: 'work-owed', following: 'dispatch' }, REASONS['work-owed']],
    ['a continuation', { answer: coded('needs-revision', { action: 'continue', pull: 21, head: HEAD, markers: [{ body: MARKER }], comments: [MARKER] }) }, { action: 'continue', code: 'needs-revision', pull: 21, head: HEAD }, JSON.stringify([{ body: MARKER }])],
    ['a move', { answer: coded('line-merged', { action: 'move', to: 'done' }) }, { action: 'move', code: 'line-merged', to: 'done' }, REASONS['line-merged']],
  ]) {
    const here = activitiesWorld(world);
    const { env } = context();
    const answered = await env.run(here.acts.decide, { card: CARD });
    assert.deepEqual(answered, result, what);
    assert.ok(Object.hasOwn(REASONS, answered.code), `${what}: a code of the closed set`);
    const events = here.events().filter(({ event }) => event === 'decide.answered');
    assert.equal(events.length, 1, `${what}: one event`);
    assert.equal(events[0].layer, 'L3');
    assert.equal(events[0].card, CARD);
    assert.equal(events[0].code, answered.code, what);
    assert.equal(events[0].reason, reason, what);
  }
});

test('`decide` fails where its answer carries no code, or a value the Service may not store', async () => {
  for (const answer of [{ action: 'refuse', card: CARD, reason: MARKER }, coded('line-merged', { action: 'move', to: MARKER }), coded('gate-admits', { action: 'merge', pull: 21, head: MARKER }), coded('work-owed', { action: MARKER })]) {
    const { env } = context();
    const { stored } = await left(env, activitiesWorld({ answer }).acts.decide, { card: CARD });
    assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed);
    assert.ok(!JSON.stringify(stored).includes('planted-marker'));
  }
});

test('a column change claims the card its run\'s `decide` answered, and fails where that run asked nothing', async () => {
  const here = activitiesWorld();
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  assert.deepEqual(await env.run(here.acts.changeColumn, { card: CARD }), { outcome: 'moved', to: 'coding' });
  assert.deepEqual(here.moves(), [here.config.board.columns.coding]);
  const other = context({ workflowExecution: { workflowId: 'test', runId: 'another-run' } });
  const before = here.writes().length;
  const { stored } = await left(other.env, here.acts.changeColumn, { card: CARD });
  assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed);
  assert.equal(here.writes().length, before, 'and wrote nothing');
});

test('a column change makes the move the card\'s answer names', async () => {
  const here = activitiesWorld({ stage: 'review', answer: coded('line-merged', { action: 'move', to: 'done' }) });
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  assert.deepEqual(await env.run(here.acts.changeColumn, { card: CARD }), { outcome: 'moved', to: 'done' });
});

test('an escalation to the owner moves the card to Owner, and one to a role posts its route', async () => {
  const escalation = { action: 'escalate', class: 'card-local', category: 'ambiguous', raiser: 'loop', reason: MARKER, line: 'rigger-12', from: 'coding' };
  for (const [destination, result] of [['owner', { outcome: 'moved', to: 'owner' }], ['pm', { outcome: 'routed' }]]) {
    const here = activitiesWorld({ stage: 'coding', answer: coded('attempt-refused', { ...escalation, destination }) });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    assert.deepEqual(await env.run(here.acts.escalate, { card: CARD }), result, destination);
    assert.equal(here.moves().length, destination === 'owner' ? 1 : 0, destination);
    assert.ok(here.writes().length > 0, destination);
  }
});

test('a merge\'s settle moves a merged card to Done once, and leaves one whose merge was refused where it is', async () => {
  const here = activitiesWorld({ stage: 'review', repository: { pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD }], branches: ['rigger-12'] } });
  const { env } = context();
  assert.deepEqual(await env.run(here.acts.settleMerge, { card: CARD, pull: 21, outcome: 'refused', unknown: true }), { outcome: 'kept' });
  assert.deepEqual(await env.run(here.acts.settleMerge, { card: CARD, pull: 21, outcome: 'merged' }), { outcome: 'moved', to: 'done' });
  assert.deepEqual(await env.run(here.acts.settleMerge, { card: CARD, pull: 21, outcome: 'merged' }), { outcome: 'kept' });
  assert.equal(here.moves().length, 1);
});

/** Drives L2's notice for `closer` to its end, as the engine's queue does, each rename made. */
const driven = async (steps) => {
  let step = await steps.next();
  while (!step.done) step = await steps.next({ status: 'fulfilled' });
  return step.value;
};

test('a hold\'s notice and the status notice answer the issue L2\'s notice placed, and fail where L2 says it was not made', async () => {
  const closer = { id: 'abc123', reason: MARKER, run: 'r-1' };
  const notices = {
    hold: ({ notice }) => driven(notice({ closer, others: [], admission: 'admission' })),
    follow: ({ issue, notice }) => driven(notice({ closer: { ...closer, issue: String(issue) }, others: [], admission: 'admission', state: 'open' })),
  };
  const here = activitiesWorld({ answer: coded('attempts-alike', { action: 'refuse', reason: MARKER }), notices });
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  const placed = await env.run(here.acts.holdNotice, { card: CARD });
  assert.deepEqual(placed, { outcome: 'placed', issue: placed.issue });
  assert.ok(placed.issue > CARD);
  assert.deepEqual(await env.run(here.acts.statusNotice, { issue: placed.issue }), { outcome: 'placed', issue: placed.issue });
  const failing = activitiesWorld({ notices: { follow: async () => ({ failed: { step: MARKER, cause: MARKER } }) } });
  const { stored } = await left(env, failing.acts.statusNotice, { issue: 30 });
  assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed);
  assert.ok(!JSON.stringify(stored).includes('planted-marker'));
});

test('no forge write starts once the Service no longer awaits the activity or its time is up, and one that starts is bounded by that time', async () => {
  const answered = async (given, elapsed = 0) => {
    let clock = 1_000_000;
    const here = activitiesWorld({ now: () => clock, before: async () => { clock += elapsed; }, ...given });
    const { env } = context({ startToCloseTimeoutMs: 30_000 });
    await env.run(here.acts.decide, { card: CARD });
    return { here, act: () => env.run(here.acts.changeColumn, { card: CARD }) };
  };
  const asked = [];
  const ended = await answered({ awaited: async (activity) => { asked.push(activity); return false; } });
  await assert.rejects(ended.act(), { type: FAILURE_TYPES.ended });
  assert.deepEqual(ended.here.writes(), [], 'the Service ended it');
  assert.deepEqual(asked, [{ workflowId: 'test', runId: '00000000-0000-0000-0000-000000000000', activityId: 'test' }], 'the Service is asked of this activity');
  // Two reads come before the write, so at 15 seconds each its time is up as the write is due.
  for (const standing of [true, undefined]) {
    const late = await answered({ awaited: async () => standing }, 15_000);
    await assert.rejects(late.act(), { type: FAILURE_TYPES.ended });
    assert.deepEqual(late.here.writes(), [], 'its time is up');
    const timely = await answered({ awaited: async () => standing }, 5_000);
    assert.deepEqual(await timely.act(), { outcome: 'moved', to: 'coding' });
    assert.deepEqual(timely.here.writes().map(({ timeout }) => timeout), [19_000], 'the write may run for what is left of its time, less the margin');
  }
});

test('the maker\'s settle of a head that stays stale ends within Writes\' start-to-close, every forge call taking its whole timeout', async () => {
  let clock = 1_000_000;
  const pauses = [];
  const here = activitiesWorld({
    stage: 'coding', now: () => clock, pause: async (delay) => { pauses.push(delay); clock += delay; },
    // Calls made together end together: each ends its whole timeout after it started.
    before: async ({ started, timeout }) => {
      await new Promise((resolve) => { setImmediate(resolve); });
      clock = Math.max(clock, started + timeout);
    },
    repository: { branches: ['rigger-12'], pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD }] },
    answer: coded('needs-revision', { action: 'continue', pull: 21, head: 'c'.repeat(40), markers: [] }),
    maker: () => ({ outcome: { status: 'fulfilled', value: { exit: 0 } }, dispatch: 'd-1', tip: TIP }),
  });
  const { env } = context({ startToCloseTimeoutMs: LIMITS.settleMaker.startToCloseTimeout });
  await env.run(here.acts.decide, { card: CARD });
  const started = clock;
  assert.deepEqual(await env.run(here.acts.settleMaker, { card: CARD }), { outcome: 'withheld' });
  assert.ok(pauses.length > 0, 'the head was read again');
  const withheld = here.events().find(({ event }) => event === 'review.withheld');
  assert.ok(withheld.elapsedMs >= 60_000, `the last re-read started a minute on: ${JSON.stringify(withheld)}`);
  assert.ok(clock - started < LIMITS.settleMaker.startToCloseTimeout, `the settle took ${clock - started} ms`);
  assert.equal(LIMITS.settleMaker.heartbeatTimeout, undefined, 'no heartbeat is owed');
});

test('the maker\'s settle re-reads a stale head every 5 seconds for a minute, and moves the card to Review once the forge shows the maker\'s head', async () => {
  for (const [sha, result, reads] of [[HEAD, { outcome: 'withheld' }, 13], [TIP, { outcome: 'review', pull: 21, head: TIP }, 1]]) {
    let clock = 1_000_000;
    const here = activitiesWorld({
      stage: 'coding', now: () => clock, pause: async (delay) => { clock += delay; },
      repository: { branches: ['rigger-12'], pullRequests: [{ number: 21, head: 'rigger-12', sha }] },
      answer: coded('needs-revision', { action: 'continue', pull: 21, head: 'c'.repeat(40), markers: [] }),
      maker: () => ({ outcome: { status: 'fulfilled', value: { exit: 0 } }, dispatch: 'd-1', tip: TIP }),
    });
    const { env } = context();
    await env.run(here.acts.decide, { card: CARD });
    assert.deepEqual(await env.run(here.acts.settleMaker, { card: CARD }), result);
    const withheld = here.events().find(({ event }) => event === 'review.withheld');
    assert.equal(withheld?.reads ?? 1, reads);
  }
});

test('a worker\'s identity is Rigger\'s version and the SHA-256 of its bundle\'s code', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  // SHA-256 of "abc" (FIPS 180-4's one-block example).
  assert.equal(workerIdentity({ code: 'abc' }), `rigger-${version}-ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`);
});

test('an activity is awaited while its run is open and lists it, is not once the Service says otherwise, and is unknown where the Service does not answer', async () => {
  // Statuses from Temporal's API: 1 is WORKFLOW_EXECUTION_STATUS_RUNNING, 5 TERMINATED. Codes from
  // gRPC's: 4 is DEADLINE_EXCEEDED, 5 NOT_FOUND, 7 PERMISSION_DENIED, 14 UNAVAILABLE.
  const asked = (answer) => activityAwaited({
    withDeadline: (deadline, call) => call(),
    workflowService: { describeWorkflowExecution: async () => answer() },
  }, { namespace: 'n', workflowId: 'w', runId: 'r', activityId: '2' });
  const described = (status, ...ids) => () => ({ workflowExecutionInfo: { status }, pendingActivities: ids.map((activityId) => ({ activityId })) });
  const refused = (code) => () => { throw Object.assign(new Error('refused'), { code }); };
  for (const [what, answer, expected] of [
    ['open, listing it', described(1, '1', '2'), true],
    ['open, listing another', described(1, '1'), false],
    ['closed, still listing it', described(5, '2'), false],
    ['no such run', refused(5), false],
    ['no answer in time', refused(4), undefined],
    ['unreachable', refused(14), undefined],
  ]) assert.equal(await asked(answer), expected, what);
  await assert.rejects(asked(refused(7)), { code: 7 }, 'a refusal the Service gave is a failure');
});
