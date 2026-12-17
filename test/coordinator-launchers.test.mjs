// ABOUTME: Tests the coordinator's Codex launchers in tools/coordinator/ against stub `codex` and
// `gh`: where each clones, logs and writes, and that each hands Codex what the source copy did.
// It also starts the `gh` function, as a Claude Code and a Codex session would, with a stand-in `gh`.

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

import { TOOLS, answer, assertToolingClean, codexCalls, forge, run, world } from './coordinator-fixtures.mjs';
import { gateWorkflow, ghCalls, pinGate } from './coordinator-fixtures.mjs';
import { ghCommand, ghCommandsIn } from './coordinator-fixtures.mjs';
import { postWorld, referenceHeadings } from './coordinator-fixtures.mjs';
import { cloneInto, gitIn } from './git-repository.mjs';
import { repositoryAt } from './git-repository.mjs';
import { SOURCE, sourceText } from './coordinator-source.mjs';
import { parseMarker } from '../src/workflow/marker.mjs';
import { acceptanceDigest } from '../src/workflow/marker.mjs';
import { ALLOW, COMMANDS, GH_VERSION } from '../tools/coordinator/post-check.mjs';

const LAUNCHERS = process.env.CODEX_TOOLS_DIR || TOOLS;
const launcher = (name) => join(LAUNCHERS, name);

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
  assert.ok(prompt.includes(`\`${join(LAUNCHERS, 'suite-slot.sh')} 7-maker -- `), 'the slot line names the suite-slot.sh beside the launcher');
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
  assert.ok(prompt.includes(`\`${join(LAUNCHERS, 'suite-slot.sh')} 12-reviewer-r1 -- `), 'the slot line names the suite-slot.sh beside the launcher');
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
    assert.deepEqual(startFiles(call), [join(LAUNCHERS, 'post-check'), join(LAUNCHERS, 'post-check', 'bash-env.sh')], name);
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
 */
const placed = (text) => text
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
  const tools = join(w.base, copy);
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
    writeFileSync(join(w.base, 'message.md'), 'carry on\n');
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
