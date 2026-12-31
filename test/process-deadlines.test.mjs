// ABOUTME: Proves command, output and process-table deadlines with a controlled host.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAbsolute } from 'node:path';
import { EVENT_REFUSED, NOT_STARTED, PS, TIMER_MAX, runCommand, whenElapsed } from '../src/substrate/process.mjs';
import { fakeHost } from './fake-host.mjs';

const turn = () => new Promise(resolve => setImmediate(resolve));

function command({ table = [], reads = [], start = { pid: 41 }, ...options } = {}) {
  const paths = new Map([['/', { directory: true, executable: true, dev: 1n, ino: 2n }]]);
  paths.set('/file', { directory: false, executable: false });
  paths.set('/executable', { directory: false, executable: true });
  const fixture = fakeHost({ paths, table, reads, starts: [start] });
  const events = [];
  const launches = [];
  const { spawn } = fixture.host;
  fixture.host.spawn = (...args) => {
    launches.push(args);
    return spawn(...args);
  };
  const result = runCommand({
    command: 'worker', args: [], cwd: '/', env: {}, timeout: 10, outputBound: 7, readTimeout: 5,
    host: fixture.host, emitter: { emit: (name, fields) => events.push([name, fields]) }, ...options,
  });
  return { ...fixture, launches, child: fixture.children[0], events, result };
}

const survivor = () => ({ pid: 42, group: 41, state: 'S', name: 'tail', command: 'tail -f file' });

// proves R-STATE-12, R-STATE-14, R-STATE-15
test('a natural exit after the timer fires keeps its code and leaves a survivor kill', async () => {
  for (const code of [0, 3]) {
    const { child, advance, exit, close, signals, events, result } = command({ table: [survivor()] });
    await advance(9);
    assert.deepEqual(signals, []);
    await advance(10);
    assert.equal(child.signalCode, null);
    assert.deepEqual(signals.filter(([, name]) => name === 'SIGKILL'), []);
    child.stdout.write('kept');
    exit(child, code);
    close(child);
    assert.deepEqual(await result, {
      exit: code, timedOut: false, stdout: Buffer.from('kept'), stderr: Buffer.alloc(0),
    });
    assert.deepEqual(signals.filter(([, name]) => name === 'SIGKILL'), [[-41, 'SIGKILL']]);
    assert.deepEqual(events, [['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }]]);
  }
});

// proves R-STATE-14, R-STATE-15
test('an escaped holder keeps both streams open until the exact output bound', async () => {
  const { child, exit, advance, result, events } = command();
  let settled = false;
  const observed = result.then(value => { settled = true; return value; });
  child.stdout.write('early');
  exit(child, 3);
  await turn();
  await advance(6);
  await turn();
  assert.equal(settled, false);
  assert.equal(child.stdout.destroyed, false);
  assert.equal(child.stderr.destroyed, false);
  assert.deepEqual(events, []);
  child.stderr.write('late');
  await advance(7);
  await turn();
  assert.equal(settled, true);
  assert.equal(child.stdout.destroyed, true);
  assert.equal(child.stderr.destroyed, true);
  assert.deepEqual(await observed, {
    exit: 3, timedOut: false, stdout: Buffer.from('early'), stderr: Buffer.from('late'),
  });
  assert.deepEqual(events, [['output.held', { group: 41, bound: 7 }]]);
});

test('the process-table tool the adapter reads by default is named by absolute path, and is ps', () => {
  assert.equal(fakeHost().host.ps, PS);
  assert.ok(isAbsolute(PS), `${PS} is not an absolute path`);
  assert.match(fakeHost().host.ps, /\/(?:ps|process-table\.sh)$/);
});

test('a call with no L0 emitter starts no process, and fails naming the missing emitter', async () => {
  // Absent, null, and a value with no `emit` to call: none of them can record a kill.
  for (const [what, emitter] of [['undefined', undefined], ['null', null], ['an object with no emit', {}], ['emit that is not a function', { emit: 'L0' }]]) {
    const { result, children } = command({ emitter });
    await assert.rejects(result, /emitter/, what);

    assert.equal(children.length, 0, `the command ran, given ${what}`);
  }
});

test('a call with no timeout starts no process, and fails naming the missing timeout', async () => {
  for (const [what, timeout] of [['undefined', undefined], ['null', null]]) {
    const { result, children } = command({ timeout });
    await assert.rejects(result, /timeout/, what);

    assert.equal(children.length, 0, `the command ran, given ${what}`);
  }
});

test('a timeout that is not a positive finite number of milliseconds starts no process, and the failure names it', async () => {
  for (const timeout of [0, -1, NaN, Infinity, '300']) {
    const { result, children } = command({ timeout });
    await assert.rejects(result, (error) => {
      assert.ok(error.message.includes(`timeout ${timeout} `), `the failure does not name the timeout ${timeout}: ${error.message}`);
      return true;
    });

    assert.equal(children.length, 0, `the command ran, given the timeout ${timeout}`);
  }
});

/**
 * An object with `toString` and a hook for `util.inspect`, each doing `does`. The hook is not
 * enumerable, so an `inspect` that ignores it prints only `toString`: Node 20 and Node 26 print an
 * enumerable symbol key differently, and a hidden one alike.
 */
function hooked(does) {
  return Object.defineProperty({ toString() { return does(); } }, Symbol.for('nodejs.util.inspect.custom'), { value: does });
}

/** An object whose `toString` and whose hook for `util.inspect` each throw. */
const throwing = hooked(() => { throw new Error('no conversion'); });

/** An object whose `toString` and whose hook for `util.inspect` each print nothing. */
const blank = hooked(() => '');

test('the refusal of an invalid timeout names the value and its type', async () => {
  for (const [timeout, named] of [
    ['5', 'the timeout 5 (of type string)'],
    [null, 'the timeout null (of type null)'],
    [NaN, 'the timeout NaN (of type number)'],
    // A template literal throws on each of these three, so the refusal must print them another way.
    [Symbol('t'), 'the timeout Symbol(t) (of type symbol)'],
    [Object.create(null), 'the timeout [Object: null prototype] {} (of type object)'],
    [{ toString() { throw new Error('no toString'); } }, 'the timeout { toString: [Function: toString] } (of type object)'],
    // Each of these prints as nothing, so the refusal must print them so they show.
    [[], 'the timeout [] (of type object)'],
    ['', 'the timeout \'\' (of type string)'],
    // Each of these prints nothing, or throws, however it is asked to print itself, so the refusal
    // must print what the object holds.
    [throwing, 'the timeout { toString: [Function: toString] } (of type object)'],
    [blank, 'the timeout { toString: [Function: toString] } (of type object)'],
  ]) {
    const { result, children } = command({ timeout });
    await assert.rejects(result, (error) => {
      assert.ok(error.message.includes(named), `the failure does not say "${named}": ${error.message}`);
      return true;
    });

    assert.equal(children.length, 0, `the command ran, given ${named}`);
  }
});

function heldTimers() {
  const { host, advance, pending } = fakeHost();
  const delays = [];
  let unrefs = 0;
  return {
    advance, pending, delays, unrefs: () => unrefs,
    cancel: host.clock.cancel,
    schedule(run, delay) {
      delays.push(delay);
      const timer = host.clock.schedule(run, delay);
      return { ...timer, unref() { unrefs += 1; timer.unref(); } };
    },
  };
}

test('a forge wait asks whenElapsed to keep its timer alive until the next read', () => {
  const timers = heldTimers();
  const cancel = whenElapsed(5000, () => {}, { ...timers, hold: true });
  assert.equal(timers.pending(), 1);
  cancel();
  assert.equal(timers.pending(), 0);
  assert.equal(timers.unrefs(), 0);
  const release = whenElapsed(5000, () => {}, timers);
  assert.equal(timers.unrefs(), 1);
  release();
  assert.equal(timers.pending(), 0);
});

test('a delay past the largest one Node timer keeps elapses over timers each within it, adding up to the delay exactly', async () => {
  const timers = heldTimers();
  const total = 2 * TIMER_MAX + 5;
  let done = false;

  whenElapsed(total, () => { done = true; }, timers);

  for (const at of [TIMER_MAX, 2 * TIMER_MAX, total]) {
    await timers.advance(at - 1);
    assert.equal(done, false);
    assert.equal(timers.pending(), 1);
    await timers.advance(at);
  }
  assert.equal(done, true);
  assert.deepEqual(timers.delays, [TIMER_MAX, TIMER_MAX, 5]);
  assert.equal(timers.pending(), 0);
});

test('a delay cancelled partway through its timers never elapses', async () => {
  const timers = heldTimers();
  let done = false;

  const cancel = whenElapsed(TIMER_MAX + 1, () => { done = true; }, timers);
  await timers.advance(TIMER_MAX);
  assert.equal(timers.pending(), 1);
  cancel();
  await timers.advance(TIMER_MAX + 1);

  assert.equal(timers.pending(), 0, 'a timer is still armed');
  assert.equal(done, false);
});

const leader = () => ({ pid: 41, group: 41, state: 'S', name: 'worker', command: 'worker' });

// proves R-STATE-12, R-STATE-19
test('a stalled census loses partial and complete answers at the read deadline', async () => {
  for (const answer of [
    { stdout: '42' }, { stdout: '42 S\n' }, { stdout: '42 S\n43 S\n' },
    { stdout: '42 S\n', status: 2 }, { stderr: 'failed before closing' },
  ]) {
    const table = [survivor(), { ...survivor(), pid: 43 }];
    const { child, exit, close, advance, killedReads, events, result } =
      command({ table, reads: [{ ...answer, stalled: true }] });
    exit(child, 0);
    close(child);
    await turn();
    await advance(4);
    assert.deepEqual(killedReads, []);
    assert.deepEqual(events, []);
    await advance(5);
    await turn();
    assert.deepEqual(killedReads, ['SIGKILL']);
    assert.equal((await result).exit, 0);
    assert.deepEqual(events, [['group.killed', { group: 41, census: 'the process-table read timed out after 5 ms' }]]);
  }
});

// proves R-STATE-12, R-STATE-19
test('a completed census failure keeps its cause and cancels the deadline', async () => {
  for (const [answer, cause] of [
    [{ status: 2 }, /ended with 2/],
    [{ stderr: 'refused' }, /read failed: refused/],
  ]) {
    const { child, exit, close, advance, killedReads, events, result, pending } =
      command({ table: [survivor()], reads: [{ ...answer, elapsed: 4 }] });
    exit(child, 0);
    close(child);
    await turn();
    await advance(4);
    await turn();
    assert.equal((await result).exit, 0);
    assert.equal(events[0][0], 'group.killed');
    assert.match(events[0][1].census, cause);
    assert.equal(pending(), 0);
    await advance(5);
    assert.deepEqual(killedReads, []);
  }
});

// proves R-STATE-14
test('timeout retains every byte in its original stream', async () => {
  const stdout = Buffer.alloc(300_001, 0xff);
  const stderr = Buffer.from([0, 128, 1]);
  const { child, advance, result } = command({ table: [leader()] });
  child.stdout.write(stdout.subarray(0, 11));
  child.stderr.write(stderr);
  child.stdout.write(stdout.subarray(11));
  await advance(10);
  await turn();
  const ended = await result;
  assert.equal(ended.exit, 137);
  assert.equal(ended.timedOut, true);
  assert.ok(stdout.equals(ended.stdout), 'timeout lost or changed standard output');
  assert.ok(stderr.equals(ended.stderr), 'timeout lost or changed standard error');
  assert.deepEqual(Object.keys(ended).sort(), ['exit', 'stderr', 'stdout', 'timedOut']);
});

// proves R-STATE-12
test('the last group read excludes a named member that already exited', async () => {
  const states = '42 S\n43 S\n';
  const lines = '42 tail -f file\n43 quitter\n';
  const census = [states, lines, 'tail\n', 'quitter\n', lines, states].map(stdout => ({ stdout }));
  const zombie = { stdout: '42 S\n43 Z\n' };
  const tail = ['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }];
  const quitter = ['survivor.killed', { pid: 43, name: 'quitter', cmd: 'quitter' }];
  // The last snapshot can still show both live if the quitter exits inside that read.
  for (const [confirmation, expected] of [
    [[], [tail]],
    [[zombie], [tail]],
    [[{ stdout: states }], [tail, quitter]],
    [[{ status: 2, stderr: 'unread group' }, zombie], [tail]],
  ]) {
    const { child, exit, close, events, signals, result } =
      command({ table: [survivor()], reads: [...census, ...confirmation] });
    exit(child, 0);
    close(child);
    assert.equal((await result).exit, 0);
    if (!confirmation.length) assert.ok(signals.some(([pid, signal]) => pid === 43 && signal === 0));
    if (confirmation.length === 2) {
      const [name, fields] = events.pop();
      assert.equal(name, 'group.killed');
      assert.match(fields.census, /unread group/);
    }
    assert.deepEqual(events, expected);
  }
});

const printed = (...lines) => lines.map(stdout => ({ stdout }));

// proves R-STATE-12
test('a named survivor omitted from later rounds keeps its identity until the kill', async () => {
  const states = '42 S\n43 S\n';
  const lines = '42 tail -f file\n43 sh worker\n';
  const reads = printed(
    states, lines, 'tail\n', 'sh\n', lines, '42 S\n',
    '42 S\n', '42 tail -f file\n', 'tail\n', '42 tail -f file\n', '42 S\n',
    '42 S\n',
  );
  const table = [survivor(), { ...survivor(), pid: 43, name: 'sh', command: 'sh worker' }];
  const { child, exit, close, events, signals, result, advance } = command({ table, reads });
  exit(child, 0);
  close(child);
  await turn();
  assert.equal(signals.some(([, name]) => name === 'SIGKILL'), false);
  await advance(1);
  assert.equal((await result).exit, 0);
  assert.ok(signals.some(([pid, signal]) => pid === 43 && signal === 0));
  assert.deepEqual(table, []);
  assert.deepEqual(events, [
    ['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }],
    ['survivor.killed', { pid: 43, name: 'sh', cmd: 'sh worker' }],
  ]);
});

// proves R-STATE-12
test('confirmation names a live survivor missing from a successful partial or zombie-only census', async () => {
  const partial = printed('42 S\n', '42 tail -f file\n', 'tail\n', '42 tail -f file\n', '42 S\n');
  const zombie = printed('42 Z\n', '42 old\n', '42 old\n', '42 Z\n');
  for (const reads of [partial, zombie]) {
    const table = [survivor(), { ...survivor(), pid: 43, name: 'sh', command: 'sh worker' }];
    if (reads === zombie) table[0].state = 'Z';
    const { child, exit, close, events, result, advance } = command({ table, reads });
    exit(child, 0);
    close(child);
    await turn();
    if (reads === zombie) {
      assert.deepEqual(table.map(row => row.pid), [42]);
      table.pop();
      await advance(1);
    }
    assert.equal((await result).exit, 0);
    assert.deepEqual(table, []);
    const expected = [['survivor.killed', { pid: 43, name: 'sh', cmd: 'sh worker' }]];
    if (reads === partial) expected.unshift(['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }]);
    assert.deepEqual(events, expected);
  }
});

// proves R-STATE-12, R-STATE-19
test('empty census reads and a zombie-only census hiding the live leader record why the group was killed', async () => {
  for (const timed of [false, true]) {
    const missing = timed ? printed('42 Z\n', '42 old\n', '42 old\n', '42 Z\n') : Array(4).fill({ status: 1 });
    const table = timed ? [leader(), { ...survivor(), state: 'Z' }] : [survivor()];
    const { child, exit, close, events, signals, advance, result, pending } =
      command({ table, reads: [...missing, ...missing, ...missing, ...missing] });
    const start = timed ? 10 : 0;
    if (timed) await advance(start);
    else {
      exit(child, 0);
      close(child);
    }
    await turn();
    let tick = 0;
    const killed = () => signals.some(([pid, signal]) => pid === -41 && signal === 'SIGKILL');
    while (!killed() && tick < 10) {
      await advance(start + ++tick);
      await turn();
    }
    assert.ok(killed(), JSON.stringify(signals));
    if (timed) {
      assert.deepEqual(table.map(row => row.pid), [42]);
      table.pop();
      await advance(start + tick + 1);
      await turn();
    }
    assert.equal(pending(), 0, JSON.stringify({ tick, timed, events, signals }));
    assert.equal((await result).timedOut, timed);
    assert.equal(events.length, 1);
    assert.equal(events[0][0], 'group.killed');
    assert.match(events[0][1].census, timed ? /left out the group's leader/ : /named no process/);
  }
});

// proves R-STATE-12
test('confirmation listing only a zombie still counts the named leader that answers signal zero', async () => {
  const reads = printed('41 S\n42 Z\n', '41 worker\n42 old\n', 'worker\n', '41 worker\n42 old\n', '41 S\n42 Z\n', '42 Z\n');
  const table = [leader(), { ...survivor(), state: 'Z' }];
  const { advance, events, result, signals } = command({ table, reads });
  await advance(10);
  await turn();
  assert.deepEqual(table.map(row => row.pid), [42]);
  assert.ok(signals.some(([pid, signal]) => pid === 41 && signal === 0));
  table.pop();
  await advance(11);
  assert.equal((await result).timedOut, true);
  assert.deepEqual(events, [['timeout.killed', { pid: 41, name: 'worker', cmd: 'worker' }]]);
});

const tailCensus = () => printed('42 S\n', '42 tail -f file\n', 'tail\n', '42 tail -f file\n', '42 S\n');

// proves R-STATE-12, R-STATE-19
test('failed and empty confirmation reads keep the earlier name beside the reason for a group kill', async () => {
  for (const [answers, reason] of [
    [[{ status: 2, stderr: 'ps: failing on purpose' }], /ps: failing on purpose/],
    [[{ status: 1, stderr: 'bad group' }], /bad group/],
    [[{ status: 0, stderr: 'no memory' }], /no memory/],
    [[{ status: 1, stdout: '42 S\n' }], /ended with 1/],
    [Array(5).fill({ status: 1 }), /listed no process/],
  ]) {
    const { child, exit, close, events, advance, result, pending } =
      command({ table: [survivor()], reads: [...tailCensus(), ...answers, ...printed('42 S\n')] });
    exit(child, 0);
    close(child);
    await turn();
    for (let tick = 1; tick <= 10 && pending(); tick++) {
      await advance(tick);
      await turn();
    }
    assert.equal(pending(), 0);
    assert.equal((await result).exit, 0);
    assert.deepEqual(events[0], ['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }]);
    assert.equal(events.length, 2);
    assert.equal(events[1][0], 'group.killed');
    assert.match(events[1][1].census, reason);
    assert.doesNotMatch(events[1][1].census, /held a live process/);
  }
});

// proves R-STATE-12
test('an unread post-kill table keeps the named survivor and records the failed read', async () => {
  const table = [survivor(), { ...survivor(), pid: 43, state: 'Z' }];
  const reads = [...tailCensus(), ...printed('42 S\n43 Z\n'), { stalled: true }];
  const { child, exit, close, events, result, advance, killedReads, pending } = command({ table, reads });
  exit(child, 0);
  close(child);
  await turn();
  assert.deepEqual(table.map(row => row.pid), [43]);
  await advance(1);
  await turn();
  await advance(6);
  await turn();
  assert.deepEqual(killedReads, ['SIGKILL']);
  table.pop();
  await advance(8);
  await turn();
  assert.equal(pending(), 0);
  assert.equal((await result).exit, 0);
  assert.deepEqual(events[0], ['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }]);
  assert.equal(events[1][0], 'group.killed');
  assert.match(events[1][1].census, /after its kill failed/);
});

// proves R-STATE-12
test('a mid-exec state after a completed round postpones the name and command reads', async () => {
  const reads = [...printed('42 S\n', '42 old\n', 'sh\n', '42 new\n', '42 S\n', '42 ?\n'), ...tailCensus()];
  const trace = [];
  const { child, exit, close, events, result, advance, pending } =
    command({ table: [survivor()], reads, trace: entry => trace.push(entry) });
  exit(child, 0);
  close(child);
  await turn();
  await advance(1);
  await turn();
  assert.deepEqual(trace.filter(entry => entry.phase === 'read.start').map(entry => entry.args.at(-1)), [
    'pid=,stat=', 'pid=,command=', 'ucomm=', 'pid=,command=', 'pid=,stat=', 'pid=,stat=',
  ]);
  assert.deepEqual(events, []);
  await advance(3);
  await turn();
  assert.equal(pending(), 0);
  assert.equal((await result).exit, 0);
  assert.deepEqual(events, [['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }]]);
});

// proves R-STATE-12, R-STATE-19
test('a stalled last state read makes the kill unread despite a complete census', async () => {
  const reads = tailCensus();
  reads.push({ stalled: true, stdout: '42' });
  const { child, exit, close, advance, killedReads, events, result } = command({ table: [survivor()], reads });
  exit(child, 0);
  close(child);
  await turn();
  await advance(9);
  assert.deepEqual(killedReads, []);
  await advance(10);
  await turn();
  assert.deepEqual(killedReads, ['SIGKILL']);
  assert.equal((await result).exit, 0);
  const unread = events.find(([event]) => event === 'group.killed');
  assert.ok(unread);
  assert.match(unread[1].census, /read of the group just before its kill failed.*process-table read timed out after 5 ms/);
});

test('a leader start read must succeed before its deadline to hand off the group', async () => {
  const stdout = 'Thu Jan  1 00:00:00 1970\n';
  for (const [answer, failure] of [
    [{ elapsed: 5 }, /ETIMEDOUT/], [{ elapsed: 4, stderr: 'refused' }, /refused/],
    [{ elapsed: 4, status: 2 }, /ended with 2/], [{ elapsed: 4 }, null],
  ]) {
    const groups = [];
    const { result, child, exit, close, signals } = command({
      reads: [{ stdout, ...answer }], table: failure ? [leader()] : [],
      onGroup: (...args) => groups.push(args),
    });
    if (failure) {
      await assert.rejects(result, failure);
      assert.deepEqual(groups, []);
      assert.ok(signals.some(([group, signal]) => group === -41 && signal === 'SIGKILL'));
    } else {
      assert.deepEqual(groups, [[41, 0]]);
      exit(child, 0);
      close(child);
      assert.equal((await result).exit, 0);
    }
  }
});

// proves R-STATE-14, R-STATE-15
test('the command gets a detached group and only its own environment and input', async () => {
  const bytes = Buffer.from([255, 0, 9, 10]);
  for (const input of [undefined, bytes]) {
    const { child, launches, exit, close, result, events } = command({ input, env: { GIVEN: 'exact' } });
    assert.deepEqual(launches, [['worker', [], {
      cwd: '/', env: { GIVEN: 'exact' }, detached: true, stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
    }]]);
    if (input) {
      assert.deepEqual(child.stdin.read(), input);
      assert.ok(child.stdin.writableEnded);
    } else assert.equal(child.stdin, null);
    child.stdout.write(bytes);
    exit(child, 3);
    child.stderr.write(Buffer.from([0, 1]));
    close(child);
    assert.deepEqual(await result, { exit: 3, timedOut: false, stdout: bytes, stderr: Buffer.from([0, 1]) });
    assert.deepEqual(events, []);
  }
});

test('an unusable directory or failed launch names the cause and never reports a refused event', async () => {
  for (const options of [{ cwd: '/absent' }, { cwd: '/file' }, { cwd: '/executable' }, { start: { throws: 'EACCES' } }, { start: { error: 'ENOENT' } }]) {
    const { result, children } = command(options);
    await assert.rejects(result, error => {
      assert.equal(error.code, NOT_STARTED);
      assert.match(error.message, /worker/);
      if (options.cwd) assert.ok(error.message.includes(options.cwd), error.message);
      return true;
    });
    assert.deepEqual(children, []);
  }
});

// proves R-STATE-12
test('the kill record names each living member and excludes zombies', async () => {
  const table = [
    survivor(), { ...survivor(), pid: 43, state: 'Z' },
    { ...survivor(), pid: 44, name: 'café\n', command: '/work/é --log' },
    { ...survivor(), pid: 45, name: 'tail\t', command: '/work/tab' },
  ];
  const { child, exit, close, signals, result, events, advance } = command({ table });
  exit(child, 0);
  close(child);
  await turn();
  assert.deepEqual(table.map(row => row.pid), [43]);
  assert.deepEqual(signals.filter(([, signal]) => signal === 'SIGKILL'), [[-41, 'SIGKILL']]);
  table.pop(); // The parent reaps the remaining zombie between containment attempts.
  await advance(1);
  assert.equal((await result).exit, 0);
  assert.deepEqual(events, [
    ['survivor.killed', { pid: 42, name: 'tail', cmd: 'tail -f file' }],
    ['survivor.killed', { pid: 44, name: 'café\n', cmd: '/work/é --log' }],
    ['survivor.killed', { pid: 45, name: 'tail\t', cmd: '/work/tab' }],
  ]);
});

// proves R-STATE-14, R-STATE-16
test('refused records preserve every kill and the natural or timed out result', async () => {
  const cause = new Error('sink refused');
  const emitter = { emit() { throw cause; } };
  for (const expired of [false, true]) {
    const table = [expired ? leader() : { ...survivor(), pid: 43, name: 'cat', command: 'cat fifo' }, survivor()];
    const { child, exit, close, advance, result } = command({ table, emitter });
    const checked = assert.rejects(result, error => {
      assert.equal(error.code, EVENT_REFUSED);
      const event = expired ? 'timeout.killed' : 'survivor.killed';
      const expected = [
        expired ? { event, pid: 41, name: 'worker', cmd: 'worker', cause }
          : { event, pid: 43, name: 'cat', cmd: 'cat fifo', cause },
        { event, pid: 42, name: 'tail', cmd: 'tail -f file', cause },
      ];
      assert.deepEqual(error.unrecorded, expected);
      for (const { cmd } of expected) assert.ok(error.message.includes(cmd), error.message);
      if (expired) assert.match(error.message, /the timeout of 10 ms ended worker/);
      assert.deepEqual(error.result, {
        exit: expired ? 137 : 5, timedOut: expired, stdout: Buffer.from('out'), stderr: Buffer.from('err'),
      });
      return true;
    });
    child.stdout.write('out');
    child.stderr.write('err');
    if (expired) await advance(10);
    else {
      exit(child, 5);
      close(child);
    }
    await checked;
  }
});

test('a refused group handoff contains the command and keeps the original error', async () => {
  const cause = new Error('refused handoff');
  for (const refused of [false, true]) {
    const { result, signals } = command({
      table: [{ ...leader(), started: 'Thu Jan  1 00:00:00 1970' }],
      onGroup() { throw cause; },
      emitter: { emit() { if (refused) throw new Error('sink refused'); } },
    });
    await assert.rejects(result, error => {
      if (!refused) return error === cause;
      assert.equal(error.code, EVENT_REFUSED);
      assert.equal(error.cause, cause);
      assert.deepEqual(error.unrecorded.map(({ event, pid }) => ({ event, pid })), [
        { event: 'survivor.killed', pid: 41 },
      ]);
      return true;
    });
    assert.ok(signals.some(([group, signal]) => group === -41 && signal === 'SIGKILL'));
  }
});

// proves R-STATE-16
test('a signal before the deadline reports a nonzero exit without a timeout', async () => {
  const { child, exit, close, result, events } = command();
  exit(child, null, 'SIGTERM');
  close(child);
  const ended = await result;
  assert.ok(Number.isInteger(ended.exit) && ended.exit !== 0);
  assert.equal(ended.timedOut, false);
  assert.deepEqual(events, []);
});

// proves R-STATE-7
test('a member joining after the first kill is gone before the command settles', async () => {
  const zombie = { ...survivor(), pid: 43, state: 'Z' };
  const table = [survivor(), zombie];
  const { child, exit, close, signals, advance, result } = command({ table });
  let settled = false;
  const observed = result.then(value => { settled = true; return value; });
  exit(child, 0);
  close(child);
  await turn();
  assert.deepEqual(table, [zombie]);
  assert.equal(settled, false);
  assert.deepEqual(signals.filter(([, name]) => name === 'SIGKILL'), [[-41, 'SIGKILL']]);
  // The outsider joins while the zombie holds the group, then reaps the zombie.
  table.push({ ...survivor(), pid: 44, name: 'outsider' });
  table.shift();
  await advance(1);
  await turn();
  assert.deepEqual(table, []);
  assert.equal(settled, true);
  assert.equal((await observed).exit, 0);
});
