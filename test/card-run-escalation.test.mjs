// ABOUTME: Proves on the card workflow, in the test's process, where a loop-raised ambiguity goes: each
// of `R-ESCALATE-37`'s two causes through the engine's loop, a claims double whose runs take the
// workflow's own choices, and L3's real activities over the shared fake forge.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { ActivityFailure, TimeoutFailure } from '@temporalio/common';

import { workerActivities } from '../src/scheduling/workers.mjs';
import { ROUTING_LINE } from '../src/workflow/escalation.mjs';
import rigger from '../rigger.config.mjs';
import { CARD } from './activities-world.mjs';
import { cardRun, engineOver, ROUTED_JUDGE_RUN } from './card-run.mjs';
import { claimsDouble } from './claims-double.mjs';
import { manualClock, START } from './loop-clock.mjs';
import { PASSING, waitFor } from './loop-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { kinded, pushed, TIP } from './workers-scene.mjs';
import { workersWorld } from './workers-world.mjs';

/** The maker's workspace, under the home directory, whose path the role's instruction must keep usable. */
const WORKSPACE = join(homedir(), 'work', 'rigger-12');

/** Each cause: its world, what each role's dispatch exits, the column the card stays in, and the role it is next taken up by. */
const CAUSES = {
  'a maker that delivered nothing': { world: {}, exits: { engineer: 0, pm: 0 }, column: 'coding', first: ['engineer', 'pm'], again: 'engineer' },
  'a judge that failed twice': { world: { stage: 'review', repository: pushed([]) }, exits: { reviewer: 7, pm: 0 }, column: 'review', first: ['reviewer', 'reviewer', 'pm'], again: 'reviewer' },
};

/** More runs than any scene here takes. Past them a run answers `ignore`, so an engine that never sends the card to the owner still goes quiet. */
const RUNS = 8;

/** The failure the Service gives the workflow of a dispatch whose worker died, as the SDK's converter reads one. */
const UNHEARD = () => new ActivityFailure('Activity task timed out', 'dispatchRole', '1', 'NON_RETRYABLE_FAILURE', 'rigger', new TimeoutFailure('activity Heartbeat timeout', undefined, 'HEARTBEAT'));

/** Runs `check(cause)` as a subtest for each cause. */
const eachCause = async (t, check) => { for (const [name, cause] of Object.entries(CAUSES)) await t.test(name, (t) => check(cause, t)); };

/**
 * One card under `cause`, over one forge, record and state. `start(options)` is one start of the
 * engine, whose activities are its own, as a new process's are; its loop is answered unrun.
 * `refusing` has the forge refuse the first write whose arguments hold that text, before it makes
 * it. With `stopping`, the engine stops as it dispatches the routed role, so the Service ends that
 * dispatch by its heartbeat timeout, as E13 in `test/card-workflow-host.test.mjs` records it.
 *
 * `asked` holds the role, instruction and facts of each dispatch in order, and `runs` the activity
 * types of each run. With `ending`, `{ exit, note }`, the routed role exits `exit` once it has posted
 * an escalation note of category and reason `note`, where given, and from then on the forge refuses
 * each read of the card's pull requests. L1 is doubled at the handles `workerActivities` takes, answering as
 * `src/execution/workspace.mjs` and `dispatch` in `src/execution/run.mjs` document: the directory
 * made, and the dispatch's exit code.
 */
function scene(cause) {
  const at = temporaryDirectory('rigger-card-run-');
  const asked = [];
  const runs = [];
  let refused = false;
  const world = { kinds: kinded(['reviewer']), escalate: { ...rigger.escalate, ambiguous: 'pm' }, ...cause.world, at, now: () => START };
  const place = (path) => async () => ({ path, main: path, head: path });
  const start = ({ clock, refusing, stopping = false, ending } = {}) => {
    let unreadable = false;
    const side = workersWorld({
      ...world,
      maker: () => ({ tip: TIP }),
      before: async ({ side: writing, args }) => {
        if (unreadable && writing === 'read' && args.join(' ').includes('pullRequests(headRefName')) throw new Error('the forge refuses the read of the pull requests');
        if (refusing === undefined || refused || writing === 'read' || !args.join(' ').includes(refusing)) return;
        refused = true;
        throw new Error('the forge refuses the write');
      },
      directories: async () => ({ workspace: async (card) => ({ path: WORKSPACE, branch: `rigger-${card}` }), judgeDirectory: place('/judges/reviewer'), escalationDirectory: place('/escalations/pm') }),
      dispatching: {
        contact: async () => true,
        after: () => () => {},
        removeScratch: async () => ({ left: [], unrecorded: [] }),
        l2: { carriesEscalation: async () => false },
        role: async ({ answer, cwd }) => {
          asked.push({ role: answer.role, instruction: answer.instruction, facts: answer.facts });
          return { command: '/agent', args: [], cwd, workspace: cwd, env: {}, timeout: answer.timeout, provider: answer.provider, running: answer.role };
        },
        dispatch: async ({ running, id }) => {
          if (ending === undefined || running !== 'pm') return { exit: cause.exits[running], stdout: Buffer.from(''), stderr: Buffer.from('') };
          unreadable = true;
          if (ending.note !== undefined) side.alter((repository) => { repository.issues.find(({ number }) => number === CARD).comments.push({ body: ['```rigger-escalation', `category: ${ending.note.category}`, 'item: 1', `reason: ${ending.note.reason}`, `dispatch: ${id}`, '```'].join('\n'), createdAt: '2026-12-15T11:00:00Z' }); });
          return { exit: ending.exit, stdout: Buffer.from(''), stderr: Buffer.from('') };
        },
      },
    });
    const building = workerActivities(side.given);
    const claims = claimsDouble({ answer: async ({ card }) => {
      const ran = [];
      runs.push(ran);
      if (runs.length > RUNS) return { action: 'ignore', code: null };
      const acts = await building;
      return cardRun(stopping ? { ...acts, dispatchRole: async (input) => { if (input.escalation) throw UNHEARD(); return acts.dispatchRole(input); } } : acts, { card, now: START, ran });
    } });
    return engineOver(side, { claims, clock });
  };
  const view = workersWorld(world);
  const issue = () => view.held().repository.issues.find(({ number }) => number === CARD);
  return {
    start, asked, runs,
    roles: () => asked.map(({ role }) => role),
    // The fake forge records each move beside the board it was seeded with.
    column: () => Object.keys(rigger.board.columns).find((key) => rigger.board.columns[key] === (view.moves().at(-1) ?? view.held().model.items[0].column)),
    labels: () => issue().labels ?? [],
    routings: () => (issue().comments ?? []).filter(({ body }) => body.startsWith(ROUTING_LINE)),
    escalations: () => view.events().filter(({ event }) => event === 'review.escalate'),
    record: (event) => view.events().filter((each) => each.event === event),
  };
}

/** Asserts the card's latest escalation went to the owner, the role having been dispatched `times` times in all. */
function toOwner(here, times) {
  assert.equal(here.escalations().at(-1).destination, 'owner', 'the next ambiguity goes to the owner');
  assert.equal(here.column(), 'owner');
  assert.equal(here.roles().filter((role) => role === 'pm').length, times, `the role was dispatched ${times} times in all: ${here.roles()}`);
}

// The break: the card workflow's escalation goes to the owner, moves the card or labels it, where the cause goes to the role.
// proves R-ESCALATE-37
test('on the card workflow, each of the two causes dispatches the named role once, with the card in its column and no escalation label', async (t) => {
  await eachCause(t, async (cause) => {
    const here = scene(cause);
    await here.start().run();
    assert.deepEqual(here.roles(), cause.first);
    assert.equal(here.column(), cause.column, 'the card in its column');
    assert.ok(!here.labels().includes('rigger:escalated'), 'no escalation label');
    assert.deepEqual(here.escalations().map(({ destination }) => destination), ['pm'], 'none to the owner');
    assert.equal(here.routings().length, 1);
    if (cause.again === 'reviewer') assert.deepEqual(here.runs.at(-1), ROUTED_JUDGE_RUN, 'the activities the Service records for the same run');
  });
});

// The break: the `escalate` activity hands L2 the maker's escalation without its workspace, so the
// role is dispatched with no path to the files the maker left.
// proves R-ESCALATE-38
test('on the card workflow, the role the `escalate` activity routes a maker that delivered nothing to is dispatched with an instruction holding the usable path of that maker\'s workspace', async () => {
  const here = scene(CAUSES['a maker that delivered nothing']);
  await here.start().run();
  assert.ok(here.runs[0].includes('escalate'), `the premise: the \`escalate\` activity ran: ${here.runs[0]}`);
  const routed = here.asked.filter(({ role }) => role === 'pm');
  assert.equal(routed.length, 1, 'the premise: the role was dispatched');
  assert.ok(routed[0].instruction.includes(`Workspace: ${WORKSPACE},`), `the instruction holds the workspace's path: ${routed[0].instruction}`);
});

// The break: a run a clock trigger keeps up sets the card aside for a label that is not coming, or sends it to the role again.
// proves R-ESCALATE-37
test('on the card workflow, for each cause one run a clock trigger keeps up dispatches the maker or judge again, the role once in all, and sends the card\'s next ambiguity to the owner', async (t) => {
  await eachCause(t, async (cause, t) => {
    const here = scene(cause);
    const controller = new AbortController();
    const handed = [];
    const running = here.start({ clock: manualClock(START) }).run({ stop: controller.signal, handOver: (value) => handed.push(value) });
    t.after(() => { controller.abort(); return running.catch(() => {}); });
    // The run hands over its busy period once it claims nothing more, the card with the owner or set aside.
    await waitFor(() => handed.length > 0);
    controller.abort();
    await running;
    assert.equal(here.roles()[cause.first.length], cause.again, `the same run dispatches the ${cause.again} again: ${here.roles()}`);
    toOwner(here, 1);
  });
});

// The break: the next start leaves the card out, starts the judge at another head or acceptance, or hands the maker earlier work.
// proves R-ESCALATE-37
test('on the card workflow, for each cause the next start dispatches the maker from the beginning, or the judge at the same head and acceptance', async (t) => {
  await eachCause(t, async (cause) => {
    const here = scene(cause);
    await here.start().run();
    assert.deepEqual(here.roles(), cause.first, 'the premise: with no clock trigger, the first start ends once the role has');
    await here.start().run();
    const next = here.asked[cause.first.length];
    assert.equal(next?.role, cause.again, `the next start dispatches the ${cause.again} again: ${here.roles()}`);
    if (cause.again === 'engineer') {
      assert.match(next.instruction, /as the maker for card #12/, 'the maker starts from the beginning');
      assert.doesNotMatch(next.instruction, /pull request #/);
    } else {
      assert.equal(next.facts.head, TIP);
      assert.deepEqual(next.facts, here.asked[0].facts, 'at the same head and acceptance');
    }
    toOwner(here, 1);
  });
});

// The break: the next start, finding the routing comment of a run that was stopped, sends the card to the role after all.
// proves R-ESCALATE-37
test('on the card workflow, for each cause a stop after the routing comment leaves the next start dispatching no role, and the card\'s next ambiguity goes to the owner', async (t) => {
  await eachCause(t, async (cause) => {
    const here = scene(cause);
    await assert.rejects(here.start({ stopping: true }).run(), 'the stopped run closes failed');
    assert.equal(here.routings().length, 1, 'the premise: the routing comment was posted');
    assert.equal(here.runs.at(-1).at(-1), 'dispatchRole', 'the premise: the run ended in the role\'s dispatch');
    await here.start().run();
    toOwner(here, 0);
    assert.equal(here.routings().length, 1, 'and no second routing comment');
  });
});

// The break: a refused routing comment still dispatches the role, or the next start changes the escalation's category or reason.
// proves R-ESCALATE-37
test('on the card workflow, for each cause a refused routing comment dispatches no role, and the next start escalates the card to the owner with the same category and reason', async (t) => {
  await eachCause(t, async (cause) => {
    const here = scene(cause);
    await assert.rejects(here.start({ refusing: ROUTING_LINE }).run(), 'the run fails at the refused comment');
    assert.equal(here.record('escalation.route-refused').length, 1, 'the premise: the routing comment was refused');
    assert.equal(here.column(), cause.column);
    assert.ok(!here.labels().includes('rigger:escalated'), 'no escalation label');
    const [{ category, reason, destination }] = here.escalations();
    assert.equal(destination, 'pm');
    const before = here.asked.length;
    await here.start().run();
    toOwner(here, 0);
    assert.equal(here.asked.length, before, 'the next start escalates and dispatches nothing');
    const last = here.escalations().at(-1);
    assert.deepEqual([last.category, last.reason], [category, reason], 'with the same category and reason');
    assert.equal(here.routings().length, 0);
  });
});

// The break: the settle of a role whose card's pull requests cannot be read drops the note or the exit, so the maker or judge runs again and the owner never sees the role's answer.
// proves R-ESCALATE-37, R-ESCALATE-21, R-ESCALATE-24, R-ESCALATE-25
test('on the card workflow, for each cause a role\'s note or non-zero exit sends the card to the owner with its category and reason while its pull requests cannot be read, and the next start dispatches nothing', async (t) => {
  await eachCause(t, async (cause) => {
    for (const [what, ending, category, reason] of [
      ['a note', { exit: 0, note: { category: 'critical', reason: 'Which colour?' } }, 'critical', 'Which colour?'],
      ['a non-zero exit', { exit: 7 }, 'ambiguous', 'role pm exited 7'],
    ]) {
      const here = scene(cause);
      await assert.doesNotReject(here.start({ ending }).run(), what);
      toOwner(here, 1);
      const last = here.escalations().at(-1);
      assert.deepEqual([last.category, last.reason], [category, reason], what);
      await here.start().run();
      assert.deepEqual(here.roles(), cause.first, `${what}: the next start dispatches nothing`);
    }
  });
});
