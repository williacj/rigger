// ABOUTME: Controlled proof of how L1 ends a stopped dispatch's group, and a group its role's
// preparation started, over the injected process table of `trackerWorld`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { readGroups } from '../src/execution/groups.mjs';
import { dispatch, endRecordedGroups, preparationStop } from '../src/execution/run.mjs';
import { EVENT_REFUSED, NOT_STARTED, runUntilStopped } from '../src/substrate/process.mjs';
import { manualClock } from './clock-report-world.mjs';
import { trackerWorld, turn } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** The arguments of the group start-time read, `ps -g <group>`, that L1's ending of a group makes first. */
const startRead = (args) => args.includes('-g') && args.at(-1) === 'pid=,stat=,lstart=';

/**
 * A controlled process table and clock, L1's record in a directory of the test's own, and a sink
 * keeping every event, refusing each whose name `refuses` answers true for, as a full disk does.
 */
function stopWorld(t, { refuses = () => false } = {}) {
  const clock = manualClock(0);
  const world = trackerWorld(clock);
  const events = [];
  const sink = { emitter: (context) => ({ emit: (event, fields) => {
    if (refuses(event)) throw new Error('ENOSPC: no space left on device, write');
    events.push({ ...context, event, ...fields });
  } }) };
  const directory = temporaryDirectory('rigger-dispatch-stop-', { context: t });
  const runs = [];
  const start = (id, options = {}) => {
    const running = dispatch({ id, card: 1599, directory, sink, command: '/controlled/command', args: [], cwd: '/', env: {}, timeout: 600_000, host: world.host, clock: clock.now, ...options });
    running.catch(() => {});
    runs.push(running);
    return running;
  };
  const prepare = (id, stopping) => {
    const prepared = preparationStop({ id, card: 1599, stopping, directory, sink, host: world.host });
    const running = runUntilStopped(prepared, { command: '/controlled/command', args: [], cwd: '/', env: {}, timeout: 600_000, host: world.host, emitter: sink.emitter({ layer: 'L0', card: 1599, dispatch: id }) });
    running.catch(() => {});
    runs.push(running);
    return running;
  };
  t.after(async () => { world.inject(() => undefined); world.finish(); await Promise.allSettled(runs); });
  return { ...world, clock, events, sink, directory, start, prepare };
}

/** The pids each `recorded.killed` event of dispatch `id` names, in order. */
const killed = (events, id) => events.filter(({ event, dispatch: named }) => event === 'recorded.killed' && named === id).map(({ pid }) => pid);

test('a dispatch stopped before its command started has the host spawn nothing, and records no group', async (t) => {
  const world = stopWorld(t);
  const spawn = t.mock.method(world.host, 'spawn');
  const failure = await world.start('d-stopped', { stopping: AbortSignal.abort() }).then(() => undefined, (reason) => reason);
  assert.equal(failure?.code, NOT_STARTED, `it rejects as not started: ${failure?.message}`);
  assert.equal(spawn.mock.callCount(), 0, 'the host was asked to spawn the command');
  assert.deepEqual(readGroups(world.directory), [], 'the record names a group');
});

test('a dispatch stopped while its command runs has L1 end its group by what it holds, census first with each kill recorded', async (t) => {
  const world = stopWorld(t);
  const stopping = new AbortController();
  const running = world.start('d-running', { stopping: stopping.signal }).then((value) => ({ value }), (reason) => ({ reason }));
  await turn(t);
  assert.equal(readGroups(world.directory)[0]?.group, world.group, 'the premise: the running group is recorded');
  stopping.abort();
  const { value, reason } = await running;
  assert.ok(value ?? reason, 'the stopped dispatch never settled');
  assert.ok(world.signals.some(({ target, name }) => target === -world.group && name === 'SIGKILL'), `its group was sent no kill: ${JSON.stringify(world.signals)}`);
  // Each kill is recorded by the name the census read before the kill.
  assert.ok(world.events.some(({ event, dispatch: id, pid, name }) => event === 'recorded.killed' && id === 'd-running' && pid === world.group + 1 && name === 'controlled'), `no kill of a member the census named was recorded: ${JSON.stringify(world.events.filter(({ layer }) => layer === 'L0'))}`);
  assert.deepEqual(readGroups(world.directory), [], 'the record keeps the ended group\'s entry');
});

test('a dispatch stopped settles only once its stop\'s ending has, even where its command exits first', async (t) => {
  const world = stopWorld(t);
  const stopping = new AbortController();
  let settled = false;
  const running = world.start('d-awaited', { stopping: stopping.signal }).finally(() => { settled = true; });
  await turn(t);
  // The stop's first read of the group is held until the test lets it answer.
  let answer;
  world.inject((_tool, args) => (answer === undefined && startRead(args) ? { hold: (done) => { answer = done; } } : undefined));
  stopping.abort();
  while (answer === undefined) await turn(t);
  world.inject(() => undefined);
  world.finish(0);
  // L0 has contained the command's group once it records the survivor it killed, and then settles the command.
  while (!world.events.some(({ event }) => event === 'survivor.killed')) await turn(t);
  for (let turns = 0; turns < 5; turns += 1) await turn(t);
  assert.equal(settled, false, 'it settled while its stop\'s read of the group was unanswered');
  answer();
  await running.catch(() => {});
  assert.equal(settled, true);
});

test('a dispatch stopped while a read of its group\'s start times fails tries again, and ends its group', async (t) => {
  const world = stopWorld(t);
  const stopping = new AbortController();
  const running = world.start('d-retried', { stopping: stopping.signal }).then((value) => ({ value }), (reason) => ({ reason }));
  await turn(t);
  let failed = 0;
  world.inject((_tool, args) => (failed === 0 && startRead(args) && ++failed ? { status: 2, stdout: '', stderr: 'ps: the read failed\n' } : undefined));
  stopping.abort();
  const { value } = await running;
  assert.equal(failed, 1, 'the premise: a read of the group\'s start times failed');
  assert.ok(world.signals.some(({ target, name }) => target === -world.group && name === 'SIGKILL'), `its group was sent no kill: ${JSON.stringify(world.signals)}`);
  assert.notEqual(value?.timedOut, true, 'it ran to its timeout');
  assert.deepEqual(readGroups(world.directory), [], 'the record keeps its entry');
});

test('a dispatch stopped whose group L1 cannot show ended within its stop\'s bound records the group as unread, keeps the entry unsettled, and waits on its command no further', async (t) => {
  const world = stopWorld(t);
  const stopping = new AbortController();
  const running = world.start('d-unread', { stopping: stopping.signal }).then((value) => ({ value }), (reason) => ({ reason }));
  await turn(t);
  world.inject((_tool, args) => (startRead(args) ? { status: 2, stdout: '', stderr: 'ps: the read failed\n' } : undefined));
  stopping.abort();
  const { value, reason } = await running;
  assert.equal(value, undefined, 'it settled as though its group had ended');
  assert.match(reason.message, new RegExp(`group ${world.group}`), 'it rejects naming the group it could not end');
  const [entry] = readGroups(world.directory);
  assert.deepEqual(entry?.unread?.map(({ kind, group }) => ({ kind, group })), [{ kind: 'group', group: world.group }], 'the record names the group as unread');
  assert.notEqual(entry.settled, true, 'the entry was settled, leaving the next start less than the whole dispatch to end');
  assert.equal(world.events.some(({ event }) => event === 'dispatch.timeout'), false, 'it waited on its command to its timeout');
});

test('a dispatch stopped whose kill the sink refuses rejects as a refused event naming the kill', async (t) => {
  const world = stopWorld(t, { refuses: (event) => event === 'recorded.killed' });
  const stopping = new AbortController();
  const running = world.start('d-refused', { stopping: stopping.signal }).then((value) => ({ value }), (reason) => ({ reason }));
  await turn(t);
  stopping.abort();
  const { value, reason } = await running;
  assert.equal(value, undefined, 'it settled as though every kill were recorded');
  assert.equal(reason.code, EVENT_REFUSED);
  assert.match(reason.message, /recorded\.killed/, 'it names the unrecorded kill');
});

test('a dispatch stopped while L1\'s record of process groups cannot be read ends its group by what L1 holds of it', async (t) => {
  for (const record of ['read again', 'left unreadable']) {
    const world = stopWorld(t);
    const stopping = new AbortController();
    const running = world.start('d-unreadable', { stopping: stopping.signal }).then((value) => ({ value }), (reason) => ({ reason }));
    await turn(t);
    const file = join(world.directory, 'groups.json');
    const original = readFileSync(file);
    writeFileSync(file, '{');
    stopping.abort();
    await Promise.resolve();
    if (record === 'read again') writeFileSync(file, original);
    const { reason } = await running;
    assert.ok(world.signals.some(({ target, name }) => target === -world.group && name === 'SIGKILL'), `${record}: its group was sent no kill`);
    assert.equal(world.events.some(({ event }) => event === 'dispatch.timeout'), false, `${record}: it waited on its command to its timeout`);
    if (record === 'read again') assert.deepEqual(readGroups(world.directory), [], 'the record keeps its entry');
    else assert.match(reason?.message ?? '', /kept the entry/, 'the unreadable record\'s refusal is not reported');
  }
});

test('a command a dispatch\'s preparation starts under its stop is recorded as the dispatch\'s group while it runs, and its entry goes once it settles; stopped first, it starts nothing', async (t) => {
  const world = stopWorld(t);
  const spawn = t.mock.method(world.host, 'spawn');
  const failure = await world.prepare('d-first', AbortSignal.abort()).then(() => undefined, (reason) => reason);
  assert.equal(failure?.code, NOT_STARTED, `stopped first, it rejects as not started: ${failure?.message}`);
  assert.equal(spawn.mock.callCount(), 0, 'stopped first, the host was asked to spawn the command');

  const running = world.prepare('d-prepared', new AbortController().signal);
  await turn(t);
  assert.deepEqual(readGroups(world.directory).map(({ group, dispatch: id, card }) => ({ group, id, card })), [{ group: world.group, id: 'd-prepared', card: 1599 }], 'the running command\'s group is not recorded under its dispatch');
  world.finish(0);
  assert.equal((await running).exit, 0, 'the command\'s result is not its own');
  assert.deepEqual(readGroups(world.directory), [], 'the record keeps the settled command\'s entry');
});

test('a command a dispatch\'s preparation started, running as the dispatch stops, has L1 end its group, census first with each kill recorded', async (t) => {
  const world = stopWorld(t);
  const stopping = new AbortController();
  const running = world.prepare('d-stopping', stopping.signal).then((value) => ({ value }), (reason) => ({ reason }));
  await turn(t);
  assert.ok(readGroups(world.directory).some(({ group, card }) => group === world.group && card === 1599), 'the premise: the running group is recorded');
  stopping.abort();
  const { value, reason } = await running;
  assert.ok(value ?? reason, 'the stopped command never settled');
  assert.ok(world.signals.some(({ target, name }) => target === -world.group && name === 'SIGKILL'), `its group was sent no kill: ${JSON.stringify(world.signals)}`);
  assert.ok(world.events.some(({ event, dispatch: id, pid, name }) => event === 'recorded.killed' && id === 'd-stopping' && pid === world.group + 1 && name === 'controlled'), `no kill of a member the census named was recorded: ${JSON.stringify(world.events)}`);
  assert.deepEqual(readGroups(world.directory), [], 'the record keeps the ended group\'s entry');
});

test('a command a dispatch\'s preparation started, still running as the card\'s group ending runs, is ended by it, its kill recorded', async (t) => {
  const world = stopWorld(t);
  const running = world.prepare('d-ending', new AbortController().signal).then((value) => ({ value }), (reason) => ({ reason }));
  await turn(t);
  await endRecordedGroups({ directory: world.directory, sink: world.sink, host: world.host, ends: (entry) => entry.card === 1599 });
  assert.ok(world.signals.some(({ target, name }) => target === -world.group && name === 'SIGKILL'), `the group ending sent its group no kill: ${JSON.stringify(world.signals)}`);
  assert.ok(world.events.some(({ event, dispatch: id, pid }) => event === 'recorded.killed' && id === 'd-ending' && pid === world.group + 1), `no kill of the group was recorded under its dispatch: ${JSON.stringify(world.events)}`);
  await running;
  assert.deepEqual(readGroups(world.directory), [], 'the record keeps the ended group\'s entry');
});

test('a command a dispatch\'s preparation started, whose kill the sink refuses as the dispatch stops, rejects as a refused event naming the kill', async (t) => {
  const world = stopWorld(t, { refuses: (event) => event === 'recorded.killed' });
  const stopping = new AbortController();
  const running = world.prepare('d-refused-preparation', stopping.signal).then((value) => ({ value }), (reason) => ({ reason }));
  await turn(t);
  stopping.abort();
  const { value, reason } = await running;
  assert.equal(value, undefined, 'it settled as though every kill were recorded');
  assert.equal(reason?.code, EVENT_REFUSED);
  assert.match(reason.message, /recorded\.killed/, 'it names the unrecorded kill');
});
