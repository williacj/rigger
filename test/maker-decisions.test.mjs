// ABOUTME: Prove maker dispatch decisions and isolation with held logical agents.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readdirSync } from 'node:fs';
import { stepEnvironment, survivingOutcome } from './maker-observations.mjs';
import config from '../rigger.config.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { COLUMNS, KINDS, columnsOf, factsOverNothing, handleOn, readyCard } from './loop-world.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { readGroups } from '../src/execution/groups.mjs';

import { dispatchWorld, MARK, named, makerStart } from './maker-world.mjs';
import { manualClock } from './loop-clock.mjs';
import { loopAgent, controlJudgeCleanup } from './loop-agent.mjs';
import { waitFor } from './loop-world.mjs';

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


controlJudgeCleanup(test);

function makerWorld(options = {}) {
  const clock = manualClock(undefined, { onPause: async () => {} });
  const plans = {};
  const agent = loopAgent(clock, undefined, plans);
  agent.act = (card, role) => plans[card]?.[role];
  agent.alive = card => agent.table.some(row => row.pid === agent.holder(card));
  // Observed on macOS 2026-12-23 with /bin/sh -c 'true' and
  // /bin/sh -c 'printf %s "$RIGGER_STAND_IN_MARK" > mark'. Both exited 0 with
  // empty streams. For the value "captured mark" the file held exactly b'captured mark'.
  agent.step = options.step ?? ((args, cwd, env) => {
    assert.equal(args[0], '-c');
    if (args[1] === 'true') return 0;
    assert.equal(args[1], 'printf %s "$RIGGER_STAND_IN_MARK" > mark');
    writeFileSync(join(cwd, 'mark'), env.RIGGER_STAND_IN_MARK);
    return 0;
  });
  return dispatchWorld(agent, { ...options, clock });
}

test('L3 hands a step\'s dispatch the environment loop was handed, as a variable set only there shows', SETTLES_WITHIN, async () => {
  await stepEnvironment(makerWorld);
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

test('L3 hands L1 what roleDispatch answered for L2\'s role answer, in the card\'s workspace and under the environment loop was handed, as the stand-in\'s working directory, its prompt and a variable set only in that environment show', async (t) => {
  const built = makerWorld();
  const { host } = built.agent;
  const { spawn } = host;
  const calls = [];
  host.spawn = (command, args, options) => {
    calls.push({ command, uid: 'uid' in options, gid: 'gid' in options });
    return spawn(command, args, options);
  };
  const reached = await built.loop.pull();

  await t.test('maker starts preserve the caller account without uid or gid overrides', () => {
    assert.deepEqual(calls.filter(call => call.command === 'claude'), [{ command: 'claude', uid: false, gid: false }]);
  });
  await t.test('workspace, prompt and environment', () => {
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
  await t.test('given a card whose maker stand-in exits 0 and the fake forge holds no pull request, the card ends in Owner, and the pull\'s answer escalates it naming the card and that no pull request was found', async () => {
    assert.deepEqual(await columnsOf(built.fake), { 1: COLUMNS.owner });
    assert.deepEqual(reached.map(({ card, workspace }) => ({ card, workspace })), [{ card: 1, workspace: built.workspace(1) }]);
    assert.equal(reached[0].outcome.value.exit, 0);
    assert.equal(reached[0].settled.value.action, 'escalate');
    assert.match(reached[0].settled.value.reason, /card #1's maker .*no open pull request from its line of work rigger-1\b/);
  });
});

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

test('given a card whose maker stand-in exits non-zero, the card ends in Coding, and the pull\'s answer names the card and the exit code', SETTLES_WITHIN, async () => {
  const built = makerWorld();
  built.agent.plan(1, 'engineer', { exit: 3 });

  const reached = await built.loop.pull();

  assert.deepEqual(await columnsOf(built.fake), { 1: COLUMNS.coding });
  assert.deepEqual(reached.map(({ card, workspace }) => ({ card, workspace })), [{ card: 1, workspace: built.workspace(1) }]);
  assert.equal(reached[0].outcome.value.exit, 3);
});


async function refusedWhileTwoRuns(t, plan) {
  const gate = Promise.withResolvers();
  t.after(gate.resolve);
  let atRefusal;
  let built;
  built = makerWorld({
    cards: [1, 2],
    concurrency: 2,
    steps: ['gate'],
    // Synthetic rendezvous, not a shell program named gate. The native counterpart in
    // maker-dispatch.test.mjs runs /bin/sh -c with a case on the workspace path.
    // Its first card reads the FIFO until release (read || true), the other returns 0.
    step: async (args, cwd) => {
      assert.deepEqual(args, ['-c', 'gate']);
      if (cwd.endsWith('/rigger-1')) await gate.promise;
      return 0;
    },
    provisioning: { gate: { run: 'gate', required: true } },
    refuse: (context, event, fields) => {
      if (!makerStart(1)(context, event, fields)) return false;
      atRefusal = { held: built.agent.held(2), runs: built.agent.runs().filter((run) => run.card === 2).length, wrote: built.agent.wrote(2, 'engineer') };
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
  await waitFor(() => built.agent.held(2) || released(2) || settled);
  assert.ok(built.agent.held(2), `card 2's maker never held: ${JSON.stringify(built.events())}`);
  gate.resolve();
  await waitFor(() => atRefusal !== undefined || settled);
  assert.deepEqual(atRefusal, { held: true, runs: 1, wrote: false }, 'card 1\'s refusal came while card 2\'s maker held');
  // Card 1's slot is released only once its work has failed, after whatever its refusal did.
  await waitFor(() => released(1) || settled);
  return { built, atRefusal, pull };
}

test('given two cards claimed in one pull, where the sink refuses card 1\'s maker dispatch event while card 2\'s maker runs, card 2\'s outcome reaches L2 before the pull settles and card 2 moves as it says, and the pull\'s failure carries card 2\'s outcome', SETTLES_WITHIN, async (t) => {
  await survivingOutcome(t, refusedWhileTwoRuns);
});

test('a held second maker completes its write after refusal of the first', SETTLES_WITHIN, async (t) => {
  const { built, pull } = await refusedWhileTwoRuns(t, { hold: true, write: true });
  assert.equal(built.agent.alive(2), true, 'card 2\'s stand-in was killed after card 1\'s refusal');
  built.agent.release(2);
  const { failure } = await pull;

  assert.equal(built.agent.wrote(2, 'engineer'), true, JSON.stringify(failure.reached));
  assert.equal(failure.reached[0]?.outcome.value?.exit, 0, JSON.stringify(failure.reached));
});

/** The scratch directory of dispatch `id` in a maker world for card `number`: `scratch/rigger-<number>/<its id's first eight digits>` beside the workspaces. */
const makerScratch = (built, number, id) => join(built.directory, 'workspaces', 'scratch', `rigger-${number}`, id.slice(2, 10));

/** Whether `each` is L1's start of the maker's dispatch, which runs the agent CLI `claude`. */
const isMakerStart = (each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.command === 'claude';

test('given a card whose maker L3 dispatches through roleDispatch, L1 makes the maker\'s scratch directory after L3\'s dispatch event and before the maker\'s dispatch.start, as the event stream shows, and the dispatch L1 runs records that directory as its scratch directory', SETTLES_WITHIN, async (t) => {
  const built = makerWorld();
  built.agent.plan(1, 'engineer', { hold: true });

  const pulled = built.loop.pull();
  await waitFor(() => built.agent.held(1));
  const entries = readGroups(built.directory);
  built.agent.release(1);
  await pulled;

  const events = built.events();
  const l3 = events.findIndex((each) => each.layer === 'L3' && each.event === 'dispatch' && each.role === 'engineer');
  const made = events.findIndex((each) => each.layer === 'L1' && each.event === 'workspace.made' && each.role === 'engineer');
  const start = events.findIndex(isMakerStart);
  assert.ok(l3 >= 0 && l3 < made && made < start, JSON.stringify(events));
  assert.deepEqual({ card: events[made].card, path: events[made].path }, { card: 1, path: makerScratch(built, 1, events[l3].dispatch) });
  const maker = entries.filter((entry) => entry.dispatch === events[start].dispatch);
  assert.deepEqual(maker.map((entry) => entry.scratch?.path), [realpathSync.native(makerScratch(built, 1, events[l3].dispatch))]);
});

test('given a maker\'s second attempt at one card, L1 makes it a scratch directory of its own, holding nothing of the first attempt\'s', SETTLES_WITHIN, async () => {
  const seen = [];
  let built;
  built = makerWorld({
    onAppend: (context, event, fields) => {
      if (!isMakerStart({ layer: context.layer, event, command: fields.command })) return;
      const at = makerScratch(built, 1, context.dispatch);
      seen.push([at, readdirSync(at)]);
      writeFileSync(join(at, 'left.txt'), 'the first attempt\'s\n');
    },
  });

  await built.loop.pull();
  const [item] = (await built.fake.operations.readItems()).filter((each) => each.number === 1);
  await built.fake.operations.moveItem(item.id, COLUMNS.ready);
  await built.loop.pull();

  const makers = named(built.events(), 'L3', 'dispatch').filter((each) => each.role === 'engineer').map((each) => makerScratch(built, 1, each.dispatch));
  assert.equal(new Set(makers).size, 2, JSON.stringify(makers));
  assert.deepEqual(seen, makers.map((at) => [at, []]), 'an attempt\'s maker started with a file in its scratch directory');
});

import { publishedRuns } from './stub-claude.mjs';
import { appendFileSync } from 'node:fs';
import { temporaryDirectory } from './temporary-directory.mjs';

test('run observations publish a record only after its terminating newline arrives', () => {
  const directory = temporaryDirectory('rigger-observed-');
  const log = join(directory, 'runs.jsonl');
  writeFileSync(log, '{"card":1}\n{"card":');
  assert.deepEqual(publishedRuns(directory), [{ card: 1 }]);
  appendFileSync(log, '2}\n');
  assert.deepEqual(publishedRuns(directory), [{ card: 1 }, { card: 2 }]);
});

import { READ_TIMEOUT } from '../src/substrate/process.mjs';

function identityReads(built, { custom = true, stalled = false } = {}) {
  const { host } = built.agent;
  const { ps, spawnSync, execFile } = host;
  const seen = [];
  if (custom) host.ps = '/controlled/ps';
  host.spawnSync = (tool, args, options) => {
    if (args.at(-1) === 'lstart=') {
      seen.push({ tool, timeout: options.timeout });
      if (stalled) return { status: null, error: new Error('stalled identity') };
    }
    return spawnSync(tool === host.ps ? ps : tool, args, options);
  };
  host.execFile = (tool, ...args) => execFile(tool === host.ps ? ps : tool, ...args);
  return seen;
}

test('a step and its maker read their leader identities through the supplied ps', async () => {
  const built = makerWorld({ steps: ['a'], provisioning: { a: { run: 'true', required: true } }, readTimeout: 317 });
  const seen = identityReads(built);
  assert.deepEqual(seen, []);
  await built.loop.pull();
  assert.equal(built.agent.runs().length, 1);
  assert.deepEqual(seen, Array.from({ length: 2 }, () => ({ tool: '/controlled/ps', timeout: 317 })));
});

test('a stalled maker identity uses the supplied bound and rejects the dispatch', async () => {
  const built = makerWorld({ readTimeout: 300 });
  const seen = identityReads(built, { stalled: true });
  assert.deepEqual(seen, []);
  const [reached] = await built.loop.pull();
  assert.equal(reached.outcome.status, 'rejected');
  assert.match(reached.outcome.reason.message, /could not read when the leader of group \d+ started/);
  assert.ok(seen.length > 0);
  for (const read of seen) assert.deepEqual(read, { tool: '/controlled/ps', timeout: 300 });
});

test('a maker reads its identity using the default ps and bound', async () => {
  const built = makerWorld();
  const seen = identityReads(built, { custom: false });
  await built.loop.pull();
  assert.equal(built.agent.runs().length, 1);
  assert.deepEqual(seen, [{ tool: built.agent.host.ps, timeout: READ_TIMEOUT }]);
});
