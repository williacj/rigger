// ABOUTME: Proves L3's activity boundary in-process: each class's limits, what leaves a failed
// activity, what `decide` stores and records, what each Writes activity does, when a write is
// refused, how long the maker's settle runs, and the worker's identity.

// The tests of what the Writes activities do claim the rows they prove. The others, of the wrapper,
// the limits, `decide`'s result, the fence before a write and the identity, declare no `// proves`:
// card #1747 checked `R-SAFE-11`, `R-SAFE-12` and `R-STATE-55`, and none states these behaviours.
// Its mutation table shows each of those tests discriminates.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ApplicationFailure, CancelledFailure, CompleteAsyncError } from '@temporalio/activity';
import { defaultFailureConverter, defaultPayloadConverter } from '@temporalio/common';
import { MockActivityEnvironment } from '@temporalio/testing';

import { ACTIONS, FAILURE_TYPES, LIMITS, bounded } from '../src/scheduling/activities.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { activityAwaited, workerIdentity } from '../src/substrate/temporal.mjs';
import { judgeAnswer } from '../src/workflow/judges.mjs';
import { acceptanceDigest } from '../src/workflow/marker.mjs';
import { CODES, coded, nextAction } from '../src/workflow/next-action.mjs';
import { activitiesWorld, CARD, NOW } from './activities-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { PASSING } from './loop-world.mjs';
import { manualClock } from './clock-report-world.mjs';
import { trackerWorld, turn } from './process-fixtures.mjs';
import { readFileSync } from 'node:fs';

const MARKER = 'planted-marker-secret';

/** An activity's context, as the worker gives it, scheduled and started at `NOW` unless `info` says otherwise, and what the worker's local log was told. */
function context(info = {}, refusing = {}) {
  const logged = [];
  const keep = (level) => (message, meta) => logged.push({ level, message, meta });
  const logger = { log: (level, message, meta) => logged.push({ level, message, meta }), trace: keep('TRACE'), debug: keep('DEBUG'), info: keep('INFO'), warn: keep('WARN'), error: keep('ERROR'), ...refusing };
  return { env: new MockActivityEnvironment({ startToCloseTimeoutMs: 900_000, currentAttemptScheduledTimestampMs: NOW, ...info }, { logger }), logged };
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

/** The hold's reason and id, as the queue's double gives them to each notice. */
const CLOSER = { id: 'abc123', reason: 'card #12 was held after two failures the same way', run: 'r-1' };

/** Drives L2's notice for `closer` to its end, as the engine's queue does, each rename made. */
const driven = async (steps) => {
  let step = await steps.next();
  while (!step.done) step = await steps.next({ status: 'fulfilled' });
  return step.value;
};

/** The engine's queue: it hands L2's notice the hold it was answered and the closer L3 keeps for it. */
const QUEUE = {
  hold: ({ answer, notice }) => driven(notice({ closer: CLOSER, others: [], hold: answer, admission: '/state/admission' })),
  follow: ({ issue, notice }) => driven(notice({ closer: { ...CLOSER, issue: String(issue) }, others: [], state: 'open' })),
};

/** What L2 is handed at a second attempt whose command fails to start as the first one's did. */
const STEPS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['owner'], provisioning: ['install'] } };
const PREPARED = { provisioning: { install: { run: 'npm ci', required: true } }, outcomes: [{ status: 'rejected', reason: Object.assign(new Error('second cause'), { code: 'NOT_STARTED' }) }] };
const HELD = { stage: 'coding', kinds: STEPS, handed: { ...PREPARED, attempt: 2, firstFailure: { class: 'environment', step: 'install', reason: 'first cause' } } };

const STATUS = 'rigger:status';

/** Status issue 30 of `CLOSER`'s hold as the forge holds it, changed as `changed` says, and its board item off Owner. */
const statusIssue = (changed = {}) => ({ number: 30, title: 'Rigger closed admission', body: 'It was held.\n\nHold: `abc123`\n', labels: [STATUS], ...changed });
const PLACED = { type: 'issue', repository: 'williacj/rigger', number: 30, title: 'Rigger closed admission', body: '', labels: [STATUS], column: 'Ready' };

/** The card's pull request at `sha`, and its branch, as a maker's push leaves them. */
const pushed = (sha, pull = {}, mergeable = 'MERGEABLE') => ({ branches: ['rigger-12'], rules: { main: [] }, mergeable: { 21: mergeable }, pullRequests: [{ number: 21, head: 'rigger-12', sha, mergeBase: 'd'.repeat(40), ...pull }] });
const REVIEWED = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'owner'] } };
const DISPATCH = 'd-01234567-89ab-cdef-0123-456789abcdef';

/** A Review card L2 answers as a continuing attempt: its one judge ruled that the work at `HEAD` needs revision. */
const continuing = () => ({ stage: 'review', kinds: REVIEWED, repository: pushed(HEAD, { comments: [markerComment({ card: CARD, pull: 21, head: HEAD, body: PASSING, verdict: 'needs revision', items: ['unmet'], toSound: 'print it' })] }) });

/** A maker that left `exit`, its workspace at `TIP`; and what the forge then holds, where its push changed that. */
const makerLeaving = (exit) => ({ maker: () => ({ outcome: { status: 'fulfilled', value: { exit } }, dispatch: DISPATCH, tip: TIP, workspace: '/work/rigger-12' }) });
const push = (here) => here.alter((repository) => Object.assign(repository, { ...pushed(TIP), pullRequests: [{ ...pushed(TIP).pullRequests[0], comments: repository.pullRequests?.[0].comments ?? [] }] }));
const note = (category) => (here) => here.alter((repository) => { repository.issues[0].comments = [{ body: ['```rigger-escalation', `category: ${category}`, 'item: 1', 'reason: the item names no verb', `dispatch: ${DISPATCH}`, '```'].join('\n'), createdAt: '2026-12-15T09:00:00Z' }]; });

/** A clock the maker's settle waits on, which each wait moves on and nothing else does. */
const waited = () => {
  let clock = NOW;
  return { now: () => clock, pause: async (delay) => { clock += delay; } };
};

/** The card's open pull request at `HEAD` with each of `rulings` standing on it as a marker, sound unless it says otherwise. */
const ruled = (rulings, pull = {}, mergeable) => pushed(HEAD, { ...pull, comments: rulings.map((ruling) => markerComment({ card: CARD, pull: 21, head: HEAD, body: PASSING, ...ruling })) }, mergeable);
const SOUND = [{}];
const REVIEWER_ALONE = { change: { ...REVIEWED.change, judges: ['reviewer'] } };
const refused = (code) => ({ status: 'rejected', reason: Object.assign(new Error('it was refused'), { code }) });
const JUDGE = { role: 'reviewer', provider: 'claude', facts: { pull: 21, head: HEAD, revision: acceptanceDigest(PASSING) } };
const UNCOVERED = { coverage: 'insufficient', coverageReason: 'it names no verb' };
/** An acceptance longer than the prompt a judge on Codex may be handed, 1,048,576 bytes. */
const LONG = `## Acceptance\n\n- ${'x'.repeat(1_048_577)}\n`;
const RETURNED = [`Rigger returns card #12's acceptance to its author: the judge reviewer ruled its coverage insufficient at head ${HEAD}, acceptance digest ${acceptanceDigest(PASSING)}.`, '', 'reviewer\'s reason: it names no verb', '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', ''].join('\n');
const returned = () => { const held = ruled([UNCOVERED]); held.pullRequests[0].comments.push({ body: RETURNED, createdAt: '2026-10-01T12:00:00Z' }); return held; };
const review = (repository, kinds = REVIEWED) => ({ stage: 'review', kinds, repository });

// Every reason code, by a case L2 answers it in, and the action that answer is. Each answer is L2's
// own: `decide` reads the case from the forge, or, where no forge read of this world reaches it, is
// handed the answer L2's function gives.
const READY = { number: CARD, title: 'Add a verb', body: PASSING, labels: ['type:change'] };
const ANSWERED = [
  ['status-issue', 'ignore', { labels: ['rigger:status'] }],
  ['escalated', 'ignore', { labels: ['type:change', 'rigger:escalated'] }],
  ['hand-label', 'refuse', { labels: ['type:change', 'by-hand'], handLabels: ['by-hand'] }],
  ['answer-unread', 'refuse', { answer: nextAction({ ...READY, answered: { failed: 'the read of the owner\'s answer failed' } }, STEPS) }],
  ['no-kind', 'ignore', { labels: [] }],
  ['several-kinds', 'refuse', { kinds: { ...REVIEWED, other: REVIEWED.change } }],
  ['role-conflict', 'refuse', { answer: nextAction({ ...READY, labels: ['type:change', 'work:low', 'work:high'] }, STEPS, undefined, { roles: { engineer: { labels: { 'work:low': 'low', 'work:high': 'high' } } } }) }],
  ['acceptance-form', 'refuse', { body: 'no acceptance' }],
  ['line-held', 'escalate', { repository: { branches: ['rigger-12'] } }],
  ['line-merged', 'move', review(pushed(HEAD, { merged: true }))],
  ['several-pull-requests', 'escalate', review({ ...pushed(HEAD), pullRequests: [...pushed(HEAD).pullRequests, { number: 22, head: 'rigger-12', sha: HEAD }] })],
  ['no-pull-request', 'escalate', { stage: 'owner' }],
  ['work-owed', 'dispatch', {}],
  ['work-owed', 'remove', review({ pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, closed: true }] })],
  ['maker-ended', 'settled', { stage: 'coding', handed: { maker: { status: 'fulfilled', value: { exit: 0 } } } }],
  ['attempt-again', 'again', { ...HELD, handed: PREPARED }],
  ['attempts-alike', 'hold', HELD],
  ['attempts-spent', 'stop', { ...HELD, handed: { ...HELD.handed, firstFailure: { class: 'environment', step: 'install', exit: 7 } } }],
  ['attempt-refused', 'escalate', { handed: { ...PREPARED, outcomes: [], workspace: refused('WORKSPACE_REFUSED') } }],
  ['judges-owed', 'judge', review(pushed(HEAD))],
  ['judges-settled', 'ignore', { answer: judgeAnswer(READY, STEPS) }],
  ['judge-ended', 'ignore', { ...review(pushed(HEAD)), handed: { judgeSettled: { judge: JUDGE, comments: refused() } } }],
  ['judge-failed-twice', 'escalate', { ...review(pushed(HEAD)), handed: { judgeSettled: { judge: JUDGE, comments: { status: 'fulfilled', value: [] }, outcome: { status: 'fulfilled', value: { exit: 1 }, dispatch: DISPATCH }, record: { status: 'fulfilled', value: [{ event: 'judge.failed', role: 'reviewer', head: HEAD, digest: JUDGE.facts.revision, dispatch: 'd-1' }] } } } }],
  ['judge-refused', 'escalate', { ...review(pushed(HEAD)), handed: { directories: { reviewer: refused('WORKSPACE_REFUSED') } } }],
  ['panel-ended', 'ignore', { ...review(pushed(HEAD)), handed: { judged: { reviewer: { decision: { action: 'ignore' } } } } }],
  ['prompt-too-long', 'escalate', { ...review(pushed(HEAD), { change: { ...REVIEWED.change, judges: [{ role: 'reviewer', provider: { claude: 'codex' } }] } }), body: LONG, handed: { judgeDispatch: { id: DISPATCH, judge: { ...JUDGE, provider: 'codex', instruction: LONG, evidence: '' } } } }],
  ['diff-refused', 'ignore', review(pushed(HEAD, { declined: 'the diff is too large' }))],
  ['critical', 'escalate', review(ruled([{ verdict: 'critical', items: ['unmet'], toSound: 'keep the files' }]))],
  ['coverage-insufficient', 'return', review(ruled([UNCOVERED]))],
  ['coverage-returned', 'ignore', review(returned())],
  ['needs-revision', 'continue', continuing()],
  ['rounds-spent', 'escalate', { ...continuing(), kinds: { change: { ...REVIEWED.change, rounds: 1 } } }],
  ['agents-sound', 'move', review(ruled(SOUND))],
  ['agents-unsound', 'move', { ...review(pushed(HEAD)), stage: 'owner' }],
  ['owner-owed', 'ignore', { ...review(ruled(SOUND)), stage: 'owner' }],
  ['conflicting', 'continue', { ...review(ruled(SOUND, {}, 'CONFLICTING')), stage: 'coding' }],
  ['mergeability-unknown', 'ignore', { ...review(ruled(SOUND, {}, 'UNKNOWN')), stage: 'coding' }],
  ['rules-unavailable', 'refuse', review({ ...ruled(SOUND), ruleFailures: { main: { message: 'Upgrade to GitHub Pro or make this repository public to enable this feature.', status: '403' } } }, REVIEWER_ALONE)],
  ['gate-admits', 'merge', review(ruled(SOUND), REVIEWER_ALONE)],
  ['gate-refuses', 'ignore', review({ ...ruled(SOUND), rules: { main: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'ci' }] } }] } }, REVIEWER_ALONE)],
];

test('each reason code the Service may store is one L2 answers, every action it may store is too, and `decide` stores and explains each', async () => {
  const seen = { actions: new Set(), codes: new Set() };
  for (const [code, action, world] of ANSWERED) {
    const here = activitiesWorld(world);
    const { env, logged } = context();
    const answered = await env.run(here.acts.decide, { card: CARD }).catch((failure) => assert.fail(`${code}: ${failure}: ${logged.find(({ level }) => level === 'ERROR')?.meta.original}`));
    assert.deepEqual({ code: answered.code, action: answered.action }, { code, action });
    assert.match(here.events().find(({ event }) => event === 'decide.answered').reason, /\S/, code);
    seen.actions.add(action);
    seen.codes.add(code);
  }
  assert.deepEqual([...seen.codes].sort(), [...CODES].sort());
  assert.deepEqual([...seen.actions].sort(), [...ACTIONS].sort());
});

test('`decide` answers an action, a reason code and only values the Service may store, and records L2\'s full reason beside the code', async () => {
  const reviewed = (pull) => ({ stage: 'review', kinds: REVIEWED, repository: pushed(HEAD, pull) });
  const two = { change: { ...STEPS.change, provisioning: ['install', 'build'] } };
  const stepping = (done) => ({ kinds: two, handed: { provisioning: { install: { run: 'npm ci', required: true }, build: { run: 'npm run build', required: true } }, outcomes: Array(done).fill({ status: 'fulfilled', value: { exit: 0 } }) } });
  const failure = (cause) => JSON.stringify({ class: 'environment', step: 'install', reason: cause });
  for (const [what, world, result, reason] of [
    ['a ready card', {}, { action: 'dispatch', code: 'work-owed' }, 'the card is owed an attempt under its kind, change'],
    ['an attempt whose first step is due', stepping(0), { action: 'dispatch', code: 'work-owed' }, 'the card is owed its provisioning step install'],
    ['an attempt whose second step is due', stepping(1), { action: 'dispatch', code: 'work-owed' }, 'the card is owed its provisioning step build'],
    ['an attempt whose steps have run', stepping(2), { action: 'dispatch', code: 'work-owed' }, 'the card is owed the work of its maker, engineer'],
    ['a refusal naming forge text', { answer: coded('line-held', { action: 'refuse', card: CARD, reason: MARKER }) }, { action: 'refuse', code: 'line-held' }, MARKER],
    ['an escalation', { answer: coded('critical', { action: 'escalate', category: 'critical', class: 'card-local', raiser: 'loop', reason: MARKER, pull: 21, head: HEAD, destination: 'owner', line: MARKER }) }, { action: 'escalate', code: 'critical', category: 'critical', pull: 21, head: HEAD }, MARKER],
    ['a removal', { stage: 'review', repository: { pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, closed: true }] } }, { action: 'remove', code: 'work-owed', following: 'dispatch' }, 'the card is owed an attempt under its kind, change'],
    ['a continuation', continuing(), { action: 'continue', code: 'needs-revision', pull: 21, head: HEAD }, 'reviewer (needs revision): print it; unmet item 1: The verb prints its help.'],
    ['a move', { stage: 'review', repository: { pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, merged: true }] } }, { action: 'move', code: 'line-merged', to: 'done' }, 'the forge holds pull request #21, merged from its line of work rigger-12'],
    ['a card owed its judges', reviewed(), { action: 'judge', code: 'judges-owed' }, 'these judges owe a marker at the head and acceptance: reviewer'],
    ['a diff the forge refuses', reviewed({ declined: 'the diff is too large' }), { action: 'ignore', code: 'diff-refused' }, 'readDiff on board 6 failed: reading pull request #21\'s diff in williacj/rigger, gh: the diff is too large (HTTP 406)'],
    ['a judge whose verdict could not be read', { ...reviewed(), handed: { judgeSettled: { judge: { role: 'reviewer' }, comments: { status: 'rejected', reason: new Error(MARKER) } } } }, { action: 'ignore', code: 'judge-ended' }, `judge reviewer's dispatch ended, and its pull request's comments could not be read: ${MARKER}`],
    ['a panel that ended with a judge not dispatched', { ...reviewed(), handed: { judged: { reviewer: { decision: { action: 'ignore', withheld: ['reviewer'] } } } } }, { action: 'ignore', code: 'panel-ended' }, 'every judge dispatched has ended, and none was dispatched for reviewer'],
    ['a first failed attempt', { ...HELD, handed: PREPARED }, { action: 'again', code: 'attempt-again' }, failure('second cause')],
    ['a second failed the same way', HELD, { action: 'hold', code: 'attempts-alike' }, `${failure('first cause')}\n${failure('second cause')}`],
    ['a second failed another way', { ...HELD, handed: { ...HELD.handed, firstFailure: { class: 'environment', step: 'install', exit: 7 } } }, { action: 'stop', code: 'attempts-spent' }, `{"class":"environment","step":"install","exit":7}\n${failure('second cause')}`],
    ['a maker that ended', { stage: 'coding', handed: { maker: { status: 'fulfilled', value: { exit: 0 } } } }, { action: 'settled', code: 'maker-ended' }, 'attempt 1\'s maker ran and was settled'],
  ]) {
    const here = activitiesWorld(world);
    const { env, logged } = context();
    const answered = await env.run(here.acts.decide, { card: CARD }).catch((failure) => assert.fail(`${what}: ${failure}: ${logged.find(({ level }) => level === 'ERROR')?.meta.original}`));
    assert.deepEqual(answered, result, what);
    assert.ok(CODES.includes(answered.code), `${what}: a code of the closed set`);
    const events = here.events().filter(({ event }) => event === 'decide.answered');
    assert.equal(events.length, 1, `${what}: one event`);
    assert.equal(events[0].layer, 'L3');
    assert.equal(events[0].card, CARD);
    assert.equal(events[0].code, answered.code, what);
    assert.equal(events[0].reason, reason, what);
  }
});

test('an activity fails where its result carries no code, no reason, or a value the Service may not store, one of another type that reads as an admitted one among them', async () => {
  const escalation = { action: 'escalate', category: 'critical', pull: 21, head: HEAD, reason: MARKER };
  const move = { action: 'move', to: 'done', reason: MARKER };
  const removal = (action) => ({ action: 'remove', following: { action }, reason: MARKER });
  const decided = (answer) => ['decide', { answer }];
  const settled = (answer) => ['settleMaker', { ...makerLeaving(0), changes: () => ({ settled: async () => answer }) }];
  const followed = (issue) => ['statusNotice', { notices: { follow: async () => ({ issue }) } }];
  const open = (pull) => settled({ open: [{ number: 21, head: TIP, ...pull }] });
  // Each field once as it is admitted, so that a refusal below is of the value and not of the case.
  for (const [name, world] of [decided(coded('critical', escalation)), decided(coded('line-merged', move)), decided(coded('work-owed', removal('dispatch'))), settled({ action: 'escalate', category: 'critical' }), followed(30), open({})]) {
    const { env } = context();
    const here = activitiesWorld(world);
    if (name !== 'decide') await env.run(here.acts.decide, { card: CARD });
    await env.run(here.acts[name], { card: CARD, issue: 30 });
  }
  const others = (value) => [[value], { toString: () => String(value) }, Object(value), typeof value === 'number' ? String(value) : MARKER];
  for (const [name, world] of [
    decided({ action: 'refuse', card: CARD, reason: MARKER, why: MARKER }),
    decided(coded('work-owed', { action: 'dispatch' })),
    ...others('critical').map((code) => decided(coded(code, escalation))),
    ...others('escalate').map((action) => decided(coded('critical', { ...escalation, action }))),
    ...others('critical').map((category) => decided(coded('critical', { ...escalation, category }))),
    ...others(21).map((pull) => decided(coded('critical', { ...escalation, pull }))),
    ...others(HEAD).map((head) => decided(coded('critical', { ...escalation, head }))),
    ...others('done').map((to) => decided(coded('line-merged', { ...move, to }))),
    ...others('dispatch').map((action) => decided(coded('work-owed', removal(action)))),
    ...others('escalate').map((action) => settled({ action, category: 'critical' })),
    ...others('critical').map((category) => settled({ action: 'escalate', category })),
    ...others(30).map(followed),
    ...others(21).map((number) => open({ number })),
    ...others(TIP).map((head) => open({ head })),
  ]) {
    const { env } = context();
    const here = activitiesWorld(world);
    if (name !== 'decide') await env.run(here.acts.decide, { card: CARD });
    const { stored } = await left(env, here.acts[name], { card: CARD, issue: 30 });
    assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed, `${name}: ${JSON.stringify(world)}`);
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

test('a merge\'s settle leaves a card already in Done, and one whose merge was refused with its mergeability unknown, where it is', async () => {
  // The forge reads it as conflicting, so a settle that asked would move the card.
  const here = activitiesWorld({ stage: 'review', repository: pushed(HEAD, {}, 'CONFLICTING') });
  const { env } = context();
  assert.deepEqual(await env.run(here.acts.settleMerge, { card: CARD, pull: 21, outcome: 'refused', unknown: true }), { outcome: 'kept' });
  assert.deepEqual(await env.run(here.acts.settleMerge, { card: CARD, pull: 21, outcome: 'merged' }), { outcome: 'moved', to: 'done' });
  assert.deepEqual(await env.run(here.acts.settleMerge, { card: CARD, pull: 21, outcome: 'merged' }), { outcome: 'kept' });
  assert.equal(here.moves().length, 1);
});

/**
 * Every effect `here`'s forge and board hold beyond what they held as `before`, in full: each move
 * as the issue moved and its column, each issue opened, each comment, and each label added.
 */
function effects(here, before) {
  const held = here.held();
  const was = new Map(before.repository.issues.map((issue) => [issue.number, issue]));
  const items = [...held.model.items.map(({ number }) => number), ...held.writes.filter(({ operation }) => operation === 'addIssue').map(({ args }) => args[0])];
  const since = held.repository.issues.filter(({ number }) => was.has(number));
  return {
    moves: held.writes.slice(before.writes.length).filter(({ operation }) => operation === 'moveItem').map(({ args: [id, column] }) => [items[Number(id.slice('item-'.length)) - 1], column]),
    opened: held.repository.issues.filter(({ number }) => !was.has(number)),
    comments: since.flatMap(({ number, comments = [] }) => comments.slice(was.get(number).comments?.length ?? 0).map(({ body }) => [number, body])),
    labels: since.flatMap(({ number, labels = [] }) => labels.filter((label) => !(was.get(number).labels ?? []).includes(label)).map((label) => [number, label])),
  };
}

/** The status issue a hold of card 12 opens, its title and body as `R-SCHED-20` has it: the reason, the card and the evidence. */
const OPENED = (body) => [{ number: 31, title: 'Rigger closed admission', body, labels: [STATUS] }];
const HOLD_BODY = ['Rigger closed admission: card #12 was held after two failures the same way', '', '- Card: #12', '- Attempt 1: environment, step `install`', '- Attempt 2: environment, step `install`', '- Run: r-1', '- Admission record: /state/admission', '', 'Hold: `abc123`', ''].join('\n');

const HOLD_COMMENT = ['Rigger closed admission again: card #12 was held after two failures the same way', '', '- Card: #12', '', 'Hold: `abc123`', ''].join('\n');

/** The comments an escalation writes: the card, why it escalated and the work, to the owner; the maker's note, to a role. */
const TO_OWNER = ['Rigger escalates card #12 to the owner (ambiguous).', '', 'the forge holds its line of work, rigger-12, so its work would not start from the beginning', '', 'Line of work: rigger-12', ''].join('\n');
const TO_ROLE = ['Rigger sends this card\'s ambiguous escalation to a role.', '', 'Role: pm', 'Category: ambiguous', 'Acceptance item: 1', 'the item names no verb', ''].join('\n');

// Each row is one of the card's table "What each Writes activity does", in its order: the activity,
// the world L2 answers in, and what is expected: `on`, the code of L2's answer where the case is one,
// which is L2's own and never stated; `steps`, the activities run before it and what changed between;
// `input`, beside the card; what it answers; and every effect it has. Where a case leaves the board
// alone, as doing nothing would, `asks` is what the activity must have asked the forge to know it.
const EFFECTS = [
  ['changeColumn', 'a Ready card\'s dispatch', {}, { on: 'work-owed', answers: { outcome: 'moved', to: 'coding' }, moves: [[12, 'Coding']] }],
  ['changeColumn', 'a Review card\'s move to Owner', { stage: 'review', repository: pushed(HEAD) }, { on: 'agents-sound', answers: { outcome: 'moved', to: 'owner' }, moves: [[12, 'Owner']] }],
  ['changeColumn', 'a Review card\'s judges', { stage: 'review', kinds: REVIEWED, repository: pushed(HEAD) }, { on: 'judges-owed', answers: { outcome: 'kept' } }],
  ['statusNotice', 'a hold whose status issue is open, labelled, names the hold and is off Owner', { repository: { issues: [statusIssue()] }, beside: [PLACED] }, { input: { issue: 30 }, answers: { outcome: 'placed', issue: 30 }, moves: [[30, 'Owner']] }],
  ['statusNotice', 'a hold whose status issue was closed while labelled', { repository: { issues: [statusIssue({ events: [{ kind: 'closed' }] })], issueStates: { 30: 'closed' } }, beside: [PLACED] }, { input: { issue: 30 }, answers: { outcome: 'closed', issue: 30 } }],
  ['statusNotice', 'a hold whose status issue lost its label', { repository: { issues: [statusIssue({ opened: [STATUS], labels: [], events: [{ kind: 'unlabeled', label: STATUS }] })] }, beside: [PLACED] }, { input: { issue: 30 }, answers: { outcome: 'placed', issue: 31 }, opened: OPENED(['Rigger closed admission: card #12 was held after two failures the same way', '', '- Run: r-1', '', 'Hold: `abc123`', ''].join('\n')), moves: [[31, 'Owner']] }],
  ['holdNotice', 'L2\'s hold, with no open status issue', { ...HELD, repository: { issues: [{ number: 30 }] } }, { on: 'attempts-alike', answers: { outcome: 'placed', issue: 31 }, opened: OPENED(HOLD_BODY), moves: [[31, 'Owner']] }],
  ['holdNotice', 'L2\'s hold, with a status issue open', { ...HELD, repository: { issues: [statusIssue({ body: 'Hold: `earlier`\n' })] }, beside: [{ ...PLACED, column: 'Owner' }] }, { on: 'attempts-alike', answers: { outcome: 'placed', issue: 30 }, comments: [[30, HOLD_COMMENT]] }],
  ['holdNotice', 'L2\'s hold, where the forge refuses the new issue', { ...HELD, before: async ({ args }) => { if (args.includes('POST') && args[1].endsWith('/issues')) throw new Error('HTTP 403'); } }, { on: 'attempts-alike', fails: FAILURE_TYPES.failed, events: [['notice.failed', { hold: 'abc123', step: 'open the status issue' }]] }],
  ['escalate', 'an escalation to the owner', { repository: { branches: ['rigger-12'] } }, { on: 'line-held', answers: { outcome: 'moved', to: 'owner' }, comments: [[12, TO_OWNER]], moves: [[12, 'Owner']], labels: [[12, 'rigger:escalated']] }],
  ['escalate', 'an escalation to a role', { escalate: { ambiguous: 'pm' }, ...makerLeaving(0) }, { on: 'work-owed', steps: ['changeColumn', note('ambiguous'), 'settleMaker'], answers: { outcome: 'routed' }, comments: [[12, TO_ROLE]] }],
  ['settleMaker', 'exit 0, with one open pull request at the maker\'s head', makerLeaving(0), { on: 'work-owed', steps: ['changeColumn', push], answers: { outcome: 'review', pull: 21, head: TIP }, moves: [[12, 'Review']] }],
  ['settleMaker', 'a fresh maker\'s exit 0, with no open pull request', makerLeaving(0), { on: 'work-owed', steps: ['changeColumn'], answers: { outcome: 'escalate', category: 'ambiguous' } }],
  ['settleMaker', 'the maker\'s valid escalation note', makerLeaving(0), { on: 'work-owed', steps: ['changeColumn', note('recorded-decision')], answers: { outcome: 'escalate', category: 'recorded-decision' } }],
  ['settleMaker', 'a continuing maker\'s exit 0, with the head stale at the last re-read', { ...continuing(), ...waited(), ...makerLeaving(0) }, { on: 'needs-revision', steps: ['changeColumn'], answers: { outcome: 'withheld' }, events: [['review.withheld', { forgeHead: HEAD, reads: 13, elapsedMs: 60_000 }]] }],
  ['settleMaker', 'a fresh maker\'s non-zero exit, with no branch and no open or merged pull request', makerLeaving(1), { on: 'work-owed', steps: ['changeColumn'], answers: { outcome: 'set-aside' } }],
  ['settleMaker', 'a fresh maker\'s non-zero exit, with its branch on the forge', makerLeaving(1), { on: 'work-owed', asks: 'refs/heads/', steps: ['changeColumn', (here) => here.alter((repository) => { repository.branches = ['rigger-12']; })], answers: { outcome: 'left' } }],
  ['settleMerge', 'a merge the forge made', { stage: 'review', repository: pushed(HEAD) }, { input: { pull: 21, outcome: 'merged' }, answers: { outcome: 'moved', to: 'done' }, moves: [[12, 'Done']] }],
  ['settleMerge', 'a refused merge, with the pull request read as conflicting', { stage: 'review', repository: pushed(HEAD, {}, 'CONFLICTING') }, { input: { pull: 21, outcome: 'refused' }, answers: { outcome: 'moved', to: 'coding' }, moves: [[12, 'Coding']] }],
  ['settleMerge', 'a refused merge, with the pull request read as mergeable', { stage: 'review', repository: pushed(HEAD) }, { asks: 'mergeable', input: { pull: 21, outcome: 'refused' }, answers: { outcome: 'kept' } }],
];

// proves R-SCHED-20, R-SCHED-25, R-WORK-18, R-ESCALATE-8, R-ESCALATE-23
test('each Writes activity has the effect its row of the card\'s table gives, and no other, where L2 answers the row\'s case', async () => {
  for (const [name, what, world, { on, asks, steps = [], input = {}, answers, fails, events = [], moves = [], opened = [], comments = [], labels = [] }] of EFFECTS) {
    const here = activitiesWorld({ notices: QUEUE, ...world });
    const { env } = context();
    const { code } = await env.run(here.acts.decide, { card: CARD });
    if (on !== undefined) assert.equal(code, on, `${name}: ${what}: L2 answers the row's case`);
    for (const step of steps) await (typeof step === 'string' ? env.run(here.acts[step], { card: CARD }) : step(here));
    const before = { ...here.held(), made: here.writes().length };
    const [seen, called] = [here.events().length, here.calls.length];
    const ran = env.run(here.acts[name], { card: CARD, ...input });
    if (fails === undefined) assert.deepEqual(await ran, answers, `${name}: ${what}`);
    else await assert.rejects(ran, { type: fails }, `${name}: ${what}`);
    assert.deepEqual(effects(here, before), { moves, opened, comments, labels }, `${name}: ${what}`);
    // An issue opened is one write, and its place on the board another.
    assert.equal(here.writes().filter(({ ended }) => ended !== undefined).length - before.made, moves.length + 2 * opened.length + comments.length + labels.length, `${name}: ${what}: no other write`);
    if (asks !== undefined) assert.ok(here.calls.slice(called).some(({ args }) => args.join(' ').includes(asks)), `${name}: ${what}: the forge is asked of the case`);
    for (const [event, fields] of events) {
      const said = here.events().slice(seen).find((each) => each.event === event);
      assert.deepEqual(Object.fromEntries(Object.keys(fields).map((key) => [key, said?.[key]])), fields, `${name}: ${what}: ${event}`);
    }
  }
});

// proves R-SCHED-20
test('the hold L2 answers for two attempts that failed the same way leaves `decide` with its code, and its notice opens a status issue naming its card and each failure\'s class and failed part', async () => {
  const { sink } = activitiesWorld();
  const { failure: firstFailure } = nextAction(READY, STEPS, undefined, { ...PREPARED, sink });
  const here = activitiesWorld({ ...HELD, handed: { ...PREPARED, attempt: 2, firstFailure }, notices: QUEUE });
  const { env } = context();
  assert.deepEqual(await env.run(here.acts.decide, { card: CARD }).catch(({ type }) => type), { action: 'hold', code: 'attempts-alike' });
  const { issue } = await env.run(here.acts.holdNotice, { card: CARD });
  const { title, body } = here.held().repository.issues.find(({ number }) => number === issue);
  assert.equal(title, 'Rigger closed admission');
  assert.deepEqual(body.split('\n').filter((line) => /^- (Card|Attempt)/.test(line)), ['- Card: #12', '- Attempt 1: environment, step `install`', '- Attempt 2: environment, step `install`']);
});

/** The longest L0 takes to kill a command's group once the command's timeout passes: three reads of 5 seconds each and a pause of 50 ms, from the deadlines in `contain`. */
const OVERRUN = 15_050;

test('no forge write runs to the Service\'s deadline where the Service started the attempt before the activity\'s code ran, or this host\'s clock is behind, whether or not the Service answers the check before the write', async () => {
  const LIMIT = 60_000;
  // `late` is how long the code ran after the Service started the attempt, which it scheduled half
  // a second earlier, and `behind` how far this host's clock is behind the Service's. One is 0.
  for (const [late, behind] of [[3_000, 0], [20_000, 0], [43_500, 0], [70_000, 0], [0, 10_000]]) for (const standing of [true, undefined]) for (const name of ['changeColumn', 'escalate']) {
    let service = NOW;
    const here = activitiesWorld({
      repository: { branches: ['rigger-12'] }, now: () => service - behind, awaited: async () => standing,
      // A write takes all the time it is given, and then the longest L0 can take to end it.
      before: async (call) => { if (call.side !== 'read') { call.from = service; service += call.timeout + OVERRUN; call.until = service; } },
    });
    await context().env.run(here.acts.decide, { card: CARD });
    const deadline = NOW - late + LIMIT;
    const { env } = context({ startToCloseTimeoutMs: LIMIT, currentAttemptScheduledTimestampMs: NOW - late - 500 });
    const type = await env.run(here.acts[name], { card: CARD }).then(() => undefined, (failure) => failure.type);
    const what = `${name}, its code ${late} ms late and its clock ${behind} ms behind, the check answering ${standing}`;
    const timely = late < 43_000;
    assert.equal(here.writes().length, timely ? 1 : 0, `${what}: a write is made while L0 could still end it in time`);
    for (const { from, until } of here.writes()) assert.ok(from < deadline && until < deadline, `${what}: a write ran from ${from - deadline} to ${until - deadline} ms after the deadline`);
    // A card's one move is whole; an escalation's next write is due when its time is up.
    assert.equal(type, timely && name === 'changeColumn' ? undefined : FAILURE_TYPES.ended, what);
  }
});

test('L0 kills a command within the time an activity keeps for it, however late the reads before the kill answer', { timeout: 60_000 }, async (t) => {
  const clock = manualClock(0);
  const world = trackerWorld(clock);
  // The census's six reads, of two processes, together take just under its 5 seconds, and the read before the kill never does.
  world.inject((tool, args) => (args.includes('pid=,stat=') && args.includes('-g') && world.reads.length > 6 ? { hold: () => {} } : undefined));
  const plain = world.host.execFile;
  const execFile = (tool, args, options, done) => plain(tool, args, options, (...said) => clock.schedule(() => done(...said), 810));
  const TIMEOUT = 1_000;
  let killed;
  const signal = (target, name) => { if (name === 'SIGKILL') killed ??= clock.now(); return world.host.signal(target, name); };
  const ran = runCommand({ command: '/controlled/gh', args: [], cwd: process.cwd(), env: {}, timeout: TIMEOUT, emitter: world.emitter, host: { ...world.host, execFile, signal } });
  while (killed === undefined) { await clock.advance(clock.now() + 10); await turn(t); }
  let settled = false;
  ran.finally(() => { settled = true; });
  while (!settled) { await clock.advance(clock.now() + 10); await turn(t); }
  assert.equal((await ran).timedOut, true);
  const took = killed - TIMEOUT;
  assert.ok(took > 14_800 && took <= OVERRUN, `L0 killed the command ${took} ms after its timeout`);
});

test('no forge write starts once the Service no longer awaits the activity or its time is up, and one that starts is bounded by that time', async () => {
  const answered = async (given, elapsed = 0) => {
    let clock = NOW;
    const here = activitiesWorld({ now: () => clock, before: async () => { clock += elapsed; }, ...given });
    await context().env.run(here.acts.decide, { card: CARD });
    const { env, logged } = context({ startToCloseTimeoutMs: 60_000, currentAttemptScheduledTimestampMs: clock });
    return { here, why: () => logged.find(({ level }) => level === 'ERROR').meta.original, act: () => env.run(here.acts.changeColumn, { card: CARD }) };
  };
  const asked = [];
  const ended = await answered({ awaited: async (activity) => { asked.push(activity); return false; } });
  await assert.rejects(ended.act(), { type: FAILURE_TYPES.ended });
  assert.deepEqual(ended.here.writes(), [], 'the Service ended it');
  assert.match(ended.why(), /the Temporal Service no longer awaits this activity, so its write was not made/);
  assert.deepEqual(asked, [{ workflowId: 'test', runId: '00000000-0000-0000-0000-000000000000', activityId: 'test' }], 'the Service is asked of this activity');
  // Two reads come before the write, so at 22 seconds each its time is up as the write is due.
  for (const standing of [true, undefined]) {
    const late = await answered({ awaited: async () => standing }, 22_000);
    await assert.rejects(late.act(), { type: FAILURE_TYPES.ended });
    assert.deepEqual(late.here.writes(), [], 'its time is up');
    assert.match(late.why(), /this activity has no time left for a write, so its write was not made/);
    const timely = await answered({ awaited: async () => standing }, 5_000);
    assert.deepEqual(await timely.act(), { outcome: 'moved', to: 'coding' });
    assert.deepEqual(timely.here.writes().map(({ timeout }) => timeout), [34_000], 'the write may run for what is left of its time, less the margin');
  }
});

test('the maker\'s settle of a head that stays stale ends within Writes\' start-to-close, every forge call taking its whole timeout', async () => {
  let clock = NOW;
  const pauses = [];
  const here = activitiesWorld({
    ...continuing(), ...makerLeaving(0), now: () => clock, pause: async (delay) => { pauses.push(delay); clock += delay; },
    // Calls made together end together: each ends its whole timeout after it started.
    before: async ({ started, timeout }) => {
      await new Promise((resolve) => { setImmediate(resolve); });
      clock = Math.max(clock, started + timeout);
    },
  });
  await context().env.run(here.acts.decide, { card: CARD });
  const started = clock;
  const { env } = context({ startToCloseTimeoutMs: LIMITS.settleMaker.startToCloseTimeout, currentAttemptScheduledTimestampMs: started });
  assert.deepEqual(await env.run(here.acts.settleMaker, { card: CARD }), { outcome: 'withheld' });
  assert.ok(pauses.length > 0, 'the head was read again');
  const withheld = here.events().find(({ event }) => event === 'review.withheld');
  assert.ok(withheld.elapsedMs >= 60_000, `the last re-read started a minute on: ${JSON.stringify(withheld)}`);
  assert.ok(clock - started < LIMITS.settleMaker.startToCloseTimeout, `the settle took ${clock - started} ms`);
  assert.equal(LIMITS.settleMaker.heartbeatTimeout, undefined, 'no heartbeat is owed');
});

// proves R-WORK-58
test('the maker\'s settle re-reads a stale head every 5 seconds until a read a minute on, moves the card to Review once the forge shows the maker\'s head, and otherwise leaves it in Coding, naming both heads', async () => {
  for (const [shownAt, result, reads, moves] of [[Infinity, { outcome: 'withheld' }, 13, ['Coding']], [3, { outcome: 'review', pull: 21, head: TIP }, 4, ['Coding', 'Review']], [0, { outcome: 'review', pull: 21, head: TIP }, 1, ['Coding', 'Review']]]) {
    let clock = NOW;
    const pauses = [];
    const here = activitiesWorld({
      ...continuing(), ...makerLeaving(0), now: () => clock,
      pause: async (delay) => { pauses.push(delay); clock += delay; if (pauses.length === shownAt) push(here); },
    });
    const { env } = context();
    for (const step of ['decide', 'changeColumn']) await env.run(here.acts[step], { card: CARD });
    if (shownAt === 0) push(here);
    assert.deepEqual(await env.run(here.acts.settleMaker, { card: CARD }), result);
    assert.deepEqual(pauses, Array(reads - 1).fill(5_000));
    assert.deepEqual(here.moves(), moves);
    const withheld = here.events().find(({ event }) => event === 'review.withheld');
    assert.equal(withheld === undefined, shownAt !== Infinity);
    if (withheld !== undefined) for (const named of ['card #12', TIP, HEAD]) assert.ok(withheld.reason.includes(named), withheld.reason);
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
  const deadlines = [];
  const asked = (answer) => activityAwaited({
    withDeadline: (deadline, call) => { deadlines.push(deadline); return call(); },
    workflowService: { describeWorkflowExecution: async () => answer() },
  }, { namespace: 'n', workflowId: 'w', runId: 'r', activityId: '2', now: () => 1_000_000 });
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
  assert.deepEqual([...new Set(deadlines)], [1_005_000], 'each read ends 5 seconds on by the clock it was handed');
});
