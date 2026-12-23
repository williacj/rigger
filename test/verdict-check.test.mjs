// ABOUTME: Tests the check a dispatched judge runs on its written verdict before posting it: each
// case of the table "Checking a verdict", the check's answer beside the gate's reading of the same
// comment, and the script the instruction names.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import template from '../templates/rigger.config.mjs';
import { roleDispatch } from '../src/execution/role.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { invocation as claudeInvocation } from '../src/substrate/providers/claude.mjs';
import { gateAnswer } from '../src/workflow/gate.mjs';
import { checkVerdict } from '../src/workflow/verdict-check.mjs';
import { judgeAnswer } from '../src/workflow/judges.mjs';
import { dispatched } from '../src/workflow/marker.mjs';
import { verdictCheck } from '../scripts/verdict-check.mjs';
import { manualClock } from './clock-report-world.mjs';
import { repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const CARD = 42;
const PULL = 77;
const HEAD = 'a'.repeat(40);
const OTHER_HEAD = 'c'.repeat(40);
const DIGEST = 'b'.repeat(64);
const OTHER_DIGEST = 'f'.repeat(64);
const DISPATCH = 'd-11111111-2222-3333-4444-555555555555';
const OTHER_DISPATCH = 'd-99999999-8888-7777-6666-555555555555';
const EVIDENCE = 'e'.repeat(64);
const OTHER_EVIDENCE = '0'.repeat(64);

/** What the instruction gives the check, for a judge `reviewer` required to run on `codex`, over two items. */
const GIVEN = { card: CARD, pull: PULL, head: HEAD, digest: DIGEST, count: 2, role: 'reviewer', provider: 'codex', dispatch: DISPATCH, evidence: EVIDENCE };

/** A verdict filled in as the instruction asks, its lines written out by hand rather than composed. */
const FILLED = [
  'Sound: the widget is blue.',
  '```rigger-marker',
  `card: ${CARD}`,
  `pull: ${PULL}`,
  `head: ${HEAD}`,
  `digest: ${DIGEST}`,
  'role: reviewer',
  'provider: codex',
  'verdict: sound',
  'item 1: met',
  'item 2: met',
  'coverage: covered',
  `dispatch: ${DISPATCH}`,
  `evidence: ${EVIDENCE}`,
  '```',
  'The findings follow the block.',
];

/** The filled verdict with each line `change` answers for, by its key or its text, in its place; `null` drops it. */
function edited(change = {}) {
  return FILLED.flatMap((line) => {
    const key = /^([A-Za-z]+|item \d+):/.exec(line)?.[1] ?? line;
    if (!Object.hasOwn(change, key)) return [line];
    const replaced = change[key];
    return replaced === null ? [] : [].concat(replaced);
  });
}

const LF = (lines) => lines.join('\n');

/**
 * The rows of "Checking a verdict": each written comment, and either `readable` or the texts the
 * check's refusal must name. V8 is one row per field the block requires.
 */
const ROWS = [
  { row: 'V1', body: LF(FILLED), readable: true },
  { row: 'V2', body: LF(edited({ verdict: 'verdict: needs revision', coverage: ['coverage: covered', 'toSound: paint the widget blue'] })), readable: true },
  { row: 'V3', body: LF(edited({ verdict: 'verdict: critical', coverage: ['coverage: covered', 'toSound: the owner must choose a colour'] })), readable: true },
  { row: 'V4', body: LF(['Sound: the widget is blue.', '', ...FILLED.slice(1)]), names: ['line 3', 'line 2'] },
  { row: 'V5, two blank lines', body: LF(['Sound: the widget is blue.', '', '', ...FILLED.slice(1)]), names: ['line 4', 'line 2'] },
  { row: 'V5, prose', body: LF(['Sound: the widget is blue.', 'More prose before the block.', ...FILLED.slice(1)]), names: ['line 3', 'line 2'] },
  { row: 'V6', body: FILLED.join('\r\n'), readable: true },
  { row: 'V7', body: FILLED.map((line, at) => `${line}${at % 2 === 0 ? '\r\n' : '\n'}`).join(''), readable: true },
  ...['card', 'pull', 'head', 'digest', 'role', 'verdict', 'coverage'].map((field) => ({ row: `V8, ${field}`, body: LF(edited({ [field]: null })), names: [`field ${field} is missing`] })),
  { row: 'V9', body: LF(edited({ head: `head: ${OTHER_HEAD}` })), names: [OTHER_HEAD, HEAD] },
  { row: 'V10', body: LF(edited({ digest: `digest: ${OTHER_DIGEST}` })), names: [OTHER_DIGEST, DIGEST] },
  { row: 'V11, more items', body: LF(edited({ 'item 2': ['item 2: met', 'item 3: met'] })), names: ['3 items', 'has 2'] },
  { row: 'V11, fewer items', body: LF(edited({ 'item 2': null })), names: ['rules 1 item,', 'has 2'] },
  { row: 'V12', body: LF(FILLED.slice(0, -2)), names: ['never closed'] },
  { row: 'V13', body: LF(['```', ...FILLED.slice(1)]), names: ['line 1 opens a fence'] },
  { row: 'V14, coverage', body: LF(edited({ coverage: 'coverage: insufficient' })), names: ['coverageReason'] },
  { row: 'V14, toSound', body: LF(edited({ verdict: 'verdict: needs revision' })), names: ['toSound'] },
  { row: 'V15', body: LF(edited({ verdict: 'verdict: sound ' })), names: ['field verdict'] },
  { row: 'V16', body: LF([...FILLED, ...FILLED.slice(1, -1)]), names: ['two marker blocks'] },
  { row: 'V17', body: LF(edited({ coverage: ['coverage: covered', 'all good here'] })), names: ['"all good here"'] },
  { row: 'V18', body: LF(edited({ coverage: ['coverage: covered', 'colour: blue'] })), names: ['field colour'] },
  { row: 'V19', body: LF(edited({ coverage: ['coverage: covered', 'coverage: covered'] })), names: ['field coverage is given twice'] },
  { row: 'V20, out of range', body: LF(edited({ 'item 2': 'item 3: met' })), names: ['item 3'] },
  { row: 'V20, given twice', body: LF(edited({ 'item 2': ['item 1: met', 'item 2: met'] })), names: ['item 1 is given twice'] },
  { row: 'V20, ruled otherwise', body: LF(edited({ 'item 2': 'item 2: partly' })), names: ['item 2', '"partly"'] },
  { row: 'V21', body: LF(edited({ verdict: 'verdict: Sound' })), names: ['field verdict', '"Sound"'] },
  { row: 'V22, card', body: LF(edited({ card: 'card: 43' })), names: ['card 43', 'gives 42'] },
  { row: 'V22, pull', body: LF(edited({ pull: 'pull: 78' })), names: ['pull 78', 'gives 77'] },
  { row: 'V23', body: LF(edited({ role: 'role: architect' })), names: ['role architect', 'gives reviewer'] },
  { row: 'V24, absent', body: LF(edited({ provider: null })), names: ['requires codex'] },
  { row: 'V24, other', body: LF(edited({ provider: 'provider: claude' })), names: ['requires codex'] },
  { row: 'V25', body: '', names: ['empty'] },
  { row: 'V26, other', body: LF(edited({ dispatch: `dispatch: ${OTHER_DISPATCH}` })), names: ['field dispatch', OTHER_DISPATCH, DISPATCH] },
  { row: 'V26, absent', body: LF(edited({ dispatch: null })), names: ['field dispatch', DISPATCH] },
  { row: 'V27, other', body: LF(edited({ evidence: `evidence: ${OTHER_EVIDENCE}` })), names: ['field evidence', OTHER_EVIDENCE, EVIDENCE] },
  { row: 'V27, absent', body: LF(edited({ evidence: null })), names: ['field evidence', EVIDENCE] },
];

/** The refusals the gate gives for a ruling it read; any other refusal is the gate not reading the verdict. */
const RULING = /^(?:verdict |coverage insufficient: |item \d+ unmet$)/;

/** The gate's answer where `body` is the only comment on the pull request, by an account with write access. */
const gateOn = (body) => gateAnswer({
  comments: [{ body, createdAt: '2026-12-22T12:00:00Z', id: 'IC_verdict', author: 'judge', permission: 'write', edited: false }],
  card: CARD, pull: PULL, head: HEAD, digest: DIGEST, count: 2, judges: [{ role: 'reviewer', provider: 'codex' }], checks: {},
});

// proves R-LOOP-46, R-LOOP-47
test('the check answers each row of "Checking a verdict" as its table gives it, naming what the row names', (t) => {
  for (const { row, body, readable, names } of ROWS) {
    const checked = checkVerdict(body, GIVEN);
    t.diagnostic(`c1800 ${row}: ${JSON.stringify(checked)}`);
    if (readable) {
      assert.deepEqual(checked, { readable: true }, row);
      continue;
    }
    assert.equal(checked.readable, false, row);
    const said = checked.faults.join('\n');
    for (const name of names) assert.ok(said.includes(name), `${row}: the refusal does not name ${name}: ${said}`);
  }
});

// proves R-LOOP-46, R-GATE-4, R-GATE-6
test('for rows V1 to V25 the check reads readable exactly where the gate reads the comment as the judge\'s verdict, and the gate admits only V1, V6 and V7', () => {
  const gated = ROWS.filter(({ row }) => !/^V2[67]/.test(row));
  assert.equal(gated.length, ROWS.length - 4, 'rows V26 and V27 are the only rows the gate reads as a verdict while the check refuses');
  for (const { row, body } of gated) {
    const answer = gateOn(body);
    const read = answer.admit || answer.refusals.every(({ reason }) => RULING.test(reason));
    assert.equal(checkVerdict(body, GIVEN).readable, read, `${row}: ${JSON.stringify(answer)}`);
    if (['V1', 'V6', 'V7'].includes(row)) assert.deepEqual(answer, { admit: true }, row);
    else assert.equal(answer.admit, false, row);
  }
  assert.deepEqual(gateOn(ROWS.find(({ row }) => row === 'V2').body).refusals, [{ judge: 'reviewer', reason: 'verdict needs revision' }]);
  assert.deepEqual(gateOn(ROWS.find(({ row }) => row === 'V3').body).refusals, [{ judge: 'reviewer', reason: 'verdict critical' }]);
});

/** The template's config, which `init` writes, and a Review card of `kind` under it, with one open pull request. */
const TEMPLATE_HEAD = '1'.repeat(40);
const TEMPLATE_BODY = '## Acceptance\n\n- The verb prints its help.\n- The verb exits 0.\n';
const reviewCard = (kind) => ({
  number: 7, title: 'Add a verb', body: TEMPLATE_BODY, labels: template.kinds[kind].select.labels, column: 'Review',
  forge: {
    stage: 'review', line: 'rigger-7', branch: true, open: [{ number: 70, head: TEMPLATE_HEAD, base: 'main' }], merged: [], closed: [],
    pull: { status: 'fulfilled', value: { number: 70, base: '2'.repeat(40), head: TEMPLATE_HEAD } },
    diff: { status: 'fulfilled', value: 'diff --git a/src/verb.mjs b/src/verb.mjs\n+export const verb = 1;\n' },
    comments: { status: 'fulfilled', value: [] },
  },
});

/** Each agent judge Rigger dispatches under the template's config, one answer per role, with dispatch id `id` filled in. */
function templateJudges(id) {
  const sink = openSink({ directory: temporaryDirectory('rigger-verdict-check-'), run: 'r-test', now: () => 0 });
  const judges = new Map();
  for (const kind of Object.keys(template.kinds)) {
    const next = judgeAnswer(reviewCard(kind), template.kinds, template.epicLabel, { roles: template.roles, provisioning: template.provisioning, sink });
    for (const judge of next.judges ?? []) if (!judges.has(judge.role)) judges.set(judge.role, dispatched(judge, id));
  }
  return judges;
}

/** The verdict the instruction's block asks for, filled in sound with every item met, its block on line 2 or, for `gap`, on line 3. */
function filledFrom(instruction, { gap = false } = {}) {
  const lines = instruction.split('\n');
  const open = lines.indexOf('```rigger-marker');
  const block = lines.slice(open, lines.indexOf('```', open + 1) + 1)
    .filter((line) => !/^(?:coverageReason|toSound): /.test(line))
    .map((line) => line.replace(/^verdict: <.*>$/, 'verdict: sound').replace(/^(item \d+): <.*>$/, '$1: met').replace(/^coverage: <.*>$/, 'coverage: covered'));
  return ['Sound.', ...(gap ? [''] : []), ...block, ''].join('\n');
}

/** The shipped script, by the path the instruction must name. */
const SCRIPT = fileURLToPath(new URL('../scripts/verdict-check.mjs', import.meta.url));

/**
 * Runs `command`, one shell line of plain words, as `node` would run it in `directory`: the script it
 * names, in this process, with each relative path argument read under `directory`. The deterministic
 * tier starts no `node`; the gated live runs start the line itself in a judge's shell.
 */
function ran(command, directory) {
  const [program, script, ...argv] = command.split(' ');
  assert.ok(/^[A-Za-z0-9/._+=:@ -]+$/.test(command), `the check is no line of plain words: ${command}`);
  assert.deepEqual([program, script], ['node', SCRIPT], command);
  const { status, lines } = verdictCheck(argv.map((word, at) => (at === 0 && !isAbsolute(word) ? join(directory, word) : word)));
  return { status, stdout: `${lines.join('\n')}\n`, stderr: '' };
}

// proves R-LOOP-46
test('the instruction Rigger gives each judge role init writes names the check, asks it to post only a verdict the check reads, and to post anew rather than edit', () => {
  const id = 'd-12345678-9abc-def0-1234-56789abcdef0';
  const judges = templateJudges(id);
  const declared = new Set(Object.values(template.kinds).flatMap(({ judges: panel }) => panel).filter((role) => role !== 'owner'));
  assert.deepEqual([...judges.keys()].sort(), [...declared].sort(), 'every agent judge role the template declares is dispatched under some kind');
  for (const [role, { instruction, check }] of judges) {
    assert.ok(instruction.includes(`\`${check}\``), `${role}: the instruction does not name the command it is granted: ${instruction}`);
    assert.ok(check.includes(`--dispatch ${id}`) && instruction.includes(`dispatch: ${id}`), `${role}: the dispatch id is not filled in`);
    assert.match(instruction, /Post only a comment the check reads as readable/, role);
    assert.match(instruction, /Never edit a comment you have posted: post a new one instead\./, role);
    const directory = temporaryDirectory('rigger-verdict-file-');
    writeFileSync(join(directory, '.rigger-verdict.md'), filledFrom(instruction));
    const readable = ran(check, directory);
    assert.deepEqual([readable.status, readable.stdout], [0, 'readable\n'], `${role}: ${readable.stderr}`);
    writeFileSync(join(directory, '.rigger-verdict.md'), filledFrom(instruction, { gap: true }));
    const refused = ran(check, directory);
    assert.equal(refused.status, 1, `${role}: ${refused.stdout}${refused.stderr}`);
    assert.match(refused.stdout, /^refused\n/);
    assert.match(refused.stdout, /opens on line 3, where it must open on line 2/);
  }
});

/**
 * The host L0 runs git under here: real git, which exits naturally, a logical clock, and the
 * documented answers that a process group is then absent, so the deterministic tier signals nothing.
 */
const gitHost = {
  ...realHost,
  clock: { ...manualClock(), pause: async () => {} },
  signal() { throw Object.assign(new Error('no process'), { code: 'ESRCH' }); },
  execFile(_command, _args, _options, done) {
    queueMicrotask(() => done(Object.assign(new Error('no process'), { code: 1 }), '', ''));
    return { stdout: { destroy() {} }, stderr: { destroy() {} } };
  },
};

/** The `--settings` JSON a Claude Code invocation carries. */
const settingsOf = ({ args }) => JSON.parse(args[args.indexOf('--settings') + 1]);

// proves R-LOOP-46
test('a Claude judge L1 dispatches holds the merge base\'s permissions and one rule more, the exact check its instruction names, and every deny rule', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // L0's deadlines stay logical; git and the file system are real.
  const id = 'd-12345678-9abc-def0-1234-56789abcdef0';
  const root = realpathSync.native(temporaryDirectory('rigger-verdict-grant-'));
  const cwd = join(root, 'main');
  mkdirSync(join(cwd, '.claude', 'agents'), { recursive: true });
  copyFileSync(new URL('../templates/claude/settings.json', import.meta.url), join(cwd, '.claude', 'settings.json'));
  writeFileSync(join(cwd, '.claude', 'agents', 'reviewer.md'), '# The reviewer.\n');
  const repository = repositoryAt(join(root, 'repository'));
  mkdirSync(join(root, 'scratch'));
  const sink = openSink({ directory: join(root, 'state'), run: 'r-test', now: () => 0 });
  const judge = templateJudges(id).get('reviewer');
  const handed = [];
  const claude = { invocation: async (request) => { handed.push(request); return claudeInvocation(request); } };
  const given = await roleDispatch({ host: gitHost, answer: judge, cwd, directory: root, scratch: join(root, 'scratch'), repository, reach: [], env: {}, sink, id, card: 7, judge: true, adapters: { claude } });
  const { commands, ...unchecked } = handed[0];
  const before = settingsOf(await claudeInvocation(unchecked)).permissions;
  const after = settingsOf(given).permissions;
  assert.deepEqual(commands, [judge.check]);
  assert.deepEqual(after, { ...before, allow: [...before.allow, `Bash(${judge.check})`] }, 'the judge gains exactly the check its instruction names');
  for (const rule of before.deny) assert.ok(after.deny.includes(rule), rule);
});
