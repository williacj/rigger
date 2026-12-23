// ABOUTME: Tests what `rigger plan` reports of a Ready card a blocker holds, beside the other rows
// that also reach it, and what the pull then does with that card (R-SCHED-143, R-SCHED-145).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { pullOrder } from '../src/scheduling/pull-order.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { BLOCKER_READ_FAILURES, entriesOf, issueRequest } from './blockers-world.mjs';
import { closerText, seed } from './admission-world.mjs';
import { ADMITTED, CONSUMER, REPO, UNREADABLE, card, openFor, planWorld, pulled } from './in-process-entry.mjs';

/** The consumer's config with a hand label, two labels selecting different tiers for the engineer and the pm, and two selecting different providers for the pm. */
const CONFIG = {
  ...CONSUMER,
  handLabels: ['by-hand'],
  roles: {
    ...CONSUMER.roles,
    engineer: { ...CONSUMER.roles.engineer, labels: { 'work:low': 'standard', 'work:high': 'high' } },
    pm: { ...CONSUMER.roles.pm, labels: { 'work:low': 'standard', 'work:high': 'high' }, providerLabels: { 'by:claude': 'claude', 'by:codex': 'codex' } },
  },
};
const SOURCE = `export default ${JSON.stringify(CONFIG)};\n`;

/** What plan `text` says after reporting card `number` as blocked, or undefined. */
const blockedOf = (text, number) => entriesOf(text, number).find(([what]) => what === 'blocked')?.[1];
/** What plan `text` says after refusing card `number`, or undefined. */
const refusedOf = (text, number) => entriesOf(text, number).find(([what]) => what === 'refuse')?.[1];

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
    '#900',
    'acme/elsewhere#5',
    '#21 (not planned)',
    '#22 (duplicate)',
    '#23 (no reason)',
    '#900, acme/elsewhere#6 (not planned)',
  ], ran.text);
  assert.deepEqual(pulled(ran.text), [], ran.text);
});

// proves R-SCHED-143
test('plan names a Ready card whose blockers read is refused, fails, times out or is refused for its shape, and says they could not be read', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    const ran = await planned([card(47, 'Ready'), card(48, 'Ready')], [], {
      through: (args, forge) => {
        const request = issueRequest(args);
        return request?.issue.number === 47 && request.fields.some(({ name }) => name === 'blockedBy') ? answer() : forge();
      },
    });
    assert.equal(ran.code, 0, `${failure}: ${ran.text}`);
    assert.match(blockedOf(ran.text, 47) ?? '', /^its blockers could not be read: /, `${failure}: ${ran.text}`);
    assert.deepEqual(pulled(ran.text), [48], `${failure}: ${ran.text}`);
    assert.equal(refusedOf(ran.text, 47), undefined, `${failure}: ${ran.text}`);
  }
});

// proves R-SCHED-143
test('plan reports as blocked each of two Ready cards blocking each other and a Ready card blocking itself', async () => {
  const ran = await planned([card(51, 'Ready'), card(52, 'Ready'), card(53, 'Ready')], [issue(51, [{ number: 52, state: 'OPEN' }]), issue(52, [{ number: 51, state: 'OPEN' }]), issue(53, [{ number: 53, state: 'OPEN' }])]);

  assert.deepEqual([51, 52, 53].map((number) => blockedOf(ran.text, number)), ['#52', '#51', '#53'], ran.text);
  assert.deepEqual(pulled(ran.text), [], ran.text);
});

// proves R-SCHED-145
test('plan reports a blocked Ready card no other row reaches as blocked, naming its blocker, and never as refused', async () => {
  const ran = await planned([card(61, 'Ready'), card(62, 'Ready')], [issue(61)]);

  assert.deepEqual(entriesOf(ran.text, 61), [['blocked', '#900']], ran.text);
  assert.deepEqual(pulled(ran.text), [62], ran.text);
  assert.match(ran.text.split('\n')[0], /holds back 1 card for a blocker/, ran.text);
});

const HAND = 'it carries the hand label `by-hand`, which marks work a person does';
const LINE = (number) => `the forge holds its line of work, rigger-${number}, so its work would not start from the beginning`;

/**
 * Each row of `### R-SCHED-145`, and each cell of its three ordered steps, as a blocked Ready card:
 * its number, what else it carries, the plan lines about it as `entriesOf` reads them, each said
 * as a string or a pattern, and L2's action for it at the pull.
 */
const ROWS = [
  ['the status label', 71, { labels: ['type:change', 'rigger:status'] }, [], 'ignore'],
  ['the escalation label', 72, { labels: ['type:change', 'rigger:escalated'] }, [['escalated', '']], 'ignore'],
  ['the epic label', 73, { labels: ['type:change', 'type:epic'] }, [], 'ignore'],
  ['no kind selecting it', 74, { labels: [] }, [], 'ignore'],
  ['a hand label', 75, { labels: ['type:change', 'by-hand'] }, [['refuse', HAND], ['blocked', '#900']], 'refuse'],
  ['no acceptance', 76, { body: 'Why this matters.' }, [['refuse', /acceptance/], ['blocked', '#900']], 'refuse'],
  ['two kinds of work', 77, { labels: ['type:change', 'type:spec'] }, [['refuse', 'selected by more than one kind: change, spec'], ['blocked', '#900']], 'refuse'],
  ['labels selecting two tiers', 78, { labels: ['type:change', 'work:low', 'work:high'] }, [['refuse', /engineer.*work:low.*work:high/], ['blocked', '#900']], 'refuse'],
  ['its line of work on the forge', 79, {}, [['pull', 'escalate ambiguous'], ['refuse', LINE(79)], ['blocked', '#900']], 'escalate'],
  // Step 1's pairs of the first three rows: the first in table order governs alone.
  ['the status and the escalation labels', 81, { labels: ['type:change', 'rigger:status', 'rigger:escalated'] }, [], 'ignore'],
  ['the status and the epic labels', 82, { labels: ['type:change', 'rigger:status', 'type:epic'] }, [], 'ignore'],
  ['the escalation and the epic labels', 83, { labels: ['type:change', 'rigger:escalated', 'type:epic'] }, [['escalated', '']], 'ignore'],
  // Step 1 again: an escalated card whose line of work has a merged pull request, which L2 answers
  // by a refusal carrying the escalated status, is reported as escalated alone.
  ['the escalation label and a pull request merged from its line of work', 85, { labels: ['type:change', 'rigger:escalated'] }, [['escalated', 'the forge holds pull request #185, merged from its line of work rigger-85']], 'refuse'],
  // Step 2: a hand label beside a row outside the last two is refused for the hand label alone.
  ['a hand label and its line of work on the forge', 88, { labels: ['type:change', 'by-hand'] }, [['refuse', HAND], ['blocked', '#900']], 'refuse'],
  // Step 3: two rows outside the first four, each governing as it does without the blocker, and
  // `rigger plan` naming each of their reasons.
  ['no acceptance and labels selecting two tiers', 84, { body: 'Why this matters.', labels: ['type:change', 'work:low', 'work:high'] }, [['refuse', /work:low.*work:high.*; and .*acceptance/], ['blocked', '#900']], 'refuse'],
  ['two kinds of work and no acceptance', 86, { labels: ['type:change', 'type:spec'], body: 'Why this matters.' }, [['refuse', /^selected by more than one kind: change, spec; and .*acceptance/], ['blocked', '#900']], 'refuse'],
  ['its line of work on the forge and no acceptance', 87, { body: 'Why this matters.' }, [['pull', 'escalate ambiguous'], ['refuse', new RegExp(`^${LINE(87)}; and .*acceptance`)], ['blocked', '#900']], 'escalate'],
  ['two kinds of work and its line of work on the forge', 89, { labels: ['type:change', 'type:spec'] }, [['refuse', `selected by more than one kind: change, spec; and ${LINE(89)}`], ['blocked', '#900']], 'refuse'],
];

/** The forge's facts for the rows: each card's issue, blocked by open #900, the lines of work and card 85's merged pull request. */
const ROW_HELD = {
  issues: ROWS.map(([, number, extra]) => issue(number, OPEN, extra)),
  branches: ['rigger-79', 'rigger-87', 'rigger-88', 'rigger-89'],
  pullRequests: [{ ...openFor(85), merged: true }],
};
const rowCards = () => ROWS.map(([, number, extra]) => card(number, 'Ready', extra));

/** Asserts `entries`, the plan lines about one card, say exactly what `expected` gives, in order, each said as a string or a pattern. */
function namedIn(entries, expected, row) {
  assert.deepEqual(entries.map(([what]) => what), expected.map(([what]) => what), `${row}: ${JSON.stringify(entries)}`);
  expected.forEach(([, said], at) => (said instanceof RegExp ? assert.match(entries[at][1], said, row) : assert.equal(entries[at][1], said, row)));
}

// proves R-SCHED-145
test('plan reports each blocked card another row of R-SCHED-145 also reaches as that row and its ordered steps state', async () => {
  const ran = await planned(rowCards(), ROW_HELD.issues, { held: { branches: ROW_HELD.branches, pullRequests: ROW_HELD.pullRequests } });

  assert.equal(ran.code, 0, ran.text);
  for (const [row, number, , expected] of ROWS) namedIn(entriesOf(ran.text, number), expected, row);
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
    assert.deepEqual(entriesOf(ran.text, 91), [['blocked', '#900']], `${admission}: ${ran.text}`);
    assert.deepEqual(entriesOf(ran.text, 92), [['refuse', HAND], ['blocked', '#900']], `${admission}: ${ran.text}`);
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
  // Only the line-of-work rows are pulled, each escalating as `R-WORK-55` governs it without the blocker.
  assert.deepEqual(order.pulls.map(({ card: number, action }) => [number, action]), [[79, 'escalate'], [87, 'escalate']]);
  assert.deepEqual([answers.get(79).category, answers.get(87).category], ['ambiguous', 'ambiguous']);
  assert.deepEqual(order.refusals.map(({ card: number }) => number).sort(), [75, 76, 77, 78, 84, 85, 86, 88, 89]);
  assert.deepEqual([answers.get(72).escalated, answers.get(85).escalated], [true, true]);
  // Each card a refusal or an escalation governs is reported blocked beside it, but an escalated card.
  assert.deepEqual(order.blocked.map(({ card: number }) => number).sort(), [75, 76, 77, 78, 79, 84, 86, 87, 88, 89]);
});

/** `planned` over `cards`, the read of every card's blockers ending as `answer`, one of `BLOCKER_READ_FAILURES`, does. */
const plannedUnread = (answer, cards, issues, held) => planned(cards, issues, {
  held, through: (args, forge) => (issueRequest(args)?.fields.some(({ name }) => name === 'blockedBy') ? answer() : forge()),
});

// proves R-SCHED-143
test('plan says of each Ready card that its blockers could not be read beside its escalated status and its refusals, never as blocked by an issue or escalated for it', async () => {
  for (const [failure, answer] of Object.entries(BLOCKER_READ_FAILURES)) {
    const ran = await plannedUnread(answer, rowCards(), ROW_HELD.issues, { branches: ROW_HELD.branches, pullRequests: ROW_HELD.pullRequests });
    assert.equal(ran.code, 0, `${failure}: ${ran.text}`);
    assert.deepEqual(pulled(ran.text), [], `${failure}: ${ran.text}`);
    for (const [row, number, { labels = [] }, expected] of ROWS) {
      const cell = `${failure}, ${row}`;
      const entries = entriesOf(ran.text, number);
      const unread = entries.filter(([, said]) => /^its blockers could not be read: /.test(said));
      // The status issue is no card of the run's (`R-SCHED-27`), so nothing is said of it.
      assert.equal(unread.length, labels.includes('rigger:status') ? 0 : 1, `${cell}: ${JSON.stringify(entries)}`);
      // A card no pull weighs, escalated or selected by no kind, is not called blocked.
      if (unread.length === 1) assert.equal(unread[0][0] === 'blocked', expected.some(([what]) => what === 'blocked'), `${cell}: ${JSON.stringify(entries)}`);
      const others = expected.filter(([what]) => !['pull', 'blocked'].includes(what));
      namedIn(entries.filter((each) => !unread.includes(each)), others, cell);
    }
  }
});

/** Each way the rows outside the first four reach a card one maker, `pm`, would work: what it carries, and what its refusal then names. */
const KINDS = { one: { labels: ['type:spec'], names: [] }, two: { labels: ['type:spec', 'type:intake'], names: [/spec, intake/] } };
const CONFLICTS = {
  none: { labels: [], names: [] },
  tiers: { labels: ['work:low', 'work:high'], names: [/`pm`.*work:low.*work:high/] },
  providers: { labels: ['by:claude', 'by:codex'], names: [/`pm`.*by:claude.*by:codex/] },
};
CONFLICTS.both = { labels: [...CONFLICTS.tiers.labels, ...CONFLICTS.providers.labels], names: [...CONFLICTS.tiers.names, ...CONFLICTS.providers.names] };
const LINES = { none: () => [], branch: (number) => [new RegExp(`rigger-${number}\\b`)], merged: (number) => [new RegExp(`#${100 + number}\\b.*rigger-${number}\\b`)] };
const BODIES = { stated: { names: [] }, missing: { body: 'Why this matters.', names: [/acceptance/] }, restated: { body: '## Acceptance\n\n- The button works.\n', names: [/title/] } };

// proves R-SCHED-145, R-SCHED-143
test('plan names every reason that refuses a Ready card a blocker holds, or whose blockers could not be read, in every combination of its kinds, its maker\'s labels, its line of work and its acceptance', async () => {
  const cells = [];
  for (const [kind, { labels: selecting, names: kinds }] of Object.entries(KINDS)) {
    for (const [conflict, { labels, names: conflicts }] of Object.entries(CONFLICTS)) {
      for (const line of Object.keys(LINES)) {
        for (const [acceptance, { names: form, ...body }] of Object.entries(BODIES)) {
          const number = 101 + cells.length;
          const extra = { title: acceptance === 'restated' ? 'The button works.' : `Card ${number}`, labels: [...selecting, ...labels], ...body };
          cells.push({ cell: [kind, conflict, line, acceptance].join(' '), number, line, extra, names: [...kinds, ...conflicts, ...LINES[line](number), ...form], escalates: kind === 'one' && conflict === 'none' && line !== 'none' });
        }
      }
    }
  }
  assert.equal(cells.length, 72);
  const every = [...KINDS.two.names, ...CONFLICTS.both.names, /rigger-\d+/, /acceptance/, /title/];
  const cards = cells.map(({ number, extra }) => card(number, 'Ready', extra));
  const issues = cells.map(({ number, extra }) => issue(number, OPEN, extra));
  const held = {
    branches: cells.filter(({ line }) => line === 'branch').map(({ number }) => `rigger-${number}`),
    pullRequests: cells.filter(({ line }) => line === 'merged').map(({ number }) => ({ ...openFor(number), merged: true })),
  };
  const boards = [
    ['held', await planned(cards, issues, { held }), /^#900$/],
    ['unread', await plannedUnread(BLOCKER_READ_FAILURES['gh exits non-zero'], cards, issues, held), /^its blockers could not be read: /],
  ];
  for (const [board, ran, said] of boards) {
    assert.equal(ran.code, 0, ran.text);
    for (const { cell, number, names, escalates } of cells) {
      const entries = entriesOf(ran.text, number);
      const shown = `${board}, ${cell}: ${JSON.stringify(entries)}`;
      const kept = board === 'held' && escalates ? ['pull'] : [];
      assert.deepEqual(entries.map(([what]) => what), [...kept, ...(names.length === 0 ? [] : ['refuse']), 'blocked'], shown);
      assert.match(blockedOf(ran.text, number), said, shown);
      const reason = refusedOf(ran.text, number) ?? '';
      for (const name of names) assert.match(reason, name, shown);
      // No reason is named that does not reach the card.
      assert.equal(every.filter((name) => name.test(reason)).length, names.length, shown);
    }
  }
});

// proves R-SCHED-145, R-SCHED-143
test('a Ready card whose owner\'s answer could not be read is refused for that beside each other reason, where a blocker holds it or its blockers could not be read', () => {
  const facts = { stage: 'ready', line: 'rigger-95', branch: true, open: [], merged: [], closed: [] };
  for (const [blockers, carried] of [[{ blockers: [{ number: 900, repository: REPO, state: 'open', reason: null }] }, 'blockedBy'], [{ blockersUnread: 'the forge refused it' }, 'blockersUnread']]) {
    const given = { ...card(95, 'Ready', { labels: ['type:spec', 'type:intake'], body: 'Why this matters.' }), forge: { ...facts, ...blockers }, answered: { failed: 'its answer could not be read' } };
    const answer = nextAction(given, CONFIG.kinds, CONFIG.epicLabel, { roles: CONFIG.roles, sink: UNRECORDED });
    assert.equal(answer.action, 'refuse', carried);
    assert.ok(answer[carried] !== undefined, carried);
    for (const name of [/its answer could not be read/, /spec, intake/, /acceptance/]) assert.match(answer.reason, name, carried);
    // Whether the line of work refuses it turns on the answer, which is unread (`R-WORK-57`).
    assert.doesNotMatch(answer.reason, /rigger-95/, carried);
  }
});
