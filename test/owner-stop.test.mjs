// ABOUTME: Proves an owner's verdict against a pull request stops its merge where the card's kind
// names no owner judge: the gate rule and the engine's pull over the fake forge, row by row of card
// #2009's table. `test/gate-check.test.mjs` holds the gate check's rows.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { plan } from '../src/cli/plan.mjs';
import { run } from '../src/cli/run.mjs';
import { acceptanceItems } from '../src/workflow/form-check.mjs';
import { gateAnswer } from '../src/workflow/gate.mjs';
import { acceptanceDigest } from '../src/workflow/marker.mjs';
import { ANSWERED, ESCALATED, PERMISSIONS, answeredWorld, answering, cardOf, commentOnPull, issueOf, mainHead, pushLine } from './answered-escalation-world.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { optionalWorld } from './optional-config-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { ADMITTED, card } from './verb-consumer.mjs';

const HEAD = '6'.repeat(40);
const OLD = '9'.repeat(40);
/** An acceptance the card held before: not `ADMITTED`. */
const EARLIER = '## Acceptance\n\n- The widget turns red when pressed.\n';
const TO_SOUND = 'Keep the user files.';
/** The owner's own correction, so no agent's ruling stands in for it. */
const OWNER_TO_SOUND = 'Restore the dropped log line.';
const REASON = 'The card asks for two verbs.';

/** What an agent or the owner rules, in the marker fields `markerComment` takes; `none` writes no marker. */
const RULINGS = {
  none: null,
  sound: {},
  critical: { verdict: 'critical', unmet: true, toSound: TO_SOUND },
  revision: { verdict: 'needs revision', unmet: true, toSound: TO_SOUND },
  insufficient: { coverage: 'insufficient', coverageReason: REASON },
  unreadable: { coverage: 'insufficient' },
  provider: { provider: 'claude' },
  edited: {},
};

/**
 * The comments holding the reviewer's ruling `reviewer` and the owner's `owner` on card `card`'s
 * pull request `pull` at `head`, against `body`, an edited one carrying `lastEditedAt`. The owner's
 * marker is at an earlier head or acceptance where `at` names one.
 */
function commentsFor({ card = 10, pull = 101, head = HEAD, body = ADMITTED, reviewer = 'sound', owner = 'none', at }) {
  const ruled = (role, name, extra = {}) => {
    if (RULINGS[name] === null) return [];
    const { unmet = false, ...ruling } = RULINGS[name];
    // A ruling against the work holds its first item unmet, of as many items as the body has.
    const items = acceptanceItems(extra.body ?? body).map((_, item) => (unmet && item === 0 ? 'unmet' : 'met'));
    const own = role === 'owner' && ruling.toSound !== undefined ? { toSound: OWNER_TO_SOUND } : {};
    const made = markerComment({ card, pull, head, body, role, items, ...ruling, ...own, ...extra });
    return [name === 'edited' ? { ...made, lastEditedAt: '2026-10-02T11:00:00Z' } : made];
  };
  const earlier = at === 'head' ? { head: OLD } : at === 'acceptance' ? { body: EARLIER } : {};
  return [...ruled('reviewer', reviewer), ...ruled('owner', owner, earlier)];
}

/** The gate rule's answer on those rulings, its one check passed, for a kind naming the reviewer alone. */
const gate = (rulings) => gateAnswer({
  comments: commentsFor(rulings).map(({ body, createdAt, lastEditedAt }, at) => ({ body, createdAt, id: `IC_${at}`, author: 'williacj', permission: 'admin', edited: lastEditedAt !== undefined })),
  card: 10, pull: 101, head: HEAD, digest: acceptanceDigest(ADMITTED), count: 1,
  judges: [{ role: 'reviewer', provider: 'claude' }], checks: { check: { state: 'passed', creator: null } },
});

/** A refusing answer: each judge it refuses for, with the facts its reason names, in whatever words. */
const refused = (...refusals) => ({ admit: false, refusals: refusals.map(([judge, ...facts]) => ({ judge, facts })) });
const ADMIT = { admit: true };
const REVIEWER_REVISION = ['reviewer', /needs.revision/];
const REVIEWER_UNMARKED = ['reviewer', /no marker|absent/];
const OWNER_CRITICAL = ['owner', /critical/];
const OWNER_REVISION = ['owner', /needs.revision/];

/** Each row of "The cases": the rulings and what the gate answers. */
const GATE_ROWS = [
  ['S1', { reviewer: 'sound' }, ADMIT],
  ['S1', { reviewer: 'revision' }, refused(REVIEWER_REVISION)],
  ['S1', { reviewer: 'none' }, refused(REVIEWER_UNMARKED)],
  ['S2', { reviewer: 'sound', owner: 'sound' }, ADMIT],
  ['S2', { reviewer: 'revision', owner: 'sound' }, refused(REVIEWER_REVISION)],
  ['S2', { reviewer: 'none', owner: 'sound' }, refused(REVIEWER_UNMARKED)],
  ['S3', { reviewer: 'sound', owner: 'critical' }, refused(OWNER_CRITICAL)],
  ['S3', { reviewer: 'revision', owner: 'critical' }, refused(REVIEWER_REVISION, OWNER_CRITICAL)],
  ['S3', { reviewer: 'none', owner: 'critical' }, refused(REVIEWER_UNMARKED, OWNER_CRITICAL)],
  ['S3a', { reviewer: 'sound', owner: 'critical' }, refused(OWNER_CRITICAL)],
  ['S4', { reviewer: 'sound', owner: 'revision' }, refused(OWNER_REVISION)],
  ['S4a', { reviewer: 'sound', owner: 'revision' }, refused(OWNER_REVISION)],
  ['S5', { reviewer: 'revision', owner: 'revision' }, refused(REVIEWER_REVISION, OWNER_REVISION)],
  ['S5a', { reviewer: 'revision', owner: 'revision' }, refused(REVIEWER_REVISION, OWNER_REVISION)],
  ['S5b', { reviewer: 'insufficient', owner: 'revision' }, refused(['reviewer', /coverage/, REASON], OWNER_REVISION)],
  ['S6', { reviewer: 'none', owner: 'revision' }, refused(REVIEWER_UNMARKED, OWNER_REVISION)],
  ['S7', { reviewer: 'sound', owner: 'insufficient' }, refused(['owner', /coverage/, REASON])],
  ['S8 edited', { reviewer: 'sound', owner: 'edited' }, refused(['owner', /edited/])],
  ['S8 unreadable', { reviewer: 'sound', owner: 'unreadable' }, refused(['owner', /unreadable/, /coverageReason/])],
  ['S8 provider', { reviewer: 'sound', owner: 'provider' }, refused(['owner', /provider/, /claude/])],
  ...['head', 'acceptance'].flatMap((at) => ['critical', 'revision'].map((owner) => [`S9 ${owner} at an earlier ${at}`, { reviewer: 'sound', owner, at }, ADMIT])),
];

// proves R-GATE-134
test('owner stop, gate rule: a kind naming no owner is refused by the owner\'s governing verdict that is not sound, row by row', () => {
  // Which refusal comes first is no behaviour, so each answer's refusals are compared by judge.
  const byJudge = (refusals = []) => refusals.toSorted((one, other) => one.judge.localeCompare(other.judge));
  for (const [row, rulings, expected] of GATE_ROWS) {
    const answer = gate(rulings);
    const said = `${row}: ${JSON.stringify(rulings)}: ${JSON.stringify(answer)}`;
    assert.equal(answer.admit, expected.admit, said);
    const [given, wanted] = [byJudge(answer.refusals), byJudge(expected.refusals)];
    assert.deepEqual(given.map(({ judge }) => judge), wanted.map(({ judge }) => judge), said);
    for (const [at, { facts }] of wanted.entries()) {
      for (const fact of facts) assert.match(given[at].reason, new RegExp(fact), said);
    }
  }
});

// The engine's pull.

/** The minimal config, its `change` kind judged by the reviewer alone, with `rounds` where given. */
function reviewerAlone(rounds) {
  const settings = minimalConfig();
  settings.kinds.change = { ...settings.kinds.change, judges: ['reviewer'], ...(rounds === undefined ? {} : { rounds }) };
  return settings;
}

/**
 * One `once` over a Review card whose line of work the forge holds, its pull request #101 mergeable
 * and holding those rulings, its issue holding an answered escalation where `answered`.
 */
async function pulled(t, { settings = reviewerAlone(), answered = false, ...rulings }) {
  const world = answeredWorld(t, { column: 'Review', settings, issue: issueOf(10, answered ? [ANSWERED] : []),
    plan: { engineer: { push: true }, reviewer: { findings: true } } });
  const head = pushLine(world);
  world.seed({ mergeable: { 101: 'MERGEABLE' }, rules: { main: [] },
    pullRequests: [{ number: 101, head: world.line, sha: head, mergeBase: mainHead(world), comments: commentsFor({ head, ...rulings }) }] });
  await world.start();
  const card = await cardOf(world);
  const merged = world.state().repository.pullRequests.find(({ number }) => number === 101).merged === true;
  return { world, card, head, merged, first: world.requests[0], said: world.written.join('') };
}

/** The bodies of the comments on pull request #101. */
const onPull = (ran) => ran.world.state().repository.pullRequests.find(({ number }) => number === 101).comments.map(({ body }) => body);

/** The escalations Rigger posted on the card's issue after the pull, each comment naming its category. */
const escalations = (ran) => ran.card.comments.filter((body) => body.startsWith('Rigger escalates'));

function assertMerged(ran, row) {
  assert.equal(ran.merged, true, `${row}: ${ran.said}`);
  assert.deepEqual(ran.world.requests, [], `${row}: nobody is dispatched`);
}

/** Matches a text giving `role`'s verdict as `verdict`, however the two are punctuated. */
const rules = (role, verdict) => new RegExp(`\\b${role}\\b\\W+(?:verdict\\W+)?(?:${verdict})`);

/** The maker is the first dispatched, and its prompt holds each of `rulings`, a role and its verdict, with what that role said would make the work sound. */
function assertContinued(ran, row, rulings) {
  assert.equal(ran.merged, false, row);
  assert.equal(ran.first?.role, 'engineer', `${row}: ${ran.said}`);
  for (const [role, verdict] of rulings) {
    assert.match(ran.first.input, rules(role, verdict), row);
    assert.ok(ran.first.input.includes(role === 'owner' ? OWNER_TO_SOUND : TO_SOUND), `${row}: ${role}'s correction: ${ran.first.input}`);
  }
}

// proves R-LOOP-51
test('owner stop, pull, rows S1, S2 and S9: no owner marker, a sound one or one at an earlier head or acceptance merges as today', async (t) => {
  for (const [row, rulings] of [['S1', {}], ['S2', { owner: 'sound' }],
    ['S9 head', { owner: 'critical', at: 'head' }], ['S9 acceptance', { owner: 'revision', at: 'acceptance' }]]) {
    assertMerged(await pulled(t, rulings), row);
  }
});

// proves R-LOOP-51
test('owner stop, pull, rows S1 and S2 with an agent needing revision: the maker continues given the agent\'s verdict, and no owner\'s', async (t) => {
  for (const [row, owner] of [['S1', 'none'], ['S2', 'sound']]) {
    const ran = await pulled(t, { reviewer: 'revision', owner });
    assertContinued(ran, row, [['reviewer', 'needs revision']]);
    assert.doesNotMatch(ran.first.input, rules('owner', 'sound|needs.revision|critical'), row);
  }
});

// proves R-LOOP-51
test('owner stop, pull, row S3: an owner\'s critical verdict escalates the card as critical, naming it, and dispatches nobody', async (t) => {
  for (const reviewer of ['sound', 'revision', 'none']) {
    const ran = await pulled(t, { reviewer, owner: 'critical' });
    assert.equal(ran.merged, false, reviewer);
    assert.deepEqual(ran.world.requests, [], reviewer);
    assert.ok(ran.card.labels.includes(ESCALATED), `${reviewer}: ${ran.said}`);
    const [escalation, ...rest] = escalations(ran);
    assert.deepEqual(rest, []);
    assert.match(escalation, /critical/);
    assert.ok(escalation.includes(OWNER_TO_SOUND), escalation);
  }
});

// proves R-LOOP-51
test('owner stop, pull, rows S3a, S4 and S4a: the maker continues given the owner\'s verdict, whatever rounds are spent', async (t) => {
  for (const [row, setup, verdict] of [
    ['S3a', { owner: 'critical', answered: true }, 'critical'],
    ['S4', { owner: 'revision' }, 'needs revision'],
    ['S4a', { owner: 'revision', settings: reviewerAlone(1) }, 'needs revision'],
  ]) {
    const ran = await pulled(t, setup);
    assertContinued(ran, row, [['owner', verdict]]);
    // S3a's issue holds the escalation the owner answered; the pull posts no other.
    assert.equal(escalations(ran).length, setup.answered ? 1 : 0, `${row}: ${escalations(ran)}`);
  }
});

// proves R-LOOP-51
test('owner stop, pull, row S5: the maker continues given both the agent\'s verdict and the owner\'s', async (t) => {
  assertContinued(await pulled(t, { reviewer: 'revision', owner: 'revision' }), 'S5', [['reviewer', 'needs revision'], ['owner', 'needs revision']]);
});

// proves R-LOOP-51
test('owner stop, pull, row S5a: with the rounds spent the card escalates as ambiguous, as today', async (t) => {
  const ran = await pulled(t, { reviewer: 'revision', owner: 'revision', settings: reviewerAlone(1) });
  assert.equal(ran.merged, false);
  assert.deepEqual(ran.world.requests, []);
  const [escalation] = escalations(ran);
  assert.match(escalation, /ambiguous/);
  assert.match(escalation, /\brounds?\b/);
});

// proves R-LOOP-51
test('owner stop, pull, rows S5b and S7: insufficient coverage, an agent\'s or the owner\'s, returns the acceptance to its author', async (t) => {
  for (const [row, rulings, role] of [['S5b', { reviewer: 'insufficient', owner: 'revision' }, 'reviewer'], ['S7', { owner: 'insufficient' }, 'owner']]) {
    const ran = await pulled(t, rulings);
    assert.equal(ran.merged, false, row);
    assert.deepEqual(ran.world.requests, [], row);
    const returns = (bodies) => bodies.filter((body) => [role, REASON, 'return', 'acceptance'].every((fact) => body.includes(fact)));
    assert.equal(returns(onPull(ran)).length, 1, `${row}: ${ran.said}`);
    assert.equal(returns(ran.card.comments).length, 1, `${row}: ${ran.said}`);
  }
});

// proves R-LOOP-51
test('owner stop, pull, row S6: the owed judge is dispatched first, and nothing merges or continues before it', async (t) => {
  const ran = await pulled(t, { reviewer: 'none', owner: 'revision' });
  assert.equal(ran.merged, false);
  assert.equal(ran.first?.role, 'judge', ran.said);
});

// proves R-LOOP-51
test('owner stop, pull, row S8: an owner\'s marker edited, unreadable or naming a provider leaves the card waiting, naming which', async (t) => {
  for (const [owner, facts] of [['edited', [/edited/]], ['unreadable', [/unreadable/, /coverageReason/]], ['provider', [/provider/, /claude/]]]) {
    const ran = await pulled(t, { owner });
    assert.equal(ran.merged, false, owner);
    assert.deepEqual(ran.world.requests, [], owner);
    assert.equal(ran.card.column, 'Review', owner);
    assert.deepEqual(escalations(ran), [], owner);
    // `plan` says who acts next on a card the pull leaves waiting (`R-SCHED-149`).
    const planned = await ran.world.start(plan);
    const next = planned.text.split('\n').find((line) => /\bnext\s+#10\b/.test(line)) ?? '';
    // Who acts next is the owner, and the line names the pull request, its head and the marker's fault.
    for (const fact of [/#10\s+[^:]*\bowner\b[^:]*:/, /#101\b/, new RegExp(ran.head), /marker/, ...facts]) assert.match(next, fact, `${owner}: ${planned.text}`);
  }
});

// proves R-LOOP-51
test('owner stop, merge turn: an owner\'s critical verdict posted while a sound card waits its turn keeps it from merging', async (t) => {
  const settings = { ...reviewerAlone(), concurrency: 2 };
  const world = optionalWorld(t, 'minimal', { settings, items: [card(10, 'Review'), card(20, 'Review')], plan: {} });
  const pulls = [[10, 101], [20, 201]].map(([number, pull]) => {
    const head = String(number).padStart(40, 'a');
    return { number: pull, head: `rigger-${number}`, sha: head, mergeBase: HEAD, comments: commentsFor({ card: number, pull, head }) };
  });
  seedRepositoryAt(world.statePath, { permissions: PERMISSIONS, issues: [10, 20].map((number) => ({ number, title: `Card ${number}`, body: ADMITTED, labels: ['type:change'] })),
    mergeable: { 101: 'MERGEABLE', 201: 'MERGEABLE' }, rules: { main: [] }, branches: ['rigger-10', 'rigger-20'], pullRequests: pulls });
  const merges = [];
  // The first merge call stands for card 20's wait: the owner's verdict lands while its merge queues behind it.
  answering(world, async (args, forge) => {
    const merging = /^repos\/[^/]+\/[^/]+\/pulls\/(\d+)\/merge$/.exec(args[1] ?? '');
    if (merging === null) return forge();
    merges.push(Number(merging[1]));
    const answer = await forge();
    commentOnPull(world, 201, [{ ...markerComment({ card: 20, pull: 201, head: pulls[1].sha, body: ADMITTED, role: 'owner', createdAt: '2026-10-01T12:00:00Z', verdict: 'critical', items: ['unmet'], toSound: OWNER_TO_SOUND }), author: { login: 'williacj' } }]);
    return answer;
  });

  await world.start(run, { stopAtDrain: true });

  assert.deepEqual(merges, [101]);
  const end = world.events().find(({ event, card: number }) => event === 'merge.end' && number === 20);
  assert.deepEqual({ outcome: end?.outcome, action: end?.action }, { outcome: 'not merged', action: 'escalate' });
});

// proves R-LOOP-11
test('owner stop, owner-judged kind: a Review card whose agent judges are all sound moves to the owner\'s column, whatever the owner\'s marker rules', async (t) => {
  for (const owner of ['none', 'sound', 'critical', 'revision', 'unreadable']) {
    const ran = await pulled(t, { settings: minimalConfig(), owner });
    assert.equal(ran.card.column, 'Owner', `${owner}: ${ran.said}`);
    assert.equal(ran.merged, false, owner);
    assert.deepEqual(ran.world.requests, [], owner);
    assert.deepEqual(escalations(ran), [], owner);
  }
});
