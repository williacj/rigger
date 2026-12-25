// ABOUTME: L3's claims over the Temporal Service, the production binding of the engine's claims
// dependency: a claim of card `n` starts `card-<n>`, finds a claim by describing it, and awaits its result.

import { DISPATCH_LIMITS, LIMITS } from './activities.mjs';
import { runResult, runStanding, runStarted, temporalClient, workerIdentity } from '../substrate/temporal.mjs';

/** Every activity's limits, by name, as the card workflow is handed them. */
const ALL_LIMITS = Object.freeze({ ...LIMITS, ...DISPATCH_LIMITS });

/** The card workflow's id for card `card`. */
const workflowOf = (card) => `card-${card}`;

/**
 * The claims dependency `loop()` takes, over `connection`, the client's, in `namespace`: its client
 * carries the identity of `bundle`, the card workflow's bundle the `rigger` worker loads, and loads
 * the failure converter at `failureConverterPath` where one is given.
 *
 * - `describe(card)` answers whether a run of `card-<n>` is open, which is the card claimed;
 * - `start(card, target)` starts `card-<n>` on the `rigger` task queue, handed the card, every
 *   activity's limits and `target`, a merge claim's pull request and head; a start the Service
 *   refuses because a run is open starts nothing, and that run stands as the claim;
 * - `result(card)` awaits what the latest run of `card-<n>` returns.
 */
export function cardClaims(connection, { namespace, bundle, failureConverterPath }) {
  const client = temporalClient(connection, { namespace, failureConverterPath, identity: workerIdentity(bundle) });
  return {
    describe: async (card) => (await runStanding(client, workflowOf(card))) === 'open',
    start: async (card, target = {}) => { await runStarted(client, { workflowId: workflowOf(card), workflowType: 'card', taskQueue: 'rigger', input: { card, limits: ALL_LIMITS, ...target } }); },
    result: (card) => runResult(client, workflowOf(card)),
  };
}
