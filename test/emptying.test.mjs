// ABOUTME: Tests L1's emptying of one directory Rigger has finished with, over real git: what is left
// of a workspace and of a judge's directory, what keeps each whole, and what a failure leaves.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, linkSync, mkdirSync, promises, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { addGroup, recordPath } from '../src/execution/groups.mjs';
import { stepDispatch } from '../src/execution/step.mjs';
import { EMPTYING_BOUND, emptyDirectory, makeJudgeDirectory, makeWorkspace, removeCardDirectories } from '../src/execution/workspace.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { workspaces } from '../src/substrate/worktrees.mjs';
import { drained, held, names, put } from './directory-contents.mjs';
import { fakeHost } from './fake-host.mjs';
import { clonedFromOrigin, detachedWorktreeAt, gitIn, lockWorktreeAt, removeWorktreeAt, repairWorktreeAt, repositoryAt, worktreeList } from './git-repository.mjs';
import { loopAgent } from './loop-agent.mjs';
import { manualClock, START } from './loop-clock.mjs';
import { listingCommandLines } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const TOPIC = 'rigger-{number}';

/**
 * Card 12's workspace and judge `reviewer`'s directory, each made by L1 over a real repository whose
 * `origin` is local, the maker's commit pushed as `head`. `empty(over)` asks L1 for the workspace,
 * and `emptyJudge(over)` for the judge's directory. Git is real, under a clock only a test moves.
 * `refuses(event)` answers whether the sink refuses an event of L1's or L0's.
 * `git` holds the arguments of each git L0 starts, and `git.on`, where a test sets it, is handed each
 * with its child, and may answer another child in its place. With `submodule`, the maker's commit
 * holds one at `sub`, checked out in the workspace and in the judge's `head`.
 */
async function world(t, { files = {}, refuses = () => false, submodule = false } = {}) {
  const directory = realpathSync.native(temporaryDirectory('rigger-finished-', { context: t }));
  const { origin, repository } = clonedFromOrigin(directory, { '.gitignore': 'build/\n', 'src/verb.mjs': 'verb\n', ...files });
  const root = join(directory, 'worktrees');
  const state = join(directory, '.rigger');
  const recording = openSink({ directory: state, run: 'r-finished', now: () => 0 });
  const sink = { ...recording, emitter: (context) => {
    const emitter = recording.emitter(context);
    return { ...emitter, emit: (event, fields) => {
      if (refuses(event, fields)) throw new Error(`ENOSPC: no space left for ${event}`);
      return emitter.emit(event, fields);
    } };
  } };
  const events = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  const clock = manualClock();
  const { host, table } = loopAgent(clock);
  Object.assign(host, { clock, execFile: listingCommandLines([]).execFile, pid: () => process.pid, uid: () => process.getuid() });
  const git = [];
  const { spawn } = host;
  host.spawn = (command, args, options) => {
    git.push(args);
    const child = spawn(command, args, options);
    return git.on?.(args, child) ?? child;
  };
  const makeCard = (from) => makeWorkspace({ host, root, topic: TOPIC, card: 12, head: from, repository, sink });
  const { path: workspace } = await makeCard();
  put(workspace, { 'src/work.mjs': 'work\n' });
  // `git submodule` is a shell script that runs this builtin, and this tier starts git alone.
  if (submodule) gitIn(workspace, '-c', 'protocol.file.allow=always', 'submodule--helper', 'add', '--quiet', '--', repositoryAt(join(directory, 'library'), { 'lib.mjs': 'lib\n' }), 'sub');
  gitIn(workspace, 'add', '-A');
  gitIn(workspace, 'commit', '-qm', 'the maker\'s work');
  gitIn(workspace, 'push', '-q', 'origin', 'rigger-12');
  const head = gitIn(workspace, 'rev-parse', 'HEAD').trim();
  const makeJudge = async (role = 'reviewer') => {
    const made = await makeJudgeDirectory({ host, root, topic: TOPIC, card: 12, role, head, repository, sink, record: events });
    if (submodule) gitIn(made.head, '-c', 'protocol.file.allow=always', 'submodule--helper', 'update', '--quiet', '--init');
    return made;
  };
  const asked = { host, state, root, topic: TOPIC, card: 12, repository, sink, record: events, escalated: false };
  const empty = (over = {}) => emptyDirectory({ ...asked, head, provider: 'claude', ...over });
  const emptyJudge = (over = {}) => emptyDirectory({ ...asked, role: 'reviewer', ...over });
  /** The events of L1's emptyings, without the envelope. */
  const said = () => events().filter(({ event }) => ['workspace.emptied', 'workspace.left'].includes(event)).map(({ ts, run, layer, ...rest }) => rest);
  /** Settles once L0's one git queue holds nothing asked before now. */
  const queueEmpty = () => workspaces({ host, repository, emitter: { emit() {} } }).topLevel();
  return { table, git, queueEmpty, directory, origin, repository, root, state, sink, host, clock, events, workspace, head, makeCard, makeJudge, empty, emptyJudge, said, judge: join(root, 'judges', 'rigger-12', 'reviewer') };
}

// proves R-WORK-80
test('emptying a card\'s workspace and a judge\'s directory leaves each worktree registered with nothing in it but .git, asks git for no removal, and records each path', async (t) => {
  const here = await world(t);
  put(here.workspace, { 'build/deep/out.o': 'built\n' });
  const { main, head } = await here.makeJudge();
  put(head, { 'build/out.o': 'built\n', 'src/verb.mjs': 'changed\n', 'new.txt': 'new\n' });
  const registered = worktreeList(here.repository);
  const before = here.events().length;
  assert.deepEqual(await here.empty(), { left: [], unrecorded: [] });
  assert.deepEqual(await here.emptyJudge(), { left: [], unrecorded: [] });
  for (const tree of [here.workspace, main, head]) assert.deepEqual(names(tree), ['.git'], tree);
  assert.equal(worktreeList(here.repository), registered);
  const since = here.events().slice(before);
  assert.deepEqual(since.filter(({ event, operation }) => event === 'call.end' && operation === 'worktree').map(({ outcome }) => outcome).includes('failed'), false);
  assert.deepEqual(here.said(), [{ card: 12, event: 'workspace.emptied', path: here.workspace }, { card: 12, event: 'workspace.emptied', role: 'reviewer', path: here.judge }]);
});

/** Commits what is at `path` as the card's next work there. */
const commitAll = (path, message = 'more work') => { gitIn(path, 'add', '-A'); gitIn(path, '-c', 'user.name=maker', '-c', 'user.email=maker@example.invalid', 'commit', '-qm', message); };

/** Leaves a rebase of the checkout at `path` under way, its files as they were. */
const rebasing = (path) => {
  assert.throws(() => gitIn(path, 'rebase', '--quiet', '--force-rebase', '--exec', 'false', 'HEAD~1'));
  assert.match(gitIn(path, 'status'), /rebas/);
};

/** Leaves a merge under way in the checkout at `path`, a file from the branch merged staged. */
const merging = (path) => {
  const tip = gitIn(path, 'rev-parse', 'HEAD').trim();
  const other = gitIn(path, 'commit-tree', '-p', `${tip}~1`, '-m', 'other', gitIn(path, 'rev-parse', `${tip}~1^{tree}`).trim()).trim();
  gitIn(path, 'merge', '--quiet', '--no-commit', '--no-ff', '-s', 'ours', other);
  put(path, { 'src/work.mjs': 'merged\n' });
  gitIn(path, 'add', '-A');
};

/** An unsettled entry of L1's record of process groups, of another run's process no table lists. */
const ENTRY = { group: 999_004, started: 1, dispatch: 'd-another', card: 12 };

const KEPT_FILES = (...files) => new RegExp(`uncommitted or untracked files ${files.map((file) => file.replaceAll('.', '\\.')).join(', ')}$`);

/** Why a workspace is kept that holds, at `path`, a submodule or a `.git` that may be another repository's or is no file. */
const OTHER = (path) => new RegExp(`it holds a submodule, or a \`\\.git\` L1 cannot vouch for, at ${path.replaceAll('.', '\\.')}$`);

/** Commits what is at `path`, and pushes it where that is the card's workspace. */
const pushedMore = (here, path) => { commitAll(path); if (path === here.workspace) gitIn(path, 'push', '-q', 'origin', 'rigger-12'); };

/** The tip at `path`, given as the head the pull request has. */
const tipOf = (path) => ({ head: gitIn(path, 'rev-parse', 'HEAD').trim() });

/**
 * Rows of `R-WORK-80`'s second table, by the row, or the way a row comes about. `at` is handed the
 * world and the checkout it changes: the workspace, or the judge's `head`. `workspace` and `judge`
 * say why each directory is kept, `true` where it is emptied, and nothing where the row has no such
 * column. `submodule` gives the checkout one.
 */
const FOUND = {
  'nothing but what the maker committed': { at: () => {}, workspace: true, judge: true },
  'the escalation label at the latest read': { at: () => {}, over: { escalated: true }, workspace: /card #12 carries the escalation label/, judge: /card #12 carries the escalation label/ },
  'an unsettled entry of the record of process groups names the directory': { at: (here, path) => addGroup(here.state, { ...ENTRY, workspace: path }), workspace: /an entry for it that is not settled/, judge: /an entry for it that is not settled/ },
  'the record of process groups cannot be read': { at: (here) => { mkdirSync(here.state, { recursive: true }); writeFileSync(recordPath(here.state), 'not json'); }, workspace: /groups/, judge: /groups/ },
  'a tracked file changed and not staged': { at: (here, path) => put(path, { 'src/verb.mjs': 'changed\n' }), workspace: KEPT_FILES('src/verb.mjs'), judge: true },
  'a tracked file changed and staged': { at: (here, path) => { put(path, { 'src/verb.mjs': 'changed\n' }); gitIn(path, 'add', '-A'); }, workspace: KEPT_FILES('src/verb.mjs'), judge: true },
  'a tracked file deleted': { at: (here, path) => rmSync(join(path, 'src/verb.mjs')), workspace: KEPT_FILES('src/verb.mjs'), judge: true },
  'a tracked file whose mode alone changed': { at: (here, path) => { gitIn(here.repository, 'config', 'core.fileMode', 'false'); chmodSync(join(path, 'src/verb.mjs'), 0o755); }, workspace: KEPT_FILES('src/verb.mjs'), judge: true },
  'an untracked file no rule matches': { at: (here, path) => put(path, { 'notes/new file.txt': 'new\n' }), workspace: KEPT_FILES('notes/new file.txt'), judge: true },
  'five untracked files': { at: (here, path) => put(path, Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((name) => [`${name}.txt`, name]))), workspace: /uncommitted or untracked files a\.txt, b\.txt, c\.txt and 2 more$/, judge: true },
  'only files in the CLI\'s directory for temporary files': { at: (here, path) => put(path, { '.claude-tmp/tasks/one.output': 'one\n' }), workspace: true, judge: true },
  'only files a committed .gitignore matches': { at: (here, path) => put(path, { 'build/deep/out.o': 'built\n' }), workspace: true, judge: true },
  'only files a .gitignore nobody committed matches, itself among them': { at: (here, path) => put(path, { 'venv/.gitignore': '*\n', 'venv/bin/tool': 'tool\n' }), workspace: true, judge: true },
  'an untracked file a person\'s own ignore rules match': { at: (here, path) => { put(here.directory, { mine: 'local.txt\n' }); gitIn(here.repository, 'config', 'core.excludesFile', join(here.directory, 'mine')); put(path, { 'local.txt': 'mine\n' }); }, workspace: KEPT_FILES('local.txt'), judge: true },
  'an untracked file info/exclude matches': { at: (here, path) => { put(here.repository, { '.git/info/exclude': 'local.txt\n' }); put(path, { 'local.txt': 'mine\n' }); }, workspace: KEPT_FILES('local.txt'), judge: true },
  'an untracked file, where the repository\'s settings hide them from git\'s status': { at: (here, path) => { gitIn(here.repository, 'config', 'status.showUntrackedFiles', 'no'); put(path, { 'new.txt': 'new\n' }); }, workspace: KEPT_FILES('new.txt'), judge: true },
  'only an edit git was told to skip': { at: (here, path) => { gitIn(path, 'update-index', '--skip-worktree', 'src/verb.mjs'); put(path, { 'src/verb.mjs': 'hidden\n' }); }, workspace: true, judge: true },
  'only an edit git was told to assume unchanged': { at: (here, path) => { gitIn(path, 'update-index', '--assume-unchanged', 'src/verb.mjs'); put(path, { 'src/verb.mjs': 'hidden\n' }); }, workspace: true, judge: true },
  'the latest read of the escalation label failed': { at: () => {}, over: { escalated: false, unread: true }, workspace: /the latest read of card #12's labels failed/, judge: /the latest read of card #12's labels failed/ },
  'X1: a submodule never checked out, a new file in its folder': { submodule: true, at: (here, path) => { rmSync(join(path, 'sub'), { recursive: true }); put(path, { 'sub/new.txt': 'new\n' }); }, workspace: OTHER('sub'), judge: true },
  'X2: a submodule whose .git file is gone, a tracked file changed': { submodule: true, at: (here, path) => { rmSync(join(path, 'sub/.git')); put(path, { 'sub/lib.mjs': 'changed\n' }); }, workspace: OTHER('sub'), judge: true },
  'X3: a submodule\'s own submodule, a tracked file changed, where git is told to ignore it': {
    at: (here, path) => {
      const adding = (at, from, name) => gitIn(at, '-c', 'protocol.file.allow=always', 'submodule--helper', 'add', '--quiet', '--', from, name);
      const outer = repositoryAt(join(here.directory, 'outer'), { 'out.mjs': 'out\n' });
      adding(outer, repositoryAt(join(here.directory, 'inner'), { 'in.mjs': 'in\n' }), 'inner');
      gitIn(outer, 'config', '-f', '.gitmodules', 'submodule.inner.ignore', 'all');
      commitAll(outer);
      adding(path, outer, 'outer');
      pushedMore(here, path);
      gitIn(join(path, 'outer'), '-c', 'protocol.file.allow=always', 'submodule--helper', 'update', '--quiet', '--init');
      put(path, { 'outer/inner/in.mjs': 'changed\n' });
    }, over: tipOf, workspace: OTHER('outer'), judge: true,
  },
  'X4: a submodule whose .git is a directory, holding a stash and an unpushed branch': {
    at: (here, path) => {
      const nested = repositoryAt(join(path, 'nested'), { 'lib.mjs': 'lib\n' });
      pushedMore(here, path);
      const branch = gitIn(nested, 'symbolic-ref', '--short', 'HEAD').trim();
      put(nested, { 'lib.mjs': 'stashed\n' });
      gitIn(nested, '-c', 'user.name=maker', '-c', 'user.email=maker@example.invalid', 'stash', '--quiet');
      gitIn(nested, 'checkout', '-q', '-b', 'side');
      put(nested, { 'lib.mjs': 'side\n' });
      commitAll(nested);
      gitIn(nested, 'checkout', '-q', branch);
    }, over: tipOf, workspace: OTHER('nested'), judge: true,
  },
  'X5: a submodule with nothing changed': { submodule: true, at: () => {}, workspace: OTHER('sub'), judge: true },
  'X5: a submodule git cannot read': { submodule: true, at: (here, path) => writeFileSync(gitIn(join(path, 'sub'), 'rev-parse', '--path-format=absolute', '--git-path', 'index').trim(), 'truncated'), workspace: OTHER('sub'), judge: true },
  'X6: a repository made in a tracked directory': { at: (here, path) => { repositoryAt(join(path, 'src'), { 'verb.mjs': 'second\n' }); put(path, { 'src/verb.mjs': 'verb\n' }); }, workspace: OTHER('src/.git'), judge: true },
  'X7: a repository in an ignored directory': { at: (here, path) => repositoryAt(join(path, 'build/nested'), { a: 'a\n' }), workspace: OTHER('build/nested/.git'), judge: true },
  'X8: files under a directory named .git that is no repository': { at: (here, path) => put(path, { 'odd/.git/notes.txt': 'new\n' }), workspace: OTHER('odd/.git'), judge: true },
  'X8: files under a directory named .GIT': { at: (here, path) => put(path, { 'odd/.GIT/notes.txt': 'new\n' }), workspace: OTHER('odd/.GIT'), judge: true },
  'an ignored directory Rigger cannot read': { at: (here, path) => { put(path, { 'build/closed/a': 'a\n' }); chmodSync(join(path, 'build/closed'), 0o000); here.t.after(() => { if (existsSync(join(path, 'build/closed'))) chmodSync(join(path, 'build/closed'), 0o755); }); }, workspace: /EACCES: permission denied, scandir '.*build\/closed'$/, judge: true },
  'a process Rigger did not start working in the directory': { at: (here, path) => here.table.push({ pid: 999_100, group: 999_100, ppid: 1, state: 'S', name: 'zsh', command: 'zsh', started: 'Thu Oct 29 12:00:00 2026', cwd: path }), workspace: true, judge: true },
  'a tip ahead of the pull request\'s head': { at: (here, path) => { put(path, { 'src/work.mjs': 'more\n' }); commitAll(path); }, workspace: /its tip is [0-9a-f]{40}, not the pull request's head [0-9a-f]{40}$/ },
  'a tip behind the pull request\'s head': { at: (here, path) => gitIn(path, 'reset', '-q', '--hard', 'HEAD~1'), workspace: /its tip is [0-9a-f]{40}, not the pull request's head [0-9a-f]{40}$/ },
  'a pull request whose head moved after that read': { at: (here) => { gitIn(here.repository, 'fetch', '-q', 'origin'); gitIn(here.repository, 'push', '-q', '--force', 'origin', 'origin/main:refs/heads/rigger-12'); }, workspace: true, judge: true },
  'a rebase under way': { at: (here, path) => rebasing(path), workspace: /holding a detached HEAD/, judge: true },
  'another line of work': { at: (here, path) => gitIn(path, 'checkout', '-q', '-b', 'another'), workspace: /holding the branch another/, judge: /on the branch another, not at a detached commit/ },
  'a merge under way that changed a file': { at: (here, path) => merging(path), workspace: KEPT_FILES('src/work.mjs'), judge: true },
  'a stash': { at: (here, path) => { put(path, { 'src/verb.mjs': 'stashed\n' }); gitIn(path, 'stash', '--quiet'); }, after: (here) => assert.match(gitIn(here.repository, 'stash', 'list'), /stash@\{0\}/), workspace: true, judge: true },
  'git gives no answer to a check': { at: (here, path) => put(path, { '.git': 'no git directory is named here\n' }), workspace: /git/, judge: /git/ },
  'an untracked directory neither git nor Rigger can read': { at: (here, path) => { put(path, { 'closed/a': 'a\n' }); chmodSync(join(path, 'closed'), 0o000); here.t.after(() => { if (existsSync(join(path, 'closed'))) chmodSync(join(path, 'closed'), 0o755); }); }, workspace: /EACCES: permission denied, scandir '.*closed'$/, judge: true },
  'a .git that is a directory': { at: (here, path) => { renameSync(join(path, '.git'), join(here.directory, 'pointer')); mkdirSync(join(path, '.git')); }, workspace: /rev-parse .* exited 128/, judge: /rev-parse .* exited 128/ },
  'a .git whose text was edited to lead through a link in the worktree': { at: (here, path) => { mkdirSync(join(path, 'build')); symlinkSync(gitIn(path, 'rev-parse', '--absolute-git-dir').trim(), join(path, 'build/admin')); put(path, { '.git': 'gitdir: build/admin\n' }); }, judge: /not what L1 made there/ },
  'a .git that is a link into the worktree': { at: (here, path) => { put(path, { 'build/a': 'a\n' }); renameSync(join(path, '.git'), join(path, 'build/pointer')); symlinkSync('build/pointer', join(path, '.git')); assert.equal(gitIn(path, 'status', '--porcelain'), '', 'git still reads the worktree'); }, workspace: OTHER('.git'), judge: /not what L1 made there/ },
  'an ignored hard link to the worktree\'s own .git': { at: (here, path) => { put(path, { 'build/a': 'a\n' }); linkSync(join(path, '.git'), join(path, 'build/pointer')); }, workspace: true, judge: /not what L1 made there/ },
  'a hard link to the worktree\'s own .git beside it': { at: (here, path) => { put(path, { 'venv/.gitignore': '*\n', '.gitignore': 'build/\n*.log\n' }); if (path === here.workspace) pushedMore(here, path); linkSync(join(path, '.git'), join(path, 'pointer.log')); }, over: tipOf, workspace: true, judge: /not what L1 made there/ },
  'a submodule removed from the index and not committed': { submodule: true, at: (here, path) => { gitIn(here.repository, 'config', 'diff.ignoreSubmodules', 'all'); gitIn(path, 'rm', '-q', '--cached', 'sub'); rmSync(join(path, 'sub'), { recursive: true }); }, workspace: KEPT_FILES('sub'), judge: true },
  'a leftover beside a judge\'s trees': { at: (here) => put(here.judge, { 'notes.txt': 'kept\n' }), judge: /notes\.txt/ },
  'a tree the judge made again': { at: (here, path) => { const { head } = here; removeWorktreeAt(here.repository, path, true); detachedWorktreeAt(here.repository, path, head); }, judge: /not what L1 made there/ },
  'another worktree of the repository inside the workspace': { at: (here, path) => detachedWorktreeAt(here.repository, join(path, 'build', 'inner'), here.head), workspace: /R-WORK-17|holds another worktree of the repository/ },
  'a directory that is no worktree': { at: (here, path) => { removeWorktreeAt(here.repository, path, true); put(path, { a: 'a\n' }); }, workspace: /is not a workspace of the repository/, judge: /is not a worktree of the repository/ },
  'a worktree a person locked with a reason': { at: (here, path) => lockWorktreeAt(here.repository, path, 'mine'), workspace: /locked with the reason "mine"/, judge: /locked with the reason "mine"/ },
  'a worktree locked with no reason': { at: (here, path) => lockWorktreeAt(here.repository, path), workspace: /locked with the reason ""/, judge: /locked with the reason ""/ },
  'a worktree locked as git\'s own add locks one': { at: (here, path) => lockWorktreeAt(here.repository, path, 'initializing'), workspace: /locked with the reason "initializing"/, judge: /locked with the reason "initializing"/ },
  'a worktree that is a symbolic link': { at: (here, path) => { renameSync(path, `${path}-moved`); symlinkSync(`${path}-moved`, path); repairWorktreeAt(here.repository, `${path}-moved`); }, workspace: /is a symbolic link/, judge: /head/ },
};

/** Checks each row of `FOUND` that has the column `column`, over the checkout `tree` answers of the row's world. */
const asFound = (column, tree) => async (t) => {
  for (const [row, { at, over = {}, after = () => {}, submodule = false, ...columns }] of Object.entries(FOUND)) {
    if (columns[column] === undefined) continue;
    await t.test(row, async (t) => {
      const here = Object.assign(await world(t, { submodule }), { t });
      if (column === 'judge') await here.makeJudge();
      const path = tree(here);
      await at(here, path);
      const directory = here[column];
      const [before, registered] = [held(directory), worktreeList(here.repository)];
      const answer = await here[column === 'workspace' ? 'empty' : 'emptyJudge'](typeof over === 'function' ? over(path) : over);
      const role = column === 'judge' ? { role: 'reviewer' } : {};
      if (columns[column] === true) {
        assert.deepEqual(answer, { left: [], unrecorded: [] });
        assert.deepEqual(Object.keys(held(directory)).sort(), column === 'judge' ? ['', 'head', 'head/.git', 'main', 'main/.git'] : ['', '.git']);
        assert.deepEqual(here.said(), [{ card: 12, event: 'workspace.emptied', path: directory, ...role }]);
      } else {
        assert.deepEqual(held(directory), before, 'nothing in a directory kept is changed');
        assert.equal(answer.left.length, 1);
        const [{ reason, ...left }] = answer.left;
        assert.deepEqual(left, { card: 12, path: directory, ...role });
        assert.match(reason, columns[column]);
        assert.deepEqual(here.said(), [{ card: 12, event: 'workspace.left', path: directory, reason, ...role }]);
      }
      assert.equal(worktreeList(here.repository), registered, 'git lists each worktree as it did');
      after(here);
    });
  }
};

// proves R-WORK-80
test('a finished workspace is emptied or kept whole as the second table of R-WORK-80 says for what Rigger finds there', asFound('workspace', (here) => here.workspace));

// proves R-WORK-80
test('a finished judge\'s directory is emptied or kept whole as the second table of R-WORK-80 says for what Rigger finds there', asFound('judge', (here) => join(here.judge, 'head')));

// The break: a git command that goes into a submodule or a nested repository before L1 has found it.
// proves R-WORK-80
test('no git command of an emptying runs in another repository, nor starts one that does', async (t) => {
  for (const [what, { submodule = false, at = () => {} }] of Object.entries({
    'a submodule with a tracked file changed': { submodule: true, at: (path) => put(path, { 'sub/lib.mjs': 'changed\n' }) },
    'a repository in an untracked directory': { at: (path) => repositoryAt(join(path, 'nested'), { a: 'a\n' }) },
    'no other repository': {},
  })) for (const which of ['workspace', 'judge']) await t.test(`${which}: ${what}`, async (t) => {
    const here = await world(t, { submodule });
    await here.makeJudge();
    at(which === 'workspace' ? here.workspace : join(here.judge, 'head'));
    const trace = join(here.directory, 'trace');
    const asked = [];
    // The fake host gives git an environment of its own, so this starts the real one, traced.
    here.host.spawn = (command, args, options) => {
      asked.push(args);
      return realHost.spawn(command, args, { ...options, env: { ...options.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TRACE: trace } });
    };
    await (which === 'workspace' ? here.empty() : here.emptyJudge());
    // Git traces each git command that starts, one another git command started among them.
    const started = readFileSync(trace, 'utf8').split('\n').filter((line) => line.includes('trace: built-in: git '));
    assert.ok(asked.length > 0);
    assert.equal(started.length, asked.length, started.join('\n'));
    assert.deepEqual(asked.filter((args) => args.some((arg) => /\/(sub|nested)(\/|$)/.test(arg))), [], 'and none is told to run there');
    if (what !== 'no other repository' && which === 'workspace') assert.deepEqual(asked.filter((args) => args.includes('status') || args.includes('--others')), [], 'no read that looks past the index was made');
  });
});

// proves R-WORK-80
test('a finished directory with nothing at its path is neither emptied nor kept, and nothing is recorded of it', async (t) => {
  const here = await world(t);
  removeWorktreeAt(here.repository, here.workspace, true);
  const before = here.events();
  assert.deepEqual(await here.empty(), { left: [], unrecorded: [] });
  assert.deepEqual(await here.emptyJudge(), { left: [], unrecorded: [] });
  assert.deepEqual(here.events(), before);
});

// proves R-WORK-80
test('a symbolic link above a finished directory keeps nothing: the directory is emptied through it', async (t) => {
  const here = await world(t);
  await here.makeJudge();
  const link = join(here.directory, 'linked');
  symlinkSync(here.root, link);
  assert.deepEqual(await here.empty({ root: link }), { left: [], unrecorded: [] });
  assert.deepEqual(await here.emptyJudge({ root: link }), { left: [], unrecorded: [] });
  for (const tree of [here.workspace, join(here.judge, 'main'), join(here.judge, 'head')]) assert.deepEqual(names(tree), ['.git']);
});

// proves R-WORK-80
test('a finished directory is kept for an unsettled entry whose workspace is it, lies in it or links to it, and emptied for one that names another path', async (t) => {
  const entries = {
    'the directory itself': [(here, path) => ({ workspace: path }), true],
    'a directory below it': [(here, path) => ({ workspace: join(path, column(path) === 'judge' ? 'head' : 'src') }), true],
    'a symbolic link to it': [(here, path) => { const link = join(here.directory, `link-${basename(path)}`); symlinkSync(path, link); return { workspace: link }; }, true],
    'a directory below it whose census gave no answer, once settled': [(here, path) => ({ settled: true, unread: [{ kind: 'directory', directory: path, reason: 'the census gave no answer' }] }), true],
    'the directory, with a settled entry whose process still stands': [(here, path) => { here.table.push({ pid: 4243, group: 4243, ppid: 1, state: 'S', name: 'sh', command: 'sh', started: 'Thu Oct 29 12:00:00 2026' }); return { workspace: path, settled: true, unended: [{ pid: 4243 }] }; }, true],
    'the directory, of a settled entry whose process has gone': [(here, path) => { here.table.push({ pid: 4244, group: 4244, ppid: 1, state: 'S', name: 'sh', command: 'sh', started: 'Thu Oct 29 12:00:00 2026' }); return { workspace: path, settled: true, unended: [{ pid: 4243, started: 1 }] }; }, false],
    ...Object.fromEntries([[undefined, ''], [true, ', its group\'s id gone from the dispatch']].flatMap(([vacated, also]) => [
      ...[{ kind: 'group', group: ENTRY.group }, { kind: 'dispatch' }].map((unread) => [`the directory, of a settled entry with a failed read of the ${unread.kind}${also}`, [(here, path) => ({ workspace: path, settled: true, vacated, unread: [{ ...unread, reason: 'the read failed' }] }), true]]),
      [`the directory, of a settled entry whose process is known by its number alone${also}`, [(here, path) => { here.table.push({ pid: 4243, group: 4243, ppid: 1, state: 'S', name: 'sh', command: 'sh', started: 'Thu Oct 29 12:00:00 2026' }); return { workspace: path, settled: true, vacated, unended: [{ pid: 4243, name: 'sh' }] }; }, true]],
      [`the directory, of an unsettled entry with no sign${also}`, [(here, path) => ({ workspace: path, vacated }), true]],
    ])),
    'another card\'s workspace': [(here) => ({ card: 7, workspace: join(here.root, 'rigger-7') }), false],
    'no scratch path and no workspace': [() => ({}), false],
    'a path that only begins with the same characters': [(here, path) => ({ workspace: `${path}0` }), false],
  };
  const column = (path) => (basename(path) === 'reviewer' ? 'judge' : 'workspace');
  for (const [name, [entry, kept]] of Object.entries(entries)) for (const which of ['workspace', 'judge']) await t.test(`${which}: ${name}`, async (t) => {
    const here = await world(t);
    await here.makeJudge();
    const path = here[which];
    addGroup(here.state, { ...ENTRY, ...entry(here, path) });
    const before = held(path);
    const { left } = await (which === 'workspace' ? here.empty() : here.emptyJudge());
    assert.equal(left.length, kept ? 1 : 0, JSON.stringify(left));
    if (kept) assert.deepEqual(held(path), before);
    else assert.deepEqual(names(which === 'workspace' ? path : join(path, 'head')), ['.git']);
  });
});

// The break: an emptying that takes unpushed commits out of reach of what keeps them, or a replacement that keeps pushed ones.
// proves R-WORK-80, R-WORK-82
test('commits never pushed are kept when the next attempt replaces a workspace, whether its emptying left it whole or emptied it, and pushed ones are not', async (t) => {
  const later = (here) => { gitIn(here.workspace, 'commit', '-q', '--allow-empty', '-m', 'never pushed'); return gitIn(here.workspace, 'rev-parse', 'HEAD').trim(); };
  for (const [name, { before = () => {}, emptied, after = () => {} }] of Object.entries({
    'emptied, every commit pushed': { emptied: true },
    'left whole, for a commit made before the emptying': { before: later, emptied: false },
    'emptied, then committed in': { emptied: true, after: later },
  })) await t.test(name, async (t) => {
    const here = await world(t);
    let unpushed = before(here);
    assert.equal((await here.empty()).left.length, emptied ? 0 : 1);
    assert.equal(names(here.workspace).length === 1, emptied);
    unpushed ??= after(here);
    await here.makeCard();
    const kept = gitIn(here.repository, 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/rigger/kept').split('\n').filter((each) => each !== '');
    assert.deepEqual(kept, unpushed === undefined ? [] : [`refs/rigger/kept/rigger-12/${unpushed} ${unpushed}`]);
    assert.deepEqual(names(here.workspace), ['.git', '.gitignore', 'README', 'src'], 'and the next workspace is a whole checkout');
    assert.equal(gitIn(here.workspace, 'status', '--porcelain'), '');
  });
});

// proves R-WORK-80
test('a Codex maker\'s workspace holding only files under .claude-tmp is kept, where a Claude maker\'s is emptied, and no file under src/execution names that directory', async (t) => {
  const here = await world(t);
  put(here.workspace, { '.claude-tmp/one.output': 'one\n' });
  const { left } = await here.empty({ provider: 'codex' });
  assert.match(left[0]?.reason, KEPT_FILES('.claude-tmp/one.output'));
  assert.deepEqual((await here.empty({ provider: 'claude' })).left, []);
  const sources = new URL('../src/execution/', import.meta.url);
  for (const name of readdirSync(sources)) assert.doesNotMatch(readFileSync(new URL(name, sources), 'utf8'), /\.claude-tmp/, name);
});

// proves R-WORK-80
test('emptying a worktree follows no symbolic link: a file and a read-only directory outside it keep their content and mode', async (t) => {
  const here = await world(t);
  const outside = join(here.directory, 'outside');
  put(outside, { 'file.txt': 'mine\n', 'closed/inner.txt': 'inner\n' });
  chmodSync(join(outside, 'closed'), 0o500);
  t.after(() => chmodSync(join(outside, 'closed'), 0o700));
  put(here.workspace, { 'build/a': 'a\n' });
  symlinkSync(join(outside, 'file.txt'), join(here.workspace, 'build', 'file'));
  symlinkSync(join(outside, 'closed'), join(here.workspace, 'build', 'closed'));
  const before = held(outside);
  assert.deepEqual((await here.empty()).left, []);
  assert.deepEqual(names(here.workspace), ['.git']);
  assert.deepEqual(held(outside), before);
});

// proves R-WORK-80
test('a worktree holding directories its owner may not write to is emptied, and a judge\'s also where it may not search or read them', async (t) => {
  const here = await world(t);
  const { head } = await here.makeJudge();
  const closing = (tree, modes) => modes.forEach((mode, at) => { put(tree, { [`build/${at}/deep/file`]: 'x' }); chmodSync(join(tree, 'build', String(at)), mode); });
  closing(here.workspace, [0o500]);
  closing(head, [0o500, 0o600, 0o000]);
  assert.deepEqual((await here.empty()).left, []);
  assert.deepEqual((await here.emptyJudge()).left, []);
  for (const tree of [here.workspace, head]) assert.deepEqual(names(tree), ['.git']);
});

// The break: the setup step's process looked for at the directory alone, where its entry names `head`.
// proves R-WORK-80
test('a judge\'s directory is kept whole while a setup step\'s process stands in its head, though the step has settled, and is emptied once that process has gone', async (t) => {
  const here = await world(t);
  const { main, head } = await here.makeJudge();
  put(head, { 'build/out.o': 'built\n' });
  put(main, { 'build/out.o': 'built\n' });
  const started = 'Thu Oct 29 12:00:00 2026';
  for (const pid of [4243, 4244]) here.table.push({ pid, group: pid, ppid: 1, state: 'S', name: 'sh', command: 'sh', started });
  const { workspace } = stepDispatch({ name: 'install', run: 'npm ci', timeout: 1 }, head, {});
  addGroup(here.state, { ...ENTRY, workspace, settled: true, unended: [{ pid: 4243, started: Date.parse(`${started} UTC`) / 1000 }] });
  const before = held(here.judge);
  const { left } = await here.emptyJudge();
  assert.match(left[0]?.reason, /4243/);
  assert.deepEqual(held(here.judge), before);
  here.table.splice(here.table.findIndex(({ pid }) => pid === 4243), 1);
  assert.deepEqual((await here.emptyJudge()).left, []);
  for (const tree of [main, head]) assert.deepEqual(names(tree), ['.git']);
});

/** The file system's asynchronous calls, each of `over` in place of its own. */
const filesWith = (over) => ({ ...promises, ...over });

// proves R-WORK-80
test('a path in a worktree that L1 reads as on another volume is not deleted nor anything under it, and the directory is kept naming it', async (t) => {
  const here = await world(t);
  put(here.workspace, { 'build/mounted/inner/file': 'theirs\n', 'build/ours': 'ours\n' });
  const mounted = join(here.workspace, 'build', 'mounted');
  const before = held(mounted);
  // A mount is a directory whose lstat answers another device than its parent's (stat(2), st_dev).
  const lstat = async (path) => {
    const there = await promises.lstat(path);
    if (path === mounted || path.startsWith(`${mounted}/`)) there.dev += 1;
    return there;
  };
  const { left } = await here.empty({ files: filesWith({ lstat }) });
  assert.equal(left[0]?.reason, `${mounted} is on another volume`);
  assert.deepEqual(held(mounted), before);
  assert.deepEqual(names(join(here.workspace, 'build')), ['mounted'], 'the rest is emptied');
});

/** Checks a delete refused in the directory `which` names, then each way it is next replaced or removed. */
const refusedDelete = (which) => async (t) => {
  for (const next of ['its next use', 'the removal at merge']) await t.test(next, async (t) => {
    const here = await world(t);
    await here.makeJudge();
    const [path, tree] = which === 'workspace' ? [here.workspace, here.workspace] : [here.judge, join(here.judge, 'head')];
    put(tree, { 'build/stuck': 'stuck\n', 'build/other': 'other\n' });
    const registered = worktreeList(here.repository);
    const unlink = async (at) => {
      if (basename(at) === 'stuck') throw Object.assign(new Error(`EPERM: operation not permitted, unlink '${at}'`), { code: 'EPERM' });
      return promises.unlink(at);
    };
    const { left } = await (which === 'workspace' ? here.empty : here.emptyJudge)({ files: filesWith({ unlink }) });
    assert.equal(left[0]?.reason, `EPERM: operation not permitted, unlink '${join(tree, 'build', 'stuck')}'`);
    assert.deepEqual(Object.keys(held(tree)).sort(), ['', '.git', 'build', 'build/stuck']);
    assert.equal(worktreeList(here.repository), registered);
    if (next === 'its next use') {
      if (which === 'workspace') await here.makeCard();
      else await here.makeJudge();
      assert.ok(existsSync(join(tree, 'src', 'verb.mjs')), 'the next use has a whole checkout');
      assert.equal(existsSync(join(tree, 'build')), false);
    } else {
      await removeCardDirectories({ host: here.host, root: here.root, topic: TOPIC, card: 12, repository: here.repository, sink: here.sink, record: here.events });
      assert.equal(existsSync(path), false);
      assert.doesNotMatch(worktreeList(here.repository), new RegExp(`worktree ${path}`));
    }
  });
};

// proves R-WORK-80, R-WORK-13
test('a workspace the file system refuses a delete in stays registered, and its next use and the removal at merge each replace it once deletes succeed', refusedDelete('workspace'));

// proves R-WORK-80, R-WORK-20
test('a judge\'s directory the file system refuses a delete in stays registered, and its next use and the removal at merge each replace it once deletes succeed', refusedDelete('judge'));

// proves R-WORK-80
test('while L1 empties a worktree of 2,000 files, a callback queued with setImmediate runs before the last file is gone', async (t) => {
  const here = await world(t);
  put(here.workspace, Object.fromEntries(Array.from({ length: 2_000 }, (_, index) => [`build/${index % 20}/${index}`, 'x'])));
  const seen = [];
  const unlink = async (path) => {
    if (seen.length === 0) setImmediate(() => seen.push(existsSync(join(here.workspace, 'build')) && readdirSync(join(here.workspace, 'build')).length));
    if (seen.length === 0) seen.push('queued');
    return promises.unlink(path);
  };
  assert.deepEqual((await here.empty({ files: filesWith({ unlink }) })).left, []);
  assert.equal(seen[0], 'queued');
  assert.ok(seen[1] > 0, `the callback ran while files were left, not ${seen[1]}`);
});

// proves R-WORK-80
test('past two minutes in the wait for git, the git reads, the search for another repository or the emptying, L1 answers that the time ran out, starts no further delete and leaves .git', async (t) => {
  const OUT = `the time L1 gives an emptying, ${EMPTYING_BOUND} ms, ran out`;
  assert.equal(EMPTYING_BOUND, 120_000);
  for (const which of ['workspace', 'judge']) for (const phase of ['the wait for L0\'s git queue', 'the git reads', ...(which === 'workspace' ? ['the search for another repository'] : []), 'the emptying']) await t.test(`${which}: ${phase}`, async (t) => {
    const here = await world(t);
    await here.makeJudge();
    const tree = which === 'workspace' ? here.workspace : join(here.judge, 'main');
    put(tree, { 'build/a': 'a\n', 'build/b': 'b\n', 'build/c': 'c\n' });
    const passed = () => here.clock.advance(START + EMPTYING_BOUND);
    const deletes = [];
    const deleting = async (name, args) => {
      if (phase === 'the emptying' && deletes.length === 2) await passed();
      return promises[name](...args);
    };
    const files = filesWith(Object.fromEntries(['unlink', 'rmdir', 'chmod'].map((name) => [name, (...args) => {
      const under = Promise.withResolvers();
      deletes.push(under.promise);
      under.resolve(deleting(name, args));
      return under.promise;
    }])));
    if (phase === 'the search for another repository') files.readdir = async (path, options) => { if (path === join(tree, 'build')) await passed(); return promises.readdir(path, options); };
    let release = () => {};
    if (phase === 'the wait for L0\'s git queue') {
      const other = fakeHost({ table: [{ pid: 41, group: 41, ppid: 17, state: 'S', name: 'git', command: 'git', started: 'Thu Oct 29 12:00:00 2026' }], starts: [{ pid: 41 }] });
      Object.assign(other.host, { spawn: other.scriptedChild, stat: here.host.stat, realpath: here.host.realpath, access: here.host.access });
      const running = workspaces({ host: other.host, repository: here.repository, emitter: { emit() {} } }).listing();
      release = async () => {
        other.host.signal(-41, 'SIGKILL');
        await running.catch(() => {});
      };
    }
    if (phase === 'the git reads') here.git.on = (args) => { if (args.includes(which === 'workspace' ? 'ls-files' : 'list')) passed(); };
    here.git.length = 0;
    const answer = (which === 'workspace' ? here.empty : here.emptyJudge)({ files });
    if (phase === 'the wait for L0\'s git queue') {
      await new Promise(setImmediate);
      await passed();
    }
    const { left } = await answer;
    assert.equal(left[0]?.reason, OUT);
    // The delete under way as the time ran out may end after the answer.
    await Promise.allSettled(deletes);
    const before = held(tree);
    here.git.on = undefined;
    await release();
    await drained(here.queueEmpty);
    assert.equal(deletes.length, phase === 'the emptying' ? 2 : 0);
    if (phase !== 'the emptying') assert.ok(existsSync(join(tree, 'src', 'verb.mjs')));
    if (phase === 'the wait for L0\'s git queue') assert.deepEqual(here.git.filter((args) => !args.includes('--show-toplevel')), [], 'no git call of the emptying starts');
    assert.deepEqual(held(tree), before);
    assert.ok(existsSync(join(tree, '.git')));
    assert.deepEqual(here.said().map(({ event, reason }) => [event, reason]), [['workspace.left', OUT]]);
  });
});

// proves R-WORK-80
test('each git read of an emptying that fails, or exits 0 with a warning, keeps the directory with why, and L1 answers without rejecting', async (t) => {
  const WARNING = 'warning: something is wrong';
  const ways = {
    fails: { args: () => ['no-such-command'], why: /no-such-command/ },
    'exits 0 with a warning': { warned: (child) => { child.stderr.unshift(`${WARNING}\n`); return child; }, why: new RegExp(`warned: ${WARNING}$`) },
  };
  for (const [way, { args: changed = (args) => args, warned = (child) => child, why }] of Object.entries(ways)) for (const which of ['workspace', 'judge']) await t.test(`${which}: ${way}`, async (t) => {
    const here = await world(t);
    await here.makeJudge();
    const emptying = which === 'workspace' ? here.empty : here.emptyJudge;
    const before = held(here[which]);
    const { spawn } = here.host;
    let nth = 0;
    let count;
    // Every git call the emptying makes is counted, whatever it is, so one added later is covered.
    here.host.spawn = (command, args, options) => {
      const chosen = count === nth;
      count += 1;
      return chosen ? warned(spawn(command, changed(args), options)) : spawn(command, args, options);
    };
    // Each such read keeps the directory as it was, so the next is chosen over the same one, until
    // none is left to choose and the directory is emptied.
    for (;; nth += 1) {
      count = 0;
      const { left } = await emptying();
      if (left.length === 0) break;
      assert.match(left[0].reason, why, `git read ${nth + 1}`);
      assert.deepEqual(held(here[which]), before, `git read ${nth + 1}`);
    }
    assert.ok(nth >= 3, `${nth} git reads were chosen`);
    assert.equal(count, nth, 'every read kept the directory once');
  });
});

// proves R-WORK-80
test('an event of an emptying the sink refuses puts nothing back, and is answered as unrecorded with its card, role and why', async (t) => {
  const here = await world(t, { refuses: (event) => ['workspace.emptied', 'workspace.left'].includes(event) });
  await here.makeJudge();
  const reason = (event) => `ENOSPC: no space left for ${event}`;
  assert.deepEqual(await here.emptyJudge(), { left: [], unrecorded: [{ event: 'workspace.emptied', card: 12, role: 'reviewer', reason: reason('workspace.emptied') }] });
  assert.deepEqual(names(join(here.judge, 'head')), ['.git']);
  put(here.workspace, { 'new.txt': 'new\n' });
  const { left, unrecorded } = await here.empty();
  assert.match(left[0]?.reason, KEPT_FILES('new.txt'));
  assert.deepEqual(unrecorded, [{ event: 'workspace.left', card: 12, role: undefined, reason: reason('workspace.left') }]);
});
