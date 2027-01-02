// ABOUTME: L3's loop: the pull trigger that reads the board, claims up to N cards in pull order
// before any await, has L2 carry each claimed answer, and drives its attempts: L1 makes the workspace,
// L3 dispatches each step L2 names one at a time, then the maker through L1, or attempts the card again as L2
// says, and then the judges or escalation role L2 names, under the one claim and slot; the run that fires that trigger
// again each time a slot frees, setting aside stopped cards and withheld judges for that run, a no-clock
// run until the owner answers the card's escalation; the merge claims
// it hands the repo lane; the drain trigger; and L3's events.

import { randomUUID } from 'node:crypto';

import { roleDispatch } from '../execution/role.mjs';
import { keepOutput } from '../execution/kept-output.mjs';
import { LINE_DELETED, LINE_MOVED, SCRATCH_REFUSED } from '../execution/workspace.mjs';
import { signsStanding } from '../execution/run.mjs';
import { SIGN_STOPPED, signFailure } from '../execution/groups.mjs';
import { dispatch as dispatchOnL1 } from '../execution/run.mjs';
import { stepDispatch } from '../execution/step.mjs';
import { EVENT_REFUSED, NOT_STARTED, whenElapsed } from '../substrate/process.mjs';
import { judgeIdentity } from '../workflow/judges.mjs';
import { actionIdentity, makerAction } from '../workflow/next-action.mjs';
import { dispatchedEscalation } from '../workflow/escalation.mjs';
import { causeOf, closeFailures, limitReason } from '../workflow/status-issue.mjs';
import { limitCleared, usageLimitAnswer } from '../workflow/transitions.mjs';
import { admission, admissionPath, admissions, heldAs, limitsAt, refusedAgain, trialAt } from './admission.mjs';
import { lane } from './lane.mjs';
import { boardHeld, pullOrder } from './pull-order.mjs';
import { DEFAULT_CONCURRENCY, schedule } from '../config/validate.mjs';
import { report as deriveReport } from '../observation/report.mjs';
import { clockWakes } from './clock.mjs';
import { serviceOutage } from './outage.mjs';

/** A run's interval where the configuration declares no `clock.poll`, in milliseconds (`R-SCHED-137`). */
const RUN_INTERVAL = 60_000;

/** The states an issue's state read answers. */
const ISSUE_STATES = ['open', 'closed', 'none'];

/** The failure `sentence` names, retaining the producer's original cause. */
const noOutcome = (sentence, reason) => {
  const cause = reason;
  return new Error(`${sentence}: ${causeOf(cause)}`, { cause });
};

/** What a close that rejected with `failure`, and left no closer L3 can name, says of its closer. */
const unsavedCloser = (failure) => (admissions(failure) && failure.unknown ? 'whether its closer was saved cannot be told' : 'its closer was not saved');

/** L3 selects its notice fields while retaining the producer's made mark and refused events. */
function noticeAnswer({ failed, issue, closed, unread }) {
  return {
    ...(failed === undefined ? {} : { failed: noticeFailed(failed) }),
    ...(unread === true ? { unread: true } : {}),
    ...(Number.isSafeInteger(issue) ? { issue } : {}),
    ...(closed === true ? { closed: true } : {}),
  };
}

/** The failed step's printable text and original made mark and unrecorded list. */
function noticeFailed({ step, cause, made, unrecorded }) {
  return { step: causeOf(step), cause: causeOf(cause), ...(made === undefined ? {} : { made, unrecorded }) };
}

/**
 * The failure L3 reports for hold `id`'s notice, as its caller would otherwise answer it under a
 * closed admission's `notices`: a step L2's notice failed to take, and its cause, or a step the
 * forge made short of what was asked, and the unrecorded events of one whose record the sink refused,
 * as `once` says them. It carries the notice as `notice`, so nothing of it is lost where admission is
 * open or a later read fails.
 */
const noticeFailure = ({ id, step, cause, made, unrecorded }) => Object.assign(new Error(made === undefined
  ? `the notice for hold ${id} failed to ${step}: ${cause}`
  : `the notice for hold ${id} made its step to ${step}${unrecorded === undefined ? '' : `, but the sink refused its record, so these events went unrecorded: ${eventsOf(unrecorded)}`}: ${cause}`), { notice: { id, step, cause, ...(made === undefined ? {} : { made, ...(unrecorded === undefined ? {} : { unrecorded }) }) } });

/** Every unrecorded event's name, in producer order, as one printable list. */
function eventsOf(unrecorded) {
  return unrecorded.map(({ event }) => causeOf(event)).join(', ');
}

/** L2's newly selected action, omitting only identities this no-clock invocation already remembers. */
export function eligible(card, next, memory) {
  if (memory?.barred.has(card.number) && makerAction(next)) next = { action: 'ignore' };
  if (memory !== undefined && next.action === 'judge') {
    const judges = next.judges.filter((judge) => !memory.actions.has(`${card.number}:${judgeIdentity(judge)}`) && !memory.deferred.has(`${card.number}:${judgeIdentity(judge)}`));
    next = judges.length === 0 ? { action: 'ignore' } : { ...next, judges };
  }
  if (memory !== undefined && makerAction(next) && (memory.actions.has(`${card.number}:${actionIdentity(next)}`) || memory.deferred.has(`${card.number}:${actionIdentity(next)}`))) next = { action: 'ignore' };
  return next;
}

/**
 * A `run`'s memory of the cards it set aside ("Cards this run set aside"): each card's number and
 * how many reads of the board had begun when the run set it aside, and, for every card it claimed,
 * set aside or not, its compared columns, the columns Rigger can have last known it in. At the
 * claim, they are the column the claiming read showed and the target of each run-owned change the
 * board accepted while that read was in flight; each accepted change since makes its target the one
 * compared column. A read is in flight from when its pull takes it until that pull has compared and
 * claimed from it, and keeps the compared columns as it began and the target of each run-owned change
 * accepted meanwhile. Pulls take turns, so one read at most is in flight. Beside it, how many times
 * L2 stopped each card because its line of work moved or was deleted since L2 read it, counted from
 * the invocation's start or the end of the card's last skip ("Failure model"). Where no clock trigger keeps the run up, `clockHeld` is false, and a skip
 * ends only as `answered` says, on the ordinal of the card's latest answer: the memory then also
 * holds the ordinal it knows for each card it claimed, where L2 read one.
 */
function setAside(clockHeld) {
  // How many reads of the board had begun when the run set each card aside, by card.
  const cards = new Map();
  const compared = new Map();
  const lineStops = new Map();
  // The ordinal of the latest answer the run knows for each card, which a no-clock run's skips end by.
  const known = new Map();
  let reads = 0;
  // The read now in flight, where there is one.
  let reading;
  /** Whether the run set card `number` aside before `read` began. A read begun earlier may show the card as it was before, so it ends no skip. */
  const awaits = (number, read) => cards.has(number) && read.number > cards.get(number);
  return {
    clockHeld,
    /** Begins a read of the board, answering it: its number, the compared columns as it began, what this run changes while it is in flight, and the column that ended each skip. */
    read: () => {
      reads += 1;
      reading = { number: reads, began: new Map(compared), changes: new Map(), ends: new Map() };
      return reading;
    },
    /**
     * Ends `read`, so changes after it no longer reach it, once its pull has compared and claimed, or
     * failed: each skip a comparison of it ended is removed then, with the card's line-stop count,
     * unless a run change the read overlapped has since targeted the column it compared.
     */
    done: (read) => {
      reading = undefined;
      for (const [number, column] of read.ends) {
        if (read.changes.get(number)?.has(column)) continue;
        cards.delete(number);
        lineStops.delete(number);
      }
    },
    /**
     * Takes `column`, the column claiming `read` showed card `number` in, and each change `read` overlapped,
     * as its compared columns, and `ordinal`, the latest answer L2 read at that pull, where it read one,
     * as the latest the run knows, unless it knows a later one, which an out-of-date read missed.
     */
    claimed: (number, column, read, ordinal) => {
      compared.set(number, new Set([column, ...(read.changes.get(number) ?? [])]));
      if (ordinal !== undefined) known.set(number, Math.max(ordinal, known.get(number) ?? 0));
    },
    awaits,
    /** The ordinal of the latest answer the run knows for card `number`, or nothing where it knows none. */
    knows: (number) => known.get(number),
    /**
     * Takes `ordinal`, the latest answer L2 read of set-aside card `number`, answering whether it ended
     * the card's skip, as one above the ordinal the run knew does. It becomes the known one. The first
     * ordinal the run learns ends nothing.
     */
    answered: (number, ordinal) => {
      const last = known.get(number);
      if (last !== undefined && ordinal <= last) return false;
      known.set(number, ordinal);
      if (last === undefined) return false;
      cards.delete(number);
      lineStops.delete(number);
      return true;
    },
    /**
     * Takes `column`, where it names one, as the target of a run-owned change of card `number` the
     * board accepted, whatever holds the card: its one compared column, and kept for the read now in flight.
     */
    placed: (number, column) => {
      if (typeof column !== 'string') return;
      reading?.changes.set(number, new Set([...(reading.changes.get(number) ?? []), column]));
      compared.set(number, new Set([column]));
    },
    /** Sets card `number` aside, against its compared columns, from the read now in flight on, which may show it as it was before. */
    add: (number) => { cards.set(number, reads); },
    /**
     * Whether `read` skips `item`, as it does each card set aside while it was in flight, and in a
     * no-clock run each card set aside. In a clock-held run, a card a later read shows in no column
     * stays skipped, its compared columns as they were. Otherwise it ends the skip only where it
     * finds the card outside its compared columns as the read began and outside the target of each
     * run-owned change accepted while the read was in flight. A comparison that ends it records so on
     * the read, and `done` removes the skip, weighing every change the read overlapped by then, so a
     * change accepted before the pull claims, or fails, still counts. One that keeps the skip, having
     * overlapped no such change, makes the column it shows the one compared column. No other read writes them.
     */
    skips: (item, read) => {
      if (!cards.has(item.number)) return false;
      if (!clockHeld || !awaits(item.number, read) || item.column == null) return true;
      const changes = read.changes.get(item.number) ?? new Set();
      const ends = !read.began.get(item.number)?.has(item.column) && !changes.has(item.column);
      if (ends) {
        read.ends.set(item.number, item.column);
        return false;
      }
      if (changes.size === 0) compared.set(item.number, new Set([item.column]));
      return true;
    },
    /** Counts a stop of card `number` for its line of work moved or deleted, answering whether it is a second. */
    lineStopped: (number) => {
      const count = (lineStops.get(number) ?? 0) + 1;
      lineStops.set(number, count);
      return count > 1;
    },
  };
}

/**
 * `items`, cards whose `card-<n>` run is open, in pull order: the cards in a column Rigger pulls from
 * as `pullOrder` ranks them, whatever L2 would answer, then the rest, as the board lists them.
 */
function openOrder(items, columns, declared) {
  const { pulls } = pullOrder({ items, columns, declared }, () => ({ action: 'dispatch' }));
  const ranked = pulls.map(({ card }) => items.find((item) => item.number === card));
  return [...ranked, ...items.filter((item) => !ranked.includes(item))];
}

/**
 * What the loop holds over the board `config` names: N, the claims held
 * in memory, L3's events, the start's kill, and the steps that take a claim, start it and release
 * it. The arguments are `loop`'s, less those only a dispatch reads.
 *
 * `follow` is L3's act on the hold closers naming an issue, which `take` awaits at each trigger.
 *
 * `kill` is L1's kill of the process groups a dead engine left, injected. A handle is refused
 * where it is not a function, when the handle is built, because a start that could not kill has
 * nothing to stop it recording and reading over what the dead engine left (`ARCHITECTURE.md`,
 * "Failure model").
 *
 * `open(card)`, where handed, is the claims dependency's describe: the run of `card-<n>` open, if any,
 * as `{ merge }`, whether it is a merge claim's, and `end(card, run)` its terminate of that run, for
 * an open run beyond what the start may run.
 *
 * `admitting()` answers the engine's admission handle, which holds a trial, and `now()` the time a
 * trigger reads to ask whether one is due ("Admission after a usage limit").
 */
function claiming({ config, board, facts, l2, sink, kill, readAdmission, follow, halted, hasSigns, open, end, counting, admitting, now }) {
  if (typeof kill !== 'function') throw new Error(`L3 was handed no kill of recorded process groups, so it cannot start: kill is ${typeof kill}`);
  if (typeof facts !== 'function') throw new Error(`L3 was handed no facts call of L2's, so it cannot ask L2 about a card before claiming it: the facts call is ${typeof facts}`);
  const concurrency = config.concurrency ?? DEFAULT_CONCURRENCY;
  const claims = new Set();
  const slots = new Set();
  let order = 0;
  let killing;
  // Settles as the last turn asked for ends.
  let turns = Promise.resolve();

  /**
   * Has `act` run once every turn asked for before it has ended, so one pull at a time reads and
   * decides ("Pulls take turns"), and answers what it answers. An `act` that fails ends its turn too.
   */
  const inTurn = async (act) => {
    const before = turns;
    const { promise, resolve } = Promise.withResolvers();
    turns = promise;
    await before;
    try {
      return await act();
    } finally {
      resolve();
    }
  };

  /**
   * Settles once the start's kill has settled, calling it on this handle's first call and never
   * again, and rejects with its failure on that call and every later one: a kill that failed
   * stops the start, and nothing on this handle then records or reads.
   */
  const killed = () => {
    killing ??= (async () => kill())();
    return killing;
  };

  /**
   * Appends one of L3's events, under `card` where it concerns one. An append the sink refuses
   * throws the sink's own error, and no caller here drops it (`ARCHITECTURE.md`, "Telemetry").
   */
  const record = (event, fields, card) => sink.emitter({ layer: 'L3', card }).emit(event, fields);

  /** The failure L3 reports for an append the sink refused: `sentence`, then the sink's error, kept as the cause. */
  const refused = noOutcome;

  /**
   * Has L2 read the owner's latest answer to each of `skipped`, the cards a no-clock run skips at this
   * pull, and ends each skip an answer ends, as `setAside` says ("Cards this run set aside").
   * L3 then forgets each action `memory` remembers the run having begun for the card. The pull
   * passes over a card whose read failed, and L2 has it refused.
   */
  const endSkips = async (skipped, setAsides, memory) => {
    if (skipped.length === 0 || facts.answersTo === undefined) return;
    const ordinals = await facts.answersTo(skipped, ({ number }) => setAsides.knows(number) !== undefined);
    for (const [number, ordinal] of ordinals) {
      if (!setAsides.answered(number, ordinal)) continue;
      for (const action of memory.actions) if (action.startsWith(`${number}:`)) memory.actions.delete(action);
    }
  };

  /**
   * The rest of a trigger's read once `take` has recorded the trigger and `follow` has acted:
   * reads the board, has a no-clock run's skips end as `endSkips` says, awaits L2's facts call, reads
   * admission and takes the claims, answering as `take` does with `failures` and `notices` beside them.
   * Where admission is closed and a trial is due, it takes one card whose answer dispatches a role,
   * marked `trial`, adopts no open run, and has the handle hold the trial; none where `unread`, a
   * status issue `follow` could not read. While the handle holds a trial, it takes nothing. `again`
   * marks the read a trial's pull makes once the open runs it ended are over.
   */
  const claim = async (limit, setAsides, poll, read, failures, notices, memory, unread = false, again = false) => {
    // The cards claimed as this read begins. One's work can end while the read is in flight, which may then show the card as it was before.
    const atWork = new Set(claims);
    const columns = await board.readColumns();
    const { items, declared } = await board.readPriority();
    /** A board item neither claimed as this read began or since, nor skipped by this run's memory of the cards it set aside. */
    const available = (item) => !atWork.has(item.number) && !claims.has(item.number) && !setAsides?.skips(item, read);
    // Only a no-clock run, which alone has an action memory, ends a skip on an answer.
    if (memory !== undefined) await endSkips(items.filter(({ number }) => setAsides.awaits(number, read)), setAsides, memory);
    const offered = items.filter(available);
    const decide = await facts(offered);
    // The cards whose `card-<n>` run is open, each held by a claim this read did not take, by number.
    const running = open === undefined ? new Map() : await runningOf(offered);
    const unclaimed = offered.filter((item) => available(item) && !running.has(item.number));
    // Each card's answer is kept as L2 gave it at the pull, so L3 asks nothing again to begin.
    const answers = new Map();
    const ordered = pullOrder({ items: unclaimed, columns, declared }, (card) => {
      const next = eligible(card, decide(card), memory);
      answers.set(card.number, next);
      return next;
    });
    const { pulls } = ordered;
    if (halted()) return { claims: [], failures, notices };
    const admissionState = readAdmission();
    if (admissionState.state === 'unreadable') {
      const { unreadable } = admissionState;
      throw Object.assign(new Error(`admission cannot be read, so this pull claims nothing: ${unreadable.map(({ path, cause }) => `${path} (${cause})`).join(', ')}`), { unreadable });
    }
    /**
     * What the whole board holds as this pull read it, for a pull that claims nothing: nothing that
     * changes on the board later changes it (`R-SCHED-151`). A clock-held run's
     * `poll` counts each card the run set aside as well, on what `counting` reads of it now, which
     * claims nothing and ends no skip (`R-SCHED-158`); a read of those that fails rejects, and so
     * fails the poll. No other run says what a poll read of the board, so its polls read none of them.
     */
    const holding = async () => {
      const aside = poll && setAsides?.clockHeld ? items.filter((item) => !offered.includes(item) && !atWork.has(item.number) && !claims.has(item.number)) : [];
      if (aside.length === 0) return boardHeld({ items, columns, order: ordered, answers, admission: admissionState });
      const count = await counting(aside);
      const counted = new Map(answers);
      const weighed = new Set([...unclaimed, ...aside]);
      const order = pullOrder({ items: items.filter((item) => weighed.has(item)), columns, declared }, (card) => {
        if (aside.includes(card)) counted.set(card.number, count(card));
        return counted.get(card.number);
      });
      return boardHeld({ items, columns, order, answers: counted, admission: admissionState });
    };
    // While a trial's card is admitted, no other card is, whatever opened admission since (`R-SCHED-179`).
    if (admitting().trial() !== undefined) return { claims: [], failures, ...(admissionState.state === 'closed' && { admission: admissionState }), notices, board: await holding() };
    // Where admission is closed only by usage limits whose wait has run, one trial card is admitted
    // ("Admission after a usage limit"), and none where a status issue the closers name could not be read (`R-SCHED-175`).
    const trying = admissionState.state === 'closed' && !unread ? limitsAt(admissionState.closers, now()) : undefined;
    if (admissionState.state === 'closed' && !trying?.due) return { claims: [], failures, admission: admissionState, notices, board: await holding() };
    // A card whose run is open is claimed already: the engine takes up that run as its claim, in pull
    // order, and starts no other for it: each merge claim, which holds no slot, and each dispatching
    // claim while a slot is free, and no more than `limit` where one is given. It terminates each
    // other open claim, since a worker carries every run open on its task queue, and its card is
    // pulled again only where the board still owes it work ("The card workflow"). A trial's pull takes up none (`R-SCHED-179`).
    const adopted = [];
    const beyond = [];
    for (const card of openOrder(offered.filter((item) => running.has(item.number) && available(item)), columns, declared)) {
      const { merge = false } = running.get(card.number);
      if (trying || (limit !== undefined && adopted.length >= limit) || (!merge && slots.size >= concurrency)) {
        beyond.push(card);
        continue;
      }
      claims.add(card.number);
      if (!merge) slots.add(card.number);
      setAsides?.claimed(card.number, card.column, read, decide.ordinals?.get(card.number));
      adopted.push({ card, adopted: true, decide, order: order++, scope: memory === undefined ? undefined : { memory }, ...(merge && { next: { action: 'merge' } }) });
    }
    try {
      await Promise.all(beyond.map((card) => end(card.number, running.get(card.number))));
    } catch (failure) {
      for (const { card, next } of adopted) {
        claims.delete(card.number);
        if (next === undefined) slots.delete(card.number);
      }
      throw failure;
    }
    // A trial's card is the first eligible in pull order on a read made once the runs it ended are over, their cards among them (`R-SCHED-176`, "The card workflow").
    if (trying && beyond.length > 0 && !again) return claim(limit, setAsides, poll, read, failures, notices, memory, unread, true);
    const taken = [];
    for (const pull of pulls) {
      if ((limit !== undefined && taken.length + adopted.length >= limit) || (trying && taken.length > 0)) break;
      const next = answers.get(pull.card);
      // A merge claim holds no slot, so N does not bound it (the architect's r2 ruling 3); a limit
      // given counts every card claimed, since each claim finishes a card. A trial dispatches a role.
      const merge = next.action === 'merge';
      if ((!merge && slots.size >= concurrency) || (trying && !['dispatch', 'continue', 'judge'].includes(next.action))) continue;
      if (trying) admitting().admit(pull.card, trying.providers);
      claims.add(pull.card);
      if (!merge) slots.add(pull.card);
      const card = unclaimed.find((item) => item.number === pull.card);
      setAsides?.claimed(card.number, card.column, read, decide.ordinals?.get(card.number));
      taken.push({ ...pull, card, next, decide, order: order++, scope: memory === undefined ? undefined : { memory }, queueDepth: pulls.length - taken.length - 1, inFlight: slots.size, ...(trying && { trial: true }) });
    }
    if (trying && taken.length === 0) return { claims: [], failures, admission: admissionState, notices, board: await holding() };
    // A trial's pull carries the closers too, so a notice owed is made again before the trial ends.
    return { claims: [...adopted, ...taken], failures, notices, ...(trying && { closers: admissionState.closers }), ...(taken.length + adopted.length === 0 && { board: await holding() }) };
  };

  /** The open run `open` finds for each of `items` whose `card-<n>` run is open, by the card's number. */
  const runningOf = async (items) => {
    const found = await Promise.all(items.map((item) => open(item.number)));
    return new Map(items.flatMap((item, at) => (found[at] ? [[item.number, found[at]]] : [])));
  };


  return {
    concurrency,
    claims, inTurn,
    killed,
    record,
    refused,
    /** Whether a claim is held while a slot is free. */
    partly: () => claims.size > 0 && slots.size < concurrency,

    /**
     * Fires the pull trigger's read, in its turn, as `inTurn` says: records the trigger, acts on each
     * hold's closer naming an issue through `follow`, whose failed notices it answers as `notices`, reads the board, awaits L2's facts call
     * over the cards no claim holds, and claims as many cards as there are free slots and no more
     * than `limit` where one is given, first pulled first, deciding each with the `decide` that call
     * answered. A card L2 answered `merge` holds no slot, so N does not bound it (the architect's r2
     * ruling 3), and a limit given counts it like any other claim. L3
     * reads nothing of that answer but calls it (the architect's ruling 2, P2, on #467). Every
     * claim is taken in the same synchronous step as the pull order it follows, so no other trigger
     * can claim a card between the two. Admission is read after L2 answers and before a claim is
     * taken. A closed admission answers its closers with no claims; an unreadable one rejects,
     * naming each path and cause, and carrying as `unreadable` the entries admission's read
     * answered, unchanged, for the verb to print as it prints them (the architect's placement
     * ruling on #981). Otherwise answers `claims`, each with its pull, its card, L2's answer
     * for it, the `decide` the facts call answered, as `queueDepth` the pullable cards it left
     * unclaimed as it took this one, whatever L2 answered them, and as `inFlight` the slots held, and
     * `failures`, holding the trigger
     * event's refusal where the sink refused it. A trigger is no start, so its refusal stops
     * nothing: each start still tries its own event, which is what names the cards not started,
     * and the refusal is reported beside theirs. A `poll`, a clock-held run's idle pull or a partly
     * occupied run's, is the exception: where its trigger event is refused it claims nothing. A read
     * that fails, the facts call's included,
     * rejects with the read's own error, and no card is claimed. It first awaits the start's kill,
     * as `killed` says, and then asks for its turn, which ends as it answers or rejects. `setAsides`,
     * a run's memory of the cards it set aside, omits each card it skips, as `setAside` says, and a single pull has none. `memory` is a no-clock run's action memory.
     * A pull that claims nothing answers as `board` what the board holds, as `claim` says.
     * Where `open` is handed, each card offered is described through it after L2's facts call, and a
     * card whose run is open is not decided: it is answered as a claim `adopted`, ahead of the others,
     * in pull order while a slot is free, a merge claim's holding none, and counting toward `limit`;
     * each open run beyond those is terminated through `end`, and its card claims nothing in this pull. `due`, where given, is asked
     * as the turn comes, and where it answers false the pull reads and records nothing and answers
     * `skipped`.
     */
    take: async (limit, setAsides, poll = false, memory, due) => {
      await killed();
      return inTurn(async () => {
        if (due?.() === false) return { claims: [], failures: [], notices: [], skipped: true };
        if (hasSigns?.()) return { claims: [], failures: [], notices: [] };
        const failures = [];
        let unrecorded = false;
        try {
          record('trigger', { trigger: 'pull' });
        } catch (refusal) {
          unrecorded = true;
          failures.push(refused('the event sink refused to record the pull trigger', refusal));
        }
        const { notices, unrecorded: unwritten, unread } = await follow();
        failures.push(...unwritten);
        // A poll whose trigger the sink refused claims nothing ("A poll in each idle state").
        if (poll && unrecorded) return { claims: [], failures, notices };
        const read = setAsides?.read();
        try {
          return await claim(limit, setAsides, poll, read, failures, notices, memory, unread);
        } catch (thrown) {
          // A later read that fails keeps what this trigger already did and could not record.
          const kept = [...failures, ...notices.map(noticeFailure)];
          // The read's own failure stays original beside the trigger's earlier refusals.
          const reason = thrown;
          throw kept.length === 0 ? reason : Object.assign(new AggregateError([...kept, reason], `${reason.message}, after ${kept.length} earlier failure${kept.length === 1 ? '' : 's'} of this trigger`), { cause: reason });
        } finally {
          if (read !== undefined) setAsides.done(read);
        }
      });
    },

    /**
     * Records a claim's pull event, then hands the claim to L2 with L2's answer for it, unread, and
     * L2 moves the card as its column and that answer ask (the architect's ruling 2, AQ3, on #467). The event follows the claim and comes before
     * the move, as `ARCHITECTURE.md`, "Failure model", orders a start. A pull event the sink
     * refuses is the halt: the start is not made, the claim is released, nothing is recorded for
     * it, since no pull holds a slot in the record, and the failure names the card not started and
     * the sink's error. A trial's pull event carries `trial`, and a refused one ends the trial.
     */
    start: async ({ card, kind, next, queueDepth, inFlight, trial }) => {
      try {
        record('pull', { kind, queueDepth, inFlight, ...(trial && { trial }) }, card.number);
      } catch (refusal) {
        admitting().endTrial(card.number);
        claims.delete(card.number);
        slots.delete(card.number);
        throw refused(`card #${card.number} was not started, because the event sink refused to record its pull`, refusal);
      }
      // L2's claim move answers the column it left the card in, which the run's memory takes.
      return ['dispatch', 'judge', 'continue'].includes(next.action) ? l2.claimed(card, next) : undefined;
    },

    /**
     * Releases `card`'s slot, which ends its claim, and records the release. A claim already
     * released, as a refused pull event releases one, holds no slot in the record, so nothing is
     * recorded for it. A release event the sink refuses is reported naming the card. A trial the
     * card held ends with no answer.
     */
    release: (card) => {
      admitting().endTrial(card.number);
      if (!claims.delete(card.number)) return;
      if (!slots.delete(card.number)) return;
      try {
        record('slot.release', {}, card.number);
      } catch (refusal) {
        throw refused(`card #${card.number}'s slot was released, and the event sink refused to record it`, refusal);
      }
    },
  };
}

/** The actions whose claim v0's `work` ends by setting the card aside: L2's escalation, stop, set-aside, refusal and ignore. */
const ASIDE = Object.freeze(['escalate', 'stop', 'set-aside', 'refuse', 'ignore']);

/**
 * What the maker's settle, and the escalation after it, return as a dispatching claim's outcome where
 * v0 sets the card aside: the settle's set-aside, the escalation written to the owner, or the settle
 * of the role it was routed to, which moved the card or kept it where it stands. v0 remembers the
 * escalation before routing it, so the card stays aside whatever the role's settle did.
 */
const SETTLED_ASIDE = Object.freeze(['moved', 'kept', 'set-aside']);

/**
 * Whether the engine sets a card aside once its claim's `card-<n>` run returned `result`, as v0's
 * inline path sets aside the same outcome. A merge claim's result, which holds no action, is set
 * aside: on this path every merge is. Of the card workflow's other results, a removal is
 * weighed by the action following it; L2's escalation, stop, set-aside, refusal or ignore is set
 * aside, as `work` and `remember` set it aside; and the maker's settle of a dispatch or a continue
 * carries an outcome, which sets it aside where the settle set it aside or an escalation was written,
 * and always for a continue, as `work` sets aside a continue whose settle answered no facts. A panel's
 * decision carries no outcome, and only an escalation in it, or its end naming a withheld judge,
 * sets the card aside, as `judges` remembers; a panel that ended with every judge it dispatched
 * settled is not, so the next pull merges or continues the work. Nor is an `ignore` coded
 * `judges-owed`, `decide`'s answer where every judge L2 owed was started already, so a judge owed at
 * a head pushed since is claimed. A hold, a move and a return are not set aside. `claimed` is L2's answer the claim took at the pull: a continuation it took whose maker's
 * settle the result carries is set aside, whatever L2 answered later in the run, as `work` keeps the
 * continue it claimed (`ARCHITECTURE.md`, "Failure model", "a continuing attempt that did not settle").
 */
function setAsideBy(result, claimed) {
  if (result?.action === undefined) return true;
  const action = result.action === 'remove' ? result.following : result.action;
  if (action === 'ignore' && result.code === 'panel-ended') return result.withheld?.length > 0;
  // A panel `decide` filtered to none, every judge L2 owed started already, is no set-aside: the next pull asks L2 again.
  if (action === 'ignore' && result.code === 'judges-owed') return false;
  if (ASIDE.includes(action)) return true;
  if (!['dispatch', 'continue'].includes(action) || result.outcome === undefined) return false;
  const began = claimed?.action === 'remove' ? claimed.following?.action : claimed?.action;
  return action === 'continue' || began === 'continue' || SETTLED_ASIDE.includes(result.outcome);
}

/** Refuses a claim limit that is given and is not a positive whole number, naming it. */
function refuseLimit(limit) {
  if (limit !== undefined && !(Number.isInteger(limit) && limit > 0)) {
    const shown = typeof limit === 'string' ? `'${limit}'` : String(limit);
    throw new Error(`the claim limit must be a positive whole number, and ${shown} is not one`);
  }
}

/**
 * Releases `claim`'s slot through `release` once `failure`, or nothing, ended its work, and
 * answers what its caller reports: `failure` as it is, the release's own refusal where there
 * was no failure, or the two in one AggregateError, since neither may hide the other.
 */
function released(release, claim, failure) {
  try {
    release(claim.card);
    return failure;
  } catch (refusal) {
    return failure === null ? refusal : new AggregateError([failure, refusal], `card #${claim.card.number} failed, and its release went unrecorded`);
  }
}

/**
 * An instant as the sink writes one: ISO 8601 in UTC, exactly as `toISOString` spells it, the
 * six-digit years past 9999 included ("The envelope").
 */
const instant = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const named = (value) => typeof value === 'string' && value !== '';
const whole = (least) => (value) => Number.isSafeInteger(value) && value >= least;
/** Whether the arming `event` holds a schedule whose `key` the config's validator admits, as L3 records it from that config. */
const admits = (key) => (value, event) => !schedule(event, 0).refusals.some((refusal) => refusal.key === key);

/**
 * The fields each kind of clock event the start reads must hold, each with its check, given the
 * field and the event: exactly what L3 records from any config the validator admits. A trigger's
 * name is any key of the config, the empty string included; an arming's schedule is one `schedule`
 * admits; a firing's start, whose `after` only a card's carries, and an outcome name an occurrence
 * ("How a clock trigger fires").
 */
const CLOCK_EVENTS = {
  'trigger.armed': { name: (value) => typeof value === 'string', interval: admits('interval'), anchor: admits('anchor') },
  clock: { name: (value) => typeof value === 'string', occurrence: instant, after: (value) => value === undefined || whole(0)(value) },
  'trigger.outcome': { name: (value) => typeof value === 'string', occurrence: instant, outcome: (value) => ['job', 'failed', 'abandoned', 'card'].includes(value) },
};

/**
 * Why `event`, read from the record, is not one event as this start reads it, or undefined where
 * it is one. Every event holds the envelope: an instant as `ts`, a `run`, a layer and an `event`,
 * and a `trigger` names its trigger. A clock event is L3's, and holds its kind's fields, a card
 * outcome naming its issue. This is the one place the start decides what a recorded event is.
 */
function unlikeEvent(event) {
  if (event.event === 'trigger' && !named(event.trigger)) return 'it is a trigger naming no trigger';
  const kind = event.event === 'trigger' ? (event.trigger === 'clock' ? 'clock' : undefined)
    : (event.event === 'trigger.armed' || event.event === 'trigger.outcome' ? event.event : undefined);
  if (kind === undefined) return undefined;
  const fields = CLOCK_EVENTS[kind];
  if (event.layer !== 'L3') return `it is a clock event, which only L3 records, from ${event.layer}`;
  for (const [field, holds] of Object.entries(fields)) if (!holds(event[field], event)) return `its \`${field}\` is ${JSON.stringify(event[field]) ?? 'missing'}`;
  if (event.outcome === 'card' && !whole(1)(event.issue)) return 'it is a card outcome naming no issue';
  return undefined;
}

/**
 * What the event record holds of each clock trigger, by name ("How a clock trigger fires"), read
 * through `readRecord`, the verb's read of it: the instant of its newest arming, its event's `ts`,
 * with that arming's `interval` and `anchor`; as `fired`, its last firing's occurrence, the newest by
 * occurrence of any outcome or firing found pending; and that pending start as `pending`, keeping
 * a card's `after` and whether an arming followed it. A record
 * holding a line that is not one event throws, naming the stream `readRecord.stream`, the line and why.
 */
function triggerRecord(readRecord) {
  const events = readRecord();
  const held = new Map();
  const of = (name) => held.get(name) ?? held.set(name, { fired: -Infinity, starts: new Map() }).get(name);
  for (const [index, event] of events.entries()) {
    const why = unlikeEvent(event);
    if (why !== undefined) throw new Error(`${readRecord.stream ?? 'the event record'} line ${index + 1} is not a recorded event`, { cause: new Error(why) });
    if (event.event === 'trigger.armed') {
      for (const firing of of(event.name).starts.values()) firing.rearmed = true;
      Object.assign(of(event.name), { armed: Date.parse(event.ts), interval: event.interval, anchor: event.anchor });
    }
    if (event.event === 'trigger' && event.trigger === 'clock') of(event.name).starts.set(event.occurrence,
      { occurrence: event.occurrence, ...(event.after === undefined ? {} : { after: event.after }) });
    if (event.event !== 'trigger.outcome') continue;
    const trigger = of(event.name);
    trigger.fired = Math.max(trigger.fired, Date.parse(event.occurrence));
    trigger.starts.delete(event.occurrence);
  }
  for (const trigger of held.values()) {
    for (const [occurrence, firing] of trigger.starts) {
      trigger.pending = firing;
      trigger.fired = Math.max(trigger.fired, Date.parse(occurrence));
    }
  }
  return held;
}

/** Whether the latest read of a card's labels to end, by when it began, failed, by `latest` as `scratchEnded` keeps it. */
export const labelsUnread = ({ failed = 0, read = 0 } = {}) => failed > read;

/**
 * Has L1 remove the scratch directory at `path` of dispatch `dispatch`, of role `role` for card
 * `card`, once the dispatch has settled and before anything acts on its outcome, and answers what L1
 * retained and what went unrecorded, as `removeScratch` does, or nothing where no directory was made
 * (`ARCHITECTURE.md`, "A dispatch's scratch directory"). L2 reads the card's labels again first.
 * `latest` holds what the latest such read under the claim showed, which stands where this one
 * fails; before any, it is the pull's, which showed no escalation label. A failed read is recorded.
 */
export async function scratchEnded({ path, card, role, dispatch, latest, l2, removeScratch, sink }) {
  if (path === undefined) return undefined;
  const unrecorded = [];
  const read = latest.begun = (latest.begun ?? 0) + 1;
  let escalated;
  try {
    escalated = await l2.carriesEscalation(card, dispatch);
    // Judges of one panel read at once, and an earlier read answered later is not the latest.
    if (read > (latest.read ?? 0)) Object.assign(latest, { read, escalated });
  } catch (failure) {
    escalated = latest.escalated ?? false;
    latest.failed = Math.max(read, latest.failed ?? 0);
    try {
      sink.emitter({ layer: 'L3', card, dispatch }).emit('labels.unread', { reason: failure.message });
    } catch (cause) {
      unrecorded.push({ event: 'labels.unread', card, role, reason: cause.message });
    }
  }
  return removeScratch({ path, card, role, dispatch, escalated, unrecorded });
}

/**
 * L3's dispatching entry point, over the board `config` names.
 *
 * `board` is L0's handle on it, the forge adapter's read side: `readColumns()` answers the
 * declared columns by key, and `readPriority()` answers the cards with their priority and the
 * declared order, which is what L0 hands L3 for the pull order. `readIssueState(number)` answers
 * one issue's state, which L3 reads for each issue a hold's closer names, as `follow` says.
 * `readItems()` answers the cards, which the repo lane reads again as it reaches a merge, as `lane` says. `facts` is L2's facts call, which
 * L3 awaits over the cards it read, between its board read and its claims, and which answers the
 * next action L3 asks once for each card at the pull, as `take` says. `decide` is L2's next action
 * for a card, which L3 asks within each attempt as `decide(card, outcomes, options)`: with the
 * attempt's outcomes after each step, with none once a later attempt's workspace is made, and
 * with L1's failure as `workspace` where it could not be made. After each maker dispatch,
 * L3 hands its outcome back unread as `maker`; `attempt` numbers each attempt from 1. L2 alone
 * names the steps L3 dispatches, and whether the
 * card is attempted again (the architect's ruling 6, Q-A and Q-D, and ruling 1, A1, on #423). After
 * the maker's settle, L3 asks it again with the facts the settle answered as `forge`, and, while
 * the judges it names are made and run, with `directories` and `judged`, as `attempt` and `judged`
 * say. `l2` is L2's column changes, whose `claimed` takes each claim and whose `settled` takes the
 * maker's outcome and, for a maker that exited 0, L1's workspace tip, and for a continuing one the
 * head and rulings L2 handed that maker, unread, and the read measure, or for a fresh one the
 * workspace's path. It answers what it read of the forge, which L3 reads nothing of. The
 * maker is always the role L2's maker answer names, dispatched through L1, as `dispatchRole` says
 * (the architect's ruling 1, Q1, on #467). `environment` is the environment L3 hands
 * every dispatch it makes, each step's, the maker's and each judge's (ruling 2, AQ1). `ps` and
 * `readTimeout` stand in for L0's own process-table reader and read bound, and L3 hands both to L1
 * unread for every dispatch it makes, where neither is given L0 using its own
 * (ruling 3, AQ7). `workspace(card)` is L1's
 * workspace handle, injected, and
 * answers the attempt's workspace as `{ path, branch }`, with the card's scratch base as `scratch`
 * and the repository it made from as `repository` (ruling 5, P4; the architect's rulings 19 and
 * 21 on #467). `workspaceTip` is L1's read of the branch's tip in that workspace after a maker
 * exits 0. `clock` supplies the time and pause for a repeated forge read.
 * `escalationDirectory(card, role, head)` makes an escalation role's detached directory before
 * dispatch, and its retry makes both directories fresh under the same routing comment.
 * `judgeDirectory(card, role, head)` is L1's make of a judge's directory, injected, as
 * `judged` says (the architect's ruling 4's addendum on #467). `removeDirectories(card)` is L1's
 * shared guarded directory removal, injected. `state` is the state directory L1 records each dispatch's process
 * group in, which L3 hands L1's `dispatch` unread (ruling 10).
 * `kill()` is L1's kill of recorded process groups, injected, and the first call on the handle
 * awaits it before L3 records or reads anything, as `claiming` says. A handle is refused when it
 * is built where `kill` or the facts call is not a function, checked in that order, and then, each
 * after those, where the workspace handle, `judgeDirectory` or `removeDirectories` is not a
 * function, `state` not a non-empty string, `environment` not an object, or `run` not a non-empty
 * string. `run` is the invocation's run id, which `recording` drew, and L3 builds its one admission
 * handle over `state` with it and the clock's `now`, so a hold's closer names the run that linked it.
 * `readRecord` is the verb's read of the event record, handed down as the sink is: it answers the
 * record's events in order, and its `stream` names the stream. A start under `run` reads it once;
 * a loop handed none reads the record as holding no event.
 * `claims`, where supplied, is the claims dependency each claim goes through: `describe(card)`
 * answers the run of `card-<n>` open, if any, `start(card, target)` starts one, handed a merge
 * claim's pull request and head as `target`, `result(card)` awaits what the latest returns, and
 * `end(card, run)` terminates the open run `describe` answered, for a claim beyond what a start may run.
 * `src/scheduling/claims.mjs` binds it over the Service. Where none is supplied, each claim takes v0's
 * inline path, whether or not the verb holds a Temporal client.
 * `memory`, where supplied, is a no-clock `run`'s memory of the actions it began, `{ actions,
 * deferred, barred }`, which the composer hands the activity factories as well, so a judge a
 * `card-<n>` run starts is left out of later pulls (the architect's ruling on #2083). A `run` uses
 * it in place of its own, and a loop declaring a clock trigger refuses one.
 * `emptyDirectory`, where supplied, is L1's emptying of a directory L2 answered is finished with.
 * `closedCards`, where supplied, is L1's look at closed cards' directories, which each drain makes:
 * `list()` answers the cards with directories, and `remove(card)` removes a closed one's and
 * answers as `unrecorded` what the sink refused of that, where it refused any.
 * `drained`, where supplied, is L5's injected push step. A clock-held run calls it after a drain's
 * event is recorded and its look met no refused event, without waiting, handing it the verb's
 * `handOver` unread.
 * `sink` is L5's, and L3 writes its own events through it under layer `L3`:
 *
 * - `run.start`, with `concurrency`, the run's N, as a run starts.
 * - `trigger`, with `trigger` naming which fired: `pull` each time the pull trigger fires, before
 *   it reads the board, and `drain` when a pull finds nothing in flight and nothing to pull, once
 *   per idle period.
 * - `pull`, under the card, with its `kind`, `queueDepth`, the pullable cards the pull left
 *   unclaimed, and `inFlight`, the slots held, a merge claim holding none. It follows the card's
 *   claim and comes before L2 moves the card or the lane merges it, as `ARCHITECTURE.md`,
 *   "Failure model", orders a start.
 * - `slot.release`, under the card, as its slot is released, however its work ended. A merge claim
 *   holds no slot, and records none.
 * - `merge.start` and `merge.end`, under the card, around its merge in the repo lane, as `lane` says.
 * - `dispatch`, under its own dispatch id and the card, before anything acts on what it starts, in
 *   one of three kinds:
 *   - a step's, with the `step`'s name and either the `attempt` number, for a step in an attempt's
 *     workspace, or the judge's `role`, for a step in a judge's `head`, before L1 acts on the step
 *     (ruling 1, A8);
 *   - the maker's, with its `role`, its `tier` and the `attempt` number, and no `step`, before the
 *     provider adapter or L1 acts on it (ruling 1, Q10, and ruling 5, on #467);
 *   - a judge's, with its `role` and its `tier`, and neither a `step` nor an `attempt`, before the
 *     provider adapter or L1 acts on it.
 *
 *   One the sink refuses starts nothing, and the failure names the card and the step or the role.
 *
 * A claim and its slot are held in memory from the moment L3 pulls a card until its work settles.
 * A card L2 answers `merge` takes a claim and no slot, and is handed to the repo lane, which merges
 * one card at a time in the order L3 pulled them (`R-SCHED-15`), as `lane` says. Its claim is
 * released once its merge ends, and the card is set aside.
 * One run also sets aside stopped cards, though not at a first stop for a line of work moved or
 * deleted, and cards whose judges L2 withheld, leaving each out of its later pulls until its skip
 * ends, as `setAside` says; a later invocation starts empty. A held
 * card needs no memory, because its hold closes admission ("Failure model"): L3 follows L2's `hold`
 * at every point it asks L2 within a claim, as `attempt` and `judged` say, and links one closer for
 * the card through that handle on its first `hold` answer, as `holding` says. Where a hold's close
 * rejects, no pull of this loop claims a card after it, and claims already held finish.
 */
export function loop({ config, board, decide, facts, l2, sink, kill, workspace, workspaceTip, workspaceLeft, judgeDirectory, escalationDirectory, removeDirectories, removeScratch = async () => {}, emptyDirectory = async () => {}, closedCards = { list: () => [] }, state, readRecord = () => [], environment, run, host, readTimeout, clock, drained, claims: runs, memory: invocationMemory, counting }) {
  if (invocationMemory !== undefined && Object.keys(config.clock?.triggers ?? {}).length > 0) {
    throw new Error('L3 was handed a no-clock memory, and the config declares a clock trigger, so a clock-held run would leave judges out by a memory none of its runs keeps: the memory is refused');
  }
  let admissionRecord;
  let stoppedSigns = [];
  let signStop;
  const observeSigns = (signs = []) => { stoppedSigns = [...new Map([...stoppedSigns, ...signs].map((sign) => [JSON.stringify(sign), sign])).values()]; };
  const stopped = () => {
    if (signStop !== undefined) return signStop;
    signStop = signFailure(stoppedSigns);
    try { sink.emitter({ layer: 'L3' }).emit('sign.stopped', { signs: stoppedSigns }); }
    catch (cause) { signStop.message += `; the sink refused sign.stopped: ${cause.message}`; }
    return signStop;
  };
  // L3 hands L2's facts call the event record, which L2 reads a Review card's events from at the
  // pull, as L3 hands it at a judge's settle. A facts call that is not a function is refused as handed.
  const asked = facts;
  if (typeof asked === 'function') facts = Object.assign((cards, options) => asked(cards, { record: readRecord, ...options }), { answersTo: asked.answersTo });
  const reap = typeof kill !== 'function' ? kill : async () => {
    try { await kill(); } catch (failure) {
      if (failure.signs === undefined) throw failure;
      observeSigns(failure.signs);
      throw stopped();
    }
  };
  // The claim boundary (the architect's ruling on #1602, point 3): the claims dependency handed, or,
  // until #2056 removes it, v0's inline per-card path. Only whether a dependency was handed decides.
  const boundary = runs === undefined
    ? { open: undefined, carryClaim: (claim, freed, setAsides) => (claim.next.action === 'merge' ? merged(claim, setAsides) : work(claim, freed, setAsides)) }
    : { open: (card) => runs.describe(card), end: (card, found) => runs.end(card, found), carryClaim: (claim, freed, setAsides) => carried(claim, freed, setAsides) };
  const { concurrency, claims, inTurn, killed, record, refused, partly, take, start, release } = claiming({ config, board, facts, l2, sink, kill: reap, open: boundary.open, end: boundary.end, counting, hasSigns: () => stoppedSigns.length > 0, readAdmission: () => admissionRecord.read(), admitting: () => admissionRecord, now: () => now(), follow: () => follow(), halted: () => { observeSigns(signsStanding(state, { host, readTimeout })); return unsaved !== undefined || stoppedSigns.length > 0; } });
  // The one outage boundary (`R-SCHED-132`), tried at the run's interval (`R-SCHED-137`), where the
  // claims dependency says how to try the Service. Each end of it is recorded, and handed to the run.
  let told = () => {};
  const unnoted = [];
  const noted = (event) => {
    try {
      record(event, { address: runs.address });
    } catch (refusal) {
      unnoted.push(refused(`the event sink refused to record ${event}`, refusal));
    }
    told({ outage: { event, address: runs.address } });
  };
  const dependency = runs;
  const outage = dependency?.reach === undefined ? undefined : serviceOutage({ reach: dependency.reach, interval: config.clock?.poll ?? RUN_INTERVAL, clock, lost: () => noted('service.unreachable'), found: () => noted('service.reached') });
  // Whether the latest pull found the Service unreachable, so a pull is owed once it answers.
  let missing = false;

  /** Reads the signs under `R-STATE-57` as they stand. */
  const readSigns = () => observeSigns(signsStanding(state, { host, readTimeout }));

  /** Whether a claim held through an outage is given up: a sign stands and no dispatch this process started still runs (`R-STATE-59`). */
  const abandoning = () => {
    readSigns();
    return stoppedSigns.length > 0 && (dependency.running?.() ?? 0) === 0;
  };

  /**
   * What `act`, a call about a claim already held, answers, asked again once the Service answers
   * where it never did, so an outage closes no claim. Where `abandoning` says so meanwhile, it
   * rejects with the call's failure, marked `abandoned`.
   */
  const answeredThrough = async (act) => {
    for (;;) {
      try {
        return await act();
      } catch (failure) {
        if (!failure.unreached) throw failure;
        if (!(await outage.back(abandoning))) throw Object.assign(failure, { abandoned: true });
      }
    }
  };
  /** What `act`, a call of the dependency's, answers, the boundary opened where it never reached the Service. */
  const tried = async (act) => { try { return await act(); } catch (failure) { if (failure.unreached) outage.failed(); throw failure; } };
  if (outage !== undefined) runs = { ...dependency, describe: (card) => tried(() => dependency.describe(card)), start: (card, target) => tried(() => dependency.start(card, target)), end: (card, found) => tried(() => dependency.end(card, found)), result: (card) => answeredThrough(() => tried(() => dependency.result(card))) };

  /** Why `once`, whose one pull reached no Service or claimed no card through an outage, exits non-zero. */
  const unclaimed = () => new Error(`the Temporal Service at ${runs.address} cannot be reached, so no card was claimed`);

  /** What a pull that reached no board answers, for a sign the start's read shows and for the run's owed pull. */
  const missedPull = (failures, notices) => {
    readSigns();
    return { claims: [], failures: [...failures, ...unnoted.splice(0)], notices, skipped: true, unreached: true };
  };

  /**
   * `take`, once a try reaches the Service: a pull reads no board while it does not (`R-SCHED-132`).
   * A pull one of whose calls never reached the Service claims nothing, and the next try is owed.
   */
  const pullThrough = async (limit, setAsides, poll, memory, due) => {
    if (outage === undefined || due?.() === false) return take(limit, setAsides, poll, memory, due);
    if (!(await outage.probe())) return missedPull([], []);
    try {
      const pulled = await take(limit, setAsides, poll, memory, due);
      return { ...pulled, failures: [...pulled.failures, ...unnoted.splice(0)] };
    } catch (thrown) {
      if (!(thrown.unreached ?? thrown.cause?.unreached)) throw thrown;
      return missedPull(thrown.cause === undefined ? [] : thrown.errors.slice(0, -1), []);
    }
  };
  // The column each merge's end left its card in, by card, which `merged` takes for the run's memory.
  const mergeEnds = new Map();
  const endedAt = (card, column) => {
    if (typeof column === 'string') mergeEnds.set(card.number, column);
    return column;
  };
  const laneL2 = Object.create(l2, { mergeEnded: { value: async (card, ...rest) => {
    try {
      return endedAt(card, await l2.mergeEnded(card, ...rest));
    } catch (failure) {
      endedAt(card, failure?.column);
      throw failure;
    }
  } } });
  const { merge } = lane({ board, facts, l2: laneL2, record, refused, removeDirectories, clock });
  const now = clock?.now ?? Date.now;
  const pause = clock?.pause ?? ((delay) => new Promise((resolve) => { whenElapsed(delay, resolve, { hold: true }); }));
  if (typeof workspace !== 'function') throw new Error(`L3 was handed no workspace handle of L1's, so it cannot make an attempt's workspace: the workspace handle is ${typeof workspace}`);
  if (typeof judgeDirectory !== 'function') throw new Error(`L3 was handed no judgeDirectory of L1's, so it cannot make a judge's directory: judgeDirectory is ${typeof judgeDirectory}`);
  if (typeof removeDirectories !== 'function') throw new Error(`L3 was handed no removeDirectories handle of L1's, so it cannot remove a merged card's directories: removeDirectories is ${typeof removeDirectories}`);
  if (typeof state !== 'string' || state === '') throw new Error(`L3 was handed no state directory for L1's record of process groups, so it cannot dispatch: the state directory is ${JSON.stringify(state)}`);
  if (environment === null || typeof environment !== 'object') throw new Error(`L3 was handed no environment for the dispatches it makes, so it cannot dispatch: the environment is ${environment === null ? 'null' : typeof environment}`);
  if (typeof run !== 'string' || run === '') throw new Error(`L3 was handed no run id, so it cannot record a hold's closer: the run id is ${JSON.stringify(run) ?? 'undefined'}`);
  admissionRecord = admission({ directory: state, run, now, sink });

  /**
   * Whether the drain trigger has fired in this idle period. Drain fires once per idle period, by
   * the owner's U21 ruling, and several pulls can find the board empty in one. A claim ends an
   * idle period, and so does a run's start, since drain fires at a start that finds nothing.
   */
  let idle = false;

  /** How many drain triggers this loop has fired, so a kept-up `run` knows a drain fell in a pull. */
  let drains = 0;

  // Reached objects keep their producer fields; claim order lives beside them for a no-clock run.
  const reachedOrder = new WeakMap();

  // Owned start refusals, L2 recording halts and L1 provenance defer an unstarted identity.
  const refusedStarts = new WeakSet();
  const refusedAnswers = new WeakSet();
  const answerFrom = (answer, ...args) => {
    try { return answer(...args); }
    catch (failure) {
      if (failure?.halt === true) refusedAnswers.add(failure);
      throw failure;
    }
  };
  const refusedStart = (message, cause) => {
    const failure = Object.assign(refused(message, cause), { halt: true });
    refusedStarts.add(failure);
    return failure;
  };
  const recordingRefusal = (failure) => failure != null && (refusedStarts.has(failure) || refusedAnswers.has(failure)
    || failure.code === EVENT_REFUSED || failure.startCause?.kind === 'event-unrecorded'
    || recordingRefusal(failure.cause));
  const defer = (scope, card, identity) => scope?.memory.deferred.add(`${card.number}:${identity}`);


  /**
   * Dispatches `step`, as L2's next action names it, for `card`, in the directory at `path`, and
   * settles on its outcome as `Promise.allSettled` records it. L3 allocates the dispatch's id and
   * appends its start, under the id and the card, naming the step and `fields`, the attempt
   * numbered `attempt` for a step in an attempt's workspace, or the judge `role` for one in a
   * judge's `head`, before L1 acts (`ARCHITECTURE.md`, "Failure model" and "Telemetry"). A start
   * the sink refuses starts nothing, and rejects naming the card and the step. The outcome carries
   * the id as `dispatch`, from which L2 composes a hold's dispatch ids.
   */
  const dispatchStep = async (card, step, path, fields) => {
    if (stoppedSigns.length > 0) throw signFailure(stoppedSigns);
    const id = `d-${randomUUID()}`;
    try {
      sink.emitter({ layer: 'L3', card: card.number, dispatch: id }).emit('dispatch', { step: step.name, ...fields });
    } catch (refusal) {
      throw refusedStart(`card #${card.number}'s step \`${step.name}\` was not started, because the event sink refused to record its start`, refusal);
    }
    const [outcome] = await Promise.allSettled([dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...stepDispatch(step, path, environment) })]);
    observeSigns(outcome.value?.signs ?? outcome.reason?.signs);
    if (outcome.reason?.code === SIGN_STOPPED) throw signFailure(stoppedSigns);
    return { ...outcome, dispatch: id };
  };

  /**
   * Dispatches the role L2's role answer `answer` names, for `card`, with `cwd` as its working
   * directory, `directory` as the dispatch's directory, `reach` the directories it may reach, and
   * the card's scratch base `scratch` and the `repository` L1 made from, each as L1's make answered
   * it, and settles on its outcome as `Promise.allSettled` records it. L3 allocates the dispatch's
   * id and appends its start, under the id and the card, naming the role, its tier and `fields`,
   * the attempt number for a maker, then awaits `roleDispatch` and L1's `dispatch` as one settled
   * unit, so anything the provider adapter runs runs after that start (the architect's ruling 5 on
   * #467). `roleDispatch` is handed the answer unread, the directories, the scratch base and the
   * repository unread (the architect's rulings 19 and 21, and ruling 3, P8), and `environment`. A
   * start the sink refuses starts nothing, and rejects naming the card and the role. `stamp`, handed
   * the answer and the id, answers the answer `roleDispatch` is handed, so that L2's `dispatched`
   * writes a judge's id into its instruction (the architect's r2 ruling 6 on #642). The outcome
   * carries the id as `dispatch`, as `dispatchStep`'s does. Before anything acts on it, L1 removes
   * the dispatch's scratch directory, as `scratchEnded` says, where the loop was handed `removeScratch`.
   * Before it settles, L3 then has L2 answer for a usage limit and closes admission on its `hold`, as
   * `limited` says. No failed read of the labels and no failed removal keeps the limit from L2.
   */
  const dispatchRole = async (card, answer, { cwd, directory, reach, scratch, repository, maker, judge }, fields, stamp = (given) => given, id = `d-${randomUUID()}`) => {
    if (stoppedSigns.length > 0) throw signFailure(stoppedSigns);
    try {
      sink.emitter({ layer: 'L3', card: card.number, dispatch: id }).emit('dispatch', { role: answer.role, tier: answer.tier, ...fields });
    } catch (refusal) {
      throw refusedStart(`card #${card.number}'s role \`${answer.role}\` was not started, because the event sink refused to record its start`, refusal);
    }
    let made;
    const began = now();
    const run = async () => {
      const handed = await roleDispatch({ host, state, answer: stamp(answer, id), cwd, directory, scratch, repository, reach, maker, judge, env: environment, sink, id, card: card.number });
      made = handed.scratch;
      return dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...handed });
    };
    const [outcome] = await Promise.allSettled([run()]);
    if (!latestReads.has(card.number)) latestReads.set(card.number, {});
    await scratchEnded({ path: made ?? outcome.reason?.scratch, card: card.number, role: answer.role, dispatch: id, latest: latestReads.get(card.number), l2, removeScratch, sink });
    observeSigns(outcome.value?.signs ?? outcome.reason?.signs);
    if (outcome.reason?.code === SIGN_STOPPED) throw signFailure(stoppedSigns);
    const result = outcome.status === 'fulfilled' ? outcome.value : outcome.reason?.result;
    if (result !== undefined) keepOutput({ directory: state, id, card: card.number, sink, result });
    const ended = { ...outcome, dispatch: id };
    await limited(card, answer.role, { ...ended, started: began });
    return ended;
  };

  /**
   * Has L1 empty the directory of `card` that L2 answered is finished with, judge `finished.role`'s
   * or, with none, the workspace, by the latest read of the card's labels under the claim (`R-WORK-80`;
   * `ARCHITECTURE.md`, "A directory Rigger has finished with"). What L1 answers decides nothing here.
   */
  const emptied = (card, finished) => emptyDirectory({ card: card.number, escalated: latestReads.get(card.number)?.escalated, unread: labelsUnread(latestReads.get(card.number)), ...finished });

  /** The facts call each claimed card was decided by at its pull, by card. */
  const asking = new Map();

  /** What the latest read of each claimed card's labels showed, by card, as `scratchEnded` keeps it. */
  const latestReads = new Map();

  /**
   * `card` with what L2's facts call read of the owner's answers to it at its pull, which L3 hands
   * L2 unread within the card's attempts and after its maker, as the facts call's `answering` says.
   */
  const answering = (card) => asking.get(card.number)?.answering?.(card) ?? card;

  /**
   * Each claimed card's close for its first `hold` answer of each cause under its claim, a usage
   * limit's or two failures', by `heldAs`, until the claim is released: a limit's reset removes only
   * its own closer, so a hold after two failures never answers by it (`R-FAIL-8`, `R-SCHED-176`).
   */
  const holds = new Map();

  /**
   * The failure of a hold's close, once one has rejected: from then on no pull of this loop claims
   * a card ("Failure model", "Where a hold's closer could not be saved").
   */
  let unsaved;
  /** Closes admission for a hold through the one handle, keeping a close whose closer was not saved, or not known to be, as `unsaved`, whoever asked. */
  const heldClose = (closer) => admissionRecord.close(closer).catch((thrown) => {
    if (!admissions(thrown) || thrown.closed === undefined) unsaved ??= thrown;
    throw thrown;
  });

  /**
   * Closes admission for L2's `hold` answer `answer`, linking the hold's closer through this loop's
   * one admission handle, and answers `{ id, closer }`, or `{ failure }` where the closer was not saved,
   * or admission cannot tell whether it was, keeping that failure as `unsaved`. A closer saved whose
   * `admission.close` event the sink refused is answered as any other, that refusal beside it under
   * `unrecorded`. Its reason names the card, and each of L2's two failures as `JSON.stringify`
   * writes it, or, for a dispatch stopped at a usage limit, what `limitReason` says. A card's
   * later `hold` of the same cause under one claim answers the earlier close while that one `stands`.
   */
  const holding = async (answer) => {
    const key = heldAs(answer.card, answer.limit);
    await stands(key);
    if (!holds.has(key)) holds.set(key, closing(answer));
    return holds.get(key);
  };

  /**
   * Whether an earlier hold under its claim, as `heldAs` names it by `key`, still answers for it: its closer is
   * listed, or its close failed, or admission cannot be read. In the last two admission may be open,
   * and a later usage limit under the claim is then missed. A hold whose closer a read finds gone is
   * forgotten, and the card's next one closes admission again.
   */
  const stands = async (key) => {
    for (let hold = holds.get(key); hold !== undefined; hold = holds.get(key)) {
      const { id, failure } = await hold;
      if (failure !== undefined) return true;
      try {
        const { closers = [], unreadable } = admissionRecord.read();
        if (unreadable !== undefined || closers.some((each) => each.id === id)) return true;
      } catch {
        return true;
      }
      if (holds.get(key) === hold) holds.delete(key);
    }
    return false;
  };

  /**
   * Links the closer for `holding`'s first `hold` answer of a card, then, under the card's claim,
   * awaits L2's notice call for it, as `notify` says. A notice that failed is carried on the closer
   * as `notice`, naming the step and its cause. A closer the notice did not find, as
   * where `resume` removed it, is not answered, so nothing reports it as closing admission; where
   * admission could not be read, `unrecorded` says so.
   */
  const closing = async (answer) => {
    const { card, role, firstFailure, failure, limit } = answer;
    const whose = role === undefined ? `card #${card}` : `card #${card}'s judge \`${role}\``;
    const reason = limit !== undefined ? limitReason(answer) : `${whose} was held after two failures the same way: ${JSON.stringify(firstFailure)}, then ${JSON.stringify(failure)}`;
    let closer;
    const refused = [];
    try {
      closer = await heldClose({ kind: 'hold', reason, limit, card });
    } catch (thrown) {
      if (!admissions(thrown) || thrown.closed === undefined) return { failure: thrown };
      closer = thrown.closed;
      refused.push(thrown);
    }
    // A trial's refusal with a reset time follows the status issues first, so a close of the owner's
    // has lifted the holds it followed before the notice says when a trial card comes (`R-SCHED-177`).
    const followed = closer.limit?.trial === true && closer.limit.resetsAt !== undefined ? await follow() : {};
    const notice = await notify(closer.id, limit === undefined ? { card, firstFailure, failure } : answer);
    const { id } = closer;
    if (notice?.unseen) closer = undefined;
    return { id, closer: notice?.failed === undefined ? closer : { ...closer, notice: notice.failed }, unrecorded: [...refused, ...(followed.unrecorded ?? []), ...(notice?.unrecorded ?? [])] };
  };

  /** What failed of each claimed card's hold at a usage limit, by card, which `work` reports once the claim's work ends. */
  const limitFailures = new Map();

  /**
   * Hands L2 `outcome`, how the dispatch of `role` for `card` settled, unread, before L2 reads the
   * forge for it, and closes admission where L2 answers `hold`, its provider having stopped it at a
   * usage limit ("Failure model", "A provider's usage limit"). The settle goes on whatever became of
   * that hold, so a closer not saved, a notice that failed and a step whose record the sink refused
   * are kept for the card's own report. A card whose earlier
   * hold `stands` links no second closer. Where L2 answers instead that the dispatch met no limit,
   * L3 removes its provider's closers and reopens admission, as `reopened` says (`R-SCHED-178`).
   */
  const limited = async (card, role, outcome) => {
    const answer = usageLimitAnswer(card, role, outcome);
    const met = answer === undefined ? limitCleared(outcome) : undefined;
    if (met !== undefined) {
      const reopening = await reopened(() => admissionRecord.unlimited({ ...met, started: outcome.started, card: card.number }));
      const failures = [...reopening.notices.map(noticeFailure), ...reopening.unrecorded];
      if (failures.length > 0) limitFailures.set(card.number, [...(limitFailures.get(card.number) ?? []), ...failures]);
    }
    if (answer === undefined || await stands(heldAs(card.number, answer.limit))) return;
    const { closer, failure, unrecorded = [] } = await holding(answer);
    const failures = [
      ...(failure === undefined ? [] : [noOutcome(`card #${card.number} was held at a usage limit, and ${unsavedCloser(failure)}`, failure)]),
      ...(closer?.notice === undefined ? [] : [noticeFailure({ id: closer.id, ...closer.notice })]),
      ...unrecorded,
    ];
    if (failures.length > 0) limitFailures.set(card.number, [...(limitFailures.get(card.number) ?? []), ...failures]);
  };

  /**
   * Records `notice.failed` for hold `id`'s notice, whose `step` failed with `cause`, naming `issue`
   * where there is one, and answers the failed notice as `{ id, step, cause }`, its cause also saying
   * where the sink refused that record.
   */
  const failedNotice = (id, issue, step, cause) => {
    try {
      record('notice.failed', { hold: id, ...(issue === undefined ? {} : { issue }), step, cause });
      return { id, step, cause };
    } catch (refusal) {
      return { id, step, cause: `${cause}; and the sink refused its notice.failed event: ${causeOf(refusal)}` };
    }
  };

  /**
   * Has `reset`, an admission handle's removal of limits' closers by reset, remove them (`R-SCHED-176`),
   * and where admission is then open, has L2's notice function close every status issue, saying the
   * limit reset, in the order of the notices. Answers `notices`, each issue left open as a failed
   * notice that is also recorded, and `unrecorded`, each removal's failure.
   */
  const reopened = async (reset) => {
    const notices = [];
    const [removing] = await Promise.allSettled([reset()]);
    const { opened = [], failed: unrecorded = [removing.reason] } = removing.value ?? {};
    if (opened.length === 0 || admissionRecord.read().state !== 'open' || l2.notice?.close === undefined) return { notices, unrecorded };
    const ran = noticing.then(() => l2.notice.close(opened.filter(({ issue }) => issue !== undefined).map(({ issue }) => Number(issue)), { reset: true }));
    noticing = ran.catch(() => {});
    const { left, unrecorded: unwritten = [], unread } = await ran.catch((thrown) => ({ left: [{ why: causeOf(thrown) }] }));
    // A write the forge made whose record the sink refused stands as made, and is reported unrecorded (`R-RECORD-9`).
    for (const { issue, write, why } of unwritten) unrecorded.push(new Error(`the status issue #${issue}'s ${write} was made once its limit reset, and the sink refused its record: ${why}`));
    // A listing of the labelled issues that failed leaves the sweep incomplete, which is reported as a failed step (`R-SCHED-180`).
    for (const { issue, why, step } of closeFailures({ left, unread })) notices.push(failedNotice(opened[0].id, issue, step, why));
    return { notices, unrecorded };
  };

  /** The tail of L3's calls to L2's notice function, which run one at a time ("Failure model"). */
  let noticing = Promise.resolve();

  /**
   * Queues a call to L2's notice function for hold `id`, handed `hold`, L2's `hold` answer, where
   * the call is the hold's own, and answers how it ended: undefined where, as it starts, the closer
   * names an issue; `{ unseen }` where no closer read as the call starts carries the id, or a rename
   * found the closer gone and L3 ended the call; otherwise what L2 answered, a call that threw answering as `failed`.
   */
  const notify = (id, hold, issueState, notice) => {
    noticing = noticing.then(() => noticed(id, hold, issueState, notice)).catch((thrown) => ({ failed: { step: 'notice', cause: causeOf(thrown) } }));
    return noticing;
  };

  /**
   * One notice call for hold `id`, on its closer as L3 lists it as the call starts, handing L2 the
   * issue numbers the other hold closers name. L3 makes each rename L2 answers through `admission.mjs`
   * and hands L2 the outcome unread, as `Promise.allSettled` records it, before L2 writes again.
   * A closer naming an issue is followed only where L3 read that issue's state, `issueState`, as `{
   * issue, state }`. L3 hands L2 `trialAt`, as `admission.mjs` says it, from the closers as the call
   * starts, so none an earlier call removed counts; a closer naming no issue is handed `quiet`,
   * whether `refusedAgain` calls it a silent refusal. It is followed only while the closer still
   * names the issue that state was read for: a call queued behind another that renamed the closer
   * hands L2 nothing, and the next trigger reads
   * the issue it now names. `notice` is L2's notice function the call drives, L3's own where none is
   * handed. L3 hands L2 that state; where L2 answers that the notice closed for that
   * hold, L3 removes its closer through `admission.mjs`, the event naming the issue's close as what
   * reopened admission. A removal whose event the sink refused answers as `unrecorded`, the refusal,
   * as does a hold's own call that could not read admission to find its closer.
   */
  const noticed = async (id, hold, issueState, notice = l2.notice) => {
    const { closers = [], unreadable } = admissionRecord.read();
    const closer = closers.find((each) => each.id === id);
    if (closer === undefined) {
      // Only the directory's own failure, or an entry named for this hold, leaves its closer in doubt.
      const unread = hold !== undefined && unreadable?.some(({ path }) => path === admissionPath(state) || path.startsWith(`${admissionPath(state)}/hold-${id}`));
      return { unseen: true, unrecorded: unread ? [new Error(`whether hold ${id} still closes admission cannot be told, and its notice was not made: ${unreadable.map(({ path, cause }) => `${path} (${cause})`).join(', ')}`)] : [] };
    }
    if (closer.issue !== issueState?.issue) return undefined;
    const others = closers.filter((each) => each.issue !== undefined && each.id !== id).map((each) => Number(each.issue));
    let { name } = closer;
    // Each action L3 makes whose record the sink refused, kept by L3 whatever L2 does next.
    const unrecorded = [];
    try {
      const steps = notice({ closer, others, hold, admission: admissionPath(state), trialAt: trialAt(closer, closers), ...(issueState === undefined ? { quiet: refusedAgain(closer, closers) } : { state: issueState.state }) });
      let { done, value } = await steps.next();
      while (!done) {
        const asked = value;
        const [outcome] = await Promise.allSettled([(async () => admissionRecord.rename(name, asked))()]);
        if (outcome.value?.gone) {
          await steps.return();
          return { unseen: true, unrecorded };
        }
        if (outcome.status === 'fulfilled') ({ name } = outcome.value);
        // A rename made whose record the sink refused: the closer is at its new name, and the refusal is L3's to report.
        else if (admissions(outcome.reason) && outcome.reason.renamed !== undefined) {
          name = outcome.reason.renamed;
          unrecorded.push(outcome.reason);
        }
        ({ done, value } = await steps.next(outcome));
      }
      const answer = noticeAnswer(value);
      if (answer.closed) {
        const [opened] = await Promise.allSettled([admissionRecord.open(name, answer.issue === undefined ? {} : { issue: answer.issue })]);
        if (opened.status === 'rejected') unrecorded.push(opened.reason);
      }
      return { ...answer, unrecorded };
    } catch (thrown) {
      return { failed: { step: 'notice', cause: causeOf(thrown) }, unrecorded };
    }
  };

  /**
   * Issue `number`'s state as `board.readIssueState` answers it, tagged `ok` with the state where the
   * read fulfilled with a state it names, and otherwise not `ok`, with a printable `failure` and what
   * the read rejected with as `thrown`: the tag, never the rejected value, tells the two apart, since
   * a read can reject with anything, undefined among it.
   */
  const stateOf = async (number) => {
    let answer;
    try {
      answer = await board.readIssueState(number);
    } catch (thrown) {
      return { ok: false, failure: causeOf(thrown), thrown };
    }
    const { state } = answer;
    if (!ISSUE_STATES.includes(state)) return { ok: false, failure: `board.readIssueState answered no state: ${causeOf(answer)}` };
    return { ok: true, read: state };
  };

  /**
   * L3's act at a trigger on each hold's closer naming an issue, after it lists admission and before
   * it removes each limit's closer that has reset; a hold's closer naming no issue that resets now
   * is handed L2 first as its own call, as the trigger's retry of its notice would be, since the reset
   * leaves no closer for that retry. For the others it reads each issue those closers name by its
   * number, once whatever number of closers name it, through
   * `board.readIssueState`, and hands L2's notice function each closer's hold and that state, as
   * `noticed` says. A read that fails or times out counts as unreadable: L3 hands L2 nothing for that
   * closer, records `notice.failed` naming the issue, and the next trigger reads again. Answers
   * `notices`, each failed notice as `{ id, step, cause }`, `unrecorded`, the failure of each
   * opening whose event the sink refused, which the trigger reports whether or not admission opened,
   * and `unread` where an issue's state could not be read, or L2 answered that it could not read the
   * issue or its timeline, so the trigger admits no trial.
   */
  const resetLast = (one, other) => Number(one.limit?.resetsAt !== undefined) - Number(other.limit?.resetsAt !== undefined);
  const follow = async () => {
    let listed = admissionRecord.read();
    if (listed.state !== 'closed') return { notices: [], unrecorded: [] };
    // One clock reading decides which closers are followed and which reset, so none crosses its reset
    // time during the reads below and is removed without the notice it owes.
    const at = now();
    const due = limitsAt(listed.closers, at).reset.map(({ id }) => id);
    const notices = [];
    const unrecorded = [];
    const states = new Map();
    let unread = false;
    // A limit's closer with a reset time is followed last, so a close of the owner's has lifted the
    // holds it followed before a notice says when a trial card comes (`R-SCHED-177`).
    for (const { kind, id, issue } of [...listed.closers].sort(resetLast)) {
      if (kind !== 'hold' || (issue === undefined && !due.includes(id))) continue;
      const { ok, read, failure } = issue === undefined ? { ok: true } : await (states.get(issue) ?? states.set(issue, stateOf(Number(issue))).get(issue));
      if (!ok) {
        unread = true;
        notices.push(failedNotice(id, Number(issue), `read issue #${issue}'s state`, failure));
        continue;
      }
      const ended = await notify(id, undefined, issue === undefined ? undefined : { issue, state: read });
      if (ended?.failed !== undefined) notices.push({ id, ...ended.failed });
      // L2 could not read the issue or its timeline, so the issue counts as unreadable, as a failed state read does.
      if (ended?.unread) unread = true;
      unrecorded.push(...(ended?.unrecorded ?? []));
    }
    // Each limit's closer whose reset time has passed is removed once its notice is followed, so a
    // notice it owes reaches the issue at the trigger that resets it ("Admission after a usage limit").
    // It is listed again, as following may have renamed or removed it.
    if (due.length > 0) listed = admissionRecord.read();
    if (due.length === 0 || listed.state !== 'closed') return { notices, unrecorded, unread };
    const resetting = await reopened(() => admissionRecord.reset(limitsAt(listed.closers, at).reset));
    return { notices: [...notices, ...resetting.notices], unrecorded: [...unrecorded, ...resetting.unrecorded], unread };
  };

  /**
   * L3's look at a drain for closed cards' directories (`R-WORK-85`; `ARCHITECTURE.md`, "A closed
   * card's directories"). For each card `closedCards` lists, it reads the card's issue by its number
   * and, just after, has L1 remove the directories of one that is closed. An open issue, one the
   * forge does not hold and a failed read leave the card as it is. It holds the claims' turn, so no
   * pull claims a card while it looks. An open `card-<n>` run is work in progress that no pull may
   * have taken up, as after a restart, so where one of the cards has one, or may, it removes nothing.
   * Such a run it could not ask after, and an issue read whose event the sink refused, it adds to
   * `failures`, the pull's, which reports them. It ends at the first event the sink refuses, in a read
   * or a removal, and answers whether one was, so the drain starts nothing more either, as where its
   * own trigger event is refused (`R-RECORD-9`). The next drain looks again.
   * It moves no card and writes nothing to the forge. Where it has
   * no card to look at, it takes no turn, so no drain waits behind a pull for nothing.
   */
  const removeClosed = (failures) => closedCards.list().length > 0 && inTurn(async () => {
    const cards = claims.size > 0 ? [] : closedCards.list();
    if (boundary.open !== undefined && (await Promise.all(cards.map((card) => boundary.open(card).catch((failure) => (failure.unreached ? (missing = true) : failures.push(failure) > 0))))).some(Boolean)) return false;
    for (const card of cards) {
      const { read, thrown } = await stateOf(card);
      if (recordingRefusal(thrown)) return failures.push(thrown) > 0;
      if (read === 'closed' && (await closedCards.remove(card)).unrecorded !== undefined) return true;
    }
    return false;
  });

  /**
   * Closes admission for L2's `hold` answer `answer` for `card`'s judge `role`, as `holding` says,
   * and answers the failure the card ends held with: it names the card, the judge, that it was held
   * and both of L2's failures, carrying them, the decision and the closer as fields, or as
   * `unsaved` the close's failure where the closer was not saved.
   */
  const heldJudge = async (card, role, answer) => {
    const { closer, failure: unsavedBy, unrecorded = [] } = await holding({ ...answer, role });
    const { firstFailure, failure } = answer;
    return Object.assign(new Error(`card #${card.number}'s judge \`${role}\` was held after two dispatches that failed the same way:\nfirst: ${JSON.stringify(firstFailure)}\nsecond: ${JSON.stringify(failure)}`), {
      card: card.number, role, decision: 'hold', firstFailure, failure, unrecorded, ...(unsavedBy === undefined ? { closer } : { unsaved: unsavedBy }),
    });
  };

  /**
   * Has L1 make `card`'s workspace for the attempt numbered `number`, and answers it as `{ path,
   * scratch, repository, kept }`, all but the path beside it as L1 answered them,
   * or, where L1 could not make it, L2's answer for that attempt, handed the failure unread.
   */
  const made = async (card, number, continuing, firstFailure) => {
    const [outcome] = await Promise.allSettled([new Promise((resolve) => resolve(workspace(card.number, continuing?.head ?? card.from)))]);
    if (outcome.status === 'fulfilled') return { path: outcome.value.path, branch: outcome.value.branch, scratch: outcome.value.scratch, repository: outcome.value.repository, kept: outcome.value.kept, start: outcome.value.start };
    return { answer: answerFrom(decide, card, [], { attempt: number, firstFailure, workspace: outcome, continuing }) };
  };

  /**
   * Has the role `escalation` routes to handle it under the card's claim, tried again as L2 answers,
   * handing each column L2 moved the card to to `placed`. Answers `escalate`, the escalation to the
   * owner L2 answered, with no role dispatched where that is all; otherwise `escalationRole`, what the
   * role came to, and `retake` as L2's settle of it answered.
   */
  const toRole = async (card, escalation, placed) => {
    // A refused routing write leaves the card set aside, as the caller marked the escalation.
    const routed = await l2.routed(card, escalation);
    if (routed.action === 'escalate') return { escalate: routed };
    let firstFailure;
    for (;;) {
      const [made] = await Promise.allSettled([new Promise((resolve) => resolve(escalationDirectory(card.number, routed.role.role, escalation.head)))]);
      let roleId;
      let roleOutcome = made;
      if (made.status === 'fulfilled') {
        const directory = made.value;
        roleOutcome = await dispatchRole(card, routed.role, {
          cwd: directory.main, directory: directory.path, reach: directory.head === undefined ? [] : [directory.head], scratch: directory.scratch, repository: directory.repository,
        }, {}, (given, id) => { roleId = id; return dispatchedEscalation(given, id); });
      }
      const ended = await l2.roleSettled(card, escalation, roleOutcome, { dispatch: roleId, firstFailure });
      placed(ended?.column);
      if (ended?.action === 'again') {
        firstFailure = roleOutcome;
        continue;
      }
      return {
        escalationRole: { role: routed.role.role, outcome: roleOutcome, settled: ended },
        ...(ended?.action === 'escalate' ? { escalate: ended } : {}),
        ...(ended?.retake ? { retake: true } : {}),
      };
    }
  };

  /**
   * The attempts at `card`, from `next`, L2's answer for it at the pull, under its
   * one claim. Each attempt has L1 make the workspace, then dispatches each step L2 names, one at a
   * time, handing L2 each outcome unread with the attempt's number and asking it again, until L2
   * names no step. A later attempt asks L2 for its first step once its workspace is made.
   *
   * An answer that dispatches no step is the maker: the role the answer's `maker` names,
   * dispatched through L1 as `dispatchRole` says. After a continuing maker exits 0, L3 reads its
   * workspace tip through L1. L3 hands L2 each maker outcome unread, with that tip where read.
   * A stale forge head has L3 pause and ask L2 to settle again under the same claim and slot.
   * Where the settle succeeded, L3 hands its facts to `decide` with the attempt number. L3 follows
   * L2's `again`, `hold`, `stop` or `escalate` answer; a retry makes a fresh workspace. Otherwise the attempt
   * answers the card, its
   * workspace, the maker's `outcome` and L2's `settled`, each as `Promise.allSettled` records it.
   * Where the settle
   * answered facts and L2, asked again with them, names judges, they are dispatched under the same
   * claim, as `judges` says, and the answer also carries them as `judges`. The maker's result is
   * handed to `kept` as soon as the settle answers, before L2 is asked about judges, so a judge's
   * failure, or L2's judge answer throwing, still leaves its caller the maker's result while the
   * attempt rejects with that failure. Where a judge failed to hand back, the maker's result is
   * handed to `kept` again with every judge L2 named beside it as `judges`, as `judges` hands them
   * to its `keep`. An answer naming the
   * next attempt has L3 make it; one holding or stopping the card fails, naming the card and each
   * attempt's failure, in order, both in the message and as fields `card` and `attemptFailures`.
   * A hold first closes admission, and its failure carries the closer as `closer`, or, where the
   * closer was not saved, fails as an AggregateError holding it beside the close's failure.
   * A held or stopped card is absent from `reached`. Any other answer stops the attempts, naming the card
   * and what L2 answered. `remember` marks a card whose judges L2 withheld, or whose failed maker
   * L2 answered `set-aside`, for this run. A set-aside settle answers `reached` without asking judges.
   * `placed` takes each column an L2 column change answered, as `work` says.
   */
  const attempt = async (card, next, kept, remember, placed, scope) => {
    // An answered card's maker continues from the head of its line of work L2 names (`R-WORK-84`),
    // and is settled as an attempt that continues the card's work (`R-WORK-58`).
    if (next.head !== undefined) card = { ...card, head: next.head, ...(next.from === undefined ? {} : { from: next.from }) };
    const resuming = next.action === 'continue' || card.from !== undefined;
    const continuing = next.action === 'continue' ? next : undefined;
    const failures = [];
    const askAttempt = (outcomes, options) => answerFrom(decide, answering(card), outcomes, { ...options, firstFailure: failures[0], continuing });
    const escalated = async (answer) => {
      remember(answer);
      placed(await l2.escalated(card, answer));
      return { card: card.number, ...answer };
    };
    /** The failure naming the card as held or stopped after its attempts, each attempt's failure in order. */
    const ended = (answer, held) => {
      const attemptFailures = [...failures, answer.failure];
      const each = attemptFailures.map((failure, at) => `attempt ${at + 1}: ${JSON.stringify(failure)}`);
      return Object.assign(new Error(`card #${card.number} was ${held ? 'held' : 'stopped'} after ${each.length} attempts, each failing before the maker:\n${each.join('\n')}`), { card: card.number, attemptFailures, ...(held ? { decision: 'hold' } : {}) });
    };
    /**
     * Follows L2's retry, hold or stop answer, retaining each failure for the final report. A hold
     * closes admission first, through `holding`, and the card then ends held.
     */
    const advance = async (answer, number) => {
      if (answer.action === 'again' && answer.attempt === number + 1) {
        failures.push(answer.failure);
        return true;
      }
      if (answer.action === 'hold') {
        const { closer, failure: unsavedBy, unrecorded = [] } = await holding(answer);
        if (unsavedBy !== undefined) throw new AggregateError([ended(answer, true), unsavedBy], `card #${card.number} was held, and ${unsavedCloser(unsavedBy)}`);
        // What the sink refused of the closer or its notice, or a closer that could not be read again, stays beside the held card.
        if (unrecorded.length > 0) throw new AggregateError([Object.assign(ended(answer, true), { closer }), ...unrecorded], `card #${card.number} was held, and part of its hold failed`);
        throw Object.assign(ended(answer, true), { closer });
      }
      if (answer.action === 'stop') throw ended(answer, false);
      return false;
    };
    let answer = next;
    for (let number = 1; ; number += 1) {
      const { path, branch, scratch, repository, kept: sets, start, answer: unmade } = await made(card, number, continuing, failures[0]);
      if (unmade !== undefined) {
        answer = unmade;
      } else {
        if (number > 1 || continuing !== undefined) answer = askAttempt([], { attempt: number });
        const outcomes = [];
        while (answer.action === 'dispatch' && answer.step !== undefined) {
          outcomes.push(await dispatchStep(card, answer.step, path, { attempt: number }));
          answer = askAttempt([...outcomes], { attempt: number });
        }
      }
      if (await advance(answer, number)) continue;
      if (answer.action === 'escalate') return escalated(answer);
      if (answer.action !== 'dispatch') {
        throw new Error(`card #${card.number}'s attempt stopped, as L2 answered: ${JSON.stringify(answer)}`);
      }
      let dispatch;
      // L2 composes each maker from the timeline read it makes now, and records the answers it gives
      // under the maker's dispatch id before L3 dispatches it (`R-ESCALATE-31`). A line it finds
      // moved or gone is handed back to L2 as L1's line check is, and L3 follows the attempt
      // decision L2 records for it, for the run's next pull to read again (`R-FAIL-8`). L2 is handed
      // the card's kept commits as L1 answered them, unread (`R-WORK-83`).
      const makerId = `d-${randomUUID()}`;
      if (typeof l2.composed === 'function') {
        try {
          answer = { ...answer, maker: await l2.composed(card, answer.maker, makerId, continuing?.head ?? card.head, continuing?.pull, { kept: sets, continued: resuming }) };
        } catch (failure) {
          if (![LINE_MOVED, LINE_DELETED].includes(failure.code)) throw failure;
          answer = askAttempt([], { attempt: number, workspace: { status: 'rejected', reason: Object.assign(failure, { path }) } });
          if (await advance(answer, number)) continue;
          if (answer.action === 'escalate') return escalated(answer);
          throw new Error(`card #${card.number}'s attempt stopped, as L2 answered: ${JSON.stringify(answer)}`);
        }
      }
      const outcome = await dispatchRole(card, answer.maker, { cwd: path, directory: path, reach: [], scratch, repository, maker: true }, { attempt: number }, (given, id) => {
        dispatch = id;
        return dispatchedEscalation(given, id);
      }, makerId);
      if (scope !== undefined && (outcome.status === 'fulfilled' || outcome.reason?.result !== undefined)) {
        scope.memory.actions.add(`${card.number}:${actionIdentity(next)}`);
      }
      const terminal = scope !== undefined && outcome.status === 'rejected' && recordingRefusal(outcome.reason);
      if (terminal) defer(scope, card, actionIdentity(next));
      let settled;
      // Every settle of this maker hands L2 `placed`, so the column its move left the card in reaches the memory.
      const settling = (options) => Promise.allSettled([l2.settled(card, outcome, { dispatch, placed, ...options })]);
      const exitedZero = outcome.status === 'fulfilled' && outcome.value.exit === 0;
      let expectedHead;
      let tipFailure;
      // Every maker that exits 0 has L1 read its workspace's tip, which L2 compares for a continuing one and names in a fresh one's escalation.
      if (exitedZero) {
        try {
          if (typeof workspaceTip !== 'function') throw new Error('L3 was handed no L1 workspace-tip reader');
          expectedHead = await workspaceTip({ card: card.number, dispatch, path, branch, repository });
          if (typeof expectedHead !== 'string' || expectedHead === '') throw new Error(`L1 found no tip for card #${card.number}'s line of work`);
        } catch (failure) {
          if (failure.code === EVENT_REFUSED) throw failure;
          tipFailure = failure;
        }
      }
      if (resuming && exitedZero) {
        const first = now();
        let reads = 0;
        let lastForgeHead;
        let setAsidePosted;
        for (;;) {
          const elapsedMs = now() - first;
          reads += 1;
          [settled] = await settling({ continuing: true, startHead: continuing?.head, startBody: answer.maker.startBody, rulings: continuing?.markers ?? [], expectedHead, tipFailure, lastForgeHead, setAsidePosted, last: elapsedMs >= 60_000, reads, elapsedMs });
          if (settled.status !== 'fulfilled' || !settled.value?.waiting) break;
          lastForgeHead = settled.value.forgeHead;
          setAsidePosted = settled.value.setAsidePosted;
          // D16 rule 3: the forge can still show the old head after a push. #664's journal/P58
          // saw old facts at about 2, 2.4, 6 and 7 seconds. #664's stream saw new facts on later
          // invocations by 103.5 and 91.7 seconds (#758); no forge lag was measured.
          await pause(5_000);
        }
      } else {
        // What a maker that started from the beginning left, which L2 names where it delivered nothing (`R-LOOP-52`).
        const left = exitedZero && !resuming ? await workspaceLeft?.({ card: card.number, dispatch, path, branch, start }) : undefined;
        [settled] = await settling({ continuing: resuming, ...(scope === undefined ? {} : { noClock: true }),
          ...(exitedZero ? { tip: expectedHead, tipUnread: tipFailure, workspace: path, left } : {}) });
      }
      // Only L2's settlement answer supplies this halt; a generic L1 failure is not terminal.
      if (scope !== undefined && settled.status === 'rejected' && settled.reason?.halt === true) defer(scope, card, actionIdentity(next));
      const makerWork = settled.status === 'fulfilled' ? settled.value?.makerWork : settled.reason?.makerWork;
      if (makerWork !== undefined && makerWork !== 'present') {
        if (scope === undefined) remember({ action: 'set-aside' });
        else scope.memory.barred.add(card.number);
      }
      if (settled.status === 'fulfilled' && settled.value?.action === 'escalate') {
        const escalation = settled.value;
        remember(escalation);
        const reached = { card: card.number, workspace: path, outcome, settled };
        kept(reached);
        if (escalation.destination !== 'owner') {
          const taken = await toRole(card, escalation, placed);
          if (taken.escalationRole === undefined) return { ...reached, ...await escalated(taken.escalate) };
          remember(taken);
          const handled = { ...reached, action: 'handled', escalationRole: taken.escalationRole };
          kept(handled);
          if (taken.escalate !== undefined) return { ...handled, ...await escalated(taken.escalate) };
          return handled;
        }
        const ended = { ...reached, ...await escalated(escalation) };
        kept(ended);
        return ended;
      }
      if (settled.value?.open !== undefined) await emptied(card, { dispatch, head: settled.value.open[0].head, provider: answer.maker.provider });
      // A settle that rejects after the board accepted its move carries that column (`change` in transitions.mjs).
      if (settled.status === 'rejected') placed(settled.reason?.column);
      if (settled.status === 'fulfilled' && !terminal) {
        answer = askAttempt([], { attempt: number, maker: outcome });
        if (await advance(answer, number)) continue;
        if (answer.action === 'escalate') return escalated(answer);
      }
      const reached = { card: card.number, workspace: path, outcome, settled, ...(continuing === undefined ? {} : { action: 'continue', pull: continuing.pull, head: continuing.head }) };
      kept(reached);
      if (scope !== undefined && makerWork !== undefined) {
        if (continuing !== undefined) remember({ action: 'set-aside' });
        return reached;
      }
      if (settled.status === 'fulfilled' && settled.value?.action === 'set-aside') {
        remember(settled.value);
        return reached;
      }
      if (settled.status !== 'fulfilled' || settled.value === undefined) return reached;
      // The facts L2's settle answered go back to L2 unread, so one read decides both the move and
      // the judges (the architect's ruling 3, AQ4, on #467).
      const ask = (options) => answerFrom(decide, answering(card), [], { ...options, forge: settled.value });
      const judging = eligible(card, ask({}), scope?.memory);
      if (judging.action !== 'judge') return reached;
      return { ...reached, judges: await judges(card, judging, ask, (ended) => kept({ ...reached, judges: ended }), remember, placed, scope) };
    }
  };

  /**
   * The judge L2's answer `answer` names as `role`, or nothing where it names none, being no judge
   * answer or one that withholds that judge.
   */
  const named = (answer, role) => (answer.action === 'judge' ? answer.judges.find((judge) => judge.role === role) : undefined);

  /**
   * The judge `judge`, as L2's judge answer names it, of `card`, under the card's one claim, asking
   * L2 again through `ask`. L3 has L1 make the judge's directory through `judgeDirectory`, handed the
   * card, the role and the head SHA L2 named, before any of the judge's dispatches start. Where L1
   * could not make it, L3 hands the failure unread to L2 as the role's in `directories`, and the
   * judge is not dispatched. Otherwise L3 dispatches each step L2 named in the directory's `head`,
   * one at a time, handing L2 the role's outcomes so far unread in `judged` after each, and the judge
   * is not dispatched once L2's answer no longer names it. Then the judge, as L2 last named it, is
   * dispatched with `main` as its working directory, its judge directory as the dispatch's, and
   * `head` as the directory it may reach, each as L1's make answered it, never from L2's answer (the
   * architect's ruling 3, P8, and ruling 4's addendum), its instruction carrying its dispatch id as
   * L2's `dispatched` writes it, and marked a judge's, so L1 removes its leftovers before its outcome
   * comes back, which carries what L1 left there for the verb (`R-WORK-67`). Where L1 reports that
   * the judge's dispatch did not start, L3 hands that report unread to L2 as the role's in
   * `directories`, and L2 withholds the judge where the report names its scratch directory as
   * missing ("Failure model", step 4). Where L2 answers either
   * of those two asks `hold`, L3 closes admission at once, without waiting for the card's other
   * judges, and answers `{ role, held }`, `held` the failure `heldJudge` names. Answers `{ role,
   * outcome }`, the judge's
   * outcome as `Promise.allSettled` records it, or, for a judge L2 withheld, `{ role, withheld }`,
   * `withheld` holding what L3 handed L2 that L2 withheld it for: `{ directory }`, L1's failure to
   * make its directory, `{ scratch }`, L1's report that its dispatch did not start, or `{ step,
   * outcome }`, the step in its `head` whose outcome L2 was handed
   * last, by name, and that outcome, since L3 asks after each step.
   */
  const judgeWork = async (card, judge, ask, scope) => {
    const { role } = judge;
    const [made] = await Promise.allSettled([new Promise((resolve) => resolve(judgeDirectory(card.number, role, judge.facts.head)))]);
    if (made.status === 'rejected') {
      const answer = ask({ directories: { [role]: made } });
      if (answer.halt) {
        defer(scope, card, judgeIdentity(judge));
        throw made.reason;
      }
      if (answer.action === 'hold') return { role, held: await heldJudge(card, role, answer), decision: answer };
      if (answer.action === 'escalate') return { role, outcome: made, escalation: answer, decision: answer };
      return { role, withheld: { directory: made }, decision: answer };
    }
    const { path, main, head, scratch, repository } = made.value;
    const outcomes = [];
    let current = judge;
    while (outcomes.length < current.steps.length) {
      const step = current.steps[outcomes.length];
      outcomes.push(await dispatchStep(card, step, head, { role }));
      const answer = ask({ judged: { [role]: [...outcomes] } });
      current = named(answer, role);
      if (current === undefined) return { role, withheld: { step: step.name, outcome: outcomes.at(-1) }, decision: answer };
    }
    const id = `d-${randomUUID()}`;
    const ready = ask({ judgeDispatch: { judge: current, id } });
    if (ready.action === 'escalate') return { role, escalation: ready, decision: ready };
    current = named(ready, role);
    if (current === undefined) return { role, decision: ready };
    const outcome = await dispatchRole(card, current, { cwd: main, directory: path, reach: [head], scratch, repository, judge: true }, {}, (given) => given, id);
    if (scope !== undefined && (outcome.status === 'fulfilled' || outcome.reason?.result !== undefined)) {
      scope.memory.actions.add(`${card.number}:${judgeIdentity(current)}`);
    }
    if (outcome.status === 'rejected' && [NOT_STARTED, SCRATCH_REFUSED, EVENT_REFUSED].includes(outcome.reason?.code)) {
      const answer = ask({ directories: { [role]: outcome } });
      if (answer.halt) {
        defer(scope, card, judgeIdentity(judge));
        return { role, outcome, halt: true, decision: answer };
      }
      if (answer.action === 'hold') return { role, held: await heldJudge(card, role, answer), decision: answer };
      if (answer.action === 'escalate') return { role, outcome, escalation: answer, decision: answer };
      if (answer.action === 'again') return { role, retry: { judge: current, failure: outcome } };
      if (answer.action === 'stop') return { role, decision: answer, failure: Object.assign(new Error(`card #${card.number}'s judge \`${role}\` was stopped after two dispatches:\nfirst: ${JSON.stringify(answer.firstFailure)}\nsecond: ${JSON.stringify(answer.failure)}`), { card: card.number, role, decision: 'stop', firstFailure: answer.firstFailure, failure: answer.failure }) };
      if (named(answer, role) === undefined) return { role, withheld: { scratch: outcome }, decision: answer };
    }
    const comments = await facts([], { judge: current });
    const [history] = await Promise.allSettled([Promise.resolve().then(() => readRecord().filter((event) => event.card === card.number))]);
    const decision = ask({ judgeSettled: { judge: current, outcome, comments, record: history } });
    if (history.status === 'rejected') return { role, outcome, decision,
      failure: new Error(`the event record ${readRecord.stream ?? ''} could not be read: ${history.reason.message}`, { cause: history.reason }) };
    if (decision.finished) await emptied(card, { role, dispatch: id });
    return { role, outcome, decision, ...(decision.action === 'escalate' ? { escalation: decision } : {}) };
  };

  const judged = async (card, judge, ask, scope) => {
    try {
      return await judgeWork(card, judge, ask, scope);
    } catch (failure) {
      if (recordingRefusal(failure)) defer(scope, card, judgeIdentity(judge));
      throw failure;
    }
  };

  /**
   * Dispatches every judge L2's judge answer `answer` names for `card`, at once, under the card's
   * one claim, as `judged` says, asking L2 again through `ask`, and settles once every one of them
   * has handed back its outcome. Answers the judges dispatched, each `{ role, outcome }`, in the
   * order L2 named them, a judge L2 withheld among none of them.
   *
   * Where one failed to hand back an outcome, its start refused or L2 answering no action for it,
   * it waits for every other, then hands `keep` every judge L2 named, in the order it named them,
   * each in one of three shapes:
   *
   * - `{ role, outcome }`, for a judge that handed back;
   * - `{ role, failure }`, for one that failed to, `failure` being the error that names it in the
   *   rejection;
   * - `{ role, withheld }`, for one L2 withheld, as `judged` answers it.
   *
   * A judge L2 held is one that failed to hand back, its failure the held one, beside the close's
   * own where that rejected, so the card ends held once every judge it dispatched has handed back.
   *
   * Where L2 answered an escalation, every outcome is kept before one write through L2, after
   * all the named judges finish, and so after any hold's close. L2 is handed every refusal report together for that answer.
   * Then it rejects with an AggregateError naming the card and each judge that failed, and why, in
   * its `errors`, so no judge's outcome is dropped for another's failure.
   */
  const judges = async (card, answer, ask, keep, remember, placed, scope) => {
    const settled = await Promise.allSettled(answer.judges.map((judge) => judged(card, judge, ask, scope)));
    let interrupted = settled.some((each) => each.status === 'rejected' || each.value.escalation !== undefined || each.value.halt);
    for (const [at, each] of settled.entries()) {
      if (each.status !== 'fulfilled' || each.value.retry === undefined) continue;
      const { judge, failure } = each.value.retry;
      if (interrupted) {
        settled[at] = { status: 'fulfilled', value: { role: judge.role, outcome: failure } };
        continue;
      }
      const repeat = (options) => ask({ ...options, ...(options.directories === undefined ? {} : {
        directories: Object.fromEntries(Object.entries(options.directories).map(([role, outcome]) => [role, { ...outcome, firstFailure: failure }])),
      }) });
      [settled[at]] = await Promise.allSettled([judged(card, judge, repeat, scope)]);
      interrupted ||= settled[at].status === 'rejected' || settled[at].value.halt;
    }
    const decision = ask({ judged: Object.fromEntries(settled.map((each, at) => [answer.judges[at].role, { decision: each.status === 'fulfilled' ? each.value.decision : undefined }])) });
    remember(decision);
    // A judge L2 held fails the card held, as one that handed back no outcome fails it.
    const ended = settled.map((each, at) => (each.status === 'fulfilled'
      ? (each.value.held === undefined ? each.value : { role: each.value.role, failure: each.value.held })
      : { role: answer.judges[at].role, failure: noOutcome(`card #${card.number}'s judge \`${answer.judges[at].role}\` handed back no outcome`, each.reason) }));
    const failed = ended.filter((each) => each.failure !== undefined).flatMap((each) => [each.failure, ...(each.failure.unsaved === undefined ? [] : [each.failure.unsaved]), ...(each.failure.unrecorded ?? [])]);
    const escalating = ended.filter((each) => each.escalation !== undefined);
    const carried = ended.map(({ escalation, decision, ...each }) => each);
    if (escalating.length > 0) {
      keep(carried);
      const escalation = ask({ directories: Object.fromEntries(escalating.map(({ role, outcome }) => [role, outcome])), judged: Object.fromEntries(settled.map((each, at) => [answer.judges[at].role, { decision: each.status === 'fulfilled' ? each.value.decision : undefined }])) });
      try {
        // A judge that failed twice goes first to the role its answer routes to (`R-ESCALATE-37`).
        const taken = (escalation.destination ?? 'owner') === 'owner' ? { escalate: escalation } : await toRole(card, escalation, placed);
        remember(taken);
        if (taken.escalate !== undefined) placed(await l2.escalated(card, taken.escalate));
      } catch (failure) {
        placed(failure?.column);
        failed.push(failure);
      }
      if (failed.length === 0) return carried;
    }
    if (failed.length === 0) return carried.filter((each) => each.outcome !== undefined);
    keep(carried);
    throw new AggregateError(failed, `card #${card.number}'s judges did not all hand back an outcome`);
  };

  /**
   * One claimed card's work: its start, then its attempt and L2's handling of the maker's outcome,
   * handed over unread, or, for a card L2 answered with its judges at the pull, those judges alone,
   * with no workspace made and no maker dispatched, asking L2 again through the `decide` the facts
   * call answered. The slot is released however it ends, and then `freed` runs, unless the start
   * was not made: a claim the board refused to move, or whose pull event the sink refused, waits
   * for the next trigger rather than starting another pull at once, by the owner's ruling on
   * #228, so a board refusing every claim, or a sink refusing every event, cannot keep a run
   * pulling. Settles on `{ reached, failure }`: `reached`, what the card answers as `trigger` says,
   * or nothing for a card whose maker never ran and whose work failed; and `failure`, the work's
   * failure and a refused release event, both reported as `released` says, or null where there was
   * neither. A card whose maker ran keeps its maker's result in `reached` though its judges then
   * failed, as `attempt` says. A card one of whose judges failed to hand back carries in `reached`
   * every judge L2 named beside its number, as `judges` hands them to its `keep`, whichever way it
   * was claimed, and whether or not its release event was refused. L2's report of a refused
   * transition event passes through unchanged as the work's failure where it comes from the claim;
   * from the maker's settle it comes back in the card's `settled`, as `attempt` says. `setAsides`,
   * the run's memory as `setAside` says, sets aside a stopped card, a card whose judges L2
   * withheld, or a removal's following refusal or ignore before `freed` fires another trigger,
   * against its compared columns, which each of L2's column changes under the claim sets to the
   * column it answered. A stop for a line of work moved or deleted sets the card aside only at its second.
   * A removal keeps this claim through guarded cleanup and its following ordinary action.
   * Cleanup failure is retained beside that action's failure and never replaces the action;
   * a following Coding move is attempted only after cleanup.
   */
  const work = async (claim, freed, setAsides) => {
    const { card, decide: atPull, scope } = claim;
    asking.set(card.number, atPull);
    let next = claim.next;
    // Whether the run sets the card aside once its work ends, and whether its claim ended at a stop
    // for its line of work, which counts in place of every other rule.
    let aside = false;
    let lineStop = false;
    // Whether L2 escalated the card, and whether a role handled that escalation so the card is to be
    // taken again, which only a run a clock trigger keeps up does (`R-ESCALATE-37`).
    let escalatedAside = false;
    let retake = false;
    /** Takes `answered`, where it names a column, as the target of a change of the card the board accepted. */
    const placed = (answered) => setAsides?.placed(card.number, answered);
    /** Keeps L2's withheld, set-aside or escalating card out of later pulls, including a refused escalation write. */
    const remember = (answer) => {
      if (answer.retake) retake = true;
      if (answer.action === 'escalate') escalatedAside = true;
      if (answer.action === 'stop' || answer.action === 'set-aside' || answer.withheld?.length > 0) aside = true;
      return answer;
    };
    // Whether the start was made: for a redo as for a Ready card, only once `start` returns.
    let claimed = false;
    let failure = null;
    let removalFailure = null;
    let reached;
    // Whether L2 held the card under this claim. A held card needs no memory, because its hold
    // closed admission; removing the closer is what lets a later pull claim it again.
    let held = false;
    try {
      placed(await start(claim));
      claimed = true;
      if (next.action === 'remove') {
        if (scope !== undefined && makerAction(next)) scope.memory.actions.add(`${card.number}:${actionIdentity(next)}`);
        try {
          await removeDirectories(card.number);
        } catch (failure) {
          removalFailure = failure;
        }
        next = next.following;
        if (['dispatch', 'judge', 'continue'].includes(next.action)) {
          claimed = false;
          placed(await l2.claimed(card, next));
          claimed = true;
        }
      }
      const kept = (made) => { reached = made; };
      if (next.action === 'move') {
        if (next.to === 'done') await removeDirectories(card.number);
        placed(await l2.moved(card, next));
        reached = { card: card.number, ...next };
      } else if (next.action === 'return') {
        await l2.returned(card, next);
        reached = { card: card.number, action: 'return', pull: next.pull };
      } else if (next.action === 'escalate') {
        placed(await l2.escalated(card, next));
        aside = true;
        reached = { card: card.number, ...next };
      } else if (['refuse', 'ignore'].includes(next.action)) {
        aside = true;
        reached = { card: card.number, ...next };
      } else {
        reached = next.action === 'judge'
          ? { card: card.number, judges: await judges(card, next, (options) => answerFrom(atPull, card, [], options), (ended) => kept({ card: card.number, judges: ended }), remember, placed, scope) }
          : await attempt(card, next, kept, remember, placed, scope);
      }
    } catch (thrown) {
      failure = thrown;
      if (makerAction(next) && recordingRefusal(thrown)) defer(scope, card, actionIdentity(next));
      held = thrown.card === card.number && thrown.decision === 'hold';
      // A change the board accepted before a later write failed still moved the card.
      placed(thrown?.column);
      if (['move', 'return', 'escalate'].includes(next.action)) aside = true;
      // A stopped card is remembered, a line moved or deleted only at its second stop; a held one is not.
      if (thrown.card === card.number && Array.isArray(thrown.attemptFailures) && !held) {
        lineStop = [LINE_MOVED, LINE_DELETED].includes(thrown.attemptFailures.at(-1)?.code);
        if (!lineStop || setAsides?.lineStopped(card.number)) aside = true;
      }
    }
    if (removalFailure !== null) {
      failure = failure === null ? removalFailure : new AggregateError([removalFailure, failure], `card #${card.number}'s directory removal and following action failed`);
    }
    if (next.action === 'continue' && !held && !lineStop && !(reached?.settled?.status === 'fulfilled' && reached.settled.value !== undefined)) {
      aside = true;
    }
    if (aside || (escalatedAside && !(retake && setAsides?.clockHeld))) setAsides?.add(card.number);
    const unheld = [...(failure === null ? [] : [failure]), ...(limitFailures.get(card.number) ?? [])];
    limitFailures.delete(card.number);
    if (unheld.length > 0) failure = unheld.length === 1 ? unheld[0] : new AggregateError(unheld, `card #${card.number} was held at a usage limit, and ${unheld.length} failures stand beside that hold`);
    failure = released(release, claim, failure);
    for (const limit of [undefined, true]) holds.delete(heldAs(card.number, limit));
    asking.delete(card.number);
    latestReads.delete(card.number);
    if (claimed) await freed();
    return { reached, failure };
  };

  /**
   * One merge claim's work: its start, which records its pull, then its merge in the lane, as the
   * lane's `merge` says. Its claim is released however it ends, with no `slot.release`, since it
   * holds no slot, and fires no trigger, since it frees none. Settles on `{ reached, failure }` as
   * `work` does. The run's `setAsides` sets the card aside, against the compared columns its claim took
   * or the one the merge's end answered, but for a conflict in a run with no clock trigger: a merge
   * that ended with no failure, whose card L2 moved to coding for a conflict or answered `continue`
   * at the lane's re-read, needs its maker, which the next pull answers (`R-CONFLICT-1`).
   */
  const merged = async (claim, setAsides) => {
    let ended;
    try {
      await start(claim);
      ended = await merge(claim);
    } catch (failure) {
      ended = { failure };
    }
    const { number } = claim.card;
    // L2 answers a refused merge's end with Coding only where it moved the card for a conflict, and
    // with Owner where it escalated the card.
    const { outcome, action } = ended.reached?.merge ?? {};
    const conflicted = ended.failure === null
      && ((outcome === 'refused' && mergeEnds.get(number) === config.board.columns.coding) || (outcome === 'not merged' && action === 'continue'));
    setAsides?.placed(number, mergeEnds.get(number));
    // Whatever else its merge answered, the card is set aside, so this run's next pull leaves it out.
    if (!conflicted || setAsides?.clockHeld) setAsides?.add(number);
    mergeEnds.delete(number);
    claims.delete(number);
    return { reached: ended.reached, failure: ended.failure };
  };

  /**
   * One claim's work through the claims dependency: its pull event, then its `card-<n>` run started
   * with the merge target where L2 answered `merge`, or, for a claim the read found open, that run
   * alone; then the run's result, which is what the card answers, `{ card, ...result }`. The card is
   * set aside as `setAsideBy` says, and against the column the result names where it names one.
   * A stop whose result names `lineStop`, its line of work moved or deleted, is counted as `setAside`
 * counts it, and sets the card aside only at its second. A run that closes failed sets the card
 * aside, but not one the claims dependency names `ended`, cancelled or terminated on the Service.
 * Settles on `{ reached, failure }` as `work` does.
   * A dispatching claim, and one the read found open, releases its slot however it ends, and then
   * `freed` runs, unless its start was not made: its pull event refused, or its `card-<n>` start
   * rejected, which waits for the next trigger as `work` says. A merge claim holds no slot and frees
   * none, and is set aside however it ends, but for a conflict in a run with no clock trigger, as
   * `merged` says.
   */
  const carried = async (claim, freed, setAsides) => {
    const { card, adopted = false } = claim;
    const merge = claim.next?.action === 'merge';
    let begun = adopted;
    let reached;
    let result;
    let failure = null;
    // What the run's activities reported, as v0's path hands it: it stops on a sign L1 reported of any
    // dispatch, the maker's, a judge's, a routed role's or a step's, or a failure carried (`R-STATE-37`).
    const reporting = (said, signs) => {
      reached = said === undefined ? reached : { card: card.number, ...said };
      for (const ran of [reached?.outcome, ...(reached?.judges ?? []).map((judge) => judge.outcome)]) observeSigns(ran?.value?.signs ?? ran?.reason?.signs);
      observeSigns(signs);
    };
    try {
      if (!adopted) {
        // The run makes the claim's column change, so `start` records the pull and is handed no answer to move the card by.
        await start({ ...claim, next: {} });
        await runs.start(card.number, merge ? { pull: claim.next.pull, head: claim.next.head } : {});
        begun = true;
      }
      result = await runs.result(card.number);
      reached = { card: card.number, ...result };
      reporting(result.reached, result.signs);
      setAsides?.placed(card.number, config.board.columns[result?.to]);
      // A stop for the line of work moved or deleted is set aside only at its second, as `work` counts it ("Failure model").
      const aside = !merge && (result?.lineStop === undefined ? setAsideBy(result, claim.next) : setAsides?.lineStopped(card.number));
      // A run a clock trigger keeps up takes again a card whose role handled a loop-raised ambiguity (`R-ESCALATE-37`).
      const takenAgain = result?.retake && setAsides?.clockHeld && !(result.withheld?.length > 0);
      if (aside && !takenAgain) setAsides?.add(card.number);
      // A maker the run settled ran, so a no-clock run leaves the action out of later pulls, as `attempt` does.
      if (claim.scope !== undefined && claim.next !== undefined && makerAction(claim.next) && makerAction(result) && result.outcome !== undefined) {
        claim.scope.memory.actions.add(`${card.number}:${actionIdentity(claim.next)}`);
      }
    } catch (thrown) {
      // A start the Service never answered is a claim not made: its run, should it have started, is
      // found open by the next pull that reaches the Service.
      if (!begun && outage !== undefined && !recordingRefusal(thrown) && (thrown.unreached || !(await outage.probe()))) {
        missing = true;
        if (!merge) release(card);
        claims.delete(card.number);
        return { reached, failure: null };
      }
      // A claim given up at a sign is the sign's to report, which the trigger does.
      if (thrown.abandoned) {
        release(card);
        return { reached, failure: null };
      }
      failure = thrown;
      reporting(thrown?.reached, thrown?.signs);
      // The run's failure names the last column it moved the card to, as a thrown change carries its `column`.
      setAsides?.placed(card.number, config.board.columns[thrown?.to]);
      // A run that closed failed is set aside, so the slot it frees cannot claim it again at once,
      // as v0 sets aside a failed continue, move, return or escalation; a start not made sets
      // nothing aside and frees no slot, as v0's does not. A run the owner cancelled or terminated
      // on the Service is never set aside: the next pull claims the card again where the board still
      // owes it work (`R-STATE-60`).
      if (begun && thrown?.ended === undefined) setAsides?.add(card.number);
    }
    if (merge) {
      // A merge that ended with no failure and left its card needing its maker, moved to Coding for a
      // conflict or answered `continue` at the lane's re-read, as the claim's report carries it, is not
      // set aside in a run with no clock trigger, so the next pull claims its maker, as `merged` has it
      // (`R-CONFLICT-1`); nor is one the owner cancelled or terminated (`R-STATE-60`).
      const conflicted = failure === null && ((result?.outcome === 'refused' && result.to === 'coding') || (result?.outcome === 'not merged' && (result.action ?? reached?.merge?.action) === 'continue'));
      if (failure?.ended === undefined && (!conflicted || setAsides?.clockHeld)) setAsides?.add(card.number);
      claims.delete(card.number);
      return { reached, failure };
    }
    // A maker's settle that found its work absent or unreadable bars the card's makers for the rest of a no-clock invocation, as `attempt` does (`R-LOOP-19`).
    const work = reached?.settled?.status === 'fulfilled' ? reached.settled.value?.makerWork : reached?.settled?.reason?.makerWork;
    if (claim.scope !== undefined && work !== undefined && work !== 'present') claim.scope.memory.barred.add(card.number);
    // A settle's failure the card's account says already is not said again.
    if (failure !== null && failure === reached?.settled?.reason) failure = null;
    failure = released(release, claim, failure);
    if (begun) await freed();
    return { reached: result?.later === undefined ? reached : [reached, ...result.later], failure };
  };

  /**
   * Fires the pull trigger once: claims as many cards as there are free slots, as `take` says, and
   * works each. `freed` runs as each claimed card's slot is released, as `work` says, and that
   * card's work is not over until it settles. `setAsides` is this run's memory of the cards it set
   * aside, as `setAside` says; without it, a single pull keeps no admission memory.
   *
   * It claims no more than `limit` cards where one is given, merges among them, and otherwise as
   * many as there are free slots, beside every card L2 answered `merge`. Settles once every card it
   * claimed has been worked, on what each card it claimed answers, in one of these shapes:
   *
   * - a card whose maker ran: `{ card, workspace, outcome, settled }`, naming its number, its
   *   workspace's path, the maker's outcome and L2's settle of it, as `attempt` answers them, and
   *   `judges` beside them, each `{ role, outcome }`, where L2 named judges after the settle and
   *   every one dispatched handed back;
   * - a card pulled for its judges alone: `{ card, judges }`, the judges as `judges` answers them,
   *   with no workspace made and no maker dispatched.
   * - a card pulled for its merge: `{ card, action: 'merge', pull, head, merge }`, as the lane
   *   answers it, `merge` being what its `merge.end` named.
   *
   * A closed admission answers `{ admission, reached: [] }`, with the closers `take` read. A card
   * that failed before its maker ran answers nothing. A read that fails
   * rejects with the read's own error, and no card is claimed. A card whose work fails, and a trigger event the
   * sink refused, are reported in one AggregateError naming how many failed, each failure
   * unchanged in its `errors`, and carrying as `reached` what every card answered, as the pull
   * would have settled on them, so no card's outcome is dropped for another's failure. A card for
   * which L2's judge answer threw is in `reached` with its maker's result and no `judges`. A card
   * one of whose judges failed to hand back is in `reached` under its number, in the shape its
   * claim gives it above, its `judges` holding every judge L2 named, in the order L2 named them,
   * each `{ role, outcome }`, `{ role, failure }` or `{ role, withheld }`, as `judges` hands them to
   * its `keep`. Its failure, naming the card and each judge that failed to hand back, and why, is
   * in `errors`, inside an AggregateError beside the refusal where its release event was refused,
   * as `released` says.
   */
  const trigger = async (freed = () => {}, limit = undefined, setAsides, settlePending = () => {}, { taken = () => {}, poll = false, carry = false, memory, drained, due } = {}) => {
    await settlePending();
    const { claims: claimed, failures, admission: closed, closers, notices = [], board: held, skipped, unreached } = await pullThrough(limit, setAsides, poll, memory, due);
    taken(claimed.length, held);
    // A pull that found itself not due, or the Service unreachable, read nothing, so it has nothing
    // to drain or carry. A sign still ends a run through an outage (`R-STATE-37`).
    if (skipped) {
      if (unreached) missing = true;
      if (unreached && stoppedSigns.length > 0 && claims.size === 0) failures.push(stopped());
      const untold = [...failures, ...notices.map(noticeFailure)];
      if (untold.length > 0) throw Object.assign(new AggregateError(untold, `${untold.length} failures of a pull that read no board`), { reached: [] });
      // A trigger with no run's memory is `once`'s pull, which has no later try, so it says why it claimed nothing.
      if (unreached && setAsides === undefined) throw unclaimed();
      return [];
    }
    missing = false;
    for (const { kind, id, issue } of closed?.closers ?? closers ?? []) {
      const ended = kind === 'hold' && issue === undefined ? await notify(id) : undefined;
      if (ended?.failed !== undefined) notices.push({ id, ...ended.failed });
      failures.push(...(ended?.unrecorded ?? []));
    }
    // Where admission is open, as after a concurrent `resume`, or a trial was taken, no closed
    // admission carries the notices, so each is a failure of this pull and reaches the caller there.
    if (closed === undefined) failures.push(...notices.map(noticeFailure));
    if (claimed.length > 0) idle = false;
    if (claims.size === 0 && !idle) {
      idle = true;
      let recorded = false;
      try {
        await settlePending();
        drains += 1;
        record('trigger', { trigger: 'drain' });
        recorded = true;
      } catch (refusal) {
        failures.push(refused('the event sink refused to record the drain trigger', refusal));
      }
      if (recorded && !(await removeClosed(failures))) drained?.();
    }
    const worked = await Promise.allSettled(claimed.map((claim) => boundary.carryClaim(claim, freed, setAsides)));
    const ended = worked.map((result) => (result.status === 'fulfilled' ? result.value : { failure: result.reason }));
    failures.push(...ended.filter((each) => each.failure !== null).map((each) => each.failure));
    const reached = ended.flatMap((each) => each.reached ?? []);
    for (const [at, each] of ended.entries()) for (const one of [each.reached ?? []].flat()) reachedOrder.set(one, claimed[at].order);
    if (stoppedSigns.length > 0 && claims.size === 0) failures.push(stopped());
    if (failures.length > 0) {
      // A closed admission's notices would otherwise go only with the answer this throw replaces.
      if (closed !== undefined) failures.push(...notices.map(noticeFailure));
      // A run hands its closers over beside the failures, so `carry` keeps them here.
      throw Object.assign(new AggregateError(failures, `${failures.length} failures across the ${claimed.length} cards this pull claimed`), { reached, ...(carry && closed !== undefined && { admission: closed }) });
    }
    // `once`'s claim whose start reached no Service was not made.
    if (missing && setAsides === undefined) throw Object.assign(unclaimed(), { reached });
    return closed === undefined ? reached : { admission: closed, reached, notices };
  };

  /**
   * The engine's queue of L2's notice calls, which the card workflow's activities take as `notices`
   * and which run one at a time with L3's own ("Failure model"): `hold` makes the notice of a hold's
   * closer, driving the `notice` it is handed as `noticed` drives L2's; `follow` follows status issue
   * `issue` as `follow` does at a trigger, its state read, then each hold naming it, one with a reset
   * time last, until a notice fails (`R-SCHED-175`); and `close` closes the status issues `issues`
   * through the `notice` it is handed.
   */
  const notices = {
    hold: ({ answer, closer, notice }) => notify(closer.id, answer, undefined, notice),
    follow: async ({ issue, notice }) => {
      const { ok, read, failure, thrown } = await stateOf(Number(issue));
      if (!ok) throw thrown ?? new Error(failure);
      const naming = (admissionRecord.read().closers ?? []).filter((each) => each.kind === 'hold' && each.issue === String(issue)).sort(resetLast);
      let ended;
      for (const { id } of naming) if ((ended = await notify(id, undefined, { issue: String(issue), state: read }, notice))?.failed !== undefined) break;
      return ended;
    },
    close: ({ issues, notice }) => {
      const ran = noticing.then(() => notice(issues));
      noticing = ran.catch(() => {});
      return ran;
    },
  };

  return {
    /** The engine's one admission handle, which the card workflow's activities take as `admission`, its hold's close stopping the invocation as the loop's own does (`R-FAIL-8`). */
    admission: { ...admissionRecord, close: heldClose },
    notices,
    /**
     * Fires the pull trigger once, as `trigger` says, claiming no more than `limit` cards where one
     * is given, merges among them, and never more slots than N. A limit that is not a positive whole number is refused,
     * naming it, before the board is read. Where the pull claimed nothing, `seen` is called with what
     * the whole board held as the pull read it, as `boardHeld` answers it, and otherwise with nothing
     * (`R-SCHED-151`).
     */
    pull: async (limit, { seen = () => {} } = {}) => {
      refuseLimit(limit);
      return trigger(() => {}, limit, undefined, undefined, { taken: (count, held) => seen(held) });
    },

    /**
     * Fires the pull trigger, and fires it again each time a slot this run filled is released, so
     * a card freeing its slot lets the next pullable card start while the others still run. A slot
     * freed by a claim move the board refused fires nothing, as `work` says. A stopped card, though
     * not at a first stop for a line of work moved or deleted, or one whose judges L2 withheld, stays
     * out of later pulls in this run until its skip ends, as `setAside` says; the next invocation
     * starts without that memory.
     *
     * With no clock trigger declared it ends once every pull it fired has settled, which is once a
     * pull fired on a freed slot claims nothing and no card it claimed is still being worked. Where
     * `clock.poll` is declared, it also fires the pull trigger `poll` ms after the last poll's reads
     * and claims ended, while it holds a claim and a slot is free. Such a poll hands over its
     * failures, and neither a closer nor anything of the board. It settles on
     * what every card its pulls answered, in the shapes `trigger` says. A pull that fails stops no
     * other, and its cards are carried in its own failure's `reached`. Once the run has ended,
     * every failed pull is reported in one AggregateError naming how many failed, each pull's own
     * failure unchanged in its `errors`, and carrying as `reached` what every pull that settled
     * answered, so no card's outcome is dropped for another pull's failure, and, where a pull read
     * admission closed, as `admission` what that read answered, so a run that ended on a hold
     * answers its closer. A closed pull's notices are failures of the run.
     *
     * While a clock trigger is declared, whatever its shape, it does not end at the drain, and
     * as "While a clock trigger keeps `run` up" specifies. It arms the clock
     * after `run.start`, fires each occurrence as `fireOccurrence` says, and, while it holds
     * no claim, polls the board every `clock.poll` milliseconds: each poll fires the pull trigger,
     * and the next fires that long after it settles, unless it claimed a card, which ends the idle
     * period. Each settled hand-over goes to `handOver` as it settles: a report as `{ report }`, a
     * firing's failure as `{ failure }`, and, once its pulls have settled, at each drain or where
     * a pull failed or read admission closed, what settled since the previous hand-over as
     * `{ settled }`, `{ status, value }` or `{ status, reason }` in the shapes this run ends on
     * with no clock trigger, a closed admission's value as `pull` answers it; a failure carries as
     * `reached` every card that settled, its failed pulls' cards among them, and as `admission`
     * the closers a pull read. Where the pull the run fires as it starts, or a poll, claims
     * nothing, it is handed over whatever else settled, and its hand-over also carries as `board`
     * what the whole board held as that pull read it, as `boardHeld` answers it (`R-SCHED-151`,
     * `R-SCHED-158`), with `later` where it was a poll and `drain` where the hand-over covers a
     * drain. No pull fired on a slot release carries `board`, nor does what a run ends on where
     * `stop` fired first. It ends only where a
     * hold's closer could not be saved, or once `stop`, an `AbortSignal`, fires: it then polls and
     * fires no more, cancels its timer, pulls at no further slot release, and ends once its claims
     * finish, on what settled since the previous hand-over, in those shapes.
     *
     * A start's kill that failed rejects the run with its failure, before `run.start`.
     */
    run: async ({ handOver = () => {}, stop } = {}) => {
      // A trigger of any shape keeps `run` up; this is the one place that decides it.
      const kept = Object.keys(config.clock?.triggers ?? {}).length > 0;
      // The run's memory of the cards it set aside, which a firing's recovery moves update too.
      const setAsides = setAside(kept);
      told = handOver;
      await killed();
      if (stop?.aborted) return [];
      stop?.addEventListener('abort', () => outage?.rouse());
      let clockStopped = false;
      const ending = () => clockStopped || unsaved !== undefined || stoppedSigns.length > 0 || stop?.aborted === true;
      const active = () => !ending();
      const pending = new Map();
      const clockFailed = (failure) => handOver({ failure });
      const drain = () => {
        try { Promise.resolve(drained(handOver)).catch(clockFailed); }
        catch (failure) { clockFailed(failure); }
      };
      const rememberIssue = (firing, issue) => {
        if (issue !== undefined) firing.issue = Math.max(firing.issue ?? 0, issue);
      };
      const clockOutcome = (name, firing, outcome, issue) => {
        record('trigger.outcome', { name, occurrence: firing.occurrence, outcome, ...(issue === undefined ? {} : { issue }) });
        pending.delete(name);
      };
      const settleReports = () => {
        for (const [name, firing] of pending) {
          if (firing.after !== undefined) continue;
          try { clockOutcome(name, firing, 'abandoned'); }
          catch (refusal) {
            clockFailed(refused(`clock trigger ${name} at ${firing.occurrence} stayed pending, because the event sink refused its abandoned outcome`, refusal));
          }
        }
      };
      const settleFirings = async () => {
        for (const [name, firing] of pending) {
          if (ending()) return;
          try {
            const template = firing.rearmed ? undefined : config.clock?.triggers?.[name]?.card;
            const issue = firing.after === undefined ? undefined
              : await l2.clockCardAfter(name, Date.parse(firing.occurrence), firing.after, template, firing.issue, active, setAsides.placed);
            rememberIssue(firing, issue);
            if (ending()) return;
            clockOutcome(name, firing, issue === undefined ? 'abandoned' : 'card', issue);
          } catch (failure) {
            rememberIssue(firing, failure.issue);
            // A move the board accepted before its record failed still placed the card.
            setAsides.placed(failure.issue, failure.column);
            clockFailed(new Error(`clock trigger ${name} at ${firing.occurrence} stayed pending: ${failure.message}`, { cause: failure }));
          }
        }
      };
      // Pulls can arrive while a firing awaits the forge. Neither scans nor firings may overlap it.
      let clockWork;
      const serialized = (act) => {
        const guarded = () => ending() ? undefined : act();
        const next = clockWork === undefined ? Promise.resolve(guarded()) : clockWork.then(guarded);
        const done = next.catch(() => {});
        clockWork = done;
        done.then(() => { if (clockWork === done) clockWork = undefined; });
        return next;
      };
      let settlementQueued = false;
      let settlement;
      const settlePending = () => {
        if (ending() || pending.size === 0) return;
        if (!settlementQueued) {
          settlementQueued = true;
          settlement = serialized(async () => {
            settlementQueued = false;
            await settleFirings();
          });
        }
        return kept ? undefined : settlement;
      };
      /**
       * The start's read of the record, whatever the clock declares: it arms each declared trigger
       * and settles each `report` firing found pending, answering each armed trigger's `{ armed,
       * fired }` for the clock, and the instant the start read the record as `started`.
       */
      const starting = () => {
        const armings = new Map();
        const started = now();
        let held;
        try { held = triggerRecord(readRecord); }
        catch (failure) {
          clockFailed(new Error(`no clock trigger arms or fires in this run, because the event record could not be read: ${failure.message}${failure.cause ? `: ${failure.cause.message}` : ''}`, { cause: failure }));
          return { armings, started };
        }
        const fresh = [];
        for (const [name, { interval, anchor }] of Object.entries(config.clock?.triggers ?? {})) {
          const was = held.get(name) ?? { fired: -Infinity };
          if (was.armed === undefined || was.interval !== interval || was.anchor !== anchor) {
            try { record('trigger.armed', { name, interval, anchor }); }
            catch (refusal) {
              clockFailed(refused(`clock trigger ${name} fires nothing in this run, because the event sink refused its arming`, refusal));
              continue;
            }
            fresh.push(name);
          }
          armings.set(name, { armed: was.armed, fired: was.fired });
        }
        // An arming's instant is its event's `ts`, which the record holds once the sink has written it.
        if (fresh.length > 0) {
          let armed;
          try { armed = triggerRecord(readRecord); } catch { armed = new Map(); }
          const fallback = now();
          for (const name of fresh) armings.get(name).armed = armed.get(name)?.armed ?? fallback;
        }
        for (const [name, { pending: firing }] of held) if (firing !== undefined) pending.set(name, { ...firing, rearmed: firing.rearmed || fresh.includes(name) });
        settleReports();
        return { armings, started };
      };
      record('run.start', { concurrency });
      idle = false;
      const failures = [];
      const reached = [];
      const notices = [];
      const memory = kept ? undefined : invocationMemory ?? { actions: new Set(), deferred: new Set(), barred: new Set() };
      let closed;
      const atStart = starting();
      // Report catch-ups precede the first pull; a card's I/O releases it to proceed independently.
      let releasePull;
      const cardWork = new Promise((resolve) => { releasePull = resolve; });
      /** One occurrence's firing, answering whether it settled the occurrence. */
      const fireOccurrence = ({ name, occurrence }) => serialized(async () => {
        const at = new Date(occurrence).toISOString();
        const template = config.clock.triggers[name].card;
        if (template !== undefined || pending.has(name)) {
          releasePull();
          if (pending.size > 0) await settleFirings();
        }
        if (ending() || pending.has(name)) return false;
        let after;
        try { if (template !== undefined) after = await l2.clockCardNumber(); }
        catch (failure) {
          clockFailed(new Error(`clock trigger ${name} at ${at} could not read its newest number: ${failure.message}`, { cause: failure }));
          return false;
        }
        if (ending()) return false;
        try { record('trigger', { trigger: 'clock', name, occurrence: at, ...(after === undefined ? {} : { after }) }); }
        catch (refusal) {
          clockFailed(refused(`clock trigger ${name} at ${at} did not start, because the event sink refused its firing start`, refusal));
          return false;
        }
        if (ending()) return false;
        if (template !== undefined) {
          const firing = { occurrence: at, after };
          pending.set(name, firing);
          try {
            const issue = await l2.openClockCard(name, occurrence, template, active, setAsides.placed);
            rememberIssue(firing, issue);
            if (ending()) return;
            clockOutcome(name, firing, 'card', issue);
          } catch (failure) {
            rememberIssue(firing, failure.issue);
            // A move the board accepted before its record failed still placed the card.
            setAsides.placed(failure.issue, failure.column);
            clockFailed(new Error(`clock trigger ${name} at ${at} stayed pending: ${failure.message}`, { cause: failure }));
          }
          return true;
        }
        let report;
        let failure;
        try { report = deriveReport(state); }
        catch (thrown) { failure = thrown; }
        try { record('trigger.outcome', { name, occurrence: at, outcome: failure ? 'failed' : 'job' }); }
        catch (refusal) {
          pending.set(name, { occurrence: at });
          clockFailed(refused(`clock trigger ${name} at ${at} stayed pending, because the event sink refused its outcome`, refusal));
          return true;
        }
        if (failure) clockFailed(new Error(`clock trigger ${name} at ${at}: ${failure.message}`, { cause: failure }));
        else handOver({ report });
        return true;
      });
      const fire = (polling) => trigger(() => (kept && ending() ? undefined : fire()), undefined, setAsides, settlePending, { ...polling, carry: true, memory, ...(kept && drained !== undefined && { drained: drain }) }).then((each) => {
        reached.push(...(Array.isArray(each) ? each : each.reached));
        if (Array.isArray(each)) return;
        // A poll while partly busy hands over its failures, and neither a closer nor the board.
        if (polling?.due === undefined) closed = each.admission;
        // A closed pull's notices are its failures to report, a made write's refused record among
        // them, so the run passes each on to its caller rather than ending with `reached` alone.
        if (kept) notices.push(...(each.notices ?? []));
        else failures.push(...(each.notices ?? []).map(noticeFailure));
      }, (failure) => {
        failures.push(failure);
        // Every failed pull retains the cards it settled beside its failure.
        reached.push(...(failure.reached ?? []));
        if (failure.admission !== undefined && polling?.due === undefined) closed = failure.admission;
      });
      /** What settled since the previous hand-over, which it takes, in the shapes the run ends on. */
      // Every accumulator is taken whatever the answer, so nothing waits for a later hand-over.
      const since = () => {
        const failed = failures.splice(0);
        const cards = reached.splice(0);
        if (!kept) cards.sort((one, other) => reachedOrder.get(one) - reachedOrder.get(other));
        const told = notices.splice(0);
        const admitted = closed;
        closed = undefined;
        if (failed.length > 0) {
          return { status: 'rejected', reason: Object.assign(new AggregateError(failed, `${failed.length} of the pulls this run fired failed`), { reached: cards, ...(admitted && { admission: admitted }), ...(told.length > 0 && { notices: told }) }) };
        }
        return { status: 'fulfilled', value: admitted ? { admission: admitted, reached: cards, notices: told } : cards };
      };
      const ended = () => {
        const { status, value, reason } = since();
        // With no clock trigger, the failure keeps the empty `reports` and `handoffs` the run has
        // always answered beside `reached`.
        if (status === 'rejected') throw kept ? reason : Object.assign(reason, { reports: [], handoffs: [] });
        return value;
      };
      /**
       * A run with no clock trigger: its first pull, and each a slot release fires. Where
       * `clock.poll` is declared, it also polls `poll` ms after the last poll's reads and claims
       * ended, while it holds a claim and a slot is free. It ends once every pull it fired has
       * settled, and waits for no poll that is not yet due.
       */
      const untilDrained = async () => {
        if (config.clock?.poll === undefined) return fire();
        // The polls whose pulls have not settled.
        const polls = new Set();
        const due = () => !ending() && partly();
        const polled = () => new Promise((resolve) => {
          if (!due()) return resolve(true);
          const pull = fire({ poll: true, due, taken: () => resolve(true) });
          polls.add(pull);
          pull.then(() => { polls.delete(pull); resolve(true); });
        });
        const wakes = clockWakes(config.clock, clock, { polled });
        wakes.poll();
        try {
          await fire();
          // A card a poll claimed may still be in work, and polls go on beside it.
          for (const pull of polls) await pull;
        } finally {
          await wakes.stop();
        }
      };
      if (!kept) {
        await untilDrained();
        // Through an outage, a pull at each interval until one reaches the Service.
        while (missing && !ending()) {
          await outage.rest();
          if (!ending()) await untilDrained();
        }
        return ended();
      }
      let finish;
      const finished = new Promise((resolve) => { finish = resolve; });
      // The pulls in flight that no slot release fired: the first, and each poll's.
      let flying = 0;
      let handed = drains;
      // What the first pull or a poll read of the board, where it claimed nothing, until it is
      // handed over (`R-SCHED-151`, `R-SCHED-158`). No two of those pulls overlap.
      let opening;
      /** A first or polled pull's end, with all it claimed: hands over, or ends the run. Answers whether `run` goes on. */
      const settled = () => {
        flying -= 1;
        if (ending()) {
          finish();
          return false;
        }
        const drain = drains > handed;
        if (drain || failures.length > 0 || closed !== undefined || notices.length > 0 || opening !== undefined) {
          handed = drains;
          handOver({ settled: since(), ...(opening && { ...opening, ...(drain && { drain }) }) });
          opening = undefined;
        }
        return true;
      };
      const pulled = (polling) => {
        flying += 1;
        return fire(polling).then(settled);
      };
      /** One poll: settles once it has claimed a card, or once it has settled claiming none, answering whether to poll again. */
      const polled = () => new Promise((resolve) => {
        let claimed = false;
        pulled({ poll: true, taken: (count, held) => {
          if (held !== undefined) opening = { board: held, later: true };
          if (count === 0) return;
          claimed = true;
          resolve(false);
        } }).then((going) => {
          if (!claimed) resolve(going);
          else if (going) wakes.poll();
        });
      });
      const wakes = clockWakes(config.clock, clock, { fire: fireOccurrence, polled }, atStart);
      const stopped = () => {
        clockStopped = true;
        wakes.stop();
        if (flying === 0) finish();
      };
      try {
        stop?.addEventListener('abort', stopped, { once: true });
        if (stop?.aborted) stopped();
        await Promise.race([wakes.started, cardWork]);
        if (!ending()) pulled({ taken: (count, held) => { opening = held && { board: held }; } }).then((going) => { if (going) wakes.poll(); });
        await wakes.started;
        await finished;
      } finally {
        clockStopped = true;
        stop?.removeEventListener('abort', stopped);
        const stopping = wakes.stop();
        await clockWork;
        await stopping;
      }
      return ended();
    },
  };
}
