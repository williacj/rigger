// ABOUTME: Tests what `rigger plan` reports of a Ready card a blocker holds, beside the other rows
// that also reach it, and what the pull then does with that card (R-SCHED-143, R-SCHED-145).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { pullOrder } from '../src/scheduling/pull-order.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { BLOCKER_READ_FAILURES } from './blockers-world.mjs';
import { closerText, seed } from './admission-world.mjs';
import { ADMITTED, CONSUMER, REPO, UNREADABLE, card, planWorld, pulled, refusalOf } from './in-process-entry.mjs';

/** The consumer's config with a hand label and two labels selecting different tiers for the engineer. */
const CONFIG = {
  ...CONSUMER,
  handLabels: ['by-hand'],
  roles: { ...CONSUMER.roles, engineer: { ...CONSUMER.roles.engineer, labels: { 'work:low': 'standard', 'work:high': 'high' } } },
};
const SOURCE = `export default ${JSON.stringify(CONFIG)};\n`;

/** The plan line reporting card `number` as blocked, or undefined. */
const blockedOf = (text, number) => text.split('\n').find((line) => new RegExp(`^\\s*blocked\\s+#${number}\\b`).test(line));
/** Every line of a plan naming card `number`. */
const linesOf = (text, number) => text.split('\n').filter((line) => new RegExp(`#${number}\\b`).test(line));

/** An open blocker #900 in the consumer's repository, as the fake holds one. */
const OPEN = [{ number: 900, state: 'OPEN' }];
/** The issue the fake repository holds for card `number`, blocked by `blockedBy`, its other facts as `extra` gives them. */
const issue = (number, blockedBy = OPEN, extra = {}) => ({ number, title: `Card ${number}`, body: ADMITTED, labels: ['type:change'], blockedBy, ...extra });

/** `plan` over Ready cards `cards`, each blocked as the issue of the same number in `issues` says. */
async function planned(cards, issues, { held = {}, through } = {}) {
  return planWorld({ items: cards }, { held: { issues, ...held }, source: SOURCE, through }).run();
}

// proves R-SCHED-143
test('plan names each blocker holding a Ready card as #n in the card\'s repository or owner/repo#n in another, and a closed one\'s close reason in plain words', async () => {
  const closed = (number, stateReason, repository) => ({ number, state: 'CLOSED', stateReason, closedAt: '2026-12-20T10:00:00Z', ...(repository && { repository }) });
  const blockers = {
    41: OPEN,
    42: [{ number: 5, state: 'OPEN', repository: 'acme/elsewhere' }],
    43: [closed(21, 'NOT_PLANNED')],
    44: [closed(22, 'DUPLICATE')],
    45: [closed(23, null)],
    46: [{ number: 900, state: 'OPEN' }, closed(6, 'NOT_PLANNED', 'acme/elsewhere'), closed(7, 'COMPLETED')],
  };
  const ran = await planned(Object.keys(blockers).map((number) => card(Number(number), 'Ready')), Object.entries(blockers).map(([number, held]) => issue(Number(number), held)));

  assert.equal(ran.code, 0, ran.text);
  assert.deepEqual([41, 42, 43, 44, 45, 46].map((number) => blockedOf(ran.text, number)), [
    '  blocked #41  #900',
    '  blocked #42  acme/elsewhere#5',
    '  blocked #43  #21 (not planned)',
    '  blocked #44  #22 (duplicate)',
    '  blocked #45  #23 (no reason)',
    '  blocked #46  #900, acme/elsewhere#6 (not planned)',
  ], ran.text);
  assert.deepEqual(pulled(ran.text), [], ran.text);
});

// proves R-SCHED-143
test('plan names a Ready card whose blockers read is refused, fails, times out or is refused for its shape, and says they could not be read', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    const ran = await planned([card(47, 'Ready'), card(48, 'Ready')], [], {
      through: (args, forge) => (args[3]?.includes('blockedBy(') && args[3].includes('issue(number: 47)') ? answer() : forge()),
    });
    assert.equal(ran.code, 0, `${failure}: ${ran.text}`);
    assert.match(blockedOf(ran.text, 47) ?? '', /^ {2}blocked #47 {2}its blockers could not be read: /, `${failure}: ${ran.text}`);
    assert.deepEqual(pulled(ran.text), [48], `${failure}: ${ran.text}`);
    assert.equal(refusalOf(ran.text, 47), undefined, `${failure}: ${ran.text}`);
  }
});

// proves R-SCHED-143
test('plan reports as blocked each of two Ready cards blocking each other and a Ready card blocking itself', async () => {
  const ran = await planned([card(51, 'Ready'), card(52, 'Ready'), card(53, 'Ready')], [issue(51, [{ number: 52, state: 'OPEN' }]), issue(52, [{ number: 51, state: 'OPEN' }]), issue(53, [{ number: 53, state: 'OPEN' }])]);

  assert.deepEqual([51, 52, 53].map((number) => blockedOf(ran.text, number)), ['  blocked #51  #52', '  blocked #52  #51', '  blocked #53  #53'], ran.text);
  assert.deepEqual(pulled(ran.text), [], ran.text);
});

// proves R-SCHED-145
test('plan reports a blocked Ready card no other row reaches as blocked, naming its blocker, and never as refused', async () => {
  const ran = await planned([card(61, 'Ready'), card(62, 'Ready')], [issue(61)]);

  assert.deepEqual(linesOf(ran.text, 61), ['  blocked #61  #900'], ran.text);
  assert.deepEqual(pulled(ran.text), [62], ran.text);
  assert.match(ran.text.split('\n')[0], /holds back 1 card for a blocker/, ran.text);
});

/**
 * Each row of `### R-SCHED-145`, and each cell of its three ordered steps, as a blocked Ready card:
 * its number, what else it carries, the plan lines that name it, and L2's action for it at the pull.
 */
const ROWS = [
  ['the status label', 71, { labels: ['type:change', 'rigger:status'] }, [], 'ignore'],
  ['the escalation label', 72, { labels: ['type:change', 'rigger:escalated'] }, ['  escalated #72'], 'ignore'],
  ['the epic label', 73, { labels: ['type:change', 'type:epic'] }, [], 'ignore'],
  ['no kind selecting it', 74, { labels: [] }, [], 'ignore'],
  ['a hand label', 75, { labels: ['type:change', 'by-hand'] }, ['  refuse  #75  it carries the hand label `by-hand`, which marks work a person does', '  blocked #75  #900'], 'refuse'],
  ['no acceptance', 76, { body: 'Why this matters.' }, [/^ {2}refuse {2}#76 {2}.*acceptance/, '  blocked #76  #900'], 'refuse'],
  ['two kinds of work', 77, { labels: ['type:change', 'type:spec'] }, ['  refuse  #77  selected by more than one kind: change, spec', '  blocked #77  #900'], 'refuse'],
  ['labels selecting two tiers', 78, { labels: ['type:change', 'work:low', 'work:high'] }, [/^ {2}refuse {2}#78 {2}.*engineer.*work:low.*work:high/, '  blocked #78  #900'], 'refuse'],
  ['its line of work on the forge', 79, {}, ['  pull    #79  escalate ambiguous', '  refuse  #79  the forge holds its line of work, rigger-79, so its work would not start from the beginning', '  blocked #79  #900'], 'escalate'],
  // Step 1's pairs of the first three rows: the first in table order governs alone.
  ['the status and the escalation labels', 81, { labels: ['type:change', 'rigger:status', 'rigger:escalated'] }, [], 'ignore'],
  ['the status and the epic labels', 82, { labels: ['type:change', 'rigger:status', 'type:epic'] }, [], 'ignore'],
  ['the escalation and the epic labels', 83, { labels: ['type:change', 'rigger:escalated', 'type:epic'] }, ['  escalated #83'], 'ignore'],
  // Step 3: two rows outside the first four, each governing as it does without the blocker.
  ['no acceptance and labels selecting two tiers', 84, { body: 'Why this matters.', labels: ['type:change', 'work:low', 'work:high'] }, [/^ {2}refuse {2}#84 {2}.*work:low.*work:high.*; and .*acceptance/, '  blocked #84  #900'], 'refuse'],
];

/** The forge's facts for the rows: each card's issue, blocked by open #900, and card 79's line of work. */
const ROW_HELD = { issues: ROWS.map(([, number, extra]) => issue(number, OPEN, extra)), branches: ['rigger-79'] };
const rowCards = () => ROWS.map(([, number, extra]) => card(number, 'Ready', extra));

/** Asserts plan `text` names card `number` in exactly the lines `expected` gives, each a line or a pattern, in order. */
function namedIn(text, number, expected, row) {
  const lines = linesOf(text, number);
  assert.equal(lines.length, expected.length, `${row}: ${JSON.stringify(lines)}`);
  expected.forEach((line, at) => (line instanceof RegExp ? assert.match(lines[at], line, row) : assert.equal(lines[at], line, row)));
}

// proves R-SCHED-145
test('plan reports each blocked card another row of R-SCHED-145 also reaches as that row and its ordered steps state', async () => {
  const ran = await planned(rowCards(), ROW_HELD.issues, { held: { branches: ROW_HELD.branches } });

  assert.equal(ran.code, 0, ran.text);
  for (const [row, number, , expected] of ROWS) namedIn(ran.text, number, expected, row);
});

// proves R-SCHED-145
test('plan reports a blocked card as blocked in every state of admission, and a hand-labelled one as refused and blocked beside a closed admission', async () => {
  const states = [
    ['open', () => {}],
    ['closed', (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }))],
    ['unreadable', UNREADABLE[0].make],
  ];
  for (const [admission, prepare] of states) {
    const world = planWorld({ items: [card(91, 'Ready'), card(92, 'Ready', { labels: ['type:change', 'by-hand'] })] }, { held: { issues: [issue(91), issue(92, OPEN, { labels: ['type:change', 'by-hand'] })] }, source: SOURCE });
    prepare(world.state);
    const ran = await world.run();
    assert.equal(blockedOf(ran.text, 91), '  blocked #91  #900', `${admission}: ${ran.text}`);
    assert.equal(blockedOf(ran.text, 92), '  blocked #92  #900', `${admission}: ${ran.text}`);
    assert.equal(refusalOf(ran.text, 92), '  refuse  #92  it carries the hand label `by-hand`, which marks work a person does', `${admission}: ${ran.text}`);
    assert.deepEqual(pulled(ran.text), [], `${admission}: ${ran.text}`);
  }
});

/** The sink L2's next action records through, which records nothing. */
const UNRECORDED = { emitter: () => ({ emit: () => {} }) };

// proves R-SCHED-145
test('the pull acts on each blocked card another row of R-SCHED-145 also reaches as the governing row or rows state', async () => {
  const items = rowCards().map((item) => ({ ...item, priority: { value: null, declared: false } }));
  const reads = createFakeRepository({ repo: REPO, ...ROW_HELD }).operations;
  const decide = (item) => nextAction(item, CONFIG.kinds, CONFIG.epicLabel, { roles: CONFIG.roles, provisioning: CONFIG.provisioning, sink: UNRECORDED });
  const answers = new Map();
  const facts = await factsCall({ config: CONFIG, reads, decide, readsBlockers: true })(items);
  const order = pullOrder({ items, columns: CONFIG.board.columns, declared: null }, (item) => {
    const answer = facts(item);
    answers.set(item.number, answer);
    return answer;
  });

  for (const [row, number, , , action] of ROWS) assert.equal(answers.get(number).action, action, row);
  // Only the line-of-work row is pulled, and it escalates as `R-WORK-55` governs it without the blocker.
  assert.deepEqual(order.pulls.map(({ card: number, action }) => [number, action]), [[79, 'escalate']]);
  assert.equal(answers.get(79).category, 'ambiguous');
  assert.deepEqual(order.refusals.map(({ card: number }) => number).sort(), [75, 76, 77, 78, 84]);
  assert.deepEqual(answers.get(72).escalated, true);
  // Each card a refusal or an escalation governs is reported blocked beside it.
  assert.deepEqual(order.blocked.map(({ card: number }) => number).sort(), [75, 76, 77, 78, 79, 84]);
});
