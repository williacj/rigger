// ABOUTME: L3's `rigger` and `rigger-merge` workers for one engine process, over one set of L3's
// activities: one `activities()` instance and its Dispatch activities, sharing one map of L2's
// answers, so the merge on `rigger-merge` and its settle on `rigger` read the same answer.

import { activities, dispatchActivities, reporting } from './activities.mjs';
import { mergeWorker, temporalWorker } from '../substrate/temporal.mjs';

/**
 * The activities both workers of one process run: L3's activities over `given`, as `activities`
 * takes it, and its Dispatch activities over `given` too, as `dispatchActivities` takes it, the two
 * sharing one map of L2's answers. `directories(sink)` builds L1's handles, `workspace`,
 * `judgeDirectory`, `escalationDirectory`, `removeDirectories` and `emptyDirectory`, recording through the `sink` it
 * is handed, so each event the sink refuses during them reaches the worker's log on the host
 * (`R-RECORD-9`).
 */
export async function workerActivities({ directories, ...given }) {
  const answers = new Map();
  const handles = await directories(reporting(given.sink));
  return { ...activities({ ...given, answers }), ...dispatchActivities({ ...given, answers, ...handles }) };
}

/**
 * The `rigger` worker, polling `taskQueue`, and the `rigger-merge` worker, both through
 * `connection`, the worker's, in `namespace`, running the workflows `bundle` holds under the failure
 * converter at `failureConverterPath`, over the one set of activities `workerActivities` builds from
 * `given` for this process (the architect's ruling under `D18` rule 2 on #1602).
 */
export async function riggerWorkers(connection, { namespace, taskQueue = 'rigger', bundle, failureConverterPath, ...given }) {
  const acts = await workerActivities(given);
  return [
    await temporalWorker(connection, { namespace, taskQueue, bundle, activities: acts, failureConverterPath }),
    await mergeWorker(connection, { namespace, bundle, activities: acts, failureConverterPath }),
  ];
}
