// ABOUTME: Tests that L3 has L1 remove each role's scratch directory as its dispatch ends, for every
// way a dispatch ends against every reason to keep the directory, from the activities and the loop.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AsyncResource } from 'node:async_hooks';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { MockActivityEnvironment } from '@temporalio/testing';

import config from '../rigger.config.mjs';
import { addGroup, recordPath } from '../src/execution/groups.mjs';
import { roleDispatch } from '../src/execution/role.mjs';
import { removeScratch } from '../src/execution/workspace.mjs';
import { admission } from '../src/scheduling/admission.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { activitiesWorld, CARD, NOW } from './activities-world.mjs';
import { repositoryAt } from './git-repository.mjs';
import { loopAgent } from './loop-agent.mjs';
import { manualClock, START } from './loop-clock.mjs';
import { oneTurn } from './loop-world.mjs';
import { dispatchWorld, sharingDigits } from './maker-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const KINDS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'owner'], provisioning: ['install'] } };
/**
 * How far into the attempt time moves here: past each role's timeout, the routed pm's default of
 * four hours among them (`roleTimeout`), and L0's ending of a command, and short of the activity's
 * start-to-close timeout, `START_TO_CLOSE`.
 */
const STILL_FROM = 15_000_000;
const START_TO_CLOSE = 20_000_000;
const ROLES = { engineer: { agent: 'engineer.md', provider: 'claude', timeout: 600_000 }, reviewer: { agent: 'reviewer.md', provider: 'claude', timeout: 600_000 } };
const HEAD = 'a'.repeat(40);
const PUSHED = { branches: ['rigger-12'], rules: { main: [] }, mergeable: { 21: 'MERGEABLE' }, pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, mergeBase: 'd'.repeat(40) }] };
const INTERVAL = 7_000;

/** A pid no command holds, for a process the session leaves running in its group. */
const SURVIVOR = 999_100;

/** L2's answer that routes the card's escalation to the pm. */
const ROUTED = { action: 'escalate', code: 'judge-refused', category: 'ambiguous', raiser: 'maker', destination: 'pm', item: 1, reason: 'the item names no verb', why: 'the maker escalated' };

/** Another dispatch's settled entry with a sign that still stands, which keeps every later command from starting. */
const SIGN = { group: 999_001, started: 1, dispatch: 'd-another', card: 7, settled: true, unread: [{ kind: 'dispatch', reason: 'the census gave no answer' }] };

/** Another dispatch's entry with no sign, its processes not shown gone. */
const UNSETTLED = { group: 999_004, started: 1, dispatch: 'd-another', card: 7 };

/**
 * A maker's dispatch, or judge `reviewer`'s, through L3's activity, L1's real preparation, dispatch
 * and removal, and a controlled host whose one command, `/bin/sh`, does what `way` says. As L3 reads
 * the card's labels, once the dispatch has settled, `atEnd` does what it says to the scratch
 * directory and answers the read. `during` is given the scratch directory while the command runs, and
 * `again` dispatches the same role for the same card once more after the first has ended, and
 * `retried` does so once L2 has decided on the first. With `routed`, the dispatch is that of the
 * role the card's escalation was routed to. `memory` is a no-clock run's, where the activities have one.
 */
async function activityEnds(t, way, { judge, atEnd = async () => false, refuses = () => false, during = () => {}, again = false, retried = false, routed = false, memory } = {}) {
  const root = realpathSync.native(temporaryDirectory('rigger-ends-', { context: t }));
  const place = Object.fromEntries(['workspace', 'main', 'head'].map((name) => [name, join(root, name)]));
  for (const each of Object.values(place)) mkdirSync(each);
  const made = { scratch: join(root, 'worktrees', 'scratch', 'rigger-12'), repository: repositoryAt(join(root, 'repository'), { README: 'fixture\n' }) };
  const agent = loopAgent(manualClock(START));
  const { host } = agent;
  const { clock } = host;
  const running = Promise.withResolvers();
  const preparing = Promise.withResolvers();
  const prepared = Promise.withResolvers();
  const began = [];
  let scratch;
  let pid;
  agent.step = async () => {
    pid = agent.table.at(-1).pid;
    began.push([scratch, readdirSync(scratch).sort()]);
    writeFileSync(join(scratch, 'verdict.md'), 'sound\n');
    repositoryAt(join(scratch, 'own'), { work: 'work\n' });
    if (way.survivor) agent.table.push({ ...agent.table.at(-1), pid: SURVIVOR, ppid: 1 });
    running.resolve();
    return way.exit ?? new Promise(() => {});
  };
  const { spawn } = host;
  host.spawn = (command, ...rest) => {
    if (command !== 'git' && way.absent) throw Object.assign(new Error(`spawn ${command} ENOENT`), { code: 'ENOENT' });
    const child = spawn(command, ...rest);
    // The controlled table lists each real git while it runs, as the host's own does.
    if (command === 'git') {
      const row = { pid: child.pid, group: child.pid, ppid: host.pid(), state: 'S', name: command, command, started: 'Thu Oct 29 12:00:00 2026' };
      agent.table.push(row);
      child.once('exit', () => { agent.table.splice(agent.table.indexOf(row), 1); });
    }
    return child;
  };
  const adapters = { claude: { invocation: async ({ scratch: at }) => {
    scratch = at;
    writeFileSync(join(at, 'adapter'), 'made\n');
    preparing.resolve();
    if (way.preparing) await prepared.promise;
    if (way.unprepared) throw new Error('the adapter answers no invocation');
    return { command: '/bin/sh', args: ['-c', 'session'], input: undefined, unset: [], env: {}, folder: undefined };
  } } };
  const log = [];
  let state;
  const here = activitiesWorld({
    kinds: KINDS, handed: { roles: ROLES, provisioning: { install: { run: 'true', required: true, timeout: 600_000 } }, ...(judge === undefined ? { outcomes: [{ status: 'fulfilled', value: { exit: 0 } }] } : {}) }, ...(judge === undefined ? {} : { stage: 'review', repository: PUSHED }),
    ...(routed ? { stage: 'coding', facts: async () => () => ROUTED } : {}),
    refuses: (event) => refuses(event) || (way.unmade === true && event === 'workspace.made'),
    dispatching: {
      ...(memory === undefined ? {} : { memory }), host, contact: async () => true, after: (delay, done) => { const timer = clock.schedule(AsyncResource.bind(done), delay); return () => clock.cancel(timer); },
      workspace: async () => ({ ...made, path: place.workspace, branch: 'rigger-12' }), judgeDirectory: async () => ({ ...made, path: root, main: place.main, head: place.head }),
      escalationDirectory: async () => ({ ...made, path: root, main: place.main }),
      // Without `judge`, L1 leaves the judge's own directory unswept. That sweep runs git on the real
      // host, whose groups this tier lets nothing signal; `test/judge-leftovers.test.mjs` has it.
      role: async (options) => ({ ...await roleDispatch({ ...options, host, adapters }), judge: undefined }),
      l2: { carriesEscalation: async (card, dispatch) => atEnd({ card, dispatch, state, here, table: agent.table, path: () => join(made.scratch, readdirSync(made.scratch)[0]) }) },
      // Git runs in the removal under a clock of its own, which stands still.
      removeScratch: (ended) => removeScratch({ host: { ...host, clock: manualClock() }, state, repository: made.repository, sink: here.sink, record: here.events, ...ended }),
    },
  });
  state = join(here.directory, 'state');
  if (way.sign) addGroup(state, SIGN);
  if (way.named) addGroup(state, { ...UNSETTLED, scratch: { path: join(made.scratch, way.named) } });
  const logger = Object.fromEntries(['trace', 'debug', 'info', 'warn', 'error', 'log'].map((level) => [level, (...args) => log.push(args.map((each) => (typeof each === 'string' ? each : JSON.stringify(each))).join(' '))]));
  const env = new MockActivityEnvironment({ heartbeatTimeoutMs: 23_000, startToCloseTimeoutMs: START_TO_CLOSE, currentAttemptScheduledTimestampMs: NOW }, { logger });
  const input = { card: CARD, ...(judge === undefined ? {} : { judge }), ...(routed ? { escalation: true } : {}) };
  await env.run(here.acts.decide, { card: CARD });
  if (routed) await env.run(here.acts.escalate, { card: CARD });
  await env.run(here.dispatches.prepareWorkspace, input);
  // Time moves only here, a pause of L0's at a time, once the command has started, and past the
  // role's timeout only where the way is running past it. It stops well short of the activity's
  // start-to-close timeout, by whose deadline the removal answers, since it moves with every turn of
  // the event loop while the removal's real calls run.
  const advancing = async (dispatched) => {
    let settled = false;
    const from = clock.now();
    const end = dispatched.finally(() => { settled = true; });
    end.catch(() => {});
    for (let turns = 0; !settled; turns += 1) {
      assert.ok(turns < 200_000, `the dispatch never settled: ${log.join('\n')}`);
      await new Promise((resolve) => { setImmediate(resolve); });
      if (pid !== undefined && clock.now() - from < STILL_FROM) await clock.advance(clock.now() + (way.running === 'timeout' ? 5_000 : 100));
    }
    return end;
  };
  const run = env.run(here.dispatches.dispatchRole, { ...input, interval: INTERVAL }).then((value) => ({ value }), (reason) => ({ reason: reason.name }));
  if (way.preparing) {
    await preparing.promise;
    env.cancel();
    prepared.resolve();
  }
  if (way.running) {
    await running.promise;
    during(scratch);
    if (way.running === 'cancel') env.cancel();
    if (way.running === 'signal') host.signal(-pid, 'SIGKILL');
    if (way.running === 'ended') await new MockActivityEnvironment().run(here.dispatches.endGroups, { card: CARD });
  }
  const outcome = await advancing(run);
  if (again) assert.deepEqual(await advancing(env.run(here.dispatches.dispatchRole, { ...input, interval: INTERVAL })), { outcome: 'ran' });
  if (retried) {
    assert.equal((await env.run(here.acts.decide, { card: CARD })).action, 'again');
    await env.run(here.acts.decide, { card: CARD });
    await env.run(here.dispatches.prepareWorkspace, input);
    assert.deepEqual(await advancing(env.run(here.dispatches.dispatchRole, { ...input, interval: INTERVAL })), { outcome: 'ran' });
  }
  const left = here.events().filter(({ event }) => event === 'workspace.left');
  return { outcome, left, log, began, here, base: made.scratch, remaining: existsSync(made.scratch) ? readdirSync(made.scratch) : undefined };
}

/** Every way out of a role's dispatch once its scratch directory exists, how L3's activity leaves, and how it does for a judge where L2 is asked about one that never started. */
const WAYS = {
  'its command exits 0': [{ exit: 0 }, { value: { outcome: 'ran' } }],
  'its command exits 1': [{ exit: 1 }, { value: { outcome: 'ran' } }],
  'its command ends by a signal': [{ running: 'signal' }, { value: { outcome: 'ran' } }],
  'its command runs past its time': [{ running: 'timeout' }, { value: { outcome: 'ran' } }],
  'it is cancelled while its command runs': [{ running: 'cancel' }, { reason: 'CancelledFailure' }],
  'its card\'s groups are ended while its command runs': [{ running: 'ended' }, { reason: 'ApplicationFailure' }],
  'it is cancelled during its preparation': [{ preparing: true }, { reason: 'CancelledFailure' }],
  'its preparation fails': [{ unprepared: true }, { value: { outcome: 'ran' } }, { value: { outcome: 'withheld' } }],
  'its command never starts': [{ absent: true }, { value: { outcome: 'ran' } }, { value: { outcome: 'again' } }],
  'the sink refuses the event of its directory\'s make': [{ unmade: true }, { reason: 'ApplicationFailure' }],
  'a sign naming another dispatch keeps its command from starting': [{ sign: true }, { reason: 'ApplicationFailure' }],
};

const checkout = (path) => repositoryAt(join(path, 'found'), { theirs: 'theirs\n' });

/** Every reason to keep the directory, as it stands once the dispatch has settled, and how its row opens. */
const REASONS = {
  'the card carries the escalation label': [async () => true, 'a card carrying the escalation label'],
  'its entry in the record of process groups is unsettled': [async ({ dispatch, state }) => { addGroup(state, { group: 999_002, started: 1, dispatch, card: CARD }); return false; }, 'a sign under'],
  'a sign names it': [async ({ dispatch, state }) => { addGroup(state, { ...SIGN, group: 999_003, dispatch }); return false; }, 'a sign under'],
  'the record of process groups cannot be read': [async ({ state }) => { mkdirSync(state, { recursive: true }); writeFileSync(recordPath(state), '{'); return false; }, 'a sign under'],
  'another directory, holding a checkout, is at its path': [async ({ path }) => {
    const at = path();
    mkdirSync(`${at}-theirs`);
    renameSync(at, join(at, '..', '..', '..', 'ours'));
    renameSync(`${at}-theirs`, at);
    checkout(at);
    return false;
  }, 'a git checkout'],
  'it holds a checkout whose git directory is elsewhere': [async ({ path }) => {
    mkdirSync(join(path(), 'tree'));
    writeFileSync(join(path(), 'tree', '.git'), `gitdir: ${repositoryAt(join(path(), '..', '..', '..', 'elsewhere'), { a: 'a\n' })}/.git\n`);
    return false;
  }, 'a worktree of another repository'],
  'it cannot be removed': [async ({ path }) => { chmodSync(join(path(), '..'), 0o500); return false; }, 'a removal that fails'],
};

// proves R-WORK-78
test('L3\'s activity has a role\'s scratch directory removed whichever way its dispatch ends, for a maker and for a judge, and settles as it would', async (t) => {
  for (const judge of [undefined, 'reviewer']) {
    for (const [what, [way, outcome, judged = outcome]] of Object.entries(WAYS)) {
      const ended = await activityEnds(t, way, { judge });
      assert.deepEqual(ended.remaining, [], `${what}: ${JSON.stringify(ended.left)}`);
      assert.deepEqual(ended.outcome, judge === undefined ? outcome : judged, what);
    }
  }
});

// proves R-WORK-78
test('L3\'s activity has the scratch directory of the role a card\'s escalation is routed to removed whichever way its dispatch ends', async (t) => {
  for (const [what, [way, outcome]] of Object.entries(WAYS)) {
    const ended = await activityEnds(t, way, { routed: true });
    assert.deepEqual(ended.remaining, [], `${what}: ${JSON.stringify(ended.left)}`);
    assert.deepEqual(ended.outcome, outcome, what);
    assert.deepEqual(ended.here.events().filter(({ event }) => event === 'workspace.removed').map(({ role }) => role), ['pm'], what);
  }
});

// proves R-WORK-78
test('a settle of a judge\'s dispatch that waits for its outcome acts on it only once the scratch directory is removed', async (t) => {
  let settling;
  const ended = await activityEnds(t, { exit: 0 }, { judge: 'reviewer', atEnd: async ({ here, path }) => {
    const at = path();
    settling = new MockActivityEnvironment().run(here.acts.settleJudge, { card: CARD, judge: 'reviewer' }).then((answer) => [answer.outcome, existsSync(at)]);
    // A settle that waits for nothing has answered by then, the directory still there.
    let turns = 0;
    await Promise.race([settling, (async () => { while (turns < 1_000) { turns += 1; await new Promise((resolve) => { setImmediate(resolve); }); } })()]);
    return false;
  } });
  const [outcome, there] = await settling;
  assert.notEqual(outcome, 'left', 'the settle found no dispatch to wait for');
  assert.equal(there, false);
  assert.deepEqual([ended.remaining, ended.left], [[], []]);
});

// proves R-WORK-78
test('L3\'s activity keeps the scratch directory of a second attempt in one run where its read of the labels fails after the first attempt\'s showed the escalation label', async (t) => {
  const reads = [async () => true, async () => { throw new Error('the forge gave no answer'); }];
  const ended = await activityEnds(t, { unprepared: true }, { retried: true, atEnd: () => reads.shift()() });
  assert.deepEqual(reads, []);
  assert.equal(ended.remaining.length, 2, JSON.stringify(ended.left));
});

// proves R-WORK-78
test('L3\'s activity keeps the scratch directory for each reason to, whichever way the dispatch ends, names it in the log and the record, and settles as it would', async (t) => {
  for (const [what, [way, outcome]] of Object.entries(WAYS)) {
    for (const [why, [atEnd, row]] of Object.entries(REASONS)) {
      const said = `${what}, and ${why}`;
      // Written once the row's reason stands, so it is in whichever directory is at the path then.
      const ended = await activityEnds(t, way, { atEnd: async (held) => {
        const kept = await atEnd(held);
        writeFileSync(join(held.path(), 'witness'), 'witness\n');
        return kept;
      } });
      if (existsSync(ended.base)) chmodSync(ended.base, 0o700);
      assert.equal(ended.remaining.length, 1, said);
      // Every other reason stops the removal before it deletes anything. A base that takes no removal is met as the directory itself goes, last.
      const witness = join(ended.base, ended.remaining[0], 'witness');
      assert.equal(existsSync(witness) ? readFileSync(witness, 'utf8') : undefined, why === 'it cannot be removed' ? undefined : 'witness\n', said);
      assert.equal(ended.left.length, 1, `${said}: ${JSON.stringify(ended.left)}`);
      const [left] = ended.left;
      // Where the make's event was refused, a checkout is untaken wherever its git directory lies.
      const expected = way.unmade && row.startsWith('a worktree') ? 'a git checkout' : row;
      assert.ok(left.row.startsWith(expected), `${said}: ${left.row}: ${left.reason}`);
      assert.deepEqual([left.card, left.role, left.path], [CARD, 'engineer', join(ended.base, ended.remaining[0])], said);
      assert.ok(ended.log.some((line) => line.includes(left.path) && line.includes(left.row) && line.includes('engineer')), `${said}: the log does not name it: ${ended.log}`);
      assert.deepEqual(ended.outcome, outcome, said);
    }
  }
});

// proves R-WORK-78
test('a git repository a process outside the dispatch puts in the scratch directory while its command runs is removed with it', async (t) => {
  let theirs;
  // `repositoryAt` runs git as this test's own child, so no process of the dispatch makes it.
  const ended = await activityEnds(t, { running: 'signal' }, { during: (path) => { theirs = repositoryAt(join(path, 'theirs'), { kept: 'theirs\n' }); } });
  assert.equal(existsSync(theirs), false);
  assert.deepEqual([ended.remaining, ended.left], [[], []]);
});

// proves R-WORK-78
test('a process the session leaves running in its group is ended before the scratch directory is removed', async (t) => {
  const seen = [];
  const ended = await activityEnds(t, { exit: 0, survivor: true }, { atEnd: async ({ table, path }) => {
    seen.push([table.some(({ pid }) => pid === SURVIVOR), existsSync(path())]);
    return false;
  } });
  assert.ok(ended.here.events().some(({ event, pid }) => event === 'survivor.killed' && pid === SURVIVOR), 'L0 ended no such process');
  assert.deepEqual(seen, [[false, true]]);
  assert.deepEqual([ended.remaining, ended.left], [[], []]);
});

// proves R-WORK-45
test('given a judge\'s session that made a git repository in its scratch directory, removed or kept, the next dispatch of that role for that card runs in an empty one of its own', async (t) => {
  for (const kept of [false, true]) {
    const ended = await activityEnds(t, { exit: 0 }, { judge: 'reviewer', atEnd: async () => kept, again: true });
    assert.equal(ended.began.length, 2, ended.log.join('\n'));
    const [[first, before], [second, after]] = ended.began;
    assert.notEqual(second, first);
    assert.deepEqual([before, after], [['adapter'], ['adapter']], 'a dispatch began with what another left');
    assert.equal(existsSync(join(first, 'own', '.git')), kept);
  }
});

// proves R-WORK-78
test('an event of the removal the sink refuses fails no dispatch of L3\'s activity, and its log says what went unrecorded', async (t) => {
  const ended = await activityEnds(t, { exit: 0 }, { refuses: (event) => event === 'workspace.removed' });
  assert.deepEqual(ended.outcome, { value: { outcome: 'ran' } });
  assert.deepEqual(ended.remaining, []);
  assert.ok(ended.log.some((line) => line.includes('workspace.removed') && line.includes('unrecorded')), ended.log.join('\n'));
});

/** The loop over the ready `cards`, each maker's stand-in doing `plan`, with L1's real removal, begun once `before` has settled, and L2's label read as `reads` answers each in turn. */
function loopEnds({ cards = [1], concurrency = 1, plan = { exit: 0 }, reads = [false], refuse, roles, onAppend, before = async () => {} } = {}) {
  const clock = manualClock();
  const agent = loopAgent(clock);
  for (const card of cards) agent.plan(card, 'engineer', plan);
  let read = 0;
  const removals = [];
  const built = dispatchWorld(agent, {
    clock, cards, concurrency, refuse, onAppend, ...(roles === undefined ? {} : { roles }),
    escalated: async () => {
      const answer = reads[Math.min(read, reads.length - 1)];
      read += 1;
      if (answer instanceof Error) throw answer;
      return answer;
    },
    removeScratch: async (ended) => {
      await before(ended);
      const answer = await removeScratch({ host: agent.host, state: built.directory, repository: join(built.directory, 'workspaces', 'repository'), sink: built.sink, record: built.events, ...ended });
      removals.push(answer);
      return answer;
    },
  });
  const base = join(built.directory, 'workspaces', 'scratch', 'rigger-1');
  return { ...built, agent, removals, remaining: () => (existsSync(base) ? readdirSync(base) : undefined) };
}

const outcomeOf = (built) => built.loop.pull().then((value) => ({ value }), (reason) => ({ reason }));

// proves R-WORK-78
test('L3\'s loop has a maker\'s scratch directory removed where its command ran, where its preparation fails, and where the sink refuses the event of its make', async () => {
  const cases = {
    'its command exits 0': { plan: { exit: 0 } },
    'its command exits 1': { plan: { exit: 1 } },
    'its preparation fails': { roles: { ...config.roles, engineer: { ...config.roles.engineer, agent: '../../outside.md' } } },
    'the sink refuses the event of its make': { refuse: (context, event, fields) => event === 'workspace.made' && fields.role !== undefined },
  };
  for (const [what, options] of Object.entries(cases)) {
    const built = loopEnds(options);
    await outcomeOf(built);
    assert.ok(built.removals.length > 0, `${what}: no removal ran`);
    assert.deepEqual(built.removals.flatMap(({ left }) => left), [], what);
    assert.deepEqual(built.remaining(), [], what);
  }
});

// proves R-WORK-78
test('given a sign naming another dispatch that keeps a maker\'s command from starting, L3\'s loop has its scratch directory removed', async () => {
  // The sign comes to stand between the claim, which reads none, and the maker's command.
  let built;
  const refuse = (context, event, fields) => {
    if (event === 'workspace.made' && fields.role !== undefined) addGroup(built.directory, SIGN);
    return false;
  };
  built = loopEnds({ refuse });
  const { reason } = await outcomeOf(built);
  assert.ok(reason !== undefined, 'the sign stopped nothing');
  assert.deepEqual(built.agent.runs(), [], 'the maker started');
  assert.equal(built.removals.length, 1);
  assert.deepEqual(built.remaining(), []);
});

// proves R-WORK-78
test('L3\'s loop keeps the scratch directory where its read of the labels shows the escalation label, or fails after one under the claim showed it, and removes it where none has, recording the failed read', async () => {
  const unread = new Error('the forge gave no answer');
  // The preparation fails twice, so the claim holds two dispatches of the maker, each read once.
  const roles = { ...config.roles, engineer: { ...config.roles.engineer, agent: '../../outside.md' } };
  /** What the pull came to and each event but the removal's own and its git calls', without what differs from one world to another. */
  const cameTo = async (built) => {
    const { value, reason } = await outcomeOf(built);
    const events = built.events().filter(({ layer, event }) => layer !== 'L0' && !['labels.unread', 'workspace.left', 'workspace.removed'].includes(event)).map(({ layer, event, from, to, card }) => ({ layer, event, from, to, card }));
    const said = JSON.stringify({ value, reasons: [reason, ...(reason?.errors ?? [])].map((each) => each && [each.name, each.code, each.message]), events });
    return said.replaceAll(built.directory, '<world>').replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|(?<=hold-)[0-9a-f]{32}/g, '<id>').replace(/(scratch\/rigger-1\/)[0-9a-f]+/g, '$1<id>');
  };
  const control = await cameTo(loopEnds({ roles, reads: [false] }));
  for (const [reads, kept, failed] of [[[true], 2, 0], [[true, unread], 2, 1], [[unread, unread], 0, 2], [[unread, true], 1, 1], [[true, false], 1, 0]]) {
    const built = loopEnds({ roles, reads });
    const outcome = await cameTo(built);
    const said = JSON.stringify(reads.map(String));
    assert.equal(outcome, control, `${said} changed what the pull came to`);
    assert.equal(built.removals.length, 2, said);
    assert.equal(built.remaining().length, kept, said);
    const events = built.events().filter(({ event }) => event === 'labels.unread');
    assert.deepEqual(events.map(({ layer, card, reason: why }) => [layer, card, why]), Array(failed).fill(['L3', 1, 'the forge gave no answer']), said);
  }
});

// proves R-WORK-78
test('while a maker\'s scratch directory is being removed, another pull of L3\'s loop takes its whole turn, claiming the next card and not the one whose directory it is', async () => {
  const removing = Promise.withResolvers();
  let reached = false;
  const built = loopEnds({ cards: [1, 2], concurrency: 2, before: async ({ card }) => {
    if (card !== 1) return;
    reached = true;
    await removing.promise;
  } });
  const first = built.loop.pull(1);
  let second;
  for (let turns = 0; !reached && turns < 20_000; turns += 1) await oneTurn();
  assert.ok(reached, 'the premise: no removal of the first card\'s directory began');
  built.loop.pull().then((value) => { second = value; }, (reason) => { second = reason; });
  for (let turns = 0; second === undefined && turns < 20_000; turns += 1) await oneTurn();
  const claimed = Array.isArray(second) ? second.map(({ card }) => card) : second;
  const [held] = built.remaining();
  removing.resolve();
  const ended = await first;
  assert.ok(held !== undefined, 'the premise: the first card\'s directory was still there');
  assert.deepEqual(claimed, [2], 'the second pull waited for the removal, or took the first card');
  assert.deepEqual(ended.map(({ card }) => card), [1]);
  assert.deepEqual(built.remaining(), []);
});

/** Runs a maker its provider stopped at a usage limit, `options` going to `loopEnds` and `made` handed the event of its scratch directory's make, and asserts admission closed once, only after the removal had ended, leaving `kept` directories. */
async function limitAfterRemoval({ kept, made = () => {}, ...options }) {
  const print = `${JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected' } })}\n`;
  const roles = { ...config.roles, engineer: { ...config.roles.engineer, provider: 'claude' } };
  const atClose = [];
  const built = loopEnds({ plan: { print, exit: 1 }, roles, ...options, onAppend: (context, event, fields) => {
    if (event === 'workspace.made' && fields.role !== undefined) made(fields);
    if (event === 'admission.close') atClose.push({ ended: built.removals.length, remaining: built.remaining().length });
  } });
  await outcomeOf(built);
  assert.deepEqual(atClose, [{ ended: 1, remaining: kept }]);
  const { closers } = admission({ directory: built.directory, sink: built.sink, run: 'r-read', now: () => START }).read();
  assert.equal(closers.length, 1);
  assert.match(closers[0].reason, /usage limit/);
  return built;
}

// proves R-FAIL-9, R-WORK-78
test('given a maker stopped at a usage limit, L3\'s loop closes admission once, after the removal of its scratch directory has ended, where the read of the card\'s labels fails', async () => {
  const built = await limitAfterRemoval({ reads: [new Error('the forge gave no answer')], kept: 0 });
  assert.equal(built.events().filter(({ event }) => event === 'labels.unread').length, 1);
});

// proves R-FAIL-9, R-WORK-78
test('given a maker stopped at a usage limit, L3\'s loop closes admission once, after the removal of its scratch directory has ended, where that removal fails', async (t) => {
  const built = await limitAfterRemoval({ kept: 1, made: ({ path }) => {
    mkdirSync(join(path, 'closed'), { mode: 0 }); // No removal can read it.
    t.after(() => chmodSync(join(path, 'closed'), 0o700));
  } });
  assert.equal(built.removals[0].left.length, 1);
});

// proves R-FAIL-9, R-WORK-78
test('given a maker stopped at a usage limit, L3\'s loop closes admission once, after its scratch directory is removed, kept for the escalation label, or removed with that event refused', async () => {
  await limitAfterRemoval({ kept: 0 });
  await limitAfterRemoval({ reads: [true], kept: 1 });
  await limitAfterRemoval({ refuse: (context, event) => event === 'workspace.removed', kept: 0 });
});

// proves R-WORK-78
test('L2 reads a card\'s labels anew under the dispatch, and answers no label where the forge answers none, and a failure where it answers no issue', async () => {
  const asked = [];
  const answering = (issue) => columnChanges({ config, sink: { emitter: () => ({ emit: () => {} }) }, cardReads: (card, dispatch) => ({ readIssue: async (number) => { asked.push([card, dispatch, number]); return issue; } }) });
  assert.equal(await answering({ number: 12, labels: ['type:change', 'rigger:escalated'] }).carriesEscalation(12, 'd-1'), true);
  assert.equal(await answering({ number: 12, labels: ['type:change'] }).carriesEscalation(12, 'd-1'), false);
  await assert.rejects(answering(null).carriesEscalation(12, 'd-1'), /#12/);
  assert.deepEqual(asked, Array(3).fill([12, 'd-1', 12]));
});

// The break: L3 hands the make no state directory, so L1 cannot see what its record names.
// proves R-WORK-45
test('L3\'s activity and L3\'s loop each give a dispatch no scratch path that an unsettled entry of L1\'s record names, though nothing is there', async (t) => {
  sharingDigits(t, '0a1b2c3d');
  const ended = await activityEnds(t, { exit: 0, named: '0a1b2c3d' });
  const built = loopEnds();
  addGroup(built.directory, { ...UNSETTLED, scratch: { path: join(realpathSync.native(built.directory), 'workspaces', 'scratch', 'rigger-1', '0a1b2c3d') } });
  await outcomeOf(built);
  for (const events of [ended.here.events(), built.events()]) {
    const names = events.filter(({ event, role }) => event === 'workspace.made' && role !== undefined).map(({ path }) => basename(path));
    assert.equal(names.length, 1, JSON.stringify(events));
    assert.match(names[0], /^0a1b2c3d[0-9a-f]$/);
  }
});

// The break: the judge is remembered only once its directory is gone, so one the Service ends during a long removal is dispatched again.
test('a no-clock run remembers a judge as its command settles, before L3 has its scratch directory removed, whether it ends or is cancelled', async (t) => {
  for (const way of [{ exit: 0 }, { running: 'cancel' }]) {
    const memory = { actions: new Set(), deferred: new Set(), barred: new Set() };
    const seen = [];
    await activityEnds(t, way, { judge: 'reviewer', memory, atEnd: async ({ path }) => { seen.push([memory.actions.size, existsSync(path())]); return false; } });
    assert.deepEqual(seen, [[1, true]], JSON.stringify(way));
  }
});
