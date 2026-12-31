// ABOUTME: Provides a controllable host for process adapter tests.

import { EventEmitter } from 'node:events';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { temporaryDirectory } from './temporary-directory.mjs';
import { PassThrough } from 'node:stream';
import { realHost } from '../src/substrate/host.mjs';
import { manualClock } from './loop-clock.mjs';

function unexpected() {
  throw new Error('unscripted host operation');
}

// Reproduce the native observations cited below with npm run test:host -- test/host-contract.test.mjs.
// The named cases run the actual host operations alongside these answers.
export function fakeHost({
  uid = 501, pid = 17, paths = new Map(), starts = [], reads = [], table = [], implicitDescriptor = true,
} = {}) {
  // The scheduled kill case checks cancellation. The fixture chooses when time advances.
  const timer = manualClock(0);
  const { schedule, cancel, pending } = timer;
  let blocked = 0;
  const now = () => timer.now() + blocked;
  const advance = at => timer.advance(at - blocked);
  const pause = delay => new Promise(resolve => schedule(resolve, delay));
  // A scripted replacement may reuse an inode immediately. Real filesystems decide when to reuse it.
  // The physical aliases case checks native realpath, missing paths and inode identity.
  function realpath(path) {
    const target = paths.get(path)?.target ?? path;
    if (!paths.has(target)) throw Object.assign(new Error(path), { code: 'ENOENT' });
    return target;
  }
  const planned = typeof starts === 'function' ? starts : [...starts];
  const children = [];
  // The spawned child and missing and non-executable command cases observe Node spawn events.
  function spawn(command, args, options) {
    if (command === 'git' || command === 'tar') {
      if (command === 'tar' && (args.length !== 1 || args[0] !== '--version')) unexpected();
      return realHost.spawn(command, args, programOptions(options));
    }
    return scriptedChild(command, options);
  }

  function scriptedChild(command, options) {
    const plan = (typeof planned === 'function' ? planned() : planned.shift()) ?? unexpected();
    // The OS and Node decide whether startup fails immediately or asynchronously.
    // A real E2BIG depends on both the environment and the platform argument limit.
    const failure = code => Object.assign(new Error('spawn ' + command + ' ' + code), { code });
    if (plan.throws) throw failure(plan.throws);
    const child = Object.assign(new EventEmitter(), {
      exitCode: null, signalCode: null,
      stdin: options?.stdio?.[0] === 'ignore' ? null : new PassThrough(),
      stdout: new PassThrough(), stderr: new PassThrough(),
    });
    if (plan.error) {
      queueMicrotask(() => child.emit('error', failure(plan.error)));
    } else {
      child.pid = plan.pid;
      children.push(child);
    }
    return child;
  }

  function exit(child, status, signal = null) {
    child.exitCode = status;
    child.signalCode = signal;
    child.emit('exit', status, signal);
  }

  function close(child) {
    let remaining = 2;
    for (const stream of [child.stdout, child.stderr]) {
      stream.once('close', () => {
        if (--remaining === 0) child.emit('close', child.exitCode, child.signalCode);
      });
      stream.end();
    }
  }

  // Scripted reads may be truncated or stalled. Native tools choose their own
  // buffering and may finish before a caller can interrupt the read.
  const answers = [...reads];
  const killedReads = [];
  const signals = [];
  const stopped = new Map();
  // The stopped child case observes signal 0, ESRCH and stop/continue. The member case covers zombies.
  function signal(target, name) {
    signals.push([target, name]);
    // A self-signal records the re-raise without ending the test runner.
    if (target === pid) return true;
    const members = table.filter(row => target < 0 ? row.group === -target : row.pid === target);
    if (!members.length) throw failed('ESRCH');
    // Nested cleanup checks that even an unexpected delivery error reaches
    // the caller unchanged. The injected error is a diagnostic fault.
    const refusal = members.find(row => row.signalError);
    if (refusal) throw refusal.signalError;
    // EPERM is scripted. A real kernel checks credentials at delivery time.
    if (members.every(row => row.denied || (target < 0 && row.denyGroup))) throw failed('EPERM');
    for (const row of members) {
      if (row.denied || row.state === 'Z') continue;
      if (name === 'SIGSTOP' && row.state !== 'T') {
        stopped.set(row, row.state);
        row.state = 'T';
      }
      if (name === 'SIGCONT' && stopped.has(row)) {
        row.state = stopped.get(row);
        stopped.delete(row);
      }
      // Delivery, exit and reaping can be separated by arbitrary native scheduling.
      // A lingering member remains visible until the fixture changes its state.
      if (name === 'SIGKILL' && !row.linger) {
        table.splice(table.indexOf(row), 1);
        const child = children.find(each => each.pid === row.pid && each.exitCode === null && each.signalCode === null);
        if (child) queueMicrotask(() => {
          exit(child, null, name);
          close(child);
        });
      }
    }
    return true;
  }

  function next(tool, args) {
    if (answers.length) return answers.shift();
    const option = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
    const pids = option('-p')?.split(',').map(Number);
    const group = option('-g');
    const selected = table.filter(row => (!pids || pids.includes(row.pid)) &&
      (group === undefined || row.group === Number(group)));
    let lines;
    // The working directory census case runs lsof -F pun with and without matching pids.
    // Its -F pufn control identifies the descriptor some versions include implicitly.
    if (tool === realHost.lsof && option('-F') === 'pun') {
      // Foreign UIDs can be scripted even where the real user's lsof cannot see them.
      // Asked for no pids, real lsof lists the process that asks too: the look's case in
      // test/directory-census.test.mjs fails where it does not.
      const asking = pids ? [] : [{ pid, cwd: '/' }];
      lines = [...asking, ...selected].filter(row => row.cwd !== undefined && (!option('-u') || Number(option('-u')) === (row.uid ?? uid)))
        .map(row => `p${row.pid}\nu${row.uid ?? uid}\n${implicitDescriptor ? 'fcwd\n' : ''}n${row.cwd}`);
    } else if (tool === realHost.ps && option('-o')) {
      // The native ps case observes these columns on a detached process.
      const columns = option('-o').split(',');
      lines = selected.map(row => {
        // Scripted names and commands are already as truncated as the fixture needs.
        // Native width and kernel name limits vary by platform.
        const fields = {
          'pid=': (row.padding ?? '') + row.pid, 'ppid=': row.ppid, 'pgid=': row.group,
          'stat=': row.state, 'xstat=': row.xstat ?? '0', 'lstart=': row.started,
          'command=': row.command, 'ucomm=': row.name,
        };
        return columns.map(column => fields[column] ?? unexpected()).join(' ');
      });
    } else unexpected();
    return lines.length ? { stdout: lines.join('\n') + '\n' } : { status: 1 };
  }
  const failed = code => Object.assign(new Error(String(code)), { code });

  // The asynchronous row and scheduled kill cases observe callback values and cancellation.
  function execFile(tool, args, options, done) {
    const { stdout = '', stderr = '', status = 0, stalled, elapsed = 0 } = next(tool, args);
    let settled = false;
    function finish(error) {
      if (settled) return;
      settled = true;
      done(error, stdout, stderr);
    }
    const read = {
      stdout: new PassThrough(), stderr: new PassThrough(),
      kill(name) {
        if (settled) return false;
        killedReads.push(name);
        queueMicrotask(() => finish(Object.assign(failed(null), { signal: name, killed: true })));
        return true;
      },
    };
    if (!stalled) {
      const answer = () => finish(status === 0 ? null : failed(status));
      if (elapsed) schedule(answer, elapsed);
      else queueMicrotask(answer);
    }
    return read;
  }

  // The synchronous child and synchronous read deadline cases check spawnSync including ETIMEDOUT.
  function spawnSync(tool, args, { timeout, killSignal = 'SIGTERM' } = {}) {
    // C615 challenges the reader with malformed results, including missing streams
    // and throws before return. These fault injections must not acquire defaults.
    if (answers[0] && Object.hasOwn(answers[0], 'raw')) return answers.shift().raw;
    if (answers[0]?.thrown) throw answers.shift().thrown;
    const { status = 0, stdout = '', stderr = '', signal = null, error, elapsed = 0 } = next(tool, args);
    if (timeout > 0 && elapsed >= timeout) {
      blocked += timeout;
      return { status: null, signal: killSignal, error: failed('ETIMEDOUT'), stdout: '', stderr: '' };
    }
    blocked += elapsed;
    if (error) return { status: null, signal: null, error: failed(error) };
    return { status: signal ? null : status, signal, stdout, stderr };
  }

  const host = {
    ps: realHost.ps,
    lsof: realHost.lsof,
    spawn,
    spawnSync,
    execFile,
    killChild: (child, name) => child.kill(name),
    signal,
    // The physical aliases case checks bigint stats and access denial (EACCES).
    stat(path, { bigint = false } = {}) {
      const { dev, ino, directory } = paths.get(realpath(path));
      const value = bigint ? BigInt : Number;
      return { dev: value(dev), ino: value(ino), isDirectory: () => directory === true };
    },
    realpath,
    access(path) {
      if (!paths.get(realpath(path)).executable) throw Object.assign(new Error(path), { code: 'EACCES' });
    },
    // The configured host case checks the uid and pid of the caller.
    uid: () => uid,
    pid: () => pid,
    ending: new EventEmitter(),
    clock: { now, elapsed: now, pause, schedule, cancel },
  };
  return { host, advance, exit, close, killedReads, pending, signals, children, scriptedChild };
}

// Keep the workspace and pipes from L0. Neither the caller's PATH nor its Git configuration
// may reach the real programs under the controlled host.
function programOptions({ cwd, stdio = ['ignore', 'pipe', 'pipe'] } = {}) {
  const path = temporaryDirectory('host-tools-');
  for (const name of ['git', 'tar']) symlinkSync('/usr/bin/' + name, join(path, name));
  return {
    cwd, detached: true, stdio,
    env: { PATH: path, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
  };
}

export async function nativeProgram(host, command, args = ['--version'], cwd) {
  const child = host.spawn(command, args, host === realHost ? programOptions({ cwd }) : { cwd });
  const output = [];
  child.stdout.on('data', bytes => output.push(bytes));
  const status = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  if (status !== 0) throw new Error(command + ' failed with status ' + status);
  return { group: child.pid, output: Buffer.concat(output).toString() };
}
