// ABOUTME: Controlled proof that a failed read of a dispatch is no sign until Rigger has read again and
// it still stands, over the injected process table, reads and clock of `failedReadWorld`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, cpSync, existsSync, mkdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { partialPath, readGroups, writeGroups } from '../src/execution/groups.mjs';
import { RECORD_REFUSED, earlierAttemptsEnded, endRecordedGroups, killRecordedGroups, signsStanding } from '../src/execution/run.mjs';
import { exitCleanup } from './exit-cleanup-listener.mjs';
import { failedReadWorld, HANGS, STARTED, WAYS } from './failed-read-world.mjs';
import { EXIT_BOUND, KILL_BOUND, identityOf, processSigns } from '../src/substrate/process.mjs';
import { makeScratch, removeScratch } from '../src/execution/workspace.mjs';
import { DISPATCH_LIMITS } from '../src/scheduling/activities.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { repositoryAt } from './git-repository.mjs';
import { trackerWorld, untimedGit } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** When a group that takes an emptied one's id started, as `trackerWorld` prints it. */
const LATER = 'Thu Oct 29 13:00:00 2026';

/** Has the card's group ending run as a cancelled claim's does, or, for `earlier`, as a later attempt's start does. */
function groupEnding(world, { earlier = false } = {}) {
  const ending = { settled: false };
  const { state: directory, sink, host } = world;
  const running = earlier
    ? earlierAttemptsEnded({ id: 'd-later', card: 2105, attemptId: 'second', directory, sink, host })
    : endRecordedGroups({ directory, sink, host, ends: ({ card }) => card === 2105 });
  running.then(() => {}, (failure) => { ending.failure = failure; }).then(() => { ending.settled = true; });
  return ending;
}

/** What the record holds as each dispatch settles, before anything reads again. */
function asSettled(world, then = () => {}) {
  const held = [];
  world.onEvent = ({ event }) => { if (event === 'dispatch.end') { held.push(world.recorded()); then(); } };
  return held;
}

/** One whole-table read that fails as the command runs, which the ending's last read then answers. */
async function earlierFailure(world) {
  world.fail('whole', undefined, 1);
  await world.advance(1000);
  assert.equal(world.reads.filter(({ part, failed }) => part === 'whole' && failed).length, 1, 'the premise: a read failed as the command ran');
}

// The defect: a sign lost, or made, where the card's group ending overlaps the dispatch's own: the
// entry gone before the dispatch settles, or written over by what the group ending found itself.
// Part of R-STATE-41, which #2106 completes.
test('O1 to O5: a dispatch keeps its entry until it settles, whatever ending of its card\'s groups is asked for meanwhile', { timeout: 120_000 }, async (t) => {
  for (const { id, earlier, failure, finds, heals, signs, after } of [
    { id: 'O1', failure: true, signs: () => [], after: () => [] },
    { id: 'O2', finds: 'directory', signs: (world) => [`directory ${world.workspaces[0]}`] },
    { id: 'O2, an earlier attempt', earlier: true, finds: 'directory', signs: (world) => [`directory ${world.workspaces[0]}`] },
    { id: 'O3', failure: true, finds: 'directory', signs: (world) => [`directory ${world.workspaces[0]}`, 'dispatch d-0'] },
    { id: 'O4', finds: 'child', signs: (_world, child) => [`process ${child}`] },
    { id: 'O5', finds: 'directory', heals: true, signs: (world) => [`directory ${world.workspaces[0]}`], after: () => [] },
  ]) for (const returned of [false, true]) await t.test(`${id}, asked for ${returned ? 'once its command returned' : 'as its command runs'}`, async (t) => {
    const world = failedReadWorld(t);
    const held = asSettled(world, () => { if (heals) world.heal('workspace'); });
    await world.start({ attemptId: 'first' });
    await world.advance(1000);
    if (failure) await earlierFailure(world);
    if (finds === 'directory') world.fail('workspace');
    const child = 900_000_060;
    if (finds === 'child') world.runsProcess(child, { parent: world.models[0].group + 1, outlives: true });
    // A read held open keeps the ending from its end until the group ending has been asked for.
    let release;
    if (returned) {
      world.fail('group', { hold: (done) => { release = done; }, status: 1 }, 1);
      world.finish();
      await world.runsUntil(() => release !== undefined, 'the ending did not read its group');
    }
    const ending = groupEnding(world, { earlier });
    await world.settles();
    assert.equal(ending.settled, false, 'the group ending did not wait for the dispatch');
    release?.();
    await world.runsUntil(() => ending.settled, 'the group ending did not settle');
    assert.equal(world.ended, 1, 'the group ending ended before the dispatch had settled');
    assert.deepEqual(held, [signs(world, child).sort()], 'the record as the dispatch settled');
    assert.deepEqual(world.recorded(), (after ?? signs)(world, child).sort(), 'the record once the group ending ended');
    assert.equal(ending.failure === undefined, after !== undefined, `the group ending's own outcome: ${ending.failure?.message}`);
  });
});

// The defect: an exit that comes once L0 has let the call go, and leaves the entry without what the
// dispatch's ending found, or the event record without the dispatch's end.
// Part of R-STATE-45, whose own test is below.
test('O6 to O9: an exit after L0 released the call, with a stop\'s sweep still running, keeps the entry, its signs and one end', { timeout: 60_000 }, async (t) => {
  for (const by of ['the stop', "the card's group ending"]) for (const { id, failure, directory, signs } of [
    { id: 'O6', signs: () => [] },
    { id: 'O7', failure: true, signs: () => ['dispatch d-0'] },
    { id: 'O8', directory: true, signs: (world) => [`directory ${world.workspaces[0]}`] },
    { id: 'O8, after an earlier failure', failure: true, directory: true, signs: (world) => [`directory ${world.workspaces[0]}`, 'dispatch d-0'] },
  ]) await t.test(`${by === 'the stop' ? id : `O9 as ${id}`}, begun by ${by}`, async (t) => {
    const world = failedReadWorld(t);
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.advance(1000);
    if (failure) await earlierFailure(world);
    if (directory) world.fail('workspace');
    let release;
    world.fail('starts', { hold: (done) => { release = done; }, status: 1 }, 1);
    if (by === 'the stop') stop.abort();
    else groupEnding(world);
    await world.settles();
    assert.equal(typeof release, 'function', 'the premise: the sweep is held');
    world.finish();
    await world.runsUntil(() => world.reads.some(({ part }) => part === 'scratch'), 'the ending did not reach its last directory');
    await world.settles();
    assert.equal(world.ended, 0, 'the premise: the dispatch has not settled');
    exitCleanup();
    const [entry] = readGroups(world.state);
    assert.equal(entry?.dispatch, 'd-0', 'the exit removed the entry');
    assert.notEqual(entry.settled, true, 'the next start owes the entry no whole cleanup');
    assert.deepEqual(world.recorded(), signs(world).sort());
    release();
    await world.settled();
    assert.equal(world.named('dispatch.end').length, 1, 'the ends the event record holds');
    // The card's group ending, in a process kept running past the exit, goes on to read for itself.
    if (by === 'the stop') assert.deepEqual(world.recorded(), signs(world).sort(), 'a process kept running past the exit changed the record');
  });
});

/** The most a failure stands after the first failed read began, and what a stop shortens it to (`ARCHITECTURE.md`, "Signs of an earlier dispatch's process"). */
const BOUND = 55_000;
const HOUR = 3_600_000;
const STOPPED = 30_000;

/**
 * The start of the first read that failed, and the reads begun after `at` for the failure. A read that
 * blocks is none of those: it is the check, as every report and claim makes it, of whether a process
 * recorded as not ended still stands.
 */
const firstFailed = (world) => world.reads.find(({ failed }) => failed)?.at;
const readsAfter = (world, at) => world.reads.filter((read) => read.at > at && !read.blocking);

/** Runs `world` until its one dispatch settles, asserting that no sign stands before it does. */
async function settlesClean(world) {
  await world.runsUntil(() => {
    if (world.ended === 0) assert.deepEqual(world.standing(), [], `a sign stood ${world.clock.elapsed()} ms in`);
    return world.ended === 1;
  }, 'the dispatch did not settle');
  assert.ok(world.clock.elapsed() < firstFailed(world) + BOUND, 'the failure was left to stand');
  assert.deepEqual(world.recorded(), []);
  assert.deepEqual(readGroups(world.state), [], 'the dispatch left an entry');
}

// The defect: the dispatch's sign kept where the ending's other reads show every process of it gone.
// proves R-STATE-44
test('a whole-table read that failed with none succeeding after it leaves no sign once every other read shows no process alive', { timeout: 30_000 }, async (t) => {
  for (const [id, running] of [['the last read while the command ran, and both after it', true], ['both reads after it returned', false]]) await t.test(id, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    if (!running) await world.advance(1000);
    world.fail('whole');
    if (running) await world.advance(1000);
    world.finish();
    await settlesClean(world);
    assert.equal(world.reads.filter(({ part, failed }) => part === 'whole' && failed).length, running ? 3 : 2);
    assert.equal(world.named('descendants.unread').length, 1);
  });
});

/** Where each part's processes are: a pid of the dispatch's that a read of that part shows. */
const PARTS = ['group', 'descendants', 'workspace', 'scratch'];
const placed = (world, part) => {
  const [{ group, escaped }] = world.models;
  if (part === 'group') return group + 1;
  if (part === 'descendants') return escaped;
  return world.runsProcess(900_000_070, { cwd: (part === 'workspace' ? world.workspaces : world.scratches)[0] });
};

// The defects: one failed read of a part counted as a sign at once, whatever way it failed; and one
// settled while a process of the dispatch was alive, or by a read of another's group or directory; and a
// group with a process older than its recorded leader left running with nothing said.
// proves R-STATE-42, R-STATE-44, R-STATE-56
test('a read of one part that fails as a dispatch ends is settled by a later read that shows none of its processes alive', { timeout: 120_000 }, async (t) => {
  for (const part of PARTS) for (const [way, answer] of Object.entries(WAYS)) await t.test(`L2: ${part}, which ${way}`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    world.fail(part, answer, 1);
    world.finish();
    await settlesClean(world);
    assert.equal(world.reads.filter(({ failed }) => failed).length, 1, 'the premise: one read failed');
    for (const pid of [world.models[0].group + 1, world.models[0].escaped]) assert.ok(world.isEnded(pid), `process ${pid} was left running`);
  });
  for (const [id, ends] of [['L3', true], ['L5', false]]) for (const part of PARTS) await t.test(`${id}: ${part}, whose process a read showed alive and which ${ends ? 'then ended' : 'a later read shows alive'}`, async (t) => {
    const world = failedReadWorld(t);
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const pid = placed(world, part);
    const { shown, passes } = failsOnceShown(world, part, () => {
      world.table.get(pid).outlives = false;
      if (ends) world.table.delete(pid);
    });
    world.table.get(pid).outlives = true;
    world.finish();
    await settlesClean(world);
    assert.deepEqual([shown(), passes() > 0], [true, true], 'the premise: the ending showed the process, and a later read was made');
    assert.ok(world.isEnded(pid), 'the process was left running');
    if (!ends) assert.ok(world.signals.some(({ target, name }) => Math.abs(target) === (part === 'group' ? world.models[0].group : pid) && name === 'SIGKILL'), 'Rigger did not end it');
  });
  await t.test('L5: workspace, whose process the ending listed, and which has left the directory since', async (t) => {
    const world = failedReadWorld(t);
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const pid = placed(world, 'workspace');
    const { shown } = failsOnceShown(world, 'workspace', () => { world.table.get(pid).cwd = '/'; });
    world.finish();
    await world.runsUntil(() => world.passes() > 3, 'no later read was made');
    assert.equal(shown(), true, 'the premise: the ending listed the process');
    assert.deepEqual([world.ended, world.standing()], [0, []], 'the failure settled, or stood, with the process alive');
    world.table.delete(pid);
    await settlesClean(world);
  });
  for (const [blank, stdout, status] of [['no line, with status 0', '', 0], ['no line, with status 1', '', 1], ['one blank line', '\n', 0]]) await t.test(`L5: workspace, whose process has left the directory since, where the whole table then prints ${blank}`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const pid = placed(world, 'workspace');
    const { shown } = failsOnceShown(world, 'workspace', () => { world.table.get(pid).cwd = '/'; });
    world.fail('standing', { status, stdout, stderr: '' });
    world.finish();
    await world.settled();
    assert.deepEqual([shown(), world.isEnded(pid)], [true, false], 'the premise: the ending listed the process, which is alive');
    assert.ok(world.recorded().includes(`process ${pid}`), 'the process runs on, and no sign names it');
  });
  for (const part of ['whole', 'group']) await t.test(`L5: ${part}, read again by the ending itself, with a process it listed that has left the directory since`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const pid = placed(world, 'workspace');
    let listings = 0;
    world.onRead = ({ part: read }) => { if (read === 'workspace' && (listings += 1) === 2) world.table.get(pid).cwd = '/'; };
    world.fail(part, undefined, 1);
    world.finish();
    await world.runsUntil(() => world.ended === 1 || world.passes() > 3, 'no later read was made');
    assert.deepEqual([world.isEnded(pid), world.ended, world.standing()], [false, 0, []], 'the failure settled, or stood, with the process alive');
    world.table.delete(pid);
    await settlesClean(world);
  });
  for (const part of ['group', 'workspace', 'scratch']) await t.test(`L4: ${part}, whose ${part === 'group' ? 'id' : 'path'} is another's by the later read`, async (t) => {
    const world = failedReadWorld(t);
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const [{ group }] = world.models;
    const theirs = 900_000_080;
    let from;
    failsOnceShown(world, part, () => {
      if (from !== undefined) return;
      from = world.signals.length;
      if (part === 'group') {
        world.table.delete(group + 1);
        for (const pid of [group, theirs]) world.runsProcess(pid, { group, started: 'Thu Oct 29 13:00:00 2026' });
        return;
      }
      const [place] = part === 'workspace' ? world.workspaces : world.scratches;
      renameSync(place, `${place}-gone`);
      mkdirSync(place);
      world.runsProcess(theirs, { cwd: place });
    }, 1);
    world.finish();
    await settlesClean(world);
    assert.equal(typeof from, 'number', 'the premise: a later read was made');
    assert.deepEqual(world.signals.slice(from).filter(({ target }) => [theirs, ...(part === 'group' ? [group, -group] : [])].includes(target)), [], 'a process that is not the dispatch\'s was signalled');
    assert.equal(world.table.get(theirs).state, 'S');
  });
  for (const leads of [true, false]) await t.test(`L4: group, where a process of it reads as started before the recorded leader by the later read, its leader ${leads ? 'alive' : 'gone'}`, async (t) => {
    const world = failedReadWorld(t);
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const [{ group }] = world.models;
    const listed = [...(leads ? [group] : []), group + 70, group + 71];
    let from;
    failsOnceShown(world, 'group', () => {
      if (from !== undefined) return;
      from = world.signals.length;
      world.table.delete(group + 1);
      for (const pid of listed) world.runsProcess(pid, { group, started: pid === group + 71 ? 'Thu Oct 29 13:00:00 2026' : 'Thu Oct 29 11:59:59 2026' });
    }, 1);
    world.finish();
    await world.runsUntil(() => from !== undefined && world.passes() > 3, 'no later read was made');
    assert.equal(world.ended, 0, 'the failure settled');
    await world.settled();
    assert.deepEqual(world.signals.slice(from).filter(({ target }) => [-group, ...listed].includes(target)), [], 'a process of the group was signalled');
    assert.deepEqual(readGroups(world.state).flatMap(({ unended = [] }) => unended.map(({ pid }) => pid)).sort((a, b) => a - b), listed, 'a process the read listed is no sign, by its number');
    assert.ok(readGroups(world.state).some(({ unread = [] }) => unread.length > 0), 'the failure does not stand beside the signs');
  });
  for (const [when, part] of [['the ending', 'whole'], ['the ending', 'workspace'], ['a later pass', 'whole'], ['a later pass', 'workspace'], ['a later pass', 'group']]) await t.test(`L4: ${part}, with the group shown empty by the census of ${when}, and its id another's at the next read`, async (t) => {
    const world = failedReadWorld(t);
    const seen = await emptiedByCensus(world, when, part);
    await world.settled();
    assert.deepEqual(readGroups(world.state), [], 'the failure did not settle');
    assert.equal(typeof seen.taken, 'number', 'the premise: the group was shown empty, and its id taken');
    assert.deepEqual([world.signals.slice(seen.taken).filter(({ target }) => [-seen.group, seen.theirs].includes(target)), world.isEnded(seen.theirs)], [[], false], 'another program was signalled');
  });
});

/**
 * Dispatch d-0 of `world` ending with the first read of `part` failing, its last group member gone as the census lists the
 * group, in the ending or a later pass as `when` says. Once that listing and signal 0 have both shown the group empty,
 * a program whose leader has ended takes its id as the next read of the group or a directory begins.
 */
async function emptiedByCensus(world, when, part) {
  const [{ group }] = world.models;
  const { signal } = world.host;
  const seen = { group, theirs: group + 70, empty: false, taken: undefined };
  let pass = false;
  let gone = false;
  world.host.signal = (target, name) => {
    try { return signal(target, name); } catch (error) {
      if (gone && target === -group && name === 0 && error.code === 'ESRCH') seen.empty = true;
      throw error;
    }
  };
  await world.start();
  if (when === 'a later pass') world.table.get(group + 1).outlives = true;
  await world.advance(1000);
  world.fail(part, undefined, 1);
  world.onRead = ({ part: read }) => {
    if (read === 'starts') pass = true;
    if (seen.empty && seen.taken === undefined && ['starts', 'workspace'].includes(read)) {
      seen.taken = world.signals.length;
      seen.reads = world.reads.length;
      world.runsProcess(seen.theirs, { group, started: LATER });
    }
    if (read === 'group' && (when === 'the ending' || pass) && !gone) {
      gone = true;
      world.table.delete(group + 1);
    }
  };
  world.finish();
  return seen;
}

/**
 * Has each read of `part` from its `nth` fail until a pass, which begins with the group's start
 * times, and then calls `then`. Answers whether the first had been made, and how many passes have begun.
 */
function failsOnceShown(world, part, then, nth = 2) {
  let made = 0;
  let passes = 0;
  world.onRead = ({ part: read }) => {
    if (read === part && (made += 1) === nth && passes === 0) world.fail(part);
    if (read === 'starts' && (passes += 1) >= 1) { world.heal(part); then(); then = () => {}; }
  };
  return { shown: () => made > 0, passes: () => passes };
}

// The defect: a good read of the rest of the dispatch settling a part no read has shown, whose process then runs on.
// Part of R-STATE-41, which #2106 completes.
// proves R-STATE-44
test('a part whose reads keep failing is not settled by good reads of the group, and stands with its process alive', { timeout: 60_000 }, async (t) => {
  for (const part of ['workspace', 'scratch', 'descendants']) await t.test(part, async (t) => {
    const world = failedReadWorld(t);
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const pid = placed(world, part);
    world.fail(part);
    world.finish();
    await world.runsUntil(() => firstFailed(world) !== undefined, 'no read failed');
    const at = firstFailed(world);
    await world.runsUntil(() => world.clock.elapsed() >= at + BOUND - 200, 'the wait did not go on');
    assert.ok(world.reads.slice(world.reads.findIndex(({ failed }) => failed)).some(({ part: read, failed }) => ['group', 'starts'].includes(read) && !failed), "the premise: the group's reads succeed");
    assert.equal(world.isEnded(pid), false, 'the premise: a process is alive there');
    assert.deepEqual([world.ended, world.standing()], [0, []], 'the failure settled, or stood early');
    await world.advance(at + BOUND - world.clock.elapsed());
    assert.ok(world.standing().length > 0, 'it did not stand');
    await world.settled();
    assert.deepEqual(world.recorded(), part === 'descendants' ? ['dispatch d-0', `process ${pid}`] : [`directory ${(part === 'workspace' ? world.workspaces : world.scratches)[0]}`]);
  });
});

// The defect: a process known not to have ended, held back with the failed read beside it.
// Part of R-STATE-41, which #2106 completes.
test('a process past the bound on its kill, or that Rigger may not signal, is a sign at once beside a pending failure', { timeout: 60_000 }, async (t) => {
  for (const how of ['outlives', 'refuses']) await t.test(how, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const [{ escaped }] = world.models;
    world.table.get(escaped)[how] = true;
    world.fail('workspace');
    world.finish();
    const named = () => world.named('survivor.unended').some(({ pid }) => pid === escaped);
    await world.runsUntil(() => world.standing().length > 0, 'no sign stood');
    assert.deepEqual(world.standing(), [`process ${escaped}`]);
    const since = world.clock.elapsed();
    assert.ok(since < (firstFailed(world) ?? since) + 11_000, `the sign stood ${since} ms in`);
    await world.runsUntil(() => named() && firstFailed(world) !== undefined, 'the ending did not go on');
    while (world.clock.elapsed() < firstFailed(world) + BOUND - 1000) {
      assert.deepEqual([world.ended, world.standing()], [0, [`process ${escaped}`]], 'the sign went, or the failure stood early');
      await world.advance(500);
    }
    await world.settled();
    assert.deepEqual(world.recorded(), [`directory ${world.workspaces[0]}`, `process ${escaped}`]);
  });
  for (const shows of ['the ending', 'a later read']) await t.test(`refuses, found in a directory by ${shows}, with the read of its start time failing`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const pid = 900_000_070;
    const placedNow = () => { if (!world.table.has(pid)) world.runsProcess(pid, { cwd: world.workspaces[0], refuses: true }); };
    if (shows === 'the ending') placedNow();
    world.fail('workspace', undefined, 1);
    world.onRead = ({ part, args }) => {
      if (part === 'starts') placedNow();
      if (part === 'descendants' && args[1] === String(pid)) world.fail(part, undefined, 1);
    };
    world.finish();
    await world.runsUntil(() => world.passes() >= 3, 'no later read was made');
    assert.ok(world.signals.some(({ target, name }) => target === pid && name === 'SIGSTOP'), 'the premise: the stop was refused');
    assert.ok(world.reads.some(({ part, failed, args }) => part === 'descendants' && failed && args[1] === String(pid)), 'the premise: the read of its start time failed');
    assert.ok(world.standing().includes(`process ${pid}`), 'the process Rigger may not signal is no sign');
    await world.start({ card: 7 });
    assert.equal(entryOf(world, 'd-1'), undefined, 'a dispatch started beside it');
  });
  for (const shows of ['the ending', 'a later read']) await t.test(`refuses, found in a directory by ${shows}, as the read of its start time hangs`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const pid = 900_000_070;
    const placedNow = () => { if (!world.table.has(pid)) world.runsProcess(pid, { cwd: world.workspaces[0], refuses: true }); };
    if (shows === 'the ending') placedNow();
    world.fail('workspace', undefined, 1);
    let release;
    world.onRead = ({ part, args }) => {
      if (part === 'starts') placedNow();
      if (part === 'descendants' && args[1] === String(pid) && release === undefined) world.fail(part, { hold(done) { release = done; }, status: 0, stdout: `${pid} Thu Oct 29 12:00:00 2026\n`, stderr: '' }, 1);
    };
    world.finish();
    await world.runsUntil(() => release !== undefined, 'no read of its start time was made');
    assert.ok(world.signals.some(({ target, name }) => target === pid && name === 'SIGSTOP'), 'the premise: the stop was refused');
    assert.deepEqual([world.ended, world.standing()], [0, [`process ${pid}`]], 'the refused stop is no sign while the read is in flight');
    await world.start({ card: 7 });
    assert.equal(entryOf(world, 'd-1'), undefined, 'a dispatch started beside it');
    world.table.delete(pid);
    release();
    // The refused dispatch has settled already, so both have where two have.
    await world.runsUntil(() => world.ended === 2, 'the dispatch did not settle');
    assert.deepEqual([world.recorded(), readGroups(world.state)], [[], []], 'the dispatch left an entry');
  });
  // Once the bound on its kill has passed, a look at its state shows it alive, and L0 then reads on before the step ends: whether the group
  // is still the one recorded, or the name of the process, or in a directory of another there that Rigger may not signal.
  for (const place of ['the group', 'a directory']) for (const by of ["the command's own ending", ...ACTS.slice(0, 2)]) await t.test(`outlives its kill in ${place}, by ${by}, as the read after that look hangs`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group }] = world.models;
    // A pass ends a group with no leader only where it knows a process there, as it does the dispatch's own member.
    const pid = place === 'the group' ? group + (by === 'a pass' ? 1 : 2) : 900_000_070;
    let act;
    let from;
    let killed;
    let looked = false;
    let hung = false;
    const begins = () => {
      from = world.signals.length;
      world.runsProcess(pid, place === 'the group' ? { group, outlives: true } : { cwd: act.workspace, outlives: true });
      if (place === 'a directory') world.runsProcess(pid + 1, { cwd: act.workspace, refuses: true });
    };
    const reads = ({ part, args }) => {
      killed ??= world.signals.slice(from).find(({ target, name }) => name === 'SIGKILL' && [pid, ...(place === 'the group' ? [-group] : [])].includes(target))?.at;
      const names = args.at(-1) === 'ucomm=';
      // With its name unread, the step reads it again once the bound has passed.
      if (names && args[1] === String(pid) && !looked) world.fail(part, undefined, 1);
      if (killed === undefined || world.clock.elapsed() < killed + 10_000 || hung) return;
      if (args.at(-1) === 'pid=,stat=') looked = true;
      else if (looked && (place === 'the group' || names)) { hung = true; world.fail(part, HANGS, 1); }
    };
    if (by.startsWith('the command')) {
      await world.start();
      await world.advance(1000);
      act = { over: false, workspace: world.workspaces[0], go() { begins(); world.onRead = reads; world.finish(); world.settled().then(() => { act.over = true; }); } };
    } else act = await acts(world, by, { begins, reads });
    act.go();
    await world.runsUntil(() => hung || act.over, 'the act did not go on');
    await world.advance(2000);
    assert.equal(act.over, false, 'the premise: the read is in flight');
    assert.ok(world.standing().includes(`process ${pid}`), 'the process is no sign while the read is in flight');
    await world.start({ id: 'd-new', card: 7 });
    assert.equal(entryOf(world, 'd-new'), undefined, 'a dispatch started beside it');
    world.table.delete(pid);
    await world.runsUntil(() => act.over, 'the act did not end');
  });
  await t.test("refuses, found in a directory by the card's group ending, as the read of its start time hangs", async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const pid = 900_000_070;
    let hung = false;
    const act = await acts(world, ACTS[1], {
      begins() { world.runsProcess(pid, { cwd: act.workspace, refuses: true }); },
      reads({ part, args }) { if (part === 'descendants' && args[1] === String(pid) && !hung) { hung = true; world.fail(part, HANGS, 1); } },
    });
    act.go();
    await world.runsUntil(() => hung, 'no read of its start time was made');
    await world.advance(2000);
    assert.equal(act.over, false, 'the premise: the read is in flight');
    assert.ok(world.standing().includes(`process ${pid}`), 'the refused stop is no sign while the read is in flight');
    await world.start({ id: 'd-new', card: 7 });
    assert.equal(entryOf(world, 'd-new'), undefined, 'a dispatch started beside it');
    await world.runsUntil(() => act.over, 'the act did not end');
  });
});

// The defect: a later read taking two rows of the table joined by a Unicode separator for one process, and the second for gone.
// Part of R-STATE-44, whose own test is above.
test('a later whole-table read that prints two processes on one line shows neither gone', { timeout: 30_000 }, async (t) => {
  for (const [label, mark] of [['U+2028', '\u2028'], ['U+2029', '\u2029']]) await t.test(label, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const [{ escaped }] = world.models;
    world.table.get(escaped).outlives = true;
    world.fail('workspace');
    const row = (pid) => `${String(pid).padStart(5)} S Thu Oct 29 12:00:00 2026`;
    world.fail('standing', { status: 0, stdout: `${row(1)}${mark}${row(escaped)}\n`, stderr: '' });
    world.finish();
    await world.runsUntil(() => world.reads.filter(({ part, blocking }) => part === 'standing' && !blocking).length > 2, 'no pass read the table');
    assert.ok(!world.isEnded(escaped), 'the premise: the process is alive');
    assert.deepEqual([world.ended, world.standing()], [0, [`process ${escaped}`]], 'the process was taken for gone');
    world.table.get(escaped).outlives = false;
    world.healAll();
    await world.settled();
    assert.deepEqual([world.isEnded(escaped), readGroups(world.state)], [true, []]);
  });
});

/** Runs `world` to the time `at`, asserting before it that no sign stands. */
async function unstandingUntil(world, at) {
  while (world.clock.elapsed() < at) {
    await world.settles();
    assert.deepEqual(world.standing(), [], `a sign stood ${world.clock.elapsed()} ms in`);
    await world.advance(Math.min(100, at - world.clock.elapsed()));
  }
}

// The defects: a failure that stands before 55 s or after 60, that waits on a timer or a read in
// flight, or before any later read ended; and reads that go on once it stands.
// proves R-STATE-42, R-STATE-43
test('a failure no read settles stands 55 s after the first failed read began, once a later read has ended', { timeout: 120_000 }, async (t) => {
  for (const { id, count = 1, running, returnsAt, inFlight, answer, sets = 0 } of [
    { id: 'the command runs throughout', running: true },
    { id: 'the command has returned' },
    { id: 'the command runs throughout, and the clock is set back an hour', running: true, sets: -HOUR },
    { id: 'the command runs throughout, and the clock is set on an hour', running: true, sets: HOUR },
    { id: 'the command has returned, and the clock is set back an hour', sets: -HOUR },
    { id: 'the command has returned, and the clock is set on an hour', sets: HOUR },
    { id: 'the command returns between', running: true, returnsAt: 20_000 },
    { id: 'a second later read is in flight at 55 s', inFlight: true },
    { id: 'the command runs throughout, and a later read is in flight at 55 s', running: true, inFlight: true },
    { id: 'three dispatches wait, each read running to its deadline', count: 3, answer: HANGS },
  ]) await t.test(id, async (t) => {
    const world = failedReadWorld(t, { count });
    for (let at = 0; at < count; at += 1) await world.start();
    await world.advance(1000);
    for (const part of ['whole', 'standing', ...PARTS]) world.fail(part, answer);
    const commandsEnd = () => { for (let at = 0; at < count; at += 1) world.finish(at); };
    if (running) await world.advance(1000);
    else commandsEnd();
    await world.settles();
    const at = firstFailed(world);
    assert.equal(at, world.clock.elapsed(), 'the premise: the first read has failed or is in flight');
    world.setsClock(sets);
    if (returnsAt !== undefined) { await unstandingUntil(world, at + returnsAt); commandsEnd(); }
    if (inFlight) { await unstandingUntil(world, at + 52_000); for (const part of ['whole', 'standing', ...PARTS]) world.fail(part, HANGS); }
    await unstandingUntil(world, at + BOUND - 1);
    if (inFlight) assert.ok(world.reads.at(-1).at > at + 52_000 - 1, 'the premise: a later read is in flight');
    await world.advance(1);
    const ids = Array.from({ length: count }, (_, each) => `dispatch d-${each}`);
    if (running && returnsAt === undefined) assert.deepEqual(world.recorded(), ids, 'the record does not name the failure as it stands');
    for (const each of ids) assert.ok(world.standing().includes(each), `${each} does not stand at 55 s`);
    const later = world.reads.filter(({ at: began }) => began > at && began + (answer === HANGS ? 5000 : 0) <= at + BOUND);
    assert.ok(later.length > 0, 'no later read ended before it stood');
    if (running && returnsAt === undefined) return;
    await world.settled();
    assert.deepEqual(readsAfter(world, at + BOUND), [], 'a read began once the failure stood');
    for (const each of ids) assert.ok(world.recorded().includes(each));
  });
  for (const failures of [1, 2]) await t.test(`the command runs on, and each whole-table read after ${failures === 1 ? 'the first' : 'two'} that failed lists no process, which no whole table does`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.advance(1000);
    world.fail('whole', undefined, failures);
    await world.advance(1000);
    await world.settles();
    const at = firstFailed(world);
    if (failures === 2) await world.advance(1000);
    world.fail('whole', { status: 1, stdout: '', stderr: '' });
    await world.runsUntil(() => world.clock.elapsed() >= at + BOUND, 'the time did not pass');
    assert.ok(world.reads.filter(({ part, at: began }) => part === 'whole' && began > at).length > 50, 'the premise: the later reads went on');
    assert.deepEqual([world.standing(), world.recorded()], [['dispatch d-0'], ['dispatch d-0']]);
    await world.start({ card: 7 });
    assert.equal(entryOf(world, 'd-1'), undefined, 'a dispatch started beside it');
  });
  // Each read here is the last before L0 reads the name of a process that no earlier read could name.
  for (const [read, held] of [['the whole table', 'standing'], ['the group its kill did not end', 'starts']]) await t.test(`a read of ${read} that began before it stands ends after it, and no read of a name follows`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const [{ group }] = world.models;
    const pid = world.runsProcess(group + 1, held === 'standing' ? { group: 900_000_070, cwd: world.workspaces[0], refuses: true } : { group, outlives: true });
    let release;
    let stands = Infinity;
    world.onRead = ({ part, args }) => {
      if (release !== undefined) return;
      if (['ucomm=', 'pid=,command='].includes(args.at(-1))) world.fail('other', undefined, 1);
      stands = (firstFailed(world) ?? Infinity) + BOUND;
      const { part: before, at } = world.reads.at(-1);
      // L0 confirms the group a last time at once after the read that found the member alive past the bound on its kill.
      if (part !== held || world.clock.elapsed() < stands - 4000 || (held === 'starts' && (before !== 'group' || at !== world.clock.elapsed()))) return;
      world.fail(part, { hold(done) { release = done; }, status: 0, stdout: `${pid} S Thu Oct 29 12:00:00 2026\n`, stderr: '' }, 1);
    };
    world.fail('scratch');
    world.finish();
    await world.runsUntil(() => release !== undefined, 'no read was held');
    await world.advance(stands + 1 - world.clock.elapsed());
    release();
    await world.settled();
    assert.equal(world.isEnded(pid), false, 'the premise: the process runs on');
    assert.deepEqual(readsAfter(world, stands).map(({ args }) => args.at(-1)), [], 'a read began once the failure stood');
  });
  for (const part of ['starts', 'group', 'descendants', 'workspace', 'scratch', 'other', 'standing']) await t.test(`a read of ${part} that began before it stands ends after it, and no read follows`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const [{ group }] = world.models;
    world.keepsGroup(group);
    let pid = 900_000_070;
    const [cwd] = part === 'scratch' ? world.scratches : world.workspaces;
    world.fail(part === 'scratch' ? 'workspace' : 'scratch');
    world.finish();
    let release;
    let stands = Infinity;
    let between = true;
    const answers = {
      starts: () => `${group + 1} S Thu Oct 29 12:00:00 2026\n`, group: () => `${group + 1} S\n`, descendants: () => `${pid} Thu Oct 29 12:00:00 2026\n`, other: () => `${pid} T\n`,
      standing: () => `${pid} S Thu Oct 29 12:00:00 2026\n`, workspace: () => `p${pid}\nu${world.host.uid()}\nn${cwd}\n`, scratch: () => `p${pid}\nu${world.host.uid()}\nn${cwd}\n`,
    };
    world.onRead = ({ part: read }) => {
      // Each pass finds a member of the group and a process of its own in the directory, so it has every read to make.
      if (read === 'scratch') between = true;
      if (read === 'starts' && between) {
        between = false;
        world.table.delete(pid);
        world.runsProcess(group + 1, { group });
        pid = world.runsProcess(pid + 1, { cwd, refuses: part === 'standing' });
      }
      if (firstFailed(world) === undefined || release !== undefined) return;
      stands = firstFailed(world) + BOUND;
      if (read === part && world.clock.elapsed() >= stands - 4000) world.fail(part, { hold(done) { release = done; }, status: 0, stdout: answers[part](), stderr: '' }, 1);
    };
    await world.runsUntil(() => release !== undefined, 'no read was held');
    assert.ok(world.clock.elapsed() < stands && world.clock.elapsed() + 5000 > stands, 'the premise: the read is in flight as the failure stands');
    await world.advance(stands + 1 - world.clock.elapsed());
    release();
    await world.settled();
    assert.deepEqual(readsAfter(world, stands).map(({ args }) => args.at(-1)), [], 'a read began once the failure stood');
  });
});

// The defects: L0's wait for the tracker's next read, or its limit on one read, as long as the clock was set back.
// Part of R-STATE-43, whose own test is above.
test("a failure stands in time, and its dispatch settles, wherever in the dispatch's reads the host's clock is set back or on", { timeout: 240_000 }, async (t) => {
  for (const running of [true, false]) for (const sets of [-HOUR, HOUR]) for (const reads of ['hang', 'answer 4 s late']) await t.test(`the command ${running ? 'runs' : 'has returned'}, the clock is set ${sets < 0 ? 'back' : 'on'}, and later reads ${reads}`, async (t) => {
    // By the 40th read two passes have each made every read of theirs.
    for (let at = 1; at <= (running ? 6 : 40); at += 1) {
      const world = failedReadWorld(t);
      const [{ group }] = world.models;
      const { execFile } = world.host;
      let [seen, set] = [0, undefined];
      world.host.execFile = (tool, args, options, done) => {
        const late = set !== undefined && reads !== 'hang';
        return execFile(tool, args, options, late ? (...answer) => world.clock.schedule(() => done(...answer), 4000) : done);
      };
      await world.start();
      await world.advance(1000);
      // Each pass finds these and ends them, so that one step makes several reads.
      const again = () => {
        for (const [pid, row] of [[group + 1, { group }], [900_000_070, { cwd: world.workspaces[0] }], [900_000_071, { cwd: world.scratches[0] }]]) if (!world.table.has(pid)) world.runsProcess(pid, row);
      };
      if (!running) { again(); world.keepsGroup(group); }
      world.fail(running ? 'whole' : 'workspace', undefined, running ? 1 : undefined);
      world.onRead = ({ part }) => {
        if (set !== undefined) return;
        if (!running && ['starts', 'descendants'].includes(part)) again();
        if (firstFailed(world) === undefined || (seen += 1) !== at) return;
        set = world.clock.elapsed();
        world.setsClock(sets);
        if (reads === 'hang') for (const each of ['whole', 'standing', ...PARTS, 'other']) world.fail(each, HANGS);
        else if (running) world.fail('whole', undefined, 1);
      };
      if (!running) world.finish();
      await world.runsUntil(() => set !== undefined, 'the clock was not set', 250);
      // While a command runs, a read that answers settles the failure before it, so from the second read on the failure begins as the clock is set.
      const from = running && at > 1 ? set : firstFailed(world);
      let stood;
      for (let steps = 0; steps < 300 && (stood === undefined || (!running && world.ended === 0)); steps += 1) {
        if (stood === undefined && world.standing().length > 0) stood = world.clock.elapsed();
        await world.advance(250);
      }
      const where = `the clock set at read ${at}`;
      if (running && reads !== 'hang') {
        assert.ok(world.reads.some((read) => read.part === 'whole' && read.at > from + 50_000), `${where}: the reads did not go on`);
        assert.deepEqual([stood, readGroups(world.state)[0].unread], [undefined, undefined], `${where}: an answer settled nothing`);
      } else assert.ok(stood >= from + BOUND && stood <= from + 60_000, `${where}: it stood after ${stood - from} ms`);
      if (!running) assert.equal(world.ended, 1, `${where}: the dispatch had not settled ${world.clock.elapsed() - from} ms after the failed read`);
    }
  });
});

// The defect: a settled failure whose time still counts for the next.
// Part of R-STATE-43, whose own test is above.
test('a read that fails after a failure was settled has 55 s of its own', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  await world.start();
  await world.advance(500);
  world.fail('whole', undefined, 1);
  await world.advance(500);
  const first = firstFailed(world);
  await world.runsUntil(() => world.clock.elapsed() >= first + 299_500, 'the command did not run on', 500);
  world.fail('whole');
  await world.runsUntil(() => world.reads.filter(({ failed }) => failed).length === 2, 'no read failed again');
  const again = world.reads.findLast(({ failed }) => failed).at;
  assert.ok(again >= first + 299_500);
  await unstandingUntil(world, again + BOUND - 1);
  await world.advance(1);
  assert.deepEqual(world.standing(), ['dispatch d-0']);
});

// The defects: a stop that leaves the failure its 55 s; and one that stands with no later read ended.
// proves R-STATE-43
test('the failure of a stopped dispatch stands 30 s after the stop, and never before a later read has ended', { timeout: 60_000 }, async (t) => {
  for (const [id, stopAfter] of [['stopped before its command returned', undefined], ['stopped as it waits', 10_000]]) await t.test(id, async (t) => {
    const world = failedReadWorld(t);
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.advance(1000);
    for (const part of ['whole', 'standing', ...PARTS]) world.fail(part);
    if (stopAfter !== undefined) { world.finish(); await unstandingUntil(world, world.clock.elapsed() + stopAfter); }
    stop.abort();
    const stopped = world.clock.elapsed();
    await unstandingUntil(world, stopped + STOPPED - 1);
    await world.advance(1);
    await world.settles();
    assert.ok(world.standing().length > 0, 'no failure stands 30 s after the stop');
  });
  await t.test('its first failed read begins just before that bound', async (t) => {
    const world = failedReadWorld(t);
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.advance(1000);
    // Each process ends 9 s after its first kill, inside the bound on one, so waiting on them in turn carries the ending to the stop's.
    const [{ group, escaped }] = world.models;
    const slow = [escaped, group + 1, world.runsProcess(900_000_070, { cwd: world.workspaces[0] }), world.runsProcess(900_000_071, { cwd: world.scratches[0] })];
    for (const pid of slow) world.table.get(pid).outlives = true;
    world.finish();
    await world.settles();
    stop.abort();
    const stopped = world.clock.elapsed();
    while (world.clock.elapsed() < stopped + STOPPED - 500) {
      for (const pid of slow) {
        const killed = world.signals.find(({ target, name }) => name === 'SIGKILL' && (target === pid || (target === -group && pid === group + 1)));
        if (killed !== undefined && world.clock.elapsed() >= killed.at + 9000) world.table.delete(pid);
      }
      await world.settles();
      await world.advance(100);
    }
    assert.deepEqual([firstFailed(world), world.ended], [undefined, 0], 'the premise: the ending goes on, and no read has failed');
    for (const part of ['whole', 'standing', 'other', ...PARTS]) world.fail(part, HANGS);
    await world.runsUntil(() => firstFailed(world) !== undefined, 'no read failed');
    const at = firstFailed(world);
    assert.ok(at < stopped + STOPPED && at + 5000 > stopped + STOPPED, `the premise: the read began ${at - stopped} ms after the stop`);
    await unstandingUntil(world, at + 5000);
    await world.runsUntil(() => world.standing().length > 0, 'the failure never stood');
    const later = world.reads.slice(world.reads.findIndex(({ failed }) => failed) + 1).filter(({ blocking }) => !blocking);
    assert.ok(later.some(({ at: began, failed }) => began + (failed ? 5000 : 0) <= world.clock.elapsed()), 'it stood before a later read had ended');
    assert.ok(world.clock.elapsed() <= at + 60_000);
  });
});

// The defects: a pass that reads or signals a group's id, or a directory's path, once shown empty or another's.
// Part of R-STATE-44, whose own test is above.
test('a group a read shows empty once its command returned is never read or signalled again, by a pass or a start', { timeout: 60_000 }, async (t) => {
  const reaches = (world) => [...world.reads.filter(({ args }) => args.includes('-g')), ...world.signals.filter(({ target }) => target === -world.models[0].group)].length;
  for (const [id, kills] of [['after a kill', true], ['with nothing left to kill', false]]) await t.test(id, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const { group } = world.models[0];
    if (!kills) world.table.delete(group + 1);
    world.onEvent = ({ event }) => { if (event === 'survivor.killed') world.table.delete(group + 1); };
    world.fail('workspace');
    // The kill's zombie is reaped before a pass reads its group.
    world.onRead = ({ part }) => { if (part === 'starts') world.table.delete(group + 1); };
    world.finish();
    await world.runsUntil(() => readGroups(world.state)[0]?.vacated === true, 'no read showed the group empty');
    // The system gives the id to another group.
    world.runsProcess(group, { group, started: 'Thu Oct 29 13:00:00 2026' });
    const before = reaches(world);
    const passes = world.reads.filter(({ part }) => part === 'workspace').length;
    await world.settled();
    assert.ok(world.reads.filter(({ part }) => part === 'workspace').length > passes + 5, 'the premise: later passes were made');
    await killRecordedGroups({ directory: world.state, sink: world.sink, host: world.host }).catch(() => {});
    assert.equal(reaches(world), before);
    assert.equal(world.table.get(group).state, 'S');
  });
  for (const when of ['the ending', 'a later pass']) await t.test(`by the census of ${when}`, async (t) => {
    const world = failedReadWorld(t);
    const seen = await emptiedByCensus(world, when, 'workspace');
    world.fail('workspace');
    await world.runsUntil(() => seen.taken !== undefined, 'no read showed the group empty');
    await world.settled();
    await killRecordedGroups({ directory: world.state, sink: world.sink, host: world.host }).catch(() => {});
    assert.ok(world.reads.slice(seen.reads).filter(({ part }) => part === 'workspace').length > 5, 'the premise: later passes were made');
    // The read that began as the id was taken had not been told of the group.
    assert.deepEqual(world.reads.slice(seen.reads + 1).filter(({ args }) => args.includes('-g')).map(({ args }) => args.at(-1)), [], 'the group was read again');
    assert.deepEqual([world.signals.slice(seen.taken).filter(({ target }) => target === -seen.group), world.isEnded(seen.theirs)], [[], false], 'another program was signalled');
  });
  for (const theirs of ['a live leader', 'no live leader']) await t.test(`by signal 0 alone, its id then a group's with ${theirs}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    await world.start();
    await world.advance(1000);
    world.fail('workspace', undefined, 1);
    let from;
    let other;
    world.onRead = ({ part }) => {
      if (part !== 'workspace' || world.passes() < 0 || other !== undefined) return;
      from = world.signals.length;
      other = world.runsProcess(theirs === 'a live leader' ? group : group + 70, { group, started: LATER });
    };
    world.finish();
    await world.settled();
    assert.notEqual(other, undefined, 'the premise: a pass was made');
    assert.deepEqual(world.signals.slice(from).filter(({ target }) => [-group, other].includes(target)), [], 'another program was signalled');
    assert.deepEqual([world.isEnded(other), world.recorded()], [false, []]);
  });
  for (const ends of ['the read of the group having failed until it stood', 'the read of the descendants having failed until it stood', 'Rigger having exited during a pass']) await t.test(`by signal 0 alone, its id another's at the next start, ${ends}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    await world.start();
    await world.advance(1000);
    const exits = ends.startsWith('Rigger');
    for (const part of ['workspace', ...(exits ? ['group', 'starts'] : [ends.includes('group') ? 'group' : 'descendants'])]) world.fail(part);
    world.finish();
    if (exits) await world.runsUntil(() => world.passes() >= 2, 'no pass was made');
    else await world.settled();
    if (exits) exitCleanup();
    world.healAll();
    assert.equal(readGroups(world.state).length, 1, 'the premise: the entry stays');
    const other = world.runsProcess(group + 70, { group, started: LATER });
    await nextStart(world);
    assert.equal(world.isEnded(other), false, 'another program was ended');
  });
  await t.test('but one that lists no process while signal 0 still answers does not show it so', async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const { group } = world.models[0];
    world.table.get(group + 1).outlives = true;
    world.fail('workspace');
    world.finish();
    await world.runsUntil(() => world.reads.some(({ part }) => part === 'starts'), 'no pass began');
    world.fail('group', { status: 1, stdout: '', stderr: '' });
    await world.runsUntil(() => world.clock.elapsed() >= 25_000, 'the time did not pass');
    world.table.get(group + 1).outlives = false;
    assert.notEqual(readGroups(world.state)[0].vacated, true);
    world.heal('group');
    const before = reaches(world);
    await world.runsUntil(() => world.isEnded(group + 1), 'no later pass ended the process');
    assert.ok(reaches(world) > before);
  });
});

// The defects: a descendant lost for having left its group between the failed read and the good one;
// and a failed read whose event the settlement takes back.
// Part of R-STATE-44, whose own test is above.
test('a descendant that left its group is ended where a read showed it, and the event of the failed read stays', { timeout: 30_000 }, async (t) => {
  for (const id of ['E1', 'E2', 'E3']) await t.test(id, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const pid = 900_000_070;
    if (id !== 'E1') world.fail('whole');
    world.runsProcess(pid, { parent: world.models[0].group + 1, ...(id === 'E2' ? { cwd: world.workspaces[0] } : {}) });
    if (id === 'E1') {
      await world.advance(1000);
      world.table.get(pid).parent = 1;
      world.fail('whole');
    }
    world.finish();
    await settlesClean(world);
    assert.equal(world.isEnded(pid), id !== 'E3');
    assert.equal(world.named('descendants.unread').length, 1);
  });
});

// The defect: a recorded descendant taken as ended because it left a directory a pass had listed it in, so no pass ends it.
// Part of R-STATE-44, whose own test is above.
test('a recorded descendant that leaves a directory between two listings of a pass is ended by a later one', { timeout: 30_000 }, async (t) => {
  for (const place of ['workspaces', 'scratches']) await t.test(place, async (t) => {
    const world = failedReadWorld(t);
    world.keeps = true;
    await world.start();
    await world.advance(1000);
    const [{ escaped }] = world.models;
    world.fail('descendants', undefined, 2);
    let left = false;
    world.onRead = ({ part, args }) => {
      const row = world.table.get(escaped);
      if (left || row === undefined) return;
      if (part === 'starts') row.cwd = world[place][0];
      if (row.state !== 'T' || !args.includes('-p') || !args.some((each) => /^-F/.test(each))) return;
      left = true;
      row.cwd = '/';
    };
    world.finish();
    await settlesClean(world);
    assert.equal(left, true, 'the premise: it left between two listings');
    assert.ok(world.isEnded(escaped), 'the descendant was left running');
  });
});

// The defect: a group ending that takes a process leaving the directory it is listed in for a directory it could not read.
// Part of R-STATE-44, whose own test is above.
test('a process that leaves a directory between two listings of a group ending leaves that directory read', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  await world.start();
  await world.advance(1000);
  const [{ group }] = world.models;
  // The dispatch has settled with its group a sign, so the ending finds an entry nothing holds.
  world.table.get(group + 1).outlives = true;
  world.finish();
  await world.settled();
  const [entry] = readGroups(world.state);
  writeGroups(world.state, [{ ...entry, settled: false, unended: undefined }]);
  world.table.get(group + 1).outlives = false;
  const pid = world.runsProcess(900_000_070, { cwd: world.workspaces[0] });
  world.onRead = ({ args }) => { if (world.table.get(pid).state === 'T' && args.includes('-p') && args.some((each) => /^-F/.test(each))) world.table.get(pid).cwd = '/'; };
  const before = world.events.length;
  const ending = groupEnding(world);
  await world.runsUntil(() => ending.settled, 'the group ending did not settle');
  assert.equal(world.table.get(pid).cwd, '/', 'the premise: it left between two listings');
  assert.deepEqual(world.events.slice(before).filter(({ event }) => event === 'directory.unread').map(({ census }) => census), []);
  assert.equal(world.table.get(pid).state, 'S');
});

/** Moves `world` on 10 s, a step at a time, so its ending and the later reads run, and asserts that some of those failed too. */
async function pendsOn(world) {
  const until = world.clock.elapsed() + 10_000;
  await world.runsUntil(() => world.clock.elapsed() >= until, 'the time did not pass');
  assert.ok(world.reads.filter(({ failed }) => failed).length > 2, 'the premise: the reads went on failing');
}

// The defect: the wait on a failed read changing what the dispatch's caller is handed, or letting it go on early.
// Part of R-STATE-42, whose own test is above.
test('a dispatch whose failure was settled hands back the exit and output of one with no failed read, after its last read', { timeout: 30_000 }, async (t) => {
  const results = [];
  for (const fails of [false, true]) {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    if (fails) for (const part of PARTS) world.fail(part);
    world.models[0].host.spawn().stdout.write('controlled output\n');
    world.finish(0, 3);
    if (fails) {
      await pendsOn(world);
      assert.equal(world.ended, 0, 'the premise: the dispatch waits');
      for (const part of PARTS) world.heal(part);
    }
    const [{ value }] = await world.settled();
    const ended = world.named('dispatch.end');
    assert.equal(ended.length, 1);
    assert.ok(ended[0].at >= world.reads.at(-1).at);
    results.push({ ...value, stdout: String(value.stdout), stderr: String(value.stderr), end: ended[0].exit });
  }
  const [clean, waited] = results.map(({ ms, ...rest }) => rest);
  assert.deepEqual(waited, clean);
});

// The defect: a preparation that lets its dispatch go on while a read of its command's group is still pending.
// Part of R-STATE-42, whose own test is above.
test('a command that prepares a dispatch settles only once its failed read has, and the dispatch then starts', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t, { count: 2 });
  let prepared = false;
  const running = world.prepare('d-0', new AbortController().signal).then((result) => { prepared = true; return world.start({ id: 'd-0' }).then(() => result); });
  await world.settles();
  world.fail('group');
  world.keepsGroup(world.models[0].group);
  world.models[0].finish(0);
  await pendsOn(world);
  assert.equal(prepared, false, 'the preparation went on beside the failed read');
  assert.equal(readGroups(world.state)[0].dispatch, 'd-0', 'its entry went');
  assert.deepEqual(world.standing(), []);
  world.heal('group');
  await world.runsUntil(() => prepared, 'the preparation did not settle');
  assert.equal((await running).exit, 0);
  assert.ok(world.named('dispatch.start')[0].at >= world.reads.findLast(({ part, args }) => part === 'starts' && args.includes(String(world.models[0].group))).at);
  assert.deepEqual(readGroups(world.state).map(({ group }) => group), [world.models[1].group], 'the preparation left an entry, or the dispatch has none');
});

// The defect: a failure that stood as the command ran kept as a sign once the ending has settled it.
// proves R-STATE-46
test('a failure that stood while the command ran goes from the record as an ending reads every part and leaves nothing alive', { timeout: 30_000 }, async (t) => {
  for (const healed of ['before the command returned', 'as it returned']) await t.test(healed, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    world.fail('whole');
    await world.advance(1000);
    await world.runsUntil(() => world.clock.elapsed() >= 1000 + BOUND, 'the time did not pass');
    assert.deepEqual(world.recorded(), ['dispatch d-0'], 'the premise: the failure stands, in the record');
    world.heal('whole');
    if (healed.startsWith('before')) {
      await world.advance(1000);
      assert.deepEqual([world.recorded(), world.standing()], [[], []]);
    }
    world.finish();
    await world.settled();
    assert.deepEqual(readGroups(world.state), []);
  });
});

// The defects: a record that refuses a dispatch's last write leaving a settled failure a sign, or a standing one none.
// Part of R-STATE-44 and R-STATE-46, whose own tests are above.
test('where the record refuses the write that settles a dispatch, the signs that stand are those the write would have left', { timeout: 60_000 }, async (t) => {
  for (const settled of [true, false]) for (const refused of ['the settling write', 'every write since the entry was recorded']) await t.test(`W6: a failure ${settled ? 'a later read settled' : 'that stands'}, refused ${refused}`, async (t) => {
    const world = failedReadWorld(t);
    t.after(() => chmodSync(world.state, 0o700));
    const refuse = () => chmodSync(world.state, 0o500);
    await world.start();
    if (refused.startsWith('every')) refuse();
    await world.advance(1000);
    world.fail('workspace');
    world.finish();
    await world.runsUntil(() => world.passes() === 3, 'no pass was made');
    await world.settles();
    refuse();
    if (settled) world.heal('workspace');
    const before = JSON.stringify(readGroups(world.state));
    const [{ reason }] = await world.settled();
    assert.deepEqual([reason?.code, reason?.result?.exit], [RECORD_REFUSED, 0]);
    assert.equal(JSON.stringify(readGroups(world.state)), before, 'the premise: the record holds the entry as it was');
    const stands = settled ? [] : [`directory ${world.workspaces[0]}`];
    assert.deepEqual(world.standing(), stands);
    // The next start has no memory of it, and goes by the entry it finds, which it then ends.
    chmodSync(world.state, 0o700);
    world.healAll();
    await nextStart(world);
    assert.deepEqual([world.recorded(), world.standing()], [[], []]);
  });
});

// The defects: an ending of an earlier attempt that begins on a dispatch still being read, or reports its pending failure as a sign.
// Part of R-STATE-41, which #2106 completes.
test('ending an earlier attempt whose failure is pending begins only once that attempt has settled', { timeout: 60_000 }, async (t) => {
  for (const running of [false, true]) await t.test(running ? 'its command still runs, so Rigger stops it first' : 'a pass is in flight as the failure stands', async (t) => {
    const world = failedReadWorld(t);
    await world.start({ attemptId: 'first' });
    await world.advance(1000);
    const { group } = world.models[0];
    world.fail(running ? 'whole' : 'workspace');
    if (running) await world.advance(1000);
    else world.finish();
    await world.runsUntil(() => firstFailed(world) !== undefined, 'no read failed');
    const at = firstFailed(world);
    const ending = groupEnding(world, { earlier: true });
    await world.settles();
    if (running) {
      await world.runsUntil(() => world.signals.some(({ target, name }) => target === -group && name === 'SIGKILL'), 'the command was not stopped');
      await world.runsUntil(() => ending.settled, 'the ending did not settle');
      assert.equal(ending.failure, undefined, `a pending failure was reported: ${ending.failure?.message}`);
      assert.equal(world.ended, 1);
      return;
    }
    await unstandingUntil(world, at + BOUND - 2000);
    world.fail('workspace', HANGS);
    await unstandingUntil(world, at + BOUND - 1);
    assert.equal(ending.settled, false);
    await world.advance(1);
    await world.settles();
    assert.deepEqual([world.standing(), world.ended, ending.settled], [[`directory ${world.workspaces[0]}`], 0, false], 'the pass in flight was not waited for');
    const before = world.reads.length;
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    await world.runsUntil(() => ending.settled, 'the ending did not settle');
    assert.ok(world.reads.length > before, 'the ending read nothing of its own');
    assert.match(ending.failure.message, /directory/);
  });
});

// The defect: a pass that blocks the event loop, or that holds up another dispatch.
// Part of R-STATE-42, whose own test is above.
test('a pass whose read hangs lets another dispatch reach its time limit, and makes no read that blocks', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t, { count: 2 });
  world.keeps = true;
  await world.start();
  await world.start({ timeout: 13_000 });
  await world.advance(1000);
  world.table.get(world.models[0].escaped).refuses = true;
  world.fail('workspace');
  world.finish(0);
  await world.runsUntil(() => world.reads.some(({ part }) => part === 'starts'), 'no pass began');
  const blocked = world.sync.length;
  world.fail('starts', HANGS);
  world.fail('standing', HANGS);
  await world.runsUntil(() => world.clock.elapsed() >= 12_900, 'the time did not pass');
  assert.equal(world.signals.some(({ target }) => target === -world.models[1].group), false);
  assert.equal(world.sync.length, blocked, 'a pass made a read that blocks');
  await world.runsUntil(() => world.clock.elapsed() >= 14_500, 'the time did not pass');
  assert.ok(world.signals.some(({ target }) => target === -world.models[1].group), 'the other dispatch was not ended at its limit');
  assert.ok(entryOf(world, 'd-0') !== undefined && entryOf(world, 'd-0').settled !== true, 'the premise: the first dispatch still waits');
});

// The defect: an ending that takes a pass's read of the table, which shows no parent, as its own second read.
// Part of R-STATE-44, whose own test is above.
test('an ending waiting for its second whole-table read is not answered by another dispatch\'s pass, and ends a child that left its group', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t, { count: 2 });
  await world.start();
  await world.start();
  await world.advance(1000);
  world.table.get(world.models[0].escaped).refuses = true;
  world.fail('workspace');
  world.finish(0);
  await world.runsUntil(() => world.reads.some(({ part, blocking }) => part === 'standing' && !blocking), 'no pass read the table');
  const child = world.runsProcess(900_000_170, { parent: world.models[1].group + 1 });
  let release;
  world.fail('whole', { hold: (done) => { release = done; }, stderr: 'the first of the last reads failed' }, 1);
  world.finish(1);
  await world.settles();
  assert.equal(typeof release, 'function', 'the premise: its first last read is in flight');
  const before = world.reads.filter(({ part }) => part === 'standing').length;
  await world.runsUntil(() => world.reads.filter(({ part }) => part === 'standing').length > before, 'no pass read the table meanwhile');
  release();
  await world.runsUntil(() => world.ended === 1, 'the second dispatch did not settle');
  assert.ok(world.isEnded(child), 'the child was left running');
});

// The defect: a wait where there is no entry to keep a sign in.
// Part of R-STATE-41, whose row for this read #2107 builds.
test('a failed read of when the command\'s process started rejects at once', { timeout: 10_000 }, async (t) => {
  const world = failedReadWorld(t);
  world.fail('other');
  await world.start();
  world.heal('other');
  const [{ status }] = await world.settled();
  assert.equal(status, 'rejected');
  assert.ok(world.clock.elapsed() < 5000, `it waited ${world.clock.elapsed()} ms`);
  assert.deepEqual(readGroups(world.state), []);
});

/** An entry of another dispatch whose group has the id of the first one's: the system gives an emptied group's id again. */
const sharing = (world, fields = {}) => ({ group: world.models[0].group, started: STARTED + 3600, dispatch: 'd-other', card: 7, attemptId: 'other', ...fields });
const entryOf = (world, id) => readGroups(world.state).find(({ dispatch }) => dispatch === id);

// The defect: an entry told apart by its group alone, so acting on one dispatch rewrites, or removes, another's.
// Part of R-STATE-44, whose own test is above.
test('acting on one of two dispatches whose groups have the same id leaves the other\'s entry as it was', { timeout: 60_000 }, async (t) => {
  const started = async (t, options) => {
    const world = failedReadWorld(t);
    await world.start({ attemptId: 'first', ...options });
    await world.advance(1000);
    const other = sharing(world, { tracked: [{ pid: 900_000_090, started: STARTED }] });
    writeGroups(world.state, [other, ...readGroups(world.state)]);
    return { world, other };
  };
  await t.test('settling', async (t) => {
    const { world, other } = await started(t);
    world.finish();
    await world.settled();
    assert.deepEqual(readGroups(world.state), [other]);
  });
  await t.test('settling with a sign', async (t) => {
    const { world, other } = await started(t);
    world.fail('workspace');
    world.finish();
    await world.settled();
    assert.deepEqual([entryOf(world, 'd-other'), entryOf(world, 'd-0').unread.length], [other, 1]);
  });
  await t.test('naming a tracked process', async (t) => {
    const { world, other } = await started(t);
    const child = world.runsProcess(900_000_070, { parent: world.models[0].group + 1 });
    await world.advance(1000);
    assert.ok(entryOf(world, 'd-0').tracked.some(({ pid }) => pid === child), 'the premise: the process was tracked');
    assert.deepEqual(entryOf(world, 'd-other'), other);
  });
  await t.test('marking a failed read', async (t) => {
    const { world, other } = await started(t);
    world.fail('workspace');
    world.finish();
    await world.runsUntil(() => entryOf(world, 'd-0').unread !== undefined, 'the failure was not marked');
    assert.deepEqual(entryOf(world, 'd-other'), other);
    world.heal('workspace');
  });
  await t.test('giving up a stopped group', async (t) => {
    const stop = new AbortController();
    const { world, other } = await started(t, { stopping: stop.signal });
    world.fail('starts');
    stop.abort();
    await world.settled();
    assert.deepEqual([entryOf(world, 'd-other'), entryOf(world, 'd-0').unread.length > 0], [other, true]);
  });
  await t.test('ending an earlier attempt', async (t) => {
    const { world, other } = await started(t);
    const ending = groupEnding(world, { earlier: true });
    await world.runsUntil(() => ending.settled, 'the ending did not settle');
    assert.deepEqual([ending.failure, readGroups(world.state)], [undefined, [other]]);
  });
  await t.test("a start's merge of an unfinished write", async (t) => {
    const world = failedReadWorld(t);
    const pids = [900_000_070, 900_000_071];
    const places = pids.map((pid, at) => { const place = join(world.root, `left-${at}`); mkdirSync(place); world.runsProcess(pid, { cwd: place }); return place; });
    const entries = places.map((place, at) => ({ ...sharing(world, { dispatch: `d-${at}` }), workspace: place, ...identityOf(place) }));
    world.workspaces.push(...places);
    writeGroups(world.state, [entries[0]]);
    writeFileSync(partialPath(world.state), JSON.stringify([entries[1]]));
    world.table.delete(world.models[0].group);
    await nextStart(world);
    assert.deepEqual(pids.map(world.isEnded), [true, true], 'the merge lost an entry');
  });
  await t.test("Rigger's exit", async (t) => {
    const { world, other } = await started(t);
    exitCleanup();
    assert.deepEqual(entryOf(world, 'd-other'), other);
    assert.equal(world.named('dispatch.end').length, 1);
  });
});

/** Has a start act on the record in `directory`, and answers why it refused to begin work, where it did. */
async function nextStart(world, directory = world.state) {
  const start = {};
  killRecordedGroups({ directory, sink: world.sink, host: world.host }).then(() => { start.over = true; }, (failure) => Object.assign(start, { over: true, failure }));
  await world.runsUntil(() => start.over, 'the start did not end');
  return start.failure;
}

/**
 * That an exit left no process stopped, and none of the dispatch's running that the next start, whose
 * reads all succeed, does not end or keep a sign of. Only the start's reads and kills say so, not what the entry looks like.
 */
async function assertNextStartEnds(world, when) {
  assert.deepEqual([...world.table.values()].filter(({ state }) => state === 'T').map(({ pid }) => pid), [], `${when}: a process was left stopped`);
  const left = JSON.stringify(readGroups(world.state));
  world.onRead = () => {};
  world.healAll();
  await nextStart(world);
  const signs = world.recorded();
  for (const { pid, state } of world.table.values()) assert.ok(pid === 1 || state === 'Z' || signs.includes(`process ${pid}`), `${when}: process ${pid} runs on, neither ended nor recorded, by the entry ${left}`);
}

// The defects: an exit that settles or loses a pending failure, reads for it again, or runs past its bound.
// proves R-STATE-45
test('Rigger\'s exit makes a pending failure stand at once, reads nothing more for it, and records the dispatch\'s end', { timeout: 60_000 }, async (t) => {
  for (const { id, running, inFlight, hangs } of [
    { id: 'with no read in flight' },
    { id: 'with a pass in flight', inFlight: true },
    { id: 'whose normal cleanup reads all succeed', running: true },
    { id: 'whose normal cleanup reads all run to their deadline', running: true, hangs: true },
  ]) await t.test(id, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    world.fail(running ? 'whole' : 'workspace');
    if (running) await world.advance(1000);
    else {
      world.finish();
      await world.runsUntil(() => world.passes() === 3, 'no pass was made');
      if (inFlight) world.fail('scratch', HANGS);
      await world.runsUntil(() => world.reads.at(-1).part === 'scratch' && world.reads.at(-1).failed === (inFlight === true), 'no pass came to its last directory');
      await world.settles();
    }
    assert.deepEqual([world.standing(), world.ended], [[], 0], 'the premise: the failure is pending');
    world.healAll();
    if (hangs) world.exitReadsHang();
    const before = world.reads.length;
    const began = world.clock.elapsed();
    exitCleanup();
    assert.ok(world.clock.elapsed() - began <= EXIT_BOUND, `the exit took ${world.clock.elapsed() - began} ms`);
    const made = world.reads.slice(before);
    if (!running) assert.deepEqual(made, [], 'the exit read again for a failure');
    assert.equal(made.filter(({ part }) => part === 'whole').length <= 1, true, 'the exit read the table more than its cleanup does');
    assert.deepEqual(world.recorded().filter((sign) => !sign.startsWith('process')), [running ? 'dispatch d-0' : `directory ${world.workspaces[0]}`].concat(hangs ? world.recorded().filter((sign) => /^(group|directory)/.test(sign)) : []).sort());
    assert.equal(world.named('dispatch.end').length, 1);
    await assertNextStartEnds(world, id);
  });
});

// The defects: a process a pass had stopped left so, and one a pass had found left out of the record.
// Part of R-STATE-45, whose own test is above.
test('an exit during a pass leaves no process stopped, and the record names each survivor the pass found', { timeout: 60_000 }, async (t) => {
  for (const dated of [true, false]) await t.test(`a process only a directory read found, which has left the directory, its start time read ${dated ? 'before the exit' : 'never'}`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const pid = world.runsProcess(900_000_070, { cwd: '/' });
    world.fail('workspace');
    world.finish();
    await world.runsUntil(() => world.passes() === 2, 'no pass was made');
    world.table.get(pid).cwd = world.workspaces[0];
    world.heal('workspace');
    world.onRead = ({ part, args }) => {
      if (part === 'descendants' && args.includes(String(pid))) world.fail(dated ? 'other' : 'descendants', HANGS);
    };
    await world.runsUntil(() => world.table.get(pid).state === 'T' && world.reads.at(-1).failed, 'the pass did not stop the process');
    world.table.get(pid).cwd = '/';
    exitCleanup();
    if (world.isEnded(pid)) { assert.ok(world.events.some(({ event, pid: named, killed }) => /killed|unread/.test(event) && (named === pid || killed?.includes(pid))), 'its kill was not recorded'); return; }
    const survivor = entryOf(world, 'd-0').unended.find((each) => each.pid === pid);
    assert.ok(survivor !== undefined && survivor.started === undefined, 'the record names it by a start time no listing since has confirmed');
    assert.ok(world.recorded().includes(`process ${pid}`));
    await assertNextStartEnds(world, 'the exit');
  });
});

// The defects: a process a command's own ending had stopped left so by an exit that does not find it in the directory, or cannot look;
// and a call that loses its command's result where Rigger runs on past the exit.
// Part of R-STATE-45, whose own test is above.
test("an exit during a command's own ending leaves no process stopped, and the call settles on the command's result", { timeout: 60_000 }, async (t) => {
  const orders = {
    'has left the directory': { moves: true, hangs: 'workspace' },
    'has not left it, stopped and not yet listed again': { hangs: 'workspace' },
    'has not left it, stopped and listed again': { hangs: 'other' },
    'outlives the kill it was sent': { outlives: true },
  };
  for (const [order, { moves = false, hangs, outlives = false }] of Object.entries(orders)) for (const answers of [true, false]) await t.test(`a process that ${order}, where the exit's reads ${answers ? 'answer' : 'fail'}`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const pid = world.runsProcess(900_000_070, { cwd: world.workspaces[0], ...(outlives ? { outlives } : {}) });
    const killed = () => world.signals.some(({ target, name }) => target === pid && name === 'SIGKILL');
    let again = false;
    let hung = false;
    let exiting = false;
    world.onRead = ({ part, args }) => {
      // The exit's reads block, and each takes time, or its wait on a process that outlives its kill would have no end.
      if (exiting) world.clock.advance(world.clock.elapsed() + 100);
      if (hung || exiting) return;
      if (part === 'workspace' && args.includes('-p')) again = true;
      if (!again || part !== hangs) return;
      hung = true;
      if (moves) world.table.get(pid).cwd = '/';
      world.fail(part, HANGS, 1);
    };
    world.finish();
    await world.runsUntil(() => hung || killed(), 'the ending neither hung nor killed it');
    assert.equal(killed(), outlives);
    assert.equal(world.table.get(pid).state, 'T', 'the premise: the ending had stopped it');
    if (!answers) world.exitReadsHang();
    exiting = true;
    exitCleanup();
    exiting = false;
    world.healAll();
    if (!world.isEnded(pid)) assert.notEqual(world.table.get(pid).state, 'T', 'the process was left stopped');
    if (answers && !moves && !outlives) assert.ok(world.isEnded(pid), 'the exit did not end it');
    const [{ status, reason, value }] = await world.settled();
    assert.equal(status, 'fulfilled', reason?.message);
    assert.equal(value.exit, 0);
    if (!world.isEnded(pid)) assert.notEqual(world.table.get(pid).state, 'T', 'the process was stopped after the exit');
  });
});

// The defect: an exit that resumes a process the ending has shown ended, whose pid may be another program's by then.
// Part of R-STATE-45, whose own test is above.
test('an exit signals no process that an earlier step of the ending has shown ended', { timeout: 60_000 }, async (t) => {
  const world = failedReadWorld(t);
  await world.start();
  await world.advance(1000);
  const [{ group, escaped }] = world.models;
  world.runsProcess(group + 1, { group });
  let hung = false;
  world.onRead = ({ part }) => {
    if (part !== 'group' || hung || !world.isEnded(escaped)) return;
    hung = true;
    world.fail(part, HANGS, 1);
  };
  world.finish();
  await world.runsUntil(() => hung, "the group's census did not hang");
  world.table.delete(escaped);
  world.runsProcess(escaped, { started: LATER });
  const from = world.signals.length;
  exitCleanup();
  assert.deepEqual(world.signals.slice(from).filter(({ target }) => target === escaped), []);
});

// The defect, whatever the order of an ending, a stop's sweep, a pass and an exit: a process left running, or stopped, with no
// record, a failure lost, or a second end. Each case exits as one more read begins, until the dispatch settles first.
// Part of R-STATE-45, whose own test is above.
test('an exit at any read of an ending leaves no process running unrecorded, none stopped, each failure recorded and one end', { timeout: 170_000 }, async (t) => {
  for (const failing of [undefined, 'whole', 'group', 'descendants', 'workspace', 'scratch']) for (const by of ['its own ending', 'a stop', "the card's group ending"]) await t.test(`${failing ?? 'no'} read fails, ended by ${by}`, async (t) => {
    let exits = 0;
    for (let nth = 1; ; nth += 1) {
      const world = failedReadWorld(t);
      const stop = new AbortController();
      await world.start({ stopping: stop.signal });
      await world.advance(1000);
      world.runsProcess(900_000_070, { cwd: world.workspaces[0] });
      if (failing !== undefined) world.fail(failing, undefined, 2);
      let reads = 0;
      let exit;
      world.onRead = () => {
        if (exit !== undefined || (reads += 1) !== nth) return;
        const { part } = world.reads.at(-1) ?? { part: 'none' };
        exit = { when: `at read ${nth}, after one of ${part}`, failed: world.pendingBefore() };
        queueMicrotask(() => {
          if (world.ended === 1) { exit = undefined; return; }
          exitCleanup();
          Object.assign(exit, { signs: world.recorded(), ends: world.named('dispatch.end').length });
        });
      };
      if (by === 'its own ending') world.finish();
      else if (by === 'a stop') stop.abort();
      else groupEnding(world);
      await world.runsUntil(() => exit?.signs !== undefined || world.ended === 1, 'neither the exit nor the end came', 500);
      if (exit?.signs !== undefined) {
        exits += 1;
        if (exit.failed) assert.ok(exit.signs.length > 0, `${exit.when}: a pending failure left no sign`);
        assert.equal(exit.ends, 1, `${exit.when}: the ends recorded`);
        await assertNextStartEnds(world, exit.when);
      }
      await world.settled();
      assert.equal(world.named('dispatch.end').length, 1);
      assert.ok(nth < 300, 'fixture guard');
      if (exit === undefined) break;
    }
    assert.ok(exits > 8, `only ${exits} exits were made`);
  });
});

// The defect: an exit as a pass waits between two looks at what it killed, which leaves a process stopped, or its end unrecorded.
// Part of R-STATE-45, whose own test is above.
test('an exit at any moment a pass waits on a process it killed leaves none stopped, and records the process', { timeout: 60_000 }, async (t) => {
  for (const part of PARTS.filter((each) => each !== 'whole')) await t.test(part, async (t) => {
    for (let waited = 0; waited <= 3000; waited += 100) {
      const world = failedReadWorld(t);
      await world.start();
      await world.advance(1000);
      const pid = placed(world, part);
      world.table.get(pid).outlives = true;
      world.fail(part);
      world.finish();
      await world.runsUntil(() => world.passes() === 2, 'no pass was made');
      const from = world.signals.length;
      const killed = () => world.signals.slice(from).some(({ target, name }) => name === 'SIGKILL' && [pid, -world.models[0].group].includes(target));
      world.heal(part);
      await world.runsUntil(killed, 'no pass killed the process');
      for (let step = 0; step < waited; step += 100) await world.advance(100);
      await world.settles();
      assert.equal(world.ended, 0, 'the premise: the dispatch is still waited on');
      exitCleanup();
      assert.doesNotMatch(world.table.get(pid).state, /^T/, `an exit ${waited} ms after the kill left the process stopped`);
      assert.ok(world.events.some((each) => each.pid === pid && /unended|killed/.test(each.event)), `an exit ${waited} ms after the kill recorded no event of it`);
      assert.ok(world.recorded().includes(`process ${pid}`), `an exit ${waited} ms after the kill left the process out of the record`);
      assert.equal(world.named('dispatch.end').length, 1);
      world.table.get(pid).outlives = false;
      await world.settled();
    }
  });
});

/** Numbers from 0 up to 1, the same for the same `seed` (xorshift32). */
function numbers(seed) {
  let state = Math.imul(seed, 2_654_435_761) >>> 0 || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 2 ** 32;
  };
  for (let warm = 0; warm < 6; warm += 1) next();
  return next;
}

// The defect: an order of failed or hung reads, survivors, processes leaving a directory, a group's id passing on, stops and exits
// that no case above names, which leaves a process stopped, or one a read showed alive out of the record, or signals another's group. The seeds are fixed, so each run is the same.
// Part of R-STATE-44 and R-STATE-45, whose own tests are above.
test('no order of failed or hung reads, survivors, a stop and an exit leaves a process stopped, one shown alive unrecorded, or another\'s group signalled', { timeout: 120_000 }, async (t) => {
  let failures = 0;
  let exited = 0;
  let survived = 0;
  let hung = 0;
  let passed = 0;
  for (let seed = 1; seed <= 300; seed += 1) {
    const next = numbers(seed);
    const world = failedReadWorld(t);
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.advance(1000);
    const [{ group, escaped }] = world.models;
    const [workspace] = world.workspaces;
    const [scratch] = world.scratches;
    const pids = [group + 1, escaped, world.runsProcess(900_000_070, { cwd: workspace }), world.runsProcess(900_000_071, { cwd: scratch })];
    if (next() < 0.5) world.table.get(escaped).cwd = workspace;
    const at = (most) => world.clock.elapsed() + Math.floor(next() * most);
    const plan = [[at(2000), () => world.finish()]];
    const returns = plan[0][0];
    const alone = next() < 0.5;
    if (!alone && next() < 0.4) plan.push([at(8000), () => stop.abort()]);
    let ending;
    if (!alone && next() < 0.4) plan.push([at(8000), () => { ending = groupEnding(world); }]);
    // One the kill could not end dies of it once whatever held it is over.
    const freed = (pid) => {
      const row = world.table.get(pid);
      if (row !== undefined) row.outlives = false;
      if (world.signals.some(({ target, name }) => name === 'SIGKILL' && (target === pid || (target === -group && row?.group === group)))) world.table.delete(pid);
    };
    for (const pid of pids) if (next() < 0.25) {
      world.table.get(pid).outlives = true;
      plan.push([at(40_000), () => freed(pid)]);
    }
    const exitsAt = next() < 0.5 ? returns + Math.floor(next() * 6000) : undefined;
    const failsUntil = at(12_000);
    const often = [0.05, 0.2, 0.6][Math.floor(next() * 3)];
    // In half the orders only one part's reads fail, once or twice from the command's end; in the rest any may, by chance.
    const lone = next() < 0.5 ? { part: ['whole', 'group', 'descendants', 'workspace', 'scratch'][Math.floor(next() * 5)], left: next() < 0.5 ? 1 : 2 } : undefined;
    const hanging = next() < 0.5;
    // The id passes on only where the dispatch's own ending overlaps no other, since that ending confirms no group.
    const passes = alone && exitsAt === undefined;
    // In half of those, a process of the group outlives its kill, and ends as a later read begins.
    const lingers = passes && next() < 0.5;
    if (lingers) world.table.get(group + 1).outlives = true;
    let theirs;
    let swept = false;
    const shown = new Set();
    // When each read that failed once the command had returned did so: one that hangs, as its 5 s end.
    const fell = [];
    const confirmed = new Set();
    world.onRead = ({ part, args }) => {
      // Once a later read of the group has begun, the id of one that has emptied may go to another's at any read.
      if (part === (lingers ? 'starts' : 'workspace') && world.clock.elapsed() >= returns) swept = true;
      if (lingers && swept && next() < 0.2) freed(group + 1);
      if (passes && swept && theirs === undefined && next() < 0.4 && ![...world.table.values()].some((row) => row.group === group)) {
        passed += 1;
        theirs = world.signals.length;
        world.runsProcess(group, { group, started: LATER });
        world.runsProcess(900_000_080, { group, parent: group, started: LATER });
      }
      world.heal(part === 'starts' ? 'group' : part);
      // The exit's reads block, and each takes time, or its wait on a process that outlives its kill would have no end.
      if (world.exiting) world.clock.advance(world.clock.elapsed() + 100);
      if (part === 'other' || world.exiting) return;
      // The listing that confirms a stopped process shows one that left just before its stop. A stopped one it confirms cannot leave.
      for (const pid of confirmed) if (!/^T/.test(world.table.get(pid)?.state)) confirmed.delete(pid);
      const [astray] = pids.filter((pid) => world.table.get(pid)?.cwd !== undefined && !confirmed.has(pid) && next() < (/^T/.test(world.table.get(pid).state) && args.includes('-p') ? 0.3 : 0.03));
      if (astray !== undefined) world.table.get(astray).cwd = '/';
      if (args.includes('-p')) for (const pid of pids) if (/^T/.test(world.table.get(pid)?.state) && world.table.get(pid).cwd !== '/') confirmed.add(pid);
      const fails = lone === undefined ? world.clock.elapsed() < failsUntil && next() < often : world.clock.elapsed() >= returns && part === lone.part && lone.left > 0 && (lone.left -= 1) >= 0;
      if (fails) {
        const hangs = hanging && next() < 0.5;
        if (hangs) hung += 1;
        if (world.clock.elapsed() >= returns) fell.push(world.clock.elapsed() + (hangs ? 5000 : 0));
        world.fail(part === 'starts' ? 'group' : part, hangs ? HANGS : undefined, 1);
        return;
      }
      if (world.clock.elapsed() < returns) return;
      if (/^(group|starts)$/.test(part)) for (const pid of pids) if (world.table.get(pid)?.group === group && !world.isEnded(pid)) shown.add(pid);
    };
    await world.runsUntil(() => {
      for (const each of plan.splice(0)) if (each[0] <= world.clock.elapsed()) each[1](); else plan.push(each);
      return (world.ended === 1 && ending?.settled !== false) || (exitsAt !== undefined && world.clock.elapsed() >= exitsAt);
    }, `seed ${seed}: the dispatch did not settle`);
    // One that never outlived a kill has no reason to run on, whichever reads failed first.
    if (world.ended === 1 && ending?.settled !== false && world.table.get(escaped)?.outlives === undefined) assert.ok(world.isEnded(escaped), `seed ${seed}: the recorded descendant was left running`);
    // A read Rigger's exit cuts has not failed.
    const failed = fell.some((when) => when <= world.clock.elapsed());
    if (world.ended === 0 || ending?.settled === false) {
      exited += 1;
      world.exiting = true;
      world.healAll();
      exitCleanup();
    }
    // A failure the tracker's next read settled as the command ran leaves an ending with none (L1).
    if (failed) failures += 1;
    // L0 stops each process a listing or a recorded descendant's read shows, as it is shown.
    for (const { target, name, at: when } of world.signals) if (name === 'SIGSTOP' && when >= returns) shown.add(target);
    const [entry] = readGroups(world.state);
    for (const pid of pids) {
      const row = world.table.get(pid);
      if (row === undefined) continue;
      assert.doesNotMatch(row.state, /^T/, `seed ${seed}: process ${pid} was left stopped`);
      if (!failed || !shown.has(pid) || world.isEnded(pid)) continue;
      survived += 1;
      const owed = entry?.settled !== true && (entry?.tracked?.some((each) => each.pid === pid) || row.group === group || [workspace, scratch].includes(row.cwd));
      assert.ok(entry?.unended?.some((each) => each.pid === pid) || owed, `seed ${seed}: process ${pid} runs on, and the record does not name it`);
    }
    if (theirs !== undefined) {
      assert.deepEqual(world.signals.slice(theirs).filter(({ target }) => [-group, group, 900_000_080].includes(target)), [], `seed ${seed}: another's group was signalled`);
      assert.equal(world.isEnded(900_000_080), false);
    }
    assert.equal(world.named('dispatch.end').length, 1, `seed ${seed}: the ends recorded`);
    world.onRead = () => {};
    for (const row of world.table.values()) row.outlives = false;
    await world.settled();
  }
  const counts = { failures, exited, survived, hung, passed };
  assert.ok(failures > 100 && exited > 50 && survived > 30 && hung > 50 && passed > 30, `the premise: ${JSON.stringify(counts)}`);
});

// The defect: a card's group ending cut off by its activity's limit while it waits, within its bounds, on stuck dispatches.
// Part of R-STATE-42, whose own test is above.
test('ending three dispatches of one card settles within group ending\'s start-to-close, with reads that hang and processes that outlive their kills', { timeout: 60_000 }, async (t) => {
  const world = failedReadWorld(t, { count: 3 });
  for (let at = 0; at < 3; at += 1) await world.start();
  await world.advance(1000);
  for (const part of ['standing', 'workspace', 'scratch']) world.fail(part, HANGS);
  for (const { group, escaped } of world.models) for (const pid of [group + 1, escaped]) world.table.get(pid).outlives = true;
  const began = world.clock.elapsed();
  const ending = groupEnding(world);
  await world.runsUntil(() => ending.settled, 'the group ending did not settle');
  const took = world.clock.elapsed() - began;
  assert.ok(took > 120_000, `the premise: the ending is a long one, and took ${took} ms`);
  assert.equal(DISPATCH_LIMITS.endGroups.startToCloseTimeout, 300_000);
  assert.ok(took < DISPATCH_LIMITS.endGroups.startToCloseTimeout, `the ending took ${took} ms`);
  for (const row of world.table.values()) row.outlives = false;
});

// The defect: a kill sent on an answer a read that hung has made old, to a group whose id is another program's by then.
// Part of R-STATE-44, whose own test is above.
test('a pass whose read hangs signals nothing in a group that took the id meanwhile, and settles', { timeout: 60_000 }, async (t) => {
  const moments = {
    'shown empty, as the read of the descendants hangs': { hangs: 'descendants' },
    'whose last member ends as the read of the descendants hangs': { hangs: 'descendants', member: true },
    'whose last member ends as the census of the group hangs': { hangs: 'group', member: true },
    'whose last member ends as the read after its kill answers late': { hangs: 'group', member: true, killed: true },
  };
  // One whose leader has ended is told from the dispatch's only where a read has shown the dispatch's empty.
  const owners = ['another program', 'another program whose leader has ended', 'another dispatch'];
  for (const [moment, { hangs, member = false, killed = false }] of Object.entries(moments)) for (const owner of owners) {
    if (member && owner.endsWith('ended')) continue;
    await t.test(`a group ${moment}, taken by ${owner}`, async (t) => {
      const world = failedReadWorld(t);
      await world.start();
      await world.advance(1000);
      const [{ group, escaped }] = world.models;
      let from;
      let hung = false;
      let answers;
      const slow = { hold(done) { answers = done; }, status: 0, stderr: '' };
      world.onRead = ({ part }) => {
        if (part === 'starts' && from === undefined) {
          from = world.signals.length;
          if (member) world.runsProcess(group + 1, { group, outlives: killed }); else world.table.delete(group + 9);
        } else if (from !== undefined && !hung && part === hangs && (!killed || world.signals.slice(from).some(({ target }) => target === -group))) {
          hung = true;
          world.fail(part, killed ? slow : HANGS, 1);
        }
      };
      // The ending leaves the descendant running, so the pass reads it.
      world.fail('descendants', undefined, 1);
      world.keepsGroup(group);
      world.finish();
      await world.runsUntil(() => hung, 'no read hung');
      from = world.signals.length;
      const running = await taken(world, owner);
      assert.equal(world.ended, 0, 'the premise: the other dispatch runs');
      if (killed) {
        await world.advance(1000);
        slow.stdout = running.map((pid) => `${pid} S\n`).join('');
        answers();
      }
      await world.runsUntil(() => {
        if (world.ended === 0) assert.deepEqual(world.standing(), [], `a sign stood ${world.clock.elapsed()} ms in`);
        return world.ended > 0;
      }, 'the dispatch did not settle');
      assert.deepEqual(world.signals.slice(from).filter(({ target }) => [-group, ...running].includes(target)), [], 'the other group was signalled');
      assert.deepEqual(running.map(world.isEnded), running.map(() => false));
      assert.ok(world.clock.elapsed() < firstFailed(world) + BOUND, 'the failure was left to stand');
      assert.equal(readGroups(world.state).find(({ dispatch }) => dispatch === 'd-0'), undefined);
      assert.ok(world.isEnded(escaped), 'the descendant was left running');
    });
  }
  await t.test('a group whose read after its kill answers late that it is empty, as signal 0 does, taken then by another program whose leader has ended', async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const theirs = group + 70;
    await world.start();
    await world.advance(250);
    world.table.get(group + 1).outlives = true;
    world.fail('group', undefined, 1);
    let from;
    let release;
    world.onRead = ({ part }) => {
      if (part === 'starts') from ??= world.signals.length;
      if (from !== undefined && release === undefined && part === 'group' && world.signals.slice(from).some(({ target, name }) => target === -group && name === 'SIGKILL')) world.fail(part, { hold(done) { release = done; }, status: 1, stdout: '', stderr: '' }, 1);
    };
    world.finish();
    await world.runsUntil(() => release !== undefined, 'no read after a kill was held');
    await world.advance(250);
    world.table.delete(group + 1);
    release();
    await world.settles();
    const taken = world.signals.length;
    world.runsProcess(theirs, { group, started: LATER });
    await world.settled();
    assert.deepEqual([world.signals.slice(taken).filter(({ target }) => target === -group), world.isEnded(theirs)], [[], false], 'the other group was signalled');
  });
  for (const beside of ['a directory', 'a member']) await t.test(`a group whose id another program's leader takes before the census lists it, with the read that would confirm it failing, beside ${beside === 'a directory' ? 'a directory read once in vain' : 'a member that outlives its kill'}`, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const [{ group }] = world.models;
    if (beside === 'a directory') { world.fail('workspace', undefined, 1); world.keepsGroup(group); }
    else { world.table.get(group + 1).outlives = true; world.fail('whole'); }
    let starts = 0;
    let swapped = false;
    world.onRead = ({ part }) => {
      if (part === 'starts' && (starts += 1) === 1 && beside === 'a directory') world.runsProcess(group + 1, { group });
      if (part === 'starts' && starts === 2) world.fail('starts', undefined, 1);
      if (starts === 1 && part === 'group' && !swapped) {
        swapped = true;
        world.table.delete(group + 1);
        world.runsProcess(group, { group, started: LATER });
      }
    };
    world.finish();
    await world.settled();
    assert.deepEqual([swapped, starts > 1, world.isEnded(group)], [true, true, false], 'the premise: the census listed the other program, which runs on');
    assert.deepEqual(world.recorded(), [], 'another program\'s process was kept as a sign');
  });
});

/** Has the emptied group of `world`'s first dispatch taken by `owner`, and answers the processes then in it. */
async function taken(world, owner) {
  const [{ group, escaped }] = world.models;
  for (const pid of [group, group + 1]) world.table.delete(pid);
  if (owner === 'another dispatch') {
    const ours = world.table.get(escaped);
    world.models.push(trackerWorld(world.clock, group, world.table));
    if (ours === undefined) world.table.delete(escaped); else world.table.set(escaped, ours);
    for (const pid of [group, group + 1]) world.table.get(pid).started = LATER;
    await world.start({ id: 'd-other', card: 7 });
  } else {
    if (!owner.endsWith('ended')) world.runsProcess(group, { group, started: LATER });
    world.runsProcess(900_000_080, { group, parent: owner.endsWith('ended') ? 1 : group, started: LATER });
  }
  return [...world.table.values()].filter((row) => row.group === group).map(({ pid }) => pid);
}

// The defect: a group ending that kills on its first answer where the read that would confirm it fails, or loses what it had killed.
// Part of R-STATE-44, whose own test is above.
test('a group ending whose confirming read fails signals nothing in a group that took the id meanwhile, and records what it had killed', { timeout: 60_000 }, async (t) => {
  for (const owner of ['another program', 'another dispatch']) await t.test(owner, async (t) => {
    const world = failedReadWorld(t);
    await world.start({ attemptId: 'first' });
    await world.advance(1000);
    const [{ group, escaped }] = world.models;
    world.fail('group');
    world.fail('descendants');
    world.finish();
    await world.settled();
    world.healAll();
    assert.equal(world.isEnded(escaped), false, 'the premise: the dispatch settled with a descendant running');
    // As a refused settle leaves it (W6): an unsettled entry and no sign, so another dispatch may start.
    writeGroups(world.state, readGroups(world.state).map((entry) => ({ ...entry, settled: undefined, vacated: undefined, unended: undefined, unread: undefined })));
    world.runsProcess(group + 1, { group });
    let hung = false;
    let read = false;
    world.onRead = ({ part }) => {
      if (part === 'starts') read = true;
      if (read && part === 'group') { hung = true; for (const each of ['group', 'starts']) world.fail(each, HANGS); }
    };
    const ending = groupEnding(world);
    await world.runsUntil(() => hung, 'the census did not hang');
    const running = await taken(world, owner);
    assert.equal(world.ended, 1, 'the premise: the other dispatch runs');
    const from = world.signals.length;
    await world.runsUntil(() => ending.settled, 'the group ending did not settle');
    assert.deepEqual(world.signals.slice(from).filter(({ target }) => [-group, ...running].includes(target)), [], 'the other group was signalled');
    assert.ok(world.events.some(({ event, pid }) => event === 'recorded.killed' && pid === escaped), 'the kill made before it went unrecorded');
    // The other dispatch's own reads say nothing of this one's group.
    assert.ok(world.recorded().includes(`group ${group}`), 'the record does not name the group as unread');
    world.healAll();
  });
  await t.test('a command that still runs, whose leader Rigger has not reaped, is ended without the read', async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const [{ group }] = world.models;
    let read = false;
    world.onRead = ({ part }) => {
      if (part === 'starts') read = true;
      if (read && part === 'group') for (const each of ['group', 'starts']) world.fail(each, HANGS);
    };
    const ending = groupEnding(world);
    await world.runsUntil(() => world.signals.some(({ target, name }) => target === -group && name === 'SIGKILL'), 'the command was not ended');
    assert.ok(world.clock.elapsed() < 20_000);
    world.healAll();
    await world.runsUntil(() => ending.settled, 'the group ending did not settle');
    assert.ok(world.isEnded(group + 1));
  });
});

// The defect: an exit that kills by an answer a hung read has made old.
// Part of R-STATE-45, whose own test is above.
test('an exit during a pass kills its group only within a second of the read that confirmed it', { timeout: 60_000 }, async (t) => {
  const hangs = { id: 'as the census hangs', after: 1500, owner: 'another program' };
  for (const { id, after, owner, sets = 0 } of [{ id: 'at once', after: 0 }, hangs, { id: 'as the census hangs, with the group still ours', after: 1500 },
    { ...hangs, id: 'as the census hangs, with the clock set back an hour', sets: -HOUR }, { id: 'at once, with the clock set on an hour', after: 0, sets: HOUR }]) await t.test(id, async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(1000);
    const [{ group }] = world.models;
    let read = false;
    let hung = false;
    world.onRead = ({ part }) => {
      if (part === 'starts' && !read) { read = true; world.runsProcess(group + 1, { group }); }
      if (read && part === 'group' && !hung) { hung = true; world.fail('group', HANGS); }
    };
    world.fail('workspace', undefined, 1);
    world.keepsGroup(group);
    world.finish();
    await world.runsUntil(() => hung, 'the census did not hang');
    world.setsClock(sets);
    for (let waited = 0; waited < after; waited += 500) await world.advance(500);
    if (owner !== undefined) await taken(world, owner);
    const from = world.signals.length;
    exitCleanup();
    const sent = world.signals.slice(from).filter(({ target }) => target === -group || target === group);
    assert.deepEqual(sent.map(({ name }) => name), after === 0 ? ['SIGKILL'] : []);
    assert.equal(world.isEnded(group + 1), after === 0 || owner !== undefined);
    assert.notEqual(entryOf(world, 'd-0')?.settled, true, 'the next start owes the entry no cleanup');
    if (owner === undefined) await assertNextStartEnds(world, id);
  });
});

// The defect: a read that lists another program's process and nothing known, taken for one that confirms the group, so the exit just after kills that program.
// Part of R-STATE-45, whose own test is above.
test('an exit during a pass signals nothing in a group whose number another program took after the kill of that pass, however lately a read listed it', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const [ours, other] = [group + 1, group + 61];
  let [killed, listed] = [undefined, undefined];
  const { signal } = world.host;
  const act = await acts(world, 'a pass', {
    begins() { world.table.delete(group + 9); world.runsProcess(ours, { group }); },
    reads({ part }) { if (part === 'starts' && killed !== undefined) listed = world.clock.elapsed(); },
  });
  world.host.signal = (target, name) => {
    const answer = signal(target, name);
    if (act.begun && killed === undefined && target === -group && name === 'SIGKILL') { killed = world.clock.elapsed(); world.table.delete(ours); world.runsProcess(other, { group, started: LATER }); }
    return answer;
  };
  act.go();
  await world.runsUntil(() => act.over || (killed !== undefined && listed - killed > 1500), 'no read listed the other program');
  assert.deepEqual([act.over, world.isEnded(ours), world.isEnded(other)], [false, true, false], 'the premise: the pass ended its own process and spared the other, and still waits on the group');
  const from = world.signals.length;
  exitCleanup();
  assert.deepEqual([world.signals.slice(from).filter(({ target, name }) => name !== 0 && [-group, other].includes(target)), world.isEnded(other)], [[], false], 'another program was signalled');
});

// The defect: an exited process that no read had listed taken for proof of the group, so the exit just after kills another program that has joined it.
// Part of R-STATE-45, whose own test is above.
test('an exit just after a pass read only an exited process that no read had listed signals nothing in the group', { timeout: 30_000 }, async (t) => {
  for (const nth of [1, 2, 3, 4, 5, 6, 7, 8, 9]) await t.test(`at read ${nth} after it`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const [exited, other] = [group + 62, group + 61];
    let [listed, after, left] = [undefined, -1, false];
    let joined;
    const leaves = () => { left = true; world.onRead = () => {}; exitCleanup(); };
    const act = await acts(world, 'a pass', {
      begins() {
        world.table.delete(group + 9);
        world.runsProcess(exited, { group, started: LATER, state: 'Z', kept: true });
        listed = [...world.table.values()].filter((row) => row.group === group).map(({ pid }) => pid);
      },
      reads() {
        after += 1;
        if (after === 1) { joined = world.signals.length; world.runsProcess(other, { group, started: LATER }); }
        if (after === nth) leaves();
      },
    });
    act.go();
    await world.runsUntil(() => left || act.over, 'the pass did not go on');
    assert.deepEqual([listed, joined !== undefined], [[exited], true], 'the premise: the pass read it alone, and a live process then joined');
    if (!left) leaves();
    assert.deepEqual([world.signals.slice(joined).filter(({ target, name }) => name !== 0 && [-group, other].includes(target)), world.isEnded(other)], [[], false], 'another program was signalled');
  });
});

// The defect: L0's limit on one read of start times as long as the clock was set back, so that an answer as old as that confirms a group whose id has since gone.
// Part of R-STATE-44, whose own test is above.
test("a read of start times that hangs after the host's clock is set back confirms nothing once its limit has passed", { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const row = (pid) => `${pid} S Thu Oct 29 12:00:00 2026\n`;
  let [starts, asked] = [0, false];
  const act = await acts(world, "the card's group ending", {
    begins() { for (const pid of [group, group + 1]) world.runsProcess(pid, { group }); },
    reads({ part }) {
      if (part !== 'starts' || (starts += 1) > 3) return;
      // The second read leaves out the leader, so L0 pauses and reads again. The answer that names it comes a minute late.
      if (starts === 2) { world.fail('starts', { status: 0, stdout: row(group + 1), stderr: '' }, 1); queueMicrotask(() => queueMicrotask(() => queueMicrotask(() => world.setsClock(-HOUR)))); }
      if (starts === 3) { asked = true; world.fail('starts', { hold: (done) => world.clock.schedule(done, 60_000), status: 0, stdout: row(group) + row(group + 1), stderr: '' }, 1); }
    },
  });
  act.go();
  await world.runsUntil(() => asked, 'L0 did not read again', 50);
  await world.advance(1000);
  for (const pid of [group, group + 1]) world.table.delete(pid);
  world.runsProcess(group, { group, started: LATER });
  world.runsProcess(group + 5, { group, parent: group, started: LATER });
  await world.runsUntil(() => act.over, 'the act did not end', 250);
  assert.equal(world.isEnded(group + 5), false, 'it killed a program that took the id, on an answer a minute old');
});

// The defect: a wait held in memory alone, which a kill of Rigger outright loses.
// Part of R-STATE-44, whose own test is above.
test('a dispatch whose failure is pending is still in the record where Rigger is killed outright, and the next start acts on it', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  await world.start();
  await world.advance(1000);
  const pid = world.runsProcess(900_000_070, { cwd: world.scratches[0] });
  world.fail('scratch');
  world.finish();
  await pendsOn(world);
  const copy = join(realpathSync(temporaryDirectory('rigger-killed-', { context: t })), 'state');
  cpSync(world.state, copy, { recursive: true });
  assert.deepEqual(readGroups(copy).map(({ dispatch, settled, unread }) => [dispatch, settled, unread?.map(({ kind }) => kind)]), [['d-0', undefined, ['directory']]]);
  world.heal('scratch');
  await nextStart(world, copy);
  assert.deepEqual([readGroups(copy), world.isEnded(pid)], [[], true]);
  // What a start does with a group whose leader has gone: Rigger had no time to say whose it was, so it is the dispatch's.
  for (const by of ['a stop', 'a pass', "the card's group ending"]) await t.test(`${by} first reads the dispatch's own group, whose leader has gone, as Rigger is killed outright, and the next start ends it`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const own = group + 1;
    let record;
    const killed = (part) => {
      if (record !== undefined) return;
      for (const pid of [group, group + 9]) world.table.delete(pid);
      world.runsProcess(own, { group });
      record = recordNow(world, t);
      // The read never answers, since Rigger has gone.
      world.fail(part, { hold() {}, status: 0, stdout: '', stderr: '' }, 1);
    };
    if (by === 'a stop') {
      const stop = new AbortController();
      await world.start({ stopping: stop.signal });
      await world.advance(1000);
      world.onRead = ({ part }) => { if (part !== 'other') killed(part); };
      stop.abort();
    } else (await acts(world, by, { begins: () => killed('starts') })).go();
    await world.runsUntil(() => record !== undefined, 'no read was made');
    const from = world.signals.length;
    const refused = await nextStart(world, record);
    assert.deepEqual([world.isEnded(own), world.signals.slice(from).some(({ target }) => target === -group), readGroups(record), refused], [true, true, [], undefined], 'the dispatch\'s own process was left running');
  });
});

// The defect: a start that begins its work beside a failure it found recorded, with the old command still running.
// proves R-STATE-40, R-STATE-46
test('a start that finds a recorded failure begins work only where a read after its kill shows no process alive', { timeout: 30_000 }, async (t) => {
  for (const [id, begins, arrange] of [
    ['the read shows none alive', true, () => {}],
    ['the read fails', false, (world) => world.fail('starts')],
    ['only the read of the whole table fails, with every process reaped as it is killed', true, (world) => {
      const { signal } = world.host;
      world.host.signal = (target, name) => { signal(target, name); if (name === 'SIGKILL') for (const { pid, state } of [...world.table.values()]) if (state === 'Z') world.table.delete(pid); };
      world.fail('standing');
    }],
    ['the read of its directory fails', false, (world) => world.fail('workspace')],
    ['a process outlives the kill', false, (world) => { world.table.get(900_000_501).outlives = true; }],
  ]) await t.test(id, async (t) => {
    const world = failedReadWorld(t);
    const group = 900_000_500;
    for (const pid of [group, group + 1]) world.runsProcess(pid, { group });
    const place = join(world.root, 'earlier');
    mkdirSync(place);
    world.workspaces.push(place);
    writeGroups(world.state, [{ group, started: STARTED, dispatch: 'd-earlier', card: 7, workspace: place, ...identityOf(place), unread: [{ kind: 'dispatch', reason: 'the read failed' }] }]);
    assert.ok(world.standing().includes('dispatch d-earlier'), 'a failure the record holds is no sign');
    arrange(world);
    const failure = await nextStart(world);
    assert.equal(failure === undefined, begins, failure?.message);
    await world.start({ id: 'd-0' });
    assert.equal(readGroups(world.state).some(({ dispatch }) => dispatch === 'd-0'), begins, 'whether the work began');
    if (begins) assert.ok(world.isEnded(group + 1), 'the old command was left running');
    else assert.ok(world.standing().length > 0, 'the sign went');
  });
  await t.test('a process of its directory leaves as the start would stop it', async (t) => {
    const world = failedReadWorld(t);
    const group = 900_000_060;
    world.runsProcess(group);
    const place = join(world.root, 'earlier');
    mkdirSync(place);
    world.workspaces.push(place);
    const pid = world.runsProcess(group + 1, { cwd: place });
    writeGroups(world.state, [{ group, started: STARTED, dispatch: 'd-earlier', card: 7, workspace: place, ...identityOf(place), unread: [{ kind: 'dispatch', reason: 'the read failed' }] }]);
    const { signal } = world.host;
    world.host.signal = (target, name) => {
      if (target === pid && name === 'SIGSTOP') world.table.get(pid).cwd = '/';
      return signal(target, name);
    };
    const failure = await nextStart(world);
    assert.deepEqual([world.isEnded(group), world.table.get(pid)?.cwd, world.isEnded(pid)], [true, '/', false], 'the premise: the process left, alive');
    await world.start({ id: 'd-0' });
    assert.deepEqual([failure !== undefined, world.recorded().includes(`process ${pid}`), entryOf(world, 'd-0')], [true, true, undefined], 'the start forgot the process');
  });
});

// The defect: a wait, to L0's deadline, for an exited process nothing reaps to show as stopped, so what else is there is neither killed nor shown gone.
// Part of R-STATE-46, whose own test is above.
test('an exited process nothing has reaped, which the dispatch tracked, holds up no ending, and a live one beside it is ended', { timeout: 60_000 }, async (t) => {
  for (const by of ['a start', "the card's group ending", 'a pass', "the command's own ending"]) for (const beside of ['a live tracked process', 'a tracked process that goes as the state of each is read', undefined]) await t.test(`${by}, ${beside === undefined ? 'with it alone' : `with ${beside} beside it`}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group, escaped }] = world.models;
    const live = group + 40;
    const dispatched = by === 'a pass' || by === "the command's own ending";
    let act;
    if (dispatched) {
      await world.start();
      // The dispatch tracks each as its command runs, by a read of the whole table.
      world.runsProcess(live, { parent: group + 1 });
      await world.advance(2000);
      if (by === 'a pass') world.fail('workspace', undefined, 1);
    } else {
      act = await acts(world, by);
      writeGroups(world.state, readGroups(world.state).map((held) => ({ ...held, tracked: [escaped, live].map((pid) => ({ pid, started: STARTED })) })));
      world.runsProcess(live);
    }
    world.runsProcess(escaped, { state: 'Z', kept: true });
    if (beside === undefined) world.table.delete(live);
    // Each read takes time, so a wait that runs out is a failed read, which leaves a sign.
    world.onRead = ({ args }) => {
      void world.clock.advance(world.clock.elapsed() + 7);
      if (beside?.includes('goes') && args.at(-1) === 'pid=,stat=' && args.includes('-p')) world.table.delete(live);
    };
    const began = world.clock.elapsed();
    if (by === 'a start') assert.equal(await nextStart(world), undefined, 'the start refused its work');
    else {
      if (dispatched) world.finish(); else act.go();
      await world.runsUntil(() => (dispatched ? world.ended === 1 : act.over), 'it did not end');
    }
    if (by === 'a pass') assert.ok(world.passes() >= 1, 'the premise: a pass was made');
    assert.deepEqual([world.isEnded(live), readGroups(world.state)], [true, []], 'a sign was left, or the live process was');
    assert.ok(world.clock.elapsed() - began < 5000, `it took ${world.clock.elapsed() - began} ms`);
  });
});

// The defect: a scratch directory taken from under a pass that still reads it, or from under a process that may run on.
// Part of R-STATE-42, whose own test is above.
test('a scratch directory stays while its dispatch\'s failure is pending or stands, and goes once a read has settled it', { timeout: 60_000 }, async (t) => {
  untimedGit(t);
  for (const end of ['a later read settles it', 'it stands', 'a later read settles it, and the record refuses the write']) await t.test(end, async (t) => {
    const world = failedReadWorld(t);
    const repository = repositoryAt(join(world.root, 'repository'), { README: 'fixture\n' });
    const held = { host: realHost, state: world.state, repository, sink: world.sink };
    const path = await makeScratch({ ...held, base: join(world.root, 'scratch', 'rigger-2105'), role: 'engineer', card: 2105, dispatch: 'd-0' });
    const removal = () => removeScratch({ ...held, path, card: 2105, role: 'engineer', dispatch: 'd-0', escalated: false, record: () => world.events });
    await world.start({ scratch: path });
    world.scratches[0] = realpathSync(path);
    await world.advance(1000);
    world.fail('scratch');
    world.finish();
    await world.runsUntil(() => world.passes() === 2, 'no pass was made');
    assert.equal((await removal()).left.length, 1, 'a removal asked for meanwhile was not refused');
    assert.equal(existsSync(path), true);
    if (end !== 'it stands') world.heal('scratch');
    if (end.endsWith('write')) {
      t.after(() => chmodSync(world.state, 0o700));
      chmodSync(world.state, 0o500);
    }
    await world.settled();
    const goes = end === 'a later read settles it';
    assert.deepEqual([(await removal()).left.length, existsSync(path)], goes ? [0, false] : [1, true]);
  });
});

/** Each way L1 acts on a dispatch whose command has returned. */
const ACTS = ['a pass', "the card's group ending", 'a start'];

/**
 * Dispatch d-0 of `world`, whose command has returned once `go` has `by` act on it. `begins` is called as the act
 * first reads its group, and `reads` with each read from then on. Answers its directories and what the act has done.
 */
async function acts(world, by, { begins = () => {}, reads = () => {} } = {}) {
  const [{ group, escaped }] = world.models;
  const act = { begun: false, over: false };
  let run;
  if (by === 'a pass') {
    await world.start();
    await world.advance(1000);
    world.fail('workspace', undefined, 1);
    act.lets = world.keepsGroup(group);
    run = async () => { world.finish(); await world.settled(); };
  } else {
    world.table.delete(escaped);
    for (const [name, places] of [['work', world.workspaces], ['scratch', world.scratches]]) {
      const place = join(world.root, `${name}-earlier`);
      mkdirSync(place);
      places.push(place);
    }
    writeGroups(world.state, [{ group, started: STARTED, dispatch: 'd-0', card: 2105, workspace: world.workspaces[0], ...identityOf(world.workspaces[0]), scratch: { path: world.scratches[0], ...identityOf(world.scratches[0]) } }]);
    const given = { directory: world.state, sink: world.sink, host: world.host };
    run = () => (by === 'a start' ? killRecordedGroups(given) : endRecordedGroups({ ...given, ends: ({ card }) => card === 2105 })).catch((failure) => { act.failure = failure; });
  }
  Object.assign(act, { workspace: world.workspaces[0], scratch: world.scratches[0], go() { run().then(() => { act.over = true; }); } });
  world.onRead = (read) => {
    if (read.part === 'starts' && !act.begun) { act.begun = true; begins(); act.lets?.(); }
    if (act.begun) reads(read);
  };
  return act;
}

/** The processes the entries in `directory` name as signs. */
const signedIn = (directory) => readGroups(directory).flatMap(({ unended = [] }) => unended.map(({ pid }) => pid));

/** The record of `world` as it is now, in a directory of its own, as a start after this moment finds it. */
function recordNow(world, t) {
  const copy = join(realpathSync(temporaryDirectory('rigger-record-', { context: t })), 'state');
  cpSync(world.state, copy, { recursive: true });
  return copy;
}

// The defect: a listing by path taken for one of the dispatch's directory after another took that path, so another program is stopped, killed or named.
// Part of R-STATE-44, whose own test is above.
test('a directory whose path another takes as it is listed has nothing in it signalled or named, by a pass, a group ending or a start', { timeout: 120_000 }, async (t) => {
  for (const by of ACTS) for (const part of ['workspace', 'scratch']) for (const moment of ['before the first listing answers', 'before the second listing answers', 'after a listing, its identity then unreadable', 'its identity unreadable before any listing']) await t.test(`${by}: ${part}, ${moment}`, async (t) => {
    const world = failedReadWorld(t);
    const [ours, theirs] = [900_000_070, 900_000_080];
    const second = moment.startsWith('before the second');
    const unreadable = moment.includes('unreadable');
    const never = moment.endsWith('any listing');
    let taken = false;
    const { stat } = world.host;
    world.host.stat = (path, options) => {
      if (unreadable && taken && path === act.at) throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
      return stat(path, options);
    };
    const act = await acts(world, by, {
      begins() {
        if (second) world.runsProcess(ours, { cwd: act.at });
        if (never) { taken = true; world.runsProcess(theirs, { cwd: act.at }); }
      },
      reads({ part: read, args }) {
        if (read !== part || taken || args.includes('-p') !== second) return;
        taken = true;
        if (!unreadable) {
          renameSync(act.at, `${act.at}-gone`);
          mkdirSync(act.at);
          if (second) world.table.get(ours).cwd = `${act.at}-gone`;
        }
        world.runsProcess(theirs, { cwd: act.at, started: LATER });
      },
    });
    act.at = act[part];
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.equal(taken, true, 'the premise: the path was listed, or its identity could not be read');
    assert.deepEqual(world.signals.filter(({ target }) => target === theirs).map(({ name }) => name), [], 'a process no read showed to be the dispatch\'s was signalled');
    assert.ok(!signedIn(world.state).includes(theirs), 'the record names a process no read showed to be the dispatch\'s');
    // A start passes over a directory whose identity it cannot read before any listing, says so, and goes on (`R-STATE-10`).
    if (never && by === 'a start') assert.deepEqual([act.failure, world.recorded(), world.named('directory.skipped').map(({ directory }) => directory)], [undefined, [], [act.at]], 'the start did not go on');
    else if (unreadable) assert.ok(world.recorded().includes(`directory ${act.at}`), 'a directory whose identity no read showed was taken as read');
    if (!second) return;
    assert.ok(world.signals.some(({ target, name }) => target === ours && name === 'SIGSTOP'), 'the premise: the dispatch\'s process was stopped');
    assert.deepEqual([world.table.get(ours).state, signedIn(world.state)], ['S', [ours]], 'the dispatch\'s process was left stopped, or runs on with no sign');
  });
});

// The defect: a pid another program took before the stop dated by that program's start, and so killed as the dispatch's by the next pass or start.
// Part of R-STATE-44, whose own test is above.
test('a pid another program takes between a listing and the stop is not killed, by a pass, a group ending or a start', { timeout: 30_000 }, async (t) => {
  for (const by of ACTS) for (const read of ['pid=,lstart=', 'pid=,stat=']) await t.test(`${by}, where Rigger exits as the read of ${read} hangs`, async (t) => {
    const world = failedReadWorld(t);
    const pid = 900_000_070;
    let taken = false;
    let held = false;
    const act = await acts(world, by, {
      begins() { world.runsProcess(pid, { cwd: act.workspace }); },
      reads({ part, args }) { if (taken && !held && args.at(-1) === read && args.includes(String(pid))) { held = true; world.fail(part, HANGS, 1); } },
    });
    const { signal } = world.host;
    world.host.signal = (target, name) => {
      if (target === pid && name === 'SIGSTOP' && !taken) { taken = true; world.runsProcess(pid, { cwd: '/', started: LATER }); }
      return signal(target, name);
    };
    act.go();
    await world.runsUntil(() => held, 'the read was not made');
    await world.settles();
    exitCleanup();
    const copy = recordNow(world, t);
    world.onRead = () => {};
    world.healAll();
    await nextStart(world, copy);
    assert.deepEqual(world.signals.filter(({ target, name }) => target === pid && name === 'SIGKILL'), [], 'another program was killed');
    assert.equal(world.table.get(pid).state, 'S', 'another program was left stopped');
  });
  for (const by of ACTS) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const [pid, beside] = [900_000_070, 900_000_071];
    let taken = false;
    let again = false;
    const act = await acts(world, by, {
      begins() { for (const each of [pid, beside]) world.runsProcess(each, { cwd: act.workspace }); },
      reads({ args }) {
        // One not yet shown stopped has the census list the directory again.
        if (taken && !again && args.at(-1) === 'pid=,stat=' && args.join().includes(String(beside))) { again = true; world.table.get(beside).state = 'S'; }
      },
    });
    const { signal } = world.host;
    world.host.signal = (target, name) => {
      if (target === pid && name === 'SIGSTOP' && !taken) { taken = true; world.runsProcess(pid, { cwd: '/', started: LATER }); }
      return signal(target, name);
    };
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.deepEqual([taken, again], [true, true], 'the premise: the pid was taken, and the census listed the directory again');
    assert.deepEqual(world.signals.filter(({ target, name }) => target === pid && name === 'SIGKILL'), [], 'another program was killed');
    assert.equal(world.table.get(pid).state, 'S', 'another program was left stopped');
  });
});

// The defect: a member found after the bound on a kill taken for the dispatch's, with no read since that shows the group is still its own.
// Part of R-STATE-44, whose own test is above.
test('a group whose id another program takes as the last read after its kill begins has nothing in it signalled, and is named by pid alone only where no read says whose it is', { timeout: 30_000 }, async (t) => {
  for (const by of ACTS.slice(0, 2)) for (const answers of [true, false]) await t.test(`${by}, where the read that would confirm it ${answers ? 'answers' : 'fails'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    let first;
    let taken = false;
    const act = await acts(world, by, {
      begins() { world.runsProcess(group + 1, { group, outlives: true }); },
      reads({ part, args }) {
        if (part !== 'group' || taken || args.at(-1) !== 'pid=,stat=') return;
        first ??= world.clock.elapsed();
        if (world.clock.elapsed() < first + 10_000) return;
        taken = true;
        for (const pid of [group, group + 1]) world.table.delete(pid);
        world.runsProcess(group, { group, started: LATER });
        world.runsProcess(group + 2, { group, started: LATER });
        if (!answers) world.fail('starts');
      },
    });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.equal(taken, true, 'the premise: the id was taken 10 s after the kill');
    const sign = readGroups(world.state).flatMap(({ unended = [] }) => unended).find(({ pid }) => pid === group);
    // A group ending still holds the old leader's start time, which its last check of the signs shows is not this process's.
    if (answers || by !== ACTS[0]) assert.equal(sign, undefined, 'the record names another program');
    else assert.deepEqual([sign?.pid, sign?.started], [group, undefined], 'a process no read said was the dispatch\'s is not named, or is named with a start time');
    assert.equal(world.table.get(group).state, 'S', 'another program was signalled');
    // No read before the kill had listed this one, so nothing says Rigger tried to end it.
    assert.deepEqual(world.events.filter(({ pid }) => pid === group + 2), [], 'an event names a process of another program that no read before the kill had listed');
    assert.equal(world.table.get(group + 2).state, 'S', 'another program was signalled');
  });
});

// The defects: what a read or a signal showed held only until its step ends, so a failed read, Rigger's exit or its kill outright loses it.
// Part of R-STATE-44 and R-STATE-45, whose own tests are above.
test('what a read or a signal has shown is kept whatever then ends the step, by a pass, a group ending or a start', { timeout: 170_000 }, async (t) => {
  const ends = ['the next read fails', 'Rigger exits', 'Rigger is killed outright'];
  /** Ends the step held at a read as `how` says, with `then` done first, and has a start act on the record that leaves. */
  const endsStep = async (world, t, act, how, then = () => {}) => {
    await then();
    let directory = world.state;
    if (!how.startsWith('Rigger')) await world.runsUntil(() => act.over, 'the act did not end');
    else {
      if (how === 'Rigger exits') exitCleanup();
      directory = recordNow(world, t);
    }
    world.onRead = () => {};
    world.healAll();
    await nextStart(world, directory);
    return directory;
  };
  for (const by of ACTS) for (const how of ends) await t.test(`${by}: a group shown empty, where ${how}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    let held = false;
    const act = await acts(world, by, {
      begins() { for (const pid of [group, group + 1]) world.table.delete(pid); },
      reads({ part }) { if (part === 'workspace' && !held) { held = true; world.fail(part, how === ends[0] ? undefined : HANGS, 1); } },
    });
    act.go();
    await world.runsUntil(() => held, 'the act read no directory');
    const reaches = () => world.reads.filter(({ args }) => args.includes('-g')).length + world.signals.filter(({ target }) => target === -group).length;
    let before;
    let theirs;
    await endsStep(world, t, act, how, async () => { [theirs] = await taken(world, 'another program whose leader has ended'); before = reaches(); });
    assert.deepEqual([reaches() - before, world.isEnded(theirs)], [0, false], 'the group that took the id was read or signalled');
  });
  for (const by of ACTS) for (const [found, row] of [['Rigger may not signal', { refuses: true }], ['that leaves its directory as Rigger stops it', {}]]) for (const how of [...ends, 'every read answers']) {
    // Nothing but this memory names one that has left, so a kill of Rigger outright between the two loses it.
    if (row.refuses === undefined && how === 'Rigger is killed outright') continue;
    await t.test(`${by}: a process ${found}, where ${how}`, async (t) => {
      const world = failedReadWorld(t);
      const pid = 900_000_070;
      let stopped = false;
      let held = false;
      const { signal } = world.host;
      world.host.signal = (target, name) => {
        if (target === pid && name === 'SIGSTOP') { stopped = true; if (!row.refuses) world.table.get(pid).cwd = '/'; }
        return signal(target, name);
      };
      const act = await acts(world, by, {
        begins() { world.runsProcess(pid, { cwd: act.workspace, ...row }); },
        reads({ part, args }) {
          if (!stopped || held || !args.includes(String(pid))) return;
          held = true;
          if (how !== 'every read answers') world.fail(part, how === ends[0] ? undefined : HANGS, 1);
        },
      });
      act.go();
      await world.runsUntil(() => held || act.over, 'the process was not read');
      const directory = await endsStep(world, t, act, how);
      assert.equal(stopped, true, 'the premise: Rigger sent it the stop');
      assert.notEqual(world.table.get(pid)?.state, 'T', 'the process was left stopped');
      assert.ok(world.isEnded(pid) || signedIn(directory).includes(pid), 'the process runs on, and no sign names it');
      if (world.isEnded(pid)) return;
      world.table.delete(pid);
      await nextStart(world, directory);
      assert.deepEqual(readGroups(directory), [], 'the sign stayed once a read showed the process gone');
    });
  }
  for (const by of ACTS) await t.test(`${by}: a member that leaves the group just before its kill`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pid = 900_000_070;
    let left = false;
    const { signal } = world.host;
    world.host.signal = (target, name) => {
      if (target === -group && name === 'SIGKILL' && world.table.get(pid)?.group === group) { left = true; world.table.get(pid).group = pid; }
      return signal(target, name);
    };
    const act = await acts(world, by, { begins() { for (const each of [group + 1, pid]) world.runsProcess(each, { group }); } });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.equal(left, true, 'the premise: the group was killed as it left');
    assert.ok(world.isEnded(pid) || signedIn(world.state).includes(pid), 'the process runs on, and no sign names it');
  });
  for (const by of ACTS) await t.test(`${by}: a member that joins as the census lists its group, and leaves before the kill`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pid = group + 2;
    let joined = false;
    let left = false;
    const leaves = () => { left = true; Object.assign(world.table.get(pid), { group: pid, parent: 1 }); };
    const { signal } = world.host;
    world.host.signal = (target, name) => {
      if (target === -group && name === 'SIGKILL' && joined && !left) leaves();
      return signal(target, name);
    };
    const act = await acts(world, by, {
      begins() { world.runsProcess(group + 1, { group }); },
      reads({ part }) {
        if (part === 'group' && !joined) { joined = true; world.runsProcess(pid, { group, parent: group + 1 }); }
        // The read that confirms the group before its kill, which a start does not make.
        if (part === 'starts' && joined && !left) leaves();
      },
    });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.deepEqual([joined, left], [true, true], 'the premise: a read listed it, and it left');
    assert.ok(world.isEnded(pid) || signedIn(world.state).includes(pid), 'the process runs on, and no sign names it');
  });
  for (const unfinished of [false, true]) await t.test(`a start: a group shown empty is marked so before its directory is read, beside ${unfinished ? 'an entry only an unfinished write names' : 'another entry'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    let marks;
    const other = { group: group + 20, started: STARTED, dispatch: 'd-other', card: 7 };
    const act = await acts(world, 'a start', {
      begins() { for (const pid of [group, group + 1]) world.table.delete(pid); },
      reads({ part }) { if (part === 'workspace') marks ??= readGroups(world.state).map(({ dispatch, vacated }) => [dispatch, vacated]); },
    });
    const [entry] = readGroups(world.state);
    if (unfinished) writeFileSync(partialPath(world.state), JSON.stringify([entry, other]));
    else writeGroups(world.state, [entry, other]);
    act.go();
    await world.runsUntil(() => marks !== undefined, 'the start read no directory');
    assert.deepEqual(marks, [['d-0', true], ['d-other', undefined]]);
  });
  for (const by of ['a pass', "a stop's ending"]) await t.test(`${by}: a group shown empty, whose mark the record refuses until Rigger exits`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const refuse = () => chmodSync(world.state, 0o500);
    t.after(() => chmodSync(world.state, 0o700));
    const stop = new AbortController();
    let held = false;
    await world.start({ stopping: stop.signal });
    await world.advance(1000);
    world.fail('workspace', undefined, by === 'a pass' ? 1 : 0);
    world.keeps = by === 'a pass';
    let begun = false;
    world.onRead = ({ part, blocking }) => {
      if (!begun && part === 'starts') { begun = true; refuse(); for (const pid of [group, group + 1, group + 9]) world.table.delete(pid); }
      if (begun && part === 'workspace' && !held && !blocking) { held = true; world.fail(part, HANGS, 1); }
    };
    if (by === 'a pass') world.finish(); else stop.abort();
    await world.runsUntil(() => held, 'no directory was read');
    await world.settles();
    chmodSync(world.state, 0o700);
    assert.notEqual(readGroups(world.state)[0].vacated, true, 'the premise: the record refused the mark');
    exitCleanup();
    assert.deepEqual(readGroups(world.state).map(({ dispatch, vacated }) => [dispatch, vacated]), [['d-0', true]], 'the exit wrote the entry without the mark');
  });
  await t.test("a command's own ending: a group shown empty, whose mark the record refuses until any later read", async (t) => {
    let refused = 0;
    for (let at = 1, made = true; made; at += 1) {
      assert.ok(at < 60, 'fixture guard: the ending makes ever more reads');
      const world = failedReadWorld(t);
      const [{ group }] = world.models;
      t.after(() => chmodSync(world.state, 0o700));
      await world.start();
      await world.advance(1000);
      world.runsProcess(900_000_071, { cwd: world.scratches[0], refuses: true });
      let count = 0;
      world.onRead = ({ blocking }) => {
        if (blocking) return;
        if ((count += 1) === 1) { chmodSync(world.state, 0o500); for (const pid of [group, group + 1]) world.table.delete(pid); }
        if (count === at + 1) { if (readGroups(world.state)[0].vacated !== true) refused += 1; chmodSync(world.state, 0o700); }
      };
      world.finish();
      await world.settled();
      made = readGroups(world.state)[0].settled === true;
      // The record refuses the write that settles the dispatch in the last order alone.
      if (made) assert.equal(readGroups(world.state)[0].vacated, true, `the record allowed no write until read number ${at + 1}, and lost the mark`);
      // L1 then holds the sign in memory, until a start shows the process ended.
      else { world.table.delete(900_000_071); await nextStart(world); }
    }
    assert.ok(refused > 5, 'the premise: the record refused the mark');
  });
});

// The defect: a start that Rigger's exit cuts off leaving stopped a process it had stopped, which no later start resumes.
// Part of R-STATE-45, whose own test is above.
test('an exit during a start leaves no process stopped, and the start settles where Rigger runs on', { timeout: 60_000 }, async (t) => {
  const stat = 'pid=,stat=';
  for (const [id, { reads, leaves = false, recorded = false }] of Object.entries({
    'held before the second listing, still in its directory': { reads: stat },
    'held before the second listing, which has left its directory': { reads: stat, leaves: true },
    'held after the second listing, still in its directory': { reads: 'pid=,command=' },
    'held after the second listing, which has left its directory': { reads: 'pid=,command=', leaves: true },
    'recorded as descended, held as its start time is read again': { reads: 'pid=,lstart=', recorded: true },
  })) await t.test(`a process ${id}`, async (t) => {
    const world = failedReadWorld(t);
    const pid = world.runsProcess(900_000_070);
    let held = false;
    const act = await acts(world, 'a start', {
      reads({ part, args }) {
        if (held || world.table.get(pid).state !== 'T' || args.at(-1) !== reads || !args.includes(String(pid))) return;
        held = true;
        if (leaves) world.table.get(pid).cwd = '/';
        world.fail(part, HANGS, 1);
      },
    });
    if (recorded) writeGroups(world.state, readGroups(world.state).map((entry) => ({ ...entry, tracked: [{ pid, started: STARTED }] })));
    else world.table.get(pid).cwd = act.workspace;
    act.go();
    await world.runsUntil(() => held, 'the start held no process at that read');
    await world.settles();
    assert.equal(world.table.get(pid).state, 'T', 'the premise: the start holds it stopped');
    exitCleanup();
    assert.notEqual(world.table.get(pid)?.state, 'T', 'the exit left it stopped');
    assert.deepEqual(readGroups(world.state).map(({ dispatch }) => dispatch), ['d-0'], 'the record no longer names the dispatch');
    // A signal listener can keep Rigger running, and the start then goes on.
    await world.runsUntil(() => act.over, 'the start did not settle');
    assert.notEqual(world.table.get(pid)?.state, 'T', 'the start left it stopped');
    assert.ok(world.isEnded(pid) || signedIn(world.state).includes(pid), 'the process runs on, and no sign names it');
  });
});

// The defects: a read of the whole table that lists nothing taken for one that shows a process gone, or never counted as ended; and a blank row dropped.
// Part of R-STATE-43 and R-STATE-44, whose own tests are above.
test('a read that prints no row, or a blank one, shows no process gone and settles nothing', { timeout: 120_000 }, async (t) => {
  const blanks = { 'nothing, with status 1': { status: 1, stdout: '', stderr: '' }, 'nothing, with status 0': { status: 0, stdout: '', stderr: '' }, 'one blank line': { status: 0, stdout: '\n', stderr: '' } };
  for (const [printed, answer] of Object.entries(blanks)) {
    await t.test(`the tracker's, printing ${printed}, with a failure pending`, async (t) => {
      const world = failedReadWorld(t);
      await world.start();
      await world.advance(1000);
      world.fail('whole', undefined, 1);
      await world.advance(1000);
      await world.settles();
      world.fail('whole', answer);
      const at = firstFailed(world);
      await unstandingUntil(world, at + BOUND - 1);
      await world.advance(1);
      assert.deepEqual([world.standing(), world.recorded()], [['dispatch d-0'], ['dispatch d-0']]);
    });
    await t.test(`the tracker's, printing ${printed}, with none pending`, async (t) => {
      const world = failedReadWorld(t);
      await world.start();
      await world.advance(1000);
      world.fail('whole', answer);
      await unstandingUntil(world, world.clock.elapsed() + BOUND + 5000);
      world.heal('whole');
      await world.advance(1000);
      world.finish();
      await world.settled();
      assert.deepEqual([readGroups(world.state), world.events.filter(({ event }) => event.endsWith('.unread'))], [[], []], 'a read that ended was a failure');
    });
    for (const by of ACTS.slice(1)) await t.test(`the read of the whole table by ${by}, printing ${printed}, with a sign recorded and no failure`, async (t) => {
      const world = failedReadWorld(t);
      const pid = world.runsProcess(900_000_070);
      const act = await acts(world, by);
      const [entry] = readGroups(world.state);
      writeGroups(world.state, [{ ...entry, settled: true, unended: [{ pid, started: STARTED }] }]);
      world.fail('standing', answer);
      act.go();
      await world.runsUntil(() => act.over, 'the act did not end');
      assert.deepEqual([world.isEnded(pid), signedIn(world.state)], [false, [pid]], 'the sign of a process that runs on went');
    });
  }
  for (const part of ['group', 'starts', 'workspace', 'scratch', 'descendants']) await t.test(`the read of the ${part}, printing one blank line`, async (t) => {
    const world = failedReadWorld(t);
    let faulty = true;
    const [{ group }] = world.models;
    const act = await acts(world, 'a pass', { begins() { world.runsProcess(group + 1, { group }); }, reads({ part: read }) { if (faulty && read === part) { faulty = false; world.fail(part, blanks['one blank line'], 1); } } });
    // The pass reads the start of a process it finds in a directory.
    const pid = world.runsProcess(900_000_070, { cwd: act[part] ?? act.workspace });
    act.go();
    await world.runsUntil(() => !faulty, 'the pass did not read it');
    await world.settles();
    assert.equal(world.ended, 0, 'the read settled the failure');
    await settlesClean(world);
    assert.ok(world.isEnded(pid), 'the process was left running');
  });
});

/**
 * Dispatch d-0 of two, whose own whole-table reads fail as it ends, while the next one, made for the other, shows a child of its group's member that no read
 * had. That read answers only once the ending has emptied the group, and `changes` alters the table just before it does. With `waits` the ending
 * is then still waiting on a read of its directory, which hangs. Answers once d-0 settles.
 */
async function lateTableRead(t, { waits = false, changes }) {
  const world = failedReadWorld(t, { count: 2 });
  await world.start();
  await world.start();
  await world.advance(1000);
  const [{ group }] = world.models;
  const child = group + 62;
  const row = (pid) => { const each = world.table.get(pid); return `${pid} ${each.parent} ${each.group} ${each.started}`; };
  const whole = () => `${[...world.table.keys()].map(row).join('\n')}\n`;
  let wholes = 0;
  let shown = false;
  let release;
  const answer = { hold(done) { release = done; }, status: 0, stdout: '', stderr: '' };
  world.fail('whole', undefined, 2);
  world.fail('group', HANGS, 1);
  if (waits) world.fail('scratch', HANGS, 1);
  world.onRead = ({ part }) => {
    if (part === 'whole' && (wholes += 1) === 3) {
      assert.ok(world.reads.some((read) => read.part === 'group'), 'the premise: the read began after the ending\'s own last one');
      shown = true;
      world.fail('whole', answer, 1);
      answer.stdout = whole();
    }
    if (part === 'group' && !world.table.has(child) && !shown) world.runsProcess(child, { parent: group + 1 });
  };
  world.finish();
  await world.runsUntil(() => shown, 'no read was made for the other dispatch');
  await world.runsUntil(() => world.reads.some(({ part }) => part === 'scratch'), 'the ending did not go on');
  await world.settles();
  if (waits) assert.equal(world.ended, 0, 'the premise: the ending still waits');
  changes(world, group, child);
  answer.stdout = whole();
  release();
  await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
  return { world, group, child, signalled: (pid) => world.signals.some(({ target }) => target === pid) };
}

// The defect: a whole-table read made for another dispatch taken to show what the group of one still ending holds, so another program is signalled or named.
// Part of R-STATE-44, whose own test is above.
test('a whole-table read made for another dispatch has nothing signalled or named in a group that has passed to another program', { timeout: 60_000 }, async (t) => {
  for (const leaderless of [false, true]) await t.test(`it answers after the ending has settled, with the group another's${leaderless ? ' and its leader gone' : ''}`, async (t) => {
    const { world, group, child, signalled } = await lateTableRead(t, { changes(world, group, child) {
      const parent = leaderless ? group + 5 : group;
      world.runsProcess(parent, { group, started: LATER });
      world.runsProcess(child, { parent, started: LATER });
    } });
    assert.deepEqual([world.isEnded(child), signalled(child)], [false, false], 'another program was signalled');
    if (!leaderless) assert.deepEqual([world.isEnded(group), world.recorded()], [false, []], 'another program was signalled or named');
  });
  // The host's clock may have been moved back since, so another program can read as started before the recorded leader.
  for (const leaderless of [false, true]) await t.test(`it answers as the ending waits on its directory, with the group emptied and then another's${leaderless ? ' and its leader gone' : ''}, reading as started before the recorded leader`, async (t) => {
    const other = (group) => (leaderless ? group + 5 : group);
    const { world, group, signalled } = await lateTableRead(t, { waits: true, changes(world, group) {
      world.runsProcess(other(group), { group, started: 'Thu Oct 29 11:59:59 2026' });
    } });
    assert.deepEqual([world.isEnded(other(group)), signalled(other(group))], [false, false], 'another program was signalled');
    assert.equal(world.events.some(({ event, pid }) => event.endsWith('.unended') && pid === other(group)), false, 'another program was named as not ended');
  });
});

// The defect: what only a group's number ties to the dispatch taken for its own, once a read made for it has shown another leader there.
// Part of R-STATE-44, whose own test is above.
test('G1: once a read made for the dispatch shows another leader, a later one ties nothing to it by the group, and still what descends from a process it tracked', { timeout: 60_000 }, async (t) => {
  /**
   * Two dispatches whose commands return together, the first's last: the read each queues for its ending serves both, since the first still waits on its own.
   * `shown(1)` is called as the first of the two is made and `shown(2)` as the second is. Answers once dispatch d-0 settles.
   */
  const reads = async (t, before, shown) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start();
    await world.advance(2000);
    const [{ group, escaped }] = world.models;
    const ids = { world, group, escaped, member: group + 61, child: group + 62 };
    await before(ids);
    let wholes = 0;
    world.onRead = ({ part }) => {
      if (part !== 'whole' || (wholes += 1) > 2) return;
      if (wholes === 2) assert.equal(entryOf(world, 'd-0').vacated, true, 'the premise: a read made for the dispatch showed the group another\'s');
      shown(wholes, ids);
    };
    world.finish(1);
    world.finish();
    await world.runsUntil(() => world.events.some(({ event, dispatch }) => event === 'dispatch.end' && dispatch === 'd-0'), 'the dispatch did not settle');
    assert.ok(wholes >= 2, 'the premise: two reads were made for it once its command had returned');
    return { ...ids, signalled: (pid) => world.signals.some(({ target }) => Math.abs(target) === pid) };
  };
  const taken = ({ world, group, member }) => { world.table.delete(group + 1); for (const pid of [group, member]) world.runsProcess(pid, { group, started: LATER }); };
  for (const [whose, own] of [['a member of the group', false], ['a child of its leader\'s pid', false], ['a child of a member', false], ['a child of a tracked process', true]]) await t.test(`its leader has gone, and the later read shows ${whose}`, async (t) => {
    const { world, member, child, escaped, signalled } = await reads(t, () => {}, (nth, ids) => {
      if (nth === 1) { taken(ids); return; }
      ids.world.table.delete(ids.group);
      const at = { 'a member of the group': { group: ids.group }, 'a child of its leader\'s pid': { parent: ids.group }, 'a child of a member': { parent: ids.member }, 'a child of a tracked process': { parent: ids.escaped } }[whose];
      ids.world.runsProcess(ids.child, { started: LATER, ...at });
    });
    assert.deepEqual([signalled(member), world.isEnded(member), signalled(child), world.isEnded(child)], [false, false, own, own]);
    assert.deepEqual([world.isEnded(escaped), world.recorded()], [true, []], 'a tracked descendant runs on, or another program is named');
    assert.equal(world.events.some(({ pid }) => pid === member || (!own && pid === child)), false, 'the event record names another program');
  });
  await t.test('a read had shown a child of the dispatch\'s own member before the group was another\'s', async (t) => {
    const { world, member, child } = await reads(t, async ({ world, group, child }) => {
      world.runsProcess(child, { parent: group + 1 });
      await world.advance(1000);
    }, (nth, ids) => {
      if (nth === 1) { taken(ids); ids.world.table.get(ids.child).parent = 1; } else { ids.world.table.delete(ids.group); ids.world.table.get(ids.member).group = ids.member; }
    });
    assert.deepEqual([world.isEnded(child), world.isEnded(member), world.recorded()], [true, false, []]);
  });
});

// The defects: a pass that takes a group with no leader for the dispatch's by its number alone, or one that leaves the dispatch's own running.
// Part of R-STATE-44, whose own test is above.
test('a pass whose read lists no live leader ends the group where it knows a process there from the last read that confirmed it, and otherwise signals nothing', { timeout: 60_000 }, async (t) => {
  for (const { knows, by, ends } of [
    { knows: 'its member, alive', by: 'member', ends: true },
    { knows: 'its member, a zombie', by: 'zombie', ends: true },
    { knows: 'one that joined it as the command ran, which only a later read of the whole table listed', by: 'table', ends: true },
    { knows: 'one that only a later read of the whole table listed, as the command ran and a moved clock gave each process another start', by: 'moved', ends: true },
    { knows: 'one that joined it before an earlier pass, whose read listed it', by: 'pass', ends: true },
    { knows: 'none', ends: false },
    { knows: 'none, though one there has the number of a member', by: 'another start', ends: false },
  ]) await t.test(`it knows ${knows}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const [member, joined, last] = [group + 1, group + 70, ['pass', 'table', 'moved'].includes(by) ? group + 71 : group + 70];
    const whole = by === 'table' || by === 'moved';
    const start = by === 'moved' ? { started: LATER } : {};
    let from;
    const act = await acts(world, 'a pass', { begins() {
      from = world.signals.length;
      if (by === 'member' || by === 'pass') world.runsProcess(member, { group });
      if (by === 'zombie') world.runsProcess(member, { group, state: 'Z', kept: true });
      if (by === 'another start') world.runsProcess(member, { group, started: LATER });
      world.runsProcess(joined, { group, ...start });
      if (whole) world.runsProcess(last, { group, ...start });
      if (by !== 'pass') return;
      // The first pass confirms the group with both, and can read no more of it, so it kills nothing.
      let starts = 0;
      const { onRead } = world;
      world.onRead = (read) => {
        if (read.part === 'starts' && (starts += 1) === 1) world.fail('starts', undefined, 1);
        onRead(read);
      };
    } });
    if (whole) {
      if (by === 'moved') for (const row of world.table.values()) if (row.group === group) row.started = LATER;
      // Exited and never reaped, so the command's own ending leaves it there for the pass.
      world.runsProcess(joined, { group, state: 'Z', kept: true, ...start });
      await world.advance(1000);
    }
    act.go();
    if (by === 'pass') {
      await world.runsUntil(() => world.passes() >= 1, 'no pass was made');
      // The one the pass listed is ended by its own number too, so only another that has joined since shows whether the group is.
      world.table.delete(member);
      world.runsProcess(last, { group });
    }
    let stood;
    await world.runsUntil(() => {
      if (stood === undefined && world.standing().length > 0) stood = world.clock.elapsed();
      return act.over;
    }, 'the act did not end');
    assert.deepEqual([joined, last].map(world.isEnded), [ends, ends]);
    if (ends) { assert.deepEqual(world.recorded(), []); return; }
    assert.deepEqual(world.signals.slice(from).filter(({ target }) => [-group, joined, member].includes(target)), [], 'it was signalled');
    assert.equal(stood, firstFailed(world) + BOUND, 'the unread group did not stand at its bound');
    assert.deepEqual(world.recorded().filter((sign) => !sign.startsWith('directory ')), [`group ${group}`, ...(by === undefined ? [] : [`process ${member}`]), `process ${joined}`]);
  });
});

/** Has every signal asked for through `world` from now until the answer is called be that of a Rigger that then exits: from its exit on, its calls find no process there. */
const exiting = (world) => {
  const { signal, spawnSync } = world.host;
  let exited = false;
  // Each read of the exit's own takes time, so its wait on a process that outlives its kill comes to its bound.
  world.host.spawnSync = (...call) => { if (!exited) world.clock.advance(world.clock.elapsed() + 5); return spawnSync(...call); };
  world.host.signal = (...sent) => { if (exited) throw Object.assign(new Error('kill ESRCH'), { code: 'ESRCH' }); return signal(...sent); };
  return () => {
    // Node reaps no child while the exit's cleanup runs, so a leader still there stays, exited, until Rigger has gone.
    const leader = world.table.get(world.models[0].group);
    if (leader !== undefined) leader.kept = true;
    exitCleanup();
    exited = true;
    if (leader !== undefined) leader.kept = false;
    world.healAll();
    world.host.signal = signal;
  };
};

// The defect: an exit whose read after its kill left out a live process took the group for ended, so the next start began new work beside that process.
// Part of R-STATE-46, whose own test is above.
test('an exit marks its group as gone only where a signal finds nothing in it, whatever its reads after its kill list', { timeout: 60_000 }, async (t) => {
  const exited = (group) => ({ status: 0, stdout: `${group + 9} Z 9\n`, stderr: '' });
  for (const { lists, answer } of [
    { lists: 'list what is there' },
    { lists: 'list nothing', answer: () => ({ status: 1, stdout: '', stderr: '' }) },
    { lists: 'list an exited process alone', answer: exited },
    { lists: 'fail', answer: () => failing('the kernel table could not be read') },
  ]) for (const survives of [true, false]) await t.test(`they ${lists}, and ${survives ? 'a process the entry knows outlived the kill' : 'the group has gone'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group, escaped }] = world.models;
    const [member, other] = [group + 1, group + 60];
    await world.start();
    await world.advance(1000);
    world.table.delete(escaped);
    world.fail('whole');
    await world.advance(1000);
    world.table.get(member).outlives = survives;
    world.fail('whole', HANGS, 1);
    world.finish();
    await world.settles();
    assert.equal(world.reads.at(-1).part, 'whole', 'the premise: the ending waits for that read');
    world.healAll();
    const leaves = exiting(world);
    const { spawnSync } = world.host;
    let asked = 0;
    world.host.spawnSync = (tool, args, options) => {
      const read = spawnSync(tool, args, options);
      if (args.at(-1) !== 'pid=,stat=,xstat=' || !world.signals.some(({ target, name }) => target === -group && name === 'SIGKILL')) return read;
      asked += 1;
      return answer?.(group) ?? read;
    };
    leaves();
    world.host.spawnSync = spawnSync;
    assert.deepEqual([asked > 0, world.isEnded(member)], [true, !survives], 'the premise: the exit read the group after its kill');
    const directory = recordNow(world, t);
    const [{ members, vacated }] = readGroups(directory);
    assert.ok(members.some(({ pid }) => pid === member), 'the premise: the entry knows the process');
    assert.equal(vacated === true, !survives, 'whether the entry says that its group has gone');
    if (survives) world.table.get(member).outlives = false;
    else { for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid); world.runsProcess(other, { group, started: LATER }); }
    const from = world.signals.length;
    const refused = await nextStart(world, directory);
    if (survives) { assert.ok(refused !== undefined || world.isEnded(member), 'the start went on beside the dispatch\'s own process'); return; }
    assert.deepEqual([world.signals.slice(from).filter(({ target }) => [-group, other].includes(target)), world.isEnded(other)], [[], false], 'another program was signalled');
    assert.equal(refused, undefined, 'the start refused to go on, though the exit had found the group gone');
  });
});

// The defects: a start or a group ending that ends another program by the number its group now has, and one that leaves the dispatch's own running.
// proves R-STATE-56
test('a start and the card\'s group ending signal a group whose leader has gone only where its entry says a process there is the dispatch\'s, or has no `members`', { timeout: 120_000 }, async (t) => {
  /** Has a process that began with the dispatch, and one started from it since, alone run in the group. No sign names the second, so only a signal to the group ends it. */
  const leavesOwn = (world, group, own) => {
    for (const pid of [group, group + 9]) world.table.delete(pid);
    world.runsProcess(group + own, { group, ...(own === 1 ? {} : { started: LATER }) });
    world.runsProcess(group + 60, { group, started: LATER });
    return group + 60;
  };
  /** Has another program's process alone run in the group, whose leader has gone. */
  const anothers = (world, group) => {
    for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
    return world.runsProcess(group + 60, { group, started: LATER });
  };
  const stopped = (arrange = () => {}) => async (world, group) => {
    const stop = new AbortController();
    const exits = exiting(world);
    let exited = false;
    await world.start({ stopping: stop.signal });
    await world.advance(2000);
    world.table.delete(world.models[0].escaped);
    world.onRead = ({ part }) => {
      if (exited || part === 'other') return;
      arrange(world, group);
      exited = true;
      exits();
      world.fail(part, HANGS, 1);
    };
    stop.abort();
    await world.runsUntil(() => exited, 'the stop made no read');
  };
  const outlives = (world, group) => { world.table.get(group + 1).outlives = true; };
  /** Each way Rigger leaves an entry, `leaves`, and what then acts on it. */
  const WAYS_LEFT = [
    { id: 'a start after an exit that ended the whole group during a stop', leaves: stopped(), only: 'another' },
    { id: 'a start after an exit that ended the whole group during a stop, though a process outside it outlived that for a while', leaves: stopped((world) => {
      world.runsProcess(world.models[0].escaped, { parent: world.models[0].group + 1 });
      world.table.get(world.models[0].escaped).outlives = true;
    }), only: 'another' },
    { id: 'a start after an exit during a stop, whose kill one process outlived', leaves: stopped(outlives) },
    { id: 'a start after an exit during a stop, whose reads of the group failed', leaves: stopped((world, group) => { outlives(world, group); world.exitReadsHang(); }) },
    { id: 'a start after an exit as the command ran, whose kill one process outlived', leaves: async (world, group) => {
      const exits = exiting(world);
      await world.start();
      await world.advance(2000);
      world.table.delete(world.models[0].escaped);
      outlives(world, group);
      exits();
    } },
    ...['a start', "the card's group ending"].map((by) => ({ id: `${by} after passes that refused the group`, by, only: 'another', refused: true, leaves: async (world, group) => {
      const act = await acts(world, 'a pass', { begins: () => anothers(world, group) });
      act.go();
      await world.runsUntil(() => act.over, 'the dispatch did not settle');
      assert.ok(world.recorded().includes(`group ${group}`), 'the premise: the passes refused the group');
    } })),
    { id: 'a start after passes whose one good read of the group listed a process that had joined it, beside one they knew', only: 'own', leaves: async (world, group) => {
      const act = await acts(world, 'a pass', { begins() {
        world.runsProcess(group + 1, { group });
        world.runsProcess(group + 2, { group, started: LATER });
        // The passes end each by its own pid too, so each outlives that.
        for (const pid of [group + 1, group + 2]) world.table.get(pid).outlives = true;
        let starts = 0;
        const { onRead } = world;
        world.onRead = (read) => { if (read.part === 'starts' && (starts += 1) > 1) world.fail('starts', undefined, 1); onRead(read); };
      } });
      act.go();
      await world.runsUntil(() => act.over, 'the dispatch did not settle');
      assert.deepEqual([group + 1, group + 2].map(world.isEnded), [false, false], 'the premise: the passes ended neither');
      world.table.delete(group + 1);
      world.onRead = () => {};
    }, own: 2 },
    ...['a start', "the card's group ending"].map((by) => ({ id: `${by} after a stop gave up a group whose reads failed for 30 s, so the entry has no \`members\``, by, known: false, leaves: async (world, group) => {
      const stop = new AbortController();
      await world.start({ stopping: stop.signal });
      await world.advance(1000);
      world.table.delete(world.models[0].escaped);
      world.fail('starts');
      stop.abort();
      await world.runsUntil(() => world.ended === 1, 'the stop did not give up');
      assert.deepEqual(readGroups(world.state).map(({ settled }) => settled), [undefined], 'the premise: the entry is not settled');
      world.healAll();
      world.finish();
      await world.advance(1000);
    } })),
    ...[false, true].map((empty) => ({ id: `a start after an exit that ${empty ? 'found the group empty' : 'ended the whole group'} as an ending waited for its last read of the table`, only: 'another', begins: true, leaves: async (world, group) => {
      const exits = exiting(world);
      await world.start();
      await world.advance(1000);
      world.table.delete(world.models[0].escaped);
      world.fail('whole');
      await world.advance(1000);
      world.fail('whole', HANGS);
      world.finish();
      await world.settles();
      assert.equal(world.reads.at(-1).part, 'whole', 'the premise: the ending waits for that read');
      world.healAll();
      if (empty) for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
      exits();
    } })),
    { id: 'a start after an exit that ended the whole group as the command ran, once a read of the table had failed', only: 'another', leaves: async (world, group) => {
      const exits = exiting(world);
      await world.start();
      await world.advance(1000);
      world.table.delete(world.models[0].escaped);
      world.fail('whole');
      await world.advance(1000);
      assert.ok(world.pendingBefore(), 'the premise: a read failed');
      world.healAll();
      exits();
      assert.ok(world.isEnded(group + 1), 'the premise: the exit ended the group');
    } },
    ...[false, true].map((empty) => ({ id: `a start after an exit that ${empty ? 'found empty' : 'ended'} the whole group of a preparation command`, only: 'another', begins: empty || undefined, leaves: async (world, group) => {
      const exits = exiting(world);
      world.prepare('d-0', new AbortController().signal).then(() => {}, () => {});
      await world.settles();
      await world.advance(1000);
      assert.equal(readGroups(world.state).length, 1, 'the premise: the record names it');
      // Its leader, Rigger's child, has exited and been reaped, with no word of it to Rigger yet.
      if (empty) for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
      exits();
      assert.ok(world.isEnded(group + 1), 'the premise: nothing of the group runs');
    } })),
    { id: 'a start after an exit before any read listed the group of a preparation command, whose kill one process outlived', only: 'another', begins: false, leaves: async (world, group) => {
      const exits = exiting(world);
      world.prepare('d-0', new AbortController().signal).then(() => {}, () => {});
      await world.settles();
      outlives(world, group);
      exits();
      assert.deepEqual(readGroups(world.state).map(({ members }) => members), [[{ pid: group, started: STARTED }]], 'the premise: the entry knows the leader alone');
    } },
    { id: 'a start after an exit between passes, whose kills one process outlived', leaves: async (world, group) => {
      const exits = exiting(world);
      await world.start();
      await world.advance(2000);
      world.table.delete(world.models[0].escaped);
      outlives(world, group);
      world.fail('workspace');
      world.finish();
      await world.runsUntil(() => world.passes() >= 1, 'no pass was made');
      await world.settles();
      exits();
    } },
    { id: 'a start after a hard kill as a failure was pending', leaves: async (world, group, t) => {
      await world.start();
      await world.advance(2000);
      world.table.delete(world.models[0].escaped);
      outlives(world, group);
      world.fail('workspace');
      world.finish();
      await world.runsUntil(() => readGroups(world.state).some(({ unread = [] }) => unread.length > 0), 'the entry does not name the failure');
      return recordNow(world, t);
    } },
  ];
  for (const { id, by = 'a start', leaves, only, refused, begins, known = true, own = 1 } of WAYS_LEFT) for (const whose of only === undefined ? ['another', 'own'] : [only]) await t.test(`${id}, the group ${whose === 'own' ? 'still the dispatch\'s' : 'another program\'s'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const directory = await leaves(world, group, t) ?? recordNow(world, t);
    world.healAll();
    assert.deepEqual(readGroups(directory).map(({ members, vacated }) => [members !== undefined, vacated === true]), [[known, begins === true]], 'whether the entry says what its group is known by, and that its id has left the dispatch');
    world.table.delete(world.models[0].escaped);
    const pid = refused ? group + 60 : whose === 'own' ? leavesOwn(world, group, own) : anothers(world, group);
    const from = world.signals.length;
    let failure;
    if (by === 'a start') failure = await nextStart(world, directory);
    else { const ending = groupEnding(world); await world.runsUntil(() => ending.settled, 'the group ending did not settle'); }
    const sent = world.signals.slice(from).filter(({ target }) => [-group, pid].includes(target));
    if (whose === 'own') assert.deepEqual([world.isEnded(pid), world.isEnded(group + own)], [true, true], 'the dispatch\'s own process was left running');
    // Its command may still run there, so the start times alone say whose the group is, and they cannot tell this program from the dispatch's.
    else if (!known) assert.ok(world.isEnded(pid), 'an entry without `members` did not keep the older check');
    else assert.deepEqual([sent, world.isEnded(pid)], [[], false], 'another program was signalled');
    if (begins) assert.equal(failure, undefined, 'the start refused to go on, though the exit had shown the group empty');
    if (begins === false) assert.notEqual(failure, undefined, 'the start went on beside a process that may be the dispatch\'s');
  });
  // A group ending reads on from the entry it was given, so what it learned of the group has to reach the next start.
  for (const cut of ['its next read fails', 'Rigger exits']) await t.test(`a start after a group ending whose read listed a new process beside one the entry knew, before ${cut}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group, escaped }] = world.models;
    const [known, joined, later] = [group + 1, group + 62, group + 63];
    await world.start();
    await world.advance(1000);
    world.table.delete(escaped);
    world.fail('group');
    world.keepsGroup(group);
    world.finish();
    await world.settled();
    world.healAll();
    for (const pid of [group, group + 9]) world.table.delete(pid);
    world.runsProcess(known, { group });
    world.runsProcess(joined, { group, parent: known, started: LATER });
    let [starts, over] = [0, false];
    const exits = exiting(world);
    world.onRead = ({ part }) => {
      if (part !== 'starts' || (starts += 1) !== 2) return;
      over = true;
      // The exit kills the group too, so the new process outlives that.
      if (cut === 'Rigger exits') { world.table.get(joined).outlives = true; exits(); world.table.get(joined).outlives = false; }
      world.fail('starts', cut === 'Rigger exits' ? HANGS : undefined, 1);
    };
    const ending = groupEnding(world);
    await world.runsUntil(() => (cut === 'Rigger exits' ? over : ending.settled), 'the group ending did not come to that read');
    assert.deepEqual([over, world.isEnded(joined)], [true, false], 'the premise: a second read was made, and the new process runs on');
    assert.ok(readGroups(world.state)[0].members.some(({ pid }) => pid === joined), 'the entry does not know the group by the new process');
    world.table.delete(known);
    world.runsProcess(later, { group, parent: 1, started: LATER });
    await nextStart(world, recordNow(world, t));
    assert.deepEqual([joined, later].map(world.isEnded), [true, true], 'the dispatch\'s own process was left running');
  });
  await t.test('a start that cannot tell whose the group is, and ends the one process there by its directory, starts no work, and the next start does', async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const exits = exiting(world);
    await world.start();
    await world.advance(1000);
    world.fail('workspace');
    world.keepsGroup(group);
    world.finish();
    await world.runsUntil(() => world.passes() >= 1 || world.ended === 1, 'no pass was made');
    await world.settles();
    world.healAll();
    exits();
    for (const pid of [...world.table.keys()]) if (pid !== 1) world.table.delete(pid);
    const pid = world.runsProcess(group + 62, { group, started: LATER, cwd: world.workspaces[0] });
    const failure = await nextStart(world);
    assert.deepEqual([world.isEnded(pid), failure !== undefined, world.recorded().includes(`group ${group}`)], [true, true, true], 'the start did not end it, or went on without a read of the group');
    assert.deepEqual([await nextStart(world), readGroups(world.state)], [undefined, []], 'the next start refused, though nothing of the dispatch runs');
  });
  for (const members of [{}, [{}], [{ pid: 0, started: STARTED }], [{ pid: 7 }]]) await t.test(`a start refuses a record whose entry has the \`members\` ${JSON.stringify(members)}`, async (t) => {
    const world = failedReadWorld(t);
    await acts(world, 'a start');
    writeGroups(world.state, readGroups(world.state).map((held) => ({ ...held, members })));
    assert.match((await nextStart(world))?.message ?? 'it went on', /cannot be read as entries/);
    assert.deepEqual(world.signals, []);
  });
  // The entries themselves, marked neither `settled` nor `vacated`, whose group lists no process that started before its leader.
  for (const by of ACTS.slice(1)) for (const { entry, members, ends } of [
    { entry: 'has no `members`', ends: true },
    { entry: 'has `members` that list a process alive there', members: [0, 60], ends: true },
    { entry: 'has `members` that list the leader alone', members: [0], ends: false },
    { entry: 'has `members` that list a process there at another start', members: [0, 60], other: true, ends: false },
  ].map((row) => ({ ...row, members: row.members?.map((at) => (group) => ({ pid: group + at, started: at === 0 || row.other ? STARTED : STARTED + 3600 })) }))) await t.test(`${by} on an entry that ${entry} ${ends ? 'ends' : 'signals nothing in'} the group`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const act = await acts(world, by);
    for (const pid of [group, group + 1]) world.table.delete(pid);
    const pid = world.runsProcess(group + 60, { group, started: LATER });
    writeGroups(world.state, readGroups(world.state).map((held) => ({ ...held, ...(members === undefined ? {} : { members: members.map((each) => each(group)) }) })));
    assert.deepEqual(readGroups(world.state).map(({ settled, vacated }) => [settled, vacated]), [[undefined, undefined]], 'the premise: the entry has neither mark');
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.deepEqual([world.signals.some(({ target }) => target === -group), world.isEnded(pid)], [ends, ends]);
    assert.deepEqual(world.recorded(), ends ? [] : [`group ${group}`, `process ${pid}`]);
  });
});

// The defect: a read that lists the leader not kept as what a pass knows the group by, where it began before the group was made, so the dispatch's own is left running.
// Part of R-STATE-44, whose own test is above.
test('a pass ends a group it knows only by a read that began before the group was made and listed its leader', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t, { count: 2 });
  const [, { group }] = world.models;
  const [listed, last] = [group + 60, group + 61];
  await world.start();
  let release;
  const answer = { hold(done) { release = done; }, status: 0, stdout: '', stderr: '' };
  world.fail('whole', answer, 1);
  await world.advance(1000);
  assert.ok(release, 'the premise: a read of the whole table is under way');
  await world.start();
  // Exited and never reaped, so the command's own ending leaves it there for the pass.
  world.runsProcess(listed, { group, state: 'Z', kept: true });
  answer.stdout = [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('');
  release();
  await world.settles();
  assert.equal(world.reads.filter(({ part }) => part === 'whole').at(-1).at, 1000, 'the premise: no later read of the whole table has begun');
  world.fail('workspace', undefined, 1);
  let joined = false;
  world.onRead = ({ part }) => { if (part === 'starts' && !joined) { joined = true; world.runsProcess(last, { group }); } };
  world.finish(1);
  await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
  assert.deepEqual([joined, world.isEnded(last), world.recorded()], [true, true, []], 'the dispatch\'s own process was left running');
});

// The defects: a pass that signals a group in which it reads nothing alive, or one that leaves such a group unread, so new work waits until a zombie is reaped.
// Part of R-STATE-44, whose own test is above.
test('a pass whose read lists only exited processes signals nothing in the group and leaves no sign, whether or not it knows one of them', { timeout: 30_000 }, async (t) => {
  for (const [knows, pid, started] of [['it knows one', 1, 'Thu Oct 29 12:00:00 2026'], ['it knows none', 70, LATER]]) await t.test(knows, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    let [listed, from] = [undefined, undefined];
    const act = await acts(world, 'a pass', { begins() {
      from = world.signals.length;
      world.runsProcess(group + pid, { group, started, state: 'Z', kept: true });
      world.table.delete(group + 9);
      listed = [...world.table.values()].filter((row) => row.group === group).map((row) => row.pid);
    } });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.deepEqual(listed, [group + pid], 'the premise: the pass reads it alone');
    assert.deepEqual(world.signals.slice(from).filter(({ target, name }) => name !== 0 && [-group, group + pid].includes(target)), [], 'the group was signalled');
    assert.deepEqual([world.recorded(), world.standing(), world.passes()], [[], [], 1], 'the group was left unread, or a sign is left');
  });
});

// The defect: a pass's read that lists nothing alive refreshing what the next read is compared with, though it proves nothing about whose the group is.
// Part of R-STATE-44, whose own test is above.
test('an exited process that only a read listing nothing alive showed ties the group to the dispatch at no later read, though that read listed one the pass knows', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const [known, exited, joined] = [group + 1, group + 60, group + 61];
  const act = await acts(world, 'a pass', { begins() {
    world.runsProcess(known, { group, state: 'Z', kept: true });
    world.runsProcess(exited, { group, started: LATER, state: 'Z', kept: true });
    world.table.delete(group + 9);
  } });
  world.fail('workspace', undefined, 3);
  let [starts, from] = [0, undefined];
  const { onRead } = world;
  world.onRead = (read) => {
    if (read.part === 'starts' && (starts += 1) === 2) {
      assert.deepEqual([...world.table.values()].filter((row) => row.group === group).map((row) => [row.pid, row.state]), [[known, 'Z'], [exited, 'Z']], 'the premise: the first read listed the two alone');
      from = world.signals.length;
      world.table.delete(known);
      world.runsProcess(joined, { group, started: LATER });
    }
    onRead(read);
  };
  act.go();
  await world.runsUntil(() => act.over, 'the act did not end');
  assert.ok(from !== undefined && world.table.has(exited), 'the premise: a second read listed the exited process beside a live one');
  assert.deepEqual([world.signals.slice(from).filter(({ target, name }) => name !== 0 && [-group, joined].includes(target)), world.isEnded(joined)], [[], false], 'the group was signalled');
  assert.ok(world.recorded().includes(`group ${group}`), 'the group was not left unread');
});

// The defects: an exited process of another program's, which the ending's own read of the whole table was the first to list, taken for proof of the group by a
// pass, or a live one, or its child, that a pass kills by its own pid on that read alone.
// Part of R-STATE-44, whose own test is above.
// proves R-STATE-56
test('a pass signals nothing in a group whose number another program took before the ending first read, whether or not that read listed what is there', { timeout: 30_000 }, async (t) => {
  for (const hangs of [false, true]) for (const joins of ['as', 'after']) await t.test(`the ending's first read of the whole table ${hangs ? 'hangs, and its next one lists it' : 'lists it'}, and a live process joins ${joins} a pass first reads the group`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group, escaped }] = world.models;
    const [other, exited] = [group + 61, group + 60];
    await world.start();
    await world.start();
    await world.advance(2000);
    world.table.delete(escaped);
    world.fail('scratch', undefined, 6);
    if (hangs) world.fail('whole', HANGS, 1);
    let [taken, listed, starts, joined] = [false, false, 0, undefined];
    world.finish();
    world.onRead = ({ part }) => {
      if (!taken) {
        taken = true;
        for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
        world.runsProcess(exited, { group, started: LATER, state: 'Z', kept: true });
      }
      if (part === 'whole' && starts === 0) listed = true;
      if (joined === undefined && (joins === 'as' ? part === 'starts' : starts > 0)) { joined = world.signals.length; world.runsProcess(other, { group, started: LATER }); }
      if (part === 'starts') starts += 1;
    };
    await world.runsUntil(() => world.ended >= 1, 'the dispatch did not settle');
    assert.deepEqual([listed, joined !== undefined, world.table.get(exited)?.state], [true, true, 'Z'], 'the premise: a read of the whole table listed the exited process, and a live one joined it');
    assert.deepEqual([world.signals.slice(joined).filter(({ target, name }) => name !== 0 && [-group, other].includes(target)), world.isEnded(other)], [[], false], 'another program was signalled');
  });
  // A live process that read listed too leaves the group before the ending's kill of it. Only what else ties it to the dispatch has a pass end it.
  for (const tie of ['nothing', 'nothing, nor its child outside the group,', 'a parent Rigger tracked', 'the directory it works in']) for (const then of ['stays away', 'rejoins as a pass first reads the group', 'rejoins after a pass first reads the group']) await t.test(`that read lists a live process too, which leaves, and ${then}, and ${tie} ties it to the dispatch`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group, escaped }] = world.models;
    const [member, exited, elsewhere, child] = [group + 60, group + 61, group + 62, group + 63];
    const own = !tie.startsWith('nothing');
    const theirs = tie.includes('child') ? [member, child] : [member];
    const [sent, { signal }] = [[], world.host];
    let [listed, left, starts, returned, early] = [false, false, 0, false, 0];
    world.host.signal = (target, name) => { if (name !== 0 && theirs.includes(target) && starts === 0) early += 1; if (name !== 0 && starts > 0 && [-group, ...theirs].includes(target)) sent.push([target, name]); return signal(target, name); };
    await world.start();
    await world.advance(2000);
    if (tie !== 'a parent Rigger tracked') world.table.delete(escaped);
    // The read that fails is the one by which the ending would have ended the process itself.
    world.fail(tie === 'a parent Rigger tracked' || tie.includes('child') ? 'descendants' : 'workspace', undefined, 1);
    world.finish();
    const rejoins = () => { returned = true; if (world.table.has(member)) world.table.get(member).group = group; };
    world.onRead = ({ part }) => {
      if (!listed && part === 'whole') {
        listed = true;
        for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
        world.runsProcess(elsewhere, { started: LATER });
        world.runsProcess(member, { group, started: LATER, parent: tie === 'a parent Rigger tracked' ? escaped : elsewhere, ...(tie === 'the directory it works in' ? { cwd: world.workspaces[0] } : {}) });
        if (theirs.includes(child)) world.runsProcess(child, { started: LATER, parent: member });
        world.runsProcess(exited, { group, started: LATER, state: 'Z', kept: true });
        return;
      }
      if (listed && !left) { left = true; world.table.get(member).group = elsewhere; }
      if (!returned && then.startsWith('rejoins') && (then.includes(' as ') ? part === 'starts' : starts > 0)) rejoins();
      if (part === 'starts') starts += 1;
    };
    await world.runsUntil(() => world.ended >= 1, 'the dispatch did not settle');
    assert.deepEqual([listed, left, starts > 0, returned, early], [true, true, true, then.startsWith('rejoins'), 0], 'the premise: the read listed it, it left, the ending did not signal it, and a pass read the group');
    assert.deepEqual([theirs.map(world.isEnded), own ? sent.filter(([target]) => target === -group) : sent], [theirs.map(() => own), []], own ? 'the dispatch\'s own process was left running, or the group was signalled' : 'another program was signalled');
    const named = own ? [] : [...(theirs.includes(child) ? ['dispatch d-0'] : []), ...(then === 'stays away' ? [] : [`group ${group}`]), ...theirs.map((pid) => `process ${pid}`)];
    assert.deepEqual(world.recorded().filter((sign) => !sign.startsWith('directory ')), named, 'the record does not name what is left');
  });
  // Two reads are made for the first dispatch once its command has returned, since the second's returns too. What the second read shows descends from what only the first did.
  for (const known of [false, true]) await t.test(`that read and the next list a live process, its child and then its grandchild, each outside the group${known ? ', and the child has the number of a member a read had listed as the command ran' : ''}`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group, escaped }] = world.models;
    const [member, child, grandchild] = [group + 60, known ? group + 1 : group + 61, group + 62];
    const pids = [member, child, grandchild];
    let [wholes, early] = [0, 0];
    const { signal } = world.host;
    world.host.signal = (target, name) => { if (name !== 0 && world.passes() < 1 && pids.includes(target)) early += 1; return signal(target, name); };
    await world.start();
    await world.start();
    await world.advance(2000);
    world.table.delete(escaped);
    world.fail('descendants', undefined, 3);
    world.onRead = ({ part }) => {
      if (part !== 'whole' || (wholes += 1) > 2) return;
      if (wholes === 2) { world.runsProcess(grandchild, { started: LATER, parent: child }); return; }
      for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
      world.runsProcess(member, { group, started: LATER });
      world.runsProcess(child, { started: LATER, parent: member });
    };
    world.finish(1);
    world.finish();
    await world.runsUntil(() => world.events.some(({ event, dispatch }) => event === 'dispatch.end' && dispatch === 'd-0'), 'the dispatch did not settle');
    assert.deepEqual([wholes >= 2, early], [true, 0], 'the premise: two reads were made for it, and its ending signalled none of the three by its pid');
    assert.deepEqual([child, grandchild].map((pid) => [world.isEnded(pid), world.signals.some(({ target }) => target === pid)]), [[false, false], [false, false]], 'another program was signalled');
    assert.deepEqual([child, grandchild].filter((pid) => !world.recorded().includes(`process ${pid}`)), [], 'the record does not name what is left');
  });
  for (const whose of ['', ' and its child outside the group']) await t.test(`that read lists a live process too,${whose}${whose && ','} which outlives the ending's kill`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group, escaped }] = world.models;
    const [member, child] = [group + 60, group + 61];
    const outlives = whose === '' ? member : child;
    let [listed, killed, from] = [false, false, undefined];
    const { signal } = world.host;
    world.host.signal = (target, name) => { if (listed && target === (whose === '' ? -group : child) && name === 'SIGKILL') killed = true; return signal(target, name); };
    await world.start();
    await world.advance(2000);
    world.table.delete(escaped);
    world.fail('workspace', undefined, 1);
    world.finish();
    world.onRead = ({ part }) => {
      if (!listed && part === 'whole') {
        listed = true;
        for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
        world.runsProcess(member, { group, started: LATER });
        if (whose !== '') world.runsProcess(child, { started: LATER, parent: member });
        world.table.get(outlives).outlives = true;
      }
      if ((part === 'starts' || world.passes() >= 1) && from === undefined) { from = world.signals.length; world.table.get(outlives).outlives = false; }
    };
    await world.runsUntil(() => world.ended >= 1, 'the dispatch did not settle');
    assert.deepEqual([killed, from !== undefined], [true, true], 'the premise: it outlived the ending\'s kill, and a pass followed');
    assert.deepEqual([world.signals.slice(from).filter(({ target }) => [-group, member, child].includes(target)), world.isEnded(outlives)], [[], false], 'a pass signalled another program');
    assert.ok(world.recorded().includes(`process ${outlives}`), 'the record does not name what is left');
  });
});

// The defect: another program's processes, which only a stop's own read of the group listed, taken for proof of the group by a pass.
// Part of R-STATE-44, whose own test is above.
test('no pass signals a group whose number another program took as a stop read it, where only that read listed what is there', { timeout: 30_000 }, async (t) => {
  for (const leaves of [false, true]) await t.test(leaves ? 'the live process that read listed leaves the group before the read that would confirm it' : 'the live process that read listed ends, and another joins', async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group, escaped }] = world.models;
    const [exited, first, second, elsewhere] = [group + 60, group + 61, group + 62, group + 63];
    // Once the dispatch has settled, the card's group ending acts on the entry, which this does not cover.
    const [sent, { signal }] = [[], world.host];
    world.host.signal = (target, name) => { if (name !== 0 && world.ended === 0 && (leaves ? target === first : joined && [-group, second].includes(target))) sent.push([target, name]); return signal(target, name); };
    await world.start();
    await world.start({ card: 7 });
    await world.advance(2000);
    for (const pid of [escaped, group + 1]) world.table.delete(pid);
    world.fail('scratch', undefined, 8);
    let [starts, release, snap, joined] = [0, undefined, undefined, false];
    world.onRead = ({ part }) => {
      // The ending can still end what it listed. So the live process has gone, and another joins, only once the passes have begun.
      if (!leaves && world.passes() >= 1 && !joined) { joined = true; world.table.delete(first); world.runsProcess(second, { group, started: LATER }); }
      if (part !== 'starts' || (starts += 1) > 2) return;
      // The stop's first read of the group is held until the command has returned, and the read that would confirm it fails.
      world.fail('starts', starts === 1 ? { hold(done) { release = done; }, status: 0, get stdout() { return snap; }, stderr: '' } : undefined, 1);
    };
    groupEnding(world);
    await world.runsUntil(() => release !== undefined, 'the stop made no read of the group');
    world.keepsGroup(group);
    world.finish();
    await world.settles();
    for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
    world.runsProcess(first, { group, started: LATER });
    world.runsProcess(exited, { group, started: LATER, state: 'Z', kept: true });
    snap = [...world.table.values()].filter((row) => row.group === group).map((row) => `${row.pid} ${row.state} ${row.started}\n`).join('');
    if (leaves) { world.runsProcess(elsewhere, { started: LATER }); world.table.get(first).group = elsewhere; }
    release();
    await world.runsUntil(() => world.ended >= 1, 'the dispatch did not settle');
    assert.deepEqual([starts > 2, joined, world.table.get(exited)?.state], [true, !leaves, 'Z'], 'the premise: the confirming read failed, a pass read the group, and where the first live process ended another had joined the exited one by then');
    assert.deepEqual([sent, leaves && world.isEnded(first)], [[], false], 'another program was signalled');
    if (leaves) assert.deepEqual(world.recorded().filter((sign) => !sign.startsWith('directory ')), [`group ${group}`, `process ${first}`], 'the record does not name what is left');
  });;
});

// The defects: an exited process that shows the group another's passed over, or one a read of the group says is over taken for a live older member.
// Part of R-STATE-44, whose own test is above.
test('an exited process at the leader\'s pid with another start marks the entry, and an exited older member does so only on a read that does not say it is over', { timeout: 30_000 }, async (t) => {
  const OLDER = 'Thu Oct 29 11:00:00 2026';
  for (const [what, at, started, state, marks] of [
    ['an exited process at the leader\'s pid, started later', 0, LATER, 'Z', { pass: true, whole: true }],
    ['an exited member, started before the leader', 60, OLDER, 'Z', { pass: false, whole: true }],
    ['a live member, started before the leader', 60, OLDER, 'S', { pass: true, whole: true }],
  ]) for (const by of ['pass', 'whole']) await t.test(`${by === 'pass' ? "a pass's read of the group" : 'a read of the whole table'} lists ${what}`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group }] = world.models;
    let marked;
    const looks = () => { marked ??= entryOf(world, 'd-0').vacated === true; };
    const changes = () => {
      for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
      world.runsProcess(group + at, { group, started, state, kept: true });
    };
    if (by === 'pass') {
      let read = false;
      const act = await acts(world, 'a pass', { begins: changes, reads() { if (read) looks(); read = true; } });
      act.go();
      await world.runsUntil(() => marked !== undefined || act.over, 'the act did not end');
    } else {
      // Both commands return together, so the read each queues for its ending serves d-0 too.
      await world.start();
      await world.start();
      await world.advance(2000);
      let wholes = 0;
      world.onRead = ({ part }) => { if (part !== 'whole') return; wholes += 1; if (wholes === 1) changes(); if (wholes === 2) looks(); };
      world.finish(1);
      world.finish();
      await world.runsUntil(() => marked !== undefined, 'no second read was made for it');
    }
    assert.equal(marked, marks[by]);
  });
});

// The defect: a late answer that writes the entry of a dispatch that has settled back into the record, which refuses the next command its workspace.
// Part of R-STATE-44, whose own test is above.
test('another dispatch\'s read under way as a dispatch settles, which then shows another leader at its group\'s number, changes nothing in the record, and the next command starts in the workspace', { timeout: 60_000 }, async (t) => {
  const world = failedReadWorld(t, { count: 3 });
  await world.start();
  await world.start({ card: 7 });
  await world.advance(2000);
  const [{ group }] = world.models;
  const empties = world.keepsGroup(group);
  world.fail('scratch', undefined, 1);
  let [ends, answers] = [undefined, undefined];
  world.onRead = ({ part }) => {
    if (part === 'scratch' && ends === undefined && world.passes() >= 1) { ends = () => {}; world.fail('scratch', { hold(done) { ends = done; }, status: 1, stdout: '', stderr: '' }, 1); }
  };
  world.finish();
  await world.runsUntil(() => ends !== undefined, 'no pass was made');
  await world.settles();
  empties();
  world.runsProcess(group, { started: LATER });
  world.fail('whole', { hold(done) { answers = done; }, status: 0, stdout: [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join(''), stderr: '' }, 1);
  await world.runsUntil(() => answers !== undefined, 'no read was made for the other dispatch');
  ends();
  await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
  assert.equal(entryOf(world, 'd-0'), undefined, 'the premise: the record holds nothing of the settled dispatch');
  answers();
  await world.settles();
  assert.equal(entryOf(world, 'd-0'), undefined, 'the record gained an entry for a settled dispatch');
  await world.start({ workspace: world.workspaces[0], cwd: world.workspaces[0] });
  await world.settles();
  assert.ok(entryOf(world, 'd-2'), 'the next command did not start');
});

// The defect: what a read under way at Rigger's own exit answers, where a process kept running past the exit still hears it, written over what the exit recorded.
// Part of R-STATE-45, whose own test is above.
test('a read under way as Rigger exits, which then shows that the group\'s number has left the dispatch, changes nothing the exit recorded', { timeout: 60_000 }, async (t) => {
  for (const by of ['a running command', "the command's own ending", ...ACTS.slice(0, 2)]) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const table = by === 'a running command' || by.startsWith('the command');
    let answers;
    const held = { hold(done) { answers = done; }, status: 0, stdout: '', stderr: '' };
    let act;
    if (table) {
      await world.start();
      await world.advance(500);
      act = { go() { world.fail('whole', held, 1); if (by !== 'a running command') world.finish(); } };
    } else {
      let holds = false;
      act = await acts(world, by, { begins() { world.runsProcess(group + 1, { group }); }, reads({ part }) { if (part === 'group' && !holds) { holds = true; world.fail('starts', held, 1); } } });
    }
    act.go();
    await world.runsUntil(() => answers !== undefined, 'no read was held');
    exitCleanup();
    await world.settles();
    const recorded = readGroups(world.state);
    for (const pid of [group, group + 1, group + 9]) world.table.delete(pid);
    // One begun as the command ran cannot tell another leader from a clock that moved, but a signal that finds no process can tell.
    if (by !== 'a running command') world.runsProcess(group, { started: LATER });
    held.stdout = table ? [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('') : `${group} S ${LATER}\n`;
    answers();
    await world.settles();
    // The card's group ending goes on to read for itself, and writes what it finds, but no mark.
    const shown = () => (by === ACTS[1] ? readGroups(world.state).map(({ vacated }) => vacated) : readGroups(world.state));
    assert.deepEqual(shown(), by === ACTS[1] ? recorded.map(({ vacated }) => vacated) : recorded);
  });
});

// The defect: another program's processes, tied to the dispatch only by its group's number, are signalled, or new work starts beside one Rigger still names.
// A known limit: Rigger can go on naming them once a read has shown that program's leader. Part of R-STATE-44, whose own tests are here.
test('another program\'s processes that a read listed at a dispatch\'s group before one showed whose they were are never signalled, and hold back new work only while they run', { timeout: 60_000 }, async (t) => {
  const table = (world) => [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('');
  /** Has another program take the number of `world`'s first group, with a member there and the member's child. */
  const takes = (world) => {
    const [{ group }] = world.models;
    for (const pid of [group + 1, group + 9]) world.table.delete(pid);
    world.runsProcess(group, { group, started: LATER });
    world.runsProcess(group + 61, { group, parent: group, started: LATER });
    world.runsProcess(group + 62, { parent: group + 61, started: LATER });
  };
  /** Holds the next read of `part`, which prints `rows()` once it is let go. */
  const held = (world, part, rows) => {
    const read = { release: undefined };
    world.fail(part, { hold(done) { read.release = done; }, status: 0, get stdout() { return rows(); }, stderr: '' }, 1);
    return read;
  };
  const orders = {
    'a whole-table read that began as the command ran': async (world) => {
      await world.start();
      await world.advance(2000);
      const whole = held(world, 'whole', () => table(world));
      await world.runsUntil(() => whole.release !== undefined, 'no read was held');
      world.finish();
      takes(world);
      await world.settles();
      whole.release();
    },
    'a read of the group\'s list by the ending': async (world) => {
      await world.start();
      await world.advance(2000);
      // With its last whole-table reads failed, nothing has shown the ending whose the group is as it lists it.
      world.fail('whole', undefined, 2);
      let [lists, second] = [0, undefined];
      world.onRead = ({ part, args }) => {
        if (part !== 'group' || (lists += 1) > 2) return;
        if (lists === 1) { takes(world); return; }
        const prints = { 'ucomm=': 'name', 'command=': 'cmd', 'stat=': 'state' }[args.at(-1).split(',')[1]];
        second = held(world, 'group', () => [...world.table.values()].filter((row) => row.group === world.models[0].group).map((row) => `${row.pid} ${row[prints]}\n`).join(''));
      };
      world.finish();
      await world.runsUntil(() => second?.release !== undefined, 'the ending did not list its group twice');
      // Another ending of the card reads whose the group is before this one kills it.
      groupEnding(world);
      await world.runsUntil(() => entryOf(world, 'd-0').vacated === true, 'no read showed the other leader');
      second.release();
    },
    'a late read that named it by its number': async (world) => {
      await world.start();
      await world.advance(2000);
      const whole = held(world, 'whole', () => table(world));
      await world.runsUntil(() => whole.release !== undefined, 'no read was held');
      world.table.delete(world.models[0].group + 1);
      groupEnding(world);
      await world.runsUntil(() => entryOf(world, 'd-0').vacated === true, 'nothing showed the group empty');
      takes(world);
      whole.release();
    },
    'the last look of the ending\'s kill, which made it a sign': async (world) => {
      await world.start();
      await world.advance(2000);
      const [{ group }] = world.models;
      world.table.get(group + 1).outlives = true;
      let taken = false;
      world.onRead = ({ part, args }) => {
        const killed = world.signals.find(({ target, name }) => target === -group && name === 'SIGKILL')?.at;
        if (taken || part !== 'group' || args.at(-1) !== 'pid=,stat=' || !(world.clock.elapsed() >= killed + KILL_BOUND)) return;
        taken = true;
        takes(world);
      };
      world.finish();
      await world.runsUntil(() => taken, 'the kill had no last look');
    },
  };
  for (const [read, order] of Object.entries(orders)) for (const part of ['workspace', 'scratch']) await t.test(`${read}, where the read of the ${part} fails once`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    world.fail(part, undefined, 1);
    await order(world);
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    const theirs = [group, group + 61, group + 62];
    const untouched = () => assert.deepEqual([world.signals.filter(({ target }) => theirs.includes(target)), theirs.map(world.isEnded)], [[], [false, false, false]], 'another program was signalled');
    untouched();
    for (const signs of [world.recorded(), world.standing()]) assert.ok(signs.includes(`process ${group + 61}`), 'a process a read listed at the number runs, and no sign holds back new work');
    await nextStart(world, world.state);
    untouched();
    for (const pid of theirs) world.table.delete(pid);
    await nextStart(world, world.state);
    assert.deepEqual([world.recorded(), world.standing()], [[], []], 'they have ended, and new work is still held back');
  });
});

// The defect: a live child of the dispatch loses its sign once another program's leader is shown at the group's number, and the next command starts beside it.
// Part of R-STATE-44, whose own tests are here.
test('a dispatch\'s own child that only its group\'s number ties to it stays named once another program has that number, and the next command is refused', { timeout: 60_000 }, async (t) => {
  for (const answers of ['before', 'after']) for (const part of ['nothing', 'workspace', 'scratch']) await t.test(`the late read answers ${answers} another program takes the number, and ${part === 'nothing' ? part : `the read of the ${part}`} fails once`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group, escaped }] = world.models;
    const [member, child, theirs] = [group + 63, group + 64, group + 71];
    const { signal } = world.host;
    let forked = false;
    // No read of the ending lists the member, which joins the group as its kill is sent.
    world.host.signal = (target, name) => {
      if (!forked && target === -group && name === 'SIGKILL') {
        forked = true;
        world.runsProcess(member, { group, parent: group, outlives: true });
        world.runsProcess(child, { parent: member });
      }
      return signal(target, name);
    };
    await world.start();
    await world.advance(2000);
    world.table.delete(group + 1);
    let [release, rows] = [undefined, undefined];
    world.fail('whole', { hold(done) { release = done; }, status: 0, get stdout() { return rows; }, stderr: '' }, 1);
    await world.runsUntil(() => release !== undefined, 'no read was held');
    groupEnding(world);
    await world.runsUntil(() => forked && world.isEnded(group), 'the kill did not end the leader');
    // The held read sees the member and its child once the leader has gone. The member then ends.
    for (const pid of [member, escaped]) if (world.table.has(pid)) world.table.get(pid).parent = 1;
    world.table.delete(group);
    rows = [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('');
    assert.ok([member, child].every((pid) => rows.includes(`${pid} `)), 'the premise: the held read lists both');
    world.table.delete(member);
    world.table.get(child).parent = 1;
    if (part !== 'nothing') world.fail(part, undefined, 1);
    await world.runsUntil(() => entryOf(world, 'd-0').vacated === true, 'nothing showed the group empty');
    if (answers === 'before') { release(); await world.settles(); }
    for (const pid of [group, theirs]) world.runsProcess(pid, { group, started: LATER });
    if (answers === 'after') { await world.advance(1500); release(); }
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([child, group, theirs].map(world.isEnded), [false, false, false], 'a process that Rigger knows only by a number was ended');
    for (const signs of [world.recorded(), world.standing()]) assert.ok(signs.includes(`process ${child}`), 'the child runs, and nothing names it');
    const [workspace] = world.workspaces;
    await world.start({ workspace, cwd: workspace });
    await world.runsUntil(() => world.ended === 2, 'the next command was not refused');
    await assert.rejects(world.runs[1], new RegExp(`${child}`), 'the next command started beside the child');
  });
});

// The defect: a process that both the group and a tracked parent tie to the dispatch is known by its number alone, so Rigger names it and does not end it.
// Part of R-STATE-44, whose own tests are here.
test('a late read that lists a tracked process\'s child in a group that has since emptied has that child ended', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group, escaped }] = world.models;
  await world.start();
  await world.advance(2000);
  let [release, rows] = [undefined, undefined];
  world.fail('whole', { hold(done) { release = done; }, status: 0, get stdout() { return rows; }, stderr: '' }, 1);
  await world.runsUntil(() => release !== undefined, 'no read was held');
  // The held read sees the child in the group once the leader has gone. The child then leaves the group.
  const child = world.runsProcess(group + 64, { group, parent: escaped });
  rows = [...world.table.values()].filter(({ pid }) => pid !== group).map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('');
  world.runsProcess(child, { parent: 1 });
  world.table.delete(group + 1);
  groupEnding(world);
  await world.runsUntil(() => entryOf(world, 'd-0').vacated === true, 'nothing showed the group empty');
  assert.equal(world.isEnded(child), false, 'the premise: no read before had shown the child');
  release();
  await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
  assert.equal(world.isEnded(child), true, 'the child runs on');
  assert.deepEqual([world.recorded(), world.standing()], [[], []], 'a sign is left');
});

// The defect: another read has shown another program's leader at the group's number, and a late read of the table, taken before, then answers. The live child it lists is dropped.
// Part of R-STATE-44, whose own tests are here.
test('a dispatch\'s own child that a late read of the table lists is ended or named, whether or not another read has shown another program at the group\'s number', { timeout: 60_000 }, async (t) => {
  for (const by of ['a stop', 'the card\'s group ending']) for (const order of ['before', 'after']) for (const part of ['nothing', 'workspace', 'scratch']) await t.test(`${order === 'after' ? 'G13: ' : ''}${by}, where the late read answers ${order} the read that shows the other leader, and ${part === 'nothing' ? part : `the read of the ${part}`} fails once`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group, escaped }] = world.models;
    const [member, child, theirs] = [group + 63, group + 64, group + 71];
    world.runsProcess(member, { group, parent: group, outlives: true });
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.advance(2000);
    world.table.delete(group + 1);
    /** Holds the next read of `read`, which prints `rows()` once it is let go. */
    const held = (read, rows) => {
      const holding = { release: undefined };
      world.fail(read, { hold(done) { holding.release = done; }, status: 0, get stdout() { return rows(); }, stderr: '' }, 1);
      return holding;
    };
    let rows;
    const late = held('whole', () => rows);
    await world.runsUntil(() => late.release !== undefined, 'no read was held');
    world.runsProcess(child, { parent: member });
    if (by === 'a stop') stop.abort(); else groupEnding(world);
    await world.runsUntil(() => world.isEnded(group), 'the kill did not end the leader');
    const confirms = held('starts', () => [...world.table.values()].filter((row) => row.group === group).map((row) => `${row.pid} S ${row.started}\n`).join(''));
    // The late read sees the member and its child once the leader has gone. The member then ends.
    for (const pid of [member, escaped]) if (world.table.has(pid)) world.table.get(pid).parent = 1;
    rows = [...world.table.values()].filter(({ pid }) => pid !== group).map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('');
    await world.runsUntil(() => confirms.release !== undefined, 'no read confirms the group');
    world.table.delete(member);
    world.table.get(child).parent = 1;
    for (const pid of [group, theirs]) world.runsProcess(pid, { group, started: LATER });
    if (part !== 'nothing') world.fail(part, undefined, 1);
    if (order === 'before') { late.release(); await world.settles(); }
    confirms.release();
    await world.settles();
    assert.equal(entryOf(world, 'd-0').vacated, true, 'the premise: a read showed the other leader');
    if (order === 'after') late.release();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([group, theirs].map(world.isEnded), [false, false], 'another program was ended');
    // A read that answers before the number is another's ties the child to the dispatch, so Rigger ends it.
    if (order === 'before') { assert.equal(world.isEnded(child), true, 'the child runs on'); return; }
    assert.equal(world.isEnded(child), false, 'a process that Rigger knows only by a number was ended');
    for (const signs of [world.recorded(), world.standing()]) assert.ok(signs.includes(`process ${child}`), 'the child runs, and nothing names it');
    assert.equal(entryOf(world, 'd-0').unended.find(({ pid }) => pid === child).started, undefined, 'it is named by more than its number');
    const [workspace] = world.workspaces;
    await world.start({ workspace, cwd: workspace });
    await world.runsUntil(() => world.ended === 2, 'the next command was not refused');
    await assert.rejects(world.runs[1], new RegExp(`${child}`), 'the next command started beside the child');
  });
});

// The defect: a late read that lists a leader is taken to show another program's, though no read has shown one, and the live child it lists is dropped.
// Part of R-STATE-44, whose own tests are here.
test('a dispatch\'s own child that a late read of the table lists beside a leader whose start time a moved clock changed is named', { timeout: 30_000 }, async (t) => {
  for (const [moved, started] of [['on', 'Thu Oct 29 12:00:20 2026'], ['back', 'Thu Oct 29 11:59:40 2026']]) for (const part of ['workspace', 'scratch']) await t.test(`the clock moved ${moved}, and the read of the ${part} fails once`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group, escaped }] = world.models;
    await world.start();
    await world.advance(2000);
    let [release, rows] = [undefined, undefined];
    world.fail('whole', { hold(done) { release = done; }, status: 0, get stdout() { return rows; }, stderr: '' }, 1);
    await world.runsUntil(() => release !== undefined, 'no read was held');
    const child = world.runsProcess(group + 64, { parent: group + 1 });
    // As on a host that works each start time out from its clock, every read from here gives the changed ones.
    for (const row of world.table.values()) if (row.pid !== escaped) row.started = started;
    rows = [...world.table.values()].map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join('');
    world.fail(part, undefined, 1);
    world.table.delete(group + 1);
    world.table.get(child).parent = 1;
    world.finish();
    await world.settles();
    await world.advance(1000);
    release();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.equal(world.isEnded(child), false, 'the premise: the child runs on');
    for (const signs of [world.recorded(), world.standing()]) assert.ok(signs.includes(`process ${child}`), 'the child runs, and nothing names it');
  });
});

// The defect: a member an earlier census read lists leaves the group before the last one, and runs on with no record.
// Part of R-STATE-44, whose own test is above.
test('a member that leaves its group as the census reads it is ended or named', { timeout: 60_000 }, async (t) => {
  for (const by of ACTS) for (const fails of [false, true]) await t.test(`by ${by}: one the first read shows leaves before the last one${fails ? ', and a read between them fails' : ''}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models; const pid = group + 2; let at = 0; let shown = false; let left = false; let confirmed = false;
    const act = await acts(world, by, { begins() { world.runsProcess(group + 1, { group }); },
      reads({ part }) {
        if (part === 'starts' && left && !world.isEnded(group + 1)) confirmed = true;
        if (part !== 'group') return;
        at += 1;
        if (at === 1) { shown = true; world.runsProcess(pid, { group, parent: group + 1 }); }
        if (at === 2) { left = true; Object.assign(world.table.get(pid), { group: pid, parent: 1 }); }
        if (at === 3 && fails) world.fail(part, undefined, 1);
      } });
    act.go(); await world.runsUntil(() => act.over, 'over');
    assert.deepEqual([shown, left, confirmed || by === 'a start'], [true, true, true], 'premise');
    assert.ok(world.isEnded(pid) || signedIn(world.state).includes(pid), 'a process a read showed in the group runs on with no record');
  });
});

// The defect: a pass loses the start time of a process it may not signal, so a sign stays for whatever takes its pid.
// Part of R-STATE-44, whose own test is above.
test('a process Rigger may not signal leaves no sign once it has gone', { timeout: 60_000 }, async (t) => {
  for (const by of ACTS) for (const reused of [false, true]) if (!reused || by === ACTS[0]) await t.test(`by ${by}, ${reused ? "with its pid another process's since" : 'gone since'}`, async (t) => {
    const world = failedReadWorld(t); const pid = 900_000_070; let done = false;
    const act = await acts(world, by, { begins() { world.runsProcess(pid, { cwd: act.workspace, refuses: true }); } });
    act.go(); await world.runsUntil(() => act.over, 'over');
    assert.equal(readGroups(world.state).length, 1, 'the premise: a sign stands');
    if (reused) world.runsProcess(pid, { cwd: '/', started: LATER, refuses: true }); else world.table.delete(pid);
    await nextStart(world); assert.deepEqual(readGroups(world.state), []);
  });
});

/**
 * One order of the cross below: as `by` acts on dispatch d-0, a process of its `place` begins just before its read number `at` answers, and leaves the place
 * just before the next read, or before the next one of that place (`until`), which `fails` or not. Answers whether the act made that read, and the process
 * where the read listed the place and the process then left.
 */
async function joinsAndLeaves(t, { by, place, until, fails, at }) {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const pid = place === 'group' ? group + 2 : 900_000_070;
  const order = { world, pid, made: false, left: undefined };
  let act;
  let count = 0;
  let lists = false;
  const begins = () => { if (!world.table.has(group + 1)) world.runsProcess(group + 1, { group }); };
  const reads = ({ part, args, blocking }) => {
    if (blocking || part === 'whole') return;
    count += 1;
    const ofPlace = place === 'group' ? ['group', 'starts'].includes(part) : part === place && !args.includes('-p');
    if (count === at) {
      order.made = true;
      lists = ofPlace;
      if (lists) world.runsProcess(pid, place === 'group' ? { group, parent: group + 1 } : { cwd: act[place] });
    } else if (lists && order.left === undefined && (until === 'next' || ofPlace)) {
      order.left = part;
      const row = world.table.get(pid);
      if (row !== undefined && row.state !== 'Z') Object.assign(row, place === 'group' ? { group: pid, parent: 1 } : { cwd: '/' });
      if (fails) world.fail(part, undefined, 1);
    }
  };
  if (by === 'an ending') {
    await world.start();
    await world.advance(1000);
    world.fail('whole', undefined, 2);
    if (place === 'group') world.keepsGroup(group);
    act = { workspace: world.workspaces[0], scratch: world.scratches[0], go() { world.onRead = reads; world.finish(); world.settled().then(() => { act.over = true; }); } };
  } else act = await acts(world, by, { begins, reads });
  act.go();
  await world.runsUntil(() => act.over, 'the act did not end');
  return order;
}

// The defects: a process a read shows leaves its place before the read that confirms it, and runs on with no record.
// Part of R-STATE-44, whose own test is above.
test('a process that joins before a read and leaves after it is ended or named, at each read of an ending, a pass, a group ending and a start', { timeout: 120_000 }, async (t) => {
  let orders = 0;
  for (const by of ['an ending', ...ACTS]) for (const place of ['group', 'workspace', 'scratch']) for (const until of ['next', 'same']) for (const fails of [false, true]) await t.test(`${by}: ${place}, leaving before the ${until === 'next' ? 'next read' : 'next read of that place'}${fails ? ', which fails' : ''}`, async (t) => {
    const from = orders;
    for (let at = 1, made = true; made; at += 1) {
      const order = await joinsAndLeaves(t, { by, place, until, fails, at });
      made = order.made;
      if (order.left === undefined) continue;
      orders += 1;
      const { world, pid } = order;
      assert.ok(world.isEnded(pid) || signedIn(world.state).includes(pid), `the process read number ${at} shows runs on with no record`);
    }
    assert.ok(orders > from, 'the premise: a read lists the process, and it leaves');
  });
  assert.ok(orders > 100, `the premise: the orders are made, ${orders}`);
  // Its first read of the group lists a process, which then leaves the group. The leader beside it, or what the entry held of it before, says whether a later start may end it.
  for (const by of ACTS.slice(1)) for (const held of ['nothing', 'tracked', 'unended', 'its leader']) for (const fails of [true, false]) await t.test(`${by} whose first read alone lists a process in a group ${held === 'its leader' ? 'with its leader' : `with no leader, of which the entry holds ${held === 'nothing' ? held : `its start time under ${held}`}`}, where the reads after it ${fails ? 'fail' : 'answer'}, and a start then acts on the entry`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const [member, elsewhere] = [group + 60, group + 61];
    let reads = 0;
    const act = await acts(world, by, { begins() {
      if (held !== 'its leader') for (const pid of [group, group + 1]) world.table.delete(pid);
      world.runsProcess(elsewhere, { started: LATER });
      world.runsProcess(member, { group, parent: elsewhere, started: LATER });
    }, reads() {
      if ((reads += 1) !== 2) return;
      assert.equal(world.signals.length, 0, 'the premise: it leaves the group before any kill');
      world.table.get(member).group = elsewhere;
      if (fails) for (const part of ['starts', 'group', 'descendants']) world.fail(part, undefined, 5);
    } });
    if (['tracked', 'unended'].includes(held)) writeGroups(world.state, readGroups(world.state).map((entry) => ({ ...entry, [held]: [{ pid: member, started: STARTED + 3600 }] })));
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.ok(reads >= 2, 'the premise: it left the group');
    const own = held !== 'nothing';
    world.healAll();
    const refused = await nextStart(world);
    assert.deepEqual([world.isEnded(member), world.signals.some(({ target, name }) => target === member && name !== 0)], [own, own], own ? 'the dispatch\'s own process was left running' : 'another program was signalled');
    assert.deepEqual([world.recorded(), refused !== undefined], own ? [[], false] : [[...(fails ? [`group ${group}`] : []), `process ${member}`], true], 'the record does not name what is left');
  });
  for (const held of ['tracked', 'unended']) await t.test(`the card's group ending lists a process whose start time the entry holds under ${held}, and Rigger exits before the read that would confirm it`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const member = group + 60;
    let [reads, exited] = [0, false];
    const act = await acts(world, ACTS[1], { begins() {
      for (const pid of [group, group + 1]) world.table.delete(pid);
      world.runsProcess(member, { group, started: LATER });
    }, reads() { if ((reads += 1) === 3) { exited = true; exitCleanup(); } } });
    writeGroups(world.state, readGroups(world.state).map((entry) => ({ ...entry, [held]: [{ pid: member, started: STARTED + 3600 }] })));
    let atExit;
    const { onRead } = world;
    world.onRead = (read) => { onRead(read); if (exited && atExit === undefined) atExit = readGroups(world.state); };
    act.go();
    await world.runsUntil(() => exited, 'Rigger did not exit');
    await world.settles();
    assert.deepEqual(atExit.flatMap(({ tracked = [], unended = [] }) => [...tracked, ...unended]).filter(({ pid }) => pid === member), [{ pid: member, started: STARTED + 3600 }], 'the exit names it without the start time the entry holds');
    await world.runsUntil(() => act.over, 'the act did not end');
  });
});

// The defects: a member the census listed that leaves as its group empties runs on with no record; and one a later read shows a zombie is named.
// Part of R-STATE-44, whose own test is above.
test('a member the census listed is named where it left a group since empty, and not where a later read shows it ended, though the last read of the signs fails', { timeout: 60_000 }, async (t) => {
  for (const by of ACTS.slice(0, 2)) for (const ends of [false, true]) await t.test(`${by}: it ${ends ? 'ends' : 'leaves, and the group empties'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pid = group + 2;
    let listings = 0;
    let moved = false;
    const act = await acts(world, by, {
      begins() { world.runsProcess(group + 1, { group }); },
      reads({ part, args }) {
        if (part === 'group' && (listings += 1) === 1) world.runsProcess(pid, { group, parent: group + 1 });
        else if (!moved && listings > 0 && (ends ? args.at(-1) === 'pid=,stat=' : part === 'starts')) {
          moved = true;
          if (ends) { world.table.get(pid).state = 'Z'; world.fail('standing'); return; }
          Object.assign(world.table.get(pid), { group: pid, parent: 1 });
          world.table.delete(group + 1);
        }
      },
    });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.ok(moved, 'the premise: a read listed it');
    if (ends) assert.equal(signedIn(world.state).includes(pid), false, 'one a read showed ended is named');
    else assert.ok(world.isEnded(pid) || signedIn(world.state).includes(pid), 'it runs on with no record');
  });
});

// The defect: a process a read showed only through the group's number is signalled, though it can be another program's, or goes unrecorded.
// proves R-STATE-56
test('a process Rigger cannot tell is the dispatch\'s is recorded by its number and never signalled, and ended, cleared or passed over once a read tells', { timeout: 60_000 }, async (t) => {
  // What becomes of the process, and what a later read then shows of it.
  const later = [
    { shows: 'nothing more', recorded: true },
    { shows: 'it working in a directory of the dispatch', ended: true },
    { shows: 'no process with its number' },
    { shows: 'the group another program\'s', other: true },
  ];
  const becomes = (world, pid, { shows, ended }) => {
    if (ended) world.table.get(pid).cwd = world.workspaces[0];
    else if (shows.startsWith('no process')) world.table.delete(pid);
  };
  const holds = ({ world, pid, row }) => {
    const signalled = world.signals.some(({ target }) => target === pid);
    const signs = readGroups(world.state).flatMap(({ unended = [] }) => unended).filter((sign) => sign.pid === pid);
    if (row.ended) assert.deepEqual([world.isEnded(pid), signs], [true, []], 'it was not ended');
    else assert.equal(signalled, false, 'it was signalled');
    if (!row.recorded) assert.deepEqual(signs, [], 'it is recorded as not ended');
    else assert.deepEqual([signs.map(({ started, name, cmd }) => ({ started, name, cmd })), world.isEnded(pid)], [[{ started: undefined, name: 'controlled', cmd: `controlled ${pid}` }], false], 'it is not recorded once, by its number, name and command line, with no start time');
  };
  const OWN = "the command's own ending";
  for (const by of [OWN, ...ACTS.slice(0, 2)]) for (const exits of [false, true]) await t.test(`two listed in the group by ${by}, where the read that would confirm the group ${exits ? 'hangs and Rigger exits: each is named by its number' : 'and every later read fail: each keeps the last name and command line read'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pids = [group + 2, group + 3];
    let joined = false;
    let commands = 0;
    let left = false;
    let held = false;
    const reads = ({ part, args }) => {
      held ||= left && part === 'starts';
      if (part !== 'group' || left) return;
      if (!joined) {
        joined = true;
        for (const pid of pids) world.runsProcess(pid, { group, parent: group + 1 });
        world.fail('starts', exits ? HANGS : undefined);
        world.fail('standing');
        // The command's own ending reads no start times: this failure is what has a pass read the group.
        world.fail('workspace');
      }
      if (args.at(-1) === 'pid=,command=') {
        commands += 1;
        // Rigger lists the group twice, and each time reads the command lines, the names and the command lines again.
        if (commands === 3) for (const pid of pids) world.table.get(pid).name = 'renamed';
        if (commands === 4) for (const pid of pids) world.table.get(pid).cmd = `changed ${pid}`;
        return;
      }
      // One that joins after the first listing has Rigger list the group again, and after the second the two leave.
      if (commands === 2) world.runsProcess(group + 4, { group, parent: group + 1 });
      if (commands !== 4) return;
      left = true;
      for (const pid of pids) Object.assign(world.table.get(pid), { group: pid, parent: 1 });
      // Its kill would empty the group, and no pass reads a group that has emptied.
      if (by === OWN) world.keepsGroup(group);
    };
    let act;
    if (by === OWN) {
      await world.start();
      await world.advance(1000);
      act = { over: false, go() { world.onRead = reads; world.finish(); world.settled().then(() => { act.over = true; }); } };
    } else act = await acts(world, by, { begins() { world.runsProcess(group + 1, { group }); }, reads });
    act.go();
    await world.runsUntil(() => act.over || (exits && held), 'the act did not end');
    if (exits) {
      await world.settles();
      exitCleanup();
    }
    assert.deepEqual([left, held], [true, true], 'the premise: each left the group before the read that would confirm it');
    if (exits) assert.deepEqual(signedIn(world.state).filter((pid) => pids.includes(pid)), pids, 'the exit left one unnamed');
    else assert.deepEqual(readGroups(world.state).flatMap(({ unended = [] }) => unended).filter(({ pid }) => pids.includes(pid)).map(({ pid, started, name, cmd }) => ({ pid, started, name, cmd })), pids.map((pid) => ({ pid, started: undefined, name: 'renamed', cmd: `changed ${pid}` })));
    assert.deepEqual(world.signals.filter(({ target }) => pids.includes(target)), [], 'one was signalled');
    assert.deepEqual(pids.map(world.isEnded), [false, false]);
  });
  for (const row of later) {
    for (const by of ACTS.slice(0, 2)) await t.test(`listed in the group, and not by a read that confirmed it, by ${by}: a later read shows ${row.shows}`, async (t) => {
      const world = failedReadWorld(t);
      const [{ group }] = world.models;
      const pid = group + 2;
      let joined = false;
      let left = false;
      const act = await acts(world, by, {
        begins() { world.runsProcess(group + 1, { group }); },
        reads({ part }) {
          if (part === 'group' && !joined) { joined = true; world.runsProcess(pid, { group, parent: group + 1 }); }
          if (part !== 'starts' || !joined || left) return;
          left = true;
          Object.assign(world.table.get(pid), { group: pid, parent: 1 });
          becomes(world, pid, row);
          if (row.other) { world.table.delete(group + 1); world.runsProcess(group, { group, started: LATER }); } else world.fail('starts');
        },
      });
      act.go();
      await world.runsUntil(() => act.over, 'the act did not end');
      assert.equal(left, true, 'the premise: it left before the read that would confirm the group');
      holds({ world, pid, row });
      if (row.other) assert.equal(world.isEnded(group), false, 'the other program was ended');
    });
    await t.test(`first shown, through the group alone, by a read that answers once another had shown the group empty: a later read shows ${row.shows}`, async (t) => {
      const world = failedReadWorld(t, { count: 2 });
      await world.start();
      await world.start({ card: 7 });
      await world.settles();
      const [{ group }] = world.models;
      const pid = world.runsProcess(group + 63, { parent: group + 1 });
      let release;
      const held = { hold(done) { release = done; }, status: 0, stderr: '' };
      const lists = () => [...world.table.values()].map((each) => `${each.pid} ${each.parent} ${each.group} ${each.started}\n`).join('');
      // The ending's own read, so begun once the command has returned. Its leader has gone, so nothing but the group's number ties the member's child to the dispatch.
      world.onRead = ({ part }) => { if (part === 'whole' && held.stdout === undefined) { held.stdout = lists(); world.fail('whole', held, 1); } };
      world.finish();
      await world.runsUntil(() => release !== undefined, 'no read was held');
      world.table.delete(group + 1);
      world.table.get(pid).parent = 1;
      groupEnding(world);
      await world.runsUntil(() => entryOf(world, 'd-0')?.vacated === true, 'nothing showed the group empty');
      becomes(world, pid, row);
      // The one read then lists the process, a child of the other program's leader.
      if (row.other) { world.runsProcess(group, { group, started: LATER }); world.runsProcess(pid, { parent: group, started: LATER }); held.stdout = lists(); }
      release();
      await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
      holds({ world, pid, row });
      if (row.other) assert.equal(world.isEnded(group), false, 'the other program was ended');
    });
  }
});

// The defect: an ending that fails before it learns anything rewrites the entry it keeps, as with an empty list of processes not ended.
// Part of R-STATE-46, whose own test is above.
test('a group ending or a start whose read of the group fails, with no process to name, keeps the entry exactly as it was', { timeout: 30_000 }, async (t) => {
  for (const by of ACTS.slice(1)) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const act = await acts(world, by);
    world.runsProcess(world.models[0].group + 1, { group: world.models[0].group });
    const before = readGroups(world.state);
    world.fail('starts');
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.equal(world.isEnded(world.models[0].group + 1), false, 'the premise: it ended nothing');
    assert.deepEqual(readGroups(world.state), before);
  });
});

// The defect: a start refuses work over a directory it may not search, though nothing had failed; or drops a sign that no read has settled.
// Part of R-STATE-46, whose own test is above.
test('a start passes over a directory it may not search and begins work, except where its entry holds a sign of a failed read', { timeout: 30_000 }, async (t) => {
  for (const [kind, begins] of [[undefined, true], ['group', false], ['dispatch', false], ['directory', false]]) await t.test(`its entry holds ${kind === undefined ? 'no sign' : `a sign of a ${kind}`}`, async (t) => {
    const world = failedReadWorld(t);
    const group = 900_000_500;
    for (const pid of [group, group + 1]) world.runsProcess(pid, { group });
    const place = join(world.root, 'earlier');
    mkdirSync(place);
    world.workspaces.push(place);
    world.runsProcess(group + 5, { cwd: place });
    const unread = kind === undefined ? undefined : [{ kind, reason: 'the read failed', ...(kind === 'group' ? { group } : kind === 'directory' ? { directory: place } : {}) }];
    writeGroups(world.state, [{ group, started: STARTED, dispatch: 'd-earlier', card: 7, workspace: place, ...identityOf(place), ...(unread === undefined ? {} : { unread }) }]);
    const { stat } = world.host;
    world.host.stat = (path, options) => { if (path === place) throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' }); return stat(path, options); };
    const failure = await nextStart(world);
    assert.equal(failure === undefined, begins, failure?.message);
    assert.deepEqual([world.isEnded(group + 1), world.isEnded(group + 5)], [true, false], 'it did not end the group, or signalled a process it could not tell is the dispatch\'s');
    assert.deepEqual(world.named('directory.skipped').map(({ directory }) => directory), [place], 'the event record does not say it passed over the directory');
    await world.start({ id: 'd-0' });
    assert.equal(readGroups(world.state).some(({ dispatch }) => dispatch === 'd-0'), begins);
    assert.equal(readGroups(world.state).some(({ dispatch }) => dispatch === 'd-earlier'), !begins);
  });
});

// The defect: a group's id, shown to have left the dispatch, taken for the dispatch's again once the program that has it is told by no leader.
// Part of R-STATE-44, whose own test is above.
for (const by of ['an ending', ...ACTS]) test(`${by} never signals again a group whose id a read or a signal shows has left the dispatch, whatever later reads answer`, { timeout: 240_000 }, async (t) => {
  const lstart = (args) => String(args.at(-1)).endsWith('lstart=');
  const [leader, member, child] = ["another program's leader", 'a member older than its own leader', 'no process'];
  let learned = 0;
  for (const shows of [leader, member, child]) for (const after of by === 'an ending' ? ['answer', 'fail'] : ['answer', 'fail', 'hang, and Rigger exits']) await t.test(`a read shows ${shows}, and later reads ${after}`, async (t) => {
    const from = learned;
    // A member that outlives its kill holds the group past the reads that would empty it. Past the 30th read a pass only repeats those before it.
    for (const stays of [false, true]) for (let at = 1, made = true; made && at <= 30; at += 1) {
      const world = failedReadWorld(t);
      const [{ group }] = world.models;
      const [theirs, older] = [900_000_080, 900_000_081];
      const order = { count: 0, made: false, passed: undefined, knew: false, stopped: false };
      const takes = () => world.runsProcess(theirs, { group, started: LATER });
      // The program that has the id then has no leader and no older member to tell it by.
      const passes = () => {
        order.passed = world.signals.length;
        for (const pid of [group, older]) world.table.delete(pid);
        takes();
      };
      const { signal } = world.host;
      world.host.signal = (target, name) => {
        try { return signal(target, name); } catch (error) { order.knew ||= order.made && order.passed === undefined && target === -group && error.code === 'ESRCH'; throw error; }
      };
      const reads = ({ args, blocking }) => {
        if (order.stopped) return;
        if (order.made && order.passed === undefined) {
          passes();
          if (after !== 'answer') for (const part of ['whole', 'standing', 'group', 'starts', 'descendants', 'workspace', 'scratch', 'other']) world.fail(part, after === 'fail' ? undefined : HANGS);
        }
        if (blocking || (order.count += 1) !== at) return;
        order.made = true;
        for (const row of [...world.table.values()]) if (row.group === group) world.table.delete(row.pid);
        if (shows === child) return;
        const whole = args.includes('-g') || args.includes('-A');
        const asked = whole || (args.includes('-p') && String(args[args.indexOf('-p') + 1]).split(',').includes(String(group)));
        if (shows === leader) world.runsProcess(group, { group, started: LATER }); else world.runsProcess(older, { group, started: 'Thu Oct 29 11:00:00 2026' });
        takes();
        order.knew = lstart(args) && (shows === leader ? asked : args.includes('-g') || String(args.at(-1)).includes('pgid='));
      };
      let act;
      const begins = () => {
        world.runsProcess(group + 1, { group, outlives: stays });
        world.runsProcess(900_000_070, { cwd: act.workspace });
        world.runsProcess(900_000_071, { cwd: act.scratch, refuses: true });
        if (by === 'a pass') world.fail('scratch', undefined, 1);
      };
      if (by === 'an ending') {
        await world.start();
        await world.advance(1000);
        world.fail('scratch', undefined, 1);
        act = { workspace: world.workspaces[0], scratch: world.scratches[0], go() { begins(); world.onRead = reads; world.finish(); world.settled().then(() => { act.over = true; }); } };
      } else act = await acts(world, by, { begins, reads });
      act.go();
      await world.runsUntil(() => act.over || (after.endsWith('exits') && order.passed !== undefined), 'the act did not end');
      await world.settles();
      order.stopped = true;
      if (after.endsWith('exits')) exitCleanup();
      // An older member can be the dispatch's own after the clock moved, so it is named, and still never signalled.
      const listed = shows === member ? [] : signedIn(world.state).filter((pid) => [theirs, older].includes(pid));
      made = order.made;
      if (!made) break;
      world.healAll();
      if (order.passed === undefined) passes();
      await nextStart(world);
      if (!order.knew) continue;
      learned += 1;
      const sent = world.signals.slice(order.passed).filter(({ target, name }) => name !== 0 && [-group, group, theirs].includes(target));
      assert.deepEqual([sent, listed, world.isEnded(theirs)], [[], [], false], `another program was signalled or named, its group shown by read number ${at}`);
    }
    assert.ok(learned > from, 'the premise: a read or a signal shows it');
  });
  assert.ok(learned > 50, `the premise: the orders are made, ${learned}`);
});

// The defect: the record names by its number and start time alone a process whose name and command line a read gave.
// Part of R-STATE-56, whose own test is above.
test('a member the start-time read confirmed keeps the name a later listing gave it, where every later read fails', { timeout: 60_000 }, async (t) => {
  for (const by of ACTS.slice(0, 2)) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const pid = world.models[0].group + 1;
    let named = false;
    const act = await acts(world, by, {
      begins() { world.runsProcess(pid, { group: pid - 1, name: 'named', cmd: 'named --by-a-read' }); },
      reads({ part, args }) {
        if (part === 'group' && args.at(-1) === 'pid=,command=') named = true;
        if (named && part === 'starts') for (const each of ['starts', 'standing', 'workspace']) world.fail(each);
      },
    });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    const held = readGroups(world.state).flatMap(({ unended = [] }) => unended).find((each) => each.pid === pid);
    assert.deepEqual([named, held?.name, held?.cmd], [true, 'named', 'named --by-a-read']);
  });
});

// The defect: a bound of the group's end begun on elapsed time and ended on the time of day, so that it has always passed.
test("the group's end by a pass or a group ending reads until its reads agree, and a pass waits a second on a process no one reaps", { timeout: 30_000 }, async (t) => {
  for (const by of ACTS.slice(0, 2)) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    let commands = 0;
    const act = await acts(world, by, {
      begins() { world.runsProcess(group + 1, { group, name: 'before', cmd: 'before' }); world.keepsGroup(group); },
      reads({ part, args }) {
        // It becomes another program between the two reads of its command line, so the first round cannot agree.
        if (part === 'group' && args.at(-1) === 'pid=,command=' && (commands += 1) === 2) Object.assign(world.table.get(group + 1), { name: 'after', cmd: 'after' });
      },
    });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.ok(commands > 2, 'the reads of the group did not go on until two agreed');
    assert.deepEqual(world.events.filter(({ pid, event }) => pid === group + 1 && event.endsWith('.killed')).map(({ name, cmd }) => ({ name, cmd })).at(-1), { name: 'after', cmd: 'after' });
    assert.deepEqual(world.named('group.killed'), [], 'it says no read just before the kill listed the group');
    if (by !== ACTS[0]) return;
    const { at } = world.signals.find(({ target, name }) => target === -group && name === 'SIGKILL');
    const next = world.reads.find((read) => read.at > at && !['group', 'starts'].includes(read.part));
    assert.ok(next.at >= at + 1000 && next.at < at + 1500, `it waited ${next.at - at} ms on the group`);
  });
});

// The defect: a process that outlives its kill named as late as the clock was set back.
test("a process that outlives a pass's kill is a sign 10 s after it, though the host's clock is set back meanwhile", { timeout: 30_000 }, async (t) => {
  for (const place of ['the group', 'a directory']) await t.test(place, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pid = place === 'the group' ? group + 1 : 900_000_070;
    const act = await acts(world, ACTS[0], { begins() { world.runsProcess(pid, { outlives: true, ...(pid === group + 1 ? { group } : { cwd: act.scratch }) }); } });
    act.go();
    const killed = () => world.signals.find(({ target, name }) => [pid, -group].includes(target) && name === 'SIGKILL' && world.table.get(pid)?.outlives);
    await world.runsUntil(killed, 'it was not killed');
    await world.advance(1000);
    world.setsClock(-HOUR);
    await world.runsUntil(() => world.standing().includes(`process ${pid}`), 'it is no sign');
    const after = world.clock.elapsed() - killed().at;
    assert.ok(after >= 10_000 && after <= 12_500, `it is a sign ${after} ms after its kill`);
  });
});

// The defect: a stopped dispatch that waits on a group L0 cannot confirm for as long as the clock was set back.
test("a stopped dispatch gives up a group L0 cannot confirm 30 s after its stop, though the host's clock is set back or on", { timeout: 30_000 }, async (t) => {
  for (const sets of [0, -HOUR, HOUR]) await t.test(`the clock moved by ${sets} ms`, async (t) => {
    const world = failedReadWorld(t);
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.advance(1000);
    world.fail('starts');
    const stopped = world.clock.elapsed();
    stop.abort();
    await world.advance(1000);
    world.setsClock(sets);
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    const after = world.clock.elapsed() - stopped;
    assert.ok(after >= STOPPED && after <= 60_000, `it settled ${after} ms after its stop`);
    await assert.rejects(world.runs[0], /was stopped, and its group \d+ was not shown ended/);
  });
});

// The defect: a directory a stop left unread, though no read failed, counted from the time of day.
test("a directory a stop's ending may not search stands 30 s after the stop, though no read failed and the host's clock is set back or on", { timeout: 30_000 }, async (t) => {
  // Three hours back takes the time of day below the elapsed time.
  for (const sets of [0, -3 * HOUR, HOUR]) await t.test(`the clock moved by ${sets} ms`, async (t) => {
    const world = failedReadWorld(t);
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.advance(1000);
    const [place] = world.workspaces;
    const { stat } = world.host;
    world.host.stat = (path, options) => { if (path === place) throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' }); return stat(path, options); };
    world.setsClock(sets);
    const stopped = world.clock.elapsed();
    stop.abort();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.equal(firstFailed(world), undefined, 'the premise: no read failed');
    const after = world.clock.elapsed() - stopped;
    assert.ok(after >= STOPPED && after <= 60_000, `its dispatch settled ${after} ms after the stop`);
    assert.deepEqual(world.standing(), [`directory ${place}`]);
  });
});

// The defects: a read under way as another shows the group's id gone taken by itself, so a group it holds with no leader is the dispatch's again; or
// what such a read alone shows of the dispatch's own processes told to no one.
// Part of R-STATE-44, whose own test is above.
test('a read under way as another shows that the group id has left the dispatch makes no process the dispatch\'s', { timeout: 60_000 }, async (t) => {
  /** Has the next read of `part` answer `rows` once the test calls what this answers. */
  const holds = (world, part) => {
    const held = { answers: undefined };
    world.fail(part, { hold(done) { held.answers = done; }, status: 0, get stdout() { return held.rows; }, stderr: '' }, 1);
    return held;
  };
  const line = (pid, parent, group, started = LATER) => `${pid} ${parent} ${group} ${started}\n`;
  /** Two dispatches, the first with its stop's ending waiting on its first read of the group. */
  const stopped = async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.start();
    await world.advance(2000);
    const [{ group }] = world.models;
    const starts = holds(world, 'starts');
    stop.abort();
    await world.runsUntil(() => starts.answers !== undefined, 'the stop did not wait on its read of the group');
    return { world, group, starts, member: group + 61 };
  };
  const signalled = (world, pid) => world.signals.some(({ target, name }) => Math.abs(target) === pid && name === 'SIGKILL');
  await t.test('a read made for another dispatch answers after a group ending\'s read showed another leader', async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start();
    await world.advance(2000);
    const [{ group }] = world.models;
    const [member, child] = [group + 61, group + 62];
    world.table.delete(group + 1);
    world.fail('descendants', HANGS, 1);
    world.finish();
    await world.runsUntil(() => world.reads.at(-1).part === 'descendants', 'the ending did not go on to its descendant');
    const starts = holds(world, 'starts');
    groupEnding(world);
    await world.runsUntil(() => starts.answers !== undefined, 'the group ending did not wait on its read of the group');
    const whole = holds(world, 'whole');
    await world.runsUntil(() => whole.answers !== undefined, 'no read was made for the other dispatch');
    world.runsProcess(member, { started: LATER });
    world.runsProcess(child, { started: LATER });
    starts.rows = `${group} S ${LATER}\n${member} S ${LATER}\n`;
    starts.answers();
    await world.settles();
    assert.equal(entryOf(world, 'd-0').vacated, true, 'the premise: a read showed the group another\'s');
    whole.rows = line(1, 0, 1) + line(member, 1, group) + line(child, member, child);
    whole.answers();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([member, child].map((pid) => [signalled(world, pid), world.isEnded(pid)]), [[false, false], [false, false]]);
    assert.deepEqual(world.recorded(), [], 'another program is named');
  });
  await t.test('G8: the read that would confirm the group before a stop\'s second kill answers after the dispatch\'s own table read showed another leader', async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const stop = new AbortController();
    await world.start({ stopping: stop.signal });
    await world.start();
    await world.advance(2000);
    const [{ group }] = world.models;
    const member = group + 61;
    world.table.get(group + 1).outlives = true;
    const kills = () => world.signals.filter(({ target, name }) => target === -group && name === 'SIGKILL').length;
    let [starts, whole, sent] = [undefined, undefined, 0];
    world.onRead = ({ part }) => {
      if (part === 'whole' && whole === undefined && world.models[0].host.spawn().signalCode !== null) whole = holds(world, 'whole');
      if (part === 'starts' && kills() > 0 && starts === undefined) { starts = holds(world, 'starts'); sent = kills(); }
    };
    stop.abort();
    await world.runsUntil(() => starts?.answers !== undefined && whole?.answers !== undefined, 'the two reads are not under way');
    world.table.delete(group + 1);
    for (const pid of [group, member]) world.runsProcess(pid, { group, started: LATER });
    whole.rows = [...world.table.values()].map((row) => line(row.pid, row.parent, row.group, row.started)).join('');
    whole.answers();
    await world.settles();
    assert.equal(entryOf(world, 'd-0')?.vacated, true, 'the premise: a read showed the group another\'s');
    world.table.delete(group);
    starts.rows = `${member} S ${LATER}\n`;
    starts.answers();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([kills() - sent, world.isEnded(member), world.recorded()], [0, false, []]);
  });
  await t.test('a stop\'s read of the group answers after the ending emptied it, and lists a process that had left it', async (t) => {
    const { world, group, starts, member } = await stopped(t);
    world.fail('scratch', undefined, 1);
    world.runsProcess(member);
    world.finish();
    await world.runsUntil(() => entryOf(world, 'd-0')?.vacated === true, 'the ending did not empty the group');
    starts.rows = [group, group + 1, member].map((pid) => `${pid} S Thu Oct 29 12:00:00 2026\n`).join('');
    starts.answers();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([signalled(world, member), world.recorded().includes(`process ${member}`)], [false, true], 'it was signalled, or runs on with no record');
  });
});

// The defects: a whole-table read made for one dispatch that says something of another's group; or one taken before a group was made, which marks it.
// Part of R-STATE-44, whose own test is above.
test('a whole-table read says whose a group is only for a dispatch it is made for, and says nothing of a group newer than itself', { timeout: 60_000 }, async (t) => {
  const whole = (world, extra = []) => [...world.table.values(), ...extra].map(({ pid, parent, group, started }) => `${pid} ${parent} ${group} ${started}\n`).join('');
  const signalled = (world, ...targets) => world.signals.filter(({ target, name }) => targets.includes(target) && ['SIGSTOP', 'SIGTERM', 'SIGKILL'].includes(name)).map(({ target }) => target);
  // The ending has killed the group, whose exited member its parent has not reaped, so no signal has found the number free, and a pass waits on a descendant.
  for (const shows of ['no process of the group', 'another leader']) await t.test(`G2: another dispatch's read shows ${shows} while a pass waits on a descendant, and another program's leaderless group follows`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start();
    await world.advance(2000);
    const [{ group, escaped }] = world.models;
    const other = group + 61;
    const empties = world.keepsGroup(group);
    world.table.get(escaped).outlives = true;
    world.fail('scratch');
    world.finish();
    await world.runsUntil(() => world.passes() >= 1, 'no pass was made');
    let [step, sent] = [0, 0];
    world.onRead = ({ part, args }) => {
      if (step === 0 && part === 'descendants' && args[1] === String(escaped)) { step = 1; world.fail('descendants', HANGS, 1); empties(); if (shows === 'another leader') for (const pid of [group, other]) world.runsProcess(pid, { group, started: LATER }); }
      else if (step === 1 && part === 'whole') step = 2;
      else if (step === 2) { step = 3; sent = world.signals.length; world.table.delete(group); world.runsProcess(other, { group, started: LATER }); }
    };
    await world.runsUntil(() => step === 3, 'the reads were not made in that order');
    assert.equal(entryOf(world, 'd-0').vacated, undefined, 'another dispatch\'s read marked the entry');
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([signalled({ signals: world.signals.slice(sent) }, other, -group), world.isEnded(other)], [[], false], 'another program was signalled');
    world.table.get(escaped).outlives = false;
  });
  // A command's own ending makes no read between its kills that says whose the group is, as at the base ("Not in this card").
  await t.test('a group ending\'s own read shows another leader between two kills it repeats until the group empties', async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start({ card: 7 });
    await world.advance(2000);
    const [{ group }] = world.models;
    const other = group + 61;
    world.table.get(group + 1).outlives = true;
    let sent;
    const kills = () => signalled(world, -group).length;
    world.onRead = ({ part }) => {
      if (part !== 'whole' || sent !== undefined || kills() === 0 || !world.isEnded(group)) return;
      sent = kills();
      world.table.delete(group + 1);
      for (const pid of [group, other]) world.runsProcess(pid, { group, started: LATER });
    };
    groupEnding(world);
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.ok(sent > 0, 'the premise: the read followed a kill of the group');
    assert.deepEqual([kills() - sent, world.isEnded(group), world.isEnded(other), world.recorded()], [0, false, false, []], 'another program was signalled or named');
  });
  // An exited process that no read of the dispatch's has listed can be all that the pass's first read of the group lists, or be beside a live one.
  for (const joins of [undefined, 'before', 'after']) for (const shows of ['no process of the group', 'another leader']) await t.test(`${shows === 'another leader' ? 'G6' : 'G5'}: another dispatch's read shows ${shows} between two passes of one that waits, and another program's leaderless group follows${joins === undefined ? '' : `, an exited process in it, which a live one joins ${joins} the pass first reads the group`}`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start();
    await world.advance(2000);
    const [{ group }] = world.models;
    const [other, exited, elsewhere] = [group + 61, group + 62, group + 63];
    const empties = world.keepsGroup(group);
    world.fail('scratch');
    world.finish();
    await world.runsUntil(() => world.passes() >= 2, 'no two passes were made');
    let [step, sent, first, joined] = [0, 0, undefined, joins === undefined];
    world.onRead = ({ part }) => {
      if (joins === 'after' && first !== undefined && !joined) { joined = true; world.table.get(other).group = group; }
      if (step === 0 && part === 'whole') {
        step = 1;
        empties();
        if (shows === 'another leader') for (const pid of [group, other]) world.runsProcess(pid, { group, started: LATER });
      } else if (step === 1) {
        step = 2;
        // The passes before then stopped and killed the dispatch's own group.
        sent = world.signals.length;
        world.table.delete(group);
        world.runsProcess(other, { group: joins === 'after' ? elsewhere : group, started: LATER });
        if (joins !== undefined) world.runsProcess(exited, { group, started: LATER, state: 'Z', kept: true });
        joined ||= joins === 'before';
      }
      if (step === 2 && part === 'starts') first ??= [...world.table.values()].filter((row) => row.group === group).map(({ pid }) => pid);
    };
    await world.runsUntil(() => step === 2, 'no read showed it, or none followed');
    assert.equal(entryOf(world, 'd-0').vacated, undefined, 'another dispatch\'s read marked the entry');
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    if (joins !== undefined) assert.deepEqual([joined, first], [true, joins === 'before' ? [other, exited] : [exited]], 'the premise: what the first read of the group listed');
    assert.deepEqual([signalled({ signals: world.signals.slice(sent) }, other, -group), world.isEnded(other)], [[], false], 'another program was signalled');
  });
  await t.test('the read a claim makes of what signs name shows another leader between two passes of a dispatch that waits', async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start();
    await world.advance(2000);
    const [{ group }] = world.models;
    const empties = world.keepsGroup(group);
    world.fail('scratch');
    world.finish();
    await world.runsUntil(() => world.passes() >= 1, 'no pass was made');
    await world.settles();
    empties();
    world.runsProcess(group, { started: LATER });
    processSigns([{ pid: group + 90 }], { host: world.host });
    assert.equal(entryOf(world, 'd-0').vacated, undefined, 'a read made for no dispatch marked the entry');
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.equal(world.isEnded(group), false, 'another program was signalled');
  });
  for (const held of ['another leader', 'no process of the group', 'members of an earlier group']) await t.test(`G3: it began before the group was made, holds ${held}, and answers once the command has returned`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [, { group, escaped }] = world.models;
    await world.start();
    await world.settles();
    const before = 'Thu Oct 29 11:00:00 2026';
    const rows = { 'another leader': [[group, group]], 'no process of the group': [], 'members of an earlier group': [[group + 1, group]] }[held].map(([pid, of]) => ({ pid, parent: 1, group: of, started: before }));
    let release;
    world.onRead = ({ part }) => {
      if (part !== 'whole' || release !== undefined) return;
      release = () => {};
      world.fail('whole', { hold(done) { release = done; }, status: 0, stdout: whole({ table: new Map([...world.table].filter(([pid, row]) => row.group !== group && pid !== escaped)) }, rows), stderr: '' }, 1);
    };
    await world.runsUntil(() => release !== undefined, 'no read was held');
    await world.start({ id: 'd-short', card: 7 });
    world.finish(1);
    await world.settles();
    assert.equal(world.ended, 0, 'the premise: its ending waits on the read');
    release();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([world.isEnded(group + 1), world.isEnded(escaped), world.recorded()], [true, true, []], 'the dispatch\'s own processes run on');
  });
  await t.test('G10: a read begun as the command ran shows another leader once it has returned, and another dispatch\'s read alone shows that program\'s member and its child', async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start();
    await world.advance(2000);
    const [{ group }] = world.models;
    const [member, child] = [group + 61, group + 62];
    let release;
    world.fail('whole', { hold(done) { release = done; }, status: 0, get stdout() { return whole(world); }, stderr: '' }, 1);
    await world.runsUntil(() => release !== undefined, 'no read was held');
    world.finish();
    world.table.delete(group + 1);
    world.runsProcess(group, { group, started: LATER });
    // Both reads the ending then makes for itself fail, so the next that answers is the other dispatch's.
    world.fail('whole', undefined, 2);
    world.fail('descendants', HANGS, 1);
    let wholes = 0;
    world.onRead = ({ part }) => {
      if (part !== 'whole') return;
      wholes += 1;
      if (wholes !== 1) return;
      world.table.delete(group);
      world.runsProcess(member, { group, started: LATER });
      world.runsProcess(child, { parent: member, started: LATER });
    };
    release();
    await world.runsUntil(() => wholes === 3, 'no read was made for the other dispatch');
    await world.settles();
    assert.equal(world.reads.at(-1).failed, false, 'the premise: it answered');
    assert.equal(world.ended, 0, 'the premise: the ending waits on its descendant');
    for (const pid of [member, child]) Object.assign(world.table.get(pid), { group: pid, parent: 1 });
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([signalled(world, member, child), [member, child].map(world.isEnded), world.recorded()], [[], [false, false], []]);
    assert.equal(world.events.some(({ pid }) => [member, child].includes(pid)), false, 'the event record names another program');
  });
  for (const answers of ['fails', 'shows no live leader']) await t.test(`G11: another dispatch's read shows the leader of the group a pass has listed, while the pass's confirming read stalls, which then ${answers}`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [{ group }] = world.models;
    const other = group + 61;
    let release;
    const stalls = { hold(done) { release = done; }, status: 0, stdout: '', stderr: answers === 'fails' ? 'the starts read failed' : '' };
    const act = await acts(world, 'a pass', {
      begins() { world.runsProcess(group + 1, { group }); },
      reads({ part }) {
        if (part !== 'group' || world.table.has(other)) return;
        world.table.delete(group + 1);
        for (const pid of [group, other]) world.runsProcess(pid, { group, started: LATER });
        world.fail('starts', stalls, 1);
      },
    });
    act.go();
    await world.runsUntil(() => world.runs.length === 1 && release !== undefined, 'the confirming read did not stall');
    await world.start({ id: 'd-other', card: 7 });
    const from = world.reads.length;
    await world.runsUntil(() => world.reads.slice(from).some(({ part }) => part === 'whole'), 'no read was made for the other dispatch');
    await world.settles();
    assert.equal(entryOf(world, 'd-0').vacated, undefined, 'another dispatch\'s read marked the entry');
    world.table.delete(group);
    const sent = world.signals.length;
    if (answers !== 'fails') stalls.stdout = `${other} S ${LATER}\n`;
    release();
    await world.runsUntil(() => act.over || world.ended === 1, 'the pass did not settle');
    assert.deepEqual([signalled({ signals: world.signals.slice(sent) }, other, -group), world.isEnded(other)], [[], false], 'another program was signalled');
  });
  await t.test('G12: a read made for the dispatch lists no process of the group, and a signal finds none, before another program\'s leaderless group takes the number', async (t) => {
    const world = failedReadWorld(t);
    await world.start();
    await world.advance(2000);
    const [{ group }] = world.models;
    const other = group + 61;
    world.table.delete(group + 1);
    world.fail('descendants', HANGS, 1);
    let waits = false;
    world.onRead = ({ part }) => {
      if (part !== 'descendants' || waits) return;
      waits = true;
      assert.equal(entryOf(world, 'd-0').vacated, true, 'the read marked nothing');
      world.runsProcess(other, { group, started: LATER });
    };
    world.finish();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.equal(waits, true, 'the premise: the ending waited on a descendant before its group');
    assert.deepEqual([signalled(world, other, -group), world.isEnded(other), world.recorded()], [[], false, []]);
    assert.equal(world.events.some(({ pid }) => pid === other), false, 'the event record names another program');
  });
  // Such a read cannot tell whose these are: another program's that took the number and lost its leader, or the dispatch's own.
  for (const own of [false, true]) await t.test(`${own ? 'G4: ' : ''}it began before the group was made, and answers once the group has emptied${own ? ', listing the dispatch\'s own member and its child but no leader' : ' and gone to another program whose leader is over'}`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [, { group, escaped }] = world.models;
    await world.start();
    await world.settles();
    const [other, child] = [group + 61, group + 62];
    const started = own ? 'Thu Oct 29 12:00:00 2026' : LATER;
    let release;
    world.onRead = ({ part }) => {
      if (part !== 'whole' || release !== undefined) return;
      release = () => {};
      const rows = [{ pid: other, parent: 1, group, started }, { pid: child, parent: other, group: child, started }];
      world.fail('whole', { hold(done) { release = done; }, status: 0, stdout: whole({ table: new Map([...world.table].filter(([pid, row]) => row.group !== group && pid !== escaped)) }, rows), stderr: '' }, 1);
    };
    await world.runsUntil(() => release !== undefined, 'no read was held');
    await world.start({ id: 'd-short', card: 7 });
    world.finish(1);
    world.table.delete(group + 1);
    await world.settles();
    endRecordedGroups({ directory: world.state, sink: world.sink, host: world.host, ends: ({ card }) => card === 7 }).catch(() => {});
    await world.runsUntil(() => entryOf(world, 'd-short')?.vacated === true, 'nothing showed the group empty');
    assert.equal(world.ended, 0, 'the premise: its ending waits on the read');
    for (const pid of [other, child]) world.runsProcess(pid, { started });
    release();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([signalled(world, other, child), world.recorded()], [[], [`process ${other}`, `process ${child}`]], 'one the read cannot place was signalled, or left unnamed');
  });
  // No read fails here, so nothing but the read itself says that the child is the dispatch's.
  for (const [lists, older] of [[true, false], [false, false], [false, true]]) await t.test(`${lists ? 'G9' : 'G4'}: it began as the command ran, lists ${lists ? 'the recorded leader' : 'no leader'}${older ? ' and a member that reads as started before it' : ''}, and answers once a group ending has emptied the group`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start({ card: 7 });
    await world.settles();
    const [{ group, escaped }] = world.models;
    // The first read has tracked the escaped one. Only the held one shows these two, and one of them ends before it answers.
    const [child, over] = [group + 63, group + 64];
    for (const pid of [child, over]) world.runsProcess(pid, { parent: group + 1 });
    let release;
    world.onRead = ({ part }) => {
      if (part !== 'whole' || release !== undefined) return;
      release = () => {};
      const rows = [...world.table.values()].filter(({ pid }) => lists || pid !== group).map((row) => (older && row.pid === group + 1 ? { ...row, started: 'Thu Oct 29 11:59:00 2026' } : row));
      world.fail('whole', { hold(done) { release = done; }, status: 0, stdout: whole({ table: new Map(rows.map((row) => [row.pid, row])) }), stderr: '' }, 1);
    };
    await world.runsUntil(() => release !== undefined, 'no read was held');
    for (const pid of [group + 1, over]) world.table.delete(pid);
    for (const pid of [escaped, child]) world.table.get(pid).parent = 1;
    groupEnding(world);
    await world.runsUntil(() => entryOf(world, 'd-0')?.vacated === true, 'nothing showed the group empty');
    release();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.equal(world.reads.some(({ part, failed }) => failed && part !== 'whole'), false, 'the premise: no read failed');
    assert.deepEqual([world.isEnded(child), signalled(world, child).length > 0, world.isEnded(escaped), world.recorded()], lists ? [true, true, true, []] : [false, false, true, [`process ${child}`]]);
    assert.deepEqual(world.named('survivor.unended').map(({ pid }) => pid), lists ? [] : [child], 'the ending names one it tracked, or one that is over');
  });
  await t.test('G9: it began before the group was made, lists its leader, and answers once a group ending has emptied the group', async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [, { group }] = world.models;
    await world.start();
    await world.settles();
    const child = world.runsProcess(group + 63);
    let release;
    world.onRead = ({ part }) => {
      if (part !== 'whole' || release !== undefined) return;
      release = () => {};
      world.fail('whole', { hold(done) { release = done; }, status: 0, stdout: whole(world).replace(`${child} 1 `, `${child} ${group + 1} `), stderr: '' }, 1);
    };
    await world.runsUntil(() => release !== undefined, 'no read was held');
    await world.start({ id: 'd-short', card: 7 });
    world.finish(1);
    world.table.delete(group + 1);
    await world.settles();
    endRecordedGroups({ directory: world.state, sink: world.sink, host: world.host, ends: ({ card }) => card === 7 }).catch(() => {});
    await world.runsUntil(() => entryOf(world, 'd-short')?.vacated === true, 'nothing showed the group empty');
    release();
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([world.isEnded(child), world.recorded()], [true, []]);
  });
  for (const shares of [false, true]) for (const hangs of [false, true]) await t.test(`a whole-table read shows another leader as a group ending reads, at the bound on its kill, a member that leaves the group${shares ? ', listed beside another program' : ''}${hangs ? ', and the next read hangs' : ''}`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    await world.start();
    await world.start({ card: 7 });
    await world.advance(2000);
    const [{ group }] = world.models;
    const [member, other] = [group + 1, group + 61];
    world.table.get(member).outlives = true;
    let [first, release] = [undefined, undefined];
    world.onRead = ({ part, args }) => {
      if (part !== 'group' || args.at(-1) !== 'pid=,stat=' || release !== undefined) return;
      if (first === undefined && signalled(world, -group).length > 0) first = world.clock.elapsed();
      if (first === undefined || world.clock.elapsed() - first < KILL_BOUND - 500) return;
      release = () => {};
      world.fail('group', { hold(done) { release = done; }, status: 0, stdout: `${member} S\n${shares ? `${other} S\n` : ''}`, stderr: '' }, 1);
      Object.assign(world.table.get(member), { group: member, parent: 1 });
      for (const pid of [group, other]) world.runsProcess(pid, { group, started: LATER });
    };
    if (hangs) world.fail('workspace', HANGS, 1);
    groupEnding(world);
    await world.runsUntil(() => release !== undefined && world.clock.elapsed() - first > KILL_BOUND && entryOf(world, 'd-0')?.vacated === true, 'no read showed another leader as the ending read the group');
    const sent = signalled(world, -group).length;
    release();
    await world.settles();
    assert.deepEqual(world.standing(), [`process ${member}`], 'what stands once the read has answered');
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([signalled(world, -group).length - sent, world.recorded().filter((sign) => !hangs || !sign.startsWith('directory ')), world.isEnded(other)], [0, [`process ${member}`], false]);
  });
});

// The defects: a start time the host's clock moved taken to show the group of a command that still runs another's, so that its time limit, a group ending or its own
// ending leaves the group running with no record; or a read begun before the group was made taken to show what is the dispatch's.
// Part of R-STATE-44, whose own test is above.
test('while its command runs, no read shows a dispatch\'s group to be another\'s', { timeout: 60_000 }, async (t) => {
  const [EARLIER, OWN] = ['Thu Oct 29 11:59:00 2026', 'Thu Oct 29 12:00:00 2026'];
  /** The world of two dispatches, whose clock `moves` one process of the first's group, the leader or the member. */
  const moving = async (t, { timeout, at, to }) => {
    const world = failedReadWorld(t, { count: 2, timeout });
    await world.start();
    await world.start();
    await world.settles();
    const [{ group }] = world.models;
    const pid = at === 'leader' ? group : group + 1;
    return { world, group, pid, moves: () => { world.table.get(pid).started = to; } };
  };
  const over = (world) => world.events.some(({ event, dispatch }) => event === 'dispatch.end' && dispatch === 'd-0');
  const unended = (world, group) => world.events.filter(({ event, pid }) => event.endsWith('.unended') && [group, group + 1].includes(pid));
  const endsWhole = (world, group) => {
    assert.ok(world.signals.some(({ target, name }) => target === -group && name === 'SIGKILL'), 'the group was not killed');
    assert.deepEqual([[group, group + 1].filter((pid) => !world.isEnded(pid)), world.recorded()], [[], []], 'the group runs on, or a sign stands');
  };
  const moved = [['leader', LATER, 'its leader at a later start'], ['leader', EARLIER, 'its leader at an earlier start'], ['member', EARLIER, 'a member at an earlier start than its leader']];
  for (const [at, to, shows] of moved) {
    await t.test(`G7: another dispatch's read shows ${shows}, and the command then passes its time limit`, async (t) => {
      const { world, group, moves } = await moving(t, { timeout: 10_000, at, to });
      moves();
      const from = world.reads.length;
      await world.advance(3000);
      assert.ok(world.reads.slice(from).some(({ part }) => part === 'whole'), 'the premise: a read was made');
      assert.equal(entryOf(world, 'd-0').vacated, undefined, 'a read marked the entry while the command ran');
      await world.runsUntil(() => over(world), 'the dispatch did not settle');
      endsWhole(world, group);
      assert.deepEqual(unended(world, group), [], 'a member is named as not ended');
    });
    for (const nth of [1, 2]) await t.test(`G7: ${nth === 1 ? 'the first read' : 'the confirming read alone'} of a group ending shows ${shows}`, async (t) => {
      const { world, group, moves } = await moving(t, { at, to });
      let [starts, marked] = [0, false];
      world.onRead = ({ part }) => {
        if (part === 'starts' && (starts += 1) === nth) moves();
        if (starts >= nth && !world.isEnded(group)) marked ||= entryOf(world, 'd-0')?.vacated === true || unended(world, group).length > 0;
      };
      const ending = groupEnding(world);
      await world.runsUntil(() => ending.settled && over(world), 'the group ending did not settle');
      assert.ok(starts >= nth, 'the premise: the read was made');
      assert.equal(marked, false, 'a read marked the entry, or named a member, while the command ran');
      endsWhole(world, group);
      // Once the command has returned, a read that shows a member started before the leader names it (L4), though the kill has been sent.
      if (at === 'leader') assert.deepEqual(unended(world, group), [], 'a member is named as not ended');
    });
  }
  // The kernel can answer that a group holds no process while its leader has exited and Rigger has not reaped it (`occupied`).
  await t.test('G7: a signal of a group ending finds no process in the group, and the command then passes its time limit', async (t) => {
    const world = failedReadWorld(t, { count: 2, timeout: 10_000 });
    const [{ group }] = world.models;
    const { signal } = world.host;
    let finds = true;
    let asked = 0;
    world.host.signal = (target, name) => {
      if (target !== -group || finds) return signal(target, name);
      asked += 1;
      throw Object.assign(new Error('kill ESRCH'), { code: 'ESRCH' });
    };
    await world.start();
    await world.start({ card: 7 });
    await world.settles();
    finds = false;
    groupEnding(world);
    await world.runsUntil(() => asked > 0, 'no signal was sent to the group');
    await world.settles();
    assert.equal(entryOf(world, 'd-0').vacated, undefined, 'a signal marked the entry while the command ran');
    finds = true;
    await world.runsUntil(() => over(world), 'the dispatch did not settle');
    endsWhole(world, group);
  });
  // The read says nothing of whose the group is, so the ending, which reads for itself, ends what the command left.
  for (const part of ['whole', 'starts']) await t.test(`${part === 'whole' ? 'another dispatch\'s read' : 'a group ending\'s read'} begun as the command ran shows its leader at a later start, and answers once it has returned`, async (t) => {
    const { world, group } = await moving(t, { at: 'leader', to: LATER });
    let release;
    const line = (pid, parent, of, started) => (part === 'whole' ? `${pid} ${parent} ${of} ${started}\n` : of === group ? `${pid} S ${started}\n` : '');
    world.fail(part, { hold(done) { release = done; }, status: 0, stdout: line(1, 0, 1, OWN) + line(group, 1, group, LATER) + line(group + 1, group, group, LATER), stderr: '' }, 1);
    if (part === 'starts') groupEnding(world);
    await world.runsUntil(() => release !== undefined, 'no read was held');
    world.finish();
    release();
    await world.runsUntil(() => over(world), 'the dispatch did not settle');
    endsWhole(world, group);
    assert.deepEqual(unended(world, group), [], 'a member is named as not ended');
  });
  // With the host's clock moved back since, the earlier holder's leader reads as started later.
  for (const [lists, holds, started] of [['its leader', true, EARLIER], ['its leader, at a later start,', true, LATER], ['a member', false, EARLIER]]) for (const returned of [false, true]) await t.test(`G3: a read begun before the group was made lists ${lists} of the number's earlier holder, and answers ${returned ? 'with a failed read of the ending pending' : 'while the command runs'}`, async (t) => {
    const world = failedReadWorld(t, { count: 2 });
    const [, { group, escaped }] = world.models;
    await world.start();
    await world.settles();
    const [holder, child] = [holds ? group : group + 40, world.runsProcess(group + 70, { started })];
    let release;
    world.onRead = ({ part }) => {
      if (part !== 'whole' || release !== undefined) return;
      release = () => {};
      const others = [...world.table.values()].filter((row) => row.group !== group && ![escaped, child].includes(row.pid));
      const rows = [...others, { pid: holder, parent: 1, group, started }, { pid: child, parent: holder, group: child, started }];
      world.fail('whole', { hold(done) { release = done; }, status: 0, stdout: rows.map((row) => `${row.pid} ${row.parent} ${row.group} ${row.started}\n`).join(''), stderr: '' }, 1);
    };
    await world.runsUntil(() => release !== undefined, 'no read was held');
    await world.start({ id: 'd-short', card: 7 });
    if (returned) {
      world.fail('scratch');
      world.finish(1);
      await world.settles();
    }
    release();
    await world.advance(1000);
    if (returned) await world.runsUntil(() => world.pendingBefore(), 'no read of the ending failed');
    else world.finish(1);
    await world.runsUntil(() => world.ended === 1, 'the dispatch did not settle');
    assert.deepEqual([world.isEnded(child), world.isEnded(group + 1), world.recorded().includes(`process ${child}`)], [false, true, false], 'the earlier holder\'s child was ended or named, or the dispatch\'s own member was not');
  });
});

// The defect: a process the census listed, which left as its group emptied, forgotten with the group and so run on with no record.
// Part of R-STATE-44, whose own test is above.
test("a member the census alone listed, which leaves as its group empties, is named", { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const pid = group + 2;
  let [joined, left] = [false, false];
  const act = await acts(world, 'a pass', {
    begins() { world.runsProcess(group + 1, { group }); },
    reads({ part }) {
      if (part === 'group' && !joined) { joined = true; world.runsProcess(pid, { group, parent: group + 1 }); }
      if (part === 'starts' && joined && !left) { left = true; Object.assign(world.table.get(pid), { group: pid, parent: 1 }); world.table.delete(group + 1); }
    },
  });
  act.go();
  await world.runsUntil(() => act.over, 'the act did not end');
  assert.deepEqual([joined, left], [true, true], 'the premise: it was listed, and left as the group emptied');
  assert.ok(signedIn(world.state).includes(pid), 'the process runs on, and no sign names it');
});

// The defect: a stop refused in a group ending known to that ending alone, so Rigger's exit records nothing of the process.
// Part of R-STATE-45, whose own test is above.
test("a process a card's group ending could not stop or end is a sign in the record where Rigger exits during the next read", { timeout: 30_000 }, async (t) => {
  for (const [what, dated] of [['a stop refused, its start time not yet read', false], ['one that outlives its kill, its start time read before', true]]) await t.test(what, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pid = dated ? group + 1 : 900_000_070;
    let held = false;
    const act = await acts(world, "the card's group ending", {
      begins() { world.runsProcess(pid, dated ? { group, outlives: true } : { cwd: act.workspace, refuses: true }); },
      reads({ part, args }) {
        const next = dated ? part === 'starts' && world.clock.elapsed() >= 10_000 && world.standing().includes(`process ${pid}`) : part === 'descendants' && args[1] === String(pid);
        if (!held && next) { held = true; world.fail(part, HANGS, 1); }
      },
    });
    act.go();
    await world.runsUntil(() => held || act.over, 'the ending did not go on');
    await world.settles();
    assert.equal(held, true, 'the premise: a read is in flight');
    exitCleanup();
    assert.ok(signedIn(world.state).includes(pid), 'the process is no sign');
  });
});

// The defect: a later pass that cannot read the name puts in place of a sign one that names the process by its number alone.
// Part of R-STATE-44, whose own test is above.
test('a sign keeps the name a read gave as a later pass finds the process refused again', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const pid = 900_000_070;
  const found = [];
  const act = await acts(world, 'a pass', {
    begins() { world.runsProcess(pid, { cwd: act.workspace, refuses: true, name: 'named', cmd: 'named --once' }); world.fail('scratch'); },
    reads({ part, args }) { if (found.length > 0 && args.at(-1) === 'ucomm=') world.fail('other'); if (part === 'scratch') found.push(signsStanding(world.state, { host: world.host }).find((each) => each.pid === pid)); },
  });
  act.go();
  await world.runsUntil(() => found.length > 4, 'no later pass was made');
  assert.deepEqual(found.map((each) => each?.name), found.map(() => 'named'));
  world.healAll();
  world.table.delete(pid);
  await world.runsUntil(() => act.over, 'the act did not end');
});

// The defect: only a read of the group itself says its id has gone, so one of the recorded processes that shows another leader is passed over.
// Part of R-STATE-44, whose own test is above.
test("a group whose id the read of the recorded processes shows is another's is never signalled again", { timeout: 60_000 }, async (t) => {
  for (const by of ACTS.slice(0, 2)) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const theirs = 900_000_080;
    let [taken, from] = [false, undefined];
    const act = await acts(world, by, {
      begins() { world.runsProcess(group + 1, { group, outlives: true }); world.fail('scratch'); },
      reads({ part, blocking }) {
        if (taken && from === undefined) {
          from = world.signals.length;
          world.table.delete(group);
          world.table.get(theirs).parent = 1;
          world.heal('scratch');
        }
        if (blocking || part !== 'standing' || taken) return;
        taken = true;
        world.table.delete(group + 1);
        world.runsProcess(group, { group, started: LATER });
        world.runsProcess(theirs, { group, parent: group, started: LATER });
      },
    });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    world.healAll();
    if (from === undefined) { from = world.signals.length; world.table.delete(group); }
    await nextStart(world);
    assert.equal(taken, true, 'the premise: the read showed the other leader');
    assert.deepEqual([world.signals.slice(from).filter(({ target, name }) => name !== 0 && [-group, theirs].includes(target)), world.isEnded(theirs)], [[], false], 'another program was signalled');
  });
});

// The defect: what a listing showed in the group kept, and named, once another read shows the group another's.
// Part of R-STATE-44, whose own test is above.
test("a process a listing showed in the group is not named once the read of the recorded processes shows the group another's", { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const theirs = group + 2;
  let [listed, taken] = [false, false];
  const act = await acts(world, 'a pass', {
    begins() { world.runsProcess(group + 1, { group, outlives: true }); world.fail('scratch'); },
    reads({ part }) {
      if (part === 'group' && !listed) { listed = true; world.runsProcess(theirs, { group, started: LATER }); world.fail('starts'); }
      if (part !== 'standing' || !listed || taken) return;
      taken = true;
      world.table.delete(group + 1);
      world.runsProcess(group, { group, started: LATER });
      for (const each of ['group', 'starts', 'workspace']) world.fail(each);
    },
  });
  act.go();
  await world.runsUntil(() => act.over, 'the act did not end');
  assert.deepEqual([listed, taken, world.isEnded(theirs)], [true, true, false], 'the premise: a listing showed it, and the read the other leader');
  assert.equal(signedIn(world.state).includes(theirs), false, "another program's process is named");
});

// The defect: on Linux a host clock moved back makes the dispatch's own processes read as started before their recorded leader, so its group is taken for another's and left running with nothing said.
test("a dispatch's own group left running since its host's clock was moved back is named by number, and nothing signals it later", { timeout: 60_000 }, async (t) => {
  for (const [by, leads] of [['an ending', false], ['a pass', false], ["the card's group ending", false], ["the card's group ending", true]]) await t.test(`${by}, its leader ${leads ? 'alive' : 'gone'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pid = group + 1;
    const moves = () => {
      if (leads) world.runsProcess(group, { group }); else if (by !== 'an ending') world.table.delete(group);
      world.runsProcess(pid, { group });
      for (const row of world.table.values()) row.started = 'Thu Oct 29 11:59:59 2026';
    };
    if (by === 'an ending') {
      await world.start();
      await world.advance(1000);
      moves();
      world.finish();
      await world.settled();
    } else {
      const act = await acts(world, by, { begins: moves });
      act.go();
      await world.runsUntil(() => act.over, 'the act did not end');
    }
    const named = leads ? [group, pid] : [pid];
    assert.deepEqual(signedIn(world.state), named, 'the record does not name each by its number');
    assert.ok(named.every((each) => world.events.some((event) => event.event.endsWith('.unended') && event.pid === each)), 'the event record does not name each');
    await nextStart(world);
    assert.deepEqual([world.isEnded(pid), signedIn(world.state)], [false, named], 'the next start signalled it, or named it no longer');
    for (const each of named) world.table.delete(each);
    await nextStart(world);
    assert.deepEqual(signedIn(world.state), [], 'one that has ended is still a sign');
  });
});

// The defect: a process that joins the group after its host's clock was moved back reads as older than the leader, and one that joins once a read has confirmed the group is left running with nothing said.
// Part of R-STATE-56, whose own test is above.
test('a process that joins a group between two reads of one step, and reads as started before the recorded leader, is named by number and not signalled', { timeout: 60_000 }, async (t) => {
  for (const by of ACTS.slice(0, 2)) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const [member, joins] = [group + 1, group + 71];
    let from;
    const act = await acts(world, by, { begins() { world.table.delete(group); world.runsProcess(member, { group }); }, reads({ part }) {
      if (part !== 'group' || from !== undefined) return;
      from = world.signals.length;
      world.runsProcess(joins, { group, started: 'Thu Oct 29 11:59:59 2026' });
    } });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.equal(typeof from, 'number', 'the premise: the group was listed after a read confirmed it');
    // A pass ends the member by its own number, where a read shows it with the start it had.
    assert.deepEqual(signedIn(world.state).sort((a, b) => a - b), [member, joins].filter((pid) => !world.isEnded(pid)), 'a process runs on, and no sign names it');
    assert.ok(world.events.some(({ event, pid }) => event === 'recorded.unended' && pid === joins), 'the event record does not name it');
    assert.deepEqual([world.isEnded(joins), world.signals.slice(from).filter(({ target, name }) => name !== 0 && [-group, joins].includes(target))], [false, []], 'it was signalled');
  });
});

// The defect: a group given up while its command ran, since its start times moved with the host's clock, and left
// running by the next start.
test("a group whose command still runs is not given up where its start times move, and a start after Rigger is killed ends it", { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  await world.start();
  const rows = [...world.table.values()].map((row) => [row, row.started]);
  const reads = world.reads.length;
  for (const [row] of rows) row.started = 'Thu Oct 29 11:59:59 2026';
  await world.runsUntil(() => world.reads.slice(reads).filter(({ part }) => part === 'whole').length > 1, 'no read of the table answered');
  for (const [row, started] of rows) row.started = started;
  assert.deepEqual([readGroups(world.state).map(({ vacated }) => vacated), world.isEnded(group)], [[undefined], false], 'the group was given up as its command ran');
  await nextStart(world);
  assert.equal(world.isEnded(group), true, 'the start left the group running');
});

// The defect: a group given up, and left running, on a start time L0 could not read.
test('a start time L0 cannot read at the leader gives up no group, and a later pass ends it', { timeout: 60_000 }, async (t) => {
  for (const by of ACTS.slice(0, 2)) await t.test(by, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const act = await acts(world, by, { begins: () => { world.runsProcess(group, { group, started: 'Thu Zzz 29 12:00:00 2026' }); } });
    act.go();
    await world.runsUntil(() => act.over, 'the act did not end');
    assert.deepEqual([readGroups(world.state).map(({ vacated }) => vacated), world.isEnded(group)], [[undefined], false], 'the group was given up, or ended unconfirmed');
    world.runsProcess(group, { group });
    await nextStart(world);
    assert.equal(world.isEnded(group), true, 'the group was left running');
  });
});

// The defect: what a listing showed in the group told as the dispatch's by the read that shows the group another's.
// Part of R-STATE-56, whose own test is above.
test("a process listed in a group another program had taken is not named once a later pass shows the group another's", { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const theirs = group + 70;
  let taken = false;
  const act = await acts(world, 'a pass', { begins() { world.runsProcess(group + 1, { group }); }, reads({ part }) {
    if (part !== 'group' || taken) return;
    taken = true;
    world.table.delete(group + 1);
    for (const pid of [group, theirs]) world.runsProcess(pid, { group, started: LATER });
    world.fail('starts', undefined, 1);
  } });
  act.go();
  await world.runsUntil(() => act.over, 'the pass did not end');
  assert.deepEqual([taken, world.isEnded(theirs)], [true, false], 'the premise: a listing showed it');
  assert.deepEqual(signedIn(world.state), [], "another program's process is named");
});

// The defect: a process a listing showed in the group, gone from it by the read that gives the group up, left running with no sign.
// Part of R-STATE-56, whose own test is above.
test('a process that left its group before a read shows a member older than the recorded leader is named by number, and not signalled', { timeout: 30_000 }, async (t) => {
  const world = failedReadWorld(t);
  const [{ group }] = world.models;
  const [left, older] = [group + 70, group + 1];
  let [listed, starts, from] = [false, 0, undefined];
  const act = await acts(world, 'a pass', { begins() { world.runsProcess(older, { group }); }, reads({ part }) {
    if (part === 'group' && !listed) { listed = true; world.runsProcess(left, { group }); world.fail('starts', undefined, 1); return; }
    if (part !== 'starts' || !listed || from !== undefined) return;
    if ((starts += 1) < 2) return;
    from = world.signals.length;
    world.runsProcess(left, {});
    for (const row of world.table.values()) row.started = 'Thu Oct 29 11:59:59 2026';
  } });
  act.go();
  await world.runsUntil(() => act.over, 'the pass did not end');
  assert.equal(typeof from, 'number', 'the premise: a later read was made');
  assert.ok(signedIn(world.state).includes(left), 'the process runs on, and no sign names it');
  assert.deepEqual(world.signals.slice(from).filter(({ target, name }) => name !== 0 && [-group, left, older].includes(target)), [], 'it was signalled');
});

// The defect: a start names the processes of a group that reads as older than its recorded leader, though after the host restarts any program can have their numbers.
// Part of R-STATE-56, whose own test is above.
test('a start names and signals nothing in a group where a process reads as started before the recorded leader', { timeout: 30_000 }, async (t) => {
  for (const leads of [true, false]) await t.test(`its leader ${leads ? 'alive' : 'gone'}`, async (t) => {
    const world = failedReadWorld(t);
    const [{ group }] = world.models;
    const pid = group + 70;
    let from;
    const act = await acts(world, 'a start', { begins() {
      from = world.signals.length;
      world.table.delete(group + 1);
      if (leads) world.runsProcess(group, { group }); else world.table.delete(group);
      world.runsProcess(pid, { group });
      for (const row of world.table.values()) row.started = 'Thu Oct 29 11:59:59 2026';
    } });
    act.go();
    await world.runsUntil(() => act.over, 'the start did not end');
    assert.equal(act.failure, undefined, 'the start refused to begin work');
    assert.deepEqual([signedIn(world.state), world.events.filter(({ event, pid: named }) => event.endsWith('.unended') && [group, pid].includes(named))], [[], []], 'a process was named');
    assert.deepEqual(world.signals.slice(from).filter(({ target, name }) => name !== 0 && [-group, group, pid].includes(target)), [], 'a process was signalled');
  });
});
