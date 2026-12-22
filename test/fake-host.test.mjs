// ABOUTME: Exercises the process adapter with controlled host answers and ending sources.

import { test } from 'node:test';
import { temporaryDirectory } from './temporary-directory.mjs';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { realHost } from '../src/substrate/host.mjs';
import { PassThrough } from 'node:stream';
import { manualClock } from './clock-report-world.mjs';
import { repositoryAt } from './git-repository.mjs';
import { fakeHost, nativeProgram } from './fake-host.mjs';
import { TIMER_MAX, whenElapsed, HANDLED, atExit, containNow, killRecordedGroup, runCommand } from '../src/substrate/process.mjs';
import { clockWith, controlledClock } from './loop-clock.mjs';

// proves R-STATE-9, R-STATE-17
test('the process adapter refuses a missing ending source before any host operation', async () => {
  for (const invoke of [
    host => containNow(17, { host, readTimeout: 7 }),
    host => killRecordedGroup({ group: 17, started: 0, host, readTimeout: 7 }),
    host => runCommand({ command: 'controlled', args: [], cwd: '/', env: {}, timeout: 7, host, emitter: { emit() {} } }),
  ]) {
    const calls = [];
    const tripwire = () => {
      calls.push('operation');
      throw new Error('host operation before validation');
    };
    const host = {
      clock: controlledClock(tripwire, tripwire, { schedule: tripwire, cancel: tripwire }),
      signal: tripwire, stat: tripwire, access: tripwire, execFile: tripwire, spawn: tripwire, spawnSync: tripwire,
    };
    await assert.rejects(Promise.resolve().then(() => invoke(host)), { name: 'TypeError', message: /ending/ });
    assert.deepEqual(calls, []);
  }
  // With the source present the same boundary must allow a group and reap it on exit.
  const table = [{ pid: 41, group: 41, state: 'S' }];
  const { host, child, result } = controlledCommand({ table });
  assert.equal(child.signalCode, null);
  host.ending.emit('exit', 0);
  assert.deepEqual(table, []);
  await result;
  assert.equal(child.signalCode, 'SIGKILL');
});

// proves R-STATE-9, R-STATE-17
test('two hosts sharing an ending source install cleanup once there and nowhere on the real process', async () => {
  const names = ['exit', ...HANDLED];
  const counts = (source) => names.map(name => source.listenerCount(name));
  const before = counts(process);
  const paths = new Map([['/', { directory: true, executable: true, dev: 1n, ino: 2n }]]);
  const table = [{ pid: 41, group: 41, state: 'S' }];
  const fixture = fakeHost({ paths, table, starts: [{ throws: 'E2BIG' }, { throws: 'E2BIG' }, { pid: 41 }] });
  const { ending } = fixture.host;
  const { signals } = fixture;
  for (const host of [fixture.host, { ...fixture.host }]) {
    await assert.rejects(runCommand({
      command: 'controlled', args: [], cwd: '/', env: {}, timeout: 7, host, emitter: { emit() {} },
    }), /E2BIG|argument list too long/);
  }
  assert.deepEqual(counts(process), before);
  assert.deepEqual(counts(ending), names.map(() => 1));
  const result = runCommand({
    command: 'controlled', args: [], cwd: '/', env: {}, timeout: 7, host: { ...fixture.host }, emitter: { emit() {} },
  });
  assert.equal(fixture.children[0].signalCode, null);
  ending.emit('SIGTERM', 'SIGTERM');
  assert.deepEqual(table, []);
  assert.deepEqual(signals.filter(([target]) => target === 17), [[17, 'SIGTERM']]);
  assert.deepEqual(signals.at(-1), [17, 'SIGTERM']);
  await result;
  assert.equal(fixture.children[0].signalCode, 'SIGKILL');
});

// proves R-STATE-9, R-STATE-17
test('ending a host kills only its pending read and group before its caller step', async () => {
  for (const pid of [42, 41]) {
    await isolatedEndings(pid, 'exit');
    await isolatedEndings(pid, 'SIGTERM');
  }
});

async function isolatedEndings(secondPid, event) {
  const events = [];
  atExit(() => events.push('real exit'));
  function running(pid) {
    const { ending } = fakeHost().host;
    const child = Object.assign(new EventEmitter(), {
      pid, exitCode: null, signalCode: null, stdout: new PassThrough(), stderr: new PassThrough(),
    });
    const read = {};
    let finishRead;
    const host = {
      ...realHost, ending, pid: () => 17, clock: clockWith(manualClock(0), { pause: assert.fail }),
      spawn: () => child,
      execFile(_ps, _args, _options, done) {
        finishRead = done;
        return read;
      },
      killChild(target, name) {
        assert.equal(target, read);
        events.push([pid, 'read', name]);
        finishRead(null, '', '');
      },
      // A failed census still requires a group kill. No real group is signalled.
      spawnSync: () => ({ status: 2, stdout: '', stderr: 'scripted census failure' }),
      signal(target, name) {
        if (target === 17) return events.push([target, name]);
        if (child.signalCode) throw Object.assign(new Error('absent'), { code: 'ESRCH' });
        if (name === 0) return;
        events.push([target, name]);
        child.signalCode = name;
        child.emit('exit', null, name);
        child.stdout.end();
        child.stderr.end();
      },
    };
    const emitter = { emit() {} };
    const command = runCommand({
      command: 'controlled', args: [], cwd: '/', env: {}, timeout: 100, emitter, host,
      onExit: group => events.push([group, 'caller']),
    });
    const pending = killRecordedGroup({ group: pid + 100, started: 0, host, emitter });
    assert.equal(typeof finishRead, 'function');
    assert.equal(child.signalCode, null);
    return { ending, command, pending, child };
  }
  const first = running(41);
  const second = running(secondPid);
  const expected = pid => [[pid, 'read', 'SIGKILL'], [-pid, 'SIGKILL'], [pid, 'caller']];
  first.ending.emit(event, event === 'exit' ? 0 : event);
  const firstEvents = expected(41);
  if (event !== 'exit') firstEvents.push([17, event]);
  assert.deepEqual(events, firstEvents);
  assert.equal(first.child.signalCode, 'SIGKILL');
  assert.equal(second.child.signalCode, null);
  second.ending.emit('exit', 0);
  assert.deepEqual(events, [...firstEvents, ...expected(secondPid)]);
  await Promise.all([first.command, first.pending, second.command, second.pending]);
}

test('the fake supplies every real host and clock member', () => {
  const { host } = fakeHost();
  for (const [real, fake, prefix] of [[realHost, host, ''], [realHost.clock, host.clock, 'clock.']]) {
    for (const name of Object.keys(real)) {
      assert.equal(typeof fake[name], typeof real[name], prefix + name);
    }
  }
});

test('fixture time wakes pauses and scheduled calls at their deadlines and excludes cancellation', async () => {
  const { host: { clock }, advance } = fakeHost();
  const seen = [];
  clock.cancel(clock.schedule(() => seen.push('cancelled'), 3));
  clock.schedule(() => seen.push('scheduled'), 4);
  const paused = clock.pause(5).then(() => seen.push('awake'));
  await advance(3);
  assert.equal(clock.now(), 3);
  assert.deepEqual(seen, []);
  await advance(4);
  assert.deepEqual(seen, ['scheduled']);
  await advance(5);
  assert.deepEqual(seen, ['scheduled', 'awake']);
  await paused;
  await advance(6);
  assert.deepEqual(seen, ['scheduled', 'awake']);
});

test('whenElapsed fires once at the requested delay across the native timer limit', async () => {
  for (const delay of [TIMER_MAX - 1, TIMER_MAX, TIMER_MAX + 3]) {
    const { host: { clock }, advance } = fakeHost();
    let calls = 0;
    whenElapsed(delay, () => calls++, clock);
    if (delay > TIMER_MAX) {
      await advance(TIMER_MAX);
      assert.equal(calls, 0, 'first chunk ended early');
    }
    await advance(delay - 1);
    assert.equal(calls, 0);
    await advance(delay);
    assert.equal(calls, 1);
    await advance(delay + 1);
    assert.equal(calls, 1);
  }
});

test('whenElapsed cancels both the initial and the rollover timer', async () => {
  for (const at of [TIMER_MAX - 1, TIMER_MAX]) {
    const { host: { clock }, advance } = fakeHost();
    let calls = 0;
    const cancel = whenElapsed(TIMER_MAX + 3, () => calls++, clock);
    await advance(at);
    cancel();
    if (at < TIMER_MAX) await advance(TIMER_MAX);
    await advance(TIMER_MAX + 3);
    assert.equal(calls, 0, 'cancelled at ' + at);
  }
});

test('host paths distinguish directories, files, aliases, missing paths and denied execution', () => {
  const paths = new Map([
    ['/work', { directory: true, dev: 4n, ino: 8n, executable: true }],
    ['/alias', { target: '/work' }],
    ['/file', { dev: 4n, ino: 9n, executable: false }],
  ]);
  const { host } = fakeHost({ paths });
  assert.equal(host.realpath('/alias'), '/work');
  assert.equal(host.realpath('/file'), '/file');
  assert.equal(host.stat('/work').isDirectory(), true);
  assert.equal(host.stat('/file').isDirectory(), false);
  assert.equal(host.access('/work'), undefined);
  assert.throws(() => host.access('/file'), { code: 'EACCES' });
  for (const read of [host.stat, host.realpath, host.access]) {
    assert.throws(() => read('/missing'), { code: 'ENOENT' });
  }
  const identity = path => {
    const { dev, ino } = host.stat(path, { bigint: true });
    return [dev, ino];
  };
  assert.deepEqual(identity('/alias'), [4n, 8n]);
  assert.deepEqual(identity('/file'), [4n, 9n]);
  paths.set('/file', { dev: 4n, ino: 8n });
  assert.deepEqual(identity('/file'), [4n, 8n]);
});

test('host identity belongs to the configured process and user', () => {
  const { host } = fakeHost({ uid: 702, pid: 230 });
  assert.equal(host.uid(), 702);
  assert.equal(host.pid(), 230);
});

test('spawn keeps input, output, exit and final close distinct', async () => {
  for (const status of [0, 7]) {
    const { host, exit, close } = fakeHost({ starts: [{ pid: 41 }] });
    const events = [];
    const child = host.spawn('controlled', [], { stdio: ['pipe', 'pipe', 'pipe'] });
    assert.equal(child.pid, 41);
    assert.equal(child.exitCode, null);
    child.on('exit', (...args) => events.push(['exit', ...args]));
    child.on('close', (...args) => events.push(['close', ...args]));
    const data = stream => Array.fromAsync(stream).then(bytes => Buffer.concat(bytes).toString());
    const input = data(child.stdin);
    const out = data(child.stdout);
    const err = data(child.stderr);
    child.stdin.end('request');
    assert.equal(await input, 'request');
    child.stdout.write('early');
    child.stderr.write('diagnostic');
    exit(child, status);
    assert.deepEqual(events, [['exit', status, null]]);
    assert.equal(child.exitCode, status);
    child.stdout.write(' late');
    close(child);
    assert.equal(await out, 'early late');
    assert.equal(await err, 'diagnostic');
    assert.deepEqual(events, [['exit', status, null], ['close', status, null]]);
  }
});

test('a failed start either throws synchronously or emits an error without a pid', async () => {
  for (const code of ['ENOENT', 'EACCES', 'E2BIG']) {
    const { host } = fakeHost({ starts: [{ throws: code }, { error: code }] });
    assert.throws(() => host.spawn('controlled', []), { code });
    const child = host.spawn('controlled', []);
    assert.equal(child.pid, undefined);
    const error = await new Promise(resolve => child.once('error', resolve));
    assert.equal(error.code, code);
  }
});

test('asynchronous reads preserve complete, empty, failed and truncated tool answers', async () => {
  const { host } = fakeHost({ reads: [
    { stdout: ' 41 S\n' }, { status: 1 }, { status: 2, stderr: 'bad field\n' },
    { stdout: ' 41' }, { stdout: 'bad row\n' },
  ] });
  const read = () => new Promise(resolve => {
    host.execFile(host.ps, ['-p', '41', '-o', 'pid=,stat='], {}, (error, out, err) => {
      resolve([error?.code ?? 0, out, err]);
    });
  });
  assert.deepEqual(await read(), [0, ' 41 S\n', '']);
  assert.deepEqual(await read(), [1, '', '']);
  assert.deepEqual(await read(), [2, '', 'bad field\n']);
  assert.deepEqual(await read(), [0, ' 41', '']);
  assert.deepEqual(await read(), [0, 'bad row\n', '']);
});

test('synchronous reads charge elapsed time and distinguish failure, signal and budget exhaustion', () => {
  const { host } = fakeHost({ reads: [
    { elapsed: 3, stdout: 'ok', stderr: 'diagnostic', status: 7 },
    { error: 'ENOENT' }, { signal: 'SIGTERM' }, { elapsed: 9 },
  ] });
  const read = () => host.spawnSync(host.ps, [], { encoding: 'utf8', timeout: 8 - host.clock.now(), killSignal: 'SIGKILL' });
  const first = read();
  assert.deepEqual([first.status, first.signal, first.error, first.stdout, first.stderr], [7, null, undefined, 'ok', 'diagnostic']);
  assert.equal(host.clock.now(), 3);
  const missing = read();
  assert.deepEqual([missing.status, missing.signal, missing.error.code, missing.stdout, missing.stderr], [null, null, 'ENOENT', undefined, undefined]);
  const ended = read();
  assert.deepEqual([ended.status, ended.signal, ended.error], [null, 'SIGTERM', undefined]);
  const late = read();
  assert.deepEqual([late.status, late.signal, late.error.code], [null, 'SIGKILL', 'ETIMEDOUT']);
  assert.equal(host.clock.now(), 8);
});

// proves R-STATE-11
test('a stalled identity read is killed only at its deadline and a completed read cancels the timer', async () => {
  for (const stalled of [true, false]) {
    const { host, advance, killedReads, pending, signals } = fakeHost({ reads: [stalled ? { stalled } : { status: 2, stderr: 'bad field' }] });
    const result = killRecordedGroup({ group: 41, started: 0, host, readTimeout: 7, emitter: { emit() {} } });
    const checked = assert.rejects(result, stalled ? { code: 'ETIMEDOUT' } : /bad field/);
    if (!stalled) await checked;
    await advance(6);
    assert.deepEqual(killedReads, []);
    assert.equal(pending(), stalled ? 1 : 0);
    await advance(7);
    await checked;
    assert.deepEqual(killedReads, stalled ? ['SIGKILL'] : []);
    assert.deepEqual(signals, [], 'an unconfirmed recorded group must not be signalled');
    assert.equal(pending(), 0);
  }
});

test('signals address a member or group without proving disappearance', () => {
  const table = [
    { pid: 40, group: 40, state: 'S' },
    { pid: 41, group: 40, state: 'R', linger: true },
    { pid: 51, group: 51, state: 'S', denied: true },
  ];
  const { host, signals } = fakeHost({ table });
  const census = () => host.spawnSync(host.ps, ['-g', '40', '-o', 'pid=,stat=']).stdout;
  for (const target of [41, -40]) assert.equal(host.signal(target, 0), true);
  for (const target of [51, -51]) assert.throws(() => host.signal(target, 0), { code: 'EPERM' });
  assert.equal(host.signal(41, 'SIGSTOP'), true);
  assert.equal(census(), '40 S\n41 T\n');
  assert.equal(host.signal(41, 'SIGCONT'), true);
  assert.equal(census(), '40 S\n41 R\n');
  table[1].group = 41;
  assert.equal(census(), '40 S\n');
  table[1].group = 40;
  host.signal(-40, 'SIGKILL');
  assert.deepEqual(signals.at(-1), [-40, 'SIGKILL']);
  assert.equal(census(), '41 R\n');
  assert.equal(host.signal(-40, 0), true);
  assert.throws(() => host.signal(40, 0), { code: 'ESRCH' });
  table[0].state = 'Z';
  assert.equal(census(), '41 Z\n');
  table[0].denyGroup = true;
  assert.throws(() => host.signal(-40, 0), { code: 'EPERM' });
  assert.equal(host.signal(41, 0), true);
  table.splice(table.findIndex(row => row.pid === 41), 1);
  assert.equal(census(), '');
  for (const target of [41, -40]) assert.throws(() => host.signal(target, 0), { code: 'ESRCH' });
});

test('process rows preserve padding, group, command, start and raw name fields', async () => {
  const { host } = fakeHost({ table: [{
    pid: 42, ppid: 9, group: 40, state: 'S', name: 'truncated-name',
    command: 'partial arg', started: 'Thu Oct 29 12:00:00 2026', padding: '  ',
  }] });
  const fields = columns => host.spawnSync(host.ps, ['-p', '42', '-o', columns]).stdout;
  assert.equal(fields('pid=,ppid=,pgid=,lstart='), '  42 9 40 Thu Oct 29 12:00:00 2026\n');
  assert.equal(fields('pid=,stat=,lstart='), '  42 S Thu Oct 29 12:00:00 2026\n');
  assert.equal(fields('ucomm='), 'truncated-name\n');
  assert.equal(fields('pid=,command='), '  42 partial arg\n');
  const text = await new Promise((resolve, reject) => {
    host.execFile(host.ps, ['-A', '-o', 'pid=,lstart='], {}, (error, out) => error ? reject(error) : resolve(out));
  });
  assert.equal(text, '  42 Thu Oct 29 12:00:00 2026\n');
});

test('working directory rows include caller, nested and unrelated paths and distinguish another user', () => {
  const { host } = fakeHost({ pid: 17, uid: 501, table: [
    { pid: 17, cwd: '/work' }, { pid: 42, cwd: '/work/sub' },
    { pid: 43, cwd: '/other' }, { pid: 44, cwd: '/work', uid: 502 },
  ] });
  const list = pids => host.spawnSync(host.lsof, ['-a', '-d', 'cwd', '-p', pids, '-F', 'pun']);
  assert.equal(list('17,42,43,44').stdout, 'p17\nu501\nfcwd\nn/work\np42\nu501\nfcwd\nn/work/sub\np43\nu501\nfcwd\nn/other\np44\nu502\nfcwd\nn/work\n');
  assert.equal(list('42').stdout, 'p42\nu501\nfcwd\nn/work/sub\n');
  assert.equal(list('45').status, 1);
});

test('lsof without implicit descriptors lists only the requested pid, uid and name', () => {
  const { host } = fakeHost({ implicitDescriptor: false, table: [
    { pid: 42, uid: 501, cwd: '/work/sub' }, { pid: 43, uid: 502, cwd: '/other' },
  ] });
  const answer = host.spawnSync(host.lsof, ['-a', '-d', 'cwd', '-p', '42,43', '-F', 'pun']);
  assert.equal(answer.status, 0);
  assert.equal(answer.stdout, 'p42\nu501\nn/work/sub\np43\nu502\nn/other\n');
});

function controlledCommand({ input, table = [] } = {}) {
  const paths = new Map([['/', { directory: true, executable: true, dev: 1n, ino: 2n }]]);
  const fixture = fakeHost({ starts: [{ pid: 41 }], table, paths });
  const events = [];
  const result = runCommand({
    command: 'held', args: [], cwd: '/', env: {}, timeout: 100, outputBound: 7,
    input, host: fixture.host, emitter: { emit: (name, fields) => events.push([name, fields]) },
  });
  return { ...fixture, events, result, child: fixture.children[0] };
}

const turn = () => new Promise(resolve => setImmediate(resolve));

// proves R-STATE-14, R-STATE-15
test('command exit cancels its timeout while later bytes still reach the result', async () => {
  const { exit, close, child, pending, result, events } = controlledCommand();
  assert.ok(child);
  child.stdout.write('first');
  exit(child, 0);
  await turn();
  assert.equal(pending(), 1, 'only the output deadline remains');
  child.stdout.write(' last');
  child.stderr.write('warning');
  close(child);
  assert.deepEqual(await result, { exit: 0, timedOut: false, stdout: Buffer.from('first last'), stderr: Buffer.from('warning') });
  assert.equal(pending(), 0);
  assert.deepEqual(events, []);
});

// proves R-STATE-14, R-STATE-15
test('a command that declines input keeps exit seven after EPIPE', async () => {
  const { exit, close, child, result } = controlledCommand({ input: Buffer.from('unread') });
  assert.ok(child);
  assert.ok(child.stdin.writableEnded);
  exit(child, 7);
  child.stdin.emit('error', Object.assign(new Error('broken pipe'), { code: 'EPIPE' }));
  close(child);
  assert.deepEqual(await result, { exit: 7, timedOut: false, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) });
});

// proves R-STATE-14, R-STATE-15
test('a holder outside the empty group loses both streams exactly at the output bound', async () => {
  const { child, advance, exit, result, events, signals } = controlledCommand();
  assert.ok(child);
  child.stdout.write('saved');
  child.stderr.write('also saved');
  exit(child, 0);
  let settled = false;
  result.then(() => { settled = true; });
  await turn();
  assert.ok(signals.some(([pid, name]) => pid === -41 && name === 0));
  await advance(6);
  assert.equal(settled, false);
  assert.equal(child.stdout.destroyed || child.stderr.destroyed, false);
  assert.deepEqual(events, []);
  await advance(7);
  assert.deepEqual(await result, { exit: 0, timedOut: false, stdout: Buffer.from('saved'), stderr: Buffer.from('also saved') });
  assert.ok(child.stdout.destroyed && child.stderr.destroyed);
  assert.deepEqual(events, [['output.held', { group: 41, bound: 7 }]]);
});

// proves R-STATE-16, R-STATE-17
test('the timeout starts containment only at the deadline and records the FIFO reader', async () => {
  const table = [
    { pid: 41, group: 41, state: 'S', command: 'held', name: 'held' },
    { pid: 42, group: 41, state: 'S', command: '/bin/cat /work/fifo', name: 'cat' },
  ];
  const { child, result, advance, events, signals } = controlledCommand({ table });
  await advance(99);
  assert.deepEqual(signals, []);
  assert.equal(child.signalCode, null);
  await advance(100);
  await turn();
  assert.ok(signals.some(([target, name]) => target === -41 && name === 'SIGKILL'));
  assert.equal(child.signalCode, 'SIGKILL');
  assert.deepEqual(await result, { exit: 137, timedOut: true, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) });
  assert.deepEqual(events, [
    ['timeout.killed', { pid: 41, name: 'held', cmd: 'held' }],
    ['timeout.killed', { pid: 42, name: 'cat', cmd: '/bin/cat /work/fifo' }],
  ]);
});

// proves R-STATE-11
test('a short identity read and its pause consume the next read’s budget', async () => {
  const { host, advance, killedReads, signals, pending } = fakeHost({
    table: [{ pid: 41, group: 41, state: 'S' }],
    reads: [{ status: 1, elapsed: 3 }, { stalled: true }],
  });
  const result = killRecordedGroup({ group: 41, started: 0, host, readTimeout: 7, emitter: { emit() {} } });
  const checked = assert.rejects(result, /listed no process.*for 7 ms.*given up/);
  await advance(3);
  await turn();
  assert.deepEqual(signals, [[-41, 0]]);
  await advance(4);
  await turn();
  assert.equal(pending(), 1);
  await advance(6);
  assert.deepEqual(killedReads, []);
  await advance(7);
  await checked;
  assert.deepEqual(killedReads, ['SIGKILL']);
  assert.deepEqual(signals, [[-41, 0]], 'the timed-out identity check must leave the group untouched');
  assert.equal(pending(), 0);
});

// proves R-STATE-19
test('containment pauses between kills and bounds living and zombie-only groups separately', async () => {
  for (const zombie of [false, true]) for (const margin of [0, 1]) {
    const member = { pid: 42, group: 41, state: 'S', name: 'held', command: 'held', linger: true };
    const { result, child, exit, close, events, advance, signals } = controlledCommand({ table: [member] });
    let settled = false;
    result.then(() => { settled = true; });
    exit(child, 0);
    close(child);
    await turn();
    const attempts = () => signals.filter(([pid, name]) => pid === -41 && name === 'SIGKILL').length;
    assert.equal(attempts(), 1);
    if (zombie) member.state = 'Z';
    await advance(1);
    await turn();
    assert.equal(attempts(), 2);
    await advance(2);
    await turn();
    assert.equal(attempts(), 2);
    await advance(3);
    await turn();
    assert.equal(attempts(), 3);
    const bound = zombie ? 1001 : 10000;
    await advance(bound - 50 - margin);
    await turn();
    await advance(bound - margin);
    await turn();
    assert.equal(settled, margin === 0);
    if (margin) await advance(bound + 49);
    await turn();
    assert.equal(settled, true);
    assert.equal((await result).exit, 0);
    assert.equal(events.length, 1);
    assert.equal(events[0][0], zombie ? 'survivor.killed' : 'survivor.unended');
    assert.equal(events[0][1].pid, 42);
  }
});

// proves R-STATE-10, R-STATE-11
test('the same group number authorizes a kill only with its recorded leader identity', async () => {
  const recorded = Date.UTC(2026, 9, 29, 12) / 1000;
  for (const second of [0, 1]) {
    const { host, signals } = fakeHost({ table: [{
      pid: 41, group: 41, state: 'S', started: 'Thu Oct 29 12:00:0' + second + ' 2026',
      name: 'held', command: 'held',
    }] });
    const events = [];
    await killRecordedGroup({ group: 41, started: recorded, host, emitter: { emit: (event, fields) => events.push([event, fields]) } });
    assert.deepEqual(signals.filter(([, name]) => name === 'SIGKILL'), second ? [] : [[-41, 'SIGKILL']]);
    assert.deepEqual(events, second ? [] : [['recorded.killed', { pid: 41, name: 'held', cmd: 'held' }]]);
  }
});

// proves R-STATE-12
test('synchronous containment passes only the remaining census budget to its next read', () => {
  const { host, signals } = fakeHost({
    table: [{ pid: 41, group: 41, state: 'S' }],
    reads: [{ stdout: '41 S\n', elapsed: 3 }, { elapsed: 9 }],
  });
  const outcome = containNow(41, { host, readTimeout: 7 });
  assert.equal(host.clock.now(), 7);
  assert.ok(signals.some(([target, name]) => target === -41 && name === 'SIGKILL'));
  assert.equal(outcome.kills.length, 1);
  assert.equal(outcome.kills[0][0], 'group.killed');
  assert.equal(outcome.kills[0][1].group, 41);
});

test('real git and tar finish with an empty controlled group census', async () => {
  const cwd = repositoryAt(temporaryDirectory('native-git-'), { witness: 'committed here' });
  for (const [command, args] of [['git'], ['tar'], ['git', ['show', 'HEAD:witness']]]) {
    const { host } = fakeHost();
    const { group, output } = await nativeProgram(host, command, args, cwd);
    if (args) assert.equal(output, 'committed here');
    else assert.match(output, command === 'git' ? /^git version / : /tar/i);
    const answer = host.spawnSync(host.ps, ['-g', String(group), '-o', 'pid=,stat=']);
    assert.deepEqual([answer.status, answer.stdout, answer.stderr], [1, '', '']);
  }
});
