// ABOUTME: L3's claims over the Temporal Service, the production binding of the engine's claims
// dependency: a claim of card `n` starts `card-<n>`, finds a claim by describing it, and awaits its result.

import { DISPATCH_LIMITS, LIMITS, tookMove } from './activities.mjs';
import { runActivities, runResult, runStanding, runStarted, temporalClient, workerIdentity } from '../substrate/temporal.mjs';

/** Every activity's limits, by name, as the card workflow is handed them. */
const ALL_LIMITS = Object.freeze({ ...LIMITS, ...DISPATCH_LIMITS });

/** The card workflow's id for card `card`. */
const workflowOf = (card) => `card-${card}`;

/**
 * The key of the column a run that closed failed last moved its card to, read from the activities
 * it completed, as `card` in `src/scheduling/workflows.mjs` names a returned run's `to`: a column
 * change's, an escalation's or a merge settle's `to`, or Review for a maker's settle answering
 * `review`. Undefined where it moved the card nowhere.
 */
function lastPlaced(completed) {
  let to;
  for (const { name, result } of completed) {
    if (['changeColumn', 'escalate', 'settleMerge'].includes(name) && result?.to !== undefined) to = result.to;
    if (name === 'settleMaker' && result?.outcome === 'review') to = 'review';
  }
  return to;
}

/**
 * The claims dependency `loop()` takes, over `connection`, the client's, in `namespace`: its client
 * carries the identity of `bundle`, the card workflow's bundle the `rigger` worker loads, and loads
 * the failure converter at `failureConverterPath` where one is given.
 *
 * - `describe(card)` answers whether a run of `card-<n>` is open, which is the card claimed;
 * - `start(card, target)` starts `card-<n>` on the `rigger` task queue, handed the card, every
 *   activity's limits and `target`, a merge claim's pull request and head; a start the Service
 *   refuses because a run is open starts nothing, and that run stands as the claim;
 * - `result(card)` awaits what the latest run of `card-<n>` returns; where the run closed failed, it
 *   rejects with the run's failure, naming as `to` the column the run last moved the card to, the
 *   failing activity's included where the board took its move before it failed.
 */
export function cardClaims(connection, { namespace, bundle, failureConverterPath }) {
  const client = temporalClient(connection, { namespace, failureConverterPath, identity: workerIdentity(bundle) });
  return {
    describe: async (card) => (await runStanding(client, workflowOf(card))) === 'open',
    start: async (card, target = {}) => { await runStarted(client, { workflowId: workflowOf(card), workflowType: 'card', taskQueue: 'rigger', input: { card, limits: ALL_LIMITS, ...target } }); },
    result: async (card) => {
      try {
        return await runResult(client, workflowOf(card));
      } catch (failure) {
        // The activity the run failed with is its last, and its failure names a move the board took before it failed.
        const to = tookMove(failure?.cause?.message) ?? lastPlaced(await runActivities(client, workflowOf(card)).catch(() => []));
        throw to === undefined ? failure : Object.assign(failure, { to });
      }
    },
  };
}
