// ABOUTME: Checks the reporter that says how a failed test file's process ended and which traced
// test it was running, over supplied runner events, with no process started.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fileEndReport from './file-end-report.mjs';
import { assertEnding } from './file-end-line.mjs';

const ROOT = '/repository';
const FILE = 'test/subject.test.mjs';

// Event shapes are those node:test v26.13.0 reports to a reporter in the parent, read off a run of
// `node --test` over a file that SIGKILLs itself, with a reporter printing each event's type and
// data: the file's raw output arrives as test:stdout naming the file as it was given, possibly
// several lines to one message or one line over two; the file's process ending badly arrives as a
// test:fail at nesting 0 named by the given path, with the absolute file, whose error carries
// `exitCode` and `signal`. The trace lines are those test/file-trace.mjs writes.
const stdout = (message, file = FILE) => ({ type: 'test:stdout', data: { file, message } });
const started = (name) => `RIGGER_TEST_START ${JSON.stringify({ name, uptime: 1, time: 't' })}\n`;
const finished = (name, outcome = 'passed') => `RIGGER_TEST_FINISH ${JSON.stringify({ name, outcome, time: 't' })}\n`;
const ended = ({ exitCode = null, signal = null, name = FILE } = {}) => ({
  type: 'test:fail',
  data: { nesting: 0, name, file: `${ROOT}/${name}`, details: { error: Object.assign(new Error('test failed'), {
    code: 'ERR_TEST_FAILURE', failureType: 'testCodeFailure', exitCode, signal }) } },
});

async function reported(events) {
  async function* source() { yield* events; }
  let output = '';
  for await (const chunk of fileEndReport(source(), { cwd: ROOT })) output += chunk;
  return output;
}

/** The number of lines `output` holds. */
const lineCount = (output) => output.split('\n').filter(Boolean).length;

// Without the running test, a killed file's failure names only the file (#1675's record).
test('a file killed while a traced test runs is named with that test and its signal', async () => {
  const output = await reported([
    stdout(started('first') + finished('first') + started('second "quoted"')),
    ended({ signal: 'SIGKILL' }),
  ]);
  assert.equal(lineCount(output), 1, output);
  assertEnding(output, FILE, ['by signal SIGKILL', 'test "second \\"quoted\\"" started and not finished']);
});

// A kill between two tests must not be blamed on either; an exit code must be named as one.
test('a file that exits nonzero between tests is named with the last finished test and no running test', async () => {
  const output = await reported([
    stdout(started('first') + finished('first') + started('second') + finished('second', 'failed')),
    ended({ exitCode: 1 }),
  ]);
  assert.equal(lineCount(output), 1, output);
  assertEnding(output, FILE, ['with exit code 1', 'the last test to finish was "second"', 'no test was running']);
});

// Joining all output, or splitting each message alone, would mix files or lose a split line.
test('each file keeps its own trace, read across messages that split a line', async () => {
  const other = 'test/other.test.mjs';
  const line = started('long running');
  const output = await reported([
    stdout(line.slice(0, 20)),
    stdout(started('elsewhere'), other),
    stdout(line.slice(20) + 'plain output\n'),
    ended({ signal: 'SIGKILL' }),
    ended({ exitCode: 7, name: other }),
  ]);
  assert.equal(lineCount(output), 2, output);
  assertEnding(output, FILE, ['by signal SIGKILL', 'test "long running" started and not finished']);
  assertEnding(output, other, ['with exit code 7', 'test "elsewhere" started and not finished']);
});

// A file that loads no trace must still be named with how its process ended.
test('a file with no trace is named with its ending and that it wrote no trace', async () => {
  const output = await reported([stdout('plain output\n'), ended({ exitCode: 1 })]);
  assert.equal(lineCount(output), 1, output);
  assertEnding(output, FILE, ['with exit code 1', 'it wrote no test trace']);
});

// A test's own failure, or a passing file, is not a process ending and must add no line.
test('a failed test inside a file and a file that passes add nothing', async () => {
  const failed = ended({ exitCode: 1 });
  const output = await reported([
    stdout(started('first')),
    { type: 'test:fail', data: { ...failed.data, name: 'first' } },
    { type: 'test:pass', data: { nesting: 0, name: FILE, file: `${ROOT}/${FILE}`, details: {} } },
    { type: 'test:fail', data: { ...failed.data, details: { error: new Error('no ending given') } } },
  ]);
  assert.equal(output, '');
});
