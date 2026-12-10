// ABOUTME: L2's facts call: what the forge holds of each card's line of work, and the owner's
// answers to its escalations, read before L3 claims, and the one read of a card's pull requests,
// and of the one open among them, L2's settle makes.

import { worktreeTopic } from '../config/validate.mjs';
import { topicFor } from '../execution/workspace.mjs';
import { answerFacts, answeredEscalations, everLabelled, recordAnswers } from './escalation.mjs';
import { LINE_HELD, escalationStatus, makerAction, nextAction } from './next-action.mjs';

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
 * L2's facts call over the board `config` names, through `reads`, the forge adapter's repository
 * reads (`repositoryReads`). `decide` is
 * L2's next action for a card, as the verb built it. `answers`, where the verb hands it, is how
 * L2 reads the owner's answers to each card's escalations: `reads`, the read side's reads it makes
 * them through, `record`, which reads the event record, and `sink`, L5's, through which it records
 * an answer it first reads, as `answerOf` says. A facts call handed none reads no answer.
 *
 * Handed the cards L3 read, it reads, for each card in the `ready`, `coding`, `review` or `owner` column,
 * what the forge holds of its line of work, the branch the topic rule names: whether the branch is
 * there, read once for every such card, and the open, merged and closed pull requests from it, read for
 * each card in turn (the architect's ruling 2, P1, on #467). For a card in the `coding`, `review`
 * or `owner` column holding exactly one open pull request from it, it also reads what `reviewed`
 * reads of that pull request, the facts L2's review loop reads. A read of the branches or the pull requests that
 * fails rejects naming each card it was reading for and the read, and answers no facts at all.
 *
 * It answers the `decide` L3 calls at the pull, synchronously: `decide` handed each card read with
 * its facts as `forge`, `{ stage, line, branch, open, merged, closed }` with `reviewed`'s beside them where
 * they were read, `stage` naming the column's key, and as `answered` what `answerOf` answered for it
 * where it answered anything, and any other card as it was. Its `answering(card)` answers a card
 * with that `answered` alone, which L3 hands L2's next action within an attempt and after a maker. L3 reads nothing of this answer but calls it (the architect's
 * ruling 1, Q4, and ruling 2, P2).
 */
export function factsCall({ config, reads, decide, answers }) {
  const { columns } = config.board;
  const topic = worktreeTopic(config);
  const stages = new Map(['ready', 'coding', 'review', 'owner'].map((stage) => [columns[stage], stage]));
  return async (cards, { judge } = {}) => {
    // A dispatched judge is settled against its original pull, whatever the board now holds.
    if (judge !== undefined) {
      const [comments] = await Promise.allSettled([reads.readComments(judge.facts.pull)]);
      return comments;
    }
    const offered = cards.filter((card) => stages.has(card.column));
    const lines = new Map(offered.map((card) => [card.number, topicFor(topic, card.number)]));
    const branches = offered.length === 0 ? {} : await forCards([...lines.keys()], () => reads.readBranches([...lines.values()]));
    const held = new Map();
    for (const card of offered) {
      const line = lines.get(card.number);
      const stage = stages.get(card.column);
      const facts = await pullRequestsFrom(card.number, line, reads, stage !== 'ready');
      held.set(card.number, { stage, branch: branches[line] === true, ...facts });
    }
    const answered = new Map();
    for (const card of answers === undefined ? [] : offered) {
      const reading = answerReading({ ...card, forge: held.get(card.number) }, config);
      if (reading === undefined) continue;
      const facts = await answerOf({ ...card, forge: held.get(card.number) }, { sink: UNRECORDED, ...answers }, reading);
      if (facts !== undefined) answered.set(card.number, facts);
    }
    /** `card` with what L2 read of the owner's answers to it beside it, where it read any. */
    const answering = (card) => (answered.has(card.number) ? { ...card, answered: answered.get(card.number) } : card);
    return Object.assign((card, ...rest) => decide(held.has(card.number) ? { ...answering(card), forge: held.get(card.number) } : card, ...rest), { answering });
  };
}

/** The sink a facts call records through where its caller hands none, which records nothing. */
const UNRECORDED = { emitter: () => ({ emit: () => {} }) };

/**
 * Whether L2 reads the owner's answers for `card`, a card with its forge facts, and why: `judge`
 * where its next action would be a dispatch of its judges, `other` where it would be a maker's
 * dispatch, a refusal for what the forge holds of its line of work, which a Coding card's review
 * answers as a refusal and any other card's as a loop-raised escalation, or a loop-raised
 * escalation for spent rounds or a fault that must not merge; and nothing for any other action, or
 * for a card carrying the escalation label
 * (`ARCHITECTURE.md`, "An answered escalation"). The action is L2's own next action for the card
 * with no answer read, which records nothing.
 */
function answerReading(card, config) {
  if (escalationStatus(card) !== undefined) return undefined;
  let next;
  try {
    next = nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, sink: UNRECORDED });
  } catch {
    return undefined;
  }
  const action = next.action === 'remove' ? next.following : next;
  if (action.action === 'judge') return 'judge';
  const refused = action.action === 'refuse' && String(action.reason).includes(LINE_HELD(card.forge.line));
  return makerAction(action) || action.action === 'escalate' || refused ? 'other' : undefined;
}

/** The message of `outcome`, a read's failure as `Promise.allSettled` records it. */
const why = (outcome) => outcome.reason?.message ?? String(outcome.reason);

/**
 * L2's read of the owner's answers to `card`'s escalations through `answers.reads`, the read
 * side's, and what the event record `answers.record` reads holds of them, as `answerFacts` answers
 * it; nothing for a card no answer has been read for. On the first read showing an answer, it
 * records through `answers.sink` an `escalation.answers` naming each answer no record yet names,
 * reading the record again just before, in the same turn as the write, so two pulls whose reads
 * overlap record it once.
 *
 * Where the card's line of work binds a maker under `R-WORK-57`, and the forge holds neither an
 * open nor a merged pull request from it, it reads the head the forge holds that line at
 * (`R-WORK-66`): as `from`, which the maker continues from, where no pull request from it closed
 * without merging holds that head, and otherwise as `replaces`, the earlier line the maker's work,
 * started from the beginning, replaces. It then reads the timeline again, so the answers a maker
 * is given are the forge's as its instruction is composed. A head the forge no longer holds,
 * though L2 read the branch, is a line deleted after Rigger read it, which waits for a later pull
 * (`R-FAIL-8`).
 *
 * Where the timeline read fails, the issue's label changes are read: where they show the escalation
 * label never added or removed, the card never held it, and nothing is answered. Otherwise, and for
 * a failed read of the line's head, it answers `{ failed }`, naming the card and each read that
 * failed (`R-ESCALATE-33`), unless `reading` is `judge`: the judges are dispatched anyway.
 */
async function answerOf(card, { reads, record, sink }, reading) {
  const waits = (why) => ({ failed: `the read of the owner's answer to card #${card.number}'s escalations failed, so no maker is dispatched for it until a later pull reads it: ${why}` });
  const [timeline] = await Promise.allSettled([reads.readIssueTimeline(card.number)]);
  if (timeline.status === 'rejected') {
    const [changes] = await Promise.allSettled([reads.readIssueLabelChanges(card.number)]);
    if (changes.status === 'fulfilled' && !everLabelled(changes.value)) return undefined;
    if (reading === 'judge') return undefined;
    const fallback = changes.status === 'fulfilled' ? 'and its label changes show the escalation label added or removed' : `and the read of its label changes failed too: ${why(changes)}`;
    return waits(`the read of issue #${card.number}'s timeline failed: ${why(timeline)}; ${fallback}`);
  }
  /** Records each of `escalations` no record names yet, reading the record in the same turn as the write, and answers its facts. */
  const read = (escalations) => {
    const unnamed = escalations.map(({ ordinal }) => ordinal).filter((ordinal) => !answerFacts(escalations, record(), card.number).named.includes(ordinal));
    if (unnamed.length > 0) recordAnswers(sink, card.number, unnamed);
    return answerFacts(escalations, record(), card.number);
  };
  let escalations = answeredEscalations(timeline.value);
  if (escalations.length === 0) return undefined;
  const facts = read(escalations);
  const { branch, line, open, merged, closed } = card.forge;
  if (!facts.binds || !branch || open.length > 0 || merged.length > 0 || reading === 'judge') return facts;
  const [head] = await Promise.allSettled([reads.readBranchHead(line)]);
  if (head.status === 'rejected') return { failed: `the read of card #${card.number}'s line of work ${line} failed, so no maker is dispatched for it until a later pull reads it: ${why(head)}` };
  if (head.value === null) return { failed: `card #${card.number}'s line of work ${line} was deleted after L2 read the branches, so no maker is dispatched for it until a later pull reads the forge again` };
  const [again] = await Promise.allSettled([reads.readIssueTimeline(card.number)]);
  if (again.status === 'rejected') return waits(`the read of issue #${card.number}'s timeline failed: ${why(again)}`);
  escalations = answeredEscalations(again.value);
  if (escalations.length === 0) return undefined;
  const current = read(escalations);
  return closed.some((pull) => pull.head === head.value) ? { ...current, replaces: head.value } : { ...current, from: head.value };
}
