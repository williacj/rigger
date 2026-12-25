// ABOUTME: L1 report fixtures and L2's real judge answer under one card and a recording sink.

import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';

import { NOT_STARTED } from '../src/substrate/process.mjs';
import { judgeAnswer } from '../src/workflow/judges.mjs';
import { EventEmitter } from 'node:events';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { getSystemErrorMap, inspect } from 'node:util';

/**
 * The errnos `ChildProcess.prototype.spawn`, in Node v26.15.1's `lib/internal/child_process.js`,
 * emits as an `error` event. It throws every other one.
 */
const EMITTED = ['EACCES', 'EAGAIN', 'EMFILE', 'ENFILE', 'ENOENT'];

/**
 * How Node's failed spawn of `command` reports `code`, from the same source: the error, and
 * whether `spawn` throws it. An emitted error is the one the `onexit` handler builds, and a thrown
 * one a bare `ErrnoException(err, 'spawn')`. A null byte is refused before either, by
 * `validateArgumentNullCheck` in `lib/child_process.js`.
 */
function failedSpawn(command, args, code) {
  if (code === 'ERR_INVALID_ARG_VALUE') {
    const message = `The argument 'file' must be a string without null bytes. Received ${inspect(`${command}\0`)}`;
    return { thrown: true, error: Object.assign(new TypeError(message), { code }) };
  }
  const [errno] = [...getSystemErrorMap()].find(([, [name]]) => name === code) ?? [];
  assert.notEqual(errno, undefined, `${code} is no errno of this host, so no failed spawn carries it`);
  const thrown = !EMITTED.includes(code);
  const syscall = thrown ? 'spawn' : `spawn ${command}`;
  const identity = thrown ? {} : { path: command, spawnargs: [...args] };
  return { thrown, error: Object.assign(new Error(`${syscall} ${code}`), { errno, code, syscall, ...identity }) };
}

const fulfilled = (value) => ({ status: 'fulfilled', value });
const kinds = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] } };
const roles = { engineer: { provider: 'claude', tier: 'standard' }, reviewer: { provider: 'claude', tier: 'high', agent: 'reviewer.md' } };
const card = {
  number: 7, title: 'Judge the change', body: '## Acceptance\n\n- The widget turns blue.\n', labels: ['type:change'],
  forge: { stage: 'review', pull: fulfilled({ number: 70, base: '5'.repeat(40), head: '4'.repeat(40) }), comments: fulfilled([]), diff: fulfilled('the diff') },
};

/** A report in L1's vocabulary, independent of L2's row numbering. */
export const report = (startCause) => ({ status: 'rejected', reason: Object.assign(new Error('the judge could not start'), { code: NOT_STARTED, startCause }) });

/** L2's answer and the events it wrote, from the reports handed by L3. */
export function answer(directories, options = {}) {
  const events = [];
  const sink = { emitter: (context) => ({ emit: (event, fields) => events.push({ ...context, event, ...fields }) }) };
  const { firstFailures = {}, decisions, ...given } = options;
  const reports = Object.fromEntries(Object.entries(directories).map(([role, outcome]) => [role, firstFailures[role] === undefined ? outcome : { ...outcome, firstFailure: firstFailures[role] }]));
  const outcomes = decisions === undefined ? {} : Object.fromEntries(decisions.map((decision, at) => [String(at), { decision }]));
  const next = judgeAnswer(card, kinds, undefined, { roles, sink, directories: reports, outcomes, ...given });
  return { next, events };
}

/**
 * Independent oracle from #968's R2–R37 table: source vocabulary observed in the source tests,
 * the row's required result, and example identities from its counted-thing column.
 */
export const HOST_REPORTS = [
  ['R2', 'command-missing', { provider: 'claude' }], ['R3', 'command-not-executable', { provider: 'claude' }],
  ['R4', 'command-too-long'], ['R5', 'command-character'],
  ['R6', 'agent-outside', { file: 'agent.md' }], ['R7', 'agent-unresolved', { file: 'agent.md' }], ['R8', 'agent-unreadable', { file: 'agent.md' }],
  ['R9', 'claude-settings-unreadable'], ['R10', 'claude-compound-rule'], ['R11', 'codex-config-unreadable'],
  ['R12', 'claude-exclusion-path', { path: '/work/parent' }], ['R13', 'claude-reached-path', { path: '/work/head[host]' }],
  ['R14', 'directory-illegible', { path: '/work/judge^' }], ['R15', 'scratch-illegible', { path: '/work/scratch^' }],
  ['R16', 'codex-probe-exit'], ['R17', 'codex-probe-answer'], ['R18', 'codex-skill-unresolved'], ['R19', 'codex-probe-timeout'],
  ['R20', 'adapter-variable', { variable: 'TMPDIR' }], ['R21', 'dispatch-location'], ['R22', 'dispatch-identity'], ['R23', 'dispatch-timeout'],
  ['R24', 'event-emitter-missing'], ['R25', 'groups-unwritable'], ['R26', 'codex-directory-unmade'], ['R27', 'codex-home-file-unwritten'],
  ['R28', 'process-resources'], ['R29', 'directory-unusable'], ['R30', 'working-directory-outside'], ['R31', 'directory-occupied'],
  ['R33', 'claude-rule-unreadable'], ['R34', 'owner-home-missing'], ['R35', 'agent-name-invalid'],
  ['R36', 'file-descriptors'], ['R37', 'host-error'],
];

/** The distinct one-field identity used by the counted policy cases. */
export function changedCountedIdentity(identity) {
  const [key, value] = Object.entries(identity)[0];
  if (key === 'provider') return { provider: value === 'claude' ? 'codex' : 'claude' };
  return { [key]: `${value}-another` };
}

/** Runs before the selected spawn, then fails it with `code` as Node would, or lets the host decide. */
export function refuseSpawn(t, { command, code, before = () => {} }) {
  const spawn = childProcess.spawn;
  t.mock.method(childProcess, 'spawn', (name, args, options) => {
    const selected = command === undefined || name === command;
    if (selected) before();
    if (!selected || code === undefined) return spawn(name, args, { ...options, env: options?.env });
    const { thrown, error } = failedSpawn(name, args, code);
    if (thrown) throw error;
    const child = new EventEmitter();
    queueMicrotask(() => child.emit('error', error));
    return child;
  });
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
}

/**
 * Checks metadata and prose, except independently expected counted identities and literal data.
 * temporaryDirectory builds fixture paths under tmpdir(); callers may name other exact literals.
 * Only file/path in startCause carry counted data: the same bytes elsewhere still get checked.
 */
export function noEditorialIds(reason, cause, verbatim = [tmpdir()]) {
  const startCause = { ...reason.startCause };
  for (const field of ['file', 'path']) {
    if (cause[field] === undefined) continue;
    assert.equal(startCause[field], cause[field], 'the counted identity must match the independent expectation');
    startCause[field] = '<fixture-data>';
  }
  let message = reason.message;
  const data = [...verbatim, ...(cause.path === undefined ? [] : [cause.path])];
  for (const literal of data.sort((a, b) => b.length - a.length)) message = message.split(literal).join('<fixture-data>');
  assert.doesNotMatch(JSON.stringify({ ...reason, startCause, message }), /R-FAIL-8|\bR\d+\b/);
}
