// ABOUTME: The `plan` verb: what the next run would pull from the board, first pulled first, the
// cards it refuses and the cards it holds back for a blocker, read through L0 and ordered by L2 and
// L3's own functions. It writes nothing.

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

/** Plain words for each close reason the forge shows, as `plan` names a closed blocker's (`R-SCHED-143`). */
const CLOSE_WORDS = { NOT_PLANNED: 'not planned', DUPLICATE: 'duplicate', COMPLETED: 'completed' };
const closeWords = (reason) => (reason === null ? 'no reason' : CLOSE_WORDS[reason] ?? reason.toLowerCase().replaceAll('_', ' '));

/** `blocker` as `plan` names it: `#n` in `repo`, `owner/repo#n` in another, and a closed one's close reason in plain words. */
const blockerName = (blocker, repo) => `${blocker.repository.toLowerCase() === repo.toLowerCase() ? '' : blocker.repository}#${blocker.number}`
  + (blocker.state === 'closed' ? ` (${closeWords(blocker.reason)})` : '');

/**
 * One line per card a blocker holds in Ready, naming each blocker, or saying its blockers could not
 * be read (`R-SCHED-143`, `R-SCHED-145`), opening with `what`: `blocked`, or `unread` for a card no
 * pull weighs whatever its blockers, which is not called blocked (`R-ESCALATE-10`, `R-SCHED-11`).
 */
const blockedLine = ({ card, blockedBy, blockersUnread }, repo, what = 'blocked') => (blockersUnread !== undefined
  ? `  ${what.padEnd(7)} #${card}  its blockers could not be read: ${blockersUnread}`
  : `  blocked #${card}  ${blockedBy.map((blocker) => blockerName(blocker, repo)).join(', ')}`);

/** Exported because `once` names the cards it refuses in this verb's words. */
export const refusalLine = ({ card, reason }) => `  refuse  #${card}  ${reason}`;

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
  const { config, problem } = await consumerConfig(named, { ask, emitter: sink.emitter({ layer: 'L0' }) });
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
    decided = await factsCall({ config, reads, decide, answers: { record: () => recordIn(named) }, readsBlockers: true })(read.items);
  } catch (threw) {
    return failed(`rigger plan: ${threw.message}`);
  }
  const order = pullOrder(read, decided);
  // A closed or unreadable admission changes only what the next run would pull: the refusals and
  // the escalated cards are reported in every state, so the owner sees in one run all to fix.
  const pulls = admission.state === 'open' ? order.pulls : [];
  const escalated = read.items.map((card) => [card.number,
    answers.has(card.number) ? answers.get(card.number) : escalationStatus(card)])
    .filter(([, answer]) => answer?.escalated);
  // A blocked card whose line of work the forge holds is escalated as it is without its blocker
  // (`R-WORK-55`), and `plan` reports it refused for what the forge holds too (`R-SCHED-145`).
  const heldLines = order.pulls.filter(({ action, blockedBy }) => action === 'escalate' && blockedBy !== undefined)
    .map(({ card, reason }) => ({ card, reason }));
  const namedRefusals = [...order.refusals.filter(({ card }) => !answers.get(card)?.escalated), ...heldLines];

  // A failed blockers read is reported for an escalated card and one no kind selects too, which no
  // blocker holds back.
  const weighed = ({ card }) => answers.get(card).action !== 'ignore' && !answers.get(card).escalated;
  const heldBack = order.blocked.filter(weighed);
  const unread = order.blocked.filter((each) => !weighed(each));

  const counted = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
  const heading = pulls.length === 0
    ? `rigger plan: from board ${project}, nothing would be pulled`
    : `rigger plan: from board ${project}, the next run would pull ${counted(pulls.length, 'card')}, first pulled first`;
  const refused = namedRefusals.length === 0 ? '' : `, and refuses ${counted(namedRefusals.length, 'card')}`;
  // Blocked cards are reported in every state of admission, as refusals are (`R-SCHED-145`).
  const held = heldBack.length === 0 ? '' : `, and holds back ${counted(heldBack.length, 'card')} for a blocker`;
  return {
    text: [`${heading}${refused}${held}`, ...admissionLines, ...pulls.map(pullLine), ...namedRefusals.map(refusalLine),
      ...heldBack.map((each) => blockedLine(each, config.repo)),
      ...escalated.map(([card, answer]) => `  escalated #${card}${answer.reason ? `  ${answer.reason}` : ''}`),
      ...unread.map((each) => blockedLine(each, config.repo, 'unread'))].join('\n'),
    code: admission.state === 'unreadable' ? 1 : 0,
  };
}
