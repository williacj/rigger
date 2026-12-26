// ABOUTME: Tests L1's making of a judge's directory: where it lies, the detached `main` and `head`
// worktrees it holds, the directories it replaces and the ones it leaves alone, and its events.

import { homedir } from 'node:os';
import { textFromHome } from './home-path-cases.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';

import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { WORKSPACE_NOT_MADE, makeJudgeDirectory, makeScratch, makeWorkspace } from '../src/execution/workspace.mjs';
import { clonedFromOrigin, detachedWorktreeAt, gitIn, worktreeAt, worktreeList } from './git-repository.mjs';
import { scratch } from './process-fixtures.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { ADDING } from '../src/substrate/worktrees.mjs';
import { spawnSync } from 'node:child_process';
import { roleDispatch } from '../src/execution/role.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { WORKSPACE_REFUSED } from '../src/execution/workspace.mjs';
import { workspaces } from '../src/substrate/worktrees.mjs';
import { HEAD_LINKED, UNRESOLVED, UNRESOLVED_LOCKED, linkedElsewhere, replaceWithJudges, unsearchableElsewhere } from './unresolved-trees.mjs';
import { lstatSync, rmdirSync } from 'node:fs';
import { loop } from '../src/scheduling/loop.mjs';
import { ownerWrites } from './card-local-world.mjs';
import { removeWorktreeAt } from './git-repository.mjs';
import { damagedRecord, inProcessGit, recordOf, secondEngineRecord, startRecorded, treeAsRead, whileUnreadable, withoutDigests, withoutMakes } from './judge-record.mjs';
import { KINDS, cardIn, judgeWorld, pullFor, recorded } from './judge-world.mjs';
import { COLUMNS } from './loop-world.mjs';
import config from '../rigger.config.mjs';
import { agentFiles } from './verb-consumer.mjs';
import { fixture, gitFailingDetachedAdd, withFirstOnPath } from './process-fixtures.mjs';
import { heldWorktreeAdd, hidingOtherAdds, unreadableProcessTable, untimedGit } from './process-fixtures.mjs';
import { makeEscalationDirectory } from '../src/execution/workspace.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { unreadableLeftover } from './unresolved-trees.mjs';

/**
 * A repository whose `origin` is a local bare repository, with card 42's pull request head pushed
 * to `origin` on `rigger-42` and never fetched, a root for directories and a sink, in a scratch
 * directory torn down with every process naming it. `make` makes a judge's directory for card 42
 * at that head unless the caller names otherwise.
 */
function world(t) {
  const directory = scratch(t);
  hidingOtherAdds(directory);
  const { source, origin, repository } = clonedFromOrigin(directory, agentFiles(config));
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  gitIn(source, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-q', '--allow-empty', '-m', 'the maker\'s work');
  gitIn(source, 'push', '-q', origin, 'rigger-42');
  const head = gitIn(source, 'rev-parse', 'HEAD').trim();
  gitIn(source, 'switch', '-q', 'main');
  const root = join(directory, 'worktrees');
  const state = join(directory, '.rigger');
  const sink = openSink({ directory: state, run: 'r-test', now: () => 0 });
  const events = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  const main = () => gitIn(origin, 'rev-parse', 'refs/heads/main').trim();
  const path = join(root, 'judges', 'rigger-42', 'reviewer');
  const make = (over = {}) => makeJudgeDirectory({ root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head, repository, sink, record: events, ...over });
  /** Commits on `branch` in `source` and pushes it to `origin`, handing back the commit. */
  const push = (branch, message) => {
    gitIn(source, 'switch', '-q', branch);
    gitIn(source, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-q', '--allow-empty', '-m', message);
    gitIn(source, 'push', '-q', origin, branch);
    const pushed = gitIn(source, 'rev-parse', 'HEAD').trim();
    gitIn(source, 'switch', '-q', 'main');
    return pushed;
  };
  return { directory, source, origin, repository, root, state, sink, events, head, main, path, make, push };
}

/** `world`, whose git calls arm no real timer, for a test added since this file's conversion was ruled (`D30` rule 2). */
function untimedWorld(t) {
  untimedGit(t);
  return world(t);
}

test('given card 42, topic rigger-{number} and judge role reviewer, L1 makes the judge\'s directory at the real path of <root>/judges/rigger-42/reviewer', async (t) => {
  const here = world(t);
  const before = gitIn(here.repository, 'for-each-ref', 'refs/heads');
  const made = await here.make();

  await t.test('directory resolves to <root>/judges/rigger-42/reviewer', () => {
    assert.equal(realpathSync.native(made.path), realpathSync.native(join(here.root, 'judges', 'rigger-42', 'reviewer')));
  });

  await t.test('head worktree is detached at the supplied commit', () => {
    assert.equal(realpathSync.native(made.head), realpathSync.native(join(made.path, 'head')));
    assert.equal(headOf(made.head), here.head);
    assert.equal(detached(made.head), true);
  });

  await t.test('local branches are unchanged', () => {
    assert.equal(gitIn(here.repository, 'for-each-ref', 'refs/heads'), before);
  });

  await t.test('workspace.made records the reviewer, path and both commits', () => {
    const recorded = l1(here.events(), 42, 'workspace.made');
    assert.equal(recorded.length, 1);
    assert.equal(recorded[0].role, 'reviewer');
    assert.equal(recorded[0].path, made.path);
    assert.equal(recorded[0].main, here.main());
    assert.equal(recorded[0].head, here.head);
  });

  await t.test('scratch points to <root>/scratch/rigger-42 without creating the base', () => {
    assert.equal(made.scratch, join(here.root, 'scratch', 'rigger-42'));
    assert.equal(existsSync(join(here.root, 'scratch')), false, 'the make created the scratch base');
  });

  await t.test('main points inside the judge directory', () => {
    assert.equal(made.main, join(here.path, 'main'));
  });

  await t.test('repository identifies the source checkout', () => {
    assert.equal(made.repository, here.repository);
  });
});

/** The commit a checkout's `HEAD` is at, and whether its `HEAD` is detached. */
const headOf = (path) => gitIn(path, 'rev-parse', 'HEAD').trim();
const detached = (path) => gitIn(path, 'rev-parse', '--symbolic-full-name', 'HEAD').trim() === 'HEAD';

// proves R-LOOP-14
test('the judge\'s directory holds a worktree main with HEAD detached at the commit origin\'s main line held when L1 made it, not the repository\'s older copy', async (t) => {
  const here = world(t);
  const stale = gitIn(here.repository, 'rev-parse', 'refs/remotes/origin/main').trim();
  here.push('main', 'the main line moves on');
  assert.notEqual(here.main(), stale);
  const made = await here.make();
  assert.equal(realpathSync.native(made.main), realpathSync.native(join(made.path, 'main')));
  assert.equal(headOf(made.main), here.main());
  assert.equal(detached(made.main), true);
});

// proves R-WORK-12
test('given two judges of card 42, reviewer and engineer, their directories are siblings, and neither lies inside the other or inside card 42\'s workspace', async (t) => {
  const here = world(t);
  const reviewer = await here.make();
  const engineer = await here.make({ role: 'engineer' });
  const workspace = await makeWorkspace({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  const [one, other, card] = [reviewer.path, engineer.path, workspace.path].map((path) => realpathSync.native(path));
  assert.equal(dirname(one), dirname(other));
  assert.notEqual(one, other);
  for (const [inner, outer] of [[one, other], [other, one], [one, card], [other, card]]) {
    const from = relative(outer, inner);
    assert.ok(from.startsWith('..') || isAbsolute(from), `${inner} lies inside ${outer}`);
  }
});

/**
 * Asserts that `attempt` rejects as a judge's directory L1 could not make, naming `path` and each
 * of `naming`, and hands back its failure.
 */
async function refusedNaming(attempt, path, code = WORKSPACE_REFUSED, ...naming) {
  let failure;
  await attempt.then(() => assert.fail('L1 made the judge\'s directory'), (thrown) => { failure = thrown; });
  assert.equal(failure.code, code, failure.stack);
  for (const name of [path, ...naming]) assert.ok(failure.message.includes(name), `the failure does not name ${name}: ${failure.message}`);
  return failure;
}

test('given a head commit the repository does not hold after fetching, L1 makes no directory, and fails naming the path and the commit', async (t) => {
  const here = world(t);
  const missing = gitIn(here.source, 'commit-tree', '-m', 'never pushed', `${here.head}^{tree}`).trim();
  await refusedNaming(here.make({ head: missing }), here.path, WORKSPACE_NOT_MADE, missing);
  assert.equal(existsSync(here.root), false);
});

// proves R-WORK-20, R-WORK-21
test('given a directory at the path holding main and head as worktrees of the repository, each at a detached commit, L1 replaces it, and the new main and head are at the commits this attempt names', async (t) => {
  const here = world(t);
  const earlier = await here.make();
  writeFileSync(join(earlier.head, 'left-behind'), 'an earlier judge\'s build\n');
  const main = here.push('main', 'the main line moves on');
  const head = here.push('rigger-42', 'the maker pushes again');
  const made = await here.make({ head });
  assert.equal(realpathSync.native(made.path), realpathSync.native(earlier.path));
  assert.equal(headOf(made.main), main);
  assert.equal(headOf(made.head), head);
  assert.equal(detached(made.main) && detached(made.head), true);
  assert.equal(existsSync(join(made.head, 'left-behind')), false);
});

/**
 * Every file under `directory`, each as its path relative to it and its bytes, and every link and
 * directory.
 */
function contents(directory) {
  const found = {};
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    if (entry.isFile()) found[relative(directory, path)] = readFileSync(path).toString('base64');
    else if (entry.isSymbolicLink()) found[relative(directory, path)] = `-> ${readlinkSync(path)}`;
    else if (entry.isDirectory()) found[`${relative(directory, path)}/`] = '';
  }
  return found;
}

/**
 * What a refusal must leave unchanged in `here`'s repository: the worktrees git lists, every ref
 * and where it points, `refs/remotes/` included, and every object the repository holds.
 */
const held = (here) => ({
  worktrees: worktreeList(here.repository),
  refs: gitIn(here.repository, 'for-each-ref'),
  objects: gitIn(here.repository, 'cat-file', '--batch-all-objects', '--batch-check'),
});

/** `held`, and every file, link and directory under `under`. */
const unchanged = (here, under) => ({ ...held(here), files: contents(under) });

/**
 * Moves `origin`'s main line beyond the repository's `refs/remotes/origin/main`, so a fetch made
 * by an attempt that refuses would show in `held`.
 */
const advanced = (here) => {
  const before = gitIn(here.repository, 'rev-parse', 'refs/remotes/origin/main').trim();
  here.push('main', 'the main line moves on before a refusal');
  assert.notEqual(here.main(), before);
};

// proves R-WORK-20, R-WORK-21
test('given a file at the path that is not a worktree, L1 fails naming the path, and the file is byte-identical afterwards', async (t) => {
  const here = world(t);
  mkdirSync(dirname(here.path), { recursive: true });
  writeFileSync(here.path, 'not Rigger\'s\n');
  advanced(here);
  const before = unchanged(here, dirname(here.path));
  await refusedNaming(here.make(), here.path);
  assert.deepEqual(unchanged(here, dirname(here.path)), before);
  assert.equal(readFileSync(here.path, 'utf8'), 'not Rigger\'s\n');
});

// proves R-WORK-20, R-WORK-21
test('given a directory at the path holding a worktree of the repository on a branch, L1 fails naming the path, and that worktree\'s files and branch are unchanged afterwards', async (t) => {
  const here = world(t);
  const owner = worktreeAt(here.repository, join(here.path, 'head'), 'owner');
  startRecorded(here.sink, here.path);
  writeFileSync(join(owner, 'uncommitted'), 'the owner\'s work\n');
  const branch = gitIn(here.repository, 'rev-parse', 'refs/heads/owner').trim();
  advanced(here);
  const before = unchanged(here, here.path);
  await refusedNaming(here.make(), here.path);
  assert.deepEqual(unchanged(here, here.path), before);
  assert.equal(gitIn(owner, 'symbolic-ref', '--short', 'HEAD').trim(), 'owner');
  assert.equal(gitIn(here.repository, 'rev-parse', 'refs/heads/owner').trim(), branch);
  assert.equal(readFileSync(join(owner, 'uncommitted'), 'utf8'), 'the owner\'s work\n');
});

// proves R-WORK-20, R-WORK-21
test('given a directory at the path holding, besides main and head, a plain file, L1 fails naming the path, and the file is byte-identical afterwards', async (t) => {
  const here = world(t);
  await here.make();
  writeFileSync(join(here.path, 'notes'), 'a person\'s notes\n');
  advanced(here);
  const before = unchanged(here, here.path);
  await refusedNaming(here.make(), here.path);
  assert.deepEqual(unchanged(here, here.path), before);
  assert.equal(readFileSync(join(here.path, 'notes'), 'utf8'), 'a person\'s notes\n');
});

// proves R-WORK-20, R-WORK-21
test('given a judge directory whose main was deleted without git and replaced by a plain directory holding a file, while git still lists main detached there, L1 fails naming the path, and the file is byte-identical afterwards', async (t) => {
  const here = world(t);
  const made = await here.make();
  rmSync(made.main, { recursive: true, force: true });
  mkdirSync(made.main);
  writeFileSync(join(made.main, 'kept'), 'not Rigger\'s\n');
  // A make that began there is latest, so no identity L1 recorded refuses main; only its check that main is a worktree does.
  startRecorded(here.sink, here.path);
  assert.match(worktreeList(here.repository), /\ndetached\n[\s\S]*\ndetached\n/);
  advanced(here);
  const before = unchanged(here, here.path);
  await refusedNaming(here.make(), here.path);
  assert.deepEqual(unchanged(here, here.path), before);
  assert.equal(readFileSync(join(made.main, 'kept'), 'utf8'), 'not Rigger\'s\n');
});

// proves R-WORK-20, R-WORK-22
test('given the worktree L1 was handed as the repository inside the judge directory, as its head at a detached commit beside a detached main, L1 fails naming the path, and that worktree\'s files are unchanged afterwards', async (t) => {
  const here = world(t);
  detachedWorktreeAt(here.repository, join(here.path, 'main'), here.main());
  const handed = detachedWorktreeAt(here.repository, join(here.path, 'head'), here.main());
  startRecorded(here.sink, here.path);
  writeFileSync(join(handed, 'uncommitted'), 'the handed worktree\'s work\n');
  advanced(here);
  const before = unchanged(here, here.path);
  await refusedNaming(here.make({ repository: handed }), here.path);
  assert.deepEqual(unchanged(here, here.path), before);
  assert.equal(readFileSync(join(handed, 'uncommitted'), 'utf8'), 'the handed worktree\'s work\n');
});

// proves R-WORK-20, R-WORK-22
test('given the worktree L1 was handed as the repository at the judge directory\'s path, at a detached commit, L1 fails naming the path, and that worktree\'s files are unchanged afterwards', async (t) => {
  const here = world(t);
  const handed = detachedWorktreeAt(here.repository, here.path, here.main());
  writeFileSync(join(handed, 'uncommitted'), 'the handed worktree\'s work\n');
  advanced(here);
  const before = unchanged(here, here.path);
  await refusedNaming(here.make({ repository: handed }), here.path);
  assert.deepEqual(unchanged(here, here.path), before);
  assert.equal(readFileSync(join(handed, 'uncommitted'), 'utf8'), 'the handed worktree\'s work\n');
});

// proves R-WORK-20, R-WORK-23
test('given another worktree of the repository registered inside head, at a detached commit, L1 fails naming the path, and that worktree\'s files are unchanged afterwards', async (t) => {
  const here = world(t);
  const made = await here.make();
  const nested = detachedWorktreeAt(here.repository, join(made.head, 'nested'), here.main());
  writeFileSync(join(nested, 'uncommitted'), 'the nested worktree\'s work\n');
  advanced(here);
  const before = unchanged(here, here.path);
  await refusedNaming(here.make(), here.path);
  assert.deepEqual(unchanged(here, here.path), before);
  assert.equal(readFileSync(join(nested, 'uncommitted'), 'utf8'), 'the nested worktree\'s work\n');
});

// proves R-WORK-20, R-WORK-21
test('given a root spelled in another case than the directory on disk, on a volume that folds case, a second make through that root replaces the judge\'s directory at this attempt\'s commits', async (t) => {
  const here = world(t);
  mkdirSync(join(here.directory, 'Worktrees'));
  if (!existsSync(here.root)) {
    t.skip('this volume does not fold case, so no spelling in another case names the root');
    return;
  }
  await here.make();
  const head = here.push('rigger-42', 'the maker pushes again');
  const made = await here.make({ head });
  assert.equal(headOf(made.head), head);
  assert.equal(headOf(made.main), here.main());
});

// proves R-WORK-20, R-WORK-21
test('given a worktree in the judge directory that git lists under another path, after it was moved without git, L1 fails naming the path and saying git lists no worktree there, and nothing changes', async (t) => {
  const here = world(t);
  const made = await here.make();
  renameSync(made.head, join(here.path, 'moved'));
  advanced(here);
  const before = unchanged(here, here.path);
  const failure = await refusedNaming(here.make(), here.path);
  assert.match(failure.message, /git lists no worktree/);
  assert.doesNotMatch(failure.message, /undefined/);
  assert.deepEqual(unchanged(here, here.path), before);
});

// proves R-WORK-20, R-WORK-21
test('given a judge directory whose head is a detached worktree locked with Rigger\'s own reason initializing, as a make killed while adding it leaves it, L1 replaces it at this attempt\'s commits', async (t) => {
  const here = world(t);
  detachedWorktreeAt(here.repository, join(here.path, 'main'), here.main());
  detachedWorktreeAt(here.repository, join(here.path, 'head'), here.main(), '--lock', '--reason', ADDING);
  startRecorded(here.sink, here.path);
  const head = here.push('rigger-42', 'the maker pushes again');
  const made = await here.make({ head });
  assert.equal(headOf(made.head), head);
  assert.equal(headOf(made.main), here.main());
  assert.doesNotMatch(worktreeList(here.repository), /locked/);
});

for (const { family, make, code } of [
  { family: 'judge', make: (here, over) => here.make(over), code: WORKSPACE_NOT_MADE },
  { family: 'escalation role', code: NOT_STARTED, make: (here, over) => makeEscalationDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head: here.head, repository: here.repository, sink: here.sink, ...over }) },
]) {
  const pathOf = (here) => (family === 'judge' ? here.path : join(here.root, 'escalations', 'rigger-42', 'reviewer'));
  const state = (here) => ({ listed: worktreeList(here.repository), files: contents(pathOf(here)) });

  test(`given a live git worktree add of the main of the directory for ${family} reviewer, started from the repository, L1 fails naming the directory and leaves the lock, the directory and its files as they were`, async (t) => {
    const here = untimedWorld(t);
    await heldWorktreeAdd(t, here.repository, ['--detach', join(pathOf(here), 'main'), here.main()]);
    if (family === 'judge') startRecorded(here.sink, here.path);
    const before = state(here);
    assert.match(before.listed, new RegExp(`\\nlocked ${ADDING}\\n`));
    await refusedNaming(make(here), pathOf(here), code, 'is a live one');
    assert.deepEqual(state(here), before);
  });

  test(`given the main of the directory for ${family} reviewer locked with Rigger's own reason initializing, and a read of the processes that fails, L1 fails naming the directory and leaves the lock`, async (t) => {
    const here = untimedWorld(t);
    detachedWorktreeAt(here.repository, join(pathOf(here), 'main'), here.main(), '--lock', '--reason', ADDING);
    if (family === 'judge') startRecorded(here.sink, here.path);
    const before = state(here);
    await refusedNaming(make(here, { host: unreadableProcessTable() }), pathOf(here), code, 'could not read');
    assert.deepEqual(state(here), before);
  });
}

// proves R-WORK-20, R-WORK-21
test('given a judge directory holding main, where git still lists head locked with Rigger\'s own reason initializing though its directory is gone, L1 replaces it at this attempt\'s commits', async (t) => {
  const here = world(t);
  detachedWorktreeAt(here.repository, join(here.path, 'main'), here.main());
  detachedWorktreeAt(here.repository, join(here.path, 'head'), here.main(), '--lock', '--reason', ADDING);
  startRecorded(here.sink, here.path);
  rmSync(join(here.path, 'head'), { recursive: true, force: true });
  const made = await here.make();
  assert.equal(headOf(made.head), here.head);
  assert.equal(headOf(made.main), here.main());
  assert.doesNotMatch(worktreeList(here.repository), /locked/);
});

// proves R-WORK-20, R-WORK-21
test('given a judge directory whose head is a detached worktree locked with a reason other than initializing, L1 fails naming the path, and the lock and that worktree\'s files are unchanged afterwards', async (t) => {
  const here = world(t);
  detachedWorktreeAt(here.repository, join(here.path, 'main'), here.main());
  const locked = detachedWorktreeAt(here.repository, join(here.path, 'head'), here.main(), '--lock', '--reason', 'a person is reading it');
  startRecorded(here.sink, here.path);
  writeFileSync(join(locked, 'uncommitted'), 'a person\'s work\n');
  advanced(here);
  const before = unchanged(here, here.path);
  await refusedNaming(here.make(), here.path);
  assert.deepEqual(unchanged(here, here.path), before);
  assert.match(worktreeList(here.repository), /\nlocked a person is reading it\n/);
  assert.equal(readFileSync(join(locked, 'uncommitted'), 'utf8'), 'a person\'s work\n');
});

// proves R-WORK-20, R-WORK-21
test('given a judge directory holding, besides main and head, a symbolic link to a detached worktree of the repository outside it, L1 fails naming the path, and that worktree, its registration and its files are unchanged afterwards', async (t) => {
  const here = world(t);
  await here.make();
  const outside = detachedWorktreeAt(here.repository, join(here.directory, 'outside'), here.main());
  writeFileSync(join(outside, 'uncommitted'), 'outside work\n');
  symlinkSync(outside, join(here.path, 'extra'));
  advanced(here);
  const before = { ...unchanged(here, here.path), outside: contents(outside) };
  await refusedNaming(here.make(), here.path);
  assert.deepEqual({ ...unchanged(here, here.path), outside: contents(outside) }, before);
});

test('given a judge directory already made and a head commit the repository does not hold after fetching, L1 fails naming the path and the commit, and the earlier judge directory is unchanged', async (t) => {
  const here = world(t);
  const earlier = await here.make();
  writeFileSync(join(earlier.head, 'left-behind'), 'an earlier judge\'s build\n');
  const missing = gitIn(here.source, 'commit-tree', '-m', 'never pushed', `${here.head}^{tree}`).trim();
  const before = { worktrees: worktreeList(here.repository), files: contents(here.path) };
  await refusedNaming(here.make({ head: missing }), here.path, WORKSPACE_NOT_MADE, missing);
  assert.deepEqual({ worktrees: worktreeList(here.repository), files: contents(here.path) }, before);
});

// proves R-WORK-20
test('given a judge directory at a path whose real path cannot be resolved, its parent of mode 0000, L1 fails naming the path and changes nothing', async (t) => {
  const here = world(t);
  await here.make();
  const parent = dirname(here.path);
  chmodSync(parent, 0o000);
  t.after(() => chmodSync(parent, 0o755));
  const state = () => ({ mode: statSync(parent).mode, ...held(here) });
  advanced(here);
  const before = state();
  await refusedNaming(here.make(), here.path, WORKSPACE_NOT_MADE);
  assert.deepEqual(state(), before);
  chmodSync(parent, 0o755);
  assert.equal(headOf(join(here.path, 'head')), here.head);
  assert.equal(headOf(join(here.path, 'main')), gitIn(here.repository, 'rev-parse', 'refs/remotes/origin/main').trim());
});

/** L1's events under `card` named `event` in the stream. */
const l1 = (events, card, event) => events.filter((each) => each.layer === 'L1' && each.card === card && each.event === event);

test('L1 records a workspace.removed event under the card, carrying the judge\'s role and the path, for the judge directory it replaces', async (t) => {
  const here = world(t);
  await here.make();
  await here.make();
  const recorded = l1(here.events(), 42, 'workspace.removed');
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].role, 'reviewer');
  assert.equal(recorded[0].path, here.path);
});

test('L1 records a workspace.failed event under the card, carrying the judge\'s role, the path and why, for a judge directory it refused and for one it could not make', async (t) => {
  const here = world(t);
  mkdirSync(dirname(here.path), { recursive: true });
  writeFileSync(here.path, 'not Rigger\'s\n');
  const refused = await refusedNaming(here.make(), here.path);
  const missing = gitIn(here.source, 'commit-tree', '-m', 'never pushed', `${here.head}^{tree}`).trim();
  const unmade = await refusedNaming(here.make({ role: 'engineer', head: missing }), join(dirname(here.path), 'engineer'), WORKSPACE_NOT_MADE);
  const recorded = l1(here.events(), 42, 'workspace.failed');
  assert.deepEqual(recorded.map(({ role, path }) => ({ role, path })), [{ role: 'reviewer', path: here.path }, { role: 'engineer', path: join(dirname(here.path), 'engineer') }]);
  assert.match(recorded[0].reason, /is not a directory/);
  assert.ok(refused.message.includes(recorded[0].reason), recorded[0].reason);
  assert.ok(recorded[1].reason.includes(missing), recorded[1].reason);
  assert.ok(unmade.message.includes(recorded[1].reason), recorded[1].reason);
});

/** `sink`, but refusing every append of the event named `refused`, with an error naming it. */
const refusing = (sink, refused) => ({
  emitter: (context) => {
    const inner = sink.emitter(context);
    return {
      emit: (event, fields) => {
        if (event === refused) throw new Error(`the sink refuses ${event}`);
        inner.emit(event, fields);
      },
    };
  },
});

test('a refused workspace.made, workspace.removed or workspace.failed while L1 makes a judge\'s directory rejects as a refused event naming it, not as a directory L1 could not make', async (t) => {
  for (const event of ['workspace.made', 'workspace.removed', 'workspace.failed']) {
    const here = world(t);
    if (event === 'workspace.removed') await here.make();
    if (event === 'workspace.failed') {
      mkdirSync(dirname(here.path), { recursive: true });
      writeFileSync(here.path, 'not Rigger\'s\n');
    }
    let failure;
    await here.make({ sink: refusing(here.sink, event) }).then(() => assert.fail(`${event}: L1 settled`), (thrown) => { failure = thrown; });
    assert.equal(failure.code, EVENT_REFUSED, `${event}: ${failure.stack}`);
    assert.notEqual(failure.code, WORKSPACE_NOT_MADE);
    assert.ok(failure.message.includes(event), `${event}: ${failure.message}`);
    assert.deepEqual(failure.unrecorded.map((each) => each.event), [event]);
  }
});

/**
 * Card 42's workspace and reviewer's judge directory in `here`, made by L1's makes, and the
 * scratch directory `roleDispatch` hands a stand-in adapter for the maker, `engineer`, dispatched
 * in that workspace with its make's scratch base, and for the judge, `reviewer`, dispatched in
 * `main` with its make's. Every path is a real path.
 */
async function rolesOfCard42(here) {
  const workspace = await makeWorkspace({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  const judge = await here.make();
  const handed = [];
  const adapter = { name: 'stand-in', invocation: async ({ scratch: given }) => { handed.push(given); return { command: '/usr/bin/true', args: [], input: Buffer.alloc(0), unset: [], env: {} }; } };
  const answer = (role) => ({ role, agent: '.claude/agents/engineer.md', provider: 'stand-in', tier: 'standard', timeout: 60_000, instruction: '', evidence: '' });
  await roleDispatch({ answer: answer('engineer'), cwd: workspace.path, directory: workspace.path, scratch: workspace.scratch, repository: workspace.repository, reach: [], env: {}, sink: here.sink, id: 'd-maker', card: 42, adapters: { 'stand-in': adapter } });
  await roleDispatch({ answer: answer('reviewer'), cwd: judge.main, directory: judge.path, scratch: judge.scratch, repository: judge.repository, reach: [judge.head], env: {}, sink: here.sink, id: 'd-judge', card: 42, adapters: { 'stand-in': adapter } });
  const real = (path) => realpathSync.native(path);
  return { workspace: real(workspace.path), judge: real(judge.path), main: real(judge.main), head: real(judge.head), judges: real(join(here.root, 'judges')), maker: real(handed[0]), reviewer: real(handed[1]) };
}

/** Whether the real path `inner` is `outer` or lies inside it. */
const inside = (inner, outer) => {
  const from = relative(outer, inner);
  return from === '' || (!from.startsWith('..') && !isAbsolute(from));
};

// proves R-WORK-12
test('given two roles of card 42, engineer and reviewer, their scratch directories are siblings, and neither lies inside the other, inside card 42\'s workspace, or inside any judge\'s directory', async (t) => {
  const here = world(t);
  const { workspace, judges, maker, reviewer } = await rolesOfCard42(here);
  assert.equal(dirname(maker), dirname(reviewer));
  assert.notEqual(maker, reviewer);
  for (const [inner, outer] of [[maker, reviewer], [reviewer, maker], [maker, workspace], [reviewer, workspace], [maker, judges], [reviewer, judges]]) {
    assert.equal(inside(inner, outer), false, `${inner} lies inside ${outer}`);
  }
});

test('given a maker\'s dispatch and a judge\'s dispatch of one card, neither scratch directory lies inside the card\'s workspace or inside the judge\'s main or head', async (t) => {
  const here = world(t);
  const { workspace, main, head, maker, reviewer } = await rolesOfCard42(here);
  for (const scratchDirectory of [maker, reviewer]) {
    for (const tree of [workspace, main, head]) assert.equal(inside(scratchDirectory, tree), false, `${scratchDirectory} lies inside ${tree}`);
  }
  // Each is a worktree, so git there names its top level, and in neither scratch directory does git find one.
  for (const scratchDirectory of [maker, reviewer]) {
    const found = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: scratchDirectory, encoding: 'utf8', env: { ...gitEnvironment(process.env), GIT_CEILING_DIRECTORIES: dirname(here.root) } });
    assert.notEqual(found.status, 0, `${scratchDirectory} lies in the worktree ${found.stdout}`);
  }
});

/**
 * One pull of L3's loop over card 42 in Review, judged by `reviewer` alone, whose directory L1's
 * real make makes in `here`'s root, handed `over`: what the pull answered as `outcome`, the judge's
 * directory's own outcome as `made`, how many judge commands L1 started as `started`, and the fake
 * forge's issue comments as `comments`.
 */
async function judged(here, over = {}) {
  const built = ownerWrites(judgeWorld({
    cards: [cardIn(42, COLUMNS.review)], forge: { pullRequests: [pullFor(42)] }, kinds: { change: { ...KINDS.change, judges: ['reviewer'] } },
  }));
  let made;
  const judgeDirectory = async (card, role) => {
    [made] = await Promise.allSettled([here.make({ card, role, ...over })]);
    if (made.status === 'rejected') throw made.reason;
    return made.value;
  };
  const [outcome] = await Promise.allSettled([loop({ ...built.handed, judgeDirectory }).pull(1)]);
  return { outcome, made, built, started: recorded(built, 'L1', 'dispatch.start').length, comments: built.owner.held().issues[0].comments };
}

/** Asserts that the next make in `here` makes the judge's directory and dispatches the judge, and answers the pull. */
async function dispatched(here, over) {
  const pulled = await judged(here, over);
  assert.equal(pulled.made.status, 'fulfilled', pulled.made.reason?.stack);
  assert.equal(pulled.started, 1);
  return pulled;
}

/** Asserts that the next make in `here` is refused under `R-WORK-20`, naming `named`, that no judge command starts, and that nothing there changed. */
async function refusedMake(here, named, over) {
  const before = unchanged(here, here.path);
  const pulled = await judged(here, over);
  assert.equal(pulled.made.status, 'rejected', 'L1 made the judge\'s directory');
  assert.equal(pulled.made.reason.code, WORKSPACE_REFUSED, pulled.made.reason.stack);
  assert.ok(pulled.made.reason.message.includes(named), pulled.made.reason.message);
  assert.equal(pulled.started, 0);
  assert.deepEqual(unchanged(here, here.path), before);
  return pulled;
}

/** Replaces the worktree `tree` of the judge's directory in `here` with one a judge makes there, holding a sentinel. */
function replacedByJudge(here, tree) {
  const at = join(here.path, tree);
  const was = treeAsRead(at);
  replaceWithJudges(here.repository, at, here.main());
  assert.notDeepEqual(treeAsRead(at), was, 'the replacement has the identity of the tree L1 made');
}

// proves R-WORK-20, R-WORK-67
test('the next make of a judge\'s directory is refused, naming the tree or entry, starts no judge command and changes nothing there, for each record and entry that leaves L1 unable to show it made what is there', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const cells = [
    ['C1, main replaced', 'main', (here) => replacedByJudge(here, 'main')],
    ['C2, head replaced', 'head', (here) => replacedByJudge(here, 'head')],
    ['C3, main whose .git file cannot be read', 'main', () => ({ unread: 'main' })],
    ['C4, head whose .git file cannot be read', 'head', () => ({ unread: 'head' })],
    ['C5, a workspace.made holding no digest', 'head', (here) => ({ record: withoutDigests(here.events, ['main', 'head']) })],
    ['C5, a workspace.made recorded before any digest was', 'head', (here) => ({ record: () => here.events().filter(({ event }) => event !== 'workspace.making').map(({ identities, ...event }) => event) })],
    ['C5, no workspace.made and no workspace.making', 'head', (here) => ({ record: withoutMakes(here.events) })],
    ['R3, a workspace.made holding main\'s digest alone', 'head', (here) => ({ record: withoutDigests(here.events, ['head']) })],
    ['R3, a workspace.made holding head\'s digest alone', 'main', (here) => ({ record: withoutDigests(here.events, ['main']) })],
    ['C6, a record that cannot be read', 'head', (here) => ({ record: damagedRecord(here.directory) })],
    ['C7, made by another engine', 'head', (here) => ({ record: secondEngineRecord(here.directory) })],
    ['C8, no record handed to L1', 'head', () => ({ record: undefined })],
    ['C9, a detached worktree beside main and head', 'extra', (here) => { detachedWorktreeAt(here.repository, join(here.path, 'extra'), here.main()); }],
    ['C10, a plain file alone', 'notes', (here) => {
      for (const tree of ['main', 'head']) removeWorktreeAt(here.repository, join(here.path, tree), true);
      writeFileSync(join(here.path, 'notes'), 'the judge\'s\n');
    }],
  ];
  for (const [cell, named, arrange] of cells) {
    await t.test(cell, async (each) => {
      const here = world(each);
      await here.make();
      const { unread, ...over } = arrange(here) ?? {};
      const refuse = () => refusedMake(here, join(here.path, named), over);
      if (unread === undefined) await refuse();
      else await whileUnreadable(each, `/reviewer/${unread}/.git`, refuse);
    });
  }
});

/** The directory `aside` in `here`'s scratch directory, outside its root, made. */
function asideIn(here) {
  const aside = join(here.directory, 'aside');
  mkdirSync(aside);
  return aside;
}

/** Records the end of the reviewer's dispatch in `here`, naming its tree `named` as left, as a judge's end that ran normally does. */
function endedNaming(here, named) {
  const left = { path: join(here.path, named), card: 42, role: 'reviewer', reason: `${named} was changed by the judge, so L1 keeps it as it is` };
  here.sink.emitter({ layer: 'L1', card: 42, dispatch: 'd-judge' }).emit('dispatch.end', { judgeLeft: [left] });
}

// proves R-WORK-20, R-WORK-21, R-WORK-67
test('the next make of a judge\'s directory is refused, naming the tree the judge changed, starts no judge command and changes nothing there, where git lists a worktree whose path cannot be resolved, after an end that named what was left and after one that recorded nothing', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const [change, named, arrange] of [...UNRESOLVED, ...UNRESOLVED_LOCKED]) {
    for (const ended of ['recorded', 'killed']) {
      await t.test(`${change}, its end ${ended}`, async (each) => {
        const here = world(each);
        const made = await here.make();
        arrange({ repository: here.repository, main: made.main, head: made.head, aside: asideIn(here) });
        if (ended === 'recorded') endedNaming(here, named);
        await refusedMake(here, join(here.path, named));
      });
    }
  }
});

// proves R-WORK-20
test('the next make of a judge\'s directory whose trees are as L1 made them fails, starts no judge command and changes nothing there, where git lists a worktree elsewhere under a directory that cannot be searched', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  await here.make();
  const elsewhere = unsearchableElsewhere(here.repository, asideIn(here));
  const before = unchanged(here, here.path);

  const pulled = await judged(here);

  assert.equal(pulled.made.status, 'rejected', 'L1 made the judge\'s directory');
  assert.equal(pulled.made.reason.code, WORKSPACE_NOT_MADE, pulled.made.reason.stack);
  assert.ok(pulled.made.reason.message.includes(elsewhere), pulled.made.reason.message);
  assert.equal(pulled.started, 0);
  assert.deepEqual(unchanged(here, here.path), before);
});

/** The loop's pull of card 42, in `here`, for its maker's next attempt, over L1's real workspace make and the workspace an earlier attempt made. */
async function makersNextAttempt(here) {
  const workspace = (card, head) => makeWorkspace({ root: here.root, topic: 'rigger-{number}', card, head, repository: here.repository, sink: here.sink });
  gitIn(here.source, 'push', '-q', here.origin, '--delete', 'rigger-42');
  await workspace(42);
  const built = ownerWrites(judgeWorld({ cards: [cardIn(42, COLUMNS.ready)], workspace }));
  await Promise.allSettled([loop({ ...built.handed, judgeDirectory: async () => { throw new Error('no judge is due here'); } }).pull(1)]);
  assert.ok(built.agent.runs().some(({ role }) => role === 'engineer'), JSON.stringify(built.events?.() ?? recorded(built, 'L1', 'workspace.failed')));
}

// proves R-WORK-45
test('given a worktree an earlier dispatch of the card, or of another card, left in its scratch directory where L1 cannot read it, the next judge, the maker\'s next attempt and an escalation role each start, and git still lists that worktree at its commit', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const routes = {
    'the next judge': (here) => dispatched(here),
    'the next judge, whose earlier directory stands': async (here) => { await here.make(); await dispatched(here); },
    'the maker\'s next attempt': makersNextAttempt,
    'an escalation role': async (here) => {
      const { scratch: base } = await makeEscalationDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'architect', head: here.head, repository: here.repository, sink: here.sink });
      await makeScratch({ base, role: 'architect', card: 42, dispatch: 'd-9f8e7d6c-4e5f-4a6b-8c7d-9e0f1a2b3c4d', repository: here.repository, sink: here.sink });
    },
  };
  for (const [route, starts] of Object.entries(routes)) for (const card of [42, 43]) for (const itself of [false, true]) {
    await t.test(`${route}, beside a leftover of card ${card} ${itself ? 'that is' : 'in'} a directory nobody can search`, async (each) => {
      const here = world(each);
      const leftover = await unreadableLeftover(here, card, itself);
      assert.deepEqual(leftover.left, [leftover.path]);
      const before = leftover.held();
      assert.ok(before.registered, 'git lists the worktree before the next dispatch');
      await starts(here);
      assert.deepEqual(leftover.held(), before);
    });
  }
});

test('given a worktree outside every scratch directory that L1 cannot read, and a maker\'s workspace somebody deleted, the maker\'s next attempt makes it again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const make = () => makeWorkspace({ root: here.root, topic: 'rigger-{number}', card: 44, repository: here.repository, sink: here.sink });
  const { path } = await make();
  unsearchableElsewhere(here.repository, asideIn(here));
  rmSync(path, { recursive: true });
  assert.equal((await make()).path, path);
  assert.ok(existsSync(join(path, '.git')));
});

// proves R-WORK-20
test('a make beside a path git lists that leads nowhere, a link to itself, makes what it is asked for: a second judge\'s directory and a scratch directory beside a judge\'s head linked to itself, and a judge\'s directory whose trees are as L1 made them beside a worktree elsewhere linked to itself', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  /** Makes the reviewer's directory in `here`, then makes its head a link to itself, its dispatch's end recorded, as cell U1 has it. */
  const besideLinkedHead = async (here) => {
    const made = await here.make();
    HEAD_LINKED[2]({ head: made.head });
    endedNaming(here, 'head');
    return made;
  };
  const cells = [
    ['a second judge\'s directory beside a head linked to itself', async (here) => {
      await besideLinkedHead(here);
      await dispatched(here, { role: 'architect' });
    }],
    ['a scratch directory beside a head linked to itself', async (here) => {
      const made = await besideLinkedHead(here);
      const scratchDirectory = await makeScratch({ base: made.scratch, role: 'reviewer', dispatch: 'd-0b51de00', card: 42, repository: here.repository, sink: here.sink });
      assert.equal(lstatSync(scratchDirectory).isDirectory(), true);
    }],
    ['trees as L1 made them beside a worktree elsewhere linked to itself', async (here) => {
      await here.make();
      linkedElsewhere(here.repository, asideIn(here));
      await dispatched(here);
    }],
  ];
  for (const [cell, act] of cells) await t.test(cell, (each) => act(world(each)));
});

// proves R-ESCALATE-12
test('a judge\'s directory the record shows no make of escalates the card as ambiguous, naming the refusal', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const record of [(here) => withoutDigests(here.events, ['main', 'head']), () => () => []]) {
    const here = world(t);
    await here.make();
    const pulled = await refusedMake(here, join(here.path, 'head'), { record: record(here) });
    assert.equal(pulled.outcome.status, 'fulfilled', pulled.outcome.reason?.stack);
    assert.equal(pulled.comments.length, 1);
    assert.match(pulled.comments[0].body, /\(ambiguous\)/);
    assert.ok(pulled.comments[0].body.includes(textFromHome(pulled.made.reason.message, homedir())), pulled.comments[0].body);
  }
});

// proves R-WORK-20
test('a judge\'s directory made twice, its trees unchanged since, is made again and its judge dispatched, whatever an earlier dispatch\'s end says was left there', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  await here.make();
  const made = await here.make();
  assert.equal(l1(here.events(), 42, 'workspace.made').length, 2);
  const head = lstatSync(made.head, { bigint: true });
  // What an end recorded as left in the judge's directory names leftovers alone, and refuses nothing.
  here.sink.emitter({ layer: 'L1', card: 42, dispatch: 'd-earlier' }).emit('dispatch.end', { judgeLeft: [{ path: made.head, card: 42, role: 'reviewer', reason: 'head was changed by the judge', identity: `${head.dev}:${head.ino}`, real: realpathSync.native(made.head) }] });
  await dispatched(here);
});

// proves R-WORK-20
test('an absent or empty judge\'s directory is made and its judge dispatched whatever the record holds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const records = [
    ['a workspace.made', (here) => here.events],
    ['a workspace.making', (here) => recordOf(here.directory, (sink) => startRecorded(sink, here.path))],
    ['a workspace.made holding no digest', (here) => withoutDigests(here.events, ['main', 'head'])],
    ['nothing of it', () => () => []],
    ['a record that cannot be read', (here) => damagedRecord(here.directory)],
    ['another engine\'s', (here) => secondEngineRecord(here.directory)],
  ];
  for (const [name, record] of records) for (const shape of ['absent', 'empty']) {
    await t.test(`${shape}, ${name}`, async (each) => {
      const here = world(each);
      await here.make();
      for (const tree of ['main', 'head']) removeWorktreeAt(here.repository, join(here.path, tree), true);
      if (shape === 'absent') rmdirSync(here.path);
      await dispatched(here, { record: record(here) });
    });
  }
});

/** Everything in `value` that is a string, at any depth. */
const strings = (value) => (typeof value === 'string' ? [value] : typeof value === 'object' && value !== null ? Object.values(value).flatMap(strings) : []);

// proves R-WORK-20, R-WORK-67
test('a judge\'s workspace.making and workspace.made each hold the directory\'s real path as path, the workspace.made a digest of each tree, and neither any .git contents or other absolute path, and from them a make through another spelling of the root replaces the trees L1 made and refuses a head the judge replaced', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  mkdirSync(here.root);
  const alias = join(here.directory, 'alias');
  symlinkSync(here.root, alias);
  const made = await here.make({ root: alias });
  const real = realpathSync.native(here.path);
  assert.notEqual(made.path, real);
  const [making] = l1(here.events(), 42, 'workspace.making');
  const [recordedMake] = l1(here.events(), 42, 'workspace.made');
  assert.deepEqual({ role: making?.role, path: making?.path }, { role: 'reviewer', path: real });
  assert.equal(recordedMake.path, real);
  const { main, head, ...others } = recordedMake.identities;
  assert.deepEqual(others, {});
  for (const digest of [main, head]) assert.ok(typeof digest === 'string' && digest !== '', JSON.stringify(digest));
  assert.notEqual(main, head, 'the two trees were given one digest');
  const contentsOf = ['main', 'head'].map((tree) => readFileSync(join(made.path, tree, '.git'), 'utf8').trim());
  for (const event of [making, recordedMake]) {
    assert.deepEqual(strings(event).filter((each) => isAbsolute(each)), [real]);
    for (const held of contentsOf) assert.equal(JSON.stringify(event).includes(held), false);
  }

  await dispatched(here);
  replacedByJudge(here, 'head');
  await refusedMake(here, made.head, { root: alias });
});

// proves R-WORK-20, R-WORK-67
test('a judge\'s workspace.made holds no digest for a tree whose identity L1 cannot read just after making it, and the next make is refused, naming that tree', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  await whileUnreadable(t, '/reviewer/head/.git', () => here.make());
  const [event] = l1(here.events(), 42, 'workspace.made');
  assert.deepEqual(Object.keys(event.identities), ['main']);

  await refusedMake(here, join(here.path, 'head'));
});

/** A `git` first on the path, while `act` runs, that fails `worktree add` at any path ending in `tree`, having changed nothing. */
async function failingToAdd(t, tree, act) {
  const stand = scratch(t);
  gitFailingDetachedAdd(stand, tree);
  return withFirstOnPath(stand, act);
}

// proves R-WORK-20
test('the make after one that did not finish makes the judge\'s directory and dispatches the judge, at each point a make or a clear can end', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const ends = [
    ['H3, the sink refuses the start', [], (each, here) => refusedNaming(here.make({ sink: refusing(here.sink, 'workspace.making') }), here.path, EVENT_REFUSED)],
    ['H4, main is not added', [], (each, here) => failingToAdd(each, 'main', () => refusedNaming(here.make(), here.path, WORKSPACE_NOT_MADE))],
    ['H4, an empty directory is left', [], async (each, here) => {
      await failingToAdd(each, 'main', () => refusedNaming(here.make(), here.path, WORKSPACE_NOT_MADE));
      mkdirSync(here.path, { recursive: true });
    }],
    ['H5, head is not added', ['main'], (each, here) => failingToAdd(each, 'head', () => refusedNaming(here.make(), here.path, WORKSPACE_NOT_MADE))],
    ['H6, the sink refuses workspace.made', ['head', 'main'], (each, here) => refusedNaming(here.make({ sink: refusing(here.sink, 'workspace.made') }), '', EVENT_REFUSED)],
  ];
  const cells = [
    ...ends.flatMap(([name, left, end]) => [[`${name}, on a first make`, left, false, end], [`${name}, over an earlier recorded directory`, left, true, end]]),
    ...[['main', 'head'], ['head', 'main']].map(([gone, stays]) => [`H2, ${gone} gone and ${stays} as L1 made it`, [stays], true, (each, here) => removeWorktreeAt(here.repository, join(here.path, gone), true)]),
  ];
  for (const [name, left, earlier, end] of cells) {
    await t.test(name, async (each) => {
      const here = world(each);
      if (earlier) await here.make();
      await end(each, here);
      assert.deepEqual(existsSync(here.path) ? readdirSync(here.path).sort() : [], left);
      await dispatched(here);
    });
  }
});

// proves R-RECORD-9
test('a refused workspace.making rejects the make as a refused event naming it, and L1 adds neither main nor head', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const before = worktreeList(here.repository);
  const failure = await refusedNaming(here.make({ sink: refusing(here.sink, 'workspace.making') }), here.path, EVENT_REFUSED, 'workspace.making');
  assert.deepEqual(failure.unrecorded.map(({ event }) => event), ['workspace.making']);
  assert.equal(existsSync(here.path), false);
  assert.equal(worktreeList(here.repository), before);
});

// proves R-RECORD-9
test('given a sink that refuses a judge\'s workspace.made, the make rejects as a refused event and no judge command starts in that directory', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const pulled = await judged(here, { sink: refusing(here.sink, 'workspace.made') });
  assert.equal(pulled.made.reason?.code, EVENT_REFUSED);
  assert.equal(pulled.started, 0);
});

// proves R-WORK-20, R-WORK-67
test('something at a judge\'s directory\'s path once L1 has cleared it and before it records the start fails the make, records no start and is left byte-identical, and the next make is refused unless L1 may replace it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const worktree = (here, name) => {
    detachedWorktreeAt(here.repository, join(here.path, name), here.main());
    writeFileSync(join(here.path, name, 'sentinel'), 'another process\'s\n');
  };
  const things = {
    file: { put: (here) => writeFileSync(here.path, 'another process\'s\n'), named: '', entry: true },
    extra: { put: (here) => worktree(here, 'extra'), named: 'extra', entry: true },
    'head beside a plain file': { put: (here) => { worktree(here, 'head'); writeFileSync(join(here.path, 'notes'), 'another process\'s\n'); }, named: 'notes', entry: true },
    main: { put: (here) => worktree(here, 'main'), named: 'main' },
    head: { put: (here) => worktree(here, 'head'), named: 'head' },
  };
  for (const [name, { put, named, entry = false }] of Object.entries(things)) for (const latest of ['workspace.made', 'workspace.making', 'neither']) {
    await t.test(`${name}, latest ${latest}`, async (each) => {
      const here = world(each);
      await here.make();
      if (latest === 'workspace.making') startRecorded(here.sink, here.path);
      const record = latest === 'neither' ? withoutMakes(here.events) : here.events;
      const starts = () => l1(here.events(), 42, 'workspace.making').length;
      const before = starts();
      // L1 records the removal of the old directory once it has cleared it, so what the sink does
      // as it takes that event happens after the clear and before the start.
      const under = name === 'file' ? dirname(here.path) : here.path;
      let left;
      const sink = { emitter: (context) => {
        const emitter = here.sink.emitter(context);
        return { emit: (event, fields) => {
          emitter.emit(event, fields);
          if (event === 'workspace.removed') { put(here); left = contents(under); }
        } };
      } };

      await refusedNaming(here.make({ sink }), here.path, WORKSPACE_NOT_MADE);

      assert.ok(left !== undefined && Object.keys(left).length > 0, 'nothing was put there');
      assert.equal(starts(), before);
      assert.deepEqual(contents(under), left);
      if (entry || latest !== 'workspace.making') {
        await refusedNaming(here.make({ record }), join(here.path, named));
        assert.deepEqual(contents(under), left);
      }
    });
  }
});

/**
 * The requests L1's make and check of a judge's directory put to L0's worktree adapter, and what a test
 * may put to it as the judge, in an order that meets each answer and refusal `inProcessGit` models. Each
 * is a name and what it asks of `git`, with `at` a path in the judge's directory.
 */
const REQUESTS = [
  ['the top level', ({ git }) => git.topLevel()],
  ['the main line', ({ git }) => git.fetchMainLine()],
  ['a commit it holds', ({ git, head }) => git.holdsAfterFetch(head)],
  ['a branch\'s name', ({ git }) => git.holdsAfterFetch('main')],
  ['an abbreviation', ({ git, head }) => git.holdsAfterFetch(head.slice(0, 12))],
  ['an object name in capitals', ({ git }) => git.holdsAfterFetch('A'.repeat(40))],
  ['a commit origin does not hold', async ({ git }) => {
    const { held, why } = await git.holdsAfterFetch('a'.repeat(40));
    // Versions of git word the start of this line differently.
    return { held, why: why.slice(why.indexOf('not our ref')) };
  }],
  ['the list with no linked worktree', ({ git }) => git.listing()],
  ['whether an absent path is one', ({ git, at }) => git.isWorktree(at('main'))],
  ['an add at a commit it does not hold', ({ git, at }) => git.makeDetached(at('main'), 'a'.repeat(40))],
  ['an add of main', ({ git, at, main }) => git.makeDetached(at('main'), main)],
  ['an add of head', ({ git, at, head }) => git.makeDetached(at('head'), head)],
  ['the two .git files', ({ at }) => ['main', 'head'].map((tree) => readFileSync(join(at(tree), '.git'), 'utf8'))],
  ['the list with both', ({ git }) => git.listing()],
  ['whether each is one', async ({ git, at }) => [await git.isWorktree(at('main')), await git.isWorktree(at('head'))]],
  ['whether the directory above and the repository are', async ({ git, at, repository }) => [await git.isWorktree(at('')), await git.isWorktree(repository)]],
  ['an add over a worktree', ({ git, at, head }) => git.makeDetached(at('head'), head)],
  ['an add over a directory holding a file, at a commit it holds', ({ git, aside, head }) => { mkdirSync(aside('full')); writeFileSync(join(aside('full'), 'file'), 'x'); return git.makeDetached(aside('full'), head); }],
  ['the same at a commit it does not hold', ({ git, aside }) => git.makeDetached(aside('full'), 'a'.repeat(40))],
  ['an add over a file', ({ git, aside, head }) => git.makeDetached(join(aside('full'), 'file'), head)],
  ['an add over an empty directory', ({ git, aside, head }) => { mkdirSync(aside('empty')); return git.makeDetached(aside('empty'), head); }],
  ['an add over a link to an empty directory', ({ git, aside, head }) => { mkdirSync(aside('bare')); symlinkSync(aside('bare'), aside('link')); return git.makeDetached(aside('link'), head); }],
  ['a second worktree of one name', async ({ git, aside, head }) => { await git.makeDetached(join(aside('other'), 'head'), head); return readFileSync(join(aside('other'), 'head', '.git'), 'utf8'); }],
  ['the list with those', ({ git }) => git.listing()],
  ['whether a worktree moved away is one', ({ git, at, aside }) => { renameSync(at('head'), aside('made')); return git.isWorktree(aside('made')); }],
  ['the list with its directory gone', ({ git }) => git.listing()],
  ['whether a plain directory in its place is one', ({ git, at }) => { mkdirSync(at('head')); return git.isWorktree(at('head')); }],
  ['whether one whose .git names no registration is', ({ git, at }) => { writeFileSync(join(at('head'), '.git'), 'gitdir: /elsewhere\n'); return git.isWorktree(at('head')); }],
  ['whether a link to nothing is', ({ git, at }) => { rmSync(at('head'), { recursive: true }); symlinkSync(at('missing'), at('head')); return git.isWorktree(at('head')); }],
  ['an add over that link', ({ git, at, head }) => git.makeDetached(at('head'), head)],
  ['whether a link to itself is', ({ git, at }) => { rmSync(at('head')); symlinkSync(at('head'), at('head')); return git.isWorktree(at('head')); }],
  ['an add over a link to itself', ({ git, at, head }) => git.makeDetached(at('head'), head)],
  ['the list with that link, and once pruned', async ({ git }) => [await git.listing(), await git.prune(), await git.listing()]],
  ['an add where a registration\'s directory is gone', async ({ git, at, head }) => { rmSync(at('head')); await git.makeDetached(at('head'), head); rmSync(at('head'), { recursive: true }); return git.makeDetached(at('head'), head); }],
  ['the list after it', ({ git }) => git.listing()],
  ['a remove of a worktree holding a file', ({ git, at }) => { writeFileSync(join(at('head'), 'file'), 'x'); return git.remove(at('head')); }],
  ['what is left of it', ({ at }) => existsSync(at('head'))],
  ['a remove of a path git does not list', ({ git, at }) => git.remove(at('head'))],
  ['a remove of one whose directory is gone', async ({ git, at, head }) => { await git.makeDetached(at('head'), head); rmSync(at('head'), { recursive: true }); await git.remove(at('head')); return git.listing(); }],
  ['a remove of the repository', ({ git, repository }) => git.remove(repository)],
  ['an add through a link to the root', ({ git, at, root, head, aside }) => { symlinkSync(root, aside('alias')); return git.makeDetached(join(aside('alias'), relative(root, at('head'))), head); }],
  ['whether it is one, through the link', ({ git, at, root, aside }) => git.isWorktree(join(aside('alias'), relative(root, at('head'))))],
  ['an add at a path holding a newline', ({ git, aside, head }) => git.makeDetached(join(aside('two\n\tlines'), 'head'), head)],
  ['whether that is one', ({ git, aside }) => git.isWorktree(join(aside('two\n\tlines'), 'head'))],
  ['the list at the end', ({ git }) => git.listing()],
];

test('the in-process git answers each request of L1\'s judge make and check as L0\'s adapter does on real git', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const [main, head] = [here.main(), here.head];
  /** What each of `REQUESTS` is answered through `git`, or is refused with, each field the refusal carries included, with its own temporary directory read as one name. */
  const answers = async (git, directory, repository) => {
    const base = realpathSync.native(directory);
    const root = join(base, 'trees');
    const given = { git, main, head, root, repository, at: (name) => join(root, 'judges', 'rigger-42', 'reviewer', name), aside: (name) => join(base, name) };
    const answered = {};
    for (const [name, ask] of REQUESTS) {
      const outcome = await Promise.resolve().then(() => ask(given)).then((answer) => ({ answer }), (error) => ({ message: error.message, ...error }));
      answered[name] = JSON.parse(JSON.stringify(outcome).replaceAll(JSON.stringify(base).slice(1, -1), '<base>'));
    }
    return answered;
  };
  const beside = scratch(t);
  mkdirSync(join(beside, 'repository'));
  const { git } = inProcessGit(join(beside, 'repository'), { main, head });
  const l0 = workspaces({ repository: here.repository, emitter: here.sink.emitter({ layer: 'L0', card: 42 }) });

  const modelled = await answers(git, beside, join(beside, 'repository'));
  const real = await answers(l0, here.directory, here.repository);

  assert.deepEqual(modelled, real);
  assert.deepEqual(Object.keys(real), REQUESTS.map(([name]) => name));
});
