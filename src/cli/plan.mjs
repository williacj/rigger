// ABOUTME: The `plan` verb: what the next run would pull from the board, first pulled first, and
// the cards it refuses, read through L0 and ordered by L2 and L3's own functions. It writes nothing.

import { validate } from '../config/validate.mjs';
import { boardHeld, escalatedOf, pullOrder } from '../scheduling/pull-order.mjs';
import { readSide, repositoryReads } from '../substrate/forge/read.mjs';
import { factsCall } from '../workflow/facts.mjs';
import { nextAction } from '../workflow/next-action.mjs';
import { CONFIG } from './init.mjs';
import { PACKAGE, admissionIn, closerLine, consumerConfig, settled, unreadableAdmission } from './doctor.mjs';
import { STATE, recording } from './recording.mjs';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readEvents, streamPath } from '../observation/sink.mjs';

/**
 * One line per card: what the run does with it, its number, and the kind or the reason, and for a
 * card pulled for its judges, the judges it would dispatch.
 */
const pullLine = ({ card, kind, redo, judges, action, to, pull, head, category, reason, following }) => {
  const prefix = `  pull    #${card}  `;
  const suffix = redo ? '  (redo)' : '';
  if (action === 'remove') return `${prefix}remove directories, then ${pullLine({ card, redo, ...following }).slice(prefix.length)}`;
  if (action === 'refuse') return `${prefix}refuse: ${reason}${suffix}`;
  if (action === 'move') return `${prefix}move to ${to}${suffix}`;
  if (action === 'continue') return `${prefix}continue pull request #${pull} at ${head}${suffix}`;
  if (action === 'return') return `${prefix}return pull request #${pull}${suffix}`;
  if (action === 'escalate') return `${prefix}escalate ${category}${suffix}`;
  if (action === 'merge') return `${prefix}merge pull request #${pull} at ${head}${suffix}`;
  if (judges !== undefined) return `  pull    #${card}  ${kind}  judges ${judges.join(', ')}`;
  return `${prefix}${kind}${suffix}`;
};

/**
 * The sink `plan` hands L2's next action, which records nothing: a judge answer records a diff the
 * forge would not serve, and `plan` writes nothing but what L0 records of a process it kills.
 */
const UNRECORDED = { emitter: () => ({ emit: () => {} }) };
/** The event record in the state directory of the repository `named`, as `once` reads it for L2, holding none where no stream exists yet. */
const recordIn = (named) => {
  const state = join(named, STATE);
  return existsSync(streamPath(state)) ? readEvents(state) : [];
};

/**
 * Where a card L2 moves to review goes, as `plan` says it: to review, then the judges `next`, L2's
 * next action, dispatches for `card` there on the facts read of it now. It names none where L2
 * answers otherwise there, or answers no action for a read that failed, which the move does not rest on.
 */
const reviewThen = (card, next) => {
  try {
    const { judges = [] } = next({ ...card, forge: { ...card.forge, stage: 'review' } });
    return judges.length === 0 ? 'review' : `review, then judges ${judges.map(({ role }) => role).join(', ')}`;
  } catch {
    return 'review';
  }
};

/** Exported because `once` names the cards it refuses in this verb's words. */
export const refusalLine = ({ card, reason }) => `  refuse  #${card}  ${reason}`;

/** Who acts next on a card nothing would pull, by the `on` L2's answer names, as the table "Cards nothing would pull" words it (`R-SCHED-149`). */
const WHO = { author: 'its author', owner: 'the owner', forge: 'no one yet: the forge', rigger: 'no one yet: Rigger, at its next pull', none: 'no one: not Rigger\'s work' };

/** One line for each who-acts-next named of each card in `ignored`, as `boardHeld` reports them (`R-SCHED-149`). */
const nextLines = (ignored) => ignored.flatMap(({ card, next }) => (next.waits ?? []).map(({ on, names }) => `  next    #${card}  ${WHO[on]}: ${names}`));

/** How `boardSaid` counts the cards under each who-acts-next, one and many. */
const COUNTED = [
  ['author', 'waits on its author', 'wait on their author'], ['owner', 'waits on the owner', 'wait on the owner'],
  ['forge', 'waits on the forge', 'wait on the forge'], ['rigger', 'waits on Rigger\'s next pull', 'wait on Rigger\'s next pull'],
  ['none', 'is not Rigger\'s work', 'are not Rigger\'s work'],
];

/**
 * What `held`, L3's account of the board from `boardHeld`, says the board holds, in the words
 * `plan`'s heading uses where nothing would be pulled and `once` and `run` use where nothing was
 * pullable (`R-SCHED-150`, `R-SCHED-151`). Exported because `once` says it too.
 */
export function boardSaid({ worked, waits, escalated, refused }) {
  if (!worked) return 'the board holds no work';
  const cards = (n, one, many) => `${n} card${n === 1 ? ` ${one}` : `s ${many}`}`;
  const counts = [...COUNTED.map(([on, one, many]) => [waits[on], one, many]), [escalated, 'escalated', 'escalated'], [refused, 'refused', 'refused']]
    .filter(([n]) => n > 0).map(([n, one, many]) => cards(n, one, many));
  return `the board holds work${counts.length === 0 ? '' : `: ${counts.join(', ')}`}`;
}

/**
 * What the command prints for a `plan` run, and the status it exits with. It writes nothing but
 * what L0 records of a process it kills, through the sink `recording` opens.
 */
export const plan = (options) => recording((opened) => planning(opened, options));

/** `plan`'s work, recording through the sink `opened` holds once `settled` has named its state directory. */
async function planning(opened, { target = process.cwd(), packageRoot = PACKAGE, ask, send } = {}) {
  const { named, refusal } = await settled('plan', opened, { target, packageRoot, ask });
  if (refusal) return refusal;
  const { sink } = opened;
  // Admission is read first, so `plan` names its state whatever else it fails to read
  // (`R-SCHED-18`). A closed admission is no failure of the pull and an unreadable one is
  // ("Failure model"), so only the second fails the verb.
  const admission = admissionIn(named, sink);
  let admissionLines = [];
  if (admission.state === 'closed') admissionLines = admission.closers.map((closer) => `rigger plan: ${closerLine(closer)}`);
  if (admission.state === 'unreadable') admissionLines = [`rigger plan: ${unreadableAdmission(admission.unreadable)}`];
  const failed = (said) => ({ text: [said, ...admissionLines].join('\n'), code: 1 });
  const { config, problem } = await consumerConfig(named);
  if (problem) return failed(`rigger plan: ${problem}`);
  const refusals = validate(config);
  if (refusals.length > 0) return failed(`rigger plan: \`${CONFIG}\`: ${refusals.join('; ')}`);

  const { project } = config.board;
  const forge = { ...config.board, repo: config.repo };
  const side = readSide(forge, { send, emitter: sink.emitter({ layer: 'L0' }) });
  let read;
  try {
    read = { columns: await side.readColumns(), ...(await side.readPriority()) };
  } catch (threw) {
    return failed(`rigger plan: board ${project} could not be read: ${threw.message}`);
  }
  // The same facts call and next action the claiming verbs hand L3, so `plan` refuses each card
  // they would: for what the forge holds of its line of work, and for its maker's or a judge's
  // tier; and names the judges they would dispatch for a Review card.
  const answers = new Map();
  const next = (card) => nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED });
  /** Where each card L2 would move to review goes, as `reviewThen` says it, by number. */
  const reviewed = new Map();
  const decide = (card) => {
    const answer = next(card);
    answers.set(card.number, answer);
    if (answer.action === 'move' && answer.to === 'review') reviewed.set(card.number, reviewThen(card, next));
    return answer;
  };
  let decided;
  try {
    const reads = repositoryReads(forge, { send, emitter: sink.emitter({ layer: 'L0' }) });
    decided = await factsCall({ config, reads, decide, answers: { reads, record: () => recordIn(named) } })(read.items);
  } catch (threw) {
    return failed(`rigger plan: ${threw.message}`);
  }
  const order = pullOrder(read, decided);
  // A closed or unreadable admission changes only what the next run would pull, each card it
  // would claim waiting on the owner instead: the refusals and the escalated cards are reported in
  // every state, so the owner sees in one run all to fix.
  const pulls = admission.state === 'open' ? order.pulls : [];
  const held = boardHeld({ items: read.items, columns: read.columns, order, answers, admission });
  const escalated = escalatedOf(read.items, answers);
  const namedRefusals = order.refusals.filter(({ card }) => !answers.get(card)?.escalated);

  const counted = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const refused = namedRefusals.length === 0 ? '' : `, and refuses ${counted(namedRefusals.length, 'card')}`;
  // With nothing to pull, the heading says whether the board holds work, and who it waits on (`R-SCHED-150`).
  const heading = pulls.length === 0
    ? `rigger plan: from board ${project}, nothing would be pulled${refused}; ${boardSaid({ ...held, refused: 0 })}`
    : `rigger plan: from board ${project}, the next run would pull ${counted(pulls.length, 'card')}, first pulled first${refused}`;
  return {
    text: [heading, ...admissionLines, ...pulls.map((each) => pullLine({ ...each, to: reviewed.get(each.card) ?? each.to })), ...namedRefusals.map(refusalLine), ...nextLines(held.ignored),
      ...escalated.map(([card, answer]) => `  escalated #${card}${answer.reason ? `  ${answer.reason}` : ''}`)].join('\n'),
    code: admission.state === 'unreadable' ? 1 : 0,
  };
}
