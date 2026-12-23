// ABOUTME: Shares the real and callable drains’ boards, interval calculation and expected presentation.

import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PROJECT, card } from './verb-consumer.mjs';

/**
 * The most slots L3 held at once: each release pairs with its card's latest pull, and a pull
 * with no matching release contributes no held interval, as for a merge claim.
 */
function mostHeld(events) {
  const pulls = new Map();
  const deltas = new Map();
  for (const [at, event] of events.entries()) {
    if (event.layer !== 'L3') continue;
    if (event.event === 'pull') pulls.set(event.card, at);
    if (event.event === 'slot.release' && pulls.has(event.card)) {
      deltas.set(pulls.get(event.card), 1);
      deltas.set(at, -1);
      pulls.delete(event.card);
    }
  }
  let held = 0;
  let most = 0;
  for (const [at] of events.entries()) {
    held += deltas.get(at) ?? 0;
    most = Math.max(most, held);
  }
  return most;
}

/** Four ready cards L2 would dispatch, oldest first #10, #20, #30, #40. */
const FOUR_READY = { items: [card(30, 'Ready'), card(10, 'Ready'), card(40, 'Ready'), card(20, 'Ready')] };

/** Two ready cards L2 would dispatch, oldest first #10, #20. */
const TWO_READY = { items: [card(20, 'Ready'), card(10, 'Ready')] };

/** The line `run` prints for card `number`'s judge `role`, saying `outcome`. */
const judgeLine = (number, role, outcome) => `rigger run: card #${number}'s judge \`${role}\` ${outcome}`;

/** The line `run` prints for card `number` whose maker opened a pull request, which put it in review, whatever that pull request's number. */
const reviewLine = (consumer, number) => new RegExp(`^rigger run: claimed #${number} from board ${PROJECT}; its maker exited 0 and pull request #\\d+ is open from rigger-${number}, so the card is in review, in its workspace, ${join(dirname(realpathSync(consumer)), 'widgets-worktrees', `rigger-${number}`).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

export function assertNestedOutcomes(ran) {
  assert.equal(ran.code, 1, ran.out + ran.err);
  const lines = ran.err.split('\n');
  const outcomes = lines.filter((line) => /^rigger run: (claimed|card) #/.test(line) && !line.includes('slot was released'));
  assert.equal(outcomes.length, 4, ran.err);
  assert.ok(reviewLine(ran.consumer, 10).test(outcomes[0]), ran.err);
  assert.equal(outcomes[1], 'rigger run: card #10 moved to owner', ran.err);
  assert.ok(reviewLine(ran.consumer, 20).test(outcomes[2]), ran.err);
  assert.equal(outcomes[3], 'rigger run: card #20 moved to owner', ran.err);
  assert.equal(lines.filter((line) => line.includes('nested release record refused')).length, 1, ran.err);
}

export { mostHeld, FOUR_READY, TWO_READY, judgeLine, reviewLine };

/** The single pull that distinguishes once from run on the same four-card board. */
export async function assertSinglePull(events, agentCount, model) {
  assert.deepEqual(events.filter(({ event }) => event === 'trigger').map(({ trigger }) => trigger), ['pull']);
  assert.deepEqual(events.filter(({ event }) => event === 'pull').map(({ card }) => card), [10]);
  assert.equal(events.filter(({ event }) => event === 'run.start').length, 0);
  assert.equal(agentCount, 1);
  assert.deepEqual((await (await model()).operations.readItems()).map(({ number, column }) => [number, column]).sort((a, b) => a[0] - b[0]), [[10, 'Coding'], [20, 'Ready'], [30, 'Ready'], [40, 'Ready']]);
}

/** The L2 transition events in `events`, each as the card and the column keys it left and entered. */
export const transitionsIn = (events) => events
  .filter((event) => event.layer === 'L2' && event.event === 'transition')
  .map(({ card, from, to }) => ({ card, from, to }));
