// ABOUTME: What publish-release.mjs and upgrade-engine.mjs share: how each starts a program, asks
// its owner a question at the terminal, and stops with a reason.

import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { gitEnvironment } from '../../src/substrate/git-environment.mjs';

export const REPO = 'williacj/rigger';
export const PACKAGE = '@williacj/rigger';

/**
 * Runs a program to its end. With `show` it has this command's own terminal, so a program that asks
 * its user something can. Otherwise its output is captured and it is given no input. A program still
 * running after `timeout` milliseconds, where that is given, is ended, and has no status.
 */
function run(command, args, { cwd, show = false, timeout } = {}) {
  const ran = spawnSync(command, args, {
    cwd, env: gitEnvironment(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    stdio: show ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    ...(timeout === undefined ? {} : { timeout: Math.ceil(timeout), killSignal: 'SIGKILL' }),
  });
  return { status: ran.status, stdout: ran.stdout ?? '', stderr: ran.stderr || (ran.error?.message ?? '') };
}

/** The programs, terminal and clock a command reaches. A test gives its own. */
export const HOST = { run, input: process.stdin, output: process.stdout, now: Date.now };

export const say = (world, text) => world.output.write(`${text}\n`);

/** What a program printed, or a throw that names `what` failed and carries what the program said. */
export function must(world, what, command, args, options) {
  const ran = world.run(command, args, options);
  if (ran.status !== 0) throw new Error([`${what} failed`, ran.stderr.trim()].filter(Boolean).join(': '));
  return ran.stdout.trim();
}

/** Goes on only where the person at the terminal types `yes`. Ctrl-C and end of input are no answer. */
export async function confirm(world, question) {
  if (world.input.isTTY !== true) throw new Error(`"${question}" needs a yes, and standard input is not a terminal`);
  const lines = createInterface({ input: world.input, terminal: false });
  const close = () => lines.close();
  process.once('SIGINT', close);
  const answer = await new Promise((resolve) => {
    lines.once('line', resolve);
    lines.once('close', () => resolve(null));
    world.output.write(`${question} Type yes to go on: `);
  });
  process.off('SIGINT', close);
  lines.close();
  if (answer === null) world.output.write('\n');
  if (answer !== 'yes') throw new Error(`the answer to "${question}" was not yes`);
}

/**
 * Runs `command` with this process's arguments where `url` names the file node was started with, and
 * exits with the status it gives. Ctrl-C ends the program the command is running, or its question.
 * The command then stops as at any other failure, so it still does what it owes before it exits.
 */
export async function runDirectly(url, command) {
  if (process.argv[1] === undefined || realpathSync(process.argv[1]) !== fileURLToPath(url)) return;
  process.on('SIGINT', () => {});
  process.exitCode = await command(process.argv.slice(2), HOST);
}
