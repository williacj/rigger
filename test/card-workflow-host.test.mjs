// ABOUTME: Proves L3's card workflow on a real Temporal dev server, with the fake forge and agent
// doubles L1 dispatches as real processes: a card carried from Ready to merged, a maker redone once
// after its worker is killed, each ending during a run and each failure to the run's close, the
// workflow's shape, a judge's prompt over its limit, `RiggerStep` before every activity, what the
// Service stores of a card's runs under `R-SAFE-12`, and every history this file makes replayed
// against the bundle that made it.

// The test of rows E3 and E4 declares no `// proves`: card #1600's "Tests with no requirement to
// claim" names it, on the terms card #1747 gave for no write after the run closes.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hostname } from 'node:os';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { Client } from '@temporalio/client';
import proto from '@temporalio/proto';
import { ApplicationFailure } from '@temporalio/common';

import rigger from '../rigger.config.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { ACTIONS, configNames, DISPATCH_LIMITS, HOLD_SAVED, LIMITS } from '../src/scheduling/activities.mjs';
import { CATEGORIES } from '../src/config/validate.mjs';
import { CODES } from '../src/workflow/next-action.mjs';
import { holdSaved, riggerStep, STEPS } from '../src/scheduling/workflows.mjs';
import { clientConnection, temporalClient, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { CARD } from './activities-world.mjs';
import { PULL, TIP } from './card-doubles.mjs';
import { markerComment, recordEvent } from './fake-repository.mjs';
import { PASSING } from './loop-world.mjs';
import { alive, fixture, until } from './process-fixtures.mjs';
import { temporalRelay } from './temporal-relay.mjs';
import { fileNamespace, runDevServer } from './temporal-dev-server.mjs';
import { temporalCli } from './temporal-dev-server.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { Connection } from '@temporalio/client';
import { cardClaims } from '../src/scheduling/claims.mjs';
import { bounded } from '../src/scheduling/activities.mjs';
import { world } from './loop-world.mjs';
import { COLUMNS, cardIn } from './loop-world.mjs';
import { LINE_DELETED, LINE_MOVED } from '../src/execution/workspace.mjs';
import { rmSync } from 'node:fs';
import { loop } from '../src/scheduling/loop.mjs';
import { riggerWorkers } from '../src/scheduling/workers.mjs';
import { readSide } from '../src/substrate/forge/read.mjs';
import { activityBeat, serviceContact } from '../src/substrate/temporal.mjs';
import { workersWorld } from './workers-world.mjs';
import { scheduledIn as scheduledOn, settleOf as settledOn, sound, trace as traceOf, workersScene } from './workers-scene.mjs';
import { appendFileSync } from 'node:fs';
import { openSink, streamPath } from '../src/observation/sink.mjs';

/** The card workflow's source and its failure converter's, as a worker and the replay load them. */
const WORKFLOWS = fileURLToPath(new URL('../src/scheduling/workflows.mjs', import.meta.url));
const CONVERTER = fileURLToPath(new URL('../src/scheduling/failures.mjs', import.meta.url));

/** The test-only workflow that throws through the card workflow's catch-all. */
const THROWING = fileURLToPath(new URL('./card-throwing-workflow.mjs', import.meta.url));

/** The test-only workflow named `card` whose first command differs from the card workflow's. */
const DIVERGING = fileURLToPath(new URL('./card-diverging-workflow.mjs', import.meta.url));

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

/** The text the data-rule tests plant in the forge's text, its error text and the agent doubles' output, which nothing the Service stores may hold. */
const MARKER = 'rigger-planted-marker-q7xv';

/** What an agent double that says `MARKER` runs first. */
const SAYS = `echo "${MARKER}"\necho "${MARKER}" >&2`;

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
  bundle = await workflowBundle(WORKFLOWS, CONVERTER);
  client = temporalClient(connection, { namespace, bundle, failureConverterPath: CONVERTER });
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
 * pid, then pushes once a line reaches the pipe `<role>.go` the test made. `saysOnce` and
 * `saysMark` are `once` and `mark`, first writing `MARKER` to their output and error streams, as an
 * agent's transcript would hold the card's text.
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
  saysOnce: (where) => `${SAYS}\n${DOUBLE.once(where)}`,
  saysMark: (where) => `${SAYS}\n${DOUBLE.mark(where)}`,
};

/**
 * A scene for one claim: directories of its own, each role's agent double as `doubles` names it,
 * and the worker process over them, reaching the Service through a relay where `relay` is set. Each
 * process the scene leaves, the workers and the doubles included, is killed at the test's end by
 * the pid it recorded. `restart()` starts another worker over the same directories and forge.
 */
async function scene(t, name, { world, doubles, relay: relayed = false, hold, fail, activitiesOnly, heartbeat = HEARTBEAT, config, slowKill, refuses, unwaited, afterMerge }) {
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
  const options = { address: relay?.address ?? server.address, namespace, taskQueue: name, bundle: bundleFile, converter: CONVERTER, at, world, refuses, ...paths, heartbeat, config, slowKill, hold, fail, activitiesOnly, unwaited, afterMerge };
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

/** The task queue the planted card's claims run on. */
const PLANTED = 'planted';

/**
 * Carries card `CARD` to merged with `MARKER` planted in its title, its body, a comment on its
 * issue, the error text of the first forge write and the agent doubles' output: a first claim that
 * fails at that write, a dispatching claim whose maker is redone after its worker is killed and
 * whose one judge rules sound, the claim answering the merge, and the merge claim. Answers what the
 * Service stores of each run: its history, its description, and the task queues' pollers.
 */
async function plant(t) {
  const here = await scene(t, PLANTED, {
    world: { kinds: kinded(['reviewer']), title: `Add a verb ${MARKER}`, body: `${MARKER} in the card's body.\n\n${PASSING}`, issueComments: [{ body: `${MARKER} in a comment`, createdAt: '2026-12-15T09:00:00Z' }] },
    doubles: { engineer: 'saysOnce', reviewer: 'saysMark' },
    fail: { on: 'write', message: `the forge refused the write: ${MARKER}` },
  });
  const handles = [];
  const failed = await claimed(PLANTED);
  handles.push(failed);
  await failed.result().then(() => assert.fail('the first claim returned'), () => {});
  // The worker started again after the kill fails no forge call.
  writeFileSync(join(here.root, 'options.json'), JSON.stringify({ ...here.options, fail: undefined }));
  const dispatching = await claimed(PLANTED);
  handles.push(dispatching);
  await here.pid('engineer');
  here.child.kill('SIGKILL');
  await here.restart();
  await dispatching.result();
  const answering = await claimed(PLANTED);
  handles.push(answering);
  assert.equal((await answering.result()).action, 'merge', 'the third claim answers the merge');
  const merge = await claimed(PLANTED, { pull: PULL, head: TIP });
  handles.push(merge);
  assert.equal((await merge.result()).outcome, 'merged', 'the merge claim merged');
  const runs = [];
  for (const handle of handles) {
    const events = await closed(handle);
    const { history } = histories.at(-1);
    const { raw } = await client.workflow.getHandle(handle.workflowId, handle.firstExecutionRunId).describe();
    runs.push({ workflowId: handle.workflowId, runId: handle.firstExecutionRunId, events, history, described: raw });
  }
  const pollers = [];
  for (const name of [PLANTED, 'rigger-merge']) {
    for (const taskQueueType of [1, 2]) pollers.push(...(await connection.workflowService.describeTaskQueue({ namespace, taskQueue: { name, kind: 1 }, taskQueueType })).pollers);
  }
  return { runs, pollers };
}

/** The Service's closed set of causes of a workflow task failure, and the one for non-determinism. */
const TASK_FAILED = proto.temporal.api.enums.v1.WorkflowTaskFailedCause;
const NON_DETERMINISTIC = TASK_FAILED.WORKFLOW_TASK_FAILED_CAUSE_NON_DETERMINISTIC_ERROR;

// Host reason: wiring; a failure the activity wrapper makes, and one the Temporal SDK's core composes for non-determinism, reach the Service's history through the worker and the failure converter.
// Ordinary decision counterpart: test/failures.test.mjs :: each failure the failure converter emits holds no stack trace and no cause, whatever the error it is handed carried
// proves R-SAFE-12
test('one card run\'s history holds a failure from Rigger\'s code and a non-determinism failure the SDK\'s core composes, each holding only what its row of the data rule admits, the second keeping the Service\'s non-determinism cause', SETTLES_WITHIN, async (t) => {
  const divergingBundle = await workflowBundle(DIVERGING, CONVERTER);
  // The card's activities in a worker process polling for activities alone: `decide` holds at its
  // first board read, then fails as the event record refuses its answer.
  const here = await scene(t, 'diverging', { world: { kinds: kinded(['reviewer']) }, doubles: {}, hold: 'board read', refuses: 'decide.answered', activitiesOnly: true });
  const worked = await workerConnection({ address: server.address, tls: false }, {});
  t.after(() => worked.close());
  /** Runs a workflow worker over `code` on the queue until `done` answers. */
  const workflowsOf = async (code, done) => (await temporalWorker(worked, { namespace, taskQueue: 'diverging', bundle: code, activities: {}, failureConverterPath: CONVERTER })).runUntil(done);
  const handle = await workflowsOf(bundle, async () => {
    const claim = await claimed('diverging');
    await here.says('holding');
    return claim;
  });
  const run = client.workflow.getHandle(handle.workflowId, handle.firstExecutionRunId);
  const taskFailed = async () => (await run.fetchHistory()).events.some((each) => each.workflowTaskFailedEventAttributes);
  // A worker loading another workflow as `card` takes the task the activity's failure schedules, and fails it.
  await workflowsOf(divergingBundle, async () => {
    here.release();
    while (!(await taskFailed()));
  });
  // The card workflow's own bundle takes the task again, and the run ends with the activity's failure.
  await workflowsOf(bundle, () => run.result().then(() => assert.fail('the run returned'), () => {}));
  const events = await closed(handle);
  const failures = [
    ['the activity\'s failure', first(events, 'activityTaskFailedEventAttributes')?.failure],
    ['the run\'s failure', first(events, 'workflowExecutionFailedEventAttributes')?.failure],
  ];
  for (const [what, failure] of failures) {
    assert.ok(failure, `${what} is in the history:\n${trace(events)}`);
    assert.equal(failure.applicationFailureInfo?.type, 'event-refused', `${what}: a type from the closed set`);
    // Fixed wording with the activity's type and a log id: once those are taken out, words alone are left.
    assert.match(failure.message.replace(/\blog-[0-9a-f-]{36}\b/, ' ').replace(/\bdecide\b/, ' '), /^[A-Za-z ;:,.']+$/, `${what}: fixed wording with a log id: ${failure.message}`);
    assert.equal(failure.stackTrace ?? '', '', `${what}: no stack trace`);
    assert.equal(failure.cause ?? null, null, `${what}: no cause`);
    assert.equal(failure.applicationFailureInfo.details ?? null, null, `${what}: no details`);
  }
  const nondeterminism = first(events, 'workflowTaskFailedEventAttributes');
  assert.ok(Object.values(TASK_FAILED).includes(nondeterminism?.cause), 'the task failure\'s cause is from the Service\'s closed set');
  assert.equal(nondeterminism.cause, NON_DETERMINISTIC, `the task failure keeps the Service's non-determinism cause, whatever its wording: ${nondeterminism.failure?.message}`);
  const composed = nondeterminism.failure;
  assert.equal(composed.stackTrace ?? '', '', 'the non-determinism failure: no stack trace');
  assert.equal(composed.cause ?? null, null, 'the non-determinism failure: no cause');
  assert.equal(composed.applicationFailureInfo?.details ?? null, null, 'the non-determinism failure: no details');
  // The core's wording over history event ids and event types, activity types and ids: what is left
  // once those are taken out is the core's error code and fixed words alone.
  const eventTypes = Object.keys(proto.temporal.api.enums.v1.EventType).map((name) => name.replace(/^EVENT_TYPE_/, '').toLowerCase().replace(/(^|_)([a-z])/g, (_, __, letter) => letter.toUpperCase()));
  const named = [...eventTypes, ...STEPS, ...scheduledIn(events).map(({ activityId }) => activityId), handle.workflowId, handle.firstExecutionRunId].sort((a, b) => b.length - a.length);
  const left = named.reduce((text, name) => text.split(name).join(' '), composed.message).replace(/\d+/g, ' ');
  assert.match(left, /^\[TMPRL\s+\] [A-Za-z ():,]+$/, `the non-determinism failure holds the core's wording over ids and types alone: ${composed.message}`);
});

/** Whether `bytes`, a protobuf encoding or a string, holds `MARKER`. */
const marked = (bytes) => Buffer.from(bytes).includes(MARKER);

/** Every value at a key named `key` anywhere in `value`, a decoded protobuf message. */
function everyAt(value, key, found = []) {
  if (value === null || typeof value !== 'object' || value instanceof Uint8Array) return found;
  for (const [name, each] of Object.entries(value)) {
    if (name === key && each !== null && each !== undefined) found.push(each);
    everyAt(each, key, found);
  }
  return found;
}

/** Each place the planted-marker test reads, by name, with what the Service stores there for the planted card's runs, each a protobuf encoding or a string. */
function placesOf({ runs, pollers }) {
  const { History } = proto.temporal.api.history.v1;
  const { Failure } = proto.temporal.api.failure.v1;
  const { SearchAttributes, Memo } = proto.temporal.api.common.v1;
  const events = runs.flatMap(({ history }) => history.events);
  return {
    histories: runs.map(({ history }) => History.encode(history).finish()),
    failures: everyAt(runs.map(({ history }) => history), 'failure').map((failure) => Failure.encode(failure).finish()),
    'workflow ids': runs.flatMap(({ workflowId, runId, described }) => [workflowId, runId, described.workflowExecutionInfo.execution.workflowId, described.workflowExecutionInfo.execution.runId]),
    'activity ids': events.filter((each) => each.activityTaskScheduledEventAttributes).map((each) => each.activityTaskScheduledEventAttributes.activityId),
    'search attributes': [
      ...runs.map(({ described }) => SearchAttributes.encode(described.workflowExecutionInfo.searchAttributes ?? {}).finish()),
      ...everyAt(runs.map(({ history }) => history), 'searchAttributes').map((each) => SearchAttributes.encode(each).finish()),
    ],
    memos: [
      ...runs.map(({ described }) => Memo.encode(described.workflowExecutionInfo.memo ?? {}).finish()),
      ...everyAt(runs.map(({ history }) => history), 'memo').map((each) => Memo.encode(each).finish()),
    ],
    'worker identities': [...everyAt(events, 'identity'), ...pollers.map(({ identity }) => identity)],
  };
}

// Host reason: wiring; the forge's text, its error text and the agent doubles' output meet the card workflow, its activities and the Service's own stores through real dispatches.
// Ordinary decision counterpart: test/activities.test.mjs :: whatever an activity throws leaves as a failure of a closed type Temporal does not retry, holding nothing of it, and the worker's log holds what it says, in full, under the failure's log id
// proves R-SAFE-12
test('a card carried to merged with a marker planted in the forge\'s text, its error text and the agent doubles\' output leaves no marker in the histories, failures, workflow and activity ids, search attributes, memos or worker identities the Service stores', SETTLES_WITHIN, async (t) => {
  const exported = await plant(t);
  const places = placesOf(exported);
  for (const [place, held] of Object.entries(places)) assert.ok(held.length > 0, `the Service stores something at ${place} for the planted card`);
  assert.deepEqual(Object.entries(places).filter(([, held]) => held.some(marked)).map(([place]) => place), [], 'no place the Service stores holds the marker');
});

/**
 * The kinds of value `R-SAFE-12`'s table admits in a payload, as the payload schema below uses them:
 * card, pull request and issue numbers, SHAs, enums, counts and durations, each a check of a value.
 * An enum is one of a closed set the schema names; a flag is an enum of its own.
 */
const VALUES = {
  number: (value) => Number.isSafeInteger(value) && value > 0,
  sha: (value) => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value),
  count: (value) => Number.isSafeInteger(value) && value >= 0,
  duration: (value) => Number.isSafeInteger(value) && value >= 0,
  enum: (set) => (value) => set.includes(value),
};

/** What a write's or a dispatch's result says came of it: the closed set the activities answer. */
const OUTCOMES = Object.freeze(['moved', 'kept', 'routed', 'placed', 'closed', 'gone', 'review', 'escalate', 'set-aside', 'withheld', 'left', 'merged', 'already merged', 'refused', 'not merged', 'made', 'removed', 'ran', 'ended']);

/** A check of an object holding only `fields`, each a check by name, those `optional` names may be absent. */
const shape = (fields, optional = []) => (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every((key) => Object.hasOwn(fields, key) && fields[key](value[key]))
  && Object.keys(fields).every((key) => optional.includes(key) || Object.hasOwn(value, key));

/** A check of a list whose every entry `each` admits. */
const listOf = (each) => (value) => Array.isArray(value) && value.every(each);

/** A check of an object whose every key `key` admits and every value `each` does. */
const mapOf = (key, each) => (value) => value !== null && typeof value === 'object' && Object.entries(value).every(([name, held]) => key(name) && each(held));

const ROLE = VALUES.enum(NAMES.roles);
const STEP_NAME = VALUES.enum(NAMES.steps);

/**
 * The payload schema: each kind a payload of a card run's history may decode to, by name, as a check
 * of its decoded value. Each field holds only a kind of value `VALUES` names.
 *
 * - `claim`: the card workflow's input, its card, each activity's limits by name, and a merge claim's target.
 * - `answer`: what the card workflow or an activity answers, as `decide`'s result, a write's or a dispatch's.
 * - `activity input`: what the card workflow hands an activity.
 * - `RiggerStep`: the search attribute's value, an activity's name, and for a dispatch its role and round.
 * - `heartbeat details`: a dispatch's heartbeat, exactly its role and its round.
 */
const PAYLOAD_KINDS = {
  claim: shape({
    card: VALUES.number,
    limits: mapOf(VALUES.enum(STEPS), shape({ cancellationType: VALUES.enum(['WAIT_CANCELLATION_COMPLETED']), retry: shape({ maximumAttempts: VALUES.count }), startToCloseTimeout: VALUES.duration, heartbeatTimeout: VALUES.duration }, ['heartbeatTimeout'])),
    pull: VALUES.number,
    head: VALUES.sha,
  }, ['pull', 'head']),
  answer: shape({
    action: VALUES.enum(ACTIONS), following: VALUES.enum(ACTIONS), code: VALUES.enum(CODES), to: VALUES.enum(Object.keys(rigger.board.columns)), category: VALUES.enum(CATEGORIES),
    outcome: VALUES.enum(OUTCOMES), pull: VALUES.number, issue: VALUES.number, head: VALUES.sha, unknown: VALUES.enum([true]), gateBehind: VALUES.enum([true]), prepare: VALUES.enum([true]), finished: VALUES.enum([true]),
    heartbeatTimeout: VALUES.duration, heartbeatInterval: VALUES.duration, timeout: VALUES.duration, role: ROLE, step: STEP_NAME, round: VALUES.number,
    judges: listOf(shape({ role: ROLE, steps: listOf(STEP_NAME) })),
  }, ['action', 'following', 'code', 'to', 'category', 'outcome', 'pull', 'issue', 'head', 'unknown', 'gateBehind', 'prepare', 'finished', 'heartbeatTimeout', 'heartbeatInterval', 'timeout', 'role', 'step', 'round', 'judges']),
  'activity input': shape({
    card: VALUES.number, judge: ROLE, step: STEP_NAME, interval: VALUES.duration, pull: VALUES.number, head: VALUES.sha, outcome: VALUES.enum(OUTCOMES), unknown: VALUES.enum([true]), gateBehind: VALUES.enum([true]), finished: VALUES.enum([true]),
  }, ['judge', 'step', 'interval', 'pull', 'head', 'outcome', 'unknown', 'gateBehind', 'finished']),
  RiggerStep: (value) => STEPS.includes(value) || (/^(dispatchStep|dispatchRole):([^:]+):(\d+)$/.exec(value) ?? []).slice(2).every((part, at) => (at === 0 ? ROLE(part) : VALUES.number(Number(part)))) && /:/.test(value),
  'heartbeat details': shape({ role: ROLE, round: VALUES.number }),
};

/** The kind a payload at each place of a history must decode to, by the path to it from its event's attributes, with the payload's index taken out. */
const PAYLOAD_SITES = {
  'workflowExecutionStartedEventAttributes.input.payloads': 'claim',
  'workflowExecutionCompletedEventAttributes.result.payloads': 'answer',
  'activityTaskScheduledEventAttributes.input.payloads': 'activity input',
  'activityTaskCompletedEventAttributes.result.payloads': 'answer',
  'upsertWorkflowSearchAttributesEventAttributes.searchAttributes.indexedFields.RiggerStep': 'RiggerStep',
  'activityTaskTimedOutEventAttributes.failure.timeoutFailureInfo.lastHeartbeatDetails.payloads': 'heartbeat details',
};

/** A payload's value, as the SDK's default converter writes JSON or null, or undefined for any other encoding. */
function payloadValue(payload) {
  const encoding = Buffer.from(payload.metadata?.encoding ?? []).toString('utf8');
  if (encoding === 'binary/null') return null;
  if (encoding === 'json/plain') return JSON.parse(Buffer.from(payload.data ?? []).toString('utf8'));
  return undefined;
}

/** Each payload in `events`, with the path to it from its event and its event's id. */
function payloadsIn(events) {
  const found = [];
  const walk = (value, path, event) => {
    if (value === null || typeof value !== 'object' || value instanceof Uint8Array) return;
    if (value.data instanceof Uint8Array && value.metadata !== undefined) {
      found.push({ path: path.join('.'), event, payload: value });
      return;
    }
    for (const [key, each] of Object.entries(value)) walk(each, Array.isArray(value) ? path : [...path, key], event);
  };
  for (const event of events) walk(event, [], event.eventId);
  return found;
}

/** The problems of `payload`, found at `path` from its event: an empty list where it decodes to the kind its place takes. */
function payloadProblems(path, payload) {
  const kind = PAYLOAD_SITES[path];
  if (kind === undefined) return [`a payload at ${path}, a place the schema names no kind for`];
  const value = payloadValue(payload);
  return PAYLOAD_KINDS[kind](value) ? [] : [`${JSON.stringify(value)} at ${path}, which is no ${kind}`];
}

// Host reason: wiring; the payloads the Service stores are what the card workflow, its activities and the SDK's data converter write through a real card run.
// Ordinary decision counterpart: test/activities.test.mjs :: an activity fails where its result carries no code, no reason, or a value the Service may not store, one of another type that reads as an admitted one among them
// proves R-SAFE-12
test('each payload in a card run\'s history decodes to a kind the payload schema declares, each holding only what the data rule admits, and a heartbeat detail holding a field beside its role and round is no kind of it', SETTLES_WITHIN, async (t) => {
  const { runs } = await plant(t);
  const payloads = runs.flatMap(({ events }) => payloadsIn(events));
  for (const kind of Object.keys(PAYLOAD_KINDS)) assert.ok(payloads.some(({ path }) => PAYLOAD_SITES[path] === kind), `the planted card's runs hold a payload of kind ${kind}`);
  assert.deepEqual(payloads.flatMap(({ path, event, payload }) => payloadProblems(path, payload).map((problem) => `event ${event}: ${problem}`)), [], 'every payload is of a kind the schema declares');
  // The heartbeat kind is exactly its role and its round.
  const heartbeat = 'activityTaskTimedOutEventAttributes.failure.timeoutFailureInfo.lastHeartbeatDetails.payloads';
  const encoded = (value) => ({ metadata: { encoding: Buffer.from('json/plain') }, data: Buffer.from(JSON.stringify(value)) });
  assert.deepEqual(payloadProblems(heartbeat, encoded({ role: 'engineer', round: 1 })), [], 'a heartbeat of a role and a round is of the heartbeat kind');
  for (const extra of [{ pgid: 4242 }, { group: 4242 }, { sent: 1_797_328_800_000 }]) {
    assert.equal(payloadProblems(heartbeat, encoded({ role: 'engineer', round: 1, ...extra })).length, 1, `a heartbeat holding ${Object.keys(extra)} beside its role and round fails the schema`);
  }
});

// Host reason: wiring; a dispatch's heartbeat details reach the Service's history through the worker when the Service ends the dispatch by its heartbeat timeout.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: a dispatch heartbeats `role` and `round` alone: the role it runs, or the role a step prepares for, and the round `decide` answered for it
// proves R-SAFE-12
test('each dispatch\'s heartbeat details in a card run\'s history hold exactly its role and its round, and no process-group id', SETTLES_WITHIN, async (t) => {
  const { runs } = await plant(t);
  const details = runs.flatMap(({ events }) => {
    const scheduled = new Map(scheduledIn(events).map((each) => [each.id, each]));
    return events.filter((each) => each.activityTaskTimedOutEventAttributes)
      .map((each) => ({ activity: scheduled.get(Number(each.activityTaskTimedOutEventAttributes.scheduledEventId)), beats: each.activityTaskTimedOutEventAttributes.failure?.timeoutFailureInfo?.lastHeartbeatDetails?.payloads ?? [] }))
      .filter(({ activity }) => ['dispatchStep', 'dispatchRole'].includes(activity.name));
  });
  assert.ok(details.some(({ beats }) => beats.length > 0), 'the history holds a dispatch\'s heartbeat details: the maker the Service ended by its heartbeat timeout');
  for (const { activity, beats } of details) {
    for (const beat of beats) {
      const value = payloadValue(beat);
      assert.deepEqual(Object.keys(value).sort(), ['role', 'round'], `${activity.name} at event ${activity.id}: its heartbeat holds exactly its role and round: ${JSON.stringify(value)}`);
      assert.deepEqual(value, { role: activity.input.judge ?? 'engineer', round: 1 }, `${activity.name} at event ${activity.id}: the role it ran and its round`);
    }
  }
});

/** Whether a field of a decoded message holds anything: a repeated field the Service stores empty holds nothing. */
const held = (value) => !(value === undefined || value === null || (Array.isArray(value) && value.length === 0));

/** Whether `value` is a duration as the Service stores one: seconds and nanoseconds, and nothing else. */
const isDuration = (value) => value !== null && typeof value === 'object' && Object.keys(value).every((key) => ['seconds', 'nanos'].includes(key)) && Number(value.seconds ?? 0) >= 0 && Number(value.nanos ?? 0) >= 0;

/**
 * What `R-SAFE-12`'s scheduling-fields row admits in each field of a stored activity's retry policy:
 * its count of attempts, its initial and maximum intervals, as durations, and its backoff
 * coefficient. No other retry field holds anything.
 */
const RETRY_FIELDS = Object.freeze({
  maximumAttempts: (value) => Number.isSafeInteger(Number(value)) && Number(value) >= 0,
  initialInterval: isDuration,
  maximumInterval: isDuration,
  backoffCoefficient: (value) => typeof value === 'number' && Number.isFinite(value),
});

// Host reason: wiring; the Service stores an activity's scheduling fields as Rigger's limits and the Temporal SDK's defaults reach it through a real card run.
// Ordinary decision counterpart: test/activities.test.mjs :: each activity but the merge is scheduled under its class's limits: one attempt, no heartbeat timeout, and a cancellation that waits for it to end
// proves R-SAFE-12
test('each activity a card run schedules with one attempt is stored with its id, type name, timeouts and retry policy within the data rule\'s scheduling-fields row, and every other field it is sent with within another of its rows', SETTLES_WITHIN, async (t) => {
  const { runs } = await plant(t);
  const scheduled = runs.flatMap(({ events }) => events.filter((each) => each.activityTaskScheduledEventAttributes));
  assert.ok(scheduled.length > 0, 'the planted card\'s runs scheduled activities');
  for (const event of scheduled) {
    const fields = event.activityTaskScheduledEventAttributes;
    const what = `event ${event.eventId}, ${fields.activityType?.name}`;
    // The event's own fields but its attributes are the Service's: its id, time, type and task id. Any other holds nothing, as metadata or links Rigger could send would.
    assert.deepEqual(Object.keys(event).filter((key) => !['eventId', 'eventTime', 'eventType', 'taskId', 'version', 'activityTaskScheduledEventAttributes'].includes(key) && held(event[key])), [], `${what}: no field of the event beside the Service's own holds anything, such as metadata`);
    const checks = {
      activityId: (value) => /^\d+$/.test(value),
      activityType: (value) => Object.keys(value).join() === 'name' && STEPS.includes(value.name),
      scheduleToCloseTimeout: isDuration,
      scheduleToStartTimeout: isDuration,
      startToCloseTimeout: isDuration,
      heartbeatTimeout: isDuration,
      retryPolicy: (value) => Object.keys(value).filter((key) => held(value[key])).every((key) => RETRY_FIELDS[key]?.(value[key])) && Number(value.maximumAttempts) === 1,
      // A task queue's name is a fixed literal; its kind is the Service's.
      taskQueue: (value) => [PLANTED, 'rigger-merge'].includes(value.name) && Object.keys(value).every((key) => ['name', 'kind', 'normalName'].includes(key)),
      // The activity's input is checked against the payload schema; its header carries nothing.
      input: (value) => value.payloads.length === 1 && payloadProblems('activityTaskScheduledEventAttributes.input.payloads', value.payloads[0]).length === 0,
      header: (value) => Object.keys(value.fields ?? {}).length === 0,
      // The event id of the task that scheduled it is the Service's.
      workflowTaskCompletedEventId: () => true,
      // The SDK's own flag for the Service's routing by build id: its protocol metadata, which the data rule's row for the connection names.
      useWorkflowBuildId: (value) => typeof value === 'boolean',
    };
    for (const [key, value] of Object.entries(fields)) {
      assert.ok(Object.hasOwn(checks, key), `${what}: ${key} is a field the check reads`);
      assert.ok(checks[key](value), `${what}: ${key} holds ${JSON.stringify(value)}, which no row of the data rule admits there`);
    }
  }
});

/**
 * The identity `R-SAFE-12` admits for this file's clients and workers, derived apart from Rigger's
 * code: `rigger-<version>-<code hash>`, the version Rigger's \`package.json\` gives and the SHA-256
 * of the code of the bundle this file's workers load.
 */
const riggerIdentity = () => `rigger-${JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version}-${createHash('sha256').update(bundle.code).digest('hex')}`;

/** The task queue the identity tests' runs are started on, which only their own worker polls. */
const IDENTITY_QUEUE = 'identity';

let identityRuns;

/**
 * The runs the identity tests read, made once: one cancelled and one terminated through the client
 * Rigger constructs, each started through it on \`IDENTITY_QUEUE\` and taken by a worker loading
 * \`bundle\` up to its first activity, which nothing runs. Each is \`{ what, workflowId, runId }\`,
 * and has closed.
 */
const callRuns = (t) => identityRuns ??= (async () => {
  const worked = await workerConnection({ address: server.address, tls: false }, {});
  try {
    const worker = await temporalWorker(worked, { namespace, taskQueue: IDENTITY_QUEUE, bundle, activities: {}, failureConverterPath: CONVERTER });
    return await worker.runUntil(async () => {
      const runs = [];
      for (const [what, end] of [['cancelled', (run) => run.cancel()], ['terminated', (run) => run.terminate('the identity test ends its run')]]) {
        const started = await client.workflow.start('card', { taskQueue: IDENTITY_QUEUE, workflowId: WORKFLOW_ID, args: [{ card: CARD, limits: ALL_LIMITS }] });
        const run = client.workflow.getHandle(started.workflowId, started.firstExecutionRunId);
        // The worker has written its events once the run's first activity is scheduled.
        const scheduled = async () => (await run.fetchHistory()).events.some((each) => each.activityTaskScheduledEventAttributes);
        while (!(await scheduled())) assert.ok(!t.signal.aborted, `the ${what} run's first activity was scheduled before the test ended`);
        await end(run);
        await run.result().catch(() => {});
        runs.push({ what, workflowId: started.workflowId, runId: started.firstExecutionRunId });
      }
      return runs;
    });
  } finally {
    await worked.close();
  }
})();

/**
 * The full history of the run \`runId\` of \`workflowId\` as the \`temporal\` CLI reads it, a client
 * of its own in a process of its own: its events, each keyed by its attributes' name as the
 * Service's API names them.
 */
const cliHistory = ({ workflowId, runId }) => JSON.parse(temporalCli(server.address, namespace, 'workflow', 'show', '--workflow-id', workflowId, '--run-id', runId, '--output', 'json')).events;

/** The identity at each event of \`events\` that carries a non-empty one, with the event's type. */
const identitiesIn = (events) => events.flatMap((each) => Object.entries(each).filter(([key, value]) => key.endsWith('EventAttributes') && value?.identity).map(([key, value]) => ({ event: key, identity: value.identity })));

/** That every non-empty identity in \`events\` is \`expected\`, and none is or holds the test host's name. */
function onlyRiggerIdentities(events, expected, what) {
  const name = hostname();
  for (const { event, identity } of identitiesIn(events)) {
    assert.ok(!identity.includes(name), `${what}: ${event} holds an identity naming the host`);
    assert.equal(identity, expected, `${what}: ${event} carries Rigger's identity`);
  }
}

// Host reason: wiring; the client Rigger constructs reaches the Service, which stores the identity a start, a cancel request and a termination carry on the event each writes.
// Ordinary decision counterpart: test/temporal-adapter.test.mjs :: the client Rigger constructs makes its workflow calls under the identity rigger-<version>-<code hash> of the bundle it is handed, not the SDK's default naming the host
// proves R-SAFE-12
test('a start, a cancel request and a termination through the client Rigger constructs each write their event carrying the identity rigger-<version>-<code hash> of the bundle the worker loads', SETTLES_WITHIN, async (t) => {
  const runs = await callRuns(t);
  const expected = riggerIdentity();
  const held = Object.fromEntries(runs.map((run) => [run.what, cliHistory(run)]));
  const rows = [
    ['cancelled', 'workflowExecutionStartedEventAttributes'],
    ['cancelled', 'workflowExecutionCancelRequestedEventAttributes'],
    ['terminated', 'workflowExecutionStartedEventAttributes'],
    ['terminated', 'workflowExecutionTerminatedEventAttributes'],
  ];
  for (const [what, attributes] of rows) {
    const events = held[what];
    const event = first(events, attributes);
    assert.ok(event, `the ${what} run's history holds ${attributes}: ${events.map(({ eventType }) => eventType).join(', ')}`);
    assert.equal(event.identity, expected, `the ${what} run's ${attributes} carries Rigger's identity`);
  }
});

// Host reason: wiring; the Service stores the identity of each client call and of the worker on every event of a run's history.
// Ordinary decision counterpart: test/temporal-adapter.test.mjs :: the client Rigger constructs makes its workflow calls under the identity rigger-<version>-<code hash> of the bundle it is handed, not the SDK's default naming the host
// proves R-SAFE-12
test('every identity in the full history of a run cancelled and of one terminated through the client Rigger constructs, the worker\'s included, is rigger-<version>-<code hash> and names no host', SETTLES_WITHIN, async (t) => {
  const runs = await callRuns(t);
  const expected = riggerIdentity();
  for (const run of runs) {
    const { what } = run;
    const events = cliHistory(run);
    assert.ok(identitiesIn(events).some(({ event }) => event === 'workflowTaskStartedEventAttributes'), `the ${what} run's history holds an identity the worker wrote`);
    onlyRiggerIdentities(events, expected, `the ${what} run`);
  }
});

// Host reason: wiring; a client the SDK constructs with no identity reaches the Service, which stores the SDK's default identity, naming the host, on the run's start.
// Ordinary decision counterpart: its claim depends on no decision Rigger makes: the SDK's default identity and the check over a history are the test's own.
test('a run started through a client the SDK constructs with no identity holds the host\'s name in its start\'s identity, and the check of a history\'s identities fails on it', SETTLES_WITHIN, async (t) => {
  const bare = new Client({ connection, namespace });
  const started = await bare.workflow.start('card', { taskQueue: `${IDENTITY_QUEUE}-default`, workflowId: `card-${CARD}-default`, args: [{ card: CARD, limits: ALL_LIMITS }] });
  t.after(() => client.workflow.getHandle(started.workflowId, started.firstExecutionRunId).terminate('the identity test ends its run').catch(() => {}));
  const events = cliHistory({ workflowId: started.workflowId, runId: started.firstExecutionRunId });
  const start = first(events, 'workflowExecutionStartedEventAttributes');
  assert.ok(start.identity.includes(hostname()), 'the start\'s identity names the host');
  assert.throws(() => onlyRiggerIdentities(events, riggerIdentity(), 'the default client\'s run'), assert.AssertionError);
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

/** What `escalate` answers for an escalation routed to a role, as the activity answers it, under the least heartbeat settings the validator admits. */
const ROUTED_ANSWER = Object.freeze({ outcome: 'routed', role: 'pm', round: 1, heartbeatTimeout: HEARTBEAT.timeout, heartbeatInterval: HEARTBEAT.interval, timeout: 60_000 });

/**
 * Each claim whose run result names `to`, the column the run left the card in, as the engine takes
 * it for the compared column: `decides`, what each `decide` answers in turn; `answers`, what each
 * other activity answers, as `changeColumn`, `escalate` and `settleRole` answer in
 * `src/scheduling/activities.mjs`, a list answering its calls in turn;
 * and `to`, the column key the result names, or undefined where the run moved the card nowhere.
 */
const PLACED = [
  { name: 'a claim stopped after its column change', decides: [{ ...MAKER, prepare: true }, { action: 'stop', code: null }], answers: {}, to: 'coding' },
  { name: 'a claim held after its column change', decides: [{ ...MAKER, prepare: true }, { action: 'hold', code: null }], answers: { holdNotice: { outcome: 'placed' } }, to: 'coding' },
  { name: 'a maker whose settle set the card aside', decides: [MAKER], answers: { settleMaker: { outcome: 'set-aside' } }, to: 'coding' },
  { name: 'a maker whose escalation was written to Owner', decides: [MAKER], answers: { settleMaker: { outcome: 'escalate' }, escalate: { outcome: 'moved', to: 'owner' } }, to: 'owner' },
  { name: 'a maker whose escalation was routed to a role that kept the card', decides: [MAKER], answers: { settleMaker: { outcome: 'escalate' }, escalate: [ROUTED_ANSWER], settleRole: { outcome: 'kept' } }, to: 'coding' },
  { name: 'a maker whose escalation was routed to a role whose settle moved the card', decides: [MAKER], answers: { settleMaker: { outcome: 'escalate' }, escalate: [ROUTED_ANSWER], settleRole: { outcome: 'moved', to: 'review' } }, to: 'review' },
  { name: 'a maker whose routed role was escalated to the owner', decides: [MAKER], answers: { settleMaker: { outcome: 'escalate' }, escalate: [ROUTED_ANSWER, { outcome: 'moved', to: 'owner' }], settleRole: { outcome: 'escalate' } }, to: 'owner' },
  { name: 'an escalation after the column change', decides: [{ ...MAKER, prepare: true }, { action: 'escalate', code: null }], answers: { escalate: { outcome: 'moved', to: 'owner' } }, to: 'owner' },
  { name: 'a panel\'s escalation, its claim moving nothing', decides: [{ action: 'judge', code: null, round: 1, judges: [] }, { action: 'escalate', code: null }], answers: { changeColumn: { outcome: 'kept' }, escalate: { outcome: 'moved', to: 'owner' } }, to: 'owner' },
  { name: 'a panel\'s stop after the maker\'s settle returned the card to Review', decides: [MAKER, { action: 'judge', code: null, round: 1, judges: [] }, { action: 'stop', code: null }], answers: { settleMaker: { outcome: 'review' } }, to: 'review' },
  { name: 'a panel\'s merge, its claim moving nothing', decides: [{ action: 'judge', code: null, round: 1, judges: [] }, { action: 'merge', code: null, pull: PULL, head: TIP }], answers: { changeColumn: { outcome: 'kept' } }, to: undefined },
];

// Host reason: wiring; the card workflow's own code shapes the result each run returns through the Service, which is what the engine takes the compared column from.
// Ordinary decision counterpart: test/claims.test.mjs :: a card a card-<n> run set aside keeps the column the run left it in as its compared column, so clock-held polls keep it skipped until it is moved
test('a card-<n> run\'s result names the column it left the card in: its claim\'s column, or the column a later settle or escalation moved it to', SETTLES_WITHIN, async (t) => {
  // Each card answers from its own copy of its row's lists, which its calls use up in turn.
  const cards = new Map(PLACED.map((row, at) => [9501 + at, { ...row, decided: 0, answers: Object.fromEntries(Object.entries(row.answers).map(([name, given]) => [name, Array.isArray(given) ? [...given] : given])) }]));
  const answer = (name, fallback) => async ({ card }) => {
    const given = cards.get(card).answers[name];
    return (Array.isArray(given) ? given.shift() : given) ?? fallback;
  };
  const activities = {
    decide: async ({ card }) => { const row = cards.get(card); row.decided += 1; return row.decides[row.decided - 1]; },
    changeColumn: answer('changeColumn', { outcome: 'moved', to: 'coding' }),
    prepareWorkspace: answer('prepareWorkspace', { outcome: 'made' }),
    dispatchRole: answer('dispatchRole', { outcome: 'ran' }),
    settleMaker: answer('settleMaker', { outcome: 'left' }),
    holdNotice: answer('holdNotice', { outcome: 'placed' }),
    escalate: answer('escalate', { outcome: 'moved', to: 'owner' }),
    settleRole: answer('settleRole', { outcome: 'kept' }),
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
  // The scene names the queue `rigger`, so its engine runs the workers on their default queue.
  const here = await built(t, 'rigger', { world: { stage: 'review', kinds: kinded(['reviewer']), repository: pushed([markerComment({ card: CARD, pull: PULL, head: TIP, body: PASSING })]) } });
  const { result, events } = await here.ran(await here.claim({ pull: PULL, head: TIP }));
  assert.equal(result.value?.outcome, 'merged', `the merge call answered merged:\n${traceOf(events)}`);
  const [merge] = scheduledOn(events).filter(({ name }) => name === 'merge');
  const [settle] = scheduledOn(events).filter(({ name }) => name === 'settleMerge');
  assert.equal(merge.queue, 'rigger-merge', 'the merge is scheduled on rigger-merge');
  assert.ok(settledOn(events, merge)?.result, 'the merge completed');
  assert.equal(settle.queue, 'rigger', 'the merge\'s settle is scheduled on the `rigger` queue');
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

/** Reads `handle`'s run's history until `holds` its events, and answers them. */
async function untilHistory(handle, holds, { signal }) {
  for (;;) {
    signal.throwIfAborted();
    const { events } = await handle.fetchHistory();
    if (holds(events)) return events;
  }
}

/** The roles of this repository's config, with judge `role` given `timeout`. */
const timed = (role, timeout) => ({ ...rigger.roles, [role]: { ...rigger.roles[role], timeout } });

/** A world for a judges' claim: the card in Review, its pull request open at `TIP` holding `comments`, under a kind whose panel is `judges`. */
const reviewing = (judges = ['reviewer'], comments = [], more = {}) => ({ stage: 'review', kinds: kinded(judges), repository: pushed(comments), ...more });

/**
 * Appends to `here`'s record a maker's escalation: its `review.escalate`, and, where `moved`, its
 * escalation's transition, as one the owner then answered; without it, one whose write the forge
 * refused, as L2 records the escalation before its writes (`src/workflow/transitions.mjs`).
 */
function makerEscalated(here, { moved = true } = {}) {
  const sink = openSink({ directory: join(here.at, 'events'), run: 'r-owner', now: Date.now });
  sink.emitter({ layer: 'L2', card: CARD }).emit('review.escalate', { category: 'ambiguous', raiser: 'maker', pull: PULL, head: TIP, reason: 'An earlier question for the owner.' });
  if (moved) sink.emitter({ layer: 'L2', card: CARD }).emit('transition', { from: 'review', to: 'owner', cause: 'escalated' });
}

// Host reason: wiring; each kind of judge failure reaches L2's settle through the card workflow, real dispatches of the judge double and the Service.
// Ordinary decision counterpart: test/judge-answer.test.mjs :: 1437 A2: zero exit without a verdict records one failure and spends no round
// proves R-LOOP-50
test('R-LOOP-50: a judge dispatched through the card workflow that exits non-zero, exits 0 leaving no verdict, leaves a verdict Rigger cannot read, or runs past its time has `judge.failed` recorded for its dispatch, with the exit code L1 recorded', SETTLES_WITHIN, async (t) => {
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
  await t.test('exits non-zero, beside a judge whose start the record refused', async (t) => {
    const here = await built(t, 'loop25-peer', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'fail', architect: 'mark' }, refuses: [{ event: 'dispatch', role: 'architect' }] });
    const { result, events } = await here.ran(await here.claim());
    assert.equal(result.status, 'rejected', `the other judge's refused record fails the run:\n${traceOf(events)}`);
    const [peer] = dispatchesOf(events, 'architect');
    assert.ok(settledOn(events, peer)?.failure, 'with the other judge\'s failed dispatch');
    const failed = l2Of(here, 'judge.failed');
    assert.equal(failed.length, 1, `one judge.failed, for the judge that exited non-zero:\n${traceOf(events)}`);
    assert.equal(failed[0].role, 'reviewer');
    assert.equal(failed[0].outcome.exit, exitOf(here, failed[0].dispatch), 'its outcome carries the exit code L1 recorded');
  });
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
test('R-LOOP-29 and #1663 row I: a judge that fails twice through the card workflow, with a maker\'s escalation raised between the failures, answered or its write refused, is dispatched again and not escalated', SETTLES_WITHIN, async (t) => {
  for (const [row, moved] of [['R-LOOP-29: the maker\'s escalation written and answered', true], ['#1663 row I: the maker\'s escalation recorded, its write refused', false]]) {
    await t.test(row, async (t) => {
      const here = await built(t, moved ? 'loop29' : 'row-i', { world: reviewing(), doubles: { reviewer: 'fail' } });
      await here.ran(await here.claim());
      makerEscalated(here, { moved });
      const { result, events } = await here.ran(await here.claim());
      assert.equal(result.status, 'fulfilled', `${row}: the second claim returned:\n${traceOf(events)}`);
      assert.equal(dispatchesOf(events, 'reviewer').length, 1, `${row}: the judge dispatched as today`);
      assert.equal(l2Of(here, 'judge.failed').length, 2, `${row}: two failures`);
      assert.equal(l2Of(here, 'review.escalate').length, 1, `${row}: no escalation but the maker's`);
    });
  }
});

/**
 * A judge-failure escalation the forge refused through the card workflow, #1663's row A: two
 * claims whose judge fails, the second's escalation comment refused, the card left in Review.
 */
/** The escalation comments on card `CARD`'s issue in `here`'s forge, as L2 writes one for an ambiguous escalation to the owner. */
const escalationComments = (here) => (here.forge().repository.issues.find(({ number }) => number === CARD).comments ?? []).filter(({ body }) => body.startsWith(`Rigger escalates card #${CARD} to the owner (ambiguous).`));

/** Asserts that `here`'s forge holds the escalation's writes: its comment naming `reason`, the card in Owner and the escalation label on its issue. */
function escalationWritten(here, reason, what) {
  assert.ok(escalationComments(here).some(({ body }) => body.includes(reason)), `${what}: the escalation's comment, naming its reason, is on the card's issue`);
  assert.equal(columnOf(here), 'owner', `${what}: the card is with the owner`);
  assert.ok(labelsOf(here).includes('rigger:escalated'), `${what}: the card's issue carries the escalation label`);
}

/** Asserts that `here`'s forge holds none of an escalation's writes: no escalation comment, the card in Review and no escalation label. */
function escalationUnwritten(here, what) {
  assert.deepEqual(escalationComments(here), [], `${what}: no escalation comment on the card's issue`);
  assert.equal(columnOf(here), 'review', `${what}: the card is still in Review`);
  assert.ok(!labelsOf(here).includes('rigger:escalated'), `${what}: no escalation label on the card's issue`);
}

async function refusedEscalation(t, name, refusal = { commentReplies: { [CARD]: { status: '500', message: 'Server Error' } } }) {
  const here = await built(t, name, { world: reviewing(['reviewer'], [], { repository: { ...pushed(), ...refusal } }), doubles: { reviewer: 'fail' } });
  await here.ran(await here.claim());
  const refused = await here.ran(await here.claim());
  assert.equal(refused.result.status, 'rejected', `the premise: the escalation's write was refused:\n${traceOf(refused.events)}`);
  assert.equal(l2Of(here, 'review.escalate').length, 1, 'the premise: the escalation was recorded');
  escalationUnwritten(here, 'the premise');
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
  escalationWritten(here, raised[0].reason, what);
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
    // Each forge call the world made, as it records them (`test/workers-world.mjs`): the escalation's comment is a POST to the card's comments.
    const commentsPosted = () => readFileSync(join(here.at, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
      .filter(({ args }) => String(args[1]).endsWith(`/issues/${CARD}/comments`) && args[3] === 'POST').length;
    const before = commentsPosted();
    const again = await here.ran(await here.claim());
    assert.equal(again.result.status, 'rejected', 'C: the retried comment refused as well');
    const retried = l2Of(here, 'review.escalate');
    assert.equal(retried.length, 2, 'C: the refused retry recorded the escalation again');
    assert.deepEqual([retried[1].category, retried[1].reason], [retried[0].category, retried[0].reason], 'C: the refused retry with the same category and reason');
    assert.equal(commentsPosted() - before, 1, 'C: the refused retry tried the escalation\'s comment, which the forge refused');
    // The body of that refused retry's `postIssueComment`, as the forge double received it: its `body=` field, the world recording each call whole.
    const [retryBody] = readFileSync(join(here.at, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
      .filter(({ args }) => String(args[1]).endsWith(`/issues/${CARD}/comments`) && args[3] === 'POST').slice(before)
      .map(({ args }) => args.find((arg) => String(arg).startsWith('body='))?.slice('body='.length));
    assert.ok(retryBody?.includes(retried[0].category), `C: the refused retry's comment names the escalation's category: ${retryBody}`);
    assert.ok(retryBody.includes(retried[0].reason), `C: and its original reason: ${retryBody}`);
    for (const { dispatch } of l2Of(here, 'judge.failed')) assert.ok(retryBody.includes(dispatch), `C: the reason naming failed dispatch ${dispatch}: ${retryBody}`);
    escalationUnwritten(here, 'C, refused again');
    assert.deepEqual(dispatchesOf(again.events, 'reviewer'), [], 'C: no judge dispatched in that claim');
    here.alter((repository) => { delete repository.commentReplies; });
    const third = await here.ran(await here.claim());
    const raised = l2Of(here, 'review.escalate');
    assert.equal(raised.length, 3, 'C: escalated again in the claim after');
    assert.deepEqual([raised[2].category, raised[2].reason], [raised[0].category, raised[0].reason], 'C: with the same category and reason');
    assert.deepEqual(dispatchesOf(third.events, 'reviewer'), [], 'C: no judge dispatched in either');
    escalationWritten(here, raised[0].reason, 'C');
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
  assert.ok(!labelsOf(here).includes('rigger:escalated'), 'the premise: no escalation label was added');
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
    recordEvent(issue, 'unlabeled', { label: 'rigger:escalated', actor: 'the-owner' });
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
      escalationWritten(here, reason, row);
    });
  }
});

/** The failure type a claim's run ended with, as the Service holds it. */
const failedWith = (result) => result.reason?.cause?.type;

/**
 * Asserts that `here`'s card was escalated to the owner as ambiguous once, naming judge `role` and
 * each of its two failed dispatches the record holds, as `R-LOOP-26` has it.
 */
function escalatedForTwoFailures(here, role, what) {
  const failures = l2Of(here, 'judge.failed').filter((each) => each.role === role);
  assert.equal(failures.length, 2, `${what}: the premise: two failures of the judge`);
  const raised = l2Of(here, 'review.escalate');
  assert.equal(raised.length, 1, `${what}: escalated once`);
  assert.equal(raised[0].category, 'ambiguous', `${what}: as ambiguous`);
  assert.ok(raised[0].reason.includes(role), `${what}: naming the judge: ${raised[0].reason}`);
  for (const { dispatch } of failures) assert.ok(raised[0].reason.includes(dispatch), `${what}: naming failed dispatch ${dispatch}: ${raised[0].reason}`);
  assert.equal(columnOf(here), 'owner', `${what}: in the owner's column`);
}

// Host reason: wiring; a judge's second failure and a peer's refused record reach the card workflow's panel together, through real dispatches, the Service and the event record.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: 1437 B2: a fresh timeout invocation completes an earlier exit failure pair
// proves R-LOOP-26
test('P1 to P3: a judge\'s second failure beside a peer whose record the event sink refuses escalates the card as ambiguous once, naming the judge and both its failed dispatches, and the claim\'s run ends rejected with an `event-refused` failure', SETTLES_WITHIN, async (t) => {
  await t.test('P1: the second failure an exit non-zero, beside a judge whose dispatch record is refused; a later claim dispatches no judge', async (t) => {
    const here = await built(t, 'p1', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'fail', architect: 'mark' }, refuses: [{ event: 'dispatch', role: 'architect' }] });
    const first = await here.ran(await here.claim());
    assert.equal(l2Of(here, 'judge.failed').length, 1, `P1: the premise: the first failure:\n${traceOf(first.events)}`);
    const { result, events } = await here.ran(await here.claim());
    escalatedForTwoFailures(here, 'reviewer', `P1:\n${traceOf(events)}`);
    assert.equal(result.status, 'rejected', 'P1: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', 'P1: with an event-refused failure');
    const later = await here.ran(await here.claim());
    assert.deepEqual(scheduledOn(later.events).filter(({ name }) => name === 'dispatchRole'), [], `P1: a later claim dispatches no judge:\n${traceOf(later.events)}`);
  });
  await t.test('P2: the second failure a heartbeat timeout the Service reports, beside a judge whose dispatch record is refused', async (t) => {
    const here = await built(t, 'p2', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'hang', architect: 'mark' }, refuses: [{ event: 'dispatch', role: 'architect' }], relay: true });
    let ran;
    for (let claim = 1; claim <= 2; claim += 1) {
      const handle = await here.claim();
      await until(() => here.runs('reviewer') === claim, t);
      await untilHistory(handle, (history) => { const [peer] = dispatchesOf(history, 'architect'); return peer !== undefined && settledOn(history, peer)?.failure !== undefined; }, t);
      here.relay.refuse();
      await timedOut(handle);
      here.relay.pass();
      ran = await here.ran(handle);
      assert.equal(endedWith(ran.events, 'reviewer'), HEARTBEAT_TIMEOUT, `P2: the premise: the Service ended claim ${claim}'s judge by its heartbeat timeout:\n${traceOf(ran.events)}`);
    }
    escalatedForTwoFailures(here, 'reviewer', `P2:\n${traceOf(ran.events)}`);
    assert.equal(ran.result.status, 'rejected', 'P2: the claim\'s run ends rejected');
    assert.equal(failedWith(ran.result), 'event-refused', 'P2: with an event-refused failure');
  });
  await t.test('P3: the second failure a start-to-close timeout the Service reports, beside a judge that exits non-zero and whose `judge.failed` is refused', async (t) => {
    const world = (timeout) => reviewing(['reviewer', 'architect'], [], { handed: { roles: { ...timed('reviewer', timeout), architect: { ...rigger.roles.architect, timeout: 600_000 } } } });
    const here = await built(t, 'p3', { world: world(3_000), doubles: { reviewer: 'hang', architect: 'fail' } });
    const first = await here.ran(await here.claim());
    assert.equal(l2Of(here, 'judge.failed').filter(({ role }) => role === 'reviewer').length, 1, `P3: the premise: the first failure:\n${traceOf(first.events)}`);
    here.rewrite({ world: world(600_000), refuses: [{ event: 'judge.failed', role: 'architect', times: 1 }] });
    here.engine.child.kill('SIGKILL');
    await here.restart();
    const { result, events } = await here.ran(await here.claim({}, SHORT));
    assert.equal(endedWith(events, 'reviewer'), START_TO_CLOSE, `P3: the premise: the Service ended the judge by its start-to-close timeout:\n${traceOf(events)}`);
    escalatedForTwoFailures(here, 'reviewer', `P3:\n${traceOf(events)}`);
    assert.equal(result.status, 'rejected', 'P3: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', 'P3: with an event-refused failure');
  });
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
  await t.test('A3, the first dispatch\'s completion lost: the worker settles it, then the Service ends it by its heartbeat timeout', async (t) => {
    const here = await built(t, 'a3-lost', { world: reviewing(), doubles: { reviewer: 'mark' }, missing: { reviewer: 2 }, holds: ['reviewer'], relay: true });
    const handle = await here.claim();
    await until(() => existsSync(join(here.root, 'reviewer.preparing')), t);
    here.relay.refuse();
    writeFileSync(join(here.root, 'reviewer.go'), '');
    // The premise: the worker settled the failed launch while the Service still awaits its dispatch.
    await until(() => decisionsOf(here).length === 1, t);
    await timedOut(handle);
    here.relay.pass();
    const { result, events } = await here.ran(handle);
    assert.equal(endedWith(events, 'reviewer'), HEARTBEAT_TIMEOUT, `A3: the Service ended the first dispatch by its heartbeat timeout:\n${traceOf(events)}`);
    assert.equal(result.status, 'fulfilled', 'A3: the run returned');
    assert.equal(dispatchesOf(events, 'reviewer').length, 2, 'A3: the judge tried once more');
    assert.deepEqual(decisionsOf(here), ['again', 'hold'], 'A3: one decision for each dispatch');
    assert.equal(here.closers().length, 1, 'A3: admission closed after the second');
  });
  await t.test('A4: a judge\'s directory not made, beside another judge', async (t) => {
    const { here, events } = await claimOf(t, 'a4', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'mark', architect: 'mark' }, fails: { reviewer: ['not made'] } });
    assert.deepEqual(dispatchesOf(events, 'reviewer'), [], 'A4: that judge not dispatched');
    assert.equal(dispatchesOf(events, 'architect').length, 1, 'A4: the other judge dispatched');
    const next = await here.ran(await here.claim());
    assert.equal(next.result.status, 'fulfilled', `A4: the next claim's run returned:\n${traceOf(next.events)}`);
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
  await t.test('A3 beside a judge whose directory is refused: no second try once the panel is interrupted', async (t) => {
    const { here, events } = await claimOf(t, 'a3-refused-peer', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'mark', architect: 'mark' }, missing: { reviewer: 2 }, fails: { architect: ['refused'] } });
    assert.equal(dispatchesOf(events, 'reviewer').length, 1, `the judge not tried again:\n${traceOf(events)}`);
    assert.deepEqual(decisionsOf(here), ['again'], 'one decision, for its one dispatch');
    assert.equal(l2Of(here, 'review.escalate').length, 1, 'the refusal escalated');
    assert.equal(here.closers().length, 0, 'never a hold');
  });
  await t.test('A3 beside a judge whose start the record refuses: no second try once the panel is interrupted', async (t) => {
    const here = await built(t, 'a3-halted-peer', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'mark', architect: 'mark' }, missing: { reviewer: 2 }, refuses: [{ event: 'dispatch', role: 'architect' }] });
    const { result, events } = await here.ran(await here.claim());
    assert.equal(result.status, 'rejected', `the refused record fails the run:\n${traceOf(events)}`);
    assert.equal(dispatchesOf(events, 'reviewer').length, 1, 'the judge not tried again');
    assert.deepEqual(decisionsOf(here), ['again'], 'one decision, for its one dispatch');
    assert.equal(here.closers().length, 0, 'admission open');
  });
  await t.test('A3 beside a judge still running: the second try waits for it to settle', async (t) => {
    const here = await built(t, 'a3-running-peer', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'mark', architect: 'mark' }, missing: { reviewer: 2 }, holds: ['architect'] });
    const handle = await here.claim();
    await until(() => existsSync(join(here.root, 'architect.preparing')) && decisionsOf(here).length === 1, t);
    // The premise: the workflow has taken the first dispatch's answer while the other judge still runs.
    await untilHistory(handle, (history) => {
      const [first] = dispatchesOf(history, 'reviewer');
      const settled = first === undefined ? undefined : settledOn(history, first);
      return settled !== undefined && history.some((event) => event.workflowTaskCompletedEventAttributes && Number(event.eventId) > settled.id);
    }, t);
    writeFileSync(join(here.root, 'architect.go'), '');
    const { result, events } = await here.ran(handle);
    assert.equal(result.status, 'fulfilled', `the run returned:\n${traceOf(events)}`);
    const tries = dispatchesOf(events, 'reviewer');
    const [peer] = dispatchesOf(events, 'architect');
    assert.equal(tries.length, 2, 'the judge tried once more');
    assert.ok(tries[1].id > settledOn(events, peer).id, `its second try scheduled only once the other judge settled:\n${traceOf(events)}`);
    assert.deepEqual(decisionsOf(here), ['again', 'hold']);
    assert.equal(here.closers().length, 1, 'admission closed after the second');
  });
  await t.test('A3 for two judges, the second\'s directory then refused: the hold closes admission beside the escalation', async (t) => {
    const { here, events } = await claimOf(t, 'a3-hold-escalated', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'mark', architect: 'mark' }, missing: { reviewer: 2, architect: 1 }, fails: { architect: [null, 'refused'] } });
    assert.ok(decisionsOf(here).includes('hold'), `the first judge held:\n${traceOf(events)}`);
    assert.equal(l2Of(here, 'review.escalate').length, 1, 'the refusal escalated');
    assert.equal(columnOf(here), 'owner', 'to the owner');
    assert.equal(here.closers().length, 1, 'admission closed for the hold');
  });
  await t.test('A2, before the hold\'s notice runs: admission closed at the decision', async (t) => {
    const here = await built(t, 'a2-notice-waiting', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['not made', 'not made'] } });
    // The hold's notice is scheduled on a queue no worker polls, so it never runs.
    const handle = await here.claim({}, { ...ALL_LIMITS, holdNotice: { ...ALL_LIMITS.holdNotice, taskQueue: 'notice-waiting' } });
    await untilHistory(handle, (history) => scheduledOn(history).some(({ name }) => name === 'holdNotice'), t);
    assert.deepEqual(decisionsOf(here), ['again', 'hold'], 'held');
    assert.equal(here.closers().length, 1, 'admission closed before the notice');
  });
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

// Host reason: wiring; a hold beside an escalation, and a decided hold whose record is refused, reach the admission record through the card workflow, real dispatches, the Service and the forge.
// Ordinary decision counterpart: test/activities.test.mjs :: each Writes activity has the effect its row of the card's table gives, and no other, where L2 answers the row's case
// proves R-FAIL-8, R-ESCALATE-12
test('H1 and H2: a hold beside a failure keeps admission closed and loses nothing beside it', SETTLES_WITHIN, async (t) => {
  /** Asserts the saved hold's notice ran as its own Writes step, once, after the last `decide` (ARCHITECTURE.md, "decide sends no status notice"). */
  const noticedAfterDecide = (events, what) => {
    assert.ok(holdSaved({ message: `activity decide failed${HOLD_SAVED}` }), `${what}: the premise: the workflow reads the activities' mark`);
    const steps = scheduledOn(events).map(({ name }) => name);
    assert.deepEqual(steps.filter((name) => name === 'holdNotice'), ['holdNotice'], `${what}: one holdNotice step: ${steps.join(',')}`);
    assert.ok(steps.lastIndexOf('decide') < steps.indexOf('holdNotice'), `${what}: after decide: ${steps.join(',')}`);
  };
  await t.test('H1: a judge never started twice, beside a judge whose directory is refused, the hold\'s notice refused on the open status issue', async (t) => {
    const repository = { ...pushed(), issues: [{ number: 30, title: 'Rigger closed admission', body: 'Hold: `earlier`\n', labels: ['rigger:status'] }], commentReplies: { 30: { status: '500', message: 'Server Error' } } };
    const here = await built(t, 'h1', { world: reviewing(['reviewer', 'architect'], [], { repository }), doubles: { reviewer: 'mark', architect: 'mark' }, missing: { reviewer: 2, architect: 1 }, fails: { architect: [null, 'refused'] } });
    const { events } = await here.ran(await here.claim());
    assert.deepEqual(decisionsOf(here).filter((decision) => decision === 'hold'), ['hold'], `H1: the premise: the first judge held:\n${traceOf(events)}`);
    const raised = l2Of(here, 'review.escalate');
    assert.equal(raised.length, 1, `H1: the refusal escalated:\n${traceOf(events)}`);
    assert.equal(raised[0].category, 'ambiguous', 'H1: as ambiguous');
    assert.match(raised[0].reason, /refuses to replace it/, 'H1: naming the refusal');
    assert.equal(columnOf(here), 'owner', 'H1: to the owner');
    assert.equal(here.closers().length, 1, 'H1: admission closed, once');
    assert.equal(here.record('notice.failed').length, 1, `H1: notice.failed recorded:\n${traceOf(events)}`);
  });
  await t.test('H1, a judge never started twice, its hold\'s `admission.close` record refused', async (t) => {
    const here = await built(t, 'h1-unrecorded', { world: reviewing(['reviewer', 'architect'], [], { repository: pushed() }), doubles: { reviewer: 'mark', architect: 'mark' }, missing: { reviewer: 2 }, refuses: [{ event: 'admission.close', times: 1 }] });
    const { result, events } = await here.ran(await here.claim());
    assert.deepEqual(decisionsOf(here).filter((decision) => decision === 'hold'), ['hold'], `H1: the premise: the judge held:\n${traceOf(events)}`);
    assert.equal(here.record('admission.close').length, 0, 'H1: the premise: the close\'s record refused');
    assert.equal(here.closers().length, 1, 'H1: the hold stands, its closer saved');
    assert.equal(statusTexts(here).length, 1, `H1: notice given of the saved hold:\n${traceOf(events)}`);
    assert.equal(result.status, 'rejected', 'H1: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', `H1: with an event-refused failure, the close's: ${result.reason?.cause?.message}`);
  });
  await t.test('H2: a workspace not made on both attempts, the hold decided and its `decide.answered` refused', async (t) => {
    const here = await built(t, 'h2', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['not made', 'not made'] }, refuses: [{ event: 'decide.answered', action: 'hold', times: 1 }] });
    const { result, events } = await here.ran(await here.claim());
    assert.deepEqual(decisionsOf(here), ['again', 'hold'], `H2: the premise: L2 recorded its hold:\n${traceOf(events)}`);
    assert.deepEqual(dispatchesOf(events, 'engineer'), [], 'H2: no maker dispatch started');
    assert.equal(here.runs('engineer'), 0, 'H2: no maker ran');
    assert.equal(here.closers().length, 1, `H2: admission closed:\n${traceOf(events)}`);
    // The reason names the card and both of L1's failures, each as `test/workers-process.mjs` words a workspace not made.
    const { reason } = here.closers()[0];
    assert.ok(reason.includes(`#${CARD}`), `H2: the closer's reason names the card: ${reason}`);
    assert.equal(reason.split('git gave no answer making').length - 1, 2, `H2: and both failures: ${reason}`);
    assert.equal(result.status, 'rejected', 'H2: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', 'H2: with an event-refused failure');
    assert.equal(statusTexts(here).length, 1, `H2: notice given of the saved hold:\n${traceOf(events)}`);
    noticedAfterDecide(events, 'H2');
  });
  await t.test('H2, the hold\'s `admission.close` record refused as well', async (t) => {
    const here = await built(t, 'h2-close', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['not made', 'not made'] }, refuses: [{ event: 'decide.answered', action: 'hold', times: 1 }, { event: 'admission.close', times: 1 }] });
    const { result, events } = await here.ran(await here.claim());
    assert.deepEqual(decisionsOf(here), ['again', 'hold'], `H2: the premise: L2 recorded its hold:\n${traceOf(events)}`);
    assert.equal(here.record('admission.close').length, 0, 'H2: the premise: the close\'s record refused');
    assert.deepEqual(dispatchesOf(events, 'engineer'), [], 'H2: no maker dispatch started');
    assert.equal(here.closers().length, 1, 'H2: the hold stands, its closer saved');
    assert.equal(result.status, 'rejected', 'H2: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', `H2: with an event-refused failure, the decision's: ${result.reason?.cause?.message}`);
    assert.equal(statusTexts(here).length, 1, `H2: notice given of the saved hold:\n${traceOf(events)}`);
    noticedAfterDecide(events, 'H2');
  });
  await t.test('H2, only the hold\'s `admission.close` record refused', async (t) => {
    const here = await built(t, 'h2-unrecorded', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: ['not made', 'not made'] }, refuses: [{ event: 'admission.close', times: 1 }] });
    const { result, events } = await here.ran(await here.claim());
    assert.deepEqual(decisionsOf(here), ['again', 'hold'], `H2: the premise: L2 recorded its hold:\n${traceOf(events)}`);
    assert.equal(here.record('admission.close').length, 0, 'H2: the premise: the close\'s record refused');
    assert.deepEqual(dispatchesOf(events, 'engineer'), [], 'H2: no maker dispatch started');
    assert.equal(here.closers().length, 1, 'H2: the hold stands, its closer saved');
    assert.equal(statusTexts(here).length, 1, `H2: notice given of the saved hold:\n${traceOf(events)}`);
    noticedAfterDecide(events, 'H2');
    assert.equal(result.status, 'rejected', 'H2: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', `H2: with an event-refused failure, the close's: ${result.reason?.cause?.message}`);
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
    const handed = here.prompt('pm');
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

/** When the usage limit the role double reports resets: its Unix seconds, 1798236000, as `date -u -r` writes them. */
const RESETS = '2026-12-25T22:00:00.000Z';

/**
 * The column card `CARD` stands in on `here`'s board, by its key, read from the card's own moves
 * alone: a hold's notice moves its status issue's item as well. The card is the board's first item.
 */
function cardColumnOf(here) {
  const forge = here.forge();
  const at = forge.model.items.findIndex(({ number }) => number === CARD);
  const moves = forge.writes.filter(({ operation, args }) => operation === 'moveItem' && args[0] === `item-${at + 1}`).map(({ args }) => args[1]);
  return Object.keys(rigger.board.columns).find((key) => rigger.board.columns[key] === (moves.at(-1) ?? forge.model.items[at].column));
}

/** The text of each open status issue on `here`'s forge: its body and its comments. */
const statusTexts = (here) => here.forge().repository.issues.filter(({ labels = [], state }) => labels.includes('rigger:status') && state !== 'closed')
  .map(({ body = '', comments = [] }) => [body, ...comments.map((comment) => comment.body)].join('\n'));

/** A status issue already open on the forge, as an earlier hold left it. */
const OPEN_STATUS = Object.freeze({ number: 30, title: 'Rigger closed admission', body: 'Hold: `earlier`\n', labels: ['rigger:status'] });

// Host reason: wiring; a routed role's dispatch stopped at its provider's usage limit reaches the admission record and the status issue through the card workflow, a real dispatch, the provider adapter's read and the Service.
// Ordinary decision counterpart: test/usage-limit.test.mjs :: the role an escalation goes to, stopped at a usage limit, closes admission, and the card still goes to the owner as R-ESCALATE-25 has it
// proves R-FAIL-9
test('R1: the role an escalation is routed to, exiting non-zero after its provider reports its usage limit, closes admission naming the provider and the reset time, gives notice of it, and the card still goes to the owner, whatever became of the closer and the notice', SETTLES_WITHIN, async (t) => {
  /** The R1 scene `name`, the role limited, with `more` for the world and the scene. */
  const limited = async (t, name, { world = {}, ...more } = {}) => {
    const here = await built(t, name, { world: escalating(world), doubles: { engineer: 'note:ambiguous', pm: 'push' }, ...more });
    writeFileSync(join(here.root, 'pm.limited'), '');
    return here;
  };
  /** Asserts what every R1 case shows: the role dispatched once and the card sent to the owner. */
  const settled = (here, events, what) => {
    assert.equal(dispatchesOf(events, 'routed').length, 1, `${what}: the premise: the role dispatched`);
    assert.equal(cardColumnOf(here), 'owner', `${what}: the card sent to the owner:\n${traceOf(events)}`);
  };
  /** Asserts the production claims read a run that failed after the owner's escalation as leaving the card with the owner. */
  const placedWithOwner = async (t, what) => {
    const { claims } = await recordedClaims(t);
    const failure = await claims.result(CARD).then(() => assert.fail(`${what}: the run returned`), (error) => error);
    assert.equal(failure.to, 'owner', `${what}: the failed run names the owner's column as the card's: ${failure.cause?.message ?? failure.message}`);
  };
  await t.test('the closer saved, no status issue open', async (t) => {
    const here = await limited(t, 'r1-limited');
    const { result, events } = await here.ran(await here.claim());
    assert.equal(result.status, 'fulfilled', `R1: the run returned:\n${traceOf(events)}`);
    settled(here, events, 'R1');
    assert.equal(here.closers().length, 1, `R1: admission closed:\n${traceOf(events)}`);
    const [{ reason }] = here.closers();
    assert.ok(reason.includes(rigger.roles.pm.provider), `R1: the reason names the provider, ${rigger.roles.pm.provider}: ${reason}`);
    assert.ok(reason.includes(RESETS), `R1: and the time the limit resets: ${reason}`);
    const texts = statusTexts(here);
    assert.equal(texts.length, 1, `R1: a status issue opened for the hold:\n${traceOf(events)}`);
    assert.ok(texts[0].includes(rigger.roles.pm.provider) && texts[0].includes(RESETS), `R1: naming the provider and the reset time: ${texts[0]}`);
  });
  await t.test('the closer saved, a status issue already open', async (t) => {
    const here = await limited(t, 'r1-open', { world: { repository: { issues: [OPEN_STATUS] } } });
    const { result, events } = await here.ran(await here.claim());
    assert.equal(result.status, 'fulfilled', `R1: the run returned:\n${traceOf(events)}`);
    settled(here, events, 'R1');
    assert.equal(here.closers().length, 1, 'R1: admission closed');
    const comments = (here.forge().repository.issues.find(({ number }) => number === OPEN_STATUS.number).comments ?? []).map(({ body }) => body);
    assert.equal(comments.length, 1, `R1: the open status issue told of the hold:\n${traceOf(events)}`);
    assert.ok(comments[0].includes(rigger.roles.pm.provider) && comments[0].includes(RESETS), `R1: naming the provider and the reset time: ${comments[0]}`);
  });
  await t.test('the closer saved, its notice refused', async (t) => {
    const here = await limited(t, 'r1-notice', { world: { repository: { issues: [OPEN_STATUS], commentReplies: { [OPEN_STATUS.number]: { status: '500', message: 'Server Error' } } } } });
    const { result, events } = await here.ran(await here.claim());
    settled(here, events, 'R1');
    assert.equal(here.closers().length, 1, 'R1: admission closed');
    assert.equal(here.record('notice.failed').length, 1, `R1: notice.failed recorded:\n${traceOf(events)}`);
    assert.equal(result.status, 'rejected', 'R1: the claim\'s run reports the notice refused');
    await placedWithOwner(t, 'R1');
  });
  await t.test('the closer saved, its admission.close record and its notice refused', async (t) => {
    const here = await limited(t, 'r1-both', { world: { repository: { issues: [OPEN_STATUS], commentReplies: { [OPEN_STATUS.number]: { status: '500', message: 'Server Error' } } } }, refuses: [{ event: 'admission.close', times: 1 }] });
    const { result, events } = await here.ran(await here.claim());
    settled(here, events, 'R1');
    assert.equal(here.closers().length, 1, 'R1: the premise: the closer saved');
    assert.equal(here.record('admission.close').length, 0, 'R1: the premise: its record refused');
    assert.equal(here.record('notice.failed').length, 1, `R1: notice.failed recorded:\n${traceOf(events)}`);
    assert.equal(result.status, 'rejected', 'R1: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', `R1: reporting the earlier refused record, not the notice: ${result.reason?.cause?.message}`);
    await placedWithOwner(t, 'R1');
  });
  await t.test('the closer saved, the role\'s settle then failing to read the card\'s comments', async (t) => {
    const here = await limited(t, 'r1-read', { refusesRead: { after: 'pm', matching: 'issue\\(number: \\d+\\) \\{ comments' } });
    const { result, events } = await here.ran(await here.claim());
    assert.equal(existsSync(join(here.root, 'read.refused')), true, 'R1: the premise: the settle\'s read refused');
    assert.equal(dispatchesOf(events, 'routed').length, 1, 'R1: the premise: the role dispatched');
    assert.equal(here.closers().length, 1, `R1: admission closed:\n${traceOf(events)}`);
    const texts = statusTexts(here);
    assert.equal(texts.length, 1, `R1: notice given of the saved hold, the read failing after it:\n${traceOf(events)}`);
    assert.ok(texts[0].includes(rigger.roles.pm.provider) && texts[0].includes(RESETS), `R1: naming the provider and the reset time: ${texts[0]}`);
    assert.equal(result.status, 'rejected', 'R1: the claim\'s run reports the read failed');
    assert.equal(failedWith(result), 'activity-failed', `R1: as the settle's failed step: ${result.reason?.cause?.message}`);
  });
  await t.test('the closer saved, its admission.close record refused', async (t) => {
    const here = await limited(t, 'r1-unrecorded', { refuses: [{ event: 'admission.close', times: 1 }] });
    const { result, events } = await here.ran(await here.claim());
    settled(here, events, 'R1');
    assert.equal(here.closers().length, 1, 'R1: the premise: the closer saved');
    assert.equal(here.record('admission.close').length, 0, 'R1: the premise: its record refused');
    assert.equal(statusTexts(here).length, 1, `R1: notice given of the saved closer:\n${traceOf(events)}`);
    assert.equal(result.status, 'rejected', 'R1: the claim\'s run ends rejected');
    assert.equal(failedWith(result), 'event-refused', `R1: reporting the refused record, not an unsaved closer: ${result.reason?.cause?.message}`);
    await placedWithOwner(t, 'R1');
  });
  await t.test('the admission record refusing the closer', async (t) => {
    const here = await limited(t, 'r1-unsaved');
    // The admission record's directory, which the engine can read and cannot write, so no closer is saved in it.
    const closers = join(here.at, 'state', 'admission');
    mkdirSync(closers, { recursive: true });
    assert.equal(spawnSync('/bin/chmod', ['0555', closers]).status, 0, 'the premise: the closers\' directory made read-only');
    t.after(() => spawnSync('/bin/chmod', ['0755', closers]));
    const { result, events } = await here.ran(await here.claim());
    settled(here, events, 'R1');
    assert.equal(here.closers().length, 0, 'R1: the premise: no closer saved');
    assert.deepEqual(scheduledOn(events).filter(({ name }) => name === 'holdNotice'), [], 'R1: no notice of a closer not saved');
    assert.equal(result.status, 'rejected', 'R1: the claim\'s run reports the closer not saved');
    assert.equal(failedWith(result), 'activity-failed', `R1: as a failed step, not a refused record: ${result.reason?.cause?.message}`);
    await placedWithOwner(t, 'R1');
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
// proves R-LOOP-50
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
  await t.test('a start-to-close timeout of a judge whose dispatch never started, which L2 has tried once more', async (t) => {
    const here = await built(t, 'timeout-start-to-close-again', { world: reviewing(['reviewer'], [], { handed: { roles: timed('reviewer', 600_000) } }), doubles: { reviewer: 'mark' }, missing: { reviewer: 1 }, holds: ['reviewer'], relay: true });
    const handle = await here.claim({}, SHORT);
    await until(() => existsSync(join(here.root, 'reviewer.preparing')), t);
    here.relay.refuse();
    writeFileSync(join(here.root, 'reviewer.go'), '');
    // The premise: the worker settled the failed launch while the Service still awaits its dispatch.
    await until(() => decisionsOf(here).length === 1, t);
    await timedOut(handle);
    here.relay.pass();
    const { result, events } = await here.ran(handle);
    assert.equal(endedWith(events, 'reviewer'), START_TO_CLOSE, `the Service ended it by its start-to-close timeout:\n${traceOf(events)}`);
    assert.deepEqual(decisionsOf(here), ['again'], 'L2 had the judge tried once more');
    assert.equal(result.reason?.cause?.type, 'activity-ended', `the claim then ends with a typed failure:\n${traceOf(events)}`);
    assert.deepEqual(l2Of(here, 'judge.failed'), [], 'no judge.failed');
    assert.equal(here.closers().length, 0, 'admission open');
  });
  await t.test('a heartbeat timeout of a judge that started and left no verdict, beside a judge whose start the record refused', async (t) => {
    const here = await built(t, 'timeout-peer', { world: reviewing(['reviewer', 'architect']), doubles: { reviewer: 'hang', architect: 'mark' }, refuses: [{ event: 'dispatch', role: 'architect' }], relay: true });
    const handle = await here.claim();
    await here.pid('reviewer');
    // The premise: the other judge's dispatch failed before the Service ends this one's.
    await untilHistory(handle, (history) => { const [peer] = dispatchesOf(history, 'architect'); return peer !== undefined && settledOn(history, peer)?.failure !== undefined; }, t);
    here.relay.refuse();
    await timedOut(handle);
    here.relay.pass();
    const { result, events } = await here.ran(handle);
    assert.equal(endedWith(events, 'reviewer'), HEARTBEAT_TIMEOUT, `the Service ended it by its heartbeat timeout:\n${traceOf(events)}`);
    assert.equal(result.status, 'rejected', 'the other judge\'s refused record fails the run');
    const failures = l2Of(here, 'judge.failed');
    assert.equal(failures.length, 1, `judge.failed recorded for the dispatch:\n${traceOf(events)}`);
    assert.equal(failures[0].outcome.exit, exitOf(here, failures[0].dispatch), 'its outcome carries the exit code L1 recorded');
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
      // The premise: the worker learned the dispatch was ended before its process could start.
      await until(() => existsSync(join(here.root, 'reviewer.stopped')), t);
      const { events } = await here.ran(handle);
      assert.equal(endedWith(events, 'reviewer'), heartbeat ? HEARTBEAT_TIMEOUT : START_TO_CLOSE, `${row}: the Service ended it by that timeout:\n${traceOf(events)}`);
      assert.deepEqual(l2Of(here, 'judge.failed'), [], `${row}: no judge.failed`);
    });
  }
  await t.test('a heartbeat timeout of a judge whose process ended on the worker, its completion lost', async (t) => {
    const here = await built(t, 'timeout-lost', { world: reviewing(), doubles: { reviewer: 'hang' }, relay: true });
    const handle = await here.claim();
    const pid = await here.pid('reviewer');
    here.relay.refuse();
    process.kill(pid, 'SIGTERM');
    // The premise: L1 recorded the dispatch's end on the worker while the Service still awaits it.
    await until(() => here.record('dispatch.end').length === 1, t);
    await timedOut(handle);
    here.relay.pass();
    const { result, events } = await here.ran(handle);
    assert.equal(endedWith(events, 'reviewer'), HEARTBEAT_TIMEOUT, `the Service ended it by its heartbeat timeout:\n${traceOf(events)}`);
    assert.equal(result.status, 'fulfilled', 'the run returned');
    const failures = l2Of(here, 'judge.failed');
    assert.equal(failures.length, 1, 'one judge.failed for the one dispatch');
    assert.equal(failures[0].outcome.exit, exitOf(here, failures[0].dispatch), 'its outcome carries the exit code L1 recorded');
    assert.deepEqual(l2Of(here, 'review.escalate'), [], 'one failure escalates nothing');
    assert.equal(columnOf(here), 'review', 'the card stays in Review');
  });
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

/**
 * What a `card-<n>` run returns for a claim L2 stopped once its attempts were spent, its claim's move
 * having left the card in Coding, naming as `lineStop` L1's code where the last attempt's workspace
 * was rejected for its line of work moved or deleted: the value `test/claims.test.mjs`'s line-stop
 * cells hand the claims double, `stopped` there.
 */
const lineStopped = (code) => ({ action: 'stop', code: 'attempts-spent', ...(code === undefined ? {} : { lineStop: code }), to: 'coding' });

/** L1's failure to make the workspace, by the name `test/workers-process.mjs` gives it, for each code. */
const LINE_FAILURES = { [LINE_MOVED]: 'line moved', [LINE_DELETED]: 'line deleted' };

/**
 * Card #2083's line-stop cells as one claim of each ends: the claim's workspace failures, by name as
 * `test/workers-process.mjs` plans them, and the maker's command not found on its first dispatches.
 * A row naming `code` runs once for each of `LINE_MOVED` and `LINE_DELETED`.
 */
const LINE_STOP_CLAIMS = [
  { name: 'S1 and S2', code: true, fails: (failure) => [failure] },
  { name: 'S3', code: true, fails: (failure) => [failure] },
  { name: 'S4', fails: () => ['branch refused'] },
  { name: 'S5', fails: () => ['not made'], missing: { engineer: 1 } },
  { name: 'S6', code: true, fails: (failure) => ['not made', failure] },
];

// Host reason: wiring; L1's rejection of a workspace reaches L2's stop through the card workflow, its activities and the Service, and the stop's result is what the engine counts.
// Ordinary decision counterpart: test/claims.test.mjs :: a card-<n> run's first stop for its line of work moved or deleted is claimed again, its second sets the card aside, the count starts again when the skip ends, and any other stop sets it aside at once
// proves R-FAIL-8
test('a card-<n> run whose claim ends at a line stop, a branch refused, or two environment failures returns on the dev server the result the claims double is handed for it', SETTLES_WITHIN, async (t) => {
  for (const row of LINE_STOP_CLAIMS) {
    for (const code of row.code ? [LINE_MOVED, LINE_DELETED] : [undefined]) {
      await t.test(`${row.name}${code === undefined ? '' : `, ${code}`}`, async (t) => {
        const name = `line-${row.name.split(' ')[0].toLowerCase()}${code === undefined ? '' : `-${LINE_FAILURES[code].split(' ')[1]}`}`;
        const here = await built(t, name, { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: row.fails(LINE_FAILURES[code]) }, missing: row.missing ?? {} });
        const { result, events } = await here.ran(await here.claim());
        assert.equal(result.status, 'fulfilled', `the claim's run returned:\n${traceOf(events)}`);
        assert.deepEqual(result.value, lineStopped(code), traceOf(events));
      });
    }
  }
});

// Host reason: wiring; the production claims start each `card-<n>` run on the Service, and the line stop its result names reaches the engine's count through it.
// Ordinary decision counterpart: test/claims.test.mjs :: a card-<n> run's first stop for its line of work moved or deleted is claimed again, its second sets the card aside, the count starts again when the skip ends, and any other stop sets it aside at once
// proves R-FAIL-8
test('a no-clock run over the production claims claims a card again after its first stop for its line of work moved or deleted, and sets it aside at its second', SETTLES_WITHIN, async (t) => {
  for (const code of [LINE_MOVED, LINE_DELETED]) {
    await t.test(code, async (t) => {
      await built(t, 'rigger', { world: ready(), doubles: { engineer: 'push' }, fails: { workspace: [LINE_FAILURES[code], LINE_FAILURES[code]] } });
      const { claims, calls } = await recordedClaims(t);
      const engine = world({ cards: [cardIn(CARD, COLUMNS.ready)], kinds: kinded(['reviewer']), claims });
      const reached = await engine.loop.run();
      // The second claim's move finds the card in Coding already, so its result names no column.
      assert.deepEqual(reached.filter(({ card }) => card === CARD).map(({ action, lineStop }) => ({ action, lineStop })), [{ action: 'stop', lineStop: code }, { action: 'stop', lineStop: code }], 'each claim ended at a line stop');
      assert.equal(startsIn(calls), 2, 'two card-<n> runs started, and none after the second stop');
    });
  }
});

/**
 * The `rigger` and `rigger-merge` workers `src/scheduling/workers.mjs` builds, in this process, over a
 * workers world for card `CARD` under `kinds`, its directories under `root`, each role's agent double
 * as `doubles` names it, run by L1 as a real process, and `memory` handed to both activity
 * factories, shut down at the test's end. Answers the world.
 */
async function workersHere(t, root, { kinds, doubles, memory }) {
  const at = join(root, 'world');
  const commands = join(root, 'doubles');
  for (const directory of [at, commands]) mkdirSync(directory, { recursive: true });
  for (const [role, what] of Object.entries(doubles)) fixture(commands, role, DOUBLE[what]({ board: join(at, 'board.json'), root, role }));
  const native = await workerConnection({ address: server.address, tls: false }, {});
  const reads = await clientConnection({ address: server.address, tls: false }, {});
  const made = (path) => { mkdirSync(path, { recursive: true }); return path; };
  const here = workersWorld({
    at, kinds, maker: () => ({ tip: TIP }), readHeartbeat: async () => HEARTBEAT,
    beaten: (activity) => activityBeat(reads, { namespace, ...activity }),
    directories: async () => ({
      workspace: async (card) => ({ path: made(join(root, 'workspace')), branch: `rigger-${card}` }),
      judgeDirectory: async (card, judge) => { const path = made(join(root, 'judges', judge)); return { path, main: path, head: path }; },
      escalationDirectory: async (card, role) => { const path = made(join(root, 'escalations', role)); return { path, main: path }; },
      removeDirectories: async () => rmSync(join(root, 'workspace'), { recursive: true, force: true }),
    }),
    dispatching: {
      contact: (limit) => serviceContact(native, { limit }),
      role: async ({ answer, cwd }) => ({ command: '/bin/sh', args: ['-c', `exec "${join(commands, answer.role)}"`], cwd, workspace: cwd, env: {}, timeout: answer.timeout, provider: answer.provider }),
    },
  });
  const workers = await riggerWorkers(native, { namespace, bundle, failureConverterPath: CONVERTER, ...here.given, memory });
  const running = Promise.all(workers.map((worker) => worker.run()));
  t.after(async () => {
    for (const worker of workers) worker.shutdown();
    await running;
    await native.close();
    await reads.close();
  });
  return here;
}

// Host reason: wiring; one memory handed to the engine's loop over the production claims and to both activity factories on the `rigger` worker records the judge the card workflow's `dispatchRole` started, and the engine's next pull reads it through the Service's runs.
// Ordinary decision counterpart: test/dispatch-activities.test.mjs :: handed a memory, a judge's dispatch L1 settled with a result adds that judge's identity to it, and nothing else
test('a no-clock run over the production claims, its one memory handed to the loop and to both activity factories on the `rigger` worker, dispatches a reviewer that exits with no verdict once, recording one `judge.failed` and no `judge-failed-twice`', SETTLES_WITHIN, async (t) => {
  const memory = { actions: new Set(), deferred: new Set(), barred: new Set() };
  const root = realpathSync.native(temporaryDirectory('rigger-card-memory-'));
  const kinds = kinded(['reviewer']);
  // The engineer opens the card's pull request; the reviewer exits 0 leaving no verdict.
  const here = await workersHere(t, root, { kinds, doubles: { engineer: 'push', reviewer: 'ran' }, memory });
  const { claims } = await recordedClaims(t);
  // The engine reads the forge the workers write, its board's priority undeclared, as the fake board holds no Priority field.
  const config = { ...here.config, board: { ...here.config.board, priority: undefined } };
  const board = readSide({ ...config.board, repo: config.repo }, { send: here.given.send, emitter: here.given.sink.emitter({ layer: 'L0' }) });
  // The claims path makes no directory and dispatches nothing in the engine, so L1's handles here are never called.
  const unused = async () => { throw new Error('the engine made a directory on the claims path'); };
  const engine = loop({ config, board, facts: here.given.facts, l2: {}, sink: here.given.sink, kill: async () => {}, workspace: unused, judgeDirectory: unused, removeDirectories: unused, state: here.state, readRecord: here.events, environment: {}, run: 'r-memory', claims, memory });
  const reached = await engine.run();
  assert.ok(existsSync(join(root, 'reviewer.ran')), `the premise: the reviewer ran: ${JSON.stringify(reached)}`);
  const failed = here.events().filter(({ event, layer }) => event === 'judge.failed' && layer === 'L2');
  assert.deepEqual(failed.map(({ role }) => role), ['reviewer'], `one judge.failed for the reviewer: ${JSON.stringify(reached)}`);
  const twice = here.events().filter(({ event, code }) => event === 'decide.answered' && code === 'judge-failed-twice');
  assert.deepEqual(twice, [], 'no escalation coded judge-failed-twice');
});

// Host reason: wiring; a `card-<n>` run on the Service whose `decide` finds every judge L2 owes in the memory the `rigger` worker shares with the engine returns an ignore the engine must not set aside.
// Ordinary decision counterpart: test/claims.test.mjs :: a no-clock card-<n> run whose panel every judge was remembered from is not set aside, so the next pull claims the judge owed at a head pushed since
test('a no-clock run over the production claims leaves out the reviewer it ran at a head, and dispatches the reviewer owed at a head pushed after a run that found it remembered', SETTLES_WITHIN, async (t) => {
  const memory = { actions: new Set(), deferred: new Set(), barred: new Set() };
  const root = realpathSync.native(temporaryDirectory('rigger-card-filtered-'));
  const kinds = kinded(['reviewer']);
  // The engineer opens the card's pull request at TIP; the reviewer exits 0 leaving no verdict.
  const here = await workersHere(t, root, { kinds, doubles: { engineer: 'push', reviewer: 'ran' }, memory });
  const { claims } = await recordedClaims(t);
  const atHead = (sha) => here.alter((repository) => { repository.pullRequests[0].sha = sha; });
  const { start, result } = claims;
  let claimed = 0;
  // The second claim is taken at C, and its run reads TIP again, where the reviewer ran already;
  // before it returns, a push moves the pull request to E.
  claims.start = async (...given) => {
    claimed += 1;
    if (claimed === 2) atHead(TIP);
    return start(...given);
  };
  claims.result = async (...given) => {
    const value = await result(...given);
    if (claimed === 1) atHead('c'.repeat(40));
    if (claimed === 2) atHead('e'.repeat(40));
    return value;
  };
  const config = { ...here.config, board: { ...here.config.board, priority: undefined } };
  const board = readSide({ ...config.board, repo: config.repo }, { send: here.given.send, emitter: here.given.sink.emitter({ layer: 'L0' }) });
  const unused = async () => { throw new Error('the engine made a directory on the claims path'); };
  const engine = loop({ config, board, facts: here.given.facts, l2: {}, sink: here.given.sink, kill: async () => {}, workspace: unused, judgeDirectory: unused, removeDirectories: unused, state: here.state, readRecord: here.events, environment: {}, run: 'r-filtered', claims, memory });
  const reached = await engine.run();
  const heads = here.events().filter(({ event, layer }) => event === 'judge.failed' && layer === 'L2').map(({ head }) => head);
  assert.deepEqual(heads, [TIP, 'e'.repeat(40)], `the reviewer failed once at TIP and once at E, never again at TIP: ${JSON.stringify(reached)}`);
});

/** The decision a dispatching claim's `decide` answers for a panel of `judges`, under the least heartbeat settings the validator admits. */
const PANEL = (...judges) => ({ ...MAKER, action: 'judge', judges: judges.map((role) => ({ role, steps: [] })) });

/** What an activity that outlives its time waits for, which the test's end answers, so its worker can shut down. */
const testEnded = Promise.withResolvers();
const unanswering = async () => { await testEnded.promise; return { outcome: 'ran' }; };

/**
 * Each claim that meets, or does not meet, a moment `R-WORK-80` empties a directory at: `decides`
 * and the other activities as `PLACED` has them, an `Error` among the answers being the failure the
 * activity makes, and a function being called; `asked`, the removals asked for with `finished`, in
 * order; and `sequence`, where the order among the other activities matters.
 */
const FINISHED = [
  { name: 'a maker\'s settle that moved the card to Review, then a judge\'s that read its verdict', decides: [MAKER, PANEL('reviewer'), { action: 'ignore', code: null }],
    answers: { settleMaker: { outcome: 'review' }, settleJudge: { outcome: 'ran', finished: true } }, asked: [{}, { judge: 'reviewer' }],
    sequence: ['decide', 'changeColumn', 'dispatchRole', 'settleMaker', 'removeWorkspace', 'decide', 'prepareWorkspace', 'dispatchRole', 'settleJudge', 'removeWorkspace', 'decide'] },
  { name: 'a panel of two, one verdict read', decides: [PANEL('reviewer', 'architect'), { action: 'ignore', code: null }], answers: { settleJudge: ({ judge }) => ({ outcome: 'ran', ...(judge === 'architect' && { finished: true }) }) }, asked: [{ judge: 'architect' }] },
  { name: 'a judge whose dispatch the Service ended, its verdict read', decides: [PANEL('reviewer'), { action: 'ignore', code: null }], limits: { dispatchRole: { ...DISPATCH_LIMITS.dispatchRole, startToCloseTimeout: 2_000 - MAKER.timeout } }, answers: { dispatchRole: unanswering, settleJudge: { outcome: 'ran', finished: true } }, asked: [{ judge: 'reviewer' }], ends: 'activity-ended' },
  { name: 'a judge whose settle failed', decides: [PANEL('reviewer')], answers: { settleJudge: new Error('the settle failed') }, asked: [], ends: 'activity-failed' },
  { name: 'a judge whose settle read no verdict', decides: [PANEL('reviewer'), { action: 'ignore', code: null }], answers: { settleJudge: { outcome: 'ran' } }, asked: [] },
  { name: 'a judge whose settle escalates the card', decides: [PANEL('reviewer'), { action: 'escalate', code: null }], answers: { settleJudge: { outcome: 'escalate' } }, asked: [] },
  ...['left', 'set-aside', 'escalate'].map((outcome) => ({ name: `a maker's settle that answered ${outcome}`, decides: [MAKER], answers: { settleMaker: { outcome } }, asked: [] })),
  { name: 'a maker\'s settle that failed', decides: [MAKER], answers: { settleMaker: new Error('the settle failed') }, asked: [], ends: 'activity-failed' },
  { name: 'a maker whose escalation a role settled into Review', decides: [MAKER], answers: { settleMaker: { outcome: 'escalate' }, escalate: ROUTED_ANSWER, settleRole: { outcome: 'moved', to: 'review' } }, asked: [] },
];

// Host reason: wiring; the card workflow's own code asks the Service for each removal, and the Service ends one that times out.
// Ordinary decision counterpart: test/finished-directory.test.mjs :: a judge's directory is emptied once its settle read its verdict, however the dispatch ended and whatever the verdict
// proves R-WORK-80
test('a card-<n> run asks for a finished directory to be emptied once settleMaker has moved the card to Review and once each settleJudge read a verdict and did not fail, and not otherwise; one that fails or times out leaves the run going on alike, and a cancel still ends it', SETTLES_WITHIN, async (t) => {
  const failing = [
    ['failed', new Error('the removal failed')],
    ['timed out', unanswering, { removeWorkspace: { ...DISPATCH_LIMITS.removeWorkspace, startToCloseTimeout: 1_000 } }],
  ];
  const [whole] = FINISHED;
  const rows = [
    ...FINISHED.map((row) => ({ ...row, how: 'emptied', answers: { ...row.answers, removeWorkspace: { outcome: 'removed' } } })),
    ...failing.map(([how, removeWorkspace, limits]) => ({ ...whole, how, limits, answers: { ...whole.answers, removeWorkspace } })),
  ];
  const cards = new Map(rows.map((row, at) => [9701 + at, { ...row, calls: [], decided: 0 }]));
  const FALLBACK = { changeColumn: { outcome: 'moved', to: 'coding' }, prepareWorkspace: { outcome: 'made' }, dispatchRole: { outcome: 'ran' }, settleMaker: { outcome: 'left' }, settleJudge: { outcome: 'ran' }, escalate: { outcome: 'moved', to: 'owner' }, settleRole: { outcome: 'kept' }, removeWorkspace: { outcome: 'removed' } };
  const scripted = (name) => async (input) => {
    const row = cards.get(input.card);
    row.calls.push({ name, input });
    const given = row.answers[name] ?? FALLBACK[name];
    if (given instanceof Error) throw ApplicationFailure.create({ type: 'activity-failed', message: given.message, nonRetryable: true });
    return typeof given === 'function' ? given(input) : given;
  };
  t.after(() => testEnded.resolve());
  await scriptedWorker(t, 'finished', {
    ...Object.fromEntries(Object.keys(FALLBACK).map((name) => [name, scripted(name)])),
    decide: async ({ card }) => { const row = cards.get(card); row.calls.push({ name: 'decide', input: {} }); row.decided += 1; return row.decides[row.decided - 1]; },
  });
  const start = (card, limits = {}) => client.workflow.start('card', { taskQueue: 'finished', workflowId: `card-${card}`, args: [{ card, limits: { ...ALL_LIMITS, ...limits } }] });
  const results = new Map();
  // The rows run beside each other, since each failed removal waits out its own limits.
  await Promise.all([...cards].map(async ([card, row]) => {
    const said = `${row.name}, ${row.how}`;
    const [ended] = await Promise.allSettled([(await start(card, row.limits)).result()]);
    assert.equal(ended.status, row.ends === undefined ? 'fulfilled' : 'rejected', `${said}: ${ended.reason?.cause}`);
    if (row.ends !== undefined) assert.equal(ended.reason.cause.type, row.ends, said);
    const removals = row.calls.filter(({ name }) => name === 'removeWorkspace').map(({ input }) => input);
    assert.deepEqual(removals, row.asked.map((each) => ({ card, finished: true, ...each })), said);
    if (row.sequence !== undefined) {
      assert.deepEqual(row.calls.map(({ name }) => name), row.sequence, said);
      results.set(row.how, ended.value);
    }
  }));
  assert.deepEqual([...results.keys()].sort(), ['emptied', 'failed', 'timed out']);
  for (const [how, result] of results) assert.deepEqual(result, results.get('emptied'), how);
  // A cancel during the emptying.
  const asked = Promise.withResolvers();
  const released = Promise.withResolvers();
  t.after(() => released.resolve());
  cards.set(9750, { ...whole, calls: [], decided: 0, answers: { ...whole.answers, removeWorkspace: async () => { asked.resolve(); await released.promise; return { outcome: 'removed' }; } } });
  const handle = await start(9750);
  await asked.promise;
  await handle.cancel();
  await untilHistory(handle, (history) => history.some((each) => each.activityTaskCancelRequestedEventAttributes), t);
  released.resolve();
  const [ended] = await Promise.allSettled([handle.result()]);
  assert.equal(ended.status, 'rejected');
  // The Service holds the run cancelled, as a client of its own reads it.
  assert.match(temporalCli(server.address, namespace, 'workflow', 'describe', '--workflow-id', 'card-9750', '--output', 'json'), /EXECUTION_STATUS_CANCELED/);
  assert.equal(cards.get(9750).calls.at(-1).name, 'removeWorkspace', 'the cancelled run schedules nothing more');
});
