// ABOUTME: Tests the polls a `run` with no clock trigger makes while it holds a claim and a slot
// is free: what they claim, when they read nothing, when the run ends, and what the verb prints.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { boardOf, cardIn, COLUMNS, controlledWorld, handleOn, oneTurn, positive, settledOf, turnWait } from './loop-world.mjs';
import { START, manualClock, reportWorld } from './clock-report-world.mjs';
import { keptUpRunVerb } from './kept-up-verb-world.mjs';
import { BACKSTOP } from './process-fixtures.mjs';
import { closerText, seed } from './admission-world.mjs';
import { card } from './verb-consumer.mjs';
import { run as runVerb } from '../src/cli/run.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';

/** A loop world at two slots on `clock`, declaring a poll of 1000 ms and no clock trigger. */
const polling = (clock, options = {}) => reportWorld(clock, { triggers: {}, concurrency: 2, ...options });

/** How many pull triggers L3 has recorded in `built`. */
const pulls = (built) => built.l3Events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').length;

/** The cards L3 has recorded a pull event for, in order. */
const claimed = (built) => built.l3Events().filter(({ event }) => event === 'pull').map(({ card }) => card);

/** `fake`'s handle, counting each priority read in `reads`, and failing the next one while `broken.next` holds. */
function counted(fake, broken = {}) {
  const handle = handleOn(fake);
  const reads = { count: 0 };
  return { reads, board: { ...handle, readPriority: async (...args) => {
    reads.count += 1;
    if (broken.next) { broken.next = false; throw new Error('the priority read failed'); }
    return handle.readPriority(...args);
  } } };
}

/** A world option: card `number`'s maker exits 1 and opens nothing, so nothing is left to pull for it. */
const failing = (number) => ({ fresh: false, answer: (card) => ({ exit: card.number === number ? 1 : 0, output: '' }) });

/** Releases every held maker of `built` until `running` has settled, and answers it. */
async function finish(built, running) {
  const ended = settledOf(running);
  await positive(() => { built.dispatches.releaseAll(); return ended(); }, BACKSTOP);
  return running;
}

// proves R-SCHED-6
test('a card that moves to Ready while the other card runs is claimed at the next poll, before that card ends', async () => {
  const clock = manualClock();
  const built = polling(clock, { cards: [1, cardIn(5, COLUMNS.done)] });
  const running = built.loop.run();
  try {
    await positive(() => built.dispatches.held() === 1);
    await built.fake.operations.moveItem('item-2', COLUMNS.ready);
    await clock.advance(START + 1000);
    assert.deepEqual(claimed(built), [1, 5]);
    await positive(() => built.dispatches.held() === 2);
    assert.deepEqual(built.dispatches.holding(), [1, 5], 'card #1 still runs');
    const ended = settledOf(running);
    built.dispatches.release(1);
    await positive(() => built.l3Events().some(({ event, card }) => event === 'slot.release' && card === 1), BACKSTOP);
    await oneTurn();
    await turnWait(() => built.settles());
    assert.equal(ended(), false, 'the run waits for card #5, which its poll claimed');
  } finally {
    await finish(built, running);
  }
});

// proves R-SCHED-6
test('a card left unclaimed by a read that failed at a slot release is claimed at a later poll, before the other card ends', async () => {
  const clock = manualClock();
  const fake = boardOf([1, 2, 3]);
  const broken = {};
  const { board } = counted(fake, broken);
  const built = polling(clock, { fake, board, ...failing(2) });
  const running = built.loop.run();
  running.catch(() => {});
  try {
    await positive(() => built.dispatches.held() === 2);
    broken.next = true;
    built.dispatches.release(2);
    await positive(() => !broken.next);
    await oneTurn();
    await turnWait(() => built.settles());
    assert.deepEqual(claimed(built), [1, 2], 'the failed pull claimed nothing');
    await clock.advance(START + 1000);
    assert.deepEqual(claimed(built), [1, 2, 3]);
    await positive(() => built.dispatches.holding().includes(3));
    assert.ok(built.dispatches.heldNow(1), 'card #1 still runs');
  } finally {
    await finish(built, running).catch(() => {});
  }
});

test('a run begins no pull while every slot is full', async () => {
  const clock = manualClock();
  const fake = boardOf([1, 2]);
  const { board, reads } = counted(fake);
  const built = polling(clock, { fake, board });
  const running = built.loop.run();
  try {
    await positive(() => built.dispatches.held() === 2);
    for (const at of [1000, 2000, 3000]) await clock.advance(START + at);
    assert.equal(pulls(built), 1);
    assert.equal(reads.count, 1);
  } finally {
    await finish(built, running);
  }
});

test('a poll that comes due with a slot free, and waits its turn behind a pull that fills the last slot, reads nothing and records no trigger', async () => {
  const clock = manualClock();
  const fake = boardOf([1, 2, 3]);
  const { board, reads } = counted(fake);
  const built = polling(clock, { fake, board, ...failing(2) });
  const running = built.loop.run();
  try {
    await positive(() => built.dispatches.held() === 2);
    const release = fake.holdNextRead();
    built.dispatches.release(2);
    await positive(() => pulls(built) === 2);
    const advancing = clock.advance(START + 1000);
    release();
    await advancing;
    await oneTurn();
    await turnWait(() => built.settles());
    assert.deepEqual(claimed(built), [1, 2, 3], 'the release filled the last slot');
    assert.equal(pulls(built), 2, 'the poll recorded no trigger');
    assert.equal(reads.count, 2, 'the poll read nothing');
  } finally {
    await finish(built, running);
  }
});

// proves R-OPTION-1
test('with no clock.poll, a run begins a pull only at its start and at each slot release', async () => {
  const clock = manualClock();
  const built = controlledWorld({ cards: [1, cardIn(5, COLUMNS.done)], concurrency: 2, clock });
  const running = built.loop.run();
  try {
    await positive(() => built.dispatches.held() === 1);
    await built.fake.operations.moveItem('item-2', COLUMNS.ready);
    for (const at of [1000, 2000, 3000]) await clock.advance(START + at);
    assert.equal(pulls(built), 1);
    built.dispatches.release(1);
    await positive(() => built.dispatches.holding().includes(5), BACKSTOP);
    const releases = built.l3Events().filter(({ event }) => event === 'slot.release').length;
    assert.equal(pulls(built), 1 + releases, 'the start\'s pull, and one for each release');
  } finally {
    await finish(built, running);
  }
});

test('the last card ending while a poll reads, with nothing left to pull, ends the run once the read ends', async () => {
  const clock = manualClock();
  const built = polling(clock, { cards: [1], ...failing(1) });
  const running = built.loop.run();
  const ended = settledOf(running);
  await positive(() => built.dispatches.held() === 1);
  const release = built.fake.holdNextRead();
  try {
    const advancing = clock.advance(START + 1000);
    await oneTurn();
    assert.equal(pulls(built), 2, 'the poll is reading');
    built.dispatches.release(1);
    await positive(() => built.l3Events().some(({ event }) => event === 'slot.release'), BACKSTOP);
    assert.equal(ended(), false, 'the run waits for the read in flight');
    release();
    await advancing;
    await positive(ended, BACKSTOP);
    assert.deepEqual((await running).map(({ card }) => card), [1]);
    assert.equal(clock.pending(), 0, 'no timer is left');
  } finally {
    release();
    built.dispatches.releaseAll();
    await running;
  }
});

test('the last card ending with nothing left to pull ends the run without waiting for the next poll', async () => {
  const clock = manualClock();
  const built = polling(clock, { cards: [1] });
  const running = built.loop.run();
  const ended = settledOf(running);
  await positive(() => built.dispatches.held() === 1);
  built.dispatches.release(1);
  await positive(ended, BACKSTOP);
  assert.equal(clock.now(), START);
  assert.equal(clock.pending(), 0, 'no timer is left');
});

// proves R-SCHED-3
test('admission closed while a poll reads leaves the poll claiming nothing', async () => {
  const clock = manualClock();
  const built = polling(clock, { cards: [1, cardIn(5, COLUMNS.done)] });
  const running = built.loop.run();
  running.catch(() => {});
  let release = () => {};
  try {
    await positive(() => built.dispatches.held() === 1);
    await built.fake.operations.moveItem('item-2', COLUMNS.ready);
    release = built.fake.holdNextRead();
    const advancing = clock.advance(START + 1000);
    await oneTurn();
    assert.equal(pulls(built), 2, 'the poll is reading');
    seed(built.directory, 'owner-a1.json', closerText({ reason: 'owner paused claims' }));
    release();
    await advancing;
    assert.deepEqual(claimed(built), [1]);
  } finally {
    release();
    await finish(built, running).catch(() => {});
  }
});

/**
 * The `run` verb over card #10, in work at two slots with a poll of 1000 ms and no clock trigger,
 * its `send` wrapped by `wrap` where given. Answers the world once card #10's maker holds.
 */
async function pollingVerb(clock, wrap = (send) => send) {
  // Its maker exits 1, so no judge is dispatched once it ends.
  const plan = { 10: { engineer: { hold: true, exit: 1 } } };
  const built = keptUpRunVerb({ items: [card(10, 'Ready')], plan, clock, triggers: {}, concurrency: 2, verb: (options) => runVerb({ ...options, send: wrap(options.send) }) });
  let answered = false;
  built.running.then(() => { answered = true; }, () => { answered = true; });
  await positive(() => built.agent.held(10) || answered, BACKSTOP);
  if (answered) throw new Error(`the verb ended before its maker held: ${JSON.stringify(await built.running)}`);
  const stream = () => (fs.existsSync(streamPath(`${built.consumer}/.rigger`)) ? readEvents(`${built.consumer}/.rigger`) : []);
  return { ...built, pulls: () => stream().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').length };
}

test('two read failures that differ, each met at three polls, are each printed once', async () => {
  const clock = manualClock();
  let failing;
  const met = [];
  const built = await pollingVerb(clock, (send) => async (command, args, ...rest) => {
    if (failing === undefined || !args[3]?.startsWith('query=query { repositoryOwner(')) return send(command, args, ...rest);
    met.push(failing);
    return { status: 1, stdout: '', stderr: `${failing}\n` };
  });
  try {
    let at = START;
    for (const failure of ['alpha outage', 'beta outage']) {
      failing = failure;
      for (let poll = 0; poll < 3; poll += 1) await clock.advance(at += 1000);
    }
    failing = undefined;
    assert.deepEqual(['alpha outage', 'beta outage'].map((failure) => met.filter((each) => each === failure).length >= 3), [true, true]);
    built.agent.release(10, 'engineer');
    const { text } = await built.running;
    const lines = text.split('\n');
    for (const failure of ['alpha outage', 'beta outage']) assert.equal(lines.filter((line) => line.includes(failure)).length, 1, text);
  } finally {
    await built.ended();
  }
});

for (const closed of [false, true]) {
  test(`a poll that finds nothing to pull, with admission ${closed ? 'closed and opened again before the last pull' : 'open'}, prints no line of the board or of a closer`, async () => {
    const clock = manualClock();
    const built = await pollingVerb(clock);
    try {
      if (closed) seed(`${built.consumer}/.rigger`, 'owner-a1.json', closerText({ reason: 'owner paused claims' }));
      await clock.advance(START + 1000);
      assert.equal(built.pulls(), 2, 'the poll ran');
      if (closed) fs.rmSync(`${built.consumer}/.rigger/admission/owner-a1.json`);
      built.agent.release(10, 'engineer');
      const { text } = await built.running;
      assert.match(text, /claimed #10/);
      assert.doesNotMatch(text, /admission|owner paused|pullable|holds no|as its first poll/, text);
    } finally {
      await built.ended();
    }
  });
}
