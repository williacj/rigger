// ABOUTME: Takes L0's exit cleanup off the `exit` event as the one listener added there after this
// module loaded, so a test runs it without the process emitting `exit` and without its name.

import assert from 'node:assert/strict';

/**
 * The `exit` listeners present before any L0 call in the importing test file. L0 installs its exit
 * cleanup on `exit` before it creates its first group (`ARCHITECTURE.md`, "Failure model"), so it is
 * the one listener added after these. A test emits no `exit`, because the test runner listens to
 * that event too.
 */
const present = new Set(process.listeners('exit'));

/** Runs L0's exit cleanup, as the process's `exit` would. */
export function exitCleanup() {
  const added = process.listeners('exit').filter((listener) => !present.has(listener));
  assert.equal(added.length, 1, `L0 has not installed one exit cleanup: ${added.length} exit listeners were added`);
  added[0]();
}
