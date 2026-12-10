// ABOUTME: Tests L1's decisions on a judge's leftovers (`R-WORK-67`) with no process: which paths
// its listing and removal treat as leftovers, which it keeps and names, and when its end is recorded.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { dispatch } from '../src/execution/run.mjs';
import { fileCheckouts, judgeChecked, judgeLeftovers, listJudgeDirectory, sweepJudgeDirectory } from '../src/execution/workspace.mjs';
import { manualClock } from './clock-report-world.mjs';
import { trackerWorld, turn } from './process-fixtures.mjs';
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
const swept = (listing, checkouts = []) => sweepJudgeDirectory(judgeLeftovers(listing), NAMED, new Set(checkouts));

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
 * A repository's common directory as `git init` lays one out, `HEAD`, `objects` and `refs`
 * (gitrepository-layout(5)), at `common`, with a linked worktree's administrative directory under
 * `worktrees/<name>` whose `gitdir` file names `tree`'s `.git` and whose `commondir` leads back to
 * `common`, as `git worktree add` writes them.
 */
function commonDirectory(common, worktrees = {}) {
  mkdirSync(join(common, 'objects'), { recursive: true });
  mkdirSync(join(common, 'refs'), { recursive: true });
  writeFileSync(join(common, 'HEAD'), 'ref: refs/heads/main\n');
  for (const [name, tree] of Object.entries(worktrees)) {
    mkdirSync(join(common, 'worktrees', name), { recursive: true });
    writeFileSync(join(common, 'worktrees', name, 'gitdir'), `${join(tree, '.git')}\n`);
    writeFileSync(join(common, 'worktrees', name, 'commondir'), '../..\n');
  }
}

// proves R-WORK-67
test('where git cannot be asked, L1 takes as checkouts a .git directory laid out as git lays one out and a worktree the repository registers, and nothing else', (t) => {
  const { root, path } = judgeDirectory(t);
  const common = join(root, 'repository.git');
  const moved = join(path, 'moved');
  commonDirectory(common, { main: join(path, 'main'), moved });
  writeFileSync(join(path, 'main', '.git'), `gitdir: ${join(common, 'worktrees', 'main')}\n`);
  writeFileSync(join(root, 'ordinary.txt'), 'outside\n');
  const listing = listJudgeDirectory(path);
  commonDirectory(join(path, 'repo', '.git'));
  mkdirSync(join(path, 'empty', '.git'), { recursive: true });
  mkdirSync(join(path, 'linked'));
  symlinkSync(join(root, 'ordinary.txt'), join(path, 'linked', '.git'));
  mkdirSync(moved);
  writeFileSync(join(moved, 'README'), 'one\n');

  const checkouts = fileCheckouts(judgeLeftovers(listing), join(path, 'main'));

  assert.deepEqual([...checkouts].sort(), [moved, join(path, 'repo')].sort());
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

/** Dispatches judge `reviewer` of card 42 in `path` over `trackerWorld`'s controlled host, recording each event with whether `watched` was on disk. */
function controlledJudge(t, path, watched) {
  const clock = manualClock(0);
  const world = trackerWorld(clock);
  const events = [];
  const sink = { emitter: (context) => ({ emit: (event, fields) => events.push({ ...context, event, fields, present: existsSync(watched) }) }) };
  const state = temporaryDirectory('rigger-leftovers-state-', { context: t });
  const start = () => {
    const running = dispatch({ id: 'd-judge', card: 42, directory: state, sink, command: '/controlled/command', args: [], cwd: join(path, 'main'), workspace: path, env: {},
      timeout: 60_000, judge: 'reviewer', host: world.host, clock: clock.now });
    t.after(async () => { world.finish(); await Promise.allSettled([running]); });
    return running;
  };
  return { world, events, start, end: () => events.find(({ layer, event }) => layer === 'L1' && event === 'dispatch.end') };
}

// proves R-WORK-67
test('a judge\'s dispatch has its leftovers removed before L1 records its end, which names what stays with its card and role', { timeout: 10_000 }, async (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'kept'));
  const judge = controlledJudge(t, path, join(path, 'notes.txt'));
  const running = judge.start();
  await turn(t);
  writeFileSync(join(path, 'notes.txt'), 'the agent\'s notes\n');
  judge.world.finish(0);

  const result = await running;

  assert.equal(judge.end()?.present, false, 'notes.txt was on disk when L1 recorded the dispatch\'s end');
  assert.deepEqual(leftPaths(judge.end().fields.judgeLeft), [{ path: join(path, 'kept'), ...NAMED }]);
  assert.deepEqual(result.judgeLeft, judge.end().fields.judgeLeft);
});

// proves R-WORK-67
test('a judge\'s dispatch whose containment ends without a command result, as when L0 cannot read the leader\'s start, has its leftovers removed before L1 records its end', { timeout: 10_000 }, async (t) => {
  const { path } = judgeDirectory(t);
  const notes = join(path, 'notes.txt');
  const judge = controlledJudge(t, path, notes);
  const spawned = judge.world.host.spawn;
  judge.world.host.spawn = (...given) => {
    writeFileSync(notes, 'written once the command started\n');
    return spawned(...given);
  };
  judge.world.inject((tool, args) => (tool === judge.world.host.ps && args.includes('-p') && args.at(-1) === 'lstart=' && args[args.indexOf('-p') + 1] === String(judge.world.group)
    ? { status: 1, stdout: '', stderr: 'ps: the leader\'s start could not be read\n' } : undefined));

  const [outcome] = await Promise.allSettled([judge.start()]);

  assert.equal(outcome.status, 'rejected');
  assert.equal(outcome.reason.result, undefined, 'the dispatch settled with a command result');
  assert.equal(existsSync(notes), false);
  assert.equal(judge.end()?.present, false, 'notes.txt was on disk when L1 recorded the dispatch\'s end');
});
