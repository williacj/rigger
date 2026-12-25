// ABOUTME: Tests a Ready or Coding card whose owner's answer Rigger could not read, over everything
// the forge can hold of its line of work: what `rigger plan` names in its refusal, that the pull
// works and escalates nothing, and that a later pull reading the answer escalates it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

import { plan } from '../src/cli/plan.mjs';
import { ANSWERED, ESCALATED, PERMISSIONS, answering, cardOf, failedRead, issueOf } from './answered-escalation-world.mjs';
import { BLOCKER_READ_FAILURES, entriesOf, issueRequest } from './blockers-world.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalWorld } from './optional-config-world.mjs';
import { ADMITTED, card } from './verb-consumer.mjs';

/** The minimal config with two agent judges for a change, so one's ruling can stand beside another's. */
function settings() {
  const config = minimalConfig();
  config.roles.architect = { ...config.roles.reviewer };
  config.kinds.change.judges = ['reviewer', 'architect'];
  return config;
}

const HEAD = '6'.repeat(40);
/** The body of a card with no acceptance, which the form check refuses. */
const UNSTATED = 'Why this matters.';

/** Card `number`'s pull request `at`, numbered apart from every card and from its own others. */
const pullNumber = (number, at) => number * 10 + at;
const pullFrom = (number, at, fields = {}) => ({ number: pullNumber(number, at), head: `rigger-${number}`, sha: HEAD, base: 'main', diff: '', mergeBase: '7'.repeat(40), comments: [], ...fields });

/** What the forge holds in rows M1 to M4, a cell each: the pull requests from card `n`'s line, and whether its branch is there. */
const HOLDS = {
  M1: {
    'one merged, its branch deleted': (n) => ({ pulls: [pullFrom(n, 1, { merged: true })] }),
    'two merged, its branch there': (n) => ({ pulls: [pullFrom(n, 1, { merged: true }), pullFrom(n, 2, { merged: true })], branch: true }),
    'one merged beside one open': (n) => ({ pulls: [pullFrom(n, 1, { merged: true }), pullFrom(n, 2)], branch: true }),
  },
  M2: { 'one open': (n) => ({ pulls: [pullFrom(n, 1)], branch: true }) },
  M3: { 'two open': (n) => ({ pulls: [pullFrom(n, 1), pullFrom(n, 2)], branch: true }) },
  M4: {
    'the branch alone': () => ({ pulls: [], branch: true }),
    'the branch, and a pull request closed without merging': (n) => ({ pulls: [pullFrom(n, 1, { closed: true })], branch: true }),
  },
};

const SHORT = { coverage: 'insufficient', coverageReason: 'The card asked for two widgets.' };
const REVISE = { verdict: 'needs revision', items: ['unmet'], toSound: 'Make the widget blue.' };
const CRITICAL = { verdict: 'critical', items: ['unmet'], toSound: 'Make the widget safe.' };

/** Each way one judge's marker at the head stands: the state the card's list sorts it as, its ruling, and what is done to its comment. */
const MARKERS = {
  absent: ['owed'],
  unreadable: ['owed', {}, (comment) => ({ ...comment, body: comment.body.replace('verdict: sound', 'verdict: approved') })],
  edited: ['owed', {}, (comment) => ({ ...comment, lastEditedAt: '2026-10-01T12:00:00Z' })],
  'on another provider': ['owed', { provider: 'codex' }],
  critical: ['critical', CRITICAL],
  'critical and insufficient': ['critical', { ...CRITICAL, ...SHORT }],
  insufficient: ['insufficient', SHORT],
  'needs revision and insufficient': ['insufficient', { ...REVISE, ...SHORT }],
  'needs revision': ['revision', REVISE],
  'sound with an item unmet': ['revision', { items: ['unmet'] }],
  sound: ['sound', {}],
};

/** `role`'s comment on card `n`'s first pull request as `MARKERS` names it, or none. */
function markerOf(n, role, name) {
  const [, ruling, change = (comment) => comment] = MARKERS[name];
  if (ruling === undefined) return [];
  const written = markerComment({ card: n, pull: pullNumber(n, 1), head: HEAD, body: ADMITTED, role, ...ruling });
  const comment = change(written);
  if (name === 'unreadable') assert.notEqual(comment.body, written.body, 'the marker was made unreadable');
  return [comment];
}

/** Every pair of the two judges' markers on a Coding card's one open pull request, with the row the card's table puts it in. */
function codingCells() {
  const names = Object.keys(MARKERS);
  return names.flatMap((reviewer) => names.flatMap((architect) => {
    const states = [MARKERS[reviewer][0], MARKERS[architect][0]];
    const sound = states.every((state) => state === 'sound');
    const continuing = states.includes('revision') || states.includes('critical');
    return (sound ? ['MERGEABLE', 'CONFLICTING'] : ['MERGEABLE']).map((mergeable) => ({
      row: continuing || mergeable === 'CONFLICTING' ? 'M6' : 'M5',
      what: `reviewer ${reviewer}, architect ${architect}, ${mergeable}`,
      column: 'Coding', mergeable,
      holds: (n) => ({ branch: true, pulls: [pullFrom(n, 1, { comments: [...markerOf(n, 'reviewer', reviewer), ...markerOf(n, 'architect', architect)] })] }),
    }));
  }));
}

/** The Ready cards the table's "Ready" stands for, by how each one's blockers read. */
const READY = ['blocked', 'clear', 'blockers unread'];

/** Every cell of the table, numbered from 101: each card a row names, in each state it lists, a blocked card with its acceptance stated and missing. */
const CELLS = [
  ...Object.entries(HOLDS).flatMap(([row, cells]) => Object.entries(cells).flatMap(([what, holds]) => [
    ...READY.map((blockers) => ({ row, what, holds, column: 'Ready', blockers })),
    { row, what, holds, column: 'Ready', blockers: 'blocked', unstated: true },
    ...(row === 'M2' ? [] : [{ row, what, holds, column: 'Coding' }]),
  ])),
  ...codingCells(),
].map((cell, at) => ({ ...cell, number: 101 + at }));

const named = ({ row, what, column, blockers, unstated }) => [row, what, column, blockers, unstated && 'no acceptance'].filter(Boolean).join(', ');

/**
 * A world whose board holds `cells`, each card's one escalation answered by the owner, and whose
 * forge fails every read of an answer, and of the blockers a cell has unread, until `readable`.
 */
function unreadWorld(t, cells) {
  const world = optionalWorld(t, 'minimal', {
    settings: settings(),
    items: cells.map(({ number, column, unstated }) => card(number, column, unstated ? { body: UNSTATED } : {})),
  });
  // The forge answers from the seed below alone: nothing here pushes, and asking git for each branch's head slows every request.
  writeFileSync(world.statePath, JSON.stringify({ ...JSON.parse(readFileSync(world.statePath, 'utf8')), origin: undefined }));
  const held = cells.map(({ number, holds }) => [number, holds(number)]);
  seedRepositoryAt(world.statePath, {
    permissions: PERMISSIONS,
    issues: cells.map(({ number, blockers, unstated }) => ({ ...issueOf(number, [ANSWERED]), body: unstated ? UNSTATED : ADMITTED, ...(blockers === 'blocked' ? { blockedBy: [{ number: 900, state: 'OPEN' }] } : {}) })),
    branches: held.filter(([, { branch }]) => branch).map(([number]) => `rigger-${number}`),
    pullRequests: held.flatMap(([, { pulls }]) => pulls),
    mergeable: Object.fromEntries(cells.filter(({ mergeable }) => mergeable).map(({ number, mergeable }) => [pullNumber(number, 1), mergeable])),
  });
  const unread = new Set(cells.filter(({ blockers }) => blockers === 'blockers unread').map(({ number }) => number));
  answering(world, (args, forge) => {
    if (world.readable) return forge();
    if (args.some((arg) => arg.includes('timelineItems('))) return failedRead('gh: HTTP 502 on the timeline');
    const request = issueRequest(args);
    return unread.has(request?.issue.number) && request.fields.some(({ name }) => name === 'blockedBy') ? BLOCKER_READ_FAILURES['gh exits non-zero']() : forge();
  });
  return world;
}

/** What `text` says after refusing `cell`'s card, asserting it names the read of the answer that failed. */
function refusalOf(text, cell) {
  const refusals = entriesOf(text, cell.number).filter(([what]) => what === 'refuse').map(([, said]) => said);
  assert.equal(refusals.length, 1, `${named(cell)}: refused once: ${JSON.stringify(entriesOf(text, cell.number))}`);
  assert.ok(refusals[0].includes(`the read of issue #${cell.number}'s timeline failed`), `${named(cell)}: names the failed read: ${refusals[0]}`);
  return refusals[0];
}

/** What the table's last column has the refusal of a card in `row` name, as patterns. */
function heldNames({ row, number, holds }) {
  const line = new RegExp(`\\brigger-${number}\\b`);
  if (row !== 'M1') return [line];
  return [line, ...holds(number).pulls.filter(({ merged }) => merged).map((pull) => new RegExp(`#${pull.number}\\b`))];
}

/** Asserts `said` names nothing of the line of work: not the line, not a pull request from it, and not that the forge holds it. */
function namesNoLine(said, { number, holds, ...cell }) {
  assert.doesNotMatch(said, /rigger-\d|line of work|the forge holds/, `${named(cell)}: ${said}`);
  for (const pull of holds(number).pulls) assert.doesNotMatch(said, new RegExp(`#${pull.number}\\b`), `${named(cell)}: ${said}`);
}

/** `rigger plan`'s text over the cells of `rows`. */
async function planned(t, cells) {
  const ran = await unreadWorld(t, cells).start(plan);
  assert.equal(ran.code, 0, ran.text);
  return ran.text;
}
/** Whether Rigger reads the owner's answer for a cell: not for a Ready card with a merged pull request whose blockers it could not read, so there no read fails. */
const readsAnswer = ({ row, blockers }) => row !== 'M1' || blockers !== 'blockers unread';
const inRows = (...rows) => CELLS.filter(({ row }) => rows.includes(row));

// proves R-WORK-55
test('where the owner\'s answer cannot be read, plan refuses each Ready or Coding card whose line of work refuses it whatever the answer says, naming the failed read and what the forge holds', async (t) => {
  const cells = inRows('M1', 'M2', 'M3', 'M5').filter(readsAnswer);
  const text = await planned(t, cells);

  for (const cell of cells) {
    const said = refusalOf(text, cell);
    for (const name of heldNames(cell)) assert.match(said, name, `${named(cell)}: ${said}`);
  }
});

// proves R-ESCALATE-33
test('where the owner\'s answer cannot be read, plan refuses each Ready or Coding card the answer could let be worked, naming the failed read and nothing of its line of work', async (t) => {
  const cells = inRows('M4', 'M6');
  const text = await planned(t, cells);

  for (const cell of cells) namesNoLine(refusalOf(text, cell), cell);
});

// proves R-SCHED-145
test('where the owner\'s answer cannot be read, plan reports a blocked card as blocked beside its refusal, which also names a missing acceptance', async (t) => {
  const cells = inRows('M1', 'M2', 'M3', 'M4').filter(({ blockers }) => blockers === 'blocked');
  const text = await planned(t, cells);

  for (const cell of cells) {
    const said = refusalOf(text, cell);
    assert.equal(/missing acceptance/.test(said), cell.unstated === true, `${named(cell)}: ${said}`);
    assert.deepEqual(entriesOf(text, cell.number).filter(([what]) => what === 'blocked'), [['blocked', '#900']], named(cell));
  }
});

/** What `world`'s forge holds of each card's issue, its labels and the count of its comments, and its board's writes. */
function heldBy(world) {
  const { repository, writes } = world.state();
  return { issues: repository.issues.map(({ number, labels, comments }) => ({ number, labels, comments: comments.length })), writes };
}

// proves R-ESCALATE-33, R-ESCALATE-35
test('a pull that cannot read the owner\'s answers dispatches no maker for any Ready or Coding card whose line of work the forge holds, and escalates none', async (t) => {
  const world = unreadWorld(t, CELLS);
  const before = heldBy(world);

  const ran = await world.start();

  assert.deepEqual(world.starts, [], 'no maker, judge or step was started');
  assert.deepEqual(world.events().filter(({ event }) => ['dispatch', 'pull', 'review.escalate', 'transition'].includes(event)), [], 'no card was pulled, moved or escalated');
  assert.deepEqual(heldBy(world), before, 'no card was labelled, commented on or moved');
  for (const cell of CELLS.filter(readsAnswer)) refusalOf(ran.text, cell);
});

// proves R-ESCALATE-12, R-ESCALATE-35
test('the first later pull that reads the owner\'s answer, and a Ready card\'s blockers, escalates a card with a merged pull request, a Ready card with one open, and a card with two open, naming what the forge holds', async (t) => {
  for (const cell of inRows('M1', 'M2', 'M3')) {
    await t.test(named(cell), async (t) => {
      const world = Object.assign(unreadWorld(t, [cell]), { number: cell.number, line: `rigger-${cell.number}` });
      await world.start();
      assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'the pull that could not read the answer escalated nothing');

      world.readable = true;
      const ran = await world.start();

      const { labels, comments } = await cardOf(world);
      assert.ok(labels.includes(ESCALATED), `escalated: ${ran.text}`);
      assert.match(comments.at(-1), new RegExp(`^Rigger escalates card #${cell.number} to the owner \\(ambiguous\\)\\.`));
      const [reason] = comments.at(-1).split('\n\nLine of work: ').map((part) => part.split('\n\n').slice(1).join('\n\n'));
      for (const name of heldNames(cell)) assert.match(reason, name);
      assert.deepEqual(world.starts, [], 'and no maker was started');
    });
  }
});
