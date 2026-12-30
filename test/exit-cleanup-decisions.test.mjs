// ABOUTME: Exit cleanup decisions and controlled checks of the native fixtures.

import { setImmediate as nextTurn } from 'node:timers/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { constants, tmpdir } from 'node:os';
import { mkdirSync, realpathSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { dispatch, killRecordedGroups } from '../src/execution/run.mjs';
import { readGroups, recordPath, writeGroups } from '../src/execution/groups.mjs';
import { fakeHost } from './fake-host.mjs';
import { EVENT_REFUSED, NOT_STARTED, containNow, runCommand, HANDLED, LEFT_OUT } from '../src/substrate/process.mjs';
import { scratch } from './process-fixtures.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { assertNamesKills, invalidRecords, groupProbe, stateOf, killIn, leavePartial, assertPartialSign, UNREMOVABLE, classifyProcessAnswers, targetTeardownCell, scratchWithFiniteWork, refusingSink, failureOf } from './exit-cleanup-controls.mjs';

// These fixtures never launch children. The deterministic runner rejects any spawn.
const noChildren = () => [];

function captureError(invoke) {
  const bytes = [];
  const write = mutableFs.writeSync;
  withBinding('writeSync', (fd, chunk, ...args) => {
    if (fd !== 2) return write(fd, chunk, ...args);
    bytes.push(Buffer.from(chunk));
    return chunk.length;
  }, invoke);
  return Buffer.concat(bytes).toString();
}
const { 20_000: SETTLES_WITHIN } = BOUNDS;
const mutableFs = createRequire(import.meta.url)('node:fs');

// Only for the synchronous portion of the operation. No binding crosses an await.
function withBinding(name, replacement, invoke) {
  const original = mutableFs[name];
  try {
    mutableFs[name] = replacement;
    syncBuiltinESMExports();
    return invoke();
  } finally {
    mutableFs[name] = original;
    syncBuiltinESMExports();
  }
}

// A missing file exercises the no-write branch. Recovery requires an entry.
test('given no record in the state directory, the call kills nothing, reports no failure, and creates no file', SETTLES_WITHIN, async (t) => {
  const directory = scratch(t, noChildren);
  const before = readdirSync(directory);

  await killIn(directory);

  assert.deepEqual(readdirSync(directory), before);
});

// proves R-STATE-11
test('given an unreadable partial record beside an empty or absent record, the start keeps both files and names the sign', SETTLES_WITHIN, async (t) => {
  for (const record of ['[]', undefined]) {
    const directory = scratch(t, noChildren);
    leavePartial(directory);
    if (record !== undefined) writeFileSync(join(stateOf(directory), 'groups.json'), record);

    const failure = await failureOf(killIn(directory));
    assertPartialSign(failure, directory);
    assert.equal(existsSync(recordPath(stateOf(directory))), record !== undefined);
    if (record !== undefined) assert.equal(readFileSync(recordPath(stateOf(directory)), 'utf8'), record);
    assert.equal(readFileSync(join(stateOf(directory), 'groups.json.partial'), 'utf8'), '[{"group":');
  }
});

test('a process-table no-match status with stderr cannot prove absence', () => {
  const empty = { status: 1, output: '', stderr: '', error: null, errorCode: null, signal: null };
  const observed = classifyProcessAnswers({ ...empty, stderr: 'pgrep warning' }, empty, [join(tmpdir(), 'c595-read')], [{ pid: 417, started: 1_792_151_200 }]);
  assert.equal(observed.outcome, 'R');
});

test('process-table rows name a survivor only after complete status and start-identity checks', () => {
  const directory = join(tmpdir(), 'c595-read');
  const empty = { boundMs: 20_000, elapsedMs: 1, status: 1, output: '', stderr: '', error: null, errorCode: null, signal: null };
  const started = Date.parse('Fri Oct 16 09:00:00 2026 UTC') / 1000;
  const identities = [{ pid: 417, started }];
  const row = `417 Fri Oct 16 09:00:00 2026 /bin/tail ${directory}/hold\n`;
  assert.equal(classifyProcessAnswers(empty, { ...empty, status: 0, output: '417 unreadable\n' }, [directory], identities).outcome, 'R', 'an uninterpretable PID row proved absence');
  const byPath = classifyProcessAnswers({ ...empty, status: 0, output: `417 /bin/tail ${directory}/hold\n` }, empty, [directory], identities);
  assert.deepEqual([byPath.outcome, byPath.matchedPath], ['S', directory], 'a named scratch-path survivor was lost');
  const byIdentity = classifyProcessAnswers(empty, { ...empty, status: 0, output: row }, [directory], identities);
  assert.deepEqual([byIdentity.outcome, byIdentity.sameStart[0]?.pid], ['S', 417], 'a same-start PID survivor was lost');
  assert.equal(classifyProcessAnswers(empty, { ...empty, status: 0, output: row }, [directory], [{ pid: 417, started: started - 1 }]).outcome, 'E', 'a reused PID with another start was treated as the recorded process');
  assert.equal(classifyProcessAnswers({ ...empty, errorCode: 'ETIMEDOUT', elapsedMs: 20_000, status: null }, empty, [directory], identities).outcome, 'N', 'an unanswered read proved absence');
});

/** Controlled, status-checked answers for each post-teardown observation class. */
function controlledTableRead(kind, scratchPath) {
  const empty = { command: '/bin/ps -p <recorded pids> -o pid=,lstart=,command=', boundMs: 20_000, elapsedMs: 1, status: 1, error: null, signal: null, output: '', stderr: '' };
  const path = { ...empty, command: '/usr/bin/pgrep -fl <scratch paths>' };
  if (kind === 'E') return { outcome: 'E', pathAnswer: path, pidAnswer: empty, sameStart: [] };
  if (kind === 'S') return { outcome: 'S', pathAnswer: { ...path, status: 0, output: `417 ${scratchPath}/hold\n` }, pidAnswer: empty, sameStart: [], matchedPath: scratchPath };
  if (kind === 'R') return { outcome: 'R', pathAnswer: { ...path, status: 2, stderr: 'pgrep failed' }, pidAnswer: empty };
  return { outcome: 'N', pathAnswer: { ...path, status: null, error: 'ETIMEDOUT', elapsedMs: 20_000 }, pidAnswer: empty };
}

for (const [target, teardown, expected] of [
  ['P', 'T', ['proves absence', 'fails', 'return to author', 'return to author']],
  ['A', 'T', ['proves absence', 'fails', 'return to author', 'return to author']],
  ['P', 'F', ['fails', 'fails', 'return to author', 'return to author']],
  ['A', 'F', ['fails', 'fails', 'return to author', 'return to author']],
]) {
  for (const [index, kind] of ['E', 'S', 'R', 'N'].entries()) {
    const cell = `${target}-${teardown}-${kind}`;
    test(`${cell} classifies controlled teardown and process-table answers`, () => {
      const scratchPath = join(tmpdir(), 'c595-controlled-process-cell');
      const beforeAfter = [{ directory: scratchPath, before: true, remains: teardown === 'F' }];
      const identities = [{ role: 'leader', pid: 417, started: 1_792_151_200 }, { role: 'member', pid: 418, started: 1_792_151_200 }];
      const teardownResult = { outcome: teardown, error: teardown === 'F' ? 'scratch sweep failed' : null };
      const observed = controlledTableRead(kind, scratchPath);
      assert.equal(beforeAfter[0].before, true, `${cell}: scratch path was not present before teardown`);
      assert.equal(beforeAfter[0].remains, teardown === 'F', `${cell}: teardown outcome and after path disagree`);
      assert.deepEqual(identities.map(({ role }) => role), ['leader', 'member'], `${cell}: process identities are missing`);
      assert.equal(observed.pathAnswer.boundMs, 20_000, `${cell}: path read is unbounded`);
      assert.equal(observed.pidAnswer.boundMs, 20_000, `${cell}: PID read is unbounded`);
      if (kind === 'E') assert.deepEqual([observed.pathAnswer.status, observed.pidAnswer.status, observed.pathAnswer.output, observed.pidAnswer.output], [1, 1, '', ''], `${cell}: an unavailable read was counted as empty`);
      if (kind === 'S') assert.equal(observed.matchedPath, scratchPath, `${cell}: survivor path was not identified`);
      if (kind === 'R') assert.deepEqual([observed.pathAnswer.status, observed.pathAnswer.stderr], [2, 'pgrep failed'], `${cell}: read failure was lost`);
      if (kind === 'N') assert.deepEqual([observed.pathAnswer.status, observed.pathAnswer.error, observed.pathAnswer.elapsedMs], [null, 'ETIMEDOUT', 20_000], `${cell}: unanswered read lacks its deadline`);
      assert.deepEqual(targetTeardownCell(target, teardownResult.outcome, observed), { cell, disposition: expected[index] }, `${cell}: wrong disposition`);
      console.log(`C595_CELL ${JSON.stringify({ cell, target, teardown: teardownResult, beforeAfter, identities, read: observed, disposition: expected[index] })}`);
    });
  }
}

test('P2-C0(8) finite filesystem work stays inside the scratch call and returns a usable directory', SETTLES_WITHIN, (t) => {
  const events = [];
  const originalRealpath = mutableFs.realpathSync;
  const directory = scratchWithFiniteWork(t, 3, Infinity, (phase, fields) => events.push({ phase, ...fields }), noChildren);
  assert.ok(directory.startsWith(`${tmpdir()}/`) && existsSync(directory), 'P2 scratch did not return under TMPDIR');
  assert.equal(mutableFs.realpathSync, originalRealpath, 'P2 scratch did not restore the builtin reader');
  assert.deepEqual(events.map(({ phase }) => phase), ['scratch.work.entry', 'scratch.work.return']);
  assert.equal(events[1].reads, 3);
  console.log(`C595_CELL ${JSON.stringify({ cell: 'P2-C0(8)-finite-work', position: 8, directory, events })}`);
});

// proves R-STATE-11
test('given an unreadable partial record beside an empty record, the start writes nothing and names the sign', SETTLES_WITHIN, async (t) => {
  const directory = scratch(t, noChildren);
  const state = stateOf(directory);
  writeGroups(state, []);
  const before = readFileSync(recordPath(state));
  writeFileSync(streamPath(state), '');
  UNREMOVABLE['where the partial record is a directory'](state);

  const failure = await failureOf(killIn(directory));
  assert.equal(existsSync(recordPath(state)), true, 'the original empty record disappeared');
  assert.deepEqual(readFileSync(recordPath(state)), before);
  assert.deepEqual(readGroups(state), []);
  assertPartialSign(failure, directory);
});

// proves R-STATE-11
test('given an unreadable partial record and a refusing sink, the start still names the partial record and writes nothing', SETTLES_WITHIN, async (t) => {
  const directory = scratch(t, noChildren);
  const state = stateOf(directory);
  writeGroups(state, []);
  const before = readFileSync(recordPath(state));
  UNREMOVABLE['where the partial record is a directory'](state);

  const failure = await failureOf(killRecordedGroups({ directory: state, sink: refusingSink(directory) }));

  assertPartialSign(failure, directory);
  assert.equal(existsSync(recordPath(state)), true, 'the original empty record disappeared');
  assert.deepEqual(readFileSync(recordPath(state)), before);
  assert.deepEqual(readGroups(state), []);
});

test('a group probe keeps empty, occupied and unexpected kill results distinct', () => {
  let outcome;
  const { occupied } = groupProbe(() => {}, (pid, signal) => {
    assert.deepEqual([pid, signal], [-7779, 0]);
    if (outcome) throw Object.assign(new Error('group probe failed'), { code: outcome });
  });
  outcome = undefined;
  assert.equal(occupied(7779), true);
  outcome = 'ESRCH';
  assert.equal(occupied(7779), false);
  outcome = 'EPERM';
  assert.equal(occupied(7779), true);
  outcome = 'EINVAL';
  assert.throws(() => occupied(7779), { code: 'EINVAL', message: 'group probe failed' });
});

/** Every signal `os.constants.signals` names. */
const NAMED = Object.keys(constants.signals);

test('every signal Node names is either handled by the exit cleanup or left out of it, and none is both', () => {
  const leftOut = Object.values(LEFT_OUT).flat();
  assert.deepEqual([...HANDLED, ...leftOut].sort(), [...NAMED].sort());
});

test('every signal left out as an alias is another name for a handled signal', () => {
  for (const name of LEFT_OUT.alias) {
    assert.ok(HANDLED.some((handled) => constants.signals[handled] === constants.signals[name]), `${name} is no handled signal's number`);
  }
});

// Native ties in host-contract.test.mjs cover the detached group, kernel name,
// start, full command, signal and reaping. H17 covers delivery at process exit.
function worker() {
  return fakeHost({
    table: [{ pid: 413, group: 413, name: 'worker', command: 'worker task', state: 'S' }],
    paths: new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]),
    starts: [{ pid: 413 }],
  });
}

test('the first synchronous group census gives the reader exactly the configured budget', () => {
  const { host } = worker();
  const budgets = [];
  const observed = {
    ...host,
    spawnSync(tool, args, options) {
      budgets.push([options.timeout, options.killSignal]);
      return host.spawnSync(tool, args, options);
    },
  };
  containNow(413, { host: observed, readTimeout: 731 });
  assert.deepEqual(budgets[0], [731, 'SIGKILL']);
});

// proves R-STATE-9, R-STATE-12
test('exit records the named survivor before handing the group back to its caller', async () => {
  const { host, signals } = worker();
  const records = [];
  const result = runCommand({
    command: 'worker', args: [], cwd: '/', env: {}, timeout: 1000, readTimeout: 731, host,
    emitter: { emit: (event, fields) => records.push([event, fields]) },
    onExit: group => records.push(['returned', group]),
  });
  const delivered = host.ending.emit('exit', 0);
  const atExit = records.slice();
  await result;
  assert.equal(delivered, true);
  assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL']]);
  assert.deepEqual(atExit, [
    ['survivor.killed', { pid: 413, name: 'worker', cmd: 'worker task' }],
    ['returned', 413],
  ]);
  for (const refusal of [false, true]) {
    const { host } = worker();
    let missed = false;
    const delivered = [];
    const done = runCommand({
      command: 'worker', args: [], cwd: '/', env: {}, timeout: 1000, readTimeout: 731,
      host: { ...host, spawnSync(tool, args, options) {
        if (!missed && args.includes('ucomm=')) {
          missed = true;
          return fakeHost({ reads: [{ status: 1 }] }).host.spawnSync(tool, args, options);
        }
        return host.spawnSync(tool, args, options);
      } },
      emitter: { emit(event, fields) {
        if (refusal) throw new Error('kill refused');
        delivered.push([event, fields]);
      } },
    });
    const output = captureError(() => host.ending.emit('exit', 0));
    await done;
    assert.equal(missed, true);
    if (refusal) {
      assert.match(output, /survivor\.killed/);
      assert.match(output, /kill refused/);
      assert.match(output, /413/);
    } else {
      assert.equal(output, '');
      assert.deepEqual(delivered, atExit.slice(0, 1));
    }
  }
  await secondSignal();
});

// H17's continuing listener leaves the caller able to launch a new group.
// Each delivery must record just that group's kill before the listener.
async function secondSignal() {
  const paths = new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]);
  const table = [];
  const { host } = fakeHost({ paths, table, starts: [{ pid: 413 }, { pid: 414 }] });
  const published = [];
  const snapshots = [];
  host.ending.on('SIGTERM', () => snapshots.push([table.length, published.slice()]));
  for (const pid of [413, 414]) {
    table.push(member(pid, 1, pid));
    const done = runCommand({
      command: 'worker', args: [], cwd: '/', env: {}, host, timeout: 1000,
      emitter: { emit: (event, fields) => published.push([event, fields.pid, fields.name, fields.cmd]) },
    });
    await nextTurn();
    host.ending.emit('SIGTERM', 'SIGTERM');
    assert.deepEqual(snapshots.at(-1), [0, [413, 414].slice(0, pid === 413 ? 1 : 2)
      .map(id => ['survivor.killed', id, 'worker', 'worker task'])]);
    await done;
  }
  assert.equal(snapshots.length, 2);
}

// The native ps case in host-contract.test.mjs supplies the lstart format.
// kill-recorded.test.mjs exercises the live group after its leader has been reaped.
const recordedStart = Date.UTC(2026, 9, 29, 12) / 1000;
function member(pid, second, group = 413) {
  return {
    pid, group, state: 'S', name: 'worker', command: 'worker task',
    started: 'Thu Oct 29 12:00:0' + second + ' 2026',
  };
}

// proves R-STATE-10, R-STATE-11, R-STATE-12
test('a leaderless recorded group checks every live start against its entry', SETTLES_WITHIN, async t => {
  for (const [scenario, seconds, authorized] of [
    ['equal and newer', [1, 2], true],
    ['all newer', [2, 3], true],
    ['one older after a newer member', [2, 0], false],
  ]) {
    await t.test(scenario, async t => {
      const directory = scratch(t, noChildren);
      const state = stateOf(directory);
      const table = [member(414, seconds[0]), member(415, seconds[1]), member(500, 1, 500)];
      const { host, signals } = fakeHost({ table });
      writeGroups(state, [{ group: 413, started: recordedStart + 1, dispatch: 'd-73', card: 73 }]);
      await killIn(directory, { host });
      assert.deepEqual(signals.filter(([, signal]) => signal !== 0), authorized ? [[-413, 'SIGKILL']] : []);
      assert.deepEqual(table.map(row => row.pid), authorized ? [500] : [414, 415, 500]);
      assert.deepEqual(readGroups(state), []);
      const events = existsSync(streamPath(state)) ? readEvents(state) : [];
      assert.deepEqual(events.map(({ event, layer, dispatch, card, pid, name, cmd }) =>
        [event, layer, dispatch, card, pid, name, cmd]).sort(), authorized ? [
        ['recorded.killed', 'L0', 'd-73', 73, 414, 'worker', 'worker task'],
        ['recorded.killed', 'L0', 'd-73', 73, 415, 'worker', 'worker task'],
      ] : []);
    });
  }
});

// L1 resolves placement before yielding. Keep record storage native and
// supply only the placement calls from the same paths as L0.
function placedDispatch(options) {
  const { workspace, host } = options;
  const stat = mutableFs.statSync;
  const resolve = mutableFs.realpathSync;
  const realpath = Object.assign((path, ...args) => path === workspace ? host.realpath(path) : resolve(path, ...args), {
    native: path => path === workspace ? host.realpath(path) : resolve.native(path),
  });
  return withBinding('realpathSync', realpath, () =>
    withBinding('statSync', (path, flags) => path === workspace ? host.stat(path, flags) : stat(path, flags),
      () => dispatch(options)));
}

// The physical aliases and working directory census cases in host-contract.test.mjs
// tie stat identity and the nested and unrelated rows to actual host answers.
// proves R-STATE-17, R-STATE-7, R-STATE-12
test('dispatch records its directory identity and attributes only the escaped member under it', SETTLES_WITHIN, async t => {
  const workspace = realpathSync.native(scratch(t, noChildren));
  const directory = stateOf(workspace);
  const sink = openSink({ directory, run: 'r-test', now: () => 0 });
  const dev = 71n;
  const ino = 65003n;
  const paths = new Map([[workspace, { dev, ino, directory: true, executable: true }]]);
  const table = [
    { ...member(413, 1), ppid: 17, cwd: workspace },
    { ...member(414, 2, 414), ppid: 1, cwd: join(workspace, 'sub') },
    { ...member(415, 2, 415), ppid: 1, cwd: workspace + '-sibling' },
  ];
  const { host, children, exit, close, signals, advance, pending } = fakeHost({ paths, table, starts: [{ pid: 413 }] });
  const settled = placedDispatch({
      id: 'd-census', card: 1412, directory, sink, workspace, cwd: workspace,
      command: 'worker', args: [], env: {}, timeout: 1000, host, clock: host.clock.now,
    });
  if (!children.length) await settled;
  const entries = readGroups(directory);
  table.shift();
  exit(children[0], 0);
  close(children[0]);
  await nextTurn();
  assert.deepEqual(signals.filter(([pid]) => pid === 414), [[414, 'SIGSTOP'], [414, 'SIGKILL']]);
  assert.equal(pending(), 1);
  await advance(1);
  const result = await settled;
  assert.equal(result.exit, 0);
  assert.deepEqual(entries.map(({ workspace, device, inode }) => [workspace, device, inode]),
    [[workspace, '71', '65003']]);
  assert.deepEqual(table.map(row => row.pid), [415]);
  assert.deepEqual(signals.filter(([pid]) => pid === 414), [[414, 'SIGSTOP'], [414, 'SIGKILL'], [414, 0]]);
  assert.equal(signals.some(([pid]) => pid === 415), false);
  assert.deepEqual(readEvents(directory).filter(event => event.layer === 'L0' && event.pid === 414)
    .map(({ event, pid, name, cmd, dispatch, card }) => [event, pid, name, cmd, dispatch, card]),
  [['survivor.killed', 414, 'worker', 'worker task', 'd-census', 1412]]);
});

/**
 * The second each malformed start below names, were it taken for a real start: 2026-09-28
 * 12:00:00 UTC, a Monday, 1790596800 seconds since the epoch, by
 * `date -u -j -f "%Y-%m-%d %H:%M:%S" "2026-09-28 12:00:00" +%s`.
 */
const CARRIED_INTO = 1790596800;

/**
 * Asserts that, given a live group whose entry records `CARRIED_INTO` and whose start-time read
 * lists every member as starting at `malformed`, L1's kill of recorded groups kills no process of
 * that group, fails naming its entry, and keeps that entry. A read that took the start for that
 * second would find the leader's start the one recorded, and kill the group.
 */
async function refusesStart(t, malformed) {
  const directory = scratch(t, noChildren);
  // Scripted fault. Native ps cannot print an invalid date. The two malformed
  // rows use the native pid, stat and lstart columns from host-contract.test.mjs.
  const table = [member(413, 0), member(414, 0)];
  const { host, signals } = fakeHost({
    table, reads: [{ stdout: table.map(row => row.pid + ' S ' + malformed + '\n').join('') }],
  });
  const entry = { group: 413, started: CARRIED_INTO, dispatch: 'd-impossible', card: 35 };
  writeGroups(stateOf(directory), [entry]);

  await assert.rejects(killIn(directory, { host, readTimeout: 300 }), (failure) => {
    for (const named of [`group ${entry.group}`, 'd-impossible', '#35']) assert.ok(failure.message.includes(named), `the failure does not name ${named}: ${failure.message}`);
    return true;
  });

  assert.deepEqual(signals.filter(([, signal]) => signal !== 0), []);
  assert.deepEqual(table.map(row => row.pid), [413, 414], 'a process of the group was killed');
  assert.deepEqual(readGroups(stateOf(directory)), [entry]);
}

/** Start times no calendar holds, each of which a day, hour, minute or second carried into the next would make `CARRIED_INTO`. */
const IMPOSSIBLE_STARTS = ['Mon Aug 59 12:00:00 2026', 'Sun Sep 27 36:00:00 2026', 'Mon Sep 28 11:60:00 2026', 'Mon Sep 28 11:59:60 2026'];

// proves R-STATE-11
test('impossible and misprinted starts preserve the live group and its record', async t => {
  for (const impossible of IMPOSSIBLE_STARTS) {
    await t.test(`given a recorded group whose start-time read lists every member with the start ${impossible}, which no calendar holds, the call kills no process of that group, fails naming its entry, and the record still holds that entry`, SETTLES_WITHIN, (t) => refusesStart(t, impossible));
  }

  /**
   * Starts that hold `CARRIED_INTO`'s fields but are not how `ps` prints it, `Mon Sep 28 12:00:00
   * 2026`: one names the wrong weekday, and one pads a two-digit day as `ps` pads only a day of
   * one digit.
   */
  const MISPRINTED_STARTS = { 'the wrong weekday': 'Tue Sep 28 12:00:00 2026', 'a two-digit day padded': 'Mon Sep  28 12:00:00 2026' };

  for (const [how, misprinted] of Object.entries(MISPRINTED_STARTS)) {
    await t.test(`given a recorded group whose start-time read lists every member with the entry's start printed with ${how}, the call kills no process of that group, fails naming its entry, and the record still holds that entry`, SETTLES_WITHIN, (t) => refusesStart(t, misprinted));
  }
});

// proves R-STATE-11
test('an invalid record names its file and authorizes no signal even beside a valid group', SETTLES_WITHIN, async t => {
  for (const content of invalidRecords()) {
    const directory = scratch(t, noChildren);
    const state = stateOf(directory);
    const entry = { group: 413, started: recordedStart, dispatch: 'd-valid', card: 42 };
    writeGroups(state, [entry]);
    const bytes = content.startsWith('[{') && content.endsWith(']')
      ? content.slice(0, -1) + ', ' + JSON.stringify(entry) + ']' : content;
    writeFileSync(recordPath(state), bytes);
    const table = [member(413, 0), member(414, 0)];
    const { host, signals } = fakeHost({ table });
    const failure = await failureOf(killIn(directory, { host }));
    assert.ok(failure.message.includes(recordPath(state)), failure.message);
    assert.deepEqual(signals, [], content);
    assert.deepEqual(table.map(row => row.pid), [413, 414], content);
    assert.equal(readFileSync(recordPath(state), 'utf8'), bytes);
  }
});

// Real zombie-only and zombie-led groups are constructed by the Perl parents
// in kill-recorded.test.mjs. Their reaping time is controlled here.
// proves R-STATE-10, R-STATE-11, R-STATE-12
test('a restart clears settled entries without treating a zombie as a live leader or killing a bystander', SETTLES_WITHIN, async t => {
  const directory = scratch(t, noChildren);
  const state = stateOf(directory);
  const table = [
    { ...member(413, 1), state: 'Z' }, member(414, 0),
    { ...member(420, 1, 420), state: 'Z', denyGroup: process.platform === 'darwin' },
    member(430, 1, 430), member(431, 1, 430),
    member(440, 2, 440), member(450, 1, 450),
  ];
  const { host, signals, advance } = fakeHost({ table });
  writeGroups(state, [413, 420, 430, 440, 460].map(group => ({
    group, started: recordedStart + 1, dispatch: 'd-' + group, card: group,
  })));
  const result = killIn(directory, { host });
  await nextTurn();
  const deliveries = () => signals.filter(([, signal]) => signal === 'SIGKILL').map(([pid]) => pid);
  assert.deepEqual(deliveries(), [-420]);
  await advance(1);
  await nextTurn();
  assert.deepEqual(deliveries(), [-420, -420]);
  await advance(1001);
  await result;
  assert.deepEqual(table.map(row => row.pid), [413, 414, 420, 440, 450]);
  assert.deepEqual(deliveries(), [-420, -420, -420, -430]);
  assert.deepEqual(readEvents(state).filter(event => event.event === 'recorded.killed')
    .map(event => [event.pid, event.dispatch, event.card]).sort(), [[430, 'd-430', 430], [431, 'd-430', 430]]);
  assert.deepEqual(readGroups(state), []);
});

// The asynchronous row and scheduled kill tests in host-contract.test.mjs
// supply the successful and no-match statuses and cancellation. A partial table,
// invalid output, omitted leader and delayed reply are scripted read faults.
// proves R-STATE-11
test('a failed or incomplete identity read retains the attributed entry without delivering a signal', SETTLES_WITHIN, async t => {
  const row = '414 S Thu Oct 29 12:00:00 2026\n';
  for (const [cause, reads, leader = true] of [
    [/ended with 2\b/, [{ status: 2 }]],
    [/ended with 1\b/, [{ status: 1, stdout: row }]],
    [/a start time L0 cannot read/, [{ stdout: '413 S the day before yesterday\n' }]],
    [/the process-table read timed out after 7 ms/, [{ stalled: true }]],
    [/listed no process of the group/, [{ status: 1 }, { stalled: true }]],
    [/listed no process of the group/, [{ status: 1 }, { stalled: true }], false],
    [/left out its leader, pid 413/, [{ stdout: row }, { stalled: true }]],
    [/did not finish within 0 ms/, []],
  ]) {
    const directory = scratch(t, noChildren);
    const state = stateOf(directory);
    const entry = { group: 413, started: recordedStart, dispatch: 'd-unread', card: 32 };
    writeGroups(state, [entry]);
    const table = [member(414, 0)];
    if (leader) table.unshift(member(413, 0));
    const { host, signals, advance, killedReads } = fakeHost({ reads, table });
    let calls = 0;
    const observed = { ...host, execFile(...args) {
      calls++;
      return host.execFile(...args);
    } };
    const rejected = failureOf(killIn(directory, { host: observed, readTimeout: reads.length ? 7 : 0 }));
    await nextTurn();
    if (reads.length === 2) {
      await advance(1);
      await nextTurn();
    }
    await advance(6);
    assert.deepEqual(killedReads, []);
    await advance(7);
    const failure = await rejected;
    assert.match(failure.message, cause);
    for (const label of ['group 413', 'd-unread', '#32']) assert.ok(failure.message.includes(label), failure.message);
    assert.equal(calls, reads.length);
    assert.deepEqual(killedReads, reads.some(read => read.stalled) ? ['SIGKILL'] : []);
    assert.deepEqual(signals.filter(([, signal]) => signal !== 0), []);
    assert.deepEqual(readGroups(state), [entry]);
  }
});

// proves R-STATE-10, R-STATE-12
test('a padded one-digit start admits the recorded group and attributes both kills', SETTLES_WITHIN, async t => {
  const directory = scratch(t, noChildren);
  const state = stateOf(directory);
  const table = [member(413, 0), member(414, 0)];
  // The native C library case in kill-recorded.test.mjs supplies the padded day.
  for (const row of table) row.started = 'Tue Sep  1 00:00:00 2026    ';
  const { host } = fakeHost({ table });
  writeGroups(state, [{ group: 413, started: 1788220800, dispatch: 'd-7f3a', card: 77 }]);
  await killIn(directory, { host });
  assert.deepEqual(table, []);
  assert.deepEqual(readGroups(state), []);
  assert.deepEqual(readEvents(state).map(({ event, layer, dispatch, card, pid, name, cmd }) =>
    [event, layer, dispatch, card, pid, name, cmd]).sort(), [
    ['recorded.killed', 'L0', 'd-7f3a', 77, 413, 'worker', 'worker task'],
    ['recorded.killed', 'L0', 'd-7f3a', 77, 414, 'worker', 'worker task'],
  ]);
});

// proves R-STATE-10, R-STATE-12
test('a refused sink reports all four recorded kills under their own dispatches and clears the entries', SETTLES_WITHIN, async t => {
  for (const blocked of [false, true]) {
    const directory = scratch(t, noChildren);
    const state = stateOf(directory);
    const named = [
      [{ leader: 413, member: 414 }, 'd-one', 11],
      [{ leader: 423, member: 424 }, 'd-other', 22],
    ];
    const table = named.flatMap(([group]) => [member(group.leader, 0, group.leader), member(group.member, 0, group.leader)]);
    const { host } = fakeHost({ table });
    const entries = named.map(([group, dispatch, card]) => ({ group: group.leader, started: recordedStart, dispatch, card }));
    writeGroups(state, entries);
    const refused = failureOf(killRecordedGroups({ directory: state, host, sink: refusingSink(directory) }));
    // The initial record and partial check must pass before the rewrite is refused.
    if (blocked) mkdirSync(join(state, 'groups.json.partial'));
    const failure = await refused;
    assert.deepEqual(table, []);
    assert.deepEqual(readGroups(state), blocked ? entries : []);
    assertNamesKills(failure, named);
    if (blocked) {
      assert.equal(failure.recordFailure?.code, 'EISDIR');
      assert.ok(failure.message.includes(state), failure.message);
    } else assert.equal(failure.recordFailure, undefined);
  }
});

// proves R-STATE-17
test('a held workspace refuses both itself and its child before a second command can start', SETTLES_WITHIN, async t => {
  const workspace = realpathSync.native(scratch(t, noChildren));
  const directory = stateOf(workspace);
  const sink = openSink({ directory, run: 'r-test', now: () => 0 });
  const held = { group: 413, started: recordedStart, dispatch: 'd-first', card: 1412,
    workspace, device: '1', inode: '3' };
  writeGroups(directory, [held]);
  const child = join(workspace, 'sub');
  assert.equal(existsSync(child), false);
  for (const cwd of [workspace, child]) {
    const paths = new Map([[cwd, { directory: true, executable: true, dev: 1, ino: cwd === workspace ? 3 : 4 }]]);
    const { host, children, signals } = fakeHost({ paths, starts: [{ pid: 415 }] });
    const failure = await failureOf(placedDispatch({
      id: 'd-second', card: 1413, directory, sink, cwd, workspace: cwd,
      command: 'worker', args: [], env: {}, timeout: 1000, host, clock: host.clock.now,
    }));
    assert.equal(failure.code, NOT_STARTED, failure.message);
    assert.ok(failure.message.includes('its directory ' + cwd + ' is held by dispatch d-first'), failure.message);
    assert.deepEqual(children, []);
    assert.deepEqual(signals, []);
    assert.deepEqual(readGroups(directory), [held]);
  }
});

// proves R-STATE-17
test('a path the census cannot represent is refused before spawn', async () => {
  const directory = '/work/caret^A';
  const paths = new Map([[directory, { directory: true, executable: true, dev: 1, ino: 4 }]]);
  const { host, children } = fakeHost({ paths, starts: [{ pid: 413 }] });
  const failure = await failureOf(runCommand({ host, command: 'worker', args: [], cwd: directory,
    directory, env: {}, timeout: 1000, emitter: { emit() {} } }));
  assert.equal(failure.code, NOT_STARTED, failure.message);
  assert.ok(failure.message.includes(directory), failure.message);
  assert.deepEqual(children, []);
});

// proves R-STATE-10, R-STATE-17, R-STATE-12
test('a recorded scratch census attributes a kill only while the recorded identity still matches', SETTLES_WITHIN, async t => {
  for (const replaced of [false, true]) {
    const directory = scratch(t, noChildren);
    const state = stateOf(directory);
    const workspace = join(directory, 'work');
    const role = join(directory, 'scratch', 'rigger-1412', 'engineer');
    const paths = new Map([
      [workspace, { directory: true, executable: true, dev: 1, ino: 3 }],
      [role, { directory: true, executable: true, dev: 1, ino: replaced ? 5 : 4 }],
    ]);
    writeGroups(state, [{ group: 413, started: recordedStart, dispatch: 'd-dead', card: 1412,
      workspace, device: '1', inode: '3', scratch: { path: role, device: '1', inode: '4' } }]);
    const table = [{ ...member(414, 1, 414), cwd: join(role, 'sub') }];
    const { host, signals, advance } = fakeHost({ paths, table });
    const result = killIn(directory, { host });
    await nextTurn();
    await advance(1);
    await result;
    assert.deepEqual(table.map(row => row.pid), replaced ? [414] : []);
    const events = readEvents(state);
    assert.deepEqual(events.map(({ event, dispatch, card, directory }) => [event, dispatch, card, directory]),
      [[replaced ? 'directory.skipped' : 'recorded.killed', 'd-dead', 1412, role]]);
    if (replaced) {
      assert.match(events[0].reason, /not the directory recorded/);
      assert.equal(signals.some(([pid]) => pid === 414), false);
    } else assert.equal(events[0].pid, 414);
  }
});

// The four native hopper cases fork and exit between listing and stop.
// Removing the first row makes the shared host supply ESRCH for that PID.
function forkAtStop(host, table, cwd, vanished) {
  return { ...host, signal(pid, name) {
    if (pid === 415 && name === 'SIGSTOP' && !table.some(row => row.pid === 416)) {
      if (vanished) table.splice(table.findIndex(row => row.pid === 415), 1);
      table.push({ ...member(416, 2, 416), cwd });
    }
    return host.signal(pid, name);
  } };
}

// host-contract.test.mjs checks nested and unrelated working directories.
// As fake-host.mjs documents, a native listing may hide foreign UIDs entirely.
// Script the partial bytes and a stalled read to isolate the two deadline cuts.
async function directoryCall({ reads, workspace = true, refuse = false, successor = false, ending }) {
  const cwd = '/dispatch';
  const paths = new Map([[cwd, { directory: true, executable: true, dev: 1, ino: 2 }]]);
  const table = [{ ...member(415, 1, 415), cwd }];
  const { host, signals, children, exit, close, advance, killedReads } = fakeHost({
    paths, table, starts: [{ pid: 413 }], reads,
  });
  const events = [];
  const emitter = { emit(event, fields) {
    events.push([event, fields]);
    if (refuse) throw new Error('append refused');
  } };
  const observed = successor ? forkAtStop(host, table, cwd, Boolean(ending)) : host;
  if (ending === 'timeout' || ending === 'signal') table.push({ ...member(413, 0), ppid: 17, cwd: '/' });
  const call = runCommand({
    command: 'worker', args: [], env: {}, cwd, directory: workspace ? cwd : undefined,
    timeout: 1000, readTimeout: 7, emitter, host: observed,
  });
  // Observe a rejection immediately, even while the manual clock is advancing.
  const outcome = call.then(result => ({ result }), error => ({ error }));
  if (ending === 'timeout') await advance(1000);
  else if (ending === 'signal') host.ending.emit('SIGTERM', 'SIGTERM');
  else {
    exit(children[0], 0);
    close(children[0]);
  }
  await nextTurn();
  if (reads?.some(read => read.stalled)) {
    await advance(6);
    assert.deepEqual(killedReads, []);
    await advance(7);
  } else {
    const base = ending === 'timeout' ? 1000 : 0;
    await advance(base + 1);
    if (successor) {
      await nextTurn();
      await advance(base + 3);
    }
  }
  const completed = await outcome;
  if (refuse) assert.ok(completed.error, 'the call settled without rejecting the refused kill event');
  else if (completed.error) throw completed.error;
  return { result: refuse ? completed.error : completed.result, events, table, signals: signals.filter(([pid]) => pid > 0), killedReads };
}

// proves R-STATE-17, R-STATE-19
test('an interrupted listing or stopped-state read releases only the process already held', async () => {
  const partial = { stdout: 'p415\nu501\n', stalled: true };
  const listing = { stdout: 'p415\nu501\nfcwd\nn/dispatch\n' };
  for (const reads of [[partial], [listing, { stdout: '415 T', stalled: true }]]) {
    const { result, events, signals, table, killedReads } = await directoryCall({ reads });
    assert.equal(result.exit, 0);
    assert.deepEqual(killedReads, ['SIGKILL']);
    assert.deepEqual(signals, reads.length === 1 ? [] : [[415, 'SIGSTOP'], [415, 'SIGCONT']]);
    assert.deepEqual(table.map(row => row.state), ['S']);
    assert.deepEqual(events.map(([event, fields]) => [event, fields.directory]), [['directory.unread', '/dispatch']]);
    assert.match(events[0][1].census, /process-table read timed out after 7 ms/);
  }
});

// proves R-STATE-17
test('a foreign listing or a call without a workspace leaves the outside process untouched', async () => {
  for (const input of [{ reads: [{ stdout: 'p415\nu0\nfcwd\nn/dispatch\n' }] }, { workspace: false }]) {
    const { events, signals, table, result } = await directoryCall(input);
    assert.equal(result.exit, 0);
    assert.deepEqual(signals, []);
    assert.deepEqual(events, []);
    assert.deepEqual(table.map(row => [row.pid, row.state]), [[415, 'S']]);
  }
});

// proves R-STATE-17, R-STATE-7, R-STATE-12
test('a directory sweep repeats after delivery and ends a successor absent from its first listing', SETTLES_WITHIN, async t => {
  const { events, result, table } = await directoryCall({ successor: true });
  assert.equal(result.exit, 0);
  assert.deepEqual(table, []);
  assert.deepEqual(events.map(([event, fields]) => [event, fields.pid]),
    [['survivor.killed', 415], ['survivor.killed', 416]]);
  for (const ending of ['return', 'timeout', 'signal']) {
    const run = await directoryCall({ successor: true, ending });
    assert.deepEqual(run.table, [], ending);
    assert.equal(run.result.timedOut, ending === 'timeout', ending);
    assert.deepEqual(run.signals.filter(([, name]) => name === 'SIGSTOP'), [[415, 'SIGSTOP'], [416, 'SIGSTOP']], ending);
    assert.deepEqual(run.events.filter(([, fields]) => fields.pid !== 413)
      .map(([event, fields]) => [event, fields.pid, fields.name, fields.cmd]),
      [['survivor.killed', 416, 'worker', 'worker task']], ending);
  }
  const directory = scratch(t, noChildren);
  const state = stateOf(directory);
  const workspace = join(directory, 'workspace');
  const paths = new Map([[workspace, { directory: true, executable: true, dev: 1, ino: 3 }]]);
  writeGroups(state, [{ group: 413, started: recordedStart, dispatch: 'd-dead', card: 1412,
    workspace, device: '1', inode: '3' }]);
  const members = [{ ...member(415, 1, 415), cwd: workspace }];
  const { host, advance } = fakeHost({ paths, table: members });
  const restart = killIn(directory, { host: forkAtStop(host, members, workspace, true) });
  await nextTurn();
  await advance(1);
  await nextTurn();
  // The missed stop adds a second confirmation pause of two milliseconds.
  await advance(3);
  await restart;
  assert.deepEqual(members, []);
  assert.deepEqual(readEvents(state).map(({ event, pid, name, cmd, dispatch, card }) =>
    [event, pid, name, cmd, dispatch, card]), [['recorded.killed', 416, 'worker', 'worker task', 'd-dead', 1412]]);
});

// proves R-STATE-17, R-STATE-12
test('refusing the directory kill event reports its identity after ending the process', async () => {
  const { result, table } = await directoryCall({ refuse: true });
  assert.deepEqual(table, []);
  assert.equal(result.code, EVENT_REFUSED);
  assert.match(result.message, /survivor\.killed .*"pid":415,"name":"worker"/);
});

// The native status fixtures fail the reader before delivery on an
// unreaped leader, or on confirmation after the kill of a live command.
async function unreadStatus(t, running, answer, reason) {
  const directory = stateOf(scratch(t, noChildren));
  const sink = openSink({ directory, run: 'r-test', now: () => 0 });
  const leader = { ...member(413, 0), ppid: 17 };
  const table = [leader];
  const paths = new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]);
  const { host, children, exit, close, advance } = fakeHost({ starts: [{ pid: 413 }], table, paths });
  let killed = false;
  let spent;
  const observed = {
    ...host,
    signal(pid, name) {
      if (pid === -413 && name === 'SIGKILL') {
        killed = true;
        leader.state = 'Z';
        leader.xstat = '9';
      }
      return host.signal(pid, name);
    },
    spawnSync(tool, args, options) {
      if (args.at(-1) !== 'pid=,stat=,xstat=' || (running && !killed)) return host.spawnSync(tool, args, options);
      // One failed read spends the retry allowance. The raw status,
      // stderr and deadline responses come from the shared process fake.
      spent ??= advance(1001);
      return fakeHost({ reads: [answer] }).host.spawnSync(tool, args, options);
    },
  };
  const done = dispatch({
    directory, sink, id: 'd-unread', card: 7, command: 'worker', args: [], env: {}, cwd: '/',
    timeout: 20000, readTimeout: 2000, host: observed, clock: host.clock.now,
  });
  if (!children.length) await done;
  if (!running) Object.assign(leader, { state: 'Z', xstat: '300' });
  if (running) host.ending.emit('SIGTERM', 'SIGTERM');
  else host.ending.emit('exit', 0);
  const ends = readEvents(directory).filter(event => event.event === 'dispatch.end');
  table.length = 0;
  exit(children[0], running ? null : 3, running ? 'SIGKILL' : null);
  close(children[0]);
  await spent;
  await done;
  assert.equal(ends.length, 1);
  assert.equal('exit' in ends[0], false);
  assert.match(ends[0].unread, running ? /not shown to have ended/ : /could not read the command's status/);
  assert.match(ends[0].unread, reason);
}

// H17 in exit-cleanup.test.mjs covers real exit and signal delivery. The
// controlled listener stays alive to observe both cleanup and later settlement.
// proves R-STATE-9, R-STATE-12
test('exit removes a dispatch before its one end event and a continuing listener sees every kill first', SETTLES_WITHIN, async t => {
  for (const [ending, refusal] of [['exit'], ['SIGTERM'], ['SIGTERM', 'record'], ['SIGTERM', 'end'], ['SIGTERM', 'held'], ['SIGTERM', 'confirmed']]) {
    const directory = stateOf(scratch(t, noChildren));
    const sink = openSink({ directory: refusal === 'held' ? undefined : directory, run: 'r-test', now: () => 0 });
    const atEnd = [];
    const observed = { ...sink, emitter(fields) {
      const emitter = sink.emitter(fields);
      return { ...emitter, emit(event, detail) {
        if (event === 'dispatch.end') {
          atEnd.push(readGroups(directory));
          if (refusal === 'end') throw new Error('end refused');
        }
        return emitter.emit(event, detail);
      } };
    } };
    const table = [{ ...member(413, 0), ppid: 17 }, { ...member(414, 1), ppid: 413 }];
    const paths = new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]);
    const { host, signals, children } = fakeHost({ starts: [{ pid: 413 }], table, paths });
    // As in the native unreaped-leader case, a SIGKILL can leave a zombie
    // until reaping. The fake queues child exit and close after delivery.
    if (refusal === 'confirmed') {
      const signal = host.signal;
      host.signal = (pid, name) => {
        const delivered = signal(pid, name);
        if (pid === -413 && name === 'SIGKILL') table.push({ ...member(413, 0), state: 'Z', xstat: '9' });
        return delivered;
      };
    }
    const after = [];
    host.ending.on(ending, () => {
      if (refusal !== 'held') after.push(readEvents(directory).map(event => event.event));
    });
    const result = dispatch({
      directory, sink: observed, id: 'd-end', card: 7, command: 'worker', args: [], env: {}, cwd: '/',
      timeout: 1000, host, clock: host.clock.now,
    });
    if (!children.length) await result;
    assert.deepEqual(readGroups(directory).map(({ dispatch, group }) => [dispatch, group]), [['d-end', 413]]);
    if (refusal === 'record') mkdirSync(join(directory, 'groups.json.partial'));
    const output = captureError(() => {
      host.ending.emit(ending, ending === 'exit' ? 0 : 'SIGTERM');
      if (refusal === 'held') sink.end();
    });
    assert.equal(atEnd.length, 1);
    if (refusal === 'held') assert.notEqual(output.trim(), '', 'the unnamed sink released no held events');
    const events = refusal === 'held' ? output.trim().split('\n').map(line => JSON.parse(line)) : readEvents(directory);
    const order = ['dispatch.start', 'survivor.killed', 'survivor.killed'];
    if (refusal === 'end') {
      const lines = output.split('\n');
      assert.equal(lines.filter(line => line.includes('dispatch.end') && line.includes('d-end') &&
        line.includes('#7') && line.includes('end refused')).length, 1, lines.join('\n'));
    } else {
      if (refusal !== 'held') assert.equal(output, '');
      order.push('dispatch.end');
    }
    assert.deepEqual(events.map(event => event.event), order);
    if (refusal === 'confirmed') {
      assert.equal(events.at(-1).exit, 137);
      assert.deepEqual(table.map(row => [row.pid, row.state]), [[413, 'Z']]);
      table.pop(); // Reap before the queued child exit and close settle the call.
    }
    if (refusal === 'record') {
      assert.match(events.at(-1).kept ?? '', /kept the entry for group 413: .*EISDIR/);
      assert.deepEqual(atEnd[0].map(entry => entry.group), [413]);
    } else assert.deepEqual(atEnd[0], []);
    assert.deepEqual(events.slice(1, 3).map(event => event.pid).sort(), [413, 414]);
    assert.deepEqual(events.slice(1, 3).map(({ name, cmd }) => [name, cmd]),
      [['worker', 'worker task'], ['worker', 'worker task']]);
    assert.equal(events.every(event => event.dispatch === 'd-end' && event.card === 7), true);
    if (ending === 'SIGTERM' && refusal !== 'held') assert.deepEqual(after, [events.map(event => event.event)]);
    assert.deepEqual(signals.filter(([, signal]) => signal !== 0), [[-413, 'SIGKILL']]);
    await result;
    assert.equal(atEnd.length, 1);
    assert.deepEqual(readGroups(directory), atEnd[0]);
    if (refusal !== 'held') assert.deepEqual(readEvents(directory), events);
  }
  const directory = stateOf(scratch(t, noChildren));
  const sink = openSink({ directory, run: 'r-test', now: () => 0 });
  const { host } = fakeHost({
    paths: new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]),
    table: [member(413, 1)], starts: [{ pid: 413 }], reads: [{ elapsed: 7 }],
  });
  await assert.rejects(dispatch({
    directory, sink, id: 'd-start', card: 7, command: 'worker', args: [], env: {}, cwd: '/',
    timeout: 1000, readTimeout: 7, host, clock: host.clock.now,
  }), /ETIMEDOUT/);
  const ends = readEvents(directory).filter(event => event.event === 'dispatch.end');
  assert.equal(ends.length, 1);
  assert.match(ends[0].reason, /could not read when the leader of group 413 started.*ETIMEDOUT/);
  for (const running of [false, true]) {
    for (const [answer, reason] of [
      [{ status: 2 }, /ended with 2\b/],
      [{ status: 2, stderr: 'refused this read' }, /refused this read/],
      [{ status: 1 }, /did not list its leader/],
      [{ elapsed: 2000 }, /timed out/],
    ]) await unreadStatus(t, running, answer, reason);
  }
});
