// ABOUTME: Tests L3 dispatching a claimed card's maker through L1 when none is injected: its start
// event, what it hands L1, the environment every dispatch gets, refusals, and the maker's outcome.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { closeSync, constants as files, existsSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import config from '../rigger.config.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { COLUMNS, KINDS, columnsOf, factsOverNothing, handleOn, makingWorkspaces, readyCard } from './loop-world.mjs';
import { until } from './process-fixtures.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { standInAgent } from './stub-claude.mjs';
import { oneOpenFromEveryLine } from './loop-world.mjs';
import { READ_TIMEOUT } from '../src/substrate/process.mjs';
import { sweep } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { EXIT_IF_WARMING, warmed } from './process-fixtures.mjs';
import { dirname } from 'node:path';
import { readdirSync } from 'node:fs';
import { running } from './process-fixtures.mjs';
import { readsServing } from './loop-world.mjs';
import { makingJudgeDirectories } from './loop-world.mjs';
import { refusingWrites } from './notice-forge.mjs';

// A bound on a test that waits on real processes, so one whose pull never settles fails here
// rather than holding the suite.
const { 60_000: SETTLES_WITHIN } = BOUNDS;

/** What `loop` is handed, over a fake board holding card 1, with every handle valid. */
const handed = () => ({
  config: { ...config, concurrency: 1 },
  board: handleOn(createFakeBoard({ columns: Object.values(COLUMNS), items: [readyCard(1)] })),
  decide: (card) => nextAction(card, KINDS),
  facts: factsOverNothing({ ...config, concurrency: 1 }, (card) => nextAction(card, KINDS)),
  l2: { claimed: async () => {}, settled: async () => {} },
  sink: { emitter: () => ({ emit: () => {} }) },
  kill: async () => {},
  workspace: async () => ({ path: '/nowhere' }),
  judgeDirectory: async () => ({ path: '/nowhere', main: '/nowhere/main', head: '/nowhere/head' }),
  removeDirectories: async () => {},
  state: '/nowhere/.rigger',
  environment: {},
});

test('given an environment that is not an object, loop throws when built, naming the environment', () => {
  for (const environment of [undefined, null, 'PATH=/bin', 7]) {
    assert.throws(() => loop({ ...handed(), environment }), /\benvironment\b/, String(environment));
  }
});

test('given neither a kill nor an environment, loop throws when built naming the kill, which it checks first', () => {
  const { kill, environment, ...rest } = handed();
  assert.throws(() => loop(rest), (failure) => /\bkill\b/.test(failure.message) && !/\benvironment\b/.test(failure.message));
});

/** The value of the variable set only in the environment a world's loop is handed. */
const MARK = 'set-only-in-the-loop-environment';

/** The card number a line of work under the default topic rule names, or NaN for any other branch. */
const cardOf = (branch) => Number(/^rigger-(\d+)$/.exec(branch)?.[1]);

/**
 * A world in which L3's real loop drives ready `cards` through L2's real next action, given this
 * repository's roles, and real column changes, L1's real dispatch and a fake board, under N
 * `concurrency`, with no maker injected. Each card's kind lists `steps`, as `provisioning`
 * declares them. The maker runs as `agent`, a stand-in agent first on the PATH of the environment
 * the loop is handed, which also sets `RIGGER_STAND_IN_MARK` to `MARK`. Workspaces are plain
 * directories made under the world's own, `workspaces/rigger-<card>`.
 *
 * The forge holds, from a card's line of work, one open pull request once its maker has run where
 * the test set its stand-in to open one, and nothing otherwise: the loop world records the pull
 * request from the maker's outcome, since a plain directory has no `origin` to push to. It answers
 * a turn of the event loop after it is asked.
 *
 * `refuse(context, event, fields)` answers whether the sink refuses that append, which it then
 * refuses naming it; `onAppend(context, event, fields)` runs after each append the sink accepts.
 * `roles` replaces this repository's roles where a test gives them.
 */
function makerWorld({
  cards = [1], concurrency = 1, steps = [], provisioning = {}, refuse = () => false, onAppend = () => {}, roles = config.roles,
} = {}) {
  const agent = standInAgent();
  const directory = temporaryDirectory('rigger-maker-');
  const settings = { ...config, concurrency };
  const fake = createFakeBoard({ columns: Object.values(COLUMNS), items: cards.map((number) => readyCard(number)) });
  const real = openSink({ directory, run: 'r-maker', now: Date.now });
  const sink = {
    emitter: (context) => {
      const emitter = real.emitter(context);
      return {
        emit: (event, fields) => {
          if (refuse(context, event, fields)) throw new Error(`the sink refuses ${context.layer} ${event}`);
          emitter.emit(event, fields);
          onAppend(context, event, fields);
        },
      };
    },
  };
  const ran = (number) => agent.runs().some((run) => run.card === number);
  // The read answers a turn of the event loop later, as a read of the real forge would, so a pull
  // that settled without awaiting L2's settle would settle before the move it makes.
  const pullRequests = async (branch) => {
    await new Promise((resolve) => { setImmediate(resolve); });
    const number = cardOf(branch);
    const open = agent.act(number, 'engineer')?.pr && ran(number) ? [{ number: 500 + number, head: String(number).padStart(40, 'a'), base: 'main' }] : [];
    return { open, merged: [], closed: [] };
  };
  const l2 = columnChanges({ config: settings, sink, items: fake.operations, reads: readsServing(pullRequests), repositoryWrites: { ...refusingWrites(), postIssueComment: async () => {}, addIssueLabel: async () => [] } });
  const kinds = { change: { ...KINDS.change, provisioning: steps } };
  const decide = (card, outcomes, attempt) => nextAction(card, kinds, undefined, { columns: COLUMNS, roles, provisioning, outcomes, sink, ...attempt });
  const workspaces = join(directory, 'workspaces');
  const environment = { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: agent.first(), RIGGER_STAND_IN_MARK: MARK };
  const built = loop({
    config: settings, board: handleOn(fake), decide, facts: factsOverNothing(settings, decide), l2, sink, kill: async () => {}, workspace: makingWorkspaces(workspaces), judgeDirectory: makingJudgeDirectories(temporaryDirectory('rigger-judge-directories-')), removeDirectories: async () => {}, state: directory, environment, run: 'r-maker',
  });
  const events = () => (existsSync(streamPath(directory)) ? readEvents(directory) : []);
  return { loop: built, fake, agent, events, directory, workspace: (number) => join(workspaces, `rigger-${number}`) };
}

/** The events of `layer` named `event` among `events`. */
const named = (events, layer, event) => events.filter((each) => each.layer === layer && each.event === event);

test('L3 hands a step\'s dispatch the environment loop was handed, as a variable set only there shows', SETTLES_WITHIN, async () => {
  const built = makerWorld({ steps: ['mark'], provisioning: { mark: { run: 'printf %s "$RIGGER_STAND_IN_MARK" > mark', required: true } } });

  await built.loop.pull();

  assert.equal(readFileSync(join(built.workspace(1), 'mark'), 'utf8'), MARK);
});

test('given a claimed card whose steps all pass and no maker injected, L3 appends a dispatch event under a new dispatch id and the card, naming the role and tier and no step, before L1 records the maker\'s dispatch.start', SETTLES_WITHIN, async () => {
  const built = makerWorld({ steps: ['a'], provisioning: { a: { run: 'true', required: true } } });

  await built.loop.pull();

  const events = built.events();
  const starts = named(events, 'L3', 'dispatch');
  assert.equal(starts.length, 2, JSON.stringify(starts));
  const [step, maker] = starts;
  assert.deepEqual({ card: maker.card, role: maker.role, tier: maker.tier, step: maker.step }, { card: 1, role: 'engineer', tier: 'standard', step: undefined });
  assert.ok(typeof maker.dispatch === 'string' && maker.dispatch !== '' && maker.dispatch !== step.dispatch, JSON.stringify(starts));
  const l1 = events.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === maker.dispatch);
  assert.ok(l1 > events.indexOf(maker), JSON.stringify(events));
});

test('L3 hands L1 what roleDispatch answered for L2\'s role answer, in the card\'s workspace and under the environment loop was handed, as the stand-in\'s working directory, its prompt and a variable set only in that environment show', SETTLES_WITHIN, async () => {
  const built = makerWorld();

  await built.loop.pull();

  const runs = built.agent.runs();
  assert.equal(runs.length, 1, JSON.stringify(runs));
  const [run] = runs;
  assert.equal(realpathSync.native(run.cwd), realpathSync.native(built.workspace(1)));
  assert.match(run.input, /^Rigger dispatched this session, unattended, as the maker for card #1\./);
  assert.match(run.input, /Card #1: Add a verb/);
  assert.equal(run.role, 'engineer');
  assert.deepEqual(run.env, { RIGGER_STAND_IN_MARK: MARK });
  // L1 records the workspace as it was handed it, so the two are compared as real paths.
  const start = named(built.events(), 'L1', 'dispatch.start').find((each) => each.command === 'claude');
  assert.ok(start, JSON.stringify(built.events()));
  assert.equal(realpathSync.native(start.workspace), realpathSync.native(built.workspace(1)), JSON.stringify(start));
});

/** Whether `context` and `event` are L3's start of a role's dispatch for card `number`. */
const makerStart = (number) => (context, event, fields) => context.layer === 'L3' && event === 'dispatch' && fields.role !== undefined && context.card === number;

test('given the maker\'s dispatch event refused by the sink, no maker process starts, and the pull\'s failure names the card and the role', SETTLES_WITHIN, async () => {
  const built = makerWorld({ refuse: makerStart(1) });

  const failure = await built.loop.pull().then(() => assert.fail('the pull settled'), (thrown) => thrown);

  const said = failure.errors.map((each) => each.message).join('\n');
  assert.match(said, /card #1\b/);
  assert.match(said, /`engineer`/);
  assert.deepEqual(built.agent.runs(), []);
  assert.deepEqual(named(built.events(), 'L1', 'dispatch.start'), []);
});

test('for a role\'s dispatch, anything the provider adapter reads it reads after L3\'s dispatch event, as a settings file written when that event is appended shows in the stand-in\'s arguments', SETTLES_WITHIN, async () => {
  // The Claude Code adapter carries the workspace's own permission rules across in `--settings`,
  // so a rule written as L3's start is appended reaches the stand-in only if the adapter ran after.
  let built;
  built = makerWorld({
    onAppend: (context, event, fields) => {
      if (!makerStart(1)(context, event, fields)) return;
      mkdirSync(join(built.workspace(1), '.claude'), { recursive: true });
      writeFileSync(join(built.workspace(1), '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(npm test)'] } }));
    },
  });

  await built.loop.pull();

  const [run] = built.agent.runs();
  const settings = JSON.parse(run.args[run.args.indexOf('--settings') + 1]);
  assert.deepEqual(settings.permissions.allow, ['Bash(npm test)', 'Bash(gh issue comment 1 --body-file .rigger-escalation.md)']);
});

test('given roleDispatch rejecting with NOT_STARTED, L3 hands that outcome to L2 unread, and the stream holds L3\'s dispatch event and no L1 dispatch.start for that dispatch', SETTLES_WITHIN, async () => {
  const roles = { ...config.roles, engineer: { ...config.roles.engineer, provider: 'nowhere' } };
  const built = makerWorld({ roles });

  const failure = await built.loop.pull().then(() => assert.fail('the stopped pull fulfilled'), (thrown) => thrown);
  const stop = failure.errors.find((each) => each.card === 1 && each.attemptFailures);

  assert.deepEqual(stop.attemptFailures.map(({ status }) => status), ['rejected', 'rejected']);
  assert.deepEqual(stop.attemptFailures.map(({ code }) => code), [NOT_STARTED, NOT_STARTED]);
  const events = built.events();
  const [start] = named(events, 'L3', 'dispatch');
  assert.equal(start.role, 'engineer');
  assert.deepEqual(events.filter((each) => each.layer === 'L1' && each.dispatch === start.dispatch), []);
  const failed = named(events, 'L2', 'maker.failed');
  assert.deepEqual(failed.map(({ card, class: classed }) => ({ card, class: classed })), [{ card: 1, class: 'environment' }, { card: 1, class: 'environment' }]);
  assert.deepEqual(failed.map(({ reason }) => reason), stop.attemptFailures.map(({ reason }) => reason));
  assert.deepEqual(built.agent.runs(), []);
});

// proves R-WORK-6
test('given a card whose maker stand-in exits 0 and the fake forge holds an open pull request from its line of work, the card ends in Review', SETTLES_WITHIN, async () => {
  const built = makerWorld();
  built.agent.plan(1, 'engineer', { pr: true });

  await built.loop.pull();

  assert.deepEqual(await columnsOf(built.fake), { 1: COLUMNS.review });
});

test('given a card whose maker stand-in exits 0 and the fake forge holds no pull request, the card ends in Owner, and the pull\'s answer escalates it naming the card and that no pull request was found', SETTLES_WITHIN, async () => {
  const built = makerWorld();

  const reached = await built.loop.pull();

  assert.deepEqual(await columnsOf(built.fake), { 1: COLUMNS.owner });
  assert.deepEqual(reached.map(({ card, workspace }) => ({ card, workspace })), [{ card: 1, workspace: built.workspace(1) }]);
  assert.equal(reached[0].outcome.value.exit, 0);
  assert.equal(reached[0].settled.value.action, 'escalate');
  assert.match(reached[0].settled.value.reason, /card #1's maker .*no open pull request from its line of work rigger-1\b/);
});

test('given a card whose maker stand-in exits non-zero, the card ends in Coding, and the pull\'s answer names the card and the exit code', SETTLES_WITHIN, async () => {
  const built = makerWorld();
  built.agent.plan(1, 'engineer', { exit: 3 });

  const reached = await built.loop.pull();

  assert.deepEqual(await columnsOf(built.fake), { 1: COLUMNS.coding });
  assert.deepEqual(reached.map(({ card, workspace }) => ({ card, workspace })), [{ card: 1, workspace: built.workspace(1) }]);
  assert.equal(reached[0].outcome.value.exit, 3);
});

/**
 * Opens the FIFO at `path` for writing without blocking and closes it at once, which ends a `read`
 * waiting on it; answers whether it could, which it cannot until a reader has it open.
 */
function opened(path) {
  try {
    closeSync(openSync(path, files.O_WRONLY | files.O_NONBLOCK));
    return true;
  } catch (failure) {
    if (failure.code === 'ENXIO') return false;
    throw failure;
  }
}

/**
 * Cards 1 and 2 claimed in one pull, where the sink refuses card 1's maker dispatch event while
 * card 2's maker runs: card 2's stand-in holds as `plan` says, and card 1 is held at a step, a
 * `read` on a FIFO, until card 2's stand-in holds, so card 1's refusal comes while card 2's maker
 * runs. It answers once card 1's slot is released, which is once its refusal has done all it does:
 * the world, what the refusal saw of card 2's stand-in as `atRefusal`, and the pull, settled on its
 * failure and the L2 transition events recorded in the step its rejection is handled, once the
 * test releases card 2.
 */
async function refusedWhileTwoRuns(t, plan) {
  const gate = join(temporaryDirectory('rigger-maker-gate-'), 'gate');
  execFileSync('/usr/bin/mkfifo', [gate]);
  // However the test ends, the gate is opened at its teardown, so card 1's `read` returns and no
  // step is left waiting on it. Opened for reading and writing, it never blocks, reader or none.
  t.after(() => closeSync(openSync(gate, files.O_RDWR | files.O_NONBLOCK)));
  let atRefusal;
  let built;
  built = makerWorld({
    cards: [1, 2],
    concurrency: 2,
    steps: ['gate'],
    provisioning: { gate: { run: `case "$PWD" in */rigger-1) read _ < '${gate}' || true ;; esac`, required: true } },
    refuse: (context, event, fields) => {
      if (!makerStart(1)(context, event, fields)) return false;
      atRefusal = { held: built.agent.held(2), runs: built.agent.runs().filter((run) => run.card === 2).length, wrote: built.agent.wrote(2) };
      return true;
    },
  });
  built.agent.plan(2, 'engineer', plan);
  let settled = false;
  const pull = built.loop.pull().then(() => assert.fail('the pull settled'), (thrown) => ({ failure: thrown, transitions: named(built.events(), 'L2', 'transition') }));
  pull.then(() => { settled = true; }, () => { settled = true; });
  // Card 2's slot is released once its work has ended, held or not, so a maker that never holds
  // ends this wait too, on the assertion below.
  const released = (number) => named(built.events(), 'L3', 'slot.release').some((event) => event.card === number);
  await until(() => built.agent.held(2) || released(2) || settled, t);
  assert.ok(built.agent.held(2), `card 2's maker never held: ${JSON.stringify(built.events())}`);
  await until(() => opened(gate) || settled, t);
  await until(() => atRefusal !== undefined || settled, t);
  assert.deepEqual(atRefusal, { held: true, runs: 1, wrote: false }, 'card 1\'s refusal came while card 2\'s maker held');
  // Card 1's slot is released only once its work has failed, after whatever its refusal did.
  await until(() => released(1) || settled, t);
  return { built, atRefusal, pull };
}

test('given two cards claimed in one pull, where the sink refuses card 1\'s maker dispatch event while card 2\'s maker runs, card 2\'s outcome reaches L2 before the pull settles and card 2 moves as it says, and the pull\'s failure carries card 2\'s outcome', SETTLES_WITHIN, async (t) => {
  const { built, pull } = await refusedWhileTwoRuns(t, { hold: true, write: true, pr: true });
  assert.equal(built.agent.alive(2), true, 'card 2\'s stand-in was killed after card 1\'s refusal');
  built.agent.release(2);
  const { failure, transitions } = await pull;

  assert.ok(transitions.some((each) => each.card === 2 && each.to === 'review'), JSON.stringify(transitions));
  assert.deepEqual(await columnsOf(built.fake), { 1: COLUMNS.coding, 2: COLUMNS.review });
  assert.deepEqual(failure.reached.map(({ card, workspace }) => ({ card, workspace })), [{ card: 2, workspace: built.workspace(2) }]);
  assert.equal(failure.reached[0].outcome.value.exit, 0);
});

test('in that pull, card 2\'s maker process is not killed by card 1\'s refusal: holding when the refusal came, its stand-in writes a file once released after it', SETTLES_WITHIN, async (t) => {
  const { built, pull } = await refusedWhileTwoRuns(t, { hold: true, write: true });
  assert.equal(built.agent.alive(2), true, 'card 2\'s stand-in was killed after card 1\'s refusal');
  built.agent.release(2);
  const { failure } = await pull;

  assert.equal(built.agent.wrote(2), true, JSON.stringify(failure.reached));
  assert.equal(failure.reached[0]?.outcome.value?.exit, 0, JSON.stringify(failure.reached));
});

/** The maker's scratch directory in a maker world for card `number`: `scratch/rigger-<number>/engineer` beside the workspaces. */
const makerScratch = (built, number) => join(built.directory, 'workspaces', 'scratch', `rigger-${number}`, 'engineer');

/** Whether `each` is L1's start of the maker's dispatch, which runs the agent CLI `claude`. */
const isMakerStart = (each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.command === 'claude';

test('given a card whose maker L3 dispatches through roleDispatch, L1 makes the maker\'s scratch directory after L3\'s dispatch event and before the maker\'s dispatch.start, as the event stream shows, and the dispatch L1 runs records that directory as its scratch directory', SETTLES_WITHIN, async (t) => {
  const built = makerWorld();
  built.agent.plan(1, 'engineer', { hold: true });

  const pulled = built.loop.pull();
  await until(() => built.agent.held(1), t);
  const entries = readGroups(built.directory);
  built.agent.release(1);
  await pulled;

  const events = built.events();
  const l3 = events.findIndex((each) => each.layer === 'L3' && each.event === 'dispatch' && each.role === 'engineer');
  const made = events.findIndex((each) => each.layer === 'L1' && each.event === 'workspace.made' && each.role === 'engineer');
  const start = events.findIndex(isMakerStart);
  assert.ok(l3 >= 0 && l3 < made && made < start, JSON.stringify(events));
  assert.deepEqual({ card: events[made].card, path: events[made].path }, { card: 1, path: makerScratch(built, 1) });
  const maker = entries.filter((entry) => entry.dispatch === events[start].dispatch);
  assert.deepEqual(maker.map((entry) => entry.scratch?.path), [realpathSync.native(makerScratch(built, 1))]);
});

test('given a maker\'s second attempt at one card, L1 makes the scratch directory fresh again, and a file left there during the first attempt is gone before the second attempt\'s dispatch.start', SETTLES_WITHIN, async () => {
  const seen = [];
  let built;
  built = makerWorld({
    onAppend: (context, event, fields) => {
      if (!isMakerStart({ layer: context.layer, event, command: fields.command })) return;
      const left = join(makerScratch(built, 1), 'left.txt');
      seen.push(existsSync(left));
      writeFileSync(left, 'the first attempt\'s\n');
    },
  });

  await built.loop.pull();
  const [item] = (await built.fake.operations.readItems()).filter((each) => each.number === 1);
  await built.fake.operations.moveItem(item.id, COLUMNS.ready);
  await built.loop.pull();

  assert.deepEqual(seen, [false, false], 'the second attempt\'s maker started with the first attempt\'s file in its scratch directory');
  assert.equal(named(built.events(), 'L1', 'workspace.removed').filter((each) => each.path === makerScratch(built, 1)).length, 1);
});

/**
 * A `ps` stand-in in a directory of its own: it records each call's arguments to `ps-calls`
 * beside itself, then runs the real `ps` on them. Answers its path and a read of its record.
 * It is run once before this returns (`warmed`), exiting before its body, so its first exec is not
 * held inside a run.
 */
function recordingPs() {
  const directory = temporaryDirectory('rigger-maker-ps-');
  const path = join(directory, 'ps');
  writeFileSync(path, `#!/bin/sh\n${EXIT_IF_WARMING}\nprintf '%s\\n' "$*" >> '${join(directory, 'ps-calls')}'\nexec /bin/ps "$@"\n`, { mode: 0o755 });
  warmed(path);
  const calls = () => (existsSync(join(directory, 'ps-calls')) ? readFileSync(join(directory, 'ps-calls'), 'utf8').split('\n').filter(Boolean) : []);
  return { path, calls };
}

/**
 * L3's loop over a fake board holding ready card 1, whose kind lists `steps` as `provisioning`
 * declares them, built with `ps` and `readTimeout` where a test gives them, the maker running as a
 * stand-in agent first on the environment's PATH. Answers the loop and the stand-in.
 */
function psWorld({ steps = [], provisioning = {}, ...handed } = {}) {
  const agent = standInAgent();
  const directory = temporaryDirectory('rigger-maker-ps-world-');
  const settings = { ...config, concurrency: 1 };
  const fake = createFakeBoard({ columns: Object.values(COLUMNS), items: [readyCard(1)] });
  const sink = openSink({ directory, run: 'r-ps', now: Date.now });
  const kinds = { change: { ...KINDS.change, provisioning: steps } };
  const decide = (card, outcomes, attempt) => nextAction(card, kinds, undefined, { columns: COLUMNS, roles: settings.roles, provisioning, outcomes, sink, ...attempt });
  const built = loop({
    config: settings, board: handleOn(fake), decide, facts: factsOverNothing(settings, decide), l2: columnChanges({ config: settings, sink, items: fake.operations, reads: readsServing(oneOpenFromEveryLine) }), sink, kill: async () => {}, workspace: makingWorkspaces(join(directory, 'workspaces')), judgeDirectory: makingJudgeDirectories(temporaryDirectory('rigger-judge-directories-')), removeDirectories: async () => {}, state: directory, environment: { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: agent.first() }, run: 'r-ps', ...handed,
  });
  return { loop: built, agent };
}

test('given loop built with a `ps` stand-in, a role\'s dispatch reaches L1 with it: the stand-in records the process table reads L0 made for the maker', SETTLES_WITHIN, async () => {
  const ps = recordingPs();
  const built = psWorld({ host: { ...realHost, ps: ps.path }, readTimeout: 5_000 });

  await built.loop.pull();

  assert.equal(built.agent.runs().length, 1, 'the maker ran');
  assert.ok(ps.calls().length > 0, 'L0 read the process table through the stand-in');
});

test('given loop built with a `ps` stand-in, a step\'s dispatch reaches L1 with it too', SETTLES_WITHIN, async () => {
  const ps = recordingPs();
  const built = psWorld({ host: { ...realHost, ps: ps.path }, steps: ['a'], provisioning: { a: { run: 'true', required: true } } });
  built.agent.plan(1, 'engineer', { exit: 1 });

  await built.loop.pull();

  // The step and the maker each spawn one group, and L0 reads each one's start time through `ps`.
  const starts = ps.calls().filter((call) => /\blstart=/.test(call));
  assert.ok(starts.length >= 2, JSON.stringify(ps.calls()));
});

test('given loop built with neither `ps` nor a read bound, a role\'s dispatch still runs to its end through L0\'s own `ps`, and a stand-in it was not handed records nothing', SETTLES_WITHIN, async () => {
  const ps = recordingPs();
  const built = psWorld();

  await built.loop.pull();

  assert.equal(built.agent.runs().length, 1, 'the maker ran');
  assert.deepEqual(ps.calls(), []);
});

/**
 * A `ps` stand-in whose reads of a start time never answer: it follows a file nothing writes to,
 * by `exec`, so the read L0 gives up on ends with it. Every other read is `ps`'s own.
 * It is run once before this returns (`warmed`), exiting before its body, so its first exec is not
 * held inside a run.
 */
function hangingStartPs() {
  const directory = temporaryDirectory('rigger-maker-ps-hangs-', { beforeRemoval: () => sweep(directory) });
  writeFileSync(join(directory, 'hold'), '');
  const path = join(directory, 'ps');
  writeFileSync(path, `#!/bin/sh\n${EXIT_IF_WARMING}\ncase "$*" in *lstart=*) exec /usr/bin/tail -f '${join(directory, 'hold')}' ;; esac\nexec /bin/ps "$@"\n`, { mode: 0o755 });
  warmed(path);
  return path;
}

/** How long a read is given here, far under L0's own bound of 5,000 ms, which a dropped bound would leave in force. */
const READ_WITHIN = 300;

test('given loop built with a read bound, a role\'s dispatch reaches L1 with it: L0 gives up on a start-time read that never answers within that bound, not its own', SETTLES_WITHIN, async () => {
  const built = psWorld({ host: { ...realHost, ps: hangingStartPs() }, readTimeout: READ_WITHIN });
  const began = performance.now();

  const [reached] = await built.loop.pull();

  const took = performance.now() - began;
  assert.equal(reached.card, 1);
  assert.equal(reached.outcome.status, 'rejected', JSON.stringify(reached.outcome));
  assert.match(reached.outcome.reason.message, /could not read when the leader of group \d+ started/);
  assert.ok(took < READ_TIMEOUT, `the pull took ${took} ms, as long as L0's own bound of ${READ_TIMEOUT} ms`);
});

test('a recording `ps` stand-in, once made, has recorded no call, and its directory holds only itself', () => {
  const ps = recordingPs();

  assert.deepEqual(ps.calls(), []);
  assert.deepEqual(readdirSync(dirname(ps.path)), ['ps']);
});

test('a `ps` stand-in whose start-time reads never answer, once made, has left nothing beside itself and no process running it', () => {
  const path = hangingStartPs();

  assert.deepEqual(readdirSync(dirname(path)).sort(), ['hold', 'ps']);
  assert.deepEqual(running(path), []);
});

import { createHash } from 'node:crypto';
import nativeProcesses from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { lstatSync } from 'node:fs';
import { delimiter, relative } from 'node:path';
import { dispatch as dispatchAccount } from '../src/execution/run.mjs';
import { roleDispatch } from '../src/execution/role.mjs';
import { repositoryAt } from './git-repository.mjs';

/** Hash values before returning them, so a failed assertion cannot print an inherited secret. */
const accountDigest = (value) => createHash('sha256').update(value).digest('hex');

/**
 * A stand-in for both provider CLIs. The probe's empty skill list follows the documented format
 * beside skillsIn in codex.mjs; the session reports Node's real account IDs and environment.
 * No credential is read, and neither stand-in starts another process.
 */
function accountAgent(directory) {
  const bin = join(directory, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'package.json'), JSON.stringify({ type: 'module' }));
  const source = `#!${process.execPath}
// ABOUTME: Reports a dispatched process's account and hashes its environment without reading credentials.
import { createHash } from 'node:crypto';
if (process.env.RIGGER_FIXTURE_WARMING) process.exit(0);
if (process.argv.includes('prompt-input')) {
  console.log(JSON.stringify([{ content: [{ text: '<skills_instructions>\\n### Available skills\\n</skills_instructions>' }] }]));
} else {
  for await (const chunk of process.stdin) { /* Consume L1's prompt before reporting. */ }
  console.log(JSON.stringify({
    uid: process.getuid(), euid: process.geteuid(),
    gid: process.getgid(), egid: process.getegid(),
    groups: process.getgroups(),
    environment: Object.fromEntries(Object.entries(process.env).map(([key, value]) => [key, createHash('sha256').update(value).digest('hex')])),
  }));
}
`;
  for (const name of ['claude', 'codex']) {
    const executable = join(bin, name);
    writeFileSync(executable, source, { mode: 0o755 });
    warmed(executable);
  }
  return bin;
}

/** Observe the native process API's options, including any options the real host itself adds. */
function accountSpawns(t) {
  const calls = [];
  for (const method of ['spawn', 'spawnSync', 'execFile']) {
    const native = nativeProcesses[method];
    nativeProcesses[method] = (...args) => {
      const [program] = args;
      const options = [args[2], args[1]].find((value) => value && typeof value === 'object' && !Array.isArray(value)) ?? {};
      calls.push({ method, program, uid: 'uid' in options, gid: 'gid' in options });
      return native(...args);
    };
    t.after(() => { nativeProcesses[method] = native; syncBuiltinESMExports(); });
  }
  syncBuiltinESMExports();
  return calls;
}

/** All entries below a directory, without following even the Codex auth.json link (A8). */
function accountFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    const stat = lstatSync(path);
    return [{ path, mode: stat.mode }, ...(stat.isDirectory() ? accountFiles(path) : [])];
  });
}

// Host reason: OS behaviour.
// Rigger decision: none; this observes account inheritance, forwarded options and values, and native file modes after real L1 dispatch.
// proves R-SAFE-4
test('R-SAFE-4: real Claude and Codex role dispatch preserve account access', SETTLES_WITHIN, async (t) => {
  const root = realpathSync.native(temporaryDirectory('rigger-account-'));
  const bin = accountAgent(root);
  const saved = process.env;
  process.env = { ...saved, PATH: `${bin}${delimiter}${saved.PATH}`, CLAUDE_CONFIG_DIR: join(root, 'claude-config') };
  mkdirSync(process.env.CLAUDE_CONFIG_DIR);
  // Establish the premise that each adapter-controlled key is absent from the engine itself.
  for (const name of ['RIGGER_DISPATCH', 'CLAUDE_CODE_TMPDIR', 'CODEX_HOME', 'TMPDIR', 'TMPPREFIX']) delete process.env[name];
  t.after(() => { process.env = saved; });
  const engine = { ...process.env };
  const calls = accountSpawns(t);
  // Establish that the observer sees the native no-args overload before trusting A4.
  for (const method of ['spawn', 'spawnSync', 'execFile']) {
    const executable = join(bin, 'claude');
    const options = { uid: process.getuid(), gid: process.getgid(), env: { ...engine, RIGGER_FIXTURE_WARMING: '1' }, stdio: 'ignore' };
    if (method === 'spawnSync') assert.equal(nativeProcesses.spawnSync(executable, options).status, 0, 'A4 observer premise: the synchronous no-args child exited');
    else if (method === 'execFile') await new Promise((resolve, reject) => nativeProcesses.execFile(executable, options, (error) => error ? reject(error) : resolve()));
    else await new Promise((resolve, reject) => {
      const child = nativeProcesses.spawn(executable, options);
      child.once('error', reject);
      child.once('exit', (code) => code === 0 ? resolve() : reject(new Error(`A4 observer premise: child exited ${code}`)));
    });
    assert.deepEqual(calls.at(-1), { method, program: executable, uid: true, gid: true }, `A4 observer premise: ${method}(command, options) records both account keys`);
  }
  calls.length = 0;
  const groups = (values) => [...new Set(values)].sort((left, right) => left - right);
  for (const provider of ['claude', 'codex']) {
    const workspace = realpathSync.native(repositoryAt(join(root, provider), {
      '.claude/agents/engineer.md': 'ABOUTME: Observe this dispatch account.\n',
      '.codex/config.toml': '# ABOUTME: The account fixture declares no external service.\n',
    }));
    const base = join(root, 'scratch', provider);
    const directory = join(workspace, '.rigger');
    const sink = openSink({ directory, run: `account-${provider}`, now: Date.now });
    let prepared;
    await assert.doesNotReject(async () => {
      prepared = await roleDispatch({
        answer: { role: 'engineer', provider, agent: '.claude/agents/engineer.md', tier: 'standard', instruction: 'Observe the dispatch account.\n', evidence: '', timeout: 20_000 },
        cwd: workspace, directory: workspace, scratch: base, repository: workspace,
        env: engine, sink, id: `account-${provider}`, card: 1300,
      });
    }, `${provider}: the real role preparation must succeed before observing account access`);
    const scratch = realpathSync.native(join(base, 'engineer'));
    assert.equal(prepared.scratch, scratch, `${provider}: L1 made the declared scratch directory`);
    let result;
    await assert.doesNotReject(async () => {
      result = await dispatchAccount({ ...prepared, id: `account-${provider}`, card: 1300, directory, sink });
    }, `${provider}: the real account dispatch must start and settle`);
    assert.equal(result.exit, 0, `${provider}: the account observer completed`);
    const observed = JSON.parse(result.stdout.toString('utf8'));
    assert.deepEqual([observed.uid, observed.euid], [process.getuid(), process.geteuid()], `${provider} A1: real and effective uid equal the engine's`);
    assert.deepEqual([observed.gid, observed.egid], [process.getgid(), process.getegid()], `${provider} A2: real and effective gid equal the engine's`);
    assert.deepEqual(groups(observed.groups), groups(process.getgroups()), `${provider} A3: supplementary groups equal the engine's set`);
    const added = { RIGGER_DISPATCH: `account-${provider}`, ...(provider === 'claude' ? { CLAUDE_CODE_TMPDIR: join(workspace, '.claude-tmp') }
      : { CODEX_HOME: join(scratch, 'codex-home'), TMPDIR: join(scratch, 'tmp'), TMPPREFIX: join(scratch, 'tmp', 'zsh') }) };
    const extra = Object.keys(observed.environment).filter((name) => !Object.hasOwn(engine, name)).sort();
    assert.deepEqual(extra, Object.keys(added).sort(), `${provider} A5: only the inventoried adapter variables are added`);
    for (const [name, digest] of Object.entries(observed.environment)) {
      const source = Object.hasOwn(added, name) ? added[name] : engine[name];
      assert.equal(digest, accountDigest(source), `${provider} A5: ${name} comes from its declared path or the engine's own value`);
    }
    const entries = [...accountFiles(workspace), ...accountFiles(scratch)];
    assert.ok(entries.some(({ path }) => path === join(directory, 'groups.json')), `${provider} A6: L1 actually wrote its process record in the work directory`);
    if (provider === 'codex') assert.ok(entries.some(({ path }) => path === join(scratch, 'codex-home', 'config.toml')), 'codex A6: the adapter actually wrote its scratch config');
    for (const { path, mode } of entries) assert.equal(mode & 0o6000, 0, `${provider} A6: ${relative(root, path)} has neither setuid nor setgid`);
  }
  assert.ok(calls.some(({ program }) => program === 'claude') && calls.some(({ program }) => program === 'codex'), 'A4: both providers reached the real host');
  for (const { method, program, uid, gid } of calls) assert.deepEqual({ uid, gid }, { uid: false, gid: false }, `A4: ${method} ${program} carries no uid or gid option`);
});
