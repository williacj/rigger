// ABOUTME: L2's facts call: what the forge holds of each card's line of work, a Ready card's
// blockers for a pull, and the owner's answers to its escalations, read before L3 claims, the ordinal
// of the latest answer to each card a run skips, and the
// one read of a card's pull requests, and of the one open among them, L2's settle makes.

import { worktreeTopic } from '../config/validate.mjs';
import { sameHandLabel } from '../config/validate.mjs';
import { topicFor } from '../execution/workspace.mjs';
import { answerFacts, pendingEscalation, readAnswers, standingEscalation, timelineOf } from './escalation.mjs';
import { LINE_HELD, escalationStatus, holds, makerAction, nextAction } from './next-action.mjs';

/**
 * What `read` answers, or a failure naming `cards`, the numbers it was reading for, and the read's
 * own error, kept as the cause.
 */
async function forCards(cards, read) {
  try {
    return await read();
  } catch (failure) {
    const named = cards.map((number) => `#${number}`).join(', ');
    throw new Error(`L2 could not read what the forge holds for card ${named}: ${failure.message}`, { cause: failure });
  }
}

/**
 * What the forge holds of a card's one open pull request `pull`, `{ number, head, base }` as
 * `readPullRequests` answers it, read through `reads`, the forge adapter's repository reads, each
 * as `Promise.allSettled` records its outcome: `pull`, the pull request's `{ number, base, head }`,
 * `base` the merge base its diff is taken from and `head` its head SHA, both as the forge answers
 * them; `diff`; `comments`, which hold its markers; `mergeable`, the forge's mergeability answer;
 * `rules`, the effective rules of its base branch, by name; and `checks`, the states at its head
 * of the checks those rules require, which a failed read of the rules leaves unread, failing as
 * that read did. These are the facts L2's review loop reads, and a read that fails is answered as
 * its failure, which the review loop names (`reviewAnswer`).
 */
async function reviewed(pull, reads) {
  const [base, diff, comments, mergeable, rules] = await Promise.allSettled([
    reads.readMergeBase(pull.number), reads.readDiff(pull.number), reads.readComments(pull.number),
    reads.readMergeable(pull.number), reads.readEffectiveRules(pull.base),
  ]);
  const [checks] = rules.status === 'fulfilled' ? await Promise.allSettled([reads.readCheckStates(pull.head, rules.value)]) : [rules];
  const read = base.status === 'fulfilled' ? { status: 'fulfilled', value: { number: pull.number, base: base.value.mergeBase, head: base.value.head } } : base;
  return { pull: read, diff, comments, mergeable, rules, checks };
}

/**
 * What the forge holds of card `number`'s line of work `line`, as `{ line, open, merged, closed }`, the
 * pull requests from it read once through `reads.readPullRequests`, the forge adapter's read
 * side's, and, where exactly one is open and `review` holds, what `reviewed` reads of it beside
 * them. A read of the pull requests that fails rejects naming the card and the read.
 */
export async function pullRequestsFrom(number, line, reads, review = true) {
  const { open, merged, closed } = await forCards([number], () => reads.readPullRequests(line));
  return { line, open, merged, closed, ...(review && open.length === 1 ? await reviewed(open[0], reads) : {}) };
}

/**
 * Card `number`'s blockers as `reads.readBlockers` answers them, as `{ blockers }`, or, where that
 * read refuses or fails, `{ blockersUnread }`, its failure's message: a fact about that card alone,
 * which L2 answers, and never a failure of the facts call (`R-SCHED-143`; the architect's P2 on
 * #1815).
 */
async function blockersOf(number, reads) {
  try {
    return { blockers: await reads.readBlockers(number) };
  } catch (failure) {
    return { blockersUnread: failure.message };
  }
}

/**
 * The blockers reads one facts call makes over its life, whose pulls may overlap, each card's
 * ordered by when the read began, since the last read begun is the one that decides a card
 * (`R-SCHED-143`). `read` makes one, answering as `blockersOf` does. `superseding` answers the
 * blockers the last-begun read of card `number` that has answered found, where one holds the card,
 * and otherwise nothing. A read that failed found nothing, so it supersedes none.
 */
function blockerReads() {
  const found = new Map();
  let begun = 0;
  return {
    read: async (number, reads) => {
      const order = begun += 1;
      const facts = await blockersOf(number, reads);
      if (facts.blockers !== undefined && !(found.get(number)?.order > order)) found.set(number, { order, blockers: facts.blockers });
      return facts;
    },
    superseding: (number) => {
      const last = found.get(number);
      return last?.blockers.some(holds) ? { blockers: last.blockers } : {};
    },
  };
}

/**
 * L2's facts call over the board `config` names, through `reads`, the forge adapter's repository
 * reads (`repositoryReads`), or, for a call over one card, through the reads `cardReads` answers for
 * its number, where it is given. `decide` is
 * L2's next action for a card, as the verb built it. `answers`, where the verb hands it, is how
 * L2 reads the owner's answers to each card's escalations, through those same reads:
 * `record`, which reads the event record, `sink`, L5's, through which it records
 * an answer it first reads, as `answerOf` says, and `refuse`, which takes the refusal of each skipped
 * card whose answer it could not read. A facts call handed none reads no answer.
 * `readsBlockers` is whether it is a pull's facts call, which alone reads each Ready card's
 * blockers, so only the pull applies the blocker gate (the architect's P4 on #1815).
 *
 * Handed the cards L3 read, it reads, for each card in the `ready`, `coding`, `review` or `owner` column,
 * what the forge holds of its line of work, the branch the topic rule names: whether the branch is
 * there, read once for every such card, and the open, merged and closed pull requests from it, read for
 * each card in turn (the architect's ruling 2, P1, on #467). For a card in the `coding`, `review`
 * or `owner` column holding exactly one open pull request from it, it also reads what `reviewed`
 * reads of that pull request, the facts L2's review loop reads. For such a card in the `owner` column
 * carrying no escalation label, it reads its issue's timeline once, as the settled outcome `timeline`,
 * which shows whether an escalation of it still waits for the owner (`R-ESCALATE-9`), and, where
 * `answers` is handed, records each answer it first shows. It reads the event record, through
 * `record`, for each card with no escalation label in `coding`, `review`, or `owner` without exactly
 * one open pull request, and hands L2 the card's events as `history`; where only the label of its
 * newest escalation is in doubt, it reads that card's timeline so too. A read of the branches or the pull requests that
 * fails rejects naming each card it was reading for and the read, and answers no facts at all.
 * Where `readsBlockers` holds, it reads each `ready` card's blockers too, a hand-labelled card's
 * included, as `blockersOf` answers them beside its other facts. A run makes every pull through one
 * facts call: at the pull, the first time a card is decided, a card its own read found clear takes
 * the blockers a later-begun read of an overlapping pull has found holding it. That first decision's
 * facts are the ones a claim is asked with from then on, so no later read reaches a claim
 * (`R-SCHED-143`; the architect's P4 on #1815).
 *
 * It answers the `decide` L3 calls at the pull, synchronously: `decide` handed each card read with
 * its facts as `forge`, `{ stage, line, branch, open, merged, closed }` with `reviewed`'s beside them where
 * they were read, `stage` naming the column's key, and as `answered` what `answerOf` answered for it
 * where it answered anything, and as `hand` each hand label the card carries where the config
 * declares any (`R-SCHED-50`), and any other card as it was. Its `answering(card)` answers a card
 * with that `answered` and `hand` alone, which L3 hands L2's next action within an attempt and after
 * a maker, and for a later attempt with the labels a later read of the board found (`R-SCHED-48`). Its `ordinals`
 * holds, by card number, the ordinal of the latest answer to each card whose timeline this call read,
 * 0 where it has none. L3 reads nothing else of this answer but calls it (the architect's
 * ruling 1, Q4, and ruling 2, P2).
 *
 * Its `answersTo(cards, known)` answers those ordinals for `cards`, which a no-clock run skips, by
 * number, `known(card)` being whether the run knows one for it ("An answered escalation"). It makes
 * one timeline read for each card in the `ready`, `coding`, `review` or `owner` column, but for one
 * that shows the escalation label where the run knows an ordinal. A card whose read failed is in
 * no ordinal, and is refused naming the card and the read (`R-ESCALATE-33`).
 */
export function factsCall({ config, reads: every, cardReads, decide, answers, readsBlockers = false }) {
  const { columns } = config.board;
  const topic = worktreeTopic(config);
  const stages = new Map(['ready', 'coding', 'review', 'owner'].map((stage) => [columns[stage], stage]));
  const blocking = blockerReads();
  const answersTo = async (cards, known) => {
    const ordinals = new Map();
    for (const card of answers === undefined ? [] : cards) {
      if (!stages.has(card.column) || (escalationStatus(card) !== undefined && known(card))) continue;
      let timeline;
      try {
        timeline = await timelineOf(cardReads?.(card.number) ?? every, card.number);
      } catch (failure) {
        answers.refuse?.({ action: 'refuse', card: card.number, reason: `${unreadAnswer(card)}, so this run skips it until a later pull reads it: ${failure.message}` });
        continue;
      }
      ordinals.set(card.number, latestOrdinal(escalationsIn(timeline, card, { sink: UNRECORDED, ...answers })));
    }
    return ordinals;
  };
  return Object.assign(async (cards, { judge, record = answers?.record } = {}) => {
    const reads = cards.length === 1 && cardReads !== undefined ? cardReads(cards[0].number) : every;
    // A dispatched judge is settled against its original pull, whatever the board now holds.
    if (judge !== undefined) {
      const [comments] = await Promise.allSettled([reads.readComments(judge.facts.pull)]);
      return comments;
    }
    const offered = cards.filter((card) => stages.has(card.column));
    const lines = new Map(offered.map((card) => [card.number, topicFor(topic, card.number)]));
    const branches = offered.length === 0 ? {} : await forCards([...lines.keys()], () => reads.readBranches([...lines.values()]));
    const held = new Map();
    const ordinals = new Map();
    // Recorded whatever the card's next action, so a judge dispatched after a later read fails still rules after the answer.
    const answersShown = (card, timeline) => {
      if (answers !== undefined && timeline?.status === 'fulfilled') ordinals.set(card.number, latestOrdinal(readAnswers(timeline.value, card.number, answers.record, answers.sink ?? UNRECORDED)));
    };
    const readTimeline = (card) => Promise.allSettled([(async () => reads.readIssueTimeline(card.number))()]);
    for (const card of offered) {
      const line = lines.get(card.number);
      const stage = stages.get(card.column);
      const facts = await pullRequestsFrom(card.number, line, reads, stage !== 'ready');
      const blockers = readsBlockers && stage === 'ready' ? await blocking.read(card.number, reads) : {};
      const [timeline] = stage === 'owner' && facts.open.length === 1 && escalationStatus(card) === undefined
        ? await readTimeline(card) : [];
      answersShown(card, timeline);
      held.set(card.number, { stage, branch: branches[line] === true, ...facts, ...blockers, ...(timeline === undefined ? {} : { timeline }) });
    }
    // The events of each card whose escalation may be unfinished are read for its next action, and
    // where only its label is in doubt, its timeline ("An unfinished escalation").
    const doubted = offered.filter((card) => {
      const { stage, open } = held.get(card.number);
      return escalationStatus(card) === undefined && (stage === 'coding' || stage === 'review' || (stage === 'owner' && open.length !== 1));
    });
    const events = record === undefined || doubted.length === 0 ? undefined : recordFor(doubted, record);
    const historyOf = (number) => events.filter((event) => event.card === number);
    for (const card of events === undefined ? [] : doubted) {
      const facts = held.get(card.number);
      if (facts.merged.length > 0 || !pendingEscalation(historyOf(card.number), facts.stage)?.labelUnread) continue;
      [facts.timeline] = await readTimeline(card);
      answersShown(card, facts.timeline);
    }
    /** `card` with, as `hand`, each hand label it carries, in any letter case (`R-SCHED-50`), where the config declares any. */
    const handed = (card) => {
      const hand = (config.handLabels ?? []).length === 0 ? [] : card.labels.filter((label) => config.handLabels.some((each) => sameHandLabel(each, label)));
      return hand.length === 0 ? card : { ...card, hand };
    };
    const answered = new Map();
    /** Reads the owner's answers to `card`'s escalations, where L2's next action for it, as its facts now stand, calls for them. */
    const readAnswer = async (card) => {
      // A Ready card carrying a hand label is refused or ignored before L2 selects anything for
      // it, so L2 reads none of the owner's answers to it (`R-SCHED-44`).
      if (held.get(card.number).stage === 'ready' && handed(card).hand !== undefined) return;
      const reading = answerReading({ ...card, forge: held.get(card.number) }, config);
      if (reading === undefined) return;
      const facts = await answerOf({ ...card, forge: held.get(card.number) }, { sink: UNRECORDED, ...answers, reads }, reading, ordinals);
      if (facts !== undefined) answered.set(card.number, facts);
    };
    for (const card of answers === undefined ? [] : offered) await readAnswer(card);
    /** `card` with what L2 read of the owner's answers to it beside it, where it read any, and its hand labels, as `handed` says. */
    const answering = (card) => ({ ...handed(card), ...(answered.has(card.number) ? { answered: answered.get(card.number) } : {}) });
    // A card whose acceptance a judge returned has its issue's comments read, so L2 says the
    // return there once, whatever its pull request holds (`R-LOOP-45`).
    for (const card of offered) {
      const facts = held.get(card.number);
      if (facts.comments === undefined || !RETURNS.includes(codeOf({ ...answering(card), forge: facts }, config))) continue;
      [facts.issueComments] = await Promise.allSettled([(async () => reads.readIssueComments(card.number))()]);
      // A return its issue holds can leave a judge to dispatch, which the owner's answers come before (`R-ESCALATE-6`).
      if (answers !== undefined && !answered.has(card.number)) await readAnswer(card);
    }
    const pulled = new Set();
    /** The facts of card `number`, which its first decision, the pull's, settles for every later one. */
    const factsAt = (number) => {
      const facts = held.get(number);
      if (!pulled.has(number) && facts.blockers !== undefined) held.set(number, { ...facts, ...blocking.superseding(number) });
      pulled.add(number);
      return held.get(number);
    };
    /** What the pull hands L2 of `card`: its answers and hand labels, its forge facts and, where its escalation may be unfinished, its events in the record as `history`. */
    const handedAt = (card) => ({ ...answering(card), forge: factsAt(card.number),
      ...(events !== undefined && doubted.includes(card) ? { history: historyOf(card.number) } : {}) });
    return Object.assign((card, ...rest) => decide(held.has(card.number) ? handedAt(card) : card, ...rest), { answering, ordinals });
  }, { answersTo });
}

/**
 * The event record's events, read once through `record` for the cards `cards`, whose escalations may
 * be unfinished. A record that cannot be read rejects naming each card and the stream
 * `record.stream`, so L2 neither dispatches for them nor escalates them.
 */
function recordFor(cards, record) {
  try {
    return record();
  } catch (failure) {
    const named = cards.map(({ number }) => `#${number}`).join(', ');
    throw new Error(`L2 could not read the event record ${record.stream ?? ''} for card ${named}, so it dispatches nothing for it and escalates nothing: ${failure.message}`, { cause: failure });
  }
}

/** The sink a facts call records through where its caller hands none, which records nothing. */
const UNRECORDED = { emitter: () => ({ emit: () => {} }) };

/**
 * Whether L2 reads the owner's answers for `card`, a card with its forge facts, and why: `judge`
 * where its next action would be a dispatch of its judges, `other` where it would be a maker's
 * dispatch, a refusal naming its held line of work, as beside a label conflict or unread blockers,
 * or a loop-raised escalation, for what the forge holds of its line of work, for spent rounds or
 * for a fault that must not merge; and nothing for any other action, or
 * for a card carrying the escalation label
 * (`ARCHITECTURE.md`, "An answered escalation"). The action is L2's own next action for the card
 * with no answer read, which records nothing.
 */
function answerReading(card, config) {
  if (escalationStatus(card) !== undefined) return undefined;
  let next;
  try {
    next = nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED });
  } catch {
    return undefined;
  }
  const action = next.action === 'remove' ? next.following : next;
  if (action.action === 'judge') return 'judge';
  const refused = action.action === 'refuse' && String(action.reason).includes(LINE_HELD(card.forge.line));
  return makerAction(action) || action.action === 'escalate' || refused ? 'other' : undefined;
}

/** The codes of L2's answers for a card whose acceptance a judge returned, said or not. */
const RETURNS = ['coverage-insufficient', 'coverage-returned'];

/**
 * The code of L2's own next action for `card`, a card with its forge facts, under `config`,
 * recording nothing, or nothing where it throws, as for a read that failed.
 */
function codeOf(card, config) {
  try {
    return nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED }).code;
  } catch {
    return undefined;
  }
}

/** The message of `outcome`, a read's failure as `Promise.allSettled` records it. */
const why = (outcome) => outcome.reason?.message ?? String(outcome.reason);

/** What a failed read of the owner's answer to `card` is named, before what waits for it. */
const unreadAnswer = (card) => `the read of the owner's answer to card #${card.number}'s escalations failed`;

/** `card`'s answered escalations in `timeline`, as `timelineOf` answered it, each first read recorded as `readAnswers` says. */
const escalationsIn = (timeline, card, { record, sink }) => (timeline === null ? [] : readAnswers(timeline, card.number, record, sink));

/** The ordinal of the latest answer in `escalations`, a card's answered ones oldest first, or 0 where it has none. */
const latestOrdinal = (escalations) => escalations.at(-1)?.ordinal ?? 0;

/**
 * L2's read of the owner's answers to `card`'s escalations through `answers.reads`, the read
 * side's, and what the event record `answers.record` reads holds of them, as `answerFacts` answers
 * it; nothing for a card no answer has been read for. On the first read showing an answer, it
 * records it as `readAnswers` says.
 *
 * Where the card's line of work binds a maker under `R-WORK-57`, and the forge holds neither an
 * open nor a merged pull request from it, it reads the head the forge holds that line at
 * (`R-WORK-66`): as `from`, which the maker continues from, where no pull request from it closed
 * without merging holds that head, and otherwise as `replaces`, the earlier line the maker's work,
 * started from the beginning, replaces, beside it as `head`, which L2 compares the line's head
 * with where L3 composes the maker (`composed` in `transitions.mjs`). A head the forge no longer holds,
 * though L2 read the branch, is a line deleted after Rigger read it, which waits for a later pull
 * (`R-FAIL-8`).
 *
 * Where the timeline shows the escalation label on the issue, which the board does not show yet, it
 * answers `{ labelUnshown: true }`, and L2 answers the card as one whose board shows it (`R-ESCALATE-10`).
 *
 * The timeline is read as `timelineOf` reads it: where it answers that the card never held the
 * escalation label, nothing is answered. Where it rejects, and for a failed read of the line's
 * head, it answers `{ failed }`, naming the card and each read that
 * failed (`R-ESCALATE-33`), unless `reading` is `judge`: the judges are dispatched anyway. Where it
 * answers, the ordinal of the card's latest answer goes into `ordinals` under its number.
 */
async function answerOf(card, { reads, record, sink }, reading, ordinals) {
  const waits = (why) => ({ failed: `${unreadAnswer(card)}, so no maker is dispatched for it until a later pull reads it: ${why}` });
  let timeline;
  try {
    timeline = await timelineOf(reads, card.number, card.forge.timeline);
  } catch (failure) {
    return reading === 'judge' ? undefined : waits(failure.message);
  }
  const escalations = escalationsIn(timeline, card, { record, sink });
  ordinals.set(card.number, latestOrdinal(escalations));
  if (timeline !== null && standingEscalation(timeline)?.labelled) return { labelUnshown: true };
  if (escalations.length === 0) return undefined;
  const facts = answerFacts(escalations, record(), card.number);
  const { branch, line, open, merged, closed } = card.forge;
  if (!facts.binds || !branch || open.length > 0 || merged.length > 0 || reading === 'judge') return facts;
  const [head] = await Promise.allSettled([reads.readBranchHead(line)]);
  if (head.status === 'rejected') return { failed: `the read of card #${card.number}'s line of work ${line} failed, so no maker is dispatched for it until a later pull reads it: ${why(head)}` };
  if (head.value === null) return { failed: `card #${card.number}'s line of work ${line} was deleted after L2 read the branches, so no maker is dispatched for it until a later pull reads the forge again` };
  return { ...facts, head: head.value, ...(closed.some((pull) => pull.head === head.value) ? { replaces: head.value } : { from: head.value }) };
}
