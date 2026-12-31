// ABOUTME: Tests that a judge's return of a card's acceptance is said once on the card's issue, as
// well as on its pull request, by `rigger once` over the fake forge, for each head and acceptance.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { gitIn } from './git-repository.mjs';
import { ESCALATED, PERMISSIONS, askedMarker, by } from './answered-escalation-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalRun, optionalUntil, optionalWorld } from './optional-config-world.mjs';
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

/** Seeds `world`'s forge afresh with the pull request and issue `returnedWorld` describes, the issue holding `events` too, and its diff refused where `declined`. */
function reseed(world, { comments, head = HEAD, issued = [], events = [], refused = false, declined = false }) {
  seedRepositoryAt(world.statePath, {
    permissions: PERMISSIONS,
    issues: [{ number: 10, title: 'Card 10', body: ADMITTED, labels: ['type:change'], comments: issued, events }],
    pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: BASE, mergeable: 'mergeable', comments, ...(declined ? { declined: 'the diff is too large', comparisonDeclined: 'the comparison is too large' } : {}) }],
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

/** Has `world`'s forge fail each read of card 10's issue comments while `world.failing` holds, counting them as `world.failed`. */
function failingIssueRead(world) {
  const answer = world.store.answer;
  Object.assign(world, { failing: true, failed: 0 });
  world.store.answer = async (args, context) => {
    if (!world.failing || !/issue\(number: 10\)\s*\{\s*comments\(/.test(args.join(' '))) return answer(args, context);
    world.failed += 1;
    // `gh` answers a failed request with its status on standard error and exit 1.
    return { status: 1, stdout: '', stderr: 'gh: issue comments unavailable (HTTP 503)\n' };
  };
}

// proves R-LOOP-45
test('given the issue\'s comments cannot be read, once names the card and the failed read and posts nothing, and a later once posts exactly the copies still missing', async (t) => {
  for (const column of ['Review', 'Owner']) {
    for (const [when, held] of [['at the first return', []], ['with the return already on the pull request', [{ body: pullText('reviewer', HEAD) }]]]) {
      await t.test(`${column}, ${when}`, async (t) => {
        const marker = uncovered('reviewer', HEAD);
        const world = returnedWorld(t, { column, comments: [marker, ...held] });
        failingIssueRead(world);

        const failed = await world.start();

        assert.ok(world.failed > 0, 'the read was made and failed, so the test proves nothing otherwise');
        assert.notEqual(failed.code, 0, `the failed read is a failure of the run: ${failed.text}`);
        assert.match(failed.text, /card #10\b.*comments.*issue comments unavailable \(HTTP 503\)/, failed.text);
        assert.deepEqual(said(world), { issue: [], pull: [marker, ...held].map(({ body }) => body) }, 'nothing is posted blind');

        world.failing = false;
        const recovered = await world.start();

        assert.equal(recovered.code, 0, recovered.text);
        assert.equal(issueReturns(said(world).issue, 'reviewer', HEAD).length, 1, recovered.text);
        const after = said(world);
        assert.equal(after.issue.length, 1);
        assert.deepEqual(after.pull, [marker.body, pullText('reviewer', HEAD)], 'the pull request holds one return');

        assert.equal((await world.start()).code, 0);
        assert.deepEqual(said(world), after, 'and nothing more is said once both hold it');
      });
    }
  }
});

/** The owner's marker ruling a fault that must not merge on pull request #11, beside `extra`. */
const ownerCritical = (extra = {}) => markerComment({ card: 10, pull: 11, head: HEAD, body: ADMITTED, role: 'owner', verdict: 'critical', items: ['unmet'], toSound: 'Keep the user files.', ...extra });

// proves R-ESCALATE-6
test('given the owner rules a fault that must not merge on a card in the owner\'s column, an agent judge\'s insufficient coverage does not stop its escalation, whether or not that return was already said', async (t) => {
  for (const what of ['the return not yet said', 'the return already said']) {
    await t.test(what, async (t) => {
      const world = returnedWorld(t, { column: 'Owner', comments: [uncovered('reviewer', HEAD)] });
      if (what === 'the return already said') {
        assert.equal((await world.start()).code, 0);
        assert.equal(said(world).issue.length, 1, 'the return was said, so the test proves nothing otherwise');
      }
      const { issues, pullRequests } = world.state().repository;
      reseed(world, { comments: [...pullRequests[0].comments, ownerCritical()], issued: issues[0].comments });
      const before = said(world);

      const ran = await world.start();

      const [escalation, ...rest] = world.events().filter(({ event }) => event === 'review.escalate');
      assert.deepEqual(rest, []);
      assert.equal(escalation?.category, 'critical', ran.text);
      assert.ok(escalation.reason.includes('owner (critical): Keep the user files.'), escalation.reason);
      assert.deepEqual(said(world).pull, before.pull, 'no return is posted in the escalation\'s place');
    });
  }
});

// proves R-LOOP-45
test('given an agent judge rules coverage insufficient for a card in the owner\'s column, an owner\'s marker that rules no governing fault that must not merge does not stop the return on the card\'s issue', async (t) => {
  for (const [what, owner] of [
    ['sound', markerComment({ card: 10, pull: 11, head: HEAD, body: ADMITTED, role: 'owner' })],
    ['needs revision', ownerCritical({ verdict: 'needs revision' })],
    ['a critical marker naming a provider', ownerCritical({ provider: 'claude' })],
  ]) {
    await t.test(what, async (t) => {
      const world = returnedWorld(t, { column: 'Owner', comments: [uncovered('reviewer', HEAD), owner] });

      const ran = await world.start();

      assert.equal(ran.code, 0, ran.text);
      assert.equal(issueReturns(said(world).issue, 'reviewer', HEAD).length, 1, ran.text);
      assert.deepEqual(world.events().filter(({ event }) => event === 'review.escalate'), []);
    });
  }
});

/**
 * A world over card 10 in `column` whose kind's agent judges are `judges`, in that order, then the
 * owner. Every agent judge runs the reviewer's agent file, and one Rigger dispatches rules sound,
 * or exits without a verdict where `rules` is false, once `beforeAgent` has run. Its `head` is a
 * commit a judge can be given.
 */
function panelWorld(t, judges, { rules = true, clock, column = 'Review', beforeAgent } = {}) {
  const settings = minimalConfig();
  for (const role of judges) settings.roles[role] = { ...settings.roles.reviewer };
  settings.kinds.change.judges = [...judges, 'owner'];
  const world = optionalWorld(t, 'minimal', { settings: { ...settings, ...(clock && { clock }) }, items: [card(10, column)], plan: { 10: { reviewer: { findings: rules } } }, beforeAgent });
  return Object.assign(world, { head: gitIn(world.consumer, 'rev-parse', 'HEAD').trim() });
}

/** The roles of the judges `world`'s runs dispatched, in order. */
const judged = (world) => world.events().filter(({ layer, event }) => layer === 'L3' && event === 'dispatch').map(({ role }) => role);
/** The returns `world`'s forge holds now for `role`'s ruling at `head`: how many on the issue, and how many on the pull request. */
const copies = (world, role, head) => {
  const { issue, pull } = said(world);
  return [issueReturns(issue, role, head).length, pull.filter((body) => body === pullText(role, head)).length];
};
/** The first line of each comment the pull request holds after the return for `role`'s ruling at `head`, the forge keeping them in the order they were posted. */
const after = (world, role, head) => {
  const { pull } = said(world);
  return pull.slice(pull.indexOf(pullText(role, head)) + 1).map((body) => body.split('\n')[0]);
};
/** What `world`'s forge holds in comments, to seed again. */
const holding = (world) => {
  const { issues, pullRequests } = world.state().repository;
  return { issued: issues[0].comments ?? [], comments: pullRequests[0].comments };
};
// `R-LOOP-45` sets no order between a return and a judge's dispatch, or between two returns. Where a
// test below reads one, it holds what the code does while the pull request's head stays in place.

/** The panel's two orders: the judge that rules coverage insufficient declared before the one owing a marker, and after it. */
const ORDERS = [['reviewer', 'architect'], ['architect', 'reviewer']];

// proves R-LOOP-45, R-LOOP-6
test('given one agent judge rules coverage insufficient in Review and another owes its marker, the return is said once in each place, and that judge is dispatched by a later once, at the first return, after a refused issue comment and at a new head, the diff served or refused', async (t) => {
  for (const judges of ORDERS) {
    for (const declined of [false, true]) {
      for (const when of ['the first return', 'a retry after a refused issue comment', 'a new head']) {
        await t.test(`${judges[0]} declared first, ${when}, the diff ${declined ? 'refused' : 'served'}`, async (t) => {
          const world = panelWorld(t, judges);
          const { head } = world;
          if (when === 'a retry after a refused issue comment') {
            reseed(world, { head, comments: [uncovered('reviewer', head)], refused: true, declined });
            assert.notEqual((await world.start()).code, 0, 'the refused issue comment is reported');
            assert.deepEqual(copies(world, 'reviewer', head), [0, 1]);
            reseed(world, { ...holding(world), head, declined });
          } else if (when === 'a new head') {
            reseed(world, { comments: [uncovered('reviewer', HEAD)], declined });
            assert.equal((await world.start()).code, 0);
            assert.deepEqual(copies(world, 'reviewer', HEAD), [1, 1]);
            const { issued, comments } = holding(world);
            reseed(world, { head, issued, comments: [...comments, uncovered('reviewer', head)], declined });
          } else reseed(world, { head, comments: [uncovered('reviewer', head)], declined });

          const ran = await world.start();

          assert.equal(ran.code, 0, ran.text);
          assert.deepEqual(copies(world, 'reviewer', head), [1, 1], ran.text);
          assert.deepEqual(judged(world), [], 'the pull that says the return dispatches no judge');

          const returned = said(world);
          const next = await world.start();

          assert.deepEqual(judged(world), declined ? [] : ['architect'], next.text);
          assert.deepEqual(said(world).issue, returned.issue, 'nothing more is said on the issue');
          assert.deepEqual(copies(world, 'reviewer', head), [1, 1], 'nor returned again on the pull request');
          assert.equal(said(world).pull.length, returned.pull.length + (declined ? 0 : 1), 'the pull request gains the owed judge\'s marker alone');

          const settled = said(world);
          await world.start();
          assert.deepEqual(judged(world), declined ? [] : ['architect'], 'the judge that has ruled is not dispatched again');
          assert.deepEqual(said(world), settled);
        });
      }
    }
  }
});

// proves R-LOOP-45
test('given one agent judge rules coverage insufficient in Review and another owes its marker, one run both says the return once in each place and dispatches that judge, kept up by a clock or not', async (t) => {
  const kept = { poll: 1000, triggers: { report: { interval: 60000, anchor: '2099-01-01T00:00Z', catchUp: 'skip', job: 'report' } } };
  for (const [what, clock] of [['a clock-held run', kept], ['a run with no clock', undefined]]) {
    await t.test(what, async (t) => {
      const world = panelWorld(t, ORDERS[0], { clock });
      const { head } = world;
      reseed(world, { head, comments: [uncovered('reviewer', head)] });
      const running = world.start(optionalRun);
      if (clock !== undefined) {
        const events = (what) => world.events().filter(({ event, trigger }) => event === 'trigger' && trigger === what).length;
        // The waits are on polls, never on the judge, so a run that dispatches none still ends.
        await optionalUntil(() => world.settled() || (events('pull') > 0 && world.clock.pending() > 0));
        for (let poll = 0; poll < 5; poll += 1) {
          const before = events('pull');
          await world.clock.advance(world.clock.now() + 1000);
          await optionalUntil(() => world.settled() || (events('pull') > before && world.clock.pending() > 0));
        }
        await world.stop();
      }
      await running;

      assert.deepEqual(copies(world, 'reviewer', head), [1, 1]);
      assert.equal(said(world).issue.length, 1);
      assert.deepEqual(judged(world), ['architect']);
      assert.deepEqual(after(world, 'reviewer', head), ['Sound, by architect'], 'as the code orders them, the judge rules after the return');
    });
  }
});

// proves R-LOOP-45
test('given the owed judge ends twice without a readable verdict, the issue holds the return and the escalation', async (t) => {
  const world = panelWorld(t, ORDERS[0], { rules: false });
  const { head } = world;
  reseed(world, { head, comments: [uncovered('reviewer', head)] });

  for (let run = 0; run < 3; run += 1) await world.start();

  assert.deepEqual(judged(world), ['architect', 'architect']);
  const { issue } = said(world);
  assert.equal(issue.length, 2, issue.join('\n---\n'));
  assert.equal(issueReturns(issue.slice(0, 1), 'reviewer', head).length, 1, issue[0]);
  assert.match(issue[1], /^Rigger escalates card #10 to the owner \(ambiguous\)\.\n\nJudge architect failed twice at head /);
  assert.deepEqual(copies(world, 'reviewer', head), [1, 1]);
});

/** `role`'s marker ruling a fault that must not merge on pull request #11 at `head`. */
const critical = (role, head) => markerComment({ card: 10, pull: 11, head, body: ADMITTED, role, verdict: 'critical', items: ['unmet'], toSound: 'Keep the user files.' });

// proves R-ESCALATE-6
test('given one agent judge rules coverage insufficient in Review and another a fault that must not merge, the card escalates and no return is said, whether or not a third owes its marker', async (t) => {
  for (const judges of [ORDERS[0], ORDERS[1], [...ORDERS[0], 'security']]) {
    await t.test(judges.join(', '), async (t) => {
      const world = panelWorld(t, judges);
      const { head } = world;
      reseed(world, { head, comments: [uncovered('reviewer', head), critical('architect', head)] });

      const ran = await world.start();

      const escalations = world.events().filter(({ event }) => event === 'review.escalate');
      assert.deepEqual(escalations.map(({ category }) => category), ['critical'], ran.text);
      assert.ok(escalations[0].reason.includes('Keep the user files.'), escalations[0].reason);
      assert.deepEqual(copies(world, 'reviewer', head), [0, 0]);
      assert.deepEqual(judged(world), []);
    });
  }
});

// proves R-LOOP-45, R-LOOP-6
test('given two agent judges rule coverage insufficient, each judge\'s return is said once in each place, and in Review a third owing its marker is dispatched', async (t) => {
  for (const column of ['Review', 'Owner']) {
    for (const judges of [...ORDERS, [...ORDERS[0], 'security'], ['security', ...ORDERS[1]]]) {
      for (const refused of [false, true]) {
        await t.test(`${column}, ${judges.join(', ')}${refused ? ', the first issue comment refused' : ''}`, async (t) => {
          const world = panelWorld(t, judges, { column });
          const { head } = world;
          reseed(world, { head, comments: [uncovered('reviewer', head), uncovered('architect', head)], refused });
          const [first, second] = judges.filter((role) => role !== 'security');
          if (refused) {
            assert.notEqual((await world.start()).code, 0);
            assert.deepEqual([copies(world, first, head), copies(world, second, head)], [[0, 1], [0, 0]]);
            reseed(world, { ...holding(world), head });
          }

          for (let run = 0; run < 5; run += 1) await world.start();

          assert.deepEqual([copies(world, first, head), copies(world, second, head)], [[1, 1], [1, 1]]);
          assert.equal(said(world).issue.length, 2);
          assert.equal(issueReturns(said(world).issue.slice(0, 1), first, head).length, 1);
          const third = column === 'Review' && judges.includes('security');
          assert.deepEqual(judged(world), third ? ['security'] : []);
          assert.deepEqual(after(world, second, head), third ? ['Sound, by security'] : [], 'as the code orders them, the third judge rules after both returns');
        });
      }
    }
  }
});

// proves R-LOOP-45
test('given the owed judge then rules coverage insufficient too, its own return is said once in each place, whichever the kind declares first', async (t) => {
  for (const judges of ORDERS) {
    await t.test(`${judges[0]} declared first`, async (t) => {
      const world = panelWorld(t, judges);
      const { head } = world;
      reseed(world, { head, comments: [uncovered('reviewer', head)] });
      await world.start();
      assert.deepEqual([copies(world, 'reviewer', head), copies(world, 'architect', head)], [[1, 1], [0, 0]]);
      const { issued, comments } = holding(world);
      reseed(world, { head, issued, comments: [...comments, uncovered('architect', head)] });

      for (let run = 0; run < 3; run += 1) await world.start();

      assert.deepEqual([copies(world, 'reviewer', head), copies(world, 'architect', head)], [[1, 1], [1, 1]]);
      assert.equal(said(world).issue.length, 2);
      assert.deepEqual(judged(world), []);
    });
  }
});

/** Has a judge Rigger dispatches rule a fault that must not merge, under its dispatch id, where `ruling()` holds, and nothing otherwise. */
const rulesCritical = (ruling = () => true) => async (request, store, now) => {
  if (!ruling()) return;
  const { pull, head, role, dispatch, evidence } = askedMarker(request.input);
  const { body } = markerComment({ card: 10, pull: Number(pull), head, body: ADMITTED, role, verdict: 'critical', items: ['unmet'], toSound: 'Keep the user files.', dispatch, evidence });
  const { status, stderr } = await store.answer(['pr', 'comment', pull, '--body', body], { now, cwd: request.cwd });
  assert.equal(status, 0, stderr);
};

/** The owner answers card 10's escalation on `world`'s forge: a comment, the label's removal, and the card's move back to Review. */
function ownerAnswers(world) {
  const state = world.state();
  const [issue] = state.repository.issues;
  issue.comments.push(by('williacj', 'Judge it again.'));
  issue.labels = issue.labels.filter((label) => label !== ESCALATED);
  issue.events.push({ kind: 'unlabeled', label: ESCALATED, actor: 'williacj', after: issue.comments.length });
  state.writes.push({ operation: 'moveItem', args: ['item-1', 'Review'] });
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Checks `world`'s owed judge was dispatched after the owner's answer was recorded, and that its fault that must not merge escalated the card. */
function escalatedAfterAnswer(world) {
  const events = world.events();
  const answer = events.findIndex(({ event }) => event === 'escalation.answers');
  const judge = events.findLastIndex(({ layer, event }) => layer === 'L3' && event === 'dispatch');
  assert.ok(answer >= 0 && answer < judge, `the answer is recorded before the judge is dispatched: ${answer}, ${judge}`);
  const last = events.filter(({ event }) => event === 'review.escalate').at(-1);
  assert.equal(last?.category, 'critical');
  assert.ok(last.reason.includes('Keep the user files.'), last.reason);
  assert.ok(events.indexOf(last) > judge);
  assert.ok(world.state().repository.issues[0].labels.includes(ESCALATED));
  assert.deepEqual(copies(world, 'reviewer', world.head), [1, 1]);
  assert.deepEqual(world.fixtureErrors, []);
}

// proves R-ESCALATE-6
test('given one judge rules coverage insufficient in Review and the owner has answered an escalation, a fault that must not merge the owed judge then rules escalates the card', async (t) => {
  for (const judges of ORDERS) {
    await t.test(`the label a person added in Review and the owner removed, ${judges[0]} declared first`, async (t) => {
      const world = panelWorld(t, judges, { rules: false, beforeAgent: rulesCritical() });
      const { head } = world;
      const events = ['labeled', 'unlabeled'].map((kind) => ({ kind, label: ESCALATED, actor: 'williacj', after: 0 }));
      reseed(world, { head, comments: [uncovered('reviewer', head)], events });

      for (let run = 0; run < 5; run += 1) await world.start();

      assert.deepEqual(judged(world), ['architect']);
      escalatedAfterAnswer(world);
    });
    await t.test(`the owed judge failed twice and the owner moved the card back, ${judges[0]} declared first`, async (t) => {
      let answered = false;
      const world = panelWorld(t, judges, { rules: false, beforeAgent: rulesCritical(() => answered) });
      const { head } = world;
      reseed(world, { head, comments: [uncovered('reviewer', head)] });
      for (let run = 0; run < 3; run += 1) await world.start();
      assert.deepEqual(judged(world), ['architect', 'architect']);
      assert.deepEqual(world.events().filter(({ event }) => event === 'review.escalate').map(({ category }) => category), ['ambiguous']);
      ownerAnswers(world);
      answered = true;

      for (let run = 0; run < 5; run += 1) await world.start();

      assert.deepEqual(judged(world), ['architect', 'architect', 'architect']);
      escalatedAfterAnswer(world);
    });
  }
});

// proves R-LOOP-45
test('given one agent judge rules coverage insufficient in Review, another owes its marker and the issue\'s comments cannot be read, nothing is posted, and a later once that reads them says the return and dispatches the judge', async (t) => {
  for (const [when, before] of [['at the first return', 0], ['with the return on the pull request alone', 1], ['with the return in both places', 2]]) {
    await t.test(when, async (t) => {
      const world = panelWorld(t, ORDERS[0]);
      const { head } = world;
      reseed(world, { head, comments: [uncovered('reviewer', head)], refused: before === 1 });
      if (before > 0) await world.start();
      reseed(world, { ...holding(world), head });
      const held = said(world);
      assert.deepEqual(copies(world, 'reviewer', head), [before === 2 ? 1 : 0, before > 0 ? 1 : 0]);
      failingIssueRead(world);

      for (let run = 0; run < 2; run += 1) {
        const failed = await world.start();
        assert.notEqual(failed.code, 0, failed.text);
        assert.match(failed.text, /card #10\b.*comments.*issue comments unavailable \(HTTP 503\)/, failed.text);
      }

      assert.ok(world.failed > 0);
      assert.deepEqual(said(world), held, 'nothing is posted blind');
      assert.deepEqual(judged(world), []);

      world.failing = false;
      for (let run = 0; run < 3; run += 1) await world.start();
      assert.deepEqual(copies(world, 'reviewer', head), [1, 1]);
      assert.equal(said(world).issue.length, 1);
      assert.deepEqual(judged(world), ['architect']);
    });
  }
});

// proves R-LOOP-45
test('given the pull request\'s head moves while a pull reads it, to one a judge ruled coverage insufficient at, that pull may dispatch the judge still owed, and the next once says the return once in each place', async (t) => {
  for (const when of ['no return said yet', 'the return on the pull request alone', 'a return said at the earlier head']) {
    await t.test(when, async (t) => {
      const world = panelWorld(t, ORDERS[0]);
      const { head } = world;
      if (when !== 'no return said yet') {
        const earlier = when === 'the return on the pull request alone' ? head : HEAD;
        reseed(world, { head: earlier, comments: [uncovered('reviewer', earlier)], refused: earlier === head });
        await world.start();
        assert.deepEqual(copies(world, 'reviewer', earlier), [earlier === head ? 0 : 1, 1]);
      } else reseed(world, { comments: [] });
      const { issued, comments } = holding(world);
      reseed(world, { head: HEAD, issued, comments: when === 'the return on the pull request alone' ? comments : [...comments, uncovered('reviewer', head)] });
      // The head moves once the forge has listed the card's pull requests, before the pull's next read.
      const answer = world.store.answer.bind(world.store);
      let moved = false;
      world.store.answer = async (args, context) => {
        const reply = await answer(args, context);
        if (!moved && args.join(' ').includes('pullRequests(headRefName:')) {
          moved = true;
          const state = world.state();
          assert.equal(state.repository.pullRequests[0].sha, HEAD, 'the pull lists the earlier head');
          state.repository.pullRequests[0].sha = head;
          writeFileSync(world.statePath, JSON.stringify(state));
        }
        return reply;
      };

      await world.start();
      assert.ok(moved, 'the head moved during the first pull');
      // That pull may dispatch the owed judge, or not: the row sets no order.
      assert.ok(judged(world).length <= 1, judged(world).join(', '));

      await world.start();
      assert.deepEqual(copies(world, 'reviewer', head), [1, 1]);

      const settled = said(world).issue;
      for (let run = 0; run < 2; run += 1) await world.start();
      assert.deepEqual(judged(world), ['architect']);
      assert.deepEqual(said(world).issue, settled, 'and says it no more');
      assert.deepEqual(copies(world, 'reviewer', head), [1, 1]);
    });
  }
});
