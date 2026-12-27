// ABOUTME: L3's card workflow, `card-<n>`: for a dispatching claim, `decide` then the activities its
// answer names, until it answers something the workflow does not act on; for a merge claim, the merge
// of its target and what follows it. It holds no decision logic, sets `RiggerStep` before each
// activity, ends only by returning or with a typed failure, and schedules nothing once cancelled.

import { ActivityFailure, ApplicationFailure, CancellationScope, CancelledFailure, isCancellation, proxyActivities, TimeoutFailure, upsertSearchAttributes, workflowInfo } from '@temporalio/workflow';

import { judgeFinished, pastEmptying } from './card-steps.mjs';
import { FAILURE_TYPES, WORKFLOW_CODE } from './failures.mjs';

/** The activities the card workflow schedules, by type name: the closed set `RiggerStep` names. */
export const STEPS = Object.freeze(['decide', 'changeColumn', 'statusNotice', 'holdNotice', 'escalate', 'settleMaker', 'settleMerge', 'settleRole', 'settleJudge', 'merge', 'prepareWorkspace', 'removeWorkspace', 'dispatchStep', 'dispatchRole', 'endGroups']);

/** The Dispatch activities that run a role or a step, whose `RiggerStep` names the role and the round as well. */
const DISPATCHES = Object.freeze(['dispatchStep', 'dispatchRole']);

/** The search attribute the workflow sets before each activity (`ARCHITECTURE.md`, "The Service"). */
const RIGGER_STEP = Object.freeze({ name: 'RiggerStep', type: 'KEYWORD' });

/** The answers whose first act in a run is the claim's column change, as v0's claim makes it. */
const CLAIMING = Object.freeze(['dispatch', 'continue', 'judge']);

/** What `RiggerStep` holds before activity `name`: its name, and for a dispatch, the role it runs and the round, such as `dispatchRole:reviewer:2`. */
export const riggerStep = (name, { role, round } = {}) => (DISPATCHES.includes(name) ? `${name}:${role}:${round}` : name);

/** The run's ids, as a failure the workflow makes names them. */
const runOf = () => `run ${workflowInfo().runId} of workflow ${workflowInfo().workflowId}`;

/**
 * Runs `code`, the workflow's code, so the run ends only by returning or with a typed failure: an
 * activity's failure and a cancellation pass, and anything else the code throws becomes a failure
 * of type `workflow-code` with fixed wording and the run's ids, so the engine never waits on a run
 * whose tasks keep failing. A non-determinism error never reaches it.
 */
export async function typed(code) {
  try {
    return await code();
  } catch (thrown) {
    if (thrown instanceof ApplicationFailure || isCancellation(thrown)) throw thrown;
    throw ApplicationFailure.create({ type: WORKFLOW_CODE, message: `${runOf()} failed in Rigger's workflow code; replaying its history against its bundle reproduces why`, nonRetryable: true });
  }
}

/** The timeout type the Service ended an activity with, where `failure`, its failure, is one, or a cancellation one caused. */
function timeoutOf(failure) {
  for (let cause = failure; cause !== undefined && cause !== null; cause = cause.cause) if (cause instanceof TimeoutFailure) return cause.timeoutType;
  return undefined;
}

/**
 * Schedules activity `name` with `input` under `limits`, once `RiggerStep` names it, as `step`
 * says of a dispatch. Once the run is cancelled it schedules nothing, and fails as the cancellation;
 * an activity that answers after the cancel was asked fails as the cancellation too, so no answer
 * ends a cancelled run as returned. An activity's own failure leaves as the failure the activity
 * made, with its type and wording.
 */
async function act(name, input, limits, step) {
  if (CancellationScope.current().consideredCancelled) throw new CancelledFailure(`${runOf()} was cancelled, so it schedules nothing more`);
  upsertSearchAttributes([{ key: RIGGER_STEP, value: riggerStep(name, step) }]);
  let answer;
  try {
    answer = await proxyActivities(limits)[name](input);
  } catch (failure) {
    if (failure instanceof ActivityFailure && failure.cause instanceof ApplicationFailure) throw failure.cause;
    throw failure;
  }
  if (CancellationScope.current().consideredCancelled) throw new CancelledFailure(`${runOf()} was cancelled while ${name} ran, which has settled`);
  return answer;
}

/**
 * Has L1 empty the directory of `card` that Rigger has finished with, judge `judge`'s or, with none,
 * the workspace (`R-WORK-80`). An activity that failed or timed out leaves the run going on, and a
 * cancel still ends it.
 */
async function emptying(card, limits, judge) {
  try {
    await act('removeWorkspace', { card, finished: true, judge }, limits.removeWorkspace);
  } catch (failure) {
    if (!pastEmptying(failure, isCancellation(failure))) throw failure;
  }
}

/** Has L2 settle judge `judge`'s dispatch, then its directory emptied where the settle read its verdict. */
async function settlingJudge(card, limits, judge) {
  const settled = await act('settleJudge', { card, judge }, limits.settleJudge);
  if (judgeFinished(settled)) await emptying(card, limits, judge);
  return settled;
}

/** What `dispatched` answers for a dispatch the Service ended by its heartbeat timeout, so the run decides again. */
const REDO = Object.freeze({ outcome: 'redo' });

/**
 * Runs dispatch `name` of `card` with `input`, as `decision`, `decide`'s answer for it, schedules it:
 * under the heartbeat timeout it read, and a start-to-close past the longest time L1 may run it by
 * the dispatch's own limit in `limits`. Where the Service ends it by a timeout in a cancelled run,
 * the dispatch's groups are ended outside the cancellation, and the run then fails as cancelled.
 * Otherwise the timeout type decides ("Redo on Temporal"): a judge's dispatch is settled first,
 * answering what its settle came to, as `judging` says, with the timeout type as `ended`; a
 * heartbeat timeout of a maker's dispatch is
 * redone, answering `REDO`; and any other fails the run with a typed failure.
 */
async function dispatched(card, name, input, limits, decision, step) {
  const scheduled = { ...limits[name], heartbeatTimeout: decision.heartbeatTimeout, startToCloseTimeout: decision.timeout + limits[name].startToCloseTimeout };
  try {
    return await act(name, { ...input, card, interval: decision.heartbeatInterval }, scheduled, step);
  } catch (failure) {
    const type = timeoutOf(failure);
    if (type === undefined) throw failure;
    if (CancellationScope.current().consideredCancelled) {
      await CancellationScope.nonCancellable(() => act('endGroups', { card }, limits.endGroups));
      throw new CancelledFailure(`${runOf()} was cancelled, and its timed-out dispatch's groups have ended`);
    }
    if (name === 'dispatchRole' && input.judge !== undefined) {
      const settled = await settlingJudge(card, limits, input.judge);
      return { outcome: settled.outcome, ended: type };
    }
    if (type === 'HEARTBEAT' && input.judge === undefined && input.escalation === undefined) return REDO;
    throw endedBy(name, type);
  }
}

/** The typed failure of a run whose activity `name` the Service ended by its timeout of type `type`. */
const endedBy = (name, type) => ApplicationFailure.create({ type: FAILURE_TYPES.ended, message: `activity ${name} of ${runOf()} was ended by its ${type === 'HEARTBEAT' ? 'heartbeat' : 'start-to-close'} timeout`, nonRetryable: true });

/**
 * One try of judge `judge` of the panel `decision` answered: its directory, each of its steps in
 * turn until L2 withholds it, its dispatch, and that dispatch's settle. Answers what the try came
 * to, as its last activity answered it: `again` where its dispatch never started and L2 has it
 * tried once more, `held`, `escalate`, `withheld`, `ran` for one settled, or `left` for one this
 * process holds no outcome of, with `ended`, the timeout type,
 * where the Service ended its dispatch by one.
 */
async function judging(card, limits, decision, { role, steps }) {
  const step = { role, round: decision.round };
  const prepared = await act('prepareWorkspace', { card, judge: role }, limits.prepareWorkspace);
  if (prepared.outcome !== 'made') return prepared;
  for (const name of steps) {
    const ran = await dispatched(card, 'dispatchStep', { judge: role, step: name }, limits, decision, step);
    if (ran.outcome === 'withheld') return ran;
  }
  const ran = await dispatched(card, 'dispatchRole', { judge: role }, limits, decision, step);
  // A dispatch the Service ended by a timeout was settled already.
  return ran.outcome === 'ran' && ran.ended === undefined ? settlingJudge(card, limits, role) : ran;
}

/** A step runner that answers what `step` answers, or keeps its failure in `failures` and answers undefined, so the steps after it still run. */
const keeping = (failures) => async (step) => {
  const [settled] = await Promise.allSettled([step()]);
  if (settled.status === 'rejected') failures.push(settled.reason);
  return settled.value;
};

/** The failure of `failures` a run ends with: a cancellation, or else the first kept. */
const firstOf = (failures) => failures.find(isCancellation) ?? failures[0];

/** Whether `failure`, an activity's, failed after it saved its hold's closer, as `HOLD_SAVED` in `src/scheduling/activities.mjs` marks it. */
export const holdSaved = (failure) => typeof failure?.message === 'string' && failure.message.includes('; its hold\'s closer was saved');

/**
 * `decide` for `card`. A decision that failed after it saved its hold's closer has the hold's notice
 * as its own Writes step before the failure leaves, since `decide` sends none (ARCHITECTURE.md, "A
 * hold closes admission at the decision"); a notice that fails then is the worker's to log, the
 * decision's failure being the one reported.
 */
async function deciding(card, limits) {
  try {
    return await act('decide', { card }, limits.decide);
  } catch (failure) {
    if (holdSaved(failure)) await Promise.allSettled([act('holdNotice', { card }, limits.holdNotice)]);
    throw failure;
  }
}

/**
 * The failure a run reports for `held`, what became of its routed role's usage-limit hold as its
 * settle answered it, where the hold did not stand whole: a refused `admission.close` record is the
 * recording halt (`R-RECORD-9`), and a closer not saved, or not known to be, a failed step.
 */
function unheldFailure(card, held) {
  if (held === 'unrecorded') return ApplicationFailure.create({ type: FAILURE_TYPES.unrecorded, message: `card #${card}'s routed role was stopped at a usage limit, and the closer of its hold was saved, but the event sink refused its admission.close record`, nonRetryable: true });
  const what = held === 'unknown' ? 'whether the closer of its hold was saved cannot be told' : 'the closer of its hold was not saved';
  return ApplicationFailure.create({ type: FAILURE_TYPES.failed, message: `card #${card}'s routed role was stopped at a usage limit, and ${what}, so admission may be open; the worker's log holds why`, nonRetryable: true });
}

/**
 * The panel `decision` answered, as v0's `judges` runs it: its judges tried at once, each settled
 * as its try ends. Once every one has, and only where none failed or escalated, each L2 has tried
 * once more is tried again, one at a time, until one fails. Then `decide` answers L2's panel
 * decision, whatever any try ended with, admission already closed at any hold L2 answered
 * (`R-FAIL-8`); an escalation it answers is written (the architect's ruling M6 on #1600), and then
 * the notice of a hold, where any try held or L2 decided one. A judge's failure, a failed escalation
 * write and a failed notice are kept, and the first fails the run only once all of these are done,
 * so none drops the panel's decision (the architect's ruling on #2089). Otherwise the run ends on
 * the decision; where the Service ended any of the judges' dispatches by its start-to-close
 * timeout, it then fails with a typed failure, that dispatch settled first ("Redo on Temporal").
 */
async function panel(card, limits, decision) {
  const tries = await Promise.allSettled(decision.judges.map((judge) => judging(card, limits, decision, judge)));
  const ended = tries.map(({ value }) => value?.ended);
  let interrupted = tries.some(({ status, value }) => status === 'rejected' || value.outcome === 'escalate');
  for (const [at, first] of tries.entries()) {
    if (interrupted) break;
    if (first.value.outcome !== 'again') continue;
    [tries[at]] = await Promise.allSettled([judging(card, limits, decision, decision.judges[at])]);
    ended.push(tries[at].value?.ended);
    interrupted = tries[at].status === 'rejected';
  }
  const failures = tries.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
  if (failures.length > 0 && CancellationScope.current().consideredCancelled) throw new CancelledFailure(`${runOf()} was cancelled, and each of its judges' dispatches has settled`);
  const kept = keeping(failures);
  const decided = await kept(() => act('decide', { card }, limits.decide));
  let answered = decided;
  if (decided?.action === 'escalate') answered = await kept(() => escalated(card, limits, decided));
  // A decision that failed after saving its hold's closer still owes that hold its notice.
  if (decided?.action === 'hold' || tries.some(({ value }) => value?.outcome === 'held') || failures.some(holdSaved)) {
    const noticed = await kept(() => act('holdNotice', { card }, limits.holdNotice));
    if (decided?.action === 'hold' && noticed !== undefined) answered = { ...decided, outcome: noticed.outcome };
  }
  if (failures.length > 0) throw firstOf(failures);
  if (ended.includes('START_TO_CLOSE')) throw endedBy('dispatchRole', 'START_TO_CLOSE');
  return answered;
}

/**
 * Writes the escalation `decision` answered. One routed to a role has that role dispatched under the
 * same claim (the architect's ruling under `D18` rule 2 on #1602): its directory, its dispatch where
 * the directory was made, and its settle, which may try it once more or escalate it to the owner.
 * A usage limit its settle held, where its closer was saved, has its notice from the settle before
 * the settle reads the forge (`R-FAIL-9`; "A provider's usage limit"); the `holdNotice` step after
 * any escalation answers that notice's outcome or failure. A hold that did not stand whole, an
 * escalation write and a notice that failed are kept in that order, and the first fails the run
 * only once all of these are done.
 * The result names as `to` the column the escalation's write, the role's settle or the final
 * escalation moved the card to, where one did, and otherwise what `placed` names, the claim's column.
 */
async function escalated(card, limits, decision, placed = {}) {
  const written = await act('escalate', { card }, limits.escalate);
  if (written.outcome !== 'routed') return { ...decision, ...placed, outcome: written.outcome, ...moved(written) };
  const step = { role: written.role, round: written.round };
  let limited;
  for (;;) {
    if ((await act('prepareWorkspace', { card, escalation: true }, limits.prepareWorkspace)).outcome === 'made') {
      await dispatched(card, 'dispatchRole', { escalation: true }, limits, written, step);
    }
    const { held, ...settled } = await act('settleRole', { card }, limits.settleRole);
    limited ??= held;
    if (settled.outcome === 'again') continue;
    // A hold that did not stand whole was known first, so it is reported ahead of what failed after it (`R-RECORD-9`).
    const failures = limited !== undefined && limited !== 'closed' ? [unheldFailure(card, limited)] : [];
    const kept = keeping(failures);
    let answered = { ...decision, ...placed, outcome: settled.outcome, ...moved(settled) };
    if (settled.outcome === 'escalate') {
      const owner = await kept(() => act('escalate', { card }, limits.escalate));
      answered = { ...decision, ...placed, outcome: owner?.outcome, ...moved(owner) };
    }
    if (limited === 'closed' || limited === 'unrecorded') await kept(() => act('holdNotice', { card }, limits.holdNotice));
    if (failures.length > 0) throw firstOf(failures);
    return answered;
  }
}

/** `{ to }` where `result`, an activity's, names the column it moved the card to; otherwise nothing. */
const moved = (result) => (result?.to === undefined ? {} : { to: result.to });

/**
 * A dispatching claim of `card`: `decide`, then what its answer names, until it answers something not
 * acted on, which the run returns. The result names as `to` the column the run left the card in: the
 * claim's, a later settle's, escalation's or move's, as v0's loop takes each for the compared column.
 */
async function dispatching({ card, limits }) {
  let claimed = false;
  // The column the claim's change, or a later settle's, left the card in, which the result names as `to` unless a later change moved it.
  let at;
  const placed = () => (at === undefined ? {} : { to: at });
  for (;;) {
    const decision = await deciding(card, limits);
    let { action } = decision;
    if (action === 'remove') {
      await act('removeWorkspace', { card }, limits.removeWorkspace);
      action = decision.following;
    }
    if (!claimed && CLAIMING.includes(action)) {
      at = (await act('changeColumn', { card }, limits.changeColumn)).to;
      claimed = true;
    }
    if (action === 'dispatch' || action === 'continue') {
      if (decision.prepare) {
        // A workspace L1 could not make is handed to L2 at the next `decide`, as v0's loop hands it.
        await act('prepareWorkspace', { card }, limits.prepareWorkspace);
        continue;
      }
      const ran = await dispatched(card, decision.step === undefined ? 'dispatchRole' : 'dispatchStep', {}, limits, decision, decision);
      // A maker that ran is settled at once, as v0's loop settles it: the board still shows it in Coding.
      if (decision.step !== undefined || ran.outcome !== 'ran') continue;
    } else if (action === 'again') continue;
    if (action === 'dispatch' || action === 'continue' || action === 'settled') {
      const { outcome } = await act('settleMaker', { card }, limits.settleMaker);
      // A settle answering `review` returned the card to Review (`settled` in transitions.mjs).
      if (outcome === 'review') {
        await emptying(card, limits);
        at = 'review';
        continue;
      }
      // A maker that never started is handed to L2 at the next `decide`, as v0's loop hands it.
      if (outcome === 'unstarted') continue;
      if (outcome !== 'escalate') return { ...decision, outcome, ...placed() };
      return escalated(card, limits, decision, placed());
    }
    if (action === 'judge') return { ...placed(), ...(await panel(card, limits, decision)) };
    if (action === 'hold') return { ...decision, outcome: (await act('holdNotice', { card }, limits.holdNotice)).outcome, ...placed() };
    if (action === 'escalate') return escalated(card, limits, decision, placed());
    if (action === 'move') {
      if (decision.to === 'done') await act('removeWorkspace', { card }, limits.removeWorkspace);
      return { ...decision, outcome: (await act('changeColumn', { card }, limits.changeColumn)).outcome };
    }
    return { ...decision, ...placed() };
  }
}

/**
 * A merge claim of `card` for pull request `pull` at `head`: the merge, on `rigger-merge`; then, only
 * where L2's merge call answered merged, already merged or refused, the card's directories removed
 * for a merge made, and the merge's settle, handed what the merge answered of an unknown
 * mergeability and of a last refusal for the gate's own check (`R-SCHED-171`). Any other outcome
 * settles nothing.
 */
async function merging({ card, pull, head, limits }) {
  const merged = await act('merge', { card, pull, head }, { ...limits.merge, taskQueue: 'rigger-merge' });
  if (!['merged', 'already merged', 'refused'].includes(merged.outcome)) return merged;
  if (merged.outcome !== 'refused') await act('removeWorkspace', { card }, limits.removeWorkspace);
  const settled = await act('settleMerge', { card, pull, outcome: merged.outcome, ...(merged.unknown ? { unknown: true } : {}), ...(merged.gateBehind ? { gateBehind: true } : {}) }, limits.settleMerge);
  return { ...merged, ...(settled.to === undefined ? {} : { to: settled.to }) };
}

/**
 * The card workflow, run as `card-<n>`, one run per claim. `input` holds the card's number `card`
 * and `limits`, each activity's limits by name, a dispatch's start-to-close being what it runs past
 * the longest time L1 may run it; and for a merge claim, its target, `pull` and `head`.
 */
export async function card(input) {
  return typed(() => (input.pull === undefined ? dispatching(input) : merging(input)));
}
