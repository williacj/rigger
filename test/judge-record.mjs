// ABOUTME: What L1 records of a judge's directory, for tests: a `workspace.made` from L1's own make, with
// git answered in process, a `workspace.making` written by hand, and records and trees L1 cannot read.

import assert from 'node:assert/strict';
import fs, { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
 * The file system as it is. Git is another process, so what a test makes this process's `node:fs` answer
 * does not reach it, and `inProcessGit` reads through these.
 */
const disk = { ...fs, realpathSync: { ...fs.realpathSync } };

/** The two commits `inProcessGit`'s repository holds unless a test names its own: the main line's and a pull request's head. */
const COMMITS = { main: '1'.repeat(40), head: '2'.repeat(40) };

/**
 * Git on `repository`, a directory, as L1 is answered through L0's workspace adapter, modelled in
 * process for a test in a tier that may not run L0's. `worktrees` is the adapter factory, as
 * `workspaces` is; `git` is the adapter it answers with, which a test also plays the judge through.
 *
 * It answers what L1's make and check of a judge's directory ask, each as `src/substrate/worktrees.mjs`
 * documents it and with what git 2.54.0 answered L0's own adapter on 2026-12-16. "the in-process git
 * answers each request of L1's judge make and check as L0's adapter does on real git", in
 * `test/judge-directory.test.mjs`, puts the same requests to both. It models no lock, no branch but
 * the main line's and no `rejectFailedChecks`, so a request that needs one throws instead of
 * answering. That a real `git worktree add` renews the `.git` file's status-change time is the host
 * tests' to show.
 */
export function inProcessGit(repository, { main, head } = COMMITS) {
  const top = disk.realpathSync.native(repository);
  // Each linked worktree's path, by the administrative directory git names after the path's last
  // segment, adding a number where one of that name is registered.
  const linked = new Map();
  const admin = (path) => {
    for (let count = ''; ; count = Number(count) + 1) {
      const at = join(top, '.git', 'worktrees', `${basename(path)}${count}`);
      if (!linked.has(at)) return at;
    }
  };
  const gitfile = (path) => {
    const held = disk.lstatSync(join(path, '.git'), { throwIfNoEntry: false });
    return held?.isFile() ? /^gitdir: (.*)\n$/.exec(disk.readFileSync(join(path, '.git'), 'utf8'))?.[1] : undefined;
  };
  const refused = (args, line) => Object.assign(new Error(`\`git ${args.join(' ')}\` exited 128: ${line}`), { exit: 128, stderr: `${line}\n` });
  const git = {
    topLevel: async () => top,
    // Git lists the main worktree first and the linked ones after it by path, whether or not their directories are there.
    listing: async () => [
      { at: top, branch: 'main', detached: false, locked: undefined },
      ...[...linked.values()].sort().map((at) => ({ at, branch: undefined, detached: true, locked: undefined })),
    ],
    isWorktree: async (path) => {
      const real = disk.existsSync(path) ? disk.realpathSync.native(path) : undefined;
      // L0 reads git's answer a line to each path, so a path holding a newline reads as no worktree.
      return real !== undefined && !real.includes('\n') && disk.statSync(real).isDirectory() && linked.has(gitfile(real));
    },
    fetchMainLine: async () => ({ branch: 'main', commit: main }),
    holdsAfterFetch: async (commit) => {
      if (!/^[0-9a-f]{40}$/.test(commit)) return { held: false, why: `git does not read ${commit} as a full object name` };
      return [main, head].includes(commit) ? { held: true } : { held: false, why: `fatal: git upload-pack: not our ref ${commit}` };
    },
    makeDetached: async (path, commit) => {
      await git.prune(); // As L0 does before each add.
      const args = ['worktree', 'add', '--quiet', '--detach', path, commit];
      if (![main, head].includes(commit)) throw refused(args, `fatal: invalid reference: ${commit}`);
      const there = disk.lstatSync(path, { throwIfNoEntry: false });
      const empty = disk.existsSync(path) && disk.statSync(path).isDirectory() && disk.readdirSync(path).length === 0;
      if (there !== undefined && !empty) throw refused(args, `fatal: '${path}' already exists`);
      mkdirSync(path, { recursive: true });
      const name = admin(path);
      writeFileSync(join(path, '.git'), `gitdir: ${name}\n`);
      linked.set(name, disk.realpathSync.native(path));
    },
    // Git forgets each registration whose directory is gone.
    prune: async () => {
      for (const [name, at] of linked) if (!disk.existsSync(join(at, '.git'))) linked.delete(name);
    },
    remove: async (path) => {
      const args = ['worktree', 'remove', '--force', path];
      const real = disk.existsSync(path) ? disk.realpathSync.native(path) : path;
      if (real === top) throw refused(args, `fatal: '${path}' is a main working tree`);
      const [name] = [...linked].find(([, at]) => at === real) ?? [];
      if (name === undefined) throw refused(args, `fatal: '${path}' is not a working tree`);
      if (!disk.existsSync(real)) { linked.delete(name); return; } // Git forgets one whose directory is gone.
      assert.equal(gitfile(real), name, `${path} is no longer the worktree git registered there, which this model does not answer for`);
      rmSync(real, { recursive: true });
      linked.delete(name);
    },
  };
  const worktrees = ({ repository: asked, rejectFailedChecks = false }) => {
    assert.equal(disk.realpathSync.native(asked), top, 'this models one repository');
    assert.equal(rejectFailedChecks, false, 'this models the make of a judge\'s directory, which hands L0 no rejectFailedChecks');
    return git;
  };
  return { git, worktrees };
}

/**
 * L1's own make of card 42's judge's directory for `role` under the worktree root `root`, through
 * `inProcessGit`: its `path`, `make`, which may be called again and hands the root to L1 as `through`
 * spells it, `sink` and `events`, what L1 recorded, `made`, the latest `workspace.made` among them,
 * `repository`, and `git`, through which a test plays the judge. The repository and the record lie outside `root`, in a temporary
 * directory removed when `t` ends.
 */
export function judgeMaker(t, root, role = 'reviewer') {
  const beside = temporaryDirectory('rigger-judge-record-', { context: t });
  const [repository, state] = [join(beside, 'repository'), join(beside, '.rigger')];
  mkdirSync(repository);
  const { git, worktrees } = inProcessGit(repository);
  const sink = openSink({ directory: state, run: 'r-made', now: () => 0 });
  const events = () => readEvents(state);
  return {
    path: join(root, 'judges', 'rigger-42', role),
    make: (through = root) => makeJudgeDirectory({ root: through, topic: 'rigger-{number}', card: 42, role, head: COMMITS.head, repository, sink, record: events, worktrees }),
    sink,
    events,
    made: () => events().findLast(({ layer, event }) => layer === 'L1' && event === 'workspace.made'),
    repository,
    git,
  };
}

/** A judge puts a detached worktree of its own at `at`, having moved what was there, if anything, to `aside`. */
export async function replacedWorktree(git, at, aside) {
  if (aside !== undefined) renameSync(at, aside);
  await git.makeDetached(at, COMMITS.head);
}

/** A judge's directory L1 made, at `path` under a temporary worktree root `root`, `made`, the `workspace.made` L1 recorded for it, and its `maker`. */
export async function madeByL1(t, role) {
  const root = temporaryDirectory('rigger-leftovers-', { context: t });
  const maker = judgeMaker(t, root, role);
  await maker.make();
  return { root, path: maker.path, made: maker.made(), maker };
}

/** Records the start a make of the judge's directory `path` leaves through `sink`, as L1 does. */
export const startRecorded = (sink, path, card = 42) => sink.emitter({ layer: 'L1', card }).emit('workspace.making', { role: basename(path), path: realOf(path) });

/** The reader of an event record of its own under `directory`, which `write` wrote through the sink it is handed. */
export function recordOf(directory, write) {
  const state = join(directory, 'handed');
  write(openSink({ directory: state, run: 'r-handed', now: () => 0 }));
  return () => readEvents(state);
}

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

/** The absolute path `at` names, where `at` is a path in any form a `node:fs` call takes: a string, a `Buffer` or a file URL. */
export const pathOf = (at) => resolve(at instanceof URL ? fileURLToPath(at) : String(at));

/**
 * What `call`, `lstat` or `stat`, answers for `path` where a directory above it may not be searched.
 * Captured on 2026-12-16 with Node v26.13.0 on macOS 27.2, as a user other than root, by `lstatSync` and
 * `statSync`, both asking for big integers, of `.git` in a directory of mode 000: this message, `errno`,
 * `code`, `syscall` and `path` each time.
 */
const unsearchable = (call, path) => Object.assign(new Error(`EACCES: permission denied, ${call} '${path}'`), { errno: -13, code: 'EACCES', syscall: call, path });

/** What `fstatSync`, which names no path, answers for a descriptor it cannot read: one already closed, captured as `unsearchable` says. */
const badDescriptor = () => Object.assign(new Error('EBADF: bad file descriptor, fstat'), { errno: -9, code: 'EBADF', syscall: 'fstat' });

/**
 * Answers what `act` does while L1's read of what identifies a tree fails for the path ending in
 * `ending`, whichever call L1 reads it by: an `lstatSync`, a `statSync`, or an `fstatSync` of a
 * descriptor opened there, each asking for big integers, as a read of nanoseconds must. It checks that
 * one such read was made. Any other look at the path, L0's and the test's own among them, still
 * succeeds, so it is L1's rule on a tree it cannot identify that answers, not an earlier failed check.
 * Where `read` is false it does not ask that one was, for an answer L1 owes before it identifies any tree.
 */
export async function whileUnreadable(t, ending, act, { read = true } = {}) {
  const { lstatSync: lstat, statSync: stat, fstatSync: fstat, openSync: open } = fs;
  const opened = new Set();
  let refused = 0;
  const failing = (look, there, failure) => (at, ...rest) => {
    if (!there(at) || rest[0]?.bigint !== true) return look(at, ...rest);
    refused += 1;
    throw failure(at);
  };
  const named = (at) => pathOf(at).endsWith(ending);
  const mocks = [
    t.mock.method(fs, 'lstatSync', failing(lstat, named, (at) => unsearchable('lstat', pathOf(at)))),
    t.mock.method(fs, 'statSync', failing(stat, named, (at) => unsearchable('stat', pathOf(at)))),
    t.mock.method(fs, 'fstatSync', failing(fstat, (fd) => opened.has(fd), badDescriptor)),
    t.mock.method(fs, 'openSync', (at, ...rest) => {
      const fd = open(at, ...rest);
      opened[named(at) ? 'add' : 'delete'](fd);
      return fd;
    }),
  ];
  syncBuiltinESMExports();
  let answer;
  try {
    for (const identify of [lstatSync, statSync]) assert.throws(() => identify(ending, { bigint: true }), { code: 'EACCES' }, 'the read was not made to fail');
    refused = 0;
    answer = await act();
  } finally {
    for (const { mock } of mocks) mock.restore();
    syncBuiltinESMExports();
  }
  if (read) assert.ok(refused > 0, `nothing read a path ending in ${ending}`);
  return answer;
}

/**
 * Makes this process's reads of the real path of `at` by `realpathSync.native` fail as the file system
 * answers them while the symbolic link `link` is gone: `link` is moved beside itself for each such read
 * and moved back once the read has answered. Every other read is the file system's own. Answers
 * `failed`, the code of each read it made fail, and `restore`, which ends it.
 */
export function realPathUnread(at, link) {
  const native = fs.realpathSync.native;
  const failed = [];
  fs.realpathSync.native = (path, ...rest) => {
    if (pathOf(path) !== at) return native(path, ...rest);
    renameSync(link, `${link}-in-flight`);
    try {
      return native(path, ...rest);
    } catch (error) {
      failed.push(error.code);
      throw error;
    } finally {
      renameSync(`${link}-in-flight`, link);
    }
  };
  return { failed, restore: () => { fs.realpathSync.native = native; } };
}

/**
 * Whether `message` names the path `at` whole, whatever words surround it: either bare, coming at the
 * start or after white space and followed by the end, white space, or a comma, semicolon, colon or
 * full stop that itself ends there or before white space; or quoted whole in one kind of quote mark
 * or backtick; or standing alone between round brackets, as in `(head)`. A longer name beginning
 * with it, such as `head.bak`, `(head.bak)`, `head-old` or `head,backup` for `head`, is not it.
 */
export function namesPath(message, at) {
  const escaped = at.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const bare = `(?:^|(?<=\\s))${escaped}(?=$|\\s|[,;:.](?:$|\\s))`;
  const quoted = ['"', "'", '`'].map((mark) => `${mark}${escaped}${mark}`);
  return new RegExp([bare, ...quoted, `\\(${escaped}\\)`].join('|')).test(message);
}

/**
 * Records, through `sink`, the end L1 records for judge dispatch `dispatch` of card `card` whose
 * sweep left `judgeLeft`, in the form `dispatch` in `src/execution/run.mjs` records it: an L1
 * `dispatch.end` with the command's exit, its duration and what the sweep left.
 */
export const endRecorded = (sink, dispatch, judgeLeft, card = 42) => sink.emitter({ layer: 'L1', card, dispatch }).emit('dispatch.end', { exit: 0, ms: 0, judgeLeft });
