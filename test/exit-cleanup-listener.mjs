// ABOUTME: Runs L0's exit cleanup as the process's `exit` would run it for L0: each `exit` registration
// L0's process adapter made itself and still holds, whatever its function, name or order and whatever else listens there.

import assert from 'node:assert/strict';

/** L0's process adapter, where `ARCHITECTURE.md`'s "Failure model" puts the exit cleanup. */
const ADAPTER = new URL('../src/substrate/process.mjs', import.meta.url).href;

/**
 * The frame that called a registration, below this module's observer on the stack: the code that
 * registered the listener itself. A listener some other code registers while the adapter's own
 * registration runs, as a `newListener` listener can, has the adapter further down its stack but
 * not as this caller.
 */
const caller = () => (new Error().stack ?? '').split('\n')[3] ?? '';

/** Each way to register a listener, and the way that registers it to run every time. */
const METHODS = { on: 'on', addListener: 'addListener', prependListener: 'prependListener', once: 'on', prependOnceListener: 'prependListener' };

/**
 * Observes every registration on `emitter`'s `event` from here on, and returns what runs, in the
 * order `event` would and once each, every one of them whose caller's frame `direct` accepts that
 * `emitter` still holds. It returns how many ran.
 *
 * A registration it accepts is made of a function of its own that calls the listener, and carries
 * it as `listener`, the way Node's own `once` registrations do. So `emitter` holds each one apart
 * from another registration of the same listener, and Node's `listeners`, `removeListener` and
 * `newListener` see the listener itself. A registration whose method runs it once takes itself off
 * `event` before it calls the listener, as Node's `once` does.
 *
 * Code that takes such a function from `rawListeners` and registers it again makes a second entry
 * this does not tell from the first, and both run.
 */
export function directRegistrations(emitter, event, direct) {
  const made = new WeakSet();
  const register = Object.fromEntries(Object.keys(METHODS).map((method) => [method, emitter[method]]));
  for (const [method, through] of Object.entries(METHODS)) {
    emitter[method] = function observedRegistration(name, listener) {
      if (name !== event || !direct(caller())) return register[method].apply(this, arguments);
      const once = method !== through;
      const registration = function directRegistration(...args) {
        if (once) this.removeListener(event, registration);
        return listener.apply(this, args);
      };
      registration.listener = listener;
      made.add(registration);
      return register[through].call(this, name, registration);
    };
  }
  return () => {
    const held = emitter.rawListeners(event).filter((registration) => made.has(registration));
    for (const registration of held) registration.call(emitter);
    return held.length;
  };
}

// This module loads before any L0 call in the importing test file, and L0 installs its cleanup only
// at its first call.
const l0Registrations = directRegistrations(process, 'exit', (frame) => frame.includes(ADAPTER));

/**
 * Runs, in the order `exit` would, each `exit` registration L0's adapter made itself that is still
 * registered, once. A registration other code made is not L0's, even of the function L0 registered.
 * The exception is a second entry made from what `process.rawListeners('exit')` returns for L0's,
 * which runs too (`directRegistrations`). A test emits no `exit`, because the test runner listens to
 * that event too.
 */
export function exitCleanup() {
  assert.ok(l0Registrations() > 0, 'L0 has not installed its exit cleanup');
}
