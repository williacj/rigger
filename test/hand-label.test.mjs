// ABOUTME: Hand labels (`R-SCHED-44` to `R-SCHED-55`): the config validator's refusals of a hand-label
// declaration, and that Rigger begins no maker's attempt at a card carrying one, through plan, once and run.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import rigger from '../rigger.config.mjs';
import { validate } from '../src/config/validate.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { Session } from 'node:inspector/promises';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { realHost } from '../src/substrate/host.mjs';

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
  for (const [handLabel, fixed, epicLabel = 'type:epic'] of [['RIGGER:Escalated', 'rigger:escalated'], ['Rigger:Status', 'rigger:status'], ['Type:Epic', 'type:epic'], ['TYPE:ÉPIQUE', 'type:épique', 'type:épique']]) {
    const reason = refusal({ ...rigger, epicLabel, handLabels: ['hand-work', handLabel] });
    assert.ok(reason.includes(`\`${handLabel}\``) && reason.includes(`\`${fixed}\``), `${handLabel}: ${reason}`);
  }
});

// proves R-SCHED-54
test('a config in which a kind selects by a hand label, in any letter case, is refused, naming the kind and the label', () => {
  const reason = refusal({ ...rigger, handLabels: ['TYPE:Change'] });
  assert.ok(reason.includes('`kinds.change`') && reason.includes('`TYPE:Change`') && reason.includes('`type:change`'), reason);
  const accented = refusal({ ...rigger, kinds: { ...rigger.kinds, team: { ...rigger.kinds.change, select: { labels: ['type:équipe'] } } }, handLabels: ['TYPE:ÉQUIPE'] });
  assert.ok(accented.includes('`kinds.team`') && accented.includes('`TYPE:ÉQUIPE`') && accented.includes('`type:équipe`'), accented);
  const both = refusal({ ...rigger, kinds: { ...rigger.kinds, change: { ...rigger.kinds.change, select: { labels: ['type:change', 'TYPE:Change'] } } }, handLabels: ['TYPE:CHANGE'] });
  for (const spelling of ['TYPE:CHANGE', 'type:change', 'TYPE:Change']) assert.ok(both.includes(`\`${spelling}\``), `every matching selector is named, ${spelling} among them: ${both}`);
});

// proves R-SCHED-55
test('a config in which a clock trigger\'s card template carries a hand label, in any letter case, is refused, naming the trigger and the label', () => {
  assert.deepEqual(validate({ ...rigger, clock: filing(['type:change']), handLabels: ['hand-work'] }), [], 'the template carries no hand label');
  const reason = refusal({ ...rigger, clock: filing(['type:change', 'Hand-Work']), handLabels: ['hand-work'] });
  assert.ok(reason.includes('`clock.triggers.audit') && reason.includes('`Hand-Work`') && reason.includes('`hand-work`'), reason);
  const accented = refusal({ ...rigger, clock: filing(['type:change', 'ÉQUIPE']), handLabels: ['équipe'] });
  assert.ok(accented.includes('`clock.triggers.audit') && accented.includes('`ÉQUIPE`') && accented.includes('`équipe`'), accented);
  const both = refusal({ ...rigger, clock: filing(['type:change', 'Hand-Work']), handLabels: ['HAND-WORK', 'HaNd-WoRk'] });
  for (const spelling of ['Hand-Work', 'HAND-WORK', 'HaNd-WoRk']) assert.ok(both.includes(`\`${spelling}\``), `every matching hand label is named, ${spelling} among them: ${both}`);
});

// proves R-SCHED-44
test('L2 refuses a Ready card carrying a hand label before it settles a kind, the acceptance form or a role', async (t) => {
  // A matrix: each in-scope Ready row of `R-SCHED-44`'s table, by each verb's facts call and
  // decision, by each of the card's selection steps. V8 counts every call of each step's function,
  // whatever it reads or does with its result, so a cell holds the steps that ran at all.
  const calls = await callCounts(t);
  const matrix = {};
  const expected = {};
  for (const { row, labels, body, settings, arrange, line } of [ONE_HAND_LABEL, ...READY_ROWS.filter(({ row }) => !GOVERNED_ELSEWHERE.has(row))]) {
    const world = handWorld(t, { labels, body, settings: { ...(settings ?? handConfig()), clock: QUIET_CLOCK } });
    // The set-aside row's run pulls again once the card carries its labels: count from there.
    world.onHandLabelled = calls;
    await arrange?.(world);
    const setAside = world.handLabelled === undefined ? undefined : cell(await calls());
    await calls();
    await world.start(plan);
    const planned = cell(await calls());
    await world.start();
    const claimed = cell(await calls());
    if (setAside === undefined) await onePull(world, line);
    const ran = setAside ?? cell(await calls());
    matrix[row] = { plan: planned, once: claimed, run: ran };
    // Each verb's facts call read the card and L2 refused it, but for the set-aside row's run, which never offers the card.
    const decided = { facts: true, steps: [], refused: true };
    expected[row] = { plan: decided, once: decided, run: setAside === undefined ? decided : { facts: false, steps: [], refused: false } };
  }
  assert.deepEqual(matrix, expected, 'no selection step ran for a hand-labelled Ready card, in any row, on any verb\'s path');
});

/** Each selection step of the card's "Selection steps", by the file defining it, beside the hand refusal itself, `handRefused`. */
const STEPS = {
  'src/workflow/next-action.mjs': ['kindOf', 'fromTheForge', 'tierOf', 'providerOf'],
  'src/workflow/form-check.mjs': ['checkAcceptanceForm'],
  'src/workflow/facts.mjs': ['answerReading', 'answerOf'],
};

/**
 * A matrix cell from `counts`, a call count by function name: whether L2's facts call read the
 * card's line of work, the selection steps called, and whether the hand refusal was.
 */
const cell = (counts) => ({ facts: counts.pullRequestsFrom > 0, steps: Object.values(STEPS).flat().filter((name) => counts[name] > 0), refused: counts.handRefused > 0 });

/**
 * Starts V8's precise coverage through an inspector session on this thread, ended after `t`, and
 * answers a function answering the calls of each step's function, of `handRefused` and of
 * `pullRequestsFrom`, which the facts call reads a card's line of work through, since it was last
 * called, by name. Taking precise coverage resets its counts.
 */
async function callCounts(t) {
  const session = new Session();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
  t.after(async () => {
    await session.post('Profiler.stopPreciseCoverage');
    session.disconnect();
  });
  const watched = { ...STEPS, 'src/workflow/next-action.mjs': [...STEPS['src/workflow/next-action.mjs'], 'handRefused'], 'src/workflow/facts.mjs': [...STEPS['src/workflow/facts.mjs'], 'pullRequestsFrom'] };
  return async () => {
    const counts = {};
    for (const script of (await session.post('Profiler.takePreciseCoverage')).result) {
      const file = Object.keys(watched).find((each) => script.url.endsWith(`/${each}`));
      for (const { functionName, ranges } of file === undefined ? [] : script.functions) {
        if (watched[file].includes(functionName)) counts[functionName] = (counts[functionName] ?? 0) + ranges[0].count;
      }
    }
    return counts;
  };
}

import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { plan } from '../src/cli/plan.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalRun, optionalUntil, optionalWorld } from './optional-config-world.mjs';
import { ADMITTED, card } from './verb-consumer.mjs';
import { markerComment } from './fake-repository.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { closerText, seed } from './admission-world.mjs';
import { ANSWERED, PERMISSIONS, answering, cardOf, issueOf, mainHead, moving, pushLine, ruling } from './answered-escalation-world.mjs';
import { writeFileSync } from 'node:fs';

/** The hand label these tests declare. */
const HAND = 'hand-work';

/** The second hand label these tests declare, which a card carries spelled `NEEDS`. */
const PERSON = 'needs-person';
const NEEDS = 'Needs-Person';

/** The minimal config, declaring `HAND` and `PERSON` as hand labels, with a required step its kind selects for every card. */
const handConfig = () => {
  const config = minimalConfig();
  return { ...config, handLabels: [HAND, PERSON], kinds: { change: { ...config.kinds.change, provisioning: ['probe'] } }, provisioning: { probe: { run: 'printf provisioned', required: true } } };
};

/** `labels` and both hand labels, as a card carries them. */
const withHand = (...labels) => [...labels, HAND, NEEDS];

/**
 * A world over card 10 in `column` carrying `labels`, with `body` where given, under `settings`,
 * its issue holding no escalation. Each maker and judge the logical agent runs does as `plan` says.
 */
function handWorld(t, { column = 'Ready', labels = withHand('type:change'), body, settings = handConfig(), plan: acts = { engineer: { pr: true }, reviewer: { findings: true } }, beforeAgent, escalations = [] } = {}) {
  const world = optionalWorld(t, 'minimal', { settings, items: [card(10, column, { labels, ...(body === undefined ? {} : { body }) })], plan: { 10: acts }, ...(beforeAgent === undefined ? {} : { beforeAgent }) });
  const issue = { ...issueOf(10, escalations), labels };
  seedRepositoryAt(world.statePath, { issues: [issue], permissions: PERMISSIONS });
  return Object.assign(world, { number: 10, line: 'rigger-10', issue, roles: (role) => world.agent.runs().filter((run) => run.role === role) });
}

/** The line `rigger plan` printed refusing card 10, or undefined where it printed none. */
const refusalOf = (text) => text.split('\n').find((line) => line.startsWith('  refuse  #10 '));

/** Asserts `text`, what `rigger plan` printed, holds no line for card 10. */
const silent = (text, what) => assert.deepEqual(text.split('\n').filter((line) => /#10\b/.test(line)), [], `${what}: plan reports nothing for the card: ${text}`);

/** Asserts `text`, what `rigger plan` printed, never refuses card 10 and names it only as not Rigger's work, for `reason` (`R-SCHED-149`, row T9). */
const notRiggers = (reason) => (text, what) => assert.deepEqual(text.split('\n').filter((line) => /#10\b/.test(line)), [`  next    #10  no one: not Rigger's work: card #10: ${reason}`], `${what}: plan names the card only as not Rigger's work: ${text}`);

/** Asserts `line` refuses card 10 for the hand labels `labels` it carries, and, where `alone`, for nothing else. */
function refusedFor(line, labels = [HAND, NEEDS], what = '', alone = true) {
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
  assert.equal(claimsOf(world), before.claims ?? 0, `${what}: the card was not claimed`);
  assert.equal(world.state().writes.length, before.writes, `${what}: the board took no write, not even a move and its return`);
}

/** What `untouched` compares: card 10 as the fake forge holds it, its claims so far, and the board's write ledger. */
const snapshotOf = async (world) => ({ ...(await cardOf(world)), claims: claimsOf(world), writes: world.state().writes.length });

/** How many times `world`'s runs have claimed card 10. */
const claimsOf = (world) => world.events().filter((event) => event.layer === 'L3' && event.event === 'pull' && event.card === 10).length;

/** A clock that keeps `rigger run` up, polling each second, whose one trigger never fires in these tests. */
const QUIET_CLOCK = { poll: 1000, triggers: { report: { interval: 60000, anchor: '2099-01-01T00:00Z', catchUp: 'skip', job: 'report' } } };

/** The rows of `### R-SCHED-44 — A card in Ready carrying a hand label`, each as `plan` and `once` answer it. */
const READY_ROWS = [
  { row: 'carries the status label', labels: withHand('type:change', 'rigger:status'), planned: silent },
  { row: 'carries the escalation label', labels: withHand('type:change', 'rigger:escalated'), planned: (text, what) => {
    assert.deepEqual(text.split('\n').filter((line) => /#10\b/.test(line)).map((line) => line.split('  ')[1]), ['escalated #10'], `${what}: reported as escalated alone: ${text}`);
  } },
  { row: 'carries the escalation label, with a merged pull request from its line of work', labels: withHand('type:change', 'rigger:escalated'), arrange: (world) => merged(world), planned: (text, what) => {
    assert.deepEqual(text.split('\n').filter((line) => /#10\b/.test(line)).map((line) => line.split('  ')[1]), ['escalated #10'], `${what}: reported as escalated alone: ${text}`);
  } },
  { row: 'carries the epic label', labels: withHand('type:change', 'type:epic'), settings: { ...handConfig(), epicLabel: 'type:epic' }, planned: notRiggers('the card is an epic') },
  { row: 'is selected by no kind', labels: withHand(), planned: notRiggers('no kind selects the card') },
  { row: 'is reached by no other row', planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'has no acceptance', body: 'Why this matters, and nothing more.', planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'has an acceptance that only restates its title', body: '## Acceptance\n\n- Card 10\n', planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'is selected by two or more kinds of work', labels: withHand('type:change', 'type:spec'),
    settings: { ...handConfig(), kinds: { ...handConfig().kinds, spec: { select: { labels: ['type:spec'] }, maker: 'engineer', judges: ['reviewer'] } } },
    planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'carries labels selecting different tiers for its maker', labels: withHand('type:change', 'tier:high', 'tier:low'),
    settings: (() => { const config = handConfig(); config.roles.engineer.labels = { 'tier:high': 'high', 'tier:low': 'standard' }; return config; })(),
    planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'carries labels selecting different providers for its maker', labels: withHand('type:change', 'maker:codex', 'maker:claude'),
    settings: (() => { const config = handConfig(); config.roles.engineer.providerLabels = { 'maker:codex': 'codex', 'maker:claude': 'claude' }; return config; })(),
    planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'has its line of work on the forge', arrange: (world) => pushLine(world), planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'has a merged pull request from its line of work on the forge', arrange: (world) => merged(world), planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'is one a pull would not claim, the first out-of-scope row of R-SCHED-29', body: 'Why this matters, and nothing more.', labels: withHand('type:change', 'type:spec'),
    settings: { ...handConfig(), kinds: { ...handConfig().kinds, spec: { select: { labels: ['type:spec'] }, maker: 'engineer', judges: ['reviewer'] } } },
    planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'is in Ready while admission is closed', arrange: (world) => seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText()), planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'is in Ready while admission cannot be read', arrange: (world) => seed(join(world.consumer, '.rigger'), 'stray.json', closerText()), planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
  { row: 'is set aside by a clock-held run', labels: ['type:change'], settings: { ...handConfig(), clock: QUIET_CLOCK }, arrange: (world) => setAsideThenLabelled(world), planned: (text, what) => refusedFor(refusalOf(text), [HAND, NEEDS], what) },
];

/**
 * Has a clock-held run claim `world`'s Ready card, whose line of work the forge holds, and set it
 * aside: the escalation that held line earns fails at the forge, so the card stays in Ready. A
 * later pull, while the card still carries no hand label, does not claim it, which only the skip
 * explains. The card then gains both hand labels, the run pulls once more, and it stops.
 */
async function setAsideThenLabelled(world) {
  pushLine(world);
  // The forge refuses the run's first write alone: a run that claimed the card again would then
  // escalate it and go idle, so the row fails on its claim count rather than waits on a busy run.
  let refused = 0;
  answering(world, async (args, forge) => (writing(args) && refused++ === 0 ? { code: 1, stdout: '', stderr: 'gh: HTTP 502 on the write' } : forge()));
  const reads = completedReads(world);
  const claims = () => world.events().filter((event) => event.layer === 'L3' && event.event === 'pull' && event.card === 10).length;
  world.start(optionalRun);
  await optionalUntil(() => world.settled() || world.events().some((event) => event.layer === 'L3' && event.event === 'slot.release' && event.card === 10));
  assert.equal(claims(), 1, 'the run claimed the card once');
  await nextPull(world, reads, () => claims() > 1);
  assert.equal(claims(), 1, 'a later pull skipped the card, which carries no hand label: the run set it aside');
  labelled(world, withHand('type:change'));
  // From here the card is a hand-labelled Ready card, so the table test reads the records from here.
  world.handLabelled = recordsOf(world);
  await world.onHandLabelled?.();
  const labelledReads = reads.count();
  await nextPull(world, reads, () => claims() > 1);
  assert.ok(reads.count() > labelledReads && world.clock.pending() > 0, `the same run completed a pull once the card carried its hand labels: ${reads.count() - labelledReads} board reads`);
  // The run reports the escalation write the forge refused, which set the card aside.
  await world.stop();
  assert.equal(claims(), 1, 'and never claimed it once it carried a hand label');
  assert.equal((await cardOf(world)).column, 'Ready', 'the card stayed in Ready');
}

/** Whether `args`, a `gh` request, writes: a GraphQL mutation, or a REST call with a writing method. */
const writing = (args) => args.some((arg) => /^\s*mutation\b/.test(String(arg)) || /query=mutation/.test(String(arg)))
  || ['POST', 'PATCH', 'PUT', 'DELETE'].some((method) => args.includes(method)) || (args[0] === 'issue' && ['comment', 'edit'].includes(args[1]));

/** A count of the board reads `world`'s fake forge has answered, read through `count()`. */
function completedReads(world) {
  let count = 0;
  answering(world, async (args, forge) => {
    const answer = await forge();
    if (args.some((arg) => String(arg).includes('items(') && String(arg).includes('pageInfo'))) count += 1;
    return answer;
  });
  return { count: () => count };
}

/**
 * Advances `world`'s clock to its next poll, and waits until that pull's board read is answered and
 * the run waits on its clock again, or until `ended()`, where given, says the pull went otherwise.
 */
async function nextPull(world, reads, ended = () => false) {
  await optionalUntil(() => world.settled() || ended() || world.clock.pending() > 0);
  if (ended()) return;
  const before = reads.count();
  await world.clock.advance(world.clock.now() + 1000);
  await optionalUntil(() => world.settled() || ended() || (reads.count() > before && world.clock.pending() > 0));
}

/** Seeds `world`'s card's line of work, with one pull request from it, #101, merged. */
function merged(world) {
  const sha = pushLine(world);
  seedRepositoryAt(world.statePath, { issues: [world.issue], permissions: PERMISSIONS, pullRequests: [{ number: 101, head: world.line, sha, base: 'main', diff: '', comments: [], merged: true }] });
}

// proves R-SCHED-44, R-SCHED-45, R-SCHED-46, R-SCHED-63, R-ESCALATE-10
test('every in-scope row of a card in Ready carrying a hand label holds through plan, once and run', async (t) => {
  for (const { row, labels, body, settings, arrange, planned } of READY_ROWS) {
    await t.test(row, async (t) => {
      // A clock keeps `rigger run` up after `plan` and `once` have answered the same card.
      const world = handWorld(t, { labels, body, settings: { ...(settings ?? handConfig()), clock: QUIET_CLOCK } });
      await arrange?.(world);
      const before = await snapshotOf(world);
      const from = world.handLabelled ?? recordsOf(world);
      if (world.handLabelled !== undefined) unworked(world, from, `${row}: the clock-held run's pulls once the card carried its hand labels`);

      const reported = await world.start(plan);
      planned(reported.text, `${row}: plan`);
      if (!GOVERNED_ELSEWHERE.has(row)) assert.deepEqual(reported.text.split('\n').filter((line) => /#10\b/.test(line)), [HAND_REFUSAL], `${row}: plan reports the card as refused for its hand labels and nothing else`);
      if (GOVERNED_ELSEWHERE.has(row)) {
        await world.start();
        await untouched(world, 'Ready', `${row}: once`, before);
        return;
      }
      unworked(world, from, `${row}: plan`);
      await world.start();
      await untouched(world, 'Ready', `${row}: once`, before);
      unworked(world, from, `${row}: once`);
      // The set-aside row's run is the clock-held run its arrangement drove past the labelling.
      if (world.handLabelled !== undefined) return;
      const pulled = await onePull(world);
      await untouched(world, 'Ready', `${row}: run`, before);
      unworked(world, pulled, `${row}: run`);
    });
  }
});

/** The rows of `READY_ROWS` another row of `R-SCHED-44`'s table governs, which only `plan` and `once` answer here. */
const GOVERNED_ELSEWHERE = new Set(['carries the status label', 'carries the escalation label', 'carries the escalation label, with a merged pull request from its line of work', 'carries the epic label', 'is selected by no kind']);

/** Where `world`'s records stand: how many `gh` requests its fake forge has received, and how many events its runs have recorded. */
const recordsOf = (world) => ({ sent: world.state().sent.length, events: world.events().length });

/** `arg`, one argument of a `gh` request, with no whitespace, so a request is recognised however its query is laid out. */
const unspaced = (arg) => String(arg).replace(/\s+/g, '');

/** Whether `args`, a `gh` request, reads card 10's issue timeline. */
const readsTimeline = (args) => args.some((arg) => unspaced(arg).includes('issue(number:10){timelineItems('));

/**
 * Asserts that since `from`, as `recordsOf` answered it, `world`'s fake forge received no read of
 * card 10's issue timeline and no write at all, so nothing moved, labelled or commented on the
 * card, and that its event record holds no step or role dispatched, and no escalation, for card 10.
 */
function unworked(world, from, what) {
  const sent = world.state().sent.slice(from.sent);
  assert.deepEqual(sent.filter(readsTimeline), [], `${what}: no read of the card's issue timeline`);
  assert.deepEqual(sent.filter(writing), [], `${what}: the forge received no request that moves, labels or comments on anything`);
  const events = world.events().slice(from.events).filter((event) => event.card === 10);
  assert.deepEqual(events.filter((event) => ['dispatch', 'dispatch.start'].includes(event.event)), [], `${what}: the event record shows no step or role started for the card`);
  assert.deepEqual(events.filter((event) => /escalat/.test(event.event)), [], `${what}: the event record holds no escalation of the card`);
}

/** Whether `args`, a `gh` request, reads the pull requests from card 10's line of work, as L2's facts call does. */
const readsLine = (args) => args.some((arg) => unspaced(arg).includes('pullRequests(headRefName:"rigger-10"'));

/** `rigger plan`'s whole line for card 10 carrying both hand labels, as `R-SCHED-46` words it: the card, each hand label, and why. */
const HAND_REFUSAL = `  refuse  #10  it carries the hand labels \`${HAND}\`, \`${NEEDS}\`, which mark work a person does`;

/** The order matrix's ordinary card carrying one hand label, beside the rows of `READY_ROWS`, whose cards carry both, and `rigger plan`'s whole line for it. */
const ONE_HAND_LABEL = { row: 'is reached by no other row, and carries one hand label', labels: ['type:change', HAND], line: `  refuse  #10  it carries the hand label \`${HAND}\`, which marks work a person does` };

/**
 * Runs `rigger run` over `world` until its first pull has read the board and the run waits on its
 * clock again, then stops it, and answers where `world`'s records stood when it started. It asserts
 * that this run, and not an earlier verb, completed that pull, reached L2's facts call for card 10
 * and reported it refused as `line` says.
 */
async function onePull(world, line = HAND_REFUSAL) {
  const from = recordsOf(world);
  const wrote = world.written.length;
  const reads = completedReads(world);
  let ended = false;
  world.start(optionalRun).finally(() => { ended = true; });
  await optionalUntil(() => ended || (reads.count() >= 1 && world.clock.pending() > 0));
  assert.equal(ended, false, 'the run was still up after its first pull');
  await world.stop();
  assert.equal(world.failure(), undefined, 'the run failed nothing');
  const said = world.written.slice(wrote).join('\n').split('\n');
  assert.ok(said.includes(line), `this run decided the card, and reported it refused for its hand labels: ${said.join(' | ')}`);
  assert.ok(reads.count() >= 1, `this run completed a board read before it stopped: ${reads.count()}`);
  assert.ok(world.state().sent.slice(from.sent).some(readsLine), 'and its pull read the forge facts of the card\'s line of work');
  return from;
}

// proves R-SCHED-50
test('a card carrying `Hand-Work` under a declared `hand-work` carries a hand label', async (t) => {
  const world = handWorld(t, { labels: ['type:change', 'Hand-Work'] });
  const before = await snapshotOf(world);

  refusedFor(refusalOf((await world.start(plan)).text), ['Hand-Work'], 'plan');
  await world.start();

  await untouched(world, 'Ready', 'once', before);
});

// proves R-SCHED-50
test('a card carrying `équipe` under a declared `Équipe` carries a hand label', async (t) => {
  const world = handWorld(t, { labels: ['type:change', 'équipe'], settings: { ...handConfig(), handLabels: ['Équipe'] } });
  const before = await snapshotOf(world);

  refusedFor(refusalOf((await world.start(plan)).text), ['équipe'], 'plan');
  await world.start();

  await untouched(world, 'Ready', 'once', before);
});

test('under the same config, a card carrying no hand label runs its selected provisioning step and its maker', async (t) => {
  const world = handWorld(t, { labels: ['type:change'] });

  await world.start();

  assert.ok(world.starts.some(({ command }) => command === '/bin/sh'), 'the step the table\'s cards would run was run');
  assert.equal(world.roles('engineer').length, 1, 'and the maker after it');
});

// proves R-SCHED-51
test('under a config declaring no hand label, four cards carrying `hand-work`, one per column, are answered as at the merge base', async (t) => {
  for (const [column, arrange, outcome] of [
    ['Ready', () => {}, (world, reported) => {
      assert.match(reported, /^ {2}pull {4}#10 {2}change$/m, `plan prints the card's pull line: ${reported}`);
      assert.equal(world.roles('engineer').length, 1, 'once dispatches its maker');
    }],
    ['Coding', () => {}, (world, reported) => {
      assert.match(reported, /^ {2}pull {4}#10 {2}change {2}\(redo\)$/m, `plan prints the card's pull line: ${reported}`);
      assert.equal(world.roles('engineer').length, 1, 'once begins its maker\'s attempt');
    }],
    ['Review', (world) => underReview(world), (world, reported) => {
      assert.match(reported, /^ {2}pull {4}#10 {2}change {2}judges reviewer$/m, `plan prints the card's judges: ${reported}`);
      assert.deepEqual(world.agent.runs().map(({ role }) => role), ['reviewer'], 'once dispatches its judges');
    }],
    ['Owner', (world) => ownerSound(world), (world, reported) => {
      // The line the merge base prints for this card, its head hash the fixture's own.
      const { sha } = world.state().repository.pullRequests.find(({ number }) => number === 101);
      assert.deepEqual(reported.split('\n').filter((line) => /#10\b/.test(line)), [`  pull    #10  merge pull request #101 at ${sha}  (redo)`], `plan prints the card's merge of #101 alone: ${reported}`);
      assert.equal(world.state().repository.pullRequests.find(({ number }) => number === 101).merged, true, 'once merges its pull request');
    }],
  ]) {
    await t.test(column, async (t) => {
      const world = handWorld(t, { column, settings: minimalConfig() });
      arrange(world);

      const reported = (await world.start(plan)).text;
      assert.equal(refusalOf(reported), undefined, reported);
      await world.start();

      outcome(world, reported);
    });
  }
});

/** Seeds `world`'s card's open pull request #101, mergeable, with the reviewer's sound marker and the owner's sound marker at its head. */
function ownerSound(world) {
  const sha = pushLine(world);
  const owner = markerComment({ card: world.number, pull: 101, head: sha, body: ADMITTED, role: 'owner', verdict: 'sound', items: ['met'] });
  seedRepositoryAt(world.statePath, { issues: [world.issue], permissions: PERMISSIONS, mergeable: { 101: 'MERGEABLE' }, pullRequests: [{ number: 101, head: world.line, sha, base: 'main', diff: '', mergeBase: mainHead(world), comments: [ruling(world, { head: sha, verdict: 'sound' }), owner] }] });
}

/** Every request `world`'s fake forge received that writes: a GraphQL mutation, or a REST call with a writing method. */
const forgeWrites = (world) => world.state().sent.filter(writing);

/** The fake forge's writes for card 10: comments, labels and moves. */
function writesFor(world) {
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  const issue = state.repository.issues.find(({ number }) => number === 10);
  return { moves: state.writes.length, comments: (issue.comments ?? []).length, labels: issue.labels };
}

// proves R-SCHED-44, R-SCHED-47
test('across three pulls of one clock-held run, a card in Ready, in coding or in review carrying a hand label is never claimed, and nothing is written for it', async (t) => {
  for (const column of ['Ready', 'Coding', 'Review']) {
    await t.test(column, async (t) => {
      const settings = { ...handConfig(), clock: QUIET_CLOCK };
      const world = handWorld(t, { column, settings });
      // The Review card's judges ruled that its work needs revision, with rounds left.
      if (column === 'Review') underReview(world, 'needs revision');
      const before = writesFor(world);
      const reads = completedReads(world);

      world.start(optionalRun);
      await optionalUntil(() => world.settled() || (reads.count() >= 1 && world.clock.pending() > 0));
      await nextPull(world, reads);
      await nextPull(world, reads);
      const ended = await world.stop();

      assert.equal(world.failure(), undefined, 'the run failed nothing');
      assert.equal(ended.code, 0, ended.text);
      assert.equal(reads.count(), 3, `three pulls read the board and completed: ${reads.count()}`);
      assert.deepEqual(forgeWrites(world), [], 'the run sent the forge no write at all');
      assert.equal(world.events().some((event) => event.layer === 'L3' && event.event === 'pull' && event.card === 10), false, 'the card was never claimed');
      assert.deepEqual(world.agent.runs(), [], 'nothing was dispatched for it');
      assert.deepEqual(writesFor(world), before, 'no comment, label or move was written for it');
    });
  }
});

// proves R-SCHED-48
test('a card in coding the forge holds nothing for, carrying a hand label, gets no maker, stays in coding and is not escalated', async (t) => {
  const world = handWorld(t, { column: 'Coding' });
  const before = await snapshotOf(world);

  refusedFor(refusalOf((await world.start(plan)).text), [HAND, NEEDS], 'plan');

  const answer = await world.start();

  assert.equal(world.roles('engineer').length, 0, answer.text);
  assert.ok(answer.text.includes(`\`${HAND}\``) && answer.text.includes(`\`${NEEDS}\``) && /hand label/.test(answer.text), `the refusal names both hand labels: ${answer.text}`);
  await untouched(world, 'Coding', 'once', before);
});

/** Seeds `world`'s card's line of work with one open pull request, #101, whose reviewer ruled `verdict` at its head. */
function underReview(world, verdict, mergeable) {
  const sha = pushLine(world);
  seedRepositoryAt(world.statePath, { issues: [world.issue], permissions: PERMISSIONS, ...(mergeable === undefined ? {} : { mergeable: { 101: mergeable } }), pullRequests: [{ number: 101, head: world.line, sha, base: 'main', diff: '', mergeBase: mainHead(world), comments: verdict === undefined ? [] : [ruling(world, { head: sha, verdict })] }] });
  return sha;
}

// proves R-SCHED-48, R-SCHED-49
test('a card in review carrying a hand label whose judges rule that the work needs revision, with rounds remaining, gets no maker, stays in review and is not escalated', async (t) => {
  const world = handWorld(t, { column: 'Review' });
  underReview(world, 'needs revision');
  const before = await snapshotOf(world);

  refusedFor(refusalOf((await world.start(plan)).text), [HAND, NEEDS], 'plan');

  const answer = await world.start();

  assert.equal(world.roles('engineer').length, 0, `no maker: ${answer.text}`);
  assert.ok(answer.text.includes(`\`${HAND}\``) && /hand label/.test(answer.text), `the refusal names the hand label: ${answer.text}`);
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
    const mergeable = verdict === 'sound' ? 'MERGEABLE' : undefined;
    await t.test(what, async (t) => {
      const outcomes = [];
      for (const labels of [['type:change', HAND], ['type:change']]) {
        const world = handWorld(t, { column: 'Review', labels, settings });
        underReview(world, verdict, mergeable);
        outcomes.push({ ...(await outcomeOf(world, await world.start())), merged: world.state().repository.pullRequests.find(({ number }) => number === 101).merged === true });
      }
      const [hand, other] = outcomes;
      assert.deepEqual(hand, other, `${what}: the hand-labelled card is answered as the other`);
      if (verdict === undefined) assert.deepEqual(hand.roles, ['reviewer'], 'its judge was dispatched');
      else assert.equal(hand.merged, true, `its pull request was merged at a green gate: ${hand.text}`);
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
test('a card claimed before the first read that found its hand label runs its attempt to its end, its step and its maker included', async (t) => {
  let world;
  world = optionalWorld(t, 'minimal', { settings: handConfig(), items: [card(10, 'Ready', { labels: ['type:change'] }), card(11, 'Ready', { labels: ['type:change'] })],
    plan: { 10: { engineer: { pr: true }, reviewer: { findings: true } }, 11: { engineer: { pr: true }, reviewer: { findings: true } } } });
  seedRepositoryAt(world.statePath, { issues: [{ ...issueOf(10, []), labels: ['type:change'] }, { ...issueOf(11, []), labels: ['type:change'] }], permissions: PERMISSIONS });
  Object.assign(world, { number: 10, line: 'rigger-10' });
  const reads = completedReads(world);
  let readWhileStepRan = false;

  const running = world.start(optionalRun, { stopAtDrain: true });
  // Card 10's selected step holds until a board read, begun when card 11 frees its slot, has been
  // answered with card 10 carrying a hand label: the claimed attempt still has its maker to start.
  holdingStep(world, 10, async () => {
    labelled(world, ['type:change', HAND]);
    const before = reads.count();
    await optionalUntil(() => reads.count() > before);
    readWhileStepRan = true;
  });
  await running;

  assert.equal(readWhileStepRan, true, 'a board read finding the hand label was answered while card 10\'s step ran');
  const steps = world.events().filter((event) => event.layer === 'L3' && event.event === 'dispatch' && event.card === 10 && event.step === 'probe' && event.attempt === 1 && event.role === undefined);
  assert.equal(steps.length, 1, 'the attempt dispatched its selected step');
  const makers = world.agent.runs().filter(({ role, card: number }) => role === 'engineer' && number === 10);
  assert.equal(makers.length, 1, 'and its maker after the step');
  const now = await cardOf(world);
  assert.equal(now.pulls.filter(({ merged, closed }) => !merged && !closed).length, 1, 'its maker\'s pull request is open');
  // Its judges then rule as for any other card outside Ready, which moves it on to the owner.
  assert.ok(['Review', 'Owner'].includes(now.column), `and the attempt settled, moving the card on from coding: ${now.column}`);
});

/**
 * Holds the first provisioning step `world`'s running verb starts in card `number`'s workspace until
 * `release()` resolves, by wrapping the host spawn the verb runs under while it runs. The held step
 * then starts as the world's host starts it, its output and exit handed on unchanged.
 */
function holdingStep(world, number, release) {
  const spawn = realHost.spawn;
  let first = true;
  Object.defineProperty(realHost, 'spawn', { configurable: true, value: (command, args, options) => {
    if (!first || command !== '/bin/sh' || !String(options.cwd).includes(world.topic(number))) return spawn(command, args, options);
    first = false;
    const held = Object.assign(new EventEmitter(), { pid: 899999999, exitCode: null, signalCode: null, stdout: new PassThrough(), stderr: new PassThrough(), stdin: new EventEmitter() });
    release().then(() => {
      const child = spawn(command, args, options);
      child.stdout.pipe(held.stdout);
      child.stderr.pipe(held.stderr);
      child.on('exit', (code, signal) => Object.assign(held, { exitCode: code, signalCode: signal }).emit('exit', code, signal));
    });
    return held;
  } });
}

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
      const before = await snapshotOf(world);

      await world.start();

      await untouched(world, column, column, before);
    });
  }
});

// proves R-SCHED-49, R-LOOP-9
test('a card in review carrying a hand label whose judges rule that the work needs revision with its rounds spent is escalated as ambiguous, as any other card', async (t) => {
  const settings = handConfig();
  settings.kinds.change.rounds = 1;
  const world = handWorld(t, { column: 'Review', settings });
  underReview(world, 'needs revision');

  const answer = await world.start();

  assert.equal(world.roles('engineer').length, 0, answer.text);
  const card = await cardOf(world);
  assert.ok(card.labels.includes('rigger:escalated'), `escalated: ${answer.text}`);
  assert.match(card.comments.at(-1), /^Rigger escalates card #10 to the owner \(ambiguous\)\./, answer.text);
});

// proves R-SCHED-49
test('a card in review carrying a hand label whose pull request someone else merged moves to Done, as any other card', async (t) => {
  const world = handWorld(t, { column: 'Review' });
  merged(world);

  const answer = await world.start();

  assert.equal((await cardOf(world)).column, 'Done', answer.text);
});
