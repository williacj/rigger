// ABOUTME: Regressions for the verdict fixture's isolated tool environment and real terminal boundary.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import childProcess, { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, delimiter, join } from 'node:path';

import { temporaryDirectory } from './temporary-directory.mjs';
import { assertWrites, atTerminal, realGhOn, world } from './verdict-world.mjs';
import { mkdirSync } from 'node:fs';
import { configWith, moduleOf, PULL } from './verdict-world.mjs';
import { gitIn, withOrigin } from './git-repository.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { pushTraced } from './push-fixtures.mjs';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { RIGGER } from './verdict-world.mjs';

const WORLD = new URL('./verdict-world.mjs', import.meta.url).href;

/** A harmless executable whose invocation would leave evidence beside it. */
function sentinel(directory) {
  const gh = join(directory, 'gh');
  writeFileSync(gh, '#!/bin/sh\nprintf called > "$0.called"\nexit 99\n');
  chmodSync(gh, 0o755);
  return gh;
}

for (const hasGh of [true, false]) {
  test(`world isolates its tools when Node's original directory ${hasGh ? 'holds' : 'does not hold'} gh`, (t) => {
    const directory = temporaryDirectory('rigger-verdict-node-bin-', { context: t });
    const node = join(directory, 'node');
    symlinkSync(process.execPath, node);
    symlinkSync('/usr/bin/git', join(directory, 'git'));
    const gh = hasGh ? sentinel(directory) : join(directory, 'gh');
    // Change only this child's executable spelling. Its executable is still the real Node,
    // reached through the controlled layout; no host bin directory is changed.
    const script = `
      import assert from 'node:assert/strict';
      process.execPath = process.argv[1];
      const { world, realGhOn } = await import(${JSON.stringify(WORLD)});
      const where = world();
      assert.deepEqual(realGhOn(where), []);
      assert.ok(!where.env.PATH.split(':').includes(process.argv[2]));
      console.log('world isolated');
    `;

    const ran = spawnSync(process.execPath, ['--input-type=module', '-e', script, node, directory], {
      encoding: 'utf8', env: { ...process.env, PATH: directory },
    });

    assert.equal(ran.status, 0, ran.stdout + ran.stderr);
    assert.match(ran.stdout, /world isolated/);
    assert.equal(existsSync(`${gh}.called`), false, 'the non-relay gh was executed');
  });
}

for (const position of ['before', 'after']) {
  test(`realGhOn detects a non-relay gh ${position} the relay on the actual PATH without executing it`, (t) => {
    const where = world();
    assert.deepEqual(realGhOn(where), []);
    const directory = temporaryDirectory('rigger-verdict-injected-bin-', { context: t });
    const gh = sentinel(directory);
    where.env.PATH = position === 'before' ? `${directory}${delimiter}${where.env.PATH}` : `${where.env.PATH}${delimiter}${directory}`;

    assert.deepEqual(realGhOn(where), [directory]);
    assert.equal(existsSync(`${gh}.called`), false, 'detection executed the non-relay gh');
  });
}

/** Runs `run` with each process the real `spawn` starts handed to `observe` as it starts. */
async function observingSpawn(observe, run) {
  const original = childProcess.spawn;
  childProcess.spawn = (...given) => {
    const child = original(...given);
    observe(child);
    return child;
  };
  syncBuiltinESMExports();
  try {
    return await run();
  } finally {
    childProcess.spawn = original;
    syncBuiltinESMExports();
  }
}

/** Observe the real utility's rejection without leaving its input relay waiting on a failed launch. */
async function observedTerminal(t, where, command) {
  let stderr = '';
  const ran = await observingSpawn((child) => {
    writeFileSync(join(where.path, 'terminal-child.pid'), `${child.pid}\n`);
    t.diagnostic(`terminal child pid ${child.pid}`);
    t.after(() => {
      child.stdin.end();
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      if (stderr.includes('script: unexpected number of arguments')) child.stdin.end();
    });
  }, () => atTerminal(where, [], { command }));
  return { ...ran, stderr };
}

/** The processes the host holds now, each with its parent, its state and its command's name. */
function processes() {
  const listed = spawnSync('/bin/ps', ['-A', '-o', 'pid=,ppid=,stat=,comm='], { encoding: 'utf8' });
  assert.equal(listed.status, 0, listed.stderr);
  return listed.stdout.split('\n').filter(Boolean).map((line) => {
    const [, pid, ppid, state, name] = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line);
    return { pid: Number(pid), ppid: Number(ppid), state, name: basename(name) };
  });
}

/** The one `cat` below process `root`, which carries what is typed to it. */
function catBelow(root) {
  const held = processes();
  const below = new Set([root]);
  for (let size = 0; size !== below.size;) {
    size = below.size;
    for (const { pid, ppid } of held) if (below.has(ppid)) below.add(pid);
  }
  const cats = held.filter(({ pid, name }) => below.has(pid) && name === 'cat');
  assert.equal(cats.length, 1, `below ${root}: ${JSON.stringify(held.filter(({ pid }) => below.has(pid)))}`);
  return cats[0].pid;
}

/** Ends process `pid` and returns once it holds nothing open: it is gone, or waits to be reaped. */
function endNow(pid) {
  process.kill(pid, 'SIGKILL');
  while (processes().some((each) => each.pid === pid && !each.state.startsWith('Z'))) { /* until it has ended */ }
}

/**
 * Runs `rigger verdict <PULL> sound` at the pseudo-terminal, ending the process `carrier` names,
 * given the terminal child's pid, after the question and before the answer is written. Answers the
 * rejection, what was written to the child's input, and every error nothing handled.
 */
async function typedAfterEnding(t, where, carrier) {
  const written = [];
  const unhandled = [];
  const output = { stdout: '', stderr: '' };
  const monitor = (error) => unhandled.push(error);
  process.on('uncaughtExceptionMonitor', monitor);
  t.after(() => process.off('uncaughtExceptionMonitor', monitor));
  let terminal;
  const rejection = await observingSpawn((child) => {
    terminal = child;
    t.diagnostic(`terminal child pid ${child.pid}`);
    for (const stream of ['stdout', 'stderr']) child[stream].on('data', (chunk) => { output[stream] += chunk; });
    const { write } = child.stdin;
    child.stdin.write = (...given) => {
      written.push(String(given[0]));
      return write.apply(child.stdin, given);
    };
  }, () => atTerminal(where, [String(PULL), 'sound'], { atPrompt: () => endNow(carrier(terminal.pid)) })
    .then((ran) => assert.fail(`atTerminal resolved: ${JSON.stringify(ran)}`), (error) => error));
  return { rejection, written, unhandled, output };
}

test('where the cat carrying the typed answer has ended, atTerminal rejects with the write error, both ends and both outputs, and writes the answer once', { skip: process.platform !== 'darwin' && 'cat carries the typed answer on macOS alone' }, async (t) => {
  const where = world();
  // Non-interactive bash sources BASH_ENV, so the terminal child itself writes to its standard error.
  const startup = join(where.path, 'startup.sh');
  writeFileSync(startup, 'echo "written on standard error" >&2\n');
  where.env.BASH_ENV = startup;
  const before = where.comments();

  const { rejection, written, unhandled } = await typedAfterEnding(t, where, catBelow);

  assert.match(rejection.message, /write EPIPE/);
  assert.match(rejection.message, /\bstatus 1\b/);
  assert.match(rejection.message, /\[y\/N\] [^]*nothing is posted/);
  assert.match(rejection.message, /written on standard error/);
  assert.match(rejection.message, /\bcat\b.*\bSIGKILL\b/);
  assert.deepEqual(unhandled, []);
  assert.deepEqual(where.comments(), before);
  assertWrites(where, 0);
  assert.deepEqual(written, ['y\n']);
});

test('where script has ended before the typed answer is written, atTerminal rejects with the write error, the child\'s end and both outputs', { skip: process.platform !== 'linux' && 'cat carries the typed answer to script elsewhere' }, async (t) => {
  const where = world();
  // glibc's loader reports a preload it cannot open on the standard error of what it loads.
  where.env.LD_PRELOAD = '/rigger-no-such-library.so';

  const { rejection, written, unhandled, output } = await typedAfterEnding(t, where, (pid) => pid);

  assert.match(rejection.message, /write EPIPE/);
  assert.match(rejection.message, /\bSIGKILL\b/);
  assert.match(rejection.message, /\[y\/N\] /);
  assert.match(output.stderr, /rigger-no-such-library\.so.*cannot be preloaded/);
  // What runs inside the terminal inherits the preload, so the terminal shows that line too.
  assert.ok(rejection.message.replace(output.stdout, '').includes(output.stderr),
    `the standard error does not stand apart from what the terminal showed:\n${rejection.message}`);
  assert.deepEqual(unhandled, []);
  assert.deepEqual(written, ['y\n']);
});

for (const status of [0, 23]) {
  test(`atTerminal preserves argument bytes and child exit status ${status}`, async (t) => {
    const where = world();
    const args = ['plain', 'two words', "apostrophe's", 'double"quote', '', '$(printf WRONG)', '$HOME;*', 'first\nsecond'];
    const script = 'console.log("argv=" + JSON.stringify(process.argv.slice(2))); process.exit(Number(process.argv[1]));';

    const ran = await observedTerminal(t, where, [process.execPath, '-e', script, String(status), ...args]);

    assert.equal(ran.status, status, ran.shown + ran.stderr);
    assert.ok(ran.shown.includes(`argv=${JSON.stringify(args)}\n`), ran.shown);
    assert.equal(ran.asked, false, 'a command that asked no verdict question received an answer');
  });
}

/**
 * Runs `rigger verdict <PULL> sound` at the pseudo-terminal, answering yes, through
 * `src/cli/verbs.mjs` and so with L5's push as it ships, in a world whose consumer config is this
 * repository's with `telemetry` as given (left out where undefined), the consumer repository given
 * a local bare `origin`. Every git call is traced. `repository: false` runs it in a directory git
 * names no repository for. Answers what the terminal showed and the exit status, the stream's
 * events, origin's data ref and the traced lines naming the push.
 */
async function verdictPushing(telemetry, { repository = true } = {}) {
  const { telemetry: _own, ...config } = configWith();
  const where = world({ consumer: moduleOf(telemetry === undefined ? config : { ...config, telemetry }) });
  const directory = temporaryDirectory('rigger-verdict-push-');
  const origin = join(directory, 'origin.git');
  const trace = join(directory, 'git-trace');
  if (repository) {
    withOrigin(where.cwd, origin);
  } else {
    where.cwd = join(directory, 'consumer');
    mkdirSync(where.cwd);
    writeFileSync(join(where.cwd, 'rigger.config.mjs'), moduleOf({ ...config, telemetry }));
  }
  where.env.GIT_TRACE = trace;
  const ran = await atTerminal(where, [String(PULL), 'sound']);
  const state = join(where.cwd, '.rigger');
  const events = existsSync(join(state, 'events.jsonl')) ? readEvents(state) : [];
  const tip = repository ? gitIn(origin, 'for-each-ref', '--format=%(objectname)', 'refs/rigger/events').trim() || undefined : undefined;
  return { ran, events, tip, origin, state, traced: pushTraced(trace) };
}

// proves R-SAFE-3
test('C1, C2, C3: verdict run as the command at a terminal, its config admitted with telemetry absent, telemetry.push absent, false, \'true\', 1 or {}, reaches no push side', async () => {
  for (const telemetry of [undefined, {}, { push: false }, { push: 'true' }, { push: 1 }, { push: {} }]) {
    const { ran, events, tip, traced } = await verdictPushing(telemetry);
    const said = `telemetry ${JSON.stringify(telemetry)}: exited ${ran.status}: ${ran.shown}`;
    assert.equal(ran.status, 0, said);
    assert.ok(events.length > 0, `${said}: verdict recorded nothing, so this proves nothing`);
    assert.deepEqual(events.filter(({ event }) => event === 'push.end'), [], said);
    assert.equal(tip, undefined, said);
    assert.deepEqual(traced, [], said);
  }
});

// proves R-RECORD-20
test('C6: verdict run as the command at a terminal, telemetry.push true, copies nothing: origin\'s data ref stays absent, no push side is reached, and no push.end is recorded', async () => {
  const { ran, events, tip, traced } = await verdictPushing({ push: true });
  const said = `exited ${ran.status}: ${ran.shown}`;
  assert.equal(ran.status, 0, said);
  assert.equal(ran.shown.includes('rigger: the push'), false, said);
  assert.ok(events.length > 0, `${said}: verdict recorded nothing, so this proves nothing`);
  assert.equal(tip, undefined, `${said}: origin holds the data ref`);
  assert.deepEqual(traced, [], said);
  assert.deepEqual(events.filter(({ event }) => event === 'push.end'), [], said);
});

// proves R-SAFE-3
test('C7: verdict run as the command at a terminal in a directory git names no repository for, telemetry.push true, names no state directory and reaches no push side', async () => {
  const { ran, state, traced } = await verdictPushing({ push: true }, { repository: false });
  const said = `exited ${ran.status}: ${ran.shown}`;
  assert.equal(ran.status, 1, said);
  assert.match(ran.shown, /git names no repository/, said);
  assert.equal(existsSync(state), false, said);
  assert.deepEqual(traced, [], said);
});

// proves R-SAFE-3
test('C5: verdict run as the command at a terminal, its config refused by the validator and holding telemetry.push true, reaches no push side', async () => {
  const { ran, events, tip, traced } = await verdictPushing({ push: true, extra: true });
  const said = `exited ${ran.status}: ${ran.shown}`;
  assert.equal(ran.status, 1, said);
  assert.match(ran.shown, /is refused: `telemetry\.extra`/, said);
  assert.deepEqual(events.filter(({ event }) => event === 'push.end'), [], said);
  assert.equal(tip, undefined, said);
  assert.deepEqual(traced, [], said);
});

/** The four verbs that copy nothing, in the README's order, each with the words after it. */
const COPYING_NOTHING = [['doctor', []], ['setup-board', []], ['plan', []], ['verdict', [String(PULL), 'sound']]];

// proves R-RECORD-20
test('doctor, setup-board, plan and verdict, each run as the command at a terminal with telemetry.push true, copy nothing: origin\'s data ref stays absent or at its commit, no push.end is recorded, and each answers as with the push off', async () => {
  const { telemetry: _own, ...config } = configWith();
  for (const [verb, args] of COPYING_NOTHING) {
    for (const before of ['absent', 'at a commit']) {
      const where = world({ consumer: moduleOf({ ...config, telemetry: { push: false } }) });
      const origin = join(temporaryDirectory('rigger-verdict-copy-'), 'origin.git');
      withOrigin(where.cwd, origin);
      if (before === 'at a commit') gitIn(origin, 'update-ref', 'refs/rigger/events', gitIn(origin, 'rev-parse', 'HEAD').trim());
      const tip = () => gitIn(origin, 'for-each-ref', '--format=%(objectname)', 'refs/rigger/events').trim() || undefined;
      const kept = tip();
      assert.equal(kept === undefined, before === 'absent', `${verb}: the data ref is not ${before}, so this proves nothing`);
      const state = join(where.cwd, '.rigger');
      const events = () => (existsSync(join(state, 'events.jsonl')) ? readEvents(state) : []);
      // The fake forge as it stood, so the run with the push on reads what the run with it off read.
      const forge = join(dirname(where.fake.gh), 'board.json');
      const seeded = readFileSync(forge);
      const command = [process.execPath, RIGGER, verb, ...args];
      const off = await atTerminal(where, args, { command });
      const recorded = events().length;
      writeFileSync(forge, seeded);
      writeFileSync(join(where.cwd, 'rigger.config.mjs'), moduleOf({ ...config, telemetry: { push: true } }));
      const on = await atTerminal(where, args, { command });
      const said = `${verb}, the data ref ${before}: exited ${on.status}: ${on.shown}`;
      const own = events().slice(recorded);
      assert.ok(own.length > 0 && own.every(({ run }) => run === own[0].run), `${said}: the run appended no event of its own, so this proves nothing`);
      assert.equal(tip(), kept, `${said}: origin's data ref moved`);
      assert.deepEqual(events().filter(({ event }) => event === 'push.end'), [], said);
      assert.equal(on.status, off.status, said);
      assert.equal(on.shown, off.shown, said);
    }
  }
});
