// ABOUTME: Tests the config pin (`D38`) where its reader is a process of its own: `rigger plan` and
// `rigger init` from the real bin, the gate script, the self-hosting check, the `verdict` verb and the
// coordinator's sweep, each over real git repositories whose pin names a commit their working copy
// or default branch differs from.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PIN } from '../src/config/pin.mjs';
import { CONFIG } from '../src/cli/init.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { answer, ghCalls, run, world as sweepWorld } from './coordinator-fixtures.mjs';
import { ABSENT, REFUSED_ROWS, namedObjects, pinning } from './config-pin-rows.mjs';
import { gitIn, partialCloneInto, repositoryAt, repositoryIn } from './git-repository.mjs';
import { COLUMNS, CONSUMER, FIELDS, PROJECT, REPO } from './in-process-entry.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { PULL, REPO as VERDICT_REPO, atTerminal, configWith, moduleOf, printed, pullFrom, world } from './verdict-world.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = join(ROOT, JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).bin.rigger);
const GATE = join(ROOT, 'scripts', 'gate-check.mjs');
const SELF_HOSTING = join(ROOT, '.github', 'scripts', 'self-hosting-check.mjs');
const SWEEP = join(ROOT, 'tools', 'coordinator', 'sweep.mjs');

const headOf = (dir) => gitIn(dir, 'rev-parse', 'HEAD').trim();

/** What git holds in `dir`: every ref and every object file, packed or loose. */
const stored = (dir) => ({
  refs: gitIn(dir, 'for-each-ref', '--format=%(refname) %(objectname)'),
  objects: readdirSync(join(dir, '.git', 'objects'), { recursive: true }).sort(),
});

/** A config naming the board the fake forge holds, and one naming a board it does not. */
const READABLE = `export default ${JSON.stringify(CONSUMER)};\n`;
const UNREADABLE = `export default ${JSON.stringify({ ...CONSUMER, board: { ...CONSUMER.board, project: PROJECT + 1 } })};\n`;

/** Runs the real bin's `plan` in `dir` against a fake `gh` holding the board `READABLE` names. */
function planIn(dir) {
  const fake = installFakeGh(temporaryDirectory('rigger-pin-plan-gh-'), { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [] } });
  return spawnSync(process.execPath, [BIN, 'plan'], { cwd: dir, encoding: 'utf8', env: { ...process.env, PATH: `${dirname(fake.gh)}${delimiter}${process.env.PATH}` } });
}

/** A checkout whose one commit C holds `first` as its config and whose working copy holds `live`, with a pin naming C where `pinned`. */
function planCheckout({ first, live, pinned }) {
  const dir = repositoryIn('rigger-pin-plan-', { [CONFIG]: first });
  writeFileSync(join(dir, CONFIG), live);
  if (pinned) writeFileSync(join(dir, PIN), pinning(headOf(dir)));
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

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds.
// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test('rigger plan acts on the config at the commit the checkout\'s pin names, whatever the working copy holds', () => {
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

// D29 reason: wiring. Ordinary counterpart: init plans no config pin, whatever the values a run learns.
// proves R-INIT-16
test('rigger init, with or without a starter named, leaves a repository holding no config holding no pin', () => {
  for (const args of [['init'], ['init', '--starter', 'engineering']]) {
    const dir = repositoryIn('rigger-pin-init-');
    gitIn(dir, 'remote', 'add', 'origin', 'https://github.com/acme/widgets.git');

    const ran = spawnSync(process.execPath, [BIN, ...args], { cwd: dir, encoding: 'utf8' });

    assert.equal(existsSync(join(dir, CONFIG)), true, `${args.join(' ')} wrote no config: ${ran.stdout}${ran.stderr}`);
    assert.equal(existsSync(join(dir, PIN)), false, args.join(' '));
  }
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
test('the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission', () => {
  for (const { row, pin, reason } of REFUSED_ROWS) {
    const { where, objects } = pinnedForge({ pin });

    const ran = ranAgainst(where, GATE, ['rule', String(PULL)]);

    assert.notEqual(ran.status, 0, `${row}: ${ran.shown}`);
    assert.doesNotMatch(ran.shown, /admit/i, row);
    assert.match(ran.shown, reason(objects), row);
  }
});

// D29 reason: wiring. Ordinary counterpart: the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists.
// proves R-CONFIG-1, R-CONFIG-4
test('the self-hosting check reads the config the gate script\'s read returns, at the pinned commit, and its lists at the default branch\'s own commit', () => {
  const { where, commit, head } = pinnedForge({ pin: ({ commit: pinned }) => pinning(pinned) });

  const ran = ranAgainst(where, SELF_HOSTING, [String(PULL)]);

  assert.ok(ran.shown.includes(`config: the default branch, main at ${head}, pinned to ${commit}`), ran.shown);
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

/**
 * A checkout holding the sweep, the module it parses the pin with, and a config: its commit C names
 * the repository `pinned/repo`, and its working copy names `live/repo`. Where `pin` is given, the
 * working copy holds the pin text `pin(objects)`.
 */
function sweepCheckout({ pin } = {}) {
  const dir = repositoryAt(join(sweepWorld('sweep-pin-checkout-').base, 'checkout'), { [CONFIG]: "export default { repo: 'pinned/repo', worktrees: { topic: 'pinned-{number}' } };\n" });
  mkdirSync(join(dir, 'tools', 'coordinator'), { recursive: true });
  mkdirSync(join(dir, 'src', 'config'), { recursive: true });
  cpSync(SWEEP, join(dir, 'tools', 'coordinator', 'sweep.mjs'));
  cpSync(join(ROOT, 'src', 'config', 'pin.mjs'), join(dir, 'src', 'config', 'pin.mjs'));
  gitIn(dir, 'add', '-A');
  gitIn(dir, 'commit', '-qm', 'the pinned commit');
  const objects = namedObjects(dir, headOf(dir));
  writeFileSync(join(dir, CONFIG), "export default { repo: 'live/repo', worktrees: { topic: 'live-{number}' } };\n");
  if (pin !== undefined) writeFileSync(join(dir, PIN), pin(objects));
  return { dir, objects, config: join(dir, CONFIG), script: join(dir, 'tools', 'coordinator', 'sweep.mjs') };
}

/** A sweep world holding one judge's entry for pull request 12, merged in `pinned/repo`, and `script` run over it with `env`. */
function sweeping(script, env) {
  const w = sweepWorld('sweep-pin-');
  const root = join(w.base, 'root');
  mkdirSync(root);
  const entry = join(root, 'judge-12-codex-r1');
  mkdirSync(entry);
  answer(w, { repo: 'pinned/repo', prs: { 12: { state: 'MERGED', branch: 'other-12', head: '0'.repeat(40) } } });
  const ran = run(w, process.execPath, [script], { env: { RIGGER_WORKTREE_ROOT: root, ...env } });
  return { ran, w, entry };
}

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds.
// proves R-CONFIG-1, R-CONFIG-3
test('the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset', () => {
  const { script } = sweepCheckout({ pin: ({ commit }) => pinning(commit) });

  const { ran, w, entry } = sweeping(script, {});

  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(existsSync(entry), false, 'the entry of the pinned repository\'s merged pull request stays');
  assert.ok(ghCalls(w).length > 0 && ghCalls(w).every((call) => !call.includes('live/repo')), ghCalls(w).join('\n'));
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds.
// proves R-CONFIG-1, R-CONFIG-3
test('the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory', () => {
  const { config } = sweepCheckout({ pin: ({ commit }) => pinning(commit) });

  const { ran, w, entry } = sweeping(SWEEP, { RIGGER_CONFIG: config });

  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(existsSync(entry), false);
  assert.ok(ghCalls(w).length > 0 && ghCalls(w).every((call) => !call.includes('live/repo')), ghCalls(w).join('\n'));
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig acts on the checkout's own config where it holds no pin.
// proves R-CONFIG-2
test('the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin', () => {
  const { config } = sweepCheckout();

  const { w, entry } = sweeping(SWEEP, { RIGGER_CONFIG: config });

  assert.equal(existsSync(entry), true);
  assert.ok(ghCalls(w).length > 0 && ghCalls(w).every((call) => !call.includes('pinned/repo')), ghCalls(w).join('\n'));
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config.
// proves R-CONFIG-6, R-CONFIG-7
test('the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal', () => {
  for (const { row, pin, reason } of REFUSED_ROWS) {
    const { config, objects } = sweepCheckout({ pin });

    const { ran, w, entry } = sweeping(SWEEP, { RIGGER_CONFIG: config });

    assert.notEqual(ran.status, 0, row);
    assert.match(ran.stderr, reason(objects), row);
    assert.deepEqual(ghCalls(w), [], row);
    assert.equal(existsSync(entry), true, row);
  }
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree.
// proves R-CONFIG-7
test('the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal', () => {
  const { dir, config } = sweepCheckout();
  const marker = join(dir, 'sibling-loaded');
  writeFileSync(join(dir, CONFIG), "import sibling from './sibling.mjs';\nexport default sibling;\n");
  gitIn(dir, 'commit', '-qam', 'a config importing its sibling');
  writeFileSync(join(dir, PIN), pinning(headOf(dir)));
  writeFileSync(join(dir, 'sibling.mjs'), `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, '');\nexport default { repo: 'pinned/repo', worktrees: { topic: 'pinned-{number}' } };\n`);

  const { ran, w, entry } = sweeping(SWEEP, { RIGGER_CONFIG: config });

  assert.notEqual(ran.status, 0);
  assert.match(ran.stderr, /cannot read the config .*sibling\.mjs/);
  assert.equal(existsSync(marker), false, 'the working tree\'s sibling.mjs was loaded');
  assert.deepEqual(ghCalls(w), []);
  assert.equal(existsSync(entry), true);
});

// D29 reason: wiring. Ordinary counterpart: consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing.
// proves R-CONFIG-8
test('the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing', () => {
  const { dir: origin, objects } = sweepCheckout();
  gitIn(origin, 'commit', '-qam', 'the live config');
  const clone = partialCloneInto(origin, join(temporaryDirectory('sweep-pin-partial-'), 'clone'));
  assert.match(gitIn(clone, 'rev-list', '--objects', '--missing=print', '--all'), new RegExp(`^\\?${objects.blob}$`, 'm'), 'the clone lacks the pinned config\'s blob');
  writeFileSync(join(clone, PIN), pinning(objects.commit));
  const before = stored(clone);

  const { ran, w, entry } = sweeping(SWEEP, { RIGGER_CONFIG: join(clone, CONFIG) });

  assert.notEqual(ran.status, 0);
  assert.match(ran.stderr, new RegExp(`names the commit ${objects.commit}, whose \`rigger\\.config\\.mjs\` cannot be read`));
  assert.deepEqual(stored(clone), before);
  assert.deepEqual(ghCalls(w), []);
  assert.equal(existsSync(entry), true);
});
