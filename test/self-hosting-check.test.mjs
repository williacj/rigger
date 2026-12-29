// ABOUTME: Tests this repository's self-hosting check against the fake forge: the lists it reads
// from the default branch's `AGENTS.md`, the paths a diff touches, and the head SHA, reasons and
// exit status it prints for each pull request; and the gate script's exports it is built from.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import rigger from '../rigger.config.mjs';
import { card, defaultConfig, map } from '../scripts/gate-check.mjs';
import { GATE_CONTEXT, gateAnswer } from '../src/workflow/gate.mjs';
import { acceptanceDigest, composeMarker } from '../src/workflow/marker.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { answerFakeGh, forgeAt, installFakeGh, seedRepository, seedRepositoryAt } from './fake-gh.mjs';
import { boundaryReport, sourceTree } from './layer-boundaries.mjs';
import { CONTEXT, checkPull, listsOf, touchedIn } from '../.github/scripts/self-hosting-check.mjs';
import { gitIn, repositoryIn } from './git-repository.mjs';
import { fixture } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GATE_CHECK = join(ROOT, 'scripts', 'gate-check.mjs');
const SCRIPT_PATH = '.github/scripts/self-hosting-check.mjs';
const SCRIPT = join(ROOT, SCRIPT_PATH);

/** A "What binds" table of three rows, one of them generated, as `AGENTS.md` lays its table out. */
const WHAT_BINDS = [
  '## What binds',
  '',
  'The documents, in the order they read.',
  '',
  '| Document | Authority | Cite as |',
  '|---|---|---|',
  '| `README.md` | The CLI contract — the verb list is the spec | verb |',
  '| `docs/derived/test-matrix.md` | Which tests prove which requirement. Generated; never hand-edited | `R-GROUP-#` |',
  '| `AGENTS.md` | Rules for every session in this repository | section |',
  '',
].join('\n');

test('the gate script exports defaultConfig, card and map, each a function', () => {
  for (const [name, exported] of Object.entries({ defaultConfig, card, map })) assert.equal(typeof exported, 'function', name);
});

test('importing the gate script runs none of its modes: the import writes nothing to standard output or standard error, and leaves process.exitCode unset', () => {
  // The probe reports the exit code the import left on a descriptor of its own, then exits 0.
  const probe = `await import(${JSON.stringify(pathToFileURL(GATE_CHECK).href)});\nconst { writeSync } = await import('node:fs');\nwriteSync(3, JSON.stringify({ code: process.exitCode ?? null }));\nprocess.exitCode = 0;\n`;
  const ran = spawnSync(process.execPath, ['--input-type=module', '-e', probe], {
    encoding: 'utf8',
    env: { ...process.env, GITHUB_REPOSITORY: 'williacj/rigger' },
    stdio: ['ignore', 'pipe', 'pipe', 'pipe'],
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(ran.stdout, '');
  assert.equal(ran.stderr, '');
  assert.deepEqual(JSON.parse(ran.output[3]), { code: null });
});

test('the boundary rules parse the self-hosting script under the rules they hold the gate script to: a forge write side imported into it fails, naming the script', () => {
  const tree = sourceTree();
  assert.ok(tree.has(SCRIPT_PATH), [...tree.keys()].filter((path) => !path.startsWith('src/')).join(', ') || 'nothing outside src/');
  assert.deepEqual(boundaryReport(tree).violations.map((violation) => violation.message), []);
  const sides = [
    ["import { repositoryWriteSide } from '../../src/substrate/forge/repository-write.mjs';", 'rule 5'],
    ["import { itemWriteRunner } from '../../src/substrate/forge/runners.mjs';", 'rule 5'],
    ["import { schemaWriteRunner } from '../../src/substrate/forge/runners.mjs';", 'rule 6'],
    ["import { spawn } from 'node:child_process';", 'rule 7'],
  ];
  for (const [line, rule] of sides) {
    const mutated = sourceTree();
    mutated.set(SCRIPT_PATH, `${mutated.get(SCRIPT_PATH)}\n${line}\n`);
    const found = boundaryReport(mutated).violations.map((violation) => violation.message);
    assert.ok(found.some((message) => message.startsWith(`${SCRIPT_PATH} `) && message.includes(`breaks ${rule}:`)), `${line}\n${found.join('\n') || '(nothing)'}`);
  }
});

/** A grouped fixture using the bullet paths and prose of b94e3f72's Self-hosting section. */
const SELF_HOSTING_AT_B94E3F72 = `## Self-hosting

Rigger builds Rigger, so two rules have teeth here. **Never run Rigger from this checkout**
(\`R-SAFE-5\`). The engine runs from a tarball installed outside the source tree, because an
agent it dispatches can delete the runtime it is running under. \`npm link\` does not satisfy
this, and the worktree root belongs outside both the checkout and the package. **The engine
never dispatches a card that changes a path listed below.** Such a card merges only with a sound
owner marker at its head, which the "self-hosting" check enforces. Once "rigger/gate" and
"self-hosting" are green, the engine's lane may merge it (\`D25\` rules 5 and 7). The paths:

### Paths that merge on their judges alone

- Reviewed source: \`package.json\`.

### Paths needing the owner's marker

- The live gate: \`.githooks/\`; \`templates/githooks/\`; \`.github/workflows/rigger-gate.yml\` and
  \`templates/github/workflows/rigger-gate.yml\`; \`.github/workflows/self-hosting.yml\` and
  \`.github/scripts/self-hosting-check.mjs\`; \`.github/workflows/ci.yml\`.
- The live config: \`rigger.config.mjs\`.
- The live Codex configuration: \`.codex/config.toml\`, and the directory \`templates/codex/\` with it.
- The CLI entry point: \`src/cli/rigger.mjs\`, which the package manifest declares as its bin.

The gate's code is owner-judged too, because moving the pin makes it the live gate (\`D25\` rule 6):
\`src/workflow/gate.mjs\`, \`src/workflow/marker.mjs\`, \`scripts/gate-check.mjs\`, and
\`src/substrate/forge/read.mjs\`, through which the gate script reads every fact it rules on. None
of it is live until the pin moves.

`;

// Choosing the first subsection instead of its name reads the judges-alone path in this fixture.
test('the check reads the named marker group after a judges-alone group, including continued bullets and excluding prose', () => {
  const markdown = `# AGENTS.md\n\n${WHAT_BINDS}\n${SELF_HOSTING_AT_B94E3F72}`;
  const { paths } = listsOf(markdown);
  assert.deepEqual(paths, [
    '.githooks/', 'templates/githooks/', '.github/workflows/rigger-gate.yml', 'templates/github/workflows/rigger-gate.yml',
    '.github/workflows/self-hosting.yml', '.github/scripts/self-hosting-check.mjs', '.github/workflows/ci.yml',
    'rigger.config.mjs', '.codex/config.toml', 'templates/codex/', 'src/cli/rigger.mjs',
  ]);
  const missing = markdown.replace("### Paths needing the owner's marker", '### Another group');
  assert.match(listsOf(missing).problem, /no "Paths needing the owner's marker" heading/);
  const empty = `${WHAT_BINDS}\n## Self-hosting\n### Paths needing the owner's marker\nA prose path: \`hook/\`.\n### Paths that merge on their judges alone\n- \`package.json\`\n`;
  assert.match(listsOf(empty).problem, /"Paths needing the owner's marker" section holds no bullet naming a path/);
});

test('run on this repository\'s AGENTS.md at the head, the marker group holds exactly the workflow paths and the config pin', () => {
  const { paths, problem } = listsOf(readFileSync(join(ROOT, 'AGENTS.md'), 'utf8'));
  assert.equal(problem, undefined);
  assert.deepEqual(paths, ['.github/workflows/', '.github/workflows/self-hosting.yml', 'rigger.pin.json']);
});

test('run on this repository\'s AGENTS.md at the head, the check reads ARCHITECTURE.md and AGENTS.md as authored, and not docs/derived/test-matrix.md', () => {
  const { documents, problem } = listsOf(readFileSync(join(ROOT, 'AGENTS.md'), 'utf8'));
  assert.equal(problem, undefined);
  for (const document of ['ARCHITECTURE.md', 'AGENTS.md']) assert.ok(documents.includes(document), documents.join(', '));
  assert.ok(!documents.includes('docs/derived/test-matrix.md'), documents.join(', '));
});

test('the check reads as authored the backticked span of the Document cell of each What binds row whose Authority cell does not hold the word Generated', () => {
  const { documents } = listsOf(`${WHAT_BINDS}\n${SELF_HOSTING_AT_B94E3F72}`);
  assert.deepEqual(documents, ['README.md', 'AGENTS.md']);
});

/** A grouped fixture using the bullet paths and prose of 66e5b7c9's Self-hosting section. */
const SELF_HOSTING_AT_66E5B7C9 = `## Self-hosting

Rigger builds Rigger, so two rules have teeth here. **Never run Rigger from this checkout**
(\`R-SAFE-5\`). The engine runs from a tarball installed outside the source tree, because an
agent it dispatches can delete the runtime it is running under. \`npm link\` does not satisfy
this, and the worktree root belongs outside both the checkout and the package. **The engine
never dispatches a card that changes a path listed below** (\`D25\` rule 5); "Review and merge"
says how one merges. The paths:

### Paths needing the owner's marker

- The live gate: \`.github/workflows/rigger-gate.yml\` and
  \`templates/github/workflows/rigger-gate.yml\`; \`.github/workflows/self-hosting.yml\` and
  \`.github/scripts/self-hosting-check.mjs\`; \`.github/workflows/ci.yml\`.
- The git hooks: \`.githooks/\`, and \`templates/githooks/\` with it, and what decides what they run:
  \`test/suite.sh\` and \`package.json\`, with any file the suite loads to place a test in a tier
  (\`test/suite-guard.cjs\` and \`test/suite-path.cjs\`), and the check that refuses growth in the two transitional lists: \`.github/scripts/check-test-list-growth.mjs\`.
- The live config: \`rigger.config.mjs\`.
- The live Codex configuration: \`.codex/config.toml\`, and the directory \`templates/codex/\` with it.
- The CLI entry point: \`src/cli/rigger.mjs\`, which the package manifest declares as its bin.
- The gate's code: \`src/workflow/gate.mjs\`, \`src/workflow/marker.mjs\`, \`scripts/gate-check.mjs\`,
  and \`src/substrate/forge/read.mjs\`, through which the gate script reads every fact it rules on.
- The coordinator's tooling, which launches its Codex makers and judges: \`tools/coordinator/\`.

The gate's code is listed because it runs live (\`D25\` rule 6; \`ARCHITECTURE.md\`, "The gate").

### Paths that merge on their judges alone

- Reviewed source: \`package.json\`.

`;

test('a diff touching src/substrate/forge/runners.mjs touches no marker path at the head or in the grouped section at 66e5b7c9', () => {
  const diff = diffOf({ 'src/substrate/forge/runners.mjs': 'one\n' }, (root) => put(root, 'src/substrate/forge/runners.mjs', 'two\n'));
  const head = listsOf(readFileSync(join(ROOT, 'AGENTS.md'), 'utf8'));
  assert.equal(head.problem, undefined);
  assert.deepEqual(touchedIn(diff, head.paths), { touched: [] });
  const base = listsOf(`# AGENTS.md\n\n${WHAT_BINDS}\n${SELF_HOSTING_AT_66E5B7C9}`);
  assert.equal(base.problem, undefined);
  assert.deepEqual(touchedIn(diff, base.paths), { touched: [] });
});

test('the check refuses unreadable sections, an empty marker group and malformed What binds tables, naming why', () => {
  const hosting = "## Self-hosting\n\n### Paths needing the owner's marker\n\n- The live gate: `.githooks/`.\n";
  const cases = [
    [WHAT_BINDS, /no "Self-hosting" section/],
    [`${WHAT_BINDS}\n## Self-hosting\n\n### Paths needing the owner's marker\n\nThe paths are \`.githooks/\`, in prose.\n`, /"Paths needing the owner's marker" section holds no bullet naming a path/],
    [`${WHAT_BINDS}\n## Self-hosting\n### Paths needing the owner's marker\n- Decision: \`D35\`.\n`, /"Paths needing the owner's marker" section holds no bullet naming a path/],
    [`${WHAT_BINDS}\n## Self-hosting\n### Paths needing the owner's marker\n- Status: \`self-hosting\`.\n`, /"Paths needing the owner's marker" section holds no bullet naming a path/],
    [hosting, /no "What binds" section/],
    [`## What binds\n\nNo table.\n\n${hosting}`, /"What binds" section holds no table with a Document and an Authority column/],
    [`## What binds\n\n| Document | Authority |\n|---|---|\n\n${hosting}`, /"What binds" table holds no row/],
    [`## What binds\n\n| Document | Authority |\n|---|---|\n| README.md | The CLI contract |\n\n${hosting}`, /"What binds" row 1's Document cell backticks no one path/],
  ];
  for (const [markdown, pattern] of cases) {
    const { problem } = listsOf(markdown);
    assert.match(problem ?? '(no problem)', pattern, markdown);
  }
});

/** The listed entries the dimension tests rule against: a directory and a file. */
const LISTED = ['.githooks/', 'rigger.config.mjs'];

/**
 * The diff git prints between a commit of `before`, each path and its text, and the commit `change`
 * then makes in that repository, with git's own quoting of paths and its rename detection on, as
 * the forge serves a pull request's diff.
 */
function diffOf(before, change) {
  const root = repositoryIn('rigger-self-hosting-diff-', { README: 'base\n', ...before });
  change(root);
  gitIn(root, 'add', '-A');
  gitIn(root, 'commit', '-qm', 'change');
  return gitIn(root, '-c', 'core.quotePath=true', 'diff', '--no-color', '--no-ext-diff', '-M', 'HEAD~1', 'HEAD');
}

/** Writes `text` at `path` under `root`, making its directories. */
function put(root, path, text = 'hook\n') {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

/** The listed entries a diff touches, asserting the check read it. */
function touchedBy(diff) {
  const { touched, problem } = touchedIn(diff, LISTED);
  assert.equal(problem, undefined, diff);
  return touched;
}

test('a diff adding, modifying or deleting a listed path touches it', () => {
  assert.deepEqual(touchedBy(diffOf({}, (root) => put(root, '.githooks/pre-commit'))), ['.githooks/']);
  assert.deepEqual(touchedBy(diffOf({ 'rigger.config.mjs': 'one\n' }, (root) => put(root, 'rigger.config.mjs', 'two\n'))), ['rigger.config.mjs']);
  assert.deepEqual(touchedBy(diffOf({ '.githooks/pre-push': 'hook\n' }, (root) => rmSync(join(root, '.githooks/pre-push')))), ['.githooks/']);
  assert.deepEqual(touchedBy(diffOf({ 'docs/x.md': 'one\n' }, (root) => put(root, 'docs/x.md', 'two\n'))), []);
});

test('a diff renaming a file from a listed path, or to one, touches it: both paths are compared', () => {
  const from = diffOf({ '.githooks/pre-commit': 'a hook that is long enough to be found renamed\n' }, (root) => {
    put(root, 'hooks/pre-commit', 'a hook that is long enough to be found renamed\n');
    rmSync(join(root, '.githooks/pre-commit'));
  });
  assert.match(from, /^rename from \.githooks\/pre-commit$/m);
  assert.deepEqual(touchedBy(from), ['.githooks/']);
  const to = diffOf({ 'config/rigger.config.mjs': 'a config that is long enough to be found renamed\n' }, (root) => {
    put(root, 'rigger.config.mjs', 'a config that is long enough to be found renamed\n');
    rmSync(join(root, 'config/rigger.config.mjs'));
  });
  assert.match(to, /^rename to rigger\.config\.mjs$/m);
  assert.deepEqual(touchedBy(to), ['rigger.config.mjs']);
});

test('a diff changing only a listed file\'s mode touches it', () => {
  const diff = diffOf({ '.githooks/pre-commit': 'hook\n' }, (root) => chmodSync(join(root, '.githooks/pre-commit'), 0o755));
  assert.match(diff, /^new mode 100755$/m);
  assert.doesNotMatch(diff, /^@@/m);
  assert.deepEqual(touchedBy(diff), ['.githooks/']);
});

test('a path differing from a listed one only in letter case touches it (D13)', () => {
  assert.deepEqual(touchedBy(diffOf({}, (root) => put(root, '.GitHooks/pre-commit'))), ['.githooks/']);
  assert.deepEqual(touchedBy(diffOf({}, (root) => put(root, 'Rigger.Config.MJS'))), ['rigger.config.mjs']);
});

test('a file whose name starts with a listed file\'s or directory\'s name, and is neither, does not touch it', () => {
  assert.deepEqual(touchedBy(diffOf({}, (root) => {
    put(root, 'rigger.config.mjs.bak');
    put(root, '.githooks-old/pre-commit');
    put(root, '.githooksx');
  })), []);
});

test('a file two levels under a listed directory touches it', () => {
  assert.deepEqual(touchedBy(diffOf({}, (root) => put(root, '.githooks/one/two/hook'))), ['.githooks/']);
});

test('a path the diff C-quotes under a listed directory, for a non-ASCII character, a quote or a backslash, touches it once unquoted', () => {
  for (const name of ['.githooks/é', '.githooks/a"b', '.githooks/a\\b']) {
    const diff = diffOf({}, (root) => put(root, name));
    assert.match(diff, /^diff --git "a\/\.githooks\//m, diff);
    assert.deepEqual(touchedBy(diff), ['.githooks/'], name);
  }
});

test('a path holding a space under a listed directory, which the diff leaves unquoted, touches it', () => {
  assert.deepEqual(touchedBy(diffOf({}, (root) => put(root, '.githooks/with space'))), ['.githooks/']);
  const renamed = diffOf({ 'a b/c d': 'a file that is long enough to be found renamed\n' }, (root) => {
    put(root, '.githooks/c d', 'a file that is long enough to be found renamed\n');
    rmSync(join(root, 'a b'), { recursive: true });
  });
  assert.deepEqual(touchedBy(renamed), ['.githooks/']);
});

test('an entry at a listed directory\'s own path without the slash, a file or a symbolic link named .githooks, touches it', () => {
  assert.deepEqual(touchedBy(diffOf({}, (root) => put(root, '.githooks', 'not a directory\n'))), ['.githooks/']);
  assert.deepEqual(touchedBy(diffOf({}, (root) => symlinkSync('elsewhere', join(root, '.githooks')))), ['.githooks/']);
});

test('a binary file under a listed directory touches it', () => {
  const diff = diffOf({}, (root) => put(root, '.githooks/blob.bin', Buffer.from([0, 1, 2, 0, 255])));
  assert.match(diff, /^Binary files \/dev\/null and b\/\.githooks\/blob\.bin differ$/m);
  assert.deepEqual(touchedBy(diff), ['.githooks/']);
});

test('a diff holding text but no file header the check can read is refused, naming why, rather than read as touching nothing', () => {
  assert.match(touchedIn('some text\n', LISTED).problem, /the diff holds no file header/);
  assert.match(touchedIn('diff --git one two\n', LISTED).problem, /the diff's header "diff --git one two" names no a\/ and b\/ path/);
  assert.deepEqual(touchedIn('', LISTED), { touched: [] });
});

const REPO = 'williacj/rigger';
const ITEM = 'The verb prints its help.';
const BODY = `Why.\n\n## Acceptance\n\n- ${ITEM}\n`;
const CARD = 7;
const PULL = 12;
const BRANCH = `rigger-${CARD}`;
const HEAD = 'c'.repeat(40);

/** The fixture's marker group lists two paths and extras; its other group lists an unprotected path. */
const agentsListing = (...extra) => `# AGENTS.md\n\n${WHAT_BINDS}\n## Self-hosting\n\n### Paths needing the owner's marker\n\n- The live gate: \`.githooks/\`.\n- The live config: \`rigger.config.mjs\`.\n${extra.map((path) => `- Another: \`${path}\`.\n`).join('')}\n### Paths that merge on their judges alone\n\n- Other: \`docs/notes.md\`.\n\n## Version control\n\nBranch for every piece of work.\n`;

/** A config as the module text a repository holds. */
const moduleOf = (config) => `export default ${JSON.stringify(config, null, 2)};\n`;

/** What the default branch holds unless a test says otherwise: this repository's config, and an `AGENTS.md` listing two paths. */
const MAIN = { 'rigger.config.mjs': moduleOf(rigger), 'AGENTS.md': agentsListing() };

/** A diff that changes one file at `path`, as the forge serves it. */
const changing = (path) => `diff --git a/${path} b/${path}\nindex 3b18e51..8c7e5a6 100644\n--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-one\n+two\n`;

/**
 * A fake forge for `REPO`, its repository at a local git repository whose `main` holds the files
 * `main` gives, and whose other branches each add the files `branches` gives them; seeded with the
 * card's issue, its board item and `pullRequests`, as `createFakeRepository` takes them.
 */
function forgeSeed({ main = MAIN, branches = {}, issues = [{ number: CARD, title: 'Card seven', body: BODY, labels: ['type:change'] }], pullRequests = [], permissions, permissionFailures } = {}) {
  const origin = repositoryIn('rigger-self-hosting-origin-', main);
  gitIn(origin, 'branch', '-M', 'main');
  for (const [name, files] of Object.entries(branches)) {
    gitIn(origin, 'switch', '--quiet', '-c', name);
    for (const [path, text] of Object.entries(files)) put(origin, path, text);
    gitIn(origin, 'add', '-A');
    gitIn(origin, 'commit', '-qm', name);
    gitIn(origin, 'switch', '--quiet', 'main');
  }
  const items = issues.map(({ number, title, body, labels }) => ({ type: 'issue', repository: REPO, number, title, body, labels, column: 'Review' }));
  return {
    board: { repo: REPO, project: 6, board: { columns: ['Review'], items }, origin },
    seed: { repo: REPO, issues, pullRequests, permissions, permissionFailures },
  };
}

function forge(input) {
  const { board, seed } = forgeSeed(input);
  const fake = installFakeGh(temporaryDirectory('rigger-self-hosting-gh-'), board);
  seedRepository(fake, seed);
  return { fake, origin: board.origin, path: dirname(fake.gh) };
}

/** Run the decision with the CLI's read adapter and capture its output for this invocation alone. */
async function decided(input) {
  const { board, seed } = forgeSeed(input);
  const fake = forgeAt(temporaryDirectory('rigger-self-hosting-gh-'), board);
  seedRepositoryAt(fake.statePath, seed);
  const send = async (command, args, { side }) => {
    assert.equal(command, 'gh');
    assert.equal(side, 'read');
    return { ...await answerFakeGh(fake.statePath, args), timedOut: false };
  };
  const reads = repositoryReads({ repo: REPO, project: 'none' }, { send });
  let stdout = '';
  let stderr = '';
  const status = await checkPull({
    env: { GITHUB_REPOSITORY: REPO }, reads, number: PULL,
    out(line) { stdout += line + '\n'; },
    log(line) { stderr += line + '\n'; },
  });
  return { status, stdout, stderr, lines: stdout.split('\n') };
}

/** An open pull request from the card's branch into `main`, at `HEAD`, changing `.githooks/pre-commit`. */
const pullFrom = (facts = {}) => ({ number: PULL, head: BRANCH, sha: HEAD, base: 'main', diff: changing('.githooks/pre-commit'), ...facts });

/** A writer's comment holding the owner's marker, sound unless `ruling` says otherwise, at `head` on `body`'s acceptance. */
function ownerMarker({ head = HEAD, body = BODY, author = 'williacj', card = CARD, pull = PULL, role = 'owner', ...ruling } = {}) {
  const block = composeMarker({ card, pull, head, digest: acceptanceDigest(body), role, verdict: 'sound', items: ['met'], coverage: 'covered', ...ruling }, `Ruled, by ${role}`);
  return { body: block, createdAt: '2026-10-13T10:00:00Z', author: { login: author } };
}

/** Runs the script on pull request `pull` against the fake forge first on PATH, and answers its exit status and what it printed. */
function checked(where, pull = PULL, env = {}) {
  const ran = spawnSync(process.execPath, [SCRIPT, String(pull)], {
    encoding: 'utf8',
    env: { ...process.env, PATH: [where.path, process.env.PATH].join(delimiter), GITHUB_REPOSITORY: REPO, ...env },
  });
  return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr, lines: ran.stdout.split('\n') };
}

/** The reasons a run printed, each a `refused:` line's text. */
const reasons = (ran) => ran.lines.filter((line) => line.startsWith('refused: ')).map((line) => line.slice('refused: '.length));

/** Asserts the run refused the pull request on `head`, with a first reason `pattern` matches. */
function assertRefused(ran, pattern, head = HEAD) {
  assert.equal(ran.status, 1, ran.stdout + ran.stderr);
  assert.ok(ran.lines.includes(`head: ${head}`), ran.stdout + ran.stderr);
  assert.match(reasons(ran)[0] ?? '(no reason)', pattern, ran.stdout);
}

/** Asserts the run on a pull request that is not covered printed no head, exited 2 and named `condition`. */
function assertNotCovered(ran, condition) {
  assert.equal(ran.status, 2, ran.stdout + ran.stderr);
  assert.ok(!ran.lines.some((line) => line.startsWith('head: ')), ran.stdout);
  assert.match(ran.stderr, condition);
}

/** Asserts the run passed the pull request on `head`. */
function assertPassed(ran, head = HEAD) {
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  assert.ok(ran.lines.includes(`head: ${head}`), ran.stdout + ran.stderr);
  assert.deepEqual(reasons(ran), []);
}

/**
 * Runs the check on a pull request whose diff is `diff`, its child given Node's mocked timers and
 * `Date` before the check loads L0, so every wait L0's real clock arms there is a mocked one. The
 * preload keeps a record of each timer-backed wait the child enters, by the API that armed it and
 * its delay, and whether it resolved before the child exited; it holds no value from the child's
 * environment. With `occupied`, the child's first two answers to a signal 0 sent to a process
 * group (`occupied` in `src/substrate/process.mjs`) are `EPERM`. This keeps occupancy true after
 * the direct child exits and during the census, before L0 sends the group's kill.
 * Answers the run, the path of the marker the preload writes, and the path of the record.
 */
function runWithMockedTimers(diff, { occupied = false } = {}) {
  const clock = temporaryDirectory('rigger-self-hosting-clock-');
  const preload = join(clock, 'clock.mjs');
  const marker = join(clock, 'clock.json');
  const trace = join(clock, 'waits.json');
  writeFileSync(preload, [
    '// ABOUTME: Gives the self-hosting check logical deadline timers, and records the waits it enters.',
    "import { mock } from 'node:test';",
    "import { syncBuiltinESMExports } from 'node:module';",
    "import timersPromises from 'node:timers/promises';",
    "import { writeFileSync } from 'node:fs';",
    `if (process.argv[1] === ${JSON.stringify(SCRIPT)}) {`,
    "  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });",
    `  writeFileSync(${JSON.stringify(marker)}, '{"timers":"mocked"}');`,
    '  const waits = [];',
    '  const entered = (api, delay) => { const wait = { api, delay, resolved: false }; waits.push(wait); return wait; };',
    "  for (const api of ['setTimeout', 'setInterval']) {",
    '    const armed = globalThis[api];',
    '    globalThis[api] = (callback, delay, ...rest) => {',
    '      const wait = entered(api, delay);',
    '      return armed(Object.assign((...given) => { wait.resolved = true; return callback(...given); }, callback), delay, ...rest);',
    '    };',
    '  }',
    '  const paused = timersPromises.setTimeout;',
    '  timersPromises.setTimeout = (delay, ...rest) => {',
    "    const wait = entered('pause', delay);",
    '    const pending = paused(delay, ...rest);',
    '    pending.then(() => { wait.resolved = true; }, () => {});',
    '    setImmediate(() => mock.timers.tick(delay));',
    '    return pending;',
    '  };',
    '  syncBuiltinESMExports();',
    ...(occupied ? [
      '  const sent = process.kill;',
      '  let answers = 0;',
      '  process.kill = (target, name) => {',
      "    if (name === 0 && target < 0 && answers < 2) { answers += 1; throw Object.assign(new Error('kill EPERM'), { code: 'EPERM' }); }",
      '    return sent.call(process, target, name);',
      '  };',
    ] : []),
    `  process.on('exit', () => writeFileSync(${JSON.stringify(trace)}, JSON.stringify(waits)));`,
    '}', '',
  ].join('\n'));
  const options = [process.env.NODE_OPTIONS, `--import=${pathToFileURL(preload).href}`].filter(Boolean).join(' ');
  return { ran: checked(forge({ pullRequests: [pullFrom({ diff })] }), PULL, { NODE_OPTIONS: options }), marker, trace };
}

/** The record's text: each wait the child entered, by API and delay, and whether it resolved before the child exited. */
const waitsRecord = (trace) => {
  const waits = JSON.parse(readFileSync(trace, 'utf8'));
  return `waits ${waits.length}: ${waits.map(({ api, delay, resolved }) => `${api}(${delay}) ${resolved ? 'resolved' : 'unresolved'}`).join(', ')}`;
};

test('the self-hosting check rules on rigger.config.mjs in a diff holding an ESC byte', (t) => {
  const diff = changing('rigger.config.mjs').replace('+two\n', '+\x1b[31mtwo\n');
  assert.ok(diff.includes('\x1b'), 'the served diff holds an ESC byte');
  const { ran, marker, trace } = runWithMockedTimers(diff);
  t.diagnostic(waitsRecord(trace));
  assert.deepEqual(JSON.parse(readFileSync(marker, 'utf8')), { timers: 'mocked' }, 'the child uses logical deadline timers');
  assert.ok(ran.lines.includes('touches: rigger.config.mjs'), ran.stdout + ran.stderr);
  t.diagnostic(ran.lines.find((line) => line.startsWith('touches:')));
  assertRefused(ran, /^owner: no marker$/);
});

test('the self-hosting check rules on rigger.config.mjs where group occupancy forces a mocked census pause before the group kill', (t) => {
  const { ran, marker, trace } = runWithMockedTimers(changing('rigger.config.mjs'), { occupied: true });
  t.diagnostic(waitsRecord(trace));
  assert.deepEqual(JSON.parse(readFileSync(marker, 'utf8')), { timers: 'mocked' }, 'the child uses logical deadline timers');
  assert.ok(waitsRecord(trace).includes('pause('), 'L0 paused in the child: ' + waitsRecord(trace));
  assert.ok(ran.lines.includes('touches: rigger.config.mjs'), ran.stdout + ran.stderr);
  assertRefused(ran, /^owner: no marker$/);
});

test('the check fails a pull request touching a listed path while it holds no owner marker, printing the head it read and naming the owner', () => {
  assertRefused(checked(forge({ pullRequests: [pullFrom()] })), /^owner: no marker$/);
});

test('the check passes a pull request touching neither a listed path nor an authored document, holding no marker at all', () => {
  assertPassed(checked(forge({ pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] })));
});

test('the check fails a pull request touching a listed path while its owner marker at the head is not in state m1: at an older head, at an older digest, needing revision, an item unmet, or edited', () => {
  const states = [
    [ownerMarker({ head: 'd'.repeat(40) }), /^owner: stale head: d{40}; current head: c{40}$/],
    [ownerMarker({ body: '## Acceptance\n\n- An older item.\n' }), /^owner: stale digest: /],
    [ownerMarker({ verdict: 'needs revision', toSound: 'add the test' }), /^owner: verdict needs revision$/],
    [ownerMarker({ items: ['unmet'] }), /^owner: item 1 unmet$/],
    [{ ...ownerMarker(), lastEditedAt: '2026-10-13T11:00:00Z' }, /^owner: marker edited$/],
  ];
  for (const [comment, pattern] of states) assertRefused(checked(forge({ pullRequests: [pullFrom({ comments: [comment] })] })), pattern);
});

test('the check passes a pull request touching a listed path once the owner\'s marker at its head is m1, as gateAnswer rules with the owner as the one judge', () => {
  const comments = [ownerMarker()];
  const ran = checked(forge({ pullRequests: [pullFrom({ comments })] }));
  assertPassed(ran);
  assert.ok(ran.lines.includes('touches: .githooks/'), ran.stdout);
  // The rule alone, handed the same round, admits it too.
  const read = [{ body: comments[0].body, createdAt: comments[0].createdAt, id: 'IC_1', author: 'williacj', permission: 'write', edited: false }];
  assert.deepEqual(gateAnswer({ comments: read, card: CARD, pull: PULL, head: HEAD, digest: acceptanceDigest(BODY), count: 1, judges: [{ role: 'owner' }], checks: {} }), { admit: true });
});

test('the check fails a pull request touching a listed path whose owner marker names a provider', () => {
  assertRefused(checked(forge({ pullRequests: [pullFrom({ comments: [ownerMarker({ provider: 'claude' })] })] })), /^owner: the owner's marker names a provider: claude$/);
});

test('the check fails a pull request touching an authored document in the What binds table while its owner marker is not m1, and passes it once it is (P15)', () => {
  assertRefused(checked(forge({ pullRequests: [pullFrom({ diff: changing('README.md') })] })), /^owner: no marker$/);
  assertPassed(checked(forge({ pullRequests: [pullFrom({ diff: changing('README.md'), comments: [ownerMarker()] })] })));
});

test('a pull request touching only a document whose What binds row is generated passes, holding no marker', () => {
  const ran = checked(forge({ pullRequests: [pullFrom({ diff: changing('docs/derived/test-matrix.md') })] }));
  assertPassed(ran);
  assert.ok(ran.lines.includes('touches: nothing listed'), ran.stdout);
});

test('a pull request touching no listed path and no authored document passes whatever kinds or labels its card carries: one two kinds select, and one no kind selects', () => {
  for (const labels of [['type:change', 'type:spec'], [], ['type:epic']]) {
    const where = forge({ issues: [{ number: CARD, title: 'Card seven', body: BODY, labels }], pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] });
    assertPassed(checked(where));
  }
  // Two kinds selecting the card refuse nothing either where the owner's marker is sound on a listed path.
  const listed = forge({ issues: [{ number: CARD, title: 'Card seven', body: BODY, labels: ['type:change', 'type:spec'] }], pullRequests: [pullFrom({ comments: [ownerMarker()] })] });
  assertPassed(checked(listed));
});

/**
 * A `gh` first on PATH that hands every request to the fake, except that one whose arguments hold
 * `failing` fails as gh does where the forge answers 502, and once one holding `after` is
 * answered, `then` runs, a shell line, in the git environment of no other repository.
 */
function wrapped(where, { failing, after, then } = {}) {
  const directory = temporaryDirectory('rigger-self-hosting-wrapped-gh-');
  const lines = ['unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY'];
  if (failing) lines.push(`case "$*" in *'${failing}'*) echo 'gh: Bad Gateway (HTTP 502)' >&2; exit 1 ;; esac`);
  lines.push(`'${where.fake.gh}' "$@"`, 'status=$?');
  if (after) lines.push(`case "$*" in *'${after}'*) ${then} ;; esac`);
  lines.push('exit $status');
  fixture(directory, 'gh', lines.join('\n'));
  return { ...where, path: [directory, where.path].join(delimiter) };
}

/** Whether any command the fake gh was sent read a pull request's comments or an author's permission. */
const readMarkers = (where) => where.fake.sent().some((args) => args.join(' ').includes('comments(') || args.join(' ').includes('/permission'));

test('a pull request with no card that touches a listed path or an authored document fails, naming why; one touching neither passes', () => {
  for (const diff of [changing('.githooks/pre-commit'), changing('AGENTS.md')]) {
    const where = forge({ pullRequests: [pullFrom({ head: 'feature-x', diff })] });
    assertRefused(checked(where), /^pull request #12 touches (\.githooks\/|AGENTS\.md) and matches no card: the topic rule `rigger-\{number\}` names no card's branch feature-x$/);
    assert.equal(readMarkers(where), false, 'a marker was read');
  }
  assertPassed(checked(forge({ pullRequests: [pullFrom({ head: 'feature-x', diff: changing('docs/notes.md') })] })));
});

test('where the branch names no issue, or names a pull request, the check fails a pull request touching a listed path, naming why, and passes one touching neither', () => {
  assertRefused(checked(forge({ issues: [], pullRequests: [pullFrom()] })), /branch rigger-7 names #7, which is no issue in williacj\/rigger/);
  const pointing = [pullFrom({ number: 30, head: 'rigger-12' }), pullFrom()];
  assertRefused(checked(forge({ pullRequests: pointing }), 30), /branch rigger-12 names #12, which is no issue/);
  assertPassed(checked(forge({ issues: [], pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] })));
  assertPassed(checked(forge({ pullRequests: [pullFrom({ number: 30, head: 'rigger-12', diff: changing('docs/notes.md') }), pullFrom()] }), 30));
});

test('where the marker read fails, the check fails a pull request touching a listed path, naming the read, and passes one touching neither', () => {
  const touching = wrapped(forge({ pullRequests: [pullFrom({ comments: [ownerMarker()] })] }), { failing: 'comments(' });
  assertRefused(checked(touching), /^the read of pull request #12's comments failed: .*HTTP 502/);
  const neither = wrapped(forge({ pullRequests: [pullFrom({ diff: changing('docs/notes.md'), comments: [ownerMarker()] })] }), { failing: 'comments(' });
  assertPassed(checked(neither));
});

test('where the read of the pull request fails, the check exits 2 naming the read and prints no head, so nothing is posted for the event', () => {
  const ran = checked(wrapped(forge({ pullRequests: [pullFrom()] }), { failing: 'pullRequest(number' }));
  assert.equal(ran.status, 2);
  assert.ok(!ran.lines.some((line) => line.startsWith('head:')), ran.stdout);
  assert.match(ran.stderr, /the read of pull request #12 failed: .*HTTP 502/);
});

test('a pull request from a fork, or whose head repository was deleted, fails, naming why, whatever its diff touches, and the check prints no head and reads no marker', () => {
  for (const diff of [changing('.githooks/pre-commit'), changing('docs/notes.md')]) {
    const forked = forge({ pullRequests: [pullFrom({ from: 'someone/rigger', diff })] });
    assertNotCovered(checked(forked), /^pull request #12 is from someone\/rigger, not williacj\/rigger$/m);
    assert.equal(readMarkers(forked), false);
    const deleted = forge({ pullRequests: [pullFrom({ headRepositoryDeleted: true, diff })] });
    assertNotCovered(checked(deleted), /^pull request #12's head repository was deleted/m);
    assert.equal(readMarkers(deleted), false);
  }
});

test('the check rules on no pull request that is closed, merged or into another base than the default branch, whether or not its diff can be read: it names the condition that fails, prints no head and reads no marker', () => {
  for (const [facts, condition] of [
    [{ closed: true }, /^pull request #12 is closed, not open$/m],
    [{ merged: true }, /^pull request #12 is merged, not open$/m],
    [{ base: 'release' }, /^pull request #12's base is release, not the default branch, main$/m],
  ]) {
    for (const diff of [{}, { declined: 'Sorry, the diff exceeded the maximum number of lines (20000)' }]) {
      const where = forge({ pullRequests: [pullFrom({ ...facts, ...diff, comments: [ownerMarker()] })] });
      assertNotCovered(checked(where), condition);
      assert.equal(readMarkers(where), false, 'a marker was read');
    }
  }
});

test('where the default branch\'s config is absent, throws, is refused, or names another repository, the check fails naming why and reads no marker, whatever the diff touches; a difference of letter case alone is the same repository', () => {
  const invalid = structuredClone(rigger);
  delete invalid.kinds;
  const mains = [
    [{ 'AGENTS.md': agentsListing() }, /`rigger.config.mjs` is absent from the default branch, main at [0-9a-f]{40}/],
    [{ ...MAIN, 'rigger.config.mjs': "throw new Error('the config throws');\n" }, /`rigger.config.mjs` could not be read: .*the config throws/],
    [{ ...MAIN, 'rigger.config.mjs': moduleOf(invalid) }, /is refused: .*kinds/],
    [{ ...MAIN, 'rigger.config.mjs': moduleOf({ ...rigger, repo: 'someone/else' }) }, /names the repository someone\/else, and the event names williacj\/rigger/],
  ];
  for (const [main, pattern] of mains) {
    for (const diff of [changing('.githooks/pre-commit'), changing('docs/notes.md')]) {
      const where = forge({ main, pullRequests: [pullFrom({ diff, comments: [ownerMarker()] })] });
      assertRefused(checked(where), pattern);
      assert.equal(readMarkers(where), false, 'a marker was read');
    }
  }
  assertPassed(checked(forge({ main: { ...MAIN, 'rigger.config.mjs': moduleOf({ ...rigger, repo: 'WilliaCJ/Rigger' }) }, pullRequests: [pullFrom({ comments: [ownerMarker()] })] })));
});

test('the check counts no owner marker from an author whose permission is not admin, maintain or write, nor from one the forge answers 404 for; a refused permission read fails the comments read, naming it', () => {
  assertRefused(checked(forge({ pullRequests: [pullFrom({ comments: [ownerMarker({ author: 'reader' }), ownerMarker({ author: 'stranger' })] })], permissions: { reader: 'read' } })), /^owner: no marker$/);
  const refused = forge({ pullRequests: [pullFrom({ comments: [ownerMarker()] })], permissionFailures: { williacj: { message: 'Resource not accessible by integration', status: 403 } } });
  assertRefused(checked(refused), /^the read of pull request #12's comments failed: .*permission for williacj: gh: Resource not accessible by integration \(HTTP 403\)$/);
});

test('the check takes the topic rule from the default branch\'s config, never from the head\'s: where the head names another topic, it maps the branch by the default branch\'s', () => {
  const other = moduleOf({ ...rigger, worktrees: { ...rigger.worktrees, topic: 'other-{number}' } });
  const where = forge({ branches: { [BRANCH]: { 'rigger.config.mjs': other, '.githooks/pre-commit': 'hook\n' } } });
  const head = gitIn(where.origin, 'rev-parse', BRANCH).trim();
  seedRepository(where.fake, { repo: REPO, issues: [{ number: CARD, title: 'Card seven', body: BODY, labels: ['type:change'] }], pullRequests: [pullFrom({ sha: head, comments: [ownerMarker({ head })] })] });
  const ran = checked(where);
  assertPassed(ran, head);
  assert.ok(ran.lines.includes(`card: #${CARD}`), ran.stdout);
});

test('the check reads AGENTS.md at the default-branch commit the config was read at: a path that commit lists, and this repository\'s AGENTS.md does not, is ruled on, so the check holds no copy of either list', () => {
  const extra = 'only/on/the/forge.txt';
  assert.ok(!readFileSync(join(ROOT, 'AGENTS.md'), 'utf8').includes(extra));
  const where = forge({ main: { ...MAIN, 'AGENTS.md': agentsListing(extra) }, pullRequests: [pullFrom({ diff: changing(extra) })] });
  const ran = checked(where);
  assertRefused(ran, /^owner: no marker$/);
  const main = gitIn(where.origin, 'rev-parse', 'main').trim();
  assert.ok(ran.lines.includes(`config: the default branch, main at ${main}`), ran.stdout);
  assert.ok(where.fake.sent().some((args) => args.join(' ').includes(`object(oid: "${main}")`) && args.join(' ').includes('"AGENTS.md"')), 'AGENTS.md was not read at the config\'s commit');
  assertPassed(checked(forge({ pullRequests: [pullFrom({ diff: changing(extra) })] })));
});

test('where the head edits AGENTS.md\'s lists, the check rules by the default branch\'s: a head listing nothing is still refused on a path the default branch lists', () => {
  const unlisted = `# AGENTS.md\n\n${WHAT_BINDS}\n## Self-hosting\n\n- Nothing: \`nothing/\`.\n`;
  const where = forge({ branches: { [BRANCH]: { 'AGENTS.md': unlisted, '.githooks/pre-commit': 'hook\n' } } });
  const head = gitIn(where.origin, 'rev-parse', BRANCH).trim();
  seedRepository(where.fake, { repo: REPO, issues: [{ number: CARD, title: 'Card seven', body: BODY, labels: ['type:change'] }], pullRequests: [pullFrom({ sha: head, diff: `${changing('AGENTS.md')}${changing('.githooks/pre-commit')}` })] });
  const ran = checked(where);
  assertRefused(ran, /^owner: no marker$/, head);
  assert.ok(ran.lines.includes('touches: .githooks/, AGENTS.md'), ran.stdout);
});

test('where the default branch\'s AGENTS.md is absent, or its lists cannot be read, the check fails naming why, whatever the diff touches', () => {
  const cases = [
    [{ 'rigger.config.mjs': MAIN['rigger.config.mjs'] }, /^`AGENTS.md` is absent from the default branch, main at [0-9a-f]{40}$/],
    [{ ...MAIN, 'AGENTS.md': WHAT_BINDS }, /^`AGENTS.md` holds no "Self-hosting" section, on the default branch, main at [0-9a-f]{40}$/],
    [{ ...MAIN, 'AGENTS.md': `${WHAT_BINDS}\n## Self-hosting\n- \`.githooks/\`\n` }, /^`AGENTS\.md`'s "Self-hosting" section holds no "Paths needing the owner's marker" heading, on the default branch/],
    [{ ...MAIN, 'AGENTS.md': `${WHAT_BINDS}\n## Self-hosting\n### Paths needing the owner's marker\n- Status: \`self-hosting\`.\n` }, /^`AGENTS\.md`'s "Paths needing the owner's marker" section holds no bullet naming a path, on the default branch/],
    [{ ...MAIN, 'AGENTS.md': "## Self-hosting\n\n### Paths needing the owner's marker\n\n- The live gate: `.githooks/`.\n" }, /^`AGENTS.md` holds no "What binds" section, on the default branch/],
  ];
  for (const [main, pattern] of cases) assertRefused(checked(forge({ main, pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] })), pattern);
});

test('the check reads the card\'s body from the forge, never from the event: where the event holds an older body, it rules on the forge\'s acceptance digest', () => {
  const older = '## Acceptance\n\n- An older item.\n';
  const event = join(temporaryDirectory('rigger-self-hosting-event-'), 'event.json');
  writeFileSync(event, JSON.stringify({ issue: { number: CARD, title: 'Card seven', body: older, labels: [] } }));
  assertPassed(checked(forge({ pullRequests: [pullFrom({ comments: [ownerMarker({ body: BODY })] })] }), PULL, { GITHUB_EVENT_PATH: event }));
  assertRefused(checked(forge({ pullRequests: [pullFrom({ comments: [ownerMarker({ body: older })] })] }), PULL, { GITHUB_EVENT_PATH: event }), /^owner: stale digest: /);
});

test('given the forge answers another head when the check reads the pull request again after its diff, the check exits 2 and prints no head, so no status is posted for that event', () => {
  const where = forge({ branches: { [BRANCH]: { '.githooks/pre-commit': 'hook\n' } } });
  const head = gitIn(where.origin, 'rev-parse', BRANCH).trim();
  const moved = gitIn(where.origin, 'commit-tree', '-p', head, '-m', 'moved', `${head}^{tree}`).trim();
  seedRepository(where.fake, { repo: REPO, issues: [{ number: CARD, title: 'Card seven', body: BODY, labels: ['type:change'] }], pullRequests: [pullFrom({ sha: head, diff: changing('docs/notes.md') })] });
  const ran = checked(wrapped(where, { after: 'vnd.github.diff', then: `git -C '${where.origin}' update-ref refs/heads/${BRANCH} ${moved}` }));
  assert.equal(ran.status, 2, ran.stdout + ran.stderr);
  assert.ok(!ran.lines.some((line) => line.startsWith('head:')), ran.stdout);
  assert.match(ran.stderr, new RegExp(`pull request #12's head moved from ${head} to ${moved} while its diff was read, so nothing is posted for this event`));
});

/** A shell line that gives the fake forge's one pull request the facts `change` holds, its head as it was. */
function changingThePull(where, change) {
  const script = join(temporaryDirectory('rigger-self-hosting-change-'), 'change.mjs');
  const state = JSON.stringify(join(where.path, 'board.json'));
  writeFileSync(script, [
    '// ABOUTME: Changes facts of the one pull request the fake forge holds.',
    "import { readFileSync, writeFileSync } from 'node:fs';",
    `const state = JSON.parse(readFileSync(${state}, 'utf8'));`,
    `Object.assign(state.repository.pullRequests[0], ${JSON.stringify(change)});`,
    `writeFileSync(${state}, JSON.stringify(state));`,
    '',
  ].join('\n'));
  return `'${process.execPath}' '${script}'`;
}

test('for a pull request that is no longer covered, by its base or by its state, the check exits 2, prints no head and names the condition that fails', () => {
  for (const [change, condition] of [
    [{ base: 'release' }, /^pull request #12's base is release, not the default branch, main$/m],
    [{ closed: true }, /^pull request #12 is closed, not open$/m],
  ]) {
    const where = forge({ pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] });
    assertNotCovered(checked(wrapped(where, { after: 'vnd.github.diff', then: changingThePull(where, change) })), condition);
  }
});

test('where the read of the default branch fails, the check fails an open pull request from the repository on its head, naming the read', () => {
  const ran = checked(wrapped(forge({ pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] }), { failing: 'defaultBranchRef' }));
  assertRefused(ran, /^the read of the default branch failed: .*HTTP 502/);
  assert.equal(reasons(ran).length, 1, ran.stdout);

  // The read after the diff refuses alike: from then on the repository names no default branch.
  const where = forge({ pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] });
  const again = checked(wrapped(where, { after: 'vnd.github.diff', then: `git -C '${where.origin}' symbolic-ref HEAD refs/heads/absent` }));
  assertRefused(again, /^the read of the default branch failed: .*holds no default branch/);
});

test('given the diff read fails, the check fails the pull request on the head it read, naming the diff read', () => {
  assertRefused(checked(wrapped(forge({ pullRequests: [pullFrom({ comments: [ownerMarker()] })] }), { failing: 'vnd.github.diff' })), /^the read of pull request #12's diff failed: .*HTTP 502/);
});

test('the check sends the fake gh reads of the repository alone', () => {
  const where = forge({ pullRequests: [pullFrom({ comments: [ownerMarker()] })] });
  assertPassed(checked(where));
  for (const args of where.fake.sent()) {
    assert.equal(args[0], 'api', args.join(' '));
    assert.ok(args[1] === 'graphql' ? args[3].startsWith('query=query') : args.includes('GET'), args.join(' '));
  }
});

/** The specifiers the script's static imports name, in order. */
const importsOf = (source) => [...source.matchAll(/^import [^;]* from '([^']+)';$/gm)].map((match) => match[1]);

test('the script imports marker.mjs, gate.mjs and scripts/gate-check.mjs by relative path, so they resolve inside the tree it runs from', () => {
  const imports = importsOf(readFileSync(SCRIPT, 'utf8'));
  for (const specifier of ['../../src/workflow/marker.mjs', '../../src/workflow/gate.mjs', '../../scripts/gate-check.mjs']) assert.ok(imports.includes(specifier), imports.join(', '));
  for (const specifier of imports) assert.ok(specifier.startsWith('node:') || specifier.startsWith('../../'), specifier);
});

test('the script\'s config read is defaultConfig, imported from scripts/gate-check.mjs, and it defines no config read of its own', () => {
  const source = readFileSync(SCRIPT, 'utf8');
  assert.ok(source.split('\n').includes("import { coverageOf, defaultConfig } from '../../scripts/gate-check.mjs';"));
  assert.match(source, /= await defaultConfig\(reads, env\.GITHUB_REPOSITORY\);/);
  assert.doesNotMatch(source, /rigger\.config\.mjs|consumerConfig|\bvalidate\(|function defaultConfig|readDefaultBranch/);
  assert.doesNotMatch(source, /\bimport\(/, 'the script holds an import() of its own');
});

test('the script reaches the forge through L0\'s read side alone, and posts nothing itself', () => {
  const source = readFileSync(SCRIPT, 'utf8');
  const imports = importsOf(source);
  assert.deepEqual(imports.filter((specifier) => specifier.includes('/substrate/')), ['../../src/substrate/forge/read.mjs']);
  assert.ok(imports.every((specifier) => !/write|runners|process\.mjs|child_process|node:https?|node:net/.test(specifier)), imports.join(', '));
  assert.doesNotMatch(source, /'gh'|"gh"|\bfetch\(|\/statuses\/|createCommitStatus|-X POST/);
  assert.match(source, /repositoryReads\(/);
  // Every forge call it makes is one of the read side's reads.
  const calls = [...new Set([...source.matchAll(/reads\.(\w+)\(/g)].map((match) => match[1]))].sort();
  assert.deepEqual(calls, ['readChangedPaths', 'readComments', 'readDiff', 'readFileAt', 'readIssue', 'readPullRequestByNumber']);
});

test('the context the check posts under is self-hosting, which is not the gate\'s', () => {
  assert.equal(CONTEXT, 'self-hosting');
  assert.notEqual(CONTEXT, GATE_CONTEXT);
  assert.equal(checked(forge({ pullRequests: [pullFrom({ diff: changing('docs/notes.md') })] })).lines[0], '# self-hosting on pull request #12');
});

test('where the head moved after the owner\'s marker, the check fails a pull request touching a listed path until a marker at the new head', () => {
  const moved = 'e'.repeat(40);
  assertRefused(checked(forge({ pullRequests: [pullFrom({ sha: moved, comments: [ownerMarker({ head: HEAD })] })] })), new RegExp(`^owner: stale head: ${HEAD}; current head: ${moved}$`), moved);
  assertPassed(checked(forge({ pullRequests: [pullFrom({ sha: moved, comments: [ownerMarker({ head: HEAD }), ownerMarker({ head: moved })] })] })), moved);
});

/** The actual policy supplied as the fake forge's default-branch AGENTS.md. */
const headPolicy = () => ({ ...MAIN, 'AGENTS.md': readFileSync(join(ROOT, 'AGENTS.md'), 'utf8') });

// An arbitrary workflow must be protected even when its filename is absent from the policy.
test('the head policy requires the owner marker for workflows and the config pin, and admits a sound marker', async () => {
  const main = headPolicy();
  for (const path of ['.github/workflows/another.yml', '.github/workflows/self-hosting.yml', 'rigger.pin.json']) {
    assertRefused(await decided({ main, pullRequests: [pullFrom({ diff: changing(path) })] }), /^owner: no marker$/);
    assertPassed(await decided({ main, pullRequests: [pullFrom({ diff: changing(path), comments: [ownerMarker()] })] }));
  }
});

// One representative of each bulleted file or directory in P4's judges-alone group.
test('the head policy passes every judges-alone path without an owner marker', async () => {
  const main = headPolicy();
  for (const path of [
    '.github/scripts/check-test-list-growth.mjs', '.github/scripts/self-hosted-job-guard.cjs',
    '.githooks/pre-commit', 'test/suite.sh', 'package.json', 'test/suite-guard.cjs',
    'test/suite-path.cjs', '.codex/config.toml', 'tools/coordinator/maker.sh',
  ]) {
    const ran = await decided({ main, pullRequests: [pullFrom({ diff: changing(path) })] });
    assert.equal(ran.status, 0, `${path}: ${ran.stdout}${ran.stderr}`);
    assertPassed(ran);
  }
});

// Source named only in prose must not become a marker path.
test('the head policy passes src/workflow/gate.mjs, the check source and the live config without an owner marker', async () => {
  const main = headPolicy();
  for (const path of ['src/workflow/gate.mjs', '.github/scripts/self-hosting-check.mjs', 'rigger.config.mjs']) {
    const ran = await decided({ main, pullRequests: [pullFrom({ diff: changing(path) })] });
    assert.equal(ran.status, 0, `${path}: ${ran.stdout}${ran.stderr}`);
    assertPassed(ran);
  }
});

// From here: a diff the forge refuses as too large, ruled on from its list of changed files. The
// rows named `S<n>` are the rows of the table under "The cases" on card #1569.

const TOO_LARGE = 'Sorry, the diff exceeded the maximum number of files (300)';

/** One entry of the list of changed files, as GitHub answers it, its `contents_url` the fake's to fill. */
const entry = (filename, status = 'modified', facts = {}) => ({ filename, status, ...facts });

/** `count` entries naming files no list holds. */
const others = (count) => Array.from({ length: count }, (_, at) => entry(`docs/other/${at}.md`));

/** A file that changed type, as GitHub lists it: once removed and once added. */
const typeChange = (path) => [entry(path, 'removed'), entry(path, 'added')];

/** An open pull request whose diff the forge refuses as too large, listing `files`. */
const largePull = (files, facts = {}) => pullFrom({ declined: TOO_LARGE, files, ...facts });

/** Runs the check on a pull request whose diff is too large, listing `files`. */
const checkedLarge = (files, facts) => checked(forge({ pullRequests: [largePull(files, facts)] }));

/** The `touches:` line a run printed, asserting that it printed one. */
function touchesOf(ran) {
  const line = ran.lines.find((each) => each.startsWith('touches: '));
  assert.ok(line !== undefined, `no touches: line in\n${ran.stdout}${ran.stderr}`);
  return line;
}

/** Asserts the `touches:` line of a run names the listed entry `touched`. */
const assertTouches = (ran, touched) => assert.ok(touchesOf(ran).split(/[\s,]+/).includes(touched), touchesOf(ran));

/** The requests the fake gh was sent for a page of changed files. */
const filePages = (where) => where.fake.sent().filter((args) => args[1].includes('/files?'));

for (const [name, files] of [
  ['301 files', others(301)],
  ['exactly 3,000 files (S7)', others(3000)],
  ['a type change (S12)', [...others(301), ...typeChange('docs/link')]],
]) {
  test(`given a diff too large and a whole list of ${name}, none listed, the check passes`, () => {
    const ran = checkedLarge(files);
    assertPassed(ran);
    assert.ok(ran.lines.includes('passed'), ran.stdout);
  });
}

for (const [name, files, touched] of [
  ['a listed file', [entry('rigger.config.mjs')], 'rigger.config.mjs'],
  ['a file under a listed directory', [entry('.githooks/pre-commit')], '.githooks/'],
  ['an authored document', [entry('README.md')], 'README.md'],
  ['a listed file that changed type (S12)', typeChange('rigger.config.mjs'), 'rigger.config.mjs'],
]) {
  test(`given a diff too large and a list holding ${name}, the check fails a pull request with no owner marker, naming the entry touched`, () => {
    const ran = checkedLarge([...others(301), ...files]);
    assertRefused(ran, /\bmarker\b/);
    assertTouches(ran, touched);
  });
}

test('given a diff too large and a list touching a listed path, the check passes a pull request with the owner\'s sound marker at its head', () => {
  const ran = checkedLarge([...others(301), entry('rigger.config.mjs')], { comments: [ownerMarker()] });
  assertPassed(ran);
  assert.ok(ran.lines.includes('passed'), ran.stdout);
  assertTouches(ran, 'rigger.config.mjs');
});

test('a rename from a listed path to one that is not counts under both names, naming the listed entry', () => {
  const ran = checkedLarge([...others(301), entry('hooks/pre-commit', 'renamed', { previous_filename: '.githooks/pre-commit' })]);
  assertRefused(ran, /\bmarker\b/);
  assertTouches(ran, '.githooks/');
});

test('a rename to a listed path from one that is not counts under both names, naming the listed entry', () => {
  const ran = checkedLarge([...others(301), entry('rigger.config.mjs', 'renamed', { previous_filename: 'config/rigger.config.mjs' })]);
  assertRefused(ran, /\bmarker\b/);
  assertTouches(ran, 'rigger.config.mjs');
});

/** Each change: the files before it, what makes it, and the entries GitHub lists for it. */
const SAME_AS_SERVED = [
  ['a file added', {}, (root) => put(root, '.githooks/pre-commit'), [entry('.githooks/pre-commit', 'added')]],
  ['a file modified', { 'rigger.config.mjs': 'one\n' }, (root) => put(root, 'rigger.config.mjs', 'two\n'), [entry('rigger.config.mjs')]],
  ['a file deleted', { '.githooks/pre-push': 'hook\n' }, (root) => rmSync(join(root, '.githooks/pre-push')), [entry('.githooks/pre-push', 'removed')]],
  ['a file changed in mode alone', { '.githooks/pre-commit': 'hook\n' }, (root) => chmodSync(join(root, '.githooks/pre-commit'), 0o755), [entry('.githooks/pre-commit', 'changed')]],
  ['a binary file', {}, (root) => put(root, '.githooks/blob.bin', Buffer.from([0, 1, 2, 0, 255])), [entry('.githooks/blob.bin', 'added')]],
  ['a path in other letter case', {}, (root) => put(root, 'Rigger.Config.MJS'), [entry('Rigger.Config.MJS', 'added')]],
  ['a name that only starts like a listed one', {}, (root) => { put(root, 'rigger.config.mjs.bak'); put(root, '.githooks-old/x'); }, [entry('.githooks-old/x', 'added'), entry('rigger.config.mjs.bak', 'added')]],
  ['a path holding a space', {}, (root) => put(root, '.githooks/with space'), [entry('.githooks/with space', 'added')]],
  ['a path holding a non-ASCII character', {}, (root) => put(root, '.githooks/é'), [entry('.githooks/é', 'added')]],
  ['a path holding a quote', {}, (root) => put(root, '.githooks/a"b'), [entry('.githooks/a"b', 'added')]],
  ['a path holding a backslash', {}, (root) => put(root, '.githooks/a\\b'), [entry('.githooks/a\\b', 'added')]],
  ['a file at a listed directory\'s own path', {}, (root) => put(root, '.githooks', 'not a directory\n'), [entry('.githooks', 'added')]],
];

for (const [name, before, change, files] of SAME_AS_SERVED) {
  test(`given a diff too large, the touches: line for ${name} is the one a served diff gives for the same change`, async () => {
    const served = await decided({ pullRequests: [pullFrom({ diff: diffOf(before, change) })] });
    const listed = await decided({ pullRequests: [largePull(files)] });
    assert.equal(touchesOf(listed), touchesOf(served));
    assert.equal(listed.status, served.status, listed.stdout + listed.stderr);
  });
}

for (const [name, files] of [
  ['the first entry', [entry('rigger.config.mjs'), ...others(334)]],
  ['the last entry of the last page', [...others(334), entry('rigger.config.mjs')]],
]) {
  test(`given a list of four pages whose one listed path is ${name}, the touches: line names it`, () => {
    const where = forge({ pullRequests: [largePull(files)] });
    const ran = checked(where);
    assertTouches(ran, 'rigger.config.mjs');
    assert.ok(filePages(where).some((args) => args[1].endsWith('&page=4')), 'the list is one of four pages');
  });
}

/**
 * A `gh` first on PATH that hands every request to the fake, with each of `rules` applied to the
 * request whose whole arguments match its `match`, a shell pattern, on the run of them `nth`
 * counts, every run where it has none: `prints` answers in the fake's place with that text and
 * `fails` as gh does where the forge answers 502, and `then` runs once the fake has answered.
 */
function intercepted(where, ...rules) {
  const directory = temporaryDirectory('rigger-self-hosting-intercept-gh-');
  const lines = ['unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY', 'then=:'];
  for (const [at, { match, nth, prints, fails, then }] of rules.entries()) {
    const action = [
      ...(prints === undefined ? [] : [`printf '%s' '${prints}'; exit 0`]),
      ...(fails ? ["echo 'gh: Bad Gateway (HTTP 502)' >&2; exit 1"] : []),
      ...(then === undefined ? [] : [`then="${then.replace(/["\\$`]/g, '\\$&')}"`]),
    ].join('; ');
    const counted = nth === undefined ? action : `n=$(($(cat '${directory}/${at}' 2>/dev/null || echo 0) + 1)); echo $n > '${directory}/${at}'; if [ $n -eq ${nth} ]; then ${action}; fi`;
    lines.push(`case "$*" in ${match}) ${counted} ;; esac`);
  }
  lines.push(`'${where.fake.gh}' "$@"`, 'status=$?', 'eval "$then"', 'exit $status');
  fixture(directory, 'gh', lines.join('\n'));
  return { ...where, path: [directory, where.path].join(delimiter) };
}

/** The requests for the pull request's count, and for page `page` of its changed files, as shell patterns. */
const COUNT_READ = `'api repos/${REPO}/pulls/${PULL} -X GET'`;
const pageRead = (page) => `*'/files?per_page=100&page=${page} '*`;

/** A state of a row: the files listed, the facts of the pull request, the gh rules, and what the refusal must say. */
const state = (name, pattern, { files = (held) => held, facts = () => ({}), rules = [] } = {}) => ({ name, pattern, files, facts, rules });

const CHANGED_FILES = /\bchanged files\b/;
const COUNT = /\bcount\b/;
/** A refusal of the read of the changed files naming both counts, in whatever words and order. */
const bothCounts = (one, other) => new RegExp(`(?=.*\\b${one}\\b)(?=.*\\b${other}\\b)`);
const COMMIT = 'f'.repeat(40);
const contentsUrl = (path) => `https://api.github.com/repos/${REPO}/contents/${path}`;
const atOtherCommit = (path) => `${contentsUrl(path)}?ref=${COMMIT}`;
const atHead = (path) => `${contentsUrl(path)}?ref=${HEAD}`;
/** Appends `added` to the held files. */
const with_ = (...added) => (held) => [...held, ...added];
/** Sets the count the forge answers from the end of the first page on. */
const countThen = (changedFiles) => (where) => [{ match: pageRead(1), then: changingThePull(where, { changedFiles }) }];

/**
 * Every row's states, each a list holding two files before the state's own. Where the fault leaves
 * entries out, the count is the entries left, so that the fault alone can refuse the list.
 */
const REFUSED = [
  ['S3', [
    state('the first page fails', CHANGED_FILES, { facts: () => ({ changedFiles: 0 }), rules: [{ match: pageRead(1), fails: true }] }),
    state('a later page fails', CHANGED_FILES, { files: with_(...others(150)), facts: () => ({ changedFiles: 100 }), rules: [{ match: pageRead(2), fails: true }] }),
  ]],
  ['S4', [state('fewer names than the count, under 3,000', bothCounts(2, 3), { facts: () => ({ changedFiles: 3 }) })]],
  ['S5', [
    state('one name in two entries, with as many entries as the count', /docs\/twice\.md/, { files: with_(entry('docs/twice.md'), entry('docs/twice.md')), facts: () => ({ changedFiles: 4 }) }),
    state('one name in two entries, with one more entry than the count', /docs\/twice\.md/, { files: with_(entry('docs/twice.md'), entry('docs/twice.md')), facts: () => ({ changedFiles: 3 }) }),
    state('one name in two entries, a line of it saying passed', /docs\/twice/, { files: with_(entry('docs/twice\npassed\n'), entry('docs/twice\npassed\n')) }),
  ]],
  ['S6', [state('more names than the count', bothCounts(2, 1), { facts: () => ({ changedFiles: 1 }) })]],
  ['S8', [state('3,000 entries and a count of 3,001', bothCounts(3000, 3001), { files: with_(...others(2999)) })]],
  ['S9', [
    state('an answer that is no list', CHANGED_FILES, { facts: () => ({ changedFiles: 0 }), rules: [{ match: pageRead(1), prints: '{"message":"x"}' }] }),
    state('an answer that is no JSON, a line of it saying passed', CHANGED_FILES, { rules: [{ match: pageRead(1), prints: 'x\npassed\n' }] }),
    state('an entry with no filename', CHANGED_FILES, { files: with_({ status: 'modified', contents_url: atHead('x') }) }),
    state('an entry with an empty filename', CHANGED_FILES, { files: with_(entry('', 'modified', { contents_url: atHead('') })) }),
    state('an entry with no status', CHANGED_FILES, { files: with_({ filename: 'docs/x' }) }),
    state('an entry with an empty status', CHANGED_FILES, { files: with_(entry('docs/x', '')) }),
    state('an entry with a status the forge does not document', CHANGED_FILES, { files: with_(entry('docs/x', 'Renamed')) }),
    state('a renamed entry with no previous_filename', CHANGED_FILES, { files: with_(entry('docs/x', 'renamed')) }),
    state('a renamed entry with an empty previous_filename', CHANGED_FILES, { files: with_(entry('docs/x', 'renamed', { previous_filename: '' })) }),
    state('a copied entry with no previous_filename', CHANGED_FILES, { files: with_(entry('docs/x', 'copied')) }),
    state('a copied entry with an empty previous_filename', CHANGED_FILES, { files: with_(entry('docs/x', 'copied', { previous_filename: '' })) }),
  ]],
  ['S10', [
    state('the count is absent', COUNT, { facts: () => ({ changedFiles: null }) }),
    state('the count is no whole number', COUNT, { facts: () => ({ changedFiles: 2.5 }) }),
    state('the count is a text', COUNT, { facts: () => ({ changedFiles: '2' }) }),
    state('the count could not be read before the first page', COUNT, { rules: [{ match: COUNT_READ, fails: true }] }),
    state('the count could not be read after the last page', COUNT, { rules: [{ match: COUNT_READ, nth: 2, fails: true }] }),
    state('the count is absent after the last page', COUNT, { rules: countThen(null) }),
    state('the count is no whole number after the last page', COUNT, { rules: countThen(2.5) }),
  ]],
  ['S13', [
    state('a modified entry names another commit', CHANGED_FILES, { files: with_(entry('docs/x', 'modified', { contents_url: atOtherCommit('docs/x') })) }),
    state('an added entry names another commit', CHANGED_FILES, { files: with_(entry('docs/x', 'added', { contents_url: atOtherCommit('docs/x') })) }),
    state('a renamed entry names another commit', CHANGED_FILES, { files: with_(entry('docs/x', 'renamed', { previous_filename: 'docs/y', contents_url: atOtherCommit('docs/x') })) }),
    state('an entry has a contents_url with no ref', CHANGED_FILES, { files: with_(entry('docs/x', 'modified', { contents_url: contentsUrl('docs/x') })) }),
    state('an entry has the head in the fragment of its contents_url, whose query has no ref', CHANGED_FILES, { files: with_(entry('docs/x', 'modified', { contents_url: `${contentsUrl('docs/x')}#?ref=${HEAD}` })) }),
    state('an entry has the head in another parameter of its contents_url, whose query has no ref', CHANGED_FILES, { files: with_(entry('docs/x', 'modified', { contents_url: `${contentsUrl('docs/x')}?at=?ref=${HEAD}` })) }),
    state('an entry has a contents_url whose query names another commit and then the head', CHANGED_FILES, { files: with_(entry('docs/x', 'modified', { contents_url: `${atOtherCommit('docs/x')}&ref=${HEAD}` })) }),
    state('an entry has no contents_url', CHANGED_FILES, { files: with_(entry('docs/x', 'modified', { contents_url: null })) }),
  ]],
  ['S14', [
    state('the count differs between the reads, the names matching the first', bothCounts(2, 3), { rules: countThen(3) }),
    state('the count differs between the reads, the names matching the second', bothCounts(1, 2), { facts: () => ({ changedFiles: 1 }), rules: countThen(2) }),
  ]],
];

for (const [row, states] of REFUSED) {
  for (const [held, first] of [['one entry answered is a listed path', entry('rigger.config.mjs')], ['no entry answered is a listed path', entry('docs/plain.md')]]) {
    for (const { name, pattern, files, facts, rules } of states) {
      test(`row ${row}, ${name}, ${held}, the owner's marker sound: the check is refused`, async () => {
        const listed = files([first, entry('docs/second.md')]);
        const input = { pullRequests: [largePull(listed, { comments: [ownerMarker()], ...facts() })] };
        let ran;
        if (['S4', 'S5', 'S6', 'S9', 'S10', 'S13'].includes(row) && Array.isArray(rules) && !rules.length) {
          ran = await decided(input);
        } else {
          const where = forge(input);
          ran = checked(intercepted(where, ...(typeof rules === 'function' ? rules(where) : rules)));
        }
        assertRefused(ran, pattern);
        assert.ok(!ran.lines.includes('passed'), ran.stdout);
      });
    }
  }
}

for (const [name, facts, rules] of [
  ['an HTTP 406 whose errors hold another code', { declinedErrors: [{ resource: 'PullRequest', field: 'diff', code: 'custom' }] }, []],
  ['an HTTP 406 with no errors', { declinedErrors: [] }, []],
  ['an HTTP 502', {}, [{ match: "*'vnd.github.diff'*", fails: true }]],
]) {
  test(`row S11, ${name}: the check is refused naming the diff read, and asks for no list of files`, () => {
    const where = forge({ pullRequests: [largePull([entry('rigger.config.mjs')], { comments: [ownerMarker()], ...facts })] });
    const ran = checked(intercepted(where, ...rules));
    assertRefused(ran, /\bdiff\b/);
    assert.deepEqual(filePages(where), []);
  });
}

test('row S1: given a served diff, the check asks for no list of files', () => {
  const where = forge({ pullRequests: [pullFrom({ comments: [ownerMarker()], files: [entry('.githooks/pre-commit')] })] });
  assertPassed(checked(where));
  assert.deepEqual(filePages(where), []);
});

const MOVED = 'e'.repeat(40);

for (const [point, files, rules] of [
  ['after the first read of the pull request and before the diff', others(2), (move) => [{ match: "*'headRefName'*", then: move }]],
  ['between the diff and the list', others(2), (move) => [{ match: "*'vnd.github.diff'*", then: move }]],
  ['between two pages', others(150), (move) => [{ match: pageRead(1), then: move }]],
  ['between two pages, the read of the list then refused', others(150), (move) => [{ match: pageRead(1), then: move }, { match: pageRead(2), fails: true }]],
  ['after the last page and before the pull request is read again', others(150), (move) => [{ match: pageRead(2), then: move }]],
]) {
  test(`given a diff too large and a head that moves ${point}, the check exits 2 and prints no head`, () => {
    const where = forge({ pullRequests: [largePull(files)] });
    const ran = checked(intercepted(where, ...rules(changingThePull(where, { sha: MOVED }))));
    assert.equal(ran.status, 2, ran.stdout + ran.stderr);
    assert.ok(!ran.lines.some((line) => line.startsWith('head:')), ran.stdout);
    assert.match(ran.stderr, new RegExp(`(?=[\\s\\S]*${HEAD})(?=[\\s\\S]*${MOVED})`));
  });
}

for (const [read, failing] of [['whole', []], ['refused', [{ match: pageRead(2), fails: true }]]]) {
  test(`given a diff too large and a pull request closed while its list is read, the read of the list ${read}, the check exits 2 and prints no head`, () => {
    const where = forge({ pullRequests: [largePull(others(150))] });
    const ran = checked(intercepted(where, { match: pageRead(1), then: changingThePull(where, { closed: true }) }, ...failing));
    assertNotCovered(ran, /\bclosed\b/);
  });
}
