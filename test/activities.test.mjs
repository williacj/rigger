// ABOUTME: Proves L3's activity boundary in-process: each class's limits, what leaves a failed
// activity, what `decide` stores and records, what each Writes activity does, when a write is
// refused, how long the maker's settle runs, and the worker's identity.

// The tests of what the Writes activities do claim the rows they prove. The others, of the wrapper,
// the limits, `decide`'s result, the fence before a write and the identity, declare no `// proves`:
// card #1747 checked `R-SAFE-11`, `R-SAFE-14` and `R-STATE-55`, and none states these behaviours.
// Its mutation table shows each of those tests discriminates.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ApplicationFailure, CancelledFailure, CompleteAsyncError } from '@temporalio/activity';
import { defaultFailureConverter, defaultPayloadConverter } from '@temporalio/common';
import { MockActivityEnvironment } from '@temporalio/testing';
import { DefaultLogger } from '@temporalio/worker';

import { BRANCH_REFUSED, LINE_DELETED, LINE_MOVED } from '../src/execution/workspace.mjs';
import { SIGN_STOPPED } from '../src/execution/groups.mjs';
import { ACTIONS, FAILURE_TYPES, LIMITS, bounded, claimReporter, collect } from '../src/scheduling/activities.mjs';
import { endedBy } from '../src/scheduling/card-steps.mjs';
import { claimEnded } from '../src/scheduling/workers.mjs';
import { failureConverter, holdSaved, MARKS } from '../src/scheduling/failures.mjs';
import { tookMove } from '../src/scheduling/activities.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { activityAwaited, workerIdentity } from '../src/substrate/temporal.mjs';
import { judgeAnswer } from '../src/workflow/judges.mjs';
import { judgeIdentity } from '../src/workflow/judges.mjs';
import { CODES, coded, nextAction } from '../src/workflow/next-action.mjs';
import { activitiesWorld, CARD, NOW } from './activities-world.mjs';
import { sharedQueue } from './activities-world.mjs';
import { limitsAt } from '../src/scheduling/admission.mjs';
import { recordEvent } from './fake-repository.mjs';
import { moduleOver, seed, stateOf } from './admission-world.mjs';
import { HEARTBEAT } from './activities-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { PASSING, boardOf, controlledWorld, handleOn } from './loop-world.mjs';
import { manualClock } from './clock-report-world.mjs';
import { trackerWorld, turn } from './process-fixtures.mjs';
import { createHash } from 'node:crypto';
import { EventEmitter, once } from 'node:events';
import { readdirSync, readFileSync } from 'node:fs';
import * as nodeFs from 'node:fs';
import { join } from 'node:path';
import { WORKSPACE_REFUSED } from '../src/execution/workspace.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';

const MARKER = 'planted-marker-secret';

/** An activity's context, as the worker gives it, scheduled and started at `NOW` unless `info` says otherwise, and what the worker's local log was told. */
function context(info = {}, refusing = {}) {
  const logged = [];
  const keep = (level) => (message, meta) => logged.push({ level, message, meta });
  const logger = { log: (level, message, meta) => logged.push({ level, message, meta }), trace: keep('TRACE'), debug: keep('DEBUG'), info: keep('INFO'), warn: keep('WARN'), error: keep('ERROR'), ...refusing };
  return { env: new MockActivityEnvironment({ startToCloseTimeoutMs: 900_000, currentAttemptScheduledTimestampMs: NOW, ...info }, { logger }), logged };
}

/** Each entry the SDK's own logger, a worker's by default, writes to stderr while `act` runs with it. */
async function written(t, act) {
  const entries = [];
  const { mock } = t.mock.method(process.stderr, 'write', (entry) => { entries.push(entry); return true; });
  try { await act(new DefaultLogger()); }
  finally { mock.restore(); }
  return entries;
}

/** What `act` threw when run in `env`, and the failure Temporal's own converter stores of it. */
async function left(env, act, input) {
  const thrown = await env.run(act, input).then((value) => assert.fail(`it answered ${JSON.stringify(value)}`), (failure) => failure);
  return { thrown, stored: defaultFailureConverter.errorToFailure(thrown, defaultPayloadConverter) };
}

test('each activity but the merge is scheduled under its class\'s limits: one attempt, no heartbeat timeout, and a cancellation that waits for it to end', () => {
  const settles = { cancellationType: 'WAIT_CANCELLATION_COMPLETED', retry: { maximumAttempts: 1 } };
  const writes = { ...settles, startToCloseTimeout: 900_000 };
  const { merge, ...classes } = LIMITS;
  assert.deepEqual(classes, {
    decide: { ...settles, startToCloseTimeout: 600_000 },
    changeColumn: writes, statusNotice: writes, holdNotice: writes, escalate: writes, settleMaker: writes, settleMerge: writes, settleRole: writes, settleJudge: writes,
  });
  assert.deepEqual(Object.keys(activitiesWorld().acts).sort(), Object.keys(LIMITS).sort(), 'every activity has its limits, and every limit its activity');
});

test('whatever an activity throws leaves as a failure of a closed type Temporal does not retry, holding nothing of it, and the worker\'s log holds what it says, in full, under the failure\'s log id', async (t) => {
  const wrapping = (cause) => Object.assign(new Error(`outer ${MARKER}`, { cause }), { details: [MARKER] });
  const hostile = new Proxy({}, { get() { throw new Error(MARKER); }, getPrototypeOf() { throw new Error(MARKER); } });
  /** An error whose stack holds only frames, as one formatted apart from its message does. */
  const framed = (fields = {}) => Object.assign(new Error(MARKER), { stack: 'Error\n    at frame (bundle.js:1:1)' }, fields);
  // Longer than `inspect` shows of a string, 10,000 characters, with the marker at its end.
  const LONG_TEXT = `${'x'.repeat(12_000)}${MARKER}`;
  const unreadable = { get() { throw new Error('unreadable'); }, enumerable: true };
  const circular = framed();
  circular.cause = circular;
  for (const [what, thrown, type = FAILURE_TYPES.failed, holds = MARKER] of [
    ['an Error whose stack does not hold its message', framed()],
    ['an error that is its own cause', circular],
    ['an error part of which throws when read', Object.defineProperty(framed(), 'cause', unreadable)],
    ['an error with a long message', framed({ message: LONG_TEXT }), undefined, LONG_TEXT],
    ['a long string', LONG_TEXT, undefined, LONG_TEXT],
    ['a plain Error', new Error(MARKER)],
    ['a string', MARKER],
    ['undefined', undefined, undefined, ''],
    ['a plain object', { message: MARKER }],
    ['a value that throws when read', hostile, undefined, ''],
    ['a retryable ApplicationFailure with its own cause', ApplicationFailure.create({ message: MARKER, type: MARKER, nonRetryable: false, details: [MARKER], cause: new Error(MARKER) })],
    ['a cancellation nobody asked for', new CancelledFailure(MARKER)],
    ['a completion promised later', new CompleteAsyncError(MARKER)],
    ['a refused event, under another error', wrapping(Object.assign(new Error(MARKER), { code: 'EVENT_REFUSED' })), FAILURE_TYPES.unrecorded, `outer ${MARKER}`],
  ]) {
    let failure;
    let stored;
    const entries = await written(t, async (logger) => {
      const env = new MockActivityEnvironment({}, { logger });
      ({ thrown: failure, stored } = await left(env, bounded('changeColumn', async () => { throw thrown; })));
    });
    assert.ok(failure instanceof ApplicationFailure, what);
    assert.ok(Object.values(FAILURE_TYPES).includes(failure.type), `${what}: ${failure.type}`);
    assert.equal(failure.type, type, what);
    assert.equal(stored.applicationFailureInfo.nonRetryable, true, what);
    assert.equal(stored.cause ?? undefined, undefined, `${what}: no cause`);
    assert.equal(stored.stackTrace || undefined, undefined, `${what}: no stack trace, which names paths on the host`);
    assert.ok(!JSON.stringify(stored).includes('planted-marker'), `${what}: ${JSON.stringify(stored)}`);
    const id = /log-[0-9a-f-]{36}/.exec(failure.message)?.[0];
    assert.ok(id, `${what}: the failure names its log id: ${failure.message}`);
    // The SDK logs the failure too, and so its id, in an entry that holds nothing of what was thrown.
    assert.ok(entries.some((entry) => entry.includes(id) && entry.includes(holds)), `${what}: one entry holds ${id} and ${holds.slice(-60)}`);
  }
});

test('a cancelled activity leaves as the cancellation, holding nothing of what it threw', async () => {
  // What the SDK's worker takes for a cancellation once the activity's signal is aborted, by
  // `execute` and `isAbortError` in its source, and nothing else: each case says whether it does.
  const aborting = (fields) => Object.assign(new Error(MARKER, { cause: new Error(MARKER) }), { name: 'AbortError', ...fields });
  const waiting = (signal) => once(new EventEmitter(), 'ready', { signal });
  for (const [what, cancels, throws, cancelled] of [
    ['the SDK\'s cancellation', true, async () => { throw new CancelledFailure(MARKER, [MARKER], new Error(MARKER)); }, true],
    ['Node\'s AbortError, from the activity\'s own signal', true, waiting, true],
    ['an AbortError holding text', true, async () => { throw aborting(); }, true],
    ['an object that reads as an AbortError', true, async () => { throw { name: 'AbortError', message: MARKER }; }, true],
    ['one with no message', true, async () => { throw { name: 'AbortError', text: MARKER }; }, false],
    ['one whose stack is no string', true, async () => { throw aborting({ stack: [MARKER] }); }, false],
    ['another error', true, async () => { throw new Error(MARKER); }, false],
    ['another error caused by an AbortError', true, async () => { throw new Error(MARKER, { cause: aborting() }); }, false],
    ['an AbortError, the activity not cancelled', false, async () => { throw aborting(); }, false],
    ['Node\'s AbortError, from another signal', false, async () => waiting(AbortSignal.abort(MARKER)), false],
  ]) {
    const { env } = context();
    const { cancellationSignal: signal } = env.context;
    let original;
    const { thrown, stored } = await left(env, bounded('changeColumn', async () => {
      const throwing = throws(signal);
      if (cancels) env.cancel();
      try { return await throwing; }
      catch (failure) { original = failure; throw failure; }
    }));
    assert.equal(signal.aborted, cancels, what);
    assert.ok(thrown instanceof (cancelled ? CancelledFailure : ApplicationFailure), `${what}: ${thrown}`);
    assert.equal(Boolean(stored.canceledFailureInfo), cancelled, `${what}: ${JSON.stringify(stored)}`);
    if (cancelled) {
      assert.ok(!stored.message.includes(original.message), `${what}: ${stored.message}`);
      assert.deepEqual(thrown.details, [], `${what}: no details`);
    } else assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed, what);
    assert.equal(stored.cause ?? undefined, undefined, `${what}: no cause`);
    assert.equal(stored.stackTrace || undefined, undefined, `${what}: no stack trace`);
    assert.ok(!JSON.stringify(stored).includes('planted-marker'), `${what}: ${JSON.stringify(stored)}`);
  }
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
  close: ({ issues, notice }) => notice(issues),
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
/** A pull request whose diff the forge refuses, and the comparison of its commits too, and the reason L2 answers for it at `HEAD`. */
const UNSERVED = { declined: 'the diff is too large', comparisonDeclined: 'the comparison is too large' };
const unserved = (head) => `readDiff on board 6 failed: reading pull request #21's diff in williacj/rigger, gh: the diff is too large (HTTP 406); and readComparisonDiff on board 6 failed: reading the comparison of ${'d'.repeat(40)} and ${head} in williacj/rigger, gh: the comparison is too large (HTTP 406)`;
const REVIEWED = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'owner'] } };
const DISPATCH = 'd-01234567-89ab-cdef-0123-456789abcdef';

/** A Review card L2 answers as a continuing attempt: its one judge ruled that the work at `HEAD` needs revision. */
const continuing = () => ({ stage: 'review', kinds: REVIEWED, repository: pushed(HEAD, { comments: [markerComment({ card: CARD, pull: 21, head: HEAD, body: PASSING, verdict: 'needs revision', items: ['unmet'], toSound: 'print it' })] }) });

/** A maker that left `exit`, its workspace at `TIP`; and what the forge then holds, where its push changed that. */
const makerLeaving = (exit) => ({ maker: () => ({ outcome: { status: 'fulfilled', value: { exit } }, dispatch: DISPATCH, tip: TIP, workspace: '/work/rigger-12' }) });
const push = (here) => here.alter((repository) => Object.assign(repository, { ...pushed(TIP), pullRequests: [{ ...pushed(TIP).pullRequests[0], comments: repository.pullRequests?.[0].comments ?? [] }] }));
const note = (category) => (here) => here.alter((repository) => { repository.issues[0].comments = [{ body: ['```rigger-escalation', `category: ${category}`, 'item: 1', 'reason: the item names no verb', `dispatch: ${DISPATCH}`, '```'].join('\n'), createdAt: '2026-12-15T09:00:00Z' }]; });

/** Why a card stays in Coding whose forge shows `HEAD` where its maker left `TIP`, naming both. */
const STALE = `card #12's maker exited 0 at head ${TIP}, but the forge last showed pull request #21 at head ${HEAD}`;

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
/** The digest of `PASSING`'s acceptance: SHA-256 of its one item and a line feed, as a marker states it. */
const DIGEST = createHash('sha256').update('The verb prints its help.\n').digest('hex');
const JUDGE = { role: 'reviewer', provider: 'claude', facts: { pull: 21, head: HEAD, revision: DIGEST } };
const UNCOVERED = { coverage: 'insufficient', coverageReason: 'it names no verb' };
/** An acceptance longer than the prompt a judge on Codex may be handed, 1,048,576 bytes. */
const LONG = `## Acceptance\n\n- ${'x'.repeat(1_048_577)}\n`;
const RETURNED = [`Rigger returns card #12's acceptance to its author: the judge reviewer ruled its coverage insufficient at head ${HEAD}, acceptance digest ${DIGEST}.`, '', 'reviewer\'s reason: it names no verb', '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', ''].join('\n');
/** The return said on card 12's issue, written out by hand. */
const ISSUE_RETURNED = [`Rigger returns this card's acceptance to its author: on pull request #21, the judge reviewer ruled its coverage insufficient at head ${HEAD}, acceptance digest ${DIGEST}.`, '', 'reviewer\'s reason: it names no verb', '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', ''].join('\n');
const returned = () => { const held = ruled([UNCOVERED]); held.pullRequests[0].comments.push({ body: RETURNED, createdAt: '2026-10-01T12:00:00Z' }); return held; };
const review = (repository, kinds = REVIEWED) => ({ stage: 'review', kinds, repository });

// Every reason code, by a case L2 answers it in, and the action that answer is. Each answer is L2's
// own: `decide` reads the case from the forge, or, where no forge read of this world reaches it, is
// handed the answer L2's function gives. Its third is the reason: whole where v0 words it, and
// where v0 gives none, the facts it must name. Its last is what the result holds beside the action and the code.
const READY = { number: CARD, title: 'Add a verb', body: PASSING, labels: ['type:change'] };
/** Checks what `decide` recorded as its reason: v0's text whole, or, where `reason` lists facts, that it names each. */
const explains = (said, reason, what) => {
  if (typeof reason === 'string') return assert.equal(said, reason, what);
  assert.ok(said.length > 0, `${what}: it says why`);
  for (const fact of reason) assert.ok(said.includes(fact), `${what}: ${said} names ${fact}`);
};
/** What `decide` answers beside a dispatch it decides: the world's heartbeat values, read for it, and the longest time L1 may run it, `timeout`. */
const decided = (timeout) => ({ heartbeatTimeout: HEARTBEAT.timeout, heartbeatInterval: HEARTBEAT.interval, timeout });
/** What `decide` answers beside an attempt's dispatch or continuation, the first of a run with no workspace yet made: its round, and the role and step where it names them. */
const attempting = (fields = {}) => ({ round: 1, prepare: true, ...fields });
/** What `decide` answers beside a judge answer naming the reviewer alone, with no step: the round and the judge. */
const panel = { round: 1, judges: [{ role: 'reviewer', steps: [] }] };

const ANSWERED = [
  ['status-issue', 'ignore', [], { labels: ['rigger:status'] }],
  ['escalated', 'ignore', ['rigger:escalated'], { labels: ['type:change', 'rigger:escalated'] }],
  ['hand-label', 'refuse', 'it carries the hand label `by-hand`, which marks work a person does', { labels: ['type:change', 'by-hand'], handLabels: ['by-hand'] }],
  ['answer-unread', 'refuse', 'the read of the owner\'s answer failed', { answer: nextAction({ ...READY, answered: { failed: 'the read of the owner\'s answer failed' } }, STEPS) }],
  ['no-kind', 'ignore', [], { labels: [] }],
  ['several-kinds', 'refuse', 'selected by more than one kind: change, other', { kinds: { ...REVIEWED, other: REVIEWED.change } }],
  ['role-conflict', 'refuse', 'carries labels selecting different tiers for its maker role `engineer`: work:low (low), work:high (high)', { answer: nextAction({ ...READY, labels: ['type:change', 'work:low', 'work:high'] }, STEPS, undefined, { roles: { engineer: { labels: { 'work:low': 'low', 'work:high': 'high' } } } }) }],
  ['acceptance-form', 'refuse', 'missing acceptance: no plain `- ` bullet under a heading that is exactly `Acceptance`', { body: 'no acceptance' }],
  ['line-held', 'escalate', 'the forge holds its line of work, rigger-12, so its work would not start from the beginning', { repository: { branches: ['rigger-12'] } }, { category: 'ambiguous' }],
  ['line-merged', 'move', 'the forge holds pull request #21, merged from its line of work rigger-12', review(pushed(HEAD, { merged: true })), { to: 'done' }],
  ['several-pull-requests', 'escalate', 'the forge holds more than one open pull request from its line of work rigger-12: #21, #22', review({ ...pushed(HEAD), pullRequests: [...pushed(HEAD).pullRequests, { number: 22, head: 'rigger-12', sha: HEAD }] }), { category: 'ambiguous' }],
  ['no-pull-request', 'escalate', 'the forge holds no pull request from its line of work rigger-12, open or merged', { stage: 'owner' }, { category: 'ambiguous' }],
  ['work-owed', 'dispatch', ['change'], {}, attempting()],
  ['work-owed', 'remove', ['change'], review({ pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, closed: true }] }), { following: 'dispatch', ...attempting() }],
  ['maker-ended', 'settled', ['1'], { stage: 'coding', handed: { maker: { status: 'fulfilled', value: { exit: 0 } } } }],
  ['attempt-again', 'again', ['environment', 'install', 'second cause'], { ...HELD, handed: PREPARED }],
  ['attempts-alike', 'hold', ['environment', 'install', 'first cause', 'second cause'], HELD],
  ['attempts-spent', 'stop', ['environment', 'install', '7', 'second cause'], { ...HELD, handed: { ...HELD.handed, firstFailure: { class: 'environment', step: 'install', exit: 7 } } }],
  ['attempt-refused', 'escalate', 'it was refused', { handed: { ...PREPARED, outcomes: [], workspace: refused('WORKSPACE_REFUSED') } }, { category: 'ambiguous' }],
  ['judges-owed', 'judge', ['reviewer'], review(pushed(HEAD)), { ...decided(14_400_000), ...panel }],
  ['judges-settled', 'ignore', [], { answer: judgeAnswer(READY, STEPS) }],
  ['judge-ended', 'ignore', ['reviewer', 'it was refused'], { ...review(pushed(HEAD)), handed: { judgeSettled: { judge: JUDGE, comments: refused() } } }],
  ['judge-failed-twice', 'escalate', `Judge reviewer failed twice at head ${HEAD}, acceptance ${DIGEST}: dispatches d-1 and ${DISPATCH}.`, { ...review(pushed(HEAD)), handed: { judgeSettled: { judge: JUDGE, comments: { status: 'fulfilled', value: [] }, outcome: { status: 'fulfilled', value: { exit: 1 }, dispatch: DISPATCH }, record: { status: 'fulfilled', value: [{ event: 'judge.failed', role: 'reviewer', head: HEAD, digest: JUDGE.facts.revision, dispatch: 'd-1' }] } } } }, { category: 'ambiguous', pull: 21, head: HEAD }],
  ['judge-refused', 'escalate', 'reviewer: it was refused', { ...review(pushed(HEAD)), handed: { directories: { reviewer: refused('WORKSPACE_REFUSED') } } }, { category: 'ambiguous', pull: 21, head: HEAD }],
  ['panel-ended', 'ignore', [], { ...review(pushed(HEAD)), handed: { judged: { reviewer: { decision: { action: 'ignore' } } } } }],
  ['prompt-too-long', 'escalate', 'Judge reviewer\'s prompt still exceeds its provider\'s limit of 1048576 UTF-8 bytes with changed paths in place of changed lines.', { ...review(pushed(HEAD), { change: { ...REVIEWED.change, judges: [{ role: 'reviewer', provider: { claude: 'codex' } }] } }), body: LONG, handed: { judgeDispatch: { id: DISPATCH, judge: { ...JUDGE, provider: 'codex', instruction: LONG, evidence: '' } } } }, { category: 'ambiguous', pull: 21, head: HEAD }],
  ['diff-refused', 'ignore', unserved(HEAD), review(pushed(HEAD, UNSERVED))],
  ['critical', 'escalate', 'reviewer (critical): keep the files; unmet item 1: The verb prints its help.', review(ruled([{ verdict: 'critical', items: ['unmet'], toSound: 'keep the files' }])), { category: 'critical', pull: 21, head: HEAD }],
  ['coverage-insufficient', 'return', RETURNED, review(ruled([UNCOVERED])), { pull: 21 }],
  ['coverage-returned', 'ignore', `pull request #21 already holds the comment returning the acceptance for reviewer's marker at head ${HEAD}, acceptance digest ${DIGEST}`, { ...review(returned()), issueComments: [{ body: ISSUE_RETURNED, createdAt: '2026-10-01T12:00:00Z' }] }],
  ['needs-revision', 'continue', 'reviewer (needs revision): print it; unmet item 1: The verb prints its help.', continuing(), { pull: 21, head: HEAD, ...attempting() }],
  ['rounds-spent', 'escalate', '1 of 1 rounds spent.\nreviewer (needs revision): print it; unmet item 1: The verb prints its help.', { ...continuing(), kinds: { change: { ...REVIEWED.change, rounds: 1 } } }, { category: 'ambiguous', pull: 21, head: HEAD }],
  ['agents-sound', 'move', [HEAD, 'reviewer'], review(ruled(SOUND)), { to: 'owner' }],
  ['agents-unsound', 'move', ['reviewer', 'owed'], { ...review(pushed(HEAD)), stage: 'owner' }, { to: 'review' }],
  ['owner-owed', 'ignore', `every agent judge is sound, and the owner has written no marker at head ${HEAD}, acceptance digest ${DIGEST}`, { ...review(ruled(SOUND)), stage: 'owner' }],
  ['conflicting', 'continue', ['#21', 'conflicting'], { ...review(ruled(SOUND, {}, 'CONFLICTING')), stage: 'coding' }, { pull: 21, head: HEAD, ...attempting() }],
  ['mergeability-unknown', 'ignore', 'the forge reads pull request #21\'s mergeability as unknown', { ...review(ruled(SOUND, {}, 'UNKNOWN')), stage: 'coding' }],
  ['rules-unavailable', 'refuse', 'pull request #21 is not merged, because the forge offers this repository no effective rules for its base branch, so the checks they require are unavailable evidence: readEffectiveRules on board 6 failed: reading effective rules for branch main in williacj/rigger, gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)', review({ ...ruled(SOUND), ruleFailures: { main: { message: 'Upgrade to GitHub Pro or make this repository public to enable this feature.', status: '403' } } }, REVIEWER_ALONE)],
  ['gate-admits', 'merge', ['#21', HEAD], review(ruled(SOUND), REVIEWER_ALONE), { pull: 21, head: HEAD }],
  ['gate-refuses', 'ignore', 'ci: absent', review({ ...ruled(SOUND), rules: { main: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'ci' }] } }] } }, REVIEWER_ALONE)],
];

test('each reason code the Service may store is one L2 answers, every action it may store is too, and `decide` stores and explains each', async () => {
  const seen = { actions: new Set(), codes: new Set() };
  for (const [code, action, reason, world, beside = {}] of ANSWERED) {
    const here = activitiesWorld(world);
    const { env, logged } = context();
    const answered = await env.run(here.acts.decide, { card: CARD }).catch((failure) => assert.fail(`${code}: ${failure}: ${logged.find(({ level }) => level === 'ERROR')?.message}`));
    assert.deepEqual(answered, { action, code, ...beside });
    explains(here.events().find(({ event }) => event === 'decide.answered').reason, reason, code);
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
  for (const [what, world, result, reason] of [
    ['a ready card', {}, { action: 'dispatch', code: 'work-owed', ...attempting() }, ['change']],
    ['an attempt whose first step is due', stepping(0), { action: 'dispatch', code: 'work-owed', ...decided(1_800_000), ...attempting({ step: 'install', role: 'engineer' }) }, ['install']],
    ['an attempt whose second step is due', stepping(1), { action: 'dispatch', code: 'work-owed', ...decided(1_800_000), ...attempting({ step: 'build', role: 'engineer' }) }, ['build']],
    ['an attempt whose steps have run', stepping(2), { action: 'dispatch', code: 'work-owed', ...decided(14_400_000), ...attempting({ role: 'engineer' }) }, ['engineer']],
    ['a refusal naming forge text', { answer: coded('line-held', { action: 'refuse', card: CARD, reason: MARKER }) }, { action: 'refuse', code: 'line-held' }, MARKER],
    ['an escalation', { answer: coded('critical', { action: 'escalate', category: 'critical', class: 'card-local', raiser: 'loop', reason: MARKER, pull: 21, head: HEAD, destination: 'owner', line: MARKER }) }, { action: 'escalate', code: 'critical', category: 'critical', pull: 21, head: HEAD }, MARKER],
    ['a removal', { stage: 'review', repository: { pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, closed: true }] } }, { action: 'remove', code: 'work-owed', following: 'dispatch', ...attempting() }, ['change']],
    ['a continuation', continuing(), { action: 'continue', code: 'needs-revision', pull: 21, head: HEAD, ...attempting() }, 'reviewer (needs revision): print it; unmet item 1: The verb prints its help.'],
    ['a move', { stage: 'review', repository: { pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, merged: true }] } }, { action: 'move', code: 'line-merged', to: 'done' }, 'the forge holds pull request #21, merged from its line of work rigger-12'],
    ['a card owed its judges', reviewed(), { action: 'judge', code: 'judges-owed', ...decided(14_400_000), ...panel }, ['reviewer']],
    ['a diff the forge refuses', reviewed(UNSERVED), { action: 'ignore', code: 'diff-refused' }, unserved(HEAD)],
    ['a judge whose verdict could not be read', { ...reviewed(), handed: { judgeSettled: { judge: { role: 'reviewer' }, comments: { status: 'rejected', reason: new Error(MARKER) } } } }, { action: 'ignore', code: 'judge-ended' }, ['reviewer', MARKER]],
    ['a panel that ended with a judge not dispatched', { ...reviewed(), handed: { judged: { reviewer: { decision: { action: 'ignore', withheld: ['reviewer'] } } } } }, { action: 'ignore', code: 'panel-ended' }, ['reviewer']],
    ['a first failed attempt', { ...HELD, handed: PREPARED }, { action: 'again', code: 'attempt-again' }, ['environment', 'install', 'second cause']],
    ['a second failed the same way', HELD, { action: 'hold', code: 'attempts-alike' }, ['environment', 'install', 'first cause', 'second cause']],
    ['a second failed another way', { ...HELD, handed: { ...HELD.handed, firstFailure: { class: 'environment', step: 'install', exit: 7 } } }, { action: 'stop', code: 'attempts-spent' }, ['environment', 'install', '7', 'second cause']],
    ['a maker that ended', { stage: 'coding', handed: { maker: { status: 'fulfilled', value: { exit: 0 } } } }, { action: 'settled', code: 'maker-ended' }, ['1']],
  ]) {
    const here = activitiesWorld(world);
    const { env, logged } = context();
    const answered = await env.run(here.acts.decide, { card: CARD }).catch((failure) => assert.fail(`${what}: ${failure}: ${logged.find(({ level }) => level === 'ERROR')?.message}`));
    assert.deepEqual(answered, result, what);
    assert.ok(CODES.includes(answered.code), `${what}: a code of the closed set`);
    const events = here.events().filter(({ event }) => event === 'decide.answered');
    assert.equal(events.length, 1, `${what}: one event`);
    assert.equal(events[0].layer, 'L3');
    assert.equal(events[0].card, CARD);
    assert.equal(events[0].code, answered.code, what);
    explains(events[0].reason, reason, what);
  }
  // One card decided twice into one record: each decision is there, with its own code and reason.
  const here = activitiesWorld();
  const { env } = context();
  assert.equal((await env.run(here.acts.decide, { card: CARD })).code, 'work-owed');
  here.alter((repository) => { repository.branches = ['rigger-12']; });
  assert.equal((await env.run(here.acts.decide, { card: CARD })).code, 'line-held');
  const recorded = here.events().filter(({ event }) => event === 'decide.answered');
  assert.deepEqual(recorded.map(({ card, code }) => [card, code]), [[CARD, 'work-owed'], [CARD, 'line-held']]);
  explains(recorded[0].reason, ['change'], 'the first decision');
  explains(recorded[1].reason, 'the forge holds its line of work, rigger-12, so its work would not start from the beginning', 'the second decision');
});

// The break: a stop for the line of work deleted, or one for a branch refused, stored with the wrong
// `lineStop`, so the engine counts a stop it should set aside at once, or sets aside a card it should
// claim again (the architect's ruling on #2083). The workspace rejections are L1's codes as
// `src/execution/workspace.mjs` exports them; each is an out-of-line failure, so its first attempt stops.
// proves R-FAIL-8
test('`decide`\'s stop for a workspace refused because its line of work moved or was deleted names that code as `lineStop`, and a stop for a branch refused names none', async () => {
  for (const [code, lineStop] of [[LINE_MOVED, 'LINE_MOVED'], [LINE_DELETED, 'LINE_DELETED'], [BRANCH_REFUSED, undefined]]) {
    const here = activitiesWorld({ handed: { ...PREPARED, outcomes: [], workspace: refused(code) } });
    const { env } = context();
    const answered = await env.run(here.acts.decide, { card: CARD });
    assert.deepEqual(answered, { action: 'stop', code: 'attempts-spent', ...(lineStop === undefined ? {} : { lineStop }) }, code);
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

test('a column change makes a claim\'s move for a dispatch, a judge or a continuation alone, and for any other answer fails and writes nothing', async () => {
  // v0's loop moves a claimed card for these three and for a `move`, which names its own column.
  const made = new Set();
  for (const [code, action, , world] of ANSWERED) {
    const here = activitiesWorld(world);
    const { env } = context();
    const { following } = await env.run(here.acts.decide, { card: CARD });
    if (['dispatch', 'judge', 'continue', 'move'].includes(following ?? action)) continue;
    made.add(action);
    const { stored } = await left(env, here.acts.changeColumn, { card: CARD });
    assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed, code);
    assert.deepEqual(here.writes(), [], code);
  }
  assert.deepEqual([...made].sort(), ['again', 'escalate', 'hold', 'ignore', 'merge', 'refuse', 'return', 'settled', 'stop'], 'every other action L2 answers');
});

/** A Review card L2 answers with a merge: its one judge ruled the work at `HEAD` sound, and no owner's verdict is owed. */
const MERGING = () => review(ruled(SOUND), REVIEWER_ALONE);

test('a merge\'s settle goes by the card its merge was answered for, wherever the board shows it since, moves it once, and leaves it where the mergeability was unknown', async () => {
  for (const since of ['Review', 'Done', 'Coding']) {
    const here = activitiesWorld(MERGING());
    const { env } = context();
    assert.equal((await env.run(here.acts.decide, { card: CARD })).action, 'merge');
    // The forge reads it as conflicting, so a settle that asked would move the card.
    here.alter((repository, { items }) => { repository.mergeable[21] = 'CONFLICTING'; items[0].column = since; });
    const settle = (input) => env.run(here.acts.settleMerge, { card: CARD, pull: 21, ...input });
    assert.deepEqual(await settle({ outcome: 'refused', unknown: true }), { outcome: 'kept' }, since);
    assert.deepEqual(here.moves(), [], since);
    assert.deepEqual(await settle({ outcome: 'merged' }), { outcome: 'moved', to: 'done' }, since);
    assert.deepEqual(await settle({ outcome: 'merged' }), { outcome: 'kept' }, `${since}: settled already`);
    assert.deepEqual(here.moves(), ['Done'], since);
    assert.deepEqual(here.events().filter(({ event }) => event === 'transition').map(({ from, to, cause }) => [from, to, cause]), [['review', 'done', 'merged']], `${since}: the one record of the merge`);
  }
  const here = activitiesWorld(review(pushed(HEAD)));
  const { env } = context();
  await env.run(here.acts.decide, { card: CARD });
  const { stored } = await left(env, here.acts.settleMerge, { card: CARD, pull: 21, outcome: 'merged' });
  assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.failed);
  assert.deepEqual(here.writes(), [], 'a card answered with no merge has none to settle');
});

test('a failure leaves under the type of what the engine acts on: a write the Service no longer awaits, a refused event of those `FAILURE_TYPES` names, or a maker\'s work that could not be read', async () => {
  const unrecorded = (fields = {}) => Object.assign(new Error('the sink refused 1 L0 event(s), so they went unrecorded'), { code: 'EVENT_REFUSED', unrecorded: [{ event: 'call.end', cause: new Error('ENOSPC') }], ...fields });
  const answering = (act) => async ({ side }) => { if (side !== 'read') throw act(); };
  const opened = { exit: 0, timedOut: false, stdout: JSON.stringify({ number: 31 }), stderr: '' };
  const failing = (text) => async ({ args }) => { if (args.join(' ').includes(text)) throw new Error('HTTP 502'); };
  const held = { ...HELD, notices: QUEUE };
  const followed = { repository: { issues: [statusIssue()] }, beside: [PLACED], notices: QUEUE };
  const branched = { repository: { branches: ['rigger-12'] } };
  const { ended, unrecorded: refusedEvent, unread, failed } = FAILURE_TYPES;
  for (const [what, name, world, broken, type, steps = []] of [
    ['a hold\'s notice whose run has closed', 'holdNotice', held, { standing: false }, ended],
    ['a status notice whose run has closed', 'statusNotice', followed, { standing: false }, ended],
    ['an escalation whose run has closed', 'escalate', branched, { standing: false }, ended],
    ['a hold\'s notice, an event of a write not made refused', 'holdNotice', held, { before: answering(() => unrecorded()) }, refusedEvent],
    ['a hold\'s notice, the end of the write it made refused', 'holdNotice', held, { before: answering(() => unrecorded({ result: opened })) }, refusedEvent],
    ['a status notice, an event refused', 'statusNotice', followed, { before: answering(() => unrecorded()) }, refusedEvent],
    ['a status notice, the event of its closer\'s removal refused', 'statusNotice', { notices: { follow: async () => ({ issue: 30, closed: true, unrecorded: [new Error('ENOSPC')] }) } }, {}, refusedEvent],
    ['a hold\'s notice the engine made out of reach of the forge, an event refused', 'holdNotice', { ...HELD, notices: { hold: async () => ({ failed: { step: 'open the status issue', cause: 'ENOSPC', made: {}, unrecorded: [{ event: 'call.end' }] } }) } }, {}, refusedEvent],
    ['a hold\'s notice that failed after its forge calls', 'holdNotice', { ...HELD, notices: { hold: async ({ answer, notice }) => { await QUEUE.hold({ answer, notice }); return { failed: { step: 'rename the closer', cause: 'ENOENT' } }; } } }, {}, failed],
    ['a decision, its record refused', 'decide', {}, { refused: 'decide.answered' }, refusedEvent],
    ['a decision on a failed attempt, the attempt\'s record refused', 'decide', { ...HELD, handed: PREPARED }, { refused: 'attempt.failed' }, refusedEvent],
    ['a claim\'s move, its transition refused', 'changeColumn', {}, { refused: 'transition' }, failed],
    ['an escalation, its record refused', 'escalate', branched, { refused: 'review.escalate' }, failed],
    ['a failed maker\'s settle, its branch unreadable', 'settleMaker', makerLeaving(1), { before: failing('refs/heads') }, unread, ['changeColumn']],
    ['a failed maker\'s settle, its branch unreadable and its pull request open', 'settleMaker', makerLeaving(1), { before: failing('refs/heads') }, failed, ['changeColumn', push]],
    // What the maker left is read as the settle runs, as the workers hand L1's read of its tip.
    ['a maker\'s settle, the event of L1\'s read of its tip refused', 'settleMaker', { maker: async () => { throw unrecorded(); } }, {}, refusedEvent, ['changeColumn']],
  ]) {
    let now = {};
    const here = activitiesWorld({ ...world, before: async (call) => now.before?.(call), refuses: (event) => event === now.refused, awaited: async () => now.standing ?? true });
    const { env } = context();
    for (const step of name === 'decide' ? [] : ['decide', ...steps]) await (typeof step === 'string' ? env.run(here.acts[step], { card: CARD }) : step(here));
    now = broken;
    const { stored } = await left(env, here.acts[name], { card: CARD, issue: 30 });
    assert.equal(stored.applicationFailureInfo.type, type, what);
  }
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
const FROM_SETTLE = (category, reason, ...evidence) => [`Rigger escalates card #12 to the owner (${category}).`, '', reason, '', ...evidence, ''].join('\n');
const NO_PULL = FROM_SETTLE('ambiguous', 'card #12\'s maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-12', 'Line of work: rigger-12', `Workspace: /work/rigger-12, its line of work at ${TIP}`);
const NOTED = FROM_SETTLE('recorded-decision', 'the item names no verb', 'Acceptance item: 1', 'Line of work: rigger-12');
const TO_ROLE = ['Rigger sends this card\'s ambiguous escalation to a role.', '', 'Role: pm', 'Category: ambiguous', 'Acceptance item: 1', 'the item names no verb', ''].join('\n');

// Each row is one of the card's table "What each Writes activity does", in its order: the activity,
// the world L2 answers in, and what is expected: `on`, the code of L2's answer where the case is one,
// which is L2's own and never stated; `steps`, the activities run before it and what changed between;
// `input`, beside the card; what it answers; and every effect it has. Where a case leaves the board
// alone, as doing nothing would, `asks` is what the activity must have asked the forge to know it.
// Where it keeps an escalation, `escalates` is the comment `escalate` then posts of it, whole.
const EFFECTS = [
  ['changeColumn', 'a Ready card\'s dispatch', {}, { on: 'work-owed', answers: { outcome: 'moved', to: 'coding' }, moves: [[12, 'Coding']] }],
  ['changeColumn', 'a Review card\'s move to Owner', { stage: 'review', repository: pushed(HEAD) }, { on: 'agents-sound', answers: { outcome: 'moved', to: 'owner' }, moves: [[12, 'Owner']] }],
  ['changeColumn', 'a Review card\'s judges', { stage: 'review', kinds: REVIEWED, repository: pushed(HEAD) }, { on: 'judges-owed', answers: { outcome: 'kept' } }],
  ['statusNotice', 'a hold whose status issue is open, labelled, names the hold and is off Owner', { repository: { issues: [statusIssue()] }, beside: [PLACED] }, { input: { issue: 30 }, answers: { outcome: 'placed', issue: 30 }, moves: [[30, 'Owner']] }],
  ['statusNotice', 'a hold whose status issue was closed while labelled', { repository: { issues: [statusIssue({ events: [{ kind: 'closed' }] })], issueStates: { 30: 'closed' } }, beside: [PLACED] }, { input: { issue: 30 }, answers: { outcome: 'closed', issue: 30 } }],
  ['statusNotice', 'a hold whose status issue lost its label', { repository: { issues: [statusIssue({ opened: [STATUS], labels: [], events: [{ kind: 'unlabeled', label: STATUS }] })] }, beside: [PLACED] }, { input: { issue: 30 }, answers: { outcome: 'placed', issue: 31 }, opened: OPENED(['Rigger closed admission: card #12 was held after two failures the same way', '', '- Run: r-1', '', 'Hold: `abc123`', ''].join('\n')), moves: [[31, 'Owner']] }],
  ['holdNotice', 'L2\'s hold, with no open status issue', { ...HELD, repository: { issues: [{ number: 30 }] } }, { on: 'attempts-alike', answers: { outcome: 'placed', issue: 31 }, opened: OPENED(HOLD_BODY), moves: [[31, 'Owner']] }],
  ['holdNotice', 'L2\'s hold, with a status issue open', { ...HELD, repository: { issues: [statusIssue({ body: 'Hold: `earlier`\n' })] }, beside: [{ ...PLACED, column: 'Owner' }] }, { on: 'attempts-alike', answers: { outcome: 'placed', issue: 30 }, comments: [[30, HOLD_COMMENT]] }],
  ['holdNotice', 'L2\'s hold, where the forge refuses the new issue', { ...HELD, before: async ({ args }) => { if (args.includes('POST') && args[1].endsWith('/issues')) throw new Error('HTTP 403'); } }, { on: 'attempts-alike', fails: FAILURE_TYPES.failed, events: [['notice.failed', { hold: 'abc123', step: 'open the status issue', cause: 'openIssue on repository #williacj/rigger failed: HTTP 403' }]] }],
  ['escalate', 'an escalation to the owner', { repository: { branches: ['rigger-12'] } }, { on: 'line-held', answers: { outcome: 'moved', to: 'owner' }, comments: [[12, TO_OWNER]], moves: [[12, 'Owner']], labels: [[12, 'rigger:escalated']] }],
  ['escalate', 'an escalation to a role', { escalate: { ambiguous: 'pm' }, ...makerLeaving(0) }, { on: 'work-owed', steps: ['changeColumn', note('ambiguous'), 'settleMaker'], answers: { outcome: 'routed', role: 'pm', round: 1, heartbeatTimeout: HEARTBEAT.timeout, heartbeatInterval: HEARTBEAT.interval, timeout: 14_400_000 }, comments: [[12, TO_ROLE]] }],
  ['settleMaker', 'exit 0, with one open pull request at the maker\'s head', makerLeaving(0), { on: 'work-owed', steps: ['changeColumn', push], answers: { outcome: 'review', pull: 21, head: TIP }, moves: [[12, 'Review']] }],
  ['settleMaker', 'a fresh maker\'s exit 0, with no open pull request', makerLeaving(0), { on: 'work-owed', steps: ['changeColumn'], answers: { outcome: 'escalate', category: 'ambiguous' }, escalates: NO_PULL }],
  ['settleMaker', 'the maker\'s valid escalation note', makerLeaving(0), { on: 'work-owed', steps: ['changeColumn', note('recorded-decision')], answers: { outcome: 'escalate', category: 'recorded-decision' }, escalates: NOTED }],
  ['settleMaker', 'a continuing maker\'s exit 0, with the head stale at the last re-read', { ...continuing(), ...waited(), ...makerLeaving(0) }, { on: 'needs-revision', steps: ['changeColumn'], answers: { outcome: 'withheld' }, events: [['review.withheld', { reason: STALE, forgeHead: HEAD, reads: 13, elapsedMs: 60_000 }]] }],
  ['settleMaker', 'a fresh maker\'s non-zero exit, with no branch and no open or merged pull request', makerLeaving(1), { on: 'work-owed', steps: ['changeColumn'], answers: { outcome: 'set-aside' } }],
  ['settleMaker', 'a fresh maker\'s non-zero exit, with its branch on the forge', makerLeaving(1), { on: 'work-owed', asks: 'refs/heads/', steps: ['changeColumn', (here) => here.alter((repository) => { repository.branches = ['rigger-12']; })], answers: { outcome: 'left' } }],
  ['settleMerge', 'a merge the forge made', MERGING(), { on: 'gate-admits', input: { pull: 21, outcome: 'merged' }, answers: { outcome: 'moved', to: 'done' }, moves: [[12, 'Done']] }],
  ['settleMerge', 'a refused merge, with the pull request read as conflicting', MERGING(), { on: 'gate-admits', steps: [(here) => here.alter((repository) => { repository.mergeable[21] = 'CONFLICTING'; })], input: { pull: 21, outcome: 'refused' }, answers: { outcome: 'moved', to: 'coding' }, moves: [[12, 'Coding']] }],
  ['settleMerge', 'a refused merge, with the pull request read as mergeable', MERGING(), { on: 'gate-admits', asks: 'mergeable', input: { pull: 21, outcome: 'refused' }, answers: { outcome: 'kept' } }],
];

// proves R-SCHED-20, R-SCHED-25, R-WORK-18, R-ESCALATE-8, R-ESCALATE-23
test('each Writes activity has the effect its row of the card\'s table gives, and no other, where L2 answers the row\'s case', async () => {
  for (const [name, what, world, { on, asks, escalates, steps = [], input = {}, answers, fails, events = [], moves = [], opened = [], comments = [], labels = [] }] of EFFECTS) {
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
    if (escalates !== undefined) {
      const settled = here.held();
      assert.deepEqual(await env.run(here.acts.escalate, { card: CARD }), { outcome: 'moved', to: 'owner' }, `${name}: ${what}: its escalation`);
      assert.deepEqual(effects(here, settled), { moves: [[12, 'Owner']], opened: [], comments: [[12, escalates]], labels: [[12, 'rigger:escalated']] }, `${name}: ${what}: its escalation`);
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
  const before = here.held();
  const { issue } = await env.run(here.acts.holdNotice, { card: CARD });
  const { opened: [{ title, body, labels }, ...others], moves } = effects(here, before);
  assert.equal(title, 'Rigger closed admission');
  assert.deepEqual(labels, ['rigger:status'], 'the label by which L2 finds it again');
  assert.deepEqual(moves, [[issue, 'Owner']], 'it stands in Owner');
  assert.deepEqual(others, [], 'it is the one issue opened');
  assert.deepEqual(body.split('\n').filter((line) => /^- (Card|Attempt)/.test(line)), ['- Card: #12', '- Attempt 1: environment, step `install`', '- Attempt 2: environment, step `install`']);
});

/** The longest L0's own read bounds let it take from a command's timeout to its kill, every timer firing on time: three reads of 5 seconds each and a pause of 50 ms, from the deadlines in `contain`. */
const OVERRUN = 15_050;

test('the time a forge write is given, with the longest L0\'s read bounds let it take to kill the command, ends before the Service\'s deadline where the attempt started before the activity\'s code ran, or this host\'s clock is behind, whether or not the Service answers the check before the write', async () => {
  // Every timer here fires on time. Where one fires late, a write can pass the deadline.
  const LIMIT = 60_000;
  // `late` is how long the code ran after the Service started the attempt, which it scheduled half
  // a second earlier, and `behind` how far this host's clock is behind the Service's. One is 0.
  for (const [late, behind] of [[3_000, 0], [20_000, 0], [43_500, 0], [70_000, 0], [0, 10_000]]) for (const standing of [true, undefined]) for (const name of ['changeColumn', 'escalate']) {
    let service = NOW;
    const here = activitiesWorld({
      repository: name === 'escalate' ? { branches: ['rigger-12'] } : {}, now: () => service - behind,
      // The check before a write takes time too: 4 seconds to answer, or the 5 it is waited for.
      awaited: async () => { service += standing === undefined ? 5_000 : 4_000; return standing; },
      // A write takes all the time it is given, and then the longest L0's read bounds let it take to kill it.
      before: async (call) => { if (call.side !== 'read') { call.from = service; service += call.timeout + OVERRUN; call.until = service; } },
    });
    await context().env.run(here.acts.decide, { card: CARD });
    const deadline = NOW - late + LIMIT;
    const { env } = context({ startToCloseTimeoutMs: LIMIT, currentAttemptScheduledTimestampMs: NOW - late - 500 });
    const type = await env.run(here.acts[name], { card: CARD }).then(() => undefined, (failure) => failure.type);
    const what = `${name}, its code ${late} ms late and its clock ${behind} ms behind, the check answering ${standing}`;
    const timely = late < 43_000;
    assert.equal(here.writes().length, timely ? 1 : 0, `${what}: a write is made while its time and L0's bounds fit`);
    for (const { from, until } of here.writes()) assert.ok(from < deadline && until < deadline, `${what}: a write ran from ${from - deadline} to ${until - deadline} ms after the deadline`);
    // A card's one move is whole; an escalation's next write is due when its time is up.
    assert.equal(type, timely && name === 'changeColumn' ? undefined : FAILURE_TYPES.ended, what);
  }
});

test('L0 kills a command within the time an activity keeps for it, however late the reads before the kill answer, where its timers fire on time', { timeout: 60_000 }, async (t) => {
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
    const { env } = context({ startToCloseTimeoutMs: 60_000, currentAttemptScheduledTimestampMs: clock });
    return { here, act: () => env.run(here.acts.changeColumn, { card: CARD }) };
  };
  const asked = [];
  const ended = await answered({ awaited: async (activity) => { asked.push(activity); return false; } });
  await assert.rejects(ended.act(), { type: FAILURE_TYPES.ended });
  assert.deepEqual(ended.here.writes(), [], 'the Service ended it');
  assert.deepEqual(asked, [{ workflowId: 'test', runId: '00000000-0000-0000-0000-000000000000', activityId: 'test' }], 'the Service is asked of this activity');
  // Two reads come before the write, so at 22 seconds each its time is up as the write is due.
  for (const standing of [true, undefined]) {
    const late = await answered({ awaited: async () => standing }, 22_000);
    await assert.rejects(late.act(), { type: FAILURE_TYPES.ended });
    assert.deepEqual(late.here.writes(), [], 'its time is up');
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
    if (withheld !== undefined) assert.equal(withheld.reason, STALE);
  }
});

// Every answer is L2's own: read from the forge, or, where this world's forge does not reach it, as
// `nextAction` gives it for the card the row states.
const STEPPED = { change: { ...REVIEWED.change, provisioning: ['install'] } };
const INSTALL = { provisioning: { install: { run: 'npm ci', required: true } } };
const RAN = [{ status: 'fulfilled', value: { exit: 0 } }];
/** The continuing answer L2 gives `continuing()`, as L3 hands it back to L2 within that attempt. */
const CONTINUED = () => ({ action: 'continue', pull: 21, head: HEAD, markers: [{ comment: continuing().repository.pullRequests[0].comments[0], role: 'reviewer', verdict: 'needs revision', unmet: [{ item: 1, text: 'The verb prints its help.' }], toSound: 'print it' }] });
/** L2's dispatch for a card whose owner answered it, continuing from `from` where its line of work is still there to. */
const ANSWERING = (from, outcomes) => nextAction({ ...READY, answered: { escalations: [{ ordinal: 1 }], ...(from === undefined ? {} : { head: from, from }) } }, STEPPED, undefined, { ...INSTALL, outcomes });
const UNCHANGED = FROM_SETTLE('ambiguous', `card #12's continuing maker exited 0 at head ${HEAD}, the head it was given, so it answered nothing.\nreviewer (needs revision): print it; unmet item 1: The verb prints its help.`, 'Pull request: #21', `Head: ${HEAD}`);

// proves R-WORK-58
test('the maker\'s settle goes by the attempt the maker ran for, whatever L2 answers later in that attempt, and by no other attempt or run', async () => {
  const hand = (fields) => ({ handed }) => { Object.assign(handed, { maker: undefined, ...fields }); return 'decide'; };
  const says = (answer) => ({ said }) => { said.push(answer); return 'decide'; };
  const step = hand({ continuing: CONTINUED(), outcomes: [] });
  const maker = hand({ continuing: CONTINUED(), outcomes: RAN });
  const begun = [hand({}), 'changeColumn', step, maker];
  const leaves = (outcome) => ({ left }) => { left.outcome = outcome; return 'settleMaker'; };
  const unstarted = refused('NOT_STARTED');
  const exits = { status: 'fulfilled', value: { exit: 0 } };
  const opened = ({ here }) => here.alter((repository) => Object.assign(repository, pushed(HEAD)));
  const stale = { answers: { outcome: 'withheld' }, withheld: STALE };
  const fresh = { answers: { outcome: 'review', pull: 21, head: HEAD } };
  for (const [what, world, steps, { answers, withheld, escalates }] of [
    ['a continuing attempt, then its step and its maker', continuing(), begun, stale],
    ['a continuing attempt whose maker left the head it was given', { ...continuing(), tip: HEAD }, begun, { answers: { outcome: 'escalate', category: 'ambiguous' }, escalates: UNCHANGED }],
    ['a continuing attempt made again after its maker did not start', continuing(), [...begun, leaves(unstarted), hand({ continuing: CONTINUED(), outcomes: RAN, maker: unstarted }), step, maker], stale],
    ['an answered card continuing from its line of work, its later answer not saying so', { stated: true }, [says(ANSWERING(HEAD, [])), 'changeColumn', says(ANSWERING(undefined, RAN)), opened], stale],
    ['a fresh attempt, then its step and its maker', {}, [hand({ outcomes: [] }), 'changeColumn', hand({ outcomes: RAN }), opened], fresh],
    ['a fresh attempt whose later answer names the line it has pushed', { stated: true }, [says(ANSWERING(undefined, [])), 'changeColumn', says(ANSWERING(HEAD, RAN)), opened], fresh],
    ['a maker whose card\'s acceptance was emptied after its attempt began, its note judged by the card it was given', { stated: true }, [says(ANSWERING(undefined, [])), 'changeColumn', ({ here }) => here.alter((_, { items }) => { items[0].body = ''; }), says(ANSWERING(undefined, RAN)), ({ here }) => note('recorded-decision')(here)], { answers: { outcome: 'escalate', category: 'recorded-decision' }, escalates: NOTED }],
    ['a fresh attempt in a run after a continuing one\'s', { stated: true }, [says(coded('needs-revision', CONTINUED(), 'reviewer (needs revision): print it')), 'another run', says(ANSWERING(undefined, RAN)), opened], fresh],
    ['a fresh attempt after a continuing one ended in the same run', { stated: true }, [says(coded('needs-revision', CONTINUED(), 'reviewer (needs revision): print it')), 'changeColumn', leaves(exits), says(ANSWERING(undefined, RAN)), opened], fresh],
  ]) {
    const { stated, tip = TIP, ...rest } = world;
    const [handed, said, leftBy] = [{ ...INSTALL }, [], { outcome: exits }];
    const here = activitiesWorld({
      ...waited(), ...rest, kinds: STEPPED, handed,
      maker: () => ({ ...makerLeaving(0).maker(), tip, outcome: leftBy.outcome }),
      ...(stated ? { facts: async () => () => said.at(-1) } : {}),
    });
    let { env } = context();
    for (const each of steps) {
      if (each === 'another run') { ({ env } = context({ workflowExecution: { workflowId: 'test', runId: 'another-run' } })); continue; }
      const name = typeof each === 'string' ? each : each({ handed, said, left: leftBy, here });
      if (name !== undefined) await env.run(here.acts[name], { card: CARD });
    }
    leftBy.outcome = exits;
    const seen = here.events().length;
    const moved = here.moves().length;
    assert.deepEqual(await env.run(here.acts.settleMaker, { card: CARD }), answers, what);
    assert.deepEqual(here.moves().slice(moved), answers.outcome === 'review' ? ['Review'] : [], what);
    assert.equal(here.events().slice(seen).find(({ event }) => event === 'review.withheld')?.reason, withheld, what);
    if (escalates !== undefined) {
      const before = here.held();
      await env.run(here.acts.escalate, { card: CARD });
      assert.deepEqual(effects(here, before).comments, [[12, escalates]], what);
    }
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
  const requests = [];
  const asked = (answer) => activityAwaited({
    withDeadline: (deadline, call) => { deadlines.push(deadline); return call(); },
    workflowService: { describeWorkflowExecution: async (request) => { requests.push(request); return answer(); } },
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
  for (const request of requests) assert.deepEqual(request, { namespace: 'n', execution: { workflowId: 'w', runId: 'r' } }, 'the Service is asked of this run');
  assert.deepEqual([...new Set(deadlines)], [1_005_000], 'each read ends 5 seconds on by the clock it was handed');
});

test('an activity that failed after the board took its move names that column\'s key in its failure, and one whose move was refused names none', async () => {
  const columns = { ready: 'Ready', coding: 'Coding' };
  for (const [what, thrown, to] of [
    ['a move the board took, its record refused', Object.assign(new Error(MARKER), { code: 'EVENT_REFUSED', column: 'Coding' }), 'coding'],
    ['a move the board refused', new Error(MARKER), undefined],
    ['a column outside the board\'s', Object.assign(new Error(MARKER), { column: MARKER }), undefined],
  ]) {
    const { env } = context();
    const { thrown: failure, stored } = await left(env, bounded('changeColumn', async () => { throw thrown; }, columns));
    assert.equal(tookMove(failure.message), to, `${what}: ${failure.message}`);
    assert.equal(stored.cause ?? undefined, undefined, `${what}: no cause`);
    assert.ok(!JSON.stringify(stored).includes('planted-marker'), `${what}: ${JSON.stringify(stored)}`);
  }
});

/** A Review card's panel of the reviewer and the architect, in that order, at `HEAD`. */
const PAIRED = review(pushed(HEAD), { change: { ...REVIEWED.change, judges: ['reviewer', 'architect'] } });

/**
 * Judge `role`'s identity as L2 answers it for `PAIRED`, derived by hand from `rigger.config.mjs`'s
 * roles, each on `claude` at tier `high`, and from the pull request and acceptance the card holds,
 * with no governing comment: the fields `judgeIdentity` in `src/workflow/judges.mjs` keys on.
 */
const pairedIdentity = (role) => `${CARD}:${judgeIdentity({ role, provider: 'claude', tier: 'high', facts: { pull: 21, head: HEAD, revision: DIGEST } })}`;

/** A no-clock run's memory, as `loop()` and both activity factories are handed it, holding `actions`. */
const memoryHolding = (actions) => ({ actions: new Set(actions), deferred: new Set(), barred: new Set() });

// The architect's ruling on #2083: where `decide` answers a judge panel, it passes L2's answer
// through `eligible` against the no-clock memory, so the panel holds only the unmatched judges, in
// L2's order, and an answer with none left is `ignore`.
test('handed a memory holding the reviewer\'s identity, `decide` answers L2\'s panel of the reviewer and the architect with the architect alone', async () => {
  const here = activitiesWorld({ ...PAIRED, memory: memoryHolding([pairedIdentity('reviewer')]) });
  const answered = await context().env.run(here.acts.decide, { card: CARD });
  assert.equal(answered.action, 'judge', JSON.stringify(answered));
  assert.deepEqual(answered.judges, [{ role: 'architect', steps: [] }]);
});

test('handed a memory holding every judge identity of L2\'s panel, `decide` answers `ignore`', async () => {
  const here = activitiesWorld({ ...PAIRED, memory: memoryHolding([pairedIdentity('reviewer'), pairedIdentity('architect')]) });
  const answered = await context().env.run(here.acts.decide, { card: CARD });
  assert.equal(answered.action, 'ignore', JSON.stringify(answered));
  assert.equal(answered.judges, undefined, 'and names no judge');
});

test('handed no memory, `decide` answers L2\'s panel of the reviewer and the architect whole, in L2\'s order', async () => {
  const here = activitiesWorld(PAIRED);
  const answered = await context().env.run(here.acts.decide, { card: CARD });
  assert.deepEqual(answered.judges, [{ role: 'reviewer', steps: [] }, { role: 'architect', steps: [] }]);
});

// No `// proves`: no registered requirement states how a failure tells the card workflow that its
// hold's closer was saved. The journal's mutation of the wrapper's mark shows the test discriminates.
test('a decision whose record the sink refuses leaves, once through Rigger\'s failure converter, carrying the hold-saved mark where it closed admission for a hold, and no mark where it held nothing', async () => {
  for (const [what, world, saved] of [['a hold decided', HELD, true], ['no hold decided', {}, false]]) {
    const here = activitiesWorld({ ...world, refuses: (event) => event === 'decide.answered' });
    const { thrown } = await left(context().env, here.acts.decide, { card: CARD });
    const stored = failureConverter.errorToFailure(thrown, defaultPayloadConverter);
    const read = failureConverter.failureToError(stored, defaultPayloadConverter);
    assert.equal(stored.applicationFailureInfo.type, FAILURE_TYPES.unrecorded, `${what}: the premise: the decision's record was refused`);
    assert.deepEqual(read.details, saved ? [MARKS.holdSaved] : [], `${what}: the failure's details after the converter`);
    assert.equal(holdSaved(read), saved, `${what}: the workflow's reading of the mark`);
  }
});

/** A judge's directory as L1's handle answers one made, as `test/dispatch-activities.test.mjs` gives it. */
const judgeDirectoryOf = (role) => ({ path: `/judges/rigger-12/${role}`, main: `/judges/rigger-12/${role}/main`, head: `/judges/rigger-12/${role}/head`, scratch: '/scratch/rigger-12', repository: '/repository' });

/** L1's output of a command that exited `exit`, with `fields` beside it, as `dispatch` in `src/execution/run.mjs` settles one. */
const exited = (exit, fields = {}) => ({ exit, stdout: Buffer.from(''), stderr: Buffer.from(''), ...fields });

/**
 * L1's handles for card #2109's cases, for `activitiesWorld`'s `dispatching`: judge `role`'s
 * directory made at each making but the one `refusedAt[role]` counts, which L1 refuses, worded as
 * `test/workers-process.mjs` words that refusal; each dispatch of judge `role` not started on its
 * first `missing[role]` tries, its command not found, as `test/dispatch-activities.test.mjs` has L0
 * reject one (`NOT_STARTED`, `src/substrate/process.mjs`), and otherwise exiting 0; a routed role's
 * directory made and its dispatch settling as `routed` answers; and each heartbeat's read reaching
 * the Service, with no timer of the host's.
 */
function onL1({ missing = {}, refusedAt = {}, routed = async () => exited(0) } = {}) {
  const made = {};
  const tried = {};
  return {
    judgeDirectory: async (card, role) => {
      made[role] = (made[role] ?? 0) + 1;
      if (made[role] === refusedAt[role]) throw Object.assign(new Error(`something L1 did not make is at /judges/rigger-12/${role}, so R-WORK-13 refuses to replace it`), { code: WORKSPACE_REFUSED, path: `/judges/rigger-12/${role}` });
      return judgeDirectoryOf(role);
    },
    escalationDirectory: async (card, role) => judgeDirectoryOf(role),
    role: async ({ answer, cwd }) => ({ command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout, provider: answer.provider, running: answer.role }),
    dispatch: async (handed) => {
      if (handed.running === undefined || !(handed.running in missing)) return routed(handed);
      tried[handed.running] = (tried[handed.running] ?? 0) + 1;
      if (tried[handed.running] <= missing[handed.running]) throw Object.assign(new Error(`the ${handed.running}'s command was not found`), { code: NOT_STARTED, startCause: { kind: 'command-missing', command: 'claude' } });
      return exited(0);
    },
    contact: async () => true,
    after: () => () => {},
  };
}

/** A link the file system refuses, as `node:fs` throws one. */
/** Each file system call the closes below refused, by its name, in order. */
const fsRefused = [];
const linkRefused = () => { fsRefused.push('link'); throw Object.assign(new Error('EIO: i/o error, link'), { code: 'EIO' }); };

/**
 * What became of a hold's close, by name, as the world's admission makes it: `admitting` and
 * `refuses`, for `activitiesWorld`. Its closer saved and its `admission.close` recorded; saved, its
 * record refused; not saved, the link refused and nothing found at its name; and not known to be
 * saved, the link refused and the read of its name refused too, as admission's `close` reads one
 * (`src/scheduling/admission.mjs`).
 */
const CLOSES = {
  recorded: { admitting: {} },
  unrecorded: { admitting: {}, refuses: (event) => event === 'admission.close' },
  unsaved: { admitting: { fs: { ...nodeFs, linkSync: linkRefused } } },
  unknown: { admitting: { fs: { ...nodeFs, linkSync: linkRefused, openSync: (path, flags, ...rest) => (flags === 'wx' ? nodeFs.openSync(path, flags, ...rest) : (() => { fsRefused.push('open'); throw Object.assign(new Error('EACCES: permission denied, open'), { code: 'EACCES' }); })()) } } },
};

/** Runs activity `name` of `here` for the card in `env`, with `input` beside it: `{ value }`, or `{ type }`, the type of the failure it left with. */
const ranIn = (env, here) => (name, input = {}) => env.run(here.dispatches[name] ?? here.acts[name], { card: CARD, ...input }).then((value) => ({ value }), (failure) => ({ type: failure.type }));

// No `// proves` on A1 and on X1 and X2: each proves what an activity answers the card workflow's
// choices, which the requirements reach through test/card-workflow-host.test.mjs. The journal's
// mutation receipts show each discriminates.
// The break, for card #2109's row A1: a judge's hold whose closer is saved and whose `admission.close`
// record the sink refuses fails the judge's try, so the panel stops its retries and loses the hold.
test('A1: a judge never started twice, whose hold L2 answers, is held where its closer is saved, telling where its admission.close record was refused and not failing, whether its dispatch or its settle concludes it, and as before where the closer is not saved or not known to be', async () => {
  const EXPECTED = {
    recorded: { value: { outcome: 'held' } },
    unrecorded: { value: { outcome: 'held', held: 'unrecorded' } },
    unsaved: { type: FAILURE_TYPES.failed },
    unknown: { type: FAILURE_TYPES.failed },
  };
  // What admission says of a close not saved, or not known to be, as `close` words each (`src/scheduling/admission.mjs`).
  // The file system calls refused for a close not saved, the link alone, or not known to be, the link and then the read of its name.
  const REFUSED = { unsaved: ['link'], unknown: ['link', 'open'] };
  for (const [close, world] of Object.entries(CLOSES)) {
    for (const concluding of ['dispatchRole', 'settleJudge']) {
      const here = activitiesWorld({ ...PAIRED, ...world, dispatching: onL1({ missing: { reviewer: 2 } }) });
      const { env } = context();
      const run = ranIn(env, here);
      const at = `the close ${close}, concluded by ${concluding}`;
      assert.equal((await run('decide')).value?.action, 'judge', `${at}: the premise: the panel answered`);
      await run('prepareWorkspace', { judge: 'reviewer' });
      assert.deepEqual(await run('dispatchRole', { judge: 'reviewer', interval: 1_000 }), { value: { outcome: 'again' } }, `${at}: the premise: the first try is tried once more`);
      await run('prepareWorkspace', { judge: 'reviewer' });
      // A settle the workflow runs once the Service ended the dispatch by a timeout runs beside it, as it concludes.
      const dispatching = run('dispatchRole', { judge: 'reviewer', interval: 1_000 });
      const answers = concluding === 'dispatchRole' ? [await dispatching] : await Promise.all([run('settleJudge', { judge: 'reviewer' }), dispatching]);
      for (const answer of answers) assert.deepEqual(answer, EXPECTED[close], at);
      if (REFUSED[close] !== undefined) {
        assert.deepEqual(fsRefused.splice(0), REFUSED[close], `${at}: the premise: the calls admission's close had refused`);
        assert.deepEqual(here.closers(), [], `${at}: the premise: no closer saved`);
      }
    }
  }
});

// The break, for card #2109's X1 and X2: admission is closed once for each hold the run answers, so
// a refused record or a later panel decision closes it a second time.
test('X1 and X2: across each order\'s activities, a judge never started twice held with its admission.close record refused and the other judge\'s directory refused on its retry, admission is closed once', async () => {
  for (const [order, retries] of [['X1: reviewer, architect', ['reviewer', 'architect']], ['X2: architect, reviewer', ['architect', 'reviewer']]]) {
    // The panel in the order its retries run in, as the card's kind names its judges.
    const panel = review(pushed(HEAD), { change: { ...REVIEWED.change, judges: retries } });
    const here = activitiesWorld({ ...panel, ...CLOSES.unrecorded, dispatching: onL1({ missing: { reviewer: 2, architect: 1 }, refusedAt: { architect: 2 } }) });
    const { env } = context();
    const run = ranIn(env, here);
    const answered = (await run('decide')).value;
    assert.equal(answered?.action, 'judge', `${order}: the premise: the panel answered`);
    assert.deepEqual(answered.judges.map((judge) => judge.role), retries, `${order}: the premise: the panel in that order`);
    for (const judge of retries) await run('prepareWorkspace', { judge });
    for (const judge of retries) assert.deepEqual(await run('dispatchRole', { judge, interval: 1_000 }), { value: { outcome: 'again' } }, `${order}: ${judge}'s first try tried once more`);
    for (const judge of retries) {
      const prepared = await run('prepareWorkspace', { judge });
      if (judge === 'architect') assert.deepEqual(prepared, { value: { outcome: 'escalate' } }, `${order}: the architect's retry, its directory refused, escalates`);
      else assert.deepEqual(await run('dispatchRole', { judge, interval: 1_000 }), { value: { outcome: 'held', held: 'unrecorded' } }, `${order}: the reviewer's retry held, its record refused`);
    }
    assert.equal((await run('decide')).value?.action, 'escalate', `${order}: the panel's decision escalates`);
    assert.equal(here.closers().length, 1, `${order}: admission closed once`);
  }
});

/** The engine's queue of L2's notice calls, as `QUEUE`, but giving each hold's notice the closer admission linked, as the engine does. */
const HANDED_CLOSER = { ...QUEUE, hold: ({ answer, closer, notice }) => driven(notice({ closer, others: [], hold: answer, admission: '/state/admission' })) };

/** The time the routed role's usage limit resets, as its provider's output gives it. */
const RESETS = '2026-12-15T15:00:00Z';

/** The forge reads a routed role's settle makes after its hold, as L2's `roleSettled` makes them, by what each asks for. */
const SETTLE_READS = { comments: /issue\(number: 12\) \{ comments/, pulls: /pullRequests\(headRefName: "rigger-12"/ };

/**
 * The world of card #12's maker escalating as ambiguous to the role `pm`, whose dispatch exits 1,
 * stopped at a usage limit unless `limited` is false, with the hold's close as `close` names it in
 * `CLOSES`; once `settling()` is called, the forge read `refused` names in `SETTLE_READS` fails as
 * the forge refusing it, worded `HTTP 502 refusing <name>`, or, with `unrecorded`, as a read whose
 * event the sink refused, worded `ENOSPC recording <name>`. Answers the world, its context, and the
 * runner, with the activities before the settle run.
 */
async function routedSettle({ limited = true, close = 'recorded', refused, unrecorded = false } = {}) {
  let settling = false;
  const here = activitiesWorld({
    escalate: { ambiguous: 'pm' }, ...makerLeaving(0), notices: HANDED_CLOSER, ...CLOSES[close],
    before: async ({ args }) => {
      if (!settling || refused === undefined || !SETTLE_READS[refused].test(args.join(' '))) return;
      throw unrecorded ? Object.assign(new Error(`ENOSPC recording ${refused}`), { code: 'EVENT_REFUSED' }) : new Error(`HTTP 502 refusing ${refused}`);
    },
    dispatching: onL1({ routed: async () => exited(1, limited ? { usageLimit: { provider: 'claude', resetsAt: RESETS } } : {}) }),
  });
  const { env, logged } = context();
  const run = ranIn(env, here);
  for (const [name, input] of [['decide'], ['changeColumn'], [note('ambiguous')], ['settleMaker'], ['escalate'], ['prepareWorkspace', { escalation: true }], ['dispatchRole', { escalation: true, interval: 1_000 }]]) {
    if (typeof name === 'function') name(here);
    else assert.ok('value' in await run(name, input), `the premise: ${name} answered`);
  }
  return { here, env, logged, settle: () => { settling = true; return env.run(here.acts.settleRole, { card: CARD }); } };
}

// The break, for card #2109's row A2 and #1802: a read the forge refuses in a routed role's settle loses
// the role's non-zero exit, or what became of its hold (`R-ESCALATE-25`); or a read whose event the sink
// refused does not stop the settle (`R-RECORD-9`).
test('A2: a routed role\'s settle after each hold escalates the role\'s exit, saying what became of the hold, where the forge refuses its comments read or its pull-request read and where it refuses neither, and fails as event-refused where the event sink refused either read\'s record', async () => {
  for (const hold of ['none', 'closed', 'unrecorded', 'unknown', 'unsaved']) {
    for (const [refused, unrecorded] of [['comments', false], ['pulls', false], [undefined, false], ['comments', true], ['pulls', true]]) {
      const close = { none: 'recorded', closed: 'recorded' }[hold] ?? hold;
      const { settle } = await routedSettle({ limited: hold !== 'none', close, refused, unrecorded });
      const settled = await settle().then((value) => ({ value }), (failure) => ({ type: failure.type }));
      assert.deepEqual(settled, unrecorded ? { type: FAILURE_TYPES.unrecorded } : { value: { outcome: 'escalate', ...(hold === 'none' ? {} : { held: hold }) } }, `the hold ${hold}, the read refused ${refused ?? 'none'}, ${unrecorded ? 'by the sink' : 'by the forge'}`);
    }
  }
});

// The break: the settle's failure names a log id whose entry holds the read's failure but not the hold's
// refused record, or the refused record but not the read, so the owner learns only one of them.
// proves R-RECORD-9
test('A2: where a routed role\'s hold\'s admission.close record was refused and the record of either read after it is refused too, the worker\'s log entry under the log id the settle\'s failure names holds admission.close and the message the read threw', async () => {
  for (const refused of ['comments', 'pulls']) {
    const { settle, logged } = await routedSettle({ close: 'unrecorded', refused, unrecorded: true });
    const failure = await settle().then(() => assert.fail(`${refused}: the settle answered`), (thrown) => thrown);
    const [id] = failure.message.match(/log-[0-9a-f-]+/) ?? [];
    assert.ok(id !== undefined, `${refused}: the failure names a log id: ${failure.message}`);
    const entries = logged.filter(({ message }) => message.includes(`(${id})`));
    assert.equal(entries.length, 1, `${refused}: one entry under ${id}`);
    assert.match(entries[0].message, /admission\.close/, `${refused}: naming admission.close`);
    assert.ok(entries[0].message.includes(`ENOSPC recording ${refused}`), `${refused}: holding the message the read threw: ${entries[0].message.slice(0, 400)}`);
  }
});

// The break: the notice of a saved hold whose record was refused waits for the settle's reads, so
// a read that fails loses it (`R-SCHED-25`), or the close is made again, or names no limit (`R-FAIL-9`).
// proves R-FAIL-9
test('A2: a routed role\'s hold whose admission.close record was refused closes admission once, naming the provider and the reset time, and has one notice made before the settle\'s comments read fails', async () => {
  const { here, settle } = await routedSettle({ close: 'unrecorded', refused: 'comments' });
  const before = here.calls.length;
  await settle().catch(() => {});
  const calls = here.calls.slice(before).map(({ args }) => args.join(' '));
  const opened = calls.flatMap((call, at) => (/^api repos\/williacj\/rigger\/issues -X POST/.test(call) ? [at] : []));
  const read = calls.findIndex((call) => SETTLE_READS.comments.test(call));
  assert.equal(opened.length, 1, `one notice made: ${calls.join('\n')}`);
  assert.ok(read !== -1 && opened[0] < read, `before the comments read: ${calls.join('\n')}`);
  const closers = here.closers();
  assert.equal(closers.length, 1, 'admission closed once');
  assert.ok(calls[opened[0]].includes(closers[0].id), `the notice names the saved hold's closer, ${closers[0].id}: ${calls[opened[0]]}`);
  assert.ok(closers[0].reason.includes('claude') && closers[0].reason.includes(RESETS), `its reason naming the provider and the reset time: ${closers[0].reason}`);
});

// Card #2133: admission after a usage limit, answered by a routed role's settle over the engine's one admission handle.

/**
 * Card #12's maker escalating as ambiguous to the role `pm`, whose dispatch ends as `end`, while
 * a usage limit of Claude Code's with no reset time, linked at `linkedAt` (an hour before, unless
 * given), holds admission closed on one admission handle the engine and the activities share, and
 * the card is the engine's trial where `trial` is set. Where `refused` is set, a trial's refusal of
 * that limit was linked after it. The status issue its hold opened stands open. `notices` and
 * `before` go to the activities, and `settling(state)` runs once the role's dispatch has ended,
 * before its settle. Answers what the role's settle answered, the handle, whether the status issue
 * was closed, that issue, the events recorded and what the worker's log holds.
 */
async function routedTrial({ end, trial = true, linkedAt = NOW - 3_600_000, refused = false, notices = HANDED_CLOSER, before, settling = () => {} }) {
  let time = linkedAt;
  const state = stateOf();
  const admission = moduleOver(state, { now: () => time });
  await admission.close({ kind: 'hold', reason: 'a usage limit', limit: { provider: 'claude' } });
  if (refused) {
    admission.admit(CARD, ['claude']);
    await admission.close({ kind: 'hold', reason: 'a usage limit', limit: { provider: 'claude' }, card: CARD });
  }
  time = NOW;
  if (trial) admission.admit(CARD, ['claude']);
  const here = activitiesWorld({
    escalate: { ambiguous: 'pm' }, ...makerLeaving(0), notices, admission, ...(before && { before }),
    repository: { issues: [{ number: 30, title: 'Rigger closed admission', body: 'Rigger closed admission: a usage limit.\n\nHold: `abc123`\n', labels: [STATUS] }] },
    dispatching: onL1({ routed: async () => end }),
  });
  const { env, logged } = context();
  const run = ranIn(env, here);
  for (const [name, input] of [['decide'], ['changeColumn'], [note('ambiguous')], ['settleMaker'], ['escalate'], ['prepareWorkspace', { escalation: true }], ['dispatchRole', { escalation: true, interval: 1_000 }]]) {
    if (typeof name === 'function') name(here);
    else assert.ok('value' in await run(name, input), `the premise: ${name} answered`);
  }
  await settling(state);
  const settled = await env.run(here.acts.settleRole, { card: CARD });
  const issue = here.held().repository.issues.find(({ number }) => number === 30);
  // The stand-in forge keeps an issue's close as an event on it.
  const closed = (issue.events ?? []).some(({ kind }) => kind === 'closed');
  return { settled, admission, closed, issue, events: here.events(), logged: logged.map(({ message, meta }) => `${message} ${JSON.stringify(meta ?? {})}`).join('\n') };
}

// The break: a routed role's settle on the card workflow leaves the limit closed though its dispatch
// met none, takes a dispatch that answers nothing as evidence, or does not mark a trial's refusal.
// proves R-SCHED-178, R-SCHED-179, R-SCHED-180, R-SCHED-181
test('a routed role\'s settle answers a trial as a maker\'s does: no limit reopens admission and closes the status issue, a limit marks only the trial\'s closer, and a dispatch past its time, on another provider or started before the close answers nothing', async (t) => {
  await t.test('no limit', async () => {
    const { admission, closed } = await routedTrial({ end: exited(1, { provider: 'claude' }) });
    assert.equal(admission.read().state, 'open');
    assert.equal(admission.trial(), undefined);
    assert.equal(closed, true, 'the status issue is closed');
  });
  await t.test('the limit again', async () => {
    const { admission, settled } = await routedTrial({ end: exited(1, { provider: 'claude', usageLimit: { provider: 'claude' } }) });
    assert.equal(settled.held, 'closed');
    const limits = admission.read().closers.map(({ limit }) => limit);
    assert.equal(limits.length, 2, JSON.stringify(limits));
    assert.deepEqual(limits.filter(({ trial }) => trial), [{ provider: 'claude', trial: true }]);
    assert.equal(admission.trial(), undefined);
  });
  await t.test('past its time', async () => {
    const { admission, closed } = await routedTrial({ end: exited(137, { provider: 'claude', timedOut: true }) });
    assert.equal(admission.read().state, 'closed');
    assert.deepEqual(admission.trial(), { card: CARD, providers: ['claude'] });
    assert.equal(closed, false);
  });
  // A card admitted before the close; a trial's card is admitted only once a closer stands.
  await t.test('started before the close', async () => {
    const { admission, closed } = await routedTrial({ end: exited(1, { provider: 'claude' }), trial: false, linkedAt: NOW + 1 });
    assert.equal(admission.read().state, 'closed');
    assert.equal(admission.read().closers.length, 1);
    assert.equal(closed, false);
  });
  await t.test('on another provider', async () => {
    const { admission, closed } = await routedTrial({ end: exited(1, { provider: 'codex' }) });
    assert.equal(admission.read().state, 'closed');
    assert.deepEqual(admission.trial(), { card: CARD, providers: ['claude'] });
    assert.equal(closed, false);
  });
  await t.test('another card\'s, the limit again', async () => {
    const { admission, settled } = await routedTrial({ end: exited(1, { provider: 'claude', usageLimit: { provider: 'claude' } }), trial: false });
    assert.equal(settled.held, 'closed');
    assert.deepEqual(admission.read().closers.map(({ limit }) => limit), [{ provider: 'claude' }, { provider: 'claude' }]);
  });
  await t.test('the trial\'s, a reset time', async () => {
    const { admission, settled } = await routedTrial({ end: exited(1, { provider: 'claude', usageLimit: { provider: 'claude', resetsAt: RESETS } }) });
    assert.equal(settled.held, 'closed');
    const limits = admission.read().closers.map(({ limit }) => limit);
    assert.deepEqual(limits.filter(({ trial }) => trial), [{ provider: 'claude', resetsAt: RESETS, trial: true }]);
    assert.equal(admission.trial(), undefined);
  });
});

// The break: a routed role's settle closes the status issues beside the engine's other notice calls,
// or writes a refused close to the worker's log alone, with no event naming the issue left open.
// proves R-SCHED-176, R-SCHED-180
test('a routed role\'s settle that reopens admission closes the status issues through the engine\'s queue of notice calls, and names an issue whose close was refused in the worker\'s log and its event', async (t) => {
  await t.test('the close queued', async () => {
    const queued = [];
    const notices = { ...HANDED_CLOSER, close: async ({ issues, notice }) => { queued.push(issues); return notice(issues); } };
    const { admission, closed } = await routedTrial({ end: exited(1, { provider: 'claude' }), notices });
    assert.equal(admission.read().state, 'open', 'the premise: admission reopened');
    assert.equal(queued.length, 1, 'the close went through the queue');
    assert.equal(closed, true);
  });
  await t.test('the close refused', async () => {
    const before = async ({ args }) => { if (args.includes('state=closed')) throw new Error('HTTP 502 refusing the close'); };
    const { admission, closed, events, logged } = await routedTrial({ end: exited(1, { provider: 'claude' }), before });
    assert.equal(admission.read().state, 'open', 'admission reopens');
    assert.equal(closed, false, 'the premise: the close was refused');
    const failed = events.filter(({ event }) => event === 'notice.failed');
    assert.deepEqual(failed.map(({ issue }) => issue), [30], JSON.stringify(failed));
    assert.match(failed[0].cause, /HTTP 502/);
    assert.match(logged, /#30[^]*HTTP 502/);
  });
  await t.test('the close made, its record refused', async () => {
    // L2's answer for a close the forge made whose record the sink refused (`notice.close` in `src/workflow/status-issue.mjs`).
    const notices = { ...HANDED_CLOSER, close: async ({ issues, notice }) => ({ ...(await notice(issues)), unrecorded: [{ issue: 30, write: 'close', why: 'call.end went unrecorded' }] }) };
    const { admission, closed, logged } = await routedTrial({ end: exited(1, { provider: 'claude' }), notices });
    assert.equal(admission.read().state, 'open', 'admission reopens');
    assert.equal(closed, true, 'the close stands as made');
    assert.match(logged, /#30[^]*close[^]*call\.end went unrecorded/);
  });
  await t.test('the labelled issues not listed', async () => {
    const before = async ({ args }) => { if (args.some((arg) => String(arg).includes('issues(states: [OPEN], labels:'))) throw new Error('HTTP 502 refusing the list'); };
    const { admission, events, logged } = await routedTrial({ end: exited(1, { provider: 'claude' }), before });
    assert.equal(admission.read().state, 'open', 'admission reopens');
    const failed = events.filter(({ event }) => event === 'notice.failed');
    assert.equal(failed.length, 1, JSON.stringify(failed));
    assert.match(failed[0].step, /rigger:status/);
    assert.match(failed[0].cause, /HTTP 502/);
    assert.match(logged, /rigger:status[^]*HTTP 502/);
  });
});

// The break: a routed role's settle that met no limit clears the provider's closers from a record
// that became unreadable while its dispatch ran, removing what a partial read listed.
// proves R-SCHED-176
test('a routed role\'s settle of a dispatch that met no limit while the admission record cannot be read removes nothing, and the worker\'s log names the record', async () => {
  let names;
  let directory;
  const { closed, logged } = await routedTrial({ end: exited(1, { provider: 'claude' }), settling: (state) => {
    directory = join(state, 'admission');
    names = readdirSync(directory);
    seed(state, 'stray', 'no closer');
  } });
  assert.deepEqual(readdirSync(directory).filter((name) => name !== 'stray').sort(), names.sort(), 'no closer is removed');
  assert.equal(closed, false, 'the status issue stays open');
  assert.match(logged, /admission cannot be read[^]*stray/);
});

// The break: a trial's refusal after another comments on the status issue again, or the first
// refusal of a trial makes no comment.
// proves R-SCHED-176
test('a routed role\'s settle of a trial\'s dispatch that met the limit again comments on the status issue at the first such trial only, keeping each closer', async (t) => {
  for (const [which, refused, comments] of [['the first trial refused', false, 1], ['a trial refused after another', true, 0]]) await t.test(which, async () => {
    const { admission, settled, issue } = await routedTrial({ end: exited(1, { provider: 'claude', usageLimit: { provider: 'claude' } }), refused });
    assert.equal(settled.held, 'closed');
    assert.equal(admission.read().closers.length, refused ? 3 : 2, 'the refusal keeps a closer of its own');
    assert.equal((issue.comments ?? []).length, comments, JSON.stringify(issue.comments ?? []));
  });
});

// Card #2213: what a routed role's settle of a trial's refusal answers on one admission handle
// shared with the engine, whose queue of notice calls makes each rename through it and follows the status issue.

/**
 * Card #12's maker escalating as ambiguous to the role `pm`, the engine's trial, whose dispatch
 * meets a usage limit of Claude Code's with the reset time `resetsAt`, or none, while admission is
 * closed by Claude Code's limit with no reset time, linked `first` hours before, and `trials` refused
 * trials of it an hour apart after it. Where `linked` is set, those closers are attached to the status
 * issue #30, which holds their notices. The issue was opened at that limit, and closed and reopened
 * by the owner since, after those notices, where `reopened` is set; where `refused` is set, each
 * comment on it is refused until `refused.lifted` is set, and `refused.tried` counts those refused.
 * The engine's queue of notice calls works over the admission handle the activities share. Answers
 * the handle, the refusal's closer, the comments on the issue naming a hold, the engine's follow of
 * the issue, a means to close it as the owner does, and `again(at, later)`: once the closers reset by
 * `at` are gone, the next trial, a later routed run's on the same issue and handle, its dispatch
 * refused with the reset time `later`. Where `engine` is set, the queue and the handle are the
 * engine's own, `loop()`'s `notices` and `admission`, over a board whose issue #30 reads open.
 */
async function routedShared({ resetsAt, first, trials = 0, linked = false, reopened = false, refused, engine = false }) {
  let time;
  let limit = { provider: 'claude', ...(resetsAt && { resetsAt }) };
  const loop = engine ? controlledWorld({ cards: [], clock: { ...manualClock(NOW), now: () => time }, board: { ...handleOn(boardOf([])), readIssueState: async () => ({ state: 'open' }) } }).loop : undefined;
  const admission = loop?.admission ?? moduleOver(stateOf(), { now: () => time });
  const ids = [];
  for (let at = 0; at <= trials; at += 1) {
    time = NOW - (first - at) * 3_600_000;
    if (at > 0) admission.admit(CARD, ['claude']);
    ids.push((await admission.close({ kind: 'hold', reason: 'a usage limit', limit: { provider: 'claude' }, card: CARD })).id);
  }
  if (linked) for (const closer of admission.read().closers) await admission.rename(closer.name, { rename: 'issue', number: 30 });
  time = NOW;
  admission.admit(CARD, ['claude']);
  const comments = linked ? ids.map((id) => ({ body: `Rigger closed admission again: a usage limit\n\nHold: \`${id}\`\n` })) : [];
  const issue = { number: 30, title: 'Rigger closed admission', body: 'Rigger closed admission: a usage limit.\n\nHold: `abc123`\n', labels: [STATUS], comments, ...(reopened && { events: ['closed', 'reopened'].map((kind) => ({ kind, actor: 'the-owner', after: comments.length })) }) };
  const before = async ({ args }) => {
    if (refused === undefined || refused.lifted || !args.includes('repos/williacj/rigger/issues/30/comments')) return;
    refused.tried = (refused.tried ?? 0) + 1;
    throw new Error('HTTP 502 refusing the comment');
  };
  // A routed run of the card over `issues`, its role's dispatch settled, on the engine's one handle.
  const routing = async (issues) => {
    const world = activitiesWorld({
      escalate: { ambiguous: 'pm' }, ...makerLeaving(0), notices: loop?.notices ?? sharedQueue(() => admission), admission, before, repository: { issues },
      dispatching: onL1({ routed: async () => exited(1, { provider: 'claude', usageLimit: limit }) }),
    });
    const { env } = context();
    const run = ranIn(env, world);
    for (const [name, input] of [['decide'], ['changeColumn'], [note('ambiguous')], ['settleMaker'], ['escalate'], ['prepareWorkspace', { escalation: true }], ['dispatchRole', { escalation: true, interval: 1_000 }]]) {
      if (typeof name === 'function') name(world);
      else assert.ok('value' in await run(name, input), `the premise: ${name} answered`);
    }
    await env.run(world.acts.settleRole, { card: CARD }).catch(() => {});
    return { here: world, env };
  };
  let { here, env } = await routing([issue]);
  const held = () => here.held().repository.issues.find(({ number }) => number === 30);
  const again = async (at, later) => {
    time = at;
    await admission.reset(limitsAt(admission.read().closers, at).reset);
    admission.admit(CARD, ['claude']);
    limit = { provider: 'claude', resetsAt: later };
    ({ here, env } = await routing([held()]));
    return admission.read().closers.find((closer) => closer.limit.resetsAt === later);
  };
  return {
    admission,
    again,
    refusal: () => admission.read().closers?.find((closer) => closer.time === NOW),
    told: (id) => (held().comments ?? []).filter(({ body }) => body.includes(`Hold: \`${id}\``)),
    follow: () => env.run(here.acts.statusNotice, { issue: 30 }),
    close: () => here.alter((repository) => {
      recordEvent(repository.issues.find(({ number }) => number === 30), 'closed', { actor: 'the-owner' });
      (repository.issueStates ??= {})[30] = 'closed';
    }),
  };
}

/** What the status issue says of the trial a reset time `at` admits. */
const trialSaid = (at) => new RegExp(`one trial card at ${at.replace(/[.]/g, '\\.')}`);

// The break: a routed role's settle of a trial's refusal answers card #2213's rows otherwise than a
// maker's or a judge's: it links without its comment a refusal that owes one, counts toward the wait
// a refusal the owner's reopening made the first, keeps a reset time from the status issue, comments
// on a second undated refusal, or leaves a refused comment unmade or lifted by an earlier close.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-177, R-SCHED-181
test('rows 1a, 6, 6b, 6f, 6g, 8, 9 and 9c: a routed role\'s settle of a trial\'s refusal answers as a maker\'s does', async (t) => {
  await t.test('row 1a: after the owner closed and reopened the issue, the refusal comments, and its limit waits an hour once the closers before it are gone', async () => {
    const scene = await routedShared({ first: 1, reopened: true });
    const refusal = scene.refusal();
    assert.equal(refusal?.limit?.trial, true, 'the premise: the trial\'s refusal');
    assert.equal(scene.told(refusal.id).length, 1);
    for (const closer of scene.admission.read().closers.filter(({ id }) => id !== refusal.id)) await scene.admission.open(closer.name);
    assert.equal(limitsAt(scene.admission.read().closers, NOW + 3_600_000 - 1).due, false, 'no trial short of the hour');
    assert.equal(limitsAt(scene.admission.read().closers, NOW + 3_600_000).due, true, 'a trial at the hour');
  });
  await t.test('rows 6 and 6b: a refusal with a reset time after one with none names that time and one trial card then, and once it has passed, the next refusal names its later time on the same issue', async () => {
    const scene = await routedShared({ resetsAt: '2026-12-25T22:00:00.000Z', first: 5, trials: 1 });
    assert.match(scene.told(scene.refusal().id)[0]?.body ?? '', trialSaid('2026-12-25T22:00:00.000Z'), 'row 6');
    const second = await scene.again(Date.parse('2026-12-25T22:00:00.000Z') + 1, '2026-12-25T23:00:00.000Z');
    assert.equal(second?.limit.trial, true, 'the premise: the next trial refused with the later time');
    assert.match(scene.told(second.id)[0]?.body ?? '', trialSaid('2026-12-25T23:00:00.000Z'), 'row 6b');
  });
  await t.test('row 6f: its comment refused, the engine\'s next follow of the issue names the time', async () => {
    const refused = {};
    const scene = await routedShared({ resetsAt: '2026-12-25T22:00:00.000Z', first: 5, trials: 1, refused });
    const { id } = scene.refusal();
    assert.equal(scene.told(id).length, 0, 'the premise: the comment was refused');
    refused.lifted = true;
    await scene.follow();
    assert.match(scene.told(id)[0]?.body ?? '', trialSaid('2026-12-25T22:00:00.000Z'));
  });
  // The last case runs over the engine's own queue and handle, whose follow the refusal's notice makes first (`R-SCHED-175`).
  for (const [failing, engine] of [[false, false], [true, false], [false, true]]) await t.test(`row 6g: after the owner closed and reopened the issue, a refusal with a reset time says cards are admitted again at it${failing ? ', its comment refused and made at the engine\'s follow' : ''}${engine ? ', over the engine\'s queue and handle' : ''}`, async () => {
    const refused = failing ? {} : undefined;
    const scene = await routedShared({ resetsAt: '2026-12-25T22:00:00.000Z', first: 3, trials: 1, linked: true, reopened: true, refused, engine });
    const { id } = scene.refusal();
    if (failing) {
      assert.equal(scene.told(id).length, 0, 'the premise: the comment was refused');
      refused.lifted = true;
      await scene.follow();
    }
    assert.deepEqual(scene.admission.read().closers.map((closer) => closer.id), [id], 'the premise: the owner\'s close lifted the limits before the refusal');
    const said = scene.told(id).map(({ body }) => body).join('\n');
    assert.doesNotMatch(said, trialSaid('2026-12-25T22:00:00.000Z'), 'no trial card is said to come at the reset time');
    assert.match(said, /admits cards again at 2026-12-25T22:00:00\.000Z/);
  });
  await t.test('row 8: a second refusal with no reset time is attached beside the issue\'s notices, with no comment', async () => {
    const scene = await routedShared({ first: 3, trials: 1 });
    const refusal = scene.refusal();
    assert.equal(scene.told(refusal.id).length, 0);
    // The issue's opening, naming hold `abc123`, is the latest notice on it.
    assert.equal(refusal.name, `hold-${refusal.id}-issue-30-beside-abc123.json`);
  });
  await t.test('rows 9 and 9c: after the owner\'s close and reopen, its comment refused, the hold stands until a close after the comment the follow makes', async () => {
    const refused = {};
    const scene = await routedShared({ first: 3, trials: 1, linked: true, reopened: true, refused });
    const { id, name } = scene.refusal();
    assert.equal(name, `hold-${id}-issue-30.json`, 'row 9: the refusal owes its comment, so is attached as its own notice');
    assert.equal(refused.tried, 1, 'row 9: its comment was tried, and refused');
    assert.equal(scene.told(id).length, 0);
    refused.lifted = true;
    await scene.follow();
    assert.equal(scene.told(id).length, 1, 'row 9: the follow comments');
    const left = scene.admission.read().closers;
    assert.deepEqual(left.map((closer) => closer.id), [id], 'row 9: the owner\'s close lifts the earlier holds, whose notices it followed, and not the refusal');
    assert.equal(limitsAt(left, NOW + 3_600_000 - 1).due, false, 'row 9: no trial short of the hour');
    assert.equal(limitsAt(left, NOW + 3_600_000).due, true, 'row 9: a trial at the hour, with no close after the comment');
    scene.close();
    await scene.follow();
    assert.equal(scene.refusal(), undefined, 'row 9c: the close after the comment lifts the hold');
  });
});

// The break: a start that took up a dead engine's claim settles that engine's judge dispatch in a
// process that never held the claim, so the settle fails and the judge hands back no outcome.
// proves R-WORK-20
test('settleJudge, in a process that never held the claim, as at a start that took up a dead engine\'s claim, answers left and settles nothing', async () => {
  const here = activitiesWorld({ ...PAIRED });
  const { env } = context();
  const run = ranIn(env, here);
  assert.deepEqual(await run('settleJudge', { judge: 'reviewer' }), { value: { outcome: 'left' } });
});

/** A run's failure as the client hands it: the SDK's own words, with what the run failed with as its cause. */
const runFailed = (cause) => Object.assign(new Error('Workflow execution failed'), { name: 'WorkflowFailedError', cause });

/** The log id a wrapper's failure names. */
const logIdOf = (failure) => /log-[0-9a-f-]{36}/.exec(failure.message)?.[0];

/** A log that keeps each entry written to it. */
const keptLog = () => { const entries = []; return { entries, error: (entry) => entries.push(entry) }; };

// The break, for PR #2250's attacker's findings 2 and 3: the report kept the last original in place
// of the first, so the verb named one under a log id the run's failure did not name and the first was
// logged nowhere; and a terminated run's late activity replaced the next run's report.
// proves R-RECORD-9
test('a claim\'s report keeps the first original its run\'s activities threw, the wrapper logging each later one, gives the verb the one the run\'s failure names, and takes nothing from another run', async () => {
  const reports = new Map();
  const report = claimReporter(reports);
  const { env, logged } = context({ workflowExecution: { workflowId: 'card-7', runId: 'r-2' } });
  const [first, second] = [new Error('FIRST'), new Error('SECOND')];
  const { thrown: decided } = await left(env, bounded('decide', async () => { throw first; }, undefined, report), { card: 7 });
  const { thrown: noticed } = await left(env, bounded('holdNotice', async () => { throw second; }, undefined, report), { card: 7 });
  assert.equal(reports.get(7).failure, first, 'the report keeps the first original');
  assert.equal(reports.get(7).logId, logIdOf(decided), 'under the log id its failure names');
  const entries = logged.map(({ message }) => message).join('\n');
  assert.ok(entries.includes(logIdOf(noticed)) && entries.includes('SECOND'), 'the wrapper logs the later original under its failure\'s log id');
  assert.ok(!entries.includes('FIRST'), 'and not the first, which the verb names');
  // The run may fail with either throw: the verb is given the original the run's failure names, or
  // else the run's failure in its own words, and the workers' log then holds the first.
  for (const [failed, given] of [[decided, first], [noticed, undefined]]) {
    const log = keptLog();
    const thrown = (() => { try { claimEnded(7, { failure: runFailed(failed) }, reports.get(7), log); } catch (failure) { return failure; } })();
    if (given !== undefined) assert.equal(thrown, given, 'the original the run\'s failure names');
    else assert.equal(thrown.message, noticed.message, 'Rigger\'s words of the failure the run ended with');
    assert.equal(thrown.logId ?? logIdOf(thrown), logIdOf(failed), 'under the log id the run\'s failure names');
    assert.deepEqual(log.entries.filter((entry) => entry.includes('FIRST')).length, given === undefined ? 1 : 0, 'the first original, not given the verb, is in the workers\' log');
  }
  // A terminated run's late activity adds nothing to the report of the card's later run, whether that
  // run's start made the report or its first activity did.
  for (const seeded of [true, false]) {
    const later = new Map(seeded ? [[7, { run: 'r-2' }]] : []);
    const into = claimReporter(later);
    if (!seeded) await context({ workflowExecution: { workflowId: 'card-7', runId: 'r-2' } }).env.run(async () => into.reached(7, { action: 'move' }));
    // The late activity throws through the wrapper, which logs the original the report did not take, once.
    const late = context({ workflowExecution: { workflowId: 'card-7', runId: 'r-1' } });
    const { thrown } = await left(late.env, bounded('decide', async () => { into.reached(7, { action: 'hold' }); throw new Error('LATE'); }, undefined, into), { card: 7 });
    assert.deepEqual(later.get(7), seeded ? { run: 'r-2' } : { run: 'r-2', reached: { action: 'move' } }, `${seeded ? 'a report its start made' : 'a report its first activity made'} keeps nothing of the terminated run`);
    assert.equal(late.logged.filter(({ message }) => message.includes(logIdOf(thrown)) && message.includes('LATE')).length, 1, 'the late original is logged once, under its failure\'s log id');
  }
  // The break, for PR #2250's round-2 finding C: a late activity of a run whose report its claim has
  // already taken, before any later run of the card starts, adds nothing to a report no verb will read.
  const collected = new Map([[7, { run: 'r-1' }]]);
  const into = claimReporter(collected);
  const late = context({ workflowExecution: { workflowId: 'card-7', runId: 'r-1' } });
  const [entered, finish] = [Promise.withResolvers(), Promise.withResolvers()];
  const pending = left(late.env, bounded('decide', async () => { entered.resolve(); await finish.promise; throw new Error('LATE'); }, undefined, into), { card: 7 });
  await entered.promise;
  const log = keptLog();
  assert.throws(() => claimEnded(7, { failure: Object.assign(new Error('card-7 was terminated'), { ended: 'terminated' }) }, collect(collected, 7), log), /terminated/);
  finish.resolve();
  const { thrown } = await pending;
  assert.equal(collected.get(7).failure, undefined, 'the taken report\'s slot holds nothing of the late activity');
  assert.equal([...log.entries, ...late.logged.map(({ message }) => message)].filter((entry) => entry.includes(logIdOf(thrown)) && entry.includes('LATE')).length, 1, 'the late original is logged once, under its failure\'s log id');
  // The card's next run takes the slot, at its start or its first activity, and the run taken still adds nothing.
  await context({ workflowExecution: { workflowId: 'card-7', runId: 'r-3' } }).env.run(async () => into.reached(7, { action: 'move' }));
  await late.env.run(async () => into.reached(7, { action: 'hold' }));
  assert.deepEqual(collected.get(7).reached, { action: 'move' }, 'the next run\'s report holds its own activity alone');
});

// The break, for PR #2250's attacker's finding 6: a failure the card workflow made, with no activity's
// original behind it, reached the verb as the SDK's "Workflow execution failed".
// proves R-RECORD-9
test('a run that failed with a failure the card workflow made is given to the verb in Rigger\'s words, a refused record\'s under its code', () => {
  for (const [what, made, code] of [
    ['an unrecorded hold', ApplicationFailure.create({ type: FAILURE_TYPES.unrecorded, message: 'a judge of r-2 was held, and the closer of its hold was saved, but the event sink refused its admission.close record', nonRetryable: true }), 'EVENT_REFUSED'],
    ['a dispatch the Service ended', endedBy('dispatchRole', 'START_TO_CLOSE', 'r-2'), undefined],
    // As `unheldFailure` in `src/scheduling/card-steps.mjs` words a usage limit's hold whose closer was not saved.
    ['a usage limit\'s hold not saved', ApplicationFailure.create({ type: FAILURE_TYPES.failed, message: 'card #7\'s engineer was stopped at a usage limit, and the closer of its hold was not saved, so admission may be open; the worker\'s log holds why', nonRetryable: true }), undefined],
  ]) {
    const failure = runFailed(made);
    const thrown = (() => { try { claimEnded(7, { failure }, undefined, keptLog()); } catch (each) { return each; } })();
    assert.equal(thrown.message, made.message, `${what}: Rigger's words`);
    assert.equal(thrown.code, code, `${what}: its code`);
    assert.equal(thrown.cause, failure, `${what}: the run's failure beside them`);
  }
});

// The break, for PR #2250's attacker's finding 4: a judge's hold whose notice the forge refused kept
// the notice's failure off the judge's closer, as v0's `closing` carries it, and the verb lost it.
// proves R-SCHED-175, R-SCHED-176
test('a judge\'s hold whose notice the forge refuses is given to the verb with that notice\'s failure on its closer, and the notice\'s original in the workers\' log', async () => {
  const reports = new Map();
  const refusing = async ({ args }) => { if (args.includes('POST') && args[1].endsWith('/issues')) throw new Error('HTTP 403'); };
  const here = activitiesWorld({ ...PAIRED, ...CLOSES.recorded, reports, notices: QUEUE, before: refusing, dispatching: { ...onL1({ missing: { reviewer: 2 } }), reports } });
  const { env } = context();
  const run = ranIn(env, here);
  assert.equal((await run('decide')).value?.action, 'judge', 'the premise: the panel answered');
  for (let each = 0; each < 2; each += 1) {
    await run('prepareWorkspace', { judge: 'reviewer' });
    await run('dispatchRole', { judge: 'reviewer', interval: 1_000 });
  }
  // The panel's decision after the judge's second try holds it, as `paneled` asks L2.
  await run('decide');
  const [{ failure: held }] = reports.get(CARD).reached.judges;
  assert.equal(held?.decision, 'hold', 'the premise: L2 held the judge');
  const noticed = await env.run(here.acts.holdNotice, { card: CARD }).then(() => assert.fail('the notice was made'), (failure) => failure);
  const log = keptLog();
  const thrown = (() => { try { claimEnded(CARD, { failure: runFailed(noticed) }, reports.get(CARD), log); } catch (failure) { return failure; } })();
  assert.match(thrown.errors?.[0]?.closer?.notice?.cause ?? '', /HTTP 403/, 'the judge\'s closer carries the notice\'s failure');
  assert.ok(log.entries.some((entry) => entry.includes(logIdOf(noticed))), 'the notice\'s original is in the workers\' log under its failure\'s log id');
});

// The break, for PR #2250's attacker's finding 5: a dispatch's signs reached the engine only in the
// maker's and the judges' outcomes, where v0 observes those of every dispatch (`R-STATE-37`).
// proves R-STATE-37
test('the signs L1 settles a dispatch with, or stops it with, are in its claim\'s report, and reach the verb with the claim\'s result or its failure', async () => {
  const SIGN = { kind: 'unended', group: 41, reason: 'a process of the dispatch outlived it' };
  for (const [what, routed] of [
    ['a dispatch that settled', async () => exited(0, { signs: [SIGN] })],
    ['a dispatch a sign stopped', async () => { throw Object.assign(new Error('a sign stopped the dispatch'), { code: SIGN_STOPPED, signs: [SIGN] }); }],
  ]) {
    const reports = new Map();
    const here = activitiesWorld({ ...PAIRED, reports, dispatching: { ...onL1({ routed }), reports } });
    const { env } = context();
    const run = ranIn(env, here);
    assert.equal((await run('decide')).value?.action, 'judge', `${what}: the premise: the panel answered`);
    await run('prepareWorkspace', { judge: 'reviewer' });
    await run('dispatchRole', { judge: 'reviewer', interval: 1_000 });
    assert.deepEqual(reports.get(CARD).signs, [SIGN], `${what}: the report holds its signs`);
    // A judge a sign stopped hands back no outcome, so its claim fails even where its run returned.
    for (const ended of [{ result: { action: 'judge', code: null } }, { failure: runFailed(new Error('the run failed')) }]) {
      const given = (() => { try { return claimEnded(CARD, ended, reports.get(CARD), keptLog()); } catch (failure) { return failure; } })();
      assert.deepEqual(given.signs, [SIGN], `${what}: the verb is given them with the claim's ${Object.keys(ended)[0]}`);
    }
  }
});
