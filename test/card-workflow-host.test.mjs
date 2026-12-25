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
import { ApplicationFailure } from '@temporalio/common';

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
import { fileNamespace, runDevServer, temporalCli } from './temporal-dev-server.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { createHash } from 'node:crypto';
import { hostname } from 'node:os';
import { Connection } from '@temporalio/client';
import { cardClaims } from '../src/scheduling/claims.mjs';
import { bounded } from '../src/scheduling/activities.mjs';
import { world } from './loop-world.mjs';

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

/** The test-only workflow a test of the engine's claim boundary runs as `card`, each run open until the test closes it. */
const CLAIM_WORKFLOW = fileURLToPath(new URL('./claim-workflow.mjs', import.meta.url));

/** The claim workflow's bundle, made once for this file. */
let claimBundle;

/** Calls of the Service's that list or count workflows, by the gRPC path each is made on. */
const LISTING = /\/(List|Scan|Count)\w*WorkflowExecutions$/;

/** A worker polling `rigger`, the task queue the engine's claims start `card-<n>` on, in this file's Namespace, running the claim workflow as `card`, and shut down at the test's end. */
async function claimWorker(t) {
  claimBundle ??= workflowBundle(CLAIM_WORKFLOW);
  const native = await workerConnection({ address: server.address, tls: false }, {});
  const worker = await temporalWorker(native, { namespace, taskQueue: 'rigger', bundle: await claimBundle, activities: {} });
  const running = worker.run();
  t.after(async () => {
    worker.shutdown();
    await running;
    await native.close();
  });
}

/** The engine's production claims over this file's Namespace, through a connection that records the gRPC path of each call it makes, as `calls`. */
async function recordedClaims(t) {
  const calls = [];
  const recorder = (options, next) => {
    calls.push(options.method_definition.path);
    return next(options);
  };
  const recording = await clientConnection({ address: server.address, tls: false }, {}, { connect: (options) => Connection.connect({ ...options, interceptors: [recorder] }) });
  t.after(() => recording.close());
  return { claims: cardClaims(recording, { namespace, bundle, failureConverterPath: CONVERTER }), calls };
}

/** The `StartWorkflowExecution` calls among `calls`. */
const startsIn = (calls) => calls.filter((path) => path.endsWith('/StartWorkflowExecution')).length;

/** Opens a run of card `card`'s workflow from the test's own client, as a claim the engine did not start, and answers its run id. */
const openRun = async (card) => (await client.workflow.start('card', { taskQueue: 'rigger', workflowId: `card-${card}`, args: [{ card }] })).firstExecutionRunId;

/** Closes run `runId` of card `card`'s workflow, its latest where none is given, as `given` says: `{ result }` or `{ fail }`. */
const closeRun = (card, given, runId) => client.workflow.getHandle(`card-${card}`, runId).signal('close', given);

/** The latest run of card `card`'s workflow as the Service describes it to the test's own client, or undefined where it holds none. */
async function latestRun(card) {
  try {
    return await client.workflow.getHandle(`card-${card}`).describe();
  } catch (failure) {
    if (failure.name === 'WorkflowNotFoundError') return undefined;
    throw failure;
  }
}

/** Reads the Service until `condition`, an async read, holds, or the test ends. */
async function readUntil(condition, t) {
  while (!t.signal.aborted && !(await condition()));
}

/** Whether card `card`'s latest run is open and is not run `runId`. */
const runningOther = (card, runId) => async () => {
  const run = await latestRun(card);
  return run?.status.name === 'RUNNING' && run.runId !== runId;
};

// Host reason: wiring; the engine's describe and start of each card's `card-<n>` meet the Service's own runs, in each state the Service holds a run in.
// Ordinary decision counterpart: test/claims.test.mjs :: a run of card-<n> open at the pull is a claim: the engine starts none for it, counts it against N, and claims the next card only once it returns
test('over the production claims, the engine counts a card claimed only where its card-<n> run is open, and starts a run where the latest closed completed, failed, terminated or cancelled, or where there is none, listing nothing', SETTLES_WITHIN, async (t) => {
  await claimWorker(t);
  const { claims, calls } = await recordedClaims(t);
  const rows = { open: 9101, completed: 9102, failed: 9103, terminated: 9104, cancelled: 9105, absent: 9106 };
  const status = { open: 'RUNNING', completed: 'COMPLETED', failed: 'FAILED', terminated: 'TERMINATED', cancelled: 'CANCELLED' };
  const made = {};
  for (const [state, card] of Object.entries(rows)) {
    if (state === 'absent') continue;
    made[state] = await openRun(card);
    const handle = client.workflow.getHandle(`card-${card}`, made[state]);
    if (state === 'completed') await closeRun(card, { result: { action: 'ignore', code: null } }, made[state]);
    if (state === 'failed') await closeRun(card, { fail: 'the run failed as the test asked' }, made[state]);
    if (state === 'terminated') await handle.terminate('the test ends the run');
    if (state === 'cancelled') await handle.cancel();
    if (state !== 'open') await handle.result().catch(() => {});
  }
  for (const [state, card] of Object.entries(rows)) assert.equal((await latestRun(card))?.status.name, status[state], `the premise: card ${card}'s latest run is ${state}`);
  const built = world({ cards: Object.values(rows), concurrency: 6, claims });
  const pulling = built.loop.pull();
  for (const [state, card] of Object.entries(rows)) if (state !== 'open') await readUntil(runningOther(card, made[state]), t);
  for (const card of Object.values(rows)) await closeRun(card, { result: { action: 'return', code: null, pull: card } });
  const reached = await pulling;
  assert.deepEqual(reached.map(({ card }) => card).sort(), Object.values(rows), 'each card\'s claim settled on a run\'s result');
  for (const each of reached) assert.deepEqual(each, { card: each.card, action: 'return', code: null, pull: each.card });
  assert.equal(startsIn(calls), 5, 'the engine started one run for each card whose run was not open, and tried none for the open one');
  assert.equal((await latestRun(rows.open)).runId, made.open, 'the open card\'s claim was the run open before the pull');
  assert.deepEqual(calls.filter((path) => LISTING.test(path)), [], 'the engine listed no workflows');
});

// Host reason: wiring; the Service's refusal of a second start of an open `card-<n>` meets the engine's describe and the production claims' start.
// Ordinary decision counterpart: test/claims.test.mjs :: a run of card-<n> open at the pull is a claim: the engine starts none for it, counts it against N, and claims the next card only once it returns
test('over the production claims, the engine claiming a card whose card-<n> run is already open starts no second run, and a start of it the Service refuses starts none either', SETTLES_WITHIN, async (t) => {
  await claimWorker(t);
  const { claims, calls } = await recordedClaims(t);
  const card = 9201;
  const open = await openRun(card);
  const built = world({ cards: [card], claims });
  const pulling = built.loop.pull();
  await until(() => calls.some((path) => path.endsWith('/GetWorkflowExecutionHistory')), t);
  await claims.start(card, {});
  assert.equal((await latestRun(card)).runId, open, 'a start refused while the run is open started no run');
  await closeRun(card, { result: { action: 'ignore', code: null } }, open);
  assert.deepEqual(await pulling, [{ card, action: 'ignore', code: null }]);
  assert.equal((await latestRun(card)).runId, open, 'the run open before the pull is still the card\'s latest');
  assert.equal(startsIn(calls), 1, 'the one start was the test\'s own, refused');
});

// Host reason: wiring; the engine's N meets a `card-<n>` run the Service holds open from before the engine started.
// Ordinary decision counterpart: test/claims.test.mjs :: a run of card-<n> open at the pull is a claim: the engine starts none for it, counts it against N, and claims the next card only once it returns
// proves R-SCHED-2
test('given concurrency 1 and one card-<n> run open, the engine over the production claims starts no run for another card until that run closes, and then starts it', SETTLES_WITHIN, async (t) => {
  await claimWorker(t);
  const { claims, calls } = await recordedClaims(t);
  const [held, next] = [9301, 9302];
  const open = await openRun(held);
  const built = world({ cards: [held, next], concurrency: 1, claims });
  const running = built.loop.run();
  // The engine awaits the open run's result once its pull has taken every claim it takes.
  await until(() => calls.some((path) => path.endsWith('/GetWorkflowExecutionHistory')), t);
  assert.equal(await latestRun(next), undefined, 'no run of the other card while the open run holds the one slot');
  assert.equal(startsIn(calls), 0, 'and no start tried');
  await closeRun(held, { result: { action: 'ignore', code: null } }, open);
  await readUntil(runningOther(next, undefined), t);
  const closedTime = (await client.workflow.getHandle(`card-${held}`, open).describe()).closeTime;
  const startedTime = (await latestRun(next)).startTime;
  assert.ok(startedTime >= closedTime, `the other card's run started at ${startedTime.toISOString()}, after the open run closed at ${closedTime.toISOString()}`);
  await closeRun(next, { result: { action: 'ignore', code: null } });
  const reached = await running;
  assert.deepEqual(reached.map(({ card }) => card).sort(), [held, next]);
  assert.equal(startsIn(calls), 1, 'one run started, the other card\'s');
});

// Host reason: wiring; a run the production claims start carries their client's identity into the Service's history, and its result reaches the engine through the Service.
// Ordinary decision counterpart: test/claims.test.mjs :: a claim through the claims double starts card-<n> and takes the engine's outcome from the run's result, dispatching nothing itself
test('a card-<n> run the production claims start carries the identity rigger-<version>-<code hash> and no host name, and the engine\'s outcome for the claim is the run\'s result', SETTLES_WITHIN, async (t) => {
  await claimWorker(t);
  const { claims } = await recordedClaims(t);
  const card = 9401;
  const built = world({ cards: [card], claims });
  const pulling = built.loop.pull();
  await readUntil(runningOther(card, undefined), t);
  const { events } = await client.workflow.getHandle(`card-${card}`).fetchHistory();
  const { identity } = events[0].workflowExecutionStartedEventAttributes;
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(identity, `rigger-${version}-${createHash('sha256').update(bundle.code).digest('hex')}`, 'the identity names the version and the card workflow bundle\'s hash');
  assert.ok(!identity.includes(hostname()), `the identity ${identity} names no host`);
  const returned = { action: 'move', code: null, to: 'done', outcome: 'moved' };
  await closeRun(card, { result: returned });
  assert.deepEqual(await pulling, [{ card, ...returned }]);
});

/** A worker polling `taskQueue`, running the card workflow's own bundle over `activities`, the test's scripted ones, and shut down at the test's end. */
async function scriptedWorker(t, taskQueue, activities) {
  const native = await workerConnection({ address: server.address, tls: false }, {});
  const worker = await temporalWorker(native, { namespace, taskQueue, bundle, activities });
  const running = worker.run();
  t.after(async () => {
    worker.shutdown();
    await running;
    await native.close();
  });
}

/** The decision a dispatching claim's `decide` answers for a maker, under the least heartbeat settings the validator admits. */
const MAKER = Object.freeze({ action: 'dispatch', code: null, round: 1, heartbeatTimeout: HEARTBEAT.timeout, heartbeatInterval: HEARTBEAT.interval, timeout: 60_000 });

/**
 * Each claim whose run result names `to`, the column the run left the card in, as the engine takes
 * it for the compared column: `decides`, what each `decide` answers in turn; `answers`, what each
 * other activity answers, as `changeColumn` and `escalate` answer in `src/scheduling/activities.mjs`;
 * and `to`, the column key the result names, or undefined where the run moved the card nowhere.
 */
const PLACED = [
  { name: 'a claim stopped after its column change', decides: [{ ...MAKER, prepare: true }, { action: 'stop', code: null }], answers: {}, to: 'coding' },
  { name: 'a claim held after its column change', decides: [{ ...MAKER, prepare: true }, { action: 'hold', code: null }], answers: { holdNotice: { outcome: 'placed' } }, to: 'coding' },
  { name: 'a maker whose settle set the card aside', decides: [MAKER], answers: { settleMaker: { outcome: 'set-aside' } }, to: 'coding' },
  { name: 'a maker whose escalation was written to Owner', decides: [MAKER], answers: { settleMaker: { outcome: 'escalate' }, escalate: { outcome: 'moved', to: 'owner' } }, to: 'owner' },
  { name: 'a maker whose escalation was routed to a role', decides: [MAKER], answers: { settleMaker: { outcome: 'escalate' }, escalate: { outcome: 'routed' } }, to: 'coding' },
  { name: 'an escalation after the column change', decides: [{ ...MAKER, prepare: true }, { action: 'escalate', code: null }], answers: { escalate: { outcome: 'moved', to: 'owner' } }, to: 'owner' },
  { name: 'a panel\'s escalation, its claim moving nothing', decides: [{ action: 'judge', code: null, round: 1, judges: [] }, { action: 'escalate', code: null }], answers: { changeColumn: { outcome: 'kept' }, escalate: { outcome: 'moved', to: 'owner' } }, to: 'owner' },
  { name: 'a panel\'s stop after the maker\'s settle returned the card to Review', decides: [MAKER, { action: 'judge', code: null, round: 1, judges: [] }, { action: 'stop', code: null }], answers: { settleMaker: { outcome: 'review' } }, to: 'review' },
  { name: 'a panel\'s merge, its claim moving nothing', decides: [{ action: 'judge', code: null, round: 1, judges: [] }, { action: 'merge', code: null, pull: PULL, head: TIP }], answers: { changeColumn: { outcome: 'kept' } }, to: undefined },
];

// Host reason: wiring; the card workflow's own code shapes the result each run returns through the Service, which is what the engine takes the compared column from.
// Ordinary decision counterpart: test/claims.test.mjs :: a card a card-<n> run set aside keeps the column the run left it in as its compared column, so clock-held polls keep it skipped until it is moved
test('a card-<n> run\'s result names the column it left the card in: its claim\'s column, or the column a later settle or escalation moved it to', SETTLES_WITHIN, async (t) => {
  const cards = new Map(PLACED.map((row, at) => [9501 + at, { ...row, decided: 0 }]));
  const answer = (name, fallback) => async ({ card }) => cards.get(card).answers[name] ?? fallback;
  const activities = {
    decide: async ({ card }) => { const row = cards.get(card); row.decided += 1; return row.decides[row.decided - 1]; },
    changeColumn: answer('changeColumn', { outcome: 'moved', to: 'coding' }),
    prepareWorkspace: answer('prepareWorkspace', { outcome: 'made' }),
    dispatchRole: answer('dispatchRole', { outcome: 'ran' }),
    settleMaker: answer('settleMaker', { outcome: 'left' }),
    holdNotice: answer('holdNotice', { outcome: 'placed' }),
    escalate: answer('escalate', { outcome: 'moved', to: 'owner' }),
  };
  await scriptedWorker(t, 'placed', activities);
  for (const [card, row] of cards) {
    const handle = await client.workflow.start('card', { taskQueue: 'placed', workflowId: `card-${card}`, args: [{ card, limits: ALL_LIMITS }] });
    const result = await handle.result();
    assert.equal(result.to, row.to, `${row.name}: ${JSON.stringify(result)}`);
    // The Service holds that result, as a client of its own reads it.
    const held = JSON.parse(temporalCli(server.address, namespace, 'workflow', 'result', '--workflow-id', `card-${card}`, '--output', 'json'));
    assert.deepEqual(held.result, result, `${row.name}: the result the Service holds, ${JSON.stringify(held)}`);
  }
});

// Host reason: wiring; the production claims read a failed run's own history from the Service for the column it last moved the card to.
// Ordinary decision counterpart: test/claims.test.mjs :: a card a card-<n> run set aside keeps the column the run left it in as its compared column, so clock-held polls keep it skipped until it is moved
test('a card-<n> run that closes failed after its claim moved the card rejects, through the production claims, naming the column it last moved the card to', SETTLES_WITHIN, async (t) => {
  const failing = async () => { throw ApplicationFailure.create({ type: 'scripted', message: 'a scripted settle that fails', nonRetryable: true }); };
  // The claim's move as `change` in transitions.mjs fails it: the board took it and its record was refused, or the board refused it.
  const taken = bounded('changeColumn', async () => { throw Object.assign(new Error('the record was refused'), { code: 'EVENT_REFUSED', column: rigger.board.columns.coding }); }, rigger.board.columns);
  const refused = bounded('changeColumn', async () => { throw new Error('the board refused the move'); }, rigger.board.columns);
  const rows = new Map([
    [9601, { name: 'a settle that failed after the claim moved the card', changeColumn: async () => ({ outcome: 'moved', to: 'coding' }), settleMaker: failing, to: 'coding' }],
    [9602, { name: 'a claim\'s move the board took, its record refused', changeColumn: taken, to: 'coding' }],
    [9603, { name: 'a claim\'s move the board refused', changeColumn: refused, to: undefined }],
  ]);
  const scripted = (name) => async (input) => rows.get(input.card)[name](input);
  await scriptedWorker(t, 'failing', {
    decide: async () => MAKER,
    changeColumn: scripted('changeColumn'),
    prepareWorkspace: async () => ({ outcome: 'made' }),
    dispatchRole: async () => ({ outcome: 'ran' }),
    settleMaker: scripted('settleMaker'),
  });
  const { claims } = await recordedClaims(t);
  for (const [card, row] of rows) {
    await client.workflow.start('card', { taskQueue: 'failing', workflowId: `card-${card}`, args: [{ card, limits: ALL_LIMITS }] });
    const failure = await claims.result(card).then(() => assert.fail(`${row.name}: the run returned`), (error) => error);
    assert.equal(failure.to, row.to, `${row.name}: ${failure.cause?.message ?? failure.message}`);
    // The Service holds the run failed, as a client of its own reads it.
    const described = JSON.parse(temporalCli(server.address, namespace, 'workflow', 'describe', '--workflow-id', `card-${card}`, '--output', 'json'));
    assert.match(JSON.stringify(described), /FAILED/, `${row.name}: the run closed failed`);
  }
});
