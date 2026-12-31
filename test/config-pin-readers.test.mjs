// ABOUTME: Tests the config pin (`D38`) where its reader is a process of its own: `rigger plan` and
// `rigger init` from the real bin, the gate script, the self-hosting check, the `verdict` verb and the
// coordinator's sweep, each over real git repositories whose pin names a commit their working copy
// or default branch differs from.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';

import { liveHeartbeat } from '../src/config/live.mjs';
import { PIN } from '../src/config/pin.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { CONFIG } from '../src/cli/init.mjs';
import { temporalChecks } from '../src/cli/doctor.mjs';
import { setupGate } from '../src/cli/setup-gate.mjs';
import { openSink, readEvents } from '../src/observation/sink.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { settingsWriteSide } from '../src/substrate/forge/settings-write.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { answer, forgeFromSeed, ghCalls, run, seedCopies, world as sweepWorld } from './coordinator-fixtures.mjs';
import { ABSENT, REFUSED_ROWS, ROUTES, headOf, importing, namedObjects, outsideImports, pinning, stored, writing } from './config-pin-rows.mjs';
import { cloneInto, gitIn, partialCloneInto, repositoryAt, repositoryIn } from './git-repository.mjs';
import { COLUMNS, CONSUMER, FIELDS, PROJECT, REPO } from './in-process-entry.mjs';
import { inProcessGh } from './fake-gh.mjs';
import { GIT, TAIL, alive, childrenIn, fixture, leave, scratch, withFirstOnPath } from './process-fixtures.mjs';
import { keyFile } from './settings-key.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { PULL, REPO as VERDICT_REPO, atTerminal, configWith, moduleOf, printed, pullFrom, world } from './verdict-world.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = join(ROOT, JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).bin.rigger);
const GATE = join(ROOT, 'scripts', 'gate-check.mjs');
const SELF_HOSTING = join(ROOT, '.github', 'scripts', 'self-hosting-check.mjs');
const SWEEP = join(ROOT, 'tools', 'coordinator', 'sweep.mjs');

const forge = forgeFromSeed();

/** A config naming the board the fake forge holds, and one naming a board it does not. */
const READABLE = `export default ${JSON.stringify(CONSUMER)};\n`;
const UNREADABLE = `export default ${JSON.stringify({ ...CONSUMER, board: { ...CONSUMER.board, project: PROJECT + 1 } })};\n`;

/** Runs the real bin's `plan` in `dir` against a fake `gh` holding the board `READABLE` names. */
function planIn(dir, inherited = {}) {
  const fake = installFakeGh(temporaryDirectory('rigger-pin-plan-gh-'), { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [] } });
  return spawnSync(process.execPath, [BIN, 'plan'], { cwd: dir, encoding: 'utf8', env: { ...process.env, ...inherited, PATH: `${dirname(fake.gh)}${delimiter}${process.env.PATH}` } });
}

/**
 * A checkout whose first commit C holds `first` as its config and whose working copy holds `live`.
 * Where `pinned`, it holds a pin naming C, and `live` is committed too, with a replacement ref putting
 * that commit in C's place.
 */
function planCheckout({ first, live, pinned }) {
  const dir = repositoryIn('rigger-pin-plan-', { [CONFIG]: first });
  writeFileSync(join(dir, CONFIG), live);
  if (pinned) {
    const commit = headOf(dir);
    gitIn(dir, 'commit', '-qam', 'the live config');
    gitIn(dir, 'replace', commit, headOf(dir));
    writeFileSync(join(dir, PIN), pinning(commit));
  }
  return dir;
}

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the checkout's own config where it holds no pin.
// proves R-CONFIG-2
test('rigger plan acts on the checkout\'s own config where it holds no pin', () => {
  const readable = planIn(planCheckout({ first: UNREADABLE, live: READABLE, pinned: false }));
  const unreadable = planIn(planCheckout({ first: READABLE, live: UNREADABLE, pinned: false }));

  assert.equal(readable.status, 0, readable.stdout + readable.stderr);
  assert.notEqual(unreadable.status, 0, unreadable.stdout + unreadable.stderr);
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place.
// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test('rigger plan acts on the config at the commit the checkout\'s pin names, whatever the working copy holds or a replacement ref puts in that commit\'s place', () => {
  const readable = planIn(planCheckout({ first: READABLE, live: UNREADABLE, pinned: true }));
  const unreadable = planIn(planCheckout({ first: UNREADABLE, live: READABLE, pinned: true }));

  assert.equal(readable.status, 0, readable.stdout + readable.stderr);
  assert.notEqual(unreadable.status, 0, unreadable.stdout + unreadable.stderr);
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were.
// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test('rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were', () => {
  const dir = planCheckout({ first: READABLE, live: READABLE, pinned: false });
  writeFileSync(join(dir, PIN), pinning(ABSENT));
  const before = stored(dir);

  const ran = planIn(dir);

  assert.notEqual(ran.status, 0, ran.stdout + ran.stderr);
  assert.match(ran.stdout + ran.stderr, new RegExp(`names the commit ${ABSENT}, which cannot be read`));
  assert.deepEqual(stored(dir), before);
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pin naming a commit absent from the checkout, though an object store the inherited environment names holds it.
// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test('rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were', () => {
  const dir = planCheckout({ first: READABLE, live: READABLE, pinned: false });
  // A config the checkout never held, so the other repository's commit is not one the checkout has.
  const other = repositoryIn('rigger-pin-other-', { [CONFIG]: `${READABLE}// another repository's\n` });
  const commit = headOf(other);
  assert.notEqual(spawnSync('git', ['-C', dir, 'cat-file', '-e', commit], { env: gitEnvironment() }).status, 0, 'the checkout already holds the commit');
  writeFileSync(join(dir, PIN), pinning(commit));
  const before = stored(dir);

  const ran = planIn(dir, { GIT_ALTERNATE_OBJECT_DIRECTORIES: join(other, '.git', 'objects') });

  assert.notEqual(ran.status, 0, ran.stdout + ran.stderr);
  assert.match(ran.stdout + ran.stderr, new RegExp(`names the commit ${commit}, which cannot be read`));
  assert.deepEqual(stored(dir), before);
});

// D29 reason: wiring. Ordinary counterpart: init plans no config pin, whatever the values a run learns.
// proves R-INIT-16
test('rigger init, run as it runs at this head, with no starter argument, writes the starter config of the core into a repository holding none and leaves no pin', () => {
  const dir = repositoryIn('rigger-pin-init-');
  gitIn(dir, 'remote', 'add', 'origin', 'https://github.com/acme/widgets.git');
  assert.equal(existsSync(join(dir, CONFIG)), false, 'the repository already holds a config');

  const ran = spawnSync(process.execPath, [BIN, 'init'], { cwd: dir, encoding: 'utf8' });

  assert.equal(existsSync(join(dir, CONFIG)), true, `init wrote no config: ${ran.stdout}${ran.stderr}`);
  assert.equal(existsSync(join(dir, PIN)), false);
});

/** The lists a self-hosting check rules by, as `AGENTS.md` lays them out, naming `path` as the one path needing the marker. */
const agentsListing = (path) => [
  '# AGENTS.md', '', '## What binds', '', '| Document | Authority | Cite as |', '|---|---|---|', '| `README.md` | The CLI contract | verb |', '',
  '## Self-hosting', '', "### Paths needing the owner's marker", '', `- The path: \`${path}\`.`, '',
].join('\n');

/** This repository's own config with its topic rule's prefix set to `prefix`, as module text. */
const topicNamed = (prefix) => moduleOf({ ...configWith(), worktrees: { ...configWith().worktrees, topic: `${prefix}-{number}` } });

/**
 * A forge whose default branch's commit C holds the config naming topic `pinned` and `AGENTS.md`
 * listing `.pinned-only/`, and whose head holds the config naming topic `live`, `AGENTS.md` listing
 * `.live-only/` and, where `pin` is given, the pin text `pin(objects)`.
 */
function pinnedForge({ pin, pullRequests = [pullFrom({ head: 'pinned-7' })] } = {}) {
  const where = world({ main: topicNamed('pinned'), pullRequests });
  const origin = JSON.parse(readFileSync(join(dirname(where.fake.gh), 'board.json'), 'utf8')).origin;
  writeFileSync(join(origin, 'AGENTS.md'), agentsListing('.pinned-only/'));
  gitIn(origin, 'add', '-A');
  gitIn(origin, 'commit', '-qm', 'the pinned commit');
  const commit = headOf(origin);
  const objects = namedObjects(origin, commit);
  writeFileSync(join(origin, CONFIG), topicNamed('live'));
  writeFileSync(join(origin, 'AGENTS.md'), agentsListing('.live-only/'));
  if (pin !== undefined) writeFileSync(join(origin, PIN), pin(objects));
  gitIn(origin, 'add', '-A');
  gitIn(origin, 'commit', '-qm', 'the default branch');
  return { where, origin, objects, commit, head: headOf(origin) };
}

/** A diff touching `README.md`, an authored document the lists `agentsListing` lays out name. */
const README_DIFF = 'diff --git a/README.md b/README.md\nindex 3b18e51..8c7e5a6 100644\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-one\n+two\n';

/** Runs `script` with `args` against the forge, as the workflow runs it for pull request `PULL`. */
function ranAgainst(where, script, args) {
  const ran = spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PATH: [where.path, process.env.PATH].join(delimiter), GITHUB_REPOSITORY: VERDICT_REPO, NUMBER: String(PULL), IS_PULL: 'true' },
  });
  return { status: ran.status, shown: ran.stdout + ran.stderr, lines: ran.stdout.split('\n') };
}

/** The card the gate script's `card` mode prints for the pull request, which the topic rule in force names. */
const cardOf = (where) => ranAgainst(where, GATE, ['card']).lines.find((line) => line.startsWith('card='));

// D29 reason: wiring. Ordinary counterpart: the gate script reads the config at the default branch's head where that commit holds no pin.
// proves R-CONFIG-2
test('the gate script run as a process reads the config at the default branch\'s head where that commit holds no pin', () => {
  const live = pinnedForge({ pullRequests: [pullFrom({ head: 'live-7' })] });
  const pinnedBranch = pinnedForge({ pullRequests: [pullFrom({ head: 'pinned-7' })] });

  assert.equal(cardOf(live.where), 'card=7');
  assert.equal(cardOf(pinnedBranch.where), `card=${PULL}`, 'the earlier commit\'s config is not read');
});

// D29 reason: wiring. Ordinary counterpart: the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists.
// proves R-CONFIG-1, R-CONFIG-4, R-CONFIG-5
test('the gate script run as a process reads the config at the commit the default branch\'s pin names, though the pull request\'s head pins another', () => {
  const { where, origin, head } = pinnedForge({ pin: ({ commit }) => pinning(commit) });
  gitIn(origin, 'switch', '--quiet', '-c', 'pinned-7');
  writeFileSync(join(origin, PIN), pinning(head));
  gitIn(origin, 'commit', '-qam', 'the pull request pins the live config');
  gitIn(origin, 'switch', '--quiet', 'main');
  const live = pinnedForge({ pin: ({ commit }) => pinning(commit), pullRequests: [pullFrom({ head: 'live-7' })] });

  assert.equal(cardOf(where), 'card=7');
  assert.equal(cardOf(live.where), `card=${PULL}`, 'the live config is not read');
});

// D29 reason: wiring. Ordinary counterpart: the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config.
// proves R-CONFIG-6, R-CONFIG-7
test('the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission', () => {
  for (const { row, pin, reason } of REFUSED_ROWS) {
    const { where, objects } = pinnedForge({ pin });

    const ran = ranAgainst(where, GATE, ['rule', String(PULL)]);

    assert.notEqual(ran.status, 0, `${row}: ${ran.shown}`);
    assert.doesNotMatch(ran.shown, /admit/i, row);
    assert.match(ran.shown, reason(objects), row);
  }
  const { where, origin } = pinnedForge();
  const wrote = join(origin, 'config-ran');
  writeFileSync(join(origin, 'sibling.mjs'), `export default {};\n`);
  writeFileSync(join(origin, CONFIG), importing('./sibling.mjs', wrote));
  gitIn(origin, 'add', '-A');
  gitIn(origin, 'commit', '-qm', 'a config importing its sibling');
  writeFileSync(join(origin, PIN), pinning(headOf(origin)));
  writeFileSync(join(origin, CONFIG), topicNamed('live'));
  gitIn(origin, 'add', '-A');
  gitIn(origin, 'commit', '-qm', 'pin it, beside a live config the gate would admit');

  const ran = ranAgainst(where, GATE, ['rule', String(PULL)]);

  assert.notEqual(ran.status, 0, ran.shown);
  assert.doesNotMatch(ran.shown, /admit/i);
  assert.ok(ran.shown.includes('could not be read: ') && ran.shown.includes('imports "./sibling.mjs"'), ran.shown);
  assert.equal(existsSync(wrote), false, 'the pinned config\'s own code ran');
});

// D29 reason: wiring. Ordinary counterpart: the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists.
// proves R-CONFIG-1, R-CONFIG-4
test('the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch\'s own commit', () => {
  const touching = (head) => [pullFrom({ head, diff: README_DIFF })];
  const pinned = pinnedForge({ pin: ({ commit: named }) => pinning(named), pullRequests: touching('pinned-7') });
  const live = pinnedForge({ pin: ({ commit: named }) => pinning(named), pullRequests: touching('live-7') });

  const ran = ranAgainst(pinned.where, SELF_HOSTING, [String(PULL)]);
  const unmatched = ranAgainst(live.where, SELF_HOSTING, [String(PULL)]);

  assert.ok(ran.shown.includes(`config: the default branch, main at ${pinned.head}, pinned to ${pinned.commit}`), ran.shown);
  assert.match(ran.shown, /touches: README\.md/);
  assert.match(ran.shown, /card: #7/);
  assert.match(unmatched.shown, /the topic rule `pinned-\{number\}` names no card's branch live-7/);
  assert.match(ran.shown, /self-hosting paths: \.live-only\//);
  assert.doesNotMatch(ran.shown, /\.pinned-only/);
});

// D29 reason: wiring. Ordinary counterpart: the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists.
// proves R-CONFIG-1, R-CONFIG-4
test('the verdict verb rules under the topic rule of the config at the commit the default branch\'s pin names', async () => {
  const { where } = pinnedForge({ pin: ({ commit }) => pinning(commit), pullRequests: [pullFrom({ head: 'feature-seven' })] });

  const ran = await atTerminal(where, [String(PULL), 'sound']);

  assert.notEqual(ran.status, 0, printed(ran));
  assert.match(printed(ran), /under the default branch's topic rule `pinned-\{number\}`/);
});

const copySweep = seedCopies(path => {
  const dir = repositoryAt(path, { [CONFIG]: "export default { repo: 'pinned/repo', worktrees: { topic: 'pinned-{number}' } };\n" });
  for (const path of ['tools/coordinator/sweep.mjs', 'src/config/pin.mjs', 'src/substrate/git-environment.mjs']) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    cpSync(join(ROOT, path), join(dir, path));
  }
  gitIn(dir, 'add', '-A');
  gitIn(dir, 'commit', '-qm', 'the pinned commit');
  return dir;
});

/**
 * A checkout holding the sweep, the modules it imports, and a config: its commit C names the repository
 * `pinned/repo` and topic rule `pinned-{number}`, and its working copy names `live/repo` and
 * `live-{number}`. Where `pin` is given, the working copy holds the pin text `pin(objects)`; where
 * `replaced` too, the live config is committed, with a replacement ref putting that commit in C's place.
 */
function sweepCheckout({ pin, replaced = false } = {}) {
  const dir = copySweep(join(sweepWorld('sweep-pin-checkout-').base, 'checkout'));
  const objects = namedObjects(dir, headOf(dir));
  writeFileSync(join(dir, CONFIG), "export default { repo: 'live/repo', worktrees: { topic: 'live-{number}' } };\n");
  if (replaced) {
    gitIn(dir, 'commit', '-qam', 'the live config');
    gitIn(dir, 'replace', objects.commit, headOf(dir));
  }
  if (pin !== undefined) writeFileSync(join(dir, PIN), pin(objects));
  return { dir, objects, config: join(dir, CONFIG), script: join(dir, 'tools', 'coordinator', 'sweep.mjs') };
}

/**
 * A sweep world whose root holds one judge's entry, for pull request 12, and one maker's clone, for
 * card 7, whose branch `pinned-7` is the head of pull request 20; both pull requests merged in
 * `pinned/repo`. The sweep's directory for temporary files is `base`.
 */
function sweepWorldWithEntries() {
  const w = sweepWorld('sweep-pin-');
  const root = join(w.base, 'root');
  mkdirSync(root);
  const judge = join(root, 'judge-12-codex-r1');
  mkdirSync(judge);
  const { bare } = forge(w);
  const maker = join(root, 'codex-7');
  cloneInto(bare, maker);
  gitIn(maker, 'checkout', '-q', '-b', 'pinned-7');
  gitIn(maker, 'push', '-q', 'origin', 'pinned-7');
  answer(w, { repo: 'pinned/repo', prs: { 12: { state: 'MERGED', branch: 'other-12', head: '0'.repeat(40) }, 20: { state: 'MERGED', branch: 'pinned-7', head: '0'.repeat(40) } } });
  return { w, root, base: w.base, entries: [judge, maker] };
}

/** `script` run over `world`, a `sweepWorldWithEntries`, with `env`. */
function sweeping(script, env, world = sweepWorldWithEntries()) {
  const ran = run(world.w, process.execPath, [script], { env: { RIGGER_WORKTREE_ROOT: world.root, ...env } });
  return { ran, w: world.w, entries: world.entries };
}

/** An environment that, inherited by a git child, would point it at another repository than the one it names. */
const redirecting = () => ({ GIT_DIR: join(repositoryIn('sweep-pin-elsewhere-'), '.git') });

/** Asserts the sweep read `pinned/repo` alone and removed both entries, the maker's found by the branch the pinned topic rule names. */
function assertSweptPinned({ ran, w, entries }) {
  assert.equal(ran.status, 0, ran.stderr);
  for (const entry of entries) assert.equal(existsSync(entry), false, `${entry} stays: ${ran.stderr}`);
  assert.ok(ghCalls(w).length > 0 && ghCalls(w).every((call) => !call.includes('live/repo')), ghCalls(w).join('\n'));
  assert.ok(ghCalls(w).some((call) => call.includes('--head pinned-7')), ghCalls(w).join('\n'));
}

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place.
// proves R-CONFIG-1
test('the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says', () => {
  const { script } = sweepCheckout({ pin: ({ commit }) => pinning(commit), replaced: true });

  assertSweptPinned(sweeping(script, redirecting()));
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place.
// proves R-CONFIG-1
test('the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, at that repository\'s top level wherever in it the file is, whatever a replacement ref or an inherited git variable says', () => {
  const { config } = sweepCheckout({ pin: ({ commit }) => pinning(commit), replaced: true });

  assertSweptPinned(sweeping(SWEEP, { RIGGER_CONFIG: config, ...redirecting() }));

  // The same pin beside an override one directory down names the same commit, whose config is the
  // one at the repository's top level.
  const checkout = sweepCheckout({ pin: ({ commit }) => pinning(commit), replaced: true });
  const settings = join(checkout.dir, 'settings');
  mkdirSync(settings);
  cpSync(join(checkout.dir, PIN), join(settings, PIN));
  cpSync(checkout.config, join(settings, 'override.mjs'));

  assertSweptPinned(sweeping(SWEEP, { RIGGER_CONFIG: join(settings, 'override.mjs'), ...redirecting() }));
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the checkout's own config where it holds no pin.
// proves R-CONFIG-2
test('the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin', () => {
  const { config } = sweepCheckout();

  const { w, entries } = sweeping(SWEEP, { RIGGER_CONFIG: config });

  for (const entry of entries) assert.equal(existsSync(entry), true, entry);
  assert.ok(ghCalls(w).length > 0 && ghCalls(w).every((call) => !call.includes('pinned/repo')), ghCalls(w).join('\n'));
  assert.ok(ghCalls(w).some((call) => call.includes('--head live-7')), ghCalls(w).join('\n'));
  assert.ok(ghCalls(w).every((call) => call.includes('live/repo')), ghCalls(w).join('\n'));
});

/**
 * Asserts the sweep refused before any read of the forge or removal, naming `reason`, a pattern or
 * the text itself, and left `dir`'s refs and objects as `before` found them.
 */
function assertRefusedFirst({ ran, w, entries }, reason, dir, before, label) {
  assert.notEqual(ran.status, 0, label);
  if (typeof reason === 'string') assert.ok(ran.stderr.includes(reason), `${label}: ${ran.stderr}`);
  else assert.match(ran.stderr, reason, label);
  assert.deepEqual(ghCalls(w), [], label);
  for (const entry of entries) assert.equal(existsSync(entry), true, `${label}: ${entry}`);
  assert.deepEqual(stored(dir), before, label);
}

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config.
// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test('the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository\'s refs and objects as they were', () => {
  for (const { row, pin, reason } of REFUSED_ROWS) {
    const { dir, config, objects } = sweepCheckout({ pin });
    const before = stored(dir);

    assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: config }), reason(objects), dir, before, row);
  }
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pinned config importing a module that is not built in, naming the import before the config's own code runs, and loads no file of the working tree.
// proves R-CONFIG-7, R-CONFIG-8
test('the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config\'s own code runs, loading no file of the working tree, before any forge read or removal', () => {
  for (const shape of ['beside it', 'parent-relative', 'absolute', 'file: URL']) {
    const { dir, config } = sweepCheckout();
    const loaded = join(dir, 'sibling-loaded');
    const ran = join(dir, 'config-ran');
    writeFileSync(join(dir, 'sibling.mjs'), writing(loaded, { repo: 'pinned/repo', worktrees: { topic: 'pinned-{number}' } }));
    const world = sweepWorldWithEntries();
    const { specifier } = outsideImports(join(dir, 'sibling.mjs'), world.w.base).find((each) => each.shape === shape);
    writeFileSync(join(dir, CONFIG), importing(specifier, ran));
    gitIn(dir, 'commit', '-qam', `a config importing its sibling, ${shape}`);
    writeFileSync(join(dir, PIN), pinning(headOf(dir)));
    const before = stored(dir);

    assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: config }, world), `imports ${JSON.stringify(specifier)}`, dir, before, shape);
    assert.equal(existsSync(ran), false, `${shape}: the pinned config's own code ran`);
    assert.equal(existsSync(loaded), false, `${shape}: the working tree's sibling.mjs was loaded`);
  }
});

/**
 * Each reader that imports a pinned config, as a function given the module text of a config and
 * answering where its working tree is, how the run went, and what it printed: `rigger plan`, which
 * reads through `consumerConfig`, the gate script in rule mode, and the sweep.
 */
const IMPORT_READERS = {
  'rigger plan': (config) => {
    const dir = planCheckout({ first: READABLE, live: READABLE, pinned: false });
    return { dir, run: () => {
      writeFileSync(join(dir, CONFIG), config(join(dir, 'sibling.mjs'), tmpdir()));
      gitIn(dir, 'commit', '-qam', 'a config importing its sibling');
      writeFileSync(join(dir, PIN), pinning(headOf(dir)));
      writeFileSync(join(dir, CONFIG), READABLE);
      const ran = planIn(dir);
      return { failed: ran.status !== 0, shown: ran.stdout + ran.stderr };
    } };
  },
  'the gate script': (config) => {
    const { where, origin } = pinnedForge();
    return { dir: origin, run: () => {
      writeFileSync(join(origin, CONFIG), config(join(origin, 'sibling.mjs'), tmpdir()));
      gitIn(origin, 'add', '-A');
      gitIn(origin, 'commit', '-qm', 'a config importing its sibling');
      writeFileSync(join(origin, PIN), pinning(headOf(origin)));
      writeFileSync(join(origin, CONFIG), topicNamed('live'));
      gitIn(origin, 'add', '-A');
      gitIn(origin, 'commit', '-qm', 'pin it, beside a live config the gate would admit');
      const ran = ranAgainst(where, GATE, ['rule', String(PULL)]);
      return { failed: ran.status !== 0 && !/admit/i.test(ran.shown), shown: ran.shown };
    } };
  },
  'the sweep': (config) => {
    const { dir, config: path } = sweepCheckout();
    const world = sweepWorldWithEntries();
    return { dir, run: () => {
      writeFileSync(join(dir, CONFIG), config(join(dir, 'sibling.mjs'), world.w.base));
      gitIn(dir, 'commit', '-qam', 'a config importing its sibling');
      writeFileSync(join(dir, PIN), pinning(headOf(dir)));
      const { ran, w, entries } = sweeping(SWEEP, { RIGGER_CONFIG: path }, world);
      const untouched = ghCalls(w).length === 0 && entries.every((entry) => existsSync(entry));
      return { failed: ran.status !== 0 && untouched, shown: ran.stderr };
    } };
  },
};

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pinned config importing a module that is not built in, naming the import before the config's own code runs, and loads no file of the working tree.
// proves R-CONFIG-1, R-CONFIG-7
test('every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure or rethrows it, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config\'s own code runs where the import is static', () => {
  for (const [reader, readerOf] of Object.entries(IMPORT_READERS)) {
    for (const [route, text] of Object.entries(ROUTES)) {
      for (const shape of ['parent-relative', 'absolute', 'file: URL']) {
        const label = `${reader}, ${route}, ${shape}`;
        let specifier;
        let ran;
        const { dir, run } = readerOf((sibling, temporary) => {
          ({ specifier } = outsideImports(sibling, temporary).find((each) => each.shape === shape));
          ran = join(dirname(sibling), 'config-ran');
          return text(specifier, ran, CONSUMER);
        });
        const loaded = join(dir, 'sibling-loaded');
        writeFileSync(join(dir, 'sibling.mjs'), writing(loaded, CONSUMER));

        const { failed, shown } = run();

        assert.ok(failed, `${label}: ${shown}`);
        assert.ok(shown.includes(`imports ${JSON.stringify(specifier)}`), `${label}: ${shown}`);
        assert.equal(existsSync(loaded), false, `${label}: the working tree's sibling.mjs was loaded`);
        // Node resolves a static import before the config's own code runs; the other routes are
        // refused when that code reaches them, so only the static route promises it never ran (PV-U88).
        if (route === 'static import') assert.equal(existsSync(ran), false, `${label}: the pinned config's own code ran`);
      }
    }
  }
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were.
// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test('the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal', () => {
  const { dir, config } = sweepCheckout();
  const other = repositoryIn('sweep-pin-other-', { [CONFIG]: "export default { repo: 'other/repo', worktrees: { topic: 'other-{number}' } };\n" });
  const commit = headOf(other);
  assert.notEqual(spawnSync('git', ['-C', dir, 'cat-file', '-e', commit], { env: gitEnvironment() }).status, 0, 'the checkout already holds the commit');
  writeFileSync(join(dir, PIN), pinning(commit));
  const before = stored(dir);

  const swept = sweeping(SWEEP, { RIGGER_CONFIG: config, GIT_ALTERNATE_OBJECT_DIRECTORIES: join(other, '.git', 'objects') });

  assertRefusedFirst(swept, new RegExp(`names the commit ${commit}, which cannot be read`), dir, before, 'an inherited alternate');
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing.
// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test('the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing', () => {
  const { dir: origin, objects } = sweepCheckout();
  gitIn(origin, 'commit', '-qam', 'the live config');
  const clone = partialCloneInto(origin, join(temporaryDirectory('sweep-pin-partial-'), 'clone'));
  assert.match(gitIn(clone, 'rev-list', '--objects', '--missing=print', '--all'), new RegExp(`^\\?${objects.blob}$`, 'm'), 'the clone lacks the pinned config\'s blob');
  writeFileSync(join(clone, PIN), pinning(objects.commit));
  const before = stored(clone);

  assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: join(clone, CONFIG) }), new RegExp(`names the commit ${objects.commit}, whose \`rigger\\.config\\.mjs\` cannot be read`), clone, before, 'partial clone');
});

// D29 reason: wiring. Ordinary counterpart: each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused
// proves R-CONFIG-1, R-CONFIG-5, R-CONFIG-12, R-STATE-12
test('the heartbeat re-read reads a pinned config through L0, which records a process its git left, and rejects where the sink refuses that record', async (t) => {
  const paired = (heartbeat) => ({ ...CONSUMER, temporal: { address: '127.0.0.1:7233', namespace: 'widgets', tls: false, heartbeat } });
  const pinned = { timeout: 30_000, interval: 2_000 };
  const started = paired({ timeout: 20_000, interval: 5_000 });
  const target = planCheckout({ first: `export default ${JSON.stringify(paired(pinned))};\n`, live: `export default ${JSON.stringify(started)};\n`, pinned: true });
  // A git that leaves a process in its group holding none of its pipes, then answers as the real one.
  const real = spawnSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
  const directory = temporaryDirectory('rigger-pin-git-');
  const path = process.env.PATH;
  t.after(() => { process.env.PATH = path; });
  writeFileSync(join(directory, 'git'), `#!/bin/sh\n/usr/bin/tail -f /dev/null </dev/null >/dev/null 2>&1 &\nexec '${real}' "$@"\n`);
  chmodSync(join(directory, 'git'), 0o755);
  process.env.PATH = `${directory}${delimiter}${path}`;

  const recorded = [];
  const live = liveHeartbeat({ target, started, emitter: { emit: (event, fields) => recorded.push({ event, name: fields.name }) } });
  assert.deepEqual(await live.read(), pinned, live.refusals().join('; '));
  assert.ok(recorded.some(({ event, name }) => event === 'survivor.killed' && name === 'tail'), JSON.stringify(recorded));

  const refusing = liveHeartbeat({ target, started, emitter: { emit: () => { throw new Error('the sink is closed'); } } });
  await assert.rejects(refusing.read(), { code: EVENT_REFUSED });
});

/** A checkout, by its real path, whose pin names its one commit, which holds `config`, and what git calls that commit and its config. */
function pinnedTo(config) {
  const dir = realpathSync.native(repositoryIn('rigger-pin-left-', { [CONFIG]: `export default ${JSON.stringify(config)};\n` }));
  const commit = headOf(dir);
  writeFileSync(join(dir, PIN), pinning(commit));
  return { dir, commit, blob: gitIn(dir, 'rev-parse', `${commit}:${CONFIG}`).trim() };
}

/**
 * The pids of the processes git left while `body` ran under a `git` that answers as the real one does
 * and leaves a process running only where it is asked, in the checkout `dir`, for `commit` or `blob`.
 * The in-process fake gh runs git from the same PATH, so every other call goes straight on. Each
 * process's pid is recorded as it starts, and each one still running is ended before this answers.
 */
async function leftWhile(t, { dir, commit, blob }, body) {
  const directory = scratch(t);
  writeFileSync(join(directory, 'hold'), '');
  fixture(directory, 'git', [
    `case "$1 $2 $* " in "-C ${dir} "*" ${commit} "*|"-C ${dir} "*" ${blob} "*) ;; *) exec '${GIT}' "$@" ;; esac`,
    `'${GIT}' "$@"`, 'status=$?', leave(TAIL, 'child-$$'), 'exit $status',
  ].join('\n'));
  try {
    await withFirstOnPath(directory, body);
    return childrenIn(directory);
  } finally {
    for (const pid of childrenIn(directory)) if (alive(pid)) process.kill(pid, 'SIGKILL');
  }
}

/** Asserts git left a process, and that the stream in the state directory `state` holds a `survivor.killed` naming each it left. */
function assertRecorded(state, left) {
  assert.ok(left.length > 0, 'git was never asked for the pinned commit, so it left no process');
  const killed = readEvents(state).filter(({ event }) => event === 'survivor.killed').map(({ pid }) => pid);
  assert.deepEqual(left.filter((pid) => !killed.includes(pid)), [], `the stream names only ${killed.join(', ')}`);
}

// D29 reason: wiring. Ordinary counterpart: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
// proves R-STATE-12
test('rigger setup-gate records in the checkout\'s event stream each process git leaves as it reads the pinned config', async (t) => {
  const checkout = pinnedTo(CONSUMER);
  const directory = temporaryDirectory('rigger-pin-gate-', { context: t });
  const keyPath = join(directory, 'gate-app.pem');
  writeFileSync(keyPath, keyFile().text);
  const { send } = inProcessGh(directory, { repo: REPO, project: PROJECT });

  const left = await leftWhile(t, checkout, () => setupGate({
    args: ['424242', keyPath], target: checkout.dir, env: {}, reads: (board, options) => repositoryReads(board, { ...options, send }), writes: (board, options) => settingsWriteSide(board, { ...options, send }),
  }));

  assertRecorded(join(checkout.dir, '.rigger'), left);
});

// D29 reason: wiring. Ordinary counterpart: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
// proves R-STATE-12
test('doctor\'s Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config', async (t) => {
  const checkout = pinnedTo({ ...CONSUMER, temporal: { address: '127.0.0.1:7233', namespace: 'widgets', tls: false } });
  const state = join(temporaryDirectory('rigger-pin-temporal-', { context: t }), 'state');
  const sink = openSink({ directory: state, run: 'r-temporal', now: Date.now });
  t.after(() => sink.end());

  const left = await leftWhile(t, checkout, () => temporalChecks({ target: checkout.dir, emitter: sink.emitter({ layer: 'L0' }) }));

  assertRecorded(state, left);
});
