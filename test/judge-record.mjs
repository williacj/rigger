// ABOUTME: What L1 records of a judge's directory, for tests: a `workspace.made` from L1's own make, with
// git answered in process, a `workspace.making` built by hand, and records and trees L1 cannot read.

import assert from 'node:assert/strict';
import fs, { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname, join } from 'node:path';

import { makeJudgeDirectory } from '../src/execution/workspace.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/**
 * What tells the worktree at `path` from another made there, as the file system answers it: the device
 * and inode of the tree and of its `.git` file, that file's status-change time and its bytes. It is
 * read here to check a fixture's premise, and is not the form L1 records it in.
 */
export function treeAsRead(path) {
  const [own, git] = [path, join(path, '.git')].map((at) => lstatSync(at, { bigint: true }));
  return { own: [own.dev, own.ino], git: [git.dev, git.ino], changed: git.ctimeNs, bytes: readFileSync(join(path, '.git'), 'utf8') };
}

/** The real path of `path`, whose parent is there though `path` itself may not be. */
const realOf = (path) => join(realpathSync.native(dirname(path)), basename(path));

/**
 * A stand-in for L0's workspace adapter factory, `workspaces`, for L1's make of a judge's directory
 * from `repository`, a directory's real path, answering in process what that make asks, each as
 * `src/substrate/worktrees.mjs` documents it. Unlike the sweep's, it writes, as git does: an add
 * forgets registrations whose directories are gone, makes the directories leading to the worktree and
 * the worktree, detached, with a `.git` file naming its administrative directory; a remove deletes the
 * directory and its registration. Nothing is ever locked, so `unlock` is never asked. That a real
 * `git worktree add` renews the `.git` file's status-change time is the host tests' to show.
 */
export function inProcessWorktrees(repository) {
  const commit = '1'.repeat(40);
  const linked = new Set();
  const listing = async () => [
    { at: repository, branch: 'main', detached: false, locked: undefined },
    ...[...linked].map((at) => ({ at, branch: undefined, detached: true, locked: undefined })),
  ];
  return () => ({
    listing,
    topLevel: async () => repository,
    isWorktree: async (path) => existsSync(join(path, '.git')) && linked.has(realpathSync.native(path)),
    fetchMainLine: async () => ({ commit }),
    holdsAfterFetch: async () => ({ held: true }),
    makeDetached: async (path) => {
      for (const at of linked) if (!existsSync(at)) linked.delete(at);
      mkdirSync(path, { recursive: true });
      writeFileSync(join(path, '.git'), `gitdir: ${join(repository, '.git', 'worktrees', basename(path))}\n`);
      linked.add(realpathSync.native(path));
    },
    remove: async (path) => {
      rmSync(path, { recursive: true });
      linked.delete(path);
    },
  });
}

/**
 * L1's own make of card 42's judge's directory for `role` under the worktree root `root`, through
 * `inProcessWorktrees`: its `path`, `make`, which may be called again and hands the root to L1 as
 * `through` spells it, `events`, what L1 recorded, `made`, the latest `workspace.made` among them, and
 * `listed`, what the stand-in lists. The repository and the record lie outside `root`, in a temporary
 * directory removed when `t` ends.
 */
export function judgeMaker(t, root, role = 'reviewer') {
  const beside = temporaryDirectory('rigger-judge-record-', { context: t });
  const [repository, state] = [join(realpathSync.native(beside), 'repository'), join(beside, '.rigger')];
  mkdirSync(repository);
  const worktrees = inProcessWorktrees(repository);
  const sink = openSink({ directory: state, run: 'r-made', now: () => 0 });
  const events = () => readEvents(state);
  return {
    path: join(root, 'judges', 'rigger-42', role),
    make: (through = root) => makeJudgeDirectory({ root: through, topic: 'rigger-{number}', card: 42, role, head: '2'.repeat(40), repository, sink, record: events, worktrees }),
    events,
    made: () => events().findLast(({ layer, event }) => layer === 'L1' && event === 'workspace.made'),
    listed: worktrees().listing,
  };
}

/** A judge's directory L1 made, at `path` under a temporary worktree root `root`, and `made`, the `workspace.made` L1 recorded for it. */
export async function madeByL1(t, role) {
  const root = temporaryDirectory('rigger-leftovers-', { context: t });
  const maker = judgeMaker(t, root, role);
  await maker.make();
  return { root, path: maker.path, made: maker.made(), maker };
}

/** The `workspace.making` L1 records for the judge's directory `path` before it adds `main`. */
export const makingNow = (path) => ({ layer: 'L1', event: 'workspace.making', card: 42, role: 'reviewer', path: realOf(path) });

/** Records the start a make of the judge's directory `path` leaves through `sink`, as L1 does. */
export const startRecorded = (sink, path, card = 42) => sink.emitter({ layer: 'L1', card }).emit('workspace.making', { role: basename(path), path: realOf(path) });

/** `events()`'s events, each `workspace.made` holding no digest for any of `trees`, as where L1 could not read one. */
export const withoutDigests = (events, trees) => () => events().map((event) => (event.identities === undefined ? event
  : { ...event, identities: Object.fromEntries(Object.entries(event.identities).filter(([tree]) => !trees.includes(tree))) }));

/** `events()`'s events, without any make of a judge's directory. */
export const withoutMakes = (events) => () => events().filter(({ event }) => !['workspace.made', 'workspace.making'].includes(event));

/** An event record under `directory` that its reader cannot read: one whole line that is no event. */
export function damagedRecord(directory) {
  const state = join(directory, 'damaged');
  mkdirSync(dirname(streamPath(state)), { recursive: true });
  writeFileSync(streamPath(state), 'no event\n');
  const record = () => readEvents(state);
  assert.throws(record, /is not a recorded event/);
  return record;
}

/** The record of another engine, with a state directory of its own under `directory`, which made no judge's directory. */
export function secondEngineRecord(directory) {
  const state = join(directory, 'second-engine');
  openSink({ directory: state, run: 'r-second', now: () => 0 }).emitter({ layer: 'L3' }).emit('pull', {});
  assert.equal(readEvents(state).length, 1);
  return () => readEvents(state);
}

/**
 * Answers what `act` does while L1's read of what identifies a tree, the one `lstatSync` of a path
 * ending in `ending` that asks for big integers, fails as the file system answers for a path it may
 * not read, having checked that it does fail and that one such read was made. L0's own look at the same path still succeeds, so it is
 * L1's rule on a tree it cannot identify that answers, not an earlier failed check. Where `read` is
 * false it does not ask that one did, for an answer L1 owes before it identifies any tree.
 */
export async function whileUnreadable(t, ending, act, { read = true } = {}) {
  const lstat = fs.lstatSync;
  let refused = 0;
  const mocked = t.mock.method(fs, 'lstatSync', (at, ...rest) => {
    if (!String(at).endsWith(ending) || rest[0]?.bigint !== true) return lstat(at, ...rest);
    refused += 1;
    throw Object.assign(new Error(`EACCES: permission denied, lstat '${at}'`), { code: 'EACCES' });
  });
  syncBuiltinESMExports();
  let answer;
  try {
    assert.throws(() => lstatSync(ending, { bigint: true }), { code: 'EACCES' });
    refused = 0;
    answer = await act();
  } finally {
    mocked.mock.restore();
    syncBuiltinESMExports();
  }
  if (read) assert.ok(refused > 0, `nothing read a path ending in ${ending}`);
  return answer;
}
