// ABOUTME: Tests L0's opener of the owner's browser against a stand-in for L0's process adapter: what
// it hands the adapter, and what it answers for each way the command can end, on each host.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openBrowser } from '../src/substrate/browser.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../src/substrate/process.mjs';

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

/** An emitter recording every event handed to it, as L0's sink would take them. */
function recorder() {
  const events = [];
  return { events, emit: (event, fields) => events.push({ event, ...fields }) };
}

const opened = (settle, platform = 'darwin') => {
  const { calls, run } = adapter(settle);
  const emitter = recorder();
  return openBrowser(ADDRESS, { emitter, platform, run }).then((answer) => ({ answer, calls, emitter }));
};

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
  assert.equal(answer.opened, false);
  assert.match(answer.why, /exited 1/);
});

test('Table B: on macOS, /usr/bin/open not starting answers that it could not', async () => {
  const { answer } = await opened(() => { throw Object.assign(new Error('/usr/bin/open did not start: ENOENT'), { code: NOT_STARTED }); });
  assert.equal(answer.opened, false);
  assert.match(answer.why, /did not start/);
});

test('Table B: on macOS, /usr/bin/open reaching 10 seconds answers that it could not', async () => {
  // L0 kills the group with SIGKILL at the timeout, so the exit is 128 + 9.
  const { answer } = await opened(() => result(137, true));
  assert.equal(answer.opened, false);
  assert.match(answer.why, /10000 ms/);
});

test('Table B: on macOS, /usr/bin/open ended by a signal answers that it could not', async () => {
  // SIGTERM from outside Rigger: 128 + 15, and no timeout.
  const { answer } = await opened(() => result(143));
  assert.equal(answer.opened, false);
  assert.match(answer.why, /exited 143/);
});

test('Table B: on macOS, a refused event of the adapter\'s own answers as the result the failure carries, with the unrecorded events beside it', async () => {
  const unrecorded = [{ event: 'survivor.killed', group: 4242, cause: new Error('the sink is closed') }];
  for (const [carried, expected] of [[result(0), true], [result(1), false], [result(137, true), false]]) {
    const { answer } = await opened(() => { throw Object.assign(new Error('the sink refused 1 L0 event(s)'), { code: EVENT_REFUSED, unrecorded, result: carried }); });
    assert.equal(answer.opened, expected, `for exit ${carried.exit}`);
    assert.deepEqual(answer.unrecorded, unrecorded);
  }
});

test('Table B: on any host but macOS, nothing runs and the opener answers that it could not', async () => {
  for (const platform of ['linux', 'win32', 'freebsd']) {
    const { answer, calls } = await opened(() => result(0), platform);
    // Only the command is named: a failure never prints the environment the adapter was handed.
    assert.equal(calls.length, 0, `${platform}: nothing runs, yet ${calls.map(({ command }) => command).join(', ')} ran`);
    assert.equal(answer.opened, false, platform);
    assert.match(answer.why, /macOS/);
  }
});
