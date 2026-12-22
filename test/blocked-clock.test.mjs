// ABOUTME: Tests that a clock-held run pulls a card within R-SCHED-29's bound of its release from its
// last blocker, and leaves out of that bound each released card R-SCHED-147's table leaves out.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import config from '../rigger.config.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { closerText, seed } from './admission-world.mjs';
import { BLOCKER_READ_FAILURES } from './blockers-world.mjs';
import { START, manualClock, reportWorld } from './clock-report-world.mjs';
import { keptUp, settledIn } from './kept-up-run.mjs';
import { COLUMNS, boardOf, cardIn, positive, readyCard } from './loop-world.mjs';

/** The poll interval `reportWorld` declares, which with reads taking no time on its clock is `R-SCHED-29`'s bound. */
const BOUND = 1000;
/** A report trigger an hour after the clock's start, so no firing falls in these tests. */
const HOUR_AWAY = { hourly: { interval: 3_600_000, anchor: new Date(START).toISOString(), catchUp: 'skip', job: 'report' } };

const drains = (built) => built.l3Events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'drain').length;
/** The clock times at which L3 recorded a pull of card `number`. */
const pullsOf = (built, number) => built.l3Events().filter(({ event, card }) => event === 'pull' && card === number);
const open = (number) => ({ number, state: 'OPEN' });
const completedAt = (number, at) => ({ number, state: 'CLOSED', stateReason: 'COMPLETED', closedAt: new Date(at).toISOString() });

/**
 * A clock-held run over `cards`, card 5 blocked by open #980, idle once its first pull drained, with
 * the clock at `START`. `world` takes any other world option.
 */
async function idle(clock, cards = [readyCard(5)], world = {}) {
  const built = reportWorld(clock, { cards, triggers: HOUR_AWAY, ...world });
  built.repository.block(5, [open(980)]);
  const kept = keptUp(built);
  await positive(() => drains(built) === 1);
  assert.deepEqual(pullsOf(built, 5), [], 'held while its blocker is open');
  return { built, ...kept };
}

/**
 * Stops `built`'s kept-up run, `stop` its stop, once the world settles, as `settles` says, and the
 * test has released each maker held, so the run's settling ends.
 */
async function stopped(built, stop) {
  await positive(() => built.settles());
  built.dispatches.releaseAll();
  await stop();
}

/** Advances `clock` a poll at a time until `at`, so each poll on the way fires and settles. */
async function advanceTo(clock, at) {
  for (let next = clock.now() + BOUND; next <= at; next += BOUND) await clock.advance(next);
  await clock.advance(at);
}

// proves R-SCHED-147
test('a clock-held run pulls a card no later than the bound after its last blocker closed as completed, at the close time the forge shows', async () => {
  const clock = manualClock();
  const { built, stop } = await idle(clock);
  try {
    await clock.advance(START + 300);
    const released = clock.now();
    built.repository.block(5, [completedAt(980, released)]);
    await clock.advance(released + BOUND);
    assert.equal(pullsOf(built, 5).length, 1, 'pulled within the bound of the close');
  } finally {
    await stopped(built, stop);
  }
});

// proves R-SCHED-147
test('a clock-held run pulls a card no later than the bound after the first read that finds its last blocker\'s relationship gone', async () => {
  const clock = manualClock();
  const { built, stop } = await idle(clock);
  try {
    await clock.advance(START + 300);
    built.repository.block(5, []);
    // The next poll, at START + 1000, is the first read to find it gone, and it claims the card.
    await clock.advance(START + BOUND);
    const [pulled] = pullsOf(built, 5);
    assert.ok(pulled, 'pulled at the first read finding the relationship gone');
    assert.equal(built.l3Events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').length, 2, 'that read was the poll after the start\'s pull');
  } finally {
    await stopped(built, stop);
  }
});

// proves R-SCHED-147
test('where a poll\'s read of a released card\'s blockers fails, the bound runs from the next poll whose reads succeed', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    const clock = manualClock();
    const { built, stop } = await idle(clock);
    try {
      const answering = built.repository.operations.readBlockers;
      built.repository.operations.readBlockers = repositoryReads({ repo: config.repo, project: config.board.project }, { send: answer }).readBlockers;
      await clock.advance(START + 300);
      built.repository.block(5, [completedAt(980, clock.now())]);
      await clock.advance(START + BOUND);
      assert.deepEqual(pullsOf(built, 5), [], `${failure}: the failed poll claims nothing`);
      built.repository.operations.readBlockers = answering;
      const succeeds = START + 2 * BOUND;
      await clock.advance(succeeds);
      assert.equal(pullsOf(built, 5).length, 1, `${failure}: pulled at the next poll whose reads succeed`);
    } finally {
      await stopped(built, stop);
    }
  }
});

// proves R-SCHED-147
test('a released card whose start under R-SCHED-29 falls after its release is pulled within the bound of that start', async () => {
  const clock = manualClock();
  const { built, stop } = await idle(clock, [cardIn(5, COLUMNS.done)]);
  try {
    await clock.advance(START + 100);
    built.repository.block(5, [completedAt(980, clock.now())]);
    await clock.advance(START + 1500);
    assert.deepEqual(pullsOf(built, 5), [], 'not in Ready, so not pulled');
    await built.fake.operations.moveItem('item-1', COLUMNS.ready);
    const start = clock.now();
    await clock.advance(start + BOUND);
    assert.equal(pullsOf(built, 5).length, 1, 'pulled within the bound of entering Ready');
  } finally {
    await stopped(built, stop);
  }
});

/**
 * Each out-of-scope row of `### R-SCHED-147`: a clock-held run in which card 5's last blocker
 * closes as completed, and the state the row names keeps a pull from claiming it, so it is not
 * pulled within the bound, nor for three bounds after.
 */
const OUT_OF_SCOPE = {
  'a blocker still holds it': {
    release: (built, at) => built.repository.block(5, [completedAt(980, at), open(981)]),
  },
  'a pull would not claim it, its acceptance refused': {
    cards: () => [{ ...readyCard(5), body: 'Why this matters, and nothing more.' }],
  },
  'R-SCHED-63 keeps it skipped': {
    // The run claims card 5 first, finds its line of work pushed with no pull request, and the
    // board refuses its escalation move, so the run sets it aside in Ready (as set-aside-memory's
    // S5 S2 does).
    world: () => {
      const fake = boardOf([5]);
      return { fake, forge: { branches: ['rigger-5'] }, items: { ...fake.operations, moveItem: async (id, column) => {
        if (column === COLUMNS.owner) throw new Error('the board refused the move');
        return fake.operations.moveItem(id, column);
      } } };
    },
    unblocked: true,
    // Its claim settled, and the poll after it finds nothing else to pull.
    settled: (handed) => settledIn(handed).length === 1,
    before: (built) => built.repository.block(5, [open(980)]),
  },
  'admission is closed': {
    before: (built) => seed(built.directory, 'owner-a1.json', closerText({ reason: 'owner paused claims' })),
  },
  'no slot is free': {
    // Card 4 holds the one slot, its maker held, so the run does not poll.
    cards: () => [readyCard(4), readyCard(5)],
    held: 4,
  },
};

// proves R-SCHED-147
test('each out-of-scope row of R-SCHED-147\'s table leaves a released card unpulled within the bound', async () => {
  for (const [row, { cards = () => [readyCard(5)], world = () => ({}), release, before = () => {}, unblocked = false, held, settled }] of Object.entries(OUT_OF_SCOPE)) {
    const clock = manualClock();
    const built = reportWorld(clock, { cards: cards(), triggers: HOUR_AWAY, concurrency: 1, ...world() });
    if (!unblocked) built.repository.block(5, [open(980)]);
    const { handed, stop } = keptUp(built);
    try {
      if (held !== undefined) await positive(() => built.dispatches.held() === 1);
      else if (settled !== undefined) await positive(() => settled(handed));
      else await positive(() => drains(built) === 1);
      const pulls = pullsOf(built, 5).length;
      assert.equal(pulls, unblocked ? 1 : 0, `${row}: the premise, its claim before the blocker or none`);
      before(built);
      await clock.advance(START + 300);
      const at = clock.now();
      (release ?? ((each) => each.repository.block(5, [completedAt(980, at)])))(built, at);
      await advanceTo(clock, at + 4 * BOUND);
      assert.equal(pullsOf(built, 5).length, pulls, row);
    } finally {
      await stopped(built, stop);
    }
  }
});

// proves R-SCHED-145
test('a clock-held run never claims a blocked card it set aside, nor a blocked card while admission is closed', async () => {
  for (const row of ['R-SCHED-63 keeps it skipped', 'admission is closed']) {
    const { world = () => ({}), before = () => {}, settled } = OUT_OF_SCOPE[row];
    const clock = manualClock();
    const built = reportWorld(clock, { cards: [readyCard(5)], triggers: HOUR_AWAY, concurrency: 1, ...world() });
    if (settled === undefined) built.repository.block(5, [open(980)]);
    const { handed, stop } = keptUp(built);
    try {
      await positive(() => (settled === undefined ? drains(built) === 1 : settled(handed)));
      const pulls = pullsOf(built, 5).length;
      assert.equal(pulls, settled === undefined ? 0 : 1, `${row}: the premise, its claim before the blocker or none`);
      const escalations = () => built.events().filter(({ event }) => /escalat/.test(event)).length;
      const escalated = escalations();
      before(built);
      built.repository.block(5, [open(980)]);
      await advanceTo(clock, START + 4 * BOUND);
      assert.equal(pullsOf(built, 5).length, pulls, row);
      assert.equal(escalations(), escalated, `${row}: no escalation once the blocker holds it`);
    } finally {
      await stopped(built, stop);
    }
  }
});
