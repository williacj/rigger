// ABOUTME: Check which exit evidence survives an unreadable census and when group cleanup signals.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { census, containNow, killRecordedGroup, runCommand } from '../src/substrate/process.mjs';
import { clockWith } from './loop-clock.mjs';
import { fakeHost } from './fake-host.mjs';

function cleanup(reads) {
  const group = 413;
  const table = [{ pid: group, group, state: 'S', command: 'worker task', name: 'worker' }];
  const { host, signals } = fakeHost({ table, reads });
  const order = [];
  let readsBeforeDelivery = 0;
  const observed = {
    ...host,
    spawnSync(tool, args, options) {
      if (!signals.some(([, name]) => name !== 0)) readsBeforeDelivery++;
      if (args.includes('pid=,stat=,xstat=')) order.push('confirmation');
      return host.spawnSync(tool, args, options);
    },
    signal(target, name) {
      if (name !== 0) order.push([target, name]);
      return host.signal(target, name);
    },
  };
  const result = containNow(group, { host: observed, readTimeout: 1000 });
  assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL']]);
  assert.deepEqual(table, []);
  return { result, order, signals, readsBeforeDelivery };
}

// proves R-STATE-19
test('exit cleanup records the unreadable census against the group before any further look', () => {
  const { result, order, readsBeforeDelivery } = cleanup([{ status: 1, stderr: 'forced failure\n' }]);
  assert.deepEqual(result.kills, [['group.killed', { group: 413, census: 'the process-table read failed: forced failure' }]]);
  assert.equal(readsBeforeDelivery, 1);
  assert.deepEqual(order, [[-413, 'SIGKILL']]);
});

// In census-sightings.mjs the third process appears in just these columns
// of the first round. Later complete rounds omit it. The A and B variants
// differ after a kill, beyond the final read when the tool times out.
const sightings = {
  U1: ['before', 'first', 'second'],
  U2: ['before', 'first'],
  C1: ['first'],
  C2: ['second'],
  A0: ['after'],
  'A0 zombie': ['after'],
  B0: ['before', 'first', 'second'],
  B1: ['before', 'first', 'second'],
  X0: ['before', 'first', 'second'],
};

const timeout = 'the process-table read timed out after 1000 ms';
const confirming = 'the read of the group just before its kill failed while signal 0 still reached it: ';
const fallback = ", and the read of the census's processes by pid failed too: ";
const empty = "the census's reads named no process of the group while it still had one: ";
const omitted = "the census's reads left out the group's leader, 413, while signal 0 still reached its pid: ";
const confirmationTimeout = confirming + timeout + fallback + 'the reads of the process table did not finish within 1000 ms';
const byPidTimeout = confirming + 'the process-table read failed: forced failure' + fallback + timeout;
const deadlines = [
  ['N1', empty + timeout, 0],
  ['N1 status 1', empty + timeout, 1],
  ['N2', omitted + timeout],
  ['F5Tz', confirmationTimeout],
  ['F5Te', confirmationTimeout, 0],
  ['F5Te status 1', confirmationTimeout, 1],
  ['B5', byPidTimeout],
];

function exitReads(cell, forcing, status) {
  const reads = [];
  const column = (name, value, extra) => {
    const show = extra && sightings[cell].includes(name);
    const field = value === 'S' ? 'stat' : 'command';
    reads.push({ args: ['-ww', '-g', '413', '-o', 'pid=,' + field + '='],
      stdout: (show ? [413, 414, 415] : [413, 414]).map(pid => pid + ' ' + value + '\n').join('') });
  };
  function round(extra) {
    column('before', 'S', extra);
    column('first', 'tail -f log', extra);
    for (const pid of extra && sightings[cell].includes('before') ? [413, 414, 415] : [413, 414]) {
      const absent = cell === 'U1' && pid === 415;
      reads.push({ args: ['-p', String(pid), '-o', 'ucomm='], stdout: absent ? '' : 'tail\n', status: absent ? 1 : 0 });
    }
    column('second', 'tail -f log', extra);
    column('after', 'S', extra);
  }
  round(cell !== 'N0');
  const firstEnd = reads.at(-1);
  firstEnd.reap = cell === 'X0';
  if (forcing === 'answered') {
    if (!['C1', 'C2', 'N0'].includes(cell)) round(false);
    reads.push({ stdout: '413 S\n414 S\n' });
    return reads;
  }
  if (forcing.startsWith('N')) {
    const last = reads.at(-1);
    // omit-leader filters the delegated answer, including A's late member.
    last.stdout = forcing === 'N2' ? last.stdout.replace('413 S\n', '') : '';
    last.reap = cell === 'X0' && forcing === 'N2';
    last.status = status ?? 0;
    reads.push({ args: last.args, elapsed: 1000 });
  } else {
    if (!['C1', 'C2'].includes(cell)) round(false);
    const args = ['-g', '413', '-o', 'pid=,stat='];
    if (forcing === 'B5') {
      reads.push({ args, status: 2, stderr: 'forced failure\n' });
      reads.push({ args: ['-p', '413,414,415', '-o', 'pid=,stat='], elapsed: 2000 });
    } else {
      if (status !== undefined) reads.push({ args, status, stdout: '' });
      reads.push({ args, elapsed: 2000 });
    }
  }
  return reads;
}

// proves R-STATE-19, R-STATE-26
test('Exit cleanup preserves the census and confirmation deadline evidence', async t => {
  for (const cell of Object.keys(sightings)) {
    for (const [forcing, census, status] of deadlines) {
      await t.test('exit containment ' + cell + ' ' + forcing + ' preserves the cutoff reason and kill order', async () => {
        // Isolate the adapter's remembered timed-out program between cells.
        const url = new URL('../src/substrate/process.mjs', import.meta.url);
        url.searchParams.set('cell', cell + '/' + forcing);
        const adapter = await import(url);
        const reads = exitReads(cell, forcing, status);
        const table = [413, 414, 415].map(pid => ({ pid, group: 413, state: 'S', linger: true }));
        const { host } = fakeHost({ table, reads });
        const operations = [];
        let next = 0;
        const result = adapter.containNow(413, { readTimeout: 1000, host: {
          ...host,
          spawnSync(tool, args, options) {
            if (reads[next++]?.reap) table.splice(2, 1);
            operations.push([tool, args, options.timeout, options.killSignal]);
            return host.spawnSync(tool, args, options);
          },
          signal(target, name) {
            operations.push([target, name]);
            return host.signal(target, name);
          },
        } });
        assert.deepEqual(result, {
          kills: [['group.killed', { group: 413, census }]],
          leader: undefined,
          unread: timeout + ' earlier in the exit cleanup, which does not wait on it again',
        });
        const expected = [[-413, 0]];
        for (const { args, elapsed } of reads) {
          const confirmation = args[0] === '-g';
          const byPid = args[1] === '413,414,415';
          // Before retrying an anomalous round, check the omitted leader or
          // the supposedly empty group. Confirmation always probes the group.
          if (confirmation) expected.push([-413, 0]);
          if (elapsed && forcing.startsWith('N')) expected.push([forcing === 'N2' ? 413 : -413, 0]);
          expected.push([host.ps, args, confirmation || byPid ? 2000 : 1000, 'SIGKILL']);
        }
        assert.deepEqual(operations, [...expected, [-413, 'SIGKILL'], [-413, 0]]);
        assert.equal(host.clock.now(), reads.at(-1).elapsed);
      });
    }
  }
});

// proves R-STATE-10, R-STATE-12, R-STATE-18
test('a recorded leader and a member first seen at confirmation are both named without stopping the group', async () => {
  // The native cuttingTwo fixture withholds the second member until confirmation.
  const birth = 'Thu Oct 29 12:00:00 2026';
  const table = [
    { pid: 413, group: 413, state: 'S', started: birth, name: 'worker', command: 'worker task' },
    { pid: 414, group: 413, state: 'S', started: birth, name: 'tail', command: 'tail -f log' },
  ];
  const reads = [
    '413 S ' + birth + '\n414 S ' + birth + '\n',
    '413 S\n', '413 worker task\n', 'worker\n', '413 worker task\n', '413 S\n',
  ].map(stdout => ({ stdout }));
  const { host, signals } = fakeHost({ table, reads });
  const events = [];
  await killRecordedGroup({
    group: 413, started: Date.UTC(2026, 9, 29, 12) / 1000, host,
    emitter: { emit: (event, fields) => events.push([event, fields]) },
  });
  assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL']]);
  assert.deepEqual(events.sort((a, b) => a[1].pid - b[1].pid), [
    ['recorded.killed', { pid: 413, name: 'worker', cmd: 'worker task' }],
    ['recorded.killed', { pid: 414, name: 'tail', cmd: 'tail -f log' }],
  ]);
  assert.deepEqual(table, []);
});

// proves R-STATE-19, R-STATE-9
test('exit cleanup confirms a refused leader twice and gives the step the refusal without an exit code', () => {
  const leader = { pid: 413, group: 413, state: 'S', denied: true, name: 'worker', command: 'worker task' };
  const table = [leader, { pid: 414, group: 413, state: 'S', name: 'tail', command: 'tail -f log' }];
  const { host, signals } = fakeHost({ table });
  // The fake clock stands still during table reads. Bound a regression that retries forever.
  let kills = 0;
  const result = containNow(413, { readTimeout: 1000, host: {
    ...host,
    signal(target, name) {
      if (name === 'SIGKILL') assert.ok(++kills <= 2, 'unexpected third kill after two refusals');
      return host.signal(target, name);
    },
  } });
  assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL'], [-413, 'SIGKILL']]);
  assert.deepEqual(table, [leader]);
  assert.deepEqual(result.kills, [
    ['survivor.killed', { pid: 414, name: 'tail', cmd: 'tail -f log' }],
    ['survivor.unended', { pid: 413, name: 'worker', cmd: 'worker task', reason: 'EPERM' }],
  ]);
  assert.equal(result.leader, undefined);
  assert.equal(result.unread, 'the exit cleanup could not end the command: EPERM');
});

// proves R-STATE-19
test('Recorded directory cleanup identifies refused descendants', async t => {
  for (const [label, answer, name] of [['nonempty', 'tail', 'tail'], ['padding-only', '   ', undefined]]) {
    await t.test('a recorded directory retains the refused descendant and its command when the name answer is ' + label, async () => {
      const directory = '/dispatch';
      const paths = new Map([[directory, { dev: 6, ino: 23, directory: true }]]);
      const table = [
        { pid: 415, state: 'S', cwd: '/dispatch/sub', denied: true, name: answer, command: 'tail -f log' },
        { pid: 416, state: 'S', cwd: '/dispatch-other' },
        { pid: 417, state: 'S', cwd: directory, uid: 502 },
        { pid: 17, state: 'S', cwd: directory },
      ];
      const { host, signals } = fakeHost({ paths, table });
      const events = [];
      const retained = [];
      const unread = [{ kind: 'directory', directory, reason: 'previous listing failed' }];
      await killRecordedGroup({
        group: 413, settled: true, directory, identity: { device: '6', inode: '23' }, unread, host,
        emitter: { emit: (event, fields) => events.push([event, fields]) },
        onSigns: (group, signs) => retained.push([group, signs]),
      });
      const expected = { directory, pid: 415, name, cmd: 'tail -f log', reason: 'EPERM' };
      assert.deepEqual(signals, [[415, 'SIGSTOP']]);
      assert.deepEqual(events, [['recorded.unended', expected]]);
      assert.deepEqual(retained, [[413, { unread, unended: [expected] }]]);
      assert.deepEqual(table.map(row => [row.pid, row.state]), [[415, 'S'], [416, 'S'], [417, 'S'], [17, 'S']]);
    });
  }
});

// proves R-STATE-19, R-STATE-9
test('exit cleanup distinguishes a refused leader from an unconfirmed kill after the table times out', async () => {
  const { containNow } = await import('../src/substrate/process.mjs?refused-leader');
  const table = [{ pid: 413, group: 413, state: 'S', denied: true, name: 'worker', command: 'worker task' }];
  const reads = ['413 S', '413 worker task', 'worker', '413 worker task', '413 S', '413 S', '413 S 0']
    .map(line => ({ stdout: line + '\n' }));
  reads.push({ elapsed: 1000 });
  const { host, signals } = fakeHost({ table, reads });
  const result = containNow(413, { host, readTimeout: 1000 });
  assert.equal(host.clock.now(), 1000);
  assert.deepEqual(signals.slice(-3), [[413, 0], [-413, 'SIGKILL'], [413, 0]]);
  assert.deepEqual(result.kills, [
    ['group.killed', { group: 413, census: 'the reads of the group after its kill failed, so the kill of the group may have ended a process no read before it had listed: ' + timeout }],
    ['survivor.unended', { pid: 413, name: 'worker', cmd: 'worker task', reason: 'EPERM' }],
  ]);
  assert.equal(result.leader, undefined);
  assert.equal(result.unread, 'the exit cleanup could not end the command: EPERM');
});

function workerCensus() {
  return ['413 S', '413 worker task', 'worker', '413 worker task', '413 S']
    .map(line => ({ stdout: line + '\n' }));
}

const failedRead = { status: 2, stderr: 'forced failure\n' };
const failure = 'the process-table read failed: forced failure';
const uncertain = confirming + failure + ', so the kill of the group may have ended a process the census had not named';
// proves R-STATE-19
test('Exit cleanup distinguishes failed confirmation fallbacks', async t => {
  for (const [answer, read, named, census] of [
    ['live', { stdout: '413 S\n' }, true, uncertain],
    ['omitted but reachable', { status: 1 }, true, uncertain],
    ['zombie', { stdout: '413 Z\n' }, false, uncertain],
    ['unreadable', failedRead, false, confirming + failure + fallback + failure],
  ]) {
    await t.test('exit cleanup accounts for a failed confirmation when the fallback by pid is ' + answer, () => {
      const reads = workerCensus();
      const { result, order } = cleanup([...reads, failedRead, read]);
      assert.deepEqual(order, [[-413, 'SIGKILL']]);
      assert.deepEqual(result.kills, [
        ...(named ? [['survivor.killed', { pid: 413, name: 'worker', cmd: 'worker task' }]] : []),
        ['group.killed', { group: 413, census }],
      ]);
    });
  }
});

// proves R-STATE-19
test('Exit cleanup retries empty confirmations before recording a kill', async t => {
  for (const status of [0, 1]) {
    for (const answer of ['live', 'failed']) {
      await t.test(`exit cleanup retries an empty status-${status} confirmation before a ${answer} answer`, () => {
        const live = { stdout: '413 S\n' };
        const retry = answer === 'live' ? [live] : [failedRead, live];
        const { result, signals } = cleanup([...workerCensus(), { status, stdout: '' }, ...retry]);
        // A live answer takes a final look before the kill. An unreadable group is killed first.
        assert.deepEqual(signals, [
          [-413, 0], [-413, 0], [-413, 0], ...(answer === 'live' ? [[-413, 0]] : []),
          [-413, 'SIGKILL'], [-413, 0],
        ]);
        assert.deepEqual(result.kills, [
          ['survivor.killed', { pid: 413, name: 'worker', cmd: 'worker task' }],
          ...(answer === 'failed' ? [['group.killed', { group: 413, census: uncertain }]] : []),
        ]);
      });
    }
  }
});

// proves R-STATE-19
test('Exit cleanup retains the census discrepancy across a failed retry', async t => {
  for (const [forcing, prefix, probe] of [['N1', empty, -413], ['N2', omitted, 413]]) {
    for (const cell of Object.keys(sightings)) {
      const suffix = cell === 'U1' ? '' : ' after ' + cell;
      await t.test('exit cleanup preserves the ' + forcing + ' census discrepancy when the next round fails' + suffix, () => {
        const reads = exitReads(cell, forcing);
        const last = reads.pop();
        reads.push({ ...failedRead, args: last.args });
        const table = [413, 414, 415].map(pid => ({ pid, group: 413, state: 'S' }));
        const { host, signals } = fakeHost({ table, reads });
        const observed = [];
        const result = containNow(413, { readTimeout: 1000, host: {
          ...host,
          spawnSync(tool, args, options) {
            const answer = host.spawnSync(tool, args, options);
            if (reads[observed.length]?.reap) table.pop();
            observed.push(args);
            return answer;
          },
        } });
        assert.deepEqual(observed, reads.map(read => read.args));
        assert.deepEqual(result.kills, [['group.killed', { group: 413, census: prefix + failure }]]);
        assert.deepEqual(signals, [[-413, 0], [probe, 0], [-413, 'SIGKILL'], [-413, 0]]);
        assert.deepEqual(table, []);
      });
    }
  }
});

// proves R-STATE-12, R-STATE-18
test('Group cleanup records both original and newly confirmed survivors', async t => {
  for (const route of ['call', 'exit']) {
    await t.test(route + ' names both the original and newly confirmed survivor without stopping the group', async () => {
      const table = [
        { pid: 414, group: 413, state: 'S', name: 'tail', command: 'tail -f log' },
        { pid: 415, group: 413, state: 'S', name: 'worker', command: 'worker task' },
      ];
      const reads = ['414 S', '414 tail -f log', 'tail', '414 tail -f log', '414 S']
        .map(line => ({ stdout: line + '\n' }));
      const paths = new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]);
      const { host, signals, children, exit, close } = fakeHost({ table, reads, paths, starts: [{ pid: 413 }] });
      const events = [];
      if (route === 'call') {
        const result = runCommand({
          command: 'worker', args: [], cwd: '/', env: {}, timeout: 1000, host,
          emitter: { emit: (event, fields) => events.push([event, fields]) },
        });
        exit(children[0], 0);
        close(children[0]);
        assert.equal((await result).exit, 0);
      } else {
        events.push(...containNow(413, { host, readTimeout: 1000 }).kills);
      }
      assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL']]);
      assert.deepEqual(events.sort((a, b) => a[1].pid - b[1].pid), [
        ['survivor.killed', { pid: 414, name: 'tail', cmd: 'tail -f log' }],
        ['survivor.killed', { pid: 415, name: 'worker', cmd: 'worker task' }],
      ]);
      assert.deepEqual(table, []);
    });
  }
});

const nextTurn = () => new Promise(resolve => setImmediate(resolve));

function lingeringGroup(route, denied, { failAt = () => false, joiner, unreadable = false, cut, flicker = false } = {}) {
  const started = 'Thu Oct 29 12:00:00 2026';
  const other = route === 'call' ? 415 : 413;
  const table = [
    { pid: other, group: 413, state: 'S', started, name: 'worker', command: 'worker task' },
    { pid: 414, group: 413, state: 'S', started, name: 'tail', command: 'tail -f log', linger: true, denied },
  ];
  if (joiner === 'zombie') table[1].linger = false;
  const hidden = joiner === 'live' ? table.pop() : undefined;
  let deliveries = 0;
  let refusedOnce = false;
  const stalled = cut && fakeHost({ reads: [{ stalled: true, stdout: cut === 'name' ? 'cut' : '123' }] });
  const paths = new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]);
  const { host: source, signals, children, exit, close, advance } = fakeHost({ table, paths, starts: [{ pid: 413 }] });
  const failures = fakeHost({ reads: Array(8).fill(failedRead) }).host;
  let polls = 0;
  const host = {
    ...source,
    signal(target, name) {
      if (hidden && name === 'SIGKILL') {
        if (++deliveries === 1) table.push(hidden);
        if (deliveries === 3) hidden.linger = false;
      }
      if (joiner === 'zombie' && name === 'SIGKILL' && !table.some(row => row.pid === 416)) {
        table.push({ pid: 416, group: 413, state: 'S', linger: true });
      }
      if (flicker && !refusedOnce && target === 414 && name === 0 && signals.some(([, signal]) => signal === 'SIGKILL')) {
        refusedOnce = true;
        const member = table.find(row => row.pid === target);
        member.denied = true;
        try {
          return source.signal(target, name);
        } finally {
          member.denied = false;
          member.linger = false;
        }
      }
      const answer = source.signal(target, name);
      if (joiner === 'zombie' && name === 'SIGKILL') table.find(row => row.pid === 416).state = 'Z';
      return answer;
    },
    execFile(tool, args, options, done) {
      if (cut === 'name' && args.includes('414') && args.at(-1) === 'ucomm=') {
        return stalled.host.execFile(tool, args, options, done);
      }
      if (unreadable && args.at(-1) !== 'pid=,stat=,lstart=') {
        polls++;
        return failures.execFile(tool, args, options, done);
      }
      if (signals.some(([, name]) => name === 'SIGKILL') && args.at(-1) === 'pid=,stat=') {
        polls++;
        if (cut === 'state' && polls === 1) return stalled.host.execFile(tool, args, options, done);
        if (failAt(polls)) return failures.execFile(tool, args, options, done);
      }
      return source.execFile(tool, args, options, done);
    },
  };
  const events = [];
  const emitter = { emit: (event, fields) => events.push([event, fields]) };
  const result = route === 'call'
    ? runCommand({ command: 'worker', args: [], cwd: '/', env: {}, timeout: 1000, host, emitter,
      ...(cut ? { readTimeout: cut === 'name' ? 1000 : 300 } : {}) })
    : killRecordedGroup({ group: 413, started: Date.UTC(2026, 9, 29, 12) / 1000, host, emitter });
  if (route === 'call') {
    exit(children[0], 0);
    if (!unreadable) close(children[0]);
  }
  return { other, table, signals, events, result, advance, polls: () => polls, interrupted: stalled?.killedReads, flickered: () => refusedOnce };
}

// proves R-STATE-19
test('Group cleanup distinguishes permission refusals from the kill bound', async t => {
  for (const route of ['call', 'start']) {
    for (const denied of [true, false]) {
      const outcome = denied ? 'refused twice' : 'still alive at the kill bound';
      await t.test(route + ' records only the member ' + outcome + ' as unended', async () => {
        const { other, table, signals, events, result, advance } = lingeringGroup(route, denied);
        let settled = false;
        const finished = result.then(value => { settled = true; return value; });
        await nextTurn();
        assert.deepEqual(table.map(row => row.pid), [414]);
        assert.equal(settled, false);
        // The initial kill has no state read. The first two waits are 1 and 2 ms.
        await advance(denied ? 1 : 9998);
        await nextTurn();
        assert.equal(settled, false);
        await advance(denied ? 3 : 10000);
        await nextTurn();
        assert.equal(settled, true);
        const value = await finished;
        if (route === 'call') assert.equal(value.exit, 0);
        const prefix = route === 'call' ? 'survivor' : 'recorded';
        const reason = denied ? 'EPERM' : "still alive 10000 ms after L0's first kill";
        assert.deepEqual(events, [
          [prefix + '.killed', { pid: other, name: 'worker', cmd: 'worker task' }],
          [prefix + '.unended', { pid: 414, name: 'tail', cmd: 'tail -f log', reason }],
        ]);
        assert.deepEqual(signals.filter(([, name]) => name !== 0), Array(3).fill([-413, 'SIGKILL']));
      });
    }
  }
});

// proves R-STATE-19
test('Directory cleanup resumes live members at the kill bound', async t => {
  for (const route of ['call', 'start']) {
    await t.test(route + ' resumes a directory process still alive at the kill bound and records why', async () => {
      const directory = '/dispatch';
      const paths = new Map([[directory, { dev: 6, ino: 23, directory: true, executable: true }]]);
      const table = [{ pid: 415, state: 'S', cwd: directory, name: 'tail', command: 'tail -f log', linger: true }];
      const { host, signals, children, exit, close, advance } = fakeHost({ table, paths, starts: [{ pid: 413 }] });
      const events = [];
      const emitter = { emit: (event, fields) => events.push([event, fields]) };
      const action = route === 'call'
        ? runCommand({ command: 'worker', args: [], cwd: directory, directory, env: {}, timeout: 1000, host, emitter })
        : killRecordedGroup({
          group: 413, settled: true, directory, identity: { device: '6', inode: '23' },
          unread: [{ kind: 'directory', directory, reason: 'previous listing failed' }], host, emitter,
        });
      if (route === 'call') {
        exit(children[0], 0);
        close(children[0]);
      }
      let settled = false;
      const finished = action.then(value => { settled = true; return value; });
      await nextTurn();
      const sent = () => signals.filter(([target, name]) => target === 415 && name !== 0);
      assert.deepEqual(sent(), [[415, 'SIGSTOP'], [415, 'SIGKILL']]);
      assert.equal(table[0].state, 'T');
      // The sweep relists after 1 ms. The ensuing wait for reaping starts at that instant.
      await advance(1);
      await nextTurn();
      await advance(9999);
      await nextTurn();
      assert.equal(settled, false);
      await advance(10001);
      await nextTurn();
      assert.equal(settled, true);
      await finished;
      assert.deepEqual(sent(), [[415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT']]);
      assert.equal(table[0].state, 'S');
      const event = route === 'call' ? 'survivor.unended' : 'recorded.unended';
      assert.deepEqual(events, [[event, {
        directory, pid: 415, name: 'tail', cmd: 'tail -f log', reason: "still alive 10000 ms after L0's kill",
      }]]);
    });
  }
});

async function directoryCleanup(route, member, reads = [], { denied = false, cutListing = false, cut, spendAfter, group = false } = {}) {
  const directory = '/dispatch';
  const paths = new Map([[directory, { dev: 6, ino: 23, directory: true, executable: true }]]);
  const table = [{ pid: 415, state: 'S', cwd: directory, command: 'tail -f log', ...member }];
  if (group) table.push({ pid: 413, group: 413, state: 'S', command: 'worker task', name: 'worker' });
  if (denied) {
    table.push({ pid: 416, state: 'S', cwd: directory, denied: true });
    reads = [{ stdout: reads[0].stdout + 'p416\nu501\nfcwd\nn/dispatch\n' }, ...reads.slice(1)];
  }
  const { host, signals, killedReads, children, exit, close, advance } = fakeHost({ table, paths, starts: [{ pid: 413 }], reads });
  const events = [];
  const listings = [];
  const listingBudgets = [];
  const readBudgets = [];
  const descriptions = [];
  let advanced;
  const requests = [];
  let killedAt;
  const observed = {
    ...host,
    clock: clockWith(host.clock, {
      now() {
        // Let cleanup timestamp delivery before spending the budget for the next read.
        if (spendAfter === 'kill' && signals.some(([pid, name]) => pid === 415 && name === 'SIGKILL')) {
          if (killedAt === undefined) killedAt = host.clock.now();
          else advanced ??= advance(killedAt + 5000);
        }
        return host.clock.now();
      },
    }),
    signal(pid, name) {
      const answer = host.signal(pid, name);
      if (spendAfter === 'probe' && pid === 415 && name === 0 && requests.length === reads.length) {
        advanced ??= advance(5000);
      }
      return answer;
    },
    uid() {
      // Building the first listing arguments consumes the rest of the read budget.
      if (cutListing) advanced ??= advance(5000);
      return host.uid();
    },
    execFile(tool, args, options, done) {
      if (tool === host.ps && args.includes('415')) descriptions.push(args.at(-1));
      return host.execFile(tool, args, options, done);
    },
    spawnSync(tool, args, options) {
      if (tool === host.lsof) {
        listings.push(args);
        listingBudgets.push(options.timeout);
      }
      if (tool === host.ps && args.includes('415')) descriptions.push(args.at(-1));
      readBudgets.push(options.timeout);
      requests.push(tool === host.lsof ? 'listing' : args.at(-1));
      // Exhaustion must fail the scripted trace even if cleanup would poll forever.
      if (spendAfter !== undefined && requests.length > reads.length) advanced = advance(host.clock.now() + 5000);
      const answer = host.spawnSync(tool, args, options);
      if (group === 'late' && requests.length === 1) advanced = advance(5000);
      if (requests.length === spendAfter) advanced = advance(host.clock.now() + 5000);
      return answer;
    },
  };
  // Exit cleanup remembers timed-out tools within a process. Each case has its own adapter.
  const url = new URL('../src/substrate/process.mjs', import.meta.url);
  url.searchParams.set('directory', JSON.stringify([route, member, reads, spendAfter]));
  const adapter = await import(url);
  const result = adapter.runCommand({
    command: 'worker', args: [], cwd: directory, directory, env: {}, timeout: 1000, host: observed,
    emitter: { emit: (event, fields) => events.push([event, fields]) },
    ...(cut ? { readTimeout: 300 } : {}),
  });
  const observations = () => ({
    groupSignals: signals.filter(([target]) => target === -413),
    readBudgets: [...readBudgets],
    events: [...events], requests: [...requests], listings: [...listings], listingBudgets: [...listingBudgets], descriptions: [...descriptions], signals: signals.filter(([target]) => target === 415),
    table: table.map(row => ({ ...row })),
  });
  let atExit;
  if (route === 'exit') {
    assert.equal(host.ending.emit('exit', 0), true);
    atExit = observations();
    // The async call still drains in this test process. End the fixture member only after
    // observing the synchronous cleanup so a second sweep cannot change the evidence.
    table.length = 0;
    if (cutListing || spendAfter) {
      await advanced;
      assert.equal(host.clock.now(), group === 'late' ? 10000 : 5000);
    }
  }
  exit(children[0], 0);
  close(children[0]);
  if (cut === 'before retry' || cut === 'plain failure') {
    await nextTurn();
    await advance(1);
    await nextTurn();
    // The first post-kill read failed. Wake the retry at either the
    // unread-table bound or the deadline for starting another read.
    assert.equal(descriptions.at(-1), 'pid=,stat=');
    await advance(cut === 'before retry' ? 10301 : 1001);
    await nextTurn();
    assert.deepEqual(killedReads, []);
  } else if (cut) {
    await nextTurn();
    // A complete kill pass relists after 1 ms. A prior live answer also
    // makes the wait poll once before reaching the stalled state read.
    const state = cut === 'answered' || cut === 'unanswered';
    const began = state ? 1 : 0;
    if (state) {
      await advance(1);
      await nextTurn();
      if (cut === 'answered') {
        await advance(2);
        await nextTurn();
      }
    }
    assert.equal(descriptions.at(-1), state ? 'pid=,stat=' : 'ucomm=');
    // Settlement has the 10000 ms kill budget plus the 300 ms read allowance.
    await advance(began + 10299);
    await nextTurn();
    assert.deepEqual(killedReads, []);
    await advance(began + 10300);
    await nextTurn();
    assert.deepEqual(killedReads, ['SIGKILL']);
  }
  await result;
  if (denied) {
    assert.deepEqual(signals.filter(([target]) => target === 416), [[416, 'SIGSTOP']]);
    assert.deepEqual(atExit.table.pop(), { pid: 416, state: 'S', cwd: directory, denied: true });
  }
  return atExit ?? observations();
}

// proves R-STATE-26
test('exit cleanup leaves an omitted directory process alone after an answered listing', async () => {
  const result = await directoryCleanup('exit', { name: 'tail' }, [{ stdout: 'p17\nu501\nfcwd\nn/other\n' }]);
  assert.deepEqual(result.listings, [['-w', '-n', '-P', '-a', '-d', 'cwd', '-u', '501', '-F', 'pun']]);
  assert.deepEqual(result.events, []);
  assert.deepEqual(result.signals, []);
  assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
});

// proves R-STATE-19
test('Directory cleanup records refused members without signalling a kill', async t => {
  for (const [route, name] of [['call', 'tail'], ['exit', 'tail'], ['exit', '   ']]) {
    const label = name.trim() ? 'named' : 'padding-only';
    await t.test(route + ' records the refused ' + label + ' directory process without a kill', async () => {
      const result = await directoryCleanup(route, { denied: true, name });
      assert.deepEqual(result.signals, [[415, 'SIGSTOP']]);
      assert.deepEqual(result.events, [['survivor.unended', {
        directory: '/dispatch', pid: 415, name: label === 'named' ? 'tail' : undefined, cmd: 'tail -f log', reason: 'EPERM',
      }]]);
      assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
    });
  }
});

const outsideListing = { stdout: 'p415\nu501\nfcwd\nn/dispatch\n' };
// proves R-STATE-19, R-STATE-26
test('An interrupted directory sweep releases only the members it holds', async t => {
  for (const [phase, answers] of [
    ['first listing', []],
    ['stopped state', [outsideListing]],
    ['repeated listing', [outsideListing, { stdout: '415 S\n' }]],
    ['per-pid listing', [outsideListing, { stdout: '415 T\n' }]],
  ]) {
    for (const [kind, refusal, census] of [
      ['fails', failedRead, failure],
      ['times out', { elapsed: 5000 }, 'the process-table read timed out after 5000 ms'],
    ]) {
      for (const denied of phase === 'first listing' ? [false] : [false, true]) {
        const suffix = denied ? ' alongside a refused process' : '';
        await t.test('exit cleanup records an unread directory and releases only held processes when the ' + phase + ' ' + kind + suffix, async () => {
          const result = await directoryCleanup('exit', { name: 'tail' }, [...answers, refusal], { denied });
          assert.deepEqual(result.events, [['directory.unread', { directory: '/dispatch', census }]]);
          const held = phase !== 'first listing';
          assert.deepEqual(result.signals, held ? [[415, 'SIGSTOP'], [415, 'SIGCONT']] : []);
          assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
          const perPid = phase === 'per-pid listing';
          assert.equal(result.listings.length, perPid || phase === 'repeated listing' ? 2 : 1);
          assert.equal(result.listings.at(-1).includes('-p'), perPid);
        });
      }
    }
  }
});

// proves R-STATE-9, R-STATE-26
test('exit cleanup records a directory kill after confirming the stopped member by pid', async () => {
  const result = await directoryCleanup('exit', { name: 'tail' });
  assert.deepEqual(result.events, [['survivor.killed', {
    directory: '/dispatch', pid: 415, name: 'tail', cmd: 'tail -f log',
  }]]);
  assert.deepEqual(result.signals, [[415, 'SIGSTOP'], [415, 'SIGKILL']]);
  assert.deepEqual(result.listings.map(args => args.includes('-p')), [false, true, false]);
  assert.deepEqual(result.table, []);
});

// The first pass identifies a stopped member but has no matching command. Ownership
// persists for the next pass. A failure there must not reuse the first name.
const stoppedMember = { stdout: '415 T\n' };
const owned = [outsideListing, stoppedMember, outsideListing, { stdout: 'old\n' }, { status: 1 }, stoppedMember];
// proves R-STATE-19, R-STATE-26
test('Exit cleanup rereads unended members after a failed second pass', async t => {
  for (const [phase, prefix] of [
    ['listing', []],
    ['state', [outsideListing]],
    ['per-pid listing', [outsideListing, stoppedMember]],
  ]) {
    for (const [kind, read, census] of [
      ['fails', failedRead, failure],
      ['times out', { elapsed: 5000 }, 'the process-table read timed out after 5000 ms'],
    ]) {
      for (const denied of [false, true]) {
        const suffix = denied ? ' alongside a refused process' : '';
        await t.test('exit cleanup rereads an unended directory member when its next ' + phase + ' ' + kind + suffix, async () => {
          const result = await directoryCleanup('exit', { name: 'tail', linger: true }, [
            ...owned, ...prefix, read, { stdout: 'fresh\n' }, { stdout: '415 fresh command\n' },
            stoppedMember, { elapsed: 5000 },
          ], { denied });
          assert.deepEqual(result.events, [
            ['directory.unread', { directory: '/dispatch', census }],
            ['survivor.unended', {
              directory: '/dispatch', pid: 415, name: 'fresh', cmd: 'fresh command',
              reason: "still alive when L0's read bound ran out after its kill",
            }],
          ]);
          assert.deepEqual(result.signals.filter(([, name]) => name !== 0), [
            [415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT'],
          ]);
          assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
        });
      }
    }
  }
});

const returnedName = { stdout: 'tail\n' };
const cutRead = { elapsed: 5000 };
// proves R-STATE-19, R-STATE-26
test('Exit cleanup restricts identity to confirmed directory fields', async t => {
  for (const [answer, reads, identity] of [
    ['missing command', [returnedName, { status: 1 }], { name: 'tail', cmd: undefined }],
    ['empty name', [{ stdout: '\n' }, { stdout: '415 tail -f log\n' }], { name: undefined, cmd: 'tail -f log' }],
    ['failed name', [failedRead], {}],
    ['timed-out name', [cutRead], {}],
    ['failed command', [returnedName, failedRead], {}],
    ['timed-out command', [returnedName, cutRead], {}],
  ]) {
    await t.test('exit cleanup records only confirmed identity for a refused directory process with a ' + answer, async () => {
      const result = await directoryCleanup('exit', { denied: true }, [outsideListing, ...reads]);
      assert.deepEqual(result.descriptions, reads.length === 1 ? ['ucomm='] : ['ucomm=', 'pid=,command=']);
      assert.deepEqual(result.signals, [[415, 'SIGSTOP']]);
      assert.deepEqual(result.events, [['survivor.unended', {
        directory: '/dispatch', pid: 415, reason: 'EPERM', ...identity,
      }]]);
    });
  }
});

const liveMember = { stdout: '415 S\n' };
const zombieMember = { stdout: '415 Z\n' };
const absent = { stdout: '' };
const returnedCommand = { stdout: '415 tail -f log\n' };
const omittedAfterStop = [outsideListing, stoppedMember, absent, returnedName, returnedCommand, liveMember, absent];
// proves R-STATE-26
test('Directory cleanup resumes members it no longer owns', async t => {
  for (const [answer, reads, retry, selectors] of [
    ['a full listing omits a held member', [outsideListing, liveMember, absent], false, [false, false]],
    ['a per-pid listing omits a zombie', [
      outsideListing, zombieMember, absent, returnedName, returnedCommand, liveMember, absent,
    ], false, [false, true, false]],
    ['a live member loses ownership', [
      ...owned, outsideListing, liveMember, ...omittedAfterStop,
    ], true, [false, true, false, false, true, false]],
    ['a zombie becomes live before the final check', [
      ...owned, outsideListing, zombieMember, absent, returnedName, returnedCommand, liveMember, ...omittedAfterStop,
    ], true, [false, true, false, true, false, true, false]],
  ]) {
    await t.test('exit cleanup resumes without recording a kill when ' + answer, async () => {
      const result = await directoryCleanup('exit', { name: 'tail' }, reads);
      assert.deepEqual(result.listings.map(args => args.includes('-p')), selectors);
      assert.deepEqual(result.signals, [
        [415, 'SIGSTOP'], ...(retry ? [[415, 'SIGSTOP']] : []), [415, 'SIGCONT'],
      ]);
      assert.deepEqual(result.events, []);
      assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
    });
  }
});

// proves R-STATE-19, R-STATE-26
test('exit cleanup retains an owned member omitted from a full listing but confirmed by pid', async () => {
  const result = await directoryCleanup('exit', { name: 'tail', linger: true }, [
    ...owned, absent, stoppedMember, outsideListing, returnedName, returnedCommand, stoppedMember,
    stoppedMember, absent, stoppedMember, cutRead,
  ]);
  assert.deepEqual(result.listings.map(args => args.includes('-p')), [false, true, false, true, false]);
  assert.deepEqual(result.signals.filter(([, name]) => name !== 0), [
    [415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT'],
  ]);
  assert.deepEqual(result.events, [['survivor.unended', {
    directory: '/dispatch', pid: 415, name: 'tail', cmd: 'tail -f log',
    reason: "still alive when L0's read bound ran out after its kill",
  }]]);
  assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
});

// The native G3 caller exhausts the census budget after the last returned column,
// before spawning the next read. Each completed unseen round omits the group at C5.
// proves R-STATE-9, R-STATE-26
test('Exit cleanup retains complete rounds across partial census cuts', async t => {
  for (const accepted of [false, true]) {
    for (const [phase, length] of [['C2', 1], ['C3 first', 2], ['C3 later', 3], ['C4', 5], ['C5', 6]]) {
      const outcome = accepted ? 'keeps the last complete identities' : 'records only an unnamed group';
      await t.test('exit census cut before ' + phase + ' after an empty final column ' + outcome, async () => {
        const members = [
          { pid: 413, name: 'worker', cmd: 'worker task' },
          { pid: 414, name: 'tail', cmd: 'tail -f log' },
          { pid: 415, name: 'reader', cmd: 'reader file' },
        ];
        const table = members.map(({ pid }) => ({ pid, group: 413, state: 'S' }));
        const states = { stdout: '413 S\n414 S\n415 S\n' };
        const commands = { stdout: '413 worker task\n414 tail -f log\n415 reader file\n' };
        const round = [states, commands, { stdout: 'worker\n' }, { stdout: 'tail\n' }, { stdout: 'reader\n' }, commands, states];
        const prior = [{ stdout: '413 ?\n414 S\n415 S\n' }, ...round.slice(1)];
        const reads = [
          ...(accepted ? prior : []), ...round.slice(0, -1), { status: 1 }, ...round.slice(0, length),
        ];
        const { host, signals, advance } = fakeHost({ table, reads });
        const observed = [];
        let advanced;
        const result = containNow(413, { readTimeout: 1000, host: {
          ...host,
          spawnSync(tool, args, options) {
            if (args[0] === '-ww' || args[0] === '-p') observed.push(args);
            const answer = host.spawnSync(tool, args, options);
            if (observed.length === reads.length) advanced ??= advance(1000);
            return answer;
          },
        } });
        await advanced;
        assert.equal(host.clock.now(), 1000);
        const state = ['-ww', '-g', '413', '-o', 'pid=,stat='];
        const command = ['-ww', '-g', '413', '-o', 'pid=,command='];
        const names = ['413', '414', '415'].map(pid => ['-p', pid, '-o', 'ucomm=']);
        const complete = [state, command, ...names, command, state];
        assert.deepEqual(observed, [...(accepted ? complete : []), ...complete, ...complete.slice(0, length)]);
        assert.deepEqual(signals.filter(([, signal]) => signal !== 0), [[-413, 'SIGKILL']]);
        assert.deepEqual(table, []);
        assert.deepEqual(result.kills, accepted
          ? members.map(member => ['survivor.killed', member])
          : [['group.killed', { group: 413, census: empty + 'the reads of the process table did not finish within 1000 ms' }]]);
      });
    }
  }
});

// proves R-STATE-26
test('exit cleanup records an unread directory without starting a listing at its deadline', async () => {
  const result = await directoryCleanup('exit', { name: 'tail' }, [], { cutListing: true });
  assert.deepEqual(result.listings, []);
  assert.deepEqual(result.signals, []);
  assert.deepEqual(result.events, [['directory.unread', {
    directory: '/dispatch', census: 'the reads of the process table did not finish within 5000 ms',
  }]]);
  assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
});

// The process table can omit a reachable PID in every column (N0), reveal an
// incomplete identity (U, C, A), or retain an earlier complete one (B).
// proves R-STATE-12, R-STATE-26
test('Group cleanup accounts for partial sightings and later zombies', async t => {
  for (const route of ['call', 'exit']) {
    for (const cell of ['U1', 'U2', 'C1', 'C2', 'A0', 'B0', 'B1', 'N0', 'X0']) {
      for (const after of ['C1', 'C2', 'A0'].includes(cell) ? ['absent', 'zombie'] : [cell === 'B1' ? 'zombie' : 'absent']) {
        await t.test(route + ' accounts for the ' + cell + ' sighting with the member ' + after + ' after cleanup', async () => {
          const reads = exitReads(cell, 'answered');
          if (route === 'exit') reads.push({ stdout: '413 S 0\n414 S 0\n' });
          const table = [413, 414, 415].map(pid => ({ pid, group: 413, state: 'S', linger: pid === 415 && after === 'zombie' }));
          const paths = new Map([['/', { dev: 1, ino: 2, directory: true, executable: true }]]);
          const { host, signals, children, exit, close, advance } = fakeHost({ table, paths, reads, starts: [{ pid: 413 }] });
          const observed = {
            ...host,
            signal(target, name) {
              const result = host.signal(target, name);
              if (name === 'SIGKILL' && after === 'zombie') table.find(row => row.pid === 415).state = 'Z';
              return result;
            },
          };
          const events = [];
          if (route === 'exit') {
            let index = 0;
            const cleanupHost = {
              ...observed,
              spawnSync(tool, args, options) {
                const answer = host.spawnSync(tool, args, options);
                if (reads[index++]?.reap) table.pop();
                return answer;
              },
            };
            events.push(...containNow(413, { host: cleanupHost, readTimeout: 1000 }).kills);
          } else {
            const result = runCommand({
              command: 'worker', args: [], cwd: '/', env: {}, timeout: 1000, host: observed,
              emitter: { emit: (event, fields) => events.push([event, fields]) },
            });
            exit(children[0], 0);
            close(children[0]);
            await nextTurn();
            if (cell === 'X0') table.pop();
            // Allow the disagreeing census and post-kill polls to take their next turn.
            for (const at of after === 'zombie' ? [1, 2, 3, 1003] : [1, 2, 3]) {
              await advance(at);
              await nextTurn();
            }
            assert.equal((await result).exit, 0);
          }
          const known = ['B0', 'B1'].includes(cell);
          const unnamed = !known && !['N0', 'X0'].includes(cell);
          // B1 identifies the member early, omits it at confirmation, then shows it again as a zombie.
          const reappeared = 'a read after the kill found a process in the group, alive or exited, that the read just before the kill had not listed: the kill of the group was sent while it may have been a member, though it may have exited on its own';
          const census = 'a pre-kill read showed a member whose complete name and command line were unavailable, so the group kill may have ended it';
          assert.deepEqual(events, [
            ...(known ? [413, 414, 415] : [413, 414]).map(pid => ['survivor.killed', { pid, name: 'tail', cmd: 'tail -f log' }]),
            ...(cell === 'B1' ? [['group.killed', { group: 413, census: reappeared }]] : []),
            ...(unnamed ? [['group.killed', { group: 413, census }]] : []),
          ]);
          assert.ok(signals.some(([pid, name]) => pid === -413 && name === 'SIGKILL'));
          assert.deepEqual(table.map(row => [row.pid, row.state]), after === 'zombie' ? [[415, 'Z']] : []);
        });
      }
    }
  }
});

// K1. Deny delivery to the whole group only on its first kill. A later
// read can now expose the member missing from the last pre-kill listing.
// proves R-STATE-12, R-STATE-19, R-STATE-26
test('Exit cleanup retries refused kills after answered confirmations', async t => {
  for (const cell of Object.keys(sightings)) {
    await t.test('exit retries a refused group kill after an answered ' + cell + ' census', () => {
      const reads = exitReads(cell, 'answered');
      if (['B0', 'B1', 'X0'].includes(cell)) reads.push({ stdout: '413 S 0\n414 S 0\n' });
      const table = [413, 414, 415].map(pid => ({
        pid, group: 413, state: 'S', name: 'tail', command: 'tail -f log',
        linger: pid === 415 && ['A0 zombie', 'B1'].includes(cell),
      }));
      const { host, signals } = fakeHost({ table, reads });
      let index = 0;
      const outcomes = [];
      const result = containNow(413, { readTimeout: 1000, host: {
        ...host,
        spawnSync(tool, args, options) {
          const answer = host.spawnSync(tool, args, options);
          if (reads[index++]?.reap) table.pop();
          return answer;
        },
        signal(target, name) {
          if (name !== 'SIGKILL') return host.signal(target, name);
          if (!outcomes.length) for (const row of table) row.denyGroup = true;
          try {
            const sent = host.signal(target, name);
            outcomes.push(sent);
            for (const row of table) if (row.linger) row.state = 'Z';
            return sent;
          } catch (error) {
            outcomes.push(error.code);
            throw error;
          } finally {
            for (const row of table) row.denyGroup = false;
          }
        },
      } });
      assert.deepEqual(outcomes, ['EPERM', true]);
      assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL'], [-413, 'SIGKILL']]);
      assert.deepEqual(result.kills.filter(([kind]) => kind === 'group.killed').map(([, fields]) => fields.group),
        cell === 'X0' ? [] : [413]);
      assert.deepEqual(table.map(row => [row.pid, row.state]), ['A0 zombie', 'B1'].includes(cell) ? [[415, 'Z']] : []);
    });
  }
});

// proves R-STATE-19
test('call discards partial name output at the read deadline for a refused directory process', async () => {
  const result = await directoryCleanup('call', { denied: true }, [
    outsideListing, { args: ['-p', '415', '-o', 'ucomm='], stdout: 'cut', stalled: true },
  ], { cut: 'refused' });
  assert.deepEqual(result.signals, [[415, 'SIGSTOP']]);
  assert.deepEqual(result.events, [['survivor.unended', { directory: '/dispatch', pid: 415, reason: 'EPERM' }]]);
  assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
});

// proves R-STATE-19
test('Directory cleanup distinguishes answered waits from unread processes', async t => {
  for (const cut of ['answered', 'unanswered']) {
    await t.test('call records the ' + cut + ' directory wait when the state read is cut', async () => {
      const result = await directoryCleanup('call', { linger: true }, [
        outsideListing, stoppedMember, outsideListing, returnedName, returnedCommand, stoppedMember,
        outsideListing, ...(cut === 'answered' ? [stoppedMember] : []), { stalled: true, stdout: '415 Z' },
      ], { cut });
      const reason = cut === 'answered' ? "still alive when L0's read bound ran out after its kill"
        : 'not shown to have ended: the process table could not be read';
      assert.deepEqual(result.events, [['survivor.unended', {
        pid: 415, directory: '/dispatch', name: 'tail', cmd: 'tail -f log', reason,
      }]]);
      assert.deepEqual(result.signals.filter(([, name]) => name !== 0), [
        [415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT'],
      ]);
      assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
    });
  }
});

// proves R-STATE-19
test('call discards a cut name for an unnamed directory member after its kill', async () => {
  const result = await directoryCleanup('call', { linger: true }, [
    outsideListing, stoppedMember, outsideListing, failedRead, { stalled: true, stdout: 'cut' },
  ], { cut: 'unnamed' });
  assert.deepEqual(result.events, [
    ['directory.unread', { directory: '/dispatch', census: failure }],
    ['survivor.unended', { pid: 415, directory: '/dispatch', reason: 'not shown to have ended: the process table could not be read' }],
  ]);
  assert.deepEqual(result.signals.filter(([, name]) => name !== 0), [
    [415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT'],
  ]);
  assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
});

// K1 cutoff precedes the first answer, so no sighting-specific column is available.
// proves R-STATE-19, R-STATE-26
test('exit retains the initial census timeout when the first group kill is refused', async () => {
  const adapter = await import('../src/substrate/process.mjs?k1-cutoff');
  const table = [413, 414, 415].map(pid => ({ pid, group: 413, state: 'S' }));
  const { host, signals } = fakeHost({ table, reads: [{ elapsed: 1000 }] });
  const operations = [];
  const result = adapter.containNow(413, { readTimeout: 1000, host: {
    ...host,
    spawnSync(tool, args, options) {
      operations.push([tool, args, options.timeout, options.killSignal]);
      return host.spawnSync(tool, args, options);
    },
    signal(target, name) {
      if (name === 'SIGKILL') for (const row of table) row.denyGroup = true;
      try {
        return host.signal(target, name);
      } catch (error) {
        if (name === 'SIGKILL') operations.push([target, name, error.code]);
        throw error;
      } finally {
        for (const row of table) row.denyGroup = false;
      }
    },
  } });
  assert.deepEqual(operations, [
    [host.ps, ['-ww', '-g', '413', '-o', 'pid=,stat='], 1000, 'SIGKILL'],
    [-413, 'SIGKILL', 'EPERM'],
  ]);
  assert.deepEqual(signals, [[-413, 0], [-413, 'SIGKILL'], [-413, 0]]);
  assert.deepEqual(result.kills, [['group.killed', { group: 413, census: timeout }]]);
  assert.equal(host.clock.now(), 1000);
  assert.deepEqual(table.map(row => row.pid), [413, 414, 415]);
});

// One optional state read immediately follows the kill. The full listing
// can then spend the remaining budget before the wait begins.
const namedPass = [outsideListing, stoppedMember, outsideListing, returnedName, returnedCommand, stoppedMember];
const stillLive = "still alive when L0's read bound ran out after its kill";
const notShown = 'not shown to have ended: the process table could not be read';
const atBound = "still alive 5000 ms after L0's kill";
const unreadAtBound = "not shown to have ended 1000 ms after L0's kill: the process table could not be read";
const lateRead = 'the reads of the process table did not finish within 5000 ms';
// proves R-STATE-19, R-STATE-26
test('Exit cleanup respects state and listing evidence after a directory kill', async t => {
  for (const [label, after, spend, reason, census] of [
    ['failed state then spent listing', [failedRead, absent], true, notShown],
    ['failed state then terminal live', [failedRead, absent, stoppedMember], true, atBound],
    ['failed state then timeout', [failedRead, absent, cutRead], false, notShown],
    ['listed then zombie', [stoppedMember, outsideListing, zombieMember]],
    ['failed listing then zombie', [stoppedMember, failedRead, zombieMember], false, undefined, failure],
    ['failed state then zombie', [failedRead, absent, zombieMember]],
    ['failed state then gone', [failedRead, absent, absent]],
    ['failed state then live and cut', [failedRead, absent, stoppedMember], 'probe', stillLive],
    ['failed state then live failure and cut', [failedRead, absent, stoppedMember, failedRead], 'probe', stillLive],
    ['failed state then live failure and timeout', [failedRead, absent, stoppedMember, failedRead, cutRead], false, stillLive],
    ['failed state then failure and cut', [failedRead, absent, failedRead], 'probe', notShown],
    ['failed state then failure and timeout', [failedRead, absent, failedRead, cutRead], false, notShown],
    ['live then zombie', [stoppedMember, absent, zombieMember]],
    ['live then failed state then zombie', [{ stdout: '415 S\n' }, outsideListing, failedRead, zombieMember]],
    ['live then gone', [stoppedMember, absent, absent]],
    ['live then terminal live', [stoppedMember, absent, stoppedMember], true, atBound],
    ['live then spent listing', [stoppedMember, absent], true, stillLive],
    ['live then timeout', [stoppedMember, absent, cutRead], false, stillLive],
    ['live then failed listing and live', [stoppedMember, failedRead, stoppedMember, cutRead], false, stillLive, failure],
    ['live then cut before listing', [stoppedMember], true, stillLive, lateRead],
    ['live then timed-out listing', [stoppedMember, cutRead], false, stillLive, 'the process-table read timed out after 5000 ms'],
    ['first state timed out', [cutRead], false, notShown, lateRead],
    ['cut before first state', [], 'kill', notShown, lateRead],
    ['live then terminal failure', [stoppedMember, absent, failedRead], true, unreadAtBound],
    ['two live then terminal failure', [stoppedMember, absent, stoppedMember, failedRead], true, unreadAtBound],
    ['two live then cut', [stoppedMember, absent, stoppedMember], 'probe', stillLive],
    ['live failure live then cut', [stoppedMember, absent, failedRead, stoppedMember], 'probe', stillLive],
    ['live failure live then timeout', [stoppedMember, absent, failedRead, stoppedMember, cutRead], false, stillLive],
    ['live failure then terminal live', [stoppedMember, absent, failedRead, stoppedMember], true, atBound],
    ['live failure live then terminal failure', [stoppedMember, absent, failedRead, stoppedMember, failedRead], true, unreadAtBound],
    ['live failure live failure then cut', [stoppedMember, absent, failedRead, stoppedMember, failedRead], 'probe', stillLive],
    ['live failure live failure then timeout', [stoppedMember, absent, failedRead, stoppedMember, failedRead, cutRead], false, stillLive],
    ['failed state then live then terminal failure', [failedRead, absent, stoppedMember, failedRead], true, unreadAtBound],
    ['failed state then terminal failure', [failedRead, absent, failedRead], true, unreadAtBound],
    ['first state zombie', [zombieMember, absent]],
    ['first state gone', [absent, absent]],
    ['failed state then failed retry and cut', [failedRead, absent, failedRead, failedRead], 'probe', notShown],
    ['live then failed retry and cut', [stoppedMember, absent, failedRead, failedRead], 'probe', stillLive],
  ]) {
    await t.test('exit directory wait with ' + label, async () => {
      const reads = [...namedPass, ...after];
      const result = await directoryCleanup('exit', { linger: true }, reads, {
        spendAfter: spend === true ? reads.length : spend,
      });
      assert.deepEqual(result.requests.slice(namedPass.length), after.map((_, i) => i === 1 ? 'listing' : 'pid=,stat='));
      const member = { directory: '/dispatch', pid: 415, name: 'tail', cmd: 'tail -f log' };
      assert.deepEqual(result.events, [
        ...(reason ? [] : [['survivor.killed', member]]),
        ...(census ? [['directory.unread', { directory: '/dispatch', census }]] : []),
        ...(reason ? [['survivor.unended', { ...member, reason }]] : []),
      ]);
      assert.deepEqual(result.signals.filter(([, name]) => name !== 0), [
        [415, 'SIGSTOP'], [415, 'SIGKILL'], ...(reason ? [[415, 'SIGCONT']] : []),
      ]);
    });
  }
});

// proves R-STATE-19, R-STATE-26
test('Group cleanup distinguishes failed reads from confirmed death', async t => {
  for (const route of ['call', 'start']) {
    for (const [observation, denied] of [
      ['none', false], ['none', true], ['live', false], ['live', true], ['zombie', false], ['later zombie', false],
    ]) {
      await t.test(route + ' handles failed group reads after kill with ' + observation + (denied ? ' and EPERM' : ''), async () => {
        const zombie = observation.endsWith('zombie');
        const failAt = poll => observation === 'none' || (observation === 'later zombie' ? poll === 1 : poll > 1);
        const { other, table, signals, events, result, advance, polls } = lingeringGroup(route, denied, { failAt });
        await nextTurn();
        assert.deepEqual(table.map(row => row.pid), [414]);
        if (zombie) table[0].state = 'Z';
        const times = observation === 'live' ? [1, 3, 1003] : [1, 1001];
        for (const at of times) {
          assert.deepEqual(events, []);
          await advance(at);
          await nextTurn();
        }
        assert.equal(polls(), times.length);
        assert.deepEqual(signals.filter(([, name]) => name !== 0), Array(times.length + 1).fill([-413, 'SIGKILL']));
        const value = await result;
        if (route === 'call') assert.equal(value.exit, 0);
        const prefix = route === 'call' ? 'survivor' : 'recorded';
        const member = { pid: 414, name: 'tail', cmd: 'tail -f log' };
        const why = observation === 'live'
          ? 'the last read of the group that answered after its kill showed it alive, and later reads failed: '
          : 'signal 0 still reaches it, alive or a zombie, and the reads of the group after its kill failed: ';
        const reason = denied ? 'EPERM' : 'not shown to have ended: ' + why + failure;
        assert.deepEqual(events.filter(([, fields]) => fields.pid === other), [
          [prefix + '.killed', { pid: other, name: 'worker', cmd: 'worker task' }],
        ]);
        assert.deepEqual(events.filter(([, fields]) => fields.pid === 414), [
          zombie ? [prefix + '.killed', member] : [prefix + '.unended', { ...member, reason }],
        ]);
        assert.deepEqual(events.filter(([kind]) => kind === 'group.killed'), [['group.killed', {
          group: 413, census: 'the reads of the group after its kill failed, so the kill of the group may have ended a process no read before it had listed: ' + failure,
        }]]);
        assert.equal(events.length, 3);
      });
    }
  }
});

// proves R-STATE-19, R-STATE-26
test('Group cleanup accounts for a previously unlisted zombie', async t => {
  for (const route of ['call', 'start']) {
    for (const failed of [true, false]) {
      await t.test(route + ' records a group with an unlisted zombie when post-kill reads ' + (failed ? 'fail' : 'answer'), async () => {
        const { other, table, signals, events, result, advance, polls } = lingeringGroup(route, false, { failAt: () => failed, joiner: 'zombie' });
        await nextTurn();
        assert.deepEqual(table, [{ pid: 416, group: 413, state: 'Z', linger: true }]);
        for (const at of [1, 1001]) {
          await advance(at);
          await nextTurn();
        }
        assert.equal(polls(), 2);
        assert.deepEqual(signals.filter(([, name]) => name !== 0), Array(3).fill([-413, 'SIGKILL']));
        await result;
        const kind = route === 'call' ? 'survivor.killed' : 'recorded.killed';
        assert.deepEqual(events.filter(([, fields]) => fields.pid !== undefined).map(([event, fields]) => [event, fields.pid]),
          [[kind, other], [kind, 414]]);
        const groups = events.filter(([event]) => event === 'group.killed');
        assert.equal(groups.length, 1);
        assert.equal(groups[0][1].group, 413);
        assert.match(groups[0][1].census, failed ? /after its kill failed.*forced failure/ : /after the kill.*had not listed/);
      });
    }
  }
});

// The newcomer joins during delivery, after both confirmation reads.
// Only an answered post-kill state read can establish its presence.
// proves R-STATE-12, R-STATE-19, R-STATE-26
test('Exit cleanup accounts for members that join during signal delivery', async t => {
  for (const state of ['zombie', 'unreadable', 'reaped', 'named', 'unnamed']) {
    await t.test('exit cleanup encounters a ' + state + ' member first present at group kill', async () => {
      const adapter = await import('../src/substrate/process.mjs?newcomer=' + state);
      const table = [{ pid: 413, group: 413, state: 'S', name: 'worker', command: 'worker task' }];
      const { host, signals, advance } = fakeHost({ table });
      const newcomer = { pid: 414, group: 413, state: 'S', linger: true, name: 'tail', command: 'tail -f log' };
      const stalled = fakeHost({ reads: [{ elapsed: 1000 }] }).host;
      const missing = fakeHost({ reads: [failedRead] }).host;
      const observations = [];
      let kills = 0;
      let spent;
      const result = adapter.containNow(413, { readTimeout: 1000, host: {
        ...host,
        signal(pid, name) {
          if (name !== 'SIGKILL') return host.signal(pid, name);
          if (++kills === 1) table.push(newcomer);
          if (kills === 2 && state === 'reaped') newcomer.linger = false;
          const answer = host.signal(pid, name);
          if (state === 'zombie' || state === 'unreadable') newcomer.state = 'Z';
          return answer;
        },
        spawnSync(tool, args, options) {
          if (!kills) return host.spawnSync(tool, args, options);
          observations.push(args.at(-1));
          if (state === 'unreadable' || kills >= 2) {
            spent = advance(1000);
            return stalled.spawnSync(tool, args, options);
          }
          if (state === 'unnamed' && args.at(-1) === 'ucomm=') return missing.spawnSync(tool, args, options);
          return host.spawnSync(tool, args, options);
        },
      } });
      await spent;
      const alive = ['named', 'unnamed'].includes(state);
      const expected = ['pid=,stat=,xstat='];
      if (alive || state === 'reaped') expected.push('ucomm=');
      if (state === 'named' || state === 'reaped') expected.push('pid=,command=');
      if (alive) expected.push('pid=,stat=,xstat=');
      assert.deepEqual(observations, expected);
      assert.deepEqual(signals.filter(([, name]) => name !== 0), Array(alive || state === 'reaped' ? 2 : 1).fill([-413, 'SIGKILL']));
      const groups = result.kills.filter(([kind]) => kind === 'group.killed');
      assert.equal(groups.length, 1);
      assert.equal(groups[0][1].group, 413);
      assert.match(groups[0][1].census, state === 'unreadable' || alive ? /after its kill failed/ : /after the kill found/);
      const identity = state === 'named' ? { name: 'tail', cmd: 'tail -f log' } : {};
      assert.deepEqual(result.kills.filter(([, fields]) => fields.pid !== undefined), [
        ['survivor.killed', { pid: 413, name: 'worker', cmd: 'worker task' }],
        ...(alive ? [['survivor.unended', { pid: 414, ...identity, reason: "still alive when the exit cleanup's read bound of 1000 ms ran out" }]] : []),
      ]);
    });
  }
});

// proves R-STATE-9, R-STATE-19, R-STATE-26
test('exit distinguishes a failed census tool from a timed-out one before a refused directory description', async t => {
  const states = { stdout: '413 S\n' };
  const command = { stdout: '413 worker task\n' };
  for (const [step, prefix, columns] of [
    ['state', [], ['pid=,stat=']],
    ['command', [states], ['pid=,stat=', 'pid=,command=']],
    ['name', [states, command], ['pid=,stat=', 'pid=,command=', 'ucomm=']],
  ]) {
    for (const expired of [true, false]) {
      await t.test('group ' + step + (expired ? ' times out' : ' fails') + ' before directory cleanup', async () => {
        const reads = [...prefix, expired ? cutRead : failedRead, outsideListing];
        const result = await directoryCleanup('exit', { denied: true, name: 'tail' }, reads, { group: true });
        assert.deepEqual(result.groupSignals, [[-413, 0], [-413, 'SIGKILL'], [-413, 0]]);
        assert.deepEqual(result.requests, [...columns, 'listing', ...(expired ? [] : ['ucomm=', 'pid=,command='])]);
        assert.deepEqual(result.signals, [[415, 'SIGSTOP']]);
        const identity = expired ? {} : { name: 'tail', cmd: 'tail -f log' };
        assert.deepEqual(result.events, [
          ['group.killed', { group: 413, census: expired ? 'the process-table read timed out after 5000 ms' : failure }],
          ['survivor.unended', { directory: '/dispatch', pid: 415, reason: 'EPERM', ...identity }],
        ]);
        assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
      });
    }
  }
});

// The native listing control injects stderr and a code-less error separately
// on a completed first listing. Neither answer permits a stop.
// proves R-STATE-19, R-STATE-26
test('exit cleanup refuses a complete directory listing accompanied by a failure', async t => {
  for (const error of [undefined, new Error('listing refused')]) {
    await t.test(error ? 'error without a code' : 'standard error on a successful exit', async () => {
      const answer = error
        ? { raw: { status: 0, signal: null, ...outsideListing, stderr: '', error } }
        : { ...outsideListing, stderr: 'listing warning\n' };
      const result = await directoryCleanup('exit', { name: 'tail' }, [answer]);
      assert.deepEqual(result.requests, ['listing']);
      assert.deepEqual(result.signals, []);
      assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
      assert.deepEqual(result.events, [['directory.unread', {
        directory: '/dispatch', census: error ? 'listing refused' : 'the process-table read failed: listing warning',
      }]]);
    });
  }
});

// proves R-STATE-19, R-STATE-9
test('exit cleanup ends the leader and leaves a named member alive only on refusal or timeout', async t => {
  for (const denied of [true, false]) {
    await t.test(denied ? 'member refuses both signals' : 'member survives the confirmation deadline', async () => {
      const adapter = await import('../src/substrate/process.mjs?member-bound=' + denied);
      const member = { pid: 414, group: 413, state: 'S', name: 'tail', command: 'tail -f log', denied, linger: true };
      const table = [{ pid: 413, group: 413, state: 'S', name: 'worker', command: 'worker task' }, member];
      const { host, signals, advance } = fakeHost({ table });
      const late = fakeHost({ reads: [{ elapsed: 1000 }] }).host;
      let polls = 0;
      let advanced;
      const result = adapter.containNow(413, { readTimeout: 1000, host: {
        ...host,
        spawnSync(tool, args, options) {
          if (args.at(-1) === 'pid=,stat=,xstat=' && signals.some(([, name]) => name === 'SIGKILL')) {
            if (++polls > (denied ? 2 : 1)) {
              advanced = advance(1000);
              return late.spawnSync(tool, args, options);
            }
          }
          return host.spawnSync(tool, args, options);
        },
      } });
      await advanced;
      assert.equal(polls, 2);
      assert.equal(host.clock.now(), denied ? 0 : 1000);
      assert.deepEqual(table, [member]);
      assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL'], [-413, 'SIGKILL']]);
      assert.deepEqual(result.kills.filter(([, fields]) => fields.pid !== undefined), [
        ['survivor.killed', { pid: 413, name: 'worker', cmd: 'worker task' }],
        ['survivor.unended', {
          pid: 414, name: 'tail', cmd: 'tail -f log',
          reason: denied ? 'EPERM' : "still alive when the exit cleanup's read bound of 1000 ms ran out",
        }],
      ]);
    });
  }
});

// proves R-STATE-9, R-STATE-26
test('exit cleanup accepts a listing after two seconds and spends only the remaining directory budget on confirmation', async () => {
  const result = await directoryCleanup('exit', { name: 'tail' }, [{ ...outsideListing, elapsed: 2000 }]);
  assert.deepEqual(result.listingBudgets.slice(0, 2), [5000, 3000]);
  assert.deepEqual(result.listings.map(args => args.includes('-p')), [false, true, false]);
  assert.deepEqual(result.signals, [[415, 'SIGSTOP'], [415, 'SIGKILL']]);
  assert.deepEqual(result.events, [['survivor.killed', {
    directory: '/dispatch', pid: 415, name: 'tail', cmd: 'tail -f log',
  }]]);
  assert.deepEqual(result.table, []);
});

// proves R-STATE-12, R-STATE-19
test('exit cleanup retains the first confirmation failure and all three identities without a later read', async t => {
  for (const [mode, why] of [
    ['late', 'the reads of the process table did not finish within 2000 ms'],
    ['failed', failure],
    ['stalled', 'the process-table read timed out after 2000 ms'],
  ]) {
    await t.test('first group confirmation is ' + mode, async () => {
      const adapter = await import('../src/substrate/process.mjs?first-confirmation=' + mode);
      const identities = ['leader', 'one', 'two'].map((name, i) => ({ pid: 413 + i, name, cmd: name + ' task' }));
      const table = identities.map(({ pid, name, cmd }) => ({ pid, group: 413, state: 'S', name, command: cmd }));
      const { host, signals, advance } = fakeHost({ table });
      const read = mode === 'failed' ? { ...failedRead, elapsed: 1001 } : { elapsed: 2000 };
      const confirmation = fakeHost({ reads: [read] }).host;
      let armed = false;
      let spent;
      const requests = [];
      const result = adapter.containNow(413, { readTimeout: 2000, host: {
        ...host,
        signal(pid, name) {
          if (armed && mode === 'late' && pid === -413 && name === 0) spent ??= advance(2000);
          return host.signal(pid, name);
        },
        spawnSync(tool, args, options) {
          if (args.at(-1) === 'pid=,stat=,xstat=') {
            requests.push(args);
            spent ??= advance(read.elapsed);
            return confirmation.spawnSync(tool, args, options);
          }
          if (args[0] === '-g' && args.at(-1) === 'pid=,stat=') armed = true;
          return host.spawnSync(tool, args, options);
        },
      } });
      await spent;
      assert.ok(armed);
      assert.deepEqual(requests, mode === 'late' ? [] : [['-g', '413', '-o', 'pid=,stat=,xstat=']]);
      assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL']]);
      assert.deepEqual(table, []);
      assert.deepEqual(result.kills.filter(([, fields]) => fields.pid !== undefined),
        identities.map(member => ['survivor.killed', member]));
      assert.deepEqual(result.kills.filter(([, fields]) => fields.pid === undefined), [['group.killed', {
        group: 413, census: 'the first read of the group before its kill failed, so the kill of the group may have ended a process no read before it had listed: ' + why,
      }]]);
    });
  }
});

// proves R-STATE-9, R-STATE-26
test('exit stops reading an empty group at its first probe after delivery', async () => {
  const adapter = await import('../src/substrate/process.mjs?empty-group');
  const table = [{ pid: 413, group: 413, name: 'worker', command: 'worker task', state: 'S' }];
  const { host, signals } = fakeHost({ table });
  const trace = [];
  const result = adapter.containNow(413, { readTimeout: 1000, host: {
    ...host,
    spawnSync(tool, args, options) {
      trace.push(args);
      return host.spawnSync(tool, args, options);
    },
    signal(pid, name) {
      if (name !== 0) trace.push([pid, name]);
      try {
        return host.signal(pid, name);
      } catch (error) {
        trace.push([pid, name, error.code]);
        throw error;
      }
    },
  } });
  const state = ['-ww', '-g', '413', '-o', 'pid=,stat='];
  const command = ['-ww', '-g', '413', '-o', 'pid=,command='];
  assert.deepEqual(trace, [
    state, command, ['-p', '413', '-o', 'ucomm='], command, state,
    ['-g', '413', '-o', 'pid=,stat='], ['-g', '413', '-o', 'pid=,stat=,xstat='],
    [-413, 'SIGKILL'], [-413, 0, 'ESRCH'],
  ]);
  assert.deepEqual(signals.filter(([, name]) => name !== 0), [[-413, 'SIGKILL']]);
  assert.deepEqual(table, []);
  assert.deepEqual(result.kills, [['survivor.killed', { pid: 413, name: 'worker', cmd: 'worker task' }]]);
});

// proves R-STATE-12, R-STATE-7, R-STATE-10
test('a previously unlisted live member survives two deliveries and ends on the third', async t => {
  for (const route of ['call', 'start']) {
    await t.test(route + ' records a live joiner as a group kill', async () => {
      const { other, table, signals, events, result, advance, polls } = lingeringGroup(route, false, { joiner: 'live' });
      await nextTurn();
      assert.deepEqual(table.map(row => row.pid), [414]);
      await advance(1);
      await nextTurn();
      assert.equal(polls(), 1);
      assert.deepEqual(table.map(row => row.state), ['S']);
      await advance(3);
      await nextTurn();
      assert.deepEqual(table, []);
      assert.deepEqual(signals.filter(([, name]) => name !== 0), Array(3).fill([-413, 'SIGKILL']));
      await result;
      const kind = route === 'call' ? 'survivor.killed' : 'recorded.killed';
      assert.deepEqual(events.map(([event, fields]) => [event, fields.pid]), [[kind, other], ['group.killed', undefined]]);
      assert.equal(events[1][1].group, 413);
      assert.match(events[1][1].census, /a read after the kill found/);
    });
  }
});

// proves R-STATE-19, R-STATE-9
test('exit starts a fresh directory budget after the group census stops', async t => {
  for (const group of ['failed', 'late']) {
    await t.test('exit names the outside member after a ' + group + ' group census', async () => {
      const first = group === 'failed' ? failedRead : { stdout: '413 S\n' };
      const reads = [first, ...namedPass, stoppedMember, absent, stoppedMember];
      const result = await directoryCleanup('exit', { linger: true }, reads, { group, spendAfter: reads.length });
      assert.deepEqual(result.requests.slice(0, 2), ['pid=,stat=', 'listing']);
      assert.equal(result.listingBudgets[0], 5000);
      assert.deepEqual(result.groupSignals, [[-413, 0], [-413, 'SIGKILL'], [-413, 0]]);
      assert.deepEqual(result.signals.filter(([, name]) => name !== 0),
        [[415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT']]);
      assert.deepEqual(result.events, [
        ['group.killed', { group: 413, census: group === 'failed' ? failure : lateRead }],
        ['survivor.unended', { directory: '/dispatch', pid: 415, name: 'tail', cmd: 'tail -f log', reason: atBound }],
      ]);
    });
  }
});

// proves R-STATE-19, R-STATE-12, R-STATE-10
test('an unreadable group still receives repeated kills and a call records its held output', async t => {
  for (const route of ['call', 'start']) {
    await t.test(route + ' retries when every census and state read fails', async () => {
      const { signals, events, result, advance, polls } = lingeringGroup(route, false, { unreadable: true });
      await nextTurn();
      for (const at of [1, 1001, 2001, 3001]) {
        await advance(at);
        await nextTurn();
      }
      assert.ok(polls() > 1);
      assert.ok(signals.filter(([target, name]) => target === -413 && name === 'SIGKILL').length > 1);
      const value = await result;
      if (route === 'call') assert.equal(value.exit, 0);
      assert.deepEqual(events.map(([event]) => event), route === 'call' ? ['group.killed', 'output.held'] : ['group.killed']);
      assert.equal(events[0][1].group, 413);
      assert.match(events[0][1].census, /forced failure/);
    });
  }
});

// proves R-STATE-19, R-STATE-9
test('exit retries when every census and state read fails', async () => {
  const adapter = await import('../src/substrate/process.mjs?all-failed');
  const table = [{ pid: 413, group: 413, state: 'S', linger: true }];
  const reads = Array.from({ length: 5 }, () => ({ ...failedRead, elapsed: 400 }));
  const { host, signals } = fakeHost({ table, reads });
  const result = adapter.containNow(413, { readTimeout: 2000, host });
  assert.ok(signals.filter(([target, name]) => target === -413 && name === 'SIGKILL').length > 1);
  assert.deepEqual(result.kills.map(([event]) => event), ['group.killed']);
  assert.equal(result.kills[0][1].group, 413);
  assert.match(result.kills[0][1].census, /forced failure/);
});

// The step receives the synchronous status before Node can reap the child.
// Feed ps the native hexadecimal wait status for SIGKILL only after delivery.
// proves R-STATE-9, R-STATE-15, R-STATE-19
test('exit hands the step only a confirmed leader status', async t => {
  for (const [mode, reason, expected = 137] of [
    ['returned', undefined, 3],
    ['terminated', undefined, 143],
    ['decoded', undefined, 3],
    ['zombie'],
    ['brief refusal'],
    ['refused', 'EPERM'],
    ['live', "still alive when the exit cleanup's read bound of 1000 ms ran out"],
    ['stalled', 'not shown to have ended: the process table could not be read after the kill'],
    ['refusal lifted', 'not shown to have ended: the process table could not be read after the kill'],
    ['omitted zombie', 'not shown to have ended: the process table could not be read after the kill'],
  ]) {
    await t.test('step observes the leader after ' + mode, async () => {
      const adapter = await import('../src/substrate/process.mjs?step=' + encodeURIComponent(mode));
      const leader = { pid: 413, group: 413, name: 'worker', command: 'worker task', state: 'S', linger: true };
      const table = [leader, ...[414, 415].map(pid => ({ pid, group: 413, name: 'tail', command: 'tail -f log', state: 'S' }))];
      const paths = new Map([['/', { directory: true, executable: true, dev: 1, ino: 2 }]]);
      const { host, children, exit, close, advance } = fakeHost({ table, paths, starts: [{ pid: 413 }] });
      const omitted = mode === 'omitted zombie';
      const interrupted = fakeHost({ reads: [omitted ? { status: 1 } : { elapsed: 1000 }] }).host;
      let kills = 0;
      let refusals = 0;
      let spent;
      const events = [];
      const endings = [];
      const result = adapter.runCommand({
        command: 'worker', args: [], cwd: '/', env: {}, timeout: 1000, readTimeout: 1000,
        emitter: { emit: (event, fields) => events.push([event, fields]) },
        onExit: (group, ending) => endings.push([group, ending]),
        host: {
          ...host,
          signal(pid, name) {
            if (name === 'SIGKILL') {
              kills++;
              if (omitted || ['zombie', 'decoded'].includes(mode) || (mode === 'brief refusal' && kills === 2)) {
                leader.state = 'Z';
                leader.xstat = mode === 'decoded' ? '300' : '9';
              }
            }
            const deny = pid === 413 && name === 0 && kills &&
              (mode === 'refused' || (kills === 1 && ['brief refusal', 'refusal lifted'].includes(mode)));
            if (deny) refusals++;
            leader.denied = Boolean(deny);
            return host.signal(pid, name);
          },
          spawnSync(tool, args, options) {
            if (kills && (omitted || mode === 'stalled' || mode === 'refusal lifted' || kills > 2 || (mode === 'live' && kills === 2))) {
              spent ??= advance(1000);
              return interrupted.spawnSync(tool, args, options);
            }
            return host.spawnSync(tool, args, options);
          },
        },
      });
      // The command can return before its descendants close the streams.
      const returned = mode === 'returned' || mode === 'terminated';
      if (returned) {
        table.shift();
        if (mode === 'returned') exit(children[0], 3);
        else exit(children[0], null, 'SIGTERM');
      }
      assert.equal(host.ending.emit('exit', 0), true);
      const remaining = table.map(row => row.pid);
      table.length = 0;
      if (!returned) exit(children[0], null, 'SIGKILL');
      close(children[0]);
      await spent;
      await result;
      assert.deepEqual(remaining, returned ? [] : [413]);
      assert.equal(refusals > 0, ['refused', 'brief refusal', 'refusal lifted'].includes(mode));
      assert.equal(endings.length, 1);
      assert.equal(endings[0][0], 413);
      const ending = endings[0][1];
      const records = events.filter(([, fields]) => fields.pid === 413);
      if (!reason) {
        assert.deepEqual(ending, { exit: expected });
        assert.deepEqual(events.filter(([event]) => event.endsWith('.unended')), []);
      } else {
        assert.equal('exit' in ending, false);
        assert.deepEqual(records.map(([event]) => event), ['survivor.unended']);
        assert.ok(records[0][1].reason.startsWith(reason), records[0][1].reason);
        assert.ok(ending.unread.includes(reason), ending.unread);
        if (omitted) assert.match(ending.unread, /did not list its leader/);
      }
    });
  }
});

// proves R-STATE-18, R-STATE-19
test('a failed directory state read permits a retry only within the read deadline', async t => {
  for (const cut of ['before retry', 'plain failure']) {
    await t.test('call resumes a directory member after ' + cut, async () => {
      const retry = cut === 'plain failure';
      const result = await directoryCleanup('call', { linger: true }, [
        ...namedPass, outsideListing, failedRead, ...(retry ? [failedRead] : []),
      ], { cut });
      assert.deepEqual(result.descriptions, [
        'pid=,stat=', 'ucomm=', 'pid=,command=', 'pid=,stat=', 'pid=,stat=', ...(retry ? ['pid=,stat='] : []),
      ]);
      assert.deepEqual(result.signals.filter(([, name]) => name !== 0), [
        [415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT'],
      ]);
      assert.deepEqual(result.table.map(row => [row.pid, row.state]), [[415, 'S']]);
      assert.deepEqual(result.events, [['survivor.unended', {
        directory: '/dispatch', pid: 415, name: 'tail', cmd: 'tail -f log', reason: retry ? unreadAtBound : notShown,
      }]]);
    });
  }
});

// proves R-STATE-19, R-STATE-9
test('the exit wait starts its budget at delivery even when the directory census times out', async t => {
  for (const phase of ['name', 'listing']) {
    await t.test('exit retains the live process identity after a timed-out ' + phase, async () => {
      const unnamed = phase === 'name';
      const reads = unnamed
        ? [outsideListing, stoppedMember, outsideListing, cutRead, returnedName, returnedCommand, stoppedMember, cutRead]
        : [{ ...outsideListing, elapsed: 2000 }, ...namedPass.slice(1), stoppedMember, cutRead, cutRead];
      const result = await directoryCleanup('exit', { linger: true }, reads);
      assert.deepEqual(result.requests.slice(3), unnamed
        ? ['ucomm=', 'ucomm=', 'pid=,command=', 'pid=,stat=', 'pid=,stat=']
        : ['ucomm=', 'pid=,command=', 'pid=,stat=', 'pid=,stat=', 'listing', 'pid=,stat=']);
      assert.deepEqual(result.readBudgets.slice(-2), unnamed ? [5000, 5000] : [3000, 2000]);
      assert.deepEqual(result.signals.filter(([, name]) => name !== 0),
        [[415, 'SIGSTOP'], [415, 'SIGKILL'], [415, 'SIGCONT']]);
      assert.deepEqual(result.events, [
        ['directory.unread', { directory: '/dispatch', census: 'the process-table read timed out after 5000 ms' }],
        ['survivor.unended', { directory: '/dispatch', pid: 415, name: 'tail', cmd: 'tail -f log', reason: stillLive }],
      ]);
    });
  }
});

// proves R-STATE-12, R-STATE-19
test('a call records a member as killed when signal zero refuses only once', async () => {
  const { result, events, table, signals, advance, flickered } = lingeringGroup('call', false, { flicker: true });
  await nextTurn();
  await advance(1);
  await nextTurn();
  assert.equal(flickered(), true);
  assert.deepEqual(table.map(row => row.pid), [414]);
  await advance(3);
  await nextTurn();
  assert.deepEqual(table, []);
  assert.equal((await result).exit, 0);
  assert.deepEqual(signals.filter(([, name]) => name !== 0), Array(3).fill([-413, 'SIGKILL']));
  assert.deepEqual(events.map(([event, fields]) => [event, fields.pid]), [
    ['survivor.killed', 415], ['survivor.killed', 414],
  ]);
});

// proves R-STATE-12, R-STATE-19
test('a call discards partial output after group delivery', async t => {
  for (const cut of ['name', 'state']) {
    await t.test('call cuts a held ' + cut + ' read after the group kill', async () => {
      const { result, events, table, advance, interrupted } = lingeringGroup('call', true, {
        joiner: cut === 'name' ? 'live' : undefined, cut,
      });
      await nextTurn();
      const times = cut === 'state' ? [1, 300, 301, 303, 307] : [1, 3, 1002, 1003];
      for (const at of times) {
        if (at === (cut === 'state' ? 301 : 1003)) assert.deepEqual(interrupted, []);
        await advance(at);
        await nextTurn();
      }
      assert.deepEqual(interrupted, ['SIGKILL']);
      assert.equal((await result).exit, 0);
      assert.deepEqual(table.map(row => row.pid), [414]);
      if (cut === 'name') {
        const member = events.filter(([, fields]) => fields.pid === 414);
        assert.deepEqual(member.map(([event, { name, cmd, reason }]) => [event, name, cmd, reason]),
          [['survivor.unended', undefined, undefined, 'EPERM']]);
      } else {
        const groups = events.filter(([event]) => event === 'group.killed');
        assert.equal(groups.length, 1);
        assert.match(groups[0][1].census, /reads of the group after its kill failed.*process-table read timed out after 300 ms/);
      }
    });
  }
});

// U+2028 and U+2029 are legal in a file name and in an argument, and `lsof -F` and `ps` each print
// them as themselves on macOS: card #2135 records that measurement, and `commandLines` in
// src/substrate/process.mjs records `ps`'s own. So the fake host prints each row's as it holds it.
const separators = [['U+2028', '\u2028'], ['U+2029', '\u2029']];

/** Runs a call in `/dispatch` that leaves `member` behind, `lsof` answering `listing` where given: what its end recorded and handed on. */
async function leaving(member, listing) {
  const table = [{ pid: 415, state: 'S', name: 'tail', command: 'tail -f log', ...member }];
  const paths = new Map([['/dispatch', { dev: 6, ino: 23, directory: true, executable: true }]]);
  const { host, signals, children, exit, close, advance } = fakeHost({ table, paths, starts: [{ pid: 413 }] });
  const listed = fakeHost({ reads: [listing] }).host;
  const events = [];
  const signs = [];
  let settled = false;
  const result = runCommand({
    command: 'worker', args: [], cwd: '/dispatch', directory: '/dispatch', env: {}, timeout: 1000,
    host: listing === undefined ? host : { ...host, execFile: (tool, ...rest) => (tool === host.lsof ? listed : host).execFile(tool, ...rest) },
    emitter: { emit: (event, fields) => events.push([event, fields]) },
    onSigns: (group, found) => signs.push([group, found]),
  }).finally(() => { settled = true; });
  exit(children[0], 0);
  close(children[0]);
  // Each pass that kills waits once on the clock before it looks again.
  for (let pass = 1; pass <= 20 && !settled; pass++) {
    await nextTurn();
    await advance(pass);
  }
  assert.equal(settled, true, 'the call did not end within its passes');
  assert.equal((await result).exit, 0);
  return { events, signs, table, signals: signals.filter(([, name]) => name !== 0) };
}

// proves R-STATE-17, R-STATE-19
test('a dispatch\'s end reads whole a working directory or a command line that holds a Unicode line or paragraph separator', async t => {
  for (const [label, mark] of separators) {
    await t.test('S1 ' + label + ' in the directory of a process outside the dispatch is no event and no sign', async () => {
      const ended = await leaving({ cwd: '/other/a' + mark + 'b' });
      assert.deepEqual(ended.events, []);
      assert.deepEqual(ended.signs, []);
      assert.deepEqual(ended.signals, []);
      assert.deepEqual(ended.table.map(row => [row.pid, row.state]), [[415, 'S']]);
    });
    for (const [row, member] of [
      ['S1b ' + label + ' in a directory below the dispatch\'s own', { cwd: '/dispatch/a' + mark + 'b' }],
      ['S2 ' + label + ' in the command line of a process in the dispatch\'s directory', { cwd: '/dispatch', command: 'x a' + mark + 'b' }],
      ['S3 ' + label + ' in the command line of a process in the dispatch\'s group', { group: 413, command: 'x a' + mark + 'b' }],
    ]) {
      await t.test(row + ' is killed and recorded whole, and no sign', async () => {
        const ended = await leaving(member);
        assert.deepEqual(ended.events.map(([event, { pid, name, cmd }]) => [event, pid, name, cmd]),
          [['survivor.killed', 415, 'tail', member.command ?? 'tail -f log']]);
        assert.deepEqual(ended.signs, []);
        assert.deepEqual(ended.table, []);
      });
    }
  }
});

// proves R-STATE-19
test('a line in no form the listing prints leaves the dispatch\'s directory unread, whatever separator it holds', async t => {
  // The first case of each separator joins to a file descriptor's line the name line after it.
  const joined = separators.flatMap(([, mark]) => ['fcwd' + mark + 'n/dispatch', 'x' + mark + 'n/dispatch']);
  for (const line of ['x1', ...joined]) {
    await t.test(JSON.stringify(line), async () => {
      const listing = { stdout: 'p416\nu501\nfcwd\nn/other\n' + line + '\n' };
      const ended = await leaving({ cwd: '/dispatch' }, listing);
      assert.deepEqual(ended.events.map(([event, { directory }]) => [event, directory]), [['directory.unread', '/dispatch']]);
      assert.deepEqual(ended.signs.flatMap(([, { unread }]) => unread.map(({ directory }) => directory)), ['/dispatch']);
    });
  }
});

// proves R-STATE-19
test('a census of a group fails on a state row that holds a Unicode line or paragraph separator, which may be two rows', async t => {
  for (const [label, mark] of separators) await t.test(label, () => {
    const looks = census(413, () => {}, 1000, () => 0);
    let look = looks.next();
    while (!look.done && !(Array.isArray(look.value) && look.value.at(-1).includes('stat='))) {
      look = looks.next(Array.isArray(look.value) ? '  415 tail\n' : undefined);
    }
    assert.equal(look.done, false, 'the census read no state');
    assert.throws(() => looks.next('  415 S' + mark + '  416 S\n'), /a row the census cannot read/);
  });
});
