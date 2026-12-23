// ABOUTME: Tests that a judge's return of a card's acceptance is said once on the card's issue, as
// well as on its pull request, by `rigger once` over the fake forge, for each head and acceptance.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { PERMISSIONS } from './answered-escalation-world.mjs';
import { optionalWorld } from './optional-config-world.mjs';
import { ADMITTED, card } from './verb-consumer.mjs';

const HEAD = '6'.repeat(40);
const NEXT = '8'.repeat(40);
const BASE = '7'.repeat(40);
const REASON = 'The card asks for two verbs.';
/** The digest of `ADMITTED`'s acceptance: SHA-256 of its one item and a line feed, as a marker states it. */
const DIGEST = createHash('sha256').update('The widget turns blue when pressed.\n').digest('hex');

/** The comment returning card 10's acceptance on its pull request, written out by hand as the merge base posts it. */
const pullText = (role, head, digest = DIGEST) => [
  `Rigger returns card #10's acceptance to its author: the judge ${role} ruled its coverage insufficient at head ${head}, acceptance digest ${digest}.`,
  '', `${role}'s reason: ${REASON}`, '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', '',
].join('\n');

/** A ruling of insufficient coverage by `role` on pull request #11 at `head`. */
const uncovered = (role, head, body = ADMITTED) => markerComment({ card: 10, pull: 11, head, body, role, coverage: 'insufficient', coverageReason: REASON });

/**
 * A world over card 10 in `column`, its one open pull request #11 at `head` holding `comments`,
 * its issue holding `issued`, and the forge refusing a comment on the issue where `refused`.
 */
function returnedWorld(t, { column = 'Review', comments, head = HEAD, issued = [], refused = false }) {
  const world = optionalWorld(t, 'minimal', { items: [card(10, column)], plan: {} });
  reseed(world, { comments, head, issued, refused });
  return world;
}

/** Seeds `world`'s forge afresh with the pull request and issue `returnedWorld` describes. */
function reseed(world, { comments, head = HEAD, issued = [], refused = false }) {
  seedRepositoryAt(world.statePath, {
    permissions: PERMISSIONS,
    issues: [{ number: 10, title: 'Card 10', body: ADMITTED, labels: ['type:change'], comments: issued }],
    pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: BASE, mergeable: 'mergeable', comments }],
    ...(refused ? { commentReplies: { 10: { status: '403', message: 'the forge refuses the comment' } } } : {}),
  });
}

/** The bodies of the comments on card 10's issue and on pull request #11, as the forge holds them now. */
function said(world) {
  const { repository } = world.state();
  return {
    issue: repository.issues.find(({ number }) => number === 10).comments?.map(({ body }) => body) ?? [],
    pull: repository.pullRequests.find(({ number }) => number === 11).comments.map(({ body }) => body),
  };
}

/** The comments among `bodies` that return card 10's acceptance on its issue: those naming the pull request, the judge, the reason, the head and the digest. */
const issueReturns = (bodies, role, head, digest = DIGEST) => bodies.filter((body) => body.includes('#11') && body.includes(`judge ${role}`)
  && body.includes(REASON) && body.includes(head) && body.includes(digest) && /returns? .*acceptance/.test(body));

// proves R-LOOP-45
test('given a judge rules coverage insufficient for a card in Review, once says the return once on the card\'s issue, naming the pull request, the judge, its reason, the head and the digest', async (t) => {
  const world = returnedWorld(t, { comments: [uncovered('reviewer', HEAD)] });

  const ran = await world.start();

  assert.equal(ran.code, 0, ran.text);
  const { issue, pull } = said(world);
  assert.equal(issue.length, 1, issue.join('\n---\n'));
  assert.equal(issueReturns(issue, 'reviewer', HEAD).length, 1, issue[0]);
  assert.deepEqual(pull.slice(1), [pullText('reviewer', HEAD)], 'the pull request\'s return comment is the merge base\'s, byte for byte');
});

// proves R-LOOP-45
test('given the owner rules coverage insufficient for a card in the owner\'s column, once says the return on the card\'s issue', async (t) => {
  const world = returnedWorld(t, { column: 'Owner', comments: [markerComment({ card: 10, pull: 11, head: HEAD, body: ADMITTED }), uncovered('owner', HEAD)] });

  const ran = await world.start();

  assert.equal(ran.code, 0, ran.text);
  const { issue, pull } = said(world);
  assert.equal(issue.length, 1, issue.join('\n---\n'));
  assert.equal(issueReturns(issue, 'owner', HEAD).length, 1, issue[0]);
  assert.deepEqual(pull.slice(2), [pullText('owner', HEAD)]);
});

// proves R-LOOP-45
test('given the return is already said on the card\'s issue and pull request, once at the same head and acceptance posts no second comment on either', async (t) => {
  for (const column of ['Review', 'Owner']) {
    await t.test(column, async (t) => {
      const world = returnedWorld(t, { column, comments: [uncovered('reviewer', HEAD)] });
      assert.equal((await world.start()).code, 0);
      const first = said(world);
      assert.equal(first.issue.length, 1, 'the first once said the return on the issue, so the test proves nothing otherwise');

      const again = await world.start();

      assert.equal(again.code, 0, again.text);
      assert.deepEqual(said(world), first);
    });
  }
});

// proves R-LOOP-45
test('given the return is on the pull request and the forge refused it on the issue, once again at the same head says it on the issue and not again on the pull request', async (t) => {
  for (const column of ['Review', 'Owner']) {
    await t.test(column, async (t) => {
      const world = returnedWorld(t, { column, comments: [uncovered('reviewer', HEAD)], refused: true });
      const refused = await world.start();
      assert.notEqual(refused.code, 0, 'the refused issue comment is reported');
      const first = said(world);
      assert.deepEqual(first, { issue: [], pull: [uncovered('reviewer', HEAD).body, pullText('reviewer', HEAD)] }, 'the pull request holds the return and the issue none');
      reseed(world, { comments: world.state().repository.pullRequests[0].comments });

      const again = await world.start();

      assert.equal(again.code, 0, again.text);
      const { issue, pull } = said(world);
      assert.equal(issueReturns(issue, 'reviewer', HEAD).length, 1, issue.join('\n---\n'));
      assert.equal(issue.length, 1);
      assert.deepEqual(pull, first.pull, 'no second return comment on the pull request');
    });
  }
});

// proves R-LOOP-45
test('given a return already said on the card\'s issue, a return at a new head, or at a new acceptance, is said again naming that head and digest', async (t) => {
  for (const [what, head, body] of [['a new head', NEXT, ADMITTED], ['a new acceptance', HEAD, '## Acceptance\n\n- The widget turns green when pressed.\n']]) {
    await t.test(what, async (t) => {
      const world = returnedWorld(t, { comments: [uncovered('reviewer', HEAD)] });
      assert.equal((await world.start()).code, 0);
      assert.equal(said(world).issue.length, 1);
      const digest = createHash('sha256').update(`${body.split('- ')[1]}`).digest('hex');
      const held = world.state().repository;
      seedRepositoryAt(world.statePath, {
        permissions: PERMISSIONS,
        issues: [{ ...held.issues[0], body }],
        pullRequests: [{ ...held.pullRequests[0], sha: head, comments: [...held.pullRequests[0].comments, uncovered('reviewer', head, body)] }],
      });
      const state = world.state();
      state.model.items = state.model.items.map((item) => ({ ...item, body }));
      writeFileSync(world.statePath, JSON.stringify(state));

      const ran = await world.start();

      assert.equal(ran.code, 0, ran.text);
      const { issue } = said(world);
      assert.equal(issue.length, 2, issue.join('\n---\n'));
      assert.equal(issueReturns(issue.slice(1), 'reviewer', head, digest).length, 1, issue[1]);
    });
  }
});

// proves R-LOOP-45
test('given an agent judge rules coverage insufficient for a card in the owner\'s column, once says the return on the card\'s issue and on its pull request', async (t) => {
  const world = returnedWorld(t, { column: 'Owner', comments: [uncovered('reviewer', HEAD)] });

  const ran = await world.start();

  assert.equal(ran.code, 0, ran.text);
  const { issue, pull } = said(world);
  assert.equal(issue.length, 1, `${ran.text}\n${issue.join('\n---\n')}`);
  assert.equal(issueReturns(issue, 'reviewer', HEAD).length, 1, issue[0]);
  assert.deepEqual(pull.slice(1), [pullText('reviewer', HEAD)]);
});

// proves R-LOOP-45
test('given the return still on the card\'s issue and gone from its pull request, once at the same head and acceptance says it again on the pull request alone', async (t) => {
  for (const column of ['Review', 'Owner']) {
    await t.test(column, async (t) => {
      const marker = uncovered('reviewer', HEAD);
      const world = returnedWorld(t, { column, comments: [marker] });
      assert.equal((await world.start()).code, 0);
      const issued = world.state().repository.issues[0].comments;
      assert.equal(issued.length, 1, 'the first once said the return on the issue, so the test proves nothing otherwise');
      reseed(world, { comments: [marker], issued });

      const ran = await world.start();

      assert.equal(ran.code, 0, ran.text);
      const { issue, pull } = said(world);
      assert.deepEqual(issue, issued.map(({ body }) => body), 'no second return on the issue');
      assert.deepEqual(pull, [marker.body, pullText('reviewer', HEAD)], 'the pull request holds the return again');
    });
  }
});
