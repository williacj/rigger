// ABOUTME: The `plan` verb: what the next run would pull from the board, first pulled first, and
// the cards it refuses, read through L0 and ordered by L2 and L3's own functions. It writes nothing.

import { validate } from '../config/validate.mjs';
import { pullOrder } from '../scheduling/pull-order.mjs';
import { readSide, repositoryReads } from '../substrate/forge/read.mjs';
import { factsCall } from '../workflow/facts.mjs';
import { escalationStatus, nextAction } from '../workflow/next-action.mjs';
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

/** Exported because `once` names the cards it refuses in this verb's words. */
export const refusalLine = ({ card, reason }) => `  refuse  #${card}  ${reason}`;

/**
 * Each of `items`, the board's cards, that carries the escalation label, as `[number, answer]`:
 * L2's answer in `answers`, by number, where it gave one, and otherwise its escalation status.
 */
export const escalatedOf = (items, answers) => items.map((card) => [card.number,
  answers.has(card.number) ? answers.get(card.number) : escalationStatus(card)])
  .filter(([, answer]) => answer?.escalated);

/** Who acts next on a card nothing would pull, by the `on` L2's answer names, as the table "Cards nothing would pull" words it (`R-SCHED-149`). */
const WHO = { author: 'its author', owner: 'the owner', forge: 'no one yet: the forge', rigger: 'no one yet: Rigger, at its next pull', none: 'no one: not Rigger\'s work' };

/** One line for each who-acts-next L2's answer names of each card in `ignored`, as `pullOrder` reports them (`R-SCHED-149`). */
const nextLines = (ignored) => ignored.flatMap(({ card, next }) => (next.waits ?? []).map(({ on, names }) => `  next    #${card}  ${WHO[on]}: ${names}`));

/** How `boardState` counts the cards under each who-acts-next, one and many. */
const COUNTED = [
  ['author', 'waits on its author', 'wait on their author'], ['owner', 'waits on the owner', 'wait on the owner'],
  ['forge', 'waits on the forge', 'wait on the forge'], ['rigger', 'waits on Rigger\'s next pull', 'wait on Rigger\'s next pull'],
  ['none', 'is not Rigger\'s work', 'are not Rigger\'s work'],
];

/** The columns Rigger works, by the config's keys. */
const WORKED = ['ready', 'coding', 'review', 'owner'];

/**
 * What `plan`, and `once` and `run` where they pull no card, say of the board (`R-SCHED-150`,
 * `R-SCHED-151`): that it holds no work, where none of `items`, the board's cards, is in a column
 * of `columns` Rigger works but Rigger's own status issue; and otherwise that it holds work, with
 * the count of the cards in `ignored`, `pullOrder`'s, under each who-acts-next L2's answer names,
 * then `escalated` and `refused`, each count that is not zero.
 */
export function boardState({ items, columns, ignored, escalated, refused }) {
  const statusIssues = new Set(ignored.filter(({ next }) => next.code === 'status-issue').map(({ card }) => card));
  const worked = items.filter((card) => WORKED.some((key) => columns[key] === card.column) && !statusIssues.has(card.number));
  if (worked.length === 0) return 'the board holds no work';
  const cards = (n, one, many) => `${n} card${n === 1 ? ` ${one}` : `s ${many}`}`;
  const counts = COUNTED.map(([on, one, many]) => [ignored.filter(({ next }) => next.waits?.some((each) => each.on === on)).length, one, many])
    .filter(([n]) => n > 0).map(([n, one, many]) => cards(n, one, many));
  if (escalated > 0) counts.push(cards(escalated, 'escalated', 'escalated'));
  if (refused > 0) counts.push(cards(refused, 'refused', 'refused'));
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
  const decide = (card) => {
    const answer = nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED });
    answers.set(card.number, answer);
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
  // A closed or unreadable admission changes only what the next run would pull: the refusals and
  // the escalated cards are reported in every state, so the owner sees in one run all to fix.
  const pulls = admission.state === 'open' ? order.pulls : [];
  const escalated = escalatedOf(read.items, answers);
  const namedRefusals = order.refusals.filter(({ card }) => !answers.get(card)?.escalated);

  const counted = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const refused = namedRefusals.length === 0 ? '' : `, and refuses ${counted(namedRefusals.length, 'card')}`;
  // With nothing to pull, the heading says whether the board holds work, and who it waits on (`R-SCHED-150`).
  const heading = pulls.length === 0
    ? `rigger plan: from board ${project}, nothing would be pulled${refused}; ${boardState({ items: read.items, columns: read.columns, ignored: order.ignored, escalated: escalated.length, refused: 0 })}`
    : `rigger plan: from board ${project}, the next run would pull ${counted(pulls.length, 'card')}, first pulled first${refused}`;
  return {
    text: [heading, ...admissionLines, ...pulls.map(pullLine), ...namedRefusals.map(refusalLine), ...nextLines(order.ignored),
      ...escalated.map(([card, answer]) => `  escalated #${card}${answer.reason ? `  ${answer.reason}` : ''}`)].join('\n'),
    code: admission.state === 'unreadable' ? 1 : 0,
  };
}
