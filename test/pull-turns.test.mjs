// ABOUTME: Tests that pulls take turns ("Triggers", "Pulls take turns"): one pull at a time reads and
// decides, so each decides a card on its own last read of that card's blockers (R-SCHED-143).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs, { writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';

import { run } from '../src/cli/run.mjs';
import { admissionOf, closerText, moduleOver, removeClosers, seed } from './admission-world.mjs';
import { START, manualClock, reportWorld } from './clock-report-world.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { keptUp } from './kept-up-run.mjs';
import { loopAgent } from './loop-agent.mjs';
import { COLUMNS, boardOf, cardIn, controlledWorld, handleOn, oneTurn, positive, world } from './loop-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalUntil, optionalWorld } from './optional-config-world.mjs';
import { card } from './verb-consumer.mjs';

const open = (number) => ({ number, state: 'OPEN' });
const reopened = (number) => ({ number, state: 'OPEN', stateReason: 'REOPENED' });
const completed = (number) => ({ number, state: 'CLOSED', stateReason: 'COMPLETED', closedAt: '2026-12-20T10:00:00Z' });

/** A gate the test opens by hand, and whether what it holds has reached it. Its test's end opens it. */
function gate(t) {
  const { promise, resolve } = Promise.withResolvers();
  const each = { reached: false, open: resolve, hold: async () => { each.reached = true; await promise; } };
  t.after(resolve);
  return each;
}

/** Lets every step already queued run: far more turns of the event loop than a pull's reads from memory take. */
async function settle() {
  for (let turn = 0; turn < 100; turn += 1) await oneTurn();
}

/** Which of its world's pulls, counted from 1 as the test fires them, the code running now belongs to. Whatever a pull starts stays its own. */
const firing = new AsyncLocalStorage();

/** What to call as each world's admission directory is looked at, by that directory: the first thing any read of admission does, whether or not it is there. */
const looks = new Map();
const { lstatSync } = fs;
fs.lstatSync = (path, ...rest) => { looks.get(path)?.(); return lstatSync(path, ...rest); };
syncBuiltinESMExports();

/**
 * A world over `cards` whose reads a test holds or answers, by which of that read it is, counted
 * from 1: `at` holds, by the read's name, a function handed the read's count and `answer`, which
 * makes the read. The reads are `state`, of a hold closer's issue, `columns` and `board`, the two a pull
 * reads the board by, `facts`, the first read of L2's facts call, and `blockers <card>`. `log` lists each
 * pull `trigger`, each `admission` read and each of those reads as it begins, as `[pull, name]`, `pull` as `firing` says.
 * `begun(pull)` is the names one pull's have there, in order: every operation of the four steps, from its first.
 */
function turnWorld({ cards, at = {}, states = {}, build = controlledWorld, ...options }) {
  const fake = options.fake ?? boardOf(cards);
  const log = [];
  const counts = {};
  const reading = (name, answer) => {
    log.push([firing.getStore(), name]);
    counts[name] = (counts[name] ?? 0) + 1;
    return at[name] === undefined ? answer() : at[name](counts[name], answer);
  };
  const handle = handleOn(fake);
  const board = {
    ...handle,
    readColumns: () => reading('columns', handle.readColumns),
    readPriority: () => reading('board', async () => structuredClone(await handle.readPriority())),
    readIssueState: (number) => reading('state', async () => ({ state: states[number] })),
  };
  const built = build({ ...options, fake, cards: cards.map((each) => each.number ?? each), board, appended: (each) => {
    if (each.layer === 'L3' && each.event === 'trigger' && each.fields.trigger === 'pull') log.push([firing.getStore(), 'trigger']);
    options.appended?.(each);
  } });
  const { readBranches, readBlockers } = built.repository.operations;
  built.repository.operations.readBranches = (...args) => reading('facts', async () => readBranches(...args));
  built.repository.operations.readBlockers = (number) => reading(`blockers ${number}`, async () => readBlockers(number));
  looks.set(admissionOf(built.directory), () => log.push([firing.getStore(), 'admission']));
  return Object.assign(built, { log, fires: 0, counts: (name) => counts[name] ?? 0, begun: (pull) => log.filter(([by]) => by === pull).map(([, name]) => name) });
}

/** The cards `built`'s L3 recorded a `pull` of, in order. */
const claimedIn = (built) => built.l3Events().filter(({ event }) => event === 'pull').map(({ card: number }) => number);

/** How many pulls `built`'s L3 has recorded the trigger of. */
const triggersIn = (built) => built.l3Events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').length;

/** Fires one pull of `built`'s loop, claiming no more than `limit` cards where one is given. Its failure waits for the test to read it. */
function fired(built, limit) {
  const pull = firing.run(built.fires += 1, () => built.loop.pull(limit));
  pull.catch(() => {});
  return pull;
}

/** Settles once `condition` holds, and fails as `what` where 20,000 turns of the event loop pass without it, as where a turn is never given up. */
async function reaches(condition, what) {
  for (let turn = 0; !condition(); turn += 1) {
    assert.ok(turn < 20_000, what);
    await oneTurn();
  }
}

/** Releases each maker of `built` as it starts, until every one of `pulls` has settled, and answers their settlings. */
async function finished(built, ...pulls) {
  let ended = false;
  const all = Promise.allSettled(pulls).then((answers) => { ended = true; return answers; });
  await reaches(() => { built.dispatches.releaseAll(); return ended; }, 'a pull never settled');
  return all;
}

/** The cards a pull's settling says it claimed, in the order it claimed them. */
const claimsOf = ({ status, value, reason }) => {
  assert.equal(status, 'fulfilled', reason?.stack);
  return value.map((each) => each.card);
};

// proves R-SCHED-143
test('a pull that fires while another is at its hold-closer read, its board read or its facts call begins nothing until that pull has decided', async (t) => {
  for (const held of ['state', 'board', 'facts']) {
    await t.test(held, async (t) => {
      const waiting = gate(t);
      const decidedAt = [];
      const built = turnWorld({ cards: [1, 2, 3], concurrency: 2, states: { 12: 'closed' },
        appended: ({ layer, event, fields }) => { if (layer === 'L3' && event === 'trigger' && fields.trigger === 'pull') decidedAt.push(built?.decisions.map(({ card: number }) => number)); },
        at: { [held]: async (count, answer) => { if (count === 1) await waiting.hold(); return answer(); } } });
      // The closer's issue is closed, so L2 answers that its notice is over, and admission opens.
      built.l2.notice = async function* over({ closer }) { return { issue: Number(closer.issue), closed: true }; };
      seed(built.directory, 'hold-a1-issue-12.json');
      const first = fired(built);
      await positive(() => waiting.reached);
      assert.equal(built.begun(1).at(-1), held);
      const second = fired(built);
      await settle();
      assert.deepEqual(built.begun(2), [], 'the second pull begins none of the four steps while the first is held');
      waiting.open();
      const [one, two] = await finished(built, first, second);
      assert.deepEqual(decidedAt[1], [1, 2, 3], 'the first pull had decided every card as the second began');
      assert.deepEqual(claimsOf(one), [1, 2]);
      assert.equal(claimsOf(two).includes(1), false);
      // Admission is listed again before the closer opens, and last in the synchronous step that takes the claims.
      const began = built.log.findIndex(([pull]) => pull === 2);
      assert.deepEqual(built.log.slice(0, began).map(([, name]) => name),
        ['trigger', 'admission', 'state', 'admission', 'columns', 'board', 'facts', 'blockers 1', 'blockers 2', 'blockers 3', 'admission'], 'the first had made its every read, admission last, as the second began its first');
      assert.deepEqual(built.begun(2).slice(0, 6), ['trigger', 'admission', 'columns', 'board', 'facts', 'blockers 3'], 'the second then reads for itself');
    });
  }
});

/**
 * Pull A over Ready cards 1 to 3, claiming no more than `limit` of them, held at its read of card
 * `last`'s blockers, having read card `x`'s; then `change`, and pull B fires and waits. Card `x`'s
 * blockers are `before` until then. Answers the world, both pulls and `go`, which lets A's read answer.
 */
async function pullsOver(t, { x = 1, last = 2, concurrency = 2, before = [], change = () => {}, limit, at = {} }) {
  const waiting = gate(t);
  const built = turnWorld({ cards: [1, 2, 3], concurrency, at: { [`blockers ${last}`]: async (count, answer) => { if (count === 1) await waiting.hold(); return answer(); }, ...at } });
  built.repository.block(x, before);
  const first = fired(built, limit);
  await positive(() => waiting.reached);
  assert.equal(built.counts(`blockers ${x}`), 1, 'pull A has read card X\'s blockers');
  change(built.repository);
  const second = fired(built);
  await settle();
  return { built, first, second, go: waiting.open };
}

// proves R-SCHED-143
test('T1: a blocker reopened after a pull read its card clear and before that pull decides leaves the pull\'s claim, which runs on to its maker\'s end', async (t) => {
  const { built, first, second, go } = await pullsOver(t, { before: [completed(900)], limit: 1, change: (repository) => repository.block(1, [reopened(900)]) });
  go();
  const [one, two] = await finished(built, first, second);
  assert.deepEqual(claimsOf(one), [1]);
  assert.ok(!claimsOf(two).includes(1));
  assert.equal(built.counts('blockers 1'), 1, 'the next pull reads no blockers of a card a claim holds');
  assert.equal(built.events().filter(({ layer, event, card: number, exit }) => layer === 'L1' && event === 'dispatch.end' && number === 1 && exit === 0).length, 1, 'its maker ran to its end');
});

// proves R-SCHED-143, R-SCHED-144
test('T2 T3: a card released after a pull read it blocked is passed over by that pull and claimed by the next, ahead of every lower-ranked Ready card still unclaimed', async (t) => {
  for (const [row, released] of [['T2: its blocker closes as completed', [completed(900)]], ['T3: the relationship is removed', []]]) {
    await t.test(row, async (t) => {
      const { built, first, second, go } = await pullsOver(t, { before: [open(900)], limit: 1, change: (repository) => repository.block(1, released) });
      go();
      const [one, two] = await finished(built, first, second);
      assert.deepEqual(claimsOf(one), [2], 'the pull that read it blocked claims the next card');
      assert.deepEqual(claimsOf(two), [1], 'the next pull claims it in the one slot left, ahead of card 3');
    });
  }
});

// proves R-SCHED-143
test('T4: a card read clear by a pull with no slot for it, its blocker then reopened, is claimed by neither that pull nor the next, though a slot frees between them', async (t) => {
  const between = gate(t);
  const { built, first, second, go } = await pullsOver(t, { x: 2, last: 3, concurrency: 1, before: [completed(900)], change: (repository) => repository.block(2, [reopened(900)]),
    at: { board: async (count, answer) => { if (count === 2) await between.hold(); return answer(); } } });
  go();
  await positive(() => between.reached && built.dispatches.heldNow(1));
  built.dispatches.release(1);
  await positive(() => built.l3Events().some(({ event }) => event === 'slot.release'));
  between.open();
  const [one, two] = await finished(built, first, second);
  assert.deepEqual(claimsOf(one), [1], 'the higher-ranked card takes the one slot');
  assert.deepEqual(claimsOf(two), [3], 'the freed slot goes past card X');
});

const refusedRead = () => { throw new Error('the forge refused the read'); };

// proves R-SCHED-143
test('T5: a card one pull read blocked, whose blockers read then fails for the next pull, is claimed by neither', async (t) => {
  const { built, first, second, go } = await pullsOver(t, { before: [open(900)], limit: 1, at: { 'blockers 1': (count, answer) => (count === 2 ? refusedRead() : answer()) } });
  go();
  const [one, two] = await finished(built, first, second);
  for (const pull of [1, 2]) assert.equal(built.begun(pull).filter((name) => name === 'blockers 1').length, 1, 'each pull made its own read');
  assert.deepEqual([claimsOf(one), claimsOf(two)], [[2], [3]]);
});

// proves R-SCHED-143
test('T6: a card whose blockers read failed for one pull is not claimed by it, and is claimed by the next pull, which read it clear', async (t) => {
  const { built, first, second, go } = await pullsOver(t, { limit: 1, at: { 'blockers 1': (count, answer) => (count === 1 ? refusedRead() : answer()) } });
  go();
  const [one, two] = await finished(built, first, second);
  assert.deepEqual([claimsOf(one), claimsOf(two)], [[2], [1]]);
});

// The delta's last paragraph: such a read may show the card as it was before its work ended. No requirement states it.
test('T7: a card whose work ends between the start of a pull\'s board read and its answer is not claimed by that pull', async (t) => {
  const [answering, moving] = [gate(t), { 1: gate(t), 2: gate(t) }];
  const fake = boardOf([cardIn(1, COLUMNS.review), cardIn(2, COLUMNS.review)]);
  const numbers = new Map((await fake.operations.readItems()).map(({ id, number }) => [id, number]));
  const items = { ...fake.operations, moveItem: async (id, column) => { await moving[numbers.get(id)].hold(); return fake.operations.moveItem(id, column); } };
  // Each card's pull request has merged, so its work is one move to Done.
  const built = turnWorld({ fake, items, cards: [1, 2], concurrency: 2,
    forge: { pullRequests: [1, 2].map((number) => ({ number: 100 + number, head: `rigger-${number}`, sha: String(number).repeat(40), merged: true })) },
    at: { board: async (count, answer) => { const read = await answer(); if (count === 2) await answering.hold(); return read; } } });
  const running = built.loop.run();
  await positive(() => moving[1].reached && moving[2].reached);
  moving[2].open();
  await positive(() => answering.reached);
  moving[1].open();
  await positive(() => built.l3Events().filter(({ event }) => event === 'slot.release').length >= 2);
  answering.open();
  await finished(built, running);
  const of = (name) => built.events().filter(({ event, card: number }) => event === name && number === 1);
  assert.equal(of('pull').length, 1);
  assert.deepEqual(of('transition').map(({ from, to }) => [from, to]), [['review', 'done']]);
});

// proves R-SCHED-143
test('three pulls take their turns in the order they fired, each deciding on its own read of one card\'s blockers', async (t) => {
  const waiting = gate(t);
  const built = turnWorld({ cards: [1, 2, 3, 4], concurrency: 3, at: {
    board: async (count, answer) => { if (count === 1) await waiting.hold(); return answer(); },
    // Card 1's blocker closes as completed between the second pull's read of it and the third's.
    'blockers 1': async (count, answer) => { const read = await answer(); if (count === 2) built.repository.block(1, [completed(900)]); return read; },
  } });
  built.repository.block(1, [open(900)]);
  const pulls = [fired(built, 1)];
  await positive(() => waiting.reached);
  pulls.push(fired(built, 1), fired(built, 1));
  await settle();
  waiting.open();
  const settled = await finished(built, ...pulls);
  assert.deepEqual(settled.map(claimsOf), [[2], [3], [1]], 'the first two read card 1 blocked, and the third read it clear');
  for (const step of ['trigger', 'columns', 'board', 'facts', 'blockers 1']) assert.deepEqual(built.log.filter(([, name]) => name === step).map(([pull]) => pull).slice(0, 3), [1, 2, 3], `${step}: in the order they fired`);
  assert.equal(built.counts('blockers 1'), 3);
  assert.deepEqual(built.decisions.filter(({ card: number, action }) => number === 1 && ['blocked', 'dispatch'].includes(action.action)).slice(0, 3).map(({ pull, action }) => [pull, action.action]),
    [[1, 'blocked'], [2, 'blocked'], [3, 'dispatch']], 'each decides before the next records its trigger');
});

// `ARCHITECTURE.md`, "Pulls take turns": a pull that fails ends its turn as any other does. No requirement states it.
test('a pull waiting behind one whose board read, facts call or admission read fails then reads and claims', async (t) => {
  for (const failing of ['board', 'facts', 'admission']) {
    await t.test(failing, async (t) => {
      const [waiting, next] = [gate(t), gate(t)];
      const built = turnWorld({ cards: [1], concurrency: 1, at: {
        board: async (count, answer) => {
          await (count === 1 ? waiting : next).hold();
          return count === 1 && failing === 'board' ? refusedRead() : answer();
        },
        facts: (count, answer) => (count === 1 && failing === 'facts' ? refusedRead() : answer()),
      } });
      if (failing === 'admission') seed(built.directory, 'stray.json', closerText());
      const first = fired(built);
      await positive(() => waiting.reached);
      const second = fired(built);
      await settle();
      assert.deepEqual(built.begun(2), [], 'the pull behind waits its turn');
      waiting.open();
      await assert.rejects(first, failing === 'admission' ? /admission cannot be read/ : /the forge refused the read/);
      await reaches(() => next.reached, 'the pull behind never read the board');
      if (failing === 'admission') removeClosers(built.directory);
      next.open();
      const [two] = await finished(built, second);
      assert.deepEqual(claimsOf(two), [1]);
    });
  }
});

// Each way a pull ends its turn early. No requirement states it.
test('a pull waiting behind one that found admission closed, or behind a poll whose trigger event was refused, takes its turn', async (t) => {
  await t.test('admission closed', async (t) => {
    const [waiting, next] = [gate(t), gate(t)];
    const built = turnWorld({ cards: [1], concurrency: 1, at: { board: async (count, answer) => { await (count === 1 ? waiting : next).hold(); return answer(); } } });
    seed(built.directory, 'owner-a1.json', closerText());
    const first = fired(built);
    await positive(() => waiting.reached);
    const second = fired(built);
    await settle();
    assert.deepEqual(built.begun(2), [], 'the pull behind waits its turn');
    waiting.open();
    assert.equal((await first).admission.state, 'closed');
    await reaches(() => next.reached, 'the pull behind never read the board');
    removeClosers(built.directory);
    next.open();
    const [two] = await finished(built, second);
    assert.deepEqual(claimsOf(two), [1]);
  });
  await t.test('a poll\'s trigger refused', async (t) => {
    const waiting = gate(t);
    const clock = manualClock();
    const fake = boardOf([]);
    // The poll waits at its read of a hold closer's issue, its trigger event already refused.
    const built = turnWorld({ fake, cards: [], concurrency: 1, clock, states: { 12: 'open' }, at: { state: async (count, answer) => { await waiting.hold(); return answer(); } },
      build: ({ clock: at, ...options }) => reportWorld(at, { ...options, triggers: { hourly: { interval: 3_600_000, anchor: new Date(START).toISOString(), catchUp: 'skip', job: 'report' } } }) });
    built.l2.notice = async function* open({ closer }) { return { issue: Number(closer.issue) }; };
    const { handed, stop } = keptUp(built);
    await positive(() => built.l3Events().some(({ trigger }) => trigger === 'drain'));
    seed(built.directory, 'hold-a1-issue-12.json');
    built.refuseAppends('the sink refuses the poll', 1);
    const polling = clock.advance(START + 1000);
    await positive(() => waiting.reached);
    const second = fired(built);
    await settle();
    const triggers = triggersIn(built);
    assert.deepEqual(built.begun(1), [], 'the pull behind waits its turn');
    waiting.open();
    const [two] = await finished(built, second);
    assert.equal(two.value?.admission?.state, 'closed', 'the pull behind it read admission for itself');
    assert.equal(triggersIn(built), triggers + 1);
    // The run's own pulls are none the test fired.
    assert.deepEqual(built.begun(undefined).filter((name) => ['columns', 'board'].includes(name)), ['columns', 'board'], 'the run\'s first pull read the board, and the refused poll began no read of it');
    assert.equal(built.begun(1).filter((name) => name === 'board').length, 1);
    await polling;
    await stop().catch(() => {});
    assert.ok(handed.length > 0);
  });
});

/**
 * Claude Code's `rate_limit_event`, as `test/usage-limit.test.mjs` records it from card #2005: a line of
 * its `stream-json` output whose status is `rejected` where the usage limit refused the session.
 */
const REFUSED = `${JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected' } })}\n`;

/** A controlled world whose maker of card 1 prints `REFUSED`. */
function limitedWorld(options) {
  const clock = manualClock();
  const agent = loopAgent(clock);
  const { plan } = agent;
  agent.plan = (number, role, act) => plan(number, role, number === 1 ? { ...act, print: REFUSED } : act);
  return world({ clock, host: agent.host, ...options, controlled: agent });
}

// The break: a pull held at a read as the limit closes admission claims into it, or the pull behind
// it decides on that pull's admission in place of its own.
// proves R-FAIL-9
test('a usage limit that closes admission while a pull is at its board read or its facts call, and another waits, has each decide on admission as it stands once its own reads end', async (t) => {
  for (const [held, name] of [['board read', 'board'], ['facts call', 'blockers 3']]) for (const [reopened, second, third] of [['never', [], []], ['before the held pull decides', [2, 3], []], ['between the two', [], [2, 3]]]) {
    await t.test(`held at its ${held}, admission reopened ${reopened}`, async (t) => {
      const [waiting, next] = [gate(t), gate(t)];
      const built = turnWorld({ cards: [1, 2, 3], concurrency: 2, build: limitedWorld, answer: ({ number }) => ({ exit: number === 1 ? 1 : 0, output: '' }),
        at: { [name]: async (count, answer) => { if (count > 1) await (count === 2 ? waiting : next).hold(); return answer(); } } });
      built.l2.notice = async function* unmade() { return {}; };
      const first = fired(built, 1);
      await reaches(() => built.dispatches.holding().includes(1), 'card 1\'s maker never started');
      const pulls = [fired(built)];
      await reaches(() => waiting.reached, 'the second pull never reached its read');
      pulls.push(fired(built));
      built.dispatches.releaseAll();
      await first;
      assert.equal(moduleOver(built.directory).read().state, 'closed', 'the limit closed admission');
      assert.deepEqual(built.begun(3), [], 'the third pull waits its turn');
      if (reopened.startsWith('before')) {
        // The held pull then claims every card left, so the third has no facts read to be held at.
        removeClosers(built.directory);
        next.open();
      }
      waiting.open();
      if (!reopened.startsWith('before')) await reaches(() => next.reached, 'the third pull never reached its read');
      if (reopened.startsWith('between')) removeClosers(built.directory);
      next.open();
      const [two, three] = await finished(built, ...pulls);
      const claimed = (settled) => (settled.value?.admission?.state === 'closed' ? [] : claimsOf(settled));
      assert.deepEqual([claimed(two), claimed(three)], [second, third]);
    });
  }
});

// proves R-SCHED-2
test('one pull fills every slot free as it decides, those freed while it was held at a read among them, and never more than N', async (t) => {
  const waiting = gate(t);
  const built = turnWorld({ cards: [1, 2, 3, 4, 5, 6, 7], concurrency: 3, at: { board: async (count, answer) => { if (count === 2) await waiting.hold(); return answer(); } } });
  const running = built.loop.run();
  await positive(() => built.dispatches.held() === 3);
  const pull = fired(built);
  await positive(() => waiting.reached);
  for (const number of [1, 2]) built.dispatches.release(number);
  await positive(() => built.l3Events().filter(({ event }) => event === 'slot.release').length >= 2);
  waiting.open();
  await positive(() => built.dispatches.held() === 3);
  assert.deepEqual(claimedIn(built), [1, 2, 3, 4, 5]);
  // The pull that filled the two slots fired before either was freed, so it settles as its own two makers end.
  for (const number of [4, 5]) built.dispatches.release(number);
  const [mine] = await Promise.allSettled([pull]);
  assert.deepEqual(claimsOf(mine), [4, 5], 'the held pull made both claims');
  await finished(built, running);
  assert.equal(built.dispatches.most(), 3);
  assert.deepEqual(built.l3Events().filter(({ event, inFlight }) => event === 'pull' && inFlight > 3), []);
});

// Part of `R-STATE-47`, which this alone does not prove.
test('a pull waiting its turn as a dispatch\'s end raises a sign begins nothing and claims nothing, and gives up its turn to the pull behind it', async (t) => {
  const waiting = gate(t);
  const built = turnWorld({ cards: [1, 2, 3], concurrency: 2, at: { board: async (count, answer) => { if (count === 2) await waiting.hold(); return answer(); } } });
  const working = fired(built, 1);
  await positive(() => built.dispatches.heldNow(1));
  const pulls = [fired(built)];
  await positive(() => waiting.reached);
  pulls.push(fired(built), fired(built));
  await settle();
  assert.deepEqual([built.begun(3), built.begun(4)], [[], []], 'the waiting pulls begin nothing before the sign');
  // The record of process groups turns unreadable while card 1's maker runs, which its dispatch's end finds.
  writeFileSync(join(built.directory, 'groups.json'), '{');
  built.dispatches.release(1);
  await positive(() => built.l3Events().some(({ event }) => event === 'slot.release'));
  waiting.open();
  const settled = await finished(built, working, ...pulls);
  assert.deepEqual([built.begun(3), built.begun(4)], [[], []], 'the waiting pulls begin nothing after it');
  assert.deepEqual(claimedIn(built), [1]);
  for (const { status, reason } of settled.slice(2)) {
    assert.equal(status, 'rejected');
    assert.match(reason.errors[0].message, /signs of an earlier dispatch's process/);
  }
});

// `ARCHITECTURE.md`, "Pulls take turns": a claim's work is outside the turn. No requirement states it.
test('a pull records its trigger and reads the board while the move of a card another pull claimed is unanswered', async (t) => {
  const moving = gate(t);
  const fake = boardOf([1, 2]);
  const items = { ...fake.operations, moveItem: async (...args) => { await moving.hold(); return fake.operations.moveItem(...args); } };
  const built = turnWorld({ fake, items, cards: [1, 2], concurrency: 2 });
  const first = fired(built, 1);
  await positive(() => moving.reached);
  const second = fired(built, 1);
  // L2's facts call begins once the board has answered both reads.
  await reaches(() => built.begun(2).includes('facts'), 'the second pull never read the board');
  assert.deepEqual(built.begun(2).slice(0, 5), ['trigger', 'admission', 'columns', 'board', 'facts']);
  assert.deepEqual(fake.writes(), [], 'the board has not taken the first claim\'s move');
  moving.open();
  const settled = await finished(built, first, second);
  assert.deepEqual(settled.map(claimsOf), [[1], [2]]);
});

/**
 * `rigger run` over the fake forge, two cards at once, with cards 10 and 11 in work, card X, 12, blocked by `before`, and
 * `waiting` in Ready below it. Card 10's end fires pull A, held at its read of card 13's
 * blockers, having read X's. X's blockers then become `after`, and card 11's end fires pull B. B's own read of the board
 * waits until `filled` cards' slots have been released, and the pull behind B waits at its own until B has decided. Answers A's
 * claims, B's, the run's, and the ends of X's maker.
 */
async function pullsOfRun(t, { before, after, waiting, filled }) {
  const X = 12;
  const [first, second, older, newer, behind] = Array.from({ length: 5 }, () => gate(t));
  const boards = [];
  let [armed, readsOfX] = [false, 0];
  const world = optionalWorld(t, 'minimal', { settings: { ...minimalConfig(), concurrency: 2 }, items: [10, 11, X, ...waiting].map((number) => card(number, 'Ready')), plan: {},
    beforeAgent: async (request) => {
      const number = Number(/card #(\d+)/i.exec(request.input)[1]);
      if (number === 10) await first.hold();
      if (number === 11) await second.hold();
    } });
  const block = (blockers) => {
    const state = world.state();
    state.repository.issues.find(({ number }) => number === X).blockedBy = blockers;
    writeFileSync(world.statePath, JSON.stringify(state));
  };
  seedRepositoryAt(world.statePath, { issues: [10, 11, X, ...waiting].map((number) => card(number, 'Ready')).map(({ number, title, body, labels }) => ({ number, title, body, labels, blockedBy: number === X ? before : [] })) });
  const forge = world.store.answer;
  world.store.answer = async (args, context) => {
    const reads = (text) => args.some((arg) => arg.includes(text));
    // A pull reads the board's fields for its columns, then its items.
    const board = armed && reads('projectV2(') && ['fields(', 'items('].find(reads);
    if (board) {
      boards.push(board);
      const pull = boards.filter((name) => name === 'items(').length;
      if (board === 'items(' && pull > 1 && pull < 4) await (pull === 2 ? newer : behind).hold();
    }
    if (armed && reads('blockedBy(')) {
      if (reads(`issue(number: ${X})`)) readsOfX += 1;
      if (reads('issue(number: 13)') && !older.reached) await older.hold();
    }
    return forge(args, context);
  };
  const l3 = (name) => world.events().filter(({ layer, event }) => layer === 'L3' && event === name);
  const pulled = () => l3('pull').map((event) => event.card);
  const running = world.start(run);
  await optionalUntil(() => first.reached && second.reached);
  armed = true;
  first.open();
  await optionalUntil(() => older.reached);
  assert.equal(readsOfX, 1, 'pull A has read card X\'s blockers');
  block(after);
  second.open();
  await optionalUntil(() => l3('slot.release').length === 2);
  await settle();
  const readsWhileHeld = [...boards];
  older.open();
  await optionalUntil(() => newer.reached);
  const claimedByA = pulled().slice(2);
  await optionalUntil(() => l3('slot.release').length >= filled);
  newer.open();
  await optionalUntil(() => behind.reached);
  await settle();
  const claimedByB = pulled().slice(2 + claimedByA.length);
  behind.open();
  await running;
  assert.deepEqual(world.fixtureErrors, []);
  assert.deepEqual(readsWhileHeld, ['fields(', 'items('], 'pull B has begun no board read while pull A is held');
  return { claimedByA, claimedByB, pulled: pulled(), ends: world.events().filter(({ layer, event, card: number }) => layer === 'L1' && event === 'dispatch.end' && number === X) };
}

// proves R-SCHED-143
test('T1 T2 under `rigger run`: a pull that waited its turn decides on its own blockers read, and leaves the claim of the pull before it', async (t) => {
  await t.test('T1: a blocker reopened after pull A read the card clear leaves pull A\'s claim', async (t) => {
    const { claimedByA, pulled, ends } = await pullsOfRun(t, { before: [completed(900)], after: [reopened(900)], waiting: [13, 14], filled: 3 });
    assert.deepEqual(claimedByA, [12, 13]);
    assert.equal(pulled.filter((number) => number === 12).length, 1);
    assert.equal(ends.length, 1, 'its maker ran to its end');
  });
  await t.test('T2: a card pull A read blocked, its blocker then completed, is claimed by pull B ahead of a lower-ranked Ready card', async (t) => {
    const { claimedByA, claimedByB, pulled } = await pullsOfRun(t, { before: [open(900)], after: [completed(900)], waiting: [13, 14, 15], filled: 3 });
    assert.deepEqual(claimedByA, [13, 14], 'the pull that read it blocked claims the next cards');
    assert.equal(claimedByB[0], 12, 'pull B itself claims it, first');
    assert.deepEqual(pulled.slice(4), [12, 15]);
  });
});
