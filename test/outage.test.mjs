// ABOUTME: Tests what the engine does through an outage of the Temporal Service, over the claims
// double with the Service taken away and given back and a hand clock for the run's intervals.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MockActivityEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';

import config from '../rigger.config.mjs';
import { LIMITS } from '../src/scheduling/activities.mjs';
import { serviceEngine } from '../src/scheduling/workers.mjs';
import { workerConnection } from '../src/substrate/temporal.mjs';
import { NOW } from './activities-world.mjs';
import { outageClaims } from './claims-double.mjs';
import { markerComment } from './fake-repository.mjs';
import { manualClock } from './loop-clock.mjs';
import { COLUMNS, KINDS, PASSING, boardOf, cardIn, controlledWorld, handleOn, oneTurn, waitFor } from './loop-world.mjs';
import { HEAD, TARGET, mergeWorld } from './merge-world.mjs';

/** The poll interval of each clock-held world here, in milliseconds. */
const POLL = 100;

/**
 * Settles once `condition` holds, and fails the test on `what` where it does not: a wait an engine
 * without the behaviour would never end. The host's clock bounds it and is never what it waits on.
 */
const holds = (condition, what) => waitFor(condition, 2_000, () => performance.now()).catch(() => assert.fail(what));

/**
 * A world holding `cards` with the claims double `double` bound, counting in `reads` each read of
 * the board its engine makes, and running with `poll` as its clock's interval where one is given.
 * `busy(count)` settles once the run has handed over `count` reports of a busy period, `turn(ms)`
 * moves the clock on and settles once the try that follows has been made.
 */
function outageRun(t, double, cards, { poll = POLL, ...given } = {}) {
  const clock = manualClock();
  const fake = boardOf(cards);
  const counted = { reads: 0 };
  const board = handleOn(fake, { beforeRead: () => { counted.reads += 1; } });
  const built = controlledWorld({ cards, fake, board, claims: double, clock, ...(poll === null ? {} : { poll }), ...given });
  const controller = new AbortController();
  const handed = [];
  const run = { built, clock, handed, counted, ended: false };
  run.start = () => {
    run.running = built.loop.run({ handOver: (value) => handed.push(value), stop: controller.signal });
    run.running.catch(() => {}).finally(() => { run.ended = true; });
  };
  t.after(() => { controller.abort(); return run.running?.catch(() => {}); });
  run.busy = (count) => holds(() => handed.filter((each) => each.outage === undefined).length >= count, 'the run hands over its busy period');
  run.turn = async (milliseconds = POLL) => {
    const tries = double.service.tries;
    await holds(() => clock.pending() > 0 || run.ended, 'the run waits on its clock');
    await clock.advance(clock.now() + milliseconds);
    await holds(() => double.service.tries > tries, 'the run tries the Service at its interval');
  };
  /** Moves the clock on an interval at a time until `done` holds, for up to `most` intervals. */
  run.intervals = async (done, most = 50) => {
    for (let passed = 0; passed < most && !done(); passed += 1) {
      for (let turns = 0; turns < 20; turns += 1) await oneTurn();
      await clock.advance(clock.now() + POLL);
    }
    await holds(done, `${done} holds within ${most} intervals`);
  };
  run.move = async (card, column) => {
    const item = (await fake.operations.readItems()).find((each) => each.number === card);
    await fake.operations.moveItem(item.id, column);
  };
  run.outages = () => built.l3Events().filter((event) => event.event.startsWith('service.')).map(({ event, address }) => ({ event, address }));
  return run;
}

/** One outage's two records, as the engine makes them. */
const ONE_OUTAGE = [{ event: 'service.unreachable', address: '127.0.0.1:7233' }, { event: 'service.reached', address: '127.0.0.1:7233' }];

// proves R-SCHED-132, R-SCHED-136, R-SCHED-139
test('a card that enters Ready during an outage of a clock-held run is not claimed or read before a try reaches the Service, and is claimed at the first that does', async (t) => {
  const double = outageClaims();
  const run = outageRun(t, double, [cardIn(6, COLUMNS.done)]);
  run.start();
  await run.busy(1);
  double.service.down = true;
  await run.turn();
  await run.move(6, COLUMNS.ready);
  const read = run.counted.reads;
  await run.turn();
  await run.turn();
  assert.deepEqual(double.started, [], 'no claim while the Service cannot be reached');
  assert.equal(run.counted.reads, read, 'no read of the board while the Service cannot be reached');
  assert.equal(run.ended, false, 'the run stays up');
  double.service.down = false;
  await run.turn();
  await holds(() => double.started.length > 0, 'the card is claimed at the first try that reaches the Service');
  assert.deepEqual(double.started, [{ card: 6 }]);
  assert.deepEqual(run.outages(), ONE_OUTAGE, 'one outage, recorded once, naming the address');
});

/** Card `card` in Review, its pull request `pull` ruled sound by the reviewer and waiting on the required check `ci`. */
const waiting = ({ card = 6, pull = 61, sha = '6'.repeat(40) } = {}) => ({
  cards: [cardIn(card, COLUMNS.review)],
  kinds: { change: { ...KINDS.change, judges: ['reviewer'] } },
  forge: { rules: [{ context: 'ci' }], pullRequests: [{ number: pull, head: `rigger-${card}`, sha, mergeable: 'mergeable', mergeBase: 'b'.repeat(40), diff: 'diff --git a/help b/help\n', checks: { ci: { state: 'pending', creator: null } }, comments: [markerComment({ card, pull, head: sha, body: PASSING, verdict: 'sound', items: ['met'] })] }] },
});

/** Has the required check of pull request `pull` pass. */
const passChecks = (built, pull) => built.repository.update(pull, { checks: { ci: { state: 'passed', creator: null } } });

/**
 * The card workflow's answer to a merge claim, by the engine's own merge activity in the world it is
 * proven in, over its own forge, which `held()` reads. The Service holds each heartbeat as soon as it
 * is sent, in the record `ending` in `src/scheduling/activities.mjs` reads, and no heartbeat timer
 * comes due.
 */
function merging() {
  const world = mergeWorld({ beaten: async () => ({ details: { sent: NOW }, heartbeatAt: NOW, startedAt: NOW }), timers: { schedule: () => ({ unref() {} }), cancel: () => {} } });
  const environment = new MockActivityEnvironment({ startToCloseTimeoutMs: LIMITS.merge.startToCloseTimeout, heartbeatTimeoutMs: LIMITS.merge.heartbeatTimeout, currentAttemptScheduledTimestampMs: NOW });
  return { held: () => world.held().repository.pullRequests[0], answer: ({ card, target }) => environment.run(world.acts.merge, { card, ...target }) };
}

// proves R-SCHED-137, R-SCHED-139
test('a card whose checks all pass during an outage is not merged during it, and is merged at the first try that reaches the Service', async (t) => {
  const merge = merging();
  const double = outageClaims({ answer: merge.answer });
  const { cards, ...given } = waiting({ card: TARGET.card, pull: TARGET.pull, sha: HEAD });
  const run = outageRun(t, double, cards, given);
  run.start();
  await run.busy(1);
  assert.deepEqual(double.started, [], 'the premise: the card waits on its check');
  double.service.down = true;
  await run.turn();
  passChecks(run.built, TARGET.pull);
  await run.turn();
  await run.turn();
  assert.equal(merge.held().merged ?? false, false, 'no merge while the Service cannot be reached');
  double.service.down = false;
  await run.turn();
  await holds(() => merge.held().merged === true, 'the card is merged at the first try that reaches the Service');
  assert.deepEqual(double.started, [TARGET], 'the merge claim of the pull request at its head');
});

// proves R-SCHED-138, R-SCHED-132
test('a run with no clock trigger declared, a card waiting on its checks, stays up through an outage, tries the Service at each minute and reads the board at the first try that reaches it', async (t) => {
  const double = outageClaims();
  const { cards, ...given } = waiting();
  const run = outageRun(t, double, cards, { ...given, poll: null });
  double.service.down = true;
  run.start();
  await holds(() => double.service.tries === 1, 'the run tries the Service at its start');
  for (const tries of [2, 3]) {
    await run.turn(60_000);
    assert.equal(double.service.tries, tries, 'one try at each interval');
  }
  assert.equal(run.counted.reads, 0, 'no read of the board during the outage');
  assert.equal(run.ended, false, 'the run stays up');
  double.service.down = false;
  await run.turn(60_000);
  await holds(() => run.counted.reads > 0, 'the board is read at the first try that reaches the Service');
});

// proves R-SCHED-140, R-SCHED-139
test('the owner\'s removal of the escalation label during an outage is acted on at the first try that reaches the Service', async (t) => {
  const double = outageClaims();
  const label = 'rigger:escalated';
  const run = outageRun(t, double, [cardIn(6, COLUMNS.ready)], { forge: { issues: [{ number: 6, labels: ['type:change', label] }] } });
  run.built.fake.setIssueLabels(config.repo, 6, ['type:change', label]);
  run.start();
  await run.busy(1);
  assert.deepEqual(double.started, [], 'the premise: the escalation label keeps the card from being claimed');
  double.service.down = true;
  await run.turn();
  run.built.repository.removeLabelByHand(6, label);
  run.built.fake.setIssueLabels(config.repo, 6, ['type:change']);
  await run.turn();
  assert.deepEqual(double.started, [], 'nothing is done about the card while the Service cannot be reached');
  double.service.down = false;
  await run.turn();
  await holds(() => double.started.length > 0, 'the answer is acted on at the first try that reaches the Service');
  assert.deepEqual(double.started, [{ card: 6 }]);
});

// proves R-SCHED-132
test('a claim held when an outage begins is awaited again once the Service answers, and no second run is started for its card', async (t) => {
  let close;
  const double = outageClaims({ answer: ({ claim }) => (claim === 1 ? new Promise((resolve) => { close = resolve; }) : { action: 'ignore', code: null }) });
  const run = outageRun(t, double, [cardIn(6, COLUMNS.ready)]);
  run.start();
  await holds(() => close !== undefined, 'the card is claimed');
  double.service.down = true;
  close({ action: 'ignore', code: null });
  await run.intervals(() => double.service.tries > 3);
  assert.equal(double.awaited.length, 1, 'the claim is neither closed nor asked for again during the outage');
  double.service.down = false;
  await run.intervals(() => run.built.l3Events().some(({ event, card }) => event === 'slot.release' && card === 6));
  assert.equal(double.awaited.length, 2, 'the run\'s result is asked for again once the Service answers, and acted on');
  assert.deepEqual(double.started, [{ card: 6 }], 'one run of the card');
});

/** For each call about a claim, a world that makes it, and what shows the claim went on once the Service was found again. */
const LOST_CALLS = {
  describe: { went: (double) => double.started.length > 0 },
  start: { went: (double) => double.started.length > 0 },
  result: { went: (double) => double.awaited.length > 0 },
  // A run open beyond `N` is ended at the pull that finds it ("The card workflow").
  end: { cards: [6, 7], open: [6, 7], went: (double) => double.ended.length > 0 },
  // The describe of a closed card, whose directories a drain looks to remove.
  'a closed card\'s describe': { call: 'describe', of: 9, went: (double) => double.started.length > 0 },
};

// proves R-SCHED-132
test('a call about a claim that never reaches the Service is recorded as one outage, though the next try reaches it, and the run goes on', async (t) => {
  for (const [name, { call = name, of, cards = [6], open = [], went }] of Object.entries(LOST_CALLS)) await t.test(name, async (t) => {
    const double = outageClaims();
    const answers = double[call];
    let lost = true;
    double[call] = async (...args) => {
      if (!lost || (of !== undefined && args[0] !== of)) return answers(...args);
      lost = false;
      throw Object.assign(new Error('14 UNAVAILABLE: No connection established'), { code: 14, unreached: true });
    };
    // Closed first at the test's end, so the run's own teardown waits on no open run.
    const runs = open.map((card) => double.open(card));
    t.after(() => { for (const each of runs) each.close({ action: 'ignore', code: null }); });
    const closedCards = { list: () => (of === undefined ? [] : [of]), remove: async () => ({}) };
    const run = outageRun(t, double, cards.map((card) => cardIn(card, COLUMNS.ready)), { concurrency: 1, closedCards });
    run.start();
    await run.intervals(() => run.outages().length >= 2 && went(double));
    assert.deepEqual(run.outages(), ONE_OUTAGE, 'one outage, recorded once, naming the address');
    assert.deepEqual(run.handed.filter((each) => each.failure !== undefined || each.settled?.status === 'rejected'), [], 'the run reports no failure');
    assert.equal(run.ended, false, 'the run stays up');
  });
});

// proves R-SCHED-132
test('a worker\'s connect the Service never answered is recorded as one outage, though the next try reaches it, and the card is claimed', async (t) => {
  // The engine's own claims over a client's connection that makes no call, its worker's connect
  // rejecting as `NativeConnection.connect` does where the port refuses it.
  const engine = await serviceEngine({
    temporal: { address: '127.0.0.1:7233', namespace: 'default', tls: false },
    credentials: {},
    given: () => assert.fail('no worker is made'),
    connect: {
      client: async () => ({ workflowService: {}, operatorService: {}, healthService: {}, plugins: [], close: async () => {} }),
      worker: (temporal, credentials) => workerConnection(temporal, credentials, {
        connect: async () => { throw Object.assign(new Error('tonic::transport::Error(Transport, ConnectError(ConnectError("tcp connect error")))'), { name: 'TransportError' }); },
      }),
    },
  });
  t.after(() => engine.close());
  const double = outageClaims();
  const start = double.start;
  let lost = true;
  double.start = async (...args) => {
    if (!lost) return start(...args);
    lost = false;
    return engine.claims.start(...args);
  };
  const run = outageRun(t, double, [cardIn(6, COLUMNS.ready)]);
  run.start();
  await run.intervals(() => run.outages().length >= 2 && double.started.length > 0);
  assert.deepEqual(run.outages(), ONE_OUTAGE, 'one outage, recorded once, naming the address');
  assert.deepEqual(run.handed.filter((each) => each.failure !== undefined || each.settled?.status === 'rejected'), [], 'the run reports no failure');
});

// proves R-SCHED-132
test('a start whose worker the Service never answered the making of rejects marked unreached, and the next start makes its workers over a new connection', async (t) => {
  // `@temporalio/worker`'s core keeps the place of a worker it failed to make, and refuses another on
  // the same task queue over the same connection, as it did on 2027-01-01.
  const taken = new Set();
  let lost = true;
  t.mock.method(Worker, 'create', async ({ connection, taskQueue }) => {
    const place = `${connection.number} ${taskQueue}`;
    assert.ok(!taken.has(place), 'Registration of multiple workers with overlapping worker task types');
    taken.add(place);
    if (lost) {
      lost = false;
      throw Object.assign(new Error('Namespace default was not found or otherwise could not be described: Status { code: Unavailable }'), { name: 'TransportError' });
    }
    return { run: async () => {}, getState: () => 'STOPPED' };
  });
  let connections = 0;
  const engine = await serviceEngine({
    temporal: { address: '127.0.0.1:7233', namespace: 'default', tls: false },
    credentials: {},
    given: () => ({ send: async () => {}, readHeartbeat: async () => ({}), sink:{ emitter: () => () => {} }, directories: async () => ({}) }),
    connect: {
      client: async () => ({
        workflowService: { startWorkflowExecution: async () => ({ runId: 'r-1' }) }, operatorService: {}, healthService: {}, plugins: [],
        withDeadline: (_, call) => call(), withMetadata: (_, call) => call(), withAbortSignal: (_, call) => call(), close: async () => {},
      }),
      worker: async () => ({ number: connections += 1, close: async () => {} }),
    },
  });
  await assert.rejects(engine.claims.start(5), (failure) => failure.unreached === true);
  await engine.claims.start(5);
  assert.equal(connections, 2, 'the second start connected anew');
});

// proves R-SCHED-132
test('a sign standing through an outage ends the run once no dispatch it started still runs, and no sooner, claiming nothing more', async (t) => {
  const SIGN = { kind: 'unended', group: 41, reason: 'a process of an earlier dispatch outlived it' };
  const close = new Map();
  const double = outageClaims({ answer: ({ card }) => new Promise((resolve) => { close.set(card, resolve); }) });
  let dispatches = 1;
  double.running = () => dispatches;
  const run = outageRun(t, double, [6, 7, 8].map((card) => cardIn(card, COLUMNS.ready)), { concurrency: 2 });
  run.start();
  await holds(() => close.size === 2, 'two cards are claimed');
  close.get(6)({ action: 'ignore', code: null, signs: [SIGN] });
  await holds(() => run.built.l3Events().some(({ event, card }) => event === 'slot.release' && card === 6), 'the sign is observed, its claim closed');
  double.service.down = true;
  close.get(7)({ action: 'ignore', code: null });
  await run.intervals(() => run.ended || double.service.tries > 4);
  assert.equal(run.ended, false, 'the run waits for the dispatch it started');
  dispatches = 0;
  await run.intervals(() => run.built.l3Events().some(({ event }) => event === 'sign.stopped'));
  assert.deepEqual(run.built.l3Events().find(({ event }) => event === 'sign.stopped').signs, [SIGN], 'ending, it names the sign');
  assert.deepEqual(double.started.map(({ card }) => card), [6, 7], 'nothing claimed while the sign stands');
});

// proves R-SCHED-132
test('a pull with the Service unreachable claims no card, reads no board and fails naming the address', async () => {
  const double = outageClaims();
  double.service.down = true;
  const built = controlledWorld({ cards: [6], claims: double });
  await assert.rejects(built.loop.pull(), /127\.0\.0\.1:7233/);
  assert.deepEqual(double.started, []);
});
