// ABOUTME: Tests the engine's claim boundary through `test/loop-world.mjs` with the claims double bound:
// a claim's outcome taken from its `card-<n>` run's result, and for each result the card workflow
// returns, the next step v0's inline path takes for the same outcome.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { closerText, seed } from './admission-world.mjs';
import { claimsDouble } from './claims-double.mjs';
import { cardClaims } from '../src/scheduling/claims.mjs';
import { DESCRIBE_TIMEOUT } from '../src/substrate/temporal.mjs';
import { markerComment } from './fake-repository.mjs';
import { COLUMNS, KINDS, PASSING, cardIn, controlledWorld, waitFor } from './loop-world.mjs';
import { boardOf, handleOn } from './loop-world.mjs';
import { manualClock } from './loop-clock.mjs';
import { START as CLOCK_START } from './clock-report-world.mjs';
import { reportWorld } from './clock-report-world.mjs';
import config from '../rigger.config.mjs';
import { LINE_DELETED, LINE_MOVED } from '../src/execution/workspace.mjs';
import { SIGN_STOPPED } from '../src/execution/groups.mjs';
import { judgeIdentity } from '../src/workflow/judges.mjs';

/** The poll interval of each clock-held world here, in milliseconds. */
const POLL = 100;

/**
 * A clock-held run of a world holding `cards`, the claims double `double` bound, started: no maker
 * action it starts is remembered against a later pull, as a no-clock run remembers it, so a card
 * claimed again is claimed because it was not set aside. `busy(count)` settles once the run has
 * handed over its `count`th busy period, `move(card, column)` moves a card as a person or the run
 * would, and `poll()` fires one poll.
 */
function heldRun(t, double, cards = [6], given = {}) {
  const clock = manualClock();
  const built = controlledWorld({ cards, claims: double, clock, poll: POLL, ...given });
  const controller = new AbortController();
  const handed = [];
  const running = built.loop.run({ handOver: (value) => handed.push(value), stop: controller.signal });
  t.after(() => { controller.abort(); return running.catch(() => {}); });
  const move = async (card, column) => {
    const item = (await built.fake.operations.readItems()).find((each) => each.number === card);
    await built.fake.operations.moveItem(item.id, column);
  };
  return {
    built, handed, move,
    busy: (count) => waitFor(() => handed.length >= count),
    poll: () => clock.advance(clock.now() + POLL),
    stop: () => { controller.abort(); return running.catch(() => {}); },
  };
}

test('a claim through the claims double starts card-<n> and takes the engine\'s outcome from the run\'s result, dispatching nothing itself', async () => {
  const returned = { action: 'move', code: null, to: 'done', outcome: 'moved' };
  const double = claimsDouble({ answer: () => returned });
  const built = controlledWorld({ cards: [5], claims: double });
  const reached = await built.loop.pull();
  assert.deepEqual(double.started, [{ card: 5 }], 'one dispatching claim of card 5, with no merge target');
  assert.deepEqual(reached, [{ card: 5, action: 'move', code: null, to: 'done', outcome: 'moved' }]);
  assert.deepEqual(built.handed, [], 'the engine dispatched no maker of its own');
});

// The break, for PR #2250's attacker's finding 5: the engine observed the signs of the maker's and
// the judges' outcomes only, so a sign of a routed role's or a step's dispatch, or one a failure
// carried, let the next pull claim another card, where v0 observes each dispatch's (`R-STATE-37`).
// proves R-STATE-37
test('a claim whose run hands the engine a dispatch\'s sign, in its result or its failure, stops the run before it claims another card', async () => {
  const SIGN = { kind: 'unended', group: 41, reason: 'a process of the routed role\'s dispatch outlived it' };
  for (const [what, answer] of [
    ['a result', () => ({ action: 'escalate', code: null, outcome: 'kept', reached: { action: 'handled', escalationRole: { role: 'pm', outcome: { status: 'fulfilled', value: {} } } }, signs: [SIGN] })],
    ['a failure', () => { throw Object.assign(new Error('activity dispatchStep failed'), { signs: [SIGN] }); }],
  ]) {
    const double = claimsDouble({ answer });
    const built = controlledWorld({ cards: [1, 2], concurrency: 1, claims: double });
    const failure = await built.loop.run().then(() => undefined, (thrown) => thrown);
    assert.deepEqual(double.started, [{ card: 1 }], `${what}: no card claimed after the sign`);
    assert.deepEqual(built.l3Events().find(({ event }) => event === 'sign.stopped')?.signs, [SIGN], `${what}: the sign stops the run`);
    const every = (each) => [each, ...(each?.errors ?? []).flatMap(every)];
    assert.ok(every(failure).some((each) => each?.code === SIGN_STOPPED && each.signs.some((sign) => sign.group === SIGN.group)), `${what}: the run fails naming the sign`);
  }
});

/**
 * Each result the card workflow returns at the head (`card`, `dispatching`, `panel` and `merging` in
 * `src/scheduling/workflows.mjs`), with what v0's inline path does once the claim of the same
 * outcome ends: `aside`, whether the card is set aside for the rest of the run, and so not claimed
 * again by the pull its freed slot fires. Each expectation is read off v0's `work`, `attempt`,
 * `judges` and `merged` in `src/scheduling/loop.mjs`, as the row's `v0` says.
 */
const DISPATCHING = [
  { name: 'a dispatch whose maker\'s settle answered no facts', result: { action: 'dispatch', code: null, outcome: 'left' }, aside: false, v0: 'attempt returns reached for a settle with no value; work sets nothing aside' },
  { name: 'a dispatch whose maker\'s settle was withheld from review', result: { action: 'dispatch', code: null, outcome: 'withheld' }, aside: false, v0: 'a rejected settle returns reached; work sets nothing aside' },
  { name: 'a dispatch whose maker\'s settle set the card aside', result: { action: 'dispatch', code: null, outcome: 'set-aside' }, aside: true, v0: 'attempt remembers a set-aside settle' },
  { name: 'a dispatch whose maker\'s escalation was written', result: { action: 'dispatch', code: null, outcome: 'moved' }, aside: true, v0: 'attempt remembers the escalation before it is written' },
  { name: 'a dispatch whose maker\'s escalation was routed to a role that settled without moving the card', result: { action: 'dispatch', code: null, outcome: 'kept' }, aside: true, v0: 'attempt remembers the escalation before routing it' },
  { name: 'a dispatch whose maker\'s escalation was routed to a role whose settle moved the card', result: { action: 'dispatch', code: null, outcome: 'moved' }, aside: true, v0: 'attempt remembers the escalation before routing it' },
  { name: 'a continue whose maker\'s settle answered no facts', result: { action: 'continue', code: null, outcome: 'left' }, aside: true, v0: 'work sets aside a continue whose settle answered no facts' },
  { name: 'a panel\'s decision to continue the work', result: { action: 'continue', code: null }, aside: false, v0: 'judges remembers only an escalation, stop, set-aside or withheld decision; the claim was a judge claim, not a continue' },
  { name: 'a panel\'s decision to merge', result: { action: 'merge', code: null }, aside: false, v0: 'judges remembers only an escalation, stop, set-aside or withheld decision' },
  { name: 'a panel that ended with every judge it dispatched settled', result: { action: 'ignore', code: 'panel-ended' }, aside: false, v0: 'judges remembers only an escalation, stop, set-aside or withheld decision, so the pull after it merges or continues the work' },
  { name: 'a panel that ended with a judge withheld', result: { action: 'ignore', code: 'panel-ended', withheld: ['reviewer'] }, aside: true, v0: 'remember sets aside an answer naming a withheld judge' },
  { name: 'a panel\'s escalation, written', result: { action: 'escalate', code: null, outcome: 'moved' }, aside: true, v0: 'judges remembers the escalation' },
  { name: 'a hold, its notice made', result: { action: 'hold', code: null, outcome: 'placed' }, aside: false, v0: 'work remembers no held card' },
  { name: 'a move, made', result: { action: 'move', code: null, to: 'done', outcome: 'moved' }, aside: false, v0: 'work sets aside a move only where it failed' },
  { name: 'a return, not acted on', result: { action: 'return', code: null, pull: 7 }, aside: false, v0: 'work sets aside a return only where it failed' },
  { name: 'a refusal, not acted on', result: { action: 'refuse', code: null }, aside: true, v0: 'work sets aside a refusal' },
  { name: 'an ignore, not acted on', result: { action: 'ignore', code: null }, aside: true, v0: 'work sets aside an ignore' },
  { name: 'a stop, not acted on', result: { action: 'stop', code: null }, aside: true, v0: 'work sets aside a stopped card' },
  { name: 'a removal followed by an ignore', result: { action: 'remove', code: null, following: 'ignore' }, aside: true, v0: 'work sets aside a removal\'s following ignore' },
  // Card #2083's set-aside cells: the result the round-4 reviewer observed on PR #2061, after the
  // claim L2 selected at the pull, `continue` for card 6 in Review under a ruling that its pull
  // request needs revision, or `dispatch` for it in Ready.
  { name: 'the maker\'s dispatch after a continuation, the maker exiting non-zero without escalating', result: { action: 'dispatch', code: 'work-owed', outcome: 'left' }, continuing: true, aside: true, v0: 'work keeps the continue it claimed, and sets it aside where its settle answered no facts' },
  { name: 'a fresh maker\'s dispatch, the maker exiting non-zero without escalating', result: { action: 'dispatch', code: 'work-owed', outcome: 'left' }, aside: false, v0: 'attempt returns reached for a settle with no value; work sets nothing aside' },
];

/** Card 6 in Review, its pull request 61 at its head ruled by the reviewer as needing revision, so L2 answers `continue` for it. */
const continuing = () => ({
  cards: [cardIn(6, COLUMNS.review)],
  given: { kinds: { change: { ...KINDS.change, judges: ['reviewer'] } }, forge: { pullRequests: [{ number: 61, head: 'rigger-6', sha: '6'.repeat(40), mergeable: 'mergeable', mergeBase: 'b'.repeat(40), diff: 'diff --git a/help b/help\n', comments: [markerComment({ card: 6, pull: 61, head: '6'.repeat(40), body: PASSING, verdict: 'needs revision', items: ['unmet'], toSound: 'print it' })] }] } },
});

for (const row of DISPATCHING) {
  test(`after a dispatching claim's run returns ${row.name}, the engine ${row.aside ? 'sets the card aside' : 'does not set the card aside, so the pull its freed slot fires claims it again'}, as v0's inline path does`, async (t) => {
    // The card's later runs return an ignore, which v0 sets aside, so the run goes idle.
    const double = claimsDouble({ answer: ({ claim }) => (claim === 1 ? row.result : { action: 'ignore', code: null }) });
    const { cards, given } = row.continuing ? continuing() : {};
    const { built, handed, busy, stop } = heldRun(t, double, cards, given);
    await busy(1);
    if (row.continuing) assert.equal(built.decisions.find(({ card }) => card === 6)?.action.action, 'continue', 'the premise: L2 selected the continuation at the pull');
    assert.deepEqual(double.started, row.aside ? [{ card: 6 }] : [{ card: 6 }, { card: 6 }], `v0: ${row.v0}`);
    // The hand-over holds every claim's outcome, in the order their runs settled.
    const reached = handed[0].settled.value.map((each) => JSON.stringify(each)).sort();
    const expected = [{ card: 6, ...row.result }, ...(row.aside ? [] : [{ card: 6, action: 'ignore', code: null }])];
    assert.deepEqual(reached, expected.map((each) => JSON.stringify(each)).sort(), 'the first claim\'s outcome is its run\'s result');
    await stop();
  });
}

/** The kind every merge card here is, judged by the reviewer alone, so a sound reviewer marker at Review answers `merge`, as `test/lane.test.mjs` sets it up. */
const REVIEWED = { change: { ...KINDS.change, judges: ['reviewer'] } };

/** Card 8's pull request, mergeable at its head and holding a sound reviewer marker there. */
const MERGEABLE = { number: 81, head: 'rigger-8', sha: '8'.repeat(40), mergeable: 'mergeable', comments: [markerComment({ card: 8, pull: 81, head: '8'.repeat(40), body: PASSING })] };

/** The merge results `merging` returns: a merge L2's call answered, settled, and one that made no call, unsettled. */
const MERGING = [
  { name: 'a merge made and settled', result: { outcome: 'merged', to: 'done' } },
  { name: 'a merge not made', result: { outcome: 'not merged' } },
];

for (const row of MERGING) {
  test(`after a merge claim's run returns ${row.name}, the engine sets the card aside and fires no pull for a freed slot, as v0's merged does`, async () => {
    const double = claimsDouble({ answer: () => row.result });
    const built = controlledWorld({ cards: [cardIn(8, COLUMNS.review)], kinds: REVIEWED, forge: { pullRequests: [MERGEABLE] }, claims: double });
    const reached = await built.loop.run();
    assert.deepEqual(double.started, [{ card: 8, pull: 81, head: '8'.repeat(40) }], 'one merge claim, handed its target, and none again');
    assert.deepEqual(reached, [{ card: 8, ...row.result }]);
    const triggers = built.l3Events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull');
    assert.equal(triggers.length, 1, 'v0\'s merged frees no slot, so only the run\'s first pull fires');
    assert.equal(built.l3Events().some(({ event }) => event === 'slot.release'), false, 'a merge claim holds no slot');
  });
}

// proves R-SCHED-2
test('a run of card-<n> open at the pull is a claim: the engine starts none for it, counts it against N, and claims the next card only once it returns', async () => {
  const double = claimsDouble();
  const held = double.open(1);
  const built = controlledWorld({ cards: [1, 2], concurrency: 1, claims: double });
  const running = built.loop.run();
  // Every claim a pull takes is carried in one step, so once card 1's run is awaited, any start the pull made has been made.
  await waitFor(() => double.awaited.includes(1));
  assert.deepEqual(double.started, [], 'no run started while card 1\'s is open and N is 1');
  assert.deepEqual(double.refused, [], 'and no start was tried for card 1');
  held.close({ action: 'ignore', code: null });
  const reached = await running;
  assert.deepEqual(double.started, [{ card: 2 }], 'card 2 claimed once card 1\'s run returned, and card 1 not started again');
  assert.deepEqual(reached.map(({ card }) => card).sort(), [1, 2], 'card 1\'s outcome is its open run\'s result');
});

test('a claim whose card-<n> start the binding rejects fires no pull for its freed slot, so the card is claimed once per trigger, as v0\'s work does for a start not made', async () => {
  const double = claimsDouble();
  let tried = 0;
  // Past its third try the binding starts the run, an ignore, so a run that keeps pulling still ends.
  const rejecting = { ...double, start: async (card, target) => {
    tried += 1;
    if (tried > 3) return double.start(card, target);
    throw new Error('scripted start of card-6 refused');
  } };
  const built = controlledWorld({ cards: [6], claims: rejecting });
  // v0: `work` fires `freed` only once its start was made, by the owner's ruling on #228.
  await built.loop.run().catch(() => {});
  assert.equal(tried, 1, 'one start tried by the run\'s one trigger, and none by a freed slot');
  await built.loop.pull().catch(() => {});
  assert.equal(tried, 2, 'the next trigger claims the card once more');
});

test('a claim whose card-<n> run closes failed is set aside, so the pull its freed slot fires does not claim it again', async () => {
  const double = claimsDouble({ answer: ({ claim }) => {
    if (claim === 1) throw new Error('scripted failure of card-6\'s run');
    return { action: 'ignore', code: null };
  } });
  const built = controlledWorld({ cards: [6], claims: double });
  await built.loop.run().catch(() => {});
  assert.deepEqual(double.started, [{ card: 6 }], 'one run of card 6, and the freed slot\'s pull did not start another');
});

/** Two kinds, so a card relabelled from one to the other is owed another maker action, L2's answer naming the other kind. */
const TWO_KINDS = { ...KINDS, docs: { select: { labels: ['type:docs'] }, maker: 'engineer', judges: ['owner'] } };

// The no-clock run's memory of the maker actions it started ("Failure model"): v0's `attempt`
// remembers the action its maker ran, and `eligible` leaves the same action out of later pulls.
/** Card 8's pull request at its head with no marker on it, so its reviewer is owed. */
const OWED = { ...MERGEABLE, comments: [], mergeBase: 'b'.repeat(40), diff: 'diff --git a/help b/help\n' };

/** A no-clock run's memory, as one is handed to `loop()` and to both activity factories, empty. */
const noClockMemory = () => ({ actions: new Set(), deferred: new Set(), barred: new Set() });

/** The digest of the acceptance `PASSING` holds: SHA-256 of its one item and a line feed, as a marker states it. */
const ACCEPTANCE = createHash('sha256').update('The verb prints its help.\n').digest('hex');

/** `PASSING` with its one item reworded, as a person's edit of the card's acceptance leaves it. */
const REVISED = '## Acceptance\n\n- The verb prints its help, and its version.\n';

/**
 * Card 8's judge `role` as the card workflow's `dispatchRole` records it at its start, in the form
 * `judgeIdentity` in `src/workflow/judges.mjs` keys on: derived by hand from `rigger.config.mjs`'s
 * roles, each on `claude` at tier `high`, pull request 81 at `OWED`'s head, the acceptance `PASSING`
 * holds, and `comment`, the id of its governing marker, where it has one.
 */
const startedJudge = ({ role, comment }) => `8:${judgeIdentity({ role, provider: 'claude', tier: 'high', facts: { pull: 81, head: OWED.sha, revision: ACCEPTANCE }, comment })}`;

/** Records card 8's reviewer into `memory` as the card workflow's `dispatchRole` does once it starts, and answers `ended`. */
const started = (memory, ended) => {
  memory.actions.add(startedJudge({ role: 'reviewer' }));
  return ended;
};

/** The architect's marker on pull request 81, comment `id` made at `createdAt`, edited since, so the architect is owed and the marker governs it. */
const editedArchitect = (id, createdAt) => ({ ...markerComment({ card: 8, pull: 81, head: OWED.sha, body: PASSING, role: 'architect', createdAt }), id, lastEditedAt: '2026-10-01T13:00:00Z' });

/** The kind of card 8 whose panel is the reviewer and the architect. */
const PAIRED = { change: { ...KINDS.change, judges: ['reviewer', 'architect'] } };

/**
 * Card #2083's cells for a maker claim's run, card 8's claim from Ready: L2's next answer at the pull
 * its freed slot fires, as `after` leaves the forge or the card once the double has recorded the
 * judges `judges` names, the reviewer where it names none, and the `card-<n>` starts it requires.
 * `after` answers the card's acceptance where it edits it.
 */
const MAKER_TO_PANEL = [
  { name: 'the same reviewer identity the panel started', starts: 1 },
  { name: 'the reviewer at another head, after a push during the panel', after: (built) => { built.repository.update(81, { sha: '9'.repeat(40) }); }, starts: 2 },
  { name: 'the reviewer at the same role and head, with the acceptance digest changed', after: () => REVISED, starts: 2 },
  {
    name: 'the same reviewer identity beside a second judge whose governing comment changed', kinds: PAIRED,
    comments: [editedArchitect('IC_architect_1', '2026-10-01T11:00:00Z')],
    judges: [{ role: 'reviewer' }, { role: 'architect', comment: 'IC_architect_1' }],
    after: (built) => { built.repository.update(81, { comments: [editedArchitect('IC_architect_1', '2026-10-01T11:00:00Z'), editedArchitect('IC_architect_2', '2026-10-01T12:00:00Z')] }); },
    starts: 2,
  },
  { name: 'the merge, after a sound panel', after: (built) => { built.repository.update(81, { comments: [markerComment({ card: 8, pull: 81, head: OWED.sha, body: PASSING })] }); }, starts: 2 },
  { name: 'the maker\'s continuation, after a panel ruling the pull request needs revision', after: (built) => { built.repository.update(81, { comments: [markerComment({ card: 8, pull: 81, head: OWED.sha, body: PASSING, verdict: 'needs revision', items: ['unmet'], toSound: 'print it' })] }); }, starts: 2 },
];

// The no-clock run's memory of the judges it started ("Failure model"): v0's `judgeWork` remembers
// each judge it dispatched, and `eligible` leaves the same judge out of later pulls.
test('a no-clock run leaves out of later pulls the judges a card-<n> run started, and claims the card again for judges newly owed', async () => {
  const ended = { action: 'ignore', code: 'panel-ended' };
  // The reviewer ended with no verdict, so L2 owes the same reviewer at the pull its freed slot fires.
  const memory = noClockMemory();
  const same = claimsDouble({ answer: ({ claim }) => (claim === 1 ? started(memory, ended) : { action: 'ignore', code: null }) });
  const unchanged = controlledWorld({ cards: [cardIn(8, COLUMNS.review)], kinds: REVIEWED, forge: { pullRequests: [OWED] }, claims: same, memory });
  await unchanged.loop.run();
  assert.deepEqual(same.started, [{ card: 8 }], 'v0: eligible leaves out the judge the run started');
  let pushed;
  const pushedMemory = noClockMemory();
  // A push while the panel ran moves the head, so L2 owes the reviewer at another head.
  const other = claimsDouble({ answer: ({ claim }) => {
    if (claim > 1) return { action: 'ignore', code: null };
    started(pushedMemory);
    pushed.repository.update(81, { sha: '9'.repeat(40) });
    return ended;
  } });
  pushed = controlledWorld({ cards: [cardIn(8, COLUMNS.review)], kinds: REVIEWED, forge: { pullRequests: [OWED] }, claims: other, memory: pushedMemory });
  await pushed.loop.run();
  assert.deepEqual(other.started, [{ card: 8 }, { card: 8 }], 'a judge owed at another head goes ahead');
  // A maker claim's run settles its maker into Review and runs the panel under the same claim
  // (`dispatching` in `src/scheduling/workflows.mjs`), its judges recorded as each starts.
  for (const row of MAKER_TO_PANEL) {
    const held = noClockMemory();
    let body;
    let built;
    const fake = boardOf([8]);
    const double = claimsDouble({ answer: async ({ claim }) => {
      if (claim > 1) return { action: 'ignore', code: null };
      const [item] = await fake.operations.readItems();
      await fake.operations.moveItem(item.id, COLUMNS.coding);
      built.repository.open({ ...OWED, comments: row.comments ?? [] });
      await fake.operations.moveItem(item.id, COLUMNS.review);
      for (const judge of row.judges ?? [{ role: 'reviewer' }]) held.actions.add(startedJudge(judge));
      body = row.after?.(built);
      return { ...ended, to: 'review' };
    } });
    // A person's edit of the card's acceptance reaches the board's reads from then on.
    const board = handleOn(fake, { onRead: (items) => { for (const item of items) if (item.number === 8 && body !== undefined) item.body = body; } });
    built = controlledWorld({ cards: [8], fake, board, kinds: row.kinds ?? REVIEWED, claims: double, memory: held });
    await built.loop.run();
    assert.equal(double.started.filter(({ card }) => card === 8).length, row.starts, `${row.name}: ${JSON.stringify(double.started)}`);
  }
});

// The round-1 judges' finding on PR #2097: a card-<n> run whose `decide` found every judge L2 owed
// already started answers `ignore` coded `judges-owed`, filtering its panel to none. That is no
// set-aside ("Failure model", "Cards this run set aside"): the next pull asks L2 again, so a judge
// owed at a head pushed meanwhile is claimed.
test('a no-clock card-<n> run whose panel every judge was remembered from is not set aside, so the next pull claims the judge owed at a head pushed since', async () => {
  const memory = noClockMemory();
  let built;
  const double = claimsDouble({ answer: ({ claim }) => {
    if (claim === 1) {
      // The panel started the reviewer at the head L2 read, and a push moved it on while it ran.
      started(memory);
      built.repository.update(81, { sha: 'c'.repeat(40) });
      return { action: 'ignore', code: 'panel-ended' };
    }
    if (claim === 2) {
      // The push was undone before `decide` read, so the reviewer it owed was the one already
      // started, and a later push came before the run returned.
      built.repository.update(81, { sha: 'e'.repeat(40) });
      return { action: 'ignore', code: 'judges-owed' };
    }
    return { action: 'ignore', code: null };
  } });
  built = controlledWorld({ cards: [cardIn(8, COLUMNS.review)], kinds: REVIEWED, forge: { pullRequests: [OWED] }, claims: double, memory });
  await built.loop.run();
  assert.deepEqual(double.started, [{ card: 8 }, { card: 8 }, { card: 8 }], 'the reviewer owed at the head pushed since is claimed');
});

test('a no-clock run leaves out of later pulls the maker action a card-<n> run started, and claims the card again for another maker action', async () => {
  // Card 6 stays in Ready, so L2 answers the same dispatch at the pull its freed slot fires.
  const same = claimsDouble({ answer: ({ claim }) => (claim === 1 ? { action: 'dispatch', code: 'work-owed', outcome: 'left' } : { action: 'ignore', code: null }) });
  const unchanged = controlledWorld({ cards: [6], claims: same });
  await unchanged.loop.run();
  assert.deepEqual(same.started, [{ card: 6 }], 'v0: eligible leaves out the maker action the run started');
  let relabelled;
  // The card is relabelled while its run works, so L2 answers another maker's dispatch next.
  const other = claimsDouble({ answer: ({ claim }) => {
    if (claim > 1) return { action: 'ignore', code: null };
    relabelled.fake.setIssueLabels(config.repo, 6, ['type:docs']);
    return { action: 'dispatch', code: 'work-owed', outcome: 'left' };
  } });
  relabelled = controlledWorld({ cards: [6], kinds: TWO_KINDS, claims: other });
  await relabelled.loop.run();
  assert.deepEqual(other.started, [{ card: 6 }, { card: 6 }], 'a different maker action goes ahead');
});

// E17 over the claims dependency (`R-LOOP-19`, "An answer ends a skip"): a maker whose settle found
// its work absent or unreadable bars the card's makers for the rest of the invocation, through the
// owner's answer, which forgets the card's actions as `endSkips` does. Work the forge holds bars nothing.
// proves R-LOOP-19
test('a no-clock run whose card-<n> run settled a maker with no work on the forge gives the card no second maker once the owner answers, and one whose work the forge holds gets one, whether the run claimed it or took up a claim open at its start', async (t) => {
  for (const [work, settled, again] of [
    ['absent', { status: 'fulfilled', value: { action: 'escalate', category: 'ambiguous', makerWork: 'absent' } }, 0],
    ['unreadable', { status: 'rejected', reason: Object.assign(new Error('the forge did not answer'), { makerWork: 'unreadable' }) }, 0],
    ['present', { status: 'fulfilled', value: { action: 'escalate', category: 'ambiguous', makerWork: 'present' } }, 1],
  ]) {
    for (const adopt of [false, true]) {
      await t.test(`${work}${adopt ? ', its claim open at the start' : ''}`, async () => {
        const memory = noClockMemory();
        const ended = () => {
          if (settled.status === 'rejected') throw Object.assign(new Error('card-6\'s maker settle failed'), { reached: { settled } });
          return { action: 'dispatch', code: 'work-owed', outcome: 'escalate', reached: { settled } };
        };
        const double = claimsDouble({ answer: ({ claim }) => (claim > 1 || adopt ? { action: 'ignore', code: null } : ended()) });
        // A claim open at the start is taken up, and its run ends as a claimed one's does.
        const open = adopt ? double.open(6) : undefined;
        const first = controlledWorld({ cards: [6], claims: double, memory }).loop.run().catch(() => {});
        if (adopt) {
          await waitFor(() => double.awaited.includes(6));
          try { open.close(ended()); } catch (failure) { open.fail(failure); }
        }
        await first;
        const before = double.started.length;
        if (again === 0) assert.equal(before, Number(!adopt), `the maker's run alone: ${JSON.stringify(double.started)}`);
        // The owner's answer: L3 forgets every action it remembers the run having begun for the card.
        memory.actions.clear();
        await controlledWorld({ cards: [6], claims: double, memory }).loop.run().catch(() => {});
        assert.equal(double.started.length - before, again, `after the answer: ${JSON.stringify(double.started)}`);
      });
    }
  }
});

// E2 and E17 over the claims dependency for a claim open at the run's start (`R-SCHED-65`, `R-LOOP-19`):
// the ordinal L2 read as the run took the claim up is the one it knows, so an answer given before the
// run reads the card again ends the skip, as one given after does. A maker with no work stays barred.
// proves R-SCHED-65, R-SCHED-69, R-LOOP-19
test('a no-clock run that took up card-<n>\'s claim open at its start, whose maker escalated, acts on the owner\'s answer at the first pull with a slot free, whether the answer came before or after the run first read the card again, and gives a maker that exited non-zero with no work no second', async (t) => {
  for (const exit of [1, 0]) for (const early of [false, true]) await t.test(`exit ${exit}, answered ${early ? 'before' : 'after'} the first read again`, async () => {
    const label = 'rigger:escalated';
    // The owner's answer: the escalation label removed by hand.
    const answer = () => {
      world.repository.removeLabelByHand(6, label);
      world.fake.setIssueLabels(config.repo, 6, ['type:change']);
    };
    const double = claimsDouble({ answer: ({ card }) => {
      if (card === 7 && !early) answer();
      return { action: 'ignore', code: null };
    } });
    const open = double.open(6);
    const world = controlledWorld({ cards: [6, 7], concurrency: 1, claims: double, eventRecord: (record) => record });
    const running = world.loop.run();
    await waitFor(() => double.awaited.includes(6));
    // Card-6's run: its maker escalates, and L2 settles and escalates it as the Service's activities do.
    const dispatch = 'd-12345678-1111-2222-3333-444444444444';
    const item = (await world.fake.operations.readItems()).find((entry) => entry.number === 6);
    await world.fake.operations.moveItem(item.id, COLUMNS.coding);
    await world.repository.postIssueComment(6, ['```rigger-escalation', 'category: ambiguous', 'item: 1', 'reason: Which blue?', `dispatch: ${dispatch}`, '```', ''].join('\n'));
    const card = { ...item, column: COLUMNS.coding };
    const outcome = { status: 'fulfilled', value: { exit } };
    const value = await world.l2.settled(card, outcome, { dispatch, noClock: true });
    assert.equal(value.raiser, 'maker', 'the premise: the maker escalated');
    if (exit !== 0) assert.equal(value.makerWork, 'absent', 'the premise: L2 found no work on the forge');
    await world.l2.escalated(card, value);
    if (early) answer();
    open.close({ action: 'dispatch', code: 'work-owed', outcome: 'moved', to: 'owner', reached: { outcome, settled: { status: 'fulfilled', value } } });
    await running;
    assert.equal(double.started.some((entry) => entry.card === 6), exit === 0, JSON.stringify(double.started));
  });
});

/**
 * Results whose run leaves the card set aside, each naming `to`, the column the run left it in, as
 * `card` in `src/scheduling/workflows.mjs` names it: the claim's column, or a later settle's or
 * escalation's. v0's `work` takes the same columns as compared columns, its claim's from `start`, a
 * settle's from `l2.settled` and an escalation's from `l2.escalated`, so each card stays skipped
 * while it stays there. A run that closed failed is set aside at its first failure, and its failure
 * names as `to` the last column the run moved the card to, as v0 places a thrown change's `column`.
 */
const RUN_PLACED = [
  { name: 'a maker whose settle set the card aside, left in Coding', result: { action: 'dispatch', code: null, outcome: 'set-aside', to: 'coding' } },
  { name: 'a stop, left in Coding', result: { action: 'stop', code: null, to: 'coding' } },
  { name: 'a maker whose escalation was routed to a role that settled without moving the card, left in Coding', result: { action: 'dispatch', code: null, outcome: 'kept', to: 'coding' } },
  { name: 'a maker whose escalation was routed to a role whose settle moved the card to Review', result: { action: 'dispatch', code: null, outcome: 'moved', to: 'review' } },
  { name: 'a panel\'s stop after the maker\'s settle returned the card to Review, left in Review', result: { action: 'stop', code: null, to: 'review' } },
  { name: 'a maker whose escalation was written, moved to Owner', result: { action: 'dispatch', code: null, outcome: 'moved', to: 'owner' } },
  { name: 'a run that closed failed after its claim moved the card to Coding', failed: Object.assign(new Error('scripted failure of card-6\'s run after its claim'), { to: 'coding' }), result: { to: 'coding' } },
  { name: 'a run that closed failed when the board refused its claim\'s move, left in Ready', refused: true, failed: new Error('scripted failure of card-6\'s run at its claim'), result: { to: 'ready' }, later: 'coding' },
];

// R-SCHED-63 over the claims dependency: the column the card's run left it in is its compared
// column, so polls finding it there keep the skip, and a poll finding it in Ready ends it.
// proves R-SCHED-63
test('a card a card-<n> run set aside keeps the column the run left it in as its compared column, so clock-held polls keep it skipped until it is moved', async (t) => {
  for (const row of RUN_PLACED) {
    let run;
    // The run moves the card as the card workflow's activities move it: its claim to Coding, then on.
    const double = claimsDouble({ answer: async ({ claim }) => {
      if (claim > 1) return { action: 'ignore', code: null };
      if (!row.refused) await run.move(6, COLUMNS.coding);
      if (!row.refused && row.result.to !== 'coding') await run.move(6, COLUMNS[row.result.to]);
      if (row.failed !== undefined) throw row.failed;
      return row.result;
    } });
    run = heldRun(t, double);
    await run.busy(1);
    for (let each = 0; each < 3; each += 1) await run.poll();
    assert.deepEqual(double.started, [{ card: 6 }], `${row.name}: polls finding the card in the column its run left it in keep the skip`);
    await run.move(6, COLUMNS[row.later ?? 'ready']);
    await run.poll();
    await run.busy(2);
    assert.deepEqual(double.started, [{ card: 6 }, { card: 6 }], `${row.name}: a poll finding the card moved on ends the skip and claims it`);
    await run.stop();
  }
});

// The architect's ruling on #2083: only a no-clock run is handed a memory, so a clock-held run never
// filters a judge panel in `decide` by a memory its own runs never keep.
test('`loop()` handed a memory with a clock trigger declared refuses it, naming the memory', () => {
  assert.throws(() => controlledWorld({ cards: [6], clock: manualClock(), poll: POLL, memory: noClockMemory() }), /memory/);
});

/**
 * What a `card-<n>` run returns for a claim L2 stopped once its attempts were spent, the claim's
 * move left the card in Coding: `decide`'s stored stop, which names `lineStop`, L1's code, where the
 * last attempt's workspace was rejected for its line of work moved or deleted, and the column. Each
 * is the value `test/card-workflow-host.test.mjs`'s line-stop cases observe a run on the dev server
 * return for the same claim.
 */
const stopped = (code) => ({ action: 'stop', code: 'attempts-spent', ...(code === undefined ? {} : { lineStop: code }), to: 'coding' });

/**
 * The line-stop cells of card #2083: for each, the run it is (`clock`, held by a clock trigger, or
 * none), what each claim returns in turn, every later claim answering `ignore`, and the `card-<n>`
 * starts it requires. A row naming `code` runs once for each of `LINE_MOVED` and `LINE_DELETED`.
 * `moved`, in a clock-held row, is the claim after which a person moves the card back to Ready.
 */
const LINE_STOPS = [
  { name: 'S1 and S2: the card\'s first and second line stop since the invocation began', code: true, claims: (code) => [stopped(code), stopped(code)], starts: 2 },
  { name: 'S3: the count starting again when the card\'s skip ends', code: true, clock: true, moved: 2, claims: (code) => [stopped(code), stopped(code), stopped(code), stopped(code)], starts: 4 },
  { name: 'S4: a stop for a branch refused', claims: () => [stopped()], starts: 1 },
  { name: 'S5: a stop after two attempts failing in different environment ways', claims: () => [stopped()], starts: 1 },
  { name: 'S6: a line stop on a claim\'s second attempt after an environment failure on its first', code: true, claims: (code) => [stopped(code), stopped(code)], starts: 2 },
];

// R-FAIL-8's row "the line of work moved, or deleted, since L2 read it": the next pull reads the
// forge again, and "Failure model" remembers only a second such stop, counting from the
// invocation's start and again when the card's skip ends, as v0's `work` counts them
// (`test/set-aside-memory.test.mjs`, rows S8a to S8c). Any other stop sets the card aside.
// proves R-FAIL-8
test('a card-<n> run\'s first stop for its line of work moved or deleted is claimed again, its second sets the card aside, the count starts again when the skip ends, and any other stop sets it aside at once', async (t) => {
  for (const row of LINE_STOPS) {
    for (const code of row.code ? [LINE_MOVED, LINE_DELETED] : [undefined]) {
      const results = row.claims(code);
      let run;
      const double = claimsDouble({ answer: async ({ claim }) => {
        if (claim > results.length) return { action: 'ignore', code: null };
        // The claim's move leaves the card in Coding, as the result names it.
        if (row.clock) await run.move(6, COLUMNS.coding);
        return results[claim - 1];
      } });
      if (row.clock) {
        run = heldRun(t, double);
        await run.busy(1);
        assert.equal(double.started.length, row.moved, `${row.name}, ${code}: the premise, the card set aside after claim ${row.moved}`);
        await run.move(6, COLUMNS.ready);
        await run.poll();
        await run.busy(2);
        await run.stop();
      } else {
        await controlledWorld({ cards: [6], claims: double }).loop.run();
      }
      assert.equal(double.started.length, row.starts, `${row.name}${code === undefined ? '' : `, ${code}`}: ${JSON.stringify(double.started)}`);
    }
  }
});

// The counterexample is a card the workflow's role handled, set aside for a label that is not coming.
// proves R-ESCALATE-37
test('a card-<n> run whose role handled a loop-raised ambiguity is claimed again by a clock-held run, and set aside by a run with no clock trigger', async (t) => {
  const handled = (retake) => ({ action: 'dispatch', code: null, outcome: 'moved', to: 'coding', ...(retake ? { retake } : {}) });
  for (const [name, clock, retake, starts] of [['held, taken again', true, true, 2], ['held, not to be taken again', true, false, 1], ['no clock trigger', false, true, 1]]) {
    await t.test(name, async (t) => {
      let run;
      const double = claimsDouble({ answer: async ({ claim }) => {
        if (claim > 1) return { action: 'ignore', code: null };
        if (clock) await run.move(6, COLUMNS.coding);
        return handled(retake);
      } });
      if (clock) {
        run = heldRun(t, double);
        await run.busy(1);
        await run.stop();
      } else {
        await controlledWorld({ cards: [6], claims: double }).loop.run();
      }
      assert.equal(double.started.length, starts, JSON.stringify(double.started));
    });
  }
});

/**
 * What a drain's look for closed cards' directories finds of `card-<n>` runs no claim of this engine
 * holds (`ARCHITECTURE.md`, "The card workflow", the restart). `arrange` readies the world before
 * the run; `removed` is the cards L1 is asked to remove, of cards 1 and 2, both issues closed, and `fails` what the run
 * reports where a read failed.
 */
const AT_A_DRAIN = [
  { name: 'no run is open', arrange: () => {}, removed: [1, 2] },
  { name: 'card 1\'s run is open and card 1 is off the board', arrange: ({ double }) => { double.open(1); }, removed: [] },
  { name: 'card 1\'s run is open and a closed admission kept the pull from taking it up', board: [1], arrange: ({ double, built }) => { double.open(1); seed(built.directory, 'owner-a1.json', closerText({ reason: 'owner paused claims' })); }, removed: [] },
  { name: 'whether card 1\'s run is open cannot be read', arrange: ({ double }) => { double.describe = async () => { throw new Error('the Service did not answer'); }; }, removed: [], fails: /the Service did not answer/ },
];

// proves R-WORK-85
test('a drain removes no closed card\'s directories while a card-<n> run no claim holds is open', async (t) => {
  for (const row of AT_A_DRAIN) {
    await t.test(`where ${row.name}, L1 is asked to remove ${row.removed.length > 0 ? 'both closed cards\' directories' : 'nothing'}`, async () => {
      const double = claimsDouble();
      const removed = [];
      const fake = boardOf(row.board ?? []);
      const built = controlledWorld({
        fake, claims: double,
        board: { ...handleOn(fake), readIssueState: async () => ({ state: 'closed' }) },
        closedCards: { list: () => [1, 2], remove: async (card) => { removed.push(card); return { left: [] }; } },
      });
      row.arrange({ double, built });
      const failure = await built.loop.run().then(() => undefined, (thrown) => thrown);
      assert.equal(built.l3Events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'drain').length, 1, 'the premise: the run drained');
      assert.deepEqual(double.awaited, [], 'the premise: no claim took card 1\'s run up');
      assert.deepEqual(removed, row.removed);
      if (row.fails === undefined) assert.equal(failure, undefined);
      else assert.match((failure?.errors ?? []).flatMap((each) => each.errors ?? each).map(({ message }) => message).join('\n'), row.fails, 'the read that failed is reported');
    });
  }
});

// proves R-SCHED-2
test('a run started with concurrency 1 and two card-<n> runs open takes up the first in pull order, terminates the other, and claims that card again once a slot frees', async () => {
  const double = claimsDouble();
  const first = double.open(1);
  double.open(2);
  const built = controlledWorld({ cards: [1, 2], concurrency: 1, claims: double });
  const running = built.loop.run();
  await waitFor(() => double.awaited.includes(1));
  assert.deepEqual(double.ended, [2], 'the claim beyond N is terminated, and the one in pull order is kept');
  assert.deepEqual(double.awaited, [1], 'only card 1\'s run is taken up');
  assert.deepEqual(double.started, [], 'nothing started while card 1\'s claim holds the one slot');
  first.close({ action: 'ignore', code: null });
  await running;
  assert.deepEqual(double.started, [{ card: 2 }], 'card 2, which the board still owes work, is claimed under a new claim once the slot frees');
});

// proves R-SCHED-2, R-SCHED-179
test('a first pull that admits a usage limit\'s trial card ends each open card-<n> run, then starts the first eligible card in pull order as the trial', async () => {
  // Card 1's run is open: alone on the board, and ahead of card 2 in pull order. Its run ended, card 1
  // is the first eligible card, so it is the trial's (`R-SCHED-176`; "Admission after a usage limit", step 2).
  // Where card 1 reaches Done as its run ends, a read made after the ending leaves it out ("The card workflow").
  for (const [cards, done, trial] of [[[1], false, [{ card: 1 }]], [[1, 2], false, [{ card: 1 }]], [[1, 2], true, [{ card: 2 }]]]) {
    const double = claimsDouble();
    double.open(1);
    const built = controlledWorld({ cards, concurrency: 1, clock: manualClock(CLOCK_START), claims: double });
    const { end } = double;
    double.end = async (card) => {
      await end(card);
      if (done) await built.fake.operations.moveItem((await built.fake.operations.readItems()).find(({ number }) => number === 1).id, COLUMNS.done);
    };
    seed(built.directory, 'hold-a.json', JSON.stringify({ reason: 'a usage limit', time: CLOCK_START - 3_600_000, run: 'r-earlier', limit: { provider: 'claude' } }));
    // The world's board makes no status issue, so the trial's notice fails; only that may fail.
    const failure = await built.loop.pull().then(() => undefined, (thrown) => thrown);
    for (const each of failure?.errors ?? [failure].filter(Boolean)) assert.match(each.message, /the notice for hold a failed/);
    assert.deepEqual(double.ended, [1], `[${cards}]: card 1's open run, which no worker may carry beside the trial card, is ended`);
    assert.deepEqual(double.awaited.filter((card) => card === 1).length, double.started.filter(({ card }) => card === 1).length, `[${cards}]: card 1's open run is not carried`);
    assert.deepEqual(double.started, trial, `[${cards}]${done ? ', card 1 in Done as its run ended' : ''}: the first eligible card in pull order is the trial's card`);
  }
});

test('a merge claim open at a start holds no slot, so it is taken up beside the dispatching claim N admits', async () => {
  const double = claimsDouble();
  const merging = double.open(8, { pull: 81, head: '8'.repeat(40) });
  const dispatching = double.open(1);
  const built = controlledWorld({ cards: [cardIn(8, COLUMNS.review), 1], concurrency: 1, kinds: REVIEWED, forge: { pullRequests: [MERGEABLE] }, claims: double });
  const running = built.loop.run();
  await waitFor(() => double.awaited.length === 2);
  assert.deepEqual(double.ended, [], 'no claim is terminated');
  merging.close({ outcome: 'merged', to: 'done' });
  dispatching.close({ action: 'ignore', code: null });
  await running;
});

test('`once` with two card-<n> runs open takes up the first in pull order alone, terminates the other, and claims nothing else', async () => {
  const double = claimsDouble();
  const first = double.open(1);
  double.open(2);
  const built = controlledWorld({ cards: [1, 2, 3], claims: double });
  const pulled = built.loop.pull(1);
  await waitFor(() => double.awaited.includes(1));
  first.close({ action: 'ignore', code: null });
  const reached = await pulled;
  assert.deepEqual(double.ended, [2], 'the second open claim is terminated');
  assert.deepEqual(double.started, [], 'neither card 2 nor card 3 is claimed by the one pull');
  assert.deepEqual(reached, [{ card: 1, action: 'ignore', code: null }]);
});

// proves R-STATE-60, R-SCHED-63
test('in a run a clock trigger keeps up, a card whose claim\'s run the owner cancelled is claimed again at the next pull, and not set aside', async (t) => {
  const double = claimsDouble({ answer: ({ claim }) => {
    // The failure `cardClaims` names for a run the owner cancelled on the Service.
    if (claim === 1) throw Object.assign(new Error('card-6 was cancelled'), { ended: 'cancelled' });
    return { action: 'ignore', code: null };
  } });
  const { busy, stop } = heldRun(t, double);
  await busy(1);
  assert.deepEqual(double.started, [{ card: 6 }, { card: 6 }], 'the freed slot\'s pull claimed card 6 again');
  await stop();
  // A merge claim the owner cancelled or terminated, its card still mergeable, is left to the board's next decision too.
  for (const ended of ['cancelled', 'terminated']) {
    const merging = claimsDouble({ answer: ({ claim }) => {
      if (claim === 1) throw Object.assign(new Error(`card-8 was ${ended}`), { ended });
      return { outcome: 'not merged' };
    } });
    const held = heldRun(t, merging, [cardIn(8, COLUMNS.review)], { kinds: REVIEWED, forge: { pullRequests: [MERGEABLE] } });
    await held.busy(1);
    for (let poll = 0; poll < 3 && merging.started.length < 2; poll += 1) await held.poll();
    assert.deepEqual(merging.started.map(({ pull }) => pull), [81, 81], `a merge the owner ${ended} is claimed again at a later pull`);
    await held.stop();
  }
});

// proves R-CONFLICT-1
test('a merge claim through the claims dependency whose card needs its maker, in a run with no clock trigger, has its maker started while another card still runs', async (t) => {
  // A conflict the forge refused, the merge's settle moving the card to Coding, as `settleMerge`
  // answers it; and one the lane's re-read found, L2 answering `continue`, which the claim's report
  // carries as the merge's end, as `merge` and `mergingNext` hand it on.
  for (const conflict of ['refused', 'continue']) await t.test(conflict, async () => {
    let built;
    let release;
    const other = new Promise((resolve) => { release = () => resolve({ action: 'ignore', code: null }); });
    let merged = false;
    const double = claimsDouble({ answer: async ({ card, target }) => {
      if (card === 9) return other;
      if (target.pull === undefined) return { action: 'ignore', code: null };
      built.repository.update(81, { mergeable: 'conflicting' });
      merged = true;
      if (conflict === 'continue') return { outcome: 'not merged', reached: { action: 'merge', pull: 81, head: '8'.repeat(40), merge: { outcome: 'not merged', action: 'continue', reason: 'L2 answered continue' } } };
      const item = (await built.fake.operations.readItems()).find((each) => each.number === 8);
      await built.fake.operations.moveItem(item.id, COLUMNS.coding);
      return { outcome: 'refused', to: 'coding' };
    } });
    const clock = manualClock();
    // A run at two slots declaring a poll and no clock trigger, which polls while it holds a claim and a slot is free (#2008).
    built = reportWorld(clock, { triggers: {}, cards: [cardIn(8, COLUMNS.review), 9], concurrency: 2, kinds: REVIEWED, forge: { pullRequests: [MERGEABLE] }, claims: double });
    const running = built.loop.run();
    await waitFor(() => merged && double.awaited.includes(9));
    // Twenty polls on the run's clock bound the wait, so a maker never claimed fails the case at once.
    await waitFor(() => { clock.advance(clock.now() + 1000); return double.started.some(({ card, pull }) => card === 8 && pull === undefined); }, 20_000, () => clock.now());
    assert.deepEqual(double.started.filter(({ card }) => card === 8), [{ card: 8, pull: 81, head: '8'.repeat(40) }, { card: 8 }], 'the merge claim, then the claim for its maker');
    assert.equal(double.started.filter(({ card }) => card === 9).length, 1, 'card 9 was claimed once');
    release();
    await running;
  });
});

/**
 * A connection to a Temporal Service that accepts every call and never answers, as `Client` in
 * `@temporalio/client` calls it: its `workflowService` methods, under `withDeadline` and
 * `withMetadata`. Each method called is recorded in `calls`.
 */
function silentService() {
  const calls = [];
  const never = new Promise(() => {});
  return {
    calls,
    connection: {
      workflowService: new Proxy({}, { get: (_, name) => () => { calls.push(name); return never; } }),
      operatorService: {}, healthService: {}, plugins: [],
      withDeadline: (_, call) => call(), withMetadata: (_, call) => call(), withAbortSignal: (_, call) => call(),
    },
  };
}

test('a describe the Service accepts and never answers ends the pull\'s turn at DESCRIBE_TIMEOUT, claims no card, and the next pull takes its turn', async () => {
  const double = claimsDouble();
  const service = silentService();
  const armed = [];
  const claims = cardClaims(service.connection, { namespace: 'rigger-test', bundle: { code: 'workflows' }, after: (delay, done) => { armed.push({ delay, done, calls: service.calls.length }); return () => {}; } });
  const built = controlledWorld({ cards: [5], claims: { ...double, describe: claims.describe } });
  const first = built.loop.pull().then(() => undefined, (thrown) => thrown);
  await waitFor(() => armed.length === 1);
  assert.deepEqual(armed.map(({ delay }) => delay), [DESCRIBE_TIMEOUT], 'the describe\'s deadline is DESCRIBE_TIMEOUT');
  assert.equal(armed[0].calls, 0, 'the deadline is armed as the describe starts, before its call reaches the Service');
  await waitFor(() => service.calls.length === 1);
  armed[0].done();
  assert.match((await first)?.message ?? '', /did not describe card-5 within 5000 ms/);
  const second = built.loop.pull().then(() => undefined, (thrown) => thrown);
  await waitFor(() => armed.length === 2);
  assert.equal(service.calls.length, 2, 'the next pull took its turn and described card 5 again');
  armed[1].done();
  await second;
  assert.deepEqual(double.started, [], 'neither pull claimed a card');
});

// proves R-SCHED-132
test('a start, a terminate, or a failed run\'s history read that the Service never answers rejects marked unreached', async () => {
  // A gRPC call the Service never answered fails with status 14, UNAVAILABLE. A closed run's result
  // is the close event of its history, as `WorkflowHandle.result` in `@temporalio/client` reads it.
  const lost = () => Promise.reject(Object.assign(new Error('14 UNAVAILABLE: No connection established'), { code: 14, details: 'No connection established' }));
  const serving = (calls) => cardClaims({ ...silentService().connection, workflowService: new Proxy({}, { get: (_, name) => calls[name] ?? lost }) }, { namespace: 'rigger-test', bundle: { code: 'workflows' } });
  const unreached = (failure) => failure.unreached === true;
  await assert.rejects(serving({}).start(5), unreached, 'a start');
  await assert.rejects(serving({}).end(5, { run: 'r-1' }), unreached, 'a terminate');
  let reads = 0;
  const closedFailed = async (request) => (reads++ === 0 ? { history: { events: [{ workflowExecutionFailedEventAttributes: { failure: { message: 'an activity failed' } } }] } } : lost(request));
  await assert.rejects(serving({ getWorkflowExecutionHistory: closedFailed }).result(5), unreached, 'the read of a failed run\'s history');
});
