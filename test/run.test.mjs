// ABOUTME: Exercises the real run executable, provider wiring, admission across processes and the exit stream.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { refuseAfterBoardRead } from './call-event-fixtures.mjs';
import { appendFileSync, chmodSync, existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { hostname } from 'node:os';
import { readGroups } from '../src/execution/groups.mjs';
import { EXIT_BOUND } from '../src/substrate/process.mjs';
import { fileURLToPath } from 'node:url';
import { run as runVerb } from '../src/cli/run.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { ANSWERED, PERMISSIONS, givenTheAnswer, issueOf } from './answered-escalation-world.mjs';
import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { repositoryAt, withOrigin } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { gitIn } from './git-repository.mjs';
import { standInAgent } from './stub-claude.mjs';
import { EXIT_IF_WARMING, until, warmed } from './process-fixtures.mjs';
import { admissionOf } from './admission-world.mjs';
import { COLUMNS, FIELDS, KINDS, PROJECT, REPO, card, consumerConfig } from './verb-consumer.mjs';
import { assertPushEnd, held as heldStream } from './push-fixtures.mjs';
import { assertUnreadablePull, rolesRan, policyCases, panelled, FEATURE_REFUSED, privateFreeSettings, forgeOf, streamOf } from './run-policy-world.mjs';
import { fixture, shellQuote } from './process-fixtures.mjs';
import { transitionsIn, assertSinglePull, assertNestedOutcomes, mostHeld, FOUR_READY, TWO_READY, judgeLine, reviewLine } from './run-observations.mjs';
import { columnsOf, movesOf, eventsOf, consumerHolding } from './claim-world.mjs';
import { consumerRepository as freshConsumer } from './once-consumer.mjs';
import { historyOf, runsOf, serviceTemporalNow } from './service-consumer.mjs';
import { onClient } from './service-consumer.mjs';
import { defaultGrpcRetryOptions } from '@temporalio/client';
import { temporalCli } from './temporal-dev-server.mjs';
import { temporalRelay } from './temporal-relay.mjs';
import { closeSync, openSync } from 'node:fs';
import { openSink } from '../src/observation/sink.mjs';
import { UNDRAINED_BOUND } from '../src/substrate/standard-error.mjs';
import { repositoryIn } from './git-repository.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).bin.rigger);

/** The consumer's config: the template's, with its repository, its board and N filled in, and kinds listing no provisioning. */
/** The consumer's config at N `concurrency`, on a Namespace of its own on the run's dev server. */
const config = (concurrency) => ({ ...consumerConfig(concurrency), temporal: serviceTemporalNow(import.meta.url) });

const consumerRepository = concurrency => freshConsumer(config(concurrency));

/**
 * A stand-in for the agent CLI every role in the template's config dispatches through, placed in
 * `dir`, which records each run beside itself. A dispatch in M2 and M4 runs the provider's CLI,
 * so a run of it is what a started dispatch would show.
 * It is run once before this returns (`warmed`), exiting before its body, so its first exec is not
 * held inside a run.
 */
function installAgentCli(dir, exit = 0) {
  const record = join(dir, 'agent-runs');
  writeFileSync(join(dir, 'claude'), `#!/bin/sh\n${EXIT_IF_WARMING}\nprintf '%s\\n' "$*" >> "\${0%/*}/agent-runs"\nexit ${exit}\n`);
  chmodSync(join(dir, 'claude'), 0o755);
  warmed(join(dir, 'claude'));
  return { runs: () => (existsSync(record) ? readFileSync(record, 'utf8').split('\n').filter(Boolean) : []) };
}

/**
 * The real bin's `run`, spawned in `consumer` under `env`, with what it printed, the status it
 * exited with, the signal that ended it and how many milliseconds it took. `trace` is handed that,
 * and any error the spawn met, before the error is asserted absent.
 */
function spawnRun(consumer, env, trace = () => {}) {
  const started = performance.now();
  const ran = spawnSync(process.execPath, [bin, 'run'], { cwd: consumer, encoding: 'utf8', env });
  const ended = { out: ran.stdout ?? '', err: ran.stderr ?? '', code: ran.status, signal: ran.signal, duration: performance.now() - started };
  trace(ended, ran.error);
  assert.equal(ran.error, undefined);
  return ended;
}

function nativeDrain(board, { record, trace, exit } = {}) {
  const consumer = consumerRepository(3);
  const dir = temporaryDirectory('rigger-run-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, ...board } });
  const agent = installAgentCli(dir, exit);
  const env = { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [dir, process.env.PATH].join(delimiter) };
  if (record === 'refusing-after-board-read') {
    const stream = join(consumer, '.rigger', 'events.jsonl');
    env.NODE_OPTIONS = refuseAfterBoardRead(temporaryDirectory('rigger-run-board-refusal-'), fake.gh, stream);
  }
  const shared = { consumer, model: fake.model, agentRuns: agent.runs };
  return { ...spawnRun(consumer, env, trace?.('first')), ...shared,
    again: () => ({ ...spawnRun(consumer, env, trace?.('second')), ...shared }) };
}

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run, given N 3 and four pullable cards
test('the run executable launches the four engineers with their own role paths and persists the state files', () => {
  const ran = nativeDrain(FOUR_READY);
  assert.notEqual(ran.code, 0, ran.out);
  assert.deepEqual(ran.agentRuns().map((args) => /\/rigger-(\d+)\/\.claude\/agents\/engineer\.md$/.exec(args)?.[1]).sort(), ['10', '20', '30', '40']);
  assert.deepEqual(readdirSync(join(ran.consumer, '.rigger')).sort(), ['events.jsonl', 'groups.json', 'output']);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/once.test.mjs :: once run against the source tree it is running from exits non-zero, names R-SAFE-5, and claims nothing
/**
 * Asserts the run's standard error names `card` claimed. Where it does not, the failure states how
 * the run ended and what it wrote to each stream: the bin writes its text to standard output when it
 * exits 0, and a run a signal ends before it writes leaves both streams empty.
 */
function assertClaimed(ran, card) {
  if (new RegExp(`claimed #${card}\\b`).test(ran.err)) return;
  assert.fail(`the run's standard error names no claim of #${card}: it ended with status ${ran.code} and signal ${ran.signal} after ${Math.round(ran.duration)} ms; standard error: ${JSON.stringify(ran.err)}; standard output: ${JSON.stringify(ran.out)}`);
}

/**
 * Where `RIGGER_REPLAY_TRACE` names a file, a `spawnRun` trace appending to it, as one JSON line,
 * how the replay's run named `which` ended: its status, its signal, its milliseconds and the bytes
 * it wrote to standard output and standard error, with the spawn's error where it met one. It
 * records every run, passed or failed, so a trace of the replay holds the runs that passed too.
 */
const replayTrace = (which) => (ended, error) => {
  const path = process.env.RIGGER_REPLAY_TRACE;
  if (path === undefined || path === '') return;
  const { code, signal, duration, out, err } = ended;
  appendFileSync(path, `${JSON.stringify({ run: which, at: new Date().toISOString(), code, signal, duration: Math.round(duration), outBytes: Buffer.byteLength(out), errBytes: Buffer.byteLength(err), ...(error === undefined ? {} : { error: error.message }) })}\n`);
};

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: given a board with no ready card, a second run claims the cards the first left in the coding column
test('the executable reports both replay claims on stderr and preserves the first run transitions', async () => {
  // Each maker exits non-zero, so neither card is left with an escalation the second run owes.
  const first = nativeDrain(TWO_READY, { trace: replayTrace, exit: 7 });
  assert.deepEqual(await columnsOf(first), { 10: 'Coding', 20: 'Coding' }, first.err);
  const before = transitionsIn(eventsOf(first));
  assert.equal(before.length, 2, JSON.stringify(before));
  const second = first.again();
  assertClaimed(second, 10);
  assertClaimed(second, 20);
  assert.notEqual(second.code, 0);
  assert.deepEqual(transitionsIn(eventsOf(second)), before);
  assert.deepEqual((await movesOf(second)).sort(([one], [other]) => one.localeCompare(other)), [['item-1', 'Coding'], ['item-2', 'Coding']]);
});

// proves R-SAFE-5
test('run run against the source tree it is running from exits non-zero, names R-SAFE-5, and claims nothing', async () => {
  // The consumer's repository stands as the package too, so the two are one tree. Git alone may be
  // asked, because naming the tree is the refusal's own work. The verb runs in this process, so
  // the fake `gh`, holding a card the verb would claim, is put first on this process's PATH for
  // the call: every forge command the verb might run reaches it and is recorded there, so a
  // board read or a move shows as a call, and never reaches the real `gh`.
  const consumer = consumerRepository(3);
  const dir = temporaryDirectory('rigger-run-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] } });
  const asked = (command, args) => {
    if (command === 'git') return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
    throw new Error(`run ran \`${command}\` before refusing`);
  };

  const inherited = process.env.PATH;
  process.env.PATH = `${dir}${delimiter}${inherited}`;
  let ran;
  try {
    ran = await runVerb({ target: consumer, packageRoot: consumer, ask: asked });
  } finally {
    process.env.PATH = inherited;
  }

  assert.notEqual(ran.code, 0, ran.text);
  assert.match(ran.text, /R-SAFE-5/);
  assert.deepEqual(fake.sent(), []);
  assert.deepEqual(await columnsOf({ model: fake.model }), { 10: 'Ready' });
  assert.ok(!existsSync(join(consumer, '.rigger')), 'no state directory was opened');
});

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: given an event stream that refuses every append after the board read, run says in a line of its own each card it did not start, and the sink's error
test('the run executable, given an event stream that refuses every append after the board read, run says in a line of its own each card it did not start, and the sink\'s error', async () => {
  const ran = nativeDrain(TWO_READY, { record: 'refusing-after-board-read' });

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

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: --help's line for run says it runs until the board drains, or, while a clock trigger is declared, until stopped
test('--help\'s line for run says it runs until the board drains, or, while a clock trigger is declared, until stopped', () => {
  const shown = spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8' });

  assert.equal(shown.status, 0, shown.stderr);
  const line = shown.stdout.split('\n').find((held) => /^\s*run\b/.test(held));
  assert.ok(line, shown.stdout);
  assert.match(line, /  run until the board drains, or, while a clock trigger is declared, until stopped$/, line);
  assert.doesNotMatch(line, /before M4/, line);
});

/**
 * Runs the real bin's `run` in a consumer's repository holding `settings` and `files`, its main
 * line on `main`, with a local bare `origin` beside it, the stand-in agent `agent` first on PATH,
 * then a fake `gh` holding `board` over that `origin`. Answers what `run` printed and exited, the
 * consumer, and the fake.
 */
function runWithAgent(agent, board, { settings = config(3), files = {} } = {}) {
  const { consumer, origin } = consumerHolding(settings, files);
  const dir = temporaryDirectory('rigger-run-maker-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, ...board }, origin });
  const ran = spawnRun(consumer, { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [agent.dir, dir, process.env.PATH].join(delimiter) });
  return { ...ran, consumer, fake };
}

// Cards whose judges are mixed, one handing back beside one whose start event is refused (#612).

/**
 * A module the bin's Node process loads first, through `NODE_OPTIONS`, under which the consumer's
 * event stream refuses the appends alone of L3's `dispatch` events naming judge `role`. It changes
 * `node:fs` itself, and `syncBuiltinESMExports` carries the change to the sink, which imports
 * `appendFileSync` by name, so the sink refuses those appends without knowing it is under test.
 */
function refusingJudgeStart(role) {
  const path = join(temporaryDirectory('rigger-run-refuse-append-'), 'refuse-append.mjs');
  writeFileSync(path, [
    "import fs from 'node:fs';",
    "import { syncBuiltinESMExports } from 'node:module';",
    'const { appendFileSync } = fs;',
    'fs.appendFileSync = (path, data, ...rest) => {',
    "  const event = String(path).endsWith('/.rigger/events.jsonl') ? JSON.parse(String(data)) : {};",
    `  if (event.layer === 'L3' && event.event === 'dispatch' && event.role === ${JSON.stringify(role)}) {`,
    `    throw Object.assign(new Error(\`EACCES: the test refuses L3's dispatch of ${role} on \${path}\`), { code: 'EACCES' });`,
    '  }',
    '  return appendFileSync(path, data, ...rest);',
    '};',
    'syncBuiltinESMExports();',
    '',
  ].join('\n'));
  return path;
}

/**
 * Runs the real bin's `run` as `runWithAgent` does, its `change` kind naming `reviewer` then
 * `architect` as judges at N of `concurrency`, with every L3 start of the architect refused.
 */
function runRefusingArchitect(agent, board, concurrency) {
  const settings = { ...config(concurrency), kinds: { ...KINDS, change: { ...KINDS.change, judges: ['reviewer', 'architect'] } } };
  const { consumer, origin } = consumerHolding(settings);
  const dir = temporaryDirectory('rigger-run-mixed-gh-');
  installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, ...board }, origin });
  const ran = spawnRun(consumer, { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), NODE_OPTIONS: `--import ${refusingJudgeStart('architect')}`, PATH: [agent.dir, dir, process.env.PATH].join(delimiter) });
  return { ...ran, consumer };
}

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: given run at N of 2 over two cards whose reviewer exits 0 and whose architect's start event is refused, run prints each card's judge lines under that card, and exits non-zero
test('given the run executable at N of 2 over two cards whose reviewer exits 0 and whose architect\'s start event is refused, run prints each card\'s judge lines under that card, and exits non-zero', () => {
  const agent = standInAgent({ 10: { engineer: { pr: true } }, 20: { engineer: { pr: true } } });
  const ran = runRefusingArchitect(agent, { items: [card(10, 'Ready'), card(20, 'Ready')] }, 2);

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

// Host reason: wiring.
// Rigger decision: none; this exercises the prewarmed executable fixture.
test('the agent CLI stand-in, once installed, has recorded no run, and its directory holds only itself', () => {
  const dir = temporaryDirectory('rigger-warming-agent-');

  const agent = installAgentCli(dir);

  assert.deepEqual(agent.runs(), []);
  assert.deepEqual(readdirSync(dir).sort(), ['claude']);
});

/**
 * Runs the real bin's `run` with N 1 over `board`, in a consumer repository whose config sets
 * `telemetry.push` true, with a local bare `origin` beside it, through `src/cli/verbs.mjs` and so
 * with L5's push as it ships (#1122).
 */
function runPushing(board) {
  const directory = temporaryDirectory('rigger-run-push-');
  const origin = join(directory, 'origin.git');
  const text = `export default ${JSON.stringify({ ...config(1), telemetry: { push: true } })};\n`;
  const consumer = withOrigin(repositoryAt(join(directory, 'consumer'), { 'rigger.config.mjs': text }), origin);
  const dir = temporaryDirectory('rigger-run-gh-');
  installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, ...board } });
  installAgentCli(dir);
  const env = { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [dir, process.env.PATH].join(delimiter) };
  return { ...spawnRun(consumer, env), consumer, origin };
}

// Host reason: wiring.
// Ordinary decision counterpart: test/telemetry-push.test.mjs :: C6: once and run, run in process with telemetry.push true, each push once at their return the stream as it stood, then record one push.end; doctor and plan, each handed L5's push, reach no push side
// proves R-RECORD-13
test('C9: run with telemetry.push true, whose board drains so run ends, pushes exactly once, at its return, and not at the drain', () => {
  const ran = runPushing({ items: [card(10, 'Ready')] });
  const said = `exited ${ran.code}: ${ran.out}${ran.err}`;
  const events = eventsOf(ran);
  assert.ok(events.some(({ event }) => event === 'pull'), `${said}: run pulled nothing, so its board never drained`);
  const ends = events.filter(({ event }) => event === 'push.end');
  assert.equal(ends.length, 1, said);
  assert.equal(events.at(-1).event, 'push.end', said);
  assert.doesNotMatch(ran.err, /rigger: the push/, said);
  const tip = gitIn(ran.origin, 'rev-parse', 'refs/rigger/events').trim();
  const pushed = Buffer.from(gitIn(ran.origin, 'cat-file', 'blob', `${tip}:events.jsonl`));
  const before = Buffer.from(events.slice(0, -1).map((event) => `${JSON.stringify(event)}\n`).join(''));
  assert.deepEqual(pushed, heldStream(before), said);
  assertPushEnd(ends[0], { outcome: 'pushed', bytes: pushed.length, commit: tip });
});

// A second Ready card must not be stranded by the CLI's initial slotful pull.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run, given N 1 and four pullable cards
// proves R-SCHED-2, R-SCHED-6
test('a no-clock real-bin run at N one claims the second Ready card after the first releases its slot', () => {
  const agent = standInAgent({ 10: { engineer: { exit: 7 } }, 20: { engineer: { exit: 7 } } });
  const ran = runWithAgent(agent, TWO_READY, { settings: config(1) });
  const events = eventsOf(ran);
  const pulls = events.filter(({ layer, event }) => layer === 'L3' && event === 'pull');

  assert.deepEqual(pulls.map(({ card }) => card), [10, 20], ran.err);
  const released = events.findIndex(({ event, card }) => event === 'slot.release' && card === 10);
  assert.ok(released >= 0 && released < events.indexOf(pulls[1]), 'the second claim follows the first slot release');
  assert.deepEqual(agent.runs().map(({ card }) => card), [10, 20]);
  assert.equal(mostHeld(events), 1);
  assert.equal(ran.code, 1, 'both nonzero maker outcomes remain failures');
  assert.deepEqual([...ran.err.matchAll(/^rigger run: claimed #(\d+) /gm)].map((held) => Number(held[1])), [10, 20], 'outcomes retain claim order across freed-slot pulls');
});

/** Changes the documented stand-in plan after a role runs, keeping a duplicate-dispatch fault finite. */
function afterAgentRun(agent, updates) {
  const program = join(agent.dir, 'claude');
  writeFileSync(program, [
    `#!${process.execPath}`,
    '// ABOUTME: Runs the documented stand-in and changes its next plan to bound a duplicate-dispatch fault.',
    'if (!process.env.RIGGER_FIXTURE_WARMING) {',
    `  const { standInMain } = await import(${JSON.stringify(new URL('./stub-claude.mjs', import.meta.url).href)});`,
    '  await standInMain();',
    "  const { readFileSync, writeFileSync } = await import('node:fs');",
    `  const directory = ${JSON.stringify(agent.dir)};`,
    "  const lines = readFileSync(directory + '/runs.jsonl', 'utf8').trim().split('\\n');",
    '  const last = JSON.parse(lines.at(-1));',
    `  const updates = ${JSON.stringify(updates)};`,
    '  if (Object.hasOwn(updates, last.role)) {',
    "    const plan = JSON.parse(readFileSync(directory + '/plan.json', 'utf8'));",
    '    plan[last.card][last.role] = updates[last.role];',
    "    writeFileSync(directory + '/plan.json', JSON.stringify(plan));",
    '  }',
    '}',
    '',
  ].join('\n'));
  warmed(program);
  return agent;
}

// A judge without a verdict must not occupy each freed slot ahead of a Ready card.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run reaches the next Ready card without repeating an unmarked judge
// proves R-SCHED-6
test('a no-clock real-bin run dispatches an unmarked judge once and reaches another Ready card', () => {
  const agent = afterAgentRun(standInAgent({ 10: { engineer: { pr: true }, reviewer: {} }, 20: { engineer: { exit: 7 } } }), { reviewer: { findings: true } });
  const settings = { ...config(1), kinds: { change: { ...KINDS.change, judges: ['reviewer'] } } };
  const ran = runWithAgent(agent, TWO_READY, { settings });

  assert.equal(agent.runs().filter(({ role }) => role === 'reviewer').length, 1, ran.out + ran.err);
  assert.deepEqual(agent.runs().filter(({ role }) => role === 'engineer').map(({ card }) => card), [10, 20]);
  assert.deepEqual(eventsOf(ran).filter(({ event }) => event === 'pull').map(({ card, queueDepth }) => [card, queueDepth]), [[10, 1], [20, 0]], 'the under-claim judge runs once and its repeated answer takes no claim or queue position');
  assert.equal(ran.code, 1, 'the second maker failure is still presented');
});

// A zero-exit maker leaving no PR must not repeat ahead of the next Ready card.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run reaches the next Ready card without repeating an unchanged maker
// proves R-SCHED-6
test('a no-clock real-bin run dispatches an unchanged top-level maker once', () => {
  const agent = afterAgentRun(standInAgent({ 10: { engineer: {}, reviewer: { findings: true } }, 20: { engineer: { exit: 7 } } }), { engineer: { pr: true } });
  const settings = { ...config(1), kinds: { change: { ...KINDS.change, judges: ['reviewer'] } } };
  const ran = runWithAgent(agent, TWO_READY, { settings });

  assert.deepEqual(agent.runs().filter(({ role }) => role === 'engineer').map(({ card }) => card), [10, 20], ran.out + ran.err);
  assert.deepEqual(eventsOf(ran).filter(({ event }) => event === 'pull').map(({ card, queueDepth }) => [card, queueDepth]), [[10, 1], [20, 0]], 'the repeated maker answer takes no claim or queue position');
  assert.equal(ran.code, 1, 'the second maker failure is still presented');
});

// L3's merge-pull contract has no matching release; it must not inflate a real drain's slots.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run, given N 3 and four pullable cards
// proves R-SCHED-2, R-SCHED-6
test('a no-clock real-bin run at N three drains four Ready cards and the slot counter pairs only released pulls', () => {
  const numbers = [10, 20, 30, 40];
  const agent = standInAgent(Object.fromEntries(numbers.map((number) => [number, { engineer: { exit: 7 } }])));
  const ran = runWithAgent(agent, FOUR_READY, { settings: config(3) });
  const events = eventsOf(ran);

  assert.deepEqual(agent.runs().filter(({ role }) => role === 'engineer').map(({ card }) => card).sort((a, b) => a - b), numbers, ran.out + ran.err);
  assert.equal(mostHeld(events), 3, 'only pulls paired with a slot release count as held slots');
  // Independent literals from Architecture's L3 pull/slot.release contract: each of these is
  // a merge claim after the maker's release, so none holds a slot despite sharing its card.
  const mergePulls = numbers.map((card) => ({ layer: 'L3', event: 'pull', card, queueDepth: 0, inFlight: 0 }));
  assert.equal(mostHeld([...events, ...mergePulls]), 3, 'slot-free merge pulls add no held interval');
  assert.equal(ran.code, 1, 'the four nonzero maker outcomes remain failures');
});

// A CLI run must use the same single start boundary L3's held-kill controls establish.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run drains three cards, dispatching roles for no more cards at once than N, derived from the events it wrote
// proves R-SCHED-6
test('a no-clock real-bin run at N two records one run.start before its first pull', () => {
  const agent = standInAgent({ 10: { engineer: { exit: 7 } }, 20: { engineer: { exit: 7 } } });
  const ran = runWithAgent(agent, TWO_READY, { settings: config(2) });
  const events = eventsOf(ran).filter(({ layer }) => layer === 'L3');
  assert.deepEqual(events.filter(({ event }) => event === 'run.start').map(({ concurrency }) => concurrency), [2]);
  assert.equal(events[0].event, 'run.start', 'the start precedes every pull trigger and claim');
  assert.deepEqual(events.filter(({ event }) => event === 'pull').map(({ card }) => card), [10, 20]);
  assert.equal(mostHeld(events), 2);
  assert.equal(ran.code, 1);
});

// A nested pull's unrecorded release must retain its outcome beside earlier completed claims.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run preserves both delivered cards in claim order when the nested release record fails
// proves R-SCHED-6, R-RECORD-9
test('a no-clock real-bin run retains nested failed and successful pull outcomes in claim order and fails despite delivered cards', () => {
  const preload = join(temporaryDirectory('rigger-run-nested-release-'), 'refuse-release.mjs');
  writeFileSync(preload, [
    "// ABOUTME: Refuses one nested card's release record while keeping every other append live.",
    "import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module';",
    'const append = fs.appendFileSync; let refused = false;',
    "fs.appendFileSync = (path, bytes, ...rest) => { const row = String(path).endsWith('/.rigger/events.jsonl') ? JSON.parse(String(bytes)) : {};",
    "if (!refused && row.layer === 'L3' && row.event === 'slot.release' && row.card === 20) { refused = true; throw new Error('nested release record refused'); }",
    'return append(path, bytes, ...rest); }; syncBuiltinESMExports();',
  ].join('\n'));
  const previous = process.env.NODE_OPTIONS;
  process.env.NODE_OPTIONS = [previous, `--import=${preload}`].filter(Boolean).join(' ');
  let ran;
  try {
    ran = runWithAgent(standInAgent({ 10: { engineer: { pr: true } }, 20: { engineer: { pr: true } } }), TWO_READY, {
      settings: { ...config(1), kinds: { change: { ...KINDS.change, judges: ['owner'] } } },
    });
  } finally {
    if (previous === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = previous;
  }
  assertNestedOutcomes(ran);
});

// A board emptied over several claims is one idle period, whichever claim ended last.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run drains three cards, dispatching roles for no more cards at once than N, derived from the events it wrote
test('a no-clock real-bin run at N one records one drain trigger once the board drains after two claims', () => {
  const settings = { ...config(1), kinds: { change: { ...KINDS.change, judges: ['owner'] } } };
  const ran = runWithAgent(standInAgent({ 10: { engineer: { pr: true } }, 20: { engineer: { pr: true } } }), TWO_READY, { settings });
  const events = eventsOf(ran).filter(({ layer }) => layer === 'L3');

  assert.equal(ran.code, 0, ran.err);
  assert.deepEqual([...new Set(events.filter(({ event }) => event === 'pull').map(({ card }) => card))], [10, 20], 'the run claimed both cards before its board drained');
  assert.equal(events.filter(({ event, trigger }) => event === 'trigger' && trigger === 'drain').length, 1, JSON.stringify(events));
});

/** The engine's own forge reads, answered by `fake`'s `gh` as a `run` over its repository is answered. */
const readsThrough = (fake) => repositoryReads({ repo: REPO, project: PROJECT }, { send: (_, args) => spawnSync(fake.gh, args, { encoding: 'utf8', env: gitEnvironment() }) });

// A failed maker that left nothing must not take a second dispatch from the slot it freed.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: given run where the maker exits non-zero, run exits non-zero, and prints the card and the exit code
// proves R-LOOP-19
test('a no-clock real-bin run dispatches a maker that exited non-zero and left nothing on the forge once', async () => {
  const ran = runWithAgent(standInAgent({ 10: { engineer: { exit: 7 } } }), { items: [card(10, 'Ready')] });
  const reads = readsThrough(ran.fake);
  const { open, merged } = await reads.readPullRequests('rigger-10');
  const events = eventsOf(ran);
  const makers = events.filter((event) => event.layer === 'L3' && event.event === 'dispatch' && event.card === 10 && event.role === 'engineer' && event.attempt !== undefined);

  assert.equal(ran.code, 1, ran.err);
  assert.deepEqual(await reads.readBranches(['rigger-10']), { 'rigger-10': false }, 'the forge holds no branch of the card');
  assert.deepEqual({ open, merged }, { open: [], merged: [] }, 'the forge holds no open or merged pull request from it');
  assert.equal(makers.length, 1, JSON.stringify(events));
  assert.equal(events.filter((event) => event.layer === 'L1' && event.event === 'dispatch.start' && event.dispatch === makers[0].dispatch).length, 1, JSON.stringify(events));
});

// Once keeps its literal single-card boundary even when run would drain the four-card board.
// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: once at N three pulls only card ten from four Ready cards without starting a run
// proves R-SCHED-6
test('real-bin once at N three with four Ready cards fires one pull claims one card and records no run.start', async () => {
  const consumer = consumerRepository(3);
  const dir = temporaryDirectory('rigger-once-four-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, ...FOUR_READY } });
  const agent = installAgentCli(dir);
  const ran = spawnSync(process.execPath, [bin, 'once'], { cwd: consumer, encoding: 'utf8',
    env: { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [dir, process.env.PATH].join(delimiter) },
  });
  assert.equal(ran.error, undefined);
  const events = readEvents(join(consumer, '.rigger')).filter(({ layer }) => layer === 'L3');
  await assertSinglePull(events, agent.runs().length, fake.model);
});

// The private-Free refusal of the effective rules, through the real bin and the fake `gh`. Each
// test below is a wiring test, and its controlled counterpart is named above it.

/** Has `agent`'s run as `role` end by running `source`, a function body given `consumer` and `node`'s spawn, before it exits. */
function afterRole(agent, role, source) {
  const program = join(agent.dir, 'claude');
  writeFileSync(program, [
    `#!${process.execPath}`,
    '// ABOUTME: Runs the documented stand-in, then acts as the owner while that role is still running.',
    'if (!process.env.RIGGER_FIXTURE_WARMING) {',
    `  const { standInMain } = await import(${JSON.stringify(new URL('./stub-claude.mjs', import.meta.url).href)});`,
    '  await standInMain();',
    "  const { readFileSync } = await import('node:fs');",
    `  const lines = readFileSync(${JSON.stringify(join(agent.dir, 'runs.jsonl'))}, 'utf8').trim().split('\\n');`,
    `  if (JSON.parse(lines.at(-1)).role === ${JSON.stringify(role)}) {`,
    `    ${source}`,
    '  }',
    '}',
    '',
  ].join('\n'));
  warmed(program);
  return agent;
}

/**
 * A consumer of `privateFreeSettings` over a fake `gh` holding `items` and `agent`. A `gh` ahead of
 * the fake refuses the rules read with the first line `rules`, and serves it where that is undefined,
 * as a seed alone would not outlast the fake's next write. `verb(...)` runs the real bin in the
 * consumer, each a process of its own, with its pid, and `answerRulesWith` changes the first line.
 */
function privateFree(items, agent, { seeded = {}, ...answers } = {}) {
  const rules = Object.hasOwn(answers, 'rules') ? answers.rules : FEATURE_REFUSED;
  const { consumer, origin } = consumerHolding({ ...privateFreeSettings(), temporal: serviceTemporalNow(import.meta.url) });
  const dir = temporaryDirectory('rigger-run-private-free-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items }, origin });
  seedRepository(fake, seeded);
  const refusing = temporaryDirectory('rigger-run-private-free-rules-');
  const answerRulesWith = (line) => writeFileSync(join(refusing, 'rules-line'), line === undefined ? '' : `${line}\n`);
  answerRulesWith(rules);
  fixture(refusing, 'gh', [
    'case "$*" in *rules/branches/*) if [ -s "$here/rules-line" ]; then cat "$here/rules-line" >&2; exit 1; fi ;; esac',
    `exec ${shellQuote(fake.gh)} "$@"`,
  ].join('\n'));
  const env = { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [agent.dir, refusing, dir, process.env.PATH].join(delimiter) };
  const verb = (...args) => {
    const ran = spawnSync(process.execPath, [bin, ...args], { cwd: consumer, encoding: 'utf8', env });
    assert.equal(ran.error, undefined);
    return { out: ran.stdout, err: ran.stderr, code: ran.status, pid: ran.pid };
  };
  return { consumer, fake, verb, answerRulesWith, state: join(consumer, '.rigger') };
}

/** The run ids in order of their `run.start`. */
const runsIn = (world) => streamOf(world).filter(({ event }) => event === 'run.start').map(({ run }) => run);

/** A Review card an earlier run left, stopped on a failed rules read, #1090's state: every role finished, no move to Owner. */
async function leftInReview() {
  const agent = standInAgent(panelled(10));
  const world = privateFree([card(10, 'Ready')], agent, { rules: 'gh: Bad Gateway (HTTP 502)' });
  const stopped = world.verb('run');
  assert.notEqual(stopped.code, 0, stopped.out);
  assert.match(stopped.err, /effective rules/, stopped.err);
  assert.equal((await forgeOf(world)).columns[10], 'Review', stopped.err);
  assert.deepEqual(rolesRan(agent, 10).sort(), ['architect', 'engineer', 'reviewer'], stopped.err);
  world.answerRulesWith(FEATURE_REFUSED);
  return { ...world, agent, stopped };
}

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run finishes the claimed panel after admission closes and defers Owner until resume
test('P1: over the refusal a run paused during its maker finishes the claimed card\'s work, leaves it in Review, exits 0 naming the closer, claims nothing more and merges nothing', async () => {
  const agent = standInAgent({ ...panelled(10), ...panelled(20) });
  const world = privateFree([card(10, 'Ready'), card(20, 'Ready')], agent);
  afterRole(agent, 'engineer', `(await import('node:child_process')).execFileSync(process.execPath, [${JSON.stringify(bin)}, 'pause'], { cwd: ${JSON.stringify(world.consumer)}, env: process.env });`);

  const ran = world.verb('run');

  assert.equal(ran.code, 0, ran.out + ran.err);
  assert.match(ran.out, /admission is closed by owner/, ran.out);
  const lines = ran.out.split('\n').filter((line) => /#10\b/.test(line));
  assert.deepEqual(lines.slice(1), ['rigger run: card #10\'s judge `reviewer` exited 0', 'rigger run: card #10\'s judge `architect` exited 0', 'rigger run: card #10\'s judge `owner` judges last, once every agent judge is satisfied, and Rigger never dispatches it'], ran.out);
  assert.equal(readdirSync(admissionOf(world.state)).filter((name) => /^owner-.*\.json$/.test(name)).length, 1, 'the closer is still present');
  const forge = await forgeOf(world);
  // The move to Owner is a pull's, and a closed admission claims nothing.
  assert.deepEqual(forge.columns, { 10: 'Review', 20: 'Ready' });
  assert.deepEqual(forge.merges, []);
  assert.deepEqual(rolesRan(agent, 10).sort(), ['architect', 'engineer', 'reviewer'], 'each role ran once');
  assert.deepEqual(rolesRan(agent, 20), []);
  const events = streamOf(world);
  const at = (matches) => events.findIndex(matches);
  const order = [
    at(({ layer, event, card: held }) => layer === 'L3' && event === 'pull' && held === 10),
    at(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'engineer'),
    at(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'reviewer'),
    at(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'architect'),
    at(({ layer, event, card: held }) => layer === 'L3' && event === 'slot.release' && held === 10),
  ];
  assert.ok(order.every((place) => place >= 0), JSON.stringify(order));
  const [pulled, maker, reviewer, architect, released] = order;
  assert.ok(pulled < maker && maker < Math.min(reviewer, architect) && Math.max(reviewer, architect) < released, JSON.stringify(order));
  assert.equal(events.filter(({ layer, event, role }) => layer === 'L1' && event === 'dispatch.end' && role === undefined).length, 3, 'each of the three roles\' dispatches ended');
  assert.deepEqual(events.filter(({ layer, event, to }) => layer === 'L2' && event === 'transition' && to === 'owner'), []);
  assert.deepEqual(events.filter(({ layer, event }) => layer === 'L3' && event === 'pull').map(({ card: held }) => held), [10], 'no claim after the pause');
});

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run finishes the claimed panel after admission closes and defers Owner until resume
test('P2: a paused restart names the closer and leaves Review untouched over the refusal, P3: after resume the next run moves it to Owner without remake, rejudging or merge', async () => {
  const world = await leftInReview();
  assert.equal(world.verb('pause').code, 0);
  const beforePauseRestart = await forgeOf(world);
  const pausedRoles = world.agent.runs().length;

  const paused = world.verb('run');

  assert.equal(paused.code, 0, paused.out + paused.err);
  assert.match(paused.out, /admission is closed by owner/, paused.out);
  assert.deepEqual(await forgeOf(world), beforePauseRestart);
  assert.equal(world.agent.runs().length, pausedRoles);
  const [first, second, ...others] = runsIn(world);
  assert.deepEqual(others, []);
  assert.notEqual(first, second, 'a second run identity holds the restart');
  assert.notEqual(paused.pid, world.stopped.pid, 'a second process holds the restart');
  assert.deepEqual(streamOf(world, second).filter(({ layer, event }) => layer === 'L3' && ['pull', 'dispatch'].includes(event)), []);
  assert.ok(streamOf(world, first).some(({ event, role }) => event === 'dispatch' && role === 'architect'), 'the first run\'s stream is whole');

  assert.equal(world.verb('resume').code, 0);
  const before = await forgeOf(world);
  const roles = world.agent.runs().length;

  const ran = world.verb('run');

  assert.equal(ran.code, 0, ran.out + ran.err);
  assert.ok(ran.out.split('\n').includes('rigger run: card #10 moved to owner'), ran.out);
  const after = await forgeOf(world);
  assert.deepEqual(after.columns, { 10: 'Owner' });
  assert.deepEqual(after.writes.slice(0, before.writes.length), before.writes, 'no completed write was retried or rolled back');
  assert.deepEqual(after.writes.slice(before.writes.length).map(({ operation, args }) => [operation, args[1]]), [['moveItem', 'Owner']]);
  assert.deepEqual(after.merges, []);
  assert.equal(world.agent.runs().length, roles, 'no maker or judge ran again');
});

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run finishes its panel and refuses the freed-slot pull when admission becomes unreadable
test('P7a: over the refusal and an admission that turns unreadable in flight, the claimed card finishes and the failure comes at the freed-slot pull', async () => {
  const agent = standInAgent({ ...panelled(10), ...panelled(20) });
  const world = privateFree([card(10, 'Ready'), card(20, 'Ready')], agent);
  afterRole(agent, 'engineer', `const fs = await import('node:fs'); fs.mkdirSync(${JSON.stringify(admissionOf(world.state))}, { recursive: true }); fs.writeFileSync(${JSON.stringify(join(admissionOf(world.state), 'not-a-closer'))}, 'x');`);

  const ran = world.verb('run');

  await assertUnreadablePull(world, agent, ran);
});

const policy = policyCases((items, options) => privateFree(items, standInAgent(), options));

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run and plan honor effective rules and admission across Review and Owner cards
test('P4, P7, P8: over the verified refusal, run answers each preexisting card under open, closed and unreadable admission', async () => policy.verified());

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run and plan honor effective rules and admission across Review and Owner cards
test('P5: over an unverified 403, run fails naming the rules read under every admission where the action needs it, and an Owner card with no verdict needs none', async () => policy.denied());

// Host reason: wiring.
// Ordinary decision counterpart: test/run-decisions.test.mjs :: run and plan honor effective rules and admission across Review and Owner cards
test('P9a: plan over the refusal shows the non-merge answer and no merge, where served rules would show the merge', async () => policy.plan());

const { 60_000: PIPE_SETTLES_WITHIN } = BOUNDS;

/** The size a text here passes: several times what any host's pipe holds, so no pipe takes it in one write. */
const LONG = 200_000;

/** A consumer whose event stream makes `rigger report` print one line for each of many markers no dispatch wrote. */
function longReport() {
  const consumer = repositoryIn('rigger-long-report-', { 'rigger.config.mjs': `export default ${JSON.stringify(consumerConfig(1))};\n` });
  const sink = openSink({ directory: join(consumer, '.rigger'), run: 'r-long', now: () => 0 });
  for (let at = 0; at < 100; at += 1) {
    sink.emitter({ layer: 'L2', card: 7, dispatch: `d-${at}` }).emit('marker.read', {
      role: 'reviewer', pull: 12, head: 'head-a', digest: 'acceptance-a', evidence: 'evidence-a', verdict: null, edited: false, reason: `${at}:${'x'.repeat(3_000)}`,
    });
  }
  sink.end();
  return consumer;
}

/**
 * Runs `rigger` with `args` in `cwd`, its standard output, or its standard error where `stream` is 2,
 * a pipe(2) the shell makes to `reader`, a shell command. Answers what the reader took, the
 * command's own exit status, and what reached its standard error where that was not the pipe.
 */
function piped(args, reader, { cwd = root, stream = 1 } = {}) {
  const directory = temporaryDirectory('rigger-piped-');
  const at = (name) => join(directory, name);
  const command = [process.execPath, bin, ...args].map(shellQuote).join(' ');
  const wired = stream === 1 ? `2> ${shellQuote(at('other'))}` : `2>&1 > ${shellQuote(at('other'))}`;
  const ran = spawnSync('/bin/sh', ['-c', `{ ${command} ${wired}; echo $? > ${shellQuote(at('status'))}; } | ${reader} > ${shellQuote(at('taken'))}`], { cwd, encoding: 'utf8', timeout: 30_000 });
  assert.equal(ran.error, undefined);
  assert.equal(ran.stderr, '');
  const held = (name) => readFileSync(at(name), 'utf8');
  return { taken: held('taken'), other: held('other'), code: Number(held('status')) };
}

/** What `rigger` with `args` writes on `stream`, 1 or 2, to a file, which takes every write whole. */
function toFile(args, { cwd = root, stream = 1 } = {}) {
  const path = join(temporaryDirectory('rigger-whole-file-'), 'text');
  const file = openSync(path, 'w');
  const ran = spawnSync(process.execPath, [bin, ...args], { cwd, stdio: ['ignore', ...(stream === 1 ? [file, 'ignore'] : ['ignore', file])] });
  closeSync(file);
  assert.equal(ran.status, stream === 1 ? 0 : 1);
  const text = readFileSync(path, 'utf8');
  assert.ok(Buffer.byteLength(text) > LONG, `the text holds ${Buffer.byteLength(text)} bytes`);
  return text;
}

// The defect this catches is an exit that drops what a pipe had not yet taken.
// Host reason: OS behaviour.
// Rigger decision: none; the kernel's pipe decides how much of a write it takes.
test('a report over 200,000 bytes reaches a pipe another process reads whole, and the command exits 0', PIPE_SETTLES_WITHIN, () => {
  const cwd = longReport();
  const whole = toFile(['report'], { cwd });

  const { taken, other, code } = piped(['report'], '/bin/cat', { cwd });

  assert.equal(Buffer.byteLength(taken), Buffer.byteLength(whole));
  assert.equal(taken, whole);
  assert.deepEqual({ other, code }, { other: '', code: 0 });
});

// The defect this catches is a write that gives up on a reader after a bound, as L0's exit writes do.
// The reader waits with select(2), which reports bytes in the pipe and takes none, so its real
// deadline runs from when the command began writing.
// Host reason: a real deadline.
// Rigger decision: none; the write waits for as long as the reader does.
test('a report over 200,000 bytes reaches whole a reader that takes nothing until the bound on an exit write has passed', PIPE_SETTLES_WITHIN, () => {
  const cwd = longReport();
  const whole = toFile(['report'], { cwd });
  const waiting = `my $bits = ''; vec($bits, 0, 1) = 1; select($bits, undef, undef, undef); select(undef, undef, undef, ${(UNDRAINED_BOUND + 500) / 1_000}); exec '/bin/cat';`;

  const { taken, other, code } = piped(['report'], `/usr/bin/perl -e ${shellQuote(waiting)}`, { cwd });

  assert.equal(Buffer.byteLength(taken), Buffer.byteLength(whole));
  assert.equal(taken, whole);
  assert.deepEqual({ other, code }, { other: '', code: 0 });
});

// The defect this catches is the same loss on the stream a refusal is written to, or a status lost in waiting for it.
// Host reason: OS behaviour.
// Rigger decision: none; the kernel's pipe decides how much of a write it takes.
test('a refusal over 200,000 bytes reaches a piped standard error whole, and the command keeps its non-zero status', PIPE_SETTLES_WITHIN, () => {
  // The refusal quotes the word as JSON, six bytes for each control character, which keeps the word
  // under the 131,072 bytes Linux takes for one argument.
  const word = '\u0001'.repeat(40_000);
  const whole = toFile(['verdict', word], { stream: 2 });

  const { taken, other, code } = piped(['verdict', word], '/bin/cat', { stream: 2 });

  assert.equal(Buffer.byteLength(taken), Buffer.byteLength(whole));
  assert.equal(taken, whole);
  assert.deepEqual({ other, code }, { other: '', code: 1 });
});

// The defect this catches is an unhandled EPIPE, which Node prints with its stack, or a command
// that waits for ever on a pipe nobody holds.
// Host reason: OS behaviour.
// Rigger decision: none; the kernel refuses the write once the pipe has no reader.
test('a reader that closes the pipe after a report\'s first bytes ends the command, with nothing on standard error', PIPE_SETTLES_WITHIN, () => {
  const cwd = longReport();
  const whole = toFile(['report'], { cwd });

  const { taken, other } = piped(['report'], '/usr/bin/head -c 10', { cwd });

  assert.equal(taken, whole.slice(0, 10));
  assert.equal(other, '');
});

/** What `rigger run` scheduled in `events`, each activity's name with the task queue it ran on, where it completed. */
const completedSteps = (events) => {
  const completed = new Set(events.filter((each) => each.activityTaskCompletedEventAttributes).map((each) => String(each.activityTaskCompletedEventAttributes.scheduledEventId)));
  return events.filter((each) => each.activityTaskScheduledEventAttributes && completed.has(String(each.eventId)))
    .map(({ activityTaskScheduledEventAttributes: { activityType, taskQueue } }) => `${activityType.name}@${taskQueue.name}`);
};

/** Card 10 alone in Ready, whose `change` kind has `reviewer` as its one judge, so `run` claims it, judges it, and drains. */
const reviewedOnce = (concurrency = 1) => ({ ...config(concurrency), kinds: { change: { ...KINDS.change, judges: ['reviewer'] } } });

/**
 * `rigger run` spawned over card 10 alone in Ready, its maker holding until released, with what it
 * printed and how it exited once it does, the fake forge, and the Service it claims through.
 * `scratch` is the card's scratch base.
 */
function heldRun(temporal = {}) {
  const agent = standInAgent({ 10: { engineer: { hold: true, pr: true }, reviewer: { findings: true } } });
  const base = reviewedOnce();
  const settings = { ...base, temporal: { ...base.temporal, ...temporal } };
  const { consumer, origin } = consumerHolding(settings);
  const dir = temporaryDirectory('rigger-run-held-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] }, origin });
  const child = spawn(process.execPath, [bin, 'run'], { cwd: consumer, env: { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [agent.dir, dir, process.env.PATH].join(delimiter) } });
  let said = '';
  child.stdout.on('data', (chunk) => { said += chunk; });
  child.stderr.on('data', (chunk) => { said += chunk; });
  const exited = new Promise((resolve) => child.on('exit', (code, signal) => resolve({ code, signal, said })));
  return { agent, child, exited, fake, dir, temporal: settings.temporal, state: join(consumer, '.rigger'), scratch: join(dirname(consumer), 'widgets-worktrees', 'scratch', 'rigger-10') };
}

const { 60_000: SETTLES_WITHIN } = BOUNDS;

// Host reason: wiring.
// Rigger decision: none; the file system shows what the dispatch left.
// proves R-WORK-78
test('rigger run, once a claimed card\'s maker dispatch has ended, leaves no scratch directory of that dispatch', SETTLES_WITHIN, async (t) => {
  const here = heldRun();
  await until(() => here.agent.held(10), t);
  const during = readdirSync(here.scratch);
  assert.equal(during.length, 1, `the held maker's scratch directory under ${here.scratch}: ${during}`);
  here.agent.release(10);
  const ran = await here.exited;
  assert.equal(ran.code, 0, ran.said);
  assert.ok(!existsSync(join(here.scratch, during[0])), `the maker's scratch directory ${during[0]} is left: ${ran.said}`);
});

// Host reason: a real signal to the real bin, and a real deadline.
// Rigger decision: none; the process table shows what is left.
test('rigger run sent SIGTERM during a dispatch exits within EXIT_BOUND, leaving no process of the dispatch\'s groups', SETTLES_WITHIN, async (t) => {
  const here = heldRun();
  await until(() => here.agent.held(10), t);
  const groups = readGroups(here.state).map(({ group }) => group);
  assert.ok(groups.length > 0, 'L1 recorded no group for the held dispatch');
  const signalled = performance.now();
  here.child.kill('SIGTERM');
  await here.exited;
  const gone = () => groups.every((group) => {
    try {
      process.kill(-group, 0);
      return false;
    } catch (failure) {
      if (failure.code === 'ESRCH') return true;
      throw failure;
    }
  });
  await until(gone, t);
  const took = performance.now() - signalled;
  assert.ok(took <= EXIT_BOUND, `run and its dispatch's groups ended ${Math.round(took)} ms after SIGTERM, past EXIT_BOUND, ${EXIT_BOUND} ms`);
});

// Host reason: wiring. One execution holds both observations: the first run judges card 10 in its
// own Namespace, and the second, once the pull request is mergeable, takes the merge claim.
// Rigger decision: none; the dev server records what `run` started and which task queue ran each activity.
// proves R-WORK-68
test('rigger run claims a card by its card-<n> run in the Namespace its config names, whose history holds the card\'s steps and whose start names the identity rigger-<version>-<code hash>, and starts none in another Namespace on the same Service; then takes a merge claim in one process, its history showing the merge completed on rigger-merge and its settle on rigger, and the card is then in Done', async () => {
  const settings = reviewedOnce();
  const other = config(1).temporal;
  const { consumer, origin } = consumerHolding(settings);
  const dir = temporaryDirectory('rigger-run-merge-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] }, origin });
  // The first run's maker opens a pull request its one judge rules sound; the forge then reads it as mergeable.
  const agent = standInAgent({ 10: { engineer: { pr: true }, reviewer: { findings: true } } });
  const env = { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [agent.dir, dir, process.env.PATH].join(delimiter) };
  const judged = spawnRun(consumer, env);
  assert.equal(judged.code, 0, judged.out + judged.err);
  const [run] = await runsOf(settings.temporal, 'card-10');
  assert.ok(run, `no card-10 run in ${settings.temporal.namespace}: ${judged.out}${judged.err}`);
  const first = await historyOf(settings.temporal, 'card-10', run.runId);
  const steps = completedSteps(first).map((each) => each.split('@')[0]);
  for (const step of ['decide', 'prepareWorkspace', 'dispatchRole', 'settleMaker', 'settleJudge']) assert.ok(steps.includes(step), `the run's history holds no ${step}: ${steps}`);
  const { identity } = first[0].workflowExecutionStartedEventAttributes;
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.match(identity, new RegExp(`^rigger-${version.replaceAll('.', '\\.')}-[0-9a-f]{64}$`), identity);
  assert.ok(!identity.includes(hostname()), `the identity names the host: ${identity}`);
  assert.deepEqual(await runsOf(other, 'card-10'), [], `a card-10 run in ${other.namespace}`);
  const state = JSON.parse(readFileSync(join(dir, 'board.json'), 'utf8'));
  state.repository.mergeable = Object.fromEntries((state.repository.pullRequests ?? []).map(({ number }) => [number, 'MERGEABLE']));
  writeFileSync(join(dir, 'board.json'), JSON.stringify(state));
  const merged = spawnRun(consumer, env);
  assert.equal(merged.code, 0, judged.out + judged.err + merged.out + merged.err);
  const runs = await runsOf(settings.temporal, 'card-10');
  const done = (await Promise.all(runs.map(({ runId }) => historyOf(settings.temporal, 'card-10', runId)))).flatMap(completedSteps);
  assert.ok(done.includes('merge@rigger-merge'), `no merge completed on rigger-merge: ${done}`);
  assert.ok(done.includes('settleMerge@rigger'), `no merge settle completed on rigger: ${done}`);
  assert.equal((await columnsOf({ model: fake.model }))[10], 'Done', merged.out + merged.err);
});

/**
 * The runs of card 10 once `rigger run`'s claim of it, its maker holding, is cancelled by the owner
 * from the `temporal` CLI, with the card first labelled `hand-work` where `handWork`. The heartbeat
 * comes each second, so the dispatch reads the cancel at once rather than at its default interval.
 */
async function cancelled(t, handWork) {
  const here = heldRun({ heartbeat: { timeout: 10_000, interval: 1_000 } });
  await until(() => here.agent.held(10), t);
  // The next maker opens its pull request at once, so the run drains.
  here.agent.plan(10, 'engineer', { pr: true });
  if (handWork) {
    const path = join(here.dir, 'board.json');
    const state = JSON.parse(readFileSync(path, 'utf8'));
    state.model.items.find(({ number }) => number === 10).labels.push('hand-work');
    writeFileSync(path, JSON.stringify(state));
  }
  temporalCli(here.temporal.address, here.temporal.namespace, 'workflow', 'cancel', '--workflow-id', 'card-10');
  const ran = await here.exited;
  const runs = await runsOf(here.temporal, 'card-10');
  assert.equal(runs[0].status.name, 'CANCELLED', ran.said);
  return { runs, said: ran.said };
}

// Host reason: wiring; the owner's cancel comes from the `temporal` CLI, a client of its own.
// Rigger decision: none; the dev server records each claim's run.
// proves R-STATE-60
test('rigger run, whose claim\'s run the owner cancels from the CLI while the board still owes the card work, claims the card again at the next pull', SETTLES_WITHIN, async (t) => {
  const { runs, said } = await cancelled(t, false);
  assert.equal(runs.length, 2, `the card was not claimed again: ${said}`);
});

// Host reason: wiring; the owner's cancel comes from the `temporal` CLI, a client of its own.
// Rigger decision: none; the dev server records each claim's run.
// proves R-STATE-60
test('rigger run, whose claim\'s run the owner cancels from the CLI once a board label holds the card, does not claim it again', SETTLES_WITHIN, async (t) => {
  const { runs, said } = await cancelled(t, true);
  assert.equal(runs.length, 1, `a hand-work card was claimed again: ${said}`);
});

// Host reason: wiring.
// Rigger decision: none; the stand-in records the instruction its maker was given.
// proves R-ESCALATE-31
test('rigger run, claiming a card whose escalation the owner answered, gives its maker the owner\'s answer after the escalation it answers', SETTLES_WITHIN, () => {
  const settings = reviewedOnce();
  const { consumer, origin } = consumerHolding(settings);
  const dir = temporaryDirectory('rigger-run-answered-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] }, origin });
  seedRepository(fake, { issues: [issueOf(10, [ANSWERED])], permissions: PERMISSIONS });
  const agent = standInAgent({ 10: { engineer: { pr: true }, reviewer: { findings: true } } });
  const ran = spawnRun(consumer, { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [agent.dir, dir, process.env.PATH].join(delimiter) });
  assert.equal(ran.code, 0, ran.out + ran.err);
  givenTheAnswer(agent, ran.out + ran.err);
});

/** The interval of each run below whose Service is cut, in milliseconds. */
const OUTAGE_POLL = 1_000;

/** A clock that keeps `run` up, its one trigger never due within a test, polling at `OUTAGE_POLL`. */
const keptUp = () => ({ poll: OUTAGE_POLL, triggers: { later: { interval: 3_600_000, anchor: new Date().toISOString(), catchUp: 'skip', job: 'report' } } });

/**
 * A consumer over card 10 in `column`, its configuration naming a relay to the run's dev server in
 * place of the server, so a test takes the Service away with `relay.refuse()` and gives it back with
 * `relay.pass()`. `start(verb)` spawns the real bin in it, `events()` are what it has recorded,
 * `column()` moves a card on the fake board, card 10 unless it names another, `server` is the Service
 * itself, which the test reads. Where `concurrency` is 2, card 11 waits in Backlog too.
 */
async function relayed(t, { column = 'Ready', clock = keptUp(), hold = false, refusing = false, concurrency = 1 } = {}) {
  const base = reviewedOnce(concurrency);
  const server = base.temporal;
  const relay = await temporalRelay(server.address);
  t.after(() => relay.close());
  if (refusing) relay.refuse();
  const settings = { ...base, clock, temporal: { ...server, address: relay.address } };
  const { consumer, origin } = consumerHolding(settings);
  const dir = temporaryDirectory('rigger-run-relay-gh-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, column), ...(concurrency === 2 ? [card(11, 'Backlog')] : [])] }, origin });
  const agent = standInAgent({ 10: { engineer: { hold, pr: true }, reviewer: { findings: true } } });
  const env = { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-claude-home-'), PATH: [agent.dir, dir, process.env.PATH].join(delimiter) };
  const state = join(consumer, '.rigger');
  const here = {
    relay, server, fake, agent, state, said: '',
    events: () => (existsSync(join(state, 'events.jsonl')) ? readEvents(state) : []),
    column: (to, moved = 10) => {
      const path = join(dir, 'board.json');
      const board = JSON.parse(readFileSync(path, 'utf8'));
      board.model.items.find(({ number }) => number === moved).column = to;
      writeFileSync(path, JSON.stringify(board));
    },
    start: (verb = 'run') => {
      here.child = spawn(process.execPath, [bin, verb], { cwd: consumer, env });
      here.child.stdout.on('data', (chunk) => { here.said += chunk; });
      here.child.stderr.on('data', (chunk) => { here.said += chunk; });
      here.exited = new Promise((resolve) => here.child.on('exit', (code, signal) => { here.ended = true; resolve({ code, signal }); }));
      t.after(() => { if (!here.ended) here.child.kill('SIGKILL'); });
    },
  };
  return here;
}

/** Settles once `here`'s run has recorded an event `matches`, and fails where it exited first. */
const recordedBy = (here, t, matches) => inTime(here, t, 'run recorded no such event', () => {
  assert.ok(!here.ended, `run exited early: ${here.said}`);
  return here.events().some(matches);
});

/**
 * Milliseconds one wait on `here`'s process may take: over the 20s or so the Service's client takes
 * to give up a held read, and under the test's own bound, so a run that never does what is waited
 * for fails naming it.
 */
const OUTAGE_WAIT = 35_000;

/** Settles once `holds` does, and fails saying `what` where it has not within `OUTAGE_WAIT`. */
function inTime(here, t, what, holds) {
  const began = performance.now();
  return until(() => {
    assert.ok(performance.now() - began < OUTAGE_WAIT, `${what}: ${here.said}`);
    return holds();
  }, t);
}

const serviceEvent = (name) => (event) => event.event === `service.${name}`;

/** The outage records of `events`, each as its event and the address it names. */
const outagesIn = (events) => events.filter(({ event }) => event.startsWith('service.')).map(({ event, address }) => ({ event, address }));

/**
 * Fails unless `here`'s run read the board from the first try the Service answered once the relay
 * passed again, at `passed`: its first board read within one interval of that answer, as the relay
 * saw it. The record `service.reached` is not what is timed from, since a run that passes over an
 * answered try records it late too. A try the client retries is answered once.
 */
function readFromTheTryThatReached(here, passed) {
  const answered = here.relay.state.answered.find((at) => at >= passed);
  assert.ok(answered, 'the premise: the Service answered a try through the relay');
  const read = here.events().find((event) => event.layer === 'L0' && Date.parse(event.ts) >= answered);
  const after = Date.parse(read?.ts) - answered;
  assert.ok(after < OUTAGE_POLL, `the board was read ${after} ms after the Service answered a try`);
}

/**
 * Settles once the relay has refused four more connections while `here`'s run stays up, and fails
 * saying `what` where the run exited first, which then connects no more.
 */
const refusedOn = (here, t, what) => {
  const from = here.relay.state.refused;
  return inTime(here, t, what, () => {
    assert.equal(here.ended, undefined, `${what}: ${here.said}`);
    return here.relay.state.refused >= from + 4;
  });
};

/**
 * The longest, in milliseconds, the Temporal client goes on retrying a call it held when the Service
 * was lost: its nine retries' delays, each at the most its jitter of a fifth allows.
 */
const HELD_CALL_GIVEN_UP = Array.from({ length: 9 }, (_, attempt) => defaultGrpcRetryOptions({ maxJitter: 0 }).delayFunction(attempt + 1, { code: 14 })).reduce((sum, delay) => sum + delay * 1.2, 0);

/**
 * Takes the Service from `here`'s run, and settles once the run's held `result()` of card 10 has been
 * given up: once one of the test's own, held the same way through the relay, has been, and once the
 * longest its retries last has passed. A Service returned sooner answers the held call's retry, so
 * the run never meets an outage at it.
 */
async function cutTillHeldResultsFail(here, t) {
  let givenUp = false;
  await new Promise((sent, failed) => {
    onClient({ ...here.server, address: here.relay.address }, async (client) => {
      const handle = client.workflow.getHandle('card-10');
      const result = handle.result().then(() => {}, () => { givenUp = true; });
      // Answered after the result's request was sent on the same connection.
      await handle.describe();
      sent();
      await result;
    }).catch(failed);
  });
  here.relay.refuse();
  const cut = performance.now();
  await inTime(here, t, 'the held result was not given up', () => givenUp && performance.now() - cut > HELD_CALL_GIVEN_UP);
}

// Host reason: wiring; a relay cuts the real bin's connections to the dev server.
// Ordinary decision counterpart: test/outage.test.mjs :: a card that enters Ready during an outage of a clock-held run is not claimed or read before a try reaches the Service, and is claimed at the first that does
// proves R-SCHED-132
test('rigger run, its Service stopped while it runs with no sign standing, stays up claiming nothing, records the outage once naming the address, reads no board and makes no merge until a try reaches the Service, and claims at the first poll after it returns', SETTLES_WITHIN, async (t) => {
  const here = await relayed(t, { column: 'Backlog' });
  here.start();
  await recordedBy(here, t, (event) => event.event === 'trigger' && event.trigger === 'drain');
  here.relay.refuse();
  await recordedBy(here, t, serviceEvent('unreachable'));
  here.column('Ready');
  // Several polls' worth of tries refused, so a poll has had time to claim the card and did not.
  await refusedOn(here, t, 'run stays up');
  assert.deepEqual(await runsOf(here.server, 'card-10'), [], 'no card-10 run while the Service is cut');
  const passed = Date.now();
  here.relay.pass();
  await recordedBy(here, t, (event) => event.event === 'pull' && event.card === 10);
  const events = here.events();
  assert.deepEqual(outagesIn(events), [{ event: 'service.unreachable', address: here.relay.address }, { event: 'service.reached', address: here.relay.address }]);
  const between = events.slice(events.findIndex(serviceEvent('unreachable')) + 1, events.findIndex(serviceEvent('reached')));
  assert.deepEqual(between.filter((event) => event.layer !== 'L3'), [], 'no board read and no merge call between the failed try and the one that reached');
  assert.ok(events.slice(events.findIndex(serviceEvent('reached'))).some((event) => event.event === 'call.end'), 'the premise: a board read is a recorded call');
  readFromTheTryThatReached(here, passed);
  here.child.kill('SIGTERM');
  await here.exited;
});

// Host reason: wiring; a relay refuses the real bin's first connection to the dev server.
// Ordinary decision counterpart: test/outage.test.mjs :: a run with no clock trigger declared, a card waiting on its checks, stays up through an outage, tries the Service at each minute and reads the board at the first try that reaches it
// proves R-SCHED-132
test('rigger run started with its Service unreachable stays up claiming nothing, records the outage once naming the address, and claims at the first try that reaches the Service', SETTLES_WITHIN, async (t) => {
  const here = await relayed(t, { refusing: true, clock: { poll: OUTAGE_POLL } });
  here.start();
  await recordedBy(here, t, serviceEvent('unreachable'));
  await refusedOn(here, t, 'run stays up');
  assert.deepEqual(await runsOf(here.server, 'card-10'), []);
  const passed = Date.now();
  here.relay.pass();
  const ran = await here.exited;
  assert.equal(ran.code, 0, here.said);
  assert.equal((await runsOf(here.server, 'card-10')).length, 1, here.said);
  assert.deepEqual(outagesIn(here.events()), [{ event: 'service.unreachable', address: here.relay.address }, { event: 'service.reached', address: here.relay.address }]);
  readFromTheTryThatReached(here, passed);
});

// Host reason: wiring; a relay cuts the real bin off while its claim's run is open on the dev server.
// Ordinary decision counterpart: test/outage.test.mjs :: a claim held when an outage begins is awaited again once the Service answers, and no second run is started for its card
// proves R-SCHED-132
test('rigger run, its Service stopped while a card-<n> run is open and then returned, starts no second run of the card and acts on that run\'s result when it closes', SETTLES_WITHIN, async (t) => {
  const here = await relayed(t, { hold: true });
  here.start();
  await until(() => here.agent.held(10), t);
  await cutTillHeldResultsFail(here, t);
  assert.ok(here.events().some(serviceEvent('unreachable')), `the run recorded the outage: ${here.said}`);
  assert.ok(!here.events().some((event) => event.event === 'slot.release'), 'the claim is not closed at the outage');
  here.relay.pass();
  await recordedBy(here, t, serviceEvent('reached'));
  assert.ok(!here.events().some((event) => event.event === 'slot.release'), 'the claim stays open until its run closes');
  here.agent.release(10);
  await recordedBy(here, t, (event) => event.event === 'slot.release' && event.card === 10);
  await inTime(here, t, 'run never said what the card-<n> run returned', () => /card #10\b/.test(here.said));
  assert.equal((await runsOf(here.server, 'card-10')).length, 1, here.said);
  assert.doesNotMatch(here.said, /failed/, here.said);
  here.child.kill('SIGTERM');
  await here.exited;
});

// Host reason: wiring; a real process the run's record names as a sign, and a relay cutting the real bin off.
// Ordinary decision counterpart: test/outage.test.mjs :: a sign standing through an outage ends the run once no dispatch it started still runs, and no sooner, claiming nothing more
// proves R-SCHED-132
test('rigger run, its Service stopped while a sign stands, claims nothing and ends once no dispatch it started still runs, naming the sign', SETTLES_WITHIN, async (t) => {
  // No clock trigger, so the run polls while it holds a claim and a slot is free.
  const here = await relayed(t, { hold: true, concurrency: 2, clock: { poll: OUTAGE_POLL } });
  here.start();
  await until(() => here.agent.held(10), t);
  const sleeper = spawn('/bin/sleep', ['300']);
  t.after(() => sleeper.kill('SIGKILL'));
  const record = join(here.state, 'groups.json');
  const sign = { group: sleeper.pid, started: 1, settled: true, unended: [{ pid: sleeper.pid, name: 'sleep', cmd: '/bin/sleep 300' }] };
  writeFileSync(record, JSON.stringify([...readGroups(here.state), sign]));
  const stood = Date.now();
  // A card enters Ready with a slot free. A poll's read of the board made once the sign stood is
  // followed by that pull's read of the signs, before the Service is cut. A pull already under way
  // can read the sign first, and the run then polls no more, so three intervals end the wait too.
  here.column('Ready', 11);
  await recordedBy(here, t, (event) => (event.event === 'call.end' && Date.parse(event.ts) > stood) || Date.now() - stood > 3 * OUTAGE_POLL);
  await cutTillHeldResultsFail(here, t);
  assert.ok(here.events().some(serviceEvent('unreachable')), `the run recorded the outage: ${here.said}`);
  await refusedOn(here, t, 'run waits for the dispatch it started');
  // The process outlives a claim it gave up while its dispatch runs, so the record is read too.
  assert.deepEqual(here.events().filter(({ event }) => event === 'slot.release' || event === 'sign.stopped'), [], `run waits for the dispatch it started: ${here.said}`);
  here.agent.release(10);
  const ran = await here.exited;
  assert.notEqual(ran.code, 0, here.said);
  assert.match(here.said, new RegExp(`\\b${sleeper.pid}\\b`), here.said);
  assert.equal(here.events().filter((event) => event.event === 'pull').length, 1, 'nothing claimed while the sign stands');
  assert.deepEqual(await runsOf(here.server, 'card-11'), [], 'no run of the card that entered Ready');
});

// Host reason: wiring; a relay refuses the real bin's connection to the dev server.
// Ordinary decision counterpart: test/outage.test.mjs :: a pull with the Service unreachable claims no card, reads no board and fails naming the address
// proves R-SCHED-132
test('rigger once with its Service unreachable claims no card and exits non-zero naming the address', SETTLES_WITHIN, async (t) => {
  const here = await relayed(t, { refusing: true, clock: { poll: OUTAGE_POLL } });
  here.start('once');
  await inTime(here, t, 'once did not exit', () => here.ended);
  const ran = await here.exited;
  assert.notEqual(ran.code, 0, here.said);
  assert.ok(here.said.includes(here.relay.address), here.said);
  assert.ok(!here.events().some((event) => event.event === 'pull'), 'no card claimed');
  assert.deepEqual(await runsOf(here.server, 'card-10'), []);
});
