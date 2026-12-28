// ABOUTME: Tests what follows a continuing maker that changes only its pull request's description:
// the judges sent back, the set-aside comment that sends them, whose comment counts, what a stop or
// a forge fault leaves for a later run, and the gate's and the engine's reading of the same comments.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import config from '../rigger.config.mjs';
import { START, manualClock, reportWorld } from './clock-report-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { keptUp } from './kept-up-run.mjs';
import { controlJudgeCleanup } from './loop-agent.mjs';
import { COLUMNS, KINDS, PASSING, cardIn, columnsOf, controlledWorld, positive, settledOf } from './loop-world.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { gateAnswer } from '../src/workflow/gate.mjs';
import { parseMarker } from '../src/workflow/marker.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';

controlJudgeCleanup(test);

const CARD = 96;
const PULL = 961;
const HEAD = 'a'.repeat(40);
const NEXT_HEAD = 'b'.repeat(40);
/** SHA-256 of `The verb prints its help.` and one LF, the acceptance digest of `PASSING`, computed with `shasum -a 256`. */
const DIGEST = 'e8328625667a5f466d3cae9f480e1f4b22b17b98d8d0736d99ad445226be38e5';
const dispatchId = (n) => `d-${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;

/** The set-aside comment's first line, written out by hand from "The set-aside comment's first line names" in `ARCHITECTURE.md`. */
const line = ({ judges = ['reviewer'], card = CARD, pull = PULL, head = HEAD, digest = DIGEST, dispatch = dispatchId(1) } = {}) => (
  `Rigger sets aside the verdicts of ${judges.join(', ')} on card #${card}'s pull request #${pull}, at head ${head}, acceptance digest ${digest}, after its maker ${dispatch}.`);

/** `body`, a verdict comment, once it reads as `claims`: `state`, and each marker field it names. A fixture that reads as anything else fails its test here. */
const reading = (body, { state = 'marker', ...fields }) => {
  const parsed = parseMarker(body, 1);
  assert.equal(parsed.state, state, `a fixture should read as ${state}: ${parsed.reason ?? body}`);
  const held = parsed.marker ?? parsed.fields;
  assert.deepEqual(Object.fromEntries(Object.keys(fields).map((key) => [key, held[key]])), fields);
  return body;
};

/** The comment's body as `role`'s readable verdict at the card's head, or at another place where `given` says so. */
const verdictBody = (role, verdict, given = {}) => {
  const items = [verdict === 'sound' ? 'met' : 'unmet'];
  return reading(markerComment({ card: CARD, pull: PULL, head: HEAD, body: PASSING, role, verdict,
    items, ...(verdict === 'sound' ? {} : { toSound: 'Add a diagram to the description.' }), ...given }).body, { role, verdict, items, coverage: 'covered', ...given });
};

/** `role`'s `verdict` with the coverage line gone, which no marker may lack. */
const unreadableBody = (role, verdict) => reading(verdictBody(role, verdict).replace('coverage: covered\n', ''), { state: 'unreadable', role, verdict, coverage: undefined });

/** Each ruling an owner's comment can hold, by name, as `body` and whether it was `edited`. */
const OWNER_RULINGS = {
  'needs revision': { body: verdictBody('owner', 'needs revision') },
  'sound with an item unmet': { body: verdictBody('owner', 'sound', { items: ['unmet'], toSound: 'Meet the item.' }) },
  'critical': { body: verdictBody('owner', 'critical') },
  'sound': { body: verdictBody('owner', 'sound') },
  'insufficient on coverage': { body: verdictBody('owner', 'sound', { coverage: 'insufficient', coverageReason: 'The card asks for two verbs.' }) },
  'unreadable': { body: unreadableBody('owner', 'needs revision') },
  'edited': { body: verdictBody('owner', 'needs revision'), edited: true },
  'naming a provider': { body: verdictBody('owner', 'needs revision', { provider: 'claude' }) },
};

/** A comment in the form the forge's read answers, by a writer, the `n`th second of one minute. */
const read = (n, body, given = {}) => ({ id: `IC_${n}`, body, createdAt: `2026-12-26T00:00:${String(n).padStart(2, '0')}Z`, author: 'a-writer', permission: 'write', edited: false, ...given });

const isAside = ({ body }) => body.startsWith('Rigger sets aside');

/**
 * A world holding card 96 in Review, returned by `standing`, each `[role, verdict]`, an owner's
 * verdict by its name in `OWNER_RULINGS`, whose makers
 * answer in turn as `makers` says: `body`, the description each leaves, `sha`, the head it pushes,
 * `exit`, its exit code, and `act`, anything else it does as it ends. `judge(role, nth)` is the
 * verdict a dispatched judge leaves, none where it answers none. `ends(built, nth)` runs as the nth
 * maker ends, for a fault that starts there. `from` is a scene stopped earlier, whose board, forge
 * and event record this one starts over. Forge times rise a minute a comment, as the fake's do.
 */
function scene({ standing = [['reviewer', 'needs revision']], makers = [], judge = () => undefined, ends = () => {}, kind = {}, pull = {}, column = COLUMNS.review,
  clock = steppingClock(), build = controlledWorld, from, run = 'r-first', eventRecord = (recorded) => recorded, ...options } = {}) {
  const pullRequest = { number: PULL, head: `rigger-${CARD}`, sha: HEAD, mergeBase: 'c'.repeat(40), diff: 'diff --git a/help b/help\n', mergeable: 'mergeable', body: 'As opened.',
    comments: standing.map(([role, verdict], at) => {
      const createdAt = `2026-10-01T11:0${at}:00Z`;
      const { body, edited = false } = role === 'owner' ? OWNER_RULINGS[verdict] : { body: verdictBody(role, verdict) };
      return { body, createdAt, ...(edited ? { lastEditedAt: createdAt, includesCreatedEdit: true } : {}) };
    }), ...pull };
  let makerRuns = 0;
  const started = new Map();
  const judged = {};
  const appended = ({ layer, event, dispatch, fields }) => {
    if (layer === 'L3' && event === 'dispatch' && fields.role !== undefined) started.set(dispatch, fields.attempt === undefined ? fields.role : 'maker');
    if (layer !== 'L1' || event !== 'dispatch.end' || !started.has(dispatch)) return;
    const role = started.get(dispatch);
    if (role !== 'maker') {
      judged[role] = (judged[role] ?? 0) + 1;
      const verdict = judge(role, judged[role]);
      if (verdict !== undefined) built.says(verdictBody(role, verdict, { dispatch, head: built.repository.pull(PULL).sha }));
      return;
    }
    makerRuns += 1;
    const { body, sha, act } = makers[makerRuns - 1] ?? {};
    if (body !== undefined) built.repository.update(PULL, { body });
    if (sha !== undefined) built.repository.update(PULL, { sha });
    act?.(built, dispatch);
    ends(built, makerRuns);
  };
  let asked = 0;
  const kinds = { change: { ...KINDS.change, judges: ['reviewer'], ...kind } };
  const built = declaring(kinds, () => build({
    cards: [cardIn(CARD, column)], clock, run, appended, makerHold: false, eventRecord, kinds,
    answer: () => { asked += 1; return { exit: makers[asked - 1]?.exit ?? 0, output: '' }; },
    forge: { pullRequests: [pullRequest] },
    ...(from === undefined ? {} : { fake: from.fake, directory: from.directory, forge: from.repository.held() }),
    ...options,
  }));
  // This world has no git origin, so the line of work's head is the one its pull request shows, as GitHub holds one commit for both.
  built.repository.operations.readBranchHead = async () => built.repository.pull(PULL).sha;
  const comments = () => built.repository.held().pullRequests[0].comments;
  return Object.assign(built, {
    clock,
    comments,
    asides: () => comments().filter(isAside),
    /** Adds a comment a minute after the newest, by an account with write access. */
    says: (body) => built.repository.comment(PULL, body, new Date(Date.parse(comments().at(-1)?.createdAt ?? '2026-10-01T11:00:00Z') + 60_000).toISOString()),
    /** The roles dispatched so far in this record, a maker as `maker`, in order. */
    dispatched: () => built.events().filter(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role !== undefined).map(({ role, attempt }) => (attempt === undefined ? role : 'maker')),
    named: (name) => built.events().filter(({ layer, event }) => layer === 'L2' && event === name),
    column: async () => (await columnsOf(built.fake))[CARD],
    /** The owner takes the escalation label off, answering it, on the board and the issue alike. */
    ownerAnswers: () => {
      built.repository.removeLabelByHand(CARD, 'rigger:escalated');
      built.fake.setIssueLabels(config.repo, CARD, ['type:change']);
    },
  });
}

/** What `build` answers, a world made while the config declares `kinds`, which L2 reads the set-aside comment's judges from. */
function declaring(kinds, build) {
  const { kinds: former } = config;
  config.kinds = kinds;
  try { return build(); } finally { config.kinds = former; }
}

/** A clock whose pause passes at once, by the time it was asked for, holding its pauses. `after(count, act)` runs `act` as pause `count` ends. */
function steppingClock() {
  const pauses = [];
  const due = new Map();
  const clock = manualClock(START, { onPause: async (ms) => { pauses.push(ms); await clock.advance(clock.now() + ms); due.get(pauses.length)?.(); } });
  return Object.assign(clock, { pauses, after: (count, act) => due.set(pauses.length + count, act) });
}

/** Every message in `failure` and what it holds. */
const said = (failure) => (failure == null ? '' : [failure.message, ...(failure.errors ?? []).map(said), said(failure.cause)].join('\n'));

/** Runs `built` to its end with no clock trigger, answering every failure it reported, as text. */
const ran = async (built) => {
  const reached = await built.loop.run().catch((failure) => failure);
  return [said(reached instanceof Error ? reached : undefined), ...(Array.isArray(reached) ? reached : reached.reached ?? []).map(({ settled }) => said(settled?.reason))].join('\n');
};

/** One pull of `built`, answered as `ran` answers a run. */
const pulled = async (built) => {
  const reached = await built.loop.pull().catch((failure) => failure);
  return [said(reached instanceof Error ? reached : undefined), ...(Array.isArray(reached) ? reached : reached.reached ?? []).map(({ settled }) => said(settled?.reason))].join('\n');
};

const PANEL = { judges: ['reviewer', 'architect'] };
const RETURNED = [['reviewer', 'needs revision'], ['architect', 'sound']];

// proves R-LOOP-33, R-LOOP-37, R-LOOP-38, R-LOOP-39
test('a continuing maker that changes only the description sends every judge of the kind back, whoever changed it and however little', async (t) => {
  for (const [name, answer] of [
    ['D-2 a new description', { body: 'As opened, with a diagram.' }],
    ['D-3 whitespace alone', { body: 'As opened. ' }],
    ['D-5 a person edits it while the maker runs', { act: (built) => built.repository.update(PULL, { body: 'A person wrote this.' }) }],
  ]) await t.test(name, async () => {
    const built = scene({ kind: PANEL, standing: RETURNED, makers: [answer] });
    await pulled(built);
    assert.deepEqual([built.dispatched()[0], built.dispatched().slice(1).sort()], ['maker', ['architect', 'reviewer']], 'every judge follows the one maker');
    const heads = built.decisions.filter(({ action }) => action.action === 'judge').flatMap(({ action }) => action.judges.map(({ facts }) => facts.head));
    assert.deepEqual([...new Set(heads)], [HEAD]);
    assert.deepEqual(built.named('review.escalate'), []);
    assert.equal(built.asides().length, 1);
    assert.equal(await built.column(), COLUMNS.review);
  });
});

// proves R-LOOP-32, R-LOOP-34, R-LOOP-35, R-LOOP-36
test('a continuing maker that leaves the description as it found it answered nothing, and escalates with no comment', async (t) => {
  for (const [name, answer] of [
    ['D-1 untouched', {}],
    ['D-4 changed and put back', { act: (built) => { built.repository.update(PULL, { body: 'Another.' }); built.repository.update(PULL, { body: 'As opened.' }); } }],
  ]) await t.test(name, async () => {
    const built = scene({ makers: [answer] });
    await pulled(built);
    await pulled(built);
    assert.deepEqual(built.dispatched(), ['maker']);
    const [escalation, ...more] = built.named('review.escalate');
    assert.deepEqual([escalation.category, escalation.raiser, saysDescription(escalation), more], ['ambiguous', 'loop', false, []]);
    for (const quoted of ['Add a diagram to the description.', 'The verb prints its help.']) assert.ok(escalation.reason.includes(quoted), escalation.reason);
    assert.deepEqual([built.asides().length, built.named('review.described').length], [0, 0]);
    assert.equal(await built.column(), COLUMNS.owner);
  });
});

/** The one escalation the loop raises where a maker answered nothing, or the forge refuses a merge. */
const LOOPS = ['ambiguous by the loop'];

/** What `built` holds of card 96 since its record began, for a row to compare in one read: counts, but the category and raiser of each escalation. */
const holds = async (built) => ({ dispatched: built.dispatched(), asides: built.asides().length, described: built.named('review.described').length, escalated: built.named('review.escalate').map(({ category, raiser }) => `${category} by the ${raiser}`), column: await built.column() });

/** The scene `built` left, taken up by a new start over the same board, forge and event record. */
const restarted = (built, options = {}) => scene({ from: built, run: 'r-later', ...options });

/** Whether an escalation's own sentence, before the rulings it quotes, says the maker changed the description: `R-LOOP-40`'s, not `R-LOOP-32`'s. */
const saysDescription = ({ reason }) => reason.split('\n')[0].includes('description');

/** Has `holder[name]` answer as `wrap(actual, ...args)` says until the answered function is called. */
function altered(holder, name, wrap) {
  const actual = holder[name];
  holder[name] = (...args) => wrap(actual, ...args);
  return () => { holder[name] = actual; };
}

const refusedPost = (built) => altered(built.repository, 'postComment', async () => { throw new Error('the forge refuses the comment'); });

// proves R-LOOP-40
test('a second description-only answer at one head and acceptance escalates, with rounds remaining, and waits for the owner', async (t) => {
  for (const [name, ends] of [
    ['the forge took the first comment', () => {}],
    ['the forge refused the first comment at first', (built, nth) => { if (nth === 1) built.clock.after(1, refusedPost(built)); }],
    ['the first comment is gone, and only the event record names its maker', (built, nth) => {
      if (nth === 2) altered(built.repository.operations, 'readComments', async (actual, number) => (await actual(number)).filter((comment) => !isAside(comment)));
    }],
  ]) await t.test(name, async () => {
    const built = scene({ kind: { rounds: 3 }, makers: [{ body: 'One.' }, { body: 'Two.' }], judge: () => 'needs revision', ends });
    await ran(built);
    await ran(built);
    const expected = { dispatched: ['maker', 'reviewer', 'maker'], asides: 1, described: 1, escalated: LOOPS, column: COLUMNS.owner };
    assert.deepEqual(await holds(built), expected);
    const [escalation] = built.named('review.escalate');
    assert.deepEqual([escalation.category, escalation.raiser, saysDescription(escalation)], ['ambiguous', 'loop', true]);
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), expected, 'a new start waits too');
    built.ownerAnswers();
    await ran(built);
    assert.equal(built.dispatched().filter((role) => role === 'maker').length, 3, 'the owner\'s answer sends a maker');
  });
});

// proves R-LOOP-40
test('an earlier such maker on a pull request another has replaced, at the same head and acceptance, is counted too', async () => {
  const built = scene({ makers: [{ body: 'One.' }] });
  await pulled(built);
  assert.deepEqual(await holds(built), FINISHES);
  built.repository.update(PULL, { closed: true });
  built.repository.open({ ...built.repository.pull(PULL), number: PULL + 1, closed: false, comments: [{ body: verdictBody('reviewer', 'needs revision', { pull: PULL + 1 }), createdAt: '2026-10-02T12:00:00Z' }] });
  const later = restarted(built, { makers: [{ act: (here) => here.repository.update(PULL + 1, { body: 'Two.' }) }] });
  await ran(later);
  const expected = { ...FINISHES, dispatched: ['maker', 'reviewer', 'maker'], escalated: LOOPS, column: COLUMNS.owner };
  assert.deepEqual([await holds(later), later.repository.pull(PULL + 1).comments.filter(isAside).length], [expected, 0]);
  const [escalation] = later.named('review.escalate');
  assert.deepEqual([escalation.category, saysDescription(escalation)], ['ambiguous', true]);
});

// proves R-LOOP-40
test('an earlier such maker only a set-aside comment names is counted too', async () => {
  const built = scene({ standing: [], makers: [{ body: 'Changed.' }] });
  built.says(line({ dispatch: dispatchId(7) }));
  built.says(verdictBody('reviewer', 'needs revision'));
  await ran(built);
  assert.deepEqual(await holds(built), { dispatched: ['maker'], asides: 1, described: 0, escalated: LOOPS, column: COLUMNS.owner });
  assert.ok(saysDescription(built.named('review.escalate')[0]));
});

// proves R-LOOP-33, R-LOOP-40
test('an earlier description-only answer before the owner\'s answer, or at another head or acceptance, sends the judges back again', async (t) => {
  await t.test('D-7 the owner answered after the earlier maker exited', async () => {
    const built = scene({ makers: [{ body: 'One.' }, { body: 'Two.' }, { body: 'Three.' }], judge: (role, nth) => (nth === 1 ? 'needs revision' : undefined) });
    await ran(built);
    built.ownerAnswers();
    await ran(built);
    assert.deepEqual(await holds(built), { dispatched: ['maker', 'reviewer', 'maker', 'maker', 'reviewer'], asides: 2, described: 2, escalated: LOOPS, column: COLUMNS.review });
  });
  await t.test('D-7 a further such answer after it escalates again', async () => {
    const built = scene({ kind: { rounds: 9 }, makers: ['One.', 'Two.', 'Three.', 'Four.'].map((body) => ({ body })), judge: () => 'needs revision' });
    await ran(built);
    built.ownerAnswers();
    await ran(built);
    assert.deepEqual(await holds(built), { dispatched: ['maker', 'reviewer', 'maker', 'maker', 'reviewer', 'maker'], asides: 2, described: 2, escalated: [...LOOPS, ...LOOPS], column: COLUMNS.owner });
  });
  await t.test('D-8 a commit came between them', async () => {
    const built = scene({ kind: { rounds: 9 }, makers: [{ body: 'One.' }, { sha: NEXT_HEAD }, { body: 'Two.' }], judge: (role, nth) => (nth < 3 ? 'needs revision' : undefined) });
    await ran(built);
    assert.deepEqual(await holds(built), { dispatched: ['maker', 'reviewer', 'maker', 'reviewer', 'maker', 'reviewer'], asides: 2, described: 2, escalated: [], column: COLUMNS.review });
  });
  for (const [name, at] of [['D-8 the earlier one at another acceptance', { digest: 'd'.repeat(64) }], ['D-8 the earlier one at another head', { head: NEXT_HEAD }]]) await t.test(name, async () => {
    const built = scene({ makers: [{ body: 'One.' }] });
    built.says(line({ ...at, dispatch: dispatchId(7) }));
    built.sink.emitter({ layer: 'L2', card: CARD, dispatch: dispatchId(8) }).emit('review.described', { pull: PULL, head: HEAD, digest: DIGEST, judges: ['reviewer'], ...at });
    await pulled(built);
    assert.deepEqual(await holds(built), { dispatched: ['maker', 'reviewer'], asides: 2, described: 2, escalated: [], column: COLUMNS.review });
  });
});

const ESCALATION = (dispatch) => ['The item is unclear.', '```rigger-escalation', 'category: ambiguous', 'item: 1', 'reason: Which diagram is meant?', `dispatch: ${dispatch}`, '```', ''].join('\n');

// proves R-LOOP-37, R-LOOP-38
test('a commit, a failed exit or the maker\'s own escalation is answered as it is with the description untouched, with no set-aside comment', async (t) => {
  for (const [name, answer, expected] of [
    ['D-9 a commit too', { sha: NEXT_HEAD }, { dispatched: ['maker', 'reviewer'], asides: 0, described: 0, escalated: [], column: COLUMNS.review }],
    ['D-10 a failed exit', { exit: 7 }, { dispatched: ['maker'], asides: 0, described: 0, escalated: [], column: COLUMNS.coding }],
    ['D-11 its own escalation', { act: (built, dispatch) => built.repository.postIssueComment(CARD, ESCALATION(dispatch)) }, { dispatched: ['maker'], asides: 0, described: 0, escalated: ['ambiguous by the maker'], column: COLUMNS.owner }],
  ]) await t.test(name, async () => {
    for (const body of ['Changed.', undefined]) {
      const built = scene({ makers: [{ ...answer, body }] });
      await pulled(built);
      assert.deepEqual(await holds(built), expected, `with the description ${body === undefined ? 'untouched' : 'changed'}`);
    }
  });
});

// proves R-LOOP-39
test('D-12: a description that cannot be read before the maker starts starts none, and a later run that reads it starts one', async () => {
  const built = scene({ makers: [{ body: 'Changed.' }] });
  const mend = altered(built.repository.operations, 'readPullRequestBody', async () => { throw new Error('the forge is down'); });
  const output = await ran(built);
  assert.match(output, /card #96.*#961's description.*the forge is down/);
  assert.deepEqual(await holds(built), { dispatched: [], asides: 0, described: 0, escalated: [], column: COLUMNS.coding });
  mend();
  const later = restarted(built, { makers: [{ body: 'Changed.' }] });
  await pulled(later);
  assert.deepEqual(await holds(later), { dispatched: ['maker', 'reviewer'], asides: 1, described: 1, escalated: [], column: COLUMNS.review });
});

const down = (built, ...reads) => {
  const mends = reads.map((read) => altered(built.repository.operations, read, async () => { throw new Error('the forge is down'); }));
  return () => mends.forEach((mend) => mend());
};
const TIMELINE = ['readIssueTimeline', 'readIssueLabelChanges'];

/** An earlier such maker, before an escalation the owner answered, so the settle must read the issue's timeline to leave it uncounted. */
async function answeredBefore(built) {
  const maker = built.sink.emitter({ layer: 'L1', card: CARD, dispatch: dispatchId(5) });
  maker.emit('dispatch.start', {});
  maker.emit('dispatch.end', { exit: 0 });
  built.sink.emitter({ layer: 'L2', card: CARD, dispatch: dispatchId(5) }).emit('review.described', { pull: PULL, head: HEAD, digest: DIGEST, judges: ['reviewer'] });
  await built.repository.addIssueLabel(CARD, 'rigger:escalated');
  built.repository.removeLabelByHand(CARD, 'rigger:escalated');
}

const hiding = (wrap) => (built) => altered(built.repository.operations, 'readComments', async (actual, number) => wrap(await actual(number)));
const HIDDEN = hiding((comments) => comments.filter((comment) => !isAside(comment)));
const landsRefused = (built) => altered(built.repository, 'postComment', async (actual, ...args) => { await actual(...args); throw new Error('the forge timed out'); });

/** Each fault at the settle: how it begins, answering its end, what the output names, and what a new run does after it outlasts the bound. */
const RESTARTS_THE_MAKER = { dispatched: ['maker', 'maker'], asides: 0, described: 0, escalated: LOOPS, column: COLUMNS.owner };
const FINISHES = { dispatched: ['maker', 'reviewer'], asides: 1, described: 1, escalated: [], column: COLUMNS.review };
const FAULTS = [
  { name: 'D-13 the description cannot be read', begin: (built) => down(built, 'readPullRequestBody'), names: /#961's description.*the forge is down/, later: RESTARTS_THE_MAKER },
  { name: 'D-14 the forge refuses the comment', begin: refusedPost, names: /set-aside comment.*the forge refuses the comment/, unposted: true, later: FINISHES },
  { name: 'D-15 reads do not show the comment', begin: HIDDEN, names: /card #96.*#961.*set-aside comment/, later: FINISHES, hidden: true },
  { name: 'D-16 the comments cannot be read', begin: (built) => down(built, 'readComments'), names: /#961's comments.*the forge is down/, later: RESTARTS_THE_MAKER },
  { name: 'D-16 the comments cannot be read once it is posted', begin: hiding((comments) => { if (comments.some(isAside)) throw new Error('the forge is down'); return comments; }),
    names: /#961's comments.*the forge is down/, later: FINISHES },
  { name: 'D-16 the timeline cannot be read', prepare: answeredBefore, begin: (built) => down(built, ...TIMELINE), names: /earlier maker of card #96.*timeline.*the forge is down/, later: RESTARTS_THE_MAKER },
  { name: 'D-16 the event record cannot be read', begin: (built) => { built.unreadable = true; return () => { built.unreadable = false; }; }, names: /earlier maker of card #96.*the event record is unreadable/, later: RESTARTS_THE_MAKER },
  { name: 'S6 the comment landed and was reported refused', begin: landsRefused, brief: true, later: FINISHES },
  { name: 'S6 with D-15 each comment landed, was reported refused, and reads do not show it', begin: (built) => {
    const mends = [landsRefused(built), HIDDEN(built)];
    return () => mends.forEach((mend) => mend());
  }, names: /set-aside comment.*the forge timed out/, later: { ...FINISHES, asides: 2 } },
];

/** A scene whose maker changes the description as `fault` begins, answering it with `mend`, the fault's end. */
async function faulted(fault, options = {}) {
  const holder = {};
  const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => { holder.mend = fault.begin(here); options.begun?.(here, holder.mend); },
    eventRecord: (recorded) => () => { if (holder.built?.unreadable) throw new Error('the event record is unreadable'); return recorded(); }, ...options });
  holder.built = built;
  await fault.prepare?.(built);
  return Object.assign(built, { mend: () => holder.mend() });
}

const mending = (...begun) => () => begun.forEach((mend) => mend());
const boardRefuses = (built) => altered(built.fake.operations, 'moveItem', async () => { throw new Error('the board refuses the move'); });
const landsUnseen = (built) => mending(landsRefused(built), HIDDEN(built));
const faultNamed = (name) => FAULTS.find((fault) => fault.name === name);

/** Who asked for the revision: the card's judges, column and verdicts, whose rulings its first maker is given, those a maker after a stop is given, whether an owner nobody named has one maker more, and where the card ends. */
const ASKERS = [
  { who: 'an agent', judges: ['reviewer'], column: COLUMNS.review, agent: 'needs revision', first: ['reviewer'], again: ['reviewer'], ends: COLUMNS.done },
  { who: 'the owner, unnamed', judges: ['reviewer'], column: COLUMNS.review, agent: 'sound', owner: 'needs revision', first: ['owner'], again: ['owner'], stands: true, ends: COLUMNS.done },
  { who: 'the owner, named', judges: ['reviewer', 'owner'], column: COLUMNS.owner, agent: 'sound', owner: 'needs revision', first: ['owner'], again: ['owner'], ends: COLUMNS.owner },
  { who: 'both, the owner unnamed', judges: ['reviewer'], column: COLUMNS.review, agent: 'needs revision', owner: 'needs revision', first: ['reviewer', 'owner'], again: ['reviewer', 'owner'], stands: true, ends: COLUMNS.done },
  { who: 'both, the owner named', judges: ['reviewer', 'owner'], column: COLUMNS.review, agent: 'needs revision', owner: 'needs revision', first: ['reviewer'], again: ['reviewer', 'owner'], ends: COLUMNS.owner },
];

/** What a card left in Coding holds: its makers so far, its set-aside comments and its recorded answers. */
const inCoding = (makers, asides, described) => ({ dispatched: Array(makers).fill('maker'), asides, described, escalated: [], column: COLUMNS.coding });
/** A run that only finishes an answer moves the card, and its next pull sends the judges. */
const MOVES = { ...FINISHES, dispatched: ['maker'] };
const RESTARTS = { ...FINISHES, dispatched: ['maker', 'maker', 'reviewer'] };

/** Each fault at the maker's run: `before` begins as the card reaches Coding, `fault` as the maker ends. `now` is what that run leaves, and `next` what a later run without the fault does, where the first did not finish. */
const STOPS = [
  { name: 'the description before the maker', before: (built) => down(built, 'readPullRequestBody'), now: inCoding(0, 0, 0), next: FINISHES },
  { name: 'the timeline before the maker', before: (built) => down(built, ...TIMELINE), now: inCoding(0, 0, 0), next: FINISHES },
  { name: 'the description after the maker', fault: faultNamed('D-13 the description cannot be read'), now: inCoding(1, 0, 0), next: RESTARTS },
  { name: 'the comments before the event', fault: faultNamed('D-16 the comments cannot be read'), now: inCoding(1, 0, 0), next: RESTARTS },
  { name: 'the timeline an earlier maker needs', fault: faultNamed('D-16 the timeline cannot be read'), now: inCoding(1, 0, 1), next: { ...RESTARTS, described: 2 } },
  { name: 'the timeline no earlier maker needs', fault: { begin: (built) => down(built, ...TIMELINE) }, now: FINISHES },
  { name: 'the event record', fault: faultNamed('D-16 the event record cannot be read'), now: inCoding(1, 0, 0), next: RESTARTS },
  { name: 'the event is refused', fault: { begin: (built) => altered(built.repository.operations, 'readPullRequestBody', async (actual, number) => { built.refuseAppends('the disk is full', 1); return actual(number); }) }, now: inCoding(1, 0, 0), next: RESTARTS },
  { name: 'the post is refused', fault: faultNamed('D-14 the forge refuses the comment'), now: inCoding(1, 0, 1), next: MOVES },
  { name: 'the post is refused and landed', fault: { begin: landsRefused }, now: FINISHES },
  { name: 'the post is refused, landed and hidden', fault: { begin: landsUnseen }, now: inCoding(1, 2, 1), next: { ...MOVES, asides: 2 } },
  { name: 'the comment is hidden', fault: { begin: HIDDEN }, now: inCoding(1, 1, 1), next: MOVES },
  { name: 'the comments once it is posted', fault: faultNamed('D-16 the comments cannot be read once it is posted'), now: inCoding(1, 1, 1), next: MOVES },
  { name: 'the board refuses the move', fault: { begin: boardRefuses }, now: inCoding(1, 1, 1), next: MOVES },
  { name: 'the maker fails', exit: 7, now: inCoding(1, 0, 0), next: RESTARTS },
];

/** Each fault at the run that finishes what a refused post left: what the output names, the pull request after a refusal where a read followed it, what that run leaves, and what the next does, where that run did not finish. */
const FINISHING = [
  { name: 'the comments cannot be read', begin: (built) => down(built, 'readComments'), says: /the forge is down/, now: inCoding(1, 0, 1), next: MOVES },
  { name: 'the post is refused', begin: refusedPost, says: /the forge refuses the comment.*#961/, now: inCoding(1, 0, 1), next: MOVES },
  { name: 'the post is refused and landed', begin: landsRefused, now: MOVES },
  { name: 'the post is refused, landed and hidden', begin: landsUnseen, says: /the forge timed out.*#961/, now: inCoding(1, 1, 1), next: MOVES },
  { name: 'the comment is hidden', begin: HIDDEN, says: /#961.*set-aside comment/, now: inCoding(1, 1, 1), next: MOVES },
  { name: 'the comments once it is posted', begin: faultNamed('D-16 the comments cannot be read once it is posted').begin, says: /the forge is down/, now: inCoding(1, 1, 1), next: MOVES },
  { name: 'the event record refuses the landed post\'s call', begin: (built) => altered(built.repository, 'postComment', async (actual, ...args) => { await actual(...args); throw Object.assign(new Error('the call is unrecorded'), { made: true, unrecorded: [{ event: 'forge.call', cause: new Error('the disk is full') }] }); }), says: /set-aside comment.*the disk is full/, now: inCoding(1, 1, 1), next: MOVES },
  { name: 'the board refuses the move', begin: boardRefuses, says: /the board refuses the move/, now: inCoding(1, 1, 1), next: MOVES },
];

/** The roles whose rulings each maker `built` continued was given, in order. */
const given = (built) => built.decisions.filter(({ action }) => action.action === 'continue').map(({ action }) => action.markers.map(({ role }) => role));

// proves R-LOOP-33, R-LOOP-39, R-LOOP-51
test('whoever asked for the revision, what stops one run is finished by a later one, which gives a maker each ruling that asked', async (t) => {
  for (const asker of ASKERS) {
    const options = { kind: { judges: asker.judges }, standing: [['reviewer', asker.agent], ...(asker.owner === undefined ? [] : [['owner', asker.owner]])], judge: () => 'sound' };
    /** Runs a card whose judges are sent back to its end, once they are sound. */
    const ends = async (built) => {
      const before = given(built).length;
      await ran(built);
      assert.deepEqual([given(built).slice(before), await built.column()], [asker.stands ? [['owner']] : [], asker.ends]);
    };
    for (const { name, before, fault, exit, now, next } of STOPS) await t.test(`${asker.who}: ${name}`, async () => {
      let mend = () => {};
      const built = await faulted({ prepare: fault?.prepare, begin: (here) => { mend = fault?.begin(here) ?? mend; return mend; } },
        { ...options, column: asker.column, makers: [exit === undefined ? { body: 'Changed.' } : { exit }, { sha: NEXT_HEAD }] });
      // The reads that choose the maker succeed: what fails is the read made for it, once its card is in Coding.
      const settle = before === undefined ? () => {} : altered(built.fake.operations, 'moveItem', async (actual, ...args) => {
        if (args[1] === COLUMNS.coding) { settle(); mend = before(built); }
        return actual(...args);
      });
      await pulled(built);
      assert.deepEqual([await holds(built), given(built)], [now, [asker.first]]);
      mend();
      if (next === undefined) return ends(built);
      const makes = next.dispatched.filter((role) => role === 'maker').length > now.dispatched.length;
      const later = restarted(built, { ...options, makers: [...(makes ? [{ body: 'Another.' }] : []), { sha: NEXT_HEAD }] });
      await pulled(later);
      assert.deepEqual([await holds(later), given(later)], [next, makes ? [asker.again] : []]);
      return ends(later);
    });
    for (const { name, begin, says, now, next } of FINISHING) await t.test(`${asker.who}, finishing: ${name}`, async () => {
      const built = await faulted(faultNamed('D-14 the forge refuses the comment'), { ...options, column: asker.column });
      await pulled(built);
      built.mend();
      const later = restarted(built, { ...options, makers: [{ sha: NEXT_HEAD }] });
      const mend = begin(later);
      const output = await pulled(later);
      assert.deepEqual([await holds(later), given(later)], [now, []]);
      if (next === undefined) return ends(later);
      assert.match(output, says);
      mend();
      const last = restarted(later, { ...options, makers: [{ sha: NEXT_HEAD }] });
      await pulled(last);
      assert.deepEqual([await holds(last), given(last)], [next, []]);
      return ends(last);
    });
  }
});

/** What the forge answers of whether the pull request can merge, or that it cannot say. */
const MERGEABILITY = ['mergeable', 'conflicting', 'unknown', 'unread'];

// proves R-LOOP-51, R-ESCALATE-34
test('in Coding, an owner\'s ruling that needs revision has the maker continued, any other does what the agent\'s ruling alone does, and none merges, whatever the forge says of merging', async (t) => {
  // What an agent's sound ruling alone does there: the makers it starts, by the rulings each is given, and the card's escalations.
  const ALONE = { mergeable: [[], LOOPS], conflicting: [[[]], []], unknown: [[], []], unread: [[], []] };
  const ASKS = ['needs revision', 'sound with an item unmet'];
  const coding = async (judges, agent, mergeable, ruling, answered, makers) => {
    const built = scene({ column: COLUMNS.coding, kind: { judges }, pull: { mergeable: mergeable === 'unread' ? 'mergeable' : mergeable },
      standing: [['reviewer', agent], ...(ruling === 'absent' ? [] : [['owner', ruling]])], makers });
    if (mergeable === 'unread') down(built, 'readMergeable');
    if (answered) {
      await built.repository.addIssueLabel(CARD, 'rigger:escalated');
      built.repository.removeLabelByHand(CARD, 'rigger:escalated');
    }
    await pulled(built);
    return built;
  };
  for (const judges of [['reviewer'], ['reviewer', 'owner']]) for (const agent of ['sound', 'needs revision']) for (const mergeable of MERGEABILITY)
    for (const [ruling, answered = false] of [['absent'], ...Object.keys(OWNER_RULINGS).map((each) => [each]), ['critical', true]]) {
      const row = `${judges.join(' and ')}, ${mergeable}, agent ${agent}, owner ${ruling}${answered ? ', then answered' : ''}`;
      const asks = answered || ASKS.includes(ruling);
      const roles = [...(agent === 'sound' ? [] : ['reviewer']), ...(asks ? ['owner'] : [])];
      await t.test(row, async () => {
        const built = await coding(judges, agent, mergeable, ruling, answered, [{ sha: NEXT_HEAD }]);
        const { escalated } = await holds(built);
        assert.deepEqual([given(built), escalated, built.repository.merges()], [...(roles.length > 0 ? [[roles], []] : ALONE[mergeable]), []]);
      });
      if (asks) await t.test(`${row}, after a maker that exited non-zero`, async () => {
        const failed = await coding(judges, agent, mergeable, ruling, answered, [{ exit: 7 }]);
        assert.deepEqual([given(failed), await holds(failed)], [[roles], inCoding(1, 0, 0)]);
        const later = restarted(failed, { kind: { judges }, makers: [{ sha: NEXT_HEAD }] });
        if (mergeable === 'unread') down(later, 'readMergeable');
        await pulled(later);
        assert.deepEqual([given(later), later.named('review.escalate'), later.repository.merges()], [[roles], [], []]);
      });
    }
});

// proves R-LOOP-51, R-ESCALATE-34
test('every verdict that continues the maker does so from every column, whatever the forge says of merging, and a critical with no answer after it starts none', async (t) => {
  const RULINGS = [['needs revision', 'sound'], ['sound', 'needs revision'], ['needs revision', 'needs revision'], ['sound', 'critical'], ['critical', 'sound'], ['needs revision', 'critical'], ['critical', 'critical'],
    ['sound', 'sound with an item unmet'], ['needs revision', 'sound with an item unmet']];
  for (const column of ['coding', 'review', 'owner']) for (const judges of [['reviewer'], ['reviewer', 'owner']]) for (const mergeable of MERGEABILITY)
    for (const [agent, owner] of RULINGS) for (const answered of [true, false])
      await t.test(`${column}, ${judges.join(' and ')}, ${mergeable}, agent ${agent}, owner ${owner}, ${answered ? 'answered' : 'unanswered'}`, async () => {
        const built = scene({ column: COLUMNS[column], kind: { judges }, pull: { mergeable: mergeable === 'unread' ? 'mergeable' : mergeable }, standing: [['reviewer', agent], ['owner', owner]], makers: [{ sha: NEXT_HEAD }] });
        if (mergeable === 'unread') down(built, 'readMergeable');
        if (answered) {
          await built.repository.addIssueLabel(CARD, 'rigger:escalated');
          built.repository.removeLabelByHand(CARD, 'rigger:escalated');
        }
        await ran(built);
        assert.deepEqual(built.repository.merges(), []);
        // A kind that names the owner has no owner's ruling heard in Review until its agents are sound,
        // and a card whose agent needs revision goes back there from Owner. No card leaves Review for
        // the owner while the forge's answer cannot be read.
        const reviewed = judges.includes('owner') && (column === 'review' || (column === 'owner' && agent === 'needs revision' && ['needs revision', 'sound with an item unmet'].includes(owner)));
        const heard = owner !== 'sound' && !(reviewed && agent !== 'sound');
        const waits = reviewed && agent === 'sound' && mergeable === 'unread';
        const asked = [...(agent === 'sound' ? [] : ['reviewer']), ...(heard ? ['owner'] : [])];
        if (answered || ![agent, owner].includes('critical')) assert.deepEqual(given(built)[0], waits ? undefined : asked);
        // A conflict in Coding continues the maker whoever ruled, and gives it no critical ruling.
        else assert.ok(given(built).flat().every((role) => role === 'reviewer' && agent === 'needs revision'), 'an unanswered critical is given to no maker');
      });
});

// proves R-ESCALATE-33, R-ESCALATE-34
test('a Coding card whose owner ruled a critical, and whose timeline cannot be read, is refused naming the read, whatever the forge says of merging', async (t) => {
  for (const judges of [['reviewer'], ['reviewer', 'owner']]) for (const mergeable of MERGEABILITY)
    await t.test(`${judges.join(' and ')}, ${mergeable}`, async () => {
      const built = scene({ column: COLUMNS.coding, kind: { judges }, pull: { mergeable: mergeable === 'unread' ? 'mergeable' : mergeable }, standing: [['reviewer', 'sound'], ['owner', 'critical']] });
      down(built, ...TIMELINE, ...(mergeable === 'unread' ? ['readMergeable'] : []));
      await ran(built);
      const [{ action }] = built.decisions;
      assert.deepEqual([action.action, action.card], ['refuse', CARD]);
      assert.match(action.reason, new RegExp(`the read of issue #${CARD}'s timeline failed: the forge is down`));
      assert.deepEqual([await holds(built), built.repository.merges()], [inCoding(0, 0, 0), []]);
    });
});

/** `expected`, with the earlier maker `answeredBefore` records counted among the events. */
const beside = (fault, expected) => (fault.prepare === undefined ? expected : { ...expected, described: expected.described + 1 });

// proves R-LOOP-33, R-WORK-58
test('a fault at the settle that ends within the minute sends the judges back after one maker and one set-aside comment', async (t) => {
  for (const fault of FAULTS) for (const waits of [1, 12]) await t.test(`${fault.name}, ended after ${waits} waits`, async () => {
    const built = await faulted(fault, { begun: (here, mend) => here.clock.after(waits, mend) });
    await pulled(built);
    assert.deepEqual(await holds(built), beside(fault, FINISHES));
    assert.deepEqual(built.clock.pauses, Array(fault.unposted ? 12 : fault.brief ? 0 : waits).fill(5_000));
  });
});

// proves R-LOOP-33
test('with no earlier such maker, a timeline that cannot be read waits for nothing, and the judges are sent back', async () => {
  const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => down(here, ...TIMELINE) });
  await pulled(built);
  assert.deepEqual([await holds(built), built.clock.pauses], [FINISHES, []]);
});

// proves R-LOOP-33
test('once the event is recorded, no later read of the settle compares the descriptions or posts again, though the forge shows another head or the old description between', async () => {
  const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => {
    const show = HIDDEN(here);
    here.clock.after(1, () => {
      here.repository.update(PULL, { body: 'As opened.' });
      const settle = altered(here.repository.operations, 'readPullRequests', async (actual, ...args) => {
        const pulls = await actual(...args);
        return { ...pulls, open: pulls.open.map((each) => ({ ...each, head: NEXT_HEAD })) };
      });
      here.clock.after(1, () => { settle(); show(); });
    });
  } });
  await pulled(built);
  assert.deepEqual([await holds(built), built.clock.pauses.length], [FINISHES, 2]);
});

// proves R-LOOP-33, R-WORK-58
test('a fault at the settle that outlasts the minute leaves the card in Coding naming it, and a new run does what the table gives', async (t) => {
  for (const fault of FAULTS.filter(({ brief }) => !brief)) await t.test(fault.name, async () => {
    const built = await faulted(fault);
    const output = await ran(built);
    const { described, ...stopped } = await holds(built);
    assert.deepEqual(stopped, { dispatched: ['maker'], asides: fault.unposted ? 0 : fault.later.asides, escalated: [], column: COLUMNS.coding });
    assert.equal(described, beside(fault, { described: fault.later.described }).described);
    assert.match(output, fault.names);
    assert.equal(built.clock.pauses.length, 12, 'thirteen reads, the last at sixty seconds');
    built.mend();
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), beside(fault, fault.later));
  });
});

// proves R-LOOP-33
test('a comment the reads keep hiding is posted once by each later run, which starts no maker and escalates nothing', async () => {
  const hidden = FAULTS.find((fault) => fault.hidden);
  const built = await faulted(hidden);
  await ran(built);
  const stuck = { ...FINISHES, dispatched: ['maker'], column: COLUMNS.coding };
  for (const asides of [2, 3]) {
    const later = restarted(built);
    hidden.begin(later);
    assert.match(await ran(later), /card #96.*#961.*set-aside comment/);
    assert.deepEqual(await holds(later), { ...stuck, asides });
    built.repository.update(PULL, { comments: later.comments() });
  }
});

/** Runs `built` kept up by its clock trigger through `polls` further reads of the board, answering what it holds while still up. */
async function keptThrough(built, polls) {
  const { running, stop } = keptUp(built);
  const count = (name) => built.events().filter(({ layer, event, trigger }) => layer === 'L3' && event === 'trigger' && trigger === name).length;
  const ended = settledOf(running);
  await positive(() => count('drain') > 0);
  const first = count('pull');
  for (let at = 1; at <= polls; at += 1) await built.clock.advance(built.clock.now() + 1_000);
  await positive(() => count('pull') >= first + polls);
  const state = { ...await holds(built), ended: ended() };
  stop();
  await positive(ended);
  return state;
}

const HOUR_AWAY = { hourly: { interval: 3_600_000, anchor: new Date(START).toISOString(), catchUp: 'skip', job: 'report' } };
/** A world as `scene` takes one, whose run a clock trigger keeps up. */
const keepingUp = ({ clock, ...options }) => reportWorld(clock, { triggers: HOUR_AWAY, ...options });

// proves R-LOOP-33
test('a run a clock trigger keeps up sends the judges back, and after a lasting fault skips the card and posts no second comment', async (t) => {
  await t.test('D-2', async () => {
    const built = scene({ makers: [{ body: 'Changed.' }], judge: () => 'needs revision', build: keepingUp });
    assert.deepEqual(await keptThrough(built, 6), { ...FINISHES, dispatched: ['maker', 'reviewer', 'maker'], escalated: LOOPS, column: COLUMNS.owner, ended: false });
  });
  for (const fault of FAULTS.filter(({ brief }) => !brief)) await t.test(fault.name, async () => {
    const built = await faulted(fault, { build: keepingUp });
    const { described, ...state } = await keptThrough(built, 20);
    assert.deepEqual(state, { dispatched: ['maker'], asides: fault.unposted ? 0 : fault.later.asides, escalated: [], column: COLUMNS.coding, ended: false });
  });
});

// proves R-SCHED-158
test('a poll counts a set-aside card whose judges are still to be sent back as work that waits on nobody, sending nothing, and fails where the comments that say so cannot be read', async () => {
  const built = await faulted(faultNamed('D-14 the forge refuses the comment'), { build: keepingUp });
  const { running, handed, stop } = keptUp(built);
  const ended = settledOf(running);
  /** What the next poll hands over. */
  const next = async () => {
    const before = handed.length;
    await built.clock.advance(built.clock.now() + 1_000);
    await positive(() => handed.length > before);
    return handed.slice(before);
  };
  await positive(() => handed.length > 0);
  built.mend();
  const left = await holds(built);

  const [counted, ...more] = await next();
  const { worked, waits, escalated, refused } = counted.board;
  assert.deepEqual({ more, later: counted.later, worked, waits, escalated, refused },
    { more: [], later: true, worked: true, waits: { author: 0, owner: 0, forge: 0, rigger: 0, none: 0 }, escalated: 0, refused: 0 });
  const mend = down(built, 'readComments');
  const [failed] = await next();
  assert.equal(failed.settled.status, 'rejected');
  assert.match(said(failed.settled.reason), /card #96's read of the pull request's comments failed.*the forge is down/);
  assert.equal(failed.board, undefined);
  mend();
  assert.equal((await next())[0].board?.worked, true);

  assert.deepEqual(await holds(built), left);
  assert.deepEqual({ dispatched: left.dispatched, asides: left.asides, column: left.column }, { dispatched: ['maker'], asides: 0, column: COLUMNS.coding });
  stop();
  await positive(ended);
});

// proves R-LOOP-32, R-LOOP-33, R-LOOP-40
test('a maker sent for a conflict is answered by the description as one sent by a verdict is', async (t) => {
  for (const [name, bodies, expected] of [
    ['D-1', [undefined], { dispatched: ['maker'], asides: 0, described: 0, escalated: LOOPS, column: COLUMNS.owner }],
    ['D-2', ['One.'], { dispatched: ['maker', 'reviewer'], asides: 1, described: 1, escalated: [], column: COLUMNS.review }],
    ['D-6', ['One.', 'Two.'], { dispatched: ['maker', 'reviewer', 'maker'], asides: 1, described: 1, escalated: LOOPS, column: COLUMNS.owner }],
  ]) await t.test(name, async () => {
    const built = scene({ standing: [['reviewer', 'sound']], pull: { mergeable: 'conflicting' }, makers: bodies.map((body) => ({ body })), judge: () => (name === 'D-6' ? 'sound' : undefined) });
    await ran(built);
    assert.deepEqual(await holds(built), expected);
  });
});

// proves R-LOOP-33
test('the judges sent back spend no round, so a kind with one of two spent sends its card to the maker again', async () => {
  const built = scene({ kind: { rounds: 2 }, makers: [{ body: 'Changed.' }, { sha: NEXT_HEAD }], judge: (role, nth) => (nth === 1 ? 'needs revision' : undefined) });
  await ran(built);
  assert.deepEqual(await holds(built), { dispatched: ['maker', 'reviewer', 'maker', 'reviewer'], asides: 1, described: 1, escalated: [], column: COLUMNS.review });
});

// proves R-LOOP-33
test('one run with no clock trigger sends back a judge it already started at this head, and then its maker again', async () => {
  const built = scene({ standing: [], makers: [{ body: 'Changed.' }], judge: () => 'needs revision' });
  await ran(built);
  assert.deepEqual(built.dispatched(), ['reviewer', 'maker', 'reviewer', 'maker']);
});

// proves R-LOOP-33
test('pulls that read one set-aside comment before any judge has ruled dispatch each judge once and post no second', async () => {
  const built = scene({ kind: PANEL, standing: RETURNED });
  built.says(line({ judges: ['reviewer', 'architect'] }));
  await ran(built);
  assert.ok(built.events().filter(({ layer, event, trigger }) => layer === 'L3' && event === 'trigger' && trigger === 'pull').length > 1, 'more than one pull read the comment');
  assert.deepEqual([built.dispatched().sort(), built.asides().length], [['architect', 'reviewer'], 1]);
});

/** Starts `built` and answers once `reached` holds, leaving the run where it hangs, as a stopped engine leaves its work. */
async function stoppedOnce(built, reached) {
  const ended = settledOf(built.loop.run());
  await positive(() => reached() || ended());
  assert.ok(reached(), 'the run reached the step this row stops it at');
}

/** Has `holder[name]` do what `first` says and then never answer, as a call an engine stopped in; answers whether it was reached. */
function stopIn(holder, name, first = async () => {}) {
  let reached = false;
  altered(holder, name, async (actual, ...args) => { await first(actual, ...args); reached = true; return new Promise(() => {}); });
  return () => reached;
}

// proves R-LOOP-33, R-LOOP-40
test('a new start over the same forge and event record finishes what a stopped engine left, or starts afresh where nothing was recorded', async (t) => {
  await t.test('S1 a stop while the maker runs', async () => {
    const built = scene({ makerHold: true });
    await stoppedOnce(built, () => built.dispatches.held() === 1);
    built.repository.update(PULL, { body: 'Changed.' });
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), RESTARTS_THE_MAKER);
  });
  await t.test('S1 a stop after the maker exits and before the event', async () => {
    let reached = () => false;
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => { reached = stopIn(here.repository.operations, 'readPullRequestBody'); } });
    await stoppedOnce(built, () => reached());
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), RESTARTS_THE_MAKER);
  });
  await t.test('S1 the event record refuses the event', async () => {
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => altered(here.repository.operations, 'readPullRequestBody', async (actual, number) => {
      here.refuseAppends('the disk is full', 1);
      return actual(number);
    }) });
    assert.match(await ran(built), /review\.described.*the disk is full/);
    assert.deepEqual(await holds(built), { dispatched: ['maker'], asides: 0, described: 0, escalated: [], column: COLUMNS.coding });
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), RESTARTS_THE_MAKER);
  });
  for (const [name, holder, call, first, asides] of [
    ['S2 a stop before the comment', (here) => here.repository, 'postComment', undefined, 0],
    ['S2 a stop after the comment', (here) => here.repository, 'postComment', async (actual, ...args) => actual(...args), 1],
  ]) await t.test(name, async () => {
    let reached = () => false;
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => { reached = stopIn(holder(here), call, first); } });
    await stoppedOnce(built, () => reached());
    assert.deepEqual(await holds(built), { ...FINISHES, dispatched: ['maker'], asides, column: COLUMNS.coding });
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), FINISHES);
  });
  await t.test('S2 the board refuses the move', async () => {
    let mend = () => {};
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => { mend = altered(here.fake.operations, 'moveItem', async () => { throw new Error('the board refuses the move'); }); } });
    assert.match(await ran(built), /the board refuses the move/);
    mend();
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), FINISHES);
  });
  await t.test('S3 a stop after the move, and S4 one after a judge has ruled again', async () => {
    let making = false;
    const built = scene({ kind: PANEL, standing: RETURNED, makers: [{ body: 'Changed.' }], judgeDirectory: () => { making = true; return new Promise(() => {}); } });
    await stoppedOnce(built, () => making);
    assert.equal(await built.column(), COLUMNS.review);
    const unruled = restarted(built, { kind: PANEL });
    await ran(unruled);
    assert.deepEqual(unruled.dispatched().slice(-2).sort(), ['architect', 'reviewer'], 'S3 sends every judge back');
  });
  await t.test('S4 a stop after one judge has ruled again', async () => {
    const built = scene({ kind: PANEL, standing: RETURNED });
    built.says(line({ judges: ['reviewer', 'architect'] }));
    built.says(verdictBody('architect', 'sound'));
    const later = restarted(built, { kind: PANEL });
    await ran(later);
    assert.deepEqual(later.dispatched(), ['reviewer']);
  });
  await t.test('S5 a person moved the card to Review before the comment was posted', async () => {
    let reached = () => false;
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => { reached = stopIn(here.repository, 'postComment'); } });
    await stoppedOnce(built, () => reached());
    await built.fake.operations.moveItem('item-1', COLUMNS.review);
    const later = restarted(built, { makers: [{ body: 'Changed again.' }] });
    await ran(later);
    assert.deepEqual(await holds(later), { dispatched: ['maker', 'maker'], asides: 0, described: 1, escalated: LOOPS, column: COLUMNS.owner });
    assert.ok(saysDescription(later.named('review.escalate')[0]));
  });
  // A description answer recorded and never commented on, then the card moved by hand to `column`.
  const movedByHand = async (column, options = {}) => {
    const built = await faulted(faultNamed('D-14 the forge refuses the comment'), options);
    await ran(built);
    built.mend();
    assert.deepEqual([built.asides().length, built.named('review.described').length, await built.column()], [0, 1, COLUMNS.coding]);
    await built.fake.operations.moveItem('item-1', column);
    return built;
  };
  for (const column of ['review', 'owner']) for (const { who, judges, column: from, agent, owner, again } of ASKERS) for (const failures of [1, 2])
    await t.test(`S5 a person moved the card to ${column}, where ${who} asked, and ${failures} of its makers could not start`, async () => {
      const kind = { judges };
      let built = await movedByHand(COLUMNS[column], { kind, column: from, standing: [['reviewer', agent], ...(owner === undefined ? [] : [['owner', owner]])] });
      for (let failed = 1; failed <= failures; failed += 1) {
        built = restarted(built, { kind, run: `r-unstarted-${failed}` });
        const mend = down(built, 'readPullRequestBody');
        assert.match(await ran(built), /the forge is down/);
        assert.deepEqual(await holds(built), inCoding(1, 0, 1));
        mend();
      }
      const later = restarted(built, { kind, run: 'r-last', makers: [{ body: 'Again.' }] });
      await ran(later);
      assert.deepEqual([await holds(later), given(later).at(-1)], [{ dispatched: ['maker', 'maker'], asides: 0, described: 1, escalated: LOOPS, column: COLUMNS.owner }, again]);
      assert.ok(saysDescription(later.named('review.escalate')[0]));
    });
  for (const column of ['review', 'owner']) await t.test(`S5 a person moved the card to ${column}, where a judge still owes its first verdict`, async () => {
    const built = await movedByHand(COLUMNS[column]);
    const judged = restarted(built, { kind: PANEL, judge: () => 'sound', makers: [{ exit: 7 }] });
    await ran(judged);
    assert.deepEqual([judged.dispatched(), judged.asides().length, given(judged).at(-1)], [['maker', 'architect', 'maker'], 0, ['reviewer']]);
  });
  await t.test('S5 a judge sent after a person moved the card to Review leaves nothing to finish once a person moves it back', async () => {
    const built = await movedByHand(COLUMNS.review);
    built.sink.emitter({ layer: 'L3', card: CARD, dispatch: dispatchId(8) }).emit('dispatch', { role: 'architect' });
    built.says(verdictBody('architect', 'needs revision'));
    await built.fake.operations.moveItem('item-1', COLUMNS.coding);
    const later = restarted(built, { kind: PANEL, makers: [{ exit: 7 }] });
    await pulled(later);
    assert.deepEqual([given(later), later.asides().length], [[['reviewer', 'architect']], 0]);
  });
  await t.test('S2 a description that cannot be read holds back no card nobody moved', async () => {
    const built = await faulted(faultNamed('D-14 the forge refuses the comment'));
    await ran(built);
    built.mend();
    const unread = restarted(built);
    down(unread, 'readPullRequestBody');
    await ran(unread);
    assert.deepEqual(await holds(unread), FINISHES);
  });
  for (const [name, stopped] of [
    ['a description answer its judges followed', { judge: () => 'needs revision', makers: [{ body: 'Changed.' }, { exit: 7 }] }],
    ['a description answer whose card a person moved on, and whose next maker started', { makers: [{ exit: 7 }], prepare: (built) => built.sink.emitter({ layer: 'L2', card: CARD, dispatch: dispatchId(7) }).emit('review.described', { pull: PULL, head: HEAD, digest: DIGEST, judges: ['reviewer'] }) }],
  ]) await t.test(`${name} is not finished again once a later maker fails`, async () => {
    const { prepare = () => {}, ...options } = stopped;
    const built = scene(options);
    prepare(built);
    await ran(built);
    const before = await holds(built);
    assert.equal(before.column, COLUMNS.coding);
    const later = restarted(built);
    await pulled(later);
    assert.deepEqual(await holds(later), { ...before, dispatched: [...before.dispatched, 'maker'], escalated: LOOPS, column: COLUMNS.owner });
  });
  await t.test('a description answer whose card moved to Review, and that a person moved back to Coding, is not finished again', async () => {
    const built = scene({ column: COLUMNS.coding, makers: [{ exit: 7 }] });
    const l2 = built.sink.emitter({ layer: 'L2', card: CARD, dispatch: dispatchId(7) });
    l2.emit('review.described', { pull: PULL, head: HEAD, digest: DIGEST, judges: ['reviewer'] });
    l2.emit('transition', { from: 'coding', to: 'review' });
    built.says(line({ dispatch: dispatchId(7) }));
    built.says(verdictBody('reviewer', 'needs revision'));
    await pulled(built);
    assert.deepEqual([built.named('transition').filter(({ to }) => to === 'review').length, built.dispatched()], [1, ['maker']]);
  });
  for (const [name, begin, expected] of [
    ['which reads show, moves the card in that run', () => {}, FINISHES],
    ['which reads hide, leaves the card in Coding, posted once', HIDDEN, { ...FINISHES, dispatched: ['maker'], column: COLUMNS.coding }],
  ]) await t.test(`S6 a later run's comment reported refused that landed, ${name}`, async () => {
    const built = await faulted(FAULTS.find(({ unposted }) => unposted));
    await ran(built);
    built.mend();
    const later = restarted(built);
    landsRefused(later);
    begin(later);
    const output = await ran(later);
    assert.deepEqual(await holds({ ...later, asides: () => later.repository.held().pullRequests[0].comments.filter(isAside) }), expected);
    if (expected !== FINISHES) assert.match(output, /set-aside comment.*the forge timed out/);
  });
  await t.test('a pull request at another head than a refused comment\'s is answered as any other', async () => {
    const built = scene({ makers: [{ body: 'Changed.' }], ends: refusedPost });
    await ran(built);
    built.repository.update(PULL, { sha: NEXT_HEAD });
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), { dispatched: ['maker'], asides: 0, described: 1, escalated: LOOPS, column: COLUMNS.owner });
  });
  await t.test('S6 the comment landed, was reported refused, and could not be read until a later run', async () => {
    let mend = () => {};
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => altered(here.repository, 'postComment', async (actual, ...args) => {
      await actual(...args);
      mend = down(here, 'readComments');
      throw new Error('the forge timed out');
    }) });
    await ran(built);
    assert.deepEqual(await holds(built), { ...FINISHES, dispatched: ['maker'], column: COLUMNS.coding });
    mend();
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), FINISHES);
  });
});

// proves R-LOOP-33
test('what the event record refuses at the settle is not tried again as a forge fault, and a comment the forge took is not posted again', async (t) => {
  await t.test('the read of the description could not be recorded', async () => {
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => altered(here.repository.operations, 'readPullRequestBody', async () => { throw Object.assign(new Error('the disk is full'), { code: EVENT_REFUSED }); }) });
    assert.match(await ran(built), /the disk is full/);
    assert.deepEqual([built.clock.pauses, await holds(built)], [[], { dispatched: ['maker'], asides: 0, described: 0, escalated: [], column: COLUMNS.coding }]);
  });
  await t.test('the comment landed and its post could not be recorded', async () => {
    const built = scene({ makers: [{ body: 'Changed.' }], ends: (here) => altered(here.repository, 'postComment', async (actual, ...args) => {
      await actual(...args);
      throw Object.assign(new Error('unrecorded'), { made: true, unrecorded: [{ event: 'forge.call', cause: new Error('the disk is full') }] });
    }) });
    assert.match(await ran(built), /set-aside comment.*the disk is full/);
    assert.deepEqual([built.clock.pauses, await holds(built)], [[], { ...FINISHES, dispatched: ['maker'], column: COLUMNS.coding }]);
    const later = restarted(built);
    await ran(later);
    assert.deepEqual(await holds(later), FINISHES);
  });
});

// proves R-LOOP-33
test('a judge sent back that leaves no new verdict has its earlier one acted on by nothing', async (t) => {
  for (const verdict of ['needs revision', 'sound', 'critical']) await t.test(verdict, async () => {
    const built = scene({ standing: [['reviewer', verdict]] });
    built.says(line());
    await ran(built);
    assert.deepEqual([built.dispatched(), built.named('review.escalate'), built.repository.merges()], [['reviewer'], [], []]);
    assert.equal(await built.column(), COLUMNS.review);
  });
});

const silent = { emitter: () => ({ emit: () => {} }) };
const served = (value) => ({ status: 'fulfilled', value });

/** L2's answer for card 96 in `column`, its one pull request at `HEAD` holding `comments` and every check but the gate's passed. */
const engine = (comments, judges = ['reviewer'], column = 'review') => nextAction({ ...cardIn(CARD, COLUMNS[column]), forge: {
  stage: column, line: `rigger-${CARD}`, open: [{ number: PULL, head: HEAD }], merged: [], closed: [],
  pull: served({ number: PULL, head: HEAD, base: 'c'.repeat(40) }), diff: served('diff --git a/help b/help\n'), comments: served(comments),
  mergeable: served('mergeable'), rules: served([{ context: 'rigger/gate' }, { context: 'build' }]), checks: served({ 'rigger/gate': { state: 'passed', creator: null }, build: { state: 'passed', creator: null } }),
} }, { change: { ...KINDS.change, judges } }, undefined, { roles: config.roles, provisioning: {}, sink: silent });

/** The gate rule's answer over the same comments. */
const gate = (comments, judges = ['reviewer']) => gateAnswer({ comments, card: CARD, pull: PULL, head: HEAD, digest: DIGEST, count: 1,
  judges: judges.map((role) => (role === 'owner' ? { role } : { role, provider: 'claude' })), checks: { build: { state: 'passed' } } });

/** What each of `engine` and `gate` says of `comments`, short enough for a table: the engine's action, its judges, and whether the gate admits. */
const both = (comments, judges, column) => {
  const { action, judges: owed = [], to } = engine(comments, judges, column);
  return [to === undefined ? action : `${action} ${to}`, owed.map(({ role }) => role).join(), gate(comments, judges).admit];
};

// proves R-LOOP-33
test('sound verdicts a set-aside comment follows admit nothing, and merge nothing though the gate is green, until each judge it names has ruled sound after it', () => {
  const panel = ['reviewer', 'architect'];
  const before = panel.map((role, at) => read(at + 1, verdictBody(role, 'sound')));
  const aside = read(3, line({ judges: panel }));
  const again = panel.map((role, at) => read(at + 4, verdictBody(role, 'sound')));
  assert.deepEqual(both(before, panel), ['merge', '', true]);
  assert.deepEqual(both([...before, aside], panel), ['judge', 'reviewer,architect', false]);
  assert.deepEqual(gate([...before, aside], panel).refusals, panel.map((judge) => ({ judge, reason: 'no marker' })));
  assert.deepEqual(both([...before, aside, again[0]], panel), ['judge', 'architect', false]);
  assert.deepEqual(both([...before, aside, ...again], panel), ['merge', '', true]);
});

// proves R-LOOP-33
test('a set-aside comment counts from an account with write access, in its one form, first, for this card, pull request, head and acceptance, and no other counts', async (t) => {
  const sound = read(1, verdictBody('reviewer', 'sound'));
  const [standing, aside] = [['merge', '', true], ['judge', 'reviewer', false]];
  for (const [name, comment, expected] of [
    ...['write', 'maintain', 'admin'].map((permission) => [`W1 ${permission}`, read(2, line(), { permission }), aside]),
    ['W1 a comment with CRLF line endings', read(2, `${line()}\r\n\r\nMore.`), aside],
    ...['read', 'triage', 'none'].map((permission) => [`W2 ${permission}`, read(2, line(), { permission }), standing]),
    ['W2 no account', read(2, line(), { author: null }), standing],
    ['W3 another card', read(2, line({ card: 97 })), standing],
    ['W3 another pull request', read(2, line({ pull: 962 })), standing],
    ['W3 another head', read(2, line({ head: NEXT_HEAD })), standing],
    ['W3 another acceptance', read(2, line({ digest: 'd'.repeat(64) })), standing],
    ['W4 on the second line', read(2, `A note.\n${line()}`), standing],
    ['W4 quoted', read(2, `> ${line()}`), standing],
    ['W4 with words after it', read(2, `${line()} Thanks.`), standing],
    ['W4 naming no judge', read(2, line({ judges: [] })), standing],
    ['W4 naming no dispatch', read(2, line({ dispatch: 'someone' })), standing],
  ]) await t.test(name, () => assert.deepEqual(both([sound, comment]), expected));
});

// proves R-LOOP-33
test('of a verdict and a set-aside comment made in one second, the one with the later comment id is the later', () => {
  const at = { createdAt: '2026-12-26T00:00:05Z' };
  const [verdict, aside] = [verdictBody('reviewer', 'sound'), line()];
  assert.deepEqual(both([read(8, verdict, at), read(9, aside, at)]), ['judge', 'reviewer', false]);
  assert.deepEqual(both([read(9, verdict, at), read(8, aside, at)]), ['merge', '', true]);
  assert.deepEqual(both([read(10, verdict, at), read(9, aside, at)]), ['merge', '', true], 'a longer id is the later');
});

// proves R-LOOP-33
test('a kind naming the owner has the owner\'s earlier verdict set aside too, and waits for a new one', async (t) => {
  const panel = ['reviewer', 'owner'];
  const comments = [read(1, verdictBody('reviewer', 'sound')), read(2, verdictBody('owner', 'sound')), read(3, line({ judges: panel })), read(4, verdictBody('reviewer', 'sound'))];
  await t.test('the gate and the engine read no verdict of the owner\'s', () => {
    assert.deepEqual(both(comments.slice(0, 2), panel, 'owner'), ['merge', '', true]);
    assert.deepEqual(both(comments, panel, 'owner'), ['ignore', '', false]);
    assert.deepEqual(engine(comments, panel, 'owner').waits, [{ on: 'owner', names: `pull request #${PULL} at head ${HEAD}: the owner's marker is absent` }]);
    assert.deepEqual(gate(comments, panel).refusals, [{ judge: 'owner', reason: 'no marker' }]);
    assert.deepEqual(both([...comments, read(5, verdictBody('owner', 'sound'))], panel, 'owner'), ['merge', '', true]);
  });
  await t.test('a run waits in Owner, and merges once the owner rules again', async () => {
    const built = scene({ column: COLUMNS.owner, kind: { judges: panel }, standing: [['reviewer', 'sound'], ['owner', 'needs revision']], makers: [{ body: 'Changed.' }], judge: () => 'sound' });
    await ran(built);
    assert.deepEqual([await holds(built), built.repository.merges().length], [{ ...FINISHES, column: COLUMNS.owner }, 0]);
    built.says(verdictBody('owner', 'sound'));
    await ran(built);
    assert.deepEqual([await built.column(), built.repository.merges().length], [COLUMNS.done, 1]);
  });
});

// proves R-LOOP-33
test('W5: a kind that does not name the owner keeps the owner\'s earlier verdict, whether or not the comment names the owner', async (t) => {
  for (const [name, verdict, given, action] of [
    ['needs revision', 'needs revision', {}, 'continue'],
    ['critical', 'critical', {}, 'escalate'],
    ['edited', 'sound', { edited: true }, 'ignore'],
  ]) for (const judges of [['reviewer'], ['reviewer', 'owner']]) await t.test(`${name}, a comment naming ${judges.join(' and ')}`, () => {
    const owner = read(1, verdictBody('owner', verdict), given);
    const after = [read(2, verdictBody('reviewer', 'needs revision')), read(3, line({ judges })), read(4, verdictBody('reviewer', 'sound'))];
    assert.deepEqual(both([owner, ...after]), [action, '', false]);
    assert.deepEqual(both(after), ['merge', '', true], 'the owner\'s verdict alone stops it');
  });
});

// proves R-LOOP-33
test('a set-aside comment never turns the gate\'s refusal into an admission, nor has the engine merge where it would not without it', () => {
  const verdicts = [undefined, 'sound', 'needs revision', 'critical', 'edited'];
  const said = (n, role, verdict) => (verdict === undefined ? [] : [read(n, verdictBody(role, verdict === 'edited' ? 'sound' : verdict), { edited: verdict === 'edited' })]);
  const lifted = [];
  let cases = 0;
  let withdrawn = 0;
  for (const panel of [['reviewer'], ['reviewer', 'owner']]) for (const agent of verdicts) for (const owner of verdicts) for (const later of [undefined, 'sound', 'critical'])
    for (const later2 of [undefined, 'sound', 'critical']) for (const names of [['reviewer'], ['owner'], ['reviewer', 'owner'], ['stranger']]) {
      const without = [...said(1, 'reviewer', agent), ...said(2, 'owner', owner), ...said(4, 'reviewer', later), ...said(5, 'owner', later2)];
      const held = [...without, read(3, line({ judges: names }))];
      const merges = (comments) => ['review', 'owner'].some((column) => engine(comments, panel, column).action === 'merge');
      cases += 1;
      const admitted = [gate(without, panel).admit, merges(without)];
      const now = [gate(held, panel).admit, merges(held)];
      if (now.some((each, at) => each && !admitted[at])) lifted.push({ panel, agent, owner, later, later2, names });
      if (admitted[0] && !now[0]) withdrawn += 1;
    }
  assert.deepEqual(lifted, []);
  assert.equal(cases, 1800);
  assert.ok(withdrawn > 0, 'the comment did withdraw admissions, so the table reaches what it is about');
});

/** A refusal of a merge as L0 answers one it has no name for, in the forge's words. */
const DRAFT = { outcome: 'refused', reason: 'Pull Request is still a draft', said: 'Pull Request is still a draft' };

// proves R-LOOP-33, R-SCHED-173
test('a merge the forge refuses on a pull request with a set-aside comment escalates once where its verdicts follow the comment, and where the comment follows them a later run sends the judges back', async (t) => {
  await t.test('the verdicts follow the comment, and the owner\'s answer has the merge asked for again', async () => {
    const built = scene({ makers: [{ body: 'Changed.' }], judge: () => 'sound' });
    built.repository.answerMerge(() => DRAFT);
    await ran(built);
    assert.deepEqual([await holds(built), built.repository.merges().length], [{ ...FINISHES, escalated: LOOPS, column: COLUMNS.owner }, 1]);
    built.ownerAnswers();
    const later = restarted(built);
    await ran(later);
    assert.deepEqual([await holds(later), later.repository.merges().length], [{ ...FINISHES, escalated: LOOPS, column: COLUMNS.done }, 1]);
  });
  await t.test('the comment comes while the merge is asked for', async () => {
    const built = scene({ column: COLUMNS.review, standing: [['reviewer', 'sound']], judge: () => 'sound' });
    built.repository.answerMerge(() => { built.says(line()); return DRAFT; });
    await ran(built);
    const waiting = { dispatched: [], asides: 1, described: 0, escalated: [], column: COLUMNS.review };
    assert.deepEqual([await holds(built), built.repository.merges().length], [waiting, 1]);
    const later = restarted(built, { judge: () => 'sound' });
    await ran(later);
    assert.deepEqual([await holds(later), later.repository.merges().length], [{ ...waiting, dispatched: ['reviewer'], column: COLUMNS.done }, 1]);
  });
});

// proves R-LOOP-32, R-LOOP-33, R-LOOP-40
test('a standing needs revision of an owner the kind does not name sends one more maker, and then escalates', async (t) => {
  for (const [from, standing] of [['the reviewer and the owner', 'needs revision'], ['the owner alone', 'sound']]) for (const [name, body, says] of [
    ['changes nothing', undefined, false],
    ['changes only the description again', 'Two.', true],
  ]) await t.test(`sent back by ${from}, and the next maker ${name}`, async () => {
    const built = scene({ standing: [['reviewer', standing], ['owner', 'needs revision']], makers: [{ body: 'One.' }, { body }], judge: () => 'sound' });
    await ran(built);
    assert.deepEqual(await holds(built), { dispatched: ['maker', 'reviewer', 'maker'], asides: 1, described: 1, escalated: LOOPS, column: COLUMNS.owner });
    const [escalation] = built.named('review.escalate');
    assert.deepEqual([escalation.category, saysDescription(escalation), built.repository.merges()], ['ambiguous', says, []]);
  });
});

// proves R-LOOP-33
test('a judge sent back is told that the description changed, that no commit did, and how to read it, and no other judge is told so', async (t) => {
  const standing = read(1, verdictBody('reviewer', 'needs revision'));
  const instructionOf = (comments, role = 'reviewer', judges = ['reviewer']) => {
    const sent = engine(comments, judges).judges?.find((judge) => judge.role === role);
    assert.ok(sent, `the ${role} is sent`);
    return sent.instruction.split('\n');
  };
  const plain = instructionOf([]);
  const panel = ['reviewer', 'architect'];
  for (const role of panel) await t.test(`set aside in a panel, the ${role} is told so in one line, and in nothing else that differs`, () => {
    const without = instructionOf([], role, panel);
    const told = instructionOf([standing, read(2, verdictBody('architect', 'sound')), read(3, line({ judges: panel }))], role, panel);
    const [added, ...more] = told.filter((each) => !without.includes(each));
    assert.deepEqual(more, []);
    assert.deepEqual(told.filter((each) => each !== added), without);
    for (const says of [/last ruling at this head/, /description changed/, /no commit/, new RegExp(`gh pr view ${PULL} --json body`)]) assert.match(added, says);
    assert.doesNotMatch(added, /needs revision|sound|As opened/, 'neither a verdict nor the description is quoted');
  });
  for (const [name, comments] of [
    ['a comment naming another judge', [read(2, line({ judges: ['architect'] }))]],
    ['a comment at another head', [read(2, line({ head: NEXT_HEAD }))]],
    ['a comment at another acceptance', [read(2, line({ digest: 'd'.repeat(64) }))]],
    ['an unreadable verdict after the comment', [standing, read(2, line()), read(3, unreadableBody('reviewer', 'sound'))]],
    ['an edited verdict after the comment', [standing, read(2, line()), read(3, verdictBody('reviewer', 'sound'), { edited: true })]],
  ]) await t.test(name, () => assert.deepEqual(instructionOf(comments), plain));
});

// proves R-LOOP-33
test('the event is recorded before the comment is posted, and each names the round, every judge of the kind and the maker\'s dispatch', async () => {
  const panel = ['reviewer', 'architect', 'owner'];
  const recorded = [];
  const built = scene({ column: COLUMNS.review, kind: { judges: panel }, standing: RETURNED, makers: [{ body: 'Changed.' }], ends: (here) => {
    altered(here.repository, 'postComment', async (actual, ...args) => { recorded.push(here.named('review.described').length); return actual(...args); });
  } });
  await pulled(built);
  assert.deepEqual(recorded, [1]);
  const maker = built.events().find(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer').dispatch;
  const [{ card, dispatch, pull, head, digest, judges }] = built.named('review.described');
  assert.deepEqual({ card, dispatch, pull, head, digest, judges }, { card: CARD, dispatch: maker, pull: PULL, head: HEAD, digest: DIGEST, judges: panel });
  assert.equal(built.asides()[0].body.split('\n')[0], line({ judges: panel, dispatch: maker }));
});
