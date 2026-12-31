// ABOUTME: L2's next action for a ready card, or an unclaimed Coding, Review or Owner card: ignore
// it, refuse it with a reason, dispatch it under the one kind that selects it, or answer it from
// its pull request's markers, from what the forge holds of its line of work where L2's facts call
// read it. Within an attempt at it: the next provisioning step it selected, the maker as a role,
// the card attempted again, held, stopped, or escalated.

import { FIXED_LABELS, OWNER, judgeRole, roleTimeout, sameLabel, stepTimeout, workRequires, worktreeTopic } from '../config/validate.mjs';
import { BRANCH_ELSEWHERE, BRANCH_REFUSED, FETCH_FAILED, LINE_DELETED, LINE_MOVED, ROOT_NOT_ABSOLUTE, SCRATCH_REFUSED, WORKSPACE_NOT_MADE, WORKSPACE_REFUSED, topicFor } from '../execution/workspace.mjs';
import { NOT_STARTED } from '../substrate/process.mjs';
import { escalationDestination, escalationInstruction, pendingDescription, pendingEscalation, standingEscalation } from './escalation.mjs';
import { acceptanceItems, checkAcceptanceForm } from './form-check.mjs';
import { reviewAnswer, settledJudge } from './judges.mjs';
import { evidenceDigest, readMarkers } from './marker.mjs';
import { preparedJudge } from './judges.mjs';

/** Whether a card carries `label`, reading label names as GitHub does, whatever their letter case. */
const carries = (card, label) => card.labels.some((held) => sameLabel(held, label));

/**
 * A loop-raised escalate answer with the destination L2's one function answers, reading no comment:
 * L2 reads the card's comments for a role just before it would post the routing comment (`routed` in
 * `transitions.mjs`). `route` holds the configured destinations and the card's kind's maker and judges.
 */
const routed = (answer, route = {}) => answer.action === 'escalate'
  ? recoded(answer, { ...answer, destination: escalationDestination({ category: answer.category, raiser: answer.raiser, loopCause: answer.loopCause, ...route }) })
  : answer;

/** What an escalation's destination reads of `card` under `kinds`, `epicLabel` and `escalate`: the destinations, and the kind's maker and judges. */
export function routeOf(card, kinds, epicLabel, escalate) {
  const kind = kinds[kindOf({ ...card, labels: card.labels ?? [] }, kinds, epicLabel).kind];
  return { escalate, maker: kind?.maker, judges: kind?.judges };
}

/**
 * The closed set of reason codes an answer carries. A code holds nothing of the card, so it may
 * leave the host, where the answer's `reason` and `why` may not (`ARCHITECTURE.md`, boundary rule 2).
 */
export const CODES = Object.freeze([
  'status-issue', 'escalated', 'hand-label', 'answer-unread', 'no-kind', 'several-kinds', 'role-conflict', 'acceptance-form', 'line-held', 'line-merged', 'several-pull-requests', 'no-pull-request',
  'work-owed', 'maker-ended', 'attempt-again', 'attempts-alike', 'attempts-spent', 'attempt-refused', 'judges-owed', 'judges-settled', 'judge-ended', 'judge-failed-twice', 'judge-refused', 'panel-ended', 'prompt-too-long', 'diff-refused',
  'critical', 'coverage-insufficient', 'coverage-returned', 'needs-revision', 'rounds-spent', 'agents-sound', 'agents-unsound', 'owner-owed', 'conflicting', 'mergeability-unknown', 'rules-unavailable', 'gate-admits', 'gate-refuses',
]);

/**
 * `answer` carrying `code`, one of `CODES`, and `why`, in full why L2 answered so: the answer's own
 * `reason` unless one is given. Neither is enumerable: an answer compared, written as JSON or kept
 * as an action's identity is the same answer whatever they hold.
 */
export const coded = (code, answer, why = answer.reason) => Object.defineProperties({ ...answer }, { code: { value: code }, why: { value: why } });

/** `answer` carrying the code and the why of `of`, the answer it is made from. */
export const recoded = (of, answer) => coded(of.code, answer, of.why);

/**
 * `answer`, an ignore that leaves a card out of every pull, carrying as `waits` who acts next on
 * the card and what `rigger plan` names of it, each `{ on, names }`, `on` one of `author`,
 * `owner`, `forge`, `rigger` and `none`, as the table "Cards nothing would pull" gives them
 * (`R-SCHED-149`). Like the code, it is not enumerable, so the answer compared, written as JSON or
 * kept as an action's identity is the same answer whatever it holds.
 */
export const waiting = (answer, waits) => Object.defineProperty(answer, 'waits', { value: waits });

/** The escalation status of an already-read board item, without reading its workflow facts. */
export const escalationStatus = (card) => carries(card, FIXED_LABELS.escalated) ? { escalated: true } : undefined;

/**
 * Whether the board shows `card` without the escalation label its issue carries, as the timeline L2's
 * facts call read shows it: its `forge` facts' own, or the one read for the owner's answers (`answered`).
 */
const boardBehind = (card) => escalationStatus(card) === undefined && (card.answered?.labelUnshown === true
  || (card.forge?.timeline?.status === 'fulfilled' && standingEscalation(card.forge.timeline.value)?.labelled === true));

/** Why L2 refuses a Ready or Coding card whose line of work `line` the forge holds: its work would start again from the beginning over what was pushed (`R-WORK-55`). */
export const LINE_HELD = (line) => `the forge holds its line of work, ${line}, so its work would not start from the beginning`;

/** The codes of L2's refusals of a card for the forge's hold on its line of work (`R-ESCALATE-12`). */
const LINE_REFUSALS = Object.freeze(['line-held', 'line-merged', 'several-pull-requests', 'no-pull-request']);

/**
 * L2's loop-raised escalation of `card` in place of `refusal`, its refusal for the forge's hold on
 * its line of work, saying too whatever advice the refusal holds (`R-ESCALATE-12`). It names the
 * pull request and its head where exactly one is open, and otherwise neither (`R-ESCALATE-7`).
 */
const escalatedHold = (card, refusal) => routed(recoded(refusal, { action: 'escalate', class: 'card-local', category: 'ambiguous', raiser: 'loop',
  reason: refusal.advice === undefined ? refusal.reason : `${refusal.reason}. ${refusal.advice}`, line: card.forge.line,
  ...(card.forge.open.length === 1 ? { pull: card.forge.open[0].number, head: card.forge.open[0].head } : {}) }));

/**
 * The reason codes only a pull's answer for a blocked card carries. The pull alone applies the
 * blocker gate, so the Service never stores one (the architect's P4 on #1815).
 */
export const BLOCKED_CODES = Object.freeze(['blocked', 'blockers-unread']);

/** Whether `blocker`, as L0's blockers read answers one, holds its card: open, or closed for any reason but completed (`R-SCHED-143`). */
export const holds = (blocker) => blocker.state === 'open' || blocker.reason !== 'COMPLETED';

/** Whether `card`'s facts are a pull's of a Ready card its blockers keep it from: one holds it, or their read failed. */
const heldBack = (card) => card.forge?.stage === 'ready' && (card.forge.blockersUnread !== undefined || (card.forge.blockers ?? []).some(holds));

/**
 * `answer`, L2's answer for `card` but for its blockers, where the card's facts are a pull's of a
 * Ready card, whose blockers they hold as `blockers` or whose blockers read failed, as
 * `blockersUnread` (`factsCall`). A card no blocker holds and whose read answered keeps `answer`.
 * For a card a blocker holds, an ignore, and an answer carrying the escalated status, govern alone
 * (`### R-SCHED-145`, step 1); a refusal or an escalation stands, carrying as `blockedBy` each
 * blocker that holds it; and any other answer, the card would be pulled, is `{ action: 'blocked',
 * card, blockedBy }`. A card whose read failed is not known to be blocked, so each answer that
 * pulls nothing stands, carrying the failure as `blockersUnread` beside it, but for the status
 * issue's, which is no card's (`R-SCHED-27`). An escalation, which that pull must not make, is the
 * refusal it was raised from, and any other answer is `{ action: 'blocked', card, blockersUnread }`
 * (`R-SCHED-143`, `R-SCHED-145`, `R-SCHED-146`). A claim asks with the facts its pull read, in
 * which no blocker held the card, so no claim is ever answered `blocked` (the architect's P4 on
 * #1815).
 */
function gated(card, answer) {
  if (!heldBack(card)) return answer;
  const { blockers, blockersUnread: unread } = card.forge;
  const alone = answer.action === 'ignore' || answer.escalated;
  if (unread !== undefined) {
    if (carries(card, FIXED_LABELS.status)) return answer;
    if (alone || answer.action === 'refuse') return recoded(answer, { ...answer, blockersUnread: unread });
    if (answer.action === 'escalate') return recoded(answer, { action: 'refuse', card: card.number, reason: answer.reason, blockersUnread: unread });
    return coded('blockers-unread', { action: 'blocked', card: card.number, blockersUnread: unread }, `card #${card.number}'s blockers could not be read, so it is not pulled at this pull: ${unread}`);
  }
  // The copy leaves out who acts next, so `plan` says nothing of an epic or a card no kind selects that a blocker holds (`R-SCHED-157`).
  if (alone) return recoded(answer, { ...answer });
  const holding = blockers.filter(holds);
  if (answer.action === 'refuse' || answer.action === 'escalate') return recoded(answer, { ...answer, blockedBy: holding });
  return coded('blocked', { action: 'blocked', card: card.number, blockedBy: holding }, `card #${card.number} is held by ${holding.map((blocker) => `${blocker.repository}#${blocker.number}`).join(', ')}, so it is not pulled`);
}

/** The maker action selected by L2, before L3 allocates any dispatch id. */
export const actionIdentity = (answer) => JSON.stringify(answer);

/** Whether the selected action, including removal's following action, starts a maker. */
export const makerAction = (answer) => ['dispatch', 'continue'].includes((answer.action === 'remove' ? answer.following : answer).action);

/** L2's recording refusal halts the selected action, retaining the sink's original failure. */
export const recordingHalt = (message, cause) => Object.assign(new Error(message, { cause }), { halt: true });

/**
 * The names of the kinds that select a card, in the config's order: each kind any one of whose
 * `select.labels` the card carries (the owner's 1-A ruling). A kind whose labels are not a list of
 * one or more label names is refused by the config validator, so every kind read here holds one.
 */
const selecting = (card, kinds) =>
  Object.entries(kinds)
    .filter(([, kind]) => kind.select.labels.some((label) => carries(card, label)))
    .map(([name]) => name);

/**
 * The next action for a card, which is `{ number, title, body, labels }` as the forge holds
 * it, under a config's `kinds` and its `epicLabel`. A card carrying the epic label is selected by
 * no kind, whatever else it carries, and an absent `epicLabel` marks no card an epic. A card no
 * kind selects is `{ action: 'ignore' }`, and never a refusal (`R-SCHED-11`). A card more than
 * one kind selects is refused naming every one of them, in the config's order (the owner's U15
 * ruling). A card the form check refuses is refused with the form check's reason. Otherwise it is
 * `{ action: 'dispatch', kind }`. A refusal is `{ action: 'refuse', card, reason }`, naming the
 * card's number.
 *
 * A card L2's facts call handed on with its `forge` facts is answered from them, as `fromTheForge`
 * says, once a kind selects it and before the form check: refused for what the forge holds of its
 * line of work, moved to Done, left to be dispatched, or, for a Review or Owner card with one open
 * pull request from its line of work, and a Coding card with one, answered by L2's review loop, as
 * `reviewAnswer` answers it under `roles`, `provisioning` and `sink`, handed `judged`, the outcomes
 * of each judge's steps by role, and `directories`, the outcome of L1's make of each judge's
 * directory by role, where L1 could not make it. `forge`, where given, is the facts L2's settle answered for a card it moved to review,
 * which L3 hands back unread, and L2 answers the card from them as from the facts call's (the
 * architect's ruling 3, AQ4, on #467). A card handed on with none is answered as if the forge held
 * nothing L2 reads. Handed `roles`, a config's roles by name, L2 refuses a card whose
 * labels select two tiers (`R-LOOP-13`) or two providers (`R-LOOP-16`) for its kind's maker,
 * naming the role and each label, and
 * where it would also refuse the card for what the forge holds, for its acceptance's form, or for
 * both, the one refusal names each of those reasons too.
 *
 * A card carrying `hand`, the hand labels L2's facts call found on it, is answered as
 * `handRefusal` says, the continuing makers `reviewAnswer` answers included (`R-SCHED-44` to
 * `R-SCHED-49`).
 *
 * An actually selected forge refusal becomes an ambiguous escalation; composed
 * tier/provider conflicts and form or kind refusals remain refusals. An eligible closed card is
 * answered `{ action: 'remove', following }`, carrying that answer. Removal is selected between
 * attempts, never while L3 is handing back the current attempt's outcomes.
 * An item carrying the fixed status label has no card action, regardless of its other facts.
 *
 * Whether a verdict covers a Coding or Review card is read from its pull request's markers, never
 * injected: L2 takes no `fresh` input.
 *
 * A Ready card whose facts are a pull's, its blockers read beside them, is answered as `gated` says:
 * a blocker that holds it, or a read of its blockers that failed, keeps any pull from taking it. No
 * other answer applies that gate, so a claim runs on whatever blocker appears after it
 * (`R-SCHED-143`; the architect's P4 on #1815).
 *
 * `continuing` is L2's continuing-attempt answer for the card, `{ action: 'continue', pull, head,
 * markers }`, with the base branch's name as `base` where it continues for a conflict, which L3
 * hands back unread within that attempt. With it, L2 answers within the attempt
 * as below, and its maker answer is the continuing one `makerAnswer` composes.
 *
 * Handed `provisioning`, a config's provisioning steps by name, L2 answers within an attempt at the
 * card, from `outcomes`, the outcomes L3 has handed it of the attempt's steps so far, none by
 * default, as `within` says. `sink` is L5's, through which L2 records an optional step's failure,
 * and an attempt's failure with what follows it. `attempt` is the attempt's number, 1 by default,
 * which L3 hands L2 with each outcome, so L2 keeps no count of its own (the architect's ruling 1,
 * A1). `workspace` is the outcome of L1's making the attempt's workspace, where L1 could not make it,
 * or of L2's composing its maker, where L2 found the line of work moved or gone (`R-FAIL-8`).
 * `maker` is L1's maker outcome, handed unread by L3 after L2's settle. Where its dispatch never
 * started, L2 records an environment attempt failure and answers another attempt, hold or stop. For
 * any other outcome, L2 answers `settled`, ending the attempt as L2's column changes settled it.
 * Without `provisioning`, a maker outcome or `continuing`, L2 answers as above, whatever `outcomes`,
 * `sink`, `attempt` and `workspace` are (the architect's ruling 6, Q-D, on #423). A maker outcome
 * is classified even without `provisioning`. Its maker answer is the role
 * `makerAnswer` composes from `roles`, under `topic`, the rule naming the card's line of work, the
 * default rule where none is given.
 */
export function nextAction(given, kinds, epicLabel, options = {}) {
  return gated(given, answerFor(given, kinds, epicLabel, options));
}

/** L2's next action for `given` but for its blockers, as `nextAction` says. */
function answerFor(given, kinds, epicLabel, { roles, topic = worktreeTopic(), provisioning, outcomes = [], sink, attempt = 1, firstFailure, workspace, maker, forge, judged, directories, continuing, judgeSettled, judgeDispatch, escalate } = {}) {
  // A card carrying a hand label is never worked by a maker (`R-SCHED-44`, `R-SCHED-48`).
  if (judgeSettled !== undefined) return routed(settledJudge(given, judgeSettled, sink), routeOf(given, kinds, epicLabel, escalate));
  // The facts L2's settle answered are of a card it moved to review.
  const shown = forge === undefined ? given : { ...given, forge: { stage: 'review', ...forge } };
  const behind = boardBehind(shown);
  // A label only the issue's timeline shows is answered as the same label on the board (`R-ESCALATE-10`).
  const card = behind ? { ...shown, labels: [...shown.labels, FIXED_LABELS.escalated] } : shown;
  if (carries(card, FIXED_LABELS.status)) return coded('status-issue', { action: 'ignore' }, 'the item is Rigger\'s own status issue');
  const escalation = escalationStatus(card);
  if (escalation !== undefined && !(card.forge?.merged?.length > 0)) {
    return coded('escalated', { action: 'ignore', ...escalation }, behind ? `issue #${card.number} carries the escalation label, which the board does not show yet` : `the card carries the label ${FIXED_LABELS.escalated}`);
  }
  // In Ready, a hand label refuses the card once Rigger's fixed labels and the kinds' selection
  // leave it, before L2 settles which one kind selects it (`R-SCHED-44`; `ARCHITECTURE.md`, "Kinds of work").
  if (given.hand?.length > 0 && escalation === undefined && forge === undefined && (card.forge?.stage ?? 'ready') === 'ready') {
    return carries(card, epicLabel) || selecting(card, kinds).length === 0 ? unselected(card, epicLabel) : handRefused(given);
  }
  // Elsewhere, and for an escalated card, it refuses what L2 would answer but for it, as `handRefusal` says.
  if (given.hand?.length > 0) return handRefusal(given, nextAction({ ...given, hand: [] }, kinds, epicLabel, arguments[3]), forge !== undefined);
  if (judgeDispatch !== undefined) return routed(preparedJudge(card, kinds, epicLabel, judgeDispatch, { roles, provisioning, sink }));
  const betweenAttempts = continuing === undefined && forge === undefined && maker === undefined
    && !(provisioning !== undefined && (attempt !== 1 || workspace !== undefined || outcomes.length > 0));
  // A card whose owner's answer L2 could not read waits for a later pull, escalating nothing (`R-ESCALATE-33`),
  // and its refusal names what the forge holds too, where that refuses it whatever the answer says (`R-WORK-55`).
  // A card held back for its blockers is reported for each row that reaches it, so no refusal reason
  // hides another (`### R-SCHED-145`, step 3); any other card keeps the first reason, as at the base.
  const whole = escalation === undefined && heldBack(card);
  const { kind, answer } = kindOf(card, kinds, epicLabel);
  if (card.answered?.failed !== undefined) {
    const refusing = heldWhateverAnswered(card, kinds, epicLabel, { roles, sink });
    const unanswered = coded('answer-unread', { action: 'refuse', card: card.number, reason: [card.answered.failed, ...(refusing === undefined ? [] : [refusing])].join('; and ') });
    return whole ? everyReason(card, unanswered, [unanswered.reason, answer?.reason], kinds, roles) : unanswered;
  }
  // While a failed read leaves the escalation label in doubt, a selected card is refused untouched, its
  // directories kept, and two kinds selecting it are named too ("An unfinished escalation"). A merged card's label holds nothing back.
  const { timeline, merged } = card.forge ?? {};
  if (answer?.action !== 'ignore' && timeline?.status === 'rejected' && merged.length === 0) {
    const unread = `the read of issue #${card.number}'s timeline failed, so card #${card.number} is not merged, moved or worked until a later pull reads whether an escalation of it still waits for the owner: ${timeline.reason?.message ?? timeline.reason}`;
    return coded('answer-unread', { action: 'refuse', card: card.number, reason: answer === undefined ? unread : `${unread}; and ${answer.reason}` });
  }
  /** Carries the ordinary answer through an eligible closed-card removal, preserving its origin. */
  const removing = (given, forgeRefusal = false) => {
    // An answered card's dispatch names the answers it carries, so a new answer makes a new action
    // (`R-WORK-60`), and the head its maker continues from where L2's facts call read one (`R-WORK-84`).
    const ordinary = given.action === 'dispatch' && card.answered?.escalations !== undefined
      ? recoded(given, { ...given, answered: card.answered.escalations.map(({ ordinal }) => ordinal), ...(card.answered.head === undefined ? {} : { head: card.answered.head }), ...(card.answered.from === undefined ? {} : { from: card.answered.from }) }) : given;
    const facts = card.forge;
    const following = forgeRefusal && escalation === undefined ? escalatedHold(card, ordinary) : ordinary;
    if (!betweenAttempts || ordinary.action === 'ignore' || escalation !== undefined
        || !['review', 'owner'].includes(facts?.stage) || facts.closed.length === 0
        || facts.open.length > 0 || facts.merged.length > 0) return following;
    if (makerAction(following)) {
      const closed = facts.closed.map(({ number, head }) => ({ number, head })).sort((one, other) => one.number - other.number || one.head.localeCompare(other.head));
      return recoded(following, { action: 'remove', closed, following });
    }
    return recoded(following, { action: 'remove', following });
  };
  const unkinded = whole && answer?.action === 'refuse' ? everyReason(card, answer, [answer.reason], kinds, roles) : answer;
  if (unkinded !== undefined) return removing(escalation === undefined ? unkinded : recoded(unkinded, { ...unkinded, ...escalation }));
  // An unfinished escalation is retried before any dispatch, move or merge (`R-ESCALATE-9`), but only for a card
  // one kind selects, and after a closed card's removal (`R-WORK-56`).
  const unfinished = betweenAttempts && escalation === undefined ? unfinishedAnswer(card) : undefined;
  if (unfinished !== undefined) return removing(unfinished);
  const described = betweenAttempts && escalation === undefined ? describedAnswer(card) : undefined;
  if (described !== undefined) return described;
  if (continuing !== undefined) {
    const tier = roles === undefined ? undefined : tierOf(card, kinds[kind].maker, roles[kinds[kind].maker]);
    return within(card, kind, kinds[kind], { roles, tier: tier?.tier, topic, provisioning: provisioning ?? {}, outcomes, sink, attempt, firstFailure, workspace, maker, continuing });
  }
  const held = card.forge === undefined ? undefined : fromTheForge(card);
  if (held?.action === 'ignore' || held?.action === 'move') return escalation === undefined ? held : recoded(held, { ...held, ...escalation });
  if (held?.action === 'judge') {
    const reviewed = reviewAnswer(card, kinds, epicLabel, { roles, provisioning, sink, outcomes: judged, directories });
    // The review loop refuses a card for its line of work only in Coding, and that escalates as every other such refusal does.
    if (reviewed.code === 'line-held') return escalatedHold(card, reviewed);
    // L3 hands a continuing answer back without the forge's facts, so one for a conflict carries the base branch's name.
    return routed(reviewed.code === 'conflicting' ? recoded(reviewed, { ...reviewed, base: card.forge.open[0].base }) : reviewed, routeOf(card, kinds, epicLabel, escalate));
  }
  const form = checkAcceptanceForm(card);
  const makerRole = kinds[kind].maker;
  const tier = roles === undefined ? undefined : tierOf(card, makerRole, roles[makerRole]);
  const conflicts = conflictsOf(card, makerRole, roles);
  // Without a tier or provider conflict, what the forge holds is refused before the acceptance's
  // form, as at the base. With one, no reason replaces another, so the one refusal names every
  // reason that applies (`R-LOOP-13`, `R-LOOP-16`, `R-WORK-19`; the amended acceptance of #484).
  const reasons = conflicts.length === 0 && !whole
    ? [held?.reason ?? (form.admitted ? undefined : form.reason)]
    : [...conflicts, held?.reason, form.admitted ? undefined : form.reason];
  const named = reasons.filter((reason) => reason !== undefined);
  if (named.length > 0) return removing(coded(conflicts.length > 0 ? 'role-conflict' : held?.code ?? 'acceptance-form', { action: 'refuse', card: card.number, reason: named.join('; and '), ...escalation }), conflicts.length === 0 && held?.action === 'refuse');
  if (provisioning === undefined && maker === undefined) return removing(coded('work-owed', { action: 'dispatch', kind }, `the card is owed an attempt under its kind, ${kind}`));
  return removing(within(card, kind, kinds[kind], { roles, tier: tier?.tier, topic, provisioning: provisioning ?? {}, outcomes, sink, attempt, firstFailure, workspace, maker }));
}

/**
 * L2's answer for `card` where its newest escalation is unfinished, as `pendingEscalation` reads its
 * events, which the facts call hands as `history` for a card with no escalation label that is in
 * Coding, in Review, or in Owner without exactly one open pull request. A card whose pull request
 * merged is not retried (`R-WORK-35`). Where only the label is in doubt, the issue's timeline,
 * `card.forge.timeline`, decides, whose failed read `answerFor` has refused. Any other card is
 * answered undefined.
 */
function unfinishedAnswer(card) {
  const { forge, history } = card;
  if (history === undefined || forge.merged.length > 0) return undefined;
  const pending = pendingEscalation(history, forge.stage);
  if (pending === undefined) return undefined;
  if (pending.labelUnread && standingEscalation(forge.timeline.value) === undefined) return undefined;
  const { category, reason } = pending.retry;
  return coded(pending.judgeFailure ? 'judge-failed-twice' : 'escalated', pending.retry,
    `card #${card.number}'s escalation in category ${category} was recorded, and it is unfinished, so it is escalated again: ${reason}`);
}

/**
 * L2's answer for `card`, a Coding card whose maker changed only its pull request's description, where
 * the set-aside comment or the move to Review did not finish, as `pendingDescription` reads its events:
 * the move, with what its set-aside comment says where the pull request shows none (`R-LOOP-33`). A
 * pull request at another head than the event names is answered as any other, as undefined says.
 */
function describedAnswer(card) {
  const { forge, history } = card;
  if (history === undefined || forge.stage !== 'coding' || forge.open.length !== 1 || forge.merged.length > 0) return undefined;
  const described = pendingDescription(history);
  const [open] = forge.open;
  if (described === undefined || described.pull !== open.number || described.head !== open.head) return undefined;
  const { comments } = forge;
  if (comments.status !== 'fulfilled') throw new Error(`card #${card.number}'s read of the pull request's comments failed, so L2 finishes no set-aside comment on it: ${comments.reason?.message}`, { cause: comments.reason });
  const { pull, head, digest, judges, dispatch } = described;
  const setAside = { card: card.number, pull, head, digest, judges, dispatch };
  const shown = readMarkers(comments.value, { ...setAside, count: 0 }).answeredBy.includes(dispatch);
  return coded('judges-owed', { action: 'move', to: 'review', ...(shown ? {} : { setAside }) },
    `card #${card.number}'s maker changed only the description of pull request #${pull}, and its judges are not sent back yet`);
}

/**
 * L2's answer for `card`, which carries the hand labels `card.hand`, in place of `answer`, what it
 * answers but for them: in Ready, a refusal naming each in place of any answer but an ignore, and
 * in any other column in place of a maker's attempt, which `settled`, a card L2's settle moved to
 * review, never is in Ready (`R-SCHED-46`, `R-SCHED-48`). A Coding card's escalation for the forge's
 * hold on its line of work is instead that refusal (`R-ESCALATE-36`). Every other answer stands (`R-SCHED-49`).
 */
function handRefusal(card, answer, settled) {
  const ready = (settled ? 'review' : card.forge?.stage) ?? 'ready';
  // An ignore, or the escalated status a fixed label carries, governs before any hand label (`R-SCHED-44`).
  // A card no kind selects names no one who acts next where it carries a hand label (`R-SCHED-44`, `R-SCHED-155`).
  if (answer.code === 'no-kind' && !answer.escalated) return unselected(card, undefined, answer.why);
  if (ready === 'coding' && answer.action === 'escalate' && LINE_REFUSALS.includes(answer.code)) {
    return recoded(answer, { action: 'refuse', card: card.number, reason: answer.code === 'line-held' ? LINE_HELD(card.forge.line) : answer.reason });
  }
  if (answer.action === 'ignore' || answer.escalated || (ready !== 'ready' && !makerAction(answer))) return answer;
  return handRefused(card);
}

/** L2's refusal of `card` for `card.hand`, the hand labels it carries, naming each (`R-SCHED-46`). */
function handRefused(card) {
  const names = card.hand.map((label) => `\`${label}\``).join(', ');
  return coded('hand-label', { action: 'refuse', card: card.number, reason: card.hand.length === 1 ? `it carries the hand label ${names}, which marks work a person does` : `it carries the hand labels ${names}, which mark work a person does` });
}

/** Each reason `card`'s labels refuse it for its maker, the role named `name`: their selecting two tiers for it, or two providers (`R-LOOP-13`, `R-LOOP-16`). */
const conflictsOf = (card, name, roles) => (roles === undefined ? [] : [tierOf(card, name, roles[name]), providerOf(card, name, roles[name])])
  .map(({ conflict }) => conflict).filter((conflict) => conflict !== undefined);

/**
 * `refusal`, L2's refusal of `card`, naming the reasons `own` and then each other one that refuses
 * it: its labels' conflicts, where every kind selecting it names the
 * one maker, as kinds naming different makers leave it none; what the forge holds of its line of
 * work, unless the owner's answer is unread, where `own` holds what `heldWhateverAnswered` names of
 * it; and its acceptance's form.
 */
function everyReason(card, refusal, own, kinds, roles) {
  const makers = new Set(selecting(card, kinds).map((name) => kinds[name].maker));
  const held = card.forge === undefined || card.answered?.failed !== undefined ? undefined : fromTheForge(card);
  const form = checkAcceptanceForm(card);
  const reasons = [...own, ...(makers.size === 1 ? conflictsOf(card, [...makers][0], roles) : []), held?.action === 'refuse' ? held.reason : undefined, form.admitted ? undefined : form.reason];
  return recoded(refusal, { ...refusal, reason: reasons.filter((reason) => reason !== undefined).join('; and ') });
}

/**
 * L2's answer for `card`, which no kind selects, `why` saying whether it is an epic under
 * `epicLabel`. It names no one who acts next where the card carries a hand label (`R-SCHED-155`).
 */
const unselected = (card, epicLabel, why = carries(card, epicLabel) ? 'the card is an epic' : 'no kind selects the card') => {
  const answer = coded('no-kind', { action: 'ignore' }, why);
  return card.hand?.length > 0 ? answer : waiting(answer, [{ on: 'none', names: `card #${card.number}: ${why}` }]);
};

/**
 * The kind that selects `card` under `kinds` and `epicLabel`, as `{ kind }`, its name, or as
 * `{ answer }`, what L2 answers for a card no kind selects or more than one does, as `nextAction`
 * says.
 */
export function kindOf(card, kinds, epicLabel) {
  const names = carries(card, epicLabel) ? [] : selecting(card, kinds);
  if (names.length === 0) return { answer: unselected(card, epicLabel) };
  if (names.length > 1) return { answer: coded('several-kinds', { action: 'refuse', card: card.number, reason: `selected by more than one kind: ${names.join(', ')}` }) };
  return { kind: names[0] };
}

/** Pull requests by number, as a refusal names them. */
const numbered = (pulls) => pulls.map((pull) => `#${pull.number}`).join(', ');

/**
 * What L2 answers for `card` from what the forge holds of its line of work, its `forge` facts as
 * L2's facts call read them, or nothing where those facts leave the card to be dispatched.
 *
 * A merged pull request from the line of work moves a Review or Owner card to Done, whoever merged
 * it (the architect's r2 ruling 5 on #642), and refuses a Ready or Coding card, naming the pull
 * request. The line of work itself refuses a Ready or Coding card, naming it: its work would start
 * again from the beginning over what was pushed (`R-WORK-19`; the owner's O6 on #467). A Review or
 * Owner card with one open pull request, and a Coding card with one, is answered `{ action:
 * 'judge' }`, which `nextAction` answers by L2's review loop, and a Review or Owner card with more
 * is refused, naming each. A Review card whose line of work is on the forge with no pull request
 * from it is refused, naming the line of work, and a Review card the forge holds nothing for is
 * done again from the beginning (`R-WORK-24`). An Owner card with no pull request is refused,
 * naming its line of work where the forge holds it and saying it holds none otherwise.
 */
function fromTheForge(card) {
  const { stage, line, branch, open, merged } = card.forge;
  const MERGED = `the forge holds pull request ${numbered(merged)}, merged from its line of work ${line}`;
  const refuse = (code, reason) => coded(code, { action: 'refuse', card: card.number, reason });
  // An answered card no maker has exited for since the answer is started again, or refused naming
  // each open pull request where it has more than one (`R-WORK-57`).
  if (card.answered?.binds && merged.length === 0 && open.length !== 1) {
    return open.length === 0 ? undefined : refuse('several-pull-requests', `the forge holds more than one open pull request from its line of work ${line}: ${numbered(open)}`);
  }
  if (merged.length > 0) return ['review', 'owner'].includes(stage) ? coded('line-merged', { action: 'move', to: 'done' }, MERGED) : refuse('line-merged', MERGED);
  if (['review', 'owner'].includes(stage) || (stage === 'coding' && open.length === 1)) {
    if (open.length === 1) return { action: 'judge' };
    if (open.length > 1) return refuse('several-pull-requests', `the forge holds more than one open pull request from its line of work ${line}: ${numbered(open)}`);
  }
  if (stage === 'owner') return refuse('no-pull-request', branch ? `the forge holds its line of work ${line} with no pull request from it` : `the forge holds no pull request from its line of work ${line}, open or merged`);
  if (branch || open.length > 0) return refuse('line-held', LINE_HELD(line));
  return undefined;
}

/**
 * Why what the forge holds of `card`'s line of work refuses it whatever the owner's answer L2 could
 * not read says (`R-WORK-55`), or nothing where the next pull, or an answer, may let the card be
 * worked: a card in neither Ready nor Coding, one the forge holds no open or merged pull request
 * for (`R-WORK-65`), and a Coding card whose one open pull request `reviewAnswer` continues, asked
 * as if every ruling came before the answer: a fault that must not merge is then continued
 * (`R-ESCALATE-34`), as the unread answer may have it.
 */
function heldWhateverAnswered(card, kinds, epicLabel, options) {
  const { stage, open = [], merged = [] } = card.forge ?? {};
  if (!['ready', 'coding'].includes(stage) || open.length + merged.length === 0) return undefined;
  const held = fromTheForge(card);
  const answer = held.action === 'judge' ? reviewAnswer({ ...card, answered: { starts: {} } }, kinds, epicLabel, options) : held;
  return answer.action === 'refuse' ? answer.reason : undefined;
}

/**
 * What L2 answers within an attempt at `card` under the kind named `kind`, declared as `declared`, once L3 has handed it `outcomes`, the
 * outcomes of the attempt's steps so far, in order: `{ step }`, the next step it selected, with
 * its name and what L1 runs; `{ maker }`, the kind's maker as a role answer, running at `tier`,
 * once every selected step has an outcome and no required one failed; or, for a required step that failed, or a `workspace` L1
 * could not make, or a maker outcome rejected with `NOT_STARTED`, the card attempted again, held
 * or stopped, as `failedAttempt` says. Any other maker outcome is answered `settled` to end the attempt.
 *
 * An optional step's failure is recorded through `sink` as an L2 `step.failed` event under the card,
 * and the attempt goes on (`R-PROV-2`). L3 asks again after each outcome, so only the newest
 * outcome's failure is recorded, and each is recorded once. A sink that refuses it has L2 answer
 * no action, naming the card, the step and the refusal.
 */
function within(card, kind, declared, { roles, tier, topic, provisioning, outcomes, sink, attempt, firstFailure, workspace, maker, continuing }) {
  if (workspace !== undefined) return failedAttempt(card, attempt, firstFailure, unmade(workspace, card), sink);
  if (maker !== undefined) {
    if (maker?.status === 'rejected' && [NOT_STARTED, SCRATCH_REFUSED].includes(maker.reason?.code)) {
      return failedAttempt(card, attempt, firstFailure, { maker: declared.maker, status: maker.status, code: maker.reason.code, reason: maker.reason.message, ...dispatchOf(maker) }, sink);
    }
    return coded('maker-ended', { action: 'settled' }, maker?.reason?.message ?? `attempt ${attempt}'s maker ran and was settled`);
  }
  const steps = selectedSteps(card, declared, provisioning);
  if (outcomes.length > steps.length) {
    throw new Error(`card #${card.number} has ${outcomes.length} outcome(s) and L2 selected ${steps.length} step(s) for it, so L2 answers no action`);
  }
  for (const [at, outcome] of outcomes.entries()) {
    const name = steps[at];
    const failure = failed(outcome, provisioning[name], card, name);
    if (failure === undefined) continue;
    if (workRequires(provisioning[name])) return failedAttempt(card, attempt, firstFailure, { step: name, ...failure, ...dispatchOf(outcome) }, sink);
    if (at === outcomes.length - 1) {
      try {
        sink.emitter({ layer: 'L2', card: card.number }).emit('step.failed', { step: name, ...failure, optional: true });
      } catch (refusal) {
        throw recordingHalt(`card #${card.number}'s optional step \`${name}\` failed, and the event sink refused to record it, so L2 answers no action: ${refusal.message}`, refusal);
      }
    }
  }
  if (outcomes.length === steps.length) return coded('work-owed', { action: 'dispatch', kind, maker: makerAnswer(card, declared.maker, roles?.[declared.maker] ?? {}, tier, topicFor(topic, card.number), continuing) }, `the card is owed the work of its maker, ${declared.maker}`);
  return coded('work-owed', { action: 'dispatch', kind, step: stepAnswer(steps[outcomes.length], provisioning) }, `the card is owed its provisioning step ${steps[outcomes.length]}`);
}

/** The dispatch id L3 tagged `outcome` with, as a failure carries it, so a hold's notice names it; none where it carries none. */
const dispatchOf = (outcome) => (outcome?.dispatch === undefined ? {} : { dispatch: outcome.dispatch });

/** L2's answer for the provisioning step named `name`: its name, and what L1 runs, as `provisioning` declares it. */
export function stepAnswer(name, provisioning) {
  const { run, cwd, timeout } = provisioning[name];
  return { name, run, ...(cwd === undefined ? {} : { cwd }), ...(timeout === undefined ? {} : { timeout }) };
}

/** How many times L2 has a card attempted before it stops it: the first attempt and one more (`R-FAIL-2`). */
const ATTEMPTS = 2;

/** Whether two failures L1 reported as environment failures are the same R-FAIL-6 host way. */
function sameWay(first, second) {
  if (first?.class !== 'environment' || second.class !== 'environment') return false;
  if (first.judge !== undefined || second.judge !== undefined) return first.judge === second.judge && first.row === second.row && ['provider', 'file', 'path', 'variable'].every((key) => first[key] === second[key]);
  if (first.workspace !== undefined || second.workspace !== undefined) return first.workspace !== undefined && second.workspace !== undefined && first.code === second.code;
  if (first.maker !== undefined || second.maker !== undefined) return first.maker !== undefined && second.maker !== undefined;
  if (first.step === undefined || second.step === undefined || first.step !== second.step) return false;
  const neverStarted = (failure) => failure.reason !== undefined;
  return neverStarted(first) === neverStarted(second);
}

/**
 * What L2 answers for `card`'s attempt numbered `attempt`, which failed before its maker ran as `what`
 * says, once it has recorded the failure and its decision through `sink`. A card-local refusal
 * answers `escalate`, as ambiguous with raiser `loop`, naming every refusal in the attempt pair.
 * Its `from` names Coding, where the claimed attempt runs. An environment attempt before the last is followed
 * by `{ action: 'again', card, attempt, failure }`, naming the attempt to make next. The last is
 * `{ action: 'hold', card, firstFailure, failure }` when both failures are the same R-FAIL-6 host
 * way; otherwise it is `{ action: 'stop', card, failure }`.
 *
 * L2 records an `attempt.failed` event under the card, naming the attempt, what failed and why,
 * and the failure's class, then an `attempt.decided` event naming the attempt and whether the card
 * is attempted `again`, held, stopped or escalated. A sink that refuses either has L2 answer no action, naming the
 * card, the attempt and the refusal: the refusal is the halt, and spends no attempt.
 */
export function failedAttempt(card, attempt, firstFailure, what, sink) {
  const cardLocal = [WORKSPACE_REFUSED, BRANCH_ELSEWHERE, SCRATCH_REFUSED].includes(what.code);
  const out = [LINE_MOVED, LINE_DELETED, BRANCH_REFUSED, ROOT_NOT_ABSOLUTE].includes(what.code);
  const failure = { class: cardLocal ? 'card-local' : out ? 'out' : 'environment', ...what };
  const refusals = [firstFailure, failure].filter((each) => each?.class === 'card-local');
  const again = refusals.length === 0 && failure.class === 'environment' && attempt < ATTEMPTS;
  if (attempt === ATTEMPTS && firstFailure === undefined) throw new Error(`card #${card.number}'s second attempt failed without its first attempt's failure, so L2 answers no action`);
  const hold = refusals.length === 0 && !again && sameWay(firstFailure, failure);
  const { dispatch, ...recorded } = failure;
  // The sink stamps a dispatch's id itself, so both events use the failure's context.
  const events = sink.emitter({ layer: 'L2', card: card.number, ...(dispatch === undefined ? {} : { dispatch }) });
  try {
    events.emit('attempt.failed', { attempt, ...recorded });
    events.emit('attempt.decided', { attempt, decision: refusals.length > 0 ? 'escalate' : again ? 'again' : hold ? 'hold' : 'stop', ...(hold ? { failures: [firstFailure, failure] } : {}) });
  } catch (refusal) {
    throw recordingHalt(`card #${card.number}'s attempt ${attempt} failed, and the event sink refused to record it, so L2 answers no action: ${refusal.message}`, refusal);
  }
  if (refusals.length > 0) return routed(coded('attempt-refused', { action: 'escalate', class: 'card-local', category: 'ambiguous', raiser: 'loop', reason: refusals.map((each) => each.reason).join('\n'), card: card.number, failure, from: 'coding' }));
  const why = [firstFailure, failure].filter((each) => each !== undefined).map((each) => JSON.stringify(each)).join('\n');
  return again ? coded('attempt-again', { action: 'again', card: card.number, attempt: attempt + 1, failure }, why)
    : hold ? coded('attempts-alike', { action: 'hold', card: card.number, firstFailure, failure }, why) : coded('attempts-spent', { action: 'stop', card: card.number, failure }, why);
}

/**
 * How L1 failed to make `card`'s workspace, or how L2 found its line of work moved or gone composing
 * its maker, as `outcome`, its rejection, says: the path and why.
 * Any other outcome is no workspace's failure, so L2 answers no action for it, naming the card.
 */
function unmade(outcome, card) {
  const code = outcome?.reason?.code;
  if (outcome?.status !== 'rejected' || ![WORKSPACE_NOT_MADE, WORKSPACE_REFUSED, BRANCH_ELSEWHERE, LINE_MOVED, LINE_DELETED, FETCH_FAILED, BRANCH_REFUSED, ROOT_NOT_ABSOLUTE].includes(code)) {
    const read = outcome?.status === 'rejected' ? outcome.reason?.message : JSON.stringify(outcome);
    throw new Error(`card #${card.number}'s workspace has an outcome that is not L1's failure to make it, so L2 answers no action for it: ${read}`, { cause: outcome?.reason });
  }
  return { workspace: outcome.reason.path, ...(code === WORKSPACE_NOT_MADE ? {} : { code }), reason: outcome.reason.message };
}

/**
 * How `step`'s `outcome` failed, or nothing where it did not: why a command that never started did
 * not, the time of one its timeout ended, or the exit code of one that exited non-zero.
 *
 * Any other outcome, such as an event the sink refused, is no step's failure. It is the halt,
 * which L3 passes on to its caller, so L2 answers no action for it and names the card and step.
 */
export function failed(outcome, step, card, name) {
  if (outcome?.status === 'rejected' && outcome.reason?.code === NOT_STARTED) return { reason: outcome.reason.message };
  if (outcome?.status !== 'fulfilled' || !Number.isInteger(outcome.value?.exit)) {
    const read = outcome?.status === 'rejected' ? outcome.reason?.message : JSON.stringify(outcome);
    throw new Error(`card #${card.number}'s step \`${name}\` has an outcome that is neither L1's result nor a command that never started, so L2 answers no action for it: ${read}`, { cause: outcome?.reason });
  }
  const { exit, timedOut } = outcome.value;
  if (timedOut) return { timeout: stepTimeout(step) };
  if (exit !== 0) return { exit };
  return undefined;
}

/**
 * The names of the steps `kind` runs for `card`, in the order the kind lists them: each step the
 * kind lists that selects nothing, or one of whose `select.labels` the card carries.
 */
export const selectedSteps = (card, kind, provisioning) => (kind.provisioning ?? [])
  .filter((name) => provisioning[name].select?.labels.some((label) => carries(card, label)) ?? true);

/**
 * The tier the role named `name`, declared as `role`, runs at for `card`, as `{ tier }`: the tier
 * the labels its `labels` names that the card carries select, or its own `tier` where the card
 * carries none of them (`R-LOOP-12`). Where those labels select more than one tier, it is
 * `{ conflict }`, the refusal's reason, naming the role, as the card's `part`, `maker` or `judge`,
 * and each such label (`R-LOOP-13`).
 */
export function tierOf(card, name, role, part = 'maker') {
  const { value, conflict } = selected(card, name, role.labels, role.tier, part, 'tiers');
  return conflict === undefined ? { tier: value } : { conflict };
}

/**
 * The provider the role named `name`, declared as `role`, runs on for `card`, as `{ provider }`:
 * the provider the labels its `providerLabels` names that the card carries select, or its own
 * `provider` where the card carries none of them (`R-LOOP-16`). Where those labels select more than
 * one provider, it is `{ conflict }`, the refusal's reason, naming the role, as the card's `part`,
 * and each such label.
 */
export function providerOf(card, name, role = {}, part = 'maker') {
  const { value, conflict } = selected(card, name, role.providerLabels, role.provider, part, 'providers');
  return conflict === undefined ? { provider: value } : { conflict };
}

/**
 * What the labels `labels` maps that `card` carries select for the role named `name`, or `fallback`
 * where it carries none, as `{ value }`; or, where they select more than one value, `{ conflict }`,
 * naming the role as the card's `part` and each label with the value it selects, `what` naming the
 * values.
 */
function selected(card, name, labels, fallback, part, what) {
  const selecting = Object.entries(labels ?? {}).filter(([label]) => carries(card, label));
  const values = [...new Set(selecting.map(([, value]) => value))];
  if (values.length > 1) {
    const named = selecting.map(([label, value]) => `${label} (${value})`).join(', ');
    return { conflict: `carries labels selecting different ${what} for its ${part} role \`${name}\`: ${named}` };
  }
  return { value: values[0] ?? fallback };
}

/**
 * The panel function: the judges of `kind`, declared as a config's kind is, that `card` needs, in
 * the kind's order, each with the provider it must run on, from `roles`, a config's roles by name.
 * The owner is `{ role: 'owner' }`, with no provider. An agent judge is `{ role, provider }`: a
 * plain role name runs on its role's provider as `providerOf` answers it, a fixed rule on its
 * provider, and a map on the provider it names for the maker's, as `providerOf` answers that.
 * Where an entry carries a rule, its role's `provider` and `providerLabels` are unread. Where the
 * card's labels select two providers for the maker or for a plain-named judge, it answers one `{
 * conflict }` in place of every entry, naming each role and label (`D24`; `R-LOOP-16`, `R-LOOP-17`).
 * The dispatch, the marker's instruction and the gate all take a judge's provider from it.
 */
export function panelOf(card, kind, roles = {}) {
  const maker = providerOf(card, kind.maker, roles[kind.maker]);
  const entries = kind.judges.map((entry) => {
    const role = judgeRole(entry);
    if (role === OWNER) return { role };
    if (typeof entry === 'string') {
      const { provider, conflict } = providerOf(card, role, roles[role], 'judge');
      return conflict === undefined ? { role, provider } : { conflict };
    }
    return { role, provider: typeof entry.provider === 'string' ? entry.provider : entry.provider[maker.provider] };
  });
  const conflicts = [maker, ...entries].map((each) => each.conflict).filter((conflict) => conflict !== undefined);
  return conflicts.length > 0 ? [{ conflict: conflicts.join('; and ') }] : entries;
}

/**
 * L2's answer for `card`'s maker, the role named `name` and declared as `role`, running at `tier`
 * on the line of work `line`: its name and agent file as declared, its provider as `providerOf`
 * answers it, its time as
 * `roleTimeout` answers it, the prompt L2 composes, `instruction` and then `evidence`, and
 * `digest`, the evidence digest L1 records at `dispatch.start`.
 *
 * The evidence is the card's number, title and acceptance, read as `R-CARD-12` reads it. The
 * instruction is Rigger's contract with every maker, so no role prompt spends words on it (the M4
 * decomposition's §2.5, on #467). It says Rigger dispatched
 * the session, which a role prompt can condition on. A maker that cannot meet an item receives
 * the escalation note instruction. Every maker is told how long its dispatch may run, and what a stop
 * keeps (`R-WORK-83`). L2 gives the owner's answers where L3 composes the maker's
 * dispatch (`composed` in `transitions.mjs`, `R-ESCALATE-31`).
 *
 * Handed `continuing`, L2's continuing-attempt answer, the instruction names the open pull request
 * and the head L2 read, and asks for commits pushed to the line of work rather than a pull request
 * opened, and the evidence also holds each marker the answer hands the maker, as `rulings` says, or
 * how to resolve the conflict it continues for, as `merging` says.
 */
function makerAnswer(card, name, role, tier, line, continuing) {
  const { agent } = role;
  const { provider } = providerOf(card, name, role);
  const instruction = [
    `Rigger dispatched this session, unattended, as the maker for card #${card.number}.`,
    `This workspace is on the card's line of work, the branch \`${line}\`.`,
    ...(continuing === undefined
      ? [`Once your work meets every acceptance item below, open a pull request from \`${line}\`.`]
      : [
        `This is a continuing attempt on its open pull request #${continuing.pull}, at head \`${continuing.head}\`.`,
        `Once your work meets every acceptance item and answers every ruling below, push your commits to \`${line}\`, so they reach pull request #${continuing.pull}. Open no other pull request.`,
      ]),
    `Never switch this workspace off \`${line}\`, never detach \`HEAD\`, and never add a worktree inside this workspace.`,
    ...starting(card, line, continuing),
    `This dispatch is stopped after ${wholeMinutes(roleTimeout(role))}. Commit as you go: a stop keeps your commits on this machine, and loses edits you have not committed.`,
    escalationInstruction(card),
    '',
    '',
  ].join('\n');
  const evidence = [
    `Card #${card.number}: ${card.title}`, '', 'Acceptance:', ...acceptanceItems(card.body).map((item) => `- ${item}`), '',
    ...(continuing === undefined ? [] : [...rulings(continuing), ...merging(line, continuing), '']),
  ].join('\n');
  return { role: name, agent, provider, tier, timeout: roleTimeout(role), instruction, evidence, digest: evidenceDigest(evidence) };
}

/** `time`, in milliseconds, in the whole minutes a maker is told its dispatch may run for (`R-WORK-83`). */
function wholeMinutes(time) {
  const minutes = Math.floor(time / 60_000);
  return minutes < 1 ? 'less than 1 minute' : `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

/**
 * The lines of an answered card's maker's instruction saying where its work starts (`R-WORK-84`):
 * from the line of work as the forge holds it, at the head L2 read, where the answer names one; or
 * from the beginning over a line the forge still holds, whose commits its pushed line holds beneath
 * its own, without their files, so an ordinary push is enough. A continuing attempt, or a card the
 * forge holds no line for, needs neither.
 */
function starting(card, line, continuing) {
  if (continuing !== undefined || card.answered === undefined) return [];
  if (card.answered.from !== undefined) return [`This workspace holds \`${line}\` as the forge holds it, at \`${card.answered.from}\`: continue the card's work from it.`];
  const earlier = card.answered.replaces;
  if (earlier === undefined) return [];
  const named = spanned(line);
  return [`This attempt starts the card's work again from the beginning. The forge still holds an earlier ${named}, at \`${earlier}\`. Before you change anything, put its commits beneath your work without its files: run ${fetching(line)}, then \`git merge -s ours --no-edit ${earlier}\`. Push your work with ${pushing(line)}. Where the fetch or the merge fails, or the forge refuses the push because ${named} moved, stop: push nothing further, replace nothing there, and escalate the card as ambiguous, naming \`${earlier}\` and what the forge now holds at ${named}.`];
}

/**
 * The lines of a continuing maker's evidence naming what it answers: each marker `continuing`
 * hands it, by its role and verdict, each unmet item by its ordinal and text, and its `toSound`
 * where it gives one, or, with no marker, the forge's reading of the pull request as conflicting.
 */
function rulings({ pull, head, markers }) {
  if (markers.length === 0) return [`The forge reads pull request #${pull} as conflicting with its base at head ${head}.`];
  return [
    `Rulings at head ${head}:`,
    ...markers.flatMap(({ role, verdict, unmet, toSound }) => [
      `- ${role}: ${verdict}`,
      ...unmet.map(({ item, text }) => `  - item ${item} unmet: ${text}`),
      ...(toSound === undefined ? [] : [`  - to make it sound: ${toSound}`]),
    ]),
  ];
}

/**
 * `text` as a Markdown code span, opened with more backticks than it holds together, since a branch
 * name may hold one.
 */
function spanned(text) {
  let fence = '`';
  while (text.includes(fence)) fence += '`';
  return fence === '`' ? `\`${text}\`` : `${fence} ${text} ${fence}`;
}

/** `text` as one literal bash argument, quoted only where bash could read a character of it otherwise. */
const argument = (text) => (/^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replaceAll("'", "'\\''")}'`);

/**
 * The commands that fetch `branch` from the forge and push the line of work `line` to it, each a code
 * span. Each ref is named in full, since a tag may share a branch's name.
 */
const fetching = (branch) => spanned(`git fetch origin ${argument(`refs/heads/${branch}`)}`);
const pushing = (line) => spanned(`git push origin ${argument(`refs/heads/${line}:refs/heads/${line}`)}`);

/**
 * The lines of a continuing maker's evidence naming each git command that brings the pull request's
 * base branch into the line of work `line`, for a conflict, which hands the maker no marker, and what
 * to do where it cannot be resolved (`R-CONFLICT-1`, `R-WORK-50`). The shipped Claude settings allow
 * each command, so a command added here needs its rule there. The merge takes what the fetch brought,
 * since the clone may not track the base. `--ff` is git's default, given in case `merge.ff` is `only`,
 * which refuses this merge.
 */
function merging(line, { markers, base }) {
  if (markers.length > 0) return [];
  return [
    `Merge the base branch into your line of work: run ${fetching(base)}, then \`git merge --ff FETCH_HEAD\`. Where the merge stops, resolve each path in conflict, stage it by name with \`git add\`, and run \`git commit --no-edit\`. Then run ${pushing(line)}.`,
    'Where you cannot resolve the conflict, run `git merge --abort` and escalate as `ambiguous`, naming each path in conflict.',
  ];
}
