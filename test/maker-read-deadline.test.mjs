// ABOUTME: Tests what L2 is handed, and what L3 starts, once a maker's dispatch reaches L0's read
// timeout in its census of the dispatch's directory, over signLoopWorld's controlled processes and clock.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { READ_TIMEOUT } from '../src/substrate/process.mjs';
import { signLoopWorld, turn, until } from './process-fixtures.mjs';
import { minimalConfig } from './optional-config.mjs';

/**
 * One run over card 10, made by the engineer and judged by `pm`, whose agent lies outside both
 * the dispatch's directory and its scratch directory, as `test/environment-retry.test.mjs`'s E1
 * places it, so its dispatch never starts and L3 hands that report to L2 in `directories`. Where
 * `reach`, no listing of the maker's directory's working processes answers (the fixture's `hold`),
 * and the clock is moved to one millisecond before L0's read deadline of the first, then to it, and
 * on until the run ends. Settles on the world, the run's outcome and, where `reach`, whether the directory census
 * had recorded its read as failed before the deadline.
 */
async function judgedAfterMaker(t, { reach }) {
  const settings = minimalConfig();
  settings.roles.pm = { ...settings.roles.reviewer, agent: '../outside/pm.md' };
  settings.kinds.change.judges = ['pm'];
  const world = await signLoopWorld(t, { settings, numbers: [10] });
  // The workspace stand-in writes every role's agent under its path, this one beside it.
  mkdirSync(join(world.root, 'outside'));
  const running = world.start();
  await until(() => world.models.length === 1 || world.completed(), t);
  assert.equal(world.models.length, 1, `the maker did not start: ${JSON.stringify(world.events())}`);
  const [maker] = world.models;
  await turn(t);
  let heldAt;
  if (reach) world.inject((tool) => (tool === world.host.lsof ? { hold: () => { heldAt ??= world.clock.now(); } } : undefined));
  world.open(10);
  maker.finish(0);
  let unreadEarly;
  if (reach) {
    await until(() => heldAt !== undefined || world.completed(), t);
    assert.notEqual(heldAt, undefined, 'the premise: the maker\'s census of its directory made no listing');
    await world.clock.advance(heldAt + READ_TIMEOUT - 1);
    await turn(t);
    unreadEarly = world.events().some(({ event }) => event === 'directory.unread');
    await world.clock.advance(heldAt + READ_TIMEOUT);
    // Each later read of the directory reaches that deadline too, until the failure stands.
    await until(() => { world.clock.advance(world.clock.now() + 500); return world.completed(); }, t);
  }
  const [ran] = await Promise.allSettled([running]);
  return { world, ran, unreadEarly };
}

/** Every judge's report L3 handed L2 in `directories`, by role, as E1's `handed` gathers them. */
const handed = (world) => Object.assign({}, ...world.decisions.map(({ options }) => options.directories).filter(Boolean));

// E1's decision: a maker's dispatch that reaches READ_TIMEOUT leaves a sign before any judge starts.
test('where a maker\'s dispatch reaches L0\'s read timeout in its census of the dispatch\'s directory, L2 is handed no judge\'s report and no judge starts', async (t) => {
  // The premise, in a world of its own: without the deadline, L2 is handed E1's kind of report.
  await t.test('control: the maker\'s reads answer', async (t) => {
    const { world } = await judgedAfterMaker(t, { reach: false });
    assert.deepEqual(Object.keys(handed(world)), ['pm'], `L2 was not handed the judge whose dispatch never started: ${JSON.stringify(world.decisions.map(({ options }) => Object.keys(options)))}`);
  });

  await t.test('the maker\'s directory census reaches the read deadline', async (t) => {
    const { world, ran, unreadEarly } = await judgedAfterMaker(t, { reach: true });

    assert.equal(unreadEarly, false, 'the census gave up on its read before L0\'s read deadline');
    const events = world.events();
    // The listings that never answer are the scratch directory's too, so the two are named together.
    const unread = [join(world.root, 'work-10'), events.find(({ event, role }) => event === 'workspace.made' && role === 'engineer').path];
    assert.deepEqual(events.filter(({ event }) => event === 'directory.unread').map(({ directory, census }) => ({ directory, census })),
      unread.map((directory) => ({ directory, census: `the process-table read timed out after ${READ_TIMEOUT} ms` })));
    assert.ok(events.some(({ layer, event, from, to }) => layer === 'L2' && event === 'transition' && from === 'coding' && to === 'review'), 'L2 did not take the maker\'s return');
    assert.deepEqual(Object.keys(handed(world)), [], 'L2 was handed a judge\'s report beside the sign');
    assert.equal(world.models.length, 1, 'a judge\'s command started beside the sign');
    assert.equal(ran.status, 'rejected', 'the run did not stop at the sign');
    assert.deepEqual(events.filter(({ event }) => event === 'sign.stopped').map(({ signs }) => signs),
      [unread.map((directory) => ({ kind: 'read', reason: `the process-table read timed out after ${READ_TIMEOUT} ms`, directory }))]);
  });
});
