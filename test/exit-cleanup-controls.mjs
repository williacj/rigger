// ABOUTME: Shared record inputs, teardown classifiers and group probes for exit cleanup tests.

import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { openSink } from '../src/observation/sink.mjs';
import { killRecordedGroups } from '../src/execution/run.mjs';
import { finiteDirectoryReads, scratch } from './process-fixtures.mjs';

const mutableFs = createRequire(import.meta.url)('node:fs');

/** The state directory a test's record and stream live in: `.rigger/` in the scratch directory. */
const stateOf = (directory) => join(directory, '.rigger');

/** Runs L1's kill of recorded groups over the state directory in `directory`. */
function killIn(directory, options = {}) {
  const state = stateOf(directory);
  const sink = openSink({ directory: state, run: 'r-test', now: () => 0 });
  return killRecordedGroups({ directory: state, sink, ...options });
}

/**
 * Leaves in `directory`'s state directory what a record writer stopped before its rename leaves:
 * the partial file, torn part-way through an entry, beside the record as it was before the write.
 */
function leavePartial(directory) {
  const state = stateOf(directory);
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, 'groups.json.partial'), '[{"group":');
}

/** An unreadable unfinished write is named without relying on the event sink. */
function assertPartialSign(failure, directory) {
  const path = join(stateOf(directory), 'groups.json.partial');
  assert.ok(failure.signs?.some((sign) => sign.kind === 'record' && sign.path === path && typeof sign.reason === 'string'), failure.message);
  assert.equal(existsSync(path), true, 'the unreadable partial file was removed');
}

/**
 * The two partial records a start cannot remove: a file in a state directory that refuses writes,
 * and a directory where the file would be. The stream exists beforehand, so the sink appends to
 * it in either.
 */
const UNREMOVABLE = {
  'where the state directory refuses writes': (state, t) => {
    writeFileSync(join(state, 'groups.json.partial'), '[{"group":');
    chmodSync(state, 0o555);
    t.after(() => chmodSync(state, 0o755));
  },
  'where the partial record is a directory': (state) => mkdirSync(join(state, 'groups.json.partial')),
};

/** Classifies only complete, interpretable answers as empty or as a named survivor. */
function classifyProcessAnswers(pathAnswer, pidAnswer, directories, identities) {
  const answers = [pathAnswer, pidAnswer];
  if (answers.some(({ errorCode, elapsedMs, boundMs }) => errorCode === 'ETIMEDOUT' || elapsedMs > boundMs)) return { outcome: 'N', pathAnswer, pidAnswer };
  const valid = (answer) => answer.error === null && answer.signal === null && answer.stderr === '' && (answer.status === 0 || (answer.status === 1 && answer.output === ''));
  if (directories.length === 0 || identities.length === 0 || answers.some((answer) => !valid(answer))) return { outcome: 'R', pathAnswer, pidAnswer };
  const pathLines = pathAnswer.output.split('\n').filter((line) => line !== '');
  const pidLines = pidAnswer.output.split('\n').filter((line) => line !== '');
  if ((pathAnswer.status === 0 && pathLines.length === 0) || (pidAnswer.status === 0 && pidLines.length === 0)) return { outcome: 'R', pathAnswer, pidAnswer };
  const matchedPaths = pathLines.map((line) => /^\s*\d+\s+(.+)$/.exec(line)?.[1]).map((command) => directories.find((directory) => command?.includes(directory)));
  if (matchedPaths.some((path) => path === undefined)) return { outcome: 'R', pathAnswer, pidAnswer };
  const sameStart = [];
  for (const line of pidLines) {
    const row = /^\s*(\d+)\s+([A-Z][a-z]{2}\s+[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+(.+)$/.exec(line);
    const identity = identities.find(({ pid }) => pid === Number(row?.[1]));
    const started = row && Date.parse(`${row[2]} UTC`) / 1000;
    if (!row || !identity || !Number.isInteger(started) || row[3].trim() === '') return { outcome: 'R', pathAnswer, pidAnswer };
    if (started === identity.started) sameStart.push({ pid: identity.pid, started, command: row[3] });
  }
  return { outcome: matchedPaths.length > 0 || sameStart.length > 0 ? 'S' : 'E', pathAnswer, pidAnswer, matchedPath: matchedPaths[0] ?? null, sameStart };
}

/** Applies the target's teardown/read disposition after the process-table answers arrive. */
function targetTeardownCell(target, teardown, read) {
  const cell = `${target}-${teardown}-${read.outcome}`;
  if ((target === 'P' || target === 'A') && teardown === 'T' && read.outcome === 'E') return { cell, disposition: 'proves absence' };
  if (read.outcome === 'S') return { cell, disposition: 'fails' };
  if (read.outcome === 'R' || read.outcome === 'N') return { cell, disposition: 'return to author' };
  if (teardown === 'F' && read.outcome === 'E') return { cell, disposition: 'fails' };
  throw new Error(`unclassified teardown cell ${cell}`);
}

/** Adds finite directory reads to the realpath work inside one scratch(t) call. */
function scratchWithFiniteWork(t, reads, deadline, report, find) {
  const original = mutableFs.realpathSync;
  let exercised = false;
  mutableFs.realpathSync = (path, ...options) => {
    if (!exercised && typeof path === 'string' && path.startsWith(`${tmpdir()}/`)) {
      exercised = true;
      finiteDirectoryReads(path, reads, deadline, report, 'scratch.work');
    }
    return original(path, ...options);
  };
  syncBuiltinESMExports();
  try {
    const directory = scratch(t, find);
    assert.equal(exercised, true, 'finite work did not run inside scratch(t)');
    return directory;
  } finally {
    mutableFs.realpathSync = original;
    syncBuiltinESMExports();
  }
}

/** A sink whose stream lies under a regular file in `directory`, so it refuses every append. */
function refusingSink(directory) {
  writeFileSync(join(directory, 'blocked'), '');
  return openSink({ directory: join(directory, 'blocked', 'state'), run: 'r-test', now: () => 0 });
}

/** What `call` rejects with; it fails the test where the call settles. */
const failureOf = (call) => call.then(() => assert.fail('the call settled without rejecting'), (error) => error);

export { stateOf, killIn, leavePartial, assertPartialSign, UNREMOVABLE, classifyProcessAnswers, targetTeardownCell, scratchWithFiniteWork, refusingSink, failureOf };

export function groupProbe(trace779, signal) {
  /** Whether any process is left in `group`, a zombie included. */
  const groupProbePositions = new Map();
  let groupProbeOrdinal = 0;
  function occupied(group) {
    const probe = ++groupProbeOrdinal;
    const position = groupProbePositions.get(group) ?? null;
    trace779('group.probe.entry', { probe, group, position });
    try {
      signal(-group, 0);
      trace779('group.probe.returned', { probe, group, position, result: 'occupied', shortCircuit: position !== null });
      return true;
    } catch (error) {
      trace779('group.probe.error', { probe, group, position, code: error.code ?? null, shortCircuit: position !== null && error.code === 'EPERM' });
      if (error.code === 'ESRCH') return false;
      if (error.code === 'EPERM') return true;
      throw error;
    }
  }
  return { occupied, groupProbePositions };
}

export function invalidRecords() {
  return [
    '[{"group": 4242, "sta',
    '{"group": 4242}',
    '[{"group": "4242", "started": 0, "dispatch": "d-1"}]',
    '[{"group": 4242, "dispatch": "d-1"}]',
    '[{"group": 4242, "started": 0}]',
    '[{"group": 1, "started": 0, "dispatch": "d-1"}]',
    '[{"group": 4242, "started": 0, "dispatch": "d-1", "card": {"unexpected": true}}]',
    '[{"group": 4242, "started": 0, "dispatch": "d-1", "card": "1412"}]',
  ];
}

/**
 * Asserts that `failure` names, each on a line of its own, the kill of every process of each
 * group `named` holds, by its pid, under that group's dispatch id and card.
 */
export function assertNamesKills(failure, named) {
  const lines = failure.message.split('\n');
  for (const [started, dispatch, card] of named) {
    for (const pid of [started.leader, started.member]) {
      assert.ok(lines.some((line) => line.includes(`"pid":${pid}`) && line.includes(dispatch) && line.includes(`#${card}`)), `the failure does not name the kill of ${pid} under ${dispatch} and #${card}: ${failure.message}`);
    }
  }
}
