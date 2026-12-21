// ABOUTME: Tests L0's opener of the owner's browser against a stand-in for L0's process adapter: what
// it hands the adapter, and what it answers for each way the command can end, on each host.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openBrowser } from '../src/substrate/browser.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { keeping } from './provider-codex-fixtures.mjs';
import { refusedCall, unrecordedKill } from './write-made-fixtures.mjs';

const ADDRESS = 'http://127.0.0.1:49152/';

/**
 * A stand-in for `runCommand`, answering as its documented contract in `src/substrate/process.mjs`
 * gives: it settles on `{ exit, timedOut, stdout, stderr }`, a command any signal ended having a
 * non-zero exit (128 and the signal's number), and `timedOut` true only where its timeout's kill
 * ended it; a command that never started rejects with a `NOT_STARTED` failure; a refused event
 * rejects with an `EVENT_REFUSED` failure carrying `unrecorded` and `result`. It records what it was
 * handed.
 */
function adapter(settle) {
  const calls = [];
  const run = async (options) => {
    calls.push(options);
    return settle();
  };
  return { calls, run };
}

const result = (exit, timedOut = false) => ({ exit, timedOut, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) });

const opened = (settle, platform = 'darwin') => {
  const { calls, run } = adapter(settle);
  const emitter = keeping();
  return openBrowser(ADDRESS, { emitter, platform, run }).then((answer) => ({ answer, calls, emitter }));
};

/** The numbers an answer's reason names, read whatever its wording: an exit code, a bound. */
const numbersIn = (why) => (why.match(/\d+/g) ?? []).map(Number);

/** That the opener answered it could not, with a reason, naming the command where it ran one. */
function couldNot(answer, { ran = true } = {}) {
  assert.equal(answer.opened, false, 'the opener answers that it could not');
  assert.ok(typeof answer.why === 'string' && answer.why.trim() !== '', `the opener says why: ${JSON.stringify(answer.why)}`);
  if (ran) assert.ok(answer.why.includes('/usr/bin/open'), `the reason names the command: ${JSON.stringify(answer.why)}`);
}

test('Table B: on macOS, /usr/bin/open exiting 0 within its bound answers that it opened the address, recording no call.end', async () => {
  const { answer, emitter } = await opened(() => result(0));
  assert.equal(answer.opened, true);
  assert.deepEqual(emitter.events, [], 'the opener records no event of its own');
});

test('the opener hands L0\'s process adapter /usr/bin/open, the address as its one argument, and a 10-second timeout', async () => {
  const { calls } = await opened(() => result(0));
  assert.equal(calls.length, 1);
  const [{ command, args, timeout, emitter }] = calls;
  assert.equal(command, '/usr/bin/open');
  assert.deepEqual(args, [ADDRESS]);
  assert.equal(timeout, 10_000);
  assert.equal(typeof emitter.emit, 'function', 'the adapter is handed the caller\'s emitter');
});

test('Table B: on macOS, /usr/bin/open exiting non-zero answers that it could not', async () => {
  const { answer } = await opened(() => result(1));
  couldNot(answer);
  assert.ok(numbersIn(answer.why).includes(1), `the reason names the exit code 1: ${JSON.stringify(answer.why)}`);
});

test('Table B: on macOS, /usr/bin/open not starting answers that it could not', async () => {
  const { answer } = await opened(() => { throw Object.assign(new Error('/usr/bin/open did not start: ENOENT'), { code: NOT_STARTED }); });
  couldNot(answer);
});

test('Table B: on macOS, /usr/bin/open reaching 10 seconds answers that it could not', async () => {
  // L0 kills the group with SIGKILL at the timeout, so the exit is 128 + 9.
  const { answer } = await opened(() => result(137, true));
  couldNot(answer);
  // The bound, in milliseconds or seconds, and not the exit the kill left.
  const named = numbersIn(answer.why);
  assert.ok(named.includes(10_000) || named.includes(10), `the reason names the 10-second bound: ${JSON.stringify(answer.why)}`);
});

test('Table B: on macOS, /usr/bin/open ended by a signal answers that it could not', async () => {
  // SIGTERM from outside Rigger: 128 + 15, and no timeout.
  const { answer } = await opened(() => result(143));
  couldNot(answer);
  assert.ok(numbersIn(answer.why).includes(143), `the reason names the exit code 143: ${JSON.stringify(answer.why)}`);
});

test('Table B: on macOS, a refused event of the adapter\'s own answers as the result the failure carries, with the unrecorded events beside it', async () => {
  // `killsOf` in src/substrate/process.mjs gives a named member's kill as `survivor.killed` with its
  // pid, name and command line, and the kill of the group whole as `group.killed` with the group and
  // its census; `record` hands each event the sink refused back with its fields and the refusal's cause.
  const group = { event: 'group.killed', group: 4242, census: 'a read after the kill found a process in the group that the read just before the kill had not listed' };
  const events = () => [...unrecordedKill(), { ...group, cause: new Error('EISDIR: illegal operation on a directory, open') }];
  for (const [ending, expected] of [[{ exit: 0 }, true], [{ exit: 1 }, false], [{ exit: 137, timedOut: true }, false]]) {
    const { answer } = await opened(() => { throw refusedCall('', { ...ending, unrecorded: events() }); });
    assert.equal(answer.opened, expected, `for exit ${ending.exit}`);
    assert.deepEqual(answer.unrecorded, events(), 'every unrecorded event, the named kill and the group\'s, each with every field L0 gave it');
  }
});

test('Table B: on any host but macOS, nothing runs and the opener answers that it could not', async () => {
  for (const platform of ['linux', 'win32', 'freebsd']) {
    const { answer, calls } = await opened(() => result(0), platform);
    // Only the command is named: a failure never prints the environment the adapter was handed.
    assert.equal(calls.length, 0, `${platform}: nothing runs, yet ${calls.map(({ command }) => command).join(', ')} ran`);
    couldNot(answer, { ran: false });
    assert.ok(answer.why.includes(platform), `the reason names the host, ${platform}: ${JSON.stringify(answer.why)}`);
  }
});
