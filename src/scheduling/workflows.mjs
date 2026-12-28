// ABOUTME: L3's card workflow, `card-<n>`: for a dispatching claim, `decide` then the activities its
// answer names, until it answers something the workflow does not act on; for a merge claim, the merge
// of its target and what follows it. It holds no decision logic: it acts on the choices in
// `src/scheduling/card-steps.mjs`, sets `RiggerStep` before each activity, ends only by returning or
// with a typed failure, and schedules nothing once cancelled.

import { ApplicationFailure, CancellationScope, CancelledFailure, isCancellation, proxyActivities, upsertSearchAttributes, workflowInfo } from '@temporalio/workflow';

import { acted, decideNoticeOwed, dispatchFailed, escalationNext, judgeFinished, judgingNext, panelNext, pastEmptying, retryNext } from './card-steps.mjs';
import { WORKFLOW_CODE } from './failures.mjs';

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

/** What `run`, an activity or a step, came to, as the choices in `card-steps.mjs` take it: `{ value }`, or `{ failure, cancellation }` where it failed. */
async function settling(run) {
  try {
    return { value: await run() };
  } catch (failure) {
    return { failure, cancellation: isCancellation(failure) };
  }
}

/**
 * Acts on `next`, a choice in `card-steps.mjs` over what each step so far came to, until it returns
 * or throws: each step it names runs as `runs` gives it, handed the choice's answer.
 */
async function driven(next, runs) {
  const done = [];
  for (;;) {
    const step = next(done);
    if (step.step === 'return') return step.answer;
    if (step.step === 'throw') throw step.failure;
    done.push({ ...step, ...(await settling(() => runs[step.step](step))) });
  }
}

/**
 * Schedules activity `name` with `input` under `limits`, once `RiggerStep` names it, as `step`
 * says of a dispatch, and leaves as `acted` in `card-steps.mjs` answers: once the run is cancelled
 * it schedules nothing, and an activity leaves with its answer, its own failure, or the run's
 * cancellation.
 */
async function act(name, input, limits, step) {
  const scheduling = acted({ name, cancelled: CancellationScope.current().consideredCancelled, run: runOf() });
  if (scheduling.step === 'throw') throw scheduling.failure;
  upsertSearchAttributes([{ key: RIGGER_STEP, value: riggerStep(name, step) }]);
  let came;
  try {
    came = { value: await proxyActivities(limits)[name](input) };
  } catch (failure) {
    came = { failure };
  }
  const next = acted({ name, came, cancelled: CancellationScope.current().consideredCancelled, run: runOf() });
  if (next.step === 'throw') throw next.failure;
  return next.answer;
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
 * the dispatch's own limit in `limits`. A dispatch that failed is acted on as `dispatchFailed` in
 * `card-steps.mjs` answers: its groups ended outside the cancellation and the run then failed as
 * cancelled; a judge's dispatch settled, answering what its settle came to, as `judging` says, with
 * the timeout type as `ended`; a redo, answering `REDO`; or the failure it names.
 */
async function dispatched(card, name, input, limits, decision, step) {
  const scheduled = { ...limits[name], heartbeatTimeout: decision.heartbeatTimeout, startToCloseTimeout: decision.timeout + limits[name].startToCloseTimeout };
  try {
    return await act(name, { ...input, card, interval: decision.heartbeatInterval }, scheduled, step);
  } catch (failure) {
    const next = dispatchFailed({ name, input, failure, cancelled: CancellationScope.current().consideredCancelled, run: runOf() });
    if (next.step === 'end-groups') {
      await CancellationScope.nonCancellable(() => act('endGroups', { card }, limits.endGroups));
      throw new CancelledFailure(`${runOf()} was cancelled, and its timed-out dispatch's groups have ended`);
    }
    if (next.step === 'settle-judge') {
      const settled = await settlingJudge(card, limits, input.judge);
      return { outcome: settled.outcome, ended: next.ended };
    }
    if (next.step === 'redo') return REDO;
    throw next.failure;
  }
}

/**
 * One try of judge `judge` of the panel `decision` answered, its steps as `judgingNext` in
 * `card-steps.mjs` names them: its directory, each of its steps, its dispatch, and that dispatch's
 * settle. Answers what the try came to: `again` where its dispatch never started and L2 has it tried
 * once more, `held`, `escalate`, `withheld`, `ran` for one settled, or `left` for one this process
 * holds no outcome of, with `ended`, the timeout type, where the Service ended its dispatch by one.
 */
async function judging(card, limits, decision, { role, steps }) {
  const step = { role, round: decision.round };
  return driven((done) => judgingNext({ steps, done }), {
    prepareWorkspace: () => act('prepareWorkspace', { card, judge: role }, limits.prepareWorkspace),
    dispatchStep: ({ name }) => dispatched(card, 'dispatchStep', { judge: role, step: name }, limits, decision, step),
    dispatchRole: () => dispatched(card, 'dispatchRole', { judge: role }, limits, decision, step),
    settleJudge: () => settlingJudge(card, limits, role),
  });
}

/**
 * `decide` for `card`. A decision that failed where `decideNoticeOwed` in `card-steps.mjs` says its
 * hold is owed a notice has that notice as its own Writes step before the failure leaves, since
 * `decide` sends none (ARCHITECTURE.md, "A hold closes admission at the decision"); a notice that
 * fails then is the worker's to log, the decision's failure being the one reported.
 */
async function deciding(card, limits) {
  try {
    return await act('decide', { card }, limits.decide);
  } catch (failure) {
    if (decideNoticeOwed(failure)) await Promise.allSettled([act('holdNotice', { card }, limits.holdNotice)]);
    throw failure;
  }
}

/**
 * The panel `decision` answered, as v0's `judges` runs it: its judges tried at once, each settled
 * as its try ends. Once every one has, each judge `retryNext` in `card-steps.mjs` names is tried
 * again, one at a time. Then the steps `panelNext` there names: `decide` for L2's panel decision,
 * whatever any try ended with, admission already closed at any hold L2 answered (`R-FAIL-8`); the
 * escalation it answers; and a hold's notice. The run ends as `panelNext` answers.
 */
async function panel(card, limits, decision) {
  const trying = (judge) => settling(() => judging(card, limits, decision, judge));
  const firsts = await Promise.all(decision.judges.map(trying));
  const retried = [];
  for (let at = retryNext(firsts, retried); at !== undefined; at = retryNext(firsts, retried)) retried.push({ at, ...(await trying(decision.judges[at])) });
  const tries = [...firsts, ...retried];
  return driven((done) => panelNext({ tries, done, cancelled: CancellationScope.current().consideredCancelled, run: runOf() }), {
    decide: () => act('decide', { card }, limits.decide),
    escalate: ({ decision: decided }) => escalated(card, limits, decided),
    notice: () => act('holdNotice', { card }, limits.holdNotice),
  });
}

/**
 * Writes the escalation `decision` answered, its steps as `escalationNext` in `card-steps.mjs` names
 * them: the write; for one routed to a role, that role's directory, its dispatch and its settle, as
 * often as the settle tries it once more; the escalation to the owner; and a saved hold's notice. A
 * usage limit the role's settle held, where its closer was saved, has its notice from the settle
 * before the settle reads the forge (`R-FAIL-9`; "A provider's usage limit"); the `holdNotice` step
 * answers that notice's outcome or failure. The result names as `to` the column the run leaves the
 * card in, or what `placed` names, the claim's column.
 */
async function escalated(card, limits, decision, placed = {}) {
  return driven((done) => escalationNext({ card, decision, placed, done }), {
    write: () => act('escalate', { card }, limits.escalate),
    prepare: () => act('prepareWorkspace', { card, escalation: true }, limits.prepareWorkspace),
    dispatch: ({ written }) => dispatched(card, 'dispatchRole', { escalation: true }, limits, written, { role: written.role, round: written.round }),
    settle: () => act('settleRole', { card }, limits.settleRole),
    owner: () => act('escalate', { card }, limits.escalate),
    notice: () => act('holdNotice', { card }, limits.holdNotice),
  });
}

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
