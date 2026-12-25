// ABOUTME: Tests that an address's user information stays out of what L0 records and reports: the
// one function that replaces it, L0's process events, a failure naming what the sink refused, and
// what the workspace adapter answers in git's words.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EVENT_REFUSED, killRecordedGroup, runCommand } from '../src/substrate/process.mjs';
import { withoutUserinfo } from '../src/substrate/userinfo.mjs';
import { FETCH_TRIES, workspaces } from '../src/substrate/worktrees.mjs';
import { manualClock } from './clock-report-world.mjs';
import { fakeHost } from './fake-host.mjs';
import { trackerWorld } from './process-fixtures.mjs';

/** The start time `trackerWorld` gives each process, in seconds. */
const STARTED = Date.UTC(2026, 9, 29, 12) / 1000;

/** A command line holding an address with user information, and what the engine records of it. */
const LINE = 'controlled https://user:pass@host.invalid/o/r.git';
const RECORDED = 'controlled https://<userinfo>@host.invalid/o/r.git';

/** A controlled host whose every process has `LINE` as its command line. */
function lineWorld() {
  const clock = manualClock(0);
  const world = trackerWorld(clock);
  for (const row of world.table.values()) row.cmd = LINE;
  return { ...world, clock, member: world.group + 1 };
}

/** Starts a command on `world` through L0. */
const start = (world, options = {}) => runCommand({ command: 'held', args: [], cwd: '/', env: {}, timeout: 60_000, host: world.host, emitter: world.emitter, ...options });

/** Leaves `pid` out of the census's reads of its group's columns, from the read numbered `from` on. */
function omitted(world, pid, from) {
  let reads = 0;
  let passing = false;
  world.inject((tool, args) => {
    if (passing || args[0] !== '-ww' || args[1] !== '-g' || reads++ < from) return undefined;
    const row = world.table.get(pid);
    world.table.delete(pid);
    passing = true;
    try { return world.host.spawnSync(tool, args); } finally {
      passing = false;
      if (row !== undefined) world.table.set(pid, row);
    }
  });
}

// The eleven rows of the table under #2014's "The rule".
// proves R-SAFE-1
test('an address in a text holds <userinfo> in place of its user information, and other text stays as it is', () => {
  for (const [text, becomes] of [
    ['https://user:pass@host.invalid/o/r.git', 'https://<userinfo>@host.invalid/o/r.git'],
    ['https://user@host.invalid/o/r.git', 'https://<userinfo>@host.invalid/o/r.git'],
    ['https://user:p@ss@host.invalid/o/r.git', 'https://<userinfo>@host.invalid/o/r.git'],
    ['HTTPS://user:pass@host.invalid/o/r.git', 'HTTPS://<userinfo>@host.invalid/o/r.git'],
    ['ssh://git@host.invalid/o/r.git', 'ssh://<userinfo>@host.invalid/o/r.git'],
    ['git -c remote.x.url=https://user:pass@host.invalid/r.git push', 'git -c remote.x.url=https://<userinfo>@host.invalid/r.git push'],
    ['sh -c true\\012https://user:pass@host.invalid/r', 'sh -c true\\012https://<userinfo>@host.invalid/r'],
    ['https://a:b@one.invalid/r https://c:d@two.invalid/r', 'https://<userinfo>@one.invalid/r https://<userinfo>@two.invalid/r'],
    ['https://host.invalid/o/r.git', 'https://host.invalid/o/r.git'],
    ['https://host.invalid/@scope/pkg', 'https://host.invalid/@scope/pkg'],
    ['git@host.invalid:o/r.git', 'git@host.invalid:o/r.git'],
  ]) assert.equal(withoutUserinfo(text), becomes);
});

// proves R-SAFE-1
test('each L0 event that names a process by its command line holds <userinfo> in place of an address\'s user information', { timeout: 10_000 }, async () => {
  const exits = (world) => { const running = start(world); world.finish(0); return running; };
  const expires = async (world) => { const running = start(world, { timeout: 100 }); await world.clock.advance(100); return running; };
  const recorded = (world) => killRecordedGroup({ group: world.group, started: STARTED, host: world.host, emitter: world.emitter });
  for (const [prefix, run] of [['survivor', exits], ['timeout', expires], ['recorded', recorded]]) for (const outlives of [false, true]) {
    const world = lineWorld();
    world.table.get(world.member).outlives = outlives;
    await run(world);
    const event = `${prefix}.${outlives ? 'unended' : 'killed'}`;
    const named = world.events.find((each) => each.event === event && each.pid === world.member);
    assert.equal(named?.cmd, RECORDED, `${event} in ${JSON.stringify(world.events)}`);
    assert.ok(!JSON.stringify(world.events).includes('user:pass'), event);
  }
});

// proves R-SAFE-1
test('whichever read gave L0 a command line, its event holds <userinfo> in place of an address\'s user information', { timeout: 10_000 }, async () => {
  for (const [read, pid, event, arrange] of [
    ['a read of tracked descendants', 'escaped', 'survivor.killed', () => {}],
    ['a read of a process L0 may not signal', 'escaped', 'survivor.unended', (world) => { world.table.get(world.escaped).refuses = true; }],
    ['a census read that later reads leave out', 'member', 'survivor.killed', (world) => omitted(world, world.member, 3)],
    ['a read after the census left the process out', 'member', 'survivor.killed', (world) => omitted(world, world.member, 0)],
  ]) {
    const world = lineWorld();
    // A second member keeps the group listed where the first is left out.
    world.table.set(world.group + 2, { ...world.table.get(world.member), pid: world.group + 2 });
    arrange(world);
    const running = start(world, { track: true });
    await world.clock.advance(world.clock.now());
    await new Promise((resolve) => setImmediate(resolve));
    if (pid === 'member') world.table.delete(world.escaped);
    world.finish(0);
    await running;
    const named = world.events.find((each) => each.event === event && each.pid === world[pid]);
    assert.equal(named?.cmd, RECORDED, `${read}: ${JSON.stringify(world.events)}`);
    assert.ok(!JSON.stringify(world.events).includes('user:pass'), read);
  }
});

// proves R-SAFE-1
test('a process-table row L0 cannot read is quoted with <userinfo> in place of an address\'s user information', { timeout: 10_000 }, async () => {
  const world = lineWorld();
  world.inject((_tool, args) => args.at(-1) === 'pid=,command=' ? { status: 0, stdout: `${LINE}\n`, stderr: '' } : undefined);
  const running = start(world);
  world.finish(0);
  await running;
  const [{ event, census }] = world.events;
  assert.equal(event, 'group.killed');
  assert.ok(census.includes(JSON.stringify(RECORDED)), census);
  assert.ok(!census.includes('user:pass'), census);
});

// proves R-SAFE-1
test('where the sink refuses an event with a command line, L0\'s failure holds <userinfo> in its message and its unrecorded list', { timeout: 10_000 }, async () => {
  const world = lineWorld();
  const running = start(world, { emitter: { emit() { throw new Error('the sink is closed'); } } });
  world.finish(0);
  const failure = await running.then(() => assert.fail('the call settled though the sink refused its event'), (error) => error);
  assert.equal(failure.code, EVENT_REFUSED);
  assert.ok(failure.message.includes(`"cmd":"${RECORDED}"`), failure.message);
  assert.ok(!failure.message.includes('user:pass'), failure.message);
  assert.deepEqual(failure.unrecorded.map(({ event, pid, cmd }) => ({ event, pid, cmd })), [{ event: 'survivor.killed', pid: world.member, cmd: RECORDED }]);
});

/** What a git server says of an address, and what the engine writes of it. */
const SAID = 'no access to https://user:pass@host.invalid/o/r.git';
const WRITTEN = 'no access to https://<userinfo>@host.invalid/o/r.git';

/** The commit the workspace adapter is asked about. */
const COMMIT = 'd'.repeat(40);

/**
 * A workspace adapter whose git answers each call as `steps` says for its subcommand: its exit code
 * and what it printed. A subcommand `steps` does not name exits 0 and prints nothing.
 */
function adapter(steps) {
  const fixture = fakeHost({ starts: () => ({ pid: 41 }), paths: new Map([['/', { directory: true, executable: true, dev: 1n, ino: 2n }]]) });
  const spawn = (command, args, options) => {
    const child = fixture.scriptedChild(command, options);
    const { exit = 0, stdout = '', stderr = '' } = steps[args[0]] ?? {};
    setImmediate(() => {
      child.stdout.write(stdout);
      child.stderr.write(stderr);
      fixture.exit(child, exit);
      fixture.close(child);
    });
    return child;
  };
  return workspaces({ host: { ...fixture.host, spawn }, repository: '/', emitter: { emit() {} } });
}

// proves R-SAFE-1
test('each failure and each why the workspace adapter gives in git\'s words holds <userinfo> in place of an address\'s user information', { timeout: 10_000 }, async () => {
  // The server's explanation after git's `fatal: remote error: `, as gitprotocol-pack(5) gives an
  // ERR line. git-fetch(1) and git-ls-remote(1) print it on standard error and exit 128.
  const refusing = { exit: 128, stderr: `fatal: remote error: ${SAID}\nand again ${SAID}\n` };
  const failure = await adapter({ 'ls-remote': refusing }).fetchMainLine().then(() => assert.fail('a refused read settled'), (error) => error);
  assert.ok(failure.message.endsWith(`exited 128: fatal: remote error: ${WRITTEN}`), failure.message);
  assert.equal(failure.stderr, `fatal: remote error: ${WRITTEN}\nand again ${WRITTEN}\n`);

  const refused = await adapter({ 'rev-parse': { stdout: `${COMMIT}\n` }, fetch: refusing, 'cat-file': { exit: 128 } }).holdsAfterFetch(COMMIT);
  assert.deepEqual(refused, { held: false, why: `fatal: remote error: ${WRITTEN}` });
  const named = await adapter({ 'check-ref-format': { exit: 128, stderr: `fatal: ${SAID}\n` } }).acceptsBranch('rigger-1');
  assert.deepEqual(named, { accepted: false, why: `fatal: ${WRITTEN}` });

  // The refusal git prints for a fetch another process's fetch beat, as `RACED` in worktrees.mjs quotes it.
  const raced = { exit: 1, stderr: `warning: ${SAID}\nerror: cannot lock ref 'refs/remotes/origin/main': is at ${COMMIT} but expected ${'e'.repeat(40)}\n` };
  for (const [what, steps, act, expected] of [
    ['a main line git did not name', { 'ls-remote': { stdout: `${SAID}\n` } }, (git) => git.fetchMainLine(), 'named no branch'],
    ['a branch head git did not name', { 'ls-remote': { stdout: `${SAID}\n` } }, (git) => git.fetchLineAt('rigger-1', COMMIT), 'named no head'],
    ['a fetch that lost its every try', { 'ls-remote': { stdout: `ref: refs/heads/main\tHEAD\n${COMMIT}\tHEAD\n` }, fetch: raced }, (git) => git.fetchMainLine(), `all ${FETCH_TRIES} tries`],
  ]) await assert.rejects(act(adapter(steps)), ({ message }) => {
    assert.ok(message.includes(expected) && message.includes(WRITTEN), `${what}: ${message}`);
    assert.ok(!message.includes('user:pass'), `${what}: ${message}`);
    return true;
  });
});
