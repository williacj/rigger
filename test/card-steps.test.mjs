// ABOUTME: Proves the card workflow's choices in `src/scheduling/card-steps.mjs` in-process: for each
// row of card #2119's table, every combination of the row's inputs and the answer the workflow gives,
// and whether a finished directory is emptied and a run goes on past a failed emptying (`R-WORK-80`).

// No test of card #2119's table here declares `// proves`: each proves one of the card workflow's
// choices, which the requirements reach only through the dev-server tests in
// test/card-workflow-host.test.mjs that declare them. The journal's mutation of each row's function
// shows its test discriminates.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ActivityFailure, ApplicationFailure, CancelledFailure, RetryState, TimeoutFailure } from '@temporalio/common';

import { acted, decideNoticeOwed, dispatchFailed, endedTry, escalationNext, judgeFinished, judgingNext, noticeOwed, panelNext, pastEmptying, retryNext, timeoutOf } from '../src/scheduling/card-steps.mjs';
import { dispatchingNext, mergingNext } from '../src/scheduling/card-steps.mjs';
import { defaultPayloadConverter } from '@temporalio/common';

import { FAILURE_TYPES, failureConverter, MARKS } from '../src/scheduling/failures.mjs';
import './gh-guard.mjs';

/** The run's ids as the workflow words them, which a failure it makes names. */
const RUN = 'run r-1 of workflow card-12';

/** A failure of a closed-set type, as the activity wrapper makes one. */
const applied = (message = 'activity decide failed') => ApplicationFailure.create({ message, type: 'activity-failed', nonRetryable: true });

/** An activity failure, as the SDK hands the workflow one, caused by `cause`. */
const activityFailure = (cause) => Object.defineProperty(new ActivityFailure('activity failed', 'decide', '1', RetryState.NON_RETRYABLE_FAILURE, 'worker'), 'cause', { value: cause });

/**
 * Drives `next`, a choice over what the steps so far came to, as the card workflow acts on its
 * answers: each step it names is answered by `answer`, `{ value }` or `{ failure }`, until it returns
 * or throws. Answers the steps in order and the end.
 */
function drive(next, answer) {
  const done = [];
  for (let turns = 0; turns < 40; turns += 1) {
    const step = next(done);
    if (step.step === 'return' || step.step === 'throw') return { steps: done.map((each) => each.step), done, end: step };
    done.push({ ...step, ...answer(step, done) });
  }
  return assert.fail(`the choice never ended: ${JSON.stringify(done)}`);
}

/** Every list of `length` values each one of `values`. */
const listsOf = (values, length) => (length === 0 ? [[]] : listsOf(values, length - 1).flatMap((list) => values.map((value) => [...list, value])));

/** What the workflow reads of `failure` once it passed through Rigger's failure converter, as the Service hands it back. */
const stored = (failure) => failureConverter.failureToError(failureConverter.errorToFailure(failure, defaultPayloadConverter), defaultPayloadConverter);

/** A failure whose hold's closer was saved, as the workflow reads one: of a closed-set type, carrying the mark. */
const marked = () => stored(ApplicationFailure.create({ message: 'activity decide failed; the worker\'s log holds why under log-1', type: FAILURE_TYPES.unrecorded, nonRetryable: true, details: [MARKS.holdSaved] }));

/** A failure worded as the base's saved hold was, with no mark: the workflow reads it as no saved hold. */
const worded = () => stored(ApplicationFailure.create({ message: 'activity decide failed; the worker\'s log holds why under log-1; its hold\'s closer was saved', type: FAILURE_TYPES.unrecorded, nonRetryable: true }));

/** The timeout types the Service ends an activity by, as the SDK names them. */
const TIMEOUTS = ['HEARTBEAT', 'START_TO_CLOSE', 'SCHEDULE_TO_START', 'SCHEDULE_TO_CLOSE'];

/** A failure chain of `length` links whose link at `at` is a timeout failure of type `type`, and whose others are not timeouts. */
function chain(length, at, type) {
  let cause;
  for (let index = length - 1; index >= 0; index -= 1) {
    const link = index === at ? new TimeoutFailure(`link ${index}`, undefined, type) : new ActivityFailure(`link ${index}`, 'dispatchRole', '1', RetryState.NON_RETRYABLE_FAILURE, 'worker');
    if (cause !== undefined) Object.defineProperty(link, 'cause', { value: cause });
    cause = link;
  }
  return cause;
}

test('P2: the timeout type of a failure is that of the timeout failure anywhere in its cause chain of one to three, and none where the chain holds none', () => {
  for (const length of [1, 2, 3]) {
    for (let at = 0; at < length; at += 1) {
      for (const type of TIMEOUTS) assert.equal(timeoutOf(chain(length, at, type)), type, `a chain of ${length}, ${type} at ${at}`);
    }
    assert.equal(timeoutOf(chain(length, -1)), undefined, `a chain of ${length} with no timeout`);
  }
});

test('P1: an activity\'s failure caused by an application failure leaves unwrapped, any other failure leaves as it came, and an answer leaves as itself, or as the run\'s cancellation where the run was cancelled', () => {
  const cause = applied();
  const timedOut = new TimeoutFailure('timed out', undefined, 'HEARTBEAT');
  const failures = [
    ['an activity failure caused by an application failure', activityFailure(cause), cause],
    ['an activity failure with another cause', activityFailure(timedOut), undefined],
    ['another failure', new CancelledFailure('cancelled'), undefined],
  ];
  for (const cancelled of [false, true]) {
    for (const [what, failure, unwrapped] of failures) {
      const answer = acted({ name: 'decide', came: { failure }, cancelled, run: RUN });
      assert.equal(answer.step, 'throw', `${what}, cancelled ${cancelled}`);
      assert.equal(answer.failure, unwrapped ?? failure, `${what}, cancelled ${cancelled}: the failure passed on`);
    }
    const value = { outcome: 'moved' };
    const answer = acted({ name: 'changeColumn', came: { value }, cancelled, run: RUN });
    if (cancelled) {
      assert.equal(answer.step, 'throw', 'an answer in a cancelled run');
      assert.ok(answer.failure instanceof CancelledFailure, 'fails as the run\'s cancellation');
      assert.equal(answer.failure.message, `${RUN} was cancelled while changeColumn ran, which has settled`);
    } else {
      assert.deepEqual(answer, { step: 'return', answer: value }, 'an answer in a run not cancelled');
    }
  }
  // Before the activity is scheduled, nothing came of it: a cancelled run schedules nothing.
  assert.deepEqual(acted({ name: 'decide', cancelled: false, run: RUN }), { step: 'schedule' }, 'a run not cancelled schedules the activity');
  const before = acted({ name: 'decide', cancelled: true, run: RUN });
  assert.ok(before.step === 'throw' && before.failure instanceof CancelledFailure, 'a cancelled run fails as cancelled');
  assert.equal(before.failure.message, `${RUN} was cancelled, so it schedules nothing more`);
});

test('P3: a dispatch that failed passes a failure on with no timeout, ends its groups in a cancelled run, has a judge\'s role dispatch settled, redoes a maker\'s heartbeat timeout, and fails typed for any other timeout', () => {
  const dispatches = [
    ['a judge\'s dispatchRole', 'dispatchRole', { judge: 'reviewer' }, 'judge'],
    ['a judge\'s dispatchStep', 'dispatchStep', { judge: 'reviewer', step: 'lint' }, 'judge step'],
    ['a maker\'s dispatchRole', 'dispatchRole', {}, 'maker'],
    ['a maker\'s dispatchStep', 'dispatchStep', {}, 'maker'],
    ['a routed role\'s dispatchRole', 'dispatchRole', { escalation: true }, 'routed'],
  ];
  for (const type of [undefined, ...TIMEOUTS]) {
    for (const cancelled of [false, true]) {
      for (const [what, name, input, kind] of dispatches) {
        const failure = type === undefined ? applied() : activityFailure(new TimeoutFailure('timed out', undefined, type));
        const answer = dispatchFailed({ name, input, failure, cancelled, run: RUN });
        const at = `${what}, timeout ${type ?? 'none'}, cancelled ${cancelled}`;
        if (type === undefined) assert.deepEqual(answer, { step: 'throw', failure }, `${at}: the failure passed on`);
        else if (cancelled) assert.deepEqual(answer, { step: 'end-groups' }, `${at}: the groups ended, then the run cancelled`);
        else if (kind === 'judge') assert.deepEqual(answer, { step: 'settle-judge', ended: type }, `${at}: the judge's dispatch settled`);
        else if (kind === 'maker' && type === 'HEARTBEAT') assert.deepEqual(answer, { step: 'redo' }, `${at}: a redo`);
        else {
          assert.equal(answer.step, 'throw', at);
          assert.equal(answer.failure.type, FAILURE_TYPES.ended, `${at}: a typed failure`);
          assert.equal(answer.failure.message, `activity ${name} of ${RUN} was ended by its ${type === 'HEARTBEAT' ? 'heartbeat' : 'start-to-close'} timeout`, `${at}: naming the timeout`);
          assert.equal(answer.failure.nonRetryable, true, `${at}: not retried`);
        }
      }
    }
  }
});

/** What a judge's settle may answer of its hold, as `HELD` in `src/scheduling/activities.mjs` closes the set: saved, saved with its record refused, not saved, not known to be. */
const HELDS = ['closed', 'unrecorded', 'unsaved', 'unknown'];

// The break, for card #2109's C5: a judge's settle after the Service ended its dispatch by a timeout
// loses what became of its hold, so the panel reports no refused record and gives no notice.
test('C5: a judge\'s try whose dispatch the Service ended by a timeout answers its settle\'s outcome, and what became of its hold where the settle tells it, as they came, with the timeout type as `ended`', () => {
  for (const ended of ['HEARTBEAT', 'START_TO_CLOSE']) {
    for (const outcome of ['ran', 'escalate', 'again', 'held', 'withheld', 'left']) {
      for (const held of [undefined, ...HELDS]) {
        const settled = { outcome, ...(held === undefined ? {} : { held }) };
        assert.deepEqual(endedTry(settled, ended), held === undefined ? { outcome, ended } : { outcome, held, ended }, `settled ${JSON.stringify(settled)}, ended by ${ended}`);
      }
    }
  }
});

// C1 of card #2109 adds the dispatch answering a hold whose `admission.close` record was refused, `held: 'unrecorded'`, which the try returns still telling it.
test('P4 and C1: a judge\'s try returns at a workspace not made, at a withheld step, or after a dispatch that did not run, held with its record refused or not, or that the Service ended, and otherwise has the judge\'s settle scheduled', () => {
  for (const made of [true, false]) {
    for (const count of [0, 1, 2]) {
      for (const withheld of listsOf([false, true], count)) {
        for (const dispatched of [{ outcome: 'ran' }, { outcome: 'left' }, { outcome: 'held', held: 'unrecorded' }]) {
          for (const ended of [false, true]) {
            const ran = dispatched.outcome === 'ran';
            const steps = ['lint', 'test'].slice(0, count);
            const answers = {
              prepareWorkspace: { outcome: made ? 'made' : 'left' },
              dispatchRole: { ...dispatched, ...(ended ? { ended: 'START_TO_CLOSE' } : {}) },
              settleJudge: { outcome: 'ran', verdict: 'read' },
            };
            const { steps: ranSteps, done, end } = drive((sofar) => judgingNext({ steps, done: sofar }), (step) => ({
              value: step.step === 'dispatchStep' ? { outcome: withheld[steps.indexOf(step.name)] ? 'withheld' : 'ran', step: step.name } : answers[step.step],
            }));
            const at = `made ${made}, steps withheld ${JSON.stringify(withheld)}, dispatch ${JSON.stringify(dispatched)}, ended ${ended}`;
            // The rule: return at the workspace not made; else at the first withheld step; else after
            // a dispatch that did not run or was ended; else the judge's settle, answering it.
            const stopped = withheld.indexOf(true);
            let expected;
            if (!made) expected = { steps: ['prepareWorkspace'], answer: answers.prepareWorkspace };
            else if (stopped !== -1) expected = { steps: ['prepareWorkspace', ...steps.slice(0, stopped + 1).map(() => 'dispatchStep')], answer: { outcome: 'withheld', step: steps[stopped] } };
            else if (!ran || ended) expected = { steps: ['prepareWorkspace', ...steps.map(() => 'dispatchStep'), 'dispatchRole'], answer: answers.dispatchRole };
            else expected = { steps: ['prepareWorkspace', ...steps.map(() => 'dispatchStep'), 'dispatchRole', 'settleJudge'], answer: answers.settleJudge };
            assert.deepEqual(ranSteps, expected.steps, `${at}: the steps`);
            assert.deepEqual(done.filter((each) => each.step === 'dispatchStep').map((each) => each.name), steps.slice(0, ranSteps.filter((name) => name === 'dispatchStep').length), `${at}: the judge's steps in order`);
            assert.deepEqual(end, { step: 'return', answer: expected.answer }, `${at}: the try's answer`);
          }
        }
      }
    }
  }
  const failure = applied();
  assert.deepEqual(drive((sofar) => judgingNext({ steps: [], done: sofar }), () => ({ failure })).end, { step: 'throw', failure }, 'a step that failed fails the try');
});

// C2 of card #2109 adds each first try and each retry held with its `admission.close` record refused, which runs and stops the retries as a try held with its record made does.
test('P5 and C2: where no first try failed or escalated, each judge whose first try L2 has tried once more is tried again, one at a time in the panel\'s order, until a retry fails, a try held with its record refused counting as held', () => {
  /** What a try came to, by name: rejected, or a value, `unrecorded` being a hold whose record was refused. */
  const tried = (outcome) => (outcome === 'rejected' ? { failure: applied() } : { value: outcome === 'unrecorded' ? { outcome: 'held', held: 'unrecorded' } : { outcome } });
  for (const size of [1, 2, 3]) {
    for (const firstOutcomes of listsOf(['rejected', 'escalate', 'again', 'held', 'unrecorded', 'ran'], size)) {
      const again = firstOutcomes.flatMap((outcome, at) => (outcome === 'again' ? [at] : []));
      for (const retryOutcomes of listsOf(['rejected', 'escalate', 'unrecorded'], again.length)) {
        const firsts = firstOutcomes.map(tried);
        const retried = [];
        // A retry not rejected answers `escalate` or a hold whose record was refused, neither of which stops a later retry.
        for (let at = retryNext(firsts, retried); at !== undefined; at = retryNext(firsts, retried)) {
          assert.ok(retried.length < size, 'no judge is tried a third time');
          retried.push({ at, ...tried(retryOutcomes[again.indexOf(at)]) });
        }
        const at = `first tries ${firstOutcomes.join(',')}, retries ${retryOutcomes.join(',')}`;
        // The rule: none where any first try failed or escalated; otherwise each `again` in order, through the first retry that fails.
        const interrupted = firstOutcomes.some((outcome) => outcome === 'rejected' || outcome === 'escalate');
        const stop = retryOutcomes.indexOf('rejected');
        const expected = interrupted ? [] : again.slice(0, stop === -1 ? again.length : stop + 1);
        assert.deepEqual(retried.map((each) => each.at), expected, at);
      }
    }
  }
});

// C4 of card #2109 adds a try held with its `admission.close` record refused, which owes the notice any held try owes.
test('P7 and C4: a panel owes a hold notice where L2 decided a hold, any try held, its record refused or not, or any kept failure carries the hold-saved mark, and not for a failure that only words one', () => {
  for (const decision of [{ action: 'hold' }, { action: 'move' }, undefined]) {
    for (const held of [{ outcome: 'again' }, { outcome: 'held' }, { outcome: 'held', held: 'unrecorded' }]) {
      for (const [kept, saved] of [[[], false], [[applied()], false], [[worded()], false], [[applied(), marked()], true]]) {
        const tries = [{ value: { outcome: 'ran' } }, { value: held }, { failure: applied() }];
        const at = `decision ${decision?.action ?? 'none'}, try ${JSON.stringify(held)}, kept ${kept.length} with mark ${saved}`;
        assert.equal(noticeOwed({ decision, tries, failures: kept }), decision?.action === 'hold' || held.outcome === 'held' || saved, at);
      }
    }
  }
});

/** A kept failure, as the workflow hands one: `{ failure, cancellation }`, a cancellation where `cancelling` says. */
const keptFailure = (from, cancelling) => {
  const failure = cancelling ? new CancelledFailure(`${from} was cancelled`) : applied(`activity of ${from} failed`);
  return { failure, cancellation: cancelling };
};

/**
 * What a judge's try came to, by name, as the panel hands it to `panelNext`: a failure, a cancellation
 * or not; or a value: `ran`; `held`, its hold's record made; `unrecorded`, held with its hold's closer
 * saved and its `admission.close` record refused; or, for a first try only, `again`, L2 having the
 * judge tried once more. A value's name ends `:ended` where the Service ended its dispatch by the
 * start-to-close timeout and its settle answered it, as `endedTry` makes such a try.
 */
const triedAs = (kind, at) => {
  if (kind === 'failed' || kind === 'cancelling') return keptFailure(`judge ${at}`, kind === 'cancelling');
  const [name, ended] = kind.split(':');
  const value = { ran: { outcome: 'ran' }, held: { outcome: 'held' }, unrecorded: { outcome: 'held', held: 'unrecorded' }, again: { outcome: 'again' } }[name];
  return { value: { ...value, ...(ended === undefined ? {} : { ended: 'START_TO_CLOSE' }) } };
};

/** Each value a try may answer, with its dispatch ended by the start-to-close timeout and without. */
const timedOrNot = (names) => names.flatMap((name) => [name, `${name}:ended`]);
const FIRSTS = ['failed', 'cancelling', ...timedOrNot(['ran', 'held', 'unrecorded', 'again'])];
const RETRIES = ['failed', 'cancelling', ...timedOrNot(['ran', 'held', 'unrecorded'])];
const isAgain = (kind) => kind.startsWith('again');

/**
 * Every panel of one, two and three judges as the card workflow hands its tries to `panelNext`: each
 * judge's first try of `FIRSTS`, then, where no first try failed, a retry of `RETRIES` for each judge
 * whose first try answered `again`, in the panel's order, until a retry fails, each retry naming its
 * judge as `at`. Answers each panel as `{ kinds, tries }`, `kinds` naming each try's kind in order.
 */
function panels() {
  const all = [];
  for (const size of [1, 2, 3]) {
    for (const firsts of listsOf(FIRSTS, size)) {
      const again = firsts.some((kind) => kind === 'failed' || kind === 'cancelling') ? [] : firsts.flatMap((kind, at) => (isAgain(kind) ? [at] : []));
      for (const retried of listsOf(RETRIES, again.length)) {
        // A retry that failed is the last: the judges after it keep their `again`.
        const stop = retried.findIndex((kind) => kind === 'failed' || kind === 'cancelling');
        const ran = stop === -1 ? retried : retried.slice(0, stop + 1);
        const kinds = [...firsts, ...ran];
        const tries = [...firsts.map((kind, at) => triedAs(kind, at)), ...ran.map((kind, each) => ({ at: again[each], ...triedAs(kind, again[each]) }))];
        all.push({ kinds, tries });
      }
    }
  }
  return all;
}

// C3 of card #2109 adds zero to three tries held with their `admission.close` record refused, each a
// first try or a retry, at any place among the tries, in panels of one, two and three: the run ends
// with a kept cancellation, or else with one `event-refused` failure naming `admission.close`, ahead
// of every failure kept and of the typed start-to-close failure.
test('P6 and C3: a panel asks `decide` unless a judge failed in a cancelled run, writes the escalation L2 answers, gives a hold notice where L2 decided a hold or a try held, joins a hold\'s notice to its answer, and ends with the first cancellation kept, else a refused hold record\'s failure, else the first failure kept, else a start-to-close timeout\'s typed failure, else the answer', () => {
  const FAILS = [false, true].map((cancelling) => ({ fails: true, cancelling }));
  const DECIDES = [...FAILS, { action: 'escalate' }, { action: 'hold' }, { action: 'move' }];
  const seen = { panels: 0, refused: 0, sole: 0, allRefused: 0, refusedRetry: 0, refusedRetryEnded: 0, heldRetryEnded: 0, threeRefusedEnded: 0 };
  for (const { kinds, tries } of panels()) {
    const judged = tries.filter((each) => Object.hasOwn(each, 'failure'));
    const named = kinds.map((kind) => kind.split(':')[0]);
    const refused = named.filter((name) => name === 'unrecorded').length;
    const ended = kinds.some((kind) => kind.endsWith(':ended'));
    seen.panels += 1;
    if (refused > 0) seen.refused += 1;
    if (refused === 1 && kinds.length === 1) seen.sole += 1;
    if (refused > 0 && refused === named.filter((name) => name !== 'again').length) seen.allRefused += 1;
    if (tries.some((each) => each.at !== undefined && each.value?.held === 'unrecorded')) seen.refusedRetry += 1;
    if (tries.some((each) => each.at !== undefined && each.value?.held === 'unrecorded' && each.value.ended !== undefined)) seen.refusedRetryEnded += 1;
    if (tries.some((each) => each.at !== undefined && each.value?.outcome === 'held' && each.value.held === undefined && each.value.ended !== undefined)) seen.heldRetryEnded += 1;
    if (refused === 3 && ended) seen.threeRefusedEnded += 1;
    const tried = named.some((name) => name === 'held' || name === 'unrecorded');
    for (const decide of DECIDES) {
      const owed = tried || decide.action === 'hold';
      for (const escalation of decide.action === 'escalate' ? [...FAILS, { fails: false }] : [undefined]) {
        for (const notice of owed ? [...FAILS, { fails: false }] : [undefined]) {
          if (judged.length + [decide, escalation, notice].filter((each) => each?.fails).length > 3) continue;
          for (const cancelled of [false, true]) {
            const decision = decide.fails ? undefined : { action: decide.action, code: 'c' };
            const sources = {
              decide: decide.fails ? keptFailure('decide', decide.cancelling) : { value: decision },
              escalate: escalation?.fails ? keptFailure('the escalation', escalation.cancelling) : { value: { action: 'escalate', outcome: 'routed', to: 'owner' } },
              notice: notice?.fails ? keptFailure('the notice', notice.cancelling) : { value: { outcome: 'opened' } },
            };
            const { steps, done, end } = drive((sofar) => panelNext({ tries, done: sofar, cancelled, run: RUN }), (step) => sources[step.step]);
            const at = `tries ${kinds.join(',')} at ${JSON.stringify(tries.map((each) => each.at ?? null))}, decide ${JSON.stringify(decide)}, escalation ${JSON.stringify(escalation)}, notice ${JSON.stringify(notice)}, cancelled ${cancelled}`;
            if (judged.length > 0 && cancelled) {
              assert.deepEqual(steps, [], `${at}: decide not asked`);
              assert.ok(end.step === 'throw' && end.failure instanceof CancelledFailure, `${at}: the run's cancellation`);
              assert.equal(end.failure.message, `${RUN} was cancelled, and each of its judges' dispatches has settled`, at);
              continue;
            }
            const expectedSteps = ['decide', ...(decide.action === 'escalate' ? ['escalate'] : []), ...(owed ? ['notice'] : [])];
            assert.deepEqual(steps, expectedSteps, `${at}: the steps`);
            if (decide.action === 'escalate') assert.deepEqual(done[1].decision, decision, `${at}: the escalation written is L2's`);
            const kept = [...judged, ...expectedSteps.map((step) => sources[step]).filter((each) => each.failure !== undefined)];
            const cancellation = kept.find((each) => each.cancellation);
            if (cancellation !== undefined) {
              assert.deepEqual(end, { step: 'throw', failure: cancellation.failure }, `${at}: the first cancellation kept`);
            } else if (refused > 0) {
              assert.equal(end.step, 'throw', at);
              assert.deepEqual([end.failure.type, end.failure.nonRetryable], [FAILURE_TYPES.unrecorded, true], `${at}: one event-refused failure`);
              assert.ok(end.failure.message.includes(RUN) && end.failure.message.includes('admission.close'), `${at}: fixed wording naming the run's ids and admission.close: ${end.failure.message}`);
            } else if (kept.length > 0) {
              assert.deepEqual(end, { step: 'throw', failure: kept[0].failure }, `${at}: the first failure kept`);
            } else if (ended) {
              assert.equal(end.step, 'throw', at);
              assert.equal(end.failure.type, FAILURE_TYPES.ended, `${at}: the typed failure`);
              assert.equal(end.failure.message, `activity dispatchRole of ${RUN} was ended by its start-to-close timeout`, at);
            } else {
              const answer = { escalate: sources.escalate.value, hold: { ...decision, outcome: 'opened' }, move: decision }[decide.action];
              assert.deepEqual(end, { step: 'return', answer }, `${at}: the answer`);
            }
          }
        }
      }
    }
  }
  // The premise: the panels hold a lone judge's refused first try, panels whose every settled try is
  // refused, refused retries, and held retries, refused or not, whose dispatch the Service ended.
  assert.ok(Object.values(seen).every((count) => count > 0), `every kind of panel ran: ${JSON.stringify(seen)}`);
});

// The break, for card #2109's X1 and X2: a judge's retry held with its `admission.close` record
// refused ends the retries, so the other judge's directory refusal is never escalated (X1), or the
// hold's notice is lost, or the notice's failure is reported in place of the refused record (X2).
test('X1 and X2: a panel of two whose judges were each tried once more, one held with its admission.close record refused and the other escalated, in either order, retries both, then decides, escalates and gives the notice once each, and ends with an event-refused failure naming admission.close, not the notice\'s', () => {
  const held = { outcome: 'held', held: 'unrecorded' };
  for (const [order, answers] of [['X1: reviewer, architect', [held, { outcome: 'escalate' }]], ['X2: architect, reviewer', [{ outcome: 'escalate' }, held]]]) {
    const firsts = [{ value: { outcome: 'again' } }, { value: { outcome: 'again' } }];
    const retried = [];
    for (let at = retryNext(firsts, retried); at !== undefined; at = retryNext(firsts, retried)) retried.push({ at, value: answers[at] });
    assert.deepEqual(retried.map(({ at }) => at), [0, 1], `${order}: each judge tried once more, in the panel's order`);
    const noticeFailed = keptFailure('the notice', false);
    const sources = { decide: { value: { action: 'escalate', code: 'c' } }, escalate: { value: { action: 'escalate', outcome: 'moved', to: 'owner' } }, notice: noticeFailed };
    const { steps, end } = drive((sofar) => panelNext({ tries: [...firsts, ...retried], done: sofar, cancelled: false, run: RUN }), (step) => sources[step.step]);
    assert.deepEqual(steps, ['decide', 'escalate', 'notice'], `${order}: decide, the escalation and the notice, in that order, each once`);
    assert.equal(end.step, 'throw', order);
    assert.notEqual(end.failure, noticeFailed.failure, `${order}: not the notice's failure`);
    assert.equal(end.failure.type, FAILURE_TYPES.unrecorded, `${order}: an event-refused failure`);
    assert.match(end.failure.message, /admission\.close/, `${order}: naming admission.close`);
  }
});

/** The failure a routed role's hold that did not stand whole is reported with, by what its settle said of it, as `R-RECORD-9` and "A provider's usage limit" word it. */
const UNHELD = {
  unrecorded: [FAILURE_TYPES.unrecorded, 'card #12\'s routed role was stopped at a usage limit, and the closer of its hold was saved, but the event sink refused its admission.close record'],
  unknown: [FAILURE_TYPES.failed, 'card #12\'s routed role was stopped at a usage limit, and whether the closer of its hold was saved cannot be told, so admission may be open; the worker\'s log holds why'],
  unsaved: [FAILURE_TYPES.failed, 'card #12\'s routed role was stopped at a usage limit, and the closer of its hold was not saved, so admission may be open; the worker\'s log holds why'],
};

test('P8: an escalation routed to a role has the role tried while its settle answers `again`, escalates to the owner where it answers `escalate`, reports across tries a refused record, then the first close not whole, then one that stood, gives any saved hold its notice, reports a hold not whole first by its type, and names as `to` the last column a write named', () => {
  const decision = { action: 'escalate', code: 'c' };
  const placed = { to: 'coding' };
  let cases = 0;
  for (const routed of [false, true]) {
    for (const writtenTo of [false, true]) {
      const written = { outcome: routed ? 'routed' : 'placed', role: 'pm', round: 2, ...(writtenTo ? { to: 'owner' } : {}) };
      if (!routed) {
        const { steps, end } = drive((done) => escalationNext({ card: 12, decision, placed, done }), () => ({ value: written }));
        assert.deepEqual(steps, ['write'], 'an escalation not routed: the write alone');
        assert.deepEqual(end, { step: 'return', answer: { ...decision, ...placed, outcome: 'placed', ...(writtenTo ? { to: 'owner' } : {}) } }, `not routed, to named ${writtenTo}`);
        continue;
      }
      for (const count of [1, 2, 3]) {
        for (const made of listsOf([false, true], count)) {
          for (const holds of listsOf([undefined, 'closed', 'unrecorded', 'unknown', 'unsaved'], count)) {
            for (const last of ['escalate', 'review']) {
              for (const settleTo of listsOf([false, true], count)) {
                for (const ownerTo of last === 'escalate' ? [false, true] : [false]) {
                  cases += 1;
                  const settles = holds.map((held, at) => ({ outcome: at < count - 1 ? 'again' : last, ...(held === undefined ? {} : { held }), ...(settleTo[at] ? { to: 'review' } : {}) }));
                  const owner = { outcome: 'placed', ...(ownerTo ? { to: 'owner' } : {}) };
                  let tried = 0;
                  const { steps, done, end } = drive((sofar) => escalationNext({ card: 12, decision, placed, done: sofar }), (step) => {
                    if (step.step === 'prepare') return { value: { outcome: made[tried] ? 'made' : 'left' } };
                    if (step.step === 'settle') { tried += 1; return { value: settles[tried - 1] }; }
                    return { value: { write: written, dispatch: { outcome: 'ran' }, owner, notice: { outcome: 'opened' } }[step.step] };
                  });
                  const at = `tries ${count}, made ${JSON.stringify(made)}, holds ${JSON.stringify(holds)}, last ${last}, settle to ${JSON.stringify(settleTo)}, owner to ${ownerTo}`;
                  // The rule: each try is the directory, the dispatch where it was made, and the settle;
                  // then the owner's escalation where the last settle escalates; then the notice of the
                  // holds across tries where any was saved, recorded or not (#2205's "The routed role's cells").
                  const limited = holds.find((held) => held === 'unrecorded') ?? holds.find((held) => held !== undefined && held !== 'closed') ?? holds.find((held) => held !== undefined);
                  const expectedSteps = ['write', ...made.flatMap((was) => ['prepare', ...(was ? ['dispatch'] : []), 'settle']), ...(last === 'escalate' ? ['owner'] : []), ...(holds.some((held) => held === 'closed' || held === 'unrecorded') ? ['notice'] : [])];
                  assert.deepEqual(steps, expectedSteps, `${at}: the steps`);
                  for (const dispatch of done.filter((each) => each.step === 'dispatch')) assert.deepEqual(dispatch.written, written, `${at}: the role dispatched as the write routed it`);
                  if (limited !== undefined && limited !== 'closed') {
                    assert.equal(end.step, 'throw', at);
                    assert.deepEqual([end.failure.type, end.failure.message, end.failure.nonRetryable], [...UNHELD[limited], true], `${at}: the hold's failure`);
                  } else {
                    const final = last === 'escalate' ? owner : settles.at(-1);
                    assert.deepEqual(end, { step: 'return', answer: { ...decision, ...placed, outcome: final.outcome, ...(final.to === undefined ? {} : { to: final.to }) } }, `${at}: the answer`);
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  assert.ok(cases > 1000, `every combination ran: ${cases}`);
});

test('P8: a hold not whole is reported ahead of a failed escalation to the owner and a failed notice, and a cancellation kept ahead of all', () => {
  const steps = (held, owner, notice) => (step) => ({
    write: { value: { outcome: 'routed', role: 'pm', round: 1 } }, prepare: { value: { outcome: 'left' } },
    settle: { value: { outcome: 'escalate', held } }, owner, notice,
  }[step.step]);
  const ownerFailed = keptFailure('the owner\'s escalation', false);
  const noticeCancelled = keptFailure('the notice', true);
  const unheld = drive((done) => escalationNext({ card: 12, decision: {}, done }), steps('unknown', ownerFailed, undefined)).end;
  assert.equal(unheld.failure.message, UNHELD.unknown[1], 'the hold\'s failure first');
  const cancelling = drive((done) => escalationNext({ card: 12, decision: {}, done }), steps('unrecorded', ownerFailed, noticeCancelled)).end;
  assert.equal(cancelling.failure, noticeCancelled.failure, 'a cancellation ahead of all');
  const noticeFailed = keptFailure('the notice', false);
  const kept = drive((done) => escalationNext({ card: 12, decision: {}, done }), steps('unrecorded', { value: { outcome: 'placed' } }, noticeFailed));
  assert.deepEqual(kept.steps.slice(-2), ['owner', 'notice'], 'the notice ran after the owner\'s escalation');
  assert.equal(kept.end.failure.message, UNHELD.unrecorded[1], 'a failed notice is kept, and the hold\'s failure reported ahead of it');
  const owner = drive((done) => escalationNext({ card: 12, decision: {}, done }), steps('closed', ownerFailed, { value: { outcome: 'opened' } })).end;
  assert.equal(owner.failure, ownerFailed.failure, 'with the hold whole, the owner\'s escalation\'s failure');
  const write = applied('activity escalate failed');
  assert.deepEqual(drive((done) => escalationNext({ card: 12, decision: {}, done }), () => ({ failure: write })).end, { step: 'throw', failure: write }, 'a failed write fails the escalation at once');
});

test('P7, as the panel acts on it: after `decide`, a hold notice step comes where L2 decided a hold, any try held, or a judge\'s or `decide`\'s kept failure carries the hold-saved mark, and none otherwise', () => {
  for (const decided of ['hold', 'move']) {
    for (const held of [false, true]) {
      for (const markedBy of ['none', 'a judge', 'decide']) {
        // A kept failure in every case: the judge's or `decide`'s carries the mark where `markedBy` names it, and the other none.
        const judgeFailure = { failure: markedBy === 'a judge' ? marked() : applied(), cancellation: false };
        const tries = [{ value: { outcome: held ? 'held' : 'ran' } }, judgeFailure];
        const sources = {
          decide: markedBy === 'decide' ? { failure: marked(), cancellation: false } : { value: { action: decided, code: 'c' } },
          notice: { value: { outcome: 'opened' } },
        };
        const { steps } = drive((sofar) => panelNext({ tries, done: sofar, cancelled: false, run: RUN }), (step) => sources[step.step]);
        // The rule, from the row: a notice is owed for a hold decided, a held try, or a kept failure carrying the mark.
        const owed = (markedBy !== 'decide' && decided === 'hold') || held || markedBy !== 'none';
        assert.deepEqual(steps, owed ? ['decide', 'notice'] : ['decide'], `decide ${markedBy === 'decide' ? 'failed' : decided}, held ${held}, the mark on ${markedBy}`);
      }
    }
  }
});

test('P9: a failed `decide` owes a hold notice where its failure carries the hold-saved mark, and not where it carries none or only words one', () => {
  assert.equal(decideNoticeOwed(marked()), true, 'a failure carrying the mark');
  assert.equal(decideNoticeOwed(applied()), false, 'a failure carrying none');
  assert.equal(decideNoticeOwed(worded()), false, 'a failure worded as a saved hold, carrying no mark');
});

// proves R-WORK-80
test('a judge\'s directory is finished with where its settle says so, whatever the settle came to', () => {
  // The outcomes `settleJudge` answers in `src/scheduling/activities.mjs`.
  for (const outcome of ['left', 'ran', 'escalate', 'again', 'held', 'withheld']) {
    assert.equal(judgeFinished({ outcome, finished: true }), true, `${outcome}, finished`);
    assert.equal(judgeFinished({ outcome }), false, outcome);
  }
});

// proves R-WORK-80
test('a run goes on past an emptying that failed or timed out, and past neither a cancellation nor an error of the workflow\'s own', () => {
  /** An activity's failure as the SDK hands it to a workflow, with `cause`. */
  const activity = (cause) => new ActivityFailure('Activity task failed', 'removeWorkspace', '7', 'NON_RETRYABLE_FAILURE', 'worker', cause);
  const application = ApplicationFailure.create({ type: 'activity-failed', message: 'the removal failed', nonRetryable: true });
  const cancelled = new CancelledFailure('cancelled');
  for (const [name, failure, isCancellation, goesOn] of [
    ['an application failure', application, false, true],
    ['an activity failure caused by one', activity(application), false, true],
    ['an activity failure caused by a timeout', activity(new TimeoutFailure('timed out', undefined, 'START_TO_CLOSE')), false, true],
    ['a cancellation', cancelled, true, false],
    ['an activity failure caused by a cancellation', activity(cancelled), true, false],
    ['any other error', new TypeError('the workflow\'s own fault'), false, false],
  ]) assert.equal(pastEmptying(failure, isCancellation), goesOn, name);
});

test('S5: a merge claim settles only a merge merged, already merged or refused, removes the directories except for a refusal, hands the settle the outcome and each mark set, and names the settle\'s column', () => {
  let cases = 0;
  for (const outcome of ['merged', 'already merged', 'refused', 'conflicted']) {
    // A mark not set is one the merge answers false or does not answer.
    for (const unknown of [undefined, false, true]) {
      for (const gateBehind of [undefined, false, true]) {
        for (const settleTo of [false, true]) {
          cases += 1;
          const merged = { outcome, pull: 5, ...(unknown === undefined ? {} : { unknown }), ...(gateBehind === undefined ? {} : { gateBehind }) };
          const settled = { outcome: 'settled', ...(settleTo ? { to: 'done' } : {}) };
          const { steps, done, end } = drive((sofar) => mergingNext({ done: sofar }), (step) => ({ value: { merge: merged, remove: { outcome: 'removed' }, settle: settled }[step.step] }));
          const at = `outcome ${outcome}, unknown ${unknown ?? 'none'}, gateBehind ${gateBehind ?? 'none'}, settle to ${settleTo}`;
          // The rule: any other outcome settles nothing; a refusal keeps the directories; the settle
          // is handed the outcome and each mark set; the result is the merge's, naming the settle's column.
          if (outcome === 'conflicted') {
            assert.deepEqual(steps, ['merge'], `${at}: the steps`);
            assert.deepEqual(end, { step: 'return', answer: merged }, `${at}: the merge's answer`);
            continue;
          }
          assert.deepEqual(steps, outcome === 'refused' ? ['merge', 'settle'] : ['merge', 'remove', 'settle'], `${at}: the steps`);
          const handed = { outcome };
          if (unknown) handed.unknown = true;
          if (gateBehind) handed.gateBehind = true;
          assert.deepEqual(done.at(-1).handed, handed, `${at}: what the settle is handed`);
          assert.deepEqual(end, { step: 'return', answer: settleTo ? { ...merged, to: 'done' } : merged }, `${at}: the answer`);
        }
      }
    }
  }
  assert.equal(cases, 4 * 3 * 3 * 2, 'every combination ran');
  for (const failing of ['merge', 'remove', 'settle']) {
    const failure = applied(`activity ${failing} failed`);
    const { steps, end } = drive((sofar) => mergingNext({ done: sofar }), (step) => (step.step === failing ? { failure } : { value: { outcome: step.step === 'merge' ? 'merged' : 'settled' } }));
    assert.equal(steps.at(-1), failing, `a failed ${failing} is the last step`);
    assert.deepEqual(end, { step: 'throw', failure }, `a failed ${failing} fails the run`);
  }
});

/** The answer that ends a dispatching run at the next `decide`: one the workflow does not act on. */
const WAIT = Object.freeze({ action: 'wait', code: 'w' });

/**
 * Drives `dispatchingNext` as the card workflow does, `decide` answering each of `decisions` in
 * turn and then `WAIT`, and each other step answering what `answers` holds for it, `{ value }` or
 * `{ failure }`. Answers the steps in order, what each came to, and the end.
 */
function dispatchingRun(decisions, answers = {}) {
  let decided = 0;
  return drive((done) => dispatchingNext({ done }), (step) => {
    if (step.step !== 'decide') return answers[step.step] ?? { value: { outcome: `${step.step} answered` } };
    decided += 1;
    return answers.decide ?? { value: decisions[decided - 1] ?? WAIT };
  });
}

/** The answers the dispatching tests give each step but `decide`, each a value the tests can tell apart. */
const ANSWERS = Object.freeze({
  remove: { value: { outcome: 'removed' } },
  claim: { value: { outcome: 'moved', to: 'coding' } },
  prepare: { value: { outcome: 'made' } },
  dispatch: { value: { outcome: 'ran' } },
  settle: { value: { outcome: 'finished' } },
  panel: { value: { outcome: 'passed', verdict: 'sound' } },
  notice: { value: { outcome: 'opened' } },
  escalate: { value: { action: 'escalate', outcome: 'placed', to: 'owner' } },
  move: { value: { outcome: 'moved', to: 'done' } },
  // The emptying answers nothing: `emptying` in workflows.mjs resolves once the directory is emptied or its failure passed.
  empty: { value: undefined },
});

test('S1: `decide`\'s answer has the workspace removed first for `remove`, the claim\'s column changed once in a run, and then what its action names: a workspace prepared and `decide` asked again, a dispatch, `decide` asked again, the maker\'s settle, the panel, the hold\'s notice, the escalation, the directories removed and the move to Done, the move, or the run returned', () => {
  const ACTIONS = ['dispatch', 'continue', 'again', 'settled', 'judge', 'hold', 'escalate', 'move to done', 'move to review', 'move to merging', 'wait'];
  let cases = 0;
  for (const removing of [false, true]) {
    for (const named of ACTIONS) {
      // A run that claimed already, its claim's change moving the card or keeping it where it was (`changeColumn` answering `kept`).
      for (const claimed of [false, 'moved', 'kept']) {
        // A workspace not to prepare is one `decide` answers with `prepare` false or with none.
        for (const prepare of named === 'dispatch' || named === 'continue' ? [undefined, false, true] : [undefined]) {
          for (const stepNamed of named === 'dispatch' || named === 'continue' ? [false, true] : [false]) {
            cases += 1;
            const action = named.startsWith('move') ? 'move' : named;
            const own = { action, code: 'a', ...(named === 'move to done' ? { to: 'done' } : {}), ...(named === 'move to review' ? { to: 'review' } : {}), ...(named === 'move to merging' ? { to: 'merging' } : {}), ...(prepare === undefined ? {} : { prepare }), ...(stepNamed ? { step: 'lint' } : {}) };
            const decision = removing ? { ...own, action: 'remove', following: action } : own;
            // A run claimed already: its first answer was a dispatch whose workspace L1 prepared.
            const decisions = claimed ? [{ action: 'dispatch', prepare: true }, decision] : [decision];
            const { steps, done, end } = dispatchingRun(decisions, claimed === 'kept' ? { ...ANSWERS, claim: { value: { outcome: 'kept' } } } : ANSWERS);
            const at = `remove ${removing}, ${named}, claimed ${claimed}, prepare ${prepare ?? 'none'}, step ${stepNamed}`;
            // The rule, as the table's answers name them.
            const before = claimed ? ['decide', 'claim', 'prepare'] : [];
            const claims = !claimed && ['dispatch', 'continue', 'judge'].includes(action);
            const bodies = {
              dispatch: prepare ? ['prepare', 'decide'] : stepNamed ? ['dispatch', 'decide'] : ['dispatch', 'settle'],
              again: ['decide'], settled: ['settle'], judge: ['panel'], hold: ['notice'], escalate: ['escalate'],
              'move to done': ['remove', 'move'], 'move to review': ['move'], 'move to merging': ['move'], wait: [],
            };
            bodies.continue = bodies.dispatch;
            const expected = [...before, 'decide', ...(removing ? ['remove'] : []), ...(claims ? ['claim'] : []), ...bodies[named]];
            assert.deepEqual(steps, expected, `${at}: the steps`);
            const placed = claimed === 'moved' || claims ? { to: 'coding' } : {};
            // The run ends on the last step the answer names, or on the answer itself where it names none.
            const last = bodies[named].at(-1);
            const answer = {
              decide: { ...WAIT, ...placed },
              settle: { ...decision, outcome: 'finished', ...placed },
              panel: { ...placed, ...ANSWERS.panel.value },
              notice: { ...decision, outcome: 'opened', ...placed },
              escalate: ANSWERS.escalate.value,
              move: { ...decision, outcome: 'moved' },
            }[last] ?? { ...decision, ...placed };
            assert.deepEqual(end, { step: 'return', answer }, `${at}: the answer`);
            const dispatch = done.find((each) => each.step === 'dispatch');
            if (dispatch !== undefined) {
              assert.equal(dispatch.name, stepNamed ? 'dispatchStep' : 'dispatchRole', `${at}: the dispatch`);
              assert.deepEqual(dispatch.decision, decision, `${at}: the dispatch as \`decide\` answered it`);
            }
            for (const handed of done.filter((each) => each.step === 'panel' || each.step === 'escalate')) assert.deepEqual(handed.decision, decision, `${at}: the ${handed.step} handed \`decide\`'s answer`);
            const escalation = done.find((each) => each.step === 'escalate');
            if (escalation !== undefined) assert.deepEqual(escalation.placed, placed, `${at}: the escalation handed the claim's column`);
          }
        }
      }
    }
  }
  assert.equal(cases, 2 * (2 * 3 * 3 * 2 + 9 * 3), 'every combination ran');
});

test('S2: a maker\'s role dispatch that ran has the maker\'s settle, and a step\'s dispatch, or a role\'s that came to anything else, has `decide` asked again', () => {
  for (const stepNamed of [false, true]) {
    for (const outcome of ['ran', 'left', 'redo']) {
      const decision = { action: 'dispatch', code: 'd', ...(stepNamed ? { step: 'lint' } : {}) };
      const { steps, end } = dispatchingRun([decision], { ...ANSWERS, dispatch: { value: { outcome } } });
      const at = `step ${stepNamed}, outcome ${outcome}`;
      const settles = !stepNamed && outcome === 'ran';
      assert.deepEqual(steps, ['decide', 'claim', 'dispatch', settles ? 'settle' : 'decide'], `${at}: the steps`);
      assert.deepEqual(end, { step: 'return', answer: settles ? { ...decision, outcome: 'finished', to: 'coding' } : { ...WAIT, to: 'coding' } }, `${at}: the answer`);
    }
  }
});

test('S3: the maker\'s settle answering `review` has the finished directory emptied and `decide` asked again, `unstarted` `decide` asked again, `escalate` the escalation, and any other ends the run on that outcome, whether `settled` or a dispatch reached it', () => {
  for (const entry of ['settled', 'dispatch']) {
    for (const outcome of ['review', 'unstarted', 'escalate', 'finished']) {
      const decision = { action: entry, code: 's' };
      const { steps, done, end } = dispatchingRun([decision], { ...ANSWERS, settle: { value: { outcome } } });
      const at = `${entry}, outcome ${outcome}`;
      const before = entry === 'dispatch' ? ['decide', 'claim', 'dispatch', 'settle'] : ['decide', 'settle'];
      const claim = entry === 'dispatch' ? { to: 'coding' } : {};
      if (outcome === 'review' || outcome === 'unstarted') {
        // A settle answering `review` has the finished directory emptied first (`R-WORK-80`).
        assert.deepEqual(steps, [...before, ...(outcome === 'review' ? ['empty'] : []), 'decide'], `${at}: the steps`);
        assert.deepEqual(end, { step: 'return', answer: { ...WAIT, ...(outcome === 'review' ? { to: 'review' } : claim) } }, `${at}: the answer`);
      } else if (outcome === 'escalate') {
        assert.deepEqual(steps, [...before, 'escalate'], `${at}: the steps`);
        assert.deepEqual([done.at(-1).decision, done.at(-1).placed], [decision, claim], `${at}: the escalation handed \`decide\`'s answer and the claim's column`);
        assert.deepEqual(end, { step: 'return', answer: ANSWERS.escalate.value }, `${at}: the escalation's answer`);
      } else {
        assert.deepEqual(steps, before, `${at}: the steps`);
        assert.deepEqual(end, { step: 'return', answer: { ...decision, outcome, ...claim } }, `${at}: the answer`);
      }
    }
  }
});

test('S4: the result names as `to` the column the last of the claim\'s change and a settle answering `review` left, none where a kept claim was last, over the column `decide`\'s answer names, and a panel\'s, an escalation\'s or a move\'s own column over either', () => {
  const ENDS = ['settled', 'judge', 'hold', 'escalate', 'move', 'wait'];
  // The claim's change answers `moved`, naming Coding, or `kept` where the card stayed put (`changeColumn`), naming none.
  const CLAIMS = { moved: { outcome: 'moved', to: 'coding' }, kept: { outcome: 'kept' } };
  // The orders in which the claim's change and a settle answering `review` came before the run's last answer.
  const HISTORIES = [[], ['review'], ['moved'], ['kept'], ['moved', 'review'], ['kept', 'review'], ['review', 'moved'], ['review', 'kept']];
  let cases = 0;
  for (const history of HISTORIES) {
    for (const ending of ENDS) {
      for (const ownNamed of [false, true]) {
        const claim = history.find((each) => each !== 'review');
        // A judge's answer makes the claim's change where none came before it, so it always follows one.
        if (ending === 'judge' && claim === undefined) continue;
        cases += 1;
        // A claim last before a judge is the judge's own, made in its round; any other comes from a leading dispatch.
        const leadingEvents = ending === 'judge' && history.at(-1) === claim ? history.slice(0, -1) : history;
        const leading = leadingEvents.map((each) => (each === 'review' ? { action: 'settled', code: 'r' } : { action: 'dispatch', code: 'c' }));
        const own = ownNamed ? { to: 'merging' } : {};
        const ownsAnswer = ending === 'judge' || ending === 'escalate';
        const decision = { action: ending, code: 'e', ...(ownsAnswer ? {} : own) };
        const answers = { ...ANSWERS, claim: { value: CLAIMS[claim] ?? CLAIMS.moved }, panel: { value: { outcome: 'passed', ...own } }, escalate: { value: { outcome: 'placed', ...own } } };
        // Each leading answer's settle answers `review` for a review and `unstarted` after a claim's dispatch; the last answer's settle ends the run.
        const { done, end } = drive((sofar) => dispatchingNext({ done: sofar }), (step, sofar) => {
          const turns = sofar.filter((each) => each.step === 'decide').length;
          if (step.step === 'decide') return { value: turns < leading.length ? leading[turns] : turns === leading.length ? decision : WAIT };
          if (step.step === 'settle') return { value: { outcome: turns <= leading.length ? (leading[turns - 1].action === 'settled' ? 'review' : 'unstarted') : 'finished' } };
          return answers[step.step];
        });
        const at = `history ${JSON.stringify(history)}, ${ending}, own column ${ownNamed}`;
        const placed = { review: 'review', moved: 'coding', kept: undefined }[history.at(-1)];
        const expected = { settled: placed ?? own.to, judge: own.to ?? placed, hold: placed ?? own.to, escalate: own.to, move: own.to, wait: placed ?? own.to }[ending];
        assert.equal(end.step, 'return', at);
        assert.equal(done.filter((each) => each.step === 'claim').length, claim === undefined ? 0 : 1, `${at}: one claim's change`);
        assert.equal(end.answer.to, expected, `${at}: the column`);
        assert.equal(Object.hasOwn(end.answer, 'to'), expected !== undefined, `${at}: a column named only where one is`);
        if (ending === 'escalate') assert.deepEqual(done.at(-1).placed, placed === undefined ? {} : { to: placed }, `${at}: the escalation handed the column`);
      }
    }
  }
  assert.equal(cases, HISTORIES.length * ENDS.length * 2 - 2 * 2, 'every combination ran');
});

test('S1 to S4: a step of a dispatching claim that failed fails the run with its failure, and no step follows it', () => {
  const reaching = {
    decide: [], remove: [{ action: 'remove', following: 'wait' }], claim: [{ action: 'judge' }], prepare: [{ action: 'dispatch', prepare: true }],
    dispatch: [{ action: 'dispatch' }], settle: [{ action: 'settled' }], panel: [{ action: 'judge' }], notice: [{ action: 'hold' }],
    escalate: [{ action: 'escalate' }], move: [{ action: 'move', to: 'review' }], empty: [{ action: 'settled' }],
  };
  for (const [failing, decisions] of Object.entries(reaching)) {
    const failure = applied(`activity of ${failing} failed`);
    // The emptying follows a settle answering `review`.
    const settle = failing === 'empty' ? { value: { outcome: 'review' } } : ANSWERS.settle;
    const { steps, end } = dispatchingRun(decisions, { ...ANSWERS, settle, [failing]: { failure } });
    assert.equal(steps.at(-1), failing, `a failed ${failing} is the last step`);
    assert.deepEqual(end, { step: 'throw', failure }, `a failed ${failing} fails the run`);
  }
});

/** What a maker's or a judge's settle answers of its usage-limit hold, as `limitHeld` in `src/scheduling/activities.mjs` names each, or none for no limit. */
const LIMIT_HOLDS = Object.freeze([undefined, 'closed', 'unrecorded', 'unknown', 'unsaved']);

/** The holds whose closer was saved, recorded or not, which a notice is owed for ("A provider's usage limit", step 4). */
const NOTICED = Object.freeze(['closed', 'unrecorded']);

/**
 * The failure a maker's or a judge's usage-limit hold that did not stand whole is reported with, by
 * what its settle said of it, `whose` naming whose dispatch it was: card #2128's "The failure cells",
 * worded as `UNHELD` words a routed role's.
 */
const limitUnheld = (whose) => ({
  unrecorded: [FAILURE_TYPES.unrecorded, `card #12's ${whose} was stopped at a usage limit, and the closer of its hold was saved, but the event sink refused its admission.close record`],
  unknown: [FAILURE_TYPES.failed, `card #12's ${whose} was stopped at a usage limit, and whether the closer of its hold was saved cannot be told, so admission may be open; the worker's log holds why`],
  unsaved: [FAILURE_TYPES.failed, `card #12's ${whose} was stopped at a usage limit, and the closer of its hold was not saved, so admission may be open; the worker's log holds why`],
});

/** What `end`, a run's end, reports of a failure: its type, its message and whether it is retried, once it is shown to throw. */
const reported = (end) => {
  assert.equal(end.step, 'throw', `the run ends rejected, not ${JSON.stringify(end)}`);
  return [end.failure.type, end.failure.message, end.failure.nonRetryable];
};

test('P4, a usage limit: a judge\'s try answers the hold its settle answered, settled after its dispatch or after the Service ended it, and is not rejected', () => {
  for (const held of LIMIT_HOLDS) {
    for (const ended of [false, true]) {
      const hold = held === undefined ? {} : { held };
      const answers = {
        prepareWorkspace: { outcome: 'made' },
        // A dispatch the Service ended is settled in the workflow's `dispatched`, which answers what that settle came to.
        dispatchRole: { outcome: 'ran', ...(ended ? { ended: 'HEARTBEAT', ...hold } : {}) },
        settleJudge: { outcome: 'ran', ...hold },
      };
      const { steps, end } = drive((sofar) => judgingNext({ steps: [], done: sofar }), (step) => ({ value: answers[step.step] }));
      const at = `held ${held ?? 'none'}, ended ${ended}`;
      assert.deepEqual(steps, ['prepareWorkspace', 'dispatchRole', ...(ended ? [] : ['settleJudge'])], `${at}: the steps`);
      assert.deepEqual(end, { step: 'return', answer: { outcome: 'ran', ...(ended ? { ended: 'HEARTBEAT' } : {}), ...hold } }, `${at}: the try answers the hold`);
    }
  }
});

test('P7, a usage limit: a panel owes a hold notice where any judge\'s settle answered a hold whose closer was saved, recorded or not, and not for one not saved or not known to be', () => {
  for (const decision of [{ action: 'hold' }, { action: 'move' }]) {
    for (const heldTry of [false, true]) {
      for (const held of LIMIT_HOLDS) {
        for (const at of [0, 1]) {
          const tries = [{ value: { outcome: heldTry ? 'held' : 'ran' } }, { value: { outcome: 'ran' } }, { failure: applied() }];
          if (held !== undefined) tries[at] = { value: { ...tries[at].value, held } };
          const where = `decision ${decision.action}, a try held ${heldTry}, limit ${held ?? 'none'} on try ${at}`;
          assert.equal(noticeOwed({ decision, tries, failures: [] }), decision.action === 'hold' || heldTry || NOTICED.includes(held), where);
        }
      }
    }
  }
});

test('P6, a usage limit: a panel whose judge\'s hold did not stand whole ends rejected with that hold\'s failure first, a refused record ahead of another, whichever judge held it, once it has done all it would do with no limit, a notice owed only for the limit that failed ends as it would with no limit, and a cancelled notice ends it cancelled', () => {
  const UNHELD_JUDGE = limitUnheld('judge');
  let cases = 0;
  for (const held of LIMIT_HOLDS) {
    // No second judge (`null`), or a second whose own hold, after the owner's `resume` removed the first's closer, came to any of the holds.
    for (const second of [null, ...LIMIT_HOLDS]) {
      for (const judgeFailed of [false, true]) {
        for (const decided of ['hold', 'move', 'escalate']) {
          for (const noticeCame of ['opened', 'failed', 'cancelled']) {
            for (const ended of [false, true]) {
              cases += 1;
              const holdOf = (each) => (each === undefined ? {} : { held: each });
              const tries = [{ value: { outcome: 'ran', ...holdOf(held), ...(ended ? { ended: 'START_TO_CLOSE' } : {}) } }, ...(second === null ? [] : [{ value: { outcome: 'ran', ...holdOf(second) } }]), ...(judgeFailed ? [keptFailure('judge 3', false)] : [])];
              const holds = [held, second].filter((each) => each !== undefined && each !== null);
              // The hold the run reports: a refused record ahead of any other, then the first not whole.
              const unwhole = holds.find((each) => each === 'unrecorded') ?? holds.find((each) => each !== 'closed');
              const decision = { action: decided, code: 'c' };
              const notice = noticeCame === 'opened' ? { value: { outcome: 'opened' } } : keptFailure('the notice', noticeCame === 'cancelled');
              const noticeFails = noticeCame !== 'opened';
              const sources = { decide: { value: decision }, escalate: { value: { action: 'escalate', outcome: 'routed', to: 'owner' } }, notice };
              const { steps, end } = drive((sofar) => panelNext({ card: 12, tries, done: sofar, cancelled: false, run: RUN }), (step) => sources[step.step]);
              const at = `held ${held ?? 'none'}, second ${second === null ? 'no judge' : second ?? 'none'}, a judge failed ${judgeFailed}, decided ${decided}, notice ${noticeCame}, ended ${ended}`;
              // The rule: `decide`, the escalation, then a notice where a hold was decided or a limit's closer saved.
              const owed = decided === 'hold' || holds.some((each) => NOTICED.includes(each));
              assert.deepEqual(steps, ['decide', ...(decided === 'escalate' ? ['escalate'] : []), ...(owed ? ['notice'] : [])], `${at}: the steps`);
              // Then a cancelled notice ahead of all, the hold not whole, a judge's failure, and a failed notice only where a decided hold owed it.
              const kept = owed && noticeCame === 'cancelled' ? ['cancelled'] : [
                ...(unwhole !== undefined ? ['limit'] : []),
                ...(judgeFailed ? ['judge'] : []),
                ...(noticeFails && decided === 'hold' ? ['notice'] : []),
              ];
              if (kept[0] === 'cancelled') assert.deepEqual(end, { step: 'throw', failure: notice.failure }, `${at}: the notice's cancellation`);
              else if (kept[0] === 'limit') assert.deepEqual(reported(end), [...UNHELD_JUDGE[unwhole], true], `${at}: the hold's failure first`);
              else if (kept[0] === 'judge') assert.deepEqual(end, { step: 'throw', failure: tries.at(-1).failure }, `${at}: the judge's failure`);
              else if (kept[0] === 'notice') assert.deepEqual(end, { step: 'throw', failure: notice.failure }, `${at}: the decided hold's failed notice`);
              else if (ended) assert.equal(end.failure?.type, FAILURE_TYPES.ended, `${at}: the start-to-close timeout's typed failure`);
              else {
                const answer = { hold: { ...decision, outcome: 'opened' }, move: decision, escalate: sources.escalate.value }[decided];
                assert.deepEqual(end, { step: 'return', answer: noticeFails && decided === 'hold' ? undefined : answer }, `${at}: the answer it gives with no limit`);
              }
            }
          }
        }
      }
    }
  }
  assert.equal(cases, LIMIT_HOLDS.length * (LIMIT_HOLDS.length + 1) * 2 * 3 * 3 * 2, 'every combination ran');
});

// The break: a hold of L2's whose admission.close record was refused (#2109) is read as a usage limit's,
// so the run reports a limit no provider set, or a usage limit's hold is lost beside L2's.
test('P6, a usage limit beside #2109\'s refused hold record: a panel reports a cancelled notice first, then L2\'s refused record in its own wording, then a judge\'s usage-limit hold not whole, then a failed notice a hold of L2\'s owed', () => {
  const UNHELD_JUDGE = limitUnheld('judge');
  // #2109's tries: one that ran, one L2 held with its record made, one L2 held with its record refused.
  const L2_TRIES = { ran: { outcome: 'ran' }, held: { outcome: 'held' }, refused: { outcome: 'held', held: 'unrecorded' } };
  let cases = 0;
  for (const [l2, l2Try] of Object.entries(L2_TRIES)) {
    for (const held of LIMIT_HOLDS) {
      for (const limitFirst of [false, true]) {
        for (const decided of ['hold', 'move']) {
          for (const noticeCame of ['opened', 'failed', 'cancelled']) {
            cases += 1;
            const limited = { value: { outcome: 'ran', ...(held === undefined ? {} : { held }) } };
            const tries = limitFirst ? [limited, { value: l2Try }] : [{ value: l2Try }, limited];
            const decision = { action: decided, code: 'c' };
            const notice = noticeCame === 'opened' ? { value: { outcome: 'opened' } } : keptFailure('the notice', noticeCame === 'cancelled');
            const sources = { decide: { value: decision }, notice };
            const { steps, end } = drive((sofar) => panelNext({ card: 12, tries, done: sofar, cancelled: false, run: RUN }), (step) => sources[step.step]);
            const at = `L2's try ${l2}, limit ${held ?? 'none'}, limit first ${limitFirst}, decided ${decided}, notice ${noticeCame}`;
            const heldOwed = decided === 'hold' || l2 !== 'ran';
            const owed = heldOwed || NOTICED.includes(held);
            assert.deepEqual(steps, ['decide', ...(owed ? ['notice'] : [])], `${at}: the steps`);
            if (owed && noticeCame === 'cancelled') assert.deepEqual(end, { step: 'throw', failure: notice.failure }, `${at}: the notice's cancellation`);
            else if (l2 === 'refused') {
              assert.equal(end.step, 'throw', at);
              assert.deepEqual([end.failure.type, end.failure.nonRetryable], [FAILURE_TYPES.unrecorded, true], `${at}: one event-refused failure`);
              assert.ok(end.failure.message.includes(RUN) && end.failure.message.includes('admission.close'), `${at}: #2109's wording: ${end.failure.message}`);
              assert.ok(!end.failure.message.includes('usage limit'), `${at}: not worded as a usage limit: ${end.failure.message}`);
            } else if (held !== undefined && held !== 'closed') assert.deepEqual(reported(end), [...UNHELD_JUDGE[held], true], `${at}: the limit's hold not whole`);
            else if (owed && noticeCame === 'failed' && heldOwed) assert.deepEqual(end, { step: 'throw', failure: notice.failure }, `${at}: the failed notice a hold of L2's owed`);
            // Here a decided hold's notice was given, since one that failed or was cancelled ended the run above.
            else assert.deepEqual(end, { step: 'return', answer: decided === 'hold' ? { ...decision, outcome: 'opened' } : decision }, `${at}: the answer`);
          }
        }
      }
    }
  }
  assert.equal(cases, 3 * LIMIT_HOLDS.length * 2 * 2 * 3, 'every combination ran');
});

// The break: a judge's settle that left as its refused admission.close record is reported behind an
// earlier judge's ordinary failure, or ahead of a cancellation.
test('P6, a usage limit: a judge\'s failure that is a refused record is reported ahead of an earlier judge\'s failure, and a cancellation ahead of it', () => {
  const refused = { failure: ApplicationFailure.create({ message: 'the refused record', type: FAILURE_TYPES.unrecorded, nonRetryable: true }), cancellation: false };
  for (const [earlier, expected] of [[keptFailure('judge 1', false), refused], [keptFailure('judge 1', true), undefined]]) {
    const end = drive((sofar) => panelNext({ card: 12, tries: [earlier, refused], done: sofar, cancelled: false, run: RUN }), () => ({ value: { action: 'move', code: 'c' } })).end;
    assert.deepEqual(end, { step: 'throw', failure: (expected ?? earlier).failure }, `the earlier judge ${earlier.cancellation ? 'cancelled' : 'failed'}`);
  }
});

test('P6, a usage limit: a cancellation kept is reported ahead of a judge\'s hold not whole', () => {
  const cancelled = keptFailure('decide', true);
  const end = drive((sofar) => panelNext({ card: 12, tries: [{ value: { outcome: 'ran', held: 'unrecorded' } }], done: sofar, cancelled: false, run: RUN }), () => cancelled).end;
  assert.deepEqual(end, { step: 'throw', failure: cancelled.failure });
});

/** `dispatchingRun` for card #12, whose number the failure of a hold not whole names. */
function limitedRun(decisions, answers) {
  let decided = 0;
  return drive((done) => dispatchingNext({ card: 12, done }), (step) => {
    if (step.step !== 'decide') return answers[step.step] ?? { value: { outcome: `${step.step} answered` } };
    decided += 1;
    return { value: decisions[decided - 1] ?? WAIT };
  });
}

test('S3 and S4, a usage limit: the maker\'s settle answering a hold whose closer was saved has the hold\'s notice next, a cancelled notice ends the run cancelled, and otherwise one not whole has the run rejected with its failure where it would otherwise return, whether the notice was given or failed', () => {
  const UNHELD_MAKER = limitUnheld('maker');
  let cases = 0;
  for (const held of LIMIT_HOLDS) {
    for (const outcome of ['review', 'escalate', 'finished']) {
      for (const noticeCame of ['opened', 'failed', 'cancelled']) {
        cases += 1;
        const decision = { action: 'dispatch', code: 'd' };
        const limitNotice = noticeCame === 'opened' ? { value: { outcome: 'opened' } } : keptFailure('the notice', noticeCame === 'cancelled');
        const answers = { ...ANSWERS, settle: { value: { outcome, ...(held === undefined ? {} : { held }) } }, limitNotice };
        const { steps, end } = limitedRun([decision], answers);
        const at = `held ${held ?? 'none'}, outcome ${outcome}, notice ${noticeCame}`;
        // A cancelled notice fails the run, so no step follows it.
        const cancelled = NOTICED.includes(held) && noticeCame === 'cancelled';
        const after = cancelled ? [] : { review: ['empty', 'decide'], escalate: ['escalate'], finished: [] }[outcome];
        assert.deepEqual(steps, ['decide', 'claim', 'dispatch', 'settle', ...(NOTICED.includes(held) ? ['limitNotice'] : []), ...after], `${at}: the steps`);
        if (cancelled) assert.deepEqual(end, { step: 'throw', failure: limitNotice.failure }, `${at}: the notice's cancellation`);
        else if (held !== undefined && held !== 'closed') assert.deepEqual(reported(end), [...UNHELD_MAKER[held], true], `${at}: the hold's failure, where the run would return`);
        else {
          const answer = { review: { ...WAIT, to: 'review' }, escalate: ANSWERS.escalate.value, finished: { ...decision, outcome, to: 'coding' } }[outcome];
          assert.deepEqual(end, { step: 'return', answer }, `${at}: the answer it gives with no limit`);
        }
      }
    }
  }
  assert.equal(cases, LIMIT_HOLDS.length * 3 * 3, 'every combination ran');
});

// A maker's settle answering `review` has `decide` asked again, which may dispatch a maker again; that
// maker's close, after the owner's `resume`, is its own, so it may not stand whole where the first did.
test('S3 and S4, a usage limit: two makers\' settles in one run report a refused record ahead of another hold not whole, then the first not whole, in either order, and the notice comes once', () => {
  const UNHELD_MAKER = limitUnheld('maker');
  let cases = 0;
  for (const first of LIMIT_HOLDS) {
    for (const second of LIMIT_HOLDS) {
      cases += 1;
      const holdOf = (held) => (held === undefined ? {} : { held });
      const settles = [{ value: { outcome: 'review', ...holdOf(first) } }, { value: { outcome: 'finished', ...holdOf(second) } }];
      const decision = { action: 'dispatch', code: 'd' };
      let settled = 0;
      const run = drive((done) => dispatchingNext({ card: 12, done }), (step) => {
        if (step.step === 'settle') { settled += 1; return settles[settled - 1]; }
        if (step.step === 'decide') return { value: settled < 2 ? decision : WAIT };
        return { ...ANSWERS, limitNotice: { value: { outcome: 'opened' } } }[step.step] ?? { value: { outcome: `${step.step} answered` } };
      });
      const at = `holds ${first ?? 'none'} then ${second ?? 'none'}`;
      assert.equal(run.steps.filter((each) => each === 'settle').length, 2, `${at}: the premise, two makers settled`);
      const holds = [first, second].filter((each) => each !== undefined);
      const noticed = holds.some((each) => NOTICED.includes(each));
      assert.equal(run.steps.filter((each) => each === 'limitNotice').length, noticed ? 1 : 0, `${at}: the notice once, for the first saved closer`);
      const unwhole = holds.find((each) => each === 'unrecorded') ?? holds.find((each) => each !== 'closed');
      if (unwhole !== undefined) assert.deepEqual(reported(run.end), [...UNHELD_MAKER[unwhole], true], `${at}: the hold's failure`);
      else assert.equal(run.end.step, 'return', `${at}: the answer it gives with no limit`);
    }
  }
  assert.equal(cases, LIMIT_HOLDS.length * LIMIT_HOLDS.length, 'every combination ran');
});

test('S3 and S4, a usage limit: the maker\'s hold not whole is reported ahead of a later step\'s failure, and a cancellation ahead of it', () => {
  const settle = { value: { outcome: 'escalate', held: 'unsaved' } };
  const failed = keptFailure('the escalation', false);
  const ahead = limitedRun([{ action: 'settled' }], { ...ANSWERS, settle, escalate: failed }).end;
  assert.deepEqual(reported(ahead), [...limitUnheld('maker').unsaved, true], 'the hold\'s failure ahead of the escalation\'s');
  const cancelling = keptFailure('the escalation', true);
  assert.deepEqual(limitedRun([{ action: 'settled' }], { ...ANSWERS, settle, escalate: cancelling }).end, { step: 'throw', failure: cancelling.failure }, 'a cancellation ahead of it');
});

test('P3, a usage limit: a judge\'s dispatch the Service ended by a timeout answers its settle\'s outcome and usage-limit hold beside the timeout type, and nothing else of the settle', () => {
  for (const held of LIMIT_HOLDS) {
    for (const ended of ['HEARTBEAT', 'START_TO_CLOSE']) {
      for (const outcome of ['ran', 'escalate', 'left']) {
        const settled = { outcome, finished: true, ...(held === undefined ? {} : { held }) };
        assert.deepEqual(endedTry(settled, ended), { outcome, ended, ...(held === undefined ? {} : { held }) }, `held ${held ?? 'none'}, ended ${ended}, outcome ${outcome}`);
      }
    }
  }
});

// Card #2205's "The panel cells": a judge's refused admission.close record, however it arrives, is the
// recording halt, so the panel reports it ahead of another judge's usage-limit close not whole, and a
// cancellation kept ahead of both.
const REFUSED_DECIDE = Object.freeze({ action: 'move', code: 'c' });

/** A failure typed `event-refused`, as a judge's settle or `decide` rejects with one once a record was refused. */
const refusal = (from) => ({ failure: ApplicationFailure.create({ message: `${from}'s admission.close record was refused`, type: FAILURE_TYPES.unrecorded, nonRetryable: true }), cancellation: false });

/**
 * Each case of "The panel cells": the judges' `tries`, `decide`'s answer, and `refused`, the failure
 * the refusal arrived as where it arrived as one. Where the refusal is a try or a settle's, two
 * judges, the refusing judge first and second, and three, the refusing judge last after `unsaved`
 * and `unknown`; where it is `decide`'s, two judges, the close not whole first and second beside a
 * judge answering no hold.
 */
function panelCells() {
  const cells = [];
  const closeOf = (held) => ({ value: { outcome: 'ran', held } });
  for (const arrives of ['a returned try', 'a rejected settle', 'decide']) {
    for (const other of ['unknown', 'unsaved']) {
      const refused = arrives === 'a returned try' ? undefined : refusal(arrives);
      const refusing = arrives === 'a returned try' ? closeOf('unrecorded') : refused;
      if (arrives === 'decide') {
        for (const tries of [[closeOf(other), { value: { outcome: 'ran' } }], [{ value: { outcome: 'ran' } }, closeOf(other)]]) cells.push({ arrives, other, tries, decided: refused, refused, order: tries[0].value.held === undefined ? 'second' : 'first' });
        continue;
      }
      const decided = { value: REFUSED_DECIDE };
      cells.push({ arrives, other, tries: [refusing, closeOf(other)], decided, refused, order: 'refusing first' });
      cells.push({ arrives, other, tries: [closeOf(other), refusing], decided, refused, order: 'refusing second' });
      cells.push({ arrives, other, tries: [closeOf('unsaved'), closeOf('unknown'), refusing], decided, refused, order: 'refusing last of three' });
    }
  }
  return cells;
}

// proves R-RECORD-9
test('#2205, the panel cells: a judge\'s refused admission.close record, returned as its try\'s hold, rejected as its settle or as `decide`, is reported ahead of another judge\'s usage-limit close not whole, in each panel order', () => {
  let cases = 0;
  for (const { arrives, other, tries, decided, refused, order } of panelCells()) {
    cases += 1;
    const at = `${arrives}, the other ${other}, ${order}`;
    const { end } = drive((sofar) => panelNext({ card: 12, tries, done: sofar, cancelled: false, run: RUN }), (step) => ({ decide: decided, notice: { value: { outcome: 'opened' } } })[step.step]);
    assert.equal(reported(end)[0], FAILURE_TYPES.unrecorded, `${at}: rejected with event-refused`);
    if (refused !== undefined) assert.equal(end.failure, refused.failure, `${at}: the refusal as it arrived`);
  }
  assert.equal(cases, 2 * 3 * 2 + 2 * 2, 'every row in each order ran');
});

// proves R-RECORD-9
test('#2205, the panel cells: with a cancellation kept, from a cancelled judge\'s try, `decide`, the escalation\'s write or the notice, the run ends cancelled ahead of the refusal and the close not whole', () => {
  let cases = 0;
  for (const { arrives, other, tries, decided, order } of panelCells()) {
    const sources = arrives === 'decide' ? ['a judge'] : ['a judge', 'decide', 'the escalation', 'the notice'];
    for (const source of sources) {
      cases += 1;
      const cancelled = keptFailure(source, true);
      const decision = source === 'the escalation' ? { action: 'escalate', code: 'c' } : source === 'the notice' ? { action: 'hold', code: 'c' } : REFUSED_DECIDE;
      const answers = {
        decide: source === 'decide' ? cancelled : arrives === 'decide' ? decided : { value: decision },
        escalate: source === 'the escalation' ? cancelled : { value: { action: 'escalate', outcome: 'routed', to: 'owner' } },
        notice: source === 'the notice' ? cancelled : { value: { outcome: 'opened' } },
      };
      const judged = source === 'a judge' ? [...tries, cancelled] : tries;
      const { steps, end } = drive((sofar) => panelNext({ card: 12, tries: judged, done: sofar, cancelled: false, run: RUN }), (step) => answers[step.step]);
      const at = `${arrives}, the other ${other}, ${order}, cancelled by ${source}`;
      if (source === 'the escalation') assert.ok(steps.includes('escalate'), `${at}: the premise, the escalation written`);
      if (source === 'the notice') assert.ok(steps.includes('notice'), `${at}: the premise, the notice given`);
      assert.deepEqual(end, { step: 'throw', failure: cancelled.failure }, `${at}: ended as cancelled`);
    }
  }
  assert.equal(cases, 2 * 3 * 2 * 4 + 2 * 2, 'every row with each cancellation ran');
});

// Card #2205's "The routed role's cells": a routed role tried more than once reports a refused record,
// then the first close not whole, then a close that stood, and has the notice where any try's closer was saved.
const REFUSED_SETTLE = refusal('the routed role\'s settle');
const FAILED_STEP = keptFailure('a later try\'s dispatch', false);

/** Each row of "The routed role's cells": the tries' holds in order, a step's failure for a try that rejected, and the run and notice it gives. */
const ROUTED_ROWS = Object.freeze([
  { holds: ['closed', 'unsaved'], run: 'unsaved', notice: true },
  { holds: ['closed', 'unknown'], run: 'unknown', notice: true },
  { holds: ['unsaved', 'closed'], run: 'unsaved', notice: true },
  { holds: ['unknown', 'unsaved'], run: 'unknown', notice: false },
  { holds: ['unsaved', 'unknown'], run: 'unsaved', notice: false },
  { holds: ['unsaved', 'unrecorded'], run: 'unrecorded', notice: true },
  { holds: ['unknown', 'unrecorded'], run: 'unrecorded', notice: true },
  { holds: ['unrecorded', 'unsaved'], run: 'unrecorded', notice: true },
  { holds: ['unrecorded', 'closed'], run: 'unrecorded', notice: true },
  { holds: ['unsaved', REFUSED_SETTLE], run: REFUSED_SETTLE, notice: false },
  { holds: ['unrecorded', FAILED_STEP], run: 'unrecorded', notice: true },
  { holds: ['closed', 'closed'], run: undefined, notice: true },
]);

/**
 * Drives `escalationNext` for card #12 through a role routed and tried once for each of `holds`: a
 * hold its settle answers, the last settle answering `last`; `REFUSED_SETTLE` a settle rejected, and
 * `FAILED_STEP` a dispatch rejected. The owner's escalation answers `owner` and the notice `notice`.
 */
function routedRun(holds, { last = 'review', owner = { value: { outcome: 'placed' } }, notice = { value: { outcome: 'opened' } } } = {}) {
  let tried = 0;
  return drive((done) => escalationNext({ card: 12, decision: { action: 'escalate', code: 'c' }, placed: { to: 'coding' }, done }), (step) => {
    if (step.step === 'write') return { value: { outcome: 'routed', role: 'pm', round: 1 } };
    if (step.step === 'prepare') { tried += 1; return { value: { outcome: 'made' } }; }
    const held = holds[tried - 1];
    if (step.step === 'dispatch') return held === FAILED_STEP ? FAILED_STEP : { value: { outcome: 'ran' } };
    if (step.step === 'settle') return held === REFUSED_SETTLE ? REFUSED_SETTLE : { value: { outcome: tried < holds.length ? 'again' : last, held } };
    return { owner, notice }[step.step];
  });
}

/** What a row's `run` reports: the hold's failure, or the failure a try rejected with. */
const routedFailure = (run) => (typeof run === 'string' ? UNHELD[run] : [run.failure.type, run.failure.message]);

// proves R-RECORD-9
test('#2205, the routed role\'s cells: tries ending event-refused report the refused record ahead of a close not whole and of a later try\'s failure, however the refusal arrives', () => {
  const rows = ROUTED_ROWS.filter(({ run }) => run !== undefined && routedFailure(run)[0] === FAILURE_TYPES.unrecorded);
  assert.equal(rows.length, 6, 'the premise: six rows end event-refused');
  for (const { holds, run } of rows) {
    const { steps, end } = routedRun(holds);
    const at = `holds ${holds.map((each) => (typeof each === 'string' ? each : each.failure.type)).join(', ')}`;
    assert.equal(steps.filter((each) => each === 'settle' || each === 'dispatch').length >= holds.length, true, `${at}: the premise, every try reached`);
    assert.deepEqual(reported(end).slice(0, 2), routedFailure(run), `${at}: rejected with event-refused`);
  }
});

// proves R-FAIL-9
test('#2205, the routed role\'s cells: tries ending otherwise report the first close not whole ahead of one that stood, and end as with no limit where each stood', () => {
  const rows = ROUTED_ROWS.filter(({ run }) => run === undefined || routedFailure(run)[0] !== FAILURE_TYPES.unrecorded);
  assert.equal(rows.length, 6, 'the premise: six rows end otherwise');
  for (const { holds, run } of rows) {
    const { end } = routedRun(holds);
    const at = `holds ${holds.join(', ')}`;
    if (run === undefined) assert.deepEqual(end, { step: 'return', answer: { action: 'escalate', code: 'c', to: 'coding', outcome: 'review' } }, `${at}: as with no limit`);
    else assert.deepEqual(reported(end).slice(0, 2), routedFailure(run), `${at}: rejected with activity-failed`);
  }
});

// proves R-FAIL-9
test('#2205, the routed role\'s cells: the notice step is taken where any try\'s settle answered `closed` or `unrecorded`, and a cancellation kept, the owner\'s escalation\'s or the notice\'s, ends the run cancelled', () => {
  for (const { holds, notice } of ROUTED_ROWS) {
    const at = `holds ${holds.map((each) => (typeof each === 'string' ? each : each.failure.type)).join(', ')}`;
    assert.equal(routedRun(holds).steps.includes('notice'), notice, `${at}: the notice step`);
    const reaches = !holds.some((each) => typeof each !== 'string');
    // The owner's escalation, where the last try's settle escalates.
    if (reaches) {
      const cancelled = keptFailure('the owner\'s escalation', true);
      const { steps, end } = routedRun(holds, { last: 'escalate', owner: cancelled });
      assert.ok(steps.includes('owner'), `${at}: the premise, the owner's escalation`);
      assert.equal(steps.includes('notice'), notice, `${at}, the owner's escalation cancelled: the notice step`);
      assert.deepEqual(end, { step: 'throw', failure: cancelled.failure }, `${at}: ended as cancelled by the owner's escalation`);
    }
    if (notice) {
      const cancelled = keptFailure('the notice', true);
      assert.deepEqual(routedRun(holds, { notice: cancelled }).end, { step: 'throw', failure: cancelled.failure }, `${at}: ended as cancelled by the notice`);
    }
  }
});

// proves R-WORK-20
test('a panel whose decide answers judge again, a dead engine\'s judge dispatch left unsettled at a start that took the claim up, runs the panel again with that answer, and the run returns the later panel\'s answer', () => {
  const first = { action: 'judge', code: 'judges-owed', judges: [{ role: 'reviewer', steps: [] }] };
  const again = { action: 'judge', code: 'judges-owed', judges: [{ role: 'reviewer', steps: [] }], round: 2 };
  const settled = { action: 'ignore', code: 'judges-settled' };
  let panels = 0;
  const { steps, done, end } = drive((sofar) => dispatchingNext({ done: sofar }), (step) => {
    if (step.step === 'decide') return { value: first };
    if (step.step === 'panel') { panels += 1; return { value: panels === 1 ? again : settled }; }
    return { value: { outcome: 'moved', to: 'review' } };
  });
  assert.deepEqual(steps, ['decide', 'claim', 'panel', 'panel']);
  assert.deepEqual(done[3].decision, again, 'the second panel is handed the answer the first panel ended on');
  assert.deepEqual(end, { step: 'return', answer: { ...settled, to: 'review' } }, 'the claim\'s placement rides on the later panel\'s answer');
});
