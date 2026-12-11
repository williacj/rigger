// ABOUTME: Tests L1's decisions on a judge's leftovers (`R-WORK-67`) with no process: which paths
// its listing and removal treat as leftovers, which it keeps and names, and when its end is recorded.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { judgeChecked, judgeLeftovers, judgeSwept, listJudgeDirectory, sweepJudgeDirectory } from '../src/execution/workspace.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/**
 * A judge's directory for card 42's `reviewer`, laid out as L1 makes one: `main` and `head`, each a
 * plain directory standing in for its worktree, holding a `.git` file as a worktree does, in a
 * temporary directory removed when the test ends.
 */
function judgeDirectory(t) {
  const root = temporaryDirectory('rigger-leftovers-', { context: t });
  const path = join(root, 'reviewer');
  for (const tree of ['main', 'head']) {
    mkdirSync(join(path, tree), { recursive: true });
    writeFileSync(join(path, tree, '.git'), 'gitdir: /elsewhere\n');
  }
  return { root, path };
}

const NAMED = { card: 42, role: 'reviewer' };

/** The paths a sweep left, each as `{ path, card, role }`, without its reason, sorted by path. */
const leftPaths = (left) => left.map(({ path, card, role }) => ({ path, card, role })).sort((one, other) => (one.path < other.path ? -1 : 1));

/** Sweeps what `listing` listed, taking the directories in `checkouts` as the git checkouts there. */
const swept = (listing, checkouts = []) => sweepJudgeDirectory(judgeLeftovers(listing), NAMED, { checkouts: new Set(checkouts) });

/**
 * Everything at `path`, read without following a link: each path under it with its mode, device,
 * inode and bytes, or a link's target. Two reads are equal only where nothing changed.
 */
function snapshot(path, prefix = '') {
  const held = lstatSync(join(path, prefix), { bigint: true });
  const head = [prefix, String(held.mode), String(held.dev), String(held.ino)];
  if (held.isSymbolicLink()) return [[...head, readlinkSync(join(path, prefix))]];
  if (!held.isDirectory()) return [[...head, readFileSync(join(path, prefix)).toString('base64')]];
  return [head, ...readdirSync(join(path, prefix)).sort().flatMap((name) => snapshot(path, join(prefix, name)))];
}

// proves R-WORK-67
test('L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode', (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'already'));
  writeFileSync(join(path, 'replaced.txt'), 'listed\n');
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'notes.txt'), 'new\n');
  mkdirSync(join(path, 'evidence', 'deeper'), { recursive: true });
  writeFileSync(join(path, 'evidence', 'deeper', 'findings.md'), 'new\n');
  writeFileSync(join(path, 'already', 'new.txt'), 'new\n');
  rmSync(join(path, 'replaced.txt'));
  mkdirSync(join(path, 'spacer'));
  writeFileSync(join(path, 'replaced.txt'), 'a new file at a listed path\n');

  const left = swept(listing);

  assert.deepEqual(readdirSync(path).sort(), ['already', 'head', 'main']);
  assert.deepEqual(readdirSync(join(path, 'already')), []);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'already'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them', (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'already'));
  const listing = listJudgeDirectory(path);
  const repo = join(path, 'a', 'b', 'repo');
  mkdirSync(join(repo, '.git'), { recursive: true });
  writeFileSync(join(repo, 'work.txt'), 'work\n');
  writeFileSync(join(path, 'a', 'note'), 'plain\n');
  writeFileSync(join(path, 'a', 'b', 'beside.txt'), 'plain\n');
  writeFileSync(join(path, 'already', 'new.txt'), 'plain\n');

  const left = swept(listing, [repo]);

  assert.equal(readFileSync(join(repo, 'work.txt'), 'utf8'), 'work\n');
  assert.deepEqual(readdirSync(join(path, 'a')), ['b']);
  assert.deepEqual(readdirSync(join(path, 'a', 'b')), ['repo']);
  assert.deepEqual(readdirSync(join(path, 'already')), []);
  assert.deepEqual(leftPaths(left).map(({ path: at }) => at), [join(path, 'a'), join(path, 'a', 'b'), repo, join(path, 'already')].sort());
  for (const each of left.filter(({ path: at }) => at !== join(path, 'already'))) assert.match(each.reason, /git checkout/);
});

// proves R-WORK-67
test('L1 keeps the whole judge\'s directory and names it where the directory itself is a checkout', (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, '.git'));
  writeFileSync(join(path, 'work.txt'), 'work\n');

  const left = swept(listing, [path]);

  assert.equal(readFileSync(join(path, 'work.txt'), 'utf8'), 'work\n');
  assert.ok(existsSync(join(path, '.git')));
  assert.deepEqual(leftPaths(left), [{ path, ...NAMED }]);
});

// proves R-WORK-67
test('L1 removes a directory holding a .git that is no checkout, and the .git link in it, without following the link', (t) => {
  const { root, path } = judgeDirectory(t);
  writeFileSync(join(root, 'ordinary.txt'), 'outside\n');
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'sub'));
  symlinkSync(join(root, 'ordinary.txt'), join(path, 'sub', '.git'));

  assert.deepEqual(swept(listing), []);

  assert.equal(existsSync(join(path, 'sub')), false);
  assert.equal(readFileSync(join(root, 'ordinary.txt'), 'utf8'), 'outside\n');
});

// proves R-WORK-67
test('L1 leaves each entry the listing held directly in the directory as it was, and names it', (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'findings.md'), 'from before\n');
  writeFileSync(join(path, 'note.txt'), 'from before\n');
  const listing = listJudgeDirectory(path);

  const left = swept(listing);

  assert.equal(readFileSync(join(path, 'evidence', 'findings.md'), 'utf8'), 'from before\n');
  assert.equal(readFileSync(join(path, 'note.txt'), 'utf8'), 'from before\n');
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'evidence'), ...NAMED }, { path: join(path, 'note.txt'), ...NAMED }]);
  for (const each of left) assert.match(each.reason, /before the dispatch began/);
});

// proves R-WORK-67
test('L1 removes a symbolic link it did not list without following it', (t) => {
  const { root, path } = judgeDirectory(t);
  const target = join(root, 'outside');
  mkdirSync(target);
  writeFileSync(join(target, 'kept.txt'), 'outside\n');
  const listing = listJudgeDirectory(path);
  symlinkSync(target, join(path, 'link'));

  assert.deepEqual(swept(listing), []);

  assert.throws(() => lstatSync(join(path, 'link')), { code: 'ENOENT' });
  assert.equal(readFileSync(join(target, 'kept.txt'), 'utf8'), 'outside\n');
});

// proves R-WORK-67
test('L1 names a leftover whose removal fails, and leaves it', (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'locked'));
  writeFileSync(join(path, 'locked', 'inside.txt'), 'kept\n');
  chmodSync(join(path, 'locked'), 0o555);
  t.after(() => chmodSync(join(path, 'locked'), 0o755));

  const left = swept(listing);

  assert.equal(readFileSync(join(path, 'locked', 'inside.txt'), 'utf8'), 'kept\n');
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'locked'), ...NAMED }, { path: join(path, 'locked', 'inside.txt'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 names a new subdirectory it cannot read, and still removes the plain file beside it', (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'locked'));
  writeFileSync(join(path, 'locked', 'inside.txt'), 'kept\n');
  chmodSync(join(path, 'locked'), 0o000);
  t.after(() => chmodSync(join(path, 'locked'), 0o755));
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = swept(listing);

  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'locked'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 removes nothing where the directory at the path is no longer the one listed, and names it', (t) => {
  const { root, path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  renameSync(path, join(root, 'moved'));
  mkdirSync(path);
  writeFileSync(join(path, 'new.txt'), 'new\n');

  const left = swept(listing);

  assert.equal(readFileSync(join(path, 'new.txt'), 'utf8'), 'new\n');
  assert.deepEqual(leftPaths(left), [{ path, ...NAMED }]);
  assert.match(left[0].reason, /no longer the one L1 listed/);
});

// proves R-WORK-67
test('L1 neither lists nor removes anything inside main and head', (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'main', 'build.log'), 'new\n');
  writeFileSync(join(path, 'head', 'out.txt'), 'new\n');

  assert.deepEqual(swept(listing), []);

  assert.deepEqual(readdirSync(join(path, 'main')).sort(), ['.git', 'build.log']);
  assert.deepEqual(readdirSync(join(path, 'head')).sort(), ['.git', 'out.txt']);
  assert.deepEqual([...listing.before.keys()], []);
});

/**
 * A stand-in for L0's workspace adapter over a repository whose handed worktree is `repository`
 * and which lists the detached worktrees `listed`, answering only the three reads `judgeChecked`
 * makes, each as `src/substrate/worktrees.mjs` documents it: `topLevel` the handed worktree's real
 * path, `listing` each worktree git lists with its path, branch, detachment and lock, and
 * `isWorktree` whether a path is a linked worktree of the repository. It has no method that writes.
 */
const readingAdapter = (repository, listed) => ({
  topLevel: async () => repository,
  listing: async () => listed.map((at) => ({ at, branch: undefined, detached: true, locked: undefined })),
  isWorktree: async (path) => listed.includes(path),
});

// proves R-WORK-20
test('L1 refuses a judge\'s directory holding an entry that is no worktree, or a worktree of the repository other than main and head, naming it, and changes no path in it, its bytes, mode, device or inode', async (t) => {
  for (const [entry, worktree] of [['evidence', false], ['extra', true]]) {
    const { root, path } = judgeDirectory(t);
    const real = realpathSync.native(path);
    mkdirSync(join(path, entry));
    writeFileSync(join(path, entry, worktree ? '.git' : 'findings.md'), worktree ? 'gitdir: /elsewhere\n' : 'from before\n');
    const listed = ['main', 'head', ...(worktree ? [entry] : [])].map((name) => join(real, name));
    const before = snapshot(path);

    await assert.rejects(judgeChecked({ adapter: readingAdapter(realpathSync.native(root), listed), path, repository: root, only: ['main', 'head'] }),
      (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(join(real, entry)), entry);

    assert.deepEqual(snapshot(path), before, entry);
  }
});

/**
 * A stand-in for L0's workspace adapter factory, `workspaces`, answering only the two reads
 * `judgeSwept` makes, each as `src/substrate/worktrees.mjs` documents it: `registered()`, the path
 * of every worktree git lists for the repository, and `topLevel()`, the real path of the top of
 * the working tree git finds at the adapter's `repository`, or a rejection that names the git
 * command and how it ended, as its `failed` words one (`exited <code>: <stderr>` or `ran past its
 * timeout`). `answers.registered()` and `answers.topLevel(repository)` give each answer, and may
 * throw or change the file system first, as a test needs.
 */
const gitStandIn = (answers) => ({ repository }) => ({
  registered: async () => answers.registered(),
  topLevel: async () => answers.topLevel(repository),
});

/** A `failed` rejection for `git -C <path> rev-parse --show-toplevel`, as L0's adapter words it. */
const gitFailed = (path, how) => new Error(`\`git -C ${path} rev-parse --path-format=absolute --show-toplevel --git-dir --git-common-dir\` ${how}`);

/** Sweeps judge `reviewer`'s leftovers in `listing` through `judgeSwept`, with `answers` as git's. */
const sweptAsking = (listing, answers) => judgeSwept(listing, NAMED, '/repository', { emit: () => {} }, gitStandIn(answers));

// proves R-WORK-67
test('L1 keeps every leftover, and names it, where git does not list the repository\'s worktrees', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'notes.txt'), 'new\n');
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'findings.md'), 'new\n');

  const left = await sweptAsking(listing, { registered: () => { throw gitFailed(path, 'ran past its timeout of 300000 ms, and L0 ended it'); } });

  assert.equal(readFileSync(join(path, 'notes.txt'), 'utf8'), 'new\n');
  assert.equal(readFileSync(join(path, 'evidence', 'findings.md'), 'utf8'), 'new\n');
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'evidence'), ...NAMED }, { path: join(path, 'notes.txt'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a directory whose .git it cannot read, and names it, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'repo', '.git'), { recursive: true });
  writeFileSync(join(path, 'repo', 'work.txt'), 'work\n');
  chmodSync(join(path, 'repo', '.git'), 0o000);
  t.after(() => chmodSync(join(path, 'repo', '.git'), 0o755));
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  // Git answers that the directory is no checkout's top, which L1 would act on had it read the .git.
  const left = await sweptAsking(listing, { registered: () => [], topLevel: () => realpathSync.native(path) });

  assert.equal(readFileSync(join(path, 'repo', 'work.txt'), 'utf8'), 'work\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'repo')), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 keeps a directory holding a .git that git gives no answer for, and names it, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'repo', '.git'), { recursive: true });
  writeFileSync(join(path, 'repo', 'work.txt'), 'work\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, { registered: () => [], topLevel: (at) => { throw gitFailed(at, 'ran past its timeout of 300000 ms, and L0 ended it'); } });

  assert.equal(readFileSync(join(path, 'repo', 'work.txt'), 'utf8'), 'work\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'repo'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 removes a directory whose .git is an ordinary file in no gitfile\'s form, where git exits non-zero over it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'sub'));
  writeFileSync(join(path, 'sub', '.git'), 'an ordinary file\n');

  const left = await sweptAsking(listing, { registered: () => [], topLevel: (at) => { throw gitFailed(at, 'exited 128: fatal: invalid gitfile format'); } });

  assert.equal(existsSync(join(path, 'sub')), false);
  assert.deepEqual(left, []);
});

// proves R-WORK-67
test('L1 keeps a worktree git registers in the judge\'s directory, with its .git moved out, and names it', async (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'extra'));
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'extra', 'README'), 'one\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, { registered: () => [realpathSync.native(join(path, 'main')), realpathSync.native(join(path, 'extra'))] });

  assert.equal(readFileSync(join(path, 'extra', 'README'), 'utf8'), 'one\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'extra'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 removes nothing, and names the judge\'s directory, where that directory is replaced while git is asked', async (t) => {
  const { root, path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'note'), 'the judge\'s\n');

  const left = await sweptAsking(listing, {
    registered: () => {
      renameSync(path, join(root, 'moved'));
      mkdirSync(join(path, 'evidence'), { recursive: true });
      writeFileSync(join(path, 'evidence', 'note'), 'the replacement\'s\n');
      return [];
    },
  });

  assert.equal(readFileSync(join(path, 'evidence', 'note'), 'utf8'), 'the replacement\'s\n');
  assert.equal(readFileSync(join(root, 'moved', 'evidence', 'note'), 'utf8'), 'the judge\'s\n');
  assert.deepEqual(leftPaths(left), [{ path, ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a leftover whose device or inode changes while git is asked, and names it, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'notes.txt'), 'the judge\'s\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, {
    registered: () => {
      rmSync(join(path, 'notes.txt'));
      writeFileSync(join(path, 'spacer'), 'holds the old inode number\n');
      writeFileSync(join(path, 'notes.txt'), 'written while git was asked\n');
      return [];
    },
  });

  assert.equal(readFileSync(join(path, 'notes.txt'), 'utf8'), 'written while git was asked\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'notes.txt')), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 names main or head where the judge changed it, reads nothing inside it, and removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  rmSync(join(path, 'head'), { recursive: true });
  mkdirSync(join(path, 'spacer'));
  mkdirSync(join(path, 'head'));
  writeFileSync(join(path, 'head', '.git'), 'gitdir: /elsewhere\n');
  writeFileSync(join(path, 'head', 'judge-only.txt'), 'the judge\'s\n');
  rmdirSync(join(path, 'spacer'));
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, { registered: () => [] });

  assert.equal(readFileSync(join(path, 'head', 'judge-only.txt'), 'utf8'), 'the judge\'s\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'head'), ...NAMED }]);
});
