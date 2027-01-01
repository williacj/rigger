// ABOUTME: Tests `rigger doctor`: what each check asks the tool that owns its fact, what the
// report says, what it exits with, and the source tree it refuses to run against.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CONFIG, PROVIDER_ASSETS, init, plan } from '../src/cli/init.mjs';
import { validate } from '../src/config/validate.mjs';
import { readSide } from '../src/substrate/forge/read.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { agentAuth, configValidity, doctor, ghAuth, nodeVersion, report, sameTree } from '../src/cli/doctor.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { cloneInto, gitIn, repositoryIn } from './git-repository.mjs';
import { stubGh } from './stub-gh.mjs';
import { UNKILLED } from './process-fixtures.mjs';
import { stubClaude } from './stub-claude.mjs';
import { stubCodex } from './stub-claude.mjs';
import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { readRunner } from '../src/substrate/forge/runners.mjs';
import { ghVersion, versionLine } from '../src/cli/doctor.mjs';
import { GH_MINIMUM } from '../src/substrate/forge/read.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { seedRepository } from './fake-gh.mjs';
import { fixture } from './process-fixtures.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// proves R-SAFE-5
test('doctor refuses the source tree it is running from, and asks nothing before it does', async () => {
  // `R-SAFE-5`: Rigger never runs against the source tree it is running from, because an agent it
  // dispatches can delete the runtime it is running under (`AGENTS.md`, "Self-hosting"). The
  // defect this catches is the verb that runs anyway and reports four green checks about the
  // arrangement the requirement forbids.
  //
  // The refusal has to come before any check, so the runner below throws for every command but
  // the one that identifies the tree: a check that ran would fail the test rather than quietly
  // passing. Git is exempt because asking it which repository the directory sits in is how the
  // tree gets named, which is the refusal's own work rather than a check.
  //
  // It runs under `gitEnvironment()` for the reason production's runner does: this runner stands
  // in for that one, and a `GIT_WORK_TREE` in the environment this suite was started with would
  // otherwise make git name a repository elsewhere, so the tree `doctor` refused would not be the
  // tree it was pointed at and the refusal would never fire.
  const asked = (command, args) => {
    if (command === 'git') return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
    throw new Error(`doctor ran \`${command}\` before refusing`);
  };

  const ran = await doctor({ target: root, packageRoot: root, ask: asked });

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /source tree/);
  assert.ok(ran.text.includes(root), `the refusal never names the tree it refused:\n${ran.text}`);
});

// proves R-SAFE-5
test('a worktree beside the source tree is not the source tree, however its name begins', () => {
  // The defect this catches is the refusal written as a prefix comparison, which reads a sibling
  // as a child whenever its name begins with the same characters. It is live here: this
  // repository's worktrees are created in `rigger-worktrees/` beside the `rigger/` checkout, and
  // `'…/rigger-worktrees/card-1'.startsWith('…/rigger')` is true. A worktree is where a
  // dispatched maker works, so a refusal that reached one would refuse every card Rigger builds
  // itself with — and the tests written beside a prefix comparison would not catch it, because
  // the two directories it is usually shown are unrelated names.
  //
  // The two paths are asserted to be a prefix pair before the claim, so this keeps its bite if
  // the naming convention ever changes.
  const where = temporaryDirectory('rigger-siblings-');
  const packageRoot = join(where, 'rigger');
  const worktree = join(where, 'rigger-worktrees', 'card-1');
  mkdirSync(packageRoot, { recursive: true });
  mkdirSync(worktree, { recursive: true });
  assert.ok(worktree.startsWith(packageRoot), 'the two paths are no prefix pair, so this proves nothing');

  assert.equal(sameTree(worktree, packageRoot), false);
  // The other half of the claim: the comparison still refuses what it is for, so this shows a
  // reading narrowed to real containment rather than one widened to nothing.
  assert.equal(sameTree(packageRoot, packageRoot), true);
  assert.equal(sameTree(join(packageRoot, 'docs'), packageRoot), true);
  assert.equal(sameTree(packageRoot, join(packageRoot, 'node_modules', '@williacj', 'rigger')), true);
});

// proves R-SAFE-5
test('a second spelling of the source tree is still the source tree', () => {
  // A path is a name, and one directory can have several. The defect this catches is the
  // comparison done on the names: a link, a mount or a drive letter in another case gives a
  // second spelling that no string comparison reads as the tree it points at, and the run that
  // `R-SAFE-5` forbids goes ahead reporting four green checks.
  //
  // A link is the spelling every host has. It is made as a junction, which is the one kind of
  // directory link Windows creates without elevation and which POSIX ignores in favour of an
  // ordinary symlink. Where the host refuses to make one at all there is nothing to measure, and
  // the test says so rather than passing quietly.
  const where = temporaryDirectory('rigger-spellings-');
  const packageRoot = join(where, 'rigger');
  const second = join(where, 'by-another-name');
  mkdirSync(join(packageRoot, 'docs'), { recursive: true });
  try {
    symlinkSync(packageRoot, second, 'junction');
  } catch (refused) {
    assert.fail(`this host makes no directory link, so the second spelling cannot be measured: ${refused.message}`);
  }
  assert.notEqual(second, packageRoot, 'the two spellings are one string, so this proves nothing');

  assert.equal(sameTree(second, packageRoot), true);
  assert.equal(sameTree(join(second, 'docs'), packageRoot), true);
  // A path that is not there resolves as far as it can and is still read as the tree it sits in.
  // The defect this catches is one path resolved and the other not, which is the asymmetry that
  // makes two spellings of one tree compare unequal — and it is the everyday case on macOS,
  // where `os.tmpdir()` answers `/var/folders/…` and the directory itself answers
  // `/private/var/folders/…`. CI is what found it: this file's sibling test compared a `docs/`
  // that had not been created against a package root that had, and redded there and nowhere else.
  assert.equal(sameTree(join(second, 'not-there-yet'), packageRoot), true);
});

// proves R-SAFE-5
test('the tree compared is the repository, not the directory the command was run in', async () => {
  // A consumer runs `rigger doctor` from wherever they happen to be standing, and what it checks
  // is the repository. The defect this catches is the comparison made against that directory: an
  // engine installed into the repository's own `node_modules` — the arrangement where an agent
  // clearing that directory deletes the runtime mid-run — sits in neither `src/` nor above it, so
  // a run from `src/` compares two unrelated paths and goes ahead.
  //
  // Git is asked which repository the directory sits in (`D16` rule 1), so this is a real
  // repository rather than a path arrangement, and the premise is measured before the claim.
  const consumer = repositoryIn('rigger-consumer-');
  const installed = join(consumer, 'node_modules', '@williacj', 'rigger');
  const from = join(consumer, 'src');
  mkdirSync(installed, { recursive: true });
  mkdirSync(from, { recursive: true });
  assert.equal(sameTree(from, installed), false, 'the two directories contain each other, so this proves nothing');

  const ran = await doctor({ target: from, packageRoot: installed });

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /source tree/);
});

// proves R-SAFE-5
test('a tree git cannot name is refused rather than compared against the working directory', async () => {
  // The other half of the test above, and the one that decides whether asking git can be
  // defeated by git declining to answer. `doctor` is the verb a consumer runs on a half-set-up
  // machine, so "this is not a repository yet" and "git is not reachable" are its audience rather
  // than exotic states.
  //
  // The defect this catches is the fallback: where git names nothing, the tree compared becomes
  // the directory the command was run in, which is the comparison the test above exists to
  // refuse. Measured in the arrangement that costs the most — the engine inside the target's own
  // `node_modules`, run from `<target>/src` — where it runs all four checks with the runtime
  // sitting in the directory being checked, and an agent clearing that directory takes the
  // runtime with it. Refusing one tree too many costs a consumer a message; refusing one too few
  // costs them the runtime mid-run.
  const consumer = temporaryDirectory('rigger-unnamed-');
  const installed = join(consumer, 'node_modules', '@williacj', 'rigger');
  const from = join(consumer, 'src');
  mkdirSync(installed, { recursive: true });
  mkdirSync(from, { recursive: true });
  // Git is real here and declines, rather than being stood in for: a directory that is no
  // repository is what it is being asked about. Measured before the claim.
  const declined = spawnSync('git', ['-C', from, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', env: gitEnvironment() });
  assert.notEqual(declined.status, 0, 'git named a repository here, so there is nothing to measure');

  const noRepository = await doctor({ target: from, packageRoot: installed });
  // The second way git says nothing, which is a different case: a host with no git at all never
  // starts it, which L0's process adapter answers with the failure it rejects with rather than a
  // status, and neither may narrow what is compared.
  const missing = await notStarted();
  const noGit = await doctor({ target: from, packageRoot: installed, ask: () => Promise.reject(missing) });

  for (const ran of [noRepository, noGit]) {
    assert.notEqual(ran.code, 0, ran.text);
    // A refusal rather than a report: the report's heading is what a run that went ahead prints,
    // and its absence is the whole claim. A non-zero exit alone would not show it — a failed
    // config check gives one of those in this directory anyway.
    assert.doesNotMatch(ran.text, /checks passed/, `doctor ran the checks instead of refusing:\n${ran.text}`);
    assert.match(ran.text, /R-SAFE-5/, ran.text);
  }

  // The other half: a repository git does name, unrelated to the package, still goes ahead. So
  // this is a refusal narrowed to a tree that could not be named rather than one widened to all.
  const named = await doctor(against(checked(starter()), { gh: RECORDED.ghIn, claude: RECORDED.agentIn }));
  assert.equal(named.code, 0, named.text);
});

/** A package directory declaring one `engines.node` and nothing else that matters here. */
function packageDeclaring(engines) {
  const where = temporaryDirectory('rigger-engines-');
  writeFileSync(join(where, 'package.json'), `${JSON.stringify({ name: 'x', engines: { node: engines } }, null, 2)}\n`);
  return where;
}

test('the Node check reads its floor from `engines.node`, and carries no number of its own', () => {
  // `D16` rule 2: a copy of an authority's answer is tied to the authority by a test that asks
  // it. The floor is `package.json`'s to state — npm refuses an install against it — so the
  // defect this catches is a major number typed into the check, which goes on answering for the
  // floor this package declared the day it was typed.
  //
  // Measured against the running Node rather than a version written out, so nothing here pins
  // what the check answers today: what is asserted is that moving the floor across the running
  // version moves the verdict, and that the line names both numbers it compared.
  const declared = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).engines.node;
  const running = process.versions.node;
  const [major] = running.split('.').map(Number);

  const ours = nodeVersion({ packageRoot: root, running });

  assert.ok(ours.detail.includes(declared), `the line names no floor: ${ours.detail}`);
  assert.ok(ours.detail.includes(running), `the line names no running version: ${ours.detail}`);
  assert.equal(nodeVersion({ packageRoot: packageDeclaring(`>=${major + 1}`), running }).ok, false);
  assert.equal(nodeVersion({ packageRoot: packageDeclaring(`>=${major}`), running }).ok, true);
  assert.equal(nodeVersion({ packageRoot: packageDeclaring(`>=${major - 1}`), running }).ok, true);
});

test('a floor written in a form this reader does not read is said to be unread, never guessed at', () => {
  // The reader takes a single `>=` comparator, which is the form this package's own
  // `engines.node` is written in. npm's range language is far wider, and a check that read
  // `^20 || ^22` as a `20` floor would answer for a range nobody asked it about. The defect this
  // catches is exactly that guess: a green line about a comparison that never happened.
  for (const form of ['^20 || ^22', '20.x', '', '>=nonsense']) {
    const said = nodeVersion({ packageRoot: packageDeclaring(form), running: process.versions.node });

    assert.equal(said.ok, null, `\`${form}\` was read as a floor after all: ${said.detail}`);
    assert.ok(said.detail.includes(form) || form === '', said.detail);
  }
});

test('a package.json the check cannot read is reported as unread, and never thrown', () => {
  // Every other check answers where it could not look, and this one read its file as though it
  // were always there. The defect this catches is the crash: a check that throws takes the whole
  // report with it, so the three checks that would have answered never run and what a consumer
  // sees is a stack trace where a line per check belongs.
  //
  // Found by a mutation that stopped `repoRoot` asking git, which pointed the check at a
  // directory with no `package.json` and turned a refusal into an ENOENT.
  const empty = temporaryDirectory('rigger-nopackage-');
  const malformed = temporaryDirectory('rigger-malformed-');
  writeFileSync(join(malformed, 'package.json'), '{ "engines": ');

  for (const packageRoot of [empty, malformed]) {
    const said = nodeVersion({ packageRoot, running: process.versions.node });

    assert.equal(said.ok, null, said.detail);
    assert.doesNotMatch(said.detail, /[\r\n]/, said.detail);
  }
});

/**
 * What each authority really answered on this host, recorded so a test can hand it back.
 *
 * Taken from the tools rather than written to make an assertion pass: gh 2.96.0 run signed in
 * and run against an empty `GH_CONFIG_DIR`, and Claude Code 2.1.281 run signed in and against an
 * empty `CLAUDE_CONFIG_DIR`. The tests that tie each check to its tool ask the tool itself; these
 * are for the runs that need a verdict fixed in order to measure something else.
 */
const RECORDED = {
  ghIn: { status: 0, stdout: 'github.com\n  ✓ Logged in to github.com account williacj (keyring)\n', stderr: '' },
  ghOut: { status: 1, stdout: '', stderr: 'You are not logged into any GitHub hosts. To log in, run: gh auth login\n' },
  // `gh --version` as gh 2.103.3 answered it on macOS on 2026-11-21 (#1448, "Measured").
  ghVersion: { status: 0, stdout: 'gh version 2.103.3 (2026-10-26)\nhttps://github.com/cli/cli/releases/tag/v2.103.3\n', stderr: '' },
  // The same answer with the release #1448's row V6 names, which is below the minimum.
  ghBelow: { status: 0, stdout: 'gh version 2.96.0 (2026-10-26)\nhttps://github.com/cli/cli/releases/tag/v2.96.0\n', stderr: '' },
  agentIn: { status: 0, stdout: '{\n  "loggedIn": true,\n  "authMethod": "claude.ai"\n}\n', stderr: '' },
  agentOut: { status: 1, stdout: '{\n  "loggedIn": false,\n  "authMethod": "none"\n}\n', stderr: '' },
};

/** A runner that answers one recorded result and records what it was asked. */
function answering(result) {
  const asked = [];
  const ask = (command, args) => { asked.push([command, ...args].join(' ')); return result; };
  ask.asked = asked;
  return ask;
}

/**
 * What `gh` answers a read of the board's items where the board holds nothing, which is a board
 * shared with no other repository: an empty page, shaped as the board-sharing read selects it.
 */
const UNSHARED_BOARD = {
  status: 0,
  stdout: `${JSON.stringify({ data: { repositoryOwner: { projectV2: { items: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } } } })}\n`,
  stderr: '',
};

/** What `gh` answers with `data` to a query, as the forge adapter's read side reads it. */
const answered = (data) => ({ status: 0, stdout: `${JSON.stringify({ data })}\n`, stderr: '' });

/**
 * What `gh` answers a read of the board's fields where the board holds the starter config's
 * columns and priority field, shaped so that both field queries the read side sends read it: each
 * field with its name, its type, and its options.
 */
const STARTER_FIELDS = () => answered({
  repositoryOwner: {
    projectV2: {
      fields: {
        pageInfo: { hasNextPage: false, endCursor: null },
        nodes: [{ name: 'Status', options: STARTER_HELD.columns }, ...STARTER_HELD.fields].map(({ name, options }) => (
          { name, dataType: 'SINGLE_SELECT', options: options.map((option) => ({ name: option })) }
        )),
      },
    },
  },
});

/**
 * A runner answering a recorded result per command, and letting git through to the real thing.
 *
 * Git is not an authority a check asks: it is how `doctor` names the repository it is looking at,
 * so a fixture repository has to answer for itself — which is why it runs under
 * `gitEnvironment()`, exactly as production's runner does. Under an inherited `GIT_WORK_TREE` the
 * fixture stops answering for itself and `doctor` reports on the repository that variable names.
 *
 * A board read, `gh api`, is answered as a board holding the starter config's columns and priority
 * field and no items, so every board check passes wherever a test fixes the other verdicts; the
 * tests of those checks hand them a fake board.
 */
function answeringEach(answers) {
  const asked = [];
  const ask = (command, args) => {
    asked.push([command, ...args].join(' '));
    if (command === 'git') return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
    if (command === 'gh' && args[0] === 'api') {
      const gate = gateAnswer(args);
      if (gate !== null) return gate;
      const policy = eventPolicyAnswer(args);
      if (policy !== null) return policy;
    }
    if (command === 'gh' && args[0] === 'api') return args[3].includes('fields(') ? STARTER_FIELDS() : UNSHARED_BOARD;
    if (command === 'gh' && args[0] === '--version') return answers.ghVersion ?? RECORDED.ghVersion;
    assert.ok(Object.hasOwn(answers, command), `the test recorded no answer for \`${command}\``);
    // A failure is how L0's process adapter answers a command it could not start.
    if (answers[command] instanceof Error) throw answers[command];
    return answers[command];
  };
  ask.asked = asked;
  return ask;
}

/**
 * The failure L0's process adapter rejects with for a command that is not there, taken from the
 * adapter asked to start one, which is how a `gh` that is not there answers the forge runners.
 */
async function notStarted() {
  const call = runCommand({ command: 'rigger-no-such-command', args: ['auth', 'status'], cwd: tmpdir(), env: {}, timeout: 1_000, emitter: UNKILLED });
  const failure = await call.then(() => null, (thrown) => thrown);
  assert.ok(failure, 'this host ran a command that is not there, so this proves nothing');
  return failure;
}

/** A git repository holding a config, which is what `doctor` expects to be pointed at. */
function checked(source) {
  const where = repositoryIn('rigger-checked-');
  writeFileSync(join(where, CONFIG), source);
  return where;
}

test('the gh check answers what `gh auth status` answers, and asks it without the token', async () => {
  // `D16` rule 1: gh owns whether gh is authenticated, so the check asks it and carries no
  // reading of its own. The relation is asserted between the check and whatever `gh auth status`
  // answers in the same environment, rather than pinned to one answer.
  //
  // The `gh` asked is a stand-in first on the path, answering each of the two recorded results,
  // because the installed one asks github.com with the owner's credentials and no test in this
  // suite may reach the forge (#276; the owner's confirmation is on that card). The stand-in
  // answers both ways, so a check that answered one verdict whatever gh said is caught.
  //
  // Measured with gh 2.96.0: `gh auth status` exits 0 authenticated and 1 not, and a host with no
  // gh at all answers a null status. The two recorded results below are those runs.
  //
  // `--show-token` is the one argument that would put a credential in a report a consumer pastes
  // into an issue, so the check is asserted never to pass it (`AGENTS.md`, never log a secret).
  for (const answer of [RECORDED.ghIn, RECORDED.ghOut]) {
    const gh = stubGh(answer);
    const env = { ...gitEnvironment(), PATH: gh.first() };
    const tool = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8', env });

    const here = await ghAuth({ ask: (command, args) => spawnSync(command, args, { encoding: 'utf8', env }) });

    assert.equal(here.ok, tool.status === 0, here.detail);
    assert.deepEqual(gh.calls(), ['auth status', 'auth status'], 'the check did not ask the gh the environment names');
  }

  const authenticated = answering(RECORDED.ghIn);
  const not = answering(RECORDED.ghOut);
  assert.equal((await ghAuth({ ask: authenticated })).ok, true);
  assert.equal((await ghAuth({ ask: not })).ok, false);
  assert.deepEqual(authenticated.asked, ['gh auth status']);
  assert.ok((await ghAuth({ ask: not })).detail.includes('not logged into any GitHub hosts'), 'the line says nothing a consumer could act on');
  // One line, so the masked token line gh prints under the account never rides along into a
  // report a consumer pastes somewhere. The defect this catches is the whole of gh's output
  // carried as the detail, which reads as one line until the line it is carrying has several.
  for (const said of [await ghAuth({ ask: authenticated }), await ghAuth({ ask: not })]) {
    assert.doesNotMatch(said.detail, /[\r\n]/, said.detail);
  }
});

test('the gh check sends `gh auth status` through the forge read runner, and doctor names no gh command itself', () => {
  // `gh auth status` is a forge read, and the forge is L0's, so it goes through the read side's
  // runner (the architect's ruling on #214, R214-B4). The defect this catches is `doctor` keeping a
  // spawn of its own for `gh`: M1-12's board checks land in this file, and a `gh` spawn here is the
  // route by which they would bypass the runner. What would be spawned is named in the source, so
  // the source is what is read: no quoted `gh` in its code, and the read runner imported. Its
  // comments are left out, because they name the tool whose answer the check reports.
  const source = readFileSync(join(root, 'src', 'cli', 'doctor.mjs'), 'utf8');
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  assert.doesNotMatch(code, /(['"`])gh\1/, 'doctor.mjs names `gh` as a command of its own');
  assert.match(source, /import \{[^}]*\breadRunner\b[^}]*\} from '\.\.\/substrate\/forge\/runners\.mjs'/);
});

test('an authority this host cannot run at all is reported as unasked, never as a pass', async () => {
  // A check that reports a green it did not measure is worse than one that says it could not
  // look. The defect this catches is the status read without the run: `spawnSync` answers a
  // command it could not start with a null status, and `null === 0` is false, so a check reading
  // `status === 0` calls a missing tool a failure and one reading `status !== 0` calls it a pass
  // — neither of which anybody measured.
  //
  // Measured rather than reasoned: each check is given what really answers a command that is not
  // there, taken from a run below rather than written out. Both checks send through L0's process
  // adapter, the gh check by the forge read runner, and each is given the failure the adapter
  // rejects with.
  const unstarted = await notStarted();

  for (const said of [await ghAuth({ ask: () => Promise.reject(unstarted) }), await agentAuth({ ask: () => Promise.reject(unstarted) })]) {
    assert.equal(said.ok, null, said.detail);
    assert.match(said.detail, /could not be run|not there|no such/i, said.detail);
  }
});

/** What gh prints for the release `version`, in the shape `RECORDED.ghVersion` was measured in. */
const ghPrinting = (version) => ({ status: 0, stdout: `gh version ${version} (2026-10-26)\nhttps://github.com/cli/cli/releases/tag/v${version}\n`, stderr: '' });

/** A version read as `readGhVersion` hands one on (its documented plain data), for gh's `first` line. */
const readOf = (first, version, fields = {}) => ({ status: 0, timedOut: false, timeout: 60_000, line: first, version, ...fields });

test("the gh version line's detail names what #1448's version boundary asks of each read, on one line, and a gh not run, failed or hung is not ok", async () => {
  // Each row of #1448's "The version boundary" table, as the read the forge adapter hands doctor,
  // with the text its "Its detail names" column gives, written out by hand from the card. This
  // test owns how doctor renders a read: the defects it catches are a detail that names neither
  // the version gh reported nor the minimum it fell short of, a gh that could not be run, failed
  // or hung reported as a pass (V1 to V3), and a detail that carries a line separator of gh's own
  // first line (CR, U+2028, U+2029) unescaped into a report that is one line per check. How gh's
  // answer is parsed and compared is `test/gh-version.test.mjs`'s to prove, so the reads below
  // are given already parsed and the verdicts of V4 to V12 are left to that test.
  const unstarted = await notStarted();
  const rows = [
    ['V1', await ghVersion({ ask: () => Promise.reject(unstarted) }), null, ['could not be run']],
    ['V2', versionLine(readOf('', null, { status: 1 })), null, ['exited 1']],
    ['V3', versionLine(readOf('', null, { status: null, timedOut: true })), null, ['60000 ms']],
    ['V4', versionLine(readOf('gh version DEV', null)), undefined, ['gh version DEV']],
    ['V4', versionLine(readOf('', null)), undefined, ['``']],
    ['V4', versionLine(readOf('To get started with GitHub CLI, please run:  gh auth login', null)), undefined, ['To get started with GitHub CLI, please run:  gh auth login']],
    // A first line carrying a separator other than LF, which the read keeps inside the line.
    ['V4', versionLine(readOf('gh version DEV\rextra detail', null)), undefined, ['gh version DEV']],
    ['V4', versionLine(readOf('gh version DEV\u2028extra detail', null)), undefined, ['gh version DEV']],
    ['V4', versionLine(readOf('gh version DEV\u2029extra detail', null)), undefined, ['gh version DEV']],
    ['V5', versionLine(readOf('gh version 2.97.0 (2026-10-26)', '2.97.0')), undefined, ['2.97.0']],
    ['V6', versionLine(readOf('gh version 2.96.0 (2026-10-26)', '2.96.0')), undefined, ['2.96.0', '2.97.0']],
    ['V6', versionLine(readOf('gh version 2.96.9 (2026-10-26)', '2.96.9')), undefined, ['2.96.9', '2.97.0']],
    ['V7', versionLine(readOf('gh version 2.9.0 (2026-10-26)', '2.9.0')), undefined, ['2.9.0', '2.97.0']],
    ['V7', versionLine(readOf('gh version 1.99.0 (2026-10-26)', '1.99.0')), undefined, ['1.99.0', '2.97.0']],
    ['V8', versionLine(readOf('gh version 2.97.1 (2026-10-26)', '2.97.1')), undefined, ['2.97.1']],
    ['V9', versionLine(readOf('gh version 2.103.3 (2026-10-26)', '2.103.3')), undefined, ['2.103.3']],
    ['V10', versionLine(readOf('gh version 3.0.0 (2026-10-26)', '3.0.0')), undefined, ['3.0.0']],
    ['V11', versionLine(readOf('gh version 2.97.0-rc.1', null)), undefined, ['gh version 2.97.0-rc.1']],
    ['V11', versionLine(readOf('gh version 2.98.0-rc.1', null)), undefined, ['gh version 2.98.0-rc.1']],
    ['V12', versionLine(readOf('gh version 2.97.1 (2026-10-26)', '2.97.1')), undefined, ['2.97.1']],
  ];
  for (const [row, line, verdict, named] of rows) {
    assert.equal(line.name, 'gh version', row);
    if (verdict !== undefined) assert.equal(line.ok, verdict, `${row}: ${line.detail}`);
    for (const text of named) assert.ok(line.detail.includes(text), `${row}: the detail does not name ${text}: ${line.detail}`);
    assert.doesNotMatch(line.detail, /[\r\n\u2028\u2029]/, `${row}: ${line.detail}`);
  }
});

test("the gh version line comes once, after the Node line and before the gh sign-in line, and fails doctor's status below the minimum", async () => {
  // #1448: gh 2.96.0 fails the whole run, and 2.97.0 passes it where every other check passes.
  // The defects this catches: the line missing or doubled, placed where a consumer reading the
  // prerequisites in order would not look for it, or a verdict that leaves the exit status alone.
  const good = checked(starter());
  const refused = checked(starter().replace(/^\s*repo:.*$/m, ''));
  const below = await doctor(against(good, { gh: RECORDED.ghIn, ghVersion: ghPrinting('2.96.0'), claude: RECORDED.agentIn }));
  const minimum = await doctor(against(good, { gh: RECORDED.ghIn, ghVersion: ghPrinting('2.97.0'), claude: RECORDED.agentIn }));
  const unread = await doctor(against(refused, { gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn }));

  assert.notEqual(below.code, 0, below.text);
  assert.match(linesOf(below.text, 'gh version')[0], /^\s*failed\s/, below.text);
  assert.equal(minimum.code, 0, minimum.text);
  for (const ran of [below, minimum, unread]) {
    assert.equal(linesOf(ran.text, 'gh version').length, 1, ran.text);
    const names = namesIn(ran.text);
    const at = names.indexOf('gh version');
    assert.deepEqual(names.slice(at - 1, at + 2), ['Node version', 'gh version', 'gh authentication'], ran.text);
  }
});

test('README.md names the exact minimum gh version the forge adapter exports', () => {
  // The README owns what a consumer is told to install, and the forge adapter owns what doctor
  // compares against. The defect this catches is one changed without the other, or the minimum
  // missing from the README. Only the version string is sought, as a whole version not inside a
  // longer one, so the README's layout changes nothing here (owner ruling M8-U101); that it
  // stands in "Prerequisites" as "or later" is read by a judge.
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  const exact = new RegExp(`(?<![\\d.])${GH_MINIMUM.replaceAll('.', '\\.')}(?!\\.?\\d)`);
  assert.match(readme, exact, `README.md does not name gh ${GH_MINIMUM}, the minimum src/substrate/forge/read.mjs exports`);
});

test('the agent CLI check answers the `loggedIn` a recorded answer states, and asks every provider by name', async () => {
  // The two recorded answers below were measured with Claude Code 2.1.281: signed in it states
  // `loggedIn: true` and exits 0, and pointed at an empty `CLAUDE_CONFIG_DIR` it states
  // `loggedIn: false` and exits 1. The check against the installed `claude`'s own answer is
  // `test/doctor-claude-live.test.mjs`, which runs only under `RIGGER_LIVE_CLAUDE=1`.

  const signedIn = answering(RECORDED.agentIn);
  const out = answering(RECORDED.agentOut);
  assert.equal((await agentAuth({ ask: signedIn, adapters: { claude: ADAPTERS.claude } })).ok, true);
  assert.equal((await agentAuth({ ask: out, adapters: { claude: ADAPTERS.claude } })).ok, false);
  assert.deepEqual(signedIn.asked, ['claude auth status --json']);

  // An answer stating no `loggedIn` this can read is unread, never read as a refusal: a CLI that
  // reworded itself would otherwise have a signed-in consumer told they are signed out.
  const reworded = answering({ status: 0, stdout: '{\n  "authenticated": true\n}\n', stderr: '' });
  const unread = await agentAuth({ ask: reworded, adapters: { claude: ADAPTERS.claude } });
  assert.equal(unread.ok, null, unread.detail);
});

test('every provider Rigger forks assets for has a CLI this check knows how to ask', () => {
  // `init` forks a provider's templates where that provider reads them, and `doctor` says whether
  // that provider's CLI is signed in. The defect this catches is the second adapter added to one
  // table and not the other: its assets land, its roles are dispatched, and the check that would
  // have said its CLI was never signed in passes over it in silence.
  assert.deepEqual(Object.keys(ADAPTERS).filter((provider) => ADAPTERS[provider].auth?.length > 0).sort(), Object.keys(ADAPTERS).sort());
});

/** A directory holding one config file, written as the text given. */
function holding(source) {
  const where = temporaryDirectory('rigger-config-');
  if (source !== null) writeFileSync(join(where, CONFIG), source);
  return where;
}

/** The starter config `init --starter engineering` writes, with the board number a consumer would answer. */
// Without its `temporal` key, whose Namespace is a placeholder and whose address is the owner's
// Service: these tests check doctor over no Service, and `doctor-temporal.test.mjs` checks the key.
const starter = () => withoutTemporal(plan({ starter: 'engineering', repo: 'acme/widgets', project: 12 }).find((file) => file.path === CONFIG).content);

/** The config `text` with its `temporal` key, and the comment above it, taken out. */
function withoutTemporal(text) {
  const kept = text.replace(/\n(?: {2}\/\/[^\n]*\n)* {2}temporal: \{[^\n]*\},\n/, '\n');
  assert.notEqual(kept, text, 'the starter config holds no `temporal` key to take out');
  return kept;
}

test('config validity is the validator\'s answer, read from the config the consumer holds', async () => {
  // `src/config/validate.mjs` decides what Rigger accepts, so the defect this catches is a second
  // reading of the config living here: two answers to one question, drifting apart the first time
  // the validator gains a rule. What is asserted is the relation — the check passes exactly when
  // the validator refuses nothing, and its line carries the refusals the validator gave.
  const good = holding(starter());
  const bad = holding(starter().replace(/^\s*repo:.*$/m, ''));

  const passed = await configValidity({ target: good });
  const failed = await configValidity({ target: bad });

  assert.deepEqual(validate((await import(pathToFileURL(join(good, CONFIG)))).default), []);
  assert.equal(passed.ok, true, passed.detail);

  const refusals = validate((await import(pathToFileURL(join(bad, CONFIG)))).default);
  assert.notDeepEqual(refusals, [], 'the broken config earns no refusals, so this proves nothing');
  assert.equal(failed.ok, false, failed.detail);
  for (const refusal of refusals) assert.ok(failed.detail.includes(refusal), `the line never says: ${refusal}`);
});

test('a config that will not load is reported by what went wrong, never by a stack trace', async () => {
  // The card asks for a line per check without a stack trace, and a config is the one input here
  // that can throw on being read: it is a module the consumer wrote, and Rigger imports it. The
  // defect this catches is the raw error reaching the report — twenty frames of Node internals
  // where the file and the reason belong — and the other is a missing config read as a crash.
  const broken = await configValidity({ target: holding('export default {\n') });
  const absent = await configValidity({ target: holding(null) });

  for (const said of [broken, absent]) {
    assert.equal(said.ok, false, said.detail);
    assert.ok(said.detail.includes(CONFIG), `the line never names the file: ${said.detail}`);
    assert.doesNotMatch(said.detail, /\n\s+at /, `the line carries a stack trace: ${said.detail}`);
    assert.doesNotMatch(said.detail, /[\r\n]/, `the line is more than a line: ${said.detail}`);
  }
});

/**
 * Every kind of thing a consumer's config can throw, with what it would say for itself.
 *
 * `throw` takes any value, and the config is the one input here that is arbitrary code the
 * consumer wrote. The two the test above covered — a module that will not parse and one that is
 * not there — both arrive as an `Error`, which is the half of this list a `.message` read
 * happens to work for.
 *
 * The last two are the ones no report can quote: `String` runs a `toString` the thrower supplied
 * and `JSON.stringify` runs a `toJSON`, so either can throw in its turn, and a check that quotes
 * a thrown value has to survive that too.
 */
const THROWS = [
  "throw 'the board is not reachable';",
  "throw { code: 'EBADCONFIG' };",
  'throw null;',
  'throw undefined;',
  'throw 0;',
  'throw new Error();',
  'throw { toString() { throw new Error("no"); }, toJSON() { throw new Error("no"); } };',
  'const loop = {}; loop.self = loop; loop.toString = () => { throw loop; }; throw loop;',
];

test('a config that throws anything at all is one failed line, and the other three still report', async () => {
  // The defect this catches is the crash the work already fixed once in `nodeVersion`, on the one
  // input this file's own comment calls arbitrary consumer code. `threw.message` is `undefined`
  // for a thrown string or plain object and unreadable on a thrown `null`, so reading it is a
  // second throw — and that one escapes the check, `doctor`, the surface and the bin, so no line
  // prints for any of the four checks and what a consumer sees is a `TypeError` stack.
  //
  // The whole report is read rather than the check alone, because "the other three still report"
  // is the half of the claim a check-level assertion cannot make.
  for (const thrown of THROWS) {
    const ran = await doctor(against(checked(thrown), { gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn }));

    // A config Rigger cannot read names no board to read, so one board line says so.
    assert.equal(checkLines(ran.text).length, UNREAD.length, `\`${thrown}\` cost the report its lines:\n${ran.text}`);
    assert.notEqual(ran.code, 0, ran.text);
    assert.doesNotMatch(ran.text, /\n\s+at /, `\`${thrown}\` put a stack trace in the report:\n${ran.text}`);
    const line = checkLines(ran.text).find((said) => said.includes('config validity'));
    assert.ok(/failed/.test(line), `\`${thrown}\` was not reported as a failed config: ${line}`);
    assert.ok(line.trim().length > 0, line);
  }
});

test('doctor prints its report when consumerConfig refuses a getter in the config, one that would throw from a BigInt or of its own', () => {
  const bin = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).bin.rigger;
  const cases = [
    ['export default { get repo() { return JSON.stringify(10n); } };', 'holds an accessor at `default.repo`'],
    ["export default { get repo() { throw new Error('repo getter failed'); } };", 'holds an accessor at `default.repo`'],
  ];

  // `doctor`'s launchd read, answered here as `NO_LAUNCHD` answers it in process: the child takes
  // no injected reader, so a `launchctl` first on its path exits 113, which `loadedJob` in
  // `src/substrate/launchd.mjs` reads as no loaded job.
  const launchd = temporaryDirectory('rigger-doctor-launchctl-');
  fixture(launchd, 'launchctl', 'exit 113');

  for (const [source, reason] of cases) {
    const gh = stubGh(RECORDED.ghIn);
    const path = stubClaude(RECORDED.agentIn).first(stubCodex(CODEX.signedIn).first(gh.first()));
    const ran = spawnSync(process.execPath, [join(root, bin), 'doctor'], {
      cwd: checked(source), encoding: 'utf8', env: { ...process.env, PATH: `${launchd}${delimiter}${path}` },
    });
    const printed = ran.stdout + ran.stderr;

    assert.equal(ran.error, undefined);
    // A config `consumerConfig` refuses names no board, so one board line says so.
    assert.equal(checkLines(printed).length, UNREAD.length, printed);
    assert.match(checkLines(printed).find((line) => line.includes('board checks')), /could not be read/, printed);
    assert.doesNotMatch(printed, /(?:^|\n)\s+at /, printed);
    const config = checkLines(printed).find((line) => line.includes('config validity'));
    assert.match(config, new RegExp(`failed.*${reason}`));
    assert.notEqual(ran.status, 0, printed);
    assert.deepEqual(gh.calls(), ['--version', 'auth status']);
  }
});

/**
 * The checks `doctor` reports, written out by hand.
 *
 * Written out rather than read back from the report, because an expectation taken from the report
 * agrees with whatever the report says, a report of nothing included.
 */
const CHECKED = [
  'Node version', 'gh version', 'gh authentication', 'agent CLI authentication', 'config validity',
  'board reachability',
  'board column ready', 'board column coding', 'board column review', 'board column owner', 'board column done',
  'board priority',
  'board sharing',
  'gate check required',
  'admission',
];

/** The checks `doctor` reports where the config cannot be read or is refused, written out by hand. */
const UNREAD = ['Node version', 'gh version', 'gh authentication', 'agent CLI authentication', 'config validity', 'board checks', 'gate check required', 'admission'];

const NO_LAUNCHD = { platform: 'darwin', readLaunchdJob: async () => null };

/** Everything `doctor` needs fixed to answer deterministically, bar the verdicts under test. */
const against = (target, answers) => ({
  target,
  ...NO_LAUNCHD,
  // A floor every Node reaches, so the one check that reads this host rather than an argument is
  // fixed too and the run below turns on the verdicts this test sets.
  packageRoot: packageDeclaring('>=0'),
  ask: answeringEach(answers),
});

/** The lines of a report under its heading, which is one line per check. */
const checkLines = (text) => text.split('\n').slice(1).filter(Boolean);

test('doctor reports one line per check, each naming the check it is', async () => {
  // The card asks for Node version, `gh` authentication, agent CLI authentication and config
  // validity, one line each. The defects this catches are a check dropped from the report, two
  // folded onto one line, and a report that names a verdict without naming what it is about.
  const ran = await doctor(against(checked(starter()), { gh: RECORDED.ghIn, claude: RECORDED.agentIn }));

  const lines = checkLines(ran.text);

  assert.equal(lines.length, CHECKED.length, `one line per check was expected:\n${ran.text}`);
  for (const name of CHECKED) {
    assert.equal(lines.filter((line) => line.includes(name)).length, 1, `\`${name}\` is not on one line of:\n${ran.text}`);
  }
  // The heading names the repository that was checked, so a consumer reading a pasted report
  // knows which one it is about.
  assert.ok(ran.text.split('\n')[0].includes('doctor'), ran.text);
});

test('each line says whether its own check passed, and a failure moves only that line', async () => {
  // "Whether it passed" has to be readable per line rather than inferred from the exit code, and
  // it has to be that line's own verdict. The defect this catches is a report whose lines all
  // change together — a summary verdict written out four times — which tells a consumer that
  // something is wrong and nothing about which thing.
  //
  // The wording of a verdict is the report's own business, so what is asserted is the difference:
  // the failing check's line moves and the other three stand still.
  const target = checked(starter());
  const passing = await doctor(against(target, { gh: RECORDED.ghIn, claude: RECORDED.agentIn }));
  const failing = await doctor(against(target, { gh: RECORDED.ghOut, claude: RECORDED.agentIn }));

  const before = checkLines(passing.text);
  const after = checkLines(failing.text);

  assert.equal(before.length, after.length);
  const moved = before.filter((line, index) => line !== after[index]);
  assert.equal(moved.length, 1, `${moved.length} lines moved where one check failed:\n${passing.text}\n\n${failing.text}`);
  assert.ok(moved[0].includes('gh authentication'), moved[0]);
});

test('doctor exits zero when every check passes and non-zero when any does not', async () => {
  // The card asks for an exit code that means something: whoever called `doctor` — a person, a
  // provisioning step, a CI job — reads the status rather than the lines. The defect this catches
  // is the verb that reports a failure and exits zero anyway, which reads as work that was done.
  //
  // Each check is failed in turn, so this shows the status answering to all four rather than to
  // whichever one the first run happened to exercise.
  const good = checked(starter());
  const bad = checked(starter().replace(/^\s*repo:.*$/m, ''));

  const all = await doctor(against(good, { gh: RECORDED.ghIn, claude: RECORDED.agentIn }));
  assert.equal(all.code, 0, all.text);

  const each = [
    await doctor({ ...against(good, { gh: RECORDED.ghIn, claude: RECORDED.agentIn }), packageRoot: packageDeclaring('>=999') }),
    await doctor(against(good, { gh: RECORDED.ghOut, claude: RECORDED.agentIn })),
    await doctor(against(good, { gh: RECORDED.ghIn, claude: RECORDED.agentOut })),
    await doctor(against(bad, { gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn })),
  ];
  for (const ran of each) assert.notEqual(ran.code, 0, ran.text);
});

test('a check that could not be asked does not count as passed, and the status says so', async () => {
  // The third verdict's effect on the exit code, which nothing here held: the test above fails
  // each check with `ok: false`, and none failed one with `ok: null`. Measured rather than
  // argued — counting an unasked check as passed left every test in this file green, so the
  // behaviour was right and defended by nothing.
  //
  // A `not asked` line above a zero exit is the defect the third verdict exists to prevent: a
  // consumer told Rigger is ready by a run that could not reach two of the tools it asks.
  const ran = await doctor(against(checked(starter()), { gh: await notStarted(), claude: await notStarted() }));

  // Two could not be asked and the other two passed, so nothing here failed: whatever makes the
  // status non-zero can only be the two that were never asked.
  assert.ok(ran.text.includes(`${CHECKED.length - 2} of ${CHECKED.length} checks passed`), ran.text);
  assert.equal(
    checkLines(ran.text).filter((line) => line.includes('could not be run')).length,
    2,
    ran.text,
  );
  assert.notEqual(ran.code, 0, ran.text);

  // The same rule at the narrowest interface, so what it rests on is legible: three verdicts,
  // and one of them passes.
  const one = (ok) => report('/anywhere', [{ name: 'a check', ok, detail: 'why' }]);
  assert.equal(one(true).code, 0);
  assert.equal(one(null).code, 1);
  assert.equal(one(false).code, 1);
});

test('the whole report is lines, and carries no stack trace', async () => {
  // The card asks for a line per check without a stack trace. The defect this catches is an error
  // from any check reaching the report whole: `doctor` is run by a consumer setting Rigger up for
  // the first time, and twenty frames of Node internals is what makes them stop reading.
  const ran = await doctor(against(checked('export default {\n'), { gh: RECORDED.ghOut, claude: RECORDED.agentOut, codex: CODEX.signedOut }));

  assert.notEqual(ran.code, 0);
  // A config that will not load names no board to read, so one board line says so.
  assert.equal(checkLines(ran.text).length, UNREAD.length, ran.text);
  assert.doesNotMatch(ran.text, /\n\s+at /, ran.text);
});

/**
 * A fresh clone of this repository, carrying the name it is published under.
 *
 * Cloned from this checkout rather than fetched over the network, so the suite needs neither a
 * connection nor a credential, and the clone holds this branch rather than whatever `main` holds.
 * `origin` is then set to the URL this checkout's own `origin` names, because a clone made from a
 * path has a filesystem path as its remote and `repoSlug` reads `owner/name` out of that remote:
 * a local path is no such thing, and the config `init` writes would name a repository nobody has.
 * Tracked candidate changes are applied through Git so the clone matches the doctor being tested.
 */
function freshClone(from = root) {
  const into = cloneInto(from, join(temporaryDirectory('rigger-clone-'), 'rigger'));
  const patchFile = join(temporaryDirectory('rigger-clone-patch-'), 'candidate.patch');
  const patch = spawnSync('git', ['-C', from, 'diff', '--binary', '--no-color', '--no-ext-diff', '--no-textconv', '--output', patchFile, 'HEAD', '--'], { env: gitEnvironment() });
  assert.ifError(patch.error);
  assert.equal(patch.signal, null, 'reading the tracked candidate patch was interrupted');
  assert.equal(patch.status, 0, patch.stderr.toString());
  if (statSync(patchFile).size > 0) {
    const applied = spawnSync('git', ['-C', into, 'apply', '--binary', patchFile], { env: gitEnvironment() });
    assert.ifError(applied.error);
    assert.equal(applied.signal, null, 'applying the tracked candidate patch was interrupted');
    assert.equal(applied.status, 0, applied.stderr.toString());
  }
  const published = spawnSync('git', ['-C', from, 'remote', 'get-url', 'origin'], { encoding: 'utf8', env: gitEnvironment() });
  assert.equal(published.status, 0, 'this checkout has no `origin`, so the clone has no name to take');
  assert.equal(spawnSync('git', ['-C', into, 'remote', 'set-url', 'origin', published.stdout.trim()], { env: gitEnvironment() }).status, 0);
  return into;
}

test('the real doctor clone carries tracked candidate changes without changing its source repository', () => {
  const source = repositoryIn('rigger-doctor-candidate-');
  writeFileSync(join(source, 'candidate.txt'), 'committed value\n');
  gitIn(source, 'add', 'candidate.txt');
  gitIn(source, 'commit', '-qm', 'committed fixture');
  const published = 'https://github.com/williacj/rigger.git';
  gitIn(source, 'remote', 'add', 'origin', published);
  writeFileSync(join(source, 'added.txt'), 'staged addition\n');
  gitIn(source, 'add', 'added.txt');
  writeFileSync(join(source, 'candidate.txt'), 'tracked candidate value\n');
  const snapshot = () => ({
    head: gitIn(source, 'rev-parse', 'HEAD'),
    index: gitIn(source, 'write-tree'),
    staged: gitIn(source, 'diff', '--cached', '--binary', '--no-ext-diff', '--no-textconv'),
    working: gitIn(source, 'diff', '--binary', '--no-ext-diff', '--no-textconv'),
    status: gitIn(source, 'status', '--porcelain=v1'),
  });
  const before = snapshot();

  const clone = freshClone(source);

  assert.equal(readFileSync(join(clone, 'candidate.txt'), 'utf8'), 'tracked candidate value\n');
  assert.equal(readFileSync(join(clone, 'added.txt'), 'utf8'), 'staged addition\n');
  assert.equal(gitIn(clone, 'remote', 'get-url', 'origin').trim(), published);
  assert.equal(realpathSync(gitIn(clone, 'rev-parse', '--show-toplevel').trim()), realpathSync(clone));
  assert.notEqual(clone, source);
  assert.deepEqual(snapshot(), before);
  assert.equal(readFileSync(join(source, 'candidate.txt'), 'utf8'), 'tracked candidate value\n');
  assert.equal(readFileSync(join(source, 'added.txt'), 'utf8'), 'staged addition\n');
});

test('the real doctor clone carries a tracked patch larger than one MiB without changing its source', () => {
  const source = repositoryIn('rigger-doctor-large-', {
    'candidate.txt': 'committed value\n',
    'binary.dat': Buffer.from([0, 16, 32, 255]),
  });
  const published = 'https://github.com/williacj/rigger.git';
  gitIn(source, 'remote', 'add', 'origin', published);
  const empty = freshClone(source);
  assert.equal(readFileSync(join(empty, 'candidate.txt'), 'utf8'), 'committed value\n');
  assert.deepEqual(readFileSync(join(empty, 'binary.dat')), Buffer.from([0, 16, 32, 255]));
  assert.equal(gitIn(empty, 'status', '--porcelain=v1'), '');

  const text = 'tracked candidate value\n'.repeat(100000);
  const binary = Buffer.from([0, 255, 1, 2, 128]);
  writeFileSync(join(source, 'candidate.txt'), text);
  writeFileSync(join(source, 'binary.dat'), binary);
  writeFileSync(join(source, 'added.txt'), 'staged addition\n');
  gitIn(source, 'add', 'added.txt');
  const measuredPatch = join(temporaryDirectory('rigger-doctor-patch-'), 'candidate.patch');
  const measured = spawnSync('git', ['-C', source, 'diff', '--binary', '--no-color', '--no-ext-diff', '--no-textconv', '--output', measuredPatch, 'HEAD', '--'], { env: gitEnvironment() });
  assert.ifError(measured.error);
  assert.equal(measured.signal, null);
  assert.equal(measured.status, 0, measured.stderr.toString());
  const bytes = statSync(measuredPatch).size;
  assert.ok(bytes > 1048576, `fixture patch has only ${bytes} bytes`);
  console.log(`large doctor candidate patch: ${bytes} bytes`);
  const snapshot = () => ({
    head: gitIn(source, 'rev-parse', 'HEAD'),
    index: gitIn(source, 'write-tree'),
    staged: gitIn(source, 'show', ':added.txt'),
    text: readFileSync(join(source, 'candidate.txt'), 'utf8'),
    binary: readFileSync(join(source, 'binary.dat')),
    addition: readFileSync(join(source, 'added.txt'), 'utf8'),
    status: gitIn(source, 'status', '--porcelain=v1'),
  });
  const before = snapshot();

  const clone = freshClone(source);

  assert.equal(readFileSync(join(clone, 'candidate.txt'), 'utf8'), text);
  assert.equal(readFileSync(join(clone, 'added.txt'), 'utf8'), 'staged addition\n');
  assert.deepEqual(readFileSync(join(clone, 'binary.dat')), binary);
  assert.equal(gitIn(clone, 'remote', 'get-url', 'origin').trim(), published);
  assert.equal(realpathSync(gitIn(clone, 'rev-parse', '--show-toplevel').trim()), realpathSync(clone));
  assert.notEqual(realpathSync(clone), realpathSync(source));
  assert.deepEqual(snapshot(), before);
});

test('doctor passes on a fresh clone of this repository after init', async () => {
  // The card's fourth item, and M0's own exit condition: `rigger doctor` runs against this
  // repository. The defects it catches are the ones only a real repository shows — a config this
  // repository holds that the validator refuses, a `.claude/` `init` would rewrite, a Node floor
  // this checkout cannot meet — none of which a fixture built to pass would ever show.
  //
  // Two of the four checks ask a tool that answers for the host rather than for the repository,
  // and a host with no gh signed in is not a fault in this clone. Those two are handed the
  // answers a signed-in host gives, recorded from the tools themselves; what ties them to the
  // tools is the pair of tests above that assert the relation: the gh one against a stand-in that
  // answers each recorded result (#276), and the agent CLI one against the real CLI. The Node
  // check and the config check run for real against this package and this clone.
  const clone = freshClone();

  const forked = await init({ target: clone, packageRoot: repositoryIn('rigger-package-root-') });
  const ran = await doctor({
    target: clone,
    packageRoot: root,
    ...NO_LAUNCHD,
    ask: answeringEach({ gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn }),
  });

  assert.equal(forked.code, 0, forked.text);
  assert.equal(ran.code, 0, `doctor did not pass on a fresh clone:\n${ran.text}`);
  assert.equal(checkLines(ran.text).length, CHECKED.length, ran.text);
});

test('the command runs the checks in the repository it was called in, from outside that repository', () => {
  // The wiring test: the real bin, the real arguments, a real repository, and every authority
  // asked for real but the forge. `gh` is a recording stand-in first on the child's path, ahead of
  // the refusing `gh` `npm test` puts first (`test/suite.sh`), because the installed one asks
  // github.com (#276). A child that lost this path reaches the refusing one, which fails the run.
  // That the stand-in was asked is what shows the forge check reached `gh` through the bin at all.
  //
  // The defects it catch are `doctor` still answering `not yet implemented`, a
  // verb wired to something that reports nothing, and the surface never awaiting an answer that
  // arrives later — `doctor` imports the consumer's config, so what it hands back is a promise,
  // and a bin that printed it unawaited would print `[object Promise]` and exit zero.
  //
  // The exit code is not asserted here, because two of the four checks answer for the host: a
  // machine with no gh signed in fails this run correctly. What is asserted is that all four ran
  // and that the status agrees with what the report says about them, which holds either way.
  const clone = freshClone();
  const bin = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).bin.rigger;

  const gh = stubGh(RECORDED.ghIn);
  const env = { ...process.env, PATH: stubCodex(CODEX.signedIn).first(stubClaude(RECORDED.agentIn).first(gh.first())) };

  const ran = spawnSync(process.execPath, [join(root, bin), 'doctor'], { cwd: clone, encoding: 'utf8', env });

  const printed = ran.stdout + ran.stderr;
  // The stand-in is asked whether gh is signed in, and then for the board's items, which it
  // answers with gh's sign-in text: the board-sharing line fails on that, and the run exits
  // non-zero, which the last assertion reads off the report.
  // Before either, it is asked `gh --version`, which it answers with the same sign-in text.
  const [version, auth, ...reads] = gh.calls();
  assert.equal(version, '--version', printed);
  assert.equal(auth, 'auth status', printed);
  assert.ok(reads.length > 0, `the board was never read:\n${printed}`);
  for (const read of reads) assert.ok(read.startsWith('api graphql -f query=query ') || /^api repos\/\S+ -X GET$/.test(read), read);
  assert.equal(ran.error, undefined);
  assert.doesNotMatch(printed, /not yet implemented/, printed);
  assert.doesNotMatch(printed, /object Promise/, printed);
  for (const name of CHECKED) {
    assert.ok(printed.includes(name), `the command never reported \`${name}\`:\n${printed}`);
  }
  assert.equal(ran.status === 0, /^rigger doctor: (\d+) of \1 checks passed/.test(printed), printed);
  // The agent CLI line as this repository's `doctor` prints it, read off a run at 4f017db: the
  // defect this catches is the adapter map handing `doctor` another question, or none.
  assert.ok(printed.includes('\n  ok         agent CLI authentication: `claude auth status --json` says it is signed in; `codex login status` says it is signed in\n'), printed);
});

/** The repository and board the starter config names, which the fake `gh` answers for. */
const STARTER_BOARD = { repo: 'acme/widgets', project: 12 };

/** An issue of the repository the starter config names. */
const ours = (number) => ({ type: 'issue', repository: STARTER_BOARD.repo, number, title: `Card ${number}`, column: 'Ready' });

/** An issue of the repository `repository`, which is not the one the starter config names. */
const theirs = (repository, number) => ({ type: 'issue', repository, number, title: `Theirs ${number}`, column: 'Ready' });

/**
 * Runs `doctor` against a repository holding `source`, with a fake `gh` holding `items` on the
 * board numbered `project` first on the `PATH` every `gh` request is spawned under. `gh auth
 * status` and the agent CLI are answered as a signed-in host answers them, so the board-sharing
 * check alone decides the status; with `auth` false, `gh auth status` goes to the fake `gh` too,
 * which records it and does not model it. It returns the run, every command the fake `gh` was
 * sent, the fake board's write record, and the fake's directory.
 */
async function sharing(items, options = {}) {
  return onFakeBoard({ ...STARTER_HELD, items }, options);
}

/**
 * The board the starter config describes, as the fake board holds one: its five columns, and its
 * priority field with the three options it declares. Written out rather than read from the
 * starter, so a starter that drifted from it shows as a failing board line.
 */
const STARTER_HELD = {
  columns: ['Ready', 'Coding', 'Review', 'Owner', 'Done'],
  fields: [{ name: 'Priority', options: ['High', 'Normal', 'Low'] }],
};

/**
 * Runs `doctor` as `sharing` does, with the fake `gh` holding `board`, a fake board model, under
 * `owner` where one is given and under the repository's owner otherwise.
 */
async function onFakeBoard(board, { source = starter(), project = STARTER_BOARD.project, auth = true, owner } = {}) {
  const fake = installFakeGh(temporaryDirectory('rigger-doctor-gh-'), { ...STARTER_BOARD, owner, project, board });
  const path = `${dirname(fake.gh)}${delimiter}${process.env.PATH}`;
  const ask = (command, args) => {
    if (command === 'claude') return RECORDED.agentIn;
    // A config Rigger refuses has every adapter asked (ruling 18 on #467), Codex among them.
    if (command === 'codex') return CODEX.signedIn;
    if (command === 'gh' && auth && args[0] === 'auth') return RECORDED.ghIn;
    if (command === 'gh' && args[0] === '--version') return RECORDED.ghVersion;
    if (command === 'gh' && args[0] === 'api') {
      const gate = gateAnswer(args);
      if (gate !== null) return gate;
      const policy = eventPolicyAnswer(args);
      if (policy !== null) return policy;
    }
    return spawnSync(command, args, { encoding: 'utf8', env: { ...gitEnvironment(), PATH: path } });
  };
  const ran = await doctor({ target: checked(source), packageRoot: packageDeclaring('>=0'), ask, ...NO_LAUNCHD });
  return { ran, sent: fake.sent(), writes: (await fake.model()).writes(), path };
}

/** The report's board-sharing lines. */
const sharingLines = (text) => checkLines(text).filter((line) => line.includes('board sharing'));

/** Every `owner/name` a line names. */
const repositoriesIn = (line) => line.match(/[\w.-]+\/[\w.-]+/g) ?? [];

// proves R-WORK-8
test('given a board holding items from two other repositories, doctor prints one board-sharing line, which fails and names exactly those two', async () => {
  const { ran } = await sharing([ours(1), theirs('other/one', 7), ours(2), theirs('Other/Two', 8), theirs('other/one', 9)]);

  const lines = sharingLines(ran.text);
  assert.equal(lines.length, 1, ran.text);
  assert.match(lines[0], /^\s*failed\s/, lines[0]);
  // Both directions: every repository the line names is one of the two, and each of the two is named.
  const named = repositoriesIn(lines[0]);
  assert.deepEqual(named.filter((repository) => !['other/one', 'Other/Two'].includes(repository)), [], lines[0]);
  assert.deepEqual(['other/one', 'Other/Two'].filter((repository) => !named.includes(repository)), [], lines[0]);
});

// proves R-WORK-8
test("given a board holding only the repository's issues and pull requests and draft issues, doctor's board-sharing line passes", async () => {
  const { ran } = await sharing([
    ours(1),
    { type: 'pullRequest', repository: STARTER_BOARD.repo, number: 2, title: 'Our PR', column: 'Ready' },
    { type: 'draftIssue', title: 'A thought', column: 'Ready' },
  ]);

  const lines = sharingLines(ran.text);
  assert.equal(lines.length, 1, ran.text);
  assert.match(lines[0], /^\s*ok\s/, lines[0]);
});

test("given a board holding a redacted item, doctor's board-sharing line fails and says an item it cannot read is on the board", async () => {
  // The fake gh's answer for the redacted item is constructed from the schema, not captured.
  const { ran } = await sharing([ours(1), { type: 'redacted' }]);

  const [line] = sharingLines(ran.text);
  assert.match(line, /^\s*failed\s/, line);
  assert.match(line, /1 item it cannot read/, line);
});

// proves R-WORK-8
test('given a board holding an item from another repository, doctor exits non-zero, where the same board without it exits zero', async () => {
  const shared = await sharing([ours(1), theirs('other/one', 7)]);
  const alone = await sharing([ours(1)]);

  assert.notEqual(shared.ran.code, 0, shared.ran.text);
  assert.equal(alone.ran.code, 0, alone.ran.text);
});

test("when the board cannot be read, the board-sharing line fails and carries the forge adapter's failure message", async () => {
  // The fake gh holds board 13, and the config names board 12, which gh answers is not there.
  const { ran, path } = await sharing([ours(1)], { project: 13 });

  const held = process.env.PATH;
  process.env.PATH = path;
  let message;
  try {
    await readSide({ repo: STARTER_BOARD.repo, project: STARTER_BOARD.project, columns: {} }, { emitter: UNKILLED }).readOtherRepositories();
  } catch (error) {
    message = error.message;
  } finally {
    process.env.PATH = held;
  }
  assert.ok(message, 'the read side read a board the fake gh does not hold, so this proves nothing');

  const [line] = sharingLines(ran.text);
  assert.match(line, /^\s*failed\s/, line);
  assert.ok(line.includes(message), `${line}\ndoes not carry\n${message}`);
});

test("doctor's board checks, the board-sharing check among them, send no mutation, as the fake gh records every command they are sent", async () => {
  // Every gh command doctor sends goes to the fake, `gh auth status` included. Each board is one a
  // check fails on, or the one they all pass on, since a check that wrote would write to mend a
  // board it found wanting.
  const items = [ours(1), theirs('other/one', 7), { type: 'redacted' }];
  const boards = [
    [{ ...STARTER_HELD, items }, {}],
    [{ ...STARTER_HELD, items, columns: ['Ready', 'Coding'] }, {}],
    [{ ...STARTER_HELD, items, fields: [{ name: 'Priority', options: ['High', 'Urgent'] }] }, {}],
    [{ ...STARTER_HELD, items, fields: [{ name: 'Priority', type: 'TEXT' }] }, {}],
    [{ ...STARTER_HELD, items }, { project: 13 }],
  ];
  for (const [board, options] of boards) {
    const { sent, writes } = await onFakeBoard(board, { ...options, auth: false });

    const reads = sent.filter((args) => args[0] === 'api');
    assert.ok(reads.some((args) => args[3].includes('fields(')), 'doctor sent the fake gh no field read, so this proves nothing');
    assert.ok(reads.some((args) => args[3].includes('items(')), 'doctor sent the fake gh no item read, so this proves nothing');
    for (const args of sent.filter((sentArgs) => sentArgs[0] !== 'api')) assert.deepEqual(args, ['auth', 'status']);
    for (const args of reads) {
      assert.deepEqual(args.slice(0, 3), ['api', 'graphql', '-f'], args.join(' '));
      assert.match(args[3], /^query=query \{/, args[3]);
      assert.doesNotMatch(args[3], /mutation/, args[3]);
    }
    assert.deepEqual(writes, []);
  }
});

test('given a config the validator refuses, doctor prints no board-sharing line and sends no request addressing the board', async () => {
  const source = starter().replace(/^\s*repo:.*$/m, '');
  assert.notDeepEqual(validate((await import(pathToFileURL(join(checked(source), CONFIG)))).default), []);

  const { ran, sent } = await sharing([ours(1), theirs('other/one', 7)], { source });

  assert.deepEqual(sharingLines(ran.text), [], ran.text);
  assert.deepEqual(sent, []);
});

test('the checks doctor names are the four it named at 434b48b, the board-sharing check, and the board lines, compared both ways', async () => {
  // Written out by hand: the four names `doctor` printed at 434b48b, the one #289 adds, and the
  // board lines #236 adds for the starter config's five columns, and for a config it refuses.
  const expected = [
    'Node version', 'gh version', 'gh authentication', 'agent CLI authentication', 'config validity',
    'board sharing',
    'board reachability',
    'board column ready', 'board column coding', 'board column review', 'board column owner', 'board column done',
    'board priority',
    'board checks',
    'gate check required',
    'admission',
  ];
  const { ran } = await sharing([ours(1)]);
  const refused = await sharing([ours(1)], { source: starter().replace(/^\s*repo:.*$/m, '') });

  const names = [...namesIn(ran.text), ...namesIn(refused.ran.text)];
  assert.deepEqual(names.filter((name) => !expected.includes(name)), [], `${ran.text}\n${refused.ran.text}`);
  assert.deepEqual(expected.filter((name) => !names.includes(name)), [], `${ran.text}\n${refused.ran.text}`);
});

/** The report's lines naming the check `name`, as the report writes it: after the verdict, before the colon. */
const linesOf = (text, name) => checkLines(text).filter((line) => line.trim().match(/^(?:ok|failed|not asked)\s+([^:]+):/)?.[1] === name);

/** The name each line of a report gives its check, in report order. */
const namesIn = (text) => checkLines(text).map((line) => line.trim().match(/^(?:ok|failed|not asked)\s+([^:]+):/)?.[1]);

test('given a config the validator refuses, doctor prints one board line, saying the board was not checked because the config was refused', async () => {
  const source = starter().replace(/^\s*repo:.*$/m, '');
  assert.notDeepEqual(validate((await import(pathToFileURL(join(checked(source), CONFIG)))).default), []);

  const { ran, sent } = await onFakeBoard(STARTER_HELD, { source });

  const board = checkLines(ran.text).filter((line, index) => namesIn(ran.text)[index].startsWith('board'));
  assert.equal(board.length, 1, ran.text);
  assert.match(board[0], /not checked/, board[0]);
  assert.match(board[0], /config was refused/, board[0]);
  assert.deepEqual(sent, []);
});

test('doctor prints one line per declared column, and only the column whose display name is no Status option fails, naming its key and display name', async () => {
  // The board holds `Needs Owner` where the starter declares `owner: 'Owner'`.
  const { ran } = await onFakeBoard({ ...STARTER_HELD, columns: ['Ready', 'Coding', 'Review', 'Needs Owner', 'Done'] });

  for (const key of ['ready', 'coding', 'review', 'done']) {
    const lines = linesOf(ran.text, `board column ${key}`);
    assert.equal(lines.length, 1, ran.text);
    assert.match(lines[0], /^\s*ok\s/, lines[0]);
  }
  const [owner, ...more] = linesOf(ran.text, 'board column owner');
  assert.deepEqual(more, [], ran.text);
  assert.match(owner, /^\s*failed\s/, owner);
  assert.ok(owner.includes('owner (Owner)'), owner);
  assert.notEqual(ran.code, 0, ran.text);
});

test("when the configured board cannot be read, the reachability line fails, carrying the read side's message naming the board, its owner and gh's first line", async () => {
  // The fake gh holds board 13, and the config names board 12, which gh answers is not there.
  const { ran, path } = await onFakeBoard(STARTER_HELD, { project: 13 });

  const held = process.env.PATH;
  process.env.PATH = path;
  let message;
  try {
    await readSide({ repo: STARTER_BOARD.repo, project: STARTER_BOARD.project, columns: {} }, { emitter: UNKILLED }).readFieldTypes();
  } catch (error) {
    message = error.message;
  } finally {
    process.env.PATH = held;
  }
  assert.ok(message, 'the read side read a board the fake gh does not hold, so this proves nothing');

  const lines = linesOf(ran.text, 'board reachability');
  assert.equal(lines.length, 1, ran.text);
  assert.match(lines[0], /^\s*failed\s/, lines[0]);
  assert.ok(lines[0].includes(message), `${lines[0]}\ndoes not carry\n${message}`);
  // What that message names, read off the fake gh's own answer rather than the adapter's.
  assert.ok(lines[0].includes('board 12'), lines[0]);
  assert.ok(lines[0].includes("acme's board 12"), lines[0]);
  assert.ok(lines[0].includes('gh: Could not resolve to a ProjectV2 with the number 12.'), lines[0]);
});

/** The login each board request the fake gh was sent finds its board under, one per request. */
const ownersAsked = (sent) => sent.filter((args) => args[0] === 'api')
  .map((args) => args[3].match(/repositoryOwner\(login: "([^"]*)"\)/)?.[1] ?? null);

test("given a config declaring a board owner other than the repository's, every request the reachability check and the other board checks send addresses the board under the declared owner", async () => {
  const source = starter().replace('board: { ', "board: { owner: 'octo-org', ");
  const declared = (await import(pathToFileURL(join(checked(source), CONFIG)))).default;
  assert.equal(declared.board.owner, 'octo-org', 'the starter names its board in a form this test does not extend');
  assert.deepEqual(validate(declared), []);

  // The fake gh holds the board under `octo-org` alone, so a request addressing `acme` fails.
  const { ran, sent } = await onFakeBoard(STARTER_HELD, { source, owner: 'octo-org', auth: false });

  const owners = ownersAsked(sent);
  assert.ok(owners.length > 0, 'doctor sent the fake gh no board request, so this proves nothing');
  assert.deepEqual(owners.filter((owner) => owner !== 'octo-org'), [], sent.map((args) => args.join(' ')).join('\n'));
  assert.match(linesOf(ran.text, 'board reachability')[0], /^\s*ok\s/, ran.text);
});

test("given a config declaring no board owner, every request the reachability check and the other board checks send addresses the board under the repository's owner", async () => {
  const declared = (await import(pathToFileURL(join(checked(starter()), CONFIG)))).default;
  assert.equal(Object.hasOwn(declared.board, 'owner'), false, 'the starter declares a board owner, so this proves nothing');

  const { ran, sent } = await onFakeBoard(STARTER_HELD, { auth: false });

  const owners = ownersAsked(sent);
  assert.ok(owners.length > 0, 'doctor sent the fake gh no board request, so this proves nothing');
  assert.deepEqual(owners.filter((owner) => owner !== 'acme'), [], sent.map((args) => args.join(' ')).join('\n'));
  assert.match(linesOf(ran.text, 'board reachability')[0], /^\s*ok\s/, ran.text);
});

test('doctor exits non-zero when any board line fails, and zero on the board where every line passes', async () => {
  const passing = await onFakeBoard(STARTER_HELD);
  assert.equal(passing.ran.code, 0, passing.ran.text);

  const failing = [
    [STARTER_HELD, { project: 13 }, 'board reachability'],
    [{ ...STARTER_HELD, columns: ['Ready', 'Coding', 'Review', 'Done'] }, {}, 'board column owner'],
    [{ ...STARTER_HELD, fields: [] }, {}, 'board priority'],
    [{ ...STARTER_HELD, fields: [{ name: 'Priority', type: 'TEXT' }] }, {}, 'board priority'],
    [{ ...STARTER_HELD, fields: [{ name: 'Priority', options: ['High', 'Normal'] }] }, {}, 'board priority'],
  ];
  for (const [board, options, name] of failing) {
    const { ran } = await onFakeBoard(board, options);
    assert.match(linesOf(ran.text, name)[0], /^\s*failed\s/, ran.text);
    assert.notEqual(ran.code, 0, ran.text);
  }
});

/** The report's one priority line, asserted to be one. */
function priorityLine(text) {
  const lines = linesOf(text, 'board priority');
  assert.equal(lines.length, 1, text);
  return lines[0];
}

test('the priority line fails when the declared field is not on the board, naming it', async () => {
  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [{ name: 'Urgency', options: ['High', 'Normal', 'Low'] }] });

  const line = priorityLine(ran.text);
  assert.match(line, /^\s*failed\s/, line);
  assert.match(line, /no field named Priority/, line);
  assert.notEqual(ran.code, 0, ran.text);
});

test('the priority line fails when the declared field is not a single-select field, naming its type', async () => {
  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [{ name: 'Priority', type: 'TEXT' }] });

  const line = priorityLine(ran.text);
  assert.match(line, /^\s*failed\s/, line);
  assert.match(line, /\bTEXT\b/, line);
  assert.notEqual(ran.code, 0, ran.text);
});

test('the priority line fails when an option is on the board and not in the config, or in the config and not on the board, naming each', async () => {
  // The starter declares High, Normal and Low; the board holds High, Normal, Urgent and Someday.
  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [{ name: 'Priority', options: ['Urgent', 'High', 'Normal', 'Someday'] }] });

  const line = priorityLine(ran.text);
  assert.match(line, /^\s*failed\s/, line);
  for (const option of ['Urgent', 'Someday', 'Low']) assert.match(line, new RegExp(`\\b${option}\\b`), line);
  // The two options on both sides are named by neither half.
  for (const option of ['High', 'Normal']) assert.doesNotMatch(line, new RegExp(`\\b${option}\\b`), line);
  assert.notEqual(ran.code, 0, ran.text);
});

test('the priority line passes when the board holds exactly the declared options in a different order', async () => {
  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [{ name: 'Priority', options: ['Low', 'High', 'Normal'] }] });

  assert.match(priorityLine(ran.text), /^\s*ok\s/, ran.text);
  assert.equal(ran.code, 0, ran.text);
});

test('the priority line passes when the declared field is the one holding the columns, whose options match in a different order', async () => {
  // `Status` is a single-select field the validator accepts as the priority field.
  const source = starter().replace(/priority: \{[^}]*\}/, "priority: { field: 'Status', options: ['Done', 'Owner', 'Review', 'Coding', 'Ready'] }");
  assert.deepEqual(validate((await import(pathToFileURL(join(checked(source), CONFIG)))).default), []);
  assert.match(source, /field: 'Status'/, 'the starter declares its priority in a form this test does not replace');

  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [] }, { source });

  const line = priorityLine(ran.text);
  assert.match(line, /^\s*ok\s/, line);
  assert.equal(ran.code, 0, ran.text);
});

test('beside a card holding more than 100 labels, a priority field holding the columns fails naming exactly the options on one side only', async () => {
  // The board's columns are the starter's five; the declaration drops Done and adds Someday.
  const source = starter().replace(/priority: \{[^}]*\}/, "priority: { field: 'Status', options: ['Ready', 'Coding', 'Review', 'Owner', 'Someday'] }");
  assert.deepEqual(validate((await import(pathToFileURL(join(checked(source), CONFIG)))).default), []);

  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [], items: [overLabelled()] }, { source });

  const line = priorityLine(ran.text);
  assert.match(line, /^\s*failed\s/, line);
  for (const option of ['Done', 'Someday']) assert.match(line, new RegExp(`\\b${option}\\b`), line);
  for (const option of ['Ready', 'Coding', 'Review', 'Owner']) assert.doesNotMatch(line, new RegExp(`\\b${option}\\b`), line);
});

/** An issue of the repository holding more labels than the read side reads of a card. */
const overLabelled = () => ({ ...ours(1), labels: Array.from({ length: 101 }, (_, index) => `label-${index}`) });

/** The starter with its priority declaring `options`, in that order. */
const declaringPriority = (options) => starter().replace(/priority: \{[^}]*\}/, `priority: { field: 'Priority', options: ${JSON.stringify(options)} }`);

test('beside a card holding more than 100 labels, the priority line passes when the field holds exactly the declared options in another order', async () => {
  const source = declaringPriority(['High', 'Low']);
  assert.match(source, /options: \["High","Low"\]/, 'the starter declares its priority in a form this test does not replace');

  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [{ name: 'Priority', options: ['Low', 'High'] }], items: [overLabelled()] }, { source });

  assert.match(priorityLine(ran.text), /^\s*ok\s/, ran.text);
});

test('beside a card holding more than 100 labels, the priority line fails naming exactly the options on one side only', async () => {
  const source = declaringPriority(['High', 'Low']);

  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [{ name: 'Priority', options: ['Urgent', 'High'] }], items: [overLabelled()] }, { source });

  const line = priorityLine(ran.text);
  assert.match(line, /^\s*failed\s/, line);
  for (const option of ['Urgent', 'Low']) assert.match(line, new RegExp(`\\b${option}\\b`), line);
  assert.doesNotMatch(line, /\bHigh\b/, line);
});

test('given a config declaring no priority, the priority line passes and says no priority field is declared', async () => {
  const source = starter().replace(/, priority: \{[^}]*\}/, '');
  assert.doesNotMatch(source, /priority:/, 'the starter declares its priority in a form this test does not remove');

  const { ran } = await onFakeBoard({ ...STARTER_HELD, fields: [] }, { source });

  const line = priorityLine(ran.text);
  assert.match(line, /^\s*ok\s/, line);
  assert.match(line, /no priority field is declared/, line);
});

test('given a board the fake gh holds, doctor prints one board reachability line, which passes', async () => {
  const { ran } = await onFakeBoard(STARTER_HELD);

  const lines = linesOf(ran.text, 'board reachability');
  assert.equal(lines.length, 1, ran.text);
  assert.match(lines[0], /^\s*ok\s/, lines[0]);
});

test('doctor asks each provider\'s CLI whether it is signed in with the argv that provider\'s adapter names', async () => {
  // Ruling 1 Q1 on #467: the adapter is the one place Rigger holds a fact about its CLI. The
  // defect this catches is a second copy of the question in `doctor`, which goes on asking the old
  // one once the adapter's changes.
  for (const [provider, adapter] of Object.entries(ADAPTERS)) {
    assert.deepEqual(ADAPTERS[provider].auth, adapter.auth, provider);
  }
  const asked = [];
  await agentAuth({ ask: async (command, args) => { asked.push([command, ...args]); return RECORDED.agentIn; } });
  assert.deepEqual(asked, Object.values(ADAPTERS).map((adapter) => adapter.auth));
});

/**
 * What `codex login status` answered, recorded with codex-cli 0.159.2 on 2026-10-03: signed in with
 * ChatGPT, and with `CODEX_HOME` an empty directory. It writes its line to standard error.
 */
const CODEX = {
  signedIn: { status: 0, stdout: '', stderr: 'Logged in using ChatGPT\n' },
  signedOut: { status: 1, stdout: '', stderr: 'Not logged in\n' },
};

/** A separate repository holding this checkout's live config, so doctor may inspect it. */
const ownConfig = () => checked(readFileSync(join(root, CONFIG), 'utf8'));

test('this repository doctor asks both agent CLIs and passes when each records signed in', async () => {
  const ask = answeringEach({ gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn });
  const ran = await doctor({ ...against(ownConfig(), {}), ask });
  const [line] = checkLines(ran.text).filter((each) => each.includes('agent CLI authentication'));
  assert.equal(ran.code, 0, ran.text);
  assert.ok(line.includes('  ok         agent CLI authentication:'), line);
  assert.match(line, /`claude auth status --json` says it is signed in; `codex login status` says it is signed in/);
  assert.deepEqual(ask.asked.filter((command) => command.startsWith('claude ') || command.startsWith('codex ')), ['claude auth status --json', 'codex login status']);
});

test('this repository doctor fails the agent CLI line when codex records signed out', async () => {
  const ran = await doctor(against(ownConfig(), { gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedOut }));
  const [line] = checkLines(ran.text).filter((each) => each.includes('agent CLI authentication'));
  assert.equal(ran.code, 1, ran.text);
  assert.match(line, /failed +agent CLI authentication:.*`codex login status` says it is signed out/);
});

test('this repository doctor cannot pass when codex login status cannot start', async () => {
  const ran = await doctor(against(ownConfig(), { gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: await notStarted() }));
  const [line] = checkLines(ran.text).filter((each) => each.includes('agent CLI authentication'));
  assert.equal(ran.code, 1, ran.text);
  assert.match(line, /not asked +agent CLI authentication:.*`codex login status` could not be run here:/);
});

/** The starter config with its engineer role run by Codex. */
const codexStarter = () => {
  const source = starter().replace("engineer: { agent: '.claude/agents/engineer.md', provider: 'claude'", "engineer: { agent: '.claude/agents/engineer.md', provider: 'codex'");
  assert.notEqual(source, starter(), 'the starter config names no engineer run by Claude Code to change');
  return source;
};

test('the agent CLI check reads each adapter\'s own answer to whether its CLI is signed in, and holds no reader of its own', async () => {
  // Ruling 18 on #467: the adapter carries the reader beside its `auth`. The defect this catches is
  // a reader left in `doctor`, which reads every CLI's answer as Claude Code's JSON.
  const asked = [];
  const ask = async (command, args) => { asked.push([command, ...args].join(' ')); return { status: 0, stdout: 'anything', stderr: '' }; };
  const yes = { name: 'yes', auth: ['yes-cli', 'whoami'], signedIn: () => true };
  const no = { name: 'no', auth: ['no-cli', 'whoami'], signedIn: () => false };

  assert.equal((await agentAuth({ ask, adapters: { yes } })).ok, true);
  assert.equal((await agentAuth({ ask, adapters: { no } })).ok, false);
  assert.equal((await agentAuth({ ask, adapters: { yes, no } })).ok, false);
  assert.deepEqual(asked, ['yes-cli whoami', 'no-cli whoami', 'yes-cli whoami', 'no-cli whoami']);

  const source = readFileSync(join(root, 'src', 'cli', 'doctor.mjs'), 'utf8');
  assert.doesNotMatch(source, /loggedIn/, 'doctor.mjs reads Claude Code\'s `loggedIn` itself');
});

test('the agent CLI check reads the recorded answers of `codex login status` through the Codex adapter, signed in and signed out', async () => {
  assert.equal((await agentAuth({ ask: answering(CODEX.signedIn), adapters: { codex: ADAPTERS.codex } })).ok, true);
  assert.equal((await agentAuth({ ask: answering(CODEX.signedOut), adapters: { codex: ADAPTERS.codex } })).ok, false);
  const said = await agentAuth({ ask: answering(CODEX.signedIn), adapters: { codex: ADAPTERS.codex } });
  assert.equal(said.detail, '`codex login status` says it is signed in');
});

test('given a config naming only claude, the agent CLI check asks only Claude Code, and given none it can read, every adapter', async () => {
  // Ruling 18 on #467: `doctor` asks the providers the config's roles name, so a consumer using no
  // Codex sees no Codex line it cannot act on (`R-OPTION-1`), and every adapter where it reads no
  // valid config.
  const named = answering(RECORDED.agentIn);
  await agentAuth({ ask: named, target: checked(starter()) });
  assert.deepEqual(named.asked, ['claude auth status --json']);

  const unread = answering(RECORDED.agentIn);
  await agentAuth({ ask: unread, target: checked('export default {\n') });
  assert.deepEqual(unread.asked, Object.values(ADAPTERS).map((adapter) => adapter.auth.join(' ')));
});

test('rigger doctor, given a config whose role names provider codex, prints an agent CLI authentication line for Codex', async () => {
  const ran = await doctor(against(checked(codexStarter()), { gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn }));

  const [line] = checkLines(ran.text).filter((each) => each.includes('agent CLI authentication'));
  assert.ok(line.includes('`codex login status` says it is signed in'), ran.text);
  assert.ok(line.includes('`claude auth status --json` says it is signed in'), ran.text);
});

/**
 * The starter config, read as the module it is, with `change` applied to it, written as a config
 * file `doctor` can be pointed at. Every role in the starter runs on `claude`, so the one `codex`
 * each change writes is the only one the config names. The config is checked valid first, since
 * `doctor` asks every adapter for one it cannot read.
 */
async function starterWith(change) {
  const { default: config } = await import(`data:text/javascript,${encodeURIComponent(starter())}`);
  const changed = change(structuredClone(config));
  assert.deepEqual(validate(changed), [], 'the changed starter config is refused, so doctor would ask every adapter and the row would prove nothing');
  return checked(`export default ${JSON.stringify(changed)};\n`);
}

/** Asserts the agent CLI check, pointed at `config`, asks Claude Code's and Codex's CLIs, and nothing else. */
async function asksCodex(config) {
  const asked = answering(RECORDED.agentIn);
  await agentAuth({ ask: asked, target: config });
  assert.deepEqual(asked.asked.sort(), ['claude auth status --json', 'codex login status']);
}

/** Asserts every role `config` holds runs on `claude`, so the change under test is the one source naming codex. */
async function rolesAllClaude(config) {
  const { default: written } = await import(pathToFileURL(join(config, CONFIG)).href);
  assert.ok(Object.values(written.roles).every((role) => role.provider === 'claude'), JSON.stringify(written.roles));
}

test('given a config whose one codex is a role\'s provider, the agent CLI check asks codex login status beside Claude Code', async () => {
  await asksCodex(await starterWith((config) => ({ ...config, roles: { ...config.roles, pm: { ...config.roles.pm, provider: 'codex' } } })));
});

test('given a config whose roles are all claude and whose one codex is a providerLabels value, the agent CLI check asks codex login status beside Claude Code', async () => {
  const config = await starterWith((given) => ({ ...given, roles: { ...given.roles, engineer: { ...given.roles.engineer, providerLabels: { 'maker:codex': 'codex' } } } }));
  await rolesAllClaude(config);
  await asksCodex(config);
});

test('given a config whose roles are all claude and whose one codex is a judge\'s fixed provider, the agent CLI check asks codex login status beside Claude Code', async () => {
  const config = await starterWith((given) => ({ ...given, kinds: { ...given.kinds, change: { ...given.kinds.change, judges: [{ role: 'reviewer', provider: 'codex' }] } } }));
  await rolesAllClaude(config);
  await asksCodex(config);
});

test('given a config whose roles are all claude and whose one codex is a value of a judge\'s map, the agent CLI check asks codex login status beside Claude Code', async () => {
  const config = await starterWith((given) => ({ ...given, kinds: { ...given.kinds, change: { ...given.kinds.change, judges: [{ role: 'reviewer', provider: { claude: 'codex' } }] } } }));
  await rolesAllClaude(config);
  await asksCodex(config);
});

/** The gate's settings, shaped as #659's attack measured the environment endpoints. */
const gateEnvironment = () => ({
  can_admins_bypass: false,
  deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
  branch_policies: [{ name: 'main', type: 'branch' }],
  variables: { GATE_APP_ID: '5291719' },
  secrets: ['GATE_APP_PRIVATE_KEY'],
});
const gateRule = (integration_id = 5291719) => ({ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'rigger/gate', integration_id }] } });

/** A recorded-shape gate answer, or null for a request owned by another doctor check. */
function gateAnswer(args, { branch = 'main', rules = [gateRule()], protection, environment = gateEnvironment(), failures = {} } = {}) {
  if (args[1] === 'graphql') {
    if (!args[3].includes('defaultBranchRef')) return null;
    return failures.defaultBranch ?? answered({ repository: { defaultBranchRef: { name: branch, target: { oid: 'a'.repeat(40) } } } });
  }
  const path = args[1].split('/').slice(3).join('/');
  if (failures[path]) return { status: 1, stdout: '', stderr: failures[path] };
  const json = (body) => ({ status: 0, stdout: JSON.stringify(body), stderr: '' });
  const absent = { status: 1, stdout: '', stderr: 'gh: Not Found (HTTP 404)' };
  if (path === `rules/branches/${encodeURIComponent(branch)}?per_page=100&page=1`) return json(rules.filter((r) => r.enforcement === undefined || r.enforcement === 'active'));
  if (path === `branches/${encodeURIComponent(branch)}/protection`) return protection ? json(protection) : { ...absent, stderr: 'gh: Branch not protected (HTTP 404)' };
  if (!path.startsWith('environments/gate')) return null;
  if (environment === null) return absent;
  if (path === 'environments/gate') return json(environment);
  if (path.includes('deployment-branch-policies?')) {
    const page = Number(new URLSearchParams(path.split('?')[1]).get('page'));
    return json({ total_count: environment.branch_policies.length, branch_policies: environment.branch_policies.slice((page - 1) * 100, page * 100) });
  }
  if (path === 'environments/gate/variables/GATE_APP_ID') return Object.hasOwn(environment.variables, 'GATE_APP_ID') ? json({ name: 'GATE_APP_ID', value: environment.variables.GATE_APP_ID }) : absent;
  if (path === 'environments/gate/secrets/GATE_APP_PRIVATE_KEY') return environment.secrets.includes('GATE_APP_PRIVATE_KEY') ? json({ name: 'GATE_APP_PRIVATE_KEY' }) : absent;
  assert.fail(`unexpected gate read: ${args.join(' ')}`);
}

/** A complete doctor run with each gate read recorded and every other check passing. */
async function gateReport(state = {}, source = starter()) {
  const fallback = answeringEach({ gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn });
  const sent = [];
  const callers = [];
  const ask = (command, args) => {
    const gate = command === 'gh' && args[0] === 'api' ? gateAnswer(args, state) : null;
    if (gate === null) return fallback(command, args);
    sent.push(args);
    callers.push(new Error().stack.split('\n')[2].trim().split(' ')[1]);
    return gate;
  };
  const target = source === null ? repositoryIn('rigger-gate-config-') : checked(source);
  const ran = await doctor({ ...against(target, {}), ask });
  const lines = linesOf(ran.text, 'gate check required');
  assert.equal(lines.length, 1, ran.text);
  return { ran, line: lines[0], sent, callers };
}

test('gate line keeps its whole verdict for every deployment policy answer', async () => {
  const pass = '  ok         gate check required: rigger/gate is required on main; environment gate, GATE_APP_ID and GATE_APP_PRIVATE_KEY pass; Actions event policy "rigger gate events" covers .github/workflows/rigger-gate.yml and allows its events';
  const policyFault = "  failed     gate check required: environment gate's deployment-branch policy must admit only branch main";
  const unreadable = "  failed     gate check required: environment gate's deployment-branch policy list is absent, or not readable with this token";
  const missing = '  failed     gate check required: readEnvironment on board 12 failed: reading environment gate in acme/widgets, gh answered no deployment-branch policy';
  const withoutPolicy = gateEnvironment();
  delete withoutPolicy.deployment_branch_policy;
  const cases = [
    ['default branch', {}, pass],
    ['null policy', { environment: { ...gateEnvironment(), deployment_branch_policy: null } }, policyFault],
    ['protected branches', { environment: { ...gateEnvironment(), deployment_branch_policy: { protected_branches: true, custom_branch_policies: true } } }, policyFault],
    ['no custom policies', { environment: { ...gateEnvironment(), deployment_branch_policy: { protected_branches: false, custom_branch_policies: false } } }, policyFault],
    ['another branch', { environment: { ...gateEnvironment(), branch_policies: [{ name: 'other', type: 'branch' }] } }, policyFault],
    ['tag', { environment: { ...gateEnvironment(), branch_policies: [{ name: 'main', type: 'tag' }] } }, policyFault],
    ['two policies', { environment: { ...gateEnvironment(), branch_policies: [{ name: 'main', type: 'branch' }, { name: 'other', type: 'branch' }] } }, policyFault],
    ['unreadable list', { failures: { 'environments/gate/deployment-branch-policies?per_page=100&page=1': 'gh: Not Found (HTTP 404)' } }, unreadable],
    ['missing policy field', { environment: withoutPolicy }, missing],
    ['missing protected flag', { environment: { ...gateEnvironment(), deployment_branch_policy: { custom_branch_policies: true } } }, policyFault],
    ['non-boolean protected flag', { environment: { ...gateEnvironment(), deployment_branch_policy: { protected_branches: 'false', custom_branch_policies: true } } }, policyFault],
    ['non-boolean custom flag', { environment: { ...gateEnvironment(), deployment_branch_policy: { protected_branches: false, custom_branch_policies: 'true' } } }, policyFault],
  ];
  for (const [title, state, expected] of cases) {
    const { line } = await gateReport(state);
    assert.equal(line, expected, title);
  }
});

test('readEnvironment answers every deployment policy shape without forge field names', async () => {
  const normal = { protected_branches: false, custom_branch_policies: true };
  const cases = [
    ['default branch', normal, [{ id: 1, name: 'main', type: 'branch' }]],
    ['no policy', null, []],
    ['protected branches', { protected_branches: true, custom_branch_policies: true }, []],
    ['no custom policies', { protected_branches: false, custom_branch_policies: false }, []],
    ['another branch', normal, [{ id: 2, name: 'other', type: 'branch' }]],
    ['tag', normal, [{ id: 3, name: 'main', type: 'tag' }]],
    ['two policies', normal, [{ id: 1, name: 'main', type: 'branch' }, { id: 2, name: 'other', type: 'branch' }]],
    ['unreadable list', normal, [], true],
    ['missing protected flag', { custom_branch_policies: true }, []],
    ['non-boolean protected flag', { protected_branches: 'false', custom_branch_policies: true }, []],
    ['non-boolean custom flag', { protected_branches: false, custom_branch_policies: 'true' }, []],
  ];
  const noForgeKeys = (value) => {
    if (value === null || typeof value !== 'object') return;
    for (const [key, nested] of Object.entries(value)) {
      assert.doesNotMatch(key, /_/, `forge field in readEnvironment answer: ${key}`);
      noForgeKeys(nested);
    }
  };
  for (const [title, policy, branch_policies, unreadable] of cases) {
    const fake = installFakeGh(temporaryDirectory('rigger-environment-vocabulary-'), STARTER_BOARD);
    seedRepository(fake, {
      environments: { gate: { can_admins_bypass: false, deployment_branch_policy: policy, branch_policies } },
      environmentFailures: unreadable ? { 'environments/gate/deployment-branch-policies?per_page=100&page=1': { message: 'Not Found', status: '404' } } : {},
    });
    const send = (command, args) => spawnSync(fake.gh, args, { encoding: 'utf8', env: gitEnvironment() });
    const held = await repositoryReads(STARTER_BOARD, { send }).readEnvironment('gate');
    assert.equal(held.canAdminsBypass, false, title);
    assert.deepEqual(held.deploymentBranchPolicy, policy === null ? null : {
      protectedBranches: policy.protected_branches,
      customBranchPolicies: policy.custom_branch_policies,
    }, title);
    assert.deepEqual(held.policies, unreadable ? null : policy?.custom_branch_policies === true ? branch_policies : [], title);
    noForgeKeys(held);
    assert.deepEqual((await fake.model()).writes(), [], title);
  }
});

test('gate line passes when an active ruleset pins its context to the gate App and the environment settings pass', async () => {
  const { ran, line } = await gateReport();
  assert.match(line, /^\s*ok\s/);
  assert.equal(ran.code, 0, ran.text);
});

test('gate line fails naming the context and rule to add when no active ruleset or classic protection requires it', async () => {
  for (const rules of [[], [{ ...gateRule(), enforcement: 'evaluate' }], [{ ...gateRule(), enforcement: 'disabled' }]]) {
    const { line, ran } = await gateReport({ rules });
    assert.match(line, /^\s*failed\s.*rigger\/gate.*add.*rule/);
    assert.equal(ran.code, 1, ran.text);
  }
});

test('gate line fails naming the missing pin when an active ruleset requires its context unpinned', async () => {
  const { line } = await gateReport({ rules: [gateRule(null)] });
  assert.match(line, /^\s*failed\s.*missing.*pin/);
});

test('gate line fails naming another integration when a rule pins its context to it', async () => {
  const { line } = await gateReport({ rules: [gateRule(15368)] });
  assert.match(line, /^\s*failed\s.*integration 15368/);
});

test('gate line fails naming only the absent environment and none of its settings variable or secret', async () => {
  const { line, sent } = await gateReport({ environment: null });
  assert.match(line, /^\s*failed\s.*environment gate.*absent, or not readable with this token/);
  assert.doesNotMatch(line, /policy|can_admins_bypass|GATE_APP_ID|GATE_APP_PRIVATE_KEY/);
  assert.deepEqual(sent.filter((args) => args[1].includes('/environments/')).map((args) => args[1]), ['repos/acme/widgets/environments/gate']);
});

test('gate line names an unpinned ruleset or classic requirement beside an absent environment', async () => {
  for (const requirement of [
    { rules: [gateRule(null)] },
    { rules: [], protection: { required_status_checks: { checks: [{ context: 'rigger/gate', app_id: null }], contexts: ['rigger/gate'] } } },
  ]) {
    const { line } = await gateReport({ environment: null, ...requirement });
    assert.match(line, /^\s*failed\s.*environment gate.*absent, or not readable with this token/);
    assert.match(line, /rigger\/gate has a missing integration pin/);
    assert.doesNotMatch(line, /policy|can_admins_bypass|GATE_APP_ID|GATE_APP_PRIVATE_KEY/);
  }
});

test('gate line fails naming can_admins_bypass when administrators can bypass the gate environment', async () => {
  const { line } = await gateReport({ environment: { ...gateEnvironment(), can_admins_bypass: true } });
  assert.match(line, /^\s*failed\s.*can_admins_bypass/);
});

test('gate line fails naming the deployment branch policy when it admits every branch', async () => {
  const { line } = await gateReport({ environment: { ...gateEnvironment(), deployment_branch_policy: null } });
  assert.match(line, /^\s*failed\s.*deployment-branch policy/);
});

test('gate line fails naming an absent App variable and says the required integration pin was not judged against it', async () => {
  const { line } = await gateReport({ environment: { ...gateEnvironment(), variables: {} } });
  assert.match(line, /^\s*failed\s.*GATE_APP_ID.*absent, or not readable with this token/);
  assert.match(line, /pin was not judged/);
  assert.doesNotMatch(line, /rather than the gate App/);
});

test('gate line fails naming an absent private key secret without reading a secret value', async () => {
  const { line, sent } = await gateReport({ environment: { ...gateEnvironment(), secrets: [] } });
  assert.match(line, /^\s*failed\s.*GATE_APP_PRIVATE_KEY.*absent, or not readable with this token/);
  assert.equal(sent.filter((args) => args[1].endsWith('/secrets/GATE_APP_PRIVATE_KEY')).length, 1);
});

test('gate line fails naming the default branch read and does not judge the deployment policy against a branch when that read fails', async () => {
  const { line, sent } = await gateReport({ failures: { defaultBranch: { status: 1, stdout: '', stderr: 'gh: default branch denied (HTTP 403)' } }, environment: { ...gateEnvironment(), branch_policies: [{ name: 'wrong', type: 'tag' }] } });
  assert.match(line, /^\s*failed\s.*readDefaultBranch.*default branch denied/);
  assert.doesNotMatch(line, /deployment-branch policy.*must/);
  assert.equal(sent.filter((args) => args[1].includes('/rules/') || args[1].includes('/protection')).length, 0);
});

test('gate line is not asked and sends no forge command for a missing unreadable refused or throwing config', async () => {
  const sources = [null, 'export default {', starter().replace(/^\s*repo:.*$/m, ''), 'export default { get repo() { return JSON.stringify(10n); } };'];
  for (const source of sources) {
    const { line, sent } = await gateReport({}, source);
    assert.match(line, /^\s*not asked\s.*gate.*not checked.*config/);
    assert.deepEqual(sent, []);
  }
});

test('gate line rejects an empty or nondecimal App id and does not judge a pinned rule against it', async () => {
  for (const value of ['', '5x', ' 5291719', '5291719\n', '5.0', '-5', '５']) {
    const { line } = await gateReport({ environment: { ...gateEnvironment(), variables: { GATE_APP_ID: value } } });
    assert.match(line, /^\s*failed\s.*GATE_APP_ID.*decimal digits/);
    assert.match(line, /pin was not judged/);
    assert.doesNotMatch(line, /rather than the gate App/);
  }
});

test('gate line says the deployment policy list is absent or unreadable on a policy-list 404', async () => {
  const { line } = await gateReport({ failures: { 'environments/gate/deployment-branch-policies?per_page=100&page=1': 'gh: Not Found (HTTP 404)' } });
  assert.match(line, /^\s*failed\s.*deployment-branch policy.*absent, or not readable with this token/);
});

test('gate line passes when classic protection alone pins its context to the gate App', async () => {
  const { line } = await gateReport({ rules: [], protection: { required_status_checks: { checks: [{ context: 'rigger/gate', app_id: 5291719 }], contexts: ['rigger/gate'] } } });
  assert.match(line, /^\s*ok\s/);
});

test('gate line fails naming a missing pin when classic protection alone requires its context unpinned', async () => {
  const { line } = await gateReport({ rules: [], protection: { required_status_checks: { checks: [{ context: 'rigger/gate', app_id: null }], contexts: ['rigger/gate'] } } });
  assert.match(line, /^\s*failed\s.*missing.*pin/);
});

test('gate line fails naming another integration even when a second rule pins its context to the gate App', async () => {
  const { line } = await gateReport({ rules: [gateRule(), gateRule(15368)] });
  assert.match(line, /^\s*failed\s.*integration 15368/);
});

test('gate line passes when one rule pins its context to the gate App and another requires it unpinned', async () => {
  const { line } = await gateReport({ rules: [gateRule(), gateRule(null)] });
  assert.match(line, /^\s*ok\s/);
});

test('gate line reads the non-main default branch rules and accepts its one literal branch policy', async () => {
  const { line, sent } = await gateReport({ branch: 'release/trunk', environment: { ...gateEnvironment(), branch_policies: [{ name: 'release/trunk', type: 'branch' }] } });
  assert.match(line, /^\s*ok\s/);
  assert.ok(sent.some((args) => args[1] === 'repos/acme/widgets/rules/branches/release%2Ftrunk?per_page=100&page=1'));
  assert.ok(sent.every((args) => !args[1].includes('/branches/main')));
});

test('gate line rejects a main policy when the repository default branch is trunk', async () => {
  const { line } = await gateReport({ branch: 'trunk' });
  assert.match(line, /^\s*failed\s.*deployment-branch policy.*trunk/);
});

for (const [title, change] of [
  ['protected branches', { deployment_branch_policy: { protected_branches: true, custom_branch_policies: false } }],
  ['zero custom policies', { branch_policies: [] }],
  ['main plus another policy', { branch_policies: [{ name: 'main', type: 'branch' }, { name: 'other', type: 'branch' }] }],
  ['main as a tag', { branch_policies: [{ name: 'main', type: 'tag' }] }],
  ['a pattern matching only main', { branch_policies: [{ name: 'mai[n]', type: 'branch' }] }],
  ['main on page one and another policy on page two', { branch_policies: [...Array.from({ length: 100 }, () => ({ name: 'main', type: 'branch' })), { name: 'other', type: 'branch' }] }],
]) {
  test(`gate line rejects the deployment branch policy with ${title}`, async () => {
    const { line, sent } = await gateReport({ environment: { ...gateEnvironment(), ...change } });
    assert.match(line, /^\s*failed\s.*deployment-branch policy/);
    if (title.includes('page two')) assert.ok(sent.some((args) => args[1].endsWith('page=2')));
  });
}

test('gate line fails naming a bypass setting missing from the environment answer', async () => {
  const environment = gateEnvironment();
  delete environment.can_admins_bypass;
  const { line } = await gateReport({ environment });
  assert.match(line, /^\s*failed\s.*can_admins_bypass/);
});

test('gate line accepts an App id containing decimal digits only including leading zeroes', async () => {
  for (const [value, pin] of [['0005291719', 5291719], ['0', 0]]) {
    const { line } = await gateReport({ rules: [gateRule(pin)], environment: { ...gateEnvironment(), variables: { GATE_APP_ID: value } } });
    assert.match(line, /^\s*ok\s/);
  }
});

test('gate line accepts the private key secret present by name and asks no endpoint for its value', async () => {
  const { line, sent } = await gateReport();
  assert.match(line, /^\s*ok\s/);
  assert.deepEqual(sent.filter((args) => args[1].includes('/secrets/')), [['api', 'repos/acme/widgets/environments/gate/secrets/GATE_APP_PRIVATE_KEY', '-X', 'GET']]);
});

test('gate line names both a missing required context and administrator bypass in its one failed line', async () => {
  const { line } = await gateReport({ rules: [], environment: { ...gateEnvironment(), can_admins_bypass: true } });
  assert.match(line, /^\s*failed\s.*rigger\/gate.*add.*rule/);
  assert.match(line, /can_admins_bypass/);
});

test('gate line names both an effective rules read failure and an absent secret in its one failed line', async () => {
  const { line } = await gateReport({ failures: { 'rules/branches/main?per_page=100&page=1': 'gh: rules denied (HTTP 403)' }, environment: { ...gateEnvironment(), secrets: [] } });
  assert.match(line, /^\s*failed\s.*readEffectiveRules.*rules denied/);
  assert.match(line, /GATE_APP_PRIVATE_KEY.*absent, or not readable with this token/);
});

for (const [title, path, names] of [
  ['environment', 'environments/gate', /readEnvironment.*environment gate/],
  ['policy list', 'environments/gate/deployment-branch-policies?per_page=100&page=1', /readEnvironment.*deployment-branch policy list/],
  ['variable', 'environments/gate/variables/GATE_APP_ID', /readEnvironmentVariable.*GATE_APP_ID/],
  ['secret', 'environments/gate/secrets/GATE_APP_PRIVATE_KEY', /readEnvironmentSecret.*GATE_APP_PRIVATE_KEY/],
]) {
  test(`gate line names the ${title} read on non-404 failures`, async () => {
    for (const failure of ['gh: Forbidden (HTTP 403)', 'gh: Server error (HTTP 500)']) {
      const { line } = await gateReport({ failures: { [path]: failure } });
      assert.match(line, /^\s*failed\s/);
      assert.match(line, names);
      assert.ok(line.includes(failure));
      assert.doesNotMatch(line, /absent, or not readable/);
    }
  });
}

test('every gh invocation the gate line causes is admitted by the read runner and reaches the spawn through it', async () => {
  const { sent, callers } = await gateReport();
  assert.equal(sent.length, 7);
  assert.deepEqual([...new Set(callers)], ['readRunner']);
  for (const args of sent) {
    const admitted = [];
    await readRunner(args, { send: (command, handed) => admitted.push([command, ...handed]) });
    assert.deepEqual(admitted, [['gh', ...args]]);
  }
});

test('the gate line checks the environment variable and secret names the gate workflow template declares', async () => {
  const template = readFileSync(join(root, 'templates/github/workflows/rigger-gate.yml'), 'utf8');
  const environment = template.match(/^\s*environment: (\S+)/m)[1];
  const variable = template.match(/vars\.([A-Z_]+)/)[1];
  const secret = template.match(/secrets\.([A-Z_]+)/)[1];
  const { sent } = await gateReport();
  const paths = sent.map((args) => args[1]);
  assert.ok(paths.includes(`repos/acme/widgets/environments/${encodeURIComponent(environment)}`));
  assert.ok(paths.includes(`repos/acme/widgets/environments/${encodeURIComponent(environment)}/variables/${encodeURIComponent(variable)}`));
  assert.ok(paths.includes(`repos/acme/widgets/environments/${encodeURIComponent(environment)}/secrets/${encodeURIComponent(secret)}`));
  const source = readFileSync(join(root, 'src/cli/doctor.mjs'), 'utf8');
  assert.match(source, /import \{ GATE_CONTEXT \} from '\.\.\/workflow\/gate\.mjs'/);
  assert.doesNotMatch(source, /['"`]rigger\/gate['"`]/);
});

test('gate line names a failed deployment policy read and an absent secret together', async () => {
  const { line } = await gateReport({ failures: { 'environments/gate/deployment-branch-policies?per_page=100&page=1': 'gh: policy denied (HTTP 403)' }, environment: { ...gateEnvironment(), secrets: [] } });
  assert.match(line, /^\s*failed\s.*readEnvironment.*policy denied/);
  assert.match(line, /GATE_APP_PRIVATE_KEY.*absent, or not readable with this token/);
});

// Table D (#1336): what `doctor` reports of the repository's own Actions event policy, on its one
// gate line. The shapes are GitHub's, measured with gh 2.98.0 on 2026-11-09 against
// williacj/rigger and williacj/rigger-prt-scratch at API version 2026-03-10: the list answers
// `{ total_count, policies }` with each item lacking `conditions` and `rules`, which only the
// detail read answers; the GraphQL repository read answers `visibility` and the owner's type.

/** The gate workflow `init` forks, by the path a `workflow_path` condition names it with. */
const GATE_WORKFLOW = '.github/workflows/rigger-gate.yml';

/** The events the gate workflow template declares under `on:`, read from the template itself. */
function templateEvents() {
  const template = readFileSync(join(root, 'templates/github/workflows/rigger-gate.yml'), 'utf8').split('\n');
  const from = template.indexOf('on:');
  assert.notEqual(from, -1, 'the gate template declares no `on:` block');
  const events = [];
  for (const line of template.slice(from + 1)) {
    if (line !== '' && !line.startsWith(' ')) break;
    const event = /^ {2}([a-z_]+):/.exec(line)?.[1];
    if (event) events.push(event);
  }
  assert.ok(events.length > 0, 'the gate template declares no event');
  return events;
}

/** The gate's events, as the template states them on 2026-11-09, checked against it where used. */
const GATE_EVENTS = ['pull_request_target', 'issue_comment', 'issues'];

/** An event rule allowing `events`, as policy 12504's detail read answered it. */
const eventRule = (events) => ({ type: 'restrict_action_events', parameters: { allowed_events: events } });

/** What `eventPolicy` is given to answer a policy with no `conditions` key at all. */
const NO_CONDITION = Symbol('no conditions key');

/** Whether `policy` holds no `conditions` key, the premise of every no-condition case. */
const unconditioned = (policy) => Object.hasOwn(policy, 'conditions') === false;

/** A `workflow_path` condition, as policy 12504's detail read answered it. */
const workflowPath = (include = [GATE_WORKFLOW], exclude = []) => ({ workflow_path: { exclude, include } });

/**
 * A policy as its detail read answers it, shaped as policy 12504 on williacj/rigger answered on
 * 2026-11-09. `conditions: NO_CONDITION` leaves the key out, which is a policy targeting every
 * workflow. `undefined` would not: a destructuring default takes its place.
 */
function eventPolicy({ id = 12504, name = 'rigger gate events', source_type = 'Repository', enforcement = 'active', conditions = workflowPath(), rules = [eventRule(GATE_EVENTS)] } = {}) {
  const policy = {
    id, name, target: 'actions', source_type, source: source_type === 'Repository' ? 'acme/widgets' : 'acme', enforcement, conditions, rules,
    node_id: 'MDE0OkFjdGlvbnNSdWxlc2V0MTI1MDQ=', created_at: '2026-11-09T12:42:08.683-06:00', updated_at: '2026-11-09T12:42:08.851-06:00',
    _links: { self: { href: `https://api.github.com/repos/acme/widgets/actions/policies/${id}` }, html: { href: `https://github.com/acme/widgets/settings/actions/rules/${id}` } },
  };
  if (conditions === NO_CONDITION) delete policy.conditions;
  return policy;
}

/**
 * A recorded-shape answer to one of the event-policy reads, or null for a request another check
 * owns. A repository is public and owned by a user, holding option 1's policy, unless `state` says
 * otherwise. A failure is answered as gh answered a policy read it was refused, on stderr.
 */
function eventPolicyAnswer(args, { visibility = 'PUBLIC', owner = 'User', policies = [eventPolicy()], failures = {} } = {}) {
  if (args[1] === 'graphql') {
    if (!args[3].includes('visibility')) return null;
    return failures.visibility ?? answered({ repository: { visibility, owner: { __typename: owner } } });
  }
  const path = args[1].split('/').slice(3).join('/');
  if (!path.startsWith('actions/policies')) return null;
  if (failures[path]) return { status: 1, stdout: '{"message":"Not Found","status":"404"}', stderr: failures[path] };
  const json = (body) => ({ status: 0, stdout: JSON.stringify(body), stderr: '' });
  const listed = /^actions\/policies\?per_page=100&page=(\d+)$/.exec(path);
  if (listed) {
    const page = Number(listed[1]);
    return json({ total_count: policies.length, policies: policies.slice((page - 1) * 100, page * 100).map(({ conditions, rules, ...item }) => item) });
  }
  const held = policies.find((policy) => path === `actions/policies/${policy.id}` && policy.source_type === 'Repository');
  if (held) return json(held);
  assert.fail(`unexpected policy read: ${args.join(' ')}`);
}

/**
 * A complete doctor run with each event-policy read answered from `state`, recorded with what
 * called the spawn, and every other check passing. It asserts the one gate line and that no other
 * line names the event policy.
 */
async function policyReport(state = {}, environment = undefined) {
  const fallback = answeringEach({ gh: RECORDED.ghIn, claude: RECORDED.agentIn, codex: CODEX.signedIn });
  const sent = [];
  const callers = [];
  const ask = (command, args) => {
    const policy = command === 'gh' && args[0] === 'api' ? eventPolicyAnswer(args, state) : null;
    if (policy === null) {
      if (environment !== undefined && command === 'gh' && args[0] === 'api') {
        const gate = gateAnswer(args, { environment });
        if (gate !== null) return gate;
      }
      return fallback(command, args);
    }
    sent.push(args);
    callers.push(new Error().stack.split('\n')[2].trim().split(' ')[1]);
    return policy;
  };
  const ran = await doctor({ ...against(checked(starter()), {}), ask });
  const lines = linesOf(ran.text, 'gate check required');
  assert.equal(lines.length, 1, ran.text);
  const others = ran.text.split('\n').filter((line) => line !== lines[0]);
  assert.deepEqual(others.filter((line) => /event polic|Actions polic|actions\/policies|workflow_path|allowed_events|enforcement/i.test(line)), [], ran.text);
  return { ran, line: lines[0], sent, callers };
}

/** Every key path `value` holds, each written as `.key` or `[]` steps from its root. */
function keyPaths(value, at = '', into = new Set()) {
  if (Array.isArray(value)) for (const held of value) keyPaths(held, `${at}[]`, into);
  else if (value !== null && typeof value === 'object') {
    for (const [key, held] of Object.entries(value)) {
      into.add(`${at}.${key}`);
      keyPaths(held, `${at}.${key}`, into);
    }
  }
  return into;
}

test('the event-policy fakes are shaped as gh printed the list, the detail and the visibility read on 2026-11-09', () => {
  const printed = (file) => keyPaths(JSON.parse(readFileSync(join(root, 'test/fixtures', file), 'utf8')));
  const unprinted = (answer, file) => [...keyPaths(JSON.parse(answer.stdout))].filter((path) => !printed(file).has(path));
  const policies = [eventPolicy(), eventPolicy({ id: 2, conditions: NO_CONDITION }), eventPolicy({ id: 3, conditions: workflowPath(['~ALL'], ['.github/workflows/ci.yml']) })];
  assert.ok(unconditioned(policies[1]), 'premise: policy 2 holds no conditions key');
  const state = { policies };
  const list = eventPolicyAnswer(['api', 'repos/acme/widgets/actions/policies?per_page=100&page=1', '-X', 'GET'], state);
  assert.deepEqual(unprinted(list, 'rigger-actions-policies-2026-11-09.json'), []);
  for (const { id } of policies) {
    assert.deepEqual(unprinted(eventPolicyAnswer(['api', `repos/acme/widgets/actions/policies/${id}`, '-X', 'GET'], state), 'rigger-actions-policy-2026-11-09.json'), [], String(id));
  }
  const visibility = eventPolicyAnswer(['api', 'graphql', '-f', 'query=query { repository(owner: "acme", name: "widgets") { visibility owner { __typename } } }'], state);
  assert.deepEqual(unprinted(visibility, 'rigger-visibility-2026-11-09.json'), []);
});

/** What the gate line says ahead of the event policy where every other gate setting passes. */
const GATE_PASSES = '  ok         gate check required: rigger/gate is required on main; environment gate, GATE_APP_ID and GATE_APP_PRIVATE_KEY pass';

test('the gate events doctor judges are the ones the gate workflow template declares', async () => {
  assert.deepEqual([...templateEvents()].sort(), [...GATE_EVENTS].sort());
  for (const dropped of templateEvents()) {
    const { line } = await policyReport({ policies: [eventPolicy({ rules: [eventRule(templateEvents().filter((event) => event !== dropped))] })] });
    assert.equal(line, `  failed     gate check required: Actions event policy "rigger gate events" covers ${GATE_WORKFLOW} and does not allow ${dropped}`, dropped);
  }
});

test('Table D: a private or internal repository passes the event-policy axis, saying no event policy is required, and reads no policy', async () => {
  for (const [visibility, said] of [['PRIVATE', 'private'], ['INTERNAL', 'internal']]) {
    const { line, sent, ran } = await policyReport({ visibility, policies: [] });
    assert.equal(line, `${GATE_PASSES}; acme/widgets is ${said}, so no Actions event policy is required`, visibility);
    assert.deepEqual(sent.filter((args) => args[1] !== 'graphql'), [], visibility);
    assert.equal(ran.code, 0, ran.text);
  }
});

test('Table D: a visibility read that fails fails the gate line, naming the failed read', async () => {
  const { line, sent } = await policyReport({ failures: { visibility: { status: 1, stdout: '', stderr: 'gh: Bad Gateway (HTTP 502)' } } });
  assert.equal(line, '  failed     gate check required: readVisibility on board 12 failed: reading the visibility in acme/widgets, gh: Bad Gateway (HTTP 502)');
  assert.deepEqual(sent.filter((args) => args[1] !== 'graphql'), []);
});

test('Table D: a page of the policy list that fails to read fails the gate line, naming the failed read', async () => {
  for (const [title, policies, path] of [
    ['first page', [eventPolicy()], 'actions/policies?per_page=100&page=1'],
    ['second page', Array.from({ length: 101 }, (_, index) => eventPolicy({ id: index + 1 })), 'actions/policies?per_page=100&page=2'],
  ]) {
    const { line } = await policyReport({ policies, failures: { [path]: 'gh: Not Found (HTTP 404)' } });
    assert.equal(line, '  failed     gate check required: readEventPolicies on board 12 failed: reading the Actions event policies in acme/widgets, gh: Not Found (HTTP 404)', title);
  }
});

test('Table D: a detail read of one of its own policies that fails fails the gate line, naming that policy\'s id and the failed read, whatever another policy allows', async () => {
  const policies = [eventPolicy({ id: 7 }), eventPolicy({ id: 12504, name: 'unread' })];
  const { line } = await policyReport({ policies, failures: { 'actions/policies/12504': 'gh: Not Found (HTTP 404)' } });
  assert.equal(line, '  failed     gate check required: readEventPolicies on board 12 failed: reading the Actions event policies in acme/widgets, policy 12504, gh: Not Found (HTTP 404)');
});

test('Table D: a public repository a user owns holding none of its own policies fails the gate line, naming the missing policy and where it is provisioned', async () => {
  for (const policies of [[], [eventPolicy({ source_type: 'Organization' }), eventPolicy({ id: 9, source_type: 'Enterprise' })]]) {
    const { line, sent } = await policyReport({ policies });
    assert.equal(line, `  failed     gate check required: acme/widgets is public and holds no Actions event policy of its own; add one that covers ${GATE_WORKFLOW} and allows its events (ARCHITECTURE.md, "What the owner provisions")`);
    assert.deepEqual(sent.filter((args) => /actions\/policies\/\d/.test(args[1])), []);
  }
});

test('Table D: a public repository an organization owns holding none of its own policies is not asked, naming that only repository policies were read', async () => {
  for (const policies of [[], [eventPolicy({ source_type: 'Organization' })]]) {
    const { line, ran } = await policyReport({ owner: 'Organization', policies });
    assert.equal(line, '  not asked  gate check required: acme/widgets holds no Actions event policy of its own, and only the repository\'s own policies were read, so one its organization or enterprise holds was not judged');
    assert.equal(ran.code, 1, ran.text);
  }
});

test('Table D: an active own policy covering the gate workflow and allowing every gate event passes the gate line', async () => {
  for (const [title, conditions] of [
    ['literal include', workflowPath()],
    ['option 1', workflowPath([GATE_WORKFLOW, '.github/workflows/self-hosting.yml'])],
    ['no condition', NO_CONDITION],
    ['empty include', workflowPath([])],
    ['~ALL include', workflowPath(['~ALL'])],
    ['~ALL include, another workflow excluded', workflowPath(['~ALL'], ['.github/workflows/ci.yml'])],
    ['~ALL include beside another pattern', workflowPath(['~ALL', '.github/workflows/ci.yml'])],
  ]) {
    const policy = eventPolicy({ conditions, rules: [eventRule([...GATE_EVENTS, 'push'])] });
    assert.equal(unconditioned(policy), conditions === NO_CONDITION, `premise: ${title}`);
    const { line, ran } = await policyReport({ policies: [policy] });
    assert.equal(line, `${GATE_PASSES}; Actions event policy "rigger gate events" covers ${GATE_WORKFLOW} and allows its events`, title);
    assert.equal(ran.code, 0, title);
  }
});

test('Table D: an own policy covering the gate workflow passes beside one that covers another workflow only, or is disabled', async () => {
  const policies = [
    eventPolicy({ id: 1, name: 'ci events', conditions: workflowPath(['.github/workflows/ci.yml']), rules: [eventRule(['push'])] }),
    eventPolicy({ id: 2, name: 'old', enforcement: 'disabled', rules: [eventRule(['push'])] }),
    eventPolicy({ id: 3 }),
  ];
  const { line } = await policyReport({ policies });
  assert.equal(line, `${GATE_PASSES}; Actions event policy "rigger gate events" covers ${GATE_WORKFLOW} and allows its events`);
});

test('Table D: when every covering own policy is disabled or evaluate, the gate line fails, naming the enforcement found', async () => {
  const { line } = await policyReport({ policies: [eventPolicy({ id: 1, name: 'off', enforcement: 'disabled' }), eventPolicy({ id: 2, name: 'trial', enforcement: 'evaluate' })] });
  assert.equal(line, `  failed     gate check required: Actions event policy "off" covers ${GATE_WORKFLOW} but its enforcement is disabled; Actions event policy "trial" covers ${GATE_WORKFLOW} but its enforcement is evaluate`);
});

test('Table D: a covering active own event rule lacking one of the gate\'s events fails the gate line, naming each missing event', async () => {
  // The guard: the fixture's rule omits issue_comment and holds each of the gate's other events,
  // so a doctor that accepted it would be accepting exactly one missing event.
  const policy = eventPolicy({ rules: [eventRule(['pull_request_target', 'issues', 'push'])] });
  const allowed = policy.rules[0].parameters.allowed_events;
  assert.ok(templateEvents().includes('issue_comment') && !allowed.includes('issue_comment'), 'guard: the fixture rule must omit issue_comment');
  assert.deepEqual(templateEvents().filter((event) => event !== 'issue_comment').filter((event) => !allowed.includes(event)), [], 'guard: the fixture rule must hold the gate\'s other events');
  const { line, ran } = await policyReport({ policies: [policy] });
  assert.equal(line, `  failed     gate check required: Actions event policy "rigger gate events" covers ${GATE_WORKFLOW} and does not allow issue_comment`);
  assert.equal(ran.code, 1, ran.text);
});

test('Table D: a covering active rule lacking events fails the gate line even beside a policy that allows them all, naming every missing event', async () => {
  const policies = [eventPolicy({ id: 1 }), eventPolicy({ id: 2, name: 'narrow', conditions: NO_CONDITION, rules: [eventRule(['push'])] })];
  assert.ok(unconditioned(policies[1]), 'premise: the narrow policy holds no conditions key');
  const { line } = await policyReport({ policies });
  assert.equal(line, `  failed     gate check required: Actions event policy "narrow" covers ${GATE_WORKFLOW} and does not allow pull_request_target, issue_comment, issues`);
});

test('Table D: when own active policies exist and none covers the gate workflow, the gate line fails, naming that it is not covered', async () => {
  for (const [title, conditions] of [
    ['another workflow', workflowPath(['.github/workflows/ci.yml'])],
    ['excluded literally', workflowPath([GATE_WORKFLOW], [GATE_WORKFLOW])],
    ['~ALL less the gate', workflowPath(['~ALL'], [GATE_WORKFLOW])],
  ]) {
    const { line } = await policyReport({ policies: [eventPolicy({ conditions })] });
    assert.equal(line, `  failed     gate check required: no active Actions event policy of acme/widgets's own covers ${GATE_WORKFLOW}`, title);
  }
});

test('Table D: a workflow_path pattern other than the literal path, where coverage turns on it, is not asked, naming the pattern', async () => {
  for (const [title, conditions, pattern] of [
    ['glob include', workflowPath(['.github/workflows/*.yml']), '.github/workflows/*.yml'],
    ['glob exclude', workflowPath([GATE_WORKFLOW], ['.github/workflows/rigger-*.yml']), '.github/workflows/rigger-*.yml'],
  ]) {
    const { line, ran } = await policyReport({ policies: [eventPolicy({ conditions })] });
    assert.equal(line, `  not asked  gate check required: Actions event policy "rigger gate events" has the workflow_path pattern ${pattern}, which was not judged against ${GATE_WORKFLOW}`, title);
    assert.equal(ran.code, 1, title);
  }
});

test('Table D: an unjudged pattern beside another axis\'s fault makes the gate line failed, naming both', async () => {
  const { line } = await policyReport({ policies: [eventPolicy({ conditions: workflowPath(['.github/workflows/*.yml']) })] }, null);
  assert.equal(line, `  failed     gate check required: environment gate is absent, or not readable with this token; Actions event policy "rigger gate events" has the workflow_path pattern .github/workflows/*.yml, which was not judged against ${GATE_WORKFLOW}`);
});

test('Table D: a covering active own policy with no event rule fails the gate line, naming that it allows none of the gate\'s events', async () => {
  const { line } = await policyReport({ policies: [eventPolicy({ rules: [{ type: 'restrict_actions_actors', parameters: { allowed_actors: [{ id: 1, type: 'User' }] } }] })] });
  assert.equal(line, `  failed     gate check required: Actions event policy "rigger gate events" covers ${GATE_WORKFLOW} and has no restrict_action_events rule allowing its events`);
});

test('doctor reads every page of the policy list and a detail of only the repository\'s own policies', async () => {
  const policies = [...Array.from({ length: 100 }, (_, index) => eventPolicy({ id: index + 1, source_type: 'Organization' })), eventPolicy({ id: 12504 })];
  const { line, sent } = await policyReport({ policies });
  assert.equal(line, `${GATE_PASSES}; Actions event policy "rigger gate events" covers ${GATE_WORKFLOW} and allows its events`);
  assert.deepEqual(sent.filter((args) => args[1] !== 'graphql').map((args) => args[1]), [
    'repos/acme/widgets/actions/policies?per_page=100&page=1',
    'repos/acme/widgets/actions/policies?per_page=100&page=2',
    'repos/acme/widgets/actions/policies/12504',
  ]);
});

test('doctor sends each policy read, the list and every detail, as gh api <path> -X GET with the policy API version header, through the read runner', async () => {
  const { sent, callers } = await policyReport({ policies: [eventPolicy(), eventPolicy({ id: 12505, name: 'second' })] });
  const header = ['-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10'];
  assert.deepEqual(sent.filter((args) => args[1] !== 'graphql'), [
    ['api', 'repos/acme/widgets/actions/policies?per_page=100&page=1', ...header],
    ['api', 'repos/acme/widgets/actions/policies/12504', ...header],
    ['api', 'repos/acme/widgets/actions/policies/12505', ...header],
  ]);
  assert.deepEqual([...new Set(callers)], ['readRunner']);
});

// The admission check (#962): what `doctor` reports of the admission directory, read through L3's
// module, and what that does to its heading and its exit status.

// The path a verb names is the one `real` spells, the file system's own casing, so the tests
// spell it the same way rather than with `realpathSync`, which keeps the casing it was handed.
import { closedBy, real } from '../src/cli/doctor.mjs';
import { chmodSync, existsSync, readdirSync } from 'node:fs';
import { admissionOf, closerText, pin, seed, stamped, TIME } from './admission-world.mjs';
import { readEvents } from '../src/observation/sink.mjs';

/** The state directory `doctor` names in `target`. */
const stateIn = (target) => join(target, '.rigger');

/** The report's one admission line, asserted to be one. */
function admissionLine(text) {
  const lines = linesOf(text, 'admission');
  assert.equal(lines.length, 1, text);
  return lines[0];
}

/** The answers under which every check but admission passes, as the exit-status test above has them. */
const PASSING = { gh: RECORDED.ghIn, claude: RECORDED.agentIn };

/** A closer's words, written out by hand as `once` printed them at #944's head. */
const OWNER_WORDS = `admission is closed by owner: owner pause; time ${TIME}`;
const HOLD_WORDS = `admission is closed by hold: environment hold; time ${TIME}`;

/** The three name forms a hold closer takes, as "Failure model" names them. */
const HOLD_NAMES = ['hold-b2.json', 'hold-b2-after-3.json', 'hold-b2-issue-41.json'];

/**
 * Runs `doctor` on `target` with `options`, then seeds its admission directory with `prepare` and
 * runs it again on the same host and config: the run with the directory absent, and the run with it.
 */
async function absentThen(target, prepare, options = against(target, PASSING)) {
  const absent = await doctor(options);
  assert.equal(existsSync(admissionOf(stateIn(target))), false, 'the admission directory was there before it was seeded');
  prepare(stateIn(target));
  return { absent, seeded: await doctor(options) };
}

/** The heading line of a report. */
const headingOf = (text) => text.split('\n')[0];

test('doctor reports admission open, counted as passed, where the directory is absent, empty, or holds only names starting with a dot', async () => {
  const preparations = [
    () => {},
    (state) => mkdirSync(admissionOf(state), { recursive: true }),
    (state) => { seed(state, '.tmp-a1', 'half written'); seed(state, '.DS_Store', ''); },
  ];
  for (const prepare of preparations) {
    const target = checked(starter());
    const { absent, seeded } = await absentThen(target, prepare);
    assert.match(admissionLine(seeded.text), /^\s*ok\s+admission: admission is open$/, seeded.text);
    assert.equal(seeded.code, 0, seeded.text);
    assert.equal(seeded.text, absent.text);
  }
});

// proves R-SCHED-17
test('doctor reports an owner closer as closed, ok, naming the owner, its reason and its time, and its heading and exit are those with the directory absent', async () => {
  const target = checked(starter());
  const { absent, seeded } = await absentThen(target, (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' })));

  assert.match(admissionLine(seeded.text), /^\s*ok\s+admission: /, seeded.text);
  assert.ok(admissionLine(seeded.text).endsWith(`admission: ${OWNER_WORDS}`), seeded.text);
  assert.equal(headingOf(seeded.text), headingOf(absent.text));
  assert.equal(seeded.code, absent.code);
  assert.equal(seeded.code, 0, seeded.text);
});

// proves R-SCHED-17
test('doctor reports a hold closer, under each of its three name forms, as closed by a hold with its reason and time, and exits as with the directory absent', async () => {
  for (const name of HOLD_NAMES) {
    const target = checked(starter());
    const { absent, seeded } = await absentThen(target, (state) => seed(state, name, closerText({ reason: 'environment hold' })));
    const line = admissionLine(seeded.text);
    assert.match(line, /^\s*ok\s+admission: /, seeded.text);
    assert.ok(line.endsWith(`admission: ${HOLD_WORDS}`), `${name}: ${line}`);
    assert.equal(headingOf(seeded.text), headingOf(absent.text));
    assert.equal(seeded.code, absent.code, seeded.text);
  }
});

// proves R-SCHED-17
test('doctor names both closers, each by kind, reason and time, where an owner closer and a hold closer close admission', async () => {
  const target = checked(starter());
  const { absent, seeded } = await absentThen(target, (state) => {
    seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }));
    seed(state, 'hold-b2.json', closerText({ reason: 'environment hold' }));
  });
  const line = admissionLine(seeded.text);
  assert.match(line, /^\s*ok\s+admission: /, seeded.text);
  assert.ok(line.includes(OWNER_WORDS), line);
  assert.ok(line.includes(HOLD_WORDS), line);
  assert.equal(headingOf(seeded.text), headingOf(absent.text));
  assert.equal(seeded.code, absent.code, seeded.text);
});

/** Each entry `read` cannot read, with the cause it names, seeded by hand. */
const UNREADABLE = [
  { name: 'stray.json', cause: 'no closer form', make: (state) => seed(state, 'stray.json', closerText()) },
  { name: 'owner-c3.json', cause: 'no reason, time or run', make: (state) => seed(state, 'owner-c3.json', JSON.stringify({ reason: 'r', run: 'x' })) },
  { name: 'owner-d4.json', cause: 'not a regular file', make: (state) => mkdirSync(join(admissionOf(state), 'owner-d4.json'), { recursive: true }) },
];

// proves R-SCHED-17
test('doctor fails the admission line, naming its path and cause, for an entry of no closer form, a closer lacking its time, and a closer name that is a directory', async () => {
  for (const { name, cause, make } of UNREADABLE) {
    const target = checked(starter());
    const { absent, seeded } = await absentThen(target, make);
    const line = admissionLine(seeded.text);
    assert.match(line, /^\s*failed\s+admission: /, seeded.text);
    assert.ok(line.includes(`${join(admissionOf(stateIn(real(target))), name)} (${cause})`), line);
    assert.equal(absent.code, 0, absent.text);
    assert.notEqual(seeded.code, 0, seeded.text);
  }
});

// proves R-SCHED-17
test('doctor fails the admission line where a readable closer sits beside an unreadable one, naming the unreadable path', async () => {
  const target = checked(starter());
  const { seeded } = await absentThen(target, (state) => {
    seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }));
    seed(state, 'stray.json', closerText());
  });
  const line = admissionLine(seeded.text);
  assert.match(line, /^\s*failed\s+admission: /, seeded.text);
  assert.ok(line.includes(`${join(admissionOf(stateIn(real(target))), 'stray.json')} (no closer form)`), line);
  assert.notEqual(seeded.code, 0, seeded.text);
});

// proves R-SCHED-17
test('doctor fails the admission line where admission is a file, naming the directory and its cause', async () => {
  const target = checked(starter());
  const { seeded } = await absentThen(target, (state) => {
    mkdirSync(state, { recursive: true });
    writeFileSync(admissionOf(state), 'not a directory');
  });
  const line = admissionLine(seeded.text);
  assert.match(line, /^\s*failed\s+admission: /, seeded.text);
  assert.ok(line.includes(`${admissionOf(stateIn(real(target)))} (not a directory)`), line);
  assert.notEqual(seeded.code, 0, seeded.text);
});

// proves R-SCHED-17
test('under a closed admission with every other check failing, doctor reports it closed and its heading and exit are those with the directory absent', async () => {
  const target = checked(starter().replace(/^\s*repo:.*$/m, ''));
  const options = { ...against(target, { gh: RECORDED.ghOut, ghVersion: RECORDED.ghBelow, claude: RECORDED.agentOut, codex: CODEX.signedOut }), packageRoot: packageDeclaring('>=999') };
  const { absent, seeded } = await absentThen(target, (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' })), options);

  assert.ok(admissionLine(seeded.text).endsWith(`admission: ${OWNER_WORDS}`), seeded.text);
  assert.match(admissionLine(seeded.text), /^\s*ok\s/, seeded.text);
  assert.equal(linesOf(absent.text, 'admission').length, 1, absent.text);
  assert.ok(checkLines(seeded.text).filter((line) => !line.includes('admission:')).every((line) => !/^\s*ok\s/.test(line)), seeded.text);
  assert.equal(headingOf(seeded.text), headingOf(absent.text));
  assert.equal(seeded.code, absent.code);
  assert.notEqual(seeded.code, 0, seeded.text);
});

// proves R-SCHED-17
test('under a closed admission, doctor reports it closed among the checks it runs where the config cannot be read or is refused, and exits as otherwise', async () => {
  for (const source of ['export default {\n', starter().replace(/^\s*repo:.*$/m, '')]) {
    const target = checked(source);
    const options = against(target, { ...PASSING, codex: CODEX.signedIn });
    const { absent, seeded } = await absentThen(target, (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' })), options);
    assert.deepEqual(namesIn(seeded.text), UNREAD, seeded.text);
    assert.ok(admissionLine(seeded.text).endsWith(`admission: ${OWNER_WORDS}`), seeded.text);
    assert.equal(headingOf(seeded.text), headingOf(absent.text));
    assert.equal(seeded.code, absent.code);
    assert.notEqual(seeded.code, 0, seeded.text);
  }
});

/** `answeringEach(PASSING)`, but every board read `gh api` sends fails as a forge outage does. */
function boardDown() {
  const through = answeringEach(PASSING);
  return (command, args) => (command === 'gh' && args[0] === 'api' && gateAnswer(args) === null
    ? { status: 1, stdout: '', stderr: 'HTTP 502: board unavailable\n' }
    : through(command, args));
}

// proves R-SCHED-17
test('where the board cannot be read, doctor reports a closed admission closed and exits as otherwise, and an unreadable one failed', async () => {
  const target = checked(starter());
  const options = { ...against(target, PASSING), ask: boardDown() };
  const { absent, seeded } = await absentThen(target, (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' })), options);
  assert.match(admissionLine(absent.text), /admission is open/, absent.text);
  assert.ok(linesOf(seeded.text, 'board reachability').every((line) => /^\s*failed\s/.test(line)), seeded.text);
  assert.ok(admissionLine(seeded.text).endsWith(`admission: ${OWNER_WORDS}`), seeded.text);
  assert.equal(headingOf(seeded.text), headingOf(absent.text));
  assert.equal(seeded.code, absent.code);

  seed(stateIn(target), 'stray.json', closerText());
  const unreadable = await doctor(options);
  assert.match(admissionLine(unreadable.text), /^\s*failed\s+admission: .*stray\.json \(no closer form\)/, unreadable.text);
  assert.notEqual(unreadable.code, 0, unreadable.text);
});

// proves R-SCHED-17
test('doctor creates no admission directory where none existed, writes nothing under one that exists, open, closed or unreadable, and records no admission event in any', async () => {
  // Every state Table A names, each on a consumer of its own, and each run's own stream read. A
  // directory that exists is stamped whole, its names starting with `.` among them, so a write a
  // read made while admission stayed open shows as plainly as one made while it was closed.
  for (const [prepare, said] of [
    [null, /^\s*ok\s+admission: admission is open$/],
    [(state) => mkdirSync(admissionOf(state), { recursive: true }), /^\s*ok\s+admission: admission is open$/],
    [(state) => seed(state, '.tmp-a1', 'half written'), /^\s*ok\s+admission: admission is open$/],
    [(state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' })), /^\s*ok\s+admission: admission is closed by owner/],
    [(state) => seed(state, 'stray.json', closerText()), /^\s*failed\s+admission: admission cannot be read/],
  ]) {
    const each = checked(starter());
    let before;
    if (prepare) {
      prepare(stateIn(each));
      pin(stateIn(each));
      before = stamped(stateIn(each));
    }
    const ran = await doctor(against(each, PASSING));
    assert.match(admissionLine(ran.text), said, ran.text);
    if (prepare) assert.deepEqual(stamped(stateIn(each)), before);
    else assert.equal(existsSync(admissionOf(stateIn(each))), false);
    const left = existsSync(stateIn(each)) ? readdirSync(stateIn(each)) : [];
    assert.deepEqual(left.filter((name) => name !== 'events.jsonl' && name !== 'admission'), []);
    const events = existsSync(join(stateIn(each), 'events.jsonl')) ? readEvents(stateIn(each)) : [];
    assert.deepEqual(events.filter(({ event }) => event.startsWith('admission')), [], JSON.stringify(events));
  }
});

test('the stamp the no-write tests compare moves when a closer is rewritten with the bytes it already holds, or has only its permissions changed', () => {
  // The changes these tests exist to catch are ones that leave every byte as it was, which a
  // picture of names and bytes alone cannot see.
  const changes = [
    (path) => writeFileSync(path, readFileSync(path)),
    (path) => chmodSync(path, 0o600),
  ];
  for (const change of changes) {
    const state = join(temporaryDirectory('rigger-stamp-'), '.rigger');
    seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }));
    const path = join(admissionOf(state), 'owner-a1.json');
    chmodSync(path, 0o644);
    pin(state);
    const before = stamped(state);
    change(path);
    const after = stamped(state);
    assert.deepEqual(after.bytes, before.bytes);
    assert.notDeepEqual(after, before, String(change));
  }
});

test('the words that name a closer are once\'s, written out by hand', () => {
  assert.equal(closedBy({ kind: 'owner', reason: 'owner pause', time: TIME }), OWNER_WORDS);
  assert.equal(closedBy({ kind: 'hold', reason: 'environment hold', time: TIME }), HOLD_WORDS);
});

// proves R-SCHED-17
test('doctor prints a closer reason or an entry name carrying a line break escaped, on its admission line alone', async () => {
  const target = checked(starter());
  const { absent, seeded } = await absentThen(target, (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause\n  ok  forged check: yes' })));
  assert.equal(checkLines(seeded.text).length, checkLines(absent.text).length, seeded.text);
  assert.ok(admissionLine(seeded.text).endsWith(`admission: admission is closed by owner: owner pause\\n  ok  forged check: yes; time ${TIME}`), seeded.text);

  const named = checked(starter());
  seed(stateIn(named), 'x\n  ok  forged check: yes', closerText());
  const ran = await doctor(against(named, PASSING));
  assert.equal(checkLines(ran.text).length, CHECKED.length, ran.text);
  assert.ok(admissionLine(ran.text).includes(`${join(admissionOf(stateIn(real(named))), 'x\\n  ok  forged check: yes')} (no closer form)`), ran.text);
});

// Table E of card 1850, one cell to each read. Breaks caught: a malformed answer read as no rule,
// so the line fails only on rigger/gate not being required, or passes on a protection answer that is
// no object; a detail that does not name the refused read and field; doctor exiting 0.
for (const [read, state, field] of [
  ['rules', { rules: [{ parameters: { required_status_checks: [{ context: 'rigger/gate' }] } }] }, 'type'],
  ['protection', { protection: ['rigger/gate'] }, 'the answer'],
]) {
  test(`doctor's gate line fails on a malformed ${read} answer, naming readEffectiveRules and ${field}, no missing gate, and doctor exits 1`, async () => {
    const { ran, line } = await gateReport(state);
    assert.match(line, /^\s*failed\s+gate check required: /);
    assert.ok(line.includes('readEffectiveRules') && line.includes(field), line);
    assert.ok(!line.includes('is not required on'), line);
    assert.equal(ran.code, 1, ran.text);
  });
}

// A code that doctor read as an empty or passing rule list would report a gate no rule enforces.
test('doctor on the private-Free refusal reports it in the failed gate line, reports no required gate and exits non-zero', async () => {
  const refusal = 'gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)';
  const { ran, line } = await gateReport({ failures: { 'rules/branches/main?per_page=100&page=1': refusal } });
  assert.match(line, /^\s*failed\s+gate check required: readEffectiveRules on board \d+ failed: reading effective rules for branch main in acme\/widgets, gh: Upgrade to GitHub Pro or make this repository public to enable this feature\. \(HTTP 403\)$/);
  assert.doesNotMatch(ran.text, /rigger\/gate is required/);
  assert.notEqual(ran.code, 0, ran.text);
});
