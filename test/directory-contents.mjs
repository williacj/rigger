// ABOUTME: Writes files under a directory, and reads back everything a directory holds, so a test
// compares it before and after.

import { lstatSync, mkdirSync, promises, readFileSync, readdirSync, readlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Writes each of `files`, a path under `at` and its content, making the directories that lead to it. */
export function put(at, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(at, path, '..'), { recursive: true });
    writeFileSync(join(at, path), content);
  }
}

/** Every name directly in the directory at `path`. */
export const names = (path) => readdirSync(path).sort();

/**
 * Settles once an emptying L1 has already answered for has had the turns to go on, so that a change it
 * must not make would show: ten git calls, each asked by `git` and queued behind any of its own, with
 * fifty file-system calls after each.
 */
export async function drained(git) {
  for (let call = 0; call < 10; call += 1) {
    await git();
    for (let turn = 0; turn < 50; turn += 1) await promises.lstat('/');
  }
}

/** Everything under `path` by its relative path: a file's mode and content, a link's target, a directory's mode, or why it cannot be read. */
export function held(path, from = path, found = {}) {
  const there = lstatSync(path);
  if (there.isSymbolicLink()) found[relative(from, path)] = `to ${readlinkSync(path)}`;
  else if (!there.isDirectory()) found[relative(from, path)] = `${there.mode.toString(8)} ${readFileSync(path, 'utf8')}`;
  else {
    found[relative(from, path)] = there.mode.toString(8);
    let inside = [];
    try { inside = readdirSync(path); } catch (error) { found[relative(from, path)] = error.code; }
    for (const name of inside) held(join(path, name), from, found);
  }
  return found;
}
