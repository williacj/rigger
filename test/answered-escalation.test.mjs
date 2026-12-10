// ABOUTME: Proves that once the owner answers a card's escalation, `once` continues the card on the
// line of work the forge holds, gives each maker the answers, orders rulings against the answer, and
// waits where the answer cannot be read, over real git, the fake forge and logical agents.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { gitIn, worktreeAt } from './git-repository.mjs';
import {
  ANSWERED, ESCALATED, answeredWorld, answering, by, cardOf, commentOnPull, dispatchId, failedRead, inLine, issueOf, mainHead,
  pushLine, recordBefore, ruleAs, ruling,
} from './answered-escalation-world.mjs';

/** The four columns an answered card may be in (`R-WORK-63`), as the board names them. */
const COLUMNS = ['Ready', 'Coding', 'Review', 'Owner'];

/** A pull request from `world`'s card's line of work, numbered `number`, at `sha`, in the state `fields` give. */
const pullOf = (world, number, sha, fields = {}) => ({ number, head: world.line, sha, base: 'main', diff: '', comments: [], ...fields });

/**
 * A file an earlier attempt left in a scratch directory of `world`'s card, of a role its kind does
 * not name, so no dispatch of this run makes that directory again: only a removal takes it.
 */
function leftover(world) {
  const directory = join(world.workspaceRoot, 'scratch', world.line, 'architect');
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'left.txt'), 'an earlier attempt\'s scratch\n');
  return join(directory, 'left.txt');
}

/** Whether `args`, a `gh` request, is L2's read of the pull requests from `world`'s card's line of work. */
const pullRead = (world, args) => args.some((arg) => arg.includes(`pullRequests(headRefName: "${world.line}"`));

/**
 * Asserts the one maker `world`'s run dispatched started from `start` and left the forge holding an
 * open pull request from the line of work, with the card in Review.
 */
async function startedFrom(world, start, what) {
  assert.equal(world.makers().length, 1, `${what}: one maker was dispatched`);
  assert.equal(world.makers()[0].head, start, `${what}: the maker's workspace started at ${start}`);
  const held = await cardOf(world);
  assert.equal(held.pulls.filter((pull) => !pull.closed && !pull.merged).length, 1, `${what}: the forge holds one open pull request from the line`);
  assert.equal(held.column, 'Review', `${what}: the card moved to Review`);
}

/** Asserts `world`'s run dispatched no maker and escalated the card, its comment matching each of `names`. */
async function escalatedNaming(world, names, what) {
  assert.equal(world.makers().length, 0, `${what}: no maker was dispatched`);
  const held = await cardOf(world);
  assert.ok(held.labels.includes(ESCALATED), `${what}: the card carries the escalation label`);
  const comment = held.comments.at(-1);
  assert.match(comment, /^Rigger escalates card #\d+ to the owner \(ambiguous\)\./, what);
  for (const name of names) assert.ok(comment.includes(name), `${what}: the escalation names ${name}: ${comment}`);
}

/**
 * Each row of `### R-WORK-57` that is in scope, named by its first two cells, with the columns it
 * holds in, how its forge is arranged before the run, and what holds after it.
 */
const ROWS = [
  {
    row: 'nothing | none', columns: COLUMNS,
    arrange: () => {},
    check: (world, what) => startedFrom(world, mainHead(world), what),
  },
  {
    row: 'nothing | one or more closed without merging, none open or merged', columns: COLUMNS,
    arrange: (world) => ({ pullRequests: [pullOf(world, 101, 'c'.repeat(40), { closed: true })] }),
    check: (world, what) => startedFrom(world, mainHead(world), what),
  },
  {
    row: 'the line, at the head of a pull request from it closed without merging | closed without merging, none open or merged', columns: COLUMNS,
    arrange: (world) => {
      world.earlier = pushLine(world);
      return { pullRequests: [pullOf(world, 101, world.earlier, { closed: true })] };
    },
    // The maker pushes as its instruction says, so its line replaces the earlier one.
    beforeAgent: (request, world) => {
      if (!/as the maker for card/.test(request.input)) return;
      const push = /`(git push --force-with-lease=[^`]+)`/.exec(request.input);
      assert.ok(push, `the maker was told how its line replaces the earlier one: ${request.input}`);
      gitIn(request.cwd, 'commit', '-q', '--allow-empty', '-m', 'The work, from the beginning.');
      const [, , lease, remote, branch] = push[1].split(' ');
      gitIn(request.cwd, 'push', '-q', lease, remote, branch);
    },
    check: async (world, what) => {
      await startedFrom(world, mainHead(world), what);
      assert.ok(!inLine(world, world.earlier), `${what}: the new line of work replaced the earlier one on the forge`);
      const closed = (await cardOf(world)).pulls.find((pull) => pull.number === 101);
      assert.equal(closed.sha, world.earlier, `${what}: the closed pull request still holds the earlier head`);
    },
  },
  {
    row: 'the line, at a head no pull request from it holds | none', columns: COLUMNS,
    arrange: (world) => { world.earlier = pushLine(world); },
    check: async (world, what) => {
      await startedFrom(world, world.earlier, what);
      assert.ok(inLine(world, world.earlier), `${what}: the maker continued from the line as the forge held it`);
    },
  },
  {
    row: 'the line, at a head no pull request from it holds | closed without merging, none open or merged', columns: COLUMNS,
    arrange: (world) => {
      const closedAt = pushLine(world, 'Work a closed pull request held.');
      world.earlier = pushLine(world, 'Work pushed after it closed.', closedAt);
      return { pullRequests: [pullOf(world, 101, closedAt, { closed: true })] };
    },
    check: async (world, what) => {
      await startedFrom(world, world.earlier, what);
      assert.ok(inLine(world, world.earlier), `${what}: the maker continued from the line as the forge held it`);
    },
  },
  {
    row: 'any, on a card in review or in the owner\'s column | closed without merging, with directories `R-WORK-56` has not yet removed', columns: ['Review', 'Owner'],
    arrange: (world) => {
      world.leftover = leftover(world);
      return { pullRequests: [pullOf(world, 101, 'c'.repeat(40), { closed: true })] };
    },
    check: async (world, what) => {
      assert.equal(existsSync(world.leftover), false, `${what}: the card's directories were removed`);
      const events = world.events();
      const removed = events.findIndex((event) => event.event === 'workspace.removed' && String(event.path).includes(join('scratch', world.line)));
      const dispatched = events.findIndex((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer');
      assert.ok(removed !== -1 && removed < dispatched, `${what}: the removal came first, then the maker`);
      await startedFrom(world, mainHead(world), what);
    },
  },
  {
    row: 'any, on a card in Ready or in coding | closed without merging, with directories of an earlier attempt still at their paths', columns: ['Ready', 'Coding'],
    arrange: (world) => {
      world.leftover = leftover(world);
      worktreeAt(world.consumer, join(world.workspaceRoot, world.topic(world.number)), world.line);
      gitIn(join(world.workspaceRoot, world.topic(world.number)), 'commit', '-q', '--allow-empty', '-m', 'An earlier attempt.');
      return { pullRequests: [pullOf(world, 101, 'c'.repeat(40), { closed: true })] };
    },
    check: async (world, what) => {
      assert.equal(existsSync(world.leftover), true, `${what}: nothing was removed under R-WORK-56`);
      await startedFrom(world, mainHead(world), what);
    },
  },
  {
    row: 'any | two or more open', columns: COLUMNS,
    arrange: (world) => ({ pullRequests: [pullOf(world, 101, 'a'.repeat(40)), pullOf(world, 102, 'b'.repeat(40))] }),
    check: (world, what) => escalatedNaming(world, ['#101', '#102'], what),
  },
  {
    row: 'any, on a card in Ready or in coding | one merged', columns: ['Ready', 'Coding'],
    arrange: (world) => ({ pullRequests: [pullOf(world, 101, 'a'.repeat(40), { merged: true })] }),
    check: (world, what) => escalatedNaming(world, ['#101'], what),
  },
  {
    row: 'a read of the line of work, or of its pull requests, that fails | —', columns: COLUMNS,
    arrange: (world) => {
      answering(world, (args, forge) => (pullRead(world, args) && !world.readable ? failedRead('gh: HTTP 502') : forge()));
    },
    check: async (world, what, answer) => {
      assert.equal(world.makers().length, 0, `${what}: no maker was dispatched`);
      assert.ok(answer.text.includes(`#${world.number}`) && answer.text.includes(`the pull requests from branch ${world.line}`), `${what}: the card and the read are named: ${answer.text}`);
      assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `${what}: nothing was escalated`);
      world.readable = true;
      await world.start();
      assert.equal(world.makers().length, 1, `${what}: a later pull read the forge again and dispatched the maker`);
    },
  },
];

// proves R-WORK-57, R-WORK-63, R-WORK-64, R-WORK-65, R-WORK-66
test('every in-scope row of where an answered card\'s maker starts holds in each column it names, through once', async (t) => {
  for (const { row, columns, arrange, beforeAgent, check } of ROWS) {
    for (const column of columns) {
      await t.test(`${row} / ${column}`, async (t) => {
        let world;
        world = answeredWorld(t, { column, beforeAgent: (request) => beforeAgent?.(request, world) });
        world.seed(arrange(world) ?? {});
        const answer = await world.start();
        assert.deepEqual(world.fixtureErrors, [], `${row} / ${column}: the logical collaborators completed`);
        await check(world, `${row} / ${column}`, answer);
      });
    }
  }
});

/** The events `world`'s record holds under its card, each with its line in the record. */
const recorded = (world) => world.events().map((event, line) => ({ ...event, line })).filter((event) => event.card === world.number);

/** The maker instruction `world`'s `n`th maker was given. */
const instructionOf = (world, n = 0) => world.makers()[n].input;

// proves R-ESCALATE-31, R-ESCALATE-30
test('every maker dispatched after the answers is given each answered escalation oldest first, with its category, reason and answer, and no comment outside an answer', async (t) => {
  const issue = issueOf(10, [
    { category: 'ambiguous', reason: 'Which colour should the widget turn?', answer: [by('williacj', 'Blue.'), by('stranger', 'Red, says a reader.')], after: [by('williacj', 'Written after the first answer.')] },
    { category: 'critical', reason: 'The widget overheats.', answer: [by('williacj', 'Cap it at 40 degrees.')] },
  ]);
  const world = answeredWorld(t, { issue });

  await world.start();

  const instruction = instructionOf(world);
  const first = instruction.indexOf('Escalation 1 (ambiguous): Which colour should the widget turn?');
  const second = instruction.indexOf('Escalation 2 (critical): The widget overheats.');
  assert.ok(first !== -1 && second > first, `both escalations, oldest first: ${instruction}`);
  assert.ok(instruction.indexOf('Blue.') > first && instruction.indexOf('Blue.') < second, 'the first answer follows the first escalation');
  assert.ok(instruction.indexOf('Cap it at 40 degrees.') > second, 'the second answer follows the second escalation');
  assert.ok(!instruction.includes('Red, says a reader.'), 'a comment by an account without write access is no part of the answer');
  assert.ok(!instruction.includes('Written after the first answer.'), 'a comment written after the label\'s removal is no part of that answer');
});

// proves R-ESCALATE-31, R-ESCALATE-11
test('an answer made by removing the label alone, and a label a person added and removed with no escalation Rigger raised, are each given as removing the label alone', async (t) => {
  for (const [what, escalation, named] of [
    ['an escalation answered by the removal alone', { category: 'ambiguous', reason: 'Which colour should the widget turn?' }, 'Escalation 1 (ambiguous): Which colour should the widget turn?'],
    ['a label a person added and removed', {}, 'Escalation 1: the escalation label was added by hand, with no escalation Rigger raised, so it has no category or reason.'],
  ]) {
    await t.test(what, async (t) => {
      const world = answeredWorld(t, { issue: issueOf(10, [escalation]) });

      await world.start();

      assert.equal(world.makers().length, 1, what);
      const instruction = instructionOf(world);
      assert.ok(instruction.includes(`${named}\nThe owner answered by removing the label alone.`), `${what}: ${instruction}`);
    });
  }
});

// proves R-ESCALATE-31
test('before L3 dispatches a maker for an answered card, the record holds escalation.answers naming that dispatch and each answer it carries', async (t) => {
  const world = answeredWorld(t, { issue: issueOf(10, [ANSWERED, { category: 'critical', reason: 'The widget overheats.' }]) });

  await world.start();

  const events = recorded(world);
  const dispatched = events.find((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer');
  const answers = events.filter((event) => event.event === 'escalation.answers' && event.dispatch === dispatched.dispatch);
  assert.equal(answers.length, 1, JSON.stringify(events));
  assert.deepEqual(answers[0].answers, [1, 2]);
  assert.ok(answers[0].line < dispatched.line, 'recorded before L3\'s dispatch');
});

// proves R-ESCALATE-11
test('two removals of the escalation label the forge gives the same time are named apart, by their ordinals among the removals', async (t) => {
  const world = answeredWorld(t, { issue: issueOf(10, [ANSWERED, { category: 'critical', reason: 'The widget overheats.' }]) });
  const { events } = issueOf(10, [ANSWERED, { category: 'critical', reason: 'The widget overheats.' }]);
  assert.equal(events.filter(({ kind }) => kind === 'unlabeled').length, 2, 'two removals, which the fake forge gives one time');

  await world.start();

  const first = recorded(world).find((event) => event.event === 'escalation.answers');
  assert.deepEqual(first.answers, [1, 2], 'the first read names each answer by its own ordinal');
  assert.equal(first.dispatch, null, 'the read that first showed the answers recorded them');
});

/**
 * A Review card with pull request 101 open at a head the forge holds, its reviewer's marker
 * `current` governing there and `earlier` rulings standing at other heads, its rounds three.
 */
function reviewWorld(t, { current, earlier = [], events = [], plan = { engineer: { push: true } }, beforeAgent, issue } = {}) {
  let world;
  world = answeredWorld(t, { column: 'Review', plan, beforeAgent: (request) => beforeAgent?.(request, world), ...(issue === undefined ? {} : { issue }) });
  const head = pushLine(world);
  const comments = [...earlier.map((each, at) => ruling(world, { head: String(at + 1).repeat(40), verdict: 'needs revision', ...each })), ruling(world, { head, ...current })];
  world.seed({ pullRequests: [{ number: 101, head: world.line, sha: head, base: 'main', diff: '', mergeBase: mainHead(world), comments }] });
  recordBefore(world, events);
  return Object.assign(world, { head });
}

/** The three rounds a card's judges ruled before the answer, each at a head of its own, under dispatch ids the record starts. */
const SPENT = [{ dispatch: dispatchId(1) }, { dispatch: dispatchId(2) }];
const STARTED = [dispatchId(1), dispatchId(2), dispatchId(3)].map((dispatch) => ({ layer: 'L1', dispatch, event: 'dispatch.start', command: 'claude', timeout: 1 }));

// proves R-LOOP-30
test('an answered Review card whose rounds were all spent before the answer is continued on a needs-revision verdict, and the rounds its judges ruled before a maker exited spend none', async (t) => {
  const world = reviewWorld(t, {
    current: { verdict: 'needs revision', dispatch: dispatchId(3) }, earlier: SPENT, events: STARTED,
    beforeAgent: (request, world) => (/as the maker for card/.test(request.input) ? undefined : ruleAs(world, request, 'needs revision')),
  });

  const first = await world.start();

  assert.equal(world.makers().length, 1, first.text);
  assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'nothing was escalated');
  const ruled = recorded(world).filter((event) => event.event === 'marker.read' && event.verdict === 'needs revision' && event.head !== world.head);
  assert.ok(ruled.length > 0, `the judges ruled again at the maker's new head: ${first.text}`);

  // Four rounds stand, three ruled before the maker exited: the one after it spends one of three.
  const second = await world.start();

  assert.equal(world.makers().length, 2, `a second continuing maker, with one round spent: ${second.text}`);
  assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'nothing was escalated');
});

// proves R-LOOP-30, R-ESCALATE-34
test('an answered card\'s ruling under a marker with no dispatch id, or one whose id has no start in the record, comes before the answer: it spends no round, and a critical one escalates nothing', async (t) => {
  const exited = [
    { layer: 'L2', event: 'escalation.answers', answers: [1] },
    { layer: 'L2', dispatch: dispatchId(9), event: 'escalation.answers', answers: [1] },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.start', command: 'claude', timeout: 1 },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.end', exit: 0, ms: 1 },
  ];
  for (const [what, marker] of [['no dispatch id', {}], ['a dispatch id with no start', { dispatch: dispatchId(7) }]]) {
    for (const verdict of ['needs revision', 'critical']) {
      await t.test(`${what}, ${verdict}`, async (t) => {
        const world = reviewWorld(t, { current: { verdict, ...marker }, earlier: [marker, marker], events: exited });

        const answer = await world.start();

        assert.equal(world.makers().length, 1, `${what}, ${verdict}: the maker continued the card: ${answer.text}`);
        assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `${what}, ${verdict}: nothing was escalated`);
        assert.ok(instructionOf(world).includes(`reviewer: ${verdict}`), `${what}, ${verdict}: the maker was given the verdict`);
      });
    }
  }
});

// proves R-ESCALATE-34, R-ESCALATE-6
test('an answered card\'s fault that must not merge, ruled before the answer, continues the card given that verdict; one ruled after the continuing maker exited escalates it as critical', async (t) => {
  const world = reviewWorld(t, {
    current: { verdict: 'critical', dispatch: dispatchId(3) }, events: STARTED,
    beforeAgent: (request, world) => (/as the maker for card/.test(request.input) ? undefined : ruleAs(world, request, 'critical')),
  });

  const first = await world.start();

  assert.equal(world.makers().length, 1, first.text);
  assert.ok(instructionOf(world).includes('reviewer: critical'), 'the maker was given the critical verdict');
  assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `the critical ruling before the answer escalated nothing: ${first.text}`);

  const answer = await world.start();

  assert.equal(world.makers().length, 1, `no maker after the critical ruling: ${answer.text}`);
  const held = await cardOf(world);
  assert.ok(held.labels.includes(ESCALATED), `the critical ruling after the maker's exit escalated the card: ${answer.text}`);
  assert.match(held.comments.at(-1), /^Rigger escalates card #10 to the owner \(critical\)\./);
  const escalation = held.comments.filter((body) => body.startsWith('Rigger escalates card #10'));
  assert.equal(escalation.length, 2, 'the escalation before the answer, and the critical one after it');
});

// proves R-WORK-57
test('an answered Review card whose judges are all sound at its head is answered as a sound card at the merge base', async (t) => {
  for (const [what, issue] of [['answered', issueOf(10, [ANSWERED])], ['never escalated', issueOf(10, [])]]) {
    await t.test(what, async (t) => {
      const world = reviewWorld(t, { current: { verdict: 'sound', dispatch: dispatchId(3) }, events: STARTED, issue });

      await world.start();

      assert.equal(world.makers().length, 0, what);
      assert.equal((await cardOf(world)).column, 'Owner', `${what}: every agent judge sound moves the card to the owner`);
    });
  }
});

/** Has `world`'s forge fail the timeline read of its card's issue, and its label-change read too where `labels` fails. */
function failingAnswerReads(world, { labels }) {
  answering(world, (args, forge) => {
    if (world.readable) return forge();
    if (args.some((arg) => arg.includes('timelineItems('))) return failedRead('gh: HTTP 502 on the timeline');
    if (labels && args.some((arg) => arg.includes(`issues/${world.number}/events`))) return failedRead('gh: HTTP 502 on the events');
    return forge();
  });
}

/** Whether `world`'s run closed admission for a hold. */
const held = (world) => world.events().some((event) => event.event === 'admission.close' && event.kind === 'hold');

// proves R-ESCALATE-33
test('where the owner\'s answer cannot be read, a card that would be refused or whose rounds are spent gets no maker, names the card and the read, escalates nothing, holds nothing, and is read again at a later pull', async (t) => {
  for (const what of ['would be refused', 'rounds spent']) {
    await t.test(what, async (t) => {
      let world;
      if (what === 'would be refused') {
        world = answeredWorld(t);
        pushLine(world);
      } else world = reviewWorld(t, { current: { verdict: 'needs revision', dispatch: dispatchId(3) }, earlier: SPENT, events: STARTED });
      failingAnswerReads(world, { labels: false });

      const answer = await world.start();

      assert.equal(world.makers().length, 0, `${what}: no maker`);
      assert.ok(answer.text.includes(`card #${world.number}`) && answer.text.includes(`issue #${world.number}'s timeline`), `${what}: the card and the read are named: ${answer.text}`);
      assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `${what}: nothing was escalated`);
      assert.equal(held(world), false, `${what}: no hold`);

      world.readable = true;
      await world.start();

      assert.equal(world.makers().length, 1, `${what}: a later pull read the answer and dispatched the maker`);
    });
  }
});

// proves R-ESCALATE-33
test('a never-escalated Ready card the forge holds nothing for is dispatched where its timeline read fails and its label changes show no escalation label, and waits where both reads fail', async (t) => {
  await t.test('the label changes read', async (t) => {
    const world = answeredWorld(t, { issue: issueOf(10, []) });
    failingAnswerReads(world, { labels: false });

    await world.start();

    assert.equal(world.makers().length, 1, 'dispatched as at the merge base');
  });
  await t.test('both reads fail', async (t) => {
    const world = answeredWorld(t, { issue: issueOf(10, []) });
    failingAnswerReads(world, { labels: true });

    const answer = await world.start();

    assert.equal(world.makers().length, 0, 'no maker');
    assert.ok(answer.text.includes('card #10') && answer.text.includes('issue #10\'s timeline') && answer.text.includes('label changes'), answer.text);
    assert.equal(held(world), false, 'no hold');
    world.readable = true;
    await world.start();
    assert.equal(world.makers().length, 1, 'a later pull read again and dispatched the maker');
  });
});

// proves R-WORK-64, R-WORK-55
test('an answered card a maker has exited for since the answer, whose line of work the forge holds with no open pull request, is refused and escalated as at the merge base', async (t) => {
  const world = answeredWorld(t);
  pushLine(world);
  recordBefore(world, [
    { layer: 'L2', event: 'escalation.answers', answers: [1] },
    { layer: 'L2', dispatch: dispatchId(9), event: 'escalation.answers', answers: [1] },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.start', command: 'claude', timeout: 1 },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.end', exit: 0, ms: 1 },
  ]);

  await world.start();

  assert.equal(world.makers().length, 0);
  const card = await cardOf(world);
  assert.ok(card.labels.includes(ESCALATED));
  assert.ok(card.comments.at(-1).includes(world.line), card.comments.at(-1));
});

// proves R-WORK-64
test('an answered card whose only maker since the answer never started, its end carrying a reason and no exit code, has its maker dispatched again', async (t) => {
  const world = answeredWorld(t);
  pushLine(world);
  recordBefore(world, [
    { layer: 'L2', event: 'escalation.answers', answers: [1] },
    { layer: 'L2', dispatch: dispatchId(9), event: 'escalation.answers', answers: [1] },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.start', command: 'claude', timeout: 1 },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.end', reason: 'spawn claude ENOENT', ms: 1 },
  ]);

  await world.start();

  assert.equal(world.makers().length, 1);
  assert.equal((await cardOf(world)).labels.includes(ESCALATED), false);
});

// proves R-WORK-55
test('a never-escalated Ready card whose line of work the forge holds is refused and escalated, and an answered Ready card with one open pull request is refused, as at the merge base', async (t) => {
  for (const [what, issue, arrange, named] of [
    ['never escalated, its line held', issueOf(10, []), (world) => { pushLine(world); }, 'rigger-10'],
    ['answered, one open pull request', issueOf(10, [ANSWERED]), (world) => ({ pullRequests: [{ number: 101, head: world.line, sha: pushLine(world), base: 'main', diff: '', comments: [] }] }), 'rigger-10'],
  ]) {
    await t.test(what, async (t) => {
      const world = answeredWorld(t, { issue });
      world.seed(arrange(world) ?? {});

      await world.start();

      assert.equal(world.makers().length, 0, what);
      const card = await cardOf(world);
      assert.ok(card.labels.includes(ESCALATED), what);
      assert.ok(card.comments.at(-1).includes(named), `${what}: ${card.comments.at(-1)}`);
    });
  }
});

// proves R-ESCALATE-10
test('a card carrying the escalation label is dispatched nothing, whatever the forge holds', async (t) => {
  for (const [what, arrange] of [
    ['nothing', () => {}],
    ['its line of work', (world) => { pushLine(world); }],
    ['one open pull request', (world) => {
      const head = pushLine(world);
      return { pullRequests: [{ number: 101, head: world.line, sha: head, base: 'main', diff: '', comments: [ruling(world, { head, verdict: 'needs revision' })] }] };
    }],
  ]) {
    for (const column of COLUMNS) {
      await t.test(`${what} / ${column}`, async (t) => {
        const issue = { ...issueOf(10, [ANSWERED]), labels: ['type:change', ESCALATED] };
        issue.events.push({ kind: 'labeled', label: ESCALATED, actor: 'rigger-bot', after: issue.comments.length });
        const world = answeredWorld(t, { column, issue, labels: ['type:change', ESCALATED] });
        world.seed(arrange(world) ?? {});

        await world.start();

        assert.deepEqual(world.requests, [], `${what} / ${column}: nothing dispatched`);
        assert.equal(recorded(world).filter((event) => event.layer === 'L3' && event.event === 'dispatch').length, 0);
      });
    }
  }
});
