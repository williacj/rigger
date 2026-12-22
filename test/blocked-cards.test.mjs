// ABOUTME: Tests that a pull passes over a Ready card an open or not-completed blocker holds, and
// pulls it once only closes as completed hold it (R-SCHED-142 to R-SCHED-146), through L3's loop.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import config from '../rigger.config.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { COLUMNS, PASSING, boardOf, cardIn, drive, controlledWorld as world } from './loop-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { BLOCKER_READ_FAILURES } from './blockers-world.mjs';
import { admissionOf } from './admission-world.mjs';
import { readdirSync, existsSync } from 'node:fs';

/** A blocker in this repository, as the fake repository holds one. */
const open = (number) => ({ number, state: 'OPEN' });
const closed = (number, stateReason) => ({ number, state: 'CLOSED', stateReason, closedAt: '2026-12-20T10:00:00Z' });

/** The cards a world's L3 recorded a `pull` of, from event `from` on, in the order it pulled them. */
const pulledIn = (built, from = 0) => built.l3Events().slice(from).filter(({ event }) => event === 'pull').map(({ card }) => card);

/**
 * A run over a board holding `cards`, each Ready card's blockers as `blockers` holds them by card,
 * driven until it drains, with a slot for every card unless `concurrency` is given. Answers the
 * world and the cards the run pulled.
 */
async function ran(cards, blockers = {}, { concurrency = cards.length, reads } = {}) {
  const built = world({ cards, concurrency });
  for (const [number, held] of Object.entries(blockers)) built.repository.block(Number(number), held);
  if (reads !== undefined) built.repository.operations.readBlockers = reads;
  await drive(built);
  return { built, pulled: pulledIn(built) };
}

// proves R-SCHED-142
test('a Ready card is held only by an issue recorded as "blocked by" on it, never by the same open issue recorded as its sub-issue, parent, body prose, label or an issue it blocks', async () => {
  // The forge holds open issue #900 in each relationship to one card. A read that counted any but
  // "blocked by" would find it there, as this forge answers every relationship a read asks for.
  const relations = {
    1: { subIssues: [900] }, 2: { parent: 900 }, 3: {}, 4: {}, 5: { blocking: [900] }, 6: { blockedBy: [900] },
  };
  const node = (number) => ({ number, state: 'OPEN', stateReason: null, closedAt: null, repository: { nameWithOwner: config.repo } });
  const connection = (numbers = []) => ({ pageInfo: { hasNextPage: false, endCursor: null }, nodes: numbers.map(node) });
  const documents = [];
  const send = (command, args) => {
    const document = args[3];
    documents.push(document);
    const held = relations[Number(document.match(/issue\(number: (\d+)\)/)[1])];
    const issue = {};
    if (document.includes('blockedBy(')) issue.blockedBy = connection(held.blockedBy);
    if (document.includes('subIssues(')) issue.subIssues = connection(held.subIssues);
    if (document.includes('blocking(')) issue.blocking = connection(held.blocking);
    if (document.includes('parent')) issue.parent = held.parent === undefined ? null : node(held.parent);
    return { status: 0, stdout: `${JSON.stringify({ data: { repository: { issue } } })}\n`, stderr: '' };
  };
  const cards = [cardIn(1, COLUMNS.ready), cardIn(2, COLUMNS.ready), { ...cardIn(3, COLUMNS.ready), body: `Blocked on #900\n\n${PASSING}` },
    { ...cardIn(4, COLUMNS.ready), labels: ['type:change', 'blocked-by-900'] }, cardIn(5, COLUMNS.ready), cardIn(6, COLUMNS.ready)];

  const { pulled } = await ran(cards, {}, { reads: repositoryReads({ repo: config.repo, project: config.board.project }, { send }).readBlockers });

  assert.deepEqual([...new Set(pulled)].sort(), [1, 2, 3, 4, 5]);
  assert.ok(documents.length >= 6, 'each Ready card\'s blockers were read');
});

// proves R-SCHED-143
test('a Ready card with one blocker is pulled only where that blocker closed as completed, whatever other close reason or reopening the forge shows', async () => {
  const cells = {
    1: closed(901, 'COMPLETED'),
    2: open(902),
    3: closed(903, 'NOT_PLANNED'),
    4: closed(904, 'DUPLICATE'),
    5: closed(905, null),
    6: closed(906, 'SUPERSEDED'),
    // Closed and then reopened before the last read: GitHub answers it open, its reason REOPENED.
    7: { number: 907, state: 'OPEN', stateReason: 'REOPENED' },
  };
  const { pulled } = await ran([1, 2, 3, 4, 5, 6, 7], Object.fromEntries(Object.entries(cells).map(([card, blocker]) => [card, [blocker]])));

  assert.deepEqual([...new Set(pulled)], [1]);
});

// proves R-SCHED-143
test('a Ready card whose blocker closed as not planned, reopened, then closed as completed is held at the first two reads and pulled at the third', async () => {
  const built = world({ cards: [1], concurrency: 1 });
  const seen = [];
  for (const blocker of [closed(910, 'NOT_PLANNED'), { number: 910, state: 'OPEN', stateReason: 'REOPENED' }, closed(910, 'COMPLETED')]) {
    built.repository.block(1, [blocker]);
    const from = built.l3Events().length;
    await drive(built);
    seen.push(pulledIn(built, from).includes(1));
  }

  assert.deepEqual(seen, [false, false, true]);
});

// proves R-SCHED-143
test('a Ready card whose only blocker is in another repository is held while it is open and pulled once it closed as completed', async () => {
  const built = world({ cards: [1], concurrency: 1 });
  const seen = [];
  for (const blocker of [{ number: 5, state: 'OPEN', repository: 'acme/elsewhere' }, { number: 5, state: 'CLOSED', stateReason: 'COMPLETED', closedAt: '2026-12-20T10:00:00Z', repository: 'acme/elsewhere' }]) {
    built.repository.block(1, [blocker]);
    const from = built.l3Events().length;
    await drive(built);
    seen.push(pulledIn(built, from).includes(1));
  }

  assert.deepEqual(seen, [false, true]);
});

// proves R-SCHED-143
test('a Ready card whose relationship is removed while its blocker is still open is pulled at the next pull', async () => {
  const built = world({ cards: [1], concurrency: 1 });
  built.repository.block(1, [open(920)]);
  await drive(built);
  assert.deepEqual(pulledIn(built), [], 'held while the relationship stood');
  built.repository.block(1, []);
  const from = built.l3Events().length;
  await drive(built);

  assert.ok(pulledIn(built, from).includes(1));
});

// proves R-SCHED-143
test('a card with several blockers is pulled only where every one, on every page, closed as completed', async () => {
  const done = (number) => ({ number, state: 'CLOSED', stateReason: 'COMPLETED', closedAt: '2026-12-20T10:00:00Z', repository: { nameWithOwner: config.repo } });
  const held = (number) => ({ number, state: 'OPEN', stateReason: null, closedAt: null, repository: { nameWithOwner: config.repo } });
  // Each card's blockers as the forge pages them: two pages for cards 1 and 3, one for 2 and 4.
  const pages = {
    1: [[done(931), done(932)], [held(933)]],
    2: [[done(934), held(935)]],
    3: [[done(936), done(937)], [done(938)]],
    4: [[done(939), done(940)]],
  };
  const send = (command, args) => {
    const card = Number(args[3].match(/issue\(number: (\d+)\)/)[1]);
    const at = Number(args[3].match(/after: "(\d+)"/)?.[1] ?? 0);
    const hasNextPage = at + 1 < pages[card].length;
    return { status: 0, stdout: `${JSON.stringify({ data: { repository: { issue: { blockedBy: { pageInfo: { hasNextPage, endCursor: String(at + 1) }, nodes: pages[card][at] } } } } })}\n`, stderr: '' };
  };

  const { pulled } = await ran([1, 2, 3, 4], {}, { reads: repositoryReads({ repo: config.repo, project: config.board.project }, { send }).readBlockers });

  assert.deepEqual([...new Set(pulled)].sort(), [3, 4]);
});

// proves R-SCHED-142, R-SCHED-143
test('two Ready cards each recorded as blocking the other, and a Ready card recorded as blocking itself, are none of them pulled', async () => {
  const { pulled } = await ran([1, 2, 3, 4], { 1: [open(2)], 2: [open(1)], 3: [open(3)] });

  assert.deepEqual([...new Set(pulled)], [4]);
});

// proves R-SCHED-144
test('with one slot free, a pull passes over a blocked card ranked above it and claims the card no blocker holds', async () => {
  // Card 1 ranks first, oldest first with no priority declared; card 2 is the next.
  const { pulled } = await ran([1, 2], { 1: [open(950)] }, { concurrency: 1 });

  assert.equal(pulled[0], 2);
  assert.ok(!pulled.includes(1));
});

/**
 * A run whose read of card 1's blockers ends as `failure` and of card 2's answers none, from a
 * world holding both in Ready.
 */
async function failingFor(failure) {
  const built = world({ cards: [1, 2], concurrency: 2 });
  const answering = built.repository.operations.readBlockers;
  const failing = repositoryReads({ repo: config.repo, project: config.board.project }, { send: failure }).readBlockers;
  built.repository.operations.readBlockers = (number) => (number === 1 ? failing(number) : answering(number));
  await drive(built);
  return built;
}

// proves R-SCHED-143
test('where one Ready card\'s blockers read is refused, fails, times out or is refused for its shape, that card is not pulled and another Ready card no blocker holds is', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    const built = await failingFor(answer);
    assert.deepEqual([...new Set(pulledIn(built))], [2], failure);
  }
});

// proves R-SCHED-143
test('a failed blockers read records no escalation and leaves admission as it was', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    const built = await failingFor(answer);
    assert.deepEqual(built.events().filter(({ event }) => /escalat/.test(event)), [], failure);
    assert.deepEqual(built.events().filter(({ event }) => /^admission\./.test(event)), [], failure);
    const admission = admissionOf(built.directory);
    assert.deepEqual(existsSync(admission) ? readdirSync(admission) : [], [], failure);
  }
});

// proves R-SCHED-143
test('after a failed blockers read, the next pull whose read answers decides the card from its blockers', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    for (const [blockers, pulls] of [[[closed(960, 'COMPLETED')], true], [[open(960)], false]]) {
      const built = world({ cards: [1], concurrency: 1 });
      const answering = built.repository.operations.readBlockers;
      built.repository.operations.readBlockers = repositoryReads({ repo: config.repo, project: config.board.project }, { send: answer }).readBlockers;
      await drive(built);
      assert.deepEqual(pulledIn(built), [], `${failure}: nothing pulled at the failed read`);
      built.repository.operations.readBlockers = answering;
      built.repository.block(1, blockers);
      const from = built.l3Events().length;
      await drive(built);
      assert.equal(pulledIn(built, from).includes(1), pulls, `${failure}: ${JSON.stringify(blockers)}`);
    }
  }
});

// proves R-SCHED-146
test('across three pulls a blocked Ready card gets no escalation, label, comment or column change', async () => {
  const fake = boardOf([1]);
  const built = world({ fake, cards: [1], concurrency: 1 });
  built.repository.block(1, [open(970)]);
  for (let pull = 0; pull < 3; pull += 1) await drive(built);

  assert.deepEqual(fake.writes(), [], 'no board write');
  const issue = built.repository.held().issues.find(({ number }) => number === 1);
  assert.deepEqual(issue.comments ?? [], [], 'no comment');
  assert.deepEqual(issue.labels, ['type:change'], 'no label');
  assert.deepEqual(built.events().filter(({ event }) => /escalat/.test(event)), [], 'no escalation');
  assert.equal(built.events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').length, 3, 'three pulls read it');
});

// proves R-SCHED-143
test('a claim runs on to its merge where a blocker is added after the claim, before the card\'s first move and after it', async () => {
  for (const when of ['before the first move', 'after the first move']) {
    let built;
    const fake = boardOf([1]);
    // The claim's first move is the card's leaving Ready: a blocker added as that move is asked
    // for is added after the claim and before the card moves, and one added as it answers, after.
    const items = { ...fake.operations, moveItem: async (id, column) => {
      const blocking = column === COLUMNS.coding && !built.repository.held().issues.find(({ number }) => number === 1)?.blockedBy;
      if (blocking && when === 'before the first move') built.repository.block(1, [{ number: 990, state: 'OPEN' }]);
      const moved = await fake.operations.moveItem(id, column);
      if (blocking && when === 'after the first move') built.repository.block(1, [{ number: 990, state: 'OPEN' }]);
      return moved;
    } };
    built = world({ fake, items, cards: [1], concurrency: 1 });
    await drive(built);
    // The maker's pull request is opened; the owner's sound marker and a mergeable answer let the
    // next run merge it.
    const [pull] = built.repository.held().pullRequests;
    built.repository.update(pull.number, { mergeable: 'mergeable', comments: [markerComment({ card: 1, pull: pull.number, head: pull.sha, body: PASSING, role: 'owner' })] });
    await drive(built);

    assert.deepEqual(built.l3Events().filter(({ event }) => event === 'merge.end').map(({ card, outcome }) => [card, outcome]), [[1, 'merged']], when);
    assert.equal((await fake.operations.readItems()).find(({ number }) => number === 1).column, COLUMNS.done, when);
  }
});

// proves R-SCHED-143, R-SCHED-16
test('a card outside Ready that no claim holds, with a blocker holding it, is answered as any card in its column', async () => {
  const head = '8'.repeat(40);
  const built = world({
    cards: [cardIn(82, COLUMNS.owner), cardIn(83, COLUMNS.coding)], concurrency: 2,
    forge: { pullRequests: [{ number: 182, head: 'rigger-82', sha: head, mergeable: 'mergeable', comments: [markerComment({ card: 82, pull: 182, head, body: PASSING, role: 'owner' })] }] },
  });
  for (const number of [82, 83]) built.repository.block(number, [{ number: 991, state: 'OPEN' }]);
  await drive(built);

  assert.deepEqual(built.l3Events().filter(({ event }) => event === 'merge.end').map(({ card, outcome }) => [card, outcome]), [[82, 'merged']]);
  assert.ok(pulledIn(built).includes(83), 'the Coding card is pulled as a redo');
  assert.ok(built.dispatches.started.includes(83), 'its maker is dispatched');
});
