// ABOUTME: Proves L3's failure converter in-process: each failure the activity wrapper emits passes
// through it with its type and wording unchanged, and each failure it emits holds no stack trace
// and no cause.

// The pass-through test declares no `// proves`: no registered requirement states the converter's
// pass-through. The pull request's mutation shows the test discriminates.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ApplicationFailure, CancelledFailure, defaultFailureConverter, defaultPayloadConverter } from '@temporalio/common';
import { MockActivityEnvironment } from '@temporalio/testing';

import { bounded } from '../src/scheduling/activities.mjs';
import { FAILURE_TYPES, failureConverter, WORKFLOW_CODE } from '../src/scheduling/failures.mjs';
import { holdSaved, MARKS } from '../src/scheduling/failures.mjs';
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

// proves R-SAFE-12
test('each failure the failure converter emits holds no stack trace and no cause, whatever the error it is handed carried', () => {
  // Each error carries a cause holding text no failure may, and a stack trace naming a path on the host.
  const cause = () => new Error('forge text at /Users/someone/work/x.mjs:1:1');
  const stacked = (error) => Object.assign(error, { stack: `${error.message}\n    at /Users/someone/work/x.mjs:1:1` });
  // One case for each branch of the converter: each type of its closed set, a cancellation, and an error outside the set.
  const cases = [
    ...[...Object.values(FAILURE_TYPES), WORKFLOW_CODE].map((type) => [type, stacked(ApplicationFailure.create({ message: `a failure of type ${type}`, type, cause: cause() }))]),
    ['cancelled', stacked(new CancelledFailure('the dispatch was ended', [], cause()))],
    ['an Error', stacked(new Error('an error outside the set', { cause: cause() }))],
    ['an ApplicationFailure of another type', stacked(ApplicationFailure.create({ message: 'another type', type: 'elsewhere', cause: cause() }))],
    ['a string', 'a string thrown'],
  ];
  for (const [what, error] of cases) {
    const stored = failureConverter.errorToFailure(error, defaultPayloadConverter);
    assert.equal(stored.stackTrace, '', `${what}: no stack trace`);
    assert.equal(stored.cause ?? null, null, `${what}: no cause`);
  }
});

// proves R-SAFE-12
test('a failure of a closed-set type passes through the failure converter carrying no details where it carries no mark, and the mark alone where it carries one beside other details', () => {
  // Details no failure may carry into the Service: forge text and a path on the host.
  const other = ['forge text', { path: '/Users/someone/work' }];
  for (const type of Object.values(FAILURE_TYPES)) {
    for (const [what, details, expected] of [
      ['no details', undefined, []],
      ['details with no mark', other, []],
      ['the mark beside other details', [...other, MARKS.holdSaved], [MARKS.holdSaved]],
    ]) {
      const stored = failureConverter.errorToFailure(ApplicationFailure.create({ message: `a failure of type ${type}`, type, details }), defaultPayloadConverter);
      const read = failureConverter.failureToError(stored, defaultPayloadConverter);
      assert.deepEqual(read.details, expected, `${type}, ${what}: its details`);
      assert.equal(holdSaved(read), expected.length > 0, `${type}, ${what}: the mark read`);
    }
  }
});
