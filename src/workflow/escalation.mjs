// ABOUTME: The maker escalation note's syntax, its selection from issue comments, the escalation
// answer L2 gives for the selected note, the notes it could not read, L2's one function answering each escalation's
// destination, the routing post and the escalation role's instruction, and the owner's answers
// read from a card's issue timeline with the facts L2 orders rulings and makers by.

import { CATEGORIES, FIXED_LABELS, OWNER, judgeRole, sameLabel } from '../config/validate.mjs';
import { withoutHome } from '../substrate/home-path.mjs';

import { acceptanceItems } from './form-check.mjs';
import { evidenceDigest, FENCE, secondBlock, WRITERS } from './marker.mjs';

const DISPATCH = /^d-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const POSITIVE = /^[1-9][0-9]*$/;
const FIELDS = ['category', 'item', 'reason', 'dispatch'];
const DISPATCH_SLOT = '<the dispatch id>';
const NOTE_OPEN = '```rigger-escalation';

/** The one block a maker writes, in the order the parser reads its fields. */
const blockLines = (fields) => [NOTE_OPEN, ...FIELDS.map((key) => `${key}: ${fields[key]}`), '```'];

/** The instruction's note form and its one-comment stop rule for a maker of `card`. */
export function escalationInstruction(card) {
  return [
    'Where you cannot meet an acceptance item, write this block to `.rigger-escalation.md` in the directory this session started in, filling each field:',
    ...blockLines({ category: '<recorded-decision, critical, or ambiguous>', item: '<the item ordinal>', reason: '<one line naming why>', dispatch: DISPATCH_SLOT }),
    'Count the item ordinal from 1 over the acceptance items in the evidence below, in order.',
    `Write the note once, never edit it, then run exactly \`gh issue comment ${card.number} --body-file .rigger-escalation.md\` from the directory this session started in and end your session after posting it.`,
  ].join('\n');
}

/** Puts L3's maker or escalation-role dispatch id in the answer the provider sees. */
export function dispatchedEscalation(answer, dispatch) {
  return { ...answer, instruction: answer.instruction.replace(`dispatch: ${DISPATCH_SLOT}`, `dispatch: ${dispatch}`) };
}

/** The index of the line a note's block opens on in `lines`, where they hold one: the first, or under one line of text. */
const blockStart = (lines) => (lines[0] === NOTE_OPEN ? 0 : 1);

/** Whether any text comes after the note's block in `body`. */
const textFollows = (body) => {
  const lines = String(body).split(/\r?\n/);
  return lines.slice(blockStart(lines) + 6).some((line) => line !== '');
};

/**
 * A note under one fence, with the fields the maker's instruction names. Text may follow the
 * block, but not a second block, and none where the first line's fence quotes the block.
 */
export function parseEscalationNote(body, count) {
  const lines = String(body).split(/\r?\n/);
  const start = blockStart(lines);
  if (lines[start] !== NOTE_OPEN || lines[start + 5] !== '```') return null;
  if (secondBlock(lines, start + 6, NOTE_OPEN) !== undefined || (start === 1 && FENCE.test(lines[0]) && textFollows(body))) return null;
  const fields = {};
  for (const [at, key] of FIELDS.entries()) {
    const line = lines[start + at + 1];
    if (!line?.startsWith(`${key}: `)) return null;
    fields[key] = line.slice(key.length + 2);
  }
  const item = Number(fields.item);
  if (!CATEGORIES.includes(fields.category) || !POSITIVE.test(fields.item) || !Number.isSafeInteger(item) || item > count || !fields.reason || !DISPATCH.test(fields.dispatch)) return null;
  return { category: fields.category, item, reason: fields.reason, dispatch: fields.dispatch };
}

/** A fence line closing a block, as GitHub reads one. */
const CLOSING = /^ {0,3}`{3,}[ \t]*$/;

/** Whether `body` holds a note's block whose `dispatch` line names `dispatch`, readable as a note or not. */
function namesDispatch(body, dispatch) {
  let inside = false;
  for (const line of String(body).split(/\r?\n/)) {
    if (line === NOTE_OPEN) inside = true;
    else if (CLOSING.test(line)) inside = false;
    else if (inside && line === `dispatch: ${dispatch}`) return true;
  }
  return false;
}

/**
 * The writers' comments `names` finds `dispatch` in, in the forge's oldest-first order: by default,
 * those holding a note's block under `dispatch`. Where `makerNote` answers none for that dispatch,
 * these are the notes Rigger could not read.
 */
export const unreadNotes = (comments, dispatch, names = namesDispatch) => comments.filter(({ permission, body }) => WRITERS.includes(permission) && names(body, dispatch));

/** Whether `body`, a comment's text, holds the dispatch id `dispatch` anywhere. */
export const holdsDispatch = (body, dispatch) => String(body).includes(dispatch);

/**
 * `reason`, then one line for each of `unread`, naming it by its node id, author and time, since a
 * comment read answers no URL, as what Rigger could not read it as, `noun`; then each of `unnamed`,
 * a line saying no comment names a dispatch.
 */
export function reasonNaming(reason, unread, noun = 'the maker\'s escalation note', unnamed = []) {
  if (unread.length === 0 && unnamed.length === 0) return reason;
  return [/[.]$/.test(reason) ? reason : `${reason}.`,
    ...unread.map(({ id, author, createdAt }) => `Rigger could not read comment ${id}, by ${author} at ${createdAt}, as ${noun}.`), ...unnamed].join('\n');
}

/** The first unedited writer's note under `dispatch`, from comments in the forge's oldest-first order. */
export function makerNote(comments, dispatch, count) {
  for (const comment of comments) {
    if (!WRITERS.includes(comment.permission) || comment.edited) continue;
    const note = parseEscalationNote(comment.body, count);
    if (note?.dispatch === dispatch) return note;
  }
  return null;
}

/** L2's escalation answer, naming one open pull request and its head where the line holds one. */
export function makerEscalation(note, { line, open }) {
  return {
    action: 'escalate', raiser: 'maker', ...note, line,
    ...(open.length === 1 ? { pull: open[0].number, head: open[0].head } : {}),
  };
}

/** The routing comment's first line, by which L2 finds the comment on a card's issue, whoever wrote it. */
export const ROUTING_LINE = 'Rigger sends this card\'s ambiguous escalation to a role.';

/** Whether a comment in `comments`, the card's issue comments, opens with the routing comment's line. */
export const routedBefore = (comments) => comments.some((comment) => String(comment.body).split(/\r?\n/)[0] === ROUTING_LINE);

/** The causes `R-ESCALATE-37` sends to a role, as the escalate answer of a loop-raised ambiguity carries one in `loopCause`. */
export const LOOP_CAUSES = Object.freeze({ nothing: 'delivered-nothing', judge: 'judge-failed-twice' });

/**
 * The one destination of an escalation (`ARCHITECTURE.md`, "Escalation"): the owner, or the role
 * `escalate`, the configuration's destinations, names for its category. Only an ambiguity goes to a
 * role, raised by a maker or, with a `loopCause` of `LOOP_CAUSES`, by the loop (`R-ESCALATE-15`,
 * `R-ESCALATE-37`), and a category given none goes to the owner (`R-ESCALATE-22`).
 * It goes to the owner where `maker`, the card's kind's maker, or one of `judges`, its kind's
 * judges, is that role (`R-ESCALATE-17`), and where `comments`, the card's issue comments, carry
 * the routing comment (`R-ESCALATE-16`).
 */
export function escalationDestination({ category, raiser, loopCause, escalate, maker, judges = [], comments = [] }) {
  if (category !== 'ambiguous' || (raiser !== 'maker' && !Object.values(LOOP_CAUSES).includes(loopCause))) return OWNER;
  const configured = escalate !== undefined && Object.hasOwn(escalate, category) ? escalate[category] : OWNER;
  if (configured === OWNER || configured === maker || judges.map(judgeRole).includes(configured)) return OWNER;
  return routedBefore(comments) ? OWNER : configured;
}

const times = (count) => (count === 1 ? 'once' : `${count} times`);
const counted = (count, one, many, none) => (typeof count === 'string' ? undefined : count === 0 ? none : `${count} ${count === 1 ? one : many}`);

/** What a maker left unsaved, as its escalation's line says it, from L1's counts (`R-LOOP-52`). */
export const leftWords = ({ files, commits }) => [
  counted(files, 'file uncommitted', 'files uncommitted', 'no file uncommitted') ?? `uncommitted files not counted, as ${files}`,
  counted(commits, 'commit never pushed', 'commits never pushed', 'no commit unpushed') ?? `unpushed commits not counted, as ${commits}`,
].join('; ');

/**
 * What a maker's `provider` refused it, as its escalation's line says it, from its adapter's answer
 * `refused`, or none where Rigger does not read that provider's refusals (`R-LOOP-53`).
 */
export function refusedWords(provider, refused) {
  if (refused === undefined) return `Rigger does not read what ${provider} refused`;
  if (refused.unread) return `Rigger could not read what ${provider} refused`;
  const { commands, tools, otherCommands, otherTools } = refused;
  const said = [
    ...commands.map(([word, count]) => `commands starting \`${word}\`, ${times(count)}`),
    ...tools.map(([name, count]) => `\`${name}\`, ${times(count)}`),
    ...(otherCommands === 0 ? [] : [`commands whose first word Rigger does not repeat, ${times(otherCommands)}`]),
    ...(otherTools === 0 ? [] : [`calls of tools Rigger does not name, ${times(otherTools)}`]),
  ];
  return said.length === 0 ? `${provider} reported refusing nothing` : `by ${provider}: ${said.join('; ')}`;
}

/** The lines naming an escalation's work, as Rigger's comments and a role's instruction list them. */
export const workLines = ({ pull, head, line, workspace, tip, tipUnread, left, refused }) => [
  ...(pull === undefined ? [] : [`Pull request: #${pull}`]),
  ...(head === undefined ? [] : [`Head: ${head}`]),
  ...(line === undefined ? [] : [`Line of work: ${line}`]),
  ...(workspace === undefined ? [] : [`Workspace: ${workspace}, ${tipUnread === undefined ? `its line of work at ${tip}` : `its tip not read: ${tipUnread}`}`]),
  ...(left === undefined ? [] : [`Left in the workspace: ${left}`]),
  ...(refused === undefined ? [] : [`Refused: ${refused}`]),
];

/** The routing post's data, below its fixed first line. One the loop raised names no home directory (`R-SAFE-13`). */
export function routingComment(next) {
  const { destination, category, item, reason, pull, head, loopCause } = next;
  const opening = [ROUTING_LINE, '', `Role: ${destination}`, `Category: ${category}`];
  if (loopCause !== undefined) return withoutHome([...opening, 'Rigger gave this reason:', reason, ...workLines(next), ''].join('\n'));
  return [...opening, `Acceptance item: ${item}`, reason,
    ...(pull === undefined ? [] : [`Pull request: #${pull}`, `Head: ${head}`]), ''].join('\n');
}

/** The role receives the acceptance and the reason, a maker's note or Rigger's own, with no judge evidence. */
export function escalationRoleInstruction(card, next) {
  const acceptance = acceptanceItems(card.body ?? '');
  const own = next.loopCause !== undefined;
  const named = own ? Object.fromEntries(['pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused'].filter((key) => next[key] !== undefined).map((key) => [key, next[key]]))
    : { item: next.item, ...(next.pull === undefined ? {} : { pull: next.pull, head: next.head }) };
  const facts = { card: card.number, title: card.title, acceptance, category: next.category, reason: next.reason, ...named };
  const instruction = [
    `Rigger dispatched this session to handle an escalation for card #${card.number}.`,
    "Only the card's author changes an acceptance.",
    escalationInstruction(card), '',
    `Card #${card.number}: ${card.title}`,
    'Acceptance:', ...acceptance.map((item) => `- ${item}`), '',
    own ? `Rigger raised this ${next.category} escalation itself, and gives this reason:` : `Maker's ${next.category} note, acceptance item ${next.item}:`, next.reason,
    ...(own ? workLines(next) : next.pull === undefined ? [] : [`Pull request: #${next.pull}`, `Head: ${next.head}`]), '',
  ].join('\n');
  const evidence = '';
  return { instruction, evidence, digest: evidenceDigest(evidence), facts };
}

/** The first line of Rigger's escalation comment, as `escalationComment` in `transitions.mjs` writes it, naming the category. */
const ESCALATION_OPENING = /^Rigger escalates card #\d+ to the owner \(([a-z-]+)\)\.$/;

/** The lines Rigger's escalation comment holds below the reason, naming the work. */
const WORK_LINE = /^(?:Acceptance item|Pull request|Head|Line of work|Workspace|Left in the workspace|Refused): /;

/** The category and reason of Rigger's escalation comment `body`, as `escalationComment` writes it, and as `naming` each line below them naming the work, or null where it is none. */
function escalationParts(body) {
  const [first, ...rest] = String(body).replace(/\r\n/g, '\n').split('\n');
  const opened = ESCALATION_OPENING.exec(first);
  if (opened === null || !CATEGORIES.includes(opened[1])) return null;
  const paragraphs = rest.join('\n').trim().split('\n\n');
  const last = paragraphs.at(-1).split('\n');
  const naming = paragraphs.length > 1 && last.every((line) => WORK_LINE.test(line)) ? last : [];
  if (naming.length > 0) paragraphs.pop();
  return { category: opened[1], reason: paragraphs.join('\n\n'), naming };
}

/** The category and reason of Rigger's escalation comment `body`, or null where it is none. */
export function parseEscalationComment(body) {
  const parts = escalationParts(body);
  return parts === null ? null : { category: parts.category, reason: parts.reason };
}

/**
 * Whether a timeline comment is Rigger's own for an escalation: its escalation comment, a maker's
 * note or its routing comment. A note here ends at its block, since an owner may copy a block and
 * answer below it (`R-ESCALATE-30`).
 */
const escalationWriting = (body) => parseEscalationComment(body) !== null
  || (parseEscalationNote(body, Number.MAX_SAFE_INTEGER) !== null && !textFollows(body))
  || String(body).split(/\r?\n/)[0] === ROUTING_LINE;

/**
 * The escalations of a card the owner has answered, oldest first, read from `timeline`, its issue's
 * timeline as the read side answers it, in the forge's order (`R-ESCALATE-11`, `R-ESCALATE-30`). Each
 * removal of the escalation label answers the escalation its addition opened, and is named by its
 * `ordinal` among the label's removals, so two removals the forge gives the same time stay apart.
 * Each is `{ ordinal, category, reason, comments }`: the category and reason of Rigger's escalation
 * comment written before the label's addition, by an account with write access, none where a person
 * added the label with no escalation Rigger raised; and each comment's current body written from the
 * addition to the removal by an account with write access, oldest first, but for an escalation note
 * or a comment Rigger posts for an escalation or a routing.
 */
export function answeredEscalations(timeline) {
  const answered = [];
  let removals = 0;
  let raised = null;
  let open = null;
  for (const entry of timeline) {
    if (entry.kind === 'comment') {
      if (!WRITERS.includes(entry.permission)) continue;
      if (open === null) raised = parseEscalationComment(entry.body) ?? raised;
      else if (!escalationWriting(entry.body)) open.comments.push(entry.body);
    } else if (['labeled', 'unlabeled'].includes(entry.kind) && sameLabel(entry.label, FIXED_LABELS.escalated)) {
      if (entry.kind === 'labeled' && open === null) {
        open = { ...(raised ?? {}), comments: [] };
        raised = null;
      } else if (entry.kind === 'unlabeled') {
        removals += 1;
        if (open !== null) answered.push({ ordinal: removals, ...open });
        open = null;
      }
    }
  }
  return answered;
}

/**
 * What `timeline`, the issue's timeline of a card the board shows without the escalation label,
 * shows of the card's newest escalation (`ARCHITECTURE.md`, "An escalation whose label never landed"):
 * `{ labelled: true }` where the issue carries the label; the category, reason and acceptance item
 * of Rigger's newest escalation comment, by an account with write access, where no change of the
 * label follows it, so its label never landed (`R-ESCALATE-9`); and otherwise nothing, for a card
 * the owner has answered and for one Rigger never escalated.
 */
export function standingEscalation(timeline) {
  let labelled = false;
  let unfinished;
  for (const entry of timeline) {
    if (entry.kind === 'comment' && WRITERS.includes(entry.permission)) {
      const parts = escalationParts(entry.body);
      if (parts === null) continue;
      const item = parts.naming.map((line) => /^Acceptance item: (\d+)$/.exec(line)).find((named) => named !== null);
      unfinished = { category: parts.category, reason: parts.reason, ...(item === undefined ? {} : { item: Number(item[1]) }) };
    } else if (['labeled', 'unlabeled'].includes(entry.kind) && sameLabel(entry.label, FIXED_LABELS.escalated)) {
      labelled = entry.kind === 'labeled';
      unfinished = undefined;
    }
  }
  return labelled ? { labelled } : unfinished;
}

/** Whether `event` is L3's dispatch of a card's maker: a role's, carrying an attempt number. */
const makerDispatched = (event) => event.layer === 'L3' && event.event === 'dispatch' && event.role !== undefined && event.attempt !== undefined;

/**
 * Whether `escalation`, a recorded one, is a judge-failure escalation (`R-LOOP-26`), `before` being
 * the card's events before it: the loop raised it and a line of its reason opens as `settledJudge`
 * writes it for a recorded `judge.failed` event's role, head and digest, the record holding two such
 * failures. A panel joins its judges' reasons a line each.
 */
function judgeFailure(escalation, before) {
  if (escalation.raiser !== 'loop') return false;
  const failures = before.filter((event) => event.layer === 'L2' && event.event === 'judge.failed');
  const failedTwice = (line) => failures.some(({ role, head, digest }) => line.startsWith(`Judge ${role} failed twice at head ${head}, acceptance ${digest}: dispatches `)
    && failures.filter((each) => each.role === role && each.head === head && each.digest === digest).length >= 2);
  return String(escalation.reason ?? '').split('\n').some(failedTwice);
}

/** Whether `escalation`, a recorded one, is for the forge's hold on the card's line of work, as L2's refusals for it open. */
const forLineHeld = ({ raiser, class: kind, line, reason }) => raiser === 'loop' && kind === 'card-local' && line !== undefined && String(reason).startsWith('the forge holds ');

/** The fields of a recorded escalation a retry of it carries, beside its destination, the owner. */
const REPEATED = ['category', 'reason', 'raiser', 'class', 'item', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused', 'route', 'reads', 'elapsedMs', 'dispatch'];

/**
 * What `events`, a card's events in the record, show of its newest escalation, the card carrying no
 * escalation label and being in the column keyed `stage` (`ARCHITECTURE.md`, "An unfinished
 * escalation"): `{ retry }`, the answer that escalates it again, where it is unfinished; `{ retry,
 * labelUnread: true }` where only its label is in doubt, which the issue's timeline decides;
 * `judgeFailure` beside `retry` where a Review card's is a judge-failure one; and nothing where
 * it is finished, gone past, or answered afresh, or is a Review card's that is no judge-failure one
 * and whose `route` names no role.
 */
export function pendingEscalation(events, stage) {
  const at = events.findLastIndex((event) => event.layer === 'L2' && event.event === 'review.escalate');
  if (at < 0) return undefined;
  const escalation = events[at];
  const since = events.slice(at + 1);
  if (since.some(makerDispatched)) return undefined;
  const retry = { action: 'escalate', destination: OWNER, ...Object.fromEntries(REPEATED.filter((key) => escalation[key] != null).map((key) => [key, escalation[key]])) };
  if (escalation.destination !== undefined && escalation.destination !== OWNER) {
    return since.some((event) => event.layer === 'L2' && event.event === 'escalation.route-refused') ? { retry } : undefined;
  }
  if (since.some((event) => event.layer === 'L2' && event.event === 'transition' && event.cause === 'escalated')) return { retry, labelUnread: true };
  if (stage === 'review' && judgeFailure(escalation, events.slice(0, at))) return { retry, judgeFailure: true };
  if (stage === 'review') return retry.route === undefined ? undefined : { retry };
  return stage === 'coding' && forLineHeld(escalation) ? undefined : { retry };
}

/**
 * The newest `review.described` in `events`, a card's events in the record, whose set-aside comment
 * or move to Review did not finish, or undefined: no maker's or judge's dispatch, escalation or
 * recorded move of the card follows it (`ARCHITECTURE.md`, "Failure model").
 */
export function pendingDescription(events) {
  const at = events.findLastIndex((event) => event.layer === 'L2' && event.event === 'review.described');
  const past = (event) => (event.layer === 'L3' && event.event === 'dispatch' && event.role !== undefined) || (event.layer === 'L2' && ['review.escalate', 'transition'].includes(event.event));
  return at < 0 || events.slice(at + 1).some(past) ? undefined : events[at];
}

/** Whether `changes`, an issue's label changes as the read side answers them, ever added or removed the escalation label. */
export const everLabelled = (changes) => changes.some(({ label }) => sameLabel(label, FIXED_LABELS.escalated));

/**
 * What L2 reads from `events`, the event record in its order, of card `number`'s answered
 * `escalations` (`ARCHITECTURE.md`, "An answered escalation"): each escalation, the latest answer's
 * `ordinal`, `answerAt`, the line of the first `escalation.answers` naming it, or the record's end
 * where none yet does, `exitAt`, the line of the first `dispatch.end` carrying an exit code of a
 * maker whose `escalation.answers` named it, none where no maker has exited since it, and `starts`,
 * each of the card's dispatch ids by the line of its `dispatch.start`. `named` holds each ordinal an
 * `escalation.answers` already names. `binds` is whether no maker has exited since the latest answer
 * (`R-WORK-64`).
 */
export function answerFacts(escalations, events, number) {
  const ordinal = escalations.at(-1).ordinal;
  let answerAt = events.length;
  let exitAt;
  const named = new Set();
  const makers = new Set();
  const starts = {};
  for (const [at, event] of events.entries()) {
    if (event.card !== number) continue;
    if (event.layer === 'L2' && event.event === 'escalation.answers' && Array.isArray(event.answers)) {
      for (const each of event.answers) named.add(each);
      if (event.answers.includes(ordinal)) {
        answerAt = Math.min(answerAt, at);
        if (typeof event.dispatch === 'string') makers.add(event.dispatch);
      }
    }
    if (event.layer === 'L1' && event.event === 'dispatch.start' && !Object.hasOwn(starts, event.dispatch)) starts[event.dispatch] = at;
    if (event.layer === 'L1' && event.event === 'dispatch.end' && exitAt === undefined && makers.has(event.dispatch) && Number.isInteger(event.exit)) exitAt = at;
  }
  return { escalations, ordinal, answerAt, ...(exitAt === undefined ? {} : { exitAt }), starts, named: [...named], binds: exitAt === undefined };
}

/** Whether a ruling under `dispatch`, a marker's dispatch id, comes after the latest answer `answered` holds: its start follows the answer's first record. */
export const ruledAfterAnswer = (answered, dispatch) => Object.hasOwn(answered.starts, dispatch ?? '') && answered.starts[dispatch] > answered.answerAt;

/** Whether a ruling under `dispatch` counts toward `R-LOOP-9` once the owner answered (`R-LOOP-30`): its start follows a maker's exit since the answer. */
export const ruledAfterExit = (answered, dispatch) => answered.exitAt !== undefined && Object.hasOwn(answered.starts, dispatch ?? '') && answered.starts[dispatch] > answered.exitAt;

/**
 * `maker`, a maker answer, with `escalations` given in its instruction, as `answersInstruction`
 * gives them, after its last line. The answers are joined in, never used as a replacement pattern,
 * so the owner's text reaches the maker as the timeline holds it.
 */
export const answeredInstruction = (maker, escalations) => ({ ...maker, instruction: `${maker.instruction.slice(0, -1)}${answersInstruction(escalations).join('\n')}\n\n` });

/**
 * Card `number`'s issue timeline, read through `reads`, the read side's. Where that read fails, it
 * reads the issue's label changes: where they show the escalation label never added or removed, the
 * card never held it, and it answers null. Otherwise it rejects, naming each read that failed. `read`
 * is the timeline read's settled outcome where the caller has made it already, and it is made once.
 */
export async function timelineOf(reads, number, read) {
  const why = (outcome) => outcome.reason?.message ?? String(outcome.reason);
  const [timeline] = read === undefined ? await Promise.allSettled([reads.readIssueTimeline(number)]) : [read];
  if (timeline.status === 'fulfilled') return timeline.value;
  const [changes] = await Promise.allSettled([reads.readIssueLabelChanges(number)]);
  if (changes.status === 'fulfilled' && !everLabelled(changes.value)) return null;
  const fallback = changes.status === 'fulfilled' ? 'and its label changes show the escalation label added or removed' : `and the read of its label changes failed too: ${why(changes)}`;
  throw new Error(`the read of issue #${number}'s timeline failed: ${why(timeline)}; ${fallback}`);
}

/**
 * Card `number`'s answered escalations in `timeline`, its issue's timeline as a read answered it.
 * Where it first shows an answer, it records through `sink` an `escalation.answers` naming each
 * answer `record`, the event record's reader, names in no record yet, reading the record in the
 * same turn as the write, so overlapping reads record it once.
 */
export function readAnswers(timeline, number, record, sink) {
  const escalations = answeredEscalations(timeline);
  const named = escalations.length === 0 ? [] : answerFacts(escalations, record(), number).named;
  const unnamed = escalations.map(({ ordinal }) => ordinal).filter((ordinal) => !named.includes(ordinal));
  if (unnamed.length > 0) recordAnswers(sink, number, unnamed);
  return escalations;
}

/** The lines of a maker's instruction giving it each escalation the owner answered, oldest first (`R-ESCALATE-31`). */
function answersInstruction(escalations) {
  return [
    'The owner has answered escalations of this card. Each follows, oldest first, with what the owner answered; act on every answer.',
    ...escalations.flatMap(({ ordinal, category, reason, comments }) => [
      category === undefined
        ? `Escalation ${ordinal}: the escalation label was added by hand, with no escalation Rigger raised, so it has no category or reason.`
        : `Escalation ${ordinal} (${category}): ${reason}`,
      ...(comments.length === 0 ? ['The owner answered by removing the label alone.'] : comments.flatMap((body, at) => [`The owner's answer, comment ${at + 1}:`, body])),
    ]),
  ];
}

/**
 * Records L2's `escalation.answers` under card `number` through `sink`, naming `answers`, the
 * ordinals it carries, and `dispatch`, the maker's dispatch id, or null for an answer L2 first read,
 * and `from`, the head of the line of work a maker continues from, where it continues one. A sink
 * that refuses it has L2 answer no action, naming the card and the refusal.
 */
export function recordAnswers(sink, number, answers, dispatch = null, from = undefined) {
  try {
    sink.emitter({ layer: 'L2', card: number, dispatch }).emit('escalation.answers', { answers, ...(from === undefined ? {} : { from }) });
  } catch (refusal) {
    throw Object.assign(new Error(`card #${number}'s answered escalations were read, and the event sink refused to record them, so L2 answers no action: ${refusal.message}`, { cause: refusal }), { halt: true });
  }
}
