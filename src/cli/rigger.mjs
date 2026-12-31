#!/usr/bin/env node
// ABOUTME: The `rigger` command: the file the package declares as its bin. It refuses a Node below
// the package's floor, and otherwise reads the arguments, writes what the surface answers, and
// exits with the status it gives.

import { reaches, readFloor } from './node-floor.mjs';

/**
 * What the command prints and the status it exits with.
 *
 * The verbs load only once the running Node reaches the floor, because an older one can fail
 * on what they import. A floor `readFloor` does not read refuses nothing, and `doctor` says so.
 */
async function answered() {
  const { floor } = readFloor();
  const running = process.versions.node;
  if (floor !== undefined && !reaches(running, floor)) {
    return { text: `rigger: this is Node ${running}, and Rigger needs Node ${floor} or later.`, code: 1 };
  }
  const { run } = await import('./verbs.mjs');
  return run(process.argv.slice(2));
}

// Nothing guards this against being imported, because nothing imports it: what a test needs is
// `verbs.mjs`, and a guard comparing this file against `process.argv[1]` would have to resolve
// the symlink an installed bin is reached through.
const { text, code } = await answered();
// The exit waits for the write, because an exit drops what a pipe has not yet taken. Node calls back
// once the reader has the whole text, however late, or once the write failed, as it does where the
// reader has gone (`writable.write`, "callback", in Node's stream documentation).
(code === 0 ? process.stdout : process.stderr).write(`${text}\n`, () => process.exit(code));
