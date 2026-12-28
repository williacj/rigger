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
 *   `acceptance.history`; L3's `decide.answered`; or one a notice is answered as `unrecorded` for.
 * - `unread`: L2 could not read whether a failed maker left work, which v0 sets the card aside for.
 * - `failed`: anything else, a refused `transition`, `review.escalate` or `notice.failed` among it,
 *   none of which v0's loop stops for.
 */
export const FAILURE_TYPES = Object.freeze({ unrecorded: 'event-refused', ended: 'activity-ended', unread: 'maker-work-unreadable', failed: 'activity-failed' });

/** The type of a failure the card workflow's own code threw, which is none of `FAILURE_TYPES`. */
export const WORKFLOW_CODE = 'workflow-code';

/**
 * The closed set of marks a failure of a type in `FAILURE_TYPES` may carry in its details:
 *
 * - `holdSaved`: the activity failed after it saved its hold's closer, so the hold's notice is still owed.
 */
export const MARKS = Object.freeze({ holdSaved: 'hold-saved' });

/** Whether `failure` carries the `holdSaved` mark in its details. */
export const holdSaved = (failure) => failure instanceof ApplicationFailure && Array.isArray(failure.details) && failure.details.includes(MARKS.holdSaved);

const TYPES = [...Object.values(FAILURE_TYPES), WORKFLOW_CODE];

/** The wording of a failure that reached the converter outside the closed set, which names nothing of it. */
const OUTSIDE = 'Rigger\'s code failed with an error outside its closed set of failures; replaying the run\'s history against its bundle reproduces it';

/** The mark of `MARKS` that `details`, a failure's, holds first, or undefined where it holds none. */
const markIn = (details) => (Array.isArray(details) ? details.find((detail) => Object.values(MARKS).includes(detail)) : undefined);

/**
 * Rigger's converter: a failure of a type in the closed set passes with its type, its wording and
 * the one mark of `MARKS` its details hold, if any; a cancellation passes with its wording; and any
 * other error becomes `workflow-code` with fixed wording. Every failure leaves with no stack trace,
 * no cause, and no details but that mark. A failure is turned back into an error as the SDK's
 * default converter does.
 */
class RiggerFailureConverter extends DefaultFailureConverter {
  errorToFailure(error, payloadConverter) {
    let kept;
    if (error instanceof ApplicationFailure && TYPES.includes(error.type)) {
      const mark = markIn(error.details);
      kept = ApplicationFailure.create({ message: error.message, type: error.type, nonRetryable: true, details: mark === undefined ? undefined : [mark] });
    }
    else if (error instanceof CancelledFailure) kept = new CancelledFailure(error.message);
    else kept = ApplicationFailure.create({ message: OUTSIDE, type: WORKFLOW_CODE, nonRetryable: true });
    kept.stack = undefined;
    return super.errorToFailure(kept, payloadConverter);
  }
}

/** The converter, by the name the SDK's `failureConverterPath` loads. */
export const failureConverter = new RiggerFailureConverter();
