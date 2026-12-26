// ABOUTME: Holds and releases logical makers through the shared process and agent fixtures.
import assert from 'node:assert/strict';
import { manualClock } from './loop-clock.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { fakeHost } from './fake-host.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { syncBuiltinESMExports } from 'node:module';
import childProcess, { spawnSync } from 'node:child_process';
import { logicalAgent, forgeStore } from './in-process-fixtures.mjs';

export function loopAgent(clock, codex, plans = {}, store) {
  const agent = logicalAgent(plans, { store, now: () => new Date(clock.now()).toISOString() });
  const held = new Map();
  const table = [];
  let serial = 900000000;
  const { host, exit, close } = fakeHost({ table, starts: () => ({ pid: ++serial }) });
  const spawnChild = host.spawn;
  const failures = [];
  // A poll or report wake must not advance an unrelated process deadline.
  // Probe expiry is stepped explicitly by the test that owns that deadline.
  Object.assign(host, { clock: codex ? clock : manualClock(), stat: realHost.stat, realpath: realHost.realpath, access: realHost.access });
  host.spawn = (command, args, options) => {
    const child = spawnChild(command, args, options);
    if (command === 'git') return child;
    assert.ok(['claude', 'codex', '/bin/sh'].includes(command), command);
    const { pid } = child;
    const row = { pid, group: pid, ppid: host.pid(), state: 'S', name: command, command, started: 'Thu Oct 29 12:00:00 2026' };
    table.push(row);
    async function dispatch() {
      if (command === '/bin/sh') {
        if (controller.step) return controller.step(args, options.cwd, options.env);
        // /bin/sh -c true returned 0 with empty streams on macOS 2026-12-23.
        assert.deepEqual(args, ['-c', 'true']);
        return 0;
      }
      if (command === 'codex') {
        const run = codex.start({ args, cwd: options.cwd, home: options.env.CODEX_HOME, pid });
        child.once('exit', () => { for (const dispose of run.cleanups?.() ?? []) dispose(); });
        await run.completed;
        for (const text of run.output?.() ?? []) child.stdout.write(text);
        return run.completed;
      }
      const chunks = [];
      if (child.stdin) for await (const bytes of child.stdin) chunks.push(bytes);
      const run = agent.start({ executable: command, args, input: Buffer.concat(chunks).toString(), cwd: options.cwd, env: options.env, pid });
      run.held.then(({ release }) => {
        held.set(pid, release);
        child.once('exit', () => {
          held.delete(pid);
          release();
        });
      });
      await run.completed;
      for (const text of run.output()) child.stdout.write(text);
      return run.exits().at(-1);
    }
    dispatch().catch(error => { failures.push(error); return 1; }).then(code => {
      if (!table.includes(row)) return;
      table.splice(table.indexOf(row), 1);
      exit(child, code);
      close(child);
    });
    return child;
  };
  const holder = (card, role = 'engineer') => agent.runs().find(run => run.card === card && run.role === role && held.has(run.pid))?.pid;
  const controller = {
    host, table, holder, wrote: agent.wrote, held: (card, role) => holder(card, role) !== undefined, runs: agent.runs,
    first: () => process.env.PATH,
    plan(card, role, act) { (plans[card] ??= {})[role] = act; },
    release(card, role) {
      const pid = holder(card, role);
      held.get(pid)();
      held.delete(pid);
    },
    finish() {
      for (const release of held.values()) release();
      if (failures.length) throw new AggregateError(failures);
    },
  };
  return controller;
}

/** Use real Git and the same serialized forge transactions for the verb and its agents. */
export function verbWorld(consumer, fake, clock, plan = {}, failingRead) {
  const store = forgeStore(fake.statePath);
  const agent = loopAgent(clock, undefined, plan, store);
  let failed = false;
  const send = async (command, args) => {
    assert.equal(command, 'gh');
    if (!failed && failingRead !== undefined && args.join(' ').includes(failingRead)) {
      failed = true;
      return { status: 1, stderr: 'the test fails this forge read once\n', stdout: '' };
    }
    return store.answer(args, { cwd: consumer, now: () => new Date(clock.now()).toISOString() });
  };
  const ask = (command, args) => {
    assert.equal(command, 'git');
    return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
  };
  return { agent, options: { target: consumer, clock, host: agent.host, send, ask } };
}

/** Complete a supplied command transcript on the same child, table and pipes as live loop fixtures. */
export function completedCommands(answer, clock) {
  const table = [];
  const starts = [];
  let serial = 900000000;
  const { host, scriptedChild, exit, close } = fakeHost({ table, starts: () => ({ pid: ++serial }) });
  const { spawnSync: identity, execFile: census } = host;
  Object.assign(host, { clock, stat: realHost.stat, realpath: realHost.realpath, access: realHost.access });
  host.spawn = (command, args, options) => {
    const response = answer(command, args, options);
    const child = scriptedChild(command, options);
    const { pid } = child;
    const row = { pid, group: pid, ppid: host.pid(), started: 'Sun Nov  1 21:00:00 2026' };
    table.push(row);
    starts.push({ command, args, options, child });
    Promise.resolve(response).then(({ stdout = '', stderr = '', exit: code = 0 }) => {
      table.splice(table.indexOf(row), 1);
      child.stdout.write(stdout);
      child.stderr.write(stderr);
      exit(child, code);
      close(child);
    });
    return child;
  };
  host.spawnSync = (tool, args, options) => {
    assert.equal(tool, host.ps, 'only the documented synchronous leader identity read is needed');
    assert.equal(args.at(-1), 'lstart=');
    return identity(tool, args, options);
  };
  host.execFile = (tool, args, options, done) => {
    if (tool === host.ps) assert.deepEqual(args, ['-A', '-o', 'pid=,ppid=,pgid=,lstart=']);
    else assert.equal(tool, host.lsof, 'completed commands leave an empty directory census');
    return census(tool, args, options, done);
  };
  host.killChild = () => assert.fail('an answered controlled read needs no kill');
  return { host, starts };
}

/** Observes native starts so an algorithm fixture cannot silently acquire host dependencies. */
export function nativeCalls(t) {
  const calls = [];
  const originals = new Map();
  for (const method of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) {
    const original = childProcess[method];
    originals.set(method, original);
    childProcess[method] = (...args) => {
      calls.push({ method, command: args[0] });
      return original(...args);
    };
  }
  syncBuiltinESMExports();
  t.after(() => {
    for (const [method, original] of originals) childProcess[method] = original;
    syncBuiltinESMExports();
  });
  return calls;
}

/** Keep Git real while controlling the default adapter's timer and group probe. */
export function controlJudgeCleanup(test) {
  const nativeClock = realHost.clock;
  const nativeSignal = realHost.signal;
  test.after(() => {
    assert.strictEqual(realHost.clock, nativeClock);
    assert.strictEqual(realHost.signal, nativeSignal);
  });

  // L1 judge cleanup opens its own Git adapter on the default host.
  test.beforeEach(t => {
    if (t.fullName !== t.name) return;
    assert.strictEqual(realHost.clock, nativeClock);
    assert.strictEqual(realHost.signal, nativeSignal);
    realHost.clock = manualClock();
    realHost.signal = fakeHost().host.signal;
  });
  test.afterEach(t => {
    // Register last so the transcript's own restoration and world teardown run first.
    if (t.fullName === t.name) t.after(() => {
      realHost.clock = nativeClock;
      realHost.signal = nativeSignal;
    });
  });
}
