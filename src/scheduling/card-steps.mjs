// ABOUTME: L3's choices over what an activity of the card workflow answered or failed with: pure
// functions the workflow calls, which import nothing of the workflow and which a deterministic test reaches.

import { ActivityFailure, ApplicationFailure } from '@temporalio/common';

/** Whether a judge's directory is finished with, by `settled`, what `settleJudge` answered (`R-WORK-80`). */
export const judgeFinished = (settled) => settled.finished === true;

/**
 * Whether a run goes on past `failure`, with which the emptying of a finished directory failed: past
 * an activity's failure or timeout, and past nothing where `cancelled` says it is a cancellation.
 */
export const pastEmptying = (failure, cancelled) => !cancelled && (failure instanceof ActivityFailure || failure instanceof ApplicationFailure);
