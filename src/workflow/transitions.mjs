// ABOUTME: L2's column changes: which column a card moves to when L3 claims it or hands L2 its
// dispatch's outcome, the move itself through the forge adapter's item-write side, and its event.

import { worktreeTopic } from '../config/validate.mjs';
import { FIXED_LABELS, judgeRole, roleTimeout } from '../config/validate.mjs';
import { topicFor, SCRATCH_REFUSED, WORKSPACE_REFUSED } from '../execution/workspace.mjs';
import { LINE_DELETED, LINE_MOVED } from '../execution/workspace.mjs';
import { readSide, repositoryReads } from '../substrate/forge/read.mjs';
import { itemWriteSide } from '../substrate/forge/item-write.mjs';
import { repositoryWriteSide } from '../substrate/forge/repository-write.mjs';
import { withoutHome } from '../substrate/home-path.mjs';
import { NOT_STARTED } from '../substrate/process.mjs';
import { EVENT_REFUSED } from '../substrate/process.mjs';
import { escalationDestination, LOOP_CAUSES, makerEscalation, makerNote, reasonNaming, routedBefore, routingComment, escalationRoleInstruction, unreadNotes, workLines, leftWords, refusedWords } from './escalation.mjs';
import { answerFacts, answeredEscalations, answeredInstruction, readAnswers, recordAnswers, timelineOf } from './escalation.mjs';
import { acceptanceItems } from './form-check.mjs';
import { GATE_CONTEXT } from './gate.mjs';
import { acceptanceDigest, evidenceDigest, readMarkers, setAsideComment } from './marker.mjs';
import { pullRequestsFrom } from './facts.mjs';
import { statusNotice } from './status-issue.mjs';
import { kindOf, providerOf, routeOf, tierOf, recordingHalt } from './next-action.mjs';
import { composeClockMark, carriesClockMark } from './clock-mark.mjs';
import { clockAuthor } from './clock-mark.mjs';
import { escalationStatus } from './next-action.mjs';
import { firstAbove } from './first-above.mjs';

/**
 * L2's answer for `outcome`, how the dispatch of `role` for card `card` settled, before L2 reads the
 * forge for it: a `hold` where its provider stopped it at a usage limit (`R-FAIL-9`), naming the
 * card, the role, the dispatch, the `provider` and `resetsAt`, the time the limit resets where the
 * CLI gave one, and otherwise nothing. L1's result carries the limit whether the outcome fulfilled
 * or a refused record rejected it.
 */
export function usageLimitAnswer(card, role, outcome) {
  const limit = (outcome.status === 'fulfilled' ? outcome.value : outcome.reason?.result)?.usageLimit;
  return limit === undefined ? undefined : { action: 'hold', card: card.number, role, dispatch: outcome.dispatch, limit };
}

/**
 * L2's answer whether `outcome`, how a dispatch settled, is evidence that its provider's usage limit
 * has reset: `{ provider }` where it started, exited within its time and met no usage limit
 * (`R-SCHED-178`), and otherwise nothing, since L1 reads no limit from a dispatch that never started
 * or ran past its time.
 */
export function limitCleared(outcome) {
  const result = outcome.status === 'fulfilled' ? outcome.value : outcome.reason?.result;
  return result?.provider === undefined || result.timedOut || result.usageLimit !== undefined ? undefined : { provider: result.provider };
}

/**
 * Each change L2 makes to a card's column, by its cause, as the column keys it leaves and enters.
 * Only `created`, for a card L2 opens from a clock firing, enters `ready` in code.
 */
const CHANGES = {
  created: { to: 'ready' },
  claimed: { from: 'ready', to: 'coding' },
  redone: { from: 'review', to: 'coding' },
  returned: { from: 'coding', to: 'review' },
  sound: { from: 'review', to: 'owner' },
  continued: { from: 'review', to: 'coding' },
  continuedFromOwner: { from: 'owner', to: 'coding' },
  rejudged: { from: 'owner', to: 'review' },
  merged: { from: 'review', to: 'done' },
  mergedFromOwner: { from: 'owner', to: 'done' },
  conflicted: { from: 'review', to: 'coding' },
  conflictedFromOwner: { from: 'owner', to: 'coding' },
  escalated: { to: 'owner' },
};

/**
 * How many events a forge write's failure names as unrecorded, and each with its fields and the
 * sink's error, as a report of a write the forge made names them. A write side marks such a failure `made` where
 * the forge took the write and only its record was refused (`ARCHITECTURE.md`, "L0's call events").
 */
export const unrecordedNamed = ({ unrecorded }) => `${unrecorded.length} L0 event(s) went unrecorded: ${unrecorded
  .map(({ event, cause, ...fields }) => `${event} ${JSON.stringify(fields)}: ${cause?.message ?? cause}`).join('; ')}`;

/**
 * The report of `what`, a forge write the forge made, whose record the sink refused as `failure`
 * names, followed by `also`, any further event that went unrecorded.
 */
const madeUnrecorded = (what, failure, also = '') => new Error(`${what}, and the event sink refused to record it: ${unrecordedNamed(failure)}${also}`, { cause: failure });

/** The causes of a refused merge that pass without a person, beside unknown mergeability and the gate's own check: a later pull reads the card again. */
const PASSING = ['head moved', 'base modified', 'conflict', 'pending'];

/** The changes L2's `move` answers make, each the one change from its column to the column the answer names. */
const MOVES = ['returned', 'sound', 'rejudged', 'merged', 'mergedFromOwner'];

/**
 * The `code` of the failure `settled` rejects with where a maker exited 0 and L2 left the card in
 * coding for what the forge holds, so its caller tells it from a refused event or a failed read
 * without reading the message. The failure carries the facts L2 read as `facts`.
 */
export const REVIEW_WITHHELD = 'REVIEW_WITHHELD';

/**
 * L2's column changes on the board `config` names, each recorded through `sink`. `items` is the
 * forge adapter's item-write side for that board, whose move L2 hands an `L0` emitter it opens
 * from `sink`, and a test passes the fake board's operations in its place, or `send` in place of
 * the runners' spawn. `reads` is the forge adapter's repository reads (`repositoryReads`), by which
 * L2 settles a maker's outcome when injected. `cardReads(card, dispatch)` builds a reader under
 * that card and optional dispatch, defaulting to the injected `reads` or the repository read side.
 * Maker settlement and refused-merge reads use it. `roleReads(card, dispatch)` supplies the
 * contextual reader for a completed escalation role. `board` is the read side's board reads, by
 * which L2's notice finds where the status issue stands on the board. `answers`, where the verb
 * hands it, reads the event record, by which L2 records an owner's answer it first reads in the
 * reads it makes after a maker and where L3 composes a maker (`composed`).
 */
export function columnChanges({
  config, sink, send, items = itemWriteSide({ repo: config.repo, project: config.board.project }, { send }),
  repositoryWrites,
  roleReads = (card, dispatch) => repositoryReads({ ...config.board, repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0', card, dispatch: dispatch ?? null }) }),
  reads,
  cardReads = (card, dispatch) => reads ?? repositoryReads({ ...config.board, repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0', card, dispatch }) }),
  board = readSide({ ...config.board, repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0' }) }),
  answers,
}) {
  const { columns } = config.board;
  const topic = worktreeTopic(config);
  const repositoryFor = (card) => repositoryWrites ?? repositoryWriteSide({ repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0', card: card.number }) });

  /**
   * Appends `card`'s transition event, or fails naming the card, both columns and the sink's
   * error. When Rigger has acted and cannot record it, it fails loudly and the event stays
   * missing, by the owner's ruling (#220; #277): written later, it would carry the wrong time.
   * Starting no further work is L3's halt, not L2's, so L2 keeps no note of the missing event.
   */
  const record = (card, transition, context = {}) => {
    try {
      sink.emitter({ layer: 'L2', card: card.number, ...context }).emit('transition', transition);
    } catch (refusal) {
      const { from, to } = transition;
      throw new Error(`card #${card.number} moved ${from === undefined ? `to ${to} (${columns[to]})` : `from ${from} to ${to}`}, and the event sink refused to record it: ${refusal.message}`, { cause: refusal });
    }
  };

  /**
   * Moves `card` for `cause`, then records the move as one `transition` event, and answers the
   * column the board accepted, as L3's memory of set-aside cards takes it ("Cards this run set
   * aside"). A move the board
   * refuses is recorded as nothing, and its caller is told which card and column it was. A move the
   * item-write side marks made still records its transition, and rejects naming the card, both
   * columns and each event that went unrecorded. Either rejection after the board accepted the move
   * carries that column as `column`. The move
   * is handed an `L0` emitter L2 opens from `sink` under the card, so every kill L0 makes in it is
   * recorded with the card's number.
   */
  const change = async (card, cause, fields = {}, given = {}) => {
    const { from: declaredFrom, to } = CHANGES[cause];
    const from = cause === 'escalated' ? Object.keys(columns).find((key) => columns[key] === card.column) : declaredFrom;
    const context = cause === 'escalated' || cause === 'created' ? { dispatch: null } : given;
    const transitionFields = { ...(from === undefined ? {} : { from }), to, cause, ...fields };
    try {
      await items.moveItem(card.id, columns[to], sink.emitter({ layer: 'L0', card: card.number, ...context }));
    } catch (refusal) {
      if (!refusal.made) throw new Error(`card #${card.number}'s move ${from === undefined ? '' : `from ${from} `}to ${to} (${columns[to]}) was refused: ${refusal.message}`, { cause: refusal });
      // The board took the move, so its transition is still recorded where the sink takes it (`R-RECORD-6`).
      let transition = '';
      try {
        record(card, transitionFields, context);
      } catch (unrecorded) {
        transition = `; its transition went unrecorded too: ${unrecorded.cause.message}`;
      }
      throw Object.assign(madeUnrecorded(`card #${card.number} moved ${from === undefined ? `to ${to} (${columns[to]})` : `from ${from} to ${to}`}`, refusal, transition), { column: columns[to] });
    }
    try {
      record(card, transitionFields, context);
      let history;
      try {
        history = await cardReads(card.number, context.dispatch).readIssueHistory(card.number);
      } catch (failure) {
        if (failure.code === EVENT_REFUSED) throw failure;
        return columns[to];
      }
      const revisions = history.revisions.length === 0
        ? [{ editedAt: history.opened.at, editor: history.opened.by, deleted: false, body: history.body }] : history.revisions;
      const author = revisions[0].deleted ? undefined : clockAuthor(revisions[0].body);
      note(card, 'acceptance.history', {
        opened: history.opened,
        revisions: revisions.map(({ editedAt, editor, deleted, body }) => ({ editedAt, editor, deleted,
          ...(!deleted && { digest: acceptanceDigest(body), items: acceptanceItems(body).length }) })),
        ...(author === undefined ? {} : { author }),
      }, context);
    } catch (unrecorded) {
      throw Object.assign(unrecorded, { column: columns[to] });
    }
    return columns[to];
  };

  /**
   * Appends `event`, carrying `fields`, under `card`, or fails naming the card, what the event
   * said and the sink's error.
   */
  const note = (card, event, fields, context = {}) => {
    try {
      sink.emitter({ layer: 'L2', card: card.number, ...context }).emit(event, fields);
    } catch (refusal) {
      throw recordingHalt(`card #${card.number}: ${fields.reason ?? event}, and the event sink refused to record it: ${refusal.message}`, refusal);
    }
  };

  /**
   * Leaves `card` in coding after a maker exited 0, because `why`: records a `review.withheld`
   * event under the card saying why, and tells its caller the card and why, with the `facts` L2
   * read, as a `REVIEW_WITHHELD` failure.
   */
  const withheld = (card, why, facts, fields = {}, context = {}) => {
    note(card, 'review.withheld', { reason: why, ...fields }, context);
    throw Object.assign(new Error(`card #${card.number} stays in coding: ${why}`), { code: REVIEW_WITHHELD, facts });
  };

  /**
   * L3 hands over `next`, L2's `move` answer for `card` at the pull, unread: the card moves from
   * its column to the column the answer names, by the one change L2 makes between them. A move
   * L2 makes no change for is refused, naming the card and both columns, and nothing moves. It
   * answers the column, as `change` does. Where `next.setAside` says what a set-aside comment is
   * to say, L2 posts it, reads the pull request's comments once, and moves the card only where that
   * read shows it. Otherwise it rejects, naming the card, and L3 sets the card aside, so the run
   * posts no second one while it skips the card.
   */
  const moved = async (card, next) => {
    const from = Object.keys(columns).find((key) => columns[key] === card.column);
    const cause = MOVES.find((each) => CHANGES[each].from === from && CHANGES[each].to === next.to);
    if (cause === undefined) throw new Error(`card #${card.number} has no move from ${from ?? card.column} to ${next.to}`);
    if (next.setAside !== undefined) {
      const { waits, failure } = await shownAfter(card, next.setAside, cardReads(card.number, next.setAside.dispatch), true);
      if (waits !== undefined) throw new Error(`card #${card.number} stays in coding: ${waits}`, { cause: failure });
    }
    return change(card, cause);
  };

  /** Posts the set-aside comment `aside` describes on `card`'s pull request, or rejects naming the card and the refusal. */
  const postSetAside = async (card, aside) => {
    const what = `card #${card.number}'s set-aside comment on pull request #${aside.pull}`;
    try {
      await repositoryFor(card).postComment(aside.pull, setAsideComment(aside));
    } catch (refusal) {
      if (refusal.made) throw Object.assign(madeUnrecorded(`${what} was posted`, refusal), { made: true });
      throw Object.assign(new Error(`${what} was refused: ${refusal.message}`, { cause: refusal }), { code: refusal.code });
    }
  };

  /** Why `comments`, a settled read of a pull request's comments, does not show the set-aside comment `aside` describes, or undefined where it does. */
  const unshown = (comments, aside) => {
    if (comments.status !== 'fulfilled') return `pull request #${aside.pull}'s comments could not be read: ${comments.reason?.message}`;
    return readMarkers(comments.value, { ...aside, count: 0 }).answeredBy.includes(aside.dispatch) ? undefined : `pull request #${aside.pull} does not show its set-aside comment yet`;
  };

  /**
   * Posts the set-aside comment `aside` where `post` says to, then reads the pull request's comments
   * once through `reading`, whatever the forge answered, since a post that failed may have landed.
   * Answers `{ comments }`, the settled read, where it shows the comment, and otherwise `{ waits,
   * failure, refused }`: why it does not, and whether the forge refused the post.
   */
  const shownAfter = async (card, aside, reading, post) => {
    let refusal;
    if (post) {
      try {
        await postSetAside(card, aside);
      } catch (failure) {
        // What the sink refused to record is never tried again as if the forge had failed.
        if (failure.made || failure.code === EVENT_REFUSED) throw failure;
        refusal = failure;
      }
    }
    const [comments] = await Promise.allSettled([reading.readComments(aside.pull)]);
    const hidden = unshown(comments, aside);
    if (hidden === undefined) return { comments };
    if (comments.reason?.code === EVENT_REFUSED) throw comments.reason;
    return { waits: refusal === undefined ? hidden : `${refusal.message}; ${hidden}`, failure: refusal ?? comments.reason, refused: refusal !== undefined };
  };

  /**
   * Whether an earlier maker of `card` changed only the description at the head and acceptance of
   * `round`, on whichever pull request (`R-LOOP-40`), by the `review.described` events and by
   * `commented`, the makers the set-aside comments on this one name. L2 asks before it records the
   * settling maker's own. Once the owner has answered an escalation, a maker counts only where the
   * event record holds its `dispatch.end` after the first `escalation.answers` naming the latest
   * answer. With no earlier maker it reads no timeline, since no answer could change that.
   */
  const describedBefore = async (card, reading, round, commented) => {
    const events = answers?.() ?? [];
    const recorded = events.filter((event) => event.card === card.number && event.layer === 'L2' && event.event === 'review.described'
      && ['head', 'digest'].every((key) => event[key] === round[key])).map(({ dispatch }) => dispatch);
    const makers = [...recorded, ...commented];
    if (makers.length === 0) return false;
    const timeline = await timelineOf(reading, card.number);
    const escalations = timeline === null ? [] : answeredEscalations(timeline);
    if (escalations.length === 0) return true;
    const { answerAt } = answerFacts(escalations, events, card.number);
    return events.some((event, at) => at > answerAt && event.layer === 'L1' && event.event === 'dispatch.end' && makers.includes(event.dispatch));
  };

  /**
   * What `card`'s continuing maker `dispatch`, exiting 0 at `head`, the head it was given, did to the
   * description of its pull request, `facts` holding what the settle's read showed. `startBody` is the
   * digest `composed` answered before the maker started. `setAsidePosted` is what the last such answer
   * of this settle held: undefined until `review.described` is recorded for the maker, then whether
   * the forge took the set-aside comment, so neither the descriptions are compared nor a comment the
   * forge took is posted again. `last` is whether this is the settle's last read. It answers one of:
   * - `{ same: true }`, where the description is the one the maker started from (`R-LOOP-36`);
   * - `{ repeated: true }`, where an earlier maker did the same here (`R-LOOP-40`);
   * - `{ waits, setAsidePosted }`, where a read failed, or the forge refused the comment or does not
   *   show it yet, `waits` saying which;
   * - `{ comments }`, the settled read that shows the set-aside comment L2 posted (`R-LOOP-33`).
   */
  const description = async (card, reading, { facts, head, startBody, dispatch, setAsidePosted, last }) => {
    const pull = facts.open[0].number;
    const round = { card: card.number, pull, head, digest: acceptanceDigest(card.body), dispatch };
    const waits = (why, failure, posted = setAsidePosted) => {
      // What the sink refused to record is never tried again as if the forge had failed.
      if (failure?.code === EVENT_REFUSED) throw failure;
      return { waits: why, setAsidePosted: posted };
    };
    if (setAsidePosted === undefined) {
      if (startBody === undefined) return { same: true };
      const [body] = await Promise.allSettled([reading.readPullRequestBody(pull)]);
      if (body.status === 'rejected') return waits(`pull request #${pull}'s description could not be read after its maker exited: ${body.reason?.message}`, body.reason);
      if (evidenceDigest(body.value) === startBody) return { same: true };
    }
    const { comments } = facts;
    if (comments.status !== 'fulfilled') return waits(unshown(comments, round), comments.reason);
    const { kind } = kindOf({ ...card, labels: card.labels ?? [] }, config.kinds ?? {}, config.epicLabel);
    const aside = { ...round, judges: config.kinds[kind].judges.map(judgeRole) };
    let posted = setAsidePosted;
    if (posted === undefined) {
      const [before] = await Promise.allSettled([describedBefore(card, reading, round, readMarkers(comments.value, { ...round, count: 0 }).answeredBy)]);
      if (before.status === 'rejected') return waits(`whether an earlier maker of card #${card.number} changed only the description could not be read: ${before.reason?.message}`, before.reason);
      if (before.value) return { repeated: true };
      // Recorded before the comment, so a later run finishes a comment or a move that did not land.
      note(card, 'review.described', { pull, head, digest: round.digest, judges: aside.judges }, { dispatch });
      posted = false;
    }
    if (unshown(comments, round) === undefined) return { comments };
    // L0 does not say whether a post that failed landed, so only the last read of the settle tries one again.
    const post = !posted && (setAsidePosted === undefined || last);
    const shown = await shownAfter(card, aside, reading, post);
    if (shown.waits !== undefined) return waits(shown.waits, shown.failure, posted || (post && !shown.refused));
    return { comments: shown.comments };
  };

  /** Records the destination and evidence before either escalation write. */
  const recordEscalation = (card, next) => {
    const evidence = {
      category: next.category, reason: next.reason, raiser: next.raiser ?? 'loop',
      ...(next.item === undefined ? {} : { item: next.item }),
      ...Object.fromEntries(['class', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused', 'destination', 'route', 'reads', 'elapsedMs'].filter((key) => next[key] !== undefined).map((key) => [key, next[key]])),
    };
    try {
      sink.emitter({ layer: 'L2', card: card.number, dispatch: next.dispatch ?? null }).emit('review.escalate', evidence);
    } catch (refusal) {
      throw new Error(`card #${card.number}'s escalation in category ${next.category} was refused: review.escalate could not be recorded: ${refusal.message}`, { cause: refusal });
    }
    return evidence;
  };

  /** Why a maker that exited `exit` left the forge holding nothing of its line of work `line`. */
  const heldNothing = (card, exit, line) => `card #${card.number}'s maker exited ${exit}, and the forge holds no branch of its line of work ${line}, and no open or merged pull request from it`;

  /**
   * Both exit-time reads of `card`'s line of work, `pullsRead` making the pull requests', as
   * `Promise.allSettled` records each, and the `makerWork` they show, with presence surviving the
   * other read's failure.
   */
  const lineWork = async (card, reading, pullsRead) => {
    const line = topicFor(topic, card.number);
    const [branch, pulls] = await Promise.allSettled([
      Promise.resolve().then(() => reading.readBranches([line])),
      Promise.resolve().then(() => pullsRead(line)),
    ]);
    const present = (branch.status === 'fulfilled' && branch.value[line] === true)
      || (pulls.status === 'fulfilled' && ['open', 'merged'].some((state) => pulls.value[state].length > 0));
    const makerWork = present ? 'present' : [branch, pulls].every(({ status }) => status === 'fulfilled') ? 'absent' : 'unreadable';
    return { line, branch, pulls, makerWork };
  };

  /** What `card`'s maker left on the forge at its non-zero `exit`, as `lineWork` reads it, rejecting where a read failed. */
  const failedMakerWork = async (card, exit, reading, noClock, earlier = [], pullFailure) => {
    const { line, branch, pulls, makerWork } = await lineWork(card, reading,
      (from) => pullFailure === undefined ? pullRequestsFrom(card.number, from, reading, false) : Promise.reject(pullFailure));
    const failures = [...earlier, ...[branch, pulls].flatMap((outcome, at) => outcome.status === 'fulfilled' ? []
      : [new Error(`card #${card.number}'s ${at === 0 ? 'branch' : 'pull requests'} could not be read after its maker exited ${exit}: ${outcome.reason.message}`, { cause: outcome.reason })])];
    if (failures.length > 0) throw Object.assign(new AggregateError(failures, failures.map(({ message }) => message).join('; ')), { makerWork });
    if (makerWork === 'present') return noClock ? { makerWork: 'present' } : undefined;
    return { action: 'set-aside', makerWork: 'absent', reason: heldNothing(card, exit, line) };
  };

  /**
   * Open the due firing's card, add it to the board and place it in Ready, handing `placed` its
   * number and the column the board accepted. A placing rejected after the board accepted it
   * carries that column as `column`, beside the issue as `issue`.
   */
  const openClockCard = async (name, occurrence, template, active = () => true, placed = () => {}) => {
    if (!active()) return undefined;
    const author = (template.author ?? 'owner').replace(/\n/g, '\\n').replace(/\r/g, '\\r');
    const body = `${composeClockMark(name, occurrence)}\n\n**Author:** ${author}\n\n## Acceptance\n\n${template.acceptance}`;
    const writes = repositoryWrites ?? repositoryWriteSide({ repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0' }) });
    let number;
    try {
      number = await writes.openIssue(template.title, body, ...template.labels);
    } catch (refusal) {
      if (refusal.made) {
        const what = `clock trigger ${name} at ${new Date(occurrence).toISOString()} opened issue #${refusal.made.answer}: ${refusal.message}`;
        throw Object.assign(refusal.unrecorded === undefined ? new Error(what, { cause: refusal }) : madeUnrecorded(what, refusal), { issue: refusal.made.answer });
      }
      throw new Error(`clock trigger ${name} at ${new Date(occurrence).toISOString()} could not open its card: ${refusal.message}`, { cause: refusal });
    }
    try {
      if (!active()) return number;
      let id;
      try {
        id = await items.addIssue(number, sink.emitter({ layer: 'L0', card: number }));
      } catch (refusal) {
        if (refusal.made) throw madeUnrecorded(`issue #${number} was added to the board`, refusal);
        throw new Error(`opened issue #${number}'s board add was refused: ${refusal.message}`, { cause: refusal });
      }
      if (!active()) return number;
      placed(number, await change({ number, id }, 'created'));
    } catch (failure) {
      throw Object.assign(failure, { issue: number });
    }
    return number;
  };

  const changed = {
    /**
     * Whether card `card` carries the escalation label, by a read of its labels now, made under
     * dispatch `dispatch`. A read the forge does not answer with the issue throws.
     */
    carriesEscalation: async (card, dispatch) => {
      const issue = await cardReads(card, dispatch).readIssue(card);
      if (issue === null) throw new Error(`the forge answered no issue #${card}, so its labels are unread`);
      return escalationStatus(issue) !== undefined;
    },

    /** The fence the firing records before it opens its card. */
    clockCardNumber: () => (reads ?? cardReads()).readNewestNumber(),
    openClockCard,

    /**
     * Finds the pending firing's card, places an unplaced open one, or opens from its eligible
     * template. Placing one hands `placed` its number and the column the board accepted, and a
     * placing rejected after the board accepted it carries that column as `column`.
     */
    clockCardAfter: async (name, occurrence, after, template, floor = 0, active = () => true, placed = () => {}) => {
      const supplied = reads ?? cardReads();
      const issue = await firstAbove(after, { ...supplied, readNewestNumber: async () => Math.max(floor, await supplied.readNewestNumber()) },
        (candidate) => carriesClockMark(candidate.body, name, occurrence), active);
      if (!active()) return issue?.number;
      if (issue === undefined) return template === undefined ? undefined : openClockCard(name, occurrence, template, active, placed);
      try {
        if (issue.state === 'open') {
          const item = (await board.readItems()).find((each) => each.number === issue.number);
          if (!active()) return issue.number;
          if (item?.column == null) {
            const id = item?.id ?? await items.addIssue(issue.number, sink.emitter({ layer: 'L0', card: issue.number }));
            if (!active()) return issue.number;
            placed(issue.number, await change({ number: issue.number, id }, 'created'));
          }
        }
      } catch (failure) {
        throw Object.assign(failure, { issue: issue.number });
      }
      return issue.number;
    },

    /** L2's notice function for a hold's closer, as `statusNotice` says, its item writes recorded under `L0`. */
    notice: statusNotice({ reads: reads ?? repositoryReads({ ...config.board, repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0' }) }), writes: repositoryWrites ?? repositoryWriteSide({ repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0' }) }), board, items: { addIssue: (number) => items.addIssue(number, sink.emitter({ layer: 'L0' })), moveItem: (id, column) => items.moveItem(id, column, sink.emitter({ layer: 'L0' })) }, columns, sink }),

    /**
     * L3 has claimed `card`, a board item as the forge adapter read it, on `next`, L2's answer for
     * it at the pull, which L3 hands over unread. A card claimed from coding is there already, and
     * is not moved, and so is one claimed for its judges, which stays in review. One otherwise
     * claimed from review is done again from the beginning, and moves to coding, where it shows
     * while it is (`R-WORK-24`). Any other claim is of a ready card, which moves to coding. A card
     * L2 answered as a continuing attempt moves to coding from review or owner by its continuing
     * change, never as `redone`, since its work goes on from what was pushed; from coding it stays.
     * A move answers its column, as `change` does.
     */
    claimed: async (card, next) => {
      if (next?.action === 'continue' && card.column !== columns.coding) {
        return change(card, card.column === columns.owner ? 'continuedFromOwner' : 'continued');
      }
      if (card.column === columns.coding || next?.action === 'judge') return undefined;
      // An answered Owner card's maker starts work from Owner, and a Review card's maker continuing
      // its line of work continues the card (`R-WORK-57`).
      if (card.column === columns.owner) return change(card, 'continuedFromOwner');
      if (next?.from !== undefined && card.column === columns.review) return change(card, 'continued');
      return change(card, card.column === columns.review ? 'redone' : 'claimed');
    },

    moved,

    /**
     * L3's lane hands over `next`, L2's `merge` answer for `card` from its rule run again at the
     * lane: L2 records its digest and governing verdicts before merging the pull request it names
     * at the head it names through the repository-write
     * side. It marks for L3's full re-read a refusal for unknown mergeability, and one naming the
     * gate's own check as failing, pending or with no record, since the gate may not yet have ruled
     * on the newest verdicts (`R-SCHED-171`). It marks as `mayNeedPerson` a refusal in the forge's
     * own words whose cause no later pull may clear without a person (`R-SCHED-173`). It goes by the
     * cause L0 named, and never by those words, so a refusal L0 has no name for is marked. Other answers
     * pass through unread, and a failed call rejects as it did.
     */
    merge: async (card, next) => {
      note(card, 'merge.decided', { pull: next.pull, head: next.head, digest: next.digest, judges: next.verdicts });
      const answer = await repositoryFor(card).mergePullRequest(next.pull, next.head);
      if (answer.outcome !== 'refused') return answer;
      // A refusal that names the gate's check is one for the gate, whatever it names first (`R-SCHED-171`).
      const gate = answer.checks?.find(({ context }) => context === GATE_CONTEXT);
      if (gate !== undefined) Object.assign(answer, gate, { reason: gate.cause });
      // A refusal without the forge's words is L0's own, so its reason is always one L0 names.
      const cause = answer.said === undefined ? answer.reason : answer.cause;
      if (cause === 'unknown') return { ...answer, unknownMergeability: true };
      if (answer.context === GATE_CONTEXT && ['failing', 'pending', 'no record'].includes(cause)) return { ...answer, gateBehind: true };
      return answer.said === undefined || PASSING.includes(cause) ? answer : { ...answer, mayNeedPerson: true };
    },

    /**
     * L3's lane hands over `answer`, what L2's `merge` answered for `card` on `next`, once it has
     * recorded the merge's end. A merge the forge made, or had made already, moves the card to Done
     * from its column, as `moved` moves it. One refused for unknown mergeability, or for the gate's
     * own check (`R-SCHED-171`), leaves the card where it is, with no read of the pull request, for a
     * later invocation to read. Any other refused merge has L2 read the pull request's
     * mergeability, and only that read decides a conflict, never the refusal's reason (the
     * architect's r3 ruling 5): read as conflicting, the card moves to coding, its transition's cause
     * naming the conflict, where its maker continues on the pull request (`R-CONFLICT-1`). Any other
     * refusal leaves the card where it is. A read that fails leaves it there too, and rejects naming
     * the card and the read. A move answers its column, as `change` does.
     *
     * A refusal `merge` marked `mayNeedPerson` comes with `again`, L2's answer from its rule run once
     * more after the merge's end, `card` being the item that read answered. Where `again` is still a
     * merge of `next`'s pull request at its head, the card escalates to the owner, quoting the
     * forge. Where it refuses the card, nothing moves, and it rejects naming the card and that
     * refusal. Any other `again` settles the merge as an unmarked refusal (`R-SCHED-173`).
     */
    mergeEnded: async (card, next, answer, again) => {
      if (['merged', 'already merged'].includes(answer.outcome)) return moved(card, { to: 'done' });
      if (answer.outcome !== 'refused' || answer.unknownMergeability || answer.gateBehind) return undefined;
      if (answer.mayNeedPerson) {
        if (again.action === 'refuse') throw new Error(`card #${card.number}'s merge was refused (${answer.reason}), and L2 refused the card when it read it again: ${again.reason}`);
        if (again.action === 'merge' && again.pull === next.pull && again.head === next.head) {
          return changed.escalated(card, ownerEscalation({ pull: next.pull, head: next.head }, { category: 'ambiguous', reason: refusedMerge(next, answer.said) }));
        }
      }
      let mergeable;
      try {
        mergeable = await cardReads(card.number).readMergeable(next.pull);
      } catch (failure) {
        throw new Error(`card #${card.number}'s merge of pull request #${next.pull} was refused, and L2 could not read its mergeability: ${failure.message}`, { cause: failure });
      }
      return mergeable === 'conflicting' ? change(card, card.column === columns.owner ? 'conflictedFromOwner' : 'conflicted') : undefined;
    },

    /**
     * Posts L2's return comment on its pull request, where the answer holds one, and then its
     * comment on the card's issue, where it holds one, without changing the card's column (`R-LOOP-45`). The pull
     * request's comes first, so a later pull that finds it there and not the issue's posts the
     * issue's alone.
     */
    returned: async (card, next) => {
      const posted = async (where, post) => {
        try {
          await post();
        } catch (refusal) {
          if (refusal.made) throw madeUnrecorded(`card #${card.number}'s return comment on ${where} was posted`, refusal);
          throw new Error(`card #${card.number}'s return comment on ${where} was refused: ${refusal.message}`, { cause: refusal });
        }
      };
      const writes = repositoryFor(card);
      if (next.comment !== undefined) await posted(`pull request #${next.pull}`, () => writes.postComment(next.pull, next.comment));
      if (next.issue !== undefined) await posted(`its issue, for pull request #${next.pull}`, () => writes.postIssueComment(card.number, next.issue));
    },

    /** Posts the route before L3 makes any directory or dispatches the role. */
    routed: async (card, next) => {
      // A judge's two failures are answered with no comment read, so the card's earlier visit is read here (`R-ESCALATE-37`).
      if (next.loopCause === LOOP_CAUSES.judge) {
        const [read] = await Promise.allSettled([cardReads(card.number, next.dispatch ?? null).readIssueComments(card.number)]);
        if (read.status === 'rejected' && read.reason?.code === EVENT_REFUSED) throw read.reason;
        if (read.status === 'rejected' || routedBefore(read.value)) return ownerEscalation(next, {});
      }
      const name = next.destination;
      const declared = config.roles[name];
      const { provider, conflict } = providerOf(card, name, declared, 'escalation');
      if (conflict !== undefined) return ownerEscalation(next, { category: 'ambiguous', reason: conflict });
      const { tier, conflict: tierConflict } = tierOf(card, name, declared, 'escalation');
      if (tierConflict !== undefined) return ownerEscalation(next, { category: 'ambiguous', reason: tierConflict });
      recordEscalation(card, next);
      const writes = repositoryWrites ?? repositoryWriteSide({ repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0', card: card.number, dispatch: next.dispatch ?? null }) });
      try {
        await writes.postIssueComment(card.number, routingComment(next));
      } catch (refusal) {
        if (refusal.made) throw madeUnrecorded(`card #${card.number}'s routing comment was posted`, refusal);
        const reason = `card #${card.number}'s routing comment was refused: ${refusal.message}`;
        note(card, 'escalation.route-refused', { reason }, { dispatch: next.dispatch ?? null });
        throw new Error(reason, { cause: refusal });
      }
      return { ...next, action: 'dispatch', role: { role: name, agent: declared.agent, provider, tier, timeout: roleTimeout(declared), ...escalationRoleInstruction(card, next) } };
    },

    /** Settles the escalation role against the forge under the card's existing claim; a handled move answers its `column`. */
    roleSettled: async (card, next, outcome, { dispatch, firstFailure } = {}) => {
      if (outcome.status === 'rejected' && [WORKSPACE_REFUSED, SCRATCH_REFUSED].includes(outcome.reason?.code)) return ownerEscalation(next, { class: 'card-local', category: 'ambiguous', reason: outcome.reason.message, dispatch });
      if (outcome.status === 'rejected' && outcome.reason?.code === NOT_STARTED) {
        if (firstFailure === undefined) return { action: 'again' };
        return ownerEscalation(next, { class: 'environment', category: 'ambiguous', reason: `role ${next.destination} did not start twice: ${firstFailure.reason.message}; ${outcome.reason.message}`, dispatch });
      }
      if (outcome.status === 'rejected') return undefined;
      const reading = roleReads(card.number, dispatch);
      const [said] = await Promise.allSettled([reading.readIssueComments(card.number)]);
      if (said.status === 'rejected' && said.reason?.code === EVENT_REFUSED) throw said.reason;
      // Unread comments may hold the role's note, so the owner is told, whatever the role's exit (`R-ESCALATE-24`).
      const note = said.status === 'rejected' ? { category: 'ambiguous', reason: `role ${next.destination} exited ${outcome.value.exit}, and its card's issue comments could not be read, so any escalation note it left there is not given here: ${said.reason.message}`, dispatch }
        : makerNote(said.value, dispatch, acceptanceItems(card.body ?? '').length);
      const ended = note ?? (outcome.value.exit === 0 ? undefined : { category: 'ambiguous', reason: `role ${next.destination} exited ${outcome.value.exit}`, dispatch });
      const [read] = await Promise.allSettled([pullRequestsFrom(card.number, next.line ?? topicFor(topic, card.number), reading, false)]);
      // A role's note or failed exit goes to the owner though the pull requests cannot be read (`R-ESCALATE-21`), but never past a refused record (`R-RECORD-9`).
      if (read.status === 'rejected' && (ended === undefined || read.reason.cause?.code === EVENT_REFUSED)) throw read.reason;
      const facts = read.value;
      const { pull: priorPull, head: priorHead, ...route } = next;
      const current = facts === undefined ? next : { ...route, ...(facts.open.length === 1 ? { pull: facts.open[0].number, head: facts.open[0].head } : {}) };
      if (ended !== undefined) return ownerEscalation(current, ended);
      // A card sent here for a judge's two failures is in Review already.
      const column = facts.open.length === 1 && next.loopCause !== LOOP_CAUSES.judge ? await change(card, 'returned', {}, { dispatch: dispatch ?? null }) : undefined;
      // `retake` has a run a clock trigger keeps up leave the card in its later pulls, since no label is coming.
      return { action: 'handled', facts, ...(column === undefined ? {} : { column }), ...(next.loopCause === undefined ? {} : { retake: true }) };
    },

    /**
     * Records the escalation, then comments on its issue, moves to Owner and labels it, answering
     * Owner's column as `change` does. A refused label carries that column as `column`.
     */
    escalated: async (card, next) => {
      const evidence = recordEscalation(card, next);
      const writes = repositoryWrites ?? repositoryWriteSide({ repo: config.repo }, { send, emitter: sink.emitter({ layer: 'L0', card: card.number, dispatch: null }) });
      try {
        await writes.postIssueComment(card.number, escalationComment(card, evidence));
      } catch (refusal) {
        if (refusal.made) throw madeUnrecorded(`card #${card.number}'s escalation issue comment was posted`, refusal);
        throw new Error(`card #${card.number}'s escalation issue comment was refused: ${refusal.message}`, { cause: refusal });
      }
      const column = await change(next.from === undefined ? card : { ...card, column: columns[next.from] }, 'escalated');
      try {
        await writes.addIssueLabel(card.number, FIXED_LABELS.escalated);
      } catch (refusal) {
        if (refusal.made) throw Object.assign(madeUnrecorded(`card #${card.number}'s escalation label ${FIXED_LABELS.escalated} was added`, refusal), { column });
        throw Object.assign(new Error(`card #${card.number}'s escalation label ${FIXED_LABELS.escalated} was refused: ${refusal.message}`, { cause: refusal }), { column });
      }
      return column;
    },

    /**
     * L3 hands over `card`'s maker `outcome` unread, as `Promise.allSettled` records it: a
     * dispatch that ran and recorded its events is fulfilled with L1's result, its exit code
     * `exit` and its output `stdout` and `stderr`. The failure's `code` names three kinds of
     * rejection: a command that never started (`NOT_STARTED`), a refused event
     * (`EVENT_REFUSED`), which may carry the result of a command that ran, and a record that
     * refused a removal after the command ran (`RECORD_REFUSED`), which carries its result. L2
     * moves nothing on a rejection of any kind, and records one that never started as a
     * `maker.failed` event under the card, classed as the environment's, as it classes a step
     * that never started (the architect's ruling 5 on #467).
     *
     * For a fulfilled outcome or a fresh rejected one carrying a nonzero result, the forge's issue
     * comments are read before classifying the exit. A valid
     * note under the maker's dispatch answers an escalation without a move, with any one open pull
     * request and its head read from the line of work. Otherwise the exit code and the forge alone
     * decide, never the output (the owner's ruling on #220, refined by O5 on #467). Anything but
     * zero leaves the card in coding. A continuing maker's plain nonzero exit answers nothing,
     * without reading forge work. A fresh maker's plain nonzero exit reads the branch and pull requests in
     * every state, without review facts. Where it holds no branch and no open or merged pull request, it answers `set-aside`, with a reason
     * naming the card, exit code and line of work; otherwise it answers nothing. Failed reads
     * reject naming each read, carrying absent, present or unreadable work classification for L3.
     * A no-clock settle also carries its successful classification, and an escalation's after a nonzero
     * exit whichever its reads show; a clock-held present answer stays undefined.
     * Zero has L2 read the pull requests from the card's line of work
     * and, where exactly one is open, what L2's judge answer reads of it, as
     * `pullRequestsFrom` reads them. For a continuing attempt, a head other than `expectedHead`
     * answers `waiting` until L3's last read, when L2 withholds review and names both heads.
     * Where that head is `startHead`, the head L3 handed the maker, `description` says what the maker
     * did to the pull request's description, from `startBody` and `setAsidePosted`, which L3 hands
     * back unread. Where the description is as it was, or an earlier maker changed it alone here too,
     * L2 moves nothing and answers a loop-raised `ambiguous` escalation naming the head and `rulings`,
     * the markers L2 handed the maker, unread by L3 (`R-LOOP-32`, `R-LOOP-40`). Where it changed for the
     * first time, the card moves to review once a read shows the set-aside comment (`R-LOOP-33`), and
     * until one does L2 answers `waiting`, or at L3's last read withholds review naming what failed.
     * With exactly one open at the expected head, the card moves to review (`R-WORK-18`),
     * and L2 hands `placed` the column the board accepted, as `change` answers it. A move whose record
     * then failed rejects carrying that column as `column`, as `change` says. L2
     * answers the facts it read, `{ line, open, merged, closed }` with those beside them, to its
     * caller, which hands them back unread to L2's next action (the architect's ruling 3, AQ4). With
     * none open, or more than one, the card stays in coding, and L2 records why and
     * tells its caller the card and why, as `withheld` says. A read that fails leaves it in coding too, and its
     * caller is told the card and the read. A fresh maker's exit 0 with none open, or with the read
     * failing, instead answers a loop-raised `ambiguous` escalation (`R-LOOP-21` to `R-LOOP-24`), as
     * `deliveredNothing` says, naming `workspace` and `tip`, which L3 hands unread for a fresh maker,
     * or `tipUnread`, L1's failure to read that tip. A fresh maker is one handed neither
     * `continuing`, `expectedHead` nor `tipFailure`.
     */
    settled: async (card, outcome, { dispatch, continuing = false, noClock = false, startHead, startBody, rulings = [], expectedHead, tipFailure, tip, tipUnread, workspace, left, lastForgeHead, setAsidePosted, last = false, reads: readCount, elapsedMs, placed = () => {} } = {}) => {
      const exit = outcome?.status === 'fulfilled' ? outcome.value?.exit : outcome?.status === 'rejected' ? outcome.reason?.result?.exit : undefined;
      // A refused recording retains the result of a command that ran; its failure still reaches L3.
      if (outcome?.status === 'rejected' && ((continuing && !noClock) || !Number.isInteger(exit) || exit === 0)) {
        if (outcome.reason?.code === NOT_STARTED) note(card, 'maker.failed', { class: 'environment', reason: outcome.reason.message }, { dispatch });
        return undefined;
      }
      if (!Number.isInteger(exit)) {
        throw new Error(`card #${card.number}'s dispatch outcome is neither a dispatch that ran with an exit code nor one that threw: ${JSON.stringify(outcome)}`);
      }
      const reading = cardReads(card.number, dispatch);
      let comments;
      try {
        comments = await reading.readIssueComments(card.number);
      } catch (failure) {
        const unread = new Error(`card #${card.number}'s issue comments could not be read: ${failure.message}`, { cause: failure });
        if ((noClock || !continuing) && exit !== 0) return failedMakerWork(card, exit, reading, noClock, [unread]);
        throw unread;
      }
      const escalation = makerNote(comments, dispatch, acceptanceItems(card.body ?? '').length);
      if (escalation !== null) {
        let facts;
        try {
          facts = await pullRequestsFrom(card.number, topicFor(topic, card.number), reading);
        } catch (failure) {
          const unread = new Error(`card #${card.number}'s pull requests could not be read for its escalation: ${failure.message}`, { cause: failure });
          if ((noClock || !continuing) && exit !== 0) return failedMakerWork(card, exit, reading, noClock, [], unread);
          throw unread;
        }
        const kinds = config.kinds ?? {};
        const { kind } = kindOf({ ...card, labels: card.labels ?? [] }, kinds, config.epicLabel);
        // An owner's answer can end the card's skip in this run, so L3 is told what bars its next maker (`R-LOOP-19`).
        const work = noClock && exit !== 0 ? { makerWork: (await lineWork(card, reading, () => facts)).makerWork } : {};
        const answer = { ...makerEscalation(escalation, facts), ...work };
        return { ...answer, destination: escalationDestination({ ...answer, escalate: config.escalate, maker: kinds[kind]?.maker, judges: kinds[kind]?.judges, comments }) };
      }
      if (exit !== 0) {
        if (noClock || !continuing) return failedMakerWork(card, exit, reading, noClock);
        return undefined;
      }
      // Where a maker that delivered nothing goes is settled by the card's kind and these comments (`R-ESCALATE-37`).
      // Read only where one is raised, so a settle that raises none reads no kind.
      const route = () => ({ ...routeOf(card, config.kinds ?? {}, config.epicLabel, config.escalate), comments });
      // From here the card carries the maker's notes Rigger could not read, which an escalation raised below names.
      card = { ...card, unread: unreadNotes(comments, dispatch) };
      // L3 hands `expectedHead` or `tipFailure` only for a continuing maker, and `tip` or `tipUnread` only for a fresh one.
      const fresh = !continuing && expectedHead === undefined && tipFailure === undefined;
      // What an escalation for a maker that delivered nothing names: L3's facts and L1's result, unread.
      const delivery = { dispatch, tip, tipUnread, workspace, left, result: outcome.value };
      if (tipFailure !== undefined) withheld(card, `card #${card.number}'s maker exited 0, but L1 could not read the tip of its line of work in the workspace: ${tipFailure.message}`, undefined, {}, { dispatch });
      let facts;
      try {
        facts = await pullRequestsFrom(card.number, topicFor(topic, card.number), reading);
      } catch (failure) {
        if (fresh) {
          const line = topicFor(topic, card.number);
          return deliveredNothing(card, line, `the forge's open pull requests from its line of work ${line} could not be read: ${failure.message}`, delivery, route);
        }
        if (expectedHead === undefined) throw failure;
        withheld(card, failure.message, undefined, {
          ...(lastForgeHead === undefined ? {} : { forgeHead: lastForgeHead }),
          ...(readCount > 1 ? { reads: readCount, elapsedMs } : {}),
        }, { dispatch });
      }
      const { line, open } = facts;
      const observed = expectedHead === undefined ? {} : {
        ...(open.length === 1 ? { forgeHead: open[0].head } : lastForgeHead === undefined ? {} : { forgeHead: lastForgeHead }),
        ...(readCount > 1 ? { reads: readCount, elapsedMs } : {}),
      };
      if (open.length === 0 && fresh) {
        const merged = facts.merged.length === 0 ? '' : `, and it holds merged pull request ${facts.merged.map((pull) => `#${pull.number}`).join(', ')} from it`;
        return deliveredNothing(card, line, `the forge holds no open pull request from its line of work ${line}${merged}`, delivery, route);
      }
      if (open.length === 0) withheld(card, `its maker exited 0, and the forge holds no open pull request from its line of work ${line}`, facts, observed, { dispatch });
      if (open.length > 1) withheld(card, `its maker exited 0, and the forge holds more than one open pull request from its line of work ${line}: ${open.map((pull) => `#${pull.number}`).join(', ')}`, facts, observed, { dispatch });
      if (expectedHead !== undefined && open[0].head !== expectedHead) {
        if (!last) return { waiting: true, forgeHead: open[0].head, ...(setAsidePosted === undefined ? {} : { setAsidePosted }) };
        withheld(card, `card #${card.number}'s maker exited 0 at head ${expectedHead}, but the forge last showed pull request #${open[0].number} at head ${open[0].head}`, facts, observed, { dispatch });
      }
      if (startHead !== undefined && expectedHead === startHead) {
        const described = await description(card, reading, { facts, head: startHead, startBody, dispatch, setAsidePosted, last });
        if (described.waits !== undefined) {
          if (!last) return { waiting: true, forgeHead: open[0].head, setAsidePosted: described.setAsidePosted };
          withheld(card, described.waits, facts, observed, { dispatch });
        }
        const how = described.repeated ? 'changing only its pull request\'s description, as an earlier maker did at this head and acceptance' : 'so it answered nothing';
        if (described.comments === undefined) return ownerEscalation({}, {
          category: 'ambiguous', pull: open[0].number, head: open[0].head, dispatch,
          ...(readCount > 1 ? { reads: readCount, elapsedMs } : {}),
          reason: reasonNaming([`card #${card.number}'s continuing maker exited 0 at head ${startHead}, the head it was given, ${how}.`, ...rulings.map(standingRuling)].join('\n'), card.unread),
        });
        facts = { ...facts, comments: described.comments };
      }
      placed(await change(card, 'returned', observed, { dispatch }));
      // L2 reads the owner's answers before the judges the card is now owed are dispatched; a read
      // that fails leaves them dispatched, ruling before any answer it would have shown, while a
      // first reading the sink refuses to record fails the settle (`R-RECORD-9`).
      if (answers !== undefined) {
        const [timeline] = await Promise.allSettled([reading.readIssueTimeline(card.number)]);
        if (timeline.status === 'fulfilled') readAnswers(timeline.value, card.number, answers, sink);
      }
      // Only a settle that moved the card answers facts, so they also say that its workspace is finished
      // with, at the head `open` holds (`R-WORK-80`).
      return facts;
    },

    /**
     * L3 hands over `maker`, L2's maker answer for `card`, `dispatch`, the id L3 allocated for it,
     * and `expected`, the head of the card's line of work the maker starts from, just before L3
     * dispatches it. L2 makes the composition read, the card's issue timeline as `timelineOf` reads
     * it, and where it holds
     * an answered escalation, reads the line's head after it: a head other than `expected` starts no
     * maker, failing with `code` `LINE_MOVED`, or `LINE_DELETED` where the line is gone (`R-FAIL-8`).
     * L2 then records `escalation.answers` naming the dispatch, each answer that read holds and
     * `card.from`, the head the maker continues from, and gives the maker those answers
     * (`R-ESCALATE-31`). A read that fails rejects naming the card and the read.
     *
     * `kept` is each set of commits L1 keeps for the card, as its make of the workspace answered it,
     * and `continued` whether the maker starts from the head of the card's line of work on the forge.
     * L2 names in the instruction the one set whose turn it is, as `turnOf` reads the event record
     * (`R-WORK-83`), but none that the workspace's starting commit holds whole, and on a continued
     * start none that does not build on that commit. With no kept set it does not read the record.
     *
     * Where the maker continues on the open pull request `pull`, L2 reads its description last, and
     * answers the maker with `startBody`, its digest, which `settled` compares once the maker exits.
     */
    composed: async (card, given, dispatch, expected, pull, { kept = [], continued = false } = {}) => {
      const reading = cardReads(card.number, dispatch);
      const timeline = await timelineOf(reading, card.number);
      const escalations = timeline === null ? [] : readAnswers(timeline, card.number, answers ?? (() => []), sink);
      const turn = kept.length === 0 ? undefined : turnOf(answers?.() ?? [], card.number);
      const set = kept.find(({ ref, builds, ahead }) => ref === turn && ahead && (builds || !continued));
      const line = topicFor(topic, card.number);
      const head = escalations.length === 0 || expected === undefined ? expected : await reading.readBranchHead(line);
      if (head !== expected) throw Object.assign(new Error(`card #${card.number}'s line of work ${line} ${head === null ? 'is gone' : `moved to ${head}`} since L2 read it at ${expected}, so no maker is dispatched for it until a later pull reads the forge again`), { code: head === null ? LINE_DELETED : LINE_MOVED });
      let maker = set === undefined ? given : toldOf(given, set);
      if (pull !== undefined) {
        const [body] = await Promise.allSettled([reading.readPullRequestBody(pull)]);
        if (body.status === 'rejected') throw new Error(`card #${card.number}'s read of pull request #${pull}'s description failed, so no maker is started for it: ${body.reason?.message}`, { cause: body.reason });
        maker = { ...maker, startBody: evidenceDigest(body.value) };
      }
      if (escalations.length === 0) return maker;
      recordAnswers(sink, card.number, escalations.map(({ ordinal }) => ordinal), dispatch, card.from);
      return answeredInstruction(maker, escalations);
    },
  };
  return changed;
}

/**
 * The ref of the set of kept commits whose turn it is as card `number`'s next maker starts, by the
 * event record's `events`, or undefined where none is (`R-WORK-83`): the newest set recorded since
 * the card's last maker ran, where that maker had no turn of its own. A maker counts as having run
 * once its `dispatch.start` is recorded, unless a `maker.failed` says its command never started.
 */
function turnOf(events, number) {
  const own = events.filter(({ card }) => card === number);
  const ids = (event, held = () => true) => new Set(own.filter((each) => each.event === event && held(each)).map((each) => each.dispatch));
  // A step's dispatch names no role, and a judge's or an escalation role's no attempt.
  const makers = ids('dispatch', (each) => each.role !== undefined && each.attempt !== undefined);
  const unstarted = ids('maker.failed');
  let ran = false;
  let had = false;
  let waiting;
  for (const each of own) {
    if (each.event === 'workspace.kept' && ran) waiting = each.ref;
    if (each.event === 'dispatch.start' && makers.has(each.dispatch) && !unstarted.has(each.dispatch)) {
      had = waiting !== undefined && !had;
      ran = true;
      waiting = undefined;
    }
  }
  return had ? undefined : waiting;
}

/** `maker`, a maker answer, told in its instruction of the kept commits at `ref`, whose workspace starts at `start` (`R-WORK-83`). */
const toldOf = (maker, { ref, start }) => ({ ...maker, instruction: `${maker.instruction.slice(0, -1)}An earlier attempt at this card left commits that were never pushed, at \`${ref}\`. They are unfinished, and no judge has ruled on them. Read them with \`git log -p ${start}..${ref}\`. Reuse only what meets the acceptance, and leave the rest.\n\n` });

/** Why a merge of `next`'s pull request the forge refused, saying `said`, goes to the owner, and what the owner's answer does. */
const refusedMerge = ({ pull, head }, said) => `The forge refused to merge pull request #${pull} at head ${head}, and Rigger still finds it ready to merge. The forge said:\n\n${said}\n\nRigger asks for the merge again once the owner removes the label ${FIXED_LABELS.escalated}.`;

/** The selected reason and available work identifiers, as data on the card's issue, naming no home directory (`R-SAFE-13`). */
function escalationComment(card, evidence) {
  const { category, item, reason } = evidence;
  const work = [...(item === undefined ? [] : [`Acceptance item: ${item}`]), ...workLines(evidence)];
  return withoutHome(`Rigger escalates card #${card.number} to the owner (${category}).\n\n${reason}${work.length === 0 ? '' : `\n\n${work.join('\n')}`}\n`);
}

/** One ruling a continuing maker was handed, as `continued` in judges.mjs handed it. */
function standingRuling({ role, verdict, toSound, unmet }) {
  return `${role} (${verdict}): ${[...(toSound === undefined ? [] : [toSound]), ...unmet.map(({ item, text }) => `unmet item ${item}: ${text}`)].join('; ')}`;
}

/**
 * The loop-raised `ambiguous` escalation of `card`, whose maker started its work from the
 * beginning and exited 0, saying `held`, what L2 read of the forge for its line of work `line`
 * (`R-LOOP-21` to `R-LOOP-24`). It names `line`, and the workspace L3 handed with the tip L1 read
 * there, or why L1 read none, and each note in `card.unread`, which Rigger could not read. It goes
 * where `route`, the card's destinations, kind and issue comments, sends it (`R-ESCALATE-37`).
 */
function deliveredNothing(card, line, held, { dispatch, tip, tipUnread, workspace, left, result }, route) {
  const answer = {
    action: 'escalate', raiser: 'loop', loopCause: LOOP_CAUSES.nothing, category: 'ambiguous', dispatch, line,
    reason: reasonNaming(`card #${card.number}'s maker started its work from the beginning and exited 0, and ${held}`, card.unread),
    ...(workspace === undefined ? {} : { workspace, ...(tipUnread === undefined ? { tip } : { tipUnread: tipUnread.message }) }),
    ...(left === undefined ? {} : { left: leftWords(left) }),
    ...(result?.provider === undefined ? {} : { refused: refusedWords(result.provider, result.refused) }),
  };
  return { ...answer, destination: escalationDestination({ ...answer, ...route() }) };
}

/**
 * A role's unresolved card always returns through L2's one destination function as loop-raised, carrying neither cause, so to the owner.
 * `route` keeps the role `next` was for, by which a later start finishes the escalation in Review.
 */
function ownerEscalation({ loopCause, ...next }, fields) {
  const answer = { ...next, ...fields, action: 'escalate', raiser: 'loop', route: next.destination };
  return { ...answer, destination: escalationDestination(answer) };
}
