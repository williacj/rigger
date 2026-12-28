// ABOUTME: Runs this repository's release workflow's release job, its steps as the file at the head
// holds them, against a stand-in forge: what a published release opens, what it refuses to open,
// what fails the run, and what overlapping runs leave.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { PIN, parsePin } from '../src/config/pin.mjs';
import { acceptanceItems, checkAcceptanceForm } from '../src/workflow/form-check.mjs';
import {
  FIXED, PINS, addRelease, branchExists, cardsFor, changeForge, commit, forgeState,
  pinFile, publishMain, pullsFor, releaseJob, releaseWorkflow, runRelease, standardWorld, startRun, substitute, topicBranch,
} from './release-workflow-world.mjs';
import { gitIn } from './git-repository.mjs';
import { cloneInto } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

// Host reason: wiring; verify real Git object storage, refs and independent forge state.
// Rigger decision: none; this checks the release fixture itself.
test('release histories build a common prefix once and keep each source and forge private', () => {
  const first = standardWorld();
  const second = standardWorld();
  const original = readFileSync(join(first.source, 'README.md'), 'utf8');
  const different = standardWorld({ tag: 'v0.1.2' });
  assert.notEqual(first.prefixId, different.prefixId);
  const storage = ({ source }) => {
    const objects = join(source, '.git', 'objects');
    const files = readdirSync(objects, { recursive: true }).map(name => statSync(join(objects, name), { bigint: true }))
      .filter(entry => entry.isFile());
    assert.ok(files.length > 0);
    return new Set(files.map(entry => entry.dev + ':' + entry.ino));
  };
  const used = storage(first);
  assert.ok(first.privateKey !== second.privateKey);
  writeFileSync(join(first.source, 'README.md'), 'changed');
  gitIn(first.source, 'branch', 'private');
  gitIn(first.bare, 'branch', 'private');
  changeForge(first, state => { state.next = 9; });
  first.commits.T = 'changed';
  for (const other of [second, standardWorld()]) {
    assert.equal(other.prefixId, first.prefixId);
    for (const id of storage(other)) {
      assert.ok(!used.has(id), 'each source owns its Git objects');
      used.add(id);
    }
    assert.equal(readFileSync(join(other.source, 'README.md'), 'utf8'), original);
    assert.equal(forgeState(other).next, 1);
    for (const repo of [other.source, other.bare]) {
      assert.equal(gitIn(repo, 'branch', '--list', 'private'), '');
      assert.equal(gitIn(repo, 'rev-parse', 'refs/tags/v0.1.1').trim(), other.commits.T);
      assert.equal(gitIn(repo, 'rev-list', '--first-parent', 'main').trim(),
        ['M', 'A', 'T', 'O', 'P'].map(name => other.commits[name]).join('\n'));
    }
  }
});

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
  assert.ok(pull, 'distinct old pins need a promotion pull');
  const changes = changesOf(world, pull);
  assert.ok(changes.journal.length, 'distinct old pins need a journal');
  const [[, path]] = changes.journal;
  return { world, entry: changes.fileAt(changes.head, path) };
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
  return { world, run, card: open[0], pull: pulls[0] };
}

// What a run writes and leaves.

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

// Every attempt is checked against the same final forge state, including after recovery.
function checkRestrictions(observe, world, ...runs) {
  const { token, releases } = forgeState(world);
  const branches = cardsFor(world, releases[1001].tag_name).map((card) => `refs/heads/${topicBranch(card.number)}`);
  // Each value as written, and in the encodings a credential is carried in: base64 in both
  // alphabets, with and without padding, of the token alone and as basic auth's pair; hex; and
  // percent-encoding.
  const encodings = (value) => {
    const base64 = Buffer.from(value).toString('base64');
    return [value, base64, base64.replace(/=+$/, ''), Buffer.from(value).toString('base64url'), Buffer.from(value).toString('hex'), encodeURIComponent(value)];
  };
  const secrets = [...encodings(token), ...encodings(`x-access-token:${token}`), ...world.privateKey.trim().split('\n').slice(1, -1)];

  for (const [index, run] of runs.entries()) {
    const check = (label, assertion) => observe(`run ${index + 1}: ${label}`, assertion);
    check('requests', () => {
      for (const step of run.steps) {
        for (const request of step.requests ?? []) assert.ok(inGate(step, request));
      }
      for (const request of run.otherRequests) assert.equal(request.method, 'GET');
    });
    check('moved refs', () => {
      for (const step of run.steps) {
        for (const ref of step.moved ?? []) assert.ok(branches.includes(ref));
      }
    });
    check('loaded modules', () => assert.deepEqual(run.trace.modules, []));
    check('configuration', () => {
      for (const { text } of run.configuration) {
        for (const secret of secrets) assert.ok(!text.includes(secret));
      }
    });
  }
}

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

// A missing premise can throw before an assertion. Keep checking the other observations
// and report only their labels, since even an error message may carry a credential.
function checkObservations(checks) {
  const failures = [];
  checks((label, check) => {
    try {
      check();
    } catch {
      failures.push(label);
    }
  });
  if (failures.length) assert.fail(failures.join('\n'));
}

// A published release with both pins behind.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: R-CARD-8, checkAcceptanceForm in src/workflow/form-check.mjs admitting an acceptance that does not restate its title.
// Deterministic counterpart: test/release-workflow-file.test.mjs :: checkAcceptanceForm admits the fixed acceptance under a promotion card's title
// Rigger decision: R-CARD-12, acceptanceItems in src/workflow/form-check.mjs reading the items from the body's source text.
// Deterministic counterpart: test/release-workflow-file.test.mjs :: acceptanceItems reads the fixed acceptance's bullets, in order
test('a promotion with both pins behind checks credentials, card, pull, pins and journal', () => {
  const both = bothBehind();
  const { run, world } = both;
  checkObservations((observe) => {
    checkRestrictions(observe, world, run);
    observe('promotion label without extra labels', () => assertPromotionLabel(world, []));
    observe('mint mask', () => {
      const { token } = forgeState(world);
      const minting = run.steps.findIndex((step) => step.writes?.includes('mint'));
      assert.notEqual(minting, -1);
      assert.ok(run.steps[minting].stdout.split('\n').includes(`::add-mask::${token}`));
    });
    observe('sole key holder writes only mint', () => {
      const holders = run.steps.filter((step) => step.holdsKey);
      assert.equal(holders.length, 1);
      assert.deepEqual(holders[0].writes, ['mint']);
    });
    observe('token holders and exact write set', () => {
      const branch = `push refs/heads/${both.pull.head.ref}`;
      for (const step of run.steps.filter((each) => each.writes)) {
        const spends = step.writes.filter((write) => ['card', 'pull', branch].includes(write));
        if (step.holdsToken) assert.ok(spends.length > 0 && spends.length === step.writes.length);
        else assert.deepEqual(spends, []);
      }
      assert.deepEqual(run.steps.flatMap((step) => step.writes ?? []).filter((write) => write !== 'mint').sort(), ['card', 'pull', branch].sort());
    });
    observe('ordered forge writes and bearer tokens', () => {
      const writes = forgeState(world).calls.filter((call) => call.method !== 'GET').map((call) => call.route);
      assert.deepEqual(writes, ['mint', 'card', 'pull']);
      const token = `Bearer ${forgeState(world).token}`;
      for (const call of forgeState(world).calls.filter((each) => ['card', 'pull'].includes(each.route))) assert.equal(call.authorization, token, call.route);
    });
    observe('successful release and one open card', () => {
      assert.equal(run.failed, false);
      assert.equal(promotions(world).open.length, 1);
    });
    observe('one open pull targeting main', () => {
      const { pulls } = promotions(world);
      assert.equal(pulls.length, 1);
      assert.equal(pulls[0].state, 'open');
      assert.equal(pulls[0].base.ref, 'main');
    });

    let changes;
    observe('promotion diff', () => {
      changes = changesOf(world, both.pull);
    });
    observe('RIGGER_COMMIT from P to T', () => {
      assert.equal(changes.pinAt(changes.base, 'RIGGER_COMMIT'), world.commits.P);
      assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits.T);
    });
    observe('SELF_HOSTING_COMMIT from P to T', () => {
      assert.equal(changes.pinAt(changes.base, 'SELF_HOSTING_COMMIT'), world.commits.P);
      assert.equal(changes.pinAt(changes.head, 'SELF_HOSTING_COMMIT'), world.commits.T);
    });
    observe('only pin lines change and one journal is added', () => {
      assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.RIGGER_COMMIT], ['M', PINS.SELF_HOSTING_COMMIT]]);
      assert.equal(changes.journal.length, 1);
      assert.equal(changes.journal[0][0], 'A');
      for (const key of Object.keys(PINS)) {
        const before = changes.fileAt(changes.base, PINS[key]).split('\n');
        const after = changes.fileAt(changes.head, PINS[key]).split('\n');
        assert.equal(after.length, before.length, key);
        const differing = before.map((line, at) => [line, after[at]]).filter(([one, other]) => one !== other);
        assert.equal(differing.length, 1, key);
        assert.ok(differing[0][0].trimStart().startsWith(`${key}:`) && differing[0][1].trimStart().startsWith(`${key}:`));
      }
      // Byte for byte, the head's file is the base's with only the pin's value replaced.
      assert.equal(changes.fileAt(changes.head, PINS.SELF_HOSTING_COMMIT), pinFile('SELF_HOSTING_COMMIT', world.commits.T));
      assert.equal(changes.fileAt(changes.head, PINS.RIGGER_COMMIT), pinFile('RIGGER_COMMIT', world.commits.T));
    });
    observe('fixed card body', () => {
      assert.equal(both.card.body, FIXED);
    });
    observe('version tokens', () => {
      const tokens = both.card.title.split(/\s+/);
      assert.equal(tokens.filter((token) => token === 'v0.1.1').length, 1);
      assert.deepEqual(tokens.filter((token) => /^v[0-9]/.test(token)), ['v0.1.1']);
    });
    observe('acceptance admission', () => {
      assert.deepEqual(checkAcceptanceForm({ number: both.card.number, title: both.card.title, body: both.card.body }), { admitted: true });
    });
    observe('thirteen ordered bullets', () => {
      const bullets = FIXED.split('\n').filter((line) => line.startsWith('- ')).map((line) => line.slice(2));
      assert.equal(bullets.length, 13);
      assert.deepEqual(acceptanceItems(both.card.body), bullets);
    });
    observe('configured topic branch', () => {
      assert.equal(both.pull.head.ref, topicBranch(both.card.number));
    });
    observe('journal path and card number', () => {
      const [[, path]] = changes.journal;
      assert.match(path, new RegExp(`^docs/journal/\\d{4}-\\d{2}-\\d{2}-\\d{4}-${both.card.number}-[a-z0-9]+(?:-[a-z0-9]+)*\\.md$`));
    });
    observe('journal header', () => {
      const [[, path]] = changes.journal;
      // The plain form or the HTML comment form, each of which AGENTS.md admits for Markdown.
      assert.match(changes.fileAt(changes.head, path).split('\n')[0], /^(?:<!--\s*)?ABOUTME: \S/);
    });
    observe('bounded journal tag', () => {
      const [[, path]] = changes.journal;
      assert.match(changes.fileAt(changes.head, path), /(?:^|[^\w.])v0\.1\.1(?![\w.]*\d)/);
    });
  });
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion with distinct old pins records the labelled old and new values', () => {
  const { entry, world } = distinctOldPins();
  checkObservations((observe) => {
    for (const [key, old] of [['RIGGER_COMMIT', world.commits.P], ['SELF_HOSTING_COMMIT', world.commits.O]]) {
      observe(`${key} old value`, () => {
        assert.deepEqual([...new Set(labelledValues(entry, key).old)], [old]);
      });
      observe(`${key} new value`, () => {
        assert.deepEqual([...new Set(labelledValues(entry, key).new)], [world.commits.T]);
      });
    }
  });
});

function assertPromotionLabel(world, added) {
  // The card the run opened, found by its title, not by its label.
  const cards = forgeState(world).issues.filter((issue) => issue.title.split(/\s+/).includes('v0.1.1'));
  assert.equal(cards.length, 1);
  // The premise: the card carries each label the forge added.
  for (const label of added) assert.ok(cards[0].labels.some((each) => each.name === label), JSON.stringify(cards[0].labels));
  assert.ok(cards[0].labels.map((label) => label.name).includes('type:promotion'), JSON.stringify(cards[0].labels));
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s card carries the label type:promotion', () => {
  const added = ['documentation'];
  const world = standardWorld();
  changeForge(world, (state) => { state.addLabels = added; });
  runRelease(world);
  assertPromotionLabel(world, added);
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
  checkObservations((observe) => {
    checkRestrictions(observe, world, run);
    observe('failure', () => assert.equal(run.failed, true));
    observe('config diagnostic', () => assert.ok(failedOutput(run).includes('rigger.config.mjs')));
    observe('nothing opened', () => assertNothingOpened(world));
  });
});

// Which pins move.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given one pin behind and the other at or ahead of the tagged commit, the pull request changes only the pin that was behind', () => {
  checkObservations((observe) => {
    for (const other of ['T', 'A']) {
      const world = standardWorld({ pins: { RIGGER_COMMIT: other, SELF_HOSTING_COMMIT: 'P' } });
      if (other === 'A') {
        assert.match(gitIn(world.bare, 'show', `v0.1.1:${PINS.RIGGER_COMMIT}`), new RegExp(`RIGGER_COMMIT: ${world.commits.P}`), 'the premise: the tagged commit\'s own copy is behind');
      }
      runRelease(world);
      const { pulls } = promotions(world);
      observe(`${other} pull count`, () => assert.equal(pulls.length, 1));
      if (!pulls.length) continue;
      const changes = changesOf(world, pulls[0]);
      observe(`${other} changed paths`, () => assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.SELF_HOSTING_COMMIT]], other));
      observe(`${other} unchanged pin`, () => assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits[other]));
      if (other === 'A') observe('A untouched pin file', () => assert.ok(!changes.status.some(([, path]) => path === PINS.RIGGER_COMMIT)));
    }
  });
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

// The config pin.

/** The files a promotion pull request changes beside its journal entry, in git's order. */
const pinFilesChanged = (changes) => changes.status.filter(([, path]) => !path.startsWith('docs/journal/'));

/** The text of a config pin naming `commit`, on one line. */
const configPin = (commit) => `${JSON.stringify({ config: commit })}\n`;

/** Commits `text` as `main`'s config pin and publishes it. */
function pinConfig(world, text) {
  commit(world, 'CP', { [PIN]: text });
  publishMain(world);
}

/** Asserts the run failed naming the config pin's file, and opened no card, pull request or branch. */
function assertRefusedConfigPin(world, run, form) {
  assert.equal(run.failed, true, `${form}\n${run.log}`);
  assert.ok(failedOutput(run).includes(PIN), `${form}\n${run.log}`);
  assertNothingOpened(world, `${form}\n${run.log}`);
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a config pin main holds behind the tagged commit moves to it with no other byte of its file changed, and one main holds at the tagged commit or off its history stays as it is', () => {
  // Every row has the gate's pin behind, so each opens a promotion whose diff shows what the config pin did.
  const rows = [
    ['one line', 'P', configPin],
    ['several lines, the value on a line after its key, and no final newline', 'O', (commit) => `{\n  "config":\n    "${commit}"\n}`],
    ['line endings of carriage return and line feed', 'P', (commit) => `{\r\n\t"config" : "${commit}"\r\n}\r\n`],
    // JSON takes the last of two equal keys, so the first may hold a byte that is no UTF-8.
    ['a byte that is no UTF-8, in a value the last one overrides', 'P', (commit) => Buffer.from(`{"config":"\xff","config":"${commit}"}\n`, 'latin1')],
    ['a regular file whose mode is executable', 'P', configPin, '100755'],
    ['the tagged commit', 'T', configPin],
    ['a commit after the tagged commit', 'A', configPin],
    ['a commit beside the tagged commit, which main reaches by a merge', 'S', configPin],
  ];
  for (const [form, named, textFor, mode = '100644'] of rows) {
    const world = standardWorld({ pins: { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'T' } });
    gitIn(world.source, 'checkout', '-q', '-b', 'side', world.commits.O);
    commit(world, 'S', { 'side.md': 'beside the release\n' });
    gitIn(world.source, 'checkout', '-q', 'main');
    gitIn(world.source, 'merge', '-q', '--no-edit', 'side');
    pinConfig(world, textFor(world.commits[named]));
    if (mode === '100755') {
      chmodSync(join(world.source, PIN), 0o755);
      commit(world, 'X', {});
      publishMain(world);
    }
    const run = runRelease(world);
    assert.equal(run.failed, false, `${form}\n${run.log}`);
    const [pull] = promotions(world).pulls;
    assert.ok(pull, `${form}\n${run.log}`);
    const changes = changesOf(world, pull);
    const moves = ['P', 'O'].includes(named);
    // Compared as blobs, so a changed byte shows whatever text it decodes to.
    const expected = join(world.root, 'expected.pin');
    writeFileSync(expected, textFor(world.commits[moves ? 'T' : named]));
    assert.equal(gitIn(world.bare, 'rev-parse', `${changes.head}:${PIN}`), gitIn(world.bare, 'hash-object', expected), `${form}\n${changes.fileAt(changes.head, PIN)}`);
    assert.deepEqual(pinFilesChanged(changes), [['M', PINS.RIGGER_COMMIT], ...(moves ? [['M', PIN]] : [])], form);
    assert.equal(gitIn(world.bare, 'ls-tree', changes.head, '--', PIN).split(' ')[0], mode, form);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a config pin at main whose text the pin\'s parser refuses, whose entry is no regular file, or which names no commit the run holds, the run fails naming rigger.pin.json and opens nothing, whether or not another pin is behind', () => {
  // Where a text of a kind can name a commit, it names one the run could move the pin from, so that
  // only the parser refuses it. Git reads 39 digits of a SHA, and 41, as the commit the SHA names.
  const texts = [
    ['an empty file', () => ''],
    ['text that is not JSON', (commit) => `{config: "${commit}"}\n`],
    ['a JSON array', (commit) => `["${commit}"]\n`],
    ['an object with no config', (commit) => `{"pin":"${commit}"}\n`],
    ['an object with a second key', (commit) => `{"config":"${commit}","also":1}\n`],
    ['a config that is a number', () => '{"config":7}\n'],
    ['a config of 39 digits', (commit) => configPin(commit.slice(0, -1))],
    ['a config of 41 digits', (commit) => configPin(`${commit}0`)],
    // The whole SHA in capitals, which git reads as the same commit.
    ['a config holding an uppercase digit', (commit) => configPin(commit.toUpperCase())],
  ];
  // Each commits an entry at the pin's path that is no regular file, or a pin whose value names no
  // commit the run holds. `valid` is a pin's text that would be read, and moved, as a regular file.
  const link = (target) => (world) => symlinkSync(target, join(world.source, PIN));
  const entries = [
    ['a symbolic link to a valid pin', (world, valid) => { writeFileSync(join(world.source, 'linked.pin.json'), valid); link('linked.pin.json')(world); }, '120000'],
    ['a symbolic link whose target is missing', link('missing.pin.json'), '120000'],
    ['a directory', (world, valid) => { mkdirSync(join(world.source, PIN)); writeFileSync(join(world.source, PIN, PIN), valid); }, '040000'],
    ['a submodule', (world) => { cloneInto(world.source, join(world.source, PIN)); }, '160000'],
  ];
  const objects = [
    ['a tree', (world) => gitIn(world.source, 'rev-parse', `${world.commits.P}^{tree}`).trim()],
    ['a blob', (world) => gitIn(world.source, 'rev-parse', `${world.commits.P}:package.json`).trim()],
    ['an annotated tag that leads to an ancestor of the tagged commit', (world) => gitIn(world.source, 'rev-parse', 'refs/tags/older').trim()],
    ['the release\'s own annotated tag, which the run\'s fetch brings', (world) => gitIn(world.source, 'rev-parse', 'refs/tags/v0.1.1').trim()],
    ['an object the run\'s fetch did not bring', () => 'f'.repeat(40)],
  ];
  for (const others of ['P', 'T']) {
    const world = standardWorld({ pins: { RIGGER_COMMIT: others, SELF_HOSTING_COMMIT: others } });
    // The release's tag and an older one, each annotated: a tag object leading to its commit.
    for (const repository of [world.source, world.bare]) gitIn(repository, 'update-ref', '-d', 'refs/tags/v0.1.1');
    gitIn(world.source, 'tag', '-a', '-m', 'the release', 'v0.1.1', world.commits.T);
    gitIn(world.source, 'tag', '-a', '-m', 'an older commit', 'older', world.commits.P);
    const refused = (form) => {
      publishMain(world);
      assertRefusedConfigPin(world, runRelease(world), `${form}, with the other pins at ${others}`);
    };
    for (const [form, textFor] of texts) {
      const text = textFor(world.commits.P);
      assert.ok(parsePin(text).problem, `the premise: parsePin refuses ${form}`);
      commit(world, 'CP', { [PIN]: text });
      refused(form);
    }
    for (const [form, objectFor] of objects) {
      const text = configPin(objectFor(world));
      assert.equal(parsePin(text).problem, undefined, `the premise: parsePin reads ${form}`);
      commit(world, 'CP', { [PIN]: text });
      refused(form);
    }
    for (const [form, enter, mode] of entries) {
      rmSync(join(world.source, PIN), { recursive: true });
      // Its removal is a commit of its own, so git reads the next entry's kind afresh.
      commit(world, 'removed', {});
      enter(world, configPin(world.commits.P));
      commit(world, 'CP', {});
      assert.equal(gitIn(world.source, 'ls-tree', 'HEAD', '--', PIN).split(' ')[0], mode, `the premise: main holds ${form}`);
      refused(form);
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a config pin at main that replacing its SHA once would not move, the run fails naming rigger.pin.json and opens nothing where the pin is behind, and leaves the pin where it is not', () => {
  const forms = [
    ['the key config twice with the same SHA', (commit) => `{"config":"${commit}","config":"${commit}"}\n`],
    ['the first digit of the SHA as a \\u escape', (commit) => `{"config":"\\u${commit.charCodeAt(0).toString(16).padStart(4, '0')}${commit.slice(1)}"}\n`],
  ];
  // Both SHAs begin with a digit from 0 to 9, whose escape ends in that digit. The escaped text then
  // holds the whole old SHA across the escape, so a search for the SHA alone would find it.
  const commitDigitFirst = (world, name, files) => {
    for (let at = 0; !/^[0-9]/.test(world.commits[name] ?? ''); at += 1) commit(world, name, { ...files, 'README.md': `${name} ${at}\n` });
  };
  for (const [form, textFor] of forms) {
    const world = standardWorld();
    commitDigitFirst(world, 'C', {});
    commitDigitFirst(world, 'U', { 'package.json': `${JSON.stringify({ name: 'widgets', version: '0.1.2' }, null, 2)}\n` });
    gitIn(world.source, 'tag', 'v0.1.2', world.commits.U);
    addRelease(world, { id: 1002, tag: 'v0.1.2' });
    assert.deepEqual(parsePin(textFor(world.commits.C)), { commit: world.commits.C }, `the premise: parsePin reads ${form}`);
    pinConfig(world, textFor(world.commits.C));
    assertRefusedConfigPin(world, runRelease(world, { id: 1002 }), form);
    pinConfig(world, textFor(world.commits.U));
    const run = runRelease(world, { id: 1002 });
    assert.equal(run.failed, false, `${form}\n${run.log}`);
    assert.deepEqual(pinFilesChanged(changesOf(world, promotions(world, 'v0.1.2').pulls[0])), Object.values(PINS).map((file) => ['M', file]), form);
  }
});

/**
 * A world whose release `v0.1.2` tags a commit after `C`. The config at `C` is `pinned`, where given
 * and absent where null, the tagged commit's names the topic rule `tagged-{number}`, and `main`'s is
 * `live`. The config pin names `C`, or the commit `named` gives, and both workflow pins are behind.
 */
function pinnedConfigWorld({ pinned, live = withTopic('live-{number}'), change = () => {}, named = 'C' }) {
  const world = standardWorld();
  if (pinned === null) rmSync(join(world.source, 'rigger.config.mjs'));
  commit(world, 'C', pinned === null ? {} : { 'rigger.config.mjs': pinned });
  change(world);
  const manifest = `${JSON.stringify({ name: 'widgets', version: '0.1.2' }, null, 2)}\n`;
  commit(world, 'U', { 'package.json': manifest, 'rigger.config.mjs': withTopic('tagged-{number}') });
  gitIn(world.source, 'tag', 'v0.1.2', world.commits.U);
  commit(world, 'L', { 'rigger.config.mjs': live, ...(named === null ? {} : { [PIN]: configPin(world.commits[named]) }) });
  publishMain(world);
  addRelease(world, { id: 1002, tag: 'v0.1.2' });
  return world;
}

/** The branches of the pull requests the forge holds, found by nothing the topic rule names. */
const pullBranches = (world) => forgeState(world).pulls.map((pull) => pull.head.ref);

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the promotion\'s branch follows the topic rule of the config in force at the main the run fetched: main\'s where it holds no config pin, and the pinned commit\'s where it holds one', () => {
  const unpinned = pinnedConfigWorld({ pinned: withTopic('pinned-{number}'), named: null });
  const live = runRelease(unpinned, { id: 1002 });
  assert.deepEqual(pullBranches(unpinned), [`live-${cardsFor(unpinned, 'v0.1.2')[0]?.number}`], live.log);
  // Main's own config is one the workflow refuses, so a run that read it beside the pinned one would fail.
  const pinned = pinnedConfigWorld({ pinned: withTopic('pinned-{number}'), live: 'export default {};\n' });
  const behind = runRelease(pinned, { id: 1002 });
  assert.deepEqual(pullBranches(pinned), [`pinned-${cardsFor(pinned, 'v0.1.2')[0]?.number}`], behind.log);
  // A config pin that is not behind still names the config in force.
  const ahead = pinnedConfigWorld({ pinned: withTopic('pinned-{number}') });
  commit(ahead, 'D', { 'rigger.config.mjs': withTopic('ahead-{number}') });
  commit(ahead, 'E', { 'rigger.config.mjs': withTopic('live-{number}'), [PIN]: configPin(ahead.commits.D) });
  publishMain(ahead);
  const after = runRelease(ahead, { id: 1002 });
  assert.deepEqual(pullBranches(ahead), [`ahead-${cardsFor(ahead, 'v0.1.2')[0]?.number}`], after.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a config pin naming a commit whose rigger.config.mjs is absent, a link or outside the workflow\'s grammar, the run fails naming that file and that commit, and opens nothing', () => {
  const relink = (world) => {
    writeFileSync(join(world.source, 'linked.config.mjs'), withTopic('pinned-{number}'));
    rmSync(join(world.source, 'rigger.config.mjs'));
    symlinkSync('linked.config.mjs', join(world.source, 'rigger.config.mjs'));
    commit(world, 'C', {});
    rmSync(join(world.source, 'rigger.config.mjs'));
  };
  for (const [form, options] of [
    ['absent', { pinned: null }],
    ['a link to a config', { pinned: withTopic('pinned-{number}'), change: relink }],
    ['no data literal', { pinned: `const spare = 1;\n${withTopic('pinned-{number}')}` }],
    ['no topic rule', { pinned: 'export default {};\n' }],
    ['a rule that names no branch', { pinned: withTopic('pinned {number}') }],
  ]) {
    const world = pinnedConfigWorld(options);
    const run = runRelease(world, { id: 1002 });
    assert.equal(run.failed, true, `${form}\n${run.log}`);
    const error = failedOutput(run).split('\n').find((line) => line.startsWith('::error::')) ?? '';
    assert.ok(error.includes('rigger.config.mjs') && error.includes(world.commits.C), `${form}\n${run.log}`);
    assertNothingOpened(world, `${form}\n${run.log}`);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('for every combination of the gate, check and config pins behind, not behind or, for the config pin, absent, the run opens one promotion moving exactly the pins behind, or none where none is', () => {
  const [gate, check] = [PINS.RIGGER_COMMIT, PINS.SELF_HOSTING_COMMIT];
  const rows = [
    ['behind', 'behind', 'behind', [gate, check, PIN]],
    ['behind', 'behind', 'not behind', [gate, check]],
    ['behind', 'behind', 'absent', [gate, check]],
    ['behind', 'not behind', 'behind', [gate, PIN]],
    ['behind', 'not behind', 'not behind', [gate]],
    ['behind', 'not behind', 'absent', [gate]],
    ['not behind', 'behind', 'behind', [check, PIN]],
    ['not behind', 'behind', 'not behind', [check]],
    ['not behind', 'behind', 'absent', [check]],
    ['not behind', 'not behind', 'behind', [PIN]],
    ['not behind', 'not behind', 'not behind', []],
    ['not behind', 'not behind', 'absent', []],
  ];
  const named = { behind: 'P', 'not behind': 'T' };
  for (const [gateState, checkState, configState, moved] of rows) {
    const row = `gate ${gateState}, check ${checkState}, config ${configState}`;
    const world = standardWorld({ pins: { RIGGER_COMMIT: named[gateState], SELF_HOSTING_COMMIT: named[checkState] } });
    if (configState !== 'absent') pinConfig(world, configPin(world.commits[named[configState]]));
    const run = runRelease(world);
    assert.equal(run.failed, false, `${row}\n${run.log}`);
    if (moved.length === 0) {
      assertNothingOpened(world, `${row}\n${run.log}`);
      continue;
    }
    assertOnePromotion(world, 'v0.1.1', `${row}\n${run.log}`);
    const changes = changesOf(world, promotions(world).pulls[0]);
    assert.deepEqual(pinFilesChanged(changes), moved.map((file) => ['M', file]), row);
    const { P, T } = world.commits;
    for (const file of moved) assert.equal(changes.fileAt(changes.head, file), changes.fileAt(changes.base, file).replace(P, T), `${row}: ${file}`);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the config pin moved, the promotion\'s journal entry records its old value and its new one', () => {
  // Each pin at a commit of its own, so a value recorded for another pin is seen.
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'T' } });
  pinConfig(world, configPin(world.commits.O));
  const run = runRelease(world);
  const [pull] = promotions(world).pulls;
  assert.ok(pull, run.log);
  const changes = changesOf(world, pull);
  assert.equal(changes.journal.length, 1, run.log);
  // `labelledValues` reads a workflow pin's values, so the config pin is read in the gate pin's name,
  // with the gate pin's own lines left out.
  const entry = changes.fileAt(changes.head, changes.journal[0][1]).split('\n').filter((line) => !line.includes(PINS.RIGGER_COMMIT)).join('\n');
  const { old, new: moved } = labelledValues(entry.replaceAll(PIN, PINS.RIGGER_COMMIT), 'RIGGER_COMMIT');
  assert.deepEqual([...new Set(old)], [world.commits.O], entry);
  assert.deepEqual([...new Set(moved)], [world.commits.T], entry);
});

// What opens nothing.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and no pin behind, the run opens nothing and its log names that no pin is behind', () => {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'T', SELF_HOSTING_COMMIT: 'A' } });
  const run = runRelease(world);
  checkObservations((observe) => {
    checkRestrictions(observe, world, run);
    observe('success', () => assert.equal(run.failed, false));
    observe('nothing opened', () => assertNothingOpened(world));
    observe('no pin diagnostic', () => assert.match(run.log, /\bno pin\b[^\n]*\bbehind\b/i));
  });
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
  checkObservations((observe) => {
    checkRestrictions(observe, world, run);
    observe('success', () => assert.equal(run.failed, false));
    observe('nothing opened', () => assertNothingOpened(world));
    observe('tag and version diagnostic', () => assert.match(run.log, /^(?=.*\bv0\.1\.2\b)(?=.*(?:^|[^v.\d])0\.1\.1\b).*$/m));
  });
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
  checkObservations((observe) => {
    checkRestrictions(observe, world, run);
    observe('success', () => assert.equal(run.failed, false));
    observe('nothing opened', () => assertNothingOpened(world));
  });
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
  const first = runRelease(world);
  const [pull] = forgeState(world).pulls;
  changeForge(world, (state) => { state.pulls[0].state = 'closed'; });
  const before = forgeState(world);
  const run = runRelease(world);
  checkObservations((observe) => {
    checkRestrictions(observe, world, first, run);
    observe('success', () => assert.equal(run.failed, false));
    observe('unchanged issues and pulls', () => assert.deepEqual([forgeState(world).issues, forgeState(world).pulls], [before.issues, before.pulls]));
    observe('closed pull diagnostic', () => assert.match(run.log, new RegExp(`#${pull.number}\\b`)));
  });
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
  checkObservations((observe) => {
    for (const leftover of ['push', 'pull']) {
      const world = standardWorld();
      if (leftover === 'push') refusePushes(world);
      else changeForge(world, (state) => { state.refuse.pull = 422; });
      const first = runRelease(world);
      const check = (label, assertion) => observe(`${leftover}: ${label}`, assertion);
      check('first failure', () => assert.equal(first.failed, true));
      check('one card', () => assert.equal(promotions(world).open.length, 1));
      check('branch state', () => assert.equal(branchExists(world, topicBranch(promotions(world).open[0].number)), leftover === 'pull'));
      if (leftover === 'push') {
        // The retry creates the pull and changes the forge. Observe the refusal first.
        checkRestrictions(check, world, first);
        check('push diagnostic', () => assert.match(failedOutput(first), /\bpush/i));
        check('branch diagnostic', () => assert.ok(failedOutput(first).includes(topicBranch(1))));
        check('no pulls', () => assert.deepEqual(forgeState(world).pulls, []));
        refusePushes(world, false);
      } else changeForge(world, (state) => { delete state.refuse.pull; });
      const run = runRelease(world);
      if (leftover === 'pull') checkRestrictions(check, world, first, run);
      check('retry success', () => assert.equal(run.failed, false));
      check('one promotion', () => assertOnePromotion(world, 'v0.1.1', run.log));
    }
  });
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
  checkObservations((observe) => {
    const unseeded = standardWorld();
    changeForge(unseeded, (state) => { state.refuse.cards = 403; });
    checkRestrictions((label, check) => observe(`cards 403: ${label}`, check), unseeded, runRelease(unseeded));

    for (const [route, named] of [['cards', /\bcards?\b/i], ['pulls', /\bpull requests?\b/i]]) {
      const world = standardWorld();
      changeForge(world, (state) => {
        state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.1', body: FIXED, state: 'open', labels: [{ name: 'type:promotion' }] });
        state.next = 10;
        state.refuse[route] = 502;
      });
      const run = runRelease(world);
      observe(`${route} 502 failure`, () => assert.equal(run.failed, true));
      observe(`${route} 502 diagnostic`, () => assert.match(failedOutput(run), named));
      observe(`${route} 502 issue count`, () => assert.equal(forgeState(world).issues.length, 1));
      observe(`${route} 502 no pulls`, () => assert.deepEqual(forgeState(world).pulls, []));
    }
  });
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
  checkObservations((observe) => {
    for (const route of ['installation', 'mint']) {
      const world = standardWorld();
      changeForge(world, (state) => { state.refuse[route] = 403; });
      const run = runRelease(world);
      const check = (label, assertion) => observe(`${route}: ${label}`, assertion);
      if (route === 'mint') checkRestrictions(check, world, run);
      check('failure', () => assert.equal(run.failed, true));
      check('mint diagnostic', () => assert.match(failedOutput(run), /\bmint/i));
      check('nothing opened', () => assertNothingOpened(world, run.log));
    }
  });
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses opening the promotion card, the run fails and its log names that write', () => {
  const world = standardWorld();
  changeForge(world, (state) => { state.refuse.card = 403; });
  const run = runRelease(world);
  checkObservations((observe) => {
    checkRestrictions(observe, world, run);
    observe('failure', () => assert.equal(run.failed, true));
    observe('card diagnostic', () => assert.match(failedOutput(run), /\bcard\b/i));
    observe('nothing opened', () => assertNothingOpened(world));
  });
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

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a merge to main moves the config pin between two of the release job\'s steps, the promotion is based on the main the run fetched and moves only the pins behind there', () => {
  const steps = releaseJob(releaseWorkflow()).steps.length;
  // The config pin behind at the main fetched, and then not; and the other way round.
  for (const [fetched, landed, moved] of [['P', 'A', [PINS.RIGGER_COMMIT, PIN]], ['A', 'P', [PINS.RIGGER_COMMIT]]]) {
    for (let landing = 1; landing < steps; landing += 1) {
      const world = standardWorld({ pins: { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'T' } });
      pinConfig(world, configPin(world.commits[fetched]));
      const main = world.commits.CP;
      const run = startRun(world);
      for (let done = 0; done < landing; done += 1) run.step();
      pinConfig(world, configPin(world.commits[landed]));
      run.finish();
      const row = `${fetched} then ${landed}, landing after ${landing} steps\n${run.log}`;
      const { pulls } = promotions(world);
      assert.equal(pulls.length, 1, row);
      const changes = changesOf(world, pulls[0]);
      assert.equal(changes.base, main, row);
      assert.deepEqual(pinFilesChanged(changes), moved.map((file) => ['M', file]), row);
      assert.equal(changes.fileAt(changes.head, PIN), configPin(world.commits[moved.includes(PIN) ? 'T' : fetched]), row);
    }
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
