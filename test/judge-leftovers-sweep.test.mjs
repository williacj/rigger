// ABOUTME: Tests L1's decisions on a judge's leftovers (`R-WORK-67`) with no process: which paths
// its listing and removal treat as leftovers, which it keeps and names, and when its end is recorded.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import fs from 'node:fs';
import { closeSync, openSync } from 'node:fs';
import { basename, relative } from 'node:path';
import { accessSync, constants, statSync } from 'node:fs';

import { judgeChecked, judgeLeftovers, judgeSwept, listJudgeDirectory, sweepJudgeDirectory } from '../src/execution/workspace.mjs';
import { leftLines, retained } from '../src/execution/run.mjs';
import { keptOnExit } from '../src/execution/run.mjs';
import { printable } from '../src/substrate/printable.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { judgeMaker, madeByL1, pathOf, replacedWorktree, startRecorded } from './judge-record.mjs';
import { WORKSPACE_REFUSED } from '../src/execution/workspace.mjs';
import { endRecorded, namesPath, realPathUnread } from './judge-record.mjs';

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

/** The device and inode of what is at `at`, read without following a link, as `dev:ino`. */
function identity(at) {
  const held = lstatSync(at, { bigint: true });
  return `${held.dev}:${held.ino}`;
}

/**
 * Replaces `tree`, `main` or `head`, in the judge's directory `path` with a new directory holding a
 * `.git` file, as a judge that changed it would, and asserts the replacement's device and inode
 * differ from the original's. The original stays live, aside, so its replacement cannot take its inode.
 */
function replaceTree(path, tree) {
  const original = identity(join(path, tree));
  renameSync(join(path, tree), join(dirname(path), `${tree}-aside`));
  mkdirSync(join(path, tree));
  writeFileSync(join(path, tree, '.git'), 'gitdir: /elsewhere\n');
  assert.notEqual(identity(join(path, tree)), original, `the replacement ${tree} has the original's device and inode`);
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
  const original = identity(join(path, 'replaced.txt'));
  // The original stays live, aside, so its replacement cannot take its inode.
  renameSync(join(path, 'replaced.txt'), join(dirname(path), 'replaced-aside.txt'));
  writeFileSync(join(path, 'replaced.txt'), 'a new file at a listed path\n');
  assert.notEqual(identity(join(path, 'replaced.txt')), original, 'the replacement replaced.txt has the original\'s device and inode');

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
test('L1 keeps a directory whose .git is a symbolic link to an ordinary file, and names it, where git answers that file is no gitfile, and the file the link points at is unchanged', async (t) => {
  const { root, path } = judgeDirectory(t);
  writeFileSync(join(root, 'ordinary.txt'), 'outside\n');
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'sub'));
  symlinkSync(join(root, 'ordinary.txt'), join(path, 'sub', '.git'));

  // Git 2.54.0's answer for a .git symbolic link to an ordinary file, measured on 2026-12-13 with
  // `git rev-parse --path-format=absolute --show-toplevel` in such a directory.
  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      if (pathOf(at) === join(path, 'sub')) throw topLevelFailed(`exited 128: fatal: invalid gitfile format: ${join(realpathSync.native(at), '.git')}`);
      return onDisk(at);
    },
  });

  assert.ok(existsSync(join(path, 'sub')), 'L1 removed sub, whose .git git answered is no gitfile');
  assert.equal(readlinkSync(join(path, 'sub', '.git')), join(root, 'ordinary.txt'));
  assert.equal(readFileSync(join(root, 'ordinary.txt'), 'utf8'), 'outside\n');
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'sub'), ...NAMED }]);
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
 * A stand-in for L0's workspace adapter answering only the three reads `judgeChecked` makes, each as
 * `git`, `inProcessGit`'s adapter, answers it for what is there: `topLevel` the handed worktree's real
 * path, `listing` each worktree git lists with its path, branch, detachment and lock, the repository's
 * own included, and `isWorktree` whether a path is a linked worktree of the repository. It has no
 * method that writes.
 */
const readingAdapter = ({ topLevel, listing, isWorktree }) => ({ topLevel, listing, isWorktree });

// proves R-WORK-20
test('L1 refuses a judge\'s directory holding an entry that is no worktree, or a worktree of the repository other than main and head, naming it, and changes no path in it, its bytes, mode, device or inode', async (t) => {
  for (const [entry, worktree] of [['evidence', false], ['extra', true]]) {
    const { path, repository, git, sink, events } = judgeMaker(t, temporaryDirectory('rigger-leftovers-', { context: t }));
    for (const tree of ['main', 'head', ...(worktree ? [entry] : [])]) await replacedWorktree(git, join(path, tree));
    const real = realpathSync.native(path);
    if (!worktree) {
      mkdirSync(join(path, entry));
      writeFileSync(join(path, entry, 'findings.md'), 'from before\n');
    }
    startRecorded(sink, path);
    const before = snapshot(path);

    await assert.rejects(judgeChecked({ adapter: readingAdapter(git), path, repository, only: ['main', 'head'], record: events }),
      (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(join(real, entry)), entry);

    assert.deepEqual(snapshot(path), before, entry);
  }
});

// proves R-WORK-20
test('L1 refuses a judge\'s directory whose head is not the one L1 recorded making there, and changes nothing there', async (t) => {
  const { root, path, made, maker: { repository, git } } = await madeByL1(t);
  await replacedWorktree(git, join(path, 'head'), join(root, 'made'));
  writeFileSync(join(path, 'head', 'sentinel'), 'the judge\'s\n');
  const before = snapshot(path);

  await assert.rejects(judgeChecked({ adapter: readingAdapter(git), path, repository, only: ['main', 'head'], record: () => [made] }),
    (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(join(path, 'head')));

  assert.deepEqual(snapshot(path), before);
});

/**
 * The spellings of the root `root` a make may be handed, by the row of #1704's "Root spellings"
 * that uses it: the directory itself, a symbolic link to it made beside it, and, where the volume
 * folds case, its path with the letters of its last segment upper-cased. That last is nothing
 * where the volume does not fold case: where the other spelling reaches no directory, or the
 * parent lists the directory under it.
 */
function rootSpellings(root) {
  const alias = `${root}-alias`;
  symlinkSync(root, alias);
  const upper = join(dirname(root), basename(root).toUpperCase());
  const folds = existsSync(upper) && !readdirSync(dirname(root)).includes(basename(upper));
  return { itself: root, alias, upper: folds ? upper : undefined };
}

// proves R-WORK-20
test('L1 refuses a judge\'s directory whose head the judge replaced and its sweep kept, where the root it was kept under and the root it is made under are spelled differently, and where the spelling it was kept under is gone', async (t) => {
  const rows = [
    ['S1, kept under the root itself and made under a symbolic link to it', 'itself', 'alias'],
    ['S2, kept under a symbolic link to the root, which is then gone, and made under the root itself', 'alias', 'itself'],
    ['S3, kept under the root itself and made under its path in another case, on a volume that folds case', 'itself', 'upper'],
    ['S2, where the head\'s real path could not be read when it was kept', 'alias', 'itself', 'unread'],
  ];
  for (const [row, first, next, lookup] of rows) {
    await t.test(row, async (each) => {
      const root = temporaryDirectory('rigger-leftovers-', { context: each });
      const maker = judgeMaker(each, root);
      const spelled = rootSpellings(root);
      each.after(() => rmSync(spelled.alias, { force: true }));
      if (spelled[next] === undefined) {
        each.skip('this volume does not fold case, so no spelling in another case names the root');
        return;
      }
      // The judge replaces head; its sweep, through the first spelling, keeps and names it.
      const under = join('judges', 'rigger-42', 'reviewer');
      const through = join(spelled[first], under);
      await maker.make(spelled[first]);
      const listing = listJudgeDirectory(through);
      const made = maker.made();
      await replacedWorktree(maker.git, join(maker.path, 'head'), join(root, 'made'));
      writeFileSync(join(maker.path, 'head', 'original-only'), 'the judge\'s\n');
      const before = snapshot(maker.path);
      // In row "unread", the symbolic link is away while the sweep reads the head's real path, which
      // then fails as the file system answers it, and is back for the rest of the sweep.
      const native = realpathSync.native;
      const observed = [];
      if (lookup === 'unread') {
        realpathSync.native = (at, ...rest) => {
          if (pathOf(at) !== join(through, 'head')) return native(at, ...rest);
          renameSync(spelled.alias, `${root}-in-flight`);
          try {
            return native(at, ...rest);
          } catch (error) {
            observed.push(error.code);
            throw error;
          } finally {
            renameSync(`${root}-in-flight`, spelled.alias);
          }
        };
      }
      let kept;
      try {
        kept = await sweptAsking(listing);
      } finally {
        realpathSync.native = native;
      }
      assert.deepEqual(leftPaths(kept), [{ path: join(through, 'head'), ...NAMED }]);
      assert.deepEqual(snapshot(maker.path), before, 'the sweep changed the directory');
      if (lookup === 'unread') {
        assert.ok(observed.includes('ENOENT'), JSON.stringify(observed));
        const head = kept.find((entry) => entry.path === join(through, 'head'));
        assert.equal(typeof head.identity, 'string');
        assert.equal('real' in head, false);
      }
      if (first === 'alias') {
        renameSync(spelled.alias, `${root}-old-alias`);
        each.after(() => rmSync(`${root}-old-alias`));
        assert.equal(existsSync(spelled.alias), false);
      }
      const path = join(spelled[next], under);

      await assert.rejects(judgeChecked({ adapter: readingAdapter(maker.git), path, repository: maker.repository, only: ['main', 'head'], record: () => [made] }),
        (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(join(path, 'head')));

      assert.deepEqual(snapshot(maker.path), before);
    });
  }
});

/**
 * Card 42's reviewer's directory, made by L1 through `alias`, a symbolic link to the worktree root
 * `root`, whose head the judge replaced with a detached worktree of its own holding `sentinel`, and
 * whose sweep, through the link, kept and named that head while its read of the head's real path
 * failed as the file system answers it. Asserts those premises: the read failed, the entry L1 kept
 * holds no real path, and its device and inode are the head's. Records the end of the judge's
 * dispatch with what its sweep left, as `src/execution/run.mjs` does, so the next make reads that
 * entry in the record, and asserts the record holds it. Answers the maker, the root, the link,
 * the directory's place under either, and its path through the root itself, where the next make is
 * handed it.
 */
async function keptUnderLink(t) {
  const root = temporaryDirectory('rigger-leftovers-', { context: t });
  const maker = judgeMaker(t, root);
  const alias = `${root}-alias`;
  symlinkSync(root, alias);
  t.after(() => rmSync(alias, { force: true }));
  const under = join('judges', 'rigger-42', 'reviewer');
  const through = join(alias, under);
  await maker.make(alias);
  const listing = listJudgeDirectory(through);
  await replacedWorktree(maker.git, join(maker.path, 'head'), join(root, 'made'));
  writeFileSync(join(maker.path, 'head', 'sentinel'), 'the judge\'s\n');
  const unread = realPathUnread(join(through, 'head'), alias);
  let left;
  try {
    left = await sweptAsking(listing);
  } finally {
    unread.restore();
  }
  const kept = left.find((entry) => entry.path === join(through, 'head'));
  const held = lstatSync(join(maker.path, 'head'), { bigint: true });
  assert.ok(unread.failed.includes('ENOENT'), `the read of the head's real path did not fail: ${unread.failed}`);
  assert.equal(kept !== undefined && !('real' in kept), true, JSON.stringify(left));
  assert.equal(kept.identity, `${held.dev}:${held.ino}`);
  endRecorded(maker.sink, 'd-swept', left);
  const recorded = maker.events().filter(({ layer, event, dispatch }) => layer === 'L1' && event === 'dispatch.end' && dispatch === 'd-swept')
    .flatMap(({ judgeLeft }) => judgeLeft ?? []);
  assert.deepEqual(recorded.filter((entry) => entry.path === join(through, 'head')), [kept]);
  return { maker, root, alias, under, through, path: join(root, under) };
}

/** Whether `failure` is the next make's refusal of the judge's directory at `path`, naming its head as spelled there. */
const refusesHead = (failure, path) => failure.code === WORKSPACE_REFUSED && namesPath(failure.message, join(path, 'head'));

// proves R-WORK-20, R-WORK-67
test('P1: L1 refuses a judge\'s directory whose head the judge replaced and its sweep kept under a symbolic link to the root without reading its real path, where the link now names another directory holding a head of its own, naming head, and changes nothing there or in the other directory', async (t) => {
  const { maker, root, alias, under, through, path } = await keptUnderLink(t);
  const other = temporaryDirectory('rigger-elsewhere-', { context: t });
  mkdirSync(join(other, under, 'head'), { recursive: true });
  writeFileSync(join(other, under, 'head', 'other-only'), 'another directory\'s\n');
  rmSync(alias);
  symlinkSync(other, alias);
  assert.equal(realpathSync.native(join(through, 'head')), realpathSync.native(join(other, under, 'head')));
  const elsewhere = snapshot(other);
  const before = snapshot(maker.path);

  await assert.rejects(maker.make(root), (failure) => refusesHead(failure, path));

  assert.deepEqual(snapshot(maker.path), before);
  assert.deepEqual(snapshot(other), elsewhere);
});

// proves R-WORK-20, R-WORK-67
test('P2: L1 refuses a judge\'s directory whose head the judge replaced and its sweep kept under a symbolic link to the root without reading its real path, where the link is there when the next make is called and goes from inside its call to the adapter\'s listing, naming head, and changes nothing there', async (t) => {
  const { maker, root, alias, through, path } = await keptUnderLink(t);
  const before = snapshot(maker.path);
  const { listing } = maker.git;
  let gone = false;
  maker.git.listing = async () => {
    if (!gone) {
      renameSync(alias, `${root}-old-alias`);
      t.after(() => rmSync(`${root}-old-alias`, { force: true }));
      gone = true;
    }
    return listing();
  };
  assert.ok(existsSync(join(through, 'head')), 'the link is not there when the next make is called');

  try {
    await assert.rejects(maker.make(root), (failure) => refusesHead(failure, path));
  } finally {
    maker.git.listing = listing;
  }

  assert.equal(gone && !existsSync(alias), true, 'the link did not go while the next make ran');
  assert.deepEqual(snapshot(maker.path), before);
});

// proves R-WORK-20
test('L1 replaces the head it made itself, though the record names a head it kept for that judge earlier at another device and inode', async (t) => {
  const { root, path, maker } = await madeByL1(t);
  const listing = listJudgeDirectory(path);
  await replacedWorktree(maker.git, join(path, 'head'), join(root, 'made'));
  const left = await sweptAsking(listing);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'head'), ...NAMED }]);
  endRecorded(maker.sink, 'd-kept', left);
  // The judge's directory, the kept head in it, moves aside and stays, so no head made later takes
  // the kept one's inode; L1 then makes the directory again where nothing is.
  const aside = join(root, 'moved-aside');
  renameSync(path, aside);
  const earlier = identity(join(aside, 'head'));
  await maker.make();
  const kept = maker.events().filter(({ layer, event }) => layer === 'L1' && event === 'dispatch.end')
    .flatMap(({ judgeLeft }) => judgeLeft ?? []).filter((entry) => entry.path === join(path, 'head') && entry.role === 'reviewer');
  assert.deepEqual(kept.map((entry) => entry.identity), [earlier]);
  const replaced = identity(join(path, 'head'));
  assert.notEqual(earlier, replaced);
  // Held open across the make, the head it replaces keeps its inode, which no head made later can take.
  const open = openSync(join(path, 'head'), 'r');
  t.after(() => closeSync(open));

  await assert.doesNotReject(maker.make());

  const makes = maker.events().filter(({ layer, event, role }) => layer === 'L1' && ['workspace.removed', 'workspace.made'].includes(event) && role === 'reviewer').map(({ event }) => event);
  assert.deepEqual(makes, ['workspace.made', 'workspace.made', 'workspace.removed', 'workspace.made']);
  // The head the make left is a new worktree git lists, detached, at neither inode before it.
  const head = join(realpathSync.native(path), 'head');
  assert.ok(existsSync(head), 'the make left no head');
  assert.notEqual(identity(head), replaced);
  assert.notEqual(identity(head), earlier);
  assert.equal(await maker.git.isWorktree(head), true);
  assert.deepEqual((await maker.git.listing()).filter(({ at }) => at === head).map(({ detached }) => detached), [true]);
});

// proves R-WORK-20
test('L1 does not refuse a judge\'s directory whose trees are the ones the latest make recorded, though an earlier make recorded others', async (t) => {
  const { root, path, made: earlier, maker } = await madeByL1(t);
  // The earlier trees stay beside the later ones, so no inode of theirs is used again.
  renameSync(path, join(root, 'earlier'));
  await maker.make();
  const latest = maker.made();
  assert.notEqual(latest.identities.head, earlier.identities.head);
  const before = snapshot(path);

  const found = await judgeChecked({ adapter: readingAdapter(maker.git), path, repository: maker.repository, only: ['main', 'head'], record: () => [earlier, latest] });

  assert.deepEqual({ present: found.present, trees: found.trees.toSorted() }, { present: true, trees: ['head', 'main'].map((tree) => join(realpathSync.native(path), tree)) });
  assert.deepEqual(snapshot(path), before);
});

/**
 * A stand-in for L0's workspace adapter factory, `workspaces`, answering only the two reads
 * `judgeSwept` makes, each as `src/substrate/worktrees.mjs` documents it, and as its `failed`
 * words a git that answered otherwise: `registered()`, from `git worktree list --porcelain -z`,
 * the path of every worktree git lists for the repository; and `topLevel()`, from
 * `git rev-parse --path-format=absolute --show-toplevel` run at the adapter's `repository`, the
 * real path of the top of the working tree git finds there. The repository lists itself and the
 * judge's `trees`, which stay registered whatever the judge does to them, with what
 * `answers.registered()` adds. Unless a test gives its own answer to `topLevel()`, it is `onDisk`'s.
 * `answers.registered()` and `answers.topLevel(repository)` may throw or change the file system
 * first, as a test needs.
 */
const gitStandIn = (answers = {}, trees = []) => ({ repository }) => ({
  registered: async () => {
    const added = await (answers.registered ?? (() => []))();
    // Git lists the repository's own worktree first and the linked ones after it by path, as L0 hands them on.
    return [repository, ...[...new Set([...trees, ...added])].sort()];
  },
  topLevel: async () => (answers.topLevel ?? onDisk)(repository),
});

/**
 * What L0's adapter rejects with for a `git args` that ended as `how` says: `exited <status>: <line>`,
 * or past its timeout. It carries git's `exit` and whole `stderr`, which is `stderr` where given and
 * otherwise the line `how` names, or nothing. Both captured on 2026-12-16 through the adapter, with
 * git 2.54.0 and with a command that printed nothing and that its timeout of 1500 ms ended, whose
 * `exit` was 137.
 */
const gitFailed = (args, how, stderr) => {
  const [, exit = 137, line] = /^exited (\d+): (.*)$/.exec(how) ?? [];
  return Object.assign(new Error(`\`git ${args}\` ${how}`), { exit: Number(exit), stderr: stderr ?? (line === undefined ? '' : `${line}\n`) });
};

/** A rejection of `topLevel()`, as `gitFailed` says. */
const topLevelFailed = (how, stderr) => gitFailed('rev-parse --path-format=absolute --show-toplevel', how, stderr);

/** A rejection of `registered()`, as `gitFailed` says. */
const listFailed = (how) => gitFailed('worktree list --porcelain -z', how);

/** Git's answer at `path` with no repository there or above it, as L0's adapter words it. */
const NOT_A_REPOSITORY = 'exited 128: fatal: not a git repository (or any of the parent directories): .git';

/** Makes `path` the top of a git repository of its own: the least git 2.54.0 takes for one (measured on 2026-12-16 through L0's adapter). */
function repositoryAt(path) {
  for (const held of ['objects', 'refs']) mkdirSync(join(path, '.git', held), { recursive: true });
  writeFileSync(join(path, '.git', 'HEAD'), 'ref: refs/heads/main\n');
}

/**
 * The stand-in's default `topLevel` answer, as git 2.54.0 gave L0's adapter for each on 2026-12-16 in
 * a directory with no repository above it: `path`'s real path where its `.git` is a repository's
 * directory; git's refusal of a `.git` file that names no repository or is no gitfile; and otherwise
 * its "not a git repository", an empty or unreadable `.git` directory included. In a directory that
 * may not be entered L0 starts no git, and its process adapter's failure says so.
 */
function onDisk(path) {
  try {
    accessSync(path, constants.X_OK);
  } catch (error) {
    throw Object.assign(new Error(`the process adapter did not start git: its working directory ${path} cannot be used: ${error.message}`), { code: NOT_STARTED, startCause: { kind: 'directory-unusable' } });
  }
  const git = join(realpathSync.native(path), '.git'); // Git names the file by its real path.
  const held = statSync(git, { throwIfNoEntry: false });
  if (held?.isFile()) {
    const why = readFileSync(git, 'utf8').startsWith('gitdir: ') ? 'not a git repository: (null)' : `invalid gitfile format: ${git}`;
    throw topLevelFailed(`exited 128: fatal: ${why}`);
  }
  if (['HEAD', 'objects', 'refs'].every((name) => existsSync(join(git, name)))) return realpathSync.native(path);
  throw topLevelFailed(NOT_A_REPOSITORY);
}

/** Sweeps judge `reviewer`'s leftovers in `listing` through `judgeSwept`, with `answers` as git's. */
const sweptAsking = (listing, answers) => judgeSwept(listing, NAMED, '/repository', { emit: () => {} }, gitStandIn(answers, ['main', 'head'].map((tree) => join(realpathSync.native(listing.path), tree))));

// proves R-WORK-67
test('L1 keeps every leftover, and names each, nested ones included, where git does not list the repository\'s worktrees', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'notes.txt'), 'new\n');
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'findings.md'), 'new\n');

  const left = await sweptAsking(listing, { registered: () => { throw listFailed('ran past its timeout of 300000 ms, and L0 ended it'); } });

  assert.equal(readFileSync(join(path, 'notes.txt'), 'utf8'), 'new\n');
  assert.equal(readFileSync(join(path, 'evidence', 'findings.md'), 'utf8'), 'new\n');
  assert.deepEqual(leftPaths(left), [join(path, 'evidence'), join(path, 'evidence', 'findings.md'), join(path, 'notes.txt')].map((at) => ({ path: at, ...NAMED })));
});

// proves R-WORK-67
test('L1 names main or head the judge changed even where git does not list the repository\'s worktrees', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  replaceTree(path, 'head');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  // What git answers where the repository L1 was handed is no longer one, captured as `gitFailed` says.
  const left = await sweptAsking(listing, { registered: () => { throw listFailed(NOT_A_REPOSITORY); } });

  assert.equal(readFileSync(join(path, 'plain.txt'), 'utf8'), 'plain\n');
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'head'), ...NAMED }, { path: join(path, 'plain.txt'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a directory whose .git it cannot read, and names it, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'repo', '.git'), { recursive: true });
  writeFileSync(join(path, 'repo', 'work.txt'), 'work\n');
  chmodSync(join(path, 'repo', '.git'), 0o000);
  t.after(() => existsSync(join(path, 'repo', '.git')) && chmodSync(join(path, 'repo', '.git'), 0o755));
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  // Git answers "not a git repository" for repo, which L1 would act on had it read the .git.
  assert.throws(() => onDisk(join(path, 'repo')), topLevelFailed(NOT_A_REPOSITORY));
  const left = await sweptAsking(listing);

  assert.equal(readFileSync(join(path, 'repo', 'work.txt'), 'utf8'), 'work\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'repo')), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 keeps a directory git gives no answer for, and names it, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'repo', '.git'), { recursive: true });
  writeFileSync(join(path, 'repo', 'work.txt'), 'work\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      if (pathOf(at) === join(path, 'repo')) throw topLevelFailed('ran past its timeout of 300000 ms, and L0 ended it');
      return onDisk(at);
    },
  });

  assert.equal(readFileSync(join(path, 'repo', 'work.txt'), 'utf8'), 'work\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'repo'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a directory, and names it, where git exits non-zero over it with any answer but that it is not a git repository', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'sub'));
  writeFileSync(join(path, 'sub', '.git'), 'an ordinary file\n');
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'notes.txt'), 'notes\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      // Another diagnostic that ends with git's plain answer, which is still not that answer.
      if (pathOf(at) === join(path, 'evidence')) throw topLevelFailed('exited 128: error: prior read exited 128: fatal: not a git repository (or any of the parent directories): .git');
      return onDisk(at);
    },
  });

  assert.equal(readFileSync(join(path, 'sub', '.git'), 'utf8'), 'an ordinary file\n');
  assert.ok(existsSync(join(path, 'evidence', 'notes.txt')), 'a different git diagnostic authorized removal');
  assert.equal(readFileSync(join(path, 'evidence', 'notes.txt'), 'utf8'), 'notes\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'evidence'), ...NAMED }, { path: join(path, 'sub'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a directory whose .git points at no repository, and names it with what it holds, where git answers so, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'stale'));
  writeFileSync(join(path, 'stale', '.git'), 'gitdir: ../metadata\n');
  writeFileSync(join(path, 'stale', 'work.txt'), 'work\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  // Git 2.54.0's answer in a directory whose gitfile names an empty directory, measured on 2026-12-11.
  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      if (pathOf(at) === join(path, 'stale')) throw topLevelFailed('exited 128: fatal: not a git repository: (null)');
      return onDisk(at);
    },
  });

  assert.equal(readFileSync(join(path, 'stale', 'work.txt'), 'utf8'), 'work\n');
  assert.equal(readFileSync(join(path, 'stale', '.git'), 'utf8'), 'gitdir: ../metadata\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'stale'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a directory whose .git is an ordinary file, and names it, where git answers that file is no gitfile, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'sub'));
  writeFileSync(join(path, 'sub', '.git'), 'an ordinary file\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  // Git 2.54.0's answer for a .git file in no gitfile's form, measured on 2026-12-11.
  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      if (pathOf(at) === join(path, 'sub')) throw topLevelFailed(`exited 128: fatal: invalid gitfile format: ${join(realpathSync.native(at), '.git')}`);
      return onDisk(at);
    },
  });

  assert.equal(readFileSync(join(path, 'sub', '.git'), 'utf8'), 'an ordinary file\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'sub'), ...NAMED }]);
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
test('L1 names a worktree git registers in a directory already in the judge\'s directory, though nothing was added in it', async (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'extra'));
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, { registered: () => [realpathSync.native(join(path, 'extra'))] });

  assert.ok(existsSync(join(path, 'extra')));
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.ok(left.some(({ path: at, card, role }) => at === join(path, 'extra') && card === 42 && role === 'reviewer'), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 names a worktree git registers in a directory nested in one already in the judge\'s directory, where the dispatch added nothing', async (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'existing', 'extra'), { recursive: true });
  const listing = listJudgeDirectory(path);

  const left = await sweptAsking(listing, { registered: () => [realpathSync.native(join(path, 'existing', 'extra'))] });

  assert.ok(existsSync(join(path, 'existing', 'extra')));
  assert.ok(left.some(({ path: at, card, role }) => at === join(path, 'existing', 'extra') && card === 42 && role === 'reviewer'), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 keeps a directory that becomes a checkout while git is asked, with what was in it, and names it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'note'), 'the judge\'s\n');

  const left = await sweptAsking(listing, {
    registered: () => {
      repositoryAt(join(path, 'evidence'));
      return [];
    },
  });

  assert.equal(readFileSync(join(path, 'evidence', 'note'), 'utf8'), 'the judge\'s\n');
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'evidence')), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 keeps every leftover, and names it with main, where the judge changed main, through which git is asked', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  replaceTree(path, 'main');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing);

  assert.equal(readFileSync(join(path, 'plain.txt'), 'utf8'), 'plain\n');
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'main'), ...NAMED }, { path: join(path, 'plain.txt'), ...NAMED }]);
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

// proves R-WORK-20, R-WORK-67
test('where the judge\'s directory is replaced while git is asked by one holding a head of its own, L1 removes nothing, names that head with the directory, and the next make refuses it', async (t) => {
  const { root, path, made, maker: { repository, git } } = await madeByL1(t);
  const listing = listJudgeDirectory(path);
  const listed = snapshot(path);
  let before;

  const left = await sweptAsking(listing, {
    registered: async () => {
      renameSync(path, join(root, 'moved'));
      await replacedWorktree(git, join(path, 'head'));
      writeFileSync(join(path, 'head', 'sentinel'), 'the judge\'s\n');
      before = snapshot(path);
      return [];
    },
  });

  assert.deepEqual(leftPaths(left), [{ path, ...NAMED }, { path: join(path, 'head'), ...NAMED }]);
  assert.deepEqual(snapshot(path), before, 'the sweep changed the replacement');
  assert.deepEqual(snapshot(join(root, 'moved')), listed, 'the sweep changed the directory it listed');
  await assert.rejects(judgeChecked({ adapter: readingAdapter(git), path, repository, only: ['main', 'head'], record: () => [made] }),
    (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(join(path, 'head')));
  assert.deepEqual(snapshot(path), before);
});

// proves R-WORK-67
test('L1 keeps a leftover whose device or inode changes while git is asked, and names it, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'notes.txt'), 'the judge\'s\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');
  const identities = {};

  const left = await sweptAsking(listing, {
    registered: () => {
      identities.original = identity(join(path, 'notes.txt'));
      // The original stays live, aside, so its replacement cannot take its inode.
      renameSync(join(path, 'notes.txt'), join(dirname(path), 'notes-aside.txt'));
      writeFileSync(join(path, 'notes.txt'), 'written while git was asked\n');
      identities.replacement = identity(join(path, 'notes.txt'));
      return [];
    },
  });

  assert.ok(identities.original !== undefined && identities.original !== identities.replacement, JSON.stringify(identities));
  assert.ok(existsSync(join(path, 'notes.txt')), 'L1 removed the replacement notes.txt');
  assert.equal(readFileSync(join(path, 'notes.txt'), 'utf8'), 'written while git was asked\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'notes.txt')), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 keeps a file that was not the listed one when git was asked about its directory, though it is again by the removal, and names it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'notes.txt'), 'the judge\'s\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');
  const aside = join(dirname(path), 'aside.txt');

  const left = await sweptAsking(listing, {
    registered: () => {
      renameSync(join(path, 'notes.txt'), aside);
      writeFileSync(join(path, 'notes.txt'), 'in its place while git was asked\n');
      return [];
    },
    topLevel: (at) => {
      renameSync(aside, join(path, 'notes.txt'));
      return onDisk(at);
    },
  });

  assert.equal(readFileSync(join(path, 'notes.txt'), 'utf8'), 'the judge\'s\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'notes.txt'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a file written while git is asked, in a directory already in the judge\'s directory, and names it', async (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'kept'));
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  const left = await sweptAsking(listing, {
    registered: () => {
      writeFileSync(join(path, 'kept', 'late.txt'), 'written while git was asked\n');
      return [];
    },
  });

  assert.equal(readFileSync(join(path, 'kept', 'late.txt'), 'utf8'), 'written while git was asked\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'kept', 'late.txt')), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 keeps a directory, and names it, where git\'s plain answer there is followed by more output, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'notes.txt'), 'notes\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');

  // The adapter's message holds only the first line; git's whole diagnostic has a second.
  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      if (pathOf(at) === join(path, 'evidence')) throw topLevelFailed(NOT_A_REPOSITORY, 'fatal: not a git repository (or any of the parent directories): .git\nwarning: additional fixture diagnostic\n');
      return onDisk(at);
    },
  });

  assert.ok(existsSync(join(path, 'evidence', 'notes.txt')), 'a diagnostic with more output authorized removal');
  assert.equal(readFileSync(join(path, 'evidence', 'notes.txt'), 'utf8'), 'notes\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'evidence'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps a file in a directory already in the judge\'s directory that was not the listed one at the read git was asked there, and names it', async (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'existing'));
  const listing = listJudgeDirectory(path);
  writeFileSync(join(path, 'existing', 'note.txt'), 'note\n');
  mkdirSync(join(path, 'zz'));
  writeFileSync(join(path, 'plain.txt'), 'plain\n');
  const aside = join(dirname(path), 'existing-aside');
  const identities = {};

  // Git is asked in existing while it is a replacement holding the same note.txt; the original
  // comes back while git is asked about zz, after it, so the last listing sees it as listed.
  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      if (pathOf(at) === join(path, 'existing')) {
        identities.listed = identity(at);
        identities.note = identity(join(at, 'note.txt'));
        renameSync(at, aside);
        mkdirSync(at);
        renameSync(join(aside, 'note.txt'), join(at, 'note.txt'));
        identities.atRead = identity(at);
        identities.noteAtRead = identity(join(at, 'note.txt'));
      }
      if (pathOf(at) === join(path, 'zz')) {
        renameSync(join(path, 'existing', 'note.txt'), join(aside, 'note.txt'));
        rmdirSync(join(path, 'existing'));
        renameSync(aside, join(path, 'existing'));
        identities.restored = identity(join(path, 'existing'));
      }
      return onDisk(at);
    },
  });

  assert.ok(identities.atRead !== identities.listed && identities.noteAtRead === identities.note && identities.restored === identities.listed, JSON.stringify(identities));
  assert.ok(existsSync(join(path, 'existing', 'note.txt')), 'git was asked in a different directory and the file was removed');
  assert.equal(readFileSync(join(path, 'existing', 'note.txt'), 'utf8'), 'note\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'existing')), JSON.stringify(left));
});

// proves R-WORK-67
test('L1 keeps a directory replaced while git is asked about it, and names it, with the file carried into it, while it removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'notes.txt'), 'notes\n');
  mkdirSync(join(path, 'later'));
  writeFileSync(join(path, 'plain.txt'), 'plain\n');
  writeFileSync(join(path, 'swapped.txt'), 'the judge\'s\n');
  // swapped.txt is replaced just after L1's last listing reads it, once armed: L1's next read of it
  // finds a new file, which only the identity check just before its removal can see.
  let armed = false;
  const lstat = fs.lstatSync;
  t.mock.method(fs, 'lstatSync', (at, ...rest) => {
    const held = lstat(at, ...rest);
    if (armed && pathOf(at) === join(path, 'swapped.txt')) {
      armed = false;
      renameSync(at, join(dirname(path), 'swapped-aside'));
      writeFileSync(at, 'the replacement\n');
    }
    return held;
  });
  syncBuiltinESMExports();
  const identities = {};

  // Git is asked about evidence first and later after it; evidence is replaced while git is asked
  // about later, once its own read is done, and its notes.txt carried into the replacement as it was.
  const left = await sweptAsking(listing, {
    topLevel: (at) => {
      if (pathOf(at) === join(path, 'later')) {
        const aside = join(dirname(path), 'evidence-aside');
        identities.original = identity(join(path, 'evidence'));
        identities.notes = identity(join(path, 'evidence', 'notes.txt'));
        // The original stays live, aside, so the replacement cannot take its inode.
        renameSync(join(path, 'evidence'), aside);
        mkdirSync(join(path, 'evidence'));
        renameSync(join(aside, 'notes.txt'), join(path, 'evidence', 'notes.txt'));
        identities.replacement = identity(join(path, 'evidence'));
        identities.carried = identity(join(path, 'evidence', 'notes.txt'));
        // Git is asked about later last, so the next read of swapped.txt is the last listing's.
        armed = true;
      }
      return onDisk(at);
    },
  });
  t.mock.restoreAll();
  syncBuiltinESMExports();

  assert.ok(identities.original !== undefined && identities.original !== identities.replacement, JSON.stringify(identities));
  assert.equal(identities.carried, identities.notes, JSON.stringify(identities));
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.equal(existsSync(join(path, 'later')), false);
  assert.ok(existsSync(join(path, 'evidence', 'notes.txt')), 'the replacement lost notes.txt');
  assert.equal(readFileSync(join(path, 'evidence', 'notes.txt'), 'utf8'), 'notes\n');
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'evidence')), JSON.stringify(left));
  assert.equal(armed, false, 'swapped.txt was not replaced after the last listing read it');
  assert.ok(existsSync(join(path, 'swapped.txt')), 'L1 removed the replacement swapped.txt');
  assert.equal(readFileSync(join(path, 'swapped.txt'), 'utf8'), 'the replacement\n');
  assert.equal(readFileSync(join(dirname(path), 'swapped-aside'), 'utf8'), 'the judge\'s\n');
  assert.ok(leftPaths(left).some(({ path: at }) => at === join(path, 'swapped.txt')), JSON.stringify(left));
});

/**
 * Asserts that L1 refuses the judge's directory `judge`, as `madeByL1` answers it, whose `head` is a
 * symbolic link, naming `head` as no worktree, while git still lists `head` and once git has forgotten
 * it, and that neither refusal changes `unchanged`, the snapshot of its root.
 */
async function refusesListedAndForgotten({ root, path, made, maker }, unchanged) {
  const head = join(realpathSync.native(path), 'head');
  for (const listed of [true, false]) {
    if (!listed) await maker.git.prune();
    assert.equal((await maker.git.listing()).some(({ at }) => at === head), listed);
    await assert.rejects(judgeChecked({ adapter: readingAdapter(maker.git), path, repository: maker.repository, only: ['main', 'head'], record: () => [made] }),
      (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(`holds ${head}, which is not a worktree of the repository`), `head listed: ${listed}`);
    assert.deepEqual(snapshot(root), unchanged, 'the refusal changed the directory');
  }
}

// proves R-WORK-67
test('L1 names main or head where the judge changed it, reads nothing inside it, and removes the plain file beside it', async (t) => {
  const { path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  replaceTree(path, 'head');
  writeFileSync(join(path, 'head', 'judge-only.txt'), 'the judge\'s\n');
  writeFileSync(join(path, 'plain.txt'), 'plain\n');
  const trees = () => ['main', 'head'].map((tree) => snapshot(join(path, tree)));
  const unswept = trees();

  const left = await sweptAsking(listing);

  assert.deepEqual(trees(), unswept, 'the sweep changed main or head');
  assert.equal(readFileSync(join(path, 'head', 'judge-only.txt'), 'utf8'), 'the judge\'s\n');
  assert.equal(existsSync(join(path, 'plain.txt')), false);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'head'), ...NAMED }]);
  // A head the judge replaced with a symbolic link to nothing, whose real path cannot be read, is
  // still named, and the sweep still answers; the next make refuses it.
  const dangling = await madeByL1(t);
  const before = listJudgeDirectory(dangling.path);
  const at = join(dangling.path, 'head');
  renameSync(at, join(dangling.root, 'saved-head'));
  symlinkSync(join(dangling.root, 'missing'), at);
  assert.equal(existsSync(join(dangling.root, 'missing')), false);
  const linked = snapshot(dangling.root);
  let kept;
  await assert.doesNotReject(async () => { kept = await sweptAsking(before); });
  assert.deepEqual(leftPaths(kept), [{ path: at, ...NAMED }]);
  assert.equal(readlinkSync(at), join(dangling.root, 'missing'));
  assert.deepEqual(snapshot(dangling.root), linked, 'the sweep changed the directory');
  await refusesListedAndForgotten(dangling, linked);
  // So is a head the judge replaced with a symbolic link to itself, whose real path no read finds.
  const looped = await madeByL1(t);
  const listed = listJudgeDirectory(looped.path);
  const loop = join(looped.path, 'head');
  renameSync(loop, join(looped.root, 'saved-head'));
  symlinkSync(loop, loop);
  assert.throws(() => realpathSync.native(loop), { code: 'ELOOP' });
  const looping = snapshot(looped.root);
  let held;
  await assert.doesNotReject(async () => { held = await sweptAsking(listed); });
  assert.deepEqual(leftPaths(held), [{ path: loop, ...NAMED }]);
  assert.deepEqual(snapshot(looped.root), looping, 'the sweep changed the directory');
  await refusesListedAndForgotten(looped, looping);
});

test('the shared escape writes each control character, and the line and paragraph separators, as an escape, and leaves other text as it is', () => {
  const controls = [...Array.from({ length: 0x20 }, (_, code) => code), ...Array.from({ length: 0x21 }, (_, code) => 0x7f + code), 0x2028, 0x2029];
  for (const code of controls) {
    const written = printable(`a${String.fromCharCode(code)}b`);
    const expected = { 0x0a: 'a\\nb', 0x0d: 'a\\rb', 0x09: 'a\\tb' }[code] ?? `a\\u${code.toString(16).padStart(4, '0')}b`;
    assert.equal(written, expected, `U+${code.toString(16).padStart(4, '0')}`);
  }
  assert.equal(printable('plain text, é and 🚀'), 'plain text, é and 🚀');
  assert.equal(printable(42), '42');
});

test('on Rigger\'s exit L1 names the judge\'s directory as kept, with its card and role, one line to each name, each control character escaped', () => {
  const kept = retained('/judges/rigger-42/re\tviewer\nx', 42, 'reviewer', 'Rigger exited while the judge ran');

  assert.deepEqual({ path: kept.path, card: kept.card, role: kept.role }, { path: '/judges/rigger-42/re\tviewer\nx', card: 42, role: 'reviewer' });
  assert.match(kept.reason, /keeps it as it is/);
  assert.equal(leftLines([kept, { path: '/a\u2028b', card: 42, role: 'reviewer', reason: 'why\r' }]),
    `rigger: card #42's judge \`reviewer\` left /judges/rigger-42/re\\tviewer\\nx in its directory: ${kept.reason}\n`
    + 'rigger: card #42\'s judge `reviewer` left /a\\u2028b in its directory: why\\r\n');
});

// proves R-WORK-20, R-WORK-67
test('on Rigger\'s exit L1 writes to standard error the judge\'s directory and the head the judge replaced, one line to each, a newline and a tab in the name escaped, and the next make of that directory refuses that head', async (t) => {
  const { root, path: real, made, maker: { repository, git } } = await madeByL1(t);
  // The root is configured through a symbolic link whose name holds the newline and the tab. L0 answers
  // that a worktree whose real path holds a newline is none, so only a name above it can be escaped in
  // the lines while the record is what refuses.
  const configured = join(temporaryDirectory('rigger-leftovers-', { context: t }), 'work\n\ttrees');
  symlinkSync(root, configured);
  const path = join(configured, relative(root, real));
  const listing = listJudgeDirectory(path);
  await replacedWorktree(git, join(real, 'head'), join(root, 'made'));
  writeFileSync(join(path, 'head', 'sentinel'), 'the judge\'s\n');
  const before = snapshot(path);
  writeFileSync(join(path, 'disappearing-leftover'), 'unrelated\n');
  // An unrelated leftover disappears as the exit first reads anything in the judge's directory.
  const lstat = fs.lstatSync;
  let disappeared = false;
  t.mock.method(fs, 'lstatSync', (at, ...rest) => {
    if (!disappeared && pathOf(at).startsWith(`${path}/`)) {
      disappeared = true;
      renameSync(join(path, 'disappearing-leftover'), join(root, 'moved-leftover'));
    }
    return lstat(at, ...rest);
  });
  // Each write to standard error, as `fs.writeSync` is handed it (Node's documented
  // `fs.writeSync(fd, string)`, answering the bytes written); every other descriptor writes as it would.
  const written = [];
  const write = fs.writeSync;
  t.mock.method(fs, 'writeSync', (fd, data, ...rest) => {
    if (fd !== 2) return write(fd, data, ...rest);
    written.push(Buffer.from(data));
    return Buffer.byteLength(data);
  });
  syncBuiltinESMExports();
  let left;
  try {
    left = keptOnExit(path, 42, 'reviewer', listing, 'Rigger exited while the judge ran');
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }

  const shown = `${dirname(configured)}/work\\n\\ttrees/judges/rigger-42/reviewer`;
  assert.equal(Buffer.concat(written).toString('utf8'),
    `rigger: card #42's judge \`reviewer\` left ${shown} in its directory: Rigger exited while the judge ran, so L1 removed nothing from the judge's directory and keeps it as it is\n`
    + `rigger: card #42's judge \`reviewer\` left ${shown}/head in its directory: head was changed by the judge, so L1 keeps it as it is\n`);
  assert.equal(disappeared, true, 'the unrelated leftover never disappeared during the exit');
  assert.equal(existsSync(join(path, 'disappearing-leftover')), false);
  assert.deepEqual(snapshot(path), before, 'the exit changed the directory');
  await assert.rejects(judgeChecked({ adapter: readingAdapter(git), path, repository, only: ['main', 'head'], record: () => [made] }),
    (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(join(path, 'head')));
  assert.deepEqual(snapshot(path), before);
  // Standard error refusing the write keeps nothing from the end the caller records. The error is the
  // one Node v26.13.0 threw for a write to a pipe whose reader had gone, on macOS 27.2 on 2026-12-16.
  t.mock.method(fs, 'writeSync', (fd, data, ...rest) => {
    if (fd !== 2) return write(fd, data, ...rest);
    throw Object.assign(new Error('EPIPE: broken pipe, write'), { errno: -32, code: 'EPIPE', syscall: 'write' });
  });
  syncBuiltinESMExports();
  let unwritten;
  try {
    assert.doesNotThrow(() => { unwritten = keptOnExit(path, 42, 'reviewer', listing, 'Rigger exited while the judge ran'); });
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.deepEqual(unwritten, left);
  assert.deepEqual(snapshot(path), before, 'the exit whose write was refused changed the directory');

  // An unrelated leftover that disappears while L1 lists the directory before the dispatch leaves
  // that listing failed, and a head the judge then replaced is still named, on Rigger's exit and
  // by the sweep, and refused by the next make.
  const failed = await madeByL1(t);
  writeFileSync(join(failed.path, 'disappearing-leftover'), 'unrelated\n');
  const readdir = fs.readdirSync;
  t.mock.method(fs, 'readdirSync', (at, ...rest) => {
    const names = readdir(at, ...rest);
    if (pathOf(at) === failed.path && names.includes('disappearing-leftover')) renameSync(join(failed.path, 'disappearing-leftover'), join(failed.root, 'moved-leftover'));
    return names;
  });
  syncBuiltinESMExports();
  let troubled;
  try {
    troubled = listJudgeDirectory(failed.path);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.notEqual(troubled.reason, undefined, 'the listing did not fail');
  await replacedWorktree(failed.maker.git, join(failed.path, 'head'), join(failed.root, 'made'));
  const replaced = snapshot(failed.path);
  t.mock.method(fs, 'writeSync', (fd, data, ...rest) => (fd === 2 ? Buffer.byteLength(data) : write(fd, data, ...rest)));
  syncBuiltinESMExports();
  let exited;
  try {
    exited = keptOnExit(failed.path, 42, 'reviewer', troubled, 'Rigger exited while the judge ran');
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.deepEqual(snapshot(failed.path), replaced, 'the exit changed the directory');
  const swept = await sweptAsking(troubled);
  assert.deepEqual(snapshot(failed.path), replaced, 'the sweep changed the directory');
  for (const kept of [exited, swept]) {
    assert.ok(leftPaths(kept).some(({ path: at }) => at === join(failed.path, 'head')), JSON.stringify(kept));
    await assert.rejects(judgeChecked({ adapter: readingAdapter(failed.maker.git), path: failed.path, repository: failed.maker.repository, only: ['main', 'head'], record: () => [failed.made] }),
      (failure) => failure.code === 'REPLACEMENT_REFUSED' && failure.message.includes(join(failed.path, 'head')));
    assert.deepEqual(snapshot(failed.path), replaced, 'the refusal changed the directory');
  }
});
