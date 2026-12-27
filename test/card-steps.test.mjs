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

import { acted, decideNoticeOwed, dispatchFailed, escalationNext, judgeFinished, judgingNext, noticeOwed, panelNext, pastEmptying, retryNext, timeoutOf } from '../src/scheduling/card-steps.mjs';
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

test('P4: a judge\'s try returns at a workspace not made, at a withheld step, or after a dispatch that did not run or that the Service ended, and otherwise has the judge\'s settle scheduled', () => {
  for (const made of [true, false]) {
    for (const count of [0, 1, 2]) {
      for (const withheld of listsOf([false, true], count)) {
        for (const ran of [true, false]) {
          for (const ended of [false, true]) {
            const steps = ['lint', 'test'].slice(0, count);
            const answers = {
              prepareWorkspace: { outcome: made ? 'made' : 'left' },
              dispatchRole: { outcome: ran ? 'ran' : 'left', ...(ended ? { ended: 'START_TO_CLOSE' } : {}) },
              settleJudge: { outcome: 'ran', verdict: 'read' },
            };
            const { steps: ranSteps, done, end } = drive((sofar) => judgingNext({ steps, done: sofar }), (step) => ({
              value: step.step === 'dispatchStep' ? { outcome: withheld[steps.indexOf(step.name)] ? 'withheld' : 'ran', step: step.name } : answers[step.step],
            }));
            const at = `made ${made}, steps withheld ${JSON.stringify(withheld)}, ran ${ran}, ended ${ended}`;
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

test('P5: where no first try failed or escalated, each judge whose first try L2 has tried once more is tried again, one at a time in the panel\'s order, until a retry fails', () => {
  for (const size of [1, 2, 3]) {
    for (const firstOutcomes of listsOf(['rejected', 'escalate', 'again', 'held', 'ran'], size)) {
      const again = firstOutcomes.flatMap((outcome, at) => (outcome === 'again' ? [at] : []));
      for (const retriesRejected of listsOf([false, true], again.length)) {
        const firsts = firstOutcomes.map((outcome) => (outcome === 'rejected' ? { failure: applied() } : { value: { outcome } }));
        const retried = [];
        // A retry not rejected answers `escalate`, which stops no later retry, as a first try's does.
        for (let at = retryNext(firsts, retried); at !== undefined; at = retryNext(firsts, retried)) {
          assert.ok(retried.length < size, 'no judge is tried a third time');
          const rejected = retriesRejected[again.indexOf(at)];
          retried.push({ at, ...(rejected ? { failure: applied() } : { value: { outcome: 'escalate' } }) });
        }
        const at = `first tries ${firstOutcomes.join(',')}, retries rejected ${JSON.stringify(retriesRejected)}`;
        // The rule: none where any first try failed or escalated; otherwise each `again` in order, through the first retry that fails.
        const interrupted = firstOutcomes.some((outcome) => outcome === 'rejected' || outcome === 'escalate');
        const stop = retriesRejected.indexOf(true);
        const expected = interrupted ? [] : again.slice(0, stop === -1 ? again.length : stop + 1);
        assert.deepEqual(retried.map((each) => each.at), expected, at);
      }
    }
  }
});

test('P7: a panel owes a hold notice where L2 decided a hold, any try held, or any kept failure carries the hold-saved mark, and not for a failure that only words one', () => {
  for (const decision of [{ action: 'hold' }, { action: 'move' }, undefined]) {
    for (const held of [false, true]) {
      for (const [kept, saved] of [[[], false], [[applied()], false], [[worded()], false], [[applied(), marked()], true]]) {
        const tries = [{ value: { outcome: 'ran' } }, { value: { outcome: held ? 'held' : 'again' } }, { failure: applied() }];
        const at = `decision ${decision?.action ?? 'none'}, held ${held}, kept ${kept.length} with mark ${saved}`;
        assert.equal(noticeOwed({ decision, tries, failures: kept }), decision?.action === 'hold' || held || saved, at);
      }
    }
  }
});

/** A kept failure, as the workflow hands one: `{ failure, cancellation }`, a cancellation where `cancelling` says. */
const keptFailure = (from, cancelling) => {
  const failure = cancelling ? new CancelledFailure(`${from} was cancelled`) : applied(`activity of ${from} failed`);
  return { failure, cancellation: cancelling };
};

test('P6: a panel asks `decide` unless a judge failed in a cancelled run, writes the escalation L2 answers, gives a hold notice where L2 decided a hold or a try held, joins a hold\'s notice to its answer, and ends with the first cancellation kept, else the first failure kept, else a start-to-close timeout\'s typed failure, else the answer', () => {
  const FAILS = [false, true].map((cancelling) => ({ fails: true, cancelling }));
  const DECIDES = [...FAILS, { action: 'escalate' }, { action: 'hold' }, { action: 'move' }];
  let cases = 0;
  for (const held of [false, true]) {
    for (const judges of [0, 1, 2, 3]) {
      for (const judgesCancelling of listsOf([false, true], judges)) {
        for (const decide of DECIDES) {
          const owed = held || decide.action === 'hold';
          for (const escalation of decide.action === 'escalate' ? [...FAILS, { fails: false }] : [undefined]) {
            for (const notice of owed ? [...FAILS, { fails: false }] : [undefined]) {
              const keptCount = judges + [decide, escalation, notice].filter((each) => each?.fails).length;
              if (keptCount > 3) continue;
              for (const cancelled of [false, true]) {
                for (const ended of [false, true]) {
                  cases += 1;
                  const judged = judgesCancelling.map((cancelling, at) => keptFailure(`judge ${at}`, cancelling));
                  const tries = [...judged, { value: { outcome: held ? 'held' : 'ran', ...(ended ? { ended: 'START_TO_CLOSE' } : {}) } }];
                  const decision = decide.fails ? undefined : { action: decide.action, code: 'c' };
                  const sources = {
                    decide: decide.fails ? keptFailure('decide', decide.cancelling) : { value: decision },
                    escalate: escalation?.fails ? keptFailure('the escalation', escalation.cancelling) : { value: { action: 'escalate', outcome: 'routed', to: 'owner' } },
                    notice: notice?.fails ? keptFailure('the notice', notice.cancelling) : { value: { outcome: 'opened' } },
                  };
                  const { steps, done, end } = drive((sofar) => panelNext({ tries, done: sofar, cancelled, run: RUN }), (step) => sources[step.step]);
                  const at = `try held ${held}, judges failed ${JSON.stringify(judgesCancelling)}, decide ${JSON.stringify(decide)}, escalation ${JSON.stringify(escalation)}, notice ${JSON.stringify(notice)}, cancelled ${cancelled}, ended ${ended}`;
                  if (judges > 0 && cancelled) {
                    assert.deepEqual(steps, [], `${at}: decide not asked`);
                    assert.ok(end.step === 'throw' && end.failure instanceof CancelledFailure, `${at}: the run's cancellation`);
                    assert.equal(end.failure.message, `${RUN} was cancelled, and each of its judges' dispatches has settled`, at);
                    continue;
                  }
                  const expectedSteps = ['decide', ...(decide.action === 'escalate' ? ['escalate'] : []), ...(owed ? ['notice'] : [])];
                  assert.deepEqual(steps, expectedSteps, `${at}: the steps`);
                  if (decide.action === 'escalate') assert.deepEqual(done[1].decision, decision, `${at}: the escalation written is L2's`);
                  const kept = [...judged, ...expectedSteps.map((step) => sources[step]).filter((each) => each.failure !== undefined)];
                  if (kept.length > 0) {
                    const first = kept.find((each) => each.cancellation) ?? kept[0];
                    assert.deepEqual(end, { step: 'throw', failure: first.failure }, `${at}: the first cancellation kept, else the first failure`);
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
      }
    }
  }
  assert.ok(cases > 100, `every combination ran: ${cases}`);
});

/** The failure a routed role's hold that did not stand whole is reported with, by what its settle said of it, as `R-RECORD-9` and "A provider's usage limit" word it. */
const UNHELD = {
  unrecorded: [FAILURE_TYPES.unrecorded, 'card #12\'s routed role was stopped at a usage limit, and the closer of its hold was saved, but the event sink refused its admission.close record'],
  unknown: [FAILURE_TYPES.failed, 'card #12\'s routed role was stopped at a usage limit, and whether the closer of its hold was saved cannot be told, so admission may be open; the worker\'s log holds why'],
  unsaved: [FAILURE_TYPES.failed, 'card #12\'s routed role was stopped at a usage limit, and the closer of its hold was not saved, so admission may be open; the worker\'s log holds why'],
};

test('P8: an escalation routed to a role has the role tried while its settle answers `again`, escalates to the owner where it answers `escalate`, keeps the first hold across tries, gives a saved hold its notice, reports a hold not whole first by its type, and names as `to` the last column a write named', () => {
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
                  // first hold across tries where it was saved, recorded or not.
                  const limited = holds.find((held) => held !== undefined);
                  const expectedSteps = ['write', ...made.flatMap((was) => ['prepare', ...(was ? ['dispatch'] : []), 'settle']), ...(last === 'escalate' ? ['owner'] : []), ...(limited === 'closed' || limited === 'unrecorded' ? ['notice'] : [])];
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
