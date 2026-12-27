// ABOUTME: Controlled proof of when a later whole-table read settles a failed one, which leaves a sign
// that stops the run only where none did, over the injected process table and clock of `trackerWorld`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

import { addGroup, entrySigns, readGroups, settleGroup } from '../src/execution/groups.mjs';
import { dispatch, endRecordedGroups } from '../src/execution/run.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { manualClock } from './clock-report-world.mjs';
import { exitCleanup } from './exit-cleanup-listener.mjs';
import { signLoopWorld, trackerWorld, turn, until } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** The columns of the tracker's read of the whole table, which no other read asks for together. */
const isWhole = (args) => args.includes('-A') && args.at(-1) === 'pid=,ppid=,pgid=,lstart=';

/** A read that never answers, so it ends at L0's deadline for it. */
const HANGS = { hold() {} };

/** Each way a read of the whole table fails, as `run` in `src/substrate/process.mjs` documents `ps` and Node reporting it. */
const FAILURES = {
  'passes its deadline': HANGS,
  'ps ends with a failure': { error: Object.assign(new Error('ps failed'), { code: 2 }), stdout: '', stderr: '' },
  'ps writes to standard error': { status: 0, stdout: '', stderr: 'ps: the kernel table could not be read' },
  'it cannot start': { error: Object.assign(new Error('spawn /controlled/ps ENOENT'), { code: 'ENOENT' }), stdout: '', stderr: '' },
  'its output cannot be parsed': { status: 0, stdout: 'not a process row\n', stderr: '' },
};
const FAILS = FAILURES['ps writes to standard error'];
const failing = (reason) => ({ status: 0, stdout: '', stderr: reason });

/**
 * `count` dispatches of L1 over one process table, clock and record. `answers` holds what the next
 * whole-table reads answer, in order, `undefined` for the table as it stands, as every later read
 * does. `wholes` holds when each began. `fail` answers any other read.
 */
function settlingWorld(t, { count = 1, timeout = 600_000 } = {}) {
  const clock = manualClock(0);
  const table = new Map();
  const worlds = Array.from({ length: count }, (_, at) => trackerWorld(clock, 900_000_010 + 100 * at, table));
  const [first] = worlds;
  const root = realpathSync.native(temporaryDirectory('rigger-settlement-', { context: t }));
  const state = join(root, 'state');
  mkdirSync(state);
  const events = [];
  const sink = { emitter: (context) => ({ emit: (event, fields) => events.push({ ...context, event, ...fields }) }) };
  const world = { clock, table, worlds, state, events, answers: [], wholes: [], fail: () => undefined, groupKills: new Map() };
  first.inject((tool, args) => {
    if (!isWhole(args)) return world.fail(tool, args);
    world.wholes.push(clock.now());
    return world.answers.shift();
  });
  let spawned = 0;
  const host = { ...first.host,
    spawn: () => worlds[spawned++].host.spawn(),
    signal(target, name) {
      const owner = worlds.find(({ group }) => Math.abs(target) >= group && Math.abs(target) < group + 100);
      if (target === -owner.group && name === 'SIGKILL' && !world.groupKills.has(owner.group)) world.groupKills.set(owner.group, clock.now());
      return owner.host.signal(target, name);
    },
  };
  const runs = [];
  let settled = 0;
  world.workspaces = [];
  world.start = async (stopping) => {
    const at = runs.length;
    const workspace = join(root, `work-${at}`);
    mkdirSync(workspace);
    world.workspaces.push(workspace);
    const running = dispatch({ stopping, id: `d-${at}`, card: 2104, directory: state, sink, command: '/controlled/command', args: [], cwd: workspace, workspace, env: {}, timeout, host, clock: clock.now });
    running.then(() => {}, () => {}).then(() => { settled += 1; });
    runs.push(running);
    await turn(t);
  };
  // The clock's own wait on a timer's read is not awaited, since a read held here outlasts it.
  world.advance = async (by) => { clock.advance(clock.now() + by); await turn(t); };
  /** Runs the injected clock on until every dispatch started has settled. */
  world.ended = async () => {
    for (let step = 0; settled < runs.length; step += 1) {
      assert.ok(step < 4000, 'fixture guard: a dispatch did not settle');
      await turn(t);
      if (settled < runs.length) await world.advance(50);
    }
    return Promise.allSettled(runs);
  };
  /** A child of `owner`'s group that no read has shown yet, in a group of its own. */
  world.leaves = (owner = first) => {
    const pid = owner.group + 50;
    table.set(pid, { ...table.get(owner.escaped), pid, parent: owner.group + 1, group: pid, state: 'S' });
    return pid;
  };
  world.isEnded = (pid) => table.get(pid).state === 'Z';
  /** The signs the record holds, by what each names. */
  world.signs = () => entrySigns(readGroups(state)).map(({ kind, reason, ...names }) => ({ kind, ...names }));
  world.unread = (id = 'd-0') => events.filter((each) => each.event === 'descendants.unread' && each.dispatch === id);
  t.after(async () => {
    world.answers = [];
    world.fail = () => undefined;
    for (const each of worlds) each.finish();
    await world.ended();
  });
  return world;
}

const dispatchSign = (at = 0) => ({ kind: 'read', dispatch: `d-${at}` });
const lsofFails = (tool) => (tool === '/controlled/lsof' ? failing('lsof: controlled failure') : undefined);

// The defect: one failed read marks a running dispatch for good, so the run ends though every later read answered.
// Part of R-STATE-44, which it alone does not prove.
test('run claims the next card after a dispatch during which one whole-table read failed and a later one succeeded', { timeout: 60_000 }, async (t) => {
  for (const [way, failure] of Object.entries(FAILURES)) await t.test(way, async (t) => {
    const world = await signLoopWorld(t);
    const running = world.start();
    await until(() => world.models.length === 1 || world.completed(), t);
    await turn(t);
    const answers = [failure];
    let failedReads = 0;
    let goodReads = 0;
    world.inject((_tool, args) => {
      if (!isWhole(args)) return undefined;
      if (answers.length === 0) { goodReads += 1; return undefined; }
      failedReads += 1;
      return answers.shift();
    });
    for (let second = 0; goodReads === 0 && second < 10; second += 1) { world.clock.advance(world.clock.now() + 1000); await turn(t); }
    assert.deepEqual([failedReads, goodReads], [1, 1], 'the premise: one read failed, and a later one succeeded as the command ran');
    const pulls = () => world.events().filter(({ event }) => event === 'pull').map(({ card }) => card);
    await until(() => {
      for (const model of world.models) model.finish(3);
      return pulls().includes(11) || world.completed();
    }, t);
    assert.deepEqual(pulls(), [10, 11], 'the next Ready card was not claimed');
    await until(() => { for (const model of world.models) model.finish(3); return world.completed(); }, t);
    await running.catch(() => {});
    assert.equal(world.events().filter(({ event }) => event === 'sign.stopped').length, 0, 'the settled failure stopped the run');
  });
});

// The defect: the read that succeeds settles the failure for one of the dispatches it serves, not for each.
// Part of R-STATE-44, which it alone does not prove.
test('one later whole-table read settles a failed one for each of three running dispatches it served', { timeout: 20_000 }, async (t) => {
  const world = settlingWorld(t, { count: 3 });
  for (let at = 0; at < 3; at += 1) await world.start();
  world.answers = [FAILS, undefined];
  const before = world.wholes.length;
  await world.advance(1000);
  await world.advance(1000);
  assert.equal(world.wholes.length - before, 2, 'the premise: one read failed and one succeeded');
  // A directory each ending cannot read leaves another sign, so only a read as the commands ran settles these.
  world.fail = lsofFails;
  for (const each of world.worlds) each.finish();
  await world.ended();
  assert.deepEqual([0, 1, 2].map((at) => world.unread(`d-${at}`).length), [1, 1, 1], 'the premise: the read failed for each dispatch');
  assert.deepEqual(world.signs().filter((sign) => 'dispatch' in sign), []);
});

/** `ps` as it answers where no process matched, which no read of the whole table can truly find (`run`). */
const SILENT = { status: 1, stdout: '', stderr: '' };
const E1 = failing('the first failure');
const E2 = failing('the second failure');
const E3 = failing('the third failure');

/**
 * Each case of the card's table but the exit's: what the reads answer as the command runs, what the
 * last reads answer, whether a directory cannot be read, and the outcome. `ends` says whether Rigger
 * ends a child that left the group after the last read taken as the command ran, `last` counts the
 * reads made as the dispatch ended, and `why` is what the dispatch's sign gives. Where both last reads
 * failed, a later read of the dispatch settles that, showing no process of it alive, so only the event names the child no read showed.
 */
const CASES = [
  { id: 'A1', running: [E1, undefined], last: [undefined], ends: true, signs: [], event: true },
  { id: 'A1, and another sign', running: [E1, undefined], last: [undefined], directory: true, ends: true, signs: ['directory'], event: true },
  { id: 'A2', running: [E1, undefined, E2], last: [E3, E3], ends: false, signs: [], event: true },
  { id: 'B1', running: [undefined], last: [E1, undefined], ends: true, signs: [], event: true },
  { id: 'B2', running: [undefined], last: [E1, E2], ends: false, signs: [], event: true },
  { id: 'C1, by the first last read', running: [E1], last: [undefined], ends: true, signs: [], event: true },
  { id: 'C1, by the second', running: [E1], last: [E2, undefined], ends: true, signs: [], event: true },
  { id: 'last reads that list no process, which no whole table does', running: [E1], last: [SILENT, SILENT], ends: false, signs: [], event: true },
  { id: 'C2, by the first last read', running: [E1], last: [undefined], directory: true, ends: true, signs: ['dispatch', 'directory'], why: /first failure/, event: true },
  { id: 'C2, by the second', running: [E1], last: [E2, undefined], directory: true, ends: true, signs: ['dispatch', 'directory'], why: /second failure/, event: true },
  { id: 'C2, the other sign a process that would not end', running: [E1], last: [undefined], outlives: true, ends: false, signs: ['dispatch', 'unended'], why: /first failure/, event: true },
  { id: 'C2, the command ended by a signal', signal: 'SIGTERM', running: [E1], last: [undefined], directory: true, ends: true, signs: ['dispatch', 'directory'], why: /first failure/, event: true },
  { id: 'no read failed', running: [undefined], last: [undefined], ends: true, signs: [], event: false },
  { id: 'B1, stopped at its time limit', expires: true, running: [undefined], last: [E1, undefined], ends: true, signs: [], event: true },
  { id: 'B2, stopped at its time limit', expires: true, running: [undefined], last: [E1, E2], ends: false, signs: [], event: true },
  { id: 'an earlier failure and another sign, stopped at its time limit', expires: true, running: [E1], last: [undefined], directory: true, ends: true, signs: ['directory'], event: true },
];

// The defects: a failure kept past the read that settled it, or dropped where none did or another sign
// stands; a last read not made again, or made a third time; and a leftover the kill then hides.
// Part of R-STATE-44, which it alone does not prove.
test('each case of a failed whole-table read leaves the signs, the event and the leftovers the card gives', { timeout: 30_000 }, async (t) => {
  for (const { id, expires, signal, running, last, directory, outlives, ends, signs, why, event } of CASES) await t.test(id, async (t) => {
    const limit = 1000 * running.length + 500;
    const world = settlingWorld(t, expires ? { timeout: limit } : {});
    const [{ escaped, finish }] = world.worlds;
    await world.start();
    world.answers = [...running];
    for (const _ of running) await world.advance(1000);
    assert.equal(world.answers.length, 0, 'the premise: each read was made as the command ran');
    const before = world.wholes.length;
    const left = world.leaves();
    if (outlives) world.table.get(left).outlives = true;
    world.answers = [...last];
    if (directory) world.fail = lsofFails;
    if (expires) await world.advance(500);
    else if (signal) finish(null, signal);
    else finish();
    const [{ value }] = await world.ended();
    assert.equal(value.timedOut, expires === true, 'the premise: how the command ended');
    assert.equal(world.wholes.length - before, last.length, 'the number of last reads');
    assert.ok(world.isEnded(escaped), 'a descendant an earlier read showed was left running');
    assert.equal(world.isEnded(left), ends, 'the child that left the group after the last good read');
    const named = { dispatch: dispatchSign(), directory: { kind: 'read', directory: world.workspaces[0] }, unended: { kind: 'unended', pid: left, name: 'controlled' } };
    const sorted = (list) => list.map((each) => JSON.stringify(each)).sort();
    assert.deepEqual(sorted(world.signs().map(({ cmd, started, ...sign }) => sign)), sorted(signs.map((sign) => named[sign])));
    if (why !== undefined) assert.match(entrySigns(readGroups(world.state)).find((sign) => 'dispatch' in sign).reason, why);
    assert.equal(world.unread().length, event ? 1 : 0, 'the descendants.unread events');
  });
});

// The defect: a dispatch that waits on a read of its own, behind those of the dispatches ending with it.
// `base` holds when the base began each group's kill, in milliseconds after the ending, measured by
// this test's own steps with `src/substrate/process.mjs` as b6c66d50 has it.
// Part of R-STATE-44, which it alone does not prove.
test('three dispatches ending together as every whole-table read hangs have each group killed at most 5 s later than one last read allowed', { timeout: 60_000 }, async (t) => {
  for (const { expires, base } of [
    { expires: false, base: [5050, 10_050, 15_050] },
    { expires: true, base: [5050, 10_050, 15_050] },
  ]) await t.test(expires ? 'stopped at their time limit' : 'returned', async (t) => {
    const world = settlingWorld(t, { count: 3, ...(expires ? { timeout: 1500 } : {}) });
    // Each wait runs on its own, as on a host, so one dispatch's wait takes no time from another's.
    world.worlds[0].host.clock.pause = world.clock.pause;
    for (let at = 0; at < 3; at += 1) await world.start();
    await world.advance(1000);
    world.answers = Array.from({ length: 50 }, () => HANGS);
    await world.advance(500);
    const from = world.clock.now();
    if (!expires) for (const each of world.worlds) each.finish();
    await world.ended();
    const kills = world.worlds.map(({ group }) => world.groupKills.get(group) - from);
    for (const [at, kill] of kills.entries()) assert.ok(kill <= base[at] + 5000, `kill ${at + 1} began ${kill} ms after the ending, against ${base[at]} ms at the base`);
  });
});

// The defect: a second read of its own beside the one another ending makes.
// Part of R-STATE-44, which it alone does not prove.
test('a dispatch whose last whole-table read failed takes the next one made for another ending as its second', { timeout: 20_000 }, async (t) => {
  const world = settlingWorld(t, { count: 2 });
  await world.start();
  await world.start();
  const before = world.wholes.length;
  const left = world.leaves();
  world.answers = [FAILS, undefined];
  for (const each of world.worlds) each.finish();
  await world.ended();
  assert.ok(world.isEnded(left), 'the child the shared read showed was left running');
  assert.deepEqual(world.signs(), []);
  assert.equal(world.wholes.length - before, 2, 'a whole-table read was made beside the two last ones');
});

// The defects: taking a queued periodic read that, with its dispatch ended, reads nothing as the
// second last read; and making that read for it, ahead of the last read of the dispatch that ended.
// Part of R-STATE-44, which it alone does not prove.
test('a dispatch whose last whole-table read failed waits past a queued periodic read that has no dispatch left to serve', { timeout: 20_000 }, async (t) => {
  const world = settlingWorld(t, { count: 2 });
  await world.start();
  const left = world.leaves();
  let fails;
  const before = world.wholes.length;
  world.answers = [{ hold: (done) => { fails = done; }, ...FAILS }, undefined];
  world.worlds[0].finish();
  await turn(t);
  assert.equal(typeof fails, 'function', 'the premise: the last read is in flight');
  await world.start();
  world.worlds[1].finish();
  await turn(t);
  fails();
  await world.ended();
  assert.ok(world.isEnded(left), 'the child was left running');
  assert.deepEqual(world.signs(), []);
  assert.equal(world.wholes.length - before, 2, 'a whole-table read was made beside the two last ones');
});

// The defects: a read judged by when it began, so it settles outright; and one that began before the
// ending taken as the second last read.
// Part of R-STATE-44, which it alone does not prove.
test('a whole-table read that began as the command ran and succeeds after it returned settles a failure only as a last read does', { timeout: 20_000 }, async (t) => {
  for (const { id, last, directory, ends, signs } of [
    { id: 'C1', last: [undefined], ends: true, signs: 0 },
    { id: 'C2', last: [undefined], directory: true, ends: true, signs: 1 },
    { id: 'then both last reads fail', last: [E2, E3], ends: false, signs: 0 },
  ]) await t.test(id, async (t) => {
    const world = settlingWorld(t);
    await world.start();
    let answer;
    world.answers = [E1, { hold: (done) => { answer = done; }, stdout: '' }];
    await world.advance(1000);
    const stands = world.worlds[0];
    // What the table holds as the read begins, by the columns the tracker asks for.
    world.answers[0].stdout = [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('');
    await world.advance(1000);
    assert.equal(typeof answer, 'function', 'the premise: a read is in flight');
    const before = world.wholes.length;
    const left = world.leaves();
    world.answers = [...last];
    if (directory) world.fail = lsofFails;
    stands.finish();
    await turn(t);
    answer();
    await world.ended();
    assert.equal(world.wholes.length - before, last.length, 'the number of last reads');
    assert.equal(world.isEnded(left), ends);
    assert.equal(world.signs().filter((sign) => 'dispatch' in sign).length, signs);
  });
});

// The defect: an exit's read, or an ending the exit takes over, settling a failure no read settled before it.
// Part of R-STATE-44, which it alone does not prove.
test('an earlier failed whole-table read still leaves its sign where Rigger exits before the dispatch has ended', { timeout: 20_000 }, async (t) => {
  // X1, with a second dispatch the exit's first read also serves.
  await t.test('as the command runs', async (t) => {
    const world = settlingWorld(t, { count: 2 });
    await world.start();
    await world.start();
    world.answers = [E1];
    await world.advance(1000);
    const before = world.wholes.length;
    exitCleanup();
    assert.equal(world.wholes.length - before, 2, 'the premise: the exit read the whole table for each dispatch');
    assert.deepEqual(world.signs(), [dispatchSign(0), dispatchSign(1)]);
  });
  // X2, at each step of the ending after a last read that succeeded.
  const held = {
    'as the descendants are read': (_tool, args) => (args.at(-1) === 'pid=,lstart=' ? HANGS : undefined),
    'as the group is read': (_tool, args) => (args.includes('-g') ? HANGS : undefined),
    'as the directory is read': (tool) => (tool === '/controlled/lsof' ? HANGS : undefined),
    'as the output is held open': undefined,
  };
  for (const [step, hold] of Object.entries(held)) await t.test(step, async (t) => {
    const world = settlingWorld(t);
    const [{ finish, host }] = world.worlds;
    await world.start();
    world.answers = [E1];
    await world.advance(1000);
    const before = world.wholes.length;
    let reached = false;
    if (hold !== undefined) world.fail = (...read) => { const answer = hold(...read); reached ||= answer !== undefined; return answer; };
    const { stdout } = host.spawn();
    const end = stdout.end.bind(stdout);
    if (hold === undefined) stdout.end = () => {};
    finish();
    for (let turns = 0; turns < 20; turns += 1) await turn(t);
    assert.equal(world.wholes.length - before, 1, 'the premise: one last read was made, and it succeeded');
    assert.equal(reached, hold !== undefined, 'the premise: the ending is under way');
    world.fail = () => undefined;
    exitCleanup();
    end();
    assert.ok(world.signs().some((sign) => sign.dispatch === 'd-0'), `the exit dropped the sign: ${JSON.stringify(world.signs())}`);
  });
});

// The defect: the exit waiting on, or the ending it took over making, one more read.
// Part of R-STATE-44, which it alone does not prove.
test('a last whole-table read that fails as Rigger exits is not made again', { timeout: 20_000 }, async (t) => {
  for (const returned of [false, true]) await t.test(returned ? 'the ending under way' : 'the command running', async (t) => {
    const world = settlingWorld(t);
    await world.start();
    let fails;
    if (returned) {
      world.answers = [{ hold: (done) => { fails = done; }, ...E1 }];
      world.worlds[0].finish();
      await turn(t);
      assert.equal(typeof fails, 'function', 'the premise: the last read is in flight');
    }
    const before = world.wholes.length;
    world.answers = [E2, E2, E2];
    exitCleanup();
    assert.equal(world.wholes.length - before, 1, 'the exit read the whole table again');
    // The exit kills the read in flight, which ends it as a failure.
    fails?.();
    await world.ended();
    // A process kept running past its exit has the call settle, and a command only then seen to return has its one last read.
    assert.equal(world.wholes.length - before, returned ? 1 : 2, 'the ending the exit took over read the whole table again');
    assert.deepEqual(world.signs(), [dispatchSign()]);
  });
});

/** What `ps` answers of `model`'s group, held for `held`: one member, dead, so the sweep signals nothing and ends no command. */
const heldGroupRead = (world, model, held) => (_tool, args) => (args.includes('-g') && args.at(-1) === 'pid=,stat=,lstart='
  ? { hold: held, stdout: `${model.group + 1} Z ${world.table.get(model.group + 1).started}\n` } : undefined);

/** Runs `world` on until `done`, a condition the test names by `what`. */
async function runsUntil(world, t, done, what) {
  for (let step = 0; !done(); step += 1) {
    assert.ok(step < 1000, `fixture guard: ${what}`);
    await turn(t);
    if (!done()) await world.advance(5);
  }
}

/** Lets every callback already due run, with the clock still. */
const settles = async (t) => { for (let turns = 0; turns < 40; turns += 1) await turn(t); };

// The defects: a failed read's sign dropped where only a sweep L1 makes beside the ending left another
// sign, in either order; or kept where neither did.
// Part of R-STATE-44, which it alone does not prove.
test('a sweep beside the ending that leaves a sign keeps the sign of an earlier failed whole-table read, and a clean one does not', { timeout: 30_000 }, async (t) => {
  // A sweep waits on a process that outlives its kill for longer than the last read may take, so none over before the ending leaves one.
  // The dispatch does not wait on the card's group ending, so only what that left by then can stand beside the failure.
  for (const [by, sweepLast, other] of [
    ['the stop', true, 'directory'],
    ['the stop', true, 'unended'],
    ['the stop', true, undefined],
    ['the stop', false, 'directory'],
    ['the stop', false, undefined],
    ["the card's group ending", true, undefined],
    ["the card's group ending", false, 'directory'],
    ["the card's group ending", false, undefined],
  ]) await t.test(`${by}, over ${sweepLast ? 'after' : 'before'} the dispatch's own ending, leaving ${other ?? 'nothing'}`, async (t) => {
    const stop = new AbortController();
    const world = settlingWorld(t);
    await world.start(stop.signal);
    world.answers = [E1];
    await world.advance(1000);
    const before = world.wholes.length;
    const [model] = world.worlds;
    const { escaped } = model;
    let over = by === 'the stop';
    const sweep = () => {
      if (by === 'the stop') stop.abort();
      else endRecordedGroups({ directory: world.state, sink: { emitter: () => ({ emit() {} }) }, host: model.host, readTimeout: 5000, ends: () => true }).catch(() => {}).then(() => { over = true; });
    };
    if (other === 'unended') world.table.get(escaped).outlives = true;
    let release;
    if (sweepLast) {
      world.fail = heldGroupRead(world, model, (done) => { release ??= done; });
      sweep();
      await turn(t);
      assert.equal(typeof release, 'function', 'the premise: the sweep is held');
      world.fail = () => undefined;
      model.finish();
      await runsUntil(world, t, () => world.unread().length === 1, 'the dispatch did not record its failed read');
      await settles(t);
      if (other === 'directory') world.fail = lsofFails;
      release();
    } else {
      // The sweep kills the group, which ends the command, whose last read waits here for the sweep to end.
      let directoryRead = false;
      world.answers = [{ hold: (done) => { release = done; }, stdout: [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('') }];
      world.fail = (tool) => { if (tool !== '/controlled/lsof') return undefined; directoryRead = true; return other === 'directory' ? lsofFails(tool) : undefined; };
      sweep();
      await runsUntil(world, t, () => directoryRead, 'the sweep read no directory');
      await settles(t);
      assert.equal(typeof release, 'function', 'the premise: the last read is in flight');
      assert.equal(world.unread().length, 0, "the premise: the dispatch's own ending is not over");
      world.fail = other === 'directory' ? lsofFails : () => undefined;
      release();
    }
    await runsUntil(world, t, () => over, 'the sweep did not end');
    await world.ended();
    assert.equal(world.wholes.length - before, 1, 'the premise: one last read was made, and it succeeded');
    const kinds = world.signs().map((sign) => ('dispatch' in sign ? 'dispatch' : 'directory' in sign ? 'directory' : sign.kind));
    assert.deepEqual([kinds.filter((kind) => kind === 'dispatch').length, kinds.includes(other)], other === undefined ? [0, false] : [1, true], JSON.stringify(world.signs()));
    if (other === undefined) assert.deepEqual(world.signs(), []);
    else assert.match(entrySigns(readGroups(world.state)).find((sign) => 'dispatch' in sign).reason, /first failure/);
  });
});

// The defect: an exit after the ending handed its signs over, but before L1 has settled them, taking the failure as settled.
// Part of R-STATE-44, which it alone does not prove.
test('an exit as the ending settles, with the stop still sweeping, keeps the sign of an earlier failed whole-table read once', { timeout: 20_000 }, async (t) => {
  const stop = new AbortController();
  const world = settlingWorld(t);
  await world.start(stop.signal);
  world.answers = [E1];
  await world.advance(1000);
  const [model] = world.worlds;
  let release;
  world.fail = heldGroupRead(world, model, (done) => { release ??= done; });
  stop.abort();
  await turn(t);
  assert.equal(typeof release, 'function', 'the premise: the stop is still sweeping');
  let signs;
  const push = world.events.push.bind(world.events);
  world.events.push = (event) => {
    if (event.event === 'descendants.unread' && signs === undefined) {
      signs = [];
      queueMicrotask(() => { world.fail = () => undefined; exitCleanup(); signs = world.signs(); });
    }
    return push(event);
  };
  model.finish();
  await until(() => world.unread().length === 1, t);
  await settles(t);
  assert.deepEqual(signs, [dispatchSign()]);
  release();
});

// The defect: L0 handing over, at an exit, a failed read as one another sign must stand beside.
// Part of R-STATE-44, which it alone does not prove.
test('an exit that takes an ending over hands L1 an earlier failed whole-table read as a sign that stands', { timeout: 20_000 }, async (t) => {
  const clock = manualClock(0);
  const model = trackerWorld(clock);
  const answers = [];
  let holds = false;
  let release;
  model.inject((_tool, args) => {
    if (isWhole(args)) return answers.shift();
    return holds && args.includes('-g') ? { hold(done) { release = done; } } : undefined;
  });
  const handed = [];
  const running = runCommand({ command: '/controlled/command', args: [], cwd: '/', env: {}, timeout: 60_000, track: true, host: model.host, emitter: model.emitter, onSigns: (_group, signs) => handed.push(signs) });
  await turn(t);
  answers.push(E1);
  clock.advance(1000);
  await turn(t);
  assert.equal(answers.length, 0, 'the premise: a read failed as the command ran');
  holds = true;
  model.finish();
  await until(() => release !== undefined, t);
  holds = false;
  exitCleanup();
  release();
  await running;
  assert.equal(handed.length, 1);
  assert.ok(handed[0].unread.some(({ kind }) => kind === 'dispatch'), `the sign was handed over as ${JSON.stringify(handed[0])}`);
});

// The defects: an entry written for a group L1's record refused, where a settled failure is all its
// ending left; or no entry, or one short of a sign, where the ending left another.
// Part of R-STATE-44, which it alone does not prove.
test('a dispatch that returned as the record refused its group has an entry only for the signs that stand', { timeout: 20_000 }, async (t) => {
  for (const { id, last, other, signs } of [
    { id: 'the second last read succeeds', last: [E1, undefined], signs: [] },
    { id: 'it succeeds, and a directory cannot be read', last: [E1, undefined], other: 'directory', signs: ['directory', 'dispatch'] },
    { id: 'it succeeds, and a process outlives its kill', last: [E1, undefined], other: 'unended', signs: ['dispatch', 'unended'] },
    { id: 'both last reads fail', last: [E1, E2], signs: ['dispatch'] },
  ]) await t.test(id, async (t) => {
    const world = settlingWorld(t);
    const [{ host, escaped, finish }] = world.worlds;
    const { spawn } = host;
    // The record cannot be written as the group starts, and can again once its ending reads the whole table.
    host.spawn = () => { chmodSync(world.state, 0o500); world.answers = [...last]; return spawn(); };
    const push = world.wholes.push.bind(world.wholes);
    world.wholes.push = (at) => { chmodSync(world.state, 0o700); finish(); return push(at); };
    t.after(() => chmodSync(world.state, 0o700));
    if (other === 'directory') world.fail = lsofFails;
    if (other === 'unended') world.table.get(escaped).outlives = true;
    await world.start();
    const [{ status }] = await world.ended();
    assert.equal(status, 'rejected', 'the premise: the record refused the group');
    assert.equal(world.wholes.length, 2, 'the premise: two last reads were made');
    assert.deepEqual(world.signs().map((sign) => ('dispatch' in sign ? 'dispatch' : 'directory' in sign ? 'directory' : sign.kind)).sort(), signs);
    assert.equal(readGroups(world.state).length, signs.length === 0 ? 0 : 1);
  });
});

// The defect: a process that outlived only a sweep beside the ending, which L0 never saw, counted as no other sign.
// Part of R-STATE-44, which it alone does not prove.
test('a failed read a later one answered is kept beside a process that would not end, and dropped with no other sign', (t) => {
  const directory = realpathSync.native(temporaryDirectory('rigger-settlement-', { context: t }));
  const answered = [{ kind: 'dispatch', reason: 'the first failure' }];
  const unended = [{ pid: 900_000_020, started: 1, name: 'controlled', cmd: 'controlled' }];
  for (const [group, dispatch] of [[900_000_010, 'd-0'], [900_000_110, 'd-1']]) addGroup(directory, { group, started: 1, dispatch, card: 2104 });
  settleGroup(directory, 900_000_010, { unended, unread: [], answered });
  settleGroup(directory, 900_000_110, { unended: [], unread: [], answered });
  assert.deepEqual(readGroups(directory).map(({ dispatch, unended, unread }) => ({ dispatch, unended, unread })), [{ dispatch: 'd-0', unended, unread: answered }]);
});
