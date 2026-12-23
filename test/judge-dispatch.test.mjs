// ABOUTME: Tests L3's dispatch of a Review card's judges under the card's one claim and slot: after
// the maker in the same claim and for a Review card pulled for them, each in its own directory with
// its steps run in its `head`, concurrently, and how a refused, timed-out or withheld judge ends.

import { traceFile } from './file-trace.mjs';
traceFile('test/judge-dispatch.test.mjs');

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

import config from '../rigger.config.mjs';
import { readGroups } from '../src/execution/groups.mjs';
import { WORKSPACE_NOT_MADE } from '../src/execution/workspace.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { BASE, DIFF, HEAD, alive, cardIn, judgeDispatch, judgeWorld, pullFor, recorded } from './judge-world.mjs';
import { COLUMNS, makingJudgeDirectories, waitFor } from './loop-world.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

/** A Review card numbered `number`, carrying `labels`, whose line of work holds its one open pull request on the forge. */
const reviewed = (number, labels) => ({ cards: [cardIn(number, COLUMNS.review, labels)], forge: { pullRequests: [pullFor(number)] } });

/** The roles L3 dispatched for card `card`, in the order their L3 `dispatch` events were recorded. */
const rolesDispatched = (built, card) => recorded(built, 'L3', 'dispatch', (each) => each.card === card && each.role !== undefined).map((each) => each.role);

/** The real path of the judge directory the stand-in makes for judge `role` of card `card`. */
const judgeDirectoryOf = (built, card, role) => join(built.scratch, 'workspaces', 'judges', `rigger-${card}`, role);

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

// proves R-LOOP-11
test('given a kind naming owner beside agent judges, no L3 dispatch event and no L1 dispatch.start names the role owner', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));

  await built.loop.pull();

  assert.ok(rolesDispatched(built, 7).length > 0, 'no judge was dispatched, so the test proves nothing');
  assert.deepEqual(built.events().filter((each) => each.role === 'owner' || (each.event === 'dispatch.start' && /\bowner\b/.test(JSON.stringify(each)))), []);
});

test('L2\'s facts call reads a Review card\'s one open pull request, its diff and its comments before L3 takes any claim', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));

  await built.loop.pull();

  const pull = at(built, (entry) => appended(entry, 'L3', 'pull'));
  assert.ok(pull > 0, JSON.stringify(built.log));
  const before = built.log.slice(0, pull).filter((entry) => entry.read !== undefined).map((entry) => entry.read);
  for (const read of [['readMergeBase', 1007], ['readDiff', 1007], ['readComments', 1007]]) {
    assert.ok(before.some(([operation, what]) => operation === read[0] && what === read[1]), `${read} was not read before the claim: ${JSON.stringify(before)}`);
  }
});

test('given a card whose maker\'s outcome moves it to Review, L3 dispatches the judges L2 names from the facts L2\'s settle answered, under the same claim and with no second pull event', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)] });

  const [reached] = await built.loop.pull();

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

test('in that case, the fake forge reads only the settle\'s pull facts and moved card\'s acceptance history before the judges\' dispatch', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)] });

  await built.loop.pull();

  const settle = built.log.findLastIndex((entry) => entry.read?.[0] === 'readPullRequests' && entry.read[1] === 'rigger-3');
  const judges = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === 'reviewer'));
  assert.ok(settle > 0 && judges > settle, JSON.stringify(built.log));
  const between = built.log.slice(settle + 1, judges).filter((entry) => entry.read !== undefined);
  // The settle reads its pull facts once; the accepted move also reads this card's history.
  assert.deepEqual(between.map((entry) => entry.read).sort(), [['readCheckStates', HEAD], ['readComments', 1003], ['readDiff', 1003], ['readEffectiveRules', 'main'], ['readIssueHistory', 3], ['readMergeBase', 1003], ['readMergeable', 1003]]);
  const dispatched = at(built, (entry) => appended(entry, 'L3', 'dispatch', (each) => each.fields.role === 'engineer'));
  assert.ok(built.log.slice(dispatched, settle).some((entry) => appended(entry, 'L1', 'dispatch.end')), 'the settle read came before the maker ended');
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
  const built = judgeWorld(reviewed(7));

  await built.loop.pull();

  for (const role of ['reviewer', 'architect']) {
    const [run] = runsOf(built, 7, role);
    const directory = realpathSync.native(judgeDirectoryOf(built, 7, role));
    assert.equal(realpathSync.native(run.cwd), join(directory, 'main'), role);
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

test('for each judge, L3 hands roleDispatch the card\'s scratch base from the judge directory make, and L1 makes <scratch>/<role> fresh after L3\'s dispatch event and before the judge\'s dispatch.start, which L1\'s record names as its scratch directory', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));
  const entries = [];
  built.agent.plan(7, 'reviewer', { hold: true });

  const pulled = built.loop.pull();
  await waitFor(() => built.agent.held(7, 'reviewer'), 20_000);
  entries.push(...readGroups(built.directory));
  built.agent.release(7, 'reviewer');
  await pulled;

  const scratch = join(built.scratch, 'workspaces', 'scratch', 'rigger-7', 'reviewer');
  const events = built.events();
  const { l3 } = judgeDispatch(built, 7, 'reviewer');
  const dispatched = events.indexOf(events.find((each) => each.layer === 'L3' && each.dispatch === l3.dispatch));
  const made = events.findIndex((each) => each.layer === 'L1' && each.event === 'workspace.made' && each.role === 'reviewer' && each.path === scratch);
  const start = events.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === l3.dispatch);
  assert.ok(dispatched >= 0 && dispatched < made && made < start, JSON.stringify(events));
  assert.deepEqual(entries.filter((entry) => entry.dispatch === l3.dispatch).map((entry) => entry.scratch?.path), [realpathSync.native(scratch)]);
});

// proves R-EVIDENCE-6
test('for each judge, L3 dispatches the steps L2 named in that judge\'s head, one at a time, before the judge', SETTLES_WITHIN, async () => {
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
    assert.equal(readFileSync(join(head, 'second.out'), 'utf8').trim(), head, role);
  }
});

test('given a required step failing in one judge\'s head, that judge is not dispatched, and the other judges\' dispatches proceed', SETTLES_WITHIN, async () => {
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
  const built = judgeWorld(reviewed(7));

  await built.loop.pull();

  const judges = recorded(built, 'L3', 'dispatch', (each) => each.card === 7).sort((a, b) => a.role.localeCompare(b.role));
  assert.deepEqual(judges.map(({ role, tier }) => ({ role, tier })), [{ role: 'architect', tier: config.roles.architect.tier }, { role: 'reviewer', tier: config.roles.reviewer.tier }]);
  assert.equal(new Set(judges.map((each) => each.dispatch)).size, 2);
});

test('given two judges at one head, their dispatch.start events carry the same card, base SHA, head SHA and evidence digest', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));

  await built.loop.pull();

  const starts = ['reviewer', 'architect'].map((role) => judgeDispatch(built, 7, role).l1.find((each) => each.event === 'dispatch.start'));
  const read = starts.map(({ card, facts, digest }) => ({ card, facts: { card: facts.card, base: facts.base, head: facts.head }, digest }));
  assert.match(read[0].digest, /^[0-9a-f]{64}$/);
  assert.deepEqual(read[0], { card: 7, facts: { card: 7, base: BASE, head: HEAD }, digest: read[0].digest });
  assert.deepEqual(read[1], read[0]);
});

test('given a card whose maker L3 dispatches, the maker\'s dispatch.start records the SHA-256 digest of the evidence L2 composed for it', SETTLES_WITHIN, async () => {
  const built = judgeWorld({ cards: [cardIn(3, COLUMNS.ready)] });

  await built.loop.pull();

  const maker = built.decisions.find(({ card, answer }) => card === 3 && answer.action === 'dispatch' && answer.maker !== undefined)?.answer.maker;
  assert.ok(maker !== undefined, 'L2 named no maker, so the test proves nothing');
  const [l3] = recorded(built, 'L3', 'dispatch', (each) => each.card === 3 && each.role === 'engineer');
  const start = built.events().find((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === l3.dispatch);
  assert.equal(start.digest, createHash('sha256').update(maker.evidence, 'utf8').digest('hex'));
});

// proves R-VERDICT-5
test('given L3 dispatching a judge under an id, the instruction that judge\'s stand-in agent received names that id as its marker\'s dispatch', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));

  await built.loop.pull();

  for (const role of ['reviewer', 'architect']) {
    const { l3 } = judgeDispatch(built, 7, role);
    assert.match(l3?.dispatch ?? '', /^d-[0-9a-f-]{36}$/, role);
    const [run] = runsOf(built, 7, role);
    assert.ok(run.input.split('\n').includes(`dispatch: ${l3.dispatch}`), `${role} was handed ${run.input}`);
  }
});

// proves R-EVIDENCE-5, R-VERDICT-5
test('the evidence digest the instruction tells a judge its marker must carry equals the digest its dispatch.start records', SETTLES_WITHIN, async () => {
  const built = judgeWorld(reviewed(7));

  await built.loop.pull();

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
  built.agent.plan(7, 'architect', { leaveInGroup: '.' });

  await built.loop.pull();

  const pid = built.pid(7, 'architect');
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
  built.agent.plan(7, 'reviewer', { forever: true });

  const [reached] = await built.loop.pull();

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
// proves R-LOOP-25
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
  const clock = options.clock ?? { ...manualClock(), pause: async () => {} };
  const handle = loop({ ...built.handed, readRecord: built.events, ...options, clock });
  const onClock = async (call) => {
    const prior = realHost.clock;
    realHost.clock = clock;
    try { return await call(); }
    finally { realHost.clock = prior; }
  };
  return { ...handle, pull: (...args) => onClock(() => handle.pull(...args)), run: (...args) => onClock(() => handle.run(...args)) };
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
test('1437 B8: a recorded loop or maker escalation separates fresh judge failure invocations', SETTLES_WITHIN, async (t) => {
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

import { manualClock } from './clock-report-world.mjs';
import { realHost } from '../src/substrate/host.mjs';

/** The native stand-in establishes readiness; only the injected clock expires its judge deadline. */
async function timedJudge(built, { verdict = false } = {}) {
  const clock = { ...manualClock(), pause: async () => {} };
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
test('1437 B4 B5: fresh invocations at a changed head or acceptance do not complete a failure pair', SETTLES_WITHIN, async (t) => {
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
test('1437 B7 B12: a readable timeout verdict separates failures in either position', SETTLES_WITHIN, async (t) => {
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
  const clock = { ...manualClock(Date.now()), pause: async () => {} };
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
test('1663 row A: a refused escalation comment is escalated again by the next invocation, with no judge dispatched', SETTLES_WITHIN, async (t) => {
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
test('1663 row B: an escalation whose comment was made but whose move was not is escalated again, with no judge dispatched', SETTLES_WITHIN, async (t) => {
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
test('1663 row E: a refused escalation is escalated again after the head or the acceptance changed, with no judge dispatched', SETTLES_WITHIN, async (t) => {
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
test('1663 row I: a refused escalation of another kind between two judge failures resets their count as today, and the judge is dispatched', SETTLES_WITHIN, async (t) => {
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
test('1663 row J: an engine stopped mid-escalation leaves a card the next invocation escalates again, with no judge dispatched', SETTLES_WITHIN, async (t) => {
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

// Each "in: failed" row of R-LOOP-25's table, as row A's setup.
// proves R-ESCALATE-9
test('1663 row A for each failure kind of R-LOOP-25: the refused escalation is escalated again, with no judge dispatched', SETTLES_WITHIN, async (t) => {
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
