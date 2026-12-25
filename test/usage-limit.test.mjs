// ABOUTME: Tests a dispatch its provider stopped at a usage limit, from the CLI's output to the
// closed admission: what each adapter recognises, the closer and status issue it leaves for a
// maker, a judge and an escalation role, what closes nothing, and that no judge is charged with it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import config from '../rigger.config.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import * as claude from '../src/substrate/providers/claude.mjs';
import * as codex from '../src/substrate/providers/codex.mjs';
import { moduleOver, namesIn, removeClosers, seed } from './admission-world.mjs';
import { cardIn, judgeWorld, pullFor, recorded } from './judge-world.mjs';
import { logicalCodex } from './in-process-fixtures.mjs';
import { completedCommands, controlJudgeCleanup, loopAgent } from './loop-agent.mjs';
import { manualClock } from './loop-clock.mjs';
import { COLUMNS, PASSING, makingJudgeDirectories, waitFor } from './loop-world.mjs';
import { forge } from './notice-forge.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

controlJudgeCleanup(test);

/** The reset a refusing event names, in Unix seconds, and the same instant worked out by hand. */
const RESETS_AT = 1798236000;
const RESETS = '2026-12-25T22:00:00.000Z';

/**
 * Claude Code's `rate_limit_event`, as one line of its `stream-json` output. Card #2005 records the
 * shape, run on Claude Code 2.1.358: `rate_limit_info.status` is `rejected` where the limit refused
 * the session, which then exited 1, and `allowed` in ordinary sessions, with `resetsAt` in Unix
 * seconds where it gives one.
 */
const usageEvent = (info) => `${JSON.stringify({ type: 'rate_limit_event', rate_limit_info: info })}\n`;
const REFUSED = usageEvent({ status: 'rejected', resetsAt: RESETS_AT });
const UNDATED = usageEvent({ status: 'rejected' });
const ALLOWED = usageEvent({ status: 'allowed', resetsAt: RESETS_AT });

/**
 * Codex's `turn.failed`, as one line of `codex exec --json`. This shape was read from Codex's source
 * at `rust-v0.179.0` and was not measured: Codex was not run at a usage limit.
 */
const turnFailed = (message) => `${JSON.stringify({ type: 'turn.failed', error: { message } })}\n`;
const CODEX_REFUSED = turnFailed("You've hit your usage limit. Try again later.");

/** One agent judge beside the owner, so a card in Review owes one marker. */
const ONE_JUDGE = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'owner'] } };

/** The roles of this repository's config, each on Claude Code, so one CLI's output serves every role. */
const ON_CLAUDE = Object.fromEntries(Object.entries(config.roles).map(([name, role]) => [name, typeof role === 'object' ? { ...role, provider: 'claude' } : role]));

/**
 * A judge world over `numbers`, each a card in `column`, one in Review with its open pull request.
 * Its notice writes to `issues`, an in-memory forge of its own, where a status issue can be opened.
 * `early` answers text a CLI prints as it starts, for a run that never ends by itself. Once `down`
 * is set, every read of the forge made after a role's dispatch has ended fails.
 */
function limitWorld({ column = 'review', numbers = [7], codexSession, early = () => undefined, refuse = {}, ...options } = {}) {
  const clock = manualClock(undefined, { onPause: async () => {} });
  const agent = loopAgent(clock, codexSession === undefined ? undefined : logicalCodex({ session: codexSession }, { clock }));
  agent.host.clock = clock;
  const { spawn } = agent.host;
  agent.host.spawn = (command, args, given) => {
    const child = spawn(command, args, given);
    const text = command === 'claude' ? early() : undefined;
    if (text !== undefined) child.stdout.write(text);
    return child;
  };
  const cards = numbers.map((number) => cardIn(number, COLUMNS[column]));
  const built = judgeWorld({ kinds: ONE_JUDGE, roles: ON_CLAUDE, concurrency: numbers.length, ...options, controlled: agent, clock, cards, forge: {
    pullRequests: column === 'review' ? numbers.map(pullFor) : [],
    issues: cards.map(({ number, title, body, labels }) => ({ number, title, body, labels })),
  } });
  const issues = forge({ issues: numbers.map((number) => ({ number, title: 'Add a verb', body: PASSING, labels: ['type:change'] })), refuse });
  const world = { ...built, clock, issues, down: false };
  const { sink, decide } = built.handed;
  const settings = { ...built.handed.config, escalate: { ...config.escalate, ambiguous: 'pm' } };
  const ended = () => recorded(built, 'L1', 'dispatch.end').length > 0;
  const reads = Object.fromEntries(Object.entries(built.repository.operations).map(([name, read]) => [name, async (...args) => {
    if (world.down && ended()) throw new Error(`the forge does not answer ${name}`);
    return read(...args);
  }]));
  const l2 = columnChanges({ config: settings, sink, items: built.fake.operations, reads, repositoryWrites: built.repository, roleReads: () => reads });
  const { notice } = columnChanges({ config: settings, sink, items: issues.items, reads: issues.reads, repositoryWrites: issues.writes, board: issues.board });
  const escalationDirectory = makingJudgeDirectories(join(built.scratch, 'escalations'));
  /** One fresh invocation's pull, as `Promise.allSettled` records it. */
  world.pull = async () => {
    const [ending] = await Promise.allSettled([loop({ ...built.handed, config: settings, facts: factsCall({ config: settings, reads, decide }), l2: { ...l2, notice }, escalationDirectory, readRecord: built.events }).pull()]);
    return ending;
  };
  world.admission = () => moduleOver(built.directory).read();
  /** The reasons of the closers admission holds now. */
  world.reasons = () => (world.admission().closers ?? []).map(({ reason }) => reason);
  world.dispatched = (role) => recorded(built, 'L3', 'dispatch', (each) => each.role === role);
  world.escalations = () => recorded(built, 'L2', 'review.escalate');
  world.failures = () => recorded(built, 'L2', 'judge.failed');
  return world;
}

/** Each way a maker's or a judge's dispatch is reached: the column its card is pulled from, and its role. */
const ROLES = { maker: { column: 'ready', role: 'engineer' }, judge: { column: 'review', role: 'reviewer' } };

/** Asserts admission is closed by one hold whose reason names `card`, `provider`, `dispatch` and `resets`. */
function closedAtLimit(world, { card = 7, role, provider = 'claude', resets }) {
  const { state, closers } = world.admission();
  assert.equal(state, 'closed', 'the limit closed admission');
  assert.equal(closers.length, 1, JSON.stringify(closers));
  const [{ kind, reason }] = closers;
  assert.equal(kind, 'hold');
  for (const text of [`#${card}`, `\`${provider}\``, 'usage limit', world.dispatched(role).at(-1).dispatch]) assert.ok(reason.includes(text), `the reason names ${text}: ${reason}`);
  assert.ok(resets === undefined ? /reset time is not known/.test(reason) : reason.includes(resets), reason);
  assert.doesNotMatch(reason, /two|twice|attempt/i);
}

// The break: a limit a CLI reports is lost between its output and L3, or its reset time is.
// proves R-FAIL-9
test('a maker or a judge its provider stopped at a usage limit closes admission, naming the provider and the time the limit resets', SETTLES_WITHIN, async (t) => {
  for (const [name, { column, role }] of Object.entries(ROLES)) await t.test(name, async () => {
    const world = limitWorld({ column });
    world.agent.plan(7, role, { print: REFUSED, exit: 1 });

    const ending = await world.pull();

    assert.equal(ending.status, 'fulfilled', ending.reason?.stack);
    closedAtLimit(world, { role, resets: RESETS });
    assert.equal(world.dispatched(role).length, 1);
  });
});

// The break: a limit with no reset time is not recognised, or the owner is told a time nobody gave.
// proves R-FAIL-9
test('a usage limit whose event gives no reset time closes admission, saying the reset time is not known', SETTLES_WITHIN, async (t) => {
  for (const [name, { column, role }] of Object.entries(ROLES)) await t.test(name, async () => {
    const world = limitWorld({ column });
    world.agent.plan(7, role, { print: UNDATED, exit: 1 });
    await world.pull();
    closedAtLimit(world, { role });
  });
});

// The break: only Claude Code's limit is recognised, or the closer names the wrong provider.
// proves R-FAIL-9
test('a judge on Codex whose turn failed at a usage limit closes admission, naming Codex', SETTLES_WITHIN, async () => {
  const roles = { ...ON_CLAUDE, reviewer: { ...ON_CLAUDE.reviewer, provider: 'codex' } };
  // Codex reads its role from the agent file in the judge's `main`, which this world leaves empty.
  const making = makingJudgeDirectories(temporaryDirectory('rigger-usage-limit-codex-'));
  const judgeDirectory = async (...asked) => {
    const made = await making(...asked);
    const file = join(made.main, roles.reviewer.agent);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, 'You judge one card.\n');
    return made;
  };
  const world = limitWorld({ roles, judgeDirectory, codexSession: { print: CODEX_REFUSED, exit: 1 } });
  await world.pull();
  closedAtLimit(world, { role: 'reviewer', provider: 'codex' });
  assert.deepEqual(world.failures(), []);
});

/** The maker's or the role's escalation note for card 7's dispatch `id`, in the fenced form `ARCHITECTURE.md`, "Escalation", documents. */
const noteFrom = (id) => ['```rigger-escalation', 'category: ambiguous', 'item: 1', 'reason: Which verb?', `dispatch: ${id}`, '```'].join('\n');

/** Runs card 7's maker to a clean exit that leaves an escalation note, and answers the pull's ending. */
async function escalatedByMaker(world) {
  world.agent.plan(7, 'engineer', { hold: true });
  const pulling = world.pull();
  await waitFor(() => world.agent.held(7, 'engineer'));
  world.repository.postIssueComment(7, noteFrom(world.dispatched('engineer')[0].dispatch));
  world.agent.release(7, 'engineer');
  return pulling;
}

// The break: the hook is on makers and judges alone, or the hold cuts the card's escalation short.
// proves R-FAIL-9
test('the role an escalation goes to, stopped at a usage limit, closes admission, and the card still goes to the owner as R-ESCALATE-25 has it', SETTLES_WITHIN, async () => {
  const world = limitWorld({ column: 'ready' });
  world.agent.plan(7, 'pm', { print: REFUSED, exit: 1 });

  const ending = await escalatedByMaker(world);

  assert.equal(ending.status, 'fulfilled', ending.reason?.stack);
  closedAtLimit(world, { role: 'pm', resets: RESETS });
  const last = world.escalations().at(-1);
  assert.deepEqual([last.raiser, last.category], ['loop', 'ambiguous']);
  assert.match(last.reason, /role pm exited 1/);
  assert.equal((await world.handed.board.readPriority()).items[0].column, COLUMNS.owner);
});

// The break: L3 asks about the limit only once L2 has read the forge, so a failed read hides it.
// proves R-FAIL-9
test('a usage limit still closes admission where every read of the forge after the dispatch fails', SETTLES_WITHIN, async (t) => {
  for (const [name, { column, role }] of Object.entries(ROLES)) await t.test(name, async () => {
    const refuse = Object.fromEntries(['readIssue', 'readLabelledIssues', 'readNewestNumber', 'readItems'].map((read) => [read, `the forge does not answer ${read}`]));
    const world = limitWorld({ column, refuse });
    world.agent.plan(7, role, { print: REFUSED, exit: 1 });
    world.down = true;

    const ending = await world.pull();

    closedAtLimit(world, { role, resets: RESETS });
    // The owner is not told on the forge, so the pull says so.
    assert.equal(ending.status, 'rejected');
    assert.match(ending.reason.errors.flatMap((each) => each.errors ?? [each]).map(({ message }) => message).join('\n'), /the forge does not answer readLabelledIssues/);
    assert.deepEqual(world.failures(), []);
  });
});

// The break: the status issue is written for two attempts, or leaves out what the owner needs.
// proves R-FAIL-9
test('the status issue a usage limit opens names the card, the provider and the reset time or that it is not known, and no second attempt', SETTLES_WITHIN, async (t) => {
  for (const [name, print, resets] of [['a reset time', REFUSED, RESETS], ['no reset time', UNDATED, 'not known']]) await t.test(name, async () => {
    const world = limitWorld();
    world.agent.plan(7, 'reviewer', { print, exit: 1 });
    await world.pull();
    const [opened, ...more] = world.issues.issues.filter(({ title }) => title === 'Rigger closed admission');
    assert.ok(opened !== undefined && more.length === 0, 'one status issue is opened');
    const { dispatch: id } = world.dispatched('reviewer')[0];
    for (const line of ['- Card: #7', '- Provider: claude', `- Limit resets: ${resets}`, `- Dispatch ids: ${id}`]) assert.ok(opened.body.split('\n').includes(line), `${line} is a line of: ${opened.body}`);
    for (const said of [opened.body, ...world.reasons()]) assert.doesNotMatch(said, /two|twice|attempt/i);
  });
});

// The break: a notice made at a later trigger, with L2's answer gone, no longer says what closed admission.
// proves R-FAIL-9
test('where the status issue could not be opened at the usage limit, the next invocation opens one naming the card, the provider and the reset time', SETTLES_WITHIN, async () => {
  const refuse = { openIssue: 'the forge refuses openIssue' };
  const world = limitWorld({ refuse });
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  assert.equal((await world.pull()).status, 'rejected');
  delete refuse.openIssue;
  assert.equal((await world.pull()).status, 'fulfilled');
  const opened = world.issues.issues.find(({ title }) => title === 'Rigger closed admission');
  for (const text of ['#7', '`claude`', RESETS]) assert.ok(opened.body.includes(text), `the issue names ${text}: ${opened.body}`);
  assert.equal(world.dispatched('reviewer').length, 1);
});

// The break: a second limit is lost while admission is closed, or opens a second status issue.
// proves R-FAIL-9
test('a usage limit met while admission is closed keeps it closed, and the open status issue is told of each card', SETTLES_WITHIN, async () => {
  const world = limitWorld({ numbers: [7, 8] });
  for (const number of [7, 8]) world.agent.plan(number, 'reviewer', { print: REFUSED, exit: 1, hold: true });
  const pulling = world.pull();
  await waitFor(() => [7, 8].every((number) => world.agent.held(number, 'reviewer')));
  // The owner paused while both judges ran.
  seed(world.directory, 'owner-a1.json');
  for (const number of [7, 8]) world.agent.release(number, 'reviewer');
  assert.equal((await pulling).status, 'fulfilled');

  assert.equal(world.admission().state, 'closed');
  const reasons = world.reasons().filter((reason) => reason.includes('usage limit'));
  assert.deepEqual(reasons.map((reason) => /#\d+/.exec(reason)[0]).sort(), ['#7', '#8'], 'each card links a closer of its own');
  const [opened, ...more] = world.issues.issues.filter(({ title }) => title === 'Rigger closed admission');
  assert.equal(more.length, 0, 'one status issue is open');
  assert.equal(opened.comments.length, 1);
  assert.deepEqual([opened.body, opened.comments[0]].map((said) => /- Card: (#\d+)/.exec(said)[1]).sort(), ['#7', '#8']);
});

// The break: a panel's judges each link a closer for one card's one claim.
// proves R-FAIL-9
test('two judges of one card both stopped at a usage limit link one closer', SETTLES_WITHIN, async () => {
  const kinds = { change: { ...ONE_JUDGE.change, judges: ['reviewer', 'architect', 'owner'] } };
  const world = limitWorld({ kinds });
  for (const role of ['reviewer', 'architect']) world.agent.plan(7, role, { print: REFUSED, exit: 1 });
  assert.equal((await world.pull()).status, 'fulfilled');
  assert.equal(namesIn(world.directory).length, 1);
  assert.deepEqual(world.failures(), []);
});

// The break: a closer that could not be saved ends the settle, or nobody hears of it.
// proves R-FAIL-9
test('where the closer of a usage limit cannot be saved, the card is still settled and the pull reports it', SETTLES_WITHIN, async () => {
  const world = limitWorld({ column: 'ready' });
  seed(world.directory, 'owner-a1.json');
  removeClosers(world.directory);
  world.agent.plan(7, 'engineer', { print: REFUSED, exit: 1, hold: true });
  const pulling = world.pull();
  await waitFor(() => world.agent.held(7, 'engineer'));
  chmodSync(join(world.directory, 'admission'), 0o500);
  world.agent.release(7, 'engineer');
  const ending = await pulling;
  chmodSync(join(world.directory, 'admission'), 0o700);

  assert.equal(ending.status, 'rejected');
  assert.match(ending.reason.errors.map(({ message }) => message).join('\n'), /card #7 was held at a usage limit, and its closer was not saved/);
  assert.equal(ending.reason.reached[0].settled.status, 'fulfilled', 'the settle went on');
});

/** Card 7's judge run to the end of the pull with `act`, `early` printed as it starts, on a clock that passes its time once `late`. */
async function judgedWith({ act, early, late = false }) {
  const roles = { ...ON_CLAUDE, reviewer: { ...ON_CLAUDE.reviewer, timeout: 1000 } };
  const world = limitWorld({ roles, early: () => early });
  world.agent.plan(7, 'reviewer', act);
  const pulling = world.pull();
  if (late) {
    await waitFor(() => world.agent.held(7, 'reviewer'));
    await world.clock.advance(world.clock.now() + 1001);
  }
  await pulling;
  return world;
}

/** A line of a Claude Code session in which the agent wrote `text`, in the `assistant` message shape #473's report records. */
const agentWrote = (text) => `${JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } })}\n`;

// The break: the event alone closes admission, whatever the dispatch did or the status said.
// proves R-FAIL-9
test('each row of R-FAIL-9 that is out closes no admission, and its dispatch is answered as it was', SETTLES_WITHIN, async (t) => {
  const rows = {
    'exited successfully, a usage limit reported at some point': { act: { print: REFUSED, exit: 0 }, failed: 0 },
    'ran past its time, a usage limit reported': { act: { hold: true }, early: REFUSED, late: true, failed: 1 },
    'a usage status that refuses nothing': { act: { print: ALLOWED, exit: 1 }, failed: 1 },
    'nothing Rigger recognises': { act: { print: agentWrote('Claude AI usage limit reached'), exit: 1 }, failed: 1 },
    'the event quoted in what the agent wrote': { act: { print: agentWrote(REFUSED), exit: 1 }, failed: 1 },
  };
  for (const [name, { failed, ...row }] of Object.entries(rows)) await t.test(name, async () => {
    const world = await judgedWith(row);
    assert.equal(world.dispatched('reviewer').length, 1);
    assert.equal(world.admission().state, 'open');
    const outcomes = world.failures().map(({ outcome }) => outcome);
    assert.equal(outcomes.length, failed, JSON.stringify(outcomes));
    if (row.late) assert.equal(outcomes[0].timedOut, true, 'the dispatch ran past its time');
  });
});

// The break: each limit counts as a judge failure, so the second one escalates the card.
// proves R-LOOP-50
test('a judge stopped at a usage limit twice at one head and acceptance is dispatched again each time admission reopens, with no failure recorded and no escalation', SETTLES_WITHIN, async () => {
  const world = limitWorld();
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  for (const time of [1, 2]) {
    assert.equal((await world.pull()).status, 'fulfilled');
    assert.equal(world.dispatched('reviewer').length, time);
    closedAtLimit(world, { role: 'reviewer', resets: RESETS });
    // Closed, a pull dispatches nothing; the owner's resume is what reopens it.
    await world.pull();
    assert.equal(world.dispatched('reviewer').length, time);
    removeClosers(world.directory);
  }
  assert.deepEqual(world.failures(), []);
  assert.deepEqual(world.escalations(), []);
  assert.equal((await world.handed.board.readPriority()).items[0].column, COLUMNS.review);

  // Reopened, the next pull dispatches the judge at the same head, and its verdict is read.
  world.agent.plan(7, 'reviewer', { exit: 0 });
  await world.pull();
  const starts = recorded(world, 'L1', 'dispatch.start', ({ facts }) => facts?.head !== undefined);
  assert.equal(starts.length, 3);
  assert.equal(new Set(starts.map(({ facts }) => `${facts.head} ${facts.revision}`)).size, 1);
  assert.equal(recorded(world, 'L2', 'marker.read').at(-1).verdict, 'sound');
});

// The break: the limit's exception takes in every non-zero exit, so a failing judge is never escalated.
// proves R-LOOP-50
test('a judge that exits non-zero twice with no verdict and no usage limit has failed twice, and the card is escalated as ambiguous', SETTLES_WITHIN, async () => {
  const world = limitWorld();
  world.agent.plan(7, 'reviewer', { exit: 1 });
  await world.pull();
  assert.deepEqual(world.escalations(), []);
  // A limit between the two neither counts nor clears the first.
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  await world.pull();
  assert.deepEqual(world.escalations(), []);
  removeClosers(world.directory);
  world.agent.plan(7, 'reviewer', { exit: 1 });
  await world.pull();
  assert.equal(world.failures().length, 2);
  const [escalation, ...more] = world.escalations();
  assert.ok(escalation !== undefined && more.length === 0);
  assert.equal(escalation.category, 'ambiguous');
  assert.equal(world.admission().state, 'open');
});

// The break: an adapter reads the first status, a line that is not its own event, or an unreadable time.
// proves R-FAIL-9
test('each adapter answers a usage limit from its own events alone, the last status governing, with a reset time only where the CLI gave one it can read', () => {
  const answers = [
    [claude, '', undefined],
    [claude, REFUSED, { resetsAt: RESETS }],
    [claude, UNDATED, {}],
    [claude, ALLOWED + REFUSED, { resetsAt: RESETS }],
    [claude, REFUSED + ALLOWED, undefined],
    [claude, `${agentWrote(REFUSED)}not JSON rate_limit_event\n${REFUSED}`, { resetsAt: RESETS }],
    [claude, REFUSED + '{"type":"rate_limit_event"', { resetsAt: RESETS }],
    [claude, REFUSED + usageEvent(null), { resetsAt: RESETS }],
    [claude, '"rate_limit_event"\n', undefined],
    [claude, usageEvent({ status: 'rejected', resetsAt: 'soon' }), {}],
    [claude, usageEvent({ status: 'rejected', resetsAt: 1e300 }), {}],
    [claude, CODEX_REFUSED, undefined],
    [codex, '', undefined],
    [codex, CODEX_REFUSED, {}],
    [codex, turnFailed('stream disconnected before completion'), undefined],
    [codex, `${JSON.stringify({ type: 'turn.failed' })}\n`, undefined],
    [codex, `${JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: CODEX_REFUSED } })}\n`, undefined],
    [codex, `turn.failed\n${CODEX_REFUSED}`, {}],
    [codex, REFUSED, undefined],
  ];
  for (const [adapter, stdout, expected] of answers) assert.deepEqual(adapter.usageLimit(Buffer.from(stdout)), expected, `${adapter.name}: ${stdout}`);
});

/** L1's own dispatch of a command that prints `stdout` and exits `exit`, its adapter's read `usageLimit`, over a sink refusing `refused`. */
async function throughL1({ exit = 1, usageLimit, refused }) {
  const directory = temporaryDirectory('rigger-usage-limit-');
  const { host } = completedCommands(() => ({ stdout: 'said', exit }), manualClock());
  const sink = { emitter: () => ({ emit: (event) => { if (event === refused) throw new Error(`the test refuses ${event}`); } }) };
  const [ending] = await Promise.allSettled([dispatch({ id: 'd-1', card: 7, directory, sink, host, provider: 'claude', command: 'claude', args: [], cwd: directory, workspace: directory, env: {}, timeout: 1000, usageLimit })]);
  return ending;
}

// The break: L1 asks about a dispatch that succeeded, lets an unreadable output fail the dispatch,
// or drops the answer where the sink refused the dispatch's end.
// proves R-FAIL-9
test('L1 puts the provider and its adapter\'s answer on a non-zero result, asks about no zero exit, and is failed by no unreadable output', async () => {
  const seen = [];
  const answering = (stdout) => { seen.push(String(stdout)); return { resetsAt: RESETS }; };
  assert.deepEqual((await throughL1({ usageLimit: answering })).value.usageLimit, { provider: 'claude', resetsAt: RESETS });
  assert.deepEqual(seen, ['said']);
  assert.equal('usageLimit' in (await throughL1({ exit: 0, usageLimit: answering })).value, false);
  assert.equal(seen.length, 1, 'a dispatch that succeeded is not asked about');
  const unreadable = await throughL1({ usageLimit: () => { throw new Error('unreadable'); } });
  assert.deepEqual([unreadable.status, unreadable.value.exit, 'usageLimit' in unreadable.value], ['fulfilled', 1, false]);
  const unrecorded = await throughL1({ usageLimit: answering, refused: 'dispatch.end' });
  assert.deepEqual([unrecorded.status, unrecorded.reason.result.usageLimit], ['rejected', { provider: 'claude', resetsAt: RESETS }]);
});
