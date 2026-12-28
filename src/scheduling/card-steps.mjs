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

/**
 * Whether a panel owes a hold its notice: where `decision`, L2's panel decision, is a hold, where any
 * of `tries` held, or where any of `failures`, those kept so far, failed after it saved its hold's
 * closer, as the `holdSaved` mark tells.
 */
export const noticeOwed = ({ decision, tries, failures }) => decision?.action === 'hold' || tries.some((each) => each.value?.outcome === 'held') || failures.some(holdSaved);

/** The failure of `kept`, each `{ failure, cancellation }` in the order kept, that a run ends with: a cancellation, or else the first kept. */
const firstOf = (kept) => (kept.find(({ cancellation }) => cancellation) ?? kept[0]).failure;

/**
 * The next step of the panel L2 answered, once `tries`, what each of its judges' tries came to, are
 * done, where `done` holds what each step after them came to, the run `cancelled` or not. A judge's
 * failure in a cancelled run ends it as cancelled before `decide`. Otherwise `decide` answers L2's
 * panel decision, an escalation it answers is written (the architect's ruling M6 on #1600), and then
 * a hold's notice, where `noticeOwed` says one is owed. A judge's failure, a failed `decide`, a failed
 * escalation write and a failed notice are kept, and the first fails the run only once all of these
 * are done (the architect's ruling on #2089). Otherwise the run ends on the decision, the notice's
 * outcome joined to a hold's; where the Service ended any of the judges' dispatches by its
 * start-to-close timeout, it fails typed ("Redo on Temporal").
 */
export function panelNext({ tries, done, cancelled, run }) {
  const judged = tries.filter(failed);
  const decided = done.find(({ step }) => step === 'decide');
  if (decided === undefined) {
    return judged.length > 0 && cancelled ? { step: 'throw', failure: new CancelledFailure(`${run} was cancelled, and each of its judges' dispatches has settled`) } : { step: 'decide' };
  }
  const decision = decided.value;
  const escalation = done.find(({ step }) => step === 'escalate');
  if (decision?.action === 'escalate' && escalation === undefined) return { step: 'escalate', decision };
  const kept = [...judged, ...done.filter(failed)];
  const noticed = done.find(({ step }) => step === 'notice');
  if (noticed === undefined && noticeOwed({ decision, tries, failures: kept.map(({ failure }) => failure) })) return { step: 'notice' };
  if (kept.length > 0) return { step: 'throw', failure: firstOf(kept) };
  if (tries.some((each) => each.value?.ended === 'START_TO_CLOSE')) return { step: 'throw', failure: endedBy('dispatchRole', 'START_TO_CLOSE', run) };
  if (escalation !== undefined) return { step: 'return', answer: escalation.value };
  if (decision.action === 'hold' && noticed !== undefined) return { step: 'return', answer: { ...decision, outcome: noticed.value.outcome } };
  return { step: 'return', answer: decision };
}

/**
 * The failure a run reports for card `card` where `held`, what became of its routed role's usage-limit
 * hold as its settle answered it, did not stand whole: a refused `admission.close` record is the
 * recording halt (`R-RECORD-9`), and a closer not saved, or not known to be, a failed step.
 */
function unheldFailure(card, held) {
  if (held === 'unrecorded') return ApplicationFailure.create({ type: FAILURE_TYPES.unrecorded, message: `card #${card}'s routed role was stopped at a usage limit, and the closer of its hold was saved, but the event sink refused its admission.close record`, nonRetryable: true });
  const what = held === 'unknown' ? 'whether the closer of its hold was saved cannot be told' : 'the closer of its hold was not saved';
  return ApplicationFailure.create({ type: FAILURE_TYPES.failed, message: `card #${card}'s routed role was stopped at a usage limit, and ${what}, so admission may be open; the worker's log holds why`, nonRetryable: true });
}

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
 * limit a settle held is the first any settle held; where its closer was saved, recorded or not, it
 * has its notice, `notice`. A hold that did not stand whole, an escalation to the owner and a notice
 * that failed are kept in that order, and the first fails the run only once all of these are done;
 * any other step that failed fails it at once. The result names as `to` the column the write, the
 * role's settle or the owner's escalation moved the card to, where one did, and otherwise what
 * `placed` names, the claim's column.
 */
export function escalationNext({ card, decision, placed = {}, done }) {
  const last = done.at(-1);
  if (last === undefined) return { step: 'write' };
  if (failed(last) && !KEPT.includes(last.step)) return { step: 'throw', failure: last.failure };
  const written = done[0].value;
  if (written.outcome !== 'routed') return { step: 'return', answer: { ...decision, ...placed, outcome: written.outcome, ...moved(written) } };
  if (last.step === 'write' || (last.step === 'settle' && last.value.outcome === 'again')) return { step: 'prepare' };
  if (last.step === 'prepare') return last.value.outcome === 'made' ? { step: 'dispatch', written } : { step: 'settle' };
  if (last.step === 'dispatch') return { step: 'settle' };
  const settles = done.filter(({ step }) => step === 'settle').map(({ value }) => value);
  const settled = settles.at(-1);
  const limited = settles.map(({ held }) => held).find((held) => held !== undefined && held !== null);
  const owner = done.find(({ step }) => step === 'owner');
  const noticed = done.find(({ step }) => step === 'notice');
  if (settled.outcome === 'escalate' && owner === undefined) return { step: 'owner' };
  if ((limited === 'closed' || limited === 'unrecorded') && noticed === undefined) return { step: 'notice' };
  // A hold that did not stand whole was known first, so it is reported ahead of what failed after it (`R-RECORD-9`).
  const unheld = limited !== undefined && limited !== 'closed' ? [{ failure: unheldFailure(card, limited), cancellation: false }] : [];
  const kept = [...unheld, ...[owner, noticed].filter((each) => each !== undefined && failed(each))];
  if (kept.length > 0) return { step: 'throw', failure: firstOf(kept) };
  const final = owner === undefined ? settled : owner.value;
  return { step: 'return', answer: { ...decision, ...placed, outcome: final.outcome, ...moved(final) } };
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
