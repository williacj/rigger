// ABOUTME: Tests that Rigger writes `~` for the home directory in its escalation comment, the status
// issue it opens and a hold's comment on one, and that a judge's check refuses a verdict naming it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncBuiltinESMExports } from 'node:module';
import os, { userInfo } from 'node:os';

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
    const written = await escalationOf({ reason: text }, home);
    assert.ok(written.includes(shown), `${row}: ${written}`);
    // Under a home directory no case names, the comment is as composed.
    assert.equal(written, await escalationOf({ reason: shown }, '/nowhere/home'), row);
  }
});

// proves R-SAFE-13
test('where the escalated card\'s workspace is under the home directory, set or the account\'s own, the comment gives its path from ~', async () => {
  for (const [home, directory] of [['/Users/a', '/Users/a'], [undefined, userInfo().homedir]]) {
    const next = { reason: 'The maker delivered nothing.', line: 'rigger-12', workspace: `${directory}/worktrees/rigger-12` };
    const tip = 'c'.repeat(40);
    for (const read of [{ tip }, { tipUnread: `no tip in ${directory}/worktrees/rigger-12` }]) {
      const written = await escalationOf({ ...next, ...read }, home);
      assert.match(written, /^Workspace: ~\/worktrees\/rigger-12\b/m);
      assert.ok(!written.includes(directory), written);
    }
  }
});

/** Has L2 post hold a1's notice on `world`, its reason and admission directory under `/Users/a`, with `HOME` holding `/Users/a`. */
async function noticed(world) {
  const steps = statusNotice({ ...world, columns: { owner: 'Owner' }, sink: recordingSink().sink })({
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
}

/** A forge whose one status issue, #1, is open. */
const openStatus = () => forge({ issues: [{ number: 1, title: 'Rigger closed admission', body: '', labels: ['rigger:status'] }] });

// proves R-SAFE-13
test('the status issue Rigger opens for a hold, and its comment on one already open, hold ~ for the home directory, and the hold\'s id reads back from each', async () => {
  const none = forge();
  await noticed(none);
  const [{ body }] = none.issues;
  assert.ok(body.includes('~/project/.rigger/admission'), body);

  const open = openStatus();
  await noticed(open);
  const { comments } = open.issues[0];
  assert.equal(comments.length, 1);

  for (const text of [body, comments[0]]) {
    assert.ok(text.includes('no workspace at ~/worktrees/rigger-9'), text);
    assert.ok(!text.includes('/Users/a'), text);
    assert.equal(holdOf(text), 'a1');
  }
});

/** What the check answers for `body` at the round it was written for, with `HOME` holding `home`. */
const checked = (body, home = '/Users/a') => underHome(home, () => checkVerdict(body, ROUND));

// proves R-LOOP-49
test('the check refuses an otherwise readable verdict exactly where its text names the home directory, whatever its line endings', async () => {
  for (const { row, home, text, shown } of CASES) {
    const crlf = (written) => written?.replaceAll('\n', '\r\n');
    assert.equal((await checked(verdictSaying(text), home)).readable, shown === undefined, row);
    assert.equal((await checked(crlf(verdictSaying(text)), crlf(home))).readable, shown === undefined, `${row}, in CRLF`);
    if (shown !== undefined) assert.deepEqual(await checked(verdictSaying(shown), home), { readable: true }, `${row}, written from ~`);
  }
});

// proves R-LOOP-49
test('the check\'s refusal names each line that names the home directory and says to write ~, beside any other fault', async () => {
  const text = 'cd /Users/a\nnothing here\ncp /Users/a/x /Users/a/y';
  const { faults = [] } = await checked(verdictSaying(text));
  assert.equal(faults.length, 2, faults.join('\n'));
  for (const [at, line] of [16, 18].entries()) {
    assert.match(faults[at], new RegExp(`\\bline ${line}\\b`));
    assert.match(faults[at], /write ~/);
  }

  const { faults: spanning = [] } = await checked(verdictSaying('kept /Users/two\nparts/x and /Users/two\nparts/y'), '/Users/two\nparts');
  assert.deepEqual(spanning.map((fault) => /\bline (\d+)\b/.exec(fault)?.[1]), ['16', '17', '18']);

  const { faults: beside } = await checked(verdictSaying(text).replace('verdict: sound', 'verdict: Sound'));
  assert.ok(beside.some((fault) => fault.includes('field verdict holds')), beside.join('\n'));
  for (const fault of faults) assert.ok(beside.includes(fault), beside.join('\n'));
});

// Node's `homedir` throws where `HOME` is unset and the system's user database holds no entry for the
// account, which no test can arrange on a real host, so it is replaced here.
// proves R-ESCALATE-9, R-SCHED-20, R-SCHED-25, R-LOOP-46
test('where the system gives no home directory, Rigger still posts its escalation, status issue and hold comment, and the check still answers', async () => {
  const { homedir } = os;
  os.homedir = () => { throw Object.assign(new Error('A system error occurred: uv_os_homedir returned ENOENT (no such file or directory)'), { code: 'ERR_SYSTEM_ERROR' }); };
  syncBuiltinESMExports();
  try {
    assert.match(await escalationOf({ reason: 'no workspace at /Users/a/x' }), /no workspace at \/Users\/a\/x/);
    const none = forge();
    await noticed(none);
    const open = openStatus();
    await noticed(open);
    for (const text of [none.issues[0].body, ...open.issues[0].comments]) {
      assert.match(text, /no workspace at \/Users\/a\/worktrees\/rigger-9/);
      assert.match(text, /Card: #9\b/);
      assert.equal(holdOf(text), 'a1');
    }
    assert.equal(open.issues[0].comments.length, 1);
    assert.deepEqual(await checked(verdictSaying('see /Users/a/x')), { readable: true });
    assert.equal((await checked(verdictSaying('').replace('verdict: sound', 'verdict: Sound'))).readable, false);
  } finally {
    os.homedir = homedir;
    syncBuiltinESMExports();
  }
});
