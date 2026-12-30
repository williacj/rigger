// ABOUTME: Tests that L1 removes a dispatch's scratch directory by asynchronous calls, in place, under a
// mark that keeps every other removal in the process off it, and by the deadline L3 hands it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncResource } from 'node:async_hooks';
import { existsSync, mkdirSync, promises, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

import { MockActivityEnvironment } from '@temporalio/testing';

import { makeScratch, removeCardDirectories, removeScratch } from '../src/execution/workspace.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { GIT_TIMEOUT, workspaces } from '../src/substrate/worktrees.mjs';
import { activitiesWorld, CARD, NOW } from './activities-world.mjs';
import { fakeHost } from './fake-host.mjs';
import { repositoryAt, worktreeAt, worktreeList } from './git-repository.mjs';
import { loopAgent } from './loop-agent.mjs';
import { manualClock } from './loop-clock.mjs';
import { listingCommandLines } from './process-fixtures.mjs';
import { foldersIn } from './scratch-folders.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** Two dispatch ids of the form L3 gives, for two judges of one panel. */
const ID = 'd-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const OTHER = 'd-9f8e7d6c-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
/** A later dispatch id for each, whose first digits are the same, so it takes its directory's name once that is free. */
const LATER = { [ID]: 'd-0a1b2c3d-5e5f-4a6b-8c7d-9e0f1a2b3c4d', [OTHER]: 'd-9f8e7d6c-5e5f-4a6b-8c7d-9e0f1a2b3c4d' };

/** A worktree root, a repository beside it, and a state directory with a sink on it, for card 12, whose git runs on a clock that never advances. */
function world(t) {
  const directory = realpathSync.native(temporaryDirectory('rigger-removal-', { context: t }));
  const root = join(directory, 'worktrees');
  mkdirSync(root);
  const repository = repositoryAt(join(directory, 'repository'), { README: 'fixture\n' });
  const state = join(directory, '.rigger');
  const sink = openSink({ directory: state, run: 'r-removal', now: () => 0 });
  const base = join(root, 'scratch', 'rigger-12');
  const events = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  const { host } = loopAgent(manualClock());
  Object.assign(host, { execFile: listingCommandLines([]).execFile, pid: () => process.pid, uid: () => process.getuid() });
  const make = (dispatch = ID, role = 'reviewer') => makeScratch({ host, state, base, role, card: 12, dispatch, repository, sink });
  const remove = (path, over = {}) => removeScratch({ host, state, path, card: 12, role: 'reviewer', dispatch: ID, escalated: false, repository, sink, record: events, ...over });
  const removeCard = (over = {}) => removeCardDirectories({ host, root, topic: 'rigger-{number}', card: 12, repository, sink, record: events, ...over });
  /** The events of L1's removals naming `path`, without the envelope, in order. */
  const naming = (path) => events().filter(({ event, path: at }) => ['workspace.left', 'workspace.removed'].includes(event) && at === path).map(({ ts, run, layer, ...rest }) => rest);
  return { directory, root, base, state, host, repository, sink, events, make, remove, removeCard, naming };
}

/**
 * The file-system calls a removal makes, as `promises` answers them, each removal it made recorded
 * in `removed` once the file system answered it. Once `holding` answers true for a call, that call
 * and every later one waits until `release` is called. `busy` counts calls the file system has not
 * answered yet, and `calls` every call that reached the file system.
 */
function recordedFiles(holding = () => false) {
  const removed = [];
  const gate = Promise.withResolvers();
  let held = false;
  const state = { removed, busy: 0, calls: 0, held: () => held, release: gate.resolve };
  const through = (name) => async (...args) => {
    if (held || holding(name, args[0])) {
      held = true;
      await gate.promise;
    }
    state.busy += 1;
    state.calls += 1;
    try {
      const answer = await promises[name](...args);
      if (name === 'unlink' || name === 'rmdir') removed.push(args[0]);
      return answer;
    } finally {
      state.busy -= 1;
    }
  };
  state.files = Object.fromEntries(['lstat', 'readdir', 'chmod', 'unlink', 'rmdir'].map((name) => [name, through(name)]));
  return state;
}

/** Settles once the calls through `files`, as `recordedFiles` counts them, have stopped: none unanswered, and none more over many turns. */
async function quiet(files) {
  for (let still = 0, last = -1; still < 10_000; still += 1) {
    if (files.busy > 0 || files.calls !== last) still = 0;
    last = files.calls;
    await new Promise((resolve) => { setImmediate(resolve); });
  }
}

/** Turns the event loop until `done` answers true, failing after a bound of turns. */
async function turnsUntil(done, what) {
  for (let turns = 0; !done(); turns += 1) {
    assert.ok(turns < 1_000_000, `${what} never came`);
    await new Promise((resolve) => { setImmediate(resolve); });
  }
}

/** Every path under `path`, at any depth. */
const under = (path) => readdirSync(path, { recursive: true }).map((each) => join(path, each)).sort();

// proves R-WORK-78
test('a removal or a removal of the card\'s directories that reaches a scratch directory another removal in the process is removing passes over it and names nothing for it, and the first removal ends with nothing left', async (t) => {
  const here = world(t);
  const path = await here.make();
  for (const name of ['one', 'two']) {
    mkdirSync(join(path, name));
    writeFileSync(join(path, name, 'file'), 'file\n');
  }
  const first = recordedFiles((name) => name === 'unlink');
  const removing = here.remove(path, { files: first.files });
  await turnsUntil(first.held, 'the first removal\'s deletion');
  assert.deepEqual(await here.remove(path), { left: [], unrecorded: [] }, 'a second removal of the directory');
  assert.deepEqual(await here.remove(path, { escalated: true }), { left: [], unrecorded: [] }, 'a second removal of the directory, for a card carrying the escalation label');
  assert.deepEqual(await here.remove(path, { timeLeft: () => 0, after: () => () => {} }), { left: [], unrecorded: [] }, 'a second removal of the directory, whose deadline has passed');
  await here.removeCard();
  assert.ok(existsSync(path), 'the removal of the card\'s directories left the directory to the first removal');
  assert.deepEqual(here.naming(path), [], 'and neither named it');
  first.release();
  assert.deepEqual(await removing, { left: [], unrecorded: [] });
  assert.equal(existsSync(path), false);
  assert.deepEqual(here.naming(path).map(({ event }) => event), ['workspace.removed']);
  assert.equal(await here.make(LATER[ID]), path, 'the name is free once the removal has ended');

  // The other order: a removal reaches the directory while the removal of the card's directories is deleting it.
  const again = await here.make(OTHER);
  mkdirSync(join(again, 'one'));
  writeFileSync(join(again, 'one', 'file'), 'file\n');
  const sweep = recordedFiles((name) => name === 'unlink');
  // Its last call, the directory's own removal, answers only once let go, so its mark outlasts the directory.
  const emptied = Promise.withResolvers();
  const finishing = Promise.withResolvers();
  const rmdir = async (at) => {
    await sweep.files.rmdir(at);
    if (at === again) {
      emptied.resolve();
      await finishing.promise;
    }
  };
  const sweeping = here.removeCard({ files: { ...sweep.files, rmdir } });
  await turnsUntil(sweep.held, 'the deletion of the card\'s directories');
  assert.deepEqual(await here.remove(again, { dispatch: OTHER }), { left: [], unrecorded: [] }, 'a removal reaching the directory the card\'s removal is deleting');
  assert.deepEqual(await here.remove(again, { dispatch: OTHER, escalated: true }), { left: [], unrecorded: [] }, 'and one for a card carrying the escalation label');
  assert.ok(existsSync(again), 'the removal left the directory to the removal of the card\'s directories');
  sweep.release();
  await emptied.promise;
  const next = await here.make(LATER[OTHER]);
  assert.notEqual(next, again, 'the name is not taken again while the removal of the card\'s directories marks it');
  writeFileSync(join(next, 'file'), 'file\n');
  assert.deepEqual(await here.remove(next, { dispatch: LATER[OTHER] }), { left: [], unrecorded: [] }, 'the next dispatch\'s removal');
  assert.equal(existsSync(next), false, 'the next dispatch\'s directory is not left behind');
  finishing.resolve();
  await sweeping;
  assert.equal(existsSync(again), false);
  assert.deepEqual(here.naming(again).map(({ event }) => event), ['workspace.removed'], 'only the removal of the card\'s directories named it, as removed');
  assert.equal(await here.make(LATER[OTHER]), again, 'the name is free once the dispatch and the removal of the card\'s directories have both ended');
});

// proves R-WORK-78
test('given Rigger killed partway through an asynchronous deletion, the scratch directory stays at its own path, holding only the paths the deletion had not yet removed', async (t) => {
  const here = world(t);
  const path = await here.make();
  const made = await foldersIn(path, 200);
  let removals = 0;
  // The process stops answering after the fiftieth removal, as a process killed then would.
  const killed = recordedFiles((name) => (name === 'unlink' || name === 'rmdir') && (removals += 1) > 50);
  here.remove(path, { files: killed.files });
  await turnsUntil(() => killed.held() && killed.busy === 0, 'the kill');
  assert.ok(killed.removed.length >= 50, `the deletion removed ${killed.removed.length} paths before the kill`);
  assert.ok(existsSync(path), 'the directory is still at its own path');
  assert.deepEqual(under(path), made.filter((each) => !killed.removed.includes(each)).sort(), 'holding every path the deletion had not removed, and no other');
});

// proves R-WORK-78
test('given two judges\' scratch directories of 500 folders each removed at once in one process, each removal removes only its own directory', async (t) => {
  const here = world(t);
  const reviewer = await here.make(ID, 'reviewer');
  const architect = await here.make(OTHER, 'architect');
  const made = { [reviewer]: await foldersIn(reviewer, 500), [architect]: await foldersIn(architect, 500) };
  const calls = { [reviewer]: recordedFiles(), [architect]: recordedFiles() };
  // Whether one removal started a call while the other had one the file system had not answered.
  let overlapped = false;
  const watched = (own, other) => Object.fromEntries(Object.entries(calls[own].files).map(([name, call]) => [name, (...args) => {
    if (calls[other].busy > 0) overlapped = true;
    return call(...args);
  }]));
  const answers = await Promise.all([
    here.remove(reviewer, { files: watched(reviewer, architect) }),
    here.remove(architect, { dispatch: OTHER, role: 'architect', files: watched(architect, reviewer) }),
  ]);
  assert.ok(overlapped, 'the two removals had file-system calls in flight at once');
  assert.deepEqual(answers, [{ left: [], unrecorded: [] }, { left: [], unrecorded: [] }]);
  for (const path of [reviewer, architect]) {
    assert.equal(existsSync(path), false, path);
    assert.deepEqual(calls[path].removed.sort(), [path, ...made[path]].sort(), `the removal of ${path} removed it and everything in it, and nothing else`);
  }
});

/** A kind whose maker, `engineer`, runs the step `install` first, and the role and step as L2 is handed them. */
const KINDS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'], provisioning: ['install'] } };
const HANDED = { provisioning: { install: { run: 'npm ci', required: true, timeout: 600_000 } }, roles: { engineer: { agent: '.claude/agents/engineer.md', timeout: 600_000 } }, outcomes: [{ status: 'fulfilled', value: { exit: 0 } }] };

/**
 * The start-to-close timeout of the dispatch's activity here, in milliseconds: shorter than L0's own
 * timeout for a git call, so only the dispatch's deadline can end one by then. Its heartbeat timeout
 * is far longer, so the dispatch never takes itself for cut off.
 */
const START_TO_CLOSE = 120_000;
const INTERVAL = 7_000;

/**
 * A maker's dispatch of card `CARD` through L3's activity, whose command exits 1, as L1 settles it,
 * under Temporal's mock activity environment with the start-to-close above, and the removal of its
 * scratch directory, which holds `FEW` folders, by L1's own code. One clock, the controlled host's,
 * moves only as the test moves it, for L3 and L0 both. Each git call L0 starts once the command has
 * settled answers nothing until it is killed where `hanging` is set, as the controlled host's
 * scripted child does. `read` answers L2's read of the card's labels, and `files` is the removal's
 * file system. The clock moves only where `moves` is set: a dispatch the deadline does not end
 * runs to its end on a still clock, however long the host takes over its real git and file-system
 * calls. Where `hanging` is a function, only the git calls whose arguments it answers true for
 * hang. `holding` adds to the scratch directory once its folders are there. `during` is awaited once
 * the dispatch has started, before the clock moves, and so is the first git call that never answers
 * where `hanging` is set. Where `settles` is set, the removal's deadline timer is delivered one clock
 * step late, once the dispatch has settled; where it is a function, it runs first at the deadline,
 * handed the controlled host, its process table and the scratch directory, to settle a call then.
 * `passed` is called once the clock has moved as far as it will, and lets
 * each outstanding call end. It answers the activity's outcome, what L2's settle of the maker then
 * answered, the removal's events, the log, and the scratch directory, with what it held as the
 * removal began (`began`), the worktrees git listed then (`listed`), what it held as the dispatch
 * ended (`onDisk`), the folders the removal had read by then (`read`), and what it held once each
 * call had ended (`after`).
 */
async function makerEnds(t, { read: labels = async () => false, hanging = false, queued = false, moves = false, files = promises, holding = () => {}, settles, during = async () => {}, passed = () => {} } = {}) {
  const directory = realpathSync.native(temporaryDirectory('rigger-deadline-', { context: t }));
  const repository = repositoryAt(join(directory, 'repository'), { README: 'fixture\n' });
  const workspace = join(directory, 'workspace');
  mkdirSync(workspace);
  const table = [];
  let serial = 900_000_000;
  const controlled = fakeHost({ table, starts: () => ({ pid: serial += 1 }) });
  const { host } = controlled;
  Object.assign(host, { stat: realHost.stat, realpath: realHost.realpath, access: realHost.access });
  let hang = false;
  let gitStarts = 0;
  let hung;
  const hangs = new Promise((resolve) => { hung = resolve; });
  const { spawn } = host;
  host.spawn = (command, args, options) => {
    if (!(hang && command === 'git' && (typeof hanging !== 'function' || hanging(args)))) return spawn(command, args, options);
    gitStarts += 1;
    const child = controlled.scriptedChild(command, options);
    table.push({ pid: child.pid, group: child.pid, ppid: host.pid(), state: 'S', name: command, command, started: 'Thu Oct 29 12:00:00 2026' });
    hung();
    return child;
  };
  const now = () => NOW + host.clock.now();
  let scratch;
  let due;
  let began;
  let listed;
  const read = new Set();
  const watched = { ...files, readdir: async (at, ...rest) => {
    const entries = await files.readdir(at, ...rest);
    read.add(at);
    return entries;
  } };
  const log = [];
  const logger = Object.fromEntries(['trace', 'debug', 'info', 'warn', 'error', 'log'].map((level) => [level, (...args) => log.push(args.map((each) => (typeof each === 'string' ? each : JSON.stringify(each))).join(' '))]));
  // L1's read of the maker's line answers nothing, which the settle of a maker that exited 1 never reads.
  const here = activitiesWorld({ kinds: KINDS, handed: HANDED, now, maker: () => ({}), dispatching: {
    host, now, contact: async () => true, endEarlier: async () => {},
    after: (delay, done) => { const timer = host.clock.schedule(AsyncResource.bind(done), delay); return () => host.clock.cancel(timer); },
    workspace: async () => ({ path: workspace, branch: 'rigger-12', scratch: join(directory, 'worktrees', 'scratch', 'rigger-12'), repository }),
    role: async ({ answer, cwd, id, card, sink, state, scratch: base }) => {
      scratch = await makeScratch({ host, state, base, role: answer.role, card, dispatch: id, repository, sink });
      await foldersIn(scratch, FEW);
      holding({ scratch, repository });
      return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout, scratch };
    },
    dispatch: async () => {
      began = [scratch, ...under(scratch)];
      listed = worktreeList(repository).split('\n').filter((line) => line.startsWith('worktree ')).map((line) => line.slice('worktree '.length));
      hang = Boolean(hanging) || queued;
      // Another git call of the process, which never answers, holds the queue every git call waits in.
      if (queued) void workspaces({ host, repository, timeout: 10 * START_TO_CLOSE, emitter: { emit() {} } }).listing().catch(() => {});
      return { exit: 1, stdout: Buffer.from(''), stderr: Buffer.from('') };
    },
    l2: { carriesEscalation: (...asked) => labels(...asked) },
    removeScratch: (ended) => {
      let { after } = ended;
      if (settles !== undefined) {
        due = host.clock.now() + ended.timeLeft();
        const late = async () => {
          for (let turns = 0; settled === undefined && turns < 100_000; turns += 1) await new Promise((resolve) => { setImmediate(resolve); });
        };
        if (typeof settles === 'function') host.clock.schedule(async () => { await settles({ controlled, table, scratch }); await late(); }, ended.timeLeft());
        after = (delay, done) => ended.after(delay + 1, async () => { await late(); done(); });
      }
      return removeScratch({ host, state: join(here.directory, 'state'), repository, sink: here.sink, record: here.events, files: watched, ...ended, after });
    },
  } });
  const env = new MockActivityEnvironment({ heartbeatTimeoutMs: 100 * START_TO_CLOSE, startToCloseTimeoutMs: START_TO_CLOSE, currentAttemptScheduledTimestampMs: NOW }, { logger });
  await env.run(here.acts.decide, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, { card: CARD });
  let settled;
  let settledAt;
  const running = env.run(here.dispatches.dispatchRole, { card: CARD, interval: INTERVAL }).then((value) => { settled = { value }; }, (reason) => { settled = { reason: reason.name }; }).finally(() => { settledAt = host.clock.now(); });
  await during({ settled: () => settled !== undefined });
  if (hanging || queued) await hangs;
  // Time moves an interval at a time, as far as the start-to-close timeout and no further.
  for (let at = INTERVAL; moves && settled === undefined && at < START_TO_CLOSE; at += INTERVAL) {
    // Where a call settles at the deadline, the clock stops there on its way.
    if (due > at - INTERVAL && due < at) {
      await controlled.advance(due);
      for (let turns = 0; settled === undefined && turns < 100_000; turns += 1) await new Promise((resolve) => { setImmediate(resolve); });
    }
    await controlled.advance(at);
    for (let turns = 0; turns < 100; turns += 1) await new Promise((resolve) => { setImmediate(resolve); });
  }
  // A dispatch the deadline ends has ended by now, before `passed` lets anything held go on.
  if (moves) await turnsUntil(() => settled !== undefined, 'the dispatch\'s end within its start-to-close timeout');
  else await running;
  const there = () => (existsSync(scratch) ? [scratch, ...under(scratch)] : []);
  const onDisk = there();
  const readThen = new Set(read);
  await passed({ controlled });
  const after = there();
  hang = false;
  const settle = await new MockActivityEnvironment({ startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: now() }).run(here.acts.settleMaker, { card: CARD });
  const removals = here.events().filter(({ event }) => ['workspace.left', 'workspace.removed', 'labels.unread'].includes(event)).map(({ event, card, role, path, row, reason }) => ({ event, card, role, path, row, reason }));
  return { outcome: settled, settle, removals, log, scratch, began, listed, onDisk, read: readThen, after, clock: settledAt, gitStarts };
}

/** How many folders the scratch directory of a dispatch here holds. */
const FEW = 20;

/** The row of `R-WORK-78` that retains what a removal could not remove in time, by how its "Situation" opens. */
const IN_TIME = 'a removal that fails wholly or partway through, or a check that git or the file system gives no answer to';

/**
 * Asserts the paths `ended`'s removal named, each in the event record and the log, retained by the
 * row for a removal that did not finish, for `why`, are `names`, and that once each call had ended
 * they held as "What a removal names when it does not finish" says: each path still at or under the
 * scratch directory is named, or lies under a named folder whose entries the removal had not read
 * when it answered, and each name was there as the removal began, or is a worktree git listed then.
 */
function named(ended, names, why) {
  const left = ended.removals.filter(({ event }) => event === 'workspace.left');
  const paths = left.map(({ path }) => path);
  assert.deepEqual([...paths].sort(), [...names].sort(), `${why}: what is named: ${JSON.stringify(ended.removals)}`);
  for (const at of ended.after) assert.ok(paths.includes(at) || paths.some((name) => at.startsWith(`${name}${sep}`) && !ended.read.has(name)), `${why}: ${JSON.stringify(at)} is named, or lies under a named folder not read`);
  for (const name of paths) assert.ok(ended.began.includes(name) || ended.listed.includes(name), `${why}: ${JSON.stringify(name)} was there as the removal began`);
  for (const { card, role, path, row } of left) {
    assert.deepEqual([card, role], [CARD, 'engineer'], `${why}: ${JSON.stringify(path)} is recorded for the card and the maker's role`);
    assert.ok(row.startsWith(IN_TIME), `${why}: ${path} is retained by the row for a removal that did not finish`);
    assert.ok(ended.log.some((line) => [path, JSON.stringify(path).slice(1, -1)].some((each) => line.includes(each)) && [IN_TIME, `"card":${CARD}`, '"role":"engineer"'].every((each) => line.includes(each))), `${why}: the log names ${JSON.stringify(path)} with its card, role and row`);
  }
}

/** Asserts `ended` handed on the outcome `removed` did, before its start-to-close timeout, and named `names` as `named` checks. */
function retainedInTime(ended, removed, why, names) {
  assert.deepEqual([ended.outcome, ended.settle], [removed.outcome, removed.settle], `${why}: the outcome is handed on as it is where the removal succeeds`);
  assert.ok(ended.clock < START_TO_CLOSE, `${why}: the dispatch ended ${ended.clock} ms into its attempt`);
  named(ended, names, why);
}

/** Adds to the scratch directory `scratch` a file whose name holds a newline. */
const newline = ({ scratch }) => writeFileSync(join(scratch, 'one\ntwo'), 'file\n');

// proves R-WORK-78, R-WORK-46
test('where the read of the card\'s labels, a call to git or the deletion has not ended at the dispatch\'s deadline, L3\'s activity hands on the dispatch\'s outcome as it does where the removal succeeds, and names each path it had not seen go', async (t) => {
  assert.ok(START_TO_CLOSE < GIT_TIMEOUT, 'only the deadline can end a git call here');
  const removed = await makerEnds(t);
  assert.equal(existsSync(removed.scratch), false, `the removal succeeds unhindered: ${JSON.stringify(removed.removals)}`);
  assert.deepEqual(removed.outcome, { value: { outcome: 'ran' } });

  // A call made once a walk has read a path settles at the deadline, before the removal's timer is delivered.
  const scripted = ({ controlled, table }) => {
    const one = controlled.children.at(-1);
    table.splice(table.findIndex(({ pid }) => pid === one.pid), 1);
    return one;
  };
  /** The removal's file system, holding the call `which` picks until the deadline lets it go. */
  const untilDeadline = (which) => {
    const gate = Promise.withResolvers();
    const held = { reached: false, files: { ...promises, readdir: async (at, ...rest) => {
      if (!held.reached && which(at, rest)) {
        held.reached = true;
        await gate.promise;
      }
      return promises.readdir(at, ...rest);
    } } };
    return { held, settles: () => gate.resolve() };
  };
  // Each walk reads the scratch directory's entries first, by type.
  let root;
  let roots = 0;
  const second = untilDeadline((at, rest) => rest.length > 0 && at === (root ??= at) && (roots += 1) === 2);
  const partway = untilDeadline((at, rest) => rest.length > 0 && at.endsWith(`${sep}repository`));
  const orders = [
    ['git\'s own timeout ends the git call after the first walk', { hanging: (args) => args.includes('rev-parse'), settles: 'timeout' }],
    ['the git call after the first walk fails', { hanging: (args) => args.includes('rev-parse'), settles: (at) => {
      const one = scripted(at);
      at.controlled.exit(one, 1);
      at.controlled.close(one);
    } }],
    ['the git call after the first walk answers, and the next call is refused', { hanging: (args) => args.includes('rev-parse'), settles: (at) => {
      const one = scripted(at);
      const own = realpathSync.native(join(at.scratch, 'repository', '.git'));
      one.stdout.write(`${own}\n${own}\n`);
      at.controlled.exit(one, 0);
      at.controlled.close(one);
    } }],
    ['a call of the second walk answers, and its next call is refused', { files: second.held.files, settles: second.settles, during: () => turnsUntil(() => second.held.reached, 'the second walk') }],
    ['a call of the first walk answers partway, and its next call is refused', { files: partway.held.files, settles: partway.settles, during: () => turnsUntil(() => partway.held.reached, 'the first walk') }],
  ];
  // Each order is its own case, so one that fails leaves the others to run.
  for (const [order, options] of orders) await t.test(order, async (each) => {
    const ended = await makerEnds(each, { moves: true, holding: (made) => {
      repositoryAt(join(made.scratch, 'repository'), { README: 'fixture\n' });
      newline(made);
    }, ...options });
    const unread = join(ended.scratch, 'repository', '.git');
    const read = options.files === partway.held.files ? ended.began.filter((at) => !at.startsWith(`${unread}${sep}`)) : ended.began;
    retainedInTime(ended, removed, order, read);
  });
  await t.test('a removal that keeps the directory by its own row, its walk answering at the deadline, names only the directory', async (each) => {
    const here = world(each);
    const path = await here.make(OTHER);
    mkdirSync(join(path, 'a'));
    writeFileSync(join(path, 'a', '.git'), 'gitdir: /nowhere\n');
    mkdirSync(join(path, 'b'));
    writeFileSync(join(path, 'b', 'file'), 'file\n');
    // The walk's read of the last folder answers as the deadline passes; L1 takes no checkout for a directory another dispatch made.
    let left = 1_000;
    const files = { ...promises, readdir: async (at, ...rest) => {
      const entries = await promises.readdir(at, ...rest);
      if (at === join(path, 'b')) left = 0;
      return entries;
    } };
    const ended = await here.remove(path, { files, timeLeft: () => left, after: () => () => {} });
    assert.deepEqual(ended.left.map(({ path: at, row }) => [at, row.startsWith(IN_TIME)]), [[path, false]], JSON.stringify(ended.left));
  });

  let asked = false;
  const unread = await makerEnds(t, { moves: true, read: () => { asked = true; return new Promise(() => {}); }, during: () => turnsUntil(() => asked, 'the read of the labels') });
  retainedInTime(unread, removed, 'the read of the labels', [unread.scratch]);
  assert.equal(unread.removals.filter(({ event }) => event === 'labels.unread').length, 1, 'the read that gave no answer is recorded as failed');

  const unanswered = await makerEnds(t, { moves: true, hanging: true });
  retainedInTime(unanswered, removed, 'a call to git before L1 walks the directory', [unanswered.scratch]);

  // Git is asked where the repository's git directories are once the first walk has read every path.
  const walked = await makerEnds(t, { moves: true, hanging: (args) => args.includes('rev-parse'), holding: (made) => {
    repositoryAt(join(made.scratch, 'repository'), { README: 'fixture\n' });
    newline(made);
  } });
  retainedInTime(walked, removed, 'a call to git after L1 walks the directory', walked.began);

  // Git is asked to forget a worktree whose directory the deletion removed.
  const forgetting = await makerEnds(t, { moves: true, hanging: (args) => args.includes('remove'), holding: ({ scratch, repository }) => worktreeAt(repository, join(scratch, 'tree'), 'rigger-12-tree') });
  assert.ok(forgetting.listed.includes(join(forgetting.scratch, 'tree')), 'git listed the worktree as the removal began');
  retainedInTime(forgetting, removed, 'a call to git forgetting a worktree', [join(forgetting.scratch, 'tree')]);

  // The removal's first git call waits behind another that never answers, until well past the deadline.
  const waiting = await makerEnds(t, { moves: true, queued: true, passed: async ({ controlled }) => {
    await controlled.advance(20 * START_TO_CLOSE);
    for (let turns = 0; turns < 1_000; turns += 1) await new Promise((resolve) => { setImmediate(resolve); });
  } });
  retainedInTime(waiting, removed, 'a git call waiting its turn', [waiting.scratch]);
  assert.equal(waiting.gitStarts, 1, 'the waiting call never starts once the deadline has passed');

  // The deletion's calls are held from its first removal until after the dispatch has ended.
  const slow = recordedFiles((name) => name === 'unlink');
  const deleting = await makerEnds(t, { moves: true, files: slow.files, holding: newline, during: () => turnsUntil(slow.held, 'the deletion'), passed: async () => {
    slow.release();
    await quiet(slow);
  } });
  retainedInTime(deleting, removed, 'the deletion', deleting.onDisk);
  assert.ok(existsSync(deleting.scratch), 'once let go, the deletion starts no call past the deadline, so the directory stays');
});

// proves R-WORK-78
test('given a removal by asynchronous deletion in place that fails partway through, L3\'s activity hands on the dispatch\'s outcome as it does where the removal succeeds, and each remaining path is retained and named', async (t) => {
  const removed = await makerEnds(t);
  const failure = (call, path) => Promise.reject(Object.assign(new Error(`EIO: i/o error, ${call} '${path}'`), { code: 'EIO' }));
  const failing = recordedFiles();
  const unlinking = { ...failing.files, unlink: async (path) => (path.endsWith(`${sep}${join('7', 'file')}`) ? failure('unlink', path) : failing.files.unlink(path)) };
  // Only the deletion reads a folder's entries by name alone; the walks before it read their types.
  const reading = { ...failing.files, readdir: async (path, ...rest) => (rest.length === 0 && path.endsWith(`${sep}7`) ? failure('scandir', path) : failing.files.readdir(path, ...rest)) };
  for (const [what, files] of [['unlinking a file under a folder', unlinking], ['reading a folder\'s entries during the deletion', reading]]) {
    const ended = await makerEnds(t, { files });
    assert.deepEqual([ended.outcome, ended.settle], [removed.outcome, removed.settle], what);
    const remaining = [ended.scratch, join(ended.scratch, '7'), join(ended.scratch, '7', 'file')];
    assert.deepEqual(ended.after, remaining, `${what}: everything else went`);
    named(ended, remaining, what);
  }
});
