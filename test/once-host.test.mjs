// ABOUTME: Exercises the once bin, executable stand-ins and judge interruption on the native host.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readEvents } from '../src/observation/sink.mjs';
import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { ANSWERED, PERMISSIONS, givenTheAnswer, issueOf } from './answered-escalation-world.mjs';
import { gitIn } from './git-repository.mjs';
import { consumerRepository } from './once-consumer.mjs';
import { historyOf, runsOf, serviceTemporal, serviceTemporalNow } from './service-consumer.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { EXIT_IF_WARMING, ownedChild, sweep, warmed } from './process-fixtures.mjs';
import { installStandInAgent, standInAgent } from './stub-claude.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { ADMITTED, COLUMNS, FIELDS, PROJECT, REPO, card, consumerConfig } from './verb-consumer.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).bin.rigger);

/** The consumer's config: the template's, with its repository, its board and N 3 filled in, kinds listing no provisioning, and a Namespace of its own on the run's dev server. */
const config = () => ({ ...consumerConfig(3), temporal: serviceTemporalNow(import.meta.url) });

/**
 * A stand-in for the agent CLI every role in the template's config dispatches through, placed in
 * `dir`, which records each run beside itself. A dispatch in M2 and M4 runs the provider's CLI,
 * so a run of it is what a started dispatch would show.
 * It is run once before this returns (`warmed`), exiting before its body, so its first exec is not
 * held inside a run.
 */
function installAgentCli(dir) {
  const record = join(dir, 'agent-runs');
  const fence = '```';
  writeFileSync(join(dir, 'claude'), `#!/bin/sh\n${EXIT_IF_WARMING}\nprintf '%s\\n' "$*" >> "\${0%/*}/agent-runs"\nif [ "\${RIGGER_TEST_ESCALATE:-}" = 1 ]; then\n  prompt=$(cat)\n  dispatch=$(printf '%s\\n' "$prompt" | awk '/^dispatch: d-/ { print $2; exit }')\n  category=critical\n  if [ "\${RIGGER_TEST_ESCALATE_AMBIGUOUS:-}" = 1 ]; then category=ambiguous; fi\n  body=$(printf '%s\\n' 'I cannot meet acceptance item 1.' '${fence}rigger-escalation' "category: $category" 'item: 1' 'reason: The required condition failed.' "dispatch: $dispatch" '${fence}')\n  gh api repos/acme/widgets/issues/10/comments -X POST -f "body=$body" >/dev/null || exit $?\nfi\nexit 0\n`);
  chmodSync(join(dir, 'claude'), 0o755);
  warmed(join(dir, 'claude'));
  return { runs: () => (existsSync(record) ? readFileSync(record, 'utf8').split('\n').filter(Boolean) : []) };
}

/**
 * The stand-in agent acting as `plan` says, installed in a directory of its own that also holds a
 * `git` answering as the git first on this process's PATH does and, once it has answered a command
 * naming a judge's directory under the consumer's worktree root, replacing the consumer's event
 * stream with a directory of that name, which no append can open: L1 has made the judge's
 * directory, and the record then refuses its event. The consumer is `consumer` beside the root,
 * as `consumerHolding` and the default root place them.
 * The `git` is run once before this returns (`warmed`), exiting before its body, so its first exec
 * is not held inside a run.
 */
function standInRefusingStreamAfterJudgeMake(plan) {
  const dir = temporaryDirectory('rigger-once-judge-git-', { beforeRemoval: () => sweep(dir) });
  const git = spawnSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
  assert.match(git, /^\//, 'no git was found on PATH');
  writeFileSync(join(dir, 'git'), [
    '#!/bin/sh',
    EXIT_IF_WARMING,
    `'${git}' "$@"`,
    'status=$?',
    'for arg in "$@"; do',
    '  case "$arg" in */widgets-worktrees/judges/*) stream="${arg%%/widgets-worktrees/judges/*}/consumer/.rigger/events.jsonl"; rm -f "$stream"; mkdir -p "$stream" ;; esac',
    'done',
    'exit $status',
    '',
  ].join('\n'));
  chmodSync(join(dir, 'git'), 0o755);
  warmed(join(dir, 'git'));
  return installStandInAgent(dir, plan);
}

// Host reason: wiring.
// Rigger decision: none; the executable fixture warms without acting.
test('the agent CLI stand-in, once installed, has recorded no run, and its directory holds only itself', () => {
  const dir = temporaryDirectory('rigger-warming-agent-');

  const agent = installAgentCli(dir);

  assert.deepEqual(agent.runs(), []);
  assert.deepEqual(readdirSync(dir).sort(), ['claude']);
});

// Host reason: wiring.
// Rigger decision: none; the executable fixture warms without acting.
test('the stand-in that refuses the stream once a judge\'s directory is made, once made, has recorded no run, and its directory holds only its git, itself and its plan', () => {
  const agent = standInRefusingStreamAfterJudgeMake({});

  assert.deepEqual(agent.runs(), []);
  assert.deepEqual(readdirSync(agent.dir).sort(), ['claude', 'git', 'plan.json']);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/once.test.mjs :: --help's line for once says it pulls and finishes one card, then exits
test('--help\'s line for once says it pulls and finishes one card, then exits', () => {
  const shown = spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8' });

  assert.equal(shown.status, 0, shown.stderr);
  const line = shown.stdout.split('\n').find((held) => /^\s*once\b/.test(held));
  assert.ok(line, shown.stdout);
  assert.match(line, /  pull and finish one card, then exit$/, line);
  assert.doesNotMatch(line, /before M4/, line);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/once.test.mjs :: 1437 B1: cleanup spends no round and only the second judge failure escalates with both dispatches
// proves R-LOOP-26, R-LOOP-27
test('1437 B1 CLI: two fresh once processes escalate the second failure naming the judge and both dispatches', SETTLES_WITHIN, async () => {
  const settings = config();
  settings.kinds = { ...settings.kinds, change: { ...settings.kinds.change, judges: ['reviewer'] } };
  const consumer = consumerRepository(settings);
  const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
  gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-10');
  const directory = temporaryDirectory('rigger-failure-pair-once-');
  const fake = installFakeGh(directory, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Review')] } });
  seedRepository(fake, { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: head, diff: '' }] });
  const agent = standInAgent({ 10: { reviewer: { exit: 7 } } });
  const env = { ...process.env, PATH: agent.first(directory + delimiter + process.env.PATH), CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-failure-pair-home-') };
  const events = () => readEvents(join(consumer, '.rigger'));
  for (let invocation = 1; invocation <= 2; invocation += 1) {
    const ran = spawnSync(process.execPath, [bin, 'once'], { cwd: consumer, env, encoding: 'utf8' });
    assert.equal(ran.error, undefined);
    assert.equal(ran.signal, null, 'each independent CLI process must settle naturally');
    const failures = events().filter(({ event }) => event === 'judge.failed');
    assert.equal(failures.length, invocation, ran.stdout + ran.stderr);
    assert.ok(failures.every(({ outcome }) => outcome.exit === 7 && !outcome.timedOut));
    const raised = events().filter(({ event }) => event === 'review.escalate');
    assert.equal(raised.length, invocation - 1, 'only the second CLI invocation escalates');
  }
  const failures = events().filter(({ event }) => event === 'judge.failed');
  assert.notEqual(failures[0].run, failures[1].run, 'the invocations share no in-process loop memory');
  assert.notEqual(failures[0].dispatch, failures[1].dispatch);
  const [raised] = events().filter(({ event }) => event === 'review.escalate');
  assert.equal(raised.category, 'ambiguous');
  assert.equal(raised.raiser, 'loop');
  for (const text of ['reviewer', ...failures.map(({ dispatch }) => dispatch)]) assert.ok(raised.reason.includes(text), text);
  const items = await (await fake.model()).operations.readItems();
  assert.equal(items[0].column, 'Owner');
  assert.ok(items[0].labels.includes('rigger:escalated'));
});

import { spentRounds } from './judge-world.mjs';
import { waitFor } from './loop-world.mjs';

/** A real consumer engine held at its judge, interrupted only after its recorded child reaches readiness. */
async function interruptedJudge(t, signal) {
  const settings = config();
  settings.kinds = { ...settings.kinds, change: { ...settings.kinds.change, judges: ['reviewer'] } };
  const consumer = consumerRepository(settings);
  const head = gitIn(consumer, 'rev-parse', 'HEAD').trim();
  gitIn(consumer, 'push', '-q', 'origin', 'HEAD:refs/heads/rigger-10');
  const directory = temporaryDirectory('rigger-interrupted-judge-');
  const fake = installFakeGh(directory, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Review')] } });
  seedRepository(fake, { pullRequests: [{ number: 11, head: 'rigger-10', sha: head, mergeBase: head, diff: '' }] });
  const agent = standInAgent({ 10: { reviewer: { hold: true } } });
  const env = { ...process.env, PATH: agent.first(directory + delimiter + process.env.PATH), CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-interrupted-home-') };
  const child = spawn(process.execPath, [bin, 'once'], { cwd: consumer, env, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.ok(child.pid > 0, 'record the engine child pid before any signal');
  const ended = ownedChild(t, child, () => sweep(agent.dir));
  child.stdout.resume();
  child.stderr.resume();
  await waitFor(() => agent.held(10, 'reviewer'), 20_000);
  const state = join(consumer, '.rigger');
  const events = () => readEvents(state);
  const dispatch = events().find(({ layer, event, role }) => layer === 'L3' && event === 'dispatch' && role === 'reviewer').dispatch;
  const comments = () => JSON.parse(readFileSync(join(directory, 'board.json'), 'utf8')).repository.pullRequests[0].comments ?? [];
  const round = { number: 10, pull: 11, body: ADMITTED };
  const before = spentRounds(comments(), round);
  child.kill(signal);
  const [, endedBy] = await ended;
  assert.equal(endedBy, signal, 'the recorded engine child ended by the requested signal');
  return { agent, events, dispatch, before, spent: () => spentRounds(comments(), round),
    restart() {
      agent.plan(10, 'reviewer', { exit: 7 });
      const ran = spawnSync(process.execPath, [bin, 'once'], { cwd: consumer, env, encoding: 'utf8' });
      assert.equal(ran.error, undefined);
      return ran;
    } };
}

// A dead engine cannot settle its orphan judge; the next engine's recorded kill is no judge failure.
// Host reason: OS behaviour.
// Ordinary decision counterpart: test/once.test.mjs :: 1437 B1: cleanup spends no round and only the second judge failure escalates with both dispatches
// proves R-LOOP-50
test('1437 A9: a later start kills a dead engine judge without counting that dispatch as failed or spending a round', SETTLES_WITHIN, async (t) => {
  const built = await interruptedJudge(t, 'SIGKILL');
  built.restart();
  assert.ok(built.events().some(({ event, dispatch }) => event === 'recorded.killed' && dispatch === built.dispatch), 'the later engine actually ended the orphan');
  assert.deepEqual(built.events().filter(({ event, dispatch }) => event === 'judge.failed' && dispatch === built.dispatch), []);
  assert.equal(built.spent(), built.before);
});

// Exit cleanup records an L1 end, while the ending engine has no L2 judge settle to classify it.
// Host reason: OS behaviour.
// Ordinary decision counterpart: test/once.test.mjs :: 1437 B1: cleanup spends no round and only the second judge failure escalates with both dispatches
// proves R-LOOP-50
test('1437 A12: engine exit cleanup ends its judge without a failure event or a spent round', SETTLES_WITHIN, async (t) => {
  const built = await interruptedJudge(t, 'SIGTERM');
  assert.ok(built.events().some(({ event, dispatch }) => event === 'dispatch.end' && dispatch === built.dispatch), 'exit cleanup records the judge dispatch end');
  assert.deepEqual(built.events().filter(({ event, dispatch }) => event === 'judge.failed' && dispatch === built.dispatch), []);
  assert.equal(built.spent(), built.before);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/once.test.mjs :: once after the bin's pause claims nothing, and after its resume claims as it does where no pause was
test('the bin passes the owner pause and resume to the next once process', SETTLES_WITHIN, () => {
  const consumer = consumerRepository(config());
  const dir = temporaryDirectory('rigger-once-owner-');
  const fake = installFakeGh(dir, { repo: REPO, project: PROJECT,
    board: { columns: COLUMNS, fields: FIELDS, items: [card(20, 'Ready'), card(10, 'Ready')] } });
  const agent = installAgentCli(dir);
  const invoke = verb => {
    const ran = spawnSync(process.execPath, [bin, verb], { cwd: consumer, encoding: 'utf8',
      env: { ...process.env, PATH: [dir, process.env.PATH].join(delimiter), CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-owner-home-') } });
    assert.equal(ran.error, undefined);
    return ran;
  };
  assert.equal(invoke('pause').status, 0);
  const paused = invoke('once');
  assert.equal(paused.status, 0, paused.stderr);
  assert.match(paused.stdout, /admission is closed by owner/);
  assert.deepEqual(agent.runs(), []);
  assert.equal(invoke('resume').status, 0);
  const resumed = invoke('once');
  assert.equal(resumed.status, 1, resumed.stderr);
  assert.match(resumed.stderr, /claimed #10/);
  assert.equal(agent.runs().length, 1);
  assert.match(agent.runs()[0], /--append-system-prompt-file \S*\/rigger-10\/\.claude\/agents\/engineer\.md$/);
  assert.ok(fake.sent().length > 0);
});

// Host reason: wiring.
// Ordinary decision counterpart: test/once.test.mjs :: once hands loop the process's own environment, which reaches the maker, as a variable set only in the bin's environment shows
test('the real maker receives the environment set only on the once bin', SETTLES_WITHIN, async t => {
  const consumer = consumerRepository(config());
  const dir = temporaryDirectory('rigger-once-env-');
  installFakeGh(dir, { repo: REPO, project: PROJECT,
    board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] } });
  const agent = standInAgent();
  const child = spawn(process.execPath, [bin, 'once'], { cwd: consumer, stdio: 'ignore',
    env: { ...process.env, CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-owner-home-'),
      RIGGER_STAND_IN_MARK: 'from-the-bin', PATH: agent.first([dir, process.env.PATH].join(delimiter)) } });
  const [status] = await ownedChild(t, child, () => sweep(agent.dir));
  assert.equal(status, 1);
  assert.deepEqual(agent.runs().map(run => run.env), [{ RIGGER_STAND_IN_MARK: 'from-the-bin' }]);
});

// Host reason: wiring; the real bin, real git and real agent processes leave each checkout as the next real command finds it.
// Ordinary decision counterpart: test/finished-directory.test.mjs :: a card's workspace is emptied where its maker's settle moved the card to Review, for a maker starting the work and for one continuing it
// proves R-WORK-80
test('rigger once, taking a card from its maker to two sound verdicts, leaves nothing but .git in the workspace and in each judge\'s main and head, and the card\'s local branch where the maker left it', SETTLES_WITHIN, async () => {
  const settings = config();
  settings.kinds = { ...settings.kinds, change: { ...settings.kinds.change, judges: ['reviewer', 'architect'] } };
  const consumer = consumerRepository(settings);
  // The stand-in's pull request takes `main` as its base, whatever git's `init.defaultBranch` is.
  gitIn(join(dirname(consumer), 'origin.git'), 'branch', '-M', 'main');
  const directory = temporaryDirectory('rigger-finished-once-');
  const fake = installFakeGh(directory, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] }, origin: join(dirname(consumer), 'origin.git') });
  const agent = standInAgent({ 10: { engineer: { pr: true }, reviewer: { findings: true }, architect: { findings: true } } });
  const env = { ...process.env, PATH: agent.first(directory + delimiter + process.env.PATH), CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-finished-home-') };
  const ran = spawnSync(process.execPath, [bin, 'once'], { cwd: consumer, env, encoding: 'utf8' });
  const said = ran.stdout + ran.stderr;
  assert.equal(ran.status, 0, said);
  const [pull] = JSON.parse(readFileSync(join(directory, 'board.json'), 'utf8')).repository.pullRequests;
  assert.equal(pull.comments.filter(({ body }) => body.includes('verdict: sound')).length, 2, said);
  const root = join(dirname(consumer), 'widgets-worktrees');
  const judges = ['reviewer', 'architect'].flatMap((role) => ['main', 'head'].map((tree) => join(root, 'judges', 'rigger-10', role, tree)));
  for (const path of [join(root, 'rigger-10'), ...judges]) assert.deepEqual(readdirSync(path), ['.git'], `${path}\n${said}`);
  assert.equal(gitIn(consumer, 'rev-parse', 'refs/heads/rigger-10').trim(), pull.sha);
  assert.equal((await (await fake.model()).operations.readItems())[0].column, 'Review');
});

/**
 * A consumer on this file's Service holding card 10 in Ready, whose `change` kind has `reviewer`
 * as its one judge, a fake `gh` holding its board, and the stand-in agent opening a pull request
 * as its maker and ruling it sound as its judge. `once()` runs the bin's `once` there, under `PATH`
 * as `path` makes it from the world's and the agent's, and under `NODE_OPTIONS` `options` where given.
 */
async function serviceWorld({ issue, path = (held) => held, options } = {}) {
  const settings = config();
  settings.kinds = { ...settings.kinds, change: { ...settings.kinds.change, judges: ['reviewer'] } };
  const consumer = consumerRepository(settings);
  gitIn(join(dirname(consumer), 'origin.git'), 'branch', '-M', 'main');
  const directory = temporaryDirectory('rigger-once-service-');
  const fake = installFakeGh(directory, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] }, origin: join(dirname(consumer), 'origin.git') });
  if (issue !== undefined) seedRepository(fake, { issues: [issue], permissions: PERMISSIONS });
  const agent = standInAgent({ 10: { engineer: { pr: true }, reviewer: { findings: true } } });
  const env = { ...process.env, PATH: path(agent.first(directory + delimiter + process.env.PATH), agent), CLAUDE_CONFIG_DIR: temporaryDirectory('rigger-once-service-home-'), ...(options && { NODE_OPTIONS: options }) };
  const column = async () => (await (await fake.model()).operations.readItems()).find(({ number }) => number === 10).column;
  // The forge reads each pull request as mergeable once it holds it, where its default reads it unknown.
  const mergeable = () => {
    const path = join(directory, 'board.json');
    const state = JSON.parse(readFileSync(path, 'utf8'));
    state.repository.mergeable = Object.fromEntries(state.repository.pullRequests.map(({ number }) => [number, 'MERGEABLE']));
    writeFileSync(path, JSON.stringify(state));
  };
  return { temporal: settings.temporal, agent, column, mergeable, once: () => spawnSync(process.execPath, [bin, 'once'], { cwd: consumer, env, encoding: 'utf8' }) };
}

/** The names of the activities `events` schedules, each with the task queue it was scheduled on, in order. */
const scheduled = (events) => events.filter((each) => each.activityTaskScheduledEventAttributes)
  .map(({ activityTaskScheduledEventAttributes: { activityType, taskQueue } }) => ({ name: activityType.name, queue: taskQueue.name }));

// Host reason: wiring. One execution holds both observations: the first `once` judges card 10 in
// its own Namespace, and the second, once the pull request is mergeable, takes the merge claim.
// Rigger decision: none; the dev server records what `once` started and which task queue ran each activity.
// proves R-WORK-68
test('rigger once claims a card by its card-<n> run in the Namespace its config names, whose history holds the card\'s steps, and starts no card-<n> run in another Namespace on the same Service; then takes a merge claim in one process, its history showing the merge completed on rigger-merge and its settle on rigger, and the card is then in Done', SETTLES_WITHIN, async () => {
  const world = await serviceWorld();
  const other = await serviceTemporal(import.meta.url);
  const ran = world.once();
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  const [run] = await runsOf(world.temporal, 'card-10');
  assert.ok(run, `no card-10 run in ${world.temporal.namespace}: ${ran.stdout}${ran.stderr}`);
  const steps = scheduled(await historyOf(world.temporal, 'card-10', run.runId)).map(({ name }) => name);
  for (const step of ['decide', 'prepareWorkspace', 'dispatchRole', 'settleMaker', 'settleJudge']) assert.ok(steps.includes(step), `the run's history holds no ${step}: ${steps}`);
  assert.deepEqual(await runsOf(other, 'card-10'), [], `a card-10 run in ${other.namespace}`);
  world.mergeable();
  const merged = world.once();
  assert.equal(merged.status, 0, merged.stdout + merged.stderr);
  const [, mergeRun] = await runsOf(world.temporal, 'card-10');
  assert.ok(mergeRun, `no second card-10 run: ${merged.stdout}${merged.stderr}`);
  const events = await historyOf(world.temporal, 'card-10', mergeRun.runId);
  const completed = new Set(events.filter((each) => each.activityTaskCompletedEventAttributes).map((each) => String(each.activityTaskCompletedEventAttributes.scheduledEventId)));
  const done = events.filter((each) => each.activityTaskScheduledEventAttributes && completed.has(String(each.eventId))).map(({ activityTaskScheduledEventAttributes: { activityType, taskQueue } }) => `${activityType.name}@${taskQueue.name}`);
  assert.ok(done.includes('merge@rigger-merge'), `no merge completed on rigger-merge: ${done}`);
  assert.ok(done.includes('settleMerge@rigger'), `no merge settle completed on rigger: ${done}`);
  assert.equal(await world.column(), 'Done', merged.stdout + merged.stderr);
});

// Host reason: wiring.
// Rigger decision: none; the stand-in records the instruction its maker was given.
// proves R-ESCALATE-31
test('rigger once, claiming a card whose escalation the owner answered, gives its maker the owner\'s answer after the escalation it answers', SETTLES_WITHIN, async () => {
  const world = await serviceWorld({ issue: issueOf(10, [ANSWERED]) });
  const ran = world.once();
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  givenTheAnswer(world.agent, ran.stdout + ran.stderr);
});

// The break, for PR #2250's round-2 finding D: a maker's settle that failed reached the verb as its
// message alone, so the log id its failure on the Service names was nowhere in what the verb said.
// Host reason: wiring; the Service's record of the settle's failure names the log id the verb must print.
// Rigger decision: none; the history records the settle's failure.
// proves R-RECORD-9
test('rigger once, whose maker\'s settle fails at a refused transition record or a failed read of the issue\'s comments, names the failure once with the log id its failure on the Service names', SETTLES_WITHIN, async (t) => {
  const scratch = temporaryDirectory('rigger-settle-refusal-');
  // The event sink's append of the move to Review, refused by a preload refusing `node:fs`'s append of it.
  const refuse = join(scratch, 'refuse.mjs');
  writeFileSync(refuse, ['// ABOUTME: Refuses the event sink\'s append of card 10\'s move to Review.', "import fs from 'node:fs';", "import { syncBuiltinESMExports } from 'node:module';", 'const append = fs.appendFileSync;',
    "fs.appendFileSync = (path, bytes, ...rest) => { const row = String(path).endsWith('/.rigger/events.jsonl') ? JSON.parse(String(bytes)) : {}; if (row.layer === 'L2' && row.event === 'transition' && row.cause === 'returned') throw new Error('SETTLE_REFUSAL'); return append(path, bytes, ...rest); };",
    'syncBuiltinESMExports();', ''].join('\n'));
  // A `gh` ahead of the fake that fails the read of card 10's comments once the maker has run.
  const reads = (agent, fake) => {
    const gh = join(scratch, 'gh');
    writeFileSync(gh, ['#!/bin/sh', '# ABOUTME: Fails the read of issue 10\'s comments once the stand-in has run, and hands every other request to the fake gh.', `if [ -f ${JSON.stringify(join(agent.dir, 'runs.jsonl'))} ] && printf '%s' "$*" | grep -q 'issue(number: 10) { comments('; then echo 'COMMENTS_REFUSED' >&2; exit 1; fi`, `exec ${JSON.stringify(fake)} "$@"`, ''].join('\n'));
    chmodSync(gh, 0o755);
    return gh;
  };
  for (const [what, settings, said] of [
    ['a refused transition record', { options: [process.env.NODE_OPTIONS, `--import=${refuse}`].filter(Boolean).join(' ') }, 'SETTLE_REFUSAL'],
    ['a failed read of the issue\'s comments', { path: (held, agent) => `${dirname(reads(agent, join(held.split(delimiter)[1], 'gh')))}${delimiter}${held}` }, 'COMMENTS_REFUSED'],
  ]) {
    await t.test(what, async () => {
      const world = await serviceWorld(settings);
      const ran = world.once();
      const output = ran.stdout + ran.stderr;
      const [run] = await runsOf(world.temporal, 'card-10');
      const failed = (await historyOf(world.temporal, 'card-10', run.runId)).find((each) => each.activityTaskFailedEventAttributes)?.activityTaskFailedEventAttributes.failure.message ?? '';
      assert.match(failed, /^activity settleMaker failed; the worker's log holds why under log-/, output);
      const [id] = /log-[0-9a-f-]{36}/.exec(failed);
      assert.equal(ran.status, 1, output);
      const lines = output.split('\n').filter((line) => line.includes(said));
      assert.equal(lines.length, 1, `the verb names the failure once: ${output}`);
      assert.ok(lines[0].includes(id), `with the log id ${id} its failure on the Service names: ${output}`);
    });
  }
});
