// ABOUTME: L3's failure converter, which the workers and the workflow bundle load: the closed set of
// failure types Rigger's code emits, passed through with their wording, and anything else turned
// into the type `workflow-code` with fixed wording, with no stack trace and no cause.

import { ApplicationFailure, CancelledFailure, DefaultFailureConverter } from '@temporalio/common';

/**
 * The closed set of types a failure leaves an activity with:
 *
 * - `ended`: the Service no longer awaited the activity, or its time was up, so a write was not made.
 * - `unrecorded`: the sink refused an event of these alone: one L0 records of a command, such as
 *   `call.end`; one whose refusal L2 marks as a halt, such as `attempt.failed` or
 *   `acceptance.history`; L3's `decide.answered`; the `admission.close` of a hold whose closer was
 *   saved; or one a notice is answered as `unrecorded` for.
 * - `unread`: L2 could not read whether a failed maker left work, which v0 sets the card aside for.
 * - `failed`: anything else, a refused `transition`, `review.escalate` or `notice.failed` among it,
 *   none of which v0's loop stops for.
 */
export const FAILURE_TYPES = Object.freeze({ unrecorded: 'event-refused', ended: 'activity-ended', unread: 'maker-work-unreadable', failed: 'activity-failed' });

/** What a failure's message carries where the activity failed after it saved its hold's closer, so the hold's notice is still owed. */
export const HOLD_SAVED = '; its hold\'s closer was saved';

/** Whether `failure`, an activity's, failed after it saved its hold's closer, as `HOLD_SAVED` marks it. */
export const holdSaved = (failure) => typeof failure?.message === 'string' && failure.message.includes(HOLD_SAVED);

/** The type of a failure the card workflow's own code threw, which is none of `FAILURE_TYPES`. */
export const WORKFLOW_CODE = 'workflow-code';

const TYPES = [...Object.values(FAILURE_TYPES), WORKFLOW_CODE];

/** The wording of a failure that reached the converter outside the closed set, which names nothing of it. */
const OUTSIDE = 'Rigger\'s code failed with an error outside its closed set of failures; replaying the run\'s history against its bundle reproduces it';

/**
 * Rigger's converter: a failure of a type in the closed set, or a cancellation, passes with its type
 * and wording, and any other error becomes `workflow-code` with fixed wording. Every failure leaves
 * with no stack trace, no cause and no details. A failure is turned back into an error as the SDK's
 * default converter does.
 */
class RiggerFailureConverter extends DefaultFailureConverter {
  errorToFailure(error, payloadConverter) {
    let kept;
    if (error instanceof ApplicationFailure && TYPES.includes(error.type)) kept = ApplicationFailure.create({ message: error.message, type: error.type, nonRetryable: true });
    else if (error instanceof CancelledFailure) kept = new CancelledFailure(error.message);
    else kept = ApplicationFailure.create({ message: OUTSIDE, type: WORKFLOW_CODE, nonRetryable: true });
    kept.stack = undefined;
    return super.errorToFailure(kept, payloadConverter);
  }
}

/** The converter, by the name the SDK's `failureConverterPath` loads. */
export const failureConverter = new RiggerFailureConverter();
