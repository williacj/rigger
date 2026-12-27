// ABOUTME: Proves that once the owner answers a card's escalation, `once` continues the card on the
// line of work the forge holds, gives each maker the answers, orders rulings against the answer, and
// waits where the answer cannot be read, over real git, the fake forge and logical agents.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { readFileSync } from 'node:fs';

import { cloneInto, gitIn, worktreeAt } from './git-repository.mjs';
import {
  ANSWERED, ESCALATED, PERMISSIONS, answeredWorld, answering, by, cardOf, dispatchId, failedRead, inLine, issueOf, mainHead,
  answerLater, editAnswer, moving, permitAgain, pushLine, recordBefore, lineHead, ruleAs, ruling,
} from './answered-escalation-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { markerComment } from './fake-repository.mjs';
import { ADMITTED, card as boardCard } from './verb-consumer.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { actionIdentity, nextAction } from '../src/workflow/next-action.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { untilBackstop } from './process-fixtures.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import rigger from '../rigger.config.mjs';
import { LINE_MOVED } from '../src/execution/workspace.mjs';
import { LINE_DELETED } from '../src/execution/workspace.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { boardOf, handleOn } from './loop-world.mjs';
import { optionalRun } from './optional-config-world.mjs';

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
async function startedFrom(world, start, what, cause) {
  assert.equal(world.makers().length, 1, `${what}: one maker was dispatched`);
  assert.equal(world.makers()[0].head, start, `${what}: the maker's workspace started at ${start}`);
  const [moved] = transitionsOf(world).filter(({ to }) => to === 'coding');
  const from = { Ready: 'ready', Coding: undefined, Review: 'review', Owner: 'owner' }[world.column];
  if (from === undefined) assert.equal(moved, undefined, `${what}: a Coding card moves nowhere to start`);
  else {
    assert.equal(moved?.from, from, `${what}: the move to coding is recorded from the column the card was in`);
    if (cause !== undefined) assert.equal(moved.cause, cause[from], `${what}: the move is recorded as ${cause[from]}`);
  }
  const held = await cardOf(world);
  assert.equal(held.pulls.filter((pull) => !pull.closed && !pull.merged).length, 1, `${what}: the forge holds one open pull request from the line`);
  assert.equal(held.column, 'Review', `${what}: the card moved to Review`);
}

/** The transitions `world`'s record holds under its card, in order. */
const transitionsOf = (world) => world.events().filter((event) => event.event === 'transition' && event.card === world.number);

/** How a move into coding is recorded for a maker that starts again from the beginning, and for one that continues the line, by the column it leaves. */
const RESTARTED = { ready: 'claimed', review: 'redone', owner: 'continuedFromOwner' };
const RESUMED = { ready: 'claimed', review: 'continued', owner: 'continuedFromOwner' };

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
 * The three git commands a maker restarting `world`'s card is told to run, in order, once its
 * instruction is seen to hold the text card #2160 gives, for a branch whose name bash reads as it is.
 */
function restartCommands({ input }, { line, earlier }) {
  const commands = [`git fetch origin refs/heads/${line}`, `git merge -s ours --no-edit ${earlier}`, `git push origin refs/heads/${line}:refs/heads/${line}`];
  const [fetch, merge, push] = commands;
  const text = `This attempt starts the card's work again from the beginning. The forge still holds an earlier \`${line}\`, at \`${earlier}\`. Before you change anything, put its commits beneath your work without its files: run \`${fetch}\`, then \`${merge}\`. Push your work with \`${push}\`. Where the fetch or the merge fails, or the forge refuses the push because \`${line}\` moved, stop: push nothing further, replace nothing there, and escalate the card as ambiguous, naming \`${earlier}\` and what the forge now holds at \`${line}\`.`;
  assert.ok(input.split('\n').includes(text), `the maker is told how to start over the earlier line: ${input}`);
  return commands;
}

/**
 * Runs `command`, one `restartCommands` answered, in the workspace of `request`'s maker. It holds nothing
 * bash reads otherwise, so its words are git's arguments; `test/command-gate.test.mjs` gives such commands to bash.
 */
function runNamed({ cwd }, command) {
  const [, subcommand, ...rest] = command.split(' ');
  const run = { fetch: () => gitIn(cwd, 'fetch', ...rest), merge: () => gitIn(cwd, 'merge', ...rest), push: () => gitIn(cwd, 'push', ...rest) };
  run[subcommand]();
}

/**
 * Each row of `### R-WORK-57` that is in scope, named by its first two cells, with the columns it
 * holds in, how its forge is arranged before the run, and what holds after it.
 */
const ROWS = [
  {
    row: 'nothing | none', columns: COLUMNS,
    arrange: () => {},
    check: (world, what) => startedFrom(world, mainHead(world), what, RESTARTED),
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
    // The maker does what its instruction says, so its line holds the earlier one's commits.
    beforeAgent: (request, world) => {
      if (judging(request)) return;
      const [fetch, merge, push] = restartCommands(request, world);
      runNamed(request, fetch);
      runNamed(request, merge);
      gitIn(request.cwd, 'commit', '-q', '--allow-empty', '-m', 'The work, from the beginning.');
      runNamed(request, push);
    },
    check: async (world, what) => {
      await startedFrom(world, mainHead(world), what, RESTARTED);
      assert.ok(inLine(world, world.earlier), `${what}: the new line of work holds the earlier one's commits`);
      const closed = (await cardOf(world)).pulls.find((pull) => pull.number === 101);
      assert.equal(closed.sha, world.earlier, `${what}: the closed pull request still holds the earlier head`);
    },
  },
  {
    row: 'the line, at a head no pull request from it holds | none', columns: COLUMNS,
    arrange: (world) => { world.earlier = pushLine(world); },
    check: async (world, what) => {
      await startedFrom(world, world.earlier, what, RESUMED);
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
      await startedFrom(world, world.earlier, what, RESUMED);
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
      const removed = events.findIndex((event) => event.event === 'workspace.removed' && event.path === dirname(world.leftover));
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
      world.earlier = pushLine(world);
      world.failing = 'pulls';
      answering(world, (args, forge) => {
        if (world.failing === 'pulls' && pullRead(world, args)) return failedRead('gh: HTTP 502 on the pull requests');
        if (world.failing === 'head' && args.some((arg) => arg.includes('ref(qualifiedName:'))) return failedRead('gh: HTTP 502 on the head');
        return forge();
      });
    },
    check: async (world, what, answer) => {
      assert.equal(world.makers().length, 0, `${what}: no maker was dispatched while the pull requests could not be read`);
      assert.ok(answer.text.includes(`#${world.number}`) && answer.text.includes(`the pull requests from branch ${world.line}`), `${what}: the card and the read are named: ${answer.text}`);
      world.failing = 'head';
      const head = await world.start();
      assert.equal(world.makers().length, 0, `${what}: no maker was dispatched while the line's head could not be read`);
      assert.ok(head.text.includes(`card #${world.number}`) && head.text.includes(`branch ${world.line}'s head`), `${what}: the card and the read are named: ${head.text}`);
      assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `${what}: nothing was escalated`);
      world.failing = undefined;
      await world.start();
      assert.equal(world.makers().length, 1, `${what}: a later pull read the forge again and dispatched the maker`);
    },
  },
];

// proves R-WORK-56, R-WORK-57, R-WORK-63, R-WORK-65, R-WORK-84
test('every in-scope row of where an answered card\'s maker starts holds in each column it names, through once', async (t) => {
  for (const { row, columns, arrange, beforeAgent, check } of ROWS) {
    for (const column of columns) {
      await t.test(`${row} / ${column}`, async (t) => {
        let world;
        world = answeredWorld(t, { column, beforeAgent: (request) => beforeAgent?.(request, world) });
        world.column = column;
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

/** A judge's request, as `answeredWorld` records each agent's. */
const judging = (request) => !/as the maker for card/.test(request.input);

/** The two escalations of card 10 the owner answered, with comments outside either answer. */
const TWO_ANSWERED_ESCALATIONS = [
  { category: 'ambiguous', reason: 'Which colour should the widget turn?', answer: [by('williacj', 'Blue.'), by('stranger', 'Red, says a reader.')], after: [by('williacj', 'Written after the first answer.')] },
  { category: 'critical', reason: 'The widget overheats.', answer: [by('williacj', 'Cap it at 40 degrees; keep $& and $$ as written.')] },
];
const TWO_ANSWERED = issueOf(10, TWO_ANSWERED_ESCALATIONS);

/**
 * Asserts `instruction` gives both of `TWO_ANSWERED`'s escalations, oldest first, each with its
 * category, reason and answer, and neither comment outside an answer.
 */
function givenBothAnswers(instruction, what) {
  const first = instruction.indexOf('Escalation 1 (ambiguous): Which colour should the widget turn?');
  const second = instruction.indexOf('Escalation 2 (critical): The widget overheats.');
  assert.ok(first !== -1 && second > first, `${what}: both escalations, oldest first: ${instruction}`);
  assert.ok(instruction.indexOf('Blue.') > first && instruction.indexOf('Blue.') < second, `${what}: the first answer follows the first escalation`);
  assert.ok(instruction.indexOf('Cap it at 40 degrees; keep $& and $$ as written.') > second, `${what}: the second answer follows the second escalation, as its comment holds it: ${instruction}`);
  assert.ok(!instruction.includes('Red, says a reader.'), `${what}: a comment by an account without write access is no part of the answer: ${instruction}`);
  assert.ok(!instruction.includes('Written after the first answer.'), `${what}: a comment written after the label's removal is no part of that answer`);
}

/** Asserts that, before L3 dispatched each maker `world` recorded, the record held `escalation.answers` naming that dispatch and `ordinals`. */
function answersRecordedBefore(world, ordinals, what) {
  const events = recorded(world);
  const makers = events.filter((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer');
  assert.ok(makers.length > 0, `${what}: a maker was dispatched`);
  for (const maker of makers) {
    const named = events.filter((event) => event.event === 'escalation.answers' && event.dispatch === maker.dispatch);
    assert.equal(named.length, 1, `${what}: one record names maker ${maker.dispatch}`);
    if (ordinals !== undefined) assert.deepEqual(named[0].answers, ordinals, `${what}: the record names each answer the maker carries`);
    assert.ok(named[0].line < maker.line, `${what}: recorded before L3 dispatched maker ${maker.dispatch}`);
  }
}

/** The minimal config with a required provisioning step every change card runs before its maker. */
function provisioned() {
  const settings = minimalConfig();
  return { ...settings, kinds: { change: { ...settings.kinds.change, provisioning: ['prepare'] } }, provisioning: { prepare: { run: 'true', required: true } } };
}

/**
 * A card in `column` with pull request 101 open at a head the forge holds, its reviewer's marker
 * `current` governing there, the owner's marker `owner` beside it where given, and `earlier`
 * rulings standing at other heads, under `settings`, the minimal config by default, whose rounds are three.
 */
function reviewWorld(t, { column = 'Review', current, owner, earlier = [], events = [], plan = { engineer: { push: true } }, beforeAgent, issue, settings, mergeable } = {}) {
  let world;
  world = answeredWorld(t, { column, plan, beforeAgent: (request) => beforeAgent?.(request, world), ...(issue === undefined ? {} : { issue }), ...(settings === undefined ? {} : { settings }) });
  const head = pushLine(world);
  const comments = [...earlier.map((each, at) => ruling(world, { head: String(at + 1).repeat(40), verdict: 'needs revision', ...each })), ruling(world, { head, ...current }),
    ...(owner === undefined ? [] : [markerComment({ card: world.number, pull: 101, head, body: ADMITTED, role: 'owner', items: ['unmet'], ...owner })])];
  world.seed({ pullRequests: [{ number: 101, head: world.line, sha: head, base: 'main', diff: '', mergeBase: mainHead(world), comments }],
    ...(mergeable === undefined ? {} : { mergeable: { 101: mergeable } }) });
  recordBefore(world, events);
  return Object.assign(world, { head, column });
}

/** Two rounds a card's judges ruled before the answer, each at a head of its own, and the dispatch starts the record holds for them and the current ruling, all before the answer. */
const SPENT = [{ dispatch: dispatchId(1) }, { dispatch: dispatchId(2) }];
const STARTED = [dispatchId(1), dispatchId(2), dispatchId(3)].map((dispatch) => ({ layer: 'L1', dispatch, event: 'dispatch.start', command: 'claude', timeout: 1 }));

/** Has the judge handed `request` rule `verdict` on the head it was dispatched at, under its own dispatch id. */
const rulingAs = (verdict) => (request, world) => (judging(request) ? ruleAs(world, request, verdict) : undefined);

/** `TWO_ANSWERED`'s first escalation alone, whose second the owner answers after Rigger's facts read the issue. */
const FIRST_ANSWERED = issueOf(10, [TWO_ANSWERED_ESCALATIONS[0]]);

/** Has `world`'s owner answer `TWO_ANSWERED`'s second escalation once the claim moves the card, after the facts read and before the maker's composition read. */
function answeredOnClaim(world) {
  let added = false;
  answering(world, async (args, forge) => {
    const answer = await forge();
    if (!added && moving(args)) {
      added = true;
      answerLater(world, TWO_ANSWERED_ESCALATIONS[1]);
    }
    return answer;
  });
}

// proves R-ESCALATE-31, R-ESCALATE-30
test('every maker dispatched after the answers, fresh, continuing, after provisioning or retried, is given each answered escalation its composition read holds, oldest first, recorded before its dispatch, and no comment outside an answer', async (t) => {
  await t.test('fresh, then continuing', async (t) => {
    const world = answeredWorld(t, { issue: FIRST_ANSWERED, plan: { engineer: { pr: true } }, beforeAgent: rulingAs('needs revision') });
    answeredOnClaim(world);

    await world.start();
    permitAgain(world);
    await world.start();

    assert.equal(world.makers().length, 2, 'a fresh maker, then a maker continuing its pull request');
    assert.match(instructionOf(world, 1), /This is a continuing attempt on its open pull request/);
    givenBothAnswers(instructionOf(world, 0), 'fresh');
    givenBothAnswers(instructionOf(world, 1), 'continuing');
    answersRecordedBefore(world, [1, 2], 'fresh and continuing');
  });
  await t.test('after a provisioning step', async (t) => {
    const world = answeredWorld(t, { issue: FIRST_ANSWERED, settings: provisioned() });
    answeredOnClaim(world);

    await world.start();

    assert.ok(world.starts.some(({ command }) => command === '/bin/sh'), 'the provisioning step ran before the maker');
    givenBothAnswers(instructionOf(world), 'after provisioning');
    answersRecordedBefore(world, [1, 2], 'after provisioning');
  });
  await t.test('fresh, its first answer given after the facts read', async (t) => {
    const world = answeredWorld(t, { issue: issueOf(10, []) });
    let added = false;
    answering(world, async (args, forge) => {
      const answer = await forge();
      if (!added && moving(args)) {
        added = true;
        answerLater(world, ANSWERED);
      }
      return answer;
    });

    await world.start();

    assert.equal(added, true, 'the first answer was given after the facts read');
    assert.equal(world.makers().length, 1);
    const instruction = instructionOf(world);
    assert.ok(instruction.includes('Escalation 1 (ambiguous): Which colour should the widget turn?') && instruction.includes('Blue, as the brand guide says.'), `the maker is given the first answer: ${instruction}`);
    answersRecordedBefore(world, [1], 'first answer after the facts read');
  });
  await t.test('retried after a maker that never started', async (t) => {
    const { signVerbWorld } = await import('./process-fixtures.mjs');
    const world = await signVerbWorld(t, { numbers: [boardCard(10, 'Ready')], settings: minimalConfig() });
    seedRepositoryAt(join(world.root, 'verb-board.json'), { issues: [TWO_ANSWERED], permissions: PERMISSIONS });
    const original = world.host.spawn.bind(world.host);
    const inputs = [];
    let spawns = 0;
    world.host.spawn = (command, args, options) => {
      spawns += 1;
      if (spawns === 1) throw Object.assign(new Error('controlled provider CLI missing'), { code: 'ENOENT' });
      const child = original(command, args, options);
      const model = world.models.at(-1);
      child.stdin.end = (input) => {
        inputs.push(String(input));
        queueMicrotask(() => model.finish(0));
      };
      return child;
    };

    await world.startVerb().catch(() => {});

    assert.equal(spawns, 2, 'the maker that never started, then the retried one');
    const events = world.events();
    assert.ok(events.some((event) => event.event === 'attempt.decided' && event.decision === 'again'), 'L2 decided the attempt again');
    assert.equal(inputs.length, 1, 'the retried maker received its instruction');
    givenBothAnswers(inputs[0], 'retried');
    const makers = events.map((event, line) => ({ ...event, line })).filter((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer');
    assert.equal(makers.length, 2);
    for (const maker of makers) {
      const named = events.map((event, line) => ({ ...event, line })).filter((event) => event.event === 'escalation.answers' && event.dispatch === maker.dispatch);
      assert.equal(named.length, 1, `retried: one record names maker ${maker.dispatch}`);
      assert.deepEqual(named[0].answers, [1, 2], `retried: the record names each answer maker ${maker.dispatch} carries`);
      assert.ok(named[0].line < maker.line, `retried: recorded before L3 dispatched maker ${maker.dispatch}`);
    }
  });
});

// proves R-ESCALATE-30
test('an answer holding a note block followed by text is given to the next maker whole, as part of the owner\'s answer', async (t) => {
  const answer = [
    '```rigger-escalation', 'category: ambiguous', 'item: 1', 'reason: Which colour should the widget turn?', `dispatch: ${dispatchId(1)}`, '```',
    '', 'Blue, as the brand guide says.',
  ].join('\n');
  const world = answeredWorld(t, { issue: issueOf(10, [{ ...ANSWERED, answer: [by('williacj', answer)] }]) });

  await world.start();

  assert.equal(world.makers().length, 1);
  const instruction = instructionOf(world);
  const escalation = instruction.indexOf('Escalation 1 (ambiguous): Which colour should the widget turn?');
  assert.ok(escalation !== -1 && instruction.indexOf(answer) > escalation, `the maker is given the whole comment as that escalation's answer: ${instruction}`);
});

// proves R-ESCALATE-30, R-ESCALATE-31
test('an answer given or edited after a maker\'s composition read is not given to that maker, and the next maker is given it as its own composition read holds it', async (t) => {
  const world = answeredWorld(t, { issue: FIRST_ANSWERED, plan: { engineer: { pr: true } }, beforeAgent: rulingAs('needs revision') });
  let claimed = false;
  let changed = false;
  // The first timeline read after the claim is the first maker's composition read: once the forge
  // has answered it, and before that maker receives its instruction, the owner edits one answer and gives another.
  answering(world, async (args, forge) => {
    const answer = await forge();
    if (moving(args)) claimed = true;
    else if (claimed && !changed && args.some((arg) => arg.includes('timelineItems('))) {
      changed = true;
      editAnswer(world, 'Blue.', 'Blue, the edited answer, keeping $& and $$ as written.');
      answerLater(world, TWO_ANSWERED_ESCALATIONS[1]);
    }
    return answer;
  });

  await world.start();
  permitAgain(world);
  await world.start();

  assert.equal(changed, true, 'the answers changed after the first composition read');
  assert.equal(world.makers().length, 2, 'a fresh maker, then a continuing one');
  const [first, second] = [instructionOf(world, 0), instructionOf(world, 1)];
  assert.ok(first.includes('Blue.') && !first.includes('the edited answer'), `the first maker has the answer as its composition read held it: ${first}`);
  assert.ok(!first.includes('Escalation 2 (critical)'), 'the first maker is not given the answer given after its composition read');
  assert.ok(second.includes('Blue, the edited answer, keeping $& and $$ as written.') && !second.includes('Blue.\n'), `the next maker is given the edited answer as its comment holds it: ${second}`);
  assert.ok(second.includes('Escalation 2 (critical): The widget overheats.'), 'the next maker is given the later answer');
  answersRecordedBefore(world, undefined, 'each maker');
  const records = recorded(world).filter((event) => event.event === 'escalation.answers' && event.dispatch !== null);
  assert.deepEqual(records.map(({ answers }) => answers), [[1], [1, 2]], 'each maker\'s record names the answers its own composition read held');
});

// proves R-ESCALATE-11, R-ESCALATE-31
test('an answer made by removing the label alone, where Rigger or a person added it, is given as removing the label alone', async (t) => {
  for (const [what, escalation, named] of [
    ['Rigger added the label', { category: 'ambiguous', reason: 'Which colour should the widget turn?' }, 'Escalation 1 (ambiguous): Which colour should the widget turn?'],
    ['a person added the label, with no escalation Rigger raised', {}, 'Escalation 1: the escalation label was added by hand, with no escalation Rigger raised, so it has no category or reason.'],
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

test('two removals of the escalation label the forge gives the same time are named apart, by their ordinals among the removals', async (t) => {
  const issue = issueOf(10, [ANSWERED, { category: 'critical', reason: 'The widget overheats.' }]);
  assert.equal(issue.events.filter(({ kind }) => kind === 'unlabeled').length, 2, 'two removals, which the fake forge gives one time');
  const world = answeredWorld(t, { issue });

  await world.start();

  const first = recorded(world).find((event) => event.event === 'escalation.answers');
  assert.deepEqual(first.answers, [1, 2], 'the first read names each answer by its own ordinal');
  assert.equal(first.dispatch, null, 'the read that first showed the answers recorded them');
});

test('two pulls whose reads of one card\'s timeline overlap record each answer\'s first reading once', async () => {
  const settings = minimalConfig();
  const repository = createFakeRepository({ repo: settings.repo, issues: [issueOf(10, [ANSWERED])], permissions: PERMISSIONS });
  const directory = temporaryDirectory('rigger-answer-overlap-');
  const sink = openSink({ directory, run: 'r-overlap', now: () => 0 });
  const record = () => (existsSync(streamPath(directory)) ? readEvents(directory) : []);
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let asked = 0;
  const reads = { ...repository.operations, readIssueTimeline: async (number) => {
    asked += 1;
    await held;
    return repository.operations.readIssueTimeline(number);
  } };
  const cards = [{ ...boardCard(10, settings.board.columns.ready), id: 'item-10' }];
  const decide = (card) => nextAction(card, settings.kinds, undefined, { roles: settings.roles, sink });
  const pull = () => factsCall({ config: settings, reads, decide, answers: { reads, record, sink } })(cards);

  const both = Promise.all([pull(), pull()]);
  await untilBackstop(() => asked >= 2);
  release();
  await both;

  const first = record().filter((event) => event.event === 'escalation.answers' && event.dispatch === null);
  assert.equal(asked, 2, 'both pulls read the timeline');
  assert.equal(first.length, 1, `one record of the answer's first reading: ${JSON.stringify(first)}`);
});

// proves R-LOOP-30
test('an answered Review card whose rounds were all spent before the answer is continued, the rounds ruled before its maker exited spend none, and each round after spends one up to the bound', async (t) => {
  for (const rounds of [3, 1]) {
    await t.test(`rounds ${rounds}`, async (t) => {
      const settings = minimalConfig();
      settings.kinds.change.rounds = rounds;
      // The current round's judge started after the answer and before any maker exits, so it spends none.
      const world = reviewWorld(t, { settings, current: { verdict: 'needs revision', dispatch: dispatchId(4) }, earlier: [...SPENT, { dispatch: dispatchId(3) }], events: [...STARTED,
        { layer: 'L2', event: 'escalation.answers', answers: [1] },
        { layer: 'L1', dispatch: dispatchId(4), event: 'dispatch.start', command: 'claude', timeout: 1 },
      ], beforeAgent: rulingAs('needs revision') });

      const first = await world.start();

      assert.equal(world.makers().length, 1, `the spent rounds ruled before the answer leave the card a maker: ${first.text}`);
      assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'nothing was escalated');
      const maker = recorded(world).find((event) => event.layer === 'L1' && event.event === 'dispatch.end' && event.exit === 0);
      const judged = recorded(world).filter((event) => event.layer === 'L1' && event.event === 'dispatch.start' && event.line > maker.line);
      assert.ok(judged.length > 0, 'a judge started after the maker exited');

      const second = await world.start();

      if (rounds === 3) {
        assert.equal(world.makers().length, 2, `the one round after the maker's exit spends one of three: ${second.text}`);
        assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'nothing was escalated');
      } else {
        assert.equal(world.makers().length, 1, `the one round after the maker's exit spends the one round the kind has: ${second.text}`);
        const card = await cardOf(world);
        assert.ok(card.labels.includes(ESCALATED), 'the card escalated at the bound');
        assert.match(card.comments.at(-1), /^Rigger escalates card #10 to the owner \(ambiguous\)\.\n\n1 of 1 rounds spent\./);
      }
    });
  }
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

// proves R-ESCALATE-34
test('an answered card in review, in coding or in the owner\'s column whose fault that must not merge was ruled before the answer is continued, given that verdict, and escalates nothing', async (t) => {
  for (const [what, options, roles] of [
    ['review, an agent judge', { column: 'Review', current: { verdict: 'critical', dispatch: dispatchId(3) } }, ['reviewer']],
    ['coding, an agent judge', { column: 'Coding', current: { verdict: 'critical', dispatch: dispatchId(3) } }, ['reviewer']],
    ['the owner\'s column, the owner, with no dispatch id', { column: 'Owner', current: { verdict: 'sound', dispatch: dispatchId(3) }, owner: { verdict: 'critical', toSound: 'Make the widget safe.' } }, ['owner']],
    ['the owner\'s column, an agent judge', { column: 'Owner', current: { verdict: 'critical', dispatch: dispatchId(3) } }, ['reviewer']],
    ['the owner\'s column, an agent judge and the owner', { column: 'Owner', current: { verdict: 'critical', dispatch: dispatchId(3) }, owner: { verdict: 'critical', toSound: 'Owner requires a safe shutdown.' } }, ['reviewer', 'owner']],
  ]) {
    await t.test(what, async (t) => {
      const world = reviewWorld(t, { ...options, events: STARTED });

      const answer = await world.start();

      assert.equal(world.makers().length, 1, `${what}: the maker continued the card: ${answer.text}`);
      for (const role of roles) assert.ok(instructionOf(world).includes(`- ${role}: critical`), `${what}: the maker was given ${role}'s critical verdict: ${instructionOf(world)}`);
      if (options.owner !== undefined) assert.ok(instructionOf(world).includes(`to make it sound: ${options.owner.toSound}`), `${what}: and the owner's direction`);
      const card = await cardOf(world);
      assert.equal(card.labels.includes(ESCALATED), false, `${what}: nothing was escalated`);
      assert.equal(card.comments.filter((body) => body.includes('to the owner (critical)')).length, 0, `${what}: no critical escalation comment`);
    });
  }
});

/** The owner's critical marker naming no dispatch, so ruled before any answer, and its required action. */
const OWNER_CRITICAL = { verdict: 'critical', toSound: 'Owner requires a safe shutdown.' };

/** Asserts `world`'s run moved its card from the owner's column to coding, recorded as a continuation from there, and never to review. */
function continuedFromOwner(world, what) {
  const fromOwner = transitionsOf(world).filter(({ from }) => from === 'owner');
  assert.deepEqual(fromOwner.map(({ to, cause }) => ({ to, cause })), [{ to: 'coding', cause: 'continuedFromOwner' }], `${what}: the card left the owner's column for coding alone: ${JSON.stringify(fromOwner)}`);
}

// proves R-ESCALATE-6
test('a card in the owner\'s column with no answered escalation whose owner rules a fault that must not merge is escalated as critical by the loop, naming the owner\'s verdict, beside a reviewer\'s revision or no reviewer marker at the head', async (t) => {
  for (const [what, current] of [['a reviewer\'s revision', { verdict: 'needs revision' }], ['no reviewer marker at the head', { verdict: 'needs revision', head: 'f'.repeat(40) }]]) {
    await t.test(what, async (t) => {
      const world = reviewWorld(t, { column: 'Owner', issue: issueOf(10, []), current, owner: OWNER_CRITICAL });

      const answer = await world.start();

      assert.equal(world.makers().length, 0, `${what}: no maker: ${answer.text}`);
      assert.deepEqual(transitionsOf(world).filter(({ to }) => to === 'review'), [], `${what}: the card did not move to review`);
      const [escalation, ...rest] = world.events().filter(({ event, card }) => event === 'review.escalate' && card === world.number);
      assert.deepEqual(rest, [], `${what}: one escalation`);
      assert.equal(escalation?.category, 'critical', `${what}: escalated as critical: ${answer.text}`);
      assert.equal(escalation.raiser, 'loop', `${what}: raised by the loop`);
      assert.ok(escalation.reason.includes(`owner (critical): ${OWNER_CRITICAL.toSound}`), `${what}: naming the owner's verdict: ${escalation.reason}`);
      const card = await cardOf(world);
      assert.ok(card.labels.includes(ESCALATED), `${what}: the card carries the escalation label`);
      assert.match(card.comments.at(-1), /^Rigger escalates card #10 to the owner \(critical\)\./, what);
    });
  }
});

// proves R-ESCALATE-34
test('an answered card in the owner\'s column whose owner ruled a fault that must not merge before the answer, beside a reviewer\'s revision, has its maker continue it at that pull, given both rulings, and escalates nothing', async (t) => {
  const world = reviewWorld(t, { column: 'Owner', current: { verdict: 'needs revision', dispatch: dispatchId(3) }, owner: OWNER_CRITICAL, events: STARTED });
  const escalations = async () => (await cardOf(world)).comments.filter((body) => body.startsWith('Rigger escalates')).length;
  const before = await escalations();

  const answer = await world.start();

  assert.equal(world.makers().length, 1, `the maker continued the card at the pull that read it in the owner's column: ${answer.text}`);
  continuedFromOwner(world, 'the owner\'s older critical ruling');
  const card = await cardOf(world);
  assert.equal(card.labels.includes(ESCALATED), false, 'nothing was escalated');
  assert.equal(await escalations(), before, 'no escalation comment was added');
  const instruction = instructionOf(world);
  assert.ok(instruction.includes('- owner: critical'), `the maker was given the owner's verdict: ${instruction}`);
  assert.ok(instruction.includes(`to make it sound: ${OWNER_CRITICAL.toSound}`), `the maker was given the owner's required action: ${instruction}`);
  assert.ok(instruction.includes('- reviewer: needs revision'), `the maker was given the reviewer's verdict: ${instruction}`);
  assert.ok(instruction.includes('to make it sound: Make the widget blue.'), `the maker was given the reviewer's required action: ${instruction}`);
});

/** The reviewer's needs-revision marker at `world`'s head ruling the acceptance's coverage insufficient, ruled before the answer, and its coverage reason. */
const UNCOVERED = { verdict: 'needs revision', items: ['unmet'], toSound: 'Document the manual fallback.', coverage: 'insufficient', coverageReason: 'The card also asks for a manual fallback.' };

// proves R-LOOP-6
test('an answered card in the owner\'s column whose owner ruled a fault that must not merge before the answer, beside a reviewer\'s revision ruling the coverage insufficient, has its acceptance returned to its author naming the coverage reason, and no maker at that pull', async (t) => {
  const world = reviewWorld(t, { column: 'Owner', current: { verdict: 'needs revision', dispatch: dispatchId(3) }, owner: OWNER_CRITICAL, events: STARTED });
  world.seed({ pullRequests: [{ number: 101, head: world.line, sha: world.head, base: 'main', diff: '', mergeBase: mainHead(world), comments: [
    markerComment({ card: world.number, pull: 101, head: world.head, body: ADMITTED, dispatch: dispatchId(3), ...UNCOVERED }),
    markerComment({ card: world.number, pull: 101, head: world.head, body: ADMITTED, role: 'owner', items: ['unmet'], ...OWNER_CRITICAL }),
  ] }] });

  const answer = await world.start();

  assert.equal(world.makers().length, 0, `no maker at that pull: ${answer.text}`);
  const [pull] = (await cardOf(world)).pulls;
  const returns = pull.comments.map(({ body }) => body).filter((body) => /^Rigger returns card #10's acceptance to its author/.test(body));
  assert.equal(returns.length, 1, `the acceptance was returned once: ${JSON.stringify(pull.comments.map(({ body }) => body.split('\n')[0]))}`);
  assert.ok(returns[0].includes(`reviewer's reason: ${UNCOVERED.coverageReason}`), `the return names the reviewer's coverage reason: ${returns[0]}`);
  assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'nothing was escalated');
});

// proves R-ESCALATE-34
test('an answered card in the owner\'s column whose agent judge ruled a fault that must not merge before the answer has its maker given that judge\'s verdict and required action', async (t) => {
  const world = reviewWorld(t, { column: 'Owner', current: { verdict: 'critical', dispatch: dispatchId(3) }, events: STARTED });

  const answer = await world.start();

  assert.equal(world.makers().length, 1, `the maker continued the card: ${answer.text}`);
  const instruction = instructionOf(world);
  assert.ok(instruction.includes('- reviewer: critical'), `the maker was given the reviewer's verdict: ${instruction}`);
  assert.ok(instruction.includes('to make it sound: Make the widget safe.'), `the maker was given the reviewer's required action: ${instruction}`);
});

/** An owner's critical marker naming a provider, which the owner's never does (`D24` rule 2), and its required action. */
const OWNER_NAMING = { verdict: 'critical', toSound: 'OWNER-ACTION', provider: 'claude' };

/** Asserts `instruction` holds no part of `OWNER_NAMING`'s marker. */
function givenNoOwner(instruction, what) {
  assert.equal(instruction.includes('- owner:'), false, `${what}: the maker was given no owner verdict: ${instruction}`);
  assert.equal(instruction.includes(OWNER_NAMING.toSound), false, `${what}: the maker was given no owner required action: ${instruction}`);
}

// proves R-ESCALATE-34
test('an answered card in the owner\'s column whose owner marker names a provider, beside a reviewer\'s fault that must not merge ruled before the answer, is continued on the reviewer\'s ruling alone and escalates nothing', async (t) => {
  const world = reviewWorld(t, { column: 'Owner', current: { verdict: 'critical', dispatch: dispatchId(3) }, owner: OWNER_NAMING, events: STARTED });

  const answer = await world.start();

  assert.equal(world.makers().length, 1, `the maker continued the card at that pull: ${answer.text}`);
  continuedFromOwner(world, 'the reviewer\'s older critical ruling');
  assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'nothing was escalated');
  const instruction = instructionOf(world);
  assert.ok(instruction.includes('- reviewer: critical'), `the maker was given the reviewer's ruling: ${instruction}`);
  givenNoOwner(instruction, 'beside the reviewer\'s critical ruling');
});

test('an answered card in the owner\'s column whose owner marker names a provider, beside a reviewer\'s revision, moves to review as with no owner marker, escalating nothing, and the maker a later pull dispatches is given no part of that marker', async (t) => {
  const options = { column: 'Owner', current: { verdict: 'needs revision', dispatch: dispatchId(3) }, events: STARTED };
  for (const [what, owner] of [['no owner marker', undefined], ['an owner marker naming a provider', OWNER_NAMING]]) {
    await t.test(what, async (t) => {
      const world = reviewWorld(t, { ...options, owner });

      const answer = await world.start();

      assert.equal(world.makers().length, 0, `${what}: no maker at that pull: ${answer.text}`);
      assert.deepEqual(transitionsOf(world).map(({ from, to }) => ({ from, to })), [{ from: 'owner', to: 'review' }], `${what}: the card moved to review`);
      assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `${what}: nothing was escalated`);
      assert.equal(world.events().filter(({ event }) => event === 'review.escalate').length, 0, `${what}: no escalation was recorded`);
      if (owner === undefined) return;

      const later = await world.start();

      assert.equal(world.makers().length, 1, `${what}: a later pull dispatched the maker: ${later.text}`);
      givenNoOwner(instructionOf(world), what);
    });
  }
});

test('an answered card in the owner\'s column whose owner marker names a provider, every agent judge sound, stays in the owner\'s column at that pull with no action', async (t) => {
  const world = reviewWorld(t, { column: 'Owner', current: { verdict: 'sound', dispatch: dispatchId(3) }, owner: OWNER_NAMING, events: STARTED });

  const answer = await world.start();

  assert.equal(world.makers().length, 0, `no maker: ${answer.text}`);
  assert.deepEqual(transitionsOf(world), [], 'the card moved nowhere');
  const card = await cardOf(world);
  assert.equal(card.column, 'Owner', 'the card stays in the owner\'s column');
  assert.equal(card.labels.includes(ESCALATED), false, 'nothing was escalated');
});

// proves R-ESCALATE-6, R-ESCALATE-34
test('an answered card\'s fault that must not merge from a judge started after the answer\'s first record escalates it as critical, before or after the continuing maker exits', async (t) => {
  for (const column of ['Review', 'Coding', 'Owner']) {
    await t.test(`${column}, before any maker exits`, async (t) => {
      const world = reviewWorld(t, { column, current: { verdict: 'critical', dispatch: dispatchId(4) }, events: [
        { layer: 'L2', event: 'escalation.answers', answers: [1] },
        { layer: 'L1', dispatch: dispatchId(4), event: 'dispatch.start', command: 'claude', timeout: 1 },
      ] });

      const answer = await world.start();

      assert.equal(world.makers().length, 0, `${column}: no maker: ${answer.text}`);
      const card = await cardOf(world);
      assert.ok(card.labels.includes(ESCALATED), `${column}: escalated: ${answer.text}`);
      assert.match(card.comments.at(-1), /^Rigger escalates card #10 to the owner \(critical\)\./, column);
    });
  }
  await t.test('Review, after the continuing maker exits', async (t) => {
    const world = reviewWorld(t, { current: { verdict: 'critical', dispatch: dispatchId(3) }, events: STARTED, beforeAgent: rulingAs('critical') });

    const first = await world.start();

    assert.equal(world.makers().length, 1, first.text);
    assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `the critical ruling before the answer escalated nothing: ${first.text}`);

    const answer = await world.start();

    assert.equal(world.makers().length, 1, `no maker after the critical ruling: ${answer.text}`);
    const card = await cardOf(world);
    assert.ok(card.labels.includes(ESCALATED), `the critical ruling after the maker's exit escalated the card: ${answer.text}`);
    assert.match(card.comments.at(-1), /^Rigger escalates card #10 to the owner \(critical\)\./);
  });
});

// proves R-ESCALATE-6, R-ESCALATE-34
test('a critical ruling escalates a card whose answer the pull that moved it out of the owner\'s column read, whether or not the read before that judge\'s dispatch fails', async (t) => {
  for (const fails of [false, true]) {
    await t.test(fails ? 'the read before the dispatch fails' : 'every read succeeds', async (t) => {
      const settings = minimalConfig();
      settings.kinds.change.judges = ['reviewer'];
      const world = answeredWorld(t, { column: 'Owner', settings, plan: { engineer: { push: true } }, beforeAgent: rulingAs('critical') });
      const head = pushLine(world);
      world.seed({ pullRequests: [pullOf(world, 101, head)] });
      failingAnswerReads(world, { labels: false });
      world.readable = true;

      const moved = await world.start();

      assert.equal((await cardOf(world)).column, 'Review', `the owed judge moves it to Review: ${moved.text}`);

      world.readable = !fails;
      permitAgain(world);
      const judged = await world.start();

      assert.equal(world.requests.filter(judging).length, 1, `the judge ruled: ${judged.text}`);

      world.readable = true;
      permitAgain(world);
      const answer = await world.start();

      assert.equal(world.makers().length, 0, `no maker after the critical ruling: ${answer.text}`);
      const card = await cardOf(world);
      assert.ok(card.labels.includes(ESCALATED), `the critical ruling escalated the card: ${answer.text}`);
      assert.match(card.comments.at(-1), /^Rigger escalates card #10 to the owner \(critical\)\./);
      assert.deepEqual(firstReadings(world).map(({ answers }) => answers), [[1]], 'the answer is recorded once');
    });
  }
});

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

/** The records of an answer's first reading `world`'s record holds. */
const firstReadings = (world) => recorded(world).filter((event) => event.event === 'escalation.answers' && event.dispatch === null);

// proves R-ESCALATE-33, R-WORK-55
test('where the owner\'s answer cannot be read, a card that would be refused, in coding too, or whose rounds are spent gets no maker, names the card and the read, escalates and holds nothing, and is read again at a later pull', async (t) => {
  for (const what of ['would be refused', 'a plain refusal in coding', 'rounds spent']) {
    await t.test(what, async (t) => {
      let world;
      if (what === 'would be refused') {
        world = answeredWorld(t);
        pushLine(world);
      } else if (what === 'rounds spent') world = reviewWorld(t, { current: { verdict: 'needs revision', dispatch: dispatchId(3) }, earlier: SPENT, events: STARTED });
      else world = reviewWorld(t, { column: 'Coding', current: { verdict: 'sound', dispatch: dispatchId(3) }, events: STARTED, mergeable: 'MERGEABLE' });
      failingAnswerReads(world, { labels: false });

      const answer = await world.start();

      assert.equal(world.makers().length, 0, `${what}: no maker`);
      assert.ok(answer.text.includes(`card #${world.number}`) && answer.text.includes(`issue #${world.number}'s timeline`), `${what}: the card and the read are named: ${answer.text}`);
      assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, `${what}: nothing was escalated`);
      assert.equal(held(world), false, `${what}: no hold`);
      assert.equal(firstReadings(world).length, 0, `${what}: no answer was read`);

      world.readable = true;
      await world.start();

      assert.equal(firstReadings(world).length, 1, `${what}: a later pull read the answer`);
      if (what === 'a plain refusal in coding') assert.equal(world.makers().length, 0, `${what}: the answered card with one open pull request is still refused`);
      else assert.equal(world.makers().length, 1, `${what}: a later pull read the answer and dispatched the maker`);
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

// proves R-WORK-55, R-ESCALATE-12
test('an answered card in coding with one open pull request that codingAnswer refuses reads the owner\'s answer before that refusal is escalated', async (t) => {
  const world = reviewWorld(t, { column: 'Coding', current: { verdict: 'sound', dispatch: dispatchId(3) }, events: STARTED, mergeable: 'MERGEABLE' });

  const answer = await world.start();

  assert.equal(world.makers().length, 0, answer.text);
  await escalatedNaming(world, [world.line], 'the refusal');
  assert.deepEqual(firstReadings(world).map(({ answers }) => answers), [[1]], 'the record shows the answer read before the escalation');
});

// proves R-WORK-58, R-WORK-84
test('an answered card whose maker continues from the line of work the forge holds is recorded as a continuation, and an exit 0 with no open pull request is answered as for a continuing maker', async (t) => {
  const world = answeredWorld(t, { plan: { engineer: { push: true } } });
  const head = pushLine(world);

  const answer = await world.start();

  assert.equal(world.makers().length, 1);
  assert.equal(world.makers()[0].head, head, 'the maker started from the line as the forge held it');
  const maker = recorded(world).find((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'engineer');
  const continued = recorded(world).find((event) => event.event === 'escalation.answers' && event.dispatch === maker.dispatch);
  assert.equal(continued.from, head, 'the record names the head the attempt continues from');
  const card = await cardOf(world);
  assert.equal(card.labels.includes(ESCALATED), false, `not escalated as a maker that started from the beginning: ${answer.text}`);
  assert.equal(card.column, 'Coding', 'the card stays in coding');
  assert.doesNotMatch(answer.text, /started its work from the beginning/);
  const withheld = recorded(world).filter((event) => event.event === 'review.withheld');
  assert.equal(withheld.length, 1);
  assert.match(withheld[0].reason, /no open pull request from its line of work rigger-10/);
});

// proves R-WORK-58, R-WORK-84
test('an answered Ready card whose maker opens the line\'s first pull request at the head it resumed from, committing nothing, moves to review', async (t) => {
  let head;
  const world = answeredWorld(t, { plan: { engineer: {} }, beforeAgent: (request, world) => {
    if (!judging(request)) world.seed({ pullRequests: [pullOf(world, 102, head)] });
  } });
  head = pushLine(world);

  const answer = await world.start();

  assert.equal(world.makers().length, 1, answer.text);
  assert.equal(world.makers()[0].head, head, 'the maker started from the line as the forge held it');
  const card = await cardOf(world);
  assert.equal(card.labels.includes(ESCALATED), false, `the first pull request is work, not an answer of nothing: ${answer.text}`);
  assert.equal(card.column, 'Review', answer.text);
});

/** Whether `args`, a `gh` request, reads an issue's timeline. */
const timelineRead = (args) => args.some((arg) => String(arg).includes('timelineItems('));

/** Has `world`'s forge run `change` once, as it answers the first timeline read after the claim's move: the maker's composition read. */
function onComposition(world, change) {
  let claimed = false;
  let changed = false;
  answering(world, async (args, forge) => {
    const answer = await forge();
    if (moving(args)) claimed = true;
    else if (claimed && !changed && timelineRead(args)) {
      changed = true;
      change();
    }
    return answer;
  });
  return () => changed;
}

// proves R-WORK-84
test('a maker starting again over an earlier line pushes a line that holds the earlier commits, and whose files are the main line\'s and the new work\'s alone', async (t) => {
  for (const moved of [false, true]) {
    await t.test(moved ? 'the main line has since changed the same file' : 'the main line has not moved', async (t) => {
      let pushed;
      const world = answeredWorld(t, { beforeAgent: (request, world) => {
        if (judging(request)) return;
        const [fetch, merge, push] = restartCommands(request, world);
        runNamed(request, fetch);
        runNamed(request, merge);
        writeFileSync(join(request.cwd, 'new.txt'), 'the new work\n');
        gitIn(request.cwd, 'add', 'new.txt');
        gitIn(request.cwd, 'commit', '-q', '-m', 'The work, from the beginning.');
        runNamed(request, push);
        pushed = files(world, world.line);
      } });
      writeFileSync(join(world.consumer, 'widget.txt'), 'first\n');
      gitIn(world.consumer, 'add', 'widget.txt');
      gitIn(world.consumer, 'commit', '-q', '-m', 'A widget.');
      gitIn(world.consumer, 'push', '-q', 'origin', 'main');
      const other = cloneInto(world.origin, join(world.directory, 'earlier'));
      writeFileSync(join(other, 'widget.txt'), 'the abandoned change\n');
      writeFileSync(join(other, 'abandoned.txt'), 'the abandoned file\n');
      gitIn(other, 'add', 'widget.txt', 'abandoned.txt');
      gitIn(other, 'commit', '-q', '-m', 'Earlier work on the line.');
      gitIn(other, 'push', '-q', 'origin', `HEAD:refs/heads/${world.line}`);
      world.earlier = lineHead(world);
      if (moved) {
        writeFileSync(join(world.consumer, 'widget.txt'), 'the main line\'s change\n');
        gitIn(world.consumer, 'commit', '-qam', 'Change the widget.');
        gitIn(world.consumer, 'push', '-q', 'origin', 'main');
      }
      world.seed({ pullRequests: [pullOf(world, 101, world.earlier, { closed: true })] });

      const answer = await world.start();

      assert.deepEqual(world.fixtureErrors, [], answer.text);
      assert.ok(inLine(world, world.earlier), 'the pushed line holds the earlier commit');
      assert.deepEqual(pushed, { ...files(world, 'main'), 'new.txt': 'the new work\n' }, 'the pushed line holds the main line\'s files and the new work alone');
      assert.equal(pushed['widget.txt'], moved ? 'the main line\'s change\n' : 'first\n');
    });
  }
});

/** Each file `world`'s forge holds on `branch`, by its path. */
const files = (world, branch) => Object.fromEntries(gitIn(world.origin, 'ls-tree', '-r', '--name-only', `refs/heads/${branch}`).trim().split('\n')
  .map((path) => [path, gitIn(world.origin, 'show', `refs/heads/${branch}:${path}`)]));

// proves R-WORK-57, R-WORK-84
test('once a maker starting again has pushed only the merge of the earlier line and the owner answers its escalation, the next maker is told to continue from the line as the forge holds it', async (t) => {
  const world = answeredWorld(t, { plan: { engineer: {} }, beforeAgent: (request, world) => {
    if (world.makers().length > 1) return;
    for (const command of restartCommands(request, world)) runNamed(request, command);
  } });
  world.earlier = pushLine(world);
  world.seed({ pullRequests: [pullOf(world, 101, world.earlier, { closed: true })] });
  const first = await world.start();
  assert.deepEqual(world.fixtureErrors, [], first.text);
  const merged = lineHead(world);
  assert.deepEqual(gitIn(world.origin, 'show', '-s', '--format=%P', merged).trim().split(' '), [mainHead(world), world.earlier], 'the line holds the merge alone');
  assert.ok((await cardOf(world)).labels.includes(ESCALATED), `the card waits for the owner: ${first.text}`);

  // The owner comments on the issue and takes the label off it.
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  const issue = state.repository.issues.find(({ number }) => number === world.number);
  issue.comments.push(by('williacj', 'Go on from it.'));
  issue.events.push({ kind: 'unlabeled', label: ESCALATED, actor: 'williacj', after: issue.comments.length });
  for (const held of [issue, state.model.items.find(({ number }) => number === world.number)]) held.labels = held.labels.filter((label) => label !== ESCALATED);
  writeFileSync(world.statePath, JSON.stringify(state));
  permitAgain(world);
  const second = await world.start();

  assert.equal(world.makers().length, 2, second.text);
  assert.ok(instructionOf(world, 1).includes(`This workspace holds \`${world.line}\` as the forge holds it, at \`${merged}\`: continue the card's work from it.`), instructionOf(world, 1));
  assert.equal(world.makers()[1].head, merged, 'its workspace starts at the merge');
});

// proves R-FAIL-8
test('an answered card whose line of work moves or is gone after its maker\'s composition read gets no maker at that pull, and the next pull reads the forge again', async (t) => {
  for (const start of ['continues the line', 'replaces a line a closed pull request holds']) {
    for (const change of ['moves', 'is gone']) {
      await t.test(`${start}, ${change}`, async (t) => {
        const world = answeredWorld(t);
        const head = pushLine(world);
        if (start !== 'continues the line') world.seed({ pullRequests: [pullOf(world, 101, head, { closed: true })] });
        const changed = lineChangedAtComposition(world, change, { head });

        const answer = await world.start();

        assert.equal(changed(), true, 'the line changed after the composition read');
        assert.equal(world.makers().length, 0, `no maker at that pull: ${answer.text}`);
        assert.ok(answer.text.includes(world.line), `the line is named: ${answer.text}`);
        assert.equal((await cardOf(world)).labels.includes(ESCALATED), false, 'nothing escalated');

        await world.start();

        assert.equal(world.makers().length, 1, 'the next pull reads the forge again and starts the maker');
      });
    }
  }
  await t.test('continues its open pull request, moves, in a run', async (t) => {
    const world = reviewWorld(t, { current: { verdict: 'needs revision', dispatch: dispatchId(3) }, events: STARTED });
    let reads = 0;
    let readsAtMove;
    let claimed = false;
    answering(world, async (args, forge) => {
      const answer = await forge();
      if (pullRead(world, args)) reads += 1;
      if (moving(args)) claimed = true;
      else if (claimed && readsAtMove === undefined && timelineRead(args)) {
        readsAtMove = reads;
        pushLine(world, 'Pushed after the composition read.', world.head);
      }
      return answer;
    });

    await world.start(optionalRun, { stopAtDrain: true });

    assert.notEqual(readsAtMove, undefined, 'the line moved after the composition read');
    assert.equal(world.makers().length, 0, 'no maker started at the head the line moved from');
    assert.ok(reads > readsAtMove, `the run's next pull read the card's pull requests again: ${reads} reads, ${readsAtMove} before the move`);
  });
});

/** The L2 attempt events `world`'s record holds under its card, as `[event, fields]`, in order. */
const attemptEvents = (world, number = world.number) => world.events()
  .filter(({ layer, card, event }) => layer === 'L2' && card === number && event.startsWith('attempt.'));

/**
 * Has `world`'s card's line of work, pushed at `head`, a new commit on main's head by default, move
 * or be deleted, as `change` names, once its maker's composition read is answered, and then runs
 * `also`, answering whether it changed.
 */
function lineChangedAtComposition(world, change, { head = pushLine(world), also = () => {} } = {}) {
  return onComposition(world, () => {
    if (change === 'moves') pushLine(world, 'Pushed after the composition read.', head);
    else gitIn(world.origin, 'update-ref', '-d', `refs/heads/${world.line}`);
    also();
  });
}

// proves R-FAIL-8
test('an answered card whose line of work moves, or is deleted, after its maker\'s composition read has L2 record the attempt failed as out and decide to stop it, starts no maker at that pull, and the next pull reads the forge again', async (t) => {
  for (const [change, code] of [['moves', LINE_MOVED], ['is deleted', LINE_DELETED]]) {
    await t.test(change, async (t) => {
      const world = answeredWorld(t);
      const changed = lineChangedAtComposition(world, change);

      const answer = await world.start();

      assert.equal(changed(), true, `${change}: the line changed after the composition read`);
      const [failed, decided, ...rest] = attemptEvents(world);
      assert.deepEqual(rest, [], `${change}: L2 recorded one failed attempt and its decision: ${JSON.stringify(attemptEvents(world))}`);
      assert.equal(failed?.event, 'attempt.failed', `${change}: L2 recorded the attempt failed`);
      assert.equal(failed.class, 'out', `${change}: classed as out`);
      assert.equal(failed.code, code, `${change}: naming ${code}`);
      assert.equal(failed.attempt, 1, `${change}: the first attempt`);
      assert.equal(decided?.event, 'attempt.decided', `${change}: L2 recorded its decision`);
      assert.equal(decided.decision, 'stop', `${change}: L2 decided to stop the card`);
      assert.equal(world.makers().length, 0, `${change}: no maker at that pull: ${answer.text}`);
      assert.equal(world.events().filter(({ event, card }) => event === 'dispatch.start' && card === world.number).length, 0, `${change}: no dispatch started for the card`);

      await world.start();

      assert.equal(world.makers().length, 1, `${change}: the next pull read the forge again and started the maker`);
    });
  }
});

// proves R-FAIL-8
test('a Ready card that reaches the board after an answered card\'s line of work moves, or is deleted, at its maker\'s composition is pulled later in the same run and has its maker dispatched', async (t) => {
  for (const change of ['moves', 'is deleted']) {
    await t.test(change, async (t) => {
      const world = answeredWorld(t);
      const other = 11;
      world.seed({ issues: [issueOf(world.number, [ANSWERED]), issueOf(other, [])] });
      // The second card reaches the board only once the line has changed, so only a pull after the stop can take it.
      const changed = lineChangedAtComposition(world, change, { also: () => {
        const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
        state.model.items.push(boardCard(other, 'Ready', { labels: ['type:change'] }));
        writeFileSync(world.statePath, JSON.stringify(state));
      } });

      await world.start(optionalRun, { stopAtDrain: true });

      assert.equal(changed(), true, `${change}: the line changed after the composition read`);
      const events = world.events();
      const stopped = events.findIndex(({ event, card, decision }) => event === 'attempt.decided' && card === world.number && decision === 'stop');
      assert.notEqual(stopped, -1, `${change}: L2 stopped the answered card`);
      const started = events.filter(({ event, card }) => event === 'dispatch.start' && card === other);
      assert.equal(started.length, 1, `${change}: the second card\'s maker was dispatched: ${JSON.stringify(events.filter(({ card }) => card === other).map(({ event }) => event))}`);
      assert.ok(events.indexOf(started[0]) > stopped, `${change}: the second card was dispatched after the stop, at a later pull of the same run`);
    });
  }
});

// proves R-WORK-55, R-ESCALATE-12
test('a Ready card whose branch and merged pull request Rigger read is refused and escalated as at the merge base though its head read would fail', async (t) => {
  const world = answeredWorld(t);
  const head = pushLine(world);
  world.seed({ pullRequests: [{ number: 101, head: world.line, sha: head, base: 'main', diff: '', comments: [], merged: true }] });
  answering(world, (args, forge) => (args.some((arg) => arg.includes('ref(qualifiedName:')) ? failedRead('gh: HTTP 502 on the head') : forge()));

  await world.start();

  assert.equal(world.makers().length, 0);
  const card = await cardOf(world);
  assert.ok(card.labels.includes(ESCALATED), 'escalated');
  assert.match(card.comments.at(-1), /#101/);
});

// proves R-WORK-60
test('a new answer makes the removal that follows a closed pull request a different removal action, where a provisioning step comes first, and Rigger begins it in the same invocation', async () => {
  const settings = provisioned();
  const removalFor = async (issue) => {
    const repository = createFakeRepository({ repo: settings.repo, issues: [issue], permissions: PERMISSIONS,
      pullRequests: [{ number: 101, head: 'rigger-10', sha: 'c'.repeat(40), closed: true }] });
    const decide = (card) => nextAction(card, settings.kinds, undefined, { roles: settings.roles, provisioning: settings.provisioning, sink: { emitter: () => ({ emit: () => {} }) } });
    const card = { ...boardCard(10, settings.board.columns.review), id: 'item-10' };
    const answer = (await factsCall({ config: settings, reads: repository.operations, decide, answers: { reads: repository.operations, record: () => [] } })([card]))(card);
    return answer;
  };

  const first = await removalFor(issueOf(10, [ANSWERED]));
  const second = await removalFor(issueOf(10, [ANSWERED, { category: 'critical', reason: 'The widget overheats.' }]));

  for (const answer of [first, second]) {
    assert.equal(answer.action, 'remove', JSON.stringify(answer));
    assert.ok(answer.following.step !== undefined, 'a provisioning step follows the removal');
  }
  assert.notEqual(actionIdentity(first), actionIdentity(second), 'the new answer makes a different removal action');

  // One no-clock run: its first pull answers the first removal, and each later pull the removal the
  // new answer makes. Each removal's following workspace finds the line moved, a stop that leaves
  // the card to the run's next pull ("Failure model"), until the second stop sets it aside.
  const state = temporaryDirectory('rigger-answered-removal-');
  let pulls = 0;
  const removals = [];
  const handle = loop({
    config: { ...rigger, concurrency: 1, clock: undefined }, board: handleOn(boardOf([10])),
    decide: (card, outcomes, options = {}) => (options.workspace === undefined ? { action: 'none' }
      : { action: 'stop', card: card.number, failure: { code: LINE_MOVED, reason: 'the line moved', attempt: 1 } }),
    facts: async () => {
      pulls += 1;
      return () => (pulls === 1 ? first : second);
    },
    l2: { claimed: async () => {}, settled: async () => ({}), escalated: async () => {} },
    sink: openSink({ directory: state, run: 'r-removal', now: () => 1 }), kill: async () => {},
    workspace: async () => { throw new Error('the line moved'); },
    judgeDirectory: async () => { throw new Error('no judge directory here'); },
    removeDirectories: async () => { removals.push(pulls); },
    state, environment: {}, run: 'r-removal',
  });

  await handle.run().catch(() => {});

  assert.deepEqual(removals, [1, 2], 'Rigger began the first removal, then the different one the new answer makes, in the one invocation');
});

// proves R-WORK-64, R-WORK-55
test('as at the merge base: an answered card a maker exited for since the answer, with its line held and no open pull request, is refused; a never-escalated Ready card with its line held is escalated; an answered Ready card with one open pull request is refused', async (t) => {
  const exited = [
    { layer: 'L2', event: 'escalation.answers', answers: [1] },
    { layer: 'L2', dispatch: dispatchId(9), event: 'escalation.answers', answers: [1] },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.start', command: 'claude', timeout: 1 },
    { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.end', exit: 0, ms: 1 },
  ];
  for (const [what, issue, arrange, events] of [
    ['answered, a maker exited since', issueOf(10, [ANSWERED]), (world) => { pushLine(world); }, exited],
    ['never escalated, its line held', issueOf(10, []), (world) => { pushLine(world); }, []],
    ['answered, one open pull request', issueOf(10, [ANSWERED]), (world) => ({ pullRequests: [{ number: 101, head: world.line, sha: pushLine(world), base: 'main', diff: '', comments: [] }] }), []],
  ]) {
    await t.test(what, async (t) => {
      const world = answeredWorld(t, { issue });
      world.seed(arrange(world) ?? {});
      recordBefore(world, events);

      await world.start();

      assert.equal(world.makers().length, 0, what);
      const card = await cardOf(world);
      assert.ok(card.labels.includes(ESCALATED), what);
      assert.ok(card.comments.at(-1).includes(world.line), `${what}: ${card.comments.at(-1)}`);
    });
  }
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

test('an answer given while a maker runs is read, and its first reading recorded, before the judges L2 then dispatches start', async (t) => {
  const world = answeredWorld(t, { issue: issueOf(10, []), plan: { engineer: { pr: true } }, beforeAgent: (request, world) => {
    if (!judging(request)) answerLater(world, ANSWERED);
  } });

  await world.start();

  const events = recorded(world);
  const judge = events.find((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role === 'reviewer');
  assert.ok(judge !== undefined, 'the judge was dispatched after the maker');
  const first = events.filter((event) => event.event === 'escalation.answers' && event.dispatch === null);
  assert.equal(first.length, 1, 'the answer given while the maker ran was read');
  assert.ok(first[0].line < judge.line, 'its first reading is recorded before the judge is dispatched');
});

test('an answer whose first reading after a maker the event sink refuses to record is reported, and no judge starts', async (t) => {
  const world = answeredWorld(t, { issue: issueOf(10, []), plan: { engineer: { pr: true } }, beforeAgent: (request, world) => {
    if (!judging(request)) answerLater(world, ANSWERED);
  } });
  const append = fs.appendFileSync;
  const refusal = new Error('the disk refuses the answer\'s first reading');
  let refused = 0;
  fs.appendFileSync = (path, data, ...rest) => {
    let event;
    try { event = JSON.parse(String(data)); } catch { event = undefined; }
    if (event?.event === 'escalation.answers' && event.card === world.number && event.dispatch === null) {
      refused += 1;
      throw refusal;
    }
    return append(path, data, ...rest);
  };
  syncBuiltinESMExports();
  let answer;
  try {
    answer = await world.start();
  } finally {
    fs.appendFileSync = append;
    syncBuiltinESMExports();
  }

  assert.equal(refused, 1, 'the sink refused the first reading once');
  assert.notEqual(answer.code, 0, answer.text);
  assert.ok(answer.text.includes(refusal.message), `the refusal is reported: ${answer.text}`);
  assert.equal(recorded(world).some((event) => event.layer === 'L3' && event.event === 'dispatch' && event.role !== 'engineer'), false, 'no judge started');
});

// Fixture diagnostic. Observe Git's own command names while preparing repeated inputs.
test('answered worlds prepare matching histories once and isolate every consumer and origin', async (t) => {
  const settings = { ...minimalConfig(), concurrency: 3 };
  const prepare = () => answeredWorld(t, { settings: structuredClone(settings) });
  const first = prepare();
  function repeat() {
    const trace = join(temporaryDirectory('rigger-history-trace-'), 'events');
    const previous = process.env.GIT_TRACE2_EVENT;
    let world;
    try {
      process.env.GIT_TRACE2_EVENT = trace;
      world = prepare();
    } finally {
      if (previous === undefined) delete process.env.GIT_TRACE2_EVENT;
      else process.env.GIT_TRACE2_EVENT = previous;
    }
    const commands = readFileSync(trace, 'utf8').trim().split('\n')
      .map(line => JSON.parse(line)).filter(row => row.event === 'cmd_name').map(row => row.name);
    assert.ok(commands.length > 0, 'Git reported no commands for the repeated world');
    assert.deepEqual(commands.filter(name => name === 'commit' || name === 'commit-tree'), []);
    return world;
  }
  const second = repeat();
  const file = 'rigger.config.mjs';
  const original = readFileSync(join(first.consumer, file), 'utf8');
  writeFileSync(join(first.consumer, file), 'changed');
  gitIn(first.consumer, 'branch', 'private-line');
  gitIn(first.origin, 'branch', 'private-origin');
  // Exercise physical isolation whether the objects are loose or packed.
  const store = join(first.consumer, '.git', 'objects');
  const objects = fs.readdirSync(store, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile());
  assert.ok(objects.length > 0);
  for (const entry of objects) {
    const path = join(entry.parentPath, entry.name);
    fs.chmodSync(path, 0o600);
    writeFileSync(path, 'changed');
  }
  for (const world of [second, repeat()]) {
    assert.equal(readFileSync(join(world.consumer, file), 'utf8'), original);
    assert.equal(gitIn(world.consumer, 'show', 'HEAD:' + file), original);
    assert.equal(gitIn(world.consumer, 'branch', '--list', 'private-line'), '');
    assert.equal(gitIn(world.origin, 'branch', '--list', 'private-origin'), '');
    assert.equal(gitIn(world.consumer, 'remote', 'get-url', 'origin').trim(), world.origin);
    assert.equal(gitIn(world.origin, 'remote', 'get-url', 'origin').trim(), world.consumer);
  }
  const other = answeredWorld(t, { settings: { ...settings, concurrency: 4 } });
  assert.match(gitIn(other.origin, 'show', 'main:' + file), /"concurrency"\s*:\s*4\b/);
});
