// ABOUTME: Proves in-process what `decide` hands L2 of its own run for the card workflow: a maker's
// settle the board has not caught up with yet still takes the claim on to the card's judges.

// No `// proves`: no registered requirement states a lagging board read within one run; the
// architect's ruling M2 on #1600 gives the behaviour. The pull request's mutation shows the test
// discriminates.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MockActivityEnvironment } from '@temporalio/testing';

import { activitiesWorld, CARD, NOW } from './activities-world.mjs';

const TIP = 'b'.repeat(40);
const REVIEWED = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'owner'] } };

/** What a maker leaves that exited 0 at `TIP`, its workspace's tip, as L1 reads it. */
const leaving = { maker: () => ({ outcome: { status: 'fulfilled', value: { exit: 0 } }, dispatch: 'd-1', tip: TIP, workspace: '/work/rigger-12' }) };

/** The card's pull request open at `TIP`, as the maker's push leaves it. */
const pushed = (repository) => Object.assign(repository, { branches: ['rigger-12'], rules: { main: [] }, pullRequests: [{ number: 21, head: 'rigger-12', sha: TIP, mergeBase: 'd'.repeat(40) }] });

test('a `decide` after the maker\'s settle moved the card to Review goes on to the card\'s judges, whether its board read shows Review or still shows Coding', async () => {
  // In the last case the forge's list of pull requests lags behind the settle's read too, as a board read can.
  for (const [shown, lagging] of [['Review', false], ['Coding', false], ['Coding', true]]) {
    const here = activitiesWorld({ kinds: REVIEWED, ...leaving });
    const env = new MockActivityEnvironment({ startToCloseTimeoutMs: 900_000, currentAttemptScheduledTimestampMs: NOW });
    for (const name of ['decide', 'changeColumn']) await env.run(here.acts[name], { card: CARD });
    here.alter((repository) => pushed(repository));
    assert.equal((await env.run(here.acts.settleMaker, { card: CARD })).outcome, 'review', shown);
    assert.deepEqual(here.moves().at(-1), 'Review', `${shown}: the settle moved the card`);
    here.alter((repository, { items }) => {
      items[0].column = shown;
      if (lagging) repository.pullRequests = [];
    });
    const answered = await env.run(here.acts.decide, { card: CARD });
    assert.equal(answered.action, 'judge', `${shown}${lagging ? ', its pull request not yet listed' : ''}: ${JSON.stringify(answered)}`);
    assert.equal(answered.code, 'judges-owed', shown);
  }
});
