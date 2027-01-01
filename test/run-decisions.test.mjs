// ABOUTME: Checks run decisions, state and presentation with a controlled process host.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { run as runVerb } from './inline-verbs.mjs';
import { admissionOf, closerText, seed, TIME } from './admission-world.mjs';
import { COLUMNS, FIELDS, KINDS, PROJECT, REFUSED, REPO, card, consumerConfig } from './verb-consumer.mjs';
import { transitionsIn, assertSinglePull, assertNestedOutcomes, mostHeld, FOUR_READY, TWO_READY, judgeLine, reviewLine } from './run-observations.mjs';
import { claim, consumerHolding, columnsOf, movesOf, eventsOf, claimBoard, claimWithAgent, plannedAgent, refusingJudgeStart as refuseJudge } from './claim-world.mjs';
import { run as surface } from '../src/cli/verbs.mjs';
import { forgeAt, seedRepositoryAt } from './fake-gh.mjs';
import { namesPath } from './judge-record.mjs';

/** The consumer's config: the template's, with its repository, its board and N filled in, and kinds listing no provisioning. */
const config = (concurrency) => consumerConfig(concurrency);

function run(board, { concurrency, record, plan }) {
  return claimBoard(board, { settings: config(concurrency), initial: runVerb, record, plan });
}

// proves R-SCHED-6
test('once at N three pulls only card ten from four Ready cards without starting a run', async () => {
  const ran = await claimBoard(FOUR_READY, { settings: config(3) });
  await assertSinglePull(eventsOf(ran).filter(({ layer }) => layer === 'L3'), ran.agentRuns().length, ran.model);
});

for (const concurrency of [1, 3]) {
  test(`run, given N ${concurrency} and four pullable cards`, async (t) => {
    const ran = await run(FOUR_READY, { concurrency });

    await t.test('drains all four into the coding column', async () => {
      assert.deepEqual(await columnsOf(ran), { 10: 'Coding', 20: 'Coding', 30: 'Coding', 40: 'Coding' }, ran.err);
    });
    await t.test('exits non-zero', () => {
      assert.notEqual(ran.code, 0, ran.out);
    });
    await t.test('names all four claimed cards', () => {
      for (const claimed of [10, 20, 30, 40]) assert.match(ran.err, new RegExp(`claimed #${claimed}\\b`), ran.err);
    });
    await t.test('the recorded pulls and releases reach a peak of N held claims', () => {
      assert.equal(mostHeld(eventsOf(ran)), concurrency, ran.err);
    });

    if (concurrency !== 3) return;

    await t.test('the provider receives one engineer invocation per claimed card', () => {
      assert.deepEqual(ran.agentRuns().map((args) => /\/rigger-(\d+)\/\.claude\/agents\/engineer\.md$/.exec(args)?.[1]).sort(), ['10', '20', '30', '40']);
    });
    await t.test('the run recorded events', () => {
      assert.ok(eventsOf(ran).length > 0, 'the run recorded events');
    });
    await t.test('each L1 dispatch belongs to a selected step or the maker', () => {
      const events = eventsOf(ran);
      assert.deepEqual(events.filter((event) => event.layer === 'L1' && event.dispatch !== undefined && !events.some((named) => named.layer === 'L3' && named.event === 'dispatch' && named.dispatch === event.dispatch && (typeof named.step === 'string' || (named.role === 'engineer' && named.tier === 'standard')))), []);
    });
    await t.test('each claimed card has one L2 transition from ready into coding', () => {
      // By card: L3 moves the cards it claims at once, so each move's event is recorded as it ends.
      assert.deepEqual(transitionsIn(eventsOf(ran)).sort((one, other) => one.card - other.card), [
        { card: 10, from: 'ready', to: 'coding' },
        { card: 20, from: 'ready', to: 'coding' },
        { card: 30, from: 'ready', to: 'coding' },
        { card: 40, from: 'ready', to: 'coding' },
      ], ran.err);
    });
    await t.test('the state directory holds the event stream, group record and output', () => {
      assert.deepEqual(readdirSync(join(ran.consumer, '.rigger')).sort(), ['events.jsonl', 'groups.json', 'output']);
    });
  });
}

// The first selected observation owns the temporary directories. Snapshot reads before
// its teardown, but surface a failed read only in observations that need it.
function sharedRun(start, reads = {}) {
  let result;
  async function collect() {
    const ran = await start();
    const snapshot = { code: ran.code, out: ran.out, err: ran.err };
    for (const [name, read] of Object.entries(reads)) {
      try {
        const value = await read(ran);
        snapshot[name] = () => value;
      } catch (error) {
        snapshot[name] = () => { throw error; };
      }
    }
    return snapshot;
  }
  return () => result ??= collect();
}

const boardModel = (ran) => ran.model();

const twoReady = sharedRun(() => run(TWO_READY, { concurrency: 3 }), {
  model: boardModel, workspace: (ran) => realpathSync(ran.consumer),
});

test('run, given N 3 and two pullable cards, claims both', async () => {
  const ran = await twoReady();

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding', 20: 'Coding' }, ran.err);
});

test('run, given N 3 and two pullable cards, exits non-zero naming both', async () => {
  const ran = await twoReady();

  assert.notEqual(ran.code, 0, ran.out);
  assert.match(ran.err, /claimed #10\b/, ran.err);
  assert.match(ran.err, /claimed #20\b/, ran.err);
});

/** No pullable card: #18 sits in Backlog and #19 in Done, so neither is offered to L2. */
const NONE_PULLABLE = { items: [card(18, 'Backlog'), card(19, 'Done')] };
const noPull = sharedRun(() => run(NONE_PULLABLE, { concurrency: 3 }), { model: boardModel });

test('run over a board with no pullable card claims nothing, and prints that no card was pullable', async () => {
  const ran = await noPull();

  assert.match(ran.out, /no card was pullable/, ran.err);
  assert.deepEqual(await columnsOf(ran), { 18: 'Backlog', 19: 'Done' });
  assert.deepEqual((await ran.model()).writes(), []);
});

test('run over a board with no pullable card exits 0', async () => {
  const ran = await noPull();

  assert.equal(ran.code, 0, ran.err);
});

test('run names each claimed card, its workspace and its maker\'s outcome', async () => {
  const ran = await twoReady();

  for (const claimed of [10, 20]) {
    const line = ran.err.split('\n').find((held) => new RegExp(`#${claimed}\\b`).test(held));
    assert.ok(line, ran.err);
    assert.ok(line.includes(join(dirname(ran.workspace()), 'widgets-worktrees', `rigger-${claimed}`)), line);
    assert.match(line, new RegExp(`; Rigger escalated it as ambiguous: card #${claimed}'s maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-${claimed}, in its workspace, `), ran.err);
  }
});

// proves R-SCHED-3, R-SCHED-16
test('run under a hold closer names its reason and time, keeps L2 refusals and exits 0 without another claim', async () => {
  const first = await run({ items: [REFUSED, card(12, 'Ready')] }, { concurrency: 1 });
  const writes = (await first.model()).writes();
  const agents = first.agentRuns().length;
  seed(join(first.consumer, '.rigger'), 'hold-c3-issue-7.json', closerText({ reason: 'environment hold' }));
  seedRepositoryAt(first.fake.statePath, { issues: [{ number: 7, title: 'Rigger closed admission', body: 'Why.\n\nHold: `c3`\n', labels: ['rigger:status'] }] });
  const ran = await first.rerun();

  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, new RegExp(`admission is closed by hold: environment hold; time ${TIME}`), ran.out);
  assert.match(ran.out, /#11.*missing acceptance/, ran.out);
  assert.doesNotMatch(ran.out, /no card was pullable/, ran.out);
  assert.deepEqual((await ran.model()).writes(), [...writes, { operation: 'addIssue', args: [7, REPO] }, { operation: 'moveItem', args: ['item-3', 'Owner'] }]);
  assert.equal(ran.agentRuns().length, agents);
  assert.deepEqual(await columnsOf(ran), { 7: 'Owner', 11: 'Ready', 12: 'Coding' });
});

// proves R-SCHED-3, R-SCHED-16
test('run under unreadable admission names every path and cause, keeps L2 refusals and exits non-zero', async () => {
  const first = await run({ items: [REFUSED, card(12, 'Ready')] }, { concurrency: 1 });
  const writes = (await first.model()).writes();
  const agents = first.agentRuns().length;
  const state = join(first.consumer, '.rigger');
  seed(state, 'not-a-closer');
  seed(state, 'owner-b2.json', '{}');
  const ran = await first.rerun();
  const directory = admissionOf(state);

  assert.notEqual(ran.code, 0, ran.out);
  assert.ok(ran.err.includes(`${directory}/not-a-closer (no closer form)`), ran.err);
  assert.ok(ran.err.includes(`${directory}/owner-b2.json (no reason, time or run)`), ran.err);
  assert.match(ran.err, /#11.*missing acceptance/, ran.err);
  assert.doesNotMatch(ran.err, /no card was pullable/, ran.err);
  assert.deepEqual((await ran.model()).writes(), writes);
  assert.equal(ran.agentRuns().length, agents);
  assert.deepEqual(await columnsOf(ran), { 11: 'Ready', 12: 'Coding' });
});

const refusal = sharedRun(() => run({ items: [REFUSED, card(12, 'Ready')] }, { concurrency: 3 }), { model: boardModel });

test('run, given a ready card L2 refuses, leaves it in the ready column', async () => {
  const ran = await refusal();

  assert.deepEqual(await columnsOf(ran), { 11: 'Ready', 12: 'Coding' }, ran.err);
});

// proves R-CARD-7
test('run, given a ready card L2 refuses, names the card and the reason', async () => {
  const ran = await refusal();

  const line = ran.err.split('\n').find((held) => /#11\b/.test(held));
  assert.ok(line, ran.err);
  assert.match(line, /missing acceptance/, ran.err);
});

/** No ready card, and one unclaimed card in coding and one in review that L2 would dispatch, under N 3. */
const REDOS_ONLY = { items: [card(50, 'Coding'), card(60, 'Review')] };
const redos = sharedRun(() => run(REDOS_ONLY, { concurrency: 3 }), { model: boardModel, events: eventsOf });

test('run, given N 3, no ready card, and an unclaimed coding card and an unclaimed review card L2 would dispatch, claims both', async () => {
  const ran = await redos();

  assert.match(ran.err, /claimed #50\b/, ran.err);
  assert.match(ran.err, /claimed #60\b/, ran.err);
  assert.notEqual(ran.code, 0);
});

test('run, given N 3, no ready card, and an unclaimed coding card and an unclaimed review card L2 would dispatch, the forge holding nothing for either, moves the review card to coding and leaves the coding card unmoved in the fake board\'s write record', async () => {
  const ran = await redos();

  assert.match(ran.err, /claimed #50\b/, ran.err);
  assert.deepEqual(await movesOf(ran), [['item-2', 'Coding']]);
  assert.deepEqual(await columnsOf(ran), { 50: 'Coding', 60: 'Coding' });
});

test('run, given N 3, no ready card, and an unclaimed coding card and an unclaimed review card L2 would dispatch, the forge holding nothing for either, records one L2 transition event in the state directory\'s stream, for #60, from review to coding', async () => {
  const ran = await redos();

  assert.match(ran.err, /claimed #50\b/, ran.err);
  const events = ran.events();
  for (const redo of [50, 60]) assert.ok(events.some((event) => event.layer === 'L3' && event.event === 'pull' && event.card === redo), JSON.stringify(events));
  assert.deepEqual(events.filter((event) => event.layer === 'L2' && event.event === 'transition').map(({ card, from, to }) => ({ card, from, to })), [{ card: 60, from: 'review', to: 'coding' }]);
  assert.deepEqual(events.filter((event) => event.layer === 'L2' && event.event !== 'transition').map(({ event, card }) => ({ event, card })).sort((one, other) => one.card - other.card), [{ event: 'review.escalate', card: 50 }, { event: 'acceptance.history', card: 60 }, { event: 'review.escalate', card: 60 }]);
});

// Each first maker exits non-zero, so neither card is left with an escalation the next run owes.
const failingMakers = { 10: { engineer: { exit: 7 } }, 20: { engineer: { exit: 7 } } };
const replay = sharedRun(async () => {
  const first = await run(TWO_READY, { concurrency: 3, plan: failingMakers });
  assert.deepEqual(await columnsOf(first), { 10: 'Coding', 20: 'Coding' }, first.err);
  const before = transitionsIn(eventsOf(first));
  assert.equal(before.length, 2, JSON.stringify(before));

  return { ...await first.rerun(), before };
}, { model: boardModel, before: (ran) => ran.before, events: eventsOf });

test('given a board with no ready card, a second run claims the cards the first left in the coding column', async () => {
  const second = await replay();

  assert.match(second.err, /claimed #10\b/, second.err);
  assert.match(second.err, /claimed #20\b/, second.err);
  assert.notEqual(second.code, 0);
});

test('given a board with no ready card, a second run writes no L2 transition event for the cards the first left in the coding column', async () => {
  const second = await replay();

  assert.match(second.err, /claimed #10\b/, second.err);
  assert.deepEqual(transitionsIn(second.events()), second.before());
  // By item: L3 moves the cards it claims at once, so the board takes the moves in either order.
  assert.deepEqual((await movesOf(second)).sort(([one], [other]) => one.localeCompare(other)), [['item-1', 'Coding'], ['item-2', 'Coding']]);
});

// The halt: with the record refusing, `run` starts nothing and says loudly what went unrecorded
// (`ARCHITECTURE.md`, "Failure model").

const refusedStream = sharedRun(() => run(TWO_READY, { concurrency: 3, record: 'refusing' }), { model: boardModel });

test('given an event stream that refuses every append from the start, run exits non-zero', async () => {
  const ran = await refusedStream();

  assert.notEqual(ran.code, 0, ran.out);
});

// proves R-RECORD-9
test('given an event stream that refuses every append from the start, run leaves every card in the ready column', async () => {
  const ran = await refusedStream();

  assert.deepEqual(await columnsOf(ran), { 10: 'Ready', 20: 'Ready' }, ran.err);
  assert.deepEqual(await movesOf(ran), []);
  assert.match(ran.err, /call\.end/);
  assert.match(ran.err, /EISDIR/);
});

test('given an event stream that refuses every append after the board read, run says in a line of its own each card it did not start, and the sink\'s error', async () => {
  const ran = await run(TWO_READY, { concurrency: 3, record: 'refusing-after-board' });

  assert.deepEqual(await columnsOf(ran), { 10: 'Ready', 20: 'Ready' });
  assert.deepEqual(await movesOf(ran), []);

  for (const number of [10, 20]) {
    const line = ran.err.split('\n').find((held) => new RegExp(`#${number}\\b`).test(held));
    assert.ok(line, ran.err);
    assert.match(line, /^rigger run: /);
    assert.match(line, /not started/);
    assert.match(line, /EISDIR/, 'the sink\'s own error is named');
  }
});

const refusedTransition = sharedRun(() => run({ items: [card(10, 'Ready')] }, { concurrency: 3, record: 'refusing-after-move' }), { model: boardModel });

test('given the board takes a claim move and the sink then refuses its transition event, run exits non-zero', async () => {
  const ran = await refusedTransition();

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding' }, 'the board took the move');
  assert.notEqual(ran.code, 0, ran.out);
});

// proves R-RECORD-9
test('given the board takes a claim move and the sink then refuses its transition event, run names the card, the column left, the column entered, and says the move went unrecorded', async () => {
  const ran = await refusedTransition();

  assert.deepEqual(await columnsOf(ran), { 10: 'Coding' }, 'the board took the move');
  const line = ran.err.split('\n').find((held) => /#10\b/.test(held));
  assert.ok(line, ran.err);
  assert.match(line, /^rigger run: /);
  assert.match(line, /from ready to coding/);
  assert.match(line, /refused to record/, 'the move went unrecorded');
  assert.match(line, /EISDIR/, 'the sink\'s own error is named');
});

test('--help\'s line for run says it runs until the board drains, or, while a clock trigger is declared, until stopped', async () => {
  const { code, text } = await surface(['--help']);
  const shown = { status: code, stdout: text, stderr: text };

  assert.equal(shown.status, 0, shown.stderr);
  const line = shown.stdout.split('\n').find((held) => /^\s*run\b/.test(held));
  assert.ok(line, shown.stdout);
  assert.match(line, /  run until the board drains, or, while a clock trigger is declared, until stopped$/, line);
  assert.doesNotMatch(line, /before M4/, line);
});

async function runWithAgent(agent, board, { seeded, ...options } = {}) {
  const { consumer, fake, ran } = claimWithAgent(agent, board, {
    ...options, verb: runVerb,
    prepare: ({ fake }) => { if (seeded) seedRepositoryAt(fake.statePath, {}); },
  });
  return { ...await ran, consumer, fake };
}

/** The line `run` prints for card `number` claimed from the consumer's board, with `outcome` and the workspace at its end. */
const makerLine = (consumer, number, outcome) => `rigger run: claimed #${number} from board ${PROJECT}; ${outcome}, in its workspace, ${join(dirname(realpathSync(consumer)), 'widgets-worktrees', `rigger-${number}`)}`;

test('given run over a fake board with one ready card and a stand-in maker exiting 0 with no pull request, run prints one line for the card in the verbs\' form, escalating it', async () => {
  const ran = await runWithAgent(plannedAgent(), { items: [card(10, 'Ready')] }, { seeded: true });

  assert.equal(ran.code, 0, ran.err);
  assert.deepEqual(ran.out.split('\n').filter((line) => /#10\b/.test(line)), ['rigger run: card #10 escalated ambiguous by Rigger: card #10\'s maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-10']);
});

test('given run where the stand-in maker opens a pull request with only an owner judge, run prints Review then Owner and exits 0', async () => {
  // The kind's only judge is the owner, so no later card's judges reach this card.
  const settings = { ...config(3), kinds: { change: { ...KINDS.change, judges: ['owner'] } } };
  const ran = await runWithAgent(plannedAgent({ 10: { engineer: { pr: true } } }), { items: [card(10, 'Ready')] }, { settings });

  assert.equal(ran.code, 0, ran.err);
  const columns = Object.fromEntries((await (await ran.fake.model()).operations.readItems()).map((item) => [item.number, item.column]));
  assert.deepEqual(columns, { 10: 'Owner' });
  assert.deepEqual(ran.out.split('\n').filter((line) => /#10\b/.test(line)), [makerLine(ran.consumer, 10, 'its maker exited 0 and pull request #11 is open from rigger-10, so the card is in review'), 'rigger run: card #10 moved to owner']);
});

test('given run where the maker exits non-zero, run exits non-zero, and prints the card and the exit code', async () => {
  const agent = plannedAgent({ 10: { engineer: { exit: 4 } } });
  const ran = await runWithAgent(agent, { items: [card(10, 'Ready')] });
  assert.deepEqual(agent.runs().map(({ card, role }) => [card, role]), [[10, 'engineer']]);

  assert.notEqual(ran.code, 0, ran.out);
  assert.deepEqual(ran.err.split('\n').filter((line) => /#10\b/.test(line)), [makerLine(ran.consumer, 10, 'its maker exited 4')]);
});

test('given run where the maker does not start, run exits non-zero, and prints the card and why', async () => {
  // A settings file the Claude Code adapter cannot read, committed so the workspace holds it.
  const agent = plannedAgent();
  const ran = await runWithAgent(agent, { items: [card(10, 'Ready')] }, { files: { '.claude/settings.json': 'not json' } });

  assert.notEqual(ran.code, 0, ran.out);
  const lines = ran.err.split('\n').filter((line) => /#10\b/.test(line) && !line.startsWith('rigger run: admission is closed by hold: '));
  assert.equal(lines.length, 1, ran.err);
  assert.equal(ran.err.split('\n').filter((line) => line.startsWith('rigger run: admission is closed by hold: card #10 ')).length, 1, ran.err);
  assert.match(lines[0], /^rigger run: claimed #10 from board 3; its maker did not start: .*settings\.json is no JSON/);
  assert.deepEqual(agent.runs(), []);
  const attempts = ran.err.split('\n').filter((line) => /^attempt [12]: /.test(line));
  assert.deepEqual(attempts.map((line) => /^attempt (\d+): /.exec(line)?.[1]), ['1', '2']);
  assert.ok(attempts.every((line) => /settings\.json is no JSON/.test(line)), ran.err);
});

// The judges, dispatched through L1 to the stand-in agent under each card's one claim (#490).

/** A stand-in plan under which each of `cards`' makers opens a pull request and its reviewer writes its findings. */
const reviewed = (cards) => Object.fromEntries(cards.map((number) => [number, { engineer: { pr: true }, reviewer: { findings: true } }]));

test('given run over three cards where one card\'s required step fails twice, run prints each other card\'s maker and judge lines beside the failing card\'s lines', async () => {
  // Only #20 carries the label selecting the step, which always fails, so its two attempts fail
  // before its maker, while #10 and #30 reach their makers and their judges.
  const settings = {
    ...config(3),
    kinds: { ...KINDS, change: { ...KINDS.change, provisioning: ['broken'] } },
    provisioning: { broken: { run: 'exit 1', required: true, select: { labels: ['area:broken'] } } },
  };
  const board = { items: [card(10, 'Ready'), card(20, 'Ready', { labels: ['type:change', 'area:broken'] }), card(30, 'Ready')] };
  const ran = await runWithAgent(plannedAgent(reviewed([10, 30])), board, { settings });

  assert.notEqual(ran.code, 0, ran.out);
  const lines = ran.err.split('\n');
  for (const number of [10, 30]) {
    assert.ok(lines.some((line) => reviewLine(ran.consumer, number).test(line)), ran.err);
    assert.ok(lines.includes(judgeLine(number, 'reviewer', 'exited 0')), ran.err);
  }
  assert.ok(lines.some((line) => line.startsWith('rigger run: card #20 was held after 2 attempts, each failing before the maker:')), ran.err);
});

// proves R-SCHED-2
test('run drains three cards, dispatching roles for no more cards at once than N, derived from the events it wrote', async () => {
  const board = { items: [card(10, 'Ready'), card(20, 'Ready'), card(30, 'Ready')] };
  const ran = await runWithAgent(plannedAgent(reviewed([10, 20, 30])), board, { settings: config(2) });

  assert.equal(ran.code, 0, ran.err);
  const events = eventsOf(ran);
  const schedule = events.filter(({ layer }) => layer === 'L3');
  assert.equal(schedule[0].event, 'run.start');
  assert.deepEqual(schedule.filter(({ event }) => event === 'run.start').map(({ concurrency }) => concurrency), [2]);
  const drains = schedule.filter(({ event, trigger }) => event === 'trigger' && trigger === 'drain');
  assert.equal(drains.length, 1);
  assert.ok(schedule.indexOf(drains[0]) > schedule.findLastIndex(({ event }) => event === 'slot.release'));
  assert.equal(events.filter((event) => event.layer === 'L3' && event.event === 'pull').length, 3, JSON.stringify(events));
  assert.equal(mostHeld(events), 2);
  assert.deepEqual(events.filter((event) => event.layer === 'L3' && event.event === 'dispatch').map((event) => event.role).sort(), ['engineer', 'engineer', 'engineer', 'reviewer', 'reviewer', 'reviewer'], 'no judge was dispatched, so the test proves nothing of the judges');
  // Each L1 dispatch.start opens a dispatch for its card and each dispatch.end closes it, in the
  // order recorded; the cards with a dispatch open at once never number more than N.
  const open = new Map();
  let most = 0;
  for (const event of events.filter((each) => each.layer === 'L1' && ['dispatch.start', 'dispatch.end'].includes(each.event))) {
    open.set(event.card, (open.get(event.card) ?? 0) + (event.event === 'dispatch.start' ? 1 : -1));
    most = Math.max(most, [...open.values()].filter((count) => count > 0).length);
  }
  assert.ok(most >= 1 && most <= 2, `${most} cards had a role dispatched at once`);
});

// Cards whose judges are mixed, one handing back beside one whose start event is refused (#612).

test('given run at N of 2 over two cards whose reviewer exits 0 and whose architect\'s start event is refused, run prints each card\'s judge lines under that card, and exits non-zero', async () => {
  const agent = plannedAgent({ 10: { engineer: { pr: true } }, 20: { engineer: { pr: true } } });
  const settings = { ...config(2), kinds: { ...KINDS, change: { ...KINDS.change, judges: ['reviewer', 'architect'] } } };
  const ran = await runWithAgent(agent, { items: [card(10, 'Ready'), card(20, 'Ready')] }, {
    settings, refuse: refuseJudge('architect'),
  });

  assert.notEqual(ran.code, 0, ran.out);
  const lines = ran.err.split('\n');
  const refused = (number) => judgeLine(number, 'architect', `handed back no outcome: card #${number}'s role \`architect\` was not started, because the event sink refused to record its start: EACCES: the test refuses L3's dispatch of architect on ${join(realpathSync(ran.consumer), '.rigger', 'events.jsonl')}`);
  for (const number of [10, 20]) {
    const claimed = lines.findIndex((line) => reviewLine(ran.consumer, number).test(line));
    assert.ok(claimed >= 0, ran.err);
    assert.deepEqual(lines.slice(claimed + 1, claimed + 3), [judgeLine(number, 'reviewer', 'exited 0'), refused(number)], ran.err);
    assert.equal(lines.filter((line) => line.includes(`card #${number}'s judge`)).length, 2, ran.err);
  }
});

import { optionalRun, optionalUntil, optionalWorld } from './optional-config-world.mjs';

/** Observe the natural return before cleanup's stop, so a kept-up mutant cannot hide behind it. */
async function optionalDrain(t, key) {
  const world = optionalWorld(t, key, { items: [] });
  world.start(optionalRun);
  try {
    await optionalUntil(() => world.settled() || world.events().some(({ event, trigger }) => event === 'trigger' && trigger === 'drain'));
    await optionalUntil(() => world.settled() || world.clock.pending() > 0);
    assert.equal(world.settled(), true, key + ': run returns at drain without a stop or another wake');
    assert.equal(world.failure(), undefined);
    assert.equal(world.answer().code, 0, world.answer().text);
    assert.equal(world.controller.signal.aborted, false, 'the natural return precedes cleanup');
    assert.equal(world.clock.pending(), 0, 'the drained invocation retains no clock wake');
  } finally {
    await world.stop();
  }
}

/** Closed admission prevents a newly opened clock card from becoming another dispatch fixture. */
async function optionalFiring(t, key) {
  const world = optionalWorld(t, key, { items: [] });
  seed(join(world.consumer, '.rigger'), 'owner-a1.json', closerText());
  world.start(optionalRun);
  await optionalUntil(() => world.settled() || world.events().some(({ event, trigger }) => event === 'trigger' && trigger === 'drain'));
  assert.equal(world.settled(), false, 'the declared triggers keep the invocation up');
  await world.clock.advance(world.clock.now() + 1000);
  assert.equal(world.failure(), undefined);
  return world;
}

/** Decode the clock mark's JSON tuple, rather than searching for a trigger name in prose. */
const optionalClockCards = (world) => world.state().repository.issues
  .filter(({ body }) => body.startsWith('Rigger clock: '))
  .map((issue) => ({ ...issue, mark: JSON.parse(issue.body.split('\n')[0].slice('Rigger clock: '.length)) }));

// ARCHITECTURE.md, Engine settings: omitted N is three, observed through actual run claims.
// proves R-OPTION-1
test('Table O O1 concurrency: run holds three claims by default', async (t) => {
  const world = optionalWorld(t, 'concurrency', { items: [40, 20, 10, 30].map((number) =>
    card(number, 'Ready', { labels: ['type:change', 'area:probe'] })) });
  const answer = await world.start(optionalRun, { stopAtDrain: true });
  assert.deepEqual(world.fixtureErrors, []);
  assert.equal(answer.code, 0, answer.text);
  assert.deepEqual(world.events().filter(({ event }) => event === 'run.start').map(({ concurrency }) => concurrency), [3]);
  assert.equal(mostHeld(world.events()), 3, 'three actual pull/release pairs overlap');
  assert.deepEqual(world.agent.runs().filter(({ role }) => role === 'engineer').map(({ card }) => card).sort((a, b) => a - b), [10, 20, 30, 40]);
});

// ARCHITECTURE.md, Triggers: no clock declaration means run ends once the board drains.
// proves R-OPTION-1
test('Table O O7 clock: run ends naturally at the board drain', async (t) => {
  await optionalDrain(t, 'clock');
});

// ARCHITECTURE.md, Triggers: poll alone declares no clock trigger that can keep run up.
// proves R-OPTION-1
test('Table O O7a clock.triggers: run ends naturally at the board drain', async (t) => {
  await optionalDrain(t, 'clock.triggers');
});

// ARCHITECTURE.md, Clock triggers; validate.mjs's exclusive card/job rule.
// proves R-OPTION-1
test('Table O O8a trigger.card: run fires the job without opening a card for it', async (t) => {
  const world = await optionalFiring(t, 'trigger.card');
  try {
    assert.deepEqual(world.events().filter(({ event, name }) => event === 'trigger.outcome' && name === 'report')
      .map(({ outcome }) => outcome), ['job']);
    assert.deepEqual(optionalClockCards(world).map(({ mark }) => mark[0]), ['audit'], 'only the separate card-shaped trigger opens a card');
    assert.equal(world.state().repository.issues.length, 1, 'the job opens no additional unmarked issue either');
    assert.equal(world.written.filter((text) => text.startsWith('rigger report:')).length, 1, 'the report job reaches the verb output');
    assert.equal(world.agent.runs().length, 0);
  } finally {
    await world.stop();
  }
});

// ARCHITECTURE.md, Clock triggers; validate.mjs's exclusive card/job rule.
// proves R-OPTION-1
test('Table O O8b trigger.job: run opens the card without running a job for it', async (t) => {
  const world = await optionalFiring(t, 'trigger.job');
  try {
    assert.deepEqual(world.events().filter(({ event, name }) => event === 'trigger.outcome' && name === 'audit')
      .map(({ outcome }) => outcome), ['card']);
    assert.deepEqual(optionalClockCards(world).map(({ mark }) => mark[0]), ['audit']);
    assert.equal(world.events().filter(({ event, name, outcome }) => event === 'trigger.outcome' && name === 'audit' && outcome === 'job').length, 0);
    assert.equal(world.written.filter((text) => text.startsWith('rigger report:')).length, 1, 'only the separate report trigger runs a job');
  } finally {
    await world.stop();
  }
});

// R-CARD-41: an omitted clock-card author is the owner.
// proves R-OPTION-1
test('Table O O9 card.author: run names the owner as the clock card author', async (t) => {
  const world = await optionalFiring(t, 'card.author');
  try {
    const cards = optionalClockCards(world).filter(({ mark }) => mark[0] === 'audit');
    assert.equal(cards.length, 1);
    assert.match(cards[0].body, /^\*\*Author:\*\* owner$/m);
  } finally {
    await world.stop();
  }
});

import { acceptedSibling } from './claim-world.mjs';


// proves R-CARD-1
test('acceptance-first: run C1 gives no work to a heading inside a fence', (t) => acceptedSibling(t, 'C1', runVerb));

// proves R-CARD-1
test('acceptance-first: run C2 gives no work to only task-list items', (t) => acceptedSibling(t, 'C2', runVerb));

// proves R-CARD-1
test('acceptance-first: run C3 gives no work to only fenced bullets', (t) => acceptedSibling(t, 'C3', runVerb));

// proves R-CARD-1
test('acceptance-first: run C4 gives no work to every item comparing to the title', (t) => acceptedSibling(t, 'C4', runVerb));

// proves R-SCHED-6, R-RECORD-9
test('run preserves both delivered cards in claim order when the nested release record fails', async () => {
  const settings = { ...config(1), kinds: { change: { ...KINDS.change, judges: ['owner'] } } };
  const agent = plannedAgent({ 10: { engineer: { pr: true } }, 20: { engineer: { pr: true } } });
  let refused = false;
  const ran = await runWithAgent(agent, TWO_READY, {
    settings,
    refuse(row) {
      if (!refused && row.layer === 'L3' && row.event === 'slot.release' && row.card === 20) {
        refused = true;
        throw new Error('nested release record refused');
      }
    },
  });
  assert.equal(refused, true);
  assertNestedOutcomes(ran);
});

// Give an erroneous repeat a terminal answer so that its extra claim is observable.
async function unchangedAction(role, first, repeat) {
  const agent = plannedAgent({ 10: first, 20: { engineer: { exit: 7 } } });
  agent.beforeAgent = () => {
    if (agent.runs().some(run => run.card === 10 && run.role === role)) agent.plan(10, role, repeat);
  };
  const settings = { ...config(1), kinds: { change: { ...KINDS.change, judges: ['reviewer'] } } };
  const ran = await runWithAgent(agent, TWO_READY, { settings });
  assert.equal(ran.code, 1, ran.out + ran.err);
  assert.deepEqual(agent.runs().filter(run => run.role === 'engineer').map(run => run.card), [10, 20]);
  const pulls = eventsOf(ran).filter(row => row.layer === 'L3' && row.event === 'pull');
  assert.deepEqual(pulls.map(row => [row.card, row.queueDepth]), [[10, 1], [20, 0]]);
  return agent.runs().filter(run => run.role === 'reviewer').map(run => run.card);
}

// proves R-SCHED-6
test('run reaches the next Ready card without repeating an unmarked judge', async () => {
  const judged = await unchangedAction('reviewer', { engineer: { pr: true }, reviewer: {} }, { findings: true });
  assert.deepEqual(judged, [10]);
});

// proves R-SCHED-6
test('run reaches the next Ready card without repeating an unchanged maker', async () => {
  const judged = await unchangedAction('engineer', { engineer: {}, reviewer: { findings: true } }, { pr: true });
  assert.deepEqual(judged, []);
});

import { plan } from '../src/cli/plan.mjs';
import { resume } from '../src/cli/resume.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { forgeStore, logicalAgent } from './in-process-fixtures.mjs';
import { assertUnreadablePull, policyCases, panelled, FEATURE_REFUSED, privateFreeSettings, forgeOf } from './run-policy-world.mjs';

function controlledPolicy(items, { actions = {}, seeded = {}, rules }) {
  const { consumer, origin } = consumerHolding(privateFreeSettings());
  const directory = temporaryDirectory('rigger-run-rules-');
  const fake = forgeAt(directory, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items }, origin });
  seedRepositoryAt(fake.statePath, seeded);
  const store = forgeStore(fake.statePath);
  fake.store = {
    answer(args, context) {
      if (rules !== undefined && args[1]?.includes('/rules/branches/')) {
        return { status: 1, stdout: '', stderr: rules + '\n' };
      }
      return store.answer(args, context);
    },
  };
  const agent = logicalAgent(actions, { store, now: () => '2026-10-29T12:00:00Z' });
  const verb = (name, onMaker) => claim(consumer, fake, agent, {
    verb: { run: runVerb, plan, resume }[name],
    beforeAgent: () => { if (!agent.runs().length) onMaker?.(); },
  });
  return { consumer, state: join(consumer, '.rigger'), fake, agent, verb };
}

// proves R-SCHED-3, R-SCHED-16
test('run finishes the claimed panel after admission closes and defers Owner until resume', async () => {
  const world = controlledPolicy(TWO_READY.items, { rules: FEATURE_REFUSED, actions: { ...panelled(10), ...panelled(20) } });
  const paused = await world.verb('run', () => {
    seed(world.state, 'owner-c3.json', closerText({ reason: 'paused by the owner' }));
  });
  assert.equal(paused.code, 0, paused.err);
  assert.match(paused.out, /admission is closed by owner/);
  const held = await forgeOf(world);
  assert.deepEqual(held.columns, { 10: 'Review', 20: 'Ready' });
  assert.deepEqual(held.merges, []);
  assert.deepEqual(world.agent.runs().map(run => [run.card, run.role]).sort(), [[10, 'architect'], [10, 'engineer'], [10, 'reviewer']]);
  const restarted = await world.verb('run');
  assert.equal(restarted.code, 0, restarted.err);
  assert.match(restarted.out, /admission is closed by owner/);
  assert.deepEqual(await forgeOf(world), held);
  assert.equal(world.agent.runs().length, 3);

  const review = policyCases(controlledPolicy).pausedReview();
  const before = await forgeOf(review);
  assert.equal((await review.verb('run')).code, 0);
  assert.deepEqual(await forgeOf(review), before);
  assert.equal((await review.verb('resume')).code, 0);
  const resumed = await review.verb('run');
  assert.equal(resumed.code, 0, resumed.err);
  assert.deepEqual((await forgeOf(review)).columns, { 10: 'Owner' });
  assert.deepEqual((await forgeOf(review)).merges, []);
  assert.deepEqual(review.agent.runs(), []);
});

// proves R-SCHED-3, R-SCHED-16
test('run and plan honor effective rules and admission across Review and Owner cards', async () => {
  const policy = policyCases(controlledPolicy);
  await policy.verified();
  await policy.denied();
  await policy.plan();
});

// proves R-SCHED-3, R-SCHED-16
test('run finishes its panel and refuses the freed-slot pull when admission becomes unreadable', async () => {
  const world = controlledPolicy(TWO_READY.items, { rules: FEATURE_REFUSED, actions: { ...panelled(10), ...panelled(20) } });
  const ran = await world.verb('run', () => seed(world.state, 'not-a-closer'));
  await assertUnreadablePull(world, world.agent, ran);
});

/** The two sentences an unreadable record's reason ends with, copied from card #2113's "The message". */
const CLEAR_THE_RECORD = 'Rigger leaves this file as it is. Once no agent Rigger started is alive, delete it and start Rigger again.';

// proves R-STATE-11, R-STATE-37
test('run over a record of process groups holding only NUL bytes names the file and how to clear it, claims nothing and leaves its bytes', async () => {
  const bytes = Buffer.alloc(64);
  let path;
  const ran = await claimBoard(FOUR_READY, { settings: config(3), initial: runVerb, prepare: ({ consumer }) => {
    path = join(consumer, '.rigger', 'groups.json');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  } });

  assert.ok(namesPath(ran.err, path), ran.err);
  assert.ok(ran.err.includes(CLEAR_THE_RECORD), ran.err);
  assert.notEqual(ran.code, 0, ran.out);
  assert.deepEqual(await columnsOf(ran), { 10: 'Ready', 20: 'Ready', 30: 'Ready', 40: 'Ready' });
  assert.deepEqual(await movesOf(ran), []);
  assert.deepEqual(ran.agentRuns(), []);
  assert.deepEqual(readFileSync(path), bytes);
});
