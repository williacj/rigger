// ABOUTME: Hand labels (`R-SCHED-44` to `R-SCHED-55`): the config validator's refusals of a hand-label
// declaration, and that Rigger begins no maker's attempt at a card carrying one, through plan, once and run.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import rigger from '../rigger.config.mjs';
import { validate } from '../src/config/validate.mjs';

/** The one refusal the validator answers for `config`. */
function refusal(config) {
  const refusals = validate(config);
  assert.equal(refusals.length, 1, `expected one refusal, got ${refusals.length}: ${refusals.join('; ') || 'none'}`);
  return refusals[0];
}

/** A clock whose one trigger, `audit`, files a card carrying `labels`. */
const filing = (labels) => ({ poll: 1000, triggers: { audit: { interval: 60000, anchor: '2026-10-28T08:00Z', catchUp: 'skip', card: { title: 'Audit', labels, acceptance: '- The audit writes a result.' } } } });

test('a config declaring a list of hand labels, apart from every other label it declares, is accepted', () => {
  assert.deepEqual(validate({ ...rigger, handLabels: ['hand-work', 'needs-person'] }), []);
});

// proves R-SCHED-52
test('a config declaring an empty list of hand labels is refused, naming the hand-label declaration', () => {
  const reason = refusal({ ...rigger, handLabels: [] });
  assert.match(reason, /^`handLabels`/);
  assert.doesNotMatch(reason, /not a declaration Rigger offers/, 'the declaration is offered, and refused for its empty list');
});

// proves R-SCHED-53
test('a config declaring as a hand label a label Rigger fixes, or the epic label, in any letter case, is refused, naming both labels', () => {
  for (const [handLabel, fixed] of [['RIGGER:Escalated', 'rigger:escalated'], ['Rigger:Status', 'rigger:status'], ['Type:Epic', 'type:epic']]) {
    const reason = refusal({ ...rigger, epicLabel: 'type:epic', handLabels: ['hand-work', handLabel] });
    assert.ok(reason.includes(`\`${handLabel}\``) && reason.includes(`\`${fixed}\``), `${handLabel}: ${reason}`);
  }
});

// proves R-SCHED-54
test('a config in which a kind selects by a hand label, in any letter case, is refused, naming the kind and the label', () => {
  const reason = refusal({ ...rigger, handLabels: ['TYPE:Change'] });
  assert.ok(reason.includes('`kinds.change`') && reason.includes('`TYPE:Change`'), reason);
});

// proves R-SCHED-55
test('a config in which a clock trigger\'s card template carries a hand label, in any letter case, is refused, naming the trigger and the label', () => {
  assert.deepEqual(validate({ ...rigger, clock: filing(['type:change']), handLabels: ['hand-work'] }), [], 'the template carries no hand label');
  const reason = refusal({ ...rigger, clock: filing(['type:change', 'Hand-Work']), handLabels: ['hand-work'] });
  assert.ok(reason.includes('`clock.triggers.audit') && reason.includes('`Hand-Work`'), reason);
});

import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { plan } from '../src/cli/plan.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalRun, optionalUntil, optionalWorld } from './optional-config-world.mjs';
import { card } from './verb-consumer.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { closerText, seed } from './admission-world.mjs';
import { ANSWERED, PERMISSIONS, answering, cardOf, issueOf, mainHead, moving, pushLine, ruling } from './answered-escalation-world.mjs';
import { writeFileSync } from 'node:fs';

/** The hand label these tests declare. */
const HAND = 'hand-work';

/** The minimal config, declaring `HAND` as its one hand label. */
const handConfig = () => ({ ...minimalConfig(), handLabels: [HAND] });

/**
 * A world over card 10 in `column` carrying `labels`, with `body` where given, under `settings`,
 * its issue holding no escalation. Each maker and judge the logical agent runs does as `plan` says.
 */
function handWorld(t, { column = 'Ready', labels = ['type:change', HAND], body, settings = handConfig(), plan: acts = { engineer: { pr: true }, reviewer: { findings: true } }, beforeAgent, escalations = [] } = {}) {
  const world = optionalWorld(t, 'minimal', { settings, items: [card(10, column, { labels, ...(body === undefined ? {} : { body }) })], plan: { 10: acts }, ...(beforeAgent === undefined ? {} : { beforeAgent }) });
  const issue = { ...issueOf(10, escalations), labels };
  seedRepositoryAt(world.statePath, { issues: [issue], permissions: PERMISSIONS });
  return Object.assign(world, { number: 10, line: 'rigger-10', issue, roles: (role) => world.agent.runs().filter((run) => run.role === role) });
}

/** The line `rigger plan` printed refusing card 10, or undefined where it printed none. */
const refusalOf = (text) => text.split('\n').find((line) => line.startsWith('  refuse  #10 '));

/** Asserts `line` refuses card 10 for the hand labels `labels` it carries, and, where `alone`, for nothing else. */
function refusedFor(line, labels, what, alone = true) {
  assert.ok(line !== undefined, `${what}: plan reports the card as refused`);
  for (const label of labels) assert.ok(line.includes(`\`${label}\``) && /hand label/.test(line), `${what}: the refusal names the hand label ${label}: ${line}`);
  if (alone) assert.doesNotMatch(line, /acceptance|more than one kind|tier|provider|rigger-10|; and /, `${what}: and no other reason: ${line}`);
}

/** Asserts `world`'s once claimed, moved, labelled, commented on and dispatched nothing for card 10, which stays in `column`. */
async function untouched(world, column, what, before) {
  assert.deepEqual(world.agent.runs().map(({ role }) => role), [], `${what}: no role was dispatched`);
  assert.equal(world.starts.some(({ command }) => command === '/bin/sh'), false, `${what}: no provisioning step was run`);
  const now = await cardOf(world);
  assert.equal(now.column, column, `${what}: the card stays in ${column}`);
  assert.deepEqual(now.labels, before.labels, `${what}: no label was added or removed`);
  assert.deepEqual(now.comments, before.comments, `${what}: no comment was written`);
  assert.equal(world.events().some((event) => event.layer === 'L3' && event.event === 'pull' && event.card === 10), false, `${what}: the card was not claimed`);
}

/** The rows of `### R-SCHED-44 — A card in Ready carrying a hand label`, each as `plan` and `once` answer it. */
const READY_ROWS = [
  { row: 'carries the status label', labels: ['type:change', HAND, 'rigger:status'], planned: (text, what) => assert.equal(refusalOf(text), undefined, `${what}: never reported as refused: ${text}`) },
  { row: 'carries the escalation label', labels: ['type:change', HAND, 'rigger:escalated'], planned: (text, what) => {
    assert.equal(refusalOf(text), undefined, `${what}: never reported as refused: ${text}`);
    assert.match(text, /#10/, `${what}: reported as escalated: ${text}`);
  } },
  { row: 'carries the epic label', labels: ['type:change', HAND, 'type:epic'], settings: { ...handConfig(), epicLabel: 'type:epic' }, planned: (text, what) => assert.equal(refusalOf(text), undefined, `${what}: ${text}`) },
  { row: 'is selected by no kind', labels: [HAND], planned: (text, what) => assert.equal(refusalOf(text), undefined, `${what}: ${text}`) },
  { row: 'is reached by no other row', planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'has no acceptance', body: 'Why this matters, and nothing more.', planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'has an acceptance that only restates its title', body: '## Acceptance\n\n- Card 10\n', planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'is selected by two or more kinds of work', labels: ['type:change', 'type:spec', HAND],
    settings: { ...handConfig(), kinds: { ...minimalConfig().kinds, spec: { select: { labels: ['type:spec'] }, maker: 'engineer', judges: ['reviewer'] } } },
    planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'carries labels selecting different tiers for its maker', labels: ['type:change', 'tier:high', 'tier:low', HAND],
    settings: (() => { const config = handConfig(); config.roles.engineer.labels = { 'tier:high': 'high', 'tier:low': 'standard' }; return config; })(),
    planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'has its line of work on the forge', arrange: (world) => pushLine(world), planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'has a merged pull request from its line of work on the forge', arrange: (world) => {
    const sha = pushLine(world);
    seedRepositoryAt(world.statePath, { issues: [world.issue], permissions: PERMISSIONS, pullRequests: [{ number: 101, head: world.line, sha, base: 'main', diff: '', comments: [], merged: true }] });
  }, planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'is one a pull would not claim, the first out-of-scope row of R-SCHED-29', body: 'Why this matters, and nothing more.', labels: ['type:change', 'type:spec', HAND],
    settings: { ...handConfig(), kinds: { ...minimalConfig().kinds, spec: { select: { labels: ['type:spec'] }, maker: 'engineer', judges: ['reviewer'] } } },
    planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'is in Ready while admission is closed', arrange: (world) => seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText()), planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'is in Ready while admission cannot be read', arrange: (world) => seed(join(world.consumer, '.rigger'), 'stray.json', closerText()), planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
  { row: 'is set aside by a clock-held run', planned: (text, what) => refusedFor(refusalOf(text), [HAND], what) },
];

// proves R-SCHED-44, R-SCHED-45, R-SCHED-46
test('every in-scope row of a card in Ready carrying a hand label holds through plan and once', async (t) => {
  for (const { row, labels, body, settings, arrange, planned } of READY_ROWS) {
    await t.test(row, async (t) => {
      const world = handWorld(t, { labels, body, settings });
      arrange?.(world);
      const before = await cardOf(world);

      const reported = await world.start(plan);
      planned(reported.text, `${row}: plan`);
      await world.start();

      await untouched(world, 'Ready', `${row}: once`, before);
    });
  }
});

// proves R-SCHED-50
test('a card carrying `Hand-Work` under a declared `hand-work` carries a hand label', async (t) => {
  const world = handWorld(t, { labels: ['type:change', 'Hand-Work'] });
  const before = await cardOf(world);

  refusedFor(refusalOf((await world.start(plan)).text), ['Hand-Work'], 'plan');
  await world.start();

  await untouched(world, 'Ready', 'once', before);
});

// proves R-SCHED-51
test('under a config declaring no hand label, plan and once answer a card carrying `hand-work` as at the merge base', async (t) => {
  const world = handWorld(t, { settings: minimalConfig() });

  const reported = await world.start(plan);
  assert.equal(refusalOf(reported.text), undefined, reported.text);
  assert.match(reported.text, /pull/, reported.text);
  await world.start();

  assert.equal(world.roles('engineer').length, 1, 'the maker was dispatched as for any other card');
});

/** The fake forge's writes for card 10: comments, labels and moves. */
function writesFor(world) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  const issue = state.repository.issues.find(({ number }) => number === 10);
  return { moves: state.writes.length, comments: (issue.comments ?? []).length, labels: issue.labels };
}

// proves R-SCHED-44, R-SCHED-47
test('across three pulls of one clock-held run, a card in Ready or in coding carrying a hand label is never claimed, and nothing is written for it', async (t) => {
  for (const column of ['Ready', 'Coding']) {
    await t.test(column, async (t) => {
      const settings = { ...handConfig(), clock: { poll: 1000, triggers: { report: { interval: 60000, anchor: '2026-10-28T08:00Z', catchUp: 'skip', job: 'report' } } } };
      const world = handWorld(t, { column, settings });
      const before = writesFor(world);
      const pulls = () => world.events().filter((event) => event.layer === 'L3' && event.event === 'trigger' && event.trigger === 'pull').length;

      world.start(optionalRun);
      await optionalUntil(() => world.settled() || pulls() >= 1);
      for (let at = 1; at <= 2 && !world.settled(); at += 1) {
        await world.clock.advance(world.clock.now() + 1000);
        await optionalUntil(() => world.settled() || pulls() >= at + 1);
      }
      await world.stop();

      assert.ok(pulls() >= 3, `three pulls ran: ${pulls()}`);
      assert.equal(world.events().some((event) => event.layer === 'L3' && event.event === 'pull' && event.card === 10), false, 'the card was never claimed');
      assert.deepEqual(world.agent.runs(), [], 'nothing was dispatched for it');
      assert.deepEqual(writesFor(world), before, 'no comment, label or move was written for it');
    });
  }
});

// proves R-SCHED-48
test('a card in coding the forge holds nothing for, carrying a hand label, gets no maker, stays in coding and is not escalated', async (t) => {
  const world = handWorld(t, { column: 'Coding' });
  const before = await cardOf(world);

  const answer = await world.start();

  assert.equal(world.roles('engineer').length, 0, answer.text);
  await untouched(world, 'Coding', 'once', before);
});

/** Seeds `world`'s card's line of work with one open pull request, #101, whose reviewer ruled `verdict` at its head. */
function underReview(world, verdict) {
  const sha = pushLine(world);
  seedRepositoryAt(world.statePath, { issues: [world.issue], permissions: PERMISSIONS, pullRequests: [{ number: 101, head: world.line, sha, base: 'main', diff: '', mergeBase: mainHead(world), comments: verdict === undefined ? [] : [ruling(world, { head: sha, verdict })] }] });
  return sha;
}

// proves R-SCHED-48, R-SCHED-49
test('a card in review carrying a hand label whose judges rule that the work needs revision gets no maker, stays in review and is not escalated', async (t) => {
  const world = handWorld(t, { column: 'Review' });
  underReview(world, 'needs revision');
  const before = await cardOf(world);

  const answer = await world.start();

  assert.equal(world.roles('engineer').length, 0, `no maker: ${answer.text}`);
  const now = await cardOf(world);
  assert.equal(now.column, 'Review', answer.text);
  assert.deepEqual(now.labels, before.labels, 'not escalated');
  assert.deepEqual(now.comments, before.comments, 'no comment');
});

/** What `once` did for card 10 in `world`: the roles it dispatched, in order, and the card's column after. */
async function outcomeOf(world, answer) {
  return { roles: world.agent.runs().map(({ role }) => role), column: (await cardOf(world)).column, text: answer.text.replace(/\/[^\s,]*rigger-optional-config-[^\s,]*/g, '<dir>') };
}

// proves R-SCHED-49
test('a card in review with one open pull request, carrying a hand label, has its judges dispatched and its merge answered as for any other card', async (t) => {
  for (const [what, settings, verdict] of [
    ['its judges', handConfig(), undefined],
    ['its merge', (() => { const config = handConfig(); config.kinds.change.judges = ['reviewer']; return config; })(), 'sound'],
  ]) {
    await t.test(what, async (t) => {
      const outcomes = [];
      for (const labels of [['type:change', HAND], ['type:change']]) {
        const world = handWorld(t, { column: 'Review', labels, settings });
        underReview(world, verdict);
        outcomes.push(await outcomeOf(world, await world.start()));
      }
      const [hand, other] = outcomes;
      assert.deepEqual(hand, other, `${what}: the hand-labelled card is answered as the other`);
      if (verdict === undefined) assert.deepEqual(hand.roles, ['reviewer'], 'its judge was dispatched');
    });
  }
});

/** Sets card 10's labels on `world`'s board to `labels`, as a person editing it does. */
function labelled(world, labels) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  state.model.items.find(({ number }) => number === 10).labels = labels;
  state.repository.issues.find(({ number }) => number === 10).labels = labels;
  writeFileSync(world.statePath, JSON.stringify(state));
}

// proves R-SCHED-49
test('a card claimed before the first read that found its hand label runs its attempt to its end, its maker included', async (t) => {
  const world = handWorld(t, { labels: ['type:change'] });
  let added = false;
  answering(world, async (args, forge) => {
    const answer = await forge();
    if (!added && moving(args)) {
      added = true;
      labelled(world, ['type:change', HAND]);
    }
    return answer;
  });

  await world.start();

  assert.equal(added, true, 'the hand label was added once the card was claimed');
  assert.equal(world.roles('engineer').length, 1, 'the running attempt dispatched its maker');
});

// proves R-SCHED-49
test('a card whose hand label a person removed is pulled from Ready at the next read as any other card', async (t) => {
  const world = handWorld(t);

  await world.start();
  assert.equal(world.roles('engineer').length, 0, 'no maker while it carries the hand label');
  labelled(world, ['type:change']);
  await world.start();

  assert.equal(world.roles('engineer').length, 1, 'pulled at the next read once the label is gone');
});

// proves R-SCHED-48
test('an answered card carrying a hand label, whose line of work the forge holds, gets no maker and is not escalated', async (t) => {
  for (const column of ['Ready', 'Coding']) {
    await t.test(column, async (t) => {
      const world = handWorld(t, { column, escalations: [ANSWERED] });
      pushLine(world);
      const before = await cardOf(world);

      await world.start();

      await untouched(world, column, column, before);
    });
  }
});
