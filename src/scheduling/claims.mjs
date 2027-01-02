// ABOUTME: L3's claims over the Temporal Service, the production binding of the engine's claims
// dependency: a claim of card `n` starts `card-<n>`, finds a claim by describing it, awaits its result,
// and ends an open claim a start does not take up.

import { DISPATCH_LIMITS, LIMITS, tookMove } from './activities.mjs';
import { whenElapsed } from '../substrate/process.mjs';
import { DESCRIBE_TIMEOUT, runActivities, runEnded, runOpen, runReleased, runResult, runStarted, temporalClient } from '../substrate/temporal.mjs';
import { serviceReached, unanswered } from '../substrate/temporal.mjs';

/** Every activity's limits, by name, as the card workflow is handed them. */
const ALL_LIMITS = Object.freeze({ ...LIMITS, ...DISPATCH_LIMITS });

/** The card workflow's id for card `card`. */
const workflowOf = (card) => `card-${card}`;

/**
 * The key of the column a run that closed failed last moved its card to, read from the activities
 * it completed, as `card` in `src/scheduling/workflows.mjs` names a returned run's `to`: a column
 * change's, an escalation's, a routed role's settle's or a merge settle's `to`, or Review for a maker's settle answering
 * `review`. Undefined where it moved the card nowhere.
 */
function lastPlaced(completed) {
  let to;
  for (const { name, result } of completed) {
    if (['changeColumn', 'escalate', 'settleMerge', 'settleRole'].includes(name) && result?.to !== undefined) to = result.to;
    if (name === 'settleMaker' && result?.outcome === 'review') to = 'review';
  }
  return to;
}

/** Rejects with `failure`, marked `unreached` where the Service never answered the call that failed. */
const marked = (failure) => {
  throw unanswered(failure) ? Object.assign(failure, { unreached: true }) : failure;
};

/**
 * The claims dependency `loop()` takes, over `connection`, the client's, in `namespace`: its client
 * carries the identity of `bundle`, the card workflow's bundle the `rigger` worker loads, and loads
 * the failure converter at `failureConverterPath` where one is given.
 *
 * - `describe(card)` answers the open run of `card-<n>`, which is the card claimed, as `{ merge,
 *   run }`, `merge` where its start was handed a merge target, or false where none is open. A
 *   describe the Service has not answered `DESCRIBE_TIMEOUT` after it began rejects, as a failed
 *   read does, so a Service that never answers holds no pull's turn (`after` is the timer it waits
 *   on, Node's where none is given);
 * - `start(card, target)` starts `card-<n>` on the `rigger` task queue, handed the card, every
 *   activity's limits and `target`, a merge claim's pull request and head, and answers its run's id;
 *   a start the Service refuses because a run is open starts nothing, and that run stands as the claim;
 * - `result(card)` awaits what the latest run of `card-<n>` returns; where the run closed failed, it
 *   rejects with the run's failure, naming as `to` the column the run last moved the card to, the
 *   failing activity's included where the board took its move before it failed, and as `ended`
 *   `cancelled` or `terminated` where a cancel or a terminate on the Service closed it;
 * - `end(card, open)` terminates the run `describe` answered as `open`, by id, with the reason
 *   `release <version>: beyond-concurrency` (`ARCHITECTURE.md`, "The card workflow");
 * - `reach()` answers whether a try reaches the Service.
 *
 * A call the Service never answered rejects marked `unreached`, a describe past its time included.
 */
export function cardClaims(connection, { namespace, bundle, failureConverterPath, after = whenElapsed }) {
  const client = temporalClient(connection, { namespace, bundle, failureConverterPath });
  const described = async (card) => {
    const open = await runOpen(client, workflowOf(card));
    return open === undefined ? false : { merge: open.input?.pull !== undefined, run: open.runId };
  };
  return {
    describe: (card) => new Promise((resolve, reject) => {
      const cancel = after(DESCRIBE_TIMEOUT, () => reject(Object.assign(new Error(`the Temporal Service did not describe card-${card} within ${DESCRIBE_TIMEOUT} ms`), { unreached: true })));
      described(card).catch(marked).then(resolve, reject).finally(cancel);
    }),
    reach: () => serviceReached(connection, { limit: DESCRIBE_TIMEOUT }),
    start: (card, target = {}) => runStarted(client, { workflowId: workflowOf(card), workflowType: 'card', taskQueue: 'rigger', input: { card, limits: ALL_LIMITS, ...target } }),
    result: async (card) => {
      try {
        return await runResult(client, workflowOf(card));
      } catch (failure) {
        // A result the Service never answered says nothing of how the run closed.
        if (unanswered(failure)) marked(failure);
        // The activity the run failed with is its last, and its failure names a move the board took before it failed.
        const to = tookMove(failure?.cause?.message) ?? lastPlaced(await runActivities(client, workflowOf(card)).catch((read) => (unanswered(read) ? marked(read) : [])));
        const ended = runEnded(failure);
        throw Object.assign(failure, to === undefined ? {} : { to }, ended === undefined ? {} : { ended });
      }
    },
    end: (card, open) => runReleased(client, { workflowId: workflowOf(card), runId: open.run }, 'beyond-concurrency'),
  };
}
