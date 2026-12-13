// ABOUTME: Runs L0's exit cleanup as the process's `exit` would run it for L0: every `exit` listener
// L0's process adapter registered, whatever their names or order and whatever else listens there.

import assert from 'node:assert/strict';

/** L0's process adapter, where `ARCHITECTURE.md`'s "Failure model" puts the exit cleanup. */
const ADAPTER = new URL('../src/substrate/process.mjs', import.meta.url).href;

/** Each listener registered on `exit` from the adapter's own code since this module loaded. */
const registered = [];

// Each way to register an `exit` listener is observed and passed on unchanged. A listener is L0's
// where the adapter's module is on the stack that registered it. This module loads before any L0
// call in the importing test file, and L0 installs its cleanup only at its first call.
for (const method of ['on', 'addListener', 'once', 'prependListener', 'prependOnceListener']) {
  const register = process[method];
  process[method] = function observedRegistration(event, listener) {
    if (event === 'exit' && (new Error().stack ?? '').includes(ADAPTER)) registered.push(listener);
    return register.apply(this, arguments);
  };
}

/**
 * Runs, in the order `exit` would, each `exit` listener L0's adapter registered that is still
 * registered. A test emits no `exit`, because the test runner listens to that event too.
 */
export function exitCleanup() {
  const installed = process.listeners('exit').filter((listener) => registered.includes(listener));
  assert.ok(installed.length > 0, 'L0 has not installed its exit cleanup');
  for (const listener of installed) listener();
}
