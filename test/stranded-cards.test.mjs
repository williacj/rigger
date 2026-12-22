// ABOUTME: Tests that `rigger plan` names who acts next on each card the next run would neither pull
// nor refuse, and says whether the board holds work, over the fake forge, writing nothing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { plan as planVerb } from '../src/cli/plan.mjs';
import { closerText, seed } from './admission-world.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalRun, optionalUntil, optionalWorld } from './optional-config-world.mjs';
import { ADMITTED, card } from './verb-consumer.mjs';

const BASE = '7'.repeat(40);
/** The head of card `number`'s pull request: its own, so check runs at one head are no other card's. */
const headOf = (number) => String(number % 10).repeat(40);
/** The digest of `ADMITTED`'s acceptance: SHA-256 of its one item and a line feed, as a marker states it. */
const DIGEST = createHash('sha256').update('The widget turns blue when pressed.\n').digest('hex');
const REASON = 'The card asks for two verbs.';
/** The rule requiring the check `ci` on `main`, as the forge answers an effective rule. */
const CI = { main: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'ci' }] } }] };

/**
 * The consumer's config: the minimal one, its `change` kind judged by the reviewer alone and a
 * `spec` kind judged by the reviewer and the owner, and `type:epic` its epic label.
 */
const settings = () => {
  const config = minimalConfig();
  return { ...config, epicLabel: 'type:epic', kinds: { change: { ...config.kinds.change, judges: ['reviewer'] }, spec: { select: { labels: ['type:spec'] }, maker: 'engineer', judges: ['reviewer', 'owner'] } } };
};

/** A sound marker of `role`'s on card `number`'s pull request at its head. */
const sound = (number, role = 'reviewer') => markerComment({ card: number, pull: 100 + number, head: headOf(number), body: ADMITTED, role });

/** Card `number`'s one open pull request, #`100 + number`, at its own head, holding `comments`, beside `extra`. */
const pullFor = (number, comments, extra = {}) => ({ number: 100 + number, head: `rigger-${number}`, sha: headOf(number), mergeBase: BASE, diff: 'diff --git a/x b/x\n', comments, ...extra });

/** The comment returning card `number`'s acceptance on its pull request, written out by hand as the merge base posts it. */
const pullReturn = (number) => [`Rigger returns card #${number}'s acceptance to its author: the judge reviewer ruled its coverage insufficient at head ${headOf(number)}, acceptance digest ${DIGEST}.`,
  '', `reviewer's reason: ${REASON}`, '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', ''].join('\n');
/** The comment returning card `number`'s acceptance on its issue, written out by hand. */
const issueReturn = (number) => [`Rigger returns this card's acceptance to its author: on pull request #${100 + number}, the judge reviewer ruled its coverage insufficient at head ${headOf(number)}, acceptance digest ${DIGEST}.`,
  '', `reviewer's reason: ${REASON}`, '', 'The acceptance returns to its author, who revises it. No judge rewrites it.', ''].join('\n');

/**
 * The rows of the table "Cards nothing would pull", each with the card that row describes, what
 * the forge holds of it, who acts next as `plan` words it, and what `plan` must name.
 */
const ROWS = [
  { row: 'T1', card: card(1, 'Review'), issue: [{ body: issueReturn(1) }],
    pull: pullFor(1, [markerComment({ card: 1, pull: 101, head: headOf(1), body: ADMITTED, coverage: 'insufficient', coverageReason: REASON }), { body: pullReturn(1) }]),
    who: ['its author'], names: [['#101', 'reviewer', REASON]] },
  { row: 'T2', card: card(2, 'Owner', { labels: ['type:spec'] }), pull: pullFor(2, [sound(2)]),
    who: ['the owner'], names: [['#102', headOf(2), 'absent']] },
  { row: 'T3', card: card(3, 'Review'), pull: pullFor(3, [sound(3)]), mergeable: 'MERGEABLE', checks: [{ name: 'ci', status: 'in_progress', conclusion: null }],
    who: ['no one yet: the forge'], names: [['#103', 'ci']] },
  { row: 'T4', card: card(4, 'Review'), pull: pullFor(4, [sound(4)]), mergeable: 'MERGEABLE', checks: [{ name: 'ci', status: 'completed', conclusion: 'failure' }],
    who: ['the owner'], names: [['#104', 'ci', 'failed']] },
  { row: 'T6', card: card(6, 'Review'), pull: pullFor(6, [sound(6)]), mergeable: 'UNKNOWN',
    who: ['no one yet: the forge'], names: [['#106', 'mergeability', 'unknown']] },
  { row: 'T7', card: card(7, 'Review'), pull: pullFor(7, [], { declined: 'the diff is too large' }),
    who: ['no one yet: the forge'], names: [['#107', 'the diff is too large']] },
  { row: 'T9', card: card(9, 'Ready', { labels: ['type:epic', 'type:change'] }),
    who: ['no one: not Rigger\'s work'], names: [['#9', 'epic']] },
];

/** A world over `items`, its forge holding what each row in `rows` says, the rule requiring `ci` among it. */
function strandedWorld(t, items, rows = []) {
  const world = optionalWorld(t, 'minimal', { settings: settings(), items, plan: {} });
  seedRepositoryAt(world.statePath, {
    rules: CI,
    issues: items.map((each) => ({ number: each.number, title: each.title, body: each.body, labels: each.labels, comments: rows.find((row) => row.card.number === each.number)?.issue ?? [] })),
    pullRequests: rows.filter((row) => row.pull !== undefined).map((row) => row.pull),
    mergeable: Object.fromEntries(rows.filter((row) => row.mergeable !== undefined).map((row) => [100 + row.card.number, row.mergeable])),
    checks: Object.fromEntries(rows.filter((row) => row.checks !== undefined).map((row) => [headOf(row.card.number), row.checks])),
  });
  return Object.assign(world, { plan: async () => {
    const ran = await world.start(planVerb);
    return { ...ran, writes: world.state().writes };
  } });
}

/** The lines of `text` naming card `number` under who acts next, each as `[who, what]`. */
const nextOf = (text, number) => text.split('\n').filter((line) => new RegExp(`^\\s*next\\s+#${number}\\s`).test(line))
  .map((line) => line.replace(new RegExp(`^\\s*next\\s+#${number}\\s+`), ''));

// proves R-SCHED-149
test('for each row of the table "Cards nothing would pull", plan names the card with who acts next and what the row names, and writes nothing', async (t) => {
  for (const row of ROWS) {
    await t.test(row.row, async (t) => {
      const world = strandedWorld(t, [row.card], [row]);

      const ran = await world.plan();

      assert.equal(ran.code, 0, ran.text);
      assert.doesNotMatch(ran.text, /^\s*(pull|refuse)\s/m, ran.text);
      const lines = nextOf(ran.text, row.card.number);
      assert.equal(lines.length, row.who.length, ran.text);
      row.who.forEach((who, at) => {
        assert.ok(lines[at].startsWith(`${who}: `), `${row.row}: ${lines[at]} names ${who}`);
        for (const named of row.names[at]) assert.ok(lines[at].includes(named), `${row.row}: ${lines[at]} names ${named}`);
      });
      assert.deepEqual(ran.writes, []);
    });
  }
  await t.test('T10', async (t) => {
    const world = strandedWorld(t, [card(20, 'Backlog'), card(21, 'Done')]);

    const ran = await world.plan();

    assert.equal(ran.code, 0, ran.text);
    assert.equal(ran.text.split('\n')[0], 'rigger plan: from board 3, nothing would be pulled; the board holds no work', ran.text);
    assert.doesNotMatch(ran.text, /\d+ cards? (wait|escalated|refused|is not|are not)/, ran.text);
    assert.deepEqual(ran.writes, []);
  });
});

/** The first line `plan` prints over a board holding no card in a column Rigger works. */
const EMPTY = 'rigger plan: from board 3, nothing would be pulled; the board holds no work';

/** Each row's card, the escalated card #5 and the empty columns' cards, on one board. */
const ESCALATED = card(5, 'Review', { labels: ['type:change', 'rigger:escalated'] });

// proves R-SCHED-150
test('given a board holding cards of rows T1 and T2 and an escalated card, and none to pull, plan counts the cards under their author, under the owner and escalated, each count matching the cards it names', async (t) => {
  const rows = ROWS.filter(({ row }) => ['T1', 'T2'].includes(row));
  const world = strandedWorld(t, [...rows.map((row) => row.card), ESCALATED], rows);

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  const lines = ran.text.split('\n');
  const named = (pattern) => lines.filter((line) => pattern.test(line)).length;
  assert.equal(named(/^\s*next\s+#\d+\s+its author: /), 1, ran.text);
  assert.equal(named(/^\s*next\s+#\d+\s+the owner: /), 1, ran.text);
  assert.equal(named(/^\s*escalated\s+#\d+/), 1, ran.text);
  assert.equal(lines[0], 'rigger plan: from board 3, nothing would be pulled; the board holds work: 1 card waits on its author, 1 card waits on the owner, 1 card escalated');
  assert.deepEqual(ran.writes, []);
});

// proves R-SCHED-150
test('given a board holding only cards of row T1, plan\'s first line differs from the empty board\'s, and says the board holds work', async (t) => {
  const rows = ROWS.filter(({ row }) => row === 'T1');
  const world = strandedWorld(t, rows.map((row) => row.card), rows);

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  const [first] = ran.text.split('\n');
  assert.notEqual(first, EMPTY);
  assert.match(first, /the board holds work: 1 card waits on its author$/, ran.text);
});

// proves R-SCHED-149, R-SCHED-18
test('given admission closed, plan names its reason as at the merge base and still lists the cards nothing would pull', async (t) => {
  const rows = ROWS.filter(({ row }) => ['T1', 'T2'].includes(row));
  const world = strandedWorld(t, [...rows.map((row) => row.card), card(30, 'Ready')], rows);
  seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  const lines = ran.text.split('\n');
  assert.ok(lines.includes('rigger plan: admission is closed by owner: owner pause; time 1760000000123'), ran.text);
  assert.doesNotMatch(ran.text, /^\s*pull\s/m, ran.text);
  assert.equal(nextOf(ran.text, 1).length, 1, ran.text);
  assert.equal(nextOf(ran.text, 2).length, 1, ran.text);
  assert.deepEqual(ran.writes, []);
});

// proves R-SCHED-149
test('given a card of row T1 whose author then changes the acceptance, plan no longer lists it under its author and shows its judges dispatched', async (t) => {
  const [row] = ROWS;
  const world = strandedWorld(t, [row.card], [row]);
  assert.equal(nextOf((await world.plan()).text, 1).length, 1, 'the card is listed under its author first');
  const state = world.state();
  // One item, as before, so only the acceptance's digest moves and its old markers still parse.
  state.model.items = state.model.items.map((item) => ({ ...item, body: '## Acceptance\n\n- The widget turns green when pressed.\n' }));
  writeFileSync(world.statePath, JSON.stringify(state));

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  assert.deepEqual(nextOf(ran.text, 1), [], ran.text);
  assert.ok(ran.text.split('\n').includes('  pull    #1  change  judges reviewer'), ran.text);
  assert.deepEqual(ran.writes, []);
});

/** The codes of L2's `ignore` answers in `src/workflow/`, each written as `coded('<code>', { action: 'ignore'`, and every other ignore written there. */
function ignoresInWorkflow() {
  const directory = new URL('../src/workflow/', import.meta.url);
  const codes = new Set();
  const unread = [];
  for (const name of readdirSync(directory).filter((each) => each.endsWith('.mjs'))) {
    for (const line of readFileSync(new URL(name, directory), 'utf8').split('\n')) {
      if (/^\s*(\*|\/\/|\/\*)/.test(line) || !line.includes("action: 'ignore'")) continue;
      const found = [...line.matchAll(/coded\('([a-z-]+)', \{ action: 'ignore'/g)].map((match) => match[1]);
      if (found.length === (line.match(/action: 'ignore'/g) ?? []).length) found.forEach((code) => codes.add(code));
      else unread.push(`${name}: ${line.trim()}`);
    }
  }
  return { codes, unread };
}

/** The reason codes the table "Cards nothing would pull" gives a row, and those the card's "Read at" bullet rules out. */
const TABLED = ['coverage-returned', 'owner-owed', 'gate-refuses', 'mergeability-unknown', 'diff-refused', 'judges-settled', 'no-kind'];
const RULED_OUT = ['judge-ended', 'panel-ended', 'status-issue', 'escalated'];

// proves R-SCHED-149
test('plan names each card on the board in a column Rigger works exactly once, and L2 has no reason to leave a card out of a pull that the table gives no row', async (t) => {
  const { codes, unread } = ignoresInWorkflow();
  assert.deepEqual(unread, [], 'every ignore in src/workflow is written as a coded answer the guard can read');
  assert.deepEqual([...codes].filter((code) => ![...TABLED, ...RULED_OUT].includes(code)), [], 'a reason L2 leaves a card out of a pull for has a row');
  const items = [...ROWS.map((row) => row.card), ESCALATED, card(30, 'Ready'), card(31, 'Ready', { body: 'Why this matters, and nothing more.' })];
  const world = strandedWorld(t, items, ROWS);

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  for (const { number } of items) {
    const kinds = new Set(ran.text.split('\n').filter((line) => new RegExp(`^\\s*(pull|refuse|escalated|next)\\s+#${number}\\b`).test(line)).map((line) => line.trim().split(/\s/)[0]));
    assert.equal(kinds.size, 1, `card #${number} is named under one heading: ${ran.text}`);
    const [kind] = kinds;
    if (kind !== 'next') assert.equal(ran.text.split('\n').filter((line) => new RegExp(`^\\s*${kind}\\s+#${number}\\b`).test(line)).length, 1, ran.text);
  }
  assert.deepEqual(ran.writes, []);
});

/** The line `plan` prints first, less what precedes what it says of the board. */
const boardSaid = (text) => text.split('\n')[0].replace(/^rigger plan: from board 3, nothing would be pulled(, and refuses \d+ cards?)?; /, '');

// proves R-SCHED-151
test('given no card to pull, once says what plan says of the same board, and once and run exit 0', async (t) => {
  const rows = ROWS.filter(({ row }) => ['T1', 'T2'].includes(row));
  for (const [what, items, held] of [['a board holding work', [...rows.map((row) => row.card), ESCALATED, card(31, 'Ready', { body: 'Why this matters, and nothing more.' })], rows], ['an empty board', [card(20, 'Backlog')], []]]) {
    await t.test(what, async (t) => {
      const world = strandedWorld(t, items, held);
      const planned = await world.plan();
      assert.equal(planned.code, 0, planned.text);

      const once = await world.start();
      const run = await world.start(optionalRun);

      for (const [verb, ran] of [['once', once], ['run', run]]) {
        assert.equal(ran.code, 0, ran.text);
        const lines = ran.text.split('\n');
        assert.ok(lines.includes(`rigger ${verb}: from board 3, no card was pullable`), ran.text);
        const said = lines.find((line) => line.startsWith(`rigger ${verb}: the board holds`));
        const expected = boardSaid(planned.text) + (what === 'an empty board' ? '' : ', 1 card refused');
        assert.equal(said, `rigger ${verb}: ${expected}`, `${ran.text}\n${planned.text}`);
      }
    });
  }
});

/** A clock that keeps `rigger run` up, polling each second, whose one trigger never fires here. */
const QUIET_CLOCK = { poll: 1000, triggers: { report: { interval: 60000, anchor: '2099-01-01T00:00Z', catchUp: 'skip', job: 'report' } } };

/** How many pulls `world`'s run has fired, by its trigger events. */
const pullsOf = (world) => world.events().filter((event) => event.layer === 'L3' && event.event === 'trigger' && event.trigger === 'pull').length;

/** Advances `world`'s clock to its next poll, and waits until that poll has settled and the run waits on its clock again. */
async function nextPoll(world) {
  const before = pullsOf(world);
  await world.clock.advance(world.clock.now() + 1000);
  await optionalUntil(() => world.settled() || (pullsOf(world) > before && world.clock.pending() > 0));
}

// proves R-SCHED-151
test('a clock-held run says what the board holds at its first poll that finds no card to pull, nothing at a later poll that would say the same, and the new text at one that would say something different', async (t) => {
  const items = [card(9, 'Ready', { labels: ['type:epic', 'type:change'] }), card(8, 'Backlog', { labels: ['type:epic', 'type:change'] })];
  const world = optionalWorld(t, 'minimal', { settings: { ...settings(), clock: QUIET_CLOCK }, items, plan: {} });
  seedRepositoryAt(world.statePath, {});
  world.start(optionalRun);
  await optionalUntil(() => world.settled() || world.written.some((text) => text.includes('no card was pullable')));
  await optionalUntil(() => world.settled() || world.clock.pending() > 0);
  const first = world.written.join('\n').split('\n');
  assert.ok(first.includes('rigger run: the board holds work: 1 card is not Rigger\'s work'), first.join('\n'));

  const quiet = world.written.length;
  await nextPoll(world);
  assert.deepEqual(world.written.slice(quiet), [], 'a poll that would say the same prints nothing');

  const state = world.state();
  state.model.items.find(({ number }) => number === 8).column = 'Ready';
  writeFileSync(world.statePath, JSON.stringify(state));
  const changed = world.written.length;
  await nextPoll(world);
  assert.deepEqual(world.written.slice(changed), ['rigger run: the board holds work: 2 cards are not Rigger\'s work']);

  const ended = await world.stop();
  assert.equal(ended.code, 0, ended.text);
});
