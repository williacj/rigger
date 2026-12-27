// ABOUTME: Verifies native stand-in execution, containment and teardown in the loop harness.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drive, endStandIns, positive, settledOf, world } from './loop-world.mjs';
import { BACKSTOP, alive, running, sweep } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const SETTLES_WITHIN = { timeout: BACKSTOP };

// The world's held maker, as `world` describes it.

/** The events of `layer` named `event` among `events`. */
const named = (events, layer, event) => events.filter((each) => each.layer === layer && each.event === event);

// Host reason: OS behaviour.
// Rigger decision: none; the claim concerns the loop test harness and its real child processes.
test('the world\'s held maker is a stand-in process run through L1: every card the world dispatched has its L1 dispatch.start and dispatch.end under its maker\'s dispatch id, and its stand-in ran in its workspace', SETTLES_WITHIN, async () => {
  const built = world({ cards: [1, 2, 3], concurrency: 2 });

  await drive(built);

  const events = built.events();
  const makers = named(events, 'L3', 'dispatch').filter((each) => each.role !== undefined);
  assert.deepEqual(makers.map((each) => each.card).sort(), [1, 2, 3]);
  for (const maker of makers) {
    const own = events.filter((each) => each.layer === 'L1' && each.dispatch === maker.dispatch).map((each) => each.event);
    assert.deepEqual(own, ['workspace.made', 'dispatch.start', 'dispatch.end'], `card ${maker.card}: ${JSON.stringify(events)}`);
  }
  assert.deepEqual(built.agent.runs().map((run) => run.card).sort(), [1, 2, 3]);
  assert.deepEqual(built.agent.runs().map((run) => run.role), ['engineer', 'engineer', 'engineer']);
  // A world handed a null workspace makes its maker's workspace itself, as one handed none does.
  // The timers its dispatch arms are the mock's, so these lines arm none.
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  try {
    const defaulted = world({ cards: [1], concurrency: 1, workspace: null, makerHold: false });
    const pull = defaulted.loop.pull();
    const ended = settledOf(pull);
    await positive(() => defaulted.workspaceFailures.length > 0 || defaulted.dispatches.started.length > 0 || ended());
    assert.deepEqual(defaulted.workspaceFailures.map((failure) => failure.message), [], 'a null workspace selects the world\'s own');
    await pull;
    assert.deepEqual(defaulted.dispatches.started, [1]);
  } finally {
    mock.timers.reset();
  }
});

// Host reason: OS behaviour.
// Rigger decision: none; the claim concerns the loop test harness and its real child processes.
test('given a held stand-in released while its group is still being contained, drive does not release the next round until that card\'s slot.release is recorded', SETTLES_WITHIN, async () => {
  // Card 1's stand-in leaves a process outside its group holding its output open, so L0 contains
  // card 1 for its output bound, a second, before its census kills that process. Cards 1 and 2
  // are released together, card 2's slot frees and card 3 is pulled and held while card 1 is
  // contained. Each release drive makes records the slot releases tried by then.
  const built = world({ cards: [1, 2, 3], concurrency: 2 });
  const plan = built.agent.plan;
  built.agent.plan = (card, role, act) => plan(card, role, card === 1 ? { ...act, leave: true } : act);
  const rounds = [];
  const releaseAll = built.dispatches.releaseAll;
  built.dispatches.releaseAll = () => {
    rounds.push({ holding: built.dispatches.holding(), released: built.attempts.filter((each) => each.event === 'slot.release').map((each) => each.card) });
    releaseAll();
  };

  await drive(built);

  const third = rounds.find((round) => round.holding.includes(3));
  assert.ok(third, JSON.stringify(rounds));
  assert.ok(third.released.includes(1), `card 3 was released before card 1's slot.release was recorded: ${JSON.stringify(rounds)}`);
  assert.equal(existsSync(join(built.agent.dir, 'left-1')), true, 'card 1\'s stand-in left a process');
});

// Host reason: OS behaviour.
// Rigger decision: none; the claim concerns the loop test harness and its real child processes.
test('endStandIns ends every stand-in a world made in a scratch directory its caller gave, for a caller with no test to end them', SETTLES_WITHIN, async () => {
  // Its teardown ends what this test failed to, so a failure here ends rather than hangs.
  const scratch = temporaryDirectory('rigger-loop-world-given-', { beforeRemoval: () => sweep(scratch) });
  const built = world({ cards: [1], concurrency: 1, scratch });
  const pull = built.loop.pull();
  pull.catch(() => {});
  await positive(() => built.dispatches.held() === 1);
  const pid = built.agent.holder(1);

  endStandIns();

  await positive(() => !alive(pid));
  assert.deepEqual(running(scratch), []);
  await pull.catch(() => {});
});

/**
 * The source of a test file whose one test holds a world's maker, writes its pid, and then fails.
 * A teardown hook of its own, registered after the world's, writes to `aliveFile` whether that
 * maker is alive once the world's teardown has run, before the child's own exit can end it.
 */
const failingWorld = (harness, fixtures, pidFile, aliveFile) => [
  "import { test } from 'node:test';",
  "import { writeFileSync } from 'node:fs';",
  `const { positive, world } = await import(${JSON.stringify(harness)});`,
  `const { alive } = await import(${JSON.stringify(fixtures)});`,
  "test('a world that fails while its maker is held', async (t) => {",
  '  const built = world({ cards: [1], concurrency: 1 });',
  '  built.loop.pull().catch(() => {});',
  '  await positive(() => built.dispatches.held() === 1);',
  '  const pid = built.agent.holder(1);',
  `  writeFileSync(${JSON.stringify(pidFile)}, String(pid));`,
  `  t.after(() => writeFileSync(${JSON.stringify(aliveFile)}, String(alive(pid))));`,
  "  throw new Error('this world fails');",
  '});',
  '',
].join('\n');

// Host reason: OS behaviour.
// Rigger decision: none; the claim concerns the loop test harness and its real child processes.
test('every stand-in a failing test\'s worlds started is gone once that test has ended', SETTLES_WITHIN, () => {
  const directory = temporaryDirectory('rigger-loop-world-failing-');
  // The child's TMPDIR, whose teardown here ends whatever the child's own teardown left.
  const temporary = temporaryDirectory('rigger-loop-world-tmp-', { beforeRemoval: () => sweep(temporary) });
  const pidFile = join(directory, 'held.pid');
  const file = join(directory, 'failing.test.mjs');
  const aliveFile = join(directory, 'alive-after-teardown');
  writeFileSync(file, failingWorld(new URL('./loop-world.mjs', import.meta.url).href, new URL('./process-fixtures.mjs', import.meta.url).href, pidFile, aliveFile));

  // A child inheriting `NODE_TEST_CONTEXT` would report to this run rather than run its own.
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  // `--test-force-exit` ends the child once its tests and their teardown are done, so a stand-in
  // the teardown left alive is seen alive here rather than holding the child open.
  const ran = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=spec', file], { cwd: directory, encoding: 'utf8', env: { ...env, TMPDIR: temporary }, timeout: BACKSTOP });

  assert.equal(ran.status, 1, ran.stdout + ran.stderr);
  assert.match(ran.stdout, /this world fails/);
  const pid = Number(readFileSync(pidFile, 'utf8'));
  // A teardown hook that throws stops every hook after it, the one writing this file included.
  const afterTeardown = existsSync(aliveFile) ? readFileSync(aliveFile, 'utf8') : 'unwritten, as a teardown hook before it threw';
  assert.equal(afterTeardown, 'false', `whether the stand-in ${pid} was alive once its test's teardown had run: ${afterTeardown}\n${ran.stdout}`);
  assert.ok(pid > 1, `the failing test held a stand-in: ${pid}`);
  assert.equal(alive(pid), false, `the stand-in ${pid} outlived its test`);
  assert.deepEqual(running(temporary), []);
});

import fs from 'node:fs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { standInCodex } from './stub-claude.mjs';
import { immediateClock, manualClock } from './loop-clock.mjs';
import { gitIn, worktreeAt } from './git-repository.mjs';
import { readyCard, makingWorkspaces } from './loop-world.mjs';

// An actual adapter recording refusal must not become an under-claim host-failure attempt.
// Host reason: OS behaviour.
// Ordinary decision counterpart: test/loop.test.mjs :: a no-clock maker whose adapter wraps a refused probe kill as NOT_STARTED defers without charging a host attempt
// proves R-RECORD-9
test('a no-clock maker whose adapter wraps a refused probe kill as NOT_STARTED defers without charging a host attempt', SETTLES_WITHIN, async (t) => {
  const stand = standInCodex();
  const probePids = join(stand.dir, 'probe-pids');
  const sessions = join(stand.dir, 'sessions');
  // The documented debug prompt-input probe records readiness before awaiting filesystem events.
  fs.writeFileSync(join(stand.dir, 'codex'), [
    `#!${process.execPath}`,
    '// ABOUTME: Records probe readiness and waits for filesystem events without arming a timer.',
    "import { appendFileSync, watch } from 'node:fs';",
    "if (process.argv.includes('debug') && process.argv.includes('prompt-input')) {",
    `watch(${JSON.stringify(stand.dir)}, () => {});`,
    `appendFileSync(${JSON.stringify(probePids)}, String(process.pid) + '\\n');`,
    '} else {',
    `appendFileSync(${JSON.stringify(sessions)}, 'session\\n');`,
    '}',
  ].join('\n'));
  const probes = () => fs.existsSync(probePids) ? fs.readFileSync(probePids, 'utf8').split('\n').slice(0, -1).map(Number) : [];
  fs.writeFileSync(probePids, '');
  assert.deepEqual(probes(), [], 'an opened but unwritten PID file is not probe readiness');
  fs.writeFileSync(probePids, '12');
  assert.deepEqual(probes(), [], 'an incomplete PID record is not probe readiness');
  fs.writeFileSync(probePids, '');
  const formerPath = process.env.PATH;
  process.env.PATH = stand.first();
  t.after(() => { process.env.PATH = formerPath; });
  const making = makingWorkspaces(temporaryDirectory('rigger-adapter-refusal-'));
  const previous = realHost.clock;
  const clock = immediateClock(manualClock());
  realHost.clock = clock;
  t.after(() => { realHost.clock = previous; });
  const built = world({ clock, host: { ...realHost, clock }, cards: [{ ...readyCard(42), labels: ['type:change', 'maker:codex'] }, 95], concurrency: 1, makerHold: false,
    workspace: async (number) => {
      const made = await making(number);
      if (number === 42 && !fs.existsSync(join(made.path, '.git'))) {
        gitIn(made.repository, 'commit', '--allow-empty', '-m', 'fixture');
        fs.rmSync(made.path, { recursive: true });
        worktreeAt(made.repository, made.path, 'rigger-42');
      }
      fs.mkdirSync(join(made.path, '.claude', 'agents'), { recursive: true });
      fs.writeFileSync(join(made.path, '.claude', 'agents', 'engineer.md'), '---\nname: engineer\n---\n# Engineer\n');
      return made;
    },
  });

  const emitter = built.sink.emitter.bind(built.sink);
  let refused = 0;
  built.sink.emitter = (context) => {
    const actual = emitter(context);
    return { emit: (event, fields) => {
      if (context.card === 42 && context.layer === 'L0' && event.endsWith('.killed')) { refused += 1; throw new Error('probe kill record remains refused'); }
      return actual.emit(event, fields);
    } };
  };
  const running = built.loop.run();
  running.catch(() => {});
  const ended = settledOf(running);
  // The stand-in's recorded probe is readiness; advancing the injected clock expires its bound.
  for (let probe = 1; probe <= 2; probe += 1) {
    await positive(() => ended() || probes().length >= probe);
    if (ended()) break;
    assert.ok(probes().every((pid) => Number.isSafeInteger(pid) && pid > 0), 'probe readiness records actual positive process IDs');
    await clock.advance(clock.now() + 60_000);
  }
  await positive(() => ended());
  const result = await running.then((value) => ({ value }), (failure) => ({ failure, value: failure.reached }));
  assert.equal(probes().length, 1, 'terminal adapter recording refusal must not retry the probe');
  assert.ok(refused > 0, 'the actual probe kill reached the refusing sink');
  assert.deepEqual(built.events().filter(({ card, event }) => card === 42 && (event === 'attempt.failed' || event === 'attempt.decided')), [], 'the terminal refusal spends no host-failure attempt');
  const first = result.value.find(({ card }) => card === 42);
  assert.equal(first.outcome.reason.code, 'NOT_STARTED');
  assert.deepEqual(first.outcome.reason.startCause, { kind: 'event-unrecorded' });
  assert.equal(first.outcome.reason.cause.code, EVENT_REFUSED, 'L1 retains the actual recording provenance');
  assert.equal(fs.existsSync(sessions), false, 'no Codex agent session starts');
  assert.deepEqual(built.agent.runs().map(({ card }) => card), [95], 'the freed slot still reaches the peer maker');
  assert.equal(built.events().some(({ event }) => event === 'admission.close'), false);
});

import childProcess from 'node:child_process';
import { withFirstOnPath } from './process-fixtures.mjs';
import { standInAgent } from './stub-claude.mjs';
import { releasingHolds } from './kept-up-verb-world.mjs';
import { keptUpTrace } from './l7-trace.mjs';

/**
 * A stand-in for the `run` verb, keeping its contract for a stopped run: it ends once the claim in
 * flight finishes (src/scheduling/loop.mjs, `run`), here card #10's maker, which it starts only
 * once the stop has fired and the stopping call has returned, as a maker whose start was slow
 * under load does. It answers as `run` answers a stopped run with nothing left to write.
 */
const verbWithLateMaker = ({ stop }) => new Promise((resolve, reject) => {
  stop.addEventListener('abort', () => setImmediate(() => {
    const maker = childProcess.spawn('claude', ['--append-system-prompt-file', 'engineer.md'], { stdio: ['pipe', 'ignore', 'ignore'] });
    maker.once('error', reject);
    maker.once('close', (code) => resolve({ text: '', code }));
    maker.stdin.end('The work for card #10.');
  }), { once: true });
});

// A harness diagnostic (#1615): no requirement describes how a test ends its verb world.
// Host reason: OS behaviour.
// Rigger decision: none; fixture teardown must release a real child that starts after stop.
test('the teardown of a kept-up verb world releases a maker that holds only after the teardown stopped the verb', async () => {
  const trace = keptUpTrace('teardown releases a late hold');
  const plan = { 10: { engineer: { hold: true } } };
  const agent = standInAgent(plan);
  const controller = new AbortController();
  let answered = false;
  const running = withFirstOnPath(agent.dir, () => verbWithLateMaker({ stop: controller.signal })).finally(() => { answered = true; });
  const ended = async () => {
    controller.abort();
    await releasingHolds(agent, plan, () => answered);
  };
  // The teardown L7 and L14 use stops the verb and looks for a hold within its first, synchronous
  // turn; the maker starts after that turn, and holds.
  await trace('endHeldVerb', ended());
  assert.deepEqual(await trace('running', running), { text: '', code: 0 }, 'the verb answered once its maker, released, exited');
  assert.equal(agent.held(10), false, 'no maker still holds');
});

import { reportWorld } from './clock-report-world.mjs';
import { keptUp } from './kept-up-run.mjs';

// Host reason: real deadline.
// Ordinary decision counterpart: test/loop.test.mjs :: J1: run fires a due report occurrence while a claim is held
test('J16: the default clock fires a report while a claim holds run open', async () => {
  const built = reportWorld(undefined);
  const { stop } = keptUp(built);
  try {
    await positive(() => built.dispatches.held() === 1, BACKSTOP);
    await positive(() => built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job'), BACKSTOP);
    assert.equal(built.l3Events().filter(({ trigger }) => trigger === 'clock').length, 1);
  } finally {
    built.dispatches.releaseAll();
    await stop();
  }
});
