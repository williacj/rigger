// ABOUTME: Exercise real maker processes, account inheritance, FIFO isolation and process table wiring.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { closeSync, constants as files, existsSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stepEnvironment, survivingOutcome } from './maker-observations.mjs';
import config from '../rigger.config.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { refusingWrites } from './notice-forge.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { COLUMNS, KINDS, factsOverNothing, handleOn, makingWorkspaces, readyCard } from './loop-world.mjs';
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

import { dispatchWorld, MARK, named, makerStart } from './maker-world.mjs';

// A bound on a test that waits on real processes, so one whose pull never settles fails here
// rather than holding the suite.
const { 60_000: SETTLES_WITHIN } = BOUNDS;

const makerWorld = options => dispatchWorld(standInAgent(), options);

// Host reason: wiring.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: L3 hands a step's dispatch the environment loop was handed, as a variable set only there shows
test('L3 hands a step\'s dispatch the environment loop was handed, as a variable set only there shows', SETTLES_WITHIN, async () => {
  await stepEnvironment(makerWorld);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: L3 hands L1 what roleDispatch answered for L2's role answer, in the card's workspace and under the environment loop was handed, as the stand-in's working directory, its prompt and a variable set only in that environment show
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

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: given two cards claimed in one pull, where the sink refuses card 1's maker dispatch event while card 2's maker runs, card 2's outcome reaches L2 before the pull settles and card 2 moves as it says, and the pull's failure carries card 2's outcome
test('given two cards claimed in one pull, where the sink refuses card 1\'s maker dispatch event while card 2\'s maker runs, card 2\'s outcome reaches L2 before the pull settles and card 2 moves as it says, and the pull\'s failure carries card 2\'s outcome', SETTLES_WITHIN, async (t) => {
  await survivingOutcome(t, refusedWhileTwoRuns);
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: a held second maker completes its write after refusal of the first
test('in that pull, card 2\'s maker process is not killed by card 1\'s refusal: holding when the refusal came, its stand-in writes a file once released after it', SETTLES_WITHIN, async (t) => {
  const { built, pull } = await refusedWhileTwoRuns(t, { hold: true, write: true });
  assert.equal(built.agent.alive(2), true, 'card 2\'s stand-in was killed after card 1\'s refusal');
  built.agent.release(2);
  const { failure } = await pull;

  assert.equal(built.agent.wrote(2), true, JSON.stringify(failure.reached));
  assert.equal(failure.reached[0]?.outcome.value?.exit, 0, JSON.stringify(failure.reached));
});

// Host reason: wiring.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: given a card whose maker L3 dispatches through roleDispatch, L1 makes the maker's scratch directory after L3's dispatch event and before the maker's dispatch.start, as the event stream shows, and the dispatch L1 runs records that directory as its scratch directory
/** The maker's scratch directory in a maker world for card `number` and dispatch `id`: `scratch/rigger-<number>/<its id's first eight digits>` beside the workspaces. */
const makerScratch = (built, number, id) => join(built.directory, 'workspaces', 'scratch', `rigger-${number}`, id.slice(2, 10));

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
  assert.deepEqual({ card: events[made].card, path: events[made].path }, { card: 1, path: makerScratch(built, 1, events[l3].dispatch) });
  const maker = entries.filter((entry) => entry.dispatch === events[start].dispatch);
  assert.deepEqual(maker.map((entry) => entry.scratch?.path), [realpathSync.native(makerScratch(built, 1, events[l3].dispatch))]);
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
    config: settings, board: handleOn(fake), decide, facts: factsOverNothing(settings, decide), l2: columnChanges({ config: settings, sink, items: fake.operations, reads: readsServing(oneOpenFromEveryLine), repositoryWrites: refusingWrites(), board: fake.operations }), sink, kill: async () => {}, workspace: makingWorkspaces(join(directory, 'workspaces')), judgeDirectory: makingJudgeDirectories(temporaryDirectory('rigger-judge-directories-')), removeDirectories: async () => {}, state: directory, environment: { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: agent.first() }, run: 'r-ps', ...handed,
  });
  return { loop: built, agent };
}

// Host reason: wiring.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: a step and its maker read their leader identities through the supplied ps
test('given loop built with a `ps` stand-in, a role\'s dispatch reaches L1 with it: the stand-in records the process table reads L0 made for the maker', SETTLES_WITHIN, async () => {
  const ps = recordingPs();
  const built = psWorld({ host: { ...realHost, ps: ps.path }, readTimeout: 5_000 });

  await built.loop.pull();

  assert.equal(built.agent.runs().length, 1, 'the maker ran');
  assert.ok(ps.calls().length > 0, 'L0 read the process table through the stand-in');
});

// Host reason: wiring.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: a step and its maker read their leader identities through the supplied ps
test('given loop built with a `ps` stand-in, a step\'s dispatch reaches L1 with it too', SETTLES_WITHIN, async () => {
  const ps = recordingPs();
  const built = psWorld({ host: { ...realHost, ps: ps.path }, steps: ['a'], provisioning: { a: { run: 'true', required: true } } });
  built.agent.plan(1, 'engineer', { exit: 1 });

  await built.loop.pull();

  // The step and the maker each spawn one group, and L0 reads each one's start time through `ps`.
  const starts = ps.calls().filter((call) => /\blstart=/.test(call));
  assert.ok(starts.length >= 2, JSON.stringify(ps.calls()));
});

// Host reason: wiring.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: a maker reads its identity using the default ps and bound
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

// Host reason: real deadline.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: a stalled maker identity uses the supplied bound and rejects the dispatch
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

// Host reason: wiring.
// Rigger decision: none; this observes the process fixture warm-up.
// Ordinary fixture counterpart: test/maker-decisions.test.mjs :: a step and its maker read their leader identities through the supplied ps
test('a recording `ps` stand-in, once made, has recorded no call, and its directory holds only itself', () => {
  const ps = recordingPs();

  assert.deepEqual(ps.calls(), []);
  assert.deepEqual(readdirSync(dirname(ps.path)), ['ps']);
});

// Host reason: wiring.
// Rigger decision: none; this observes the process fixture warm-up.
// Ordinary fixture counterpart: test/maker-decisions.test.mjs :: a stalled maker identity uses the supplied bound and rejects the dispatch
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
// Host reason: OS behaviour.
// Ordinary decision counterpart: test/maker-decisions.test.mjs :: L3 hands L1 what roleDispatch answered for L2's role answer, in the card's workspace and under the environment loop was handed, as the stand-in's working directory, its prompt and a variable set only in that environment show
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
    const scratch = realpathSync.native(join(base, 'accountc'));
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

import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readEvents } from '../src/observation/sink.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { gitIn } from './git-repository.mjs';
import { consumerRepository } from './once-consumer.mjs';
import { consumerConfig } from './verb-consumer.mjs';
import { serviceTemporalNow } from './service-consumer.mjs';
import { ownedChild } from './process-fixtures.mjs';
import { COLUMNS as SHOWN, FIELDS, PROJECT, REPO, card as shownCard } from './verb-consumer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).bin.rigger);

// The break: the bin hands L1 nowhere to say what it kept, or the record a killed engine leaves tells nobody.
// Host reason: OS behaviour.
// Ordinary decision counterpart: test/kept-commits.test.mjs :: a maker's commits are kept, and the next maker is told of them, however that maker ended
// proves R-WORK-82, R-WORK-83
test('given the engine killed outright while a maker that has committed runs, the next rigger once prints where it kept the commits and tells its maker of them, and the one after tells its maker nothing', SETTLES_WITHIN, async (t) => {
  const consumer = consumerRepository({ ...consumerConfig(3), temporal: serviceTemporalNow(import.meta.url) });
  const directory = temporaryDirectory('rigger-kept-commits-');
  installFakeGh(directory, { repo: REPO, project: PROJECT, board: { columns: SHOWN, fields: FIELDS, items: [shownCard(10, 'Ready')] } });
  const agent = standInAgent({ 10: { engineer: { hold: true } } });
  const env = { ...process.env, PATH: agent.first(directory + delimiter + process.env.PATH), CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-kept-commits-home-') };
  const engine = spawn(process.execPath, [bin, 'once'], { cwd: consumer, env, stdio: 'ignore' });
  const ended = ownedChild(t, engine, () => sweep(agent.dir));
  await until(() => agent.held(10) || engine.exitCode !== null, t);
  assert.ok(agent.held(10), 'the maker runs');
  const [{ cwd }] = agent.runs();
  writeFileSync(join(cwd, 'work'), 'unfinished\n');
  gitIn(cwd, 'add', 'work');
  gitIn(cwd, 'commit', '-qm', 'unfinished work');
  const tip = gitIn(cwd, 'rev-parse', 'HEAD').trim();
  engine.kill('SIGKILL');
  await ended;

  agent.plan(10, 'engineer', { exit: 1 });
  const again = () => {
    const ran = spawnSync(process.execPath, [bin, 'once'], { cwd: consumer, env, encoding: 'utf8' });
    assert.equal(ran.error, undefined);
    return `${ran.stdout}${ran.stderr}`;
  };
  const printed = again();
  again();

  const ref = `refs/rigger/kept/rigger-10/${tip}`;
  assert.ok(readEvents(join(consumer, '.rigger')).some(({ event }) => event === 'recorded.killed'), 'the premise: the next engine ended the killed one\'s maker');
  assert.ok(printed.includes(`rigger once: card #10: kept 1 commit never pushed, at ${ref}\n`), printed);
  assert.equal(gitIn(consumer, 'rev-parse', ref).trim(), tip);
  const [, told, untold] = agent.runs().map(({ input }) => input);
  assert.ok(told.includes(`left commits that were never pushed, at \`${ref}\`.`), told);
  assert.doesNotMatch(untold, /never pushed/);
});
