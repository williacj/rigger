// ABOUTME: A test-only workflow registered as `card`, standing for the card workflow in the host tests
// of the engine's claim boundary: each run stays open until a signal closes it as the test says.

import { ApplicationFailure, condition, defineSignal, setHandler } from '@temporalio/workflow';

/** The signal that closes a run: `{ result }` to return it, or `{ fail }` to fail with that message. */
export const close = defineSignal('close');

/** Waits for the `close` signal, then returns its `result` or fails as its `fail` says. A cancel ends the wait as cancelled. */
export async function card() {
  let closed;
  setHandler(close, (given) => { closed = given; });
  await condition(() => closed !== undefined);
  if (closed.fail !== undefined) throw ApplicationFailure.create({ message: closed.fail, nonRetryable: true });
  return closed.result;
}
