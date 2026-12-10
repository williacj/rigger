// ABOUTME: Tests L1's decisions on a judge's leftovers (`R-WORK-67`) with no process: which paths
// its listing and removal treat as leftovers, which it keeps and names, and when its end is recorded.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { dispatch } from '../src/execution/run.mjs';
import { listJudgeDirectory, sweepJudgeDirectory } from '../src/execution/workspace.mjs';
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

/** The paths a sweep left, each as `{ path, card, role }`, without its reason. */
const leftPaths = (left) => left.map(({ path, card, role }) => ({ path, card, role }));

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

  const left = sweepJudgeDirectory(listing, NAMED);

  assert.deepEqual(readdirSync(path).sort(), ['already', 'head', 'main']);
  assert.deepEqual(readdirSync(join(path, 'already')), []);
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'already'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 keeps and names a .git, a path in a directory holding a .git, and a directory holding a .git at any depth', (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'already'));
  const listing = listJudgeDirectory(path);
  mkdirSync(join(path, 'already', '.git'));
  mkdirSync(join(path, 'repo', '.git'), { recursive: true });
  writeFileSync(join(path, 'repo', 'work.txt'), 'work\n');
  mkdirSync(join(path, 'holder', 'nested', '.git'), { recursive: true });
  mkdirSync(join(path, 'tree'));
  writeFileSync(join(path, 'tree', '.git'), 'gitdir: /elsewhere\n');

  const left = sweepJudgeDirectory(listing, NAMED);

  for (const kept of [join('already', '.git'), join('repo', 'work.txt'), join('holder', 'nested', '.git'), join('tree', '.git')]) {
    assert.ok(existsSync(join(path, kept)), `${kept} was removed`);
  }
  const named = leftPaths(left).map(({ path: at }) => at).sort();
  assert.deepEqual(named, [join(path, 'already'), join(path, 'already', '.git'), join(path, 'holder'), join(path, 'repo'), join(path, 'tree')].sort());
  for (const each of left.filter(({ path: at }) => at !== join(path, 'already'))) assert.match(each.reason, /git checkout L1 did not make/);
});

// proves R-WORK-67
test('L1 leaves each entry the listing held directly in the directory as it was, and names it', (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'evidence'));
  writeFileSync(join(path, 'evidence', 'findings.md'), 'from before\n');
  writeFileSync(join(path, 'note.txt'), 'from before\n');
  const listing = listJudgeDirectory(path);

  const left = sweepJudgeDirectory(listing, NAMED);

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

  assert.deepEqual(sweepJudgeDirectory(listing, NAMED), []);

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

  const left = sweepJudgeDirectory(listing, NAMED);

  assert.equal(readFileSync(join(path, 'locked', 'inside.txt'), 'utf8'), 'kept\n');
  assert.deepEqual(leftPaths(left), [{ path: join(path, 'locked', 'inside.txt'), ...NAMED }, { path: join(path, 'locked'), ...NAMED }]);
});

// proves R-WORK-67
test('L1 removes nothing where the directory at the path is no longer the one listed, and names it', (t) => {
  const { root, path } = judgeDirectory(t);
  const listing = listJudgeDirectory(path);
  renameSync(path, join(root, 'moved'));
  mkdirSync(path);
  writeFileSync(join(path, 'new.txt'), 'new\n');

  const left = sweepJudgeDirectory(listing, NAMED);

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

  assert.deepEqual(sweepJudgeDirectory(listing, NAMED), []);

  assert.deepEqual(readdirSync(join(path, 'main')).sort(), ['.git', 'build.log']);
  assert.deepEqual(readdirSync(join(path, 'head')).sort(), ['.git', 'out.txt']);
  assert.deepEqual([...listing.before.keys()], []);
});

// proves R-WORK-67
test('a judge\'s dispatch has its leftovers removed before L1 records its end, which names what stays with its card and role', { timeout: 10_000 }, async (t) => {
  const { path } = judgeDirectory(t);
  mkdirSync(join(path, 'kept'));
  const clock = manualClock(0);
  const world = trackerWorld(clock);
  const events = [];
  const sink = { emitter: (context) => ({ emit: (event, fields) => events.push({ ...context, event, fields, notes: existsSync(join(path, 'notes.txt')) }) }) };
  const state = temporaryDirectory('rigger-leftovers-state-', { context: t });
  const running = dispatch({ id: 'd-judge', card: 42, directory: state, sink, command: '/controlled/command', args: [], cwd: join(path, 'main'), workspace: path, env: {},
    timeout: 60_000, judge: 'reviewer', host: world.host, clock: clock.now });
  t.after(async () => { world.finish(); await Promise.allSettled([running]); });
  await turn(t);
  writeFileSync(join(path, 'notes.txt'), 'the agent\'s notes\n');
  world.finish(0);

  const result = await running;

  const end = events.find(({ layer, event }) => layer === 'L1' && event === 'dispatch.end');
  assert.equal(end?.notes, false, 'notes.txt was on disk when L1 recorded the dispatch\'s end');
  assert.deepEqual(leftPaths(end.fields.judgeLeft), [{ path: join(path, 'kept'), ...NAMED }]);
  assert.deepEqual(result.judgeLeft, end.fields.judgeLeft);
});
