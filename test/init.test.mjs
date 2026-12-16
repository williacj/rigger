// ABOUTME: Tests `rigger init`: what it writes, where each template lands, what a second run
// leaves alone, and that this repository's own assets are what it produced for it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { ChildProcess } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { chmodSync, lstatSync, readlinkSync, realpathSync, statSync, symlinkSync } from 'node:fs';
import { join, dirname, isAbsolute, relative, sep } from 'node:path';
import { resolve } from 'node:path';
import { platform } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { PLACEHOLDER, validate } from '../src/config/validate.mjs';
import { asked } from '../src/cli/doctor.mjs';
import { CONFIG, PROVIDER_ASSETS, TEMPLATES, init, plan, repoSlug } from '../src/cli/init.mjs';
import { gitIn, repositoryAt, repositoryIn } from './git-repository.mjs';
import { bareCloneInto, cloneInto, worktreeAt } from './git-repository.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { OUTLIVED, TAIL, UNKILLED, alive, childrenIn, fixture, gitCalls, gitHanging, gitLeavingChild, gitRecording, gone, holding, leave, read, ready, withFirstOnPath } from './process-fixtures.mjs';
import { until } from './process-fixtures.mjs';
import { GIT } from './process-fixtures.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { STATE } from '../src/cli/recording.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { realHost } from '../src/substrate/host.mjs';
import riggerConfig from '../rigger.config.mjs';
import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { installFromTarball } from './installed-rigger.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Every file under a directory, as paths relative to it, separated the way a plan writes them. */
const filesUnder = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(relative(dir, entry.parentPath), entry.name).split(sep).join('/'));

/** A real git repository, with the remote this test wants it to have. */
function repository(url) {
  const dir = repositoryIn('rigger-consumer-');
  if (url) gitIn(dir, 'remote', 'add', 'origin', url);
  return dir;
}

/**
 * A temporary git repository standing in for the running package, so no `init` here can write into
 * this checkout. It is built by the real git, so a test with a `git` stand-in first on PATH builds
 * it before putting one there.
 */
const elsewhere = () => repositoryIn('rigger-package-root-', { 'package.json': '{}\n' });

/**
 * What git says `origin` points at in `dir`, as `repoSlug` reads it, through an `L0` emitter that
 * refuses every kill, because the real git leaves no process behind.
 */
const slugOf = async (dir) => (await repoSlug(dir, { emitter: UNKILLED })).repo;

/**
 * Every file git says a repository holds under a directory, as repository-relative paths.
 *
 * Git owns what a repository holds, so it is asked rather than a directory walked (`D16` rule 1).
 * The difference is the whole of what this answers: the working tree also carries files that are
 * nobody's asset — `.claude/settings.local.json`, which Claude Code writes when a permission is
 * approved, is the one that occurs here — and a walk reads those as assets. The index is asked
 * rather than `HEAD`, so an asset staged for the next commit counts as held, which is what makes
 * the answer true at the moment the commit hook runs.
 */
const heldUnder = (repoRoot, directory) =>
  gitIn(repoRoot, 'ls-files', '-z', '--', directory).split('\u0000').filter(Boolean);

/**
 * Every way a repository and the templates it was forked from disagree, each naming the fix.
 *
 * Both directions, because each sees what the other cannot. A file `init` writes that is missing
 * or different here is a template edited alone; a file the repository holds under a provider's
 * directory that no template ships is an asset added alone, which would have this repository
 * building itself on something a consumer never receives.
 * The reverse check uses the full shipped plan where the forward comparison omits a local file.
 */
function divergences(repoRoot, files, shipped = files) {
  const fix = 'Templates are the source and these are the fork, so the two move together or not at all';
  const found = [];
  for (const file of files) {
    const path = join(repoRoot, file.path);
    if (!existsSync(path)) {
      found.push(`\`${file.path}\` is a file \`init\` writes and this repository does not hold. ${fix}.`);
    } else if (readFileSync(path, 'utf8') !== file.content) {
      found.push(`\`${file.path}\` is not what \`init\` would write here. ${fix}.`);
    }
  }
  for (const directory of Object.values(PROVIDER_ASSETS)) {
    for (const path of heldUnder(repoRoot, directory)) {
      if (!shipped.some((file) => file.path === path)) {
        found.push(`\`${path}\` is an asset no template ships, so \`init\` would not produce it. ${fix}.`);
      }
    }
  }
  return found;
}

/**
 * One of each thing the card asks `init` to fork, written out by hand.
 *
 * `R-SAFE-6` names three kinds of asset — role prompts, skills and hooks — and the config is the
 * fourth file. Written out rather than read back from a plan, because an expectation taken from
 * the plan agrees with whatever the plan says, an empty one included.
 */
const FORKED = [
  CONFIG,
  '.githooks/pre-push',
  '.claude/agents/engineer.md',
  '.claude/skills/code-review/SKILL.md',
  '.claude/hooks/refuse-reserved-git-commands.mjs',
];

/** The one file in a plan with this path, asserted to be there. */
function planned(files, path) {
  const found = files.filter((file) => file.path === path);
  assert.equal(found.length, 1, `the plan names ${found.length} files at \`${path}\``);
  return found[0];
}

test('the starter config is written to the config path, naming the repository init ran in', () => {
  // The defect this catches is a starter config that names the repository the template was
  // written for rather than the one it was written into, which is every repository but this one.
  const config = planned(plan({ repo: 'acme/widgets' }), CONFIG);

  assert.match(config.content, /repo: 'acme\/widgets'/);
  assert.doesNotMatch(config.content, new RegExp(PLACEHOLDER.repo));
});

// proves R-SAFE-6
test('the plan forks the push refusal into .githooks', () => {
  const file = planned(plan({ repo: 'acme/widgets' }), '.githooks/pre-push');
  assert.match(file.content, /default branch/);
});

test('a board number the plan is given is written in as a number, and none leaves the name it ships with', () => {
  // `repo` and the board number are the two values only the consumer can answer, and the
  // difference between them is that git answers the first while nothing `init` can read answers
  // the second. So a caller that knows the number says so — this repository does, and `init`
  // never does — and one that does not leaves the name the template ships.
  //
  // Written in as a number rather than in the quotes the template carries: the defect that catches
  // is `project: '12'`, a config a consumer answered and Rigger still refuses.
  const given = planned(plan({ repo: 'acme/widgets', project: 12 }), CONFIG);
  const not = planned(plan({ repo: 'acme/widgets' }), CONFIG);

  assert.match(given.content, /project: 12,/);
  assert.doesNotMatch(given.content, /'PROJECT_NUMBER'/);
  assert.match(not.content, /project: 'PROJECT_NUMBER',/);
});

test('every provider template lands where that provider reads it, and nothing lands elsewhere', () => {
  // ARCHITECTURE.md's "Where provider assets live" row is the design: a role names its agent
  // file by path, so the directory is whatever the provider reads, and `init` forks each
  // template where its provider looks for it. The defects this catches are a template that
  // arrives at the wrong path — `claude/agents/engineer.md` rather than `.claude/...`, which
  // Claude Code would never read — one that arrives with its content changed, and one that does
  // not arrive at all.
  const files = plan({ repo: 'acme/widgets' });

  for (const [provider, directory] of Object.entries(PROVIDER_ASSETS)) {
    const shipped = filesUnder(join(TEMPLATES, provider));
    assert.ok(shipped.length > 0, `\`templates/${provider}/\` ships nothing for \`${provider}\` to read`);
    for (const within of shipped) {
      const file = planned(files, `${directory}/${within}`);
      assert.equal(file.content, readFileSync(join(TEMPLATES, provider, within), 'utf8'));
    }
  }

  // The config sits at the repository root and every asset under a provider's own directory, so
  // a file planned anywhere else is one no provider asked for.
  const directories = [...Object.values(PROVIDER_ASSETS), '.githooks'];
  for (const file of files) {
    assert.ok(
      file.path === CONFIG || directories.some((directory) => file.path.startsWith(`${directory}/`)),
      `\`${file.path}\` is written neither as the config nor under ${directories.join(' or ')}`,
    );
  }
});

// proves R-SAFE-6
test('every role the written config names reads its prompt out of the consumer repository', async () => {
  // `R-SAFE-6`: the role prompts, skills and hooks a consumer uses live in the consumer's
  // repository, and Rigger reads none of them from its own package. The config is where that is
  // decided, because a role names its agent file by path and that path is what gets dispatched
  // with, so the pairing asked about here is the config's own: every `agent` it names is a file
  // `init` put in the repository, at a path that resolves there and nowhere in the package.
  //
  // What this does not prove is the dispatch. Nothing reads a role prompt yet — L1 lands at M2 —
  // so what is shown is the path a config hands it, not a read that has happened.
  const consumer = repository('https://github.com/acme/widgets.git');
  await init({ target: consumer, packageRoot: elsewhere() });
  const config = (await import(pathToFileURL(join(consumer, CONFIG)))).default;

  assert.ok(Object.keys(config.roles).length > 0, 'the starter config declares no roles');
  for (const [name, role] of Object.entries(config.roles)) {
    assert.ok(!isAbsolute(role.agent), `\`${name}\` names \`${role.agent}\`, which is absolute, so it names one machine`);
    assert.ok(
      existsSync(join(consumer, role.agent)),
      `\`${name}\` names \`${role.agent}\`, which \`init\` did not put in the repository`,
    );
    assert.doesNotMatch(role.agent, /templates/, `\`${name}\` names \`${role.agent}\`, a path inside Rigger's own package`);
    assert.ok(
      Object.hasOwn(PROVIDER_ASSETS, role.provider),
      `\`${name}\` names the provider \`${role.provider}\`, which Rigger forks no assets for`,
    );
  }
});

test('a template for a provider Rigger has no destination for is refused by name', () => {
  // The defect this catches is a second adapter's templates forked to a plausible guess — the
  // directory's own name, say — which puts a consumer's assets where nothing reads them. The
  // destination is the provider's to state, so a provider that has not stated one has none.
  const templates = temporaryDirectory('rigger-templates-');
  copyFileSync(join(TEMPLATES, CONFIG), join(templates, CONFIG));
  mkdirSync(join(templates, 'unheld'));
  writeFileSync(join(templates, 'unheld', 'AGENTS.md'), 'ABOUTME: a second adapter\n');

  assert.throws(() => plan({ templates, repo: 'acme/widgets' }), /unheld/);
});

/** A templates directory holding the starter config and one provider directory with one file. */
function templatesNaming(provider) {
  const templates = temporaryDirectory('rigger-templates-');
  copyFileSync(join(TEMPLATES, CONFIG), join(templates, CONFIG));
  mkdirSync(join(templates, provider));
  writeFileSync(join(templates, provider, 'a.md'), 'ABOUTME: a second adapter\n');
  return templates;
}

test('a provider named after anything `Object.prototype` carries is refused like any other', () => {
  // The refusal above asks `PROVIDER_ASSETS` whether it offers a destination, and every name that
  // table inherits answers as though it did. Read by truthiness, `constructor` yields the `Object`
  // constructor and `__proto__` yields `Object.prototype`, both truthy, so the refusal never fires
  // and the fork path becomes that value stringified — `function Object() { [native code] }/a.md`.
  //
  // The names are asked of the runtime rather than written out, because the set is the runtime's
  // to decide: a name a later Node adds to `Object.prototype` is covered here the day it lands,
  // where a typed list would still be describing the runtime that was current when it was typed.
  const inherited = Object.getOwnPropertyNames(Object.prototype);
  assert.ok(inherited.includes('constructor'), 'the runtime names no `constructor` to probe with');

  for (const provider of inherited) {
    assert.throws(
      () => plan({ templates: templatesNaming(provider), repo: 'acme/widgets' }),
      new RegExp(provider.replace(/[$]/g, '\\$&')),
      `\`templates/${provider}/\` was not refused, or the refusal never named it`,
    );
  }

  // The other half of the same claim: a provider the table does own is still planned where it
  // always was, so the loop above shows a refusal narrowed to inherited names rather than one
  // widened to every name.
  for (const provider of Object.keys(PROVIDER_ASSETS)) {
    const planned = plan({ templates: templatesNaming(provider), repo: 'acme/widgets' });
    assert.ok(
      planned.some((file) => file.path === `${PROVIDER_ASSETS[provider]}/a.md`),
      `\`templates/${provider}/a.md\` was not planned into \`${PROVIDER_ASSETS[provider]}/\``,
    );
  }
});

test('the repository a config names is the one git says the origin remote points at', async () => {
  // Git owns what `origin` is, so it is asked rather than restated (`D16`). Both spellings are
  // real repositories here, created and configured through git itself, because a fixture string
  // parsed by the same regex would agree with it by construction. The defect this catches is a
  // consumer cloned over ssh getting `git@github.com:acme` as its repository name.
  assert.equal(await slugOf(repository('https://github.com/acme/widgets.git')), 'acme/widgets');
  assert.equal(await slugOf(repository('git@github.com:acme/widgets.git')), 'acme/widgets');
  assert.equal(await slugOf(repository('https://github.com/acme/widgets')), 'acme/widgets');
});

test('a repository with no origin remote gets the placeholder, and init says so', async () => {
  // A repository not yet pushed anywhere has no remote to read, and refusing to write anything
  // over it would leave a consumer with no assets either. The placeholder stays, and the report
  // names it: the defect this catches is a config that silently names `undefined/undefined`.
  const consumer = repository(null);

  assert.equal(await slugOf(consumer), null);
  assert.match(planned(plan({ repo: await slugOf(consumer) }), CONFIG).content, new RegExp(PLACEHOLDER.repo));
});

test('a host with no git to ask answers with the placeholder rather than a crash', async () => {
  // A git L0 could not start is no result at all: the adapter rejects rather than answering with a
  // status, where git run and refusing answers 128 or 2 with an empty stdout. So the two are not
  // one case. Git is off the PATH here so that the real adapter is what fails to start it.
  const consumer = repository('https://github.com/acme/widgets.git');
  const path = process.env.PATH;
  try {
    process.env.PATH = '';
    assert.equal(await slugOf(consumer), null);
  } finally {
    process.env.PATH = path;
  }

  assert.equal(await slugOf(consumer), 'acme/widgets');
});

test('init writes every file it planned, and names each one it wrote', async () => {
  // The defect this catches is a fork that reports what it meant to do rather than what it did:
  // a directory it never created, a file it wrote empty, or a path missing from the report that
  // a consumer then never looks at.
  //
  // The loop below takes its expectation from `plan`, so on its own it would agree with a plan
  // that had gone empty and report every one of nothing as written. `FORKED` is what stops that:
  // four paths written out by hand, each asserted to be in the plan before the loop runs.
  const consumer = repository('https://github.com/acme/widgets.git');
  const written = plan({ repo: 'acme/widgets' });
  for (const path of FORKED) planned(written, path);

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  for (const file of written) {
    assert.equal(readFileSync(join(consumer, file.path), 'utf8'), file.content, file.path);
    assert.ok(ran.text.includes(file.path), `the report never names \`${file.path}\`:\n${ran.text}`);
  }
});

// proves R-SAFE-6
test('init installs an executable push hook and sets the repository hook path', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(statSync(join(consumer, '.githooks', 'pre-push')).mode & 0o111, 'the hook is not executable');
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init refuses a different local hook path without writing files or changing git config', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  gitIn(consumer, 'config', '--local', 'core.hooksPath', '../other-hooks');
  const before = readFileSync(join(consumer, '.git', 'config'));
  const entries = readdirSync(consumer).sort();

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /\.\.\/other-hooks/);
  assert.deepEqual(readdirSync(consumer).sort(), entries, 'init wrote files despite refusing');
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before, 'init changed git config despite refusing');
  assert.equal(gitIn(consumer, 'config', '--show-scope', '--get', 'core.hooksPath').trim(), 'local\t../other-hooks');
});

test('outside a git repository init writes files and explains why it did not set core.hooksPath', async () => {
  const target = temporaryDirectory('rigger-nonrepo-');
  const ran = await init({ target, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(existsSync(join(target, '.githooks', 'pre-push')));
  assert.match(ran.text, /core\.hooksPath/);
  assert.match(ran.text, /not a git repository/);
});

test('init creates a target directory that does not yet exist outside a repository', async () => {
  const target = join(temporaryDirectory('rigger-new-target-'), 'consumer');
  assert.equal(existsSync(target), false);

  const ran = await init({ target, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(existsSync(join(target, CONFIG)));
  assert.ok(existsSync(join(target, '.githooks', 'pre-push')));
  assert.match(ran.text, /did not set core.hooksPath/);
});

test('init recognises git’s nonrepository exit without reading an English diagnostic', async () => {
  const target = temporaryDirectory('rigger-nonrepo-status-');
  const ask = (command, args, options) =>
    args.slice(-2).join(' ') === 'rev-parse --show-toplevel'
      ? { status: 128, timedOut: false, stdout: '', stderr: 'sin repositorio\n' }
      : asked(command, args, options);

  const ran = await init({ target, packageRoot: elsewhere(), ask });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(existsSync(join(target, CONFIG)));
  assert.match(ran.text, /sin repositorio/);
});

test('init refuses a missing target below an existing repository', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const target = join(consumer, 'missing');
  const config = readFileSync(join(consumer, '.git', 'config'));

  const ran = await init({ target, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.ok(ran.text.includes(`inside the repository at ${realpathSync.native(consumer)};`), ran.text);
  assert.equal(existsSync(target), false);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), config);
});

test('init refuses an unsafe repository and reports Git’s own error', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const packageRoot = elsewhere();
  const before = readFileSync(join(consumer, '.git', 'config'));
  const entries = readdirSync(consumer).sort();
  // A runner may trust every directory; command-scope config clears that list for this probe.
  const isolated = {
    GIT_TEST_ASSUME_DIFFERENT_OWNER: '1',
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'safe.directory',
    GIT_CONFIG_VALUE_0: '',
  };
  const former = Object.fromEntries(Object.keys(isolated).map((key) => [key, process.env[key]]));
  Object.assign(process.env, isolated);
  try {
    const git = spawnSync('git', ['-C', consumer, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', env: gitEnvironment() });
    assert.equal(git.status, 128, git.stdout + git.stderr);

    const ran = await init({ target: consumer, packageRoot });

    assert.notEqual(ran.code, 0, ran.text);
    assert.ok(ran.text.includes(git.stderr.trim().split('\n')[0]), ran.text);
    assert.deepEqual(readdirSync(consumer).sort(), entries);
    assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
  } finally {
    for (const [key, value] of Object.entries(former)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('init refuses an invalid .git file inside a repository and reports Git’s error', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const target = join(consumer, 'invalid');
  mkdirSync(target);
  writeFileSync(join(target, '.git'), 'gitdir: missing\n');
  const before = readFileSync(join(consumer, '.git', 'config'));
  const git = spawnSync('git', ['-C', target, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', env: gitEnvironment() });
  assert.equal(git.status, 128, git.stdout + git.stderr);

  const ran = await init({ target, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.ok(ran.text.includes(git.stderr.trim().split('\n')[0]), ran.text);
  assert.deepEqual(readdirSync(target), ['.git']);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
});

test('init refuses a bare repository without writing files or changing Git config', async () => {
  const directory = temporaryDirectory('rigger-bare-init-');
  const source = repositoryAt(join(directory, 'source'), { README: 'first\n' });
  const target = bareCloneInto(source, join(directory, 'bare.git'));
  const before = readFileSync(join(target, 'config'));
  const entries = readdirSync(target).sort();
  const git = spawnSync('git', ['-C', target, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', env: gitEnvironment() });
  assert.equal(git.status, 128, git.stdout + git.stderr);

  const ran = await init({ target, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.ok(ran.text.includes(git.stderr.trim().split('\n')[0]), ran.text);
  assert.deepEqual(readdirSync(target).sort(), entries);
  assert.deepEqual(readFileSync(join(target, 'config')), before);
});

test('init refuses a repository subdirectory, naming the top level and changing nothing', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const target = join(consumer, 'sub');
  mkdirSync(target);
  const before = readFileSync(join(consumer, '.git', 'config'));

  const ran = await init({ target, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.ok(ran.text.includes(`inside the repository at ${realpathSync.native(consumer)};`), ran.text);
  assert.deepEqual(readdirSync(target), []);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
});

test('init preserves an existing push hook and names it as the consumer’s', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  mkdirSync(join(consumer, '.githooks'));
  const hook = join(consumer, '.githooks', 'pre-push');
  const content = '#!/bin/sh\n# ABOUTME: Consumer hook.\nexit 0\n';
  writeFileSync(hook, content);
  chmodSync(hook, 0o755);

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.equal(readFileSync(hook, 'utf8'), content);
  assert.match(ran.text, /\.githooks\/pre-push.*not Rigger.s/s);
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init preserves a dangling push-hook symlink without writing its target', async () => {
  const directory = temporaryDirectory('rigger-dangling-hook-');
  const consumer = repositoryAt(join(directory, 'consumer'));
  const outside = join(directory, 'outside-hook');
  const hooks = join(consumer, '.githooks');
  mkdirSync(hooks);
  const hook = join(hooks, 'pre-push');
  symlinkSync(outside, hook);
  const link = readlinkSync(hook);

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(existsSync(outside), false, 'init wrote through the dangling hook symlink');
  assert.equal(ran.code, 0, ran.text);
  assert.match(ran.text, /\.githooks\/pre-push.*not Rigger.s hook/s);
  assert.match(ran.text, /\.githooks\/pre-push.*not executable; git will not run it/s);
  assert.ok(lstatSync(hook).isSymbolicLink());
  assert.equal(readlinkSync(hook), link);
  assert.ok(existsSync(join(consumer, CONFIG)));
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init preserves a push-hook symlink to an executable file outside the repository', async () => {
  const directory = temporaryDirectory('rigger-external-hook-');
  const consumer = repositoryAt(join(directory, 'consumer'));
  const outside = join(directory, 'outside-hook');
  writeFileSync(outside, 'outside hook stays here\n');
  chmodSync(outside, 0o755);
  const content = readFileSync(outside);
  const mode = statSync(outside).mode & 0o777;
  const hooks = join(consumer, '.githooks');
  mkdirSync(hooks);
  const hook = join(hooks, 'pre-push');
  symlinkSync(outside, hook);
  const link = readlinkSync(hook);

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.deepEqual(readFileSync(outside), content);
  assert.equal(statSync(outside).mode & 0o777, mode);
  assert.equal(ran.code, 0, ran.text);
  assert.match(ran.text, /\.githooks\/pre-push.*not Rigger.s hook/s);
  assert.doesNotMatch(ran.text, /\.githooks\/pre-push.*not executable; git will not run it/s);
  assert.ok(lstatSync(hook).isSymbolicLink());
  assert.equal(readlinkSync(hook), link);
  assert.ok(existsSync(join(consumer, CONFIG)));
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init preserves a push-hook symlink inside the repository and reports its target is not executable', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const tools = join(consumer, 'tools');
  mkdirSync(tools);
  const target = join(tools, 'pre-push');
  writeFileSync(target, '#!/bin/sh\n# ABOUTME: Consumer hook.\nexit 0\n');
  chmodSync(target, 0o644);
  const content = readFileSync(target);
  const hooks = join(consumer, '.githooks');
  mkdirSync(hooks);
  const hook = join(hooks, 'pre-push');
  symlinkSync('../tools/pre-push', hook);
  const link = readlinkSync(hook);

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.match(ran.text, /\.githooks\/pre-push.*not Rigger.s hook/s);
  assert.match(ran.text, /\.githooks\/pre-push.*not executable; git will not run it/s);
  assert.ok(lstatSync(hook).isSymbolicLink());
  assert.equal(readlinkSync(hook), link);
  assert.deepEqual(readFileSync(target), content);
  assert.equal(statSync(target).mode & 0o111, 0);
  assert.ok(existsSync(join(consumer, CONFIG)));
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init refuses a .githooks directory symlink without writing outside the repository', async () => {
  const directory = temporaryDirectory('rigger-external-hooks-');
  const consumer = repositoryAt(join(directory, 'consumer'));
  const outside = join(directory, 'outside-hooks');
  mkdirSync(outside);
  writeFileSync(join(outside, 'marker'), 'keep\n');
  const hooks = join(consumer, '.githooks');
  symlinkSync(outside, hooks);
  const entries = readdirSync(consumer).sort();
  const config = readFileSync(join(consumer, '.git', 'config'));

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.deepEqual(readdirSync(outside), ['marker'], 'init wrote through the hooks directory symlink');
  assert.equal(readFileSync(join(outside, 'marker'), 'utf8'), 'keep\n');
  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /\.githooks.*symlink/i);
  assert.ok(lstatSync(hooks).isSymbolicLink());
  assert.deepEqual(readdirSync(consumer).sort(), entries);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), config);
});

test('init refuses a .githooks symlink into the repository without changing its target or hook config', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const target = join(consumer, 'consumer-hooks');
  mkdirSync(target);
  const marker = join(target, 'marker');
  writeFileSync(marker, 'keep\n');
  const hooks = join(consumer, '.githooks');
  symlinkSync('consumer-hooks', hooks);
  gitIn(consumer, 'config', '--local', 'core.hooksPath', '.githooks');
  const entries = readdirSync(consumer).sort();
  const config = readFileSync(join(consumer, '.git', 'config'));

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.deepEqual(readdirSync(target), ['marker'], 'init wrote through the hooks directory symlink');
  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /\.githooks.*symlink/i);
  assert.ok(lstatSync(hooks).isSymbolicLink());
  assert.equal(readlinkSync(hooks), 'consumer-hooks');
  assert.equal(readFileSync(marker, 'utf8'), 'keep\n');
  assert.deepEqual(readdirSync(consumer).sort(), entries);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), config);
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init refuses a regular .githooks file before writing anything or changing hook config', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const hooks = join(consumer, '.githooks');
  const content = Buffer.from('consumer hooks file\n');
  writeFileSync(hooks, content);
  gitIn(consumer, 'config', '--local', 'core.hooksPath', '.githooks');
  const entries = readdirSync(consumer, { recursive: true }).sort();
  const config = readFileSync(join(consumer, '.git', 'config'));
  let ran;
  let failure;

  try {
    ran = await init({ target: consumer, packageRoot: elsewhere() });
  } catch (error) {
    failure = error;
  }

  assert.deepEqual(readdirSync(consumer, { recursive: true }).sort(), entries, 'init wrote files before refusing the regular .githooks file');
  assert.ifError(failure);
  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /\.githooks.*regular file/i);
  assert.deepEqual(readFileSync(hooks), content);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), config);
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init names an existing nonexecutable push hook that Git will not run', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  mkdirSync(join(consumer, '.githooks'));
  const hook = join(consumer, '.githooks', 'pre-push');
  const content = '#!/bin/sh\n# ABOUTME: Consumer hook.\nexit 0\n';
  writeFileSync(hook, content);
  chmodSync(hook, 0o644);

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.equal(readFileSync(hook, 'utf8'), content);
  assert.equal(statSync(hook).mode & 0o111, 0);
  assert.match(ran.text, /not executable.*git will not run/i);
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});

test('init preserves an absolute core.hooksPath pointing to the target hooks', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const hooks = join(consumer, '.githooks');
  gitIn(consumer, 'config', '--local', 'core.hooksPath', hooks);
  const before = readFileSync(join(consumer, '.git', 'config'));

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(existsSync(join(hooks, 'pre-push')));
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
  assert.equal(gitIn(consumer, 'config', '--local', '--get', 'core.hooksPath').trim(), hooks);
});

test('init refuses each executable hook in the git hook directory before changing files or config', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const hooks = join(gitIn(consumer, 'rev-parse', '--absolute-git-dir').trim(), 'hooks');
  for (const name of ['pre-commit', 'pre-push']) {
    const hook = join(hooks, name);
    writeFileSync(hook, '#!/bin/sh\n# ABOUTME: Existing git hook.\nexit 0\n');
    chmodSync(hook, 0o755);
  }
  const before = readFileSync(join(consumer, '.git', 'config'));
  const entries = readdirSync(consumer).sort();

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /pre-commit/);
  assert.match(ran.text, /pre-push/);
  assert.deepEqual(readdirSync(consumer).sort(), entries);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
});

test('init in a linked worktree sets core.hooksPath in the shared git config', async () => {
  const directory = temporaryDirectory('rigger-linked-init-');
  const consumer = repositoryAt(join(directory, 'main'), { README: 'first\n' });
  gitIn(consumer, 'config', 'extensions.worktreeConfig', 'true');
  const linked = join(directory, 'linked');
  worktreeAt(consumer, linked, 'topic');

  const ran = await init({ target: linked, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  const common = gitIn(linked, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim();
  assert.equal(gitIn(consumer, 'config', '--file', join(common, 'config'), '--get', 'core.hooksPath').trim(), '.githooks');
  assert.ok(existsSync(join(linked, '.githooks', 'pre-push')));
});

test('init in a linked worktree refuses executable hooks in Git’s shared hooks directory', async () => {
  const directory = temporaryDirectory('rigger-linked-hooks-');
  const consumer = repositoryAt(join(directory, 'main'), { README: 'first\n' });
  const linked = worktreeAt(consumer, join(directory, 'linked'), 'topic');
  const hooks = resolve(linked, gitIn(linked, 'rev-parse', '--git-path', 'hooks').trim());
  const privateHooks = join(gitIn(linked, 'rev-parse', '--absolute-git-dir').trim(), 'hooks');
  assert.notEqual(hooks, privateHooks, 'the fixture has no distinct shared hooks directory');
  const marker = join(directory, 'hook-ran');
  const hook = join(hooks, 'pre-commit');
  writeFileSync(hook, `#!/bin/sh\n# ABOUTME: Marks executions of the shared hook.\nprintf 'ran\\n' >> '${marker}'\n`);
  chmodSync(hook, 0o755);
  gitIn(linked, 'commit', '--allow-empty', '-qm', 'before init');
  assert.equal(readFileSync(marker, 'utf8'), 'ran\n', 'Git did not run the shared hook before init');
  const config = readFileSync(join(consumer, '.git', 'config'));
  const entries = readdirSync(linked).sort();

  const ran = await init({ target: linked, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /pre-commit/);
  assert.deepEqual(readdirSync(linked).sort(), entries);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), config);
  gitIn(linked, 'commit', '--allow-empty', '-qm', 'after refusal');
  assert.equal(readFileSync(marker, 'utf8'), 'ran\nran\n', 'init disabled the shared hook');
});

test('init leaves an already correct worktree-scoped hook path unchanged', async () => {
  const directory = temporaryDirectory('rigger-worktree-hook-path-');
  const consumer = repositoryAt(join(directory, 'main'), { README: 'first\n' });
  gitIn(consumer, 'config', 'extensions.worktreeConfig', 'true');
  const linked = worktreeAt(consumer, join(directory, 'linked'), 'topic');
  gitIn(linked, 'config', '--worktree', 'core.hooksPath', '.githooks');
  const worktreeConfig = resolve(linked, gitIn(linked, 'rev-parse', '--git-path', 'config.worktree').trim());
  const beforeWorktree = readFileSync(worktreeConfig);
  const beforeShared = readFileSync(join(consumer, '.git', 'config'));
  assert.equal(gitIn(linked, 'config', '--show-scope', '--get', 'core.hooksPath').trim(), 'worktree\t.githooks');

  const ran = await init({ target: linked, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(existsSync(join(linked, '.githooks', 'pre-push')));
  assert.deepEqual(readFileSync(worktreeConfig), beforeWorktree);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), beforeShared);
  assert.equal(gitIn(linked, 'config', '--show-scope', '--get', 'core.hooksPath').trim(), 'worktree\t.githooks');
});

test('init leaves already disabled Git hooks alone when core.hooksPath is correct', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  gitIn(consumer, 'config', '--local', 'core.hooksPath', '.githooks');
  const hooks = join(gitIn(consumer, 'rev-parse', '--absolute-git-dir').trim(), 'hooks');
  const hook = join(hooks, 'pre-commit');
  writeFileSync(hook, '#!/bin/sh\n# ABOUTME: An existing inactive hook.\nexit 0\n');
  chmodSync(hook, 0o755);
  const config = readFileSync(join(consumer, '.git', 'config'));

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(existsSync(join(consumer, '.githooks', 'pre-push')));
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), config);
  assert.ok(statSync(hook).mode & 0o111);
});

test('init refuses global and system hook paths when no local path is set', async () => {
  for (const scope of ['global', 'system']) {
    const directory = temporaryDirectory(`rigger-${scope}-hooks-`);
    const setting = join(directory, `${scope}.config`);
    const empty = join(directory, 'empty.config');
    writeFileSync(setting, '[core]\n\thooksPath = .githooks\n');
    writeFileSync(empty, '');
    const former = { global: process.env.GIT_CONFIG_GLOBAL, system: process.env.GIT_CONFIG_SYSTEM };
    process.env.GIT_CONFIG_GLOBAL = scope === 'global' ? setting : empty;
    process.env.GIT_CONFIG_SYSTEM = scope === 'system' ? setting : empty;
    try {
      const consumer = repository('https://github.com/acme/widgets.git');
      const before = readFileSync(join(consumer, '.git', 'config'));
      const entries = readdirSync(consumer).sort();
      assert.equal(gitIn(consumer, 'config', '--show-scope', '--get', 'core.hooksPath').trim(), `${scope}\t.githooks`);

      const ran = await init({ target: consumer, packageRoot: elsewhere() });

      assert.notEqual(ran.code, 0, ran.text);
      assert.match(ran.text, new RegExp(`${scope}.*\\.githooks`));
      assert.deepEqual(readdirSync(consumer).sort(), entries);
      assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
    } finally {
      if (former.global === undefined) delete process.env.GIT_CONFIG_GLOBAL;
      else process.env.GIT_CONFIG_GLOBAL = former.global;
      if (former.system === undefined) delete process.env.GIT_CONFIG_SYSTEM;
      else process.env.GIT_CONFIG_SYSTEM = former.system;
    }
  }
});

test('init refuses a hook path supplied by an included config', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const included = join(temporaryDirectory('rigger-included-hooks-'), 'hooks.config');
  writeFileSync(included, '[core]\n\thooksPath = included-hooks\n');
  gitIn(consumer, 'config', '--local', 'include.path', included);
  const before = readFileSync(join(consumer, '.git', 'config'));
  const entries = readdirSync(consumer).sort();

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /included-hooks/);
  assert.deepEqual(readdirSync(consumer).sort(), entries);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
});

test('init preserves a local .githooks setting', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  gitIn(consumer, 'config', '--local', 'core.hooksPath', '.githooks');
  const before = readFileSync(join(consumer, '.git', 'config'));

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), before);
  assert.ok(existsSync(join(consumer, '.githooks', 'pre-push')));
});

test('init makes the installed hook executable even when its template is not', async () => {
  const templates = join(temporaryDirectory('rigger-hook-template-'), 'templates');
  cpSync(TEMPLATES, templates, { recursive: true });
  chmodSync(join(templates, 'githooks', 'pre-push'), 0o644);
  const consumer = repository('https://github.com/acme/widgets.git');

  const ran = await init({ target: consumer, packageRoot: elsewhere(), templates });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(statSync(join(consumer, '.githooks', 'pre-push')).mode & 0o111);
});

test('a second init leaves the planned file tree and hook config unchanged', async () => {
  const consumer = repository('https://github.com/acme/widgets.git');
  const first = await init({ target: consumer, packageRoot: elsewhere() });
  assert.equal(first.code, 0, first.text);
  const files = plan({ repo: 'acme/widgets' });
  const snapshot = () => files.map(({ path }) => ({ path, content: readFileSync(join(consumer, path)), mode: statSync(join(consumer, path)).mode & 0o777 }));
  const before = snapshot();
  const config = readFileSync(join(consumer, '.git', 'config'));

  const second = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(second.code, 0, second.text);
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(readFileSync(join(consumer, '.git', 'config')), config);
  assert.match(second.text, /\.githooks\/pre-push.*matches Rigger.s hook/s);
  assert.doesNotMatch(second.text, /\.githooks\/pre-push.*not Rigger.s hook/s);
});

test('a push to the default branch runs the forked hook and is refused', async () => {
  const directory = temporaryDirectory('rigger-hook-push-');
  const source = repositoryAt(join(directory, 'source'), { README: 'first\n' });
  gitIn(source, 'branch', '-M', 'main');
  const origin = bareCloneInto(source, join(directory, 'origin.git'));
  const consumer = cloneInto(origin, join(directory, 'consumer'));
  const ran = await init({ target: consumer, packageRoot: elsewhere() });
  assert.equal(ran.code, 0, ran.text);
  gitIn(consumer, 'commit', '--allow-empty', '-qm', 'candidate');
  const before = gitIn(origin, 'rev-parse', 'refs/heads/main').trim();

  const push = spawnSync('git', ['-C', consumer, 'push', 'origin', 'main'], { encoding: 'utf8', env: gitEnvironment() });

  assert.notEqual(push.status, 0, push.stdout + push.stderr);
  assert.match(push.stderr, /push to the default branch main is not allowed/);
  assert.equal(gitIn(origin, 'rev-parse', 'refs/heads/main').trim(), before);
});

test('init names the board number as the one thing it left for the consumer, and only where it wrote the config', async () => {
  // `init` fills `repo` and can fill nothing else, so naming a board is the one thing a consumer
  // has to do before anything runs. The defect this catches is the silent hand-off: a config
  // written with a name where the number belongs, a report that never mentions it, and a first
  // `doctor` refusing a field its owner never knew was theirs.
  //
  // The second run is the other half. It wrote no config, so the file it would have said this
  // about is the consumer's own by then, and repeating it would be a claim about a file `init`
  // did not read.
  const consumer = repository('https://github.com/acme/widgets.git');

  const first = await init({ target: consumer, packageRoot: elsewhere() });
  const second = await init({ target: consumer, packageRoot: elsewhere() });

  assert.match(first.text, /`board\.project`/);
  assert.match(first.text, /PROJECT_NUMBER/);
  assert.doesNotMatch(second.text, /PROJECT_NUMBER/);
});

/**
 * What `init` would write into this repository, asking git for the name it goes by and this
 * repository's own config for the board it works.
 *
 * Two values the template ships as names, and they are asked for differently because they are
 * known differently. Git owns what `origin` points at, so it is asked. A board number is owned by
 * GitHub and named by no remote, so this repository answers it in its config the way any consumer
 * does, and the number is read back from there — which is what makes it an intended difference
 * from the template rather than a divergence, and is the whole of what this reads that file for.
 *
 * So nothing here says the number is the right one: no offline check can, and `doctor` is what
 * will ask GitHub. What is asserted is that this repository has answered it at all, because a
 * checkout still holding the name would otherwise compare clean against the template.
 */
async function forThisRepository() {
  const repo = await slugOf(root);
  assert.ok(repo, 'this checkout has no `origin` remote, so there is no repository name to compare against');
  assert.notEqual(
    riggerConfig.board.project,
    PLACEHOLDER.project,
    `this repository's \`${CONFIG}\` still holds \`${PLACEHOLDER.project}\`, so it names no board of its own`,
  );
  return plan({ repo, project: riggerConfig.board.project }).filter(({ path }) => path !== CONFIG && !path.startsWith('.githooks/') && path !== '.codex/config.toml');
}

/** The complete plan, including shipped files whose repository copies deliberately differ. */
async function shippedToThisRepository() {
  return plan({ repo: await slugOf(root), project: riggerConfig.board.project });
}

test('the repository comparison covers the full init plan except hooks, its local config and its Codex declaration', async () => {
  const repo = await slugOf(root);
  const all = plan({ repo, project: riggerConfig.board.project });
  const compared = await forThisRepository();
  const omitted = all.filter((file) => !compared.some((held) => held.path === file.path)).map(({ path }) => path).sort();
  assert.deepEqual(omitted, ['.codex/config.toml', '.githooks/pre-push', CONFIG]);
  assert.deepEqual(compared.map(({ path }) => path), all.filter(({ path }) => path !== CONFIG && !path.startsWith('.githooks/') && path !== '.codex/config.toml').map(({ path }) => path));
});

test('one changed byte in a planned .claude asset is named as a divergence', async () => {
  const files = await forThisRepository();
  const copy = repositoryIn('rigger-comparison-', Object.fromEntries(files.map(({ path, content }) => [path, content])));
  assert.deepEqual(divergences(copy, files), []);
  const asset = '.claude/agents/engineer.md';
  assert.ok(files.some(({ path }) => path === asset), `${asset} is not in the comparison`);
  const path = join(copy, asset);
  const original = readFileSync(path, 'utf8');
  assert.notEqual(original[0], '!');
  writeFileSync(path, `!${original.slice(1)}`);
  assert.deepEqual(divergences(copy, files), [
    `\`${asset}\` is not what \`init\` would write here. Templates are the source and these are the fork, so the two move together or not at all.`,
  ]);
});

test('the planned starter config is the template with only repo and board number filled', () => {
  const template = readFileSync(join(TEMPLATES, CONFIG), 'utf8');
  assert.equal(template.split("'OWNER/REPOSITORY'").length, 2);
  assert.equal(template.split("'PROJECT_NUMBER'").length, 2);
  const expected = template.replace("'OWNER/REPOSITORY'", "'acme/widgets'").replace("'PROJECT_NUMBER'", '12');
  assert.equal(planned(plan({ repo: 'acme/widgets', project: 12 }), CONFIG).content, expected);
});

/** The controlled origin read remains under the stand-in; hook checks ask real git through L0. */
const originOnly = (originAsk) => (command, args, options) =>
  args.slice(-3).join(' ') === 'remote get-url origin'
    ? originAsk(command, args, options)
    : asked(GIT, args, options);

test('this repository holds exactly what init produces for it, and nothing else', async () => {
  // `templates/` is the source and this repository's own assets are what `init` forked from it,
  // so the two are one artifact rather than two copies, and this is what refuses a divergence.
  // The defect it catches is the ordinary one: a role prompt, a skill or a hook edited under
  // `.claude/` and not in the template it came from, or the other way about, after which Rigger
  // ships one thing and builds itself with another.
  //
  // Read rather than run. `init` against this checkout is what `R-SAFE-5` forbids, and it is not
  // needed: `plan` answers what `init` would write without writing it.
  const files = await forThisRepository();

  assert.ok(files.length > 0, 'nothing is planned, so this compares nothing');
  assert.deepEqual(divergences(root, files, await shippedToThisRepository()), []);
});

test('Rigger settings allow the measured maker edit and judge comment, and no other additions', () => {
  const settings = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));

  assert.deepEqual(settings.permissions.allow, [
    'Bash(git status:*)',
    'Bash(git diff:*)',
    'Bash(git log:*)',
    'Bash(git fetch:*)',
    'Bash(git add:*)',
    'Bash(git commit:*)',
    'Bash(git push:*)',
    'Bash(npm test:*)',
    'Bash(npm run:*)',
    'Bash(node:*)',
    'Bash(sw_vers:*)',
    'Bash(gh issue create:*)',
    'Bash(gh issue view:*)',
    'Bash(gh pr create:*)',
    'Bash(gh pr diff:*)',
    'Bash(gh pr view:*)',
    'Bash(gh pr comment:*)',
    'Bash(gh pr edit:*)',
    'Edit(./**)',
  ]);
});

test('a file under .claude that this repository does not hold is nobody\'s asset', async () => {
  // `.claude/settings.local.json` is written by Claude Code when a permission is approved for
  // the project, and it is nobody's template. The defect this catches is the check above reading
  // the directory rather than asking git: that file would red the suite, and a red suite is a
  // commit and a push refused by `.githooks/pre-commit`, blaming a drift that does not exist.
  //
  // No ignore rule can be the answer, because a directory walk never consults one. The answer is
  // that git decides what this repository holds, and the premise is asserted before the claim.
  const local = join(root, '.claude', 'settings.local.json');
  const ours = !existsSync(local);
  try {
    if (ours) writeFileSync(local, '{\n  "permissions": { "allow": [] }\n}\n');
    assert.ok(existsSync(local), 'the file is not there, so this proves nothing about it');
    assert.ok(
      !heldUnder(root, '.claude').includes('.claude/settings.local.json'),
      'git holds that file after all, so it is an asset and wants a template',
    );

    assert.deepEqual(divergences(root, await forThisRepository(), await shippedToThisRepository()), []);
  } finally {
    if (ours) rmSync(local, { force: true });
  }
});

test('an asset a repository holds with no template behind it is still found', async () => {
  // The other half of the fix: asking git rather than walking must not cost the reverse
  // direction its bite. Measured against a scratch repository rather than this one, so nothing
  // here is mutated — `init` forks into it, git is given the result to hold, and then the two
  // divergences that only the index can show are introduced.
  const consumer = repository('https://github.com/acme/widgets.git');
  const files = plan({ repo: 'acme/widgets' });
  await init({ target: consumer, packageRoot: elsewhere() });
  gitIn(consumer, 'add', '-A');
  assert.deepEqual(divergences(consumer, files), []);

  writeFileSync(join(consumer, '.claude', 'agents', 'stray.md'), 'ABOUTME: an agent with no template\n');
  writeFileSync(join(consumer, '.claude', 'skills', 'tdd', 'SKILL.md'), 'ABOUTME: edited here alone\n');
  gitIn(consumer, 'add', '-A');

  assert.deepEqual(divergences(consumer, files).sort(), [
    '`.claude/agents/stray.md` is an asset no template ships, so `init` would not produce it. '
      + 'Templates are the source and these are the fork, so the two move together or not at all.',
    '`.claude/skills/tdd/SKILL.md` is not what `init` would write here. '
      + 'Templates are the source and these are the fork, so the two move together or not at all.',
  ].sort());
});

test('the config init writes is accepted once the consumer names its board, and refused until then', async () => {
  // The whole chain, end to end: the template read off disk, `repo` filled in from git, the file
  // written, imported as the module a consumer's Rigger would import, and read by the validator
  // that refuses anything Rigger does not offer. Two defects, one either side of the board
  // number. A starter config refused for anything else is a consumer's first command answering
  // with a list of refusals. A starter config accepted while it still carries a board number
  // nobody chose is worse, because `init` can read a board number from nowhere: the consumer
  // would get an engine working whatever board that number named in their account.
  //
  // `PROJECT_NUMBER` is written out here rather than read from the table the validator uses, so
  // this fails if the template and that table ever name different placeholders.
  const consumer = repository('https://github.com/acme/widgets.git');
  await init({ target: consumer, packageRoot: elsewhere() });

  const written = (await import(pathToFileURL(join(consumer, CONFIG)))).default;

  assert.equal(written.repo, 'acme/widgets');
  assert.equal(written.board.project, 'PROJECT_NUMBER');
  const refusals = validate(written);
  assert.equal(refusals.length, 1, `expected the board number alone to be refused, got: ${refusals.join('; ') || 'none'}`);
  assert.match(refusals[0], /`board\.project`.*`PROJECT_NUMBER`/);
  // Answering it is the whole of what it takes, so nothing else in the starter config is refused.
  assert.deepEqual(validate({ ...written, board: { ...written.board, project: 12 } }), []);
});

/**
 * An installed copy of this package, holding what an install would have of it and nothing else.
 *
 * `.claude/` is deliberately not among the three things copied, so an asset that arrived in the
 * consumer's repository cannot have come from there: what `init` reads is `templates/`, and this
 * is the only way to show it rather than argue it (`R-SAFE-6`). It is also how the command gets
 * exercised from outside this checkout, which is the arrangement `R-SAFE-5` asks for.
 */
function installed() {
  const dir = temporaryDirectory('rigger-package-');
  for (const part of ['package.json', 'src', 'templates']) {
    cpSync(join(root, part), join(dir, part), { recursive: true });
  }
  // An install holds the package's runtime dependencies too, which this checkout's install holds.
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  assert.ok(!existsSync(join(dir, '.claude')), 'the installed copy carries a `.claude/` after all');
  return dir;
}

/** What the command prints and exits with, run from an installed copy against a repository. */
function rigger(from, target, ...args) {
  const bin = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8')).bin.rigger;
  const ran = spawnSync(process.execPath, [join(from, bin), ...args], { cwd: target, encoding: 'utf8' });
  assert.equal(ran.error, undefined);
  return { out: ran.stdout, err: ran.stderr, code: ran.status };
}

// proves R-SAFE-6
test('the command forks the assets into the repository it is run in, from the package alone', () => {
  // This is the wiring test: the real bin, the real arguments, a real repository, and a package
  // that holds only what an install holds. The defects it catches are `init` still answering
  // `not yet implemented`, a verb wired to something that writes nowhere, and an asset read out
  // of the package's own `.claude/` — which there is none of here, so it could not be.
  const from = installed();
  const consumer = repository('https://github.com/acme/widgets.git');

  const ran = rigger(from, consumer, 'init');

  assert.equal(ran.code, 0, `${ran.out}${ran.err}`);
  assert.doesNotMatch(ran.out + ran.err, /not yet implemented/);
  // One of each thing the card asks to be forked, read from `FORKED` rather than from the plan,
  // because a loop over the plan would pass on an empty one.
  for (const path of FORKED) {
    assert.ok(existsSync(join(consumer, path)), `\`${path}\` is not in the repository the command ran in`);
  }
  for (const file of plan({ repo: 'acme/widgets' })) {
    assert.equal(readFileSync(join(consumer, file.path), 'utf8'), file.content, file.path);
  }
});

// proves R-SAFE-1
test('the installed init bin keeps credential userinfo out of stdout and stderr', () => {
  const secret = 's3cret-token';
  const userinfo = `user:${secret}`;
  const consumer = repository(`https://${userinfo}@github.com/acme/widgets.git`);
  const install = installFromTarball(root, temporaryDirectory('rigger-init-bin-'));
  assert.ok(!consumer.includes(secret), 'the target path overlaps the credential fixture');

  const ran = spawnSync(install.rigger, ['init'], {
    cwd: consumer, encoding: 'utf8', env: { ...process.env, PATH: install.path },
  });

  assert.equal(ran.error, undefined, 'the installed bin did not start');
  assert.equal(ran.status, 0, 'the installed bin failed');
  assert.ok(!ran.stdout.includes(userinfo) && !ran.stdout.includes(secret), 'stdout contains credential material');
  assert.ok(!ran.stderr.includes(userinfo) && !ran.stderr.includes(secret), 'stderr contains credential material');
  assert.ok(readFileSync(join(consumer, CONFIG), 'utf8').includes("repo: 'acme/widgets'"), 'the config lacks the expected repo');
});

test('a second run leaves an edited template alone, and names everything it skipped', async () => {
  // Measured by running it twice with an edit in between rather than argued from the code. The
  // defect this catches is the fork a consumer cannot trust: `init` run again — by a person, or
  // by a later card's provisioning step — overwriting a role prompt that repository had made its
  // own. Silence would be nearly as bad, so the report has to name each file it left.
  const consumer = repository('https://github.com/acme/widgets.git');
  const files = plan({ repo: 'acme/widgets' });
  const first = await init({ target: consumer, packageRoot: elsewhere() });
  assert.match(first.text, new RegExp(`wrote ${files.length} of ${files.length} files`));

  const ours = '.claude/agents/engineer.md';
  const edited = 'ABOUTME: this repository has made this prompt its own.\n';
  writeFileSync(join(consumer, ours), edited);
  const before = files.map((file) => readFileSync(join(consumer, file.path), 'utf8'));

  const second = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(readFileSync(join(consumer, ours), 'utf8'), edited);
  assert.equal(second.code, 0, second.text);
  assert.match(second.text, new RegExp(`wrote 0 of ${files.length} files`));
  // Read back against what was on disk before the second run, so the skip is shown to be the
  // rule rather than a special case for the one file that was edited.
  files.forEach((file, index) => {
    assert.equal(readFileSync(join(consumer, file.path), 'utf8'), before[index], file.path);
    assert.ok(second.text.includes(file.path), `the second run never names \`${file.path}\`:\n${second.text}`);
  });
});

/**
 * Runs `init` against `target`, as the package at `packageRoot`, with a recording `git` stand-in
 * first on PATH, and asserts it refuses naming `R-SAFE-5`, sends git nothing, and leaves
 * `git status --porcelain --ignored` in the package's tree as it found it.
 */
async function refusesSourceTree(t, target, packageRoot) {
  const directory = holding(t);
  gitRecording(directory);
  const before = gitIn(packageRoot, 'status', '--porcelain', '--ignored');

  const ran = await withFirstOnPath(directory, () => init({ target, packageRoot }));

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /`R-SAFE-5`/, ran.text);
  assert.deepEqual(gitCalls(directory), [], ran.text);
  assert.equal(gitIn(packageRoot, 'status', '--porcelain', '--ignored'), before, ran.text);
}

// proves R-SAFE-5
test('given a target that is the running package\'s source tree, init exits non-zero naming R-SAFE-5, asks git nothing, and leaves the tree\'s git status as it was', async (t) => {
  const packageRoot = repositoryIn('rigger-package-root-', { 'package.json': '{}\n' });
  await refusesSourceTree(t, packageRoot, packageRoot);
});

test('given a target in a subdirectory of the running package\'s source tree, init exits non-zero naming R-SAFE-5, asks git nothing, and leaves the tree\'s git status as it was', async (t) => {
  const packageRoot = repositoryIn('rigger-package-root-', { 'package.json': '{}\n', 'docs/a.md': 'a\n' });
  await refusesSourceTree(t, join(packageRoot, 'docs'), packageRoot);
});

test('given a running package installed under the target\'s node_modules, init exits non-zero naming R-SAFE-5, asks git nothing, and leaves the package\'s git status as it was', async (t) => {
  const target = repository('https://github.com/acme/widgets.git');
  const packageRoot = repositoryAt(join(target, 'node_modules', '@williacj', 'rigger'), { 'package.json': '{}\n' });
  await refusesSourceTree(t, target, packageRoot);
  assert.equal(existsSync(join(target, CONFIG)), false, 'init wrote its config into the target');
});

/** The `L0` events the stream under `<target>/.rigger` holds for the process `pid`, by event name. */
const killsOf = (target, pid) => readEvents(join(target, STATE)).filter((event) => event.layer === 'L0' && event.pid === pid).map((event) => event.event);

/** The one child the stand-in in `directory` left, asserted to be there. */
function leftChild(directory) {
  const children = childrenIn(directory);
  assert.equal(children.length, 1, 'the stand-in left no child, so this proves nothing');
  return children[0];
}

// proves R-STATE-7, R-STATE-12
test('given a git stand-in for init\'s origin read that leaves a child alive and prints the remote, init writes the config it writes for one that leaves none, the child is dead when init returns, and its kill is in the stream under the target', async (t) => {
  const [leaving, quiet] = [holding(t), holding(t)];
  gitLeavingChild(leaving);
  gitRecording(quiet);
  const [left, alone] = [repository('https://github.com/acme/widgets.git'), repository('https://github.com/acme/widgets.git')];

  const packageRoot = elsewhere();
  const ranLeft = await withFirstOnPath(leaving, () => init({ target: left, packageRoot, ask: originOnly(asked) }));
  const ranAlone = await withFirstOnPath(quiet, () => init({ target: alone, packageRoot, ask: originOnly(asked) }));

  assert.equal(ranLeft.code, 0, ranLeft.text);
  assert.deepEqual(gitCalls(quiet), [`-C ${alone} remote get-url origin`], 'the quiet stand-in was not asked, so the configs compare nothing');
  assert.match(readFileSync(join(alone, CONFIG), 'utf8'), /repo: 'acme\/widgets'/);
  assert.equal(readFileSync(join(left, CONFIG), 'utf8'), readFileSync(join(alone, CONFIG), 'utf8'));
  const child = leftChild(leaving);
  assert.equal(await gone(child, 0), true, `child ${child} is alive`);
  assert.deepEqual(killsOf(left, child), ['survivor.killed']);
});

// proves R-STATE-12
test('given init run in a subdirectory of a repository, with a git stand-in for its origin read that leaves a child alive, the kill is in the stream under the target, and nothing is written under the repository\'s own .rigger', async (t) => {
  const directory = holding(t);
  gitLeavingChild(directory);
  const outer = repository('https://github.com/acme/widgets.git');
  const target = join(outer, 'sub');
  mkdirSync(target);

  const packageRoot = elsewhere();
  const ran = await withFirstOnPath(directory, () => init({ target, packageRoot, ask: originOnly(asked) }));

  assert.notEqual(ran.code, 0, ran.text);
  assert.ok(ran.text.includes(`inside the repository at ${realpathSync.native(outer)};`), ran.text);
  assert.deepEqual(killsOf(target, leftChild(directory)), ['survivor.killed']);
  assert.equal(existsSync(join(outer, STATE)), false, `init wrote under ${join(outer, STATE)}`);
});

// proves R-STATE-12
test('given a git stand-in for init\'s origin read that leaves a child alive and then fails, the kill is in the stream under the target', async (t) => {
  const directory = holding(t);
  fixture(directory, 'git', [leave(TAIL, 'child-$$'), 'exit 1'].join('\n'));
  const target = repository('https://github.com/acme/widgets.git');

  const packageRoot = elsewhere();
  const ran = await withFirstOnPath(directory, () => init({ target, packageRoot, ask: originOnly(asked) }));

  assert.equal(ran.code, 0, ran.text);
  assert.deepEqual(killsOf(target, leftChild(directory)), ['survivor.killed']);
});

// proves R-STATE-8
test('given a git stand-in for init\'s origin read that never exits, the read settles, init reports that the timeout ended it, no process of its group is alive, and each kill is in the stream under the target', async (t) => {
  const directory = holding(t);
  gitHanging(directory);
  const target = repository('https://github.com/acme/widgets.git');

  const packageRoot = elsewhere();
  const ran = await withFirstOnPath(directory, () => init({ target, packageRoot, timeout: OUTLIVED, ask: originOnly(asked) }));

  ready(directory);
  assert.match(ran.text, new RegExp(`timeout of ${OUTLIVED} ms ended \`git `), ran.text);
  const group = Number(read(directory, 'git.pid'));
  assert.equal(alive(-group), false, `a process of group ${group} is alive`);
  for (const pid of [group, leftChild(directory)]) assert.deepEqual(killsOf(target, pid), ['timeout.killed'], `process ${pid}`);
});

// proves R-STATE-8
test('given the origin stand-in loses its tail after readiness, its shell still waits for init to time it out', async (t) => {
  const directory = holding(t);
  gitHanging(directory);
  const script = join(directory, 'git');
  const body = readFileSync(script, 'utf8');
  assert.ok(body.includes('\nwait\n'));
  writeFileSync(script, body.replace('\nwait\n', '\n: > "$here/wait-start"\nwait\nstatus=$?\necho "$status" > "$here/wait-status"\n'));
  const target = repository('https://github.com/acme/widgets.git');
  const packageRoot = elsewhere();
  const trace = [];
  const note = (event, fields = {}) => trace.push({ at: Date.now(), event, ...fields });
  const schedule = globalThis.setTimeout;
  const cancel = globalThis.clearTimeout;
  const signal = process.kill.bind(process);
  const emit = ChildProcess.prototype.emit;
  const timers = new Map();
  globalThis.setTimeout = (callback, delay, ...args) => {
    const armed = Date.now();
    const timer = schedule(() => {
      if (delay === OUTLIVED) note('timer.callback', { deadline: armed + delay });
      callback(...args);
    }, delay);
    if (delay === OUTLIVED) { timers.set(timer, armed + delay); note('timer.arm', { deadline: armed + delay }); }
    return timer;
  };
  globalThis.clearTimeout = (timer) => {
    if (timers.has(timer)) note('timer.cancel', { deadline: timers.get(timer) });
    return cancel(timer);
  };
  process.kill = (pid, name) => {
    if (name !== 0) {
      const group = -pid;
      const tailFile = join(directory, `child-${group}.pid`);
      const tail = pid < 0 && existsSync(tailFile) ? Number(read(directory, `child-${group}.pid`)) : null;
      const members = tail === null ? 'unknown' : spawnSync('/bin/ps', ['-p', `${group},${tail}`, '-o', 'pid=,stat=,xstat='], { encoding: 'utf8' }).stdout.trim();
      note('kill.attempt', { pid, name, tail, members });
    }
    const result = signal(pid, name);
    if (name !== 0) note('kill.sent', { pid, name });
    return result;
  };
  ChildProcess.prototype.emit = function (event, ...args) {
    if (event === 'spawn' || event === 'exit') note('process.' + event, { pid: this.pid, args });
    return emit.call(this, event, ...args);
  };

  const originAsk = async (command, args, options) => {
    note('origin.ask');
    const answer = asked(command, args, options);
    await until(() => existsSync(join(directory, 'wait-start')), t);
    const child = leftChild(directory);
    assert.equal(alive(child), true, `tail ${child} ended before this test could signal it`);
    process.kill(child, 'SIGKILL');
    const result = await answer;
    note('origin.result', { status: result.status, timedOut: result.timedOut });
    t.diagnostic(JSON.stringify({ tail: child, endedBy: 'test SIGKILL', shellStatus: result.status, timedOut: result.timedOut }));
    return result;
  };
  let ran;
  try {
    ran = await withFirstOnPath(directory, () => init({ target, packageRoot, timeout: OUTLIVED, ask: originOnly(originAsk) }));
  } finally {
    globalThis.setTimeout = schedule;
    globalThis.clearTimeout = cancel;
    process.kill = signal;
    ChildProcess.prototype.emit = emit;
    for (const file of ['git.pid', 'ready', 'wait-start', 'wait-status']) {
      const path = join(directory, file);
      note('marker.' + file, existsSync(path) ? { created: statSync(path).birthtimeMs, value: file.endsWith('pid') || file.endsWith('status') ? read(directory, file).trim() : undefined } : { observed: 'unknown' });
    }
    t.diagnostic('C623_FORCE ' + JSON.stringify(trace));
  }

  assert.match(ran.text, new RegExp(`timeout of ${OUTLIVED} ms ended \`git `), ran.text);
  const group = Number(read(directory, 'git.pid'));
  assert.equal(alive(-group), false, `a process of group ${group} is alive`);
  assert.deepEqual(killsOf(target, group), ['timeout.killed']);
});

/** A test-only origin read with a controlled timer and process-table pause. */
async function cellOrigin(t, cell, { exitBeforeKill } = {}) {
  const [ending, childKind, readiness] = cell.split('-');
  const directory = holding(t);
  gitHanging(directory);
  const shell = join(directory, 'git');
  const original = readFileSync(shell, 'utf8');
  const fifo = (name) => {
    const path = join(directory, name);
    assert.equal(spawnSync('/usr/bin/mkfifo', [path]).status, 0);
    return path;
  };
  const flow = childKind === 'D0' || childKind === 'D1' ? fifo('flow') : undefined;
  const readyGate = readiness !== 'R0a' ? fifo('ready-gate') : undefined;
  const shellGate = ending === 'C3' && childKind === 'D3' && readiness !== 'R1' ? fifo('shell-gate') : undefined;
  const psGate = ending === 'C3' || ((ending === 'C1' || ending === 'C4' || ending === 'C6') && readiness === 'R1') ? fifo('ps-gate') : undefined;
  const controlGate = ending === 'C4' ? fifo('control-gate') : undefined;
  const command = {
    D0: '/usr/bin/tail -n +1 "$here/flow"',
    D1: '/usr/bin/tail -n +1 "$here/flow" "$here/missing"',
    D2: TAIL,
    D3: '/no/such/rigger-tail',
    D4: TAIL,
    F: TAIL,
  }[childKind];
  // Copied own-exit fixtures need a known empty origin answer, not tail's file headers.
  const originCommand = exitBeforeKill !== undefined ? command + ' > /dev/null' : command;
  let body = original.replace(TAIL, originCommand);
  if (exitBeforeKill !== undefined) body = body.replace('read answer < "$here/git-hold"', 'exit ' + exitBeforeKill);
  if (readyGate) body = body.replace(': > "$here/ready"', 'read gate < "$here/ready-gate"\n: > "$here/ready"');
  if (shellGate) body = body.replace(': > "$here/ready"', ': > "$here/ready"\nread gate < "$here/shell-gate"');
  body = childKind === 'D4'
    ? body.replace('\nwait\n', '\n: > "$here/wait-start"\nwait\n')
    : body.replace('\nwait\n', () => '\n: > "$here/wait-start"\nwait "$(/bin/cat "$here/child-$$.pid")"\necho "$?" > "$here/child-status"\nwait\necho "$?" > "$here/wait-status"\n');
  if (controlGate) body = body.replace('echo "$?" > "$here/wait-status"', 'echo "$?" > "$here/wait-status"\nread gate < "$here/control-gate"');
  writeFileSync(shell, body);
  const ps = psGate === undefined ? undefined : fixture(directory, 'ps-gate-command', [
    'case " $* " in',
    '  *" -g "*) if [ ! -f "$here/ps-asked" ]; then : > "$here/ps-asked"; read gate < "$here/ps-gate"; fi ;;',
    'esac',
    'exec /bin/ps "$@"',
  ].join('\n'));
  if (ending === 'C6') rmSync(join(directory, 'hold'));
  if (ending === 'C7') {
    const exitLine = 'echo "$?" > "$here/wait-status"';
    const script = readFileSync(shell, 'utf8');
    writeFileSync(shell, script.replace(exitLine, exitLine + '\nexit 7'));
  }
  const target = repository('https://github.com/acme/widgets.git');
  const packageRoot = elsewhere();
  const timeout = readiness === 'R0b' ? 1 : OUTLIVED;
  const timeline = [];
  const note = (event, detail = {}) => timeline.push({ at: Date.now(), event, ...detail });
  const schedule = globalThis.setTimeout;
  const cancel = globalThis.clearTimeout;
  const signal = process.kill.bind(process);
  const emit = ChildProcess.prototype.emit;
  const timer = { callback: undefined, deadline: undefined, cancelled: false, fired: false };
  let timerHandle;
  let originPid;
  let observedExit;
  let exitBeforeContainment;
  globalThis.setTimeout = (callback, delay, ...args) => {
    if (delay !== timeout || timer.deadline !== undefined) return schedule(callback, delay, ...args);
    timer.deadline = Date.now() + delay;
    note('timer.arm', { deadline: timer.deadline });
    const fire = () => { if (Date.now() < timer.deadline) return setImmediate(fire); timer.fired = true; note('timer.callback'); callback(...args); };
    if (readiness === 'R0b') { timer.callback = fire; timerHandle = { unref() {} }; return timerHandle; }
    timerHandle = schedule(fire, delay);
    return timerHandle;
  };
  globalThis.clearTimeout = (handle) => {
    if (handle === timerHandle) { timer.cancelled = true; note('timer.cancel'); }
    return cancel(handle);
  };
  process.kill = (pid, name) => {
    if (name !== 0 && pid === -originPid) {
      const group = -pid;
      const childFile = join(directory, `child-${group}.pid`);
      const member = pid < 0 && existsSync(childFile) ? Number(read(directory, `child-${group}.pid`)) : undefined;
      const members = member === undefined ? 'unknown' : spawnSync('/bin/ps', ['-p', `${group},${member}`, '-o', 'pid=,stat='], { encoding: 'utf8' }).stdout.trim();
      note('signal.attempt', { pid, name, member, members });
    }
    const result = signal(pid, name);
    if (name !== 0 && pid === -originPid) note('signal.sent', { pid, name });
    return result;
  };
  ChildProcess.prototype.emit = function (event, ...args) {
    if (event === 'spawn' && this.spawnfile === 'git' && originPid === undefined) originPid = this.pid;
    if (event === 'exit' && this.pid === originPid) observedExit = { code: args[0], signal: args[1] };
    if ((event === 'spawn' || event === 'exit') && this.pid === originPid) note('shell.' + event, { pid: this.pid, args });
    return emit.call(this, event, ...args);
  };
  const status = async (commandName, args, options) => {
    if (ps === undefined) return asked(commandName, args, options);
    const result = await runCommand({ command: commandName, args, cwd: process.cwd(), env: gitEnvironment(), timeout: options.timeout, emitter: options.emitter, host: { ...realHost, ps } });
    if (exitBeforeKill !== undefined) note('origin.raw', { exit: result.exit, timedOut: result.timedOut, stdoutBase64: result.stdout.toString('base64'), stderrBase64: result.stderr.toString('base64') });
    return { status: result.exit, timedOut: result.timedOut, stdout: result.stdout.toString('utf8'), stderr: result.stderr.toString('utf8') };
  };
  const originAsk = async (commandName, args, options) => {
    note('origin.ask');
    const answer = status(commandName, args, options);
    if (readiness === 'R0b') {
      await until(() => timer.deadline !== undefined && Date.now() > timer.deadline, t);
      note('nominal.deadline');
    }
    if (readiness === 'R1') await until(() => timer.fired && existsSync(join(directory, 'ps-asked')), t);
    if (readyGate) writeFileSync(readyGate, 'x');
    await until(() => existsSync(join(directory, 'ready')), t);
    note('marker.ready', { created: statSync(join(directory, 'ready')).birthtimeMs });
    const child = leftChild(directory);
    note('background', { child, image: spawnSync('/bin/ps', ['-p', String(child), '-o', 'ucomm=,stat='], { encoding: 'utf8' }).stdout.trim() });
    if (readiness === 'R0b' && (ending === 'C1' || ending === 'C3')) timer.callback();
    if (ending === 'C3' || ((ending === 'C1' || ending === 'C6') && readiness === 'R1')) { await until(() => existsSync(join(directory, 'ps-asked')), t); note('ps.asked', { created: statSync(join(directory, 'ps-asked')).birthtimeMs }); }
    if (shellGate) writeFileSync(shellGate, 'x');
    if (flow) writeFileSync(flow, 'x\n');
    else if (childKind === 'D2') { note('test.signal', { child, name: 'SIGKILL' }); process.kill(child, 'SIGKILL'); }
    if (childKind !== 'D4') {
      await until(() => existsSync(join(directory, 'wait-status')), t);
      note('shell.wait', { started: statSync(join(directory, 'wait-start')).birthtimeMs, childStatus: read(directory, 'child-status'), ended: statSync(join(directory, 'wait-status')).birthtimeMs, waitStatus: read(directory, 'wait-status') });
    }
    if (readiness === 'R0b' && (ending === 'C4' || ((ending === 'C2' || ending === 'C6') && original.includes('git-hold')))) timer.callback();
    if (exitBeforeKill !== undefined) await until(() => observedExit !== undefined, t);
    if (ending === 'C3') {
      exitBeforeContainment = observedExit;
      note('containment.release', { observedExit });
    }
    if (psGate) writeFileSync(psGate, 'x');
    const result = await answer;
    if (childKind === 'D4') note('shell.wait', { started: existsSync(join(directory, 'wait-start')) ? statSync(join(directory, 'wait-start')).birthtimeMs : 'unknown', ended: 'unobserved before group SIGKILL' });
    note('origin.result', { status: result.status, timedOut: result.timedOut, stderr: result.stderr });
    return result;
  };
  let ran;
  try {
    ran = await withFirstOnPath(directory, () => init({ target, packageRoot, timeout, ask: originOnly(originAsk) }));
  } finally {
    globalThis.setTimeout = schedule;
    globalThis.clearTimeout = cancel;
    process.kill = signal;
    ChildProcess.prototype.emit = emit;
    note('shell.exit-observation', { pid: existsSync(join(directory, 'git.pid')) ? read(directory, 'git.pid') : 'unknown', timer: { deadline: timer.deadline, cancelled: timer.cancelled, fired: timer.fired } });
    t.diagnostic('C623_CELL ' + cell + ' ' + JSON.stringify(timeline));
  }
  ready(directory);
  if (ending === 'C7') {
    assert.match(ran.text, /remote get-url origin` exited 7/, ran.text);
    return;
  }
  if (ending === 'C6' && !original.includes('git-hold')) {
    assert.match(ran.text, /the remote it named ends in no owner and name/, ran.text);
    return;
  }
  if (exitBeforeKill !== undefined) {
    assert.deepEqual(observedExit, { code: exitBeforeKill, signal: null }, 'the controlled origin did not exit independently');
    const raw = timeline.find(({ event }) => event === 'origin.raw');
    assert.ok(raw, 'the copied origin did not retain its separate raw byte streams');
    assert.equal(raw.stdoutBase64, '', 'the controlled empty origin stdout was not retained exactly');
    assert.equal(raw.exit, exitBeforeKill, 'the raw result lost the independently observed exit code');
  }
  if (ending === 'C3' && exitBeforeContainment?.signal === null) {
    assert.deepEqual(observedExit, exitBeforeContainment, 'the independently observed exit changed after containment');
    assert.equal(timer.fired, true, 'the independent exit did not follow timer expiry');
    const expiry = timeline.findIndex(({ event }) => event === 'timer.callback');
    const exited = timeline.findIndex(({ event }) => event === 'shell.exit');
    const released = timeline.findIndex(({ event }) => event === 'containment.release');
    assert.ok(expiry >= 0 && exited > expiry && released > exited, 'the independently observed exit did not precede containment release after timer expiry');
    assert.ok(Number.isInteger(observedExit.code), 'the direct child supplied no exit code');
    const answer = timeline.find(({ event }) => event === 'origin.result');
    assert.equal(answer.status, observedExit.code);
    assert.equal(answer.timedOut, false);
    if (observedExit.code === 0) {
      assert.doesNotMatch(ran.text, /timeout of \d+ ms ended/);
      if (exitBeforeKill !== undefined) assert.match(ran.text, /the remote it named ends in no owner and name/, ran.text);
    } else {
      assert.match(ran.text, /remote get-url origin/, ran.text);
      assert.match(ran.text, new RegExp('exited ' + observedExit.code + ':'), ran.text);
    }
    assert.equal(existsSync(join(target, CONFIG)), true, 'the independent origin produced no config');
    if (observedExit.code !== 0 || exitBeforeKill !== undefined) {
      assert.ok(readFileSync(join(target, CONFIG), 'utf8').includes(PLACEHOLDER.repo), 'the unusable independent origin did not leave the placeholder');
    }
    const group = Number(read(directory, 'git.pid'));
    assert.equal(alive(-group), false, 'the independently exited origin left a process in its group');
    const state = join(target, STATE);
    const events = existsSync(join(state, 'events.jsonl')) ? readEvents(state) : [];
    assert.deepEqual(events.filter((event) => event.layer === 'L0' && event.pid === group), []);
    assert.deepEqual(events.filter((event) => event.layer === 'L0' && event.pid === leftChild(directory)), []);
    assert.deepEqual(events, [], 'an independent exit with no survivors recorded unexpected events');
    return;
  }
  assert.match(ran.text, new RegExp(`timeout of ${timeout} ms ended \`git `), ran.text);
  const group = Number(read(directory, 'git.pid'));
  assert.equal(alive(-group), false, `a process of group ${group} is alive`);
  assert.deepEqual(killsOf(target, group), ['timeout.killed']);
  if (ending === 'C3') {
    assert.equal(timer.fired, true);
    assert.equal(observedExit.signal, 'SIGKILL');
    assert.equal(timeline.find(({ event }) => event === 'origin.result').timedOut, true);
  }
  if (childKind === 'D4') assert.deepEqual(killsOf(target, leftChild(directory)), ['timeout.killed']);
}

for (const ending of ['C1', 'C2', 'C3', 'C4', 'C6', 'C7']) {
  for (const child of ending === 'C1' ? ['D4'] : ending === 'C6' ? ['F'] : ending === 'C7' ? ['D2'] : ['D0', 'D1', 'D2', 'D3']) {
    for (const readiness of ending === 'C2' ? ['R0a', 'R0b'] : ending === 'C7' ? ['R0a'] : ['R0a', 'R0b', 'R1']) {
      const cell = `${ending}-${child}-${readiness}`;
      const result = ending === 'C7' ? 'reports its exited status' : ending === 'C6' || ending === 'C3' ? 'reports its observed ending' : 'still reports the timeout';
      test(`the ${cell} origin shell ${result}`, async (t) => cellOrigin(t, cell));
    }
  }
}

for (const child of ['D0', 'D1', 'D2', 'D3']) {
  for (const code of [0, 3]) {
    test('the copied C3-' + child + '-R1 origin reports independent exit ' + code + ' after timer expiry', async (t) => {
      await cellOrigin(t, 'C3-' + child + '-R1', { exitBeforeKill: code });
    });
  }
}

// proves R-STATE-12
test('an init run in which no process is killed by force creates no file under the target\'s .rigger', async (t) => {
  const directory = holding(t);
  gitRecording(directory);
  const target = repository('https://github.com/acme/widgets.git');

  const packageRoot = elsewhere();
  const ran = await withFirstOnPath(directory, () => init({ target, packageRoot, ask: originOnly(asked) }));

  assert.equal(ran.code, 0, ran.text);
  assert.equal(gitCalls(directory).length, 1, 'init asked git nothing, so this proves nothing');
  assert.equal(existsSync(join(target, STATE)), false);
});

// proves R-RECORD-9
test('given a state directory that refuses writes and a git stand-in for init\'s origin read that leaves a child alive, init writes no config, and exits non-zero naming the unrecorded kill', async (t) => {
  const directory = holding(t);
  gitLeavingChild(directory);
  const target = repository('https://github.com/acme/widgets.git');
  // The stream is a directory, which no append can open.
  mkdirSync(join(target, STATE, 'events.jsonl'), { recursive: true });

  const packageRoot = elsewhere();
  const ran = await withFirstOnPath(directory, () => init({ target, packageRoot }));

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /went unrecorded/, ran.text);
  assert.ok(ran.text.includes(`/usr/bin/tail -f ${directory}/hold`), ran.text);
  assert.equal(existsSync(join(target, CONFIG)), false, ran.text);
  assert.deepEqual(readdirSync(target).sort(), ['.git', STATE], ran.text);
});

test('given an origin remote carrying a credential and ending in no owner and name, init names the placeholder and never prints the remote', async () => {
  // AGENTS.md: never log a secret. A remote git cannot be read an owner and name from is the one
  // `init` reports on, so the report must say so without echoing what git answered.
  const secret = 's3cret-token';
  const consumer = repository(`https://user:${secret}@git.example.invalid`);
  assert.equal(await slugOf(consumer), null, 'the remote was read an owner and name, so this proves nothing');

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, ran.text);
  assert.ok(!ran.text.includes(secret), ran.text);
  assert.match(ran.text, /git remote get-url origin/);
});

/**
 * `init` run over a repository whose `origin` is `url`, as the report it printed, the text of the
 * config it wrote, and the `repo` that config names once loaded.
 */
async function initOver(url, consumer = repository(url)) {
  const ran = await init({ target: consumer, packageRoot: elsewhere() });
  assert.equal(ran.code, 0, 'init failed');
  const path = join(consumer, CONFIG);
  return { ran, text: readFileSync(path, 'utf8'), repo: (await import(pathToFileURL(path))).default.repo };
}

/**
 * `init` run over a repository whose `origin` is `url` writes `expected` as its `repo`, and no
 * text in `credentials` reaches the config it wrote or the report it printed.
 *
 * AGENTS.md: never log a secret, and a config the consumer commits is read by more people than a
 * log. The failure message redacts every credential, and `ok` stands in for `equal`, so a red run
 * prints only the redacted name, never what was read.
 */
async function initKeepsOut(url, expected, credentials) {
  const consumer = repository(null);
  const component = credentials.at(-1);
  let disjoint = component;
  while (consumer.includes(disjoint)) disjoint += 'x';
  url = url.replaceAll(component, disjoint);
  gitIn(consumer, 'remote', 'add', 'origin', url);
  credentials = credentials.map((credential) => credential.replaceAll(component, disjoint));
  assert.ok(credentials.every((credential) => !consumer.includes(credential)), 'the target path overlaps the credential fixture');
  const { ran, text, repo } = await initOver(url, consumer);
  const redacted = credentials.reduce((name, credential) => name.replaceAll(credential, '<credential>'), repo);

  assert.ok(repo === expected, `the config names \`${redacted}\``);
  for (const credential of credentials) {
    assert.ok(!text.includes(credential), 'the written config carries the credential');
    assert.ok(!ran.text.includes(credential), 'init printed the credential');
  }
}

// The defect the next two catch is the owner and name read across the host, so the userinfo lands
// in `repo`, as `s3cret-token@git.example.invalid/widgets` did.

// proves R-SAFE-1
test('given an origin remote whose userinfo is a user and a password, ahead of one path segment, init writes the placeholder and neither writes nor prints the userinfo', async () => {
  await initKeepsOut('https://user:s3cret-token@git.example.invalid/widgets', PLACEHOLDER.repo, ['user:s3cret-token', 's3cret-token']);
});

// proves R-SAFE-1
test('given an origin remote whose userinfo is a token alone, ahead of one path segment, init writes the placeholder and neither writes nor prints the token', async () => {
  await initKeepsOut('https://s3cret-token@github.com/widgets', PLACEHOLDER.repo, ['s3cret-token']);
});

// proves R-SAFE-1
test('given an origin remote whose userinfo is a user and a token, ahead of two path segments, init writes acme/widgets, without the userinfo', async () => {
  await initKeepsOut('https://user:tok@github.com/acme/widgets.git', 'acme/widgets', ['user:tok', 'tok']);
});

// proves R-SAFE-1
test('an overlapping target path does not turn the credential helper into a report-path failure', async () => {
  const overlapping = temporaryDirectory('rigger-overlap-tok-');
  const former = process.env.TMPDIR;
  process.env.TMPDIR = overlapping;
  try {
    await initKeepsOut('https://user:tok@github.com/acme/widgets.git', 'acme/widgets', ['user:tok', 'tok']);
  } finally {
    process.env.TMPDIR = former;
  }
});

/** A target whose name alone contains the short component, independent of git's answer. */
function targetWithComponent(url) {
  const directory = temporaryDirectory('rigger-target-tok-');
  const consumer = repositoryAt(join(directory, 'consumer'));
  gitIn(consumer, 'remote', 'add', 'origin', url);
  return consumer;
}

// proves R-SAFE-1
test('a credential-bearing remote can have a legitimate target-only component match in the report', async () => {
  const component = 'tok';
  const consumer = targetWithComponent(`https://user:${component}@github.com/acme/widgets.git`);
  const ran = await init({ target: consumer, packageRoot: elsewhere() });
  const config = readFileSync(join(consumer, CONFIG), 'utf8');
  const [header, ...otherFields] = ran.text.split('\n');

  assert.equal(ran.code, 0, 'init failed');
  assert.ok(header.includes(component), 'the target field did not contain the controlled component');
  assert.ok(!otherFields.join('\n').includes(component), 'a non-target field contains the component');
  assert.ok(config.includes("repo: 'acme/widgets'"), 'the config lacks the expected repo');
  assert.ok(!config.includes(component), 'the config contains the credential component');
});

test('a credential-free remote with the same target substring prints only the legitimate target match', async () => {
  const component = 'tok';
  const consumer = targetWithComponent('https://github.com/acme/widgets.git');
  const ran = await init({ target: consumer, packageRoot: elsewhere() });
  const [header, ...otherFields] = ran.text.split('\n');

  assert.equal(ran.code, 0, 'init failed');
  assert.ok(header.includes(component), 'the target field did not contain the controlled substring');
  assert.ok(!otherFields.join('\n').includes(component), 'a non-target field contains the substring');
  assert.ok(readFileSync(join(consumer, CONFIG), 'utf8').includes("repo: 'acme/widgets'"), 'the config lacks the expected repo');
});

// proves R-SAFE-1
test('init skips existing config bytes without reporting credential-bearing remote userinfo', async () => {
  const secret = 's3cret-token';
  const consumer = repository(`https://user:${secret}@github.com/acme/widgets.git`);
  assert.ok(!consumer.includes(secret), 'the target path overlaps the credential fixture');
  const configPath = join(consumer, CONFIG);
  const before = '// ABOUTME: Existing consumer config.\nexport default {};\n';
  writeFileSync(configPath, before);

  const ran = await init({ target: consumer, packageRoot: elsewhere() });

  assert.equal(ran.code, 0, 'init failed');
  assert.equal(readFileSync(configPath, 'utf8'), before, 'init rewrote the existing config');
  assert.ok(ran.text.includes(`left these`) && ran.text.includes(CONFIG), 'the report did not name the skipped config');
  assert.ok(!ran.text.includes(`user:${secret}`) && !ran.text.includes(secret), 'the report contains credential userinfo');
});

// proves R-SAFE-1
test('given an origin remote whose userinfo is a token alone, ahead of two path segments, init writes acme/widgets, without the token', async () => {
  await initKeepsOut('https://tok@github.com/acme/widgets.git', 'acme/widgets', ['tok']);
});

// proves R-SAFE-1
test('a nonzero origin read with credential-bearing partial stdout keeps the credential out of the init report', async (t) => {
  const directory = holding(t);
  const secret = 's3cret-token';
  const userinfo = `user:${secret}`;
  fixture(directory, 'git', `printf '%s\\n' 'https://${userinfo}@github.com/acme/widgets.git'; exit 7`);
  const consumer = repository(null);
  const packageRoot = elsewhere();
  assert.ok(!consumer.includes(secret), 'the target path overlaps the credential fixture');

  const ran = await withFirstOnPath(directory, () => init({ target: consumer, packageRoot, ask: originOnly(asked) }));
  const config = readFileSync(join(consumer, CONFIG), 'utf8');

  assert.equal(ran.code, 0, 'init failed');
  assert.ok(ran.text.includes('exited 7'), 'the report did not classify the nonzero answer');
  assert.ok(config.includes(PLACEHOLDER.repo), 'the config lacks the placeholder');
  assert.ok(!config.includes(userinfo) && !config.includes(secret), 'the config carries a credential');
  assert.ok(!ran.text.includes(userinfo) && !ran.text.includes(secret), 'the report carries a credential');
});

// proves R-SAFE-1
test('a git read that did not start keeps userinfo in its failure message out of the init report', async () => {
  const secret = 's3cret-token';
  const userinfo = `user:${secret}`;
  const consumer = repository(null);
  const failure = Object.assign(new Error(`https://${userinfo}@github.com/acme/widgets.git`), { code: NOT_STARTED });
  const ask = originOnly(async () => { throw failure; });

  const ran = await init({ target: consumer, packageRoot: elsewhere(), ask });
  const config = readFileSync(join(consumer, CONFIG), 'utf8');

  assert.equal(ran.code, 0, 'init failed');
  assert.ok(ran.text.includes('could not be run here'), 'the report did not classify a not-started read');
  assert.ok(config.includes(PLACEHOLDER.repo), 'the config lacks the placeholder');
  assert.ok(!ran.text.includes(userinfo) && !ran.text.includes(secret), 'the report carries a credential');
});

/** One controlled answer to init's origin read, with the target and the package made by real git. */
async function initFromAnswer(answer) {
  const consumer = repository(null);
  const packageRoot = elsewhere();
  let calls = 0;
  const ask = originOnly(async (command, args) => {
    calls += 1;
    assert.equal(command, 'git', 'init asked a different command');
    assert.deepEqual(args.slice(-3), ['remote', 'get-url', 'origin'], 'init asked a different git question');
    return answer;
  });
  const ran = await init({ target: consumer, packageRoot, ask });
  assert.equal(calls, 1, 'init did not make exactly one origin read');
  return { ran, config: readFileSync(join(consumer, CONFIG), 'utf8'), consumer };
}

/** The common placeholder and report result, checked without exposing either text on failure. */
function safePlaceholder({ ran, config }, reason, credentials = []) {
  assert.equal(ran.code, 0, 'init failed');
  assert.ok(config.includes(PLACEHOLDER.repo), 'the config lacks the placeholder');
  assert.ok(ran.text.includes(reason), 'the report omitted the result class');
  for (const credential of credentials) {
    assert.ok(!config.includes(credential), 'the config contains credential material');
    assert.ok(!ran.text.includes(credential), 'the report contains credential material');
  }
}

test('a successful empty origin answer is unusable without being a git failure', async () => {
  safePlaceholder(await initFromAnswer({ status: 0, timedOut: false, stdout: '', stderr: '' }), 'ends in no owner and name');
});

test('a successful whitespace origin answer is unusable without being a git failure', async () => {
  safePlaceholder(await initFromAnswer({ status: 0, timedOut: false, stdout: ' \n\t ', stderr: '' }), 'ends in no owner and name');
});

test('a successful HTTPS origin answer with no owner and name keeps the placeholder', async () => {
  safePlaceholder(await initFromAnswer({ status: 0, timedOut: false, stdout: 'https://github.com/widgets.git\n', stderr: '' }), 'ends in no owner and name');
});

test('an absent origin is reported as a nonzero git answer with credential-free stderr', async () => {
  const consumer = repository(null);
  const ran = await init({ target: consumer, packageRoot: elsewhere() });
  safePlaceholder({ ran, config: readFileSync(join(consumer, CONFIG), 'utf8') }, 'No such remote');
});

test('a nonzero git answer with credential-free partial stdout and stderr names its exit', async () => {
  safePlaceholder(await initFromAnswer({ status: 7, timedOut: false, stdout: 'partial answer\n', stderr: 'diagnostic\n' }), 'exited 7');
});

// proves R-SAFE-1
test('a nonzero git answer with credential-bearing stderr omits the userinfo', async () => {
  const secret = 's3cret-token';
  const userinfo = `user:${secret}`;
  const answer = { status: 7, timedOut: false, stdout: '', stderr: `https://${userinfo}@github.com/acme/widgets.git\n` };
  safePlaceholder(await initFromAnswer(answer), 'exited 7', [userinfo, secret]);
});

test('a credential-free not-started git message keeps the placeholder', async () => {
  const consumer = repository(null);
  const failure = Object.assign(new Error('git is unavailable'), { code: NOT_STARTED });
  const ran = await init({ target: consumer, packageRoot: elsewhere(), ask: originOnly(async () => { throw failure; }) });
  safePlaceholder({ ran, config: readFileSync(join(consumer, CONFIG), 'utf8') }, 'could not be run here');
});

test('a timeout with credential-free partial stdout and stderr reports the timeout', async () => {
  const answer = { status: 1, timedOut: true, stdout: 'partial answer\n', stderr: 'diagnostic\n' };
  safePlaceholder(await initFromAnswer(answer), 'timeout');
});

// proves R-SAFE-1
test('a timeout with credential-bearing partial stdout and stderr omits the userinfo', async () => {
  const secret = 's3cret-token';
  const userinfo = `user:${secret}`;
  const partial = `https://${userinfo}@github.com/acme/widgets.git\n`;
  const answer = { status: 1, timedOut: true, stdout: partial, stderr: partial };
  safePlaceholder(await initFromAnswer(answer), 'timeout', [userinfo, secret]);
});

// proves R-SAFE-1
test('given an scp-style origin remote whose userinfo holds a colon, init writes acme/widgets and neither writes nor prints the token', async () => {
  // Git reads everything before the last colon ahead of the first slash as `user@host`, so the
  // colon in the userinfo is not where the path starts. The defect this catches is the token and
  // host read as the owner, as `s3cret-token@github.com:acme/widgets` was.
  await initKeepsOut('user:s3cret-token@github.com:acme/widgets.git', 'acme/widgets', ['s3cret-token']);
});

test('an ssh:// remote reads as the owner and name at the end of its path', async () => {
  // Real repositories configured through git, as the other spellings are above, because a string
  // parsed by the same pattern would agree with it by construction.
  assert.equal(await slugOf(repository('ssh://git@github.com/acme/widgets.git')), 'acme/widgets');
  assert.equal(await initOver('ssh://git@github.com/acme/widgets.git').then(({ repo }) => repo), 'acme/widgets');
});

test('init forks each provider\'s templates into the directory that provider\'s adapter names', () => {
  // Ruling 1 Q1 on #467: where a provider reads its assets is a fact about its CLI, held by its
  // adapter alone. The defect this catches is a second copy in `init`, which forks a provider's
  // templates where its adapter no longer says the CLI reads them.
  assert.deepEqual(PROVIDER_ASSETS, Object.fromEntries(Object.entries(ADAPTERS).map(([provider, adapter]) => [provider, adapter.assets])));
  const paths = plan({ repo: 'acme/widgets' }).map(({ path }) => path).filter((path) => path !== CONFIG && !path.startsWith('.githooks/'));
  assert.ok(paths.length > 0);
  for (const path of paths) assert.ok(Object.entries(ADAPTERS).some(([provider, adapter]) => path.startsWith(`${adapter.assets}/`) && existsSync(join(TEMPLATES, provider, path.slice(adapter.assets.length + 1)))), path);
});

/** A stand-in package root whose prepack recorded `commit`, as `scripts/record-commit.mjs` writes it. */
const recording = (commit) => repositoryIn('rigger-package-root-', { 'package.json': '{}\n', 'src/package-commit.json': `${JSON.stringify({ commit })}\n` });

/** The gate workflow, as the template ships it and as `init` forks it. */
const WORKFLOW = { template: join(TEMPLATES, 'github', 'workflows', 'rigger-gate.yml'), forked: '.github/workflows/rigger-gate.yml' };

test('init reads the commit the package it is handed recorded, and writes that commit into the gate workflow it forks', async () => {
  const commit = '0123456789abcdef0123456789abcdef01234567';
  const consumer = repository('https://github.com/acme/widgets.git');

  const ran = await init({ target: consumer, packageRoot: recording(commit) });

  assert.equal(ran.code, 0, ran.text);
  const template = readFileSync(WORKFLOW.template, 'utf8');
  const forked = readFileSync(join(consumer, WORKFLOW.forked), 'utf8');
  // Written out by hand rather than taken from the plan: the one line the pin changes.
  assert.ok(template.split('\n').includes('  RIGGER_COMMIT: PINNED_COMMIT'), template);
  assert.ok(forked.split('\n').includes(`  RIGGER_COMMIT: ${commit}`), forked);
  assert.equal(forked, template.replace('RIGGER_COMMIT: PINNED_COMMIT', `RIGGER_COMMIT: ${commit}`));
  assert.ok(ran.text.split('\n').includes(`  ${WORKFLOW.forked}`), ran.text);
  assert.ok(!ran.text.includes('did not fork'), ran.text);
});

test('where the package it is handed records no commit, init writes every other file, prints one line naming why it did not fork the gate workflow, and exits 0', async () => {
  const roots = {
    'no record': elsewhere(),
    'a record naming no commit': repositoryIn('rigger-package-root-', { 'package.json': '{}\n', 'src/package-commit.json': '{"commit":"main"}\n' }),
    'a record that is no JSON': repositoryIn('rigger-package-root-', { 'package.json': '{}\n', 'src/package-commit.json': 'not json\n' }),
  };
  for (const [name, packageRoot] of Object.entries(roots)) {
    const consumer = repository('https://github.com/acme/widgets.git');

    const ran = await init({ target: consumer, packageRoot });

    assert.equal(ran.code, 0, `${name}: ${ran.text}`);
    assert.equal(existsSync(join(consumer, '.github')), false, name);
    for (const file of plan({ repo: 'acme/widgets' })) assert.ok(existsSync(join(consumer, file.path)), `${name}: ${file.path}`);
    const why = ran.text.split('\n').filter((line) => line.includes(WORKFLOW.forked));
    assert.equal(why.length, 1, `${name}: ${ran.text}`);
    assert.match(why[0], /^did not fork `\.github\/workflows\/rigger-gate\.yml`, because the Rigger package records no commit to pin it to: /, name);
  }
});

test('the filled launchd template parses as an XML property list on macOS', { skip: platform() !== 'darwin' && 'plutil is a macOS host check' }, () => {
  const template = readFileSync(join(TEMPLATES, 'launchd', 'com.williacj.rigger.plist'), 'utf8');
  const replacements = {
    __RIGGER__: '/installed/rigger', __REPOSITORY__: '/repository', __PATH__: '/usr/bin:/bin',
    __HOME__: '/Users/owner', __START_INTERVAL__: '60', __EXIT_TIMEOUT__: '150',
  };
  const filled = Object.entries(replacements).reduce((text, [name, value]) => text.replaceAll(name, value), template);
  const file = join(temporaryDirectory('rigger-launchd-filled-'), 'job.plist');
  writeFileSync(file, filled);
  const result = spawnSync('plutil', ['-lint', file], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const parsed = spawnSync('plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' });
  assert.equal(parsed.status, 0, parsed.stderr || parsed.stdout);
  assert.deepEqual(JSON.parse(parsed.stdout), {
    Label: 'com.williacj.rigger',
    ProgramArguments: ['/installed/rigger', 'run'],
    WorkingDirectory: '/repository',
    StartInterval: 60,
    RunAtLoad: true,
    ExitTimeOut: 150,
    EnvironmentVariables: { PATH: '/usr/bin:/bin' },
    StandardOutPath: '/Users/owner/Library/Logs/rigger/rigger.out',
    StandardErrorPath: '/Users/owner/Library/Logs/rigger/rigger.err',
  });
});
