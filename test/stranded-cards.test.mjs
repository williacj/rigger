// ABOUTME: Tests that `rigger plan` names who acts next on each card the next run would neither pull
// nor refuse, and says whether the board holds work, over the fake forge, writing nothing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { parse } from 'acorn';
import { join } from 'node:path';

import { plan as planVerb } from '../src/cli/plan.mjs';
import { recordPath } from '../src/execution/groups.mjs';
import { pushAtReturn } from '../src/observation/push.mjs';
import { closerText, seed } from './admission-world.mjs';
import { BLOCKER_READ_FAILURES, entriesOf, issueRequest } from './blockers-world.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { UNREADABLE } from './in-process-entry.mjs';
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
  return { ...config, epicLabel: 'type:epic', handLabels: ['hand-work'], kinds: { change: { ...config.kinds.change, judges: ['reviewer'] }, spec: { select: { labels: ['type:spec'] }, maker: 'engineer', judges: ['reviewer', 'owner'] } } };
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
  { row: 'T7', card: card(7, 'Review'), pull: pullFor(7, [], { declined: 'the diff is too large', comparisonDeclined: 'the comparison is too large' }),
    who: ['no one yet: the forge'], names: [['#107', 'the diff is too large']] },
  { row: 'T8', card: card(8, 'Review'), pull: pullFor(8, [], { sha: headOf(7) }), arrange: movedBetweenReads,
    who: ['no one yet: Rigger, at its next pull'], names: [['#108', 'no judge of reviewer owes a marker', headOf(8)]] },
  { row: 'T9', card: card(9, 'Ready', { labels: ['type:epic', 'type:change'] }),
    who: ['no one: not Rigger\'s work'], names: [['#9', 'epic']] },
];

/**
 * Moves pull request #108 to card 8's own head, with the reviewer's sound marker there, once the
 * forge has answered L2's facts call the branch listing and before it answers the merge-base read:
 * the facts call reads the head twice, and L2 finds the marker owed at the first and none at the
 * second (row T8).
 */
function movedBetweenReads(world) {
  const answer = world.store.answer;
  world.store.answer = async (args, context) => {
    const result = await answer(args, context);
    if (args.join(' ').includes('pullRequests(headRefName:')) {
      const state = world.state();
      const pull = state.repository.pullRequests.find(({ number }) => number === 108);
      if (pull.sha === headOf(7)) {
        Object.assign(pull, { sha: headOf(8), comments: [sound(8)] });
        writeFileSync(world.statePath, JSON.stringify(state));
      }
    }
    return result;
  };
}

/** A world over `items`, its forge holding what each row in `rows` says, the rule requiring `ci` among it, and open #900 blocking each card numbered in `blocked`. */
function strandedWorld(t, items, rows = [], blocked = []) {
  const world = optionalWorld(t, 'minimal', { settings: settings(), items, plan: {} });
  seedRepositoryAt(world.statePath, {
    rules: CI,
    issues: items.map((each) => ({ number: each.number, title: each.title, body: each.body, labels: each.labels, comments: rows.find((row) => row.card.number === each.number)?.issue ?? [], ...(blocked.includes(each.number) && { blockedBy: [{ number: 900, state: 'OPEN' }] }) })),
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

/** The lines of `text` naming card `number` under any of `plan`'s headings, each as its heading. */
const headingsOf = (text, number) => text.split('\n').filter((line) => new RegExp(`^\\s*(pull|refuse|escalated|next)\\s+#${number}\\b`).test(line)).map((line) => line.trim().split(/\s/)[0]);

// proves R-SCHED-149
test('for each row of the table "Cards nothing would pull", plan names the card with who acts next and what the row names, and writes nothing', async (t) => {
  for (const row of ROWS) {
    await t.test(row.row, async (t) => {
      const world = strandedWorld(t, [row.card], [row]);
      row.arrange?.(world);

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

// proves R-SCHED-149, R-SCHED-153, R-SCHED-18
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
  assert.deepEqual(headingsOf(ran.text, 30), ['next'], 'the Ready card the next run would pull were admission open is named once, and not as a pull');
  assert.deepEqual(nextOf(ran.text, 30), ['the owner: admission is closed'], ran.text);
  assert.match(ran.text.split('\n')[0], /the board holds work: 1 card waits on its author, 2 cards wait on the owner$/, ran.text);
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

/** Each node of `node`, a parsed module, with the node holding it, depth first. */
function* nodesOf(node, parent = null) {
  yield [node, parent];
  for (const value of Object.values(node)) {
    for (const child of Array.isArray(value) ? value : [value]) {
      if (child !== null && typeof child === 'object' && typeof child.type === 'string') yield* nodesOf(child, node);
    }
  }
}

/** The value of `node` where it is a string written as a literal, and otherwise undefined. */
const literal = (node) => (node?.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined);

/**
 * The codes of L2's `ignore` answers in `src/workflow/`, read from each module's syntax, so its
 * layout and quoting do not matter: each object whose `action` is `'ignore'`, given to `coded`
 * as its answer under a literal code. An ignore written any other way is listed in `unread`.
 */
function ignoresInWorkflow() {
  const directory = new URL('../src/workflow/', import.meta.url);
  const codes = new Set();
  const unread = [];
  for (const name of readdirSync(directory).filter((each) => each.endsWith('.mjs'))) {
    const program = parse(readFileSync(new URL(name, directory), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    const holders = new Map([...nodesOf(program)].map(([node, parent]) => [node, parent]));
    for (const [node] of holders) {
      if (node.type !== 'ObjectExpression') continue;
      const ignores = node.properties.some((property) => property.type === 'Property' && (property.key.name ?? property.key.value) === 'action' && literal(property.value) === 'ignore');
      if (!ignores) continue;
      const call = holders.get(node);
      const code = call?.type === 'CallExpression' && call.callee.name === 'coded' && call.arguments[1] === node ? literal(call.arguments[0]) : undefined;
      if (code === undefined) unread.push(`${name}:${node.loc.start.line}`);
      else codes.add(code);
    }
  }
  return { codes, unread };
}

/** The reason codes the table "Cards nothing would pull" gives a row, and those the card's "Read at" bullet rules out. */
const TABLED = ['coverage-returned', 'owner-owed', 'gate-refuses', 'mergeability-unknown', 'diff-refused', 'judges-settled', 'no-kind'];
const RULED_OUT = ['judge-ended', 'panel-ended', 'status-issue', 'escalated'];

/**
 * Cards carrying the hand label: in Ready with the epic label, in Ready with no kind selecting it,
 * and in Review with the epic label.
 */
const HANDED = [card(40, 'Ready', { labels: ['hand-work', 'type:epic', 'type:change'] }), card(41, 'Ready', { labels: ['hand-work'] }), card(42, 'Review', { labels: ['hand-work', 'type:epic', 'type:change'] })];

/** Cards in columns Rigger does not work, one an epic. */
const OUTSIDE = [card(50, 'Backlog'), card(51, 'Done'), card(52, 'Backlog', { labels: ['type:epic', 'type:change'] })];

// proves R-SCHED-149, R-SCHED-152, R-SCHED-153, R-SCHED-154, R-SCHED-155, R-SCHED-156
test('plan names each card on the board in a column Rigger works exactly once, and L2 has no reason to leave a card out of a pull that the table gives no row', async (t) => {
  const { codes, unread } = ignoresInWorkflow();
  assert.deepEqual(unread, [], 'every ignore in src/workflow is a coded answer the guard can read');
  assert.deepEqual([...codes].sort(), [...TABLED, ...RULED_OUT].sort(), 'each reason L2 leaves a card out of a pull for has a row or is ruled out, and each listed reason is L2\'s');
  const items = [...ROWS.map((row) => row.card), ESCALATED, card(30, 'Ready'), card(31, 'Ready', { body: 'Why this matters, and nothing more.' }), ...HANDED, ...OUTSIDE];
  const world = strandedWorld(t, items, ROWS);
  for (const row of ROWS) row.arrange?.(world);

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  for (const { number } of items) {
    const expected = [...HANDED, ...OUTSIDE].some((each) => each.number === number) ? [] : [{ 30: 'pull', 31: 'refuse', 5: 'escalated' }[number] ?? 'next'];
    assert.deepEqual(headingsOf(ran.text, number), expected, `card #${number}: ${ran.text}`);
  }
  assert.deepEqual(ran.writes, []);
});

// proves R-SCHED-155, R-SCHED-44
test('given a card in Ready carrying a hand label and the epic label, and one carrying a hand label that no kind selects, plan names neither', async (t) => {
  const world = strandedWorld(t, HANDED);

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  assert.doesNotMatch(ran.text, /#4[012]\b/, ran.text);
  assert.deepEqual(ran.writes, []);
});

/** The line `plan` prints first, less what precedes what it says of the board. */
const boardSaid = (text) => text.split('\n')[0].replace(/^rigger plan: from board 3, nothing would be pulled(, and refuses \d+ cards?)?; /, '');

// proves R-SCHED-151
test('given no card to pull, once says what plan says of the same board, a run with no clock says nothing of it, and each exits 0', async (t) => {
  const rows = ROWS.filter(({ row }) => ['T1', 'T2'].includes(row));
  for (const [what, items, held, closed] of [
    ['a board holding work', [...rows.map((row) => row.card), ESCALATED, card(31, 'Ready', { body: 'Why this matters, and nothing more.' })], rows],
    ['an empty board', [card(20, 'Backlog')], []],
    ['admission closed', [...rows.map((row) => row.card), card(30, 'Ready')], rows, true],
  ]) {
    await t.test(what, async (t) => {
      const world = strandedWorld(t, items, held);
      if (closed) seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));
      const planned = await world.plan();
      assert.equal(planned.code, 0, planned.text);

      const once = await world.start();
      const run = await world.start(optionalRun);

      for (const [verb, ran] of [['once', once], ['run', run]]) {
        assert.equal(ran.code, 0, ran.text);
        const lines = ran.text.split('\n');
        const opening = closed ? `rigger ${verb}: admission is closed by owner: owner pause; time 1760000000123` : `rigger ${verb}: from board 3, no card was pullable`;
        assert.ok(lines.includes(opening), ran.text);
        const expected = `rigger once: ${boardSaid(planned.text)}${what === 'a board holding work' ? ', 1 card refused' : ''}`;
        assert.deepEqual(lines.filter((line) => line.includes('the board holds')), verb === 'once' ? [expected] : [], `${ran.text}\n${planned.text}`);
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

/** An epic in Ready: a card on the board that no poll pulls or refuses. */
const EPIC = card(9, 'Ready', { labels: ['type:epic', 'type:change'] });

/** A world over `items` whose `clock` keeps `rigger run` up, its forge holding `repository` and its agents acting as `plan` says. */
function heldWorld(t, items, repository = {}, plan = {}, clock = QUIET_CLOCK) {
  const world = optionalWorld(t, 'minimal', { settings: { ...settings(), clock }, items, plan });
  seedRepositoryAt(world.statePath, repository);
  return world;
}

/** How many drains `world`'s run has fired, by its trigger events. */
const drainsOf = (world) => world.events().filter((event) => event.layer === 'L3' && event.event === 'trigger' && event.trigger === 'drain').length;

/** How a clock-held run says what its first poll found the board to hold: of that poll's read, in the words of `plan`. */
const FIRST_POLL = 'rigger run: as its first poll read it, the board holds';

/** Starts a clock-held run over `world` and waits until its first poll has settled and it waits on its clock. */
async function firstPoll(world) {
  world.start(optionalRun);
  await optionalUntil(() => world.settled() || (pullsOf(world) > 0 && world.written.length > 0 && world.clock.pending() > 0));
  return world.written.join('\n').split('\n');
}

// proves R-SCHED-151
test('a clock-held run whose first poll finds no card to pull says what the board holds there, admission open or closed', async (t) => {
  for (const [what, closed, opening] of [
    ['open', false, 'rigger run: from board 3, no card was pullable'],
    ['closed', true, 'rigger run: admission is closed by owner: owner pause; time 1760000000123'],
  ]) {
    await t.test(what, async (t) => {
      const world = heldWorld(t, [EPIC]);
      if (closed) seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));

      assert.deepEqual(await firstPoll(world), [opening, `${FIRST_POLL} work: 1 card is not Rigger's work`]);

      const ended = await world.stop();
      assert.equal(ended.code, 0, ended.text);
    });
  }
});

// proves R-SCHED-151
test('a clock-held run whose first poll finds no card to pull and cannot record its drain says that failure and then what the board holds', async (t) => {
  const world = heldWorld(t, [EPIC]);
  const events = join(world.consumer, '.rigger', 'events.jsonl');
  const forge = world.store.answer;
  let held;
  world.store.answer = async (args, context) => {
    if (held === undefined && pullsOf(world) > 0) {
      held = readFileSync(events);
      // A directory where the record belongs refuses every append, whoever runs the test.
      rmSync(events);
      mkdirSync(events);
    }
    return forge(args, context);
  };

  world.start(optionalRun);
  await optionalUntil(() => world.settled() || world.written.length > 0);

  assert.notEqual(held, undefined, 'the first poll had begun when the record refused');
  const lines = world.written[0].split('\n');
  assert.equal(lines.length, 2, world.written[0]);
  assert.match(lines[0], /refused to record the drain trigger/);
  assert.equal(lines[1], `${FIRST_POLL} work: 1 card is not Rigger's work`);
  rmdirSync(events);
  writeFileSync(events, held);
  assert.equal((await world.stop()).code, 1);
});

/** What a clock-held run printed of a clock's firing during its first poll: its config's trigger, the lines written, and the status they give. */
const FIRED = [
  { before: 'nothing', printed: [], code: 0 },
  { before: 'a report', trigger: { job: 'report' }, printed: [/^rigger report: /], code: 0 },
  { before: 'a firing\'s failure', trigger: { card: { title: 'Daily check', labels: ['type:change'], acceptance: '- The check writes a result.' } }, printed: [/could not read its newest number: .*the forge is unavailable/], code: 1 },
];

/**
 * A world whose clock-held run is in its first poll, its read of the board not yet answered, when
 * the clock fires `trigger`, if any, and `then` acts. Where `unread`, that read then fails.
 */
function duringFirstPoll(t, items, { trigger, then = () => {}, unread = false }) {
  // Without a trigger to fire, the one the clock holds is not due in this test.
  const clock = { poll: 1000, triggers: { daily: { interval: 86400000, anchor: '2026-10-29T12:01Z', catchUp: 'skip', ...(trigger ?? { job: 'report' }) } } };
  const world = heldWorld(t, items, {}, {}, clock);
  const answer = world.store.answer;
  // `gh` answers a failed request with its status on standard error and exit 1.
  const unavailable = (what) => ({ status: 1, stdout: '', stderr: `gh: ${what} is unavailable (HTTP 503)\n` });
  let firing = false;
  let acted = false;
  world.store.answer = async (args, context) => {
    if (firing) return unavailable('the forge');
    if (acted || pullsOf(world) === 0) return answer(args, context);
    acted = true;
    if (trigger !== undefined) {
      firing = trigger.card !== undefined;
      await world.clock.advance(world.clock.now() + 60000);
      firing = false;
    }
    then(world);
    return unread ? unavailable('the board') : answer(args, context);
  };
  return world;
}

/** Closes admission in `world`'s state directory, as the owner's hold does. */
const pauseClaims = (world) => seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));
/** Leaves in `world`'s record of process groups a sign of an earlier dispatch's process, one L1 could not read. */
const signOfEarlier = (world) => writeFileSync(recordPath(join(world.consumer, '.rigger')), JSON.stringify([{ group: 900000001, started: 1793275200, dispatch: 'd-earlier', settled: true, unread: [{ kind: 'dispatch', reason: 'ps failed' }] }]));
const PAUSED = 'rigger run: admission is closed by owner: owner pause; time 1760000000123';

// proves R-SCHED-151
test('a clock-held run that prints a clock\'s firing during its first poll and goes on says what the board holds once, as that poll ends', async (t) => {
  const HELD = `${FIRST_POLL} work: 1 card is not Rigger's work`;
  for (const { before, trigger, printed } of FIRED.filter((each) => each.trigger !== undefined)) {
    for (const closed of [false, true]) {
      await t.test(`${before} printed, admission ${closed ? 'closed' : 'open'}`, async (t) => {
        const world = duringFirstPoll(t, [EPIC], { trigger });
        if (closed) pauseClaims(world);
        world.start(optionalRun);
        await optionalUntil(() => world.settled() || (world.written.length > printed.length && world.clock.pending() > 0));

        assert.match(world.written[0], printed[0]);
        assert.deepEqual(world.written.slice(1).flatMap((text) => text.split('\n')), [closed ? PAUSED : 'rigger run: from board 3, no card was pullable', HELD]);
        assert.doesNotMatch((await saidAtNextPoll(world)).join('\n'), /as its first poll read it/);
        assert.doesNotMatch((await world.stop()).text, /the board holds/);
      });
    }
  }
});

/** A failed request, as `gh` answers one: its status on standard error and exit 1. */
const UNAVAILABLE = { status: 1, stdout: '', stderr: 'gh: the forge is unavailable (HTTP 503)\n' };
/** How many cards the run in `world` has moved. */
const movesOf = (world) => world.state().writes.filter(({ operation }) => operation === 'moveItem').length;
/** Lets everything ready to run do so, for many turns of the event loop. */
const turns = async () => { for (let turn = 0; turn < 50; turn += 1) await new Promise((resolve) => { setImmediate(resolve); }); };
const isMove = (args) => args.join(' ').includes('updateProjectV2ItemFieldValue');

/**
 * What the board can go through once the first poll has read it: each names whether the clock's
 * firing has opened a card by the time the poll ends, how many moves the board has taken by then,
 * what `reached` waits for, and how the forge answers a request of that firing, given `ask`, its own
 * answer, and `released`, which settles once the poll's line is read.
 */
const AFTER_READ = [
  { what: 'a person moves a card to Ready', opens: false, moves: 0, then: (world) => changeForge(world, ({ model }) => model.items.push(card(12, 'Ready'))) },
  { what: 'the clock\'s card is placed and its firing has finished', moves: 1, reached: (world) => world.events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'card') },
  { what: 'the clock\'s card is moved and its issue history is still being read', moves: 1,
    stops: (args) => args.join(' ').includes('userContentEdits('), answer: async (ask, released) => { await released; return ask(); } },
  { what: 'the clock\'s move is sent and has no reply yet', moves: 0, stops: isMove, answer: async (ask, released) => { await released; return ask(); } },
  { what: 'the clock\'s move is made and its reply is not yet back', moves: 1, stops: isMove, answer: async (ask, released) => { const reply = await ask(); await released; return reply; } },
  { what: 'the clock\'s move is made and its reply is lost', moves: 1, stops: isMove, answer: async (ask) => { await ask(); return UNAVAILABLE; }, reached: (world) => world.written.some((text) => text.includes('stayed pending')) },
];

// proves R-SCHED-151
test('a clock-held run says for its first poll what the board held as that poll read it, whatever changed after the read', async (t) => {
  const OPENED = 'rigger run: from board 3, no card was pullable';
  const clock = { poll: 1000, triggers: { daily: { interval: 86400000, anchor: '2026-10-29T12:01Z', catchUp: 'skip', card: { title: 'Daily check', labels: ['type:change'], acceptance: '- The check writes a result.' } } } };
  for (const { board, items = [], closed = false, held } of [
    { board: 'admission open, no work', held: 'no work' },
    { board: 'admission open, an epic', items: [EPIC], held: 'work: 1 card is not Rigger\'s work' },
    { board: 'admission closed, no work', closed: true, held: 'no work' },
    { board: 'admission closed, one card in Ready', closed: true, items: [card(10, 'Ready')], held: 'work: 1 card waits on the owner' },
  ]) {
    for (const { what, opens = true, moves, stops, answer: replies, reached, then } of AFTER_READ) {
      await t.test(`${board}: ${what}`, async (t) => {
        const world = heldWorld(t, [card(8, 'Backlog'), ...items], { issues: [], pullRequests: [] }, {}, clock);
        if (closed) pauseClaims(world);
        const forge = world.store.answer;
        const { promise: released, resolve: release } = Promise.withResolvers();
        let [read, stopped, firing] = [false, false, undefined];
        world.store.answer = async (args, context) => {
          const ask = () => forge(args, context);
          if (read && !stopped && stops?.(args)) {
            const reply = replies(ask, released);
            await turns();
            stopped = true;
            return reply;
          }
          if (read || pullsOf(world) === 0 || !args.join(' ').includes('items(')) return ask();
          read = true;
          const asRead = await ask();
          then?.(world);
          if (opens) firing = world.clock.advance(world.clock.now() + 60000);
          if (opens) await optionalUntil(() => (reached === undefined ? stopped : reached(world)));
          return asRead;
        };
        const said = () => world.written.flatMap((text) => text.split('\n')).filter((line) => line.includes('the board holds'));
        const opening = closed ? PAUSED : OPENED;
        const poll = () => world.written.find((text) => text.startsWith(opening));

        try {
          world.start(optionalRun);
          await optionalUntil(() => world.settled() || poll() !== undefined);

          assert.ok(read, 'the first poll read the board');
          assert.equal(movesOf(world), moves, 'the board had taken this many moves as the line was written');
          assert.deepEqual(poll()?.split('\n'), [opening, `${FIRST_POLL} ${held}`]);
        } finally {
          release();
        }
        await firing;
        assert.equal(said().length, 1, world.written.join('\n'));
        assert.doesNotMatch((await world.stop()).text, /the board holds/);
      });
    }
  }
});

// proves R-SCHED-151
test('N6: a clock-held run stopped before its first poll ends prints as it ends what that poll found, and never what the board holds, whatever a clock\'s firing printed first', async (t) => {
  const UNACCEPTED = card(8, 'Ready', { body: 'Why this matters, and nothing more.' });
  const REFUSED = '  refuse  #8  missing acceptance: no plain `- ` bullet under a heading that is exactly `Acceptance`';
  const IDLE = 'rigger run: from board 3, no card was pullable';
  const SIGN = 'rigger run: signs of an earlier dispatch\'s process: [{"kind":"read","reason":"ps failed","dispatch":"d-earlier"}]';
  const stray = (world) => seed(join(world.consumer, '.rigger'), 'stray.json', closerText());
  // What each state's first poll found, as the run ends on it: `quiet` where a firing printed first.
  for (const { state, items = [EPIC], arrange = () => {}, unread = false, found, quiet = found, code = 0, signed } of [
    { state: 'admission open', found: () => [IDLE], quiet: () => [], signed: [SIGN] },
    { state: 'a refused card', items: [EPIC, UNACCEPTED], found: () => [IDLE, REFUSED], signed: [SIGN, REFUSED] },
    { state: 'admission closed', arrange: pauseClaims, found: () => [PAUSED], signed: [SIGN] },
    { state: 'admission unreadable', arrange: stray, found: (world) => [`rigger run: admission cannot be read: ${join(world.consumer, '.rigger', 'admission', 'stray.json')} (no closer form)`], code: 1, signed: [SIGN] },
    // A read that fails ends the pull before it looks for signs, so no sign ends the run there.
    { state: 'the board unread', unread: true, found: () => ['rigger run: readColumns on board 3 failed: asking for acme\'s board 3, gh: the board is unavailable (HTTP 503)'], code: 1 },
  ]) {
    for (const fired of FIRED) {
      for (const [how, then, said, ends] of [
        ['stopped', (world) => world.controller.abort(), fired.trigger === undefined ? found : quiet, code],
        ...(signed === undefined ? [] : [['ended by a sign', signOfEarlier, () => signed, 1]]),
      ]) {
        await t.test(`${state}, ${fired.before} printed, ${how}`, async (t) => {
          const world = duringFirstPoll(t, items, { trigger: fired.trigger, then, unread });
          arrange(world);

          const ended = await world.start(optionalRun);

          assert.equal(pullsOf(world), 1, 'the first poll was the only pull');
          assert.equal(world.written.length, fired.printed.length, world.written.join('\n'));
          for (const [at, line] of fired.printed.entries()) assert.match(world.written[at], line);
          assert.doesNotMatch(world.written.join('\n'), /the board holds/);
          assert.deepEqual(ended.text === '' ? [] : ended.text.split('\n'), said(world));
          assert.equal(ended.code, Math.max(ends, fired.code));
        });
      }
    }
  }
});

/** What `world`'s run writes at its next poll, as lines, once `change` has changed what its forge or its host holds. */
async function saidAtNextPoll(world, change = () => {}) {
  change();
  const before = world.written.length;
  await nextPoll(world);
  return world.written.slice(before).flatMap((text) => text.split('\n'));
}

/** Rewrites what `world`'s fake forge holds, as `change` changes it. */
function changeForge(world, change) {
  const state = world.state();
  change(state);
  writeFileSync(world.statePath, JSON.stringify(state));
}

// proves R-SCHED-158
test('N1: a later poll that finds nothing to pull says what changed of the board, and a new refusal with it', async (t) => {
  const world = heldWorld(t, [EPIC, card(8, 'Backlog', { body: 'Why this matters, and nothing more.' })]);
  await firstPoll(world);
  const later = (what) => `rigger run: as this poll read it, the board holds ${what}`;

  assert.deepEqual(await saidAtNextPoll(world), [], 'nothing changed');
  assert.deepEqual(await saidAtNextPoll(world, () => changeForge(world, ({ model }) => model.items.push(card(7, 'Ready', { labels: EPIC.labels })))), [later("work: 2 cards are not Rigger's work")], 'the board changed');
  const refused = await saidAtNextPoll(world, () => changeForge(world, ({ model }) => { model.items.find(({ number }) => number === 8).column = 'Ready'; }));

  assert.equal(refused[0], later("work: 2 cards are not Rigger's work, 1 card refused"), refused.join('\n'));
  assert.match(refused[1], /#8\b.*acceptance/);
  await world.stop();
});

// proves R-SCHED-158
test('N2: a later poll with admission unreadable names the path each time, and one with it closed by the same closer only what changes of the board', async (t) => {
  const toBacklog = (world) => () => changeForge(world, ({ model }) => { model.items[0].column = 'Backlog'; });
  await t.test('closed', async (t) => {
    const world = heldWorld(t, [EPIC]);
    seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));
    await firstPoll(world);

    assert.deepEqual(await saidAtNextPoll(world), []);
    assert.deepEqual(await saidAtNextPoll(world, toBacklog(world)), ['rigger run: as this poll read it, the board holds no work']);
    assert.deepEqual(await saidAtNextPoll(world), []);
    await world.stop();
  });
  await t.test('unreadable', async (t) => {
    const world = heldWorld(t, [EPIC]);
    seed(join(world.consumer, '.rigger'), 'stray.json', closerText());
    await firstPoll(world);
    for (const change of [undefined, toBacklog(world), undefined]) {
      const said = await saidAtNextPoll(world, change);
      assert.equal(said.length, 1, said.join('\n'));
      assert.match(said[0], /stray\.json/);
    }
    await world.stop();
  });
});

// proves R-SCHED-151
test('N3: every later poll whose read of the board fails, or whose trigger event the sink refuses, prints that failure and never what the board holds', async (t) => {
  await t.test('its read of the board fails', async (t) => {
    const world = heldWorld(t, [EPIC]);
    const answer = world.store.answer;
    let failing = false;
    // `gh` answers a failed request with its status on standard error and exit 1.
    world.store.answer = async (args, context) => (failing ? { status: 1, stdout: '', stderr: 'gh: the board is unavailable (HTTP 503)\n' } : answer(args, context));
    await firstPoll(world);
    failing = true;
    for (const poll of ['the first', 'the next']) {
      const said = await saidAtNextPoll(world);
      assert.equal(said.length, 1, `${poll}: ${said.join('\n')}`);
      assert.match(said[0], /the board is unavailable \(HTTP 503\)/);
    }
    await world.stop();
  });
  await t.test('the sink refuses its trigger event', async (t) => {
    const world = heldWorld(t, [EPIC]);
    await firstPoll(world);
    const events = join(world.consumer, '.rigger', 'events.jsonl');
    const held = readFileSync(events);
    // A directory where the record belongs refuses every append, whoever runs the test.
    rmSync(events);
    mkdirSync(events);
    for (const poll of [1, 2]) {
      const before = world.written.length;
      // The clock's wake settles once a poll that claims nothing has: no trigger event marks this one.
      await world.clock.advance(world.clock.now() + 1000);
      const said = world.written.slice(before).flatMap((text) => text.split('\n'));
      assert.equal(said.length, 1, `poll ${poll}: ${said.join('\n')}`);
      assert.match(said[0], /refused to record the pull trigger/);
    }
    rmdirSync(events);
    writeFileSync(events, held);
    await world.stop();
  });
});

// proves R-SCHED-158
test('N4: the first poll to find nothing to pull after the board refused a claim move prints that no card was pullable, and what the board holds', async (t) => {
  const world = heldWorld(t, [card(10, 'Ready'), EPIC]);
  const answer = world.store.answer;
  let refusing = true;
  world.store.answer = async (args, context) => (refusing && args.join(' ').includes('updateProjectV2ItemFieldValue') ? { status: 1, stdout: '', stderr: 'gh: the board refused the move (HTTP 403)\n' } : answer(args, context));
  const first = await firstPoll(world);
  assert.ok(first.some((line) => line.includes('the board refused the move')), first.join('\n'));
  assert.equal(drainsOf(world), 0, 'no drain has fired since the refused move');
  refusing = false;

  const said = await saidAtNextPoll(world, () => changeForge(world, ({ model }) => { model.items[0].column = 'Done'; }));

  assert.deepEqual(said, ['rigger run: from board 3, no card was pullable', "rigger run: as this poll read it, the board holds work: 1 card is not Rigger's work"]);
  assert.equal(drainsOf(world), 1);
  await world.stop();
});

// proves R-SCHED-151, R-SCHED-158
test('N5: the pull fired as a card frees its slot, finding nothing to pull, prints that card\'s outcome once and never what the board holds, which the next poll says', async (t) => {
  const later = (what) => `rigger run: as this poll read it, the board holds ${what}`;
  const [row] = ROWS;
  const returned = { rules: CI, issues: [{ number: 1, title: row.card.title, body: row.card.body, labels: row.card.labels, comments: [] }], pullRequests: [row.pull] };
  const refusal = { commentReplies: { 1: { status: '403', message: 'the forge refuses the comment' } } };
  const refused = "rigger run: card #1's return comment on its issue, for pull request #101 was refused: postIssueComment on issue #1 failed: gh: the forge refuses the comment (HTTP 403)";
  await t.test('a first poll that sets a card aside', async (t) => {
    const world = heldWorld(t, [row.card], { ...returned, ...refusal });
    assert.deepEqual(await firstPoll(world), [refused]);
    assert.equal(pullsOf(world), 2, 'the first poll, and the pull its freed slot fired');
    assert.deepEqual(await saidAtNextPoll(world), [later('work')]);
    assert.deepEqual(await saidAtNextPoll(world), []);
    await world.stop();
  });
  const plan = { 10: { engineer: { pr: true }, reviewer: { findings: true } } };
  /** What the run says of card #10, once its maker and its judge have ended. */
  const worked = (world) => [
    `rigger run: claimed #10 from board 3; its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review, in its workspace, ${join(world.workspaceRoot, 'rigger-10')}`,
    "rigger run: card #10's judge `reviewer` exited 0",
  ];
  await t.test('a first poll that works a card', async (t) => {
    const world = heldWorld(t, [card(10, 'Ready')], {}, plan);
    assert.deepEqual(await firstPoll(world), worked(world));
    assert.equal(pullsOf(world), 2, 'the first poll, and the pull its freed slot fired');
    assert.deepEqual(await saidAtNextPoll(world), [later('work: 1 card waits on the forge')]);
    assert.deepEqual(await saidAtNextPoll(world), []);
    await world.stop();
  });
  await t.test('a later poll that works a card', async (t) => {
    const world = heldWorld(t, [EPIC], {}, plan);
    await firstPoll(world);
    // The forge holds the issue the card is.
    const { title, body, labels } = card(10, 'Ready');
    changeForge(world, ({ model, repository }) => { model.items.push(card(10, 'Ready')); repository.issues.push({ number: 10, title, body, labels }); });
    const before = world.written.length;
    await nextPoll(world);
    await optionalUntil(() => world.settled() || world.written.length > before);
    assert.equal(pullsOf(world), 3, 'the first poll, the poll that claimed the card, and the pull its freed slot fired');
    assert.deepEqual(world.written.slice(before).flatMap((text) => text.split('\n')), worked(world));
    assert.deepEqual(await saidAtNextPoll(world), [later("work: 1 card waits on the forge, 1 card is not Rigger's work")]);
    assert.deepEqual(await saidAtNextPoll(world), []);
    await world.stop();
  });
});

/**
 * What `rigger run` with no clock says where card #3's merge waits on Rigger's own gate check until
 * the pull card #4's freed slot fires has read the board, and the forge then takes the merge,
 * answering the move to Done after it as `reply` gives it, given `ask`, its own answer. Answers the
 * world and the run.
 */
async function mergesAfterLastRead(t, reply) {
  const world = strandedWorld(t, [card(3, 'Review'), card(4, 'Review')]);
  seedRepositoryAt(world.statePath, { mergeable: { 103: 'MERGEABLE' },
    mergeReplies: { 103: { status: '405', message: 'Repository rule violations found\n\nRequired status check "rigger/gate" is failing.' } },
    pullRequests: [pullFor(3, [sound(3)]), pullFor(4, [], { merged: true })] });
  const forge = world.store.answer;
  let asking = 0;
  world.store.answer = async (args, context) => {
    const ask = () => forge(args, context);
    asking += 1;
    try {
      return await (isMove(args) && movesOf(world) === 1 ? reply(ask) : ask());
    } finally { asking -= 1; }
  };
  const pause = async () => {
    await optionalUntil(() => pullsOf(world) === 2);
    // The second pull has read once it has asked the forge nothing for many turns of the event loop.
    for (let quiet = 0; quiet < 50; quiet = asking === 0 ? quiet + 1 : 0) await new Promise((resolve) => { setImmediate(resolve); });
    changeForge(world, ({ repository }) => { delete repository.mergeReplies; });
  };
  const ran = await world.start((options) => optionalRun({ ...options, clock: { ...options.clock, pause } }));
  assert.equal(pullsOf(world), 2, 'no pull followed the merge');
  assert.equal(movesOf(world), 2, 'the board took both moves to Done');
  return { world, ran };
}

/** Answers a request as a forge that is unavailable does, where `failing` says so of its arguments. */
const failWhere = (world, failing) => {
  const forge = world.store.answer;
  world.store.answer = async (args, context) => (pullsOf(world) > 0 && failing(args) ? UNAVAILABLE : forge(args, context));
};

/** Has `act` act on `world` once, as its run's first pull reads the board. */
const duringFirstRead = (world, act) => {
  const forge = world.store.answer;
  let acted = false;
  world.store.answer = async (args, context) => {
    if (!acted && pullsOf(world) > 0) {
      acted = true;
      act(world);
    }
    return forge(args, context);
  };
};

test('a run with no clock says nothing of what the board holds, however it ends', async (t) => {
  const quiet = ({ world, ran }, says, code) => {
    assert.match(ran.text, says);
    assert.deepEqual(world.written, [], 'the run says what it says once, as it ends');
    assert.doesNotMatch(ran.text, /the board holds/);
    assert.equal(ran.code, code, ran.text);
  };
  await t.test('its merge ends after its last read, and the move to Done lands', async (t) => {
    quiet(await mergesAfterLastRead(t, (ask) => ask()), /card #3 merged pull request #103/, 0);
  });
  await t.test('its merge ends after its last read, and the reply to the move to Done is lost', async (t) => {
    quiet(await mergesAfterLastRead(t, async (ask) => { await ask(); return UNAVAILABLE; }), /card #3's move from review to done \(Done\) was refused/, 1);
  });
  const [row] = ROWS;
  const returned = { rules: CI, issues: [{ number: 1, title: row.card.title, body: row.card.body, labels: row.card.labels, comments: [] }], pullRequests: [row.pull] };
  const IDLE = /^rigger run: from board 3, no card was pullable$/;
  // What each state the rows N1 to N6 give a clock-held run comes to in a run with no clock.
  for (const { what, items = [EPIC], repository = {}, plan = {}, arrange = () => {}, says, code = 0, pulls = 1 } of [
    { what: 'idle over an empty board', items: [card(8, 'Backlog')], says: IDLE },
    { what: 'N1, idle over a card nothing pulls', says: IDLE },
    { what: 'N1, a refused card', items: [EPIC, card(8, 'Ready', { body: 'Why this matters, and nothing more.' })], says: /no card was pullable\n {2}refuse {2}#8 {2}missing acceptance/ },
    { what: 'N2, admission closed', arrange: pauseClaims, says: /admission is closed by owner: owner pause/ },
    { what: 'N2, admission unreadable', arrange: (world) => seed(join(world.consumer, '.rigger'), 'stray.json', closerText()), says: /admission cannot be read/, code: 1 },
    { what: 'N3, its read of the board fails', arrange: (world) => failWhere(world, () => true), says: /failed: .*the forge is unavailable/, code: 1 },
    { what: 'N4, the board refuses its claim move', items: [card(10, 'Ready'), EPIC], arrange: (world) => failWhere(world, isMove), says: /card #10.*the forge is unavailable/, code: 1 },
    { what: 'N5, a freed slot after a card is set aside', items: [row.card], repository: { ...returned, commentReplies: { 1: { status: '403', message: 'the forge refuses the comment' } } }, says: /the forge refuses the comment/, code: 1, pulls: 2 },
    { what: 'N5, a freed slot after a card is worked', items: [card(10, 'Ready'), EPIC], plan: { 10: { engineer: { pr: true }, reviewer: { findings: true } } }, says: /claimed #10 from board 3/, pulls: 2 },
    { what: 'N6, stopped during its first pull', arrange: (world) => duringFirstRead(world, () => world.controller.abort()), says: IDLE },
    { what: 'N6, a sign of an earlier dispatch\'s process', arrange: (world) => duringFirstRead(world, signOfEarlier), says: /signs of an earlier dispatch's process/, code: 1 },
  ]) {
    await t.test(what, async (t) => {
      const world = optionalWorld(t, 'minimal', { settings: settings(), items, plan });
      seedRepositoryAt(world.statePath, repository);
      arrange(world);
      const ran = await world.start(optionalRun);
      quiet({ world, ran }, says, code);
      assert.equal(pullsOf(world), pulls);
    });
  }
});

/**
 * Escalated cards whose pull requests the forge holds merged, which the next run would move to Done
 * were admission open: in Review, in the owner's column, and an epic carrying a hand label.
 */
const MERGED = [ESCALATED, card(15, 'Owner', { labels: ['type:change', 'rigger:escalated'] }), card(25, 'Review', { labels: ['type:change', 'type:epic', 'hand-work', 'rigger:escalated'] })];
const mergedRows = MERGED.map((each) => ({ card: each, pull: pullFor(each.number, [], { merged: true }) }));

// proves R-SCHED-154, R-SCHED-150, R-SCHED-151, R-ESCALATE-10
test('given admission closed or unreadable, a merged card carrying the escalation label is named and counted as escalated alone, by plan, once and a clock-held run\'s first poll', async (t) => {
  const line = 'the board holds work: 1 card waits on the owner, 3 cards escalated';
  const items = [...MERGED, card(30, 'Ready')];
  const planned = async (world) => {
    const ran = await world.plan();
    for (const { number } of MERGED) assert.deepEqual(headingsOf(ran.text, number), ['escalated'], ran.text);
    assert.deepEqual(headingsOf(ran.text, 30), ['next'], ran.text);
    assert.ok(ran.text.split('\n')[0].endsWith(`; ${line}`), ran.text);
    assert.deepEqual(ran.writes, []);
  };
  await t.test('closed, plan and once', async (t) => {
    const world = strandedWorld(t, items, mergedRows);
    seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));
    await planned(world);
    const once = await world.start();
    assert.equal(once.code, 0, once.text);
    assert.ok(once.text.split('\n').includes(`rigger once: ${line}`), once.text);
  });
  await t.test('unreadable, plan', async (t) => {
    const world = strandedWorld(t, items, mergedRows);
    seed(join(world.consumer, '.rigger'), 'stray.json', closerText());
    await planned(world);
  });
  await t.test('closed, a clock-held run', async (t) => {
    const world = optionalWorld(t, 'minimal', { settings: { ...settings(), clock: QUIET_CLOCK }, items, plan: {} });
    seedRepositoryAt(world.statePath, { pullRequests: mergedRows.map((row) => row.pull) });
    seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));
    const first = await firstPoll(world);
    assert.ok(first.includes(`rigger run: as its first poll read it, ${line}`), first.join('\n'));
    await world.stop();
  });
});

// proves R-SCHED-149
test('given a returned card in the owner\'s column whose author then changes the acceptance, plan shows its move to review and the judges dispatched there, and names no judge for a move that dispatches none', async (t) => {
  const [row] = ROWS;
  const owner = markerComment({ card: 1, pull: 101, head: headOf(1), body: ADMITTED, role: 'owner', coverage: 'insufficient', coverageReason: REASON });
  const said = (role, text) => ({ body: text.replaceAll('reviewer', role) });
  for (const [what, comments, issue] of [
    ['returned by its agent judge', row.pull.comments, row.issue],
    ['returned by the owner', [sound(1), owner, said('owner', pullReturn(1))], [said('owner', issueReturn(1))]],
  ]) {
    await t.test(what, async (t) => {
      const held = { ...row, card: card(1, 'Owner', { labels: ['type:spec'] }), pull: pullFor(1, comments), issue };
      const world = strandedWorld(t, [held.card], [held]);
      const before = await world.plan();
      assert.ok(nextOf(before.text, 1)[0]?.startsWith('its author: '), `the card is listed under its author first: ${before.text}`);
      const state = world.state();
      state.model.items[0].body = '## Acceptance\n\n- The widget turns green when pressed.\n';
      writeFileSync(world.statePath, JSON.stringify(state));

      const ran = await world.plan();

      assert.equal(ran.code, 0, ran.text);
      assert.deepEqual(nextOf(ran.text, 1), [], ran.text);
      assert.ok(ran.text.split('\n').includes('  pull    #1  move to review, then judges reviewer  (redo)'), ran.text);
      assert.deepEqual(ran.writes, []);
    });
  }
  for (const [what, comments, extra] of [
    ['its one judge owing no marker', [markerComment({ card: 2, pull: 102, head: headOf(2), body: ADMITTED, verdict: 'needs revision', items: ['unmet'], toSound: 'Turn it blue.' })], {}],
    ['its diff refused', [], { declined: 'the diff is too large', comparisonDeclined: 'the comparison is too large' }],
  ]) {
    await t.test(what, async (t) => {
      const held = { card: card(2, 'Owner', { labels: ['type:spec'] }), pull: pullFor(2, comments, extra) };
      const ran = await strandedWorld(t, [held.card], [held]).plan();

      assert.equal(ran.code, 0, ran.text);
      assert.ok(ran.text.split('\n').includes('  pull    #2  move to review  (redo)'), ran.text);
    });
  }
});

// proves R-LOOP-45
test('a clock-held run whose read of a returned card\'s issue fails at one poll names the failure, and says the return on the issue at the next poll that reads it', async (t) => {
  const [row] = ROWS;
  const world = optionalWorld(t, 'minimal', { settings: { ...settings(), clock: QUIET_CLOCK }, items: [row.card], plan: {} });
  seedRepositoryAt(world.statePath, {
    issues: [{ number: 1, title: row.card.title, body: row.card.body, labels: row.card.labels, comments: [] }],
    pullRequests: [row.pull],
  });
  const answer = world.store.answer;
  let failing = true;
  // `gh` answers a failed request with its status on standard error and exit 1.
  world.store.answer = async (args, context) => (failing && /issue\(number: 1\)\s*\{\s*comments\(/.test(args.join(' '))
    ? { status: 1, stdout: '', stderr: 'gh: issue comments unavailable (HTTP 503)\n' } : answer(args, context));
  const issued = () => world.state().repository.issues[0].comments.map(({ body }) => body);

  const first = await firstPoll(world);
  assert.ok(first.some((line) => /card #1\b.*issue comments unavailable \(HTTP 503\)/.test(line)), first.join('\n'));
  assert.deepEqual(issued(), []);

  failing = false;
  await nextPoll(world);
  assert.deepEqual(issued(), [issueReturn(1)], world.written.join('\n'));
  assert.equal(world.state().repository.pullRequests[0].comments.length, row.pull.comments.length, 'no second return on the pull request');
  await world.stop();
});

/** Fails, in `world`, the read of the blockers of each card numbered in `numbers`, as gh exiting non-zero does. */
function unreadBlockers(world, numbers) {
  const answer = world.store.answer;
  world.store.answer = async (args, context) => {
    const request = issueRequest(args);
    const failed = numbers.includes(request?.issue.number) && request.fields.some(({ name }) => name === 'blockedBy');
    return failed ? BLOCKER_READ_FAILURES['gh exits non-zero']() : answer(args, context);
  };
}

/** The words opening each line of `text` about card `number`, a blocked and an unread one among them. */
const wordsOf = (text, number) => entriesOf(text, number).map(([what]) => what);

// proves R-SCHED-149, R-SCHED-156
test('plan names a blocked Ready card, one whose blockers could not be read, and an epic whose blockers could not be read once each, and never with who acts next, in every state of admission', async (t) => {
  const items = [...ROWS.filter(({ row }) => row === 'T1').map((row) => row.card), card(60, 'Ready'), card(61, 'Ready'), card(62, 'Ready', { labels: ['type:epic', 'type:change'] }), card(30, 'Ready')];
  for (const [admission, prepare, open] of [
    ['open', () => {}, 'pull'],
    ['closed', (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' })), 'next'],
    ['unreadable', (state) => seed(state, 'stray.json', closerText()), 'next'],
  ]) {
    await t.test(admission, async (t) => {
      const world = strandedWorld(t, items, ROWS.filter(({ row }) => row === 'T1'), [60]);
      prepare(join(world.consumer, '.rigger'));
      unreadBlockers(world, [61, 62]);

      const ran = await world.plan();

      assert.deepEqual([1, 60, 61, 62, 30].map((number) => wordsOf(ran.text, number)), [['next'], ['blocked'], ['blocked'], ['unread'], [open]], ran.text);
      if (open === 'next') assert.match(ran.text.split('\n')[0], /the board holds work: 1 card waits on its author, 1 card waits on the owner$/, ran.text);
      assert.deepEqual(ran.writes, []);
    });
  }
});

// proves R-SCHED-150, R-SCHED-151, R-SCHED-148
test('given a board holding only blocked cards, plan and once say the board holds work, a run with no clock says nothing of it, and each exits 0', async (t) => {
  const world = strandedWorld(t, [card(60, 'Ready'), card(61, 'Ready')], [], [60, 61]);

  const planned = await world.plan();
  assert.equal(planned.code, 0, planned.text);
  assert.equal(planned.text.split('\n')[0], 'rigger plan: from board 3, nothing would be pulled, and holds back 2 cards for a blocker; the board holds work');
  for (const [verb, start] of [['once', undefined], ['run', optionalRun]]) {
    const ran = await world.start(start);
    assert.equal(ran.code, 0, ran.text);
    assert.deepEqual(ran.text.split('\n').filter((line) => line.includes('the board holds')), verb === 'once' ? ['rigger once: the board holds work'] : [], ran.text);
  }
});

// proves R-SCHED-150, R-SCHED-151, R-SCHED-156
test('given admission closed, a blocked card whose line of work the forge holds is counted as refused, and not as waiting on the owner, by plan and once', async (t) => {
  const line = { card: card(60, 'Ready'), pull: pullFor(60, [], { merged: true }) };
  const world = strandedWorld(t, [line.card], [line], [60]);
  seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText({ reason: 'owner pause' }));

  const planned = await world.plan();
  assert.equal(planned.code, 0, planned.text);
  assert.deepEqual(wordsOf(planned.text, 60), ['refuse', 'blocked'], planned.text);
  assert.equal(planned.text.split('\n')[0], 'rigger plan: from board 3, nothing would be pulled, and refuses 1 card, and holds back 1 card for a blocker; the board holds work');
  const once = await world.start();
  assert.equal(once.code, 0, once.text);
  assert.ok(once.text.split('\n').includes('rigger once: the board holds work: 1 card refused'), once.text);
});

// proves R-SCHED-157
test('plan names neither an epic nor a card no kind selects where a blocker holds it in Ready, and plan and once count neither, in every state of admission', async (t) => {
  const items = [card(70, 'Ready', { labels: ['type:epic', 'type:change'] }), card(71, 'Ready', { labels: [] }), card(9, 'Ready', { labels: ['type:epic', 'type:change'] })];
  for (const [admission, prepare, code] of [
    ['open', () => {}, 0],
    ['closed', (state) => seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' })), 0],
    ['unreadable', (state) => seed(state, 'stray.json', closerText()), 1],
  ]) {
    await t.test(admission, async (t) => {
      const world = strandedWorld(t, items, [], [70, 71]);
      prepare(join(world.consumer, '.rigger'));

      const ran = await world.plan();

      assert.equal(ran.code, code, ran.text);
      assert.doesNotMatch(ran.text, /#7[01]\b/, ran.text);
      assert.deepEqual(wordsOf(ran.text, 9), ['next'], 'the epic no blocker holds is still named');
      assert.equal(ran.text.split('\n')[0], 'rigger plan: from board 3, nothing would be pulled; the board holds work: 1 card is not Rigger\'s work');
      assert.deepEqual(ran.writes, []);
      if (admission === 'unreadable') return;
      const once = await world.start();
      assert.equal(once.code, 0, once.text);
      assert.ok(once.text.split('\n').includes('rigger once: the board holds work: 1 card is not Rigger\'s work'), once.text);
    });
  }
});

/**
 * Cards in Ready the ratified rows have `plan` name otherwise than once, by the rows E1 to E4 of
 * the card's section "Cards `plan` does not name exactly once", each with whether a blocker holds
 * it or its blockers read fails, and the word opening each line `plan` prints of it.
 */
const OTHERWISE = [
  ['E1, an epic', card(70, 'Ready', { labels: ['type:epic', 'type:change'] }), 'held', []],
  ['E1, no kind selecting it', card(71, 'Ready', { labels: [] }), 'held', []],
  ['E2, a hand-labelled epic', card(72, 'Ready', { labels: ['hand-work', 'type:epic', 'type:change'] }), 'held', []],
  ['E2, a hand label and no kind selecting it', card(73, 'Ready', { labels: ['hand-work'] }), 'held', []],
  ['E2, a hand-labelled epic, unread', card(74, 'Ready', { labels: ['hand-work', 'type:epic', 'type:change'] }), 'unread', ['unread']],
  ['E2, a hand label and no kind selecting it, unread', card(75, 'Ready', { labels: ['hand-work'] }), 'unread', ['unread']],
  ['E3, a hand label', card(76, 'Ready', { labels: ['hand-work', 'type:change'] }), 'held', ['refuse', 'blocked']],
  ['E3, its line of work on the forge', card(77, 'Ready'), 'held', ['pull', 'refuse', 'blocked']],
  ['E4, escalated', card(78, 'Ready', { labels: ['type:change', 'rigger:escalated'] }), 'unread', ['escalated', 'unread']],
  ['E4, refused', card(79, 'Ready', { body: 'Why this matters.' }), 'unread', ['refuse', 'blocked']],
];

// proves R-SCHED-149, R-SCHED-156, R-SCHED-157
test('plan reports each card the ratified rows name otherwise than once as those rows give, and says who acts next on none of them', async (t) => {
  const numbered = (read) => OTHERWISE.filter(([, , each]) => each === read).map(([, { number }]) => number);
  const line = { card: OTHERWISE.find(([what]) => what.startsWith('E3, its line'))[1], pull: pullFor(77, [], { merged: true }) };
  const world = strandedWorld(t, OTHERWISE.map(([, each]) => each), [line], numbered('held'));
  unreadBlockers(world, numbered('unread'));

  const ran = await world.plan();

  assert.equal(ran.code, 0, ran.text);
  for (const [what, { number }, , words] of OTHERWISE) assert.deepEqual(wordsOf(ran.text, number), words, `${what}: ${ran.text}`);
  assert.deepEqual(ran.writes, []);
});

// proves R-SCHED-143, R-LOOP-45
test('given one card\'s blockers and a returned card\'s issue comments both cannot be read, once fails naming the returned card, and where only the blockers cannot be read it goes on without that card', async (t) => {
  const [row] = ROWS;
  const world = strandedWorld(t, [row.card, card(61, 'Ready')], [row]);
  unreadBlockers(world, [61]);
  const answer = world.store.answer;
  let failing = true;
  world.store.answer = async (args, context) => (failing && /issue\(number: 1\)\s*\{\s*comments\(/.test(args.join(' '))
    ? { status: 1, stdout: '', stderr: 'gh: issue comments unavailable (HTTP 503)\n' } : answer(args, context));

  const failed = await world.start();
  assert.notEqual(failed.code, 0, failed.text);
  assert.match(failed.text, /card #1\b.*issue comments unavailable \(HTTP 503\)/, failed.text);

  failing = false;
  const ran = await world.start();
  assert.equal(ran.code, 0, ran.text);
  assert.ok(ran.text.split('\n').includes('rigger once: the board holds work: 1 card waits on its author'), ran.text);
  assert.deepEqual(world.state().model.items.map(({ column }) => column), ['Review', 'Ready'], 'neither run moved a card');
});

/**
 * The three reads of a card that the card's section "A read that fails while admission is shut"
 * names, each with the row of `ROWS` whose card and pull request reach it, the request that asks
 * for it, and the words naming it as failed.
 */
const FAILED_READS = [
  { read: 'a returned card\'s issue comments', from: 'T1', asks: /issue\(number: 1\)\s*\{\s*comments\(/,
    named: /card #1's read of its issue's comments failed\b.*HTTP 503/ },
  { read: 'a Review card\'s pull request comments', from: 'T3', asks: /pullRequest\(number: 103\)\s*\{\s*comments\(/,
    named: /card #3's read of the pull request's comments failed\b.*HTTP 503/ },
  { read: 'a Review card\'s mergeability', from: 'T3', asks: /pullRequest\(number: 103\)\s*\{\s*mergeable\b/,
    named: /card #3's read of the pull request's mergeability failed\b.*HTTP 503/ },
];

/**
 * `plan` over the card `failed` reads, beside a Ready card the next run would pull were nothing
 * wrong, with that read refused and `shut` seeding admission. It answers what `plan` said, the
 * admission directory, and what the board and the forge held before and after. A `plan` that
 * rejects instead of answering is read as saying its error and answering no status.
 */
async function planFailing(t, failed, shut = () => {}) {
  const row = ROWS.find((each) => each.row === failed.from);
  const world = strandedWorld(t, [row.card, card(30, 'Ready')], [row]);
  const state = join(world.consumer, '.rigger');
  shut(state);
  const forge = world.store.answer;
  world.store.answer = async (args, context) => (failed.asks.test(args.join(' ')) ? UNAVAILABLE : forge(args, context));
  const holds = () => {
    const { model, repository, writes } = world.state();
    return { model, repository, writes };
  };
  const before = holds();
  const ran = await world.plan().catch((threw) => ({ text: threw.message }));
  return { ran, admission: join(state, 'admission'), before, after: holds() };
}

/** Admission closed by the owner and by a hold, with each closer's line as `plan` words it, written out by hand. */
const CLOSED = {
  state: 'closed',
  shut: (state) => {
    seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }));
    seed(state, 'hold-b2.json', closerText({ reason: 'environment hold' }));
  },
  says: () => ['rigger plan: admission is closed by owner: owner pause; time 1760000000123',
    'rigger plan: admission is closed by hold: environment hold; time 1760000000123'],
};
/** Admission that cannot be read for each of `UNREADABLE`'s entries, with the path and cause `plan` names for each. */
const UNREAD = {
  state: 'cannot be read',
  shut: (state) => UNREADABLE.forEach(({ make }) => make(state)),
  says: (directory) => UNREADABLE.map(({ name, cause }) => `${join(directory, name)} (${cause})`),
};

// proves R-SCHED-18
test('for each row of the table "A read that fails while admission is shut", plan names the failed read and why admission is shut, shows no pull, exits non-zero and writes nothing', async (t) => {
  const [issue, comments, mergeability] = FAILED_READS;
  for (const [row, failed, admission] of [['A1', issue, CLOSED], ['A2', issue, UNREAD], ['A3', comments, CLOSED], ['A4', comments, UNREAD], ['A5', mergeability, CLOSED]]) {
    await t.test(`${row}: ${failed.read}, admission ${admission.state}`, async (t) => {
      const { ran, admission: directory, before, after } = await planFailing(t, failed, admission.shut);

      assert.match(ran.text, failed.named, ran.text);
      for (const said of admission.says(directory)) assert.ok(ran.text.includes(said), `${said} is not in: ${ran.text}`);
      assert.doesNotMatch(ran.text, /^\s*pull\b|would pull/m, ran.text);
      assert.equal(ran.code, 1, ran.text);
      assert.deepEqual(after, before);
    });
  }
});

test('with admission open, plan names each failed read of the table "A read that fails while admission is shut", says nothing of admission and exits non-zero', async (t) => {
  for (const failed of FAILED_READS) {
    await t.test(failed.read, async (t) => {
      const { ran } = await planFailing(t, failed);

      assert.match(ran.text, failed.named, ran.text);
      assert.doesNotMatch(ran.text, /admission/i, ran.text);
      assert.equal(ran.code, 1, ran.text);
    });
  }
});

/** How a clock-held run says what a poll after its first found the board to hold. */
const LATER = 'rigger run: as this poll read it, the board holds';
const holds = (what) => `${LATER} ${what}`;
const HELD_BY_HOLD = 'rigger run: admission is closed by hold: environment hold; time 1760000000123';
const EPIC_WORK = "work: 1 card is not Rigger's work";
const holdClaims = (world) => seed(join(world.consumer, '.rigger'), 'hold-b2.json', closerText({ reason: 'environment hold' }));
const resumeClaims = (world, name = 'owner-a1.json') => rmSync(join(world.consumer, '.rigger', 'admission', name));
const BACKLOG = card(8, 'Backlog');
const escalatedBacklog = () => card(8, 'Backlog', { labels: ['type:change', 'rigger:escalated'] });

/** Sets card `number`'s labels to `labels` and, where `column` is given, moves it there, on `world`'s board and its issue. */
function reshape(world, number, { labels, column }) {
  changeForge(world, ({ model, repository }) => {
    const item = model.items.find((each) => each.number === number);
    const issue = repository.issues.find((each) => each.number === number);
    if (labels !== undefined) item.labels = labels;
    if (labels !== undefined && issue !== undefined) issue.labels = labels;
    if (column !== undefined) item.column = column;
  });
}

/** The number of `world`'s runs' claims of card `number`. */
const claimsOf = (world, number) => world.events().filter((event) => event.layer === 'L3' && event.event === 'pull' && event.card === number).length;
/** How many L2 events `world`'s record holds, and how many writes its forge has taken. */
const touched = (world) => [world.events().filter((event) => event.layer === 'L2').length, world.state().writes.length];
/** How many comments card `number`'s issue and its pull request each hold. */
function commentsOn(world, number) {
  const { repository } = world.state();
  return [repository.issues.find((each) => each.number === number).comments.length, repository.pullRequests.find((each) => each.number === 100 + number).comments.length];
}
/** Fails, from now on, each read of `world`'s forge that `failing` matches. */
function failReads(world, failing) {
  const forge = world.store.answer;
  world.store.answer = async (args, context) => (failing.test(args.join(' ')) ? UNAVAILABLE : forge(args, context));
}

/** Waits, after the next poll, for what a poll that claimed a card writes once that card's work ends, and answers it as lines. */
async function saidByClaimingPoll(world, change) {
  change();
  const before = world.written.length;
  await nextPoll(world);
  await optionalUntil(() => world.settled() || world.written.length > before);
  return world.written.slice(before).flatMap((text) => text.split('\n'));
}

// proves R-SCHED-158
test('rows B1 to B6, B11 to B13, B16, B17 and B20: a later poll says only what differs of the board and the closers, and the next says nothing', async (t) => {
  for (const { row, items = [EPIC], closed = [], change, later } of [
    { row: 'B1', items: [BACKLOG], change: (world) => reshape(world, 8, { labels: ['type:change', 'rigger:escalated'] }), later: [] },
    { row: 'B2', items: [escalatedBacklog()], change: (world) => reshape(world, 8, { labels: ['type:change'] }), later: [] },
    { row: 'B3', items: [BACKLOG], closed: [pauseClaims], change: (world) => reshape(world, 8, { labels: ['type:change', 'rigger:escalated'] }), later: [] },
    { row: 'B4', items: [escalatedBacklog()], change: (world) => reshape(world, 8, { column: 'Ready' }), later: [holds('work: 1 card escalated')] },
    { row: 'B5', items: [EPIC, BACKLOG], change: (world) => reshape(world, 8, { labels: ['type:change', 'rigger:escalated'] }), later: [holds(`${EPIC_WORK}, 1 card escalated`)] },
    { row: 'B11', closed: [pauseClaims], change: holdClaims, later: [HELD_BY_HOLD, PAUSED] },
    { row: 'B12', closed: [pauseClaims], change: (world) => resumeClaims(world), later: [] },
    { row: 'B16', change: pauseClaims, later: [PAUSED] },
    { row: 'B17', closed: [pauseClaims], change: (world) => changeForge(world, ({ model }) => model.items.push(card(7, 'Ready', { labels: EPIC.labels }))), later: [holds('work: 2 cards are not Rigger\'s work')] },
    { row: 'B20', closed: [pauseClaims, holdClaims], change: (world) => resumeClaims(world), later: [HELD_BY_HOLD] },
  ]) {
    await t.test(row, async (t) => {
      const world = heldWorld(t, items);
      for (const shut of closed) shut(world);
      await firstPoll(world);

      const said = await saidAtNextPoll(world, () => change(world));

      assert.deepEqual(said.sort(), later.sort());
      assert.deepEqual(await saidAtNextPoll(world), []);
      await world.stop();
    });
  }
  await t.test('B6: a status issue attached to the hold renames its file, and nothing is said', async (t) => {
    const world = heldWorld(t, [EPIC]);
    holdClaims(world);
    const forge = world.store.answer;
    let refusing = true;
    world.store.answer = async (args, context) => (refusing && args.join(' ').includes('repos/acme/widgets/issues') && args.includes('POST') ? UNAVAILABLE : forge(args, context));
    await firstPoll(world);
    const admission = () => readdirSync(join(world.consumer, '.rigger', 'admission'));
    assert.doesNotMatch(admission().join(), /-issue-/, 'the hold has no status issue yet');
    refusing = false;

    assert.deepEqual(await saidAtNextPoll(world), []);
    assert.match(admission().join(), /^hold-b2.*-issue-\d+\.json$/);
    assert.deepEqual(await saidAtNextPoll(world), []);
    await world.stop();
  });
  await t.test('B13: a failed read of the board is said, and nothing once it succeeds unchanged', async (t) => {
    const world = heldWorld(t, [EPIC]);
    const forge = world.store.answer;
    let failing = false;
    world.store.answer = async (args, context) => (failing ? UNAVAILABLE : forge(args, context));
    await firstPoll(world);
    failing = true;
    const said = await saidAtNextPoll(world);
    assert.equal(said.length, 1, said.join('\n'));
    assert.match(said[0], /the forge is unavailable/);
    failing = false;

    assert.deepEqual(await saidAtNextPoll(world), []);
    assert.deepEqual(await saidAtNextPoll(world), []);
    await world.stop();
  });
});

// proves R-SCHED-158
test('row B18: a later poll whose hold notice fails says that failure alone', async (t) => {
  const world = heldWorld(t, [EPIC, card(77, 'Owner', { labels: ['rigger:status'] })]);
  seed(join(world.consumer, '.rigger'), 'hold-a1-issue-77.json', closerText({ reason: 'Rigger held claims' }));
  failReads(world, /issue\(number: 77\)/);
  await firstPoll(world);

  const said = await saidAtNextPoll(world);

  assert.equal(said.length, 1, said.join('\n'));
  assert.match(said[0], /^rigger run: the notice for hold a1 failed to read issue #77's state: /);
  await world.stop();
});

// proves R-SCHED-158
test('row B21: after a hold the run placed and named, the next poll says the board line and no closer', async (t) => {
  // A required step that fails at both attempts has L2 hold the card.
  const config = { ...settings(), clock: QUIET_CLOCK, provisioning: { probe: { run: 'false', required: true } } };
  config.kinds.change.provisioning = ['probe'];
  const world = optionalWorld(t, 'minimal', { settings: config, items: [BACKLOG], plan: {}, stepExit: 1 });
  seedRepositoryAt(world.statePath, {});
  await firstPoll(world);
  const claimed = await saidByClaimingPoll(world, () => changeForge(world, ({ model }) => model.items.push(card(10, 'Ready'))));
  assert.ok(claimed.some((line) => line.startsWith('rigger run: admission is closed by hold: ')), claimed.join('\n'));

  const said = await saidAtNextPoll(world);

  assert.deepEqual(said, [holds('work: 1 card waits on the owner')]);
  assert.deepEqual(await saidAtNextPoll(world), []);
  await world.stop();
});

// proves R-SCHED-158
test('row B22: a card a clock\'s firing places after a poll has read the board shows at the next poll, not that one', async (t) => {
  const clock = { poll: 1000, triggers: { daily: { interval: 86400000, anchor: '2026-10-29T12:01Z', catchUp: 'skip', card: { title: 'Daily check', labels: ['type:change'], acceptance: '- The check writes a result.' } } } };
  const world = heldWorld(t, [EPIC], { issues: [], pullRequests: [] }, {}, clock);
  pauseClaims(world);
  await firstPoll(world);
  const forge = world.store.answer;
  let fired;
  // The fake board's item for an added issue holds no body, where GitHub's holds the issue's: each
  // answer after the firing carries it.
  const withBody = (answer) => (fired === undefined ? answer : { ...answer,
    stdout: answer.stdout?.replace('"title":"","body":""', `"title":"Daily check","body":${JSON.stringify(world.state().repository.issues[0]?.body ?? '')}`) });
  world.store.answer = async (args, context) => {
    if (fired !== undefined || !args.join(' ').includes('items(')) return withBody(await forge(args, context));
    const asRead = await forge(args, context);
    fired = world.clock.advance(world.clock.now() + 60000);
    await optionalUntil(() => world.events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'card'));
    return asRead;
  };

  assert.deepEqual(await saidAtNextPoll(world), []);
  await fired;
  assert.deepEqual(await saidAtNextPoll(world), [holds("work: 1 card waits on the owner, 1 card is not Rigger's work")]);
  await world.stop();
});

/** Row T1's card, S: in Review, its acceptance returned on its pull request, the forge refusing the comment on its issue. */
const [STRANDED] = ROWS;
const refusedComment = { 1: { status: '403', message: 'the forge refuses the comment' } };
const issueOf = (each) => ({ number: each.number, title: each.title, body: each.body, labels: each.labels, comments: [] });
const strandedRepository = (items) => ({ rules: CI, pullRequests: [STRANDED.pull], commentReplies: refusedComment, issues: items.map(issueOf) });
/** S's issue gains the return comment that was missing. */
const returnSaid = (world) => changeForge(world, ({ repository }) => repository.issues.find(({ number }) => number === 1).comments.push(...STRANDED.issue));
const gainsEpic = (world) => reshape(world, 1, { labels: [...STRANDED.card.labels, 'type:epic'] });

/** A clock-held run whose first poll set S aside, with `others` on its board, and whose second said that the board holds work. */
async function setAsideWorld(t, others = [], plan = {}) {
  const items = [STRANDED.card, ...others];
  const world = heldWorld(t, items, strandedRepository(items), plan);
  await firstPoll(world);
  assert.deepEqual(await saidAtNextPoll(world), [holds('work')]);
  assert.equal(claimsOf(world, 1), 1);
  return world;
}

/** Ends `world`'s run and checks `plan` counts over the same board and admission what `line` of the run counts. */
async function planAgrees(world, line) {
  await world.stop();
  const planned = await world.start(planVerb);
  assert.equal(boardSaid(planned.text), line.slice(line.indexOf('the board holds')), planned.text);
}

// proves R-SCHED-158
test('rows B7 to B10 and B19: a later poll counts a card the run set aside as plan does, claiming it no more and writing nothing', async (t) => {
  const epic = card(9, 'Backlog', { labels: ['type:epic', 'type:change'] });
  for (const { row, others = [], change, closer = [], what } of [
    { row: 'B7', change: returnSaid, what: 'work: 1 card waits on its author' },
    { row: 'B8', change: gainsEpic, what: EPIC_WORK },
    { row: 'B9', others: [epic], change: (world) => { returnSaid(world); reshape(world, 9, { column: 'Ready' }); }, what: "work: 1 card waits on its author, 1 card is not Rigger's work" },
    { row: 'B10', others: [epic], change: (world) => { gainsEpic(world); reshape(world, 9, { column: 'Ready' }); }, what: "work: 2 cards are not Rigger's work" },
    { row: 'B19', change: pauseClaims, closer: [PAUSED], what: 'work: 1 card waits on the owner' },
  ]) {
    await t.test(row, async (t) => {
      const world = await setAsideWorld(t, others);
      change(world);
      const before = touched(world);
      const comments = commentsOn(world, 1);

      const said = await saidAtNextPoll(world);

      assert.deepEqual(said.sort(), [...closer, holds(what)].sort());
      assert.deepEqual(touched(world), before);
      assert.deepEqual(await saidAtNextPoll(world), []);
      assert.deepEqual(commentsOn(world, 1), comments);
      assert.equal(claimsOf(world, 1), 1);
      await planAgrees(world, holds(what));
    });
  }
});

// proves R-SCHED-158
test('row B14: a set-aside card that can no longer be read does not stop a card in Ready being claimed', async (t) => {
  const world = await setAsideWorld(t, [], { 10: { engineer: { pr: true }, reviewer: { findings: true } } });
  const comments = commentsOn(world, 1);
  failReads(world, /headRefName:\s*\\?"rigger-1\\?"/);

  const said = await saidByClaimingPoll(world, () => changeForge(world, ({ model }) => model.items.push(card(10, 'Ready'))));

  assert.equal(claimsOf(world, 10), 1, said.join('\n'));
  assert.ok(said.some((line) => line.startsWith('rigger run: claimed #10 ')), said.join('\n'));
  assert.ok(!said.some((line) => line.includes('the board holds') || line.includes('#1 ')), said.join('\n'));
  assert.equal(claimsOf(world, 1), 1);
  assert.deepEqual(commentsOn(world, 1), comments);
  await world.stop();
});

// proves R-SCHED-158
test('row B15: a later poll that cannot read a set-aside card says that failure and nothing of the board', async (t) => {
  const world = await setAsideWorld(t);
  failReads(world, /headRefName:\s*\\?"rigger-1\\?"/);
  const before = touched(world);
  const comments = commentsOn(world, 1);

  const said = await saidAtNextPoll(world);

  assert.equal(said.length, 1, said.join('\n'));
  assert.match(said[0], /card #1\b.*the forge is unavailable/);
  assert.deepEqual(touched(world), before);
  assert.deepEqual(commentsOn(world, 1), comments);
  assert.equal(claimsOf(world, 1), 1);
  await world.stop();
});

// proves R-SCHED-158
test('a poll of a run with no clock trigger never reads a card the run set aside to count it, so one that can no longer be read fails no poll', async (t) => {
  const items = [STRANDED.card, card(10, 'Ready')];
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let working = false;
  const world = optionalWorld(t, 'minimal', { settings: { ...settings(), clock: { poll: 1000, triggers: {} } }, items,
    plan: { 10: { engineer: { exit: 1 } } }, beforeAgent: () => { working = true; return held; } });
  seedRepositoryAt(world.statePath, strandedRepository(items));
  const running = world.start(optionalRun);
  await optionalUntil(() => world.settled() || (working && pullsOf(world) === 2 && world.clock.pending() > 0));
  failReads(world, /headRefName:\s*\\?"rigger-1\\?"/);

  await nextPoll(world);
  assert.equal(pullsOf(world), 3, 'the first pull, the one card #1\'s freed slot fired, and the poll beside card #10\'s maker');
  release();
  const ran = await running;

  assert.match(ran.text, /card #1's return comment on its issue, .* was refused/);
  assert.equal(claimsOf(world, 1), 1, 'the run set card #1 aside');
  assert.doesNotMatch(ran.text, /the forge is unavailable/, ran.text);
});

// proves R-SCHED-158
test('rows C1 to C3: the first poll after a run that set a card aside and worked another says the board holds what plan says', async (t) => {
  for (const { row, change, what } of [
    { row: 'C1', change: returnSaid, what: "work: 1 card waits on its author, 1 card is not Rigger's work" },
    { row: 'C2', change: gainsEpic, what: "work: 2 cards are not Rigger's work" },
    { row: 'C3', change: () => {}, what: EPIC_WORK },
  ]) {
    await t.test(row, async (t) => {
      const worked = card(9, 'Ready', { labels: ['type:change'] });
      let world;
      // M becomes an epic in Ready while its maker runs.
      world = optionalWorld(t, 'minimal', { settings: { ...settings(), clock: QUIET_CLOCK, concurrency: 1 }, items: [STRANDED.card, worked],
        plan: { 9: { engineer: { exit: 1 } } }, beforeAgent: () => reshape(world, 9, { labels: ['type:epic', 'type:change'], column: 'Ready' }) });
      seedRepositoryAt(world.statePath, strandedRepository([STRANDED.card, worked]));
      await firstPoll(world);
      assert.equal(claimsOf(world, 1), 1);
      change(world);
      const comments = commentsOn(world, 1);

      const said = await saidAtNextPoll(world);

      assert.deepEqual(said.filter((line) => line.includes('the board holds')), [holds(what)], said.join('\n'));
      assert.deepEqual(await saidAtNextPoll(world), []);
      assert.equal(claimsOf(world, 1), 1);
      assert.deepEqual(commentsOn(world, 1), comments);
      if (row === 'C3') await world.stop();
      else await planAgrees(world, holds(what));
    });
  }
});

// proves R-SCHED-158
test('row C4: after a first poll that could not read the board, the next says what it holds', async (t) => {
  const world = heldWorld(t, [EPIC]);
  const forge = world.store.answer;
  let failing = true;
  world.store.answer = async (args, context) => (failing && pullsOf(world) > 0 ? UNAVAILABLE : forge(args, context));
  await firstPoll(world);
  failing = false;

  const said = await saidAtNextPoll(world);

  assert.deepEqual(said.filter((line) => line.includes('the board holds')), [holds(EPIC_WORK)], said.join('\n'));
  assert.deepEqual(await saidAtNextPoll(world), []);
  await world.stop();
});

/** A card in `column` that L2 refuses for holding no acceptance. */
const unaccepted = (number, column) => card(number, column, { body: 'Why this matters, and nothing more.' });
/** A clock whose one trigger, `daily`, first fires a minute after the run starts, doing `job`. */
const firingAfterAMinute = (job) => ({ poll: 1000, triggers: { daily: { interval: 86400000, anchor: '2026-10-29T12:01Z', catchUp: 'skip', ...job } } });
/** Advances `world`'s clock to that trigger's firing. */
const fireTrigger = (world) => world.clock.advance(world.clock.now() + 60000);

// proves R-SCHED-158
test('a reason first met at a poll that prints nothing goes once with the next thing the run prints, whatever that is', async (t) => {
  for (const { next, headline, clock, pushes = false, prepare = () => {}, bringAbout = fireTrigger } of [
    { next: 'a clock trigger\'s report', headline: /^rigger report: /, clock: firingAfterAMinute({ job: 'report' }) },
    { next: 'a clock trigger\'s failed firing', headline: /^rigger run: clock trigger daily at .* stayed pending: /,
      clock: firingAfterAMinute({ card: { title: 'Daily check', labels: ['type:change'], acceptance: '- The check writes a result.' } }),
      prepare: (world) => {
        const forge = world.store.answer;
        // `gh` answers a refused POST of an issue with its status on standard error and exit 1.
        world.store.answer = async (args, context) => (args.join(' ').includes('repos/acme/widgets/issues') && args.includes('POST') ? UNAVAILABLE : forge(args, context));
      } },
    { next: 'a failed telemetry push', headline: /^rigger: the push of the event stream to .* ended failed: /, clock: QUIET_CLOCK, pushes: true,
      bringAbout: (world, release) => release({ outcome: 'failed', reason: 'the copy failed' }) },
  ]) {
    await t.test(next, async (t) => {
      // Only a consumer that asks for telemetry pushes is pushed for.
      const world = optionalWorld(t, 'minimal', { settings: { ...settings(), clock, telemetry: { push: pushes } },
        items: [EPIC, unaccepted(7, 'Ready'), unaccepted(8, 'Backlog')], plan: {} });
      seedRepositoryAt(world.statePath, {});
      prepare(world);
      // Where the case is a push's, the run's first push is held until the silent poll has passed,
      // and then ends as L5's push side answers one.
      let release;
      let copies = 0;
      const push = pushAtReturn({ now: world.clock.now, write: (text) => world.written.push(text),
        side: () => (++copies > 1 ? { outcome: 'pushed', commit: 'f'.repeat(40) } : new Promise((resolve) => { release = resolve; })) });
      world.start((options) => optionalRun(pushes ? { ...options, push } : options));
      await optionalUntil(() => world.settled() || (world.written.length > 0 && world.clock.pending() > 0 && (!pushes || release !== undefined)));
      assert.match(world.written.join('\n'), /refuse {2}#7 /);
      assert.deepEqual(await saidAtNextPoll(world, () => changeForge(world, ({ model }) => {
        model.items.find(({ number }) => number === 7).column = 'Backlog';
        model.items.find(({ number }) => number === 8).column = 'Ready';
      })), [], 'the poll that first refuses #8 prints nothing');
      const before = world.written.length;

      await bringAbout(world, release);
      await optionalUntil(() => world.settled() || world.written.length > before);
      const said = world.written[before].split('\n');
      await saidAtNextPoll(world);
      await fireTrigger(world);
      await world.stop();

      assert.ok(said.some((line) => headline.test(line)), said.join('\n'));
      assert.equal(said.filter((line) => /refuse {2}#8 /.test(line)).length, 1, said.join('\n'));
      assert.equal(world.written.join('\n').split('\n').filter((line) => /refuse {2}#8 /.test(line)).length, 1, world.written.join('\n'));
    });
  }
});
