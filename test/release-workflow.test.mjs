// ABOUTME: Runs this repository's release workflow's release job, its steps as the file at the head
// holds them, against a stand-in forge: what a published release opens, what it refuses to open,
// what fails the run, and what overlapping runs leave.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { acceptanceItems, checkAcceptanceForm } from '../src/workflow/form-check.mjs';
import {
  FIXED, PINS, addRelease, branchExists, cardsFor, changeForge, commit, forgeState,
  pinFile, publishMain, pullsFor, releaseJob, releaseWorkflow, runRelease, standardWorld, startRun, substitute, topicBranch,
} from './release-workflow-world.mjs';
import { gitIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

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

/**
 * The values a journal entry labels as the pin `key`'s old and new ones, whatever their order:
 * - in a table, by the columns whose header labels them old or new;
 * - in a line, by the value after a label saying old or new, as in `old value: <sha>` or
 *   `before <sha>, after <sha>`.
 * A row or line is the pin's when it names the pin, by its key or its file, and not the other.
 * One naming neither belongs to the pin the nearest line above it names, as under a heading;
 * a heading naming neither ends that.
 */
function labelledValues(entry, key) {
  const names = Object.fromEntries(Object.entries(PINS).map(([each, file]) => [each, [new RegExp(`(?<![A-Za-z0-9_])${each}(?![A-Za-z0-9_])`), file]]));
  const naming = (line) => Object.keys(names).filter((each) => names[each].some((name) => (typeof name === 'string' ? line.includes(name) : name.test(line))));
  const found = { old: [], new: [] };
  const LABELS = { old: /^(?:old|before|previous|was|from)$/i, new: /^(?:new|after|now|to|becomes)$/i };
  const labelOf = (text) => {
    const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
    const kinds = Object.keys(LABELS).filter((kind) => words.some((word) => LABELS[kind].test(word)));
    return kinds.length === 1 ? kinds[0] : null;
  };
  const valueOf = (cell) => cell.match(/[0-9a-f]{40}/)?.[0] ?? cell.replace(/`/g, '').trim();
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
  let context = null;
  let header = null;
  for (const line of entry.split('\n')) {
    const named = naming(line);
    const owner = named.length === 1 ? named[0] : named.length === 0 ? context : null;
    if (!line.trim().startsWith('|')) {
      header = null;
      if (named.length > 0 || /^#/.test(line)) context = named.length === 1 ? named[0] : null;
      if (owner !== key) continue;
      // Each label, then the first value after it and before the next label.
      let label = null;
      for (const [word] of line.matchAll(/(?<![0-9a-f])[0-9a-f]{40}(?![0-9a-f])|[A-Za-z]+/g)) {
        if (/^[0-9a-f]{40}$/.test(word)) { if (label) found[label].push(word); label = null; }
        else if (labelOf(word)) label = labelOf(word);
      }
      continue;
    }
    const row = cells(line);
    if (header === null) { header = row; continue; }
    if (row.every((cell) => /^:?-+:?$/.test(cell))) continue;
    if (owner !== key) continue;
    header.forEach((title, at) => { if (labelOf(title)) found[labelOf(title)].push(valueOf(row[at] ?? '')); });
  }
  return found;
}

/** A run whose two pins were behind the tagged commit at different commits, `P` and `O`, and its journal entry. */
function distinctOldPins() {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'O' } });
  const run = runRelease(world);
  const [pull] = promotions(world).pulls;
  assert.ok(pull, run.log);
  const changes = changesOf(world, pull);
  const [[, path]] = changes.journal;
  return { world, run, entry: changes.fileAt(changes.head, path) };
}

/**
 * This repository's `rigger.config.mjs` with only its topic rule's value changed to `topic`: the
 * one string literal, in whatever quotes it is written, whose value is the rule the config exports.
 */
function withTopic(topic) {
  const config = readFileSync(new URL('../rigger.config.mjs', import.meta.url), 'utf8');
  const escaped = topicBranch('{number}').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const literal = new RegExp(`(\\btopic\\s*:\\s*)(['"\`])${escaped}\\2`, 'g');
  assert.equal([...config.matchAll(literal)].length, 1, 'the premise: the config writes its topic rule once');
  return config.replace(literal, `$1${JSON.stringify(topic)}`);
}

/** A new world in which a published release with both pins behind has run once. */
function bothBehind() {
  const world = standardWorld();
  const run = runRelease(world);
  const { open, pulls } = promotions(world);
  return { world, run, card: open[0], pull: pulls[0], changes: pulls[0] && changesOf(world, pulls[0]) };
}

// What a run writes and leaves.

/**
 * A run of each outcome listed here, each in a world of its own: a promotion opened, reasons to
 * open none, refusals of reads and writes, and reruns that recover. Outcomes it does not list,
 * such as a draft or a release the forge no longer holds, are proved by their own tests. Answers
 * each outcome's world and runs.
 */
function everyOutcome() {
  const outcome = (name, build, act) => {
    const world = build();
    return { name, world, runs: act(world) };
  };
  const once = (world) => [runRelease(world)];
  const refusing = (route) => () => {
    const world = standardWorld();
    changeForge(world, (state) => { state.refuse[route] = 403; });
    return world;
  };
  return [
    outcome('both pins behind', () => standardWorld(), once),
    outcome('no pin behind', () => standardWorld({ pins: { RIGGER_COMMIT: 'T', SELF_HOSTING_COMMIT: 'A' } }), once),
    outcome('a prerelease', () => standardWorld({ release: { prerelease: true } }), once),
    outcome('a tag naming another version', () => standardWorld({ tag: 'v0.1.2', version: '0.1.1' }), once),
    outcome('a pull request the owner closed', () => standardWorld(), (world) => {
      const first = runRelease(world);
      changeForge(world, (state) => { state.pulls[0].state = 'closed'; });
      return [first, runRelease(world)];
    }),
    outcome('a leftover card and branch', () => standardWorld(), (world) => {
      changeForge(world, (state) => { state.refuse.pull = 422; });
      const first = runRelease(world);
      changeForge(world, (state) => { delete state.refuse.pull; });
      return [first, runRelease(world)];
    }),
    outcome('the cards unreadable', refusing('cards'), once),
    outcome('the mint refused', refusing('mint'), once),
    outcome('the card refused', refusing('card'), once),
    outcome('the push refused', () => {
      const world = standardWorld();
      refusePushes(world);
      return world;
    }, once),
    outcome('the config naming no topic rule', () => {
      const world = standardWorld();
      commit(world, 'C', { 'rigger.config.mjs': 'export default {};\n' });
      publishMain(world);
      return world;
    }, once),
  ];
}

/**
 * The writes item 48 allows that go to the forge's REST side, each as its method and route:
 * minting the release App's token, opening the card and opening the pull request. The fourth, the
 * push, goes to the forge's git side.
 */
const WRITES = ['POST mint', 'POST card', 'POST pull'];

/**
 * The step that makes each write only one step may make, as the card's "Call forms" has them (rows
 * C4 and C5 of table C): the card from the step that opens it, and the pull request from the step
 * that opens it.
 */
const WRITERS = { 'POST card': 'Open the promotion card', 'POST pull': 'Open the promotion pull request' };

/** Whether `request`, which `step` made, is a GET, or a write item 48 allows made by the step that makes it. */
const inGate = (step, request) => request.method === 'GET'
  || (WRITES.includes(`${request.method} ${request.route}`) && (WRITERS[`${request.method} ${request.route}`] ?? step.name) === step.name);

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('across every outcome, each request a run makes of the forge whose method is not GET, or not shown, mints the token or opens the card or the pull request, so it creates no commit status and merges nothing', () => {
  for (const { name, runs } of everyOutcome()) {
    for (const run of runs) {
      for (const step of run.steps.filter((each) => each.requests)) {
        for (const request of step.requests) {
          assert.ok(inGate(step, request), `${name}: ${step.name}: ${request.method} ${request.path}`);
        }
      }
      // Made other than through the stand-in curl, a request is none of these writes, so it is a GET.
      for (const request of run.otherRequests) assert.equal(request.method, 'GET', `${name}: ${request.kind}: ${request.detail}`);
    }
  }
});

/**
 * The arguments of one call of `http` or `https` `get` or `request` to `href`, in the overload
 * `form` names, with `method` where that form carries one and a callback where `callback` says.
 * Its source is also run inside a recorded `node`, so it names nothing outside itself.
 */
function requestCall({ form, method, callback }, href) {
  const given = method === undefined ? {} : { method };
  const { hostname, pathname: path } = new URL(href);
  const forms = {
    'url': () => [href],
    'url, options': () => [href, given],
    'URL': () => [new URL(href)],
    'URL, options': () => [new URL(href), given],
    'options': () => [{ hostname, path, ...given }],
    'URL with its own method': () => [Object.assign(new URL(href), given)],
    'URL, options inheriting a method': () => [new URL(href), Object.create(given)],
    'options inheriting a method': () => [Object.assign(Object.create(given), { hostname, path })],
    'options with no prototype': () => [Object.assign(Object.create(null), given)],
  };
  return [...forms[form](), ...(callback ? [() => {}] : [])];
}

// Host reason: wiring; it runs the recorder inside a node process the test starts.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the node recorder records, for each call form in its table of http and https get and request through node\'s default agent, the method node gives the request', () => {
  const forms = ['url', 'url, options', 'URL', 'URL, options', 'options', 'URL with its own method', 'URL, options inheriting a method', 'options inheriting a method', 'options with no prototype'];
  const cells = [];
  for (const scheme of ['http', 'https']) {
    for (const verb of ['get', 'request']) {
      for (const form of forms) {
        for (const method of form === 'url' || form === 'URL' ? [undefined] : [undefined, '', 'get', 'pOsT', 'DELETE']) {
          for (const callback of [false, true]) cells.push({ scheme, verb, form, method, callback });
        }
      }
    }
  }
  // Node's own method for each call: the request its agent is handed, through an `addRequest`
  // that opens no socket (Node, "http.request(url[, options][, callback])").
  const native = cells.map((cell) => {
    const transport = process.getBuiltinModule(`node:${cell.scheme}`);
    let method;
    transport.globalAgent.addRequest = (request) => { method = request.method; };
    try { transport[cell.verb](...requestCall(cell, `${cell.scheme}://api.github.test/repos/acme/widgets`)); } finally { delete transport.globalAgent.addRequest; }
    return method;
  });
  assert.ok(native.every((method) => typeof method === 'string'), 'the premise: node made a request for every call');
  // The same calls in a node with the recorder loaded, each refused and recorded.
  const log = join(temporaryDirectory('rigger-release-recorder-'), 'record');
  writeFileSync(log, '');
  const program = [
    `const requestCall = ${requestCall.toString()};`,
    `for (const cell of ${JSON.stringify(cells)}) {`,
    '  try { process.getBuiltinModule(`node:${cell.scheme}`)[cell.verb](...requestCall(cell, `${cell.scheme}://api.github.test/repos/acme/widgets`)); } catch {}',
    '}',
  ].join('\n');
  const ran = spawnSync(process.execPath, ['--import', new URL('./release-workflow-node-record.mjs', import.meta.url).href, '-e', program], {
    encoding: 'utf8', env: { RELEASE_NODE_RECORD: log, PATH: process.env.PATH ?? '' },
  });
  assert.equal(ran.status, 0, ran.stderr);
  const recorded = readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((entry) => entry.kind === 'a request');
  assert.equal(recorded.length, cells.length, ran.stderr);
  const disagreeing = cells.flatMap((cell, at) => (recorded[at].method === native[at] ? [] : [`${cell.scheme}.${cell.verb} ${cell.form} ${String(cell.method)}${cell.callback ? ' with a callback' : ''}: node ${native[at]}, recorded ${recorded[at].method}`]));
  assert.deepEqual(disagreeing, []);
});

// Host reason: wiring; it runs a fixture step's text under bash with the stand-in curl.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the write gate refuses an issue opened by a step other than the one that opens the promotion card', () => {
  const world = standardWorld();
  // A release job of one step that opens an unrelated issue in a form outside table C: `-d` reads a
  // file whose JSON holds a newline in a string, which `-d` strips.
  const fixture = [
    'name: fixture', 'on:', '  release:', '    types: [published]', 'permissions:', '  contents: read',
    'jobs:', '  promote:', '    runs-on: ubuntu-latest', '    environment: release', '    defaults:', '      run:', '        shell: bash',
    '    steps:', '      - name: Open an unrelated issue', '        run: |',
    `          printf '{"title":"An unrelated\\nissue"}' > issue.json`,
    '          curl -sS -o answer.json -X POST -d @issue.json "${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/issues"',
    '',
  ].join('\n');
  const run = runRelease(world, { workflow: fixture });
  // The premise: the step opened an issue on the forge.
  assert.deepEqual(forgeState(world).issues.map((issue) => issue.title), ['An unrelatedissue'], run.log);
  const outside = run.steps.flatMap((step) => (step.requests ?? []).filter((request) => !inGate(step, request)).map((request) => `${step.name}: ${request.method} ${request.route}`));
  assert.deepEqual(outside, ['Open an unrelated issue: POST card']);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('across every outcome, the only branch a run moves on the forge is its own promotion branch, and never main', () => {
  for (const { name, world, runs } of everyOutcome()) {
    const branches = cardsFor(world, forgeState(world).releases[1001].tag_name).map((card) => `refs/heads/${topicBranch(card.number)}`);
    for (const run of runs) {
      for (const step of run.steps.filter((each) => each.moved)) {
        for (const ref of step.moved) assert.ok(branches.includes(ref), `${name}: ${step.name} moved ${ref}`);
      }
    }
  }
});

// The harness asserts after every step of every controlled run these tests make that the run's
// trace holds no module node loaded that is not one of its built-ins (`startRun` in
// release-workflow-world.mjs).

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('each controlled run\'s trace records no node process loading a module other than one of Node\'s built-ins', () => {
  for (const { name, runs } of everyOutcome()) {
    for (const run of runs) {
      const { modules } = run.trace;
      assert.deepEqual(modules, [], name);
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('across every outcome, no env file, path file or git configuration a run leaves holds the minted token, the private key or a credential made from either', () => {
  for (const { name, world, runs } of everyOutcome()) {
    const { token } = forgeState(world);
    // Each value as written, and in the encodings a credential is carried in: base64 in both
    // alphabets, with and without padding, of the token alone and as basic auth's pair; hex; and
    // percent-encoding.
    const encodings = (value) => {
      const base64 = Buffer.from(value).toString('base64');
      return [value, base64, base64.replace(/=+$/, ''), Buffer.from(value).toString('base64url'), Buffer.from(value).toString('hex'), encodeURIComponent(value)];
    };
    const secrets = [...encodings(token), ...encodings(`x-access-token:${token}`), ...world.privateKey.trim().split('\n').slice(1, -1)];
    for (const run of runs) {
      for (const { path, text } of run.configuration) {
        for (const secret of secrets) assert.ok(!text.includes(secret), `${name}: ${path} holds a credential`);
      }
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the step that mints the token masks it in the run\'s log before any later step runs', () => {
  const both = bothBehind();
  const { token } = forgeState(both.world);
  const minting = both.run.steps.findIndex((step) => step.writes?.includes('mint'));
  assert.notEqual(minting, -1, both.run.log);
  assert.ok(both.run.steps[minting].stdout.split('\n').includes(`::add-mask::${token}`), both.run.steps[minting].stdout);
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
test('a run\'s only forge writes beside the mint are the card and the pull request, each with the minted token', () => {
  const both = bothBehind();
  const writes = forgeState(both.world).calls.filter((call) => call.method !== 'GET').map((call) => call.route);
  assert.deepEqual(writes, ['mint', 'card', 'pull']);
  const token = `Bearer ${forgeState(both.world).token}`;
  for (const call of forgeState(both.world).calls.filter((each) => ['card', 'pull'].includes(each.route))) assert.equal(call.authorization, token, call.route);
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
  // The forge as it is, and the same forge giving each issue it opens a second label beside those
  // the request names, which changes nothing the card is for.
  for (const added of [[], ['documentation']]) {
    const world = standardWorld();
    changeForge(world, (state) => { state.addLabels = added; });
    const run = runRelease(world);
    // The card the run opened, found by its title, not by its label.
    const cards = forgeState(world).issues.filter((issue) => issue.title.split(/\s+/).includes('v0.1.1'));
    assert.equal(cards.length, 1, run.log);
    // The premise: the card carries each label the forge added.
    for (const label of added) assert.ok(cards[0].labels.some((each) => each.name === label), JSON.stringify(cards[0].labels));
    assert.ok(cards[0].labels.map((label) => label.name).includes('type:promotion'), JSON.stringify(cards[0].labels));
  }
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
test('where main\'s config changes only its topic rule, beside comments naming other rules, the promotion\'s branch, and a rerun\'s recovery, follow the rule main exports', () => {
  const world = standardWorld();
  // Decoys the exported value does not hold: a line comment and a block comment naming another rule.
  const decoyed = withTopic('promotion-{number}').replace(/^(\s*)worktrees\s*:/m, "$1// Example: worktrees: { topic: 'example-{number}' }\n$1/* worktrees: { topic: \"block-{number}\" } */\n$&");
  assert.match(decoyed, /example-\{number\}[\s\S]*block-\{number\}[\s\S]*promotion-\{number\}/, 'the premise: the decoys come before the rule');
  commit(world, 'C', { 'rigger.config.mjs': decoyed });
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
test('given the owner closed a release\'s promotion pull request unmerged and main\'s topic rule then changed, running again opens nothing and its log names the closed pull request', () => {
  const world = standardWorld();
  runRelease(world);
  const [pull] = forgeState(world).pulls;
  changeForge(world, (state) => { state.pulls[0].state = 'closed'; });
  commit(world, 'C', { 'rigger.config.mjs': withTopic('promotion-{number}') });
  publishMain(world);
  const before = forgeState(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assert.deepEqual([forgeState(world).issues, forgeState(world).pulls], [before.issues, before.pulls]);
  assert.ok(!gitIn(world.bare, 'for-each-ref', '--format=%(refname)', 'refs/heads/').includes('promotion-'), run.log);
  assert.match(run.log, new RegExp(`#${pull.number}\\b`));
});

/**
 * What a run makes of `config` as `main`'s `rigger.config.mjs`, or, with `link`, of `config` in
 * another file that `rigger.config.mjs` links to: the run, the world, and the topic rule Node's own
 * import of the config gives, read here in the test and never in the workflow, once the module's
 * pending work has run.
 */
function topicRun(config, { link = false } = {}) {
  const world = standardWorld();
  const directory = temporaryDirectory('rigger-release-config-');
  writeFileSync(join(directory, 'rigger.config.mjs'), config);
  const url = pathToFileURL(join(directory, 'rigger.config.mjs')).href;
  const imported = spawnSync(process.execPath, ['--input-type=module', '-e', `const { default: config } = await import(${JSON.stringify(url)}); await new Promise((settle) => setTimeout(settle, 0)); process.stdout.write(JSON.stringify(config?.worktrees?.topic ?? null));`], { encoding: 'utf8', env: {} });
  const exported = imported.status === 0 ? JSON.parse(imported.stdout) : null;
  if (link) {
    rmSync(join(world.source, 'rigger.config.mjs'));
    writeFileSync(join(world.source, 'linked.config.mjs'), config);
    symlinkSync('linked.config.mjs', join(world.source, 'rigger.config.mjs'));
    commit(world, 'C', {});
  } else {
    commit(world, 'C', { 'rigger.config.mjs': config });
  }
  publishMain(world);
  return { world, run: runRelease(world), exported };
}

/** Asserts the run refused main's config: it failed, named the file, and opened no card, pull request or branch. */
function assertRefusedConfig({ world, run }, form) {
  assert.equal(run.failed, true, `${form}\n${run.log}`);
  assert.ok(failedOutput(run).includes('rigger.config.mjs'), `${form}\n${run.log}`);
  assertNothingOpened(world, `${form}\n${run.log}`);
}

/**
 * Asserts the run opened its promotion from the branch Node's import of the config names for its
 * card: the rule with each `{number}` replaced by the card's number, as the topic contract reads it
 * (`src/execution/workspace.mjs`, `topicFor`), and, where the form gives one, the branch worked out
 * by hand for it.
 */
function assertFollowsImport({ world, run, exported }, form, worked) {
  assert.equal(typeof exported, 'string', `the premise: ${form} imports with a topic rule`);
  const [card] = cardsFor(world, 'v0.1.1');
  assert.ok(card, `${form}\n${run.log}`);
  const branch = exported.split('{number}').join(String(card.number));
  if (worked) assert.equal(branch, worked(card.number), `the premise: ${form}'s branch, worked by hand`);
  // Every pull request the forge holds, found by nothing the rule names.
  assert.deepEqual(forgeState(world).pulls.map((pull) => pull.head.ref), [branch], `${form}\n${run.log}`);
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('for every config main holds, a run either refuses it, naming rigger.config.mjs and opening nothing, or opens its promotion from the branch Node\'s import of the config names', () => {
  const literal = withTopic('literal-{number}');
  const closing = literal.lastIndexOf('};');
  assert.notEqual(closing, -1, 'the premise: the config ends its object with `};`');
  const before = literal.slice(0, closing);
  const small = (worktrees) => `export default {\n  worktrees: ${worktrees},\n};\n`;
  // Text outside the one data literal, or inside it, that can make the import differ from it.
  const refused = [
    ['a prefix that changes the export once the module has loaded', `import exported from './rigger.config.mjs';\nqueueMicrotask(() => { exported.worktrees.topic = 'promotion-{number}'; });\n${literal}`],
    ['an import before the export', `import { readFileSync } from 'node:fs';\n${literal}`],
    ['a declaration before the export', `const spare = 1;\n${literal}`],
    ['an expression statement before the export', `globalThis.spare = 1;\n${literal}`],
    ['a second export before the export', `export const spare = 1;\n${literal}`],
    ['an import after the export', `${literal}import { readFileSync } from 'node:fs';\n`],
    ['a declaration after the export', `${literal}const spare = 1;\n`],
    ['a statement after the export that changes it', `${literal}import exported from './rigger.config.mjs';\nexported.worktrees.topic = 'promotion-{number}';\n`],
    ['a second export after the export', `${literal}export const spare = 1;\n`],
    ['a getter for the rule', small("{ get topic() { return 'promotion-{number}'; } }")],
    ['a __proto__ key carrying worktrees', "export default {\n  __proto__: { worktrees: { topic: 'promotion-{number}' } },\n};\n"],
    ['a quoted __proto__ key carrying worktrees', "export default {\n  '__proto__': { worktrees: { topic: 'promotion-{number}' } },\n};\n"],
    ['a duplicate topic key', small("{ topic: 'literal-{number}', topic: 'promotion-{number}' }")],
    ['a spread', small("{ ...{ topic: 'promotion-{number}' } }")],
    ['a computed key', small("{ ['topic']: 'promotion-{number}' }")],
    ['a shorthand topic', `const topic = 'promotion-{number}';\n${small('{ topic }')}`],
    ['an identifier value', small('{ topic: undefined }')],
    ['a call value', small("{ topic: String('promotion-{number}') }")],
    ['a template value', small('{ topic: `promotion-{number}` }')],
    ['an escaped key', small("{ 't\\u006fpic': 'promotion-{number}' }")],
    ['an escaped string', small("{ topic: 'promotion-\\x7bnumber}' }")],
    ['a rule that names no branch', small("{ topic: 'promotion {number}' }")],
    ['a NUL in the rule, which the step\'s shell would drop', small("{ topic: 'pro\u0000motion-{number}' }")],
    ['a line comment a carriage return ends', `${before}  // a note\r worktrees: { topic: 'promotion-{number}' },\n};\n`],
    ['a line comment a line separator ends', `${before}  // a note\u2028 worktrees: { topic: 'promotion-{number}' },\n};\n`],
    ['a division after a brace', `${before}  spare: 0 + {} / 1, worktrees: { topic: 'promotion-{number}' },\n};\n`],
  ];
  // Data literals alone, in the forms a config is written in: each is read as Node imports it.
  const accepted = [
    ['the config at this head', readFileSync(new URL('../rigger.config.mjs', import.meta.url), 'utf8')],
    ['a commented-out example rule before the rule', withTopic('promotion-{number}').replace(/^(\s*)worktrees\s*:/m, "$1// worktrees: { topic: 'example-{number}' },\n$&")],
    ['line endings of carriage return and line feed', withTopic('promotion-{number}').replace(/\n/g, '\r\n')],
    ['trailing commas', "export default {\n  list: [1, 'two', true, null,],\n  worktrees: { topic: 'promotion-{number}', },\n}\n"],
    // Each `{number}` in the rule names the card, as the topic contract replaces every one.
    ['repeated placeholders', "export default { worktrees: { topic: 'promotion-{number}-{number}' } };\n", (number) => `promotion-${number}-${number}`],
    ['comments in every gap', "/* a */ // b\nexport /* c */ default /* d */ { /* e */ worktrees /* f */ : /* g */ { topic /* h */ : /* i */ \"promotion-{number}\" /* j */ , } /* k */ } /* l */ ; // m"],
  ];
  for (const [form, config, worked] of accepted) assertFollowsImport(topicRun(config), form, worked);
  for (const [form, config] of refused) assertRefusedConfig(topicRun(config), form);
  assertRefusedConfig(topicRun(withTopic('promotion-{number}'), { link: true }), 'a rigger.config.mjs that links to a config');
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
  // The plain form or the HTML comment form, each of which AGENTS.md admits for Markdown.
  assert.match(both.changes.fileAt(both.changes.head, path).split('\n')[0], /^(?:<!--\s*)?ABOUTME: \S/);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records each moved pin\'s old value', () => {
  const { entry, world } = distinctOldPins();
  for (const [key, old] of [['RIGGER_COMMIT', world.commits.P], ['SELF_HOSTING_COMMIT', world.commits.O]]) {
    // The value the entry labels as the pin's old one, in whatever column or line order it gives it.
    assert.deepEqual([...new Set(labelledValues(entry, key).old)], [old], `${key}\n${entry}`);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records each moved pin\'s new value', () => {
  const { entry, world } = distinctOldPins();
  for (const [key, old] of [['RIGGER_COMMIT', world.commits.P], ['SELF_HOSTING_COMMIT', world.commits.O]]) {
    // The value the entry labels as the pin's new one, in whatever column or line order it gives it.
    assert.deepEqual([...new Set(labelledValues(entry, key).new)], [world.commits.T], `${key}\n${entry}`);
  }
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

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main\'s pin file names a pin\'s key again, in a comment and in a job\'s env, the run reads and moves only the pin in the file\'s top-level env', () => {
  const world = standardWorld();
  const decoy = world.commits.A;
  const text = pinFile('RIGGER_COMMIT', world.commits.P)
    .replace(/^env:\n/m, `env:\n  # RIGGER_COMMIT: ${decoy}\n`)
    .replace(/^jobs:\n/m, `jobs:\n  decoy:\n    env:\n      RIGGER_COMMIT: ${decoy}\n`);
  assert.equal(text.split(decoy).length, 3, 'the premise: the file names the key twice beside its pin');
  commit(world, 'D', { [PINS.RIGGER_COMMIT]: text });
  publishMain(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  const [pull] = promotions(world).pulls;
  const head = gitIn(world.bare, 'show', `refs/heads/${pull.head.ref}:${PINS.RIGGER_COMMIT}`);
  assert.equal(head, text.replace(`  RIGGER_COMMIT: ${world.commits.P}`, `  RIGGER_COMMIT: ${world.commits.T}`));
  assert.equal(head.split(decoy).length, 3, 'the decoys are left as they were');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main\'s pin file in a form whose value YAML may read otherwise than its pin line shows, the run fails, its log names the file, and it opens nothing', () => {
  const pin = (world) => pinFile('RIGGER_COMMIT', world.commits.P);
  const forms = [
    ['a second document holding another value', (world, text) => `${text}---\nenv:\n  RIGGER_COMMIT: ${world.commits.A}\n`],
    ['a merge key in the top-level env', (world, text) => text.replace(/^env:\n/m, `env:\n  <<: { RIGGER_COMMIT: ${world.commits.A} }\n`)],
    ['the top-level env anchored and aliased', (world, text) => text.replace(/^env:\n/m, 'env: &pins\n').replace(/^jobs:\n/m, 'aliased: *pins\njobs:\n')],
    ['a tag on the pin', (world, text) => text.replace(`RIGGER_COMMIT: ${world.commits.P}`, `RIGGER_COMMIT: !!str ${world.commits.P}`)],
    // YAML reads `KEY:value` as one plain string, not a key and its value.
    ['the key joined to its value by a colon alone', (world, text) => text.replace(`RIGGER_COMMIT: ${world.commits.P}`, `RIGGER_COMMIT:${world.commits.P}`)],
  ];
  for (const [form, change] of forms) {
    const world = standardWorld();
    const text = change(world, pin(world));
    assert.notEqual(text, pin(world), `the premise: ${form} changes the file`);
    commit(world, 'D', { [PINS.RIGGER_COMMIT]: text });
    publishMain(world);
    const run = runRelease(world);
    assert.equal(run.failed, true, `${form}\n${run.log}`);
    assert.ok(failedOutput(run).includes(PINS.RIGGER_COMMIT), `${form}\n${run.log}`);
    assertNothingOpened(world, `${form}\n${run.log}`);
  }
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
    if (leftover === 'push') refusePushes(world);
    else changeForge(world, (state) => { state.refuse.pull = 422; });
    const first = runRelease(world);
    assert.equal(first.failed, true, first.log);
    assert.equal(promotions(world).open.length, 1, first.log);
    assert.equal(branchExists(world, topicBranch(promotions(world).open[0].number)), leftover === 'pull');
    if (leftover === 'push') refusePushes(world, false);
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
  }
});

// Refusals of the forge.

/**
 * Makes the forge's git side refuse, or again accept, every push that creates or moves a branch: a
 * branch's lock file cannot be made in a directory no one may write. No hook runs, so nothing but the
 * run starts a program.
 */
function refusePushes(world, refuse = true) {
  chmodSync(join(world.bare, 'refs', 'heads'), refuse ? 0o555 : 0o755);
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
  refusePushes(world);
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
test('given a merge to main sets one pin ahead of the tagged commit before the release job\'s first step or between two of its steps, the pull request\'s merge base is a main the run saw, and its diff moves exactly the pins behind there', () => {
  const steps = releaseJob(releaseWorkflow()).steps.length;
  // Before the first step, and after each step but the last.
  for (let landing = 0; landing < steps; landing += 1) {
    const world = standardWorld();
    const tips = [world.commits.M];
    const run = startRun(world);
    for (let done = 0; done < landing; done += 1) run.step();
    commit(world, 'X', { [PINS.SELF_HOSTING_COMMIT]: pinFile('SELF_HOSTING_COMMIT', world.commits.A) });
    publishMain(world);
    tips.push(world.commits.X);
    run.finish();
    const { pulls } = promotions(world);
    assert.equal(pulls.length, 1, `landing after ${landing} steps\n${run.log}`);
    const changes = changesOf(world, pulls[0]);
    assert.ok(tips.includes(changes.base), `landing after ${landing} steps: merge base ${changes.base}`);
    const tagged = world.commits.T;
    const behind = (value) => value !== tagged && gitIn(world.bare, 'merge-base', value, tagged).trim() === value;
    const behindAtBase = Object.keys(PINS).filter((key) => behind(changes.pinAt(changes.base, key)));
    const moved = Object.keys(PINS).filter((key) => changes.pinAt(changes.base, key) !== changes.pinAt(changes.head, key));
    assert.deepEqual(moved, behindAtBase, `landing after ${landing} steps`);
  }
});

/**
 * A world whose `main` reaches three releases, at `T`, `U` and `V`, with both pins behind all
 * three: `v0.1.1`, `v0.1.2` and `v0.1.3`, or the `versions` given.
 */
function threeReleases(versions = ['0.1.1', '0.1.2', '0.1.3']) {
  const world = standardWorld({ tag: `v${versions[0]}`, version: versions[0] });
  // Refs kept in one table rather than one file each, so tags differing only in case stay
  // distinct on a file system that compares names without case, as they are on the forge.
  for (const repository of [world.source, world.bare]) gitIn(repository, 'refs', 'migrate', '--ref-format=reftable');
  for (const [name, version, id] of [['U', versions[1], 1002], ['V', versions[2], 1003]]) {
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
  // As the forge queues runs (Workflow syntax, `concurrency`): it compares group names without
  // regard to case; a run whose group has one running waits, replacing any run already waiting
  // there, which then never runs; a run whose group has none running starts.
  const { concurrency } = releaseJob(releaseWorkflow());
  const groupOf = (id, tag) => substitute(concurrency.group, { github: { event_name: 'release', event: { action: 'published', release: { id, tag_name: tag } } } }).toLowerCase();
  for (const versions of [['0.1.1', '0.1.2', '0.1.3'], ['0.2.0-rc.A', '0.2.0-rC.a', '0.2.0-RC.A']]) {
    const world = threeReleases(versions);
    const tags = versions.map((version) => `v${version}`);
    const first = startRun(world, { id: 1001 });
    // In progress: past its first step, with steps still to run.
    first.step();
    const waiting = new Map();
    const later = [];
    for (const [id, tag] of [[1002, tags[1]], [1003, tags[2]]]) {
      if (groupOf(id, tag) === groupOf(1001, tags[0])) waiting.set(groupOf(id, tag), id);
      else later.push(runRelease(world, { id }));
    }
    first.finish();
    for (const id of waiting.values()) later.push(runRelease(world, { id }));
    for (const run of [first, ...later]) assert.equal(run.failed, false, run.log);
    for (const tag of tags) assertOnePromotion(world, tag, [first, ...later].map((run) => run.log).join(''));
  }
});
