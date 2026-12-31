// ABOUTME: Drives the claiming verbs with real Git, an isolated forge and controlled agents.

import { mock } from 'node:test';
import fs, { rmSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { once as onceVerb } from '../src/cli/once.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { fakeHost } from './fake-host.mjs';
import { forgeStore, logicalAgent } from './in-process-fixtures.mjs';
import { forgeAt, seedRepositoryAt } from './fake-gh.mjs';
import { repositoryAt, withOrigin } from './git-repository.mjs';
import { consumerRepository } from './once-consumer.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { parse } from 'acorn';
import { gitIn } from './git-repository.mjs';
import { seed } from './admission-world.mjs';
import { COLUMNS, FIELDS, PROJECT, REPO, agentFiles, card, consumerConfig } from './verb-consumer.mjs';

/** Run the callable verb with real Git, the shared process host and the scripted agent. */
async function claim(consumer, fake, agent, { afterAnswer, beforeAgent, refuse, verb = onceVerb, env = {} } = {}) {
  const table = [];
  const { host, exit, close, advance } = fakeHost({ table, starts: Array.from({ length: 16 }, (_, index) => ({ pid: 810 + index })) });
  host.stat = realHost.stat;
  host.realpath = realHost.realpath;
  host.access = realHost.access;
  const spawnChild = host.spawn;
  const failures = [];
  host.spawn = (command, args, options) => {
    const child = spawnChild(command, args, options);
    if (command === 'git') {
      if (agent.refuseAfterJudgeMake && args.some(arg => arg.startsWith(join(dirname(consumer), 'widgets-worktrees', 'judges', '/')))) {
        child.once('exit', () => {
          if (existsSync(stream) && lstatSync(stream).isDirectory()) return;
          rmSync(stream, { force: true });
          mkdirSync(stream, { recursive: true });
        });
      }
      return child;
    }
    assert.ok(['claude', 'codex', '/bin/sh'].includes(command), command);
    const { pid } = child;
    table.push({ pid, group: pid, state: 'S', name: command, command, ppid: 17, started: 'Thu Oct 29 12:00:00 2026' });
    const start = async () => {
      if (command === '/bin/sh') {
        // The required step in the three-card run returns the shell's explicit exit code.
        if (args[1] === 'exit 1') {
          assert.deepEqual(args, ['-c', 'exit 1']);
          return 1;
        }
        if (args[1] === '! git log -1 --format=%s | grep -q "stand-in"') {
          assert.deepEqual(args, ['-c', args[1]]);
          return Number(gitIn(options.cwd, 'log', '-1', '--format=%s').includes('stand-in'));
        }
        assert.deepEqual(args, ['-c', 'test "$(basename "$(dirname "$PWD")")" != pm']);
        return Number(dirname(options.cwd).endsWith('/pm'));
      }
      const chunks = [];
      if (child.stdin) for await (const bytes of child.stdin) chunks.push(bytes);
      const input = Buffer.concat(chunks).toString();
      const request = { executable: command, args, input, cwd: options.cwd, env: options.env, pid };
      if (command === 'codex') {
        const run = agent.codex.start({ ...request, home: options.env.CODEX_HOME });
        const code = await run.completed;
        for (const text of run.output()) child.stdout.write(text);
        return code;
      }
      await beforeAgent?.(request);
      const run = agent.start(request);
      run.held.then(({ release }) => agent.held?.(release));
      await run.completed;
      for (const text of run.output()) child.stdout.write(text);
      if (agent.signalled?.(request)) {
        table.splice(table.findIndex(row => row.pid === pid), 1);
        exit(child, null, 'SIGTERM');
        close(child);
        return;
      }
      if (!run.exits().length) {
        // Only the deliberately held one-second reviewer can outlive its deadline.
        assert.equal(agent.runs().find(run => run.pid === pid)?.role, 'reviewer');
        await advance(1000);
        return;
      }
      return run.exits().at(-1);
    };
    start().catch(error => { failures.push(error); return 1; }).then(code => {
      if (code === undefined) return;
      table.splice(table.findIndex(row => row.pid === pid), 1);
      exit(child, code);
      close(child);
    });
    return child;
  };
  const ask = (command, args) => {
    assert.equal(command, 'git');
    return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
  };
  const send = async (command, args) => {
    assert.equal(command, 'gh');
    const given = await agent.answering?.(args);
    if (given !== undefined) return given;
    const answer = await fake.store.answer(args, { cwd: consumer, now: () => new Date(host.clock.now()).toISOString() });
    afterAnswer?.(args);
    await agent.answered?.(args);
    return answer;
  };
  const lines = [];
  // judgeSwept opens its own Git adapter on the default host. Keep real Git and
  // control its timer and process group probes after Git exits. Every change
  // below is confined to this invocation.
  const previous = { clock: realHost.clock, signal: realHost.signal };
  const saved = new Map(Object.keys(env).map(key => [key, process.env[key]]));
  const stream = join(consumer, '.rigger', 'events.jsonl');
  const append = fs.appendFileSync;
  const refusal = refuse && mock.method(fs, 'appendFileSync', (path, data, ...rest) => {
    if (path === stream) refuse(JSON.parse(String(data)), path);
    return append(path, data, ...rest);
  });
  if (refusal) syncBuiltinESMExports();
  // A test that watches or fails one of the host's calls is handed the host, and what moves its clock.
  agent.observe?.({ host, advance });
  let answer;
  try {
    Object.assign(process.env, env);
    realHost.clock = host.clock;
    realHost.signal = host.signal;
    answer = await verb({ target: consumer, ask, send, host, clock: host.clock, write: line => lines.push(line) });
  } finally {
    Object.assign(realHost, previous);
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    if (refusal) {
      refusal.mock.restore();
      syncBuiltinESMExports();
    }
  }
  const { code, text } = answer;
  if (failures.length) throw new AggregateError(failures);
  const out = lines.map(line => line + '\n').join('');
  return { code, out: code === 0 ? out + text + '\n' : out, err: code === 0 ? '' : text + '\n' };
}

async function claimBoard(board, { initial = onceVerb, record = 'accepting', seed, extraEnv = {}, refuse, settings, prepare = () => {}, plan = {} } = {}) {
  const consumer = consumerRepository(settings);
  const dir = temporaryDirectory('rigger-once-gh-');
  const fake = forgeAt(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, ...board } });
  fake.store = forgeStore(fake.statePath);
  if (seed !== undefined) seedRepositoryAt(fake.statePath, seed);
  await prepare({ consumer, fake });
  const stream = join(consumer, '.rigger', 'events.jsonl');
  if (record === 'refusing') mkdirSync(stream, { recursive: true });
  const agent = logicalAgent(plan, { store: fake.store });
  let armed = false;
  const afterAnswer = args => {
    if (record === 'refusing-after-board' && args.join(' ').includes('items(')) armed = true;
    if (record === 'refusing-after-move' && args.join(' ').includes('updateProjectV2ItemFieldValue')) {
      rmSync(stream, { force: true });
      mkdirSync(stream, { recursive: true });
    }
  };
  const beforeAgent = async ({ input, cwd }) => {
    if (!extraEnv.RIGGER_TEST_ESCALATE) return;
    const dispatch = /^dispatch: (d-[a-f0-9-]+)$/m.exec(input)?.[1];
    assert.ok(dispatch);
    const category = extraEnv.RIGGER_TEST_ESCALATE_AMBIGUOUS ? 'ambiguous' : 'critical';
    const body = ['I cannot meet acceptance item 1.', '```rigger-escalation', 'category: ' + category,
      'item: 1', 'reason: The required condition failed.', 'dispatch: ' + dispatch, '```'].join('\n');
    const reply = await fake.store.answer(['api', 'repos/acme/widgets/issues/10/comments', '-X', 'POST', '-f', 'body=' + body], { cwd, now: () => '2026-10-29T12:00:00Z' });
    assert.equal(reply.status, 0, reply.stderr);
  };
  const agentRuns = () => agent.runs().map(({ args }) => args.join(' '));
  if (record === 'refusing-after-board') refuse = event => {
    if (!armed || event.event !== 'pull') return;
    armed = false;
    rmSync(stream, { force: true });
    mkdirSync(stream, { recursive: true });
  };
  const invoke = async (verb = initial) => {
    const result = await claim(consumer, fake, agent, { afterAnswer, beforeAgent, refuse, verb });
    return { ...result, consumer, model: fake.model, agentRuns, fake, rerun: invoke };
  };
  return invoke();
}

/** Each card on the fake board by number, with the display name of the column it is in now. */
const columnsOf = async (ran) => Object.fromEntries((await (await ran.model()).operations.readItems()).map((item) => [item.number, item.column]));

/** The events the run recorded in the consumer's state directory, in order. */
const eventsOf = (ran) => readEvents(join(ran.consumer, '.rigger'));

/** The moves in the fake board's write record, each as the item moved and the column it entered. */
const movesOf = async (ran) => (await ran.model()).writes().filter(({ operation }) => operation === 'moveItem').map(({ args }) => args);

/**
 * A consumer's repository holding `settings`, its main line on `main`, with a local bare `origin`
 * beside it, in a directory of its own; `files` are committed with the config, as are
 * the agent files of the roles `agents` names, every role unless given.
 */
function consumerHolding(settings, files = {}, agents = undefined) {
  const directory = temporaryDirectory('rigger-once-maker-');
  const repository = repositoryAt(join(directory, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n`, ...agentFiles(settings, agents), ...files });
  gitIn(repository, 'branch', '-M', 'main');
  const origin = join(directory, 'origin.git');
  return { consumer: withOrigin(repository, origin), origin };
}

function plannedAgent(plan = {}) {
  return { actions: plan, plan(card, role, action) { plan[card][role] = action; } };
}

function claimWithAgent(agent, board, { verb = onceVerb, settings = consumerConfig(3), files = {}, agents, env = {}, refuse, prepare = () => {} } = {}) {
  const { consumer, origin } = consumerHolding(settings, files, agents);
  const dir = temporaryDirectory('rigger-once-maker-gh-');
  const fake = forgeAt(dir, { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, ...board }, origin });
  fake.store = forgeStore(fake.statePath);
  const preparation = prepare({ consumer, origin, fake });
  const logical = logicalAgent(agent.actions, { store: fake.store, keepAlive: () => {}, now: () => '2026-10-29T12:00:00Z' });
  logical.refuseAfterJudgeMake = agent.refuseAfterJudgeMake;
  for (const each of ['observe', 'answering', 'answered', 'signalled']) logical[each] = agent[each];
  agent.runs = logical.runs;
  const held = Promise.withResolvers();
  logical.held = held.resolve;
  agent.held = held.promise;
  const perform = () => claim(consumer, fake, logical, { beforeAgent: agent.beforeAgent, env, refuse, verb });
  const invoke = async () => {
    const { code, out, err } = await perform();
    return { status: code, stdout: out, stderr: err };
  };
  return { consumer, origin, fake, ran: Promise.resolve(preparation).then(perform), invoke };
}

function refusingAppend(matches, what) {
  return (event, path) => {
    if (matches(event)) throw Object.assign(new Error(`EACCES: the test refuses ${what} on ${path}`), { code: 'EACCES' });
  };
}

const refusingJudgeStart = role => refusingAppend(event => event.layer === 'L3' && event.event === 'dispatch' && event.role === role, `L3's dispatch of ${role}`);

import { acceptanceBoard, assertAcceptance } from './acceptance-world.mjs';

async function acceptedSibling(t, row, verb = onceVerb) {
  const settings = consumerConfig(1);
  settings.worktrees = { ...settings.worktrees, root: join(fs.realpathSync(temporaryDirectory('rigger-acceptance-')), 'worktrees') };
  const agent = plannedAgent({ 12: { engineer: { exit: 7 } } });
  const refusedPath = join(settings.worktrees.root, 'rigger-11');
  const { consumer, fake, ran } = claimWithAgent(agent, { items: acceptanceBoard(row) }, {
    settings, verb, async prepare({ fake }) {
      assert.equal(existsSync(refusedPath), false);
      const items = await (await fake.model()).operations.readItems();
      assert.deepEqual(items.map(({ number, column }) => [number, column]), [[11, 'Ready'], [12, 'Ready']]);
    },
  });
  const result = await ran;
  await assertAcceptance(t, { settings, consumer, fake, agent, refusedPath, ran: { code: result.code, text: result.out + result.err }, written: [] });
}

export { acceptedSibling, claim, claimBoard, columnsOf, eventsOf, movesOf, consumerHolding, plannedAgent, claimWithAgent, refusingAppend, refusingJudgeStart };
