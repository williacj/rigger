// ABOUTME: Tests what a run claims and writes, and what `rigger plan` reports, for a blocked Ready
// card a clock-held run set aside, or that closed or unreadable admission reaches, alone and
// carrying a hand label: the last two rows of R-SCHED-145's table and its second step.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import config from '../rigger.config.mjs';
import { closerText, seed } from './admission-world.mjs';
import { entriesOf } from './blockers-world.mjs';
import { START, manualClock, reportWorld } from './clock-report-world.mjs';
import { ADMITTED, CONSUMER, UNREADABLE, card, planWorld, pulled } from './in-process-entry.mjs';
import { keptUp, settledIn } from './kept-up-run.mjs';
import { COLUMNS, boardOf, controlledWorld, drive, positive, readyCard } from './loop-world.mjs';

/** The poll interval `reportWorld` declares. */
const BOUND = 1000;
/** A report trigger an hour after the clock's start, so no firing falls in these tests. */
const HOUR_AWAY = { hourly: { interval: 3_600_000, anchor: new Date(START).toISOString(), catchUp: 'skip', job: 'report' } };
const HAND_LABELS = ['by-hand'];
const HAND = 'it carries the hand label `by-hand`, which marks work a person does';
const HANDED = ['type:change', 'by-hand'];

const open = (number) => ({ number, state: 'OPEN' });
const completedAt = (number, at) => ({ number, state: 'CLOSED', stateReason: 'COMPLETED', closedAt: new Date(at).toISOString() });
/** The L3 pull events of card `number` so far. */
const pullsOf = (built, number) => built.l3Events().filter(({ event, card: pulledCard }) => event === 'pull' && pulledCard === number);
const pollsIn = (built) => built.l3Events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').length;

/** What `build` makes, under this repository's config declaring the hand label `by-hand`, as a consumer's config may. */
function withHandLabels(build) {
  const had = Object.hasOwn(config, 'handLabels');
  const former = config.handLabels;
  config.handLabels = HAND_LABELS;
  try {
    return build();
  } finally {
    if (had) config.handLabels = former;
    else delete config.handLabels;
  }
}

/**
 * `rigger plan` over Ready cards `cards`, each `[number, labels]` and blocked by open #900, the forge
 * holding `branches`, under a config declaring the hand label `by-hand`, after `prepare` has
 * prepared its state directory's admission.
 */
async function planOf(cards, { branches = [], prepare = () => {} } = {}) {
  const source = `export default ${JSON.stringify({ ...CONSUMER, handLabels: HAND_LABELS })};\n`;
  const issues = cards.map(([number, labels]) => ({ number, title: `Card ${number}`, body: ADMITTED, labels, blockedBy: [open(900)] }));
  const world = planWorld({ items: cards.map(([number, labels]) => card(number, 'Ready', { labels })) }, { held: { issues, branches }, source });
  prepare(world.state);
  return world.run();
}

/** Every write the board and the repository were sent from `from` on, `from` as `writesOf` answered it. */
const writesOf = (built) => ({ board: built.fake.writes().length, repository: built.repository.writes().length });
const writtenSince = (built, from) => ({ board: built.fake.writes().slice(from.board), repository: built.repository.writes().slice(from.repository) });

// proves R-SCHED-145
test('a clock-held run claims and writes nothing for a Ready card it set aside while a blocker holds it, alone or carrying a hand label, through polls and after the blocker releases it, and plan reports it blocked', async () => {
  for (const hand of [false, true]) {
    const cell = hand ? 'with a hand label' : 'alone';
    const clock = manualClock();
    const fake = boardOf([5]);
    // The run claims card 5, finds its line of work pushed with no pull request, and the board
    // refuses its escalation move, so the run sets it aside in Ready (`R-SCHED-63`).
    const built = withHandLabels(() => reportWorld(clock, {
      cards: [5], concurrency: 1, triggers: HOUR_AWAY, fake, forge: { branches: ['rigger-5'] },
      items: { ...fake.operations, moveItem: async (id, column) => {
        if (column === COLUMNS.owner) throw new Error('the board refused the move');
        return fake.operations.moveItem(id, column);
      } },
    }));
    const { handed, stop } = keptUp(built);
    try {
      await positive(() => settledIn(handed).length === 1);
      assert.equal(pullsOf(built, 5).length, 1, `${cell}: the premise, its claim before the blocker`);
      const from = writesOf(built);
      built.repository.block(5, [open(980)]);
      if (hand) fake.setIssueLabels(config.repo, 5, HANDED);
      const polled = pollsIn(built);
      await clock.advance(START + BOUND);
      await clock.advance(START + 2 * BOUND);
      assert.ok(pollsIn(built) >= polled + 2, `${cell}: the blocker held through two polls`);
      assert.equal(pullsOf(built, 5).length, 1, `${cell}: no claim while the skip and the blocker hold it`);
      // The blocker releases it; the skip alone still keeps it.
      built.repository.block(5, [completedAt(980, clock.now())]);
      await clock.advance(START + 3 * BOUND);
      await clock.advance(START + 4 * BOUND);
      assert.equal(pullsOf(built, 5).length, 1, `${cell}: the skip keeps it once the blocker releases it`);
      assert.deepEqual(writtenSince(built, from), { board: [], repository: [] }, `${cell}: no write`);
    } finally {
      await positive(() => built.settles());
      built.dispatches.releaseAll();
      await stop();
    }
    // `plan` reads no run's memory: it reports the board as the forge holds it, the card blocked.
    const ran = await planOf([[5, hand ? HANDED : ['type:change']]], { branches: ['rigger-5'] });
    assert.deepEqual(entriesOf(ran.text, 5), hand
      ? [['refuse', HAND], ['blocked', '#900']]
      : [['pull', 'escalate ambiguous'], ['refuse', 'the forge holds its line of work, rigger-5, so its work would not start from the beginning'], ['blocked', '#900']], `${cell}: ${ran.text}`);
  }
});

// proves R-SCHED-145
test('closed or unreadable admission and a blocker each keep a pull from claiming or writing to a Ready card, alone or carrying a hand label, and plan reports the card blocked in that state', async () => {
  const states = [
    ['closed', (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }))],
    ['unreadable', UNREADABLE[0].make],
  ];
  for (const [admission, prepare] of states) {
    const fake = boardOf([readyCard(1), { ...readyCard(2), labels: HANDED }]);
    const built = withHandLabels(() => controlledWorld({ fake, cards: [1, 2], concurrency: 2 }));
    for (const number of [1, 2]) built.repository.block(number, [open(900)]);
    prepare(built.directory);
    // An unreadable admission fails the pull that reads it (`R-SCHED-18`), so the run may end failed.
    await drive(built).catch(() => {});
    assert.deepEqual([...pullsOf(built, 1), ...pullsOf(built, 2)], [], `${admission}: no claim while blocked`);
    // Card 1's blocker releases it; admission alone still keeps it.
    built.repository.block(1, [completedAt(900, Date.parse('2026-12-22T10:00:00Z'))]);
    await drive(built).catch(() => {});
    assert.deepEqual([...pullsOf(built, 1), ...pullsOf(built, 2)], [], `${admission}: no claim once admission alone holds card 1`);
    assert.deepEqual(built.dispatches.started, [], `${admission}: no work`);
    assert.deepEqual(writtenSince(built, { board: 0, repository: 0 }), { board: [], repository: [] }, `${admission}: no write`);

    const ran = await planOf([[1, ['type:change']], [2, HANDED]], { prepare });
    assert.deepEqual(entriesOf(ran.text, 1), [['blocked', '#900']], `${admission}: ${ran.text}`);
    assert.deepEqual(entriesOf(ran.text, 2), [['refuse', HAND], ['blocked', '#900']], `${admission}: ${ran.text}`);
    assert.deepEqual(pulled(ran.text), [], `${admission}: ${ran.text}`);
  }
});
