// ABOUTME: Controlled dispatches of L1 whose reads a test fails part by part, over the injected process
// table of `trackerWorld` and a clock only the test moves.

import assert from 'node:assert/strict';
import { mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

import { entrySigns, readGroups } from '../src/execution/groups.mjs';
import { dispatch, preparationStop, signsStanding } from '../src/execution/run.mjs';
import { runUntilStopped } from '../src/substrate/process.mjs';
import { manualClock } from './clock-report-world.mjs';
import { trackerWorld, turn } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** A read that never answers, so it ends at L0's deadline for it. */
export const HANGS = { hold() {} };
/** A read `ps` or `lsof` ends by writing to standard error, as each does on a failure (`run` in `src/substrate/process.mjs`). */
export const failing = (reason) => ({ status: 0, stdout: '', stderr: reason });
/** Each way a read fails, as `run` documents the tools and Node reporting it. */
export const WAYS = {
  'passes its deadline': HANGS,
  'the tool ends with a failure': { error: Object.assign(new Error('the tool failed'), { code: 2 }), stdout: '', stderr: '' },
  'the tool writes to standard error': failing('the kernel table could not be read'),
  'the tool cannot start': { error: Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }), stdout: '', stderr: '' },
  'its output cannot be parsed': { status: 0, stdout: 'no row of any tool\n', stderr: '' },
};
/** When each process of the controlled table started, in seconds, as `trackerWorld` prints it. */
export const STARTED = Date.UTC(2026, 9, 29, 12) / 1000;

/**
 * `count` dispatches over one process table, clock, host and record. Time passes only as `advance`
 * and `runsUntil` move it.
 *
 * `fail(part, answer, times)` has the next `times` reads of `part` answer `answer`, and `heal(part)`
 * ends that. A part is `whole`, the tracker's read of the table; `standing`, the read of it that
 * shows recorded processes gone; `group`; `starts`, a later read's first of the group; `descendants`;
 * `workspace` or `scratch`, a listing of working directories. `lsof` is asked one question
 * for both directories, so the world takes a listing as the one L0 last read the identity of, and in
 * an ending, which reads none, as the workspace's until it answers that nothing works there or fails.
 */
export function failedReadWorld(t, { count = 1, timeout = 600_000 } = {}) {
  const clock = manualClock(0);
  // The time of day is never the elapsed time, so a value of one compared with the other shows.
  let ahead = 7_200_000;
  clock.now = () => clock.elapsed() + ahead;
  const table = new Map();
  const models = Array.from({ length: count }, (_, at) => trackerWorld(clock, 900_000_010 + 100 * at, table));
  const [first] = models;
  const root = realpathSync.native(temporaryDirectory('rigger-failed-read-', { context: t }));
  const state = join(root, 'state');
  mkdirSync(state);
  const events = [];
  const faults = new Map();
  const reads = [];
  const sync = [];
  const signals = [];
  const workspaces = [];
  const scratches = [];
  let listed;
  const { stat, spawnSync } = first.host;
  const listing = (args) => {
    const at = args.indexOf('-p');
    const asked = at < 0 ? undefined : args[at + 1].split(',').map(Number);
    const rows = [...table.values()].filter((row) => row.cwd !== undefined && !row.state.startsWith('Z') && (asked === undefined || asked.includes(row.pid)));
    return { status: rows.length > 0 ? 0 : 1, stdout: rows.map((row) => `p${row.pid}\nu${first.host.uid()}\nn${row.cwd}\n`).join(''), stderr: '' };
  };
  const partOf = (tool, args) => {
    if (tool === first.host.lsof) return listed;
    if (args.includes('-A')) return args.at(-1).includes('ppid=') ? 'whole' : 'standing';
    if (args.includes('-g')) return args.at(-1) === 'pid=,stat=,lstart=' ? 'starts' : 'group';
    return args.at(-1) === 'pid=,lstart=' ? 'descendants' : 'other';
  };
  let blocking = false;
  let hanging = false;
  first.inject((tool, args) => {
    const part = partOf(tool, args);
    world.onRead({ part, args });
    // The system reaps an exited process whose parent has gone: one read can still list it, and the next does not.
    for (const row of table.values()) {
      if (row.state !== 'Z' || row.kept) continue;
      if (row.listed) table.delete(row.pid);
      row.listed = true;
    }
    const wanted = part === 'starts' && !faults.has('starts') ? 'group' : part;
    const fault = faults.get(wanted);
    reads.push({ part, args, at: clock.elapsed(), failed: fault !== undefined, blocking });
    if (fault !== undefined && (fault.times -= 1) <= 0) faults.delete(wanted);
    const answer = fault?.answer ?? (tool === first.host.lsof ? listing(args) : undefined);
    if (tool === first.host.lsof && listed === 'workspace' && !workspaces.some((place) => answer.stdout?.includes(`n${place}`))) listed = 'scratch';
    return answer;
  });
  let spawned = 0;
  const host = { ...first.host, clock,
    spawn: () => models[spawned++].host.spawn(),
    spawnSync: (...call) => { sync.push({ args: call[1], at: clock.elapsed() });
      blocking = true;
      // As spawnSync answers a tool it killed at its deadline.
      if (hanging) { clock.advance(clock.elapsed() + call[2].timeout); reads.push({ part: 'other', args: call[1], at: clock.elapsed(), failed: true, blocking }); blocking = false; return { error: Object.assign(new Error('spawnSync ETIMEDOUT'), { code: 'ETIMEDOUT' }), status: null, stdout: '', stderr: '' }; }
      try { return spawnSync(...call); } finally { blocking = false; }
    },
    stat: (path, options) => {
      if (workspaces.includes(path)) listed = 'workspace';
      if (scratches.includes(path)) listed = 'scratch';
      return stat(path, options);
    },
    signal(target, name) {
      if (name !== 0) signals.push({ target, name, at: clock.elapsed() });
      for (const row of [...table.values()]) if (row.state === 'Z' && row.listed && !row.kept) table.delete(row.pid);
      const owner = models.find(({ group }) => Math.abs(target) >= group && Math.abs(target) < group + 100) ?? first;
      // A zombie has ended, and no signal changes that (kill(2)); the shared table would have one continue.
      const zombies = [...table.values()].filter(({ state }) => state === 'Z');
      try { return owner.host.signal(target, name); } finally { for (const row of zombies) row.state = 'Z'; }
    },
  };
  const world = { clock, table, models, state, root, events, reads, sync, signals, workspaces, scratches, host, runs: [], ended: 0, onEvent: () => {}, onRead: () => {} };
  world.sink = { emitter: (context) => ({ emit: (event, fields) => {
    const each = { ...context, event, ...fields, at: clock.elapsed() };
    events.push(each);
    world.onEvent(each);
  } }) };
  world.fail = (part, answer = failing(`the ${part} read failed`), times = Infinity) => { faults.set(part, { answer, times }); };
  /** Has every read that blocks, as the exit cleanup's do, run to its deadline. */
  world.exitReadsHang = () => { hanging = true; };
  world.healAll = () => { faults.clear(); hanging = false; };
  /** How many passes over the first dispatch have begun its workspace's listing, which its own ending makes once. */
  world.passes = () => reads.filter(({ part, args, blocking }) => part === 'workspace' && !blocking && !args.includes('-p')).length - 1;
  /** Whether a read has failed. */
  world.pendingBefore = () => reads.some(({ failed }) => failed);
  world.heal = (part) => faults.delete(part);
  world.start = async ({ id = `d-${world.runs.length}`, card = 2105, ...options } = {}) => {
    const at = world.runs.length;
    const [workspace, scratch] = ['work', 'scratch'].map((name) => join(root, `${name}-${at}`));
    mkdirSync(workspace);
    mkdirSync(scratch);
    workspaces.push(workspace);
    scratches.push(scratch);
    const running = dispatch({ id, card, directory: state, sink: world.sink, command: '/controlled/command', args: [], cwd: workspace, workspace, scratch, env: {}, timeout, host, clock: clock.now, ...options });
    running.then(() => {}, () => {}).then(() => { world.ended += 1; });
    world.runs.push(running);
    await turn(t);
  };
  /** Runs a command of a dispatch's preparation, as `runUntilStopped` has each, in the group of the next model. */
  world.prepare = (id, stopping) => {
    const prepared = preparationStop({ id, card: 2105, stopping, directory: state, sink: world.sink, host });
    return runUntilStopped(prepared, { command: '/controlled/command', args: [], cwd: root, env: {}, timeout, host, emitter: world.sink.emitter({ layer: 'L0', card: 2105, dispatch: id }) });
  };
  /** Ends dispatch `at`'s command, its group kept from emptying where the test sets `world.keeps`, since no pass reads a group once it has emptied. */
  world.finish = (at = 0, ...how) => { listed = 'workspace'; if (world.keeps) world.keepsGroup(models[at].group); models[at].finish(...how); };
  world.advance = async (by) => { clock.advance(clock.elapsed() + by); await turn(t); };
  /** Lets every callback already due run, with the clock still. */
  world.settles = async () => { for (let turns = 0; turns < 40; turns += 1) await turn(t); };
  /** Sets the host's clock `by` milliseconds on, or back, while no time passes. */
  world.setsClock = (by) => { ahead += by; };
  /** Moves the clock on by `step` until `done`, a condition the test names by `what`. */
  world.runsUntil = async (done, what, step = 100) => {
    for (let steps = 0; !done(); steps += 1) {
      assert.ok(steps < 4000, `fixture guard: ${what}`);
      for (let turns = 0; turns < 6 && !done(); turns += 1) await turn(t);
      if (!done()) await world.advance(step);
    }
  };
  world.settled = async () => { await world.runsUntil(() => world.ended === world.runs.length, 'a dispatch did not settle'); return Promise.allSettled(world.runs); };
  /** Has a process run in a group of its own, a child of `parent`, working in `cwd`. */
  world.runsProcess = (pid, { parent = 1, group = pid, ...row } = {}) => { if (!row.kept && table.get(group + 9)?.kept) table.delete(group + 9); table.set(pid, { pid, parent, group, started: 'Thu Oct 29 12:00:00 2026', state: 'S', name: 'controlled', cmd: `controlled ${pid}`, ...row }); return pid; };
  // The table of a running system always lists its first process.
  world.runsProcess(1, { parent: 0 });
  /** Keeps `group` from emptying as its command ends: an exited member its parent never reaps, until the answer is called. */
  world.keepsGroup = (group) => { const pid = world.runsProcess(group + 9, { group, state: 'Z', kept: true }); return () => table.delete(pid); };
  world.isEnded = (pid) => !table.has(pid) || table.get(pid).state === 'Z';
  /** The signs the record holds, by what each names, as a start reads them. */
  world.recorded = () => named(entrySigns(readGroups(state)));
  /** The signs that stand now, as L3 reads them at a claim. */
  world.standing = () => named(signsStanding(state, { host }));
  world.named = (event) => events.filter((each) => each.event === event);
  t.after(async () => {
    faults.clear();
    for (let at = 0; at < spawned; at += 1) world.finish(at);
    await world.settled();
  });
  return world;
}

/** `signs` by what each names, sorted, so a test compares them whatever order they stand in. */
const named = (signs) => signs.map(({ kind, pid, group, directory, dispatch: id }) => (kind === 'unended' ? `process ${pid}` : kind !== 'read' ? kind : id !== undefined ? `dispatch ${id}` : group !== undefined ? `group ${group}` : `directory ${directory}`)).sort();
