// ABOUTME: Covers L0's workspace adapter: making a workspace from the main line, removing one,
// whether a path is a worktree of the repository, the branch-name question, how its git calls fail,
// that they run one at a time per repository, and the one retry it makes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { FETCH_TRIES, workspaces } from '../src/substrate/worktrees.mjs';
import { boundaryReport, sourceTree } from './layer-boundaries.mjs';
import { clonedFromOrigin, gitIn, repositoryAt, worktreeAt, worktreeList } from './git-repository.mjs';
import { fixture, GIT, gitCalls, gitHanging, gitRacing, gitRecording, holding, OUTLIVED, read, scratch, withFirstOnPath } from './process-fixtures.mjs';
import { alive, until } from './process-fixtures.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { preparationStop } from '../src/execution/run.mjs';
import { previousCheckout } from './git-repository.mjs';
import { ADDING } from '../src/substrate/worktrees.mjs';
import { makeWorkspace } from '../src/execution/workspace.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { KINDS, readyCard } from './loop-world.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { pushStream } from '../src/substrate/data-ref.mjs';
import template from '../templates/rigger.config.mjs';
import { pushAtReturn } from '../src/observation/push.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { recording } from '../src/cli/recording.mjs';
import { bareCloneInto } from './git-repository.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { shellQuote } from './process-fixtures.mjs';
import { keeping } from './provider-codex-fixtures.mjs';
import { spawn } from 'node:child_process';
import * as L1 from '../src/execution/workspace.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { ended, holdingCheckout } from './process-fixtures.mjs';
import { hidingOtherAdds } from './process-fixtures.mjs';
import { serviceTemporalNow } from './service-consumer.mjs';

/**
 * A repository whose `origin` is a local bare repository, in a scratch directory torn down with
 * every process naming it. `push` commits in a third repository, the one `origin` was cloned
 * from, and pushes that commit to `origin`'s `main`, handing back its id.
 */
function world(t) {
  const directory = scratch(t);
  hidingOtherAdds(directory);
  const { source, origin, repository } = clonedFromOrigin(directory);
  const push = (message, branch = 'main') => {
    gitIn(source, 'commit', '-q', '--allow-empty', '-m', message);
    gitIn(source, 'push', '-q', origin, `HEAD:refs/heads/${branch}`);
    return gitIn(source, 'rev-parse', 'HEAD').trim();
  };
  return { directory, source, origin, repository, push };
}

/** The commit a checkout's `HEAD` is at, and the branch it has checked out. */
const headOf = (path) => gitIn(path, 'rev-parse', 'HEAD').trim();
const branchOf = (path) => gitIn(path, 'symbolic-ref', '--short', 'HEAD').trim();

// proves R-WORK-58
test('the workspace adapter reads the checked-out line tip after the maker commits', async (t) => {
  const { directory, repository } = world(t);
  const path = join(directory, 'rigger-42');
  const adapter = workspaces({ repository, emitter: keeping() });
  await adapter.make(path, 'rigger-42');
  gitIn(path, 'config', 'user.email', 'fixture@example.invalid');
  gitIn(path, 'config', 'user.name', 'fixture');
  gitIn(path, 'commit', '-q', '--allow-empty', '-m', 'maker work');

  assert.equal(await adapter.tip(path, 'rigger-42'), headOf(path));
});

// proves R-WORK-58
test('a missing workspace yields no line tip and leaves worktree registrations and refs alone', async (t) => {
  const { directory, repository } = world(t);
  const path = join(directory, 'missing-rigger-42');
  const adapter = workspaces({ repository, emitter: keeping() });
  const registrations = worktreeList(repository);
  const refs = gitIn(repository, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads');

  await assert.rejects(adapter.tip(path, 'rigger-42'), /not a linked worktree/);

  assert.equal(existsSync(path), false);
  assert.equal(worktreeList(repository), registrations);
  assert.equal(gitIn(repository, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads'), refs);
});

test('a workspace made on a new branch is at the commit origin\'s default branch held as the call began, one pushed after the clone included, on the branch named', async (t) => {
  const { directory, repository, push } = world(t);
  const pushed = push('after the clone');
  const path = join(directory, 'rigger-1');

  await workspaces({ repository, emitter: keeping() }).make(path, 'rigger-1');

  assert.equal(headOf(path), pushed);
  assert.equal(branchOf(path), 'rigger-1');
});

test('given no refs/remotes/origin/HEAD, a workspace made on a new branch is at the commit origin\'s default branch held as the call began, on the branch named', async (t) => {
  const { directory, repository, push } = world(t);
  gitIn(repository, 'remote', 'set-head', 'origin', '--delete');
  const pushed = push('after the clone');
  const path = join(directory, 'rigger-1');

  await workspaces({ repository, emitter: keeping() }).make(path, 'rigger-1');

  assert.equal(headOf(path), pushed);
  assert.equal(branchOf(path), 'rigger-1');
});

test('given origin\'s default branch changed after the clone, a workspace made on a new branch is at that branch\'s tip as the call began, on the branch named', async (t) => {
  const { directory, origin, source, repository, push } = world(t);
  push('on main');
  const pushed = push('on trunk', 'trunk');
  // main moves on from before trunk's commit, so no fetch of main brings that commit.
  gitIn(source, 'reset', '-q', '--hard', 'HEAD~1');
  push('main moves on');
  gitIn(origin, 'symbolic-ref', 'HEAD', 'refs/heads/trunk');
  const path = join(directory, 'rigger-1');

  await workspaces({ repository, emitter: keeping() }).make(path, 'rigger-1');

  assert.equal(headOf(path), pushed);
  assert.equal(branchOf(path), 'rigger-1');
});

test('given the branch exists locally at another commit, checked out nowhere, the workspace made on it is at the main line\'s commit', async (t) => {
  const { directory, repository, push } = world(t);
  const earlier = headOf(repository);
  gitIn(repository, 'branch', 'rigger-1', earlier);
  const pushed = push('after the clone');
  const path = join(directory, 'rigger-1');

  await workspaces({ repository, emitter: keeping() }).make(path, 'rigger-1');

  assert.notEqual(earlier, pushed);
  assert.equal(headOf(path), pushed);
  assert.equal(branchOf(path), 'rigger-1');
});

/** The real path of every worktree `git worktree list --porcelain` lists in `repository`. */
const listed = (repository) => worktreeList(repository)
  .split('\n').filter((line) => line.startsWith('worktree ')).map((line) => realpathOrSelf(line.slice('worktree '.length)));

/** `path`'s real path, or `path` itself where nothing is there to resolve. */
function realpathOrSelf(path) {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

test('given the branch checked out in a registered worktree whose directory is gone, a workspace made on it at that path exists on the branch, listed once', async (t) => {
  const { directory, repository } = world(t);
  const path = join(directory, 'rigger-1');
  worktreeAt(repository, path, 'rigger-1');
  const real = realpathSync(path);
  rmSync(path, { recursive: true, force: true });

  await workspaces({ repository, emitter: keeping() }).make(path, 'rigger-1');

  assert.equal(branchOf(path), 'rigger-1');
  assert.equal(listed(repository).filter((each) => each === real).length, 1);
});

test('removing a workspace the module made leaves no directory at its path, and no entry for its real path in git worktree list', async (t) => {
  const { directory, repository } = world(t);
  const path = join(directory, 'rigger-1');
  const adapter = workspaces({ repository, emitter: keeping() });
  await adapter.make(path, 'rigger-1');
  const real = realpathSync(path);
  writeFileSync(join(path, 'uncommitted'), 'left by an attempt\n');

  await adapter.remove(path);

  assert.equal(existsSync(path), false);
  assert.deepEqual(listed(repository).filter((each) => each === real), []);
});

/** A directory at `path` holding one file, made by the test rather than by git. */
function plainDirectory(path) {
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, 'file'), 'not a worktree\n');
  return path;
}

test('a plain directory holding a file, outside every repository, is not a worktree of the repository', async (t) => {
  const { directory, repository } = world(t);
  const path = plainDirectory(join(directory, 'plain'));

  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(path), false);
});

test('a plain directory holding a file, inside the repository\'s own working tree, is not a worktree of the repository', async (t) => {
  const { repository } = world(t);
  const path = plainDirectory(join(repository, 'plain'));

  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(path), false);
});

test('a worktree of the repository is one, and a subdirectory of it is not', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  const below = plainDirectory(join(path, 'below'));
  const adapter = workspaces({ repository, emitter: keeping() });

  assert.equal(await adapter.isWorktree(path), true);
  assert.equal(await adapter.isWorktree(below), false);
});

test('a worktree of a different repository is not a worktree of the repository', async (t) => {
  const { directory, repository } = world(t);
  const other = repositoryAt(join(directory, 'other'), { README: 'other\n' });
  const path = worktreeAt(other, join(directory, 'rigger-1'), 'rigger-1');

  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(path), false);
});

test('a worktree of the repository named through a symbolic link is a worktree of the repository', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  const link = join(directory, 'link');
  symlinkSync(path, link);

  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(link), true);
});

test('the repository\'s own main working tree is not a worktree of the repository, although git worktree list lists it', async (t) => {
  const { repository } = world(t);

  assert.ok(listed(repository).includes(realpathSync(repository)), 'git worktree list does not list the main working tree, so this test proves nothing');
  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(repository), false);
});

test('a plain directory holding a file, where a worktree of the repository was deleted without git, is not a worktree of the repository, although git still lists it', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  rmSync(path, { recursive: true, force: true });
  plainDirectory(path);

  assert.ok(listed(repository).includes(realpathSync(path)), 'git worktree list does not list the stale registration, so this test proves nothing');
  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(path), false);
});

test('a plain directory holding a file, where a locked worktree of the repository was deleted without git, is not a worktree of the repository', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1', '--lock');
  rmSync(path, { recursive: true, force: true });
  plainDirectory(path);

  assert.ok(listed(repository).includes(realpathSync(path)), 'git worktree list does not list the locked registration, so this test proves nothing');
  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(path), false);
});

test('a worktree of a different repository, made where a worktree of the repository was deleted without git, is not a worktree of the repository', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  rmSync(path, { recursive: true, force: true });
  const other = repositoryAt(join(directory, 'other'), { README: 'other\n' });
  worktreeAt(other, path, 'other-1');

  assert.ok(listed(repository).includes(realpathSync(path)), 'git worktree list does not list the stale registration, so this test proves nothing');
  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(path), false);
});

test('an adapter handed the repository through a symbolic link answers no for its main working tree and yes for its worktree', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  const link = join(directory, 'repository-link');
  symlinkSync(repository, link);
  const adapter = workspaces({ repository: link, emitter: keeping() });

  assert.equal(await adapter.isWorktree(repository), false);
  assert.equal(await adapter.isWorktree(path), true);
});

test('the repository\'s main working tree named through a symbolic link is not a worktree of the repository, compared by real path', async (t) => {
  const { directory, repository } = world(t);
  const link = join(directory, 'link');
  symlinkSync(repository, link);

  assert.equal(await workspaces({ repository, emitter: keeping() }).isWorktree(link), false);
});

test('L0\'s recognition answers, for a linked worktree of the repository, the branch it has checked out, named directly or through a symbolic link, and no lock', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  const link = join(directory, 'link');
  symlinkSync(path, link);
  const adapter = workspaces({ repository, emitter: keeping() });

  assert.deepEqual(await adapter.registration(path), { branch: 'rigger-1', detached: false, locked: undefined });
  assert.deepEqual(await adapter.registration(link), { branch: 'rigger-1', detached: false, locked: undefined });
});

test('L0\'s recognition answers, for a linked worktree of the repository whose HEAD is detached, that it is detached, on no branch', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  gitIn(path, 'checkout', '-q', '--detach');

  assert.deepEqual(await workspaces({ repository, emitter: keeping() }).registration(path), { branch: undefined, detached: true, locked: undefined });
});

test('L0\'s recognition answers, for a registration whose directory is gone, its branch and the reason it is locked, and nothing for a path git does not list', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1', '--lock', '--reason', 'a person\'s lock');
  rmSync(path, { recursive: true, force: true });
  const adapter = workspaces({ repository, emitter: keeping() });

  assert.deepEqual(await adapter.registration(path), { branch: 'rigger-1', detached: false, locked: 'a person\'s lock' });
  assert.equal(await adapter.registration(join(directory, 'rigger-2')), undefined);
});

test('L0 answers the top level git reports for the path it was handed, a subdirectory of a linked worktree included', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1');
  const below = plainDirectory(join(path, 'below'));

  assert.equal(await workspaces({ repository: below, emitter: keeping() }).topLevel(), realpathSync(path));
  assert.equal(await workspaces({ repository, emitter: keeping() }).topLevel(), realpathSync(repository));
});

test('unlocking a locked registration whose directory is gone leaves it listed with no lock', async (t) => {
  const { directory, repository } = world(t);
  const path = worktreeAt(repository, join(directory, 'rigger-1'), 'rigger-1', '--lock', '--reason', ADDING);
  rmSync(path, { recursive: true, force: true });
  const adapter = workspaces({ repository, emitter: keeping() });

  await adapter.unlock(path);

  assert.deepEqual(await adapter.registration(path), { branch: 'rigger-1', detached: false, locked: undefined });
});

test('the lock reason L0 names as the one git worktree add writes is the one git lists for a worktree while git worktree add is making it', async (t) => {
  const { directory, repository } = world(t);
  // A smudge filter runs while git worktree add checks the new worktree's files out, before it
  // takes its lock away, and records what git worktree list --porcelain -z prints then.
  const seen = join(directory, 'seen');
  const filter = fixture(scratch(t), 'smudge', [
    `env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE -u GIT_COMMON_DIR '${GIT}' -C '${repository}' worktree list --porcelain -z > '${seen}'`,
    'exec cat',
  ].join('\n'));
  writeFileSync(join(repository, '.gitattributes'), 'spied filter=spy\n');
  writeFileSync(join(repository, 'spied'), 'spied\n');
  gitIn(repository, 'add', '.gitattributes', 'spied');
  gitIn(repository, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-qm', 'a file the filter sees');
  gitIn(repository, 'config', 'filter.spy.smudge', filter);
  gitIn(repository, 'config', 'filter.spy.clean', 'cat');
  const path = join(directory, 'rigger-1');

  worktreeAt(repository, path, 'rigger-1');

  const entry = readFileSync(seen, 'utf8').split('\0\0').find((record) => record.startsWith(`worktree ${realpathSync(path)}\0`));
  assert.ok(entry, `git listed no worktree at ${path} while making it: ${JSON.stringify(readFileSync(seen, 'utf8'))}`);
  assert.ok(entry.split('\0').includes(`locked ${ADDING}`), `git listed ${JSON.stringify(entry)}, and L0 names ${JSON.stringify(ADDING)}`);
  assert.equal(await workspaces({ repository, emitter: keeping() }).registration(path).then((held) => held.locked), undefined);
});

test('a git call its timeout ends rejects, naming the git command and the timeout', async (t) => {
  const { repository } = world(t);
  const hanging = gitHanging(holding(t));

  await assert.rejects(
    workspaces({ repository, emitter: keeping(), git: hanging, timeout: OUTLIVED }).isWorktree(repository),
    (error) => error.message.includes(`${hanging} rev-parse`) && error.message.includes(`${OUTLIVED} ms`),
  );

  // The failure its timeout ends carries git's exit and its whole standard error, as one that exits does.
  const speaking = fixture(scratch(t), 'git', ['printf \'fixture first line\\nfixture second line\\n\' >&2', '/usr/bin/mkfifo "$here/git-hold"', 'read answer < "$here/git-hold"'].join('\n'));
  const ended = await workspaces({ repository, emitter: keeping(), git: speaking, timeout: OUTLIVED }).topLevel().then(() => undefined, (error) => error);
  assert.equal(ended?.message, `\`${speaking} rev-parse --path-format=absolute --show-toplevel\` ran past its timeout of ${OUTLIVED} ms, and L0 ended it`);
  assert.deepEqual({ exit: typeof ended.exit, stderr: ended.stderr }, { exit: 'number', stderr: 'fixture first line\nfixture second line\n' }, 'failed() timeout fields');
});

test('a git call that exits non-zero rejects, naming the git command, its exit code and the first line of its standard error', async (t) => {
  const { repository } = world(t);
  const failing = fixture(scratch(t), 'git', 'echo "the first line" >&2\necho "the second line" >&2\nexit 3');

  await assert.rejects(
    workspaces({ repository, emitter: keeping(), git: failing }).remove(join(repository, 'nowhere')),
    (error) => error.message.includes(`${failing} worktree remove`) && error.message.includes('exited 3')
      && error.message.includes('the first line') && !error.message.includes('the second line'),
  );
});

test('given GIT_DIR naming a second repository in the calling process, making a workspace leaves that repository\'s git worktree list byte-identical', async (t) => {
  const { directory, repository } = world(t);
  const second = repositoryAt(join(directory, 'second'), { README: 'second\n' });
  const before = worktreeList(second);
  const held = process.env.GIT_DIR;
  process.env.GIT_DIR = join(second, '.git');
  try {
    await workspaces({ repository, emitter: keeping() }).make(join(directory, 'rigger-1'), 'rigger-1');
  } finally {
    if (held === undefined) delete process.env.GIT_DIR;
    else process.env.GIT_DIR = held;
  }

  assert.equal(worktreeList(second), before);
  assert.equal(branchOf(join(directory, 'rigger-1')), 'rigger-1');
});

test('a workspace is made with --no-track -B, leaves the repository\'s config byte-identical, and its branch has no upstream', async (t) => {
  const { directory, repository } = world(t);
  const recording = gitRecording(scratch(t));
  const config = join(repository, '.git', 'config');
  const before = readFileSync(config);
  const path = join(directory, 'rigger-1');

  await workspaces({ repository, emitter: keeping(), git: recording }).make(path, 'rigger-1');

  const adds = gitCalls(dirname(recording)).filter((call) => call.startsWith('worktree add '));
  assert.equal(adds.length, 1);
  assert.match(adds[0], / --no-track -B rigger-1 /);
  assert.deepEqual(readFileSync(config), before);
  assert.equal(gitIn(repository, 'for-each-ref', '--format=%(upstream)', 'refs/heads/rigger-1'), '\n');
});

/** What git itself answers to `git check-ref-format --branch <name>`: its exit code and standard error. */
function gitOnBranchName(name) {
  const { status, stderr } = spawnSync('git', ['check-ref-format', '--branch', name], { encoding: 'utf8', env: gitEnvironment() });
  return { status, first: stderr.split('\n')[0] };
}

test('asked whether git accepts a name as a branch, the answer is yes for rigger-1, and no for rigger-1.lock carrying git\'s first line of standard error', async (t) => {
  const { repository } = world(t);
  const adapter = workspaces({ repository, emitter: keeping() });
  const refused = gitOnBranchName('rigger-1.lock');
  assert.equal(gitOnBranchName('rigger-1').status, 0);
  assert.notEqual(refused.status, 0);

  assert.deepEqual(await adapter.acceptsBranch('rigger-1'), { accepted: true });
  assert.deepEqual(await adapter.acceptsBranch('rigger-1.lock'), { accepted: false, why: refused.first });
});

/** What git prints to `git check-ref-format --branch <name>` in the repository at `repository`, and its exit code. */
function gitPrintsBranch(name, repository) {
  const { status, stdout } = spawnSync('git', ['-C', repository, 'check-ref-format', '--branch', name], { encoding: 'utf8', env: gitEnvironment() });
  return { status, stdout };
}

test('given a repository whose previous checkout is owner-feature, holding a commit not on the main line, L0 answers no to @{-1}, naming @{-1} and the name git expanded it to', async (t) => {
  const { repository } = world(t);
  previousCheckout(repository, 'owner-feature');
  const printed = gitPrintsBranch('@{-1}', repository);
  assert.equal(printed.status, 0, 'git refuses @{-1}, so this test proves nothing');
  assert.equal(printed.stdout, 'owner-feature\n');

  const { accepted, why } = await workspaces({ repository, emitter: keeping() }).acceptsBranch('@{-1}');

  assert.equal(accepted, false);
  assert.ok(why.includes('@{-1}') && why.includes('owner-feature'), why);
});

test('for each name git check-ref-format --branch accepts here, L0 answers no where git prints it back changed, naming both, and yes where git prints it back unchanged', async (t) => {
  const { repository } = world(t);
  previousCheckout(repository, 'owner-feature');
  const adapter = workspaces({ repository, emitter: keeping() });
  let changed = 0;
  for (const name of ['@{-1}', '@', 'rigger-1', 'a/b', 'owner-feature']) {
    const printed = gitPrintsBranch(name, repository);
    assert.equal(printed.status, 0, `git refuses ${name}, so it is no case of this test`);
    const answer = await adapter.acceptsBranch(name);
    if (printed.stdout === `${name}\n`) {
      assert.deepEqual(answer, { accepted: true }, name);
    } else {
      changed += 1;
      assert.equal(answer.accepted, false, name);
      assert.ok(answer.why.includes(name) && answer.why.includes(printed.stdout.trim()), answer.why);
    }
  }
  assert.ok(changed > 0, 'git printed back every name unchanged, so the test proves nothing of a changed one');
});

test('the branch-name question runs git check-ref-format --branch through the process adapter under gitEnvironment(), as a git stand-in first on PATH records', async (t) => {
  const { repository } = world(t);
  const directory = scratch(t);
  // The adapter starts each command as the leader of a process group of its own, so the stand-in
  // records whether its group is its own pid, and whether GIT_DIR reached it.
  fixture(directory, 'git', [
    'printf \'%s|%s|%s\\n\' "$*" "${GIT_DIR-unset}" "$(/bin/ps -o pgid= -p $$ | /usr/bin/tr -d \' \')=$$" >> "$here/git-calls"',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  const held = process.env.GIT_DIR;
  process.env.GIT_DIR = join(repository, '.git');
  try {
    await withFirstOnPath(directory, () => workspaces({ repository, emitter: keeping() }).acceptsBranch('rigger-1'));
  } finally {
    if (held === undefined) delete process.env.GIT_DIR;
    else process.env.GIT_DIR = held;
  }

  const [call, ...rest] = gitCalls(directory);
  assert.deepEqual(rest, []);
  const [args, gitDir, group] = call.split('|');
  const [pgid, pid] = group.split('=');
  assert.equal(args, 'check-ref-format --branch rigger-1');
  assert.equal(gitDir, 'unset');
  assert.equal(pgid, pid);
});

/**
 * A `git` stand-in in `directory` that hands each call on to the real git, and appends to
 * `git-times` the wall-clock seconds at which that git started and ended, and the call's
 * arguments. The times bracket the real git's whole run, so two calls whose times overlap ran at once.
 */
function gitTiming(directory) {
  const now = '/usr/bin/perl -MTime::HiRes=time -e \'printf "%.6f", time\'';
  return fixture(directory, 'git', [
    `started=$(${now})`,
    `'${GIT}' "$@"`,
    'status=$?',
    `ended=$(${now})`,
    'printf \'%s %s %s\\n\' "$started" "$ended" "$*" >> "$here/git-times"',
    'exit $status',
  ].join('\n'));
}

/** Each call the timing stand-in in `directory` recorded, in the order they started. */
const timings = (directory) => read(directory, 'git-times').split('\n').map((line) => {
  const [started, ended, ...args] = line.split(' ');
  return { started: Number(started), ended: Number(ended), args: args.join(' ') };
}).sort((a, b) => a.started - b.started);

test('two git calls on one repository never run at once, for every git operation the module makes, through two adapters naming it by its main working tree and by a linked worktree, as a git stand-in\'s start and end times show', async (t) => {
  const { directory, repository, push } = world(t);
  const timing = gitTiming(scratch(t));
  const made = worktreeAt(repository, join(directory, 'made'), 'made');
  const linked = worktreeAt(repository, join(directory, 'linked'), 'linked');
  push('after the clone');
  // Two adapters naming one repository by two paths, its main working tree and a linked worktree,
  // so the queue is the repository's and not the path's or the adapter's.
  const one = workspaces({ repository, emitter: keeping(), git: timing });
  const two = workspaces({ repository: linked, emitter: keeping(), git: timing });

  await Promise.all([
    one.make(join(directory, 'rigger-1'), 'rigger-1'),
    two.make(join(directory, 'rigger-2'), 'rigger-2'),
    one.remove(made),
    two.isWorktree(made),
    one.acceptsBranch('rigger-3'),
    two.fetchMainLine(),
  ]);

  const calls = timings(dirname(timing));
  for (const operation of ['ls-remote', 'fetch', 'worktree add', 'worktree remove', 'worktree prune', 'rev-parse', '-C', 'check-ref-format']) {
    assert.ok(calls.some((call) => call.args.startsWith(operation)), `no ${operation} was recorded, so the test does not cover it:\n${calls.map((call) => call.args).join('\n')}`);
  }
  for (let i = 1; i < calls.length; i += 1) {
    assert.ok(calls[i].started >= calls[i - 1].ended, `\`${calls[i].args}\` started at ${calls[i].started}, before \`${calls[i - 1].args}\` ended at ${calls[i - 1].ended}`);
  }
});

test('the recognition, the top-level question and the unlock never run at once with another git call on one repository, as a git stand-in\'s start and end times show', async (t) => {
  const { directory, repository } = world(t);
  const timing = gitTiming(scratch(t));
  const locked = worktreeAt(repository, join(directory, 'locked'), 'locked', '--lock', '--reason', ADDING);
  const linked = worktreeAt(repository, join(directory, 'linked'), 'linked');
  const one = workspaces({ repository, emitter: keeping(), git: timing });
  const two = workspaces({ repository: linked, emitter: keeping(), git: timing });

  await Promise.all([
    one.registration(linked),
    two.registration(locked),
    one.topLevel(),
    two.unlock(locked),
    one.make(join(directory, 'rigger-1'), 'rigger-1'),
  ]);

  const calls = timings(dirname(timing));
  for (const operation of ['worktree list', 'worktree unlock', 'rev-parse', 'worktree add']) {
    assert.ok(calls.some((call) => call.args.startsWith(operation)), `no ${operation} was recorded, so the test does not cover it:\n${calls.map((call) => call.args).join('\n')}`);
  }
  for (let i = 1; i < calls.length; i += 1) {
    assert.ok(calls[i].started >= calls[i - 1].ended, `\`${calls[i].args}\` started at ${calls[i].started}, before \`${calls[i - 1].args}\` ended at ${calls[i - 1].ended}`);
  }
});

/** How many calls the stand-in in `directory` failed as a lost fetch race. */
const raced = (directory) => (existsSync(join(directory, 'raced')) ? Number(read(directory, 'raced')) : 0);

test('a fetch whose first try another fetch beat to the remote-tracking ref is retried, the call succeeds, and the retry is an L0 event naming the ref', async (t) => {
  const { directory, repository, push } = world(t);
  const standIn = gitRacing(scratch(t), 1);
  const pushed = push('after the clone');
  const emitter = keeping();

  await workspaces({ repository, emitter, git: standIn }).make(join(directory, 'rigger-1'), 'rigger-1');

  assert.equal(raced(dirname(standIn)), 1);
  assert.equal(headOf(join(directory, 'rigger-1')), pushed);
  assert.deepEqual(emitter.events.filter(({ event }) => event === 'fetch.retried').map(({ ref }) => ref), ['refs/remotes/origin/main']);
});

test('a fetch whose every try another fetch beat to the remote-tracking ref rejects after the count the code names, naming the ref and the count', async (t) => {
  const { directory, repository } = world(t);
  const standIn = gitRacing(scratch(t), FETCH_TRIES + 1);

  await assert.rejects(
    workspaces({ repository, emitter: keeping(), git: standIn }).make(join(directory, 'rigger-1'), 'rigger-1'),
    (error) => error.message.includes('refs/remotes/origin/main') && error.message.includes(`${FETCH_TRIES} tries`),
  );
  assert.equal(raced(dirname(standIn)), FETCH_TRIES);
});

test('a fetch failing with any other standard error is not retried', async (t) => {
  const { directory, repository } = world(t);
  const failing = fixture(scratch(t), 'git', [
    'if [ "$1" = fetch ]; then echo fetched >> "$here/fetches"; echo "fatal: could not read from remote repository" >&2; exit 128; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  await assert.rejects(workspaces({ repository, emitter: keeping(), git: failing }).fetchMainLine(), /could not read from remote repository/);
  assert.equal(read(dirname(failing), 'fetches'), 'fetched');
});

// proves R-WORK-25
test('a continuing line fetch that times out rejects without changing an existing worktree', async (t) => {
  const { directory, source, repository, push } = world(t);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  const head = push('the maker\'s work', 'rigger-42');
  const path = worktreeAt(repository, join(directory, 'rigger-42'), 'rigger-42');
  writeFileSync(join(path, 'kept'), 'earlier work\n');
  const before = { file: readFileSync(join(path, 'kept')), worktrees: worktreeList(repository) };
  const holdingDirectory = holding(t);
  const hanging = fixture(holdingDirectory, 'git', [
    'if [ "$1" = fetch ]; then /usr/bin/tail -f "$here/hold" > /dev/null & wait; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  await assert.rejects(
    workspaces({ repository, emitter: keeping(), git: hanging, timeout: OUTLIVED }).fetchLineAt('rigger-42', head),
    (error) => error.message.includes('fetch') && error.message.includes(`${OUTLIVED} ms`),
  );

  assert.deepEqual({ file: readFileSync(join(path, 'kept')), worktrees: worktreeList(repository) }, before);
});

// proves R-FAIL-8
test('a continuing line moved, deleted, or unreadable at the forge has a distinct L0 code', async (t) => {
  const { repository, source, origin, push } = world(t);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  const head = push('the maker work', 'rigger-42');
  const adapter = workspaces({ repository, emitter: keeping() });
  const moved = push('later work', 'rigger-42');
  await assert.rejects(adapter.fetchLineAt('rigger-42', head), (error) =>
    error.code === 'FORGE_LINE_MOVED' && error.message.includes(head) && error.message.includes(moved));

  gitIn(source, 'push', '-q', origin, ':refs/heads/rigger-42');
  await assert.rejects(adapter.fetchLineAt('rigger-42', head), (error) =>
    error.code === 'FORGE_LINE_DELETED' && error.message.includes('rigger-42'));

  const failing = fixture(scratch(t), 'git', [
    'if [ "$1" = ls-remote ]; then echo "forge unavailable" >&2; exit 128; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  await assert.rejects(workspaces({ repository, emitter: keeping(), git: failing }).fetchLineAt('rigger-42', head), (error) =>
    error.code === 'FORGE_FETCH_FAILED' && error.message.includes('forge unavailable'));
});

// proves R-FAIL-8
test('a continuing fetch failure, lost retry race, or timed-out forge read carries L0 forge-failure code', async (t) => {
  const { repository, source, push } = world(t);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  const head = push('the maker work', 'rigger-42');
  const failing = fixture(scratch(t), 'git', [
    'if [ "$1" = fetch ]; then echo "fetch unavailable" >&2; exit 128; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  await assert.rejects(workspaces({ repository, emitter: keeping(), git: failing }).fetchLineAt('rigger-42', head),
    (error) => error.code === 'FORGE_FETCH_FAILED' && error.message.includes('fetch unavailable'));

  const racing = gitRacing(scratch(t), FETCH_TRIES + 1);
  await assert.rejects(workspaces({ repository, emitter: keeping(), git: racing }).fetchLineAt('rigger-42', head),
    (error) => error.code === 'FORGE_FETCH_FAILED' && error.message.includes(`${FETCH_TRIES} tries`));

  const held = holding(t);
  const hanging = fixture(held, 'git', [
    'if [ "$1" = ls-remote ]; then /usr/bin/tail -f "$here/hold" > /dev/null & wait; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  await assert.rejects(workspaces({ repository, emitter: keeping(), git: hanging, timeout: OUTLIVED }).fetchLineAt('rigger-42', head),
    (error) => error.code === 'FORGE_FETCH_FAILED' && error.message.includes(`${OUTLIVED} ms`));
});

// proves R-FAIL-8
test('a continuing forge read that answers a non-commit is tagged as a forge failure', async (t) => {
  const { repository, source, push } = world(t);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  const head = push('the maker work', 'rigger-42');
  const standIn = fixture(scratch(t), 'git', [
    'if [ "$1" = cat-file ]; then echo tag; exit 0; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));

  await assert.rejects(workspaces({ repository, emitter: keeping(), git: standIn }).fetchLineAt('rigger-42', head),
    (error) => error.code === 'FORGE_FETCH_FAILED' && error.message.includes('names a tag'));
});

// proves R-FAIL-8, R-WORK-25
test('a refused cat-file timeout event stays EVENT_REFUSED through L1 and gives L2 no retry decision', async (t) => {
  const { directory, source, repository, push } = world(t);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  const head = push('the maker work', 'rigger-42');
  const stand = fixture(holding(t), 'git', [
    'if [ "$1" = cat-file ]; then echo cat-file >> "$here/cat-calls"; /usr/bin/tail -f "$here/hold" > /dev/null & wait; fi',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  const events = [];
  const sink = { emitter: (context) => ({ emit: (event, fields) => {
    if (event === 'timeout.killed') throw new Error('fixture: the sink refuses timeout.killed');
    events.push({ ...context, event, ...fields });
  } }) };
  const root = join(directory, 'worktrees');

  const failure = await withFirstOnPath(dirname(stand), () => makeWorkspace({ root, topic: 'rigger-{number}', card: 42, head, repository, sink, timeout: OUTLIVED }))
    .then(() => assert.fail('the continuing make succeeded'), (error) => error);

  assert.equal(failure.code, EVENT_REFUSED, failure.stack);
  assert.ok(failure.unrecorded.length > 0 && failure.unrecorded.every(({ event }) => event === 'timeout.killed'), failure.message);
  assert.equal(read(dirname(stand), 'cat-calls'), 'cat-file');
  assert.throws(() => nextAction(readyCard(42), KINDS, undefined, {
    provisioning: {}, sink, workspace: { status: 'rejected', reason: failure },
  }), /L2 answers no action/);
  assert.deepEqual(events.filter(({ layer, event }) => layer === 'L2' && event === 'attempt.decided'), []);
});

test('no operation but fetch is retried, whatever its standard error says', async (t) => {
  const { directory, repository } = world(t);
  const made = worktreeAt(repository, join(directory, 'made'), 'made');
  const words = 'error: cannot lock ref \'refs/remotes/origin/main\': is at 1111111111111111111111111111111111111111 but expected 2222222222222222222222222222222222222222';
  // The call whose arguments begin with what `fail` holds fails with the words a lost fetch race
  // prints. Every call is logged, and every other call is handed on to the real git.
  const standIn = fixture(scratch(t), 'git', [
    'echo "$*" >> "$here/calls"',
    'case "$*" in "$(/bin/cat "$here/fail")"*)',
    `  echo "${words}" >&2`,
    '  exit 1',
    'esac',
    `exec '${GIT}' "$@"`,
  ].join('\n'));
  const here = dirname(standIn);
  const adapter = workspaces({ repository, emitter: keeping(), git: standIn });
  const operations = [
    ['ls-remote', () => adapter.make(join(directory, 'rigger-1'), 'rigger-1')],
    ['worktree prune', () => adapter.make(join(directory, 'rigger-1'), 'rigger-1')],
    ['worktree add', () => adapter.make(join(directory, 'rigger-1'), 'rigger-1')],
    ['worktree remove', () => adapter.remove(made)],
    ['rev-parse', () => adapter.isWorktree(made)],
  ];

  const calls = () => (existsSync(join(here, 'calls')) ? read(here, 'calls').split('\n') : []);
  /** How many calls beginning with `operation` `action` made, having failed on the first. */
  const triesOf = async (operation, action) => {
    writeFileSync(join(here, 'fail'), operation);
    const before = calls().length;
    await action();
    return calls().slice(before).filter((call) => call.startsWith(operation)).length;
  };

  for (const [operation, action] of operations) {
    assert.equal(await triesOf(operation, () => assert.rejects(action(), (error) => error.message.includes(words))), 1, operation);
  }
  assert.equal(await triesOf('check-ref-format', async () => {
    assert.deepEqual(await adapter.acceptsBranch('rigger-1'), { accepted: false, why: words });
  }), 1);
});

/** How many times the tests of workspaces made and removed at once repeat. The card names 20. */
const REPETITIONS = 20;

test('three workspaces made at once on one repository all exist on their branches, and three removed at once are none of them listed, in each of 20 repetitions', async (t) => {
  const { directory, repository } = world(t);
  const adapter = workspaces({ repository, emitter: keeping() });
  const cards = ['rigger-1', 'rigger-2', 'rigger-3'];
  const pathOf = (branch) => join(directory, branch);

  for (let repetition = 1; repetition <= REPETITIONS; repetition += 1) {
    await Promise.all(cards.map((branch) => adapter.make(pathOf(branch), branch)));
    const reals = cards.map((branch) => realpathSync(pathOf(branch)));
    assert.deepEqual(cards.map((branch) => branchOf(pathOf(branch))), cards, `repetition ${repetition}`);

    await Promise.all(cards.map((branch) => adapter.remove(pathOf(branch))));
    assert.deepEqual(listed(repository).filter((each) => reals.includes(each)), [], `repetition ${repetition}`);
  }
});

/** The violations `test/layer-boundaries.mjs` reports on this head's src/ with `modules` added. */
const boundaryMessages = (modules) => boundaryReport(new Map([...sourceTree(), ...Object.entries(modules)])).violations.map(({ message }) => message);

test('only src/execution/ imports the workspace adapter: an import from any other directory breaks rule 10, and one from src/execution/ breaks nothing', () => {
  for (const directory of ['cli', 'config', 'observation', 'scheduling', 'workflow', 'substrate/forge']) {
    const file = `src/${directory}/peek.mjs`;
    const up = '../'.repeat(directory.split('/').length);
    const found = boundaryMessages({ [file]: `import { workspaces } from '${up}substrate/worktrees.mjs';\nexport const peek = workspaces;` });
    assert.ok(found.some((message) => message.startsWith(`${file} `) && message.includes('breaks rule 10:')), `${file}:\n${found.join('\n') || '(nothing)'}`);
  }
  assert.deepEqual(boundaryMessages({ 'src/execution/workspace.mjs': "import { workspaces } from '../substrate/worktrees.mjs';\nexport const make = workspaces;\nexport const WORKSPACE_NOT_MADE = 'WORKSPACE_NOT_MADE';\nexport const WORKSPACE_REFUSED = 'WORKSPACE_REFUSED';\nexport const BRANCH_ELSEWHERE = 'BRANCH_ELSEWHERE';\nexport const SCRATCH_REFUSED = 'SCRATCH_REFUSED';\nexport const LINE_MOVED = 'LINE_MOVED';\nexport const LINE_DELETED = 'LINE_DELETED';\nexport const FETCH_FAILED = 'FETCH_FAILED';\nexport const BRANCH_REFUSED = 'BRANCH_REFUSED';\nexport const ROOT_NOT_ABSOLUTE = 'ROOT_NOT_ABSOLUTE';\nexport function workspaceHandle() {}\nexport const topicFor = () => '';\nexport function cardOfBranch() {}\nexport function makeScratch() {}\nexport function judgeDirectoryHandle() {}\nexport function makeEscalationDirectory() {}\nexport function escalationDirectoryHandle() {}\nexport function removeCardDirectories() {}\nexport function listCliFolder() {}\nexport function sweepCliFolder() {}\nexport function judgeSwept() {}\nexport function listJudgeDirectory() {}\nexport function changedTreesKept() {}\nexport function scratchRemovalHandle() {}\nexport function emptyingHandle() {}\nexport function closedCardsHandle() {}" }), []);
});

test('rule 10 follows a namespace import, an import binding no name, a dynamic import, and a re-export relayed through src/execution/', () => {
  const breaks = (modules, file) => {
    const found = boundaryMessages(modules);
    assert.ok(found.some((message) => message.startsWith(`${file} `) && message.includes('breaks rule 10:')), `${file}:\n${found.join('\n') || '(nothing)'}`);
  };
  breaks({ 'src/cli/all.mjs': "import * as adapter from '../substrate/worktrees.mjs';\nexport const all = adapter;" }, 'src/cli/all.mjs');
  breaks({ 'src/cli/bare.mjs': "import '../substrate/worktrees.mjs';" }, 'src/cli/bare.mjs');
  breaks({ 'src/workflow/late.mjs': "export const late = () => import('../substrate/worktrees.mjs');" }, 'src/workflow/late.mjs');
  breaks({
    'src/execution/relay.mjs': "export { workspaces } from '../substrate/worktrees.mjs';",
    'src/scheduling/pull.mjs': "import { workspaces } from '../execution/relay.mjs';\nexport const pull = workspaces;",
  }, 'src/scheduling/pull.mjs');
});

test('a commit origin holds on a branch never fetched is held once fetched, and a worktree made detached at it has HEAD there and makes no branch', async (t) => {
  const { directory, source, repository, push } = world(t);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  const head = push('the maker\'s work', 'rigger-42');
  const adapter = workspaces({ repository, emitter: keeping() });
  const branches = gitIn(repository, 'for-each-ref', 'refs/heads');

  assert.deepEqual(await adapter.holdsAfterFetch(head), { held: true });
  const path = join(directory, 'judges', 'rigger-42', 'reviewer', 'head');
  await adapter.makeDetached(path, head);

  assert.equal(headOf(path), head);
  assert.equal(gitIn(path, 'rev-parse', '--symbolic-full-name', 'HEAD').trim(), 'HEAD');
  assert.equal(gitIn(repository, 'for-each-ref', 'refs/heads'), branches);
});

test('a commit origin does not hold is not held after fetching, and the answer gives git\'s words naming it', async (t) => {
  const { source, repository } = world(t);
  const missing = gitIn(source, 'commit-tree', '-m', 'never pushed', 'HEAD^{tree}').trim();
  const { held, why } = await workspaces({ repository, emitter: keeping() }).holdsAfterFetch(missing);
  assert.equal(held, false);
  assert.ok(why.includes(missing), why);
});

test('an annotated tag\'s own object name, which origin holds, is not held as a commit, though it names one when peeled', async (t) => {
  const { source, origin, repository } = world(t);
  gitIn(source, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'tag', '-a', 'v1', '-m', 'a tag');
  gitIn(source, 'push', '-q', origin, 'refs/tags/v1');
  const tag = gitIn(source, 'rev-parse', 'refs/tags/v1').trim();
  assert.equal(gitIn(source, 'cat-file', '-t', tag).trim(), 'tag');
  const { held, why } = await workspaces({ repository, emitter: keeping() }).holdsAfterFetch(tag);
  assert.equal(held, false);
  assert.ok(why.includes(tag), why);
});

test('a name git does not print back unchanged as a full object name, such as a branch, an abbreviation, an upper-case name or a refspec, is not held, and no ref of the repository changes', async (t) => {
  const { source, repository, push } = world(t);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  const head = push('the maker\'s work', 'rigger-42');
  const adapter = workspaces({ repository, emitter: keeping() });
  const refs = gitIn(repository, 'for-each-ref');
  for (const name of ['main', head.slice(0, 12), head.toUpperCase(), `${head}:refs/heads/taken`, 'refs/heads/rigger-42:refs/heads/taken', '--upload-pack=true']) {
    const { held, why } = await adapter.holdsAfterFetch(name);
    assert.equal(held, false, name);
    assert.ok(why.includes(name), why);
  }
  assert.equal(gitIn(repository, 'for-each-ref'), refs);
});

// The push side's one host test (#1081, reading 7): its default spawn is L0's process adapter,
// which the deterministic tier refuses, so only here does a push run through it.
test('the push side pushes the stream through L0\'s process adapter to a local bare origin, and origin holds the commit it answers, with no tracking ref written under a fetch mapping of refs/rigger/*', async (t) => {
  const { origin, repository } = clonedFromOrigin(scratch(t));
  gitIn(repository, 'config', '--add', 'remote.origin.fetch', '+refs/rigger/*:refs/remotes/origin/rigger/*');
  const stream = Buffer.from('{"event":"one"}\n{"event":"two"}\n');
  const environment = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  const answer = await pushStream({ repository, stream, emitter: keeping(), environment });
  assert.equal(answer.outcome, 'pushed', answer.reason);
  assert.equal(gitIn(origin, 'rev-parse', 'refs/rigger/events').trim(), answer.commit);
  assert.equal(gitIn(origin, 'ls-tree', '--name-only', answer.commit), 'events.jsonl\n');
  assert.equal(gitIn(origin, 'cat-file', 'blob', `${answer.commit}:events.jsonl`), stream.toString('utf8'));
  assert.equal(gitIn(repository, 'for-each-ref', 'refs/remotes/origin/rigger/events'), '');
});

// L5's push of a verb's stream, its one host test (#1122): the push side's default spawn is L0's
// process adapter, which the deterministic tier refuses, so only here does a verb's push run
// through it.
// proves R-RECORD-13
test('recording handed L5\'s push, telemetry.push true, pushes its stream at its return through the push side\'s default spawn and L0\'s process adapter, and origin\'s refs/rigger/events holds that stream', async (t) => {
  const { origin, repository } = clonedFromOrigin(scratch(t));
  const config = { ...template, repo: 'acme/widgets', board: { ...template.board, project: 3 }, temporal: serviceTemporalNow(import.meta.url), telemetry: { push: true } };
  const lines = [];
  // Work that names the repository and its admitted config, and records one event of the run's own, as `once` does.
  const marking = ({ sink, name, admitted }) => {
    name(repository);
    admitted(config);
    sink.emitter({ layer: 'L0' }).emit('stand-in.check', {});
    return { text: 'done', code: 0 };
  };
  const answer = await recording(marking, pushAtReturn({ write: (line) => lines.push(line) }));
  assert.equal(answer.code, 0, answer.text);
  assert.deepEqual(lines, []);
  const events = readEvents(join(repository, '.rigger'));
  const [end] = events.filter(({ event }) => event === 'push.end');
  assert.equal(end?.outcome, 'pushed', JSON.stringify(events));
  assert.equal(gitIn(origin, 'rev-parse', 'refs/rigger/events').trim(), end.commit);
  const stream = events.slice(0, -1).map((event) => `${JSON.stringify(event)}\n`).join('');
  assert.equal(gitIn(origin, 'cat-file', 'blob', `${end.commit}:events.jsonl`), stream);
});

// Host reason: wiring; inherited config must reach real git through the push side and L0.
// Ordinary decision counterpart: test/data-ref.test.mjs :: P33: step 2 refuses a configured push remote or a config read failure, and permits an absent remote
test('the push side refuses all nine inherited remote config cells without a network call or a changed ref', async (t) => {
  for (const scope of ['global file', 'config count', 'config parameters']) {
    for (const key of ['url', 'pushurl', 'fetch']) {
      await t.test(`${scope} / ${key}`, async (t) => {
        const { directory, origin, repository } = world(t);
        const target = bareCloneInto(origin, join(directory, "injected's remote.git"));
        const setting = `remote.rigger-data-push.${key}`;
        const value = key === 'fetch' ? '+refs/rigger/*:refs/heads/stolen/*' : target;
        const environment = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
        if (scope === 'global file') {
          const global = join(directory, 'global-config');
          gitIn(repository, 'config', '--file', global, setting, value);
          environment.GIT_CONFIG_GLOBAL = global;
        } else if (scope === 'config count') {
          Object.assign(environment, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: setting, GIT_CONFIG_VALUE_0: value });
        } else {
          environment.GIT_CONFIG_PARAMETERS = shellQuote(`${setting}=${value}`);
        }
        // Establish that this cell reaches git before testing the push's response to it.
        const configured = spawnSync('git', ['-C', repository, 'config', '--get-regexp', '^remote\\.rigger-data-push\\.'], { env: gitEnvironment(environment), encoding: 'utf8' });
        assert.equal(configured.status, 0, configured.stderr);
        assert.equal(configured.stdout, `${setting} ${value}\n`);
        const repositories = [origin, repository, ...(key === 'fetch' ? [] : [target])];
        const before = repositories.map((root) => gitIn(root, 'for-each-ref'));
        const calls = [];
        const spawn = (call) => {
          calls.push(call.args);
          return runCommand(call);
        };
        const answer = await pushStream({ repository, stream: Buffer.from('inherited config cell\n'), emitter: keeping(), environment, spawn });
        assert.deepEqual({
          outcome: answer.outcome,
          namesRemote: answer.reason?.includes('rigger-data-push') ?? false,
          network: calls.filter((args) => ['ls-remote', 'fetch', 'push'].includes(args[0] === '-c' ? args[2] : args[0])),
          refs: repositories.map((root) => gitIn(root, 'for-each-ref')),
        }, { outcome: 'failed', namesRemote: true, network: [], refs: before });
      });
    }
  }
});

// Host reason: wiring; unrelated inherited config reaches real git without becoming a remote collision.
// Ordinary decision counterpart: test/data-ref.test.mjs :: P33: step 2 refuses a configured push remote or a config read failure, and permits an absent remote
test('the push side permits unrelated config-count keys and pushes the stream only to origin', async (t) => {
  const { directory, origin, repository } = world(t);
  const target = bareCloneInto(origin, join(directory, 'other-remote.git'));
  const before = gitIn(target, 'for-each-ref');
  const environment = {
    ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_COUNT: '3', GIT_CONFIG_KEY_0: 'user.name', GIT_CONFIG_VALUE_0: 'inherited identity',
    GIT_CONFIG_KEY_1: 'remote.rigger-data-pusher.url', GIT_CONFIG_VALUE_1: target,
    GIT_CONFIG_KEY_2: 'remote.rigger-data-push-extra.url', GIT_CONFIG_VALUE_2: target,
  };
  const stream = Buffer.from('unrelated inherited config\n');
  const answer = await pushStream({ repository, stream, emitter: keeping(), environment });
  assert.equal(answer.outcome, 'pushed', answer.reason);
  assert.equal(gitIn(origin, 'rev-parse', 'refs/rigger/events').trim(), answer.commit);
  assert.equal(gitIn(origin, 'cat-file', 'blob', `${answer.commit}:events.jsonl`), stream.toString('utf8'));
  assert.equal(gitIn(target, 'for-each-ref'), before);
});

/**
 * The stop L1 makes for dispatch `d-git`'s preparation over `signal`, with its record of process
 * groups in a state directory of its own and a sink keeping every event in `kept`.
 */
function gitStop(t, signal) {
  const state = holding(t);
  const kept = keeping();
  const sink = { emitter: (context) => ({ emit: (event, fields) => kept.emit(event, { ...context, ...fields }) }) };
  return { state, kept, sink, prepared: preparationStop({ id: 'd-git', card: 1599, stopping: signal, directory: state, sink }) };
}

// Host reason: wiring; a real git the preparation starts is recorded, and ended by the dispatch's stop.
// Deterministic counterpart: test/dispatch-stop.test.mjs :: a command a dispatch's preparation started, running as the dispatch stops, has L1 end its group, census first with each kill recorded
test('a git call whose caller has stopped starts no git, and one running as its caller stops is recorded as the dispatch\'s group and ended at once, its kill recorded', { timeout: 60_000 }, async (t) => {
  const { repository } = world(t);
  const recording = gitRecording(holding(t));
  const first = gitStop(t, AbortSignal.abort());
  const stoppedFirst = await workspaces({ repository, emitter: first.sink.emitter({ layer: 'L0' }), git: recording, stopping: first.prepared }).registered().then(() => undefined, (error) => error);
  assert.ok(stoppedFirst, 'the stopped call answered as though git had run');
  assert.deepEqual(gitCalls(dirname(recording)), [], 'a stopped caller started git');
  assert.deepEqual(readGroups(first.state), [], 'a git never started has no group recorded');

  const hanging = gitHanging(holding(t));
  const stopping = new AbortController();
  const { state, kept, sink, prepared } = gitStop(t, stopping.signal);
  const asked = workspaces({ repository, emitter: sink.emitter({ layer: 'L0' }), git: hanging, timeout: 30_000, stopping: prepared }).isWorktree(repository).then(() => undefined, (error) => error);
  await until(() => existsSync(join(dirname(hanging), 'ready')), t);
  const git = Number(read(dirname(hanging), 'git.pid'));
  assert.deepEqual(readGroups(state).map(({ dispatch, card }) => ({ dispatch, card })), [{ dispatch: 'd-git', card: 1599 }], 'the running git\'s group is recorded under its dispatch');
  stopping.abort();
  const ended = await asked;
  assert.ok(ended, 'the stopped call answered as though git had run');
  assert.doesNotMatch(ended.message, /ran past its timeout/, 'git ran to its timeout');
  assert.equal(alive(git), false, 'git outlived its caller\'s stop');
  assert.ok(kept.events.some(({ event, dispatch }) => event.endsWith('.killed') && dispatch === 'd-git'), `no kill recorded for the stopped git: ${JSON.stringify(kept.events)}`);
  assert.deepEqual(readGroups(state), [], 'the record keeps the ended git\'s entry');
});

/** The pid of every process above `pid` up to, and with, the `git worktree add` that started it. */
function addAbove(pid) {
  const above = [];
  for (let each = pid; ;) {
    const [, parent, line] = /^\s*(\d+) (.*)/.exec(spawnSync('/bin/ps', ['-ww', '-o', 'ppid=,command=', '-p', String(each)], { encoding: 'utf8' }).stdout);
    if (each !== pid) above.push(each);
    if (/git worktree add /.test(line)) return above;
    each = Number(parent);
    assert.ok(each > 1, `no git worktree add is above ${pid}: ${above.join(', ')}`);
  }
}

for (const { what, make, tree, topic = 'rigger-{number}' } of [
  { what: 'a card\'s workspace', make: 'makeWorkspace', tree: (made) => made.path },
  { what: 'a card\'s workspace under a topic ps prints another way', make: 'makeWorkspace', topic: 'rigger-\u{1FAE9}-{number}', tree: (made) => made.path },
  { what: 'a judge\'s main', make: 'makeJudgeDirectory', tree: (made) => made.main },
]) {
  // Host reason: OS behaviour; a real git outlives the engine SIGKILL ends, and the real process table shows it.
  // Ordinary decision counterpart: test/maker-git.test.mjs :: a worktree lock git worktree add wrote is left where a listed process could be that add, and taken away where none is
  test(`an engine making ${what} is killed while its git worktree add checks out: attempts fail while that add lives, and once one succeeds, nothing the add still does takes an edit, the directory or its registration away`, { timeout: 120_000 }, async (t) => {
    const { directory, source, origin, repository } = world(t);
    // Files the checkout writes after README, so git still has work to do once it is let go on.
    mkdirSync(join(source, 'after'));
    for (let file = 0; file < 2_000; file += 1) writeFileSync(join(source, 'after', String(file)), `${file}\n`);
    gitIn(source, 'add', 'after');
    gitIn(source, 'commit', '-qm', 'many files');
    gitIn(source, 'push', '-q', origin, 'HEAD:refs/heads/main');
    const state = join(directory, 'state');
    const given = { root: join(directory, 'worktrees'), topic, card: 42, repository, ...(make === 'makeJudgeDirectory' ? { role: 'reviewer', head: headOf(source) } : {}) };
    const checkout = holdingCheckout(t, repository);
    t.after(() => checkout.release());
    const engine = spawn(process.execPath, ['--input-type=module', '-e', `
      import { ${make} } from ${JSON.stringify(new URL('../src/execution/workspace.mjs', import.meta.url).href)};
      import { openSink } from ${JSON.stringify(new URL('../src/observation/sink.mjs', import.meta.url).href)};
      await ${make}({ ...${JSON.stringify(given)}, sink: openSink({ directory: ${JSON.stringify(state)}, run: 'r-killed', now: Date.now }) });
    `], { stdio: ['ignore', 'ignore', 'pipe'] });
    let said = '';
    engine.stderr.on('data', (chunk) => { said += chunk; });
    t.after(() => ended(engine));
    await until(() => checkout.begun() || engine.exitCode !== null, t);
    assert.equal(engine.exitCode, null, `the engine ended before its git was held: ${said}`);
    const gits = addAbove(checkout.settled());
    await ended(engine);

    const sink = openSink({ directory: state, run: 'r-next', now: Date.now });
    const attempt = () => L1[make]({ ...given, sink, record: () => readEvents(state) });
    await assert.rejects(attempt(), /is a live one/);
    assert.ok(gits.every(alive), 'the add ended before the attempt did, so the refusal proves nothing');
    checkout.release();
    let made;
    while (made === undefined) {
      t.signal.throwIfAborted();
      made = await attempt().catch(() => undefined);
    }
    const path = tree(made);
    writeFileSync(join(path, 'README'), 'edited after the attempt\n');
    await until(() => !gits.some(alive), t);

    assert.equal(readFileSync(join(path, 'README'), 'utf8'), 'edited after the attempt\n');
    assert.equal(gitIn(path, 'status', '--porcelain'), ' M README\n');
    const listed = worktreeList(repository).split('\n\n').find((record) => record.startsWith(`worktree ${realpathSync(path)}\n`));
    assert.ok(listed !== undefined && !listed.includes('\nlocked'), worktreeList(repository));
  });
}
