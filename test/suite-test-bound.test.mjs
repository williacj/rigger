// ABOUTME: Runs the deterministic tier over fixtures it writes at run time, a test with a longer
// timeout of its own and a test and a hook that never settle, and reads each run's report of the
// per-test bound before ending the run it started.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { temporaryDirectory } from './temporary-directory.mjs';
import { LSOF } from '../src/substrate/process.mjs';
import { KEPT_UP_TRACE } from './l7-trace.mjs';

// The per-test value each fixture run is given, through test/suite.sh's own declaration.
const BOUND = 5_000;
// The acceptance's allowance past the bound for the run to report the failure (#1615).
const ALLOWANCE = 60_000;

/**
 * Each cell's fixture: a file on no list, so it may start only `git` and `tar` and arm no timer.
 * Each records, at `started`, the wall-clock time its test or hook began. P1 and P2 hold a live
 * handle, a watch on their own directory, so the worker's event loop stays open while they hang,
 * and P1 traces its wait as the kept-up-verb tests do. P2's hook is of the `kind` given, on the
 * file. O1's test declares a timeout of its own equal to the per-test value, holds no handle, and
 * never settles, so its run ends once Node has failed it.
 */
const CELLS = {
  C0: (started) => [
    "import { test } from 'node:test';",
    "import { writeFileSync } from 'node:fs';",
    `test('C0 outlasts the per-test value within its own timeout', { timeout: ${3 * BOUND} }, async () => {`,
    `  writeFileSync(${JSON.stringify(started)}, String(Date.now()));`,
    `  const until = performance.now() + ${BOUND + 1_000};`,
    '  while (performance.now() < until) await new Promise((resolve) => setImmediate(resolve));',
    '});',
  ],
  P1: (started, directory) => [
    "import { test } from 'node:test';",
    "import { watch, writeFileSync } from 'node:fs';",
    `import { keptUpTrace } from ${JSON.stringify(pathToFileURL(realpathSync.native('test/l7-trace.mjs')).href)};`,
    `watch(${JSON.stringify(directory)});`,
    "test('P1 never settles', async () => {",
    `  writeFileSync(${JSON.stringify(started)}, String(Date.now()));`,
    "  await keptUpTrace('P1 never settles')('a wait no process answers', new Promise(() => {}));",
    '});',
  ],
  P2: (started, directory, kind) => [
    `import { ${kind}, test } from 'node:test';`,
    "import { watch, writeFileSync } from 'node:fs';",
    `watch(${JSON.stringify(directory)});`,
    `${kind}(() => {`,
    `  writeFileSync(${JSON.stringify(started)}, String(Date.now()));`,
    '  return new Promise(() => {});',
    '});',
    "test('P2 waits behind a hook that never settles', () => {});",
  ],
  O1: (started) => [
    "import { test } from 'node:test';",
    "import { writeFileSync } from 'node:fs';",
    `test('O1 never settles within its own timeout', { timeout: ${BOUND} }, () => {`,
    `  writeFileSync(${JSON.stringify(started)}, String(Date.now()));`,
    '  return new Promise(() => {});',
    '});',
  ],
};

/** test/suite.sh with the per-test value a fixture run is given, where the script declares one. */
function suiteCopy(directory) {
  const script = readFileSync('test/suite.sh', 'utf8').replace(/^suite_test_bound=[0-9]+$/m, `suite_test_bound=${BOUND}`);
  const copy = join(directory, 'suite.sh');
  writeFileSync(copy, script);
  return copy;
}

/** The processes whose arguments name `directory`, or whose working directory lies in it. */
function namingProcesses(directory) {
  const rows = spawnSync('/bin/ps', ['-A', '-ww', '-o', 'pid=,command='], { encoding: 'utf8' }).stdout.split('\n')
    .filter((line) => line.includes(directory)).map((line) => line.trim());
  let pid;
  for (const line of spawnSync(LSOF, ['-nP', '-a', '-d', 'cwd', '-u', String(process.getuid()), '-Fpn'], { encoding: 'utf8', env: process.env }).stdout.split('\n')) {
    if (line.startsWith('p')) pid = line.slice(1);
    if (line.startsWith('n') && (line.slice(1) === directory || line.slice(1).startsWith(`${directory}/`))) rows.push(`${pid} cwd ${line.slice(1)}`);
  }
  return rows;
}

/**
 * Runs the deterministic tier over `cell`'s fixture, the only file in its run, with the run's
 * temporary directory inside one this test made. It reads the run's output until the run exits or,
 * where `title` is given, until the output holds the guard's line for `title`, a name or a function
 * of the fixture's path, and at the latest `BOUND` plus the allowance and
 * a margin after the run started; then it ends the run's process group, which it recorded as it
 * started the run, and waits for every process naming that directory to be gone. It answers the
 * run's status, its output, when the fixture's test or hook began and when the line came.
 */
async function fixtureRun(t, cell, title, kind) {
  const directory = realpathSync.native(temporaryDirectory('rigger-suite-test-bound-', { context: t }));
  const started = join(directory, 'started');
  const file = join(directory, `${cell.toLowerCase()}.test.mjs`);
  writeFileSync(file, `${CELLS[cell](started, directory, kind).join('\n')}\n`);
  const suite = suiteCopy(directory);
  const name = relative(process.cwd(), file);
  const expected = typeof title === 'function' ? title(name) : title;
  const until = (text) => expected !== undefined && boundLine(name, expected).test(text);
  const { NODE_TEST_CONTEXT, ...environment } = process.env;
  const run = spawn('sh', [suite, file], { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...environment, TMPDIR: directory } });
  let output = '';
  let matched;
  let reported;
  const seen = new Promise((resolve) => { reported = resolve; });
  const read = (chunk) => {
    output += chunk;
    if (matched === undefined && until(output)) {
      matched = Date.now();
      reported();
    }
  };
  run.stdout.on('data', read);
  run.stderr.on('data', read);
  const exited = new Promise((resolve) => run.once('close', (code, signal) => resolve(code ?? signal)));
  // A real deadline: the run must have reported by then, whatever the host's load.
  let deadline;
  const late = new Promise((resolve) => { deadline = setTimeout(resolve, BOUND + ALLOWANCE + 5_000, 'late'); });
  const status = await Promise.race([exited, seen.then(() => 'reported'), late]);
  clearTimeout(deadline);
  if (status === 'reported' || status === 'late') {
    try { process.kill(-run.pid, 'SIGKILL'); } catch { /* The run ended already. */ }
    await exited;
  }
  // The reaper the run started ends what the run left once its shell is gone, then exits itself.
  const left = await new Promise((resolve) => {
    const gone = performance.now() + ALLOWANCE;
    const look = () => {
      const naming = namingProcesses(directory);
      if (naming.length === 0 || performance.now() >= gone) resolve(naming);
      else setTimeout(look, 200);
    };
    look();
  });
  t.diagnostic(JSON.stringify({ cell, status, reportedAfter: matched === undefined ? null : matched - Number(readFileSync(started, 'utf8')) }));
  return { status, output, name, expected, directory, began: existsSync(started) ? Number(readFileSync(started, 'utf8')) : undefined, matched, left };
}

/** The line the guard writes for `title` in `name` exceeding the per-test bound, and where the run's traces are. */
const boundLine = (name, title) => new RegExp(`^npm test: ${escaped(name)}: ${escaped(JSON.stringify(title))} exceeded the per-test bound of ${BOUND} ms; traces are kept at (.+)$`, 'm');
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Asserts `run` reported `title` exceeding the bound within the bound and the allowance of its start, and left nothing running. */
function reportedWithin(run) {
  assert.ok(run.matched !== undefined, `no line named ${run.expected} as exceeding the per-test bound:\n${run.output}`);
  assert.ok(run.matched - run.began <= BOUND + ALLOWANCE, `the line came ${run.matched - run.began} ms after the test or hook began`);
  assert.deepEqual(run.left, [], 'no process names the fixture run\'s directory');
}

// D29 reason: real deadline. Ordinary counterpart: the suite's per-test bound decides no Rigger behaviour, so its claim depends on no decision Rigger makes.
test('C0: a test whose own timeout outlasts the per-test value is reported passing', async (t) => {
  const run = await fixtureRun(t, 'C0');
  assert.equal(run.status, 0, run.output);
  assert.match(run.output, /✔ C0 outlasts the per-test value within its own timeout/);
  assert.doesNotMatch(run.output, /exceeded the per-test bound/);
  assert.deepEqual(run.left, [], 'no process names the fixture run\'s directory');
});

// D29 reason: real deadline. Ordinary counterpart: the suite's per-test bound decides no Rigger behaviour, so its claim depends on no decision Rigger makes.
test('P1: a test that never settles is reported exceeding the per-test bound, and its trace outlives the run', async (t) => {
  const run = await fixtureRun(t, 'P1', 'P1 never settles');
  reportedWithin(run);
  const traces = run.output.match(boundLine(run.name, 'P1 never settles'))[1];
  const lines = readFileSync(join(traces, KEPT_UP_TRACE), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(lines.filter(({ call }) => call !== undefined).map(({ test, call, state }) => ({ test, call, state })), [{ test: 'P1 never settles', call: 'a wait no process answers', state: 'awaiting' }],
    'the trace names the wait still unresolved when the bound fired');
});

// Each hook kind the per-test bound applies to, and what its line names: the test the hook ran
// for, or the file for a hook that runs after the file's tests.
for (const [kind, title] of [
  ['before', 'P2 waits behind a hook that never settles'],
  ['beforeEach', 'P2 waits behind a hook that never settles'],
  ['afterEach', 'P2 waits behind a hook that never settles'],
  ['after', (name) => name],
]) {
  // D29 reason: real deadline. Ordinary counterpart: the suite's per-test bound decides no Rigger behaviour, so its claim depends on no decision Rigger makes.
  test(`P2: a ${kind} hook that never settles is reported exceeding the per-test bound, naming ${typeof title === 'string' ? 'the test it ran for' : 'the file'}`, async (t) => {
    reportedWithin(await fixtureRun(t, 'P2', title, kind));
  });
}

// D29 reason: real deadline. Ordinary counterpart: the suite's per-test bound decides no Rigger behaviour, so its claim depends on no decision Rigger makes.
test('O1: a test that times out at a deadline of its own equal to the per-test value is not reported as the bound', async (t) => {
  const run = await fixtureRun(t, 'O1');
  assert.notEqual(run.status, 0, run.output);
  assert.match(run.output, new RegExp(`test timed out after ${BOUND}ms`), 'Node failed the test at its own deadline');
  assert.doesNotMatch(run.output, /exceeded the per-test bound/, 'the suite named no bound the test did not run under');
  assert.deepEqual(run.left, [], 'no process names the fixture run\'s directory');
});
