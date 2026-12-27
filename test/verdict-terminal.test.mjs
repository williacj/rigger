// ABOUTME: Tests how `rigger verdict` is run, each in-scope row of the card's table A: the verb as
// its own process, at a pseudo-terminal or with standard input from a file, a pipe, /dev/null, or
// L0's process adapter, and only the terminal is asked.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { stepDispatch } from '../src/execution/step.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { PULL, RIGGER, assertRefused, assertWrites, atTerminal, run, world } from './verdict-world.mjs';


/** How long L0's process adapter lets the verb run. */
const UNREACHED = 600_000;

const pr = String(PULL);

/** What the verb names where it has no terminal to ask on. */
const NO_TERMINAL = /its standard input is no terminal, so it has no terminal to ask on/;

/** A run through L0's own process adapter, answered as `run` answers, with `call` added to its request. */
async function throughL0(where, call) {
  const result = await runCommand({ cwd: where.cwd, env: where.env, timeout: UNREACHED, emitter: { emit: () => {} }, ...call });
  return { status: result.exit, stdout: result.stdout, stderr: result.stderr };
}

// proves R-VERDICT-10
test('table A: with a terminal at its standard input, a pseudo-terminal, the verb shows the verdict and asks', async () => {
  const where = world();

  const ran = await atTerminal(where, [pr, 'sound'], { answer: 'n' });

  assert.ok(ran.asked, ran.shown);
  assert.match(ran.shown, /```rigger-marker\n/);
  assert.match(ran.shown, /Post this comment as your verdict on pull request #12\? \[y\/N\] /);
  assertWrites(where, 0);
});

// proves R-VERDICT-10
test('table A: with standard input from a file, even one holding y, nothing is posted and it says it has no terminal to ask on', () => {
  const where = world();
  const file = join(where.path, 'answer');
  writeFileSync(file, 'y\n');
  const before = where.comments();

  const ran = run(where, [pr, 'sound'], { stdin: { file } });

  assertRefused(where, ran, before, NO_TERMINAL);
});

// proves R-VERDICT-10
test('table A: with standard input from a pipe carrying y, nothing is posted and it says it has no terminal to ask on', () => {
  const where = world();
  const before = where.comments();

  const ran = run(where, [pr, 'sound'], { stdin: { text: 'y\n' } });

  assertRefused(where, ran, before, NO_TERMINAL);
});

// proves R-VERDICT-10
test('table A: with standard input from /dev/null, as a scheduler gives, nothing is posted and it says it has no terminal to ask on', () => {
  const where = world();
  const before = where.comments();

  const ran = run(where, [pr, 'sound'], { stdin: 'ignore' });

  assertRefused(where, ran, before, NO_TERMINAL);
});

// proves R-VERDICT-10, R-VERDICT-11
test('table A: started by L0\'s process adapter with no input, as a role\'s dispatch can be, nothing is posted and it says it has no terminal to ask on', async () => {
  const where = world();
  const before = where.comments();

  const ran = await throughL0(where, { command: process.execPath, args: [RIGGER, 'verdict', pr, 'sound'] });

  assertRefused(where, ran, before, NO_TERMINAL);
});

// proves R-VERDICT-10, R-VERDICT-11
test('table A: started by L0\'s process adapter with y piped in, as a role\'s dispatch with a prompt is, nothing is posted and it says it has no terminal to ask on', async () => {
  const where = world();
  const before = where.comments();

  const ran = await throughL0(where, { command: process.execPath, args: [RIGGER, 'verdict', pr, 'sound'], input: 'y\n' });

  assertRefused(where, ran, before, NO_TERMINAL);
});

// proves R-VERDICT-10, R-VERDICT-11
test('table A: started under /bin/sh by L0\'s process adapter, as a provisioning step is, nothing is posted and it says it has no terminal to ask on', async () => {
  const where = world();
  const before = where.comments();
  const step = stepDispatch({ run: `'${process.execPath}' '${RIGGER}' verdict ${pr} sound` }, where.cwd, where.env);
  assert.equal(step.command, '/bin/sh');

  const ran = await throughL0(where, { command: step.command, args: step.args, cwd: step.cwd, env: step.env });

  assertRefused(where, ran, before, NO_TERMINAL);
});

/** What a shell prints of the PATH it was given and the `gh` that PATH selects. */
const SHELL_PROBE = ['/bin/sh', '-c', 'printf "PATH=%s\\ngh=%s\\n" "$PATH" "$(command -v gh)"'];

/**
 * What a Node process prints of the `gh` its own spawn reaches: the relay hands an argument no
 * `gh` takes to the fake, which names it as a command it does not model, and a real `gh` would
 * answer something else.
 */
const NODE_PROBE = [process.execPath, '-e', "const r = require('node:child_process').spawnSync('gh', ['--rigger-which-gh'], { encoding: 'utf8' }); console.log('node-gh=' + JSON.stringify((r.stdout ?? '') + (r.stderr ?? '') + (r.error ? r.error.message : '')));"];

/** What the fake answers the probe's argument with, which no real `gh` prints. */
const FAKE_ANSWER = 'the fake gh does not model `gh --rigger-which-gh`';

test('outside a terminal, a shell and a Node process given the verb\'s environment reach the relay as `gh`', () => {
  const where = world();

  const shell = spawnSync(SHELL_PROBE[0], SHELL_PROBE.slice(1), { cwd: where.cwd, env: where.env, encoding: 'utf8' });
  const node = spawnSync(NODE_PROBE[0], NODE_PROBE.slice(1), { cwd: where.cwd, env: where.env, encoding: 'utf8' });

  assert.equal(shell.stdout, `PATH=${where.env.PATH}\ngh=${where.gh}\n`, shell.stderr);
  assert.ok(node.stdout.includes(FAKE_ANSWER), node.stdout + node.stderr);
});

test('at the pseudo-terminal the verb is run at, a shell and a Node process given the verb\'s environment reach the relay as `gh`', async () => {
  const where = world();

  const shell = await atTerminal(where, [], { command: SHELL_PROBE });
  const node = await atTerminal(where, [], { command: NODE_PROBE });

  assert.ok(shell.shown.includes(`PATH=${where.env.PATH}\ngh=${where.gh}\n`), shell.shown);
  assert.ok(node.shown.includes(FAKE_ANSWER), node.shown);
});

// Temporary, reverted by the next commit: card 2150's Linux red run and receipts, on CI's Ubuntu runner.
test('card 2150 Linux evidence', async () => {
  if (process.platform !== 'linux') return;
  const { symlinkSync, realpathSync } = await import('node:fs');
  const { temporaryDirectory } = await import('./temporary-directory.mjs');
  const { gzipSync } = await import('node:zlib');
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  const emit = (label, value) => {
    const packed = gzipSync(JSON.stringify(value)).toString('base64');
    for (let at = 0; at < packed.length; at += 2000) process.stderr.write('C2150 ' + label + ' ' + packed.slice(at, at + 2000) + '\n');
  };
  const call = (command, args, cwd = process.cwd()) => spawnSync(command, args, { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const head = call('git', ['rev-parse', 'HEAD']).stdout.trim();
  const tree = join(realpathSync(temporaryDirectory('c2150-')), 'tree');
  assert.equal(call('git', ['worktree', 'add', '--quiet', '--detach', tree, 'HEAD']).status, 0);
  try {
    symlinkSync(realpathSync('node_modules'), join(tree, 'node_modules'), 'dir');
    assert.equal(call('git', ['checkout', '725faadd480d755d61e04e4dd00a649e60049ffc', '--', 'test/verdict-world.mjs'], tree).status, 0);
    const red = call('sh', ['test/suite.sh', '--test-name-pattern=where script has ended', 'test/verdict-world.test.mjs'], tree);
    emit('RED', { head, status: red.status, signal: red.signal, stdout: red.stdout, stderr: red.stderr });
  } finally {
    call('git', ['worktree', 'remove', '--force', tree]);
  }
  const mutations = [
    ['V1', '`signal ${signal}`', '`ended by ${signal}`'],
    ['K1', '`signal ${signal}`', "'a signal'"],
    ['K2', 'complained += chunk;', "complained += '';"],
    ['K3', 'showed:\\n${shown}', 'showed:\\n'],
    ['K4', '${unwritten.message}', 'unsaid'],
  ];
  for (const [name, anchor, replacement] of mutations) {
    const ran = call('npm', ['run', '--silent', 'mutation:receipt', '--', '--source', 'test/verdict-world.mjs', '--anchor', anchor,
      '--count', '1', '--replacement=' + replacement, '--test', 'test/verdict-world.test.mjs', '--test-name-pattern', 'where script has ended']);
    emit(name, { status: ran.status, stdout: ran.stdout, stderr: ran.stderr });
  }
});
