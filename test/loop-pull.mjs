// ABOUTME: Shares one pull and its diagnostic observations between controlled and native worlds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readdirSync } from 'node:fs';
import { BACKSTOP, until } from './process-fixtures.mjs';
import { columnsOf, oneTurn } from './loop-world.mjs';

export const cardsOf = (built, name) => built.l3Events().filter((event) => event.event === name).map(({ card }) => card);
export const numbersOf = (cards) => cards.map((card) => card.number);
export const LIMITS = [1, undefined];

/**
 * One single pull of a world's `loop` over `cards` under `concurrency`, with limit `limit` where it
 * is not undefined, every maker stand-in held, in the test `t`. Answers the numbers of the cards
 * handed to the maker stand-in, and each card's column before any is released, with what `world`
 * built and `release`, which releases every maker stand-in and settles once the pull has.
 *
 * It reads them once the pull has settled, having claimed nothing to hold, or once the maker
 * stand-in holds a card for every pull event, since the pull records each claim's pull event in
 * the step that claims it, before any card reaches the maker.
 */
export async function singlePull(world, { cards = [1, 2, 3, 4], concurrency, limit } = {}, t) {
  const begun = performance.now();
  const record = t.rigger596Worlds ? { limit, begun, built: null, constructionEnd: 'not reached' } : null;
  if (record) t.rigger596Worlds.push(record);
  // With a stepped clock, the first world's construction takes all but 1 ms of the guard's 8,000.
  // The time passes as construction begins, so a guard started at any later point misses it.
  const steppedFirst = limit === 1 ? t.rigger596Clock : undefined;
  steppedFirst?.step(7_999);
  const built = world({ cards, concurrency });
  if (record) {
    record.built = built;
    record.constructionEnd = performance.now();
  }
  if (record && limit === undefined && process.env.RIGGER_596_TARGET_HOLD === 'second') {
    t.rigger596ReleaseHold = built.fake.holdNextRead();
  }
  if (steppedFirst) t.rigger596ReleaseHold = built.fake.holdNextRead();
  if (process.env.RIGGER_596_PHASE_ACTIVE) {
    const readItems = built.fake.operations.readItems;
    built.fake.operations.readItems = async (...args) => {
      built.phaseTrace.push({ phase: 'columns.readItems.start', at: performance.now() });
      try { return await readItems(...args); }
      finally { built.phaseTrace.push({ phase: 'columns.readItems.end', at: performance.now() }); }
    };
  }
  built.phaseTrace.push({ phase: 'pull.call', at: performance.now() });
  let settled = false;
  const pulled = built.loop.pull(limit).finally(() => {
    settled = true;
    built.phaseTrace.push({ phase: 'pull.settled', at: performance.now() });
  });
  if (steppedFirst) {
    await until(() => built.phaseTrace.some(({ phase }) => phase === 'readColumns.start'), t);
    steppedFirst.step(8_000);
    // A guard looks once a turn, so one whose window has passed reports within these two.
    await oneTurn();
    await oneTurn();
    t.rigger596ReleaseHold();
  }
  await until(() => settled || (built.dispatches.held() > 0 && built.dispatches.held() === cardsOf(built, 'pull').length), t);
  if (process.env.RIGGER_596_PHASE_ACTIVE) built.sampleTrace();
  built.phaseTrace.push({ phase: 'markers.held', at: performance.now(), cards: built.dispatches.holding() });
  const claimed = numbersOf(built.handed.map(({ card }) => card));
  built.phaseTrace.push({ phase: 'columns.read.start', at: performance.now() });
  const columns = await columnsOf(built.fake);
  built.phaseTrace.push({ phase: 'columns.read.end', at: performance.now() });
  const release = async () => {
    built.phaseTrace.push({ phase: 'release.call', at: performance.now(), cards: built.dispatches.holding() });
    built.dispatches.releaseAll();
    await pulled;
    if (process.env.RIGGER_596_PHASE_ACTIVE) built.sampleTrace();
    built.phaseTrace.push({ phase: 'release.end', at: performance.now() });
  };
  return { claimed, columns, built, release };
}

/** The first condition still missing from a timed single-pull world. */
export function targetBoundary(record, bodyStart, now = () => performance.now()) {
  const { built, limit, begun } = record;
  const elapsedMs = now() - bodyStart;
  if (!built) return { phase: 'W', cell: `W-b-${limit ?? 'N'}`, world: limit ?? 'N', maker: 'not reached', elapsedMs, beforeBound: elapsedMs < BACKSTOP, lastBoundary: 'construction.start', firstMissingCondition: 'world construction end' };
  const phases = built.phaseTrace;
  const has = (name) => phases.some(({ phase }) => phase === name);
  const attempts = built.attempts;
  const makerAttempts = attempts.filter(({ layer, event, fields, accepted }) => layer === 'L3' && event === 'dispatch' && fields.role !== undefined && accepted);
  const markerCards = new Set(phases.filter(({ phase }) => phase === 'held.marker.observed').map(({ card }) => card));
  const pendingMaker = makerAttempts.find(({ card }) => !markerCards.has(card)) ?? makerAttempts.at(-1);
  const maker = pendingMaker ? { card: pendingMaker.card, dispatch: pendingMaker.dispatch } : 'not reached';
  const lastBoundary = phases.at(-1)?.phase ?? 'construction.end';
  const answer = (phase, firstMissingCondition, reachedMaker = maker) => ({ phase, cell: firstMissingCondition.startsWith('none;') ? 'complete' : `${phase}-b-${limit ?? 'N'}`, world: limit ?? 'N', maker: reachedMaker, elapsedMs, beforeBound: elapsedMs < BACKSTOP, begun, lastBoundary, firstMissingCondition });
  const identity = (attempt) => ({ card: attempt.card, dispatch: attempt.dispatch });
  if (!has('warm.end') || !has('pull.call')) return answer('W', has('warm.end') ? 'pull call' : 'second real warm completion');
  if (!attempts.some(({ layer, event, accepted }) => layer === 'L3' && event === 'pull' && accepted)) {
    const read = phases.findLast(({ phase }) => phase === 'readColumns.start' || phase === 'readPriority.start');
    return answer('Q', read ? `${read.phase.replace('.start', '')} completion and first claim` : 'first claim after pull trigger and pre-claim reads');
  }
  if (makerAttempts.some(({ card }) => !markerCards.has(card)) || !has('markers.held')) return answer('D', `held marker for claimed maker ${pendingMaker?.card ?? 'not reached'}`);
  if (!has('columns.read.end')) return answer('H', 'post-marker columnsOf/readItems completion');
  if (!has('release.call')) return answer('H', 'release call after post-marker read');
  const exited = new Set(attempts.filter(({ layer, event }) => layer === 'L1' && event === 'dispatch.end').map(({ dispatch }) => dispatch));
  const pendingExit = makerAttempts.find(({ dispatch }) => !exited.has(dispatch));
  if (pendingExit) return answer('P', `stand-in exit and L1 dispatch.end for maker ${pendingExit.card}`, identity(pendingExit));
  const settledCards = new Set(phases.filter(({ phase }) => phase === 'l2.settled.end').map(({ card }) => card));
  const pendingSettlement = makerAttempts.find(({ card }) => !settledCards.has(card));
  if (pendingSettlement) return answer('S2', `L2 settlement end for maker ${pendingSettlement.card}`, identity(pendingSettlement));
  const postDecided = new Set(phases.filter(({ phase, action }) => phase === 'l3.decision' && action !== 'dispatch').map(({ card }) => card));
  const pendingDecision = makerAttempts.find(({ card }) => !postDecided.has(card));
  if (pendingDecision) return answer('S4', `post-settlement L3 decision for maker ${pendingDecision.card}`, identity(pendingDecision));
  const released = new Set(attempts.filter(({ layer, event }) => layer === 'L3' && event === 'slot.release').map(({ card }) => card));
  const pendingRelease = makerAttempts.find(({ card }) => !released.has(card));
  if (pendingRelease) return answer('S4', `slot release and freed return for maker ${pendingRelease.card}`, identity(pendingRelease));
  if (!has('pull.settled')) return answer('S4', 'trigger worked-claims completion and pull settlement');
  return answer('E', has('directory.asserted') ? 'none; exact directory assertion completed' : 'exact directory assertion');
}

/** Reads terminal world results while preserving interim reports for the child diagnostic. */
export function completedWorldResults(output) {
  const results = output.split('\n').filter((line) => line.includes('RIGGER596_RESULT '))
    .map((line) => JSON.parse(line.slice(line.indexOf('RIGGER596_RESULT ') + 'RIGGER596_RESULT '.length)))
    .filter(({ phase, lastBoundary }) => phase === 'E' && lastBoundary === 'directory.asserted');
  assert.equal(results.length, 2, 'one bounded result per completed world');
  assert.deepEqual(results.map(({ world }) => world), [1, 'N'], 'one completed result for each expected world');
  return results;
}

/** Classifies a nested target from its process result and bounded phase records. */
export function childOutcome(child, output = '') {
  const records = [];
  for (const line of output.split('\n')) {
    const at = line.indexOf('RIGGER596_RESULT ');
    if (at < 0) continue;
    try {
      const record = JSON.parse(line.slice(at + 'RIGGER596_RESULT '.length));
      if (['W', 'Q', 'D', 'H', 'P', 'S2', 'S4', 'E'].includes(record.phase)
          && ['before', 'late', 'absent', 'not needed'].includes(record.guardBeforeInnerBound)
          && ['none', 'world absent', 'guard absent', 'guard late'].includes(record.incompleteEvidence)) records.push(record);
    } catch { /* An incomplete child record is absent evidence. */ }
  }
  const observed = records.findLast(({ phase, guardBeforeInnerBound }) => phase !== 'E' && guardBeforeInnerBound !== 'not needed')
    ?? records.at(-1);
  const errorCode = child.error?.code ?? null;
  const kind = errorCode === 'ETIMEDOUT' ? 'parent timeout'
    : errorCode ? 'launch error'
      : child.signal ? 'signal'
        : child.status !== 0 && output.includes(`test timed out after ${BACKSTOP}ms`) ? 'inner target timeout'
          : child.status !== 0 ? 'nonzero exit' : 'exited zero';
  return {
    kind,
    status: child.status ?? null,
    errorCode,
    signal: child.signal ?? null,
    phase: observed?.phase ?? null,
    guardBeforeInnerBound: observed?.guardBeforeInnerBound ?? 'absent',
    incompleteEvidence: observed?.incompleteEvidence ?? 'phase and guard absent',
  };
}

/** Reads only the actual recorded stand-in identities from the target's two TRACE worlds. */
export function recordedStandInPids(output) {
  const lines = output.split('\n').filter((line) => line.includes('RIGGER596_TRACE '));
  assert.equal(lines.length, 2, 'recorded stand-in provenance needs both worlds exactly once');
  let traces;
  try {
    traces = lines.map((line) => JSON.parse(line.slice(line.indexOf('RIGGER596_TRACE ') + 'RIGGER596_TRACE '.length)));
  } catch {
    assert.fail('recorded stand-in provenance contains malformed JSON');
  }
  assert.ok(traces.every((trace) => trace !== null && typeof trace === 'object' && !Array.isArray(trace)), 'recorded stand-in provenance needs trace objects');
  assert.deepEqual(traces.map(({ limit }) => limit === undefined ? 'N' : limit), [1, 'N'], 'recorded stand-in provenance needs both distinct worlds');
  const pids = [];
  for (const trace of traces) {
    assert.ok(Array.isArray(trace.runs) && trace.runs.length > 0, 'recorded stand-in provenance needs a nonempty run record per world');
    for (const run of trace.runs) {
      assert.ok(run !== null && typeof run === 'object' && Number.isSafeInteger(run.pid) && run.pid > 0, 'recorded stand-in provenance needs positive integer PIDs');
      pids.push(run.pid);
    }
  }
  assert.equal(new Set(pids).size, pids.length, 'recorded stand-in provenance contains duplicate PIDs');
  return pids;
}

/** Observes each proven run identity without treating a live or refused probe as absence. */
export function recordedStandInAbsence(output, probe = (pid, signal) => process.kill(pid, signal)) {
  return recordedStandInPids(output).map((pid) => {
    try {
      probe(pid, 0);
      return { pid, state: 'present' };
    } catch (error) {
      return { pid, state: error?.code === 'ESRCH' ? 'absent' : 'unknown' };
    }
  });
}

/** Retains only this held child's separate returned bytes and private observation record. */
export function heldChildCustody(prefix, child) {
  if (prefix === undefined) return () => {};
  assert.ok(typeof prefix === 'string' && prefix.startsWith('/') && !prefix.includes('\0'), 'held-child custody prefix refused');
  const privateCreate = { flag: 'wx', mode: 0o600 };
  try {
    for (const stream of ['stdout', 'stderr']) {
      if (Buffer.isBuffer(child[stream])) fs.writeFileSync(`${prefix}.${stream}.original`, child[stream], privateCreate);
    }
  } catch (error) {
    throw Object.assign(new Error('held-child custody refused'), { code: error.code });
  }
  return (observation) => {
    const retained = {
      child: { status: child.status ?? null, errorCode: child.error?.code ?? null, signal: child.signal ?? null },
      streams: {
        stdout: Buffer.isBuffer(child.stdout) ? 'buffer' : child.stdout == null ? 'missing' : 'non-buffer',
        stderr: Buffer.isBuffer(child.stderr) ? 'buffer' : child.stderr == null ? 'missing' : 'non-buffer',
      },
      observation,
    };
    try {
      fs.writeFileSync(`${prefix}.absence-observation.json`, JSON.stringify(retained), privateCreate);
    } catch (error) {
      throw Object.assign(new Error('held-child custody refused'), { code: error.code });
    }
  };
}

export async function checkDirectory(claimOnce, t) {
  for (const limit of LIMITS) {
    const { claimed, built, release } = await claimOnce({ concurrency: 3, limit }, t);
    await release();

    assert.ok(claimed.length > 0, String(limit));
    assert.deepEqual(readdirSync(built.directory, { recursive: true }).filter((path) => !/^output(?:\/d-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/(?:stdout|stderr))?)?$/.test(path)), ['events.jsonl', 'groups.json'], String(limit));
    built.phaseTrace.push({ phase: 'directory.asserted', at: performance.now(), files: readdirSync(built.directory, { recursive: true }) });
  }
}
