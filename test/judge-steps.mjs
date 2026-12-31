// ABOUTME: Apply the same judge step ordering and withholding checks to controlled and shell steps.
import assert from 'node:assert/strict';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makingJudgeDirectories } from './loop-world.mjs';
import { recorded, reviewed, judgeDirectoryOf } from './judge-world.mjs';

export async function orderedSteps(judgeWorld) {
  const provisioning = { first: { run: 'pwd -P > first.out', required: true }, second: { run: 'test -e first.out && pwd -P > second.out', required: true } };
  const kinds = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'architect'], provisioning: ['first', 'second'] } };
  const built = judgeWorld({ ...reviewed(7), kinds, provisioning });

  await built.loop.pull();

  for (const role of ['reviewer', 'architect']) {
    const head = join(realpathSync.native(judgeDirectoryOf(built, 7, role)), 'head');
    const steps = recorded(built, 'L3', 'dispatch', (each) => each.card === 7 && each.role === role && each.step !== undefined);
    assert.deepEqual(steps.map((each) => each.step), ['first', 'second'], role);
    const events = built.events();
    const endOf = (dispatch) => events.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.end' && each.dispatch === dispatch);
    const startOf = (dispatch) => events.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === dispatch);
    const judge = recorded(built, 'L3', 'dispatch', (each) => each.card === 7 && each.role === role && each.step === undefined)[0];
    assert.ok(endOf(steps[0].dispatch) < startOf(steps[1].dispatch) && endOf(steps[1].dispatch) < startOf(judge.dispatch), `${role}: ${JSON.stringify(events)}`);
    assert.ok(steps.every((each) => endOf(each.dispatch) >= 0 && events[endOf(each.dispatch)].exit === 0), `${role}'s steps failed`);
  }
  // Each step ran in its judge's own head, which its output there shows.
  for (const role of ['reviewer', 'architect']) {
    const head = join(realpathSync.native(judgeDirectoryOf(built, 7, role)), 'head');
    for (const output of ['first.out', 'second.out']) {
      assert.equal(readFileSync(join(head, output), 'utf8'), head + '\n', role + ' ' + output);
    }
  }
}

export async function withheldStep(judgeWorld) {
  const provisioning = { check: { run: 'test ! -e broken', required: true } };
  const kinds = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'architect'], provisioning: ['check'] } };
  let built;
  const judgeDirectory = async (card, role, head) => {
    const made = await makingJudgeDirectories(join(built.scratch, 'workspaces'))(card, role, head);
    if (role === 'reviewer') writeFileSync(join(made.head, 'broken'), '');
    return made;
  };
  built = judgeWorld({ ...reviewed(7), kinds, provisioning, judgeDirectory });

  const [reached] = await built.loop.pull();

  assert.deepEqual(recorded(built, 'L3', 'dispatch', (each) => each.step === undefined).map((each) => each.role), ['architect']);
  assert.deepEqual(reached.judges.map(({ role }) => role), ['architect']);
  assert.deepEqual(recorded(built, 'L2', 'judge.withheld').map(({ role, step, exit, class: classed }) => ({ role, step, exit, class: classed })), [{ role: 'reviewer', step: 'check', exit: 1, class: 'environment' }]);
}
