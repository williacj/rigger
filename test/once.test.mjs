// ABOUTME: Exercises once decisions with isolated consumers, real Git and controlled process answers.

import { homedir } from 'node:os';
import { fromHome } from './home-path-cases.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { run as runVerb } from '../src/cli/run.mjs';
import { pause } from '../src/cli/pause.mjs';
import { resume } from '../src/cli/resume.mjs';
import { run as surface } from '../src/cli/verbs.mjs';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import template from '../templates/rigger.config.mjs';
import { once as onceVerb } from '../src/cli/once.mjs';
import { openSink, readEvents } from '../src/observation/sink.mjs';
import { addGroup } from '../src/execution/groups.mjs';
import { dispatch, killRecordedGroups } from '../src/execution/run.mjs';
import { startRecorded } from './judge-record.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { fakeHost } from './fake-host.mjs';
import { forgeStore, logicalAgent, logicalCodex } from './in-process-fixtures.mjs';
import { answerFakeGh, forgeAt, seedRepositoryAt } from './fake-gh.mjs';
import { headIn, markerComment } from './fake-repository.mjs';
import { recordEvent } from './fake-repository.mjs';
import { consumerRepository } from './once-consumer.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { readdirSync } from 'node:fs';
import { parse } from 'acorn';
import { gitIn } from './git-repository.mjs';
import { detachedWorktreeAt, worktreeAt, worktreeList } from './git-repository.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { parseDocument } from '../src/substrate/forge/graphql.mjs';
import { admissionOf, closerText, seed, TIME } from './admission-world.mjs';
import { ADMITTED, COLUMNS, FIELDS, KINDS, PROJECT, REFUSED, REPO, card, consumerConfig } from './verb-consumer.mjs';
import { claim, claimBoard as once, columnsOf, eventsOf, movesOf, plannedAgent, claimWithAgent as onceWithAgent, refusingAppend, refusingJudgeStart } from './claim-world.mjs';

// Keep the original backstop on the callable cases.
const { 60_000: SETTLES_WITHIN } = BOUNDS;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The consumer's config: the template's, with its repository, its board and N 3 filled in, and kinds listing no provisioning. */
const config = () => consumerConfig(3);

/** The reason the one closer of a consumer's admission gives. */
function heldReason(consumer) {
  const directory = admissionOf(join(consumer, '.rigger'));
  const closers = readdirSync(directory);
  assert.equal(closers.length, 1, closers.join(', '));
  return JSON.parse(readFileSync(join(directory, closers[0]), 'utf8')).reason;
}

/**
 * Asserts the consumer's record holds two dispatches of `role`, each failing on `file` before the
 * next step, the first tried again and the second held, and that admission closes only then.
 */
function assertHeldOnSecondFailure(consumer, role, file) {
  const steps = ['dispatch', 'attempt.failed', 'attempt.decided', 'admission.close'];
  const events = readEvents(join(consumer, '.rigger')).filter((each) => steps.includes(each.event) && (each.event !== 'dispatch' || each.role === role));
  assert.deepEqual(events.map(({ event, attempt, decision }) => (event.startsWith('attempt.') ? [event, attempt, ...(decision ? [decision] : [])] : [event])), [
    ['dispatch'], ['attempt.failed', 1], ['attempt.decided', 1, 'again'],
    ['dispatch'], ['attempt.failed', 2], ['attempt.decided', 2, 'hold'], ['admission.close'],
  ]);
  const [first, firstFailed, , second, secondFailed] = events;
  assert.notEqual(first.dispatch, second.dispatch);
  assert.deepEqual([firstFailed, secondFailed].map(({ dispatch, maker, judge }) => [dispatch, maker ?? judge]), [[first.dispatch, role], [second.dispatch, role]]);
  for (const { reason } of [firstFailed, secondFailed]) assert.ok(reason.includes(file), reason);
}

test('once, given N 3 and two ready cards L2 would dispatch and none in coding or review, claims exactly one card, which ends in the coding column', async () => {
  // #10 is the older card, so it is the one pulled first, and #20 stays where it was.
  const ran = await once({ items: [card(20, 'Ready'), card(10, 'Ready')] });

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding', 20: 'Ready' }, ran.err);
});

// The first selected test owns the temporary directories. Read before teardown and
// deliver any read failure to the observation that needs it.
async function capture(read) {
  try {
    const value = await read();
    return () => value;
  } catch (error) {
    return () => { throw error; };
  }
}

function sharedOnce(start, reads = {}) {
  let result;
  async function collect() {
    const ran = await start();
    const snapshot = { code: ran.code, out: ran.out, err: ran.err, model: await capture(ran.model) };
    for (const [name, read] of Object.entries(reads)) snapshot[name] = await capture(() => read(ran));
    return snapshot;
  }
  return () => result ??= collect();
}

const readyMaker = sharedOnce(() => once({ items: [card(10, 'Ready')] }), { workspace: (ran) => realpathSync(ran.consumer), events: eventsOf });

test('once names the card it claimed, its workspace and its maker\'s outcome', async () => {
  const ran = await readyMaker();

  const line = ran.err.split('\n').find((held) => /#10\b/.test(held));
  assert.ok(line, ran.err);
  assert.ok(line.includes(join(dirname(ran.workspace()), 'widgets-worktrees', 'rigger-10')), line);
  assert.match(line, /; Rigger escalated it as ambiguous: card #10's maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-10, in its workspace, /, line);
});

// proves R-LOOP-2, R-ESCALATE-4
test('once names a maker note escalation, its category and acceptance item ordinal', async () => {
  const ran = await once({ items: [card(10, 'Ready')] }, {
    seed: { issues: [{ number: 10, title: 'Card 10', body: ADMITTED, labels: ['type:change'] }] },
    extraEnv: { RIGGER_TEST_ESCALATE: '1' },
  });

  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /card #10 escalated critical for acceptance item 1/);
  assert.deepEqual(await columnsOf(ran), { 10: 'Owner' });
  assert.equal(eventsOf(ran).find(({ event }) => event === 'review.escalate').raiser, 'maker');
});

// proves R-ESCALATE-22
test('once sends a maker escalation to the owner where the config has no escalate key or none for its category, recording the owner as its destination', async () => {
  const { escalate: _, ...withoutEscalate } = config();
  for (const [what, settings] of [['no escalate key', withoutEscalate], ['its category\'s key absent', { ...withoutEscalate, escalate: { critical: 'owner' } }]]) {
    const ran = await once({ items: [card(10, 'Ready')] }, {
      settings,
      seed: { issues: [{ number: 10, title: 'Card 10', body: ADMITTED, labels: ['type:change'] }] },
      extraEnv: { RIGGER_TEST_ESCALATE: '1', RIGGER_TEST_ESCALATE_AMBIGUOUS: '1' },
    });
    assert.equal(ran.code, 0, `${what}: ${ran.err}`);
    assert.deepEqual(await columnsOf(ran), { 10: 'Owner' }, what);
    const [event] = eventsOf(ran).filter(({ event: name }) => name === 'review.escalate');
    assert.deepEqual({ category: event.category, raiser: event.raiser, destination: event.destination }, { category: 'ambiguous', raiser: 'maker', destination: 'owner' }, what);
    const issue = JSON.parse(readFileSync(ran.fake.statePath, 'utf8')).repository.issues.find(({ number }) => number === 10);
    assert.match(issue.comments.at(-1).body, /^Rigger escalates card #10 to the owner \(ambiguous\)\./, what);
    assert.doesNotMatch(issue.comments.at(-1).body, /Not sent/, what);
  }
});

test('once exits non-zero when the card\'s maker opened no pull request', async () => {
  const ran = await readyMaker();

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding' }, ran.err);
  assert.notEqual(ran.code, 0, ran.out);
});

const noPull = sharedOnce(() => once({ items: [card(18, 'Backlog'), card(19, 'Done')] }));

test('once over a board with no pullable card claims nothing, and prints that no card was pullable', async () => {
  // #18 sits in Backlog and #19 in Done, so neither is offered to L2.
  const ran = await noPull();

  assert.match(ran.out, /no card was pullable/, ran.err);
  assert.deepEqual(await columnsOf(ran), { 18: 'Backlog', 19: 'Done' });
  assert.deepEqual((await ran.model()).writes(), []);
});

test('once over a board with no pullable card exits 0', async () => {
  const ran = await noPull();

  assert.equal(ran.code, 0, ran.err);
});

// proves R-SCHED-3, R-SCHED-16
test('once under owner and hold closers names both, keeps L2 refusals and exits 0 without claiming', async () => {
  const ran = await once({ items: [REFUSED, card(12, 'Ready')] }, { seed: { issues: [{ number: 7, title: 'Rigger closed admission', body: 'Why.\n\nHold: `b2`\n', labels: ['rigger:status'] }] }, prepare: ({ consumer }) => {
    const state = join(consumer, '.rigger');
    seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }));
    seed(state, 'hold-b2-issue-7.json', closerText({ reason: 'environment hold' }));
  } });

  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /admission is closed/);
  for (const [kind, reason] of [['owner', 'owner pause'], ['hold', 'environment hold']]) {
    assert.match(ran.out, new RegExp(`${kind}.*${reason}.*${TIME}`), ran.out);
  }
  assert.match(ran.out, /#11.*missing acceptance/, ran.out);
  assert.doesNotMatch(ran.out, /no card was pullable/, ran.out);
  assert.deepEqual(await columnsOf(ran), { 7: 'Owner', 11: 'Ready', 12: 'Ready' });
  assert.deepEqual((await ran.model()).writes(), [{ operation: 'addIssue', args: [7, REPO] }, { operation: 'moveItem', args: ['item-3', 'Owner'] }]);
  assert.deepEqual(ran.agentRuns(), []);
});

// proves R-SCHED-3, R-SCHED-16
test('once under unreadable admission names every path and cause, keeps L2 refusals and exits non-zero', async () => {
  const ran = await once({ items: [REFUSED, card(12, 'Ready')] }, { prepare: ({ consumer }) => {
    const state = join(consumer, '.rigger');
    seed(state, 'not-a-closer');
    seed(state, 'owner-b2.json', '{}');
  } });
  const directory = admissionOf(join(ran.consumer, '.rigger'));

  assert.notEqual(ran.code, 0, ran.out);
  assert.ok(ran.err.includes(`${directory}/not-a-closer (no closer form)`), ran.err);
  assert.ok(ran.err.includes(`${directory}/owner-b2.json (no reason, time or run)`), ran.err);
  assert.match(ran.err, /#11.*missing acceptance/, ran.err);
  assert.doesNotMatch(ran.err, /no card was pullable/, ran.err);
  assert.deepEqual(await columnsOf(ran), { 11: 'Ready', 12: 'Ready' });
  assert.deepEqual((await ran.model()).writes(), []);
  assert.deepEqual(ran.agentRuns(), []);
});

const refusedCard = sharedOnce(() => once({ items: [REFUSED, card(12, 'Ready')] }));

test('once, given a ready card L2 refuses, leaves it in the ready column', async () => {
  const ran = await refusedCard();

  assert.deepEqual(await columnsOf(ran), { 11: 'Ready', 12: 'Coding' }, ran.err);
});

// proves R-CARD-7
test('once, given a ready card L2 refuses, names the card and the reason', async () => {
  const ran = await refusedCard();

  const line = ran.err.split('\n').find((held) => /#11\b/.test(held));
  assert.ok(line, ran.err);
  assert.match(line, /missing acceptance/, ran.err);
});

test('once, given a ready card L2 ignores, leaves it in the ready column', async () => {
  // No kind selects a card carrying no label, so L2 ignores it and it is neither pulled nor refused.
  const ran = await once({ items: [card(13, 'Ready', { labels: [] })] });

  assert.deepEqual(await columnsOf(ran), { 13: 'Ready' }, ran.err);
  assert.match(ran.out, /no card was pullable/, ran.err);
  assert.doesNotMatch(ran.out, /#13\b/, ran.out);
});

test('once dispatches the card\'s selected steps and its maker: the agent CLI runs once, as the maker, and every L1 dispatch event is a step\'s or the maker\'s', async () => {
  const ran = await once({ items: [card(10, 'Ready'), card(20, 'Ready')] });

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding', 20: 'Ready' }, ran.err);
  assert.equal(ran.agentRuns().length, 1, JSON.stringify(ran.agentRuns()));
  assert.match(ran.agentRuns()[0], /--append-system-prompt-file \S*\/rigger-10\/\.claude\/agents\/engineer\.md$/);
  const events = eventsOf(ran);
  assert.ok(events.length > 0, 'the run recorded events');
  assert.deepEqual(events.filter((event) => event.layer === 'L1' && event.dispatch !== undefined && !events.some((named) => named.layer === 'L3' && named.event === 'dispatch' && named.dispatch === event.dispatch && (typeof named.step === 'string' || (named.role === 'engineer' && named.tier === 'standard')))), []);
});

test('after once claims a card from the ready column, the state directory\'s event stream holds an L3 event and an L2 transition event', async () => {
  const ran = await readyMaker();

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding' }, ran.err);
  const events = ran.events();
  assert.ok(events.some((event) => event.layer === 'L3'), JSON.stringify(events));
  assert.ok(events.some((event) => event.layer === 'L2' && event.event === 'transition'), JSON.stringify(events));
});

// proves R-ESCALATE-7, R-ESCALATE-8, R-ESCALATE-9, R-ESCALATE-15
test('once completes an owner escalation on its issue and a new invocation neither dispatches nor escalates it again', async () => {
  const head = '6'.repeat(40);
  const marker = markerComment({ card: 10, pull: 11, head, body: ADMITTED, verdict: 'critical', toSound: "Keep the user's files; $(literal) is data." });
  let before;
  const ran = await once({ items: [card(10, 'Review')] }, {
    seed: { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, comments: [marker] }] },
    prepare: ({ consumer }) => { before = worktreeList(consumer); },
  });
  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /#10.*escalate.*critical/);
  assert.deepEqual(await columnsOf(ran), { 10: 'Owner' });
  const held = () => JSON.parse(readFileSync(ran.fake.statePath, 'utf8')).repository;
  const issue = held().issues.find(({ number }) => number === 10);
  assert.equal(issue.comments.length, 1);
  assert.equal(issue.comments[0].body, "Rigger escalates card #10 to the owner (critical).\n\nreviewer (critical): Keep the user's files; $(literal) is data.\n\nPull request: #11\nHead: 6666666666666666666666666666666666666666\n");
  assert.deepEqual(issue.labels, ['type:change', 'rigger:escalated']);
  assert.deepEqual(held().pullRequests[0].comments, [marker]);
  assert.deepEqual(eventsOf(ran).filter(({ event }) => event === 'transition').map(({ from, to, cause }) => ({ from, to, cause })), [{ from: 'review', to: 'owner', cause: 'escalated' }]);
  const sent = ran.fake.sent().length;
  const again = await ran.rerun();
  assert.equal(again.code, 0, again.err);
  assert.match(again.out, /no card.*pullable/i);
  assert.equal(held().issues.find(({ number }) => number === 10).comments.length, 1);
  assert.equal(eventsOf(again).filter(({ event }) => event === 'review.escalate').length, 1);
  assert.deepEqual(ran.fake.sent().slice(sent).filter((args) => args[3] === 'POST' || args[3]?.startsWith('query=mutation')), []);
  assert.deepEqual(again.agentRuns(), []);
  assert.deepEqual(worktreeList(ran.consumer), before);
  assert.deepEqual(eventsOf(again).filter(({ layer }) => layer === 'L1'), []);
});

for (const { action, ruling, merged, expectedColumn, line } of [
  { action: 'move', merged: true, expectedColumn: 'Done', line: /#10.*move.*done/ },
  { action: 'return', ruling: { coverage: 'insufficient', coverageReason: 'The card asks for two verbs.' }, expectedColumn: 'Review', line: /#10.*return.*#11/ },
  { action: 'escalate', ruling: { verdict: 'critical', toSound: 'Keep the user files.' }, expectedColumn: 'Owner', line: /#10.*escalate.*critical/ },
]) {
  test(`once prints the ${action} it carried out for a Review card and exits zero`, async () => {
    const head = '6'.repeat(40);
    const comments = ruling === undefined ? [] : [markerComment({ card: 10, pull: 11, head, body: ADMITTED, ...ruling })];
    const seed = { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: '7'.repeat(40), comments, merged: merged ?? false }] };

    const ran = await once({ items: [card(10, 'Review')] }, { seed });

    assert.equal(ran.code, 0, ran.err);
    assert.match(ran.out, line);
    assert.deepEqual(await columnsOf(ran), { 10: expectedColumn });
    if (action === 'return') {
      const view = await ran.fake.store.answer(['pr', 'view', '11', '--json', 'comments']);
      assert.equal(JSON.parse(view.stdout).comments.length, 2);
    }
    if (action === 'escalate') assert.deepEqual(eventsOf(ran).filter(({ event }) => event === 'review.escalate').map(({ category }) => category), ['critical']);
  });
}

// proves R-WORK-35
test('once removes a person-merged card’s real worktrees and scratch before moving it to Done', async () => {
  const temporary = temporaryDirectory('rigger-once-removal-');
  const worktrees = join(temporary, 'workspaces');
  const settings = { ...config(), worktrees: { ...config().worktrees, root: worktrees } };
  let paths;
  const ran = await once({ items: [card(10, 'Review')] }, {
    settings,
    seed: { pullRequests: [{ number: 11, head: 'rigger-10', sha: '6'.repeat(40), merged: true }] },
    prepare: ({ consumer }) => {
      const workspace = join(worktrees, 'rigger-10');
      const judge = join(worktrees, 'judges', 'rigger-10', 'reviewer');
      const scratch = join(worktrees, 'scratch', 'rigger-10', 'reviewer');
      mkdirSync(judge, { recursive: true });
      mkdirSync(scratch, { recursive: true });
      mkdirSync(join(worktrees, 'unrelated'));
      worktreeAt(consumer, workspace, 'rigger-10');
      detachedWorktreeAt(consumer, join(judge, 'main'), 'HEAD');
      detachedWorktreeAt(consumer, join(judge, 'head'), 'HEAD');
      startRecorded(openSink({ directory: join(consumer, '.rigger'), run: 'r-earlier', now: Date.now }), judge, 10);
      paths = { workspace, judge, scratch };
    },
  });

  assert.equal(ran.code, 0, ran.err);
  assert.deepEqual(await columnsOf(ran), { 10: 'Done' });
  for (const path of Object.values(paths)) assert.equal(existsSync(path), false, path);
  assert.deepEqual(readdirSync(worktrees), ['judges', 'scratch', 'unrelated']);
  assert.equal(worktreeList(ran.consumer).includes(paths.workspace), false);
  const events = eventsOf(ran);
  const done = events.findIndex(({ layer, event, to }) => layer === 'L2' && event === 'transition' && to === 'done');
  assert.ok(done > 0, JSON.stringify(events));
  assert.ok(events.filter(({ layer, event }) => layer === 'L1' && event === 'workspace.removed').every((event) => events.indexOf(event) < done), JSON.stringify(events));
});

// proves R-WORK-35
test('once retains a workspace when an open line snapshot meets a closed merge preflight', async () => {
  const temporary = temporaryDirectory('rigger-once-closed-');
  const worktrees = join(temporary, 'workspaces');
  const settings = { ...config(), worktrees: { ...config().worktrees, root: worktrees } };
  const head = '6'.repeat(40);
  let workspace;
  const ran = await once({ items: [card(10, 'Review')] }, {
    settings,
    seed: {
      pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: '7'.repeat(40), comments: [markerComment({ card: 10, pull: 11, head, body: ADMITTED })] }],
      mergeable: { 11: 'MERGEABLE' }, pullStates: { 11: 'closed' },
    },
    prepare: ({ consumer }) => {
      mkdirSync(worktrees);
      workspace = join(worktrees, 'rigger-10');
      worktreeAt(consumer, workspace, 'rigger-10');
    },
  });

  assert.notEqual(ran.code, 0);
  assert.deepEqual(await columnsOf(ran), { 10: 'Review' });
  assert.equal(existsSync(workspace), true);
  assert.equal(eventsOf(ran).some(({ layer, event }) => layer === 'L1' && event === 'workspace.removed'), false);
});

test('once moves an Owner card to Review, then dispatches its owed reviewer on the next invocation', async () => {
  const settings = { ...config(), kinds: { change: { ...KINDS.change, judges: ['reviewer', 'owner'] } } };
  const prepare = ({ consumer, fake }) => {
    const base = gitIn(consumer, 'rev-parse', 'HEAD').trim();
    const initialBranch = gitIn(consumer, 'symbolic-ref', '--short', 'HEAD').trim();
    gitIn(consumer, 'checkout', '-q', '-b', 'rigger-10');
    gitIn(consumer, 'commit', '-q', '--allow-empty', '-m', 'work for review');
    const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
    gitIn(consumer, 'push', '-q', 'origin', 'rigger-10');
    gitIn(consumer, 'checkout', '-q', initialBranch);
    const reviewer = markerComment({ card: 10, pull: 11, head, body: ADMITTED });
    const oldReviewer = { ...reviewer, body: reviewer.body.replace(/digest: [0-9a-f]{64}/, `digest: ${'f'.repeat(64)}`) };
    const owner = markerComment({ card: 10, pull: 11, head, body: ADMITTED, role: 'owner', createdAt: '2026-10-01T11:05:00Z' });
    seedRepositoryAt(fake.statePath, { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: base, mergeable: 'mergeable', comments: [oldReviewer, owner] }] });
  };
  const first = await once({ items: [card(10, 'Owner')] }, {
    settings,
    prepare,
  });

  assert.equal(first.code, 0, first.err);
  assert.deepEqual(await columnsOf(first), { 10: 'Review' });
  assert.deepEqual(first.agentRuns(), []);
  const second = await first.rerun();
  assert.equal(second.code, 0, second.err);
  assert.match(second.out, /claimed #10.*judges alone/);
  assert.equal(second.agentRuns().length, 1);
  assert.deepEqual(eventsOf(second).filter(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role !== undefined).map(({ role }) => role), ['reviewer']);
});

for (const { action, ruling, merged, board, seedExtra, record, refuse, error } of [
  { action: 'move', merged: true, board: { refuseMoves: true }, error: /card #10.*review.*done/ },
  { action: 'move transition', merged: true, record: 'refusing-after-move', error: /card #10.*review.*done.*refused to record/ },
  { action: 'return', ruling: { coverage: 'insufficient', coverageReason: 'The card asks for two verbs.' }, seedExtra: { commentReplies: { 11: { status: '403', message: 'the forge refuses the comment' } } }, error: /card #10.*pull request #11.*forge refuses the comment/ },
  { action: 'escalate', ruling: { verdict: 'critical', toSound: 'Keep the user files.' }, refuse: refusingAppend(event => event.layer === 'L2' && event.event === 'review.escalate', 'review.escalate'), error: /card #10.*critical.*review.escalate/ },
]) {
  test(`once exits non-zero when its ${action} write fails`, async () => {
    const head = '6'.repeat(40);
    const comments = ruling === undefined ? [] : [markerComment({ card: 10, pull: 11, head, body: ADMITTED, ...ruling })];
    const seed = { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: '7'.repeat(40), comments, merged: merged ?? false }], ...seedExtra };
    const ran = await once({ items: [card(10, 'Review')], ...board }, { seed, record, refuse });

    assert.notEqual(ran.code, 0, ran.out);
    assert.match(ran.err, error);
    if (action === 'return') assert.deepEqual(await columnsOf(ran), { 10: 'Review' });
    if (action === 'move') assert.deepEqual(eventsOf(ran).filter(({ event }) => event === 'transition'), []);
  });
}

/** One unclaimed card in review that L2 would dispatch, and one in ready, under N 3. */
const REDO_AND_READY = { items: [card(30, 'Ready'), card(40, 'Review')] };

const reviewFirst = sharedOnce(() => once(REDO_AND_READY), { events: eventsOf });

test('once, given N 3, an unclaimed review card L2 would dispatch and a ready card L2 would dispatch, claims the review card', async () => {
  const ran = await reviewFirst();

  assert.match(ran.err, /claimed #40\b/, ran.err);
  assert.doesNotMatch(ran.err, /#30\b/, ran.err);
  assert.notEqual(ran.code, 0);
});

test('once, given N 3, an unclaimed review card L2 would dispatch and a ready card L2 would dispatch, the forge holding nothing for either, moves the review card to coding and leaves the ready card unmoved in the fake board\'s write record', async () => {
  const ran = await reviewFirst();

  assert.match(ran.err, /claimed #40\b/, ran.err);
  assert.deepEqual(await movesOf(ran), [['item-2', 'Coding']]);
  assert.deepEqual(await columnsOf(ran), { 30: 'Ready', 40: 'Coding' });
});

test('once, given N 3, an unclaimed review card L2 would dispatch and a ready card L2 would dispatch, the forge holding nothing for either, records one L2 transition event in the state directory\'s stream, for the review card, from review to coding', async () => {
  const ran = await reviewFirst();

  assert.match(ran.err, /claimed #40\b/, ran.err);
  const events = ran.events();
  assert.ok(events.some((event) => event.layer === 'L3' && event.event === 'pull' && event.card === 40), JSON.stringify(events));
  assert.deepEqual(events.filter((event) => event.layer === 'L2' && event.event === 'transition').map(({ event, card, from, to }) => ({ event, card, from, to })), [{ event: 'transition', card: 40, from: 'review', to: 'coding' }]);
  assert.deepEqual(events.filter((event) => event.layer === 'L2' && event.event !== 'transition').map(({ event, card }) => ({ event, card })), [{ event: 'acceptance.history', card: 40 }, { event: 'review.escalate', card: 40 }]);
});

// proves R-SAFE-5
test('once run against the source tree it is running from exits non-zero, names R-SAFE-5, and claims nothing', async () => {
  // The consumer's repository stands as the package too, so the two are one tree. Git alone may be
  // asked, because naming the tree is the refusal's own work. Every forge call goes through
  // `send`, which records rather than answers, so a board read or a move shows as a call.
  const consumer = consumerRepository();
  const asked = (command, args) => {
    if (command === 'git') return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
    throw new Error(`once ran \`${command}\` before refusing`);
  };
  const sent = [];
  const send = (command, args) => {
    sent.push([command, ...args].join(' '));
    return { status: 1, stdout: '', stderr: 'no board here' };
  };

  // A broken refusal must reach the assertions without a native timer or signal.
  const { host } = fakeHost();
  Object.assign(host, { stat: realHost.stat, realpath: realHost.realpath, access: realHost.access });
  const ran = await onceVerb({ target: consumer, packageRoot: consumer, ask: asked, send, host, clock: host.clock });

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /R-SAFE-5/);
  assert.deepEqual(sent, []);
  assert.ok(!existsSync(join(consumer, '.rigger')), 'no state directory was opened');
});

// The halt: with the record refusing, `once` starts nothing and says loudly what went unrecorded
// (`ARCHITECTURE.md`, "Failure model").

const refusedStream = sharedOnce(() => once({ items: [card(10, 'Ready'), card(20, 'Ready')] }, { record: 'refusing' }));

test('given an event stream that refuses every append from the start, once exits non-zero', async () => {
  const ran = await refusedStream();

  assert.notEqual(ran.code, 0, ran.out);
});

// proves R-RECORD-9
test('given an event stream that refuses every append from the start, once leaves every card in the ready column', async () => {
  const ran = await refusedStream();

  assert.deepEqual(await columnsOf(ran), { 10: 'Ready', 20: 'Ready' }, ran.err);
  assert.deepEqual(await movesOf(ran), []);
  assert.match(ran.err, /call\.end/);
  assert.match(ran.err, /EISDIR/);
});

test('given an event stream that refuses every append after the board read, once says in a line of its own which card it did not start, and the sink\'s error', async () => {
  const ran = await once({ items: [card(10, 'Ready'), card(20, 'Ready')] }, { record: 'refusing-after-board' });

  assert.deepEqual(await columnsOf(ran), { 10: 'Ready', 20: 'Ready' });
  assert.deepEqual(await movesOf(ran), []);

  const line = ran.err.split('\n').find((held) => /#10\b/.test(held));
  assert.ok(line, ran.err);
  assert.match(line, /^rigger once: /);
  assert.match(line, /not started/);
  assert.match(line, /EISDIR/, 'the sink\'s own error is named');
});

const refusedTransition = sharedOnce(() => once({ items: [card(10, 'Ready')] }, { record: 'refusing-after-move' }));

test('given the board takes a claim move and the sink then refuses its transition event, once exits non-zero', async () => {
  const ran = await refusedTransition();

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding' }, 'the board took the move');
  assert.notEqual(ran.code, 0, ran.out);
});

// proves R-RECORD-9
test('given the board takes a claim move and the sink then refuses its transition event, once names the card, the column left, the column entered, and says the move went unrecorded', async () => {
  const ran = await refusedTransition();

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding' }, 'the board took the move');
  const line = ran.err.split('\n').find((held) => /#10\b/.test(held));
  assert.ok(line, ran.err);
  assert.match(line, /^rigger once: /);
  assert.match(line, /from ready to coding/);
  assert.match(line, /refused to record/, 'the move went unrecorded');
  assert.match(line, /EISDIR/, 'the sink\'s own error is named');
});

test('--help\'s line for once says it pulls and finishes one card, then exits', async () => {
  const { code, text } = await surface(['--help']);
  const shown = { status: code, stdout: text, stderr: text };

  assert.equal(shown.status, 0, shown.stderr);
  const line = shown.stdout.split('\n').find((held) => /^\s*once\b/.test(held));
  assert.ok(line, shown.stdout);
  assert.match(line, /  pull and finish one card, then exit$/, line);
  assert.doesNotMatch(line, /before M4/, line);
});

// The maker, dispatched through L1 to the stand-in agent (#486).

/** The line `once` prints for card `number` claimed from the consumer's board, with `outcome` and the workspace at its end. */
const makerLine = (consumer, number, outcome) => `rigger once: claimed #${number} from board ${PROJECT}; ${outcome}, in its workspace, ${join(dirname(realpathSync(consumer)), 'widgets-worktrees', `rigger-${number}`)}`;

test('given once over a fake board with one ready card and a stand-in maker exiting 0 with no pull request, once prints one line for the card in the verbs\' form, escalating it', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent();
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { prepare: ({ fake }) => seedRepositoryAt(fake.statePath, {}) });

  const { code, out, err } = await ran;

  assert.equal(code, 0, err);
  assert.deepEqual(out.split('\n').filter((line) => /#10\b/.test(line)), ['rigger once: card #10 escalated ambiguous by Rigger: card #10\'s maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-10']);
});

// The cases of #1802: what `once` says of a card whose escalation was routed to the role `pm`.

const NO_PULL = 'card #10\'s maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-10';
const TIERS = 'carries labels selecting different tiers for its escalation role `pm`: quick (standard), deep (high)';

/**
 * One `once` over card 10, sent to `pm` for `cause`: a maker that delivered nothing, a maker's own note,
 * or a judge's second failure, whose first an earlier `once` made. `ending` is what became of the role:
 * `settles`, `opens a pull request` and settles, writes a critical `note`, `exits 7`, `does not start`,
 * is never sent for a labels `conflict`, or `ends unrecorded`, the sink refusing its end. `refused` is
 * the forge write or read refused once the escalation is raised. Answers what `once` said, the board's
 * card and the record's escalations.
 */
async function routedOnce({ cause, ending, refused }) {
  const agent = plannedAgent({ 10: { engineer: { exit: 0 }, pm: { exit: ending === 'exits 7' ? 7 : 0 }, reviewer: { exit: 7 } } });
  const settings = { ...config(), escalate: { ambiguous: 'pm' }, kinds: { change: { ...KINDS.change, judges: ['reviewer'] } } };
  settings.roles = { ...settings.roles, pm: { ...settings.roles.pm, labels: { quick: 'standard', deep: 'high' } } };
  const labels = ['type:change', ...(ending === 'conflict' ? ['quick', 'deep'] : [])];
  let store, statePath, head;
  let raised = false;
  let ended = false;
  const noted = async ({ input, cwd }, category, reason) => {
    const body = ['```rigger-escalation', `category: ${category}`, 'item: 1', `reason: ${reason}`, `dispatch: ${/^dispatch: (d-[a-f0-9-]+)$/m.exec(input)[1]}`, '```'].join('\n');
    const posted = await store.answer(['api', 'repos/acme/widgets/issues/10/comments', '-X', 'POST', '-f', `body=${body}`], { cwd, now: () => '2026-10-29T12:00:00Z' });
    assert.equal(posted.status, 0, posted.stderr);
  };
  const pull = () => ({ number: 11, head: 'rigger-10', sha: head, mergeBase: head, diff: '' });
  agent.beforeAgent = async (request) => {
    if (!request.input.includes('handle an escalation for card #10')) {
      if (cause === 'a maker\'s note') await noted(request, 'ambiguous', 'The maker\'s question.');
      if (cause !== 'a judge') raised = true;
      return;
    }
    if (ending === 'note') await noted(request, 'critical', 'The role\'s question.');
    if (ending === 'opens a pull request') seedRepositoryAt(statePath, { ...JSON.parse(readFileSync(statePath, 'utf8')).repository, pullRequests: [pull()] });
    ended = true;
  };
  const REFUSABLE = {
    'the routing comment': (text) => /issues\/10\/comments .*body=(?!Rigger escalates)/.test(text),
    'the comment': (text) => text.includes('body=Rigger escalates'),
    'the move': (text) => text.includes('updateProjectV2ItemFieldValue'),
    'the label': (text) => text.includes('labels[]=rigger:escalated'),
    'the comments read': (text) => ended && /issue\(number: 10\) \{ comments/.test(text),
    'the pull requests read': (text) => ended && text.includes('pullRequests(headRefName'),
  };
  agent.answering = (args) => (raised && REFUSABLE[refused]?.(args.join(' ')) ? { status: 1, stdout: '', stderr: `the forge refuses ${refused}` } : undefined);
  if (ending === 'does not start') agent.observe = ({ host }) => {
    const { spawn } = host;
    host.spawn = (command, args, options) => {
      if (command === 'claude' && options.cwd.includes('/escalations/')) throw Object.assign(new Error('spawn claude ENOENT'), { code: 'ENOENT' });
      return spawn(command, args, { ...options, env: options.env });
    };
  };
  const built = onceWithAgent(agent, { items: [card(10, cause === 'a judge' ? 'Review' : 'Ready', { labels })] }, {
    settings, ...(ending === 'ends unrecorded' ? { refuse: refusingAppend((event) => ended && event.layer === 'L1' && event.event === 'dispatch.end', 'dispatch.end') } : {}),
    prepare: ({ consumer, fake }) => {
      ({ store, statePath } = fake);
      head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
      if (cause === 'a judge') gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-10');
      seedRepositoryAt(statePath, { issues: [{ number: 10, body: ADMITTED, labels }], ...(cause === 'a judge' ? { pullRequests: [pull()] } : {}) });
    } });
  const { out, err } = await built.ran;
  let said = out + err;
  if (cause === 'a judge') {
    raised = true;
    const { stdout, stderr } = await built.invoke();
    said = stdout + stderr;
  }
  const [{ column, labels: held }] = await (await built.fake.model()).operations.readItems();
  return { said, column, labelled: held.includes('rigger:escalated'), escalations: eventsOf(built).filter(({ event }) => event === 'review.escalate') };
}

// The break: the line gives the category of the role's escalation with the reason or the acceptance item of the one it was sent for, or says a role handled a card that is on its way to the owner, in a column it has left.
// proves R-ESCALATE-21
test('once says of a card routed to a role one escalation, its category beside its own reason, and says the role handled it only where it did, in the column the board shows', { timeout: 240_000 }, async (t) => {
  const wentOn = (category, reason) => `role \`pm\` did not settle its escalation, so Rigger escalates it ${category} to the owner: ${reason}`;
  const NOTHING = 'a maker that delivered nothing';
  const NOTE = 'a maker\'s note';
  const EXITED = 'role pm exited 7';
  const QUESTION = 'The role\'s question.';
  const UNSTARTED = 'role pm did not start twice: ';
  const ROWS = [];
  for (const cause of [NOTHING, NOTE]) {
    // What the loop hands on where a write is refused before it has a role's end to report.
    const raisedFirst = `claimed #10 from board ${PROJECT}; ${cause === NOTHING ? `Rigger escalated it as ambiguous: ${NO_PULL}` : 'its maker raised ambiguous for acceptance item 1'}`;
    ROWS.push(
      [cause, 'settles', undefined, 'Coding', 'card #10 role `pm` handled its escalation; card is in Coding'],
      [cause, 'opens a pull request', undefined, 'Review', 'card #10 role `pm` handled its escalation; card is in Review'],
      [cause, 'note', undefined, 'Owner', `card #10 escalated critical by Rigger: ${QUESTION}`],
      [cause, 'exits 7', undefined, 'Owner', `card #10 escalated ambiguous by Rigger: ${EXITED}`],
      [cause, 'does not start', undefined, 'Owner', `card #10 escalated ambiguous by Rigger: ${UNSTARTED}`],
      [cause, 'conflict', undefined, 'Owner', `card #10 escalated ambiguous by Rigger: ${TIERS}`],
      [cause, 'settles', 'the comments read', 'Owner', 'card #10 escalated ambiguous by Rigger: role pm exited 0, and its card\'s issue comments could not be read'],
      [cause, 'ends unrecorded', undefined, 'Coding', 'card #10 role `pm` ended, and Rigger could not settle its escalation'],
    );
    for (const [refused, column] of [['the comment', 'Coding'], ['the move', 'Coding'], ['the label', 'Owner']]) ROWS.push(
      [cause, 'note', refused, column, `card #10 ${wentOn('critical', QUESTION)}`],
      [cause, 'exits 7', refused, column, `card #10 ${wentOn('ambiguous', EXITED)}`],
      [cause, 'does not start', refused, column, `card #10 ${wentOn('ambiguous', UNSTARTED)}`],
      [cause, 'conflict', refused, column, raisedFirst],
    );
    ROWS.push(
      [cause, 'settles', 'the routing comment', 'Coding', raisedFirst],
      [cause, 'settles', 'the pull requests read', 'Coding', raisedFirst],
      [cause, 'opens a pull request', 'the move', 'Coding', raisedFirst],
    );
  }
  for (const [ending, refused, column] of [['settles', undefined, 'Review'], ['note', undefined, 'Owner'], ['exits 7', undefined, 'Owner'], ['note', 'the comment', 'Review'], ['note', 'the move', 'Review'], ['note', 'the label', 'Owner']]) {
    ROWS.push(['a judge', ending, refused, column, `claimed #10 from board ${PROJECT} for its judges alone`]);
  }
  for (const [cause, ending, refused, column, line] of ROWS) await t.test(`${cause}; the role: ${ending}; refused: ${refused ?? 'nothing'}`, async () => {
    const { said, column: shown, labelled, escalations } = await routedOnce({ cause, ending, refused });
    assert.equal(shown, column, said);
    assert.equal(labelled, column === 'Owner' && refused !== 'the label', said);
    assert.ok(said.startsWith(`rigger once: ${line}`), said);
    if (refused !== undefined && refused !== 'the comments read') assert.match(said, new RegExp(`the forge refuses ${refused}`), 'and the refusal');
    if (ending === 'ends unrecorded') assert.match(said, /dispatch\.end/, 'and what went unrecorded');
    const [{ reason: first }] = escalations;
    if (escalations.length > 1) assert.ok(!said.includes(first), `no reason of the escalation the role was sent for: ${said}`);
    if (cause === 'a judge') assert.doesNotMatch(said, /handled|card is in/, 'nothing said of the role, as before this verb routed one');
  });
});

// proves R-WORK-6
test('given once where the stand-in maker exits 0 and opens a pull request on the fake forge, the card ends in Review, once prints that it is in review naming the pull request, and exits 0', async (t) => {
  // The kind's only judge is the owner, so no later card's judges reach this card.
  const settings = { ...config(), kinds: { change: { ...KINDS.change, judges: ['owner'] } } };
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { consumer, origin, fake, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { settings });

  const { code, out, err } = await ran;

  await t.test('exit, review column and pull line', async () => {
    assert.equal(code, 0, err);
    const columns = Object.fromEntries((await (await fake.model()).operations.readItems()).map((item) => [item.number, item.column]));
    assert.deepEqual(columns, { 10: 'Review' });
    assert.deepEqual(out.split('\n').filter((line) => /#10\b/.test(line)), [makerLine(consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review')]);
  });
  await t.test('the local origin contains the advertised head', async () => {
    const view = await fake.store.answer(['pr', 'view', '11', '--json', 'headRefOid']);
    assert.equal(view.status, 0, view.stderr);
    const { headRefOid } = JSON.parse(view.stdout);
    assert.match(headRefOid, /^[0-9a-f]{40}$/);
    assert.doesNotThrow(() => gitIn(origin, 'cat-file', '-e', headRefOid));
  });
});

/** Put a governed pull request at a local head that a continuing maker can check out. */
const prepareContinuation = ({ ruling = 'reviewer', owner = false, conflicting = false } = {}) => ({ consumer, fake }) => {
  const base = gitIn(consumer, 'rev-parse', 'HEAD').trim();
  const initialBranch = gitIn(consumer, 'symbolic-ref', '--short', 'HEAD').trim();
  gitIn(consumer, 'checkout', '-q', '-b', 'rigger-10');
  gitIn(consumer, 'commit', '-q', '--allow-empty', '-m', 'work for review');
  const oldHead = gitIn(consumer, 'rev-parse', 'HEAD').trim();
  gitIn(consumer, 'push', '-q', 'origin', 'rigger-10');
  gitIn(consumer, 'checkout', '-q', initialBranch);
  const sound = markerComment({ card: 10, pull: 11, head: oldHead, body: ADMITTED });
  const revision = markerComment({ card: 10, pull: 11, head: oldHead, body: ADMITTED, role: ruling, verdict: 'needs revision', items: ['unmet'], toSound: 'Print a help line.' });
  const comments = [owner || conflicting ? sound : revision, ...(owner ? [revision] : [])];
  seedRepositoryAt(fake.statePath, {
    pullRequests: [{ number: 11, head: 'rigger-10', sha: oldHead, mergeBase: base, diff: 'diff --git a/help b/help\n', comments, mergeable: conflicting ? 'conflicting' : 'mergeable' }],
    mergeable: { 11: conflicting ? 'CONFLICTING' : 'MERGEABLE' },
  });
  return oldHead;
};

// proves R-FAIL-8
test('once names a continuing fetch hold with both failures in order', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent();
  const prepare = given => {
    prepareContinuation()(given);
    const missing = join(given.consumer, 'fetch refused by fixture');
    assert.equal(existsSync(missing), false);
    gitIn(given.consumer, 'remote', 'set-url', 'origin', missing);
  };
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Review')] }, { prepare });

  const { code, err } = await ran;

  assert.notEqual(code, 0, err);
  assert.match(err, /rigger once: card #10 was held after 2 attempts/);
  const failures = err.split('\n').filter((line) => /^attempt [12]: /.test(line));
  assert.equal(failures.length, 2, err);
  assert.ok(failures.every((line) => /fetch refused by fixture/.test(line)), err);
  assert.deepEqual(agent.runs(), []);
});

for (const { column, ruling, owner, conflicting } of [
  { column: 'Review', ruling: 'reviewer' },
  { column: 'Owner', ruling: 'owner', owner: true },
  { column: 'Coding', ruling: 'reviewer' },
  { column: 'Coding', conflicting: true },
]) {
  test(`once continues a ${column} card ${conflicting ? 'with conflicting mergeability' : `on a ${ruling} ruling`} at L2's head`, SETTLES_WITHIN, async (t) => {
    const agent = plannedAgent({ 10: { engineer: { push: true } } });
    let oldHead;
    const prepare = (given) => { oldHead = prepareContinuation({ ruling, owner, conflicting })(given); };
    const settings = owner ? { ...config(), kinds: { change: { ...KINDS.change, judges: ['reviewer', 'owner'] } } } : config();
    const { origin, fake, ran } = onceWithAgent(agent, { items: [card(10, column)] }, { prepare, settings });

    const { code, out, err } = await ran;
    const head = headIn(origin, 'rigger-10');
    const pull = await fake.store.answer(['pr', 'view', '11', '--json', 'headRefOid']);

    assert.equal(code, 0, err);
    assert.match(out, /continued #10 on pull request #11/);
    assert.notEqual(head, oldHead);
    assert.equal(JSON.parse(pull.stdout).headRefOid, head);
    assert.deepEqual((await (await fake.model()).operations.readItems()).map(({ column: held }) => held), ['Review']);
    const maker = agent.runs().find(({ role }) => role === 'engineer');
    assert.ok(maker, JSON.stringify(agent.runs()));
    assert.match(maker.input, /continuing attempt on its open pull request #11/);
    assert.ok(maker.input.includes(oldHead), maker.input);
    if (conflicting) assert.match(maker.input, /reads pull request #11 as conflicting/);
    else {
      assert.match(maker.input, /item 1 unmet: The widget turns blue when pressed\./);
      assert.match(maker.input, /Print a help line\./);
    }
  });
}

test('once exits non-zero when a continuing maker exits non-zero', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent({ 10: { engineer: { exit: 4 } } });
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Review')] }, { prepare: prepareContinuation() });

  const { code, out, err } = await ran;
  assert.notEqual(code, 0, out);
  assert.match(err, /continued #10 on pull request #11/);
  assert.match(err, /exited 4/);
});

// proves R-WORK-58
test('once names a continuing card whose maker left no checked-out line tip and keeps it in Coding', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent();
  agent.beforeAgent = ({ cwd }) => gitIn(cwd, 'checkout', '--detach', '-q', 'HEAD');
  const { fake, ran } = onceWithAgent(agent, { items: [card(10, 'Review')] }, { prepare: prepareContinuation() });

  const { code, err } = await ran;

  assert.notEqual(code, 0);
  assert.match(err, /card #10.*no readable tip/);
  assert.deepEqual((await (await fake.model()).operations.readItems()).map(({ column }) => column), ['Coding']);
});

test('given once where the maker exits non-zero, once exits non-zero, and prints the card and the exit code', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent({ 10: { engineer: { exit: 4 } } });
  const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  assert.deepEqual(err.split('\n').filter((line) => /#10\b/.test(line)), [makerLine(consumer, 10, 'its maker exited 4')]);
});

test('given once where the maker does not start, once exits non-zero, and prints the card and why', SETTLES_WITHIN, async (t) => {
  // A settings file the Claude Code adapter cannot read, committed so the workspace holds it.
  const agent = plannedAgent();
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { files: { '.claude/settings.json': 'not json' } });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  const lines = err.split('\n').filter((line) => /#10\b/.test(line) && !line.startsWith('rigger once: admission is closed by hold: '));
  assert.equal(lines.length, 1, err);
  assert.equal(err.split('\n').filter((line) => line.startsWith('rigger once: admission is closed by hold: card #10 ')).length, 1, err);
  assert.match(lines[0], /^rigger once: claimed #10 from board 3; its maker did not start: .*settings\.json is no JSON/);
  assert.match(lines[0], /card was held after 2 attempts/);
  assert.deepEqual(agent.runs(), []);
  const attempts = err.split('\n').filter((line) => /^attempt [12]: /.test(line));
  assert.deepEqual(attempts.map((line) => /^attempt (\d+): /.exec(line)?.[1]), ['1', '2']);
  assert.ok(attempts.every((line) => /settings\.json is no JSON/.test(line)), err);
});

// The defects this catches are a maker started with no prompt, whose line says only that it exited 1, and a hold on one failure.
// proves R-FAIL-8
test('given once on Claude Code where the maker\'s agent file was never committed, no maker starts, the card\'s line names the file, and the second failure closes admission with a reason naming it', SETTLES_WITHIN, async () => {
  const agent = plannedAgent();
  const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { agents: ['reviewer'] });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  assert.deepEqual(agent.runs(), []);
  assert.match(err, /^rigger once: .*#10\b.*\.claude\/agents\/engineer\.md/m);
  assertHeldOnSecondFailure(consumer, 'engineer', '.claude/agents/engineer.md');
  assert.match(heldReason(consumer), /#10\b.*\.claude\/agents\/engineer\.md/s);
});

// The defects this catches are a judge started with no prompt, twice, which escalates the card and leaves admission open, and a hold on one failure.
// proves R-FAIL-8
test('given once on Claude Code where a judge\'s agent file is absent from the main line, that judge does not start, and its second failure closes admission with a reason naming the file', SETTLES_WITHIN, async () => {
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { agents: ['engineer'] });

  const { code, out } = await ran;

  assert.notEqual(code, 0, out);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer']);
  assertHeldOnSecondFailure(consumer, 'reviewer', '.claude/agents/reviewer.md');
  assert.match(heldReason(consumer), /#10\b.*\.claude\/agents\/reviewer\.md/s);
});

test('given once where the stand-in maker exits 0 and opens a pull request, and the judge then dispatched under the same claim fails, once prints the claimed line with the maker\'s outcome and the judge\'s failure naming the card and the judge, and exits non-zero', SETTLES_WITHIN, async (t) => {
  // The template's `change` kind names `reviewer` as its one judge.
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  agent.refuseAfterJudgeMake = true;
  const { consumer, fake, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  const columns = Object.fromEntries((await (await fake.model()).operations.readItems()).map((item) => [item.number, item.column]));
  assert.deepEqual(columns, { 10: 'Review' }, err);
  const lines = err.split('\n');
  assert.ok(lines.includes(makerLine(consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review')), err);
  assert.ok(lines.some((line) => /^rigger once: card #10's judge `reviewer` handed back no outcome: /.test(line)), err);
});

// proves R-WORK-2
test('while a card\'s maker runs, the fake board\'s write record shows no move of that card by anything but L2, and the stand-in\'s run writes nothing to the board', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent({ 10: { engineer: { hold: true } } });
  const { consumer, fake, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] });

  const release = await Promise.race([agent.held, ran.then(() => assert.fail('maker did not hold'))]);
  const writesHeld = (await fake.model()).writes();
  const sentHeld = fake.sent().length;
  const transitions = eventsOf({ consumer }).filter((event) => event.layer === 'L2' && event.event === 'transition');
  release();
  await ran;

  assert.deepEqual(writesHeld.map(({ operation, args: [, column] }) => ({ operation, column })), [{ operation: 'moveItem', column: 'Coding' }]);
  assert.deepEqual(transitions.map(({ card: number, from, to }) => ({ card: number, from, to })), [{ card: 10, from: 'ready', to: 'coding' }]);
  const run = agent.runs()[0];
  const during = fake.sent().slice(sentHeld);
  assert.deepEqual(during.filter((args) => args.join(' ').includes('mutation')), [], `the stand-in's run (pid ${run.pid}) sent a write`);
  assert.deepEqual((await fake.model()).writes(), writesHeld, 'a move was written after the maker ran');
});

test('once hands loop the process\'s own environment, which reaches the maker, as a variable set only in the bin\'s environment shows', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent();
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { env: { RIGGER_STAND_IN_MARK: 'from-the-bin' } });

  await ran;

  assert.deepEqual(agent.runs().map((run) => run.env), [{ RIGGER_STAND_IN_MARK: 'from-the-bin' }]);
});

/** Every module under src/cli/, by its path from the repository's root. */
const cliModules = () => readdirSync(join(root, 'src', 'cli')).filter((name) => name.endsWith('.mjs')).map((name) => join('src', 'cli', name));

test('no verb hands loop a maker: every loop built under src/cli/ takes no dispatch option', () => {
  const built = [];
  const visit = (node, file) => {
    if (node === null || typeof node !== 'object') return;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'loop') {
      const [options] = node.arguments;
      assert.equal(options?.type, 'ObjectExpression', `${file}: loop is handed something other than an object literal`);
      built.push({ file, keys: options.properties.map((property) => property.key?.name ?? property.type) });
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach((each) => visit(each, file));
      else if (value && typeof value.type === 'string') visit(value, file);
    }
  };
  for (const file of cliModules()) visit(parse(readFileSync(join(root, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }), file);

  assert.ok(built.length > 0, 'no loop is built under src/cli/');
  assert.deepEqual(built.filter(({ keys }) => keys.includes('dispatch') || keys.includes('SpreadElement')), []);
});

test('no source file under src/ prints that no maker runs before M4', () => {
  const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));
  const saying = files(join(root, 'src')).filter((file) => readFileSync(file, 'utf8').includes('no maker runs before M4'));

  assert.deepEqual(saying, []);
});

// The judges, dispatched through L1 to the stand-in agent under the card's one claim (#490).

/** The line `once` prints for card `number`'s judge `role`, saying `outcome`. */
const judgeLine = (number, role, outcome) => `rigger once: card #${number}'s judge \`${role}\` ${outcome}`;

/** The comments on the fake forge's pull request `number`, and the SHA of its head. */
async function pullComments(fake, number) {
  const view = await fake.store.answer(['pr', 'view', String(number), '--json', 'comments,headRefOid']);
  assert.equal(view.status, 0, view.stderr);
  const { comments, headRefOid } = JSON.parse(view.stdout);
  return { head: headRefOid, bodies: comments.map((comment) => comment.body) };
}

test('given once where a judge runs past its time, once prints that judge\'s role and that its time ran out, and exits non-zero', SETTLES_WITHIN, async (t) => {
  // The reviewer's time is one second, and its stand-in never exits, so the time ends it.
  const settings = { ...config(), roles: { ...template.roles, reviewer: { ...template.roles.reviewer, timeout: 1000 } } };
  const agent = plannedAgent({ 10: { engineer: { pr: true }, reviewer: { forever: true } } });
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { settings });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  assert.ok(err.split('\n').includes(judgeLine(10, 'reviewer', 'ran past its time, 1000 ms, and was ended')), err);
});

test('given once where a judge is not dispatched because a required step failed in its head, once prints the judge\'s role, the step and the failure, and exits non-zero', SETTLES_WITHIN, async (t) => {
  // The step fails only where the newest commit is the stand-in maker's: in the judge's `head`,
  // and never in the maker's workspace, which is made before the maker commits.
  const settings = {
    ...config(),
    kinds: { ...KINDS, change: { ...KINDS.change, provisioning: ['check'] } },
    provisioning: { check: { run: '! git log -1 --format=%s | grep -q "stand-in"', required: true } },
  };
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { settings });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  assert.ok(err.split('\n').includes(judgeLine(10, 'reviewer', 'was not dispatched, because its required step `check` failed in its head: it exited 1')), err);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer']);
});

test('given once where a judge\'s start event is refused, once prints the judge\'s role and the refused event, and exits non-zero', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { refuse: refusingJudgeStart('reviewer') });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  const lines = err.split('\n');
  assert.ok(lines.includes(makerLine(consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review')), err);
  assert.ok(lines.includes(judgeLine(10, 'reviewer', 'handed back no outcome: card #10\'s role `reviewer` was not started, because the event sink refused to record its start: EACCES: the test refuses L3\'s dispatch of reviewer on '
    + `${join(realpathSync(consumer), '.rigger', 'events.jsonl')}`)), err);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer']);
});

test('given once over a Review card whose every agent judge has findings at the head, once dispatches nothing for it, and prints nothing for it but that no card was pullable', async (t) => {
  // The first `once` leaves #10 in Review with the reviewer's findings at its head; the second
  // runs over the same repository and the same fake forge, as the first left them.
  const agent = plannedAgent({ 10: { engineer: { pr: true }, reviewer: { findings: true } } });
  const { consumer, fake, ran, invoke } = onceWithAgent(agent, { items: [card(10, 'Ready')] });
  const first = await ran;
  await t.test('maker line followed by the judge result', async () => {
    const { code, out, err } = first;
    assert.deepEqual([...out.split('\n'), ...err.split('\n')].filter((line) => /#10\b/.test(line)), [
      makerLine(consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review'),
      judgeLine(10, 'reviewer', 'exited 0'),
    ], `${code}\n${err}`);
  });
  await t.test('only the maker and reviewer ran', async () => {
    assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer', 'reviewer']);
  });
  assert.equal(first.code, 0, first.err);
  const { head, bodies } = await pullComments(fake, 11);
  assert.deepEqual(bodies.map((body) => body.split('\n').filter((line) => /^(head|role): /.test(line))), [[`head: ${head}`, 'role: reviewer']], 'the first once left no marker at the head, so the test proves nothing');
  const before = eventsOf({ consumer }).length;

  const again = await invoke();

  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual([...again.stdout.split('\n'), ...again.stderr.split('\n')].filter(Boolean), [`rigger once: from board ${PROJECT}, no card was pullable`, 'rigger once: the board holds work: 1 card waits on the forge']);
  const later = eventsOf({ consumer }).slice(before);
  assert.ok(later.some((event) => event.layer === 'L3' && event.event === 'trigger'), 'the second once recorded nothing, so the test proves nothing');
  assert.deepEqual(later.filter((event) => (event.layer === 'L3' && event.event === 'dispatch') || (event.layer === 'L1' && event.event === 'dispatch.start')), []);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer', 'reviewer']);
});

/** The roles of every L3 `dispatch` event in `events` that names one, in order. */
const rolesDispatched = (events) => events.filter((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role !== undefined).map((event) => event.role);

test('given once over a board holding one ready type:spike card, the maker dispatched is spikeEngineer\'s agent file and its judge reviewer\'s, as the stand-in\'s recorded prompt and arguments show', SETTLES_WITHIN, async (t) => {
  const agent = plannedAgent({ 10: { 'spike-engineer': { pr: true } } });
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready', { labels: ['type:spike'] })] });

  const { code, err } = await ran;

  assert.equal(code, 0, err);
  const runs = agent.runs().map(({ args, input, cwd }) => ({ agentFile: args[args.indexOf('--append-system-prompt-file') + 1], input, cwd }));
  assert.equal(runs.length, 2, JSON.stringify(runs));
  const [maker, judge] = runs;
  assert.equal(maker.agentFile, join(maker.cwd, '.claude', 'agents', 'spike-engineer.md'));
  assert.match(maker.input, /^Rigger dispatched this session, unattended, as the maker for card #10\./);
  assert.equal(judge.agentFile, join(judge.cwd, '.claude', 'agents', 'reviewer.md'));
  assert.match(judge.input, /^Rigger dispatched this session, unattended, as the judge `reviewer` of pull request #11, /);
});

// proves R-LOOP-11
test('given once over a type:spec card whose kind names owner beside its agent judges, no L3 dispatch event and no L1 dispatch.start names the role owner, and once prints that the owner judges last', SETTLES_WITHIN, async (t) => {
  // The template's `spec` kind names `reviewer`, `engineer` and `architect`, then `owner`.
  const agent = plannedAgent({ 10: { pm: { pr: true } } });
  const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready', { labels: ['type:spec'] })] });

  const { code, out, err } = await ran;

  assert.equal(code, 0, err);
  const events = eventsOf({ consumer });
  assert.deepEqual(rolesDispatched(events).sort(), ['architect', 'engineer', 'pm', 'reviewer']);
  const starts = events.filter((event) => event.layer === 'L1' && event.event === 'dispatch.start');
  assert.equal(starts.length, 4, JSON.stringify(starts));
  assert.deepEqual(starts.filter((event) => /\bowner\b/.test(JSON.stringify(event))), []);
  assert.ok(out.split('\n').includes(judgeLine(10, 'owner', 'judges last, once every agent judge is satisfied, and Rigger never dispatches it')), out);
});

test('given once over a Review card whose agent judge has no findings at the head, once pulls it for its judges alone, prints that and the judge\'s line, and exits 0 once the judge exits 0', async (t) => {
  // The first `once` leaves #10 in Review with a reviewer that exited 3 and wrote no findings; the
  // second runs over the same repository and the same fake forge, its reviewer writing them.
  const agent = plannedAgent({ 10: { engineer: { pr: true }, reviewer: { exit: 3 } } });
  const { consumer, fake, ran, invoke } = onceWithAgent(agent, { items: [card(10, 'Ready')] });
  const first = await ran;
  await t.test('the first invocation fails on the reviewer exit', async () => {
    assert.notEqual(first.code, 0, first.out);
  });
  assert.ok(first.err.split('\n').includes(judgeLine(10, 'reviewer', 'exited 3')), first.err);
  agent.plan(10, 'reviewer', { findings: true });

  const again = await invoke();

  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(again.stdout.split('\n').filter((line) => /#10\b/.test(line)), [
    `rigger once: claimed #10 from board ${PROJECT} for its judges alone`,
    judgeLine(10, 'reviewer', 'exited 0'),
  ]);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer', 'reviewer', 'reviewer']);
});

test('given once where a judge does not start, once prints the judge\'s role and why, and exits non-zero', SETTLES_WITHIN, async (t) => {
  // A Bash rule for a compound command line admits nothing, and the Claude Code adapter refuses it
  // only for a role that reaches a directory, as a judge reaches its `head` and the maker reaches none.
  const files = { '.claude/settings.json': JSON.stringify({ permissions: { allow: ['Bash(npm ci && npm test)'] } }) };
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { files });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  const line = err.split('\n').find((held) => held.startsWith(judgeLine(10, 'reviewer', '')));
  assert.ok(line, err);
  assert.ok(line.startsWith(judgeLine(10, 'reviewer', 'was held after two dispatches that failed the same way:')), line);
  assert.match(err, /second:.*Bash\(npm ci && npm test\), a rule for a compound command line/, err);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer']);
});

test('given once where a judge is dispatched and its dispatch then fails, once prints the judge\'s role and the failure, and exits non-zero', SETTLES_WITHIN, async (t) => {
  // L1's start of the judge's dispatch is refused: of the role dispatches, only a judge's carries the facts of the head it rules on.
  const preload = refusingAppend(event => event.layer === 'L1' && event.event === 'dispatch.start' && event.facts !== undefined, 'L1\'s start of a judge\'s dispatch');
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { refuse: preload });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  const line = err.split('\n').find((held) => held.startsWith(judgeLine(10, 'reviewer', '')));
  assert.ok(line, err);
  assert.ok(line.startsWith(judgeLine(10, 'reviewer', 'was dispatched, and its dispatch failed: ')), line);
  // L1's failure names the refused event on the lines after its first.
  assert.match(line, /the sink refused 1 L1 event\(s\) of dispatch d-[0-9a-f-]+, card #10, so they went unrecorded:$/, line);
  assert.match(err, /EACCES: the test refuses L1's start of a judge's dispatch on /, err);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer']);
});

test('given once where a judge\'s directory cannot be made, once prints the judge\'s role and why, and exits non-zero', SETTLES_WITHIN, async (t) => {
  // A plain file where the judges' directories go, beside the workspaces under the default root.
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, {
    prepare({ consumer }) {
      const root = join(dirname(consumer), 'widgets-worktrees');
      mkdirSync(root, { recursive: true });
      writeFileSync(join(root, 'judges'), 'not a directory');
      const blocker = join(dirname(consumer), 'widgets-worktrees', 'judges');
      assert.ok(existsSync(blocker) && lstatSync(blocker).isFile(),
        'judge-directory blocker is a regular file before invocation');
    },
  });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  const line = err.split('\n').find((held) => held.startsWith(judgeLine(10, 'reviewer', '')));
  assert.ok(line, err);
  assert.ok(line.startsWith(judgeLine(10, 'reviewer', 'was not dispatched, because its directory could not be made: ')), line);
  assert.match(line, /judges\/rigger-10\/reviewer/, line);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer']);
});

// A card whose judges are mixed, one handing back beside one whose start event is refused (#612).

/** The config with the `change` kind naming `judges`, in that order, each run with no provisioning step unless `provisioning` names one. */
const judgedBy = (judges, { provisioning, roles } = {}) => ({
  ...config(),
  ...(roles === undefined ? {} : { roles: { ...template.roles, ...roles } }),
  ...(provisioning === undefined ? {} : { provisioning }),
  kinds: { ...KINDS, change: { ...KINDS.change, judges, provisioning: provisioning === undefined ? [] : Object.keys(provisioning) } },
});

/** The start of the line `once` prints for card #10's judge `role` whose start event the preload refused. */
const refusedLine = (role) => judgeLine(10, role, `handed back no outcome: card #10's role \`${role}\` was not started, because the event sink refused to record its start: EACCES: the test refuses L3's dispatch of ${role} on `);

/**
 * Every line `once` printed naming card #10, each line that starts as `starts` holds being read as
 * that start, so a line naming the consumer's own path is compared without it.
 */
const linesOf10 = (out, err, starts = []) => [...out.split('\n'), ...err.split('\n')]
  .filter((line) => /#10\b/.test(line))
  .map((line) => starts.find((start) => line.startsWith(start)) ?? line);

for (const [judges, first, second] of [[['reviewer', 'architect'], 'handed back', 'refused'], [['architect', 'reviewer'], 'refused', 'handed back']]) {
  test(`given once over a card whose judges are ${judges.join(' then ')}, the reviewer exiting 0 and the architect's start event refused, once prints a line for each judge in the order L2 named them, the ${first} one first and the ${second} one second, and exits non-zero`, SETTLES_WITHIN, async (t) => {
    const agent = plannedAgent({ 10: { engineer: { pr: true } } });
    const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { settings: judgedBy(judges), refuse: refusingJudgeStart('architect') });

    const { code, out, err } = await ran;

    assert.notEqual(code, 0, out);
    const judgeLines = { reviewer: judgeLine(10, 'reviewer', 'exited 0'), architect: refusedLine('architect') };
    assert.deepEqual(linesOf10(out, err, [refusedLine('architect')]), [
      makerLine(consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review'),
      ...judges.map((role) => judgeLines[role]),
    ], err);
  });
}

test('given once over a card whose judges are reviewer, architect and pm, the reviewer exiting 0, the architect\'s start event refused and the pm withheld for a required step failing in its head, once prints each judge\'s line in that order, the failure and the withholding each with why, and exits non-zero', SETTLES_WITHIN, async (t) => {
  // The step fails only in the head of the judge directory named `pm`: `<root>/judges/rigger-10/pm/head`.
  const provisioning = { check: { run: 'test "$(basename "$(dirname "$PWD")")" != pm', required: true } };
  const agent = plannedAgent({ 10: { engineer: { pr: true } } });
  const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { settings: judgedBy(['reviewer', 'architect', 'pm'], { provisioning }), refuse: refusingJudgeStart('architect') });

  const { code, out, err } = await ran;

  assert.notEqual(code, 0, out);
  // The preload refuses every L3 dispatch naming the architect, so the step in its head is the start refused.
  const architect = judgeLine(10, 'architect', 'handed back no outcome: card #10\'s step `check` was not started, because the event sink refused to record its start: EACCES: the test refuses L3\'s dispatch of architect on ');
  assert.deepEqual(linesOf10(out, err, [architect]), [
    makerLine(consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review'),
    judgeLine(10, 'reviewer', 'exited 0'),
    architect,
    judgeLine(10, 'pm', 'was not dispatched, because its required step `check` failed in its head: it exited 1'),
  ], err);
});

for (const [plan, roles, said] of [
  [{ exit: 3 }, undefined, 'exited 3'],
  [{ forever: true }, { reviewer: { ...template.roles.reviewer, timeout: 1000 } }, 'ran past its time, 1000 ms, and was ended'],
]) {
  test(`given once over a card whose reviewer hands back, ${said}, beside an architect whose start event is refused, once prints the reviewer's line as it says that outcome, and exits non-zero`, SETTLES_WITHIN, async (t) => {
    const agent = plannedAgent({ 10: { engineer: { pr: true }, reviewer: plan } });
    const { consumer, ran } = onceWithAgent(agent, { items: [card(10, 'Ready')] }, { settings: judgedBy(['reviewer', 'architect'], { roles }), refuse: refusingJudgeStart('architect') });

    const { code, out, err } = await ran;

    assert.notEqual(code, 0, out);
    assert.deepEqual(linesOf10(out, err, [refusedLine('architect')]), [
      makerLine(consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review'),
      judgeLine(10, 'reviewer', said),
      refusedLine('architect'),
    ], err);
  });
}

for (const { row, extra, code, column, line } of [
  { row: 'the forge merges it', extra: {}, code: 0, column: 'Done', line: /card #10 merged pull request #11\b/ },
  { row: 'the forge answers it closed', extra: { pullStates: { 11: 'closed' } }, code: 1, column: 'Review', line: /card #10 did not merge pull request #11: refused, closed/ },
]) {
  test(`once, given a Review card whose judge is sound and whose pull request is mergeable, makes the merge, and where ${row} prints so and exits ${code}`, async () => {
    const head = '6'.repeat(40);
    const comments = [markerComment({ card: 10, pull: 11, head, body: ADMITTED })];
    const seed = { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: '7'.repeat(40), comments }], mergeable: { 11: 'MERGEABLE' }, ...extra };

    const ran = await once({ items: [card(10, 'Review')] }, { seed });

    assert.equal(ran.code, code, `${ran.out}\n${ran.err}`);
    // A verb exiting non-zero says what it did on standard error.
    assert.match(code === 0 ? ran.out : ran.err, line);
    assert.deepEqual(await columnsOf(ran), { 10: column });
    assert.deepEqual(eventsOf(ran).filter(({ event }) => event === 'merge.end').map(({ card: number, outcome }) => ({ number, outcome })), [{ number: 10, outcome: code === 0 ? 'merged' : 'refused' }]);
  });
}

test('once, given two Review cards each ready to merge, finishes one card: it merges the first in pull order and leaves the other in Review', async () => {
  const head = (card) => String(card).padStart(40, '6');
  const pullRequest = (card, number) => ({ number, head: `rigger-${card}`, sha: head(card), mergeBase: '7'.repeat(40), comments: [markerComment({ card, pull: number, head: head(card), body: ADMITTED })] });
  const seed = { pullRequests: [pullRequest(10, 11), pullRequest(20, 21)], mergeable: { 11: 'MERGEABLE', 21: 'MERGEABLE' } };

  const ran = await once({ items: [card(10, 'Review'), card(20, 'Review')] }, { seed });

  assert.equal(ran.code, 0, `${ran.out}\n${ran.err}`);
  assert.deepEqual(await columnsOf(ran), { 10: 'Done', 20: 'Review' });
  assert.match(ran.out, /card #10 merged pull request #11\b/);
  assert.doesNotMatch(ran.out, /#20/);
});

test('once dispatches and writes nothing for labelled unmerged cards across active stages and selection conflicts', SETTLES_WITHIN, async () => {
  const cases = [
    { labels: ['type:change'], body: ADMITTED },
    { labels: ['type:change'], body: '' },
    { labels: ['type:change'], title: 'Paint a widget', body: '## Acceptance\n\n- Paint a widget.\n' },
    { labels: ['area:other'], body: ADMITTED },
    { labels: ['type:change', 'type:spec'], body: ADMITTED },
    { labels: ['type:change', 'type:epic'], body: ADMITTED },
    { labels: ['type:change', 'tier:standard', 'tier:high'], body: ADMITTED },
    { labels: ['type:change', 'provider:claude', 'provider:codex'], body: ADMITTED },
  ];
  const settings = config();
  settings.roles = { ...settings.roles, engineer: { ...settings.roles.engineer,
    labels: { 'tier:standard': 'standard', 'tier:high': 'high' },
    providerLabels: { 'provider:claude': 'claude', 'provider:codex': 'codex' } } };
  const items = [];
  for (const column of ['Ready', 'Coding', 'Review', 'Owner']) {
    for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
      for (const each of cases) items.push(card(items.length + 1, column, { ...each, labels: [...each.labels, label] }));
    }
  }
  const ran = await once({ items }, { settings,
    seed: { branches: items.filter((item) => item.number % 2).map((item) => `rigger-${item.number}`) } });
  assert.equal(ran.code, 0, `${ran.out}\n${ran.err}`);
  assert.match(ran.out, /no card was pullable/);
  assert.deepEqual(ran.agentRuns(), []);
  assert.deepEqual((await ran.model()).writes(), []);
  assert.deepEqual(await columnsOf(ran), Object.fromEntries(items.map((item) => [item.number, item.column])));
  assert.equal(existsSync(join(dirname(realpathSync(ran.consumer)), 'widgets-worktrees')), false);
  const events = existsSync(join(ran.consumer, '.rigger', 'events.jsonl')) ? eventsOf(ran) : [];
  assert.deepEqual(events.filter(({ event }) => /dispatch|escalat|transition/.test(event)), []);
  for (const args of ran.fake.sent()) {
    assert.equal(args[0], 'api', JSON.stringify(args));
    if (args[1] === 'graphql') {
      assert.ok(parseDocument(args[3].slice('query='.length)).operations.every(({ type }) => type === 'query'), JSON.stringify(args));
    } else {
      assert.equal(args[args.indexOf('-X') + 1], 'GET', JSON.stringify(args));
    }
  }
});

// proves R-ESCALATE-11
test('once reads the owner removing an escalation label before its next invocation and resumes ordinary work', async () => {
  const ran = await once({ items: [card(151, 'Ready', { labels: ['type:change', 'RIGGER:ESCALATED'] })] });
  assert.equal(ran.code, 0, ran.err);
  assert.deepEqual(ran.agentRuns(), []);
  setEscalationLabel(ran.fake);

  const resumed = await ran.rerun();

  assert.equal(resumed.code, 1, `${resumed.out}\n${resumed.err}`);
  assert.match(resumed.err, /claimed #151.*Rigger escalated it as ambiguous: card #151's maker started its work from the beginning and exited 0, and the forge holds no open pull request/, resumed.err);
  assert.equal(resumed.agentRuns().length, 1);
  assert.deepEqual(await columnsOf(resumed), { 151: 'Coding' });
  assert.equal(existsSync(join(dirname(realpathSync(resumed.consumer)), 'widgets-worktrees', 'rigger-151')), true);
  const after = await (await resumed.model()).operations.readItems();
  assert.deepEqual(after[0].labels, ['type:change']);
});

/** A labelled card with a merged PR and a real workspace holding an uncommitted marker. */
async function labelledMerge(column, branch, label) {
  const worktrees = temporaryDirectory('rigger-once-escalated-merge-');
  const path = join(worktrees, 'rigger-161');
  const settings = { ...config(), worktrees: { root: worktrees } };
  const ran = await once({ items: [card(161, column, { labels: ['type:change', label] })] }, {
    settings,
    seed: { branches: branch ? ['rigger-161'] : [], pullRequests: [{ number: 162, head: 'rigger-161', sha: '6'.repeat(40), merged: true }] },
    prepare: ({ consumer }) => {
      worktreeAt(consumer, path, 'rigger-161');
      writeFileSync(join(path, 'marker'), 'uncommitted fixture\n');
    },
  });
  return { ran, path };
}

// proves R-ESCALATE-10
test('once cleans a labelled merged Review or Owner card before moving it to Done', async () => {
  for (const column of ['Review', 'Owner']) {
    for (const branch of [false, true]) {
      for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
        const { ran, path } = await labelledMerge(column, branch, label);
        assert.equal(ran.code, 0, `${ran.out}\n${ran.err}`);
        assert.deepEqual(await columnsOf(ran), { 161: 'Done' });
        assert.equal(existsSync(path), false, path);
        assert.equal(worktreeList(ran.consumer).includes(path), false);
        assert.deepEqual(ran.agentRuns(), []);
        const events = eventsOf(ran);
        const removed = events.findIndex(({ event, path: at }) => event === 'workspace.removed' && at === path);
        const done = events.findIndex(({ event, to }) => event === 'transition' && to === 'done');
        assert.ok(removed >= 0 && done > removed, JSON.stringify(events));
      }
    }
  }
});

// proves R-ESCALATE-10
test('once preserves a labelled merged Ready or Coding card workspace under its existing forge refusal', async () => {
  for (const column of ['Ready', 'Coding']) {
    for (const branch of [false, true]) {
      for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
        const { ran, path } = await labelledMerge(column, branch, label);
        assert.equal(ran.code, 0, `${ran.out}\n${ran.err}`);
        assert.match(`${ran.out}\n${ran.err}`, /forge holds pull request #162, merged/);
        assert.equal(readFileSync(join(path, 'marker'), 'utf8'), 'uncommitted fixture\n');
        assert.ok(worktreeList(ran.consumer).includes(path));
        assert.deepEqual(await columnsOf(ran), { 161: column });
        assert.deepEqual((await ran.model()).writes(), []);
        assert.deepEqual(ran.agentRuns(), []);
        const events = existsSync(join(ran.consumer, '.rigger', 'events.jsonl')) ? eventsOf(ran) : [];
        assert.equal(events.some(({ event }) => event === 'workspace.removed'), false);
      }
    }
  }
});

test('once leaves merged labelled epics and unselected cards unpulled in every active stage', async () => {
  const items = ['Ready', 'Coding', 'Review', 'Owner'].map((column, at) =>
    card(171 + at, column, { labels: [...(at % 2 ? ['type:change', 'type:epic'] : ['area:other']), 'rigger:escalated'] }));
  const ran = await once({ items }, { seed: { pullRequests: items.map(({ number }) => ({ number: number + 100, head: `rigger-${number}`, sha: '6'.repeat(40), merged: true })) } });
  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /no card was pullable/);
  assert.deepEqual(ran.agentRuns(), []);
  assert.deepEqual((await ran.model()).writes(), []);
  assert.equal(existsSync(join(dirname(realpathSync(ran.consumer)), 'widgets-worktrees')), false);
});

/** Checks a labelled card against the fresh maker that starts once a person clears its label. */
async function withheldDispatch(column) {
    for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
      const ran = await once({ items: [card(181, column, { labels: ['type:change', label] })] });
      assert.equal(ran.code, 0, `${column}: ${ran.out}\n${ran.err}`);
      assert.match(ran.out, /no card was pullable/);
      assert.deepEqual(ran.agentRuns(), []);
      assert.deepEqual((await ran.model()).writes(), []);
      assert.deepEqual(await columnsOf(ran), { 181: column });
      assert.equal(existsSync(join(dirname(realpathSync(ran.consumer)), 'widgets-worktrees')), false);
      setEscalationLabel(ran.fake);

      const resumed = await ran.rerun();

      assert.equal(resumed.code, 1, `${column}: ${resumed.out}\n${resumed.err}`);
      assert.match(resumed.err, /claimed #181.*Rigger escalated it as ambiguous: card #181's maker started its work from the beginning and exited 0, and the forge holds no open pull request/);
      assert.equal(resumed.agentRuns().length, 1);
      assert.deepEqual(await columnsOf(resumed), { 181: 'Coding' });
      assert.equal(existsSync(join(dirname(realpathSync(resumed.consumer)), 'widgets-worktrees', 'rigger-181')), true);
    }
}

/** Checks a labelled card against a governed continuation that starts once its label is cleared. */
async function withheldContinuation(t, column) {
    for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
      const agent = plannedAgent({ 10: { engineer: { push: true }, reviewer: { exit: 3 } } });
      const owner = column === 'Owner';
      const settings = owner ? { ...config(), kinds: { change: { ...KINDS.change, judges: ['reviewer', 'owner'] } } } : config();
      const { consumer, fake, ran, invoke } = onceWithAgent(agent, { items: [card(10, column, { labels: ['type:change', label] })] },
        { settings, prepare: prepareContinuation({ ruling: owner ? 'owner' : 'reviewer', owner }) });

      const waiting = await ran;

      assert.equal(waiting.code, 0, `${column}: ${waiting.out}\n${waiting.err}`);
      assert.match(waiting.out, /no card was pullable/);
      assert.deepEqual(agent.runs(), []);
      assert.deepEqual((await fake.model()).writes(), []);
      assert.equal((await (await fake.model()).operations.readItems())[0].column, column);
      assert.deepEqual(eventsOf({ consumer }).filter(({ event }) => /dispatch|escalat|transition/.test(event)), []);
      setEscalationLabel(fake);

      const resumed = await invoke();

      assert.equal(resumed.status, 1, `${column}: ${resumed.stdout}\n${resumed.stderr}`);
      assert.match(resumed.stderr, /continued #10 on pull request #11/);
      assert.match(resumed.stderr, /judge `reviewer` exited 3/);
      assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer', 'reviewer']);
      assert.equal((await (await fake.model()).operations.readItems())[0].column, 'Review');
    }
}

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise dispatchable labelled Ready card until its label is removed', SETTLES_WITHIN, () => withheldDispatch('Ready'));

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise dispatchable labelled Coding card until its label is removed', SETTLES_WITHIN, () => withheldDispatch('Coding'));

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise dispatchable labelled Review card until its label is removed', SETTLES_WITHIN, () => withheldDispatch('Review'));

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise continuing labelled Coding card until its label is removed', SETTLES_WITHIN, (t) => withheldContinuation(t, 'Coding'));

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise continuing labelled Review card until its label is removed', SETTLES_WITHIN, (t) => withheldContinuation(t, 'Review'));

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise continuing labelled Owner card until its label is removed', SETTLES_WITHIN, (t) => withheldContinuation(t, 'Owner'));


/** Changes only the label whose removal is the owner's acknowledgement. */
function setEscalationLabel(fake, label) {
  const state = fake.statePath;
  const held = JSON.parse(readFileSync(state, 'utf8'));
  const item = held.model.items[0];
  item.labels = ['type:change', ...(label === undefined ? [] : [label])];
  const repository = (item.repository ?? held.repo).toLowerCase();
  const issue = held.repository?.issues?.find((candidate) => candidate.number === item.number
    && (candidate.repository ?? held.repo).toLowerCase() === repository);
  // Where the timeline lists the label's addition, a real forge lists its removal there too.
  const added = label === undefined ? issue?.events?.find((each) => each.kind === 'labeled' && each.label.toLowerCase() === 'rigger:escalated') : undefined;
  if (added !== undefined) recordEvent(issue, 'unlabeled', { label: added.label, actor: 'the-owner' });
  if (issue !== undefined) issue.labels = [...item.labels];
  writeFileSync(state, JSON.stringify(held));
}

/** Checks a genuinely mergeable or critical Owner card before and after the owner clears its label. */
async function withheldOpenPullAction(action) {
  for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
    const head = '6'.repeat(40);
    const settings = { ...config(), kinds: { change: { ...KINDS.change, judges: ['reviewer', 'owner'] } } };
    const owner = action === 'merge' ? {} : { verdict: 'critical', toSound: 'Keep the user files.' };
    const comments = [markerComment({ card: 10, pull: 11, head, body: ADMITTED }),
      markerComment({ card: 10, pull: 11, head, body: ADMITTED, role: 'owner', ...owner })];
    const seed = { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: '7'.repeat(40), comments }],
      mergeable: { 11: 'MERGEABLE' } };
    const ran = await once({ items: [card(10, 'Owner', { labels: ['type:change', label] })] }, { settings, seed });

    assert.equal(ran.code, 0, `${ran.out}\n${ran.err}`);
    assert.match(ran.out, /no card was pullable/);
    assert.deepEqual(ran.agentRuns(), []);
    assert.deepEqual((await ran.model()).writes(), []);
    assert.deepEqual(await columnsOf(ran), { 10: 'Owner' });
    assert.deepEqual(ran.fake.sent().filter(([verb, path]) => verb === 'api' && path === 'repos/acme/widgets/pulls/11/merge'), []);
    assert.equal(existsSync(join(dirname(realpathSync(ran.consumer)), 'widgets-worktrees')), false);
    assert.deepEqual(eventsOf(ran).filter(({ event }) => /dispatch|escalat|transition|workspace|merge/.test(event)), []);
    setEscalationLabel(ran.fake);

    const resumed = await ran.rerun();

    assert.equal(resumed.code, 0, `${resumed.out}\n${resumed.err}`);
    if (action === 'merge') {
      assert.match(resumed.out, /card #10 merged pull request #11/);
      assert.deepEqual(resumed.fake.sent().filter(([verb, path]) => verb === 'api' && path === 'repos/acme/widgets/pulls/11/merge'),
        [['api', 'repos/acme/widgets/pulls/11/merge', '-X', 'PUT', '-f', `sha=${head}`, '-f', 'merge_method=merge']]);
      assert.deepEqual(eventsOf(resumed).filter(({ event }) => event === 'merge.end').map(({ outcome }) => outcome), ['merged']);
      assert.deepEqual(await columnsOf(resumed), { 10: 'Done' });
    } else {
      assert.match(resumed.out, /#10.*escalate.*critical/);
      assert.deepEqual(eventsOf(resumed).filter(({ event }) => event === 'review.escalate').map(({ category }) => category), ['critical']);
      assert.deepEqual(await columnsOf(resumed), { 10: 'Owner' });
    }
  }
}

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise owed Review judge on an open pull until its label is removed', SETTLES_WITHIN, async (t) => {
  for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
    const agent = plannedAgent({ 10: { engineer: { pr: true }, reviewer: { exit: 3 } } });
    const { consumer, fake, ran, invoke } = onceWithAgent(agent, { items: [card(10, 'Ready')] });
    const made = await ran;
    assert.equal(made.code, 1, `${made.out}\n${made.err}`);
    assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer', 'reviewer']);
    assert.equal((await (await fake.model()).operations.readItems())[0].column, 'Review');
    const writesBefore = (await fake.model()).writes();
    const eventsBefore = eventsOf({ consumer });
    setEscalationLabel(fake, label);

    const waiting = await invoke();

    assert.equal(waiting.status, 0, `${waiting.stdout}\n${waiting.stderr}`);
    assert.match(waiting.stdout, /no card was pullable/);
    assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer', 'reviewer']);
    assert.deepEqual((await fake.model()).writes(), writesBefore);
    assert.equal((await (await fake.model()).operations.readItems())[0].column, 'Review');
    assert.deepEqual(eventsOf({ consumer }).slice(eventsBefore.length).filter(({ event }) => /dispatch|escalat|transition|workspace|merge/.test(event)), []);
    setEscalationLabel(fake);

    const resumed = await invoke();

    assert.equal(resumed.status, 1, `${resumed.stdout}\n${resumed.stderr}`);
    assert.match(resumed.stderr, /judge `reviewer` exited 3/);
    assert.deepEqual(agent.runs().map(({ role }) => role), ['engineer', 'reviewer', 'reviewer']);
    assert.deepEqual(eventsOf({ consumer }).slice(eventsBefore.length).filter(({ event, role }) => event === 'dispatch' && role !== undefined).map(({ role }) => role), ['reviewer']);
  }
});

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise admitted Owner merge on an open pull until its label is removed', SETTLES_WITHIN, () => withheldOpenPullAction('merge'));

// proves R-ESCALATE-10, R-ESCALATE-11
test('once withholds an otherwise critical Owner escalation on an open pull until its label is removed', SETTLES_WITHIN, () => withheldOpenPullAction('escalate'));


test('the owner label control updates seeded issue facts by repository and issue identity', () => {
  // #860's seedRepository/boardOf at bb41bb5 shares these actual issue facts with board reads.
  const fake = forgeAt(temporaryDirectory('rigger-owner-label-control-'), {
    repo: REPO, project: PROJECT,
    board: { columns: COLUMNS, items: [card(10, 'Owner', { labels: ['type:change', 'RIGGER:ESCALATED'] })] },
  });
  seedRepositoryAt(fake.statePath, { issues: [
    { number: 10, repository: 'ACME/WIDGETS', labels: ['type:change', 'RIGGER:ESCALATED'], body: 'Keep the owner evidence.' },
    { number: 10, repository: 'someone/widgets', labels: ['foreign', 'rigger:escalated'] },
    { number: 11, repository: REPO, labels: ['other', 'rigger:escalated'] },
  ] });
  const state = fake.statePath;
  const before = JSON.parse(readFileSync(state, 'utf8'));

  setEscalationLabel(fake);

  const cleared = JSON.parse(readFileSync(state, 'utf8'));
  assert.deepEqual(cleared.repository.issues, [
    { ...before.repository.issues[0], labels: ['type:change'] },
    before.repository.issues[1], before.repository.issues[2],
  ]);
  assert.deepEqual(cleared.model.items[0].labels, ['type:change']);
  assert.deepEqual({ ...cleared, model: before.model, repository: before.repository }, before);

  setEscalationLabel(fake, 'rigger:escalated');

  const labelled = JSON.parse(readFileSync(state, 'utf8'));
  assert.deepEqual(labelled.repository.issues[0], { ...before.repository.issues[0], labels: ['type:change', 'rigger:escalated'] });
  assert.deepEqual(labelled.repository.issues.slice(1), before.repository.issues.slice(1));
  assert.deepEqual(labelled.model.items[0].labels, ['type:change', 'rigger:escalated']);
});


// proves R-WORK-56
test('once reports the ordinary refusal after closed cleanup exactly once with the existing refusal exit status', async () => {
  const directory = temporaryDirectory('rigger-once-closed-refusal-');
  const settings = config();
  settings.worktrees = { ...settings.worktrees, root: directory };
  const scratch = join(directory, 'scratch', 'rigger-91', 'reviewer');
  const ran = await once({ items: [card(91, 'Review', { body: 'No acceptance.' })] }, { settings,
    seed: { pullRequests: [{ number: 1091, head: 'rigger-91', sha: 'a'.repeat(40), closed: true }] },
    prepare: () => {
      mkdirSync(scratch, { recursive: true });
      writeFileSync(join(scratch, 'cleanup-witness.txt'), 'closed card scratch');
      assert.equal(existsSync(scratch), true, 'actual scratch exists before once');
    },
  });
  assert.equal(existsSync(scratch), false, 'closed cleanup removes actual scratch before the ordinary once refusal');
  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /rigger once: card #91 refused: missing acceptance/);
  assert.equal((ran.out.match(/missing acceptance/g) ?? []).length, 1, ran.out);
  assert.doesNotMatch(ran.out, /undefined|no card was pullable|judges alone/);
  assert.deepEqual(ran.agentRuns(), []);
  assert.deepEqual((await ran.model()).writes(), []);
  assert.deepEqual((await (await ran.model()).operations.readItems()).map(({ number, column }) => [number, column]), [[91, 'Review']]);
  const state = JSON.parse(readFileSync(ran.fake.statePath, 'utf8'));
  assert.equal((state.repository.issues[0].comments ?? []).length, 0);
  assert.deepEqual(state.repository.issues[0].labels, ['type:change']);
});


import { lockWorktreeAt } from './git-repository.mjs';

// proves R-WORK-56, R-WORK-38
test('once and run report the ordinary Owner result plus every real remaining cleanup path and wait for label acknowledgement', SETTLES_WITHIN, async () => {
  const number = 92;
  /** A closed Owner card whose workspace and escalation directory a person holds, run once by `initial`, which reports the Owner result and both paths. */
  const ownerResult = async (initial, verb) => {
    const directory = temporaryDirectory('rigger-once-closed-remaining-');
    const settings = config();
    settings.worktrees = { ...settings.worktrees, root: directory };
    const workspace = join(directory, `rigger-${number}`);
    const escalation = join(directory, 'escalations', `rigger-${number}`, 'reviewer', 'main');
    const ran = await once({ items: [card(number, 'Owner')] }, { settings, initial,
      seed: { pullRequests: [{ number: 1092, head: `rigger-${number}`, sha: 'a'.repeat(40), closed: true }] },
      prepare: ({ consumer }) => {
        worktreeAt(consumer, workspace, `rigger-${number}`, '--lock', '--reason', 'workspace held by a person');
        detachedWorktreeAt(consumer, escalation, gitIn(consumer, 'rev-parse', 'HEAD').trim());
        lockWorktreeAt(consumer, escalation, 'escalation held by a person');
      },
    });
    assert.equal(ran.code, 1);
    const text = ran.out + ran.err;
    assert.match(text, new RegExp(`rigger ${verb}: card #92 escalated ambiguous`));
    for (const path of [workspace, escalation]) assert.ok(text.includes(path), `${verb} lost remaining path ${path}: ${text}`);
    assert.match(text, /workspace held by a person/);
    assert.match(text, /escalation held by a person/);
    assert.doesNotMatch(text, /undefined/);
    assert.deepEqual(ran.agentRuns(), []);
    assert.equal(existsSync(workspace), true);
    assert.equal(existsSync(escalation), true);
    const before = JSON.parse(readFileSync(ran.fake.statePath, 'utf8')).repository;
    assert.equal(before.issues[0].comments.length, 1);
    assert.deepEqual(before.issues[0].labels, ['type:change', 'rigger:escalated']);
    return { ran, workspace, escalation };
  };
  await ownerResult(runVerb, 'run');
  const { ran, workspace, escalation } = await ownerResult(undefined, 'once');
  const waiting = await ran.rerun();
  assert.equal(waiting.code, 0, waiting.err);
  assert.match(waiting.out, /no card was pullable/);
  // Removing the label answers the escalation, so the card is worked again (R-WORK-57) rather than escalated.
  setEscalationLabel(ran.fake, undefined);
  const run = await ran.rerun(runVerb);
  assert.equal(run.code, 1);
  const runText = run.out + run.err;
  assert.match(runText, /rigger run: card #92 was held after 2 attempts/);
  for (const path of [workspace, escalation]) assert.ok(runText.includes(path), `run lost ${path}`);
  assert.doesNotMatch(runText, /undefined/);
  const after = JSON.parse(readFileSync(ran.fake.statePath, 'utf8')).repository;
  assert.equal(after.issues[0].comments.length, 1, 'the answered card is not escalated again');
  assert.deepEqual(after.issues[0].labels, ['type:change']);
  assert.equal(existsSync(workspace), true);
  assert.equal(existsSync(escalation), true);
  assert.deepEqual(ran.agentRuns(), []);
});


// proves R-WORK-56
test('once removes closed history directories before Coding and a normal redo opens its new pull without removing that new workspace', SETTLES_WITHIN, async (t) => {
  const number = 93;
  const settings = { ...config(), kinds: { change: { ...KINDS.change, judges: ['owner'] } } };
  const agent = plannedAgent({ [number]: { engineer: { pr: true } } });
  let path;
  const { consumer, fake, ran } = onceWithAgent(agent, { items: [card(number, 'Review')] }, { settings,
    prepare: ({ consumer, fake }) => {
      path = join(dirname(consumer), 'widgets-worktrees', `rigger-${number}`);
      worktreeAt(consumer, path, `rigger-${number}`);
      writeFileSync(join(path, 'old-attempt.txt'), 'closed attempt content');
      seedRepositoryAt(fake.statePath, { pullRequests: [{ number: 1093, head: `rigger-${number}`, sha: gitIn(consumer, 'rev-parse', 'HEAD').trim(), closed: true }] });
    },
  });
  const result = await ran;
  assert.equal(result.code, 0, result.out + result.err);
  assert.match(result.out, /its maker exited 0 and pull request #1094 is open from rigger-93/);
  assert.doesNotMatch(result.out + result.err, /undefined/);
  assert.equal(existsSync(path), true);
  assert.equal(existsSync(join(path, 'old-attempt.txt')), false);
  assert.deepEqual(agent.runs().map(({ card, role }) => [card, role]), [[number, 'engineer']]);
  const events = readEvents(join(consumer, '.rigger'));
  const removed = events.findIndex((event) => event.layer === 'L1' && event.event === 'workspace.removed' && event.path === path);
  const coding = events.findIndex((event) => event.event === 'transition' && event.to === 'coding');
  const made = events.findIndex((event) => event.layer === 'L1' && event.event === 'workspace.made' && event.path === path);
  assert.ok(removed >= 0 && removed < coding && coding < made, JSON.stringify({ removed, coding, made }));
  const state = JSON.parse(readFileSync(fake.statePath, 'utf8'));
  assert.equal(state.repository.pullRequests.find(({ number }) => number === 1093).closed, true);
  assert.equal(state.repository.pullRequests.find(({ number }) => number === 1094).closed, false);
  assert.equal((await (await fake.model()).operations.readItems())[0].column, 'Review');
});


// proves R-SCHED-11, R-WORK-56
test('once ignores closed cards without a kind or carrying the epic label while selected equivalents remove their old directories', SETTLES_WITHIN, async () => {
  for (const column of ['Review', 'Owner']) for (const branch of [false, true]) {
    for (const labels of [[], ['type:epic', 'type:change'], ['type:change']]) {
      const selected = labels.length === 1;
      let marker;
      const ran = await once({ items: [card(95, column, { labels })] }, {
        seed: { branches: branch ? ['rigger-95'] : [], pullRequests: [{ number: 1095, head: 'rigger-95', sha: 'a'.repeat(40), closed: true }] },
        prepare: ({ consumer }) => {
          marker = join(dirname(consumer), 'widgets-worktrees', 'scratch', 'rigger-95', 'reviewer', 'kept');
          mkdirSync(dirname(marker), { recursive: true });
          writeFileSync(marker, 'closed card content');
        },
      });
      const redo = selected && column === 'Review' && !branch;
      assert.equal(ran.code, 0, ran.out + ran.err);
      if (selected) {
        assert.equal(existsSync(marker), false, JSON.stringify({ column, branch, labels }));
        assert.equal(ran.agentRuns().length, redo ? 1 : 0);
        assert.equal((await columnsOf(ran))[95], 'Owner');
      } else {
        assert.match(ran.out, /no card was pullable/, ran.out + ran.err);
        assert.equal(readFileSync(marker, 'utf8'), 'closed card content');
        assert.deepEqual(ran.agentRuns(), []);
        assert.deepEqual((await ran.model()).writes(), []);
        assert.equal((await columnsOf(ran))[95], column);
      }
    }
  }
});

// proves R-SCHED-174
test('once after the bin\'s pause claims nothing, and after its resume claims as it does where no pause was', async () => {
  // The defect this catches is a `pause` that `take` does not read as closed, or a `resume` that
  // leaves admission closed, through the verbs the owner runs rather than closers seeded by hand.
  const items = [card(20, 'Ready'), card(10, 'Ready')];
  const owner = async (verb, consumer, fake) => {
    const { text, code } = await verb({ target: consumer, now: () => 0, send: (command, args) => { assert.equal(command, 'gh'); return fake.store.answer(args); },
      ask: (command, args) => spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() }) });
    assert.equal(code, 0, text);
    assert.doesNotMatch(text, /not yet implemented/);
  };
  const base = await once({ items });
  const paused = await once({ items }, { prepare: ({ consumer, fake }) => owner(pause, consumer, fake) });

  assert.equal(paused.code, 0, paused.err);
  assert.match(paused.out, /admission is closed by owner: the owner's pause/, paused.out);
  assert.deepEqual(await columnsOf(paused), { 10: 'Ready', 20: 'Ready' });
  assert.deepEqual((await paused.model()).writes(), []);
  assert.deepEqual(paused.agentRuns(), []);

  await owner(resume, paused.consumer, paused.fake);
  const resumed = await paused.rerun();
  assert.deepEqual(await columnsOf(resumed), await columnsOf(base), resumed.err);
  assert.deepEqual(await columnsOf(resumed), { 10: 'Coding', 20: 'Ready' });
});

test('once prints each closer in the words it printed at #944\'s head, and those words are written in one function under src/', async () => {
  // The words are written out by hand, as `once` printed them at a4edcfb, so a change to the one
  // function `doctor` and `plan` now share with `once` shows here as a change to `once`'s output.
  const ran = await once({ items: [REFUSED, card(12, 'Ready')] }, { prepare: ({ consumer }) => {
    const state = join(consumer, '.rigger');
    seed(state, 'owner-a1.json', closerText({ reason: 'owner pause' }));
    seed(state, 'hold-b2-issue-7.json', closerText({ reason: 'environment hold' }));
  } });

  assert.equal(ran.code, 0, ran.err);
  const lines = ran.out.split('\n').filter(Boolean);
  assert.deepEqual(lines.filter((line) => line.startsWith('rigger once: admission')).sort(), [
    `rigger once: admission is closed by hold: environment hold; time ${TIME}`,
    `rigger once: admission is closed by owner: owner pause; time ${TIME}`,
  ], ran.out);
  assert.equal(lines.length, 4, ran.out);
  assert.equal(lines[2], 'rigger once: the board holds work: 1 card waits on the owner, 1 card refused', ran.out);
  assert.match(lines[3], /^ {2}refuse {2}#11 {2}missing acceptance/, ran.out);

  const sources = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory()
    ? sources(join(dir, entry.name)) : entry.name.endsWith('.mjs') ? [join(dir, entry.name)] : []));
  const writing = sources(join(root, 'src')).filter((file) => readFileSync(file, 'utf8').includes('admission is closed by'));
  assert.deepEqual(writing.map((file) => file.slice(root.length + 1)), ['src/cli/doctor.mjs']);
});

// proves R-SCHED-27
test('once leaves every status-labelled table row unclaimed with no writes, dispatch or directory removal', SETTLES_WITHIN, async () => {
  const directory = temporaryDirectory('rigger-once-status-');
  const settings = { ...config(), worktrees: { ...config().worktrees, root: directory } };
  const rows = [
    card(960, 'Ready', { labels: ['type:change', 'rigger:status'] }),
    card(961, 'Coding', { labels: ['type:change', 'rigger:status'] }),
    card(962, 'Review', { labels: ['type:change', 'rigger:status'] }),
    card(963, 'Owner', { labels: ['type:change', 'rigger:status'] }),
    card(964, 'Done', { labels: ['type:change', 'rigger:status'] }),
    card(965, 'Elsewhere', { labels: ['type:change', 'rigger:status'] }),
    card(966, null, { labels: ['type:change', 'rigger:status'] }),
    card(967, 'Ready', { labels: ['type:change', 'type:spec', 'rigger:status'], body: '' }),
    card(968, 'Ready', { labels: ['type:change', 'rigger:escalated', 'rigger:status'] }),
    card(969, 'Review', { labels: ['type:change', 'rigger:escalated', 'rigger:status'] }),
    card(970, 'Review', { labels: ['type:change', 'rigger:status'] }),
    card(971, 'Review', { labels: ['type:change', 'rigger:status'] }),
    card(972, 'Owner', { labels: ['type:change', 'rigger:status'] }),
    card(973, 'Review', { labels: ['type:change', 'rigger:status'] }),
    card(974, 'Owner', { labels: ['type:change', 'rigger:status'] }),
    card(975, 'Ready', { labels: ['type:change', 'RIGGER:STATUS'] }),
  ];
  const pull = (number, at, facts = {}) => ({ number: at, head: `rigger-${number}`, sha: '6'.repeat(40), ...facts });
  const seed = { pullRequests: [
    pull(969, 1969, { merged: true }),
    pull(970, 1970, { merged: true }),
    pull(971, 1971),
    pull(972, 1972), pull(972, 2072),
    pull(973, 1973, { closed: true }),
    pull(974, 1974, { closed: true }),
  ] };
  const markers = rows.map(({ number }) => join(directory, 'scratch', `rigger-${number}`, 'reviewer', 'kept'));
  const ran = await once({ columns: [...COLUMNS, 'Elsewhere'], items: rows }, { settings, seed,
    prepare: () => {
      for (const marker of markers) {
        mkdirSync(dirname(marker), { recursive: true });
        writeFileSync(marker, 'status issue directory\n');
      }
    },
  });

  assert.equal(ran.code, 0, `${ran.out}\n${ran.err}`);
  assert.match(ran.out, /no card was pullable/);
  assert.doesNotMatch(ran.out + ran.err, /refus|#96\d\b|#97\d\b/);
  assert.deepEqual(ran.agentRuns(), []);
  assert.deepEqual((await ran.model()).writes(), []);
  const after = await (await ran.model()).operations.readItems();
  for (const row of rows) {
    assert.deepEqual(after.find(({ number }) => number === row.number).labels, row.labels, `labels on #${row.number}`);
    assert.equal((await columnsOf(ran))[row.number], row.column, `column of #${row.number}`);
  }
  for (const marker of markers) assert.equal(readFileSync(marker, 'utf8'), 'status issue directory\n', marker);
  assert.deepEqual(eventsOf(ran).filter(({ event }) => /dispatch|escalat|transition|workspace|merge/.test(event)), []);
  for (const args of ran.fake.sent()) {
    assert.equal(args[0], 'api', JSON.stringify(args));
    if (args[1] === 'graphql') {
      assert.ok(parseDocument(args[3].slice('query='.length)).operations.every(({ type }) => type === 'query'), JSON.stringify(args));
    } else {
      assert.equal(args[args.indexOf('-X') + 1], 'GET', JSON.stringify(args));
    }
  }
});

// proves R-SCHED-27
test('once works a Ready issue on its next read after the status label is removed', async () => {
  const ran = await once({ items: [card(980, 'Ready', { labels: ['type:change', 'rigger:status'] })] });
  assert.equal(ran.code, 0, ran.err);
  assert.deepEqual(ran.agentRuns(), []);
  assert.deepEqual((await ran.model()).writes(), []);

  // The fixture control updates both the board item and its issue to carry only type:change.
  setEscalationLabel(ran.fake);
  const resumed = await ran.rerun();

  assert.equal(resumed.code, 1, `${resumed.out}\n${resumed.err}`);
  assert.match(resumed.err, /claimed #980.*Rigger escalated it as ambiguous: card #980's maker started its work from the beginning and exited 0, and the forge holds no open pull request/);
  assert.equal(resumed.agentRuns().length, 1);
  assert.deepEqual(await columnsOf(resumed), { 980: 'Coding' });
  assert.deepEqual((await (await resumed.model()).operations.readItems())[0].labels, ['type:change']);
});

// The counterexample stops at a refused path without completing the owner writes.
// proves R-ESCALATE-12
test('once escalates a real workspace path refusal and preserves the refused file', async () => {
  let path;
  const ran = await once({ items: [card(984, 'Ready')] }, { seed: {}, prepare: ({ consumer }) => {
    path = join(dirname(consumer), 'widgets-worktrees', 'rigger-984');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "owner's file\n");
  } });
  assert.deepEqual(await columnsOf(ran), { 984: 'Owner' }, ran.out + ran.err);
  assert.match(ran.out + ran.err, /#984.*escalated ambiguous/);
  const issue = JSON.parse(readFileSync(ran.fake.statePath, 'utf8')).repository.issues[0];
  assert.equal(issue.comments.length, 1);
  assert.ok(issue.comments[0].body.includes(fromHome(path, homedir())), issue.comments[0].body);
  assert.match(issue.comments[0].body, /R-WORK-13/);
  assert.deepEqual(issue.labels, ['type:change', 'rigger:escalated']);
  assert.equal(readFileSync(path, 'utf8'), "owner's file\n");
  assert.deepEqual(ran.agentRuns(), []);
  assert.deepEqual(eventsOf(ran).filter(({ event }) => event === 'transition').map(({ from, to }) => [from, to]), [['ready', 'coding'], ['coding', 'owner']]);
});

// A configured role must not receive a loop-raised forge refusal.
// proves R-ESCALATE-12
test('once escalates each Ready forge hold to the owner even with ambiguous configured to pm', async (t) => {
  for (const merged of [false, true]) await t.test(merged ? 'merged pull request' : 'line of work', async () => {
    const settings = config();
    settings.escalate = { ambiguous: 'pm' };
    const ran = await once({ items: [card(984, 'Ready')] }, { settings,
      seed: merged ? { pullRequests: [{ number: 1984, head: 'rigger-984', sha: 'a'.repeat(40), merged: true }] } : { branches: ['rigger-984'] },
    });
    assert.deepEqual(await columnsOf(ran), { 984: 'Owner' }, ran.out + ran.err);
    assert.match(ran.out + ran.err, /#984.*escalated ambiguous/);
    const issue = JSON.parse(readFileSync(ran.fake.statePath, 'utf8')).repository.issues[0];
    assert.equal(issue.comments.length, 1);
    assert.ok(issue.comments[0].body.includes(merged ? '#1984' : 'rigger-984'));
    assert.deepEqual(issue.labels, ['type:change', 'rigger:escalated']);
    assert.deepEqual(ran.agentRuns(), []);
  });
});

// The counterexample drops the completed architect's verdict when the reviewer's scratch is refused.
// proves R-ESCALATE-12
test('once keeps a Review peer verdict beside a real scratch refusal and escalates the card once', SETTLES_WITHIN, async (t) => {
  const settings = config();
  settings.kinds = { change: { ...KINDS.change, judges: ['reviewer', 'architect'] } };
  const agent = plannedAgent({ 984: { architect: { findings: true } } });
  let checkout;
  let refused;
  // The reviewer alone is refused: a checkout stands above its scratch base from its start until its refusal is recorded.
  const refuse = ({ event, role }) => {
    if (event === 'dispatch' && role === 'reviewer') { mkdirSync(dirname(checkout), { recursive: true }); writeFileSync(checkout, 'a checkout\n'); }
    if (event === 'workspace.failed' && role === 'reviewer') {
      refused = readFileSync(checkout, 'utf8');
      rmSync(checkout);
    }
  };
  const { consumer, fake, ran } = onceWithAgent(agent, { items: [card(984, 'Review')] }, { settings, refuse, prepare: ({ consumer, fake }) => {
    gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-984');
    const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
    seedRepositoryAt(fake.statePath, { branches: ['rigger-984'], pullRequests: [{ number: 1984, head: 'rigger-984', sha: head, mergeBase: head, diff: '' }] });
    checkout = join(dirname(consumer), 'widgets-worktrees', 'scratch', 'rigger-984', '.git');
  } });
  const result = await ran;
  assert.equal(refused, 'a checkout\n', 'the refused checkout changed before the fixture took it away');
  const state = JSON.parse(readFileSync(fake.statePath, 'utf8'));
  const issue = state.repository.issues[0];
  assert.equal(issue.comments.length, 1, result.out + result.err);
  assert.ok(issue.comments[0].body.includes(fromHome(checkout, homedir())), issue.comments[0].body);
  assert.match(issue.comments[0].body, /R-WORK-26/);
  assert.deepEqual(issue.labels, ['type:change', 'rigger:escalated']);
  assert.deepEqual(agent.runs().map(({ role }) => role), ['architect']);
  assert.ok((await pullComments(fake, 1984)).bodies.some((body) => body.includes('role: architect')));
  const events = eventsOf({ consumer });
  assert.equal(events.filter(({ event }) => event === 'review.escalate').length, 1);
  assert.equal(events.filter(({ event }) => event === 'transition').at(-1).to, 'owner');
  assert.equal(events.filter(({ event }) => event === 'dispatch.end').length, 1);
});

import { basename } from 'node:path';
import { rmSync } from 'node:fs';
import { repositoryAt } from './git-repository.mjs';

/** Card 984 in Review under judges `reviewer` and `architect`, each run through the verb doing `sessions[role]` in its dispatch's scratch directory first. */
function reviewedLeaving(sessions, { refuse } = {}) {
  const settings = config();
  settings.kinds = { change: { ...KINDS.change, judges: ['reviewer', 'architect'] } };
  const agent = plannedAgent({ 984: { reviewer: { exit: 7 }, architect: { exit: 7 } } });
  const made = [];
  agent.beforeAgent = async ({ cwd }) => {
    const role = basename(dirname(cwd));
    const { path } = eventsOf({ consumer: built.consumer }).findLast((event) => event.layer === 'L1' && event.event === 'workspace.made' && event.role === role && event.device !== undefined);
    made.push({ role, path, held: readdirSync(path) });
    sessions[role]?.(path);
  };
  const built = onceWithAgent(agent, { items: [card(984, 'Review')] }, { settings, refuse, prepare: ({ consumer, fake }) => {
    gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-984');
    const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
    seedRepositoryAt(fake.statePath, { branches: ['rigger-984'], pullRequests: [{ number: 1984, head: 'rigger-984', sha: head, mergeBase: head, diff: '' }] });
  } });
  return { ...built, made };
}

// proves R-WORK-78
test('once prints what a dispatch left under its scratch directory with its card, role and why Rigger keeps it, and a removal the record refused, each on a line', async () => {
  const outside = repositoryAt(join(temporaryDirectory('rigger-once-outside-'), 'repository'), { a: 'a\n' });
  const { consumer, made, ran } = reviewedLeaving({
    reviewer: (path) => { mkdirSync(join(path, 'tree')); writeFileSync(join(path, 'tree', '.git'), `gitdir: ${outside}/.git\n`); },
  }, { refuse: refusingAppend((event) => event.event === 'workspace.removed' && event.role === 'architect', 'a removal') });
  const result = await ran;
  const said = `${result.out}${result.err}`.split('\n');
  const at = (role) => made.find((each) => each.role === role).path;
  const lines = said.filter((line) => line.includes(`left ${at('reviewer')} `));
  assert.equal(lines.length, 1, said.join('\n'));
  assert.ok(lines[0].startsWith(`rigger once: card #984's role \`reviewer\` left ${at('reviewer')} in its scratch directory, and Rigger keeps it as a worktree of another repository, or any other git checkout whose git directory lies outside`), lines[0]);
  assert.equal(readFileSync(join(at('reviewer'), 'tree', '.git'), 'utf8'), `gitdir: ${outside}/.git\n`);
  const left = eventsOf({ consumer }).filter((event) => event.event === 'workspace.left');
  assert.deepEqual(left.map(({ layer, card: number, role, path }) => ({ layer, number, role, path })), [{ layer: 'L1', number: 984, role: 'reviewer', path: at('reviewer') }]);
  assert.match(left[0].row, /^a worktree of another repository/);
  assert.equal(existsSync(at('architect')), false);
  assert.equal(said.filter((line) => line.startsWith("rigger once: the sink refused workspace.removed as card #984's role `architect` ended, so it went unrecorded: ")).length, 1, said.join('\n'));
});

import { pathToFileURL } from 'node:url';

/** The first actual maker dispatch, with its L1 start correlated to L3's dispatch id. */
function assertFirstRecordedDispatch(ran) {
  assert.equal(ran.agentRuns().length, 1, 'the fixture maker must actually run');
  assert.equal(ran.code, 1, ran.out + ran.err);
  assert.match(ran.err, /Rigger escalated it as ambiguous: card #10's maker started its work from the beginning and exited 0, and the forge holds no open pull request/);
  assert.ok(existsSync(join(ran.consumer, '.rigger', 'events.jsonl')), 'recording requires no opt-in');
  const events = eventsOf(ran);
  const maker = events.find(({ event, role, card }) => event === 'dispatch' && role === 'engineer' && card === 10);
  assert.ok(maker, 'L3 must identify the dispatched fixture maker');
  assert.equal(typeof maker.dispatch, 'string');
  const starts = events.filter(({ event, dispatch }) => event === 'dispatch.start' && dispatch === maker.dispatch);
  assert.equal(starts.length, 1, 'the first dispatch must have its recorded dispatch.start');
  assert.equal(starts[0].card, 10);
}

// Disabling the recording of dispatch.start must fail even when the telemetry key is absent.
// proves R-RECORD-1
test('R1: once records its first dispatch with no telemetry key', async () => {
  const { telemetry, ...settings } = config();
  const ran = await once({ items: [card(10, 'Ready')] }, { settings });
  const loaded = (await import(pathToFileURL(join(ran.consumer, 'rigger.config.mjs')).href)).default;

  assert.equal(Object.hasOwn(loaded, 'telemetry'), false, 'the parsed consumer config must omit telemetry');
  assertFirstRecordedDispatch(ran);
});

// Turning push off must leave the first dispatch recorded locally.
// proves R-RECORD-1
test('R2: once records its first dispatch with telemetry.push false', async () => {
  const settings = { ...config(), telemetry: { push: false } };
  const ran = await once({ items: [card(10, 'Ready')] }, { settings });
  const loaded = (await import(pathToFileURL(join(ran.consumer, 'rigger.config.mjs')).href)).default;

  assert.deepEqual(loaded.telemetry, { push: false }, 'the parsed consumer config must turn push off');
  assertFirstRecordedDispatch(ran);
});

import { optionalDispatches, optionalOnce, optionalWorld } from './optional-config-world.mjs';
import { seedRepositoryAt as seedOptionalRepository } from './fake-gh.mjs';

/** Compare the workspace and actual git branch with the Engine settings literals each test supplies. */
async function optionalWorkspace(t, key, directory, branch) {
  const world = await optionalOnce(t, key);
  const expected = join(dirname(world.consumer), directory, branch);
  assert.equal(world.agent.runs().find(({ role }) => role === 'engineer')?.cwd, expected);
  assert.equal(gitIn(expected, 'symbolic-ref', '--short', 'HEAD').trim(), branch);
}

/** Unconfigured provisioning must reach the maker without starting a step. */
function noOptionalStep(world) {
  assert.deepEqual(world.starts.filter(({ command }) => command === '/bin/sh'), []);
  assert.equal(world.agent.runs().filter(({ role }) => role === 'engineer').length, 1);
}

/** A stream exists even where the owner's push opt-in is absent. */
function unpushedOptionalStream(world) {
  assert.ok(world.events().some(({ event }) => event === 'dispatch.start'), 'the stream holds the actual dispatch');
  assert.equal(world.pushes.length, 0, 'no push-side call without the opt-in');
  assert.deepEqual(world.events().filter(({ event }) => event === 'push.end'), []);
}

// ARCHITECTURE.md, Extension points: capabilities absent together still run.
// proves R-OPTION-1
test('Table O minimal: once dispatches the maker and exits zero with only required config keys', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'minimal');
  assert.deepEqual(world.agent.runs().map(({ card, role }) => [card, role]), [[10, 'engineer'], [10, 'reviewer']]);
  assert.equal(world.state().repository.pullRequests.length, 1);
  assert.equal(optionalDispatches(world, ({ role }) => role === 'engineer')[0].start.timeout, 14400000);
  assert.equal(world.agent.runs()[0].cwd, join(dirname(world.consumer), 'widgets-worktrees', 'rigger-10'));
  noOptionalStep(world);
  unpushedOptionalStream(world);
});

// ARCHITECTURE.md, Engine settings: default root and topic.
// proves R-OPTION-1
test('Table O O2 worktrees: once uses the default workspace root and topic', { timeout: 60000 }, async (t) => {
  await optionalWorkspace(t, 'worktrees', 'widgets-worktrees', 'rigger-10');
});

// ARCHITECTURE.md, Engine settings: only root takes its default.
// proves R-OPTION-1
test('Table O O2a worktrees.root: once uses the default root and the configured topic', { timeout: 60000 }, async (t) => {
  await optionalWorkspace(t, 'worktrees.root', 'widgets-worktrees', 'task-10');
});

// ARCHITECTURE.md, Engine settings: only topic takes its default.
// proves R-OPTION-1
test('Table O O2b worktrees.topic: once uses the configured root and the default topic', { timeout: 60000 }, async (t) => {
  await optionalWorkspace(t, 'worktrees.topic', 'configured-worktrees', 'rigger-10');
});

// SHAPES and ARCHITECTURE.md, Kinds of work: no undeclared label marks an epic.
// proves R-OPTION-1
test('Table O O3 epicLabel: once selects a type:epic card by its kind alone', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'epicLabel', {
    items: [card(10, 'Ready', { labels: ['type:change', 'type:epic', 'area:probe'] })],
  });
  assert.deepEqual(world.agent.runs().filter(({ role }) => role === 'engineer').map(({ card }) => card), [10]);
});

// ARCHITECTURE.md, Provisioning. O4 also drops kinds.change.provisioning, its dangling reference.
// proves R-OPTION-1
test('Table O O4 provisioning: once runs no step when the top-level capability is absent', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'provisioning');
  assert.equal(Object.hasOwn(world.settings.kinds.change, 'provisioning'), false);
  noOptionalStep(world);
});

// ARCHITECTURE.md, Escalation destinations: the three fixed categories default to the owner.
// proves R-OPTION-1
test('Table O O5 escalate: once sends every maker escalation category to the owner', { timeout: 60000 }, async (t) => {
  for (const category of ['recorded-decision', 'critical', 'ambiguous']) {
    const world = await optionalOnce(t, 'escalate', {
      plan: { 10: { engineer: {} } },
      beforeAgent: async ({ input, cwd }, store, now) => {
        const dispatch = /^dispatch: (d-[a-f0-9-]+)$/m.exec(input)?.[1];
        assert.ok(dispatch, 'the maker received its dispatch identity');
        const fence = String.fromCharCode(96).repeat(3);
        const body = ['Cannot complete this item.', fence + 'rigger-escalation', 'category: ' + category,
          'item: 1', 'reason: The fixture needs the owner.', 'dispatch: ' + dispatch, fence].join('\n');
        const reply = await store.answer(['api', 'repos/acme/widgets/issues/10/comments', '-X', 'POST', '-f', 'body=' + body], { now, cwd });
        assert.equal(reply.status, 0, reply.stderr);
      },
    });
    const escalation = world.events().filter(({ event }) => event === 'review.escalate');
    assert.deepEqual(escalation.map(({ category, raiser, destination }) => ({ category, raiser, destination })),
      [{ category, raiser: 'maker', destination: 'owner' }]);
    assert.equal(world.state().writes.filter(({ operation }) => operation === 'moveItem').at(-1).args[1], 'Owner', category);
    assert.match(world.state().repository.issues[0].comments.at(-1).body, /to the owner/);
  }
});

// R-SAFE-3; ARCHITECTURE.md, Telemetry: a missing block never opts in.
// proves R-OPTION-1
test('Table O O6 telemetry: once writes its stream without pushing it', { timeout: 60000 }, async (t) => {
  unpushedOptionalStream(await optionalOnce(t, 'telemetry'));
});

// R-SAFE-3; ARCHITECTURE.md, Telemetry: a missing push key never opts in.
// proves R-OPTION-1
test('Table O O6a telemetry.push: once writes its stream without pushing it', { timeout: 60000 }, async (t) => {
  unpushedOptionalStream(await optionalOnce(t, 'telemetry.push'));
});

// SHAPES, board.owner: the repository's owner supplies the absent board owner.
// proves R-OPTION-1
test('Table O O10 board.owner: once reads the board owned by the repository owner', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'board.owner');
  const owners = world.state().sent.filter(([command, endpoint]) => command === 'api' && endpoint === 'graphql')
    .flatMap((args) => parseDocument(args[3].slice('query='.length)).operations.flatMap(({ selections }) => selections
      .filter(({ name }) => name === 'repositoryOwner')
      .map(({ arguments: values }) => values.find(({ name }) => name === 'login').value.value)));
  assert.ok(owners.length > 0, 'the actual requests address a project owner');
  assert.deepEqual([...new Set(owners)], ['acme'], 'compare parsed GraphQL values, not query text');
});

// SHAPES, board.priority: all cards share one rank, oldest first.
// proves R-OPTION-1
test('Table O O11 board.priority: once chooses the older card despite its lower field value', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'board.priority', {
    items: [
      card(20, 'Ready', { labels: ['type:change', 'area:probe'], fieldValues: { Priority: 'High' } }),
      card(10, 'Ready', { labels: ['type:change', 'area:probe'], fieldValues: { Priority: 'Low' } }),
    ],
  });
  assert.deepEqual(world.agent.runs().filter(({ role }) => role === 'engineer').map(({ card }) => card), [10]);
});

// SHAPES; ARCHITECTURE.md below Extension points: absent labels leave the declared tier.
// proves R-OPTION-1
test('Table O O12 role.labels: once runs the maker at its declared tier', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'role.labels', {
    items: [card(10, 'Ready', { labels: ['type:change', 'area:probe', 'tier:high'] })],
  });
  assert.deepEqual(optionalDispatches(world, ({ role }) => role === 'engineer').map(({ tier }) => tier), ['standard']);
});

// SHAPES; ARCHITECTURE.md below Extension points: the default role budget is four hours.
// proves R-OPTION-1
test('Table O O12 role.timeout: once dispatches the maker for 14400000 milliseconds by default', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'role.timeout');
  assert.deepEqual(optionalDispatches(world, ({ role }) => role === 'engineer').map(({ start }) => start.timeout), [14400000]);
});

// SHAPES, role.providerLabels: no label map means the declared provider.
// proves R-OPTION-1
test('Table O O13 role.providerLabels: once runs the maker on its declared provider', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'role.providerLabels', {
    items: [card(10, 'Ready', { labels: ['type:change', 'area:probe', 'maker:codex'] })],
  });
  assert.deepEqual(optionalDispatches(world, ({ role }) => role === 'engineer').map(({ start }) => start.command), ['claude']);
  assert.equal(world.starts.find(({ input }) => input?.startsWith('Rigger dispatched this session, unattended, as the maker'))?.command, 'claude');
});

// R-LOOP-9: two completed rounds still continue; the third exhausts the default.
// proves R-OPTION-1
test('Table O O14 kind.rounds: once continues at two rounds and escalates at three', { timeout: 60000 }, async (t) => {
  for (const count of [2, 3]) {
    const world = optionalWorld(t, 'kind.rounds', {
      items: [card(10, 'Review', { labels: ['type:change', 'area:probe'] })],
      plan: { 10: { engineer: { push: true }, reviewer: { findings: true } } },
    });
    const line = world.topic(10);
    gitIn(world.consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/' + line);
    const head = gitIn(world.consumer, 'rev-parse', 'HEAD').trim();
    const comments = Array.from({ length: count }, (_, at) => markerComment({
      card: 10, pull: 11, head: at === count - 1 ? head : String(at + 1).repeat(40), body: ADMITTED,
      role: 'reviewer', provider: 'claude', verdict: 'needs revision', items: ['unmet'], toSound: 'Make the widget blue.',
      createdAt: '2026-10-28T12:00:0' + at + 'Z',
    }));
    seedOptionalRepository(world.statePath, { pullRequests: [
      { number: 11, head: line, sha: head, mergeBase: head, diff: '', comments },
    ], mergeable: { 11: 'MERGEABLE' } });
    const result = await world.start();
    assert.equal(result.code, 0, result.text);
    assert.deepEqual(world.fixtureErrors, []);
    const escalations = world.events().filter(({ event }) => event === 'review.escalate');
    if (count === 2) {
      assert.deepEqual(escalations, [], 'two rounds leave one round for revision');
      assert.equal(world.agent.runs().filter(({ role }) => role === 'engineer').length, 1);
      assert.match(result.text, /continued #10/);
    } else {
      assert.equal(world.agent.runs().length, 0, 'the exhausted card dispatches no further maker');
      assert.equal(escalations.length, 1);
      assert.equal(escalations[0].category, 'ambiguous');
      assert.match(escalations[0].reason, /^3 of 3 rounds spent\./);
    }
  }
});

// SHAPES, kind.provisioning: a global step is unused until the kind names it.
// proves R-OPTION-1
test('Table O O15 kind.provisioning: once runs no step for the kind', { timeout: 60000 }, async (t) => {
  noOptionalStep(await optionalOnce(t, 'kind.provisioning'));
});

// R-PROV-1 and D12: omission makes the step optional, so its failure does not stop the maker.
// proves R-OPTION-1
test('Table O O16 step.required: once proceeds after the undeclared requirement fails', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'step.required', { stepExit: 1 });
  assert.equal(world.starts.filter(({ command }) => command === '/bin/sh').length, 2, 'one optional step for the maker and one for the judge');
  assert.equal(world.agent.runs().filter(({ role }) => role === 'engineer').length, 1);
  assert.ok(world.events().some(({ event, exit }) => event === 'dispatch.end' && exit === 1));
});

// ARCHITECTURE.md, Provisioning: a kind-selected step needs no extra label selector.
// proves R-OPTION-1
test('Table O O17 step.select: once runs the step without a matching card label', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'step.select', { items: [card(10, 'Ready')] });
  assert.ok(world.starts.some(({ command }) => command === '/bin/sh'), 'the absence selects the kind-listed step');
});

// ARCHITECTURE.md, Provisioning: cwd defaults to the workspace itself.
// proves R-OPTION-1
test('Table O O17 step.cwd: once starts the step in the workspace itself', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'step.cwd');
  assert.equal(world.starts.find(({ command }) => command === '/bin/sh')?.cwd, join(world.workspaceRoot, 'task-10'));
});

// ARCHITECTURE.md, Provisioning: an omitted timeout gives the step thirty minutes.
// proves R-OPTION-1
test('Table O O17 step.timeout: once dispatches the step for 1800000 milliseconds by default', { timeout: 60000 }, async (t) => {
  const world = await optionalOnce(t, 'step.timeout');
  const dispatches = optionalDispatches(world, ({ step }) => step === 'probe');
  assert.ok(dispatches.length > 0);
  assert.ok(dispatches.every(({ start }) => start.timeout === 1800000));
});

import { spentRounds } from './judge-world.mjs';
import { acceptedSibling } from './claim-world.mjs';

// proves R-CARD-1
test('acceptance-first: once C1 gives no work to a heading inside a fence', SETTLES_WITHIN, (t) => acceptedSibling(t, 'C1'));

// proves R-CARD-1
test('acceptance-first: once C2 gives no work to only task-list items', SETTLES_WITHIN, (t) => acceptedSibling(t, 'C2'));

// proves R-CARD-1
test('acceptance-first: once C3 gives no work to only fenced bullets', SETTLES_WITHIN, (t) => acceptedSibling(t, 'C3'));

// proves R-CARD-1
test('acceptance-first: once C4 gives no work to every item comparing to the title', SETTLES_WITHIN, (t) => acceptedSibling(t, 'C4'));

import { judgeAnswer } from '../src/workflow/judges.mjs';
import { dispatched } from '../src/workflow/marker.mjs';
import { createHash } from 'node:crypto';

/** Measure the input delivered to each logical provider in a fresh consumer. */
async function judgePromptOnce({ bytes = 1048577, title = 'Card 10', judges = ['reviewer'], reviewerProvider = 'codex' } = {}) {
  const settings = config();
  settings.roles = { ...settings.roles, reviewer: { ...settings.roles.reviewer, provider: reviewerProvider } };
  settings.kinds = { ...settings.kinds, change: { ...settings.kinds.change, judges } };
  const consumer = consumerRepository(settings);
  // A non-main default exposes a fixture push that updates a different remote branch.
  gitIn(consumer, 'branch', '-m', 'fixture-mainline');
  gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/fixture-mainline');
  gitIn(join(dirname(consumer), 'origin.git'), 'symbolic-ref', 'HEAD', 'refs/heads/fixture-mainline');
  mkdirSync(join(consumer, '.claude', 'agents'), { recursive: true });
  writeFileSync(join(consumer, '.claude', 'agents', 'reviewer.md'), '# Fixture reviewer\n');
  writeFileSync(join(consumer, '.claude', 'agents', 'architect.md'), '# Fixture architect\n');
  gitIn(consumer, 'add', '-A');
  gitIn(consumer, 'commit', '-qm', 'Declare the consumer judges');
  gitIn(consumer, 'push', '-q', 'origin', 'HEAD');
  for (const role of ['reviewer', 'architect']) assert.equal(
    gitIn(join(dirname(consumer), 'origin.git'), 'show', `HEAD:.claude/agents/${role}.md`), `# Fixture ${role}\n`,
    'the remote default branch holds each judge instruction before the verb runs',
  );
  const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
  gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-10');
  const directory = temporaryDirectory('rigger-prompt-once-');
  const fake = forgeAt(directory, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Review', { title })] } });
  const read = (value) => ({ status: 'fulfilled', value });
  const header = 'diff --git a/widget.txt b/widget.txt\n+changed-line-1437 ';
  const given = { ...card(10, 'Review', { title }), forge: { pull: read({ number: 11, base: head, head }), diff: read(header), comments: read([]) } };
  const answer = () => judgeAnswer(given, settings.kinds, undefined, { roles: settings.roles, provisioning: {}, sink: { emitter: () => ({ emit() {} }) } }).judges.find(({ role }) => role === 'reviewer');
  const trial = dispatched(answer(), 'd-01234567-89ab-cdef-0123-456789abcdef');
  const padding = Math.max(0, bytes - Buffer.byteLength(trial.instruction + trial.evidence));
  given.forge.diff = read(header + 'x'.repeat(padding));
  const full = answer();
  seedRepositoryAt(fake.statePath, { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: head, diff: given.forge.diff.value }] });
  fake.store = forgeStore(fake.statePath);
  const agent = logicalAgent({}, { store: fake.store });
  agent.codex = logicalCodex({});
  const stand = { ...agent.codex, runs: () => [...agent.runs(), ...agent.codex.probes(), ...agent.codex.sessions()] };
  const env = { CODEX_HOME: temporaryDirectory('rigger-prompt-owner-'), CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-prompt-claude-') };
  const invoke = async () => {
    const { code, out, err } = await claim(consumer, fake, agent, { env });
    return { status: code, stdout: out, stderr: err };
  };
  const ran = await invoke();
  assert.ok(Number.isInteger(ran.status), ran.stderr);
  return { consumer, stand, ran, fake, full, diff: given.forge.diff.value, invoke };
}

// proves R-LOOP-26, R-LOOP-27
test('1437 B1: cleanup spends no round and only the second judge failure escalates with both dispatches', SETTLES_WITHIN, async () => {
  const settings = config();
  settings.kinds = { ...settings.kinds, change: { ...settings.kinds.change, judges: ['reviewer'] } };
  const consumer = consumerRepository(settings);
  const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
  gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-10');
  const directory = temporaryDirectory('rigger-failure-pair-once-');
  const fake = forgeAt(directory, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Review')] } });
  seedRepositoryAt(fake.statePath, { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: head, diff: '' }] });
  fake.store = forgeStore(fake.statePath);
  const agent = logicalAgent({ 10: { reviewer: { exit: 7 } } }, { store: fake.store });
  const state = join(consumer, '.rigger');
  const events = () => readEvents(state);
  const spent = () => spentRounds(JSON.parse(readFileSync(fake.statePath, 'utf8')).repository.pullRequests[0].comments ?? [],
    { number: 10, pull: 11, body: ADMITTED });
  const before = spent();
  const history = openSink({ directory: state, run: 'r-interrupted', now: () => 0 });
  const judge = pid => ({ pid, group: pid, ppid: 17, state: 'S', name: 'claude', command: 'claude', started: 'Thu Oct 29 12:00:00 2026' });
  const table = [judge(91)];
  const { host, children } = fakeHost({ table, starts: [{ pid: 92 }], paths: new Map([[consumer, { directory: true, executable: true }]]) });
  addGroup(state, { card: 10, dispatch: 'd-orphan', group: 91, started: Date.UTC(2026, 9, 29, 12) / 1000 });
  await killRecordedGroups({ directory: state, sink: history, host });
  assert.deepEqual(table, []);
  assert.ok(events().some(row => row.dispatch === 'd-orphan' && row.event === 'recorded.killed'));
  assert.deepEqual(events().filter(row => row.event === 'judge.failed'), []);
  assert.equal(spent(), before);

  table.push(judge(92));
  const running = dispatch({ id: 'd-cleanup', card: 10, directory: state, sink: history, command: 'claude',
    args: ['--append-system-prompt-file', 'reviewer.md'], cwd: consumer, env: {}, timeout: 1000, host, clock: host.clock.now });
  assert.equal(children[0].pid, 92);
  host.ending.emit('SIGTERM', 'SIGTERM');
  await running;
  assert.equal(children[0].signalCode, 'SIGKILL');
  assert.ok(events().some(row => row.dispatch === 'd-cleanup' && row.event === 'dispatch.end'));
  assert.deepEqual(events().filter(row => row.event === 'judge.failed'), []);
  assert.equal(spent(), before);
  for (let invocation = 1; invocation <= 2; invocation += 1) {
    const ran = await claim(consumer, fake, agent);
    assert.ok(Number.isInteger(ran.code));
    const rows = events();
    const judges = rows.filter(row => row.event === 'dispatch' && row.role === 'reviewer');
    assert.equal(judges.length, invocation);
    for (const { dispatch } of judges) {
      const lists = rows.filter(row => row.dispatch === dispatch && row.event === 'call.end' && row.system === 'git' && row.operation === 'worktree');
      assert.ok(lists.length > 0, 'Git answered the judge cleanup worktree list');
      assert.ok(lists.every(row => row.outcome === 'ok'), JSON.stringify(lists));
    }
    const failures = events().filter(({ event }) => event === 'judge.failed');
    assert.equal(failures.length, invocation, ran.out + ran.err);
    assert.ok(failures.every(({ dispatch }) => !['d-orphan', 'd-cleanup'].includes(dispatch)));
    assert.equal(spent(), before);
    assert.ok(failures.every(({ outcome }) => outcome.exit === 7 && !outcome.timedOut));
    const raised = events().filter(({ event }) => event === 'review.escalate');
    assert.equal(raised.length, invocation - 1, 'only the second invocation escalates');
  }
  const failures = events().filter(({ event }) => event === 'judge.failed');
  assert.notEqual(failures[0].run, failures[1].run, 'the invocations share no in-process loop memory');
  assert.notEqual(failures[0].dispatch, failures[1].dispatch);
  const [raised] = events().filter(({ event }) => event === 'review.escalate');
  assert.equal(raised.category, 'ambiguous');
  assert.equal(raised.raiser, 'loop');
  for (const text of ['reviewer', ...failures.map(({ dispatch }) => dispatch)]) assert.ok(raised.reason.includes(text), text);
  const items = await (await fake.model()).operations.readItems();
  assert.equal(items[0].column, 'Owner');
  assert.ok(items[0].labels.includes('rigger:escalated'));
});

// A dropped decide option, a pre-UUID measurement, or an unchanged evidence digest each breaks this verb case.
// proves R-EVIDENCE-7
test('1437 C2 once: the adapter receives paths at L plus one bytes and dispatch.start hashes those paths', SETTLES_WITHIN, async () => {
  const built = await judgePromptOnce();
  const sessions = built.stand.sessions();
  assert.equal(sessions.length, 1, built.ran.stderr);
  const input = sessions[0].input;
  const id = input.match(/^dispatch: (d-[0-9a-f-]+)$/m)?.[1];
  assert.match(id ?? '', /^d-[0-9a-f-]{36}$/);
  const withLines = dispatched(built.full, id);
  assert.equal(Buffer.byteLength(withLines.instruction + withLines.evidence), 1048577, 'the full prompt with its actually minted dispatch id would be L + 1 bytes');
  for (const line of built.diff.split('\n')) assert.equal(input.includes(line), false, 'no diff line reaches the provider through once');
  assert.ok(input.includes('widget.txt'));
  const evidence = input.slice(input.indexOf('Card #10: Card 10'));
  const digest = createHash('sha256').update(evidence, 'utf8').digest('hex');
  const start = readEvents(join(built.consumer, '.rigger')).find(({ event, dispatch }) => event === 'dispatch.start' && dispatch === id);
  assert.equal(start.digest, digest, 'dispatch.start records the paths evidence digest');
  assert.notEqual(start.digest, createHash('sha256').update(built.full.evidence, 'utf8').digest('hex'));
  assert.ok(input.includes(`evidence: ${digest}\n`));
});

// Equality must retain lines in the actual adapter input, including the minted id's bytes.
// proves R-EVIDENCE-3
test('1437 C1 once: exactly L bytes reaches Codex with the complete diff', SETTLES_WITHIN, async () => {
  const built = await judgePromptOnce({ bytes: 1048576 });
  const sessions = built.stand.sessions();
  assert.equal(sessions.length, 1, built.ran.stderr);
  assert.equal(Buffer.byteLength(sessions[0].input, 'utf8'), 1048576);
  assert.ok(sessions[0].input.includes(built.diff));
});

// A provider declaring no bound must keep changed lines even above the other provider's limit.
// proves R-EVIDENCE-3
test('1437 C5: the Claude adapter receives the complete diff beyond 1048576 bytes', SETTLES_WITHIN, async () => {
  const built = await judgePromptOnce({ bytes: 1048577, reviewerProvider: 'claude' });
  const sessions = built.stand.runs().filter(({ name, role }) => name === 'claude' && role === 'reviewer');
  assert.equal(sessions.length, 1, built.ran.stderr);
  assert.ok(Buffer.byteLength(sessions[0].input, 'utf8') > 1048576);
  assert.ok(sessions[0].input.includes(built.diff));
  assert.equal(built.stand.probes().length, 0);
});

// One card's providers choose their own evidence; narrowing one must not narrow the other.
// proves R-EVIDENCE-7
test('1437 C7: a mixed-provider card sends paths to Codex and the changed lines to Claude', SETTLES_WITHIN, async () => {
  const built = await judgePromptOnce({ judges: ['reviewer', 'architect'] });
  const codex = built.stand.sessions();
  const claude = built.stand.runs().filter(({ name, role }) => name === 'claude' && role === 'architect');
  assert.equal(codex.length, 1, built.ran.stderr);
  assert.equal(claude.length, 1, built.ran.stderr);
  assert.equal(codex[0].input.includes(built.diff), false);
  assert.ok(codex[0].input.includes('widget.txt'));
  assert.ok(claude[0].input.includes(built.diff));
});

// Even the adapter's preparation probe must be withheld, and later invocations respect the label.
// proves R-EVIDENCE-8
test('1437 C4 C8: oversized paths escalate without invoking Codex and the labelled card starts no later judge', async (t) => {
  for (const mixed of [false, true]) await t.test(mixed ? 'C8' : 'C4', async () => {
    const built = await judgePromptOnce({ title: 'x'.repeat(1048576), judges: mixed ? ['reviewer', 'architect'] : ['reviewer'] });
    assert.equal(built.stand.probes().length, 0, 'the oversized provider is never invoked');
    assert.equal(built.stand.sessions().length, 0);
    const raised = readEvents(join(built.consumer, '.rigger')).filter(({ event }) => event === 'review.escalate');
    assert.equal(raised.length, 1);
    assert.equal(raised[0].category, 'ambiguous');
    assert.match(raised[0].reason, /reviewer/);
    assert.match(raised[0].reason, /1048576 UTF-8 bytes/);
    const items = await (await built.fake.model()).operations.readItems();
    assert.equal(items[0].column, 'Owner');
    assert.ok(items[0].labels.includes('rigger:escalated'));
    const before = built.stand.runs().length;
    const next = await built.invoke();
    assert.ok(Number.isInteger(next.status), next.stderr);
    assert.equal(built.stand.runs().length, before, 'no judge starts after the escalation label is present');
    assert.doesNotMatch(built.ran.stdout + built.ran.stderr, /judge `reviewer` undefined/);
  });
});

/**
 * Runs `verb` in process, as `claim` does, over a fresh consumer whose board holds `items` and whose
 * repository holds `issues`. Answers its exit code and printed text, the trigger events its run
 * recorded, its pull events, and the writes the board was sent.
 */
async function drained(verb, items, issues = []) {
  const consumer = consumerRepository(config());
  const fake = forgeAt(temporaryDirectory('rigger-blocked-drain-gh-'), { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items } });
  fake.store = forgeStore(fake.statePath);
  seedRepositoryAt(fake.statePath, { issues });
  const { code, out, err } = await claim(consumer, fake, logicalAgent({}, { store: fake.store }), { verb });
  const events = readEvents(join(consumer, '.rigger'));
  return {
    code, out, err,
    triggers: events.filter(({ event }) => event === 'trigger').map(({ trigger }) => trigger),
    pulls: events.filter(({ event }) => event === 'pull'),
    writes: (await fake.model()).writes(),
  };
}

/** Two Ready cards, each held by an open blocker, and the issues the repository holds for them. */
const BLOCKED = [card(31, 'Ready'), card(32, 'Ready')];
const HELD = [31, 32].map((number) => ({ number, title: `Card ${number}`, body: ADMITTED, labels: ['type:change'], blockedBy: [{ number: 900, state: 'OPEN' }] }));

/** Asserts `verb` ends over a Ready column holding only blocked cards as it ends over an empty board (`R-SCHED-148`). */
async function endsAsEmpty(verb) {
  const empty = await drained(verb, []);
  const blocked = await drained(verb, BLOCKED, HELD);

  assert.equal(blocked.code, 0, blocked.err);
  assert.deepEqual(blocked.pulls, []);
  assert.deepEqual(blocked.writes, []);
  assert.deepEqual(blocked.triggers, empty.triggers);
  assert.equal(blocked.triggers.filter((trigger) => trigger === 'drain').length, 1);
  // Its output may name the blocked cards (the PM's C7 on #1815): with any such line left out, it is
  // the empty board's. `once` alone says what each board holds: this one work, the empty one none (`R-SCHED-150`).
  const unnamed = blocked.out.split('\n').filter((line) => !/^\s*blocked\s+#3[12]\b/.test(line)).join('\n');
  if (verb === runVerb) return assert.equal(unnamed, empty.out);
  assert.match(empty.out, /^rigger once: the board holds no work$/m);
  assert.equal(unnamed, empty.out.replace('the board holds no work', 'the board holds work'));
}

// proves R-SCHED-148
test('rigger once over a Ready column holding only blocked cards exits 0, claims nothing and records the drain once, as over an empty board', () => endsAsEmpty(onceVerb));

// proves R-SCHED-148
test('rigger run over a Ready column holding only blocked cards exits 0, claims nothing and records the drain once, as over an empty board', () => endsAsEmpty(runVerb));

/** The role each account but the judge's own holds on the repository; `stranger`, unlisted, holds none. */
const ROLES = { outsider: 'read', triager: 'triage', maintainer: 'maintain', admin: 'admin' };

/**
 * What each row of "Naming an unreadable verdict" does to a failed dispatch's comment as it is
 * posted, or `posts: false` where the dispatch posts none, and how the escalation says no comment
 * names that dispatch, where the row has it say so.
 */
const NAMING_ROWS = {
  N1: {},
  N2: { change: (held) => { held.body = held.body.split('\n').filter((line) => !line.startsWith('dispatch: ')).join('\n'); }, unnamed: 'No comment names dispatch' },
  N3: { change: (held) => { held.body = held.body.replace('\n', ' Edited after posting.\n'); held.lastEditedAt = '2026-12-22T12:00:00Z'; } },
  N4: { change: (held, comments) => { comments.splice(comments.indexOf(held), 1); }, unnamed: 'No comment names dispatch' },
  N5: { posts: false, unnamed: 'No comment names dispatch' },
  N6: { change: (held) => { held.author = { login: 'outsider' }; }, unnamed: 'No comment by an account with write access names dispatch' },
};

/**
 * Card 10's Review run twice by `rigger once` over the fake forge, its reviewer failing each time:
 * by posting its verdict with a blank line before the block (row V4), which the dispatch's entry of
 * `rows` then changes; or, where that entry posts none, by exiting 7. `remarks` are the comments
 * already on the pull request. It answers the escalation comment on the card's issue, the pull request's comments after
 * it, the bodies as each dispatch posted them, and the two dispatches in order.
 */
async function namingRun(rows, remarks = []) {
  const settings = config();
  settings.kinds = { ...settings.kinds, change: { ...settings.kinds.change, judges: ['reviewer'] } };
  const consumer = consumerRepository(settings);
  const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
  gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-10');
  const fake = forgeAt(temporaryDirectory('rigger-naming-once-'), { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Review')] } });
  seedRepositoryAt(fake.statePath, { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: head, diff: '', comments: remarks }] });
  const posted = [];
  // The fake answers every account as a writer where its state names no roles, and a write it
  // makes drops the roles, so they are written back before each answer, one answer at a time.
  const roles = () => {
    const state = JSON.parse(readFileSync(fake.statePath, 'utf8'));
    if (state.repository.permissions === undefined) writeFileSync(fake.statePath, JSON.stringify({ ...state, repository: { ...state.repository, permissions: { 'rigger-fake': 'write', ...ROLES } } }));
  };
  let last = Promise.resolve();
  const answered = (args, context) => {
    const answer = last.then(() => { roles(); return answerFakeGh(fake.statePath, args, context); });
    last = answer.then(() => {}, () => {});
    return answer;
  };
  // The reviewer's comment, as the stand-in composes it from its instruction, with one blank line after its first line.
  fake.store = { answer: (args, context) => {
    if (args[0] !== 'pr' || args[1] !== 'comment') return answered(args, context);
    const at = args.indexOf('--body') + 1;
    const [first, ...rest] = args[at].split('\n');
    posted.push([first, '', ...rest].join('\n'));
    return answered(args.with(at, posted.at(-1)), context).then((answer) => {
      const state = held();
      const { comments } = state.repository.pullRequests[0];
      row.change?.(comments.at(-1), comments);
      writeFileSync(fake.statePath, JSON.stringify(state));
      return answer;
    });
  } };
  let tick = 0;
  const now = () => new Date(Date.UTC(2026, 11, 22, 11, 0, tick++)).toISOString();
  const held = () => JSON.parse(readFileSync(fake.statePath, 'utf8'));
  let row;
  for (row of rows) await claim(consumer, fake, logicalAgent({ 10: { reviewer: row.posts === false ? { exit: 7 } : { exit: 0, findings: true } } }, { store: fake.store, now }));
  const dispatches = readEvents(join(consumer, '.rigger')).filter(({ event }) => event === 'judge.failed').map(({ dispatch }) => dispatch);
  const after = held();
  const issue = after.repository.issues.find(({ number }) => number === 10);
  const raised = (issue?.comments ?? []).filter(({ body }) => body.startsWith('Rigger escalates card #10'));
  return { head, dispatches, posted, raised, comments: after.repository.pullRequests[0].comments ?? [] };
}

/** The id and time the fake forge answers for the comment at `index` among pull request 11's, as `commentOf` names them. */
const commentName = (comment, index) => `comment ${comment.id ?? `IC_11_${index + 1}`}, by ${comment.author?.login ?? 'rigger-fake'} at ${comment.createdAt}`;

// Each dispatch's row is varied against each of the other's, so neither can hide what the other
// owes. An edit (N3) changes no naming, so it is paired with N1 alone. Where no comment is left on the pull request, the escalation names none.
// proves R-LOOP-48, R-LOOP-50
test('the R-LOOP-26 escalation names each writer\'s comment holding a failed dispatch\'s id, and each dispatch none names, for every pair of rows of "Naming an unreadable verdict"', async (t) => {
  for (const [one, first] of Object.entries(NAMING_ROWS)) for (const [two, second] of Object.entries(NAMING_ROWS)) if ((one !== 'N3' && two !== 'N3') || one === 'N1' || two === 'N1') await t.test(`${one} then ${two}`, async () => {
    const run = await namingRun([first, second]);
    assert.equal(run.dispatches.length, 2, 'both dispatches failed');
    assert.equal(run.raised.length, 1, 'one escalation');
    const said = run.raised[0].body.split('\n').filter((line) => /^(Rigger could not read|No) comment/.test(line));
    const rows = [first, second];
    const named = run.dispatches.flatMap((dispatch, at) => {
      if (rows[at].unnamed !== undefined) return [];
      const index = run.comments.findIndex(({ body }) => body.includes(dispatch));
      return [`Rigger could not read ${commentName(run.comments[index], index)}, as judge reviewer's verdict.`];
    });
    const unnamed = run.comments.length === 0 ? [] : run.dispatches.flatMap((dispatch, at) => (rows[at].unnamed === undefined ? [] : [`${rows[at].unnamed} ${dispatch}.`]));
    assert.deepEqual(said, [...named, ...unnamed]);
    if (one === 'N1' && two === 'N1') assert.deepEqual(run.comments.map(({ body }) => body), run.posted, 'the escalation edits and deletes no comment');
  });
});

// Write access is a class of roles, and one dispatch may leave more than one comment (rows N1, N6).
// proves R-LOOP-48
test('the R-LOOP-26 escalation names every comment by an account of each role with write access, and by none without it, that holds a failed dispatch\'s id', async (t) => {
  const by = (login) => ({ change: (held) => { held.author = { login }; } });
  for (const login of ['maintainer', 'admin']) await t.test(login, async () => {
    const { raised, comments } = await namingRun([by(login), NAMING_ROWS.N1]);
    for (const [index, comment] of comments.entries()) assert.ok(raised[0].body.includes(`Rigger could not read ${commentName(comment, index)}, as judge reviewer's verdict.`), raised[0].body);
    assert.deepEqual([comments.length, comments[0].author.login], [2, login]);
    assert.doesNotMatch(raised[0].body, /No comment/);
  });
  for (const login of ['triager', 'stranger']) await t.test(login, async () => {
    const { raised, dispatches } = await namingRun([by(login), NAMING_ROWS.N1]);
    assert.ok(raised[0].body.includes(`No comment by an account with write access names dispatch ${dispatches[0]}.`), raised[0].body);
    assert.ok(!raised[0].body.includes(`by ${login} at`), raised[0].body);
  });
  await t.test('two comments from one dispatch', async () => {
    const twice = { change: (held, comments) => { comments.push({ ...held, id: 'IC_again' }); } };
    const { raised, comments } = await namingRun([twice, NAMING_ROWS.N1]);
    assert.equal(comments.length, 3);
    const named = raised[0].body.split('\n').filter((line) => line.startsWith('Rigger could not read comment '));
    assert.deepEqual(named, comments.map((comment, index) => `Rigger could not read ${commentName(comment, index)}, as judge reviewer's verdict.`));
  });
});

// Silence is for a pull request holding no comment, so anyone's remark there ends it (rows N2, N4).
// proves R-LOOP-48
test('with only another account\'s remark on the pull request, the R-LOOP-26 escalation says no comment names each failed dispatch', SETTLES_WITHIN, async () => {
  for (const row of ['N5', 'N4']) {
    const run = await namingRun([NAMING_ROWS[row], NAMING_ROWS[row]], [{ id: 'IC_remark', author: { login: 'outsider' }, body: 'A remark on the change.', createdAt: '2026-12-22T10:00:00Z' }]);
    assert.deepEqual(run.comments.map(({ id }) => id), ['IC_remark'], row);
    const said = run.raised.flatMap(({ body }) => body.split('\n')).filter((line) => /^(Rigger could not read|No) comment/.test(line));
    assert.deepEqual(said, run.dispatches.map((dispatch) => `No comment names dispatch ${dispatch}.`), row);
    assert.equal(run.dispatches.length, 2, row);
  }
});

// proves R-LOOP-48
test('with no comment from the failed dispatches, the R-LOOP-26 escalation is the merge base\'s, naming no comment', SETTLES_WITHIN, async () => {
  const run = await namingRun([NAMING_ROWS.N5, NAMING_ROWS.N5]);
  assert.equal(run.comments.length, 0);
  const [first, second] = run.dispatches;
  const digest = createHash('sha256').update('The widget turns blue when pressed.\n').digest('hex');
  assert.deepEqual(run.raised.map(({ body }) => body), [
    `Rigger escalates card #10 to the owner (ambiguous).\n\nJudge reviewer failed twice at head ${run.head}, acceptance ${digest}: dispatches ${first} and ${second}.\n\nPull request: #11\nHead: ${run.head}\n`,
  ]);
});
