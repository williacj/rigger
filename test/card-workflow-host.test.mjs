// ABOUTME: Proves L3's card workflow on a real Temporal dev server, with the fake forge and agent
// doubles L1 dispatches as real processes: a card carried from Ready to merged, a maker redone once
// after its worker is killed, each ending during a run and each failure to the run's close, the
// workflow's shape, a judge's prompt over its limit, `RiggerStep` before every activity, and every
// history this file makes replayed against the bundle that made it.

// The test of rows E3 and E4 declares no `// proves`: card #1600's "Tests with no requirement to
// claim" names it, on the terms card #1747 gave for no write after the run closes.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import proto from '@temporalio/proto';

import rigger from '../rigger.config.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { configNames, DISPATCH_LIMITS, LIMITS } from '../src/scheduling/activities.mjs';
import { riggerStep, STEPS } from '../src/scheduling/workflows.mjs';
import { clientConnection, temporalClient, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { CARD } from './activities-world.mjs';
import { PULL, TIP } from './card-doubles.mjs';
import { markerComment } from './fake-repository.mjs';
import { PASSING } from './loop-world.mjs';
import { alive, fixture, until } from './process-fixtures.mjs';
import { temporalRelay } from './temporal-relay.mjs';
import { fileNamespace, runDevServer } from './temporal-dev-server.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { scheduledIn as scheduledOn, settleOf as settledOn, sound, trace as traceOf, workersScene } from './workers-scene.mjs';
import { appendFileSync } from 'node:fs';
import { openSink, streamPath } from '../src/observation/sink.mjs';

/** The card workflow's source and its failure converter's, as a worker and the replay load them. */
const WORKFLOWS = fileURLToPath(new URL('../src/scheduling/workflows.mjs', import.meta.url));
const CONVERTER = fileURLToPath(new URL('../src/scheduling/failures.mjs', import.meta.url));

/** The test-only workflow that throws through the card workflow's catch-all. */
const THROWING = fileURLToPath(new URL('./card-throwing-workflow.mjs', import.meta.url));

/** The worker process, and the agent doubles' script. */
const WORKER = fileURLToPath(new URL('./card-worker.mjs', import.meta.url));
const DOUBLES = fileURLToPath(new URL('./card-doubles.mjs', import.meta.url));
const REPLAY = fileURLToPath(new URL('./card-replay.mjs', import.meta.url));

/** The heartbeat values in force for each dispatch here, but the live settings': the least timeout and interval the validator admits. */
const HEARTBEAT = Object.freeze({ timeout: 10_000, interval: 1_000 });

/** The heartbeat pairs the live-settings run starts with and changes to. */
const BEFORE = Object.freeze({ timeout: 20_000, interval: 4_000 });
const CHANGED = Object.freeze({ timeout: 12_000, interval: 2_000 });

/** How late a slow host delivers each `SIGKILL` in row E5, so a cut-off dispatch's process outlives the Service's heartbeat timeout. A judgment, as W2's on #1599. */
const SLOW_KILL = 6_000;

/** Every activity's limits, as the engine hands them to the card workflow. */
const ALL_LIMITS = Object.freeze({ ...LIMITS, ...DISPATCH_LIMITS });

/** The Service's names, in its API's numbers: timeouts of type TIMEOUT_TYPE_START_TO_CLOSE and TIMEOUT_TYPE_HEARTBEAT. */
const START_TO_CLOSE = 1;
const HEARTBEAT_TIMEOUT = 4;

/** A test's own bound: the longest flow's, with the minutes a run of the host tier may take to set up and tear down. A judgment. */
const SETTLES_WITHIN = { timeout: 600_000 };

/** The card workflow's id for card `CARD`. */
const WORKFLOW_ID = `card-${CARD}`;

/** A kind whose maker is `engineer` and whose panel is `judges`. */
const kinded = (judges) => ({ change: { select: { labels: ['type:change'] }, maker: 'engineer', judges } });

/** The card's pull request at `TIP`, as the maker double opens it, with `comments`. */
const pushed = (comments = []) => ({ branches: ['rigger-12'], rules: { main: [] }, mergeable: { [PULL]: 'MERGEABLE' }, pullRequests: [{ number: PULL, head: 'rigger-12', sha: TIP, mergeBase: 'd'.repeat(40), comments }] });

/** The queries every workflow answers without a handler of its own, as the SDK's workflow metadata lists them for a workflow that defines none. */
const BUILT_IN_QUERIES = Object.freeze(['__stack_trace', '__enhanced_stack_trace', '__temporal_workflow_metadata']);

/** GitHub's refusals of a merge, in the form `test/forge-contract.test.mjs` records: the gate's own check failing, as `test/merge-activity.test.mjs` names it, and a conflict. */
const GATE_FAILING = Object.freeze({ status: '405', message: 'Repository rule violations found\n\nRequired status check "rigger/gate" is failing.' });
const CONFLICT = Object.freeze({ status: '405', message: 'Pull Request has merge conflicts' });

/** The role and step names `RiggerStep` may hold, as `decide` checks its own against them. */
const NAMES = configNames(rigger);

let server;
let namespace;
let connection;
let client;
let bundle;
let bundleFile;
let throwingBundle;
let throwingFile;

/** Every closed run this file made, `{ workflowId, history, bundle }`, for the replay at its end. */
const histories = [];

before(async () => {
  server = runDevServer();
  namespace = await fileNamespace(server, import.meta.url);
  connection = await clientConnection({ address: server.address, tls: false }, {});
  await connection.operatorService.addSearchAttributes({ namespace, searchAttributes: { RiggerStep: 2 } });
  client = temporalClient(connection, { namespace, failureConverterPath: CONVERTER });
  bundle = await workflowBundle(WORKFLOWS, CONVERTER);
  throwingBundle = await workflowBundle(THROWING, CONVERTER);
  const bundles = realpathSync.native(temporaryDirectory('rigger-card-bundle-'));
  bundleFile = join(bundles, 'bundle.js');
  throwingFile = join(bundles, 'throwing.js');
  writeFileSync(bundleFile, bundle.code);
  writeFileSync(throwingFile, throwingBundle.code);
});

after(async () => {
  await connection?.close();
});

/**
 * The agent doubles, by what each does when dispatched: `push` opens the card's pull request,
 * `mark` posts its role's sound marker at `TIP`, `hang` runs until killed, recording its pid, `once` hangs
 * the first time and pushes the next, `ran` records that it ran and exits 0, and `held` records its
 * pid, then pushes once a line reaches the pipe `<role>.go` the test made.
 */
const DOUBLE = {
  push: ({ board }) => `exec "${process.execPath}" "${DOUBLES}" "${board}" push`,
  mark: ({ board, root, role }) => {
    writeFileSync(join(root, `${role}.marker.json`), JSON.stringify(markerComment({ card: CARD, pull: PULL, head: TIP, body: PASSING, role })));
    return `exec "${process.execPath}" "${DOUBLES}" "${board}" mark "${root}/${role}.marker.json"`;
  },
  hang: ({ root, role }) => `echo $$ > "${root}/${role}.pid"\n: > "${root}/${role}.hold"\nexec /usr/bin/tail -f "${root}/${role}.hold"`,
  once: (where) => `if [ -e "${where.root}/${where.role}.once" ]; then ${DOUBLE.push(where)}; fi\n: > "${where.root}/${where.role}.once"\n${DOUBLE.hang(where)}`,
  ran: ({ root, role }) => `: > "${root}/${role}.ran"`,
  held: (where) => `echo $$ > "${where.root}/${where.role}.pid"\nread line < "${where.root}/${where.role}.go"\n${DOUBLE.push(where)}`,
};

/**
 * A scene for one claim: directories of its own, each role's agent double as `doubles` names it,
 * and the worker process over them, reaching the Service through a relay where `relay` is set. Each
 * process the scene leaves, the workers and the doubles included, is killed at the test's end by
 * the pid it recorded. `restart()` starts another worker over the same directories and forge.
 */
async function scene(t, name, { world, doubles, relay: relayed = false, hold, heartbeat = HEARTBEAT, config, slowKill, refuses, unwaited, afterMerge }) {
  const root = realpathSync.native(temporaryDirectory(`rigger-card-${name}-`));
  const at = join(root, 'world');
  const paths = { state: join(root, 'state'), workspace: join(root, 'workspace'), judges: join(root, 'judges'), doubles: join(root, 'doubles') };
  for (const directory of [at, paths.state, paths.judges, paths.doubles]) mkdirSync(directory, { recursive: true });
  for (const [role, what] of Object.entries(doubles)) fixture(paths.doubles, role, DOUBLE[what]({ board: join(at, 'board.json'), root, role }));
  t.after(() => {
    for (const role of Object.keys(doubles)) {
      const pid = join(root, `${role}.pid`);
      if (existsSync(pid) && alive(Number(readFileSync(pid, 'utf8')))) process.kill(Number(readFileSync(pid, 'utf8')), 'SIGKILL');
    }
  });
  const relay = relayed ? await temporalRelay(server.address) : undefined;
  if (relay) t.after(() => relay.close());
  const options = { address: relay?.address ?? server.address, namespace, taskQueue: name, bundle: bundleFile, converter: CONVERTER, at, world, refuses, ...paths, heartbeat, config, slowKill, hold, unwaited, afterMerge };
  writeFileSync(join(root, 'options.json'), JSON.stringify(options));
  const worker = await startWorker(t, join(root, 'options.json'));
  return {
    ...worker, root, at, relay, options,
    restart: () => startWorker(t, join(root, 'options.json')),
    pid: async (role) => { await until(() => existsSync(join(root, `${role}.pid`)) && readFileSync(join(root, `${role}.pid`), 'utf8').endsWith('\n'), t); return Number(readFileSync(join(root, `${role}.pid`), 'utf8')); },
    calls: () => readFileSync(join(at, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)),
    forge: () => JSON.parse(readFileSync(join(at, 'board.json'), 'utf8')),
    events: () => readEvents(join(at, 'events')),
  };
}

/** A worker process over the options the file `options` holds, killed at the test's end, once it polls; `says` reads its next line, and `release` sends it one. */
async function startWorker(t, options) {
  const child = spawn(process.execPath, [WORKER, options], { stdio: ['pipe', 'pipe', 'inherit'] });
  t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL'); });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const says = async (line) => assert.equal((await lines.next()).value, line, 'the worker process says where it is');
  await says('polling');
  return { child, says, release: () => child.stdin.write('go\n') };
}

/** Starts a claim of card `CARD` on `taskQueue`: a dispatching claim, or a merge claim where `target` names its pull request and head. */
const claimed = (taskQueue, target = {}, limits = ALL_LIMITS) => client.workflow.start('card', { taskQueue, workflowId: WORKFLOW_ID, args: [{ card: CARD, ...target, limits }] });

/** A run's events, as the Service holds them once it has closed, with this file's replay given it. */
async function closed(handle, runId = handle.firstExecutionRunId, replayed = bundle) {
  const run = client.workflow.getHandle(handle.workflowId, runId);
  await run.result().catch(() => {});
  const history = await run.fetchHistory();
  histories.push({ workflowId: handle.workflowId, history, bundle: replayed });
  return history.events;
}

/** The first of `events` carrying `attributes`, where `where` holds of them, with its id as a number. */
const first = (events, attributes, where = () => true) => events.map((each) => ({ ...each[attributes], id: Number(each.eventId), at: Number(each.eventTime.seconds) * 1_000 + each.eventTime.nanos / 1e6 })).find((each, at) => events[at][attributes] && where(events[at][attributes]));

/** Each of `events` carrying `attributes`, with its id as a number. */
const every = (events, attributes) => events.filter((each) => each[attributes]).map((each) => ({ ...each[attributes], id: Number(each.eventId) }));

/** A payload's value, as the SDK's default converter writes JSON. */
const decoded = (payload) => JSON.parse(Buffer.from(payload.data).toString('utf8'));

/** What a run did, for a failure message: each activity's name and input, and what it answered or the failure it left. */
const trace = (events) => events.flatMap((each) => {
  if (each.activityTaskScheduledEventAttributes) return [`${each.activityTaskScheduledEventAttributes.activityType.name} ${JSON.stringify(decoded(each.activityTaskScheduledEventAttributes.input.payloads[0]))}`];
  if (each.activityTaskCompletedEventAttributes) return [`  => ${JSON.stringify(decoded(each.activityTaskCompletedEventAttributes.result.payloads[0]))}`];
  const ended = each.activityTaskFailedEventAttributes ?? each.activityTaskTimedOutEventAttributes ?? each.workflowExecutionFailedEventAttributes;
  return ended ? [`  !! ${ended.failure.message}`] : [];
}).join('\n');

/** The scheduled activities of `events`, each with its type name and input. */
const scheduledIn = (events) => every(events, 'activityTaskScheduledEventAttributes').map((each) => ({ ...each, name: each.activityType.name, input: decoded(each.input.payloads[0]) }));

/**
 * Each scheduled activity in `events` is preceded, since the one before it, by an upsert of
 * `RiggerStep` to a value from the workflow's closed set: the activity's name, and for a dispatch
 * its role, the judge it names or the maker, and a round.
 */
function stepsUpserted(events, what) {
  let step;
  for (const each of events) {
    if (each.upsertWorkflowSearchAttributesEventAttributes) step = decoded(each.upsertWorkflowSearchAttributesEventAttributes.searchAttributes.indexedFields.RiggerStep);
    const scheduled = each.activityTaskScheduledEventAttributes;
    if (!scheduled) continue;
    const name = scheduled.activityType.name;
    assert.ok(STEPS.includes(name), `${what}: ${name} is in the closed set`);
    const input = decoded(scheduled.input.payloads[0]);
    const round = /:(\d+)$/.exec(step ?? '')?.[1];
    const role = input.judge ?? 'engineer';
    assert.ok(NAMES.roles.includes(role), `${what}: ${role} is a role the config names`);
    assert.equal(step, riggerStep(name, { role, round: Number(round) }), `${what}: RiggerStep before event ${each.eventId}, ${name}`);
    if (['dispatchStep', 'dispatchRole'].includes(name)) assert.ok(Number(round) >= 1, `${what}: ${name}'s RiggerStep holds a round`);
    step = undefined;
  }
}

/** Whether `events` hold no `ActivityTaskScheduled` after `WorkflowExecutionCancelRequested`, but of activities `excepted`. */
function noneAfterCancel(events, what, excepted = []) {
  const asked = first(events, 'workflowExecutionCancelRequestedEventAttributes');
  assert.ok(asked, `${what}: the run was asked to cancel`);
  const later = scheduledIn(events).filter(({ id, name }) => id > asked.id && !excepted.includes(name));
  assert.deepEqual(later.map(({ name }) => name), [], `${what}: no activity scheduled after the cancel was asked`);
}

/** The forge writes `here`'s worker started at or after `time`. */
const writesFrom = (here, time) => here.calls().filter(({ side, started }) => side !== 'read' && started >= time);

/** The forge writes `here`'s worker started strictly after `time`, a fraction of a millisecond as the Service records it. */
const writesAfter = (here, time) => here.calls().filter(({ side, started }) => side !== 'read' && started > time);

/** The close time of the run whose events are `events`, as the Service recorded it. */
const closedAt = (events) => { const last = events.at(-1); return Number(last.eventTime.seconds) * 1_000 + last.eventTime.nanos / 1e6; };

/** Reads `handle`'s run until every one of `pids` has ended, failing where the Service shows it closed while one still ran. */
async function closesAfter(handle, pids, what) {
  while (pids.some(alive)) {
    const { closeTime } = await handle.describe();
    assert.ok(!(closeTime && pids.some(alive)), `${what}: the run closed while a process of its groups still ran`);
  }
}

/** The settle of the activity scheduled as `scheduled` in `events`: its completion, failure, cancellation or timeout. */
const settleOf = (events, scheduled) => ['activityTaskCompletedEventAttributes', 'activityTaskFailedEventAttributes', 'activityTaskCanceledEventAttributes', 'activityTaskTimedOutEventAttributes']
  .map((attributes) => first(events, attributes, ({ scheduledEventId }) => Number(scheduledEventId) === scheduled.id)).find(Boolean);

/** Writes `target`'s `rigger.config.mjs`: this repository's config, on the dev server, with `heartbeat`. */
const configured = (target, heartbeat) => writeFileSync(join(target, 'rigger.config.mjs'), `export default ${JSON.stringify({ ...rigger, temporal: { address: server.address, namespace, tls: false, heartbeat } })};\n`);

// Host reason: wiring; the card workflow carries a card through real activities, real dispatches and the Service's own runs, a second claim of the card included.
// Ordinary decision counterpart: test/card-decide.test.mjs :: a `decide` after the maker's settle moved the card to Review goes on to the card's judges, whether its board read shows Review or still shows Coding
test('a card goes from Ready to merged through the card workflow, its panel of one judge sound, a second claim starting a second run, the heartbeat settings changing mid-run, and the workflow showing no timeout and no handler', SETTLES_WITHIN, async (t) => {
  const config = realpathSync.native(temporaryDirectory('rigger-card-config-'));
  configured(config, BEFORE);
  const here = await scene(t, 'merged', { world: { kinds: kinded(['reviewer']) }, doubles: { engineer: 'held', reviewer: 'mark' }, config });
  assert.equal(spawnSync('/usr/bin/mkfifo', [join(here.root, 'engineer.go')]).status, 0);
  const handle = await claimed('merged');
  await here.pid('engineer');
  // W1 and W2, while the maker runs.
  const { raw } = await handle.describe();
  const timeouts = raw.executionConfig;
  assert.ok(!(Number(timeouts.workflowExecutionTimeout?.seconds ?? 0) > 0), 'W1: no execution timeout');
  assert.ok(!(Number(timeouts.workflowRunTimeout?.seconds ?? 0) > 0), 'W1: no run timeout');
  const { definition } = await handle.query('__temporal_workflow_metadata');
  assert.deepEqual(definition.signalDefinitions, [], 'W2: no signal');
  assert.deepEqual(definition.updateDefinitions, [], 'W2: no update');
  assert.deepEqual(definition.queryDefinitions.filter(({ name }) => !BUILT_IN_QUERIES.includes(name)), [], 'W2: no query but Temporal\'s built-in ones');
  // The live settings change while the maker runs, so the judge's dispatch is scheduled under the new values.
  configured(config, CHANGED);
  writeFileSync(join(here.root, 'engineer.go'), 'go\n');
  const claim = await closed(handle);
  const dispatched = scheduledIn(claim).filter(({ name }) => name === 'dispatchRole');
  const seconds = (duration) => Number(duration.seconds) * 1_000 + duration.nanos / 1e6;
  assert.deepEqual(dispatched.map(({ input, heartbeatTimeout }) => [input.judge ?? 'engineer', seconds(heartbeatTimeout)]), [['engineer', BEFORE.timeout], ['reviewer', CHANGED.timeout]], `the maker under the values read before the change, the judge under those after:\n${trace(claim)}`);
  assert.ok(first(claim, 'workflowExecutionCompletedEventAttributes'), 'the dispatching claim returned');
  stepsUpserted(claim, 'the dispatching claim');
  // A second claim after the first run closed starts a second run of the card's workflow.
  const second = await claimed('merged');
  assert.notEqual(second.firstExecutionRunId, handle.firstExecutionRunId, 'a second run of card-12');
  const merging = await second.result();
  assert.deepEqual([merging.action, merging.pull, merging.head], ['merge', PULL, TIP], 'the second claim answers the merge of its pull request');
  stepsUpserted(await closed(second), 'the second claim');
  // The merge claim.
  const merge = await claimed('merged', { pull: PULL, head: TIP });
  const merged = await merge.result();
  assert.equal(merged.outcome, 'merged');
  stepsUpserted(await closed(merge), 'the merge claim');
  const forge = here.forge();
  const moves = forge.writes.filter(({ operation }) => operation === 'moveItem').map(({ args }) => args[1]);
  assert.deepEqual(moves, ['coding', 'review', 'done'].map((key) => rigger.board.columns[key]), `the card moved to Coding, Review and Done, and is in Done: ${JSON.stringify(forge.writes)}`);
  assert.equal(forge.repository.pullRequests.find(({ number }) => number === PULL).merged, true, 'the forge holds its pull request merged');
});

// Host reason: wiring; a killed worker process leaves its dispatch to the Service's heartbeat timeout, and the next worker redoes it in the same run.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a dispatch names its attempt to L1: the judges of one run the same one, and a later run's judge or an attempt's maker another
// proves R-STATE-2
test('a worker killed during a maker\'s dispatch has the maker dispatched a second time in the same run, and no third time', SETTLES_WITHIN, async (t) => {
  const here = await scene(t, 'killed', { world: { kinds: kinded(['reviewer']) }, doubles: { engineer: 'once', reviewer: 'mark' } });
  const handle = await claimed('killed');
  await here.pid('engineer');
  here.child.kill('SIGKILL');
  await here.restart();
  const events = await closed(handle);
  assert.ok(first(events, 'workflowExecutionCompletedEventAttributes'), 'the run returned');
  const makers = scheduledIn(events).filter(({ name, input }) => name === 'dispatchRole' && input.judge === undefined);
  assert.equal(makers.length, 2, 'the maker dispatched twice in the one run');
  assert.equal(settleOf(events, makers[0]).failure?.timeoutFailureInfo?.timeoutType, HEARTBEAT_TIMEOUT, 'the first ended by the Service\'s heartbeat timeout');
  stepsUpserted(events, 'the killed worker\'s run');
});

// Host reason: a real deadline; each ending is the Service's cancel or terminate meeting real activities and real processes.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a cancelled dispatch has L1 end its group at once, heartbeats on while L1 ends it, keeps the output L1 settled with, and leaves as the cancellation only once L1 has settled
// proves R-STATE-50
test('E1, E1b, E2, E5 and E6: a run ended during a dispatch or during `decide` closes only once what it ran has settled, its groups ended, scheduling nothing and writing nothing after', SETTLES_WITHIN, async (t) => {
  await t.test('E1: a cancel during a maker\'s dispatch', async (t) => {
    const here = await scene(t, 'e1', { world: { kinds: kinded(['reviewer']) }, doubles: { engineer: 'hang' } });
    const handle = await claimed('e1');
    const pid = await here.pid('engineer');
    const asked = Date.now();
    await handle.cancel();
    await closesAfter(handle, [pid], 'E1');
    const events = await closed(handle);
    assert.ok(first(events, 'workflowExecutionCanceledEventAttributes'), 'E1: closed cancelled');
    const maker = scheduledIn(events).find(({ name }) => name === 'dispatchRole');
    assert.ok(settleOf(events, maker).id < first(events, 'workflowExecutionCanceledEventAttributes').id, 'E1: after the dispatch settled');
    noneAfterCancel(events, 'E1');
    assert.deepEqual(writesFrom(here, asked), [], 'E1: no forge write after the cancel');
    stepsUpserted(events, 'E1');
  });
  await t.test('E1b: a cancel while two judges of one panel are dispatched', async (t) => {
    const here = await scene(t, 'e1b', { world: { stage: 'review', kinds: kinded(['reviewer', 'architect']), repository: pushed() }, doubles: { reviewer: 'hang', architect: 'hang' } });
    const handle = await claimed('e1b');
    const pids = [await here.pid('reviewer'), await here.pid('architect')];
    const asked = Date.now();
    await handle.cancel();
    await closesAfter(handle, pids, 'E1b');
    const events = await closed(handle);
    const canceled = first(events, 'workflowExecutionCanceledEventAttributes');
    assert.ok(canceled, 'E1b: closed cancelled');
    const judges = scheduledIn(events).filter(({ name }) => name === 'dispatchRole');
    assert.deepEqual(judges.map(({ input }) => input.judge).sort(), ['architect', 'reviewer']);
    for (const judge of judges) assert.ok(settleOf(events, judge).id < canceled.id, `E1b: after ${judge.input.judge}'s dispatch settled`);
    noneAfterCancel(events, 'E1b');
    assert.deepEqual(writesFrom(here, asked), [], 'E1b: no forge write after the cancel');
    stepsUpserted(events, 'E1b');
  });
  await t.test('E2: a terminate during a dispatch', async (t) => {
    const here = await scene(t, 'e2', { world: { kinds: kinded(['reviewer']) }, doubles: { engineer: 'hang' } });
    const handle = await claimed('e2');
    const pid = await here.pid('engineer');
    const asked = Date.now();
    await handle.terminate('E2');
    const events = await closed(handle);
    assert.ok(first(events, 'workflowExecutionTerminatedEventAttributes'), 'E2: closed terminated');
    // The worker hears of the terminate at the dispatch's next heartbeat, and has L1 end its group.
    await until(() => !alive(pid), t);
    assert.deepEqual(writesFrom(here, asked), [], 'E2: no forge write after the terminate');
    stepsUpserted(events, 'E2');
  });
  await t.test('E5: a cancel while a dispatch is cut off past its heartbeat timeout', async (t) => {
    const here = await scene(t, 'e5', { world: { kinds: kinded(['reviewer']) }, doubles: { engineer: 'hang' }, relay: true, slowKill: SLOW_KILL });
    const handle = await claimed('e5');
    const pid = await here.pid('engineer');
    here.relay.refuse();
    await until(() => here.relay.state.refused > 0, t);
    const asked = Date.now();
    await handle.cancel();
    // The Service ends the dispatch by its heartbeat timeout, while the worker cannot reach it.
    for (;;) {
      const { raw } = await handle.describe();
      if (!raw.pendingActivities.some(({ activityType }) => activityType.name === 'dispatchRole')) break;
    }
    assert.ok(alive(pid), 'E5: a process of the dispatch\'s groups still runs as the path is restored');
    here.relay.pass();
    await closesAfter(handle, [pid], 'E5');
    const events = await closed(handle);
    assert.ok(first(events, 'workflowExecutionCanceledEventAttributes'), 'E5: closed cancelled');
    assert.equal(first(events, 'activityTaskTimedOutEventAttributes')?.failure.timeoutFailureInfo.timeoutType, HEARTBEAT_TIMEOUT, 'E5: the Service ended the dispatch by its heartbeat timeout');
    noneAfterCancel(events, 'E5', ['endGroups']);
    assert.deepEqual(writesFrom(here, asked), [], 'E5: no forge write after the cancel');
    stepsUpserted(events, 'E5');
  });
  await t.test('E6: a cancel during `decide`', async (t) => {
    const here = await scene(t, 'e6', { world: { kinds: kinded(['reviewer']) }, doubles: {}, hold: 'board read' });
    const handle = await claimed('e6');
    await here.says('holding');
    const asked = Date.now();
    await handle.cancel();
    here.release();
    const events = await closed(handle);
    const canceled = first(events, 'workflowExecutionCanceledEventAttributes');
    assert.ok(canceled, 'E6: closed cancelled');
    const [decide] = scheduledIn(events);
    assert.equal(decide.name, 'decide');
    assert.ok(settleOf(events, decide).id < canceled.id, 'E6: after `decide` settled');
    noneAfterCancel(events, 'E6');
    assert.deepEqual(writesFrom(here, asked), [], 'E6: no forge write after the cancel');
    stepsUpserted(events, 'E6');
  });
  await t.test('E6, its `decide` answering what the claim does not act on', async (t) => {
    const here = await scene(t, 'e6-last', { world: { stage: 'review', kinds: kinded(['reviewer']), repository: pushed([markerComment({ card: CARD, pull: PULL, head: TIP, body: PASSING })]) }, doubles: {}, hold: 'board read' });
    const handle = await claimed('e6-last');
    await here.says('holding');
    const asked = Date.now();
    await handle.cancel();
    here.release();
    const events = await closed(handle);
    const canceled = first(events, 'workflowExecutionCanceledEventAttributes');
    assert.ok(canceled, `E6, decide last: closed cancelled:\n${trace(events)}`);
    const [decide] = scheduledIn(events);
    assert.equal(decide.name, 'decide');
    assert.ok(settleOf(events, decide).id < canceled.id, 'E6, decide last: after `decide` settled');
    noneAfterCancel(events, 'E6, decide last');
    assert.deepEqual(writesFrom(here, asked), [], 'E6, decide last: no forge write after the cancel');
    stepsUpserted(events, 'E6, decide last');
  });
});

// Host reason: wiring; the Service's cancel meets a forge call no heartbeat carries, in a column change and in a merge's head check.
// Ordinary decision counterpart: test/activities.test.mjs :: each activity but the merge is scheduled under its class's limits: one attempt, no heartbeat timeout, and a cancellation that waits for it to end
test('E3 and E4: a claim cancelled during a column change\'s forge call, or a merge claim during its head check, closes only once that activity has settled, with no forge write starting after the run closed', SETTLES_WITHIN, async (t) => {
  for (const [row, scene_, target, hold] of [
    ['E3', { world: { kinds: kinded(['reviewer']) }, doubles: {} }, {}, 'write'],
    // The claim's column change its last act: its pull request merged, so `decide` answers the move to Done.
    ['E3, the move last', { world: { stage: 'review', kinds: kinded(['reviewer']), repository: { pullRequests: [{ number: PULL, head: 'rigger-12', sha: TIP, merged: true }] } }, doubles: {} }, {}, 'write'],
    ['E4', { world: { stage: 'review', kinds: kinded(['reviewer']), repository: pushed([markerComment({ card: CARD, pull: PULL, head: TIP, body: PASSING })]) }, doubles: {} }, { pull: PULL, head: TIP }, 'head check'],
  ]) {
    // Each row's worker is killed as its row ends, so no row's `rigger-merge` worker takes another's merge.
    await t.test(row, async (t) => {
      const queue = row.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const here = await scene(t, queue, { ...scene_, hold });
      const handle = await claimed(queue, target);
      await here.says('holding');
      await handle.cancel();
      here.release();
      const events = await closed(handle);
      const canceled = first(events, 'workflowExecutionCanceledEventAttributes');
      assert.ok(canceled, `${row}: closed cancelled:\n${trace(events)}`);
      const held = scheduledIn(events).find(({ name }) => name === (row === 'E4' ? 'merge' : 'changeColumn'));
      assert.ok(settleOf(events, held).id < canceled.id, `${row}: after the held activity settled`);
      noneAfterCancel(events, row);
      assert.deepEqual(writesAfter(here, closedAt(events)), [], `${row}: no forge write starting after the run closed`);
      stepsUpserted(events, row);
    });
  }
});

// Host reason: wiring; the merge's answer, its refusal for the gate's own check among it, reaches the merge's settle through the card workflow and the Service.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
// proves R-SCHED-171, R-CONFLICT-1
test('a merge claim whose merge ends on its sixteenth refusal for the gate\'s check leaves its card in Review though the pull request conflicts by its settle, and one refused for a conflict moves it to Coding', SETTLES_WITHIN, async (t) => {
  for (const [row, reply, calls, columns] of [['gate', GATE_FAILING, 16, []], ['conflict', CONFLICT, 1, ['coding']]]) {
    await t.test(row, async (t) => {
      const repository = { ...pushed([markerComment({ card: CARD, pull: PULL, head: TIP, body: PASSING })]), mergeReplies: { [PULL]: reply } };
      const here = await scene(t, `merge-${row}`, { world: { stage: 'review', kinds: kinded(['reviewer']), repository }, doubles: {}, unwaited: true, afterMerge: { [PULL]: 'CONFLICTING' } });
      const handle = await claimed(`merge-${row}`, { pull: PULL, head: TIP });
      const merged = await handle.result();
      const events = await closed(handle);
      assert.equal(merged.outcome, 'refused', `${row}: the merge refused:\n${trace(events)}`);
      assert.equal(here.calls().filter(({ args }) => args[1]?.endsWith(`/pulls/${PULL}/merge`)).length, calls, `${row}: its merge calls`);
      assert.ok(scheduledIn(events).some(({ name }) => name === 'settleMerge'), `${row}: the merge settled`);
      const moves = here.forge().writes.filter(({ operation }) => operation === 'moveItem').map(({ args }) => args[1]);
      assert.deepEqual(moves, columns.map((key) => rigger.board.columns[key]), `${row}: the card's moves:\n${trace(events)}`);
      stepsUpserted(events, row);
    });
  }
});

// Host reason: wiring; a failure the workflow code or an activity leaves reaches the run's close through the Service and the failure converter.
// Ordinary decision counterpart: test/failures.test.mjs :: each failure the activity wrapper emits passes through the failure converter with its type and wording unchanged
test('F1, F2 and F3: thrown values, a refused `decide` and a maker past its start-to-close timeout each close the run as failed, with a typed failure', SETTLES_WITHIN, async (t) => {
  /** The failure `handle`'s run closed with, as the client reads it. */
  const failure = async (handle) => (await handle.result().then(() => assert.fail('the run returned'), (error) => error)).cause;
  /** The fixed wording of a `workflow-code` failure of the run `handle` started. */
  const wording = (handle) => `run ${handle.firstExecutionRunId} of workflow ${handle.workflowId} failed in Rigger's workflow code; replaying its history against its bundle reproduces why`;
  await t.test('F1', async (t) => {
    // The card workflow's own TypeError: a claim handed no limits.
    await scene(t, 'f1', { world: { kinds: kinded(['reviewer']) }, doubles: {} });
    const card = await client.workflow.start('card', { taskQueue: 'f1', workflowId: WORKFLOW_ID, args: [{ card: CARD }] });
    const typeError = await failure(card);
    assert.deepEqual([typeError.type, typeError.message], ['workflow-code', wording(card)], 'F1: a TypeError in the card workflow');
    await closed(card);
    // An Error, a TypeError, a string and undefined, thrown through the card workflow's catch-all.
    const worked = await workerConnection({ address: server.address, tls: false }, {});
    t.after(() => worked.close());
    const worker = await temporalWorker(worked, { namespace, taskQueue: 'f1-throwing', bundle: throwingBundle, activities: {}, failureConverterPath: CONVERTER });
    await worker.runUntil(async () => {
      for (const kind of ['error', 'type', 'string', 'undefined']) {
        const handle = await client.workflow.start('throwing', { taskQueue: 'f1-throwing', workflowId: `f1-${kind}`, args: [kind] });
        const thrown = await failure(handle);
        assert.deepEqual([thrown.type, thrown.message], ['workflow-code', wording(handle)], `F1: ${kind}`);
        await closed(handle, handle.firstExecutionRunId, throwingBundle);
      }
    });
  });
  await t.test('F2', async (t) => {
    await scene(t, 'f2', { world: { kinds: kinded(['reviewer']) }, doubles: {}, refuses: 'decide.answered' });
    const handle = await claimed('f2');
    assert.equal((await failure(handle)).type, 'event-refused', 'F2: failed with type event-refused');
    stepsUpserted(await closed(handle), 'F2');
  });
  await t.test('F3', async (t) => {
    const timeout = 600_000;
    const roles = { ...rigger.roles, engineer: { ...rigger.roles.engineer, timeout } };
    const here = await scene(t, 'f3', { world: { kinds: kinded(['reviewer']), handed: { roles } }, doubles: { engineer: 'hang' } });
    // The dispatch's start-to-close is 5 seconds: the maker's timeout, and a negative margin beyond it.
    const handle = await claimed('f3', {}, { ...ALL_LIMITS, dispatchRole: { ...DISPATCH_LIMITS.dispatchRole, startToCloseTimeout: 5_000 - timeout } });
    await here.pid('engineer');
    assert.equal((await failure(handle)).type, 'activity-ended', 'F3: failed with a typed failure');
    const events = await closed(handle);
    const makers = scheduledIn(events).filter(({ name }) => name === 'dispatchRole');
    assert.equal(makers.length, 1, 'F3: no second maker dispatch');
    assert.equal(settleOf(events, makers[0]).failure.timeoutFailureInfo.timeoutType, START_TO_CLOSE, 'F3: the Service ended it by its start-to-close timeout');
    stepsUpserted(events, 'F3');
  });
});

// Host reason: wiring; a judge's escalation answer reaches the forge and the record through the card workflow's panel, with real dispatches of the others.
// Ordinary decision counterpart: test/once.test.mjs :: 1437 C4 C8: oversized paths escalate without invoking Codex and the labelled card starts no later judge
// proves R-EVIDENCE-8
test('J1 and J2: a judge whose prompt exceeds its provider\'s limit is escalated once, naming it and the limit, after the panel\'s other judges settled, with no process for it, and the run returns', SETTLES_WITHIN, async (t) => {
  const roles = { ...rigger.roles, reviewer: { ...rigger.roles.reviewer, provider: 'codex' } };
  for (const [row, judges] of [['J1', ['reviewer']], ['J2', ['reviewer', 'architect']]]) {
    const here = await scene(t, row.toLowerCase(), {
      world: { stage: 'review', title: 'x'.repeat(1048576), kinds: kinded(judges), repository: pushed(), handed: { roles } },
      doubles: { reviewer: 'ran', architect: 'mark' },
    });
    const handle = await claimed(row.toLowerCase());
    await handle.result();
    const events = await closed(handle);
    assert.ok(first(events, 'workflowExecutionCompletedEventAttributes'), `${row}: the run returned`);
    const raised = here.events().filter(({ event }) => event === 'review.escalate');
    assert.equal(raised.length, 1, `${row}: one escalation`);
    assert.equal(raised[0].category, 'ambiguous');
    assert.match(raised[0].reason, /reviewer/);
    assert.match(raised[0].reason, /\b1048576\b/);
    const comments = here.forge().repository.issues.find(({ number }) => number === CARD).comments ?? [];
    assert.equal(comments.length, 1, `${row}: one escalation comment on the card's issue: ${JSON.stringify(comments.map(({ body }) => body))}`);
    assert.match(comments[0].body, /ambiguous/, `${row}: the comment names the category`);
    assert.match(comments[0].body, /reviewer/, `${row}: the comment names the judge`);
    assert.match(comments[0].body, /\b1048576\b/, `${row}: the comment names the limit`);
    assert.equal(existsSync(join(here.root, 'reviewer.ran')), false, `${row}: no process started for the oversized judge`);
    if (row === 'J2') {
      const architect = scheduledIn(events).find(({ name, input }) => name === 'dispatchRole' && input.judge === 'architect');
      const escalate = scheduledIn(events).find(({ name }) => name === 'escalate');
      assert.ok(settleOf(events, architect).id < escalate.id, 'J2: written after the other judge\'s dispatch settled');
    }
    stepsUpserted(events, row);
  }
});

// Host reason: wiring; the Service's histories of this file's runs replay, in a process of their own, against the bundles that made them, in the same run.
// Ordinary decision counterpart: test/failures.test.mjs :: each failure the activity wrapper emits passes through the failure converter with its type and wording unchanged
test('every history this file made, the one recorded after the heartbeat settings changed among them, replays against its bundle with no non-determinism error', SETTLES_WITHIN, async () => {
  assert.ok(histories.length > 0, 'the file made histories to replay');
  const directory = realpathSync.native(temporaryDirectory('rigger-card-replay-'));
  for (const [replayed, code] of [[bundle, bundleFile], [throwingBundle, throwingFile]]) {
    const own = histories.filter((each) => each.bundle === replayed);
    const file = join(directory, `${replayed === bundle ? 'card' : 'throwing'}.json`);
    writeFileSync(file, JSON.stringify(own.map(({ workflowId, history }) => ({ workflowId, history: Buffer.from(proto.temporal.api.history.v1.History.encode(history).finish()).toString('base64') }))));
    const ran = spawnSync(process.execPath, [REPLAY, code, CONVERTER, file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(ran.status, 0, `the replay ran: ${ran.stderr.split("\n").filter((line) => /Error|error|at /.test(line)).slice(0, 20).join("\n")}`);
    const results = ran.stdout.split('\n').filter((line) => line.startsWith('replayed ')).map((line) => JSON.parse(line.slice('replayed '.length)));
    assert.equal(results.length, own.length, 'each history replayed');
    for (const result of results) assert.equal(result.error, null, `${result.workflowId} ${result.runId} replays: ${result.error}`);
  }
});

/** A scene under the workers `src/scheduling/workers.mjs` builds, on this file's dev server and bundle. */
const built = (t, name, options) => workersScene(t, { address: server.address, namespace, client, bundle: bundleFile, converter: CONVERTER, name, ...options });

/** The column card `CARD` stands in on `here`'s board, by its key: the last the board moved it to, or the one it was seeded in. */
function columnOf(here) {
  const forge = here.forge();
  const item = forge.model.items.find(({ number }) => number === CARD);
  const moves = forge.writes.filter(({ operation }) => operation === 'moveItem').map(({ args }) => args[1]);
  return Object.keys(rigger.board.columns).find((key) => rigger.board.columns[key] === (moves.at(-1) ?? item.column));
}

// Host reason: wiring; one engine process hosts both workers over one set of activities, so the merge's settle on `rigger` reads the answer the merge kept on `rigger-merge`.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
test('one process hosting the workers `src/scheduling/workers.mjs` builds carries a merge claim to Done: the merge completed on `rigger-merge`, its settle on `rigger`', SETTLES_WITHIN, async (t) => {
  const here = await built(t, 'workers-merge', { world: { stage: 'review', kinds: kinded(['reviewer']), repository: pushed([markerComment({ card: CARD, pull: PULL, head: TIP, body: PASSING })]) } });
  const { result, events } = await here.ran(await here.claim({ pull: PULL, head: TIP }));
  assert.equal(result.value?.outcome, 'merged', `the merge call answered merged:\n${traceOf(events)}`);
  const [merge] = scheduledOn(events).filter(({ name }) => name === 'merge');
  const [settle] = scheduledOn(events).filter(({ name }) => name === 'settleMerge');
  assert.equal(merge.queue, 'rigger-merge', 'the merge is scheduled on rigger-merge');
  assert.ok(settledOn(events, merge)?.result, 'the merge completed');
  assert.equal(settle.queue, 'workers-merge', 'the merge\'s settle is scheduled on the rigger worker\'s queue');
  assert.ok(settledOn(events, settle)?.result, `the merge's settle completed:\n${traceOf(events)}`);
  assert.equal(columnOf(here), 'done', `the card is in Done: ${decoded(settledOn(events, settle).result.payloads[0]).outcome}, ${JSON.stringify(here.forge().writes)}`);
});

/** The labels card `CARD` carries on `here`'s board. */
const labelsOf = (here) => here.forge().repository.issues.find(({ number }) => number === CARD).labels ?? [];

/** The dispatches `events` scheduled of `role`: a judge's by its name, `engineer` for the maker's, or the routed role's for `routed`. */
const dispatchesOf = (events, role) => scheduledOn(events).filter(({ name, input }) => name === 'dispatchRole'
  && (role === 'routed' ? input.escalation === true : role === 'engineer' ? input.judge === undefined && input.escalation === undefined : input.judge === role));

/** Each L2 event named `event` of `here`'s record. */
const l2Of = (here, event) => here.record(event).filter(({ layer }) => layer === 'L2');

/** The exit code L1 recorded at the end of dispatch `id`, in `here`'s record. */
const exitOf = (here, id) => here.record('dispatch.end').find(({ dispatch }) => dispatch === id)?.exit;

/** The roles of this repository's config, with judge `role` given `timeout`. */
const timed = (role, timeout) => ({ ...rigger.roles, [role]: { ...rigger.roles[role], timeout } });

/** A world for a judges' claim: the card in Review, its pull request open at `TIP` holding `comments`, under a kind whose panel is `judges`. */
const reviewing = (judges = ['reviewer'], comments = [], more = {}) => ({ stage: 'review', kinds: kinded(judges), repository: pushed(comments), ...more });

/** The record's events of `here` from its stream, with a `review.escalate` and its escalation's transition appended as a maker's escalation the owner then answered. */
function makerEscalated(here) {
  const sink = openSink({ directory: join(here.at, 'events'), run: 'r-owner', now: Date.now });
  sink.emitter({ layer: 'L2', card: CARD }).emit('review.escalate', { category: 'ambiguous', raiser: 'maker', pull: PULL, head: TIP, reason: 'An earlier question for the owner.' });
  sink.emitter({ layer: 'L2', card: CARD }).emit('transition', { from: 'review', to: 'owner', cause: 'escalated' });
}

// Host reason: wiring; each kind of judge failure reaches L2's settle through the card workflow, real dispatches of the judge double and the Service.
// Ordinary decision counterpart: test/judge-answer.test.mjs :: 1437 A2: zero exit without a verdict records one failure and spends no round
// proves R-LOOP-25
test('R-LOOP-25: a judge dispatched through the card workflow that exits non-zero, exits 0 leaving no verdict, leaves a verdict Rigger cannot read, or runs past its time has `judge.failed` recorded for its dispatch, with the exit code L1 recorded', SETTLES_WITHIN, async (t) => {
  for (const [row, double, roles] of [['exits non-zero', 'fail'], ['exits 0 leaving no verdict', 'pass'], ['leaves a verdict Rigger cannot read', 'garbled'], ['runs past its time', 'hang', timed('reviewer', 3_000)]]) {
    await t.test(row, async (t) => {
      const queue = `loop25-${double}`;
      const here = await built(t, queue, { world: reviewing(['reviewer'], [], roles === undefined ? {} : { handed: { roles } }), doubles: { reviewer: double } });
      const { result, events } = await here.ran(await here.claim());
      assert.equal(result.status, 'fulfilled', `${row}: the run returned:\n${traceOf(events)}`);
      const [dispatched] = dispatchesOf(events, 'reviewer');
      assert.ok(dispatched, `${row}: the judge dispatched through the card workflow`);
      const failed = l2Of(here, 'judge.failed');
      assert.equal(failed.length, 1, `${row}: one judge.failed:\n${traceOf(events)}`);
      assert.deepEqual([failed[0].role, failed[0].head], ['reviewer', TIP], `${row}: it names the judge and its head`);
      assert.equal(failed[0].outcome.exit, exitOf(here, failed[0].dispatch), `${row}: its outcome carries the exit code L1 recorded for the dispatch`);
      if (double === 'hang') assert.equal(failed[0].outcome.timedOut, true, `${row}: it ran past its time`);
      assert.deepEqual(l2Of(here, 'review.escalate'), [], `${row}: one failure escalates nothing`);
    });
  }
});

// Host reason: wiring; two judge failures across two claims' runs escalate through the card workflow's panel, its escalation write and the Service.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: 1437 B2: a fresh timeout invocation completes an earlier exit failure pair
// proves R-LOOP-26
test('R-LOOP-26: a judge that fails twice at one head and one acceptance, beside another judge dispatched at that head, escalates the card as ambiguous once, naming the judge and each failure, only after the other judge settled, each failure carrying L1\'s exit code', SETTLES_WITHIN, async (t) => {
  const here = await built(t, 'loop26', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'fail', architect: 'pass-then-mark' } });
  const first = await here.ran(await here.claim());
  assert.equal(first.result.status, 'fulfilled', `the first claim returned:\n${traceOf(first.events)}`);
  assert.equal(l2Of(here, 'judge.failed').filter(({ role }) => role === 'reviewer').length, 1, 'the first failure');
  const second = await here.ran(await here.claim());
  assert.equal(second.result.status, 'fulfilled', `the second claim returned:\n${traceOf(second.events)}`);
  const failures = l2Of(here, 'judge.failed').filter(({ role }) => role === 'reviewer');
  assert.equal(failures.length, 2, 'two failures of the judge');
  for (const failure of failures) assert.equal(failure.outcome.exit, exitOf(here, failure.dispatch), 'each failure carries the exit code L1 recorded');
  const raised = l2Of(here, 'review.escalate');
  assert.equal(raised.length, 1, 'escalated once');
  assert.equal(raised[0].category, 'ambiguous');
  assert.match(raised[0].reason, /Judge reviewer failed twice/, 'naming the judge');
  for (const { dispatch } of failures) assert.ok(raised[0].reason.includes(dispatch), `naming failure ${dispatch}`);
  const [architect] = dispatchesOf(second.events, 'architect');
  const [escalate] = scheduledOn(second.events).filter(({ name }) => name === 'escalate');
  assert.ok(architect && settledOn(second.events, architect).id < escalate.id, 'written only after the other judge dispatched at that head settled');
  assert.equal(columnOf(here), 'owner', 'the card is with the owner');
});

// Host reason: wiring; failures at two heads reach L2's settle through the card workflow across two claims' runs.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: 1437 B4 B5: fresh invocations at a changed head or acceptance do not complete a failure pair
// proves R-LOOP-27
test('R-LOOP-27: a judge that fails twice through the card workflow, the second time at another head, is not escalated', SETTLES_WITHIN, async (t) => {
  const here = await built(t, 'loop27', { world: reviewing(), doubles: { reviewer: 'fail' } });
  await here.ran(await here.claim());
  here.alter((repository) => { repository.pullRequests[0].sha = 'c'.repeat(40); });
  const { result, events } = await here.ran(await here.claim());
  assert.equal(result.status, 'fulfilled', `the second claim returned:\n${traceOf(events)}`);
  assert.deepEqual(l2Of(here, 'judge.failed').map(({ head }) => head), [TIP, 'c'.repeat(40)], 'two failures, at two heads');
  assert.deepEqual(l2Of(here, 'review.escalate'), [], 'no escalation');
});

// Host reason: wiring; a verdict read by the card workflow's `decide` between two failures reaches L2's count across three claims' runs.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: 1437 B6: a readable verdict between two fresh failure invocations restarts the count
// proves R-LOOP-28
test('R-LOOP-28: a judge that fails twice through the card workflow, with a verdict of it read between the failures, is not escalated', SETTLES_WITHIN, async (t) => {
  const here = await built(t, 'loop28', { world: reviewing(), doubles: { reviewer: 'fail' } });
  await here.ran(await here.claim());
  here.alter((repository) => { repository.pullRequests[0].comments.push(sound()); });
  await here.ran(await here.claim());
  assert.ok(l2Of(here, 'marker.read').some(({ verdict }) => verdict === 'sound'), 'the premise: the claim between the failures read the verdict');
  here.alter((repository) => { repository.pullRequests[0].comments = repository.pullRequests[0].comments.map((comment) => ({ ...comment, lastEditedAt: '2026-12-15T10:01:00Z' })); });
  const { result, events } = await here.ran(await here.claim());
  assert.equal(result.status, 'fulfilled', `the third claim returned:\n${traceOf(events)}`);
  assert.equal(dispatchesOf(events, 'reviewer').length, 1, 'the judge was dispatched again once its verdict was edited');
  assert.equal(l2Of(here, 'judge.failed').length, 2, 'two failures');
  assert.deepEqual(l2Of(here, 'review.escalate'), [], 'a verdict between the failures: no escalation');
});

// Host reason: wiring; an escalation raised between two failures reaches L2's count through the card workflow across two claims' runs.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: 1437 B8: a recorded loop or maker escalation separates fresh judge failure invocations
// proves R-LOOP-29
test('R-LOOP-29 and #1663 row I: a judge that fails twice through the card workflow, with a maker\'s escalation raised between the failures, is dispatched again and not escalated', SETTLES_WITHIN, async (t) => {
  const here = await built(t, 'loop29', { world: reviewing(), doubles: { reviewer: 'fail' } });
  await here.ran(await here.claim());
  makerEscalated(here);
  const { result, events } = await here.ran(await here.claim());
  assert.equal(result.status, 'fulfilled', `the second claim returned:\n${traceOf(events)}`);
  assert.equal(dispatchesOf(events, 'reviewer').length, 1, 'the judge dispatched as today');
  assert.equal(l2Of(here, 'judge.failed').length, 2, 'two failures');
  assert.equal(l2Of(here, 'review.escalate').length, 1, 'no escalation but the maker\'s');
});

/**
 * A judge-failure escalation the forge refused through the card workflow, #1663's row A: two
 * claims whose judge fails, the second's escalation comment refused, the card left in Review.
 */
async function refusedEscalation(t, name, refusal = { commentReplies: { [CARD]: { status: '500', message: 'Server Error' } } }) {
  const here = await built(t, name, { world: reviewing(['reviewer'], [], { repository: { ...pushed(), ...refusal } }), doubles: { reviewer: 'fail' } });
  await here.ran(await here.claim());
  const refused = await here.ran(await here.claim());
  assert.equal(refused.result.status, 'rejected', `the premise: the escalation's write was refused:\n${traceOf(refused.events)}`);
  assert.equal(l2Of(here, 'review.escalate').length, 1, 'the premise: the escalation was recorded');
  assert.equal(columnOf(here), 'review', 'the premise: the card is still in Review');
  return here;
}

/** Asserts that `here`'s claim run as `ran` escalated the card again with the escalation the record first holds, and dispatched no judge. */
function escalatedAgain(here, ran, what) {
  const raised = l2Of(here, 'review.escalate');
  assert.equal(ran.result.status, 'fulfilled', `${what}: the claim returned:\n${traceOf(ran.events)}`);
  assert.equal(raised.length, 2, `${what}: escalated again`);
  assert.deepEqual([raised[1].category, raised[1].reason], [raised[0].category, raised[0].reason], `${what}: with the same category and reason, naming the same two failed dispatches`);
  assert.deepEqual(dispatchesOf(ran.events, 'reviewer'), [], `${what}: no judge dispatched`);
  assert.equal(l2Of(here, 'judge.failed').length, 2, `${what}: no further failure`);
}

// Host reason: wiring; a refused judge-failure escalation is escalated again by a later claim's `decide` and escalation write through the card workflow.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: reviewer probe: a fresh invocation retries the refused timeout escalation before dispatching again
test('#1663 rows A, C, E, F and K through the card workflow: a refused judge-failure escalation is escalated again by a later claim, with no judge dispatched, after a second refusal, a changed head or a verdict, and nothing happens where the record is unreadable', SETTLES_WITHIN, async (t) => {
  await t.test('A', async (t) => {
    const here = await refusedEscalation(t, 'row-a');
    here.alter((repository) => { delete repository.commentReplies; });
    escalatedAgain(here, await here.ran(await here.claim()), 'A');
    assert.equal(columnOf(here), 'owner', 'A: the card is with the owner');
  });
  await t.test('C', async (t) => {
    const here = await refusedEscalation(t, 'row-c');
    const again = await here.ran(await here.claim());
    assert.equal(again.result.status, 'rejected', 'C: the retried comment refused as well');
    assert.deepEqual(dispatchesOf(again.events, 'reviewer'), [], 'C: no judge dispatched in that claim');
    here.alter((repository) => { delete repository.commentReplies; });
    const third = await here.ran(await here.claim());
    const raised = l2Of(here, 'review.escalate');
    assert.equal(raised.length, 3, 'C: escalated again in the claim after');
    assert.deepEqual([raised[2].category, raised[2].reason], [raised[0].category, raised[0].reason], 'C: with the same category and reason');
    assert.deepEqual(dispatchesOf(third.events, 'reviewer'), [], 'C: no judge dispatched in either');
  });
  await t.test('E', async (t) => {
    const here = await refusedEscalation(t, 'row-e');
    here.alter((repository) => { delete repository.commentReplies; repository.pullRequests[0].sha = 'c'.repeat(40); });
    escalatedAgain(here, await here.ran(await here.claim()), 'E');
  });
  await t.test('F', async (t) => {
    const here = await refusedEscalation(t, 'row-f');
    here.alter((repository) => { delete repository.commentReplies; repository.pullRequests[0].comments.push(sound()); });
    escalatedAgain(here, await here.ran(await here.claim()), 'F');
  });
  await t.test('K', async (t) => {
    const here = await refusedEscalation(t, 'row-k');
    here.alter((repository) => { delete repository.commentReplies; });
    const stream = streamPath(join(here.at, 'events'));
    appendFileSync(stream, '{ not an event\n');
    const ran = await here.ran(await here.claim());
    assert.equal(ran.result.status, 'rejected', 'K: the claim ends without acting');
    assert.deepEqual(dispatchesOf(ran.events, 'reviewer'), [], 'K: no judge dispatched');
    assert.deepEqual(scheduledOn(ran.events).filter(({ name }) => name === 'escalate'), [], 'K: no escalation');
    assert.ok(here.engine.log().includes(stream), `K: the worker's log names the stream it could not read: ${here.engine.log().slice(-2000)}`);
  });
});

// Host reason: wiring; a judge-failure escalation whose comment the forge made but reported refused is escalated again by a later claim through the card workflow.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: reviewer probe: a fresh invocation retries the refused timeout escalation before dispatching again
test('#1663 row B through the card workflow: an escalation whose comment the forge made, and reported refused, so no move was tried, is escalated again by a later claim with the same category and reason, and no judge dispatched', SETTLES_WITHIN, async (t) => {
  const here = await built(t, 'row-b', { world: reviewing(), doubles: { reviewer: 'fail' }, unrecorded: `/issues/${CARD}/comments` });
  await here.ran(await here.claim());
  const refused = await here.ran(await here.claim());
  assert.equal(refused.result.status, 'rejected', `the premise: the comment's report refused:\n${traceOf(refused.events)}`);
  assert.equal((here.forge().repository.issues.find(({ number }) => number === CARD).comments ?? []).length, 1, 'the premise: the comment is on the card\'s issue');
  assert.equal(columnOf(here), 'review', 'the premise: no move was tried');
  here.rewrite({ unrecorded: undefined });
  here.engine.child.kill('SIGKILL');
  await here.restart();
  escalatedAgain(here, await here.ran(await here.claim()), 'B');
});

// Host reason: wiring; a completed escalation the owner answered resets the count, read by a later claim's `decide` through the card workflow.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: 1437 B8: a recorded loop or maker escalation separates fresh judge failure invocations
test('#1663 row D through the card workflow: a judge-failure escalation completed and answered by the owner, the card back in Review, has no escalation and the judge dispatched, its earlier failures counted no more', SETTLES_WITHIN, async (t) => {
  const here = await built(t, 'row-d', { world: reviewing(), doubles: { reviewer: 'fail' } });
  await here.ran(await here.claim());
  await here.ran(await here.claim());
  assert.equal(columnOf(here), 'owner', 'the premise: the escalation completed');
  // The owner answers: the escalation's label off the card's issue, and the card moved back to Review.
  here.alter((repository, model, writes) => {
    const issue = repository.issues.find(({ number }) => number === CARD);
    issue.labels = (issue.labels ?? []).filter((label) => label !== 'rigger:escalated');
    writes.push({ operation: 'moveItem', args: ['item-1', rigger.board.columns.review] });
  });
  const { result, events } = await here.ran(await here.claim());
  assert.equal(result.status, 'fulfilled', `the claim returned:\n${traceOf(events)}`);
  assert.equal(dispatchesOf(events, 'reviewer').length, 1, 'the judge dispatched');
  assert.equal(l2Of(here, 'judge.failed').length, 3, 'its third failure');
  assert.equal(l2Of(here, 'review.escalate').length, 1, 'no escalation: its earlier failures counted no more');
});

// Host reason: wiring; an event record and board an engine stopped between an escalation's record and its writes left are read by a claim's `decide` through the card workflow.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: reviewer probe: a fresh invocation retries the refused timeout escalation before dispatching again
test('#1663 row J through the card workflow: a recorded judge-failure escalation whose comment, or whose move, the board does not show is escalated again by a claim, with no judge dispatched', SETTLES_WITHIN, async (t) => {
  for (const [row, commented] of [['before the comment', false], ['after the comment', true]]) {
    await t.test(row, async (t) => {
      const here = await built(t, `row-j-${commented ? 'b' : 'a'}`, { world: reviewing(), doubles: { reviewer: 'fail' } });
      await here.ran(await here.claim());
      // The second failure, and its escalation's record, as an engine stopped after recording it leaves them.
      const [failed] = l2Of(here, 'judge.failed');
      const digest = failed.digest;
      const sink = openSink({ directory: join(here.at, 'events'), run: 'r-stopped', now: Date.now });
      const second = 'd-11111111-2222-4333-8444-555555555555';
      sink.emitter({ layer: 'L2', card: CARD, dispatch: second }).emit('judge.failed', { role: 'reviewer', pull: PULL, head: TIP, digest, outcome: { exit: 7, timedOut: false } });
      const reason = `Judge reviewer failed twice at head ${TIP}, acceptance ${digest}: dispatches ${failed.dispatch} and ${second}.`;
      sink.emitter({ layer: 'L2', card: CARD }).emit('review.escalate', { category: 'ambiguous', raiser: 'loop', pull: PULL, head: TIP, reason });
      if (commented) here.alter((repository) => { repository.issues.find(({ number }) => number === CARD).comments.push({ body: `Rigger escalates this card: ambiguous\n\n${reason}`, createdAt: '2026-12-15T09:30:00Z' }); });
      const ran = await here.ran(await here.claim());
      const raised = l2Of(here, 'review.escalate');
      assert.equal(ran.result.status, 'fulfilled', `${row}: the claim returned:\n${traceOf(ran.events)}`);
      assert.equal(raised.length, 2, `${row}: escalated again`);
      assert.deepEqual([raised[1].category, raised[1].reason], ['ambiguous', reason], `${row}: with the same category and reason`);
      assert.deepEqual(dispatchesOf(ran.events, 'reviewer'), [], `${row}: no judge dispatched`);
      assert.equal(columnOf(here), 'owner', `${row}: the card is with the owner`);
    });
  }
});

/** A world for a merge claim: the card in Review, its pull request open at `TIP` with the reviewer's sound marker, its workspace made. */
const merging = (more = {}) => ({ stage: 'review', kinds: kinded(['reviewer']), repository: pushed([sound()]), ...more });

/** The events of `here`'s record that a merge's cleanup orders: `merge.end`, the workspace's removal and the transition to Done, by name, in order. */
const cleanup = (here) => here.events().filter(({ event, to }) => event === 'merge.end' || event === 'workspace.removed' || (event === 'transition' && to === 'done')).map(({ event }) => event);

// Host reason: wiring; a merge claim's cleanup runs through the card workflow, the Service and the event record, and a later claim reads the merge.
// Ordinary decision counterpart: test/merge-activity.test.mjs :: the settle of a merge that ended on its sixteenth refusal for the gate's check writes no column, whatever the forge shows of the pull request by then
// proves R-WORK-35, R-RECORD-9
test('a merge through the card workflow, made or already made, records merge.end, then removes the workspace, then moves the card to Done; with merge.end refused, or the merge call made but its record refused, it removes nothing and moves nothing, and a later claim that reads the merge does both', SETTLES_WITHIN, async (t) => {
  await t.test('the merge made and merge.end accepted', async (t) => {
    const here = await built(t, 'cleanup-made', { world: merging(), premade: true });
    const { result, events } = await here.ran(await here.claim({ pull: PULL, head: TIP }));
    assert.equal(result.value?.outcome, 'merged', `the merge was made:\n${traceOf(events)}`);
    assert.deepEqual(cleanup(here), ['merge.end', 'workspace.removed', 'transition'], 'merge.end, then the workspace\'s removal, then the transition to Done');
    assert.equal(columnOf(here), 'done');
  });
  await t.test('the merge already made', async (t) => {
    // GitHub, or a person, merged the pull request after L2 read it, before the merge call.
    const here = await built(t, 'cleanup-already', { world: merging(), premade: true, mergedFirst: true });
    const { result, events } = await here.ran(await here.claim({ pull: PULL, head: TIP }));
    assert.equal(result.value?.outcome, 'already merged', `the merge call answered already merged:\n${traceOf(events)}`);
    assert.deepEqual(cleanup(here), ['merge.end', 'workspace.removed', 'transition'], 'merge.end, then the workspace\'s removal, then the transition to Done');
    assert.equal(existsSync(join(here.root, 'workspace')), false, 'the workspace removed');
    assert.equal(columnOf(here), 'done');
  });
  for (const [row, options, failed] of [
    ['merge.end refused', { refuses: [{ event: 'merge.end', times: 1 }] }, 'event-refused'],
    ['the merge call made with its record refused', { unrecorded: `/pulls/${PULL}/merge` }, 'event-refused'],
  ]) {
    await t.test(row, async (t) => {
      const queue = `cleanup-${row.split(' ')[1].replace(/[^a-z]/g, '')}`;
      const here = await built(t, queue, { world: merging(), premade: true, ...options });
      const { result, events } = await here.ran(await here.claim({ pull: PULL, head: TIP }));
      assert.equal(result.status, 'rejected', `${row}: the claim ended with the failure:\n${traceOf(events)}`);
      assert.equal(result.reason.cause?.type, failed, `${row}: the failure reports the unrecorded write`);
      assert.equal(here.forge().repository.pullRequests[0].merged, true, `${row}: the premise: the forge made the merge`);
      assert.deepEqual(scheduledOn(events).filter(({ name }) => ['removeWorkspace', 'settleMerge'].includes(name)), [], `${row}: no removal and no settle scheduled`);
      assert.equal(existsSync(join(here.root, 'workspace')), true, `${row}: nothing removed`);
      assert.equal(columnOf(here), 'review', `${row}: the card not moved to Done`);
      if (options.unrecorded !== undefined) {
        const [ended] = here.record('merge.end');
        assert.deepEqual([ended?.outcome, ended?.sha], ['merged', 'm'.repeat(40)], `${row}: merge.end records the result and SHA the forge answered`);
      }
      // A later claim reads the merge.
      const later = await here.ran(await here.claim());
      assert.equal(later.result.status, 'fulfilled', `${row}: the later claim returned:\n${traceOf(later.events)}`);
      assert.deepEqual(cleanup(here).filter((event) => event !== 'merge.end'), ['workspace.removed', 'transition'], `${row}: the later claim removes the workspace, then moves the card to Done`);
      assert.equal(existsSync(join(here.root, 'workspace')), false, `${row}: the workspace removed`);
      assert.equal(columnOf(here), 'done', `${row}: the card in Done`);
    });
  }
});

/** A world for a maker's claim: the card in Ready under a kind whose maker is `engineer` and whose panel is the reviewer. */
const ready = (more = {}) => ({ kinds: kinded(['reviewer']), ...more });

/** Each `attempt.decided` decision `here`'s record holds, in order. */
const decisionsOf = (here) => l2Of(here, 'attempt.decided').map(({ decision }) => decision);

/** The outcomes `events` answered for each `prepareWorkspace` of the attempt's workspace, in order. */
const preparesOf = (events) => scheduledOn(events).filter(({ name, input }) => name === 'prepareWorkspace' && input.judge === undefined && input.escalation === undefined)
  .map((each) => decoded(settledOn(events, each).result.payloads[0]).outcome);

// Host reason: wiring; each attempt the card workflow could not make reaches L2's attempt decision through the Service, real dispatches and the admission record.
// Ordinary decision counterpart: test/activities.test.mjs :: each Writes activity has the effect its row of the card's table gives, and no other, where L2 answers the row's case
// proves R-FAIL-2, R-FAIL-8, R-ESCALATE-12
test('A1 to A10: an attempt the card workflow could not make takes v0\'s path, each claim\'s run returning', SETTLES_WITHIN, async (t) => {
  /** Runs the claim of the scene `name` with `options`, and answers it once its run has returned. */
  const claimOf = async (t, name, options) => {
    const here = await built(t, name, options);
    const ran = await here.ran(await here.claim());
    assert.equal(ran.result.status, 'fulfilled', `${name}: the claim's run returned:\n${traceOf(ran.events)}`);
    return { here, ...ran };
  };
  await t.test('A1: a workspace not made on the first attempt', async (t) => {
    const { here, events } = await claimOf(t, 'a1', { world: ready(), doubles: { engineer: 'push', reviewer: 'mark' }, fails: { workspace: ['not made'] } });
    assert.deepEqual(preparesOf(events), ['unmade', 'made'], 'A1: the card tried once more');
    const [maker] = dispatchesOf(events, 'engineer');
    const [, second] = scheduledOn(events).filter(({ name }) => name === 'prepareWorkspace');
    assert.ok(maker.id > second.id, 'A1: no maker dispatched before the second attempt\'s workspace');
    assert.deepEqual(decisionsOf(here), ['again']);
  });
  await t.test('A2: a workspace not made on both attempts', async (t) => {
    const { here, events, result } = await claimOf(t, 'a2', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['not made', 'not made'] } });
    assert.equal(result.value.action, 'hold', 'A2: held');
    assert.deepEqual(dispatchesOf(events, 'engineer'), [], 'A2: no maker dispatched');
    assert.deepEqual(decisionsOf(here), ['again', 'hold'], 'A2: the reason recorded');
    assert.equal(here.closers().length, 1, 'A2: admission closed');
    assert.match(here.closers()[0].reason, /held after two failures the same way/, 'A2: the closer records the reason');
  });
  await t.test('A3: a judge\'s provider CLI not found on two attempts', async (t) => {
    const { here, events } = await claimOf(t, 'a3', { world: reviewing(), doubles: { reviewer: 'mark' }, missing: { reviewer: 2 } });
    assert.equal(dispatchesOf(events, 'reviewer').length, 2, 'A3: the judge tried once more');
    assert.equal(here.runs('reviewer'), 0, 'A3: neither started');
    assert.equal(here.closers().length, 1, 'A3: admission closed after the second');
    assert.deepEqual(l2Of(here, 'attempt.decided').map(({ decision }) => decision), ['again', 'hold'], 'A3: the reason recorded');
    assert.deepEqual(l2Of(here, 'judge.failed'), [], 'A3: no judge.failed for either');
  });
  await t.test('A4: a judge\'s directory not made, beside another judge', async (t) => {
    const { here, events } = await claimOf(t, 'a4', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'mark', architect: 'mark' }, fails: { reviewer: ['not made'] } });
    assert.deepEqual(dispatchesOf(events, 'reviewer'), [], 'A4: that judge not dispatched');
    assert.equal(dispatchesOf(events, 'architect').length, 1, 'A4: the other judge dispatched');
    const next = await here.ran(await here.claim());
    assert.equal(dispatchesOf(next.events, 'reviewer').length, 1, `A4: the next start tries the first judge again:\n${traceOf(next.events)}`);
  });
  for (const [row, options, refusal] of [
    ['A5: a judge\'s directory refused', { world: reviewing(), doubles: { reviewer: 'mark' }, fails: { reviewer: ['refused'] } }, /refuses to replace it/],
    ['A6: the workspace\'s directory refused', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['refused'] } }, /refuses to replace it/],
    ['A8: a judge\'s scratch directory refused', { world: reviewing(), doubles: { reviewer: 'mark' }, scratch: ['reviewer'] }, /R-WORK-26 refuses it/],
    ['A10: a workspace not made, then one refused', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['not made', 'refused'] } }, /refuses to replace it/],
  ]) {
    await t.test(row, async (t) => {
      const { here, events } = await claimOf(t, row.slice(0, row.indexOf(':')).toLowerCase(), options);
      const raised = l2Of(here, 'review.escalate');
      assert.equal(raised.length, 1, `${row}: escalated once:\n${traceOf(events)}`);
      assert.equal(raised[0].category, 'ambiguous');
      assert.match(raised[0].reason, refusal, `${row}: naming the refusal`);
      assert.equal(columnOf(here), 'owner', `${row}: to the owner`);
      assert.equal(here.closers().length, 0, `${row}: never a hold`);
      const judge = options.fails?.reviewer !== undefined || options.scratch !== undefined;
      if (judge) assert.equal(scheduledOn(events).filter(({ name, input }) => name === (options.scratch ? 'dispatchRole' : 'prepareWorkspace') && input.judge === 'reviewer').length, 1, `${row}: no second attempt`);
      else assert.equal(preparesOf(events).length, options.fails.workspace.length, `${row}: no further attempt`);
    });
  }
  await t.test('A7: the maker\'s dispatch never started, on two attempts', async (t) => {
    const { here, events, result } = await claimOf(t, 'a7', { world: ready(), doubles: { engineer: 'push' }, missing: { engineer: 2 } });
    assert.equal(dispatchesOf(events, 'engineer').length, 2, 'A7: the card tried once more');
    assert.equal(here.runs('engineer'), 0, 'A7: no maker work');
    assert.equal(result.value.action, 'hold');
    assert.deepEqual(decisionsOf(here), ['again', 'hold'], 'A7: the reason recorded');
    assert.equal(here.closers().length, 1, 'A7: admission closed');
  });
  await t.test('A9: a workspace not made, then the maker\'s dispatch never started', async (t) => {
    const { here, result } = await claimOf(t, 'a9', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['not made'] }, missing: { engineer: 1 } });
    assert.equal(result.value.action, 'stop', 'A9: the card stops');
    assert.deepEqual(decisionsOf(here), ['again', 'stop']);
    assert.equal(here.closers().length, 0, 'A9: admission stays open');
  });
});

/** The routing comment L2 writes on a card's issue as it sends its ambiguous escalation to the role `pm`, as `test/activities.test.mjs` records it. */
const ROUTED = ['Rigger sends this card\'s ambiguous escalation to a role.', '', 'Role: pm', 'Category: ambiguous', 'Acceptance item: 1', 'the item names no verb', ''].join('\n');

/** A world for a maker that escalates as ambiguous, a category whose destination is the role `pm`. */
const escalating = (more = {}) => ready({ escalate: { ...rigger.escalate, ambiguous: 'pm' }, ...more });

// Host reason: wiring; an escalation L2 routes to a role has that role dispatched under the same claim, through the card workflow, real dispatches and the Service.
// Ordinary decision counterpart: test/activities.test.mjs :: each Writes activity has the effect its row of the card's table gives, and no other, where L2 answers the row's case
// proves R-ESCALATE-15, R-ESCALATE-16, R-ESCALATE-18, R-ESCALATE-23, R-ESCALATE-24, R-ESCALATE-25, R-ESCALATE-26
test('E1 to E8: an escalation routed to a role takes v0\'s path through the card workflow', SETTLES_WITHIN, async (t) => {
  await t.test('E1 and E3: the role dispatched under the same claim, handed the card, its acceptance and the maker\'s reason, then moving the card to Review', async (t) => {
    const here = await built(t, 'e1-routed', { world: escalating(), doubles: { engineer: 'note:ambiguous', pm: 'push' } });
    const { result, events } = await here.ran(await here.claim());
    assert.equal(result.status, 'fulfilled', `E1: the run returned:\n${traceOf(events)}`);
    assert.equal(dispatchesOf(events, 'routed').length, 1, 'E1: the role dispatched in the claim\'s run');
    assert.equal(here.runs('pm'), 1, 'E1: the role ran');
    const handed = here.instruction('pm');
    for (const [what, text] of [['the card', 'Add a verb'], ['its acceptance', PASSING.split('\n').find((line) => line.startsWith('- '))], ['the maker\'s reason', 'the item names no verb']]) assert.ok(handed.includes(text), `E1: the role is handed ${what}: ${handed}`);
    assert.doesNotMatch(handed, /verdict/i, 'E1: and no judge\'s verdict');
    assert.equal(columnOf(here), 'review', 'E3: the card moved to Review');
  });
  await t.test('E2: the role still working', async (t) => {
    const here = await built(t, 'e2-routed', { world: escalating(), doubles: { engineer: 'note:ambiguous', pm: 'hang' } });
    const handle = await here.claim();
    // The role's process, unless the run closes first, as it does where the role is never dispatched.
    const closed = here.ran(handle).then(({ events }) => { throw new assert.AssertionError({ message: `E2: the run closed before the role started:\n${traceOf(events)}` }); });
    await Promise.race([here.pid('pm'), closed]);
    closed.catch(() => {});
    assert.equal(columnOf(here), 'coding', 'E2: the card in its column');
    assert.ok(!labelsOf(here).includes('rigger:escalated'), 'E2: carrying no escalation label');
    await handle.cancel();
    await closed.catch(() => {});
  });
  for (const [row, double, missing, admissionOpen] of [['E4: the role writes an escalation note of its own', 'note:ambiguous'], ['E5: the role exits non-zero', 'fail'], ['E7: the role\'s dispatch fails to start twice', 'push', 2, true]]) {
    await t.test(row, async (t) => {
      const here = await built(t, row.slice(0, 2).toLowerCase(), { world: escalating(), doubles: { engineer: 'note:ambiguous', pm: double }, missing: missing === undefined ? {} : { pm: missing } });
      const { result, events } = await here.ran(await here.claim());
      assert.equal(result.status, 'fulfilled', `${row}: the run returned:\n${traceOf(events)}`);
      assert.equal(columnOf(here), 'owner', `${row}: the card sent to the owner`);
      if (admissionOpen) {
        assert.equal(dispatchesOf(events, 'routed').length, 2, `${row}: the role tried twice`);
        assert.equal(here.closers().length, 0, `${row}: admission open`);
      }
    });
  }
  await t.test('E6: the role\'s dispatch fails to start once, then runs', async (t) => {
    const here = await built(t, 'e6-routed', { world: escalating(), doubles: { engineer: 'note:ambiguous', pm: 'push' }, missing: { pm: 1 } });
    const { events } = await here.ran(await here.claim());
    assert.equal(dispatchesOf(events, 'routed').length, 2, 'E6: the role tried once more');
    assert.equal(here.runs('pm'), 1, 'E6: and ran');
    assert.equal(here.closers().length, 0, 'E6: admission open');
    assert.equal(columnOf(here), 'review');
  });
  await t.test('E8: a card already sent to a role escalates as ambiguous again', async (t) => {
    const here = await built(t, 'e8-routed', { world: escalating({ issueComments: [{ body: ROUTED, createdAt: '2026-12-15T08:00:00Z' }] }), doubles: { engineer: 'note:ambiguous', pm: 'push' } });
    const { events } = await here.ran(await here.claim());
    assert.equal(columnOf(here), 'owner', `E8: the card sent to the owner:\n${traceOf(events)}`);
    assert.deepEqual(dispatchesOf(events, 'routed'), [], 'E8: no role dispatched');
    assert.equal(here.runs('pm'), 0);
  });
});

/** Reads `handle`'s run until the Service no longer holds its dispatch of judge `role` pending, as it is once it has ended it by a timeout. */
async function timedOut(handle) {
  for (;;) {
    const { raw } = await handle.describe();
    if (!raw.pendingActivities.some(({ activityType }) => activityType.name === 'dispatchRole')) return;
  }
}

/** The timeout type the Service ended the first dispatch of `role` in `events` with. */
const endedWith = (events, role) => settledOn(events, dispatchesOf(events, role)[0])?.failure?.timeoutFailureInfo?.timeoutType;

/** Limits under which a judge whose role's time is ten minutes is ended by its start-to-close timeout five seconds after it starts. */
const SHORT = Object.freeze({ ...ALL_LIMITS, dispatchRole: { ...DISPATCH_LIMITS.dispatchRole, startToCloseTimeout: 5_000 - 600_000 } });

// Host reason: a real deadline; the Service ends a judge's dispatch by its heartbeat or start-to-close timeout, on a live worker cut off from it or one killed, and the card workflow settles it as v0 does.
// Ordinary decision counterpart: test/judge-answer.test.mjs :: 1437 A2: zero exit without a verdict records one failure and spends no round
// proves R-LOOP-25
test('a judge\'s dispatch the Service ends by a timeout is settled as v0 settles one: `judge.failed` for one that started and left no verdict, its verdict read for one that left one, and nothing for one that never started or whose engine died', SETTLES_WITHIN, async (t) => {
  for (const [row, double, failed] of [['a heartbeat timeout of a judge that started and left no verdict', 'hang', true], ['a heartbeat timeout of a judge that started and left a verdict', 'mark-hang', false]]) {
    await t.test(row, async (t) => {
      const here = await built(t, `timeout-${double}`, { world: reviewing(), doubles: { reviewer: double }, relay: true });
      const handle = await here.claim();
      await here.pid('reviewer');
      here.relay.refuse();
      await timedOut(handle);
      here.relay.pass();
      const { result, events } = await here.ran(handle);
      assert.equal(endedWith(events, 'reviewer'), HEARTBEAT_TIMEOUT, `${row}: the Service ended it by its heartbeat timeout:\n${traceOf(events)}`);
      assert.equal(result.status, 'fulfilled', `${row}: the run returned`);
      const failures = l2Of(here, 'judge.failed');
      if (failed) {
        assert.equal(failures.length, 1, `${row}: judge.failed recorded for the dispatch`);
        assert.equal(failures[0].outcome.exit, exitOf(here, failures[0].dispatch), `${row}: its outcome carries the exit code L1 recorded`);
      } else {
        assert.deepEqual(failures, [], `${row}: no judge.failed`);
        assert.ok(l2Of(here, 'marker.read').some(({ role, verdict }) => role === 'reviewer' && verdict === 'sound'), `${row}: the verdict read`);
      }
    });
  }
  await t.test('a start-to-close timeout of a judge that left a verdict within its role\'s time', async (t) => {
    const here = await built(t, 'timeout-start-to-close', { world: reviewing(['reviewer'], [], { handed: { roles: timed('reviewer', 600_000) } }), doubles: { reviewer: 'mark-hang' } });
    const { result, events } = await here.ran(await here.claim({}, SHORT));
    assert.equal(endedWith(events, 'reviewer'), START_TO_CLOSE, `the Service ended it by its start-to-close timeout:\n${traceOf(events)}`);
    assert.equal(result.reason?.cause?.type, 'activity-ended', 'the claim then ends with a typed failure');
    assert.deepEqual(l2Of(here, 'judge.failed'), [], 'no judge.failed');
    assert.ok(l2Of(here, 'marker.read').some(({ role, verdict }) => role === 'reviewer' && verdict === 'sound'), 'the verdict read');
  });
  for (const [row, how] of [['a heartbeat timeout before the judge\'s process started', 'heartbeat'], ['a start-to-close timeout before the judge\'s process started', 'start-to-close']]) {
    await t.test(row, async (t) => {
      const heartbeat = how === 'heartbeat';
      const here = await built(t, `unstarted-${how}`, { world: reviewing(['reviewer'], [], heartbeat ? {} : { handed: { roles: timed('reviewer', 600_000) } }), doubles: { reviewer: 'mark' }, holds: ['reviewer'], relay: heartbeat });
      const handle = await here.claim({}, heartbeat ? ALL_LIMITS : SHORT);
      await until(() => existsSync(join(here.root, 'reviewer.preparing')), t);
      if (heartbeat) here.relay.refuse();
      await timedOut(handle);
      if (heartbeat) here.relay.pass();
      writeFileSync(join(here.root, 'reviewer.go'), '');
      const { events } = await here.ran(handle);
      assert.equal(endedWith(events, 'reviewer'), heartbeat ? HEARTBEAT_TIMEOUT : START_TO_CLOSE, `${row}: the Service ended it by that timeout:\n${traceOf(events)}`);
      assert.deepEqual(l2Of(here, 'judge.failed'), [], `${row}: no judge.failed`);
    });
  }
  await t.test('a judge\'s process group reaped after the engine running it died', async (t) => {
    const here = await built(t, 'timeout-engine-died', { world: reviewing(), doubles: { reviewer: 'hang-then-mark' } });
    const handle = await here.claim();
    const pid = await here.pid('reviewer');
    here.engine.child.kill('SIGKILL');
    await here.restart();
    const { events } = await here.ran(handle);
    assert.equal(endedWith(events, 'reviewer'), HEARTBEAT_TIMEOUT, `the Service ended it by its heartbeat timeout:\n${traceOf(events)}`);
    assert.ok(alive(pid), 'the premise: the dead engine left the judge\'s process');
    const later = await here.ran(await here.claim());
    assert.equal(later.result.status, 'fulfilled', `the later claim returned:\n${traceOf(later.events)}`);
    await until(() => !alive(pid), t);
    assert.deepEqual(l2Of(here, 'judge.failed'), [], 'no judge.failed');
  });
});
