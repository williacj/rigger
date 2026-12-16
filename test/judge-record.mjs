// ABOUTME: What L1 records of a judge's directory, built by hand for tests: the digest of a tree's
// identity, a `workspace.made` holding one for each tree there, a `workspace.making`, and records
// and trees L1 cannot read.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs, { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname, join } from 'node:path';

import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';

/**
 * The digest of what identifies the worktree at `path`, derived here apart from L1's own code, from
 * #1727's placement rulings: the device and inode of the tree and of its `.git` file, that file's
 * status-change time in nanoseconds, and its bytes.
 */
export function treeDigest(path) {
  const [own, git] = [path, join(path, '.git')].map((at) => lstatSync(at, { bigint: true }));
  return createHash('sha256').update(`${own.dev}:${own.ino}:${git.dev}:${git.ino}:${git.ctimeNs}:`).update(readFileSync(join(path, '.git'))).digest('hex');
}

/** The real path of `path`, whose parent is there though `path` itself may not be. */
const realOf = (path) => join(realpathSync.native(dirname(path)), basename(path));

/** The `workspace.made` L1 records for the judge's directory `path` holding `trees`, as they are now. */
export const madeNow = (path, trees = ['main', 'head']) => ({
  layer: 'L1', event: 'workspace.made', card: 42, role: 'reviewer', path: realOf(path),
  identities: Object.fromEntries(trees.map((tree) => [tree, treeDigest(join(path, tree))])),
});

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
 * not read, having checked that one did. L0's own look at the same path still succeeds, so it is
 * L1's rule on a tree it cannot identify that answers, not an earlier failed check.
 */
export async function whileUnreadable(t, ending, act) {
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
    answer = await act();
  } finally {
    mocked.mock.restore();
    syncBuiltinESMExports();
  }
  assert.ok(refused > 0, `nothing read a path ending in ${ending}`);
  return answer;
}
