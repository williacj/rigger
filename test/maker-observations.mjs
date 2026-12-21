// ABOUTME: Check maker dispatch results with a controlled or native gate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MARK } from './maker-world.mjs';
import { COLUMNS, columnsOf } from './loop-world.mjs';

export async function stepEnvironment(makerWorld) {
  const built = makerWorld({ steps: ['mark'], provisioning: { mark: { run: 'printf %s "$RIGGER_STAND_IN_MARK" > mark', required: true } } });

  await built.loop.pull();

  assert.equal(readFileSync(join(built.workspace(1), 'mark'), 'utf8'), MARK);
}

export async function survivingOutcome(t, refusedWhileTwoRuns) {
  const { built, pull } = await refusedWhileTwoRuns(t, { hold: true, write: true, pr: true });
  assert.equal(built.agent.alive(2), true, 'card 2\'s stand-in was killed after card 1\'s refusal');
  built.agent.release(2);
  const { failure, transitions } = await pull;

  assert.ok(transitions.some((each) => each.card === 2 && each.to === 'review'), JSON.stringify(transitions));
  assert.deepEqual(await columnsOf(built.fake), { 1: COLUMNS.coding, 2: COLUMNS.review });
  assert.deepEqual(failure.reached.map(({ card, workspace }) => ({ card, workspace })), [{ card: 2, workspace: built.workspace(2) }]);
  assert.equal(failure.reached[0].outcome.value.exit, 0);
}
