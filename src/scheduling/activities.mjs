// ABOUTME: L3's Temporal activities: `decide`, which reads a card and answers L2's next action, the
// Writes activities, the merge, and the Dispatch activities, which heartbeat and end their groups
// however they end; each class's limits; and the wrapper at every activity's boundary, which keeps
// what an activity threw on the host.

import { randomUUID } from 'node:crypto';
import { inspect } from 'node:util';

import { activityInfo, ApplicationFailure, CancelledFailure, cancellationSignal, heartbeat, log } from '@temporalio/activity';

import { CATEGORIES, OWNER, stepTimeout } from '../config/validate.mjs';
import { SIGN_STOPPED } from '../execution/groups.mjs';
import { keepOutput } from '../execution/kept-output.mjs';
import { roleDispatch } from '../execution/role.mjs';
import { dispatch as dispatchOnL1, earlierAttemptsEnded, endRecordedGroups, preparationStop } from '../execution/run.mjs';
import { stepDispatch } from '../execution/step.mjs';
import { LINE_DELETED, LINE_MOVED, SCRATCH_REFUSED } from '../execution/workspace.mjs';
import { EVENT_REFUSED, NOT_STARTED, READ_TIMEOUT, whenElapsed } from '../substrate/process.mjs';
import { dispatchedEscalation } from '../workflow/escalation.mjs';
import { admissions, heldAs, refusedAgain, trialAt } from './admission.mjs';
import { judgeIdentity } from '../workflow/judges.mjs';
import { FAILURE_TYPES, MARKS } from './failures.mjs';
import { CODES, coded, recoded } from '../workflow/next-action.mjs';
import { causeOf, closeFailures, limitReason } from '../workflow/status-issue.mjs';
import { REVIEW_WITHHELD, limitCleared, unrecordedNamed, usageLimitAnswer } from '../workflow/transitions.mjs';
import { eligible, labelsUnread, scratchEnded } from './loop.mjs';
import { mergeWaits } from './merge-wait.mjs';

/**
 * What every class shares: one attempt (`D40` rule 2), and a cancelled run that closes only once its
 * activity has settled, so a cancellation closes no run over a write in flight. Neither Decide nor
 * Writes heartbeats, so a dead worker's activity of theirs is ended by its start-to-close timeout alone.
 */
const SETTLES = { cancellationType: 'WAIT_CANCELLATION_COMPLETED', retry: Object.freeze({ maximumAttempts: 1 }) };

/**
 * Each class's limits, as a workflow schedules its activities, in milliseconds. `decide` reads the
 * forge, a minute at most a call (`FORGE_TIMEOUT`), and about ten calls one after another. The
 * longest Writes activity is the maker's settle, whose last re-read starts up to a minute and one
 * slow read after its first; with every forge call at its own bound, one whose head stays stale
 * ends 725 seconds in, which a quarter of an hour holds. A longer limit would hold a dead worker's claim longer.
 * An activity that finds its limit passed starts no further write (`guarded`), and the claim is redone.
 */
const DECIDE = Object.freeze({ ...SETTLES, startToCloseTimeout: 600_000 });
const WRITES = Object.freeze({ ...SETTLES, startToCloseTimeout: 900_000 });

/**
 * The merge's limits. Its last read of mergeability may start a minute after its first
 * (`R-SCHED-26`), and that read reads each commenter's permission in turn, a minute at most each:
 * Codex r29 F1's trace on #1605 reaches its merge call about an hour in. Its start-to-close timeout is
 * twice that, a judgment. The gate's waits (`R-SCHED-171`) are outside that sizing: on a slow enough
 * forge the timeout can end a merge the gate still holds, which a later pull asks for again
 * (`ARCHITECTURE.md`, "Activities", rule 1).
 *
 * It heartbeats, so the Service ends a dead worker's merge a heartbeat timeout
 * after its last beat rather than hours on. Its write must end before that (`guarded`), so the
 * heartbeat timeout holds a forge call's whole timeout, the write fence's margin, the time between
 * two heartbeats, the worker's second before sending one, and a read of the Service: 107 seconds,
 * which two minutes holds. It has no schedule-to-start or schedule-to-close timeout, because a merge
 * queued on the one-slot `rigger-merge` worker may wait over an hour for the one before it.
 */
const MERGE = Object.freeze({ ...SETTLES, startToCloseTimeout: 7_200_000, heartbeatTimeout: 120_000 });

/** The limits each activity is scheduled under, by its type name: the closed set of those names. */
export const LIMITS = Object.freeze({
  decide: DECIDE, changeColumn: WRITES, statusNotice: WRITES, holdNotice: WRITES, escalate: WRITES, settleMaker: WRITES, settleMerge: WRITES, settleRole: WRITES, settleJudge: WRITES, merge: MERGE,
});

/**
 * How much longer than its step's or role's own timeout a dispatch may run, in milliseconds. A
 * judgment: before its command starts, L1 ends what an earlier attempt left (`R-STATE-51`) and makes
 * a role's scratch directory; after its timeout, L0 ends the group, its census and its sweep, whose
 * reads `EXIT_BOUND` bounds, L1 sweeps a judge's leftovers, L2 reads the card's labels, and L1 removes
 * the role's scratch directory. Five minutes holds all of them unless a git call of the removal hangs,
 * since one may take the whole five by itself. A dead worker's dispatch is ended sooner, by its
 * heartbeat timeout.
 */
const BEYOND = 300_000;

/**
 * The Dispatch class's limits, by activity, in milliseconds. A dispatch and the workspace's changes
 * keep `SETTLES`, so a cancelled run closes only once they have settled (rule 2 of "Activities").
 * `dispatchStep` and `dispatchRole` heartbeat, so the start-to-close here is what their step's or
 * role's timeout is extended by, and `dispatchLimits` sets both of their own. Workspace preparation
 * and removal never heartbeat, so a cancel reaches neither and each runs to its end; a quarter of
 * an hour holds L1's git calls, as Writes' does its forge calls, a judgment. Group ending has only
 * a start-to-close, past the 60 seconds `R-STATE-50` allows L1 to end a group, with room for its
 * reads (`READ_TIMEOUT`) on each entry: two minutes, a judgment.
 */
export const DISPATCH_LIMITS = Object.freeze({
  dispatchStep: Object.freeze({ ...SETTLES, startToCloseTimeout: BEYOND }),
  dispatchRole: Object.freeze({ ...SETTLES, startToCloseTimeout: BEYOND }),
  prepareWorkspace: Object.freeze({ ...SETTLES, startToCloseTimeout: 900_000 }),
  removeWorkspace: Object.freeze({ ...SETTLES, startToCloseTimeout: 900_000 }),
  endGroups: Object.freeze({ ...SETTLES, startToCloseTimeout: 120_000 }),
});

/**
 * The limits Dispatch activity `name` is scheduled under, where `decided` is what `decide` answered
 * for its dispatch: for `dispatchStep` and `dispatchRole`, the heartbeat timeout `decide` read, and a
 * start-to-close `BEYOND` the step's or role's own `timeout`; for any other, its limits as they stand.
 */
export function dispatchLimits(name, { heartbeatTimeout, timeout } = {}) {
  const limits = DISPATCH_LIMITS[name];
  if (name !== 'dispatchStep' && name !== 'dispatchRole') return limits;
  return { ...limits, startToCloseTimeout: timeout + limits.startToCloseTimeout, heartbeatTimeout };
}

/** The closed set of types a failure leaves an activity with, which the failure converter owns. */
export { FAILURE_TYPES };

/** The code of a write refused because the Service no longer awaits its activity, or its time is up. */
const ENDED = 'ACTIVITY_ENDED';

/**
 * The closed sets of the actions L2 answers for a card, a removal's following action among them,
 * and of what a write's result says came of it.
 */
export const ACTIONS = Object.freeze(['dispatch', 'judge', 'continue', 'remove', 'move', 'return', 'merge', 'escalate', 'refuse', 'ignore', 'again', 'hold', 'stop', 'settled']);
/**
 * What became of a usage limit's hold a routed role's settle answers, as v0's `limited` tells them
 * apart: its closer saved; saved, with its `admission.close` record refused; not saved; or not known
 * to be saved.
 */
const HELD = Object.freeze(['closed', 'unrecorded', 'unsaved', 'unknown']);
const OUTCOMES = ['moved', 'kept', 'routed', 'placed', 'closed', 'gone', 'review', 'escalate', 'set-aside', 'withheld', 'left', 'merged', 'already merged', 'refused', 'not merged', 'made', 'removed', 'ran', 'ended', 'unmade', 'unstarted', 'again', 'settled', 'held'];

/**
 * How long before its start-to-close timeout an activity's last write reaches its own timeout. From
 * there L0's read bounds let it take one `READ_TIMEOUT` for its census and two for the read before
 * its kill. The second is for L0's pauses. A timer that fires late, clocks that differ or a process
 * that outlives its kill can still carry a write past the Service's deadline. `ARCHITECTURE.md`,
 * "Releasing a claim", has the card's next claim wait for that write.
 */
const MARGIN = 3 * READ_TIMEOUT + 1_000;

/**
 * When the Service ends the attempt of the activity running now at its start-to-close timeout, on
 * this host's clock `now` and short of `MARGIN`. The Service counts that timeout from when it
 * started the attempt, which this code may run long after. It scheduled the attempt no later than
 * that, so the time is counted from there; where this host's clock is behind the Service's, its own
 * read is the earlier of the two, and the time is counted from that.
 */
const attemptEnds = (now) => {
  const { startToCloseTimeoutMs, currentAttemptScheduledTimestampMs } = activityInfo();
  return Math.min(currentAttemptScheduledTimestampMs, now()) + startToCloseTimeoutMs - MARGIN;
};

/** The type `original` leaves its activity with, from it or any cause of it, however its thrower made it. */
function typeOf(original) {
  if (original?.makerWork === 'unreadable') return FAILURE_TYPES.unread;
  let failure = original;
  for (let depth = 0; depth < 20 && failure instanceof Error; depth += 1, failure = failure.cause) {
    if (failure.code === ENDED) return FAILURE_TYPES.ended;
    if (failure.code === EVENT_REFUSED || failure.halt === true) return FAILURE_TYPES.unrecorded;
  }
  return FAILURE_TYPES.failed;
}

/** What `read` answers, or `otherwise` where it throws: reading a thrown value runs code its thrower supplied. */
const reading = (read, otherwise) => {
  try {
    return read();
  } catch {
    return otherwise;
  }
};

/**
 * Whether `thrown` is what the SDK's worker takes for a cancellation once the activity's signal is
 * aborted: its own `CancelledFailure`, or an `AbortError`, as its `isAbortError` tells one. The SDK
 * exports that only from a path it marks internal.
 */
const cancels = (thrown) => thrown instanceof CancelledFailure || (typeof thrown === 'object' && thrown !== null && thrown.name === 'AbortError'
  && typeof thrown.message === 'string' && (thrown.stack == null || typeof thrown.stack === 'string'));

/**
 * What leaves activity `name` where it threw `original`: the activity's cancellation, or a failure
 * Temporal does not retry. Neither holds anything of `original`, which goes to the worker's log on
 * the host under the log id the failure names, nor a stack trace, which would name paths on the host.
 * A failure after the activity saved its hold's closer carries the `holdSaved` mark of `MARKS` in
 * `src/scheduling/failures.mjs`, so the card workflow still gives the hold its notice.
 * The log entry is one string, because the SDK's logger cuts long text in what it is handed beside it,
 * and it gives the message apart, because `inspect` shows an error by its stack, which need not hold it.
 */
function leaving(name, original, columns = {}, take = () => false) {
  let failure;
  if (cancellationSignal().aborted && reading(() => cancels(original), false)) {
    failure = new CancelledFailure(`activity ${name} was cancelled`);
  } else {
    const type = reading(() => typeOf(original), FAILURE_TYPES.failed);
    const id = `log-${randomUUID()}`;
    if (!reading(() => take(original, id), false)) logged(`activity ${name}`, original, id);
    const took = reading(() => Object.keys(columns).find((key) => typeof original.column === 'string' && columns[key] === original.column), undefined);
    const held = reading(() => original.holdSaved === true, false);
    failure = ApplicationFailure.create({ message: `activity ${name} failed; the worker's log holds why under ${id}${took === undefined ? '' : `${TOOK}${took}`}`, type, nonRetryable: true, details: held ? [MARKS.holdSaved] : undefined });
  }
  failure.stack = undefined;
  return failure;
}

/** What a failure's message ends with, before a column's key, where the board took the move to that column before the activity failed. */
const TOOK = '; the board took its move to ';

/**
 * The key of the column a failure `leaving` made names as the one the board took its activity's move
 * to, as a change that moved the card and then failed carries its `column`; undefined where it names none.
 */
export const tookMove = (message) => {
  if (typeof message !== 'string') return undefined;
  const at = message.lastIndexOf(TOOK);
  return at === -1 ? undefined : message.slice(at + TOOK.length);
};

/**
 * Whether the worker has told the activity running now that the Service no longer awaits it: its
 * cancellation signal aborted because the activity timed out, or because the Service no longer
 * knows it. A cancel the run asked for is not one: the run waits it out
 * (`WAIT_CANCELLATION_COMPLETED`). The SDK names the reason in the abort's message.
 */
const ended = () => cancellationSignal().aborted && ['TIMED_OUT', 'NOT_FOUND'].includes(reading(() => cancellationSignal().reason?.message, undefined));

/**
 * Writes `original`, what `what` failed with, to the worker's log on the host as one string, giving
 * its message apart, under the log id `id`, and answers that id: the activity's log, or `to`.
 */
export function logged(what, original, id = `log-${randomUUID()}`, to = log) {
  const message = reading(() => `${original.message ?? ''}`, '');
  const inspected = reading(() => inspect(original, { maxStringLength: Infinity }), `a thrown ${typeof original}`);
  reading(() => to.error(`${what} failed (${id}): ${message}\n${inspected}`));
  return id;
}

/**
 * `sink`, whose every emitter writes each event the sink refuses to the worker's log on the host,
 * naming the event, its fields and the refusal, and then throws the refusal on as the sink did.
 */
export const reporting = (sink) => ({ ...sink, emitter: (context) => {
  const emitter = sink.emitter(context);
  return { ...emitter, emit: (event, fields) => {
    try {
      return emitter.emit(event, fields);
    } catch (refusal) {
      logged(`the record of ${event} ${reading(() => inspect({ ...context, ...fields }, { breakLength: Infinity, depth: 4 }), '')}`, refusal);
      throw refusal;
    }
  } };
} });

/** `sink`, whose every emitter adds to `refusals` each event the sink refuses, and then throws the refusal on as the sink did. */
const noting = (sink, refusals) => ({ ...sink, emitter: (context) => {
  const emitter = sink.emitter(context);
  return { ...emitter, emit: (event, fields) => {
    try {
      return emitter.emit(event, fields);
    } catch (refusal) {
      refusals.push(event);
      throw refusal;
    }
  } };
} });

/**
 * The wrapper at every activity's boundary: `act`, as activity `name`, whose every throw leaves as
 * `leaving` says, naming by its key in `columns` the column a move the board took went to. The
 * claim's report of the card its input names takes the original, as `take` does.
 */
export const bounded = (name, act, columns, report) => async (input) => {
  try {
    return await act(input);
  } catch (original) {
    throw leaving(name, original, columns, (failure, id) => report?.take(input, failure, id));
  }
};

/**
 * What the claims of one engine process report to its verb ("What a claim reports to its verb"),
 * kept in `reports` by card for the run whose activity adds to it, so a later run of the card
 * begins a report of its own: `reached`, the card's account as v0's per-card path gives it, which
 * `reached` adds fields to and `judged` adds a judge to, in place of its earlier try; `signs`, those
 * of each dispatch's outcome; and `failure`, the original of the first throw the wrapper took from an
 * activity of the card, under its `logId`, each later one left to the wrapper to log. A judge's
 * activity that threw hands back no outcome, as v0's `judges` names it. An activity of another run
 * than the one the report is of, such as a terminated run's late one, adds nothing.
 */
/** What the verb says of `original`: its words, and its cause's where they do not already hold them, as v0's failures carry both. */
const said = (original) => (original?.cause instanceof Error && !causeOf(original).includes(original.cause.message) ? `${causeOf(original)}: ${original.cause.message}` : causeOf(original));

/** Takes card `card`'s report from `reports` for its verb, leaving its slot to the next run, so a run taken adds nothing after (`R-RECORD-9`). */
export const collect = (reports, card) => {
  const report = reports.get(card);
  reports.set(card, { collected: [...(report?.collected ?? []), report?.run] });
  return report;
};

export const claimReporter = (reports) => {
  const run = () => activityInfo().workflowExecution.runId;
  const of = (card) => (reports.get(card)?.run === run() ? reports.get(card) : undefined);
  // A slot no run holds takes the first report of a run whose report was not taken already.
  const told = (card, fields) => {
    const { run: holder, collected = [] } = reports.get(card) ?? {};
    if (of(card) || (holder === undefined && !collected.includes(run()))) reports.set(card, { ...(of(card) ?? { run: run(), ...(collected.length > 0 && { collected }) }), ...fields });
  };
  const reached = (card, fields) => told(card, { reached: { ...of(card)?.reached, ...fields } });
  const judged = (card, role, outcome, failure) => {
    const judges = [...(of(card)?.reached?.judges ?? []).filter((each) => each.role !== role), { role, ...(outcome === undefined ? {} : { outcome }), ...(failure === undefined ? {} : { failure }) }];
    const place = (each) => (of(card)?.named ?? []).indexOf(each.role);
    reached(card, { judges: judges.sort((one, other) => place(one) - place(other)) });
  };
  return {
    of, told, reached, judged,
    signed: (card, ran) => told(card, { signs: [...(of(card)?.signs ?? []), ...(ran?.value?.signs ?? ran?.reason?.signs ?? [])] }),
    take: ({ card, judge } = {}, original, id) => {
      if (card !== undefined && of(card)?.failure === undefined) told(card, { failure: original, logId: id });
      // A judge whose dispatch L1 ran with a record refused has L1's outcome, as v0's path gives it.
      if (card !== undefined && judge !== undefined) judged(card, judge, original?.outcome, original?.outcome === undefined ? new Error(`card #${card}'s judge \`${judge}\` handed back no outcome: ${said(original)}`, { cause: original }) : undefined);
      // The report took it only where its run's report now holds it; the wrapper logs any other.
      return card !== undefined && of(card)?.logId === id;
    },
  };
};

/**
 * The fields of `fields` that hold a value, each checked to be a value the Service may store
 * (`ARCHITECTURE.md`, boundary rule 2): a string of its closed set, a commit's SHA or a number. A
 * role or a step is checked against the config's names, `names.roles` and `names.steps`, as a
 * column is against `columns`, each judge of `judges` field by field, and each withheld judge of
 * `withheld` as a role, and `lineStop` as one of L1's codes for a line of work moved or deleted. No check converts the
 * value it reads, so a value of another type that reads as one is refused.
 */
function storable(fields, columns, names = { roles: [], steps: [] }) {
  const among = (set) => (value) => typeof value === 'string' && set.includes(value);
  const numbered = (value) => Number.isSafeInteger(value) && value > 0;
  const listOf = (each) => (value) => Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype && value.every(each);
  const judge = (value) => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype
    && Object.keys(value).sort().join() === 'role,steps' && among(names.roles)(value.role) && listOf(among(names.steps))(value.steps);
  const admits = {
    action: among(ACTIONS), following: among(ACTIONS), code: among(CODES), to: among(Object.keys(columns)),
    category: among(CATEGORIES), outcome: among(OUTCOMES), pull: numbered, issue: numbered, unknown: (value) => value === true, gateBehind: (value) => value === true, held: among(HELD),
    head: (value) => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value),
    heartbeatTimeout: numbered, heartbeatInterval: numbered, timeout: numbered,
    role: among(names.roles), step: among(names.steps), round: numbered, prepare: (value) => value === true, judges: listOf(judge),
    withheld: listOf(among(names.roles)), finished: (value) => value === true, lineStop: among([LINE_MOVED, LINE_DELETED]),
    retake: (value) => value === true,
  };
  const held = Object.entries(fields).filter(([, value]) => value !== undefined);
  for (const [field, value] of held) {
    if (!admits[field](value)) throw new Error(`an activity's result holds ${JSON.stringify(value)} as ${field}, which the Service may not store`);
  }
  return Object.fromEntries(held);
}

/** How long the merge's write waits before reading again a Service that holds no heartbeat it sent for the write yet, in milliseconds: the `rigger-merge` worker's throttle. */
const HEARD = 1_000;

/** How many heartbeats a merge sends in each heartbeat timeout, so one late or lost beat leaves it standing. */
const BEATS = 5;

/** What `merge.end` names of L2's merge answer `answer`: its outcome, reason and context, as v0's lane names them. */
const named = ({ outcome, reason, context }) => ({ outcome, ...(outcome === 'merged' ? {} : { reason: reason ?? (outcome === 'already merged' ? 'the forge held the pull request as merged already' : `the forge ${outcome} the merge call`) }), ...(context === undefined ? {} : { context }) });

/**
 * L2's judge answer `owed` as `eligible` kept it, `kept`, carrying L2's code and reason: the panel of
 * its judges a no-clock run has not started, or, where it started every one, `ignore` saying so.
 */
const keptWhy = (kept, owed) => (kept.action === 'judge' ? recoded(owed, kept) : coded(owed.code, kept, `every judge L2 owes was started in this invocation already, so none is dispatched again: ${owed.why}`));

/** What `answers`, L2's newest answer for each card, holds for `card` from the run asking now, or a throw where it holds none. */
/**
 * v0's account of a card whose maker `attempt` ran, with L2's settle of it `settled`, as
 * `Promise.allSettled` records it: its workspace, its maker's outcome, and, for a continuing
 * attempt, the pull request and head it continued.
 */
const makerReached = (attempt, settled) => ({
  workspace: attempt.workspace?.path, outcome: attempt.maker, settled,
  ...(attempt.continuing && attempt.continued !== undefined ? { action: 'continue', pull: attempt.continued.pull, head: attempt.continued.head } : {}),
});

function keptIn(answers, card) {
  const held = answers.get(card);
  if (held?.run !== activityInfo().workflowExecution.runId) throw new Error(`card #${card} has no answer of L2's from this run, so there is nothing to carry out`);
  return held;
}

/**
 * The longest time L1 may run what `answer` dispatches, in milliseconds: its provisioning step's,
 * its maker's, or, for judges, each judge's and each of its steps'. Undefined where it dispatches
 * nothing yet, as an attempt whose workspace is still to be made does.
 */
function longestTimeout(answer) {
  if (answer.step !== undefined) return stepTimeout(answer.step);
  if (answer.maker !== undefined) return answer.maker.timeout;
  if (answer.action !== 'judge' || !(answer.judges?.length > 0)) return undefined;
  return Math.max(...answer.judges.flatMap((judge) => [judge.timeout, ...(judge.steps ?? []).map(stepTimeout)]));
}

/**
 * The closed sets of names a config gives that `decide`'s result may hold: `roles`, each role it
 * declares and the owner, the one judge that is no role, and `steps`, each provisioning step it
 * declares. A valid config's makers and judges are among them.
 */
export const configNames = ({ roles = {}, provisioning = {} }) => ({ roles: [...Object.keys(roles), OWNER], steps: Object.keys(provisioning) });

/**
 * L2's answer for judge `judge` of card `card` whose dispatch ended with `outcome`, as v0's loop
 * settles a judge: its pull request's comments read through the facts call `facts` against the
 * judge's own pull, and the card's events through `readRecord`, both handed to L2 through `ask`.
 * A record that could not be read fails it once L2 has answered.
 */
export async function judgeSettle({ card, judge, outcome, ask, facts, readRecord }) {
  const comments = await facts([], { judge });
  const [history] = await Promise.allSettled([Promise.resolve().then(() => readRecord().filter((event) => event.card === card))]);
  const decision = ask({ judgeSettled: { judge, outcome, comments, record: history } });
  if (history.status === 'rejected') throw new Error(`card #${card}'s judge ${judge.role} was settled, and the event record could not be read: ${history.reason?.message}`, { cause: history.reason });
  return decision;
}

/** Whether `outcome`, a dispatch's as `Promise.allSettled` records it, never started its command, or had its scratch directory refused. */
const unstarted = (outcome) => outcome.status === 'rejected' && [NOT_STARTED, SCRATCH_REFUSED].includes(outcome.reason?.code);

/**
 * L2's answer for judge `role` of `held`, the run's kept answer, whose directory L1 could not make,
 * or whose dispatch never started, as `outcome` records it: handed to L2 as v0's `directories` ask
 * hands it, with the first such failure where L2 had the judge tried once more. For a dispatch,
 * `retried`, L2's first answer of one more try answers `again`. A hold closes admission at once,
 * as v0's `heldJudge` closes it, and answers `held`, and beside it `held: 'unrecorded'` where its
 * closer was saved and the sink refused its `admission.close` record, written to the worker's log;
 * an escalation answers `escalate`, and any other answer `withheld`, each kept for the panel's
 * decision. L2's halt fails with the failure.
 */
async function unmadeJudge(held, role, outcome, { retried = false } = {}) {
  const ran = held.panel[role];
  const decision = held.ask({ directories: { [role]: { ...outcome, ...(ran.firstFailure === undefined ? {} : { firstFailure: ran.firstFailure }) } } });
  if (decision.halt) throw outcome.reason;
  if (retried && decision.action === 'again' && ran.firstFailure === undefined) {
    ran.firstFailure = outcome;
    return { outcome: 'again' };
  }
  ran.decision = decision;
  if (decision.action === 'hold') {
    try {
      await held.closeHold({ ...decision, role });
    } catch (failure) {
      if (failure.code !== EVENT_REFUSED || failure.closed === undefined) throw failure;
      logged(`card #${held.item.number}'s judge \`${role}\`'s hold`, failure);
      return { outcome: 'held', held: 'unrecorded' };
    }
    return { outcome: 'held' };
  }
  return { outcome: decision.action === 'escalate' ? 'escalate' : 'withheld' };
}

/**
 * What dispatch `outcome.dispatch` of judge `role` of `held`, the run's kept answer, comes to, its
 * L1 outcome `outcome` and its instruction `judge`: concluded once, by whichever reaches it first of
 * the dispatch's own return and its settle, so a completion the Service never received counts the
 * dispatch no second time ("Redo on Temporal"). One that never started is handed to L2 at once
 * (`unmadeJudge`); one that ran is settled through `judgeSettle`, as v0 settles each judge as its
 * dispatch ends, whatever another judge's came to, and answers `escalate` where L2 escalates it.
 */
function concluded(held, role, judge, outcome) {
  const ran = held.panel[role];
  if (ran.concluded?.dispatch !== outcome.dispatch) ran.concluded = { dispatch: outcome.dispatch, answer: concluding(held, role, judge, outcome) };
  return ran.concluded.answer;
}

/** Concludes dispatch `outcome.dispatch` of judge `role` of `held`, as `concluded` says. */
async function concluding(held, role, judge, outcome) {
  if (unstarted(outcome)) return unmadeJudge(held, role, outcome, { retried: true });
  const ran = held.panel[role];
  ran.decision = await held.settleJudge(judge, outcome);
  return { outcome: ran.decision.action === 'escalate' ? 'escalate' : 'ran', finished: ran.decision.finished };
}

/**
 * The activities `LIMITS` names, for the engine's process. A workflow hands each a card's number, or
 * ids and enums beside it, and is answered with the like. L2's whole answer stays here, for the
 * write that carries it out in the same run; a write that finds none fails, and the claim is redone.
 *
 * - `board`, L0's board reads, `columns`, the config's columns by key, and `facts`, L2's facts call;
 * - `changes(send)`, L2's column changes sending every forge call through the `send` it is handed,
 *   and `send`, the forge runners' spawn;
 * - `awaited({ workflowId, runId, activityId })`, whether the Service still awaits that activity, as
 *   L0's `activityAwaited` answers it;
 * - `beaten({ workflowId, runId, activityId })`, the Service's record of that activity: the details
 *   of the last heartbeat it holds, when it holds it from, and when it started the attempt, as L0's
 *   `activityBeat` answers it;
 * - `maker(card)`, what the card's maker left: L1's `outcome`, its `dispatch` id, the `tip` L1 read
 *   or the `tipFailure` reading it, its `workspace`, what it `left` there unsaved, as L1 counted it,
 *   and `noClock` where no clock trigger is declared;
 * - `notices`, the engine's queue of L2's notice calls, each call handed the `notice` to make it
 *   with: `hold({ card, answer, closer, notice })`, `closer` the hold's as `admission` linked it,
 *   `follow({ issue, notice })`, and `close({ issues, notice })`, `notice(issues)` closing the
 *   status issues once a limit resets, each answering what L2 did;
 * - `admission`, the engine's one admission handle, whose `close({ kind, reason })` closes admission
 *   and answers the closer it links, for a hold: `decide`, or the activity where L2 answers a judge's
 *   hold, closes admission before it returns (`R-FAIL-8`; `ARCHITECTURE.md`, "Where each part lives");
 * - `sink`, and `now`, `pause` and `timers`, the clock: `timers`, `schedule` and `cancel`, are
 *   what a heartbeat waits on, and Node's own where none is given;
 * - `readHeartbeat()`, the live read of the heartbeat settings, which `decide` makes once for each
 *   dispatch it answers, and answers in its result with the longest time L1 may run that dispatch;
 * - `readRecord()`, the event record's events in order, which a judge's settle reads;
 * - `makerOf(item)`, the role L2 names as the maker of the card `item`, which a step in the attempt's
 *   workspace prepares for, since L3 reads no kind;
 * - `names`, the config's closed sets of role names, `roles`, and provisioning step names, `steps`,
 *   which `decide`'s result may hold;
 * - `answers`, L2's newest answer for each card, shared with `dispatchActivities`;
 * - `memory`, a no-clock run's memory, shared with `loop()` and `dispatchActivities`, against
 *   which `decide` passes a judge panel through `eligible`, or none for any other run.
 *
 * `maker(card, left)` is handed what this run kept of the card's maker, `left`: its `outcome`,
 * `dispatch` id and `workspace` path, and for a maker that started from the beginning its line's
 * `branch` and `start`, which what it answers, or the promise it answers settles to, overrides; it
 * is read inside the settle, so what it throws leaves as the settle's failure.
 */
export function activities({ board, columns, facts, changes, send, awaited, beaten, maker, notices, admission, sink, readHeartbeat, readRecord = () => [], makerOf = () => undefined, names = { roles: [], steps: [] }, answers = new Map(), reports, memory, now = Date.now, pause = (delay) => new Promise((resolve) => { whenElapsed(delay, resolve, { hold: true }); }), timers = {} }) {
  if (typeof send !== 'function') throw new Error(`L3 was handed no spawn for its activities' forge calls, so it could not stop a write: send is ${typeof send}`);
  if (typeof readHeartbeat !== 'function') throw new Error(`L3 was handed no read of the live heartbeat settings, so it could not decide a dispatch: readHeartbeat is ${typeof readHeartbeat}`);
  // A process with no claims to report to, as a test's, logs every failure, as the wrapper does.
  const report = reports === undefined ? undefined : claimReporter(reports);
  /** This run's own entry for `card`, or undefined where another run made it. */
  const ours = (card) => {
    const held = answers.get(card);
    return held?.run === activityInfo().workflowExecution.runId ? held : undefined;
  };
  // An answer that begins no attempt stays in the one this run is in, and never takes an earlier run's.
  // `labelReads`, what the latest read of the card's labels showed, stands for the whole run, as `scratchEnded` keeps it.
  const keep = (card, item, answer, attempt = ours(card)?.attempt, decided = {}) => answers.set(card, { run: activityInfo().workflowExecution.runId, item, answer, attempt, labelReads: ours(card)?.labelReads ?? {}, ...decided });
  /**
   * The attempt `answer` is of, `item` being the card it was made from and `held` what this run kept
   * before it. As v0's `attempt` has it (`loop.mjs`), the answer that began an attempt says how its
   * maker is settled, and its card is the one settled, whatever its steps' and its maker's answers
   * say. Another try at it, L2's `again`, keeps both, its maker's settle behind it or not. Any other
   * answer ends it, as a settle not followed by one does. Its workspace is made from `startsFrom`,
   * as v0's loop makes it: a continuing answer's head, an answered card's `from`, or none, fresh.
   */
  const attemptOf = (item, answer, held) => {
    const next = { id: randomUUID(), number: (held?.attempt?.number ?? 0) + 1 };
    // Each attempt keeps what it has run so far, for `decide` to hand L2 as v0's loop does: its steps'
    // outcomes and its maker's, and, after another try, the first attempt's failure.
    const fresh = { outcomes: [], maker: undefined };
    // The line of work the attempt began on, as v0's loop keeps its card: the head and `from` its first answer named.
    const line = { head: answer.head, from: answer.from };
    if (answer.action === 'continue') return { item, line, continuing: true, continued: answer, startHead: answer.head, startsFrom: answer.head, rulings: answer.markers ?? [], settled: false, ...fresh, ...next };
    if (held?.attempt !== undefined && answer.action === 'again') return { ...held.attempt, settled: false, workspace: undefined, unmade: undefined, unstarted: undefined, ...fresh, firstFailure: held.attempt.firstFailure ?? answer.failure, ...next };
    if (answer.action !== 'dispatch') return undefined;
    return held?.attempt?.settled === false ? held.attempt : { item, line, continuing: answer.from !== undefined, startsFrom: answer.from, rulings: [], settled: false, ...fresh, ...next };
  };
  const kept = (card) => keptIn(answers, card);
  // Each card's latest close for a hold under this run's claim, with the hold it closed for.
  const holds = new Map();
  // The same closes by card and cause, as `heldAs` keys them.
  const causes = new Map();
  /**
   * Whether `hold`, a card's close under this run's claim, still answers for the card, as v0's
   * `stands` says: its close failed, admission cannot be read, or its closer is listed. A closer the
   * owner's `resume` removed answers for nothing, so the card's next hold closes admission again.
   */
  const stands = async (hold) => {
    const closer = await hold.closer.catch(() => undefined);
    if (closer === undefined || typeof admission.read !== 'function') return true;
    try {
      const { closers = [], unreadable } = admission.read();
      return unreadable !== undefined || closers.some((each) => each.id === closer.id);
    } catch {
      return true;
    }
  };
  /**
   * Closes admission for L2's `hold` answer `answer` of `card` through `admission`, as v0's
   * `holding` closes it, its reason naming the card, the judge where the hold is a judge's, and each
   * of L2's two failures, or, for a dispatch stopped at a usage limit, what `limitReason` says. A
   * card's hold in this run answers its earlier close of the same cause while that close `stands`,
   * in flight or done, and closes admission again once it does not. A closer admission saved whose `admission.close`
   * record the sink refused stands as the hold's, as v0's `closing` has it, so its notice is given
   * from it; the close still rejects, carrying it as `closed`.
   */
  const closed = async (card, answer) => {
    const run = activityInfo().workflowExecution.runId;
    const key = heldAs(card, answer.limit);
    for (let hold = causes.get(key); hold?.run === run; hold = causes.get(key)) {
      if (await stands(hold)) {
        holds.set(card, hold);
        return hold.closing;
      }
      if (causes.get(key) === hold) causes.delete(key);
    }
    if (typeof admission?.close !== 'function') throw new Error(`L3 was handed no admission handle, so it could not close admission for card #${card}'s hold`);
    const whose = answer.role === undefined ? `card #${card}` : `card #${card}'s judge \`${answer.role}\``;
    const reason = answer.limit !== undefined ? limitReason(answer) : `${whose} was held after two failures the same way: ${JSON.stringify(answer.firstFailure)}, then ${JSON.stringify(answer.failure)}`;
    // A closer saved whose `admission.close` record the sink refused is a refused record, as `recorded` reports one (`R-RECORD-9`).
    const closing = admission.close({ kind: 'hold', reason, limit: answer.limit, card }).catch((thrown) => {
      if (!admissions(thrown) || thrown.closed === undefined) throw thrown;
      throw Object.assign(new Error(`card #${card}'s hold saved its closer, but the sink refused its admission.close record`, { cause: thrown }), { code: EVENT_REFUSED, closed: thrown.closed });
    });
    const closer = closing.catch((thrown) => {
      if (thrown.code === EVENT_REFUSED && thrown.closed !== undefined) return thrown.closed;
      throw thrown;
    });
    // Whoever reads the close reads its failure; the closer's own is read by the hold's notice, if any.
    closer.catch(() => {});
    const hold = { run, answer, closing, closer };
    causes.set(key, hold);
    holds.set(card, hold);
    return closing;
  };
  /**
   * Closes admission where `outcome`, how the dispatch of `role` for `card`, the board's `item`,
   * ended, was stopped by its provider at a usage limit, as L2's `usageLimitAnswer` answers it before
   * L2 reads the forge (`R-FAIL-9`; "A provider's usage limit"). A dispatch's settle calls it first,
   * and then goes on whatever it came to, as v0's `limited` has it. It answers what became of the
   * hold, as `HELD` names it, a failed close written to the worker's log, or undefined for no limit.
   * Where L2 answers that the dispatch met no limit, its provider's closers go, as v0's `limited`
   * removes them, what failed of it written to the worker's log (`R-SCHED-178`).
   */
  const limitHeld = async (card, item, role, outcome) => {
    const hold = usageLimitAnswer(item, role, outcome);
    const met = hold === undefined ? limitCleared(outcome) : undefined;
    if (met !== undefined && typeof admission?.unlimited === 'function') await reopened(card, () => admission.unlimited({ ...met, started: outcome.started, card }));
    if (hold === undefined) return undefined;
    try {
      await closed(card, hold);
      return 'closed';
    } catch (failure) {
      logged(`card #${card}'s usage-limit hold`, failure);
      if (failure.code === EVENT_REFUSED && failure.closed !== undefined) return 'unrecorded';
      return admissions(failure) && failure.unknown ? 'unknown' : 'unsaved';
    }
  };
  /**
   * Has `reset` remove limits' closers, and where admission is then open, has L2 close every status
   * issue, saying the limit reset, as v0's `reopened` does: the close takes its turn in `notices`,
   * the engine's queue of L2's notice calls ("Admission after a usage limit", steps 1 and 3). What
   * failed goes to the worker's log, and each issue left open, and a listing of the labelled issues
   * that failed, is also recorded as `notice.failed` naming it (`R-SCHED-176`, `R-SCHED-180`). A write
   * made whose record the sink refused stands as made, and goes to the log (`R-RECORD-9`).
   */
  const reopened = async (card, reset) => {
    const [removing] = await Promise.allSettled([reset()]);
    const { opened = [], failed = [removing.reason] } = removing.value ?? {};
    for (const failure of failed) logged(`card #${card}'s removal of a reset limit's closer`, failure);
    if (opened.length === 0 || admission.read().state !== 'open') return;
    const issues = opened.filter(({ issue }) => issue !== undefined).map(({ issue }) => Number(issue));
    const notice = (named) => guarded().notice.close(named, { reset: true });
    const [closing] = await Promise.allSettled([notices.close({ issues, notice })]);
    const { left = [], unrecorded = [], unread } = closing.status === 'rejected' ? { left: [{ why: reading(() => `${closing.reason.message}`, `a thrown ${typeof closing.reason}`) }] } : closing.value;
    for (const { issue, write, why } of unrecorded) logged(`card #${card}'s status issue #${issue}'s ${write} once its limit reset, made, and its record`, new Error(`the sink refused its record: ${why}`));
    for (const { issue, why, step } of closeFailures({ left, unread })) {
      let said = why;
      try {
        sink.emitter({ layer: 'L3', card }).emit('notice.failed', { hold: opened[0].id, ...(issue === undefined ? {} : { issue }), step, cause: why });
      } catch (refusal) {
        said = `${why}; and the sink refused its notice.failed event: ${reading(() => `${refusal.message}`, `a thrown ${typeof refusal}`)}`;
      }
      logged(`card #${card}'s ${step} once its limit reset`, new Error(said));
    }
  };
  /**
   * What a dispatch's settle answers beside its outcome of `role`'s dispatch for `card`, the board's
   * `item`, that ended `outcome`: `held`, as `limitHeld` says, where its provider stopped it at a usage
   * limit, and nothing otherwise. A hold whose closer was saved, recorded or not, has its notice first,
   * so a forge read of the settle that fails after it leaves it given; a notice that fails is written
   * to the worker's log, and `holdNotice` answers the same.
   */
  const limitSettled = async (card, item, role, outcome) => {
    const held = await limitHeld(card, item, role, outcome);
    if (held === 'closed' || held === 'unrecorded') await notified(card).catch((failure) => logged(`card #${card}'s usage-limit hold notice`, failure));
    return held === undefined ? {} : { held };
  };
  /**
   * The settle of `whose` for `card` that `settle` runs, after `hold`, what `limitSettled` answered.
   * Where its closer was saved but the sink refused its `admission.close` record, a settle that then
   * fails leaves as that refused record, known first, carrying the later failure's message
   * (`R-RECORD-9`); a cancellation, and any failure after any other hold, leaves as it came.
   */
  const settledAfter = (card, whose, hold, settle) => settle().catch((failure) => {
    if (hold.held !== 'unrecorded' || reading(() => cancels(failure), false)) throw failure;
    throw Object.assign(new Error(`card #${card}'s ${whose} was stopped at a usage limit, and the closer of its hold was saved, but the event sink refused its admission.close record; its settle then failed: ${reading(() => failure.message, '')}`, { cause: failure }), { code: EVENT_REFUSED });
  });
  const itemOf = async (card) => {
    const item = (await board.readItems()).find((each) => each.number === card);
    if (item === undefined) throw new Error(`card #${card} is not on the board`);
    return item;
  };
  const keyOf = (column) => Object.keys(columns).find((key) => columns[key] === column);

  /**
   * L2's column changes for the activity running now, whose every forge write first asks whether the
   * Service still awaits the activity. Once it answers that it does not, whatever ended the run, or
   * the activity's time is up by this host's clock, no write starts. One that starts is given no
   * more than that time. Where the Service does not answer, the activity carries on within its time
   * ("The Service unreachable").
   *
   * The Service counts that time from when it started the attempt, which this code may run long
   * after. It scheduled the attempt no later than that, so the time is counted from there, whether or
   * not the Service answers; what the attempt waited comes off it. Where this host's clock is behind
   * the Service's, its own first read is the earlier of the two, and the time is counted from that.
   * `MARGIN` says when a write can still pass the Service's deadline.
   *
   * `last` is told how each forge call ended: its failure, or undefined.
   *
   * Where `confirmed` is set, as for an activity that heartbeats, it is that heartbeat: it sends one
   * and answers when it sent it. Every deadline is then the Service's own, read once the Service
   * holds the heartbeat sent for the write or a later one, and none is a time this worker picks, so
   * a busy worker that runs its heartbeat timer late costs the write no time. No write starts unless
   * the Service answers that it still awaits the activity and holds a heartbeat of it, nor once the
   * activity's cancellation says the Service no longer does. The Service ends the activity at its
   * start-to-close timeout counted from when the Service started the attempt, which excludes the
   * time it waited in its queue and includes any before this code ran, and at its heartbeat timeout
   * counted from the last heartbeat it holds. Each heartbeat carries when this host sent it, and the
   * Service holds it no earlier, so the heartbeat's deadline is on this host's clock as it stands.
   * The attempt's start is on the Service's clock: the Service's time for that same heartbeat, less
   * when this host sent it, is at least how far the Service's clock runs ahead of this host's, so
   * the start taken back by that much is no later, on this host's clock, than the Service's own. The
   * write is given no more than what is left of the earlier deadline, short of `MARGIN`.
   */
  const guarded = (last = () => {}, { confirmed } = {}) => {
    const { workflowExecution, activityId, startToCloseTimeoutMs, heartbeatTimeoutMs } = activityInfo();
    const until = attemptEnds(now);
    /**
     * When the Service ends the activity, on this host's clock and short of `MARGIN`, as `beat`, its
     * record of the activity, gives it: `attempt` at its start-to-close timeout, and `beat` at its
     * heartbeat timeout; undefined where the record holds no heartbeat.
     */
    const ending = (beat) => {
      const sent = beat.details?.sent;
      if (typeof sent !== 'number' || typeof beat.heartbeatAt !== 'number' || typeof beat.startedAt !== 'number') return undefined;
      const started = beat.startedAt - (beat.heartbeatAt - sent);
      return { attempt: started + startToCloseTimeoutMs - MARGIN, beat: sent + heartbeatTimeoutMs - MARGIN };
    };
    /**
     * Sends a heartbeat and answers the Service's record of the activity once it holds that heartbeat
     * or a later one, or false or undefined where the Service no longer awaits the activity or does
     * not answer, or the record it last read where the activity's cancellation has ended it. It reads
     * again a second on until then: the heartbeat crosses the worker's own connection, and the record
     * a read answers may be one the Service held before. It goes by the Service's answers alone, never
     * by a deadline of an older heartbeat, and the Service ends the activity itself a heartbeat timeout
     * after the last heartbeat it holds.
     */
    const confirming = async (activity) => {
      const sent = confirmed();
      let beat = await beaten(activity);
      while (beat !== false && beat !== undefined && !(ending(beat) !== undefined && beat.details.sent >= sent) && !ended()) {
        await pause(HEARD);
        beat = await beaten(activity);
      }
      return beat;
    };
    const fenced = async (command, args, via) => {
      if (via.side === 'read') return send(command, args, via);
      const activity = { ...workflowExecution, activityId };
      // A heartbeat sent and held gives the write the Service's whole heartbeat timeout, however late
      // the worker's own timer ran. Where a stall leaves the write less than its whole timeout and the
      // heartbeat's deadline, not the attempt's, is what cuts it short, it beats and confirms again
      // rather than write short; the attempt's own deadline bounds how often. Where the heartbeat
      // timeout less the margin is itself short of the write's timeout, no heartbeat could give the
      // whole of it, so the write takes what the one confirmed leaves.
      const renewable = heartbeatTimeoutMs - MARGIN >= via.timeout;
      // One reading of the clock after each confirmation both decides whether to confirm again and
      // gives what is left, so a tick between the two never leaves the write short.
      let beat = confirmed ? await confirming(activity) : undefined;
      let at = now();
      while (confirmed && renewable && beat !== false && beat !== undefined && !ended() && ending(beat) !== undefined
        && ending(beat).beat < ending(beat).attempt && ending(beat).beat - at < via.timeout) {
        beat = await confirming(activity);
        at = now();
      }
      const standing = confirmed ? (beat === false || beat === undefined ? beat : true) : await awaited(activity);
      if (!confirmed) at = now();
      const limits = standing === true && confirmed ? ending(beat) : undefined;
      const ends = confirmed ? limits && Math.min(limits.attempt, limits.beat) : until;
      const left = ends - at;
      const why = standing === false || (confirmed && ended()) ? 'the Temporal Service no longer awaits this activity'
        : confirmed && standing !== true ? 'the Temporal Service did not answer whether it still awaits this activity'
          : ends === undefined ? 'the Temporal Service holds no heartbeat of this activity'
            : left <= 0 ? 'this activity has no time left for a write' : undefined;
      if (why !== undefined) throw Object.assign(new Error(`${why}, so its write was not made`), { code: ENDED });
      return send(command, args, { ...via, timeout: Math.min(via.timeout, left) });
    };
    return changes(async (...call) => {
      const [outcome] = await Promise.allSettled([fenced(...call)]);
      last(outcome.reason);
      if (outcome.status === 'rejected') throw outcome.reason;
      return outcome.value;
    });
  };

  /**
   * What came of the notice `make` has the engine make with L2's function. L2 answers a step that
   * failed in text alone, so the failure of the forge call it stopped at is the cause here.
   */
  const noticed = async (make) => {
    let cause;
    const answer = await make(guarded((failure) => { cause = failure; }).notice);
    const unrecorded = [answer?.unrecorded, answer?.failed?.unrecorded].some((events) => events?.length > 0);
    if (answer?.failed !== undefined || unrecorded) throw Object.assign(new Error('L2\'s notice was not made whole', { cause }), { answer, ...(unrecorded ? { code: EVENT_REFUSED } : {}) });
    return { outcome: answer?.closed ? 'closed' : answer?.issue === undefined ? 'gone' : 'placed', issue: answer?.issue };
  };

  /**
   * L2's notice for `card`'s hold of this run, made once whoever asks first, on the closer `closed`
   * saved: a later ask answers the same outcome or failure, so a notice the hold's own step gave is
   * never given twice.
   */
  const notified = (card) => {
    const hold = holds.get(card);
    // A trial's refused dispatch is noticed as v0's `noticed` has it: without a comment where it
    // doubles the wait after another, and naming when its trial card comes where it gives a reset time.
    const quietly = (notice, closer) => (asked) => {
      const listed = closer?.limit?.trial === true ? admission.read().closers ?? [] : undefined;
      return notice({ ...asked, ...(listed && { quiet: refusedAgain(closer, listed), trialAt: trialAt(closer, listed) }) });
    };
    // One with a reset time first follows each status issue the closers name, as L3's trigger does, so
    // a close of the owner's has lifted the holds it followed before the notice says when a trial card
    // comes (`R-SCHED-177`). A follow that fails is made again at the engine's next follow.
    const following = async (closer) => {
      const issues = closer?.limit?.trial === true && closer.limit.resetsAt !== undefined ? (admission.read().closers ?? []).flatMap(({ issue }) => issue ?? []) : [];
      for (const issue of new Set(issues)) await noticed((notice) => notices.follow({ issue: Number(issue), notice })).catch(() => {});
      return closer;
    };
    hold.notice ??= hold.closer.then(following).then((closer) => noticed((notice) => notices.hold({ card, answer: hold.answer, closer, notice: quietly(notice, closer) })));
    hold.notice.catch(() => {});
    return hold.notice;
  };
  /** Whether `card`'s hold of this run saved its closer, its record refused or not. */
  const saved = async (card) => {
    const hold = holds.get(card);
    if (hold?.run !== activityInfo().workflowExecution.runId) return false;
    return hold.closer.then(() => true, () => false);
  };

  /**
   * What `decide` hands L2 of what this run kept of a card, `own`, as v0's loop hands it: the facts
   * the maker's settle answered, once; or, within an attempt, its number, the first attempt's
   * failure, the continuing answer it began from, its steps' outcomes once its workspace is made,
   * and its maker's outcome; or L1's failure to make its workspace, as `workspace`. Nothing for a
   * run that kept none.
   */
  const progressOf = (own) => {
    if (own?.settle !== undefined) return { forge: own.settle };
    const attempt = own?.attempt;
    if (attempt === undefined || attempt.settled) return {};
    const handed = { attempt: attempt.number, firstFailure: attempt.firstFailure, continuing: attempt.continued, outcomes: attempt.workspace === undefined ? undefined : attempt.outcomes, maker: attempt.maker, workspace: attempt.unmade };
    return Object.fromEntries(Object.entries(handed).filter(([, value]) => value !== undefined));
  };

  /** Records `decide.answered` for `card`, holding `result` and L2's full reason, `why`. */
  const recorded = (card, result, why) => {
    if (typeof why !== 'string' || why === '') throw new Error(`L2 answered card #${card} without saying why`);
    try {
      sink.emitter({ layer: 'L3', card }).emit('decide.answered', { ...result, reason: why });
    } catch (refusal) {
      throw Object.assign(new Error(`card #${card} was decided, and the event sink refused to record it`, { cause: refusal }), { code: EVENT_REFUSED });
    }
  };

  /**
   * Records `decide.answered` for `card` as `recorded` does, and closes admission for `hold`, L2's
   * `hold` answer where it answered one, whether or not the sink refused that record: L2 recorded its
   * decision already, so the hold stands (`R-FAIL-8`). Where either failed and the closer was saved,
   * the failure leaves carrying the `holdSaved` mark of `MARKS` in `src/scheduling/failures.mjs`, and
   * the card workflow gives the hold its notice as its own Writes step after `decide` (`R-SCHED-20`).
   * The first failure is reported; a later one is written to the worker's log.
   */
  const answeredHolding = async (card, result, why, hold) => {
    const failures = [];
    try {
      recorded(card, result, why);
    } catch (thrown) {
      failures.push(thrown);
    }
    if (hold !== undefined) {
      try {
        await closed(card, hold);
      } catch (failure) {
        failures.push(failure);
      }
    }
    for (const later of failures.slice(1)) logged(`card #${card}'s hold, beside its refused decision record,`, later);
    // The saved hold's notice is the workflow's Writes step after `decide`, so the failure is marked as owing it.
    if (failures.length > 0) throw hold !== undefined && await saved(card) ? Object.assign(new Error('the hold\'s closer was saved', { cause: failures[0] }), { holdSaved: true }) : failures[0];
  };

  /**
   * The failure v0's `attempt` ends a held or stopped card with, for L2's answer `answer` for `card`:
   * it names the card and each attempt's failure, in order, carrying them as `attemptFailures`, and,
   * for a hold, `decision` and the closer its close saved.
   */
  const heldOf = async (card, answer) => {
    const attemptFailures = [...(answer.firstFailure === undefined ? [] : [answer.firstFailure]), answer.failure];
    const held = answer.action === 'hold';
    const each = attemptFailures.map((failure, at) => `attempt ${at + 1}: ${JSON.stringify(failure)}`);
    const closer = held ? await holds.get(card)?.closer.catch(() => undefined) : undefined;
    return Object.assign(new Error(`card #${card} was ${held ? 'held' : 'stopped'} after ${each.length} attempts, each failing before the maker:\n${each.join('\n')}`), { card, attemptFailures, ...(held ? { decision: 'hold', closer } : {}) });
  };

  /**
   * The failure v0's `heldJudge` ends judge `answer.role` of `card` with, for L2's `hold` answer
   * `answer`: it names the card, the judge and both of L2's failures, carrying them and the closer
   * its close saved.
   */
  const heldJudge = async (card, answer) => {
    const { role, firstFailure, failure } = answer;
    const closer = await holds.get(card)?.closer.catch(() => undefined);
    return Object.assign(new Error(`card #${card}'s judge \`${role}\` was held after two dispatches that failed the same way:\nfirst: ${JSON.stringify(firstFailure)}\nsecond: ${JSON.stringify(failure)}`), { card, role, decision: 'hold', firstFailure, failure, closer });
  };

  /**
   * L2's panel decision for the judges this run kept in `own`, as v0's `judges` asks it: each judge
   * handed on with the answer L2 gave it as it settled, withheld, held or escalating. An escalation
   * it answers is kept for `escalate` to write; a hold has admission closed, where no judge's hold
   * closed it already.
   */
  const paneled = async (card, own) => {
    const judged = Object.fromEntries(own.answer.judges.map(({ role }) => [role, { decision: own.panel[role]?.decision }]));
    const decision = own.ask({ judged });
    const result = storable({ action: decision.action, code: decision.code ?? null, pull: decision.pull, head: decision.head, category: decision.category, withheld: decision.withheld }, columns, names);
    await answeredHolding(card, result, decision.why, decision.action === 'hold' ? decision : undefined);
    keep(card, own.item, decision, undefined, { judged: own.judged });
    if (decision.action === 'hold' && decision.limit === undefined) report?.judged(card, decision.role, undefined, await heldJudge(card, decision));
    return result;
  };

  /**
   * L2's maker of `next`, L2's answer for `card`, the board's `item`, composed for the dispatch `id`
   * in `attempt`, whose workspace is made, as v0's loop composes it: from the head the maker starts
   * from, the continuing answer's or else the card's, with the commits L1 kept (`R-ESCALATE-31`). A
   * line of work L2 finds moved or gone answers `{ refused }`, the workspace's failure for L2's
   * attempt decision (`R-FAIL-8`); an L2 with no composition answers the maker as L2 gave it.
   */
  const composition = async (item, next, attempt, id) => {
    const l2 = guarded();
    if (typeof l2.composed !== 'function') return { maker: next.maker };
    const card = attempt.line?.head === undefined ? item : { ...item, head: attempt.line.head, ...(attempt.line.from === undefined ? {} : { from: attempt.line.from }) };
    try {
      return { maker: await l2.composed(card, next.maker, id, attempt.continued?.head ?? card.head, attempt.continued?.pull, { kept: attempt.workspace.kept ?? [], continued: attempt.continuing }) };
    } catch (failure) {
      if (![LINE_MOVED, LINE_DELETED].includes(failure?.code)) throw failure;
      return { refused: { status: 'rejected', reason: Object.assign(failure, { path: attempt.workspace.path }) } };
    }
  };

  const acts = {
    /**
     * Reads `card` and its facts, answers L2's next action for it, and records why in full. L2 is
     * handed what this run kept of the card, as v0's loop hands it: the attempt's progress, or the
     * facts the maker's settle answered, which stand where the board has not caught up with them
     * yet (the architect's ruling M2 on #1600). Once this run's judges have run, it answers L2's
     * panel decision instead, and reads nothing for a next action. A hold it answers has admission
     * closed before it returns (`R-FAIL-8`). Where it answers the maker's dispatch in a workspace
     * already made, L2 first composes the maker under the dispatch id allocated here, which
     * `dispatchRole` dispatches it under; a line of work L2 finds moved or gone has L2's attempt
     * decision answered instead (`ARCHITECTURE.md`, "Activities").
     */
    decide: async ({ card }) => {
      const own = ours(card);
      if (own?.answer.action === 'judge' && Object.keys(own.panel ?? {}).length > 0) return paneled(card, own);
      const item = await itemOf(card);
      const answering = await facts([item]);
      const handed = progressOf(own);
      const said = answering(item, handed.outcomes ?? [], handed);
      // A no-clock run's panel holds only the judges it has not started, as its pull offers them
      // (the architect's ruling on #2083); a panel with none left is `ignore`.
      const owed = said.action === 'remove' ? said.following : said;
      let next = owed.action === 'judge' && memory !== undefined ? keptWhy(eligible(item, owed, memory), owed) : owed;
      let answer = said === owed ? next : recoded(said, { ...said, following: next });
      const begun = attemptOf(item, next, own);
      // Each answer dispatching the maker allocates its dispatch id, and L2 composes the maker under it once the workspace is made.
      const makerId = ['dispatch', 'continue'].includes(next.action) && next.step === undefined && next.maker !== undefined && begun !== undefined ? `d-${randomUUID()}` : undefined;
      const composed = makerId !== undefined && begun.workspace !== undefined ? await composition(item, next, begun, makerId) : {};
      if (composed.refused !== undefined) {
        next = answering(item, [], { ...handed, workspace: composed.refused });
        answer = next;
      }
      // The live heartbeat settings are read once for a dispatch, as it is answered ("Live settings").
      const timeout = longestTimeout(next);
      const read = timeout === undefined ? undefined : await readHeartbeat();
      const decided = read === undefined ? {} : { heartbeatTimeout: read.timeout, heartbeatInterval: read.interval, timeout };
      const attempt = attemptOf(item, next, own);
      const judged = (own?.judged ?? 0) + (next.action === 'judge' ? 1 : 0);
      const round = next.action === 'judge' ? judged : attempt?.number;
      const dispatching = ['dispatch', 'continue'].includes(next.action) && attempt !== undefined;
      const result = storable({
        action: answer.action, code: answer.code ?? null, following: answer === next ? undefined : next.action, pull: next.pull, head: next.head, to: next.to, category: next.category, ...decided,
        // A stop for the line of work moved or deleted says so, for the engine to count (the architect's ruling on #2083).
        lineStop: next.action === 'stop' && [LINE_MOVED, LINE_DELETED].includes(next.failure?.code) ? next.failure.code : undefined,
        ...(dispatching ? { round, prepare: attempt.workspace === undefined || undefined, step: next.step?.name, role: next.maker?.role ?? (next.step === undefined ? undefined : makerOf(item)) } : {}),
        ...(next.action === 'judge' ? { round, judges: (next.judges ?? []).map(({ role, steps = [] }) => ({ role, steps: steps.map(({ name }) => name) })) } : {}),
      }, columns, names);
      await answeredHolding(card, result, answer.why, next.action === 'hold' ? next : undefined);
      // L2 is asked again from the same read to prepare a judge's dispatch, as v0's loop asks it.
      const ask = (options) => answering(item, [], { ...handed, ...options });
      // A judge's settle and a judge's hold, wherever L2 answers them in this run, go through the same read.
      const settleJudge = (judge, outcome) => judgeSettle({ card, judge, outcome, ask, facts, readRecord });
      if (composed.maker !== undefined) attempt.startBody = composed.maker.startBody;
      keep(card, item, composed.maker === undefined ? next : { ...next, maker: composed.maker }, attempt, { judged, round, ask, settleJudge, closeHold: (answer) => closed(card, answer), ...(composed.refused === undefined ? { makerId } : {}), ...(next.action === 'judge' ? { panel: {} } : {}) });
      if (['move', 'return', 'escalate', 'refuse', 'ignore'].includes(next.action) && report?.of(card)?.reached === undefined) report?.reached(card, next);
      // A move after the maker's settle in the same claim is said on a line of its own, as v0's next pull said it.
      else if (next.action === 'move') report?.told(card, { later: [...(report.of(card).later ?? []), { card, ...next }] });
      if (['hold', 'stop'].includes(next.action) && next.limit === undefined && next.role === undefined) report?.told(card, { held: await heldOf(card, next) });
      // The verb says the judges in the order L2 names them, as v0's panel carries them.
      if (next.action === 'judge') report?.told(card, { named: [...new Set([...(report.of(card)?.named ?? []), ...next.judges.map(({ role }) => role)])] });
      return result;
    },

    /** Makes the column change the card's answer asks: its claim's, or, for a `move`, the one it names. v0's loop makes none for another answer. */
    changeColumn: async ({ card }) => {
      const { item, answer } = kept(card);
      if (!['dispatch', 'judge', 'continue', 'move'].includes(answer.action)) throw new Error(`card #${card} was answered ${answer.action}, which makes no column change`);
      const column = answer.action === 'move' ? await guarded().moved(item, answer) : await guarded().claimed(item, answer);
      return { outcome: column === undefined ? 'kept' : 'moved', to: keyOf(column) };
    },

    /** Follows the notice on status issue `issue`. */
    statusNotice: async ({ issue }) => noticed((notice) => notices.follow({ issue, notice })),

    /** Makes the notice of the card's hold in this run, on the closer its close linked. */
    holdNotice: async ({ card }) => {
      kept(card);
      const hold = holds.get(card);
      if (hold?.run !== activityInfo().workflowExecution.runId) throw new Error(`card #${card} has no hold of this run's to give notice of`);
      return notified(card).catch((failure) => {
        // A notice that failed is carried on the closer of each hold it was owed for, the card's or a judge's, as v0's `closing` carries it.
        const holding = [report?.of(card)?.held, ...(report?.of(card)?.reached?.judges ?? []).map((judge) => judge.failure)];
        for (const held of holding) if (held?.closer !== undefined && failure?.answer?.failed !== undefined) held.closer = { ...held.closer, notice: failure.answer.failed };
        throw failure;
      });
    },

    /**
     * Writes the card's escalation: its route to the role it goes to, or the owner's. A route
     * answers the role, the round and the live heartbeat settings, read once for its dispatch, with
     * the role's timeout, so the run dispatches the role under the same claim (the architect's ruling
     * under `D18` rule 2 on #1602).
     */
    escalate: async ({ card }) => {
      const { item, answer } = kept(card);
      const l2 = guarded();
      const routed = (answer.destination ?? 'owner') === 'owner' ? answer : await l2.routed(item, answer);
      keep(card, item, routed, undefined, routed.action === 'dispatch' ? { escalation: answer } : {});
      if (routed.action === 'dispatch') {
        const read = await readHeartbeat();
        return { outcome: 'routed', role: routed.role.role, round: 1, heartbeatTimeout: read.timeout, heartbeatInterval: read.interval, timeout: routed.role.timeout };
      }
      const to = keyOf(await l2.escalated(item, routed));
      // A panel's escalation leaves its judges the card's account, as v0's `judges` does.
      if (report?.of(card)?.reached?.judges === undefined) report?.reached(card, routed);
      return { outcome: 'moved', to };
    },

    /**
     * Has L2 settle the role the card's escalation was routed to, as v0's loop settles it: what its
     * dispatch ended with, or L1's failure to make its escalation directory, and the first such
     * failure where the role is being tried once more. L2 answers another try, `again`; an
     * escalation to the owner, kept for `escalate` to write; or the role handled, with the column
     * it moved the card to. A dispatch its provider stopped at a usage limit closes admission first,
     * as `limitHeld` says, and the settle goes on and answers `held`, what became of that hold,
     * beside its outcome; a settle that then fails leaves as `settledAfter` says.
     */
    settleRole: async ({ card }) => {
      const held = kept(card);
      if (held.escalation === undefined || held.role === undefined) throw new Error(`card #${card} has no routed role of this run's to settle`);
      const { outcome, dispatch } = held.role;
      const hold = await limitSettled(card, held.item, held.answer.role.role, { ...outcome, dispatch, started: held.role.started });
      const ended = await settledAfter(card, 'routed role', hold, () => guarded().roleSettled(held.item, held.escalation, outcome, { dispatch, firstFailure: held.roleFailure }));
      if (ended?.action !== 'again') report?.reached(card, { action: 'handled', escalationRole: { role: held.answer.role.role, outcome, settled: ended } });
      if (ended?.action === 'again') {
        held.roleFailure = outcome;
        held.role = undefined;
        return { outcome: 'again', ...hold };
      }
      if (ended?.action === 'escalate') {
        keep(card, held.item, ended);
        return { outcome: 'escalate', ...hold };
      }
      return { outcome: ended?.column === undefined ? 'kept' : 'moved', to: keyOf(ended?.column), ...(ended?.retake ? { retake: true } : {}), ...hold };
    },

    /**
     * Settles judge `judge`'s dispatch, one that ran or one the Service ended by a timeout, exactly
     * as v0 settles a judge's dispatch ("Redo on Temporal"): it awaits L1's outcome of the dispatch
     * in this process, L1 having ended its group, so the outcome keeps its exit code, and concludes
     * it once (`concluded`), answering what that came to. A dispatch that never started is handed to
     * L2 as v0's `directories` ask hands it. One this process holds no outcome of, as a dead
     * engine's, is not settled. A dispatch its provider stopped at a usage limit closes admission
     * before L2 reads the forge for it, as `limitSettled` says, and answers `held` beside its outcome;
     * a settle that then fails leaves as `settledAfter` says.
     */
    settleJudge: async ({ card, judge: role }) => {
      // A dispatch this process never held, a dead engine's in a claim a start took up, is left, not settled.
      const ran = ours(card)?.panel?.[role];
      if (ran?.pending === undefined) return { outcome: 'left' };
      const held = kept(card);
      const { judge, outcome } = await ran.pending;
      const hold = await limitSettled(card, held.item, role, outcome);
      const settled = { ...(await settledAfter(card, 'judge', hold, () => concluded(held, role, judge, outcome))), ...hold };
      report?.judged(card, role, outcome);
      return settled;
    },

    /**
     * Has L2 settle the card's maker. After a maker that continued the card's work and exited 0, a
     * stale head is read again every 5 seconds until a read that starts a minute after the first,
     * each read handed what the last said of the set-aside comment, as v0's loop hands it. A maker
     * this run dispatched that its provider stopped at a usage limit closes admission first, before
     * L2 reads the forge, as `limitSettled` says, and the settle answers `held` beside its outcome; a
     * settle that then fails leaves as `settledAfter` says.
     */
    settleMaker: async ({ card }) => {
      const held = kept(card);
      const { attempt } = held;
      if (attempt === undefined) throw new Error(`card #${card} has no attempt of this run's to settle`);
      const { item, continuing, startHead, startBody, rulings } = attempt;
      const hold = attempt.maker === undefined ? {} : await limitSettled(card, item, makerOf(item), attempt.maker);
      return settledAfter(card, 'maker', hold, async () => {
        attempt.settled = true;
        const left = { outcome: attempt.maker, dispatch: attempt.maker?.dispatch, workspace: attempt.workspace?.path, ...(continuing ? {} : { branch: attempt.workspace?.branch, start: attempt.workspace?.start }) };
        // `counts` is L1's read of what the maker left unsaved, which `maker` answers as `left`.
        const { outcome, dispatch, tip, tipFailure, workspace, noClock, left: counts } = { ...left, ...(await maker(card, left)) };
        const l2 = guarded();

        const exitedZero = outcome.status === 'fulfilled' && outcome.value.exit === 0;
        const started = now();
        let settled;
        try {
          for (let reads = 1; ; reads += 1) {
            const elapsedMs = now() - started;
            settled = await l2.settled(item, outcome, { dispatch, continuing, ...(!exitedZero ? { noClock } : !continuing ? { noClock, tip, tipUnread: tipFailure, workspace, left: counts } : {
              startHead, startBody, rulings, expectedHead: tip, tipFailure, lastForgeHead: settled?.forgeHead, setAsidePosted: settled?.setAsidePosted, last: elapsedMs >= 60_000, reads, elapsedMs }) });
            if (!settled?.waiting) break;
            await pause(5_000);
          }
        } catch (failure) {
          report?.reached(card, makerReached(attempt, { status: 'rejected', reason: failure }));
          if (failure?.code === REVIEW_WITHHELD) return { outcome: 'withheld', ...hold };
          throw failure;
        }
        report?.reached(card, makerReached(attempt, { status: 'fulfilled', value: settled }));
        if (settled?.action === 'escalate') keep(card, item, settled);
        if (settled?.action !== undefined) return { outcome: settled.action, category: settled.category, ...hold };
        // A maker that never started is handed back to L2 for its attempt decision, as v0's loop hands it.
        if (unstarted(outcome)) {
          attempt.settled = false;
          return { outcome: 'unstarted', ...hold };
        }
        if (settled?.open === undefined) return { outcome: 'left', ...hold };
        // The facts the settle answered stand for this run's next `decide`, whatever the board shows by then.
        held.settle = settled;
        return { outcome: 'review', pull: settled.open[0].number, head: settled.open[0].head, ...hold };
      });
    },

    /**
     * Has L2 settle the merge of pull request `pull`, which ended `outcome`, `unknown` where the
     * forge could not say whether it conflicts and `gateBehind` where it refused the merge for the
     * gate's own check, both as `merge` answered. As v0's lane does, it settles the card the merge was
     * answered for, not a later read of it: GitHub or a person may have moved the card since, and
     * the move to Done is the record of the merge. After a refusal L2 marked `mayNeedPerson`, which
     * this run keeps, it reads the card again first and has L2 settle the merge on that read, and
     * settles nothing where the read fails (`R-SCHED-173`). A settle that moved the card is made once
     * a run.
     */
    settleMerge: async ({ card, pull, outcome, unknown = false, gateBehind = false }) => {
      const held = kept(card);
      if (held.answer.action !== 'merge') throw new Error(`card #${card} was answered ${held.answer.action}, so there is no merge to settle`);
      if (held.merged) return { outcome: 'kept' };
      const target = { pull, head: held.answer.head };
      const settling = held.refused === undefined ? { item: held.item } : await reread(card, target);
      if (settling.failure) throw settling.failure;
      const column = await guarded().mergeEnded(settling.item, target, held.refused ?? { outcome, unknownMergeability: unknown, gateBehind }, settling.again);
      held.merged = column !== undefined;
      return { outcome: column === undefined ? 'kept' : 'moved', to: keyOf(column) };
    },

    /**
     * Merges pull request `pull` at `head`, the target the card's merge claim pulled, as v0's lane
     * does, short of the removal and settle that follow it. It records `merge.start`, then reads the
     * card fresh and has L2 run its rule again. While L2 answers that the mergeability is unknown,
     * it reads again 5 seconds on, until a read made a minute or more after the first
     * (`R-SCHED-26`). It has L2 make the merge call only where L2 answers a merge of the target, and
     * a call refused as unknown counts as such a read. A call refused for the gate's own check has it
     * wait and start again from the read (`R-SCHED-171`), both waits as `mergeWaits` gives. It records
     * `merge.end`, and answers its outcome, with `unknown` where the forge refused the merge because
     * the mergeability was unknown, and `gateBehind` where its last refusal was for the gate's check.
     * A merge that failed, or was made with its record refused, fails once `merge.end` is recorded.
     * It heartbeats on its own timer throughout.
     */
    merge: async ({ card, pull, head }) => {
      const record = (event, fields) => sink.emitter({ layer: 'L3', card }).emit(event, fields);
      const refused = (sentence, refusal) => Object.assign(new Error(`${sentence}: ${refusal?.message}`, { cause: refusal }), { code: EVENT_REFUSED });
      const target = { pull, head };
      try {
        record('merge.start', target);
      } catch (refusal) {
        throw refused(`card #${card}'s merge of pull request #${pull} was not started, because the event sink refused to record its start`, refusal);
      }
      const { beat, stop } = beating();
      let ended;
      let answer;
      let failure;
      try {
        ({ ended, answer, failure } = await merging(card, target, beat));
      } finally {
        stop();
      }
      try {
        record('merge.end', { ...target, ...ended });
      } catch (refusal) {
        throw refused(`card #${card}'s merge of pull request #${pull} ended ${ended.outcome}${failure === null ? '' : ` (${failure.message})`}, and the event sink refused to record its end`, refusal);
      }
      report?.reached(card, { action: 'merge', pull, head, merge: ended });
      if (failure !== null) throw failure;
      return { outcome: ended.outcome, unknown: answer?.unknownMergeability, gateBehind: answer?.gateBehind };
    },
  };

  /**
   * Heartbeats now and at every `BEATS`th of the activity's heartbeat timeout after the last, until
   * its `stop` is called. Its `beat` heartbeats at once, answering when it sent it.
   */
  const beating = () => {
    const { heartbeatTimeoutMs } = activityInfo();
    if (!(heartbeatTimeoutMs > 0)) return { beat: () => undefined, stop: () => {} };
    let stop = () => {};
    const beat = () => {
      const sent = now();
      stop();
      heartbeat({ sent });
      stop = whenElapsed(heartbeatTimeoutMs / BEATS, beat, timers);
      return sent;
    };
    beat();
    return { beat, stop: () => stop() };
  };

  /**
   * The merge of `target` for card `card`, as v0's lane runs it: what `merge.end` names of it,
   * `ended`; L2's answer to the merge call, `answer`, where it made one; and the failure to report,
   * `failure`, or null. `beat` is the merge's heartbeat, which its write sends one of first.
   */
  const merging = async (card, target, beat) => {
    const l2 = guarded(undefined, { confirmed: beat });
    const began = now();
    const waits = mergeWaits(now);
    let answer;
    let ended;
    let failure;
    let item;
    let again;
    let reads = 0;
    let lastRead = began;
    for (;;) {
      ({ item, again, ended, failure } = await reread(card, target));
      reads += 1;
      lastRead = now();
      let delay = waits(again);
      if (delay !== null) {
        await pause(delay);
        continue;
      }
      if (ended !== undefined) break;
      // A merge claim runs no `decide` first, so this read is the answer its run's settle carries out.
      keep(card, item, again);
      try {
        const called = await l2.merge(item, { ...again, ...target });
        if (called.unknownMergeability) {
          reads += 1;
          lastRead = now();
        }
        delay = waits(called);
        if (delay !== null) {
          await pause(delay);
          continue;
        }
        answer = called;
        ended = named(answer);
        // The marked answer, the forge's words with it, stays in the worker for the settle.
        if (answer.mayNeedPerson) kept(card).refused = answer;
      } catch (thrown) {
        if (thrown.made) {
          failure = new Error(`card #${card}'s merge of pull request #${target.pull} was made, and the event sink refused to record it: ${unrecordedNamed(thrown)}`, { cause: thrown });
          ended = { ...named(thrown.made.answer), sha: thrown.made.answer.sha };
        } else {
          failure = new Error(`card #${card}'s merge of pull request #${target.pull} failed: ${thrown.message}`, { cause: thrown });
          ended = { outcome: 'failed', reason: thrown.message };
        }
      }
      break;
    }
    if (reads > 1) ended = { ...ended, reads, elapsedMs: lastRead - began };
    return { ended, answer, failure };
  };

  /**
   * Reads card `card` from the board again and has L2 run its rule again over it, as v0's lane does,
   * answering the item read and L2's answer `again`. Where L2 answers other than a merge of `target`,
   * it answers too what `merge.end` names, `ended`; and where the card could not be read again,
   * `ended` names why and `failure` names the card.
   */
  const reread = async (card, target) => {
    try {
      const item = (await board.readItems()).find((each) => each.number === card);
      if (item === undefined) throw new Error(`card #${card} is no longer on the board`);
      const again = (await facts([item]))(item);
      const unchanged = again.action === 'merge' && again.pull === target.pull && again.head === target.head;
      const details = [];
      if (again.pull !== undefined) details.push(`pull request #${again.pull}`);
      if (again.head !== undefined) details.push(`head ${again.head}`);
      if (again.to !== undefined) details.push(`to ${again.to}`);
      if (again.category !== undefined) details.push(`category ${again.category}`);
      if (again.judges !== undefined) details.push(`judges ${again.judges.map(({ role, facts: read }) => `${role} at ${read.head}`).join(', ')}`);
      const reason = again.reason ?? (again.action === 'merge'
        ? `L2 answered ${details.join(' at ')}, after the lane pulled pull request #${target.pull} at head ${target.head}`
        : `L2 answered ${again.action}${details.length === 0 ? '' : `: ${details.join(', ')}`}`);
      return { item, again, ...(unchanged ? {} : { ended: { outcome: 'not merged', action: again.action, reason } }), failure: null };
    } catch (thrown) {
      const failure = new Error(`card #${card} was not merged, because L2 could not run its rule again: ${thrown.message}`, { cause: thrown });
      return { ended: { outcome: 'not merged', reason: thrown.message }, failure };
    }
  };
  return Object.fromEntries(Object.keys(LIMITS).map((name) => [name, bounded(name, async (input) => storable(await acts[name](input), columns, names), columns, report)]));
}

/**
 * The Dispatch activities `DISPATCH_LIMITS` names, for the engine's process, over `answers`, the
 * map `activities` keeps L2's newest answer for each card in. Each carries out what `decide` last
 * answered for the card in the run asking:
 *
 * - `prepareWorkspace({ card, judge })` has L1 make the attempt's workspace, through `workspace(card,
 *   head)`, or judge `judge`'s directory, through `judgeDirectory(card, role, head)`;
 * - `removeWorkspace({ card, finished, judge })` has L1 remove the card's directories, through
 *   `removeDirectories(card)`, or, where `finished`, empty judge `judge`'s directory, or, with none,
 *   the workspace, through `emptyDirectory`, L1's (`R-WORK-80`);
 * - `dispatchStep({ card, judge, step, interval })` dispatches the provisioning step `decide`
 *   answered, in the attempt's workspace, or judge `judge`'s step named `step`, in its `head`;
 * - `dispatchRole({ card, judge, interval })` dispatches the maker `decide` answered, in the attempt's
 *   workspace, or judge `judge`, from its `main`;
 * - `endGroups({ card })` stops each dispatch of the card running in this process, then has L1 end
 *   every group the record names for the card (`R-STATE-50`).
 *
 * A dispatch runs through L1's `dispatch`, under the state directory `state`, `environment`, L0's
 * `host` and `readTimeout`, and L3 records its `dispatch` event first, as v0's loop does. It names
 * the attempt it is of, so L1 ends what an earlier attempt at the card left first (`R-STATE-51`):
 * the attempt `decide` began, or the run, for a judge. It heartbeats every `interval` with `{ role,
 * round }`, the role it runs, or for a step the role the step prepares for, and the round `decide`
 * answered for it, as `beating` says. `makerOf(item)` answers the role L2 names as the maker of the
 * card `item`, which a step in the attempt's workspace prepares for, since L3 reads no kind.
 * `contact(within)` is L0's read of the Service on the worker's connection. `now` and
 * `after(delay, done)`, which answers a cancel, are its clock; `after` calls `done` in the activity's
 * context, as a timer does, since the SDK's heartbeat reads it. `dispatch`, `role` and `endEarlier`
 * are L1's `dispatch`, `roleDispatch` and `earlierAttemptsEnded` unless a test gives its own.
 *
 * A workspace, a judge's directory and a role's preparation each start only once `endEarlier` has
 * ended what an earlier attempt left, as L1's `dispatch` does before its command (`R-STATE-51`). A
 * role is handed L2's instruction for the id L3 records: the maker's with its escalation naming it,
 * a judge's as L2 prepares it, its marker naming it. L1's output is kept under that id whenever L1
 * settles with it, a cancelled dispatch's included (`R-RECORD-19`). A role's scratch directory is
 * removed through `removeScratch`, L1's, however its dispatch settles, once `l2` has read the card's
 * labels, as `scratchEnded` says (`R-WORK-78`). `memory`, a no-clock run's memory,
 * shared with `loop()` and `activities`, takes the identity of each judge L1 settled with a result.
 */
export function dispatchActivities({ answers, reports, memory, columns, state, sink: recording, environment, workspace, judgeDirectory, escalationDirectory, removeDirectories, removeScratch, emptyDirectory, l2, makerOf, contact, host, readTimeout, dispatch = dispatchOnL1, role = roleDispatch, endEarlier = earlierAttemptsEnded, now = Date.now, after = (delay, done) => whenElapsed(delay, done, { hold: true }) }) {
  // Each record these activities, or L1 and L0 under them, ask for through the `sink` handed here
  // passes through this one, so each the sink refuses reaches the worker's log on the host as it is
  // refused, whatever later wraps or replaces the failure (`R-RECORD-9`). The injected `workspace`,
  // `judgeDirectory` and `removeDirectories` record through whatever sink their builder gave them.
  const sink = reporting(recording);
  // A process with no claims to report to, as a test's, logs every failure, as the wrapper does.
  const report = reports === undefined ? undefined : claimReporter(reports);
  // The stop of each dispatch of a card that runs in this process, by card, so the card's group
  // ending stops each before it ends their groups (`R-STATE-50`).
  const running = new Map();
  const kept = (card) => keptIn(answers, card);
  const judgeOf = (held, role) => {
    const judge = held.answer.action === 'judge' ? held.answer.judges?.find((each) => each.role === role) : undefined;
    if (judge === undefined) throw new Error(`card #${held.item.number} was answered ${held.answer.action}, which names no judge ${role}`);
    return judge;
  };
  const made = (held, role) => {
    const place = role === undefined ? held.attempt?.workspace : held.directories?.[role];
    if (place === undefined) throw new Error(`card #${held.item.number} has no ${role === undefined ? 'workspace' : `directory for judge ${role}`} made in this run`);
    return place;
  };
  /** The attempt a dispatch of `held` is of: the one `decide` began, or the run, for a judge's. */
  const attemptKey = (held) => held.attempt?.id ?? held.run;
  /** Has L1 end what an earlier attempt at the card of `held` left, before `what` starts anything (`R-STATE-51`). */
  const earlierEnded = (held, fields, through = sink) => endEarlier({ ...fields, card: held.item.number, attemptId: attemptKey(held), directory: state, sink: through, host, readTimeout });
  /** The judge `role` as L2's answer `answer` names it, or undefined where it names none. */
  const namedIn = (answer, role) => (answer?.action === 'judge' ? answer.judges?.find((each) => each.role === role) : undefined);
  /** What this run keeps of judge `role` of `held` for the panel's decision. */
  const panelOf = (held, role) => {
    if (held.panel === undefined) throw new Error(`card #${held.item.number} was answered ${held.answer.action}, which runs no panel`);
    held.panel[role] ??= { steps: [] };
    return held.panel[role];
  };

  /**
   * Runs `run(stopping, sink)`, L1's dispatch, heartbeating `details` every `interval` milliseconds while
   * it runs, its ending included, and reading the Service at each heartbeat, with `interval` as the
   * read's deadline. On a cancel, or a terminate the SDK delivers as one, it aborts `stopping`, so L0
   * ends the dispatch's group, and throws once L1 has settled. Where the activity's heartbeat timeout
   * has passed with no read reaching the Service, it does the same, then waits for the SDK to deliver
   * the end before it throws ("When a worker loses the Service"). A dispatch stopped before `run`
   * would start, by a cancel delivered before the activity ran, starts nothing. The group ending of
   * card `card` stops it as a cancel does, wherever the SDK has yet to deliver one: it then throws
   * once L1 has settled, as the Service has already closed the dispatch's activity, unless its
   * heartbeat timeout has passed, where it still waits for the SDK's end first. `run` records
   * through `sink`, which notes each record the sink refuses: where any was refused and nothing
   * cancelled the dispatch, it fails as unrecorded, whatever L1 answered and however it wrapped the
   * refusal (`R-RECORD-9`). Otherwise it answers L1's outcome as `Promise.allSettled` records it.
   */
  const beating = async (card, details, interval, run) => {
    const timeout = activityInfo().heartbeatTimeoutMs;
    const cancelled = cancellationSignal();
    const stopping = new AbortController();
    let fenced = false;
    const fence = () => {
      fenced = true;
      stopping.abort();
    };
    const fences = running.get(card) ?? new Set();
    running.set(card, fences.add(fence));
    const refusals = [];
    let contacted = now();
    let reading = false;
    let lost = false;
    let stop = () => {};
    const tick = () => {
      heartbeat(details);
      if (!lost && now() - contacted > timeout) {
        lost = true;
        stopping.abort();
      }
      if (!reading) {
        reading = true;
        contact(interval).then((reached) => { if (reached) contacted = now(); }, () => {}).finally(() => { reading = false; });
      }
      stop = after(interval, tick);
    };
    // The stop runs as a reaction registered here, which runs in the activity's context whoever
    // delivers the cancel, so each record the sink refuses under it reaches the activity's log.
    const delivered = Promise.withResolvers();
    delivered.promise.then(() => stopping.abort());
    const end = () => delivered.resolve();
    cancelled.addEventListener('abort', end, { once: true });
    // A cancel delivered before the activity ran fires no listener, so it stops the dispatch here, before anything starts.
    if (cancelled.aborted) stopping.abort();
    tick();
    let outcome;
    try {
      [outcome] = await Promise.allSettled([unstopped(stopping.signal, 'the dispatch').then(() => run(stopping.signal, noting(sink, refusals)))]);
    } finally {
      stop();
      cancelled.removeEventListener('abort', end);
      fences.delete(fence);
      if (fences.size === 0) running.delete(card);
    }
    // Once the heartbeat timeout has passed unread, the dispatch waits for the SDK's end, the card's group ending or not.
    if (lost && !cancelled.aborted) await new Promise((resolve) => { cancelled.addEventListener('abort', resolve, { once: true }); });
    report?.signed(card, outcome);
    const reported = outcome.status === 'rejected' && [EVENT_REFUSED, SIGN_STOPPED].includes(outcome.reason?.code);
    // The cancellation leaves the activity holding nothing of what L1 could not record, which `reporting` wrote to the host's log as the sink refused it.
    if (cancelled.aborted) throw new CancelledFailure(`the dispatch was ended, and L1 has ended its group: ${cancelled.reason?.message ?? cancelled.reason}`);
    if (fenced) throw new CancelledFailure(`card #${card}'s group ending ran, so the dispatch started nothing after it, and L1 has ended its group`);
    if (refusals.length > 0) throw Object.assign(new Error(`the event sink refused ${refusals.length} record(s) of the dispatch (${refusals.join(', ')}), each in the worker's log as it was refused`, outcome.status === 'rejected' ? { cause: outcome.reason } : {}), { code: EVENT_REFUSED, outcome });
    if (reported) throw outcome.reason;
    return outcome;
  };

  /**
   * What L1's `make` settled with, as `Promise.allSettled` records it, where it made the directory
   * or could not; a refused event, which is the halt, rejects as it was refused (`R-RECORD-9`).
   */
  const unmade = async (make) => {
    const [made] = await Promise.allSettled([Promise.resolve().then(make)]);
    if (made.status === 'rejected' && made.reason?.code === EVENT_REFUSED) throw made.reason;
    return made;
  };

  /**
   * L1's run of role `answer`, dispatch `id` of `card`, in `directories`, its preparation first, as
   * `beating` hands `run` its `stopping` and the sink it records `through`: L1 ends what an earlier
   * attempt left before the role's preparation starts anything (`R-STATE-51`). Once L1 settles, the
   * role's scratch directory is removed, as `scratchEnded` says, and only then is L1's outcome, as
   * `Promise.allSettled` records it, handed to `l1`, since a settle may close admission on it. `remember`
   * is handed it before the removal, which may run on after the Service has ended the dispatch.
   *
   * The removal has a deadline: the time the dispatch's activity has left before its start-to-close
   * timeout, less `MARGIN` (`attemptEnds`). The read of the card's labels fails once it passes, and
   * L1 is handed what is left of it, and the timer `after`, so that the removal answers by then
   * (`ARCHITECTURE.md`, "A dispatch's scratch directory").
   */
  const roleRun = async ({ id, card, held, answer, directories, place, stopping, through, remember, l1 }) => {
    const ends = attemptEnds(now);
    const timeLeft = () => ends - now();
    let scratch;
    const [settled] = await Promise.allSettled([(async () => {
      await earlierEnded(held, { id }, through);
      await unstopped(stopping, `dispatch ${id}'s role preparation`);
      // Each command the preparation starts is recorded as the dispatch's group while it runs, so a stop or the card's group ending ends it.
      const prepared = preparationStop({ id, card, attemptId: attemptKey(held), stopping, directory: state, sink: through, host, readTimeout });
      const handed = await role({ state, answer, ...directories, scratch: place.scratch, repository: place.repository, env: environment, sink: through, id, card, stopping: prepared });
      scratch = handed.scratch;
      await unstopped(stopping, `dispatch ${id}`);
      const [ran] = await Promise.allSettled([dispatch({ id, card, attemptId: attemptKey(held), stopping, directory: state, sink: through, host, readTimeout, ...handed })]);
      // Both streams are kept under the dispatch's id whenever L1 settled with them, a cancelled dispatch's too.
      const result = ran.status === 'fulfilled' ? ran.value : ran.reason?.result;
      if (result !== undefined) keepOutput({ directory: state, id, card, sink: through, result });
      if (ran.status === 'rejected') throw ran.reason;
      return ran.value;
    })()]);
    remember?.(settled);
    // Inside what `beating` runs, since it throws on a cancel once this has settled, and through
    // `sink`, since a refused event of the removal fails no dispatch (`R-WORK-78`).
    const bounded = {
      carriesEscalation: (...asked) => byDeadline(() => l2.carriesEscalation(...asked), timeLeft(), `the read of card #${card}'s labels`),
    };
    const ended = await scratchEnded({ path: scratch ?? settled.reason?.scratch, card, role: answer.role, dispatch: id, latest: held.labelReads, l2: bounded, removeScratch: (removed) => removeScratch({ ...removed, timeLeft, after }), sink });
    for (const each of ended?.left ?? []) log.warn(`card #${card}'s role \`${each.role}\` left ${each.path} in its scratch directory, which Rigger keeps`, each);
    for (const each of ended?.unrecorded ?? []) log.warn(`the ${each.event} of card #${card}'s role \`${each.role}\`'s scratch directory went unrecorded`, each);
    l1?.resolve(settled);
    if (settled.status === 'rejected') throw settled.reason;
    return settled.value;
  };

  /**
   * Dispatches the role the escalation of `held` was routed to, in the directory its preparation
   * made, as v0's loop does: handed L2's instruction for the id L3 records, with the directory's
   * `main` as its working directory and its `head`, where it has one, as the one it may reach. What
   * it ended with is kept for the role's settle.
   */
  const routedRole = async (card, held, interval) => {
    const place = held.roleDirectory;
    if (held.answer.action !== 'dispatch' || held.answer.role === undefined || place === undefined) throw new Error(`card #${card} has no routed role of this run's with its directory made`);
    const id = `d-${randomUUID()}`;
    const answer = dispatchedEscalation(held.answer.role, id);
    started(card, id, { role: answer.role, tier: answer.tier }, `role \`${answer.role}\``);
    const began = now();
    const directories = { cwd: place.main, directory: place.path, reach: place.head === undefined ? [] : [place.head] };
    const outcome = await beating(card, { role: answer.role, round: 1 }, interval, (stopping, through) => roleRun({ id, card, held, answer, directories, place, stopping, through }));
    held.role = { outcome, dispatch: id, started: began };
    return { outcome: 'ran' };
  };

  /** What `read()` settles with, or a failure naming `what` once `left` milliseconds have passed by the timer first, or at once where none are left. */
  const byDeadline = (read, left, what) => {
    if (left <= 0) return Promise.reject(new Error(`${what} did not start, because the dispatch's deadline had passed`));
    return new Promise((resolve, reject) => {
      const stop = after(left, () => reject(new Error(`${what} gave no answer by the dispatch's deadline`)));
      Promise.resolve().then(read).then((value) => { stop(); resolve(value); }, (failure) => { stop(); reject(failure); });
    });
  };

  /** Settles where `stopping` is not aborted, and otherwise rejects as not started: a stopped dispatch starts nothing more at any await. */
  const unstopped = async (stopping, what) => {
    if (stopping.aborted) throw Object.assign(new Error(`${what} started nothing, because the dispatch was stopped first`), { code: NOT_STARTED });
  };

  /** Records the L3 `dispatch` event of dispatch `id` of `card`, carrying `fields`, as v0's loop does, before anything acts on it. */
  const started = (card, id, fields, what) => {
    try {
      sink.emitter({ layer: 'L3', card, dispatch: id }).emit('dispatch', fields);
    } catch (refusal) {
      throw Object.assign(new Error(`card #${card}'s ${what} was not started, because the event sink refused to record its start`, { cause: refusal }), { code: EVENT_REFUSED });
    }
  };

  const acts = {
    /**
     * Has L1 make the attempt's workspace, judge `judge`'s directory, or, for `escalation`, the
     * directory of the role the card's escalation was routed to, and keeps it for its dispatches.
     * Where L1 could not make it, the failure is kept, as v0's loop keeps it: an attempt's for
     * `decide` to hand L2, a judge's handed to L2 at once, as v0's `directories` ask hands it, and
     * a routed role's for its settle. A refused event is the halt, and fails the activity.
     */
    prepareWorkspace: async ({ card, judge, escalation }) => {
      const held = kept(card);
      if (escalation) {
        if (held.escalation === undefined) throw new Error(`card #${card} has no routed role of this run's to make a directory for`);
        const made = await unmade(() => escalationDirectory(card, held.answer.role.role, held.escalation.head));
        if (made.status === 'rejected') {
          held.role = { outcome: made };
          return { outcome: 'unmade' };
        }
        held.roleDirectory = made.value;
        return { outcome: 'made' };
      }
      if (judge !== undefined) {
        const { head } = judgeOf(held, judge).facts;
        const ran = panelOf(held, judge);
        ran.steps = [];
        await earlierEnded(held, { what: `judge ${judge}'s directory for card #${card}` });
        const made = await unmade(() => judgeDirectory(card, judge, head));
        if (made.status === 'rejected') {
          const answered = await unmadeJudge(held, judge, made);
          report?.judged(card, judge, answered.outcome === 'withheld' ? undefined : made);
          return answered;
        }
        // Judges' directories are made at once; each is added to the map as it stands once made.
        held.directories = { ...held.directories, [judge]: made.value };
        return { outcome: 'made' };
      }
      if (held.attempt === undefined) throw new Error(`card #${card} has no attempt of this run's to make a workspace for`);
      await earlierEnded(held, { what: `card #${card}'s workspace` });
      const made = await unmade(() => workspace(card, held.attempt.startsFrom));
      if (made.status === 'rejected') {
        held.attempt.unmade = made;
        return { outcome: 'unmade' };
      }
      held.attempt.workspace = made.value;
      return { outcome: 'made' };
    },

    /** Has L1 remove the card's directories under its claim, or empty the one Rigger has `finished` with, what L1 left going to the worker's log. */
    removeWorkspace: async ({ card, finished, judge }) => {
      const held = kept(card);
      if (finished) {
        const { left, unrecorded } = await emptyDirectory({ card, role: judge, dispatch: judge === undefined ? held.attempt?.maker?.dispatch : held.panel?.[judge]?.concluded?.dispatch, escalated: held.labelReads.escalated, unread: labelsUnread(held.labelReads), head: held.settle?.open[0].head, provider: held.attempt?.provider });
        for (const each of [...left, ...unrecorded]) log.warn(`card #${card} has a directory Rigger finished with that it kept, or whose emptying went unrecorded`, each);
      } else await removeDirectories(card);
      return { outcome: 'removed' };
    },

    /** Dispatches the provisioning step `decide` answered, or judge `judge`'s step named `step`, in the directory it was made for. */
    dispatchStep: async ({ card, judge, step: name, interval }) => {
      const held = kept(card);
      const step = judge === undefined ? held.answer.step : judgeOf(held, judge).steps?.find((each) => each.name === name);
      if (step === undefined) throw new Error(`card #${card} was answered ${held.answer.action}, which names no ${judge === undefined ? 'step' : `step ${name} for judge ${judge}`}`);
      const place = made(held, judge);
      const id = `d-${randomUUID()}`;
      started(card, id, { step: step.name, ...(judge === undefined ? { attempt: held.attempt.number } : { role: judge }) }, `step \`${step.name}\``);
      const outcome = await beating(card, { role: judge ?? makerOf(held.item), round: held.round }, interval, (stopping, through) => dispatch({ id, card, attemptId: attemptKey(held), stopping, directory: state, sink: through, host, readTimeout, ...stepDispatch(step, judge === undefined ? place.path : place.head, environment) }));
      if (judge === undefined) {
        held.attempt.outcomes.push({ ...outcome, dispatch: id });
        return { outcome: 'ran' };
      }
      // L2 is asked after each step in a judge's head, as v0's loop asks it, and withholds the judge once a required step failed.
      const ran = panelOf(held, judge);
      ran.steps.push(outcome);
      const answer = held.ask({ judged: { [judge]: [...ran.steps] } });
      if (namedIn(answer, judge) !== undefined) return { outcome: 'ran' };
      ran.decision = answer;
      return { outcome: 'withheld' };
    },

    /**
     * Dispatches the maker `decide` answered, judge `judge`, or, for `escalation`, the role the card's
     * escalation was routed to, as v0's loop does. A judge's dispatch that never started is handed
     * to L2 at once, as v0's `directories` ask hands it, with the first such failure where L2 had it
     * tried once more; L2's `again` answers `again`, so the run tries the judge once more. While a
     * judge runs, L1's outcome of it is kept for the panel, so a settle of its dispatch the Service
     * ended by a timeout awaits that outcome (`settleJudge`).
     */
    dispatchRole: async ({ card, judge, escalation, interval }) => {
      const held = kept(card);
      if (escalation) return routedRole(card, held, interval);
      if (judge === undefined && held.answer.maker === undefined) throw new Error(`card #${card} was answered ${held.answer.action}, which names no maker`);
      const place = made(held, judge);
      // A maker runs under the id `decide` allocated for it, and was composed under; a judge's is allocated here.
      if (judge === undefined && held.makerId === undefined) throw new Error(`card #${card}'s maker has no dispatch id \`decide\` allocated for it, so it is not started`);
      const id = judge === undefined ? held.makerId : `d-${randomUUID()}`;
      // A judge is prepared as v0's loop prepares it, its prompt within its provider's limit. An answer
      // naming no such judge, such as an escalation for a prompt still too long, starts nothing, and
      // is kept for the panel's decision (the architect's ruling M2 on #1600).
      const ready = judge === undefined ? undefined : held.ask({ judgeDispatch: { judge: judgeOf(held, judge), id } });
      if (judge !== undefined && namedIn(ready, judge) === undefined) {
        panelOf(held, judge).decision = ready;
        return { outcome: ready?.action === 'escalate' ? 'escalate' : 'withheld' };
      }
      // The role is handed L2's instruction for the id L3 records: a maker's escalation, a judge's marker.
      const answer = judge === undefined ? dispatchedEscalation(held.answer.maker, id) : namedIn(ready, judge);
      started(card, id, { role: answer.role, tier: answer.tier, ...(judge === undefined ? { attempt: held.attempt.number } : {}) }, `role \`${answer.role}\``);
      const began = now();
      const directories = judge === undefined ? { cwd: place.path, directory: place.path, reach: [], maker: true } : { cwd: place.main, directory: place.path, reach: [place.head], judge: true };
      const ran = judge === undefined ? undefined : panelOf(held, judge);
      const l1 = Promise.withResolvers();
      if (ran !== undefined) ran.pending = l1.promise.then((outcome) => ({ judge: answer, outcome: { ...outcome, dispatch: id, started: began } }));
      // A judge L1 settled with a result ran, so a no-clock run's later pulls and panels leave it out,
      // as `judgeWork` remembers it (the architect's ruling on #2083). It is recorded as L1 settles,
      // so a dispatch the Service then ends by a timeout or a cancellation is remembered too.
      const remember = (settled) => {
        if (ran !== undefined && (settled.status === 'fulfilled' || settled.reason?.result !== undefined)) memory?.actions.add(`${card}:${judgeIdentity(answer)}`);
      };
      let outcome;
      try {
        outcome = await beating(card, { role: answer.role, round: held.round }, interval, (stopping, through) => roleRun({ id, card, held, answer, directories, place, stopping, through, remember, l1 }));
      } finally {
        l1.resolve({ status: 'rejected', reason: Object.assign(new Error(`dispatch ${id} started nothing`), { code: NOT_STARTED }) });
      }
      if (judge === undefined) {
        Object.assign(held.attempt, { maker: { ...outcome, dispatch: id, started: began }, provider: answer.provider });
        return { outcome: 'ran' };
      }
      // One that never started is concluded at once; one that ran, by its settle.
      const ended = { ...outcome, dispatch: id };
      if (!unstarted(ended)) return { outcome: 'ran' };
      // A judge L2 withheld is said as the verb kept why; one L2 escalated, by its outcome, as in v0.
      const answered = await concluded(held, judge, answer, ended);
      report?.judged(card, judge, answered.outcome === 'withheld' ? undefined : ended);
      return answered;
    },

    /** Stops each dispatch of the card running here, has L1 end every group the record names for the card, and settles once each has ended or is recorded as not ended. */
    endGroups: async ({ card }) => {
      // Each dispatch of the card still running here is stopped first, so none starts a command
      // once its groups are ended: one started before this is in the record this reads.
      for (const fence of running.get(card) ?? []) fence();
      await endRecordedGroups({ directory: state, sink, host, readTimeout, ends: (entry) => entry.card === card });
      return { outcome: 'ended' };
    },
  };
  return Object.fromEntries(Object.keys(DISPATCH_LIMITS).map((name) => [name, bounded(name, async (input) => storable(await acts[name](input), columns), undefined, report)]));
}
