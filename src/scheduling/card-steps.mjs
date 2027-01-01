// ABOUTME: The card workflow's choices over an activity's result or failure, as pure functions the
// workflow in `src/scheduling/workflows.mjs` calls and acts on (`D45` rule 2). The workflow bundle
// loads this module, so it imports only `@temporalio/common` and `./failures.mjs`.

import { ActivityFailure, ApplicationFailure, CancelledFailure, TimeoutFailure } from '@temporalio/common';

import { FAILURE_TYPES, holdSaved } from './failures.mjs';

/** The timeout type the Service ended an activity with, where `failure`, its failure, is one, or a cancellation one caused. */
export function timeoutOf(failure) {
  for (let cause = failure; cause !== undefined && cause !== null; cause = cause.cause) if (cause instanceof TimeoutFailure) return cause.timeoutType;
  return undefined;
}

/**
 * What the card workflow acts on, each function's answer naming its `step`:
 *
 * - `return`, with `answer`: the workflow returns it.
 * - `throw`, with `failure`: the workflow throws it.
 * - any other: the activity or act the step names, which the workflow runs and hands back as it came.
 */

/** Whether `came`, what an activity or step came to as the workflow hands it, `{ value }` or `{ failure }`, is a failure. */
const failed = (came) => Object.hasOwn(came, 'failure');

/**
 * What activity `name` of run `run` leaves the workflow with, where it came to `came`, the run
 * `cancelled` or not once it did. Before it is scheduled, with nothing come of it, a cancelled run
 * schedules nothing and fails as the cancellation, and any other has it scheduled, `schedule`. An
 * activity's own failure leaves as the failure the activity made, with its type and wording, and any
 * other failure as it came. An answer in a cancelled run leaves as the cancellation, so no answer
 * ends a cancelled run as returned.
 */
export function acted({ name, came, cancelled, run }) {
  if (came === undefined) return cancelled ? { step: 'throw', failure: new CancelledFailure(`${run} was cancelled, so it schedules nothing more`) } : { step: 'schedule' };
  if (failed(came)) {
    const { failure } = came;
    return { step: 'throw', failure: failure instanceof ActivityFailure && failure.cause instanceof ApplicationFailure ? failure.cause : failure };
  }
  if (cancelled) return { step: 'throw', failure: new CancelledFailure(`${run} was cancelled while ${name} ran, which has settled`) };
  return { step: 'return', answer: came.value };
}

/** The typed failure of run `run` whose activity `name` the Service ended by its timeout of type `type`. */
export const endedBy = (name, type, run) => ApplicationFailure.create({ type: FAILURE_TYPES.ended, message: `activity ${name} of ${run} was ended by its ${type === 'HEARTBEAT' ? 'heartbeat' : 'start-to-close'} timeout`, nonRetryable: true });

/**
 * What dispatch `name` of run `run`, handed `input`, leaves the workflow to do where it failed with
 * `failure`, the run `cancelled` or not. A failure that is no timeout passes on. A timeout in a
 * cancelled run has the dispatch's groups ended outside the cancellation, `end-groups`, and the run
 * then fails as cancelled. Otherwise the timeout type decides ("Redo on Temporal"): a judge's
 * dispatch is settled first, `settle-judge`, answering its settle with the timeout type as `ended`;
 * a heartbeat timeout of a maker's dispatch is redone, `redo`; and any other fails the run typed.
 */
export function dispatchFailed({ name, input, failure, cancelled, run }) {
  const type = timeoutOf(failure);
  if (type === undefined) return { step: 'throw', failure };
  if (cancelled) return { step: 'end-groups' };
  if (name === 'dispatchRole' && input.judge !== undefined) return { step: 'settle-judge', ended: type };
  if (type === 'HEARTBEAT' && input.judge === undefined && input.escalation === undefined) return { step: 'redo' };
  return { step: 'throw', failure: endedBy(name, type, run) };
}

/**
 * What a judge's try answers where the Service ended its dispatch by its timeout of type `ended` and
 * the judge's settle answered `settled`: the settle's `outcome`, and its `held` where it tells what
 * became of a hold, as they came, with the timeout type as `ended`.
 */
export const endedTry = (settled, ended) => ({ outcome: settled.outcome, ...(settled.held === undefined ? {} : { held: settled.held }), ended });

/**
 * The next step of one try of a judge whose steps are `steps`, where `done` holds what each step so
 * far came to: its directory, each of its steps in turn until L2 withholds it, its dispatch, and that
 * dispatch's settle. The try answers what its last step answered: a directory not made, a withheld
 * step, or a dispatch that did not run or that the Service ended by a timeout, which was settled
 * already; and otherwise the judge's settle. A step that failed fails the try.
 */
export function judgingNext({ steps, done }) {
  const last = done.at(-1);
  if (last === undefined) return { step: 'prepareWorkspace' };
  if (failed(last)) return { step: 'throw', failure: last.failure };
  const answer = { step: 'return', answer: last.value };
  if (last.step === 'prepareWorkspace' && last.value.outcome !== 'made') return answer;
  if (last.step === 'dispatchStep' && last.value.outcome === 'withheld') return answer;
  if (last.step === 'prepareWorkspace' || last.step === 'dispatchStep') {
    const stepped = done.filter(({ step }) => step === 'dispatchStep').length;
    return stepped < steps.length ? { step: 'dispatchStep', name: steps[stepped] } : { step: 'dispatchRole' };
  }
  if (last.step === 'dispatchRole' && last.value.outcome === 'ran' && last.value.ended === undefined) return { step: 'settleJudge' };
  return answer;
}

/**
 * The index of the next judge of a panel to try once more, where `firsts` holds what each judge's
 * first try came to and `retried` each retry so far, `{ at }` beside what it came to; undefined where
 * none is. Only where no first try failed or escalated is each judge L2 has tried once more, `again`,
 * tried again, one at a time in the panel's order, until a retry fails.
 */
export function retryNext(firsts, retried) {
  if (firsts.some((first) => failed(first) || first.value.outcome === 'escalate')) return undefined;
  const last = retried.at(-1);
  if (last !== undefined && failed(last)) return undefined;
  const from = last === undefined ? 0 : last.at + 1;
  const at = firsts.findIndex((first, index) => index >= from && first.value.outcome === 'again');
  return at === -1 ? undefined : at;
}

/** What a settle answers of a usage-limit hold whose closer was saved, recorded or not, which is owed its notice ("A provider's usage limit"). */
const NOTICED = Object.freeze(['closed', 'unrecorded']);

/** Each usage-limit hold the settles in `settled` answered, in their order. */
const limitsOf = (settled) => settled.map((each) => each?.held).filter((held) => held !== undefined && held !== null);

/**
 * Whether `value`, what a judge's try answered, is L2's hold of a judge whose dispatch never started,
 * whose `held` tells of that hold's `admission.close` record (#2109), not of a usage limit: a judge
 * stopped at a usage limit ran, so its try never answers `held`.
 */
const heldByL2 = (value) => value?.outcome === 'held';

/**
 * The usage-limit hold of the settles in `settled` that a run reports. Each close after the owner's
 * `resume` is its own, so a later one may not stand whole where an earlier one did: a refused record
 * comes ahead of any other, then the first hold not whole, then a closed one.
 */
const reportedLimit = (settled) => {
  const held = limitsOf(settled);
  return held.find((each) => each === 'unrecorded') ?? held.find((each) => each !== 'closed') ?? held[0];
};

/** The values of `tries`, a panel's judges' tries, but L2's holds. */
const judgeValues = (tries) => tries.map((each) => each.value).filter((value) => !heldByL2(value));

/** The usage-limit hold of `tries`, a panel's judges' tries, that the panel reports, as `reportedLimit` says. */
const judgeLimit = (tries) => reportedLimit(judgeValues(tries));

/**
 * Whether a panel owes a hold other than a usage limit's its notice: where `decision`, L2's panel
 * decision, is a hold, where any of `tries` held, or where any of `failures`, those kept so far,
 * failed after it saved its hold's closer, as the `holdSaved` mark tells.
 */
const holdOwed = ({ decision, tries, failures }) => decision?.action === 'hold' || tries.some((each) => each.value?.outcome === 'held') || failures.some(holdSaved);

/**
 * Whether a panel owes a hold its notice: where `holdOwed` says, or where any judge's settle answered
 * a usage-limit hold whose closer was saved, recorded or not.
 */
export const noticeOwed = ({ decision, tries, failures }) => holdOwed({ decision, tries, failures }) || limitsOf(judgeValues(tries)).some((held) => NOTICED.includes(held));

/**
 * The failure of run `run` where a judge's try answered a hold whose closer was saved and whose
 * `admission.close` record the event sink refused, the recording halt (`R-RECORD-9`).
 */
const unrecordedHold = (run) => ApplicationFailure.create({ type: FAILURE_TYPES.unrecorded, message: `a judge of ${run} was held, and the closer of its hold was saved, but the event sink refused its admission.close record`, nonRetryable: true });

/** The failure of `kept`, each `{ failure, cancellation }` in the order kept, that a run ends with: a cancellation, or else the first kept. */
const firstOf = (kept) => (kept.find(({ cancellation }) => cancellation) ?? kept[0]).failure;

/**
 * The failure of `kept`, each `{ failure, cancellation }` in the order kept, that a panel or a routed
 * role ends with: a cancellation; else a refused record, the recording halt (`R-RECORD-9`), however
 * it arrived, a hold's answer, a try's or a step's failure; else the first kept.
 */
const reportedOf = (kept) => (kept.find(({ cancellation }) => cancellation) ?? kept.find(({ failure }) => failure?.type === FAILURE_TYPES.unrecorded) ?? kept[0]).failure;

/**
 * The next step of the panel L2 answered for card `card`, once `tries`, what each of its judges'
 * tries came to, are done, where `done` holds what each step after them came to, the run `cancelled`
 * or not. A judge's failure in a cancelled run ends it as cancelled before `decide`. Otherwise
 * `decide` answers L2's panel decision, an escalation it answers is written (the architect's ruling
 * M6 on #1600), and then a hold's notice, where `noticeOwed` says one is owed. A hold of L2's whose
 * `admission.close` record was refused, a judge's usage-limit hold that did not stand whole, a
 * judge's failure, a failed `decide`, a failed escalation write and a failed notice are kept in that
 * order, and fail the run, as `reportedOf` says, only once all of these are done: a cancellation
 * ends the run as one, and a refused record, however it arrived, comes ahead of the rest (the
 * architect's ruling on #2089; #2109; #2128's "The failure cells"; #2205). A notice
 * owed only for a usage limit, its failure logged by the settle that made it, is not kept unless it
 * is a cancellation. Otherwise the run ends on the decision, the notice's outcome joined to a hold's;
 * where the Service ended any of the judges' dispatches by its start-to-close timeout, it fails typed
 * ("Redo on Temporal").
 */
export function panelNext({ card, tries, done, cancelled, run }) {
  const judged = tries.filter(failed);
  const decided = done.find(({ step }) => step === 'decide');
  if (decided === undefined) {
    return judged.length > 0 && cancelled ? { step: 'throw', failure: new CancelledFailure(`${run} was cancelled, and each of its judges' dispatches has settled`) } : { step: 'decide' };
  }
  const decision = decided.value;
  const escalation = done.find(({ step }) => step === 'escalate');
  if (decision?.action === 'escalate' && escalation === undefined) return { step: 'escalate', decision };
  const failures = [...judged, ...done.filter((each) => failed(each) && each.step !== 'notice')];
  const owing = { decision, tries, failures: failures.map(({ failure }) => failure) };
  const noticed = done.find(({ step }) => step === 'notice');
  if (noticed === undefined && noticeOwed(owing)) return { step: 'notice' };
  // A hold whose record was refused, or a usage limit's not whole, was known first, so it is kept ahead of every failure kept after it.
  const refused = tries.some((each) => heldByL2(each.value) && each.value.held === 'unrecorded') ? [{ failure: unrecordedHold(run), cancellation: false }] : [];
  const kept = [...refused, ...unheld(card, judgeLimit(tries), 'judge'), ...failures, ...(noticed !== undefined && failed(noticed) && (noticed.cancellation || holdOwed(owing)) ? [noticed] : [])];
  if (kept.length > 0) return { step: 'throw', failure: reportedOf(kept) };
  if (tries.some((each) => each.value?.ended === 'START_TO_CLOSE')) return { step: 'throw', failure: endedBy('dispatchRole', 'START_TO_CLOSE', run) };
  if (escalation !== undefined) return { step: 'return', answer: escalation.value };
  if (decision.action === 'hold' && noticed !== undefined) return { step: 'return', answer: { ...decision, outcome: noticed.value.outcome } };
  return { step: 'return', answer: decision };
}

/**
 * The failure a run reports for card `card` where `held`, what became of the usage-limit hold of its
 * `whose`, the role its settle names, as that settle answered it, did not stand whole: a refused
 * `admission.close` record is the recording halt (`R-RECORD-9`), and a closer not saved, or not
 * known to be, a failed step.
 */
function unheldFailure(card, held, whose) {
  if (held === 'unrecorded') return ApplicationFailure.create({ type: FAILURE_TYPES.unrecorded, message: `card #${card}'s ${whose} was stopped at a usage limit, and the closer of its hold was saved, but the event sink refused its admission.close record`, nonRetryable: true });
  const what = held === 'unknown' ? 'whether the closer of its hold was saved cannot be told' : 'the closer of its hold was not saved';
  return ApplicationFailure.create({ type: FAILURE_TYPES.failed, message: `card #${card}'s ${whose} was stopped at a usage limit, and ${what}, so admission may be open; the worker's log holds why`, nonRetryable: true });
}

/** `unheldFailure` kept, `{ failure, cancellation }`, where `held` is a hold that did not stand whole; nothing for none or one that closed. */
const unheld = (card, held, whose) => (held !== undefined && held !== 'closed' ? [{ failure: unheldFailure(card, held, whose), cancellation: false }] : []);

/** `{ to }` where `result`, an activity's, names the column it moved the card to; otherwise nothing. */
const moved = (result) => (result?.to === undefined ? {} : { to: result.to });

/** The steps of an escalation whose failure is kept, so the steps after it still run. */
const KEPT = Object.freeze(['owner', 'notice']);

/**
 * The next step of writing the escalation `decision` answered for card `card`, where `done` holds what
 * each step so far came to. The write, `write`, is all where it routed to no role. One routed to a
 * role has that role dispatched under the same claim (the architect's ruling under `D18` rule 2 on
 * #1602): its directory, `prepare`; its dispatch where the directory was made, `dispatch`; and its
 * settle, `settle`, which may try it once more, `again`, or escalate it to the owner, `owner`. A usage
 * limit the settles held is the one `reportedLimit` names; where any settle's closer was saved,
 * recorded or not, the run has its notice, `notice`. A hold that did not stand whole, a step that
 * failed and ended the tries, an escalation to the owner and a notice that failed are kept in that
 * order, and fail the run, as `reportedOf` says, only once all of these are done; a cancellation
 * ends it at once (#2205). The result names as `to` the column the write, the
 * role's settle or the owner's escalation moved the card to, where one did, and otherwise what
 * `placed` names, the claim's column.
 */
export function escalationNext({ card, decision, placed = {}, done }) {
  const last = done.at(-1);
  if (last === undefined) return { step: 'write' };
  // A step that failed ends the role's tries; a cancellation ends the run at once.
  const stopped = done.find((each) => failed(each) && !KEPT.includes(each.step));
  if (stopped?.cancellation) return { step: 'throw', failure: stopped.failure };
  const settles = done.filter((each) => each.step === 'settle' && !failed(each)).map(({ value }) => value);
  const owner = done.find(({ step }) => step === 'owner');
  if (stopped === undefined) {
    const written = done[0].value;
    if (written.outcome !== 'routed') return { step: 'return', answer: { ...decision, ...placed, outcome: written.outcome, ...moved(written) } };
    if (last.step === 'write' || (last.step === 'settle' && last.value.outcome === 'again')) return { step: 'prepare' };
    if (last.step === 'prepare') return last.value.outcome === 'made' ? { step: 'dispatch', written } : { step: 'settle' };
    if (last.step === 'dispatch') return { step: 'settle' };
    if (settles.at(-1).outcome === 'escalate' && owner === undefined) return { step: 'owner' };
  }
  const noticed = done.find(({ step }) => step === 'notice');
  if (limitsOf(settles).some((held) => NOTICED.includes(held)) && noticed === undefined) return { step: 'notice' };
  // A hold that did not stand whole was known first, so it is kept ahead of what failed after it.
  const kept = [...unheld(card, reportedLimit(settles), 'routed role'), ...[stopped, owner, noticed].filter((each) => each !== undefined && failed(each))];
  if (kept.length > 0) return { step: 'throw', failure: reportedOf(kept) };
  const settled = settles.at(-1);
  const final = owner === undefined ? settled : owner.value;
  return { step: 'return', answer: { ...decision, ...placed, outcome: final.outcome, ...moved(final), ...(final.retake ? { retake: true } : {}) } };
}

/**
 * Whether a `decide` that failed with `failure` owes its hold a notice as the workflow's own Writes
 * step, since `decide` sends none (ARCHITECTURE.md, "A hold closes admission at the decision"): where
 * it failed after it saved its hold's closer, as the `holdSaved` mark tells.
 */
export const decideNoticeOwed = (failure) => holdSaved(failure);

/** Whether a judge's directory is finished with, by `settled`, what `settleJudge` answered (`R-WORK-80`). */
export const judgeFinished = (settled) => settled.finished === true;

/**
 * Whether a run goes on past `failure`, with which the emptying of a finished directory failed: past
 * an activity's failure or timeout, and past nothing where `cancelled` says it is a cancellation.
 */
export const pastEmptying = (failure, cancelled) => !cancelled && (failure instanceof ActivityFailure || failure instanceof ApplicationFailure);

/** The merge outcomes a merge claim settles. */
const SETTLED_MERGES = Object.freeze(['merged', 'already merged', 'refused']);

/**
 * The next step of a merge claim, where `done` holds what each step so far came to: the merge,
 * `merge`; then, only where it answered merged, already merged or refused, the card's directories
 * removed for a merge made, `remove`, and the merge's settle, `settle`, handed the outcome and each
 * of the merge's marks of an unknown mergeability and of a last refusal for the gate's own check
 * that is set (`R-SCHED-171`). The run answers the merge's answer, naming as `to` the column the
 * settle names, where it names one. A step that failed fails the run.
 */
export function mergingNext({ done }) {
  const last = done.at(-1);
  if (last === undefined) return { step: 'merge' };
  if (failed(last)) return { step: 'throw', failure: last.failure };
  const merged = done[0].value;
  if (!SETTLED_MERGES.includes(merged.outcome)) return { step: 'return', answer: merged };
  if (last.step === 'merge' && merged.outcome !== 'refused') return { step: 'remove' };
  if (last.step !== 'settle') return { step: 'settle', handed: { outcome: merged.outcome, ...(merged.unknown ? { unknown: true } : {}), ...(merged.gateBehind ? { gateBehind: true } : {}) } };
  return { step: 'return', answer: { ...merged, ...(last.value.to === undefined ? {} : { to: last.value.to }) } };
}

/** The actions whose first act in a run is the claim's column change, as v0's claim makes it. */
const CLAIMING = Object.freeze(['dispatch', 'continue', 'judge']);

/**
 * The steps `decision`, `decide`'s answer, has the workflow take, in order, where the claim's column
 * change was `claimed` already in this run or not. `remove` has the workspace removed, `remove`,
 * and then its `following` action acted on. The first `dispatch`, `continue` or `judge` in a run
 * has the claim's column change, `claim`. Then `dispatch` and `continue` have a workspace L1 is to
 * prepare made, `prepare`, and `decide` asked again, since a workspace L1 could not make is handed
 * to L2 there, as v0's loop hands it; or else the dispatch, `dispatch`, of the step it names,
 * `dispatchStep`, or of the role, `dispatchRole`. `again` has `decide` asked again; `settled` the
 * maker's settle, `settle`; `judge` the panel, `panel`; `hold` the hold's notice, `notice`;
 * `escalate` the escalation, `escalate`; and `move` the move, `move`, after the directories are
 * removed for a move to Done. Any other action has none, and the run returns.
 */
export function decidedSteps({ decision, claimed }) {
  const removing = decision.action === 'remove';
  const action = removing ? decision.following : decision.action;
  const steps = removing ? [{ step: 'remove' }] : [];
  if (!claimed && CLAIMING.includes(action)) steps.push({ step: 'claim' });
  if (action === 'dispatch' || action === 'continue') steps.push(decision.prepare ? { step: 'prepare' } : { step: 'dispatch', name: decision.step === undefined ? 'dispatchRole' : 'dispatchStep', decision }, ...(decision.prepare ? [{ step: 'decide' }] : []));
  else if (action === 'again') steps.push({ step: 'decide' });
  else if (action === 'settled') steps.push({ step: 'settle' });
  else if (action === 'judge') steps.push({ step: 'panel', decision });
  else if (action === 'hold') steps.push({ step: 'notice' });
  else if (action === 'escalate') steps.push({ step: 'escalate', decision });
  else if (action === 'move') steps.push(...(decision.to === 'done' ? [{ step: 'remove' }] : []), { step: 'move' });
  return steps;
}

/**
 * The step after a dispatch of a maker's step or role, `step` naming the step or undefined for the
 * role, that answered `ran`: a maker's role whose outcome is `ran` is settled at once, `settle`, as
 * v0's loop settles it, since the board still shows it in Coding; any other has `decide` asked
 * again. A step's answer is not read.
 */
export const dispatchedNext = ({ step, ran }) => (step === undefined && ran.outcome === 'ran' ? 'settle' : 'decide');

/**
 * The step after the maker's settle answered `outcome`: `review`, which returned the card to Review
 * (`settled` in transitions.mjs), has the finished directory emptied, `empty`, and then `decide`
 * asked again; `unstarted`, a maker that never started, which v0's loop hands to L2, has `decide`
 * asked again; `escalate` has the escalation, `escalate`; any other ends the run, `return`.
 */
export function settledNext(outcome) {
  if (outcome === 'review') return 'empty';
  if (outcome === 'unstarted') return 'decide';
  return outcome === 'escalate' ? 'escalate' : 'return';
}

/**
 * The column a dispatching run has left the card in so far, where `done` holds what each step came
 * to: the one the claim's column change named, or Review where a later maker's settle answered
 * `review`, as v0's loop takes each for the compared column; `{ to }`, or nothing where none did.
 */
export function placedOf(done) {
  let at;
  for (const each of done) {
    if (each.step === 'claim') at = each.value.to;
    else if (each.step === 'settle' && each.value.outcome === 'review') at = 'review';
  }
  return at === undefined ? {} : { to: at };
}

/**
 * The next step of a dispatching claim of card `card`, where `done` holds what each step so far came
 * to: `decide`, then the steps its answer names, as `decidedSteps` lists them; after a dispatch, the
 * step `dispatchedNext` names; and after the maker's settle, the notice of a usage-limit hold whose
 * closer it saved, recorded or not, `limitNotice`, the first in the run, and then the step
 * `settledNext` names, the escalation handed `decide`'s answer, and `decide` asked again once a
 * finished directory is emptied. The run answers what its last step leaves it with, naming as `to`
 * the column `placedOf` names unless that step names its own: the panel's answer, and the answer, the
 * hold's notice's outcome or the settle's joined to it; the escalation's answer; or `decide`'s answer
 * with the move's outcome, the move naming its own column. A step that failed fails the run, but for
 * the usage-limit notice, whose failure the settle that made it logged, unless it is a
 * cancellation. Where a maker's usage-limit hold did not stand whole, the run fails with that hold's
 * failure where it would otherwise end, ahead of any failure but a cancellation (#2128's "The failure
 * cells").
 */
export function dispatchingNext({ card, done }) {
  const next = dispatchingFrom(done);
  if (next.step !== 'return' && next.step !== 'throw') return next;
  const limited = unheld(card, reportedLimit(done.filter(({ step }) => step === 'settle').filter((each) => !failed(each)).map(({ value }) => value)), 'maker');
  if (limited.length === 0) return next;
  return { step: 'throw', failure: firstOf(next.step === 'throw' ? [...limited, done.at(-1)] : limited) };
}

/** The next step of a dispatching claim, as `dispatchingNext` says, before a maker's usage-limit hold not whole is reported. */
function dispatchingFrom(done) {
  const last = done.at(-1);
  if (last === undefined) return { step: 'decide' };
  if (failed(last) && (last.step !== 'limitNotice' || last.cancellation)) return { step: 'throw', failure: last.failure };
  const placed = placedOf(done);
  const start = done.findLastIndex(({ step }) => step === 'decide');
  const decision = done[start].value;
  const planned = decidedSteps({ decision, claimed: done.slice(0, start).some(({ step }) => step === 'claim') });
  const since = done.length - start - 1;
  if (since < planned.length) return planned[since].step === 'escalate' ? { ...planned[since], placed } : planned[since];
  if (last.step === 'dispatch') return { step: dispatchedNext({ step: decision.step, ran: last.value }) };
  if (last.step === 'settle' && NOTICED.includes(last.value.held) && !done.some(({ step }) => step === 'limitNotice')) return { step: 'limitNotice' };
  const settle = last.step === 'limitNotice' ? done.at(-2) : last;
  if (settle.step === 'settle') {
    const { outcome } = settle.value;
    const next = settledNext(outcome);
    if (next === 'return') return { step: 'return', answer: { ...decision, outcome, ...placed } };
    return next === 'escalate' ? { step: 'escalate', decision, placed } : { step: next };
  }
  if (last.step === 'empty') return { step: 'decide' };
  // A panel whose decide answers `judge`, a dead engine's dispatch left, runs again ("Redo on Temporal").
  if (last.step === 'panel') return last.value?.action === 'judge' ? { step: 'panel', decision: last.value } : { step: 'return', answer: { ...placed, ...last.value } };
  if (last.step === 'notice') return { step: 'return', answer: { ...decision, outcome: last.value.outcome, ...placed } };
  if (last.step === 'escalate') return { step: 'return', answer: last.value };
  if (last.step === 'move') return { step: 'return', answer: { ...decision, outcome: last.value.outcome } };
  return { step: 'return', answer: { ...decision, ...placed } };
}
