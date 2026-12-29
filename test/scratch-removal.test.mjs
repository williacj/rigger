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
import { repositoryAt } from './git-repository.mjs';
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
  const sweeping = here.removeCard({ files: sweep.files });
  await turnsUntil(sweep.held, 'the deletion of the card\'s directories');
  assert.deepEqual(await here.remove(again, { dispatch: OTHER }), { left: [], unrecorded: [] }, 'a removal reaching the directory the card\'s removal is deleting');
  assert.deepEqual(await here.remove(again, { dispatch: OTHER, escalated: true }), { left: [], unrecorded: [] }, 'and one for a card carrying the escalation label');
  assert.ok(existsSync(again), 'the removal left the directory to the removal of the card\'s directories');
  sweep.release();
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
 * calls. `during` is awaited once the dispatch has started, before the clock moves, and so is the
 * first git call that never answers where `hanging` is set; `passed` is called once the clock has
 * moved as far as it will. It answers the activity's outcome, what L2's settle of the maker then answered, the
 * removal's events, the log, and the scratch directory.
 */
async function makerEnds(t, { read = async () => false, hanging = false, queued = false, moves = false, files, during = async () => {}, passed = () => {} } = {}) {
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
    if (!(hang && command === 'git')) return spawn(command, args, options);
    gitStarts += 1;
    const child = controlled.scriptedChild(command, options);
    table.push({ pid: child.pid, group: child.pid, ppid: host.pid(), state: 'S', name: command, command, started: 'Thu Oct 29 12:00:00 2026' });
    hung();
    return child;
  };
  const now = () => NOW + host.clock.now();
  let scratch;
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
      return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout, scratch };
    },
    dispatch: async () => {
      hang = hanging || queued;
      // Another git call of the process, which never answers, holds the queue every git call waits in.
      if (queued) void workspaces({ host, repository, timeout: 10 * START_TO_CLOSE, emitter: { emit() {} } }).listing().catch(() => {});
      return { exit: 1, stdout: Buffer.from(''), stderr: Buffer.from('') };
    },
    l2: { carriesEscalation: (...asked) => read(...asked) },
    removeScratch: (ended) => removeScratch({ host, state: join(here.directory, 'state'), repository, sink: here.sink, record: here.events, files, ...ended }),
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
    await controlled.advance(at);
    for (let turns = 0; turns < 100; turns += 1) await new Promise((resolve) => { setImmediate(resolve); });
  }
  // A dispatch the deadline ends has ended by now, before `passed` lets anything held go on.
  if (moves) await turnsUntil(() => settled !== undefined, 'the dispatch\'s end within its start-to-close timeout');
  else await running;
  const onDisk = existsSync(scratch) ? [scratch, ...under(scratch)] : [];
  await passed({ controlled });
  hang = false;
  const settle = await new MockActivityEnvironment({ startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: now() }).run(here.acts.settleMaker, { card: CARD });
  const removals = here.events().filter(({ event }) => ['workspace.left', 'workspace.removed', 'labels.unread'].includes(event)).map(({ event, path, row, reason }) => ({ event, path, row, reason }));
  return { outcome: settled, settle, removals, log, scratch, onDisk, clock: settledAt, gitStarts };
}

/** How many folders the scratch directory of a dispatch here holds. */
const FEW = 20;

/** The row of `R-WORK-78` that retains what a removal could not remove in time, by how its "Situation" opens. */
const IN_TIME = 'a removal that fails wholly or partway through, or a check that git or the file system gives no answer to';

/**
 * Asserts `ended` handed on the outcome `removed` did, before its start-to-close timeout, and retained
 * and named each path its scratch directory still held as it ended, in the event record and the log,
 * as not removed in time, for `why`. Where `whole` is set, L1 had not read what the directory holds,
 * and names the directory alone, retained whole.
 */
function retainedInTime(ended, removed, why, { whole = false } = {}) {
  assert.deepEqual([ended.outcome, ended.settle], [removed.outcome, removed.settle], `${why}: the outcome is handed on as it is where the removal succeeds`);
  assert.ok(ended.clock < START_TO_CLOSE, `${why}: the dispatch ended ${ended.clock} ms into its attempt`);
  assert.ok(ended.onDisk.includes(ended.scratch), why);
  const left = ended.removals.filter(({ event }) => event === 'workspace.left');
  assert.ok(ended.onDisk.length > 1, `${why}: the directory still holds what it held`);
  assert.deepEqual(left.map(({ path }) => path).sort(), whole ? [ended.scratch] : [...ended.onDisk].sort(), `${why}: each path still there is named: ${JSON.stringify(ended.removals)}`);
  for (const { path, row } of left) {
    assert.ok(row.startsWith(IN_TIME), `${why}: ${path} is retained by the row for a removal not ended in time`);
    assert.ok(ended.log.some((line) => line.includes(path) && line.includes(IN_TIME)), `${why}: the log names ${path}`);
  }
}

// proves R-WORK-78
test('where the read of the card\'s labels, a call to git or the deletion has not ended at the dispatch\'s deadline, L3\'s activity hands on the dispatch\'s outcome as it does where the removal succeeds, and the scratch directory is retained and named', async (t) => {
  assert.ok(START_TO_CLOSE < GIT_TIMEOUT, 'only the deadline can end a git call here');
  const removed = await makerEnds(t);
  assert.equal(existsSync(removed.scratch), false, `the removal succeeds unhindered: ${JSON.stringify(removed.removals)}`);
  assert.deepEqual(removed.outcome, { value: { outcome: 'ran' } });

  let asked = false;
  const unread = await makerEnds(t, { moves: true, read: () => { asked = true; return new Promise(() => {}); }, during: () => turnsUntil(() => asked, 'the read of the labels') });
  retainedInTime(unread, removed, 'the read of the labels', { whole: true });
  assert.equal(unread.removals.filter(({ event }) => event === 'labels.unread').length, 1, 'the read that gave no answer is recorded as failed');

  const unanswered = await makerEnds(t, { moves: true, hanging: true });
  retainedInTime(unanswered, removed, 'a call to git', { whole: true });

  // The removal's first git call waits behind another that never answers, until well past the deadline.
  const waiting = await makerEnds(t, { moves: true, queued: true, passed: async ({ controlled }) => {
    await controlled.advance(20 * START_TO_CLOSE);
    for (let turns = 0; turns < 1_000; turns += 1) await new Promise((resolve) => { setImmediate(resolve); });
  } });
  retainedInTime(waiting, removed, 'a git call waiting its turn', { whole: true });
  assert.equal(waiting.gitStarts, 1, 'the waiting call never starts once the deadline has passed');

  // The deletion's calls are held from its first removal until after the dispatch has ended.
  const slow = recordedFiles((name) => name === 'unlink');
  const deleting = await makerEnds(t, { moves: true, files: slow.files, during: () => turnsUntil(slow.held, 'the deletion'), passed: async () => {
    slow.release();
    await quiet(slow);
  } });
  retainedInTime(deleting, removed, 'the deletion');
  assert.ok(existsSync(deleting.scratch), 'once let go, the deletion starts no call past the deadline, so the directory stays');
});

// proves R-WORK-78
test('given a removal by asynchronous deletion in place that fails partway through, L3\'s activity hands on the dispatch\'s outcome as it does where the removal succeeds, and each remaining path is retained and named', async (t) => {
  const removed = await makerEnds(t);
  const failing = recordedFiles();
  const refused = (path) => path.endsWith(`${sep}${join('7', 'file')}`);
  const files = { ...failing.files, unlink: async (path) => (refused(path) ? Promise.reject(Object.assign(new Error(`EIO: i/o error, unlink '${path}'`), { code: 'EIO' })) : failing.files.unlink(path)) };
  const ended = await makerEnds(t, { files });
  assert.deepEqual([ended.outcome, ended.settle], [removed.outcome, removed.settle]);
  const remaining = [ended.scratch, join(ended.scratch, '7'), join(ended.scratch, '7', 'file')];
  assert.deepEqual([ended.scratch, ...under(ended.scratch)], remaining, 'everything else went');
  const left = ended.removals.filter(({ event }) => event === 'workspace.left');
  assert.deepEqual(left.map(({ path }) => path).sort(), remaining, JSON.stringify(left));
  for (const { path, row } of left) {
    assert.ok(row.startsWith(IN_TIME), row);
    assert.ok(ended.log.some((line) => line.includes(path) && line.includes(row)), `the log names ${path}`);
  }
});
