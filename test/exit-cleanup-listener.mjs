// ABOUTME: Runs L0's exit cleanup as the process's `exit` would run it for L0: every `exit` listener
// L0's process adapter registered, whatever their names or order and whatever else listens there.

import assert from 'node:assert/strict';

/** L0's process adapter, where `ARCHITECTURE.md`'s "Failure model" puts the exit cleanup. */
const ADAPTER = new URL('../src/substrate/process.mjs', import.meta.url).href;

/** Each listener the adapter's own code registered on `exit` since this module loaded. */
const registered = [];

/**
 * The frame that called a registration, below this module's observer on the stack: the code that
 * registered the listener itself. A listener some other code registers while the adapter's own
 * registration runs, as a `newListener` listener can, has the adapter further down its stack but
 * not as this caller.
 */
const caller = () => (new Error().stack ?? '').split('\n')[3] ?? '';

// Each way to register an `exit` listener is observed and passed on unchanged. A listener is L0's
// where the adapter's module called the registration itself. This module loads before any L0 call
// in the importing test file, and L0 installs its cleanup only at its first call.
for (const method of ['on', 'addListener', 'once', 'prependListener', 'prependOnceListener']) {
  const register = process[method];
  process[method] = function observedRegistration(event, listener) {
    if (event === 'exit' && caller().includes(ADAPTER)) registered.push(listener);
    return register.apply(this, arguments);
  };
}

/**
 * Runs, in the order `exit` would, each `exit` registration L0's adapter made that is still
 * registered, once. Where other code registered the same function too, that registration is not
 * L0's, so a function runs no more often than the adapter registered it. A test emits no `exit`,
 * because the test runner listens to that event too.
 */
export function exitCleanup() {
  const owed = new Map();
  for (const listener of registered) owed.set(listener, (owed.get(listener) ?? 0) + 1);
  const installed = [];
  for (const listener of process.listeners('exit')) {
    if (!owed.get(listener)) continue;
    owed.set(listener, owed.get(listener) - 1);
    installed.push(listener);
  }
  assert.ok(installed.length > 0, 'L0 has not installed its exit cleanup');
  for (const listener of installed) listener();
}
