// ABOUTME: Tests the engine's claim boundary through `test/loop-world.mjs` with the claims double bound:
// a claim's outcome taken from its `card-<n>` run's result, and for each result the card workflow
// returns, the next step v0's inline path takes for the same outcome.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { claimsDouble } from './claims-double.mjs';
import { markerComment } from './fake-repository.mjs';
import { COLUMNS, KINDS, PASSING, cardIn, controlledWorld, waitFor } from './loop-world.mjs';
import { manualClock } from './loop-clock.mjs';

test('a claim through the claims double starts card-<n> and takes the engine\'s outcome from the run\'s result, dispatching nothing itself', async () => {
  const returned = { action: 'move', code: null, to: 'done', outcome: 'moved' };
  const double = claimsDouble({ answer: () => returned });
  const built = controlledWorld({ cards: [5], claims: double });
  const reached = await built.loop.pull();
  assert.deepEqual(double.started, [{ card: 5 }], 'one dispatching claim of card 5, with no merge target');
  assert.deepEqual(reached, [{ card: 5, action: 'move', code: null, to: 'done', outcome: 'moved' }]);
  assert.deepEqual(built.handed, [], 'the engine dispatched no maker of its own');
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
  { name: 'a dispatch whose maker\'s escalation was routed to a role', result: { action: 'dispatch', code: null, outcome: 'routed' }, aside: true, v0: 'attempt remembers the escalation before routing it' },
  { name: 'a continue whose maker\'s settle answered no facts', result: { action: 'continue', code: null, outcome: 'left' }, aside: true, v0: 'work sets aside a continue whose settle answered no facts' },
  { name: 'a panel\'s decision to continue the work', result: { action: 'continue', code: null }, aside: false, v0: 'judges remembers only an escalation, stop, set-aside or withheld decision; the claim was a judge claim, not a continue' },
  { name: 'a panel\'s decision to merge', result: { action: 'merge', code: null }, aside: false, v0: 'judges remembers only an escalation, stop, set-aside or withheld decision' },
  { name: 'a panel\'s escalation, written', result: { action: 'escalate', code: null, outcome: 'moved' }, aside: true, v0: 'judges remembers the escalation' },
  { name: 'a hold, its notice made', result: { action: 'hold', code: null, outcome: 'placed' }, aside: false, v0: 'work remembers no held card' },
  { name: 'a move, made', result: { action: 'move', code: null, to: 'done', outcome: 'moved' }, aside: false, v0: 'work sets aside a move only where it failed' },
  { name: 'a return, not acted on', result: { action: 'return', code: null, pull: 7 }, aside: false, v0: 'work sets aside a return only where it failed' },
  { name: 'a refusal, not acted on', result: { action: 'refuse', code: null }, aside: true, v0: 'work sets aside a refusal' },
  { name: 'an ignore, not acted on', result: { action: 'ignore', code: null }, aside: true, v0: 'work sets aside an ignore' },
  { name: 'a stop, not acted on', result: { action: 'stop', code: null }, aside: true, v0: 'work sets aside a stopped card' },
  { name: 'a removal followed by an ignore', result: { action: 'remove', code: null, following: 'ignore' }, aside: true, v0: 'work sets aside a removal\'s following ignore' },
];

for (const row of DISPATCHING) {
  test(`after a dispatching claim's run returns ${row.name}, the engine ${row.aside ? 'sets the card aside' : 'does not set the card aside, so the pull its freed slot fires claims it again'}, as v0's inline path does`, async () => {
    // The card's later runs return an ignore, which v0 sets aside, so the run ends.
    const double = claimsDouble({ answer: ({ claim }) => (claim === 1 ? row.result : { action: 'ignore', code: null }) });
    const built = controlledWorld({ cards: [6], claims: double });
    const reached = await built.loop.run();
    assert.deepEqual(double.started, row.aside ? [{ card: 6 }] : [{ card: 6 }, { card: 6 }], `v0: ${row.v0}`);
    assert.deepEqual(reached[0], { card: 6, ...row.result }, 'the first claim\'s outcome is its run\'s result');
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

/** The poll interval of each clock-held world here, in milliseconds. */
const POLL = 100;

/**
 * Results whose run leaves the card set aside, each naming `to`, the column the run left it in, as
 * `card` in `src/scheduling/workflows.mjs` names it: the claim's column, or a later settle's or
 * escalation's. v0's `work` takes the same columns as compared columns, its claim's from `start`, a
 * settle's from `l2.settled` and an escalation's from `l2.escalated`, so each card stays skipped
 * while it stays there.
 */
const RUN_PLACED = [
  { name: 'a maker whose settle set the card aside, left in Coding', result: { action: 'dispatch', code: null, outcome: 'set-aside', to: 'coding' } },
  { name: 'a stop, left in Coding', result: { action: 'stop', code: null, to: 'coding' } },
  { name: 'a maker whose escalation was routed to a role, left in Coding', result: { action: 'dispatch', code: null, outcome: 'routed', to: 'coding' } },
  { name: 'a panel\'s stop after the maker\'s settle returned the card to Review, left in Review', result: { action: 'stop', code: null, to: 'review' } },
  { name: 'a maker whose escalation was written, moved to Owner', result: { action: 'dispatch', code: null, outcome: 'moved', to: 'owner' } },
];

// R-SCHED-63 over the claims dependency: the column the card's run left it in is its compared
// column, so polls finding it there keep the skip, and a poll finding it in Ready ends it.
// proves R-SCHED-63
test('a card a card-<n> run set aside keeps the column the run left it in as its compared column, so clock-held polls keep it skipped until it is moved', async (t) => {
  for (const row of RUN_PLACED) {
    const clock = manualClock();
    let built;
    const move = async (column) => {
      const item = (await built.fake.operations.readItems()).find((each) => each.number === 6);
      await built.fake.operations.moveItem(item.id, column);
    };
    // The run moves the card as the card workflow's activities move it: its claim to Coding, then on.
    const double = claimsDouble({ answer: async ({ claim }) => {
      if (claim > 1) return { action: 'ignore', code: null };
      await move(COLUMNS.coding);
      if (row.result.to !== 'coding') await move(COLUMNS[row.result.to]);
      return row.result;
    } });
    built = controlledWorld({ cards: [6], claims: double, clock, poll: POLL });
    const controller = new AbortController();
    const handed = [];
    const running = built.loop.run({ handOver: (value) => handed.push(value), stop: controller.signal });
    t.after(() => { controller.abort(); return running.catch(() => {}); });
    await waitFor(() => handed.length >= 1);
    for (let each = 0; each < 3; each += 1) await clock.advance(clock.now() + POLL);
    assert.deepEqual(double.started, [{ card: 6 }], `${row.name}: polls finding the card in the column its run left it in keep the skip`);
    await move(COLUMNS.ready);
    await clock.advance(clock.now() + POLL);
    await waitFor(() => handed.length >= 2);
    assert.deepEqual(double.started, [{ card: 6 }, { card: 6 }], `${row.name}: a poll finding the card in Ready ends the skip and claims it`);
    controller.abort();
    await running.catch(() => {});
  }
});
