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
import { ACTIONS, configNames, DISPATCH_LIMITS, LIMITS } from '../src/scheduling/activities.mjs';
import { CATEGORIES } from '../src/config/validate.mjs';
import { CODES } from '../src/workflow/next-action.mjs';
import { riggerStep, STEPS } from '../src/scheduling/workflows.mjs';
import { clientConnection, temporalClient, temporalWorker, workerConnection, workflowBundle } from '../src/substrate/temporal.mjs';
import { CARD } from './activities-world.mjs';
import { PULL, TIP } from './card-doubles.mjs';
import { markerComment } from './fake-repository.mjs';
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
    outcome: VALUES.enum(OUTCOMES), pull: VALUES.number, issue: VALUES.number, head: VALUES.sha, unknown: VALUES.enum([true]), gateBehind: VALUES.enum([true]), prepare: VALUES.enum([true]),
    heartbeatTimeout: VALUES.duration, heartbeatInterval: VALUES.duration, timeout: VALUES.duration, role: ROLE, step: STEP_NAME, round: VALUES.number,
    judges: listOf(shape({ role: ROLE, steps: listOf(STEP_NAME) })),
  }, ['action', 'following', 'code', 'to', 'category', 'outcome', 'pull', 'issue', 'head', 'unknown', 'gateBehind', 'prepare', 'heartbeatTimeout', 'heartbeatInterval', 'timeout', 'role', 'step', 'round', 'judges']),
  'activity input': shape({
    card: VALUES.number, judge: ROLE, step: STEP_NAME, interval: VALUES.duration, pull: VALUES.number, head: VALUES.sha, outcome: VALUES.enum(OUTCOMES), unknown: VALUES.enum([true]), gateBehind: VALUES.enum([true]),
  }, ['judge', 'step', 'interval', 'pull', 'head', 'outcome', 'unknown', 'gateBehind']),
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
