// ABOUTME: Tests a dispatch its provider stopped at a usage limit, from the CLI's output to the
// closed admission: what each adapter recognises, the closer and status issue it leaves for a
// maker, a judge and an escalation role, what closes nothing, and that no judge is charged with it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import nodeFs, { chmodSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';

import config from '../rigger.config.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { once as onceVerb } from '../src/cli/once.mjs';
import { run as runVerb } from '../src/cli/run.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import * as claude from '../src/substrate/providers/claude.mjs';
import * as codex from '../src/substrate/providers/codex.mjs';
import { moduleOver, namesIn, removeClosers, seed } from './admission-world.mjs';
import { cardIn, judgeWorld, pullFor, recorded } from './judge-world.mjs';
import { logicalCodex } from './in-process-fixtures.mjs';
import { completedCommands, controlJudgeCleanup, loopAgent, verbWorld } from './loop-agent.mjs';
import { forgeAt } from './fake-gh.mjs';
import { repositoryAt, withOrigin } from './git-repository.mjs';
import { COLUMNS as CONSUMER_COLUMNS, FIELDS, PROJECT, REPO, agentFiles, card, consumerConfig } from './verb-consumer.mjs';
import { keptUp } from './kept-up-run.mjs';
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

/** The poll of a `run` a clock trigger keeps up, in milliseconds. */
const POLL = 1000;

/** The clock trigger that keeps a `run` up without firing while a test lasts. */
const QUIET = { later: { interval: 3_600_000, anchor: '2099-01-01T00:00Z', catchUp: 'skip', job: 'report' } };

/**
 * A judge world over `numbers`, each a card in `column`, one in Review with its open pull request.
 * Its notice writes to `issues`, an in-memory forge of its own, where a status issue can be opened.
 * `early` answers text a CLI prints as it starts, for a run that never ends by itself. Once `down`
 * is set, every read of the forge made after a role's dispatch has ended fails. `refuseEvent`
 * answers whether the sink refuses an append, and `clockTriggers` are the triggers a `run` declares.
 */
function limitWorld({ column = 'review', numbers = [7], codexSession, early = () => undefined, refuse = {}, refuseEvent = () => false, clockTriggers, ...options } = {}) {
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
  const built = judgeWorld({ refuse: refuseEvent, kinds: ONE_JUDGE, roles: ON_CLAUDE, concurrency: numbers.length, ...options, controlled: agent, clock, cards, forge: {
    pullRequests: column === 'review' ? numbers.map(pullFor) : [],
    issues: cards.map(({ number, title, body, labels }) => ({ number, title, body, labels })),
  } });
  const issues = forge({ issues: numbers.map((number) => ({ number, title: 'Add a verb', body: PASSING, labels: ['type:change'] })), refuse });
  const world = { ...built, clock, issues, down: false };
  const { sink, decide } = built.handed;
  const settings = { ...built.handed.config, escalate: { ...config.escalate, ambiguous: 'pm' }, ...(clockTriggers && { clock: { poll: POLL, triggers: clockTriggers } }) };
  const ended = () => recorded(built, 'L1', 'dispatch.end').length > 0;
  const reads = Object.fromEntries(Object.entries(built.repository.operations).map(([name, read]) => [name, async (...args) => {
    if (world.down && ended()) throw new Error(`the forge does not answer ${name}`);
    return read(...args);
  }]));
  const l2 = columnChanges({ config: settings, sink, items: built.fake.operations, reads, repositoryWrites: built.repository, roleReads: () => reads });
  const { notice } = columnChanges({ config: settings, sink, items: issues.items, reads: issues.reads, repositoryWrites: issues.writes, board: issues.board });
  const escalationDirectory = makingJudgeDirectories(join(built.scratch, 'escalations'));
  /** One fresh invocation's loop. */
  world.loop = () => loop({ ...built.handed, config: settings, facts: factsCall({ config: settings, reads, decide }), l2: { ...l2, notice }, escalationDirectory, readRecord: built.events });
  /** One fresh invocation's pull, as `Promise.allSettled` records it. */
  world.pull = async () => {
    const [ending] = await Promise.allSettled([world.loop().pull()]);
    return ending;
  };
  world.statusIssues = () => issues.issues.filter(({ title }) => title === 'Rigger closed admission');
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

/** A reset time the CLI did not give, however it is said. */
const UNKNOWN = /not known|unknown|not given/i;

/** A claim that two attempts failed, however it is said; that one did is true, and may be said. */
const TWO_ATTEMPTS = /\b(?:two|2|both|second)\s+(?:\w+\s+)?(?:attempt|dispatch|failure|time)|\battempt 2\b|\btwice\b/i;

/** Asserts admission is closed by one hold whose reason names `card`, `provider`, `dispatch` and `resets`. */
function closedAtLimit(world, { card = 7, role, provider = 'claude', resets }) {
  const { state, closers } = world.admission();
  assert.equal(state, 'closed', 'the limit closed admission');
  assert.equal(closers.length, 1, JSON.stringify(closers));
  const [{ kind, reason }] = closers;
  assert.equal(kind, 'hold');
  for (const text of [`#${card}`, provider, 'usage limit', world.dispatched(role).at(-1).dispatch]) assert.ok(reason.includes(text), `the reason names ${text}: ${reason}`);
  assert.ok(resets === undefined ? UNKNOWN.test(reason) : reason.includes(resets), reason);
  assert.doesNotMatch(reason, TWO_ATTEMPTS);
}

// The break: a limit a CLI reports is lost between its output and L3, or its reset time is.
// proves R-FAIL-9, R-SCHED-174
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

/** A judge world whose reviewer runs on Codex, its session printing `print` and exiting 1. */
function codexJudged(print) {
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
  return limitWorld({ roles, judgeDirectory, codexSession: { print, exit: 1 } });
}

// The break: only Claude Code's limit is recognised, or the closer names the wrong provider.
// proves R-FAIL-9
test('a judge on Codex whose turn failed at a usage limit closes admission, naming Codex', SETTLES_WITHIN, async () => {
  const world = codexJudged(CODEX_REFUSED);
  await world.pull();
  closedAtLimit(world, { role: 'reviewer', provider: 'codex' });
  assert.deepEqual(world.failures(), []);
});

// The break: a message that is no string is turned into one, and closes the board.
// proves R-FAIL-9
test('a judge on Codex whose failed turn holds the words in a message that is no string closes no admission, and counts as failed', SETTLES_WITHIN, async () => {
  const world = codexJudged(turnFailed(['hit your usage limit']));
  await world.pull();
  assert.equal(world.admission().state, 'open');
  assert.equal(world.failures().length, 1);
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
test('the status issue a usage limit opens names the card, the provider and the reset time or that it is not known, and never that two attempts failed', SETTLES_WITHIN, async (t) => {
  for (const [name, print, resets] of [['a reset time', REFUSED, new RegExp(RESETS)], ['no reset time', UNDATED, UNKNOWN]]) await t.test(name, async () => {
    const world = limitWorld();
    world.agent.plan(7, 'reviewer', { print, exit: 1 });
    await world.pull();
    const [opened, ...more] = world.statusIssues();
    assert.ok(opened !== undefined && more.length === 0, 'one status issue is opened');
    const { dispatch: id } = world.dispatched('reviewer')[0];
    for (const fact of ['#7', 'claude', id]) assert.ok(opened.body.includes(fact), `the issue names ${fact}: ${opened.body}`);
    assert.match(opened.body, resets);
    for (const said of [opened.body, ...world.reasons()]) assert.doesNotMatch(said, TWO_ATTEMPTS);
  });
});

// The break: a notice made at a later trigger, with L2's answer gone, no longer says what closed
// admission, or no longer says when Rigger admits cards again.
// proves R-FAIL-9, R-SCHED-177
test('where the status issue could not be opened at the usage limit, the next invocation opens one naming the card, the provider and the reset time, as when Rigger admits cards again', SETTLES_WITHIN, async () => {
  const refuse = { openIssue: 'the forge refuses openIssue' };
  const world = limitWorld({ refuse });
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  assert.equal((await world.pull()).status, 'rejected');
  delete refuse.openIssue;
  assert.equal((await world.pull()).status, 'fulfilled');
  const [opened] = world.statusIssues();
  for (const text of ['#7', 'claude', RESETS]) assert.ok(opened.body.includes(text), `the issue names ${text}: ${opened.body}`);
  assert.match(opened.body, new RegExp(`admits cards again at ${RESETS.replace(/\./g, '\\.')}`));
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
  const [opened, ...more] = world.statusIssues();
  assert.equal(more.length, 0, 'one status issue is open');
  assert.equal(opened.comments.length, 1);
  for (const card of ['#7', '#8']) assert.equal([opened.body, opened.comments[0]].filter((said) => said.includes(card)).length, 1, `${card} is told of once`);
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

/** A judge world whose card owes a verdict to each of `judges`, and to the owner; `options` are `limitWorld`'s. */
const panelWorld = (judges, options = {}) => limitWorld({ ...options, kinds: { change: { ...ONE_JUDGE.change, judges: [...judges, 'owner'] } } });

/** Waits for the notice of card 7's hold to be made, then removes its closer as the owner's `rigger resume` does. */
async function resumed(world) {
  await waitFor(() => (world.admission().closers ?? []).some(({ issue }) => issue !== undefined));
  await moduleOver(world.directory).resume();
  assert.equal(world.admission().state, 'open');
}

// The break: a hold the owner's `resume` has lifted still counts as the card's, so a limit met after
// it in the same claim closes nothing and the next pull dispatches into it.
// proves R-FAIL-9
test('a usage limit met after a resume in the same claim closes admission again', SETTLES_WITHIN, async (t) => {
  await t.test('judges of one panel, two of them stopped after the resume, which link one closer', async () => {
    const roles = ['reviewer', 'architect', 'pm'];
    const world = panelWorld(roles);
    for (const role of roles) world.agent.plan(7, role, { print: REFUSED, exit: 1, hold: true });
    const pulling = world.pull();
    await waitFor(() => roles.every((role) => world.agent.held(7, role)));
    world.agent.release(7, 'reviewer');
    await resumed(world);
    for (const role of ['architect', 'pm']) world.agent.release(7, role);
    await pulling;
    assert.equal(world.admission().state, 'closed');
    assert.equal(namesIn(world.directory).length, 1);
    assert.deepEqual(world.failures(), []);
  });
  await t.test('a maker, and then the role its escalation goes to', async () => {
    const world = limitWorld({ column: 'ready' });
    world.agent.plan(7, 'engineer', { print: REFUSED, exit: 1, hold: true });
    world.agent.plan(7, 'pm', { print: REFUSED, exit: 1, hold: true });
    const pulling = world.pull();
    await waitFor(() => world.agent.held(7, 'engineer'));
    world.repository.postIssueComment(7, noteFrom(world.dispatched('engineer')[0].dispatch));
    world.agent.release(7, 'engineer');
    await waitFor(() => world.agent.held(7, 'pm'));
    await resumed(world);
    world.agent.release(7, 'pm');
    await pulling;
    closedAtLimit(world, { role: 'pm', resets: RESETS });
  });
  await t.test('a judge, and then another whose dispatch fails twice in its environment', async () => {
    const { world, gate } = environmentFailingPanel();
    world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
    const pulling = world.pull();
    await resumed(world);
    gate.resolve();
    const ending = await pulling;
    assert.equal(world.admission().state, 'closed', `the pull ${ending.status}`);
    assert.doesNotMatch(world.reasons()[0], /usage limit/);
  });
  // The break: a card's hold after two failures is answered by its limit's closer, so the limit's
  // reset lifts both (R-FAIL-8; R-SCHED-176, a usage limit and a hold after two failures).
  await t.test('a judge stopped at a limit with a reset time, and then another whose dispatch fails twice in its environment, keep both holds past the reset', async () => {
    const { world, gate } = environmentFailingPanel();
    world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
    const pulling = world.pull();
    await waitFor(() => (world.admission().closers ?? []).some(({ issue }) => issue !== undefined));
    gate.resolve();
    await pulling;
    assert.equal(world.reasons().length, 2, world.reasons().join('\n'));
    await world.clock.advance(Date.parse(RESETS));
    await world.pull();
    assert.equal(world.admission().state, 'closed');
    assert.equal(world.reasons().length, 1);
    assert.doesNotMatch(world.reasons()[0], /usage limit/);
    assert.equal(openStatus(world).length, 1, 'the status issue stays open');
  });
});

/**
 * A panel of `reviewer` and `architect` on card 7 whose architect's agent file on the main line is a
 * link to itself, so the architect never starts, on either dispatch, each made once `gate` resolves.
 */
function environmentFailingPanel() {
  const roles = { ...ON_CLAUDE, architect: { ...ON_CLAUDE.architect, provider: 'codex' } };
  const gate = Promise.withResolvers();
  let file;
  const making = makingJudgeDirectories(temporaryDirectory('rigger-usage-limit-panel-'));
  const world = panelWorld(['reviewer', 'architect'], { roles, codexSession: { exit: 0 }, judgeDirectory: async (...asked) => {
    if (!asked.includes('architect')) return making(...asked);
    // The second dispatch's directory is made at the first's path, whose link would refuse it.
    if (file !== undefined) rmSync(file);
    const made = await making(...asked);
    file = join(made.main, roles.architect.agent);
    rmSync(file);
    symlinkSync(file, file);
    await gate.promise;
    return made;
  } });
  return { world, gate };
}

const isHold = (name) => name.startsWith('hold-');

/** Has `node:fs`'s `name` act as `act(real, ...args)` until the test ends. */
function faulted(t, name, act) {
  const real = nodeFs[name];
  nodeFs[name] = (...args) => act(real, ...args);
  syncBuiltinESMExports();
  t.after(() => { nodeFs[name] = real; syncBuiltinESMExports(); });
}

const broken = () => Object.assign(new Error('EIO'), { code: 'EIO' });
/** A fault in the link that gives a hold its closer: refused, or made and answered as a failure. */
const linking = (made) => ['linkSync', (link, from, to) => {
  if (!/hold-[^/]*\.json$/.test(to)) return link(from, to);
  if (made) link(from, to);
  throw broken();
}];
/** A fault in the removal of a closer's temporary file. */
const keepingTemporary = ['unlinkSync', (unlink, path) => {
  if (/\.tmp-[^/]*$/.test(path)) throw broken();
  return unlink(path);
}];

/**
 * Card 7's maker stopped at a usage limit in a pull whose hold meets the faults given over
 * admission's directory: `before` as the maker ends, `refused` as the sink refuses the close's
 * event, and `fault` in the file system's own answer. Answers the `world`, how the pull ended, what
 * it reported, each failure's message on a line, and the closers the disk holds.
 */
async function closedThrough(t, { before = () => {}, refused, fault }) {
  let at;
  const world = limitWorld({ column: 'ready', refuseEvent: ({ event }) => {
    if (event !== 'admission.close' || refused === undefined) return false;
    refused(at);
    // Only `EIO`, so that the event's name in a report is Rigger's own.
    throw broken();
  } });
  at = join(world.directory, 'admission');
  mkdirSync(at, { recursive: true });
  t.after(() => chmodSync(at, 0o700));
  if (fault !== undefined) faulted(t, ...fault);
  world.agent.plan(7, 'engineer', { print: REFUSED, exit: 1, hold: true });
  const pulling = world.pull();
  await waitFor(() => world.agent.held(7, 'engineer'));
  before(at);
  world.agent.release(7, 'engineer');
  const ending = await pulling;
  chmodSync(at, 0o700);
  const holds = lstatSync(at).isDirectory() ? readdirSync(at).filter(isHold) : [];
  return { world, ending, holds, said: (ending.reason?.errors ?? []).map(({ message }) => message).join('\n') };
}

/** Each way a closer is saved though a step of its close failed, and whether its event was refused. */
const SAVED = [
  ['its event is refused', { refused: () => {} }],
  ['its event is refused and its temporary file is left', { refused: () => {}, fault: keepingTemporary }],
  ['its link is made though the call failed, and its event is refused', { refused: () => {}, fault: linking(true) }],
  ['its link is made though the call failed', { fault: linking(true) }],
  ['its temporary file is left', { fault: keepingTemporary }],
];

// The break: a closer that holds admission closed is reported as not saved, its refused event goes
// unnamed, or the owner's notice and the card's settle stop with it.
// proves R-RECORD-9
test('where a usage limit\'s closer is saved and a step after it fails, admission stays closed, the status issue is opened, the card is settled, and the pull names what went unrecorded and never says the closer was not saved', SETTLES_WITHIN, async (t) => {
  for (const [name, faults] of SAVED) await t.test(name, async (t) => {
    const { world, ending, holds, said } = await closedThrough(t, faults);

    assert.equal(holds.length, 1);
    closedAtLimit(world, { role: 'engineer', resets: RESETS });
    assert.equal(world.statusIssues().length, 1);
    assert.ok(world.statusIssues()[0].body.includes(RESETS));
    const reached = faults.refused === undefined ? ending.value : ending.reason.reached;
    assert.equal(reached[0].settled.status, 'fulfilled', 'the settle went on');
    assert.equal(/admission\.close/.test(said), faults.refused !== undefined, `the refused event is named, and no other: ${said}`);
    assert.doesNotMatch(said, /not saved|unsaved|cannot close/i);
  });
});

/** Each way a closer is not saved. */
const NOT_SAVED = [
  ['the directory takes no file', { before: (at) => chmodSync(at, 0o500) }],
  ['the directory cannot be listed', { before: (at) => chmodSync(at, 0o000) }],
  ['the directory is a file', { before: (at) => { rmSync(at, { recursive: true }); writeFileSync(at, ''); } }],
  ['the link is refused', { fault: linking(false) }],
];

// The break: a closer that could not be saved ends the settle, or nobody hears of it.
// proves R-FAIL-9
test('however the closer of a usage limit fails to be saved, the card is still settled and the pull reports that it was not', SETTLES_WITHIN, async (t) => {
  for (const [name, faults] of NOT_SAVED) await t.test(name, async (t) => {
    const { world, ending, holds, said } = await closedThrough(t, faults);

    assert.equal(ending.status, 'rejected');
    assert.deepEqual(holds, []);
    assert.match(said, /#7[^]*not saved/);
    assert.deepEqual(world.statusIssues(), []);
    assert.equal(ending.reason.reached[0].settled.status, 'fulfilled', 'the settle went on');
  });
});

// The break: a run a clock trigger keeps up takes the refused event for a closer it could not save, and ends.
// proves R-RECORD-9
test('a run a clock trigger keeps up polls on where a usage limit\'s closer is saved and its event refused, and pulls again once admission reopens', SETTLES_WITHIN, async (t) => {
  const world = limitWorld({ clockTriggers: QUIET, refuseEvent: ({ event }) => event === 'admission.close' });
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  const { running, stop } = keptUp({ loop: world.loop() });
  t.after(() => stop().catch(() => {}));
  let ended = false;
  running.catch(() => {}).then(() => { ended = true; });

  await waitFor(() => ended || (recorded(world, 'L3', 'slot.release').length === 1 && world.clock.pending() > 0));
  assert.equal(ended, false, 'the run goes on past the refused event');
  assert.equal(world.admission().state, 'closed');
  assert.equal(world.statusIssues().length, 1);
  removeClosers(world.directory);
  await waitFor(async () => {
    await world.clock.advance(world.clock.now() + POLL);
    return ended || world.dispatched('reviewer').length === 2;
  });
  assert.equal(ended, false, 'the run polls again');
});

/** What each `node:fs` call the close and its notice make is handed first: a path, or a descriptor of one. */
const CALLS = ['openSync', 'writeFileSync', 'closeSync', 'linkSync', 'fstatSync', 'readFileSync', 'unlinkSync', 'lstatSync', 'readdirSync', 'renameSync', 'appendFileSync'];

/**
 * Watches each step the first hold's close and its notice take in `admission`, from the making of
 * the temporary file on, as `call on what`: the temporary file, the closer, the directory or the
 * event. `faults` maps a step to how it fails: `once`, `always`, or `made`, which takes effect and
 * still fails. `resume` names the step before which every closer is removed, as the owner's
 * `rigger resume` does; `stray` is then made there, an entry that is no closer. Answers the steps
 * taken, in order.
 */
function closeSteps(t, { faults = {}, resume, stray, at }) {
  const taken = [];
  const paths = new Map();
  const failed = new Set();
  const real = Object.fromEntries(CALLS.map((name) => [name, nodeFs[name]]));
  const on = (name, path, rest) => {
    if (path === at) return 'directory';
    if (name === 'appendFileSync') return /"event":"admission\.close"/.test(rest[0]) ? 'event' : undefined;
    if (typeof path !== 'string' || dirname(path) !== at) return undefined;
    return isHold(path.slice(at.length + 1)) ? 'closer' : 'temporary';
  };
  for (const name of CALLS) faulted(t, name, (_, given, ...rest) => {
    const path = paths.get(given) ?? given;
    const act = () => {
      const answer = real[name](given, ...rest);
      if (name === 'openSync') paths.set(answer, given);
      if (name === 'closeSync') paths.delete(given);
      return answer;
    };
    const what = on(name, path, rest);
    const step = `${name} ${what}`;
    if (what === undefined || (taken.length === 0 && step !== 'openSync temporary')) return act();
    if (step === resume && !taken.includes(step)) {
      real.readdirSync(at).filter(isHold).forEach((each) => real.unlinkSync(join(at, each)));
      if (stray !== undefined) real.closeSync(real.openSync(join(at, stray), 'w'));
    }
    taken.push(step);
    const how = faults[step];
    if (how === undefined || (how !== 'always' && failed.has(step))) return act();
    failed.add(step);
    if (how === 'made' || name === 'closeSync') act();
    throw broken();
  });
  return taken;
}

/** The directory's listing as the disk gives it, whatever fault a test has injected. */
const LISTING = nodeFs.readdirSync;

/**
 * `verb`, `rigger once` or a `rigger run` its clock trigger keeps up, over a consumer whose one
 * Ready card's maker stops at a usage limit, its close meeting what `closeSteps` is handed. `files`
 * are committed beside the config. Answers
 * what the command printed, whether a run went on, the steps taken, the holds left on disk, how many
 * status issues the forge holds, and `again`, the next invocation.
 */
async function commanded(t, verb, { files = {}, ...met }) {
  const root = temporaryDirectory('rigger-usage-limit-verb-');
  const settings = { ...consumerConfig(1), clock: { poll: POLL, triggers: QUIET } };
  const consumer = withOrigin(repositoryAt(join(root, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n`, ...agentFiles(settings), ...files }), join(root, 'origin.git'));
  const fake = forgeAt(temporaryDirectory('rigger-usage-limit-gh-'), { repo: REPO, project: PROJECT, board: { columns: CONSUMER_COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] } });
  const clock = manualClock(undefined, { onPause: async () => {} });
  const { options } = verbWorld(consumer, fake, clock, { 10: { engineer: { print: REFUSED, exit: 1 } } });
  const state = join(realpathSync(consumer), '.rigger');
  const at = join(state, 'admission');
  const holds = () => LISTING(at).filter(isHold);
  const taken = closeSteps(t, { ...met, at });
  const written = [];
  const stop = new AbortController();
  let ended = false;
  const running = verb({ ...options, write: (text) => written.push(text), stop: stop.signal });
  running.then(() => { ended = true; }, () => { ended = true; });
  if (verb === runVerb) await waitFor(() => ended || (clock.pending() > 0 && readEvents(state).some(({ event }) => event === 'slot.release')));
  const goesOn = verb === runVerb && !ended;
  stop.abort();
  const { text, code } = await running;
  const issues = () => (JSON.parse(readFileSync(fake.statePath, 'utf8')).repository?.issues ?? []).filter(({ title }) => title === 'Rigger closed admission').length;
  const again = async () => ({ said: (await verb(options)).text, issues: issues() });
  return { said: [...written, text].join('\n'), code, goesOn, taken, holds: holds(), issues: issues(), again };
}

/** Says a closer was not saved, says nobody can tell, and says a hold closes admission now. */
const UNSAVED = /not saved|unsaved/i;
const UNTOLD = /cannot be told/i;
const CLOSED_NOW = /admission is closed by hold/;

const [LINK, REFUSED_EVENT] = ['linkSync temporary', { 'appendFileSync event': 'once' }];
/** Each step from the removal of the temporary file to the notice's rename, in the order they are taken. */
const AFTER_LINK = ['unlinkSync temporary', 'appendFileSync event', 'lstatSync directory', 'readdirSync directory', 'openSync closer', 'renameSync closer'];

/**
 * Runs both commands over each of `rows`, what the close and its notice meet, and checks what the
 * disk then shows, what the command says and what it does: whether a closer is there, how many
 * status issues were opened, whether a run goes on, and the words it must and must never print.
 */
async function eachRow(t, { rows, holds, issues, goesOn, says = [], never }) {
  for (const { faults, resume } of rows) for (const [name, verb] of [['once', onceVerb], ['run', runVerb]]) await t.test(`rigger ${name}: ${JSON.stringify({ faults, resume })}`, async (t) => {
    const ran = await commanded(t, verb, { faults, resume });

    for (const step of [...Object.keys(faults), ...(resume === undefined ? [] : [resume])]) assert.ok(ran.taken.includes(step), `the close met ${step}: ${ran.taken}`);
    const expected = (value) => (typeof value === 'function' ? value(faults, verb) : value);
    assert.deepEqual({ holds: ran.holds.length, issues: ran.issues, goesOn: ran.goesOn }, { holds: expected(holds), issues: expected(issues), goesOn: goesOn && verb === runVerb }, ran.said);
    for (const said of says) assert.match(ran.said, said);
    for (const said of never) assert.doesNotMatch(ran.said, said);
    // A closer is presented as closing admission only where a read found it, as its notice did.
    if (ran.issues === 0) assert.doesNotMatch(ran.said, CLOSED_NOW);
    else if (verb === runVerb) assert.match(ran.said, CLOSED_NOW);
    assert.equal(/admission\.close/.test(ran.said), 'appendFileSync event' in faults, `the refused event is named, and no other: ${ran.said}`);
    assert.match(ran.said, /claimed #10[^\n]*exited 1/, 'the settle went on');
    assert.equal(ran.code, 1);
  });
}

// The break: a standing closer is denied, its refused event goes unnamed, or a run ends for it.
// proves R-RECORD-9
test('whatever call fails, a usage limit\'s closer that is there is saved: its notice is made, a refused event is named, and a run goes on', SETTLES_WITHIN, (t) => eachRow(t, {
  rows: [{}, { [LINK]: 'made' }, { 'unlinkSync temporary': 'once' }, { 'unlinkSync temporary': 'made' }, REFUSED_EVENT, { 'appendFileSync event': 'made' }, { [LINK]: 'made', ...REFUSED_EVENT }, { [LINK]: 'made', 'unlinkSync temporary': 'once', ...REFUSED_EVENT }].map((faults) => ({ faults })),
  holds: 1, issues: 1, goesOn: true, never: [UNSAVED, UNTOLD],
}));

// The break: a closer that was not saved is said to stand, or nobody hears of it.
// proves R-RECORD-9
test('a usage limit\'s closer that was never made is reported as not saved, and a run ends', SETTLES_WITHIN, (t) => eachRow(t, {
  rows: [...['openSync', 'writeFileSync', 'closeSync'].flatMap((call) => ['once', 'made'].map((how) => ({ faults: { [`${call} temporary`]: how } }))), { faults: { [LINK]: 'once' } }],
  holds: 0, issues: 0, goesOn: false, says: [UNSAVED], never: [UNTOLD, CLOSED_NOW],
}));

// The break: a closer the owner's `resume` removed is presented as closing admission, or its lost event unsaid.
// proves R-RECORD-9
test('a usage limit\'s closer a resume removed, at any step after its link, is said neither to close admission nor to be unsaved, and a run goes on', SETTLES_WITHIN, (t) => eachRow(t, {
  rows: AFTER_LINK.flatMap((resume) => [{}, REFUSED_EVENT].map((faults) => ({ resume, faults }))),
  holds: 0, issues: 0, goesOn: true, never: [UNSAVED, UNTOLD, CLOSED_NOW],
}));

// The break: a failed check is taken for proof, so a guess is stated as what the disk holds.
// proves R-RECORD-9
test('where a usage limit\'s closer cannot be read after its link failed, neither saved nor not saved is claimed, and a run ends', SETTLES_WITHIN, (t) => eachRow(t, {
  rows: [{ [LINK]: 'once', 'openSync closer': 'once' }, { [LINK]: 'made', 'openSync closer': 'always' }, ...['openSync', 'fstatSync', 'readFileSync', 'closeSync'].map((call) => ({ [LINK]: 'made', [`${call} closer`]: 'once' }))].map((faults) => ({ faults })),
  holds: ({ [LINK]: how }) => (how === 'made' ? 1 : 0), issues: 0, goesOn: false, says: [UNTOLD], never: [UNSAVED, CLOSED_NOW],
}));

// The break: a closer nobody could read again is presented as standing, or its missing notice goes unsaid.
// proves R-RECORD-9
test('where a usage limit\'s closer is made and cannot be read again for its notice, the command says so, and a run goes on', SETTLES_WITHIN, (t) => eachRow(t, {
  rows: ['lstatSync directory', 'readdirSync directory', 'openSync closer', 'readFileSync closer'].flatMap((step) => ['once', 'always'].map((how) => ({ faults: { [step]: how } }))),
  // A run's next pull reads admission again, and makes the notice where that read answers.
  holds: 1, issues: (faults, verb) => (verb === runVerb && !Object.values(faults).includes('always') ? 1 : 0), goesOn: true, says: [UNTOLD], never: [UNSAVED],
}));

// The break: a closer handed on after its notice found it gone is printed as closing admission.
test('a hold after two failures is printed as closing admission while its closer is there, and not once a resume has removed it', SETTLES_WITHIN, async (t) => {
  // A maker whose settings file its adapter cannot read never starts, on either attempt. Only `once`
  // shows this: a run pulls the card again once admission reopens, and holds it with a closer that stands.
  const files = { '.claude/settings.json': 'not json' };
  for (const resume of [undefined, 'appendFileSync event', 'lstatSync directory', 'renameSync closer']) await t.test(`removed before ${resume}`, async (t) => {
    const ran = await commanded(t, onceVerb, { files, resume, faults: REFUSED_EVENT });
    assert.equal(ran.holds.length, resume === undefined ? 1 : 0);
    assert.match(ran.said, /held after 2 attempts/);
    assert.match(ran.said, /admission\.close/);
    assert.equal(CLOSED_NOW.test(ran.said), resume === undefined, ran.said);
  });
});

// The break: a closer nobody could tell of is lost for good, though it stood all along.
// proves R-RECORD-9
test('a closer that could not be read after its link failed is found by the next invocation, which claims no card and makes its notice', SETTLES_WITHIN, async (t) => {
  const ran = await commanded(t, onceVerb, { faults: { [LINK]: 'made', 'openSync closer': 'once' } });
  assert.match(ran.said, UNTOLD);
  const { said, issues } = await ran.again();
  assert.match(said, CLOSED_NOW);
  assert.doesNotMatch(said, /claimed/);
  assert.equal(issues, 1);
});

// The break: a closer its notice could not read is forgotten, so the card's next limit links a second.
// proves R-FAIL-9
test('a second limit in one claim links no second closer beside one that stands, though the first notice could not read it', SETTLES_WITHIN, async (t) => {
  const roles = ['reviewer', 'architect'];
  const world = panelWorld(roles);
  for (const role of roles) world.agent.plan(7, role, { print: REFUSED, exit: 1, hold: true });
  let unread = 0;
  faulted(t, 'readdirSync', (list, path, ...rest) => {
    if (String(path).endsWith('/admission') && list(path).some(isHold) && unread++ === 0) throw broken();
    return list(path, ...rest);
  });
  const pulling = world.pull();
  await waitFor(() => roles.every((role) => world.agent.held(7, role)));
  world.agent.release(7, 'reviewer');
  await waitFor(() => unread > 0);
  world.agent.release(7, 'architect');
  await pulling;
  assert.equal(namesIn(world.directory).length, 1);
});

// The break: a card's second limit tries a close its first showed cannot be made, or closes through a
// record nobody can read. Either may leave admission open, which card #2005 states as a limit.
// proves R-FAIL-9
test('a second limit in one claim makes no close where the first could not be saved, or where admission cannot be read', SETTLES_WITHIN, async (t) => {
  const roles = ['reviewer', 'architect'];
  const limitedInTurn = async (between) => {
    const world = panelWorld(roles);
    for (const role of roles) world.agent.plan(7, role, { print: REFUSED, exit: 1, hold: true });
    const pulling = world.pull();
    await waitFor(() => roles.every((role) => world.agent.held(7, role)));
    world.agent.release(7, 'reviewer');
    await between(world);
    world.agent.release(7, 'architect');
    return { world, ending: await pulling };
  };
  await t.test('the first close failed', async (t) => {
    let links = 0;
    faulted(t, 'linkSync', () => { links += 1; throw broken(); });
    const { ending } = await limitedInTurn(() => waitFor(() => links > 0));
    assert.equal(links, 1);
    assert.equal(ending.reason.errors.filter(({ message }) => UNSAVED.test(message)).length, 1);
  });
  await t.test('admission cannot be read', async () => {
    const { world } = await limitedInTurn(async (world) => {
      await resumed(world);
      seed(world.directory, 'stray', '');
    });
    assert.deepEqual(namesIn(world.directory), ['stray']);
  });
});

// The break: a second closer's failed notice replaces the first's in what the pull reports.
// proves R-FAIL-9
test('where a limit closes admission again in one claim, the pull reports what failed of each closer', SETTLES_WITHIN, async () => {
  const roles = ['reviewer', 'architect'];
  const world = panelWorld(roles, { refuseEvent: ({ event }) => { if (event === 'admission.close') throw broken(); return false; } });
  for (const role of roles) world.agent.plan(7, role, { print: REFUSED, exit: 1, hold: true });
  const pulling = world.pull();
  await waitFor(() => roles.every((role) => world.agent.held(7, role)));
  world.agent.release(7, 'reviewer');
  await resumed(world);
  world.agent.release(7, 'architect');
  const ending = await pulling;
  assert.equal(ending.status, 'rejected');
  const said = ending.reason.errors.flatMap((each) => each.errors ?? [each]).map(({ message }) => message);
  assert.equal(said.filter((each) => /admission\.close/.test(each)).length, 2, said.join('\n'));
});

// The break: an entry that is not this closer's puts a closer shown to be gone in doubt.
// proves R-RECORD-9
test('a closer removed before its notice is not said to be in doubt because another entry cannot be read', SETTLES_WITHIN, async (t) => {
  for (const [name, verb] of [['once', onceVerb], ['run', runVerb]]) await t.test(`rigger ${name}`, async (t) => {
    const ran = await commanded(t, verb, { resume: 'lstatSync directory', stray: 'stray' });
    assert.deepEqual(ran.holds, []);
    for (const said of [UNSAVED, /whether hold \w+ still closes/, /the notice for hold/, CLOSED_NOW]) assert.doesNotMatch(ran.said, said);
  });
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
    // Each field either adapter reads, holding the right words or number in the wrong type.
    ...[['rejected'], { rejected: true }, true, null].map((status) => [claude, usageEvent({ status, resetsAt: RESETS_AT }), undefined]),
    ...['rejected', ['rejected']].map((info) => [claude, usageEvent(info), undefined]),
    ...[String(RESETS_AT), [RESETS_AT], { at: RESETS_AT }, true, null, 0, -1].map((resetsAt) => [claude, usageEvent({ status: 'rejected', resetsAt }), {}]),
    [claude, `${JSON.stringify({ type: ['rate_limit_event'], rate_limit_info: { status: 'rejected' } })}\n`, undefined],
    ...[['hit your usage limit'], { text: 'hit your usage limit' }, 7, true, null].map((message) => [codex, turnFailed(message), undefined]),
    ...['hit your usage limit', ['hit your usage limit'], null].map((error) => [codex, `${JSON.stringify({ type: 'turn.failed', error })}\n`, undefined]),
    [codex, `${JSON.stringify({ type: ['turn.failed'], error: { message: 'hit your usage limit' } })}\n`, undefined],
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

/** An hour, the first wait for a trial after a usage limit with no reset time, in milliseconds. */
const HOUR = 3_600_000;
/** How long, on the host's clock, a wait for a trial's dispatch goes on before the test reads what happened. */
const ADMITTED_WITHIN = 20_000;

/** Each status issue of `world` that is still open. */
const openStatus = (world) => world.statusIssues().filter(({ state }) => (state ?? 'open') === 'open');

/** The `pull` events `world` recorded for card `card`. */
const pulled = (world, card = 7) => recorded(world, 'L3', 'pull').filter((each) => each.card === card);

/**
 * A limit world whose board reads a status issue's state from its own forge, as L0's
 * `readIssueState` answers it (`src/substrate/forge/read.mjs`): `open` or `closed`, or `none` for an
 * issue the forge does not hold, so each later trigger follows the notices its holds left.
 */
function followingWorld(options) {
  const world = limitWorld(options);
  world.handed.board.readIssueState = async (number) => ({ state: world.issues.issues.find((issue) => issue.number === number)?.state ?? (world.issues.issues.some((issue) => issue.number === number) ? 'open' : 'none') });
  return world;
}

/** Card 7's judge stopped at a usage limit with no reset time, in one pull of its own, leaving its closer and status issue. */
async function limitedUndated(world) {
  world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1 });
  await world.pull();
  assert.equal(world.admission().state, 'closed');
  assert.equal(openStatus(world).length, 1);
}

// The break: a limit with no reset time is never tried, is tried before its hour, or a trial's
// dispatch that meets no limit leaves admission closed or the status issue open.
// proves R-SCHED-176, R-SCHED-178, R-SCHED-180
test('an hour after a limit with no reset time, one trial card is admitted, and its dispatch meeting no limit reopens admission and closes the status issue', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await limitedUndated(world);
  world.agent.plan(7, 'reviewer', { exit: 0 });

  await world.clock.advance(world.clock.now() + HOUR - 1);
  await world.pull();
  assert.equal(world.dispatched('reviewer').length, 1, 'no trial before the hour');

  await world.clock.advance(world.clock.now() + 1);
  const ending = await world.pull();

  assert.equal(world.dispatched('reviewer').length, 2, 'the trial card was dispatched');
  assert.equal(pulled(world).at(-1).trial, true, 'its pull event names it a trial');
  assert.equal(world.admission().state, 'open', ending.reason?.stack);
  assert.deepEqual(openStatus(world), []);
  assert.match(world.statusIssues()[0].comments.at(-1), /reset/);
  const opened = recorded(world, 'L3', 'admission.open');
  assert.deepEqual(opened.map(({ by }) => by), ['reset']);
});

/** An instant as the CLI's reset time is recorded, `ms` milliseconds from the epoch. */
const iso = (ms) => new Date(ms).toISOString();

/**
 * Writes the closer `name` into `world`'s admission, as a close linked it at `time`: a usage limit's
 * where `limit` is given, `{ provider, resetsAt, trial }`, and otherwise a hold after two failures,
 * or, for an `owner-` name, the owner's `rigger pause`.
 */
const closedBy = (world, name, time, limit) => seed(world.directory, name, JSON.stringify({ reason: limit === undefined ? 'held by hand' : 'a usage limit', time, run: 'r-earlier', ...(limit && { limit }) }));

/** Opens a status issue on `world`'s forge, as an earlier hold's notice opened it. */
const statusOpen = (world) => world.issues.issues.push({ number: 99, title: 'Rigger closed admission', body: 'Rigger closed admission: a usage limit.\n\nHold: `old`\n', labels: ['rigger:status'], comments: [] });

/**
 * The rows of `### R-SCHED-176 — Admission after a usage limit` one pull of card 7's judge answers,
 * from the closers it is given at the pull's time, `now`: each closer `[name, linked before now,
 * limit]`; what the judge's dispatch does; and what the pull leaves: whether admission is open, the
 * closers left, how many dispatches were made, whether the status issue is still open, and each
 * opening's cause.
 */
const PULL_ROWS = {
  'one usage limit, with a reset time, at that time': { closers: [['hold-a.json', HOUR, { provider: 'claude', resetsAt: 0 }]], left: [], dispatched: 1, issue: false, by: ['reset'] },
  'one usage limit, with a reset time, before that time': { closers: [['hold-a.json', HOUR, { provider: 'claude', resetsAt: 1 }]], left: ['hold-a.json'], dispatched: 0, issue: true, by: [] },
  'one usage limit, with no reset time, an hour after its close': { closers: [['hold-a.json', HOUR, { provider: 'claude' }]], left: [], dispatched: 1, issue: false, by: ['reset'] },
  'one usage limit, with no reset time, short of an hour after its close': { closers: [['hold-a.json', HOUR - 1, { provider: 'claude' }]], left: ['hold-a.json'], dispatched: 0, issue: true, by: [] },
  'one usage limit, and one to four trials refused, at the wait': { closers: [['hold-a.json', 5 * HOUR, { provider: 'claude' }], ['hold-b.json', 4 * HOUR, { provider: 'claude', trial: true }]], left: [], dispatched: 1, issue: false, by: ['reset', 'reset'] },
  'one usage limit, and one to four trials refused, short of the wait': { closers: [['hold-a.json', 5 * HOUR, { provider: 'claude' }], ['hold-b.json', 2 * HOUR - 1, { provider: 'claude', trial: true }]], left: ['hold-a.json', 'hold-b.json'], dispatched: 0, issue: true, by: [] },
  'two usage limits, one with a reset time passed and one with no reset time whose wait has run, the trial dispatched on neither': { closers: [['hold-a.json', HOUR, { provider: 'claude', resetsAt: 0 }], ['hold-b.json', HOUR, { provider: 'codex' }]], left: ['hold-b.json'], dispatched: 1, issue: true, by: ['reset'] },
  'two usage limits, one whose reset time has not passed': { closers: [['hold-a.json', HOUR, { provider: 'claude', resetsAt: 1 }], ['hold-b.json', HOUR, { provider: 'codex' }]], left: ['hold-a.json', 'hold-b.json'], dispatched: 0, issue: true, by: [] },
  'two usage limits, with no reset time, one provider\'s wait not run': { closers: [['hold-a.json', HOUR, { provider: 'claude' }], ['hold-b.json', HOUR - 1, { provider: 'codex' }]], left: ['hold-a.json', 'hold-b.json'], dispatched: 0, issue: true, by: [] },
  'a usage limit, and a hold after two failures': { closers: [['hold-a.json', HOUR, { provider: 'claude', resetsAt: 0 }], ['hold-b.json', HOUR]], left: ['hold-b.json'], dispatched: 0, issue: true, by: ['reset'] },
  'a usage limit, and the owner\'s rigger pause': { closers: [['hold-a.json', HOUR, { provider: 'claude', resetsAt: 0 }], ['owner-b.json', HOUR]], left: ['owner-b.json'], dispatched: 0, issue: true, by: ['reset'] },
  'a usage limit\'s closer linked before Rigger recorded its provider and reset time': { closers: [['hold-a.json', 48 * HOUR]], left: ['hold-a.json'], dispatched: 0, issue: true, by: [] },
};

// The break: a pull reopens admission, or admits a trial, where the row keeps it closed, or keeps it
// closed where the row reopens it, or leaves a closer the row removes.
// proves R-SCHED-176, R-SCHED-177, R-SCHED-178, R-SCHED-181, R-SCHED-174
test('each row of R-SCHED-176 one pull answers removes the closers that have reset, admits a trial card only where one is due, and closes the status issue only once admission reopens', SETTLES_WITHIN, async (t) => {
  for (const [name, row] of Object.entries(PULL_ROWS)) await t.test(name, async () => {
    const world = limitWorld();
    const now = world.clock.now();
    // A reset time of 0 is the pull's own time, which has passed once it is reached; 1 lies just after it.
    for (const [file, before, limit] of row.closers) closedBy(world, file, now - before, limit && { ...limit, ...(limit.resetsAt !== undefined && { resetsAt: iso(now + limit.resetsAt) }) });
    statusOpen(world);
    world.agent.plan(7, 'reviewer', { exit: 0 });

    const ending = await world.pull();

    // A closer's notice may rename it to the status issue it found; its id is what is compared.
    assert.deepEqual(namesIn(world.directory).map((name) => name.replace(/-(?:issue|after)-[0-9]+/, '')), row.left, String(ending.reason?.stack));
    assert.equal(world.dispatched('reviewer').length, row.dispatched, 'the dispatches made');
    assert.equal(openStatus(world).length, row.issue ? 1 : 0, 'the status issue');
    assert.deepEqual(recorded(world, 'L3', 'admission.open').map(({ by }) => by), row.by);
    if (row.dispatched > 0 && row.left.length > 0) assert.equal(pulled(world).at(-1).trial, true, 'a trial card');
  });
});

/** Moves `world`'s clock to `at` and has a fresh invocation pull, answering how many judges it then has dispatched in all. */
async function pullAt(world, at) {
  await world.clock.advance(at);
  const ending = await world.pull();
  assert.equal(ending.status, 'fulfilled', String(ending.reason?.errors?.map((each) => each.stack).join('\n') ?? ending.reason?.stack));
  return world.dispatched('reviewer').length;
}

// The break: the wait does not double for each refused trial, is held only in memory and so lost
// between invocations, never stops at 24 hours, or each refused trial comments on the status issue.
// proves R-SCHED-181, R-SCHED-176, R-SCHED-179
test('across separate invocations, a limit with no reset time is tried at 1, 2, 4, 8, 16, 24 and 24 hours after each refused trial\'s close, commenting only at the first', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await limitedUndated(world);
  let last = world.clock.now();
  for (const wait of [1, 2, 4, 8, 16, 24, 24]) {
    const before = world.dispatched('reviewer').length;
    assert.equal(await pullAt(world, last + wait * HOUR - 1), before, `no trial short of ${wait} h`);
    assert.equal(await pullAt(world, last + wait * HOUR), before + 1, `a trial at ${wait} h`);
    assert.equal(pulled(world).at(-1).trial, true);
    assert.equal(world.admission().state, 'closed', 'the trial met the limit again');
    last = world.clock.now();
  }
  const [issue] = openStatus(world);
  assert.equal(issue.comments.length, 1, `one comment, at the first refused trial: ${JSON.stringify(issue.comments)}`);
  assert.match(issue.comments[0], /trial/);

  // Closing the status issue is the owner's reopening, whatever closers its notices linked silently.
  await world.issues.writes.closeIssue(issue.number);
  world.agent.plan(7, 'reviewer', { exit: 0 });
  const before = world.dispatched('reviewer').length;
  assert.equal(await pullAt(world, last + 1), before + 1);
  assert.equal(world.admission().state, 'open');
  assert.equal(pulled(world).at(-1).trial, undefined, 'an open pull is no trial');
});

// The break: the owner's reopening keeps the doubled wait, so the next limit waits as the last did.
// proves R-SCHED-181, R-SCHED-175
test('after the owner reopens admission, the next limit with no reset time waits an hour again', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await limitedUndated(world);
  await pullAt(world, world.clock.now() + HOUR);
  await pullAt(world, world.clock.now() + 2 * HOUR);
  assert.equal(world.admission().closers.filter(({ limit }) => limit?.trial).length, 2, 'the premise: two refused trials');
  await resumed(world);
  await pullAt(world, world.clock.now() + 1);
  assert.equal(world.admission().state, 'closed', 'the limit met again after the reopening');
  const closed = world.clock.now();
  const before = world.dispatched('reviewer').length;
  assert.equal(await pullAt(world, closed + HOUR), before + 1, 'a trial an hour after it');
});

// The break: a trial's closer takes any close of the status issue for its own, though the owner
// took the status label off first; or a trial's refusal made without a comment misses a close and a
// reopening between two triggers, keeping admission closed after the owner closed the issue.
// proves R-SCHED-175, R-SCHED-176
test('the close of the status issue reopens admission after refused trials only where the issue carried the status label, whether or not it was reopened before the next trigger', SETTLES_WITHIN, async (t) => {
  /** Card 7's limit with no reset time, and `refused` trials it refused, each an hour or more after the last. */
  const refusedTrials = async (refused) => {
    const world = followingWorld();
    await limitedUndated(world);
    for (let at = 0; at < refused; at += 1) await pullAt(world, world.clock.now() + HOUR * 2 ** at);
    assert.equal(world.admission().closers.filter(({ limit }) => limit?.trial).length, refused, 'the premise: the trials were refused');
    return world;
  };
  /** Waits until `pulling` holds card 7's trial dispatch, or ends having admitted none, and asserts the trial runs. */
  const heldTrial = async (world, pulling) => {
    let ended = false;
    pulling.then(() => { ended = true; }, () => { ended = true; });
    await waitFor(() => ended || world.agent.held(7, 'reviewer'), ADMITTED_WITHIN);
    assert.ok(world.agent.held(7, 'reviewer'), 'the premise: a trial is admitted and runs');
    assert.equal(pulled(world).at(-1).trial, true, 'the premise: a trial runs');
  };
  for (const refused of [1, 2]) {
    await t.test(`${refused} refused, the label taken off and then the issue closed`, async () => {
      const world = await refusedTrials(refused);
      const [issue] = openStatus(world);
      const ids = world.admission().closers.map(({ id }) => id);
      await world.issues.writes.removeIssueLabel(issue.number, 'rigger:status');
      await world.issues.writes.closeIssue(issue.number);
      await world.pull();
      assert.equal(world.admission().state, 'closed');
      for (const id of ids) assert.ok(world.admission().closers.some((each) => each.id === id), `closer ${id} stands`);
    });
    await t.test(`${refused} refused, the issue closed and reopened before the next trigger`, async () => {
      const world = await refusedTrials(refused);
      const [issue] = openStatus(world);
      await world.issues.writes.closeIssue(issue.number);
      issue.timeline.push({ kind: 'reopened', actor: 'the-owner', createdAt: issue.timeline.at(-1).createdAt });
      issue.state = 'open';
      world.agent.plan(7, 'reviewer', { exit: 0 });
      await world.pull();
      assert.equal(world.admission().state, 'open');
    });
  }
  for (const refused of [0, 1]) {
    await t.test(`${refused} refused, the issue closed and reopened while the next trial ran, before its limit`, async () => {
      const world = await refusedTrials(refused);
      await world.clock.advance(world.clock.now() + HOUR * 2 ** refused);
      world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1, hold: true });
      const pulling = world.pull();
      await heldTrial(world, pulling);
      const [issue] = openStatus(world);
      await world.issues.writes.closeIssue(issue.number);
      issue.timeline.push({ kind: 'reopened', actor: 'the-owner', createdAt: issue.timeline.at(-1).createdAt });
      issue.state = 'open';
      world.agent.release(7, 'reviewer');
      await pulling;
      const [refusal] = world.admission().closers.filter(({ limit, time }) => limit?.trial && time === world.clock.now());
      assert.ok(refusal !== undefined, 'the premise: the trial met the limit after the close');
      world.agent.plan(7, 'reviewer', { exit: 0 });
      const dispatched = world.dispatched('reviewer').length;
      await world.pull();
      assert.equal(world.admission().state, 'closed', 'the close before the refusal does not reopen admission');
      assert.ok(world.admission().closers.some(({ id }) => id === refusal.id), 'the refusal\'s closer stands');
      assert.equal(world.dispatched('reviewer').length, dispatched, 'no card is dispatched');
      // A close after the refusal is the owner's reopening, whether or not the refusal commented.
      await world.issues.writes.closeIssue(issue.number);
      await world.pull();
      assert.equal(world.admission().state, 'open', 'a later close reopens admission');
    });
  }
  // Closers listed in the order they were refused, so the trigger removes the first trial's closer
  // on the close before it follows the silent refusal linked after it.
  await t.test('2 refused, listed in the order they were refused, the issue closed after the second was linked without a comment', async () => {
    const world = followingWorld();
    const now = world.clock.now();
    const at = '2026-10-01T00:00:00Z';
    world.issues.issues.push({ number: 99, title: 'Rigger closed admission', body: 'Rigger closed admission: a usage limit.\n\nHold: `a`\n', labels: ['rigger:status'], comments: [], timeline: [
      { kind: 'labeled', createdAt: at, actor: 'rigger-bot', label: 'rigger:status' },
      { kind: 'comment', body: 'A trial met the limit again.\n\nHold: `b`\n', createdAt: at, id: 'IC_b', author: 'rigger-bot', permission: 'write', edited: false },
      { kind: 'closed', createdAt: at, actor: 'the-owner' },
      { kind: 'reopened', createdAt: at, actor: 'the-owner' },
    ] });
    closedBy(world, 'hold-a-issue-99.json', now - 4 * HOUR, { provider: 'claude' });
    closedBy(world, 'hold-b-issue-99.json', now - 3 * HOUR, { provider: 'claude', trial: true });
    closedBy(world, 'hold-c-issue-99.json', now - HOUR, { provider: 'claude', trial: true });
    assert.deepEqual(world.admission().closers.map(({ id }) => id), ['a', 'b', 'c'], 'the premise: listed in the order they were refused');
    world.agent.plan(7, 'reviewer', { exit: 0 });
    await world.pull();
    assert.equal(world.admission().state, 'open', 'the close after the silent refusal reopens admission');
    assert.equal(world.dispatched('reviewer').length, 1, 'and a card is dispatched');
  });
  // Each step of the refusal's notice that can fail after the owner's close: its comment, with no
  // refused trial before it, and its read of the issue's timeline, with one.
  for (const [refused, step, read] of [[0, 'its comment', 'postIssueComment'], [1, 'its read of the timeline', 'readIssueTimeline']]) {
    await t.test(`${refused} refused, the issue closed and reopened while the next trial ran, and the refusal's notice failed at ${step}`, async () => {
      const refuse = {};
      const world = followingWorld({ refuse });
      await limitedUndated(world);
      for (let at = 0; at < refused; at += 1) await pullAt(world, world.clock.now() + HOUR * 2 ** at);
      await world.clock.advance(world.clock.now() + HOUR * 2 ** refused);
      world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1, hold: true });
      const pulling = world.pull();
      await heldTrial(world, pulling);
      const [issue] = openStatus(world);
      await world.issues.writes.closeIssue(issue.number);
      issue.timeline.push({ kind: 'reopened', actor: 'the-owner', createdAt: issue.timeline.at(-1).createdAt });
      issue.state = 'open';
      refuse[read] = 'HTTP 502 refusing the notice';
      world.agent.release(7, 'reviewer');
      await pulling;
      delete refuse[read];
      const [refusal] = world.admission().closers.filter(({ limit, time }) => limit?.trial && time === world.clock.now());
      assert.ok(refusal !== undefined, 'the premise: the trial met the limit after the close');
      assert.ok(recorded(world, 'L2', 'notice.failed').some((each) => each.hold === refusal.id && /HTTP 502/.test(each.cause)), 'the premise: the refusal\'s notice failed');
      world.agent.plan(7, 'reviewer', { exit: 0 });
      const dispatched = world.dispatched('reviewer').length;
      await world.pull();
      assert.equal(world.admission().state, 'closed', 'the close before the refusal does not reopen admission');
      assert.ok(world.admission().closers.some(({ id }) => id === refusal.id), 'the refusal\'s closer stands');
      assert.equal(world.dispatched('reviewer').length, dispatched, 'no card is dispatched');
      assert.ok(issue.comments.some((body) => body.includes(refusal.id)), 'the notice owed is made again');
      await world.issues.writes.closeIssue(issue.number);
      await world.pull();
      assert.equal(world.admission().state, 'open', 'a later close reopens admission');
    });
  }
  // A refusal whose timeline read failed is left naming no issue; a trigger that then admits a trial
  // still makes its notice, so the owner's close lifts it with the rest, and a refusal of that notice
  // reaches the caller once, naming the hold.
  for (const retry of ['made', 'refused']) await t.test(`1 refused, the next refusal's read of the timeline refused, and a trial a day later refused again${retry === 'made' ? ' before the owner closed the issue' : ', its notice\'s read of the timeline refused again'}`, async () => {
    const refuse = {};
    const world = followingWorld({ refuse });
    await limitedUndated(world);
    await pullAt(world, world.clock.now() + HOUR);
    await world.clock.advance(world.clock.now() + 2 * HOUR);
    world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1, hold: true });
    const pulling = world.pull();
    await heldTrial(world, pulling);
    refuse.readIssueTimeline = 'HTTP 502 refusing the notice';
    world.agent.release(7, 'reviewer');
    await pulling;
    delete refuse.readIssueTimeline;
    const [refusal] = world.admission().closers.filter(({ limit, time }) => limit?.trial && time === world.clock.now());
    assert.equal(refusal?.issue, undefined, 'the premise: the refusal names no issue');
    await world.clock.advance(world.clock.now() + 24 * HOUR);
    world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1 });
    if (retry === 'refused') {
      // The trigger's follow reads the timeline once for each closer naming the issue; only the reads
      // after those are refused, the retried notice's first among them.
      const from = world.issues.calls.length;
      const attached = world.admission().closers.filter(({ issue }) => issue !== undefined).length;
      const reads = () => world.issues.calls.slice(from).filter(([name]) => name === 'readIssueTimeline').length;
      Object.defineProperty(refuse, 'readIssueTimeline', { configurable: true, enumerable: true, get: () => (reads() > attached ? 'HTTP 502 refusing the retried notice' : undefined) });
      const ending = await world.pull();
      assert.equal(pulled(world).at(-1).trial, true, 'the premise: the trigger admits a trial');
      const step = recorded(world, 'L2', 'notice.failed').filter((each) => each.hold === refusal.id && /retried notice/.test(each.cause));
      assert.equal(step.length, 1, 'the premise: the retried notice is refused, and recorded');
      const said = [ending.reason, ...(ending.reason?.errors ?? [])].map((each) => each?.message ?? '').filter((message) => message.includes(`hold ${refusal.id}`) && /retried notice/.test(message));
      assert.equal(said.length, 1, `the caller is told once: ${ending.status}`);
      assert.ok(said[0].includes(step[0].step), 'naming the step refused');
      return;
    }
    await world.pull();
    assert.equal(pulled(world).at(-1).trial, true, 'the premise: the trigger admits a trial');
    const [issue] = openStatus(world);
    assert.equal(world.admission().closers.find(({ id }) => id === refusal.id)?.issue, String(issue.number), 'the refusal\'s notice is attached to the issue');
    await world.issues.writes.closeIssue(issue.number);
    world.agent.plan(7, 'reviewer', { exit: 0 });
    await world.pull();
    assert.equal(world.admission().state, 'open', 'the owner\'s close reopens admission');
    assert.deepEqual([...new Set(recorded(world, 'L3', 'admission.open').map(({ by }) => by))], ['issue'], 'by the issue\'s close alone');
    assert.equal(pulled(world).at(-1).trial, undefined, 'and the next pull is an ordinary one');
  });
  // The round-3 reviewer's probes on PR #2210: the owner closes and reopens the issue while a trial
  // runs, the trial is refused, and its comment is made or refused; the next limit waits an hour.
  for (const [prior, failed] of [[0, false], [1, false], [1, true]]) await t.test(`probe owner ${prior} prior, comment failed ${failed}`, async () => {
    const { world, refusal } = await reopenedDuringTrial({ refused: prior, ...(failed && { failing: 'postIssueComment' }) });
    assert.equal(world.admission().closers.length, 2 + prior, 'the premise: the refusal stands beside the earlier closers');
    const before = pulled(world).length;
    world.agent.plan(7, 'reviewer', { exit: 0 });
    await world.pull();
    assert.equal(world.admission().state, 'closed', 'the earlier close does not lift the refusal');
    assert.equal(pulled(world).length, before, 'no trial at the next trigger');
    await trialAfter(world, refusal.time);
  });
});

// The break: a limit met by a card admitted before the close doubles the wait, once for each slot.
// proves R-SCHED-181, R-SCHED-176
test('a limit met by the dispatch of a card admitted before the close restarts the wait from its close, and does not double it', SETTLES_WITHIN, async () => {
  const world = followingWorld({ numbers: [7, 8] });
  world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1 });
  world.agent.plan(8, 'reviewer', { print: UNDATED, exit: 1, hold: true });
  const pulling = world.pull();
  await waitFor(() => world.admission().closers?.length === 1 && world.agent.held(8, 'reviewer'), ADMITTED_WITHIN);
  const earlier = world.clock.now();
  // Card 8, admitted before the close, meets the limit a minute after card 7 did.
  await world.clock.advance(earlier + 60_000);
  world.agent.release(8, 'reviewer');
  await pulling;
  const { closers } = world.admission();
  assert.deepEqual(closers.map(({ time }) => time).sort(), [earlier, earlier + 60_000], 'both cards met the limit, at distinct times');
  assert.deepEqual(closers.map(({ limit }) => limit), [{ provider: 'claude' }, { provider: 'claude' }]);
  const before = world.dispatched('reviewer').length;
  assert.equal(await pullAt(world, earlier + HOUR), before, 'no trial an hour after the earlier close');
  assert.equal(await pullAt(world, earlier + 60_000 + HOUR), before + 1, 'one trial card an hour after the latest close, the wait not doubled');
});

// The break: a dispatch of a card admitted before the close, which then meets no limit, is not taken
// as the limit's reset, or one that started before the close is.
// proves R-SCHED-178, R-SCHED-176
test('a dispatch on the limited provider of a card admitted before the close reopens admission where it started after the close and met no limit, and only then', SETTLES_WITHIN, async (t) => {
  for (const [name, linked, reopens] of [['started after the close', -1, true], ['started before the close', 1, false]]) await t.test(name, async () => {
    const world = followingWorld();
    statusOpen(world);
    world.agent.plan(7, 'reviewer', { exit: 0, hold: true });
    const pulling = world.pull();
    await waitFor(() => world.agent.held(7, 'reviewer'));
    // Another card's limit, closed while card 7 was claimed: before its judge started, or after.
    closedBy(world, 'hold-a.json', world.clock.now() + linked, { provider: 'claude' });
    world.agent.release(7, 'reviewer');
    await pulling;
    assert.equal(world.admission().state, reopens ? 'open' : 'closed');
    assert.equal(openStatus(world).length, reopens ? 0 : 1);
  });
});

// The break: a trial's refusal with a reset time doubles its provider's wait, so the trial after
// that reset waits longer than an hour from the limit's close.
// proves R-SCHED-176, R-SCHED-177, R-SCHED-181
test('a trial\'s dispatch that meets a limit with a reset time is governed by that time, and doubles no wait', SETTLES_WITHIN, async (t) => {
  const world = followingWorld();
  // The limit's close, an hour and a half before the reset time the trial's dispatch will meet.
  const resets = Date.parse(RESETS);
  await world.clock.advance(resets - 90 * 60_000);
  await limitedUndated(world);
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  const before = world.dispatched('reviewer').length;
  assert.equal(await pullAt(world, world.clock.now() + HOUR), before + 1, 'the trial');
  assert.deepEqual(world.admission().closers.map(({ limit }) => limit).filter(({ trial }) => trial), [{ provider: 'claude', resetsAt: RESETS, trial: true }]);
  assert.equal(await pullAt(world, resets - 1), before + 1, 'none before the reset time');
  // Doubled, the wait would run two hours from the limit's close, half an hour past the reset time.
  assert.equal(await pullAt(world, resets), before + 2, 'a trial at the reset time, the hour from the limit\'s close having run');
  assert.equal(pulled(world).at(-1).trial, true);
  // The round-3 reviewer's probe on PR #2210: a trial refused with no reset time, then the next refused with one.
  await t.test('probe dated second refusal', async () => {
    const probed = followingWorld();
    await probed.clock.advance(resets - 5 * HOUR);
    await limitedUndated(probed);
    await pullAt(probed, probed.clock.now() + HOUR);
    probed.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
    await pullAt(probed, probed.clock.now() + 2 * HOUR);
    assert.ok(probed.admission().closers.some(({ limit }) => limit.trial && limit.resetsAt === RESETS), 'the premise: the reset time is on the closer');
    await probed.pull();
    assert.ok(statusText(probed).includes(RESETS), 'the status issue names the reset time');
  });
});

// The break: a trial whose card's claim ends with no answer is still held, so admission waits on a
// card that will not answer, or a trial's dispatch on another provider is taken as the answer.
// proves R-SCHED-179, R-SCHED-176
test('a trial whose card ran only a dispatch on another provider ends with no answer, and the next trigger admits a trial card again', SETTLES_WITHIN, async () => {
  const world = codexJudged(turnFailed('the model is busy'));
  world.handed.board.readIssueState = async () => ({ state: 'none' });
  closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude' });
  await world.pull();
  assert.equal(world.dispatched('reviewer').length, 1, 'the trial card');
  assert.equal(world.admission().state, 'closed', 'a Codex dispatch answers nothing for Claude Code\'s limit');
  await world.pull();
  assert.equal(world.dispatched('reviewer').length, 2, 'a trial card again at the next trigger');
  assert.equal(pulled(world).at(-1).trial, true);
  // In one engine, whose admission handle held the trial: the claim's release ends it.
  const same = codexJudged(turnFailed('the model is busy'));
  same.handed.board.readIssueState = async () => ({ state: 'none' });
  closedBy(same, 'hold-a.json', same.clock.now() - HOUR, { provider: 'claude' });
  const engine = same.loop();
  await engine.pull();
  await engine.pull();
  assert.equal(same.dispatched('reviewer').length, 2, 'a trial card at each trigger of one engine');
  assert.deepEqual(pulled(same).map(({ trial }) => trial), [true, true]);
});

// The break: a due trial claims nothing where no card would be admitted, or admits a card of another
// column or answer.
// proves R-SCHED-176
test('a trial due with no card a pull would admit leaves admission closed until a trigger finds one', SETTLES_WITHIN, async () => {
  const world = followingWorld({ column: 'done' });
  closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude' });
  const ending = await world.pull();
  assert.equal(ending.status, 'fulfilled', String(ending.reason?.stack));
  assert.deepEqual(pulled(world), []);
  assert.equal(world.admission().state, 'closed');
});

// The break: a trial admits more than one card, or a held trial lets a later pull admit another,
// though the owner reopened admission meanwhile.
// proves R-SCHED-179, R-SCHED-176
test('a trial admits one card and no other while its card is admitted, though the owner reopens admission', SETTLES_WITHIN, async (t) => {
  for (const [name, between] of [['admission still closed', async () => {}], ['the owner reopening admission while the trial runs', async (world) => {
    await moduleOver(world.directory).resume();
    assert.equal(world.admission().state, 'open', 'the premise: the owner reopened admission');
  }]]) await t.test(name, async (t) => {
    const world = followingWorld({ numbers: [7, 8] });
    // Card 8 is not held, so a pull that wrongly admits it settles.
    world.agent.plan(7, 'reviewer', { exit: 0, hold: true });
    world.agent.plan(8, 'reviewer', { exit: 0 });
    closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude' });
    const engine = world.loop();
    const first = engine.pull();
    t.after(async () => { world.agent.finish(); await first; });
    // A bounded wait, so a trial never admitted fails the assertion below rather than the test's time.
    await waitFor(() => world.agent.held(7, 'reviewer'), ADMITTED_WITHIN).catch(() => {});
    assert.equal(world.dispatched('reviewer').length, 1, 'the trial card was dispatched');
    assert.equal(pulled(world)[0].trial, true);
    await between(world);
    // A second admission decision of the same engine, completed with a slot free and card 8 waiting.
    const [second] = await Promise.allSettled([engine.pull()]);
    assert.equal(second.status, 'fulfilled', String(second.reason?.stack));
    assert.equal(world.agent.held(7, 'reviewer'), true, 'the premise: the trial is still held');
    assert.deepEqual(recorded(world, 'L3', 'pull').map(({ card }) => card), [7], 'no other card while the trial is held');
    assert.equal(world.dispatched('reviewer').length, 1);
  });
});

// The break: a trial lost with the process that held it is never tried again.
// proves R-SCHED-179, R-SCHED-176
test('a trial held by an engine that is gone does not hold the next invocation, which admits a trial card', SETTLES_WITHIN, async (t) => {
  const world = followingWorld({ numbers: [7, 8], clockTriggers: QUIET });
  for (const card of [7, 8]) world.agent.plan(card, 'reviewer', { exit: 0, hold: true });
  closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude' });
  const { stop } = keptUp({ loop: world.loop() });
  t.after(() => { world.agent.finish(); return stop().catch(() => {}); });
  await waitFor(() => world.dispatched('reviewer').length === 1, ADMITTED_WITHIN).catch(() => {});
  assert.equal(world.dispatched('reviewer').length, 1, 'the trial card was dispatched');
  // The next invocation, as after the process holding the trial stopped (D11: one engine works a repository).
  for (const card of [7, 8]) world.agent.plan(card, 'reviewer', { print: UNDATED, exit: 1 });
  await world.pull();
  const pulls = recorded(world, 'L3', 'pull');
  assert.equal(pulls.length, 2, 'the next invocation admitted one trial card');
  assert.equal(pulls.at(-1).trial, true);
});

// The break: a trial's refusal after the owner reopened admission counts as a refusal of the limit
// the owner lifted, so the next limit waits two hours instead of one.
// proves R-SCHED-181, R-SCHED-176
test('a trial\'s dispatch that meets the limit after the owner reopened admission while it ran is a new limit, whose trial waits an hour', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude' });
  world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1, hold: true });
  const pulling = world.pull();
  await waitFor(() => world.agent.held(7, 'reviewer'), ADMITTED_WITHIN);
  assert.equal(pulled(world)[0].trial, true, 'the premise: the card is the trial\'s');
  await moduleOver(world.directory).resume();
  world.agent.release(7, 'reviewer');
  await pulling;
  assert.equal(world.admission().state, 'closed', 'the limit met again closes admission');
  assert.deepEqual(world.admission().closers.map(({ limit }) => limit), [{ provider: 'claude' }], 'no trial is counted against it');
  const closed = world.clock.now();
  world.agent.plan(7, 'reviewer', { exit: 0 });
  assert.equal(await pullAt(world, closed + HOUR - 1), 1, 'no trial short of the hour');
  assert.equal(await pullAt(world, closed + HOUR), 2, 'a trial at the hour');
});

// The break: a trial is admitted at a trigger where a status issue the closers name could not be
// read: its state by L3, or the issue or its timeline by L2.
// proves R-SCHED-175, R-SCHED-176
test('a trial due while the status issue cannot be read admits no card, and the next trigger that reads it admits one', SETTLES_WITHIN, async (t) => {
  // Each way a trigger fails to read the issue, as the `notice.failed` step that names it.
  const unreadable = [
    ['its state, by L3', 'L3', /read issue #\d+'s state/, (world) => {
      const reading = world.handed.board.readIssueState;
      world.handed.board.readIssueState = async () => { throw new Error('HTTP 502 refusing the read'); };
      return () => { world.handed.board.readIssueState = reading; };
    }],
    ['the issue, by L2', 'L2', /^read issue #\d+$/, (world, refuse) => {
      refuse.readIssue = 'HTTP 502 refusing the read';
      return () => { delete refuse.readIssue; };
    }],
    ['its timeline, by L2', 'L2', /read issue #\d+'s timeline/, (world, refuse) => {
      refuse.readIssueTimeline = 'HTTP 502 refusing the read';
      return () => { delete refuse.readIssueTimeline; };
    }],
  ];
  for (const [what, layer, step, refusing] of unreadable) {
    await t.test(what, async () => {
      const refuse = {};
      const world = followingWorld({ refuse });
      await limitedUndated(world);
      const restore = refusing(world, refuse);
      world.agent.plan(7, 'reviewer', { exit: 0 });
      await world.clock.advance(world.clock.now() + HOUR);
      await world.pull();
      assert.ok(recorded(world, layer, 'notice.failed').some((each) => step.test(each.step)), 'the premise: the issue could not be read');
      assert.equal(world.dispatched('reviewer').length, 1, 'no trial card');
      assert.equal(world.admission().closers.length, 1, 'the closer is kept');
      restore();
      await world.pull();
      assert.equal(pulled(world).at(-1).trial, true, 'the next trigger admits a trial card');
    });
  }
});

/** Claude Code's refusal whose reset time is the instant `ms`, its event giving it in Unix seconds. */
const refusedUntil = (ms) => usageEvent({ status: 'rejected', resetsAt: ms / 1000 });

/** Whether the status issue `issue` names hold `id`, by its body or a comment. */
const names = (issue, id) => [issue.body, ...issue.comments].some((text) => text.includes(`Hold: \`${id}\``));

/**
 * Card 7's trial after a limit with no reset time and `refused` trials it refused, each at its wait,
 * the clock first moved to `start` where given. While the trial runs, the owner reopens admission:
 * by closing the status issue, reopened unless `left`, or by `rigger resume` where `resume` is set.
 * `between(world, issue)` runs after the reopening, before the trial's dispatch meets a limit, with no
 * reset time unless `print` gives one, the notice's forge call `failing` refused where given. Answers the world, its refusals, the status issue, the refusal's closer and
 * `invocation`, the loop whose pull ran the trial and settled its refusal.
 */
async function reopenedDuringTrial({ refused = 0, left = false, resume = false, failing, start, between = () => {}, print = UNDATED } = {}) {
  const refuse = {};
  const world = followingWorld({ refuse });
  if (start !== undefined) await world.clock.advance(start);
  await limitedUndated(world);
  for (let at = 0; at < refused; at += 1) await pullAt(world, world.clock.now() + HOUR * 2 ** at);
  await world.clock.advance(world.clock.now() + HOUR * 2 ** refused);
  world.agent.plan(7, 'reviewer', { print, exit: 1, hold: true });
  const invocation = world.loop();
  const pulling = Promise.allSettled([invocation.pull()]);
  await waitFor(() => world.agent.held(7, 'reviewer'), ADMITTED_WITHIN);
  assert.equal(pulled(world).at(-1).trial, true, 'the premise: a trial runs');
  const [issue] = openStatus(world);
  if (resume) await moduleOver(world.directory).resume();
  else await world.issues.writes.closeIssue(issue.number);
  if (!resume && !left) {
    issue.timeline.push({ kind: 'reopened', actor: 'the-owner', createdAt: issue.timeline.at(-1).createdAt });
    issue.state = 'open';
  }
  await between(world, issue);
  if (failing !== undefined) refuse[failing] = 'HTTP 502 refusing the notice';
  world.agent.release(7, 'reviewer');
  await pulling;
  delete refuse[failing];
  const refusal = world.admission().closers.find(({ time }) => time === world.clock.now());
  assert.ok(refusal !== undefined, 'the premise: the trial met the limit after the owner reopened admission');
  world.agent.plan(7, 'reviewer', { exit: 0 });
  return { world, refuse, issue, refusal, invocation };
}

/**
 * Asserts that no trial card is admitted by a trigger a millisecond before `wait` after `from`, and
 * one is at `wait`, each trigger a fresh invocation's, card 7's next dispatch meeting no limit.
 */
async function trialAfter(world, from, wait = HOUR) {
  world.agent.plan(7, 'reviewer', { exit: 0 });
  const before = world.dispatched('reviewer').length;
  assert.equal(await pullAt(world, from + wait - 1), before, `no trial short of ${wait / HOUR} h`);
  assert.equal(world.admission().state, 'closed', 'admission stays closed');
  assert.equal(await pullAt(world, from + wait), before + 1, `one trial at ${wait / HOUR} h`);
  assert.equal(pulled(world).at(-1).trial, true, 'the card admitted is a trial');
}

// The break: the owner's reopening during a trial leaves the trial's refusal counted as a refusal of
// the limit the owner lifted, so the next limit's trial waits two hours, or more, in place of one;
// or the reopening lifts the refusal itself, or a later notice of another hold lets it.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-181
test('rows 1a to 4b and 9g: a limit a trial meets after the owner reopened admission while it ran waits an hour, whatever reopened it, however many trials were refused before, and whichever trigger comes first', SETTLES_WITHIN, async (t) => {
  for (const [row, given] of [['1a', {}], ['1b', { left: true }], ['2', { refused: 1 }], ['3', { resume: true }]]) await t.test(`row ${row}: ${JSON.stringify(given)}`, async () => {
    const { world, issue, refusal } = await reopenedDuringTrial(given);
    const told = given.left || given.resume ? world.statusIssues().find((each) => names(each, refusal.id)) : issue;
    assert.ok(told !== undefined && names(told, refusal.id), 'the refusal\'s notice is made');
    if (given.left) assert.equal(told.state ?? 'open', 'open', 'on a new status issue');
    await trialAfter(world, refusal.time);
  });
  // Row 9g: row 2, whose refusal is the second in a row, as in row 8, with Codex's limit, met by a
  // card of its own, commenting on the status issue after the reopening, a second before the refusal.
  await t.test('row 9g: a second provider\'s notice made between the reopening and the refusal', async () => {
    const { world, issue, refusal } = await reopenedDuringTrial({ refused: 1, between: async (world, issue) => {
      closedBy(world, `hold-x-issue-${issue.number}.json`, world.clock.now(), { provider: 'codex' });
      await world.issues.writes.postIssueComment(issue.number, 'Another limit on codex\n\nHold: `x`\n');
      await world.clock.advance(world.clock.now() + 1000);
    } });
    assert.equal(refusal.limit.provider, 'claude', 'the premise: the refusal is on Claude');
    assert.equal(refusal.beside, 'x', 'the refusal leans on Codex\'s notice, the latest, made after the close');
    world.agent.plan(7, 'reviewer', { exit: 0 });
    assert.equal(await pullAt(world, refusal.time + 1), 3, 'no trial just after the refusal');
    assert.deepEqual(world.admission().closers.map(({ id }) => id).sort(), [refusal.id, 'x'].sort(), 'the closers before the reopening are removed, and the refusal and Codex\'s hold remain');
    await trialAfter(world, refusal.time);
  });
  // Row 4a: the refusal and the triggers after it, before the hour and at it, are one invocation's,
  // the one whose trial met the limit; its first trigger removes the closers before the refusal.
  await t.test('row 4a: a trigger of the same invocation before the hour', async () => {
    const { world, refusal, invocation: engine } = await reopenedDuringTrial();
    world.agent.plan(7, 'reviewer', { exit: 0 });
    const before = world.dispatched('reviewer').length;
    for (const at of [1, HOUR / 2, HOUR - 1]) {
      await world.clock.advance(refusal.time + at);
      await engine.pull();
      assert.equal(world.dispatched('reviewer').length, before, `no trial ${at} ms after the refusal`);
    }
    assert.deepEqual(world.admission().closers.map(({ id }) => id), [refusal.id], 'the premise: the closers before the refusal are removed');
    await world.clock.advance(refusal.time + HOUR);
    await engine.pull();
    assert.equal(world.dispatched('reviewer').length, before + 1, 'one trial at the hour');
    assert.equal(pulled(world).at(-1).trial, true);
  });
  // Row 4b: no trigger between the refusal and the hour, so the first that removes the closers before it is the one that may admit the trial.
  for (const [at, trials] of [[HOUR - 1, 0], [HOUR, 1]]) await t.test(`row 4b: the first trigger after the refusal a later invocation's, ${at} ms after it`, async () => {
    const { world, refusal } = await reopenedDuringTrial();
    world.agent.plan(7, 'reviewer', { exit: 0 });
    assert.equal(await pullAt(world, refusal.time + at), 2 + trials, 'a trial only at the hour');
    assert.equal(world.admission().state, trials === 1 ? 'open' : 'closed');
  });
});

// The break: a trial refused with a reset time after the owner's close counts the limit that close
// lifted, so the status issue says one trial card comes at that time, though admission reopens then.
// proves R-SCHED-175, R-SCHED-177
test('row 6g: a trial refused with a reset time after the owner\'s close, the limit before it lifted, says cards are admitted again at that time, and they are', SETTLES_WITHIN, async (t) => {
  for (const [row, given] of [['1a', {}], ['1b', { left: true }], ['9', { failing: 'postIssueComment' }]]) await t.test(`as row ${row}`, async () => {
    const { world, refusal } = await reopenedDuringTrial({ ...given, print: REFUSED, start: Date.parse(RESETS) - 5 * HOUR });
    assert.equal(refusal.limit.resetsAt, RESETS, 'the premise: the refusal gives the reset time');
    await pullAt(world, refusal.time + 1);
    assert.deepEqual(world.admission().closers.map(({ id }) => id), [refusal.id], 'the premise: the owner\'s close lifted the limit before the refusal');
    const said = world.statusIssues().flatMap((issue) => [issue.body, ...issue.comments]).filter((text) => text.includes(`Hold: \`${refusal.id}\``)).join('\n');
    assert.doesNotMatch(said, trialSaid(RESETS), 'no trial card is said to come at the reset time');
    assert.match(said, new RegExp(`admits cards again at ${RESETS.replace(/[.]/g, '\\.')}`));
    await pullAt(world, Date.parse(RESETS));
    assert.equal(world.admission().state, 'open', 'admission reopens at the reset time');
  });
  // As row 9, with the owner's close after the refused comment, so the trigger that lifts the limit
  // before the refusal also makes the refusal's comment.
  await t.test('as row 9, the owner closing and reopening the issue after the refusal', async () => {
    const refuse = {};
    const world = followingWorld({ refuse });
    await world.clock.advance(Date.parse(RESETS) - 5 * HOUR);
    await limitedUndated(world);
    const [issue] = openStatus(world);
    refuse.postIssueComment = 'HTTP 502 refusing the notice';
    world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
    // The pull reports the refused comment.
    await world.clock.advance(world.clock.now() + HOUR);
    await world.pull();
    delete refuse.postIssueComment;
    const refusal = world.admission().closers.find(({ limit }) => limit.resetsAt === RESETS);
    assert.ok(refusal !== undefined && !names(issue, refusal.id), 'the premise: the refusal\'s comment was refused');
    await world.issues.writes.closeIssue(issue.number);
    issue.timeline.push({ kind: 'reopened', actor: 'the-owner', createdAt: issue.timeline.at(-1).createdAt });
    issue.state = 'open';
    world.agent.plan(7, 'reviewer', { exit: 0 });
    await pullAt(world, refusal.time + 1);
    assert.deepEqual(world.admission().closers.map(({ id }) => id), [refusal.id], 'the premise: the owner\'s close lifted the limit before the refusal');
    const said = issue.comments.filter((text) => text.includes(`Hold: \`${refusal.id}\``)).join('\n');
    assert.doesNotMatch(said, trialSaid(RESETS), 'no trial card is said to come at the reset time');
    assert.match(said, new RegExp(`admits cards again at ${RESETS.replace(/[.]/g, '\\.')}`));
  });
});

// The break: once the owner's reopening is past, a trial refused after the new limit does not double
// its wait, or is linked without a comment as though another trial of that limit had been refused.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-181
test('row 4c: after the owner reopened admission during a trial, the next trial refused doubles the wait and comments on the status issue', SETTLES_WITHIN, async () => {
  const { world, issue, refusal } = await reopenedDuringTrial();
  world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1 });
  assert.equal(await pullAt(world, refusal.time + HOUR), 3, 'the premise: a trial at the hour');
  const [next] = world.admission().closers.filter(({ id }) => id !== refusal.id);
  assert.equal(next?.limit?.trial, true, 'the premise: the trial met the limit again');
  assert.ok(issue.comments.some((body) => body.includes(`Hold: \`${next.id}\``)), 'the refusal comments on the status issue');
  await trialAfter(world, next.time, 2 * HOUR);
});

// The break: a second provider's limit met after the owner's reopening is passed over, so a trial
// comes at the first provider's hour while the second's wait still runs.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-181
test('row 4d: after the owner reopened admission during a trial, a second provider\'s limit met after it holds the trial to the later of the two waits', SETTLES_WITHIN, async () => {
  const { world, refusal } = await reopenedDuringTrial();
  // Codex's limit, met half an hour after the refusal by a card of its own.
  closedBy(world, 'hold-x.json', refusal.time + HOUR / 2, { provider: 'codex' });
  await trialAfter(world, refusal.time + HOUR / 2);
});

// The break: two trials refused in a row with no reopening between them wait as the first did.
// proves R-SCHED-176, R-SCHED-181
test('row 5: a second trial refused with no reset time, and no reopening since the first, doubles the wait again', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await limitedUndated(world);
  await pullAt(world, world.clock.now() + HOUR);
  await pullAt(world, world.clock.now() + 2 * HOUR);
  assert.equal(world.admission().closers.filter(({ limit }) => limit.trial).length, 2, 'the premise: two trials refused');
  await trialAfter(world, world.clock.now(), 4 * HOUR);
});

/** The comments and body of `world`'s one open status issue, as one text. */
function statusText(world) {
  return openStatus(world).flatMap((issue) => [issue.body, ...issue.comments]).join('\n');
}

/**
 * Card 7's limit with no reset time, linked `before` ms ahead of `RESETS`; its first trial refused
 * with no reset time; and the next trial, at its two hours, refused with the reset time `RESETS`.
 * `during(world)` runs while that trial runs, and the forge call `failing` is refused while it settles.
 */
async function datedAfterUndated({ before = 5 * HOUR, during = () => {}, failing } = {}) {
  const refuse = {};
  const world = followingWorld({ refuse });
  await world.clock.advance(Date.parse(RESETS) - before);
  await limitedUndated(world);
  await pullAt(world, world.clock.now() + HOUR);
  await world.clock.advance(world.clock.now() + 2 * HOUR);
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1, hold: true });
  const pulling = world.pull();
  await waitFor(() => world.agent.held(7, 'reviewer'), ADMITTED_WITHIN);
  await during(world);
  if (failing !== undefined) refuse[failing] = 'HTTP 502 refusing the notice';
  world.agent.release(7, 'reviewer');
  await pulling;
  delete refuse[failing];
  const dated = world.admission().closers.find(({ limit }) => limit.resetsAt !== undefined);
  assert.equal(dated?.limit.trial, true, 'the premise: the trial met the limit with a reset time');
  world.agent.plan(7, 'reviewer', { exit: 0 });
  return { world, refuse, dated };
}

/** What the status issue says of the trial a refusal's reset time `at` admits. */
const trialSaid = (at) => new RegExp(`one trial card at ${at.replace(/[.]/g, '\\.')}`);

// The break: a reset time a later trial's refusal first gives never reaches the status issue, since
// a trial was refused before; or the issue says cards are admitted then, where one trial card is.
// proves R-SCHED-177
test('row 6: a trial refused with a reset time after one refused with none names that time on the status issue, and says one trial card is admitted then', SETTLES_WITHIN, async () => {
  const { world } = await datedAfterUndated();
  assert.match(statusText(world), trialSaid(RESETS));
  assert.match(statusText(world), /meets no usage limit/);
});

// The break: a second reset time, given once the first has passed, is kept from the status issue.
// proves R-SCHED-177
test('row 6b: once that time has passed, a trial refused with another reset time names the new time on the status issue', SETTLES_WITHIN, async () => {
  const { world } = await datedAfterUndated();
  const later = Date.parse(RESETS) + HOUR;
  world.agent.plan(7, 'reviewer', { print: refusedUntil(later), exit: 1 });
  assert.equal(await pullAt(world, Date.parse(RESETS)), 4, 'the premise: a trial at the reset time');
  assert.match(statusText(world), trialSaid(iso(later)));
});

// The break: the first trial of an undated limit, refused with a reset time, says cards are admitted
// at that time, though the undated limit still holds them to one trial.
// proves R-SCHED-177
test('row 6c: the first trial of a limit with no reset time, refused with a reset time, names that time and says one trial card is admitted then', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await world.clock.advance(Date.parse(RESETS) - 5 * HOUR);
  await limitedUndated(world);
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  await pullAt(world, world.clock.now() + HOUR);
  assert.match(statusText(world), trialSaid(RESETS));
});

// The break: the status issue says a trial comes at the reset time while another limit's wait runs
// past it, or the trial comes before that wait has run.
// proves R-SCHED-177
test('row 6d: where another limit\'s wait ends after the reset time, the status issue and the trial both go by the later', SETTLES_WITHIN, async (t) => {
  const resets = Date.parse(RESETS);
  await t.test('the other limit met while the trial runs', async () => {
    // Codex's limit, met by another card while the trial runs, half an hour before the reset time.
    const { world } = await datedAfterUndated({ before: 3.5 * HOUR, during: (at) => closedBy(at, 'hold-x.json', at.clock.now(), { provider: 'codex' }) });
    const later = resets + HOUR / 2;
    assert.doesNotMatch(statusText(world), trialSaid(RESETS));
    assert.match(statusText(world), trialSaid(iso(later)));
    await trialAfter(world, later, 0);
  });
  await t.test('the other limit met after the refusal\'s comment named the reset time', async () => {
    const { world } = await datedAfterUndated({ before: 3.5 * HOUR });
    assert.match(statusText(world), trialSaid(RESETS), 'the premise: the refusal\'s comment names the reset time');
    // Codex's limit, met by another card a millisecond after the refusal, under half an hour before the reset time.
    const at = world.clock.now() + 1;
    closedBy(world, 'hold-x.json', at, { provider: 'codex' });
    await pullAt(world, at + 1);
    const later = at + HOUR;
    assert.ok(later > resets, 'the premise: Codex\'s wait ends after the reset time');
    assert.match(statusText(world), trialSaid(iso(later)), 'the status issue says the later time');
    await trialAfter(world, later, 0);
  });
});

// The break: a trial refused with no reset time, after the reset time a refusal gave has passed,
// comments again, or waits as though only one trial had been refused.
// proves R-SCHED-177, R-SCHED-181
test('row 6e: at the reset time, a trial refused with no reset time adds no comment, and the next wait is 4 hours', SETTLES_WITHIN, async () => {
  const { world } = await datedAfterUndated();
  const [issue] = openStatus(world);
  const comments = issue.comments.length;
  world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1 });
  assert.equal(await pullAt(world, Date.parse(RESETS)), 4, 'the premise: a trial at the reset time');
  assert.equal(issue.comments.length, comments, 'no comment');
  await trialAfter(world, Date.parse(RESETS), 4 * HOUR);
});

// The break: a refused comment naming a reset time is never made again, so the status issue never
// names the time.
// proves R-SCHED-177
test('row 6f: a trial refused with a reset time whose comment was refused names that time on the status issue at the next trigger', SETTLES_WITHIN, async (t) => {
  await t.test('the next trigger before the reset time', async () => {
    const { world } = await datedAfterUndated({ failing: 'postIssueComment' });
    assert.doesNotMatch(statusText(world), new RegExp(RESETS.replace(/[.]/g, '\\.')), 'the premise: the comment was refused');
    await world.pull();
    assert.match(statusText(world), trialSaid(RESETS));
  });
  // The comment refused leaves the closer attached to the issue; the timeline read refused leaves it attached to none.
  for (const failing of ['postIssueComment', 'readIssueTimeline']) await t.test(`the next trigger at the reset time, which also removes the closer and admits the trial, ${failing} refused`, async () => {
    const { world, dated } = await datedAfterUndated({ failing });
    assert.equal(dated.issue === undefined, failing === 'readIssueTimeline', 'the premise: where the closer is attached');
    assert.doesNotMatch(statusText(world), new RegExp(RESETS.replace(/[.]/g, '\\.')), 'the premise: the notice was refused');
    const before = world.dispatched('reviewer').length;
    assert.equal(await pullAt(world, Date.parse(RESETS)), before + 1, 'the trial at the reset time');
    assert.ok(!(world.admission().closers ?? []).some(({ id }) => id === dated.id), 'the reset applied');
    assert.match(world.statusIssues().flatMap((issue) => [issue.body, ...issue.comments]).join(' '), trialSaid(RESETS));
  });
  // The closer attached to none crosses its reset time while the trigger reads another limit's issue,
  // a limit whose reset was due when the trigger began, or falls at the same time.
  for (const offset of [0, 1000]) await t.test(`the next trigger ${offset} ms before the reset time, which passes while it reads the issue's state`, async () => {
    const { world, dated } = await datedAfterUndated({ failing: 'readIssueTimeline' });
    const end = Date.parse(RESETS);
    const [issue] = openStatus(world);
    assert.equal(dated.issue, undefined, 'the premise: the closer is attached to none');
    assert.ok(!names(issue, dated.id), 'the premise: no issue names the closer');
    await world.clock.advance(end - 2000);
    closedBy(world, `hold-x-issue-${issue.number}.json`, end - 2000, { provider: 'claude', resetsAt: iso(end - 1000) });
    await world.issues.writes.postIssueComment(issue.number, `another limit at ${iso(end - 1000)}\n\nHold: \`x\`\n`);
    const read = world.handed.board.readIssueState;
    world.handed.board.readIssueState = async (number) => {
      assert.equal(world.clock.now(), end - offset, 'the premise: the read starts before the reset time');
      await world.clock.advance(end);
      return read(number);
    };
    const before = world.dispatched('reviewer').length;
    assert.equal(await pullAt(world, end - offset), before + 1, 'the trial at the reset time');
    assert.ok(recorded(world, 'L3', 'admission.open').some((event) => event.id === dated.id && event.by === 'reset'), 'the reset applied');
    assert.ok(names(issue, dated.id), 'the reset removed the closer without its notice');
    assert.match(issue.comments.join(' '), trialSaid(RESETS));
  });
});

// The break: a second trial refused with no reset time comments on the status issue again.
// proves R-SCHED-177
test('row 8: of two trials refused in a row with no reset time, the second adds no comment', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await limitedUndated(world);
  await pullAt(world, world.clock.now() + HOUR);
  const [issue] = openStatus(world);
  const comments = issue.comments.length;
  await pullAt(world, world.clock.now() + 2 * HOUR);
  assert.equal(world.admission().closers.length, 3, 'the premise: two trials refused');
  assert.equal(issue.comments.length, comments);
});

// The break: another provider's refused trial makes the first trial refused on Claude quiet, so it
// adds no comment and is attached beside the issue's notices.
// proves R-SCHED-176
test('row 8, two providers: the first trial refused on one provider comments, whatever trial another provider refused before', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  const start = world.clock.now();
  await limitedUndated(world);
  closedBy(world, 'hold-cq.json', start, { provider: 'codex' });
  closedBy(world, 'hold-tq.json', start + HOUR, { provider: 'codex', trial: true });
  await pullAt(world, start + HOUR);
  const [issue] = openStatus(world);
  const comments = issue.comments.length;
  world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1 });
  const before = world.dispatched('reviewer').length;
  assert.equal(await pullAt(world, start + 3 * HOUR), before + 1, 'the premise: a trial at three hours, both waits run');
  const refusal = world.admission().closers.find(({ time }) => time === world.clock.now());
  assert.equal(refusal?.limit?.trial, true, 'the premise: Claude\'s first trial refused');
  assert.equal(refusal.limit.provider, 'claude', 'the premise: the refusal is on Claude');
  assert.ok(issue.comments.length > comments, 'Claude\'s first refused trial comments on the status issue');
  assert.match(refusal.name, /^hold-[0-9a-z]+-issue-[1-9][0-9]*\.json$/);
  world.agent.plan(7, 'reviewer', { exit: 0 });
});

/** Row 9's refusal, its comment refused, and the next trigger, a fresh invocation's a millisecond after it. */
async function commentFailed() {
  const scene = await reopenedDuringTrial({ refused: 1, failing: 'postIssueComment' });
  assert.ok(!names(scene.issue, scene.refusal.id), 'the premise: the comment failed');
  assert.equal(await pullAt(scene.world, scene.refusal.time + 1), 3, 'no trial at the next trigger');
  assert.equal(scene.world.admission().state, 'closed', 'admission stays closed');
  assert.ok(scene.world.admission().closers.some(({ id }) => id === scene.refusal.id), 'the refusal\'s closer stands');
  return scene;
}

// The break: a refusal whose owed comment failed after the owner's close and reopen is taken for one
// linked without a comment, so that earlier close lifts it; or its comment is never made, or made twice.
// proves R-SCHED-175, R-SCHED-176, R-SCHED-181
test('row 9: a trial\'s refusal after the owner\'s close, whose comment failed, keeps admission closed, comments at the next trigger, and with no close after it waits an hour', SETTLES_WITHIN, async () => {
  const { world, issue, refusal } = await commentFailed();
  assert.equal(issue.comments.filter((body) => body.includes(`Hold: \`${refusal.id}\``)).length, 1, 'that trigger comments');
  await trialAfter(world, refusal.time);
});

// The break: the owner's close lifts a refusal's hold that its notice had not yet reached, keeps
// one its notice reached, or a refusal's notice is made twice.
// proves R-SCHED-175, R-SCHED-176
test('rows 9b, 9c and 9d: a trial\'s refusal after the owner\'s close is lifted only by a close after its comment, and commented once', SETTLES_WITHIN, async (t) => {
  await t.test('row 9c: the owner\'s close after the comment', async () => {
    const { world, issue } = await commentFailed();
    await world.issues.writes.closeIssue(issue.number);
    world.agent.plan(7, 'reviewer', { exit: 0 });
    await world.pull();
    assert.equal(world.admission().state, 'open', 'the close lifts the hold');
  });
  await t.test('row 9d: the owner\'s close, left closed, after the comment failed and before the next trigger', async () => {
    const { world, issue, refusal } = await reopenedDuringTrial({ refused: 1, failing: 'postIssueComment' });
    await world.issues.writes.closeIssue(issue.number);
    await world.pull();
    assert.equal(world.admission().state, 'closed', 'the hold stands');
    assert.ok(world.admission().closers.some(({ id }) => id === refusal.id));
    const [opened] = openStatus(world);
    assert.ok(opened !== undefined && opened.number !== issue.number && names(opened, refusal.id), 'a status issue opened naming it');
  });
  await t.test('row 9b: the comment made, and Rigger stopped before the next trigger', async () => {
    const { world, issue, refusal } = await reopenedDuringTrial({ refused: 1 });
    assert.ok(names(issue, refusal.id), 'the premise: the comment was made');
    await world.pull();
    assert.equal(issue.comments.filter((body) => body.includes(`Hold: \`${refusal.id}\``)).length, 1, 'no second comment');
    assert.equal(world.admission().state, 'closed', 'admission stays closed');
  });
});

// The break: a trial's refusal linked without a comment keeps admission closed after the owner closes
// the status issue, since its own notice never reached the issue.
// proves R-SCHED-175, R-SCHED-176
test('row 9e: the owner\'s close of the status issue after a second trial refused without a comment lifts both holds', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await limitedUndated(world);
  await pullAt(world, world.clock.now() + HOUR);
  await pullAt(world, world.clock.now() + 2 * HOUR);
  assert.equal(world.admission().closers.filter(({ limit }) => limit.trial).length, 2, 'the premise: two trials refused');
  const [issue] = openStatus(world);
  await world.issues.writes.closeIssue(issue.number);
  world.agent.plan(7, 'reviewer', { exit: 0 });
  await world.pull();
  assert.equal(world.admission().state, 'open');
});

// The break: a hold attached beside another's notice borrows it from the closers still listed, so
// once those are gone the owner's close after it lifts nothing, and Rigger opens another status issue.
// proves R-SCHED-175, R-SCHED-176
test('row 9f: the owner\'s close after a second trial refused without a comment lifts its hold, however the closers before it went', SETTLES_WITHIN, async (t) => {
  for (const how of ['its timeline read failing once after they were followed', 'Rigger stopping between their removal and its follow', 'a dispatch started between the two refusals meeting no limit after the close']) await t.test(how, async () => {
    const world = followingWorld();
    await limitedUndated(world);
    await pullAt(world, world.clock.now() + HOUR);
    await pullAt(world, world.clock.now() + 2 * HOUR);
    const closers = world.admission().closers;
    const quiet = closers.find(({ beside }) => beside !== undefined);
    assert.ok(quiet !== undefined, 'the premise: the second refusal is attached beside a notice');
    const [issue] = openStatus(world);
    await world.issues.writes.closeIssue(issue.number);
    const handle = moduleOver(world.directory);
    if (how.startsWith('a dispatch')) await handle.unlimited({ provider: 'claude', started: quiet.time - 1, card: 99 });
    else for (const each of closers.filter(({ id }) => id !== quiet.id)) await handle.open(each.name, { issue: issue.number });
    assert.deepEqual(world.admission().closers.map(({ id }) => id), [quiet.id], 'the premise: only the second refusal\'s closer is left');
    world.agent.plan(7, 'reviewer', { exit: 0 });
    if (how.startsWith('its timeline')) {
      const read = world.issues.reads.readIssueTimeline;
      world.issues.reads.readIssueTimeline = async () => {
        world.issues.reads.readIssueTimeline = read;
        throw new Error('HTTP 502 refusing the timeline once');
      };
      await world.pull();
      assert.deepEqual(world.admission().closers.map(({ id }) => id), [quiet.id], 'the premise: the failed read leaves the hold');
    }
    await world.pull();
    assert.equal(world.admission().state, 'open', 'the close lifts the hold');
    assert.deepEqual(world.statusIssues().map(({ number }) => number), [issue.number], 'no other status issue is opened');
  });
});

// The break: a hold attached beside the issue's notices reads only their comments, so where the
// first refusal's notice opened the issue, the second comments, or the owner's close lifts it not.
// proves R-SCHED-175, R-SCHED-176
test('row 9h: where the first trial refused opened a new status issue, the second adds no comment, and the owner\'s close of that issue lifts both holds', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  // The limit's own notice is refused each time, so the first refusal's opening is the first notice.
  const limitOf = (text) => world.admission().closers?.find(({ id }) => text.includes(`Hold: \`${id}\``) && !world.admission().closers.find((each) => each.id === id).limit?.trial);
  const { openIssue, postIssueComment } = world.issues.writes;
  world.issues.writes.openIssue = async (title, body, ...rest) => {
    if (limitOf(body)) throw new Error('HTTP 502 refusing the limit\'s notice');
    return openIssue(title, body, ...rest);
  };
  world.issues.writes.postIssueComment = async (number, body) => {
    if (limitOf(body)) throw new Error('HTTP 502 refusing the limit\'s notice');
    return postIssueComment(number, body);
  };
  // Each pull fails only by the limit's refused notice, which it reports.
  const pulling = async (at) => {
    await world.clock.advance(at);
    await world.pull();
  };
  world.agent.plan(7, 'reviewer', { print: UNDATED, exit: 1 });
  await pulling(world.clock.now());
  assert.equal(openStatus(world).length, 0, 'the premise: the limit\'s notice was refused');
  await pulling(world.clock.now() + HOUR);
  const [issue] = openStatus(world);
  const [first] = world.admission().closers.filter(({ limit }) => limit.trial);
  assert.ok(issue?.body.includes(`Hold: \`${first?.id}\``), 'the premise: the first refusal opened the status issue');
  await pulling(world.clock.now() + 2 * HOUR);
  const second = world.admission().closers.find(({ limit, id }) => limit.trial && id !== first.id);
  assert.ok(second !== undefined, 'the premise: the second trial refused');
  assert.ok(!names(issue, second.id), 'the second refusal adds no comment');
  await world.issues.writes.closeIssue(issue.number);
  world.agent.plan(7, 'reviewer', { exit: 0 });
  await pulling(world.clock.now());
  const left = (world.admission().closers ?? []).map(({ id }) => id);
  assert.ok(!left.includes(first.id) && !left.includes(second.id), 'the owner\'s close lifts both holds');
});

// The break: a refused close of the status issue keeps admission closed, or the issue left open goes
// unnamed.
// proves R-SCHED-176, R-SCHED-180
test('a limit that resets while the status issue\'s close is refused reopens admission, and names the issue left open in the pull\'s answer and its event', SETTLES_WITHIN, async () => {
  const world = followingWorld({ refuse: { closeIssue: 'HTTP 502 refusing the close' } });
  statusOpen(world);
  world.agent.plan(7, 'reviewer', { exit: 0 });
  closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude', resetsAt: iso(world.clock.now()) });
  const ending = await world.pull();
  assert.equal(world.admission().state, 'open');
  assert.equal(openStatus(world).length, 1, 'the premise: the close was refused');
  const failed = recorded(world, 'L3', 'notice.failed');
  assert.equal(failed.length, 1);
  assert.equal(failed[0].issue, 99);
  assert.match(failed[0].cause, /HTTP 502/);
  const said = [ending.reason, ...(ending.reason?.errors ?? [])].map((each) => each?.message ?? '').join('\n');
  assert.match(said, /close the status issue #99[^]*HTTP 502/);
});

/** A made write as the forge's write side marks it once the sink refused its record (`src/substrate/forge/write-made.mjs`). */
const madeUnrecorded = (what) => Object.assign(new Error(`the sink refused 1 L0 event: call.end went unrecorded (${what})`), { code: 'EVENT_REFUSED', made: { answer: undefined }, unrecorded: [{ event: 'call.end' }] });

// The break: a reset's close of the status issues drops what the notice function answered beside
// the issues left open: a write made whose record the sink refused, or a listing of the labelled
// issues that failed, so the sweep's gaps go unreported.
// proves R-SCHED-176, R-SCHED-180, R-RECORD-9
test('a limit that resets while a close\'s record is refused, or the labelled issues cannot be listed, reopens admission and the pull names what went unrecorded or unlisted', SETTLES_WITHIN, async (t) => {
  await t.test('the close made, its record refused', async () => {
    const world = followingWorld();
    statusOpen(world);
    const close = world.issues.writes.closeIssue;
    world.issues.writes.closeIssue = async (number) => {
      await close(number);
      throw madeUnrecorded('close');
    };
    world.agent.plan(7, 'reviewer', { exit: 0 });
    closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude', resetsAt: iso(world.clock.now()) });
    const ending = await world.pull();
    assert.equal(world.admission().state, 'open');
    assert.equal(openStatus(world).length, 0, 'the close stands as made');
    assert.equal(ending.status, 'rejected');
    const said = [ending.reason, ...(ending.reason?.errors ?? [])].map((each) => each?.message ?? '').join('\n');
    assert.match(said, /#99[^]*close[^]*call\.end/);
  });
  await t.test('the labelled issues not listed', async () => {
    const world = followingWorld({ refuse: { readLabelledIssues: 'HTTP 502 refusing the list' } });
    statusOpen(world);
    world.agent.plan(7, 'reviewer', { exit: 0 });
    closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude', resetsAt: iso(world.clock.now()) });
    const ending = await world.pull();
    assert.equal(world.admission().state, 'open');
    const failed = recorded(world, 'L3', 'notice.failed');
    assert.equal(failed.length, 1, JSON.stringify(failed));
    assert.match(failed[0].step, /rigger:status/);
    assert.match(failed[0].cause, /HTTP 502/);
    assert.equal(ending.status, 'rejected');
    const said = [ending.reason, ...(ending.reason?.errors ?? [])].map((each) => each?.message ?? '').join('\n');
    assert.match(said, /rigger:status[^]*HTTP 502/);
  });
});

// The break: a reset's removal whose admission.open record the sink refused is dropped from what
// the reset removed, so admission is open and the status issue is never closed (R-RECORD-9).
// proves R-SCHED-180
test('a limit that resets while the sink refuses its admission.open record reopens admission, closes the status issue, and the pull names the refused record', SETTLES_WITHIN, async () => {
  const world = followingWorld({ refuseEvent: ({ event }) => event === 'admission.open' });
  statusOpen(world);
  world.agent.plan(7, 'reviewer', { exit: 0 });
  closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude', resetsAt: iso(world.clock.now()) });
  const ending = await world.pull();
  assert.equal(world.admission().state, 'open', 'the premise: the closer was removed');
  assert.equal(openStatus(world).length, 0, 'the status issue is closed');
  assert.equal(ending.status, 'rejected');
  const said = [ending.reason, ...(ending.reason?.errors ?? [])].map((each) => each?.message ?? '').join('\n');
  assert.match(said, /admission\.open/);
});

// The break: an admission record that cannot be read is taken as open once a limit has reset.
// proves R-SCHED-176
test('a limit that resets while the admission record cannot be read keeps admission closed, and the pull names the record', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  closedBy(world, 'hold-a.json', world.clock.now() - HOUR, { provider: 'claude', resetsAt: iso(world.clock.now()) });
  seed(world.directory, 'stray', 'no closer');
  const ending = await world.pull();
  assert.equal(ending.status, 'rejected');
  assert.match(ending.reason.message, /admission cannot be read[^]*stray/);
  assert.deepEqual(namesIn(world.directory), ['hold-a.json', 'stray']);
  assert.equal(world.dispatched('reviewer').length, 0);
});

// The break: a trial's dispatch that met no limit clears the provider's closers from a record that
// became unreadable while it ran, removing what a partial read listed.
// proves R-SCHED-176
test('a trial\'s dispatch that meets no limit while the admission record cannot be read removes nothing, and the pull names the record', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  await limitedUndated(world);
  await world.clock.advance(world.clock.now() + HOUR);
  world.agent.plan(7, 'reviewer', { exit: 0, hold: true });
  const pulling = world.pull();
  await waitFor(() => world.agent.held(7, 'reviewer'), ADMITTED_WITHIN);
  assert.equal(pulled(world).at(-1).trial, true, 'the premise: the card is the trial\'s');
  const before = namesIn(world.directory);
  seed(world.directory, 'stray', 'no closer');
  world.agent.release(7, 'reviewer');
  const ending = await pulling;
  assert.deepEqual(namesIn(world.directory), [...before, 'stray'].sort());
  assert.equal(openStatus(world).length, 1, 'the status issue stays open');
  assert.equal(ending.status, 'rejected');
  const said = [ending.reason, ...(ending.reason?.errors ?? [])].map((each) => each?.message ?? '').join('\n');
  assert.match(said, /admission cannot be read[^]*stray/);
});

// The break: the status issue says the reset time without saying Rigger admits cards again then.
// proves R-SCHED-177
test('the status issue of a limit with a reset time names that time as when Rigger admits cards again', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  await world.pull();
  const [issue] = openStatus(world);
  assert.match(issue.body, new RegExp(`admits cards again at ${RESETS.replace(/\./g, '\\.')}`));
});

// The break: Rigger closes only the issue its closers named, leaving another status issue open.
// proves R-SCHED-180
test('once admission reopens after a limit, every open issue carrying the status label is closed, each saying the limit reset', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  await world.pull();
  statusOpen(world);
  assert.equal(openStatus(world).length, 2, 'the premise: the hold\'s issue and a copy');
  world.agent.plan(7, 'reviewer', { exit: 0 });
  await pullAt(world, Date.parse(RESETS));
  assert.deepEqual(openStatus(world), []);
  for (const issue of world.statusIssues()) assert.match(issue.comments.at(-1), /usage limit that closed it has reset/);
  assert.deepEqual(recorded(world, 'L3', 'admission.open').map(({ by }) => by), ['reset']);
});

// The break: a reset closes the issue its closer named even once its status label was removed, so
// an issue the owner took out of the status set is commented on and closed.
// proves R-SCHED-180
test('once admission reopens after a limit, an issue its closer named that no longer carries the status label is left open, without a comment', SETTLES_WITHIN, async () => {
  const world = followingWorld();
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  await world.pull();
  statusOpen(world);
  const [named] = world.statusIssues().filter(({ number }) => number !== 99);
  named.labels = named.labels.filter((label) => label !== 'rigger:status');
  const comments = [...(named.comments ?? [])];
  assert.deepEqual(openStatus(world).map(({ number, labels }) => [number, labels.includes('rigger:status')]), [[named.number, false], [99, true]], 'the premise: the hold\'s issue unlabelled, and a labelled copy');
  world.agent.plan(7, 'reviewer', { exit: 0 });
  await pullAt(world, Date.parse(RESETS));
  assert.deepEqual(recorded(world, 'L3', 'admission.open').map(({ by }) => by), ['reset']);
  assert.deepEqual(openStatus(world).map(({ number }) => number), [named.number], 'the labelled copy is closed, and the formerly labelled issue left open');
  assert.deepEqual(named.comments ?? [], comments, 'and is not commented on');
});

/**
 * `verb`, `rigger once` or a `rigger run` its clock trigger keeps up, invoked on v0's inline path
 * over a consumer whose one Ready card's maker exits 0, with admission closed by a usage limit of the
 * maker's provider: one whose reset time `resets` has passed, or, with none, linked an hour before.
 * With `refusing`, the forge refuses the status issue's opening once, or, as `'unlabelled'`, opens
 * it as issue #90 without the label asked for, as the forge may answer. Answers the admission left,
 * the `pull` and `notice.failed` events recorded, and what the verb wrote and answered.
 */
async function invokedAfter(verb, resets, refusing = false) {
  const root = temporaryDirectory('rigger-usage-limit-reset-');
  const settings = { ...consumerConfig(1), clock: { poll: POLL, triggers: QUIET } };
  const consumer = withOrigin(repositoryAt(join(root, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n`, ...agentFiles(settings) }), join(root, 'origin.git'));
  const fake = forgeAt(temporaryDirectory('rigger-usage-limit-reset-gh-'), { repo: REPO, project: PROJECT, board: { columns: CONSUMER_COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] } });
  const clock = manualClock(undefined, { onPause: async () => {} });
  const { options } = verbWorld(consumer, fake, clock, { 10: { engineer: { exit: 0 } } }, ...(refusing === true ? ['title=Rigger closed admission'] : []));
  if (refusing === 'unlabelled') {
    const { send } = options;
    options.send = (command, args, ...rest) => (args.includes('title=Rigger closed admission') ? Promise.resolve({ status: 0, stdout: JSON.stringify({ number: 90, labels: [] }), stderr: '' }) : send(command, args, ...rest));
  }
  const state = join(realpathSync(consumer), '.rigger');
  const provider = settings.roles[settings.kinds.change?.maker ?? 'engineer']?.provider ?? 'claude';
  const now = clock.now();
  seed(state, 'hold-a.json', JSON.stringify({ reason: 'a usage limit', time: now - HOUR, run: 'r-earlier', limit: { provider, ...(resets && { resetsAt: iso(now - 1) }) } }));
  const stop = new AbortController();
  let ended = false;
  const written = [];
  const running = verb({ ...options, write: (line) => written.push(line), stop: stop.signal });
  running.then(() => { ended = true; }, () => { ended = true; });
  // Bounded, so a run that claims nothing is stopped and fails the caller's assertions.
  if (verb === runVerb) await waitFor(() => ended || (clock.pending() > 0 && readEvents(state).some(({ event }) => event === 'slot.release')), ADMITTED_WITHIN).catch(() => {});
  stop.abort();
  const answer = await running;
  const events = readEvents(state);
  return { admission: moduleOver(state).read(), pulls: events.filter(({ layer, event }) => layer === 'L3' && event === 'pull'), opened: events.filter(({ event }) => event === 'admission.open'), failed: events.filter(({ event }) => event === 'notice.failed'), said: [...written, answer?.text ?? ''].join('\n') };
}

// The break: a verb invoked after a limit's reset, or after the hour, finds admission closed and
// claims nothing, as when only the owner reopened it.
// proves R-SCHED-176, R-SCHED-177, R-SCHED-178
test('rigger once and rigger run, invoked after a limit has reset or its hour has run, reopen admission or admit a trial card', SETTLES_WITHIN, async (t) => {
  for (const [name, verb] of [['once', onceVerb], ['run', runVerb]]) for (const resets of [true, false]) await t.test(`rigger ${name}, ${resets ? 'a reset time' : 'no reset time'}`, async () => {
    const { admission, pulls, opened } = await invokedAfter(verb, resets);
    assert.equal(pulls.length, 1, 'the verb claimed the card');
    assert.equal(pulls[0].trial, resets ? undefined : true);
    assert.deepEqual(opened.map(({ by }) => by), ['reset']);
    assert.equal(admission.state, 'open');
  });
  // A trial makes again the notice its closer owes; where the forge refuses the issue's opening,
  // the refusal reaches the verb's output once, beside its event and the trial card's result.
  for (const [name, verb] of [['once', onceVerb], ['run', runVerb]]) await t.test(`rigger ${name}, no reset time, and the status issue's opening refused at the trial`, async () => {
    const { pulls, failed, said } = await invokedAfter(verb, false, true);
    assert.deepEqual(pulls.map(({ trial }) => trial), [true], 'the premise: the verb admitted a trial');
    assert.deepEqual(failed.map(({ hold, step }) => [hold, step]), [['a', 'open the status issue']], 'the refusal is recorded against the hold');
    assert.equal(said.split('the test fails this forge read once').length - 1, 1, `the verb says the refusal once: ${said}`);
    assert.match(said, /hold a failed to open the status issue/);
    assert.match(said, /card #10/, 'beside the trial card\'s result');
  });
  // An opening the forge made without the status label is a made step, which no refused record
  // follows: the trial still runs, and the verb says the opening once, naming the issue and label.
  for (const [name, verb] of [['once', onceVerb], ['run', runVerb]]) await t.test(`rigger ${name}, no reset time, and the status issue opened at the trial without its label`, async () => {
    const { pulls, failed, said } = await invokedAfter(verb, false, 'unlabelled');
    assert.deepEqual(pulls.map(({ trial }) => trial), [true], 'the trial is admitted');
    assert.match(said, /card #10/, 'and its card\'s result is said');
    assert.deepEqual(failed, [], 'the made opening is no failed step');
    assert.equal(said.split('openIssue created issue #90 without label rigger:status').length - 1, 1, `the verb says the made opening once: ${said}`);
    assert.match(said, /hold a made its step to open the status issue: /);
    assert.doesNotMatch(said, /unrecorded/, 'and names no refused record, since none was refused');
  });
});
