// ABOUTME: Tests the coordinator's Codex launchers in tools/coordinator/ against stub `codex` and
// `gh`: where each clones, logs and writes, and that each hands Codex what the source copy did.
// It also starts the `gh` function, as a Claude Code and a Codex session would, with a stand-in `gh`,
// tests mini.sh pick across hosts without --host, and runs the other actions, including run-file,
// against a fixture second host reached through a stand-in `ssh`.

// The launchers are read from `CODEX_TOOLS_DIR` where it is set, and from tools/coordinator/
// otherwise, so a judge can point these tests at the rebuilt source copy. That directory holds the
// four launchers with both prompts beside them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { realpathSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { delimiter } from 'node:path';
import { spawnSync } from 'node:child_process';

import { TOOLS, answer, assertToolingClean, codexCalls, forgeFromSeed, run, world } from './coordinator-fixtures.mjs';
import { gateWorkflow, ghCalls, pinGate } from './coordinator-fixtures.mjs';
import { ghCommand, ghCommandsIn } from './coordinator-fixtures.mjs';
import { postWorld, referenceHeadings } from './coordinator-fixtures.mjs';
import { cloneInto, gitIn } from './git-repository.mjs';
import { repositoryAt } from './git-repository.mjs';
import { SOURCE, sourceText } from './coordinator-source.mjs';
import { parseMarker } from '../src/workflow/marker.mjs';
import { acceptanceDigest } from '../src/workflow/marker.mjs';
import { ALLOW, COMMANDS, GH_VERSION } from '../tools/coordinator/post-check.mjs';
import { closeSync, constants, openSync, rmSync, writeSync } from 'node:fs';
import { hostsFromSeed } from './coordinator-fixtures.mjs';
import { tree } from './coordinator-fixtures.mjs';
import { detachedWorktreeAt, worktreeList } from './git-repository.mjs';
import { worktreeAt } from './git-repository.mjs';
import { alive, gone, until } from './process-fixtures.mjs';
import { spawn } from 'node:child_process';
import { dirname } from 'node:path';
import { renameSync } from 'node:fs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { lstatSync, readlinkSync } from 'node:fs';
import { cpSync, linkSync } from 'node:fs';

const LAUNCHERS = process.env.CODEX_TOOLS_DIR || TOOLS;
const REAL_TOOLS = realpathSync.native(LAUNCHERS);
const launcher = (name) => join(LAUNCHERS, name);

const forge = forgeFromSeed();
const { secondHost, launcherHost } = hostsFromSeed();

/** Card 7's acceptance items, and a body holding them between prose and a later section. */
const ITEMS = ['The launcher hands the judge a label.', 'The label is the acceptance digest.'];
const CARD = `Card prose.\n\n## Acceptance\n\n${ITEMS.map((item) => `- ${item}`).join('\n')}\n\n## Notes\n\n- Not an item.\n`;

/**
 * A world with a local forge holding pull request 12, whose main carries the gate's pin, and a
 * root and log directory outside HOME.
 */
function setup(prefix, options) {
  const w = world(prefix, options);
  const { bare, heads } = forge(w, [12]);
  pinGate(w, bare);
  answer(w, { prs: { 12: { head: heads[12], state: 'OPEN', branch: 'rigger-7' } }, issues: { 7: CARD } });
  const root = join(w.base, 'root');
  const logs = join(w.base, 'logs');
  return { w, bare, sha: heads[12], root, logs };
}

test('codex-maker.sh clones RIGGER_REPO_URL into codex-<card> under RIGGER_WORKTREE_ROOT, and logs under its coordinator-logs where CODEX_LOG_DIR is unset', () => {
  const { w, bare, root } = setup('coord-maker-');
  const result = run(w, launcher('codex-maker.sh'), ['7', 'rigger-7'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare } });

  assert.ok(existsSync(join(root, 'coordinator-logs')), 'the log directory is RIGGER_WORKTREE_ROOT/coordinator-logs');
  assert.equal(result.status, 0, result.stderr);
  const work = join(root, 'codex-7');
  assert.equal(gitIn(work, 'remote', 'get-url', 'origin').trim(), bare);
  assert.equal(gitIn(work, 'branch', '--show-current').trim(), 'rigger-7');
  const [call] = codexCalls(w);
  assert.equal(call.cwd, work);
  assert.equal(call.tmpdir, join(root, 'codex-7-tmp'));
  assert.ok(existsSync(join(root, 'coordinator-logs', 'codex-7.jsonl')), 'the log is under RIGGER_WORKTREE_ROOT/coordinator-logs');
  assert.ok(existsSync(join(root, 'coordinator-logs', 'codex-7-prompt.md')), 'the prompt copy is under RIGGER_WORKTREE_ROOT/coordinator-logs');
  assertToolingClean();
});

test('codex-maker.sh writes its log and prompt copy in CODEX_LOG_DIR where it is set, and nothing under coordinator-logs', () => {
  const { w, bare, root, logs } = setup('coord-maker-logdir-');
  const result = run(w, launcher('codex-maker.sh'), ['7', 'rigger-7'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs } });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(logs).sort(), ['codex-7-prompt.md', 'codex-7.jsonl']);
  assert.equal(existsSync(join(root, 'coordinator-logs')), false);
  assertToolingClean();
});

test('codex-maker.sh writes a prompt naming suite-slot.sh by the absolute path of the one beside it', () => {
  const { w, bare, root, logs } = setup('coord-maker-slot-');
  run(w, launcher('codex-maker.sh'), ['7', 'rigger-7'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs } });

  const prompt = readFileSync(join(logs, 'codex-7-prompt.md'), 'utf8');
  assert.ok(prompt.includes(`\`${join(REAL_TOOLS, 'suite-slot.sh')} 7-maker -- `), 'the slot line names the suite-slot.sh beside the launcher');
  assert.equal(codexCalls(w)[0].stdin, prompt);
  assertToolingClean();
});

test('codex-judge.sh clones RIGGER_REPO_URL into judge-<pr>-codex-r<round> under RIGGER_WORKTREE_ROOT, detached at the head, and logs under its coordinator-logs', () => {
  const { w, bare, sha, root } = setup('coord-judge-');
  const result = run(w, launcher('codex-judge.sh'), ['12', '7', '1'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare } });

  assert.ok(existsSync(join(root, 'coordinator-logs')), 'the log directory is RIGGER_WORKTREE_ROOT/coordinator-logs');
  assert.equal(result.status, 0, result.stderr);
  const base = join(root, 'judge-12-codex-r1');
  const work = join(base, 'repo');
  assert.equal(gitIn(work, 'remote', 'get-url', 'origin').trim(), bare);
  assert.equal(gitIn(work, 'rev-parse', 'HEAD').trim(), sha);
  const [call] = codexCalls(w);
  assert.equal(call.cwd, work);
  assert.equal(call.tmpdir, join(base, 'tmp'));
  assert.ok(existsSync(join(root, 'coordinator-logs', 'judge-12-codex-r1.jsonl')), 'the log is under RIGGER_WORKTREE_ROOT/coordinator-logs');
  assert.ok(existsSync(join(root, 'coordinator-logs', 'judge-12-codex-r1-prompt.md')), 'the prompt copy is under RIGGER_WORKTREE_ROOT/coordinator-logs');
  assertToolingClean();
});

test('codex-judge.sh in another role uses judge-<pr>-codex-<role>-r<round>, and writes its log and prompt copy in CODEX_LOG_DIR where it is set', () => {
  const { w, bare, root, logs } = setup('coord-judge-logdir-');
  const result = run(w, launcher('codex-judge.sh'), ['12', '7', '2'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs, JUDGE_ROLE: 'architect' } });

  assert.equal(result.status, 0, result.stderr);
  assert.ok(existsSync(join(root, 'judge-12-codex-architect-r2', 'repo', '.git')));
  assert.deepEqual(readdirSync(logs).sort(), ['judge-12-codex-architect-r2-prompt.md', 'judge-12-codex-architect-r2.jsonl']);
  assert.equal(existsSync(join(root, 'coordinator-logs')), false);
  assertToolingClean();
});

test('codex-judge.sh writes a prompt naming suite-slot.sh by the absolute path of the one beside it', () => {
  const { w, bare, root, logs } = setup('coord-judge-slot-');
  run(w, launcher('codex-judge.sh'), ['12', '7', '1'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs } });

  const prompt = readFileSync(join(logs, 'judge-12-codex-r1-prompt.md'), 'utf8');
  assert.ok(prompt.includes(`\`${join(REAL_TOOLS, 'suite-slot.sh')} 12-reviewer-r1 -- `), 'the slot line names the suite-slot.sh beside the launcher');
  assertToolingClean();
});

/**
 * The acceptance digest of `items`, derived as `ARCHITECTURE.md`, "Markers", and the comment on
 * `acceptanceDigest` define it, without calling it: SHA-256 of the items in order, each followed by
 * one LF, as 64 lowercase hex characters.
 */
const digestOf = (items) => createHash('sha256').update(items.map((item) => `${item}\n`).join(''), 'utf8').digest('hex');

/** The acceptance label the prompt's opening paragraph names. */
const labelIn = (prompt) => /acceptance revision `([^`]*)`/.exec(prompt)?.[1];

/**
 * Runs codex-judge.sh for pull request 12 and card 7, the stub `gh` answering `body` for the card
 * (no card where it is undefined) and the forge's main pinned by `pinGate` with `gate` (no pin
 * where it is null). Returns the world, the run, codex's calls and the label codex was handed.
 */
function judged(prefix, body, gate = {}) {
  const w = world(prefix);
  const { bare, heads } = forge(w, [12]);
  if (gate !== null) pinGate(w, bare, gate);
  answer(w, { prs: { 12: { head: heads[12], state: 'OPEN', branch: 'rigger-7' } }, issues: body === undefined ? {} : { 7: body } });
  const env = { RIGGER_WORKTREE_ROOT: join(w.base, 'root'), RIGGER_REPO_URL: bare, CODEX_LOG_DIR: join(w.base, 'logs') };
  const result = run(w, launcher('codex-judge.sh'), ['12', '7', '1'], { env });
  const calls = codexCalls(w);
  return { w, result, calls, prompt: calls[0]?.stdin, label: calls[0] && labelIn(calls[0].stdin) };
}

// D29 reason: wiring; the real codex-judge.sh reads the pin from the gate workflow on its clone's
// origin/main and runs that commit's acceptanceDigest. Deterministic counterpart:
// test/marker.test.mjs, "the acceptance digest of a two-item acceptance is SHA-256 of the two
// items' text, each followed by one LF".
test('codex-judge.sh takes the acceptance label from the commit the workflow\'s env pins, bare or quoted, in either case, with or without a comment, with LF or CRLF line endings, where main\'s head computes another', () => {
  // Main's head digests every body but the empty one to zeros, so a label taken there is zeros.
  const headMarker = `export const acceptanceDigest = (body) => (body === '' ? '' : '${'0'.repeat(64)}');\n`;
  const forms = ['', "'", '"'].flatMap((quote) => ['', '  # the gate\'s commit'].flatMap((comment) => ['\n', '\r\n'].map((ending) => ({ quote, comment, ending }))));
  // Git resolves a commit id in either case, so an uppercase pin names the same commit.
  forms.push(...['', "'", '"'].flatMap((quote) => ['\n', '\r\n'].map((ending) => ({ quote, comment: '', ending, upper: true }))));
  const runs = forms.map(({ quote, comment, ending, upper }, at) => judged(`coord-judge-pinned-${at}-`, CARD, {
    headMarker, workflow: (pin) => gateWorkflow(`${quote}${upper ? pin.toUpperCase() : pin}${quote}${comment}`).replaceAll('\n', ending),
  }));

  assert.deepEqual(runs.map(({ result, label }) => [result.status, result.stderr, label]), forms.map(() => [0, '', digestOf(ITEMS)]));
});

// D29 reason: wiring; the real codex-judge.sh carries the body from the stub gh to node through
// the shell. Its claim depends on no decision Rigger makes: it compares the label with
// acceptanceDigest of the same bytes, whatever that function counts as an item.
test('codex-judge.sh labels a CRLF body whose items hold backslash escapes, %, $, a leading dash, non-ASCII and a final CR by acceptanceDigest of that body', () => {
  const items = ['Holds \\n and \\c in its text.', 'Holds 100% of $HOME and $(true).', '-leads with a dash.', 'Holds café, naïve, — and 日本, and ends in a literal CR.\r'];
  const body = ['Card prose.', '', '## Acceptance', '', ...items.map((item) => `- ${item}`)].join('\r\n');
  const { result, label } = judged('coord-judge-bytes-', body);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(label, acceptanceDigest(body));
});

// D29 reason: wiring; the real codex-judge.sh fills the judge prompt with sed and hands it to the
// stub codex on standard input. Its claim depends on no decision Rigger makes: the launchers are
// the coordinator's tooling, not Rigger's code.
test('codex-judge.sh puts the opening paragraph\'s acceptance label in the verdict heading the prompt prescribes', () => {
  const { result, prompt, label } = judged('coord-judge-heading-', CARD);

  assert.equal(result.status, 0, result.stderr);
  const heading = prompt.split('\n').find((line) => line.startsWith('**Codex '));
  assert.equal(/, acceptance ([^:]*): /.exec(heading)?.[1], label, heading);
});

// D29 reason: wiring; the real codex-judge.sh fills the judge prompt with sed and hands it to the
// stub codex on standard input. Its claim depends on no decision Rigger makes: the launchers are
// the coordinator's tooling, not Rigger's code.
test('codex-judge.sh introduces the acceptance label as the acceptance digest a marker carries in its digest field', () => {
  const { result, prompt, label } = judged('coord-judge-sentence-', CARD);

  assert.equal(result.status, 0, result.stderr);
  assert.ok(prompt.includes(`acceptance revision \`${label}\`, the acceptance digest a marker carries in its \`digest\` field.`), prompt.split('\n')[1]);
});

// D29 reason: wiring; the real codex-judge.sh carries the body from the stub gh to node through
// the shell. Deterministic counterpart: test/marker.test.mjs, "the acceptance digest does not
// change when the card's body changes outside its Acceptance section".
test('codex-judge.sh hands the same acceptance label for bodies that differ by a trailing LF, prose before the acceptance or a section after it', () => {
  const plain = `Card prose.\n\n## Acceptance\n\n${ITEMS.map((item) => `- ${item}`).join('\n')}\n`;
  const labels = [plain, `${plain}\n`, `More prose.\n\n${plain}`, `${plain}\n## Notes\n\n- Not an item.\n`]
    .map((body, at) => judged(`coord-judge-outside-${at}-`, body).label);

  assert.match(labels[0], /^[0-9a-f]{64}$/);
  assert.deepEqual(labels, Array(4).fill(labels[0]));
});

// D29 reason: wiring; the real codex-judge.sh carries the body from the stub gh to node through
// the shell. Deterministic counterpart: test/marker.test.mjs, "the acceptance digest changes when
// an acceptance item's text changes".
test('codex-judge.sh hands different acceptance labels for bodies that differ in one item\'s text', () => {
  const edited = [ITEMS[0], 'The label is the acceptance digest, edited.'];
  const body = `Card prose.\n\n## Acceptance\n\n${edited.map((item) => `- ${item}`).join('\n')}\n`;

  const runs = [judged('coord-judge-item-a-', CARD), judged('coord-judge-item-b-', body)];

  assert.deepEqual(runs.map(({ result, calls }) => [result.status, calls.length]), [[0, 1], [0, 1]], runs.map(({ result }) => result.stderr).join(''));
  for (const { label } of runs) assert.match(label, /^[0-9a-f]{64}$/);
  assert.notEqual(runs[0].label, runs[1].label);
});

// D29 reason: wiring; the real codex-judge.sh runs under /bin/sh with set -eu, where a failed
// command inside a pipeline goes unseen. Its claim depends on no decision Rigger makes.
test('codex-judge.sh exits nonzero naming the card, and starts no codex, where the card\'s body cannot be read', () => {
  const { result, calls } = judged('coord-judge-unread-', undefined);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /cannot read card #7\b/);
  assert.deepEqual(calls, []);
});

// D29 reason: wiring; the real codex-judge.sh runs the pinned acceptanceDigest under node.
// Deterministic counterpart: test/form-check.test.mjs, "an acceptance section holding no plain
// bullet is missing acceptance".
test('codex-judge.sh exits nonzero saying the card holds no acceptance items, and starts no codex, where it holds none', () => {
  const { result, calls } = judged('coord-judge-empty-', 'Only prose.\n\n## Acceptance\n\nNo bullets here.\n');

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /card #7 holds no acceptance items/);
  assert.deepEqual(calls, []);
});

// D29 reason: wiring; the real codex-judge.sh reads the pin with git from its clone. Its claim
// depends on no decision Rigger makes: the launchers are the coordinator's tooling.
test('codex-judge.sh exits nonzero naming what it could not read, and starts no codex, where the pin cannot be read', () => {
  const absent = '1'.repeat(40);
  const cases = [
    { name: 'no workflow', gate: null, says: 'cannot read .github/workflows/rigger-gate.yml' },
    { name: 'no RIGGER_COMMIT', gate: { workflow: () => 'name: rigger/gate\n' }, says: 'RIGGER_COMMIT in .github/workflows/rigger-gate.yml on origin/main: no line assigns it' },
    { name: 'RIGGER_COMMIT only in run-name text', gate: { workflow: (pin) => `name: rigger/gate\nrun-name: |\n  RIGGER_COMMIT: ${pin}\n` }, says: "line 3 is not in the workflow's top-level env" },
    { name: 'two assignments', gate: { workflow: (pin) => `${gateWorkflow(pin)}jobs:\n  gate:\n    env:\n      RIGGER_COMMIT: ${pin}\n` }, says: '2 lines assign it' },
    { name: 'a value that is no commit', gate: { workflow: () => gateWorkflow('${{ vars.PIN }}') }, says: 'does not assign it a 40-hex commit' },
    { name: 'a commit with # attached', gate: { workflow: (pin) => gateWorkflow(`${pin}#suffix`) }, says: 'does not assign it a 40-hex commit' },
    { name: 'a quoted key assigning it again', gate: { workflow: (pin) => `${gateWorkflow(pin)}jobs:\n  gate:\n    env:\n      "RIGGER_COMMIT": "${'1'.repeat(40)}"\n` }, says: '2 lines assign it' },
    { name: 'pinned commit absent', gate: { workflow: () => gateWorkflow(absent) }, says: `pinned commit ${absent}` },
  ];
  for (const { name, gate, says } of cases) {
    const { result, calls } = judged('coord-judge-nopin-', CARD, gate);
    assert.notEqual(result.status, 0, name);
    assert.ok(result.stderr.includes(says), `${name}: ${result.stderr}`);
    assert.deepEqual(calls, [], name);
  }
});

// D29 reason: wiring; the real codex-judge.sh calls the stub gh. Its claim depends on no decision
// Rigger makes: the launchers are the coordinator's tooling, not Rigger's code.
test('codex-judge.sh makes only pr view and issue view calls of gh', () => {
  const { result, w } = judged('coord-judge-gh-', CARD);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(ghCalls(w).filter((call) => !/^(pr view|issue view) /.test(call)), []);
});

/** The lines around a prompt's host-private rule (card #1530, "The rule's markers and terms"). */
const RULE_OPENS = '<!-- rule: host-private -->';
const RULE_CLOSES = '<!-- /rule: host-private -->';

/** What the host-private rule must contain, each as card #1530's "The rule's markers and terms" prescribes it. */
const HOST_PRIVATE_TERMS = [
  'never publish',
  'an absolute path under a home directory',
  'in any spelling',
  'a process id',
  'a terminal device name',
  "the host's name",
  'a login or user name on the host',
  'a network address of the host',
  'a hardware serial number or hardware UUID of the host',
  'remove or replace',
  'load average',
  'duration',
  'version',
  'holds over any brief or note',
];

/** Text compared as the card's terms are: without regard to case, each run of whitespace one space. */
const asTerm = (text) => text.replace(/\s+/g, ' ').toLowerCase();

/** The index of the line that is `marker` alone, from `from` on, or -1. */
const markerLine = (lines, marker, from = 0) => lines.findIndex((line, at) => at >= from && line.trim() === marker);

/** `lines` without the host-private rule: its opening marker line, its closing marker line and the lines between. */
const withoutHostPrivateRule = (lines) => {
  const from = markerLine(lines, RULE_OPENS);
  const to = from < 0 ? -1 : markerLine(lines, RULE_CLOSES, from + 1);
  return to < 0 ? lines : [...lines.slice(0, from), ...lines.slice(to + 1)];
};

/**
 * The prompt holds each of the host-private rule's markers exactly once, alone on its line, the
 * opening one first, and the lines between them contain every prescribed term.
 */
function assertHostPrivateRule(prompt) {
  const lines = prompt.split('\n');
  for (const marker of [RULE_OPENS, RULE_CLOSES]) {
    assert.equal(prompt.split(marker).length - 1, 1, `the prompt holds ${marker} exactly once`);
    assert.notEqual(markerLine(lines, marker), -1, `${marker} stands alone on its line`);
  }
  const from = markerLine(lines, RULE_OPENS);
  const to = markerLine(lines, RULE_CLOSES);
  assert.ok(from < to, `${RULE_OPENS} comes before ${RULE_CLOSES}`);
  const rule = asTerm(lines.slice(from + 1, to).join(' '));
  assert.deepEqual(HOST_PRIVATE_TERMS.filter((term) => !rule.includes(asTerm(term))), [], 'the host-private rule lacks these prescribed terms');
}

// D29 reason: wiring; the real codex-maker.sh fills the maker prompt with sed and hands it to the
// stub codex on standard input. Its claim depends on no decision Rigger makes: the launchers are
// the coordinator's tooling, not Rigger's code.
test('codex-maker.sh, with MAKER_NOTE unset, hands codex a prompt holding the host-private rule', () => {
  const { w, bare, root, logs } = setup('coord-maker-private-');
  const result = run(w, launcher('codex-maker.sh'), ['7', 'rigger-7'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs } });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(w.env.MAKER_NOTE, undefined);
  assertHostPrivateRule(codexCalls(w)[0].stdin);
  assertToolingClean();
});

// D29 reason: wiring; the real codex-judge.sh fills the judge prompt with sed and hands it to the
// stub codex on standard input. Its claim depends on no decision Rigger makes: the launchers are
// the coordinator's tooling, not Rigger's code.
test('codex-judge.sh, with JUDGE_NOTE unset, hands codex a prompt holding the host-private rule', () => {
  const { w, bare, root, logs } = setup('coord-judge-private-');
  const result = run(w, launcher('codex-judge.sh'), ['12', '7', '1'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs } });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(w.env.JUDGE_NOTE, undefined);
  assertHostPrivateRule(codexCalls(w)[0].stdin);
  assertToolingClean();
});

/**
 * The fenced code blocks of `lines` that no other block encloses, by CommonMark's fenced code
 * rules: a fence opens on three or more backticks or tildes indented at most three spaces, a
 * backtick fence's info string holding no backtick; it closes on a run of its own character at
 * least as long, indented at most three spaces, with nothing after it but spaces or tabs; every
 * line inside an open fence is content, and a fence never closed runs to the end. Each block names
 * the line it opens on (`at`), the line it closes on (`end`, or `lines.length` where it never
 * closes), its run (`mark`) and its info string (`info`). Each line is read as the gate reads a fence
 * line, after trimEnd() (src/workflow/marker.mjs, `parseMarker`), so trailing whitespace of any
 * kind, a carriage return included, never decides whether a line opens or closes a fence.
 */
function fencedBlocks(lines) {
  const blocks = [];
  let open = null;
  for (let at = 0; at < lines.length; at += 1) {
    if (open !== null) {
      const run = /^ {0,3}(`{3,}|~{3,})$/.exec(lines[at].trimEnd())?.[1];
      if (run !== undefined && run[0] === open.mark[0] && run.length >= open.mark.length) {
        open.end = at;
        open = null;
      }
      continue;
    }
    const opener = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(lines[at].trimEnd());
    if (opener === null || (opener[1][0] === '`' && opener[2].includes('`'))) continue;
    open = { at, end: lines.length, mark: opener[1], info: opener[2].trim() };
    blocks.push(open);
  }
  return blocks;
}

/** The indexes of `lines` outside every block `fencedBlocks` finds, fence lines included in their block. */
function topLevel(lines) {
  const inside = new Set();
  for (const block of fencedBlocks(lines)) for (let at = block.at; at <= Math.min(block.end, lines.length - 1); at += 1) inside.add(at);
  return lines.map((_, at) => at).filter((at) => !inside.has(at));
}

/**
 * The lines under the prompt's "## Post" heading, up to the next "## " heading, both outside every
 * fenced block. Lines split on LF or CRLF, as `parseMarker` splits a comment, so a lone CR is no
 * line break.
 */
function postSection(prompt) {
  const lines = prompt.split(/\r?\n/);
  const outside = topLevel(lines);
  const start = outside.find((at) => lines[at].trimEnd() === '## Post');
  if (start === undefined) return [];
  const end = outside.find((at) => at > start && lines[at].startsWith('## '));
  return lines.slice(start + 1, end === undefined ? lines.length : end);
}

// D29 reason: wiring; the real codex-judge.sh fills the judge prompt with sed and hands it to the
// stub codex on standard input. Deterministic counterpart: test/marker.test.mjs, "the marker table:
// a marker block not directly under the comment's first line is no marker", is the test of the
// gate's read this layout depends on.
//
// The prompt's "## Post" section carries the verdict's layout as one example, which card #1439's
// "The example verdict layout" pins as conditions E1 to E4. The test checks those and no prose.
test('codex-judge.sh hands codex a prompt placing the marker block on the verdict comment\'s second line, under the heading and before the rest of the verdict', () => {
  const { w, bare, root, logs } = setup('coord-judge-marker-');
  const result = run(w, launcher('codex-judge.sh'), ['12', '7', '1'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs } });

  assert.equal(result.status, 0, result.stderr);
  const post = postSection(codexCalls(w)[0].stdin);
  const examples = fencedBlocks(post)
    .filter((block) => block.mark === '````' && block.end < post.length && post[block.end].trimEnd() === '````')
    .map((block) => post.slice(block.at + 1, block.end))
    .filter((inside) => inside.some((line) => line.trimEnd() === '```rigger-marker'));
  const broken = [];
  if (examples.length !== 1) broken.push(`E1: the Post section holds ${examples.length} four-backtick blocks with a \`\`\`rigger-marker line, not exactly one`);
  else {
    const [example] = examples;
    if (!(example[0].startsWith('**Codex ') && example[0].endsWith('**'))) broken.push(`E2: the example's first line is not the **Codex …** heading: ${example[0]}`);
    if (parseMarker(example.join('\n'), 1).state === 'none') broken.push('E3: the gate reads no marker block on the example\'s second line');
    const block = fencedBlocks(example).find((fenced) => fenced.mark === '```' && fenced.info === 'rigger-marker');
    if (block === undefined || block.end === example.length || !example.slice(block.end + 1).some((line) => line.trim() !== '')) broken.push('E4: no non-empty line follows the marker block\'s closing fence');
  }
  assert.deepEqual(broken, [], `the marker block's placement: the example verdict layout breaks ${broken.map((entry) => entry.slice(0, 2)).join(' and ')}`);
});

/** Whether a command `ghCommand` read lists workflow runs. */
const listsRuns = ({ words: [noun, verb] }) => noun === 'run' && verb === 'list';

/**
 * The prompt in two parts: the script the judge runs to find its block, which is the one fenced
 * block under the "## Post" heading that lists workflow runs, whatever its fence's label, and the
 * rest of the prompt.
 */
function promptParts(prompt) {
  const post = postSection(prompt);
  const scripts = fencedBlocks(post).map((block) => post.slice(block.at + 1, block.end).join('\n')).filter((text) => ghCommandsIn(text).some(listsRuns));
  assert.equal(scripts.length, 1, 'the Post section gives one fenced script that lists workflow runs');
  return { script: `${scripts[0]}\n`, rest: prompt.split(scripts[0]).join('') };
}

/**
 * The lines of the gate's log for one pull request's round, in the shape the gate printed them in
 * run 48989722771 (2026-12-12): the round's header, and for each of `blocks` the heading, the
 * instruction and the fenced marker block, whose lines are `card`, `pull`, `head`, `digest`,
 * `role`, `provider`, the verdict, two items and the coverage lines. A run with no blocks admitted
 * nothing and printed only its header.
 */
const gateLog = (blocks, head = blocks[0]?.head ?? '0'.repeat(40)) => [
  '# rigger/gate on pull request #12', '', `head: ${head}`, '', 'judges: reviewer on codex, architect on codex',
  ...blocks.flatMap((block) => ['', `## The marker ${block.role} must post, on provider codex`, '',
    'Rule on every acceptance item below, by its number, as met or unmet, then write your verdict as one comment on pull request #12.', '',
    '```rigger-marker', ...markerLines(block), '```']),
];
const markerLines = ({ card, pull, head, digest, role, provider = 'codex' }) => [
  `card: ${card}`, `pull: ${pull}`, `head: ${head}`, `digest: ${digest}`, `role: ${role}`, `provider: ${provider}`,
  'verdict: <sound, needs revision or critical>', 'item 1: <met or unmet>', 'item 2: <met or unmet>',
  'coverage: <covered or insufficient: whether the acceptance covered what the card asked>',
];

/**
 * Runs codex-judge.sh for pull request 12 and card 7 in the reviewer role, then runs the script its
 * prompt gives in the judge's clone, the stub `gh` answering the gate's runs `runs` builds from
 * the filled head and label, newest first. Every run is listed under main's commit, as a run a card
 * or comment event starts is. Answers the script's run, the rest of the prompt, the label, the
 * head, the listed runs' ids and each `gh run` call the script made, as `ghCommand` reads it. Each
 * `gh` call holding the word `view` also carries `viewAlso`, where it is given.
 */
function searched(prefix, runs, viewAlso = []) {
  const { w, bare, sha, root, logs } = setup(prefix);
  const launched = run(w, launcher('codex-judge.sh'), ['12', '7', '1'], { env: { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs } });
  assert.equal(launched.status, 0, launched.stderr);
  const prompt = codexCalls(w)[0].stdin;
  const label = labelIn(prompt);
  const main = gitIn(join(root, 'judge-12-codex-r1', 'repo'), 'rev-parse', 'origin/main').trim();
  const at = Date.now() + 600_000;
  const listed = runs({ sha, label }).map((log, index) => ({
    databaseId: 900000 - index, createdAt: new Date(at - index * 1000).toISOString(), headSha: main, event: 'issue_comment', headBranch: 'main', log,
  }));
  answer(w, { prs: { 12: { head: sha, state: 'OPEN', branch: 'rigger-7' } }, issues: { 7: CARD }, runs: listed });
  const script = join(w.base, 'gate-marker.sh');
  const parts = promptParts(prompt);
  writeFileSync(script, parts.script);
  const also = join(w.base, 'view-also');
  mkdirSync(also);
  writeFileSync(join(also, 'gh'), `#!/bin/sh\ncase " $* " in *" view "*) exec "${join(w.bin, 'gh')}" "$@" ${viewAlso.join(' ')} ;; esac\nexec "${join(w.bin, 'gh')}" "$@"\n`);
  chmodSync(join(also, 'gh'), 0o755);
  const found = run(w, 'sh', [script], { env: { PATH: `${also}:${w.env.PATH}` }, cwd: join(root, 'judge-12-codex-r1', 'repo'), timeout: 180_000 });
  const calls = ghCalls(w).map((call) => ghCommand(call.split(' '))).filter(({ words: [noun] }) => noun === 'run');
  return { found, rest: parts.rest, label, sha, ids: listed.map((each) => String(each.databaseId)), calls };
}

/** A block for pull request 12 and card 7, in the reviewer role, at `sha` and `label`, with `changes` over it. */
const ours = (sha, label, changes = {}) => ({ card: '7', pull: '12', head: sha, digest: label, role: 'reviewer', ...changes });

// D29 reason: wiring; the real script the prompt gives runs under sh against the stub gh. Its
// claim depends on no decision Rigger makes: the launchers are the coordinator's tooling, not
// Rigger's code.
//
// The gate runs on card and comment events as well as on pushes, and lists those runs under main's
// commit, so the run to copy is the newest whose printed block carries the dispatched card, pull
// request, role, head and current digest, wherever it falls in the listing (card #1718).
test('the prompt\'s gate-marker script prints the newest block carrying the judge\'s card, pull, role, head and digest, past the first 200 runs', () => {
  const { found, label, sha } = searched('coord-judge-choice-', ({ sha, label }) => [
    gateLog([ours(sha, label, { role: 'architect' })]),
    gateLog([ours(sha, label, { digest: 'f'.repeat(64) })]),
    gateLog([ours(sha, label, { card: '9998' })]),
    gateLog([ours(sha, label, { pull: '9999' })]),
    gateLog([ours(sha, label, { head: 'e'.repeat(40) })]),
    ...Array.from({ length: 200 }, () => gateLog([])),
    gateLog([ours(sha, label, { role: 'architect' }), ours(sha, label)]),
    gateLog([ours(sha, label, { provider: 'claude' })]),
  ]);

  assert.equal(found.status, 0, found.stderr);
  assert.equal(found.stdout, `${markerLines(ours(sha, label)).join('\n')}\n`);
  assert.match(label, /^[0-9a-f]{64}$/);
});

// D29 reason: wiring; the real script the prompt gives runs under sh against the stub gh. Its
// claim depends on no decision Rigger makes: the launchers are the coordinator's tooling, not
// Rigger's code.
test('where no gate run prints a matching block, the prompt\'s script exits 3 printing none', () => {
  const { found, ids, calls } = searched('coord-judge-none-', ({ sha, label }) => [
    gateLog([ours(sha, label, { role: 'architect' })]),
    gateLog([ours(sha, label, { digest: 'f'.repeat(64) })]),
    gateLog([]),
  ]);

  assert.deepEqual([found.status, found.stdout], [3, ''], found.stderr);
  assert.deepEqual(ids.filter((id) => !calls.some(({ words: [, verb, subject] }) => verb === 'view' && subject === id)), [], 'the script declared absence before reading every run');
});

// D29 reason: wiring; the real script the prompt gives runs under sh against the stub gh. Its
// claim depends on no decision Rigger makes: the launchers are the coordinator's tooling, not
// Rigger's code.
test('where a gate run\'s log cannot be read and no other run prints a matching block, the prompt\'s script does not report absence', () => {
  const { found } = searched('coord-judge-unread-', ({ sha, label }) => [null, gateLog([ours(sha, label, { digest: 'f'.repeat(64) })])]);

  assert.deepEqual([found.status, found.stdout], [2, ''], found.stderr);
});

// D29 reason: wiring; the real script the prompt gives runs under sh against the stub gh. Its
// claim depends on no decision Rigger makes: the launchers are the coordinator's tooling, not
// Rigger's code.
//
// The unreadable run may hold the newer matching block, so the older one is not known to be the newest.
test('where a gate run newer than the matching one has a log that cannot be read, the prompt\'s script leaves the search unfinished and prints no block', () => {
  const { found } = searched('coord-judge-unread-newer-', ({ sha, label }) => [gateLog([]), null, gateLog([ours(sha, label)])]);

  assert.deepEqual([found.status, found.stdout], [2, ''], found.stderr);
});

// D29 reason: wiring; the real script the prompt gives runs under sh against the stub gh. Its
// claim depends on no decision Rigger makes: the launchers are the coordinator's tooling, not
// Rigger's code.
test('where only a gate run older than the matching one has a log that cannot be read, the prompt\'s script prints the matching block', () => {
  const { found, sha, label } = searched('coord-judge-unread-older-', ({ sha, label }) => [gateLog([]), gateLog([ours(sha, label)]), null]);

  assert.deepEqual([found.status, found.stdout], [0, `${markerLines(ours(sha, label)).join('\n')}\n`], found.stderr);
});

// D29 reason: wiring; the real script the prompt gives runs under sh against the stub gh. Its
// claim depends on no decision Rigger makes: the launchers are the coordinator's tooling, not
// Rigger's code.
//
// `gh run view <id> --log --json databaseId` prints only `{"databaseId":<id>}`, as `gh` 2.105.0 printed
// for run 49964042253 on 2026-12-17, so a log read that asks for JSON never sees a marker block. It
// printed the same with `--verbose`, `-v` or `--exit-status` before `--json`, and with each of those
// alone it printed the same log as with none.
test('where each gate run\'s log read also asks gh for JSON, the prompt\'s script finds no block in what gh prints, after an option with no value or not', () => {
  const answers = ['', '--verbose', '-v', '--exit-status'].map((option, index) => {
    const runs = ({ sha, label }) => [gateLog([ours(sha, label)])];
    const kept = option && searched(`coord-judge-json-${index}-kept-`, runs, [option]);
    const lost = searched(`coord-judge-json-${index}-`, runs, [option, '--json', 'databaseId'].filter(Boolean));
    const block = kept && kept.found.stdout === `${markerLines(ours(kept.sha, kept.label)).join('\n')}\n`;
    return [option, kept && kept.found.status, block, lost.found.status, lost.found.stdout];
  });

  assert.deepEqual(answers, [
    ['', '', '', 3, ''],
    ['--verbose', 0, true, 3, ''],
    ['-v', 0, true, 3, ''],
    ['--exit-status', 0, true, 3, ''],
  ]);
});

// D29 reason: wiring; the real script the prompt gives runs under sh against the stub gh. Its
// claim depends on no decision Rigger makes: the launchers are the coordinator's tooling, not
// Rigger's code.
//
// A run started by a card or comment event lists main's commit as its own, so no option that
// narrows the runs by commit, branch, event or anything else may stand (card #1718).
test('every gh run list command the prompt gives or its script runs carries no option but -R, --workflow, --limit and --json', () => {
  const { rest, calls } = searched('coord-judge-list-', () => [gateLog([])]);

  const ran = calls.filter(listsRuns);
  assert.notEqual(ran.length, 0, 'the script ran no gh run list');
  const allowed = ['-R', '--workflow', '--limit', '--json'];
  const others = [...ghCommandsIn(rest).filter(listsRuns), ...ran].flatMap(({ options }) => options).filter(([name]) => !allowed.includes(name));
  assert.deepEqual(others, []);
});

/** A maker's clone and its tmp directory, as codex-maker.sh leaves them, and a message file. */
function resumable(w, bare, root) {
  cloneInto(bare, join(root, 'codex-7'));
  mkdirSync(join(root, 'codex-7-tmp'));
  const message = join(w.base, 'message.md');
  writeFileSync(message, 'carry on\n');
  return message;
}

test('codex-resume.sh resumes in codex-<card> under RIGGER_WORKTREE_ROOT and appends to the log under its coordinator-logs', () => {
  const { w, bare, root } = setup('coord-resume-');
  const message = resumable(w, bare, root);
  const result = run(w, launcher('codex-resume.sh'), ['7', 'thread-1', message], { env: { RIGGER_WORKTREE_ROOT: root } });

  assert.ok(existsSync(join(root, 'coordinator-logs')), 'the log directory is RIGGER_WORKTREE_ROOT/coordinator-logs');
  assert.equal(result.status, 0, result.stderr);
  const [call] = codexCalls(w);
  assert.equal(call.cwd, join(root, 'codex-7'));
  assert.equal(call.tmpdir, join(root, 'codex-7-tmp'));
  assert.equal(call.stdin, 'carry on\n');
  assert.ok(existsSync(join(root, 'coordinator-logs', 'codex-7.jsonl')), 'the log is under RIGGER_WORKTREE_ROOT/coordinator-logs');
  assertToolingClean();
});

test('codex-resume.sh appends to the log in CODEX_LOG_DIR where it is set', () => {
  const { w, bare, root, logs } = setup('coord-resume-logdir-');
  const message = resumable(w, bare, root);
  writeFileSync(join(w.stub, 'out-1'), 'resumed\n');
  mkdirSync(logs);
  writeFileSync(join(logs, 'codex-7.jsonl'), 'before\n');
  const result = run(w, launcher('codex-resume.sh'), ['7', 'thread-1', message], { env: { RIGGER_WORKTREE_ROOT: root, CODEX_LOG_DIR: logs } });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(logs, 'codex-7.jsonl'), 'utf8'), 'before\nresumed\n');
  assert.equal(existsSync(join(root, 'coordinator-logs')), false);
  assertToolingClean();
});

/** The stub `codex`'s first answer: a started thread that then hit capacity. */
const AT_CAPACITY = '{"type":"thread.started","thread_id":"thread-9"}\n{"type":"error","message":"Selected model is at capacity"}\n';

/** The resumed session's answer, long enough that the capacity line falls out of the log's last five. */
const RESUMED = ['thread.started', 'turn.started', 'item.started', 'item.completed', 'turn.completed'].map((type) => `{"type":"${type}"}\n`).join('');

/** Runs codex-retry.sh over codex-maker.sh, whose first session hits capacity and whose resume ends it. */
function retryOverMaker(prefix, env, { stubSleep = true, logDir = false, homeRoot = false } = {}) {
  const s = setup(prefix, { stubSleep });
  // At the root the source hard-codes, with the clone made beforehand, the source copy reaches its
  // continue message too, so this test can be pointed at either copy.
  if (homeRoot) s.root = join(s.w.home, 'GitHub', 'rigger-worktrees');
  if (homeRoot) cloneInto(s.bare, join(s.root, 'codex-7'));
  writeFileSync(join(s.w.stub, 'out-1'), AT_CAPACITY);
  writeFileSync(join(s.w.stub, 'out-2'), RESUMED);
  if (logDir) env = { ...env, CODEX_LOG_DIR: s.logs };
  const logs = env.CODEX_LOG_DIR ?? join(s.root, 'coordinator-logs');
  const log = join(logs, 'codex-7.jsonl');
  mkdirSync(logs, { recursive: true });
  const result = run(s.w, launcher('codex-retry.sh'), [log, launcher('codex-maker.sh'), '7', 'rigger-7'], { env: { RIGGER_WORKTREE_ROOT: s.root, RIGGER_REPO_URL: s.bare, ...env } });
  return { ...s, result, log, logs };
}

const CONTINUE = 'Your last turn failed because the model was at capacity. Continue the card from where you stopped, under the same instructions.\n';

test('codex-retry.sh writes its continue message in CODEX_LOG_DIR where it is set, and resumes the maker\'s thread with it', () => {
  const { w, result, logs, root } = retryOverMaker('coord-retry-logdir-', { CODEX_RETRY_WAIT: '0' }, { logDir: true });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(logs, 'codex-7-continue.md'), 'utf8'), CONTINUE);
  const [, resumed] = codexCalls(w);
  assert.deepEqual(resumed.args.slice(0, 3), ['exec', 'resume', '--json']);
  assert.ok(resumed.args.includes('thread-9'));
  assert.equal(resumed.stdin, CONTINUE);
  assert.equal(existsSync(join(root, 'coordinator-logs')), false);
  assertToolingClean();
});

test('codex-retry.sh writes its continue message under RIGGER_WORKTREE_ROOT/coordinator-logs where CODEX_LOG_DIR is unset', () => {
  const { w, result, root } = retryOverMaker('coord-retry-', { CODEX_RETRY_WAIT: '0' }, { homeRoot: true });

  assert.ok(existsSync(join(root, 'coordinator-logs', 'codex-7-continue.md')), 'the continue message is in RIGGER_WORKTREE_ROOT/coordinator-logs');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(root, 'coordinator-logs', 'codex-7-continue.md'), 'utf8'), CONTINUE);
  assert.equal(codexCalls(w).length, 2);
  assertToolingClean();
});

test('codex-retry.sh waits CODEX_RETRY_WAIT seconds between attempts, and 300 where it is unset', () => {
  const zero = retryOverMaker('coord-retry-wait-', { CODEX_RETRY_WAIT: '0' });
  const unset = retryOverMaker('coord-retry-wait-default-', {});

  assert.equal(readFileSync(join(zero.w.stub, 'sleeps'), 'utf8'), '0\n');
  assert.equal(readFileSync(join(unset.w.stub, 'sleeps'), 'utf8'), '300\n');
  assert.match(zero.result.stderr, /^codex-retry: at capacity, retry 1 of 6 in 0 s$/m, 'the message names the wait it takes');
  assert.match(unset.result.stderr, /^codex-retry: at capacity, retry 1 of 6 in 300 s$/m);
  assertToolingClean();
});

test('codex-retry.sh with a wait of 0 and the real sleep runs both attempts and ends', () => {
  const { w, result } = retryOverMaker('coord-retry-real-wait-', { CODEX_RETRY_WAIT: '0' }, { stubSleep: false });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(codexCalls(w).length, 2);
  assertToolingClean();
});

test('codex-retry.sh writes its .pid file beside the <log> argument it is handed', () => {
  const { w, root } = setup('coord-retry-pid-');
  const elsewhere = join(w.base, 'elsewhere');
  mkdirSync(elsewhere);
  const log = join(elsewhere, 'run.jsonl');
  const result = run(w, launcher('codex-retry.sh'), [log, '/usr/bin/true'], { env: { RIGGER_WORKTREE_ROOT: root } });

  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(`${log}.pid`, 'utf8'), /^[0-9]+\n$/);
  assertToolingClean();
});

/** The flags each launcher passes so a Codex command runs in the shell that defines the `gh` function. */
const SNAPSHOT_OFF = ['--disable', 'shell_snapshot', '--disable', 'shell_snapshot_v2'];
const startFiles = (call) => [call.zdotdir, call.bashEnv];
const holdsInOrder = (args, run) => args.some((_, at) => run.every((arg, offset) => args[at + offset] === arg));

// D29 reason: wiring; the real launchers start the stub codex, which records the variables and
// arguments it was handed. Its claim depends on no decision Rigger makes: the launchers are the
// coordinator's tooling, not Rigger's code.
test('codex-maker.sh, codex-judge.sh and codex-resume.sh each start codex with the post check\'s start files and the shell snapshot off', () => {
  const { w, bare, root } = setup('coord-start-files-');
  const message = resumable(w, bare, root);
  const runs = [
    ['codex-maker.sh', ['7', 'rigger-7'], { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare }],
    ['codex-judge.sh', ['12', '7', '1'], { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare }],
    ['codex-resume.sh', ['7', 'thread-1', message], { RIGGER_WORKTREE_ROOT: root }],
  ];
  for (const [name, args, env] of runs) {
    const before = codexCalls(w).length;
    const result = run(w, launcher(name), args, { env });
    assert.equal(result.status, 0, `${name}: ${result.stderr}`);
    const call = codexCalls(w)[before];
    const tools = name === 'codex-resume.sh' ? LAUNCHERS : REAL_TOOLS;
    assert.deepEqual(startFiles(call), [join(tools, 'post-check'), join(tools, 'post-check', 'bash-env.sh')], name);
    assert.ok(holdsInOrder(call.args, SNAPSHOT_OFF), `${name} passes ${SNAPSHOT_OFF.join(' ')}: ${call.args.join(' ')}`);
  }
  assertToolingClean();
});

test('no launcher creates anything under an empty HOME when the configuration names directories outside it', () => {
  const { w, bare, root, logs } = setup('coord-home-', { stubSleep: true });
  const env = { RIGGER_WORKTREE_ROOT: root, RIGGER_REPO_URL: bare, CODEX_LOG_DIR: logs };
  writeFileSync(join(w.stub, 'out-2'), AT_CAPACITY);
  writeFileSync(join(w.stub, 'out-3'), RESUMED);
  const runs = [
    run(w, launcher('codex-maker.sh'), ['7', 'rigger-7'], { env }),
    run(w, launcher('codex-retry.sh'), [join(logs, 'codex-7.jsonl'), launcher('codex-maker.sh'), '7', 'rigger-7'], { env }),
    run(w, launcher('codex-judge.sh'), ['12', '7', '1'], { env }),
  ];
  const message = join(w.base, 'message.md');
  writeFileSync(message, 'carry on\n');
  runs.push(run(w, launcher('codex-resume.sh'), ['7', 'thread-1', message], { env }));

  for (const result of runs) assert.equal(result.status, 0, result.stderr);
  assert.equal(codexCalls(w).length, 5, 'maker, retry\'s maker and its resume, judge, resume');
  assert.deepEqual(readdirSync(w.home), []);
  assertToolingClean();
});

/** The launchers and prompts of one copy, laid out as tools/coordinator/ lays them out. */
const PROMPTS = ['codex-maker-prompt.md', 'codex-judge-prompt.md'];
const NAMES = ['codex-maker.sh', 'codex-judge.sh', 'codex-resume.sh', 'codex-retry.sh'];

function movedCopy(dir) {
  mkdirSync(dir);
  for (const name of ['post-file.sh', 'post-check.mjs']) copyFileSync(launcher(name), join(dir, name));
  cpSync(join(REAL_TOOLS, '..', '..', '.githooks'), join(dir, '..', '..', '.githooks'), { recursive: true });
  for (const name of [...NAMES, ...PROMPTS, 'suite-slot.sh']) copyFileSync(join(LAUNCHERS, name), join(dir, name));
  for (const name of NAMES) chmodSync(join(dir, name), 0o755);
}

/**
 * The rebuilt source copy, launchers and prompts, each checked against the manifest's sha256 first.
 * The comparison below sets aside only the header, the slot line, each prompt's host-private rule
 * with its two marker lines, the test-edit and scope policy bullets, and the prompt lines `placed`
 * names; in the source wrapper line it rewrites caffeinate -i to caffeinate -dims, keeping every
 * other byte in the comparison.
 */
function sourceCopy(dir) {
  mkdirSync(dir);
  for (const name of [...NAMES, ...PROMPTS]) {
    const text = sourceText(name);
    assert.equal(createHash('sha256').update(text).digest('hex'), SOURCE[name].sha256, `${name} is the manifest's`);
    writeFileSync(join(dir, name), text, { mode: NAMES.includes(name) ? 0o755 : 0o644 });
  }
}

/**
 * The prompts' test-edit and scope policy bullets, which `D33` rewrote after the source copy was
 * taken. Each is set aside on both sides with its indented sub-items, so policy wording is no
 * invariant of the launch.
 */
const POLICY = ['- **Grants, in one round:**', '- **Test edits:**', '- **Found test faults:**', "- Keep to the card's scope"];
function withoutPolicy(lines) {
  let inPolicy = false;
  return lines.filter((line) => {
    if (POLICY.some((bullet) => line.startsWith(bullet))) return !(inPolicy = true);
    if (inPolicy && /^\s/.test(line)) return false;
    inPolicy = false;
    return true;
  });
}

/**
 * The judge prompt with the lines card #1439 changed under its "## Post" heading set aside: from
 * "Write the verdict to" to the line that introduces the rest of the verdict, in the source copy
 * and at the head, and the source copy's closing marker paragraph. Each run becomes one token.
 * Card #1527's lines are set aside the same way: each prompt's brief line, the maker's "The PR"
 * bullet with its sub-bullets, its two flake lines that name where a record goes, and the judge's
 * independence bullet, the PR read in its fifth step, and its "Rule on" and "Measure" bullets.
 * Card #1570's acceptance label and the opening sentence's words introducing it are set aside too.
 * The judge's posting instruction after the head confirmation is covered by the round test.
 */
const placed = (text) => text
  .replace(/^(Before you post, confirm `git rev-parse HEAD` is still `[0-9a-f]+`\.) .*$/m, '$1 <post verdict>')
  .replace(/^Write the verdict to `[\s\S]*?^(?:Below that line, give:|After the block's closing fence, give:)$/m, '<marker placement>')
  .replace(/^End the verdict with the gate's marker block for your role\..*\n\n/m, '')
  .replace(/^2\. The (maker|judge) brief: .*$/m, '<$1 brief>')
  .replace(/^- \*\*The PR:\*\* [\s\S]*?(?=^- \*\*Journal:\*\*)/m, '<the PR>\n')
  .replace(/^\*\*A known flake on CI\.\*\* .*$/m, '<CI flake>')
  .replace(/^3\. Proceed if that run is green, .*$/m, '<local flake record>')
  .replace(/^- Stay independent of the other judges\. .*$/m, '<independence>')
  .replace(/^5\. The PR's (?:body and its )?diff:\n {3}- `gh pr view .*$/m, '<PR read>')
  .replace(/^- Rule on every acceptance item, .*$/m, '<rule on evidence>')
  .replace(/^- Measure; don't trust .*$/m, '<measure>')
  .replace(/ and on acceptance revision `[0-9a-f]+`, (?:the first 12 hex digits of the sha256 of the card's body|the acceptance digest a marker carries in its `digest` field)\./, ' and on acceptance revision <the acceptance label>.');

/** What one copy of a launcher handed the stub codex, with that run's own paths named generically. */
/** The arguments without the flags the launchers gained for the post check, which the source copies predate. */
const withoutSnapshotFlags = (args) => args.filter((arg, at) => !(arg === '--disable' && SNAPSHOT_OFF.includes(args[at + 1]))
  && !(SNAPSHOT_OFF.includes(arg) && arg !== '--disable' && args[at - 1] === '--disable'));

function invocation(w, copy, launch) {
  const home = join(w.base, `home-${copy}`);
  const stub = join(w.base, `stub-${copy}`);
  const tools = join(w.base, 'tools', copy);
  mkdirSync(home);
  mkdirSync(stub);
  (copy === 'moved' ? movedCopy : sourceCopy)(tools);
  writeFileSync(join(stub, 'out-1'), AT_CAPACITY);
  writeFileSync(join(stub, 'out-2'), RESUMED);
  const root = join(home, 'GitHub', 'rigger-worktrees');
  launch.prepare(root);
  const env = {
    HOME: home,
    CODEX_STUB_DIR: stub,
    RIGGER_WORKTREE_ROOT: root,
    RIGGER_REPO_URL: 'https://github.com/williacj/rigger.git',
    CODEX_LOG_DIR: launch.logs(root, tools),
    CODEX_RETRY_WAIT: '300',
  };
  mkdirSync(env.CODEX_LOG_DIR, { recursive: true });
  const result = run(w, join(tools, launch.name), launch.args(env.CODEX_LOG_DIR, tools), { env });
  assert.equal(result.status, 0, `${copy} ${launch.name}: ${result.stderr}`);
  const generic = (text) => text.replaceAll(tools, '<TOOLS>').replaceAll(home, '<HOME>');
  const kept = (stdin) => placed(withoutPolicy(withoutHostPrivateRule(stdin.split('\n'))).filter((line) => !line.startsWith('<!-- ABOUTME:') && !line.includes('**Load and the slot:**')).map((line) => copy === 'source' && line.includes('Wrap every suite run') ? line.replaceAll('caffeinate -i', 'caffeinate -dims') : line).join('\n')).replace(/\n*$/, '');
  return codexCalls({ stub }).map((call) => ({
    args: withoutSnapshotFlags(call.args).map(generic),
    cwd: generic(call.cwd),
    tmpdir: generic(call.tmpdir),
    stdin: generic(kept(call.stdin)),
  }));
}

test('each launcher hands the stub codex the invocation its rebuilt source copy hands it, with each variable at the directory the source hard-codes', () => {
  // Each clone exists before the run, so neither copy clones from the forge's URL.
  const maker = (bare) => (root) => cloneInto(bare, join(root, 'codex-7'));
  const coordinatorLogs = (root) => join(root, 'coordinator-tools', 'logs');
  const besideTools = (root, tools) => join(tools, 'logs');
  const launches = [
    { name: 'codex-maker.sh', prepare: maker, logs: coordinatorLogs, args: () => ['7', 'rigger-7'] },
    { name: 'codex-judge.sh', prepare: (bare) => (root) => cloneInto(bare, join(root, 'judge-12-codex-r1', 'repo')), logs: besideTools, args: () => ['12', '7', '1'] },
    {
      name: 'codex-resume.sh',
      prepare: (bare) => (root) => { maker(bare)(root); mkdirSync(join(root, 'codex-7-tmp')); },
      logs: coordinatorLogs,
      args: (logs, tools) => ['7', 'thread-1', join(tools, '..', 'message.md')],
    },
    { name: 'codex-retry.sh', prepare: maker, logs: besideTools, args: (logs, tools) => [join(logs, 'codex-7.jsonl'), join(tools, 'codex-maker.sh'), '7', 'rigger-7'] },
  ];

  for (const launch of launches) {
    const w = world('coord-differential-', { stubSleep: true });
    const { bare, heads } = forge(w, [12]);
    answer(w, { prs: { 12: { head: heads[12], state: 'OPEN', branch: 'rigger-7' } }, issues: { 7: CARD } });
    mkdirSync(join(w.base, 'tools'));
    writeFileSync(join(w.base, 'tools', 'message.md'), 'carry on\n');
    let pin;
    const prepare = (root) => { pin ??= pinGate(w, bare); mkdirSync(root, { recursive: true }); launch.prepare(bare)(root); };
    const moved = invocation(w, 'moved', { ...launch, prepare });
    const source = invocation(w, 'source', { ...launch, prepare });
    assert.ok(moved.length > 0, `${launch.name} reached codex`);
    assert.deepEqual(moved, source, launch.name);
  }
  assertToolingClean();
});

// The `gh` function (card #1487). Repository tooling: no requirement binds what a post may hold.
const SESSION_SHELL = join(LAUNCHERS, 'session-shell.sh');
const T2_ENV = { ZDOTDIR: join(LAUNCHERS, 'post-check'), BASH_ENV: join(LAUNCHERS, 'post-check', 'bash-env.sh') };
const BLOCKED = 'met the Zanzibar Quokka today';
const PASSING = 'a plain comment';

const postBody = '"Café" isn\'t plain.\n\n';
const email = ['someone', 'corp.example.net'].join('@');
const punctuated = "a & b's";
const postFlags = ['-R', 'williacj/rigger', '--body-file', '-'];

function postFixture(body = postBody, directory = 'zanzibar quokka') {
  const p = postWorld('post-script-');
  mkdirSync(join(p.base, directory));
  const file = join(p.base, directory, 'body.md');
  writeFileSync(file, body);
  return { ...p, file };
}

function delivered(args, expected, { directory, body = postBody, env } = {}) {
  const p = postFixture(body, directory);
  const result = run(p, launcher('post-file.sh'), [...args, p.file], { env });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(p.posted().map(({ args, stdin }) => ({ args, stdin })), [
    { args: [...expected, ...postFlags], stdin: body },
  ]);
}

// Host reason: wiring. The shell redirects a real file into the check and stand-in gh.
// This depends on no decision Rigger makes.
test('post-file.sh pr-comment sends the given PR and exact stdin even under a private directory', () => {
  delivered(['pr-comment', '12'], ['pr', 'comment', '12']);
  delivered(['pr-comment', '12'], ['pr', 'comment', '12'], { directory: punctuated });
  delivered(['pr-comment', '91'], ['pr', 'comment', '91'], { body: PASSING });
});

// Host reason: wiring. The issue arguments and body read by the stand-in depend on no decision Rigger makes.
test('post-file.sh issue-comment addresses the issue and preserves the file on stdin', () => {
  delivered(['issue-comment', '7'], ['issue', 'comment', '7']);
  delivered(['issue-comment', '31'], ['issue', 'comment', '31'], { directory: punctuated });
});

// Host reason: wiring. The shell's quoting and gh argument boundaries depend on no decision Rigger makes.
test('post-file.sh pr-create passes the branch and one title argument and targets main', () => {
  delivered(['pr-create', 'rigger-7', 'A title with spaces'],
    ['pr', 'create', '--title', 'A title with spaces', '--head', 'rigger-7', '--base', 'main']);
  delivered(['pr-create', 'rigger-23', "Bob's PR"],
    ['pr', 'create', '--title', "Bob's PR", '--head', 'rigger-23', '--base', 'main'], { directory: punctuated });
});

// Host reason: wiring. The shell must reject malformed input before either executable starts.
// This depends on no decision Rigger makes.
test('post-file.sh rejects invalid arguments and unreadable or empty bodies before the check or gh', () => {
  const p = postFixture();
  const empty = join(p.base, 'empty');
  const unreadable = join(p.base, 'unreadable');
  writeFileSync(empty, '');
  writeFileSync(unreadable, postBody, { mode: 0 });
  // Both the check and the gh stand-in (including its unrecorded version probe) run under node.
  writeFileSync(join(p.base, 'observe.cjs'), "require('node:fs').writeFileSync('started', 'yes');\n");
  p.env.NODE_OPTIONS = '--require=./observe.cjs';
  const invalid = [
    [], ['unknown', '12', p.file], ['pr-comment', '12'], ['pr-comment', '12', p.file, 'extra'],
    ['issue-comment', '7'], ['issue-comment', '7', p.file, 'extra'],
    ['pr-create', 'rigger-7', 'Title'], ['pr-create', 'rigger-7', 'Title', p.file, 'extra'],
    ['pr-create', 'rigger-7', '', p.file],
  ];
  for (const number of ['012', '-1', '1a', '', '0']) {
    invalid.push(['pr-comment', number, p.file], ['issue-comment', number, p.file],
      ['pr-create', `rigger-${number}`, 'Title', p.file]);
  }
  for (const branch of ['7', 'other-7', 'rigger-rigger-7']) invalid.push(['pr-create', branch, 'Title', p.file]);
  for (const file of [join(p.base, 'missing'), p.base, unreadable, empty]) invalid.push(['pr-comment', '12', file]);
  for (const args of invalid) {
    const result = run(p, launcher('post-file.sh'), args);
    assert.equal(result.status, 2, JSON.stringify(args));
    assert.match(result.stderr, /^[^\n]+\n$/);
    assert.equal(existsSync(join(p.base, 'started')), false, JSON.stringify(args));
    assert.deepEqual(p.posted(), []);
  }
});

// Host reason: wiring. Refusal status and stderr must reach the caller under the launcher's
// start files too. This depends on no decision Rigger makes. test/post-check.test.mjs exercises
// the check's own C2 and C5 decisions for each allow-listed command in process.
test('post-file.sh preserves body, title and version refusals without posting, including with Codex start files', () => {
  const pr = ['pr-comment', '12'];
  delivered(pr, ['pr', 'comment', '12'], { env: T2_ENV });
  for (const [args, body, refusal, env] of [
    [pr, email, /refused: C2/],
    [pr, BLOCKED, /refused: C5/],
    [pr, BLOCKED, /refused: C5/, T2_ENV],
    [['issue-comment', '7'], email, /refused: C2/],
    [['pr-create', 'rigger-7', 'Title'], BLOCKED, /refused: C5/],
    [['pr-create', 'rigger-7', BLOCKED], PASSING, /refused: C5/],
    [pr, PASSING, /refused: gh reports version 2\.104\.0, and the check needs/, { GH_STANDIN_VERSION: '2.104.0' }],
  ]) {
    const p = postFixture(body);
    const result = run(p, launcher('post-file.sh'), [...args, p.file], { env });
    assert.deepEqual(p.posted(), []);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, refusal);
  }
});

/** Exercise both the supplied tools and a link to a copy with replacement syntax in its paths. */
function* postingPrompts(prefix, name, args, extra) {
  const { w, bare, root } = setup(prefix);
  // Command substitution can strip a directory's trailing newline. Replacement text can
  // also contain a literal prompt token, which must survive the same substitution.
  for (const special of ['', 'A&B', 'A&B | C\\D @POST@\n']) {
    let dir = LAUNCHERS;
    if (special) {
      const copy = join(w.base, 'tools', special);
      mkdirSync(dirname(copy), { recursive: true });
      movedCopy(copy);
      dir = join(w.base, `linked-${special}`);
      symlinkSync(copy, dir);
    }
    const workRoot = join(root, special);
    const env = { RIGGER_WORKTREE_ROOT: workRoot, RIGGER_REPO_URL: bare, ...extra };
    const result = run(w, join(dir, name), args, { env });
    assert.equal(result.status, 0, result.stderr);
    const call = codexCalls(w).at(-1);
    const tools = realpathSync.native(dir);
    assert.deepEqual(startFiles(call), [join(tools, 'post-check'), join(tools, 'post-check', 'bash-env.sh')]);
    yield { prompt: call.stdin, tools, root: workRoot };
  }
}

// Host reason: wiring. The judge launcher fills the round's paths on codex stdin.
// This depends on no decision Rigger makes.
test('codex-judge.sh names post-file.sh with the PR and the current round verdict', () => {
  for (const { prompt, tools, root } of postingPrompts('coord-judge-post-', 'codex-judge.sh', ['12', '7', '3'], { JUDGE_ROLE: 'reviewer' })) {
    const base = join(root, 'judge-12-codex-r3');
    const verdict = join(base, 'verdict-12-codex-reviewer-r3.md');
    assert.ok(prompt.includes(`${tools}/post-file.sh pr-comment 12 ${verdict}`));
    assert.equal(prompt.includes('gh pr comment'), false);
    assert.ok(prompt.includes(`${tools}/suite-slot.sh 12-reviewer-r3 -- `));
    assert.ok(prompt.includes(`TMPDIR=${join(base, 'tmp')}`));
  }
});

// Host reason: wiring. The maker launcher's rendered posting commands depend on no decision Rigger makes.
test('codex-maker.sh names post-file.sh for its branch and card without direct gh posting instructions', () => {
  for (const { prompt, tools, root } of postingPrompts('coord-maker-post-', 'codex-maker.sh', ['7', 'rigger-7'])) {
    const post = join(tools, 'post-file.sh');
    assert.ok(prompt.includes(`${post} pr-create rigger-7 `));
    assert.ok(prompt.includes(`${post} issue-comment 7 `));
    assert.equal(prompt.includes('gh pr create'), false);
    assert.equal(prompt.includes('--body-file <'), false);
    assert.ok(prompt.includes(`${tools}/suite-slot.sh 7-maker -- `));
    assert.ok(prompt.includes(`TMPDIR=${join(root, 'codex-7-tmp')}`));
  }
});

/** Runs a command as a Claude Code session does: the env file's text, then the command, in shell. */
function asT1(p, shell, command) {
  const script = `${readFileSync(SESSION_SHELL, 'utf8')}\neval "$POST_TEST_COMMAND"\n`;
  return spawnSync(shell, ['-c', script], {
    env: { ...p.env, CLAUDE_ENV_FILE: SESSION_SHELL, POST_TEST_COMMAND: command }, encoding: 'utf8', timeout: 60_000,
  });
}

/**
 * Runs a command as a Codex session's shell does, under flags, with T2's start files named. Its
 * standard input is /dev/null: macOS bash 3.2 on a socket, which is what node gives a child for a
 * pipe, takes itself to be run by a remote shell daemon, reads ~/.bashrc and skips BASH_ENV.
 */
function asT2(p, shell, flag, command) {
  return spawnSync(shell, [flag, command], {
    env: { ...p.env, ...T2_ENV }, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 60_000,
  });
}

const T1_FORMS = (text) => [
  `gh issue comment 1 --body '${text}'`,
  `printf x | gh issue comment 1 --body '${text}'`,
  `v=$(gh issue comment 1 --body '${text}'); printf '%s' "$v"`,
  `(gh issue comment 1 --body '${text}')`,
  `for n in 1; do gh issue comment "$n" --body '${text}'; done`,
  `gh issue comment 1 --body '${text}' & wait`,
  `gh issue comment 1 --body-file - <<'END'\n${text}\nEND`,
  `VAR=x gh issue comment 1 --body '${text}'`,
];

// D29 reason: wiring; a real zsh and bash read the function as T1's file gives it and run each
// form through it to the stand-in gh. Its claim depends on no decision Rigger makes. The check's
// own decision for a post is proved in process by test/post-check.test.mjs, "for each allow-listed
// command and gh api row, text in a cell C1, C2, C3 or C5 refuses, at each place it carries text, is refused".
test('by T1, in zsh and bash, each form of a post holding a list entry reaches no gh, and each passing one reaches it unchanged', () => {
  for (const shell of ['zsh', 'bash']) {
    for (const [blocked, passing] of T1_FORMS(BLOCKED).map((form, at) => [form, T1_FORMS(PASSING)[at]])) {
      const p = postWorld('post-t1-');
      const refused = asT1(p, shell, blocked);
      assert.deepEqual(p.posted(), [], `${shell}: ${blocked}`);
      assert.match(refused.stderr, /refused: C5/, `${shell}: ${blocked}`);
      asT1(p, shell, passing);
      const [call] = p.posted();
      assert.ok(call, `${shell}: ${passing} reached gh`);
      const sent = call.args.includes('-') ? call.stdin : call.args.at(-1);
      assert.equal(sent.trim(), PASSING, `${shell}: ${passing}`);
      assert.deepEqual(call.args.slice(0, 3), ['issue', 'comment', '1']);
    }
  }
});

// D29 reason: OS behaviour; which start files zsh and bash read under -c and -lc, and the PATH a
// home profile and path_helper leave, belong to the shells and the host. Its claim depends on no
// decision Rigger makes; the check's own decision is proved by test/post-check.test.mjs, as above.
test('by T2, under zsh -c, zsh -lc, bash -c and bash -lc, a post holding a list entry reaches no gh, with a home profile that puts another gh first', () => {
  for (const [shell, flag] of [['zsh', '-c'], ['zsh', '-lc'], ['bash', '-c'], ['bash', '-lc']]) {
    const p = postWorld('post-t2-');
    const other = join(p.base, 'other');
    mkdirSync(other);
    copyFileSync(join(p.bin, 'gh'), join(other, 'gh'));
    chmodSync(join(other, 'gh'), 0o755);
    for (const profile of ['.zshenv', '.zprofile', '.zshrc', '.zlogin', '.bash_profile', '.profile', '.bashrc']) {
      writeFileSync(join(p.home, profile), `PATH="${other}:$PATH"\n`);
    }
    const refused = asT2(p, shell, flag, `gh issue comment 1 --body '${BLOCKED}'`);
    assert.deepEqual(p.posted(), [], `${shell} ${flag}`);
    assert.match(refused.stderr, /refused: C5/, `${shell} ${flag}`);
    asT2(p, shell, flag, `gh issue comment 1 --body '${PASSING}'`);
    assert.deepEqual(p.posted().map(({ args }) => args), [['issue', 'comment', '1', '--body', PASSING]], `${shell} ${flag}`);
  }
});

// D29 reason: OS behaviour; what a child process and a nested shell inherit from the session's
// shell is the host's. Its claim depends on no decision Rigger makes.
test('a node child and a nested shell started from a T1 or a T2 shell hold no variable naming the function\'s files, and their gh is not the function', () => {
  const probe = `node -e 'for (const k of ["CLAUDE_ENV_FILE","ZDOTDIR","BASH_ENV"]) console.log(k + "=" + (process.env[k] ?? ""))'; `
    + `zsh -c 'echo "nested=$CLAUDE_ENV_FILE$ZDOTDIR$BASH_ENV"; whence -w gh'; bash -c 'type -t gh || echo none'`;
  const p = postWorld('post-t5-');
  for (const result of [asT1(p, 'zsh', probe), asT1(p, 'bash', probe), asT2(p, 'zsh', '-c', probe), asT2(p, 'bash', '-c', probe)]) {
    assert.equal(result.status, 0, result.stderr);
    const lines = result.stdout.trim().split('\n');
    assert.deepEqual(lines.slice(0, 4), ['CLAUDE_ENV_FILE=', 'ZDOTDIR=', 'BASH_ENV=', 'nested='], result.stdout);
    assert.equal(lines[4], `gh: command`, result.stdout);
    assert.equal(lines[5], 'file', result.stdout);
  }
});

// D29 reason: wiring; the function, the check's process and the stand-in gh pass a real file and a
// process substitution between them. Its claim depends on no decision Rigger makes. That the bytes
// handed on are the bytes read is proved in process by test/post-check.test.mjs, "the bytes handed to the real gh are
// the bytes the check read, even where the source changes after the read".
test('a body file is sent as the bytes the check read, even where the file changes after the read, and a file written by the posting command is checked', () => {
  const p = postWorld('post-file-');
  const body = join(p.base, 'body.md');
  // The file reads once as passing text and then as a list entry: a gh that re-read it would post the entry.
  const once = `gh issue comment 1 --body-file <(printf '${PASSING}'; printf '${BLOCKED}' > '${body}') `;
  asT1(p, 'bash', `printf '%s' '${PASSING}' > '${body}' && gh issue comment 12 --body-file '${body}'`);
  asT1(p, 'bash', `printf '%s' '${BLOCKED}' > '${body}' && gh issue comment 12 --body-file '${body}'`);
  asT1(p, 'zsh', once);
  const calls = p.posted();
  assert.equal(calls.length, 2, JSON.stringify(calls));
  assert.deepEqual(calls[0].args.slice(0, 4), ['issue', 'comment', '12', '--body-file']);
  assert.deepEqual(Object.values(calls[0].files), [PASSING]);
  assert.notEqual(calls[1].args[4], body);
  assert.deepEqual(Object.values(calls[1].files), [PASSING]);
});

// D29 reason: wiring; a real bash runs the command a role is given through the function to the
// stand-in gh. Its claim depends on no decision Rigger makes; the row the command falls in is
// proved by test/post-check.test.mjs, "a body file is G3 with its file as the part, and standard
// input named by a flag is G4".
test('the escalation command a role is given is sent with its passing content unchanged', () => {
  const p = postWorld('post-escalation-');
  writeFileSync(join(p.base, '.rigger-escalation.md'), `${PASSING}\n`);
  const result = spawnSync('bash', ['-c', `cd '${p.base}' && ${readFileSync(SESSION_SHELL, 'utf8')}\ngh issue comment 12 --body-file .rigger-escalation.md`], {
    env: { ...p.env, CLAUDE_ENV_FILE: SESSION_SHELL }, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const [call] = p.posted();
  assert.deepEqual(call.args.slice(0, 4), ['issue', 'comment', '12', '--body-file']);
  assert.deepEqual(Object.values(call.files), [`${PASSING}\n`]);
});

// D29 reason: wiring; the function starts the check's process, which must exit without starting
// the stand-in gh. Its claim depends on no decision Rigger makes.
test('where the check fails, no gh starts', () => {
  const p = postWorld('post-fails-');
  const result = asT1(p, 'bash', `gh issue comment 1 --body-file '${join(p.base, 'no-such-file.md')}'`);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /refused: the post could not be checked/);
  assert.deepEqual(p.posted(), []);
});

// D29 reason: OS behaviour; the error a failed start reports is the host's. Its claim depends on
// no decision Rigger makes.
test('where the real gh cannot start, the refusal holds no list entry and says so', () => {
  const p = postWorld('post-no-gh-');
  writeFileSync(join(p.home, '.config', 'rigger', 'private-list'), 'enoent\ncould not start\n');
  const nodeOnly = join(p.base, 'node-only');
  mkdirSync(nodeOnly);
  symlinkSync(process.execPath, join(nodeOnly, 'node'));
  p.env.PATH = `${nodeOnly}:/usr/bin:/bin`;
  const result = asT1(p, 'bash', `gh issue comment 1 --body '${PASSING}'`);
  assert.notEqual(result.status, 0);
  for (const line of result.stderr.trim().split('\n')) assert.doesNotMatch(line.toLowerCase(), /enoent|could not start/, result.stderr);
  assert.match(result.stderr.replaceAll('\n', ''), /gh could not start/);
  assert.deepEqual(p.posted(), []);
});

/** The installed gh: the first on the suite's PATH that is not the suite's refusing one. */
function installedGh() {
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const candidate = join(dir, 'gh');
    if (!dir || dir.includes('rigger-refusing-gh') || !existsSync(candidate)) continue;
    return realpathSync(candidate);
  }
  return undefined;
}

/** A command's flags as `gh <command> --help` lists them, spelt as the check's table spells them. */
function helpFlags(help, { listing = false } = {}) {
  const flags = [];
  for (const line of help.split('\n')) {
    if (/^(FLAGS|INHERITED FLAGS)$/.test(line)) { listing = true; continue; }
    if (/^[A-Z][A-Z ]+$/.test(line)) { listing = false; continue; }
    const flag = listing && /^\s+(?:-(\S), )?--([\w-]+)(\[=true\|false\])?(\s+\S)?/.exec(line);
    if (flag) flags.push(`${flag[2]}${flag[1] ? `/${flag[1]}` : ''}${!flag[3] && flag[4] ? '=' : ''}`);
  }
  return flags.sort().join(' ');
}

// D29 reason: wiring; the installed gh is the authority on its own commands and flags (D16 rule
// 2). It is asked only for its version and its help, which reach no forge, under a HOME and a
// GH_CONFIG_DIR the test made, holding no sign-in. Its claim depends on no decision Rigger makes.
test('the installed gh 2.105.0 answers the check\'s table of commands and flags, and has every flag the allow-list names', (t) => {
  const gh = installedGh();
  const home = postWorld('post-authority-').home;
  const env = { PATH: '/usr/bin:/bin', HOME: home, GH_CONFIG_DIR: join(home, 'gh'), GH_NO_UPDATE_NOTIFIER: '1', NO_COLOR: '1' };
  const ask = (...args) => spawnSync(gh, args, { env, encoding: 'utf8', timeout: 60_000 });
  const version = gh && ask('--version');
  if (!version || !version.stdout.startsWith('gh version 2.105.0 ')) {
    t.skip(`the check knows gh 2.105.0, and this host's gh is ${version ? version.stdout.split('\n')[0] : 'absent'}`);
    return;
  }
  const reference = ask('help', 'reference');
  assert.equal(reference.status, 0, reference.stderr);
  // A command is a heading no other extends, or one that runs with flags and no subcommand of its
  // own, as `gh codespace ports [flags]` does. A group, such as `gh pr <command>`, is not one, and
  // nor is an alias, which a user can redefine: gh lists its own, such as `co`, under `alias list`.
  const aliases = ask('alias', 'list');
  assert.equal(aliases.status, 0, aliases.stderr);
  const aliased = new Set(aliases.stdout.split('\n').filter(Boolean).map((line) => line.split(':')[0]));
  assert.ok(aliased.size > 0, aliases.stdout);
  const headings = referenceHeadings(reference.stdout);
  const commands = headings.filter(({ command, line }) => !aliased.has(command)
    && (!headings.some((other) => other.command.startsWith(`${command} `)) || (/\[flags\]/.test(line) && !/<command>/.test(line))))
    .map(({ command }) => command);
  assert.deepEqual(Object.keys(COMMANDS).sort(), [...new Set(commands)].sort());
  for (const [command, flags] of Object.entries(COMMANDS)) {
    const help = ask(...command.split(' '), '--help');
    // `gh extension exec --help` asks for a sign-in, which this HOME holds none of, so its
    // reference section, which lists flags as its help does, answers for it.
    const at = headings.findIndex((heading) => heading.command === command);
    const section = reference.stdout.split(headings[at].line)[1].split(headings[at + 1]?.line ?? '\0')[0];
    const listed = help.status === 0 ? helpFlags(help.stdout) : helpFlags(section, { listing: true });
    assert.equal(flags.split(' ').filter(Boolean).sort().join(' '), listed, command);
  }
  // Every flag the allow-list names, and `--repo` where its command has one, is a flag gh answers.
  for (const [command, { flags }] of Object.entries(ALLOW)) {
    const help = helpFlags(ask(...command.split(' '), '--help').stdout).split(' ').map((spec) => spec.replace(/=$/, '').split('/')[0]);
    for (const long of flags) assert.ok(help.includes(long), `${command} --${long}`);
  }
});

// D29 reason: wiring; the check's process starts the stand-in gh, whose environment shows what the
// check handed it. Its claim depends on no decision Rigger makes.
test('every gh the check starts has GH_PROMPT_DISABLED=1, a read and a post alike', () => {
  const p = postWorld('post-prompts-');
  for (const command of [`gh issue list`, `gh issue comment 12 --body '${PASSING}'`]) asT1(p, 'bash', command);
  assert.deepEqual(p.posted().map(({ args, prompts }) => [args[1], prompts]), [['list', '1'], ['comment', '1']]);
});

// D29 reason: wiring; the check asks the gh it would start for its version, here a stand-in that
// reports another. Its claim depends on no decision Rigger makes.
test('with a gh that reports another version, a post sends nothing and says which versions, and a read still runs', () => {
  const p = postWorld('post-version-');
  p.env.GH_STANDIN_VERSION = '2.106.0';
  const refused = asT1(p, 'bash', `gh issue comment 12 --body x`);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, new RegExp(`version 2\\.106\\.0, and the check needs ${GH_VERSION.replaceAll('.', '\\.')}`));
  assert.deepEqual(p.posted(), []);
  asT1(p, 'bash', 'gh issue list');
  assert.deepEqual(p.posted().map(({ args }) => args), [['issue', 'list']]);
});

// D29 reason: wiring; gh fills `{branch}` from the repository a real git holds, here one whose
// current branch's name holds a list entry. Its claim depends on no decision Rigger makes; the
// decision is proved in process by test/post-check.test.mjs, "an allow-listed gh api command
// holding a placeholder gh fills from the local repository is G6".
test('a gh api post whose field holds {branch}, in a repository whose branch name holds a list entry, reaches no gh', () => {
  const p = postWorld('post-branch-');
  // A branch name holds no space, so this list's entry is one a branch name can hold.
  writeFileSync(join(p.home, '.config', 'rigger', 'private-list'), 'zanzibar-quokka\n');
  const repo = repositoryAt(join(p.base, 'repo'));
  gitIn(repo, 'checkout', '-q', '-b', 'zanzibar-quokka-notes');
  const result = asT1(p, 'bash', `cd '${repo}' && gh api repos/o/r/issues/1/comments -F 'body=on {branch}'`);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /refused: G6/);
  assert.deepEqual(p.posted(), []);
});

const MINI = launcher('mini.sh');
const VARIABLE = 'RIGGER_SECOND_HOST';
const DESTINATION = 'mini.fixture.invalid';

/** A world with a fixture second host, and a `mini` that runs mini.sh against it. */
function miniSetup(prefix, options) {
  const w = world(prefix);
  const host = secondHost(w, options);
  let unreached = 0;
  const initial = mainState(host);
  /** Asserts the main checkout's HEAD and status are those it had before the case began. */
  const mainUnchanged = (label) => assert.deepEqual(mainState(host), initial, `${label} changed the main checkout`);
  const mini = (args, env = {}, options = {}) => {
    const destination = Object.hasOwn(options, 'destination') ? options.destination : DESTINATION;
    const sent = host.sshCalls().length;
    const result = run(w, MINI, args, { env: { [VARIABLE]: destination, ...env } });
    return checked(args, destination, sent, result);
  };
  /**
   * Starts mini.sh with `args` and returns at once: its pid, and its result, checked as `mini`
   * checks it, once it has exited and its output has closed.
   */
  const start = (args) => {
    const sent = host.sshCalls().length;
    const child = spawn(MINI, args, { env: { ...w.env, [VARIABLE]: DESTINATION }, cwd: w.base, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = { stdout: '', stderr: '' };
    child.stdout.setEncoding('utf8').on('data', (text) => { out.stdout += text; });
    child.stderr.setEncoding('utf8').on('data', (text) => { out.stderr += text; });
    const result = new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', (status) => {
        try { resolve(checked(args, DESTINATION, sent, { status, ...out })); } catch (error) { reject(error); }
      });
    });
    return { pid: child.pid, result };
  };
  /** Asserts what every call of mini.sh must leave on the second host, and returns its `result`. */
  const checked = (args, destination, sent, result) => {
    if (host.unreached) unreached += host.sshCalls().length - sent;
    mainUnchanged(`mini.sh ${args.join(' ')}`);
    for (const call of host.sshCalls().slice(sent)) assert.equal(call[0], destination, `an ssh call's destination: ${JSON.stringify(call)}`);
    for (const call of host.gitCalls()) assertAllowedGit(call);
    for (const call of host.shellCalls()) assert.match(call, /^-l -c /, `a remote step started without the login option: ${call}`);
    assert.equal(host.shellCalls().length, host.sshCalls().length - unreached, 'each ssh call that reached the second host ran under its login shell');
    return result;
  };
  const worktree = join(host.home, 'GitHub', 'rigger-worktrees', '12-engineer-mini');
  return { w, host, mini, start, worktree, mainUnchanged };
}

/** The git subcommands mini.sh may send the second host, each with what it must carry. */
const ALLOWED_GIT = {
  fetch: [], 'worktree add': [], 'worktree remove': [], 'worktree list': [], reset: ['--hard'],
  config: ['--get'], status: [], 'rev-parse': [], diff: [], log: [], show: [], 'ls-remote': [],
};

/**
 * Asserts one recorded git call, as its argument vector, is one the card allows: no `-c` before
 * the subcommand, whose operand `-C` takes is skipped, an allowed subcommand, and none of the
 * barred arguments anywhere.
 */
function assertAllowedGit(argv) {
  const call = JSON.stringify(argv);
  let at = 0;
  while (argv[at]?.startsWith('-')) {
    assert.ok(argv[at] !== '-c' && !argv[at].startsWith('-c'), `git call ${call}: -c before the subcommand`);
    at += argv[at] === '-C' ? 2 : 1;
  }
  const subcommand = argv[at] === 'worktree' ? `worktree ${argv[at + 1]}` : argv[at];
  assert.ok(Object.hasOwn(ALLOWED_GIT, subcommand), `git call ${call}: subcommand ${subcommand} is not allowed`);
  for (const needed of ALLOWED_GIT[subcommand]) assert.ok(argv.slice(at).includes(needed), `git call ${call} carries ${needed}`);
  for (const barred of ['--no-verify', '--force', '-f', '-D']) assert.ok(!argv.includes(barred), `git call ${call} carries ${barred}`);
}

/** The mini worktree's HEAD, and whether it is detached. */
const headOf = (worktree) => gitIn(worktree, 'rev-parse', 'HEAD').trim();
const detached = (worktree) => spawnSync('git', ['-C', worktree, 'symbolic-ref', '-q', 'HEAD'], { env: gitEnvironment() }).status === 1;

/** The second host's suite-slot directory. */
const slotDir = (host) => join(host.home, 'GitHub', 'rigger-worktrees', 'suite-slot');
const slotLog = (host) => (existsSync(join(slotDir(host), 'suite-slot.log')) ? readFileSync(join(slotDir(host), 'suite-slot.log'), 'utf8') : '');
const ends = (host, label) => slotLog(host).split('\n').filter((line) => line.includes(` event=end label=${label} `)).length;

/** Makes the mini worktree for card 12, asserting it was made. */
function made({ mini, worktree }) {
  const result = mini(['worktree', '12']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(existsSync(worktree));
  return worktree;
}

/** The main checkout's HEAD and porcelain status. */
const mainState = (host) => ({
  head: gitIn(host.repo, 'rev-parse', 'HEAD'),
  status: gitIn(host.repo, 'status', '--porcelain'),
});

/**
 * Asserts what the card's "Terms" gives a test to prove of a refusal: exit 2, stderr one non-empty
 * line, that line naming `rejected`, and no ssh call. A text is named by the line holding it
 * literally, anywhere after the script's own `mini.sh` prefix, which holds `sh` whatever was
 * refused; a whole command, given as its arguments, by the line holding any one of them.
 * `rejected` is null where an argument is missing, so there is nothing to name. The reason is for a
 * judge to read in mini.sh, so nothing here checks it.
 */
function assertRefused(host, result, rejected, label) {
  const got = `${label}: got ${JSON.stringify(result.stderr)}`;
  assert.equal(result.status, 2, `${got}: exit status`);
  assert.match(result.stderr, /^[^\n]*\S[^\n]*\n$/, `${got}: one non-empty line on stderr`);
  const message = result.stderr.replace(/^mini\.sh/, '');
  if (rejected !== null) assert.ok([rejected].flat().some((text) => message.includes(text)), `${got}: names ${[rejected].flat().join(' or ')}`);
  assert.deepEqual(host.sshCalls(), [], `${label}: no ssh call`);
}

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh refuses worktree 12 when the variable naming the second host is unset, empty or not a host', () => {
  const { host, mini } = miniSetup('coord-mini-host-');
  for (const value of [undefined, '', '-oProxyCommand=id', 'a b', 'host;id', '-z@mini.fixture.invalid', 'host\nid']) {
    const result = mini(['worktree', '12'], {}, { destination: value });
    assertRefused(host, result, VARIABLE, `value ${JSON.stringify(value)}`);
  }
});

// Host reason: wiring; the ssh stand-in's argument order depends on no decision Rigger makes.
test('mini.sh hands ssh a user@host value of the variable as the destination', () => {
  const { host, mini } = miniSetup('coord-mini-user-');
  const destination = 'fixture-user@mini.fixture.invalid';
  const result = mini(['remove', '12'], {}, { destination });
  assert.notEqual(result.status, 2, result.stderr);
  assert.deepEqual(host.sshCalls().map((call) => call[0]), [destination]);
});

/** Two valid host values for a variable that lists several second hosts. */
const FIRST = 'first.fixture.invalid';
const SECOND = 'second.fixture.invalid';

const slotScript = host => join(host.repo, 'tools', 'coordinator', 'suite-slot.sh');

/** Run pick with the listed destinations, checking each ssh destination in order. */
function pick(w, host, listed, winner, skipped = []) {
  const before = host.sshCalls().length;
  const result = run(w, MINI, ['pick'], { env: { [VARIABLE]: listed.join(' ') } });
  assert.equal(result.status, winner ? 0 : 3, result.stderr);
  assert.equal(result.stdout, winner ? `${winner}\n` : '');
  const calls = host.sshCalls().slice(before);
  assert.deepEqual(calls.map(([destination]) => destination), listed);
  const lines = result.stderr.split('\n');
  assert.equal(lines.pop(), '');
  assert.equal(lines.length, skipped.length, result.stderr);
  const messages = skipped.map(name => {
    const matching = lines.filter(line => line.includes(name));
    assert.equal(matching.length, 1, result.stderr);
    // Whatever its wording or order, a reason leaves a letter or digit beside the fixed words.
    assert.match(matching[0].replaceAll(name, '').replace(/^mini\.sh|\bskipping\b/g, ''), /[\p{L}\p{N}]/u, `no reason in ${matching[0]}`);
    return matching[0].replaceAll(name, '');
  });
  return { commands: calls.map(call => call.slice(1)), messages };
}

/** suite-slot.sh writes a pid in each lock and ticket. This test process stays live through pick. */
function occupy(host, holder, waiters) {
  const slot = slotDir(host);
  mkdirSync(join(slot, 'queue'), { recursive: true });
  const live = `pid=${process.pid}\n`;
  if (holder) writeFileSync(join(slot, 'lock'), live);
  for (let i = 1; i <= waiters; i++) writeFileSync(join(slot, 'queue', String(i)), live);
}

// Host reason: wiring; the login shell and suite slot under ssh depend on no decision Rigger makes.
test('mini.sh pick queries each login shell once with a fixed command and prefers fewer holders plus waiters', () => {
  const w = world('coord-mini-busy-');
  const first = secondHost(w, { destination: FIRST });
  const second = secondHost(w, { destination: SECOND, loadCommand: 'echo 10' });
  occupy(first, true, 2);
  const { commands } = pick(w, first, [FIRST, SECOND], SECOND);
  for (const host of [first, second]) {
    assert.equal(host.shellCalls().length, 1);
    assert.match(host.shellCalls()[0], /^-l -c /);
  }
  const { commands: [single] } = pick(w, first, [SECOND], SECOND);
  assert.deepEqual(commands, [single, single]);
  for (const name of [FIRST, SECOND]) assert.ok(!single.join(' ').includes(name));
  occupy(second, true, 0);
  pick(w, first, [FIRST, SECOND], SECOND);
  rmSync(dirname(slotDir(first)), { recursive: true });
  pick(w, first, [SECOND, FIRST], FIRST);
  assert.ok(!existsSync(dirname(slotDir(first))));
});

// Host reason: wiring; the slot's load reading over ssh depends on no decision Rigger makes.
test('mini.sh pick breaks equal slot counts by numeric load and then list order', () => {
  const w = world('coord-mini-tie-');
  const first = secondHost(w, { destination: FIRST, loadCommand: 'echo 9.5' });
  const second = secondHost(w, { destination: SECOND, loadCommand: 'echo 2.0' });
  const third = secondHost(w, { destination: DESTINATION, loadCommand: 'echo 2' });
  const high = 'high.fixture.invalid';
  occupy(secondHost(w, { destination: high, loadCommand: 'echo 10' }), true, 0);
  occupy(first, false, 1);
  occupy(second, true, 0);
  occupy(third, true, 0);
  pick(w, first, [FIRST, SECOND], SECOND);
  pick(w, first, [high, FIRST], FIRST);
  pick(w, first, [SECOND, DESTINATION], SECOND);
  pick(w, first, [DESTINATION, SECOND], DESTINATION);
});

// Host reason: wiring; ssh and remote command exit statuses depend on no decision Rigger makes.
test('mini.sh pick skips failed probes even with plausible output and exits 3 when none answer', () => {
  const w = world('coord-mini-failed-');
  const first = secondHost(w, { destination: FIRST });
  const second = secondHost(w, { destination: SECOND });
  const third = secondHost(w, { destination: DESTINATION, loadCommand: 'false' });
  // Fault injection against suite-slot.sh --status, including a complete line before failure.
  writeFileSync(slotScript(first), '#!/bin/sh\necho "holder=0 waiters=0 load=0"\nexit 1\n');
  chmodSync(slotScript(second), 0o644);
  pick(w, first, [SECOND], null, [SECOND]);
  rmSync(slotScript(second));
  const good = 'fixture-user@ready.fixture.invalid';
  secondHost(w, { destination: good });
  const { messages: [failed, missing] } = pick(w, first, [FIRST, SECOND, good], good, [FIRST, SECOND]);
  assert.notEqual(failed, missing, 'without host names the messages must distinguish exit 1 from a missing script');
  pick(w, first, [DESTINATION, good], good, [DESTINATION]);
  third.unreachable();
  pick(w, first, [DESTINATION, good], good, [DESTINATION]);
  first.unreachable();
  pick(w, first, [FIRST, DESTINATION], null, [FIRST, DESTINATION]);
});

// Host reason: wiring; the slot's stdout over ssh depends on no decision Rigger makes.
test('mini.sh pick rejects malformed or extra status lines and reports every unusable answer', () => {
  const w = world('coord-mini-parse-');
  const first = secondHost(w, { destination: FIRST });
  const second = secondHost(w, { destination: SECOND });
  secondHost(w, { destination: DESTINATION });
  // Let printf emit the damaged bytes on stdout, including NULs a shell variable cannot hold.
  const corrupt = (host, line) => writeFileSync(slotScript(host),
    `#!/bin/sh\nprintf '%b\\n' '${line}'\n`);
  for (const [left, right] of [
    ['holder=0 waiters=0 load=0.1.2', 'holder=0 waiters=0 load=0\n'],
    ['holder=0 waiters=0 load=0\\000.1', 'hol\\000der=0 waiters=0 load=1'],
  ]) {
    corrupt(first, left);
    corrupt(second, right);
    pick(w, first, [FIRST, DESTINATION], DESTINATION, [FIRST]);
    pick(w, first, [SECOND, DESTINATION], DESTINATION, [SECOND]);
    pick(w, first, [FIRST, SECOND], null, [FIRST, SECOND]);
  }
});

/** Makes a host answer `line`, in the form the header of suite-slot.sh gives for --status. */
const answers = (host, line) => writeFileSync(slotScript(host), `#!/bin/sh\necho '${line}'\n`);

// Host reason: wiring; the slot's stdout over ssh depends on no decision Rigger makes.
test('mini.sh pick takes the host with the fewest jobs to finish before a new one starts, then the fewest jobs, then the lowest load', () => {
  const w = world('coord-mini-slots-');
  const winner = secondHost(w, { destination: FIRST });
  const loser = secondHost(w, { destination: SECOND });
  const picks = () => [[FIRST, SECOND], [SECOND, FIRST]].forEach(listed => pick(w, winner, listed, FIRST));
  // The first row again, answered by suite-slot.sh itself.
  occupy(winner, true, 0);
  occupy(loser, true, 0);
  writeFileSync(join(slotDir(winner), 'slots'), '2\n');
  picks();
  for (const [picked, over] of [
    ['holder=1 waiters=0 load=1 slots=2', 'holder=1 waiters=0 load=1'],
    ['holder=0 waiters=0 load=1', 'holder=1 waiters=0 load=1 slots=2'],
    ['holder=1 waiters=0 load=1', 'holder=2 waiters=1 load=1 slots=2'],
    ['holder=2 waiters=0 load=1 slots=2', 'holder=1 waiters=1 load=1'],
    ['holder=0 waiters=0 load=1', 'holder=0 waiters=0 load=2 slots=2'],
  ]) {
    answers(winner, picked);
    answers(loser, over);
    picks();
  }
});

// Host reason: wiring; the slot's stdout over ssh depends on no decision Rigger makes.
test('mini.sh pick skips as malformed a status line with another slot count, or two holders and no count', () => {
  const w = world('coord-mini-slots-parse-');
  const first = secondHost(w, { destination: FIRST });
  secondHost(w, { destination: SECOND, loadCommand: 'echo 9' });
  const reason = line => {
    answers(first, line);
    return pick(w, first, [FIRST, SECOND], SECOND, [FIRST]).messages[0];
  };
  const malformed = reason('not a status line');
  for (const line of [
    'holder=0 waiters=0 load=1 slots=1',
    'holder=0 waiters=0 load=1 slots=3',
    'holder=0 waiters=0 load=1 slots=2 x',
    'holder=2 waiters=0 load=1',
  ]) assert.equal(reason(line), malformed, line);
});

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh pick refuses arguments, --host and invalid host lists before ssh', () => {
  const { host, mini } = miniSetup('coord-mini-pick-refuse-');
  for (const args of [['--host', FIRST, 'pick'], ['pick', 'anything'], ['pick', '--host', FIRST]]) {
    assertRefused(host, mini(args, {}, { destination: FIRST }), null, args.join(' '));
  }
  for (const value of [undefined, '', '   ', `${FIRST}\t${SECOND}`, `${FIRST} -bad`]) {
    assertRefused(host, mini(['pick'], {}, { destination: value }), VARIABLE, JSON.stringify(value));
  }
  for (const args of [[], ['typo'], ['--host', DESTINATION], ['--host', DESTINATION, 'typo']]) {
    assertRefused(host, mini(args), null, args.join(' '));
  }
});

/** Calls mini.sh with `listed` as the variable's value and expects ssh to reach `destination`. */
const listedCall = (mini, args, listed, destination) => mini(args, { [VARIABLE]: listed }, { destination });

// Host reason: wiring; the ssh stand-in's argument order depends on no decision Rigger makes.
test('--host picks which of the second hosts the variable lists ssh reaches', () => {
  const picks = [
    [`${FIRST} ${SECOND}`, SECOND], [`${FIRST} ${SECOND}`, FIRST],
    [` ${FIRST}   ${SECOND} `, FIRST], [` ${FIRST}   ${SECOND} `, SECOND],
    [`${FIRST} ${FIRST}`, FIRST], [FIRST, FIRST],
  ];
  for (const [listed, chosen] of picks) {
    const { host, mini } = miniSetup('coord-mini-pick-');
    const result = listedCall(mini, ['--host', chosen, 'worktree', '12'], listed, chosen);
    assert.equal(result.status, 0, `${JSON.stringify(listed)} --host ${chosen}: ${result.stderr}`);
    assert.deepEqual(host.sshCalls().map((call) => call[0]), [chosen], `${JSON.stringify(listed)} --host ${chosen}`);
  }
});

// Host reason: wiring; the real git and suite slot under the ssh stand-in depend on no decision Rigger makes.
test('each action picked by --host sends ssh what it sends where that host is the only one listed', async (t) => {
  const forms = [['worktree', '12'], ['sync', '12'], ['run', '12', '--', 'npm', 'test'], ['remove', '12']];
  /** Runs the four actions in order on a fresh second host, returning each call's ssh argument vectors. */
  const sent = async (call) => {
    const s = miniSetup('coord-mini-same-');
    s.host.advance('rigger-12', { 'card.txt': '12\n' });
    const calls = [];
    for (const form of forms) {
      const before = s.host.sshCalls().length;
      const result = call(s.mini, form);
      assert.equal(result.status, 0, `${form.join(' ')}: ${result.stderr}`);
      calls.push(s.host.sshCalls().slice(before));
      // The detached run ends before remove, which needs a clean, idle worktree.
      if (form[0] === 'run') await until(() => ends(s.host, '12-engineer') === 1, t);
    }
    return calls;
  };
  const picked = await sent((mini, form) => listedCall(mini, ['--host', SECOND, ...form], `${FIRST} ${SECOND}`, SECOND));
  const alone = await sent((mini, form) => listedCall(mini, form, SECOND, SECOND));
  forms.forEach((form, at) => {
    assert.deepEqual(picked[at].map((call) => call[0]), [SECOND], `${form.join(' ')}: one ssh call to the picked host`);
    assert.deepEqual(picked[at][0].slice(1), alone[at][0].slice(1), `${form.join(' ')}: the same remote command`);
  });
});

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh refuses a call with no --host where the variable lists more than one value', () => {
  const { host, mini } = miniSetup('coord-mini-several-');
  for (const listed of [`${FIRST} ${SECOND}`, `${FIRST} ${FIRST}`]) {
    const result = listedCall(mini, ['worktree', '12'], listed, null);
    assertRefused(host, result, VARIABLE, `${JSON.stringify(listed)} with no --host`);
    assert.ok(result.stderr.includes('--host'), `${JSON.stringify(listed)}: names --host: ${result.stderr}`);
  }
});

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh refuses a --host value the variable does not list exactly, or no value at all', () => {
  const { host, mini } = miniSetup('coord-mini-unlisted-');
  const user = 'fixture-user@a.invalid';
  for (const chosen of [user.slice(0, -1), 'b.invalidx', 'a.invalid', 'B.INVALID', '']) {
    assertRefused(host, listedCall(mini, ['--host', chosen, 'worktree', '12'], `${user} b.invalid`, null), null, `--host ${JSON.stringify(chosen)}`);
  }
  assertRefused(host, mini(['--host', 'other.fixture.invalid', 'worktree', '12']), null, 'a valid host not listed');
  assertRefused(host, mini(['--host']), null, '--host alone');
});

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh refuses a variable holding a value not a host, a control character or no value, with or without --host', () => {
  const { host, mini } = miniSetup('coord-mini-listed-');
  const cases = [
    ...['-oProxyCommand=id', 'host;id', '-z@mini.fixture.invalid'].map((bad) => [`${DESTINATION} ${bad}`, [DESTINATION]]),
    [`${FIRST}\t${SECOND}`, [FIRST, SECOND]],
    [`${FIRST}\n${SECOND}`, [FIRST, SECOND]],
    [undefined, [DESTINATION]], ['', [DESTINATION]], ['   ', [DESTINATION]],
  ];
  for (const [listed, picks] of cases) {
    for (const pick of [null, ...picks]) {
      const args = pick === null ? ['worktree', '12'] : ['--host', pick, 'worktree', '12'];
      const result = mini(args, {}, { destination: listed });
      assertRefused(host, result, VARIABLE, `${JSON.stringify(listed)} ${args.join(' ')}`);
    }
  }
});

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh refuses --host anywhere but first, twice, or joined to its value by =', () => {
  const { host, mini } = miniSetup('coord-mini-placed-');
  const placed = [
    ['worktree', '--host', DESTINATION, '12'],
    ['worktree', '12', '--host', DESTINATION],
    ['run', '12', '--', 'npm', 'test', '--host', DESTINATION],
    ['run', '12', '--', 'npm', 'test', '--', 'test/a.mjs', '--host', DESTINATION],
    ['--host', DESTINATION, '--host', DESTINATION, 'worktree', '12'],
    [`--host=${DESTINATION}`, 'worktree', '12'],
  ];
  for (const listed of [DESTINATION, `${DESTINATION} ${SECOND}`]) {
    for (const args of placed) assertRefused(host, listedCall(mini, args, listed, null), null, `${JSON.stringify(listed)}: ${args.join(' ')}`);
  }
});

/**
 * Each refused invocation, and what its message must name, as `assertRefused` reads it. A card that
 * holds a newline names nothing here, since one line cannot hold it literally.
 */
const REFUSALS = [
  [[], null],
  [['exec'], 'exec'],
  [['push'], 'push'],
  [['worktree'], null],
  [['worktree', '012'], '012'],
  [['worktree', '12a'], '12a'],
  [['worktree', '1;id'], '1;id'],
  [['worktree', '1\nid'], null],
  [['worktree', '12', 'extra'], 'extra'],
  [['sync', '12', 'extra'], 'extra'],
  [['remove', '12', 'extra'], 'extra'],
  [['run', '12'], null],
  [['run', '12', '--', 'npm', 'ci'], ['npm', 'ci']],
  [['run', '12', '--', 'npm', 'run', 'lint'], ['npm', 'run', 'lint']],
  [['run', '12', '--', 'sh', '-c', 'id'], ['sh', '-c', 'id']],
  [['run', '12', '--', 'npm', 'test', 'extra'], 'extra'],
  [['run', '12', '--', 'npm', 'test', '--', '../x'], '../x'],
  [['run', '12', '--', 'npm', 'test', '--', 'test/../src/a.mjs'], 'test/../src/a.mjs'],
  [['run', '12', '--', 'npm', 'test', '--'], null],
  [['run', '12', '--', 'npm', 'test', '--', 'src/a.mjs'], 'src/a.mjs'],
  [['run', '12', '--', 'npm', 'test', '--', 'test/a.mjs;id'], 'test/a.mjs;id'],
  [['run', '12', '--', 'npm', 'test', '--', 'test/a b.mjs'], 'test/a b.mjs'],
  [['run', '12', '--', 'npm', 'test', '--', 'test/$x'], 'test/$x'],
];

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh refuses every action or argument outside its set, before any ssh call', () => {
  const { host, mini } = miniSetup('coord-mini-refuse-');
  for (const [args, rejected] of REFUSALS) assertRefused(host, mini(args), rejected, `mini.sh ${JSON.stringify(args)}`);
});

// Host reason: wiring; mini.sh's refusals before ssh depend on no decision Rigger makes.
test('mini.sh refuses a run --limit outside 1 to 18000 or out of its place, and one on any other card action, before ssh', () => {
  const { host, mini } = miniSetup('coord-mini-limit-refuse-');
  const command = ['--', 'npm', 'test'];
  // 18446744073709551617 is past 64 bits: bash 3.2's [ reports an error for it, and its [[ reads 1.
  const values = ['', '0', '060', '-1', '1.5', '18001', '18446744073709551617', 'abc', '60;id'];
  const calls = [
    ...values.map((value) => ['run', '12', '--limit', value, ...command]),
    ['run', '12', '--limit'],
    ['run', '12', '--limit', '60'],
    ['run', '12', '--limit', ...command],
    ['run', '12', '--limit', '60', 'npm', 'test'],
    ['run', '12', '--limit=60', ...command],
    ['run', '12', '--limit', '60', '--limit', '60', ...command],
    ['run', '--limit', '60', '12', ...command],
    ['run', '12', ...command, '--limit', '60'],
    ...['worktree', 'sync', 'remove'].map((action) => [action, '12', '--limit', '60']),
  ];
  for (const args of calls) assertRefused(host, mini(args), null, `mini.sh ${JSON.stringify(args)}`);
});

// Host reason: wiring; the real git and suite slot under the ssh stand-in depend on no decision Rigger makes.
test('each accepted form reaches ssh exactly once, naming the second host, and is not refused', async (t) => {
  const s = miniSetup('coord-mini-accept-');
  s.host.advance('rigger-12', { 'card.txt': '12\n' });
  const forms = [
    ['worktree', '12'],
    ['sync', '12'],
    ['run', '12', '--', 'npm', 'test'],
    ['run', '12', '--', 'npm', 'run', 'test:host'],
    ['run', '12', '--', 'npm', 'test', '--', 'test/a.mjs', 'test/b/c.test.mjs'],
    ['run', '12', '--', 'npm', 'run', 'test:host', '--', 'test/a.mjs', 'test/b/c.test.mjs'],
  ];
  let runs = 0;
  for (const form of forms) {
    const before = s.host.sshCalls().length;
    const result = s.mini(form);
    assert.equal(result.status, 0, `${form.join(' ')}: ${result.stderr}`);
    assert.deepEqual(s.host.sshCalls().slice(before).map((call) => call[0]), [DESTINATION], `${form.join(' ')}: one ssh call`);
    // Each detached run ends before the next form starts, so the npm records arrive in form order.
    if (form[0] === 'run') await until(() => ends(s.host, '12-engineer') === runs + 1, t);
    if (form[0] === 'run') runs += 1;
  }
  assert.deepEqual(s.host.npmCalls().map((call) => call.args), [['ci'], ['test'], ['run', 'test:host'], ['test', '--', 'test/a.mjs', 'test/b/c.test.mjs'], ['run', 'test:host', '--', 'test/a.mjs', 'test/b/c.test.mjs']]);
  s.mainUnchanged('the detached runs');
  const before = s.host.sshCalls().length;
  const removed = s.mini(['remove', '12']);
  assert.equal(removed.status, 0, removed.stderr);
  assert.equal(s.host.sshCalls().length, before + 1, 'remove: one ssh call');
});

// Host reason: wiring; the ssh stand-in's fixed environment depends on no decision Rigger makes.
test('a variable in the caller environment of mini.sh is absent from the remote command environment', () => {
  const s = miniSetup('coord-mini-env-');
  const result = s.mini(['worktree', '12'], { MINI_CALLER_ONLY: 'from-the-caller' });
  assert.equal(result.status, 0, result.stderr);
  const [ci] = s.host.npmCalls();
  assert.doesNotMatch(ci.env, /MINI_CALLER_ONLY/);
  assert.match(ci.env, new RegExp(`^HOME=${s.host.home}$`, 'm'), 'the remote command ran under the fixture home');
});

// Host reason: wiring; real git fetch and worktree on the fixture second host depend on no decision Rigger makes.
test('worktree makes the mini worktree detached at the fetched origin/main and runs npm ci in it', () => {
  for (const label of ['an empty ~/GitHub/rigger-worktrees', 'first use, with no ~/GitHub/rigger-worktrees']) {
    const s = miniSetup('coord-mini-worktree-');
    if (label.startsWith('first use')) rmSync(dirname(s.worktree), { recursive: true });
    const fetched = s.host.advance('main', { 'later.txt': 'later\n' });
    assert.notEqual(gitIn(s.host.repo, 'rev-parse', 'origin/main').trim(), fetched, 'origin/main moved past the last fetch');
    const result = s.mini(['worktree', '12']);
    assert.equal(result.status, 0, `${label}: ${result.stderr}`);
    assert.equal(headOf(s.worktree), fetched, `${label}: HEAD is the fetched origin/main`);
    assert.ok(detached(s.worktree), `${label}: HEAD is detached`);
    assert.deepEqual(s.host.npmCalls().map(({ args, cwd }) => ({ args, cwd })), [{ args: ['ci'], cwd: s.worktree }], label);
  }
});

for (const hooksPath of [null, 'hooks']) {
  // Host reason: wiring; the real git configuration read depends on no decision Rigger makes.
  test(`worktree refuses where core.hooksPath is ${hooksPath ?? 'unset'}, making nothing and running no npm`, () => {
    const s = miniSetup('coord-mini-hooks-', { hooksPath });
    const result = s.mini(['worktree', '12']);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /core\.hooksPath/);
    assert.equal(existsSync(s.worktree), false);
    assert.deepEqual(s.host.npmCalls(), []);
  });
}

// Host reason: wiring; real files on the fixture second host depend on no decision Rigger makes.
test('worktree fails where the mini worktree directory already exists, empty or holding a marker, leaving it unchanged', () => {
  for (const contents of [{}, { marker: 'mine\n' }]) {
    const s = miniSetup('coord-mini-exists-');
    mkdirSync(s.worktree);
    for (const [name, text] of Object.entries(contents)) writeFileSync(join(s.worktree, name), text);
    const label = Object.keys(contents).length === 0 ? 'an empty directory' : 'a directory holding a marker';
    const result = s.mini(['worktree', '12']);
    assert.notEqual(result.status, 0, label);
    assert.deepEqual(tree(s.worktree), Object.keys(contents), `${label}: its contents are unchanged`);
    for (const [name, text] of Object.entries(contents)) assert.equal(readFileSync(join(s.worktree, name), 'utf8'), text, label);
    assert.doesNotMatch(worktreeList(s.host.repo), /12-engineer-mini/, `${label}: git lists no worktree there`);
  }
});

// Host reason: wiring; real git and the npm stand-in's status depend on no decision Rigger makes.
test('worktree and a sync that changes package-lock.json fail where npm ci fails', () => {
  const s = miniSetup('coord-mini-ci-');
  writeFileSync(join(s.host.bin, 'npm-ci-fails'), '');
  assert.notEqual(s.mini(['worktree', '12']).status, 0, 'worktree');
  assert.ok(existsSync(s.worktree), 'a failed install leaves the mini worktree in place');
  assert.match(worktreeList(s.host.repo), /12-engineer-mini/, 'and git still lists it');
  rmSync(join(s.host.bin, 'npm-ci-fails'));
  const removed = s.mini(['remove', '12']);
  assert.equal(removed.status, 0, `remove after the failed install: ${removed.stderr}`);
  const again = s.mini(['worktree', '12']);
  assert.equal(again.status, 0, `worktree again: ${again.stderr}`);
  const t = miniSetup('coord-mini-ci-sync-');
  made(t);
  t.host.advance('rigger-12', { 'package-lock.json': '{ "lock": 2 }\n' });
  writeFileSync(join(t.host.bin, 'npm-ci-fails'), '');
  assert.notEqual(t.mini(['sync', '12']).status, 0, 'sync');
  const failed = t.host.npmCalls().length;
  assert.notEqual(t.mini(['sync', '12']).status, 0, 'a retried sync while npm ci still fails');
  assert.equal(t.host.npmCalls().length, failed + 1, 'the retried sync ran npm ci again');
  rmSync(join(t.host.bin, 'npm-ci-fails'));
  const recovering = t.host.npmCalls().length;
  const retried = t.mini(['sync', '12']);
  assert.equal(retried.status, 0, retried.stderr);
  assert.deepEqual(t.host.npmCalls().slice(recovering).map((call) => call.args), [['ci']], 'the sync that succeeds ran npm ci itself');
});

// Host reason: OS behaviour; a directory the fixture second host's user cannot write depends on no decision Rigger makes.
test('a sync that cannot record its pending install fails, and the next sync installs', () => {
  const s = miniSetup('coord-mini-ci-record-');
  made(s);
  s.host.advance('rigger-12', { 'package-lock.json': '{ "lock": 2 }\n' });
  // The worktree stays writable; only the directory beside it, where the record goes, does not.
  const parent = dirname(s.worktree);
  chmodSync(parent, 0o555);
  let failed;
  try { failed = s.mini(['sync', '12']); } finally { chmodSync(parent, 0o755); }
  assert.notEqual(failed.status, 0, 'a sync that cannot record its pending install');
  const before = s.host.npmCalls().length;
  const next = s.mini(['sync', '12']);
  assert.equal(next.status, 0, next.stderr);
  assert.deepEqual(s.host.npmCalls().slice(before).map(({ args, cwd, lock }) => ({ args, cwd, lock })),
    [{ args: ['ci'], cwd: s.worktree, lock: '{ "lock": 2 }\n' }], 'the next sync installed the advanced lock');
});

// Host reason: wiring; real git fetch and reset depend on no decision Rigger makes.
test('sync moves a clean mini worktree to the advanced origin/rigger-<card>', () => {
  const s = miniSetup('coord-mini-sync-');
  made(s);
  const advanced = s.host.advance('rigger-12', { 'card.txt': '12\n' });
  const result = s.mini(['sync', '12']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(headOf(s.worktree), advanced);
  assert.deepEqual(s.host.npmCalls().map((call) => call.args), [['ci']], 'no npm ci where package-lock.json is unchanged');
});

// Host reason: wiring; real git diff over the move depends on no decision Rigger makes.
test('sync runs npm ci in the mini worktree after a move that changes package-lock.json', () => {
  const s = miniSetup('coord-mini-sync-lock-');
  made(s);
  s.host.advance('rigger-12', { 'package-lock.json': '{ "lock": 2 }\n' });
  const result = s.mini(['sync', '12']);
  assert.equal(result.status, 0, result.stderr);
  const calls = s.host.npmCalls();
  assert.equal(calls.length, 2);
  assert.deepEqual({ args: calls[1].args, cwd: calls[1].cwd, lock: calls[1].lock }, { args: ['ci'], cwd: s.worktree, lock: '{ "lock": 2 }\n' });
});

// Host reason: wiring; real git status in the mini worktree depends on no decision Rigger makes.
test('sync fails over a modified tracked file, leaving HEAD and the file unchanged', () => {
  const s = miniSetup('coord-mini-sync-dirty-');
  made(s);
  const head = headOf(s.worktree);
  s.host.advance('rigger-12', { README: 'theirs\n' });
  writeFileSync(join(s.worktree, 'README'), 'mine\n');
  assert.notEqual(s.mini(['sync', '12']).status, 0);
  assert.equal(headOf(s.worktree), head);
  assert.equal(readFileSync(join(s.worktree, 'README'), 'utf8'), 'mine\n');
});

// Host reason: wiring; real git status in the mini worktree depends on no decision Rigger makes.
test('sync fails over an untracked file .gitignore does not cover, leaving HEAD unchanged', () => {
  const s = miniSetup('coord-mini-sync-untracked-');
  made(s);
  const head = headOf(s.worktree);
  // The branch tracks the same path, and git's status display hides untracked files.
  s.host.advance('rigger-12', { 'stray.txt': 'branch copy\n' });
  gitIn(s.host.repo, 'config', 'status.showUntrackedFiles', 'no');
  writeFileSync(join(s.worktree, 'stray.txt'), 'local copy\n');
  assert.notEqual(s.mini(['sync', '12']).status, 0);
  assert.equal(headOf(s.worktree), head);
  assert.equal(readFileSync(join(s.worktree, 'stray.txt'), 'utf8'), 'local copy\n');
});

// Host reason: wiring; real git fetch of a missing branch depends on no decision Rigger makes.
test('sync fails where origin has no branch rigger-<card>, leaving HEAD unchanged', () => {
  const s = miniSetup('coord-mini-sync-absent-');
  made(s);
  const head = headOf(s.worktree);
  assert.notEqual(s.mini(['sync', '12']).status, 0, 'a branch origin never had');
  assert.equal(headOf(s.worktree), head);
  // A branch the main repository fetched, then deleted on origin, leaves a stale tracking ref.
  s.host.advance('rigger-12', { 'card.txt': '12\n' });
  gitIn(s.host.repo, 'fetch', '-q', 'origin');
  gitIn(s.host.origin, 'update-ref', '-d', 'refs/heads/rigger-12');
  assert.notEqual(s.mini(['sync', '12']).status, 0, 'a branch deleted on origin');
  assert.equal(headOf(s.worktree), head);
});

/**
 * The pipe the npm stand-in waits on, made in `bin` and held open by the test for reading and
 * writing, so a line written before a held call opens it is kept until that call reads it, and
 * that call's open does not wait for a writer. fifo(7) of Linux documents such an open of a FIFO
 * succeeding; POSIX leaves it undefined, and macOS 27.2 arm64 was observed doing the same. `release`
 * lets one held call go; `close` removes the pipe, then closes it, so a held call reads end of file
 * and a later call holds nothing.
 */
function holdPipe(bin) {
  const hold = join(bin, 'npm-hold');
  assert.equal(spawnSync('/usr/bin/mkfifo', [hold]).status, 0);
  const fd = openSync(hold, constants.O_RDWR);
  let open = true;
  return {
    release: () => writeSync(fd, 'go\n'),
    close: () => { if (open) { open = false; rmSync(hold, { force: true }); closeSync(fd); } },
  };
}

const probeFile = 'test/mini_probe-1.test.mjs';
const probeArgs = ['main', 'test', probeFile];

// Host reason: wiring; validation before ssh depends on no decision Rigger makes.
test('mini.sh advertises run-file and refuses malformed calls before ssh', () => {
  const { host, mini } = miniSetup('coord-file-input-');
  for (const args of [[], ['unknown']]) assertRefused(host, mini(args), 'run-file', JSON.stringify(args));
  const reject = (...args) => assertRefused(host, mini(['run-file', ...args]), null, JSON.stringify(args));
  for (const branch of ['', '-x', '/x', 'a/../b', 'a..b', 'a b', 'a;id', 'a:b', 'a\nb', 'é']) reject(branch, 'test', probeFile);
  reject('main', 'lint', probeFile);
  for (const file of ['src/a.test.mjs', 'test/suite.sh', 'test/../a.test.mjs', 'test/a b.test.mjs', 'test/$x.test.mjs']) reject('main', 'test', file);
  for (const name of ['', '/a/b', "a'b", 'a;id', '$x', 'a*', 'a\nb']) reject(...probeArgs, '--name', name);
  for (const limit of ['', '0', '01', '-1', '1.5', '18001']) reject(...probeArgs, '--limit', limit);
  for (const count of [0, 1, 2]) reject(...probeArgs.slice(0, count));
  for (const extra of [[probeFile], ['--name'], ['--limit'], ['--name', 'a', '--name', 'b'],
    ['--limit', '1', '--limit', '2'], ['--limit', '1', '--name', 'a'], ['extra']]) reject(...probeArgs, ...extra);
});

function fileLaunch(result, host) {
  assert.equal(result.status, 0, result.stderr);
  const fields = (key) => result.stdout.split('\n').filter((line) => line.startsWith(key + '=')).map((line) => line.slice(key.length + 1));
  const pids = fields('pid'), logs = fields('log');
  assert.equal(pids.length, 1);
  assert.match(pids[0], /^[1-9]\d*$/);
  assert.equal(logs.length, 1);
  const log = logs[0].replace(/^~\//, host.home + '/');
  assert.ok(log.endsWith('.log'), log);
  const cwd = log.slice(0, -4);
  assert.equal(realpathSync.native(dirname(cwd)), join(host.home, 'GitHub', 'rigger-worktrees'));
  return { pid: pids[0], log, cwd };
}

function slotEvents(host, event) {
  return slotLog(host).split('\n').filter((line) => line.includes(` event=${event} `));
}

async function removedRun(t, host, { cwd, log }) {
  await until(() => !existsSync(cwd) && !worktreeList(host.repo).includes(`worktree ${cwd}\n`), t);
  assert.ok(existsSync(log));
}

// Host reason: OS behaviour; real git and the detached slot under ssh depend on no decision Rigger makes.
test('run-file pins the fetched head, installs first and runs each tier and name in the slot after ssh returns', async (t) => {
  const { host, mini } = miniSetup('coord-file-slot-', { hooksPath: null, hangup: true });
  const branch = 'probe/Case_1.0-x';
  const old = host.advance(branch, { [probeFile]: 'before' });
  gitIn(host.repo, 'fetch', '-q', 'origin');
  assert.equal(gitIn(host.repo, 'rev-parse', 'origin/' + branch).trim(), old);
  const head = host.advance(branch, { [probeFile]: 'after' }, branch);
  assert.notEqual(head, old);
  // An actual branch named HEAD differs from the default branch and can have a longer namesake.
  gitIn(host.origin, 'update-ref', 'refs/heads/HEAD', head);
  gitIn(host.origin, 'update-ref', 'refs/heads/refs/heads/HEAD', old);
  const hold = holdPipe(host.bin);
  t.after(hold.close);
  const pattern = 'one  two|three: a/b.c';
  for (const [tier, command] of [['test', ['test']], ['test:host', ['run', 'test:host']]]) {
    for (const named of [false, true]) {
      const file = named ? probeFile : probeFile.replace('test/', tier === 'test' ? 'test/./' : 'test//');
      const options = named ? ['--name', pattern, '--limit', '18000'] : [];
      const before = host.npmCalls().length;
      const ref = tier === 'test' ? branch : 'HEAD';
      const run = fileLaunch(mini(['--host', DESTINATION, 'run-file', ref, tier, file, ...options]), host);
      const { cwd, pid, log } = run;
      await until(() => host.npmCalls().length >= before + 2, t);
      const expected = [...command, '--', ...(named ? ['--test-name-pattern=' + pattern] : []), file];
      assert.deepEqual(host.npmCalls().slice(before).map(({ args, cwd }) => ({ args, cwd })), [
        { args: ['ci'], cwd }, { args: expected, cwd },
      ]);
      assert.equal(headOf(cwd), head);
      assert.ok(detached(cwd));
      assert.match(readFileSync(join(slotDir(host), 'lock'), 'utf8'), new RegExp(`^pid=${pid}$`, 'm'));
      const start = slotEvents(host, 'start').find((line) => line.includes(` pid=${pid} `));
      assert.equal(/ limit=(\d+)/.exec(start)?.[1], named ? '18000' : '3600');
      assert.equal(slotEvents(host, 'end').length, before / 2);
      // One released test command exits unsuccessfully, as a failing suite does.
      const fails = tier === 'test:host' && named;
      if (fails) writeFileSync(join(host.bin, 'npm-test-fails'), '');
      hold.release();
      await removedRun(t, host, run);
      assert.match(slotEvents(host, 'end').at(-1), new RegExp(` pid=${pid} .* status=${fails ? 1 : 0} `));
      assert.ok(readFileSync(log, 'utf8').includes('npm stand-in ran: ' + expected.join(' ')));
    }
  }
});

// Host reason: wiring; setup failures from git, npm and the slot depend on no decision Rigger makes.
test('run-file reports missing and deleted branches, missing files, failed installs and unavailable slots without a launch', () => {
  const { host, mini, worktree } = miniSetup('coord-file-fail-');
  const branch = 'absent-branch';
  const before = worktreeList(host.repo);
  const rejected = (ref, cause) => {
    const result = mini(['run-file', ref, 'test', probeFile]);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /^[^\n]+\n$/);
    assert.ok(result.stderr.includes(cause), result.stderr);
    assert.doesNotMatch(result.stdout + result.stderr, /^(pid|log)=/m);
    assert.equal(slotLog(host), '');
    for (const call of host.npmCalls()) assert.deepEqual(call.args, ['ci']);
    assert.equal(worktreeList(host.repo), before);
    assert.deepEqual(readdirSync(dirname(worktree)).filter((name) => !name.endsWith('.log')), []);
  };
  rejected(branch, branch);
  rejected('HEAD', 'HEAD');
  const stale = host.advance(branch, { [probeFile]: 'was here' });
  gitIn(host.repo, 'fetch', '-q', 'origin');
  gitIn(host.origin, 'update-ref', '-d', 'refs/heads/' + branch);
  assert.equal(gitIn(host.repo, 'rev-parse', 'origin/' + branch).trim(), stale);
  rejected(branch, branch);
  // Git can expand a full ref as a short name when only the longer branch exists.
  gitIn(host.origin, 'update-ref', 'refs/heads/refs/heads/' + branch, stale);
  assert.equal(gitIn(host.origin, 'for-each-ref', '--format=%(refname)', 'refs/heads').trim(),
    'refs/heads/main\nrefs/heads/refs/heads/' + branch);
  rejected(branch, branch);
  rejected('main', probeFile);
  // A file written during checkout exists on disk but is absent at the fetched commit.
  gitIn(host.repo, 'config', 'core.hooksPath', host.bin);
  const hook = join(host.bin, 'post-checkout');
  writeFileSync(hook, `#!/bin/sh\nmkdir -p test && echo untracked > "${probeFile}"\n`, { mode: 0o755 });
  rejected('main', probeFile);
  const treeHead = host.advance('tree-case', { [probeFile + '/entry']: 'tracked' });
  assert.equal(gitIn(host.origin, 'cat-file', '-t', treeHead + ':' + probeFile).trim(), 'tree');
  const links = cloneInto(host.origin, join(host.bin, 'links'));
  mkdirSync(join(links, 'test'));
  symlinkSync('../README', join(links, probeFile));
  gitIn(links, 'add', probeFile);
  gitIn(links, 'commit', '-qm', 'symbolic link at the requested path');
  gitIn(links, 'push', '-q', 'origin', 'HEAD:refs/heads/link-case');
  assert.match(gitIn(host.origin, 'ls-tree', 'link-case', '--', probeFile), /^120000 blob /);
  // The working file alone cannot distinguish a regular blob from either of these entries.
  writeFileSync(hook, `#!/bin/sh\nmv "${probeFile}" saved && echo generated > "${probeFile}"\n`);
  for (const ref of ['tree-case', 'link-case']) rejected(ref, probeFile);
  rmSync(hook);
  host.advance('main', { [probeFile]: 'present' });
  const marker = join(host.bin, 'npm-ci-fails');
  writeFileSync(marker, '');
  const beforeInstall = host.npmCalls().length;
  rejected('main', 'npm ci');
  assert.equal(host.npmCalls().length, beforeInstall + 1);
  const partial = join(host.bin, 'npm-ci-output');
  writeFileSync(partial, 'partial install');
  rejected('main', 'npm ci');
  assert.ok(!existsSync(partial), 'the installer wrote its output before failing');
  rmSync(marker);
  // A post-checkout hook can fail worktree add after Git registered the checkout.
  writeFileSync(hook, '#!/bin/sh\necho partial > checkout-artifact\nexit 1\n', { mode: 0o755 });
  rejected('main', 'main');
  gitIn(host.repo, 'config', 'core.fileMode', 'false');
  // Lose execute permission after the initial slot check and leave install output behind.
  symlinkSync(slotScript(host), join(host.bin, 'slot'));
  writeFileSync(hook, '#!/bin/sh\nchmod 644 "${0%/*}/slot"\n');
  writeFileSync(partial, 'completed install');
  rejected('main', 'suite-slot.sh');
  assert.ok(!existsSync(partial), 'the install completed before slot startup failed');
  rmSync(hook);
  chmodSync(join(host.repo, 'tools', 'coordinator', 'suite-slot.sh'), 0o644);
  rejected('main', 'suite-slot.sh');
});

// Host reason: wiring; git status with an untracked file depends on no decision Rigger makes.
test('run-file retains a dirty worktree and logs the untracked file that prevented removal', async (t) => {
  const { host, mini } = miniSetup('coord-file-dirty-');
  host.advance('main', { [probeFile]: 'present' });
  gitIn(host.repo, 'config', 'status.showUntrackedFiles', 'no');
  const hold = holdPipe(host.bin);
  t.after(hold.close);
  const { cwd, log, pid } = fileLaunch(mini(['run-file', ...probeArgs, '--name', 'a-b']), host);
  await until(() => host.npmCalls().length === 2, t);
  const artifact = 'untracked-result';
  writeFileSync(join(cwd, artifact), 'keep');
  await until(() => readFileSync(log, 'utf8').includes('npm stand-in ran: test '), t);
  const output = readFileSync(log, 'utf8');
  hold.release();
  await until(() => slotEvents(host, 'end').length === 1, t);
  assert.ok(await gone(Number(pid)));
  await until(() => readFileSync(log, 'utf8') !== output || !existsSync(cwd), t);
  assert.equal(readFileSync(join(cwd, artifact), 'utf8'), 'keep');
  assert.ok(worktreeList(host.repo).includes(`worktree ${cwd}\n`));
  assert.ok(readFileSync(log, 'utf8').includes(artifact));
});

// Host reason: real deadline; the slot must end a held command at its own one-second limit.
// Worktree isolation and slot cleanup depend on no decision Rigger makes.
test('run-file queues a separate checkout beside the card and removes it even after the slot ends a hung run', async (t) => {
  const s = miniSetup('coord-file-queue-');
  const { host, mini } = s;
  const branch = 'rigger-12';
  const firstHead = host.advance(branch, { [probeFile]: 'first' });
  const card = made(s);
  assert.equal(mini(['sync', '12']).status, 0);
  const hold = holdPipe(host.bin);
  t.after(hold.close);
  const args = ['run-file', branch, 'test', probeFile];
  const first = fileLaunch(mini(args), host);
  await until(() => host.npmCalls().some(({ cwd, args }) => cwd === first.cwd && args[0] === 'test'), t);
  const snapshot = (cwd) => ({ head: headOf(cwd), files: contentsOf(cwd) });
  const before = [card, first.cwd].map(snapshot);
  assert.deepEqual(before.map(({ head }) => head), [firstHead, firstHead]);
  const nextHead = host.advance(branch, { [probeFile]: 'second' }, branch);
  const second = fileLaunch(mini([...args, '--limit', '1']), host);
  assert.equal(new Set([card, first.cwd, second.cwd]).size, 3);
  assert.notEqual(second.log, first.log);
  assert.equal(headOf(second.cwd), nextHead);
  assert.deepEqual([card, first.cwd].map(snapshot), before);
  assert.equal(slotEvents(host, 'end').length, 0);
  hold.release();
  await removedRun(t, host, first);
  await until(() => slotEvents(host, 'end').length === 2, t);
  const end = slotEvents(host, 'end')[1];
  assert.ok(end.includes(` pid=${second.pid} `) && end.includes(' status=124 ') && end.includes('reason=limit'), end);
  await removedRun(t, host, second);
  assert.deepEqual(snapshot(card), before[0]);
});

// Host reason: OS behaviour; a detached run through the real suite slot depends on no decision Rigger makes.
test('run starts the command detached through the second host slot, prints its pid and log, and remove follows', async (t) => {
  const s = miniSetup('coord-mini-run-');
  made(s);
  const hold = holdPipe(s.host.bin);
  let started;
  t.after(async () => { hold.close(); await started?.result.catch(() => {}); });
  mkdirSync(`${s.worktree}.log`);
  const blocked = s.mini(['run', '12', '--', 'npm', 'test', '--', 'test/a.mjs']);
  assert.notEqual(blocked.status, 0, 'a run whose log cannot be opened fails');
  assert.doesNotMatch(blocked.stdout, /^(pid|log)=/m, 'and prints no launch receipt');
  assert.doesNotMatch(slotLog(s.host), /label=12-engineer /, 'and starts no slot run');
  rmSync(`${s.worktree}.log`, { recursive: true });
  // git ignores file modes here, so the main checkout's status stays what it was.
  const slot = join(s.host.repo, 'tools', 'coordinator', 'suite-slot.sh');
  gitIn(s.host.repo, 'config', 'core.fileMode', 'false');
  chmodSync(slot, 0o644);
  const unstartable = s.mini(['run', '12', '--', 'npm', 'test', '--', 'test/a.mjs']);
  chmodSync(slot, 0o755);
  assert.notEqual(unstartable.status, 0, 'a run whose slot cannot start fails');
  assert.doesNotMatch(unstartable.stdout, /^(pid|log)=/m, 'and prints no launch receipt for it');
  assert.doesNotMatch(slotLog(s.host), /label=12-engineer /, 'and starts no slot run for it');
  /**
   * Starts a run whose npm call is the `calls`th, and returns its result once mini.sh has returned
   * and that call is held. Only a release ends the call, so mini.sh returns first or not at all,
   * however late; `gone` gives up at its hang backstop.
   */
  const launched = async (args, calls) => {
    started = s.start(args);
    await until(() => s.host.npmCalls().length === calls || !alive(started.pid), t);
    assert.ok(await gone(started.pid), `mini.sh ${args.join(' ')} returned while the command was still held`);
    const result = await started.result;
    assert.equal(result.status, 0, result.stderr);
    await until(() => s.host.npmCalls().length === calls, t);
    return result;
  };
  const result = await launched(['run', '12', '--', 'npm', 'test', '--', 'test/a.mjs'], 2);
  const pid = /^pid=([0-9]+)$/m.exec(result.stdout)?.[1];
  assert.ok(pid, `a pid= line: ${result.stdout}`);
  assert.match(result.stdout, /^log=~\/GitHub\/rigger-worktrees\/12-engineer-mini\.log$/m);
  const lock = readFileSync(join(slotDir(s.host), 'lock'), 'utf8');
  assert.match(lock, /^label=12-engineer$/m);
  assert.match(lock, new RegExp(`^pid=${pid}$`, 'm'));
  assert.equal(ends(s.host, '12-engineer'), 0, 'the command is still held');
  assert.deepEqual(s.host.npmCalls().map(({ args, cwd }) => ({ args, cwd }))[1], { args: ['test', '--', 'test/a.mjs'], cwd: s.worktree });
  hold.release();
  await until(() => ends(s.host, '12-engineer') === 1, t);
  s.mainUnchanged('the detached run');
  assert.match(readFileSync(`${s.worktree}.log`, 'utf8'), /npm stand-in ran: test -- test\/a\.mjs/);
  // The same case through the host suite: the npm double records its test path too.
  await launched(['run', '12', '--', 'npm', 'run', 'test:host', '--', 'test/a.mjs'], 3);
  assert.equal(ends(s.host, '12-engineer'), 1, 'the host-suite command is still held');
  assert.deepEqual(s.host.npmCalls().map(({ args, cwd }) => ({ args, cwd }))[2], { args: ['run', 'test:host', '--', 'test/a.mjs'], cwd: s.worktree });
  hold.release();
  await until(() => ends(s.host, '12-engineer') === 2, t);
  assert.match(readFileSync(`${s.worktree}.log`, 'utf8'), /npm stand-in ran: run test:host -- test\/a\.mjs/);
  s.mainUnchanged('the detached host-suite run');
  const removed = s.mini(['remove', '12']);
  assert.equal(removed.status, 0, removed.stderr);
});

// Host reason: wiring; the limit the real suite slot logs under ssh depends on no decision Rigger makes.
test('run gives the second host slot its --limit, or the slot default without one, and npm the same arguments either way', async (t) => {
  const s = miniSetup('coord-mini-limit-');
  made(s);
  /** Runs `command` to its end on the second host, returning the slot's logged limit and that run's npm calls. */
  const finished = async (options, command) => {
    const [calls, over] = [s.host.npmCalls().length, ends(s.host, '12-engineer')];
    const result = s.mini(['run', '12', ...options, '--', ...command]);
    assert.equal(result.status, 0, `${options.join(' ')}: ${result.stderr}`);
    await until(() => ends(s.host, '12-engineer') === over + 1, t);
    const limit = / limit=(.*)$/.exec(slotEvents(s.host, 'start').at(-1))?.[1];
    return { limit, npm: s.host.npmCalls().slice(calls).map(({ args }) => args) };
  };
  for (const command of [['npm', 'test'], ['npm', 'run', 'test:host', '--', 'test/a.mjs']]) {
    const npm = [command.slice(1)];
    assert.deepEqual(await finished([], command), { limit: '3600', npm });
    assert.deepEqual(await finished(['--limit', '5400'], command), { limit: '5400', npm });
  }
  // The slot can end a one-second run before npm records its call, so only the limit is compared.
  for (const limit of ['1', '18000']) assert.equal((await finished(['--limit', limit], ['npm', 'test'])).limit, limit);
});

/**
 * Every entry under `dir`, hidden ones included, by name: its type and mode, and a file's bytes or a
 * link's target. A linked worktree's `.git` is a file, and the index git may refresh when it reads
 * the status is in the main repository, so nothing under a mini worktree is left out.
 */
const contentsOf = (dir) => Object.fromEntries(tree(dir).map((name) => {
  const at = join(dir, name);
  const stat = lstatSync(at);
  return [name, [stat.mode, stat.isFile() ? readFileSync(at, 'base64') : stat.isSymbolicLink() ? readlinkSync(at) : null]];
}));

function taggedSetup() {
  const s = miniSetup('coord-tag-');
  const tagged = join(dirname(s.worktree), '12-attacker-mini');
  const succeed = (...args) => {
    const result = s.mini(args);
    assert.equal(result.status, 0, result.stderr);
    return result;
  };
  const callsSince = (index) => s.host.npmCalls().slice(index).map(({ args, cwd }) => ({ args, cwd }));
  return { ...s, tagged, succeed, callsSince, paths: { '12': s.worktree, '12-attacker': tagged } };
}

// Host reason: wiring; real git worktrees and the npm stand-in depend on no decision Rigger makes.
test('tagged worktree installs a second detached checkout of origin/main beside the bare card', () => {
  const s = taggedSetup();
  made(s);
  const main = s.host.advance('main', { README: 'later\n' });
  const before = s.host.npmCalls().length;
  s.succeed('worktree', '12-attacker');
  assert.equal(headOf(s.tagged), main);
  assert.ok(detached(s.tagged));
  assert.ok(worktreeList(s.host.repo).includes(`worktree ${s.worktree}\n`));
  assert.deepEqual(s.callsSince(before), [{ args: ['ci'], cwd: s.tagged }]);
});

// Host reason: wiring; validation before ssh depends on no decision Rigger makes.
test('tagged operands refuse engineer on every card action and malformed cards or tags before ssh', () => {
  const { host, mini } = miniSetup('coord-tag-refuse-');
  const invalid = ['12-', '12-engineer', '12-Attacker', '12-1a', '12-a.b', '12-a/b', '12-a b',
    '12-a;id', '12-a\nb', '12-a-b', '012-a', 'attacker', '12-é', '12-' + 'a'.repeat(21)];
  const calls = [
    ...invalid.map((operand) => ['worktree', operand]),
    ['sync', '12-engineer'], ['run', '12-engineer', '--', 'npm', 'test'], ['remove', '12-engineer'],
  ];
  for (const args of calls) assertRefused(host, mini(args), null, JSON.stringify(args));
});

const cardOrders = [['12-attacker', '12'], ['12', '12-attacker']];

function bothWorktrees() {
  const s = taggedSetup();
  made(s);
  s.succeed('worktree', '12-attacker');
  return s;
}

const checkoutState = (path) => ({ head: headOf(path), files: contentsOf(path) });

// Host reason: wiring; real git fetch and reset depend on no decision Rigger makes.
test('tagged and bare sync each move only their own checkout to the card branch', () => {
  for (const [target, other] of cardOrders) {
    const { host, paths, succeed } = bothWorktrees();
    const before = checkoutState(paths[other]);
    assert.equal(headOf(paths[target]), before.head);
    const next = host.advance('rigger-12', { README: 'advanced\n' });
    assert.notEqual(next, before.head);
    succeed('sync', target);
    assert.equal(headOf(paths[target]), next);
    assert.equal(readFileSync(join(paths[target], 'README'), 'utf8'), 'advanced\n');
    assert.deepEqual(checkoutState(paths[other]), before, other);
  }
});

// Host reason: OS behaviour; the detached slot, its log and concurrent git sync depend on no decision Rigger makes.
test('tagged run keeps its checkout, log, slot label and limit during a bare sync', async (t) => {
  const { host, worktree, tagged, succeed, callsSince } = bothWorktrees();
  const before = checkoutState(tagged);
  const next = host.advance('rigger-12', { README: 'next\n' });
  writeFileSync(worktree + '.log', 'prior run\n');
  const hold = holdPipe(host.bin);
  t.after(hold.close);
  const calls = host.npmCalls().length;
  const run = fileLaunch(succeed('run', '12-attacker', '--limit', '5400', '--', 'npm', 'test'), host);
  await until(() => host.npmCalls().length > calls, t);
  assert.equal(run.log, tagged + '.log');
  const start = slotEvents(host, 'start').at(-1);
  assert.match(start, / label=12-attacker /);
  assert.match(start, / limit=5400(?: |$)/);
  assert.deepEqual(callsSince(calls), [{ args: ['test'], cwd: tagged }]);
  succeed('sync', '12');
  assert.equal(headOf(worktree), next);
  assert.deepEqual(checkoutState(tagged), before);
  assert.equal(slotEvents(host, 'end').length, 0);
  hold.release();
  await until(() => ends(host, '12-attacker') === 1, t);
  assert.match(readFileSync(run.log, 'utf8'), /npm stand-in ran: test/);
  assert.equal(readFileSync(worktree + '.log', 'utf8'), 'prior run\n');
});

// Host reason: wiring; git and the failed npm install on the second host depend on no decision Rigger makes.
test('tagged and bare installs cannot clear each other’s retry after npm ci fails', () => {
  for (const [target, other] of cardOrders) {
    const { host, mini, succeed, paths, callsSince } = taggedSetup();
    // The card branch already points at main, so only the pending install can trigger ci.
    gitIn(host.origin, 'update-ref', 'refs/heads/rigger-12', 'refs/heads/main');
    const failure = join(host.bin, 'npm-ci-fails');
    writeFileSync(failure, '');
    assert.equal(mini(['worktree', target]).status, 1);
    const expected = [{ args: ['ci'], cwd: paths[target] }];
    assert.deepEqual(callsSince(0), expected);
    rmSync(failure);
    succeed('worktree', other);
    const before = host.npmCalls().length;
    succeed('sync', target);
    assert.deepEqual(callsSince(before), expected, target);
  }
});

// Host reason: wiring; real git worktree removal depends on no decision Rigger makes.
test('tagged and bare remove each leave the other checkout on disk and registered', () => {
  for (const [target, other] of cardOrders) {
    const { host, paths, succeed } = bothWorktrees();
    const before = checkoutState(paths[other]);
    succeed('remove', target);
    const listed = worktreeList(host.repo);
    assert.equal(existsSync(paths[target]), false);
    assert.ok(!listed.includes(`worktree ${paths[target]}\n`));
    assert.ok(listed.includes(`worktree ${paths[other]}\n`));
    assert.deepEqual(checkoutState(paths[other]), before);
  }
});

// Host reason: wiring; refusals based on real git registrations and files depend on no decision Rigger makes.
test('tagged actions leave every checkout unchanged for a missing, duplicate or dirty worktree', () => {
  const s = taggedSetup();
  made(s);
  s.host.advance('rigger-12', { 'stray.txt': 'branch copy\n' });
  const state = () => ({
    checkouts: worktreeList(s.host.repo), files: contentsOf(dirname(s.worktree)), calls: s.host.npmCalls().length,
  });
  const refused = (action, ...args) => {
    const before = state();
    const result = s.mini([action, '12-attacker', ...args]);
    assert.equal(result.status, 1, action);
    assert.deepEqual(state(), before, action);
  };
  refused('sync');
  refused('run', '--', 'npm', 'test');
  refused('remove');
  s.succeed('worktree', '12-attacker');
  refused('worktree');
  writeFileSync(join(s.tagged, 'stray.txt'), 'local copy\n');
  refused('sync');
  refused('remove');
});

// Host reason: wiring; the accepted names of real git worktrees depend on no decision Rigger makes.
test('tagged worktree accepts one letter, a digit after a letter and twenty letters', () => {
  const { succeed, worktree } = taggedSetup();
  for (const tag of ['a', 'a1', 'abcdefghijklmnopqrst']) {
    succeed('worktree', '12-' + tag);
    assert.ok(existsSync(join(dirname(worktree), `12-${tag}-mini`)));
  }
});

// Host reason: wiring; the working directory of npm in the detached slot depends on no decision Rigger makes.
test('tagged worktree names are excluded from run-file on card and tag shaped branches', async (t) => {
  const { host, mini } = miniSetup('coord-tag-file-');
  for (const branch of ['rigger-12', '12-attacker']) {
    host.advance(branch, { [probeFile]: branch });
    const before = host.npmCalls().length;
    const run = fileLaunch(mini(['run-file', branch, 'test', probeFile]), host);
    await removedRun(t, host, run);
    const call = host.npmCalls().slice(before).find(({ args }) => args[0] === 'test');
    assert.equal(call?.cwd, run.cwd);
    assert.doesNotMatch(call.cwd.split('/').at(-1), /^[1-9][0-9]*-[a-z][a-z0-9]{0,19}-mini$/);
  }
});

/**
 * Each state in which the path holds no mini worktree, as the card's "Terms" defines one, and how it
 * is made. In the states that vacate it git still lists the path, from a worktree moved away.
 */
const NOT_LIVE = {
  absent: () => {},
  'an unregistered empty directory': (s) => mkdirSync(s.worktree),
  'a prunable registration with an empty directory': (s) => { vacate(s); mkdirSync(s.worktree); },
  'a stale registration with another repository': (s) => { vacate(s); repositoryAt(s.worktree, { README: 'other\n' }); },
  "a stale registration with another repository's worktree": (s) => {
    vacate(s);
    const other = repositoryAt(join(s.w.base, 'other'), { README: 'other\n' });
    detachedWorktreeAt(other, s.worktree, 'HEAD');
  },
  // git searches upward from the empty directory and answers for the checkout around it.
  'an empty directory inside another checkout of the repository': (s) => {
    detachedWorktreeAt(s.host.repo, dirname(s.worktree), 'HEAD');
    vacate(s);
    mkdirSync(s.worktree);
    assert.equal(gitIn(s.worktree, 'rev-parse', '--show-prefix').trim(), '12-engineer-mini/', 'git answers for the enclosing checkout');
    assert.equal(gitIn(s.worktree, 'status', '--porcelain'), '', 'which is clean, so only the path can refuse it');
  },
  "another card's checkout moved onto the path": (s) => {
    const other = join(dirname(s.worktree), '99-engineer-mini');
    detachedWorktreeAt(s.host.repo, other, 'HEAD');
    renameSync(other, s.worktree);
  },
  "a symbolic link to another card's checkout": (s) => {
    const other = join(dirname(s.worktree), '99-engineer-mini');
    detachedWorktreeAt(s.host.repo, other, 'HEAD');
    symlinkSync(other, s.worktree);
  },
  "a copy of another card's checkout, its .git a hard link to that checkout's": (s) => copied(s, linkSync),
  "a copy of another card's checkout, its .git a symbolic link to that checkout's": (s) => copied(s, symlinkSync),
  'a checkout on a local branch': (s) => worktreeAt(s.host.repo, s.worktree, 'local-work'),
  // git rev-parse --symbolic-full-name prints HEAD here too, as for a detached HEAD.
  'a checkout on a branch with no commit': (s) => gitIn(made(s), 'symbolic-ref', 'HEAD', 'refs/heads/unborn'),
  'a checkout whose HEAD names a commit the repository lacks': (s) => {
    writeFileSync(join(gitIn(made(s), 'rev-parse', '--absolute-git-dir').trim(), 'HEAD'), `${'1'.repeat(40)}\n`);
  },
  // git detaches HEAD here, and still counts the branch as this checkout's until the work ends.
  'a checkout stopped in a rebase of a local branch': (s) => {
    ownCommit(worktreeAt(s.host.repo, s.worktree, 'local-work'));
    assert.throws(() => gitIn(s.worktree, 'rebase', '--exec', 'false', 'HEAD~1'), 'the rebase stops');
    heldDetached(s);
  },
  // The apply backend keeps its state elsewhere; its conflict is cleared, so the checkout is clean.
  'a checkout stopped in an apply rebase of a local branch': (s) => {
    s.host.advance('conflicting', { README: 'theirs\n' });
    gitIn(s.host.repo, 'fetch', '-q', 'origin');
    worktreeAt(s.host.repo, s.worktree, 'local-work');
    writeFileSync(join(s.worktree, 'README'), 'ours\n');
    gitIn(s.worktree, 'add', 'README');
    ownCommit(s.worktree);
    assert.throws(() => gitIn(s.worktree, 'rebase', '--apply', 'origin/conflicting'), 'the rebase stops');
    gitIn(s.worktree, 'reset', '-q', '--hard');
    heldDetached(s);
  },
  'a checkout bisecting a local branch': (s) => {
    ownCommit(worktreeAt(s.host.repo, s.worktree, 'local-work'));
    gitIn(s.worktree, 'bisect', 'start', 'HEAD', 'HEAD~2');
    heldDetached(s);
  },
};

/** Copies another card's checkout onto the path, its `.git` made by `link` from that checkout's. */
function copied(s, link) {
  const other = detachedWorktreeAt(s.host.repo, join(dirname(s.worktree), '99-engineer-mini'), 'HEAD');
  cpSync(other, s.worktree, { recursive: true, filter: (from) => from !== join(other, '.git') });
  link(join(other, '.git'), join(s.worktree, '.git'));
  assert.equal(gitIn(s.worktree, 'status', '--porcelain'), '', 'the copy is clean, so only the path can refuse it');
  assert.doesNotMatch(worktreeList(s.host.repo), /12-engineer-mini$/m, 'git lists no worktree at the path');
}

/** Commits on the branch `worktree` has checked out. */
const ownCommit = (worktree) => gitIn(worktree, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-q', '--allow-empty', '-m', 'local work');

/** Asserts the mini worktree's path is detached and clean, and that git still holds `local-work` for it. */
function heldDetached(s) {
  assert.ok(detached(s.worktree), 'HEAD is detached');
  assert.equal(gitIn(s.worktree, 'status', '--porcelain'), '', 'the checkout is clean');
  assert.throws(() => gitIn(s.host.repo, 'branch', '-d', 'local-work'), /used by worktree|checked out/, 'git holds the branch for the checkout');
}

/** Moves a made mini worktree away, leaving git's record of its path. */
function vacate(s) {
  renameSync(made(s), join(s.w.base, 'vacated'));
  assert.match(worktreeList(s.host.repo), /12-engineer-mini$/m, 'git still lists the vacated path');
}

for (const args of [['sync', '12'], ['run', '12', '--', 'npm', 'test', '--', 'test/a.mjs'], ['remove', '12']]) {
  // Host reason: wiring; the real suite slot's log and git's worktree records depend on no decision Rigger makes.
  test(`${args[0]} fails where there is no mini worktree, starting no slot run and changing no branch, checkout or file`, () => {
    for (const [label, make] of Object.entries(NOT_LIVE)) {
      const s = miniSetup('coord-mini-absent-');
      make(s);
      s.host.advance('rigger-12', { 'card.txt': '12\n' });
      // git's list carries every checkout's path and HEAD, so it shows a removal or a move of any of them.
      const state = () => ({
        npm: s.host.npmCalls().length, files: contentsOf(dirname(s.worktree)), there: existsSync(s.worktree),
        checkouts: worktreeList(s.host.repo), branches: gitIn(s.host.repo, 'for-each-ref', 'refs/heads'),
      });
      const before = state();
      const result = s.mini(args);
      assert.notEqual(result.status, 0, `${label}: exit status`);
      assert.ok(s.host.sshCalls().at(-1)?.join(' ').includes(`sh -s -- ${args[0]} 12`), `${label}: it reached the second host`);
      assert.deepEqual(state(), before, `${label}: no npm ran, and no branch, checkout or file changed`);
      assert.doesNotMatch(slotLog(s.host), /label=12-engineer /, `${label}: no slot run`);
    }
  });
}

// Host reason: wiring; the form of git's worktree records depends on no decision Rigger makes.
test('sync and remove accept a mini worktree git records by a relative path', () => {
  const s = miniSetup('coord-mini-relative-');
  // git-config(1): worktree.useRelativePaths. A git older than 2.48 ignores it and records a full path.
  gitIn(s.host.repo, 'config', 'worktree.useRelativePaths', 'true');
  made(s);
  const tip = s.host.advance('rigger-12', { 'card.txt': '12\n' });
  const synced = s.mini(['sync', '12']);
  assert.equal(synced.status, 0, synced.stderr);
  assert.equal(headOf(s.worktree), tip);
  const removed = s.mini(['remove', '12']);
  assert.equal(removed.status, 0, removed.stderr);
  assert.equal(existsSync(s.worktree), false);
});

// Host reason: wiring; real git worktree removal depends on no decision Rigger makes.
test('remove deletes a clean mini worktree and git no longer lists it', () => {
  const s = miniSetup('coord-mini-remove-');
  made(s);
  const result = s.mini(['remove', '12']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(existsSync(s.worktree), false);
  assert.doesNotMatch(worktreeList(s.host.repo), /12-engineer-mini/);
});

for (const [kind, name, text] of [['a modified tracked', 'README', 'mine\n'], ['an untracked', 'stray.txt', 'stray\n']]) {
  // Host reason: wiring; real git status in the mini worktree depends on no decision Rigger makes.
  test(`remove fails over ${kind} file, leaving the directory and the file unchanged`, () => {
    const s = miniSetup('coord-mini-remove-dirty-');
    made(s);
    writeFileSync(join(s.worktree, name), text);
    const before = contentsOf(s.worktree);
    assert.notEqual(s.mini(['remove', '12']).status, 0);
    assert.deepEqual(contentsOf(s.worktree), before, 'the directory holds the same entries with the same contents');
    assert.equal(readFileSync(join(s.worktree, name), 'utf8'), text);
  });
}

// Host reason: wiring; ssh's exit 255 depends on no decision Rigger makes.
test('each action fails with a message on stderr where ssh exits 255', () => {
  const s = miniSetup('coord-mini-unreachable-');
  s.host.unreachable();
  s.host.unreached = true;
  for (const args of [['worktree', '12'], ['sync', '12'], ['run', '12', '--', 'npm', 'test'], ['remove', '12']]) {
    const result = s.mini(args);
    assert.notEqual(result.status, 0, args.join(' '));
    assert.notEqual(result.stderr.trim(), '', `${args.join(' ')}: a message on stderr`);
  }
});

for (const tool of ['git', 'npm']) {
  // Host reason: wiring. The shell stand-ins reserve real directories and invoke real commands.
  test(`second host ${tool} skips occupied call numbers and retries a lost reservation`, () => {
    const w = world('coord-call-log-');
    const host = secondHost(w);
    const log = join(w.base, 'occupied');
    writeFileSync(log, '');
    const shim = join(w.bin, 'mkdir');
    writeFileSync(shim, `#!/bin/sh
case "$1" in
  */${tool}-calls/[0-9]*)
    if [ -d "$1" ]; then printf '%s\\n' "$1" >> "$OCCUPIED"; fi
    if [ "$1" = "$COMPETING" ] && /bin/mkdir "$1"; then
      for part in cwd lock env; do printf 'other' > "$1/$part"; done
      printf 'competing\\n' > "$1/args"
      exit 1
    fi
    ;;
esac
exec /bin/mkdir "$@"
`, { mode: 0o755 });
    const invoke = (number, competing = '') => {
      const args = ['rev-parse', '--sq-quote', 'two words', '', String(number)];
      const result = run(w, join(host.bin, tool), args, {
        cwd: host.repo, env: { OCCUPIED: log, COMPETING: competing, CALL_NUMBER: String(number) },
      });
      assert.equal(result.status, 0, result.stderr);
      if (tool === 'git') assert.equal(result.stdout.trim(), `'two words' '' '${number}'`);
      return args;
    };
    const recorded = () => tool === 'git' ? host.gitCalls() : host.npmCalls().map(call => call.args);
    const expected = [1, 2, 3, 4].map(number => invoke(number));
    assert.deepEqual(recorded(), expected);
    if (tool === 'npm') {
      for (const [index, call] of host.npmCalls().entries()) {
        assert.equal(call.cwd, host.repo);
        assert.equal(call.lock, readFileSync(join(host.repo, 'package-lock.json'), 'utf8'));
        assert.ok(call.env.split('\n').includes('CALL_NUMBER=' + (index + 1)));
      }
    }
    assert.equal(readFileSync(log, 'utf8'), '');
    const last = invoke(6, join(host.bin, tool + '-calls', '5'));
    assert.deepEqual(recorded(), [...expected, ['competing'], last]);
  });
}

const REMOTE = launcher('codex-remote.sh');
const SESSION = '0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';

/**
 * A world whose variable lists `FIRST` and `SECOND`, each a host holding the launcher stand-ins, and
 * a `remote` that runs codex-remote.sh in it. `launched` is the one launch on `host`, once it has ended.
 */
function remoteSetup(prefix, { first: firstOptions, second: secondOptions } = {}) {
  const w = world(prefix);
  const first = launcherHost(w, { destination: FIRST, ...firstOptions });
  const second = launcherHost(w, { destination: SECOND, ...secondOptions });
  const remote = (args, env = {}, options = {}) => run(w, REMOTE, args, { env: { [VARIABLE]: `${FIRST} ${SECOND}`, ...env }, ...options });
  const launched = async (host, { pid }) => {
    assert.ok(await gone(pid), 'the stand-in has ended');
    const launches = host.launches();
    assert.deepEqual(launches.map((launch) => launch.pid), [pid], 'the one launch on that host is the pid printed');
    return launches[0];
  };
  return { w, first, second, remote, launched };
}

/** The four values codex-remote.sh prints, asserting stdout is exactly those lines and the exit 0. */
function startReport(result) {
  assert.equal(result.status, 0, result.stderr);
  const lines = /^host=(.*)\npid=([1-9][0-9]*)\nlog=(.*)\njsonl=(.*)\n$/.exec(result.stdout);
  assert.ok(lines, `the four lines: ${result.stdout}`);
  return { host: lines[1], pid: Number(lines[2]), log: lines[3], jsonl: lines[4] };
}

/** A path the host printed, with `~` as its home. */
const onHost = (host, path) => path.replace(/^~(?=\/)/, host.home);

/** Asserts a call failed with `status`, one non-empty stderr line and no stdout. */
function assertFailed(result, status, label) {
  assert.equal(result.status, status, `${label}: ${result.stderr}`);
  assert.match(result.stderr, /^[^\n]*\S[^\n]*\n$/, `${label}: one non-empty line on stderr`);
  assert.equal(result.stdout, '', `${label}: nothing on stdout`);
}

// Host reason: wiring; the launcher ssh starts on a second host depends on no decision Rigger makes.
test('codex-remote.sh judge starts codex-judge.sh with its arguments in the chosen host\'s fast-forwarded checkout, and prints where', async () => {
  const { first, second, remote, launched } = remoteSetup('coord-remote-judge-');
  assert.notEqual(headOf(second.repo), second.head, 'the checkout starts behind origin/main');
  const printed = startReport(remote(['--host', SECOND, 'judge', '12', '7', '1']));
  const launch = await launched(second, printed);
  assert.deepEqual(second.sshCalls().map(([destination]) => destination), [SECOND]);
  assert.deepEqual([launch.name, launch.args, launch.cwd], ['codex-judge.sh', ['12', '7', '1'], second.repo]);
  assert.equal(launch.head, second.head, 'HEAD was origin/main when the launcher started');
  assert.equal(printed.host, SECOND);
  const logs = join(second.home, 'GitHub', 'rigger-worktrees', 'coordinator-logs');
  assert.equal(onHost(second, printed.log), join(logs, 'remote-judge-12-codex-r1.out'));
  assert.equal(onHost(second, printed.jsonl), join(logs, 'judge-12-codex-r1.jsonl'));
  const output = readFileSync(onHost(second, printed.log), 'utf8');
  for (const stream of ['output', 'error']) assert.ok(output.includes(`launcher stand-in: ${stream}\n`), output);
  assert.deepEqual(first.launches(), []);
});

// Host reason: wiring; the launcher ssh starts on a second host depends on no decision Rigger makes.
test('codex-remote.sh maker starts codex-maker.sh with its card and branch on the first host', async () => {
  const { first, second, remote, launched } = remoteSetup('coord-remote-maker-');
  const printed = startReport(remote(['--host', FIRST, 'maker', '7', 'rigger-7']));
  const launch = await launched(first, printed);
  assert.deepEqual([launch.name, launch.args], ['codex-maker.sh', ['7', 'rigger-7']]);
  assert.match(printed.log, /\/remote-codex-7\.out$/);
  assert.match(printed.jsonl, /\/codex-7\.jsonl$/);
  assert.deepEqual(second.launches(), []);
});

// Host reason: wiring; the bytes ssh carries to a second host depend on no decision Rigger makes.
test('codex-remote.sh resume hands codex-resume.sh a file on the host holding the message file\'s exact bytes', async () => {
  const { w, second, remote, launched } = remoteSetup('coord-remote-resume-');
  const file = join(w.base, 'a message.md');
  const every = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
  const message = Buffer.concat([Buffer.from('It\'s "caf\u00e9"\n$HOME `id` \\n\nend\n__END__\r\n'), every, Buffer.from('\n\n')]);
  writeFileSync(file, message);
  const printed = startReport(remote(['--host', SECOND, 'resume', '7', SESSION, file]));
  const launch = await launched(second, printed);
  assert.equal(launch.name, 'codex-resume.sh');
  assert.deepEqual(launch.args.slice(0, 2), ['7', SESSION]);
  assert.equal(launch.args.length, 3);
  assert.ok(launch.args[2].startsWith(`${second.home}/`), launch.args[2]);
  assert.ok(launch.message.equals(message), 'the same bytes');
});

/** A value for each variable codex-remote.sh passes, awkward in each way a shell or a line could spoil. */
const PASSED = {
  JUDGE_ROLE: 'architect', JUDGE_NOTE: ' two  words, \'single\' "double"\nline 2 \\n $HOME `id` caf\u00e9\n\n', JUDGE_BRIEF: '55512345',
  NO_SUITE: '', NO_POST: '1', MAKER_NOTE: 'a marmalade note',
};

// Host reason: wiring; ssh's recorded arguments depend on no decision Rigger makes.
test('codex-remote.sh sends every ssh call the same command, whatever the action, arguments, variables and message', async () => {
  const { w, first, second, remote } = remoteSetup('coord-remote-argv-');
  const file = join(w.base, 'message.md');
  writeFileSync(file, 'tangerine\n');
  const secrets = ['987654', '876543', '765432', SESSION, 'tangerine', 'message.md', ...Object.values(PASSED).filter((value) => value.length > 1)];
  const env = { ...PASSED, NO_POST: 'quince', NO_SUITE: 'medlar' };
  const calls = [
    ['--host', SECOND, 'maker', '987654', 'rigger-987654'], ['--host', SECOND, 'judge', '876543', '987654', '765432'],
    ['--host', SECOND, 'resume', '987654', SESSION, file], ['--host', 'auto', 'judge', '876543', '987654', '765433'],
  ];
  occupy(first, true, 0);
  for (const args of calls) assert.ok(await gone(startReport(remote(args, env)).pid));
  const sent = second.sshCalls();
  for (const argv of sent) {
    for (const secret of [...secrets, 'quince', 'medlar']) assert.ok(!argv.join(' ').includes(secret), `${JSON.stringify(argv)} holds ${JSON.stringify(secret)}`);
    for (const action of ['maker', 'judge', 'resume']) assert.ok(!argv.join(' ').includes(action), `${JSON.stringify(argv)} holds ${action}`);
  }
  // The auto call's two probes come between the third start and the last.
  assert.deepEqual(sent.map(([destination]) => destination), [SECOND, SECOND, SECOND, FIRST, SECOND, SECOND]);
  assert.deepEqual([sent[1], sent[2], sent[5]], [sent[0], sent[0], sent[0]]);
});

// Host reason: wiring; the suite slot read over ssh depends on no decision Rigger makes.
test('codex-remote.sh --host auto starts the launcher on the host mini.sh pick prints', async () => {
  const { first, second, remote, launched } = remoteSetup('coord-remote-auto-');
  occupy(first, true, 1);
  const printed = startReport(remote(['--host', 'auto', 'judge', '12', '7', '1']));
  assert.equal(printed.host, SECOND);
  assert.equal((await launched(second, printed)).name, 'codex-judge.sh');
  assert.deepEqual(first.launches(), []);
});

// Host reason: wiring; ssh's exit 255 depends on no decision Rigger makes.
test('codex-remote.sh --host auto passes on pick\'s line naming an unreachable host, and exits 3 where no host answers', async () => {
  const { first, second, remote, launched } = remoteSetup('coord-remote-auto-down-');
  first.unreachable();
  const result = remote(['--host', 'auto', 'judge', '12', '7', '1']);
  const printed = startReport(result);
  assert.equal(printed.host, SECOND);
  assert.ok(result.stderr.split('\n').some((line) => line.includes(FIRST)), result.stderr);
  await launched(second, printed);
  second.unreachable();
  const none = remote(['--host', 'auto', 'judge', '12', '7', '2']);
  assert.equal(none.status, 3, none.stderr);
  assert.equal(none.stdout, '');
  assert.equal(second.launches().length + first.launches().length, 1, 'no second launch');
});

// Host reason: wiring; the environment a launcher gets over ssh depends on no decision Rigger makes.
test('codex-remote.sh passes the launcher each listed variable\'s exact value and no other variable', async () => {
  const { second, remote, launched } = remoteSetup('coord-remote-env-');
  const others = { RIGGER_WORKTREE_ROOT: '/caller/root', CODEX_LOG_DIR: '/caller/logs', RIGGER_REPO_URL: '/caller/repo', KUMQUAT: 'caller' };
  const printed = startReport(remote(['--host', SECOND, 'judge', '12', '7', '1'], { ...PASSED, ...others }));
  const { env } = await launched(second, printed);
  assert.deepEqual(Object.fromEntries(Object.keys(PASSED).map((name) => [name, env[name]])), PASSED);
  for (const name of Object.keys(others)) assert.equal(env[name], undefined, name);
  assert.match(printed.log, /\/remote-judge-12-codex-architect-r1\.out$/);
  assert.match(printed.jsonl, /\/judge-12-codex-architect-r1\.jsonl$/);
});

// Host reason: wiring; the environment a launcher gets over ssh depends on no decision Rigger makes.
test('codex-remote.sh leaves a listed variable the caller has not set unset, and the host\'s own log directory in force', async () => {
  const { second, remote, launched } = remoteSetup('coord-remote-unset-');
  const logs = join(second.home, 'other-logs');
  second.variables({ JUDGE_NOTE: 'the host\'s', CODEX_LOG_DIR: logs });
  const printed = startReport(remote(['--host', SECOND, 'judge', '12', '7', '1']));
  const { env } = await launched(second, printed);
  for (const name of Object.keys(PASSED)) assert.ok(!Object.hasOwn(env, name), `${name} is unset`);
  assert.equal(env.CODEX_LOG_DIR, logs);
  assert.equal(onHost(second, printed.jsonl), join(logs, 'judge-12-codex-r1.jsonl'));
});

/** The checkout with the launchers in it, so only the check under test keeps one from starting. */
const caughtUp = (host) => { gitIn(host.repo, 'pull', '-q', '--ff-only'); assert.equal(headOf(host.repo), host.head); };

/** Each state in which the host starts nothing: how it is made, and the words any of which names it. */
const BLOCKED_STARTS = {
  'whose HEAD is detached': [({ repo }) => gitIn(repo, 'checkout', '-q', '--detach'), /detached|branch/i],
  'on another branch': [({ repo }) => gitIn(repo, 'checkout', '-q', '-b', 'plum-branch'), /branch|\bmain\b/i],
  'with a changed tracked file': [({ repo }) => writeFileSync(join(repo, 'README'), 'mine\n'), /README|chang|modif|clean/i],
  'with a staged tracked file': [({ repo }) => { writeFileSync(join(repo, 'README'), 'mine\n'); gitIn(repo, 'add', 'README'); }, /README|chang|modif|clean/i],
  'whose main is ahead of origin/main': [({ repo }) => ownCommit(repo), /\bmain\b|ahead|commit/i],
  'whose main has diverged from origin/main': [({ repo }) => { gitIn(repo, 'reset', '-q', '--soft', 'HEAD^'); ownCommit(repo); }, /\bmain\b|diverge|fast-forward/i],
  'whose fetch fails': [({ origin }) => renameSync(origin, `${origin}.away`), /fetch|origin/i],
  'whose launcher cannot be executed': [({ repo }) => {
    gitIn(repo, 'config', 'core.fileMode', 'false');
    chmodSync(join(repo, 'tools', 'coordinator', 'codex-judge.sh'), 0o644);
  }, /codex-judge\.sh|launch|start|exec/i],
  'whose log cannot be opened': [({ home }) => mkdirSync(join(home, 'GitHub', 'rigger-worktrees', 'coordinator-logs', 'remote-judge-12-codex-r1.out'), { recursive: true }), /\blog\b|output|\.out\b/i],
};
for (const [state, [make, named]] of Object.entries(BLOCKED_STARTS)) {
  // Host reason: wiring; the real git and exec on a second host depend on no decision Rigger makes.
  test(`codex-remote.sh exits 1 naming the cause and starts nothing for a host ${state}`, () => {
    const { second, remote } = remoteSetup('coord-remote-blocked-');
    caughtUp(second);
    make(second);
    const head = headOf(second.repo);
    const result = remote(['--host', SECOND, 'judge', '12', '7', '1']);
    assertFailed(result, 1, state);
    assert.match(result.stderr, named);
    assert.equal(headOf(second.repo), head, 'HEAD is where it was');
    assert.ok(!existsSync(join(second.home, 'launches')), 'no launcher ran');
  });
}

// Host reason: OS behaviour; SIGHUP to a remote process group depends on no decision Rigger makes.
test('codex-remote.sh starts a launcher that outlives a SIGHUP to ssh\'s remote process group', async (t) => {
  const { second, remote } = remoteSetup('coord-remote-hup-', { second: { held: true } });
  t.after(second.release);
  second.hangup();
  const { pid } = startReport(remote(['--host', SECOND, 'judge', '12', '7', '1']));
  await until(() => second.launches().length === 1 || !alive(pid), t);
  assert.ok(alive(pid), 'the launcher is alive after the call returned');
  const [launch] = second.launches();
  assert.equal(launch.pid, pid);
  assert.ok(!launch.ended(), 'it is still running, unreleased');
  second.release();
  assert.ok(await gone(pid), 'the launcher ended once released');
  assert.ok(launch.ended(), 'it ended by itself, not by the signal');
});

/**
 * An environment in which codex-remote.sh and what it runs in bash can write no byte to a file, as on a
 * full disk, from the moment ssh has returned, or from the start where `whole` is set. bash reads
 * `BASH_ENV` before a script. The limit is `ulimit -f 0`, whose signal is ignored so that a write
 * fails as one to a full disk does. ssh itself, which stands for another machine, is never limited.
 * `confirm()` asserts a write was refused.
 */
function withoutStorage(w, { whole = false } = {}) {
  const [file, probe] = ['no-storage.sh', 'no-storage-probe'].map((name) => join(w.base, name));
  const calls = join(w.bin, 'ssh-calls');
  rmSync(calls, { force: true });
  rmSync(probe, { force: true });
  const limit = `trap - DEBUG; trap '' XFSZ; ulimit -S -f 0; /bin/echo x 2>/dev/null > '${probe}'`;
  // The DEBUG trap runs in the script's own shell, which waits for ssh, so it first sees the call after it.
  writeFileSync(file, whole
    ? `${limit}\nssh() { ulimit -S -f unlimited; command ssh "$@"; }\n`
    : `limit() { ${limit}; }\ntrap '[ ! -e "${calls}" ] || limit' DEBUG\n`);
  return { env: { BASH_ENV: file }, confirm: () => assert.equal(readFileSync(probe, 'utf8'), '', 'a write was refused') };
}

// Host reason: wiring; ssh's exit status and a closed pipe depend on no decision Rigger makes.
test('codex-remote.sh exits 0 for a started launcher though the connection then drops, its stdout or stderr is closed or no file can be written', async (t) => {
  const { w, first, second, remote, launched } = remoteSetup('coord-remote-late-');
  second.drops();
  assert.equal(startReport(remote(['--host', SECOND, 'judge', '12', '7', '1'])).host, SECOND);
  const unwritableAfter = withoutStorage(w);
  const after = startReport(remote(['--host', SECOND, 'judge', '12', '7', '1'], unwritableAfter.env));
  unwritableAfter.confirm();
  assert.ok(await gone(after.pid));
  assert.ok(second.launches().some(({ pid }) => pid === after.pid), 'the reported launcher ran');
  // The dropped connection rules the second host out of pick, so auto starts this one on the first.
  const unwritable = withoutStorage(w, { whole: true });
  const throughout = startReport(remote(['--host', 'auto', 'judge', '12', '7', '1'], unwritable.env));
  unwritable.confirm();
  assert.equal(throughout.host, FIRST);
  assert.equal((await launched(first, throughout)).name, 'codex-judge.sh');
  let launches = 2;
  for (const closed of ['>&-', '2>&-', '>&- 2>&-', '> >(exec true)']) {
    const result = run(w, '/bin/bash', ['-c', `"$0" --host "$1" judge 12 7 2 ${closed}`, REMOTE, SECOND], { env: { [VARIABLE]: SECOND } });
    assert.equal(result.status, 0, `${closed}: ${result.stderr}`);
    launches += 1;
    await until(() => second.launches().length === launches && second.launches().every((launch) => launch.ended()), t);
    if (closed === '>&-') assert.match(result.stderr, /^[^\n]+\n$/, 'one stderr line holds the report');
    if (closed === '>&-') assert.ok(second.launches().some(({ pid }) => new RegExp(`\\b${pid}\\b`).test(result.stderr)), `names the pid: ${result.stderr}`);
  }
});

// Host reason: wiring; ssh's exit 255 depends on no decision Rigger makes.
test('codex-remote.sh exits 3 with one line naming the host where ssh exits 255', () => {
  const { second, remote } = remoteSetup('coord-remote-unreachable-');
  second.unreachable();
  const result = remote(['--host', SECOND, 'judge', '12', '7', '1']);
  assertFailed(result, 3, 'unreachable');
  assert.ok(result.stderr.includes(SECOND), result.stderr);
});

// Host reason: wiring; a connection lost under ssh depends on no decision Rigger makes.
test('codex-remote.sh exits 3 with one line naming the host where the connection ends while the launcher is starting', async (t) => {
  const { second, remote } = remoteSetup('coord-remote-midstart-');
  second.cuts();
  const result = remote(['--host', SECOND, 'judge', '12', '7', '1']);
  assertFailed(result, 3, 'cut off');
  assert.ok(result.stderr.includes(SECOND), result.stderr);
  await until(() => second.launches().length === 1 && second.launches()[0].ended(), t);
});

// Host reason: wiring; ssh's exit 255 depends on no decision Rigger makes.
test('codex-remote.sh exits 1 naming the cause where a check failed on the host and the connection then drops', () => {
  const { w, second, remote } = remoteSetup('coord-remote-failed-drop-');
  caughtUp(second);
  gitIn(second.repo, 'checkout', '-q', '-b', 'plum-branch');
  second.drops();
  const result = remote(['--host', SECOND, 'judge', '12', '7', '1']);
  assertFailed(result, 1, 'failed, then dropped');
  assert.match(result.stderr, /branch|\bmain\b/i);
  const unwritable = withoutStorage(w);
  const full = remote(['--host', SECOND, 'judge', '12', '7', '1'], unwritable.env);
  unwritable.confirm();
  assertFailed(full, 1, 'failed, then dropped, with no local storage');
  assert.match(full.stderr, /branch|\bmain\b/i);
  assert.deepEqual(second.launches(), []);
});

const SOME_FILE = 'message.md';
/** Each call codex-remote.sh refuses, with what the variable lists where it is not both hosts. */
const REFUSED_CALLS = {
  '--host missing': [['judge', '12', '7', '1']],
  '--host missing with one host listed': [['judge', '12', '7', '1'], SECOND],
  '--host with an unlisted value': [['--host', DESTINATION, 'judge', '12', '7', '1']],
  '--host with no value': [['--host']],
  'an invalid host list': [['--host', SECOND, 'judge', '12', '7', '1'], `${SECOND} -bad`],
  'no action': [['--host', SECOND]],
  'an unknown action': [['--host', SECOND, 'retry', '7', 'rigger-7']],
  'judge with two arguments': [['--host', SECOND, 'judge', '12', '7']],
  'judge with four arguments': [['--host', SECOND, 'judge', '12', '7', '1', '1']],
  'maker with another card\'s branch': [['--host', SECOND, 'maker', '7', 'rigger-8']],
  ...Object.fromEntries(['012', '-1', '1a'].flatMap((bad) => [
    [`a judge's PR of ${bad}`, [['--host', SECOND, 'judge', bad, '7', '1']]],
    [`a judge's card of ${bad}`, [['--host', SECOND, 'judge', '12', bad, '1']]],
    [`a judge's round of ${bad}`, [['--host', SECOND, 'judge', '12', '7', bad]]],
    [`a maker's card of ${bad}`, [['--host', SECOND, 'maker', bad, `rigger-${bad}`]]],
    [`a resume's card of ${bad}`, [['--host', SECOND, 'resume', bad, SESSION, SOME_FILE]]],
  ])),
  'a session id holding /': [['--host', SECOND, 'resume', '7', 'a/b', SOME_FILE]],
  'a session id holding a space': [['--host', SECOND, 'resume', '7', 'a b', SOME_FILE]],
  'a message file that does not exist': [['--host', SECOND, 'resume', '7', SESSION, 'absent.md']],
  'a judge role that is no file name': [['--host', SECOND, 'judge', '12', '7', '1'], undefined, { JUDGE_ROLE: 'a/b\nc' }],
};
for (const [call, [args, listed = `${FIRST} ${SECOND}`, env = {}]] of Object.entries(REFUSED_CALLS)) {
  // Host reason: wiring; codex-remote.sh's refusals before ssh depend on no decision Rigger makes.
  test(`codex-remote.sh refuses ${call} before any ssh call`, () => {
    const w = world('coord-remote-refuse-');
    const host = secondHost(w);
    writeFileSync(join(w.base, SOME_FILE), 'go on\n');
    assertRefused(host, run(w, REMOTE, args, { env: { [VARIABLE]: listed, ...env } }), null, call);
  });
}

// Host reason: wiring; codex-remote.sh's refusals before ssh depend on no decision Rigger makes.
test('codex-remote.sh refuses to resume on an automatically chosen host, naming resume', () => {
  const w = world('coord-remote-resume-auto-');
  const host = secondHost(w);
  writeFileSync(join(w.base, SOME_FILE), 'go on\n');
  assertRefused(host, run(w, REMOTE, ['--host', 'auto', 'resume', '7', SESSION, SOME_FILE], { env: { [VARIABLE]: `${FIRST} ${SECOND}` } }), 'resume', 'resume with auto');
});

// Host reason: wiring; real executable identities and calls through private bins have no product decision counterpart.
test('second hosts reuse prepared executable bytes but keep their call records and controls private', () => {
  const tools = ['git', 'npm', 'login-shell'];
  const identity = (host, tool) => {
    const path = join(host.bin, tool);
    const info = lstatSync(path);
    assert.ok(info.isFile(), tool);
    return { device: info.dev, inode: info.ino, mode: info.mode & 0o777, bytes: readFileSync(path) };
  };
  const records = (host) => [host.gitCalls(), host.npmCalls().map(({ args }) => args), host.shellCalls()];
  const invoke = (host, value, fails) => {
    const git = ['-c', `probe.name=${value}`, 'config', '--get', 'probe.name'];
    const npm = ['ci', value];
    const shell = ['-l', '-c', `echo '${value}'`];
    const call = (tool, args) => spawnSync(join(host.bin, tool), args, { env: gitEnvironment(), cwd: host.repo, encoding: 'utf8' });
    const before = records(host);
    assert.equal(call('git', git).stdout, value + '\n');
    assert.equal(call('npm', npm).status, fails ? 1 : 0);
    assert.equal(call('login-shell', shell).stdout, value + '\n');
    assert.deepEqual(records(host), [[...before[0], git], [...before[1], npm], [...before[2], shell.join(' ')]]);
  };
  const another = hostsFromSeed();
  for (const [make, other] of [[secondHost, another.launcherHost], [launcherHost, another.secondHost]]) {
    const w = world('coord-command-');
    const first = make(w, { destination: FIRST });
    const peer = other(w, { destination: SECOND });
    assert.notEqual(first.bin, peer.bin);
    const originals = tools.map(tool => identity(first, tool));
    for (const [index, tool] of tools.entries()) {
      assert.deepEqual(identity(peer, tool), originals[index], `repeated preparation of ${tool}`);
      assert.equal(originals[index].mode & 0o222, 0, tool);
      assert.equal(originals[index].mode & 0o500, 0o500, tool);
    }
    writeFileSync(join(first.bin, 'npm-ci-fails'), '');
    writeFileSync(join(first.bin, 'npm-ci-output'), 'private');
    invoke(first, 'first host', true);
    assert.equal(readFileSync(join(first.repo, 'install-artifact'), 'utf8'), 'private');
    assert.deepEqual(records(peer), [[], [], []]);
    const saved = records(first);
    for (const tool of tools) {
      const path = join(first.bin, tool);
      rmSync(path);
      writeFileSync(path, '#!/bin/sh\nexit 23\n', { flag: 'wx', mode: 0o755 });
    }
    invoke(peer, 'peer host', false);
    const peerRecords = records(peer);
    const later = make(w, { destination: 'later' });
    assert.deepEqual(records(later), [[], [], []]);
    invoke(later, 'later host', false);
    assert.deepEqual(records(first), saved);
    assert.deepEqual(records(peer), peerRecords);
    for (const host of [peer, later]) {
      assert.deepEqual(tools.map(tool => identity(host, tool)), originals);
      assert.equal(existsSync(join(host.repo, 'install-artifact')), false);
    }
  }
});
