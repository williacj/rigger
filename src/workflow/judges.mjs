// ABOUTME: L2's review loop for a card with one open pull request: its answer from the verdict
// markers at the pull request's head and acceptance digest, its rounds, the forge's mergeability
// and the gate rule; and its judge answer, naming the agent judges owed a marker, each with its
// steps, the evidence they all share, and the instruction asking each for its marker.

import { OWNER, judgeRole, roleTimeout, workRequires } from '../config/validate.mjs';
import { SCRATCH_REFUSED, WORKSPACE_NOT_MADE, WORKSPACE_REFUSED } from '../execution/workspace.mjs';
import { EFFECTIVE_RULES_UNAVAILABLE } from '../substrate/forge/read.mjs';
import { NOT_STARTED } from '../substrate/process.mjs';
import { EVENT_REFUSED } from '../substrate/process.mjs';
import { acceptanceItems, checkAcceptanceForm } from './form-check.mjs';
import { GATE_CONTEXT, gateAnswer } from './gate.mjs';
import { acceptanceDigest, evidenceDigest, markerCheck, markerInstruction, readMarkers, WRITERS } from './marker.mjs';
import { coded, failed, failedAttempt, kindOf, LINE_HELD, panelOf, recoded, recordingHalt, selectedSteps, stepAnswer, tierOf, waiting } from './next-action.mjs';
import { dispatched } from './marker.mjs';
import { holdsDispatch, reasonNaming, ruledAfterAnswer, ruledAfterExit, standingEscalation, unreadNotes } from './escalation.mjs';
import { ADAPTERS } from '../substrate/providers/adapters.mjs';

/** Why judges of `roles` are dispatched, all but those of `withheld`. */
const owing = (roles, withheld = []) => `these judges owe a marker at the head and acceptance: ${roles.join(', ')}${withheld.length === 0 ? '' : `; not dispatched: ${withheld.join(', ')}`}`;

/** L2 fills the minted id before preparing the prompt the provider's adapter will receive. */
export function preparedJudge(card, kinds, epicLabel, { judge, id }, options) {
  const full = dispatched(judge, id);
  const limit = ADAPTERS[judge.provider]?.promptLimit;
  if (limit === undefined || Buffer.byteLength(full.instruction + full.evidence, 'utf8') <= limit) return coded('judges-owed', { action: 'judge', judges: [full] }, owing([judge.role]));
  const paths = changedPaths(card.forge.diff.value);
  const diff = `Changed lines were omitted because the prompt exceeded the provider's limit of ${limit} UTF-8 bytes.\nChanged paths:\n${paths.map((path) => JSON.stringify(path)).join('\n')}`;
  const { judges, ...next } = judgeAnswer({ ...card, forge: { ...card.forge, diff: { status: 'fulfilled', value: diff } } }, kinds, epicLabel, options);
  const bounded = dispatched(judges.find((each) => each.role === judge.role), id);
  if (Buffer.byteLength(bounded.instruction + bounded.evidence, 'utf8') > limit) return coded('prompt-too-long', {
    action: 'escalate', category: 'ambiguous', raiser: 'loop', pull: judge.facts.pull, head: judge.facts.head, from: card.forge.stage,
    reason: `Judge ${judge.role}'s prompt still exceeds its provider's limit of ${limit} UTF-8 bytes with changed paths in place of changed lines.`,
  });
  return coded('judges-owed', { ...next, judges: [bounded] }, owing([judge.role]));
}

/** Git quotes control characters and UTF-8 bytes with C escapes; JSON does not read its octal escapes. */
function gitPath(text) {
  if (!text.startsWith('"')) return text;
  const escaped = { a: 7, b: 8, f: 12, n: 10, r: 13, t: 9, v: 11, '"': 34, '\\': 92 };
  const bytes = [...text.slice(1, -1).matchAll(/\\([0-7]{1,3}|.)|([^\\]+)/g)].map(([, escape, plain]) => plain !== undefined
    ? Buffer.from(plain, 'utf8') : Buffer.from([/^[0-7]/.test(escape) ? parseInt(escape, 8) : escaped[escape]]));
  return Buffer.concat(bytes).toString('utf8');
}

/** Diff metadata names both rename paths and deleted files; binary/mode-only changes need the header. */
function changedPaths(diff) {
  const paths = new Set();
  for (const block of diff.split(/^diff --git /m).slice(1)) {
    const [header, ...lines] = block.split('\n');
    const metadata = [];
    for (const line of lines) {
      if (/^@@|^GIT binary patch/.test(line)) break;
      const renamed = /^(?:rename|copy) (?:from|to) (.*)$/.exec(line);
      const file = /^(?:---|\+\+\+) (.*?)(?:\t.*)?$/.exec(line);
      if (renamed) metadata.push(gitPath(renamed[1]));
      if (file && file[1] !== '/dev/null') metadata.push(gitPath(file[1]).slice(2));
    }
    if (metadata.length > 0) { for (const path of metadata) paths.add(path); continue; }
    // Unquoted equal paths can themselves contain " b/"; split at the equal halves first.
    const length = (header.length - 5) / 2;
    const same = header.slice(2, 2 + length);
    if (header === `a/${same} b/${same}`) { paths.add(same); continue; }
    const pair = /^("(?:\\.|[^"\\])*"|a\/.*?) ("(?:\\.|[^"\\])*"|b\/.*)$/.exec(header);
    if (pair) for (const path of pair.slice(1)) paths.add(gitPath(path).slice(2));
  }
  return [...paths];
}

/** What each read of a Review card's facts the judge answer uses reads, as its failure names it. */
const READS = {
  pull: 'the pull request',
  comments: 'the pull request\'s comments',
  issueComments: 'its issue\'s comments',
  mergeable: 'the pull request\'s mergeability',
  rules: 'the base branch\'s effective rules',
  checks: 'the pull request\'s check states',
};

/** The selected judge dispatch, identified by L2's evidence and role selection. */
export function judgeIdentity({ role, provider, tier, facts, comment }) {
  return JSON.stringify(['judge', facts.pull, facts.head, facts.revision, role, provider, tier, comment]);
}

/**
 * What the read named `read` answered for `card`, from its `forge` facts, each a read's outcome as
 * `Promise.allSettled` records it. A read that failed has L2 name no judge: it answers no action,
 * naming the card, the read and why it failed (reviewer 12 on #467).
 */
function held(card, read) {
  const outcome = card.forge?.[read];
  if (outcome?.status === 'fulfilled') return outcome.value;
  const why = outcome?.status === 'rejected' ? outcome.reason?.message : `no outcome: ${JSON.stringify(outcome)}`;
  throw new Error(`card #${card.number}'s read of ${READS[read]} failed, so L2 names no judge for it: ${why}`, { cause: outcome?.reason });
}

/**
 * Records the L2 event `name` with `fields` under `card`, and under `dispatch` where one is given,
 * through `sink`. A sink that refuses it has L2 answer no action, naming the card, `what` it was
 * recording and the refusal.
 */
function record(sink, card, name, fields, what, dispatch) {
  try {
    sink.emitter({ layer: 'L2', card: card.number, ...(dispatch === undefined ? {} : { dispatch }) }).emit(name, fields);
  } catch (refusal) {
    throw recordingHalt(`card #${card.number}'s ${what}, and the event sink refused to record it, so L2 answers no action: ${refusal.message}`, refusal);
  }
}

/**
 * L2's answer for a Review card whose newest recorded escalation is a judge-failure escalation
 * (`R-LOOP-26`) the board does not show finished: `events`, the card's events in the record, hold
 * no `transition` with cause `escalated` after that `review.escalate`. Its comment or its move was
 * refused, or the engine stopped between them, so the card is escalated again with the same
 * category and reason (`R-ESCALATE-9`, its row "the comment"), before any judge or merge. An
 * escalation is a judge-failure one where the loop raised it and a line of its reason opens as
 * `settledJudge` writes it for a recorded `judge.failed` event's role, head and digest, the record
 * holding two such failures before it; a panel joins its judges' reasons a line each. Any other
 * card is answered undefined.
 */
export function unfinishedEscalation(card, events) {
  const at = events.findLastIndex((event) => event.layer === 'L2' && event.event === 'review.escalate');
  if (at < 0) return undefined;
  const escalation = events[at];
  if (events.slice(at + 1).some((event) => event.layer === 'L2' && event.event === 'transition' && event.cause === 'escalated')) return undefined;
  if (escalation.raiser !== 'loop') return undefined;
  const failures = events.slice(0, at).filter((event) => event.layer === 'L2' && event.event === 'judge.failed');
  const failedTwice = (line) => failures.some(({ role, head, digest }) => line.startsWith(`Judge ${role} failed twice at head ${head}, acceptance ${digest}: dispatches `)
    && failures.filter((each) => each.role === role && each.head === head && each.digest === digest).length >= 2);
  if (!String(escalation.reason ?? '').split('\n').some(failedTwice)) return undefined;
  // A panel's escalation is the first judge's, its class among it: a refused directory's is card-local.
  const { category, raiser, reason } = escalation;
  return coded('judge-failed-twice', { action: 'escalate', ...(escalation.class === undefined ? {} : { class: escalation.class }), category, raiser, pull: escalation.pull, head: escalation.head, reason },
    `card #${card.number}'s escalation in category ${category} was recorded, and the board shows it unfinished, so it is escalated again: ${reason}`);
}

/**
 * L2's answer for an Owner card its issue's timeline, the settled outcome `card.forge.timeline`,
 * keeps from any other: an escalation whose label never landed is escalated again (`R-ESCALATE-9`), one
 * whose label the board does not show yet is ignored (`R-ESCALATE-10`), and a failed read is refused,
 * naming the card and the read. Any other card is answered undefined.
 */
function standingAnswer(card) {
  const { timeline, line, open: [pull] } = card.forge;
  if (timeline.status === 'rejected') {
    return coded('answer-unread', { action: 'refuse', card: card.number,
      reason: `the read of issue #${card.number}'s timeline failed, so card #${card.number} is not merged, moved or worked until a later pull reads whether an escalation of it still waits for the owner: ${timeline.reason?.message ?? timeline.reason}` });
  }
  const standing = standingEscalation(timeline.value);
  if (standing === undefined) return undefined;
  if (standing.labelled) return coded('escalated', { action: 'ignore', escalated: true }, `issue #${card.number} carries the escalation label, which the board does not show yet`);
  return coded('escalated', { action: 'escalate', raiser: 'loop', ...standing, pull: pull.number, head: pull.head, line });
}

/**
 * L2 records a started judge's failure after L3 obtains the settle read under its claim. A judge its
 * provider stopped at a usage limit, leaving no verdict L2 can read, has not failed: nothing is
 * recorded, and it owes its marker still (`R-LOOP-50`).
 */
export function settledJudge(card, { judge, outcome, comments, record: history }, sink) {
  if (comments.status !== 'fulfilled') return coded('judge-ended', { action: 'ignore' }, `judge ${judge.role}'s dispatch ended, and its pull request's comments could not be read: ${comments.reason?.message}`);
  const { role, facts: { pull, head, revision: digest } } = judge;
  const round = { card: card.number, pull, head, digest, count: acceptanceItems(card.body).length };
  const { governing } = readMarkers(comments.value, round);
  const verdict = governing.get(role);
  const readable = stateOf(verdict, judge.provider) !== 'owed';
  const result = outcome.status === 'fulfilled' ? outcome.value : outcome.reason?.result;
  const failed = result !== undefined && (result.timedOut || (!readable && result.usageLimit === undefined));
  if (failed) {
    record(sink, card, 'judge.failed', { role, pull, head, digest,
      outcome: { exit: result.exit, timedOut: result.timedOut ?? false } },
    `judge ${role}'s dispatch failed`, outcome.dispatch);
  }
  if (verdict !== undefined) markerRead(sink, card, { number: pull }, round, role, verdict);
  if (failed && !readable && history?.status === 'fulfilled') {
    const reset = history.value.findLastIndex((event) => event.event === 'review.escalate' || (event.event === 'marker.read' && event.role === role && event.head === head && event.digest === digest
      && event.provider === judge.provider && !event.edited && event.verdict !== null && event.reason === undefined));
    const failures = history.value.slice(reset + 1).filter((event) => event.event === 'judge.failed' && event.role === role && event.head === head && event.digest === digest);
    // Each writer's comment holding a failed dispatch's id is named; where the pull request
    // holds any comment, so is each dispatch no writer's comment holds (R-LOOP-48).
    const ids = failures.length > 0 ? [failures.at(-1).dispatch, outcome.dispatch] : [];
    const held = ids.map((id) => comments.value.some(({ body }) => holdsDispatch(body, id)));
    const unread = ids.map((id) => unreadNotes(comments.value, id, holdsDispatch));
    const unnamed = comments.value.length > 0 ? ids.flatMap((id, at) => (unread[at].length > 0 ? [] : [`No comment${held[at] ? ' by an account with write access' : ''} names dispatch ${id}.`])) : [];
    if (failures.length > 0) return coded('judge-failed-twice', { action: 'escalate', category: 'ambiguous', raiser: 'loop', pull, head,
      reason: reasonNaming(`Judge ${role} failed twice at head ${head}, acceptance ${digest}: dispatches ${ids.join(' and ')}.`, [...new Set(unread.flat())], `judge ${role}'s verdict`, unnamed) });
  }
  return coded('judge-ended', { action: 'ignore' }, `judge ${role}'s dispatch finished at head ${head}, ${readable ? 'its marker read' : 'owing its marker still'}`);
}

/**
 * L2's judge answer for `card`, a Review card with one open pull request from its line of work,
 * under a config's `kinds` and `epicLabel`, `roles` and `provisioning`, from the `forge` facts L2's
 * facts call holds for it: `pull`, the pull request's `{ number, base, head }`, `base` and `head`
 * its SHAs; `diff`; and `comments`, each in the shape the forge's read answers, `{ body, createdAt,
 * id, author, permission, edited }`. Each is a read's outcome as `Promise.allSettled` records it.
 *
 * A card no kind selects, or more than one does, is answered as `nextAction` answers it. A card
 * whose labels select two tiers for one of its agent judges (`R-LOOP-13`), or two providers for
 * its maker or one of its judges (`R-LOOP-16`), is refused naming the role and each label, and one
 * whose acceptance the form check refuses is refused with its reason, the one refusal naming each
 * that applies. A failed read of the pull request or its comments
 * answers no action, naming the card and the read.
 *
 * It names every agent judge of the card's kind, in the kind's order, that is owed a marker: one
 * whose governing marker at the pull request's head and the card's acceptance digest, as
 * `readMarkers` reads it, is absent, unreadable or edited (the architect's ruling R2 on #642), or
 * names no provider or another than the one the panel function requires of it (`D24` rule 2). The
 * owner is never named (`R-LOOP-11`), and a marker naming a role the kind does not name as a judge
 * settles none owed; `reviewAnswer` alone reads the owner's where the kind does not name it
 * (`R-GATE-134`). With none to name it is `{ action:
 * 'ignore' }`. Otherwise it is `{ action: 'judge', kind, judges }`, each judge a role answer, as
 * `judgeOf` composes it, with `steps`, the card's selected steps for the judge's `head`, in the
 * order the kind lists them, as `nextAction` answers each.
 *
 * Where the forge would not serve the diff, it names no judge, since two SHAs do not tell a judge
 * what changed (Codex 5 on #467). It records a `diff.refused` event under the card through `sink`,
 * naming the pull request and the forge's reason, and answers `ignore`.
 *
 * `directories` holds, by role, the outcome of L1's make of a judge's directory where L1 could not
 * make it, or L1's report that a judge's dispatch did not start, which L3 hands L2 unread. A refused
 * directory or scratch directory answers one loop-raised ambiguous escalation naming every
 * refusal, with `from` naming the stage the facts hold. A judge
 * whose directory or scratch directory was not made is not named, as `unmade` says (the architect's
 * ruling 4's addendum; "Failure model", step 4).
 *
 * `outcomes` holds, by role, the outcomes L3 has handed L2 of a judge's steps in its `head`. A judge
 * whose required step failed is not named, and L2 records a `judge.withheld` event under the card
 * naming the role, the step and the failure, classed as the environment's. The answer also names
 * each withheld role so L3 can leave the card out of later pulls in this invocation. Nothing retries it
 * within the claim: the next invocation names it again, since it still has no marker at the head
 * (the architect's ruling 2, P3). L2 keeps no memory, so it records the failure each time it is
 * handed it, and L3 hands a judge's outcomes to it once.
 */
export function judgeAnswer(card, kinds, epicLabel, { roles = {}, provisioning = {}, sink, outcomes = {}, directories = {} } = {}) {
  const { kind, answer } = kindOf(card, kinds, epicLabel);
  if (answer !== undefined) return answer;
  const declared = kinds[kind];
  const decisions = panelDecisions(outcomes);
  if (decisions !== undefined) {
    const escalations = decisions.filter((answer) => answer.action === 'escalate');
    if (escalations.length > 0) return coded(escalations[0].code, { ...escalations[0], reason: escalations.map((answer) => answer.reason).join('\n') });
    const ended = decisions.find((answer) => answer.action === 'hold') ?? decisions.find((answer) => answer.action === 'stop');
    if (ended !== undefined) return ended;
    const withheld = [...new Set(decisions.flatMap((answer) => answer.withheld ?? []))];
    return coded('panel-ended', { action: 'ignore', ...(withheld.length === 0 ? {} : { withheld }) }, `every judge dispatched has ended${withheld.length === 0 ? '' : `, and none was dispatched for ${withheld.join(', ')}`}`);
  }
  const firstFailures = Object.fromEntries(Object.entries(directories).filter(([, report]) => report?.firstFailure !== undefined).map(([role, report]) => [role, report.firstFailure]));
  const agents = declared.judges.map(judgeRole).filter((role) => role !== OWNER);
  if (agents.length === 0) return settledPanel(card, coded('judges-settled', { action: 'ignore' }, 'the kind names no agent judge'));
  const tiers = new Map(agents.map((role) => [role, tierOf(card, role, roles[role] ?? {}, 'judge')]));
  const panel = panelOf(card, declared, roles);
  const form = checkAcceptanceForm(card);
  const reasons = [...[...tiers.values()].map((tier) => tier.conflict), panel[0]?.conflict, form.admitted ? undefined : form.reason].filter((reason) => reason !== undefined);
  if (reasons.length > 0) return coded(form.admitted || reasons.length > 1 ? 'role-conflict' : 'acceptance-form', { action: 'refuse', card: card.number, reason: reasons.join('; and ') });
  const pull = held(card, 'pull');
  const comments = held(card, 'comments');
  const items = acceptanceItems(card.body);
  const digest = acceptanceDigest(card.body);
  const { governing, markers } = readMarkers(comments, { card: card.number, pull: pull.number, head: pull.head, digest, count: items.length });
  const required = requiredOf(panel);
  const owed = agents.filter((role) => stateOf(governing.get(role), required.get(role)) === 'owed');
  if (owed.length === 0) return settledPanel(card, coded('judges-settled', { action: 'ignore' }, `no judge of ${agents.join(', ')} owes a marker at head ${pull.head}`));
  if (card.forge.diff?.status !== 'fulfilled') {
    const reason = card.forge.diff?.reason?.message ?? `no outcome: ${JSON.stringify(card.forge.diff)}`;
    record(sink, card, 'diff.refused', { pull: pull.number, reason }, `pull request #${pull.number}'s diff was not served`);
    return waiting(coded('diff-refused', { action: 'ignore' }, reason), [{ on: 'forge', names: `pull request #${pull.number}'s diff was refused: ${reason}` }]);
  }
  const earlier = markers.filter((marker) => agents.includes(marker.role) && marker.head !== pull.head).at(-1)?.head;
  const evidence = evidenceOf(card, pull, digest, card.forge.diff.value, earlier);
  const facts = { card: card.number, revision: digest, pull: pull.number, base: pull.base, head: pull.head };
  const steps = selectedSteps(card, declared, provisioning);
  const withheldRoles = [];
  const refusals = [];
  const judges = owed
    .filter((role) => {
      const directory = directories[role];
      if (directory?.status === 'rejected' && [WORKSPACE_REFUSED, SCRATCH_REFUSED].includes(directory.reason?.code)) {
        refusals.push(`${role}: ${directory.reason.message}`);
        return false;
      }
      const missing = (directories[role] !== undefined && unmade(card, role, directories[role], sink))
        || withheld(card, role, steps, outcomes[role] ?? [], provisioning, sink);
      if (missing) withheldRoles.push(role);
      return !missing;
    })
    .map((role) => ({ ...judgeOf(role, roles[role] ?? {}, tiers.get(role).tier, required.get(role), pull, evidence, facts, items),
      ...(governing.has(role) ? { comment: governing.get(role).comment } : {}), steps: steps.map((name) => stepAnswer(name, provisioning)) }));
  const withholding = withheldRoles.length > 0 ? { withheld: withheldRoles } : {};
  if (refusals.length > 0) return coded('judge-refused', { action: 'escalate', class: 'card-local', category: 'ambiguous', raiser: 'loop', reason: refusals.join('\n'), pull: pull.number, head: pull.head, from: card.forge.stage, ...withholding });
  if (Object.values(directories).some(({ reason }) => reason?.code === EVENT_REFUSED || reason?.startCause?.kind === 'event-unrecorded')) return coded('judges-owed', { action: 'judge', kind, judges, halt: true, ...withholding }, owing(owed, withheldRoles));
  const retry = owed.find((role) => judgeFailure(role, directories[role]) !== undefined);
  if (retry !== undefined) {
    const classified = (report) => ({ class: 'environment', ...judgeFailure(retry, report), ...(report?.dispatch === undefined ? {} : { dispatch: report.dispatch }) });
    const firstFailure = firstFailures[retry] === undefined ? undefined : classified(firstFailures[retry]);
    const next = failedAttempt(card, firstFailure === undefined ? 1 : 2, firstFailure, classified(directories[retry]), sink);
    return recoded(next, { ...next, role: retry, ...(firstFailure === undefined ? {} : { firstFailure }) });
  }
  return coded('judges-owed', { action: 'judge', kind, judges, ...withholding }, owing(owed, withheldRoles));
}

/** The completed panel's L2 decisions, carried beside its per-role step outcomes. */
function panelDecisions(reports = {}) {
  const entries = Object.values(reports);
  return entries.length > 0 && entries.every((report) => Object.hasOwn(report, 'decision'))
    ? entries.map((report) => report.decision).filter((decision) => decision !== undefined) : undefined;
}

/** The host causes L1 names, in its vocabulary, and L2's row and counted identity for each. */
const START_FAILURES = {
  'codex-probe-timeout': ['R19'],
  'codex-skill-unresolved': ['R18'],
  'codex-probe-answer': ['R17'],
  'codex-probe-exit': ['R16'],
  'dispatch-location': ['R21'],
  'adapter-variable': ['R20', 'variable'],
  'agent-name-invalid': ['R35'],
  'owner-home-missing': ['R34'],
  'codex-home-file-unwritten': ['R27'],
  'codex-config-unreadable': ['R11'],
  'codex-directory-unmade': ['R26'],
  'claude-reached-path': ['R13', 'path'],
  'claude-exclusion-path': ['R12', 'path'],
  'claude-rule-unreadable': ['R33'],
  'claude-compound-rule': ['R10'],
  'claude-settings-unreadable': ['R9'],
  'agent-unreadable': ['R8', 'file'],
  'agent-unresolved': ['R7', 'file'],
  'agent-outside': ['R6', 'file'],
  'directory-occupied': ['R31'],
  'working-directory-outside': ['R30'],
  'groups-unwritable': ['R25'],
  'event-emitter-missing': ['R24'],
  'dispatch-timeout': ['R23'],
  'dispatch-identity': ['R22'],
  'directory-illegible': ['R14', 'path'],
  'scratch-illegible': ['R15', 'path'],
  'command-character': ['R5'],
  'command-missing': ['R2', 'provider'],
  'host-error': ['R37'],
  'file-descriptors': ['R36'],
  'process-resources': ['R28'],
  'command-too-long': ['R4'],
  'command-not-executable': ['R3', 'provider'],
  'directory-unusable': ['R29'],
};

/** L2's classification of a judge's never-started report, apart from a scratch directory not made. */
function judgeFailure(judge, outcome) {
  const reason = outcome?.reason;
  if (outcome?.status !== 'rejected' || reason?.code !== NOT_STARTED || reason.missing !== undefined) return undefined;
  const cause = reason.startCause;
  const classified = START_FAILURES[cause?.kind];
  if (classified === undefined) return undefined;
  const [row, identity] = classified;
  return { judge, row, reason: reason.message, ...(identity === undefined ? {} : { [identity]: cause[identity] }) };
}

/**
 * Whether judge `role` of `card` is withheld for its directory: whether `outcome`, of L1's make of
 * it, is L1's failure to make it, which L2 records through `sink` as a `judge.withheld` event naming
 * the role, the directory and why, classed as the environment's.
 *
 * `outcome` may instead be L1's report that the judge's dispatch did not start. Where that report
 * names the judge's scratch directory as `missing`, L1 could not make it for a host cause, and L2
 * withholds the judge as for its directory, its event naming the scratch directory as `scratch`
 * (`R-FAIL-8`; U43). A dispatch that never started for another cause withholds nothing, and its
 * outcome stands. `judgeAnswer` handles directory refusals before reaching this host-failure rule.
 * Any other outcome is no such failure, so L2 answers no action for it, naming the card and the role.
 */
function unmade(card, role, outcome, sink) {
  if (outcome?.status === 'rejected' && outcome.reason?.code === EVENT_REFUSED) return false;
  if (outcome?.status === 'rejected' && outcome.reason?.code === NOT_STARTED) {
    const { missing, message } = outcome.reason;
    if (missing === undefined) return false;
    record(sink, card, 'judge.withheld', { role, scratch: missing, reason: message, class: 'environment' }, `judge ${role}'s scratch directory was not made`);
    return true;
  }
  if (outcome?.status !== 'rejected' || outcome.reason?.code !== WORKSPACE_NOT_MADE) {
    const read = outcome?.status === 'rejected' ? outcome.reason?.message : JSON.stringify(outcome);
    throw new Error(`card #${card.number}'s judge ${role} has a directory outcome that is not L1's failure to make it, so L2 answers no action for it: ${read}`, { cause: outcome?.reason });
  }
  record(sink, card, 'judge.withheld', { role, directory: outcome.reason.path, reason: outcome.reason.message, class: 'environment' }, `judge ${role}'s directory was not made`);
  return true;
}

/**
 * Whether judge `role` of `card` is withheld: whether one of `outcomes`, the outcomes of its
 * `steps` so far, in order, is a required step's failure, which L2 records through `sink`.
 */
function withheld(card, role, steps, outcomes, provisioning, sink) {
  for (const [at, outcome] of outcomes.entries()) {
    const name = steps[at];
    const failure = failed(outcome, provisioning[name], card, name);
    if (failure === undefined || !workRequires(provisioning[name])) continue;
    record(sink, card, 'judge.withheld', { role, step: name, ...failure, class: 'environment' }, `judge ${role}'s required step \`${name}\` failed`);
    return true;
  }
  return false;
}

/**
 * The evidence every judge of `card` at `pull`'s head is handed, the same bytes for each: the
 * card's number and title, its acceptance as `R-CARD-12` reads it and that acceptance's `digest`,
 * which the marker carries, the pull request's number and its base and head SHAs, the `earlier`
 * head the newest marker at another head named where there is one, and the `diff` (`R-EVIDENCE-1`,
 * `R-EVIDENCE-3`). It carries no comment's text and nothing of the maker's session (`R-EVIDENCE-4`).
 */
function evidenceOf(card, pull, digest, diff, earlier) {
  return [
    `Card #${card.number}: ${card.title}`,
    '',
    `Acceptance, whose digest your marker carries, ${digest}:`,
    ...acceptanceItems(card.body).map((item) => `- ${item}`),
    '',
    `Pull request #${pull.number}, from base ${pull.base} to head ${pull.head}.`,
    ...(earlier === undefined ? [] : [`Earlier head, which the previous marker named: ${earlier}`]),
    '',
    'Diff:',
    diff,
  ].join('\n');
}

/**
 * The provider the panel function `panel` requires of each agent judge, by role. A panel holding a
 * conflict requires none, and its card is refused before any judge is read.
 */
const requiredOf = (panel) => new Map(panel.filter((entry) => entry.provider !== undefined).map(({ role, provider }) => [role, provider]));

/**
 * L2's answer for judge `role`, declared as `declared`, running at `tier` on `provider`, the one the
 * panel function requires of it, on `pull`: its name and agent file as declared, its provider, its
 * time as `roleTimeout` answers it, `evidence` and `facts` as
 * given, `digest`, the evidence digest L1 records at `dispatch.start`, and the instruction Rigger's
 * contract with every judge composes, which asks for a marker ruling on each of `items` and
 * carrying its provider and the evidence digest, and holds the slot L3 fills with the dispatch id (`dispatched`), and
 * `check`, the one command that instruction names to check the written verdict, which the adapter grants. No
 * directory is a field of it: L1 makes the judge's directory once L2 has answered (the architect's
 * ruling 3, P8).
 */
function judgeOf(role, declared, tier, provider, pull, evidence, facts, items) {
  const digest = evidenceDigest(evidence);
  const asked = { card: facts.card, pull: pull.number, head: pull.head, digest: facts.revision, role, provider, items, evidence: digest };
  const instruction = [
    `Rigger dispatched this session, unattended, as the judge \`${role}\` of pull request #${pull.number}, at head \`${pull.head}\`.`,
    'What follows is a floor, never a limit: you may read beyond what you were given.',
    'The pull request\'s head, with the card\'s provisioning steps run in it, is in the `head` directory beside your working directory. Build and test in the `head` directory, and never edit it.',
    `Before ruling, run \`git diff ${pull.base} ${pull.head}\` in your working directory as its own tool call, even when the evidence below includes the diff.`,
    'Run any command in `head` as one line: `cd ../head && <command>`.',
    'Never run git in `head`; run git commands in your working directory.',
    'Your working directory is not provisioned; never build or test there. Read a command\'s exit status from the tool\'s result.',
    'Use a separate tool call for each command, with no extra shell operations, pipes, groups, variables, or status probes such as `$?`, `${...}` or `$(...)`. Keep the `cd ../head && <command>` line by itself.',
    markerInstruction(asked),
    '',
    '',
  ].join('\n');
  return { role, agent: declared.agent, provider, tier, timeout: roleTimeout(declared), instruction, check: markerCheck(asked), evidence, digest, facts };
}

/**
 * L2's review loop: its answer for `card`, a Review, Owner or Coding card whose one open pull
 * request L2's facts call read, under a config's `kinds` and `epicLabel`, from the markers at that
 * pull request's head and the card's acceptance digest, as `readMarkers` governs them. `options` are
 * `judgeAnswer`'s, and its `sink` records one `marker.read` event per governing marker read, as
 * `markerRead` says: every agent judge's, and the owner's too in Owner, and in Review for a kind that
 * names no owner (`R-LOOP-51`). In Review a kind naming the owner has no owner's marker read.
 *
 * At the pull, a Review card whose recorded judge-failure escalation the board shows unfinished is
 * escalated again before anything else, as `unfinishedEscalation` says (`R-ESCALATE-9`). An Owner card
 * whose issue's timeline the facts call read is first answered as `standingAnswer` says.
 *
 * First, in every column, a card whose labels select two providers for its maker or one of its
 * judges is refused, naming the role and each label, as the panel function answers it (`R-LOOP-16`).
 * A Coding card with no governing critical marker is answered as `codingAnswer` says, one with such a
 * marker by rule 1, and an Owner card whose agent judges are all
 * sound, or whose owner's marker rules a fault that must not merge, as `ownerAnswer` says.
 * Otherwise L2 takes the first rule that applies (architect review B's R3 on #642):
 * 1. a governing critical marker escalates the card as `critical`, spending no round (`R-ESCALATE-6`):
 *    in the owner's column the owner's too, whatever its agent judges rule, where it is readable,
 *    unedited and names no provider (the architect's ruling on #1710), as `ownerAnswer` answers it,
 *    and in Review the owner's too for a kind that names no owner, before any judge is dispatched.
 *    Once the owner has answered an escalation, a critical marker ruled before that answer is
 *    answered as needing revision (`R-ESCALATE-34`): in the owner's column the card continues, its
 *    maker given the owner's such ruling at its full verdict and each agent ruling that is not sound;
 * 2. an Owner card takes the first of these that applies, unless the owner's own critical marker
 *    escalates it under rule 1:
 *    - coverage an agent judge ruled insufficient returns the acceptance to its author, each such
 *      judge's return as `returned` says, whatever the other agent markers are (`R-LOOP-6`, `R-LOOP-45`);
 *    - a critical marker ruled before the owner's answer continues the card, as rule 1 says;
 *    - an agent marker that no longer governs, or is not sound, moves it to Review;
 * 3. in Review, coverage ruled insufficient returns the acceptance to its author, as `returned`
 *    says, until the pull request and the card's issue both hold each judge's return, whether or not
 *    another agent judge is owed a marker (`R-LOOP-6`, `R-LOOP-45`);
 * 4. agent judges owed a marker, absent, unreadable, edited or on another provider than the one
 *    the panel function requires, are dispatched, and only they, as `judgeAnswer` answers them,
 *    spending no round (the architect's r2 ruling 7). With none owed, returns both places hold are
 *    answered `ignore`;
 * 5. needs revision, or sound with an item unmet, is a continuing attempt, as `continued` says,
 *    unless the kind's rounds, three where it declares none, are spent: then the card escalates as
 *    `ambiguous` (`R-LOOP-9`), its rounds counted as `roundsOf` counts them. The maker is also given
 *    such a ruling of an owner the kind does not name, which spends no round;
 * 6. every agent judge sound under a kind naming the owner moves the card to Owner, and nothing is
 *    dispatched for the owner (`R-LOOP-11`);
 * 7. every agent judge sound under a kind naming no owner is answered as `ownerAnswer` says, which
 *    takes that owner's marker (`R-LOOP-51`) and, with none, makes the merge decision `mergeAnswer`
 *    makes.
 *
 * Each answer is one of `{ action: 'judge', kind, judges }`, `{ action: 'refuse', card, reason }`,
 * `{ action: 'move', to }`, `{ action: 'continue', pull, head, markers }`, `{ action: 'return',
 * pull, comment, issue }`, either comment where it holds one, `{ action: 'escalate', category, raiser, reason, pull, head }`, `{ action: 'merge', pull, head, digest, verdicts }` and
 * `{ action: 'ignore', reason }`, which L3 carries out.
 */
export function reviewAnswer(card, kinds, epicLabel, options = {}) {
  // At the pull, the facts call hands a Review card's events in the record as `history`.
  const unfinished = card.forge.stage === 'review' && card.history !== undefined ? unfinishedEscalation(card, card.history) : undefined;
  if (unfinished !== undefined) return unfinished;
  const standing = card.forge.stage === 'owner' && card.forge.timeline !== undefined ? standingAnswer(card) : undefined;
  if (standing !== undefined) return standing;
  if (panelDecisions(options.outcomes) !== undefined) return judgeAnswer(card, kinds, epicLabel, options);
  const { kind, answer } = kindOf(card, kinds, epicLabel);
  if (answer !== undefined) return answer;
  const declared = kinds[kind];
  const panel = panelOf(card, declared, options.roles);
  if (panel[0]?.conflict !== undefined) return coded('role-conflict', { action: 'refuse', card: card.number, reason: panel[0].conflict });
  const required = requiredOf(panel);
  const agents = declared.judges.map(judgeRole).filter((role) => role !== OWNER);
  // In Review a kind naming the owner has no owner's marker read, so one naming the owner alone
  // reads no marker, and moves to Owner once the forge facts every advance rests on are served.
  if (agents.length === 0 && card.forge.stage === 'review') return advanced(card, coded('agents-sound', { action: 'move', to: 'owner' }, 'the kind names the owner alone as its judge'));
  // The pull request's number and head as L2's facts call read them from its line of work: only
  // a judge's evidence needs the merge base, which `judgeAnswer` reads.
  const [pull] = card.forge.open;
  const comments = held(card, 'comments');
  const items = acceptanceItems(card.body);
  const digest = acceptanceDigest(card.body);
  const round = { card: card.number, pull: pull.number, head: pull.head, digest, count: items.length };
  const { governing } = readMarkers(comments, round);
  // The owner's marker is heard in Owner, and in Review by a kind that names no owner (`R-GATE-134`).
  const unasked = card.forge.stage === 'review' && !namesOwner(panel);
  const read = card.forge.stage === 'owner' || unasked ? [...agents, OWNER] : agents;
  for (const role of read.filter((each) => governing.has(each))) markerRead(options.sink, card, pull, round, role, governing.get(role));
  const states = agents.map((role) => stateOf(governing.get(role), required.get(role)));
  // A fault that must not merge ruled before the owner's answer is answered as needing revision (`R-ESCALATE-34`).
  const before = (role, state) => card.answered !== undefined && state === 'critical' && !ruledAfterAnswer(card.answered, governing.get(role).marker.dispatch);
  const older = agents.filter((role, at) => before(role, states[at]));
  agents.forEach((role, at) => { if (older.includes(role)) states[at] = 'revision'; });
  // What the owner's marker rules, where it is heard: one naming a provider rules nothing (`D24`
  // rule 2), and a fault that must not merge ruled before the owner's answer is answered as needing revision.
  const heard = read.includes(OWNER) ? governing.get(OWNER) : undefined;
  const ruling = heard !== undefined && !namesProvider(heard) ? stateOf(heard) : undefined;
  const ownerState = before(OWNER, ruling) ? 'revision' : ruling;
  // A fault that must not merge, unless ruled before the owner's answer, escalates in every column (`R-ESCALATE-6`).
  if (card.forge.stage === 'coding' && !states.includes('critical')) return codingAnswer(card, panel, pull, states, agents.map((role) => governing.get(role)), items);
  const faulting = [...agents.filter((role, at) => states[at] === 'critical'), ...(unasked && ownerState === 'critical' ? [OWNER] : [])];
  if (faulting.length > 0) return coded('critical', {
    action: 'escalate', category: 'critical', raiser: 'loop', pull: pull.number, head: pull.head,
    reason: faulting.map((role) => markerReason(governing.get(role).marker, items)).join('\n'),
  });
  // Each judge ruling the coverage insufficient has its return, said one at a time; once every one is said, the first stands (`R-LOOP-45`).
  const returns = agents.filter((role, at) => states[at] === 'insufficient').map((role) => returned(card, pull, comments, governing.get(role).marker));
  const returning = returns.find(({ action }) => action === 'return') ?? returns[0];
  if (card.forge.stage === 'owner') {
    // In the owner's column, such a fault continues the card, its maker given each ruling it must
    // answer: the owner's own such fault too, at its full verdict, where its marker names no provider (`D24` rule 2).
    const owner = before(OWNER, ruling) ? [OWNER] : [];
    // An agent ruling the acceptance's coverage insufficient returns it to its author first, from
    // this column, so the return is said on the card's issue at this pull (`R-LOOP-6`, `R-LOOP-45`).
    // The owner's own fault that must not merge, unless ruled before the owner's answer, comes before it (`R-ESCALATE-6`).
    if (returning !== undefined && !(ruling === 'critical' && owner.length === 0)) return returning;
    if (older.length > 0 || owner.length > 0) return continued(pull, [...agents.filter((role, at) => states[at] === 'revision'), ...owner].map((role) => governing.get(role)), items);
    // The owner's own fault that must not merge is escalated by `ownerAnswer` whatever its agent judges rule (`R-ESCALATE-6`).
    if (!states.every((state) => state === 'sound') && ruling !== 'critical') return coded('agents-unsound', { action: 'move', to: 'review' }, agents.map((role, at) => `${role}: ${states[at]}`).join('; '));
    return ownerAnswer(card, panel, pull, comments, round, governing.get(OWNER), items);
  }
  // Every return both its places hold leaves the judges still owed to dispatch. Until the issue's comments are read, it may lack its copy.
  if (states.includes('owed') && (returning === undefined || (returning.action === 'ignore' && card.forge.issueComments !== undefined))) return judgeAnswer(card, kinds, epicLabel, options);
  if (returning !== undefined) return returning;
  const revising = agents.filter((role, at) => states[at] === 'revision');
  const spent = revising.length > 0 ? roundsOf(comments, round, required, card.answered) : 0;
  const bound = declared.rounds ?? ROUNDS;
  if (revising.length > 0 && spent >= bound) return coded('rounds-spent', {
    action: 'escalate', category: 'ambiguous', raiser: 'loop', pull: pull.number, head: pull.head,
    reason: [`${spent} of ${bound} rounds spent.`, ...revising.map((role) => markerReason(governing.get(role).marker, items))].join('\n'),
  });
  if (revising.length > 0) return continued(pull, [...revising, ...(ownerState === 'revision' ? [OWNER] : [])].map((role) => governing.get(role)), items);
  if (declared.judges.map(judgeRole).includes(OWNER)) return advanced(card, coded('agents-sound', { action: 'move', to: 'owner' }, `every agent judge is sound at head ${pull.head}: ${agents.join(', ')}`));
  return ownerAnswer(card, panel, pull, comments, round, governing.get(OWNER), items);
}

/**
 * Records, through `sink`, the L2 `marker.read` event for `role`'s marker `governing`, governing at
 * `round` on `card`'s pull request `pull`: its role, head, digest, provider, verdict, dispatch id
 * and evidence digest, a field it lacks as null (`R-VERDICT-7`), and whether its comment was edited. An unreadable
 * marker is recorded with verdict null and its parse reason. The dispatch id is the event's own
 * `dispatch`, which the sink stamps.
 */
function markerRead(sink, card, pull, round, role, governing) {
  const fields = governing.marker ?? {};
  const unreadable = governing.state === 'marker' ? {} : { reason: governing.reason };
  const event = { pull: pull.number, role, head: round.head, digest: round.digest, provider: fields.provider ?? null, verdict: fields.verdict ?? null, evidence: fields.evidence ?? null, edited: governing.edited, ...unreadable };
  // The sink stamps the dispatch id, as the dispatch the marker arose under.
  record(sink, card, 'marker.read', event, `${role}'s marker at head ${round.head} was read`, fields.dispatch ?? null);
}

/**
 * L2's answer for `card` in the Coding column with one open pull request, from `states`, its agent
 * judges' states, and `governing`, their governing markers: a continuing attempt where one needs
 * revision, or where every one is sound and the forge reads the pull request as conflicting
 * (`R-CONFLICT-1`); `ignore` where every one is sound and the forge cannot yet say whether it
 * conflicts; and otherwise refused, since its work would start again from the beginning over what
 * was pushed (`R-WORK-55`). `nextAction` escalates that refusal (`R-ESCALATE-12`). Where every
 * judge is sound under a `panel` naming no owner, the refusal holds as `advice`, which the
 * escalation says and the refusal does not, what removing its label then does.
 */
function codingAnswer(card, panel, pull, states, governing, items) {
  const revising = governing.filter((held, at) => states[at] === 'revision');
  if (revising.length > 0) return continued(pull, revising, items);
  if (states.every((state) => state === 'sound')) {
    const mergeable = held(card, 'mergeable');
    if (mergeable === 'conflicting') return continued(pull, [], items, governing.map(({ comment }) => comment));
    if (mergeable === 'unknown') return unmergeable(pull, mergeable, coded('mergeability-unknown', { action: 'ignore', reason: `the forge reads pull request #${pull.number}'s mergeability as unknown` }));
  }
  const refusal = coded('line-held', { action: 'refuse', card: card.number, reason: LINE_HELD(card.forge.line) });
  if (namesOwner(panel) || !states.every((state) => state === 'sound')) return refusal;
  return Object.defineProperty(refusal, 'advice', { value: `Every agent judge is sound at head ${pull.head}. Removing the escalation label lets Rigger merge pull request #${pull.number}, unless an owner's verdict at that head rules otherwise. \`rigger verdict ${pull.number} needs-revision --to-sound <what would make it sound>\` sends it back to its maker.` });
}

/** Whether `panel`, the panel function's entries, names the owner as a judge. */
const namesOwner = (panel) => panel.some(({ role }) => role === OWNER);

/**
 * L2's answer for `card` in the Owner column, every agent judge sound or the owner's marker ruling a
 * fault that must not merge, and for a Review card whose kind names no owner, every agent judge
 * sound (`R-LOOP-51`), from `owner`, the owner's
 * governing marker at the head and digest: with none, a card whose `panel` names no owner goes to
 * the merge decision, and one whose `panel` names the owner stays in Owner and nothing is
 * dispatched, since the owner is never dispatched (`R-LOOP-11`); an unreadable or edited one, or
 * one naming a provider, which the owner's never does (`D24` rule 2), is named and left for the
 * owner; otherwise the marker is answered as an agent judge's would be, with no bound on rounds,
 * and a sound one goes to the merge decision under `panel`, the panel function's entries.
 */
function ownerAnswer(card, panel, pull, comments, round, owner, items) {
  const at = `at head ${pull.head}, acceptance digest ${round.digest}`;
  if (owner === undefined && !namesOwner(panel)) return mergeAnswer(card, panel, pull, comments, round);
  if (owner === undefined) return ownerOwed(pull, 'the owner\'s marker is absent', coded('owner-owed', { action: 'ignore', reason: `every agent judge is sound, and the owner has written no marker ${at}` }));
  if (namesProvider(owner)) {
    return ownerOwed(pull, `the owner's marker names a provider, ${owner.marker.provider}`, coded('owner-owed', { action: 'ignore', reason: `the owner's marker ${at} names a provider, ${owner.marker.provider}, and the owner's names none` }));
  }
  // The owner's marker carries no dispatch id, so it is ordered before an answer (`R-ESCALATE-34`).
  const state = stateOf(owner) === 'critical' && card.answered !== undefined && !ruledAfterAnswer(card.answered, owner.marker.dispatch) ? 'revision' : stateOf(owner);
  if (state === 'owed') {
    const why = owner.state === 'marker' ? 'edited' : `unreadable: ${owner.reason}`;
    return ownerOwed(pull, `the owner's marker is ${why}`, coded('owner-owed', { action: 'ignore', reason: `the owner's marker ${at} is ${why}` }));
  }
  if (state === 'critical') return coded('critical', {
    action: 'escalate', category: 'critical', raiser: 'loop', pull: pull.number, head: pull.head,
    reason: markerReason(owner.marker, items),
  });
  if (state === 'insufficient') return returned(card, pull, comments, owner.marker);
  if (state === 'revision') return continued(pull, [owner], items);
  return mergeAnswer(card, panel, pull, comments, round);
}

/** Whether `owner`, the owner's governing marker, is a readable, unedited one naming a provider, which the owner's never does (`D24` rule 2). */
const namesProvider = (owner) => owner.state === 'marker' && !owner.edited && owner.marker.provider !== undefined;

/** `answer`, L2's ignore of `card` whose kind's agent judges owe no marker: Rigger acts on it at its next pull (`R-SCHED-149`). */
const settledPanel = (card, answer) => {
  const pull = card.forge?.open?.[0];
  return waiting(answer, [{ on: 'rigger', names: pull === undefined ? answer.why : `pull request #${pull.number}: ${answer.why}` }]);
};

/** `answer`, L2's ignore of a card whose pull request `pull` the forge reads as `mergeable`, not mergeable: the forge acts next (`R-SCHED-149`). */
const unmergeable = (pull, mergeable, answer) => waiting(answer, [{ on: 'forge', names: `pull request #${pull.number}'s mergeability reads ${mergeable}` }]);

/** `answer`, L2's ignore of a card owed the owner's marker on `pull`, `which` saying how: the owner acts next (`R-SCHED-149`). */
const ownerOwed = (pull, which, answer) => waiting(answer, [{ on: 'owner', names: `pull request #${pull.number} at head ${pull.head}: ${which}` }]);

/**
 * Who acts next on a card the gate refuses on `pull` for `refusals`, as the gate rule names them
 * (`R-SCHED-149`): the forge for each check still to pass that has not failed, and the owner for
 * each failed check and for each judge's refusal, one entry for each of those that holds.
 */
function gateWaits(pull, refusals) {
  const checks = refusals.filter(({ check }) => check !== undefined);
  const running = checks.filter(({ reason }) => reason !== 'failed');
  const failed = checks.filter(({ reason }) => reason === 'failed');
  const judged = refusals.filter(({ check }) => check === undefined);
  return [
    ...(running.length === 0 ? [] : [{ on: 'forge', names: `pull request #${pull.number} waits on its checks: ${running.map(({ check, reason }) => `${check} (${reason})`).join(', ')}` }]),
    ...(failed.length === 0 ? [] : [{ on: 'owner', names: `pull request #${pull.number}'s checks failed: ${failed.map(({ check }) => check).join(', ')}` }]),
    ...(judged.length === 0 ? [] : [{ on: 'owner', names: `the gate refuses pull request #${pull.number}: ${judged.map(({ judge, reason }) => `${judge}: ${reason}`).join('; ')}` }]),
  ];
}

/**
 * L2's answer returning `card`'s acceptance to its author for `marker`, which rules its coverage
 * insufficient: one comment on `pull`, the card's open pull request, quoting the marker's role and
 * its `coverageReason` (`R-LOOP-6`), and one on the card's issue naming the pull request, the
 * role, its reason, and the head and digest it ruled on (`R-LOOP-45`). The first line of each names
 * the marker's role, head and digest, so each comment is the one return for that marker in its
 * place. L2 answers each comment its place lacks: the pull request's where `comments` hold no copy
 * written by an account with write access and its text the same but for line endings and trailing
 * whitespace, and the issue's where `card.forge.issueComments`, the issue's comments as L2's facts
 * call read them, hold no such copy. A failed read of them answers no action, naming the card and
 * the read, since the issue may hold its copy, and a later pull reads it again. An issue whose
 * comments were not read is answered no comment. Where neither place lacks its comment, L2 answers `ignore`. A copy by any
 * other account, or another comment opening on that line, is no return and stops none. Its second line opens no marker block, so it parses as no marker and
 * never governs.
 */
function returned(card, pull, comments, { role, head, digest, coverageReason }) {
  const first = `Rigger returns card #${card.number}'s acceptance to its author: the judge ${role} ruled its coverage insufficient at head ${head}, acceptance digest ${digest}.`;
  const comment = [first, '', `${role}'s reason: ${coverageReason}`, '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', ''].join('\n');
  const issue = [`Rigger returns this card's acceptance to its author: on pull request #${pull.number}, the judge ${role} ruled its coverage insufficient at head ${head}, acceptance digest ${digest}.`,
    '', `${role}'s reason: ${coverageReason}`, '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', ''].join('\n');
  const holds = (there, text) => there.some((each) => each.author !== null && WRITERS.includes(each.permission) && String(each.body).replace(/\r\n/g, '\n').trimEnd() === text.trimEnd());
  // Each copy is said where its own place lacks it; the issue's only where its comments were read.
  const issued = card.forge.issueComments === undefined ? undefined : held(card, 'issueComments');
  const said = { ...(holds(comments, comment) ? {} : { comment }), ...(issued !== undefined && !holds(issued, issue) ? { issue } : {}) };
  if (Object.keys(said).length > 0) return coded('coverage-insufficient', { action: 'return', pull: pull.number, ...said }, said.comment ?? said.issue);
  return waiting(coded('coverage-returned', { action: 'ignore', reason: `pull request #${pull.number} already holds the comment returning the acceptance for ${role}'s marker at head ${head}, acceptance digest ${digest}` }),
    [{ on: 'author', names: `pull request #${pull.number}'s judge ${role} returned its acceptance: ${coverageReason}` }]);
}

/** The rounds a kind gets where it declares none (`R-LOOP-9`). */
const ROUNDS = 3;

/** The lines of a comment's text that look like a marker's item line, `item <n>: …`, inside its block or not. */
const ITEM_LINE = /^item \d+:/gm;

/**
 * The readable markers `comment` holds for `round`, read against the item count its own block
 * rules on, whatever acceptance it ruled against. A block parses against exactly the count of the
 * items it rules on, so it is read against each count up to the item-like lines the comment holds,
 * prose after the block included, and the count it parses against is its own.
 */
function readableAtAnyCount(comment, round) {
  for (let count = (String(comment.body).match(ITEM_LINE) ?? []).length; count >= 0; count -= 1) {
    const { markers } = readMarkers([comment], { ...round, count });
    if (markers.length > 0) return markers;
  }
  return [];
}

/**
 * The rounds a card's pull request has spent, from its `comments` read for `round`: the distinct
 * (head, digest) pairs at which a readable, unedited marker of one of the agent judges in
 * `required` stands, on the provider `required` names for it (`D24`), a pair at a
 * head the pull request no longer holds included (the architect's r2 ruling 7 on #642). A marker
 * from an earlier acceptance ruled on that acceptance's items, however many it held, so each is
 * read as `readableAtAnyCount` reads it: a marker valid against its own acceptance spends its round
 * after an item is added or removed, and whatever prose its comment holds. Once the owner has
 * answered an escalation, as `answered` holds it, a pair counts only where every marker in it was
 * ruled after a maker exited since that answer (`R-LOOP-30`).
 */
function roundsOf(comments, round, required, answered) {
  const pairs = comments.filter((comment) => !comment.edited).flatMap((comment) => readableAtAnyCount(comment, round));
  const ruled = pairs.filter((marker) => required.has(marker.role) && marker.provider === required.get(marker.role));
  const pair = (marker) => `${marker.head} ${marker.digest}`;
  const unspent = new Set(answered === undefined ? [] : ruled.filter((marker) => !ruledAfterExit(answered, marker.dispatch)).map(pair));
  return new Set(ruled.map(pair).filter((key) => !unspent.has(key))).size;
}

/**
 * L2's continuing attempt on `pull`, the card's open pull request, at the head L2 read: the maker
 * is handed each of `markers`, the governing markers that are not sound, as its role, its verdict,
 * each unmet item by its ordinal and its text among `items`, and its `toSound` where it gives one.
 */
function continued(pull, markers, items, comments) {
  const handedOf = ({ comment, marker: { role, verdict, items: ruled, toSound } }) => ({
    comment,
    role,
    verdict,
    unmet: ruled.flatMap((ruling, at) => (ruling === 'unmet' ? [{ item: at + 1, text: items[at] }] : [])),
    ...(toSound === undefined ? {} : { toSound }),
  });
  return coded(markers.length === 0 ? 'conflicting' : 'needs-revision', { action: 'continue', pull: pull.number, head: pull.head, markers: markers.map(handedOf), ...(comments === undefined ? {} : { comments }) },
    markers.length === 0 ? `the forge reads pull request #${pull.number} as conflicting` : markers.map(({ marker }) => markerReason(marker, items)).join('\n'));
}

/** The actual reason and unmet acceptance text a governing marker contributes to an escalation. */
function markerReason({ role, verdict, toSound, items: ruled }, items) {
  const unmet = ruled.flatMap((ruling, at) => ruling === 'unmet' ? [`unmet item ${at + 1}: ${items[at]}`] : []);
  return `${role} (${verdict}): ${[...(toSound === undefined ? [] : [toSound]), ...unmet].join('; ')}`;
}

/**
 * What a judge's governing marker `governing`, as `readMarkers` answers it, rules: `owed` where it
 * is absent, unreadable or edited, or, for an agent judge required to run on `provider`, where it
 * names no provider or another (`D24` rule 2); `critical`; `insufficient`, coverage ruled
 * insufficient; `revision`, needs revision or sound with an item unmet; or `sound`. The owner is
 * handed no provider, and `ownerAnswer` reads the owner's own.
 */
function stateOf(governing, provider) {
  if (governing?.state !== 'marker' || governing.edited) return 'owed';
  if (provider !== undefined && governing.marker.provider !== provider) return 'owed';
  const { verdict, coverage, items } = governing.marker;
  if (verdict === 'critical') return 'critical';
  if (coverage === 'insufficient') return 'insufficient';
  if (verdict !== 'sound' || items.includes('unmet')) return 'revision';
  return 'sound';
}

/**
 * What the read named `read`, the rules or the check states they leave unread, answered for `card`,
 * or null where it failed because L0 read the forge's refusal as the feature being unavailable.
 * Any other failure is held.
 */
function policyFact(card, read) {
  const outcome = card.forge?.[read];
  return outcome?.status === 'rejected' && outcome.reason?.code === EFFECTIVE_RULES_UNAVAILABLE ? null : held(card, read);
}

/**
 * The forge facts every advance of a Review or Owner card rests on, `card`'s mergeability, its base
 * branch's effective rules and its check states, so a failed read of any one answers no action
 * naming it, whatever the others answered (the answers table's failed-read row). Rules the forge
 * offers this repository no feature for are null, as `policyFact` says, and `mergeAnswer` alone
 * reads what that means.
 */
function forgeFacts(card) {
  return { mergeable: held(card, 'mergeable'), rules: policyFact(card, 'rules'), states: policyFact(card, 'checks') };
}

/** `answer`, L2's advance of `card`, once every read `forgeFacts` holds was served. */
function advanced(card, answer) {
  forgeFacts(card);
  return answer;
}

/**
 * L2's merge decision for `card` once every one of `panel`, the panel function's entries, is sound
 * at `pull`'s head. Where the
 * forge reads the pull request as conflicting, the card's maker continues on it (`R-CONFLICT-1`);
 * where its mergeability is unknown, L2 answers `ignore`, naming it and setting
 * `unknownMergeability` beside the reason. L3 uses that field to read the whole card and run L2's
 * rule again (`R-SCHED-26`); L2 never decides when to wait (the architect's r2 ruling 5).
 * Otherwise the gate rule is handed the checks the base branch's effective rules require, less the
 * gate's own context, each in the state the facts hold, `absent` where they hold none (`ARCHITECTURE.md`,
 * "The engine's merge decision"): it answers `merge` where the gate admits, and `ignore` naming each
 * refusal where it does not. L2 judges no status's creator; the forge enforces the pin at the merge.
 * A failed read of the mergeability, the rules or the check states answers no action, naming it,
 * whatever the other reads answered. Rules the forge offers this repository no feature for leave
 * nothing for the gate rule to take, so L2 refuses the merge, naming them, and never answers `merge`.
 */
function mergeAnswer(card, panel, pull, comments, round) {
  const { mergeable, rules, states } = forgeFacts(card);
  if (mergeable === 'conflicting') {
    const { governing } = readMarkers(comments, round);
    return continued(pull, [], [], panel.map(({ role }) => governing.get(role)?.comment).filter((id) => id !== undefined));
  }
  if (mergeable !== 'mergeable') return unmergeable(pull, mergeable, coded('mergeability-unknown', { action: 'ignore', reason: `the forge reads pull request #${pull.number}'s mergeability as ${mergeable}`, ...(mergeable === 'unknown' ? { unknownMergeability: true } : {}) }));
  if (rules === null || states === null) {
    const { reason } = [card.forge.rules, card.forge.checks].find(({ status }) => status === 'rejected');
    return coded('rules-unavailable', { action: 'refuse', card: card.number, reason: `pull request #${pull.number} is not merged, because the forge offers this repository no effective rules for its base branch, so the checks they require are unavailable evidence: ${reason.message}` });
  }
  const required = new Set(rules.map((rule) => rule.context).filter((context) => context !== GATE_CONTEXT));
  const checks = Object.fromEntries([...required].map((context) => [context, states[context] ?? { state: 'absent', creator: null }]));
  const gate = gateAnswer({ comments, ...round, judges: panel, checks });
  if (gate.admit) {
    const { governing } = readMarkers(comments, round);
    return coded('gate-admits', { action: 'merge', pull: pull.number, head: pull.head, digest: round.digest,
      verdicts: panel.map(({ role }) => ({ role, verdict: governing.get(role).marker.verdict })) }, `the gate admits pull request #${pull.number} at head ${pull.head}`);
  }
  return waiting(coded('gate-refuses', { action: 'ignore', reason: gate.refusals.map((refusal) => `${refusal.judge ?? refusal.check}: ${refusal.reason}`).join('; ') }), gateWaits(pull, gate.refusals));
}
