// ABOUTME: Tests that Rigger writes `~` for the home directory in its escalation comment, the status
// issue it opens and a hold's comment on one, and that a judge's check refuses a verdict naming it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { userInfo } from 'node:os';

import config from '../rigger.config.mjs';
import { holdOf, statusNotice } from '../src/workflow/status-issue.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { checkVerdict } from '../src/workflow/verdict-check.mjs';
import { recordingSink } from './admission-world.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { CASES, ROUND, underHome, verdictSaying } from './home-path-cases.mjs';
import { forge } from './notice-forge.mjs';

/** The one comment the fake forge received where L2 escalates card 12 as `next` says, with `HOME` holding `home`. */
async function escalationOf(next, home) {
  const board = createFakeBoard({
    columns: Object.values(config.board.columns),
    items: [{ type: 'issue', repository: config.repo, number: 12, title: 'Add a verb', body: '', column: config.board.columns.coding }],
  });
  const repository = createFakeRepository({ issues: [{ number: 12, body: '' }] });
  const l2 = columnChanges({ config, sink: recordingSink().sink, items: board.operations, reads: repository.operations, repositoryWrites: repository });
  const [card] = await board.operations.readItems();
  await underHome(home, () => l2.escalated(card, { action: 'escalate', category: 'ambiguous', ...next }));
  const { comments } = repository.held().issues[0];
  assert.equal(comments.length, 1);
  return comments[0].body;
}

// proves R-SAFE-13
test('Rigger\'s escalation comment holds ~ for each path that names the home directory, and is otherwise as composed', async () => {
  for (const { row, home = '/Users/a', text, shown = text } of CASES) {
    assert.equal(await escalationOf({ reason: text }, home), `Rigger escalates card #12 to the owner (ambiguous).\n\n${shown}\n`, row);
  }
});

// proves R-SAFE-13
test('where the escalated card\'s workspace is under the home directory, set or the account\'s own, the comment gives its path from ~', async () => {
  for (const [home, directory] of [['/Users/a', '/Users/a'], [undefined, userInfo().homedir]]) {
    const next = { reason: 'The maker delivered nothing.', line: 'rigger-12', workspace: `${directory}/worktrees/rigger-12` };
    const tip = 'c'.repeat(40);
    assert.equal((await escalationOf({ ...next, tip }, home)).split('\n').at(-2), `Workspace: ~/worktrees/rigger-12, its line of work at ${tip}`);
    assert.equal((await escalationOf({ ...next, tipUnread: `no tip in ${directory}/worktrees/rigger-12` }, home)).split('\n').at(-2),
      'Workspace: ~/worktrees/rigger-12, its tip not read: no tip in ~/worktrees/rigger-12');
  }
});

// proves R-SAFE-13
test('the status issue Rigger opens for a hold, and its comment on one already open, hold ~ for the home directory, and the hold\'s id reads back from each', async () => {
  const notice = async (world) => {
    const columns = { owner: 'Owner' };
    const steps = statusNotice({ ...world, columns, sink: recordingSink().sink })({
      closer: { name: 'hold-a1.json', id: 'a1', reason: 'no workspace at /Users/a/worktrees/rigger-9', run: 'r-1' },
      hold: { card: 9, firstFailure: { class: 'environment', workspace: 'w' }, failure: { class: 'environment', workspace: 'w' } },
      admission: '/Users/a/project/.rigger/admission',
    });
    const ended = await underHome('/Users/a', async () => {
      let step = await steps.next();
      while (!step.done) step = await steps.next({ status: 'fulfilled', value: {} });
      return step.value;
    });
    assert.deepEqual(ended, { issue: 1 });
  };

  const none = forge();
  await notice(none);
  const [{ body }] = none.issues;
  assert.equal(body.split('\n')[0], 'Rigger closed admission: no workspace at ~/worktrees/rigger-9');
  assert.ok(body.includes('\n- Admission record: ~/project/.rigger/admission\n'), body);
  assert.ok(!body.includes('/Users/a'), body);
  assert.equal(holdOf(body), 'a1');

  const open = forge({ issues: [{ number: 1, title: 'Rigger closed admission', body: '', labels: ['rigger:status'] }] });
  await notice(open);
  const { comments } = open.issues[0];
  assert.deepEqual(comments, ['Rigger closed admission again: no workspace at ~/worktrees/rigger-9\n\n- Card: #9\n\nHold: `a1`\n']);
  assert.equal(holdOf(comments[0]), 'a1');
});

/** What the check answers for `body` at the round it was written for, with `HOME` holding `home`. */
const checked = (body, home = '/Users/a') => underHome(home, () => checkVerdict(body, ROUND));

// proves R-LOOP-49
test('the check refuses an otherwise readable verdict exactly where its text names the home directory, whatever its line endings', async () => {
  for (const { row, home, text, shown } of CASES) {
    for (const body of [verdictSaying(text), verdictSaying(text).replaceAll('\n', '\r\n')]) {
      assert.equal((await checked(body, home)).readable, shown === undefined, row);
    }
    if (shown !== undefined) assert.deepEqual(await checked(verdictSaying(shown), home), { readable: true }, `${row}, written from ~`);
  }
});

// proves R-LOOP-49
test('the check\'s refusal names each line that names the home directory and says to write ~, beside any other fault', async () => {
  const text = 'cd /Users/a\nnothing here\ncp /Users/a/x /Users/a/y';
  const { faults } = await checked(verdictSaying(text));
  assert.equal(faults.length, 2, faults.join('\n'));
  for (const [at, line] of [16, 18].entries()) {
    assert.match(faults[at], new RegExp(`\\bline ${line}\\b`));
    assert.match(faults[at], /write ~/);
  }

  const { faults: beside } = await checked(verdictSaying(text).replace('verdict: sound', 'verdict: Sound'));
  assert.ok(beside.some((fault) => fault.includes('field verdict holds')), beside.join('\n'));
  for (const fault of faults) assert.ok(beside.includes(fault), beside.join('\n'));
});
