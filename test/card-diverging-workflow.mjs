// ABOUTME: A test-only workflow named `card`, as the card workflow is, whose first command differs
// from the card workflow's: a worker loading it in place of the card workflow's bundle meets a card
// run's history with a non-determinism error.

import { sleep } from '@temporalio/workflow';

/** Starts a timer first, where the card workflow sets `RiggerStep` and schedules `decide`. */
export async function card() {
  await sleep(60_000);
}
