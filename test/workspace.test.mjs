// ABOUTME: Tests L1's workspace making: the path and branch it derives from a card, the fresh
// workspace each attempt that starts a card's work from the beginning gets, the directories it
// leaves alone, the events it records, and the handle a verb builds over a root and topic.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { WORKSPACE_NOT_MADE, makeWorkspace, topicFor, workspaceHandle } from '../src/execution/workspace.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { validate } from '../src/config/validate.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../src/substrate/process.mjs';
import rigger from '../rigger.config.mjs';
import { cloneInto, workspaceHistory, gitIn, repositoryAt, worktreeAt, worktreeList } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { gitCalls, gitRecording, scratch, withFirstOnPath } from './process-fixtures.mjs';
import { chmodSync, linkSync, rmSync, statSync } from 'node:fs';
import { cardOfBranch } from '../src/execution/workspace.mjs';
import { previousCheckout } from './git-repository.mjs';
import { removeWorktreeAt } from './git-repository.mjs';
import { fixture, GIT } from './process-fixtures.mjs';
import { ADDING } from '../src/substrate/worktrees.mjs';
import { lstatSync } from 'node:fs';
import { childrenIn, gitLeavingChild, gitRacing } from './process-fixtures.mjs';
import { createHash } from 'node:crypto';
import { holding, OUTLIVED } from './process-fixtures.mjs';
import * as workspaceRemoval from '../src/execution/workspace.mjs';
import { lockWorktreeAt } from './git-repository.mjs';
import { world as schedulingWorld, COLUMNS, cardIn, columnsOf } from './loop-world.mjs';
import { renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { detachedWorktreeAt } from './git-repository.mjs';
import { unlockWorktreeAt } from './git-repository.mjs';
import { gitUnansweredWorktreeCheck } from './process-fixtures.mjs';
import { gitFailingDetachedAdd } from './process-fixtures.mjs';
import { HEAD_BESIDE_LINK, HEAD_LINKED, UNRESOLVED, UNRESOLVED_LOCKED, linkedElsewhere, linkedInPlace, replaceWithJudges, unsearchableElsewhere } from './unresolved-trees.mjs';
import { damagedRecord, namesPath, recordOf, secondEngineRecord, startRecorded, treeAsRead, whileUnreadable, withoutDigests, withoutMakes } from './judge-record.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { admission } from '../src/scheduling/admission.mjs';
import { afterProcessTable, alive, ended, heldWorktreeAdd, hidingOtherAdds, spacedGit, unnamingProcessTable, unreadableProcessTable, untimedGit } from './process-fixtures.mjs';

const fromHistory = workspaceHistory(temporaryDirectory('workspace-history-'));

/**
 * A repository whose `origin` is a local bare repository, a root for workspaces and a sink, in a
 * scratch directory torn down with every process naming it. `push` commits in the repository
 * `origin` was cloned from and pushes that commit to `origin`'s `main`, handing back its id.
 */
function world(t) {
  const directory = scratch(t);
  hidingOtherAdds(directory);
  const { source, origin, repository } = fromHistory(directory);
  const root = join(directory, 'worktrees');
  const state = join(directory, '.rigger');
  const sink = openSink({ directory: state, run: 'r-test', now: () => 0 });
  const events = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  const push = (message) => {
    gitIn(source, 'commit', '-q', '--allow-empty', '-m', message);
    gitIn(source, 'push', '-q', origin, 'HEAD:refs/heads/main');
    return gitIn(source, 'rev-parse', 'HEAD').trim();
  };
  const make = (card, over = {}) => makeWorkspace({ root, topic: 'rigger-{number}', card, repository, sink, ...over });
  return { directory, source, origin, repository, root, state, sink, events, push, make };
}

/** `world`, whose git calls arm no real timer, for a test added since this file's conversion was ruled (`D30` rule 2). */
function untimedWorld(t) {
  untimedGit(t);
  return world(t);
}

/** A pull over a merged Review card, handed the real removal over this test's repository and root. */
function mergedRemoval(here, options = {}) {
  return schedulingWorld({
    scratch: here.directory,
    cards: [cardIn(42, COLUMNS.review)],
    forge: { pullRequests: [{ number: 421, head: 'rigger-42', sha: '4'.repeat(40), merged: true }] },
    removeDirectories: (card) => workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card, repository: here.repository, sink: here.sink, record: here.events, ...options }),
  });
}

/** The commit a checkout's `HEAD` is at, and the branch it has checked out. */
const headOf = (path) => gitIn(path, 'rev-parse', 'HEAD').trim();
const branchOf = (path) => gitIn(path, 'symbolic-ref', '--short', 'HEAD').trim();

// proves R-WORK-3
test('given an absolute root R and the topic rigger-{number}, the workspace L1 makes for card 42 lies at the real path of R/rigger-42', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  assert.equal(realpathSync(made.path), realpathSync(join(here.root, 'rigger-42')));
  assert.equal(gitIn(made.path, 'rev-parse', '--show-toplevel').trim(), realpathSync(join(here.root, 'rigger-42')));
});

// proves R-WORK-3
test('given an absolute root R and the topic rigger-{number}, the workspace L1 makes for card 42 has the branch rigger-42 checked out', async (t) => {
  const made = await world(t).make(42);
  assert.equal(branchOf(made.path), 'rigger-42');
});

// proves R-WORK-3
test('given two attempts at card 42 made one after another, both workspaces lie at one real path and check out one branch', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  const firstReal = realpathSync(first.path);
  const firstBranch = branchOf(first.path);
  const second = await here.make(42);
  assert.equal(realpathSync(second.path), firstReal);
  assert.equal(branchOf(second.path), firstBranch);
});

// proves R-WORK-3
test('given card 42 and card 43 under one topic, their workspaces are two different children of the root\'s real path, checking out two different branches', async (t) => {
  const here = world(t);
  const one = await here.make(42);
  const other = await here.make(43);
  const root = realpathSync(here.root);
  assert.equal(dirname(realpathSync(one.path)), root);
  assert.equal(dirname(realpathSync(other.path)), root);
  assert.notEqual(realpathSync(one.path), realpathSync(other.path));
  assert.notEqual(branchOf(one.path), branchOf(other.path));
});

// proves R-WORK-10
test('given an earlier attempt\'s workspace for card 42 holding an uncommitted file, the workspace of an attempt that starts card 42\'s work from the beginning holds no file at that path', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  writeFileSync(join(first.path, 'left-behind'), 'an earlier attempt\'s work\n');
  const second = await here.make(42);
  assert.equal(existsSync(join(second.path, 'left-behind')), false);
});

// proves R-WORK-10
test('given an earlier attempt\'s workspace for card 42 whose branch holds a commit the main line does not, the workspace of an attempt that starts card 42\'s work from the beginning has its HEAD at the main line\'s commit', async (t) => {
  const here = world(t);
  const main = gitIn(here.origin, 'rev-parse', 'refs/heads/main').trim();
  const first = await here.make(42);
  gitIn(first.path, 'commit', '-q', '--allow-empty', '-m', 'an earlier attempt\'s commit');
  assert.notEqual(headOf(first.path), main);
  const second = await here.make(42);
  assert.equal(headOf(second.path), main);
});

// proves R-WORK-10
test('given a commit pushed to origin between two attempts at card 42, the second attempt\'s workspace has its HEAD at that commit', async (t) => {
  const here = world(t);
  await here.make(42);
  const pushed = here.push('between the attempts');
  const second = await here.make(42);
  assert.equal(headOf(second.path), pushed);
});

test('given a root that does not exist, the first workspace made under it exists afterwards', async (t) => {
  const here = world(t);
  const root = join(here.directory, 'not', 'yet', 'made');
  assert.equal(existsSync(root), false);
  const made = await here.make(42, { root });
  assert.equal(existsSync(made.path), true);
  assert.equal(realpathSync(made.path), realpathSync(join(root, 'rigger-42')));
});

/**
 * Every file under `directory`, each as its path relative to it and its bytes, and every link and
 * directory, leaving out any under a directory named in `leaving`.
 */
function contents(directory, leaving = []) {
  const found = {};
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    if (leaving.some((left) => path === join(directory, left) || path.startsWith(join(directory, left, '/')))) continue;
    if (entry.isFile()) found[relative(directory, path)] = readFileSync(path).toString('base64');
    else if (entry.isSymbolicLink()) found[relative(directory, path)] = `-> ${readlinkSync(path)}`;
    else if (entry.isDirectory()) found[`${relative(directory, path)}/`] = '';
  }
  return found;
}

/** Where branch `branch` points in `repository`, or nothing where it does not exist. */
function branchAt(repository, branch) {
  const printed = gitIn(repository, 'for-each-ref', '--format=%(objectname)', `refs/heads/${branch}`).trim();
  return printed === '' ? undefined : printed;
}

// proves R-FAIL-8, R-WORK-13, R-WORK-14
test('an answered workspace replace-rule refusal has its own code and names the condition', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'kept'), 'unchanged\n');
  const before = contents(path);
  const branch = branchAt(here.repository, 'rigger-42');

  await assert.rejects(here.make(42), (error) => error.code === 'WORKSPACE_REFUSED'
    && namesPath(error.message, path) && error.message.includes('R-WORK-13')
    && error.message.includes('R-WORK-14'));
  assert.deepEqual(contents(path), before);
  assert.equal(branchAt(here.repository, 'rigger-42'), branch);
});

// proves R-FAIL-8, R-WORK-13
test('an unanswered workspace replace-rule git check reports a workspace not made and leaves the earlier worktree untouched', async (t) => {
  const here = world(t);
  const earlier = await here.make(42);
  writeFileSync(join(earlier.path, 'kept'), 'earlier work\n');
  const before = { contents: contents(earlier.path), branch: branchAt(here.repository, 'rigger-42'), worktrees: worktreeList(here.repository) };
  const stand = scratch(t);
  gitUnansweredWorktreeCheck(stand, 'rigger-42', 1);

  const failure = await withFirstOnPath(stand, () => refusedNaming(here.make(42), earlier.path));

  assert.match(failure.message, /fixture: git worktree check gave no answer/);
  assert.deepEqual({ contents: contents(earlier.path), branch: branchAt(here.repository, 'rigger-42'), worktrees: worktreeList(here.repository) }, before);
});

/**
 * Asserts that `attempt` rejects as a workspace that could not be made, naming `path`, and hands
 * back its failure.
 */
async function refusedNaming(attempt, path, code = WORKSPACE_NOT_MADE) {
  let failure;
  await attempt.then(() => assert.fail('the attempt made a workspace'), (thrown) => { failure = thrown; });
  assert.equal(failure.code, code, failure.stack);
  assert.ok(namesPath(failure.message, path), `the failure does not name ${path}: ${failure.message}`);
  if (code === 'WORKSPACE_REFUSED') {
    assert.match(failure.message, /R-WORK-13/);
    assert.match(failure.message, /R-WORK-1[4-7]/);
  }
  return failure;
}

// proves R-WORK-13, R-WORK-14
test('given a plain directory holding a file at card 42\'s workspace path, under a root outside every repository, the attempt fails naming that path', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'kept'), 'not Rigger\'s\n');
  await refusedNaming(here.make(42), path, 'WORKSPACE_REFUSED');
});

// proves R-WORK-13, R-WORK-14
test('given a plain directory holding a file at card 42\'s workspace path, under a root outside every repository, the file is byte-identical after the attempt, and nothing is added to or removed from the directory', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'kept'), 'not Rigger\'s\n');
  const before = contents(path);
  await here.make(42).catch(() => {});
  assert.deepEqual(contents(path), before);
  assert.equal(readFileSync(join(path, 'kept'), 'utf8'), 'not Rigger\'s\n');
});

// proves R-WORK-13, R-WORK-14
test('given a plain directory holding a file at card 42\'s workspace path, under a root inside the repository\'s working tree, the attempt fails naming that path, and the file is byte-identical afterwards', async (t) => {
  const here = world(t);
  const root = join(here.repository, 'worktrees');
  const path = join(root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'kept'), 'not Rigger\'s\n');
  await refusedNaming(here.make(42, { root }), path, 'WORKSPACE_REFUSED');
  assert.equal(readFileSync(join(path, 'kept'), 'utf8'), 'not Rigger\'s\n');
});

// proves R-WORK-13, R-WORK-14
test('given a directory that is not a workspace of the repository at card 42\'s workspace path, the branch rigger-42 afterwards points where it did before, or does not exist where it did not', async (t) => {
  for (const existing of [false, true]) {
    const here = world(t);
    const before = existing ? gitIn(here.repository, 'rev-parse', 'HEAD').trim() : undefined;
    if (existing) gitIn(here.repository, 'branch', 'rigger-42', before);
    // A commit on origin's main line that -B would move the branch to.
    here.push('the main line moves on');
    const path = join(here.root, 'rigger-42');
    mkdirSync(path, { recursive: true });
    writeFileSync(join(path, 'kept'), 'not Rigger\'s\n');
    await refusedNaming(here.make(42), path, 'WORKSPACE_REFUSED');
    assert.equal(branchAt(here.repository, 'rigger-42'), before, existing ? 'the branch moved' : 'a branch was made');
  }
});

// proves R-WORK-13, R-WORK-14
test('given a worktree of a different repository at card 42\'s workspace path, the attempt fails naming the path, and git worktree list --porcelain in that repository is byte-identical afterwards', async (t) => {
  const here = world(t);
  const other = repositoryAt(join(here.directory, 'other'), { README: 'other\n' });
  const path = join(here.root, 'rigger-42');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(other, path, 'rigger-42');
  const before = worktreeList(other);
  await refusedNaming(here.make(42), path, 'WORKSPACE_REFUSED');
  assert.equal(worktreeList(other), before);
  assert.equal(existsSync(join(path, 'README')), true);
});

// proves R-WORK-13
test('given card 42\'s workspace path named through a symbolic link to a linked worktree of the repository on branch rigger-42, L1 recognises it as the card\'s workspace and replaces it', async (t) => {
  const here = world(t);
  const elsewhere = worktreeAt(here.repository, join(here.directory, 'elsewhere'), 'rigger-42');
  writeFileSync(join(elsewhere, 'left-behind'), 'an earlier attempt\'s work\n');
  const path = join(here.root, 'rigger-42');
  mkdirSync(here.root, { recursive: true });
  symlinkSync(elsewhere, path);
  const made = await here.make(42);
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(existsSync(join(made.path, 'left-behind')), false);
  assert.equal(headOf(made.path), gitIn(here.origin, 'rev-parse', 'refs/heads/main').trim());
});

/**
 * The owner's example on #431: a repository whose main working tree is `W/app-7`, with `W` a
 * directory under `TMPDIR`, which the topic `app-{number}` derives for card 7 under the root `W`.
 * An ignored file and an untracked one make `git status --porcelain --ignored` print something to
 * compare. `make` makes card 7's workspace under `root`, `W` unless the caller names another.
 */
function mainTreeWorld(t) {
  const within = scratch(t);
  const w = join(within, 'W');
  const repository = repositoryAt(join(w, 'app-7'), { README: 'app\n', '.gitignore': 'ignored\n' });
  writeFileSync(join(repository, 'ignored'), 'ignored\n');
  writeFileSync(join(repository, 'untracked'), 'untracked\n');
  const sink = openSink({ directory: join(within, '.rigger'), run: 'r-test', now: () => 0 });
  const make = (root = w) => makeWorkspace({ root, topic: 'app-{number}', card: 7, repository, sink });
  const state = () => ({
    status: gitIn(repository, 'status', '--porcelain', '--ignored'),
    worktrees: worktreeList(repository),
    // The repository's own directory is left out: `git status` may rewrite its index as it
    // refreshes, which the comparison would read as the attempt's doing.
    files: contents(repository, ['.git']),
  });
  return { within, w, repository, make, state };
}

// proves R-WORK-13, R-WORK-14, R-WORK-16
test('given a repository whose main working tree is W/app-7, with root W and topic app-{number}, an attempt at card 7 fails naming that path', async (t) => {
  const here = mainTreeWorld(t);
  await refusedNaming(here.make(), join(here.w, 'app-7'), 'WORKSPACE_REFUSED');
});

// proves R-WORK-13, R-WORK-14, R-WORK-16
test('given a repository whose main working tree is W/app-7, with root W and topic app-{number}, after the attempt at card 7 fails, every file in the main working tree is byte-identical, and git status --porcelain --ignored and git worktree list --porcelain print what they printed before', async (t) => {
  const here = mainTreeWorld(t);
  const before = here.state();
  await here.make().catch(() => {});
  assert.deepEqual(here.state(), before);
});

// proves R-WORK-13, R-WORK-14, R-WORK-16
test('given a root named through a symbolic link, so that the path derived for card 7 resolves to the repository\'s main working tree, an attempt at card 7 fails naming that path', async (t) => {
  const here = mainTreeWorld(t);
  const link = join(here.within, 'link');
  symlinkSync(here.w, link);
  const before = here.state();
  await refusedNaming(here.make(link), join(link, 'app-7'), 'WORKSPACE_REFUSED');
  assert.deepEqual(here.state(), before);
});

// proves R-WORK-9
test('for every topic validate accepts here, the names L1 derives for cards 1, 2, 10 and 11 are four different names', () => {
  // 1 and 11, and 1 and 10, collide under a rule that drops or truncates a digit.
  for (const topic of ['rigger-{number}', '{number}', 'card{number}x', '{number}-{number}', 'a{number}b{number}c', 'x.{number}']) {
    assert.deepEqual(validate({ ...rigger, worktrees: { topic } }), [], topic);
    const names = [1, 2, 10, 11].map((card) => topicFor(topic, card));
    assert.equal(new Set(names).size, 4, `${topic} derives ${names.join(', ')}`);
  }
});

test('cardOfBranch inverts topicFor, for the default topic and for configured ones, and answers no card for a branch the topic does not name', () => {
  // Literal digits beside a placeholder, and placeholders repeated with nothing between them, are
  // topics the validator admits, so the inverse holds for them too.
  for (const topic of ['rigger-{number}', 'card{number}x', '{number}-{number}', 'a.{number}+b', '{number}{number}1', '1{number}', '{number}0{number}', 'r{number}{number}{number}']) {
    assert.deepEqual(validate({ ...rigger, worktrees: { topic } }), [], topic);
    for (const card of [1, 7, 10, 11, 702]) assert.equal(cardOfBranch(topic, topicFor(topic, card)), card, `${topic} ${card}`);
  }
  assert.equal(cardOfBranch('{number}{number}1', '771'), 7);
  assert.equal(cardOfBranch('{number}{number}1', '772'), null);
  // Written out rather than derived, so the inverse is checked against names, not against topicFor.
  assert.equal(cardOfBranch('rigger-{number}', 'rigger-702'), 702);
  assert.equal(cardOfBranch('{number}-{number}', '12-12'), 12);
  for (const [topic, branch] of [
    ['rigger-{number}', 'main'],
    ['rigger-{number}', 'rigger-'],
    ['rigger-{number}', 'rigger-07'],
    ['rigger-{number}', 'rigger-0'],
    ['rigger-{number}', 'rigger-7x'],
    ['rigger-{number}', 'xrigger-7'],
    ['rigger-{number}', 'm5/702-gate-workflow'],
    ['{number}-{number}', '12-13'],
    ['a.{number}+b', 'aX7+b'],
    ['a.{number}+b', 'a.7bb'],
  ]) assert.equal(cardOfBranch(topic, branch), null, `${topic} ${branch}`);
});

/** What git prints first on standard error refusing `name` as a branch name. */
function gitRefuses(name) {
  const refused = spawnSync('git', ['check-ref-format', '--branch', name], { encoding: 'utf8', env: gitEnvironment() });
  assert.notEqual(refused.status, 0, `git accepts ${name}`);
  return refused.stderr.split('\n').find((line) => line.trim() !== '');
}

test('given a topic that git refuses as a branch name, the attempt fails naming the card and the topic, and no directory is made at the derived path', async (t) => {
  const here = world(t);
  const topic = 'rigger-{number}.lock';
  const failure = await refusedNaming(here.make(42, { topic }), join(here.root, 'rigger-42.lock'), 'BRANCH_REFUSED');
  assert.ok(failure.message.includes('#42'), failure.message);
  assert.ok(failure.message.includes(`\`${topic}\``), failure.message);
  assert.equal(existsSync(join(here.root, 'rigger-42.lock')), false);
});

test('building L1\'s workspace handle over a topic git refuses as a branch name for card 1 rejects, naming the topic and git\'s first line of standard error, and makes no directory', async (t) => {
  const here = world(t);
  const topic = 'rigger-{number}.lock';
  const said = gitRefuses('rigger-1.lock');
  await assert.rejects(
    workspaceHandle({ root: here.root, topic, repository: here.repository, sink: here.sink }),
    (failure) => failure.message.includes(`\`${topic}\``) && failure.message.includes(said),
  );
  assert.equal(existsSync(here.root), false);
});

test('L1\'s workspace handle, built over a topic git accepts, makes a card\'s workspace under the root it was built over', async (t) => {
  const here = world(t);
  const handle = await workspaceHandle({ root: here.root, topic: 'rigger-{number}', repository: here.repository, sink: here.sink });
  assert.equal(typeof handle, 'function');
  const made = await handle(42);
  assert.equal(realpathSync(made.path), realpathSync(join(here.root, 'rigger-42')));
  assert.equal(branchOf(made.path), 'rigger-42');
});

/** Publishes the card's line of work to the fixture forge and hands back its head. */
function publishCard(here, content = 'the maker\'s work\n', force = false) {
  if (branchOf(here.source) !== 'rigger-42') gitIn(here.source, 'switch', '-q', '-c', 'rigger-42');
  writeFileSync(join(here.source, 'work'), content);
  gitIn(here.source, 'add', 'work');
  gitIn(here.source, 'commit', '-qm', 'the maker\'s work');
  gitIn(here.source, 'push', '-q', ...(force ? ['--force'] : []), here.origin, 'HEAD:refs/heads/rigger-42');
  return headOf(here.source);
}

// proves R-FAIL-8, R-WORK-13, R-WORK-14, R-WORK-15, R-WORK-16, R-WORK-17
test('each workspace replace-rule condition refuses from the beginning and while continuing without changing the path or branches', async (t) => {
  for (const condition of ['R-WORK-14', 'R-WORK-15', 'R-WORK-16', 'R-WORK-17']) {
    for (const continuing of [false, true]) {
      await t.test(`${condition} ${continuing ? 'continuing' : 'beginning'}`, async (caseTest) => {
        const here = world(caseTest);
        const head = continuing ? publishCard(here) : undefined;
        const path = join(here.root, 'rigger-42');
        let repository = here.repository;
        if (condition === 'R-WORK-14') {
          mkdirSync(path, { recursive: true });
          writeFileSync(join(path, 'kept'), 'plain directory\n');
        } else if (condition === 'R-WORK-15') {
          worktreeAt(here.repository, path, 'owner-42');
        } else {
          worktreeAt(here.repository, path, 'rigger-42');
          if (condition === 'R-WORK-16') repository = path;
          else worktreeAt(here.repository, join(path, 'nested'), 'nested-42');
        }
        const before = { contents: contents(path), branches: gitIn(here.repository, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads'), worktrees: worktreeList(here.repository) };

        const failure = await refusedNaming(here.make(42, { repository, ...(head === undefined ? {} : { head }) }), path, 'WORKSPACE_REFUSED');

        assert.ok(failure.message.includes(condition), failure.message);
        assert.deepEqual({ contents: contents(path), branches: gitIn(here.repository, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads'), worktrees: worktreeList(here.repository) }, before);
      });
    }
  }
});

// proves R-WORK-25
test('L1\'s workspace handle makes a continuing attempt at the card line of work head it is handed', async (t) => {
  const here = world(t);
  const head = publishCard(here);
  const handle = await workspaceHandle({ root: here.root, topic: 'rigger-{number}', repository: here.repository, sink: here.sink });

  const made = await handle(42, head);

  assert.equal(headOf(made.path), head);
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(readFileSync(join(made.path, 'work'), 'utf8'), 'the maker\'s work\n');
});

// proves R-WORK-10
test('L1\'s workspace handle makes an attempt from the beginning at the forge main line when handed the card alone', async (t) => {
  const here = world(t);
  const main = here.push('main advances');
  const handle = await workspaceHandle({ root: here.root, topic: 'rigger-{number}', repository: here.repository, sink: here.sink });

  const made = await handle(42);

  assert.equal(headOf(made.path), main);
  assert.equal(branchOf(made.path), 'rigger-42');
});

// proves R-WORK-25
test('a continuing attempt replaces a clean earlier worktree with the forge line of work', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  const main = headOf(first.path);
  const head = publishCard(here);

  const made = await here.make(42, { head });

  assert.notEqual(main, head);
  assert.equal(headOf(made.path), head);
  assert.equal(branchOf(made.path), 'rigger-42');
});

// proves R-WORK-25
test('a continuing attempt removes uncommitted changes left in the earlier worktree', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  writeFileSync(join(first.path, 'README'), 'uncommitted change\n');
  const head = publishCard(here);

  const made = await here.make(42, { head });

  assert.equal(headOf(made.path), head);
  assert.equal(readFileSync(join(made.path, 'README'), 'utf8'), 'one\n');
});

// proves R-WORK-25
test('a continuing attempt removes untracked and ignored files left in the earlier worktree', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  writeFileSync(join(first.path, '.gitignore'), 'ignored\n');
  writeFileSync(join(first.path, 'untracked'), 'untracked\n');
  writeFileSync(join(first.path, 'ignored'), 'ignored\n');
  assert.match(gitIn(first.path, 'status', '--porcelain', '--ignored'), /!! ignored/);
  const head = publishCard(here);

  const made = await here.make(42, { head });

  assert.equal(headOf(made.path), head);
  for (const name of ['.gitignore', 'untracked', 'ignored']) assert.equal(existsSync(join(made.path, name)), false, name);
});

// proves R-WORK-25
test('a continuing attempt drops local commits left in the earlier worktree that the forge lacks', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  writeFileSync(join(first.path, 'local'), 'local only\n');
  gitIn(first.path, 'add', 'local');
  gitIn(first.path, 'commit', '-qm', 'local only');
  const local = headOf(first.path);
  const head = publishCard(here);

  const made = await here.make(42, { head });

  assert.notEqual(local, head);
  assert.equal(headOf(made.path), head);
  assert.equal(existsSync(join(made.path, 'local')), false);
});

// proves R-WORK-25
test('a continuing attempt resets a local card branch with commits absent from the forge when no workspace exists', async (t) => {
  const here = world(t);
  const temporary = join(here.directory, 'temporary');
  worktreeAt(here.repository, temporary, 'rigger-42');
  gitIn(temporary, 'commit', '-q', '--allow-empty', '-m', 'local only');
  const local = headOf(temporary);
  removeWorktreeAt(here.repository, temporary);
  const head = publishCard(here);

  const made = await here.make(42, { head });

  assert.notEqual(local, head);
  assert.equal(headOf(made.path), head);
  assert.equal(branchAt(here.repository, 'rigger-42'), head);
});

// proves R-WORK-25
test('a continuing attempt follows a force-moved forge line rather than its earlier ancestry', async (t) => {
  const here = world(t);
  const earlier = publishCard(here, 'old work\n');
  await here.make(42, { head: earlier });
  gitIn(here.source, 'reset', '--hard', 'HEAD~1');
  const head = publishCard(here, 'force-moved work\n', true);

  const made = await here.make(42, { head });

  assert.notEqual(earlier, head);
  assert.equal(headOf(made.path), head);
  assert.equal(readFileSync(join(made.path, 'work'), 'utf8'), 'force-moved work\n');
});

// proves R-WORK-25
test('a continuing attempt refuses a forge line moved since L2 read it, naming both heads and preserving the workspace', async (t) => {
  const here = world(t);
  const readHead = publishCard(here, 'first work\n');
  const first = await here.make(42, { head: readHead });
  writeFileSync(join(first.path, 'uncommitted'), 'kept\n');
  const before = contents(first.path);
  const movedHead = publishCard(here, 'later work\n');

  const failure = await refusedNaming(here.make(42, { head: readHead }), first.path, 'LINE_MOVED');

  assert.ok(failure.message.includes(readHead) && failure.message.includes(movedHead), failure.message);
  assert.deepEqual(contents(first.path), before);
  assert.equal(headOf(first.path), readHead);
});

// proves R-WORK-25
test('a continuing attempt refuses when the forge moves during its fetch', async (t) => {
  const here = world(t);
  const readHead = publishCard(here, 'first work\n');
  const first = await here.make(42, { head: readHead });
  writeFileSync(join(first.path, 'uncommitted'), 'kept\n');
  const before = contents(first.path);
  gitIn(here.source, 'commit', '-q', '--allow-empty', '-m', 'later work');
  const movedHead = headOf(here.source);
  const stand = scratch(t);
  fixture(stand, 'git', [
    'if [ "$1" = fetch ]; then',
    `  '${GIT}' -C '${here.source}' push -q '${here.origin}' HEAD:refs/heads/rigger-42 || exit $?`,
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  const failure = await withFirstOnPath(stand, () => refusedNaming(here.make(42, { head: readHead }), first.path, 'LINE_MOVED'));

  assert.ok(failure.message.includes(readHead) && failure.message.includes(movedHead), failure.message);
  assert.equal(branchAt(here.origin, 'rigger-42'), movedHead);
  assert.deepEqual(contents(first.path), before);
  assert.equal(headOf(first.path), readHead);
});

// proves R-WORK-25, R-WORK-13
test('a continuing attempt refuses a different branch or detached HEAD at its path without changing the directory', async (t) => {
  for (const kind of ['other branch', 'detached HEAD']) {
    const here = world(t);
    const head = publishCard(here);
    const path = join(here.root, 'rigger-42');
    mkdirSync(here.root, { recursive: true });
    worktreeAt(here.repository, path, kind === 'other branch' ? 'owner-work' : 'rigger-42');
    if (kind === 'detached HEAD') gitIn(path, 'checkout', '-q', '--detach');
    writeFileSync(join(path, 'kept'), `${kind}\n`);
    const before = contents(path);

    const failure = await refusedNaming(here.make(42, { head }), path, 'WORKSPACE_REFUSED');

    assert.ok(failure.message.includes(kind === 'other branch' ? 'owner-work' : 'detached HEAD'), failure.message);
    assert.deepEqual(contents(path), before);
  }
});

// proves R-WORK-25, R-WORK-13
test('a continuing attempt refuses a plain directory at its path and preserves its contents', async (t) => {
  const here = world(t);
  const head = publishCard(here);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'kept'), 'not a worktree\n');
  const before = contents(path);

  await refusedNaming(here.make(42, { head }), path, 'WORKSPACE_REFUSED');

  assert.deepEqual(contents(path), before);
});

// proves R-WORK-25
test('a continuing attempt refuses when the card branch is checked out in a worktree elsewhere', async (t) => {
  const here = world(t);
  const head = publishCard(here);
  const elsewhere = worktreeAt(here.repository, join(here.directory, 'elsewhere'), 'rigger-42');
  writeFileSync(join(elsewhere, 'kept'), 'elsewhere\n');
  const before = contents(elsewhere);
  const path = join(here.root, 'rigger-42');

  const failure = await refusedNaming(here.make(42, { head }), path, 'BRANCH_ELSEWHERE');

  assert.ok(namesPath(failure.message, elsewhere), failure.message);
  assert.deepEqual(contents(elsewhere), before);
  assert.equal(existsSync(path), false);
});

// proves R-WORK-25
test('a continuing attempt refuses a line deleted after L2 read it and preserves the workspace', async (t) => {
  const here = world(t);
  const head = publishCard(here);
  const first = await here.make(42, { head });
  writeFileSync(join(first.path, 'kept'), 'earlier work\n');
  const before = contents(first.path);
  gitIn(here.source, 'push', '-q', here.origin, ':refs/heads/rigger-42');

  const failure = await refusedNaming(here.make(42, { head }), first.path, 'LINE_DELETED');

  assert.ok(failure.message.includes('rigger-42') && failure.message.includes('deleted'), failure.message);
  assert.deepEqual(contents(first.path), before);
  assert.equal(headOf(first.path), head);
});

// proves R-WORK-25
test('a continuing attempt refuses a failed fetch naming its path and preserving the workspace', async (t) => {
  const here = world(t);
  const head = publishCard(here);
  const first = await here.make(42, { head });
  writeFileSync(join(first.path, 'kept'), 'earlier work\n');
  const before = contents(first.path);
  const stand = scratch(t);
  fixture(stand, 'git', [
    'if [ "$1" = fetch ]; then echo "fatal: fetch refused by fixture" >&2; exit 128; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  const failure = await withFirstOnPath(stand, () => refusedNaming(here.make(42, { head }), first.path, 'FETCH_FAILED'));

  assert.ok(failure.message.includes('fetch refused by fixture'), failure.message);
  assert.deepEqual(contents(first.path), before);
  assert.equal(headOf(first.path), head);
});

// proves R-FAIL-8
test('L1 maps the forge failure code even when git prints words resembling a moved line', async (t) => {
  const here = world(t);
  const head = publishCard(here);
  const first = await here.make(42, { head });
  const stand = fixture(scratch(t), 'git', [
    'if [ "$1" = ls-remote ]; then echo "origin moved from old to new" >&2; exit 128; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  const failure = await withFirstOnPath(dirname(stand), () => refusedNaming(here.make(42, { head }), first.path, 'FETCH_FAILED'));

  assert.match(failure.message, /origin moved from old to new/);
  assert.equal(branchOf(first.path), 'rigger-42');
});

// proves R-WORK-25
test('a continuing attempt refuses a timed-out fetch naming its path and preserving the workspace', async (t) => {
  const here = world(t);
  const head = publishCard(here);
  const first = await here.make(42, { head });
  writeFileSync(join(first.path, 'kept'), 'earlier work\n');
  const before = contents(first.path);
  const stand = holding(t);
  fixture(stand, 'git', [
    'if [ "$1" = fetch ]; then /usr/bin/tail -f "$here/hold" > /dev/null & wait; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  const failure = await withFirstOnPath(stand, () => refusedNaming(here.make(42, { head, timeout: OUTLIVED }), first.path, 'FETCH_FAILED'));

  assert.ok(failure.message.includes('fetch') && failure.message.includes(`${OUTLIVED} ms`), failure.message);
  assert.deepEqual(contents(first.path), before);
  assert.equal(headOf(first.path), head);
});

test('L1\'s workspace function, handed a root that is not absolute, makes no workspace and fails naming the root, and it reads no repo', async (t) => {
  const here = world(t);
  /** The function's arguments, with a `repo` that fails the test wherever it is read. */
  const handed = (root) => Object.defineProperty({ root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink }, 'repo', {
    get() { throw new Error('L1 read repo'); },
  });
  const failure = await refusedNaming(makeWorkspace(handed('worktrees')), 'worktrees', 'ROOT_NOT_ABSOLUTE');
  assert.ok(failure.message.includes('not an absolute path'), failure.message);
  assert.equal(existsSync(join('worktrees', 'rigger-42')), false);
  const made = await makeWorkspace(handed(here.root));
  assert.equal(branchOf(made.path), 'rigger-42');
});

test('a workspace that could not be made is reported with a code telling it from a command that never started and from a refused event, naming the path', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  const failure = await refusedNaming(here.make(42), path, 'WORKSPACE_REFUSED');
  assert.notEqual(failure.code, NOT_STARTED);
  assert.notEqual(failure.code, EVENT_REFUSED);
  assert.equal(failure.path, path);
});

/** L1's events under `card` named `event` in the stream. */
const l1 = (events, card, event) => events.filter((each) => each.layer === 'L1' && each.card === card && each.event === event);

test('given a workspace made for an attempt, the event stream holds an L1 event under that card naming the workspace\'s path and its branch', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const recorded = l1(here.events(), 42, 'workspace.made');
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].path, made.path);
  assert.equal(recorded[0].branch, 'rigger-42');
});

test('given an earlier attempt\'s workspace removed to make a fresh one, the event stream holds an L1 event under that card naming the removed path', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  await here.make(42);
  const recorded = l1(here.events(), 42, 'workspace.removed');
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].path, realpathSync(first.path));
});

test('given a workspace that could not be made, the event stream holds an L1 event under that card naming the path and why', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  const failure = await refusedNaming(here.make(42), path, 'WORKSPACE_REFUSED');
  const recorded = l1(here.events(), 42, 'workspace.failed');
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].path, path);
  assert.ok(failure.message.includes(recorded[0].reason), recorded[0].reason);
  assert.match(recorded[0].reason, /not a workspace of the repository/);
});

test('L1\'s dispatch runs its command in the directory its caller hands it, and derives no workspace path itself', async (t) => {
  const here = world(t);
  const handed = join(here.directory, 'handed');
  mkdirSync(handed);
  const before = readdirSync(here.directory).sort();
  const result = await dispatch({ id: 'd-431', card: 42, directory: here.state, sink: here.sink, command: '/bin/pwd', args: ['-P'], cwd: handed, workspace: handed, env: process.env, timeout: 10_000 });
  assert.equal(result.exit, 0);
  assert.equal(result.stdout.toString('utf8').trim(), realpathSync(handed));
  // Nothing derived from card 42 appears beside the directory handed, and no root is made.
  assert.deepEqual(readdirSync(here.directory).filter((name) => name !== '.rigger').sort(), before.filter((name) => name !== '.rigger'));
  assert.equal(existsSync(here.root), false);
});

// A directory L1 must leave alone is found so by asking, never by trying: git's own refusals of a
// removal are not what keeps it, so no git call that could write is sent at all.
// proves R-WORK-13, R-WORK-14, R-WORK-16
test('given a plain directory, a worktree of another repository, or the main working tree at the workspace path, L1 sends git only questions: no fetch, no worktree call, no branch call', async (t) => {
  const here = world(t);
  const plain = join(here.root, 'rigger-42');
  mkdirSync(plain, { recursive: true });
  const other = repositoryAt(join(here.directory, 'other'), { README: 'other\n' });
  worktreeAt(other, join(here.root, 'rigger-43'), 'rigger-43');
  const main = mainTreeWorld(t);
  const stand = scratch(t);
  gitRecording(stand);
  await withFirstOnPath(stand, async () => {
    await refusedNaming(here.make(42), plain, 'WORKSPACE_REFUSED');
    await refusedNaming(here.make(43), join(here.root, 'rigger-43'), 'WORKSPACE_REFUSED');
    await refusedNaming(main.make(), join(main.w, 'app-7'), 'WORKSPACE_REFUSED');
  });
  const calls = gitCalls(stand);
  assert.ok(calls.length > 0, 'the stand-in recorded no call');
  const questions = /^(check-ref-format --branch |rev-parse |-C \S+ rev-parse )/;
  assert.deepEqual(calls.filter((call) => !questions.test(call)), []);
});

/** The topic that git's previous-checkout syntax turns into `@{-1}` for card 1, `@{-2}` for card 2. */
const EXPANDING = '@{-{number}}';

test('given the topic @{-{number}} and a repository whose previous checkout is owner-feature holding a commit not on the main line, building L1\'s workspace handle rejects, naming the topic', async (t) => {
  const here = world(t);
  previousCheckout(here.repository, 'owner-feature');
  await assert.rejects(
    workspaceHandle({ root: here.root, topic: EXPANDING, repository: here.repository, sink: here.sink }),
    (failure) => failure.message.includes(`\`${EXPANDING}\``),
  );
});

test('given the topic @{-{number}} and a repository whose previous checkout is owner-feature holding a commit not on the main line, owner-feature points afterwards at the commit it held before, whatever card is attempted', async (t) => {
  const here = world(t);
  const held = previousCheckout(here.repository, 'owner-feature');
  for (const card of [1, 2, 3]) {
    await here.make(card, { topic: EXPANDING }).catch(() => {});
    assert.equal(branchAt(here.repository, 'owner-feature'), held, `card ${card}`);
  }
});

/**
 * A `git` stand-in in a scratch directory that refuses `check-ref-format --branch rigger-3` with the
 * words git refuses a name with, records every call it is sent in `git-calls`, and hands every
 * other call on to the real git.
 */
function gitRefusingCard3(t) {
  const directory = scratch(t);
  fixture(directory, 'git', [
    'printf \'%s\\n\' "$*" >> "$here/git-calls"',
    'if [ "$*" = "check-ref-format --branch rigger-3" ]; then echo "fatal: \'rigger-3\' is not a valid branch name" >&2; exit 128; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  return directory;
}

test('given a git stand-in that accepts card 1\'s derived name and refuses card 3\'s, an attempt at card 3 fails naming card 3\'s name', async (t) => {
  const here = world(t);
  const stand = gitRefusingCard3(t);
  await withFirstOnPath(stand, async () => {
    const handle = await workspaceHandle({ root: here.root, topic: 'rigger-{number}', repository: here.repository, sink: here.sink });
    const failure = await refusedNaming(handle(3), join(here.root, 'rigger-3'), 'BRANCH_REFUSED');
    assert.ok(failure.message.includes('rigger-3'), failure.message);
  });
});

test('given a git stand-in that accepts card 1\'s derived name and refuses card 3\'s, the attempt at card 3 sends git no call that changes a ref or a directory', async (t) => {
  const here = world(t);
  const stand = gitRefusingCard3(t);
  await withFirstOnPath(stand, async () => {
    const handle = await workspaceHandle({ root: here.root, topic: 'rigger-{number}', repository: here.repository, sink: here.sink });
    await handle(3).catch(() => {});
  });
  const calls = gitCalls(stand);
  assert.ok(calls.includes('check-ref-format --branch rigger-3'), calls.join('\n'));
  const questions = /^(check-ref-format --branch |rev-parse |-C \S+ rev-parse |worktree list )/;
  assert.deepEqual(calls.filter((call) => !questions.test(call)), []);
  assert.equal(existsSync(here.root), false);
});

// proves R-WORK-13
test('given a linked worktree of the repository on branch rigger-42 at card 42\'s workspace path, holding an uncommitted file, an attempt at card 42 makes a fresh workspace there on rigger-42, holding no such file', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(here.repository, path, 'rigger-42');
  writeFileSync(join(path, 'uncommitted'), 'work\n');
  const made = await here.make(42);
  assert.equal(realpathSync(made.path), realpathSync(path));
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(existsSync(join(made.path, 'uncommitted')), false);
});

/**
 * A world whose card 42 workspace path, `root/rigger-42`, holds a linked worktree of the
 * repository on `branch`, holding an uncommitted file, which L1 is handed as the repository, or
 * whose directory `below` it is handed where one is named.
 */
function handedWorld(t, branch, below) {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(here.repository, path, branch);
  writeFileSync(join(path, 'uncommitted'), 'the engine\'s own work\n');
  const handed = below === undefined ? path : join(path, below);
  mkdirSync(handed, { recursive: true });
  const state = () => ({ files: contents(path), worktrees: worktreeList(here.repository) });
  return { ...here, path, handed, state, attempt: () => here.make(42, { repository: handed }) };
}

// proves R-WORK-13, R-WORK-15, R-WORK-16
test('given L1 handed as the repository a linked worktree at root/rigger-42 on branch owner-work, holding an uncommitted file, an attempt at card 42 fails naming the path', async (t) => {
  const here = handedWorld(t, 'owner-work');
  const before = here.state();
  await t.test('refusal', async () => {
    await refusedNaming(here.attempt(), here.path, 'WORKSPACE_REFUSED');
  });
  await t.test('files and worktree list', () => {
    assert.deepEqual(here.state(), before);
    assert.equal(readFileSync(join(here.path, 'uncommitted'), 'utf8'), 'the engine\'s own work\n');
  });
});

// proves R-WORK-13, R-WORK-16
test('given L1 handed as the repository a linked worktree at root/rigger-42 that is on branch rigger-42, an attempt at card 42 fails naming the path, and the worktree\'s files are byte-identical afterwards', async (t) => {
  const here = handedWorld(t, 'rigger-42');
  const before = here.state();
  await refusedNaming(here.attempt(), here.path, 'WORKSPACE_REFUSED');
  assert.deepEqual(here.state(), before);
});

// proves R-WORK-13, R-WORK-16
test('given L1 handed as the repository a subdirectory of a linked worktree at root/rigger-42 on branch rigger-42, holding an uncommitted file, an attempt at card 42 fails naming the path', async (t) => {
  const here = handedWorld(t, 'rigger-42', 'below');
  const before = here.state();
  await t.test('refusal', async () => {
    await refusedNaming(here.attempt(), here.path, 'WORKSPACE_REFUSED');
  });
  await t.test('files and worktree list', () => {
    assert.deepEqual(here.state(), before);
    assert.equal(readFileSync(join(here.path, 'uncommitted'), 'utf8'), 'the engine\'s own work\n');
  });
});

/**
 * A world with the main working tree as the repository, and an owner's linked worktree on branch
 * `owner-7` at card 7's workspace path, `root/rigger-7`, holding an uncommitted file and a
 * read-only one.
 */
function ownerWorld(t) {
  const here = world(t);
  const path = join(here.root, 'rigger-7');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(here.repository, path, 'owner-7');
  writeFileSync(join(path, 'uncommitted'), 'the owner\'s work\n');
  writeFileSync(join(path, 'read-only'), 'the owner\'s\n');
  chmodSync(join(path, 'read-only'), 0o444);
  const state = () => ({ files: contents(path), owner: branchAt(here.repository, 'owner-7'), worktrees: worktreeList(here.repository), mode: statSync(join(path, 'read-only')).mode });
  return { ...here, path, state };
}

// proves R-WORK-13, R-WORK-15
test('given the main working tree as the repository, and an owner\'s linked worktree on branch owner-7 at root/rigger-7 holding an uncommitted file, an attempt at card 7 fails naming the path', async (t) => {
  const here = ownerWorld(t);
  const before = here.state();
  const mode = statSync(join(here.path, 'read-only')).mode;
  await t.test('refusal', async () => {
    await refusedNaming(here.make(7), here.path, 'WORKSPACE_REFUSED');
  });
  await t.test('files, owner branch and worktree list', () => {
    assert.deepEqual(here.state(), before);
    assert.equal(readFileSync(join(here.path, 'uncommitted'), 'utf8'), 'the owner\'s work\n');
  });
  await t.test('read-only mode', () => {
    assert.equal(statSync(join(here.path, 'read-only')).mode, mode);
  });
});

/** A linked worktree of the repository at card 42's workspace path whose `HEAD` is detached. */
function detachedWorld(t) {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(here.repository, path, 'rigger-42');
  gitIn(path, 'checkout', '-q', '--detach');
  writeFileSync(join(path, 'uncommitted'), 'detached work\n');
  return { ...here, path, state: () => ({ head: gitIn(path, 'rev-parse', 'HEAD'), symbolic: gitIn(path, 'rev-parse', '--symbolic-full-name', 'HEAD'), files: contents(path) }) };
}

// proves R-WORK-13, R-WORK-15
test('given a linked worktree of the repository with a detached HEAD at card 42\'s workspace path, an attempt at card 42 fails naming the path', async (t) => {
  const here = detachedWorld(t);
  const before = here.state();
  await t.test('refusal', async () => {
    await refusedNaming(here.make(42), here.path, 'WORKSPACE_REFUSED');
  });
  await t.test('detached HEAD and files', () => {
    assert.deepEqual(here.state(), before);
  });
});

/** A symbolic link at card 42's workspace path to card 43's workspace, on `rigger-43`, holding an uncommitted file. */
async function linkedToCard43(t) {
  const here = world(t);
  const other = await here.make(43);
  writeFileSync(join(other.path, 'uncommitted'), 'card 43\'s work\n');
  const path = join(here.root, 'rigger-42');
  symlinkSync(other.path, path);
  return { ...here, path, other: other.path };
}

// proves R-WORK-13, R-WORK-15
test('given a symbolic link at card 42\'s workspace path pointing at card 43\'s workspace on rigger-43, which holds an uncommitted file, an attempt at card 42 fails naming the path', async (t) => {
  const here = await linkedToCard43(t);
  await t.test('refusal', async () => {
    await refusedNaming(here.make(42), here.path, 'WORKSPACE_REFUSED');
  });
  await t.test('card 43 branch and uncommitted bytes', () => {
    assert.equal(branchOf(here.other), 'rigger-43');
    assert.equal(readFileSync(join(here.other, 'uncommitted'), 'utf8'), 'card 43\'s work\n');
  });
});

/**
 * A repository whose main worktree is `W/app-7` on branch `app-7`, holding an uncommitted file and
 * a read-only one, and a linked worktree of it elsewhere, which L1 is handed as the repository,
 * with root `W` and topic `app-{number}`.
 */
function mainNotHandedWorld(t) {
  const within = scratch(t);
  const w = join(within, 'W');
  const main = repositoryAt(join(w, 'app-7'), { README: 'app\n' });
  gitIn(main, 'branch', '-M', 'app-7');
  const elsewhere = worktreeAt(main, join(within, 'elsewhere'), 'elsewhere');
  writeFileSync(join(main, 'uncommitted'), 'the owner\'s work\n');
  writeFileSync(join(main, 'read-only'), 'the owner\'s\n');
  chmodSync(join(main, 'read-only'), 0o444);
  const sink = openSink({ directory: join(within, '.rigger'), run: 'r-test', now: () => 0 });
  const attempt = () => makeWorkspace({ root: w, topic: 'app-{number}', card: 7, repository: elsewhere, sink });
  const state = () => ({ uncommitted: readFileSync(join(main, 'uncommitted'), 'utf8'), readOnly: readFileSync(join(main, 'read-only'), 'utf8'), mode: statSync(join(main, 'read-only')).mode });
  return { main, attempt, state };
}

// proves R-WORK-13, R-WORK-14
test('given L1 handed as the repository a linked worktree elsewhere, and the repository\'s main worktree at W/app-7 on branch app-7, with root W and topic app-{number}, an attempt at card 7 fails naming the path', async (t) => {
  const here = mainNotHandedWorld(t);
  await refusedNaming(here.attempt(), here.main, 'WORKSPACE_REFUSED');
});

// proves R-WORK-13, R-WORK-14
test('given L1 handed a linked worktree elsewhere, and the main worktree at W/app-7 holding a read-only file and an uncommitted file, after the attempt at card 7 fails, both files are byte-identical, and the read-only file\'s mode bits are unchanged', async (t) => {
  const here = mainNotHandedWorld(t);
  const before = here.state();
  await here.attempt().catch(() => {});
  assert.deepEqual(here.state(), before);
});

/** A separate clone of the repository at card 7's workspace path on branch `rigger-7`, holding an uncommitted file and a read-only one. */
function cloneWorld(t) {
  const here = world(t);
  const path = cloneInto(here.origin, join(here.root, 'rigger-7'));
  gitIn(path, 'switch', '-q', '-c', 'rigger-7');
  writeFileSync(join(path, 'uncommitted'), 'the clone\'s work\n');
  writeFileSync(join(path, 'read-only'), 'the clone\'s\n');
  chmodSync(join(path, 'read-only'), 0o444);
  const state = () => ({ uncommitted: readFileSync(join(path, 'uncommitted'), 'utf8'), readOnly: readFileSync(join(path, 'read-only'), 'utf8'), mode: statSync(join(path, 'read-only')).mode, status: gitIn(path, 'status', '--porcelain') });
  return { ...here, path, state };
}

// proves R-WORK-13, R-WORK-14
test('given a separate clone of the repository at card 7\'s workspace path, on branch rigger-7, an attempt at card 7 fails naming the path', async (t) => {
  const here = cloneWorld(t);
  const before = here.state();
  await t.test('refusal', async () => {
    await refusedNaming(here.make(7), here.path, 'WORKSPACE_REFUSED');
  });
  await t.test('clone files, mode and status', () => {
    assert.deepEqual(here.state(), before);
  });
});

/**
 * A registration at card 44's workspace path on `branch` whose directory is gone, locked with
 * `reason`, as an engine killed while `git worktree add` made it leaves one where the reason is
 * the one that command writes.
 */
function staleLockWorld(t, branch, reason) {
  const here = world(t);
  const path = join(here.root, 'rigger-44');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(here.repository, path, branch, '--lock', '--reason', reason);
  rmSync(path, { recursive: true, force: true });
  return { ...here, path };
}

/** The record `git worktree list --porcelain` prints for the worktree at `path`, or nothing. */
const listedAt = (repository, path) => worktreeList(repository).split('\n\n').find((record) => record.startsWith(`worktree ${realpathSync(dirname(path))}/`) && record.split('\n')[0].endsWith(`/${path.split('/').pop()}`));

test('given a registration at card 44\'s workspace path on branch rigger-44, whose directory is gone and which is locked with the reason git worktree add writes, an attempt at card 44 makes the workspace', async (t) => {
  const here = staleLockWorld(t, 'rigger-44', ADDING);
  const made = await here.make(44);
  assert.equal(branchOf(made.path), 'rigger-44');
  assert.equal(realpathSync(made.path), realpathSync(here.path));
});

test('given a registration at card 44\'s workspace path on branch rigger-44, whose directory is gone and which is locked with any other reason, an attempt at card 44 fails naming the path and the reason', async (t) => {
  const here = staleLockWorld(t, 'rigger-44', 'kept by a person');
  const before = listedAt(here.repository, here.path);
  assert.ok(before?.includes('\nlocked kept by a person'), before);
  await t.test('refusal naming the path and lock reason', async () => {
    const failure = await refusedNaming(here.make(44), here.path);
    assert.ok(failure.message.includes('kept by a person'), failure.message);
  });
  await t.test('registration and lock', () => {
    assert.equal(listedAt(here.repository, here.path), before);
  });
});

test('given a registration at card 44\'s workspace path on a branch other than rigger-44, whose directory is gone and which is locked with the reason git worktree add writes, an attempt at card 44 fails naming the path, and the registration is still listed afterwards', async (t) => {
  const here = staleLockWorld(t, 'owner-44', ADDING);
  const before = listedAt(here.repository, here.path);
  assert.ok(before?.includes(`\nlocked ${ADDING}`), before);
  await refusedNaming(here.make(44), here.path);
  assert.equal(listedAt(here.repository, here.path), before);
});

/** A held `git worktree add` of card 44's workspace on `branch`, given the directory as `through` spells it and `options`, and all it holds as it starts. */
async function heldWorkspace(t, here, { branch = 'rigger-44', through = join(here.root, branch), ...over } = {}) {
  mkdirSync(here.root, { recursive: true });
  const add = await heldWorktreeAdd(t, here.repository, ['-b', branch, through], over);
  const path = join(here.root, branch);
  const at = realpathSync(path);
  const state = () => ({ listed: worktreeList(here.repository, true), files: contents(at) });
  assert.ok(state().listed.split('\0\0').some((record) => record.startsWith(`worktree ${at}\0`) && record.includes(`\0locked ${ADDING}`)), state().listed);
  return { add, path, state };
}

/** The ways a live add of card 44's workspace on `branch` may be started, each as what `heldWorkspace` is given for it. */
const STARTS = {
  repository: () => ({}),
  linked(here, branch) {
    const alias = join(here.directory, 'alias');
    symlinkSync(here.root, alias);
    return { cwd: worktreeAt(here.repository, join(here.directory, 'linked'), 'linked'), through: join(alias, branch) };
  },
  option: () => ({ options: ['-c', 'core.quotePath=false'] }),
  link(here, branch) {
    mkdirSync(here.root, { recursive: true });
    mkdirSync(join(here.directory, 'elsewhere'));
    symlinkSync(join(here.directory, 'elsewhere'), join(here.root, branch));
    return {};
  },
  spaced: (here) => ({ git: spacedGit(here.directory) }),
};

/** Asserts that an attempt at card 44, whose workspace a live add started as `STARTS[start]` is making, fails and changes nothing. */
async function refusesLiveAdd(t, start, topic = 'rigger-{number}') {
  const here = untimedWorld(t);
  const branch = topic.replace('{number}', '44');
  const { add, path, state } = await heldWorkspace(t, here, { branch, ...STARTS[start](here, branch) });
  const before = state();
  const failure = await refusedNaming(here.make(44, { topic }), path);
  assert.ok(failure.message.includes(`process ${add.pid} `), failure.message);
  assert.deepEqual(state(), before);
  return { here, add, path, branch };
}

// proves R-WORK-13
test('given a live git worktree add of card 44\'s workspace path on rigger-44, started from the repository and locked with the reason git worktree add writes, an attempt at card 44 leaves the lock in place', async (t) => { await refusesLiveAdd(t, 'repository'); });

// proves R-WORK-13
test('given a live git worktree add of card 44\'s workspace, started from another linked worktree of the repository and naming the directory through a symbolic link, an attempt at card 44 fails and leaves the lock, the directory and its files as they were', async (t) => { await refusesLiveAdd(t, 'linked'); });

// proves R-WORK-13
test('given a live git worktree add of card 44\'s workspace whose command line has an option between git and worktree, an attempt at card 44 fails and leaves the lock', async (t) => { await refusesLiveAdd(t, 'option'); });

// proves R-WORK-13
test('given a live git worktree add of card 44\'s workspace path, where that path is a symbolic link to a directory of another name, an attempt at card 44 fails and leaves the lock and the files as they were', async (t) => { await refusesLiveAdd(t, 'link'); });

// proves R-WORK-13
test('given a live git worktree add of card 44\'s workspace by a git whose path holds a space, an attempt at card 44 fails and leaves the lock, whether or not the process\'s own command name can be read', async (t) => {
  const { here, path } = await refusesLiveAdd(t, 'spaced');
  // Without names to tell them apart, the process this names may be another test file's shell that speaks of an add.
  const failure = await refusedNaming(here.make(44, { host: unnamingProcessTable() }), path);
  assert.match(failure.message, /is a live one/);
  assert.ok(listedAt(here.repository, path).includes(`\nlocked ${ADDING}`), worktreeList(here.repository));
});

/** A topic holding U+1FAE9, which git takes in a branch name and `/bin/ps` on macOS 27.2.1 prints as `^AM-zM-i`. */
const REWRITTEN = 'rigger-\u{1FAE9}-{number}';

for (const start of ['repository', 'linked', 'option', 'link']) {
  test(`given a topic ps prints another way, and a live git worktree add of card 44's workspace, started as in the case ${start}, an attempt at card 44 fails and leaves the lock and the files as they were, and once the add has ended an attempt makes a fresh workspace`, async (t) => {
    const { here, add, path, branch } = await refusesLiveAdd(t, start, REWRITTEN);
    await add.end();
    const made = await here.make(44, { topic: REWRITTEN });
    assert.equal(branchOf(made.path), branch);
    assert.equal(realpathSync(made.path), realpathSync(path));
    assert.equal(gitIn(made.path, 'status', '--porcelain'), '');
  });
}

/** Card 44's workspace as a `git worktree add` cut short leaves it, its directory there, locked with `reason` and holding a file. */
function lockedWorkspace(here, reason = ADDING) {
  mkdirSync(here.root, { recursive: true });
  const path = worktreeAt(here.repository, join(here.root, 'rigger-44'), 'rigger-44', '--lock', '--reason', reason);
  writeFileSync(join(path, 'left-behind'), 'half made\n');
  return path;
}

/** Asserts that `made` is card 44's fresh workspace at `path`, unlocked and without what the interrupted one held. */
function assertFresh(repository, made, path) {
  assert.equal(realpathSync(made.path), realpathSync(path));
  assert.equal(branchOf(path), 'rigger-44');
  assert.equal(existsSync(join(path, 'left-behind')), false);
  assert.doesNotMatch(listedAt(repository, path), /\nlocked/);
}

// proves R-WORK-13
test('given card 44\'s own workspace locked with the reason git worktree add writes, and no live git worktree add, an attempt at card 44 makes a fresh workspace there', async (t) => {
  const here = untimedWorld(t);
  const path = lockedWorkspace(here);
  assertFresh(here.repository, await here.make(44), path);
});

// proves R-WORK-13
test('given card 44\'s own workspace locked with the reason git worktree add writes, and a shell working in it whose command line names a git worktree add of it, an attempt at card 44 makes a fresh workspace there', async (t) => {
  const here = untimedWorld(t);
  const path = lockedWorkspace(here);
  const shells = ['git', '/usr/bin/git', '/Applications/My Tools/git -c core.quotePath=false'].map((git) => spawn('/bin/sh', ['-c', `read line; : ${git} worktree add ${path}`], { cwd: path, stdio: ['pipe', 'ignore', 'ignore'] }));
  t.after(() => Promise.all(shells.map((shell) => ended(shell))));
  await Promise.all(shells.map((shell) => once(shell, 'spawn')));
  assertFresh(here.repository, await here.make(44), path);
  assert.ok(shells.every((shell) => alive(shell.pid)), 'a shell ended before the attempt did, so the test proves nothing');
});

for (const gone of [false, true]) {
  test(`given a repository path holding a non-ASCII character, and card 44's workspace locked with the reason git worktree add writes, its directory ${gone ? 'gone' : 'there'}, and no live git worktree add, an attempt at card 44 makes a fresh workspace`, async (t) => {
    const here = untimedWorld(t);
    const under = join(here.directory, 'dépôt^');
    mkdirSync(under);
    const there = { root: join(under, 'worktrees'), repository: cloneInto(here.origin, join(under, 'repository')) };
    const path = lockedWorkspace(there);
    if (gone) rmSync(path, { recursive: true });
    assertFresh(there.repository, await here.make(44, there), path);
  });
}

// proves R-WORK-13
test('given card 44\'s own workspace locked with the reason git worktree add writes, and a read of the processes that fails, an attempt at card 44 fails and leaves the lock', async (t) => {
  const here = untimedWorld(t);
  const path = lockedWorkspace(here);
  const before = { listed: worktreeList(here.repository), files: contents(path) };
  const failure = await refusedNaming(here.make(44, { host: unreadableProcessTable() }), path);
  assert.match(failure.message, /could not read/);
  assert.deepEqual({ listed: worktreeList(here.repository), files: contents(path) }, before);
});

// proves R-WORK-13
test('given a git worktree add that ends between the read of the processes and the unlock, and so takes its own lock with it, an attempt at card 44 does not fail for the missing lock', async (t) => {
  const here = untimedWorld(t);
  const path = lockedWorkspace(here);
  let ends = 0;
  const host = afterProcessTable(() => { ends += 1; unlockWorktreeAt(here.repository, path); });
  assertFresh(here.repository, await here.make(44, { host }), path);
  assert.equal(ends, 1);
});

// proves R-WORK-13
test('given a lock that goes as git is asked to remove it, an attempt at card 44 does not fail for the missing lock', async (t) => {
  const here = untimedWorld(t);
  const path = lockedWorkspace(here);
  const stand = scratch(t);
  fixture(stand, 'git', [`if [ "$1 $2" = 'worktree unlock' ]; then : > "$here/raced"; '${GIT}' "$@"; fi`, `exec '${GIT}' "$@"`].join('\n'));
  assertFresh(here.repository, await withFirstOnPath(stand, () => here.make(44)), path);
  assert.equal(existsSync(join(stand, 'raced')), true);
});

// proves R-WORK-13
test('given a person who locks card 44\'s workspace again between the read of the processes and the unlock, an attempt at card 44 fails naming the path and the reason, and leaves their lock', async (t) => {
  const here = untimedWorld(t);
  const path = lockedWorkspace(here);
  const host = afterProcessTable(() => {
    unlockWorktreeAt(here.repository, path);
    lockWorktreeAt(here.repository, path, 'kept by a person');
  });
  const failure = await refusedNaming(here.make(44, { host }), path);
  assert.match(failure.message, /kept by a person/);
  assert.match(listedAt(here.repository, path), /\nlocked kept by a person/);
});

// proves R-WORK-13
test('given card 44\'s own workspace, its directory there, locked with any other reason, an attempt at card 44 fails naming the path and the reason, and changes nothing', async (t) => {
  const here = untimedWorld(t);
  const path = lockedWorkspace(here, 'kept by a person');
  const before = held(path);
  const failure = await refusedNaming(here.make(44), path);
  assert.match(failure.message, /kept by a person/);
  assert.match(listedAt(here.repository, path), /\nlocked kept by a person/);
  assert.deepEqual(held(path), before);
});

/**
 * Card 42's branch checked out in a worktree outside the root, and an attempt at card 42 through the
 * loop, `continuing` its forge line or from the beginning. `pull` answers the column the card is in
 * afterwards, whether admission is open, and each failure L1 recorded.
 */
function elsewhereWorld(t, continuing, ...flags) {
  const here = untimedWorld(t);
  const head = continuing ? publishCard(here) : undefined;
  const elsewhere = worktreeAt(here.repository, join(here.directory, 'elsewhere'), 'rigger-42', ...flags);
  const pull = async () => {
    const built = schedulingWorld({ scratch: here.directory, cards: [cardIn(42, COLUMNS.ready)], workspace: (card) => here.make(card, { head }) });
    await built.loop.pull();
    const state = admission({ directory: built.directory, sink: built.sink }).read();
    return { columns: await columnsOf(built.fake), admission: state, failed: here.events().filter(({ event }) => event === 'workspace.failed').map(({ reason }) => reason) };
  };
  return { ...here, head, elsewhere, pull };
}

/** Pulls card 42 with its branch checked out elsewhere, and asserts that it escalates, closes no admission and leaves that worktree alone. */
async function escalatesElsewhere(t, continuing) {
  const here = elsewhereWorld(t, continuing);
  writeFileSync(join(here.elsewhere, 'kept'), 'elsewhere\n');
  const before = contents(here.elsewhere);
  const pulled = await here.pull();
  assert.deepEqual(pulled.columns, { 42: COLUMNS.owner });
  assert.deepEqual(pulled.admission, { state: 'open' });
  assert.equal(pulled.failed.length, 1);
  assert.ok(pulled.failed[0].includes(here.elsewhere), pulled.failed[0]);
  assert.doesNotMatch(pulled.failed[0], /R-WORK-25/);
  assert.deepEqual(contents(here.elsewhere), before);
}

// proves R-FAIL-8
test('given card 42\'s branch checked out in another worktree, a fresh attempt at card 42 escalates the card, closes no admission, and leaves that worktree alone', (t) => escalatesElsewhere(t, false));

// proves R-FAIL-8
test('given card 42\'s branch checked out in another worktree, a continuing attempt at card 42 escalates the card, closes no admission, and leaves that worktree alone', (t) => escalatesElsewhere(t, true));

for (const continuing of [false, true]) {
  const attempt = continuing ? 'a continuing attempt' : 'a fresh attempt';

  test(`given card 42's branch in another worktree whose folder is gone and whose entry a person locked, ${attempt} at card 42 escalates the card and leaves the entry`, async (t) => {
    const here = elsewhereWorld(t, continuing, '--lock', '--reason', 'on a disk that is unplugged');
    rmSync(here.elsewhere, { recursive: true });
    const before = worktreeList(here.repository);
    const pulled = await here.pull();
    assert.deepEqual(pulled.columns, { 42: COLUMNS.owner });
    assert.deepEqual(pulled.admission, { state: 'open' });
    assert.equal(worktreeList(here.repository), before);
  });

  test(`given card 42's branch in another worktree whose folder is gone and whose entry is not locked, ${attempt} at card 42 makes the workspace`, async (t) => {
    const here = elsewhereWorld(t, continuing);
    rmSync(here.elsewhere, { recursive: true });
    const made = await here.make(42, { head: here.head });
    assert.equal(branchOf(made.path), 'rigger-42');
    assert.equal(headOf(made.path), here.head ?? gitIn(here.origin, 'rev-parse', 'refs/heads/main').trim());
    assert.equal(worktreeList(here.repository).includes(here.elsewhere), false);
  });
}

/**
 * Card 42's own earlier workspace on rigger-42, made by L1, holding a directory `ro` whose mode is
 * `mode`, read-only and searchable unless the caller names another, with a read-only file in it.
 */
async function readOnlyWorld(t, mode = 0o555) {
  const here = world(t);
  const first = await here.make(42);
  mkdirSync(join(first.path, 'ro'));
  writeFileSync(join(first.path, 'ro', 'file'), 'read-only\n');
  chmodSync(join(first.path, 'ro', 'file'), 0o444);
  chmodSync(join(first.path, 'ro'), mode);
  return { ...here, path: first.path };
}

// proves R-WORK-13
test('given card 42\'s own earlier workspace on rigger-42 holding a read-only directory with a read-only file in it, an attempt at card 42 makes a fresh workspace there holding no such file', async (t) => {
  const here = await readOnlyWorld(t);
  const made = await here.make(42);
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(existsSync(join(made.path, 'ro')), false);
});

// proves R-WORK-13
test('given card 42\'s own earlier workspace on rigger-42 holding a directory of mode 0444 with a read-only file in it, an attempt at card 42 makes a fresh workspace there holding no such directory', async (t) => {
  const here = await readOnlyWorld(t, 0o444);
  const made = await here.make(42);
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(existsSync(join(made.path, 'ro')), false);
});

// proves R-WORK-13
test('given card 42\'s own earlier workspace on rigger-42 holding a directory of mode 0000, an attempt at card 42 makes a fresh workspace there holding no such directory', async (t) => {
  const here = await readOnlyWorld(t, 0o000);
  const made = await here.make(42);
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(existsSync(join(made.path, 'ro')), false);
});

test('given card 42\'s own earlier workspace holding a hard link to a read-only file outside it, after an attempt at card 42 replaces the workspace, the file outside keeps its mode bits', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  const outside = join(here.directory, 'outside');
  writeFileSync(outside, 'not the workspace\'s\n');
  chmodSync(outside, 0o444);
  linkSync(outside, join(first.path, 'linked'));
  const mode = statSync(outside).mode;
  const made = await here.make(42);
  assert.equal(existsSync(join(made.path, 'linked')), false);
  assert.equal(statSync(outside).mode, mode);
});

test('given a removal that still fails after L1 made the card\'s workspace writable, forced by the test, the attempt fails naming the path and git\'s error, and the directory remains', async (t) => {
  const here = await readOnlyWorld(t);
  const stand = scratch(t);
  const refusal = 'fatal: the stand-in refuses to remove this worktree';
  // The stand-in records whether the read-only directory was writable and searchable when L1 asked
  // for the removal, which is what removing the file in it needs.
  fixture(stand, 'git', [
    'if [ "$1 $2" = "worktree remove" ]; then',
    '  for last; do :; done',
    '  if [ -w "$last/ro" ] && [ -x "$last/ro" ]; then echo writable > "$here/seen"; else echo read-only > "$here/seen"; fi',
    `  echo '${refusal}' >&2`,
    '  exit 128',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  const failure = await withFirstOnPath(stand, () => refusedNaming(here.make(42), here.path));
  assert.ok(failure.message.includes(refusal), failure.message);
  assert.equal(readFileSync(join(stand, 'seen'), 'utf8'), 'writable\n');
  assert.equal(readFileSync(join(here.path, 'ro', 'file'), 'utf8'), 'read-only\n');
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

test('given a sink that refuses workspace.made, makeWorkspace rejects with a code other than WORKSPACE_NOT_MADE, and the failure names workspace.made as unrecorded', async (t) => {
  const here = world(t);
  let failure;
  await here.make(42, { sink: refusing(here.sink, 'workspace.made') }).then(() => assert.fail('the attempt settled'), (thrown) => { failure = thrown; });
  assert.notEqual(failure.code, WORKSPACE_NOT_MADE, failure.stack);
  assert.equal(typeof failure.code, 'string', failure.stack);
  assert.match(failure.message, /workspace\.made/);
  assert.match(failure.message, /unrecorded/);
});

test('given a sink that refuses workspace.removed, makeWorkspace rejects with a code other than WORKSPACE_NOT_MADE, and the failure names workspace.removed as unrecorded', async (t) => {
  const here = world(t);
  await here.make(42);
  let failure;
  await here.make(42, { sink: refusing(here.sink, 'workspace.removed') }).then(() => assert.fail('the attempt settled'), (thrown) => { failure = thrown; });
  assert.notEqual(failure.code, WORKSPACE_NOT_MADE, failure.stack);
  assert.equal(typeof failure.code, 'string', failure.stack);
  assert.match(failure.message, /workspace\.removed/);
  assert.match(failure.message, /unrecorded/);
});

/**
 * A world whose card 42 workspace path, `root/rigger-42`, holds card 42's own linked worktree on
 * `rigger-42`, with a linked worktree of the repository on `owner-work` registered inside it at
 * `rigger-42/engine`, holding an uncommitted file, which L1 is handed as the repository.
 */
function nestedHandedWorld(t) {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(here.repository, path, 'rigger-42');
  const handed = worktreeAt(here.repository, join(path, 'engine'), 'owner-work');
  writeFileSync(join(handed, 'uncommitted'), 'the engine\'s own work\n');
  const state = () => ({ files: contents(handed), worktrees: worktreeList(here.repository) });
  return { ...here, path, handed, state, attempt: () => here.make(42, { repository: handed }) };
}

/** The real path of what git answers for `args` of `rev-parse --path-format=absolute`, asked in `path`. */
const revParsed = (path, ...args) => realpathSync(gitIn(path, 'rev-parse', '--path-format=absolute', ...args).trim());

// proves R-WORK-13, R-WORK-17
test('given card 42\'s own linked worktree on rigger-42 at its workspace path, with L1 handed as the repository a linked worktree registered at rigger-42/engine holding an uncommitted file, an attempt at card 42 fails naming the path, though the directory there meets every other condition', async (t) => {
  const here = nestedHandedWorld(t);
  const common = revParsed(here.repository, '--git-common-dir');
  // R-WORK-14 holds: the directory is a worktree of the repository, and not its main worktree.
  assert.equal(revParsed(here.path, '--show-toplevel'), realpathSync(here.path));
  assert.equal(revParsed(here.path, '--git-common-dir'), common);
  assert.notEqual(revParsed(here.path, '--git-dir'), common);
  // R-WORK-15 holds: it holds exactly card 42's line of work.
  assert.equal(branchOf(here.path), 'rigger-42');
  // R-WORK-16 holds: the handed worktree's own top level is the engine, not the card's directory.
  assert.equal(revParsed(here.handed, '--show-toplevel'), realpathSync(here.handed));
  assert.notEqual(revParsed(here.handed, '--show-toplevel'), realpathSync(here.path));
  // R-WORK-17 fails: another worktree of the repository, the handed one, lies inside it.
  assert.ok(worktreeList(here.repository).includes(`worktree ${realpathSync(here.handed)}\n`), worktreeList(here.repository));
  await refusedNaming(here.attempt(), here.path, 'WORKSPACE_REFUSED');
  // The failure is L1's refusal, not what is left once the engine went with the card's directory.
  assert.equal(existsSync(join(here.handed, 'uncommitted')), true);
});

// proves R-WORK-13, R-WORK-17
test('given L1 handed a linked worktree registered at rigger-42/engine inside card 42\'s own workspace, after the attempt at card 42 fails, its uncommitted file is byte-identical, and git worktree list --porcelain prints the same as before', async (t) => {
  const here = nestedHandedWorld(t);
  const before = here.state();
  await here.attempt().catch(() => {});
  assert.deepEqual(here.state(), before);
  assert.equal(readFileSync(join(here.handed, 'uncommitted'), 'utf8'), 'the engine\'s own work\n');
});

/** The mode bits of every file, directory and link under `directory`, by its path relative to it. */
function modes(directory) {
  const found = {};
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    found[relative(directory, path)] = lstatSync(path).mode;
  }
  return found;
}

/**
 * A world with the main working tree as the repository, card 42's own linked worktree on
 * `rigger-42` at its workspace path, and an owner's linked worktree on `owner` registered inside
 * it at `rigger-42/<at>`, holding an uncommitted file, a read-only one, and a read-only directory.
 */
function nestedOwnerWorld(t, at = 'owner') {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(here.root, { recursive: true });
  worktreeAt(here.repository, path, 'rigger-42');
  mkdirSync(dirname(join(path, at)), { recursive: true });
  const owner = worktreeAt(here.repository, join(path, at), 'owner');
  writeFileSync(join(owner, 'uncommitted'), 'the owner\'s work\n');
  writeFileSync(join(owner, 'read-only'), 'the owner\'s\n');
  chmodSync(join(owner, 'read-only'), 0o444);
  mkdirSync(join(owner, 'read-only-directory'));
  chmodSync(join(owner, 'read-only-directory'), 0o555);
  const state = () => ({ files: contents(owner), worktrees: worktreeList(here.repository) });
  return { ...here, path, owner, state };
}

// proves R-WORK-13, R-WORK-17
test('given the main worktree as the repository, and an owner\'s linked worktree registered at rigger-42/owner inside card 42\'s own workspace on rigger-42, holding an uncommitted file, an attempt at card 42 fails naming the path', async (t) => {
  const here = nestedOwnerWorld(t);
  const before = here.state();
  const mode = statSync(join(here.owner, 'read-only')).mode;
  const modesBefore = modes(here.path);
  await t.test('refusal', async () => {
    await refusedNaming(here.make(42), here.path, 'WORKSPACE_REFUSED');
  });
  await t.test('owner files and worktree list', () => {
    assert.deepEqual(here.state(), before);
    assert.equal(readFileSync(join(here.owner, 'uncommitted'), 'utf8'), 'the owner\'s work\n');
  });
  await t.test('mode bits across the workspace', () => {
    assert.equal(statSync(join(here.owner, 'read-only')).mode, mode);
    assert.deepEqual(modes(here.path), modesBefore);
  });
});

// proves R-WORK-13, R-WORK-17
test('given a worktree of the repository registered two directories deep inside card 42\'s own workspace, at rigger-42/a/b, an attempt at card 42 fails naming the path', async (t) => {
  const here = nestedOwnerWorld(t, join('a', 'b'));
  await refusedNaming(here.make(42), here.path, 'WORKSPACE_REFUSED');
  assert.equal(existsSync(join(here.owner, 'uncommitted')), true);
});

// proves R-WORK-13
test('given card 42\'s own workspace on rigger-42 holding a plain directory that is no worktree, node_modules, and no nested worktree, an attempt at card 42 replaces the workspace', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  mkdirSync(join(first.path, 'node_modules', 'left'), { recursive: true });
  writeFileSync(join(first.path, 'node_modules', 'left', 'index.js'), 'an earlier attempt\'s install\n');
  const made = await here.make(42);
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(existsSync(join(made.path, 'node_modules')), false);
});

/**
 * Card 42's own workspace on rigger-42, holding a symbolic link `owner` that points at an owner's
 * linked worktree elsewhere, on `owner`, holding an uncommitted file.
 */
async function linkedOwnerWorld(t) {
  const here = world(t);
  const first = await here.make(42);
  const owner = worktreeAt(here.repository, join(here.directory, 'elsewhere'), 'owner');
  writeFileSync(join(owner, 'uncommitted'), 'the owner\'s work\n');
  symlinkSync(owner, join(first.path, 'owner'));
  return { ...here, path: first.path, owner };
}

// proves R-WORK-13
test('given card 42\'s own workspace on rigger-42 holding a symbolic link that points at an owner\'s linked worktree elsewhere, holding an uncommitted file, an attempt at card 42 replaces card 42\'s workspace', async (t) => {
  const here = await linkedOwnerWorld(t);
  const made = await here.make(42);
  await t.test('replacement', () => {
    assert.equal(branchOf(made.path), 'rigger-42');
    assert.equal(existsSync(join(made.path, 'owner')), false);
  });
  await t.test('owner worktree, branch, bytes and registration', () => {
    assert.equal(branchOf(here.owner), 'owner');
    assert.equal(readFileSync(join(here.owner, 'uncommitted'), 'utf8'), 'the owner\'s work\n');
    assert.ok(worktreeList(here.repository).includes(`worktree ${realpathSync(here.owner)}\n`), worktreeList(here.repository));
  });
});

// proves R-WORK-13
test('given a registration inside card 42\'s own workspace whose directory is gone, which git worktree list --porcelain marks prunable, an attempt at card 42 replaces the workspace', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  const gone = worktreeAt(here.repository, join(first.path, 'gone'), 'gone');
  rmSync(gone, { recursive: true, force: true });
  const listed = worktreeList(here.repository).split('\n\n').find((record) => record.startsWith(`worktree ${realpathSync(first.path)}/gone\n`));
  assert.match(listed ?? '', /\nprunable /, worktreeList(here.repository));
  const made = await here.make(42);
  assert.equal(branchOf(made.path), 'rigger-42');
  assert.equal(realpathSync(made.path), realpathSync(first.path));
});

/** Asserts that `attempt` rejects with `EVENT_REFUSED`, and hands back its failure. */
async function refusedEvent(attempt) {
  let failure;
  await attempt.then(() => assert.fail('the attempt settled'), (thrown) => { failure = thrown; });
  assert.equal(failure.code, EVENT_REFUSED, failure.stack);
  assert.match(failure.message, /unrecorded/);
  return failure;
}

test('given a sink that refuses workspace.failed, making card 42\'s workspace rejects with the code a refused workspace event gives, and the failure names workspace.failed as unrecorded and the workspace failure\'s own reason', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  const failure = await refusedEvent(here.make(42, { sink: refusing(here.sink, 'workspace.failed') }));
  assert.match(failure.message, /workspace\.failed/);
  assert.ok(failure.message.includes(`${path} holds something that is not a workspace of the repository`), failure.message);
});

test('given a git stand-in that leaves a child during each git call, and a sink that refuses the L0 kill event for that child, making card 42\'s workspace rejects with the code a refused workspace event gives, and the failure names the kill event as unrecorded', async (t) => {
  const here = world(t);
  const stand = scratch(t);
  writeFileSync(join(stand, 'hold'), '');
  gitLeavingChild(stand);
  const failure = await withFirstOnPath(stand, () => refusedEvent(here.make(42, { sink: refusing(here.sink, 'survivor.killed') })));
  assert.match(failure.message, /survivor\.killed/);
  assert.ok(failure.unrecorded.some(({ event, pid }) => event === 'survivor.killed' && childrenIn(stand).includes(pid)), failure.message);
});

test('given a sink that refuses fetch.retried, making card 42\'s workspace rejects with the code a refused workspace event gives, and the failure names fetch.retried as unrecorded', async (t) => {
  const here = world(t);
  const stand = scratch(t);
  gitRacing(stand, 1);
  const failure = await withFirstOnPath(stand, () => refusedEvent(here.make(42, { sink: refusing(here.sink, 'fetch.retried') })));
  assert.equal(existsSync(join(stand, 'raced')), true);
  assert.match(failure.message, /fetch\.retried/);
  assert.deepEqual(failure.unrecorded.map(({ event }) => event), ['fetch.retried']);
});

// proves R-WORK-13, R-WORK-17
test('given a worktree of the repository registered at rigger-42/a/b inside card 42\'s own workspace, with a of mode 0000, an attempt at card 42 fails naming the path, and afterwards a\'s mode, the worktree\'s uncommitted file and git worktree list --porcelain are unchanged', async (t) => {
  const here = nestedOwnerWorld(t, join('a', 'b'));
  const between = join(here.path, 'a');
  chmodSync(between, 0o000);
  const before = { mode: statSync(between).mode, worktrees: worktreeList(here.repository) };
  const failure = await here.make(42).then(() => undefined, (thrown) => thrown);
  const after = existsSync(between) ? { mode: statSync(between).mode, worktrees: worktreeList(here.repository) } : 'gone';
  // Search permission back, so the test can read what the worktree holds.
  if (existsSync(between)) chmodSync(between, 0o755);
  assert.ok(failure !== undefined, 'the attempt made a workspace');
  assert.equal(failure.code, WORKSPACE_NOT_MADE, failure.stack);
  assert.ok(namesPath(failure.message, here.path), failure.message);
  assert.deepEqual(after, before);
  assert.equal(readFileSync(join(here.owner, 'uncommitted'), 'utf8'), 'the owner\'s work\n');
});

// proves R-WORK-13, R-WORK-17
test('given an owner\'s worktree registered inside card 42\'s own workspace through a spelling of its path in another case, on a volume that folds case, an attempt at card 42 fails naming the path, and afterwards the worktree\'s uncommitted file and git worktree list --porcelain are unchanged', async (t) => {
  const here = world(t);
  const first = await here.make(42);
  const variant = join(here.directory, 'Worktrees');
  if (!existsSync(variant)) {
    t.skip('this volume does not fold case, so no spelling in another case names card 42\'s workspace');
    return;
  }
  const owner = worktreeAt(here.repository, join(variant, 'rigger-42', 'owner'), 'owner');
  writeFileSync(join(owner, 'uncommitted'), 'the owner\'s work\n');
  // Git lists the worktree under the spelling it was added through, not the card's.
  assert.ok(worktreeList(here.repository).includes(`worktree ${join(realpathSync(here.directory), 'Worktrees', 'rigger-42', 'owner')}\n`), worktreeList(here.repository));
  const before = { files: contents(owner), worktrees: worktreeList(here.repository) };
  await refusedNaming(here.make(42), first.path, 'WORKSPACE_REFUSED');
  assert.deepEqual({ files: contents(owner), worktrees: worktreeList(here.repository) }, before);
  assert.equal(readFileSync(join(owner, 'uncommitted'), 'utf8'), 'the owner\'s work\n');
});

/**
 * Makes the root's directory on disk as `Worktrees`, so `here.root`, `…/worktrees`, names it in
 * another case, and hands back its path on disk where the volume folds case: where that other
 * spelling reaches the directory, and the directory lists it only as `Worktrees`. Where the volume
 * does not fold case, it skips the test, saying so, and hands back nothing.
 */
function foldedRoot(t, here) {
  const disk = join(here.directory, 'Worktrees');
  mkdirSync(disk);
  const names = readdirSync(here.directory);
  if (existsSync(here.root) && names.includes('Worktrees') && !names.includes('worktrees')) return disk;
  t.skip('this volume does not fold case, so no spelling in another case names the root');
  return undefined;
}

// proves R-WORK-3, R-WORK-10
test('given a root spelled in another case than its directory on disk, on a volume that folds case, a second make of card 42 under that same spelling removes the first workspace and makes card 42\'s workspace again, on rigger-42, at the main line\'s commit', async (t) => {
  const here = world(t);
  const disk = foldedRoot(t, here);
  if (disk === undefined) return;
  const first = await here.make(42);
  writeFileSync(join(first.path, 'left-behind'), 'the first attempt\'s work\n');
  const pushed = here.push('between the attempts');
  const second = await here.make(42);
  assert.equal(realpathSync.native(second.path), join(realpathSync.native(disk), 'rigger-42'));
  assert.equal(existsSync(join(second.path, 'left-behind')), false);
  assert.equal(branchOf(second.path), 'rigger-42');
  assert.equal(headOf(second.path), pushed);
  assert.equal(l1(here.events(), 42, 'workspace.removed').length, 1);
});

// proves R-WORK-3, R-WORK-10
test('given a root whose directory on disk is spelled Worktrees, on a volume that folds case, a first make of card 42 under the spelling worktrees and a second under WORKTREES replace the workspace, on rigger-42, at the main line\'s commit', async (t) => {
  const here = world(t);
  const disk = foldedRoot(t, here);
  if (disk === undefined) return;
  const first = await here.make(42);
  writeFileSync(join(first.path, 'left-behind'), 'the first attempt\'s work\n');
  const pushed = here.push('between the attempts');
  const second = await here.make(42, { root: join(here.directory, 'WORKTREES') });
  assert.equal(realpathSync.native(second.path), join(realpathSync.native(disk), 'rigger-42'));
  assert.equal(existsSync(join(second.path, 'left-behind')), false);
  assert.equal(branchOf(second.path), 'rigger-42');
  assert.equal(headOf(second.path), pushed);
  assert.equal(l1(here.events(), 42, 'workspace.removed').length, 1);
});

/**
 * What a refusal must leave unchanged in `here`'s repository and under `disk`, the root on disk:
 * every ref git holds, `refs/remotes` included, every object, git worktree list --porcelain, and,
 * as `held` reads them, everything under the repository's working tree, its `.git` included, and
 * under the root.
 */
function untouched(here, disk) {
  return {
    refs: gitIn(here.repository, 'for-each-ref'),
    objects: gitIn(here.repository, 'cat-file', '--batch-all-objects', '--batch-check'),
    worktrees: worktreeList(here.repository),
    repository: held(here.repository),
    root: held(disk),
  };
}

/**
 * `directory` itself and everything under it, each as its path relative to `directory`, its mode
 * bits and type as `lstat` reads them, and, for a file, the SHA-256 digest of its bytes, or, for a
 * symbolic link, where it points. A digest rather than the bytes keeps a failing comparison short.
 */
function held(directory) {
  const entry = (path) => {
    const stat = lstatSync(path);
    const what = stat.isFile() ? createHash('sha256').update(readFileSync(path)).digest('hex') : stat.isSymbolicLink() ? `-> ${readlinkSync(path)}` : '';
    return `${stat.mode.toString(8)} ${what}`;
  };
  const found = { '.': entry(directory) };
  for (const name of readdirSync(directory, { recursive: true })) found[name] = entry(join(directory, name));
  return found;
}

// proves R-WORK-13, R-WORK-14
test('given a root spelled in another case than its directory on disk, on a volume that folds case, and a plain directory holding a file at card 42\'s workspace path, an attempt at card 42 fails naming the path, and afterwards every ref, every object, git worktree list --porcelain and the files of the repository and the root are unchanged', async (t) => {
  const here = world(t);
  const disk = foldedRoot(t, here);
  if (disk === undefined) return;
  mkdirSync(join(disk, 'rigger-42'));
  writeFileSync(join(disk, 'rigger-42', 'kept'), 'not Rigger\'s\n');
  here.push('the main line moves on');
  const before = untouched(here, disk);
  await refusedNaming(here.make(42), join(here.root, 'rigger-42'), 'WORKSPACE_REFUSED');
  assert.deepEqual(untouched(here, disk), before);
  assert.equal(readFileSync(join(disk, 'rigger-42', 'kept'), 'utf8'), 'not Rigger\'s\n');
});

// proves R-WORK-13, R-WORK-15
test('given a root spelled in another case than its directory on disk, on a volume that folds case, and an owner\'s linked worktree on branch owner-42 at card 42\'s workspace path holding an uncommitted file, an attempt at card 42 fails naming the path and the branch, and afterwards every ref, every object, git worktree list --porcelain and the files of the repository and the root are unchanged', async (t) => {
  const here = world(t);
  const disk = foldedRoot(t, here);
  if (disk === undefined) return;
  const owner = worktreeAt(here.repository, join(disk, 'rigger-42'), 'owner-42');
  writeFileSync(join(owner, 'uncommitted'), 'the owner\'s work\n');
  here.push('the main line moves on');
  const before = untouched(here, disk);
  const failure = await refusedNaming(here.make(42), join(here.root, 'rigger-42'), 'WORKSPACE_REFUSED');
  assert.match(failure.message, /holding the branch owner-42/);
  assert.deepEqual(untouched(here, disk), before);
  assert.equal(readFileSync(join(owner, 'uncommitted'), 'utf8'), 'the owner\'s work\n');
});

// proves R-WORK-13, R-WORK-16
test('given a root spelled in another case than its directory on disk, on a volume that folds case, and L1 handed as the repository a linked worktree on rigger-42 at card 42\'s workspace path holding an uncommitted file, an attempt at card 42 fails naming the path, and afterwards every ref, every object, git worktree list --porcelain and the files of the repository and the root are unchanged', async (t) => {
  const here = world(t);
  const disk = foldedRoot(t, here);
  if (disk === undefined) return;
  const handed = worktreeAt(here.repository, join(disk, 'rigger-42'), 'rigger-42');
  writeFileSync(join(handed, 'uncommitted'), 'the engine\'s own work\n');
  here.push('the main line moves on');
  const before = untouched(here, disk);
  const failure = await refusedNaming(here.make(42, { repository: handed }), join(here.root, 'rigger-42'), 'WORKSPACE_REFUSED');
  assert.match(failure.message, /is the worktree L1 was handed/);
  assert.deepEqual(untouched(here, disk), before);
  assert.equal(readFileSync(join(handed, 'uncommitted'), 'utf8'), 'the engine\'s own work\n');
});

/**
 * A registration made through the root's spelling on disk at card 44's workspace path, on
 * rigger-44 and locked with `reason`, whose directory is gone, with the main line moved on since.
 */
function foldedStaleLock(t, reason) {
  const here = world(t);
  const disk = foldedRoot(t, here);
  if (disk === undefined) return undefined;
  worktreeAt(here.repository, join(disk, 'rigger-44'), 'rigger-44', '--lock', '--reason', reason);
  rmSync(join(disk, 'rigger-44'), { recursive: true, force: true });
  return { ...here, disk, pushed: here.push('the main line moves on') };
}

test('given a root spelled in another case than its directory on disk, on a volume that folds case, and a registration made through the disk\'s spelling at card 44\'s workspace path on rigger-44, whose directory is gone and which is locked with the reason git worktree add writes, an attempt at card 44 makes the workspace on rigger-44 at the main line\'s commit', async (t) => {
  const here = foldedStaleLock(t, ADDING);
  if (here === undefined) return;
  const made = await here.make(44);
  assert.equal(realpathSync.native(made.path), join(realpathSync.native(here.disk), 'rigger-44'));
  assert.equal(branchOf(made.path), 'rigger-44');
  assert.equal(headOf(made.path), here.pushed);
  assert.doesNotMatch(worktreeList(here.repository), /locked/);
});

test('given a root spelled in another case than its directory on disk, on a volume that folds case, and a registration made through the disk\'s spelling at card 44\'s workspace path on rigger-44, whose directory is gone and which is locked by a person, an attempt at card 44 fails naming the path and the reason, and afterwards every ref, every object, git worktree list --porcelain and the files of the repository and the root are unchanged', async (t) => {
  const here = foldedStaleLock(t, 'kept by a person');
  if (here === undefined) return;
  const before = untouched(here, here.disk);
  const failure = await refusedNaming(here.make(44), join(here.root, 'rigger-44'));
  assert.match(failure.message, /kept by a person/);
  assert.deepEqual(untouched(here, here.disk), before);
});

test('L1\'s workspace make for card 42 answers scratch, the absolute path <root>/scratch/rigger-42, beside path, and makes nothing there', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  assert.equal(made.scratch, join(here.root, 'scratch', 'rigger-42'));
  assert.equal(made.path, join(here.root, 'rigger-42'));
  assert.equal(existsSync(join(here.root, 'scratch')), false, 'the make created the scratch base');
});

test('L1\'s workspace make answers repository, the path of the repository it made from, beside scratch', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  assert.equal(made.repository, here.repository);
});

// proves R-WORK-35
test('removing a merged card clears its workspace, judge and scratch directories while leaving another root entry', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const head = here.push('head for a judge');
  const judge = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head, repository: here.repository, sink: here.sink });
  const scratch = await workspaceRemoval.makeScratch({ base: made.scratch, role: 'reviewer', card: 42, dispatch: 'd-5c7a7c40', repository: here.repository, sink: here.sink });
  const other = join(here.root, 'unrelated');
  mkdirSync(other);
  const before = here.events().length;

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink, record: here.events });

  for (const path of [made.path, judge.path, scratch, join(here.root, 'judges', 'rigger-42'), made.scratch]) assert.equal(existsSync(path), false, path);
  assert.deepEqual(readdirSync(here.root), ['judges', 'scratch', 'unrelated']);
  assert.equal(worktreeList(here.repository).includes(made.path), false);
  assert.equal(worktreeList(here.repository).includes(judge.main), false);
  assert.equal(worktreeList(here.repository).includes(judge.head), false);
  assert.equal(gitIn(here.repository, 'show-ref', '--verify', 'refs/heads/rigger-42').trim().length > 0, true);
  const events = here.events().slice(before).filter(({ layer }) => layer === 'L1');
  assert.deepEqual(events.map(({ event, path, role }) => ({ event, path, role })), [
    { event: 'workspace.removed', path: made.path, role: undefined },
    { event: 'workspace.removed', path: judge.path, role: 'reviewer' },
    { event: 'workspace.removed', path: join(here.root, 'judges', 'rigger-42'), role: undefined },
    { event: 'workspace.removed', path: scratch, role: 'reviewer' },
    { event: 'workspace.removed', path: made.scratch, role: undefined },
  ]);
});

// proves R-WORK-35
test('a person-locked card worktree is left with its lock and blocks the Done move', async (t) => {
  const here = world(t);
  mkdirSync(here.root);
  const path = worktreeAt(here.repository, join(here.root, 'rigger-42'), 'rigger-42', '--lock', '--reason', 'kept by a person');
  const before = worktreeList(here.repository);

  await assert.rejects(workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink }), /could not remove all directories/);

  assert.equal(worktreeList(here.repository), before);
  assert.equal(existsSync(path), true);
  assert.deepEqual(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.left').map(({ path: left, reason }) => ({ left, reason: reason.includes('kept by a person') })), [{ left: path, reason: true }]);
});

// proves R-WORK-35
test('a card workspace already gone has its stale unlocked registration pruned', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  rmSync(made.path, { recursive: true });
  assert.equal(worktreeList(here.repository).includes(made.path), true);

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(worktreeList(here.repository).includes(made.path), false);
  assert.deepEqual(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.removed'), []);
});

// proves R-WORK-35
test('a person-locked judge worktree is left with its lock and blocks the Done move', async (t) => {
  const here = world(t);
  const head = here.push('head for a judge');
  const judge = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head, repository: here.repository, sink: here.sink });
  lockWorktreeAt(here.repository, judge.main, 'kept by a person');
  const before = worktreeList(here.repository);

  await assert.rejects(workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink }), /could not remove all directories/);

  assert.equal(worktreeList(here.repository), before);
  assert.equal(existsSync(judge.path), true);
  assert.ok(here.events().some(({ layer, event, path, role }) => layer === 'L1' && event === 'workspace.left' && path === judge.path && role === 'reviewer'));
});

// proves R-WORK-35
test('a second removal pass changes nothing and records no removal event', async (t) => {
  const here = world(t);
  await here.make(42);
  const remove = () => workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  await remove();
  const afterFirst = { entries: readdirSync(here.root), list: worktreeList(here.repository), events: here.events() };

  const began = performance.now();
  await remove();

  const added = here.events().slice(afterFirst.events.length);
  // Registration, unlockedIfAdding's registration, two family listings, and prune with the listing it reads first are git calls.
  assert.equal(added.length, 6);
  const expected = added.map(({ ms }) => {
    assert.ok(typeof ms === 'number' && ms >= 0 && ms <= performance.now() - began);
    return { ts: '1970-01-01T00:00:00.000Z', run: 'r-test', layer: 'L0', card: 42, event: 'call.end', system: 'git', operation: 'worktree', outcome: 'ok', ms };
  });
  assert.deepEqual({ entries: readdirSync(here.root), list: worktreeList(here.repository), events: here.events() }, { ...afterFirst, events: [...afterFirst.events, ...expected] });
});

// proves R-WORK-35
test('a card with no directories can be removed without an event or a failure', async (t) => {
  const here = world(t);

  const began = performance.now();
  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(existsSync(here.root), false);
  const events = here.events();
  assert.equal(events.length, 6);
  assert.deepEqual(events, events.map(({ ms }) => {
    assert.ok(typeof ms === 'number' && ms >= 0 && ms <= performance.now() - began);
    return { ts: '1970-01-01T00:00:00.000Z', run: 'r-test', layer: 'L0', card: 42, event: 'call.end', system: 'git', operation: 'worktree', outcome: 'ok', ms };
  }));
});

// proves R-WORK-35
test('replace-rule refusals leave workspace, judge and scratch paths named without failing removal', async (t) => {
  const here = world(t);
  const workspace = join(here.root, 'rigger-42');
  const judge = join(here.root, 'judges', 'rigger-42', 'reviewer');
  const scratch = join(here.root, 'scratch', 'rigger-42', 'reviewer');
  const outside = join(here.directory, 'outside');
  mkdirSync(workspace, { recursive: true });
  mkdirSync(dirname(judge), { recursive: true });
  mkdirSync(dirname(scratch), { recursive: true });
  mkdirSync(outside);
  writeFileSync(join(outside, 'kept'), 'outside\n');
  symlinkSync(outside, judge);
  symlinkSync(outside, scratch);

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(existsSync(workspace), true);
  assert.equal(readlinkSync(judge), outside);
  assert.equal(readlinkSync(scratch), outside);
  assert.equal(readFileSync(join(outside, 'kept'), 'utf8'), 'outside\n');
  const left = here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.left');
  assert.deepEqual(left.map(({ path, role }) => ({ path, role })), [
    { path: workspace, role: undefined },
    { path: judge, role: 'reviewer' },
    { path: dirname(judge), role: undefined },
    { path: scratch, role: 'reviewer' },
    { path: dirname(scratch), role: undefined },
  ]);
  assert.ok(left.every(({ reason }) => typeof reason === 'string' && reason.length > 0));
  assert.equal(here.events().some(({ layer, event }) => layer === 'L1' && event === 'workspace.removed'), false);
});

// proves R-WORK-35
test('an unrecordable removal event rejects as EVENT_REFUSED and a later pass succeeds', async (t) => {
  const here = world(t);
  const made = await here.make(42);

  await assert.rejects(workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: refusing(here.sink, 'workspace.removed') }), (failure) => {
    assert.equal(failure.code, EVENT_REFUSED);
    assert.deepEqual(failure.unrecorded.map(({ event, path }) => ({ event, path })), [{ event: 'workspace.removed', path: made.path }]);
    return true;
  });
  assert.equal(existsSync(made.path), false);

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  assert.equal(worktreeList(here.repository).includes(made.path), false);
});

// proves R-WORK-35
test('a git removal that fails partway leaves the path named and a later pass removes it', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  writeFileSync(join(made.path, 'untracked'), 'work in progress\n');
  const stand = scratch(t);
  fixture(stand, 'git', [
    'if [ "$1" = worktree ] && [ "$2" = remove ]; then',
    '  for last do :; done',
    '  /bin/rm -f "$last/untracked"',
    '  echo "git removal stopped after one file" >&2',
    '  exit 1',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  await assert.rejects(withFirstOnPath(stand, () => workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink })), /could not remove all directories/);
  assert.equal(existsSync(join(made.path, 'untracked')), false);
  assert.equal(existsSync(made.path), true);
  assert.ok(here.events().some(({ layer, event, path }) => layer === 'L1' && event === 'workspace.left' && path === made.path));

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  assert.equal(existsSync(made.path), false);
  assert.equal(worktreeList(here.repository).includes(made.path), false);
});

// proves R-WORK-35
test('a merged card workspace is removed with uncommitted files and local commits', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  gitIn(made.path, 'commit', '--quiet', '--allow-empty', '-m', 'local work');
  const local = gitIn(made.path, 'rev-parse', 'HEAD').trim();
  writeFileSync(join(made.path, 'uncommitted'), 'not on the forge\n');

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(existsSync(made.path), false);
  assert.equal(gitIn(here.repository, 'rev-parse', 'refs/heads/rigger-42').trim(), local);
});

// proves R-WORK-35
test('a workspace path linked to its card worktree removes both the worktree and the link', async (t) => {
  const here = world(t);
  mkdirSync(here.root);
  const path = join(here.root, 'rigger-42');
  const tree = worktreeAt(here.repository, join(here.directory, 'linked-worktree'), 'rigger-42');
  symlinkSync(tree, path);

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(existsSync(path), false);
  assert.equal(existsSync(tree), false);
  assert.equal(worktreeList(here.repository).includes(tree), false);
  assert.deepEqual(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.removed').map(({ path: removed }) => removed), [tree]);
});

// proves R-WORK-35
test('a gone card worktree with a person lock keeps its registration and blocks Done', async (t) => {
  const here = staleLockWorld(t, 'rigger-44', 'kept by a person');
  const before = worktreeList(here.repository);

  await assert.rejects(workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 44, repository: here.repository, sink: here.sink }), /could not remove all directories/);

  assert.equal(existsSync(here.path), false);
  assert.equal(worktreeList(here.repository), before);
  assert.ok(here.events().some(({ layer, event, path }) => layer === 'L1' && event === 'workspace.left' && path === here.path));
});

// proves R-WORK-35
test('gone judge worktrees are pruned and their empty topic directory is removed', async (t) => {
  const here = world(t);
  const head = here.push('head for a judge');
  const judge = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head, repository: here.repository, sink: here.sink });
  rmSync(judge.path, { recursive: true });
  assert.equal(worktreeList(here.repository).includes(judge.main), true);

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(existsSync(dirname(judge.path)), false);
  assert.equal(worktreeList(here.repository).includes(judge.main), false);
  assert.equal(worktreeList(here.repository).includes(judge.head), false);
});

// proves R-WORK-35
test('a gone judge worktree with a person lock stays registered and blocks Done', async (t) => {
  const here = world(t);
  const head = here.push('head for a judge');
  const judge = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head, repository: here.repository, sink: here.sink });
  lockWorktreeAt(here.repository, judge.main, 'kept by a person');
  rmSync(judge.path, { recursive: true });

  await assert.rejects(workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink }), /could not remove all directories/);

  assert.match(worktreeList(here.repository), /locked kept by a person/);
  assert.ok(here.events().some(({ layer, event, path, role }) => layer === 'L1' && event === 'workspace.left' && path === judge.main && role === 'reviewer'));
});

// proves R-WORK-35
test('a gone judge worktree locked by an interrupted add is unlocked and pruned', async (t) => {
  const here = world(t);
  const head = here.push('head for a judge');
  const judge = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head, repository: here.repository, sink: here.sink });
  lockWorktreeAt(here.repository, judge.main, ADDING);
  rmSync(judge.path, { recursive: true });

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(worktreeList(here.repository).includes(judge.main), false);
  assert.equal(worktreeList(here.repository).includes(judge.head), false);
});

/** Card 42's directories a merged card's removal unlocks, each where it lies, and what `git worktree add` is given to make it. */
const REMOVED = [
  { what: 'workspace', at: 'rigger-42', args: ['-b', 'rigger-42'] },
  { what: 'workspace under a topic ps prints another way', at: REWRITTEN.replace('{number}', '42'), args: ['-b', REWRITTEN.replace('{number}', '42')], topic: REWRITTEN, liveOnly: true },
  { what: 'judge\'s main', at: 'judges/rigger-42/reviewer/main', args: ['--detach'] },
  { what: 'escalation role\'s main', at: 'escalations/rigger-42/pm/main', args: ['--detach'] },
];

for (const { what, at, args, topic = 'rigger-{number}', liveOnly = false } of REMOVED) {
  test(`given a live git worktree add of a merged card's ${what}, started from the repository, the removal of its directories fails, naming it, and leaves the lock, the directory and its files as they were`, async (t) => {
    const here = untimedWorld(t);
    const path = join(here.root, at);
    await heldWorktreeAdd(t, here.repository, [...args, path]);
    if (at.startsWith('judges')) startRecorded(here.sink, dirname(path));
    const state = () => ({ listed: worktreeList(here.repository), files: contents(path) });
    const before = state();
    assert.ok(before.listed.includes(`\nlocked ${ADDING}`), before.listed);

    await assert.rejects(workspaceRemoval.removeCardDirectories({ root: here.root, topic, card: 42, repository: here.repository, sink: here.sink, record: here.events }), /could not remove all directories/);

    assert.deepEqual(state(), before);
    assert.ok(here.events().some(({ event, path: left, reason }) => event === 'workspace.left' && path.startsWith(left) && reason.includes('is a live one')));
  });

  for (const gone of liveOnly ? [] : [false, true]) {
    test(`given a merged card's ${what}, its directory ${gone ? 'gone' : 'there'}, locked with the reason git worktree add writes, and a read of the processes that fails, the removal of its directories fails and leaves the lock`, async (t) => {
      const here = untimedWorld(t);
      const path = join(here.root, at);
      const lock = ['--lock', '--reason', ADDING];
      if (args[0] === '-b') worktreeAt(here.repository, path, args[1], ...lock);
      else detachedWorktreeAt(here.repository, path, headOf(here.repository), ...lock);
      if (at.startsWith('judges')) startRecorded(here.sink, dirname(path));
      if (gone) rmSync(join(here.root, at.split('/')[0]), { recursive: true });
      const before = worktreeList(here.repository);

      await assert.rejects(workspaceRemoval.removeCardDirectories({ host: unreadableProcessTable(), root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink, record: here.events }), /could not remove all directories/);

      assert.equal(worktreeList(here.repository), before);
      assert.equal(existsSync(path), !gone);
    });
  }
}

// proves R-WORK-35
test('a topic directory or its parent reached through a symbolic link is left and named', async (t) => {
  const here = world(t);
  mkdirSync(here.root);
  const outsideJudges = join(here.directory, 'outside-judges');
  const outsideScratch = join(here.directory, 'outside-scratch');
  mkdirSync(join(outsideJudges, 'rigger-42'), { recursive: true });
  mkdirSync(outsideScratch);
  symlinkSync(outsideJudges, join(here.root, 'judges'));
  mkdirSync(join(here.root, 'scratch'));
  symlinkSync(outsideScratch, join(here.root, 'scratch', 'rigger-42'));

  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });

  assert.equal(existsSync(join(outsideJudges, 'rigger-42')), true);
  assert.equal(existsSync(outsideScratch), true);
  assert.deepEqual(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.left').map(({ path }) => path), [
    join(here.root, 'judges', 'rigger-42'), join(here.root, 'scratch', 'rigger-42'),
  ]);
});

// proves R-WORK-35
test('a refused workspace.left record stops removal with the refused path unchanged', async (t) => {
  const here = world(t);
  const path = join(here.root, 'rigger-42');
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'kept'), 'keep\n');

  await assert.rejects(workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: refusing(here.sink, 'workspace.left') }), (failure) => {
    assert.equal(failure.code, EVENT_REFUSED);
    assert.equal(failure.unrecorded[0].path, path);
    return true;
  });

  assert.equal(readFileSync(join(path, 'kept'), 'utf8'), 'keep\n');
});

// proves R-WORK-35
test('a failed git replace-rule check leaves the workspace named and Review until a later pull removes it', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const built = mergedRemoval(here);
  const before = contents(made.path);
  const stand = scratch(t);
  fixture(stand, 'git', [
    'if [ "$1" = worktree ] && [ "$2" = list ] && [ ! -e "$here/failed" ]; then',
    '  : > "$here/failed"',
    '  echo "registration read failed" >&2',
    '  exit 1',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  await assert.rejects(withFirstOnPath(stand, () => built.loop.pull()));

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
  assert.deepEqual(contents(made.path), before);
  assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === made.path && reason.includes('registration read failed')));
  await built.loop.pull();
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.equal(existsSync(made.path), false);
});

// proves R-WORK-35
test('a git replace-rule check that times out leaves Review and is retried by a later pull', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const options = { timeout: OUTLIVED };
  const built = mergedRemoval(here, options);
  const stand = holding(t);
  fixture(stand, 'git', [
    'if [ "$1" = worktree ] && [ "$2" = list ] && [ ! -e "$here/failed" ]; then',
    '  : > "$here/failed"',
    '  exec /usr/bin/tail -f "$here/hold"',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  await assert.rejects(withFirstOnPath(stand, () => built.loop.pull()));

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
  assert.equal(existsSync(made.path), true);
  assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === made.path && /past its timeout/.test(reason)));
  options.timeout = undefined;
  await built.loop.pull();
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.equal(existsSync(made.path), false);
});

// proves R-WORK-35
test('a filesystem replace-rule check that cannot read a topic leaves Review until a later pull retries', async (t) => {
  const here = world(t);
  const base = join(here.root, 'scratch', 'rigger-42');
  mkdirSync(join(base, 'reviewer'), { recursive: true });
  writeFileSync(join(base, 'reviewer', 'kept'), 'keep\n');
  const before = contents(base);
  const built = mergedRemoval(here);
  chmodSync(base, 0o000);
  try {
    await assert.rejects(built.loop.pull());
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === base && /permission denied/i.test(reason)));
  } finally {
    chmodSync(base, 0o755);
  }
  assert.deepEqual(contents(base), before);
  await built.loop.pull();
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.equal(existsSync(base), false);
});

// proves R-WORK-35
test('a refused topic workspace.removed rejects as EVENT_REFUSED and records no false workspace.left', async (t) => {
  for (const kind of ['judges', 'scratch']) {
    const here = world(t);
    const base = join(here.root, kind, 'rigger-42');
    mkdirSync(base, { recursive: true });
    const sink = { emitter: (context) => {
      const emitter = here.sink.emitter(context);
      return { emit: (event, fields) => {
        if (context.layer === 'L1' && event === 'workspace.removed' && fields.path === base) throw new Error('topic record refused');
        emitter.emit(event, fields);
      } };
    } };

    const failure = await refusedEvent(workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink }));

    assert.equal(existsSync(base), false);
    assert.deepEqual(failure.unrecorded.map(({ event, path }) => ({ event, path })), [{ event: 'workspace.removed', path: base }]);
    assert.equal(here.events().some(({ event, path }) => event === 'workspace.left' && path === base), false);
    await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  }
});

// proves R-WORK-35
test('a failed git worktree recognition check keeps the merged card in Review rather than treating it as refused', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const built = mergedRemoval(here);
  const before = contents(made.path);
  const stand = scratch(t);
  fixture(stand, 'git', [
    'if [ "$1" = -C ] && [ ! -e "$here/failed" ]; then',
    '  : > "$here/failed"',
    '  echo "worktree recognition failed" >&2',
    '  exit 1',
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  await assert.rejects(withFirstOnPath(stand, () => built.loop.pull()));

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
  assert.deepEqual(contents(made.path), before);
  assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === made.path && reason.includes('worktree recognition failed')));
  await built.loop.pull();
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
});

/** A scratch refusal keeps its complete contents and registrations and names the role path. */
async function scratchLeft(here, path) {
  const before = { files: contents(path), trees: worktreeList(here.repository) };
  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  assert.equal(existsSync(path), true, 'the refused scratch path was removed');
  assert.deepEqual({ files: contents(path), trees: worktreeList(here.repository) }, before);
  assert.ok(here.events().some(({ event, path: left, role, reason }) => event === 'workspace.left' && left === path && role === 'reviewer' && reason.length > 0));
  assert.equal(here.events().some(({ event, path: removed }) => event === 'workspace.removed' && removed === path), false);
}

// proves R-WORK-35
test('merged-card removal leaves a scratch directory in a checkout unchanged and names it', async (t) => {
  const here = world(t);
  const path = join(here.root, 'scratch', 'rigger-42', 'reviewer');
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'kept'), 'keep\n');
  writeFileSync(join(here.root, '.git'), 'checkout marker\n');
  await scratchLeft(here, path);
  assert.equal(readFileSync(join(here.root, '.git'), 'utf8'), 'checkout marker\n');
});

// proves R-WORK-35
test('merged-card removal leaves a scratch directory holding another repository checkout unchanged and names it', async (t) => {
  const here = world(t);
  const path = join(here.root, 'scratch', 'rigger-42', 'reviewer');
  repositoryAt(join(path, 'nested'), { kept: 'keep\n' });
  await scratchLeft(here, path);
});

// proves R-WORK-35
test('merged-card removal leaves scratch at, inside or holding a registered worktree with its git entry moved aside', async (t) => {
  for (const position of ['above', 'at', 'inside']) {
    const here = world(t);
    const path = join(here.root, 'scratch', 'rigger-42', 'reviewer');
    const tree = worktreeAt(here.repository, position === 'above' ? here.root : position === 'at' ? path : join(path, 'nested'), 'held');
    lockWorktreeAt(here.repository, tree, 'kept by a person');
    renameSync(join(tree, '.git'), join(here.directory, 'git-entry'));
    mkdirSync(path, { recursive: true });
    writeFileSync(join(path, 'kept'), 'keep\n');
    const branch = branchAt(here.repository, 'held');
    await scratchLeft(here, path);
    assert.equal(branchAt(here.repository, 'held'), branch);
  }
});

// proves R-WORK-35
test('real merged-card removal tries later directories after one fails and names every path remaining', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const head = here.push('judge head');
  const alpha = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'alpha', head, repository: here.repository, sink: here.sink });
  const beta = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'beta', head, repository: here.repository, sink: here.sink });
  const alphaScratch = join(made.scratch, 'alpha');
  const betaScratch = join(made.scratch, 'beta');
  mkdirSync(alphaScratch, { recursive: true });
  writeFileSync(join(alphaScratch, 'output'), 'remove\n');
  writeFileSync(betaScratch, 'keep the refused file\n');
  const before = contents(alpha.path);
  const built = mergedRemoval(here);
  const stand = scratch(t);
  fixture(stand, 'git', [
    'if [ "$1" = worktree ] && [ "$2" = remove ]; then',
    '  for last do :; done',
    `  if [ "\${last%/*}" = '${alpha.path}' ]; then echo 'judge removal failed' >&2; exit 1; fi`,
    'fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  const beforeEvents = here.events().length;

  await assert.rejects(withFirstOnPath(stand, () => built.loop.pull()));

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
  assert.equal(existsSync(made.path), false);
  assert.equal(existsSync(beta.path), false, 'the later judge was not tried');
  assert.equal(existsSync(alphaScratch), false, 'the later scratch directory was not tried');
  assert.deepEqual(contents(alpha.path), before);
  assert.equal(readFileSync(betaScratch, 'utf8'), 'keep the refused file\n');
  const remaining = [alpha.path, dirname(alpha.path), betaScratch, made.scratch];
  const left = here.events().slice(beforeEvents).filter(({ event }) => event === 'workspace.left');
  assert.deepEqual(left.map(({ path }) => path), remaining);
  assert.ok(left.every(({ reason }) => typeof reason === 'string' && reason.length > 0));
  await built.loop.pull();
  assert.equal(existsSync(alpha.path), false);
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
});

// proves R-WORK-35
test('a workspace whose git entry outlives its registration is left named and reaches Done on the first of two pulls', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const admin = gitIn(made.path, 'rev-parse', '--absolute-git-dir').trim();
  rmSync(admin, { recursive: true });
  assert.equal(existsSync(join(made.path, '.git')), true);
  const answer = spawnSync(GIT, ['-C', made.path, 'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir'], { encoding: 'utf8', env: gitEnvironment() });
  // Git words its diagnostic for this state differently by version (2.55 and 2.56 differ) and
  // by locale, so nothing here reads it; the run records it beside the selected git and gitfile.
  const gitFile = readFileSync(join(made.path, '.git'), 'utf8');
  const named = resolve(made.path, /^gitdir: (.+)$/m.exec(gitFile)?.[1] ?? '');
  const { LANG, LC_ALL, LC_MESSAGES, LANGUAGE } = gitEnvironment();
  t.diagnostic(`git ${GIT}: ${spawnSync(GIT, ['--version'], { encoding: 'utf8', env: gitEnvironment() }).stdout.trim()}; locale ${JSON.stringify({ LANG, LC_ALL, LC_MESSAGES, LANGUAGE })}`);
  t.diagnostic(`.git ${JSON.stringify(gitFile)}; its target ${named} exists: ${existsSync(named)}`);
  t.diagnostic(`answer status ${answer.status}; stderr ${JSON.stringify(answer.stderr)}`);
  assert.equal(answer.status, 128);
  assert.equal(existsSync(named), false, `the .git entry names ${named}, which is still there`);
  const before = { files: held(made.path), trees: worktreeList(here.repository), branch: branchAt(here.repository, 'rigger-42') };
  assert.equal(before.trees.includes(made.path), false);
  const built = mergedRemoval(here);
  const beforeEvents = here.events().length;
  const outcomes = [];
  const columns = [];

  for (let pass = 0; pass < 2; pass += 1) {
    outcomes.push(await built.loop.pull().then(() => undefined, (failure) => failure.message));
    columns.push(await columnsOf(built.fake));
  }

  assert.deepEqual(outcomes, [undefined, undefined]);
  assert.deepEqual(columns, [{ 42: COLUMNS.done }, { 42: COLUMNS.done }]);
  assert.deepEqual({ files: held(made.path), trees: worktreeList(here.repository), branch: branchAt(here.repository, 'rigger-42') }, before);
  const events = here.events().slice(beforeEvents).filter(({ layer }) => layer === 'L1');
  assert.deepEqual(events.map(({ event, path }) => ({ event, path })), [{ event: 'workspace.left', path: made.path }]);
  assert.match(events[0].reason, /not a workspace of the repository/);
});

// proves R-WORK-35
test('a filesystem answer that a scratch path is not a directory leaves it unchanged and named without holding Done back', async (t) => {
  const here = world(t);
  const path = join(here.root, 'scratch', 'rigger-42', 'reviewer');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, 'keep the file\n', { mode: 0o444 });
  const before = { files: held(here.root), trees: worktreeList(here.repository) };
  const built = mergedRemoval(here);

  await assert.doesNotReject(built.loop.pull());

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.deepEqual({ files: held(here.root), trees: worktreeList(here.repository) }, before);
  const events = here.events().filter(({ layer }) => layer === 'L1');
  assert.deepEqual(events.map(({ event, path, role }) => ({ event, path, role })), [
    { event: 'workspace.left', path, role: 'reviewer' },
    { event: 'workspace.left', path: dirname(path), role: undefined },
  ]);
  assert.match(events[0].reason, /not a directory/);
  assert.match(events[1].reason, /not empty/);
});

// proves R-WORK-35
test('an unreadable worktree administrative directory keeps Review until a later pull can remove it', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const admin = gitIn(made.path, 'rev-parse', '--absolute-git-dir').trim();
  const mode = statSync(admin).mode & 0o777;
  const before = { files: held(made.path), trees: worktreeList(here.repository), branch: branchAt(here.repository, 'rigger-42') };
  const built = mergedRemoval(here);
  const beforeEvents = here.events().length;
  chmodSync(admin, 0o000);

  try {
    await assert.rejects(built.loop.pull());
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.equal(lstatSync(admin).isDirectory(), true);
    assert.equal(lstatSync(admin).mode & 0o777, 0);
    const left = here.events().slice(beforeEvents).filter(({ event, path }) => event === 'workspace.left' && path === made.path);
    assert.equal(left.length, 1);
    assert.match(left[0].reason, /exited 128/);
  } finally {
    chmodSync(admin, mode);
  }

  assert.deepEqual({ files: held(made.path), trees: worktreeList(here.repository), branch: branchAt(here.repository, 'rigger-42') }, before);
  await built.loop.pull();
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.equal(existsSync(made.path), false);
  assert.equal(worktreeList(here.repository).includes(made.path), false);
});

/** A role directory containing the named real detached worktrees of this fixture repository. */
function escalationRole(here, role, names, number = 42) {
  const path = join(here.root, 'escalations', `rigger-${number}`, role);
  mkdirSync(path, { recursive: true });
  const trees = names.map((name) => detachedWorktreeAt(here.repository, join(path, name), headOf(here.repository)));
  return { path, trees, role };
}

// proves R-WORK-35
test('merged-card removal clears every eligible escalation role layout and retains other cards and the local branch', async (t) => {
  const here = world(t);
  await here.make(42);
  const branch = branchAt(here.repository, 'rigger-42');
  const roles = [
    escalationRole(here, 'empty', []),
    escalationRole(here, 'single', ['main']),
    escalationRole(here, 'pair', ['main', 'head']),
    escalationRole(here, 'several', ['alpha', 'beta', 'gamma', 'delta']),
  ];
  for (const { trees } of roles) for (const tree of trees) writeFileSync(join(tree, 'uncommitted'), 'an earlier role attempt\n');
  const other = escalationRole(here, 'other', ['main'], 43);
  const otherBefore = held(other.path);
  const unrelated = join(here.root, 'unrelated');
  writeFileSync(unrelated, 'retain this existing root entry\n');
  const built = mergedRemoval(here);

  await built.loop.pull();

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  for (const { path, trees, role: expectedRole } of roles) {
    assert.equal(existsSync(path), false, path);
    for (const tree of trees) assert.equal(worktreeList(here.repository).includes(tree), false, tree);
    assert.ok(here.events().some(({ event, path: removed, role }) => event === 'workspace.removed' && removed === path && role === expectedRole));
  }
  const base = join(here.root, 'escalations', 'rigger-42');
  assert.equal(existsSync(base), false);
  assert.equal(lstatSync(dirname(base)).isDirectory(), true);
  assert.ok(here.events().some(({ event, path }) => event === 'workspace.removed' && path === base));
  assert.deepEqual(held(other.path), otherBefore);
  assert.equal(readFileSync(unrelated, 'utf8'), 'retain this existing root entry\n');
  assert.equal(branchAt(here.repository, 'rigger-42'), branch);
  const beforeRepeat = here.events().filter(({ layer }) => layer === 'L1');
  await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
  assert.deepEqual(here.events().filter(({ layer }) => layer === 'L1'), beforeRepeat);
  assert.deepEqual(held(other.path), otherBefore);
});

// proves R-WORK-35
test('a gone person-locked escalation registration blocks Done while other eligible roles are removed', async (t) => {
  for (const role of ['a-person', 'z-person']) {
    const here = world(t);
    const kept = escalationRole(here, role, ['main']);
    const eligible = escalationRole(here, 'middle', ['main']);
    lockWorktreeAt(here.repository, kept.trees[0], 'kept by a person');
    rmSync(kept.path, { recursive: true });
    const built = mergedRemoval(here);

    await assert.rejects(built.loop.pull());

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.equal(existsSync(eligible.path), false);
    assert.equal(existsSync(kept.path), false);
    assert.ok(worktreeList(here.repository).includes(kept.trees[0]));
    assert.match(worktreeList(here.repository), /locked kept by a person/);
    assert.ok(here.events().some(({ event, path, role: named, reason }) => event === 'workspace.left' && path === kept.trees[0] && named === role && reason.includes('kept by a person')));
    unlockWorktreeAt(here.repository, kept.trees[0]);
    await built.loop.pull();
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(worktreeList(here.repository).includes(kept.trees[0]), false);
  }
});

// proves R-WORK-35
test('escalation removal leaves files and symbolic links at each hierarchy level without withholding Done', async (t) => {
  for (const level of ['root', 'topic', 'role']) for (const shape of ['file', 'link', 'dangling-link']) {
    const here = world(t);
    const before = join(here.root, 'judges', 'rigger-42', 'before');
    const after = join(here.root, 'scratch', 'rigger-42', 'after');
    mkdirSync(before, { recursive: true });
    mkdirSync(after, { recursive: true });
    writeFileSync(join(after, 'output'), 'eligible scratch output\n');
    const parent = join(here.root, 'escalations');
    const base = join(parent, 'rigger-42');
    const path = level === 'root' ? parent : level === 'topic' ? base : join(base, 'reviewer');
    mkdirSync(dirname(path), { recursive: true });
    const outside = join(here.directory, 'outside');
    mkdirSync(join(outside, 'rigger-42', 'reviewer'), { recursive: true });
    writeFileSync(join(outside, 'rigger-42', 'reviewer', 'kept'), 'retain the link target\n');
    const target = shape === 'dangling-link' ? join(outside, 'absent') : outside;
    if (shape === 'file') writeFileSync(path, 'retain this file\n', { mode: 0o444 });
    else symlinkSync(target, path);
    const mode = lstatSync(path).mode;
    const outsideBefore = held(outside);
    const built = mergedRemoval(here);

    await assert.doesNotReject(built.loop.pull().catch((failure) => {
      t.diagnostic(JSON.stringify(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.left')));
      throw failure;
    }), `${level} ${shape}`);

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(lstatSync(path).mode, mode);
    if (shape === 'file') assert.equal(readFileSync(path, 'utf8'), 'retain this file\n');
    else assert.equal(readlinkSync(path), target);
    assert.deepEqual(held(outside), outsideBefore);
    assert.equal(existsSync(before), false, `${level} ${shape}: earlier eligible role`);
    assert.equal(existsSync(after), false, `${level} ${shape}: later eligible role`);
    const named = level === 'role' ? path : base;
    assert.ok(here.events().some(({ event, path: left, reason }) => event === 'workspace.left' && left === named && namesPath(reason, path)), `${level} ${shape}: refused path was not named: ${JSON.stringify(here.events().filter(({ event }) => event === 'workspace.left').map(({ reason }) => reason))}`);
    assert.equal(here.events().some(({ event, path: removed }) => event === 'workspace.removed' && removed === path), false);
  }
});

// proves R-WORK-35
test('escalation replacement refusals preserve each guarded role before or after an eligible role', async (t) => {
  for (const cell of ['main-checkout', 'other-repository', 'attached', 'extra-content', 'nested-worktree']) for (const role of ['a-refused', 'z-refused']) {
    const here = world(t);
    const path = join(here.root, 'escalations', 'rigger-42', role);
    mkdirSync(path, { recursive: true });
    if (cell === 'main-checkout') {
      const moved = join(path, 'main');
      renameSync(here.repository, moved);
      here.repository = moved;
    } else if (cell === 'other-repository') {
      repositoryAt(join(path, 'main'), { kept: 'another repository\n' });
    } else if (cell === 'attached') {
      worktreeAt(here.repository, join(path, 'main'), 'held');
    } else if (cell === 'extra-content') {
      writeFileSync(join(path, 'kept'), 'plain content is not a worktree\n');
    } else {
      const tree = detachedWorktreeAt(here.repository, join(path, 'main'), headOf(here.repository));
      detachedWorktreeAt(here.repository, join(tree, 'nested'), headOf(here.repository));
    }
    const eligible = escalationRole(here, 'middle', ['main']);
    const leaving = cell === 'main-checkout' ? ['main/.git/worktrees'] : [];
    const before = contents(path, leaving);
    const mode = lstatSync(path).mode;
    const branch = branchAt(here.repository, 'held');
    const built = mergedRemoval(here);

    await assert.doesNotReject(built.loop.pull(), `${cell} ${role}`);

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.deepEqual(contents(path, leaving), before, `${cell} ${role}`);
    assert.equal(lstatSync(path).mode, mode);
    assert.equal(branchAt(here.repository, 'held'), branch);
    assert.equal(existsSync(eligible.path), false, `${cell} ${role}: eligible role was not tried`);
    assert.ok(here.events().some(({ event, path: left, role: named, reason }) => event === 'workspace.left' && left === path && named === role && namesPath(reason, path)), `${cell} ${role}: no named refusal: ${JSON.stringify(here.events().filter(({ event }) => event === 'workspace.left').map(({ reason }) => reason))}`);
    assert.equal(here.events().some(({ event, path: removed }) => event === 'workspace.removed' && removed === path), false);
  }
});

// proves R-WORK-35
test('a present person-locked escalation role keeps every tree and its lock while other roles finish', async (t) => {
  for (const role of ['a-person', 'z-person']) {
    const here = world(t);
    const kept = escalationRole(here, role, ['main', 'head']);
    lockWorktreeAt(here.repository, kept.trees[0], 'kept by a person');
    const eligible = escalationRole(here, 'middle', ['main']);
    const before = held(kept.path);
    const built = mergedRemoval(here);

    await assert.rejects(built.loop.pull());

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.deepEqual(held(kept.path), before);
    assert.match(worktreeList(here.repository), /locked kept by a person/);
    for (const tree of kept.trees) assert.ok(worktreeList(here.repository).includes(tree));
    assert.equal(existsSync(eligible.path), false);
    assert.ok(here.events().some(({ event, path, role: named, reason }) => event === 'workspace.left' && path === kept.path && named === role && reason.includes('kept by a person')));
    unlockWorktreeAt(here.repository, kept.trees[0]);
    await built.loop.pull();
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(existsSync(kept.path), false);
  }
});

// proves R-WORK-35
test('escalation removal prunes stale registrations and unlocks only initializing locks across absent parents', async (t) => {
  for (const state of ['present', 'role-gone', 'topic-gone', 'parent-gone']) for (const locked of [false, true]) {
    const here = world(t);
    const made = escalationRole(here, 'reviewer', ['main', 'head']);
    if (locked) lockWorktreeAt(here.repository, made.trees[0], ADDING);
    if (state !== 'present') rmSync(state === 'role-gone' ? made.path : state === 'topic-gone' ? dirname(made.path) : dirname(dirname(made.path)), { recursive: true });
    for (const tree of made.trees) assert.ok(worktreeList(here.repository).includes(tree));
    const built = mergedRemoval(here);

    await assert.doesNotReject(built.loop.pull(), `${state} initializing=${locked}`);

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(existsSync(made.path), false);
    for (const tree of made.trees) assert.equal(worktreeList(here.repository).includes(tree), false, tree);
    if (state !== 'present') assert.equal(here.events().some(({ event, path }) => event === 'workspace.removed' && path === made.path), false);
    const beforeRepeat = here.events().filter(({ layer }) => layer === 'L1');
    await workspaceRemoval.removeCardDirectories({ root: here.root, topic: 'rigger-{number}', card: 42, repository: here.repository, sink: here.sink });
    assert.deepEqual(here.events().filter(({ layer }) => layer === 'L1'), beforeRepeat);
  }
});

// proves R-WORK-35
test('an escalation role containing initializing and person locks preserves both until the person unlocks', async (t) => {
  for (const role of ['a-person', 'z-person']) {
    const here = world(t);
    const kept = escalationRole(here, role, ['a-own', 'z-person']);
    lockWorktreeAt(here.repository, kept.trees[0], ADDING);
    lockWorktreeAt(here.repository, kept.trees[1], 'kept by a person');
    const eligible = escalationRole(here, 'middle', ['main']);
    const before = held(kept.path);
    const built = mergedRemoval(here);

    await assert.rejects(built.loop.pull());

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.deepEqual(held(kept.path), before);
    assert.match(worktreeList(here.repository), /locked initializing/);
    assert.match(worktreeList(here.repository), /locked kept by a person/);
    assert.equal(existsSync(eligible.path), false);
    unlockWorktreeAt(here.repository, kept.trees[1]);
    await built.loop.pull();
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    for (const tree of kept.trees) assert.equal(worktreeList(here.repository).includes(tree), false);
  }
});

// proves R-WORK-35
test('an absent escalation hierarchy causes no removal event or failure and keeps unrelated root content', async (t) => {
  const here = world(t);
  mkdirSync(here.root);
  writeFileSync(join(here.root, 'kept'), 'unrelated existing content\n');
  const before = held(here.root);
  const built = mergedRemoval(here);

  await built.loop.pull();

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.deepEqual(held(here.root), before);
  assert.deepEqual(here.events().filter(({ layer }) => layer === 'L1'), []);
});

// proves R-WORK-35
test('failed or timed-out escalation worktree checks keep Review and a later pull retries them', async (t) => {
  for (const cell of ['failed', 'timed-out']) {
    const here = world(t);
    const kept = escalationRole(here, 'a-failed', ['main']);
    const eligible = escalationRole(here, 'z-later', ['main']);
    const before = held(kept.path);
    const options = cell === 'timed-out' ? { timeout: OUTLIVED } : {};
    const built = mergedRemoval(here, options);
    const stand = cell === 'timed-out' ? holding(t) : scratch(t);
    fixture(stand, 'git', [
      `if [ "$1" = -C ] && [ "$2" = '${kept.trees[0]}' ] && [ ! -e "$here/failed" ]; then`,
      '  : > "$here/failed"',
      ...(cell === 'timed-out' ? ['  exec /usr/bin/tail -f "$here/hold"'] : ['  echo "escalation recognition read failed" >&2', '  exit 1']),
      'fi',
      `exec '${GIT}' "$@"`,
    ].join('\n'));

    await assert.rejects(withFirstOnPath(stand, () => built.loop.pull()));

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.deepEqual(held(kept.path), before);
    assert.equal(existsSync(eligible.path), false);
    assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === kept.path && (cell === 'failed' ? reason.includes('escalation recognition read failed') : reason.includes('past its timeout'))));
    options.timeout = undefined;
    await built.loop.pull();
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(existsSync(kept.path), false);
  }
});

// proves R-WORK-35
test('unreadable escalation topic or worktree administration withholds Done and retries the remaining guards', async (t) => {
  for (const cell of ['topic', 'administration']) {
    const here = world(t);
    const kept = escalationRole(here, 'reviewer', ['main']);
    const path = cell === 'topic' ? dirname(kept.path) : gitIn(kept.trees[0], 'rev-parse', '--absolute-git-dir').trim();
    const mode = lstatSync(path).mode & 0o777;
    const before = held(kept.path);
    const built = mergedRemoval(here);
    chmodSync(path, 0o000);
    try {
      await assert.rejects(built.loop.pull());
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
      assert.equal(lstatSync(path).mode & 0o777, 0);
      const named = cell === 'topic' ? dirname(kept.path) : kept.path;
      assert.ok(here.events().some(({ event, path: left, reason }) => event === 'workspace.left' && left === named && /permission denied|exited 128/i.test(reason)));
    } finally {
      chmodSync(path, mode);
    }
    assert.deepEqual(held(kept.path), before);
    // Git's global prune can forget an unlocked tree it cannot reach. The retry uses the
    // registration Git still holds, rather than assuming the first check preserved it.
    const registered = worktreeList(here.repository).includes(kept.trees[0]);
    const answer = spawnSync(GIT, ['-C', kept.trees[0], 'rev-parse', '--git-common-dir'], { encoding: 'utf8', env: gitEnvironment() });
    assert.equal(answer.status === 0, registered, answer.stderr);
    const beforeRetry = here.events().length;
    await built.loop.pull();
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(existsSync(kept.path), !registered);
    if (!registered) {
      assert.deepEqual(held(kept.path), before);
      assert.ok(here.events().slice(beforeRetry).some(({ event, path, reason }) => event === 'workspace.left' && path === kept.path && reason.includes('not a worktree of the repository')));
    }
  }
});

// proves R-WORK-35
test('whole and partial escalation removals name what remains and retry after later roles finish', async (t) => {
  for (const cell of ['whole', 'partial']) {
    const here = world(t);
    const kept = escalationRole(here, 'a-failed', ['main', 'head']);
    writeFileSync(join(kept.trees[0], 'uncommitted'), 'part of an earlier role attempt\n');
    const before = held(kept.path);
    const eligible = escalationRole(here, 'z-later', ['main']);
    const stopped = cell === 'whole' ? kept.trees[1] : kept.trees[0];
    const built = mergedRemoval(here);
    const stand = scratch(t);
    fixture(stand, 'git', [
      'if [ "$1" = worktree ] && [ "$2" = remove ]; then',
      '  for last do :; done',
      `  if [ "$last" = '${stopped}' ]; then`,
      ...(cell === 'partial' ? ['    /bin/rm -f "$last/uncommitted"'] : []),
      '    echo "escalation removal stopped" >&2',
      '    exit 1',
      '  fi',
      'fi',
      `exec '${GIT}' "$@"`,
    ].join('\n'));

    await assert.rejects(withFirstOnPath(stand, () => built.loop.pull()));

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.equal(existsSync(eligible.path), false);
    assert.equal(existsSync(stopped), true);
    if (cell === 'whole') assert.deepEqual(held(kept.path), before);
    else {
      assert.equal(existsSync(kept.trees[1]), false);
      assert.equal(worktreeList(here.repository).includes(kept.trees[1]), false);
      assert.equal(existsSync(join(kept.trees[0], 'uncommitted')), false);
    }
    for (const path of [kept.path, dirname(kept.path)]) assert.ok(here.events().some(({ event, path: left, reason }) => event === 'workspace.left' && left === path && reason.length > 0));
    assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === kept.path && reason.includes('escalation removal stopped')));
    await built.loop.pull();
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(existsSync(kept.path), false);
    for (const tree of kept.trees) assert.equal(worktreeList(here.repository).includes(tree), false);
  }
});

// proves R-WORK-35
test('refused escalation removal or left events retain the actual state and unrecorded event until retry', async (t) => {
  for (const cell of ['removed-role', 'removed-topic', 'left-role']) {
    const here = world(t);
    const made = escalationRole(here, 'reviewer', cell === 'left-role' ? [] : ['main']);
    if (cell === 'left-role') writeFileSync(join(made.path, 'kept'), 'a completed guard refusal\n');
    const path = cell === 'removed-topic' ? dirname(made.path) : made.path;
    const event = cell === 'left-role' ? 'workspace.left' : 'workspace.removed';
    let refuse = true;
    const sink = { emitter: (context) => {
      const emitter = here.sink.emitter(context);
      return { emit: (name, fields) => {
        if (refuse && context.layer === 'L1' && name === event && fields.path === path) throw new Error('escalation record full');
        emitter.emit(name, fields);
      } };
    } };
    const built = mergedRemoval(here, { sink });

    await assert.rejects(built.loop.pull(), (failure) => {
      const refusal = failure.errors[0];
      assert.equal(refusal.code, EVENT_REFUSED);
      assert.match(refusal.message, /unrecorded.*escalation record full/);
      assert.deepEqual(refusal.unrecorded.map(({ event, path }) => ({ event, path })), [{ event, path }]);
      return true;
    });

    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
    assert.equal(existsSync(path), cell === 'left-role');
    if (cell === 'left-role') assert.equal(readFileSync(join(made.path, 'kept'), 'utf8'), 'a completed guard refusal\n');
    else assert.equal(here.events().some(({ event, path: left }) => event === 'workspace.left' && left === path), false);
    refuse = false;
    await built.loop.pull();
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    assert.equal(existsSync(made.path), cell === 'left-role');
  }
});
// proves R-WORK-35
test('escalation removal preserves an empty target behind either hierarchy symlink and names that link refusal', async (t) => {
  for (const level of ['root', 'topic']) {
    const here = world(t);
    const parent = join(here.root, 'escalations');
    const base = join(parent, 'rigger-42');
    const link = level === 'root' ? parent : base;
    const outside = join(here.directory, 'outside-escalations');
    const targetTopic = level === 'root' ? join(outside, 'rigger-42') : outside;
    mkdirSync(targetTopic, { recursive: true });
    mkdirSync(dirname(link), { recursive: true });
    symlinkSync(outside, link);
    const before = held(outside);
    const built = mergedRemoval(here);

    await assert.doesNotReject(built.loop.pull().catch((failure) => {
      t.diagnostic(JSON.stringify(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.left')));
      throw failure;
    }), `${level}: a link refusal must not fail removal`);

    assert.equal(existsSync(targetTopic), true, `${level}: the empty target topic outside the root was removed through the link`);
    assert.equal(lstatSync(targetTopic).isDirectory(), true);
    assert.deepEqual(held(outside), before, `${level}: the outside target changed`);
    assert.equal(lstatSync(link).isSymbolicLink(), true);
    assert.equal(readlinkSync(link), outside);
    assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    const left = here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.left');
    assert.equal(left.length, 1, `${level}: exactly the link refusal is recorded`);
    assert.equal(left[0].path, base);
    assert.ok(left[0].reason.startsWith(`${link} is a symbolic link`), `${level}: the reason must identify the refused link, not a nonempty ancestor`);
    assert.deepEqual(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.removed'), []);
  }
});


/** The existing shared-removal fixture, with its actual forge history closed and its card in Owner. */
async function closedRemoval(here, options = {}) {
  const built = mergedRemoval(here, options);
  built.repository.update(421, { merged: false, closed: true });
  await built.fake.operations.moveItem('item-1', COLUMNS.owner);
  return built;
}

// proves R-WORK-56
test('closed cleanup reaches shared real Git removal for every directory class before the ordinary owner action and keeps branches and unrelated trees', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  const branch = branchAt(here.repository, 'rigger-42');
  const head = here.push('head for the closed card judge');
  const judge = await workspaceRemoval.makeJudgeDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'reviewer', head, repository: here.repository, sink: here.sink });
  const scratch = await workspaceRemoval.makeScratch({ base: made.scratch, role: 'reviewer', card: 42, dispatch: 'd-5c7a7c40', repository: here.repository, sink: here.sink });
  writeFileSync(join(scratch, 'content'), 'closed scratch content');
  const escalation = escalationRole(here, 'architect', ['main', 'head']);
  const other = escalationRole(here, 'reviewer', ['main'], 43);
  const otherBefore = held(other.path);
  const unrelated = join(here.root, 'unrelated');
  writeFileSync(unrelated, 'unrelated existing content');
  const paths = [made.path, judge.path, escalation.path, scratch];
  const topics = ['judges', 'escalations', 'scratch'].map((kind) => join(here.root, kind, 'rigger-42'));
  const built = await closedRemoval(here);
  const comment = built.repository.postIssueComment;
  let ordinary = 0;
  built.repository.postIssueComment = async (...args) => {
    ordinary += 1;
    for (const path of [...paths, ...topics]) assert.equal(existsSync(path), false, `${path} remained until the ordinary action`);
    return comment(...args);
  };
  const before = here.events().length;
  const reached = await built.loop.pull(1);
  assert.equal(ordinary, 1);
  assert.equal(reached[0].action, 'escalate');
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.owner });
  for (const path of [...paths, ...topics]) assert.equal(existsSync(path), false, path);
  for (const tree of [made.path, judge.main, judge.head, ...escalation.trees]) assert.equal(worktreeList(here.repository).includes(tree), false, tree);
  assert.equal(branchAt(here.repository, 'rigger-42'), branch);
  assert.equal(readFileSync(unrelated, 'utf8'), 'unrelated existing content');
  assert.deepEqual(held(other.path), otherBefore);
  const removed = here.events().slice(before).filter(({ layer, event }) => layer === 'L1' && event === 'workspace.removed').map(({ path }) => path);
  for (const path of paths) assert.ok(removed.includes(path), `${path} had no actual removal record`);
  const repeated = await closedRemoval(here);
  const events = here.events().length;
  assert.equal((await repeated.loop.pull(1))[0].action, 'escalate');
  assert.deepEqual(here.events().slice(events).filter(({ layer }) => layer === 'L1'), [], 'a repeated eligible cleanup of absent directories neither fails nor records a removal');
  assert.equal(branchAt(here.repository, 'rigger-42'), branch);
  assert.deepEqual(held(other.path), otherBefore);
  assert.equal(readFileSync(unrelated, 'utf8'), 'unrelated existing content');
});


// proves R-WORK-56
test('actual closed cleanup retains and names every person-locked path while removing eligible siblings and still escalating the card', async (t) => {
  const here = world(t);
  const made = await here.make(42);
  lockWorktreeAt(here.repository, made.path, 'workspace kept by a person');
  const kept = escalationRole(here, 'a-kept', ['main']);
  lockWorktreeAt(here.repository, kept.trees[0], 'escalation kept by a person');
  const eligible = escalationRole(here, 'z-eligible', ['main', 'head']);
  const scratch = await workspaceRemoval.makeScratch({ base: made.scratch, role: 'reviewer', card: 42, dispatch: 'd-5c7a7c40', repository: here.repository, sink: here.sink });
  writeFileSync(join(scratch, 'content'), 'eligible sibling content');
  const before = { workspace: held(made.path), escalation: held(kept.path), branch: branchAt(here.repository, 'rigger-42') };
  const built = await closedRemoval(here);
  await assert.rejects(built.loop.pull(1), (failure) => {
    assert.ok(failure.errors[0] instanceof AggregateError);
    for (const path of [made.path, kept.path]) assert.ok(failure.errors[0].errors.some(({ message }) => namesPath(message, path)), `${path} was lost from the actual failure: ${failure.errors[0].errors.map(({ message }) => message).join('; ')}`);
    assert.equal(failure.reached[0].action, 'escalate');
    return true;
  });
  assert.deepEqual({ workspace: held(made.path), escalation: held(kept.path), branch: branchAt(here.repository, 'rigger-42') }, before);
  assert.match(worktreeList(here.repository), /locked workspace kept by a person/);
  assert.match(worktreeList(here.repository), /locked escalation kept by a person/);
  assert.equal(existsSync(eligible.path), false);
  assert.equal(existsSync(scratch), false);
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.owner });
  assert.equal(built.repository.held().issues[0].comments.length, 1);
  assert.deepEqual((await built.fake.operations.readItems())[0].labels, ['type:change', 'rigger:escalated']);
  const left = here.events().filter(({ event }) => event === 'workspace.left');
  for (const path of [made.path, kept.path]) assert.ok(left.some(({ path: named }) => named === path));
  const events = here.events().length;
  assert.deepEqual(await built.loop.pull(1), []);
  assert.deepEqual(here.events().slice(events), [], 'the failed cleanup is not repeated while labelled');
});

/** Card 42's reviewer's directory in `here`, made by L1 from the main line's head. */
const reviewerIn = (here, role = 'reviewer') => workspaceRemoval.makeJudgeDirectory({
  root: here.root, topic: 'rigger-{number}', card: 42, role, head: gitIn(here.origin, 'rev-parse', 'refs/heads/main').trim(), repository: here.repository, sink: here.sink, record: here.events,
});

/** Replaces the worktree at `at` with one a judge makes there, holding a sentinel. */
function replacedByJudge(here, at) {
  const was = treeAsRead(at);
  replaceWithJudges(here.repository, at, headOf(here.repository));
  assert.notDeepEqual(treeAsRead(at), was, 'the replacement has the identity of the tree L1 made');
}

/** A detached worktree of the repository a judge added beside the trees L1 made, holding a sentinel. */
function extraBeside(here, judge) {
  const at = detachedWorktreeAt(here.repository, join(judge.path, 'extra'), headOf(here.repository));
  writeFileSync(join(at, 'sentinel'), 'the judge\'s\n');
  return at;
}

/**
 * What leaves L1 unable to show it made what a judge's directory holds, by the row of #1727's
 * "Records" it is: `arrange` changes the reviewer's directory `judge` in `here` and answers the
 * record the removal is handed, where it is another than `here`'s, as `record`, and the tree whose
 * `.git` file cannot be read, as `unread`. `named` is the tree or entry the reason names, and
 * `failed` says that L1 could not make its check, so a merged card stays where it is.
 */
const UNSHOWN = [
  { row: 'R2, main replaced', named: 'main', arrange: (here, judge) => replacedByJudge(here, judge.main) },
  { row: 'R2, head replaced', named: 'head', arrange: (here, judge) => replacedByJudge(here, judge.head) },
  { row: 'R3, no make recorded', named: 'head', arrange: (here) => ({ record: withoutMakes(here.events) }) },
  { row: 'R3, a make holding main\'s digest alone', named: 'head', arrange: (here) => ({ record: withoutDigests(here.events, ['head']) }) },
  { row: 'R3, a make holding head\'s digest alone', named: 'main', arrange: (here) => ({ record: withoutDigests(here.events, ['main']) }) },
  { row: 'R4, a record that cannot be read', named: 'head', failed: true, arrange: (here) => ({ record: damagedRecord(here.directory) }) },
  { row: 'R4, an identity that cannot be read', named: 'head', failed: true, arrange: () => ({ unread: 'head' }) },
  { row: 'R4, an identity that cannot be read where the other tree differs', named: 'head', failed: true, arrange: (here, judge) => { replacedByJudge(here, judge.main); return { unread: 'head' }; } },
  { row: 'R4, an identity that cannot be read where the make holds no digest for the other tree', named: 'head', failed: true, arrange: (here) => ({ unread: 'head', record: withoutDigests(here.events, ['main']) }) },
  { row: 'R5, made by another engine', named: 'head', arrange: (here) => ({ record: secondEngineRecord(here.directory) }) },
  { row: 'R8, a worktree beside trees as R1 has them', named: 'extra', arrange: (here, judge) => { extraBeside(here, judge); } },
  { row: 'R8, a worktree beside trees as R2 has them', named: 'extra', arrange: (here, judge) => { replacedByJudge(here, judge.head); extraBeside(here, judge); } },
  { row: 'R8, a worktree beside trees as R4 has them', named: 'extra', arrange: (here, judge) => { extraBeside(here, judge); return { record: damagedRecord(here.directory) }; } },
  { row: 'R8, a plain file beside the trees', named: 'notes', arrange: (here, judge) => writeFileSync(join(judge.path, 'notes'), 'the judge\'s\n') },
];

const [HEAD_LOCKED, ELSEWHERE_LOCKED, LINKED_OUT_LOCKED] = UNRESOLVED_LOCKED;

/** One pull of `built`, made while the reviewer's tree `unread` cannot be read, as `whileUnreadable` takes `options`, where it names one. */
const pulledWith = (t, built, unread, options) => {
  const pull = () => Promise.allSettled([built.loop.pull(1)]).then(([outcome]) => outcome);
  return unread === undefined ? pull() : whileUnreadable(t, `/judges/rigger-42/reviewer/${unread}/.git`, pull, options);
};

/** Asserts that `here`'s record since its first `before` events leaves `judge`'s directory, naming `named` in why. */
function leftNaming(here, before, judge, named) {
  const left = here.events().slice(before).filter(({ layer, event, path }) => layer === 'L1' && event === 'workspace.left' && path === judge.path);
  assert.equal(left.length, 1, JSON.stringify(left));
  assert.ok(namesPath(left[0].reason, join(judge.path, named)), left[0].reason);
}

// proves R-WORK-35, R-WORK-67
test('the removal of a merged card leaves and names each judge\'s directory L1 cannot show it made, byte-identical, moves the card to Done where that is a refusal, and keeps it where L1 could not make its check', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const { row, named, failed = false, arrange } of UNSHOWN) {
    await t.test(row, async (each) => {
      const here = world(each);
      const judge = await reviewerIn(here);
      const { record = here.events, unread } = arrange(here, judge) ?? {};
      const found = { files: held(judge.path), trees: worktreeList(here.repository) };
      const built = mergedRemoval(here, { record });
      const before = here.events().length;

      const outcome = await pulledWith(each, built, unread);

      assert.equal(existsSync(judge.path), true, 'L1 removed the directory');
      assert.equal(outcome.status, failed ? 'rejected' : 'fulfilled', String(outcome.reason?.stack));
      assert.deepEqual(await columnsOf(built.fake), { 42: failed ? COLUMNS.review : COLUMNS.done });
      assert.deepEqual({ files: held(judge.path), trees: worktreeList(here.repository) }, found);
      leftNaming(here, before, judge, named);
    });
  }
});

// proves R-WORK-56, R-WORK-67
test('the removal of a closed card leaves and names each judge\'s directory L1 cannot show it made, byte-identical, and Rigger then acts on the card', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const { row, named, failed = false, arrange } of UNSHOWN) {
    await t.test(row, async (each) => {
      const here = world(each);
      const judge = await reviewerIn(here);
      const { record = here.events, unread } = arrange(here, judge) ?? {};
      const found = { files: held(judge.path), trees: worktreeList(here.repository) };
      const built = await closedRemoval(here, { record });
      const before = here.events().length;

      const outcome = await pulledWith(each, built, unread);

      assert.equal(existsSync(judge.path), true, 'L1 removed the directory');
      assert.equal(outcome.status, failed ? 'rejected' : 'fulfilled', String(outcome.reason?.stack));
      const [reached] = failed ? outcome.reason.reached : outcome.value;
      assert.equal(reached.action, 'escalate');
      assert.deepEqual((await built.fake.operations.readItems())[0].labels, ['type:change', 'rigger:escalated']);
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.owner });
      assert.deepEqual({ files: held(judge.path), trees: worktreeList(here.repository) }, found);
      leftNaming(here, before, judge, named);
    });
  }
});

// proves R-WORK-35
test('a merged card kept because L1 could not read the record or a tree\'s identity is removed by a later pull that reads both', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const cause of ['record', 'identity']) {
    await t.test(cause, async (each) => {
      const here = world(each);
      const judge = await reviewerIn(here);
      const damaged = damagedRecord(here.directory);
      let readable = cause !== 'record';
      const found = held(judge.path);
      const built = mergedRemoval(here, { record: () => (readable ? here.events() : damaged()) });

      const first = await pulledWith(each, built, cause === 'identity' ? 'head' : undefined);

      assert.equal(first.status, 'rejected');
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
      assert.deepEqual(held(judge.path), found);
      readable = true;
      await built.loop.pull(1);
      assert.equal(existsSync(judge.path), false);
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    });
  }
});

// proves R-WORK-35
test('a worktree a person locked keeps a merged card where it is, its directory left as it is and named, whatever else L1 would refuse there', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const cells = [
    ...UNSHOWN.filter(({ row }) => /^R[2-5]/.test(row)).map(({ row, arrange }) => [`${row}, main locked`, (here, judge) => {
      const given = arrange(here, judge) ?? {};
      lockWorktreeAt(here.repository, judge.main, 'kept by a person');
      return given;
    }]),
    ['main locked beside an added worktree', (here, judge) => { extraBeside(here, judge); lockWorktreeAt(here.repository, judge.main, 'kept by a person'); }],
    [HEAD_LOCKED[0], (here, judge) => HEAD_LOCKED[2]({ repository: here.repository, head: judge.head })],
    ['an added worktree locked', (here, judge) => { lockWorktreeAt(here.repository, extraBeside(here, judge), 'kept by a person'); }],
    ['an escalation directory, its locked worktree listed after a plain file', (here) => {
      const role = escalationRole(here, 'architect', ['z-locked']);
      writeFileSync(join(role.path, 'a-file'), 'no worktree\n');
      lockWorktreeAt(here.repository, role.trees[0], 'kept by a person');
      return { path: role.path };
    }],
  ];
  for (const [cell, arrange] of cells) {
    await t.test(cell, async (each) => {
      const here = world(each);
      const judge = await reviewerIn(here);
      const { record = here.events, path = judge.path, unread } = arrange(here, judge) ?? {};
      const found = held(path);
      const built = mergedRemoval(here, { record });

      // L1 owes the person's lock before it identifies a tree, so it need make no such read here.
      const outcome = await pulledWith(each, built, unread, { read: false });

      assert.equal(outcome.status, 'rejected', 'the card moved past a person\'s lock');
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
      assert.deepEqual(held(path), found);
      assert.match(worktreeList(here.repository), /locked kept by a person/);
      assert.ok(here.events().some(({ event, path: left, reason }) => event === 'workspace.left' && left === path && reason.includes('kept by a person')));
    });
  }
});

/** The directory `aside` in `here`'s scratch directory, outside its root, made. */
function asideIn(here) {
  const aside = join(here.directory, 'aside');
  mkdirSync(aside);
  return aside;
}

// proves R-WORK-35, R-WORK-67
test('the removal of a merged card leaves and names a judge\'s directory the judge changed, byte-identical, and moves the card to Done, where git lists a worktree whose path cannot be resolved, after an end that named what was left and after one that recorded nothing', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const [change, named, arrange] of UNRESOLVED) for (const ended of ['recorded', 'killed']) {
    await t.test(`${change}, its end ${ended}`, async (each) => {
      const here = world(each);
      const judge = await reviewerIn(here);
      arrange({ repository: here.repository, main: judge.main, head: judge.head, aside: asideIn(here) });
      if (ended === 'recorded') endedNaming(here, judge, named);
      const found = held(judge.path);
      const built = mergedRemoval(here);
      const before = here.events().length;

      const outcome = await pulledWith(each, built);

      assert.equal(outcome.status, 'fulfilled', String(outcome.reason?.stack));
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
      assert.deepEqual(held(judge.path), found);
      leftNaming(here, before, judge, named);
    });
  }
});

/** Records the end of the reviewer's dispatch in `here`, naming `judge`'s tree `named` as left, as a judge's end that ran normally does. */
function endedNaming(here, judge, named) {
  const left = { path: join(judge.path, named), card: 42, role: 'reviewer', reason: `${named} was changed by the judge, so L1 keeps it as it is` };
  here.sink.emitter({ layer: 'L1', card: 42, dispatch: 'd-judge' }).emit('dispatch.end', { judgeLeft: [left] });
}

/** Each other directory a card has, made by L1 in `here`, as a name and a make that answers its path. */
const OTHERS = [
  ['a scratch directory', (here) => workspaceRemoval.makeScratch({ base: join(here.root, 'scratch', 'rigger-42'), role: 'architect', card: 42, dispatch: 'd-5c7a7c40', repository: here.repository, sink: here.sink })],
  ['the workspace', async (here) => (await here.make(42)).path],
  ['a second judge\'s directory', async (here) => (await reviewerIn(here, 'architect')).path],
];

// proves R-WORK-35
test('the removal of a merged card changes nothing in a judge\'s directory and keeps the card where it is, where git lists a worktree elsewhere whose path cannot be resolved for a directory that cannot be searched, and either the trees are as L1 made them, or a person locked that worktree, or the judge re-added head and the card has another directory', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const [, , besideShut] = UNRESOLVED.find(([change]) => change === 'head replaced, beside a worktree elsewhere that cannot be searched');
  const cells = [
    ['trees as L1 made them', (here) => unsearchableElsewhere(here.repository, asideIn(here))],
    [ELSEWHERE_LOCKED[0], (here, judge) => { ELSEWHERE_LOCKED[2]({ repository: here.repository, head: judge.head, aside: asideIn(here) }); return judge.head; }],
    [LINKED_OUT_LOCKED[0], (here, judge) => { LINKED_OUT_LOCKED[2]({ repository: here.repository, head: judge.head, aside: asideIn(here) }); return judge.head; }],
    ...OTHERS.map(([other, make]) => [`head re-added beside that worktree, and ${other}`, async (here, judge) => {
      const path = await make(here);
      besideShut({ repository: here.repository, head: judge.head, aside: asideIn(here) });
      return { named: judge.head, other: path };
    }]),
  ];
  for (const [cell, arrange] of cells) {
    await t.test(cell, async (each) => {
      const here = world(each);
      const judge = await reviewerIn(here);
      const given = await arrange(here, judge);
      const { named, other } = typeof given === 'string' ? { named: given } : given;
      const found = held(judge.path);
      const built = mergedRemoval(here);

      const outcome = await pulledWith(each, built);

      assert.equal(outcome.status, 'rejected', 'the card moved past a check L1 could not make');
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
      assert.deepEqual(held(judge.path), found);
      assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === judge.path && namesPath(reason, named)), JSON.stringify(here.events().filter(({ event }) => event === 'workspace.left').map(({ reason }) => reason)));
      if (other !== undefined) assert.equal(existsSync(other), true, `L1 removed ${other} past a check it could not make`);
    });
  }
});

// proves R-WORK-35, R-WORK-56
test('the first removal of a merged or a closed card removes its scratch directory, its workspace and a second judge\'s directory, beside a judge\'s directory whose head is a link to itself or whose head the judge re-added beside a worktree elsewhere linked to itself, before the merged card moves to Done or Rigger acts on the closed card', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const [change, named, arrange] of [HEAD_LINKED, HEAD_BESIDE_LINK]) for (const [other, make] of OTHERS) for (const ending of ['merged', 'closed']) {
    await t.test(`${change}, beside ${other}, the card ${ending}`, async (each) => {
      const here = world(each);
      const judge = await reviewerIn(here);
      const path = await make(here);
      arrange({ repository: here.repository, main: judge.main, head: judge.head, aside: asideIn(here) });
      endedNaming(here, judge, named);
      const found = held(judge.path);
      const built = ending === 'merged' ? mergedRemoval(here) : await closedRemoval(here);
      // Whether the other directory was still there at each move of the card and each comment on it, as the pull acts on it.
      const acting = [];
      for (const [on, act] of [[built.fake.operations, 'moveItem'], [built.repository, 'postIssueComment']]) {
        const was = on[act];
        on[act] = async (...args) => { acting.push(existsSync(path)); return was(...args); };
      }
      const events = here.events().length;

      const outcome = await pulledWith(each, built);

      assert.equal(outcome.status, 'fulfilled', String(outcome.reason?.stack));
      assert.ok(acting.length > 0, 'Rigger did not act on the card');
      assert.deepEqual(acting, acting.map(() => false), `Rigger acted on the card while ${path} was there`);
      assert.equal(existsSync(path), false, `L1 left ${path}`);
      assert.ok(here.events().slice(events).some(({ event, path: gone }) => event === 'workspace.removed' && gone === path), `${path} had no removal record`);
      if (ending === 'merged') assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
      else assert.equal(outcome.value[0].action, 'escalate');
      assert.deepEqual(held(judge.path), found);
      leftNaming(here, events, judge, named);
    });
  }
});

// proves R-WORK-35
test('the removal of a merged card removes a judge\'s directory whose trees are as L1 made them, beside a worktree elsewhere linked to itself, and moves the card to Done', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const judge = await reviewerIn(here);
  const elsewhere = linkedElsewhere(here.repository, asideIn(here));
  const built = mergedRemoval(here);

  const outcome = await pulledWith(t, built);

  assert.equal(outcome.status, 'fulfilled', String(outcome.reason?.stack));
  assert.equal(existsSync(judge.path), false, 'L1 left the directory it made');
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.equal(readlinkSync(elsewhere), elsewhere);
});

// proves R-WORK-32, R-WORK-35
test('an escalation directory holding a head linked to itself, which git still lists, is refused at the next make, and left and named at a merged card\'s removal, with nothing there changed', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const make = () => workspaceRemoval.makeEscalationDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'architect', head: headOf(here.repository), repository: here.repository, sink: here.sink });
  const made = await make();
  linkedInPlace(made.head);
  const found = held(made.path);

  await assert.rejects(make(), (failure) => failure.code === 'WORKSPACE_REFUSED' && namesPath(failure.message, made.head));

  assert.deepEqual(held(made.path), found);
  const before = here.events().length;
  const built = mergedRemoval(here);
  await built.loop.pull(1);
  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
  assert.deepEqual(held(made.path), found);
  leftNaming(here, before, made, 'head');
});

// proves R-WORK-35
test('a gone worktree inside a judge\'s tree, on a branch and locked as an unfinished add locks it, keeps a merged card where it is', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const judge = await reviewerIn(here);
  const nested = worktreeAt(here.repository, join(judge.main, 'nested'), 'held');
  lockWorktreeAt(here.repository, nested, ADDING);
  rmSync(nested, { recursive: true });
  const built = mergedRemoval(here, { record: here.events });

  await assert.rejects(built.loop.pull(1));

  assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.review });
  assert.equal(existsSync(judge.head), true);
  assert.match(worktreeList(here.repository), /locked initializing/);
  assert.ok(here.events().some(({ event, path, reason }) => event === 'workspace.left' && path === judge.path && namesPath(reason, nested)), JSON.stringify(here.events().filter(({ event }) => event === 'workspace.left').map(({ reason }) => reason)));
});

// proves R-WORK-35
test('the removal of a merged card removes a judge\'s directory an unfinished make or clear left before the card moves to Done', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const failingHead = async (each, make) => {
    const stand = scratch(each);
    gitFailingDetachedAdd(stand, 'head');
    await assert.rejects(withFirstOnPath(stand, make), { code: WORKSPACE_NOT_MADE });
  };
  const cells = [
    ['H5, head was never added', ['main'], (each, here) => failingHead(each, () => reviewerIn(here))],
    ['H6, workspace.made was refused', ['head', 'main'], (each, here) => assert.rejects(reviewerIn({ ...here, sink: refusing(here.sink, 'workspace.made') }), { code: EVENT_REFUSED })],
    ['H2, main gone and head as L1 made it', ['head'], async (each, here) => removeWorktreeAt(here.repository, (await reviewerIn(here)).main, true)],
    ['H2, head gone and main as L1 made it', ['main'], async (each, here) => removeWorktreeAt(here.repository, (await reviewerIn(here)).head, true)],
  ];
  for (const [cell, left, end] of cells) {
    await t.test(cell, async (each) => {
      const here = world(each);
      await end(each, here);
      const path = join(here.root, 'judges', 'rigger-42', 'reviewer');
      assert.deepEqual(readdirSync(path).sort(), left);
      const built = mergedRemoval(here, { record: here.events });
      const move = built.fake.operations.moveItem;
      let atMove;
      built.fake.operations.moveItem = async (...args) => { atMove = existsSync(path); return move(...args); };

      await built.loop.pull(1);

      assert.equal(atMove, false, 'the directory was there as the card moved');
      assert.equal(existsSync(path), false);
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    });
  }
});

// proves R-WORK-35, R-WORK-56
test('each judge\'s directory of a merged or closed card that holds main and head as L1 made them is removed before Rigger acts on the card', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  for (const [state, pulled] of [['merged', mergedRemoval], ['closed', closedRemoval]]) {
    const here = world(t);
    const judges = [await reviewerIn(here), await reviewerIn(here, 'architect')];
    let atAction;
    const built = await pulled(here, { record: here.events });
    const remains = () => judges.map(({ path }) => existsSync(path));
    if (state === 'closed') {
      const comment = built.repository.postIssueComment;
      built.repository.postIssueComment = async (...args) => { atAction = remains(); return comment(...args); };
    } else {
      const move = built.fake.operations.moveItem;
      built.fake.operations.moveItem = async (...args) => { atAction = remains(); return move(...args); };
    }

    await built.loop.pull(1);

    assert.deepEqual(remains(), [false, false], state);
    assert.deepEqual(atAction, [false, false], state);
    assert.deepEqual(await columnsOf(built.fake), { 42: state === 'merged' ? COLUMNS.done : COLUMNS.owner });
  }
});

// proves R-WORK-32, R-WORK-35
test('an escalation directory L1 may replace is made again, and removed with a merged card\'s directories, whatever the event record holds for it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const head = (here) => gitIn(here.origin, 'rev-parse', 'refs/heads/main').trim();
  const records = [
    ['nothing of it', () => () => []],
    ['a workspace.made whose digests differ', (here, path) => recordOf(here.directory, (sink) => sink.emitter({ layer: 'L1', card: 42 }).emit('workspace.made', { role: 'architect', path: realpathSync.native(path), main: head(here), head: head(here), identities: { main: '0'.repeat(64), head: '1'.repeat(64) } }))],
    ['a workspace.making', (here, path) => recordOf(here.directory, (sink) => startRecorded(sink, path))],
    ['a record that cannot be read', (here) => damagedRecord(here.directory)],
  ];
  for (const [name, recorded] of records) {
    await t.test(name, async (each) => {
      const here = world(each);
      const make = (over = {}) => workspaceRemoval.makeEscalationDirectory({ root: here.root, topic: 'rigger-{number}', card: 42, role: 'architect', head: head(here), repository: here.repository, sink: here.sink, ...over });
      const made = await make();
      writeFileSync(join(made.head, 'left-behind'), 'an earlier attempt\'s\n');
      const record = recorded(here, made.path);
      await make({ record });
      assert.equal(headOf(made.head), head(here));
      assert.equal(existsSync(join(made.head, 'left-behind')), false);
      assert.deepEqual(here.events().filter(({ event, identities }) => event === 'workspace.making' || identities !== undefined), []);
      const built = mergedRemoval(here, { record });

      await built.loop.pull(1);

      assert.equal(existsSync(made.path), false);
      assert.deepEqual(await columnsOf(built.fake), { 42: COLUMNS.done });
    });
  }
});

/**
 * `world` set up as `rigger init` leaves a repository: `core.hooksPath` is `.githooks`, and an
 * executable hook for each of `hooks` is committed, on the main line and on `rigger-42`. Each hook
 * appends its event to a file outside every worktree and exits `exit`; `ran` answers those events.
 * `origin` holds a newer main line and a `rigger-42` the repository has not fetched, at `head`.
 */
function hookedWorld(t, { hooks = HOOK_EVENTS, exit = 0 } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const here = world(t);
  const record = join(here.directory, 'hooks-ran');
  mkdirSync(join(here.source, '.githooks'));
  for (const event of hooks) {
    const file = join(here.source, '.githooks', event);
    writeFileSync(file, `#!/bin/sh\necho ${event} >> '${record}'\nexit ${exit}\n`);
    chmodSync(file, 0o755);
  }
  gitIn(here.source, 'add', '-A');
  here.push('the hooks');
  gitIn(here.repository, 'pull', '-q', '--ff-only', 'origin', 'main');
  gitIn(here.source, 'switch', '-q', '-c', 'rigger-42');
  gitIn(here.source, 'commit', '-q', '--allow-empty', '-m', 'the maker\'s work');
  gitIn(here.source, 'push', '-q', here.origin, 'rigger-42');
  const head = gitIn(here.source, 'rev-parse', 'HEAD').trim();
  gitIn(here.source, 'switch', '-q', 'main');
  const main = here.push('a newer main line');
  gitIn(here.repository, 'config', 'core.hooksPath', '.githooks');
  const ran = () => (existsSync(record) ? readFileSync(record, 'utf8').trim().split('\n') : []);
  return { ...here, main, head, ran };
}

const HOOK_EVENTS = ['post-checkout', 'post-index-change', 'reference-transaction'];

/** The options L1's makes of a directory for a role of card 42 share, over `hookedWorld`'s answer. */
const roleOptions = (here, role) => ({ root: here.root, topic: 'rigger-{number}', card: 42, role, head: here.head, repository: here.repository, sink: here.sink, record: here.events });

/** Each worktree-making make, answering the paths it made paired with the commit each must be at. */
const HOOKED_MAKES = [
  ['a maker\'s fresh workspace', async (here) => [[(await here.make(42)).path, here.main]]],
  ['a maker\'s continuing workspace', async (here) => [[(await here.make(42, { head: here.head })).path, here.head]]],
  ['a judge\'s directory with its main and head', async (here) => {
    const made = await workspaceRemoval.makeJudgeDirectory(roleOptions(here, 'reviewer'));
    return [[made.main, here.main], [made.head, here.head]];
  }],
  ['an escalation role\'s directory with its main and head', async (here) => {
    const made = await workspaceRemoval.makeEscalationDirectory(roleOptions(here, 'architect'));
    return [[made.main, here.main], [made.head, here.head]];
  }],
];

test('an ordinary git fetch and an ordinary git worktree add of the card branch\'s commit run the post-checkout, post-index-change and reference-transaction hooks', (t) => {
  const here = hookedWorld(t);
  assert.deepEqual(here.ran(), []);
  gitIn(here.repository, 'fetch', '-q', 'origin', 'rigger-42');
  detachedWorktreeAt(here.repository, join(here.directory, 'ordinary'), here.head);
  assert.deepEqual([...new Set(here.ran())].sort(), HOOK_EVENTS);
});

for (const [what, make] of HOOKED_MAKES) {
  test(`making ${what} runs no hook from the repository's hook directory`, async (t) => {
    const here = hookedWorld(t);
    for (const [path, commit] of await make(here)) assert.equal(headOf(path), commit);
    assert.deepEqual(here.ran(), []);
  });

  test(`${what} is made where every hook in the repository's hook directory exits 1`, async (t) => {
    const here = hookedWorld(t, { exit: 1 });
    for (const [path, commit] of await make(here)) {
      assert.equal(headOf(path), commit);
      assert.equal(readFileSync(join(path, 'README'), 'utf8'), 'one\n');
    }
  });
}

test('git config --show-scope --get-all core.hooksPath prints the same in a maker\'s workspace L1 made as in the repository before', async (t) => {
  const here = hookedWorld(t);
  const settings = (path) => gitIn(path, 'config', '--show-scope', '--get-all', 'core.hooksPath');
  const before = settings(here.repository);
  assert.match(before, /^local\t\.githooks$/m);
  const made = await here.make(42);
  assert.equal(settings(made.path), before);
});

test('in a maker\'s workspace L1 made, a commit runs the repository\'s pre-commit hook and a push runs its pre-push hook', async (t) => {
  const here = hookedWorld(t, { hooks: ['pre-commit', 'pre-push'] });
  const made = await here.make(42, { head: here.head });
  assert.deepEqual(here.ran(), []);
  gitIn(made.path, 'commit', '-q', '--allow-empty', '-m', 'more of the maker\'s work');
  assert.deepEqual(here.ran(), ['pre-commit']);
  gitIn(made.path, 'push', '-q', here.origin, 'rigger-42');
  assert.deepEqual(here.ran(), ['pre-commit', 'pre-push']);
  assert.equal(gitIn(here.origin, 'rev-parse', 'refs/heads/rigger-42').trim(), headOf(made.path));
});

test('a setting the caller\'s environment gives Git through GIT_CONFIG_COUNT still reaches the git calls that make a workspace', async (t) => {
  const here = hookedWorld(t);
  // Only the inherited setting says where this address leads, so the fetch fails without it.
  const address = join(here.directory, 'inherited-only');
  gitIn(here.repository, 'remote', 'set-url', 'origin', address);
  const inherited = { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.${here.origin}.insteadOf`, GIT_CONFIG_VALUE_0: address };
  const before = Object.keys(inherited).map((name) => [name, process.env[name]]);
  t.after(() => {
    for (const [name, value] of before) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  Object.assign(process.env, inherited);
  const made = await here.make(42);
  assert.equal(headOf(made.path), here.main);
  assert.deepEqual(here.ran(), []);
});

/** Each place a person may link the worktree root's `scratch` to, given the directory L1 is about to replace and the root. */
const SCRATCH_LINKS = {
  'no link': undefined,
  'the directory itself': ({ path }) => path,
  'a directory above it': (made, root) => root,
  'a directory inside it': ({ main, path }) => main ?? join(path, 'inner'),
};

// proves R-WORK-17, R-WORK-23, R-WORK-32
test('given an unreadable worktree a person made in the directory L1 is about to replace, for a maker, a judge or an escalation, L1 refuses and changes nothing, wherever scratch is a link to and however the root is spelled', async (t) => {
  const makes = {
    maker: (here, { root }) => here.make(42, { root }),
    judge: (here, options) => workspaceRemoval.makeJudgeDirectory({ ...options, head: headOf(here.repository) }),
    escalation: (here, options) => workspaceRemoval.makeEscalationDirectory(options),
  };
  for (const [family, making] of Object.entries(makes)) {
    let unlinked;
    for (const [where, target] of Object.entries(SCRATCH_LINKS)) for (const aliased of [false, true]) {
      const what = `${family}, ${where}${aliased ? ', the root through a link' : ''}`;
      const here = untimedWorld(t);
      const root = aliased ? join(here.directory, 'alias') : here.root;
      mkdirSync(here.root, { recursive: true });
      if (aliased) symlinkSync(here.root, root);
      const make = () => making(here, { root, topic: 'rigger-{number}', card: 42, role: 'reviewer', repository: here.repository, sink: here.sink, record: here.events });
      const made = await make();
      const tree = worktreeAt(here.repository, join(made.main ?? join(made.path, 'inner'), 'theirs'), 'theirs');
      writeFileSync(join(tree, 'uncommitted'), 'uncommitted\n');
      if (target !== undefined) symlinkSync(target(made, here.root), join(here.root, 'scratch'));
      const registered = worktreeList(here.repository);
      chmodSync(tree, 0);
      t.after(() => { if (existsSync(tree)) chmodSync(tree, 0o700); });

      const [{ reason }] = await Promise.allSettled([make()]);

      assert.equal(existsSync(tree) && (statSync(tree).mode & 0o777), 0, `${what}: the worktree is gone, or its mode changed`);
      chmodSync(tree, 0o700);
      assert.equal(worktreeList(here.repository), registered, what);
      assert.equal(readFileSync(join(tree, 'uncommitted'), 'utf8'), 'uncommitted\n', what);
      assert.equal(branchOf(tree), 'theirs', what);
      unlinked ??= reason?.code;
      assert.notEqual(unlinked, undefined, what);
      assert.equal(reason?.code, unlinked, `${what}: ${reason?.message}`);
      assert.ok(reason.message.includes(join(root, relative(realpathSync(root), realpathSync(made.path)))), `${what}: ${reason.message}`);
    }
  }
});

/** Commits a file named and holding `name` in the checkout at `path`, on whatever it has checked out, and answers the commit. */
function unpushed(path, name) {
  writeFileSync(join(path, name), `${name}\n`);
  gitIn(path, 'add', name);
  gitIn(path, 'commit', '-qm', name);
  return headOf(path);
}

/** Every ref Rigger keeps in `repository`, with the commit each is at, as git lists them. */
const keptIn = (repository) => Object.fromEntries(gitIn(repository, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/rigger/kept').split('\n').filter((line) => line !== '').map((line) => line.split(' ')));
const KEPT = 'refs/rigger/kept/rigger-42';

/** The two starts an attempt at card 42 has, each as what `make` is handed once the forge holds what it starts from, and the commit it starts at. */
const ATTEMPTS = {
  'a fresh start': (here) => ({ over: {}, start: here.push('main moved on') }),
  'a continued start': (here) => { const head = publishCard(here); return { over: { head }, start: head }; },
};

// The break: git names nothing for the commits a stopped maker left, so its next garbage collection may delete them.
// proves R-WORK-82, R-WORK-10, R-WORK-25
test('commits never pushed on card 42\'s branch are kept as its next workspace is made, each unchanged and still there once git has collected what nothing names, and the workspace starts clean', async (t) => {
  for (const [name, started] of Object.entries(ATTEMPTS)) {
    const here = untimedWorld(t);
    const { path } = await here.make(42);
    const [first, tip] = [unpushed(path, 'one'), unpushed(path, 'two')];
    writeFileSync(join(path, 'one'), 'edited, not committed\n');
    writeFileSync(join(path, 'loose'), 'never added\n');
    const { over, start } = started(here);

    const made = await here.make(42, over);

    assert.deepEqual(keptIn(here.repository), { [`${KEPT}/${tip}`]: tip }, name);
    gitIn(here.repository, 'reflog', 'expire', '--expire=now', '--all');
    gitIn(here.repository, 'gc', '-q', '--prune=now');
    assert.equal(gitIn(here.repository, 'rev-parse', `${KEPT}/${tip}~1`).trim(), first, name);
    assert.deepEqual(['one', 'two'].map((file) => gitIn(here.repository, 'show', `${KEPT}/${tip}:${file}`)), ['one\n', 'two\n'], `${name}: the commits alone, and not the edit`);
    assert.equal(headOf(made.path), start, name);
    assert.deepEqual(['one', 'two', 'loose'].filter((file) => existsSync(join(made.path, file))), [], `${name}: no file of the earlier attempt`);
  }
});

// The break: git answers another spelling of the branch, or the kept name already follows it, so the reset takes the commits.
// proves R-WORK-82
test('commits never pushed are still there once git has collected what nothing names, however git spells the card\'s branch and whatever already holds the kept name', async (t) => {
  const gone = (here, path) => removeWorktreeAt(here.repository, path);
  const cases = {
    'a name with a decomposed accent, which git can answer composed': { topic: 'rigger-{number}-e\u0301', prepared: gone },
    'the kept name a symbolic ref to the card\'s branch': { prepared: (here, path, tip) => gitIn(here.repository, 'symbolic-ref', `${KEPT}/${tip}`, 'refs/heads/rigger-42') },
    'the branch made in another case, by an earlier topic': { before: 'Rigger-{number}', prepared: gone },
  };
  const lost = [];
  for (const [name, { topic = 'rigger-{number}', before = topic, prepared }] of Object.entries(cases)) {
    const here = untimedWorld(t);
    const { path } = await here.make(42, { topic: before });
    const tip = unpushed(path, 'one');
    prepared(here, path, tip);

    // The disk says whether the name the card now has is the branch that holds the commits, or another beside it.
    const holds = (named) => existsSync(join(here.repository, '.git', 'refs', 'heads', named.replace('{number}', '42')));
    assert.ok(holds(before), `the premise: ${name}, its branch a file`);
    const same = holds(topic);
    const said = [];

    const { kept } = await here.make(42, { topic, keeping: ({ ref }) => said.push(ref) });

    const refs = kept.map(({ ref }) => ref);
    assert.deepEqual(l1(here.events(), 42, 'workspace.kept').map(({ ref }) => ref), refs, `${name}: the set recorded is the one answered, so a maker is told of it`);
    assert.deepEqual(said, refs, `${name}: and the one announced`);
    assert.deepEqual(refs.map((ref) => gitIn(here.repository, 'rev-parse', ref).trim()), same ? [tip] : [], `${name}: ${same ? 'one branch' : 'two branches'}`);
    gitIn(here.repository, 'reflog', 'expire', '--expire=now', '--all');
    gitIn(here.repository, 'gc', '-q', '--prune=now');
    if (!gitIn(here.repository, 'cat-file', '--batch-all-objects', '--batch-check').includes(`${tip} commit`)) lost.push(name);
    if (!same) assert.equal(gitIn(here.repository, 'rev-parse', `refs/heads/${before.replace('{number}', '42')}`).trim(), tip, `${name}: the other branch is where it was`);
  }
  assert.deepEqual(lost, []);
});

// The break: a second set takes the first one's place, or moves it.
// proves R-WORK-82
test('a card that already has a kept set gets another beside it, and the first stays as it was', async (t) => {
  const here = untimedWorld(t);
  const { path } = await here.make(42);
  const first = unpushed(path, 'one');
  await here.make(42);
  assert.deepEqual(keptIn(here.repository), { [`${KEPT}/${first}`]: first });

  const second = unpushed(path, 'two');
  const { kept } = await here.make(42);

  assert.deepEqual(keptIn(here.repository), { [`${KEPT}/${first}`]: first, [`${KEPT}/${second}`]: second });
  assert.deepEqual(kept.map(({ ref }) => ref).sort(), Object.keys(keptIn(here.repository)));
});

// The break: Rigger keeps what is not a loss, so each maker is told of work it already has.
// proves R-WORK-82
test('no set is kept where card 42 has no branch, no commit past its start, or only commits that were pushed, whether or not the next start holds them', async (t) => {
  const cases = {
    'no branch': async () => ({}),
    'a branch with no commit of its own': async (here) => { await here.make(42); return {}; },
    'pushed, and the next start is at them, though no remote-tracking ref names them, as in a clone of one branch': async (here) => {
      gitIn(here.repository, 'config', 'remote.origin.fetch', '+refs/heads/main:refs/remotes/origin/main');
      const { path } = await here.make(42);
      const head = unpushed(path, 'one');
      gitIn(path, 'push', '-q', 'origin', 'rigger-42');
      assert.equal(gitIn(here.repository, 'for-each-ref', '--contains', head, 'refs/remotes'), '', 'the premise: git keeps no record of the push');
      return { head };
    },
    'uncommitted edits alone': async (here) => { writeFileSync(join((await here.make(42)).path, 'loose'), 'loose\n'); return {}; },
    'pushed, and the next start is a fresh one': async (here) => {
      const { path } = await here.make(42);
      unpushed(path, 'one');
      gitIn(path, 'push', '-q', 'origin', 'rigger-42');
      return {};
    },
    'pushed, and the next start is at them': async (here) => {
      const { path } = await here.make(42);
      const head = unpushed(path, 'one');
      gitIn(path, 'push', '-q', 'origin', 'rigger-42');
      return { head };
    },
    'pushed to another branch of the forge': async (here) => {
      const { path } = await here.make(42);
      unpushed(path, 'one');
      gitIn(path, 'push', '-q', 'origin', 'HEAD:refs/heads/elsewhere');
      return {};
    },
  };
  for (const [name, prepared] of Object.entries(cases)) {
    const here = untimedWorld(t);
    const over = await prepared(here);

    const { kept } = await here.make(42, over);

    assert.deepEqual(keptIn(here.repository), {}, name);
    assert.deepEqual(kept, [], name);
    assert.deepEqual(here.events().filter(({ event }) => event === 'workspace.kept'), [], name);
  }
});

// The break: a deleted branch's commits go unkept for good, or are kept while git's own record still holds them.
// proves R-WORK-82
test('commits pushed and then deleted from the forge are not kept while git\'s record of that branch stands, and are kept once it is pruned', async (t) => {
  const here = untimedWorld(t);
  const { path } = await here.make(42);
  const tip = unpushed(path, 'one');
  gitIn(path, 'push', '-q', 'origin', 'rigger-42');
  gitIn(here.origin, 'update-ref', '-d', 'refs/heads/rigger-42');
  await here.make(42);
  assert.deepEqual(keptIn(here.repository), {}, 'the remote-tracking ref stands');

  gitIn(path, 'reset', '-q', '--hard', tip);
  gitIn(here.repository, 'fetch', '-q', '--prune', 'origin');
  await here.make(42);

  assert.deepEqual(keptIn(here.repository), { [`${KEPT}/${tip}`]: tip });
});

/** What a failed attempt at card 42 must leave as it was: its branch, its worktrees and every file at its workspace path. */
const standing = (here) => ({ branch: branchAt(here.repository, 'rigger-42'), worktrees: worktreeList(here.repository), contents: contents(join(here.root, 'rigger-42')) });

// The break: the old workspace goes, or its branch is reset, though git kept nothing.
// proves R-WORK-82, R-FAIL-8
test('where git refuses to keep the commits, the attempt fails as a workspace not made, naming why, with the branch and the earlier workspace as they were', async (t) => {
  for (const [name, started] of Object.entries(ATTEMPTS)) {
    const here = untimedWorld(t);
    const { path } = await here.make(42);
    const tip = unpushed(path, 'one');
    writeFileSync(join(path, 'loose'), 'never added\n');
    gitIn(here.repository, 'update-ref', KEPT, headOf(here.repository));
    const { over } = started(here);
    const before = standing(here);

    await assert.rejects(here.make(42, over), (failure) => failure.code === WORKSPACE_NOT_MADE && failure.message.includes(path) && failure.message.includes(`${KEPT}/${tip}`), name);

    assert.deepEqual(standing(here), before, name);
    assert.equal(before.branch, tip, name);
    assert.deepEqual(Object.keys(keptIn(here.repository)), [KEPT], name);
    assert.deepEqual(here.events().filter(({ event }) => event === 'workspace.kept'), [], name);
  }
});

// The break: what a refused record leaves is cleared, or the next attempt makes a second set of it.
// proves R-WORK-82, R-RECORD-9
test('where the sink refuses workspace.kept, the attempt fails as a refused event with the branch and the earlier workspace as they were, and the next attempt keeps and records the same set', async (t) => {
  for (const [name, started] of Object.entries(ATTEMPTS)) {
    const here = untimedWorld(t);
    const { path } = await here.make(42);
    const tip = unpushed(path, 'one');
    writeFileSync(join(path, 'loose'), 'never added\n');
    const { over, start } = started(here);
    const before = standing(here);
    const said = [];
    const keeping = (set) => said.push(set);

    await assert.rejects(here.make(42, { ...over, keeping, sink: refusing(here.sink, 'workspace.kept') }), (failure) => failure.code === EVENT_REFUSED && failure.unrecorded.some(({ event }) => event === 'workspace.kept'), name);

    assert.deepEqual(standing(here), before, name);
    assert.deepEqual(keptIn(here.repository), { [`${KEPT}/${tip}`]: tip }, name);
    const set = { ref: `${KEPT}/${tip}`, count: 1, start };
    assert.deepEqual(said, [{ card: 42, ...set }], `${name}: the set is handed on though its record is refused`);

    await here.make(42, { ...over, keeping });

    assert.deepEqual(keptIn(here.repository), { [`${KEPT}/${tip}`]: tip }, name);
    assert.deepEqual(l1(here.events(), 42, 'workspace.kept').map(({ ref, count, start: from }) => ({ ref, count, start: from })), [set], name);
    assert.deepEqual(said, [{ card: 42, ...set }, { card: 42, ...set }], name);
  }
});

// The break: the count is of every commit the branch has, or leaves out what only main's new start lacks.
// proves R-WORK-82
test('a kept set is counted by the commits that neither the starting commit nor a remote-tracking ref holds', async (t) => {
  const here = untimedWorld(t);
  const { path } = await here.make(42);
  unpushed(path, 'one');
  gitIn(path, 'push', '-q', 'origin', 'rigger-42');
  unpushed(path, 'two');
  unpushed(path, 'three');

  await here.make(42);

  assert.deepEqual(l1(here.events(), 42, 'workspace.kept').map(({ count, start }) => ({ count, start })), [{ count: 2, start: gitIn(here.origin, 'rev-parse', 'main').trim() }]);
});

// The break: a refused attempt changes git's refs, or prints a set though nothing was at risk.
// proves R-WORK-82, R-WORK-14, R-WORK-15, R-WORK-16, R-WORK-17, R-FAIL-8
test('an attempt at card 42 that a check refuses keeps no set, though its branch holds commits never pushed', async (t) => {
  const at = (here) => join(here.root, 'rigger-42');
  /** Card 42's workspace gone, and its branch left with a commit never pushed. */
  const branchAlone = async (here) => { const { path } = await here.make(42); unpushed(path, 'one'); removeWorktreeAt(here.repository, path); };
  const cases = {
    'R-WORK-14, a plain directory': { code: 'WORKSPACE_REFUSED', prepared: async (here) => { await branchAlone(here); mkdirSync(at(here)); return {}; } },
    'R-WORK-15, another branch': { code: 'WORKSPACE_REFUSED', prepared: async (here) => { await branchAlone(here); worktreeAt(here.repository, at(here), 'owner-42'); return {}; } },
    'R-WORK-16, the worktree handed as the repository': { code: 'WORKSPACE_REFUSED', prepared: async (here) => { const { path } = await here.make(42); unpushed(path, 'one'); return { repository: path }; } },
    'R-WORK-17, a worktree inside it': { code: 'WORKSPACE_REFUSED', prepared: async (here) => { const { path } = await here.make(42); unpushed(path, 'one'); worktreeAt(here.repository, join(path, 'inner'), 'inner'); return {}; } },
    'the branch checked out elsewhere': { code: 'BRANCH_ELSEWHERE', prepared: async (here) => { unpushed(worktreeAt(here.repository, join(here.directory, 'elsewhere'), 'rigger-42'), 'one'); return {}; } },
    'the forge line moved': { code: 'LINE_MOVED', prepared: async (here) => { const { path } = await here.make(42); unpushed(path, 'one'); publishCard(here); return { head: headOf(here.repository) }; } },
    'a person\'s lock, its directory gone': { code: WORKSPACE_NOT_MADE, prepared: async (here) => { const { path } = await here.make(42); unpushed(path, 'one'); lockWorktreeAt(here.repository, path, 'a person\'s own'); rmSync(path, { recursive: true }); return {}; } },
  };
  for (const [name, { code, prepared }] of Object.entries(cases)) {
    const here = untimedWorld(t);
    const over = await prepared(here);
    const tip = branchAt(here.repository, 'rigger-42');

    await assert.rejects(here.make(42, over), (failure) => (failure.code === code && failure.message.includes(/^R-WORK-\d+/.exec(name)?.[0] ?? '')) || assert.fail(`${name}: ${failure.code} ${failure.message}`));

    assert.deepEqual(keptIn(here.repository), {}, name);
    assert.equal(branchAt(here.repository, 'rigger-42'), tip, name);
    assert.deepEqual(here.events().filter(({ event }) => event === 'workspace.kept'), [], name);
  }
});

// The break: a name git takes and JavaScript trims is read as another, so its commits are passed over and lost.
// proves R-WORK-82
test('commits never pushed are kept on a branch whose name ends in a space git allows there', async (t) => {
  for (const [name, space] of Object.entries({ 'a no-break space, U+00A0': '\u00a0', 'an ideographic space, U+3000': '\u3000' })) {
    const here = untimedWorld(t);
    const topic = `rigger-{number}${space}`;
    const tip = unpushed((await here.make(42, { topic })).path, 'one');

    const { kept } = await here.make(42, { topic });

    const ref = `refs/rigger/kept/rigger-42${space}/${tip}`;
    assert.deepEqual(kept.map((each) => each.ref), [ref], name);
    assert.equal(gitIn(here.repository, 'rev-parse', ref).trim(), tip, name);
  }
});

// The break: another branch's commits are kept under card 42's name.
// proves R-WORK-82
test('commits on a branch under a directory of card 42\'s branch name are not card 42\'s to keep', async (t) => {
  const here = untimedWorld(t);
  const other = join(here.directory, 'other');
  unpushed(worktreeAt(here.repository, other, 'rigger-42/other'), 'theirs');

  await assert.rejects(here.make(42), (failure) => failure.code === WORKSPACE_NOT_MADE);

  assert.deepEqual(keptIn(here.repository), {});
  assert.deepEqual(here.events().filter(({ event }) => event === 'workspace.kept'), []);
});

// The break: git reads the name of an absent branch inside another branch's name, whose commits are then kept under card 42's name.
// proves R-WORK-82
test('commits on another branch that git may answer for card 42\'s absent one are not card 42\'s to keep, loose or packed', async (t) => {
  for (const within of ['refs/heads', 'REFS/HEADS']) for (const packed of [false, true]) {
    await t.test(`${within}/rigger-42, ${packed ? 'packed' : 'loose'}`, async (each) => {
      const here = untimedWorld(each);
      const tip = unpushed(worktreeAt(here.repository, join(here.directory, 'other'), `${within}/rigger-42`), 'theirs');
      // The disk says whether a loose name in another letter case is this one to git. Packed, it is not on any disk.
      const alike = existsSync(join(here.repository, '.git/refs/heads/refs/heads/rigger-42')) && !(packed && within !== 'refs/heads');
      if (packed) gitIn(here.repository, 'pack-refs', '--all');
      const answered = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'refs/heads/rigger-42'], { cwd: here.repository, env: gitEnvironment(), encoding: 'utf8' }).stdout.trim();
      assert.equal(answered, alike ? tip : '', 'the premise: what git answers for the absent branch');
      const said = [];

      const { kept } = await here.make(42, { keeping: ({ ref }) => said.push(ref) });

      assert.deepEqual([kept, said, keptIn(here.repository), l1(here.events(), 42, 'workspace.kept')], [[], [], {}, []]);
      assert.equal(gitIn(here.repository, 'for-each-ref', '--format=%(refname)', '--points-at', tip).trim(), `refs/heads/${within}/rigger-42`, 'that branch is where it was');
    });
  }
});

// The break: card 1 answers card 10's sets, or a ref somebody wrote beside Rigger's own.
// proves R-WORK-82, R-WORK-83
test('the sets a workspace answers are its own card\'s alone, each with whether it builds on the start and holds commits the start lacks', async (t) => {
  const here = untimedWorld(t);
  const main = gitIn(here.origin, 'rev-parse', 'main').trim();
  for (const card of [1, 10]) unpushed((await here.make(card)).path, `card-${card}`);
  await here.make(10);
  gitIn(here.repository, 'update-ref', 'refs/rigger/kept/rigger-1/notes', main);
  gitIn(here.repository, 'update-ref', `refs/rigger/kept/rigger-1/0/${main}`, main);
  const tip = branchAt(here.repository, 'rigger-1');
  const ref = `refs/rigger/kept/rigger-1/${tip}`;

  assert.deepEqual((await here.make(1)).kept, [{ ref, builds: true, ahead: true, start: main }]);
  const moved = here.push('main moved on');
  assert.deepEqual((await here.make(1)).kept, [{ ref, builds: false, ahead: true, start: moved }]);
  gitIn(here.source, 'fetch', '-q', here.repository, ref);
  gitIn(here.source, 'merge', '-q', '-m', 'merged', 'FETCH_HEAD');
  const merged = here.push('and on');
  assert.deepEqual((await here.make(1)).kept, [{ ref, builds: false, ahead: false, start: merged }]);
});
