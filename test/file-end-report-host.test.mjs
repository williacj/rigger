// ABOUTME: Runs `npm test`'s own script over a traced file whose process ends partway, and checks
// that the run names how it ended and which test was running.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { temporaryDirectory } from './temporary-directory.mjs';

const TRACE = new URL('./file-trace.mjs', import.meta.url).href;

/** `sh test/suite.sh` over one file holding `body` after the trace is loaded, with `options` first. */
function suiteOver(t, body, options = []) {
  const directory = temporaryDirectory('rigger-file-end-', { context: t });
  const file = join(directory, 'ending.test.mjs');
  writeFileSync(file, `import { traceFile } from ${JSON.stringify(TRACE)};\ntraceFile('ending');\n`
    + `import { test } from 'node:test';\n${body}\n`);
  const { NODE_TEST_CONTEXT, ...environment } = process.env;
  const result = spawnSync('sh', ['test/suite.sh', ...options, file], { encoding: 'utf8', timeout: 60_000, env: environment });
  return { file, result };
}

const KILLED = "test('first', () => {});\ntest('second', () => { process.kill(process.pid, 'SIGKILL'); });\ntest('third', () => {});";

// Host reason: wiring; the suite script must hand the reporter the real runner's events for a real killed process.
// Rigger decision: test/file-end-report.test.mjs — a file killed while a traced test runs is named with that test and its signal.
test('npm test names a killed file with its signal and the test it was running', (t) => {
  const { file, result } = suiteOver(t, KILLED);
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.ok(result.stderr.includes(`npm test: ${file}: its process ended by signal SIGKILL; test "second" started and not finished\n`),
    result.stdout + result.stderr);
});

// Host reason: wiring; node refuses a run whose reporters and destinations do not pair, which only a real run shows.
// Rigger decision: none; the suite script is test infrastructure, and the pairing of reporters with destinations is node's rule.
test('npm test leaves reporters the caller names to the caller', (t) => {
  const { result } = suiteOver(t, KILLED, ['--test-reporter=tap']);
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /^not ok \d+ - /m, result.stdout + result.stderr);
  assert.doesNotMatch(result.stderr, /its process ended/, result.stdout + result.stderr);
});
