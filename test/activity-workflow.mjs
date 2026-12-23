// ABOUTME: The test-only workflow the host tests of L3's activities run them from: it schedules each
// activity it is handed under the limits beside it, or those `decide` last answered, awaits it, ends
// the groups of a dispatch the Service timed out in a run that was cancelled, and returns what the
// last answered.

import { CancellationScope, CancelledFailure, isCancellation, proxyActivities, TimeoutFailure } from '@temporalio/workflow';

/**
 * Runs `steps`, each `{ name, input, limits }`, one after another, on the workflow's task queue or
 * the step's `taskQueue`. A step with `decided`, `{ beyond }`, is a dispatch `decide` answered: it is
 * scheduled under the heartbeat timeout that answer read and a start-to-close `beyond` its `timeout`,
 * and handed the interval it read. Where the run is cancelled and a dispatch's failure is the
 * Service's timeout, `ending`, `{ name, input, limits }`, runs outside the cancelled scope, and the
 * run then ends cancelled.
 */
export async function inTurn(steps, ending) {
  let answered;
  let decision;
  for (const { name, input, limits, decided, taskQueue } of steps) {
    const scheduled = decided === undefined ? { ...limits, taskQueue }
      : { ...limits, taskQueue, heartbeatTimeout: decision.heartbeatTimeout, startToCloseTimeout: decision.timeout + decided.beyond };
    const handed = decided === undefined ? input : { ...input, interval: decision.heartbeatInterval };
    try {
      answered = await proxyActivities(scheduled)[name](handed);
    } catch (failure) {
      if (ending !== undefined && CancellationScope.current().consideredCancelled && timedOut(failure)) {
        await CancellationScope.nonCancellable(() => proxyActivities(ending.limits)[ending.name](ending.input));
        throw new CancelledFailure('the run was cancelled, and its timed-out dispatch\'s groups have ended', [], failure);
      }
      throw failure;
    }
    if (name === 'decide') decision = answered;
  }
  return answered;
}

/** Whether `failure`, an activity's, is the Service's timeout of it, or a cancellation the timeout caused. */
function timedOut(failure) {
  for (let cause = failure; cause !== undefined; cause = cause.cause) if (cause instanceof TimeoutFailure) return true;
  return isCancellation(failure) && failure.cause instanceof TimeoutFailure;
}
