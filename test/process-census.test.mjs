// ABOUTME: Drives process census and synchronous cleanup with finite process-table answers.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { census } from '../src/substrate/process.mjs';
import { fakeHost } from './fake-host.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { clockWith } from './loop-clock.mjs';

const { 20_000: SETTLES_WITHIN } = BOUNDS;

test('a disagreeing census round leaves time for an agreeing round as long as the first', (t) => {
  const first = [' 42 S\n', ' 42 old\n', 'tail\n', ' 42 new\n', ' 42 S\n'];
  const second = [' 42 S\n', ' 42 new\n', 'tail\n', ' 42 new\n', ' 42 S\n'];
  const { host } = fakeHost({ reads: [...first, ...second].map(stdout => ({ stdout, elapsed: 20 })) });
  const trace = [];
  t.after(() => t.diagnostic(JSON.stringify({ phase: 'trace.complete', trace })));
  const looks = census(42, () => {}, 200, host.clock.now, (entry) => trace.push(entry));
  let look = looks.next();
  for (const answer of first) {
    assert.ok(Array.isArray(look.value), 'the first round requested a pause before it completed');
    const { stdout } = host.spawnSync(host.ps, look.value);
    assert.equal(stdout, answer);
    look = looks.next(stdout);
  }
  assert.ok(Array.isArray(look.value), `the census requested a ${look.value} ms wait with exactly one round of time left`);
  for (const answer of second) {
    assert.ok(Array.isArray(look.value), 'the agreeing round stopped before reading every answer');
    const { stdout } = host.spawnSync(host.ps, look.value);
    assert.equal(stdout, answer);
    look = looks.next(stdout);
  }
  assert.equal(look.done, true);
  assert.deepEqual(look.value.members, [{ pid: 42, name: 'tail', cmd: 'new' }]);
});

test('an agreeing completed census returns exact members and sightings', async (t) => {
  await controlledCensus(t, 1, { finish: 'first-agreement' });
});

test('a deadline before the next census read retains the completed sightings without an answer', async (t) => {
  await controlledCensus(t, 1, { finish: 'deadline' });
});

test('a started census read timeout retains the completed sightings without an answered round', async (t) => {
  await controlledCensus(t, 1, { finish: 'timeout' });
});

test('a first census read timeout throws without inventing a completed answer', () => {
  const { host } = fakeHost({ reads: [{ elapsed: 20 }] });
  const looks = census(42, () => {}, 20, host.clock.now);
  assert.deepEqual(looks.next().value, ['-ww', '-g', '42', '-o', 'pid=,stat=']);
  const { error } = host.spawnSync(host.ps, [], { timeout: 20 });
  assert.equal(error.code, 'ETIMEDOUT');
  assert.throws(() => looks.throw(error), (thrown) => thrown === error);
});

test('the answered census member assertion rejects a scripted invented name', async (t) => {
  await assert.rejects(() => controlledCensus(t, 1, { returnedName: 'invented' }), {
    name: 'AssertionError', message: /the answered census returned the wrong members/,
  });
});

/** Drives the finite census outcomes from a controlled process table and clock. */
async function controlledCensus(t, size, { firstStep = 1, secondStep = 1, deadline = 3 * (size + 4) + 20, finish = 'agree', returnedName = 'tail' } = {}) {
  const group = 42;
  const pids = Array.from({ length: size }, (_, index) => group + index);
  const states = (leader) => pids.map((pid) => `${pid} ${pid === group ? leader : 'S'}\n`).join('');
  const commands = (value) => pids.map((pid) => `${pid} ${value}\n`).join('');
  const groupRead = (column, answer) => ({ args: ['-ww', '-g', String(group), '-o', `pid=,${column}=`], answer });
  const names = pids.map((pid) => ({ args: ['-p', String(pid), '-o', 'ucomm='], answer: `${returnedName}\n` }));
  const first = [groupRead('stat', states(finish === 'first-agreement' ? 'S' : '?')), groupRead('command', commands(finish === 'first-agreement' ? 'new' : 'old')), ...names, groupRead('command', commands('new')), groupRead('stat', states('S'))];
  const second = [groupRead('stat', states('S')), groupRead('command', commands('new')), ...names, groupRead('command', commands('new')), groupRead('stat', states('S'))];
  const trace = [];
  t.after(() => t.diagnostic(JSON.stringify({ phase: 'trace.complete', size, firstStep, secondStep, deadline, trace })));
  const reads = [first, second].flatMap((round, index) =>
    round.map(({ answer }) => ({ stdout: answer, elapsed: index ? secondStep : firstStep })));
  if (finish === 'timeout') reads[first.length] = { elapsed: deadline };
  const { host, advance } = fakeHost({ reads });
  const now = host.clock.now;
  const looks = census(group, () => {}, deadline, now, (entry) => trace.push(entry));
  let look = looks.next();
  let call = 0;
  for (const [round, answers] of (finish === 'first-agreement' ? [first] : [first, second]).entries()) {
    for (const { args, answer } of answers) {
      while (!look.done && typeof look.value === 'number') {
        const requested = look.value;
        trace.push({ phase: 'driver.pause', clock: now(), requested, nextReadClock: now() + requested });
        await advance(now() + requested);
        look = looks.next();
      }
      assert.equal(look.done, false, `the census stopped before call ${call + 1}`);
      assert.deepEqual(look.value, args, `call ${call + 1} asked a different ps question`);
      assert.ok(now() < deadline, `call ${call + 1} began at ${now()}, after deadline ${deadline}`);
      call += 1;
      trace.push({ phase: 'driver.answer', call, round: round + 1, clock: now(), args, answer });
      look = looks.next(host.spawnSync(host.ps, args).stdout);
    }
    if (round === 0 && ['deadline', 'timeout'].includes(finish)) {
      assert.equal(typeof look.value, 'number', 'the disagreement did not leave a pause before the next read');
      if (finish === 'timeout') {
        await advance(now() + look.value);
        look = looks.next();
        assert.deepEqual(look.value, first[0].args, 'the started read was not the next round state read');
        const { error } = host.spawnSync(host.ps, look.value, { timeout: deadline - now() });
        assert.equal(error.code, 'ETIMEDOUT');
        look = looks.throw(error);
      } else {
        await advance(deadline);
        look = looks.next();
      }
      assert.equal(look.done, true, 'the cutoff fabricated another read');
      assert.deepEqual(look.value.members, [{ pid: 42, name: 'tail', cmd: 'new' }], 'the cutoff changed the completed members');
      assert.deepEqual([...look.value.sightings], [[42, { pid: 42, name: 'tail', cmd: 'new' }]], 'the cutoff changed completed sightings');
      assert.deepEqual(trace.filter(({ phase }) => phase === 'round.decision').map(({ agreed }) => agreed), [false]);
      assert.equal(trace.filter(({ phase }) => phase === 'round.start').length, finish === 'timeout' ? 2 : 1);
      assert.equal(trace.filter(({ phase }) => phase === 'round.failure').length, finish === 'timeout' ? 1 : 0);
      assert.equal(trace.filter(({ phase }) => phase === 'census.deadline').length, finish === 'deadline' ? 1 : 0);
      return { trace, calls: call, firstCalls: first.length };
    }
  }
  assert.equal(look.done, true, 'the second round did not agree');
  assert.deepEqual(look.value.members, pids.map((pid) => ({ pid, name: 'tail', cmd: 'new' })), 'the answered census returned the wrong members');
  assert.deepEqual([...look.value.sightings], pids.map((pid) => [pid, { pid, name: 'tail', cmd: 'new' }]), 'the answered census returned the wrong sightings');
  assert.deepEqual(trace.filter(({ phase }) => phase === 'round.decision').map(({ agreed }) => agreed), finish === 'first-agreement' ? [true] : [false, true]);
  return { trace, calls: call, firstCalls: first.length };
}

test('one survivor is named after a disagreeing census round and an agreeing second round', async (t) => {
  await controlledCensus(t, 1);
});

test('twenty-five survivors are named after a disagreeing census round and an agreeing second round', async (t) => {
  await controlledCensus(t, 25);
});

test('one hundred survivors are named after a disagreeing first state read and an agreeing second round', async (t) => {
  const { firstCalls } = await controlledCensus(t, 100);
  assert.equal(firstCalls, 104);
});

// Raw inputs and independent literals follow the reviewed #928 finite table.
const syncGroup = 42001;
const syncTool = '/rigger-wp2-no-native/ps';
const syncTimeout = 'the process-table read timed out after 1000 ms';
const syncRefused = syncTimeout + ' earlier in the exit cleanup, which does not wait on it again';
const syncFailure = 'the process-table read failed: forced failure';
const syncAbsent = { type: 'undefined' };
const syncLeader9 = { type: 'string', value: '9' };
const syncSettings = { env: { LC_ALL: 'C.UTF-8', TZ: 'UTC0' }, killSignal: 'SIGKILL', maxBuffer: 'Infinity', encoding: 'utf8', cwd: '/' };
const syncTuple = (stdout = '', status = 0, stderr = '', error = null, signal = null) => ({ error, status, signal, stdout, stderr });
const syncRequest = (tool, argv, beforeMs, afterMs, remainingMs, rawReturn) => ({ tool, argv, beforeMs, afterMs, remainingMs, settings: { ...syncSettings, timeout: remainingMs }, rawReturn });
const syncStates = (pids, state = 'S') => pids.map((pid) => pid + ' ' + state + '\n').join('');
const syncCommands = (pids, group) => pids.map((pid) => pid + ' ' + (pid === group ? '/bin/bash /fixture/command' : '/usr/bin/tail -f /fixture/hold') + '\n').join('');
const syncGroupArgs = (group, column) => ['-ww', '-g', String(group), '-o', 'pid=,' + column + '='];
const syncGroupDecision = (group, reason, leader, unread) => ({ keys: ['kills', 'leader', 'unread'], kills: [['group.killed', { group, census: reason }]], leader, unread, killRequests: [[-group, 0], [-group, 'SIGKILL'], [-group, 0]] });
const syncTimeoutDecision = syncGroupDecision(syncGroup, syncTimeout, syncAbsent, { type: 'string', value: syncRefused });
const syncFailureDecision = syncGroupDecision(syncGroup, syncFailure, syncLeader9, syncAbsent);
// Inputs follow census-sightings.mjs's explicit omissions, not a production classifier.
const syncRecipes = [
  { entry: 'U1', firstThree: true, firstCommandThree: true, secondCommandThree: true, emptyTargetName: true, afterThree: false, zombie: false, twoRound: true },
  { entry: 'U2', firstThree: true, firstCommandThree: true, secondCommandThree: false, emptyTargetName: false, afterThree: false, zombie: false, twoRound: true },
  { entry: 'C1', firstThree: false, firstCommandThree: true, secondCommandThree: false, emptyTargetName: false, afterThree: false, zombie: false, twoRound: false },
  { entry: 'C2', firstThree: false, firstCommandThree: false, secondCommandThree: true, emptyTargetName: false, afterThree: false, zombie: false, twoRound: false },
  { entry: 'A0', firstThree: false, firstCommandThree: false, secondCommandThree: false, emptyTargetName: false, afterThree: true, zombie: false, twoRound: true },
  { entry: 'A0 zombie', firstThree: false, firstCommandThree: false, secondCommandThree: false, emptyTargetName: false, afterThree: true, zombie: true, twoRound: true },
  { entry: 'B0', firstThree: true, firstCommandThree: true, secondCommandThree: true, emptyTargetName: false, afterThree: false, zombie: false, twoRound: true },
  { entry: 'B1', firstThree: true, firstCommandThree: true, secondCommandThree: true, emptyTargetName: false, afterThree: false, zombie: true, twoRound: true },
  { entry: 'X0', firstThree: true, firstCommandThree: true, secondCommandThree: true, emptyTargetName: false, afterThree: false, zombie: false, twoRound: true },
];
const syncTimeoutTuple = syncTuple('', null, '', { code: 'ETIMEDOUT', message: 'spawnSync forced timeout' }, 'SIGKILL');
const syncFailureTuple = syncTuple('', 2, 'forced failure\n');
// Each descriptor supplies its expected decision independently of its raw return.
const syncClasses = [
  { id: 'E0', position: 'first', timeout: true, postKill: false, tuple: syncTimeoutTuple, expected: syncTimeoutDecision },
  { id: 'E1', position: 'command', timeout: true, postKill: false, tuple: syncTimeoutTuple, expected: syncTimeoutDecision },
  { id: 'E2', position: 'after', timeout: true, postKill: false, tuple: syncTimeoutTuple, expected: syncTimeoutDecision },
  { id: 'E2failure', position: 'after', timeout: false, postKill: true, tuple: syncFailureTuple, expected: syncFailureDecision },
  { id: 'C1', position: 'first', timeout: false, postKill: true, tuple: syncFailureTuple, expected: syncFailureDecision },
  { id: 'C5', position: 'next', timeout: false, postKill: true, tuple: syncFailureTuple, expected: syncFailureDecision },
];
function syncPrefix(group, recipe) {
  const all = [group, group + 1, group + 2];
  const first = recipe.firstThree ? all : all.slice(0, 2);
  return [
    [syncGroupArgs(group, 'stat'), syncTuple(syncStates(first))],
    [syncGroupArgs(group, 'command'), syncTuple(syncCommands(recipe.firstCommandThree ? all : all.slice(0, 2), group))],
    ...first.map((pid) => [['-p', String(pid), '-o', 'ucomm='], recipe.emptyTargetName && pid === group + 2 ? syncTuple('', 1) : syncTuple(pid === group ? 'command\n' : 'tail\n')]),
    [syncGroupArgs(group, 'command'), syncTuple(syncCommands(recipe.secondCommandThree ? all : all.slice(0, 2), group))],
    [syncGroupArgs(group, 'stat'), syncTuple(syncStates(recipe.afterThree ? all : all.slice(0, 2)))],
  ];
}
const syncCleanupScenarios = syncRecipes.flatMap((recipe) => syncClasses.filter((kind) => kind.id !== 'C5' || recipe.twoRound).map((kind) => {
  const prefix = syncPrefix(syncGroup, recipe);
  const cut = kind.position === 'first' ? 0 : kind.position === 'command' ? 1 : kind.position === 'after' ? prefix.length - 1 : prefix.length;
  const rawScript = prefix.slice(0, cut).map(([argv, tuple], index) => syncRequest(syncTool, argv, index, index + 1, 1000 - index, tuple));
  let clock = cut;
  const finish = clock + (kind.timeout ? 1000 : 1);
  rawScript.push(syncRequest(syncTool, syncGroupArgs(syncGroup, kind.id === 'E1' ? 'command' : 'stat'), clock, finish, 1000 - clock, kind.tuple));
  clock = finish;
  if (kind.postKill) {
    rawScript.push(syncRequest(syncTool, ['-g', String(syncGroup), '-o', 'pid=,stat=,xstat='], clock, clock + 1, 1000, syncTuple(syncStates([syncGroup, syncGroup + 1, ...(recipe.zombie ? [syncGroup + 2] : [])], 'Z 9'))));
    clock += 1;
  }
  const expectedLiteral = { ...structuredClone(kind.expected), rawCalls: rawScript.length, finalClockMs: clock };
  return { id: recipe.entry + '/' + kind.id, startMs: 0, calls: [{ group: syncGroup, ps: syncTool, startMs: 0, readTimeout: 1000, rawScript, expectedLiteral }], expectedTotalRawCalls: rawScript.length, expectedFinalClockMs: clock };
}));
function syncFailedCall(group, tool, startMs, confirmations) {
  const rawScript = [syncRequest(tool, syncGroupArgs(group, 'stat'), startMs, startMs + 250, 1000, syncFailureTuple)];
  let clock = startMs + 250;
  const deadline = clock + 1000;
  for (let index = 0; index < confirmations; index += 1) {
    rawScript.push(syncRequest(tool, ['-g', String(group), '-o', 'pid=,stat=,xstat='], clock, clock + 250, deadline - clock, syncFailureTuple));
    clock += 250;
  }
  const expectedLiteral = syncGroupDecision(group, syncFailure, syncAbsent, { type: 'string', value: syncFailure });
  expectedLiteral.killRequests = [[-group, 0], ...Array.from({ length: confirmations }, () => [[-group, 'SIGKILL'], [-group, 0]]).flat()];
  return { group, ps: tool, startMs, readTimeout: 1000, rawScript, expectedLiteral: { ...expectedLiteral, rawCalls: rawScript.length, finalClockMs: clock } };
}
function syncSuccessfulCall() {
  const group = 42011;
  const tool = '/rigger-wp2-no-native/ps-b';
  const all = [group, group + 1, group + 2];
  const recipe = { firstThree: true, firstCommandThree: true, secondCommandThree: true, emptyTargetName: false, afterThree: true };
  let clock = 1000;
  const rawScript = syncPrefix(group, recipe).map(([argv, tuple]) => {
    const request = syncRequest(tool, argv, clock, clock + 1, 2000 - clock, tuple);
    clock += 1;
    return request;
  });
  for (const [argv, remaining, output] of [
    [['-g', String(group), '-o', 'pid=,stat='], 2000, syncStates(all)],
    [['-g', String(group), '-o', 'pid=,stat=,xstat='], 1000, syncStates(all, 'S 0')],
    [['-g', String(group), '-o', 'pid=,stat=,xstat='], 999, syncStates(all, 'Z 9')],
  ]) { rawScript.push(syncRequest(tool, argv, clock, clock + 1, remaining, syncTuple(output))); clock += 1; }
  const expectedLiteral = {
    keys: ['kills', 'leader', 'unread'],
    kills: [
      ['survivor.killed', { pid: group, name: 'command', cmd: '/bin/bash /fixture/command' }],
      ['survivor.killed', { pid: group + 1, name: 'tail', cmd: '/usr/bin/tail -f /fixture/hold' }],
      ['survivor.killed', { pid: group + 2, name: 'tail', cmd: '/usr/bin/tail -f /fixture/hold' }],
    ],
    leader: syncLeader9, unread: syncAbsent,
    killRequests: [[-group, 0], [-group, 0], [-group, 0], [-group, 'SIGKILL'], [-group, 0]],
    rawCalls: 10, finalClockMs: 1010,
  };
  return { group, ps: tool, startMs: 1000, readTimeout: 1000, rawScript, expectedLiteral };
}
const syncToolA = '/rigger-wp2-no-native/ps-a';
const syncToolB = '/rigger-wp2-no-native/ps-b';
const syncFirstTimeout = {
  group: 42001, ps: syncToolA, startMs: 0, readTimeout: 1000,
  rawScript: [syncRequest(syncToolA, syncGroupArgs(42001, 'stat'), 0, 1000, 1000, syncTimeoutTuple)],
  expectedLiteral: { ...structuredClone(syncTimeoutDecision), rawCalls: 1, finalClockMs: 1000 },
};
const syncCachedAgain = {
  group: 42031, ps: syncToolA, startMs: 2010, readTimeout: 1000, rawScript: [],
  expectedLiteral: { ...syncGroupDecision(42031, syncRefused, syncAbsent, { type: 'string', value: syncRefused }), rawCalls: 0, finalClockMs: 2010 },
};
const syncCleanupStateScenarios = [
  { id: 'same-worker-timeout-cache-distinct-tool-success-reset-cache-retention', claims: ['first timeout cached by tool without a second raw call', 'distinct tool remains readable', 'successful raw read clears unreadSince so later failures get a fresh full global age', 'success does not clear unanswered for the timed-out tool'], calls: [syncFirstTimeout, syncSuccessfulCall(), syncFailedCall(42021, syncToolB, 1010, 3), syncCachedAgain], expectedTotalRawCalls: 15, expectedFinalClockMs: 2010 },
  { id: 'same-worker-unread-age-is-cumulative-across-groups', claims: ['failed reads retain first failure age across containNow calls, not one bound per group'], calls: [syncFailedCall(43001, syncToolB, 0, 3), syncFailedCall(43011, syncToolB, 1000, 1)], expectedTotalRawCalls: 6, expectedFinalClockMs: 1500 },
];


async function syncCleanup(t, scenario) {
  // One module per script isolates the timeout cache and unread age across
  // scenarios while retaining both across successive calls in the same script.
  const url = new URL('../src/substrate/process.mjs', import.meta.url);
  url.searchParams.set('scenario', scenario.id);
  const { containNow } = await import(url.href);
  let clock = scenario.startMs ?? 0;
  const failures = [];
  const value = (entry) => entry.type === 'undefined' ? undefined : entry.value;
  let totalRaw = 0;
  for (const current of scenario.calls) {
    assert.equal(clock, current.startMs);
    let rawIndex = 0;
    const { host, signals: kills } = fakeHost({
      table: [{ pid: current.group, group: current.group, state: 'S', linger: true }],
    });
    const received = [];
    const usedAlternates = new Set();
    let clockCalls = 0;
    const now = () => {
      if (++clockCalls > 512) {
        failures.push('finite script made no clock progress');
        throw new Error('finite script made no clock progress');
      }
      return clock;
    };
    const rawSpawn = (tool, argv, settings) => {
      totalRaw += 1;
      const matches = (entry) => entry && entry.tool === tool && entry.beforeMs === clock && JSON.stringify(entry.argv) === JSON.stringify(argv);
      let expected = current.rawScript[rawIndex];
      if (matches(expected)) rawIndex += 1;
      else {
        const index = (current.optionalRawAlternates ?? []).findIndex((entry, index) => !usedAlternates.has(index) && matches(entry));
        expected = current.optionalRawAlternates?.[index];
        if (expected) usedAlternates.add(index);
      }
      try {
        assert.ok(expected, 'unprovided raw-path request; no semantic fault credit');
        assert.deepEqual({ ...settings, maxBuffer: settings.maxBuffer === Infinity ? 'Infinity' : settings.maxBuffer }, expected.settings);
      } catch (error) {
        failures.push(error.message);
        clock += 1000;
        return { error: Object.assign(new Error('unexpected raw read'), { code: 'WP2_UNEXPECTED' }), status: null, signal: null, stdout: '', stderr: '' };
      }
      received.push({ tool, argv, beforeMs: clock, settings, rawReturn: expected.rawReturn });
      // The response may be an alternate selected by the actual arguments.
      // A completed failure at the deadline is distinct from a timed-out read.
      const elapsed = expected.afterMs - clock;
      const tuple = expected.rawReturn;
      const read = fakeHost({ reads: [{ ...tuple, elapsed }] }).host;
      const response = read.spawnSync(tool, argv, tuple.error ? { timeout: elapsed, killSignal: 'SIGKILL' } : {});
      clock += read.clock.now();
      if (response.error) response.error.message = tuple.error.message;
      return response;
    };
    const actual = containNow(current.group, {
      host: {
        ...host, ps: current.ps, spawnSync: rawSpawn,
        clock: clockWith(host.clock, { now,
          schedule() { throw new Error('unexpected asynchronous timer schedule'); },
          cancel() { throw new Error('unexpected asynchronous timer cancel'); },
        }),
      },
      readTimeout: current.readTimeout,
    });
    t.diagnostic(JSON.stringify({ id: scenario.id, group: current.group, actual, kills, received, clock }));
    assert.deepEqual(failures, [], 'invalid script/escape profile; no semantic fault credit');
    // A fault gets legitimate, bounded alternate answers. Its decision fails before
    // strict normal-path counts, rather than because the callback threw.
    assert.deepEqual(actual, { kills: current.expectedLiteral.kills, leader: value(current.expectedLiteral.leader), unread: value(current.expectedLiteral.unread) }, 'whole cleanup decision differs');
    assert.deepEqual(Object.keys(actual).sort(), [...current.expectedLiteral.keys].sort());
    assert.equal(rawIndex, current.rawScript.length, 'raw script was not consumed exactly');
    assert.deepEqual(kills, current.expectedLiteral.killRequests);
    assert.equal(clock, current.expectedLiteral.finalClockMs);
  }
  assert.equal(totalRaw, scenario.expectedTotalRawCalls);
  t.diagnostic(JSON.stringify({ scenario: scenario.id, totalRaw, clock, scope: 'controlled synchronous driver, not native OS proof' }));
}

// proves R-STATE-12, R-STATE-19
test('controlled sync cleanup U2/E0 matches the whole recorded decision', SETTLES_WITHIN, async (t) => {
  await syncCleanup(t, syncCleanupScenarios.find(({ id }) => id === 'U2/E0'));
});

for (const scenario of syncCleanupScenarios.filter(({ id }) => id !== 'U2/E0')) {
  test('controlled sync cleanup ' + scenario.id + ' matches the whole recorded decision', SETTLES_WITHIN, async (t) => {
    await syncCleanup(t, scenario);
  });
}

// proves R-STATE-19
test('controlled sync cleanup keeps timeout cache tool-scoped across successful reads', SETTLES_WITHIN, async (t) => {
  await syncCleanup(t, syncCleanupStateScenarios[0]);
});

// proves R-STATE-19
test('controlled sync cleanup carries unread failure age across groups', SETTLES_WITHIN, async (t) => {
  await syncCleanup(t, syncCleanupStateScenarios[1]);
});
