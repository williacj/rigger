// ABOUTME: Verifies native loop timing, child diagnostics and stand-in custody.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { readdirSync } from 'node:fs';
import childProcess, { spawnSync } from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { BACKSTOP } from './process-fixtures.mjs';
import { boardOf, waitFor, world, steppedClock } from './loop-world.mjs';

const SETTLES_WITHIN = { timeout: BACKSTOP };

const synchronousCalls = [];
let synchronousDeadline = Infinity;
function startSynchronousTrace() {
  synchronousCalls.length = 0;
  const sampledSites = new Set();
  const record = (call) => {
    const key = `${call.call}:${call.path ?? call.file}`;
    if (!sampledSites.has(key) || (call.start <= synchronousDeadline && call.end >= synchronousDeadline)) {
      call.site = new Error().stack?.split('\n')[3]?.trim();
      sampledSites.add(key);
    }
    synchronousCalls.push(call);
  };
  const originalSpawn = childProcess.spawnSync;
  childProcess.spawnSync = (file, args, options) => {
    const start = performance.now();
    try { return originalSpawn(file, args, options); }
    finally {
      if (process.env.RIGGER_596_PHASE_ACTIVE) record({ call: 'spawnSync', file, warm: options?.env?.RIGGER_FIXTURE_WARMING ? 'fixture' : options?.env?.NODE_OPTIONS ? 'agent' : undefined, start, end: performance.now() });
    }
  };
  const originals = new Map();
  for (const name of ['mkdtempSync', 'mkdirSync', 'writeFileSync', 'renameSync', 'chmodSync', 'readFileSync', 'readdirSync']) {
    const original = fs[name];
    originals.set(name, original);
    fs[name] = (...args) => {
      const start = performance.now();
      try { return original(...args); }
      finally {
        if (process.env.RIGGER_596_PHASE_ACTIVE) record({ call: name, path: String(args[0]), start, end: performance.now() });
      }
    };
  }
  syncBuiltinESMExports();
  return () => {
    childProcess.spawnSync = originalSpawn;
    for (const [name, original] of originals) fs[name] = original;
    syncBuiltinESMExports();
    synchronousDeadline = Infinity;
  };
}

/** Keep the first and last observed call at each site and every call crossing the shared deadline. */
function synchronousSummary(bodyStart, deadline, worlds = [], bodyEnd = Infinity) {
  const groups = new Map();
  const crossing = [];
  const boundaries = worlds.flatMap(({ limit, begun, built }) => [
    { world: limit ?? 'N', phase: 'construction.start', at: begun },
    ...(built?.phaseTrace.map(({ phase, at }) => ({ world: limit ?? 'N', phase, at })) ?? []),
  ]).filter(({ at }) => at <= bodyEnd).sort((left, right) => left.at - right.at);
  for (const call of synchronousCalls.filter(({ start }) => start >= bodyStart && start <= bodyEnd)) {
    const key = `${call.call}:${call.path ?? call.file}`;
    const group = groups.get(key) ?? { count: 0, first: call, last: call };
    group.count += 1;
    group.last = call;
    groups.set(key, group);
    if (call.start <= deadline && call.end >= deadline) crossing.push({ ...call, firstLaterBoundary: boundaries.find(({ at }) => at > call.end) ?? 'not reached' });
  }
  return { groups: [...groups.values()], crossing };
}

/** Keeps the loop target's result to fixed phase and timing fields. */
function boundedPhaseResult(record, bodyStart, guardReport) {
  const boundary = targetBoundary(record, bodyStart);
  const readOperation = boundary.phase === 'Q'
    ? ({ 'readColumns.start': 'readColumns', 'readPriority.start': 'readPriority' }[boundary.lastBoundary] ?? null)
    : null;
  const complete = boundary.phase === 'E' && boundary.lastBoundary === 'directory.asserted';
  const guardBeforeInnerBound = complete ? 'not needed' : guardReport ? (guardReport.beforeBound ? 'before' : 'late') : 'absent';
  const incompleteEvidence = complete ? 'none'
    : !record.built ? 'world absent'
      : guardBeforeInnerBound === 'absent' ? 'guard absent'
        : guardBeforeInnerBound === 'late' ? 'guard late' : 'none';
  return {
    world: boundary.world,
    phase: boundary.phase,
    elapsedMs: Math.max(0, Math.min(BACKSTOP, Math.round(boundary.elapsedMs))),
    lastBoundary: boundary.lastBoundary,
    readOperation,
    guardBeforeInnerBound,
    incompleteEvidence,
  };
}

/** A condition-based phase guard which reports only while the named progress condition is false. */
async function diagnosticGuard({ done, snapshot, within }) {
  try {
    await waitFor(done, within);
  } catch (failure) {
    if (!failure.message?.includes(`did not hold within ${within} ms`)) throw failure;
    return snapshot();
  }
  return undefined;
}

import { cardsOf, numbersOf, LIMITS, singlePull, targetBoundary, completedWorldResults, childOutcome, recordedStandInPids, recordedStandInAbsence, heldChildCustody, checkDirectory } from './loop-pull.mjs';
const claimOnce = singlePull.bind(null, world);

// Host reason: real deadline.
// Rigger decision: none; this checks diagnostic timing and child evidence in the test harness.
test('a wait on a condition that never holds, given a bound of 5,000 ms, rejects no earlier than that on the host\'s clock, naming the condition and its bound in milliseconds', SETTLES_WITHIN, async () => {
  const check = async (waitFor, assert) => {
    const neverHolds = () => 'the board' === 'empty';
    const began = performance.now();

    await assert.rejects(waitFor(neverHolds, 5_000), (failure) => {
      assert.match(failure.message, /'the board' === 'empty'/);
      assert.match(failure.message, /\b5000 ms\b/);
      return true;
    });
    const took = performance.now() - began;
    assert.ok(took >= 5_000, `the wait rejected after ${took} ms`);
  };
  const harness = new URL('./loop-world.mjs', import.meta.url).href;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { waitFor } from '${harness}';
    await (${check})(waitFor, assert);
  `], { encoding: 'utf8', timeout: BACKSTOP });
  assert.equal(result.status, 0, result.stderr);

});

// Host reason: wiring.
// Ordinary decision counterpart: test/loop.test.mjs :: after `loop`'s single pull returns, the state directory holds nothing but the event stream
test('after `loop`\'s single pull returns, the state directory holds nothing but the event stream', { timeout: BACKSTOP }, async (t) => {
  if (process.env.RIGGER_596_TARGET_HOLD === 'first') t.rigger596Clock = steppedClock(t);
  const bodyStart = performance.now();
  const deadline = bodyStart + BACKSTOP;
  synchronousDeadline = deadline;
  const stopSynchronousTrace = startSynchronousTrace();
  process.env.RIGGER_596_PHASE_ACTIVE = '1';
  t.rigger596Worlds = [];
  let finished = false;
  let guardReport;
  let guardRecord;
  let bodyEnd;
  // A run that holds the second world's read starts its guard once that read has begun, so a slow
  // host cannot have it report, and release, a hold not yet made. Any other run starts it here,
  // before the first world is built, so its window counts that world's setup.
  const holdBegun = () => t.rigger596Worlds.some(({ limit, built }) => limit === undefined && built?.phaseTrace.some(({ phase }) => phase === 'readColumns.start'));
  const startGuard = () => diagnosticGuard({
    done: () => finished,
    snapshot: () => {
      const record = t.rigger596Worlds.find(({ built }) => !built || !built.phaseTrace.some(({ phase }) => phase === 'directory.asserted')) ?? t.rigger596Worlds.at(-1) ?? { limit: 1, begun: bodyStart };
      guardRecord = record;
      return targetBoundary(record, bodyStart);
    },
    within: 8_000,
  });
  const guarded = process.env.RIGGER_596_TARGET_HOLD === 'second' ? waitFor(() => finished || holdBegun(), Infinity).then(startGuard) : startGuard();
  const guard = guarded.then((report) => {
    if (!report) return;
    guardReport = report;
    console.error(`RIGGER596_GUARD ${JSON.stringify(report)}`);
    console.error(`RIGGER596_RESULT ${JSON.stringify(boundedPhaseResult(guardRecord, bodyStart, report))}`);
    t.rigger596ReleaseHold?.();
  });
  t.after(async () => {
    const traceEnd = bodyEnd ?? performance.now();
    t.rigger596ReleaseHold?.();
    finished = true;
    await guard;
    for (const limit of LIMITS) {
      const record = t.rigger596Worlds.find((each) => each.limit === limit);
      console.error(`RIGGER596_RESULT ${JSON.stringify(boundedPhaseResult(record ?? { limit, built: null }, bodyStart, guardReport))}`);
      if (!record) {
        console.error(`RIGGER596_TRACE ${JSON.stringify({ limit: limit ?? 'N', bodyStart, deadline, construction: 'not reached', pull: 'not reached', laterPhases: 'not reached' })}`);
        continue;
      }
      const { built, begun, constructionEnd } = record;
      if (!built) {
        console.error(`RIGGER596_TRACE ${JSON.stringify({ limit: limit ?? 'N', bodyStart, deadline, bodyEnd: bodyEnd ?? 'not reached', begun, constructionEnd, pull: 'not reached', laterPhases: 'not reached', synchronousCalls: synchronousSummary(bodyStart, deadline, t.rigger596Worlds, traceEnd) })}`);
        continue;
      }
      built.sampleTrace();
      const attempts = built.attempts.map(({ layer, card, dispatch, event, accepted, at, fields }) => ({ layer, card, dispatch, event, accepted, at: at ?? 'not reached', fields }));
      const runs = built.agent.runs().map(({ card, role, pid }) => ({ card, role, pid }));
      const boundary = targetBoundary(record, bodyStart);
      console.error(`RIGGER596_TRACE ${JSON.stringify({ limit: limit ?? 'N', bodyStart, deadline, bodyEnd: bodyEnd ?? 'not reached', begun, constructionEnd, boundary, synchronousCalls: synchronousSummary(bodyStart, deadline, t.rigger596Worlds, traceEnd), phaseTrace: built.phaseTrace, attempts, runs, board: built.fake.requests(), directory: readdirSync(built.directory, { recursive: true }) })}`);
      built.closeTrace();
    }
    delete process.env.RIGGER_596_PHASE_ACTIVE;
    stopSynchronousTrace();
  });
  await checkDirectory(claimOnce, t);
  bodyEnd = performance.now();
});

/** Runs the single-pull target alone in a child test process, under the `spawnSync` options its caller gives. */
const runSinglePullTarget = (options) => spawnSync(process.execPath, [
  '--test',
  "--test-name-pattern=^after `loop`'s single pull returns, the state directory holds nothing but the event stream$",
  decodeURIComponent(new URL(import.meta.url).pathname),
], options);

// Host reason: real deadline.
// Rigger decision: none; this checks diagnostic timing and child evidence in the test harness.
test('a completed single-pull target reports bounded results for both worlds', { timeout: BACKSTOP }, () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const target = runSinglePullTarget({ env, encoding: 'utf8', timeout: BACKSTOP });
  const output = `${target.stdout ?? ''}\n${target.stderr ?? ''}`;
  assert.equal(target.status, 0, `ordinary target exited ${target.status}; signal ${target.signal ?? 'none'}; error ${target.error?.code ?? 'none'}`);
  const results = completedWorldResults(output);
  assert.deepEqual(results.map(({ world, phase, lastBoundary, guardBeforeInnerBound, incompleteEvidence }) =>
    ({ world, phase, lastBoundary, guardBeforeInnerBound, incompleteEvidence })), [
    { world: 1, phase: 'E', lastBoundary: 'directory.asserted', guardBeforeInnerBound: 'not needed', incompleteEvidence: 'none' },
    { world: 'N', phase: 'E', lastBoundary: 'directory.asserted', guardBeforeInnerBound: 'not needed', incompleteEvidence: 'none' },
  ]);
  for (const result of results) {
    assert.deepEqual(Object.keys(result).sort(), ['elapsedMs', 'guardBeforeInnerBound', 'incompleteEvidence', 'lastBoundary', 'phase', 'readOperation', 'world'].sort());
    assert.equal(result.readOperation, null);
    assert.ok(Number.isFinite(result.elapsedMs) && result.elapsedMs >= 0 && result.elapsedMs < BACKSTOP);
  }
});

// Host reason: wiring.
// Rigger decision: none; native stand-in warm-up is a fixture observation.
test('a loop world records its stand-in warm before the pull can begin', () => {
  const built = world({ cards: [], concurrency: 1 });

  assert.deepEqual(built.phaseTrace.map(({ phase }) => phase), ['warm.start', 'warm.end']);
  assert.ok(built.phaseTrace[0].at <= built.phaseTrace[1].at);
});

// Host reason: real deadline.
// Rigger decision: none; this checks diagnostic timing and child evidence in the test harness.
test('a held pre-claim read reports the missing Q boundary before the single-pull timeout', SETTLES_WITHIN, async () => {
  const fake = boardOf([1, 2, 3, 4]);
  const releaseRead = fake.holdNextRead();
  const bodyStart = performance.now();
  process.env.RIGGER_596_PHASE_ACTIVE = '1';
  const built = world({ fake, concurrency: 3 });
  built.phaseTrace.push({ phase: 'pull.call', at: performance.now() });
  let settled = false;
  const pulled = built.loop.pull(1).finally(() => { settled = true; });
  try {
    // The guard starts once the read it reports on is held, however long the host took to reach it.
    await waitFor(() => settled || built.phaseTrace.some(({ phase }) => phase === 'readColumns.start'));
    const report = await diagnosticGuard({
      done: () => settled || built.handed.length > 0,
      snapshot: () => targetBoundary({ limit: 1, built, begun: bodyStart }, bodyStart),
      within: 250,
    });
    console.error(`RIGGER596_CONTROL ${JSON.stringify(report)}`);
    assert.equal(report.phase, 'Q');
    assert.equal(report.world, 1);
    assert.equal(report.maker, 'not reached');
    assert.equal(report.lastBoundary, 'readColumns.start');
    assert.match(report.firstMissingCondition, /readColumns/);
    assert.ok(report.elapsedMs < SETTLES_WITHIN.timeout, `guard reported after ${report.elapsedMs} ms`);
    assert.equal(built.handed.length, 0);
  } finally {
    releaseRead();
    await waitFor(() => built.dispatches.held() === 1 || settled);
    built.dispatches.releaseAll();
    await pulled;
    built.closeTrace();
    delete process.env.RIGGER_596_PHASE_ACTIVE;
  }
});

// Host reason: real deadline.
// Rigger decision: none; this checks diagnostic timing and child evidence in the test harness.
test('the target guard reports a held second-world board read before its shared bound', SETTLES_WITHIN, () => {
  const custodyPrefix = process.env.RIGGER1099_PRIVATE_EVIDENCE_PREFIX;
  const env = { ...process.env, RIGGER_596_TARGET_HOLD: 'second' };
  delete env.NODE_TEST_CONTEXT;
  delete env.RIGGER1099_PRIVATE_EVIDENCE_PREFIX;
  const target = runSinglePullTarget({
    env,
    encoding: 'buffer',
    // Past R1's own bound, so the child's timer reports an inner timeout before this capture ends it.
    timeout: BACKSTOP + 60_000,
  });
  const finishCustody = heldChildCustody(custodyPrefix, target);
  const output = `${target.stdout ?? ''}\n${target.stderr ?? ''}`;
  const child = childOutcome(target, output);
  console.error(`RIGGER596_CHILD ${JSON.stringify(child)}`);
  const probes = [];
  let observations;
  try {
    observations = recordedStandInAbsence(output, (pid, signal) => {
      try {
        const answer = process.kill(pid, signal);
        probes.push({ pid, signal, result: 'returned', errorCode: null });
        return answer;
      } catch (error) {
        probes.push({ pid, signal, result: 'threw', errorCode: typeof error?.code === 'string' ? error.code : null });
        throw error;
      }
    });
  } finally {
    finishCustody({
      provenance: observations === undefined ? null : { worlds: 2, runs: observations.length, pids: observations.map(({ pid }) => pid) },
      observations: observations ?? null,
      probes,
    });
  }
  assert.ok(Buffer.isBuffer(target.stdout) && Buffer.isBuffer(target.stderr), 'held target capture needs both original Buffer streams');
  assert.equal(target.error === undefined, true, 'held target must return without a launch or capture error');
  assert.equal(target.signal, null, 'held target must return without a terminating signal');
  assert.ok(observations.every(({ state }) => state === 'absent'), 'each recorded stand-in must be absent after child exit');
  const guardLine = output.split('\n').find((line) => line.includes('RIGGER596_GUARD '));
  assert.ok(guardLine, JSON.stringify(child));
  const report = JSON.parse(guardLine.slice(guardLine.indexOf('RIGGER596_GUARD ') + 'RIGGER596_GUARD '.length));
  assert.equal(report.phase, 'Q');
  assert.equal(report.world, 'N');
  assert.equal(report.maker, 'not reached');
  assert.equal(report.lastBoundary, 'readColumns.start');
  assert.match(report.firstMissingCondition, /readColumns completion and first claim/);
  assert.ok(report.elapsedMs >= 8_000 && report.elapsedMs < BACKSTOP, `guard elapsed ${report.elapsedMs} ms`);
  assert.equal(report.beforeBound, true);
  const results = output.split('\n').filter((line) => line.includes('RIGGER596_RESULT '))
    .map((line) => JSON.parse(line.slice(line.indexOf('RIGGER596_RESULT ') + 'RIGGER596_RESULT '.length)));
  const heldWorld = results.find(({ world }) => world === 'N');
  assert.deepEqual(heldWorld && {
    world: heldWorld.world,
    phase: heldWorld.phase,
    lastBoundary: heldWorld.lastBoundary,
    readOperation: heldWorld.readOperation,
    guardBeforeInnerBound: heldWorld.guardBeforeInnerBound,
    incompleteEvidence: heldWorld.incompleteEvidence,
  }, {
    world: 'N',
    phase: 'Q',
    lastBoundary: 'readColumns.start',
    readOperation: 'readColumns',
    guardBeforeInnerBound: 'before',
    incompleteEvidence: 'none',
  });
  assert.equal(target.status, 0, JSON.stringify(child));
  console.error(`RIGGER596_TARGET_CONTROL ${JSON.stringify(report)}`);
});

// Host reason: real deadline.
// Rigger decision: none; this checks diagnostic timing and child evidence in the test harness.
test('the target guard reports a first-world board read still held 8,000 ms after the target began, when the world\'s construction took 7,999 of them', SETTLES_WITHIN, () => {
  const env = { ...process.env, RIGGER_596_TARGET_HOLD: 'first' };
  delete env.NODE_TEST_CONTEXT;
  const target = runSinglePullTarget({ env, encoding: 'utf8', timeout: BACKSTOP });
  const output = `${target.stdout ?? ''}\n${target.stderr ?? ''}`;
  assert.equal(target.status, 0, JSON.stringify(childOutcome(target, output)));
  const lineOf = (record) => output.split('\n').find((line) => line.includes(`${record} `));
  const trace = lineOf('RIGGER596_TRACE');
  const { limit, bodyStart, begun, constructionEnd } = JSON.parse(trace.slice(trace.indexOf('{')));
  assert.deepEqual({ limit, begun: begun - bodyStart, constructionEnd: constructionEnd - bodyStart }, { limit: 1, begun: 0, constructionEnd: 7_999 }, 'the first world took 7,999 ms to build');
  const guardLine = lineOf('RIGGER596_GUARD');
  assert.ok(guardLine, 'the ordinary guard reported while the first read was held');
  const { phase, world: reported, maker, elapsedMs, beforeBound, lastBoundary } = JSON.parse(guardLine.slice(guardLine.indexOf('{')));
  assert.deepEqual({ phase, reported, maker, elapsedMs, beforeBound, lastBoundary }, {
    phase: 'Q', reported: 1, maker: 'not reached', elapsedMs: 8_000, beforeBound: true, lastBoundary: 'readColumns.start',
  });
});
