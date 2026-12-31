// ABOUTME: Proves in-process that on the card workflow `decide` has L2 compose the maker: a maker
// dispatched after the owner answers is given those answers under the id `decide` allocated, and
// one whose line of work moved or is gone is not started, L2's attempt decision answered instead.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MockActivityEnvironment } from '@temporalio/testing';

import { LINE_DELETED, LINE_MOVED } from '../src/execution/workspace.mjs';
import { decidedSteps, dispatchingNext } from '../src/scheduling/card-steps.mjs';
import { FAILURE_TYPES } from '../src/scheduling/failures.mjs';
import { activitiesWorld, CARD, NOW } from './activities-world.mjs';
import { ANSWERED, ESCALATED, issueOf, PERMISSIONS } from './answered-escalation-world.mjs';
import { gitIn, repositoryIn } from './git-repository.mjs';

// Every test here runs the activities under Temporal's mock activity environment over one answers
// map, the card workflow's choices taken by `dispatchingNext`, as the workflow takes them; no
// Service and no worker. `escalation.answers` is recorded by `decide` and `dispatch.start` by
// `dispatchRole`, so the sink records them in that order.

/** The maker's role and no provisioning step, as a config declares them. */
const HANDED = { provisioning: {}, roles: { engineer: { agent: '.claude/agents/engineer.md', timeout: 7_200_000 } } };

/** The directory L1 makes for the attempt, as its handle answers it (`makeWorkspace` in workspace.mjs), holding no kept commits. */
const WORKSPACE = { path: '/work/rigger-12', branch: 'rigger-12', scratch: '/scratch/rigger-12', repository: '/repository', kept: [] };

/** A second escalation, which the owner answered by removing the label alone. */
const LABEL_ALONE = { category: 'critical', reason: 'The widget would ship without its licence.' };

/** What L1's dispatch settles with for a command that exited 0. */
const EXITED = () => ({ exit: 0, stdout: Buffer.from(''), stderr: Buffer.from('') });

/**
 * The activities over card `CARD` whose issue holds `escalations`, as `issueOf` writes them, beside
 * `world`'s other settings, L1 making the attempt's workspace as `WORKSPACE`. L1's dispatch records
 * `dispatch.start` under the id it is handed, as L1's `dispatch` in run.mjs records it, and settles
 * as `settle` says: at once, exit 0, unless a test says otherwise. `roles` holds each role L1 was
 * handed, with its instruction and id, `started` each dispatch id L1 started, and `logged` what the
 * worker's log was told. `run(name, input)` runs one activity for the card.
 */
function composing(escalations, { settle = async () => EXITED(), ...world } = {}) {
  const roles = [];
  const started = [];
  const here = activitiesWorld({ handed: HANDED, ...world, repository: { permissions: PERMISSIONS, ...world.repository }, dispatching: {
    workspace: async () => WORKSPACE, removeDirectories: async () => {},
    role: async ({ answer, cwd, id }) => { roles.push({ ...answer, id }); return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout }; },
    dispatch: async (options) => {
      options.sink.emitter({ layer: 'L1', card: options.card, dispatch: options.id }).emit('dispatch.start', { command: '/agent' });
      started.push(options.id);
      return settle(options);
    },
    contact: async () => true, after: () => () => {}, endEarlier: async () => {},
  } });
  here.alter((repository) => { repository.issues = [issueOf(CARD, escalations), ...repository.issues.filter(({ number }) => number !== CARD)]; });
  const logged = [];
  const keep = (level) => (message, meta) => logged.push({ level, message, meta });
  const logger = { log: (level, message, meta) => logged.push({ level, message, meta }), trace: keep('TRACE'), debug: keep('DEBUG'), info: keep('INFO'), warn: keep('WARN'), error: keep('ERROR') };
  const env = new MockActivityEnvironment({ heartbeatTimeoutMs: 60_000, startToCloseTimeoutMs: 900_000, currentAttemptScheduledTimestampMs: NOW }, { logger });
  const run = (name, input = {}) => env.run(here.acts[name] ?? here.dispatches[name], { card: CARD, ...input });
  return { here, roles, started, logged, run };
}

/** The activity each step of a dispatching claim runs, as the card workflow's `dispatching` runs it. */
const ACTIVITY = { decide: 'decide', claim: 'changeColumn', prepare: 'prepareWorkspace', settle: 'settleMaker', notice: 'holdNotice', escalate: 'escalate' };

/**
 * A dispatching claim of the card driven as the card workflow drives it, its steps chosen by
 * `dispatchingNext`, until it returns, throws, or comes to a step `until` names, going on from the
 * steps `done` holds. Answers each step with what it came to, and how the run ended.
 */
async function claim({ run }, { until = () => false, done = [] } = {}) {
  for (;;) {
    const step = dispatchingNext({ done });
    if (step.step === 'return') return { done, answer: step.answer };
    if (step.step === 'throw') return { done, failure: step.failure };
    if (until(step)) return { done, reached: step };
    try {
      done.push({ ...step, value: await run(ACTIVITY[step.step] ?? step.name, { interval: 1_000 }) });
    } catch (failure) {
      done.push({ ...step, failure });
    }
  }
}

/** Ends a claim at the maker's settle, which these worlds give no L1 tip read for. */
const toSettle = { until: (step) => step.step === 'settle' };

/** The events the sink recorded, each with its line in the record. */
const lined = (here) => here.events().map((event, line) => ({ ...event, line }));

// proves R-ESCALATE-31
test('a maker dispatched after the owner answered an escalation with a comment is given its category, its reason and the owner\'s answer', async () => {
  const world = composing([ANSWERED]);
  const { reached } = await claim(world, toSettle);
  assert.equal(reached?.step, 'settle', 'the claim reached the maker\'s settle');
  assert.equal(world.roles.length, 1, 'one maker');
  const { instruction } = world.roles[0];
  for (const given of ['ambiguous', 'Which colour should the widget turn?', 'Blue, as the brand guide says.']) {
    assert.ok(instruction.includes(given), `the maker is given ${given}: ${instruction}`);
  }
});

// proves R-ESCALATE-31
test('a maker dispatched after the owner answered an escalation by removing the label alone is given that the owner answered so', async () => {
  const world = composing([LABEL_ALONE]);
  await claim(world, toSettle);
  assert.equal(world.roles.length, 1, 'one maker');
  const { instruction } = world.roles[0];
  assert.ok(instruction.includes(LABEL_ALONE.reason), `the maker is given the escalation: ${instruction}`);
  assert.match(instruction, /answered by removing the label alone/, 'the maker is given that the owner answered by removing the label alone');
});

// proves R-ESCALATE-31
test('a maker dispatched after the owner answered two escalations is given both, oldest first', async () => {
  const world = composing([ANSWERED, LABEL_ALONE]);
  await claim(world, toSettle);
  assert.equal(world.roles.length, 1, 'one maker');
  const { instruction } = world.roles[0];
  const first = instruction.indexOf(ANSWERED.reason);
  const second = instruction.indexOf(LABEL_ALONE.reason);
  assert.ok(first !== -1 && second !== -1, `the maker is given both: ${instruction}`);
  assert.ok(first < second, 'the older escalation comes first');
  const answer = instruction.indexOf('Blue, as the brand guide says.');
  assert.ok(first < answer && answer < second, 'the first answer follows its own escalation, before the second');
});

// proves R-ESCALATE-31
test('`decide` records `escalation.answers` naming the dispatch id `dispatchRole` then dispatches the maker under, before that dispatch\'s `dispatch.start`', async () => {
  const world = composing([ANSWERED]);
  await claim(world, toSettle);
  assert.equal(world.started.length, 1, 'one maker started');
  const [id] = world.started;
  assert.equal(world.roles[0].id, id, 'the maker was prepared under the id it started under');
  const events = lined(world.here);
  const named = events.filter(({ event, dispatch }) => event === 'escalation.answers' && dispatch === id);
  assert.equal(named.length, 1, `one escalation.answers names ${id}: ${JSON.stringify(events.filter(({ event }) => event === 'escalation.answers'))}`);
  assert.deepEqual(named[0].answers, [1], 'it names the answer the maker carries');
  const start = events.find(({ event, dispatch }) => event === 'dispatch.start' && dispatch === id);
  assert.ok(named[0].line < start.line, 'recorded before the maker\'s dispatch.start');
});

// proves R-ESCALATE-31
test('a maker redone after its dispatch was ended by a heartbeat timeout has its `decide` record `escalation.answers` naming the redo\'s own dispatch id', async () => {
  // The first dispatch runs on in this process, as one the Service ended by its heartbeat timeout
  // does, and the run decides again (`dispatchFailed` in card-steps.mjs answers a redo).
  let calls = 0;
  const first = Promise.withResolvers();
  const world = composing([ANSWERED], { settle: async () => { calls += 1; if (calls === 1) first.resolve(); return calls === 1 ? new Promise(() => {}) : EXITED(); } });
  const { reached } = await claim(world, { until: (step) => step.step === 'dispatch' });
  assert.equal(reached?.name, 'dispatchRole');
  world.run('dispatchRole', { interval: 1_000 });
  await first.promise;
  const redone = await world.run('decide');
  assert.equal(redone.action, 'dispatch', JSON.stringify(redone));
  assert.deepEqual(await world.run('dispatchRole', { interval: 1_000 }), { outcome: 'ran' });
  assert.equal(world.started.length, 2, 'the maker and its redo');
  const [ended, redo] = world.started;
  assert.notEqual(redo, ended, 'the redo runs under an id of its own');
  const events = lined(world.here);
  const named = events.filter(({ event, dispatch }) => event === 'escalation.answers' && dispatch === redo);
  assert.equal(named.length, 1, `one escalation.answers names the redo ${redo}`);
  const start = events.find(({ event, dispatch }) => event === 'dispatch.start' && dispatch === redo);
  assert.ok(named[0].line < start.line, 'recorded before the redo\'s dispatch.start');
});

/**
 * L2's maker answer for the card, as `makerAnswer` in next-action.mjs gives one: its role, its
 * provider and tier, its timeout, and an instruction ending in a blank line, which composition
 * appends to.
 */
const MAKER = Object.freeze({ role: 'engineer', agent: '.claude/agents/engineer.md', provider: 'claude', tier: 'strong', timeout: 7_200_000, instruction: 'Rigger dispatched this session as the maker for card #12.\n\n', evidence: '', digest: 'e'.repeat(64) });

/**
 * L2's facts call answering as `nextAction` answers, `claimed` for the claim and, within the
 * attempt, the maker's dispatch; handed a workspace L1 or L2 refused, what `refused` answers for
 * it. `handed` holds the options L3 handed L2 for each answer.
 */
function answering(claimed, refused = () => { throw new Error('this test expects no refused workspace'); }) {
  const handed = [];
  const facts = async () => (item, outcomes, options = {}) => {
    handed.push(options);
    if (options.workspace !== undefined) return refused(options);
    if (options.attempt === undefined) return claimed;
    return { action: 'dispatch', code: 'work-owed', maker: MAKER, why: 'the card is owed the work of its maker, engineer' };
  };
  return { facts, handed };
}

/** A line of work the forge holds, for card `CARD`, on an origin the fake forge answers from, and the head it is at. */
function lineOfWork() {
  const origin = repositoryIn('rigger-compose-origin-', { 'README.md': 'A widget.\n' });
  gitIn(origin, 'branch', 'rigger-12');
  return { origin, head: gitIn(origin, 'rev-parse', 'rigger-12').trim() };
}

/** Moves the line at `origin` on by a commit, as a push does. */
const moveLine = (origin) => {
  gitIn(origin, 'checkout', '-q', 'rigger-12');
  gitIn(origin, 'commit', '-q', '--allow-empty', '-m', 'a push after L2 read the line');
};

/** Deletes the line at `origin`, as a person deleting the branch does. */
const deleteLine = (origin) => gitIn(origin, 'branch', '-D', 'rigger-12');

/** The answer of L2 for an answered card whose maker continues its line of work from `head` (`R-WORK-84`). */
const answeredDispatch = (head) => ({ action: 'dispatch', code: 'work-owed', maker: MAKER, head, from: head, answered: [1], why: 'the card is owed the work of its maker, engineer' });

// proves R-ESCALATE-31
test('a maker dispatched for a card with no answered escalation is given what L2 answered, unchanged', async () => {
  const said = answering({ action: 'dispatch', code: 'work-owed', maker: MAKER, why: 'the card is owed the work of its maker, engineer' });
  const world = composing([], { facts: said.facts });
  const { reached } = await claim(world, toSettle);
  assert.equal(reached?.step, 'settle');
  assert.equal(world.roles.length, 1, 'one maker');
  assert.equal(world.roles[0].instruction, MAKER.instruction, 'the instruction L2 answered');
  assert.equal(world.here.events().some(({ event, dispatch }) => event === 'escalation.answers' && dispatch === world.started[0]), false, 'no answers recorded for it');
});

/**
 * L2's attempt decision after a refused workspace, as `failedAttempt` in next-action.mjs answers
 * each, and what the claim's run must show for it.
 */
const DECISIONS = {
  again: (options) => ({ action: 'again', code: 'attempt-again', attempt: options.attempt + 1, failure: { code: options.workspace.reason.code }, why: 'L2 tries the attempt again' }),
  hold: (options) => ({ action: 'hold', code: 'attempts-alike', failure: { code: options.workspace.reason.code }, firstFailure: { code: options.workspace.reason.code }, why: 'two attempts failed the same way' }),
  stop: (options) => ({ action: 'stop', code: 'attempts-spent', failure: { code: options.workspace.reason.code }, why: 'the line of work moved or is gone, so the next pull reads the forge again' }),
  escalate: () => ({ action: 'escalate', code: 'attempt-refused', class: 'card-local', category: 'ambiguous', raiser: 'loop', destination: 'owner', from: 'coding', reason: 'The attempt was refused.', why: 'the attempt was refused' }),
};

// proves R-FAIL-8
test('for a line of work moved or gone at the maker\'s composition, each attempt decision L2 answers is followed, and no maker is dispatched', async (t) => {
  for (const [code, change] of [[LINE_MOVED, moveLine], [LINE_DELETED, deleteLine]]) {
    for (const [decision, decides] of Object.entries(DECISIONS)) {
      await t.test(`${code}, ${decision}`, async () => {
        const { origin, head } = lineOfWork();
        const said = answering(answeredDispatch(head), decides);
        const closes = [];
        const notices = [];
        const world = composing([ANSWERED], {
          facts: said.facts, repository: { origin },
          admission: { close: async ({ reason }) => { closes.push(reason); return { id: 'abc123', reason, run: 'r-1' }; } },
          notices: { hold: async ({ card }) => { notices.push(card); return { issue: 99 }; } },
        });
        let decidedRefused;
        const run = async (name, input) => {
          const value = await world.run(name, input);
          if (name === 'decide' && said.handed.at(-1)?.workspace !== undefined && decidedRefused === undefined) decidedRefused = { value, closes: closes.length };
          return value;
        };
        const prepared = await claim({ run }, { until: (step) => step.step === 'decide' && world.started.length === 0 && said.handed.length === 1 });
        assert.equal(prepared.done.at(-1)?.step, 'prepare', 'the workspace was made');
        change(origin);
        const ended = await claim({ run }, { done: prepared.done, until: (step) => step.step === 'decide' && decidedRefused !== undefined });
        const refusal = said.handed.find((options) => options.workspace !== undefined);
        assert.equal(refusal?.workspace.reason.code, code, `L2 was handed the line ${code}`);
        assert.equal(world.started.length, 0, 'no maker dispatched');
        assert.equal(world.roles.length, 0, 'no maker prepared');
        assert.equal(decidedRefused.value.action, decision);
        if (decision === 'again') {
          assert.equal(ended.reached?.step, 'decide', 'the run decides again');
          const next = await world.run('decide');
          assert.equal(said.handed.at(-1).attempt, 2, 'L2 is handed the second attempt');
          assert.equal(next.prepare, true, 'the new attempt makes its own workspace');
          assert.equal(next.round, 2, 'in the second round');
        }
        if (decision === 'hold') {
          assert.equal(decidedRefused.closes, 1, 'admission closed before decide returned');
          assert.deepEqual(ended.done.slice(-1).map(({ step }) => step), ['notice'], 'the hold\'s notice follows');
          assert.deepEqual(notices, [CARD], 'the notice was given');
        }
        if (decision === 'stop') {
          assert.deepEqual(decidedSteps({ decision: decidedRefused.value, claimed: true }), [], 'the stop has no steps');
          assert.equal(ended.answer?.action, 'stop', 'the run returns the stop');
          assert.equal(ended.answer?.lineStop, code, 'naming the line stop');
        }
        if (decision === 'escalate') {
          assert.equal(ended.done.at(-1).step, 'escalate');
          assert.deepEqual(ended.answer, { outcome: 'moved', to: 'owner' }, 'the escalation moved the card to the owner');
          const issue = world.here.held().repository.issues.find(({ number }) => number === CARD);
          assert.ok(issue.labels.includes(ESCALATED), 'the escalation label is on the card');
          assert.ok(issue.comments.some(({ body }) => body.includes('Rigger escalates card #12 to the owner (ambiguous).')), 'the escalation comment is posted');
        }
      });
    }
  }
});

/** The answer of L2 for a Review card whose maker continues its open pull request #21 at `head`, as `continued` in judges.mjs answers one. */
const continuing = (head) => ({ action: 'continue', code: 'needs-revision', head, pull: 21, markers: [], why: 'the card\'s judges asked for revision' });

test('a line of work moved since the head the maker starts from is refused with no maker dispatched, for a fresh maker from the card\'s head and a continuing one from its answer\'s head', async (t) => {
  for (const [what, stage, answer] of [['fresh', 'ready', answeredDispatch], ['continuing', 'review', continuing]]) {
    await t.test(what, async () => {
      const { origin, head } = lineOfWork();
      const said = answering(answer(head), DECISIONS.stop);
      const world = composing([ANSWERED], { facts: said.facts, stage, repository: { origin } });
      const prepared = await claim(world, { until: (step) => step.step === 'decide' && said.handed.length === 1 });
      assert.equal(prepared.done.at(-1)?.step, 'prepare', 'the workspace was made');
      moveLine(origin);
      const ended = await claim(world, { done: prepared.done });
      assert.equal(said.handed.at(-1).workspace?.reason.code, LINE_MOVED, 'L2 was handed the line moved');
      assert.equal(ended.answer?.action, 'stop');
      assert.equal(world.started.length, 0, 'no maker dispatched');
    });
  }
});

// proves R-RECORD-9
test('where the event sink refuses `escalation.answers` at the maker\'s composition, no maker is dispatched and the run ends with event-refused', async () => {
  const said = answering({ action: 'dispatch', code: 'work-owed', maker: MAKER, why: 'the card is owed the work of its maker, engineer' });
  const world = composing([ANSWERED], { facts: said.facts, refuses: (event) => event === 'escalation.answers' });
  const ended = await claim(world);
  assert.equal(ended.done.at(-1).step, 'decide', 'the run ended at the decision');
  assert.equal(ended.failure?.type, FAILURE_TYPES.unrecorded);
  assert.equal(FAILURE_TYPES.unrecorded, 'event-refused');
  assert.equal(world.started.length, 0, 'no maker dispatched');
  assert.equal(world.roles.length, 0, 'no maker prepared');
});

test('a timeline read that fails at the maker\'s composition dispatches no maker, ends the run with activity-failed, and the worker\'s log holds a failure naming the card and the read under the log id it names', async () => {
  const said = answering({ action: 'dispatch', code: 'work-owed', maker: MAKER, why: 'the card is owed the work of its maker, engineer' });
  // The forge answers the timeline's GraphQL read with a failure, as gh exits non-zero for a 502.
  const world = composing([ANSWERED], { facts: said.facts, before: async (call) => { if (call.args.join(' ').includes('timelineItems')) throw new Error('gh: HTTP 502: Bad Gateway'); } });
  const ended = await claim(world);
  assert.equal(ended.done.at(-1).step, 'decide', 'the run ended at the decision');
  assert.equal(ended.failure?.type, 'activity-failed');
  assert.equal(world.started.length, 0, 'no maker dispatched');
  const id = /under (log-[0-9a-f-]+)/.exec(ended.failure.message)?.[1];
  assert.ok(id !== undefined, `the failure names a log id: ${ended.failure.message}`);
  const entry = world.logged.find(({ message }) => message.includes(`(${id})`));
  assert.ok(entry !== undefined, `the worker's log holds ${id}`);
  assert.match(entry.message, /issue #12's timeline failed/, 'it names the card and the read');
});

test('the digest `composed` gives a continuing maker of its pull request\'s description reaches that maker\'s settle, and the settle\'s post is kept across a read that fails after it', async (t) => {
  // The maker changes only the description of its pull request, at the head it was given: compared
  // with the digest taken before it started, the settle reads that as an answer (`R-LOOP-33`), not
  // as nothing done (`R-LOOP-36`). Where the read after the set-aside comment's post fails once, the
  // next read keeps that post, so the comment is not read as an earlier maker's (`R-LOOP-40`).
  for (const failing of [false, true]) {
    await t.test(failing ? 'one comments read failing after the post' : 'every read answering', async () => {
      const head = 'b'.repeat(40);
      const said = answering(continuing(head));
      let clock = NOW;
      let posted = 0;
      let missed = 0;
      const world = composing([], {
        facts: said.facts, stage: 'review', now: () => clock, pause: async (delay) => { clock += delay; },
        // gh exits non-zero for a 502 from the forge, once, on the first read of the pull request's comments after the post.
        before: async ({ args }) => {
          if (args.includes('POST') && args.some((arg) => arg.endsWith('/issues/21/comments'))) posted += 1;
          if (failing && posted > 0 && missed === 0 && args.join(' ').includes('pullRequest(number: 21) { comments(')) {
            missed += 1;
            throw new Error('gh: HTTP 502: Bad Gateway');
          }
        },
        repository: { branches: ['rigger-12'], rules: { main: [] }, pullRequests: [{ number: 21, head: 'rigger-12', sha: head, mergeBase: 'd'.repeat(40), body: 'The description the maker started from.' }] },
        maker: () => ({ tip: head, workspace: WORKSPACE.path }),
      });
      const { reached } = await claim(world, toSettle);
      assert.equal(reached?.step, 'settle');
      world.here.alter((repository) => { repository.pullRequests[0].body = 'The description the maker wrote.'; });
      const settled = await world.run('settleMaker');
      assert.equal(missed, failing ? 1 : 0, 'the read failed as the case says');
      assert.equal(settled.outcome, 'review', `the settle returned the card to Review: ${JSON.stringify(settled)}`);
      const described = world.here.events().filter(({ event }) => event === 'review.described');
      assert.deepEqual(described.map(({ dispatch }) => dispatch), [world.started[0]], 'one record of the maker changing the description');
      assert.equal(posted, 1, 'one set-aside comment posted');
    });
  }
});
