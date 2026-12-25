// ABOUTME: Proves L3's failure converter in-process: each failure the activity wrapper emits passes
// through it with its type and wording unchanged.

// No `// proves`: the data rule these failures fall under, `R-SAFE-12`, lands with #1899, and no
// registered requirement states the converter's pass-through. The pull request's mutation shows the
// test discriminates.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CancelledFailure, defaultFailureConverter, defaultPayloadConverter } from '@temporalio/common';
import { MockActivityEnvironment } from '@temporalio/testing';

import { bounded } from '../src/scheduling/activities.mjs';
import { FAILURE_TYPES, failureConverter } from '../src/scheduling/failures.mjs';
import './gh-guard.mjs';

/** A failure the wrapper makes of what `act` throws, as activity `name`, in an activity cancelled first where `cancel` says so. */
async function wrapped(name, act, cancel = false) {
  const env = new MockActivityEnvironment({});
  return env.run(bounded(name, async () => {
    if (cancel) env.cancel();
    return act(env.context.cancellationSignal);
  })).then((value) => assert.fail(`it answered ${JSON.stringify(value)}`), (failure) => failure);
}

test('each failure the activity wrapper emits passes through the failure converter with its type and wording unchanged', async () => {
  // One case for each type of `FAILURE_TYPES`, by what the wrapper reads to give it, and its cancellation.
  const cases = [
    ['activity-failed', () => wrapped('changeColumn', async () => { throw new Error('a forge call failed'); })],
    ['activity-ended', () => wrapped('changeColumn', async () => { throw Object.assign(new Error('no time left'), { code: 'ACTIVITY_ENDED' }); })],
    ['event-refused', () => wrapped('decide', async () => { throw Object.assign(new Error('the sink refused'), { code: 'EVENT_REFUSED' }); })],
    ['maker-work-unreadable', () => wrapped('settleMaker', async () => { throw Object.assign(new Error('unreadable'), { makerWork: 'unreadable' }); })],
    ['cancelled', () => wrapped('dispatchRole', async () => { throw new CancelledFailure('the dispatch was ended'); }, true)],
  ];
  const types = new Set();
  for (const [what, make] of cases) {
    const failure = await make();
    const stored = failureConverter.errorToFailure(failure, defaultPayloadConverter);
    const plain = defaultFailureConverter.errorToFailure(failure, defaultPayloadConverter);
    assert.equal(stored.message, plain.message, `${what}: its wording`);
    assert.equal(stored.applicationFailureInfo?.type, plain.applicationFailureInfo?.type, `${what}: its type`);
    assert.equal(Boolean(stored.canceledFailureInfo), what === 'cancelled', `${what}: a cancellation stays one`);
    if (plain.applicationFailureInfo) types.add(plain.applicationFailureInfo.type);
  }
  assert.deepEqual([...types].sort(), Object.values(FAILURE_TYPES).sort(), 'every type of the closed set is among the cases');
});
