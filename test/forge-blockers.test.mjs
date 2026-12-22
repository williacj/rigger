// ABOUTME: Tests L0's read of one card's blockers: what GitHub's "blocked by" relationship names,
// read a page at a time, and each way that read refuses or fails.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { BLOCKER_READ_FAILURES, pageOf } from './blockers-world.mjs';

const BOARD = { repo: 'williacj/rigger', project: 6 };

/**
 * What `gh api graphql` printed for each of #1759, #1802, #22 and #1533's `blockedBy` on
 * `williacj/rigger`, measured with `gh api graphql` on 2026-12-22, read-only, selecting
 * `blockedBy(first: 100) { pageInfo { hasNextPage endCursor } nodes { number state stateReason
 * closedAt repository { nameWithOwner } } }` under `repository { issue(number: N) }`.
 */
const LIVE = {
  1759: '{"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"MQ"},"nodes":[{"number":1766,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-12-17T14:49:42Z","repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}',
  1802: '{"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"MQ"},"nodes":[{"number":1799,"state":"OPEN","stateReason":null,"closedAt":null,"repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}',
  22: '{"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"MQ"},"nodes":[{"number":21,"state":"CLOSED","stateReason":"NOT_PLANNED","closedAt":"2026-12-01T15:33:20Z","repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}',
  1533: '{"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"Mw"},"nodes":[{"number":1540,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-11-30T22:36:14Z","repository":{"nameWithOwner":"williacj/rigger"}},{"number":1539,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-11-30T22:25:16Z","repository":{"nameWithOwner":"williacj/rigger"}},{"number":1532,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-11-30T03:59:27Z","repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}',
};

/** The issue number a blockers request asks for. */
const numberOf = (args) => Number(args[3].match(/issue\(number: (\d+)\)/)[1]);

// proves R-SCHED-142, R-SCHED-143
test('the blockers read answers each issue the "blocked by" relationship names, with its repository, state, close reason and close time, as gh answered them', async () => {
  const sent = [];
  const send = (command, args) => {
    sent.push(args);
    return { status: 0, stdout: `${LIVE[numberOf(args)]}\n`, stderr: '' };
  };
  const reads = repositoryReads(BOARD, { send });

  assert.deepEqual(await reads.readBlockers(1759), [{ number: 1766, repository: 'williacj/rigger', state: 'closed', reason: 'COMPLETED', closedAt: '2026-12-17T14:49:42Z' }]);
  assert.deepEqual(await reads.readBlockers(1802), [{ number: 1799, repository: 'williacj/rigger', state: 'open', reason: null, closedAt: null }]);
  assert.deepEqual(await reads.readBlockers(22), [{ number: 21, repository: 'williacj/rigger', state: 'closed', reason: 'NOT_PLANNED', closedAt: '2026-12-01T15:33:20Z' }]);
  assert.deepEqual((await reads.readBlockers(1533)).map(({ number, state, reason }) => [number, state, reason]), [[1540, 'closed', 'COMPLETED'], [1539, 'closed', 'COMPLETED'], [1532, 'closed', 'COMPLETED']]);
  // Only the relationship is selected: no sub-issue, parent, body, label or "blocking" field.
  for (const args of sent) {
    assert.match(args[3], /issue\(number: \d+\) \{ blockedBy\(first: 100\) \{/);
    assert.doesNotMatch(args[3], /subIssues|parent|body|labels|blocking\b/);
  }
});

const node = (number, state, stateReason = null) => ({ number, state, stateReason, closedAt: state === 'CLOSED' ? '2026-12-20T10:00:00Z' : null, repository: { nameWithOwner: 'williacj/rigger' } });

// proves R-SCHED-143
test('the blockers read follows every page gh answers, asking each after the cursor the last one gave', async () => {
  const asked = [];
  const send = (command, args) => {
    const after = args[3].match(/after: "([^"]*)"/)?.[1] ?? null;
    asked.push(after);
    return after === null ? pageOf([node(1, 'CLOSED', 'COMPLETED'), node(2, 'CLOSED', 'COMPLETED')], 'P2') : pageOf([node(3, 'OPEN')]);
  };

  const blockers = await repositoryReads(BOARD, { send }).readBlockers(40);

  assert.deepEqual(asked, [null, 'P2']);
  assert.deepEqual(blockers.map(({ number, state }) => [number, state]), [[1, 'closed'], [2, 'closed'], [3, 'open']]);
});

// proves R-SCHED-143
test('each failure of the blockers read rejects naming the card whose blockers it read', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    await assert.rejects(repositoryReads(BOARD, { send: answer }).readBlockers(44), (error) => {
      assert.match(error.message, /readBlockers/, failure);
      assert.match(error.message, /card #44's blockers/, failure);
      return true;
    }, failure);
  }
});

// proves R-SCHED-143
test('the blockers read refuses each node shape a blocker cannot have', async () => {
  const shapes = {
    'no number': { state: 'OPEN', stateReason: null, closedAt: null, repository: { nameWithOwner: 'a/b' } },
    'a number that is no issue number': { number: 0, state: 'OPEN', stateReason: null, closedAt: null, repository: { nameWithOwner: 'a/b' } },
    'a state that is neither open nor closed': { number: 3, state: 'MERGED', stateReason: null, closedAt: null, repository: { nameWithOwner: 'a/b' } },
    'a close reason that is no string': { number: 3, state: 'CLOSED', stateReason: 4, closedAt: null, repository: { nameWithOwner: 'a/b' } },
    'no repository': { number: 3, state: 'OPEN', stateReason: null, closedAt: null, repository: null },
  };
  for (const [shape, held] of Object.entries(shapes)) {
    await assert.rejects(repositoryReads(BOARD, { send: () => pageOf([held]) }).readBlockers(45), /readBlockers/, shape);
  }
  await assert.rejects(repositoryReads(BOARD, { send: () => ({ status: 0, stdout: '{"data":{"repository":{"issue":null}}}\n', stderr: '' }) }).readBlockers(45), /readBlockers.*no issue/);
});
