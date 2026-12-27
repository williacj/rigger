// ABOUTME: Tests L3's choices over what an activity of the card workflow answered or failed with, each
// by the answer or failure the Service hands the workflow.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ActivityFailure, ApplicationFailure, CancelledFailure, TimeoutFailure } from '@temporalio/common';

import { judgeFinished, pastEmptying } from '../src/scheduling/card-steps.mjs';

// proves R-WORK-80
test('a judge\'s directory is finished with where its settle says so, whatever the settle came to', () => {
  // The outcomes `settleJudge` answers in `src/scheduling/activities.mjs`.
  for (const outcome of ['left', 'ran', 'escalate', 'again', 'held', 'withheld']) {
    assert.equal(judgeFinished({ outcome, finished: true }), true, `${outcome}, finished`);
    assert.equal(judgeFinished({ outcome }), false, outcome);
  }
});

// proves R-WORK-80
test('a run goes on past an emptying that failed or timed out, and past neither a cancellation nor an error of the workflow\'s own', () => {
  /** An activity's failure as the SDK hands it to a workflow, with `cause`. */
  const activity = (cause) => new ActivityFailure('Activity task failed', 'removeWorkspace', '7', 'NON_RETRYABLE_FAILURE', 'worker', cause);
  const application = ApplicationFailure.create({ type: 'activity-failed', message: 'the removal failed', nonRetryable: true });
  const cancelled = new CancelledFailure('cancelled');
  for (const [name, failure, isCancellation, goesOn] of [
    ['an application failure', application, false, true],
    ['an activity failure caused by one', activity(application), false, true],
    ['an activity failure caused by a timeout', activity(new TimeoutFailure('timed out', undefined, 'START_TO_CLOSE')), false, true],
    ['a cancellation', cancelled, true, false],
    ['an activity failure caused by a cancellation', activity(cancelled), true, false],
    ['any other error', new TypeError('the workflow\'s own fault'), false, false],
  ]) assert.equal(pastEmptying(failure, isCancellation), goesOn, name);
});
