// ABOUTME: Controlled proof of what a run does with its other work while a failed read of a dispatch
// is pending, over the real L2 and L3 of `signLoopWorld` and a clock only the test moves.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readGroups } from '../src/execution/groups.mjs';
import { signLoopWorld, signVerbWorld, turn, until } from './process-fixtures.mjs';

/** The most a failure stands after the first failed read began (`ARCHITECTURE.md`, "Signs of an earlier dispatch's process"). */
const BOUND = 55_000;

/** Each process of `world` that works in a directory, as `lsof` lists it. */
function listing({ table, host }, args) {
  const asked = args.includes('-p') ? args[args.indexOf('-p') + 1].split(',').map(Number) : undefined;
  const rows = [...table.values()].filter(({ pid, cwd }) => cwd !== undefined && (asked === undefined || asked.includes(pid)));
  return { status: rows.length > 0 ? 0 : 1, stdout: rows.map(({ pid, cwd }) => `p${pid}\nu${host.uid()}\nn${cwd}\n`).join(''), stderr: '' };
}

/** The world `make` builds from `options`, its pauses held to its clock, which only `advance` moves, and its reads failing while `fails` says so. */
async function heldTime(t, make, options) {
  let world;
  let held;
  let over = false;
  // Registered before the world's own, which waits for the run: from then a pause moves the clock, as the world's do.
  t.after(async () => {
    over = true;
    if (held !== undefined) held.fails = () => false;
    await world?.clock.advance(world.clock.now() + BOUND);
  });
  world = await make(t, options);
  const { pause } = world.host.clock;
  world.host.clock.pause = (delay) => (over ? pause(delay) : world.clock.pause(delay));
  // The table of a running system always lists its first process.
  world.table.set(1, { pid: 1, parent: 0, group: 1, started: 'Thu Oct 29 12:00:00 2026', state: 'S', name: 'launchd', cmd: 'launchd' });
  held = { world, reads: [], fails: () => false };
  world.inject((tool, args) => {
    const failed = held.fails(tool, args);
    held.reads.push({ tool, args, at: world.clock.now(), after: world.events().length, failed });
    if (failed) return { status: 0, stdout: '', stderr: 'the controlled read failed' };
    return tool === world.host.lsof ? listing(world, args) : undefined;
  });
  held.advance = async (by) => {
    for (const to = world.clock.now() + by; world.clock.now() < to;) {
      await world.clock.advance(Math.min(to, world.clock.now() + 250));
      for (let turns = 0; turns < 30; turns += 1) await turn(t);
    }
  };
  held.named = (event, card) => world.events().filter((each) => each.event === event && (card === undefined || each.card === card));
  held.model = (card) => world.models.findLast(({ dispatch }) => dispatch.card === card);
  /** Moves the clock on until `done`, a condition the test names by `what`. */
  held.until = async (done, what) => {
    for (let steps = 0; !done(); steps += 1) {
      assert.ok(steps < 2000, `fixture guard: ${what}: ${JSON.stringify(world.events().slice(-5))}`);
      await held.advance(100);
    }
  };
  /** Waits, with the clock still, for the command of claimed card `card`: real git makes its workspace first, however long that takes. */
  held.starts = (card) => until(() => held.model(card) !== undefined, t);
  return held;
}

/** Whether a read is one of card 10's group, or of descendant `pid`'s start time. */
const ofGroup = (held) => (_tool, args) => args.includes('-g') && args.includes(String(held.model(10).group));
const ofStart = (held) => (_tool, args) => args[0] === '-p' && args[1].split(',').includes(String(held.model(10).escaped)) && args.at(-1) === 'pid=,lstart=';

/** Cards 10 and 11 running, with 12 ready, and card 10's command ended with exit 3 as `fails(held)` begins. */
async function waitingOnTen(t, fails) {
  const held = await heldTime(t, signLoopWorld, { numbers: [10, 11, 12, 13], concurrency: 2 });
  const { world } = held;
  const running = world.start();
  running.catch(() => {});
  await until(() => world.models.length === 2 || world.completed(), t);
  await turn(t);
  held.fails = fails(held);
  held.model(10).finish(3);
  await held.until(() => held.reads.some(({ failed }) => failed), 'no read failed');
  return { world, held, running, from: held.reads.find(({ failed }) => failed).at };
}

// The defects: a wait that holds up every other card, and one read again only once.
// Part of R-STATE-41, which #2106 completes.
test('while a dispatch\'s reads fail for 30 s and then succeed, the run claims another Ready card, and no sign stands', { timeout: 60_000 }, async (t) => {
  const { world, held, from } = await waitingOnTen(t, ofGroup);
  await held.until(() => { held.model(11).finish(3); return held.named('pull', 12).length > 0; }, 'card 12 was not claimed');
  assert.equal(held.named('dispatch.end', 10).length, 0, 'the premise: card 10 still waits');
  await held.starts(12);
  await held.until(() => world.clock.now() >= from + 30_000, 'the time did not pass');
  assert.ok(held.reads.filter(({ failed }) => failed).length > 2);
  assert.equal(held.named('dispatch.end', 10).length, 0);
  held.fails = () => false;
  await held.until(() => held.named('dispatch.end', 10).length === 1, 'card 10 did not settle');
  assert.ok(world.clock.now() < from + 33_000);
  assert.deepEqual(held.named('sign.stopped'), []);
  assert.equal(world.completed(), false, 'the run ended');
});

// The defect: a sign no read is needed for, held back with the pending failure beside it.
// Part of R-STATE-41, which #2106 completes.
test('a process past the bound on its kill, or that Rigger may not signal, stops the run claiming from then, with a failed read still pending', { timeout: 60_000 }, async (t) => {
  for (const how of ['outlives', 'refuses']) await t.test(how, async (t) => {
    const { world, held, from } = await waitingOnTen(t, (held) => { world10(held)[how] = true; return ofGroup(held); });
    await held.until(() => world.clock.now() >= from + 11_000, 'the time did not pass');
    held.model(11).finish(3);
    await held.until(() => world.clock.now() >= from + BOUND - 500, 'the time did not pass');
    assert.equal(held.named('dispatch.end', 10).length, 0, 'the premise: the failure is still pending');
    assert.equal(held.named('dispatch.end', 11).length, 1, 'the premise: a slot is free');
    assert.deepEqual(held.named('pull').map(({ card }) => card), [10, 11], 'a card was claimed beside the sign');
  });
  await t.test('refuses, found in its directory by a later read, with the read of its start time failing', async (t) => {
    const pid = 900_000_070;
    let dated = 0;
    const { world, held, from } = await waitingOnTen(t, (held) => {
      const { cwd } = held.model(10).options;
      return (tool, args) => {
        // A later read begins with the group's start times.
        if (args.at(-1) === 'pid=,stat=,lstart=' && !held.world.table.has(pid)) held.world.table.set(pid, { pid, parent: 1, group: pid, started: 'Thu Oct 29 12:00:00 2026', state: 'S', name: 'controlled', cmd: 'controlled', cwd, refuses: true });
        return ofGroup(held)(tool, args) || (args.at(-1) === 'pid=,lstart=' && args[1] === String(pid) && (dated += 1) > 0);
      };
    });
    await held.until(() => world.clock.now() >= from + 11_000, 'the time did not pass');
    assert.ok(world.signals.some(({ target, name }) => target === pid && name === 'SIGSTOP') && dated > 0, 'the premise: the stop was refused, and the read of its start time failed');
    held.model(11).finish(3);
    await held.until(() => world.clock.now() >= from + BOUND - 500, 'the time did not pass');
    assert.equal(held.named('dispatch.end', 10).length, 0, 'the premise: the failure is still pending');
    assert.equal(held.named('dispatch.end', 11).length, 1, 'the premise: a slot is free');
    assert.deepEqual(held.named('pull').map(({ card }) => card), [10, 11], 'a card was claimed beside the sign');
  });
  await t.test('refuses, found in its directory by a later read, as the read of its start time hangs', async (t) => {
    const { world, held } = await waitingOnTen(t, ofGroup);
    const pid = 900_000_070;
    const { cwd } = held.model(10).options;
    let release;
    const { execFile } = world.host;
    world.host.execFile = (tool, args, options, done) => {
      if (release !== undefined || args.at(-1) !== 'pid=,lstart=' || args[1] !== String(pid)) return execFile(tool, args, options, done);
      release = () => done(new Error('the read was given up'), '', '');
      return { stdout: { destroy() {} }, stderr: { destroy() {} } };
    };
    held.fails = (tool, args) => {
      if (args.at(-1) === 'pid=,stat=,lstart=' && !world.table.has(pid)) world.table.set(pid, { pid, parent: 1, group: pid, started: 'Thu Oct 29 12:00:00 2026', state: 'S', name: 'controlled', cmd: 'controlled', cwd, refuses: true });
      return ofGroup(held)(tool, args);
    };
    await held.until(() => release !== undefined, 'no read of its start time was made');
    assert.ok(world.signals.some(({ target, name }) => target === pid && name === 'SIGSTOP'), 'the premise: the stop was refused');
    held.model(11).finish(3);
    await held.advance(4000);
    assert.equal(held.named('dispatch.end', 11).length, 1, 'the premise: a slot is free');
    assert.deepEqual(held.named('pull').map(({ card }) => card), [10, 11], 'a card was claimed beside the sign');
    release();
  });
});
const world10 = (held) => held.model(10).table.get(held.model(10).escaped);

// The defects: a start time a pass cannot read taken as a sign of its own, and an event of it from every pass.
// Part of R-STATE-41, which #2106 completes.
test('two passes that cannot read a live descendant\'s start time, and one that can, leave no sign and one event', { timeout: 60_000 }, async (t) => {
  const { world, held } = await waitingOnTen(t, ofStart);
  const { escaped } = held.model(10);
  await held.until(() => { held.model(11).finish(3); return held.named('pull', 12).length > 0; }, 'card 12 was not claimed');
  const passes = () => held.reads.filter(({ args, failed }) => failed && args.at(-1) === 'pid=,lstart=').length;
  await held.until(() => passes() >= 3, 'two passes were not made');
  assert.equal(world.table.get(escaped)?.state, 'S', 'the premise: the descendant is alive');
  held.fails = () => false;
  await held.until(() => held.named('dispatch.end', 10).length === 1, 'card 10 did not settle');
  assert.equal(world.events().filter(({ event, pid }) => event.endsWith('.unended') && pid === escaped).length, 1);
  assert.notEqual(world.table.get(escaped)?.state, 'S', 'the descendant was left running');
  assert.deepEqual(held.named('sign.stopped'), []);
});

// The defects: a card's next step beginning in a directory a pass still reads, and an attempt counted, or lost, for the wait.
// Part of R-STATE-42, whose own test is in test/failed-read.test.mjs.
test('a card whose failed read was settled goes on as one with no failed read, its next dispatch after the last read of the one before', { timeout: 60_000 }, async (t) => {
  const came = [];
  for (const fails of [false, true]) await t.test(fails ? 'a failed read' : 'none', async (t) => {
    const held = await heldTime(t, signLoopWorld, { numbers: [10] });
    const { world } = held;
    world.start().catch(() => {});
    await until(() => world.models.length === 1 || world.completed(), t);
    await turn(t);
    world.open(10);
    const [maker] = world.models;
    if (fails) held.fails = ofGroup(held);
    maker.finish(0);
    if (fails) {
      await held.advance(20_000);
      assert.ok(held.reads.filter(({ failed }) => failed).length > 2, 'the premise: the read went on failing');
      assert.equal(world.models.length, 1, 'the next dispatch began beside the failed read');
      held.fails = () => false;
    }
    await held.until(() => world.models.length === 2, 'no judge ran');
    const starts = held.named('dispatch.start');
    assert.equal(starts.length, 2);
    const last = held.reads.findLast(({ args }) => args.some((each) => each.split(',').some((pid) => [maker.group, maker.escaped].includes(Number(pid)))));
    assert.ok(last.after <= world.events().findIndex(({ event, dispatch }) => event === 'dispatch.start' && dispatch === starts[1].dispatch), 'the maker\'s dispatch was read after the judge began');
    came.push(world.events().filter(({ layer }) => layer !== 'L0').map(({ event, card, attempt, from, to, exit, role }) => ({ event, card, attempt, from, to, exit, role })));
  });
  assert.deepEqual(came[1], came[0]);
});

// The defect: a failure that stands as its command runs ending that command, or claimed past, or unnamed.
// proves R-STATE-40, R-STATE-46
test('a failure that stands while its command runs has the run claim nothing, let the command end, and exit non-zero naming the read', { timeout: 60_000 }, async (t) => {
  const held = await heldTime(t, signVerbWorld, { numbers: [10, 11, 12, 13], concurrency: 2 });
  const { world } = held;
  const running = world.startVerb();
  await until(() => world.models.length === 2 || world.verbEnded(), t);
  await turn(t);
  held.fails = (_tool, args) => args.includes('-A') && args.at(-1).includes('ppid=');
  // Card 12 starts 30 s on, so its own failure has not stood when card 10's does.
  await held.advance(30_000);
  held.model(11).finish(3);
  await held.until(() => held.named('pull', 12).length > 0, 'card 12 was not claimed while the failures were pending');
  await held.starts(12);
  await held.advance(BOUND - 28_000);
  held.model(12).finish(3);
  await held.until(() => held.named('dispatch.end', 12).length === 1, 'card 12 did not end');
  assert.deepEqual(readGroups(world.state).map(({ card }) => card), [10], 'the premise: only card 10 has a sign');
  await held.advance(5000);
  assert.deepEqual([world.verbEnded(), held.model(10).host.spawn().signalCode, held.named('dispatch.end', 10).length], [false, null, 0], 'the command was not let run');
  assert.deepEqual(held.named('pull').map(({ card }) => card), [10, 11, 12], 'another card was claimed');
  assert.equal(world.signals.some(({ target }) => target === -held.model(10).group), false);
  held.model(10).finish(0);
  await held.until(() => world.verbEnded(), 'the run did not end');
  const result = await running;
  assert.equal(result.code, 1);
  assert.match(result.text, /the controlled read failed/);
  const [stopped] = held.named('sign.stopped');
  assert.ok(stopped.signs.some(({ kind, dispatch, reason }) => kind === 'read' && dispatch === held.model(10).dispatch.dispatch && /the controlled read failed/.test(reason)), JSON.stringify(stopped));
});
