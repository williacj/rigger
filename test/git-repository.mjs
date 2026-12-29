// ABOUTME: The one fixture a test that needs a git repository builds it through — a git runner
// that names the environment every child runs under, a repository built at a root, and a clone.

import { execFileSync } from 'node:child_process';
import { closeSync, cpSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/**
 * Runs git in the repository at `root` and returns what it printed, refusing anything it did not
 * answer.
 *
 * The environment is named rather than inherited, which is the whole reason this is one function
 * and not one per test file. A suite runs from `.githooks/pre-commit`, `AGENTS.md` requires a
 * worktree for every piece of work, and a linked worktree's hook exports `GIT_DIR` and an absolute
 * `GIT_INDEX_FILE` naming the repository being committed. A git spawned under that environment
 * writes there rather than here: card #151 measured five commits titled `fixture`, four tracked
 * files and an overwritten `user.name` landing in a repository nobody named, and card #152 wrote
 * the same spawn back in afterwards.
 *
 * It also withholds `GIT_REFLOG_ACTION`, which `git merge` exports to the suite its
 * `pre-merge-commit` hook runs. Git writes that variable's value in place of the reflog message a
 * fixture's `switch` or `commit` would write, and `@{-1}` reads only `checkout: moving from`
 * entries, so under it a fixture's previous checkout names nothing. Measured with git 2.54.0 on
 * macOS 27.0 on 2026-10-01; the run is in
 * `docs/journal/2026-10-01-1400-508-a-merge-relabels-the-fixture-reflog.md`. Only the fixture
 * withholds it: L0 only reads that reflog, and its answer did not move with it.
 *
 * It refuses by throwing rather than by asserting, so the fixture carries no runner of its own and
 * the caller reads git's own complaint. A throw fails the test that called it exactly as the
 * status comparison each call site made for itself used to.
 */
export function gitIn(root, ...args) {
  const { GIT_REFLOG_ACTION, ...env } = gitEnvironment();
  try {
    return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', env });
  } catch (refused) {
    throw new Error(`git ${args.join(' ')} in ${root} failed: ${refused.stderr ?? refused.message}`);
  }
}

/**
 * The configuration every repository this fixture makes or clones is given, so that no git call in
 * it starts git's automatic maintenance.
 *
 * Git starts it by default from a fetch, a commit and the receiving side of a push, among others,
 * and detaches it into a session of its own whose command line names no directory. So it writes
 * under `.git` on its own time, racing a test that compares what is under a repository, and it can
 * outlive the test: no teardown that finds a test's processes by their group or their command line
 * ends it. Card #528's runs, which found such processes stopped under pid 1 in this fixture's
 * clones, are in `docs/journal/2026-10-02-0915-528-the-fixture-clones-ran-git-maintenance.md`.
 */
const UNMAINTAINED = { 'maintenance.auto': 'false', 'gc.auto': '0' };

/** `UNMAINTAINED` for the clone process itself. Persist it separately so template keys are replaced. */
const [maintenance, collection] = Object.entries(UNMAINTAINED).map(([key, value]) => `${key}=${value}`);

const IDENTITY = { 'user.email': 'fixture@example.invalid', 'user.name': 'fixture' };

/**
 * Only a newly created private Git directory has no concurrent users. Give its stock config
 * the fixed fixture settings together under Git's lock name. Leave replacement of existing
 * values, template overrides and linked worktree paths to Git.
 */
function configure(root, settings, fresh, directory = join(root, '.git')) {
  if (fresh && configureFresh(directory, settings)) return;
  for (const [key, value] of Object.entries(settings)) gitIn(root, 'config', '--local', '--replace-all', key, value);
}

function configureFresh(directory, settings) {
  if (!lstatSync(directory).isDirectory()) return false;
  const config = join(directory, 'config');
  const file = lstatSync(config);
  if (!file.isFile() || file.nlink !== 1) return false;
  const original = readFileSync(config);
  const text = original.toString().toLowerCase();
  const sections = Object.keys(settings).map(key => key.split('.')[0]);
  if (['include', ...sections].some(section => text.includes('[' + section))) return false;

  // Only these fixed names and values are written literally. No caller data enters the text.
  const extra = Object.entries(settings).map(([key, value]) => {
    const [section, name] = key.split('.');
    return `[${section}]\n\t${name} = ${value}\n`;
  }).join('');
  const lock = config + '.lock';
  const descriptor = openSync(lock, 'wx', file.mode);
  try {
    try {
      writeFileSync(descriptor, Buffer.concat([original, Buffer.from('\n' + extra)]));
    } finally {
      closeSync(descriptor);
    }
    renameSync(lock, config);
  } catch (error) {
    unlinkSync(lock);
    throw error;
  }
  return true;
}

/**
 * A repository at `root` holding `files`, each key a relative posix-spelled path, with an identity
 * of its own so that a commit needs none from the host.
 *
 * The files are committed where there are any and not where there are none, because `commit`
 * refuses an empty tree and a repository with no commit is what three of the call sites wanted.
 * Taking the root as an argument is what lets a caller put one repository inside another, which is
 * the arrangement a search that walks past one has to be measured against.
 */
export function repositoryAt(root, files = {}) {
  mkdirSync(root, { recursive: true });
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  const fresh = !lstatSync(join(root, '.git'), { throwIfNoEntry: false });
  gitIn(root, 'init', '-q');
  configure(root, { ...IDENTITY, ...UNMAINTAINED }, fresh);
  if (Object.keys(files).length > 0) {
    gitIn(root, 'add', '-A');
    gitIn(root, 'commit', '-qm', 'fixture');
  }
  return root;
}

/**
 * The same repository in a temporary directory of its own, under a name the caller chooses so that
 * a directory left behind says which suite wanted it.
 */
export function repositoryIn(prefix, files = {}) {
  return repositoryAt(temporaryDirectory(prefix), files);
}

/**
 * A clone of the repository at `from`, made at `into`, with no hard links so that the two share no
 * object file.
 *
 * The second route a repository comes into being by, and the reason this fixture has two
 * functions rather than one: a clone is built by a git run outside any repository, so it takes no
 * root and `gitIn` cannot carry it.
 */
export function cloneInto(from, into) {
  try {
    execFileSync('git', ['-c', maintenance, '-c', collection, 'clone', '--quiet', '--no-hardlinks', from, into], {
      encoding: 'utf8', env: gitEnvironment(),
    });
  } catch (refused) {
    throw new Error(`cloning ${from} into ${into} failed: ${refused.stderr ?? refused.message}`);
  }
  configure(into, { ...IDENTITY, ...UNMAINTAINED }, true);
  return into;
}

/**
 * A partial clone of the repository at `from`, made at `into`, holding every commit and tree but
 * only the blobs its checkout needs, with `from` as its promisor remote. Git fetches any other blob
 * from `from` the moment a command reads it, unless told not to, which is what a test of a read
 * that must fetch nothing needs. The clone goes over `file://`, because a local path ignores
 * `--filter`, and its fetch runs `from`'s upload-pack allowing a filter, which it refuses by default,
 * without writing to `from`'s config. The checkout that follows fetches the blobs it needs through the
 * default upload-pack, which warns that it ignores the filter and sends just those blobs, so the
 * clone still lacks every other one (traced with `GIT_TRACE=1`, git 2.54.0, 2026-12-20).
 */
export function partialCloneInto(from, into) {
  try {
    execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--upload-pack=git -c uploadpack.allowFilter=true upload-pack', '-c', maintenance, '-c', collection, `file://${from}`, into], {
      encoding: 'utf8', env: gitEnvironment(),
    });
  } catch (refused) {
    throw new Error(`cloning ${from} partially into ${into} failed: ${refused.stderr ?? refused.message}`);
  }
  configure(into, IDENTITY, false);
  return into;
}

/**
 * A bare clone of the repository at `from`, made at `into`, as the remote a test pushes to and
 * fetches from is. Git runs in the directory `into` will be made in, which already exists.
 */
export function bareCloneInto(from, into) {
  gitIn(dirname(into), '-c', maintenance, '-c', collection, 'clone', '--quiet', '--bare', '--no-hardlinks', from, into);
  configure(into, UNMAINTAINED, true, into);
  return into;
}

/**
 * Gives the repository at `repository` a local `origin`: a bare clone of it made at `into`, as the
 * forge's main line a workspace starts from. Hands back `repository`.
 */
export function withOrigin(repository, into) {
  bareCloneInto(repository, into);
  gitIn(repository, 'remote', 'add', 'origin', into);
  return repository;
}

/**
 * The arrangement a test of workspaces made from the forge's main line starts from, under
 * `directory`: a repository at `source` holding one committed `README`, and `files`, on `main`, its local
 * `origin`, a bare clone of it at `origin.git` given as `withOrigin` gives one, and a clone of that
 * `origin` at `repository`. Answers the three paths.
 */
export function clonedFromOrigin(directory, files = {}) {
  return clones(directory, initialHistory(join(directory, 'source'), files));
}

function initialHistory(path, files) {
  const source = repositoryAt(path, { README: 'one\n', ...files });
  gitIn(source, 'branch', '-M', 'main');
  return source;
}

/** Copy only the initial main history. Neither remotes nor worktree registrations cross cases. */
export function workspaceHistory(root) {
  const seed = initialHistory(join(root, 'seed'), {});
  return directory => {
    const source = join(directory, 'source');
    cpSync(seed, source, { recursive: true, verbatimSymlinks: true, force: false, errorOnExist: true });
    return clones(directory, source);
  };
}

function clones(directory, source) {
  const origin = join(directory, 'origin.git');
  withOrigin(source, origin);
  const repository = cloneInto(origin, join(directory, 'repository'));
  return { source, origin, repository };
}

/**
 * A worktree of the repository at `repository`, made at `path` on a new branch `branch` by git
 * itself, for a test whose subject is what it finds there rather than how it was made. `flags`
 * go to `git worktree add` as they are, such as `--lock`.
 */
export function worktreeAt(repository, path, branch, ...flags) {
  gitIn(repository, 'worktree', 'add', '--quiet', ...flags, '-b', branch, path);
  return path;
}

/** A worktree of the repository at `repository` at `path` on `branch`, which already exists, as a person makes one. */
export function branchWorktreeAt(repository, path, branch) {
  gitIn(repository, 'worktree', 'add', '--quiet', path, branch);
}

/** Commits `sentinel`, a file holding `kept`, in the checkout at `path`, on whatever its `HEAD` is, and answers the commit. */
export function committedAt(path) {
  writeFileSync(join(path, 'sentinel'), 'kept\n');
  gitIn(path, 'add', 'sentinel');
  gitIn(path, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-q', '-m', 'kept');
  return gitIn(path, 'rev-parse', 'HEAD').trim();
}

/** Has git forget each worktree of the repository at `repository` whose directory is gone. */
export function pruneWorktreesAt(repository) {
  gitIn(repository, 'worktree', 'prune');
}

/** Removes a fixture worktree, permitting dirty bytes to be discarded only with explicit force. */
export function removeWorktreeAt(repository, path, force = false) {
  gitIn(repository, 'worktree', 'remove', ...(force ? ['--force'] : []), path);
}

/**
 * A worktree of the repository at `repository`, made at `path` by git itself with its `HEAD`
 * detached at `commit`, making no branch, as a judge's directory holds them. `flags` go to `git
 * worktree add` as they are, such as `--lock`.
 */
export function detachedWorktreeAt(repository, path, commit, ...flags) {
  gitIn(repository, 'worktree', 'add', '--quiet', ...flags, '--detach', path, commit);
  return path;
}

/** Locks a fixture worktree with `reason`, as a person or interrupted add could, or with none where none is given. */
export function lockWorktreeAt(repository, path, reason) {
  gitIn(repository, 'worktree', 'lock', ...(reason === undefined ? [] : ['--reason', reason]), path);
}

/** Has git record that the worktree it registers as another path now lies at `path`, as a person who moved it by hand does. */
export function repairWorktreeAt(repository, path) {
  gitIn(repository, 'worktree', 'repair', path);
}

/** Unlocks a fixture worktree through the shared git runner. */
export function unlockWorktreeAt(repository, path) {
  gitIn(repository, 'worktree', 'unlock', path);
}

/**
 * Makes `branch` the previous checkout in the repository at `repository`, holding a commit its
 * current branch does not, and checks the current branch out again, so `@{-1}` names `branch`.
 * Hands back the commit `branch` holds.
 */
export function previousCheckout(repository, branch) {
  const current = gitIn(repository, 'symbolic-ref', '--short', 'HEAD').trim();
  gitIn(repository, 'switch', '-q', '-c', branch);
  gitIn(repository, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-q', '--allow-empty', '-m', `${branch}'s own commit`);
  const held = gitIn(repository, 'rev-parse', 'HEAD').trim();
  gitIn(repository, 'switch', '-q', current);
  return held;
}

/** Raw fixture worktree porcelain, with native NUL separators only when requested. */
export const worktreeList = (repository, nul = false) => gitIn(repository, 'worktree', 'list', '--porcelain', ...(nul ? ['-z'] : []));

/**
 * Parents of the commit being made: HEAD, and every commit of a real merge in progress.
 * Git resolves MERGE_HEAD per worktree; cherry-pick, rebase and squash records add no parent.
 */
export function commitParents(root) {
  const path = resolve(root, gitIn(root, 'rev-parse', '--git-path', 'MERGE_HEAD').trim());
  let merged;
  try { merged = readFileSync(path, 'utf8').trim().split('\n'); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    merged = [];
  }
  return ['HEAD', ...merged];
}
