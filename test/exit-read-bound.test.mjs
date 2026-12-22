// ABOUTME: Tests what L0's exit cleanup decides at the read bound its caller gives the call, in this
// process, from the exit-budget stand-in host's answers and clock: whether its census names a group
// or records the group's kill in their place, and how long its directory census waits on what it killed.

import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

import { UNREAPED_BOUND, atExit, containNow, runCommand } from '../src/substrate/process.mjs';
import { manualClock } from './clock-report-world.mjs';
import { budgetWorld, groupOf } from './exit-budget-world.mjs';
import { exitCleanup } from './exit-cleanup-listener.mjs';
import { trackerWorld } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { clockWith } from './loop-clock.mjs';

/**
 * The read timeout the caller gives the call: `test/never-stop.test.mjs`'s `CLEANUP_BOUND`, the
 * exit cleanup's own bound in the host tests whose decisions these prove.
 */
const BOUND = 1_000;

/**
 * Registrations of L0's exit cleanup made indirectly, for the two tests of `exitCleanup` below. When
 * L0's adapter registers its cleanup on `exit`, which it does once in this process, at its first
 * call, a `newListener` listener here prepends that same function, kept as `sameFunction`, and then
 * a distinct one, as code other than L0 may. Neither is a registration L0 made, so `exitCleanup`
 * must run L0's cleanup once and the distinct function never. A step handed to `atExit` counts the
 * cleanup's runs.
 */
const indirect = { sameFunction: undefined, distinctRan: 0, cleanups: 0 };
atExit(() => { indirect.cleanups += 1; });
process.on('newListener', function prependAlongsideL0(event, listener) {
  if (event !== 'exit' || indirect.sameFunction || !(new Error().stack ?? '').includes('/src/substrate/process.mjs:')) return;
  indirect.sameFunction = listener;
  process.prependListener('exit', listener);
  process.prependListener('exit', function distinctFromL0() { indirect.distinctRan += 1; });
});

/**
 * The world of one group under `plan`, `budgetWorld`'s, held by one call given `BOUND` as its read
 * timeout and, where `swept`, the group's workspace as its dispatch's directory, once L0's exit
 * cleanup has run over it: the L0 events the call recorded, each read L0 made in order with the
 * time it was given and what it returned, and the world's reads, signals and clock, counted from
 * the exit.
 */
async function exited(t, plan, { swept = false } = {}) {
  const directory = realpathSync(temporaryDirectory('rigger-exit-bound-', { context: t }));
  const world = budgetWorld(directory, { groups: [{ label: 1, ...plan }] }, { emitter: () => ({ emit() {} }) });
  const events = [];
  const answers = [];
  const work = join(directory, 'work.1');
  // Every read passes to the world unchanged; this records only what L0 asked and was answered.
  const spawnSync = (tool, args, options) => {
    const answer = world.host.spawnSync(tool, args, options);
    answers.push({ args: args.join(' '), timeout: options.timeout, stdout: answer.stdout, error: answer.error?.code });
    return answer;
  };
  // The world's command never exits, so the call settles only once the exit cleanup has taken it.
  runCommand({
    command: '/usr/bin/true', args: ['1'], cwd: directory, env: {}, timeout: 600_000, host: { ...world.host, spawnSync }, readTimeout: BOUND,
    emitter: { emit: (event, fields) => events.push({ event, ...fields }) }, ...(swept ? { directory: work } : {}),
  }).catch(() => {});
  await new Promise((resolve) => { setImmediate(resolve); });
  world.exit();
  exitCleanup();
  return { events, answers, work, ...world.report() };
}

/** The read of `group`'s states just before its kill, with which `containNow` confirms its census. */
const confirming = (group) => `-g ${group} -o pid=,stat=`;

// N2's decision, `test/never-stop.test.mjs`'s A0 exit answered control: the census, and the read
// that confirms it before the kill, answer within the bound.
// proves R-STATE-12, R-STATE-19
test('the exit cleanup names each member of a group whose census reads all answer before the read bound its caller gives the call', async (t) => {
  const group = groupOf(1);
  const { events, reads, signals, answers } = await exited(t, { speed: 5 });

  const kill = signals.find(({ target, name }) => target === -group && name === 'SIGKILL');
  assert.ok(kill !== undefined && kill.at < BOUND, `the premise: the census and its read before the kill answered within ${BOUND} ms, and the kill came at ${kill?.at}`);
  const confirmed = reads.filter(({ args, at }) => args.join(' ') === confirming(group) && at < kill.at);
  assert.equal(confirmed.length, 1, `no read confirmed the census before the kill: ${JSON.stringify(reads)}`);
  // The world's table holds the leader and its member, each running (`S`), until the kill.
  assert.deepEqual(answers.filter(({ args }) => args === confirming(group)).map(({ stdout }) => stdout), [`${group} S\n${group + 1} S\n`],
    'the read before the kill did not show both members alive');
  assert.deepEqual(events, [
    { event: 'survivor.killed', pid: group, name: 'stand-in', cmd: 'stand-in --held' },
    { event: 'survivor.killed', pid: group + 1, name: 'stand-in', cmd: 'stand-in --held' },
  ]);
});

/**
 * The containment the exit cleanup runs over `trackerWorld`'s group, given `BOUND`, where the group
 * holds a third member that `test/census-sightings.mjs`'s A0 cell hides: the census's first read of
 * states omits it, its second shows it, every later one omits it, every read of command lines
 * omits it, and so does the read of states just before the kill, while signal 0 still reaches it.
 * Each read and signal is recorded in order; the reads are the world's own answers, with that
 * member's row taken out where the A0 cell takes it out.
 *
 * The read just before the kill answers `confirmAfter` milliseconds after it starts, on the world's
 * clock, where L0 gave it that long; where it gave it less, the read takes what it was given and
 * times out, as a read `spawnSync` kills at its `timeout` does. A table that has stopped answering
 * then costs a millisecond each time L0 looks at the clock, as `budgetWorld`'s hung table does, so
 * L0's waits on it run out.
 */
function hiddenSighting({ confirmAfter = 0 } = {}) {
  const clock = manualClock(0);
  const world = trackerWorld(clock);
  const { group, table } = world;
  const hidden = group + 2;
  table.set(hidden, { ...table.get(group + 1), pid: hidden, cmd: `controlled ${hidden}` });
  const order = [];
  let stateReads = 0;
  let answering = false;
  world.inject((tool, args) => {
    if (answering) return undefined;
    const read = args.join(' ');
    const omitted = read === `-ww -g ${group} -o pid=,stat=` ? ++stateReads !== 2
      : [`-ww -g ${group} -o pid=,command=`, `-g ${group} -o pid=,stat=`, `-g ${group} -o pid=,stat=,xstat=`].includes(read);
    if (!omitted) return undefined;
    answering = true;
    const { stdout } = world.host.spawnSync(tool, args);
    answering = false;
    const rows = stdout.split('\n').filter((row) => row !== '' && Number(row.trim().split(/\s+/)[0]) !== hidden);
    return { status: rows.length === 0 ? 1 : 0, stdout: rows.map((row) => `${row}\n`).join(''), stderr: '' };
  });
  let unanswering = false;
  const host = {
    ...world.host,
    clock: clockWith(world.host.clock, { now: () => (unanswering ? clock.advance(clock.now() + 1) && clock.now() : clock.now()) }),
    spawnSync: (tool, args, options) => {
      const read = args.join(' ');
      const started = clock.now();
      if (read === `-g ${group} -o pid=,stat=` && !order.some((each) => each.read === read)) {
        if (options.timeout < confirmAfter) {
          clock.advance(started + options.timeout);
          unanswering = true;
          order.push({ read, stdout: '', error: 'ETIMEDOUT', given: options.timeout });
          return { status: null, signal: 'SIGKILL', stdout: '', stderr: '', error: Object.assign(new Error('spawnSync ETIMEDOUT'), { code: 'ETIMEDOUT' }) };
        }
        clock.advance(started + confirmAfter);
      }
      const answer = world.host.spawnSync(tool, args, options);
      order.push({ read, stdout: answer.stdout, given: options.timeout, after: clock.now() - started });
      return answer;
    },
    signal: (target, name) => {
      order.push({ signal: [target, name] });
      return world.host.signal(target, name);
    },
  };
  const { kills } = containNow(group, { readTimeout: BOUND, host });
  return { group, hidden, order, kills, table };
}

// N2's decision on its own fixture, `test/never-stop.test.mjs`'s A0 exit answered control: the
// census sees a member once without its command line, and the read that confirms the census before
// the kill answers in time, so the kill of the group is recorded in that member's place.
// proves R-STATE-12, R-STATE-19
test('the exit cleanup\'s containment confirms in time a member only its census\'s after-state read showed, and records the kill of its group in that member\'s place', () => {
  // At once, just past ten milliseconds, three quarters into the bound, and its last millisecond.
  for (const confirmAfter of [0, 11, 750, BOUND - 1]) confirmsInTime(confirmAfter);
});

/** The A0 cell's assertions, where the confirming read answers `confirmAfter` ms after it starts. */
function confirmsInTime(confirmAfter) {
  const { group, hidden, order, kills, table } = hiddenSighting({ confirmAfter });
  const at = `answering after ${confirmAfter} ms`;

  const states = order.filter(({ read }) => read === `-ww -g ${group} -o pid=,stat=`);
  assert.ok(states.some(({ stdout }) => stdout.includes(`${hidden} S`)), `the premise, ${at}: no census read showed the hidden member`);
  assert.ok(order.every(({ read, stdout }) => read === undefined || !read.endsWith('pid=,command=') || !stdout.includes(`${hidden} `)), `the premise, ${at}: a read gave the hidden member's command line`);
  const kill = order.findIndex(({ signal }) => signal?.[0] === -group && signal[1] === 'SIGKILL');
  assert.ok(kill >= 0, `${at}, the group was not killed`);
  const confirmed = order.findIndex(({ read }) => read === `-g ${group} -o pid=,stat=`);
  assert.ok(confirmed >= 0 && confirmed < kill, `${at}, no read confirmed the census before the kill: ${JSON.stringify(order)}`);
  assert.equal(order[confirmed].stdout, `${group} S\n${group + 1} S\n`, `${at}, the confirming read did not answer with the named members alive: ${JSON.stringify(order[confirmed])}`);
  assert.ok(order.slice(confirmed, kill).some(({ signal }) => signal?.[0] === hidden && signal[1] === 0), `${at}, the confirmation did not ask whether the hidden member was still there`);
  assert.ok([group, group + 1, hidden].every((pid) => table.get(pid).state === 'Z'), `${at}, the kill did not end the group`);
  assert.deepEqual(kills.filter(([event]) => event === 'survivor.killed').map(([, fields]) => fields), [
    { pid: group, name: 'controlled', cmd: `controlled ${group}` },
    { pid: group + 1, name: 'controlled', cmd: `controlled ${group + 1}` },
  ], `${at}, the named members were not recorded by name and command line`);
  const recorded = kills.filter(([event]) => event === 'group.killed').map(([, fields]) => fields);
  assert.deepEqual(recorded.map(({ group: killed }) => killed), [group], `${at}, the kill of the group was not recorded in the hidden member's place`);
  assert.match(recorded[0].census, /complete name and command line were unavailable/, `${at}, the record does not say why the group stands in for a member`);
}

/**
 * The containment the exit cleanup runs over `trackerWorld`'s group, given `BOUND`, where the read
 * just before the kill first answers empty, exactly at its step's deadline: it exits 1 and prints
 * nothing, as `ps` does where no process matched (`runOnce`), once the world's clock has reached the
 * deadline. Any later such read answers as the world does. Each read and signal is recorded in order.
 */
function emptyAtDeadline() {
  const clock = manualClock(0);
  const world = trackerWorld(clock);
  const { group, table } = world;
  const confirming = `-g ${group} -o pid=,stat=`;
  const order = [];
  const host = {
    ...world.host,
    spawnSync: (tool, args, options) => {
      const read = args.join(' ');
      if (read === confirming && !order.some((each) => each.read === read)) {
        clock.advance(clock.now() + BOUND);
        order.push({ read, stdout: '', at: clock.now() });
        return { status: 1, stdout: '', stderr: '' };
      }
      const answer = world.host.spawnSync(tool, args, options);
      order.push({ read, stdout: answer.stdout, at: clock.now() });
      return answer;
    },
    signal: (target, name) => {
      order.push({ signal: [target, name] });
      return world.host.signal(target, name);
    },
  };
  const { kills } = containNow(group, { readTimeout: BOUND, host });
  return { group, order, kills, table, confirming };
}

// N2's other cell, in the confirmation's decision, as N2's F1 cutoff: the read before the kill
// answers with no process exactly at its step's deadline. The step decides then, though its reads
// still have their spare, so no fresh confirming read replaces the cutoff, and the kill of the
// group is recorded beside the members a read by pid still names.
// proves R-STATE-12, R-STATE-19
test('the exit cleanup records the kill of a group in place of its members where the read confirming its census answers empty at its step\'s deadline, and reads no fresh confirmation in the spare', () => {
  const { group, order, kills, table, confirming } = emptyAtDeadline();

  const confirmations = order.filter(({ read }) => read === confirming);
  assert.deepEqual(confirmations.map(({ stdout, at }) => [stdout, at]), [['', BOUND]], `a fresh confirming read followed the empty one at the deadline: ${JSON.stringify(confirmations)}`);
  const kill = order.findIndex(({ signal }) => signal?.[0] === -group && signal[1] === 'SIGKILL');
  assert.ok(kill > order.indexOf(confirmations[0]), 'no kill reached the group after the empty confirmation');
  assert.ok([group, group + 1].every((pid) => table.get(pid).state === 'Z'), 'the kill did not end the group');
  // Past the decision the census's sightings are read by pid, and each found alive keeps its name.
  assert.deepEqual(kills.filter(([event]) => event === 'survivor.killed').map(([, fields]) => fields), [
    { pid: group, name: 'controlled', cmd: `controlled ${group}` },
    { pid: group + 1, name: 'controlled', cmd: `controlled ${group + 1}` },
  ]);
  const recorded = kills.filter(([event]) => event === 'group.killed').map(([, fields]) => fields);
  assert.deepEqual(recorded.map(({ group: killed }) => killed), [group], 'the kill of the group was not recorded after the confirmation ran out of its decision bound');
  assert.match(recorded[0].census, new RegExp(`listed no process for ${BOUND} ms while signal 0 still reached it`), 'the record does not say the confirmation ran out of its decision bound');
});

// N2's other cell, in the census: its reads have no answer before the bound.
// proves R-STATE-12, R-STATE-19
test('the exit cleanup records the kill of a group in place of its members where its census reads take the whole read bound its caller gives the call', async (t) => {
  const group = groupOf(1);
  const { events, reads, signals } = await exited(t, { speed: 'last' });

  assert.ok(reads.some(({ group: of, at }) => of === group && at === BOUND - 1), `the premise: a census read began a millisecond before the bound and took the rest of it: ${JSON.stringify(reads)}`);
  assert.ok(signals.some(({ target, name }) => target === -group && name === 'SIGKILL'), 'the group was not killed');
  assert.deepEqual(events, [
    { event: 'group.killed', group, census: `the reads of the process table did not finish within ${BOUND} ms` },
  ]);
});

// N2's other cell, in the confirmation, as N2's forced F5Tz case: the census answers, and the read
// that would confirm it before the kill has no answer within its bound. `containNow` gives that
// step its own bound and the same again for its reads, so the read is given up by twice the bound.
// proves R-STATE-12, R-STATE-19
test('the exit cleanup records the kill of a group in place of its members where the read confirming its census has no answer within the read bound its caller gives the call', async (t) => {
  const group = groupOf(1);
  const { events, reads, answers, signals, left } = await exited(t, { speed: 5, expires: ['confirm'] });

  assert.ok(answers.some(({ args, stdout }) => args === `-ww -g ${group} -o pid=,command=` && stdout !== ''), 'the premise: the census did not answer');
  assert.ok(reads.some(({ expired }) => expired === 'confirm'), `the premise: no read confirming the census was made: ${JSON.stringify(reads)}`);
  const given = answers.find(({ args, error }) => args === confirming(group) && error === 'ETIMEDOUT');
  assert.ok(given.timeout <= 2 * BOUND, `the confirming read was given ${given.timeout} ms, past its step's bound and spare of ${2 * BOUND} ms`);
  const cut = reads.find(({ expired }) => expired === 'confirm');
  assert.ok(signals.some(({ target, name, at }) => target === -group && name === 'SIGKILL' && at >= cut.at), `no kill reached the group after its confirming read timed out: ${JSON.stringify(signals)}`);
  assert.deepEqual(left.filter(({ group: of }) => of === group).map(({ pid, state }) => [pid, state]), [[group, 'Z'], [group + 1, 'Z']], 'the kill did not end the group');
  assert.deepEqual(events.map(({ event, group: killed }) => [event, killed]), [['group.killed', group]], 'a member was recorded by name with no confirmation');
  assert.match(events[0].census, new RegExp(`the process-table read timed out after ${BOUND} ms`), 'the recorded group does not say its confirming read timed out');
});

/**
 * The exit cleanup of a group whose two directory survivors outlive their kill, as N3's: the first
 * listing of the dispatch's directory ends 900 ms after the exit began, so the reads before the kill
 * take most of the first bound, and the listing after the kill never answers, so it takes the rest.
 * The read of the survivors' states that follows never answers either, so it takes what L0 gives it.
 * Answers when the census killed them, when the caller's cleanup ended, and the `survivor.unended`
 * events it recorded for them.
 */
async function outlivedKill(t) {
  const group = groupOf(1);
  const ran = await exited(t, { survivors: true, noScratch: true, outlives: ['survivors'], spent: 900, expires: ['listing', 'state'] }, { swept: true });
  const survivors = [group + 2, group + 3];
  const kills = ran.signals.filter(({ target, name }) => survivors.includes(target) && name === 'SIGKILL');
  assert.deepEqual(kills.map(({ target }) => target), survivors, `the premise: the census killed both survivors: ${JSON.stringify(ran.signals)}`);
  assert.deepEqual(ran.events.filter(({ event }) => event === 'directory.unread').map(({ directory, census }) => ({ directory, census })),
    [{ directory: ran.work, census: `the process-table read timed out after ${BOUND} ms` }], 'the premise: the listing after the kill answered within the first bound');
  assert.ok(ran.reads.some(({ expired }) => expired === 'state'), `the premise: no read of the survivors' states followed the expired listing: ${JSON.stringify(ran.reads)}`);
  const unended = ran.events.filter(({ event }) => event === 'survivor.unended');
  // The world's table names each directory survivor `left`, and gives its command line as `left --held`.
  assert.deepEqual(unended.map(({ pid, name, cmd, directory }) => ({ pid, name, cmd, directory })),
    survivors.map((pid) => ({ pid, name: 'left', cmd: 'left --held', directory: ran.work })),
    'the census did not record each survivor by name and command line as one it could not end');
  return { killed: Math.min(...kills.map(({ at }) => at)), ended: ran.elapsed, unended };
}

// N3's upper cell: the census waits on what it killed within its read bound, not `UNREAPED_BOUND` past it.
// proves R-STATE-19
test('the exit cleanup\'s census of a dispatch\'s directory ends its caller before half the unreaped bound past its read bound from its kill of a process the kill does not end', async (t) => {
  const { killed, ended, unended } = await outlivedKill(t);

  assert.ok(ended - killed < BOUND + UNREAPED_BOUND / 2, `the caller's cleanup ended ${ended - killed} ms after the census's kill, against its read bound of ${BOUND} ms`);
  assert.deepEqual(unended.map(({ reason }) => reason), unended.map(() => 'still alive when L0\'s read bound ran out after its kill'), 'the census did not record each survivor as still alive at its read bound');
});

// N3's lower cell: the bound is counted from the kill, so the reads before it do not spend it.
// proves R-STATE-19
test('the exit cleanup\'s census of a dispatch\'s directory does not end its caller before its read bound has passed since its kill of a process the kill does not end', async (t) => {
  const { killed, ended } = await outlivedKill(t);

  assert.ok(ended - killed >= BOUND, `the caller's cleanup ended ${ended - killed} ms after the census's kill, before its read bound of ${BOUND} ms`);
});

// The exit-cleanup helper runs each registration L0 made directly once, however often the same
// function is registered by other code.
test('exitCleanup runs the cleanup L0 registered once, though another listener prepended the same function', async (t) => {
  const before = indirect.cleanups;
  await exited(t, { speed: 5 });

  assert.ok(indirect.sameFunction, 'the premise: no listener prepended L0\'s cleanup during its registration');
  assert.equal(indirect.cleanups - before, 1, 'the exit cleanup ran more or less than once for one exitCleanup');

  // With L0's registration taken off `exit`, only the prepended one of its function is left, and
  // that one is not L0's. L0's is the later of the two, because the other was put ahead of it. The
  // listeners `exit` had are put back as they were, whatever happens.
  const cleanup = indirect.sameFunction;
  const held = process.rawListeners('exit');
  const places = process.listeners('exit').flatMap((listener, place) => (listener === cleanup ? [place] : []));
  assert.equal(places.length, 2, 'the premise: `exit` does not hold L0\'s registration of its function and the prepended one');
  try {
    process.removeListener('exit', cleanup);
    assert.deepEqual(process.rawListeners('exit'), held.toSpliced(places[1], 1), 'the premise: removing L0\'s function did not take off L0\'s registration alone and leave the prepended one');
    const removed = indirect.cleanups;
    assert.throws(() => exitCleanup(), /L0 has not installed its exit cleanup/, 'exitCleanup found a registration of L0\'s with L0\'s own removed');
    assert.equal(indirect.cleanups - removed, 0, 'exitCleanup ran the prepended registration of L0\'s function after L0\'s own was removed');
  } finally {
    process.removeAllListeners('exit');
    for (const listener of held) EventEmitter.prototype.on.call(process, 'exit', listener);
  }
});

// The exit-cleanup helper runs no function L0 did not register itself.
test('exitCleanup does not run a distinct listener another listener prepended during L0\'s registration', async (t) => {
  await exited(t, { speed: 5 });

  assert.ok(indirect.sameFunction, 'the premise: no listener prepended a function during L0\'s registration');
  assert.equal(indirect.distinctRan, 0, 'exitCleanup ran a function L0 did not register');
});

// The exit-cleanup helper's selection, on an emitter of its own: it runs exactly the registrations a
// stand-in for L0's adapter made itself that are still held, whether that registration was kept,
// removed, or removed and made again, beside another registration of the function it passed, one of
// another function, or none. The selection is imported here, so that the two tests above, which need
// only `exitCleanup`, still run against a helper without it.
test('exitCleanup\'s selection runs exactly the live registrations the adapter made itself, beside an indirect one of the same function, of another or none', async () => {
  const { directRegistrations } = await import('./exit-cleanup-listener.mjs');
  const rows = { live: 1, removed: 0, 'removed and re-added': 1 };
  const columns = ['same function', 'another function', 'none'];
  const cells = [];
  for (const row of Object.keys(rows)) {
    for (const column of columns) {
      const emitter = new EventEmitter();
      const run = directRegistrations(emitter, 'exit', (frame) => frame.includes('at standInAdapter '));
      const ran = { cleanup: 0, other: 0 };
      const cleanup = () => { ran.cleanup += 1; };
      const other = () => { ran.other += 1; };
      // Prepends, while the adapter's first registration runs, a registration of its own.
      let prepended = column === 'none';
      emitter.on('newListener', function prependAlongside(event, listener) {
        if (event !== 'exit' || prepended) return;
        prepended = true;
        emitter.prependListener('exit', column === 'same function' ? listener : other);
      });
      function standInAdapter() { emitter.on('exit', cleanup); }
      standInAdapter();
      const indirect = column === 'none' ? 0 : 1;
      assert.equal(emitter.listenerCount('exit'), 1 + indirect, `${row}, ${column}: the premise: the adapter's registration and the indirect one are not both held`);
      if (row !== 'live') {
        emitter.removeListener('exit', cleanup);
        assert.equal(emitter.listenerCount('exit'), indirect, `${row}, ${column}: the premise: removing the adapter's function did not leave only the indirect registration`);
      }
      if (row === 'removed and re-added') standInAdapter();
      cells.push({ row, column, ran: run(), ...ran });
      assert.equal(emitter.listenerCount('exit'), (row === 'removed' ? 0 : 1) + indirect, `${row}, ${column}: the premise: running the selection changed what the emitter holds`);
    }
  }

  assert.deepEqual(cells, Object.entries(rows).flatMap(([row, expected]) => columns.map((column) => ({ row, column, ran: expected, cleanup: expected, other: 0 }))));
});
