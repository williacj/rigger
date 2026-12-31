// ABOUTME: Runs judge cleanup, provisioning, overlap and deadline observations on native processes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { realpathSync } from 'node:fs';
import { orderedSteps, withheldStep } from './judge-steps.mjs';
import config from '../rigger.config.mjs';
import { alive, judgeDispatch, judgeWorld, reviewed, judgeDirectoryOf } from './judge-world.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

// Host reason: wiring.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: for each judge, L3 dispatches the steps L2 named in that judge's head, one at a time, before the judge
// proves R-EVIDENCE-6
test('for each judge, L3 dispatches the steps L2 named in that judge\'s head, one at a time, before the judge', SETTLES_WITHIN, async () => {
  await orderedSteps(judgeWorld);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: given a required step failing in one judge's head, that judge is not dispatched, and the other judges' dispatches proceed
test('given a required step failing in one judge\'s head, that judge is not dispatched, and the other judges\' dispatches proceed', SETTLES_WITHIN, async () => {
  await withheldStep(judgeWorld);
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: given a judge stand-in that leaves a process of Rigger's own user working in its head after it exits, that process is not alive when the judge's dispatch settles
test('given a judge stand-in that leaves a process of Rigger\'s own user working in its head after it exits, that process is not alive when the judge\'s dispatch settles', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  built.agent.plan(7, 'reviewer', { leaveIn: '../head' });

  await built.loop.pull();

  const pid = built.pid(7, 'reviewer');
  const { l1 } = judgeDispatch(built, 7, 'reviewer');
  const killed = l1.findIndex((each) => each.pid === pid && each.event === 'survivor.killed');
  const ended = l1.findIndex((each) => each.event === 'dispatch.end');
  assert.ok(killed >= 0 && killed < ended, JSON.stringify(l1));
  assert.equal(alive(pid), false);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: given two judges, their dispatch intervals overlap, each stand-in waiting on a file only the other writes
// proves R-LOOP-7
test('given two judges, their dispatch intervals overlap, each stand-in waiting on a file only the other writes', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  built.agent.plan(7, 'reviewer', { write: true, await: 'architect' });
  built.agent.plan(7, 'architect', { write: true, await: 'reviewer' });

  const [reached] = await built.loop.pull();

  assert.deepEqual(reached.judges.map(({ role, outcome }) => ({ role, exit: outcome.value?.exit })), [{ role: 'reviewer', exit: 0 }, { role: 'architect', exit: 0 }]);
  for (const role of ['reviewer', 'architect']) {
    const [run] = built.agent.runs().filter(each => each.card === 7 && each.role === role);
    const directory = realpathSync.native(judgeDirectoryOf(built, 7, role));
    assert.equal(realpathSync.native(run.cwd), join(directory, 'main'), role);
    const settings = JSON.parse(run.args[run.args.indexOf('--settings') + 1]);
    assert.ok(settings.permissions.allow.includes(`Read(/${join(directory, 'head')}/**)`), role);
    assert.ok(!settings.permissions.allow.some(rule => rule.includes(`${directory}/main`)), role);
  }
  assert.ok(built.agent.wrote(7, 'reviewer') && built.agent.wrote(7, 'architect'));
});

// Host reason: OS behaviour.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: given one judge whose stand-in leaves a process in its group after it exits, slot.release follows L0's record of that process
// proves R-SCHED-2
test('given one judge whose stand-in leaves a process in its group after it exits, slot.release follows L0\'s record of that process', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  built.agent.plan(7, 'architect', { leaveInGroup: '.' });

  await built.loop.pull();

  const pid = built.pid(7, 'architect');
  const events = built.events();
  const ended = events.findIndex((each) => ['survivor.killed', 'survivor.unended'].includes(each.event) && each.pid === pid);
  const release = events.findIndex((each) => each.layer === 'L3' && each.event === 'slot.release' && each.card === 7);
  assert.ok(ended >= 0 && ended < release, JSON.stringify(events));
});

// Host reason: real deadline.
// Ordinary decision counterpart: test/judge-dispatch.test.mjs :: given one judge's dispatch that runs past its time, the other judges' outcomes still reach L3, and the pull's answer names that judge and its timeout
test('given one judge\'s dispatch that runs past its time, the other judges\' outcomes still reach L3, and the pull\'s answer names that judge and its timeout', SETTLES_WITHIN, async () => {
  const roles = { ...config.roles, reviewer: { ...config.roles.reviewer, timeout: 2_000 } };
  const built = judgeWorld({ ...reviewed(7), roles });
  built.agent.plan(7, 'reviewer', { forever: true });

  const [reached] = await built.loop.pull();

  const judges = Object.fromEntries(reached.judges.map(({ role, outcome }) => [role, outcome.value]));
  assert.equal(judges.reviewer.timedOut, true);
  assert.equal(judges.architect.exit, 0);
  assert.equal(judges.architect.timedOut, false);
});
