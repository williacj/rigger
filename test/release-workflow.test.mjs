// ABOUTME: Runs this repository's release workflow's release job, its steps as the file at the head
// holds them, against a stand-in forge: what a published release opens, what it refuses to open,
// what fails the run, and what overlapping runs leave.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { acceptanceItems, checkAcceptanceForm } from '../src/workflow/form-check.mjs';
import {
  FIXED, PINS, addRelease, branchExists, cardsFor, changeForge, commit, forgeState,
  pinFile, publishMain, pullsFor, runRelease, standardWorld, startRun, topicBranch,
} from './release-workflow-world.mjs';
import { gitIn } from './git-repository.mjs';

/** The release's open promotion cards and the open pull requests from their branches. */
function promotions(world, tag = 'v0.1.1') {
  const cards = cardsFor(world, tag);
  return { cards, open: cards.filter((card) => card.state === 'open'), pulls: pullsFor(world, cards) };
}

/** Asserts the release `tag` has exactly one open promotion card and one open promotion pull request. */
function assertOnePromotion(world, tag, log) {
  const { cards, open, pulls } = promotions(world, tag);
  assert.equal(cards.length, 1, `${tag}: ${JSON.stringify(cards)}\n${log}`);
  assert.equal(open.length, 1, `${tag}: ${log}`);
  assert.equal(pulls.length, 1, `${tag}: ${JSON.stringify(pulls)}\n${log}`);
  assert.equal(pulls[0].state, 'open', log);
}

/** Asserts the forge holds no promotion card or pull request at all. */
function assertNothingOpened(world, log) {
  assert.deepEqual(forgeState(world).issues, [], log);
  assert.deepEqual(forgeState(world).pulls, [], log);
  assert.deepEqual(gitIn(world.bare, 'for-each-ref', '--format=%(refname)', 'refs/heads/').trim().split('\n'), ['refs/heads/main'], log);
}

/** What the promotion pull request `pull` changes against the `main` it is based on. */
function changesOf(world, pull) {
  const head = gitIn(world.bare, 'rev-parse', `refs/heads/${pull.head.ref}`).trim();
  // The pull request's merge base with main, as the card's fixed acceptance measures it.
  const base = gitIn(world.bare, 'merge-base', head, 'refs/heads/main').trim();
  const status = gitIn(world.bare, 'diff', '--name-status', base, head).trim().split('\n').map((line) => line.split('\t'));
  const journal = status.filter(([, path]) => path.startsWith('docs/journal/'));
  return {
    head, base, status, journal,
    fileAt: (ref, path) => gitIn(world.bare, 'show', `${ref}:${path}`),
    pinAt: (ref, key) => /([0-9a-f]{40})/.exec(gitIn(world.bare, 'show', `${ref}:${PINS[key]}`).split('\n').find((line) => line.trimStart().startsWith(`${key}:`)))[1],
  };
}

/** What the step that failed printed: the log of the write or read that failed. */
const failedOutput = (run) => run.steps.filter((step) => step.status > 0).map((step) => `${step.stdout}${step.stderr}`).join('');

/** Every `.git/config` under `directory`, at any depth. */
const gitConfigsUnder = (directory) => readdirSync(directory, { recursive: true }).map(String)
  .filter((path) => path.split('/').slice(-2).join('/') === '.git/config').map((path) => join(directory, path));

/** A new world in which a published release with both pins behind has run once. */
function bothBehind() {
  const world = standardWorld();
  const run = runRelease(world);
  const { open, pulls } = promotions(world);
  return { world, run, card: open[0], pull: pulls[0], changes: pulls[0] && changesOf(world, pulls[0]) };
}

// What a run writes and leaves.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a run that pushed leaves no credential in the git configuration of the repository it pushed from', () => {
  const both = bothBehind();
  const token = forgeState(both.world).token;
  for (const path of gitConfigsUnder(both.run.runner)) {
    const config = readFileSync(path, 'utf8');
    assert.doesNotMatch(config, /extraheader|AUTHORIZATION|x-access-token/i, config);
    assert.ok(!config.includes(token) && !config.includes(Buffer.from(`x-access-token:${token}`).toString('base64')), config);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the step that mints the token masks it in the run\'s log before any later step runs, and no step prints it unmasked', () => {
  const both = bothBehind();
  const { token } = forgeState(both.world);
  const minting = both.run.steps.findIndex((step) => step.writes?.includes('mint'));
  assert.notEqual(minting, -1, both.run.log);
  assert.ok(both.run.steps[minting].stdout.split('\n').includes(`::add-mask::${token}`), both.run.steps[minting].stdout);
  for (const step of both.run.steps) {
    for (const line of `${step.stdout ?? ''}${step.stderr ?? ''}`.split('\n')) {
      if (line.includes(token)) assert.equal(line, `::add-mask::${token}`, step.name);
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the one step handed the App\'s private key is the step that mints the token', () => {
  const both = bothBehind();
  const holders = both.run.steps.filter((step) => step.holdsKey);
  assert.equal(holders.length, 1, holders.map((step) => step.name).join(', '));
  assert.deepEqual(holders[0].writes, ['mint']);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('each step handed the minted token pushes the promotion branch, opens the card or opens the pull request, and only such steps do', () => {
  const both = bothBehind();
  const branch = `push refs/heads/${both.pull.head.ref}`;
  for (const step of both.run.steps.filter((each) => each.writes)) {
    const spends = step.writes.filter((write) => ['card', 'pull', branch].includes(write));
    if (step.holdsToken) assert.ok(spends.length > 0 && spends.length === step.writes.length, `${step.name}: ${step.writes}`);
    else assert.deepEqual(spends, [], step.name);
  }
  assert.deepEqual(both.run.steps.flatMap((step) => step.writes ?? []).filter((write) => write !== 'mint').sort(), ['card', 'pull', branch].sort());
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a run merges no pull request and turns on no automatic merge', () => {
  const both = bothBehind();
  const kinds = new Set(forgeState(both.world).calls.map((call) => `${call.method} ${call.route}`));
  assert.ok(![...kinds].some((kind) => /merge/i.test(kind)), [...kinds].join(', '));
  assert.equal(both.pull.merged_at, null);
  assert.equal(both.pull.auto_merge, null);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a run\'s only forge writes beside the mint are the card and the pull request, each with the minted token, and it reads with the job token', () => {
  const both = bothBehind();
  const writes = forgeState(both.world).calls.filter((call) => call.method !== 'GET').map((call) => call.route);
  assert.deepEqual(writes, ['mint', 'card', 'pull']);
  const token = `Bearer ${forgeState(both.world).token}`;
  for (const call of forgeState(both.world).calls.filter((each) => ['card', 'pull'].includes(each.route))) assert.equal(call.authorization, token, call.route);
  for (const call of forgeState(both.world).calls.filter((each) => each.method === 'GET' && each.route !== 'installation')) assert.notEqual(call.authorization, token, call.route);
});

// A published release with both pins behind.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, exactly one promotion card for the release is open afterwards', () => {
  const both = bothBehind();
  assert.equal(both.run.failed, false, both.run.log);
  assert.equal(promotions(both.world).open.length, 1, both.run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, exactly one promotion pull request for the release is open afterwards', () => {
  const both = bothBehind();
  const { pulls } = promotions(both.world);
  assert.equal(pulls.length, 1, both.run.log);
  assert.equal(pulls[0].state, 'open');
  assert.equal(pulls[0].base.ref, 'main');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, the promotion pull request sets RIGGER_COMMIT to the tagged commit\'s full SHA', () => {
  const { changes, world } = bothBehind();
  assert.equal(changes.pinAt(changes.base, 'RIGGER_COMMIT'), world.commits.P);
  assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits.T);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, the promotion pull request sets SELF_HOSTING_COMMIT to the tagged commit\'s full SHA', () => {
  const { changes, world } = bothBehind();
  assert.equal(changes.pinAt(changes.base, 'SELF_HOSTING_COMMIT'), world.commits.P);
  assert.equal(changes.pinAt(changes.head, 'SELF_HOSTING_COMMIT'), world.commits.T);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s pull request changes no line but the pin lines it moves, and adds one journal entry under docs/journal/', () => {
  const { changes, world } = bothBehind();
  assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.RIGGER_COMMIT], ['M', PINS.SELF_HOSTING_COMMIT]]);
  assert.equal(changes.journal.length, 1);
  assert.equal(changes.journal[0][0], 'A');
  for (const key of Object.keys(PINS)) {
    const before = changes.fileAt(changes.base, PINS[key]).split('\n');
    const after = changes.fileAt(changes.head, PINS[key]).split('\n');
    assert.equal(after.length, before.length, key);
    const differing = before.map((line, at) => [line, after[at]]).filter(([one, other]) => one !== other);
    assert.equal(differing.length, 1, key);
    assert.ok(differing[0][0].trimStart().startsWith(`${key}:`) && differing[0][1].trimStart().startsWith(`${key}:`), JSON.stringify(differing));
  }
  // Byte for byte, the head's file is the base's with only the pin's value replaced.
  assert.equal(changes.fileAt(changes.head, PINS.SELF_HOSTING_COMMIT), pinFile('SELF_HOSTING_COMMIT', world.commits.T));
  assert.equal(changes.fileAt(changes.head, PINS.RIGGER_COMMIT), pinFile('RIGGER_COMMIT', world.commits.T));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s card carries the label type:promotion', () => {
  const both = bothBehind();
  assert.deepEqual(both.card.labels.map((label) => label.name), ['type:promotion']);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s card body equals the fixed acceptance', () => {
  const both = bothBehind();
  assert.equal(both.card.body, FIXED);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s card title carries the release\'s tag as one token, and no other token naming a version', () => {
  const both = bothBehind();
  const tokens = both.card.title.split(/\s+/);
  assert.equal(tokens.filter((token) => token === 'v0.1.1').length, 1, both.card.title);
  assert.deepEqual(tokens.filter((token) => /^v[0-9]/.test(token)), ['v0.1.1'], both.card.title);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: R-CARD-8, checkAcceptanceForm in src/workflow/form-check.mjs admitting an acceptance that does not restate its title.
// Deterministic counterpart: test/release-workflow-file.test.mjs :: checkAcceptanceForm admits the fixed acceptance under a promotion card's title
test('checkAcceptanceForm admits the title and body the workflow writes for a promotion card', () => {
  const both = bothBehind();
  assert.deepEqual(checkAcceptanceForm({ number: both.card.number, title: both.card.title, body: both.card.body }), { admitted: true });
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: R-CARD-12, acceptanceItems in src/workflow/form-check.mjs reading the items from the body's source text.
// Deterministic counterpart: test/release-workflow-file.test.mjs :: acceptanceItems reads the fixed acceptance's eleven bullets, in order
test('acceptanceItems reads exactly the fixed acceptance\'s bullets, in order, from the body the workflow writes', () => {
  const both = bothBehind();
  const bullets = FIXED.split('\n').filter((line) => line.startsWith('- ')).map((line) => line.slice(2));
  assert.equal(bullets.length, 11);
  assert.deepEqual(acceptanceItems(both.card.body), bullets);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s pull request comes from the branch the topic rule in rigger.config.mjs names for its card', () => {
  const both = bothBehind();
  assert.equal(both.pull.head.ref, topicBranch(both.card.number));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('where main\'s config changes only its topic rule, the promotion\'s branch, and a rerun\'s recovery, follow the rule at main', () => {
  const world = standardWorld();
  const config = readFileSync(new URL('../rigger.config.mjs', import.meta.url), 'utf8');
  assert.equal(config.split("topic: 'rigger-{number}'").length, 2, 'the premise: the config names the rule once');
  commit(world, 'C', { 'rigger.config.mjs': config.replace("topic: 'rigger-{number}'", "topic: 'promotion-{number}'") });
  publishMain(world);
  changeForge(world, (state) => { state.refuse.pull = 422; });
  const first = runRelease(world);
  assert.equal(first.failed, true, first.log);
  const [card] = cardsFor(world, 'v0.1.1');
  assert.ok(branchExists(world, `promotion-${card.number}`), first.log);
  changeForge(world, (state) => { delete state.refuse.pull; });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  const pulls = forgeState(world).pulls;
  assert.deepEqual(pulls.map((pull) => pull.head.ref), [`promotion-${card.number}`]);
  assert.equal(cardsFor(world, 'v0.1.1').length, 1);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main\'s config names no topic rule, the run fails, its log names rigger.config.mjs, and it opens nothing', () => {
  const world = standardWorld();
  commit(world, 'C', { 'rigger.config.mjs': 'export default {};\n' });
  publishMain(world);
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.ok(failedOutput(run).includes('rigger.config.mjs'), run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry is named as AGENTS.md, "Version control", requires, with the promotion card\'s number as its card', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  assert.match(path, new RegExp(`^docs/journal/\\d{4}-\\d{2}-\\d{2}-\\d{4}-${both.card.number}-[a-z0-9]+(?:-[a-z0-9]+)*\\.md$`));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry opens with an ABOUTME: header', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  assert.match(both.changes.fileAt(both.changes.head, path).split('\n')[0], /^ABOUTME: \S/);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records each moved pin\'s old value', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  const entry = both.changes.fileAt(both.changes.head, path);
  for (const key of Object.keys(PINS)) assert.ok(entry.includes(key), entry);
  assert.ok(entry.includes(both.world.commits.P), entry);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records each moved pin\'s new value', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  const entry = both.changes.fileAt(both.changes.head, path);
  for (const key of Object.keys(PINS)) assert.ok(entry.includes(key), entry);
  assert.ok(entry.includes(both.world.commits.T), entry);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records the release\'s tag', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  assert.match(both.changes.fileAt(both.changes.head, path), /(?:^|[^\w.])v0\.1\.1(?![\w.]*\d)/);
});

// Which pins move.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given one pin behind and the other at or ahead of the tagged commit, the pull request changes only the pin that was behind', () => {
  for (const other of ['T', 'A']) {
    const world = standardWorld({ pins: { RIGGER_COMMIT: other, SELF_HOSTING_COMMIT: 'P' } });
    const run = runRelease(world);
    const { pulls } = promotions(world);
    assert.equal(pulls.length, 1, run.log);
    const changes = changesOf(world, pulls[0]);
    assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.SELF_HOSTING_COMMIT]], other);
    assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits[other]);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main holds a pin ahead of the tagged commit while the tagged commit\'s own copy of it is behind, the pull request leaves that pin unchanged', () => {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'A', SELF_HOSTING_COMMIT: 'P' } });
  assert.match(gitIn(world.bare, 'show', `v0.1.1:${PINS.RIGGER_COMMIT}`), new RegExp(`RIGGER_COMMIT: ${world.commits.P}`), 'the premise: the tagged commit\'s own copy is behind');
  const run = runRelease(world);
  const { pulls } = promotions(world);
  assert.equal(pulls.length, 1, run.log);
  const changes = changesOf(world, pulls[0]);
  assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits.A);
  assert.ok(!changes.status.some(([, path]) => path === PINS.RIGGER_COMMIT), JSON.stringify(changes.status));
});

// What opens nothing.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and no pin behind, the run opens nothing and its log names that no pin is behind', () => {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'T', SELF_HOSTING_COMMIT: 'A' } });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
  assert.match(run.log, /\bno pin\b[^\n]*\bbehind\b/i);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release whose tagged commit main does not reach, the run opens nothing and its log names the tagged commit', () => {
  const world = standardWorld();
  gitIn(world.source, 'checkout', '-q', '-b', 'side', world.commits.T);
  const side = commit(world, 'S', { 'package.json': `${JSON.stringify({ name: 'widgets', version: '0.1.2' }, null, 2)}\n` });
  gitIn(world.source, 'tag', 'v0.1.2', side);
  gitIn(world.source, 'push', '-q', world.bare, 'refs/tags/v0.1.2:refs/tags/v0.1.2');
  addRelease(world, { id: 1002, tag: 'v0.1.2' });
  const run = runRelease(world, { id: 1002 });
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
  assert.ok(run.log.includes(side), run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release whose tag is not v followed by package.json\'s version at the tagged commit, the run opens nothing and its log names the tag and the version', () => {
  const world = standardWorld({ tag: 'v0.1.2', version: '0.1.1' });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
  assert.match(run.log, /^(?=.*\bv0\.1\.2\b)(?=.*(?:^|[^v.\d])0\.1\.1\b).*$/m);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release event for a draft, the run opens nothing', () => {
  const world = standardWorld({ release: { draft: true } });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release event for a prerelease, the run opens nothing', () => {
  const world = standardWorld({ release: { prerelease: true } });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a prerelease edited to be neither a draft nor a prerelease, exactly one promotion card and one promotion pull request for the release are open afterwards', () => {
  const world = standardWorld({ release: { prerelease: true } });
  const first = runRelease(world, { action: 'published' });
  assertNothingOpened(world, first.log);
  changeForge(world, (state) => { state.releases[1001].prerelease = false; });
  const run = runRelease(world, { action: 'released' });
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.1', run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release event for a release the forge no longer holds, deleted or unpublished, the run opens nothing', () => {
  for (const gone of [(state) => { delete state.releases[1001]; }, (state) => { state.releases[1001].draft = true; }]) {
    const world = standardWorld();
    const run = startRun(world);
    changeForge(world, gone);
    run.finish();
    assert.equal(run.failed, false, run.log);
    assertNothingOpened(world, run.log);
  }
});

// What fails the run.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a pin line at main absent or naming no full 40-hex SHA, the run fails and its log names the file', () => {
  const absent = standardWorld();
  commit(absent, 'N', { [PINS.SELF_HOSTING_COMMIT]: pinFile('SELF_HOSTING_COMMIT', absent.commits.P).split('\n').filter((line) => !line.includes('SELF_HOSTING_COMMIT:')).join('\n') });
  publishMain(absent);
  for (const world of [absent, standardWorld({ pins: { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'abc123' } })]) {
    const run = runRelease(world);
    assert.equal(run.failed, true, run.log);
    assert.ok(failedOutput(run).includes(PINS.SELF_HOSTING_COMMIT), run.log);
    assertNothingOpened(world, run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a pin naming a commit whose ancestry the run cannot read, the run fails and its log names the pin', () => {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'f'.repeat(40), SELF_HOSTING_COMMIT: 'P' } });
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.ok(failedOutput(run).includes('RIGGER_COMMIT'), run.log);
  assertNothingOpened(world, run.log);
});

// Earlier runs for the release.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release with an open promotion card and pull request, running again opens no second card or pull request', () => {
  const world = standardWorld();
  runRelease(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.1', run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the owner closed a release\'s promotion pull request unmerged, running again opens nothing and its log names the closed pull request', () => {
  const world = standardWorld();
  runRelease(world);
  const [pull] = forgeState(world).pulls;
  changeForge(world, (state) => { state.pulls[0].state = 'closed'; });
  const before = forgeState(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assert.deepEqual([forgeState(world).issues, forgeState(world).pulls], [before.issues, before.pulls]);
  assert.match(run.log, new RegExp(`#${pull.number}\\b`));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the owner closed a release\'s promotion card and no promotion pull request exists, running again opens nothing and its log names the closed card', () => {
  const world = standardWorld();
  changeForge(world, (state) => {
    state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.1', body: FIXED, state: 'closed', labels: [{ name: 'type:promotion' }] });
    state.next = 10;
  });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assert.equal(forgeState(world).issues.length, 1);
  assert.deepEqual(forgeState(world).pulls, []);
  assert.equal(branchExists(world, topicBranch(9)), false);
  assert.match(run.log, /#9\b/);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given an earlier run left some but not all of its writes, running again leaves exactly one promotion card and pull request for the release', () => {
  // A card alone, where the push was refused; a card and its branch, where the pull request was.
  for (const leftover of ['push', 'pull']) {
    const world = standardWorld();
    if (leftover === 'push') writeHook(world, 'exit 1');
    else changeForge(world, (state) => { state.refuse.pull = 422; });
    const first = runRelease(world);
    assert.equal(first.failed, true, first.log);
    assert.equal(promotions(world).open.length, 1, first.log);
    assert.equal(branchExists(world, topicBranch(promotions(world).open[0].number)), leftover === 'pull');
    if (leftover === 'push') writeHook(world, 'exit 0');
    else changeForge(world, (state) => { delete state.refuse.pull; });
    const run = runRelease(world);
    assert.equal(run.failed, false, run.log);
    assertOnePromotion(world, 'v0.1.1', run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given an open promotion card for a release whose tag contains another release\'s tag, a run for the other release opens that release\'s own card', () => {
  const world = standardWorld();
  changeForge(world, (state) => {
    state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.10', body: FIXED, state: 'open', labels: [{ name: 'type:promotion' }] });
    state.next = 10;
  });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.1', run.log);
  assert.equal(forgeState(world).issues.find((issue) => issue.number === 9).state, 'open');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a read of the release\'s existing promotion cards or pull requests fails, the run fails and its log names that read', () => {
  for (const [route, named] of [['cards', /\bcards?\b/i], ['pulls', /\bpull requests?\b/i]]) {
    const world = standardWorld();
    changeForge(world, (state) => {
      state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.1', body: FIXED, state: 'open', labels: [{ name: 'type:promotion' }] });
      state.next = 10;
      state.refuse[route] = 502;
    });
    const run = runRelease(world);
    assert.equal(run.failed, true, run.log);
    assert.match(failedOutput(run), named, run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a read of the release\'s existing promotion cards or pull requests fails, the run opens no promotion card or pull request', () => {
  for (const route of ['cards', 'pulls']) {
    const world = standardWorld();
    changeForge(world, (state) => {
      state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.1', body: FIXED, state: 'open', labels: [{ name: 'type:promotion' }] });
      state.next = 10;
      state.refuse[route] = 502;
    });
    const run = runRelease(world);
    assert.equal(forgeState(world).issues.length, 1, run.log);
    assert.deepEqual(forgeState(world).pulls, [], run.log);
    assert.ok(!forgeState(world).calls.some((call) => call.method !== 'GET'), run.log);
    assert.equal(branchExists(world, topicBranch(9)), false);
  }
});

// Refusals of the forge.

/** Gives the forge's git side a pre-receive hook running `script`. */
function writeHook(world, script) {
  const hook = join(world.bare, 'hooks', 'pre-receive');
  writeFileSync(hook, `#!/bin/sh\n${script}\n`);
  chmodSync(hook, 0o755);
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses minting the release App\'s token, the run fails and its log names the mint', () => {
  for (const route of ['installation', 'mint']) {
    const world = standardWorld();
    changeForge(world, (state) => { state.refuse[route] = 403; });
    const run = runRelease(world);
    assert.equal(run.failed, true, run.log);
    assert.match(failedOutput(run), /\bmint/i, run.log);
    assertNothingOpened(world, run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses the push of the promotion branch, the run fails and its log names the push', () => {
  const world = standardWorld();
  writeHook(world, 'exit 1');
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.match(failedOutput(run), /\bpush/i, run.log);
  assert.ok(failedOutput(run).includes(topicBranch(1)), run.log);
  assert.deepEqual(forgeState(world).pulls, []);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses opening the promotion card, the run fails and its log names that write', () => {
  const world = standardWorld();
  changeForge(world, (state) => { state.refuse.card = 403; });
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.match(failedOutput(run), /\bcard\b/i, run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses opening the promotion pull request, the run fails and its log names that write', () => {
  const world = standardWorld();
  changeForge(world, (state) => { state.refuse.pull = 403; });
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.match(failedOutput(run), /\bpull request\b/i, run.log);
});

// Races.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a merge to main moves a pin after the run reads it and before it pushes, the branch is based on the main the run read and moves only pins behind at that base', () => {
  const world = standardWorld();
  const read = world.commits.M;
  const run = startRun(world);
  run.untilFetched();
  assert.equal(run.failed, false, run.log);
  commit(world, 'X', { [PINS.SELF_HOSTING_COMMIT]: pinFile('SELF_HOSTING_COMMIT', world.commits.T) });
  publishMain(world);
  run.finish();
  assert.equal(run.failed, false, run.log);
  const { pulls } = promotions(world);
  const changes = changesOf(world, pulls[0]);
  assert.equal(changes.base, read);
  assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.RIGGER_COMMIT], ['M', PINS.SELF_HOSTING_COMMIT]]);
});

/**
 * A world whose `main` reaches three releases, `v0.1.1` at `T`, `v0.1.2` at `U` and `v0.1.3` at
 * `V`, with both pins behind all three.
 */
function threeReleases() {
  const world = standardWorld();
  for (const [name, version, id] of [['U', '0.1.2', 1002], ['V', '0.1.3', 1003]]) {
    commit(world, name, { 'package.json': `${JSON.stringify({ name: 'widgets', version }, null, 2)}\n` });
    gitIn(world.source, 'tag', `v${version}`, world.commits[name]);
    addRelease(world, { id, tag: `v${version}` });
  }
  publishMain(world);
  return world;
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given an earlier release\'s promotion is open, a later release\'s run leaves the earlier card and pull request open and unchanged', () => {
  const world = threeReleases();
  runRelease(world, { id: 1001 });
  const earlier = promotions(world, 'v0.1.1');
  const branch = gitIn(world.bare, 'rev-parse', `refs/heads/${earlier.pulls[0].head.ref}`).trim();
  const run = runRelease(world, { id: 1002 });
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.2', run.log);
  assert.deepEqual(promotions(world, 'v0.1.1'), earlier);
  assert.equal(gitIn(world.bare, 'rev-parse', `refs/heads/${earlier.pulls[0].head.ref}`).trim(), branch);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given two runs for the same release, which its one concurrency group runs one after the other in either finishing order, exactly one promotion card and pull request exist for it', () => {
  // The forge runs a group's runs one at a time (Workflow syntax, `concurrency`), and one
  // release's runs share a group (the concurrency test above), so overlapping runs of one release
  // finish one after the other.
  for (const order of [['published', 'released'], ['released', 'published']]) {
    const world = standardWorld();
    const runs = order.map((action) => runRelease(world, { action }));
    for (const run of runs) assert.equal(run.failed, false, run.log);
    assertOnePromotion(world, 'v0.1.1', runs.map((run) => run.log).join(''));
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given two releases\' runs overlapping, in either finishing order, each release has exactly one promotion card and pull request', () => {
  for (const first of [1001, 1002]) {
    const world = threeReleases();
    const [one, two] = [first, first === 1001 ? 1002 : 1001].map((id) => startRun(world, { id }));
    while (!one.done || !two.done) {
      if (!one.done) one.step();
      if (!two.done) two.step();
    }
    for (const run of [one, two]) assert.equal(run.failed, false, run.log);
    for (const tag of ['v0.1.1', 'v0.1.2']) assertOnePromotion(world, tag, one.log + two.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given three releases published while the first one\'s run is in progress, each release has exactly one promotion card once every run has ended', () => {
  const world = threeReleases();
  const first = startRun(world, { id: 1001 });
  first.untilFetched();
  const later = [1002, 1003].map((id) => runRelease(world, { id }));
  first.finish();
  for (const run of [first, ...later]) assert.equal(run.failed, false, run.log);
  for (const tag of ['v0.1.1', 'v0.1.2', 'v0.1.3']) assertOnePromotion(world, tag, first.log);
});
