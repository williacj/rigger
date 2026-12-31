// ABOUTME: Tests L3's dispatch of a Review card's judges under the card's one claim and slot: after
// the maker in the same claim and for a Review card pulled for them, each in its own directory with
// its steps run in its `head`, concurrently, and how a refused, timed-out or withheld judge ends.

import { traceFile } from './file-trace.mjs';
traceFile('test/judge-dispatch.test.mjs');

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

import { holdingRun, manualClock } from './loop-clock.mjs';
import { controlJudgeCleanup, loopAgent } from './loop-agent.mjs';
import { orderedSteps, withheldStep } from './judge-steps.mjs';
import config from '../rigger.config.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { WORKSPACE_NOT_MADE } from '../src/execution/workspace.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { BASE, DIFF, HEAD, reviewed, judgeDirectoryOf, cardIn, judgeDispatch, judgeWorld as buildJudges, pullFor, recorded } from './judge-world.mjs';
import { COLUMNS, makingJudgeDirectories, waitFor } from './loop-world.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

controlJudgeCleanup(test);

function judgeWorld(options) {
  const clock = manualClock(undefined, { onPause: async () => {} });
  const controlled = loopAgent(clock);
  controlled.host.clock = clock;
  // Observed on macOS 2026-12-23 with /bin/sh -c and each literal script below.
  // true exits 0. test ! -e broken exits 0 absent and 1 present. Without first.out
  // the second step exits 1 and creates nothing. Both successful pwd -P redirects
  // exit 0 and write the physical directory followed by one LF, with both streams empty.
  controlled.step = (args, cwd) => {
    const [flag, script] = args;
    assert.equal(flag, '-c');
    const path = name => join(realpathSync.native(cwd), name);
    if (script === 'test ! -e broken') return Number(existsSync(path('broken')));
    if (script === 'test -e first.out && pwd -P > second.out') {
      if (!existsSync(path('first.out'))) return 1;
      writeFileSync(path('second.out'), realpathSync.native(cwd) + '\n');
    } else if (script === 'pwd -P > first.out') writeFileSync(path('first.out'), realpathSync.native(cwd) + '\n');
    else assert.equal(script, 'true');
    return 0;
  };
  return buildJudges({ ...options, controlled, clock });
}

/** The roles L3 dispatched for card `card`, in the order their L3 `dispatch` events were recorded. */
const rolesDispatched = (built, card) => recorded(built, 'L3', 'dispatch', (each) => each.card === card && each.role !== undefined).map((each) => each.role);

/** The stand-in agent's runs for card `card` in `role`. */
const runsOf = (built, card, role) => built.agent.runs().filter((run) => run.card === card && run.role === role);

/** The index in `built.log` of the first entry `match` holds for. */
const at = (built, match) => built.log.findIndex(match);

/** Whether `entry` of the log is an accepted append of `layer`'s `event` for which `match` holds. */
const appended = (entry, layer, event, match = () => true) => entry.append?.layer === layer && entry.append.event === event && match(entry.append);

test('given a Review card L3 pulls with one open pull request from its line of work, L3 makes no card workspace, dispatches no maker, and dispatches the judges L2 names', SETTLES_WITHIN, async () => {
  const workspaces = [];
  const built = judgeWorld({ ...reviewed(7), workspace: async (card) => { workspaces.push(card); throw new Error('no workspace is made for a Review card pulled for its judges'); } });

  const [reached] = await built.loop.pull();

  assert.deepEqual(workspaces, []);
  assert.deepEqual(rolesDispatched(built, 7).sort(), ['architect', 'reviewer']);
  assert.deepEqual(reached.judges.map(({ role, outcome }) => ({ role, exit: outcome.value?.exit })), [{ role: 'reviewer', exit: 0 }, { role: 'architect', exit: 0 }]);
});

// Each selected assertion gets its own data. No live world escapes the first
// observation's teardown. Path evidence is needed only by the directory test.
function observedPull(options) {
  let result;
  async function collect() {
    const built = judgeWorld(options());
    const [reached] = await built.loop.pull();
    const paths = {};
    const runs = built.agent.runs();
    for (const { card, role, cwd } of runs) {
      if (role === 'engineer') continue;
      try {
        paths[role] = { directory: realpathSync.native(judgeDirectoryOf(built, card, role)), cwd: realpathSync.native(cwd) };
      } catch (failure) {
        paths[role] = { failure };
      }
    }
    return { reached, paths, runs, log: built.log, decisions: built.decisions, events: built.events() };
  }
  return async () => {
    const { events, runs, ...snapshot } = structuredClone(await (result ??= collect()));
    return { ...snapshot, events: () => events, agent: { runs: () => runs } };
  };
}

const reviewPull = observedPull(() => reviewed(7));
const readyPull = observedPull(() => ({ cards: [cardIn(3, COLUMNS.ready)] }));

// proves R-LOOP-11
test('given a kind naming owner beside agent judges, no L3 dispatch event and no L1 dispatch.start names the role owner', SETTLES_WITHIN, async () => {
  const built = await reviewPull();

  assert.ok(rolesDispatched(built, 7).length > 0, 'no judge was dispatched, so the test proves nothing');
  assert.deepEqual(built.events().filter((each) => each.role === 'owner' || (each.event === 'dispatch.start' && /\bowner\b/.test(JSON.stringify(each)))), []);
});

test('L2\'s facts call reads a Review card\'s one open pull request, its diff and its comments before L3 takes any claim', SETTLES_WITHIN, async () => {
  const built = await reviewPull();

  const pull = at(built, (entry) => appended(entry, 'L3', 'pull'));
  assert.ok(pull > 0, JSON.stringify(built.log));
  const before = built.log.slice(0, pull).filter((entry) => entry.read !== undefined).map((entry) => entry.read);
  for (const read of [['readMergeBase', 1007], ['readDiff', 1007], ['readComments', 1007]]) {
    assert.ok(before.some(([operation, what]) => operation === read[0] && what === read[1]), `${read} was not read before the claim: ${JSON.stringify(before)}`);
  }
});

test('given a card whose maker\'s outcome moves it to Review, L3 dispatches the judges L2 names from the facts L2\'s settle answered, under the same claim and with no second pull event', SETTLES_WITHIN, async () => {
  const built = await readyPull();
  const { reached } = built;

  assert.equal(reached.outcome.value.exit, 0);
  assert.equal(reached.settled.status, 'fulfilled');
  const [maker, ...judges] = rolesDispatched(built, 3);
  assert.equal(maker, 'engineer');
  assert.deepEqual(judges.sort(), ['architect', 'reviewer']);
  assert.equal(recorded(built, 'L3', 'pull', (each) => each.card === 3).length, 1);
  assert.deepEqual(recorded(built, 'L3', 'trigger').map((each) => each.trigger), ['pull']);
  const releases = recorded(built, 'L3', 'slot.release', (each) => each.card === 3);
  assert.equal(releases.length, 1);
});

// L3 starts a card's judges at once, in no fixed order, and reads the forge again after each one
// ends. So the window of reads made before the judges ends at whichever judge's dispatch is first.
// It starts at the first pull-request read after the maker ends, so a repeated one falls inside it.
function assertOnlySettleReads(built) {
  const dispatched = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === 'engineer'));
  const ended = at(built, (entry) => appended(entry, 'L1', 'dispatch.end', (each) => each.dispatch === built.log[dispatched]?.append.dispatch));
  assert.ok(dispatched >= 0 && ended > dispatched, `the maker's dispatch did not end: ${JSON.stringify(built.log)}`);
  const settle = built.log.findIndex((entry, index) => index > ended && entry.read?.[0] === 'readPullRequests' && entry.read[1] === 'rigger-3');
  const judges = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => ['reviewer', 'architect'].includes(each.fields.role)));
  assert.ok(settle > ended && judges > settle, JSON.stringify(built.log));
  const between = built.log.slice(settle + 1, judges).filter((entry) => entry.read !== undefined);
  // The settle reads its pull facts once; the accepted move also reads this card's history.
  assert.deepEqual(between.map((entry) => entry.read).sort(), [['readCheckStates', HEAD], ['readComments', 1003], ['readDiff', 1003], ['readEffectiveRules', 'main'], ['readIssueHistory', 3], ['readMergeBase', 1003], ['readMergeable', 1003]]);
}

test('in that case, the fake forge reads only the settle\'s pull facts and moved card\'s acceptance history before the judges\' dispatch', SETTLES_WITHIN, async () => {
  assertOnlySettleReads(await readyPull());
});

// The world of `readyPull` with the `second` judge's directory held back until the `first` judge's
// dispatch has ended and the pull request's comments have been read after it, pulled once.
async function judgedInTurn(first, second) {
  let built;
  let making;
  const dispatchOf = (role) => at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === role));
  const endOf = (role) => at(built, (entry) => appended(entry, 'L1', 'dispatch.end', (each) => each.dispatch === built.log[dispatchOf(role)]?.append.dispatch));
  const firstEndedAndRead = () => endOf(first) >= 0 && built.log.slice(endOf(first)).some((entry) => entry.read?.[0] === 'readComments' && entry.read[1] === 1003);
  const judgeDirectory = async (card, role, head) => {
    if (role === second) await waitFor(firstEndedAndRead, 20_000);
    making ??= makingJudgeDirectories(join(built.scratch, 'workspaces'));
    return making(card, role, head);
  };
  built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)], judgeDirectory });

  await built.loop.pull();

  assert.ok(endOf(first) >= 0 && dispatchOf(second) > endOf(first), `the ${first}'s dispatch did not end before the ${second}'s started: ${JSON.stringify(built.log)}`);
  return built;
}

test('in that case, where the architect\'s dispatch starts and ends before the reviewer\'s starts, the forge serves no other read before the first judge\'s dispatch', SETTLES_WITHIN, async () => {
  assertOnlySettleReads(await judgedInTurn('architect', 'reviewer'));
});

test('in that case, where the reviewer\'s dispatch starts and ends before the architect\'s starts, the forge serves no other read before the first judge\'s dispatch', SETTLES_WITHIN, async () => {
  assertOnlySettleReads(await judgedInTurn('reviewer', 'architect'));
});

test('in that case, the ask after the settle carries exactly the facts the settle answered, its review reads fulfilled, and the judges are dispatched at the head and base the forge served', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)] });
  const settles = [];
  const asks = [];
  const { handed } = built;
  const watched = loop({
    ...handed,
    l2: { ...handed.l2, settled: async (card, outcome) => { const facts = await handed.l2.settled(card, outcome); settles.push(facts); return facts; } },
    decide: (card, outcomes, options) => { asks.push({ settled: settles.length, options }); return handed.decide(card, outcomes, options); },
  });

  await watched.pull();

  assert.equal(settles.length, 1);
  const [settled] = settles;
  // The settle's review reads are fulfilled with what the forge served, each value written by hand.
  assert.deepEqual(settled.pull, { status: 'fulfilled', value: { number: 1003, base: BASE, head: HEAD } });
  assert.deepEqual(settled.diff, { status: 'fulfilled', value: DIFF });
  assert.equal(settled.comments.status, 'fulfilled');
  const asked = asks.filter((each) => each.settled === 1 && each.options?.forge !== undefined);
  assert.ok(asked.length > 0, 'L3 asked L2 nothing after the settle, so the test proves nothing');
  for (const { options } of asked) assert.deepEqual(options.forge, settled);
  for (const role of ['reviewer', 'architect']) {
    const start = judgeDispatch(built, 3, role).l1.find((each) => each.event === 'dispatch.start');
    assert.deepEqual({ base: start.facts.base, head: start.facts.head }, { base: BASE, head: HEAD }, role);
  }
});

test('no judge\'s stand-in reads on its standard input any text of the maker stand-in\'s output', SETTLES_WITHIN, async () => {
  const marker = 'MAKER-OUTPUT-MARKER-6f1c';
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)] });
  built.agent.plan(3, 'engineer', { print: marker });

  const [reached] = await built.loop.pull();

  assert.match(reached.outcome.value.stdout.toString(), new RegExp(marker), 'the maker stand-in did not print its marker, so the test proves nothing');
  const judges = [...runsOf(built, 3, 'reviewer'), ...runsOf(built, 3, 'architect')];
  assert.equal(judges.length, 2);
  for (const run of judges) assert.doesNotMatch(run.input, new RegExp(marker), run.role);
});

// proves R-LOOP-13
test('given a Review card carrying two labels that select different tiers for one of its judge roles, L3 dispatches no judge for it, and the refusal names that role and both labels', SETTLES_WITHIN, async () => {
  const roles = { ...config.roles, architect: { ...config.roles.architect, labels: { 'tier:high': 'high', 'tier:low': 'standard' } } };
  const built = judgeWorld({ ...reviewed(7, ['tier:high', 'tier:low']), roles });

  assert.deepEqual(await built.loop.pull(), []);

  assert.deepEqual(rolesDispatched(built, 7), []);
  assert.deepEqual(recorded(built, 'L3', 'pull'), []);
  const refusals = built.decisions.filter(({ answer }) => answer.action === 'refuse').map(({ answer }) => answer);
  assert.equal(refusals.length, 1, JSON.stringify(built.decisions));
  for (const named of [/\barchitect\b/, /tier:high/, /tier:low/]) assert.match(refusals[0].reason, named);
});

// proves R-LOOP-14
test('each judge\'s dispatch runs with its working directory in the judge directory\'s main, and with head as the directory it may reach, both as the judge directory make answered them', SETTLES_WITHIN, async () => {
  const built = await reviewPull();

  for (const role of ['reviewer', 'architect']) {
    const [run] = runsOf(built, 7, role);
    const { directory, cwd, failure } = built.paths[role];
    if (failure) throw failure;
    assert.equal(cwd, join(directory, 'main'), role);
    const settings = JSON.parse(run.args[run.args.indexOf('--settings') + 1]);
    assert.ok(settings.permissions.allow.includes(`Read(/${join(directory, 'head')}/**)`), JSON.stringify(settings));
    assert.ok(!settings.permissions.allow.some((rule) => rule.includes(`${directory}/main`)), JSON.stringify(settings));
  }
});

test('where L1 cannot make one judge\'s directory, L2 classifies the failure as the environment\'s and withholds that judge, and the other judges\' dispatches proceed', SETTLES_WITHIN, async () => {
  let built;
  const judgeDirectory = async (card, role, head) => {
    if (role === 'reviewer') throw Object.assign(new Error('L1 could not make judge reviewer\'s directory: the disk is full'), { code: WORKSPACE_NOT_MADE, path: join(built.scratch, 'judges', 'reviewer') });
    return makingJudgeDirectories(join(built.scratch, 'workspaces'))(card, role, head);
  };
  built = judgeWorld({ ...reviewed(7), judgeDirectory });

  const [reached] = await built.loop.pull();

  assert.deepEqual(rolesDispatched(built, 7), ['architect']);
  assert.deepEqual(reached.judges.map(({ role }) => role), ['architect']);
  const withheld = recorded(built, 'L2', 'judge.withheld', (each) => each.card === 7);
  assert.deepEqual(withheld.map(({ role, class: classed, reason }) => ({ role, class: classed, reason })), [{ role: 'reviewer', class: 'environment', reason: 'L1 could not make judge reviewer\'s directory: the disk is full' }]);
});

test('for each judge, L3 has L1 make the judge\'s directory before any of that judge\'s dispatches start', SETTLES_WITHIN, async () => {
  const provisioning = { prepare: { run: 'true', required: true } };
  const kinds = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'architect'], provisioning: ['prepare'] } };
  const built = judgeWorld({ ...reviewed(7), kinds, provisioning });

  await built.loop.pull();

  for (const role of ['reviewer', 'architect']) {
    const made = at(built, (entry) => entry.made?.role === role);
    const ids = new Set(recorded(built, 'L3', 'dispatch', (each) => each.role === role).map((each) => each.dispatch));
    const first = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === role));
    assert.ok(made >= 0 && first > made, `${role}: ${JSON.stringify(built.log)}`);
    assert.ok(ids.size === 2, `${role} had its step and itself dispatched: ${[...ids]}`);
  }
});

test('for each judge, L3 hands roleDispatch the card\'s scratch base from the judge directory make, and L1 makes the dispatch\'s own scratch directory in it after L3\'s dispatch event and before the judge\'s dispatch.start, which L1\'s record names as its scratch directory', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  const entries = [];
  built.agent.plan(7, 'reviewer', { hold: true });

  const pulled = built.loop.pull();
  await waitFor(() => built.agent.held(7, 'reviewer'), 20_000);
  entries.push(...readGroups(built.directory));
  built.agent.release(7, 'reviewer');
  await pulled;

  const events = built.events();
  const { l3 } = judgeDispatch(built, 7, 'reviewer');
  const scratch = join(built.scratch, 'workspaces', 'scratch', 'rigger-7', l3.dispatch.slice(2, 10));
  const dispatched = events.indexOf(events.find((each) => each.layer === 'L3' && each.dispatch === l3.dispatch));
  const made = events.findIndex((each) => each.layer === 'L1' && each.event === 'workspace.made' && each.role === 'reviewer' && each.path === scratch);
  const start = events.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === l3.dispatch);
  assert.ok(dispatched >= 0 && dispatched < made && made < start, JSON.stringify(events));
  assert.deepEqual(entries.filter((entry) => entry.dispatch === l3.dispatch).map((entry) => entry.scratch?.path), [realpathSync.native(scratch)]);
});

// proves R-EVIDENCE-6
test('for each judge, L3 dispatches the steps L2 named in that judge\'s head, one at a time, before the judge', SETTLES_WITHIN, async () => {
  await orderedSteps(judgeWorld);
});

test('given a required step failing in one judge\'s head, that judge is not dispatched, and the other judges\' dispatches proceed', SETTLES_WITHIN, async () => {
  await withheldStep(judgeWorld);
});

test('each judge\'s dispatch.start and its record entry name its judge directory, <root>/judges/<topic>/<role>, as the dispatch\'s directory', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  const entries = [];
  built.agent.plan(7, 'reviewer', { hold: true });
  built.agent.plan(7, 'architect', { hold: true });

  const pulled = built.loop.pull();
  await waitFor(() => built.agent.held(7, 'reviewer') && built.agent.held(7, 'architect'), 20_000);
  entries.push(...readGroups(built.directory));
  built.agent.release(7, 'reviewer');
  built.agent.release(7, 'architect');
  await pulled;

  for (const role of ['reviewer', 'architect']) {
    const { l3, l1 } = judgeDispatch(built, 7, role);
    const [start] = l1.filter((each) => each.event === 'dispatch.start');
    assert.equal(start.workspace, judgeDirectoryOf(built, 7, role), role);
    assert.deepEqual(entries.filter((entry) => entry.dispatch === l3.dispatch).map((entry) => realpathSync.native(entry.workspace)), [realpathSync.native(judgeDirectoryOf(built, 7, role))], role);
  }
});

async function leaveProcess(built, role, inGroup) {
  built.agent.plan(7, role, { hold: true });
  const pulled = built.loop.pull();
  await waitFor(() => built.agent.held(7, role));
  const leader = built.agent.holder(7, role);
  const pid = 800000001;
  const cwd = realpathSync.native(join(judgeDirectoryOf(built, 7, role), inGroup ? 'main' : 'head'));
  built.agent.table.push({ pid, cwd, group: inGroup ? leader : pid, ppid: leader, started: 'Thu Oct 29 12:00:00 2026', state: 'S', name: 'child', command: 'child' });
  built.agent.release(7, role);
  await pulled;
  return pid;
}

test('given a judge stand-in that leaves a process of Rigger\'s own user working in its head after it exits, that process is not alive when the judge\'s dispatch settles', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  const pid = await leaveProcess(built, 'reviewer', false);
  const { l1 } = judgeDispatch(built, 7, 'reviewer');
  const killed = l1.findIndex((each) => each.pid === pid && each.event === 'survivor.killed');
  const ended = l1.findIndex((each) => each.event === 'dispatch.end');
  assert.ok(killed >= 0 && killed < ended, JSON.stringify(l1));
  assert.equal(built.agent.table.some(row => row.pid === pid), false);
});

// proves R-LOOP-7
test('given two judges, their dispatch intervals overlap, each stand-in waiting on a file only the other writes', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  built.agent.plan(7, 'reviewer', { write: true, await: 'architect' });
  built.agent.plan(7, 'architect', { write: true, await: 'reviewer' });

  const [reached] = await built.loop.pull();

  assert.deepEqual(reached.judges.map(({ role, outcome }) => ({ role, exit: outcome.value?.exit })), [{ role: 'reviewer', exit: 0 }, { role: 'architect', exit: 0 }]);
  assert.ok(built.agent.wrote(7, 'reviewer') && built.agent.wrote(7, 'architect'));
});

test('each judge\'s dispatch has its own dispatch id, and its L3 dispatch event names its role and tier', SETTLES_WITHIN, async () => {
  const built = await reviewPull();

  const judges = recorded(built, 'L3', 'dispatch', (each) => each.card === 7).sort((a, b) => a.role.localeCompare(b.role));
  assert.deepEqual(judges.map(({ role, tier }) => ({ role, tier })), [{ role: 'architect', tier: config.roles.architect.tier }, { role: 'reviewer', tier: config.roles.reviewer.tier }]);
  assert.equal(new Set(judges.map((each) => each.dispatch)).size, 2);
});

test('given two judges at one head, their dispatch.start events carry the same card, base SHA, head SHA and evidence digest', SETTLES_WITHIN, async () => {
  const built = await reviewPull();

  const starts = ['reviewer', 'architect'].map((role) => judgeDispatch(built, 7, role).l1.find((each) => each.event === 'dispatch.start'));
  const read = starts.map(({ card, facts, digest }) => ({ card, facts: { card: facts.card, base: facts.base, head: facts.head }, digest }));
  assert.match(read[0].digest, /^[0-9a-f]{64}$/);
  assert.deepEqual(read[0], { card: 7, facts: { card: 7, base: BASE, head: HEAD }, digest: read[0].digest });
  assert.deepEqual(read[1], read[0]);
});

test('given a card whose maker L3 dispatches, the maker\'s dispatch.start records the SHA-256 digest of the evidence L2 composed for it', SETTLES_WITHIN, async () => {
  const built = await readyPull();

  const maker = built.decisions.find(({ card, answer }) => card === 3 && answer.action === 'dispatch' && answer.maker !== undefined)?.answer.maker;
  assert.ok(maker !== undefined, 'L2 named no maker, so the test proves nothing');
  const [l3] = recorded(built, 'L3', 'dispatch', (each) => each.card === 3 && each.role === 'engineer');
  const start = built.events().find((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === l3.dispatch);
  assert.equal(start.digest, createHash('sha256').update(maker.evidence, 'utf8').digest('hex'));
});

// proves R-VERDICT-5
test('given L3 dispatching a judge under an id, the instruction that judge\'s stand-in agent received names that id as its marker\'s dispatch', SETTLES_WITHIN, async () => {
  const built = await reviewPull();

  for (const role of ['reviewer', 'architect']) {
    const { l3 } = judgeDispatch(built, 7, role);
    assert.match(l3?.dispatch ?? '', /^d-[0-9a-f-]{36}$/, role);
    const [run] = runsOf(built, 7, role);
    assert.ok(run.input.split('\n').includes(`dispatch: ${l3.dispatch}`), `${role} was handed ${run.input}`);
  }
});

// proves R-EVIDENCE-5, R-VERDICT-5
test('the evidence digest the instruction tells a judge its marker must carry equals the digest its dispatch.start records', SETTLES_WITHIN, async () => {
  const built = await reviewPull();

  for (const role of ['reviewer', 'architect']) {
    const start = judgeDispatch(built, 7, role).l1.find((each) => each.event === 'dispatch.start');
    assert.match(start.digest ?? '', /^[0-9a-f]{64}$/, role);
    const [run] = runsOf(built, 7, role);
    assert.ok(run.input.split('\n').includes(`evidence: ${start.digest}`), `${role}'s dispatch.start records ${start.digest}, and it was handed ${run.input}`);
  }
});

// proves R-SCHED-2
test('given N of 1, two pullable cards and loop().run(), card B is not claimed until every one of card A\'s judge dispatches has handed back its outcome', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(7, COLUMNS.review), cardIn(8, COLUMNS.ready)], forge: { pullRequests: [pullFor(7)] }, concurrency: 1 });
  built.agent.plan(7, 'reviewer', { hold: true });
  built.agent.plan(7, 'architect', { hold: true });

  const ran = built.loop.run();
  await waitFor(() => built.agent.held(7, 'reviewer') && built.agent.held(7, 'architect'), 20_000);
  built.agent.release(7, 'reviewer');
  await waitFor(() => judgeDispatch(built, 7, 'reviewer').l1.some((each) => each.event === 'dispatch.end'), 20_000);
  assert.deepEqual(recorded(built, 'L3', 'pull', (each) => each.card === 8), [], 'card B was claimed while one of card A\'s judges still ran');
  built.agent.release(7, 'architect');
  await ran;

  const events = built.events();
  const ends = ['reviewer', 'architect'].map((role) => events.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.end' && each.dispatch === judgeDispatch(built, 7, role).l3.dispatch));
  const claimB = events.findIndex((each) => each.layer === 'L3' && each.event === 'pull' && each.card === 8);
  assert.ok(claimB > Math.max(...ends), JSON.stringify(events));
});

// proves R-WORK-35
test('a judge still running when its pull request merges is removed only after the judge ends', SETTLES_WITHIN, async () => {
  const removed = [];
  const built = judgeWorld({ cards: [cardIn(7, COLUMNS.review)], forge: { pullRequests: [pullFor(7)] }, removeDirectories: async (card) => { removed.push(card); } });
  built.agent.plan(7, 'reviewer', { hold: true });
  built.agent.plan(7, 'architect', { hold: true });

  const first = built.loop.pull();
  await waitFor(() => built.agent.held(7, 'reviewer') && built.agent.held(7, 'architect'), 20_000);
  built.repository.update(1007, { merged: true });
  assert.deepEqual(await built.loop.pull(), []);
  assert.deepEqual(removed, []);
  built.agent.release(7, 'reviewer');
  built.agent.release(7, 'architect');
  await first;
  if (removed.length === 0) await built.loop.pull();

  assert.deepEqual(removed, [7]);
  const events = built.events();
  const ends = events.filter(({ layer, event, card }) => layer === 'L1' && event === 'dispatch.end' && card === 7);
  const transition = events.findIndex(({ layer, event, card, to }) => layer === 'L2' && event === 'transition' && card === 7 && to === 'done');
  assert.equal(ends.length, 2);
  assert.ok(transition > events.lastIndexOf(ends.at(-1)), JSON.stringify(events));
});

// proves R-SCHED-2
test('the card\'s slot is released only once every judge dispatch under its claim has handed back its outcome: slot.release follows every judge\'s dispatch.end', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)] });
  built.agent.plan(3, 'architect', { write: true, await: 'reviewer' });
  built.agent.plan(3, 'reviewer', { write: true });

  await built.loop.pull();

  const events = built.events();
  const release = events.findIndex((each) => each.layer === 'L3' && each.event === 'slot.release' && each.card === 3);
  for (const role of ['engineer', 'reviewer', 'architect']) {
    const { l3 } = judgeDispatch(built, 3, role);
    const end = events.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.end' && each.dispatch === l3.dispatch);
    assert.ok(end >= 0 && end < release, `${role}: ${JSON.stringify(events)}`);
  }
});

// proves R-SCHED-2
test('given one judge whose stand-in leaves a process in its group after it exits, slot.release follows L0\'s record of that process', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  const pid = await leaveProcess(built, 'architect', true);
  const events = built.events();
  const ended = events.findIndex((each) => ['survivor.killed', 'survivor.unended'].includes(each.event) && each.pid === pid);
  const release = events.findIndex((each) => each.layer === 'L3' && each.event === 'slot.release' && each.card === 7);
  assert.ok(ended >= 0 && ended < release, JSON.stringify(events));
});

test('given one judge\'s dispatch refused at its start event, the other judges\' outcomes still reach L3, and the pull\'s failure names the refused judge and the card', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ ...reviewed(7), refuse: ({ layer, event, fields }) => layer === 'L3' && event === 'dispatch' && fields.role === 'reviewer' });

  const failure = await built.loop.pull().then(() => assert.fail('the pull settled with no failure'), (error) => error);

  const messages = JSON.stringify(failure.errors.flatMap(function flat(error) { return error instanceof AggregateError ? error.errors.flatMap(flat) : [error.message]; }));
  assert.match(messages, /card #7/);
  assert.match(messages, /\breviewer\b/);
  const { l1 } = judgeDispatch(built, 7, 'architect');
  assert.equal(l1.find((each) => each.event === 'dispatch.end')?.exit, 0);
  const [card] = failure.reached.filter((each) => each.card === 7);
  assert.deepEqual(card.judges.filter(({ outcome }) => outcome !== undefined).map(({ role, outcome }) => ({ role, exit: outcome.value?.exit })), [{ role: 'architect', exit: 0 }]);
});

/** What `failure`, a pull's rejection, holds as messages, every AggregateError in it opened, however deep. */
const messagesIn = (failure) => failure.errors.flatMap(function flat(error) { return error instanceof AggregateError ? error.errors.flatMap(flat) : [error.message]; });

/** The maker's result for card `card` among `reached`, a pull's answer, as its workspace, its exit code and its settle's status. */
const makerOf = (reached, card) => reached.filter((each) => each.card === card).map(({ workspace, outcome, settled }) => ({ workspace, exit: outcome?.value?.exit, settled: settled?.status }));

test('given a claim in which the maker exits 0 and opens a pull request, and a judge\'s L3 dispatch event is then refused under the same claim, the pull rejects, its failure\'s reached holds the card with the maker\'s result, and its failure names the card and the judge', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)], refuse: ({ layer, event, fields }) => layer === 'L3' && event === 'dispatch' && fields.role === 'reviewer' });

  const failure = await built.loop.pull().then(() => assert.fail('the pull settled with no failure'), (error) => error);

  assert.deepEqual(built.fake.writes().map(({ args: [, column] }) => column), [COLUMNS.coding, COLUMNS.review], 'the maker did not move the card to Review, so the test proves nothing');
  assert.deepEqual(makerOf(failure.reached, 3), [{ workspace: join(built.scratch, 'workspaces', 'rigger-3'), exit: 0, settled: 'fulfilled' }]);
  assert.ok(messagesIn(failure).some((message) => /card #3/.test(message) && /\breviewer\b/.test(message) && /refused/.test(message)), JSON.stringify(messagesIn(failure)));
  const [card] = failure.reached.filter((each) => each.card === 3);
  assert.deepEqual(card.judges.filter(({ outcome }) => outcome !== undefined).map(({ role, outcome }) => ({ role, exit: outcome.value?.exit })), [{ role: 'architect', exit: 0 }]);
});

test('given that claim where L2\'s judge answer throws for one judge, on a directory outcome that is not L1\'s failure to make it, the pull rejects, its failure\'s reached holds the card with the maker\'s result, and its failure names the card and the judge', SETTLES_WITHIN, async () => {
  let built;
  const judgeDirectory = async (card, role, head) => {
    if (role === 'reviewer') throw new Error('the test fails the make of reviewer\'s directory with no code of L1\'s');
    return makingJudgeDirectories(join(built.scratch, 'workspaces'))(card, role, head);
  };
  built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)], judgeDirectory });

  const failure = await built.loop.pull().then(() => assert.fail('the pull settled with no failure'), (error) => error);

  assert.deepEqual(makerOf(failure.reached, 3), [{ workspace: join(built.scratch, 'workspaces', 'rigger-3'), exit: 0, settled: 'fulfilled' }]);
  assert.ok(messagesIn(failure).some((message) => /card #3's judge `reviewer`/.test(message) && /not L1's failure to make it/.test(message)), JSON.stringify(messagesIn(failure)));
  const [card] = failure.reached.filter((each) => each.card === 3);
  assert.deepEqual(card.judges.filter(({ outcome }) => outcome !== undefined).map(({ role, outcome }) => ({ role, exit: outcome.value?.exit })), [{ role: 'architect', exit: 0 }]);
});

test('given a pull claiming two cards whose makers both run, one with a judge whose L3 dispatch event is refused and one whose judges all hand back, the pull rejects, and its failure\'s reached holds both cards, the second with its judges', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready), cardIn(4, COLUMNS.ready)], concurrency: 2, refuse: ({ layer, card, event, fields }) => layer === 'L3' && card === 3 && event === 'dispatch' && fields.role === 'reviewer' });

  const failure = await built.loop.pull().then(() => assert.fail('the pull settled with no failure'), (error) => error);

  assert.deepEqual(failure.reached.map((each) => each.card).sort(), [3, 4]);
  assert.deepEqual(makerOf(failure.reached, 3), [{ workspace: join(built.scratch, 'workspaces', 'rigger-3'), exit: 0, settled: 'fulfilled' }]);
  assert.deepEqual(makerOf(failure.reached, 4), [{ workspace: join(built.scratch, 'workspaces', 'rigger-4'), exit: 0, settled: 'fulfilled' }]);
  const [four] = failure.reached.filter((each) => each.card === 4);
  assert.deepEqual(four.judges.map(({ role, outcome }) => ({ role, exit: outcome.value?.exit })), [{ role: 'reviewer', exit: 0 }, { role: 'architect', exit: 0 }]);
  assert.equal(failure.errors.length, 1, JSON.stringify(messagesIn(failure)));
});

test('given one judge\'s dispatch that runs past its time, the other judges\' outcomes still reach L3, and the pull\'s answer names that judge and its timeout', SETTLES_WITHIN, async () => {
  const roles = { ...config.roles, reviewer: { ...config.roles.reviewer, timeout: 2_000 } };
  const built = judgeWorld({ ...reviewed(7), roles });
  built.agent.plan(7, 'reviewer', { hold: true });

  const pulled = built.loop.pull();
  await waitFor(() => built.agent.held(7, 'reviewer') && recorded(built, 'L1', 'dispatch.end').length > 0);
  const { clock } = built.handed;
  await clock.advance(clock.now() + 1999);
  // Let any early timeout propagate through the process group before observing the child.
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(built.agent.held(7, 'reviewer'), 'reviewer must still be running at 1999 ms');
  await clock.advance(clock.now() + 1);
  const [reached] = await pulled;

  const judges = Object.fromEntries(reached.judges.map(({ role, outcome }) => [role, outcome.value]));
  assert.equal(judges.reviewer.timedOut, true);
  assert.equal(judges.architect.exit, 0);
  assert.equal(judges.architect.timedOut, false);
});

test('the card\'s column is unchanged by any judge\'s outcome, which the fake board\'s write record shows', SETTLES_WITHIN, async () => {
  const pulled = judgeWorld(reviewed(7));
  pulled.agent.plan(7, 'reviewer', { exit: 3 });
  await pulled.loop.pull();
  assert.deepEqual(pulled.fake.writes(), []);

  const made = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)] });
  made.agent.plan(3, 'architect', { exit: 5 });
  await made.loop.pull();
  assert.deepEqual(made.fake.writes().map(({ args: [, column] }) => column), [COLUMNS.coding, COLUMNS.review]);
});

test('loop is refused when built where judgeDirectory is not a function, naming it, as a workspace handle that is not one is refused', () => {
  const built = judgeWorld(reviewed(7));
  for (const judgeDirectory of [undefined, null, 'judges', {}]) {
    assert.throws(() => loop({ ...built.handed, judgeDirectory }), /\bjudgeDirectory\b/, String(judgeDirectory));
  }
});

import { optionalWorld } from './optional-config-world.mjs';
import { minimalConfig } from './optional-config.mjs';
import { card as consumerCard } from './verb-consumer.mjs';
import { gitIn } from './git-repository.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { spentRounds } from './judge-world.mjs';

/** A new verb invocation over the existing logical-agent and forge contracts, with no judge marker. */
function failingJudgeInvocation(t, options = {}) {
  const settings = minimalConfig();
  settings.kinds.change.judges = ['reviewer'];
  const built = optionalWorld(t, 'minimal', {
    settings,
    items: [consumerCard(10, 'Review')],
    plan: { 10: { reviewer: { exit: 7 } } },
    ...options,
  });
  const head = gitIn(built.consumer, 'rev-parse', 'HEAD').trim();
  gitIn(built.consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-10');
  const { number, title, body, labels } = consumerCard(10, 'Review');
  seedRepositoryAt(built.statePath, { issues: [{ number, title, body, labels }], pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: head, diff: '' }] });
  return { ...built, head };
}

// A started nonzero judge must leave an observable failure, rather than disappearing between runs.
// proves R-LOOP-50
test('1437 A1: a judge exiting nonzero without a verdict records one failure at its dispatched head and acceptance', async (t) => {
  const built = failingJudgeInvocation(t);
  const round = { number: 10, pull: 11, body: consumerCard(10, 'Review').body };
  const spent = () => spentRounds(built.state().repository.pullRequests[0].comments ?? [], round);
  const before = spent();
  await built.start();
  assert.deepEqual(built.fixtureErrors, []);
  const events = built.events();
  const start = events.find(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'reviewer');
  assert.ok(start, 'the reviewer must actually be dispatched');
  const input = built.starts.find(({ command }) => command === 'claude').input;
  const failures = events.filter(({ event }) => event === 'judge.failed');
  assert.equal(failures.length, 1, 'one started judge without a readable verdict must record exactly one judge.failed');
  assert.equal(spent(), before, 'the failure itself spends no round');
  assert.deepEqual(failures.map(({ card, dispatch, role, pull, head, digest, outcome }) => ({ card, dispatch, role, pull, head, digest, outcome })), [{
    card: 10, dispatch: start.dispatch, role: 'reviewer', pull: 11, head: built.head,
    digest: input.match(/^digest: ([0-9a-f]{64})$/m)[1], outcome: { exit: 7, timedOut: false },
  }]);
});

import { acceptanceDigest, composeMarker } from '../src/workflow/marker.mjs';
import { KINDS } from './judge-world.mjs';

/** Fresh L3 handles share only the record reader and stand-in forge; no loop handle is reused. */
function freshJudges(built, options = {}) {
  const clock = options.clock ?? manualClock(undefined, { onPause: async () => {} });
  built.agent.host.clock = clock;
  return loop({ ...built.handed, readRecord: built.events, ...options, clock });
}
const oneJudgeKind = { change: { ...KINDS.change, judges: ['reviewer'] } };
const judgeVerdict = (body = cardIn(7, COLUMNS.review).body, role = 'reviewer') => composeMarker({
  card: 7, pull: 1007, head: HEAD, digest: acceptanceDigest(body), role, provider: config.roles[role].provider,
  verdict: 'sound', items: ['met'], coverage: 'covered',
}, 'Sound');

// A verdict read in an intervening invocation breaks the pair even after that comment is edited.
// proves R-LOOP-28
test('1437 B6: a readable verdict between two fresh failure invocations restarts the count', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await freshJudges(built).pull();
  built.repository.comment(1007, judgeVerdict(), '2026-11-21T01:00:00Z');
  await freshJudges(built).pull();
  assert.ok(recorded(built, 'L2', 'marker.read').some(({ verdict }) => verdict === 'sound'), 'the intervening invocation actually read the verdict');
  built.repository.update(1007, { comments: built.repository.pull(1007).comments.map((comment) => ({ ...comment, lastEditedAt: '2026-11-21T01:01:00Z' })) });
  const failure = await freshJudges(built).pull().then(() => undefined, (error) => error);
  assert.equal(recorded(built, 'L2', 'judge.failed').length, 2);
  assert.deepEqual(recorded(built, 'L2', 'review.escalate'), [], 'a verdict between failures resets the count');
  assert.equal(failure, undefined);
});

import { columnChanges } from '../src/workflow/transitions.mjs';

// Both engine escalation routes restart the count; the label is only the owner's stop signal.
// proves R-LOOP-29
test('1437 B8: a recorded loop or maker escalation separates fresh judge failure invocations', async (t) => {
  for (const raiser of ['loop', 'maker']) await t.test(raiser, async () => {
    const issue = cardIn(7, COLUMNS.review);
    const built = judgeWorld({ cards: [issue], kinds: oneJudgeKind,
      forge: { pullRequests: [pullFor(7)], issues: [{ number: 7, title: issue.title, body: issue.body, labels: issue.labels }] } });
    built.agent.plan(7, 'reviewer', { exit: 7 });
    await freshJudges(built).pull();
    const [card] = await built.fake.operations.readItems();
    const changes = columnChanges({ config: built.handed.config, sink: built.handed.sink, items: built.fake.operations,
      reads: built.repository.operations, repositoryWrites: built.repository });
    await changes.escalated(card, { category: 'ambiguous', raiser, destination: 'owner', reason: 'An earlier question for the owner.' });
    built.fake.setIssueLabels(config.repo, 7, [...issue.labels, 'rigger:escalated']);
    built.fake.setIssueLabels(config.repo, 7, issue.labels);
    await built.fake.operations.moveItem(card.id, COLUMNS.review);
    const failed = await freshJudges(built).pull().then(() => undefined, (error) => error);
    assert.equal(recorded(built, 'L2', 'judge.failed').length, 2);
    assert.equal(recorded(built, 'L2', 'review.escalate').length, 1, `${raiser}: no escalation after the owner's answer`);
    assert.equal(failed, undefined);
  });
});




/** The held agent establishes readiness; only the injected clock expires its judge deadline. */
async function timedJudge(built, { verdict = false } = {}) {
  const clock = manualClock(undefined, { onPause: async () => {} });
  built.agent.plan(7, 'reviewer', { hold: true });
  const running = freshJudges(built, { clock }).pull();
  const result = running.then((value) => ({ value }), (error) => ({ error }));
  await waitFor(() => built.agent.held(7, 'reviewer'), 20_000);
  if (verdict) built.repository.comment(1007, judgeVerdict(), '2026-11-21T02:00:00Z');
  await clock.advance(clock.now() + 1001);
  return await result;
}

// An exited first failure and a timed-out second dispatch form the same bounded failure pair.
// proves R-LOOP-26, R-LOOP-27
test('1437 B2: a fresh timeout invocation completes an earlier exit failure pair', SETTLES_WITHIN, async () => {
  const roles = { ...config.roles, reviewer: { ...config.roles.reviewer, timeout: 1000 } };
  const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind, roles });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await freshJudges(built).pull();
  await timedJudge(built);
  const failures = recorded(built, 'L2', 'judge.failed');
  assert.equal(failures.length, 2);
  assert.equal(failures[1].outcome.timedOut, true, 'the second dispatch really exceeded its injected deadline');
  assert.equal(recorded(built, 'L2', 'review.escalate').length, 1);
});

// A single failure must remain retryable, without spending the pair's second failure in advance.
// proves R-LOOP-27
test('1437 B3: one failure dispatches the judge again in a fresh invocation without escalation', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
  assert.deepEqual(recorded(built, 'L2', 'review.escalate'), []);
  built.agent.plan(7, 'reviewer', { exit: 0 });
  await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
  assert.equal(recorded(built, 'L3', 'dispatch').length, 2, 'the next invocation dispatches the judge again');
  assert.equal(recorded(built, 'L2', 'judge.failed').length, 1);
  assert.deepEqual(recorded(built, 'L2', 'review.escalate'), []);
});

// Failures at different heads or acceptances cannot be paired by a role alone.
// proves R-LOOP-27
test('1437 B4 B5: fresh invocations at a changed head or acceptance do not complete a failure pair', async (t) => {
  for (const changed of ['head', 'acceptance']) await t.test(changed, async () => {
    const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind });
    built.agent.plan(7, 'reviewer', { exit: 7 });
    await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
    const options = {};
    if (changed === 'head') built.repository.update(1007, { sha: '6'.repeat(40) });
    else {
      const prior = built.handed.board;
      options.board = { ...prior, readPriority: async () => {
        const read = await prior.readPriority();
        return { ...read, items: read.items.map((card) => ({ ...card, body: card.body.replace('prints its help', 'prints its usage') })) };
      } };
    }
    await assert.doesNotReject(freshJudges(built, options).pull(), 'the non-escalating invocation must settle successfully');
    const failures = recorded(built, 'L2', 'judge.failed');
    assert.equal(failures.length, 2);
    assert.notEqual(failures[0][changed === 'head' ? 'head' : 'digest'], failures[1][changed === 'head' ? 'head' : 'digest']);
    assert.deepEqual(recorded(built, 'L2', 'review.escalate'), [], `${changed}: these failures are not at one pair`);
  });
});

// A timeout's readable verdict resets earlier failures, including its own failure event.
// proves R-LOOP-28
test('1437 B7 B12: a readable timeout verdict separates failures in either position', async (t) => {
  for (const firstTimeout of [false, true]) await t.test(firstTimeout ? 'B12' : 'B7', async () => {
    const roles = { ...config.roles, reviewer: { ...config.roles.reviewer, timeout: 1000 } };
    const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind, roles });
    if (!firstTimeout) {
      built.agent.plan(7, 'reviewer', { exit: 7 });
      await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
    }
    const ended = await timedJudge(built, { verdict: true });
    assert.equal(ended.error, undefined);
    if (firstTimeout) {
      built.repository.update(1007, { comments: built.repository.pull(1007).comments.map((comment) => ({ ...comment, lastEditedAt: '2026-11-21T02:01:00Z' })) });
      built.agent.plan(7, 'reviewer', { exit: 7 });
      await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
    }
    assert.equal(recorded(built, 'L2', 'judge.failed').length, 2);
    assert.ok(recorded(built, 'L2', 'marker.read').some(({ verdict }) => verdict === 'sound'));
    assert.deepEqual(recorded(built, 'L2', 'review.escalate'), [], 'the timeout verdict breaks the failure pair');
  });
});

// A hand-added label is not a recorded Rigger escalation and therefore cannot reset failures.
// proves R-LOOP-29
test('1437 B9: an owner label added and removed between fresh failures does not reset their pair', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
  built.fake.setIssueLabels(config.repo, 7, ['type:change', 'rigger:escalated']);
  built.fake.setIssueLabels(config.repo, 7, ['type:change']);
  await freshJudges(built).pull().catch(() => {});
  assert.equal(recorded(built, 'L2', 'judge.failed').length, 2);
  assert.equal(recorded(built, 'L2', 'review.escalate').length, 1, 'the unrecorded label does not forgive the first failure');
});

// A second role's failure cannot complete the first role's pair on the same card.
// proves R-LOOP-27
test('1437 B10: two judges failing in separate invocations each have only one failure', SETTLES_WITHIN, async () => {
  const kinds = { change: { ...oneJudgeKind.change, judges: ['reviewer', 'architect'] } };
  const built = judgeWorld({ ...reviewed(7), kinds });
  built.repository.comment(1007, judgeVerdict(undefined, 'architect'), '2026-11-21T00:00:00Z');
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
  assert.deepEqual(recorded(built, 'L3', 'dispatch').map(({ role }) => role), ['reviewer'], 'the architect verdict precedes the reviewer failure rather than resetting its history afterward');
  const comments = built.repository.pull(1007).comments.map((comment) => ({ ...comment, lastEditedAt: '2026-11-21T02:01:00Z' }));
  built.repository.update(1007, { comments });
  built.repository.comment(1007, judgeVerdict(), '2026-11-21T02:02:00Z');
  built.agent.plan(7, 'architect', { exit: 7 });
  await assert.doesNotReject(freshJudges(built).pull(), 'the non-escalating invocation must settle successfully');
  assert.deepEqual(recorded(built, 'L2', 'judge.failed').map(({ role }) => role), ['reviewer', 'architect']);
  assert.deepEqual(recorded(built, 'L2', 'review.escalate'), []);
});

// Clock-held runs have no per-invocation judge memory; the event record still bounds retries.
// proves R-LOOP-26, R-LOOP-27
test('1437 B11: two judge failures in one clock-held run escalate once', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  const clock = manualClock(undefined, { onPause: async () => {} });
  const config = { ...built.handed.config, clock: { poll: 1000, triggers: { later: {
    interval: 3600000, anchor: new Date(clock.now()).toISOString(), catchUp: 'skip', job: 'report',
  } } } };
  const stop = new AbortController();
  const running = freshJudges(built, { config, clock }).run({ stop: stop.signal });
  const result = running.then((value) => ({ value }), (error) => ({ error }));
  try { await waitFor(() => recorded(built, 'L2', 'review.escalate').length === 1, 20_000); }
  finally { stop.abort(); await result; }
  assert.equal(recorded(built, 'L2', 'judge.failed').length, 2);
  assert.equal(recorded(built, 'L2', 'review.escalate')[0].category, 'ambiguous');
});

// proves R-ESCALATE-9
test('reviewer probe: a fresh invocation retries the refused timeout escalation before dispatching again', SETTLES_WITHIN, async () => {
  const roles = { ...config.roles, reviewer: { ...config.roles.reviewer, timeout: 1000 } };
  const built = judgeWorld({ ...reviewed(7), kinds: oneJudgeKind, roles });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await freshJudges(built).pull();
  const refused = await timedJudge(built);
  assert.ok(refused.error, 'the second dispatch escalated and the forge refused the write');
  assert.match(refused.error.errors.flatMap((error) => error.errors ?? [error]).map(({ message }) => message).join('\n'),
    /refuses postIssueComment/);
  assert.equal(recorded(built, 'L2', 'judge.failed').length, 2);
  assert.equal(recorded(built, 'L2', 'judge.failed')[1].outcome.timedOut, true);
  assert.equal(recorded(built, 'L2', 'review.escalate').length, 1, 'the refusal followed the recorded escalation');
  assert.equal((await built.handed.board.readPriority()).items[0].column, COLUMNS.review, 'the refused comment left the card in Review');

  built.agent.plan(7, 'reviewer', { exit: 7 });
  const retried = await freshJudges(built).pull().then(() => undefined, (error) => error);
  assert.ok(retried, 'the retried escalation met the refusing forge again');
  assert.match((retried.errors ?? [retried]).flatMap((error) => error.errors ?? [error]).map(({ message }) => message).join('\n'),
    /refuses postIssueComment/);
  assert.deepEqual({
    dispatches: rolesDispatched(built, 7).length,
    judgeFailures: recorded(built, 'L2', 'judge.failed').length,
    escalationAttempts: recorded(built, 'L2', 'review.escalate').length,
  }, { dispatches: 2, judgeFailures: 2, escalationAttempts: 2 },
  'the new invocation must retry the refused write before dispatching the judge again');
});

import { refusingWrites } from './notice-forge.mjs';
import { PASSING } from './loop-world.mjs';
import { WORKSPACE_REFUSED } from '../src/execution/workspace.mjs';

// The cases of #1663: a judge-failure escalation one of whose writes the forge refused, and what
// the next invocation that reaches the card does with it.

/** Card 7 in Review with acceptance `body`, its one open pull request, and the issue the forge holds for it. */
function escalatable(options = {}, body = PASSING) {
  const issue = { ...cardIn(7, COLUMNS.review), body };
  return judgeWorld({ cards: [issue], kinds: oneJudgeKind,
    forge: { pullRequests: [pullFor(7)], issues: [{ number: 7, title: issue.title, body, labels: issue.labels }] }, ...options });
}

/** L2's column changes over `built`'s board and forge, through `writes` and the board's `items`. */
const changesWith = (built, writes, items = built.fake.operations) => columnChanges({ config: built.handed.config, sink: built.handed.sink, items,
  reads: built.repository.operations, repositoryWrites: writes });

/** Repository writes refusing each write as `refusingWrites` does, each attempt pushed on `trace` as `[name, ...args]`. */
const tracedRefusals = (trace) => Object.fromEntries(Object.entries(refusingWrites())
  .map(([name, write]) => [name, (...args) => { trace.push([name, ...args]); return write(...args); }]));

/** The messages a pull's failure names, nested errors flattened. */
const messagesOf = (failure) => (failure.errors ?? [failure]).flatMap((error) => error.errors ?? [error]).map(({ message }) => message).join('\n');

/** The L2 `review.escalate` events `built` recorded. */
const escalationsOf = (built) => recorded(built, 'L2', 'review.escalate');

/** A fresh invocation's pull, answering its failure, or undefined where it settled. */
const pulled = (built, options) => freshJudges(built, options).pull().then(() => undefined, (error) => error);

/**
 * Row A's setup: the reviewer fails twice in two fresh invocations, each as `fail` makes it fail,
 * and the second's escalation is written through `l2`, judgeWorld's refusing forge by default.
 * Answers the recorded escalation and the second invocation's failure.
 */
async function escalatedOnce(built, { fail = (each, options) => { built.agent.plan(7, 'reviewer', { exit: 7 }); return pulled(each, options); }, l2 } = {}) {
  const first = await fail(built, {});
  assert.equal(first, undefined, `the first failure escalated nothing: ${first?.message}`);
  const failure = await fail(built, l2 === undefined ? {} : { l2 });
  const failures = recorded(built, 'L2', 'judge.failed');
  assert.equal(failures.length, 2, 'the reviewer failed twice');
  const [escalation, ...more] = escalationsOf(built);
  assert.ok(escalation !== undefined && more.length === 0, 'the second failure was escalated once');
  for (const { dispatch } of failures) assert.ok(escalation.reason.includes(dispatch), `the reason names dispatch ${dispatch}`);
  return { escalation, failure };
}

/** Asserts row A's board: the comment refused, the card in Review with no escalation label. */
async function commentRefused(built, failure) {
  assert.ok(failure !== undefined, 'the refused comment was never attempted: the invocation reported no failure');
  assert.match(messagesOf(failure), /refuses postIssueComment/);
  const [card] = (await built.handed.board.readPriority()).items;
  assert.equal(card.column, COLUMNS.review);
  assert.ok(!card.labels.includes('rigger:escalated'));
}

/**
 * Asserts the invocation after `before` escalations escalated the card again with `escalation`'s
 * category and reason and dispatched no judge beyond the `dispatches` already made. Where the forge
 * accepted, a comment names them, the card is in Owner and carries the label; where it refused,
 * `trace` holds a `postIssueComment` naming them.
 */
async function escalatedAgain(built, escalation, { before, dispatches, trace }) {
  const later = escalationsOf(built).slice(before);
  assert.deepEqual(later.map(({ category, reason }) => ({ category, reason })), [{ category: escalation.category, reason: escalation.reason }],
    'the next invocation escalated the card again, once, with the same category and reason');
  // Every field the escalation recorded survives the retry; only when and in which run differ.
  const fields = ({ ts, run, ...rest }) => rest;
  assert.deepEqual(fields(later[0]), fields(escalation), 'the retry records the escalation\'s every field');
  assert.equal(rolesDispatched(built, 7).length, dispatches, 'no judge was dispatched before the escalation');
  const named = (body) => body.includes(escalation.category) && body.includes(escalation.reason);
  if (trace !== undefined) {
    assert.ok(trace.some(([name, number, body]) => name === 'postIssueComment' && number === 7 && named(body)), JSON.stringify(trace));
    return;
  }
  const issue = built.repository.held().issues.find(({ number }) => number === 7);
  assert.ok(issue.comments.some(({ body }) => named(body)), 'a comment names the category and reason');
  assert.ok(issue.labels.includes('rigger:escalated'), 'the issue carries the escalation label');
  assert.equal((await built.handed.board.readPriority()).items[0].column, COLUMNS.owner);
}

/** Kind `change` with `judges` as its agent judges. */
const panelOf = (judges) => ({ change: { ...oneJudgeKind.change, judges } });

/** A judge directory stand-in that refuses `role`'s directory once `refusing()` holds, as L1 refuses a path it may not replace. */
const refusingDirectory = (scratch, role, refusing) => {
  const making = makingJudgeDirectories(join(scratch, 'workspaces'));
  return async (card, asked, head) => {
    if (asked === role && refusing()) throw Object.assign(new Error(`L1 refuses ${asked}'s judge directory`), { code: WORKSPACE_REFUSED });
    return making(card, asked, head);
  };
};

// proves R-ESCALATE-9
test('1663 row A: a refused escalation comment is escalated again by the next invocation, with no judge dispatched', async (t) => {
  await t.test('one judge failing twice', async () => {
    const built = escalatable();
    const { escalation, failure } = await escalatedOnce(built);
    await commentRefused(built, failure);
    built.agent.plan(7, 'reviewer', { exit: 7 });
    const next = await pulled(built, { l2: changesWith(built, built.repository) });
    assert.equal(next, undefined, next?.message);
    await escalatedAgain(built, escalation, { before: 1, dispatches: 2 });
  });
  await t.test('one judge whose role holds a space failing twice', async () => {
    const built = escalatable({ kinds: panelOf(['peer reviewer']), roles: { ...config.roles, 'peer reviewer': config.roles.reviewer } });
    const { validate } = await import('../src/config/validate.mjs');
    assert.deepEqual(validate(built.handed.config), [], 'the config admits the role');
    // The stand-in acts by the role's agent file, the reviewer's.
    const { escalation, failure } = await escalatedOnce(built);
    assert.match(escalation.reason, /^Judge peer reviewer failed twice/);
    await commentRefused(built, failure);
    built.agent.plan(7, 'reviewer', { exit: 7 });
    const next = await pulled(built, { l2: changesWith(built, built.repository) });
    assert.equal(next, undefined, next?.message);
    await escalatedAgain(built, escalation, { before: 1, dispatches: 2 });
  });
  await t.test('two judges of a panel each failing twice, their reasons joined in one escalation', async () => {
    const built = escalatable({ kinds: panelOf(['reviewer', 'architect']) });
    for (const role of ['reviewer', 'architect']) built.agent.plan(7, role, { exit: 7 });
    assert.equal(await pulled(built), undefined);
    const failure = await pulled(built);
    const [escalation, ...more] = escalationsOf(built);
    assert.ok(escalation !== undefined && more.length === 0, 'one escalation for the panel');
    assert.equal(escalation.reason.split('\n').length, 2, `both judges' reasons are joined: ${escalation.reason}`);
    await commentRefused(built, failure);
    const next = await pulled(built, { l2: changesWith(built, built.repository) });
    assert.equal(next, undefined, next?.message);
    await escalatedAgain(built, escalation, { before: 1, dispatches: 4 });
  });
  // Whichever judge leads the panel, its escalation's class, or none, is the panel's.
  for (const [panel, classes] of [[['reviewer', 'architect'], [undefined, undefined]], [['architect', 'reviewer'], ['card-local', 'card-local']]]) {
    await t.test(`one judge failing twice beside another judge whose directory was refused, their reasons joined, the panel ${panel.join(', ')}`, async () => {
      let refusing = false;
      const built = escalatable({ kinds: panelOf(panel) });
      built.handed.judgeDirectory = refusingDirectory(built.scratch, 'architect', () => refusing);
      // The architect's verdict stands at the first invocation, so only the reviewer fails there.
      built.repository.comment(1007, judgeVerdict(undefined, 'architect'), '2026-11-21T00:00:00Z');
      built.agent.plan(7, 'reviewer', { exit: 7 });
      assert.equal(await pulled(built), undefined);
      // An edited verdict governs no more, so the architect is owed again, and its directory is refused.
      built.repository.update(1007, { comments: built.repository.pull(1007).comments.map((comment) => ({ ...comment, lastEditedAt: '2026-11-21T02:01:00Z' })) });
      refusing = true;
      const failure = await pulled(built);
      const [escalation, ...more] = escalationsOf(built);
      assert.ok(escalation !== undefined && more.length === 0, 'one escalation for the panel');
      assert.equal(recorded(built, 'L2', 'judge.failed').length, 2, 'the reviewer failed twice');
      assert.match(escalation.reason, /^Judge reviewer failed twice/m);
      assert.match(escalation.reason, /architect/);
      assert.ok(escalation.reason.includes('\n'), `the two reasons are joined: ${escalation.reason}`);
      await commentRefused(built, failure);
      refusing = false;
      const dispatches = rolesDispatched(built, 7).length;
      const next = await pulled(built, { l2: changesWith(built, built.repository) });
      assert.equal(next, undefined, next?.message);
      await escalatedAgain(built, escalation, { before: 1, dispatches });
      assert.deepEqual(escalationsOf(built).map((each) => each.class), classes);
    });
  }
});

/** The board's item writes, with `moveItem` refused. */
const refusingMoves = (built) => ({ ...built.fake.operations, moveItem: async () => { throw new Error('this board refuses moveItem'); } });

// proves R-ESCALATE-9
test('1663 row B: an escalation whose comment was made but whose move was not is escalated again, with no judge dispatched', async (t) => {
  const setups = {
    'the comment posted, then the move refused': (built) => changesWith(built, built.repository, refusingMoves(built)),
    'the comment made, but reported refused': (built) => changesWith(built, { ...built.repository,
      postIssueComment: async (...args) => { await built.repository.postIssueComment(...args); throw Object.assign(new Error('the forge reported the comment refused'), { made: true }); } }),
  };
  for (const [name, l2] of Object.entries(setups)) await t.test(name, async () => {
    const built = escalatable();
    const { escalation, failure } = await escalatedOnce(built, { l2: l2(built) });
    assert.ok(failure !== undefined, 'the escalation was refused');
    const [card] = (await built.handed.board.readPriority()).items;
    assert.equal(card.column, COLUMNS.review);
    assert.ok(!card.labels.includes('rigger:escalated'));
    assert.ok(built.repository.held().issues[0].comments.some(({ body }) => body.includes(escalation.reason)), 'the comment was made');
    assert.deepEqual(recorded(built, 'L2', 'transition', ({ cause }) => cause === 'escalated'), []);
    built.agent.plan(7, 'reviewer', { exit: 7 });
    const next = await pulled(built, { l2: changesWith(built, built.repository) });
    assert.equal(next, undefined, next?.message);
    await escalatedAgain(built, escalation, { before: 1, dispatches: 2 });
  });
});

// proves R-ESCALATE-9
test('1663 row C: a retried escalation refused again is escalated again by the invocation after, with no judge dispatched in either', SETTLES_WITHIN, async () => {
  const built = escalatable();
  const { escalation, failure } = await escalatedOnce(built);
  await commentRefused(built, failure);
  built.agent.plan(7, 'reviewer', { exit: 7 });
  const trace = [];
  const retried = await pulled(built, { l2: changesWith(built, tracedRefusals(trace)) });
  assert.ok(retried !== undefined, 'the retried escalation met the refusing forge');
  assert.match(messagesOf(retried), /refuses postIssueComment/);
  await escalatedAgain(built, escalation, { before: 1, dispatches: 2, trace });
  await commentRefused(built, retried);
  const next = await pulled(built, { l2: changesWith(built, built.repository) });
  assert.equal(next, undefined, next?.message);
  await escalatedAgain(built, escalation, { before: 2, dispatches: 2 });
});

// proves R-ESCALATE-9, R-LOOP-29
test('1663 row D: a completed judge-failure escalation the owner answered is not escalated again, and the judge is dispatched with its earlier failures counted no more', SETTLES_WITHIN, async () => {
  const built = escalatable();
  const { failure } = await escalatedOnce(built, { l2: changesWith(built, built.repository) });
  assert.equal(failure, undefined, failure?.message);
  const [card] = await built.fake.operations.readItems();
  assert.equal(card.column, COLUMNS.owner);
  assert.equal(recorded(built, 'L2', 'transition', ({ cause }) => cause === 'escalated').length, 1);
  // The owner's answer: the label removed and the card moved back to Review.
  built.fake.setIssueLabels(config.repo, 7, ['type:change']);
  await built.fake.operations.moveItem(card.id, COLUMNS.review);
  built.agent.plan(7, 'reviewer', { exit: 7 });
  const next = await pulled(built, { l2: changesWith(built, built.repository) });
  assert.equal(next, undefined, next?.message);
  assert.equal(escalationsOf(built).length, 1, 'no escalation');
  assert.equal(rolesDispatched(built, 7).length, 3, 'the judge was dispatched');
  assert.equal(recorded(built, 'L2', 'judge.failed').length, 3, 'its third failure was recorded, and escalated nothing');
});

// proves R-ESCALATE-9
test('1663 row E: a refused escalation is escalated again after the head or the acceptance changed, with no judge dispatched', async (t) => {
  for (const changed of ['head', 'acceptance']) await t.test(changed, async () => {
    const built = escalatable();
    const { escalation, failure } = await escalatedOnce(built);
    await commentRefused(built, failure);
    const options = { l2: changesWith(built, built.repository) };
    if (changed === 'head') built.repository.update(1007, { sha: '6'.repeat(40) });
    else {
      const prior = built.handed.board;
      options.board = { ...prior, readPriority: async () => {
        const read = await prior.readPriority();
        return { ...read, items: read.items.map((card) => ({ ...card, body: card.body.replace('prints its help', 'prints its usage') })) };
      } };
    }
    built.agent.plan(7, 'reviewer', { exit: 7 });
    const next = await pulled(built, options);
    assert.equal(next, undefined, next?.message);
    await escalatedAgain(built, escalation, { before: 1, dispatches: 2 });
  });
});

// proves R-ESCALATE-9
test('1663 row F: a refused escalation is escalated again after a verdict of that judge Rigger can read, with no judge dispatched and no merge', SETTLES_WITHIN, async () => {
  const built = escalatable();
  const { escalation, failure } = await escalatedOnce(built);
  await commentRefused(built, failure);
  built.repository.comment(1007, judgeVerdict(), '2026-11-21T03:00:00Z');
  const next = await pulled(built, { l2: changesWith(built, built.repository) });
  assert.equal(next, undefined, next?.message);
  await escalatedAgain(built, escalation, { before: 1, dispatches: 2 });
  assert.deepEqual(built.repository.merges(), [], 'no merge was tried');
});

// proves R-ESCALATE-9, R-LOOP-29
test('1663 row I: a refused escalation of another kind between two judge failures resets their count as today, and the judge is dispatched', async (t) => {
  const others = {
    'raised by a maker': { category: 'ambiguous', raiser: 'maker', destination: 'owner', reason: 'A question for the owner.' },
    'at the round cap': { category: 'ambiguous', raiser: 'loop', destination: 'owner', pull: 1007, head: HEAD, reason: '3 of 3 rounds spent.\nreviewer (needs revision): print it; unmet item 1: The verb prints its help.' },
    'on checks the forge refused': { category: 'ambiguous', raiser: 'loop', destination: 'owner', pull: 1007, head: HEAD, reason: 'Check build failed.' },
  };
  for (const [name, other] of Object.entries(others)) await t.test(name, async () => {
    const built = escalatable();
    built.agent.plan(7, 'reviewer', { exit: 7 });
    assert.equal(await pulled(built), undefined);
    const [card] = await built.fake.operations.readItems();
    await assert.rejects(changesWith(built, refusingWrites()).escalated(card, other), /refuses postIssueComment/);
    assert.equal(escalationsOf(built).length, 1);
    const next = await pulled(built);
    assert.equal(next, undefined, next?.message);
    assert.equal(rolesDispatched(built, 7).length, 2, 'the judge was dispatched');
    assert.equal(recorded(built, 'L2', 'judge.failed').length, 2);
    assert.equal(escalationsOf(built).length, 1, 'the second failure escalated nothing');
  });
  await t.test('raised by a maker quoting an earlier judge-failure escalation\'s reason', async () => {
    const built = escalatable();
    // A completed judge-failure escalation the owner answered, then one fresh failure.
    const { escalation, failure } = await escalatedOnce(built, { l2: changesWith(built, built.repository) });
    assert.equal(failure, undefined, failure?.message);
    const [card] = await built.fake.operations.readItems();
    built.fake.setIssueLabels(config.repo, 7, ['type:change']);
    await built.fake.operations.moveItem(card.id, COLUMNS.review);
    built.agent.plan(7, 'reviewer', { exit: 7 });
    assert.equal(await pulled(built, { l2: changesWith(built, built.repository) }), undefined);
    assert.equal(recorded(built, 'L2', 'judge.failed').length, 3);
    // The maker's escalation quotes the judge failure's reason verbatim, and its comment is refused.
    const [back] = await built.fake.operations.readItems();
    const quoting = { category: 'ambiguous', raiser: 'maker', destination: 'owner', reason: escalation.reason };
    await assert.rejects(changesWith(built, refusingWrites()).escalated(back, quoting), /refuses postIssueComment/);
    const next = await pulled(built, { l2: changesWith(built, built.repository) });
    assert.equal(next, undefined, next?.message);
    assert.deepEqual(escalationsOf(built).map(({ raiser }) => raiser), ['loop', 'maker'], 'the maker\'s escalation is not retried as the judge failure');
    assert.equal(rolesDispatched(built, 7).length, 4, 'the judge was dispatched');
    assert.equal(recorded(built, 'L2', 'judge.failed').length, 4, 'its failure after the maker\'s escalation escalated nothing');
  });
});

// proves R-ESCALATE-9
test('1663 row J: an engine stopped mid-escalation leaves a card the next invocation escalates again, with no judge dispatched', async (t) => {
  const never = () => new Promise(() => {});
  const stops = {
    'after recording review.escalate and before the comment': (built) => changesWith(built, { ...built.repository, postIssueComment: never }),
    'after the comment and before the move': (built) => changesWith(built, built.repository, { ...built.fake.operations, moveItem: never }),
  };
  for (const [name, l2] of Object.entries(stops)) await t.test(name, async () => {
    const built = escalatable();
    built.agent.plan(7, 'reviewer', { exit: 7 });
    assert.equal(await pulled(built), undefined);
    // The stopped invocation never settles: it holds at the write the engine stopped before.
    pulled(built, { l2: l2(built) });
    await waitFor(() => escalationsOf(built).length === 1, 20_000);
    const [escalation] = escalationsOf(built);
    const [card] = (await built.handed.board.readPriority()).items;
    assert.equal(card.column, COLUMNS.review);
    assert.ok(!card.labels.includes('rigger:escalated'));
    const next = await pulled(built, { l2: changesWith(built, built.repository) });
    assert.equal(next, undefined, next?.message);
    await escalatedAgain(built, escalation, { before: 1, dispatches: 2 });
  });
});

// proves R-ESCALATE-9
test('1663 row K: a refused escalation with the event record unreadable is not escalated, no judge is dispatched, and the invocation names the stream', SETTLES_WITHIN, async () => {
  const built = escalatable();
  const { failure } = await escalatedOnce(built);
  await commentRefused(built, failure);
  const stream = join(built.directory, 'unreadable-events.jsonl');
  const readRecord = Object.assign(() => { throw new Error('line 9 is not a recorded event'); }, { stream });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  const next = await pulled(built, { readRecord, l2: changesWith(built, built.repository) });
  assert.ok(next !== undefined, 'the invocation failed');
  assert.ok(messagesOf(next).includes(stream), messagesOf(next));
  assert.equal(escalationsOf(built).length, 1, 'no escalation');
  assert.equal(rolesDispatched(built, 7).length, 2, 'no judge was dispatched');
});

/** Card 7's acceptance with one item reworded, so the marker judgeWorld writes for a judge exiting 0, at `PASSING`'s digest, is none at this one. */
const REWORDED = PASSING.replace('prints its help', 'prints its usage');

/** A marker of the reviewer at `HEAD` and `REWORDED`'s acceptance that Rigger cannot read: it rules no item. */
const unreadableVerdict = () => composeMarker({
  card: 7, pull: 1007, head: HEAD, digest: acceptanceDigest(REWORDED), role: 'reviewer', provider: config.roles.reviewer.provider,
  verdict: 'sound', items: [], coverage: 'covered',
}, 'Unreadable');

/** Waits until a reviewer run newer than the `before` runs already made holds. */
async function newRunHeld(built, before) {
  await waitFor(() => {
    const runs = runsOf(built, 7, 'reviewer');
    return runs.length > before && built.agent.held(7, 'reviewer') && built.agent.holder(7, 'reviewer') === runs.at(-1).pid;
  }, 20_000);
}

/** A fresh invocation in which the reviewer holds until `act` has run, then is released. */
async function heldJudge(built, options, act) {
  const before = runsOf(built, 7, 'reviewer').length;
  built.agent.plan(7, 'reviewer', { hold: true });
  const running = pulled(built, options);
  await newRunHeld(built, before);
  act();
  built.agent.release(7, 'reviewer');
  return running;
}

// Each "in: failed" row of R-LOOP-50's table, as row A's setup.
// proves R-ESCALATE-9
test('1663 row A for each failure kind of R-LOOP-50: the refused escalation is escalated again, with no judge dispatched', async (t) => {
  const roles = { ...config.roles, reviewer: { ...config.roles.reviewer, timeout: 1000 } };
  const kinds = {
    'exited non-zero with no verdict': (built, options) => { built.agent.plan(7, 'reviewer', { exit: 7 }); return pulled(built, options); },
    'exited successfully with no verdict': (built, options) => { built.agent.plan(7, 'reviewer', { exit: 0 }); return pulled(built, options); },
    'exited leaving a verdict Rigger cannot read': (built, options) => heldJudge(built, options, () => built.repository.comment(1007, unreadableVerdict(), new Date().toISOString())),
    'ran past its time leaving no verdict Rigger can read': async (built, options) => {
      const clock = { ...manualClock(), pause: async () => {} };
      const before = runsOf(built, 7, 'reviewer').length;
      built.agent.plan(7, 'reviewer', { hold: true });
      const running = pulled(built, { ...options, clock });
      await newRunHeld(built, before);
      await clock.advance(clock.now() + 1001);
      return running;
    },
  };
  for (const [name, fail] of Object.entries(kinds)) await t.test(name, async () => {
    const built = escalatable({ roles }, REWORDED);
    const { escalation, failure } = await escalatedOnce(built, { fail });
    const failures = recorded(built, 'L2', 'judge.failed');
    if (name.startsWith('ran past')) assert.ok(failures.every(({ outcome }) => outcome.timedOut), 'each dispatch ran past its time');
    else assert.ok(failures.every(({ outcome }) => !outcome.timedOut && (outcome.exit === 0) === !name.includes('non-zero')), JSON.stringify(failures));
    await commentRefused(built, failure);
    built.agent.plan(7, 'reviewer', { exit: 7 });
    const next = await pulled(built, { l2: changesWith(built, built.repository) });
    assert.equal(next, undefined, next?.message);
    await escalatedAgain(built, escalation, { before: 1, dispatches: 2 });
  });
});

import { appendFileSync } from 'node:fs';

// Losing the event history must preserve the current failure without inventing a pair.
// proves R-LOOP-26
test('1437 unreadable record: once records the second failure without escalation and names the unreadable stream', async (t) => {
  let calls = 0;
  let built;
  built = failingJudgeInvocation(t, { beforeAgent: async () => {
    if (++calls === 2) appendFileSync(join(built.consumer, '.rigger', 'events.jsonl'), 'unreadable event\n');
  } });
  await built.start();
  const result = await built.start();
  const stream = join(built.consumer, '.rigger', 'events.jsonl');
  const events = readFileSync(stream, 'utf8').split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
  assert.equal(events.filter(({ event }) => event === 'judge.failed').length, 2, 'the current failure is still recorded');
  assert.deepEqual(events.filter(({ event }) => event === 'review.escalate'), []);
  assert.ok(result.text.includes(stream), 'the verb names the record it could not read');
});

import { dispatch } from '../src/execution/run.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { steppedClock, teardownOverHeldStart } from './loop-world.mjs';

// Harness diagnostics for #1654 on judgeWorld()'s teardown, H2.

test('judgeWorld\'s teardown settles when the only L1 dispatch.start with no L1 dispatch.end is one its refuse refused', async (t) => {
  // The subtest settles only once its after hook, judgeWorld()'s teardown, has settled. A teardown
  // that counted the refused start would wait on it until the backstop.
  await t.test('a world whose sink refuses an L1 dispatch.start', async () => {
    const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)], refuse: ({ layer, event }) => layer === 'L1' && event === 'dispatch.start' });
    // L1's own dispatch, handed the world's sink as L3 hands it: the sink refuses its start, so it
    // starts nothing, arms no timer and records no end.
    const failure = await dispatch({ id: 'd-refused', card: 3, directory: built.directory, sink: built.handed.sink, command: 'claude', args: [], timeout: 1_000 }).then(() => undefined, (error) => error);
    assert.equal(failure?.code, EVENT_REFUSED, `L1's dispatch was not refused at its start: ${failure?.message}`);
    const tried = (event) => built.attempts.filter((each) => each.layer === 'L1' && each.event === event).length;
    assert.deepEqual({ starts: tried('dispatch.start'), ends: tried('dispatch.end'), recorded: recorded(built, 'L1', 'dispatch.start').length }, { starts: 1, ends: 0, recorded: 0 }, 'the world did not leave one refused L1 start and no end, so the test proves nothing');
  });
});

test('judgeWorld\'s teardown, over an accepted L1 dispatch.start with no end, is still waiting with its clock 405999 ms on and has given up at 406000 ms', async (t) => {
  const clock = steppedClock(t);
  const { seen, ends } = await teardownOverHeldStart(t, clock, () => {
    const built = judgeWorld({ cards: [cardIn(1, COLUMNS.ready)] });
    return { attempts: built.attempts, emitter: built.handed.sink.emitter };
  }, [405_999, 406_000]);
  assert.deepEqual(seen, [false, true], 'whether the teardown had settled with its clock 405999 and 406000 ms on');
  assert.equal(ends, 0, 'the held dispatch ended, so the teardown did not give up');
});

// proves R-ESCALATE-9
test('label-row probe: an escalation whose label the forge refused is escalated again at the next invocation', SETTLES_WITHIN, async () => {
  const issue = cardIn(7, COLUMNS.review);
  const built = judgeWorld({ cards: [issue], kinds: oneJudgeKind,
    forge: { pullRequests: [pullFor(7)], issues: [{ number: 7, title: issue.title, body: issue.body, labels: issue.labels }] } });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await freshJudges(built).pull();
  const [card] = await built.fake.operations.readItems();
  const changes = columnChanges({ config: built.handed.config, sink: built.handed.sink, items: built.fake.operations,
    reads: built.repository.operations, repositoryWrites: {
      postIssueComment: built.repository.postIssueComment,
      addIssueLabel: async () => { throw new Error('the forge refuses addIssueLabel'); },
    } });
  await assert.rejects(changes.escalated(card, { category: 'ambiguous', raiser: 'loop', destination: 'owner', reason: 'Judge reviewer failed twice.' }),
    /escalation label rigger:escalated was refused/);
  assert.equal((await built.fake.operations.readItems())[0].column, COLUMNS.owner, 'the move was made');
  const before = rolesDispatched(built, 7).length;
  built.agent.plan(7, 'reviewer', { exit: 7 });
  await freshJudges(built).pull().catch(() => {});
  assert.deepEqual({
    escalations: recorded(built, 'L2', 'review.escalate').length,
    judgeDispatches: rolesDispatched(built, 7).length - before,
    column: (await built.fake.operations.readItems())[0].column,
  }, { escalations: 2, judgeDispatches: 0, column: COLUMNS.owner },
  'a later invocation escalates the card again (R-ESCALATE-9, the label row), and dispatches no judge');
});

import { factsCall } from '../src/workflow/facts.mjs';
import { ROUTING_LINE } from '../src/workflow/escalation.mjs';
import { removeCardDirectories, removeScratch } from '../src/execution/workspace.mjs';
import { sharingDigits } from './maker-world.mjs';
import { readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { markerComment } from './fake-repository.mjs';

// The cases of #1664: an escalation the forge left partly written, or one written whole and
// answered, and what the next invocations that reach the card do with it.

const ESCALATED = 'rigger:escalated';
const OPENING = 'Rigger escalates card #7';

/** Card 7 as `built`'s board holds it. */
const boardCard = async (built) => (await built.handed.board.readPriority()).items[0];
const columnOf = async (built) => (await boardCard(built)).column;

/** The label on the board and the issue at once, as one forge holds both. */
async function labelling(built, number, label) {
  await built.repository.addIssueLabel(number, label);
  const card = await boardCard(built);
  built.fake.setIssueLabels(config.repo, number, [...new Set([...card.labels, label])]);
}

/** Repository writes a forge accepts. */
const accepting = (built) => ({ ...built.repository, addIssueLabel: (number, label) => labelling(built, number, label) });

/** A forge refusing each comment whose text starts `opening`. */
const refusingCommentOf = (built, opening = OPENING) => ({ ...accepting(built), postIssueComment: async (number, body) => {
  if (body.startsWith(opening)) throw new Error('the forge refuses postIssueComment');
  return built.repository.postIssueComment(number, body);
} });

const refusingLabel = (built) => ({ ...accepting(built), addIssueLabel: async () => { throw new Error('the forge refuses addIssueLabel'); } });

/** One invocation: a fresh loop and L2 over `built`, writing through `writes` and `items`, answering its failure. */
function invocation(built, { writes = accepting(built), items = built.fake.operations, ...options } = {}) {
  const l2 = columnChanges({ config: built.handed.config, sink: built.handed.sink, items, reads: built.repository.operations,
    roleReads: () => built.repository.operations, repositoryWrites: writes });
  return pulled(built, { l2, workspaceTip: async () => HEAD, escalationDirectory: built.handed.judgeDirectory, ...options });
}

/** Each of the two writes before the label, refused alone. */
const REFUSED_WRITES = {
  'the comment refused': (built) => ({ writes: refusingCommentOf(built) }),
  'the move refused': (built) => ({ items: refusingMoves(built) }),
};

/**
 * Card 7 in `column` with its issue on the forge, holding `events`, and `pulls`. A maker here opens
 * a pull request only where the test calls `openPull`, or `restore` has it open one on exiting 0.
 */
function cardWorld({ column = COLUMNS.coding, kinds = oneJudgeKind, pulls = [], events, escalate, refuse, provisioning, labels } = {}) {
  const issue = cardIn(7, column, labels);
  const built = judgeWorld({ cards: [issue], kinds, ...(refuse && { refuse }), ...(provisioning && { provisioning }),
    forge: { pullRequests: pulls, issues: [{ number: 7, title: issue.title, body: issue.body, labels: issue.labels, ...(events && { events }) }] } });
  const open = built.repository.open;
  built.repository.open = () => {};
  if (escalate !== undefined) built.handed.config = { ...built.handed.config, escalate };
  if (provisioning !== undefined) built.handed.config = { ...built.handed.config, provisioning };
  return Object.assign(built, { openPull: (changes = {}) => open({ ...pullFor(7), ...changes }), restore: () => { built.repository.open = open; } });
}

const QUESTION = 'Which colour?';
const note = (dispatch, category = 'ambiguous') => ['```rigger-escalation', `category: ${category}`, 'item: 1', `reason: ${QUESTION}`, `dispatch: ${dispatch}`, '```'].join('\n');

/** An invocation whose maker posts an escalation note, opening a pull request first where `open`, and exits `exit`. */
async function makerEscalates(built, { exit = 0, open = () => {}, ...options } = {}) {
  built.agent.plan(7, 'engineer', { hold: true, exit });
  const running = invocation(built, options);
  await waitFor(() => built.agent.held(7, 'engineer'), 20_000);
  const { dispatch } = recorded(built, 'L3', 'dispatch', (each) => each.role === 'engineer').at(-1);
  await built.repository.postIssueComment(7, note(dispatch));
  open(built);
  built.agent.release(7, 'engineer');
  const failure = await running;
  built.agent.plan(7, 'engineer', { exit: 7 });
  return failure;
}

const onePull = (built) => built.openPull();
const comments = (built) => built.repository.held().issues[0].comments ?? [];
const escalationComments = (built) => comments(built).filter(({ body }) => body.startsWith(OPENING));
const naming = (built, { category, reason }) => escalationComments(built)
  .filter(({ body }) => body.includes(`(${category})`) && body.includes(reason)).length;
const pair = ({ category, reason }) => ({ category, reason });

/**
 * One invocation, asserted to escalate the card again, all three facts: the record holds a
 * `review.escalate` with `escalation`'s category and reason, the issue gains a comment naming them,
 * and the card ends in Owner carrying the label. No agent is dispatched.
 */
async function escalatesAgain(built, escalation, options) {
  const before = { events: escalationsOf(built).length, comments: naming(built, escalation), dispatches: rolesDispatched(built, 7).length };
  const failure = await invocation(built, options);
  assert.equal(failure, undefined, failure && messagesOf(failure));
  assert.deepEqual(escalationsOf(built).slice(before.events).map(pair), [pair(escalation)]);
  assert.equal(naming(built, escalation), before.comments + 1, 'the issue gains a comment naming the category and reason');
  assert.equal(await columnOf(built), COLUMNS.owner);
  assert.ok((await boardCard(built)).labels.includes(ESCALATED), 'the escalation label');
  assert.equal(rolesDispatched(built, 7).length, before.dispatches, 'no agent was dispatched');
}

/** An invocation asserted to escalate nothing and dispatch exactly `roles`, leaving the card in `column`. */
async function escalatesNothing(built, { roles = [], column, options } = {}) {
  const before = { events: escalationsOf(built).length, comments: escalationComments(built).length, dispatches: rolesDispatched(built, 7).length };
  await invocation(built, options);
  assert.equal(escalationsOf(built).length, before.events, 'no escalation');
  assert.equal(escalationComments(built).length, before.comments, 'no escalation comment');
  assert.deepEqual(rolesDispatched(built, 7).slice(before.dispatches), roles);
  assert.equal(await columnOf(built), column);
}

/** Escalated again in the next invocation, and nothing more in the one after. */
async function escalatedThenQuiet(built, escalation = escalationsOf(built).at(-1), options = undefined) {
  await escalatesAgain(built, escalation, options);
  await escalatesNothing(built, { column: COLUMNS.owner });
}

/** Asserts the refused invocation left the card unlabelled in `column`. */
async function refused(built, failure, column) {
  assert.ok(failure !== undefined, 'the forge refused a write');
  assert.equal(await columnOf(built), column);
  assert.ok(!(await boardCard(built)).labels.includes(ESCALATED));
}

// proves R-ESCALATE-9
test('1664 rows H1 and H2: a maker\'s escalation in Coding with no pull request, its comment or move refused, is escalated again, whichever way its maker exited', async (t) => {
  for (const [name, refusing] of Object.entries(REFUSED_WRITES)) {
    for (const exit of [0, 7]) await t.test(`${name}, exit ${exit}`, async () => {
      const built = cardWorld();
      await refused(built, await makerEscalates(built, { exit, ...refusing(built) }), COLUMNS.coding);
      assert.equal(escalationsOf(built).length, 1);
      await escalatedThenQuiet(built);
    });
  }
});

// proves R-ESCALATE-9
test('1664 row H3: a maker\'s escalation in Coding with one open pull request, its comment or move refused, is escalated again with the maker\'s category and reason', async (t) => {
  for (const [name, refusing] of Object.entries(REFUSED_WRITES)) await t.test(name, async () => {
    const built = cardWorld();
    await refused(built, await makerEscalates(built, { open: onePull, ...refusing(built) }), COLUMNS.coding);
    assert.equal(escalationsOf(built)[0].raiser, 'maker');
    await escalatedThenQuiet(built);
  });
});

// proves R-ESCALATE-9
test('1664 row H4: the loop\'s escalation of a maker that delivered nothing, its comment or move refused, is escalated again', async (t) => {
  for (const [name, refusing] of Object.entries(REFUSED_WRITES)) await t.test(name, async () => {
    const built = cardWorld();
    await refused(built, await invocation(built, refusing(built)), COLUMNS.coding);
    assert.match(escalationsOf(built)[0].reason, /started its work from the beginning/);
    built.agent.plan(7, 'engineer', { exit: 7 });
    await escalatedThenQuiet(built);
  });
});

/** A reviewer's ruling that the pull request needs revision, which has its maker continue. */
const revision = () => markerComment({ card: 7, pull: 1007, head: HEAD, body: PASSING, verdict: 'needs revision', items: ['unmet'], toSound: 'Print it.' });

// proves R-ESCALATE-9
test('1664 row H5: the loop\'s escalation of a continuing maker that answered nothing, its comment or move refused, is escalated again', async (t) => {
  for (const [name, refusing] of Object.entries(REFUSED_WRITES)) await t.test(name, async () => {
    const built = cardWorld({ pulls: [{ ...pullFor(7), comments: [revision()] }] });
    await refused(built, await invocation(built, refusing(built)), COLUMNS.coding);
    assert.match(escalationsOf(built)[0].reason, /answered nothing/);
    await escalatedThenQuiet(built);
  });
});

// proves R-ESCALATE-9
test('1664 row H6: the loop\'s escalation after a role that exited non-zero, its comment refused, is escalated again, with a pull request open and with none', async (t) => {
  for (const [name, open] of [['one open pull request', onePull], ['none', () => {}]]) await t.test(name, async () => {
    const built = cardWorld({ escalate: { ambiguous: 'pm' } });
    built.agent.plan(7, 'pm', { exit: 7 });
    await refused(built, await makerEscalates(built, { open, writes: refusingCommentOf(built) }), COLUMNS.coding);
    assert.deepEqual(rolesDispatched(built, 7), ['engineer', 'pm']);
    assert.equal(escalationsOf(built).at(-1).reason, 'role pm exited 7');
    await escalatedThenQuiet(built);
  });
});

// proves R-ESCALATE-9
test('1664 row H7: a maker\'s escalation whose routing comment was refused is escalated to the owner with the maker\'s category and reason, no role dispatched', async (t) => {
  for (const [name, open] of [['one open pull request', onePull], ['none', () => {}]]) await t.test(name, async () => {
    const built = cardWorld({ escalate: { ambiguous: 'pm' } });
    await refused(built, await makerEscalates(built, { open, writes: refusingCommentOf(built, ROUTING_LINE) }), COLUMNS.coding);
    assert.equal(recorded(built, 'L2', 'escalation.route-refused').length, 1);
    assert.equal(escalationsOf(built)[0].destination, 'pm');
    await escalatedThenQuiet(built, { category: 'ambiguous', reason: QUESTION });
    assert.equal(escalationsOf(built).at(-1).destination, 'owner');
    assert.deepEqual(rolesDispatched(built, 7), ['engineer']);
  });
});

// proves R-ESCALATE-9
test('1664 row R: an escalation a role handled is not escalated again, with a pull request open and with none', async (t) => {
  await t.test('one open pull request', async () => {
    const built = cardWorld({ escalate: { ambiguous: 'pm' } });
    assert.equal(await makerEscalates(built, { open: onePull }), undefined);
    assert.deepEqual(rolesDispatched(built, 7), ['engineer', 'pm']);
    assert.equal(await columnOf(built), COLUMNS.review);
    await escalatesNothing(built, { roles: ['reviewer'], column: COLUMNS.review });
    await invocation(built);
    assert.equal(escalationsOf(built).length, 1);
    assert.equal(rolesDispatched(built, 7).length, 3, 'the one after dispatches no agent');
  });
  await t.test('none, the maker dispatched next opening one', async () => {
    const built = cardWorld({ escalate: { ambiguous: 'pm' } });
    assert.equal(await makerEscalates(built), undefined);
    assert.equal(await columnOf(built), COLUMNS.coding);
    built.restore();
    built.agent.plan(7, 'engineer', { exit: 0 });
    await escalatesNothing(built, { roles: ['engineer', 'reviewer'], column: COLUMNS.review });
    await invocation(built);
    assert.equal(escalationsOf(built).length, 1);
    assert.equal(rolesDispatched(built, 7).length, 4, 'the one after dispatches no agent');
  });
});

// proves R-ESCALATE-9
test('1664 row Q: an escalation a maker was dispatched after is not escalated again', SETTLES_WITHIN, async () => {
  const built = cardWorld();
  await refused(built, await makerEscalates(built, { writes: refusingCommentOf(built) }), COLUMNS.coding);
  // An earlier Rigger dispatched the maker again after the refused escalation.
  built.handed.sink.emitter({ layer: 'L3', card: 7, dispatch: 'd-earlier' }).emit('dispatch', { role: 'engineer', tier: 'standard', attempt: 1 });
  const before = rolesDispatched(built, 7).length;
  await escalatesNothing(built, { roles: ['engineer'], column: COLUMNS.coding });
  await invocation(built);
  assert.equal(escalationsOf(built).length, 1);
  assert.equal(rolesDispatched(built, 7).length, before + 2);
});

/** Card 7 in Review, one open pull request, its reviewer to fail. */
function judged({ kinds, events, refuse, provisioning } = {}) {
  const built = cardWorld({ column: COLUMNS.review, kinds, events, refuse, provisioning, pulls: [pullFor(7)] });
  built.agent.plan(7, 'reviewer', { exit: 7 });
  return built;
}

/** Two invocations in which the reviewer fails, the second's escalation written as `options` say. */
async function failedTwice(built, options) {
  assert.equal(await invocation(built), undefined);
  const failure = await invocation(built, options);
  assert.equal(escalationsOf(built).length, 1, 'the second failure was escalated');
  built.agent.plan(7, 'reviewer', { exit: 7 });
  return failure;
}

/** Row A: the judge-failure escalation's comment posted and its move made, its label refused. */
async function rowA(options) {
  const built = judged(options);
  await refused(built, await failedTwice(built, { writes: refusingLabel(built) }), COLUMNS.owner);
  return built;
}

// proves R-ESCALATE-9
test('1664 row A: a judge-failure escalation whose label was refused is escalated again, and no judge is dispatched', SETTLES_WITHIN, async () => {
  await escalatedThenQuiet(await rowA());
});

// proves R-ESCALATE-9
test('1664 row A2: row A beside a second judge sound at the head is escalated again, and neither judge is dispatched', SETTLES_WITHIN, async () => {
  const built = judged({ kinds: panelOf(['reviewer', 'architect']) });
  built.repository.comment(1007, judgeVerdict(undefined, 'architect'), '2026-11-21T00:00:00Z');
  await refused(built, await failedTwice(built, { writes: refusingLabel(built) }), COLUMNS.owner);
  await escalatedThenQuiet(built);
});

// proves R-ESCALATE-9
test('1664 rows B1 and B2: a maker\'s escalation whose label was refused is escalated again with one open pull request, none and two', async (t) => {
  const rows = { 'B1, one': onePull, 'B2, none': () => {},
    'B2, two': (built) => { built.openPull(); built.openPull({ number: 1008 }); } };
  for (const [name, open] of Object.entries(rows)) await t.test(name, async () => {
    const built = cardWorld();
    await refused(built, await makerEscalates(built, { open, writes: refusingLabel(built) }), COLUMNS.owner);
    await escalatedThenQuiet(built);
  });
});

/** The card moved by hand to `column`. */
async function movedTo(built, column) {
  const [card] = await built.fake.operations.readItems();
  await built.fake.operations.moveItem(card.id, column);
}

// proves R-ESCALATE-9
test('1664 row T: a failed read of the timeline, fallback included, escalates nothing and names the card and the read, and a later invocation escalates again', async (t) => {
  const failing = (built) => ({ facts: factsCall({ config: built.handed.config, decide: built.handed.decide, reads: { ...built.repository.operations,
    readIssueTimeline: async () => { throw new Error('the timeline read fails'); },
    readIssueLabelChanges: async () => { throw new Error('the label changes read fails'); } } }) });
  const rows = [['row A', COLUMNS.owner, async () => {}], ['row D-4', COLUMNS.review,(built) => movedTo(built, COLUMNS.review)]];
  for (const [name, column, move] of rows) await t.test(name, async () => {
    const built = await rowA();
    await move(built);
    await escalatesNothing(built, { column, options: failing(built) });
    const refusals = built.decisions.map(({ answer }) => answer).filter((answer) => answer.action === 'refuse');
    assert.match(refusals.at(-1)?.reason ?? '', /read of issue #7's timeline failed.*card #7/);
    await escalatedThenQuiet(built, escalationsOf(built)[0]);
  });
});

// The break: the retry is made first, and the label it adds keeps every later pull from removing the directories.
// proves R-ESCALATE-9, R-WORK-56
test('1664: a card whose pull request closed unmerged has its directories removed before its unfinished escalation is tried again, whether or not the removal fails', async (t) => {
  for (const column of [COLUMNS.owner, COLUMNS.review]) for (const fails of [false, true]) await t.test(`${column}, the removal ${fails ? 'fails' : 'succeeds'}`, async () => {
    const built = await rowA();
    const [escalation] = escalationsOf(built);
    built.repository.update(1007, { closed: true });
    await movedTo(built, column);
    const before = { comments: naming(built, escalation), dispatches: rolesDispatched(built, 7).length };
    const calls = [];
    const writes = accepting(built);
    const options = {
      removeDirectories: async (card) => {
        calls.push(['remove', card]);
        if (fails) throw new Error('the removal fails');
      },
      writes: { ...writes, postIssueComment: async (...args) => {
        calls.push(['comment', args[0]]);
        return writes.postIssueComment(...args);
      } },
    };
    const failure = await invocation(built, options);
    if (fails) {
      assert.ok(failure !== undefined, 'the failed removal is reported');
      assert.match(messagesOf(failure), /the removal fails/);
    }
    else assert.equal(failure, undefined, failure && messagesOf(failure));
    assert.deepEqual(calls, [['remove', 7], ['comment', 7]]);
    assert.deepEqual(escalationsOf(built).slice(1).map(pair), [pair(escalation)], 'the original escalation');
    assert.equal(naming(built, escalation), before.comments + 1, 'the issue gains a comment naming the category and reason');
    assert.ok((await boardCard(built)).labels.includes(ESCALATED), 'the escalation label');
    await escalatesNothing(built, { column: COLUMNS.owner, options });
    assert.equal(calls.length, 2, 'nothing more is removed or posted');
    assert.equal(rolesDispatched(built, 7).length, before.dispatches, 'no agent was dispatched');
  });
});

// The break: another refusal of the card, or its removal, is answered ahead of the failed read, so directories go while nobody knows whether the label stands.
// proves R-ESCALATE-9, R-WORK-38, R-WORK-56
test('1664: a closed card whose escalation label is in doubt keeps its directories while the timeline read fails, selected by one kind or two, and has them removed once it is read', async (t) => {
  const kinds = { ...oneJudgeKind, spec: { ...oneJudgeKind.change, select: { labels: ['type:spec'] } } };
  for (const labels of [['type:change'], ['type:change', 'type:spec']]) for (const column of [COLUMNS.owner, COLUMNS.review]) await t.test(`${labels.join(' and ')}, ${column}`, async () => {
    const built = await rowA({ kinds });
    built.repository.update(1007, { closed: true });
    built.fake.setIssueLabels(config.repo, 7, labels);
    await movedTo(built, column);
    const calls = [];
    const reading = (fails) => ({ removeDirectories: async (card) => { calls.push(['remove', card]); }, facts: factsCall({ config: built.handed.config, decide: built.handed.decide,
      answers: { record: built.events, sink: built.handed.sink }, reads: { ...built.repository.operations,
        readIssueTimeline: async (number) => {
          calls.push(['read', number]);
          if (fails) throw new Error('the timeline read fails');
          return built.repository.operations.readIssueTimeline(number);
        },
        ...(fails && { readIssueLabelChanges: async () => { throw new Error('the label changes read fails'); } }) } }) });
    await escalatesNothing(built, { column, options: reading(true) });
    assert.deepEqual(calls, [['read', 7]], 'nothing is removed');
    const { answer } = built.decisions.at(-1);
    assert.equal(answer.action, 'refuse');
    assert.match(answer.reason, labels.length === 1 ? /card #7 .*the timeline read fails$/ : /card #7 .*the timeline read fails; and .*: change, spec$/);
    const options = reading(false);
    calls.length = 0;
    if (labels.length === 1) await escalatesAgain(built, escalationsOf(built)[0], options);
    else await escalatesNothing(built, { column, options });
    assert.deepEqual(calls, [['read', 7], ['remove', 7]], 'removed once it is read');
  });
});

// The break: a name stays held once an escalation kept its directory, though the closed card's removal cleared it.
// proves R-WORK-45, R-WORK-56, R-WORK-78
test('scratch directories the escalation label kept go before a closed card\'s unfinished escalation is tried again, and the dispatch that later does the card again takes the first one\'s name', SETTLES_WITHIN, async (t) => {
  sharingDigits(t, '0a1b2c3d');
  const built = judged();
  const root = join(built.scratch, 'workspaces');
  const base = join(root, 'scratch', 'rigger-7');
  const held = { host: built.handed.host, repository: join(root, 'repository'), sink: built.handed.sink, record: built.events };
  // Its issue carried the label as each judge's dispatch ended, and an owner has since taken it off.
  let escalated = true;
  Object.assign(built.handed, {
    removeScratch: (ended) => removeScratch({ ...held, state: built.directory, ...ended, escalated }),
    removeDirectories: (card) => removeCardDirectories({ ...held, root, topic: 'rigger-{number}', card }),
  });
  await refused(built, await failedTwice(built, { writes: refusingLabel(built) }), COLUMNS.owner);
  const kept = readdirSync(base).sort();
  assert.equal(kept.length, 2, 'the premise: both directories were kept');
  assert.equal(kept[0], '0a1b2c3d');
  escalated = false;

  built.repository.update(1007, { closed: true });
  const atComment = [];
  const writes = accepting(built);
  assert.equal(await invocation(built, { writes: { ...writes, postIssueComment: async (...args) => { atComment.push(existsSync(base)); return writes.postIssueComment(...args); } } }), undefined);
  assert.equal(escalationsOf(built).length, 2, 'the escalation was tried again');
  assert.deepEqual(atComment, [false], 'the directories went before the comment');

  built.fake.setIssueLabels(config.repo, 7, ['type:change']);
  assert.deepEqual(built.repository.held().branches, [], 'the premise: its line of work is gone');
  await movedTo(built, COLUMNS.review);
  const before = built.events().length;
  await invocation(built);
  const made = built.events().slice(before).filter(({ layer, event, role }) => layer === 'L1' && event === 'workspace.made' && role !== undefined);
  assert.deepEqual(made.map(({ role, path }) => [role, basename(path)]).slice(0, 1), [['engineer', '0a1b2c3d']]);
});

// proves R-ESCALATE-9
test('1664 row C: a retry whose label is refused again posts its comment, and the invocation after escalates again', SETTLES_WITHIN, async () => {
  const built = await rowA();
  const [escalation] = escalationsOf(built);
  const before = naming(built, escalation);
  const dispatches = rolesDispatched(built, 7).length;
  const failure = await invocation(built, { writes: refusingLabel(built) });
  assert.deepEqual(escalationsOf(built).map(pair), [pair(escalation), pair(escalation)], 'the card was not escalated again');
  assert.ok(failure !== undefined, 'the retried label write met the refusing forge');
  assert.match(messagesOf(failure), /refuses addIssueLabel/);
  assert.equal(naming(built, escalation), before + 1);
  assert.equal(await columnOf(built), COLUMNS.owner);
  assert.equal(rolesDispatched(built, 7).length, dispatches);
  await escalatesAgain(built, escalation);
});

// proves R-ESCALATE-9
test('1664 rows D1 to D3: row A is escalated again after the head, the acceptance or a readable verdict changed', async (t) => {
  const changes = {
    D1: (built) => { built.repository.update(1007, { sha: '6'.repeat(40) }); },
    D2: (built) => {
      const prior = built.handed.board;
      built.handed.board = { ...prior, readPriority: async () => {
        const read = await prior.readPriority();
        return { ...read, items: read.items.map((card) => ({ ...card, body: card.body.replace('prints its help', 'prints its usage') })) };
      } };
    },
    D3: (built) => { built.repository.comment(1007, judgeVerdict(), '2026-11-21T03:00:00Z'); },
  };
  for (const [name, change] of Object.entries(changes)) await t.test(name, async () => {
    const built = await rowA();
    change(built);
    await escalatedThenQuiet(built);
    assert.deepEqual(built.repository.merges(), []);
  });
});

// proves R-ESCALATE-9
test('1664 row D-4: row A moved by hand to Review is escalated again, with the judge owed and with every agent judge sound', async (t) => {
  for (const sound of [false, true]) await t.test(sound ? 'every judge sound' : 'the judge owed', async () => {
    const built = await rowA();
    await movedTo(built, COLUMNS.review);
    if (sound) built.repository.comment(1007, judgeVerdict(), '2026-11-21T03:00:00Z');
    await escalatedThenQuiet(built);
    assert.deepEqual(built.repository.merges(), []);
  });
});

// proves R-ESCALATE-9
test('1664 row M: row A whose pull request merged is moved to Done with no escalation', SETTLES_WITHIN, async () => {
  const built = await rowA();
  built.repository.update(1007, { merged: true });
  await escalatesNothing(built, { column: COLUMNS.done });
  await escalatesNothing(built, { column: COLUMNS.done });
});

// proves R-ESCALATE-9
test('1664 row L: row A labelled by hand is not escalated again', SETTLES_WITHIN, async () => {
  const built = await rowA();
  built.fake.setIssueLabels(config.repo, 7, ['type:change', ESCALATED]);
  await escalatesNothing(built, { column: COLUMNS.owner });
  await escalatesNothing(built, { column: COLUMNS.owner });
});

// proves R-ESCALATE-9
test('1664 rows K and K2: an escalation whose label write was never tried is escalated again', async (t) => {
  await t.test('K, the sink refused the move\'s transition', async () => {
    let refusing = false;
    const built = judged({ refuse: (each) => refusing && each.layer === 'L2' && each.event === 'transition' && each.fields.cause === 'escalated' });
    assert.equal(await invocation(built), undefined);
    refusing = true;
    await refused(built, await invocation(built), COLUMNS.owner);
    refusing = false;
    built.agent.plan(7, 'reviewer', { exit: 7 });
    await escalatedThenQuiet(built);
  });
  await t.test('K2, the engine killed before the label write', async () => {
    const built = judged();
    assert.equal(await invocation(built), undefined);
    // The stopped invocation never settles: it holds at the write the engine stopped before.
    invocation(built, { writes: { ...accepting(built), addIssueLabel: () => new Promise(() => {}) } });
    await waitFor(() => recorded(built, 'L2', 'transition', ({ cause }) => cause === 'escalated').length === 1, 20_000);
    built.agent.plan(7, 'reviewer', { exit: 7 });
    await escalatedThenQuiet(built);
  });
});

/** The owner's answer: a comment, and the label taken off the card. */
async function ownerAnswers(built) {
  await built.repository.postIssueComment(7, 'Carry on.');
  built.fake.setIssueLabels(config.repo, 7, ['type:change']);
}

/** A judge-failure escalation written whole through `writes`, then answered. */
async function answeredFailure({ kinds, writes = accepting } = {}) {
  const built = judged({ kinds });
  const failure = await failedTwice(built, { writes: writes(built) });
  assert.equal(await columnOf(built), COLUMNS.owner);
  assert.ok((await boardCard(built)).labels.includes(ESCALATED), 'the label was made');
  await ownerAnswers(built);
  return Object.assign(built, { failure });
}

/** Rows E and G2: the card goes back to Review, and the invocation after dispatches its judge. */
async function rejudged(built) {
  await escalatesNothing(built, { column: COLUMNS.review });
  await escalatesNothing(built, { roles: ['reviewer'], column: COLUMNS.review });
}

// proves R-ESCALATE-9, R-ESCALATE-11
test('1664 row E: an answered escalation left in the owner\'s column goes back to Review and is not escalated again', SETTLES_WITHIN, async () => {
  await rejudged(await answeredFailure());
});

// proves R-ESCALATE-9, R-ESCALATE-11
test('1664 row F: an answered escalation moved back to Review has its judge dispatched and is not escalated again', SETTLES_WITHIN, async () => {
  const built = await answeredFailure();
  await movedTo(built, COLUMNS.review);
  await escalatesNothing(built, { roles: ['reviewer'], column: COLUMNS.review });
  // That judge ended with no verdict, so it is owed again, and its second failure is a new escalation.
  const before = rolesDispatched(built, 7).length;
  await invocation(built);
  assert.deepEqual(rolesDispatched(built, 7).slice(before), ['reviewer'], 'the second invocation dispatches the judge again');
});

// proves R-ESCALATE-9, R-ESCALATE-11
test('1664 row G2: a label made but reported refused, then removed by the owner, is not escalated again', SETTLES_WITHIN, async () => {
  const built = await answeredFailure({ writes: (built) => ({ ...accepting(built), addIssueLabel: async (number, label) => {
    await labelling(built, number, label);
    throw Object.assign(new Error('the forge reported the label refused'), { made: true });
  } }) });
  assert.ok(built.failure !== undefined, 'the label was reported refused');
  await rejudged(built);
});

// proves R-ESCALATE-9, R-ESCALATE-11
test('1664 row E2: a maker\'s escalation written whole and answered, its card moved back to Coding, is not escalated again', SETTLES_WITHIN, async () => {
  const built = cardWorld();
  assert.equal(await makerEscalates(built), undefined);
  assert.equal(await columnOf(built), COLUMNS.owner);
  await ownerAnswers(built);
  await movedTo(built, COLUMNS.coding);
  await escalatesNothing(built, { roles: ['engineer'], column: COLUMNS.coding });
  await invocation(built);
  assert.equal(escalationsOf(built).length, 1);
  assert.equal(rolesDispatched(built, 7).length, 3);
});

const withOwner = panelOf(['reviewer', 'owner']);

// proves R-ESCALATE-9
test('1664 row N: a card awaiting the owner\'s verdict that was never escalated is left alone', SETTLES_WITHIN, async () => {
  const built = judged({ kinds: withOwner });
  built.repository.comment(1007, judgeVerdict(), '2026-11-21T00:00:00Z');
  assert.equal(await invocation(built), undefined);
  await escalatesNothing(built, { column: COLUMNS.owner });
  await escalatesNothing(built, { column: COLUMNS.owner });
});

// proves R-ESCALATE-9
test('1664 row N2: a card back in the owner\'s column awaiting a verdict after an answered escalation is left alone', SETTLES_WITHIN, async () => {
  const built = await answeredFailure({ kinds: withOwner });
  await movedTo(built, COLUMNS.review);
  built.agent.plan(7, 'reviewer', { exit: 0 });
  await invocation(built);
  await invocation(built);
  assert.equal(await columnOf(built), COLUMNS.owner);
  assert.equal(recorded(built, 'L2', 'transition').at(-1).cause, 'sound', 'the premise: its sound judge moved it there');
  assert.ok(!(await boardCard(built)).labels.includes(ESCALATED), 'the premise: no escalation moved it there');
  await escalatesNothing(built, { column: COLUMNS.owner });
  await escalatesNothing(built, { column: COLUMNS.owner });
});

/** A forge whose issue takes the label while the board does not show it yet. */
const boardLagging = (built) => ({ ...built.repository });

// proves R-ESCALATE-9, R-ESCALATE-10
test('1664: a card whose issue carries the escalation label the board does not show yet is dispatched nothing and escalated no further', async (t) => {
  const afterFailure = async (column) => {
    const built = judged();
    assert.equal(await failedTwice(built, { writes: boardLagging(built) }), undefined);
    await movedTo(built, column);
    return built;
  };
  const afterQuestion = async (column) => {
    const built = cardWorld();
    assert.equal(await makerEscalates(built, { writes: boardLagging(built) }), undefined);
    await movedTo(built, column);
    return built;
  };
  const labelledByHand = async () => {
    const built = judged();
    await built.repository.addIssueLabel(7, ESCALATED);
    return built;
  };
  const refusedThenLabelled = async () => {
    const built = cardWorld();
    await refused(built, await makerEscalates(built, { writes: refusingCommentOf(built) }), COLUMNS.coding);
    await built.repository.addIssueLabel(7, ESCALATED);
    return built;
  };
  const rows = {
    'a judge failure, in Review': [afterFailure, COLUMNS.review],
    'a maker\'s question, in Coding': [afterQuestion, COLUMNS.coding],
    'a maker\'s question, in Owner with no pull request': [afterQuestion, COLUMNS.owner],
    'a label added by hand, in Review, nothing escalated before': [labelledByHand, COLUMNS.review],
    'a refused question labelled by hand, in Coding': [refusedThenLabelled, COLUMNS.coding],
  };
  for (const [name, [set, column]] of Object.entries(rows)) await t.test(name, async () => {
    const built = await set(column);
    assert.ok(!(await boardCard(built)).labels.includes(ESCALATED), 'the board does not show the label');
    // A label added by hand is seen only by the reading of the owner's answers, which the verbs hand
    // L2's facts call. A recorded escalation's label is seen without it.
    const facts = name.includes('by hand') ? factsCall({ config: built.handed.config, decide: built.handed.decide, reads: built.repository.operations,
      answers: { record: built.events, sink: built.handed.sink } }) : undefined;
    const options = facts && { facts };
    await escalatesNothing(built, { column, options });
    await escalatesNothing(built, { column, options });
  });
});

import { nextAction } from '../src/workflow/next-action.mjs';

/**
 * What L2's facts call and next action answer for card 7, a `labels` card in the column of `stage`,
 * where `labelled` says how its escalation label is known: `board`, on the board's own card;
 * `person`, on its issue's timeline alone, a person having added it; or `rigger`, there too, Rigger having added it to
 * an escalation the event record holds; or `answered`, a person having added it and the owner taken it off. `held` is the pull requests the forge holds from its line of
 * work, and `branch` whether it holds that line. `kinds` are this repository's where none are given. Answers `{ answer, read }`, `read` whether the timeline was read.
 */
async function answeredFor({ stage, labels, held, branch, labelled, kinds = config.kinds }) {
  const settings = { ...config, kinds, handLabels: ['by:hand'] };
  const reason = 'Judge reviewer failed twice.';
  const label = { kind: 'labeled', label: ESCALATED, actor: 'williacj', createdAt: '2026-12-24T19:07:51Z' };
  const escalated = { action: 'escalate', category: 'ambiguous', raiser: 'loop', destination: 'owner', reason };
  const events = labelled !== 'rigger' ? [] : [{ layer: 'L2', event: 'review.escalate', card: 7, ...escalated },
    { layer: 'L2', event: 'transition', card: 7, cause: 'escalated', from: stage, to: 'owner' }];
  // `answered`: the label a person added, which the owner then took off.
  const timeline = labelled === 'answered' ? [label, { ...label, kind: 'unlabeled', createdAt: '2026-12-24T20:07:51Z' }] : [label];
  let read = false;
  const reads = {
    readBranches: async (lines) => Object.fromEntries(lines.map((line) => [line, branch])), readPullRequests: async () => structuredClone(held),
    readMergeBase: async () => ({ mergeBase: BASE, head: HEAD }), readDiff: async () => DIFF, readComments: async () => [], readIssueComments: async () => [],
    readMergeable: async () => 'mergeable', readEffectiveRules: async () => [], readCheckStates: async () => ({}), readBranchHead: async () => HEAD,
    readIssueLabelChanges: async () => timeline, readIssueTimeline: async () => { read = true; return timeline; },
  };
  const card = { ...cardIn(7, COLUMNS[stage]), labels: [...labels, ...(labelled === 'board' ? [ESCALATED] : [])] };
  const decide = (each) => nextAction(each, settings.kinds, settings.epicLabel, { roles: settings.roles, provisioning: settings.provisioning, sink: { emitter: () => ({ emit: () => {} }) } });
  const answer = (await factsCall({ config: settings, reads, decide, answers: { record: () => events } })([card]))(card);
  return { answer, read };
}

// The invariant: an escalation label L2 reads from the issue's timeline gives the card the answer the same
// label on the board gives it. The break: a board behind its issue hides a merged card's refusal, or has
// the card's kinds answered ahead of the label.
// proves R-ESCALATE-9, R-ESCALATE-10, R-WORK-55
test('1664: a card whose escalation label L2 reads from its issue\'s timeline is answered as one whose board shows it, in every stage, merged or not, with its pull requests open, closed or absent', async (t) => {
  const pull = (number) => ({ number, head: HEAD, base: 'main' });
  const cards = { 'one kind': ['type:change'], 'two kinds': ['type:change', 'type:spec'], 'no kind': ['area:other'], 'an epic': ['type:change', 'type:epic'], 'a hand label': ['type:change', 'by:hand'] };
  for (const stage of ['ready', 'coding', 'review', 'owner']) for (const merged of [0, 1]) await t.test(`${stage}, ${merged === 0 ? 'not merged' : 'merged'}`, async () => {
    for (const open of [0, 1, 2]) for (const closed of [0, 1]) for (const branch of [false, true]) for (const [name, labels] of Object.entries(cards)) {
      const held = { open: [101, 102].slice(0, open).map(pull), merged: [103].slice(0, merged).map(pull), closed: [104].slice(0, closed).map(pull) };
      const row = `${open} open, ${closed} closed, ${branch ? 'its line' : 'no line'}, ${name}`;
      const { answer: shown } = await answeredFor({ stage, labels, held, branch, labelled: 'board' });
      for (const labelled of ['person', 'rigger']) {
        const { answer, read } = await answeredFor({ stage, labels, held, branch, labelled });
        // A merged card bound for Done costs no timeline read, but in Owner beside an open pull request.
        if (name === 'one kind') assert.equal(read, merged === 0 || ['ready', 'coding'].includes(stage) || (stage === 'owner' && open === 1), `${row}, ${labelled}: whether the timeline is read`);
        if (!read) continue;
        assert.deepEqual([answer, answer.code], [shown, shown.code], `${row}, ${labelled}: as with the label on the board`);
        if (merged === 0) assert.deepEqual(answer, { action: 'ignore', escalated: true }, row);
        else if (name === 'one kind' && stage === 'owner') assert.deepEqual(answer, { action: 'move', to: 'done', escalated: true }, row);
        else if (name === 'one kind') {
          assert.deepEqual([answer.action, answer.card, answer.escalated], ['refuse', 7, true], row);
          assert.match(answer.reason, /#103, merged/, row);
        }
      }
    }
  });
});

// The invariant: L2 reads the timeline before a dispatch of a card's judges whether or not its kind declares
// provisioning steps, and answers the same either way. The break: the read is skipped for a kind that declares them.
// proves R-ESCALATE-9, R-ESCALATE-10
test('1664: a Review card of any kind this repository declares has its timeline read before its judges are dispatched, and is answered alike, whether or not the kind declares provisioning steps', async (t) => {
  const pull = { number: 101, head: HEAD, base: 'main' };
  const stepped = (provisioning) => Object.fromEntries(Object.entries(config.kinds).map(([name, { provisioning: declared, ...kind }]) => [name, provisioning === undefined ? kind : { ...kind, provisioning }]));
  const steps = Object.keys(config.provisioning);
  assert.ok(steps.length > 0, 'the premise: the config names steps a kind may declare');
  const asked = ({ answer }) => [answer.action, answer.judges?.map(({ role }) => role)];
  for (const [name, { select, judges }] of Object.entries(config.kinds)) await t.test(name, async () => {
    const agent = judges.some((judge) => judge !== 'owner');
    for (const labelled of ['person', 'answered']) {
      const given = { stage: 'review', labels: select.labels, held: { open: [pull], merged: [], closed: [] }, branch: true, labelled };
      const without = await answeredFor({ ...given, kinds: stepped(undefined) });
      if (agent) assert.equal(without.read, true, `${labelled}: the timeline is read where the kind declares no steps`);
      if (agent) assert.equal(without.answer.action, labelled === 'person' ? 'ignore' : 'judge', `${labelled}: the card's next action`);
      for (const [what, kinds] of [['as this repository declares it', config.kinds], ['declaring every step', stepped(steps)]]) {
        const answered = await answeredFor({ ...given, kinds });
        assert.equal(answered.read, without.read, `${labelled}, ${what}: whether the timeline is read`);
        assert.deepEqual(asked(answered), asked(without), `${labelled}, ${what}: the answer`);
      }
    }
  });
});

// The break: the owner's answer is not recorded before the judge it is followed by, so the judge's later ruling
// is taken as one the answer covers, and goes to the maker.
// proves R-ESCALATE-6, R-ESCALATE-9
test('1664: a judge of a kind with a provisioning step, dispatched after the owner answered, that rules a fault that must not merge has the card escalated to the owner', SETTLES_WITHIN, async () => {
  const built = judged({ kinds: { change: { ...oneJudgeKind.change, provisioning: ['prepare'] } }, provisioning: { prepare: { run: 'true', required: true } } });
  // An escalation this event record does not hold, as one another Rigger's record holds, so only the reading of the owner's answers reads it.
  await built.repository.postIssueComment(7, `${OPENING} to the owner (ambiguous).\n\n${QUESTION}\n`);
  await labelling(built, 7, ESCALATED);
  await ownerAnswers(built);
  assert.deepEqual(escalationsOf(built), [], 'the premise: the record holds no escalation');
  const judge = () => recorded(built, 'L3', 'dispatch', (each) => each.role === 'reviewer' && each.step === undefined);
  const before = judge().length;
  // The judge the owner's answer lets go ahead writes a marker ruling a fault that must not merge.
  const { comment } = built.repository;
  built.repository.comment = (number, body, when) => comment(number, markerComment({ card: 7, pull: 1007, head: HEAD, body: PASSING,
    provider: built.handed.config.roles.reviewer.provider, verdict: 'critical', toSound: 'Never delete the files.', dispatch: judge().at(-1).dispatch }).body, when);
  built.agent.plan(7, 'reviewer', { exit: 0 });
  const facts = factsCall({ config: built.handed.config, decide: built.handed.decide, reads: built.repository.operations, answers: { record: built.events, sink: built.handed.sink } });
  assert.equal(await invocation(built, { facts }), undefined);
  assert.equal(judge().length, before + 1, 'the premise: the judge was dispatched after the answer');
  await invocation(built, { facts });
  const raised = escalationsOf(built);
  assert.deepEqual(raised.map(({ category, destination }) => [category, destination]), [['critical', 'owner']], 'escalated to the owner as critical');
  assert.match(raised[0].reason, /Never delete the files\./);
  assert.equal(naming(built, raised[0]), 1, 'the issue gains a comment naming the category and reason');
  assert.equal(await columnOf(built), COLUMNS.owner);
  assert.deepEqual(rolesDispatched(built, 7).filter((role) => role === 'engineer'), [], 'no maker is given the ruling');
});

// The cases of #1802: a maker that delivered nothing, or one judge that twice left no verdict, goes
// once to the role named for `ambiguous`.

const TO_ROLE = { ambiguous: 'pm' };
const JUDGE_TWICE = 'a judge that failed twice';

/**
 * Each cause: the world it comes about in; `first`, what runs before the invocation that sends the
 * card to the role; `before`, the roles dispatched by then; the column the card stays in; and the
 * role the card is next taken up by.
 */
const CAUSES = {
  'a maker that delivered nothing': {
    make: (settings = {}) => cardWorld({ escalate: TO_ROLE, ...settings }),
    first: async () => {},
    before: ['engineer'], column: COLUMNS.coding, again: 'engineer',
  },
  [JUDGE_TWICE]: {
    make: (settings = {}) => cardWorld({ escalate: TO_ROLE, column: COLUMNS.review, pulls: [pullFor(7)], ...settings }),
    first: async (built) => {
      built.agent.plan(7, 'reviewer', { exit: 7 });
      assert.equal(await invocation(built), undefined, 'the first failure escalates nothing');
    },
    before: ['reviewer', 'reviewer'], column: COLUMNS.review, again: 'reviewer',
  },
};

/** The forge's reads, with `operation` refused. */
const refusingRead = (built, operation) => ({ ...built.repository.operations, [operation]: async () => { throw new Error(`the forge refuses ${operation}`); } });

/** An L2 over `built` as `invocation` makes one, reading through `reads`. */
const readingThrough = (built, reads) => columnChanges({ config: built.handed.config, sink: built.handed.sink, items: built.fake.operations, reads,
  roleReads: () => reads, repositoryWrites: accepting(built) });

/** The invocation in which `cause` sends card 7 to the role, after `cause.first`; answers its failure. */
async function causing(built, cause, options) {
  await cause.first(built);
  return invocation(built, options);
}

const routingComments = (built) => comments(built).filter(({ body }) => body.startsWith(ROUTING_LINE));

// proves R-ESCALATE-37
test('each of the two causes dispatches the named role once, with the card in its column, no escalation label, no escalation and no transition', async (t) => {
  const cases = [
    ...Object.entries(CAUSES).map(([name, cause]) => [name, cause, () => ({})]),
    ['a maker that delivered nothing, its pull requests unreadable', CAUSES['a maker that delivered nothing'],
      (built) => ({ l2: readingThrough(built, refusingRead(built, 'readPullRequests')) })],
  ];
  for (const [name, cause, options] of cases) await t.test(name, async () => {
    const built = cause.make();
    const failure = await causing(built, cause, options(built));
    // With the pull requests unreadable, the settle of the role cannot read them either, and says so, as after a maker's own escalation.
    if (name.endsWith('unreadable')) {
      assert.ok(failure !== undefined, 'the settle of the role fails');
      assert.match(messagesOf(failure), /refuses readPullRequests/);
    } else assert.equal(failure, undefined, failure && messagesOf(failure));
    assert.deepEqual(rolesDispatched(built, 7), [...cause.before, 'pm']);
    assert.equal(await columnOf(built), cause.column);
    assert.ok(!(await boardCard(built)).labels.includes(ESCALATED), 'no escalation label');
    // The record holds the escalation as routed; none went to the owner.
    assert.deepEqual(escalationsOf(built).map(({ destination }) => destination), ['pm']);
    assert.equal(recorded(built, 'L2', 'transition').length, 0, 'no transition');
    assert.equal(routingComments(built).length, 1);
  });
});

// The counterexample is a card taken back to the role: the routing comment on its issue stops that.
// proves R-ESCALATE-37
test('for each cause the next start dispatches the maker or judge again, and the card\'s next ambiguity goes to the owner', async (t) => {
  for (const [name, cause] of Object.entries(CAUSES)) await t.test(name, async () => {
    const built = cause.make();
    assert.equal(await causing(built, cause), undefined);
    const before = rolesDispatched(built, 7).length;
    built.agent.plan(7, 'reviewer', { exit: 7 });
    assert.equal(await invocation(built), undefined);
    assert.equal(rolesDispatched(built, 7)[before], cause.again, 'the maker or judge is dispatched again');
    if (cause.again === 'reviewer') {
      const asked = recorded(built, 'L1', 'dispatch.start', (each) => each.facts?.pull !== undefined).filter(({ dispatch }) => recorded(built, 'L3', 'dispatch', (each) => each.role === 'reviewer' && each.dispatch === dispatch).length > 0);
      assert.deepEqual(asked.map(({ facts }) => [facts.head, facts.revision]), Array(asked.length).fill([asked[0].facts.head, asked[0].facts.revision]), 'at the same head and acceptance');
    } else {
      assert.match(runsOf(built, 7, 'engineer').at(-1).input, /as the maker for card #7/, 'the maker starts from the beginning');
      assert.doesNotMatch(runsOf(built, 7, 'engineer').at(-1).input, /pull request #/);
    }
    // The record's escalation starts the judge's failures over, so it takes two more for the next ambiguity.
    if (cause.again === 'reviewer') assert.equal(await invocation(built), undefined);
    assert.equal(rolesDispatched(built, 7).filter((role) => role === 'pm').length, 1, 'the role is dispatched once in all');
    assert.equal(escalationsOf(built).at(-1).destination, 'owner');
    assert.equal(await columnOf(built), COLUMNS.owner);
  });
});

// The counterexample is a run that sets the card aside as if a label were coming, and never takes it again.
// proves R-ESCALATE-37
test('for each cause one run a clock trigger keeps up dispatches the maker or judge again, the role once in all, and sends the card\'s next ambiguity to the owner', async (t) => {
  for (const [name, cause] of Object.entries(CAUSES)) await t.test(name, async (t) => {
    const built = cause.make();
    await cause.first(built);
    const clock = manualClock(undefined, { onPause: async () => {} });
    built.handed.config = { ...built.handed.config, clock: holdingRun(clock) };
    built.agent.plan(7, 'reviewer', { exit: 7 });
    const controller = new AbortController();
    const running = freshJudges(built, { clock, l2: readingThrough(built, built.repository.operations), workspaceTip: async () => HEAD, escalationDirectory: built.handed.judgeDirectory }).run({ stop: controller.signal });
    t.after(() => { controller.abort(); return running.catch(() => {}); });
    await waitFor(() => escalationsOf(built).some(({ destination }) => destination === 'owner'), 20_000);
    controller.abort();
    await running;
    const roles = rolesDispatched(built, 7);
    assert.equal(roles.filter((role) => role === 'pm').length, 1, 'the role is dispatched once in all');
    assert.ok(roles.slice(roles.indexOf('pm') + 1).includes(cause.again), `the same run dispatches the ${cause.again} again: ${roles}`);
    assert.equal(await columnOf(built), COLUMNS.owner);
  });
});

// Rigger stops once the routing comment is on the issue and before the role ends.
// proves R-ESCALATE-37
test('for each cause a stop after the routing comment leaves the next start dispatching no role, and the card\'s next ambiguity goes to the owner', async (t) => {
  for (const [name, cause] of Object.entries(CAUSES)) await t.test(name, async () => {
    const built = cause.make();
    await cause.first(built);
    const real = readingThrough(built, built.repository.operations);
    const stopping = { ...real, routed: async (...given) => { await real.routed(...given); throw new Error('the process stops here'); } };
    assert.ok(await invocation(built, { l2: stopping }) !== undefined);
    assert.equal(routingComments(built).length, 1, 'the premise: the routing comment was posted');
    built.agent.plan(7, 'reviewer', { exit: 7 });
    assert.equal(await invocation(built), undefined);
    if (cause.again === 'reviewer') assert.equal(await invocation(built), undefined);
    assert.ok(!rolesDispatched(built, 7).includes('pm'), 'no role is dispatched');
    assert.equal(escalationsOf(built).at(-1).destination, 'owner');
    assert.equal(await columnOf(built), COLUMNS.owner);
  });
});

// proves R-ESCALATE-37
test('for each cause a refused routing comment dispatches no role, and the next start escalates the card to the owner with the same category and reason', async (t) => {
  for (const [name, cause] of Object.entries(CAUSES)) await t.test(name, async () => {
    const built = cause.make();
    await cause.first(built);
    await refused(built, await invocation(built, { writes: refusingCommentOf(built, ROUTING_LINE) }), cause.column);
    assert.equal(recorded(built, 'L2', 'escalation.route-refused').length, 1);
    const [{ category, reason, destination }] = escalationsOf(built);
    assert.equal(destination, 'pm');
    await escalatedThenQuiet(built, { category, reason });
    assert.equal(escalationsOf(built).at(-1).destination, 'owner');
    assert.equal(escalationsOf(built).at(-1).route, undefined, 'the card went to no role');
    assert.ok(!rolesDispatched(built, 7).includes('pm'), 'no role is dispatched');
  });
});

// proves R-ESCALATE-37
test('for each cause the card goes to the owner where the role writes a note, exits non-zero or fails to start twice', async (t) => {
  for (const [name, cause] of Object.entries(CAUSES)) {
    // A role's note or failed exit is known before its card's pull requests are read, so a read of them that fails loses neither.
    for (const unreadable of [false, true]) {
      const at = `${name}${unreadable ? ', the pull requests unreadable' : ''}`;
      const reading = (built) => (unreadable ? { l2: readingThrough(built, refusingRead(built, 'readPullRequests')) } : {});
      /** Asserts the card is with the owner for `category` and `reason`, and that the next start dispatches nothing. */
      const withOwner = async (built, category, reason) => {
        assert.equal(await columnOf(built), COLUMNS.owner);
        const last = escalationsOf(built).at(-1);
        assert.deepEqual([last.destination, last.category, last.reason], ['owner', category, reason]);
        const before = rolesDispatched(built, 7);
        assert.equal(before.at(-1), 'pm', 'the role was the last dispatched');
        await invocation(built);
        assert.deepEqual(rolesDispatched(built, 7), before, 'the next start dispatches nothing before the owner answers');
      };
      await t.test(`${at}, a note`, async () => {
        const built = cause.make();
        await cause.first(built);
        built.agent.plan(7, 'pm', { hold: true, exit: 0 });
        const running = invocation(built, reading(built));
        await waitFor(() => built.agent.held(7, 'pm'), 20_000);
        const { dispatch } = recorded(built, 'L3', 'dispatch', (each) => each.role === 'pm').at(-1);
        await built.repository.postIssueComment(7, note(dispatch, 'critical'));
        built.agent.release(7, 'pm');
        assert.equal(await running, undefined);
        await withOwner(built, 'critical', QUESTION);
      });
      await t.test(`${at}, a non-zero exit`, async () => {
        const built = cause.make();
        built.agent.plan(7, 'pm', { exit: 7 });
        await causing(built, cause, reading(built));
        await withOwner(built, 'ambiguous', 'role pm exited 7');
      });
    }
    await t.test(`${name}, failing to start twice`, async () => {
      const built = cause.make();
      await cause.first(built);
      let tries = 0;
      const making = built.handed.judgeDirectory;
      await invocation(built, { escalationDirectory: async (card, role, head) => {
        if (role !== 'pm') return making(card, role, head);
        tries += 1;
        // L1's report of a start the OS refused, the code L2 tries the role once more for.
        throw Object.assign(new Error('the role did not start'), { code: NOT_STARTED });
      } });
      assert.equal(tries, 2);
      assert.equal(await columnOf(built), COLUMNS.owner);
      assert.equal(escalationsOf(built).at(-1).destination, 'owner');
    });
  }
});

/** Runs `invocation` with `options` to its end, card 7's role `pm` writing a note of `category` and exiting 0; answers its failure. */
async function roleNoting(built, category, options) {
  built.agent.plan(7, 'pm', { hold: true, exit: 0 });
  const running = invocation(built, options);
  await waitFor(() => built.agent.held(7, 'pm'), 20_000);
  const { dispatch } = recorded(built, 'L3', 'dispatch', (each) => each.role === 'pm').at(-1);
  await built.repository.postIssueComment(7, note(dispatch, category));
  built.agent.release(7, 'pm');
  return running;
}

// The break: the settle of a role whose card's issue comments cannot be read fails, so the role's exit, and any note it left, never reach the owner and the maker or judge runs again.
// proves R-ESCALATE-21, R-ESCALATE-24, R-ESCALATE-25
test('for each cause a role that ended while its card\'s issue comments cannot be read sends the card to the owner in that run, naming the role, its exit code and the failed read, and the next start dispatches nothing', async (t) => {
  for (const [name, cause] of Object.entries(CAUSES)) {
    for (const [ending, exit, noted] of [['exited 7', 7, false], ['wrote a note and exited 0', 0, true], ['wrote no note and exited 0', 0, false]]) await t.test(`${name}, a role that ${ending}`, async () => {
      const built = cause.make();
      await cause.first(built);
      // Only what a role's settle reads is refused, so every read before the role ended is served.
      const l2 = columnChanges({ config: built.handed.config, sink: built.handed.sink, items: built.fake.operations, reads: built.repository.operations,
        roleReads: () => refusingRead(built, 'readIssueComments'), repositoryWrites: accepting(built) });
      if (!noted) built.agent.plan(7, 'pm', { exit });
      const failure = noted ? await roleNoting(built, 'critical', { l2 }) : await invocation(built, { l2 });
      assert.equal(failure, undefined, failure && messagesOf(failure));
      const { destination, category, raiser, reason } = escalationsOf(built).at(-1);
      assert.deepEqual([destination, category, raiser], ['owner', 'ambiguous', 'loop']);
      assert.equal(reason, `role pm exited ${exit}, and its card's issue comments could not be read, so any escalation note it left there is not given here: the forge refuses readIssueComments`);
      assert.equal(await columnOf(built), COLUMNS.owner);
      assert.ok((await boardCard(built)).labels.includes(ESCALATED), 'the escalation label');
      assert.equal(naming(built, { category, reason }), 1, 'the owner is told');
      await escalatesNothing(built, { column: COLUMNS.owner });
    });
  }
});

/** How the role a judge's two failures go to ends, or is never sent: what `sends` runs, and the category and reason the owner is owed. */
const ROLE_ENDINGS = {
  'a role that wrote a critical note': { sends: (built, options) => roleNoting(built, 'critical', options), category: 'critical', reason: /^Which colour\?$/ },
  'a role that exited 7': { sends: (built, options) => { built.agent.plan(7, 'pm', { exit: 7 }); return invocation(built, options); }, category: 'ambiguous', reason: /^role pm exited 7$/ },
  'a role that failed to start twice': { sends: (built, options) => invocation(built, { ...options, escalationDirectory: async () => { throw Object.assign(new Error('the role did not start'), { code: NOT_STARTED }); } }), category: 'ambiguous', reason: /^role pm did not start twice: / },
  'a role not sent, the card\'s labels in conflict for it': { labels: ['role:quick', 'role:deep'], sends: (built, options) => invocation(built, options), category: 'ambiguous', reason: /tiers.*pm.*role:quick.*role:deep/ },
};

/** The judge that failed twice, its role ending as `ending` and the forge refusing the write `refusing` names; answers the world, the card left in Review. */
async function refusedInReview(ending, refusing) {
  const cause = CAUSES[JUDGE_TWICE];
  const built = cause.make({ labels: ending.labels });
  built.handed.config = { ...built.handed.config, roles: { ...built.handed.config.roles, pm: { ...built.handed.config.roles.pm, labels: { 'role:quick': 'standard', 'role:deep': 'high' } } } };
  await cause.first(built);
  await refused(built, await ending.sends(built, refusing(built)), COLUMNS.review);
  const { destination, category, reason } = escalationsOf(built).at(-1);
  assert.deepEqual([destination, category], ['owner', ending.category], 'the premise: the escalation to the owner was recorded');
  assert.match(reason, ending.reason);
  return built;
}

// The break: in Review only a judge-failure escalation is finished by a later start, so one L2 had routed to a role first is dropped and the judge is dispatched again; or a retry forgets that role, so a second refusal drops it.
// proves R-ESCALATE-9, R-ESCALATE-21
test('a judge\'s two failures sent to a role, the comment to the owner or the board move then refused once or twice, are escalated to the owner by the next start with the same category and reason, no maker or judge dispatched, and the start after is quiet', async (t) => {
  for (const [how, ending] of Object.entries(ROLE_ENDINGS)) {
    for (const [name, refusing] of Object.entries(REFUSED_WRITES)) {
      for (const times of [1, 2]) await t.test(`${how}, ${name}, ${times} time${times === 1 ? '' : 's'}`, async () => {
        const built = await refusedInReview(ending, refusing);
        const owed = escalationsOf(built).at(-1);
        if (times === 2) {
          const dispatched = rolesDispatched(built, 7);
          await refused(built, await invocation(built, refusing(built)), COLUMNS.review);
          assert.deepEqual(rolesDispatched(built, 7), dispatched, 'the refused retry dispatches nothing');
        }
        await escalatedThenQuiet(built, owed);
        assert.deepEqual(escalationsOf(built).filter(({ destination }) => destination === 'owner').map(({ route }) => route), Array(times + 1).fill('pm'), 'each escalation to the owner records the role');
      });
    }
  }
});

// The break: an escalation that followed a role's visit is retried after it was finished and the owner answered it, so the card returns to the owner for ever.
// proves R-ESCALATE-9
test('an escalation that followed a role\'s visit, finished and then answered by the owner back into Review, is not raised again, and the judge is dispatched', async () => {
  const built = await refusedInReview(ROLE_ENDINGS['a role that exited 7'], REFUSED_WRITES['the comment refused']);
  await escalatedThenQuiet(built);
  // The owner's answer: the label removed and the card moved back to Review.
  const card = await boardCard(built);
  built.fake.setIssueLabels(config.repo, 7, card.labels.filter((label) => label !== ESCALATED));
  await built.fake.operations.moveItem(card.id, COLUMNS.review);
  built.agent.plan(7, 'reviewer', { exit: 0 });
  await escalatesNothing(built, { roles: ['reviewer'], column: COLUMNS.review });
});

// proves R-ESCALATE-37
test('for each cause the card goes to the owner with no role dispatched where no role, the maker or a judge is named', async (t) => {
  for (const [name, cause] of Object.entries(CAUSES)) {
    for (const [named, escalate] of [['no role', {}], ['the maker', { ambiguous: 'engineer' }], ['a judge', { ambiguous: 'reviewer' }]]) {
      await t.test(`${name}, ${named}`, async () => {
        const built = cause.make({ escalate });
        await causing(built, cause);
        assert.equal(await columnOf(built), COLUMNS.owner);
        assert.equal(escalationsOf(built).at(-1).destination, 'owner');
        assert.deepEqual(rolesDispatched(built, 7), cause.before, 'no role was dispatched');
      });
    }
  }
  await t.test(`${JUDGE_TWICE}, the issue's comments unreadable`, async () => {
    const cause = CAUSES[JUDGE_TWICE];
    const built = cause.make();
    await cause.first(built);
    await invocation(built, { l2: readingThrough(built, refusingRead(built, 'readIssueComments')) });
    assert.equal(await columnOf(built), COLUMNS.owner);
    assert.ok(!rolesDispatched(built, 7).includes('pm'));
  });
});

// proves R-ESCALATE-38
test('the role a judge\'s two failures go to is given the card, its acceptance, the reason and the pull request, and no verdict comment\'s text', async () => {
  const cause = CAUSES[JUDGE_TWICE];
  const built = cause.make();
  built.repository.comment(1007, `${judgeVerdict(undefined, 'architect')}\nPRIVATE JUDGE VERDICT`, '2026-11-21T00:00:00Z');
  await causing(built, cause);
  const [run] = runsOf(built, 7, 'pm');
  const given = run.input;
  const [{ reason }] = escalationsOf(built);
  assert.match(reason, /^Judge reviewer failed twice/);
  for (const text of [reason, 'card #7', HEAD, '#1007', 'The verb prints its help.']) assert.ok(given.includes(text), `the instruction holds ${text}`);
  assert.doesNotMatch(given, /PRIVATE JUDGE VERDICT/);
});
