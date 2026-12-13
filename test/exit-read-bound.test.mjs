// ABOUTME: Tests what L0's exit cleanup decides at the read bound its caller gives the call, in this
// process, from the exit-budget stand-in host's answers and clock: whether its census names a group
// or records the group's kill in their place, and how long its directory census waits on what it killed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

import { UNREAPED_BOUND, runCommand } from '../src/substrate/process.mjs';
import { budgetWorld, groupOf } from './exit-budget-world.mjs';
import { exitCleanup } from './exit-cleanup-listener.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/**
 * The read timeout the caller gives the call: `test/never-stop.test.mjs`'s `CLEANUP_BOUND`, the
 * exit cleanup's own bound in the host tests whose decisions these prove.
 */
const BOUND = 1_000;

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
  const { events, reads, answers } = await exited(t, { speed: 5, expires: ['confirm'] });

  assert.ok(answers.some(({ args, stdout }) => args === `-ww -g ${group} -o pid=,command=` && stdout !== ''), 'the premise: the census did not answer');
  assert.ok(reads.some(({ expired }) => expired === 'confirm'), `the premise: no read confirming the census was made: ${JSON.stringify(reads)}`);
  const given = answers.find(({ args, error }) => args === confirming(group) && error === 'ETIMEDOUT');
  assert.ok(given.timeout <= 2 * BOUND, `the confirming read was given ${given.timeout} ms, past its step's bound and spare of ${2 * BOUND} ms`);
  assert.deepEqual(events.map(({ event, group: killed }) => [event, killed]), [['group.killed', group]], 'a member was recorded by name with no confirmation');
  assert.match(events[0].census, new RegExp(`the process-table read timed out after ${BOUND} ms`), 'the recorded group does not say its confirming read timed out');
});

/**
 * The exit cleanup of a group whose two directory survivors outlive their kill, as N3's: the first
 * listing of the dispatch's directory ends 900 ms after the exit began, so the reads before the kill
 * take most of the first bound, and the listing after the kill never answers, so it takes the rest.
 * Answers when the census killed them, when the caller's cleanup ended, and the `survivor.unended`
 * events it recorded for them.
 */
async function outlivedKill(t) {
  const group = groupOf(1);
  const ran = await exited(t, { survivors: true, noScratch: true, outlives: ['survivors'], spent: 900, expires: ['listing'] }, { swept: true });
  const survivors = [group + 2, group + 3];
  const kills = ran.signals.filter(({ target, name }) => survivors.includes(target) && name === 'SIGKILL');
  assert.deepEqual(kills.map(({ target }) => target), survivors, `the premise: the census killed both survivors: ${JSON.stringify(ran.signals)}`);
  assert.deepEqual(ran.events.filter(({ event }) => event === 'directory.unread').map(({ directory, census }) => ({ directory, census })),
    [{ directory: ran.work, census: `the process-table read timed out after ${BOUND} ms` }], 'the premise: the listing after the kill answered within the first bound');
  const unended = ran.events.filter(({ event }) => event === 'survivor.unended');
  assert.deepEqual(unended.map(({ pid, directory }) => ({ pid, directory })), survivors.map((pid) => ({ pid, directory: ran.work })),
    'the premise: the census recorded each survivor as one it could not end');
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
