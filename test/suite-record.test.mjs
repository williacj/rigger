// ABOUTME: Exercises the record of trees a green suite passed: the commit and merge hooks write it,
// and the push hook skips the suite when every pushed tip's tree is in it. Real hooks, real local
// pushes to a bare remote, and a stub `npm` first on PATH in place of the suite.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { bareCloneInto, cloneInto, gitIn, repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const source = join(dirname(fileURLToPath(import.meta.url)), '..', '.githooks');

/** The record's name under the directory `git rev-parse --git-dir` names. */
const RECORD = 'rigger-suite-green-trees';

/** The refusal `refuse-if-suite-red` gives, read off it by hand. */
const RED = 'refused: the suite is not green.';

/** What the stub `npm` says on stderr each time it runs, so a test can see what the hook said before it. */
const STUB_RAN = 'npm stub: ran';

/**
 * A clone of a bare remote whose default branch is `main`, running every file this repository's
 * `.githooks/` holds, with a stub `npm` that records each run's arguments, says on stderr that it
 * ran, runs the script `during` names if there is one, and exits with the status `status` holds.
 */
function fixture() {
  const directory = temporaryDirectory('rigger-suite-record-');
  const origin = repositoryAt(join(directory, 'source'), { README: 'first\n', '.gitignore': 'ignored/\n' });
  gitIn(origin, 'branch', '-M', 'main');
  const remote = bareCloneInto(origin, join(directory, 'remote.git'));
  const clone = cloneInto(remote, join(directory, 'clone'));
  gitIn(clone, 'config', 'user.email', 'fixture@example.invalid');
  gitIn(clone, 'config', 'user.name', 'fixture');

  const hooks = join(directory, 'hooks');
  mkdirSync(hooks);
  for (const name of readdirSync(source)) {
    copyFileSync(join(source, name), join(hooks, name));
    chmodSync(join(hooks, name), 0o755);
  }
  const home = join(directory, 'home');
  mkdirSync(join(home, '.config', 'rigger'), { recursive: true });
  writeFileSync(join(home, '.config', 'rigger', 'private-list'), 'an invented entry\n');
  gitIn(clone, 'config', 'core.hooksPath', hooks);

  const stub = join(directory, 'stub');
  mkdirSync(join(stub, 'bin'), { recursive: true });
  writeFileSync(join(stub, 'bin', 'npm'), [
    '#!/bin/sh',
    '# ABOUTME: Stands in for the suite in this fixture: records the run, runs any script queued for it, exits as told.',
    'printf "%s\\000" "$#" "$@" >> "$SUITE_STUB/calls"',
    'printf "%s\\n" "$STUB_RAN" >&2',
    'if [ -f "$SUITE_STUB/during" ]; then sh "$SUITE_STUB/during"; fi',
    'exit "$(cat "$SUITE_STUB/status" 2>/dev/null || echo 0)"',
    '',
  ].join('\n'));
  chmodSync(join(stub, 'bin', 'npm'), 0o755);

  const { GIT_REFLOG_ACTION, ...inherited } = gitEnvironment();
  const env = { ...inherited, HOME: home, SUITE_STUB: stub, STUB_RAN, PATH: `${join(stub, 'bin')}:${process.env.PATH}` };
  const command = (program, args) => spawnSync(program, args, { cwd: clone, encoding: 'utf8', env });
  const git = (...args) => command('git', ['-C', clone, ...args]);
  const record = join(clone, '.git', RECORD);
  return {
    clone,
    remote,
    git,
    record,
    /** Every line the record holds, or none where there is no record. */
    recorded: () => (existsSync(record) ? readFileSync(record, 'utf8').split('\n').filter(Boolean) : []),
    /**
     * The arguments of each run of `npm` since the last `reset`, one array a run, each argument
     * whole: the stub writes each run's argument count and then each argument, each ended by a NUL.
     */
    calls: () => {
      if (!existsSync(join(stub, 'calls'))) return [];
      const fields = readFileSync(join(stub, 'calls'), 'utf8').split('\0').slice(0, -1);
      const calls = [];
      while (fields.length > 0) {
        const count = Number(fields.shift());
        calls.push(fields.splice(0, count));
      }
      return calls;
    },
    /** How many times the suite has run since the last `reset`. */
    runs() { return this.calls().length; },
    reset: () => rmSync(join(stub, 'calls'), { force: true }),
    red: () => writeFileSync(join(stub, 'status'), '1\n'),
    during: (script) => writeFileSync(join(stub, 'during'), script),
    calm: () => rmSync(join(stub, 'during'), { force: true }),
    tree: (rev = 'HEAD') => gitIn(clone, 'rev-parse', `${rev}^{tree}`).trim(),
    refs: () => gitIn(remote, 'for-each-ref', '--format=%(refname) %(objectname)'),
    write: (path, content) => {
      mkdirSync(dirname(join(clone, path)), { recursive: true });
      writeFileSync(join(clone, path), content);
    },
  };
}

/** Runs `git` in the fixture and refuses a non-zero status, giving git's own words. */
function ok(f, ...args) {
  const result = f.git(...args);
  assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
  return result;
}

/**
 * Where the commits these tests make put a file named `name`: under `.githooks/`, a runner file, so
 * the commit and merge hooks run and record the whole tier rather than the test files a change
 * touches (card #1816).
 */
const runner = (name) => `.githooks/${name}`;

/** A commit of the runner file `name` holding `content` on the current branch, through the hooks. */
function commit(f, name, content, ...options) {
  const path = runner(name);
  f.write(path, content);
  ok(f, 'add', path);
  return ok(f, 'commit', '-qm', `${path} ${content.trim()}`, ...options);
}

/** No record file shows in `git status`, whatever the test did to the repository. */
function untracked(f) {
  assert.doesNotMatch(f.git('status', '--porcelain', '--untracked-files=all', '--ignored').stdout, new RegExp(RECORD));
}

test('a green commit on a working tree equal to its tree records that tree', () => {
  const f = fixture();
  commit(f, 'one', 'one\n');
  assert.deepEqual(f.recorded(), [f.tree()]);
  assert.equal(f.runs(), 1);
  untracked(f);
});

test('a green commit whose working tree differs from its tree only by an ignored file records that tree', () => {
  const f = fixture();
  f.write('ignored/build.log', 'built\n');
  commit(f, 'one', 'one\n');
  assert.deepEqual(f.recorded(), [f.tree()]);
  untracked(f);
});

test('a green merge commit on a working tree equal to its tree records the merge tree', () => {
  const f = fixture();
  ok(f, 'switch', '-qc', 'topic');
  commit(f, 'topic', 'topic\n');
  ok(f, 'switch', '-q', 'main');
  commit(f, 'main', 'main\n');
  f.reset();
  ok(f, 'merge', '-q', '--no-ff', '-m', 'merge topic', 'topic');
  assert.equal(f.runs(), 1, 'the merge did not run pre-merge-commit');
  assert.ok(f.recorded().includes(f.tree()), `the record lacks the merge tree: ${f.recorded()}`);
  untracked(f);
});

test('a green commit beside an unstaged change to a tracked file lands and records nothing', () => {
  const f = fixture();
  f.write('README', 'changed, not staged\n');
  const before = f.tree();
  commit(f, 'one', 'one\n');
  assert.notEqual(f.tree(), before, 'the commit did not land');
  assert.deepEqual(f.recorded(), []);
  untracked(f);
});

test('a green commit beside an untracked file .gitignore does not exclude lands and records nothing', () => {
  const f = fixture();
  f.write('stray', 'not ignored\n');
  const before = f.tree();
  commit(f, 'one', 'one\n');
  assert.notEqual(f.tree(), before, 'the commit did not land');
  assert.deepEqual(f.recorded(), []);
  untracked(f);
});

test('a green commit whose tracked file changes during the suite, left unstaged, lands and records nothing', () => {
  const f = fixture();
  f.during('printf "changed during the suite\\n" > README\n');
  const before = f.tree();
  commit(f, 'one', 'one\n');
  assert.notEqual(f.tree(), before, 'the commit did not land');
  assert.equal(f.runs(), 1);
  assert.deepEqual(f.recorded(), []);
  untracked(f);
});

test('a green commit whose tracked file changes during the suite and is staged lands and records nothing', () => {
  const f = fixture();
  f.during('printf "staged during the suite\\n" > README && git add README\n');
  commit(f, 'one', 'one\n');
  assert.equal(gitIn(f.clone, 'show', 'HEAD:README'), 'staged during the suite\n',
    'the commit did not take the change staged during the suite, so this test proves nothing');
  assert.equal(f.runs(), 1);
  assert.ok(!f.recorded().includes(f.tree()), `the record holds a tree the suite never ran on: ${f.recorded()}`);
  untracked(f);
});

test('a green commit beside a tracked change git is told to assume unchanged lands and records nothing', () => {
  const f = fixture();
  f.write('README', 'changed, hidden from git diff\n');
  ok(f, 'update-index', '--assume-unchanged', 'README');
  assert.equal(f.git('diff', '--quiet').status, 0, 'git diff saw the change, so this test proves nothing');
  const before = f.tree();
  commit(f, 'one', 'one\n');
  assert.notEqual(f.tree(), before, 'the commit did not land');
  assert.ok(!f.recorded().includes(f.tree()), `the record holds a tree the working tree differs from: ${f.recorded()}`);
  untracked(f);
});

test('a green commit whose tracked file git assumes unchanged changes during the suite lands and records nothing', () => {
  const f = fixture();
  ok(f, 'update-index', '--assume-unchanged', 'README');
  f.during('printf "changed during the suite, hidden from git diff\\n" > README\n');
  const before = f.tree();
  commit(f, 'one', 'one\n');
  assert.notEqual(f.tree(), before, 'the commit did not land');
  assert.equal(f.runs(), 1);
  assert.equal(readFileSync(join(f.clone, 'README'), 'utf8'), 'changed during the suite, hidden from git diff\n');
  assert.ok(!f.recorded().includes(f.tree()), `the record holds a tree the working tree differs from: ${f.recorded()}`);
  untracked(f);
});

test('a red suite refuses a commit with the existing text and records nothing', () => {
  const f = fixture();
  f.red();
  const head = gitIn(f.clone, 'rev-parse', 'HEAD');
  f.write(runner('one'), 'one\n');
  ok(f, 'add', runner('one'));
  const result = f.git('commit', '-qm', 'one');
  assert.notEqual(result.status, 0);
  assert.ok(result.stderr.includes(RED), result.stderr);
  assert.equal(gitIn(f.clone, 'rev-parse', 'HEAD'), head, 'the commit landed despite the red suite');
  assert.ok(!f.recorded().includes(gitIn(f.clone, 'write-tree').trim()));
  untracked(f);
});

test('a red suite refuses a merge commit with the existing text and records nothing', () => {
  const f = fixture();
  ok(f, 'switch', '-qc', 'topic');
  commit(f, 'topic', 'topic\n');
  ok(f, 'switch', '-q', 'main');
  commit(f, 'main', 'main\n');
  f.red();
  const head = gitIn(f.clone, 'rev-parse', 'HEAD');
  const result = f.git('merge', '-q', '--no-ff', '-m', 'merge topic', 'topic');
  assert.notEqual(result.status, 0);
  assert.ok(result.stderr.includes(RED), result.stderr);
  assert.equal(gitIn(f.clone, 'rev-parse', 'HEAD'), head, 'the merge landed despite the red suite');
  assert.ok(!f.recorded().includes(gitIn(f.clone, 'write-tree').trim()));
  untracked(f);
});

test('a commit on a tree already recorded still runs the suite', () => {
  const f = fixture();
  commit(f, 'one', 'one\n');
  const recorded = f.tree();
  commit(f, 'one', 'two\n');
  assert.deepEqual(f.recorded(), [recorded, f.tree()]);
  f.reset();
  commit(f, 'one', 'one\n');
  assert.equal(f.tree(), recorded, 'the commit did not return to the recorded tree, so this test proves nothing');
  assert.equal(f.runs(), 1);
  assert.deepEqual(f.recorded(), [recorded, gitIn(f.clone, 'rev-parse', 'HEAD~1^{tree}').trim()]);
  untracked(f);
});

test('a commit made with --no-verify records nothing', () => {
  const f = fixture();
  commit(f, 'one', 'one\n', '--no-verify');
  assert.equal(f.runs(), 0);
  assert.deepEqual(f.recorded(), []);
  untracked(f);
});

/** The line `pre-push` gives when it skips the suite, read off it by hand. */
const SKIPPED = 'pre-push: the suite is skipped, because every pushed tree passed it already.';

/** A branch `name` off `main` holding one recorded commit of a file of its own, so its tree is its own. */
function recordedBranch(f, name) {
  ok(f, 'switch', '-q', 'main');
  ok(f, 'switch', '-qc', name);
  commit(f, name, `${name}\n`);
  assert.ok(f.recorded().includes(f.tree()), `the commit on ${name} was not recorded`);
  return f.tree();
}

/** A push the hook let through with the suite skipped: it landed, said so, and ran nothing. */
function skipped(f, args, refs) {
  f.reset();
  const result = f.git('push', ...args);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.runs(), 0, 'the suite ran');
  assert.ok(result.stderr.includes(SKIPPED), result.stderr);
  for (const ref of refs) {
    assert.equal(gitIn(f.remote, 'rev-parse', ref), gitIn(f.clone, 'rev-parse', ref), `the remote does not hold ${ref}`);
  }
  untracked(f);
}

/** A push the hook let through only after running the suite once, green. */
function suiteRan(f, args, ref) {
  for (const tree of f.recorded()) assert.notEqual(tree, f.tree(ref), 'the pushed tip shares a recorded tree');
  f.reset();
  const before = existsSync(f.record) ? readFileSync(f.record) : null;
  const result = f.git('push', ...args);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.runs(), 1, 'the suite did not run exactly once');
  assert.ok(!result.stderr.includes(SKIPPED), result.stderr);
  assert.equal(gitIn(f.remote, 'rev-parse', ref), gitIn(f.clone, 'rev-parse', ref), `the remote does not hold ${ref}`);
  assert.deepEqual(existsSync(f.record) ? readFileSync(f.record) : null, before, 'the push changed the record');
  untracked(f);
}

/** A push the hook refused with `text`, leaving the remote as it was. */
function refusedPush(f, args, text, runs) {
  f.reset();
  const before = f.refs();
  const result = f.git('push', ...args);
  assert.notEqual(result.status, 0, result.stderr);
  assert.ok(result.stderr.includes(text), result.stderr);
  assert.equal(f.refs(), before, 'the bare remote changed despite the refusal');
  assert.equal(f.runs(), runs);
  untracked(f);
}

test('a push of one branch whose tip tree is recorded skips the suite and lands', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  skipped(f, ['origin', 'topic'], ['refs/heads/topic']);
});

test('a push of several branches whose distinct tip trees are each recorded skips the suite and lands', () => {
  const f = fixture();
  const one = recordedBranch(f, 'one');
  const two = recordedBranch(f, 'two');
  assert.notEqual(one, two);
  skipped(f, ['origin', 'one', 'two'], ['refs/heads/one', 'refs/heads/two']);
});

test('a push of an annotated tag whose commit tree is recorded skips the suite and lands', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  ok(f, 'tag', '-a', 'v1', '-m', 'v1');
  skipped(f, ['origin', 'v1'], ['refs/tags/v1']);
});

test('a push of a rebased tip whose tree was never recorded runs the suite', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  recordedBranch(f, 'base');
  ok(f, 'switch', '-q', 'topic');
  ok(f, 'rebase', '-q', 'base');
  suiteRan(f, ['origin', 'topic'], 'refs/heads/topic');
});

test('a push of a cherry-picked tip whose tree was never recorded runs the suite', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  recordedBranch(f, 'pick');
  ok(f, 'cherry-pick', 'topic');
  suiteRan(f, ['origin', 'pick'], 'refs/heads/pick');
});

test('a push of a tip committed with --no-verify runs the suite', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  commit(f, 'unchecked', 'unchecked\n', '--no-verify');
  suiteRan(f, ['origin', 'topic'], 'refs/heads/topic');
});

test('a push of a tag pointing at a tree runs the suite', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  f.write('loose', 'loose\n');
  ok(f, 'add', 'loose');
  ok(f, 'tag', 't', gitIn(f.clone, 'write-tree').trim());
  suiteRan(f, ['origin', 't'], 'refs/tags/t');
});

test('a push of several branches with one tip tree unrecorded runs the suite once and leaves the record unchanged', () => {
  const f = fixture();
  recordedBranch(f, 'one');
  recordedBranch(f, 'two');
  commit(f, 'unchecked', 'unchecked\n', '--no-verify');
  suiteRan(f, ['origin', 'one', 'two'], 'refs/heads/two');
  assert.equal(gitIn(f.remote, 'rev-parse', 'refs/heads/one'), gitIn(f.clone, 'rev-parse', 'one'));
});

test('a push of several branches whose first tip tree is unrecorded runs the suite once and leaves the record unchanged', () => {
  const f = fixture();
  recordedBranch(f, 'a-unchecked');
  commit(f, 'unchecked', 'unchecked\n', '--no-verify');
  recordedBranch(f, 'b-checked');
  suiteRan(f, ['origin', 'a-unchecked', 'b-checked'], 'refs/heads/a-unchecked');
  assert.equal(gitIn(f.remote, 'rev-parse', 'refs/heads/b-checked'), gitIn(f.clone, 'rev-parse', 'b-checked'));
});

test('a push of deletions only skips the suite and deletes each remote ref', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  gitIn(f.remote, 'branch', 'gone', 'main');
  gitIn(f.remote, 'branch', 'went', 'main');
  skipped(f, ['origin', ':gone', ':went'], []);
  assert.doesNotMatch(f.refs(), /refs\/heads\/(gone|went)/);
});

test('a push of a deletion beside a recorded branch tip skips the suite and makes both changes', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  gitIn(f.remote, 'branch', 'gone', 'main');
  skipped(f, ['origin', ':gone', 'topic'], ['refs/heads/topic']);
  assert.doesNotMatch(f.refs(), /refs\/heads\/gone/);
});

test('a push with the record missing runs the suite', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  rmSync(f.record);
  suiteRan(f, ['origin', 'topic'], 'refs/heads/topic');
});

test('a push with the record empty runs the suite', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  writeFileSync(f.record, '');
  suiteRan(f, ['origin', 'topic'], 'refs/heads/topic');
});

test('a push with the record unreadable runs the suite', (t) => {
  const f = fixture();
  recordedBranch(f, 'topic');
  chmodSync(f.record, 0o000);
  t.after(() => chmodSync(f.record, 0o644));
  f.reset();
  const result = f.git('push', 'origin', 'topic');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.runs(), 1, 'the suite did not run');
  assert.equal(gitIn(f.remote, 'rev-parse', 'refs/heads/topic'), gitIn(f.clone, 'rev-parse', 'topic'));
  untracked(f);
});

test('a push to the default branch with every pushed tree recorded is refused before the suite', () => {
  const f = fixture();
  ok(f, 'switch', '-q', 'main');
  commit(f, 'main', 'main\n');
  assert.ok(f.recorded().includes(f.tree()));
  refusedPush(f, ['origin', 'main'], 'refused: a push to the default branch main is not allowed.', 0);
});

test('a push to a remote whose default branch is unknown, with every pushed tree recorded, is refused before the suite', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  ok(f, 'remote', 'set-head', 'origin', '-d');
  refusedPush(f, ['origin', 'topic'],
    'refused: the default branch for remote origin is unknown; run git remote set-head <remote> -a.', 0);
});

test('a push whose suite runs red is refused with the existing text', () => {
  const f = fixture();
  recordedBranch(f, 'topic');
  commit(f, 'unchecked', 'unchecked\n', '--no-verify');
  f.red();
  refusedPush(f, ['origin', 'topic'], RED, 1);
});

// The commit and merge hooks run only the deterministic test files a change touches: card #1816,
// temporary under owner ruling PV-U82. Each case below is a row of that card's table. Each runs
// the real hook through `sh` and git, with the stub `npm` above; no deterministic test covers the
// selection, because the hook is this repository's own tooling and not a decision Rigger makes.

/**
 * A fixture holding a small module graph, committed without the hooks so no test starts from a
 * run: `src/module.mjs`, imported by `test/direct.test.mjs` directly and by
 * `test/indirect.test.mjs` through `test/helper.mjs`; `test/alone.test.mjs` and
 * `test/two words.test.mjs`, importing nothing; `test/host.test.mjs`, which the `test/suite.sh`
 * it commits names in its host list; and `docs/notes.md`, which nothing imports.
 */
function graph() {
  const f = fixture();
  const files = {
    'src/module.mjs': 'export const value = 1;\n',
    'test/helper.mjs': "export { value } from '../src/module.mjs';\n",
    'test/direct.test.mjs': "import { value } from '../src/module.mjs';\n",
    'test/indirect.test.mjs': "import { value } from './helper.mjs';\n",
    'test/alone.test.mjs': "import { test } from 'node:test';\n",
    'test/two words.test.mjs': "import { test } from 'node:test';\n",
    'test/host.test.mjs': "import { value } from '../src/module.mjs';\n",
    'test/suite.sh': "host_tests='\ntest/host.test.mjs\n'\n",
    'docs/notes.md': 'notes\n',
  };
  for (const [path, content] of Object.entries(files)) f.write(path, content);
  ok(f, 'add', '-A');
  ok(f, 'commit', '-qm', 'graph', '--no-verify');
  f.reset();
  return f;
}

/** A commit of the change already staged, through the hooks, that must land; gives git's result. */
function landed(f) {
  const head = gitIn(f.clone, 'rev-parse', 'HEAD');
  const result = ok(f, 'commit', '-qm', 'change');
  assert.notEqual(gitIn(f.clone, 'rev-parse', 'HEAD'), head, 'the commit did not land');
  return result;
}

/** The hook ran `npm test` once, with exactly `files` as its file operands, in any order. */
function ranFiles(f, files) {
  const calls = f.calls();
  assert.equal(calls.length, 1, `npm ran ${calls.length} times: ${JSON.stringify(calls)}`);
  const [script, separator, ...operands] = calls[0];
  assert.deepEqual([script, separator], ['test', '--'], JSON.stringify(calls));
  assert.deepEqual([...operands].sort(), [...files].sort());
}

/** The hook ran `npm test` once, with no file argument. */
function ranAll(f) {
  assert.deepEqual(f.calls(), [['test']]);
}

/** Each selected path appears whole within one stderr line, before the stub says it ran. */
function namedBefore(result, paths) {
  const lines = result.stderr.split('\n');
  const ran = lines.indexOf(STUB_RAN);
  assert.ok(ran >= 0, result.stderr);
  for (const path of paths) {
    const at = lines.findIndex((line) => line.includes(path));
    assert.ok(at >= 0 && at < ran, `${path} is not named whole on a line before the run: ${result.stderr}`);
  }
}

// Host reason: wiring; the real hook, sh and git hand npm its operands, with no decision Rigger makes.
test('H1: a change to one deterministic test file runs npm test with that file alone and records nothing', () => {
  const f = graph();
  f.write('test/two words.test.mjs', "import { test } from 'node:test';\n// changed\n");
  ok(f, 'add', '-A');
  const result = landed(f);
  ranFiles(f, ['test/two words.test.mjs']);
  namedBefore(result, ['test/two words.test.mjs']);
  assert.deepEqual(f.recorded(), []);
});

// Host reason: wiring; git's index and the real hook hand npm each name whole, with no decision Rigger makes.
test('H1: a test file named with a tab, a double quote, a backslash, a non-ASCII letter or a newline runs alone, whole', () => {
  for (const name of ['test/tab\there.test.mjs', 'test/quote"here.test.mjs', 'test/back\\slash.test.mjs',
    'test/caf\u00e9.test.mjs', 'test/new\nline.test.mjs']) {
    const f = graph();
    f.write(name, "import { test } from 'node:test';\n");
    ok(f, 'add', '-A');
    const result = landed(f);
    ranFiles(f, [name]);
    const ran = result.stderr.indexOf(STUB_RAN);
    const at = result.stderr.indexOf(name);
    assert.ok(at >= 0 && at < ran, `${JSON.stringify(name)} is not named whole before the run: ${result.stderr}`);
  }
});

// Host reason: wiring; the real hook reads imports from git's index, with no decision Rigger makes.
test('H2: a change to a module runs npm test with the tests importing it directly and through a helper', () => {
  const f = graph();
  // Two more direct importers, spelling the specifier as Node also loads it: with a query, and
  // percent-encoded (`%6D` is `m`). And one more indirect importer, through a helper whose file
  // name, like its specifier, has no extension, as `test/suite-reaper` has none.
  f.write('test/query.test.mjs', "import { value } from '../src/module.mjs?v=1';\n");
  f.write('test/encoded.test.mjs', "import { value } from '../src/%6Dodule.mjs';\n");
  f.write('test/plain', "export { value } from '../src/module.mjs';\n");
  f.write('test/plain.test.mjs', "import { value } from './plain';\n");
  ok(f, 'add', '-A');
  ok(f, 'commit', '-qm', 'more importers', '--no-verify');
  f.reset();
  f.write('src/module.mjs', 'export const value = 2;\n');
  ok(f, 'add', '-A');
  const result = landed(f);
  const importers = ['test/direct.test.mjs', 'test/indirect.test.mjs', 'test/query.test.mjs', 'test/encoded.test.mjs',
    'test/plain.test.mjs'];
  ranFiles(f, importers);
  namedBefore(result, importers);
  assert.deepEqual(f.recorded(), []);
});

// Host reason: wiring; the real hook reads a deletion from git's index, with no decision Rigger makes.
test('H3: deleting a module a test still imports runs npm test with that test', () => {
  const f = graph();
  f.write('src/gone.mjs', 'export const gone = 1;\n');
  f.write('test/gone.test.mjs', "import { gone } from '../src/gone.mjs';\n");
  ok(f, 'add', '-A');
  ok(f, 'commit', '-qm', 'gone', '--no-verify');
  f.reset();
  ok(f, 'rm', '-q', 'src/gone.mjs');
  const result = landed(f);
  ranFiles(f, ['test/gone.test.mjs']);
  namedBefore(result, ['test/gone.test.mjs']);
});

for (const [what, path, content] of [
  ['a test file the host list names', 'test/host.test.mjs', "import { value } from '../src/module.mjs';\n// changed\n"],
  ['a file under docs/ that no test imports', 'docs/notes.md', '# Notes\n\nChanged, and not JavaScript.\n'],
]) {
  // Host reason: wiring; the real hook's exit and stderr reach git, with no decision Rigger makes.
  test(`H4: a change to ${what} alone runs no test, says so on one line, and lands`, () => {
    const f = graph();
    f.write(path, content);
    ok(f, 'add', '-A');
    const result = landed(f);
    assert.deepEqual(f.calls(), []);
    const lines = result.stderr.split('\n').filter((line) => line.trim() !== '');
    assert.equal(lines.length, 1, result.stderr);
    assert.match(lines[0], /\bfast\b/, "the line does not name CI's fast job");
    assert.deepEqual(f.recorded(), []);
  });
}

// Host reason: wiring; the real hook falls back to the whole tier through npm, with no decision Rigger makes.
test('H5: a change to a runner file runs npm test with no file argument and records the tree', () => {
  const f = graph();
  // `package.json` parses as JSON and no test imports it, so only its being a runner file runs
  // the whole tier.
  f.write('package.json', '{}\n');
  ok(f, 'add', '-A');
  landed(f);
  ranAll(f);
  assert.deepEqual(f.recorded(), [f.tree()]);
});

// Host reason: wiring; the real hook meets git's unborn HEAD, with no decision Rigger makes.
test("H5: the repository's first commit runs npm test with no file argument", () => {
  const f = graph();
  ok(f, 'switch', '-q', '--orphan', 'first');
  f.write('test/alone.test.mjs', "import { test } from 'node:test';\n// first\n");
  ok(f, 'add', 'test/alone.test.mjs');
  ok(f, 'commit', '-qm', 'first');
  assert.equal(gitIn(f.clone, 'rev-list', '--count', 'HEAD').trim(), '1', 'the commit is not a first commit');
  ranAll(f);
});

// Host reason: wiring; the real hook parses files from git's index, with no decision Rigger makes.
test('H5: a file in the index whose static imports cannot be read runs npm test with no file argument', () => {
  // A test, a module a test reaches, or a changed JavaScript module none reaches, that does not
  // parse; and a specifier that names no file in the index, which the hook cannot read past: an
  // extensionless name with no such file, and a directory.
  for (const [path, content] of [
    ['test/broken.test.mjs', "import { value from '../src/module.mjs';\n"],
    ['src/module.mjs', "import { value from './elsewhere.mjs';\n"],
    ['src/broken.mjs', "import { value from './module.mjs';\n"],
    ['test/missing.test.mjs', "import { value } from './missing';\n"],
    ['test/directory.test.mjs', "import { value } from '../src';\n"],
  ]) {
    const f = graph();
    f.write(path, content);
    ok(f, 'add', '-A');
    landed(f);
    assert.deepEqual(f.calls(), [['test']], `${path}: ${JSON.stringify(f.calls())}`);
  }
});

// Host reason: wiring; the real hook reads a merge's index against its first parent, with no decision Rigger makes.
test('H6: a merge commit whose first parent lacks a module one test imports runs npm test with that test', () => {
  const f = graph();
  f.write('test/added.test.mjs', "import { added } from '../src/added.mjs';\n");
  ok(f, 'add', '-A');
  ok(f, 'commit', '-qm', 'the test, before its module', '--no-verify');
  ok(f, 'switch', '-qc', 'topic');
  f.write('src/added.mjs', 'export const added = 1;\n');
  ok(f, 'add', '-A');
  ok(f, 'commit', '-qm', 'the module', '--no-verify');
  ok(f, 'switch', '-q', 'main');
  f.reset();
  const head = gitIn(f.clone, 'rev-parse', 'HEAD');
  const result = ok(f, 'merge', '-q', '--no-ff', '-m', 'merge topic', 'topic');
  assert.notEqual(gitIn(f.clone, 'rev-parse', 'HEAD'), head, 'the merge did not land');
  ranFiles(f, ['test/added.test.mjs']);
  namedBefore(result, ['test/added.test.mjs']);
  assert.deepEqual(f.recorded(), []);
});

// Host reason: wiring; npm's exit reaches git through the real hook, with no decision Rigger makes.
test('a red run of the files a change touches refuses the commit with the existing text', () => {
  const f = graph();
  f.red();
  const head = gitIn(f.clone, 'rev-parse', 'HEAD');
  f.write('test/alone.test.mjs', "import { test } from 'node:test';\n// changed\n");
  ok(f, 'add', '-A');
  const result = f.git('commit', '-qm', 'change');
  assert.notEqual(result.status, 0);
  assert.ok(result.stderr.includes(RED), result.stderr);
  assert.ok(result.stderr.includes('--no-verify needs the owner\'s approval first.'), result.stderr);
  ranFiles(f, ['test/alone.test.mjs']);
  assert.equal(gitIn(f.clone, 'rev-parse', 'HEAD'), head, 'the commit landed despite the red run');
});

// Host reason: wiring; the real hook and git's directory hold the record, with no decision Rigger makes.
test('a commit whose hook runs the files a change touches leaves the record as it was', () => {
  const f = graph();
  commit(f, 'one', 'one\n');
  const before = f.recorded();
  assert.equal(before.length, 1, 'the whole-tier commit did not record, so this test proves nothing');
  f.reset();
  f.write('test/alone.test.mjs', "import { test } from 'node:test';\n// changed\n");
  ok(f, 'add', '-A');
  landed(f);
  assert.deepEqual(f.recorded(), before);
  assert.equal(f.runs(), 1);
});
