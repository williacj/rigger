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
// proves R-FAIL-9, R-SCHED-172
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

// The break: a notice made at a later trigger, with L2's answer gone, no longer says what closed admission.
// proves R-FAIL-9
test('where the status issue could not be opened at the usage limit, the next invocation opens one naming the card, the provider and the reset time', SETTLES_WITHIN, async () => {
  const refuse = { openIssue: 'the forge refuses openIssue' };
  const world = limitWorld({ refuse });
  world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
  assert.equal((await world.pull()).status, 'rejected');
  delete refuse.openIssue;
  assert.equal((await world.pull()).status, 'fulfilled');
  const [opened] = world.statusIssues();
  for (const text of ['#7', 'claude', RESETS]) assert.ok(opened.body.includes(text), `the issue names ${text}: ${opened.body}`);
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
    // The architect's agent file on the main line is a link to itself, so it never starts, on either dispatch.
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
    world.agent.plan(7, 'reviewer', { print: REFUSED, exit: 1 });
    const pulling = world.pull();
    await resumed(world);
    gate.resolve();
    const ending = await pulling;
    assert.equal(world.admission().state, 'closed', `the pull ${ending.status}`);
    assert.doesNotMatch(world.reasons()[0], /usage limit/);
  });
});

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
