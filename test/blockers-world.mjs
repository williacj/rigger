// ABOUTME: Shared fixtures for the tests of a card's blockers: each way L0's read of one card's
// blockers ends without an answer, as `gh` and the read runner hand it back.

/** A page of blockers as gh prints one, holding `nodes`, with `next` the cursor of a later page or null. */
export const pageOf = (nodes, next = null) => ({ status: 0, stdout: `${JSON.stringify({ data: { repository: { issue: { blockedBy: { pageInfo: { hasNextPage: next !== null, endCursor: next ?? 'END' }, nodes } } } } })}\n`, stderr: '' });

/**
 * Each way one card's blockers read ends without an answer, as a `send` answering it: the forge's
 * error answer, which gh prints on stdout and exits 1 on (its form measured for an unresolved
 * issue in `notFoundAt`'s note in src/substrate/forge/read.mjs, here with GitHub's FORBIDDEN type);
 * gh exiting non-zero with only a message; the read runner's answer for a call its timeout ended
 * (`throughL0` in src/substrate/forge/runners.mjs); and an answer whose shape the read refuses.
 */
export const BLOCKER_READ_FAILURES = {
  'the forge refuses it with an error answer': () => ({ status: 1, stdout: JSON.stringify({ data: { repository: { issue: null } }, errors: [{ type: 'FORBIDDEN', path: ['repository', 'issue'], message: 'Resource not accessible by integration' }] }), stderr: 'gh: Resource not accessible by integration\n' }),
  'gh exits non-zero': () => ({ status: 1, stdout: '', stderr: 'gh: HTTP 502: Bad Gateway (https://api.github.com/graphql)\n' }),
  'it times out under the forge timeout': () => ({ status: null, timedOut: true, timeout: 60_000, stdout: '', stderr: '' }),
  'its answer has a shape the read refuses': () => pageOf([{ number: 7, state: 'MERGED', stateReason: null, closedAt: null, repository: { nameWithOwner: 'williacj/rigger' } }]),
};
