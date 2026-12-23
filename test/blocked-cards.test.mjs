// ABOUTME: Tests that a pull passes over a Ready card an open or not-completed blocker holds, and
// pulls it once only closes as completed hold it (R-SCHED-142 to R-SCHED-146), through L3's loop.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import config from '../rigger.config.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { COLUMNS, PASSING, boardOf, cardIn, drive, positive as until, controlledWorld as world } from './loop-world.mjs';
import { createFakeRepository, markerComment } from './fake-repository.mjs';
import { BLOCKER_READ_FAILURES, issueRequest } from './blockers-world.mjs';
import { admissionOf, closerText, removeClosers, seed } from './admission-world.mjs';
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
  const requests = [];
  // Each relationship the request selects under the issue, as GraphQL parses it, is answered.
  const answering = {
    blockedBy: (held) => connection(held.blockedBy),
    subIssues: (held) => connection(held.subIssues),
    blocking: (held) => connection(held.blocking),
    parent: (held) => (held.parent === undefined ? null : node(held.parent)),
  };
  const send = (command, args) => {
    const request = issueRequest(args);
    requests.push(request);
    const held = relations[request.issue.number];
    const issue = Object.fromEntries(request.fields.filter(({ name }) => name in answering).map(({ name }) => [name, answering[name](held)]));
    return { status: 0, stdout: `${JSON.stringify({ data: { repository: { issue } } })}\n`, stderr: '' };
  };
  const cards = [cardIn(1, COLUMNS.ready), cardIn(2, COLUMNS.ready), { ...cardIn(3, COLUMNS.ready), body: `Blocked on #900\n\n${PASSING}` },
    { ...cardIn(4, COLUMNS.ready), labels: ['type:change', 'blocked-by-900'] }, cardIn(5, COLUMNS.ready), cardIn(6, COLUMNS.ready)];

  const { pulled } = await ran(cards, {}, { reads: repositoryReads({ repo: config.repo, project: config.board.project }, { send }).readBlockers });

  assert.deepEqual([...new Set(pulled)].sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual([...new Set(requests.map(({ issue }) => issue.number))].sort(), [1, 2, 3, 4, 5, 6], 'each Ready card\'s blockers were read');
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
    const { issue: { number: card }, fields: [{ arguments: { after = 0 } }] } = issueRequest(args);
    const at = Number(after);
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
 * world holding both in Ready, its forge holding `forge`.
 */
async function failingFor(failure, forge = {}) {
  const fake = boardOf([1, 2]);
  const built = world({ fake, cards: [1, 2], concurrency: 2, forge });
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
test('a Ready card whose blockers read fails is neither pulled nor escalated nor written to where the forge also holds its line of work, and a Ready card no blocker holds is pulled', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    const built = await failingFor(answer, { branches: ['rigger-1'] });
    // Without the failure, the line of work held escalates card 1 at the pull (`R-WORK-55`).
    assert.deepEqual(built.events().filter(({ card, event }) => card === 1 && (event === 'pull' || /escalat/.test(event))).map(({ event }) => event), [], failure);
    assert.deepEqual([...new Set(pulledIn(built))], [2], failure);
    assert.deepEqual(built.repository.writes().filter(({ number }) => number === 1), [], failure);
    assert.deepEqual(built.fake.writes().filter(({ args }) => args[0] === 'item-1'), [], failure);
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
  assert.deepEqual(built.repository.writes(), [], 'no repository write call, one leaving what it holds unchanged included');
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
    const blockerOf = () => built.repository.held().issues.find(({ number }) => number === 1)?.blockedBy;
    // The claim is L3's accepted pull event: a blocker added as it is recorded is added after the
    // claim and before its first move is asked for, and one added as that move answers, after it.
    const appended = ({ layer, event, card }) => {
      if (when === 'before the first move' && layer === 'L3' && event === 'pull' && card === 1 && !blockerOf()) built.repository.block(1, [{ number: 990, state: 'OPEN' }]);
    };
    const asked = [];
    const items = { ...fake.operations, moveItem: async (id, column) => {
      const first = column === COLUMNS.coding && asked.length === 0;
      if (first) asked.push(blockerOf() ?? null);
      const moved = await fake.operations.moveItem(id, column);
      if (first && when === 'after the first move') built.repository.block(1, [{ number: 990, state: 'OPEN' }]);
      return moved;
    } };
    built = world({ fake, items, cards: [1], concurrency: 1, appended });
    await drive(built);
    assert.deepEqual(asked, [when === 'before the first move' ? [{ number: 990, state: 'OPEN' }] : null], `${when}: the blocker as the first move was asked for`);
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
test('a card outside Ready that no claim holds, with a blocker holding it, is answered as any card in its column: no claim, work or write while admission is closed, and merged or worked once it opens', async () => {
  const head = '8'.repeat(40);
  const fake = boardOf([cardIn(82, COLUMNS.owner), cardIn(83, COLUMNS.coding)]);
  const built = world({
    fake, cards: [82, 83], concurrency: 2,
    forge: { pullRequests: [{ number: 182, head: 'rigger-82', sha: head, mergeable: 'mergeable', comments: [markerComment({ card: 82, pull: 182, head, body: PASSING, role: 'owner' })] }] },
  });
  for (const number of [82, 83]) built.repository.block(number, [{ number: 991, state: 'OPEN' }]);
  seed(built.directory, 'owner-a1.json', closerText({ reason: 'owner paused claims' }));
  await drive(built);

  // Closed admission stops each unclaimed card in every column (`R-SCHED-3`, `R-SCHED-16`).
  assert.deepEqual(pulledIn(built), [], 'no claim while admission is closed');
  assert.deepEqual(built.dispatches.started, [], 'no work while admission is closed');
  assert.deepEqual(built.repository.writes(), [], 'no repository write while admission is closed');
  assert.deepEqual(fake.writes(), [], 'no board write while admission is closed');
  removeClosers(built.directory);
  await drive(built);

  assert.deepEqual(built.l3Events().filter(({ event }) => event === 'merge.end').map(({ card, outcome }) => [card, outcome]), [[82, 'merged']]);
  assert.ok(pulledIn(built).includes(83), 'the Coding card is pulled as a redo');
  assert.ok(built.dispatches.started.includes(83), 'its maker is dispatched');
});

/** What a blockers read of the overlapping pulls below settles with: `clear` a blocker closed as completed, `held` an open one. */
const READS = { clear: [{ number: 900, state: 'closed', reason: 'COMPLETED' }], held: [{ number: 900, state: 'open', reason: null }] };

/**
 * Pulls of card 1 through one facts call, as a run's overlapping pulls share one, each stepped by
 * hand: `begin` starts the pull's facts call and waits until its blockers read has begun, `answer`
 * settles that read as `outcomes[pull]` says, or fails it, and `decide` asks L2 for the card.
 */
function overlapping(outcomes) {
  const settling = [];
  const operations = { ...createFakeRepository({ repo: config.repo }).operations, readBlockers: () => {
    settling.push(Promise.withResolvers());
    return settling.at(-1).promise;
  } };
  const facts = factsCall({ config, reads: operations, readsBlockers: true, decide: (item) => nextAction(item, config.kinds, config.epicLabel, { roles: config.roles }) });
  const card = cardIn(1, COLUMNS.ready);
  const pulls = [];
  return {
    begin: async (pull) => {
      pulls[pull] = facts([card]);
      await until(() => settling.length === pull + 1);
    },
    answer: async (pull) => {
      if (outcomes[pull] === 'failed') settling[pull].reject(new Error('the forge refused it'));
      else settling[pull].resolve(READS[outcomes[pull]]);
      await pulls[pull];
    },
    decide: async (pull) => (await pulls[pull])(card).action,
  };
}

/** Every order two pulls' steps can take, each pull's own in order, pull 0's read begun before pull 1's. */
const interleavings = (zero = ['begin', 'answer', 'decide'], one = ['begin', 'answer', 'decide']) => {
  if (zero.length === 0) return [one.map((step) => [step, 1])];
  if (one.length === 0) return [zero.map((step) => [step, 0])];
  return [
    ...interleavings(zero.slice(1), one).map((rest) => [[zero[0], 0], ...rest]),
    ...(zero.length === 3 ? [] : interleavings(zero, one.slice(1)).map((rest) => [[one[0], 1], ...rest])),
  ];
};

// proves R-SCHED-143
test('in every interleaving of two overlapping pulls, a pull takes a card its own blockers read found clear unless a later-begun read had found it held, and its answer then stands', async () => {
  const orders = interleavings();
  assert.equal(orders.length, 10);
  for (const steps of orders) {
    const at = (step, pull) => steps.findIndex(([name, of]) => name === step && of === pull);
    for (const older of ['clear', 'held', 'failed']) {
      for (const newer of ['clear', 'held', 'failed']) {
        const pulls = overlapping([older, newer]);
        const decided = [];
        for (const [step, pull] of steps) {
          const answer = await pulls[step](pull);
          if (step === 'decide') decided[pull] = answer;
        }
        const superseded = newer === 'held' && at('answer', 1) < at('decide', 0);
        const cell = `${older} then ${newer}, ${steps.map((each) => each.join(' ')).join(', ')}`;
        const expected = [older === 'clear' && !superseded ? 'dispatch' : 'blocked', newer === 'clear' ? 'dispatch' : 'blocked'];
        assert.deepEqual(decided, expected, cell);
        // A claim asks again with its pull's facts, whatever a later read has found since.
        assert.deepEqual([await pulls.decide(0), await pulls.decide(1)], expected, `${cell}: asked again`);
      }
    }
  }
});

// proves R-SCHED-143
test('of several blockers reads begun after a pull\'s own, the last begun that answered decides, in whatever order they answered', async () => {
  const chains = [
    [['clear', 'held', 'clear'], 'dispatch'],
    [['clear', 'clear', 'held'], 'blocked'],
    [['clear', 'held', 'failed'], 'blocked'],
    [['clear', 'failed', 'held'], 'blocked'],
    [['clear', 'failed', 'clear'], 'dispatch'],
  ];
  for (const [outcomes, expected] of chains) {
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const pulls = overlapping(outcomes);
      for (const pull of [0, 1, 2]) await pulls.begin(pull);
      for (const pull of order) await pulls.answer(pull);
      assert.equal(await pulls.decide(0), expected, `${outcomes.join(', ')}, answered ${order.join(', ')}`);
    }
  }
});

/**
 * A run with two slots over cards 1 to 4, whose pulls overlap: cards 1 and 2 are held at their
 * makers, 3's blocker is closed as completed and 4's is open. Releasing 1 starts a pull that finds
 * 3 clear and then waits on its read of 4 until `resume`. `third` answers 3's later reads, and
 * `moving` is awaited before 3 first moves.
 */
async function overlappedRun({ third = (read) => read(), moving } = {}) {
  const fake = boardOf([1, 2, 3, 4]);
  const itemOf3 = (await fake.operations.readItems()).find(({ number }) => number === 3).id;
  const items = { ...fake.operations, moveItem: async (id, column) => {
    if (id === itemOf3) await moving;
    return fake.operations.moveItem(id, column);
  } };
  const built = world({ fake, items, cards: [1, 2, 3, 4], concurrency: 2 });
  built.repository.block(3, [closed(903, 'COMPLETED')]);
  built.repository.block(4, [open(904)]);
  const read = built.repository.operations.readBlockers;
  const gate = Promise.withResolvers();
  const reads = { 3: 0, 4: 0 };
  built.repository.operations.readBlockers = async (number) => {
    reads[number] += 1;
    if (number === 4 && reads[4] === 2) await gate.promise;
    return number === 3 && reads[3] > 2 ? third(() => read(3)) : read(number);
  };
  let ended = false;
  const run = built.loop.run();
  run.then(() => { ended = true; }, () => { ended = true; });
  await until(() => built.dispatches.held() === 2);
  built.dispatches.release(1);
  await until(() => reads[4] === 2);
  return {
    built, reads, resume: gate.resolve, ended: () => ended,
    finish: async () => {
      gate.resolve();
      while (!ended) {
        await until(() => ended || built.dispatches.held() > 0);
        built.dispatches.releaseAll();
      }
      await run;
    },
  };
}

// proves R-SCHED-143
test('a pull that read a card\'s blockers clear does not claim it once an overlapping pull\'s later read has found a blocker reopened', async () => {
  const { built, resume, finish } = await overlappedRun();
  try {
    built.repository.block(3, [{ ...open(903), stateReason: 'REOPENED' }]);
    built.dispatches.release(2);
    await until(() => built.decisions.some(({ card, action }) => card === 3 && action.action === 'blocked'));
    assert.ok(!pulledIn(built).includes(3), 'no pull has claimed it yet');
    resume();
  } finally {
    await finish();
  }
  assert.ok(!pulledIn(built).includes(3), 'the older pull claims nothing on its superseded read');
});

// proves R-SCHED-143
test('a claim taken while an overlapping pull\'s read is still unanswered runs on to its maker\'s end once that read finds a blocker reopened', async () => {
  const later = Promise.withResolvers();
  const move = Promise.withResolvers();
  const seen = [];
  const { built, reads, resume, ended, finish } = await overlappedRun({ moving: move.promise, third: async (read) => {
    await later.promise;
    const found = await read();
    seen.push(found[0].state);
    return found;
  } });
  try {
    built.dispatches.release(2);
    await until(() => reads[3] === 3);
    resume();
    await until(() => pulledIn(built).includes(3));
    built.repository.block(3, [{ ...open(903), stateReason: 'REOPENED' }]);
    later.resolve();
    // The later read has found the blocker open before the claim makes its first move.
    await until(() => seen.length > 0);
    assert.deepEqual(seen, ['open']);
    move.resolve();
    await until(() => ended() || built.dispatches.heldNow(3));
    assert.ok(built.dispatches.heldNow(3), 'its maker is dispatched');
  } finally {
    later.resolve();
    move.resolve();
    await finish();
  }
  assert.deepEqual(built.decisions.filter(({ card, action }) => card === 3 && action.action === 'blocked'), [], 'the claim is never answered blocked');
  assert.deepEqual(built.events().filter(({ event, card, exit }) => event === 'dispatch.end' && card === 3 && exit === 0).length, 1, 'its maker ran to its end');
});
