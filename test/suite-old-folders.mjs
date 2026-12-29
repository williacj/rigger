// ABOUTME: Removes the suite's own kinds of temporary folder that are over a day old and that no
// running process uses, which the suite's reaper does once as each run starts.

import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';

import { pruneWorktreesAt } from './git-repository.mjs';
import { removeTemporaryDirectory } from './temporary-directory.mjs';
import { LSOF } from '../src/substrate/process.mjs';

// The programs that list the host's processes. A test names one that fails in place of either.
const PS = process.env.RIGGER_OLD_FOLDERS_PS ?? '/bin/ps';
const OPEN_FILES = process.env.RIGGER_OLD_FOLDERS_LSOF ?? LSOF;
const DAY = 24 * 60 * 60 * 1000;
// The folders `test/suite.sh`, `test/demo-world.sh`, the mutation receipt and the host
// declaration check each make one of at a time.
const MADE = /^(?:(?:c615-suite-evidence|rigger-demo|rigger-suite|rigger-suite-trace)\.|rigger-(?:proof|base-run)-)/;
// The two of those that can hold a git worktree of this repository.
const HOLDS_WORKTREE = /^rigger-(?:proof|base-run)-/;
// One folder every run adds to, which test/verbs-provision.test.mjs makes, and its own folder of more.
const SHARED = 'rigger-1216-evidence';
const CONTROLS = 'controls';

const say = (line) => console.error(`npm test: ${line}`);

/** The names of the real directories in `directory`, or none where it is not one itself. */
function folders(directory) {
  try {
    if (!lstatSync(directory).isDirectory()) return [];
    return readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch (error) {
    if (error.code !== 'ENOENT') say(`could not look in ${directory}: ${error.message}`);
    return [];
  }
}

/**
 * Every folder in `temporary` the rule reaches, each with the text by which a process names it.
 * `controls` comes after the folders in it.
 */
function reached(temporary) {
  const top = folders(temporary);
  const found = top.filter((name) => MADE.test(name)).map((name) => ({ path: join(temporary, name), named: name }));
  if (!top.includes(SHARED)) return found;
  const shared = join(temporary, SHARED);
  const inside = folders(shared);
  if (inside.includes(CONTROLS)) {
    const controls = join(shared, CONTROLS);
    found.push(...folders(controls).map((name) => ({ path: join(controls, name), named: name })));
    // `controls` is too common a word to be how a command line names this one.
    found.push({ path: controls, named: `${SHARED}/${CONTROLS}`, onlyEmpty: true });
  }
  found.push(...inside.filter((name) => name !== CONTROLS).map((name) => ({ path: join(shared, name), named: name })));
  return found;
}

/** Whether `path` is this user's and was last changed over a day ago. */
function old(path, now) {
  try {
    const found = lstatSync(path);
    return found.uid === process.getuid() && now - found.mtimeMs > DAY;
  } catch (error) {
    if (error.code !== 'ENOENT') say(`could not look at ${path}: ${error.message}`);
    return false;
  }
}

function read(command, args) {
  const result = spawnSync(command, args, { cwd: '/', env: process.env, encoding: 'utf8', maxBuffer: Infinity });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed: ${result.error?.message ?? `status ${result.status} ${result.stderr}`}`);
  }
  return result.stdout;
}

/**
 * Every command line on the host, and every path a process of this user works in or has open. A
 * folder's own random name is looked for in them, rather than its whole path, which a process may
 * spell through a link and `lsof` may escape.
 */
function inUse() {
  return read(PS, ['-axww', '-o', 'command=']) + read(OPEN_FILES, ['-nP', '-w', '-u', String(process.getuid()), '-Fn']);
}

/**
 * Removes each folder in `temporary` of the suite's own kinds that is this user's, over a day old
 * and in no process's use, then has git in `checkout` forget any worktree one held. It says on
 * standard error what it could not do, and throws nothing: a run's verdict is its tests'.
 */
export function removeOldFolders(temporary, checkout) {
  try {
    const found = reached(temporary);
    if (found.length === 0) return;
    const now = Date.now();
    const stale = found.filter(({ path }) => old(path, now));
    if (stale.length === 0) return;
    let used;
    try {
      used = inUse();
    } catch (error) {
      say(`old temporary folders are kept: the process list could not be read: ${error.message}`);
      return;
    }
    let prune = false;
    for (const { path, named, onlyEmpty } of stale) {
      if (used.includes(named)) continue;
      prune ||= HOLDS_WORKTREE.test(named);
      try {
        // Whatever is still in `controls` was not this rule's to remove, so `controls` goes only
        // when empty, which `rmdir` itself holds to.
        if (onlyEmpty) rmdirSync(path);
        else removeTemporaryDirectory(path);
      } catch (error) {
        if (onlyEmpty && error.code === 'ENOTEMPTY') continue;
        // Another run clearing the same folder may have finished first.
        if (existsSync(path)) say(`could not remove ${path}: ${error.message}`);
      }
    }
    if (prune) pruneWorktreesAt(checkout);
  } catch (error) {
    say(`could not clear every old temporary folder: ${error.stack ?? error}`);
  }
}
