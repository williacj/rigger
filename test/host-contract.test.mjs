// ABOUTME: Checks the controlled process host against native answers for independently established states.

import { test } from 'node:test';
import { once } from 'node:events';
import { until } from './process-fixtures.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { realHost } from '../src/substrate/host.mjs';
import { repositoryAt } from './git-repository.mjs';
import { fakeHost, nativeProgram } from './fake-host.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

function failureCode(call) {
  try { call(); } catch (error) { return error.code; }
  assert.fail('expected a host error');
}

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: host paths distinguish directories, files, aliases, missing paths and denied execution
test('physical aliases, stat identities and execute permission agree with native files', () => {
  const root = realpathSync.native(temporaryDirectory('host-identity-'));
  const file = join(root, 'data');
  const alias = join(root, 'alias');
  const absent = join(root, 'missing');
  writeFileSync(file, 'data', { mode: 0o600 });
  symlinkSync(root, alias);
  const directory = statSync(root, { bigint: true });
  const regular = statSync(file, { bigint: true });
  assert.ok(directory.isDirectory() && regular.isFile());
  assert.equal(regular.mode & 0o111n, 0n);
  const { host } = fakeHost({ paths: new Map([
    [root, { directory: true, executable: true, dev: directory.dev, ino: directory.ino }],
    [alias, { target: root }],
    [file, { executable: false, dev: regular.dev, ino: regular.ino }],
  ]) });
  const child = realHost.spawnSync(file, [], { cwd: alias });
  assert.equal(child.error?.code, 'EACCES');
  assert.equal(realHost.realpath(alias), root);
  for (const path of [root, alias, file]) {
    assert.equal(host.realpath(path), realHost.realpath(path));
    const native = realHost.stat(path, { bigint: true });
    const modeled = host.stat(path, { bigint: true });
    assert.equal(modeled.dev, native.dev);
    assert.equal(modeled.ino, native.ino);
    assert.equal(modeled.isDirectory(), native.isDirectory());
  }
  assert.equal(host.access(root), realHost.access(root));
  for (const [operation, path, code] of [
    ['stat', absent, 'ENOENT'], ['realpath', absent, 'ENOENT'],
    ['access', absent, 'ENOENT'], ['access', file, 'EACCES'],
  ]) {
    const actual = failureCode(() => realHost[operation](path));
    assert.equal(actual, code);
    assert.equal(failureCode(() => host[operation](path)), actual, operation + ' on ' + path);
  }
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: host identity belongs to the configured process and user
test('the configured host reports the native caller identity', () => {
  const observer = realHost.spawnSync(process.execPath, ['-e',
    'console.log(JSON.stringify({ pid: process.ppid, uid: process.getuid() }))',
  ], { encoding: 'utf8' });
  assert.equal(observer.status, 0, observer.stderr);
  const identity = JSON.parse(observer.stdout);
  assert.deepEqual(identity, { pid: process.pid, uid: process.getuid() });
  const { host } = fakeHost(identity);
  assert.equal(host.pid(), realHost.pid());
  assert.equal(host.uid(), realHost.uid());
});

async function observeChild(child) {
  assert.ok(Number.isInteger(child.pid) && child.pid > 0);
  const events = [];
  const out = [];
  const err = [];
  child.stdout.on('data', bytes => out.push(bytes));
  child.stderr.on('data', bytes => err.push(bytes));
  child.on('exit', (status, signal) => events.push(['exit', status, signal]));
  const closed = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (status, signal) => {
      events.push(['close', status, signal]);
      resolve([child.stdout.readableEnded, child.stderr.readableEnded]);
    });
  });
  child.stdin.end('request');
  const drained = await closed;
  return { events, drained, out: Buffer.concat(out), err: Buffer.concat(err) };
}

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: spawn keeps input, output, exit and final close distinct
test('spawned child exit and close preserve the nonzero status and both byte streams', async () => {
  for (const status of [0, 7]) {
    const source = `
      process.stdin.pipe(process.stdout);
      process.stderr.write('diagnostic');
      process.exitCode = ${status};
    `;
    const native = await observeChild(realHost.spawn(process.execPath, ['-e', source]));
    assert.deepEqual(native, {
      events: [['exit', status, null], ['close', status, null]], drained: [true, true],
      out: Buffer.from('request'), err: Buffer.from('diagnostic'),
    });
    const { host, exit, close } = fakeHost({ starts: [{ pid: 41 }] });
    const child = host.spawn(process.execPath, ['-e', source]);
    const observed = observeChild(child);
    child.stdout.write(child.stdin.read());
    child.stderr.write('diagnostic');
    exit(child, status);
    close(child);
    assert.deepEqual(await observed, native);
  }
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: a failed start either throws synchronously or emits an error without a pid
test('missing and non-executable commands emit distinct errors without allocating a pid', async () => {
  const root = temporaryDirectory('host-start-');
  const denied = join(root, 'denied');
  writeFileSync(denied, 'data', { mode: 0o600 });
  for (const [path, code] of [[join(root, 'absent'), 'ENOENT'], [denied, 'EACCES']]) {
    async function failed(host) {
      const child = host.spawn(path, []);
      assert.equal(child.pid, undefined);
      const error = await new Promise(resolve => child.once('error', resolve));
      return error.code;
    }
    const native = await failed(realHost);
    assert.equal(native, code);
    const { host } = fakeHost({ starts: [{ error: code }] });
    assert.equal(await failed(host), native);
  }
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: asynchronous reads preserve complete, empty, failed and truncated tool answers
test('asynchronous row, no-match and tool-failure reads preserve status and stderr', async () => {
  for (const [name, source, answer] of [
    ['row', 'console.log(" 41 S")', { stdout: ' 41 S\n' }],
    ['no match', 'process.exitCode = 1', { status: 1 }],
    ['tool failure', 'console.error("bad field"); process.exitCode = 2', { status: 2, stderr: 'bad field\n' }],
  ]) {
    const read = host => new Promise(resolve => {
      host.execFile(process.execPath, ['-e', source], { encoding: 'utf8' }, (error, stdout, stderr) => {
        resolve({ code: error?.code ?? 0, stdout, stderr });
      });
    });
    const native = await read(realHost);
    assert.deepEqual(native, { code: answer.status ?? 0, stdout: answer.stdout ?? '', stderr: answer.stderr ?? '' }, name);
    assert.deepEqual(await read(fakeHost({ reads: [answer] }).host), native, name);
  }
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: synchronous reads charge elapsed time and distinguish failure, signal and budget exhaustion
test('synchronous child results distinguish exit, signal and a missing executable', () => {
  const missing = join(temporaryDirectory('host-missing-'), 'absent');
  for (const [program, args, answer] of [
    [process.execPath, ['-e', 'console.log("ok"); console.error("bad"); process.exitCode = 7'], { status: 7, stdout: 'ok\n', stderr: 'bad\n' }],
    [process.execPath, ['-e', 'process.kill(process.pid, "SIGTERM")'], { signal: 'SIGTERM' }],
    [missing, [], { error: 'ENOENT' }],
  ]) {
    function observe(host) {
      const { status, signal, error, stdout, stderr } = host.spawnSync(program, args, { encoding: 'utf8' });
      return { status, signal, code: error?.code, stdout, stderr };
    }
    const native = observe(realHost);
    assert.equal(native.code, answer.error);
    assert.equal(native.signal, answer.signal ?? null);
    assert.equal(native.status, answer.status ?? null);
    assert.deepEqual(observe(fakeHost({ reads: [answer] }).host), native);
  }
});

// Host reason: real deadline; a ready child holds its read open until the scheduled kill.
// Ordinary decision counterpart: test/fake-host.test.mjs :: a stalled identity read is killed only at its deadline and a completed read cancels the timer
test('scheduled kill interrupts a ready read and a cancelled callback stays silent', async t => {
  async function observe({ host, advance }) {
    const log = [];
    let child;
    const completion = new Promise(resolve => {
      child = host.execFile(process.execPath, ['-e', 'process.stdin.resume(); console.log("ready")'], {}, error => {
        resolve(error?.signal);
      });
    });
    if (!advance) {
      t.after(() => {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      });
      const ready = await new Promise((resolve, reject) => {
        child.stdout.once('data', resolve);
        child.once('error', reject);
        child.once('exit', () => reject(new Error('exited before readiness')));
      });
      assert.equal(ready.toString(), 'ready\n');
    }
    const clock = host.clock;
    clock.cancel(clock.schedule(() => log.push('cancelled'), 1));
    clock.schedule(() => {
      log.push('scheduled');
      host.killChild(child, 'SIGKILL');
    }, 5);
    const paused = clock.pause(8);
    if (advance) await advance(8);
    await paused;
    assert.deepEqual(log, ['scheduled']);
    return await completion;
  }
  const native = await observe({ host: realHost });
  assert.equal(native, 'SIGKILL');
  assert.equal(await observe(fakeHost({ reads: [{ stalled: true }] })), native);
});

async function held(t, cwd, program = '/bin/cat') {
  const child = realHost.spawn(program, [], { cwd, detached: true });
  const closed = once(child, 'close');
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await closed;
  });
  child.stdin.write('ready\n');
  const [data] = await Promise.race([once(child.stdout, 'data'), closed.then(() => assert.fail('child ended before readiness'))]);
  assert.equal(data.toString(), 'ready\n');
  return { pid: child.pid, closed };
}

function census(host, args, tool = host.ps) {
  const result = host.spawnSync(tool, args, { encoding: 'utf8', env: { LC_ALL: 'C' } });
  assert.ifError(result.error);
  assert.equal(result.stderr, '');
  assert.equal(result.signal, null);
  return [result.status, result.stdout];
}

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: signals address a member or group without proving disappearance
test('a stopped child remains in its group until continued, killed and reaped', { timeout: 30000 }, async t => {
  const { pid, closed } = await held(t, '/');
  const { host } = fakeHost({ table: [{ pid, group: pid, state: 'S' }] });
  for (const target of [pid, -pid]) {
    assert.equal(realHost.signal(target, 0), true);
    assert.equal(host.signal(target, 0), true);
  }
  const args = ['-g', String(pid), '-o', 'pid=,stat='];
  function stopped(source) {
    const [status, out] = census(source, args);
    assert.equal(status, 0);
    const [member, state] = out.trim().split(/\s+/);
    assert.equal(Number(member), pid);
    return state.startsWith('T');
  }
  for (const [signal, expected] of [['SIGSTOP', true], ['SIGCONT', false]]) {
    assert.equal(host.signal(pid, signal), realHost.signal(pid, signal));
    await until(() => stopped(realHost) === expected, t);
    assert.equal(stopped(host), expected, signal + ' census');
  }
  assert.equal(host.signal(-pid, 'SIGKILL'), realHost.signal(-pid, 'SIGKILL'));
  assert.deepEqual(await closed, [null, 'SIGKILL']);
  const absent = census(realHost, args);
  assert.deepEqual(absent, [1, '']);
  assert.deepEqual(census(host, args), absent);
  for (const target of [-pid, pid]) {
    const native = failureCode(() => realHost.signal(target, 0));
    assert.equal(native, 'ESRCH');
    assert.equal(failureCode(() => host.signal(target, 0)), native);
  }
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: working directory rows include caller, nested and unrelated paths and distinguish another user
test('working directory census preserves the matching, nested, unrelated and caller rows', async t => {
  const root = realpathSync.native(temporaryDirectory('host-cwd-'));
  const nested = join(root, 'sub');
  mkdirSync(nested);
  const table = [{ pid: process.pid, cwd: realpathSync.native('.') }];
  for (const cwd of [root, nested, '/']) {
    const { pid } = await held(t, cwd);
    table.push({ pid, cwd });
  }
  const uid = process.getuid();
  const args = ['-w', '-n', '-P', '-a', '-d', 'cwd', '-u', String(uid), '-p', table.map(row => row.pid).join(','), '-F', 'pun'];
  function rows(source, fields = args.at(-1)) {
    const [status, text] = census(source, [...args.slice(0, -1), fields], source.lsof);
    assert.equal(status, 0);
    return text.trimEnd().split(/\n(?=p\d+\n)/).sort();
  }
  // Some lsof versions include the descriptor implicitly. Ask for it explicitly too.
  const expected = descriptor => table.map(row => `p${row.pid}\nu${uid}\n${descriptor}n${row.cwd}`).sort();
  const explicit = rows(realHost, 'pufn');
  assert.deepEqual(explicit, expected('fcwd\n'));
  const native = rows(realHost);
  const implicitDescriptor = native[0]?.includes('\nfcwd\n');
  assert.deepEqual(native, implicitDescriptor ? explicit : expected(''));
  const { host } = fakeHost({ table, uid, pid: process.pid, implicitDescriptor });
  assert.deepEqual(rows(host), native);
  const missing = [...args];
  missing[missing.indexOf('-p') + 1] = '999999999';
  const absent = census(realHost, missing, realHost.lsof);
  assert.deepEqual(absent, [1, '']);
  assert.deepEqual(census(host, missing, host.lsof), absent);
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: process rows preserve padding, group, command, start and raw name fields
test('native ps exposes the detached group, start, full command and truncated kernel name', async t => {
  const root = realpathSync.native(temporaryDirectory('host-ps-'));
  const program = join(root, 'abcdefghijklmnopqrs');
  const built = realHost.spawnSync('/usr/bin/cc', ['-x', 'c', '-', '-o', program], {
    encoding: 'utf8',
    input: '#include <unistd.h>\nint main(void) { char buf[6]; if (read(0, buf, 6) != 6 || write(1, buf, 6) != 6) return 1; for (;;) pause(); }\n',
  });
  assert.equal(built.status, 0, built.stderr);
  const { pid } = await held(t, root, program);
  const one = ['-p', String(pid), '-o'];
  const [status, stamp] = census(realHost, [...one, 'lstart=']);
  assert.equal(status, 0);
  assert.match(stamp.trim(), /^[A-Z][a-z]{2} [A-Z][a-z]{2} +\d+ \d\d:\d\d:\d\d \d{4}$/);
  const name = process.platform === 'linux' ? 'abcdefghijklmno' : 'abcdefghijklmnop';
  const [pidStatus, pidText] = census(realHost, [...one, 'pid=']);
  assert.equal(pidStatus, 0);
  assert.equal(pidText.trim(), String(pid));
  const padding = pidText.match(/^ */)[0];
  const { host } = fakeHost({ table: [{
    pid, group: pid, ppid: process.pid, command: program, name, padding, started: stamp.trim(),
  }] });
  assert.deepEqual(census(host, [...one, 'pid=']), [pidStatus, pidText]);
  function fields(source, args) {
    const [code, text] = census(source, args);
    assert.equal(code, 0);
    return text.trim().split(/\s+/);
  }
  const group = [...one, 'pid=,ppid=,pgid=,lstart='];
  const native = fields(realHost, group);
  assert.deepEqual(native, [String(pid), String(process.pid), String(pid), ...stamp.trim().split(/\s+/)]);
  assert.deepEqual(fields(host, group), native, 'pid, parent, group and start fields');
  for (const args of [[...one, 'ucomm='], ['-ww', '-g', String(pid), '-o', 'pid=,command=']]) {
    const actual = fields(realHost, args);
    assert.deepEqual(actual, args.at(-1) === 'ucomm=' ? [name] : [String(pid), program]);
    assert.deepEqual(fields(host, args), actual);
  }
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: real git and tar finish with an empty controlled group census
test('real git and tar leave no group after the program succeeds', async () => {
  const cwd = repositoryAt(temporaryDirectory('native-git-'), { witness: 'committed here' });
  for (const [command, args] of [['git'], ['tar'], ['git', ['show', 'HEAD:witness']]]) {
    const { group, output } = await nativeProgram(realHost, command, args, cwd);
    assert.ok(Number.isInteger(group) && group > 0);
    if (args) assert.equal(output, 'committed here');
    else assert.match(output, command === 'git' ? /^git version / : /tar/i);
    const after = census(realHost, ['-g', String(group), '-o', 'pid=,stat=']);
    assert.deepEqual(after, [1, ''], command + ' group after exit');
  }
});

// Host reason: real deadline; a FIFO without a writer cannot complete its open before the synchronous timeout.
// Ordinary decision counterpart: test/fake-host.test.mjs :: synchronous reads charge elapsed time and distinguish failure, signal and budget exhaustion
test('the synchronous read deadline returns a timeout error and the requested signal', () => {
  const fifo = join(temporaryDirectory('host-sync-'), 'blocked');
  const made = realHost.spawnSync('/usr/bin/mkfifo', [fifo], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  assert.ok(statSync(fifo).isFIFO());
  function read(host) {
    const { status, signal, error, stdout, stderr } = host.spawnSync('/bin/cat', [fifo], {
      encoding: 'utf8', timeout: 100, killSignal: 'SIGKILL',
    });
    return [status, signal, error?.code, stdout, stderr];
  }
  const native = read(realHost);
  assert.deepEqual(native, [null, 'SIGKILL', 'ETIMEDOUT', '', '']);
  assert.deepEqual(read(fakeHost({ reads: [{ elapsed: 101 }] }).host), native);
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/fake-host.test.mjs :: signals address a member or group without proving disappearance
test('a member can leave a group whose leader is reaped while a zombie remains visible', { timeout: 30000 }, async t => {
  // The parent holds its children on private pipes. Closing the controller input also
  // releases every child on failure. Only the parent reaps its own children.
  const source = `
    use strict;
    use POSIX qw(setpgid);
    $| = 1;
    my @gates;
    sub member {
      my ($group) = @_;
      pipe(my $r, my $w) or die $!;
      my $pid = fork();
      die $! unless defined $pid;
      if (!$pid) {
        close $w;
        close $_ for @gates;
        read($r, my $byte, 1);
        exit 0;
      }
      close $r;
      push @gates, $w;
      setpgid($pid, $group) == 0 or die $!;
      return $pid;
    }
    my $leader = member(0);
    my $leaving = member($leader);
    my $zombie = member($leader);
    setpgid($leaving, $leaving) == 0 or die $!;
    close $gates[0];
    waitpid($leader, 0) == $leader or die $!;
    close $gates[2];
    print "$leader $leaving $zombie\\n";
    scalar <STDIN>;
    close $gates[1];
    waitpid($leaving, 0);
    waitpid($zombie, 0);
  `;
  const parent = realHost.spawn('/usr/bin/perl', ['-e', source]);
  const closed = once(parent, 'close');
  t.after(async () => {
    parent.stdin.end();
    await closed;
  });
  const [bytes] = await Promise.race([once(parent.stdout, 'data'), closed.then(() => assert.fail('fixture exited before reporting its members'))]);
  const [leader, leaving, zombie] = bytes.toString().trim().split(' ').map(Number);
  assert.ok([leader, leaving, zombie].every(pid => Number.isInteger(pid) && pid > 0));
  const { host } = fakeHost({ table: [
    { pid: leaving, group: leaving, state: 'S' },
    { pid: zombie, group: leader, state: 'Z', denyGroup: process.platform === 'darwin' },
  ] });
  const args = ['-g', String(leader), '-o', 'pid=,stat='];
  function members(source) {
    const [status, text] = census(source, args);
    assert.equal(status, 0);
    return text.trim().split('\n').map(line => {
      const [pid, state] = line.trim().split(/\s+/);
      return [Number(pid), state[0]];
    });
  }
  await until(() => members(realHost).some(([pid, state]) => pid === zombie && state === 'Z'), t);
  assert.deepEqual(members(realHost), [[zombie, 'Z']]);
  assert.deepEqual(members(host), members(realHost));
  assert.equal(failureCode(() => realHost.signal(leader, 0)), 'ESRCH');
  assert.equal(failureCode(() => host.signal(leader, 0)), 'ESRCH');
  function probe(source, target) {
    try { return source.signal(target, 0); } catch (error) { return error.code; }
  }
  const presence = source => [-leader, zombie, -leaving, leaving].map(target => probe(source, target));
  const native = presence(realHost);
  assert.deepEqual(native, [process.platform === 'darwin' ? 'EPERM' : true, true, true, true]);
  assert.deepEqual(presence(host), native);
  for (const target of [-leaving, leaving]) {
    assert.equal(realHost.signal(target, 0), true);
    assert.equal(host.signal(target, 0), true);
  }
  parent.stdin.end();
  assert.deepEqual(await closed, [0, null]);
});
