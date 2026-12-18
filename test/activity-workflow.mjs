// ABOUTME: The test-only workflow the host tests of L3's activities run them from: it schedules each
// activity it is handed under the limits beside it, awaits it, and returns what the last answered.

import { proxyActivities } from '@temporalio/workflow';

/** Runs `steps`, each `{ name, input, limits }`, one after another. */
export async function inTurn(steps) {
  let answered;
  for (const { name, input, limits } of steps) answered = await proxyActivities(limits)[name](input);
  return answered;
}
