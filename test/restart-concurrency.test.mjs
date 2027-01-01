// ABOUTME: Tests that `rigger run`, installed from a tarball, holds its concurrency across a restart
// after it was killed outright while makers that never exit ran, each leaving a grandchild outside
// its group: the restart ends all of them before it reads the board, and the default N is three.

import { LSOF } from '../src/substrate/process.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import template from '../templates/rigger.config.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { columnsOf } from './claim-world.mjs';
import { gitIn, repositoryAt, withOrigin } from './git-repository.mjs';
import { installFromTarball } from './installed-rigger.mjs';
import { ended, fixture, holding, processState, read, TAIL, until } from './process-fixtures.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { standInAgent } from './stub-claude.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { agentFiles } from './verb-consumer.mjs';
import { historyOf, onClient, runsOf, serviceTemporalNow } from './service-consumer.mjs';

// A bound on each test alone, so that a run which never reaches the state a test waits for fails
// here rather than holding the suite.
const { 60_000: SETTLES_WITHIN } = BOUNDS;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * This checkout packed and installed once for the file, outside the checkout (`R-SAFE-5`), in a
 * directory made at the file's top level, so it is removed once all of the file's tests have ended.
 */
const installed = installFromTarball(root, temporaryDirectory('rigger-restart-concurrency-installed-'));

/** The consumer's repository and board: not this repository's, so no line here reads as board 6. */
const REPO = 'acme/widgets';
const PROJECT = 3;

/** A ready card the template's `change` kind selects, with an acceptance the form check admits. */
const card = (number) => ({
  type: 'issue', repository: REPO, number, title: `Card ${number}`, labels: ['type:change'], column: template.board.columns.ready,
  body: '## Acceptance\n\n- The widget turns blue when pressed.\n',
});

/** Four pullable cards. */
const CARDS = [10, 20, 30, 40];

/** The template's kinds with no provisioning step, so each card's one dispatch before its judges is its maker. */
const KINDS = Object.fromEntries(Object.entries(template.kinds).map(([name, kind]) => [name, { ...kind, provisioning: [] }]));

/** The consumer's config, claiming through `temporal`, and declaring `concurrency` where it is given and no `concurrency` at all where it is not. */
function settings(concurrency, temporal) {
  const { concurrency: declared, ...rest } = { ...template, repo: REPO, board: { ...template.board, project: PROJECT }, temporal, kinds: KINDS };
  return concurrency === undefined ? rest : { ...rest, concurrency };
}

/** Writes the consumer's config in `repository`, declaring `concurrency` and `temporal` as `settings` does. */
const configure = (repository, concurrency, temporal) => writeFileSync(join(repository, 'rigger.config.mjs'), `export default ${JSON.stringify(settings(concurrency, temporal))};\n`);

/**
 * Whether `pid` is alive: in the process table and not a zombie, as `ps` reads its state. A zombie's
 * state starts with `Z`, and a pid the table no longer holds reads as nothing.
 */
function living(pid, stateOf = processState) {
  const state = stateOf(pid);
  return state !== '' && !state.startsWith('Z');
}

/**
 * The process group `ps` reads for `pid`, as a number, or undefined where the table holds no such
 * process.
 */
function groupOf(pid) {
  const printed = spawnSync('/bin/ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim();
  return printed === '' ? undefined : Number(printed);
}

/**
 * The real path of the working directory `lsof` reads for each process of this user, by pid, for
 * a census by working directory.
 */
function workingDirectories() {
  const printed = spawnSync(LSOF, ['-a', '-d', 'cwd', '-u', String(process.getuid()), '-Fpn'], { env: process.env, encoding: 'utf8' }).stdout;
  const directories = new Map();
  let pid;
  for (const line of printed.split('\n')) {
    if (line.startsWith('p')) pid = Number(line.slice(1));
    if (line.startsWith('n')) directories.set(pid, line.slice(1));
  }
  return directories;
}

/** Waits for recorded processes to end, then checks them and the world's working directories. */
async function assertWorldCleared(recorded, under, { stateOf = processState, directoriesOf = workingDirectories } = {}) {
  const bound = AbortSignal.timeout(10_000);
  try {
    await until(() => [...recorded.keys()].every((pid) => !living(pid, stateOf)), { signal: bound });
  } catch (error) {
    if (error.cause !== bound.reason) throw error;
  }
  const left = [...recorded].filter(([pid]) => living(pid, stateOf)).map(([pid, what]) => `${what} ${pid} (${stateOf(pid)})`);
  assert.deepEqual(left, [], 'a process the test recorded is alive after its teardown');
  const working = [...directoriesOf()].filter(([, cwd]) => under.some((each) => cwd === each || cwd.startsWith(`${each}/`)));
  assert.deepEqual(working, [], 'a process works under the test\'s directories after its teardown');
}

/**
 * A consumer's world for the test `t`: a repository holding the consumer's config under
 * `concurrency`, claiming through `temporal`, a Namespace of its own unless given, its main line on
 * `main`, with a local bare `origin`; a fake `gh` holding `cards`, the four unless given, over that `origin`; a stand-in agent acting as `plan` says; and a `gh` in `first/` that,
 * on its first call alone, records the state `ps` reads for each pid listed in `watched`, then
 * answers as the fake.
 *
 * `started` holds every engine the test starts, and `recorded` every pid the test learns, each
 * under what it is. The world's teardown ends each engine, and the sweeps of the scratch directory
 * and of the stand-in's directory end every process naming either. Its last hook, registered after
 * theirs, asserts that no recorded pid is alive, and that no process works under either directory,
 * as `ps` and `lsof` read them.
 */
function worldIn(t, concurrency, plan, { cards = CARDS, temporal = serviceTemporalNow(import.meta.url) } = {}) {
  const started = [];
  t.after(() => Promise.all(started.map(ended)));
  const directory = holding(t);
  const agent = standInAgent(plan);
  const recorded = new Map();
  t.after(async () => {
    const under = [directory, realpathSync(agent.dir)];
    await assertWorldCleared(recorded, under);
  });
  const repository = repositoryAt(join(directory, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings(concurrency, temporal))};\n`, ...agentFiles(settings(concurrency, temporal)) });
  gitIn(repository, 'branch', '-M', 'main');
  const origin = join(directory, 'origin.git');
  withOrigin(repository, origin);
  mkdirSync(join(directory, 'fake'));
  const fake = installFakeGh(join(directory, 'fake'), {
    repo: REPO, project: PROJECT, origin,
    board: { columns: Object.values(template.board.columns), fields: [{ name: template.board.priority.field, options: template.board.priority.options }], items: cards.map(card) },
  });
  mkdirSync(join(directory, 'first'));
  writeFileSync(join(directory, 'watched'), '');
  fixture(join(directory, 'first'), 'gh', [
    'if [ ! -f "$here/first-call" ]; then',
    '  while read -r name pid; do printf \'%s %s %s\\n\' "$name" "$pid" "$(/bin/ps -o stat= -p "$pid")"; done < "$here/../watched" > "$here/first-call.tmp"',
    '  printf \'call %s\\n\' "$*" >> "$here/first-call.tmp"',
    '  /bin/mv "$here/first-call.tmp" "$here/first-call"',
    'fi',
    `exec '${fake.gh}' "$@"`,
  ].join('\n'));
  return { directory, repository, fake, agent, started, recorded, temporal, state: join(repository, '.rigger') };
}

/**
 * Starts the installed `rigger run` in `world`'s repository, with the fake `gh` and the stand-in
 * agent on its path ahead of node and git alone, and with the recording `gh` in `first/` ahead of
 * them all where `first` is set. Registers it for the world's teardown and records its pid.
 */
function startRun(world, { first = false } = {}) {
  const path = [...(first ? [join(world.directory, 'first')] : []), join(world.directory, 'fake'), world.agent.dir, installed.path].join(delimiter);
  const engine = spawn(installed.rigger, ['run'], { cwd: world.repository, env: { ...process.env, PATH: path }, stdio: ['ignore', 'ignore', 'pipe'] });
  world.started.push(engine);
  world.recorded.set(engine.pid, 'the engine');
  engine.said = '';
  engine.stderr.on('data', (chunk) => { engine.said += chunk; });
  return engine;
}

/** The stand-in's runs in the maker's role, oldest first, leaving out the first `from`, each with its card and pid. */
const makersAfter = (world, from = 0) => world.agent.runs().filter((run) => run.role === 'engineer').slice(from);

/** Whether the dispatch record in `world`'s state directory names `pid` as a group. */
const groupRecorded = (world, pid) => readGroups(world.state).some((entry) => entry.group === pid);

/**
 * Whether the maker `run` is held: its stand-in has said it holds, under its own pid, is alive as
 * the process table reads it, and the dispatch record names its group.
 */
const held = (world, run) => world.agent.holder(run.card) === run.pid && living(run.pid) && groupRecorded(world, run.pid);

/**
 * Sends `engine` SIGKILL once `ready` holds, checked on each turn, and settles once it has exited.
 * Fails naming what the engine said where it exited before `ready` held.
 */
async function killedOnce(t, engine, ready, what) {
  const exited = once(engine, 'exit');
  await until(() => ready() || engine.exitCode !== null, t);
  assert.equal(engine.exitCode, null, `the engine exited before ${what}: ${engine.said}`);
  engine.kill('SIGKILL');
  await exited;
}

/**
 * The events of the `index`th run to record in `world`'s stream, counting from 0 by the order each
 * run's first event was recorded, in the order recorded.
 */
function runRecord(world, index) {
  const events = readEvents(world.state);
  const runs = [...new Set(events.map((event) => event.run))];
  assert.ok(runs[index], `the stream holds no run at ${index}: ${JSON.stringify(events)}`);
  return events.filter((event) => event.run === runs[index]);
}

/** The L3 `pull` events among `events`. */
const pullsIn = (events) => events.filter((event) => event.layer === 'L3' && event.event === 'pull');

/**
 * The most L1 dispatch intervals open at once among `events`: each `dispatch.start` opens its
 * dispatch's interval and its `dispatch.end` closes it, in the order recorded, and an interval with
 * no end stays open to the record's end.
 */
function mostOverlapping(events) {
  const open = new Set();
  let most = 0;
  for (const event of events.filter((each) => each.layer === 'L1')) {
    if (event.event === 'dispatch.start') open.add(event.dispatch);
    if (event.event === 'dispatch.end') open.delete(event.dispatch);
    most = Math.max(most, open.size);
  }
  return most;
}

/** Each card's plan: a grandchild left in the workspace's root for 10 and 30, in a subdirectory for 20 and 40, and a hold. */
const ORPHANING = { 10: { engineer: { orphanIn: '.', hold: true } }, 20: { engineer: { orphanIn: 'sub/deeper', hold: true } }, 30: { engineer: { orphanIn: '.', hold: true } }, 40: { engineer: { orphanIn: 'sub/deeper', hold: true } } };

/** Where `card`'s workspace lies for `world`, as the default root and the template's topic name it. */
const workspaceOf = (world, number) => join(realpathSync(world.directory), 'widgets-worktrees', `rigger-${number}`);

/**
 * The run under N 2 over `world`, killed outright once both makers' stand-ins hold and both
 * grandchildren are alive, each intermediate having exited. Settles on each maker, with its card,
 * its stand-in's pid, its intermediate's and its grandchild's.
 */
async function killedAtTwo(t, world) {
  const engine = startRun(world);
  const makers = () => makersAfter(world).map((run) => ({ card: run.card, standIn: run.pid, intermediate: world.agent.intermediate(run.card), grandchild: world.agent.orphan(run.card), run }));
  const settledAtTwo = () => {
    const now = makers();
    for (const maker of now) for (const role of ['standIn', 'intermediate', 'grandchild']) if (maker[role] !== undefined) world.recorded.set(maker[role], `card #${maker.card}'s ${role}`);
    return now.length >= 2 && now.every((maker) => held(world, maker.run) && maker.grandchild !== undefined && living(maker.grandchild) && maker.intermediate !== undefined && !living(maker.intermediate));
  };
  await killedOnce(t, engine, settledAtTwo, 'both stand-ins held with their grandchildren alive and their intermediates exited');
  return makers();
}

// proves R-SCHED-2, R-STATE-10, R-STATE-12
test('given four pullable cards and N 2, the installed run killed outright while two makers that never exit each left a grandchild outside its group pulled two cards, and a restart under N 1 ends all four processes before its first board read, records each kill, and works one card', SETTLES_WITHIN, async (t) => {
  // The killed makers' dispatches end at a heartbeat timeout the test waits out, so it is brisk.
  const world = worldIn(t, 2, ORPHANING, { temporal: briskService() });

  const makers = await killedAtTwo(t, world);

  // Items 7 and 8: the killed run's record is complete, since no maker exited and so no slot freed.
  const killed = runRecord(world, 0);
  const pulls = pullsIn(killed);
  assert.equal(pulls.length, 2, JSON.stringify(killed));
  for (const pull of pulls) assert.ok(pull.inFlight <= 2, JSON.stringify(pull));
  assert.equal(killed.filter((event) => event.layer === 'L1' && event.event === 'dispatch.start').length, 2, JSON.stringify(killed));
  assert.ok(mostOverlapping(killed) <= 2, JSON.stringify(killed));

  // Items 2 to 5, read as the kill was sent: each stand-in alive in its own recorded group, its
  // grandchild alive outside that group, working in its card's workspace, and its intermediate gone.
  assert.deepEqual(makers.map((maker) => ORPHANING[maker.card].engineer.orphanIn).sort(), ['.', 'sub/deeper'], `the held cards ${makers.map((maker) => maker.card)} are not one of each`);
  const directories = workingDirectories();
  for (const maker of makers) {
    assert.notEqual(groupOf(maker.grandchild), groupOf(maker.standIn), `card #${maker.card}'s grandchild is in its stand-in's group`);
    assert.equal(directories.get(maker.grandchild), join(workspaceOf(world, maker.card), ORPHANING[maker.card].engineer.orphanIn), `card #${maker.card}'s grandchild works elsewhere`);
    assert.equal(living(maker.standIn), true, `card #${maker.card}'s stand-in did not outlive the engine`);
    assert.equal(living(maker.grandchild), true, `card #${maker.card}'s grandchild did not outlive the engine`);
  }

  // Item 9: the restart under N 1, against the same repository and board.
  const watched = makers.flatMap((maker) => [['stand-in', maker.standIn], ['grandchild', maker.grandchild]]);
  writeFileSync(join(world.directory, 'watched'), watched.map(([name, pid]) => `${name} ${pid}\n`).join(''));
  configure(world.repository, 1, world.temporal);
  for (const number of CARDS) world.agent.plan(number, 'engineer', { hold: true });
  const before = makersAfter(world).length;
  const restarted = startRun(world, { first: true });

  // Item 10: none of the four is alive at the restart's first board read, a zombie counting as not.
  // Read as soon as the recording `gh` has written it, before anything else the restart does.
  const recording = join(world.directory, 'first', 'first-call');
  await until(() => existsSync(recording) || restarted.exitCode !== null, t);
  assert.ok(existsSync(recording), `the restart exited before its first forge call: ${restarted.said}`);
  const first = read(join(world.directory, 'first'), 'first-call').split('\n');
  assert.match(first.at(-1), /^call api graphql /, 'the first call is not a board read');
  const states = first.slice(0, -1).map((line) => line.trim().split(/\s+/));
  assert.deepEqual(states.map(([name, pid]) => `${name} ${pid}`), watched.map(([name, pid]) => `${name} ${pid}`));
  assert.deepEqual(states.filter(([, , state]) => state !== undefined && !state.startsWith('Z')), [], first.join('\n'));
  for (const [name, pid] of watched) assert.equal(living(pid), false, `the killed run's ${name} ${pid} is alive`);

  // Item 12's kill, once the restarted run's first maker's stand-in holds.
  await killedOnce(t, restarted, () => {
    const now = makersAfter(world, before);
    for (const run of now) world.recorded.set(run.pid, `card #${run.card}'s restarted stand-in`);
    return now.length >= 1 && held(world, now[0]);
  }, 'its first maker\'s stand-in held');

  // Item 11: a kill for each of the four, under the killed dispatch's id and card.
  const restartRecord = runRecord(world, 1);
  const dispatches = new Map(killed.filter((event) => event.layer === 'L1' && event.event === 'dispatch.start').map((event) => [event.card, event.dispatch]));
  const kills = restartRecord.filter((event) => event.event === 'recorded.killed');
  for (const maker of makers) {
    for (const pid of [maker.standIn, maker.grandchild]) {
      const kill = kills.filter((event) => event.pid === pid);
      assert.deepEqual(kill.map((event) => ({ dispatch: event.dispatch, card: event.card })), [{ dispatch: dispatches.get(maker.card), card: maker.card }], `the kill of card #${maker.card}'s ${pid}: ${JSON.stringify(kills)}`);
    }
  }

  // Item 12: the restarted run's record, complete once it was killed, works one card. It takes up
  // one of the two open claims rather than pulling ("Open claims beyond what a start may run").
  const restartPulls = pullsIn(runRecord(world, 1));
  assert.deepEqual(restartPulls.map((pull) => pull.inFlight), [], JSON.stringify(restartRecord));
  const worked = new Set(restartRecord.filter((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer').map((event) => event.card));
  assert.equal(worked.size, 1, JSON.stringify(restartRecord));
});

// proves R-SCHED-2
test('given four pullable cards and a config declaring no concurrency, the installed run killed outright once three makers that never exit hold pulled three cards, each with no more than three in flight', SETTLES_WITHIN, async (t) => {
  const world = worldIn(t, undefined, Object.fromEntries(CARDS.map((number) => [number, { engineer: { hold: true } }])));
  const engine = startRun(world);

  await killedOnce(t, engine, () => {
    const now = makersAfter(world);
    for (const run of now) world.recorded.set(run.pid, `card #${run.card}'s stand-in`);
    return now.length >= 3 && now.every((run) => held(world, run));
  }, 'three stand-ins held');

  const pulls = pullsIn(runRecord(world, 0));
  assert.equal(pulls.length, 3, JSON.stringify(pulls));
  for (const pull of pulls) assert.ok(pull.inFlight <= 3, JSON.stringify(pull));
});

test('the teardown waits for a recorded stand-in observed exiting before asserting it is gone', async () => {
  const recorded = new Map([[123, "card #10's restarted stand-in"]]);
  const states = ['?E', ''];
  let reads = 0;
  await assertWorldCleared(recorded, [], {
    stateOf: () => states[Math.min(reads++, states.length - 1)],
    directoriesOf: () => new Map(),
  });
  assert.ok(reads >= 2, 'the teardown observed the process after its exiting state');
});

test('the teardown accepts a recorded zombie without waiting for it to leave the table', async () => {
  let reads = 0;
  await assertWorldCleared(new Map([[123, 'a zombie']]), [], {
    stateOf: () => { reads += 1; return 'Z'; },
    directoriesOf: () => new Map(),
  });
  assert.ok(reads >= 1, 'the teardown read the zombie state');
});

test('the teardown waits for a stopped recorded process once a kill ends it', async () => {
  const states = ['T', ''];
  let reads = 0;
  await assertWorldCleared(new Map([[123, 'a stopped process']]), [], {
    stateOf: () => states[Math.min(reads++, states.length - 1)],
    directoriesOf: () => new Map(),
  });
  assert.ok(reads >= 2, 'the teardown observed the process after its stopped state');
});

test('the teardown still reports a recorded running process the world cannot sweep', SETTLES_WITHIN, async (t) => {
  let survivor;
  t.after(() => survivor && ended(survivor));
  const outside = temporaryDirectory('rigger-restart-survivor-', { context: t });
  writeFileSync(join(outside, 'hold'), '');
  const world = worldIn(t, 1, {});
  survivor = spawn('/usr/bin/tail', ['-f', join(outside, 'hold')], { cwd: outside, detached: true, stdio: 'ignore' });
  world.recorded.set(survivor.pid, 'the outside survivor');

  await assert.rejects(
    assertWorldCleared(world.recorded, [world.directory, realpathSync(world.agent.dir)]),
    { message: /a process the test recorded is alive after its teardown/ },
  );
});

test('the teardown still reports a process left working under the world after its wait', SETTLES_WITHIN, async (t) => {
  let worker;
  t.after(() => worker && ended(worker));
  const outside = temporaryDirectory('rigger-restart-worker-', { context: t });
  writeFileSync(join(outside, 'hold'), '');
  const world = worldIn(t, 1, {});
  const cwd = join(world.directory, 'working');
  mkdirSync(cwd);
  worker = spawn('/usr/bin/tail', ['-f', join(outside, 'hold')], { cwd, detached: true, stdio: 'ignore' });
  const states = ['?E', ''];
  let reads = 0;

  await assert.rejects(
    assertWorldCleared(new Map([[123, 'an exiting stand-in']]), [world.directory, realpathSync(world.agent.dir)], {
      stateOf: () => states[Math.min(reads++, states.length - 1)],
    }),
    { message: /a process works under the test's directories after its teardown/ },
  );
  assert.ok(reads >= 2, 'the working-directory check ran after the recorded stand-in had exited');
});

/** The Service the two restart cases claim through: a Namespace of its own, and a heartbeat each second, so a taken-up dispatch whose worker died is redone within ten seconds. */
const briskService = () => ({ ...serviceTemporalNow(import.meta.url), heartbeat: { timeout: 10_000, interval: 1_000 } });

/**
 * The installed run under N 2 over cards 10 and 20 alone, killed outright once both makers hold, so
 * both claims stay open on the Service; then each maker opens its pull request and its judge rules
 * it sound, as the stand-in acts from then on.
 */
async function bothOpen(t) {
  const world = worldIn(t, 2, { 10: { engineer: { hold: true } }, 20: { engineer: { hold: true } } }, { cards: [10, 20], temporal: briskService() });
  const engine = startRun(world);
  await killedOnce(t, engine, () => {
    const now = makersAfter(world);
    for (const run of now) world.recorded.set(run.pid, `card #${run.card}'s stand-in`);
    return now.length >= 2 && now.every((run) => held(world, run));
  }, 'both stand-ins held');
  for (const number of [10, 20]) {
    world.agent.plan(number, 'engineer', { pr: true });
    world.agent.plan(number, 'reviewer', { findings: true });
  }
  return world;
}

/** The runs of `card-<number>` on `world`'s Service, oldest first, each with the reason it was terminated with, where it was. */
async function runsOfCard(world, number) {
  const runs = await runsOf(world.temporal, `card-${number}`);
  return Promise.all(runs.map(async (run) => {
    const events = await historyOf(world.temporal, `card-${number}`, run.runId);
    return { ...run, terminated: events.find((each) => each.workflowExecutionTerminatedEventAttributes)?.workflowExecutionTerminatedEventAttributes.reason };
  }));
}

// proves R-SCHED-2
test('given two claims open when the installed run was killed, a restart under N 1 takes one up, terminates the other naming release <version>: beyond-concurrency, overlaps no two dispatches, and works both cards, leaving neither in an in-progress column', SETTLES_WITHIN, async (t) => {
  const world = await bothOpen(t);
  configure(world.repository, 1, world.temporal);
  const restarted = startRun(world);
  world.recorded.set(restarted.pid, 'the restarted engine');
  const [code] = await once(restarted, 'exit');
  assert.equal(code, 0, restarted.said);

  const { version } = JSON.parse(read(root, 'package.json'));
  const runs = [...await runsOfCard(world, 10), ...await runsOfCard(world, 20)];
  assert.deepEqual(runs.filter((run) => run.terminated !== undefined).map((run) => run.terminated), [`release ${version}: beyond-concurrency`], JSON.stringify(runs));

  const record = runRecord(world, 1);
  assert.ok(mostOverlapping(record) <= 1, JSON.stringify(record));
  const worked = new Set(record.filter((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer').map((event) => event.card));
  assert.deepEqual([...worked].sort(), [10, 20], JSON.stringify(record));
  const columns = await columnsOf({ model: world.fake.model });
  for (const number of [10, 20]) assert.equal(columns[number], template.board.columns.review, `card #${number}: ${restarted.said}`);
});

// Host reason: wiring.
// Rigger decision: none; the record shows which cards once dispatched for.
test('given two claims open when the installed run was killed, rigger once started afterwards starts dispatches for one card alone before it exits', SETTLES_WITHIN, async (t) => {
  const world = await bothOpen(t);
  const path = [join(world.directory, 'fake'), world.agent.dir, installed.path].join(delimiter);
  const started = spawn(installed.rigger, ['once'], { cwd: world.repository, env: { ...process.env, PATH: path }, stdio: ['ignore', 'ignore', 'pipe'] });
  world.started.push(started);
  world.recorded.set(started.pid, 'once');
  started.said = '';
  started.stderr.on('data', (chunk) => { started.said += chunk; });
  await once(started, 'exit');
  const dispatched = new Set(runRecord(world, 1).filter((event) => event.layer === 'L1' && event.event === 'dispatch.start').map((event) => event.card));
  assert.equal(dispatched.size, 1, `once dispatched for ${[...dispatched]}: ${started.said}`);
});

/**
 * A `gh` in `gate/` of `world`'s directory, answering as the fake does, but for the `nth` call whose
 * arguments match the shell pattern `on`: that call writes its pid to `gated` and never answers, as
 * a forge call the claim's step is in when Rigger stops. Answers whether that call has begun.
 */
function gate(world, on, nth) {
  mkdirSync(join(world.directory, 'gate'));
  fixture(join(world.directory, 'gate'), 'gh', [
    `case "$*" in ${on})`,
    '  count=$(($(/bin/cat "$here/count" 2>/dev/null || echo 0) + 1))',
    '  echo "$count" > "$here/count"',
    `  if [ "$count" -eq ${nth} ]; then echo $$ > "$here/gated"; exec ${TAIL.replace('$here/hold', '$here/../hold')}; fi`,
    ';;',
    'esac',
    `exec '${world.fake.gh}' "$@"`,
  ].join('\n'));
  return () => existsSync(join(world.directory, 'gate', 'gated'));
}

/** Starts the installed `rigger run` in `world` as `startRun` does, with the gating `gh` of `gate` first on its path. */
function startGated(world) {
  const path = [join(world.directory, 'gate'), join(world.directory, 'fake'), world.agent.dir, installed.path].join(delimiter);
  const engine = spawn(installed.rigger, ['run'], { cwd: world.repository, env: { ...process.env, PATH: path }, stdio: ['ignore', 'ignore', 'pipe'] });
  world.started.push(engine);
  world.recorded.set(engine.pid, 'the engine');
  engine.said = '';
  engine.stderr.on('data', (chunk) => { engine.said += chunk; });
  return engine;
}

/** Whether a worker has polled `world`'s `rigger` task queue for workflow tasks since `since`, a time in milliseconds. */
const polledSince = (world, since) => onClient(world.temporal, async (client) => {
  const { pollers } = await client.workflowService.describeTaskQueue({ namespace: world.temporal.namespace, taskQueue: { name: 'rigger' }, taskQueueType: 1 });
  return pollers.some(({ lastAccessTime }) => Number(lastAccessTime.seconds) * 1000 + lastAccessTime.nanos / 1e6 >= since);
});

/**
 * The table under "A restart that interrupts a claim's step": for each step, where card 10's claim
 * is stopped, the plan the stand-in acts on, the gating `gh`'s pattern and which matching call it
 * holds, and the fake's seed. A dispatch is held by its maker; each other step by its forge call.
 * The engine's own pull reads the board first, so `decide`'s read of it is the second.
 */
/**
 * Runs `rigger run` in `world` until it exits, its maker having opened a pull request its judge
 * ruled sound, then has the forge read every pull request as mergeable, so the next run merges.
 */
async function judged(world) {
  const first = startRun(world);
  const [code] = await once(first, 'exit');
  assert.equal(code, 0, first.said);
  const path = join(world.directory, 'fake', 'board.json');
  const state = JSON.parse(readFileSync(path, 'utf8'));
  state.repository.mergeable = Object.fromEntries((state.repository.pullRequests ?? []).map(({ number }) => [number, 'MERGEABLE']));
  writeFileSync(path, JSON.stringify(state));
}

const STEPS = {
  'a dispatch': { plan: { engineer: { hold: true } } },
  decide: { plan: {}, on: '*"projectV2(number: 3) { items(first: 100)"*', nth: 2 },
  'a board write': { plan: {}, on: '*updateProjectV2ItemFieldValue*', nth: 1 },
  'the merge': { plan: { engineer: { pr: true }, reviewer: { findings: true } }, on: '*/merge*', nth: 1, mergeable: true },
};

for (const [step, { plan, on, nth, mergeable }] of Object.entries(STEPS)) {
  for (const signal of ['SIGTERM', 'SIGKILL']) {
    // Host reason: a real signal to the installed bin, and the Service's own record of each run.
    // Rigger decision: none; #2044 proves what the board is owed after the start.
    test(`given rigger run stopped by ${signal} while card 10's claim is in ${step}, its card-10 run open, the restart starts no second card-10 run while that run is open`, SETTLES_WITHIN, async (t) => {
      const world = worldIn(t, 1, { 10: plan }, { cards: [10], temporal: serviceTemporalNow(import.meta.url) });
      if (mergeable) await judged(world);
      const gated = on === undefined ? () => world.agent.held(10) : gate(world, on, nth);
      const engine = on === undefined ? startRun(world) : startGated(world);
      const exited = once(engine, 'exit');
      await until(() => gated() || engine.exitCode !== null, t);
      assert.ok(gated(), `the run exited before card 10's claim reached ${step}: ${engine.said}`);
      // The newest run is the claim's: the merge's seed ran an earlier claim of card 10 to its end.
      const open = (await runsOf(world.temporal, 'card-10')).at(-1);
      assert.equal(open?.status.name, 'RUNNING', `card-10's run is not open before the stop: ${engine.said}`);
      engine.kill(signal);
      await exited;

      const earlier = new Set(readEvents(world.state).map((event) => event.run));
      const since = Date.now();
      const restarted = startRun(world);
      // The restart's workers poll once its first pull has decided on card 10: they start only at a
      // claim's start or its result, and a new claim's start follows its recorded pull.
      let polled = false;
      while (!polled && restarted.exitCode === null) polled = await polledSince(world, since);
      const runs = await runsOf(world.temporal, 'card-10');
      const at = runs.findIndex((run) => run.runId === open.runId);
      const closed = runs[at].closeTime?.getTime() ?? Infinity;
      for (const later of runs.slice(at + 1)) assert.ok(later.startTime.getTime() >= closed, `a second card-10 run started while the first was open: ${JSON.stringify(runs)}\n${restarted.said}`);
      const pulled = readEvents(world.state).filter((event) => !earlier.has(event.run) && event.layer === 'L3' && event.event === 'pull' && event.card === 10);
      for (const pull of pulled) assert.ok(Date.parse(pull.ts) >= closed, `the restart pulled card 10 while its run was open: ${JSON.stringify(pull)}`);
    });
  }
}
