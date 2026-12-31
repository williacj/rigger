// ABOUTME: L2's verdict marker: the syntax of the block a judge's verdict comment holds, the
// instruction asking a judge for one, the parse reading one back, the acceptance and evidence
// digests a marker is bound by, and the one read of a pull request's markers.

import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { acceptanceItems } from './form-check.mjs';

/**
 * The marker's syntax, held once so the instruction, the gate's run summary and the parse cannot
 * drift (`ARCHITECTURE.md`, "Markers"). A marker is one pull request comment: its first line is free
 * text, and on its second a block opens with a fence whose info string is `rigger-marker`, closing
 * on a bare fence. Inside, each line is `key: value`, one field per line in any order, and each
 * acceptance item is a line `item <n>: met` or `item <n>: unmet`, keyed by its 1-based ordinal.
 */
const OPEN = '```rigger-marker';
const CLOSE = '```';

/** The three verdicts, which Rigger fixes and no consumer adds to (`R-VERDICT-1`, `R-VERDICT-2`). */
export const VERDICTS = ['sound', 'needs revision', 'critical'];

/** An item's two rulings, and the acceptance's two coverage rulings (`R-LOOP-5`, `R-LOOP-6`). */
const RULINGS = ['met', 'unmet'];
const COVERAGES = ['covered', 'insufficient'];

/** The permissions on the repository that count as write access. */
export const WRITERS = ['admin', 'maintain', 'write'];

const POSITIVE = /^[1-9][0-9]*$/;
const SHA = /^[0-9a-f]{40}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const ROLE = /^\S+$/;
/** A provider is checked for its form only, as `role` is: the parse never reads L0's adapters. */
const PROVIDER = ROLE;
const DISPATCH = /^d-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LINE = /^.+$/;

/** A value one of `values`, as a pattern. */
const oneOf = (values) => new RegExp(`^(?:${values.join('|')})$`);

/**
 * The fields a marker holds besides its items, in the order a composed block writes them: what a
 * value must match, how the parse reads it, and whether the marker needs it. `coverageReason` is
 * needed where coverage is insufficient and `toSound` where the verdict is not sound. `provider`,
 * `dispatch` and `evidence` are optional for every role, so a judge Rigger did not dispatch, and the
 * owner, can write a marker. Whether an agent judge's marker must name its provider is the gate
 * rule's to say, since only it is handed which roles are agent judges (`D24` rule 2).
 */
const FIELDS = {
  // A number field also holds a safe integer, so a value too long for one is not read as Infinity.
  card: { valid: POSITIVE, read: Number, required: true },
  pull: { valid: POSITIVE, read: Number, required: true },
  head: { valid: SHA, required: true },
  digest: { valid: DIGEST, required: true },
  role: { valid: ROLE, required: true },
  provider: { valid: PROVIDER },
  verdict: { valid: oneOf(VERDICTS), required: true },
  coverage: { valid: oneOf(COVERAGES), required: true },
  coverageReason: { valid: LINE },
  toSound: { valid: LINE },
  dispatch: { valid: DISPATCH },
  evidence: { valid: DIGEST },
};

/** A field line, `key: value`, the key a name or `item <n>`; a key with nothing after its colon has an empty value. */
const FIELD = /^(item [^:]*|[A-Za-z]+):(?: (.*))?$/;

/** A fence opening a code block, with the run of marks it must be closed by. */
export const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/** The SHA-256 of `text`'s UTF-8 bytes, as 64 lowercase hex characters. */
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

/**
 * The acceptance digest of a card whose body is `body`: SHA-256 of the items `acceptanceItems`
 * reads from it, in order, each followed by one LF. An edit outside the acceptance leaves it as it
 * was, so it stales no marker (`R-LOOP-8`).
 */
export const acceptanceDigest = (body) => sha256(acceptanceItems(body).map((item) => `${item}\n`).join(''));

/** The evidence digest of `evidence`, the one L1 records at `dispatch.start` and a marker carries. */
export const evidenceDigest = (evidence) => sha256(evidence);

/** The lines of a marker block holding `fields`, written in the schema's order, with `items` as one line per ordinal. */
function blockLines({ items, ...fields }) {
  const written = (key) => (fields[key] === undefined ? [] : [`${key}: ${fields[key]}`]);
  return [
    OPEN,
    ...['card', 'pull', 'head', 'digest', 'role', 'provider', 'verdict'].flatMap(written),
    ...items.map((ruling, at) => `item ${at + 1}: ${ruling}`),
    ...['coverage', 'coverageReason', 'toSound', 'dispatch', 'evidence'].flatMap(written),
    CLOSE,
  ];
}

/** A comment whose first line is `heading` and whose marker block holds `marker`, each of its fields as the parse answers them. */
export const composeMarker = (marker, heading) => [heading, ...blockLines(marker), ''].join('\n');

/** The slot in a judge's instruction that L3's dispatch id fills (`dispatched`). */
const DISPATCH_SLOT = '<the dispatch id>';

/** The file a dispatched judge writes its verdict to, in its working directory, before checking and posting it. */
const VERDICT_FILE = '.rigger-verdict.md';

/** The script a dispatched judge runs to check its written verdict, by its absolute path in this package. */
const CHECK_SCRIPT = join(import.meta.dirname, '..', '..', 'scripts', 'verdict-check.mjs');

/**
 * The words by which `node` runs `script`, each a plain word: its path where that is one, else its
 * file URL with every other character percent-encoded. The command is granted as a Bash permission
 * rule too, where a `*` in an install path would match other commands.
 */
const scriptWords = (script) => (/^[A-Za-z0-9/._+=:@-]+$/.test(script) ? [script]
  : ['--entry-url', pathToFileURL(script).href.replace(/[^A-Za-z0-9/._:%-]/g, (each) => `%${each.charCodeAt(0).toString(16).toUpperCase()}`)]);

/**
 * `value` as a plain word that no option parser reads as an option: a leading `-`, and each UTF-16
 * unit but an ASCII letter, a digit, `.`, `_` and `-`, is `%` and its four hex digits. A role's
 * name may hold any character but `/` (`readRoles`), a quote, a `*` or a line break among them.
 */
const argumentWord = (value) => String(value).replace(/^-|[^A-Za-z0-9._-]/g, (unit) => `%${unit.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** The value `word`, an argument of the check command, stands for. */
export const argumentValue = (word) => word.replace(/%([0-9a-f]{4})/g, (_, unit) => String.fromCharCode(Number.parseInt(unit, 16)));

/**
 * The one command a dispatched judge runs to check its verdict, given `card`, `pull`, `head`, the
 * acceptance `digest`, the item `count`, `role`, the `provider` the gate requires of it, its
 * `dispatch` id, or the slot L3 fills, and its `evidence` digest. Once the slot is filled, every word
 * is plain: a shell, a Bash permission rule and the check each read the line as itself.
 */
export function checkCommand({ card, pull, head, digest, count, role, provider, dispatch, evidence }) {
  const given = { card, pull, head, digest, items: count, role, provider, dispatch, evidence };
  return ['node', ...scriptWords(CHECK_SCRIPT), VERDICT_FILE, ...Object.entries(given).flatMap(([key, value]) => [`--${key}`, key === 'dispatch' && value === DISPATCH_SLOT ? value : argumentWord(value)])].join(' ');
}

/**
 * The part of a judge's instruction that asks for its marker: one comment on pull request `pull`,
 * whose block carries `card`, `pull`, `head`, the acceptance `digest`, `role`, the `provider` an
 * agent judge runs on and the `evidence` digest as given, the dispatch id L3 fills in at dispatch,
 * and a ruling on each of `items`, the acceptance items, listed by ordinal. It names `check`, the
 * command that checks the written verdict as the gate reads it, and asks the judge to post only a
 * verdict that command reads, and to post a new comment rather than edit one. The owner is handed no
 * provider, so its block names none (`D24` rule 2).
 */
export const markerInstruction = (asked) => instruction({ ...asked, dispatch: DISPATCH_SLOT, check: markerCheck(asked) });

/** The check command `markerInstruction` names for the same fields, holding the slot L3 fills with the dispatch id. */
export const markerCheck = ({ items, ...asked }) => checkCommand({ ...asked, count: items.length, dispatch: DISPATCH_SLOT });

/**
 * The same instruction for a judge Rigger did not dispatch, which the gate's run summary prints:
 * its block writes no dispatch or evidence line, since such a judge holds neither, and the parse
 * reads a marker without them. It names no check, which only a dispatched judge is granted.
 */
export const undispatchedInstruction = (asked) => instruction(asked);

/** The instruction asking a judge for its marker, its block holding `dispatch` and `evidence` where given, and naming `check` where given. */
function instruction({ card, pull, head, digest, role, provider, items, dispatch, evidence, check }) {
  const template = blockLines({
    card,
    pull,
    head,
    digest,
    role,
    provider,
    verdict: `<${VERDICTS.slice(0, -1).join(', ')} or ${VERDICTS.at(-1)}>`,
    items: items.map(() => `<${RULINGS.join(' or ')}>`),
    coverage: `<${COVERAGES.join(' or ')}: whether the acceptance covered what the card asked>`,
    coverageReason: '<one line: why the acceptance does not cover what the card asked, written only where coverage is insufficient>',
    toSound: '<one line: what would make the work sound, written only where the verdict is not sound>',
    dispatch,
    evidence,
  });
  return [
    `Rule on every acceptance item below, by its number, as met or unmet, then write your verdict as one comment on pull request #${pull}.`,
    'Its first line is yours, for the person reading the pull request. Its second line opens this block, which you fill in and write exactly once, under no other fence, leaving out the two optional lines where they do not apply:',
    '',
    ...template,
    '',
    ...(check === undefined ? [] : [
      `Write the comment to \`${VERDICT_FILE}\` in your working directory. Then check it as the gate will read it, by running exactly this command in your working directory, as its own tool call:`,
      `\`${check}\``,
      'It prints `readable`, or `refused` and each fault. Correct the file and run the check again until it prints `readable`.',
      `Post only a comment the check reads as readable, with \`gh pr comment ${pull} --body-file ${VERDICT_FILE}\`. Never edit a comment you have posted: post a new one instead.`,
      '',
    ]),
    'The acceptance items, by number:',
    ...items.map((item, at) => `${at + 1}. ${item}`),
  ].join('\n');
}

/**
 * L2's role answer `answer` for a judge, with dispatch id `id`, which L3 minted, written into its
 * instruction's marker block and check command, and into the check command it is granted.
 */
export function dispatched(answer, id) {
  const instruction = answer.instruction.replace(`dispatch: ${DISPATCH_SLOT}`, `dispatch: ${id}`);
  if (answer.check === undefined) return { ...answer, instruction };
  const check = answer.check.replace(DISPATCH_SLOT, id);
  return { ...answer, instruction: instruction.replace(answer.check, check), check };
}

/**
 * The marker `body`, a comment's text, holds, read against an acceptance of `count` items. LF and
 * CRLF read alike. It answers one of:
 * - `{ state: 'none' }`, where no marker block opens on the comment's second line, or where its
 *   first line opens a fence, which quotes the line under it;
 * - `{ state: 'unreadable', reason, fields }`, naming why, with `fields` the values the block gave
 *   each field it names, as written, a block never closed read to the comment's end;
 * - `{ state: 'marker', marker, absent }`, `marker` holding each field the block gives, `card` and
 *   `pull` as numbers and `items` as each ordinal's ruling in order, and `absent` naming
 *   `provider`, `dispatch` and `evidence` where the block leaves them out.
 */
export function parseMarker(body, count) {
  const written = String(body).split(/\r?\n/);
  // Fence lines are compared without trailing whitespace; field lines are read as written, so a
  // value holding whitespace is refused rather than trimmed into a valid one.
  const lines = written.map((line) => line.trimEnd());
  if (lines[1] !== OPEN || FENCE.test(lines[0])) return { state: 'none' };
  const closed = lines.indexOf(CLOSE, 2);
  const close = closed === -1 ? lines.length : closed;
  const fields = {};
  const items = new Map();
  const faults = closed === -1 ? ['the marker block opened on line 2 is never closed'] : [];
  const second = secondBlock(lines, close + 1);
  if (second !== undefined) faults.push(`the comment holds two marker blocks, on line 2 and on line ${second + 1}`);
  for (let at = 2; at < close; at += 1) {
    const field = FIELD.exec(written[at]);
    if (field === null) {
      faults.push(`line ${at + 1}, ${JSON.stringify(written[at])}, is not \`key: value\``);
      continue;
    }
    const [, key, value = ''] = field;
    if (key.startsWith('item ')) {
      const ordinal = key.slice('item '.length);
      if (!POSITIVE.test(ordinal) || Number(ordinal) > count) faults.push(`${key} is outside 1 to ${count}`);
      else if (items.has(Number(ordinal))) faults.push(`${key} is given twice`);
      else if (!RULINGS.includes(value)) faults.push(`${key} is ruled ${JSON.stringify(value)}, not met or unmet`);
      else items.set(Number(ordinal), value);
    } else if (!Object.hasOwn(FIELDS, key)) faults.push(`the field ${key} is not one the schema names`);
    else if (Object.hasOwn(fields, key)) faults.push(`the field ${key} is given twice`);
    else fields[key] = value;
  }
  for (const [key, { valid, read, required }] of Object.entries(FIELDS)) {
    if (!Object.hasOwn(fields, key)) {
      if (required) faults.push(`the field ${key} is missing`);
    } else if (!valid.test(fields[key]) || (read === Number && !Number.isSafeInteger(Number(fields[key])))) faults.push(`the field ${key} holds ${JSON.stringify(fields[key])}, which is not its form`);
  }
  for (let ordinal = 1; ordinal <= count; ordinal += 1) if (!items.has(ordinal)) faults.push(`item ${ordinal} is missing`);
  if (fields.coverage === 'insufficient' && !Object.hasOwn(fields, 'coverageReason')) faults.push('coverage is ruled insufficient with no coverageReason');
  if (Object.hasOwn(fields, 'verdict') && fields.verdict !== 'sound' && !Object.hasOwn(fields, 'toSound')) faults.push(`the verdict ${fields.verdict} names no toSound`);
  if (faults.length > 0) return { state: 'unreadable', reason: faults.join('; '), fields };
  const marker = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, (FIELDS[key].read ?? String)(value)]));
  marker.items = [...items.keys()].sort((one, other) => one - other).map((ordinal) => items.get(ordinal));
  return { state: 'marker', marker: ordered(marker), absent: ['provider', 'dispatch', 'evidence'].filter((key) => !Object.hasOwn(fields, key)) };
}

/**
 * Why `body`, a comment `parseMarker` reads as holding no marker, holds none: it is empty, its first
 * line opens a fence, or its block opens on a line other than the second, or on none.
 */
export function noMarkerWhy(body) {
  const lines = String(body).split(/\r?\n/).map((line) => line.trimEnd());
  if (lines.every((line) => line === '')) return 'the comment is empty';
  if (FENCE.test(lines[0])) return 'line 1 opens a fence, which quotes the line under it, so no marker block opens on line 2';
  const opens = lines.indexOf(OPEN);
  return opens === -1 ? `no line opens a marker block with ${OPEN}, where line 2 must` : `the marker block opens on line ${opens + 1}, where it must open on line 2`;
}

/** How many acceptance items, by distinct ordinal, the block opening on `body`'s second line rules on. */
export function itemsRuled(body) {
  const written = String(body).split(/\r?\n/);
  const closed = written.findIndex((line, at) => at >= 2 && line.trimEnd() === CLOSE);
  const keys = written.slice(2, closed === -1 ? written.length : closed).map((line) => FIELD.exec(line)?.[1]);
  return new Set(keys.filter((key) => key?.startsWith('item '))).size;
}

/** `marker` with its fields in the schema's order, `items` after `verdict`. */
function ordered(marker) {
  const keys = ['card', 'pull', 'head', 'digest', 'role', 'provider', 'verdict', 'items', 'coverage', 'coverageReason', 'toSound', 'dispatch', 'evidence'];
  return Object.fromEntries(keys.filter((key) => Object.hasOwn(marker, key)).map((key) => [key, marker[key]]));
}

/**
 * The index of the first line from `from` on that is `open` outside any other fence, so it opens a
 * second block, of a marker by default, or nothing where none does.
 */
export function secondBlock(lines, from, open = OPEN) {
  let fence = null;
  for (let at = from; at < lines.length; at += 1) {
    const line = lines[at];
    if (fence !== null) {
      const run = /^ {0,3}(`+|~+)[ \t]*$/.exec(line)?.[1];
      if (run !== undefined && run[0] === fence[0] && run.length >= fence.length) fence = null;
    } else if (line === open) return at;
    else fence = FENCE.exec(line)?.[1] ?? null;
  }
  return undefined;
}

/** Whether `one` was written before `other`: by `createdAt`, then, at one `createdAt`, by comment id. */
const before = (one, other) => {
  const created = Date.parse(one.createdAt) - Date.parse(other.createdAt);
  if (created !== 0) return created < 0;
  return one.id.length !== other.id.length ? one.id.length < other.id.length : one.id < other.id;
};

/** A set-aside comment's first line: the judges' roles, the card, the pull request, the head, the acceptance digest and the maker's dispatch id. */
const SET_ASIDE = /^Rigger sets aside the verdicts of (\S+(?:, \S+)*) on card #([1-9][0-9]*)'s pull request #([1-9][0-9]*), at head ([0-9a-f]{40}), acceptance digest ([0-9a-f]{64}), after its maker (d-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.$/;

/**
 * The set-aside comment on pull request `pull` of card `card`, whose maker `dispatch` changed the
 * description and pushed no commit: it ends the hold of each earlier verdict of `judges`, the roles
 * of the card's kind, at `head` and the acceptance `digest` (`R-LOOP-33`). Its second line is
 * empty, so it parses as no marker.
 */
export const setAsideComment = ({ card, pull, head, digest, judges, dispatch }) => [
  `Rigger sets aside the verdicts of ${judges.join(', ')} on card #${card}'s pull request #${pull}, at head ${head}, acceptance digest ${digest}, after its maker ${dispatch}.`,
  '',
  'This description changed while its maker ran, and no commit did. Each judge named above rules again.',
  '',
].join('\n');

/** The roles and the maker's dispatch id the set-aside comment `body` names at the round given, or undefined where it is none for it. */
function setAsideAt(body, { card, pull, head, digest }) {
  const [, roles, ...at] = SET_ASIDE.exec(String(body).split(/\r?\n/)[0]) ?? [];
  const dispatch = at.pop();
  return roles !== undefined && [card, pull, head, digest].every((each, index) => String(each) === at[index]) ? { roles: roles.split(', '), dispatch } : undefined;
}

/**
 * The markers on `comments`, a pull request's comments in the shape the forge's read answers, `{
 * body, createdAt, id, author, permission, edited }`, read for card `card`'s pull request `pull`,
 * at head `head` and acceptance digest `digest` over `count` items. Only a comment whose author
 * holds `admin`, `maintain` or `write` on the repository counts, and a marker naming another card
 * or pull request counts as none.
 *
 * It answers `governing`, each role's governing marker, the latest by `createdAt` at `head` and
 * `digest`, and at one `createdAt` the later comment id: the parse's answer, with `comment` as its
 * source id and `edited` as its comment's. An unreadable marker governs for the card, pull request, role, head and digest its
 * block names, each read without surrounding whitespace, so whitespace that makes a field
 * unreadable does not also move the marker off its role. It also
 * answers `markers`, every readable marker counted, oldest first.
 *
 * A set-aside comment at `head` and `digest` ends the hold of every earlier marker of each role it
 * names, so only one written after it governs there. One naming the owner does so only where `owner`
 * says the card's kind names the owner as a judge (`R-GATE-134`). It answers `setAside`, the id of
 * the latest such comment by each role it holds for, and `answeredBy`, the maker's dispatch id of
 * each such comment, oldest first.
 */
export function readMarkers(comments, { card, pull, head, digest, count, owner = false }) {
  const namedBy = (parsed) => parsed.marker ?? Object.fromEntries(Object.entries(parsed.fields).map(([key, value]) => [key, value.trim()]));
  const written = comments.filter((comment) => comment.author !== null && WRITERS.includes(comment.permission));
  const oldest = (one, other) => (before(one.comment, other.comment) ? -1 : 1);
  const counted = written
    .map((comment) => ({ comment, parsed: parseMarker(comment.body, count) }))
    .filter(({ parsed }) => parsed.state !== 'none')
    .filter(({ parsed }) => {
      const named = namedBy(parsed);
      return String(named.card) === String(card) && String(named.pull) === String(pull);
    })
    .sort(oldest);
  const asides = written.map((comment) => ({ comment, ...setAsideAt(comment.body, { card, pull, head, digest }) })).filter(({ roles }) => roles !== undefined).sort(oldest);
  const latest = new Map(asides.flatMap(({ comment, roles }) => roles.filter((role) => role !== 'owner' || owner).map((role) => [role, comment])));
  const governing = new Map();
  for (const { comment, parsed } of counted) {
    const named = namedBy(parsed);
    const aside = latest.get(named.role);
    if (named.head === head && named.digest === digest && (aside === undefined || before(aside, comment))) governing.set(named.role, { ...parsed, comment: comment.id, edited: comment.edited === true });
  }
  return {
    governing,
    markers: counted.filter(({ parsed }) => parsed.state === 'marker').map(({ parsed }) => parsed.marker),
    setAside: new Map([...latest].map(([role, { id }]) => [role, id])),
    answeredBy: asides.map(({ dispatch }) => dispatch),
  };
}
